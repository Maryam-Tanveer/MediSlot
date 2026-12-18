import { AppointmentStatus, UserRole } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { createAuthenticatedAssetUrl } from '../lib/cloudinary.js';
import { getHospitalTodayStr, toDbDate } from '../lib/hospitalTime.js';
import { prisma } from '../lib/prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { createBulkNotifications, createNotification } from '../services/notificationService.js';

export const doctorOpdRouter = Router();
doctorOpdRouter.use(authenticateJWT, requireRole(UserRole.DOCTOR));

function requireDoctorId(doctorId?: string): string {
  if (!doctorId) throw new AppError(404, 'Doctor profile not found');
  return doctorId;
}

const runningLateSchema = z.object({
  minutes: z.coerce.number().int().min(5).max(180),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const medicineItemSchema = z.object({
  name: z.string().trim().min(1),
  dosage: z.string().trim().min(1),
  morning: z.boolean().default(false),
  afternoon: z.boolean().default(false),
  night: z.boolean().default(false),
  days: z.coerce.number().int().min(1).max(365),
  instructions: z.string().trim().max(200).optional(),
});

const completeCheckupSchema = z.object({
  diagnosis: z.string().trim().min(2).max(500),
  medicines: z.array(medicineItemSchema).min(1),
  notes: z.string().trim().max(1500).optional(),
  followUpDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  medicalCertificate: z
    .object({
      diagnosisSummary: z.string().trim().min(2).max(400),
      restDays: z.coerce.number().int().min(1).max(90),
      validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      remarks: z.string().trim().max(400).optional(),
    })
    .nullable()
    .optional(),
});

doctorOpdRouter.get('/queue/today', async (req, res) => {
  const doctorId = requireDoctorId(req.user!.doctorId);
  const dateStr =
    (req.query.date ? String(req.query.date) : '') || getHospitalTodayStr();
  const targetDate = toDbDate(dateStr);

  const appointments = await prisma.appointment.findMany({
    where: {
      doctorId,
      appointmentDate: targetDate,
      status: {
        in: [
          AppointmentStatus.CONFIRMED,
          AppointmentStatus.CHECKED_IN,
          AppointmentStatus.WITH_DOCTOR,
          AppointmentStatus.COMPLETED,
        ],
      },
    },
    include: {
      patient: {
        include: {
          user: { select: { fullName: true, phone: true } },
          medicalDocuments: { orderBy: { uploadedAt: 'desc' }, take: 10 },
        },
      },
      familyMember: true,
      vitals: true,
      payment: true,
      prescription: true,
      medicalCertificate: true,
    },
    orderBy: [{ startTime: 'asc' }],
  });

  const formatted = appointments.map((appt) => ({
    ...appt,
    patientDocuments: appt.patient.medicalDocuments.map((doc) => ({
      id: doc.id,
      title: doc.title,
      category: doc.category,
      uploadedAt: doc.uploadedAt,
      signedUrl: createAuthenticatedAssetUrl(
        doc.cloudinaryPublicId,
        doc.resourceType === 'raw' ? 'raw' : 'image'
      ),
    })),
  }));

  res.json({ date: dateStr, appointments: formatted });
});

doctorOpdRouter.post(
  '/queue/running-late',
  validateBody(runningLateSchema),
  async (req, res) => {
    const doctorId = requireDoctorId(req.user!.doctorId);
    const { minutes, date } = req.body as z.infer<typeof runningLateSchema>;
    const dateStr = date || getHospitalTodayStr();
    const targetDate = toDbDate(dateStr);

    const remaining = await prisma.appointment.findMany({
      where: {
        doctorId,
        appointmentDate: targetDate,
        status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.CHECKED_IN] },
      },
      include: { patient: { select: { userId: true } } },
    });

    if (remaining.length > 0) {
      await prisma.appointment.updateMany({
        where: { id: { in: remaining.map((a) => a.id) } },
        data: { lateNoticeMinutes: minutes },
      });

      await createBulkNotifications(
        remaining.map((appt) => ({
          userId: appt.patient.userId,
          title: 'Doctor Running Late',
          body: `${req.user!.fullName} is running approximately ${minutes} minutes late today (${appt.bookingCode}).`,
          type: 'DOCTOR_RUNNING_LATE',
          link: '/patient/appointments',
        }))
      );
    }

    res.json({ notifiedCount: remaining.length, minutes });
  }
);

