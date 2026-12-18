import { AppointmentStatus, UserRole } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { createBulkNotifications, notifyAllAdmins } from '../services/notificationService.js';

export const doctorRouter = Router();
doctorRouter.use(authenticateJWT, requireRole(UserRole.DOCTOR));

function requireDoctorId(doctorId?: string): string {
  if (!doctorId) {
    throw new AppError(404, 'Doctor profile not found');
  }
  return doctorId;
}

const updateDoctorProfileSchema = z.object({
  bio: z.string().trim().min(10).max(2000),
  languages: z.array(z.string().trim().min(1)).min(1),
  conditionsTreated: z.array(z.string().trim().min(1)).min(1),
});

const replaceShiftsSchema = z.object({
  shifts: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        label: z.string().trim().min(1).max(40),
        startTime: z.string().regex(/^\d{2}:\d{2}$/),
        endTime: z.string().regex(/^\d{2}:\d{2}$/),
        isActive: z.boolean().default(true),
      })
    )
    .min(1),
});

const createLeaveSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  reason: z.string().trim().max(300).optional(),
});

doctorRouter.get('/profile', async (req, res) => {
  const doctorId = requireDoctorId(req.user!.doctorId);
  const doctor = await prisma.doctor.findUnique({
    where: { id: doctorId },
    include: {
      department: true,
      shifts: { orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] },
      reviews: {
        where: { isVisible: true },
        orderBy: { createdAt: 'desc' },
        include: { patient: { select: { user: { select: { fullName: true } } } } },
      },
    },
  });
  res.json({ doctor });
});

doctorRouter.put('/profile', validateBody(updateDoctorProfileSchema), async (req, res) => {
  const doctorId = requireDoctorId(req.user!.doctorId);
  const data = req.body as z.infer<typeof updateDoctorProfileSchema>;
  const doctor = await prisma.doctor.update({
    where: { id: doctorId },
    data: {
      bio: data.bio,
      languages: data.languages,
      conditionsTreated: data.conditionsTreated,
    },
  });
  res.json({ doctor });
});

doctorRouter.get('/shifts', async (req, res) => {
  const doctorId = requireDoctorId(req.user!.doctorId);
  const shifts = await prisma.doctorShift.findMany({
    where: { doctorId },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });
  res.json({ shifts });
});

doctorRouter.put('/shifts', validateBody(replaceShiftsSchema), async (req, res) => {
  const doctorId = requireDoctorId(req.user!.doctorId);
  const { shifts } = req.body as z.infer<typeof replaceShiftsSchema>;

  for (const shift of shifts) {
    if (shift.startTime >= shift.endTime) {
      throw new AppError(400, `Shift "${shift.label}" end time must be after start time`);
    }
  }

  const saved = await prisma.$transaction(async (tx) => {
    await tx.doctorShift.deleteMany({ where: { doctorId } });
    await tx.doctorShift.createMany({
      data: shifts.map((s) => ({
        doctorId,
        dayOfWeek: s.dayOfWeek,
        label: s.label,
        startTime: s.startTime,
        endTime: s.endTime,
        isActive: s.isActive,
      })),
    });
    return tx.doctorShift.findMany({
      where: { doctorId },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  });

  res.json({ shifts: saved });
});

doctorRouter.get('/leaves', async (req, res) => {
  const doctorId = requireDoctorId(req.user!.doctorId);
  const leaves = await prisma.doctorLeave.findMany({
    where: { doctorId },
    include: { backupDoctor: { select: { id: true, fullName: true, roomNumber: true } } },
    orderBy: { date: 'desc' },
  });
  res.json({ leaves });
});

doctorRouter.post('/leaves', validateBody(createLeaveSchema), async (req, res) => {
  const doctorId = requireDoctorId(req.user!.doctorId);
  const data = req.body as z.infer<typeof createLeaveSchema>;
  const targetDate = new Date(`${data.date}T00:00:00.000Z`);

  const leave = await prisma.doctorLeave.create({
    data: {
      doctorId,
      date: targetDate,
      startTime: data.startTime || null,
      endTime: data.endTime || null,
      reason: data.reason || null,
    },
  });

  const affected = await prisma.appointment.findMany({
    where: {
      doctorId,
      appointmentDate: targetDate,
      status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING_PAYMENT] },
      ...(data.startTime && data.endTime
        ? { startTime: { gte: data.startTime, lt: data.endTime } }
        : {}),
    },
    include: { patient: { select: { userId: true } } },
  });

  if (affected.length > 0) {
    await createBulkNotifications(
      affected.map((appt) => ({
        userId: appt.patient.userId,
        title: 'Doctor Leave Alert',
        body: `Your appointment on ${data.date} at ${appt.startTime} is affected by a doctor leave. You may reschedule free or request a full refund.`,
        type: 'DOCTOR_LEAVE',
        link: '/patient/appointments',
      }))
    );

    await notifyAllAdmins({
      title: 'Doctor Leave Impacts Booked Slots',
      body: `${req.user!.fullName} marked leave on ${data.date} (${affected.length} active bookings affected). Consider assigning a backup doctor.`,
      type: 'DOCTOR_LEAVE_ADMIN',
      link: '/admin/setup',
    });
  }

  res.status(201).json({ leave, affectedAppointmentsCount: affected.length });
});

doctorRouter.delete('/leaves/:id', async (req, res) => {
  const doctorId = requireDoctorId(req.user!.doctorId);
  const existing = await prisma.doctorLeave.findFirst({
    where: { id: String(req.params.id), doctorId },
  });
  if (!existing) throw new AppError(404, 'Leave not found');
  await prisma.doctorLeave.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});

doctorRouter.get('/earnings', async (req, res) => {
  const doctorId = requireDoctorId(req.user!.doctorId);
  const [doctor, payouts, paidCompletedCount] = await Promise.all([
    prisma.doctor.findUnique({
      where: { id: doctorId },
      select: { consultationFee: true, feeSplitPercent: true, roomNumber: true },
    }),
    prisma.doctorPayout.findMany({
      where: { doctorId },
      orderBy: { month: 'desc' },
    }),
    prisma.appointment.count({
      where: {
        doctorId,
        status: AppointmentStatus.COMPLETED,
        payment: { status: 'PAID' },
      },
    }),
  ]);

  res.json({ doctor, payouts, paidCompletedCount });
});
