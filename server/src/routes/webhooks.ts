import { AppointmentStatus, PaymentStatus } from '@prisma/client';
import { Router } from 'express';
import type Stripe from 'stripe';
import { prisma } from '../lib/prisma.js';
import { getStripeClient } from '../lib/stripe.js';
import { createNotification } from '../services/notificationService.js';
import { formatTime12h } from '../services/slotEngine.js';
import { notifyWaitlistForSlot } from '../services/waitlistService.js';

export const webhooksRouter = Router();

webhooksRouter.post('/stripe', async (req, res) => {
  const signature = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret || webhookSecret === 'whsec_...') {
    res.status(400).json({ error: 'Stripe webhook secret or signature missing' });
    return;
  }

  let event: Stripe.Event;
  try {
    const stripe = getStripeClient();
    event = stripe.webhooks.constructEvent(req.body as Buffer, signature, webhookSecret);
  } catch (err) {
    console.error('Stripe webhook signature verification failed:', err);
    res.status(400).json({ error: 'Invalid Stripe signature' });
    return;
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const appointmentId = session.metadata?.appointmentId;
    const paymentId = session.metadata?.paymentId;

    if (appointmentId && paymentId) {
      const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
      if (payment && payment.status !== PaymentStatus.PAID) {
        const appt = await prisma.$transaction(async (tx) => {
          await tx.payment.update({
            where: { id: paymentId },
            data: {
              status: PaymentStatus.PAID,
              paidAt: new Date(),
              stripePaymentIntentId:
                typeof session.payment_intent === 'string' ? session.payment_intent : null,
            },
          });

          return tx.appointment.update({
            where: { id: appointmentId },
            data: {
              status: AppointmentStatus.CONFIRMED,
              holdExpiresAt: null,
            },
            include: {
              patient: { select: { userId: true } },
              doctor: { select: { fullName: true, roomNumber: true, userId: true } },
            },
          });
        });

        await createNotification({
          userId: appt.patient.userId,
          title: 'Payment Received & Appointment Confirmed',
          body: appt.doctor
            ? `Confirmed with ${appt.doctor.fullName} on ${appt.appointmentDate
                .toISOString()
                .slice(0, 10)} at ${formatTime12h(appt.startTime)} (${appt.doctor.roomNumber}).`
            : `Health package booking ${appt.bookingCode} confirmed.`,
          type: 'APPOINTMENT_CONFIRMED',
          link: '/patient/appointments',
        });

        if (appt.doctor) {
          await createNotification({
            userId: appt.doctor.userId,
            title: 'New Paid Appointment',
            body: `Slot booked on ${appt.appointmentDate.toISOString().slice(0, 10)} at ${formatTime12h(
              appt.startTime
            )} (${appt.bookingCode}).`,
            type: 'NEW_APPOINTMENT',
            link: '/doctor',
          });
        }
      }
    }
  }

  if (event.type === 'checkout.session.expired') {
    const session = event.data.object as Stripe.Checkout.Session;
    const appointmentId = session.metadata?.appointmentId;
    const paymentId = session.metadata?.paymentId;

    if (appointmentId && paymentId) {
      const appt = await prisma.appointment.findUnique({ where: { id: appointmentId } });
      if (appt && appt.status === AppointmentStatus.PENDING_PAYMENT) {
        await prisma.$transaction(async (tx) => {
          await tx.appointment.update({
            where: { id: appointmentId },
            data: { status: AppointmentStatus.EXPIRED },
          });
          await tx.payment.update({
            where: { id: paymentId },
            data: { status: PaymentStatus.FAILED },
          });
        });

        if (appt.doctorId) {
          await notifyWaitlistForSlot(appt.doctorId, appt.appointmentDate, appt.startTime);
        }
      }
    }
  }

  res.json({ received: true });
});
