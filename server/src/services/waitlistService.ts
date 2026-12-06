import { AppointmentStatus, WaitlistStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { createBulkNotifications } from './notificationService.js';
import { formatTime12h } from './slotEngine.js';

export async function notifyWaitlistForSlot(
  doctorId: string,
  appointmentDate: Date,
  startTime: string
) {
  const entries = await prisma.slotWaitlist.findMany({
    where: {
      doctorId,
      targetDate: appointmentDate,
      status: WaitlistStatus.ACTIVE,
      OR: [{ preferredTime: null }, { preferredTime: startTime }],
    },
    include: {
      patient: { select: { userId: true } },
      doctor: { select: { fullName: true } },
    },
  });

  if (entries.length === 0) return 0;

  const dateStr = appointmentDate.toISOString().slice(0, 10);

  await prisma.slotWaitlist.updateMany({
    where: { id: { in: entries.map((e) => e.id) } },
    data: { status: WaitlistStatus.NOTIFIED, notifiedAt: new Date() },
  });

  await createBulkNotifications(
    entries.map((entry) => ({
      userId: entry.patient.userId,
      title: 'Slot Opened — Book Now!',
      body: `A slot with ${entry.doctor.fullName} on ${dateStr} at ${formatTime12h(
        startTime
      )} is now available.`,
      type: 'WAITLIST_SLOT_OPEN',
      link: `/doctors/${doctorId}`,
    }))
  );

  return entries.length;
}

/**
 * Expires overdue 10-minute Stripe payment holds (optionally scoped to one doctor/date)
 * and notifies any active waitlisted patients whose slot just reopened.
 */
export async function expireStaleHoldsAndNotify(scope?: {
  doctorId?: string;
  appointmentDate?: Date;
}) {
  const now = new Date();
  const stale = await prisma.appointment.findMany({
    where: {
      status: AppointmentStatus.PENDING_PAYMENT,
      holdExpiresAt: { lt: now },
      ...(scope?.doctorId ? { doctorId: scope.doctorId } : {}),
      ...(scope?.appointmentDate ? { appointmentDate: scope.appointmentDate } : {}),
    },
    select: {
      id: true,
      doctorId: true,
      appointmentDate: true,
      startTime: true,
    },
  });

  if (stale.length === 0) {
    return { expiredCount: 0, notifiedCount: 0 };
  }

  const updated = await prisma.appointment.updateMany({
    where: {
      id: { in: stale.map((s) => s.id) },
      status: AppointmentStatus.PENDING_PAYMENT,
    },
    data: { status: AppointmentStatus.EXPIRED },
  });

  let notifiedCount = 0;
  for (const item of stale) {
    if (item.doctorId) {
      notifiedCount += await notifyWaitlistForSlot(
        item.doctorId,
        item.appointmentDate,
        item.startTime
      );
    }
  }

  return { expiredCount: updated.count, notifiedCount };
}
