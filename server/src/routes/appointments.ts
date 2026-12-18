import {
  AppointmentStatus,
  BookingSource,
  PaymentMethod,
  PaymentStatus,
  UserRole,
  WaitlistStatus,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getHospitalTodayStr } from '../lib/hospitalTime.js';
import { prisma } from '../lib/prisma.js';
import { getStripeClient } from '../lib/stripe.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditService.js';
import {
  cancelAppointment,
  createDoctorAppointment,
  createPackageBooking,
  rescheduleAppointment,
  switchAppointmentToBackupDoctor,
} from '../services/bookingService.js';
import { createNotification } from '../services/notificationService.js';

export const appointmentsRouter = Router();

const createAppointmentSchema = z.object({
  doctorId: z.string().optional(),
  packageId: z.string().optional(),
  familyMemberId: z.string().nullable().optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  paymentMethod: z.enum(['ONLINE', 'PAY_AT_HOSPITAL']),
});

const rescheduleSchema = z.object({
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
});

const waitlistSchema = z.object({
  doctorId: z.string().min(1),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  preferredTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
});

const walkInSchema = z.object({
  patientEmail: z.string().trim().email(),
  patientName: z.string().trim().min(2).max(100),
  patientPhone: z
    .string()
    .trim()
    .regex(/^\+\d{1,4}\s?\d{6,14}$/, 'Include country code prefix'),
  doctorId: z.string().min(1),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  markPaidAtCounter: z.boolean().default(false),
});

function requirePatientId(patientId?: string): string {
  if (!patientId) throw new AppError(404, 'Patient profile not found');
  return patientId;
}

// Patient creates a doctor slot or health package booking
appointmentsRouter.post(
  '/appointments',
  authenticateJWT,
  requireRole(UserRole.PATIENT),
  validateBody(createAppointmentSchema),
  async (req, res) => {
    const patientId = requirePatientId(req.user!.patientId);
    const data = req.body as z.infer<typeof createAppointmentSchema>;

    if (!data.doctorId && !data.packageId) {
      throw new AppError(400, 'Either doctorId or packageId is required');
    }

    const reqOrigin =
      typeof req.headers.origin === 'string' &&
      (req.headers.origin.startsWith('http://localhost:') ||
        /^https:\/\/medi-slot(-[a-z0-9-]+)?\.vercel\.app$/i.test(req.headers.origin))
        ? req.headers.origin
        : undefined;

    if (data.packageId && !data.doctorId) {
      const result = await createPackageBooking({
        patientId,
        patientUserId: req.user!.id,
        familyMemberId: data.familyMemberId,
        packageId: data.packageId,
        dateStr: data.appointmentDate,
        startTime: data.startTime,
        paymentMethod: data.paymentMethod as PaymentMethod,
        clientOrigin: reqOrigin,
      });
      res.status(201).json(result);
      return;
    }

    const result = await createDoctorAppointment({
      patientId,
      patientUserId: req.user!.id,
      familyMemberId: data.familyMemberId,
      doctorId: data.doctorId!,
      dateStr: data.appointmentDate,
      startTime: data.startTime,
      paymentMethod: data.paymentMethod as PaymentMethod,
      source: BookingSource.ONLINE,
      clientOrigin: reqOrigin,
    });

    res.status(201).json(result);
  }
);

// Patient lists all their appointments (with live queue ahead count for checked-in/confirmed today)
appointmentsRouter.get(
  '/appointments/my',
  authenticateJWT,
  requireRole(UserRole.PATIENT),
  async (req, res) => {
    const patientId = requirePatientId(req.user!.patientId);

    const appointments = await prisma.appointment.findMany({
      where: { patientId },
      include: {
        doctor: {
          select: {
            id: true,
            fullName: true,
            roomNumber: true,
            consultationFee: true,
            department: { select: { name: true } },
          },
        },
        healthPackage: { select: { id: true, name: true, price: true } },
        familyMember: { select: { id: true, fullName: true, relation: true } },
        payment: true,
        vitals: true,
        prescription: true,
        medicalCertificate: true,
        review: true,
      },
      orderBy: [{ appointmentDate: 'desc' }, { startTime: 'desc' }],
    });

    const todayStr = getHospitalTodayStr();
    const enriched = await Promise.all(
      appointments.map(async (appt) => {
        let patientsAhead: number | null = null;
        if (
          appt.doctorId &&
          appt.appointmentDate.toISOString().slice(0, 10) === todayStr &&
          (appt.status === AppointmentStatus.CONFIRMED ||
            appt.status === AppointmentStatus.CHECKED_IN)
        ) {
          patientsAhead = await prisma.appointment.count({
            where: {
              doctorId: appt.doctorId,
              appointmentDate: appt.appointmentDate,
              status: { in: [AppointmentStatus.CHECKED_IN, AppointmentStatus.WITH_DOCTOR] },
              startTime: { lt: appt.startTime },
            },
          });
        }

        let leaveBackupSuggestion: {
          reason: string | null;
          backupDoctor: {
            id: string;
            fullName: string;
            roomNumber: string;
            department: { name: string };
          } | null;
        } | null = null;

        if (appt.doctorId && appt.status === AppointmentStatus.CONFIRMED) {
          const leave = await prisma.doctorLeave.findFirst({
            where: {
              doctorId: appt.doctorId,
              date: appt.appointmentDate,
            },
            include: {
              backupDoctor: {
                select: {
                  id: true,
                  fullName: true,
                  roomNumber: true,
                  department: { select: { name: true } },
                },
              },
            },
          });
          if (leave) {
            leaveBackupSuggestion = {
              reason: leave.reason,
              backupDoctor: leave.backupDoctor,
            };
          }
        }

        return { ...appt, patientsAhead, leaveBackupSuggestion };
      })
    );

    res.json({ appointments: enriched });
  }
);

