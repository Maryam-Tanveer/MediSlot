import { AppointmentStatus, PaymentMethod, PaymentStatus, UserRole } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { getHospitalDayUtcBounds, getHospitalTodayStr } from '../lib/hospitalTime.js';
import { prisma } from '../lib/prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';

export const adminFinanceRouter = Router();
adminFinanceRouter.use(authenticateJWT, requireRole(UserRole.ADMIN));

adminFinanceRouter.get('/reconciliation', async (req, res) => {
  const dateStr =
    (req.query.date ? String(req.query.date) : '') || getHospitalTodayStr();
  const { start, end } = getHospitalDayUtcBounds(dateStr);

  const payments = await prisma.payment.findMany({
    where: {
      OR: [
        { paidAt: { gte: start, lte: end } },
        { refundedAt: { gte: start, lte: end } },
        { createdAt: { gte: start, lte: end }, status: PaymentStatus.UNPAID },
      ],
    },
    include: {
      appointment: {
        select: {
          bookingCode: true,
          doctor: { select: { fullName: true } },
          healthPackage: { select: { name: true } },
        },
      },
      collectedByAdmin: { select: { fullName: true } },
    },
    orderBy: { updatedAt: 'desc' },
  });

  let cashCollected = 0;
  let onlineCollected = 0;
  let unpaidPending = 0;
  let refundedTotal = 0;

  for (const p of payments) {
    if (p.status === PaymentStatus.PAID) {
      if (p.method === PaymentMethod.PAY_AT_HOSPITAL) cashCollected += p.amount;
      else onlineCollected += p.amount;
    } else if (p.status === PaymentStatus.UNPAID) {
      unpaidPending += p.amount;
    } else if (p.status === PaymentStatus.REFUNDED) {
      refundedTotal += p.amount;
    }
  }

  res.json({
    date: dateStr,
    summary: {
      cashCollected,
      onlineCollected,
      totalCollected: cashCollected + onlineCollected,
      unpaidPending,
      refundedTotal,
    },
    payments,
  });
});

adminFinanceRouter.get('/payouts', async (req, res) => {
  const month =
    (req.query.month ? String(req.query.month) : '') || new Date().toISOString().slice(0, 7);

  const payouts = await prisma.doctorPayout.findMany({
    where: { month },
    include: {
      doctor: { select: { fullName: true, roomNumber: true, department: { select: { name: true } } } },
    },
    orderBy: { grossAmount: 'desc' },
  });

  res.json({ month, payouts });
});

adminFinanceRouter.post(
  '/payouts/generate',
  validateBody(z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) })),
  async (req, res) => {
    const { month } = req.body as { month: string };
    const [year, mon] = month.split('-').map(Number);
    const start = new Date(Date.UTC(year, mon - 1, 1, 0, 0, 0));
    const end = new Date(Date.UTC(year, mon, 0, 23, 59, 59, 999));

    const doctors = await prisma.doctor.findMany({
      select: { id: true, feeSplitPercent: true },
    });

    const generated = [];
    for (const doc of doctors) {
      const paidAppointments = await prisma.appointment.findMany({
        where: {
          doctorId: doc.id,
          appointmentDate: { gte: start, lte: end },
          status: { in: [AppointmentStatus.COMPLETED, AppointmentStatus.CHECKED_IN, AppointmentStatus.CONFIRMED] },
          payment: { status: PaymentStatus.PAID },
        },
        include: { payment: { select: { amount: true } } },
      });

      const grossAmount = paidAppointments.reduce((sum, a) => sum + (a.payment?.amount || 0), 0);
      const doctorAmount = Math.round((grossAmount * doc.feeSplitPercent) / 100);
      const hospitalAmount = grossAmount - doctorAmount;

      const payout = await prisma.doctorPayout.upsert({
        where: { doctorId_month: { doctorId: doc.id, month } },
        update: {
          totalAppointments: paidAppointments.length,
          grossAmount,
          doctorSharePercent: doc.feeSplitPercent,
          doctorAmount,
          hospitalAmount,
        },
        create: {
          doctorId: doc.id,
          month,
          totalAppointments: paidAppointments.length,
          grossAmount,
          doctorSharePercent: doc.feeSplitPercent,
          doctorAmount,
          hospitalAmount,
        },
        include: {
          doctor: {
            select: { fullName: true, roomNumber: true, department: { select: { name: true } } },
          },
        },
      });

      generated.push(payout);
    }

    await recordAuditLog({
      actorId: req.user!.id,
      action: 'GENERATE_DOCTOR_PAYOUTS',
      entityType: 'DoctorPayout',
      entityId: month,
      metadata: { doctorCount: generated.length },
    });

    res.json({ month, payouts: generated });
  }
);

adminFinanceRouter.patch('/payouts/:id/settle', async (req, res) => {
  const id = String(req.params.id);
  const existing = await prisma.doctorPayout.findUnique({
    where: { id },
    include: { doctor: { select: { userId: true, fullName: true } } },
  });
  if (!existing) throw new AppError(404, 'Payout record not found');

  const updated = await prisma.doctorPayout.update({
    where: { id },
    data: { status: 'SETTLED', settledAt: new Date() },
  });

  await Promise.all([
    createNotification({
      userId: existing.doctor.userId,
      title: 'Monthly Payout Settled',
      body: `Your payout for ${existing.month} (${existing.doctorAmount}) has been marked settled.`,
      type: 'PAYOUT_SETTLED',
      link: '/doctor/earnings',
    }),
    recordAuditLog({
      actorId: req.user!.id,
      action: 'SETTLE_DOCTOR_PAYOUT',
      entityType: 'DoctorPayout',
      entityId: id,
      metadata: { month: existing.month, doctorAmount: existing.doctorAmount },
    }),
  ]);

  res.json({ payout: updated });
});

adminFinanceRouter.get('/audit-logs', async (_req, res) => {
  const logs = await prisma.auditLog.findMany({
    include: { actor: { select: { fullName: true, email: true, role: true } } },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json({ logs });
});
