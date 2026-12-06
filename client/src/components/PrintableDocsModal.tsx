import { Printer, X } from 'lucide-react';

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
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <div>
            <h2 className="text-lg font-semibold">MediSlot Digital Prescription</h2>
            <p className="text-xs text-zinc-500">
              Booking: {prescription.appointment.bookingCode} • Date:{' '}
              {prescription.appointment.appointmentDate.slice(0, 10)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 rounded-xl bg-zinc-50 p-4 text-xs sm:grid-cols-2 dark:bg-zinc-950">
          <div>
            <p className="text-zinc-500">Doctor</p>
            <p className="font-semibold">{prescription.doctor.fullName}</p>
            <p>
              {prescription.doctor.qualifications.join(', ')} • {prescription.doctor.department.name} (
              {prescription.doctor.roomNumber})
            </p>
          </div>
          <div>
            <p className="text-zinc-500">Patient</p>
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
              <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                <th className="py-2 pr-3">Medicine</th>
                <th className="py-2 pr-3">Dosage</th>
                <th className="py-2 pr-3">Schedule (M / A / N)</th>
                <th className="py-2 pr-3">Days</th>
                <th className="py-2">Instructions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {prescription.medicines.map((m, idx) => (
                <tr key={idx}>
                  <td className="py-2 pr-3 font-medium">{m.name}</td>
                  <td className="py-2 pr-3">{m.dosage}</td>
                  <td className="py-2 pr-3">
                    {[m.morning && 'Morning', m.afternoon && 'Afternoon', m.night && 'Night']
                      .filter(Boolean)
                      .join(' • ') || 'As directed'}
                  </td>
                  <td className="py-2 pr-3">{m.days}d</td>
                  <td className="py-2">{m.instructions || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(prescription.notes || prescription.followUpDate) && (
          <div className="mt-4 rounded-lg border border-zinc-200 p-3 text-xs dark:border-zinc-800">
            {prescription.notes && (
              <p>
                <strong>Doctor Notes:</strong> {prescription.notes}
              </p>
            )}
            {prescription.followUpDate && (
              <p className="mt-1 text-teal-700 dark:text-teal-400">
                <strong>Next Follow-up Date:</strong> {prescription.followUpDate.slice(0, 10)}
              </p>
            )}
          </div>
        )}

        <div className="mt-5 flex justify-end">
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
      <div className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <div>
            <h2 className="text-lg font-semibold">MediSlot Medical Leave / Fitness Certificate</h2>
            <p className="font-mono text-xs text-zinc-500">{certificate.certificateCode}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800">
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
            <strong>{certificate.validFrom.slice(0, 10)}</strong> to{' '}
            <strong>{certificate.validTo.slice(0, 10)}</strong>.
          </p>
          {certificate.remarks && (
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Remarks: {certificate.remarks}
            </p>
          )}
          <div className="border-t border-zinc-200 pt-4 text-xs dark:border-zinc-800">
            <p className="font-semibold">{certificate.doctor.fullName}</p>
            <p>
              {certificate.doctor.qualifications.join(', ')} • License:{' '}
              {certificate.doctor.licenseNumber}
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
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
