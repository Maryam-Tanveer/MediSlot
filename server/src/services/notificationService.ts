import { prisma } from '../lib/prisma.js';

export interface NotificationInput {
  userId: string;
  title: string;
  body: string;
  type: string;
  link?: string;
}

export async function createNotification(input: NotificationInput) {
  return prisma.notification.create({
    data: {
      userId: input.userId,
      title: input.title,
      body: input.body,
      type: input.type,
      link: input.link ?? null,
    },
  });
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
