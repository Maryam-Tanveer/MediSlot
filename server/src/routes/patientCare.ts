import { AppointmentStatus, UserRole } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { getHospitalTodayStr, toDbDate } from '../lib/hospitalTime.js';
import { prisma } from '../lib/prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';

export const patientCareRouter = Router();
patientCareRouter.use(authenticateJWT, requireRole(UserRole.PATIENT));

function requirePatientId(patientId?: string): string {
  if (!patientId) throw new AppError(404, 'Patient profile not found');
  return patientId;
}

const toggleTrackerSchema = z.object({
  prescriptionId: z.string().min(1),
  medicineName: z.string().trim().min(1),
  doseSlot: z.enum(['MORNING', 'AFTERNOON', 'NIGHT']),
  takenDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const reviewSchema = z.object({
  appointmentId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});

patientCareRouter.get('/prescriptions', async (req, res) => {
  const patientId = requirePatientId(req.user!.patientId);

  const [prescriptions, certificates, reviewableAppointments] = await Promise.all([
    prisma.prescription.findMany({
      where: { patientId },
      include: {
        doctor: {
          select: {
            fullName: true,
            qualifications: true,
            roomNumber: true,
            department: { select: { name: true } },
          },
        },
        familyMember: { select: { fullName: true, relation: true } },
        appointment: { select: { bookingCode: true, appointmentDate: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.medicalCertificate.findMany({
      where: { patientId },
      include: {
        doctor: { select: { fullName: true, qualifications: true, licenseNumber: true } },
        familyMember: { select: { fullName: true, relation: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.appointment.findMany({
      where: {
        patientId,
        status: AppointmentStatus.COMPLETED,
        doctorId: { not: null },
        review: null,
      },
      include: {
        doctor: { select: { id: true, fullName: true } },
      },
      orderBy: { completedAt: 'desc' },
    }),
  ]);

  res.json({ prescriptions, certificates, reviewableAppointments });
});

patientCareRouter.get('/medicine-tracker', async (req, res) => {
  const patientId = requirePatientId(req.user!.patientId);
  const dateStr =
    (req.query.date ? String(req.query.date) : '') || getHospitalTodayStr();
  const takenDate = toDbDate(dateStr);

  const logs = await prisma.medicineTrackerLog.findMany({
    where: { patientId, takenDate },
  });

  res.json({ date: dateStr, logs });
});

patientCareRouter.post(
  '/medicine-tracker/toggle',
  validateBody(toggleTrackerSchema),
  async (req, res) => {
    const patientId = requirePatientId(req.user!.patientId);
    const data = req.body as z.infer<typeof toggleTrackerSchema>;
    const takenDate = new Date(`${data.takenDate}T00:00:00.000Z`);

    const rx = await prisma.prescription.findFirst({
      where: { id: data.prescriptionId, patientId },
      select: { id: true },
    });
    if (!rx) throw new AppError(404, 'Prescription not found');

    const existing = await prisma.medicineTrackerLog.findUnique({
      where: {
        prescriptionId_medicineName_doseSlot_takenDate: {
          prescriptionId: data.prescriptionId,
          medicineName: data.medicineName,
          doseSlot: data.doseSlot,
          takenDate,
        },
      },
    });

    if (existing) {
      await prisma.medicineTrackerLog.delete({ where: { id: existing.id } });
      res.json({ taken: false });
      return;
    }

    await prisma.medicineTrackerLog.create({
      data: {
        patientId,
        prescriptionId: data.prescriptionId,
        medicineName: data.medicineName,
        doseSlot: data.doseSlot,
        takenDate,
      },
    });

    res.json({ taken: true });
  }
);

patientCareRouter.post('/reviews', validateBody(reviewSchema), async (req, res) => {
  const patientId = requirePatientId(req.user!.patientId);
  const data = req.body as z.infer<typeof reviewSchema>;

  const appt = await prisma.appointment.findFirst({
    where: {
      id: data.appointmentId,
      patientId,
      status: AppointmentStatus.COMPLETED,
    },
    include: { review: true },
  });

  if (!appt || !appt.doctorId) {
    throw new AppError(400, 'Verified reviews are only allowed for completed doctor visits');
  }
  if (appt.review) {
    throw new AppError(409, 'You have already reviewed this visit');
  }

  const review = await prisma.review.create({
    data: {
      appointmentId: appt.id,
      doctorId: appt.doctorId,
      patientId,
      rating: data.rating,
      comment: data.comment || null,
      isVisible: true,
    },
  });

  res.status(201).json({ review });
});
