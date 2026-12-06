import { HelpdeskStatus, UserRole } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { createNotification, notifyAllAdmins } from '../services/notificationService.js';

export const helpdeskRouter = Router();
helpdeskRouter.use(authenticateJWT, requireRole(UserRole.PATIENT, UserRole.ADMIN));

const createThreadSchema = z.object({
  subject: z.string().trim().min(3).max(140),
  message: z.string().trim().min(1).max(1500),
});

const replySchema = z.object({
  message: z.string().trim().min(1).max(1500),
});

helpdeskRouter.get('/threads', async (req, res) => {
  const user = req.user!;

  const threads = await prisma.helpdeskThread.findMany({
    where: user.role === UserRole.PATIENT ? { patientId: user.patientId! } : undefined,
    include: {
      patient: { include: { user: { select: { fullName: true, email: true } } } },
      messages: {
        include: { sender: { select: { id: true, fullName: true, role: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  res.json({ threads });
});

helpdeskRouter.post(
  '/threads',
  requireRole(UserRole.PATIENT),
  validateBody(createThreadSchema),
  async (req, res) => {
    const data = req.body as z.infer<typeof createThreadSchema>;
    const thread = await prisma.helpdeskThread.create({
      data: {
        patientId: req.user!.patientId!,
        subject: data.subject,
        messages: {
          create: {
            senderId: req.user!.id,
            message: data.message,
          },
        },
      },
      include: {
        messages: { include: { sender: { select: { id: true, fullName: true, role: true } } } },
      },
    });

    await notifyAllAdmins({
      title: 'New Helpdesk Inquiry',
      body: `${req.user!.fullName}: ${data.subject}`,
      type: 'HELPDESK_MESSAGE',
      link: '/admin/helpdesk',
    });

    res.status(201).json({ thread });
  }
);

helpdeskRouter.post('/threads/:id/messages', validateBody(replySchema), async (req, res) => {
  const threadId = String(req.params.id);
  const { message } = req.body as z.infer<typeof replySchema>;
  const user = req.user!;

  const thread = await prisma.helpdeskThread.findUnique({
    where: { id: threadId },
    include: { patient: { select: { userId: true } } },
  });
  if (!thread) throw new AppError(404, 'Support thread not found');

  if (user.role === UserRole.PATIENT && thread.patientId !== user.patientId) {
    throw new AppError(403, 'You cannot reply to another patient thread');
  }

  const created = await prisma.$transaction(async (tx) => {
    const msg = await tx.helpdeskMessage.create({
      data: {
        threadId,
        senderId: user.id,
        message,
      },
      include: { sender: { select: { id: true, fullName: true, role: true } } },
    });

    await tx.helpdeskThread.update({
      where: { id: threadId },
      data: { status: HelpdeskStatus.OPEN, updatedAt: new Date() },
    });

    return msg;
  });

  if (user.role === UserRole.ADMIN) {
    await createNotification({
      userId: thread.patient.userId,
      title: 'Hospital Support Reply',
      body: `Reply on "${thread.subject}": ${message.slice(0, 80)}`,
      type: 'HELPDESK_REPLY',
      link: '/patient/helpdesk',
    });
  } else {
    await notifyAllAdmins({
      title: 'Patient Support Reply',
      body: `${user.fullName} replied on "${thread.subject}"`,
      type: 'HELPDESK_MESSAGE',
      link: '/admin/helpdesk',
    });
  }

  res.status(201).json({ message: created });
});

helpdeskRouter.patch(
  '/threads/:id/resolve',
  requireRole(UserRole.ADMIN),
  async (req, res) => {
    const thread = await prisma.helpdeskThread.update({
      where: { id: String(req.params.id) },
      data: { status: HelpdeskStatus.RESOLVED },
    });
    res.json({ thread });
  }
);