// Verify Stripe Checkout return session status cleanly for UI
appointmentsRouter.get(
  '/appointments/verify-session',
  authenticateJWT,
  requireRole(UserRole.PATIENT),
  async (req, res) => {
    const sessionId = String(req.query.sessionId || '').trim();
    if (!sessionId) throw new AppError(400, 'sessionId is required');

    const payment = await prisma.payment.findUnique({
      where: { stripeSessionId: sessionId },
      include: {
        appointment: {
          include: {
            doctor: { select: { fullName: true, roomNumber: true } },
            healthPackage: { select: { name: true } },
          },
        },
      },
    });

    if (!payment || payment.appointment.patientId !== req.user!.patientId) {
      throw new AppError(404, 'Payment session not found');
    }

    // Fallback check against Stripe in case user landed before webhook delivery
    if (payment.status === PaymentStatus.UNPAID) {
      const stripe = getStripeClient();
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.payment_status === 'paid') {
        await prisma.$transaction(async (tx) => {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: PaymentStatus.PAID,
              paidAt: new Date(),
              stripePaymentIntentId:
                typeof session.payment_intent === 'string' ? session.payment_intent : null,
            },
          });
          await tx.appointment.update({
            where: { id: payment.appointmentId },
            data: { status: AppointmentStatus.CONFIRMED, holdExpiresAt: null },
          });
        });
      }
    }

    const updated = await prisma.appointment.findUnique({
      where: { id: payment.appointmentId },
      include: {
        doctor: { select: { fullName: true, roomNumber: true } },
        healthPackage: { select: { name: true } },
        payment: true,
      },
    });

    res.json({ appointment: updated });
  }
);

appointmentsRouter.patch(
  '/appointments/:id/reschedule',
  authenticateJWT,
  requireRole(UserRole.PATIENT),
  validateBody(rescheduleSchema),
  async (req, res) => {
    const patientId = requirePatientId(req.user!.patientId);
    const data = req.body as z.infer<typeof rescheduleSchema>;
    const updated = await rescheduleAppointment({
      appointmentId: String(req.params.id),
      patientId,
      patientUserId: req.user!.id,
      newDateStr: data.appointmentDate,
      newStartTime: data.startTime,
    });
    res.json({ appointment: updated });
  }
);

appointmentsRouter.patch(
  '/appointments/:id/cancel',
  authenticateJWT,
  requireRole(UserRole.PATIENT),
  validateBody(z.object({ reason: z.string().trim().max(300).optional() })),
  async (req, res) => {
    const patientId = requirePatientId(req.user!.patientId);
    const result = await cancelAppointment({
      appointmentId: String(req.params.id),
      patientId,
      patientUserId: req.user!.id,
      reason: (req.body as { reason?: string }).reason,
    });
    res.json(result);
  }
);

appointmentsRouter.patch(
  '/appointments/:id/switch-backup',
  authenticateJWT,
  requireRole(UserRole.PATIENT),
  validateBody(z.object({ startTime: z.string().regex(/^\d{2}:\d{2}$/).optional() })),
  async (req, res) => {
    const patientId = requirePatientId(req.user!.patientId);
    const updated = await switchAppointmentToBackupDoctor({
      appointmentId: String(req.params.id),
      patientId,
      patientUserId: req.user!.id,
      preferredStartTime: (req.body as { startTime?: string }).startTime,
    });
    res.json({ appointment: updated });
  }
);

