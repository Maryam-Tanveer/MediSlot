import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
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
  const [certFrom, setCertFrom] = useState(new Date().toISOString().slice(0, 10));
  const [certRemarks, setCertRemarks] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <AppShell title="Doctor OPD Queue" navItems={doctorNavItems}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <h1 className="text-lg font-semibold">
              {user?.fullName} {user?.doctorProfile ? `(${user.doctorProfile.roomNumber})` : ''}
            </h1>
            <p className="text-xs text-zinc-500">Today&apos;s OPD queue refreshes every 5 seconds.</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={lateMins}
              onChange={(e) => setLateMins(Number(e.target.value))}
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            >
              {[15, 20, 30, 45, 60].map((m) => (
                <option key={m} value={m}>
                  {m} mins late
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => runningLateMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>Notify Running Late</span>
            </button>
          </div>
        </div>

        {notice && (
          <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-300">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="pb-3 font-semibold">Today&apos;s Patients</h2>
            {isLoading ? (
              <p className="py-6 text-sm text-zinc-500">Loading queue...</p>
            ) : queue?.length ? (
              <div className="space-y-2">
                {queue.map((appt) => (
                  <div
                    key={appt.id}
                    className={`rounded-lg border p-3 text-xs ${
                      selected?.id === appt.id
                        ? 'border-teal-600 bg-teal-50/40 dark:border-teal-500 dark:bg-teal-950/30'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        {appt.startTime} —{' '}
                        {appt.familyMember ? appt.familyMember.fullName : appt.patient.user.fullName}
                      </span>
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold dark:bg-zinc-800">
                        {appt.status}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-zinc-500">{appt.bookingCode}</p>
                    {appt.status !== 'COMPLETED' && (
                      <div className="mt-2 flex gap-2">
                        {appt.status !== 'WITH_DOCTOR' ? (
                          <button
                            type="button"
                            onClick={() => startMutation.mutate(appt)}
                            className="rounded bg-teal-600 px-2.5 py-1 font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
                          >
                            Start Checkup
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelected(appt)}
                            className="rounded bg-teal-600 px-2.5 py-1 font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
                          >
                            Open Consultation
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-8 text-sm text-zinc-500">No appointments in today&apos;s queue.</p>
            )}
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            {!selected ? (
              <div className="py-12 text-center text-sm text-zinc-500">
                <Stethoscope className="mx-auto mb-2 h-8 w-8 text-zinc-400" />
                Select a checked-in patient and click &ldquo;Start Checkup&rdquo; to open consultation.
              </div>
            ) : (
              <form onSubmit={handleComplete} className="space-y-5">
                <div className="border-b border-zinc-200 pb-3 dark:border-zinc-800">
                  <h2 className="text-lg font-semibold">
                    {selected.familyMember
                      ? `${selected.familyMember.fullName} (${selected.familyMember.relation})`
                      : selected.patient.user.fullName}
                  </h2>
                  <p className="text-xs text-zinc-500">
                    {selected.bookingCode} • Blood Group:{' '}
                    {(selected.familyMember?.bloodGroup || selected.patient.bloodGroup) ?? 'N/A'}
                  </p>
                </div>

                {activeAllergies.length > 0 && (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>ALLERGY ALERT: {activeAllergies.join(', ')}</span>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-950">
                    <p className="font-semibold">Pre-Checkup Vitals</p>
                    {selected.vitals ? (
                      <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                        BP: {selected.vitals.bloodPressure || '-'} | Temp:{' '}
                        {selected.vitals.temperature || '-'} | Weight:{' '}
                        {selected.vitals.weightKg ? `${selected.vitals.weightKg}kg` : '-'} | Pulse:{' '}
                        {selected.vitals.pulseBpm || '-'} | Sugar: {selected.vitals.bloodSugar || '-'}
                      </p>
                    ) : (
                      <p className="mt-1 text-zinc-500">No vitals entered at counter.</p>
                    )}
                  </div>

                  <div className="rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-950">
                    <p className="font-semibold">Uploaded Medical Reports</p>
                    {selected.patientDocuments.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-2">
                        {selected.patientDocuments.map((d) => (
                          <a
                            key={d.id}
                            href={d.signedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-teal-600 hover:underline"
                          >
                            <span>{d.title}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-zinc-500">No old reports uploaded.</p>
                    )}
                  </div>
                </div>

                {patientHistory && patientHistory.length > 0 && (
                  <div className="rounded-lg border border-zinc-200 p-3 text-xs dark:border-zinc-800">
                    <p className="font-semibold">Recent Past Visits</p>
                    <ul className="mt-1 space-y-0.5 text-zinc-600 dark:text-zinc-400">
                      {patientHistory.slice(0, 3).map((v) => (
                        <li key={v.id}>
                          • {v.appointmentDate.slice(0, 10)} ({v.doctor.fullName}):{' '}
                          {v.prescription?.diagnosis || 'Completed'}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium">Diagnosis</label>
                  <input
                    required
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="e.g. Acute Viral Pharyngitis"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium">Medicines &amp; Dosage</label>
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
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-600"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Medicine
                    </button>
                  </div>

                  {medicines.map((med, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 rounded-lg border border-zinc-200 p-3 text-xs sm:grid-cols-6 dark:border-zinc-800"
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
                        className="sm:col-span-2 rounded border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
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
                        className="rounded border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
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
                        className="rounded border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <label className="flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={med.morning}
                            onChange={(e) =>
                              setMedicines((p) =>
                                p.map((m, i) => (i === idx ? { ...m, morning: e.target.checked } : m))
                              )
                            }
                          />
                          M
                        </label>
                        <label className="flex items-center gap-1">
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
                          />
                          A
                        </label>
                        <label className="flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={med.night}
                            onChange={(e) =>
                              setMedicines((p) =>
                                p.map((m, i) => (i === idx ? { ...m, night: e.target.checked } : m))
                              )
                            }
                          />
                          N
                        </label>
                        {medicines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setMedicines((p) => p.filter((_, i) => i !== idx))}
                            className="ml-auto text-zinc-400 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Notes / Advice</label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Rest & hydration..."
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Next Follow-up Date</label>
                    <input
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-zinc-200 p-3 text-xs dark:border-zinc-800">
                  <label className="flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={includeCert}
                      onChange={(e) => setIncludeCert(e.target.checked)}
                    />
                    <FilePlus2 className="h-4 w-4 text-teal-600" />
                    <span>Issue Medical Leave / Fitness Certificate</span>
                  </label>
                  {includeCert && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={certDays}
                        onChange={(e) => setCertDays(Number(e.target.value))}
                        placeholder="Rest days"
                        className="rounded border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        type="date"
                        value={certFrom}
                        onChange={(e) => setCertFrom(e.target.value)}
                        className="rounded border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        placeholder="Certificate remarks"
                        value={certRemarks}
                        onChange={(e) => setCertRemarks(e.target.value)}
                        className="rounded border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={completeMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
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
