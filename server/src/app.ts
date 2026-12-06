import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { prisma } from './lib/prisma.js';
import { verifyCronSecret } from './middleware/cronAuth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.js';
import { patientRouter } from './routes/patient.js';
import { uploadsRouter } from './routes/uploads.js';

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// Keep raw body available for Stripe webhook signature verification before JSON parsing
app.use('/api/webhooks/stripe', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', service: 'medislot-api', database: 'connected' });
  } catch {
    res.json({ status: 'ok', service: 'medislot-api', database: 'not_connected' });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/patient', patientRouter);

// Vercel Hobby Daily Cron (runs 1x/day via vercel.json)
app.get('/api/cron/daily', verifyCronSecret, async (_req, res) => {
  const now = new Date();
  const expired = await prisma.appointment.updateMany({
    where: {
      status: 'PENDING_PAYMENT',
      holdExpiresAt: { lt: now },
    },
    data: {
      status: 'EXPIRED',
    },
  });

  res.json({
    ok: true,
    expiredHoldsCleaned: expired.count,
    ranAt: now.toISOString(),
  });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.use(errorHandler);
