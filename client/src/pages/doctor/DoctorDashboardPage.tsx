import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FilePlus2,
  Loader2,
  Plus,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import type { MedicineEntry } from '../../components/PrintableDocsModal';
import { useAuth } from '../../contexts/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { getLocalTodayStr } from '../../lib/globalPrefixes';
import { doctorNavItems } from '../../lib/navigation';

interface QueueAppointment {
  id: string;
  bookingCode: string;
  patientId: string;
  startTime: string;
  status: string;
  patient: {
    bloodGroup: string | null;
    allergies: string[];
    chronicConditions: string[];
    user: { fullName: string; phone: string | null };
  };
  familyMember: {
    fullName: string;
    relation: string;
    allergies: string[];
    chronicConditions: string[];
    bloodGroup: string | null;
  } | null;
  vitals: {
    bloodPressure: string | null;
    temperature: string | null;
    weightKg: number | null;
    pulseBpm: number | null;
    bloodSugar: string | null;
  } | null;
  patientDocuments: Array<{ id: string; title: string; category: string; signedUrl: string }>;
  prescription: { diagnosis: string } | null;
}

export function DoctorDashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [nowMs] = useState(() => Date.now());

  const [selected, setSelected] = useState<QueueAppointment | null>(null);
  const [lateMins, setLateMins] = useState(20);
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [medicines, setMedicines] = useState<MedicineEntry[]>([
    { name: '', dosage: '1 tablet', morning: true, afternoon: false, night: true, days: 5, instructions: 'After meal' },
  ]);
  const [includeCert, setIncludeCert] = useState(false);
  const [certDays, setCertDays] = useState(2);
  const [certFrom, setCertFrom] = useState(() => getLocalTodayStr());
  const [certRemarks, setCertRemarks] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: profile } = useQuery({
    queryKey: ['doctor-profile-alert'],
    queryFn: async () =>
      (await api.get<{ doctor: { licenseExpiry: string; licenseNumber: string } }>('/doctor/profile')).data
        .doctor,
  });

  const { data: queue, isLoading } = useQuery({
    queryKey: ['doctor-queue-today'],
    queryFn: async () =>
      (await api.get<{ appointments: QueueAppointment[] }>('/doctor/queue/today')).data
        .appointments,
    refetchInterval: 5000,
  });

  const { data: patientHistory } = useQuery({
    queryKey: ['doctor-patient-history', selected?.patientId],
    queryFn: async () =>
      (
        await api.get<{
          visits: Array<{
            id: string;
            appointmentDate: string;
            doctor: { fullName: string };
            prescription: { diagnosis: string } | null;
          }>;
        }>(`/doctor/patients/${selected?.patientId}/history`)
      ).data.visits,
    enabled: Boolean(selected?.patientId),
  });

  const runningLateMutation = useMutation({
    mutationFn: async () =>
      (await api.post<{ notifiedCount: number }>('/doctor/queue/running-late', { minutes: lateMins }))
        .data,
    onSuccess: (d) => {
      setError(null);
      setNotice(`Delay broadcast sent (${d.notifiedCount} patient(s) notified).`);
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const startMutation = useMutation({
    mutationFn: async (appt: QueueAppointment) => {
      await api.patch(`/doctor/appointments/${appt.id}/start`);
      return appt;
    },
    onSuccess: async (appt) => {
      setError(null);
      setSelected({ ...appt, status: 'WITH_DOCTOR' });
      await queryClient.invalidateQueries({ queryKey: ['doctor-queue-today'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      if (!selected) return;
      await api.post(`/doctor/appointments/${selected.id}/complete`, {
        diagnosis,
        medicines: medicines.filter((m) => m.name.trim()),
        notes: notes || undefined,
        followUpDate: followUpDate || null,
        medicalCertificate: includeCert
          ? {
              diagnosisSummary: diagnosis,
              restDays: certDays,
              validFrom: certFrom,
              remarks: certRemarks || undefined,
            }
          : null,
      });
    },
    onSuccess: async () => {
      setError(null);
      setNotice('Consultation completed! Prescription sent to patient.');
      setSelected(null);
      setDiagnosis('');
      setNotes('');
      setFollowUpDate('');
      setIncludeCert(false);
      await queryClient.invalidateQueries({ queryKey: ['doctor-queue-today'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const handleComplete = (e: FormEvent) => {
    e.preventDefault();
    completeMutation.mutate();
  };

  const activeAllergies = selected
    ? selected.familyMember
      ? selected.familyMember.allergies
      : selected.patient.allergies
    : [];

  const licenseDaysLeft = profile
    ? Math.ceil(
        (new Date(profile.licenseExpiry).getTime() - nowMs) / (1000 * 60 * 60 * 24)
      )
    : null;

  return (
    <AppShell title="Doctor OPD Queue" navItems={doctorNavItems}>
      <div className="space-y-5">
        {licenseDaysLeft !== null && licenseDaysLeft <= 30 && (
          <div className="flex items-center gap-2.5 rounded-xl border border-light-amber/40 bg-light-amber-container px-4 py-3 text-xs font-medium text-light-on-amber-container dark:border-dark-amber/40 dark:bg-dark-amber-container dark:text-dark-on-amber-container">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Medical License <span className="font-mono">{profile?.licenseNumber}</span>{' '}
              {licenseDaysLeft <= 0
                ? 'has expired.'
                : `expires in ${licenseDaysLeft} day(s) (${profile?.licenseExpiry.slice(0, 10)}).`}{' '}
              Please update Admin with renewed documents.
            </span>
          </div>
        )}
        {/* Top Doctor Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-light-outline bg-light-surface-card p-5 dark:border-dark-outline dark:bg-dark-surface-card">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-headline text-xl font-normal tracking-tight text-light-on-surface dark:text-dark-on-surface">
                {user?.fullName}
              </h1>
              {user?.doctorProfile?.roomNumber && (
                <span className="rounded-md bg-light-primary-container px-2.5 py-0.5 font-mono text-xs font-medium text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                  {user.doctorProfile.roomNumber}
                </span>
              )}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
              <span className="inline-block h-2 w-2 rounded-full bg-light-emerald dark:bg-dark-emerald" />
              Today&apos;s live OPD queue syncs automatically every 5 seconds.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={lateMins}
              onChange={(e) => setLateMins(Number(e.target.value))}
              className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface dark:focus:border-dark-primary"
            >
              {[15, 20, 30, 45, 60].map((m) => (
                <option key={m} value={m}>
                  {m} mins late
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={runningLateMutation.isPending}
              onClick={() => runningLateMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-light-amber/40 bg-light-amber-container px-3.5 py-2 text-xs font-semibold text-light-on-amber-container transition-colors hover:opacity-90 disabled:opacity-50 dark:border-dark-amber/40 dark:bg-dark-amber-container dark:text-dark-on-amber-container"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>Notify Running Late</span>
            </button>
          </div>
        </div>

        {notice && (
          <div className="flex items-center gap-2 rounded-lg border border-light-emerald/30 bg-light-emerald-container px-4 py-2.5 text-sm font-medium text-light-on-emerald-container dark:border-dark-emerald/30 dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-light-rose/30 bg-light-rose-container px-4 py-2.5 text-sm font-medium text-light-on-rose-container dark:border-dark-rose/30 dark:bg-dark-rose-container dark:text-dark-on-rose-container">
            {error}
          </div>
        )}

        {/* 4/8 Split OPD Queue + Active Consultation Workspace */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-light-outline bg-light-surface-card p-5 lg:col-span-4 dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
              <h2 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
                Today&apos;s Patients
              </h2>
              <span className="rounded bg-light-surface-muted px-2 py-0.5 font-mono text-xs tabular-nums text-light-on-surface-muted dark:bg-dark-surface-muted dark:text-dark-on-surface-muted">
                {queue?.length ?? 0}
              </span>
            </div>

            {isLoading ? (
              <p className="py-8 text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Loading queue...
              </p>
            ) : queue?.length ? (
              <div className="mt-4 space-y-2.5">
                {queue.map((appt) => {
                  const isActive = selected?.id === appt.id;
                  const statusTone =
                    appt.status === 'COMPLETED'
                      ? 'bg-light-emerald-container text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container'
                      : appt.status === 'WITH_DOCTOR'
                        ? 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                        : 'bg-light-amber-container text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container';
                  return (
                    <div
                      key={appt.id}
                      className={`rounded-lg border p-3.5 text-xs transition-colors ${
                        isActive
                          ? 'border-light-primary bg-light-primary-container/40 dark:border-dark-primary dark:bg-dark-primary-container/30'
                          : 'border-light-outline bg-light-surface dark:border-dark-outline dark:bg-dark-surface'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-[11px] font-medium tabular-nums text-light-primary dark:text-dark-primary">
                            {appt.startTime}
                          </p>
                          <p className="mt-0.5 text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                            {appt.familyMember ? appt.familyMember.fullName : appt.patient.user.fullName}
                          </p>
                        </div>
                        <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium ${statusTone}`}>
                          {appt.status}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] tabular-nums text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {appt.bookingCode}
                      </p>
                      {appt.status !== 'COMPLETED' && (
                        <div className="mt-3 flex gap-2">
                          {appt.status !== 'WITH_DOCTOR' ? (
                            <button
                              type="button"
                              disabled={startMutation.isPending}
                              onClick={() => startMutation.mutate(appt)}
                              className="w-full rounded-lg bg-light-primary px-3 py-1.5 font-semibold text-light-on-primary transition-colors hover:opacity-90 disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
                            >
                              Start Checkup
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelected(appt)}
                              className="w-full rounded-lg bg-light-primary px-3 py-1.5 font-semibold text-light-on-primary transition-colors hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
                            >
                              Open Consultation
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="py-10 text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No appointments in today&apos;s queue.
              </p>
            )}
          </section>

          <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 lg:col-span-8 dark:border-dark-outline dark:bg-dark-surface-card">
            {!selected ? (
              <div className="py-16 text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-light-surface-muted dark:bg-dark-surface-muted">
                  <Stethoscope className="h-6 w-6 text-light-primary dark:text-dark-primary" />
                </div>
                <p className="font-medium text-light-on-surface dark:text-dark-on-surface">
                  No active consultation selected
                </p>
                <p className="mt-1 text-xs">
                  Select a checked-in patient on the left and click &ldquo;Start Checkup&rdquo; to open consultation.
                </p>
              </div>
            ) : (
              <form onSubmit={handleComplete} className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline pb-4 dark:border-dark-outline">
                  <div>
                    <h2 className="font-headline text-xl font-normal text-light-on-surface dark:text-dark-on-surface">
                      {selected.familyMember
                        ? `${selected.familyMember.fullName} (${selected.familyMember.relation})`
                        : selected.patient.user.fullName}
                    </h2>
                    <p className="mt-1 font-mono text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {selected.bookingCode} • Blood Group:{' '}
                      {(selected.familyMember?.bloodGroup || selected.patient.bloodGroup) ?? 'N/A'}
                    </p>
                  </div>
                  <span className="rounded-md bg-light-primary-container px-2.5 py-1 font-mono text-xs font-medium text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                    Slot {selected.startTime}
                  </span>
                </div>

                {activeAllergies.length > 0 && (
                  <div className="flex items-center gap-2.5 rounded-lg border border-light-rose/40 bg-light-rose-container px-4 py-2.5 text-xs font-semibold text-light-on-rose-container dark:border-dark-rose/40 dark:bg-dark-rose-container dark:text-dark-on-rose-container">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>ALLERGY ALERT: {activeAllergies.join(', ')}</span>
                  </div>
                )}

                {/* 5-Column Vitals Strip */}
                <div className="rounded-xl border border-light-outline bg-light-surface p-4 dark:border-dark-outline dark:bg-dark-surface">
                  <p className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Pre-Checkup Vitals
                  </p>
                  {selected.vitals ? (
                    <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                      {[
                        { label: 'BP', val: selected.vitals.bloodPressure || '-' },
                        { label: 'Temp', val: selected.vitals.temperature || '-' },
                        { label: 'Weight', val: selected.vitals.weightKg ? `${selected.vitals.weightKg} kg` : '-' },
                        { label: 'Pulse', val: selected.vitals.pulseBpm ? `${selected.vitals.pulseBpm} bpm` : '-' },
                        { label: 'Sugar', val: selected.vitals.bloodSugar || '-' },
                      ].map((v) => (
                        <div
                          key={v.label}
                          className="rounded-lg border border-light-outline bg-light-surface-card p-2.5 dark:border-dark-outline dark:bg-dark-surface-card"
                        >
                          <p className="text-[11px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
                            {v.label}
                          </p>
                          <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-light-on-surface dark:text-dark-on-surface">
                            {v.val}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      No vitals entered at counter.
                    </p>
                  )}
                </div>

                {/* Reports & History */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-light-outline bg-light-surface p-4 text-xs dark:border-dark-outline dark:bg-dark-surface">
                    <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                      Uploaded Medical Reports
                    </p>
                    {selected.patientDocuments.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {selected.patientDocuments.map((d) => (
                          <a
                            key={d.id}
                            href={d.signedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-light-outline bg-light-surface-card px-2.5 py-1 font-medium text-light-primary hover:underline dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-primary"
                          >
                            <span>{d.title}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1.5 text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        No old reports uploaded.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-light-outline bg-light-surface p-4 text-xs dark:border-dark-outline dark:bg-dark-surface">
                    <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                      Recent Past Visits
                    </p>
                    {patientHistory && patientHistory.length > 0 ? (
                      <ul className="mt-1.5 space-y-1 text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {patientHistory.slice(0, 3).map((v) => (
                          <li key={v.id}>
                            <span className="font-mono">{v.appointmentDate.slice(0, 10)}</span> ({v.doctor.fullName}):{' '}
                            <span className="text-light-on-surface dark:text-dark-on-surface">
                              {v.prescription?.diagnosis || 'Completed'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1.5 text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        No previous MediSlot visits recorded.
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Diagnosis *
                  </label>
                  <input
                    required
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="e.g. Acute Viral Pharyngitis"
                    className="w-full rounded-lg border border-light-outline bg-light-surface px-3.5 py-2.5 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface dark:focus:border-dark-primary"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                      Medicines &amp; Dosage
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setMedicines((prev) => [
                          ...prev,
                          {
                            name: '',
                            dosage: '1 tablet',
                            morning: true,
                            afternoon: false,
                            night: true,
                            days: 5,
                            instructions: '',
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-light-primary hover:bg-light-primary-container dark:text-dark-primary dark:hover:bg-dark-primary-container"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Medicine
                    </button>
                  </div>

                  {medicines.map((med, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2.5 rounded-lg border border-light-outline bg-light-surface p-3 text-xs sm:grid-cols-6 dark:border-dark-outline dark:bg-dark-surface"
                    >
                      <input
                        required
                        placeholder="Medicine name"
                        value={med.name}
                        onChange={(e) =>
                          setMedicines((p) =>
                            p.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m))
                          )
                        }
                        className="rounded-lg border border-light-outline bg-light-surface-card px-2.5 py-2 text-light-on-surface outline-none focus:border-light-primary sm:col-span-2 dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                      />
                      <input
                        required
                        placeholder="Dosage"
                        value={med.dosage}
                        onChange={(e) =>
                          setMedicines((p) =>
                            p.map((m, i) => (i === idx ? { ...m, dosage: e.target.value } : m))
                          )
                        }
                        className="rounded-lg border border-light-outline bg-light-surface-card px-2.5 py-2 text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                      />
                      <input
                        type="number"
                        min={1}
                        value={med.days}
                        onChange={(e) =>
                          setMedicines((p) =>
                            p.map((m, i) =>
                              i === idx ? { ...m, days: Number(e.target.value) } : m
                            )
                          )
                        }
                        className="rounded-lg border border-light-outline bg-light-surface-card px-2.5 py-2 font-mono text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                      />
                      <div className="flex items-center gap-2.5 sm:col-span-2">
                        <label className="flex items-center gap-1 font-mono text-light-on-surface dark:text-dark-on-surface">
                          <input
                            type="checkbox"
                            checked={med.morning}
                            onChange={(e) =>
                              setMedicines((p) =>
                                p.map((m, i) => (i === idx ? { ...m, morning: e.target.checked } : m))
                              )
                            }
                            className="accent-light-primary dark:accent-dark-primary"
                          />
                          M
                        </label>
                        <label className="flex items-center gap-1 font-mono text-light-on-surface dark:text-dark-on-surface">
                          <input
                            type="checkbox"
                            checked={med.afternoon}
                            onChange={(e) =>
                              setMedicines((p) =>
                                p.map((m, i) =>
                                  i === idx ? { ...m, afternoon: e.target.checked } : m
                                )
                              )
                            }
                            className="accent-light-primary dark:accent-dark-primary"
                          />
                          A
                        </label>
                        <label className="flex items-center gap-1 font-mono text-light-on-surface dark:text-dark-on-surface">
                          <input
                            type="checkbox"
                            checked={med.night}
                            onChange={(e) =>
                              setMedicines((p) =>
                                p.map((m, i) => (i === idx ? { ...m, night: e.target.checked } : m))
                              )
                            }
                            className="accent-light-primary dark:accent-dark-primary"
                          />
                          N
                        </label>
                        {medicines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setMedicines((p) => p.filter((_, i) => i !== idx))}
                            className="ml-auto rounded p-1 text-light-on-surface-muted hover:text-light-rose dark:text-dark-on-surface-muted dark:hover:text-dark-rose"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                      Notes / Advice
                    </label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Rest & hydration..."
                      className="w-full rounded-lg border border-light-outline bg-light-surface px-3.5 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface dark:focus:border-dark-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                      Next Follow-up Date
                    </label>
                    <input
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                      className="w-full rounded-lg border border-light-outline bg-light-surface px-3.5 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface dark:focus:border-dark-primary"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-light-outline bg-light-surface p-4 text-xs dark:border-dark-outline dark:bg-dark-surface">
                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-light-on-surface dark:text-dark-on-surface">
                    <input
                      type="checkbox"
                      checked={includeCert}
                      onChange={(e) => setIncludeCert(e.target.checked)}
                      className="accent-light-primary dark:accent-dark-primary"
                    />
                    <FilePlus2 className="h-4 w-4 text-light-primary dark:text-dark-primary" />
                    <span>Issue Medical Leave / Fitness Certificate</span>
                  </label>
                  {includeCert && (
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={certDays}
                        onChange={(e) => setCertDays(Number(e.target.value))}
                        placeholder="Rest days"
                        className="rounded-lg border border-light-outline bg-light-surface-card px-2.5 py-2 font-mono text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                      />
                      <input
                        type="date"
                        value={certFrom}
                        onChange={(e) => setCertFrom(e.target.value)}
                        className="rounded-lg border border-light-outline bg-light-surface-card px-2.5 py-2 text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                      />
                      <input
                        placeholder="Certificate remarks"
                        value={certRemarks}
                        onChange={(e) => setCertRemarks(e.target.value)}
                        className="rounded-lg border border-light-outline bg-light-surface-card px-2.5 py-2 text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={completeMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-light-primary px-5 py-2.5 text-sm font-semibold text-light-on-primary transition-colors hover:opacity-90 disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
                >
                  {completeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Complete Checkup &amp; Save Prescription</span>
                </button>
              </form>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
