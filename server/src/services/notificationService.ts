import { prisma } from '../lib/prisma.js';
import { buildNotificationEmailHtml, sendTransactionalEmail } from './emailService.js';

export interface NotificationInput {
  userId: string;
  title: string;
  body: string;
  type: string;
  link?: string;
}

const EMAIL_ENABLED_TYPES = new Set([
  'APPOINTMENT_CONFIRMED',
  'APPOINTMENT_RESCHEDULED',
  'APPOINTMENT_CANCELLED',
  'APPOINTMENT_REMINDER',
  'APPOINTMENT_REMINDER_2H',
  'WAITLIST_SLOT_OPEN',
  'DOCTOR_LEAVE',
  'DOCTOR_RUNNING_LATE',
  'BACKUP_DOCTOR_SUGGESTION',
  'BACKUP_DOCTOR_ACCEPTED',
  'DOCTOR_APPLICATION',
  'DOCTOR_APPROVED',
  'PRESCRIPTION_READY',
  'REFUND_PROCESSED',
  'LICENSE_EXPIRY',
]);

async function dispatchEmailAlerts(items: NotificationInput[]) {
  if (!process.env.RESEND_API_KEY?.trim()) return;
  const emailItems = items.filter((item) => EMAIL_ENABLED_TYPES.has(item.type));
  if (emailItems.length === 0) return;

  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(emailItems.map((i) => i.userId))] } },
    select: { id: true, email: true },
  });
  const emailByUser = new Map(users.map((u) => [u.id, u.email]));

  await Promise.allSettled(
    emailItems.map((item) => {
      const to = emailByUser.get(item.userId);
      if (!to) return Promise.resolve(false);
      return sendTransactionalEmail({
        to,
        subject: `[MediSlot] ${item.title}`,
        html: buildNotificationEmailHtml(item.title, item.body),
      });
    })
  );
}

export async function createNotification(input: NotificationInput) {
  const created = await prisma.notification.create({
    data: {
      userId: input.userId,
      title: input.title,
      body: input.body,
      type: input.type,
      link: input.link ?? null,
    },
  });
  void dispatchEmailAlerts([input]);
  return created;
}

export async function createBulkNotifications(items: NotificationInput[]) {
  if (!items.length) return;
  await prisma.notification.createMany({
    data: items.map((item) => ({
      userId: item.userId,
      title: item.title,
      body: item.body,
      type: item.type,
      link: item.link ?? null,
    })),
  });
  void dispatchEmailAlerts(items);
}

export async function notifyAllAdmins(input: Omit<NotificationInput, 'userId'>) {
  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN', isActive: true },
    select: { id: true },
  });
  await createBulkNotifications(
    admins.map((admin) => ({
      ...input,
      userId: admin.id,
    }))
  );
}
