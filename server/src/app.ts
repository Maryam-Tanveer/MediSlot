import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import * as helmetModule from 'helmet';
import {
  addDaysToDateStr,
  getHospitalDayUtcBounds,
  getHospitalTodayStr,
  getHospitalWallTimeMs,
  toDbDate,
} from './lib/hospitalTime.js';
import { prisma } from './lib/prisma.js';
import { verifyCronSecret } from './middleware/cronAuth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { adminRouter } from './routes/admin.js';
import { adminCounterRouter } from './routes/adminCounter.js';
import { adminFinanceRouter } from './routes/adminFinance.js';
import { appointmentsRouter } from './routes/appointments.js';
import { authRouter } from './routes/auth.js';
import { doctorRouter } from './routes/doctor.js';
import { doctorApplicationsRouter } from './routes/doctorApplications.js';
import { doctorOpdRouter } from './routes/doctorOpd.js';
import { helpdeskRouter } from './routes/helpdesk.js';
import { notificationsRouter } from './routes/notifications.js';
import { patientRouter } from './routes/patient.js';
import { patientCareRouter } from './routes/patientCare.js';
import { publicRouter } from './routes/public.js';
import { uploadsRouter } from './routes/uploads.js';
import { webhooksRouter } from './routes/webhooks.js';
import { createBulkNotifications, notifyAllAdmins } from './services/notificationService.js';
import { expireStaleHoldsAndNotify } from './services/waitlistService.js';

export const app = express();
app.set('trust proxy', 1);

const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => process.env.NODE_ENV === 'test' || req.path.startsWith('/webhooks/'),
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

const helmet =
  (helmetModule as unknown as { default?: () => express.RequestHandler }).default ??
  (helmetModule as unknown as () => express.RequestHandler);

const configuredOrigins = new Set(
  [
    'http://localhost:5173',
    'https://medi-slot-vfut.vercel.app',
    ...(process.env.CLIENT_URL || '')
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  ]
);

export function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, '');
  if (configuredOrigins.has(normalized)) return true;
  return /^https:\/\/medi-slot(-[a-z0-9-]+)?\.vercel\.app$/i.test(normalized);
}

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  })
);

// Keep raw body available for Stripe webhook signature verification before JSON parsing
app.use('/api/webhooks/stripe', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '1mb' }));
app.use('/api', apiRateLimiter);

app.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'medislot-api', health: '/api/health' });
});

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', service: 'medislot-api', database: 'connected' });
  } catch {
    res.json({ status: 'ok', service: 'medislot-api', database: 'not_connected' });
  }
});

