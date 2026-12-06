import { Printer, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { formatCurrency } from '../lib/globalPrefixes';

export interface SlipAppointment {
  bookingCode: string;
  qrToken: string;
  appointmentDate: string;
  startTime: string;
  paymentMethod: string;
  status: string;
  doctor?: {
    fullName: string;
    roomNumber: string;
    department?: { name: string };
  } | null;
  healthPackage?: { name: string } | null;
  familyMember?: { fullName: string; relation: string } | null;
  payment?: { amount: number; status: string } | null;
}

export function QrSlipModal({
  appointment,
  onClose,
}: {
  appointment: SlipAppointment;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <h2 className="text-lg font-semibold">MediSlot Appointment Slip</h2>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center space-y-3 text-center">
          <div className="rounded-xl border border-zinc-200 bg-white p-3">
            <QRCodeSVG value={appointment.qrToken} size={156} />
          </div>
          <div>
            <p className="text-xs text-zinc-500">Booking Code</p>
            <p className="font-mono text-base font-bold tracking-wider">{appointment.bookingCode}</p>
          </div>
        </div>

        <div className="mt-5 space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex justify-between">
            <span className="text-zinc-500">Service / Doctor</span>
            <span className="font-semibold">
              {appointment.doctor?.fullName || appointment.healthPackage?.name}
            </span>
          </div>
          {appointment.doctor && (
            <div className="flex justify-between">
              <span className="text-zinc-500">Room / Location</span>
              <span className="font-medium">{appointment.doctor.roomNumber}</span>
            </div>
          )}
          {appointment.familyMember && (
            <div className="flex justify-between">
              <span className="text-zinc-500">Patient</span>
              <span className="font-medium">
                {appointment.familyMember.fullName} ({appointment.familyMember.relation})
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-zinc-500">Date &amp; Start Time</span>
            <span className="font-semibold">
              {appointment.appointmentDate.slice(0, 10)} • {appointment.startTime}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-500">Payment</span>
            <span className="font-semibold">
              {appointment.payment ? formatCurrency(appointment.payment.amount) : ''} (
              {appointment.payment?.status || appointment.paymentMethod})
            </span>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
