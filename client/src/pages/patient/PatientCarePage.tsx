import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckSquare, FileText, Star } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import {
  CertificatePrintModal,
  PrescriptionPrintModal,
  type PrintableCertificate,
  type PrintablePrescription,
} from '../../components/PrintableDocsModal';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { patientNavItems } from '../../lib/navigation';

interface CareResponse {
  prescriptions: PrintablePrescription[];
  certificates: PrintableCertificate[];
  reviewableAppointments: Array<{ id: string; doctor: { id: string; fullName: string } }>;
}

interface TrackerLog {
  prescriptionId: string;
  medicineName: string;
  doseSlot: string;
}

export function PatientCarePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [selectedRx, setSelectedRx] = useState<PrintablePrescription | null>(null);
  const [selectedCert, setSelectedCert] = useState<PrintableCertificate | null>(null);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [comments, setComments] = useState<Record<string, string>>({});

  const { data: care } = useQuery({
    queryKey: ['patient-care'],
    queryFn: async () => (await api.get<CareResponse>('/patient/prescriptions')).data,
  });

  const { data: tracker } = useQuery({
    queryKey: ['patient-medicine-tracker', todayStr],
    queryFn: async () =>
      (
        await api.get<{ logs: TrackerLog[] }>('/patient/medicine-tracker', {
          params: { date: todayStr },
        })
      ).data.logs,
  });

  const toggleDoseMutation = useMutation({
    mutationFn: async (payload: {
      prescriptionId: string;
      medicineName: string;
      doseSlot: 'MORNING' | 'AFTERNOON' | 'NIGHT';
    }) => {
      await api.post('/patient/medicine-tracker/toggle', {
        ...payload,
        takenDate: todayStr,
      });
    },
    onSuccess: async () =>
      queryClient.invalidateQueries({ queryKey: ['patient-medicine-tracker', todayStr] }),
  });

  const submitReviewMutation = useMutation({
    mutationFn: async (appointmentId: string) => {
      await api.post('/patient/reviews', {
        appointmentId,
        rating: ratings[appointmentId] || 5,
        comment: comments[appointmentId] || '',
      });
    },
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['patient-care'] }),
  });

  const isTaken = (rxId: string, medName: string, slot: string) =>
    Boolean(
      tracker?.some(
        (l) => l.prescriptionId === rxId && l.medicineName === medName && l.doseSlot === slot
      )
    );

  return (
    <AppShell title="Prescriptions & Medicine Tracker" navItems={patientNavItems}>
      <div className="space-y-6">
        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <h1 className="text-lg font-semibold">Today&apos;s Daily Medicine Tracker ({todayStr})</h1>
          </div>
          <div className="mt-4 space-y-3">
            {care?.prescriptions?.length ? (
              care.prescriptions.slice(0, 3).map((rx) => (
                <div
                  key={rx.id}
                  className="rounded-lg border border-zinc-200 p-4 text-xs dark:border-zinc-800"
                >
                  <p className="font-semibold">
                    {rx.diagnosis} — {rx.doctor.fullName}
                  </p>
                  <div className="mt-2 space-y-2">
                    {rx.medicines.map((med, idx) => (
                      <div key={idx} className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>{med.name}</strong> ({med.dosage})
                        </span>
                        <div className="flex gap-2">
                          {(['MORNING', 'AFTERNOON', 'NIGHT'] as const).map((slot) => {
                            const active =
                              (slot === 'MORNING' && med.morning) ||
                              (slot === 'AFTERNOON' && med.afternoon) ||
                              (slot === 'NIGHT' && med.night);
                            if (!active) return null;
                            const checked = isTaken(rx.id, med.name, slot);
                            return (
                              <button
                                key={slot}
                                type="button"
                                onClick={() =>
                                  toggleDoseMutation.mutate({
                                    prescriptionId: rx.id,
                                    medicineName: med.name,
                                    doseSlot: slot,
                                  })
                                }
                                className={`rounded-md border px-2.5 py-1 font-medium ${
                                  checked
                                    ? 'border-teal-600 bg-teal-600 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-zinc-950'
                                    : 'border-zinc-300 dark:border-zinc-700'
                                }`}
                              >
                                {checked ? '✓ ' : ''}
                                {slot}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-zinc-500">No active prescriptions yet.</p>
            )}
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h2 className="font-semibold">Digital Prescriptions</h2>
            </div>
            <div className="mt-3 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
              {care?.prescriptions?.length ? (
                care.prescriptions.map((rx) => (
                  <div key={rx.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium">{rx.diagnosis}</p>
                      <p className="text-xs text-zinc-500">
                        {rx.doctor.fullName} • {rx.appointment.appointmentDate.slice(0, 10)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedRx(rx)}
                      className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-medium dark:border-zinc-700"
                    >
                      Print PDF
                    </button>
                  </div>
                ))
              ) : (
                <p className="py-4 text-xs text-zinc-500">No prescriptions issued yet.</p>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h2 className="font-semibold">Medical Certificates</h2>
            </div>
            <div className="mt-3 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
              {care?.certificates?.length ? (
                care.certificates.map((cert) => (
                  <div key={cert.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium">{cert.certificateCode}</p>
                      <p className="text-xs text-zinc-500">
                        {cert.restDays} day(s) • {cert.doctor.fullName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCert(cert)}
                      className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-medium dark:border-zinc-700"
                    >
                      Print PDF
                    </button>
                  </div>
                ))
              ) : (
                <p className="py-4 text-xs text-zinc-500">No medical certificates issued yet.</p>
              )}
            </div>
          </section>
        </div>

        {care?.reviewableAppointments?.length ? (
          <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-500" />
              <h2 className="font-semibold">Leave Verified Visit Feedback</h2>
            </div>
            <div className="mt-3 space-y-3">
              {care.reviewableAppointments.map((appt) => (
                <div
                  key={appt.id}
                  className="grid gap-2 rounded-lg border border-zinc-200 p-3 text-xs sm:grid-cols-[1fr_110px_2fr_auto] dark:border-zinc-800"
                >
                  <span className="self-center font-medium">{appt.doctor.fullName}</span>
                  <select
                    value={ratings[appt.id] || 5}
                    onChange={(e) =>
                      setRatings((p) => ({ ...p, [appt.id]: Number(e.target.value) }))
                    }
                    className="rounded border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Stars
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="Share your visit experience..."
                    value={comments[appt.id] || ''}
                    onChange={(e) => setComments((p) => ({ ...p, [appt.id]: e.target.value }))}
                    className="rounded border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                  <button
                    type="button"
                    onClick={() => submitReviewMutation.mutate(appt.id)}
                    className="rounded bg-teal-600 px-3 py-1.5 font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
                  >
                    Submit
                  </button>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {selectedRx && (
        <PrescriptionPrintModal
          prescription={selectedRx}
          patientName={user?.fullName || 'Patient'}
          onClose={() => setSelectedRx(null)}
        />
      )}
      {selectedCert && (
        <CertificatePrintModal
          certificate={selectedCert}
          patientName={user?.fullName || 'Patient'}
          onClose={() => setSelectedCert(null)}
        />
      )}
    </AppShell>
  );
}
