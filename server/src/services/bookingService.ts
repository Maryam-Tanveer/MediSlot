import {
  AppointmentStatus,
  BookingSource,
  PaymentMethod,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { randomBytes } from 'node:crypto';
import {
  getHospitalTodayStr,
  getHospitalWallTimeMs,
  toDbDate,
} from '../lib/hospitalTime.js';
import { prisma } from '../lib/prisma.js';
import { getStripeClient } from '../lib/stripe.js';
import { AppError } from '../middleware/errorHandler.js';
import { recordAuditLog } from './auditService.js';
import { createNotification, notifyAllAdmins } from './notificationService.js';
import { formatTime12h, getDoctorAvailableSlots } from './slotEngine.js';
import { notifyWaitlistForSlot } from './waitlistService.js';

const CUTOFF_HOURS = 2;

function getPrimaryClientUrl(preferredOrigin?: string): string {
  if (preferredOrigin) {
    return preferredOrigin.trim().replace(/\/+$/, '');
  }
  const raw = process.env.CLIENT_URL || 'https://medi-slot-vfut.vercel.app';
  const first = raw
    .split(',')
    .map((url) => url.trim().replace(/\/+$/, ''))
    .find(Boolean);
  return first || 'http://localhost:5173';
}

function buildBookingCode() {
  const datePart = getHospitalTodayStr().slice(2).replace(/-/g, '');
  const rand = randomBytes(2).toString('hex').toUpperCase();
  return `MS-${datePart}-${rand}`;
}

function getAppointmentTimestampMs(dateObj: Date, hhmm: string): number {
  const dateStr = dateObj.toISOString().slice(0, 10);
  return getHospitalWallTimeMs(dateStr, hhmm);
}

function isBeforeCutoff(appointmentDate: Date, startTime: string): boolean {
  const apptMs = getAppointmentTimestampMs(appointmentDate, startTime);
  return apptMs - Date.now() >= CUTOFF_HOURS * 60 * 60 * 1000;
}

export async function createDoctorAppointment(input: {
  patientId: string;
  patientUserId: string;
  familyMemberId?: string | null;
  doctorId: string;
  dateStr: string;
  startTime: string;
  paymentMethod: PaymentMethod;
  source?: BookingSource;
  markPaidAtCounter?: boolean;
  adminActorId?: string;
  clientOrigin?: string;
}) {
  const availability = await getDoctorAvailableSlots(input.doctorId, input.dateStr);
  if (!availability) {
    throw new AppError(404, 'Doctor not found or inactive');
  }
  if (availability.onLeave) {
    throw new AppError(400, 'Doctor is on leave on this date');
  }

  const slot = availability.slots.find((s) => s.time === input.startTime);
  if (!slot || !slot.available) {
    throw new AppError(409, 'Selected time slot is no longer available');
  }

  const [doctor, familyMember] = await Promise.all([
    prisma.doctor.findUnique({
      where: { id: input.doctorId },
      select: { id: true, fullName: true, roomNumber: true, consultationFee: true, userId: true },
    }),
    input.familyMemberId
      ? prisma.familyMember.findFirst({
          where: { id: input.familyMemberId, patientId: input.patientId },
          select: { id: true, fullName: true },
        })
      : null,
  ]);

  if (!doctor) throw new AppError(404, 'Doctor not found');
  if (input.familyMemberId && !familyMember) {
    throw new AppError(404, 'Selected family member not found');
  }

  const appointmentDate = toDbDate(input.dateStr);
  const isOnline = input.paymentMethod === PaymentMethod.ONLINE;
  const holdExpiresAt = isOnline ? new Date(Date.now() + 10 * 60 * 1000) : null;
  const bookingCode = buildBookingCode();

  let created;
  try {
    created = await prisma.$transaction(async (tx) => {
      // Expire stale holds on this exact slot so unique partial index frees cleanly
      await tx.appointment.updateMany({
        where: {
          doctorId: input.doctorId,
          appointmentDate,
          startTime: input.startTime,
          status: AppointmentStatus.PENDING_PAYMENT,
          holdExpiresAt: { lt: new Date() },
        },
        data: { status: AppointmentStatus.EXPIRED },
      });

      const appt = await tx.appointment.create({
        data: {
          bookingCode,
          patientId: input.patientId,
          familyMemberId: input.familyMemberId || null,
          doctorId: input.doctorId,
          appointmentDate,
          startTime: input.startTime,
          source: input.source || BookingSource.ONLINE,
          paymentMethod: input.paymentMethod,
          status: isOnline ? AppointmentStatus.PENDING_PAYMENT : AppointmentStatus.CONFIRMED,
          holdExpiresAt,
          payment: {
            create: {
              amount: doctor.consultationFee,
              currency: (process.env.STRIPE_CURRENCY || 'pkr').toLowerCase(),
              method: input.paymentMethod,
              status:
                !isOnline && input.markPaidAtCounter
                  ? PaymentStatus.PAID
                  : PaymentStatus.UNPAID,
              paidAt: !isOnline && input.markPaidAtCounter ? new Date() : null,
              collectedByAdminId:
                !isOnline && input.markPaidAtCounter ? input.adminActorId || null : null,
            },
          },
        },
        include: {
          doctor: { select: { id: true, fullName: true, roomNumber: true, consultationFee: true } },
          familyMember: { select: { id: true, fullName: true, relation: true } },
          payment: true,
        },
      });

      return appt;
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new AppError(409, 'This slot was just booked by another patient');
    }
    throw err;
  }

  if (isOnline) {
    const stripe = getStripeClient();
    const clientUrl = getPrimaryClientUrl(input.clientOrigin);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      line_items: [
        {
          price_data: {
            currency: (process.env.STRIPE_CURRENCY || 'pkr').toLowerCase(),
            unit_amount: doctor.consultationFee * 100,
            product_data: {
              name: `OPD Consultation — ${doctor.fullName}`,
              description: `${input.dateStr} at ${formatTime12h(input.startTime)} (${doctor.roomNumber})`,
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        appointmentId: created.id,
        paymentId: created.payment!.id,
      },
      success_url: `${clientUrl}/booking/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/booking/cancel?appointmentId=${created.id}`,
    });

    await prisma.payment.update({
      where: { id: created.payment!.id },
      data: { stripeSessionId: session.id },
    });

    return { appointment: created, checkoutUrl: session.url };
  }

  await Promise.all([
    createNotification({
      userId: input.patientUserId,
      title: 'Appointment Confirmed (Pay at Hospital)',
      body: `Booked with ${doctor.fullName} on ${input.dateStr} at ${formatTime12h(
        input.startTime
      )} (${doctor.roomNumber}). Code: ${created.bookingCode}`,
      type: 'APPOINTMENT_CONFIRMED',
      link: '/patient/appointments',
    }),
    createNotification({
      userId: doctor.userId,
      title: 'New Appointment Booked',
      body: `Slot booked on ${input.dateStr} at ${formatTime12h(input.startTime)} (${created.bookingCode}).`,
      type: 'NEW_APPOINTMENT',
      link: '/doctor',
    }),
  ]);

  if (input.adminActorId && input.source === BookingSource.WALK_IN) {
    await recordAuditLog({
      actorId: input.adminActorId,
      action: 'CREATE_WALK_IN_BOOKING',
      entityType: 'Appointment',
      entityId: created.id,
      metadata: { bookingCode: created.bookingCode, markPaidAtCounter: Boolean(input.markPaidAtCounter) },
    });
  }

  return { appointment: created, checkoutUrl: null };
}

export async function createPackageBooking(input: {
  patientId: string;
  patientUserId: string;
  familyMemberId?: string | null;
  packageId: string;
  dateStr: string;
  startTime: string;
  paymentMethod: PaymentMethod;
  clientOrigin?: string;
}) {
  const pkg = await prisma.healthPackage.findFirst({
    where: { id: input.packageId, isActive: true },
  });
  if (!pkg) throw new AppError(404, 'Health package not found');

  const appointmentDate = toDbDate(input.dateStr);
  const isOnline = input.paymentMethod === PaymentMethod.ONLINE;
  const bookingCode = buildBookingCode();

  const created = await prisma.appointment.create({
    data: {
      bookingCode,
      patientId: input.patientId,
      familyMemberId: input.familyMemberId || null,
      packageId: pkg.id,
      appointmentDate,
      startTime: input.startTime,
      source: BookingSource.ONLINE,
      paymentMethod: input.paymentMethod,
      status: isOnline ? AppointmentStatus.PENDING_PAYMENT : AppointmentStatus.CONFIRMED,
      holdExpiresAt: isOnline ? new Date(Date.now() + 10 * 60 * 1000) : null,
      payment: {
        create: {
          amount: pkg.price,
          currency: (process.env.STRIPE_CURRENCY || 'pkr').toLowerCase(),
          method: input.paymentMethod,
          status: PaymentStatus.UNPAID,
        },
      },
    },
    include: { healthPackage: true, payment: true },
  });

  if (isOnline) {
    const stripe = getStripeClient();
    const clientUrl = getPrimaryClientUrl(input.clientOrigin);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      line_items: [
        {
          price_data: {
            currency: (process.env.STRIPE_CURRENCY || 'pkr').toLowerCase(),
            unit_amount: pkg.price * 100,
            product_data: {
              name: `Health Package — ${pkg.name}`,
              description: `${input.dateStr} at ${formatTime12h(input.startTime)}`,
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        appointmentId: created.id,
        paymentId: created.payment!.id,
      },
      success_url: `${clientUrl}/booking/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/booking/cancel?appointmentId=${created.id}`,
    });

    await prisma.payment.update({
      where: { id: created.payment!.id },
      data: { stripeSessionId: session.id },
    });

    return { appointment: created, checkoutUrl: session.url };
  }

  await createNotification({
    userId: input.patientUserId,
    title: 'Health Package Confirmed',
    body: `${pkg.name} booked for ${input.dateStr} at ${formatTime12h(input.startTime)}. Code: ${created.bookingCode}`,
    type: 'APPOINTMENT_CONFIRMED',
    link: '/patient/appointments',
  });

  return { appointment: created, checkoutUrl: null };
}

export async function rescheduleAppointment(input: {
  appointmentId: string;
  patientId: string;
  patientUserId: string;
  newDateStr: string;
  newStartTime: string;
}) {
  const existing = await prisma.appointment.findFirst({
    where: { id: input.appointmentId, patientId: input.patientId },
    include: { doctor: true },
  });

  if (!existing) throw new AppError(404, 'Appointment not found');
  if (existing.status !== AppointmentStatus.CONFIRMED) {
    throw new AppError(400, 'Only confirmed appointments can be rescheduled');
  }
  if (!existing.doctorId) {
    throw new AppError(400, 'Health package bookings cannot be rescheduled via doctor slots');
  }

  const doctorOnLeave = await prisma.doctorLeave.findFirst({
    where: { doctorId: existing.doctorId, date: existing.appointmentDate },
  });

  if (!doctorOnLeave && !isBeforeCutoff(existing.appointmentDate, existing.startTime)) {
    throw new AppError(400, `Free reschedule is only available at least ${CUTOFF_HOURS} hours before checkup`);
  }

  const availability = await getDoctorAvailableSlots(existing.doctorId, input.newDateStr);
  if (!availability || availability.onLeave) {
    throw new AppError(400, 'Doctor is unavailable on the requested date');
  }
  const slot = availability.slots.find((s) => s.time === input.newStartTime);
  if (!slot || !slot.available) {
    throw new AppError(409, 'Selected new slot is not available');
  }

  const oldDate = existing.appointmentDate;
  const oldTime = existing.startTime;
  const newDate = new Date(`${input.newDateStr}T00:00:00.000Z`);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.appointment.updateMany({
      where: {
        doctorId: existing.doctorId,
        appointmentDate: newDate,
        startTime: input.newStartTime,
        status: AppointmentStatus.PENDING_PAYMENT,
        holdExpiresAt: { lt: new Date() },
      },
      data: { status: AppointmentStatus.EXPIRED },
    });

    return tx.appointment.update({
      where: { id: existing.id },
      data: {
        appointmentDate: newDate,
        startTime: input.newStartTime,
      },
      include: { doctor: true, payment: true },
    });
  });

  await notifyWaitlistForSlot(existing.doctorId, oldDate, oldTime);

  await createNotification({
    userId: input.patientUserId,
    title: 'Appointment Rescheduled',
    body: `Updated to ${input.newDateStr} at ${formatTime12h(input.newStartTime)}.`,
    type: 'APPOINTMENT_RESCHEDULED',
    link: '/patient/appointments',
  });

  return updated;
}

export async function cancelAppointment(input: {
  appointmentId: string;
  patientId: string;
  patientUserId: string;
  reason?: string;
}) {
  const existing = await prisma.appointment.findFirst({
    where: { id: input.appointmentId, patientId: input.patientId },
    include: { payment: true, doctor: true },
  });

  if (!existing) throw new AppError(404, 'Appointment not found');
  if (
    existing.status !== AppointmentStatus.CONFIRMED &&
    existing.status !== AppointmentStatus.PENDING_PAYMENT
  ) {
    throw new AppError(400, 'Only upcoming confirmed or pending appointments can be cancelled');
  }

  const doctorLeave = existing.doctorId
    ? await prisma.doctorLeave.findFirst({
        where: { doctorId: existing.doctorId, date: existing.appointmentDate },
      })
    : null;

  const eligibleForRefund =
    existing.payment?.status === PaymentStatus.PAID &&
    (Boolean(doctorLeave) || isBeforeCutoff(existing.appointmentDate, existing.startTime));

  const updated = await prisma.$transaction(async (tx) => {
    const appt = await tx.appointment.update({
      where: { id: existing.id },
      data: {
        status: AppointmentStatus.CANCELLED,
        cancelledAt: new Date(),
        cancellationReason: input.reason || 'Cancelled by patient',
      },
    });

    if (eligibleForRefund && existing.payment) {
      await tx.payment.update({
        where: { id: existing.payment.id },
        data: {
          status: PaymentStatus.REFUND_PENDING,
          refundReason: input.reason || 'Patient cancelled within cutoff window',
        },
      });
    }

    return appt;
  });

  if (existing.doctorId) {
    await notifyWaitlistForSlot(existing.doctorId, existing.appointmentDate, existing.startTime);
  }

  if (eligibleForRefund) {
    await notifyAllAdmins({
      title: 'Refund Request Pending',
      body: `Booking ${existing.bookingCode} was cancelled and is awaiting Stripe refund approval.`,
      type: 'REFUND_REQUEST',
      link: '/admin/finance',
    });
  }

  await createNotification({
    userId: input.patientUserId,
    title: 'Appointment Cancelled',
    body: eligibleForRefund
      ? `Booking ${existing.bookingCode} cancelled. Refund request sent for Admin processing.`
      : `Booking ${existing.bookingCode} has been cancelled.`,
    type: 'APPOINTMENT_CANCELLED',
    link: '/patient/appointments',
  });

  return { appointment: updated, refundRequested: eligibleForRefund };
}

/**
 * Allows a patient whose doctor is on leave to switch their confirmed appointment
 * directly to the Admin-suggested backup doctor on the same date.
 */
export async function switchAppointmentToBackupDoctor(input: {
  appointmentId: string;
  patientId: string;
  patientUserId: string;
  preferredStartTime?: string;
}) {
  const existing = await prisma.appointment.findFirst({
    where: { id: input.appointmentId, patientId: input.patientId },
    include: { doctor: true },
  });

  if (!existing) throw new AppError(404, 'Appointment not found');
  if (existing.status !== AppointmentStatus.CONFIRMED) {
    throw new AppError(400, 'Only confirmed appointments can be switched to a backup doctor');
  }
  if (!existing.doctorId) {
    throw new AppError(400, 'Health package bookings do not use backup doctors');
  }

  const leave = await prisma.doctorLeave.findFirst({
    where: {
      doctorId: existing.doctorId,
      date: existing.appointmentDate,
      backupDoctorId: { not: null },
    },
    include: {
      backupDoctor: { select: { id: true, fullName: true, roomNumber: true, userId: true, isActive: true } },
    },
  });

  if (!leave || !leave.backupDoctor || !leave.backupDoctor.isActive) {
    throw new AppError(400, 'No active backup doctor has been assigned for this leave date');
  }

  const dateStr = existing.appointmentDate.toISOString().slice(0, 10);
  const availability = await getDoctorAvailableSlots(leave.backupDoctor.id, dateStr);
  if (!availability || availability.onLeave) {
    throw new AppError(400, 'Suggested backup doctor has no open OPD schedule on this date');
  }

  const openSlots = availability.slots.filter((s) => s.available);
  if (openSlots.length === 0) {
    throw new AppError(409, 'Suggested backup doctor has no available slots left on this date');
  }

  const requestedSlot =
    (input.preferredStartTime && openSlots.find((s) => s.time === input.preferredStartTime)) ||
    openSlots.find((s) => s.time === existing.startTime) ||
    openSlots[0];

  let updated;
  try {
    updated = await prisma.$transaction(async (tx) => {
      await tx.appointment.updateMany({
        where: {
          doctorId: leave.backupDoctor!.id,
          appointmentDate: existing.appointmentDate,
          startTime: requestedSlot.time,
          status: AppointmentStatus.PENDING_PAYMENT,
          holdExpiresAt: { lt: new Date() },
        },
        data: { status: AppointmentStatus.EXPIRED },
      });

      return tx.appointment.update({
        where: { id: existing.id },
        data: {
          doctorId: leave.backupDoctor!.id,
          startTime: requestedSlot.time,
        },
        include: { doctor: true, payment: true },
      });
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new AppError(409, 'Backup doctor slot was just booked; please retry');
    }
    throw err;
  }

  await Promise.all([
    createNotification({
      userId: input.patientUserId,
      title: 'Switched to Backup Doctor',
      body: `Appointment ${existing.bookingCode} moved to ${leave.backupDoctor.fullName} (${leave.backupDoctor.roomNumber}) on ${dateStr} at ${formatTime12h(
        requestedSlot.time
      )}.`,
      type: 'BACKUP_DOCTOR_ACCEPTED',
      link: '/patient/appointments',
    }),
    createNotification({
      userId: leave.backupDoctor.userId,
      title: 'Backup OPD Appointment Assigned',
      body: `Patient switched to your OPD on ${dateStr} at ${formatTime12h(
        requestedSlot.time
      )} (${existing.bookingCode}).`,
      type: 'NEW_APPOINTMENT',
      link: '/doctor',
    }),
  ]);

  return updated;
}
