import { AppointmentStatus, PaymentStatus, UserRole } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { getHospitalTodayStr, toDbDate } from '../lib/hospitalTime.js';
import { prisma } from '../lib/prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';

export const adminCounterRouter = Router();
adminCounterRouter.use(authenticateJWT, requireRole(UserRole.ADMIN));

const checkInSchema = z.object({
  collectPayment: z.boolean().default(false),
  vitals: z
    .object({
      bloodPressure: z.string().trim().max(30).optional(),
      temperature: z.string().trim().max(20).optional(),
      weightKg: z.coerce.number().positive().max(400).nullable().optional(),
      pulseBpm: z.coerce.number().int().positive().max(250).nullable().optional(),
      bloodSugar: z.string().trim().max(30).optional(),
      notes: z.string().trim().max(400).optional(),
    })
    .optional(),
});

adminCounterRouter.get('/today', async (req, res) => {
  const dateStr =
    (req.query.date ? String(req.query.date) : '') || getHospitalTodayStr();
  const targetDate = toDbDate(dateStr);

  const appointments = await prisma.appointment.findMany({
    where: {
      appointmentDate: targetDate,
      status: { notIn: [AppointmentStatus.EXPIRED] },
    },
    include: {
      patient: { include: { user: { select: { fullName: true, phone: true } } } },
      familyMember: { select: { fullName: true, relation: true } },
      doctor: { select: { id: true, fullName: true, roomNumber: true } },
      healthPackage: { select: { id: true, name: true } },
      payment: true,
      vitals: true,
    },
    orderBy: [{ startTime: 'asc' }],
  });

  res.json({ date: dateStr, appointments });
});

adminCounterRouter.get('/lookup', async (req, res) => {
  const code = String(req.query.code || '').trim();
  if (!code) throw new AppError(400, 'Booking code or QR token is required');

  const appointment = await prisma.appointment.findFirst({
    where: {
      OR: [
        { qrToken: code },
        { bookingCode: { equals: code, mode: 'insensitive' } },
      ],
    },
    include: {
      patient: { include: { user: { select: { fullName: true, email: true, phone: true } } } },
      familyMember: { select: { fullName: true, relation: true } },
      doctor: { select: { id: true, fullName: true, roomNumber: true } },
      healthPackage: { select: { id: true, name: true } },
      payment: true,
      vitals: true,
    },
  });

  if (!appointment) {
    throw new AppError(404, 'No appointment found for that QR token or booking code');
  }

  res.json({ appointment });
});

adminCounterRouter.post(
  '/appointments/:id/check-in',
  validateBody(checkInSchema),
  async (req, res) => {
    const id = String(req.params.id);
    const data = req.body as z.infer<typeof checkInSchema>;

    const appt = await prisma.appointment.findUnique({
      where: { id },
      include: { payment: true, doctor: true, patient: { select: { userId: true } } },
    });

    if (!appt) throw new AppError(404, 'Appointment not found');
    if (
      appt.status !== AppointmentStatus.CONFIRMED &&
      appt.status !== AppointmentStatus.CHECKED_IN
    ) {
      throw new AppError(400, `Cannot check in an appointment with status ${appt.status}`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (data.collectPayment && appt.payment && appt.payment.status === PaymentStatus.UNPAID) {
        await tx.payment.update({
          where: { id: appt.payment.id },
          data: {
            status: PaymentStatus.PAID,
            paidAt: new Date(),
            collectedByAdminId: req.user!.id,
          },
        });
      }

      if (data.vitals) {
        await tx.vitals.upsert({
          where: { appointmentId: appt.id },
          update: {
            bloodPressure: data.vitals.bloodPressure || null,
            temperature: data.vitals.temperature || null,
            weightKg: data.vitals.weightKg ?? null,
            pulseBpm: data.vitals.pulseBpm ?? null,
            bloodSugar: data.vitals.bloodSugar || null,
            notes: data.vitals.notes || null,
            recordedById: req.user!.id,
          },
          create: {
            appointmentId: appt.id,
            bloodPressure: data.vitals.bloodPressure || null,
            temperature: data.vitals.temperature || null,
            weightKg: data.vitals.weightKg ?? null,
            pulseBpm: data.vitals.pulseBpm ?? null,
            bloodSugar: data.vitals.bloodSugar || null,
            notes: data.vitals.notes || null,
            recordedById: req.user!.id,
          },
        });
      }

      return tx.appointment.update({
        where: { id: appt.id },
        data: {
          status: AppointmentStatus.CHECKED_IN,
          checkedInAt: appt.checkedInAt ?? new Date(),
        },
        include: { payment: true, vitals: true, doctor: true },
      });
    });

    if (appt.doctor) {
      await createNotification({
        userId: appt.doctor.userId,
        title: 'Patient Checked In',
        body: `Booking ${appt.bookingCode} (${appt.startTime}) is waiting in ${appt.doctor.roomNumber}.`,
        type: 'PATIENT_CHECKED_IN',
        link: '/doctor',
      });
    }

    await recordAuditLog({
      actorId: req.user!.id,
      action: data.collectPayment ? 'CHECK_IN_AND_COLLECT_PAYMENT' : 'CHECK_IN_PATIENT',
      entityType: 'Appointment',
      entityId: appt.id,
      metadata: {
        bookingCode: appt.bookingCode,
        collectedPayment: Boolean(data.collectPayment),
        vitalsRecorded: Boolean(data.vitals),
      },
    });

    res.json({ appointment: updated });
  }
);

adminCounterRouter.patch('/appointments/:id/no-show', async (req, res) => {
  const id = String(req.params.id);
  const updated = await prisma.appointment.update({
    where: { id },
    data: { status: AppointmentStatus.NO_SHOW },
  });

  await recordAuditLog({
    actorId: req.user!.id,
    action: 'MARK_NO_SHOW',
    entityType: 'Appointment',
    entityId: id,
  });

  res.json({ appointment: updated });
});
