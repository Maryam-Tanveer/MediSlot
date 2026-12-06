import { WaitlistStatus } from '@prisma/client';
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