doctorOpdRouter.patch('/appointments/:id/start', async (req, res) => {
  const doctorId = requireDoctorId(req.user!.doctorId);
  const id = String(req.params.id);

  const appt = await prisma.appointment.findFirst({
    where: { id, doctorId },
    include: { patient: { select: { userId: true } }, doctor: { select: { roomNumber: true } } },
  });

  if (!appt) throw new AppError(404, 'Appointment not found');
  if (
    appt.status !== AppointmentStatus.CHECKED_IN &&
    appt.status !== AppointmentStatus.CONFIRMED
  ) {
    throw new AppError(400, `Cannot start consultation from status ${appt.status}`);
  }

  const updated = await prisma.appointment.update({
    where: { id: appt.id },
    data: { status: AppointmentStatus.WITH_DOCTOR },
  });

  await createNotification({
    userId: appt.patient.userId,
    title: 'It Is Your Turn!',
    body: `Please proceed to ${appt.doctor?.roomNumber || 'OPD room'} for your consultation (${appt.bookingCode}).`,
    type: 'WITH_DOCTOR',
    link: '/patient/appointments',
  });

  res.json({ appointment: updated });
});

doctorOpdRouter.post(
  '/appointments/:id/complete',
  validateBody(completeCheckupSchema),
  async (req, res) => {
    const doctorId = requireDoctorId(req.user!.doctorId);
    const id = String(req.params.id);
    const data = req.body as z.infer<typeof completeCheckupSchema>;

    const appt = await prisma.appointment.findFirst({
      where: { id, doctorId },
      include: { patient: { select: { userId: true } } },
    });

    if (!appt) throw new AppError(404, 'Appointment not found');
    if (appt.status === AppointmentStatus.COMPLETED) {
      throw new AppError(400, 'Appointment is already completed');
    }

    const result = await prisma.$transaction(async (tx) => {
      const prescription = await tx.prescription.create({
        data: {
          appointmentId: appt.id,
          doctorId,
          patientId: appt.patientId,
          familyMemberId: appt.familyMemberId,
          diagnosis: data.diagnosis,
          medicines: data.medicines,
          notes: data.notes || null,
          followUpDate: data.followUpDate ? new Date(`${data.followUpDate}T00:00:00.000Z`) : null,
        },
      });

      let certificate = null;
      if (data.medicalCertificate) {
        const fromDate = new Date(`${data.medicalCertificate.validFrom}T00:00:00.000Z`);
        const toDate = new Date(
          fromDate.getTime() + (data.medicalCertificate.restDays - 1) * 24 * 60 * 60 * 1000
        );
        const certCode = `CERT-${randomBytes(3).toString('hex').toUpperCase()}`;

        certificate = await tx.medicalCertificate.create({
          data: {
            appointmentId: appt.id,
            certificateCode: certCode,
            doctorId,
            patientId: appt.patientId,
            familyMemberId: appt.familyMemberId,
            diagnosisSummary: data.medicalCertificate.diagnosisSummary,
            restDays: data.medicalCertificate.restDays,
            validFrom: fromDate,
            validTo: toDate,
            remarks: data.medicalCertificate.remarks || null,
          },
        });
      }

      const appointment = await tx.appointment.update({
        where: { id: appt.id },
        data: {
          status: AppointmentStatus.COMPLETED,
          completedAt: new Date(),
        },
      });

      return { appointment, prescription, certificate };
    });

    await createNotification({
      userId: appt.patient.userId,
      title: 'Checkup Completed — Prescription Ready',
      body: `Your digital prescription${
        result.certificate ? ' and medical certificate' : ''
      } from ${req.user!.fullName} are ready to view & download.`,
      type: 'PRESCRIPTION_READY',
      link: '/patient/care',
    });

    res.json(result);
  }
);

doctorOpdRouter.get('/patients/:patientId/history', async (req, res) => {
  const doctorId = requireDoctorId(req.user!.doctorId);
  const patientId = String(req.params.patientId);

  const hasRelation = await prisma.appointment.findFirst({
    where: { doctorId, patientId },
    select: { id: true },
  });
  if (!hasRelation) {
    throw new AppError(403, 'You can only view history for patients booked with you');
  }

  const visits = await prisma.appointment.findMany({
    where: { patientId, status: AppointmentStatus.COMPLETED },
    include: {
      doctor: { select: { fullName: true, department: { select: { name: true } } } },
      vitals: true,
      prescription: true,
    },
    orderBy: { appointmentDate: 'desc' },
    take: 15,
  });

  res.json({ visits });
});