app.use('/api/webhooks', webhooksRouter);
app.use('/api/public', publicRouter);
app.use('/api/auth', authRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/patient', patientRouter);
app.use('/api/patient', patientCareRouter);
app.use('/api/doctor-applications', doctorApplicationsRouter);
app.use('/api/doctor', doctorRouter);
app.use('/api/doctor', doctorOpdRouter);
app.use('/api/admin', adminRouter);
app.use('/api/admin/counter', adminCounterRouter);
app.use('/api/admin/finance', adminFinanceRouter);
app.use('/api/helpdesk', helpdeskRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api', appointmentsRouter);

// Vercel Hobby Daily Cron (runs 1x/day via vercel.json)
app.get('/api/cron/daily', verifyCronSecret, async (_req, res) => {
  const now = new Date();
  const { expiredCount, notifiedCount } = await expireStaleHoldsAndNotify();

  // Send daily appointment reminders for today and tomorrow (in hospital timezone)
  const todayStr = getHospitalTodayStr(now);
  const tomorrowStr = addDaysToDateStr(todayStr, 1);
  const today = toDbDate(todayStr);
  const tomorrow = toDbDate(tomorrowStr);

  const upcomingAppointments = await prisma.appointment.findMany({
    where: {
      status: 'CONFIRMED',
      appointmentDate: { in: [today, tomorrow] },
    },
    include: {
      patient: { select: { userId: true } },
      doctor: { select: { fullName: true, roomNumber: true } },
    },
  });

  await createBulkNotifications(
    upcomingAppointments.map((appt) => ({
      userId: appt.patient.userId,
      title: 'Upcoming Hospital Appointment Reminder',
      body: `Reminder: ${appt.appointmentDate.toISOString().slice(0, 10)} at ${appt.startTime}${
        appt.doctor ? ` with ${appt.doctor.fullName} (${appt.doctor.roomNumber})` : ''
      }.`,
      type: 'APPOINTMENT_REMINDER',
      link: '/patient/appointments',
    }))
  );

  // Doctor medical license expiry alerts (next 30 days)
  const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const expiringDoctors = await prisma.doctor.findMany({
    where: {
      isActive: true,
      licenseExpiry: { lte: thirtyDaysLater },
    },
    select: { id: true, userId: true, fullName: true, licenseExpiry: true },
  });

  if (expiringDoctors.length > 0) {
    await createBulkNotifications(
      expiringDoctors.map((doc) => ({
        userId: doc.userId,
        title: 'Medical License Renewal Reminder',
        body: `Your medical license expires on ${doc.licenseExpiry.toISOString().slice(0, 10)}. Please renew and notify Admin.`,
        type: 'LICENSE_EXPIRY',
        link: '/doctor/profile',
      }))
    );

    await notifyAllAdmins({
      title: 'Doctor License Expiry Alert',
      body: `${expiringDoctors.length} active doctor(s) have medical licenses expiring within 30 days.`,
      type: 'LICENSE_EXPIRY_ADMIN',
      link: '/admin/setup',
    });
  }

  res.json({
    ok: true,
    expiredHoldsCleaned: expiredCount,
    waitlistNotificationsSent: notifiedCount,
    remindersSent: upcomingAppointments.length,
    expiringLicenseAlerts: expiringDoctors.length,
    ranAt: now.toISOString(),
  });
});

// Frequent hold expiry + 2-hour prior appointment reminders endpoint (for external schedulers / Vercel Pro)
app.get('/api/cron/reminders', verifyCronSecret, async (_req, res) => {
  const now = new Date();
  const { expiredCount, notifiedCount } = await expireStaleHoldsAndNotify();

  const todayStr = getHospitalTodayStr(now);
  const todayDate = toDbDate(todayStr);
  const todaysConfirmed = await prisma.appointment.findMany({
    where: {
      status: 'CONFIRMED',
      appointmentDate: todayDate,
    },
    include: {
      patient: { select: { userId: true } },
      doctor: { select: { fullName: true, roomNumber: true } },
    },
  });

  const candidateTargets = todaysConfirmed.filter((appt) => {
    const apptMs = getHospitalWallTimeMs(todayStr, appt.startTime);
    const diffMins = (apptMs - now.getTime()) / 60000;
    return diffMins >= 90 && diffMins <= 150;
  });

  // Deduplicate 2-hour reminders so repeated 15-minute cron pings notify each booking once
  let twoHourTargets = candidateTargets;
  if (candidateTargets.length > 0) {
    const { start } = getHospitalDayUtcBounds(todayStr);
    const alreadySent = await prisma.notification.findMany({
      where: {
        type: 'APPOINTMENT_REMINDER_2H',
        createdAt: { gte: start },
        userId: { in: candidateTargets.map((a) => a.patient.userId) },
      },
      select: { body: true },
    });
    twoHourTargets = candidateTargets.filter(
      (appt) => !alreadySent.some((n) => n.body.includes(appt.bookingCode))
    );
  }

  if (twoHourTargets.length > 0) {
    await createBulkNotifications(
      twoHourTargets.map((appt) => ({
        userId: appt.patient.userId,
        title: '2-Hour Appointment Reminder',
        body: `Your hospital checkup (${appt.bookingCode}) starts soon at ${appt.startTime}${
          appt.doctor ? ` with ${appt.doctor.fullName} (${appt.doctor.roomNumber})` : ''
        }. Please arrive 15 mins early with your QR slip.`,
        type: 'APPOINTMENT_REMINDER_2H',
        link: '/patient/appointments',
      }))
    );
  }

  res.json({
    ok: true,
    expiredHoldsCleaned: expiredCount,
    waitlistNotificationsSent: notifiedCount,
    twoHourRemindersSent: twoHourTargets.length,
    ranAt: now.toISOString(),
  });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.use(errorHandler);

export default app;
