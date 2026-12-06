import { AppointmentStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

export interface SlotOption {
  time: string;
  label: string;
  shiftLabel: string;
  available: boolean;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function fromMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${suffix}`;
}

/**
 * Generates start-time slots from doctor shifts on the given date, subtracting
 * leaves, active bookings, and unexpired 10-minute payment holds.
 * Internal slot interval is never exposed as a duration range to patients.
 */
export async function getDoctorAvailableSlots(doctorId: string, dateStr: string) {
  const doctor = await prisma.doctor.findFirst({
    where: { id: doctorId, isActive: true },
    include: {
      shifts: { where: { isActive: true }, orderBy: { startTime: 'asc' } },
    },
  });

  if (!doctor) {
    return null;
  }

  const targetDate = new Date(`${dateStr}T00:00:00.000Z`);
  const dayOfWeek = targetDate.getUTCDay();
  const dayShifts = doctor.shifts.filter((s) => s.dayOfWeek === dayOfWeek);

  if (dayShifts.length === 0) {
    return { doctorId, date: dateStr, slots: [] as SlotOption[], onLeave: false };
  }

  const [leaves, activeAppointments] = await Promise.all([
    prisma.doctorLeave.findMany({
      where: { doctorId, date: targetDate },
    }),
    prisma.appointment.findMany({
      where: {
        doctorId,
        appointmentDate: targetDate,
        OR: [
          {
            status: {
              in: [
                AppointmentStatus.CONFIRMED,
                AppointmentStatus.CHECKED_IN,
                AppointmentStatus.WITH_DOCTOR,
              ],
            },
          },
          {
            status: AppointmentStatus.PENDING_PAYMENT,
            holdExpiresAt: { gt: new Date() },
          },
        ],
      },
      select: { startTime: true },
    }),
  ]);

  const fullDayLeave = leaves.some((lv) => !lv.startTime || !lv.endTime);
  if (fullDayLeave) {
    return { doctorId, date: dateStr, slots: [] as SlotOption[], onLeave: true };
  }

  const bookedTimes = new Set(activeAppointments.map((a) => a.startTime));
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const currentMins = now.getHours() * 60 + now.getMinutes();

  const interval = doctor.slotIntervalMins || 15;
  const slots: SlotOption[] = [];

  for (const shift of dayShifts) {
    const startMins = toMinutes(shift.startTime);
    const endMins = toMinutes(shift.endTime);

    for (let cursor = startMins; cursor < endMins; cursor += interval) {
      const time = fromMinutes(cursor);
      const isLeaveBlocked = leaves.some((lv) => {
        if (!lv.startTime || !lv.endTime) return false;
        return time >= lv.startTime && time < lv.endTime;
      });
      const isPastToday = dateStr === todayStr && cursor <= currentMins + 5;
      const isBooked = bookedTimes.has(time);

      slots.push({
        time,
        label: formatTime12h(time),
        shiftLabel: shift.label,
        available: !isLeaveBlocked && !isPastToday && !isBooked,
      });
    }
  }

  return { doctorId, date: dateStr, slots, onLeave: false };
}
