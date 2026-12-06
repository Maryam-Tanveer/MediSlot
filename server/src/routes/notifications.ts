import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateJWT } from '../middleware/auth.js';

export const notificationsRouter = Router();
notificationsRouter.use(authenticateJWT);

notificationsRouter.get('/', async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    prisma.notification.count({
      where: { userId: req.user!.id, isRead: false },
    }),
  ]);

  res.json({ notifications, unreadCount });
});

notificationsRouter.patch('/:id/read', async (req, res) => {
  await prisma.notification.updateMany({
    where: { id: String(req.params.id), userId: req.user!.id },
    data: { isRead: true },
  });
  res.json({ ok: true });
});

notificationsRouter.post('/read-all', async (req, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.user!.id, isRead: false },
    data: { isRead: true },
  });
  res.json({ ok: true });
});
