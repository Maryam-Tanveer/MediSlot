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
import { getLocalTodayStr } from '../../lib/globalPrefixes';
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
  const [todayStr] = useState(() => getLocalTodayStr());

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
    <AppShell title="Prescriptions & Med Tracker" navItems={patientNavItems}>
      <div className="space-y-6">
        <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-light-on-primary-container dark:text-dark-primary" />
            <h1 className="font-headline text-2xl">
              Daily Medicine Tracker (<span className="font-mono text-lg">{todayStr}</span>)
            </h1>
          </div>
          <div className="mt-4 space-y-3">
            {care?.prescriptions?.length ? (
              care.prescriptions.slice(0, 3).map((rx) => (
                <div
                  key={rx.id}
                  className="rounded-lg border border-light-outline bg-light-surface p-4 text-xs dark:border-dark-outline dark:bg-dark-surface"
                >
                  <p className="font-semibold">
                    {rx.diagnosis} — {rx.doctor.fullName}
                  </p>
                  <div className="mt-2.5 space-y-2">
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
                                className={`rounded-lg border px-3 py-1 font-semibold transition-colors duration-120 ${
                                  checked
                                    ? 'border-light-primary bg-light-primary-container text-light-on-primary-container dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                                    : 'border-light-outline bg-light-surface-card dark:border-dark-outline dark:bg-dark-surface-card'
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
              <p className="text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No active prescriptions yet.
              </p>
            )}
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-light-on-primary-container dark:text-dark-primary" />
              <h2 className="font-title text-base font-semibold">Digital Prescriptions</h2>
            </div>
            <div className="mt-3 divide-y divide-light-outline text-sm dark:divide-dark-outline">
              {care?.prescriptions?.length ? (
                care.prescriptions.map((rx) => (
                  <div key={rx.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium">{rx.diagnosis}</p>
                      <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {rx.doctor.fullName} •{' '}
                        <span className="font-mono">
                          {rx.appointment.appointmentDate.slice(0, 10)}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedRx(rx)}
                      className="rounded-lg border border-light-outline px-3 py-1.5 text-xs font-semibold hover:bg-light-surface-muted dark:border-dark-outline dark:hover:bg-dark-surface-muted"
                    >
                      Print PDF
                    </button>
                  </div>
                ))
              ) : (
                <p className="py-4 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  No prescriptions issued yet.
                </p>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-light-on-primary-container dark:text-dark-primary" />
              <h2 className="font-title text-base font-semibold">Medical Certificates</h2>
            </div>
            <div className="mt-3 divide-y divide-light-outline text-sm dark:divide-dark-outline">
              {care?.certificates?.length ? (
                care.certificates.map((cert) => (
                  <div key={cert.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-mono font-medium">{cert.certificateCode}</p>
                      <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {cert.restDays} day(s) • {cert.doctor.fullName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCert(cert)}
                      className="rounded-lg border border-light-outline px-3 py-1.5 text-xs font-semibold hover:bg-light-surface-muted dark:border-dark-outline dark:hover:bg-dark-surface-muted"
                    >
                      Print PDF
                    </button>
                  </div>
                ))
              ) : (
                <p className="py-4 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  No medical certificates issued yet.
                </p>
              )}
            </div>
          </section>
        </div>

        {care?.reviewableAppointments?.length ? (
          <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber" />
              <h2 className="font-title text-base font-semibold">Leave Verified Visit Feedback</h2>
            </div>
            <div className="mt-3 space-y-3">
              {care.reviewableAppointments.map((appt) => (
                <div
                  key={appt.id}
                  className="grid gap-2 rounded-lg border border-light-outline bg-light-surface p-3 text-xs sm:grid-cols-[1fr_110px_2fr_auto] dark:border-dark-outline dark:bg-dark-surface"
                >
                  <span className="self-center font-semibold">{appt.doctor.fullName}</span>
                  <select
                    value={ratings[appt.id] || 5}
                    onChange={(e) =>
                      setRatings((p) => ({ ...p, [appt.id]: Number(e.target.value) }))
                    }
                    className="rounded-lg border border-light-outline bg-light-surface-card px-2 py-1.5 dark:border-dark-outline dark:bg-dark-surface-card"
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
                    className="rounded-lg border border-light-outline bg-light-surface-card px-2.5 py-1.5 dark:border-dark-outline dark:bg-dark-surface-card"
                  />
                  <button
                    type="button"
                    onClick={() => submitReviewMutation.mutate(appt.id)}
                    className="rounded-lg bg-light-primary px-3.5 py-1.5 font-semibold text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary"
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
