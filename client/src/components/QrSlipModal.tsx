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
      <div className="w-full max-w-sm rounded-xl border border-light-outline bg-light-surface-card p-6 text-light-on-surface shadow-xl dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface">
        <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
          <h2 className="text-lg font-semibold">OPD Check-In QR Slip</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center space-y-3 text-center">
          <div className="rounded-xl border border-light-outline bg-white p-3.5 dark:border-dark-outline">
            <QRCodeSVG value={appointment.qrToken} size={156} />
          </div>
          <div>
            <p className="text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Booking Code
            </p>
            <p className="font-mono text-base font-semibold tracking-wider tabular-nums">
              {appointment.bookingCode}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2 rounded-xl border border-light-outline bg-light-surface p-4 text-xs dark:border-dark-outline dark:bg-dark-surface">
          <div className="flex justify-between gap-2">
            <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Service / Doctor
            </span>
            <span className="font-semibold text-right">
              {appointment.doctor?.fullName || appointment.healthPackage?.name}
            </span>
          </div>
          {appointment.doctor && (
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted">
                OPD Room
              </span>
              <span className="font-mono font-medium">{appointment.doctor.roomNumber}</span>
            </div>
          )}
          {appointment.familyMember && (
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Patient
              </span>
              <span className="font-medium">
                {appointment.familyMember.fullName} ({appointment.familyMember.relation})
              </span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Date &amp; Start Time
            </span>
            <span className="font-mono font-semibold tabular-nums">
              {appointment.appointmentDate.slice(0, 10)} • {appointment.startTime}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Payment
            </span>
            <span className="font-mono font-semibold tabular-nums">
              {appointment.payment ? formatCurrency(appointment.payment.amount) : ''}{' '}
              ({appointment.payment?.status || appointment.paymentMethod})
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-light-primary py-2.5 text-sm font-semibold text-light-on-primary transition-opacity duration-120 hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
        >
          <Printer className="h-4 w-4" />
          <span>Print PDF Slip</span>
        </button>
      </div>
    </div>
  );
}