// --- Waitlist ("Notify Me") ---
appointmentsRouter.post(
  '/waitlist',
  authenticateJWT,
  requireRole(UserRole.PATIENT),
  validateBody(waitlistSchema),
  async (req, res) => {
    const patientId = requirePatientId(req.user!.patientId);
    const data = req.body as z.infer<typeof waitlistSchema>;
    const targetDate = new Date(`${data.targetDate}T00:00:00.000Z`);

    const existing = await prisma.slotWaitlist.findFirst({
      where: {
        patientId,
        doctorId: data.doctorId,
        targetDate,
        status: WaitlistStatus.ACTIVE,
      },
    });
    if (existing) {
      res.json({ waitlist: existing, alreadyJoined: true });
      return;
    }

    const entry = await prisma.slotWaitlist.create({
      data: {
        patientId,
        doctorId: data.doctorId,
        targetDate,
        preferredTime: data.preferredTime || null,
        status: WaitlistStatus.ACTIVE,
      },
    });

    res.status(201).json({ waitlist: entry });
  }
);

appointmentsRouter.get(
  '/waitlist/my',
  authenticateJWT,
  requireRole(UserRole.PATIENT),
  async (req, res) => {
    const patientId = requirePatientId(req.user!.patientId);
    const entries = await prisma.slotWaitlist.findMany({
      where: { patientId },
      include: { doctor: { select: { id: true, fullName: true, department: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ waitlist: entries });
  }
);

// --- Admin Walk-in Booking & Refund Execution ---
appointmentsRouter.post(
  '/admin/appointments/walk-in',
  authenticateJWT,
  requireRole(UserRole.ADMIN),
  validateBody(walkInSchema),
  async (req, res) => {
    const data = req.body as z.infer<typeof walkInSchema>;
    const normalizedEmail = data.patientEmail.toLowerCase();

    let patientUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { patientProfile: true },
    });

    if (!patientUser) {
      const tempPasswordHash = await bcrypt.hash(randomBytes(12).toString('hex'), 10);
      patientUser = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash: tempPasswordHash,
          fullName: data.patientName,
          phone: data.patientPhone,
          role: UserRole.PATIENT,
          patientProfile: {
            create: {
              phone: data.patientPhone,
              allergies: [],
              chronicConditions: [],
            },
          },
        },
        include: { patientProfile: true },
      });
    }

    if (!patientUser.patientProfile) {
      throw new AppError(400, 'Target email belongs to a non-patient account');
    }

    const result = await createDoctorAppointment({
      patientId: patientUser.patientProfile.id,
      patientUserId: patientUser.id,
      doctorId: data.doctorId,
      dateStr: data.appointmentDate,
      startTime: data.startTime,
      paymentMethod: PaymentMethod.PAY_AT_HOSPITAL,
      source: BookingSource.WALK_IN,
      markPaidAtCounter: data.markPaidAtCounter,
      adminActorId: req.user!.id,
    });

    res.status(201).json(result);
  }
);

appointmentsRouter.get(
  '/admin/refunds',
  authenticateJWT,
  requireRole(UserRole.ADMIN),
  async (_req, res) => {
    const refunds = await prisma.payment.findMany({
      where: { status: { in: [PaymentStatus.REFUND_PENDING, PaymentStatus.REFUNDED] } },
      include: {
        appointment: {
          include: {
            patient: { include: { user: { select: { fullName: true, email: true } } } },
            doctor: { select: { fullName: true } },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ refunds });
  }
);

appointmentsRouter.post(
  '/admin/payments/:paymentId/refund',
  authenticateJWT,
  requireRole(UserRole.ADMIN),
  async (req, res) => {
    const payment = await prisma.payment.findUnique({
      where: { id: String(req.params.paymentId) },
      include: {
        appointment: {
          include: { patient: { select: { userId: true } } },
        },
      },
    });

    if (!payment) throw new AppError(404, 'Payment record not found');
    if (payment.status !== PaymentStatus.REFUND_PENDING) {
      throw new AppError(400, 'Payment is not pending refund');
    }

    let stripeRefundId: string | null = null;
    if (payment.stripePaymentIntentId) {
      const stripe = getStripeClient();
      const refund = await stripe.refunds.create({
        payment_intent: payment.stripePaymentIntentId,
      });
      stripeRefundId = refund.id;
    }

    const updated = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.REFUNDED,
        refundedAt: new Date(),
        stripeRefundId,
      },
    });

    await Promise.all([
      createNotification({
        userId: payment.appointment.patient.userId,
        title: 'Refund Processed',
        body: `Your refund for booking ${payment.appointment.bookingCode} has been processed.`,
        type: 'REFUND_PROCESSED',
        link: '/patient/appointments',
      }),
      recordAuditLog({
        actorId: req.user!.id,
        action: 'PROCESS_STRIPE_REFUND',
        entityType: 'Payment',
        entityId: payment.id,
        metadata: { amount: payment.amount, stripeRefundId },
      }),
    ]);

    res.json({ payment: updated });
  }
);
