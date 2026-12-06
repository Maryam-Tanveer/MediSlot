import { Printer, Receipt, X } from 'lucide-react';
import { formatCurrency } from '../lib/globalPrefixes';

export interface MedicineEntry {
  name: string;
  dosage: string;
  morning: boolean;
  afternoon: boolean;
  night: boolean;
  days: number;
  instructions?: string;
}

export interface PrintablePrescription {
  id: string;
  diagnosis: string;
  medicines: MedicineEntry[];
  notes: string | null;
  followUpDate: string | null;
  createdAt: string;
  doctor: {
    fullName: string;
    qualifications: string[];
    roomNumber: string;
    department: { name: string };
  };
  familyMember?: { fullName: string; relation: string } | null;
  appointment: { bookingCode: string; appointmentDate: string };
}

export interface PrintableReceipt {
  bookingCode: string;
  appointmentDate: string;
  startTime: string;
  paymentMethod: string;
  doctor?: {
    fullName: string;
    roomNumber: string;
    department?: { name: string };
  } | null;
  healthPackage?: { name: string } | null;
  familyMember?: { fullName: string; relation: string } | null;
  payment: {
    amount: number;
    status: string;
    paidAt?: string | null;
    method?: string;
  };
}

export function PaymentReceiptPrintModal({
  receipt,
  patientName,
  onClose,
}: {
  receipt: PrintableReceipt;
  patientName: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl border border-light-outline bg-light-surface-card p-6 text-light-on-surface shadow-xl dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface">
        <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-light-primary dark:text-dark-primary" />
            <div>
              <h2 className="text-base font-semibold">MediSlot Payment Receipt</h2>
              <p className="font-mono text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                {receipt.bookingCode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5 rounded-xl border border-light-outline bg-light-surface p-4 text-xs dark:border-dark-outline dark:bg-dark-surface">
          <div className="flex justify-between gap-2">
            <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted">Patient</span>
            <span className="font-semibold">
              {receipt.familyMember ? receipt.familyMember.fullName : patientName}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted">Service</span>
            <span className="font-semibold text-right">
              {receipt.doctor?.fullName || receipt.healthPackage?.name}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted">Schedule</span>
            <span className="font-mono">
              {receipt.appointmentDate.slice(0, 10)} • {receipt.startTime}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted">Method</span>
            <span className="font-mono">{receipt.paymentMethod.replace('_', ' ')}</span>
          </div>
          {receipt.payment.paidAt && (
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted">Paid On</span>
              <span className="font-mono">{new Date(receipt.payment.paidAt).toLocaleString()}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-light-outline pt-2.5 text-sm font-semibold dark:border-dark-outline">
            <span>Total Paid</span>
            <span className="font-mono text-light-primary dark:text-dark-primary">
              {formatCurrency(receipt.payment.amount)} ({receipt.payment.status})
            </span>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Receipt</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export interface PrintableCertificate {
  id: string;
  certificateCode: string;
  diagnosisSummary: string;
  restDays: number;
  validFrom: string;
  validTo: string;
  remarks: string | null;
  createdAt: string;
  doctor: {
    fullName: string;
    qualifications: string[];
    licenseNumber: string;
  };
  familyMember?: { fullName: string; relation: string } | null;
}

export function PrescriptionPrintModal({
  prescription,
  patientName,
  onClose,
}: {
  prescription: PrintablePrescription;
  patientName: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-xl border border-light-outline bg-light-surface-card p-6 text-light-on-surface shadow-xl dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface">
        <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
          <div>
            <h2 className="text-lg font-semibold">MediSlot Digital Prescription</h2>
            <p className="font-mono text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
              {prescription.appointment.bookingCode} •{' '}
              {prescription.appointment.appointmentDate.slice(0, 10)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 rounded-xl border border-light-outline bg-light-surface p-4 text-xs sm:grid-cols-2 dark:border-dark-outline dark:bg-dark-surface">
          <div>
            <p className="text-light-on-surface-muted dark:text-dark-on-surface-muted">Doctor</p>
            <p className="font-semibold">{prescription.doctor.fullName}</p>
            <p>
              {prescription.doctor.qualifications.join(', ')} • {prescription.doctor.department.name} (
              {prescription.doctor.roomNumber})
            </p>
          </div>
          <div>
            <p className="text-light-on-surface-muted dark:text-dark-on-surface-muted">Patient</p>
            <p className="font-semibold">
              {prescription.familyMember ? prescription.familyMember.fullName : patientName}
            </p>
            <p className="mt-1">
              <strong>Diagnosis:</strong> {prescription.diagnosis}
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-light-outline text-light-on-surface-muted dark:border-dark-outline dark:text-dark-on-surface-muted">
                <th className="py-2 pr-3">Medicine</th>
                <th className="py-2 pr-3">Dosage</th>
                <th className="py-2 pr-3">Schedule (M / A / N)</th>
                <th className="py-2 pr-3">Days</th>
                <th className="py-2">Instructions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline dark:divide-dark-outline">
              {prescription.medicines.map((m, idx) => (
                <tr key={idx}>
                  <td className="py-2 pr-3 font-medium">{m.name}</td>
                  <td className="py-2 pr-3">{m.dosage}</td>
                  <td className="py-2 pr-3">
                    {[m.morning && 'Morning', m.afternoon && 'Afternoon', m.night && 'Night']
                      .filter(Boolean)
                      .join(' • ') || 'As directed'}
                  </td>
                  <td className="py-2 pr-3 font-mono">{m.days}d</td>
                  <td className="py-2">{m.instructions || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(prescription.notes || prescription.followUpDate) && (
          <div className="mt-4 rounded-lg border border-light-outline bg-light-surface p-3 text-xs dark:border-dark-outline dark:bg-dark-surface">
            {prescription.notes && (
              <p>
                <strong>Doctor Notes:</strong> {prescription.notes}
              </p>
            )}
            {prescription.followUpDate && (
              <p className="mt-1 font-medium text-light-on-primary-container dark:text-dark-primary">
                <strong>Next Follow-up Date:</strong>{' '}
                <span className="font-mono">{prescription.followUpDate.slice(0, 10)}</span>
              </p>
            )}
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function CertificatePrintModal({
  certificate,
  patientName,
  onClose,
}: {
  certificate: PrintableCertificate;
  patientName: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-xl rounded-xl border border-light-outline bg-light-surface-card p-6 text-light-on-surface shadow-xl dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface">
        <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
          <div>
            <h2 className="text-lg font-semibold">MediSlot Medical Leave / Fitness Certificate</h2>
            <p className="font-mono text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
              {certificate.certificateCode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed">
          <p>
            This is to certify that{' '}
            <strong>
              {certificate.familyMember ? certificate.familyMember.fullName : patientName}
            </strong>{' '}
            was examined in person at MediSlot Hospital for{' '}
            <strong>{certificate.diagnosisSummary}</strong>.
          </p>
          <p>
            Medical rest / leave of <strong>{certificate.restDays} day(s)</strong> is advised from{' '}
            <strong className="font-mono">{certificate.validFrom.slice(0, 10)}</strong> to{' '}
            <strong className="font-mono">{certificate.validTo.slice(0, 10)}</strong>.
          </p>
          {certificate.remarks && (
            <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Remarks: {certificate.remarks}
            </p>
          )}
          <div className="border-t border-light-outline pt-4 text-xs dark:border-dark-outline">
            <p className="font-semibold">{certificate.doctor.fullName}</p>
            <p>
              {certificate.doctor.qualifications.join(', ')} • License:{' '}
              <span className="font-mono">{certificate.doctor.licenseNumber}</span>
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
