import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QrCode, Search, Stethoscope } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';
import { adminNavItems } from '../../lib/navigation';

interface CounterAppointment {
  id: string;
  bookingCode: string;
  qrToken: string;
  startTime: string;
  status: string;
  paymentMethod: string;
  patient: { user: { fullName: string; phone: string | null } };
  familyMember: { fullName: string; relation: string } | null;
  doctor: { id: string; fullName: string; roomNumber: string } | null;
  healthPackage: { name: string } | null;
  payment: { id: string; amount: number; status: string } | null;
  vitals: {
    bloodPressure: string | null;
    temperature: string | null;
    weightKg: number | null;
    pulseBpm: number | null;
    bloodSugar: string | null;
  } | null;
}

export function AdminCounterDeskPage() {
  const queryClient = useQueryClient();
  const [lookupCode, setLookupCode] = useState('');
  const [selected, setSelected] = useState<CounterAppointment | null>(null);
  const [collectPayment, setCollectPayment] = useState(true);
  const [bp, setBp] = useState('');
  const [temp, setTemp] = useState('');
  const [weight, setWeight] = useState('');
  const [pulse, setPulse] = useState('');
  const [sugar, setSugar] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: todayList } = useQuery({
    queryKey: ['admin-counter-today'],
    queryFn: async () =>
      (await api.get<{ appointments: CounterAppointment[] }>('/admin/counter/today')).data
        .appointments,
    refetchInterval: 8000,
  });

  const lookupMutation = useMutation({
    mutationFn: async () =>
      (
        await api.get<{ appointment: CounterAppointment }>('/admin/counter/lookup', {
          params: { code: lookupCode },
        })
      ).data.appointment,
    onSuccess: (appt) => {
      setError(null);
      selectAppointment(appt);
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const checkInMutation = useMutation({
    mutationFn: async () => {
      if (!selected) return;
      await api.post(`/admin/counter/appointments/${selected.id}/check-in`, {
        collectPayment,
        vitals:
          bp || temp || weight || pulse || sugar
            ? {
                bloodPressure: bp || undefined,
                temperature: temp || undefined,
                weightKg: weight ? Number(weight) : null,
                pulseBpm: pulse ? Number(pulse) : null,
                bloodSugar: sugar || undefined,
              }
            : undefined,
      });
    },
    onSuccess: async () => {
      setError(null);
      setNotice(`Checked in ${selected?.bookingCode} and sent to Doctor Queue.`);
      setSelected(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-counter-today'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const noShowMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/admin/counter/appointments/${id}/no-show`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['admin-counter-today'] }),
  });

  function selectAppointment(appt: CounterAppointment) {
    setSelected(appt);
    setCollectPayment(appt.payment?.status === 'UNPAID');
    setBp(appt.vitals?.bloodPressure || '');
    setTemp(appt.vitals?.temperature || '');
    setWeight(appt.vitals?.weightKg ? String(appt.vitals.weightKg) : '');
    setPulse(appt.vitals?.pulseBpm ? String(appt.vitals.pulseBpm) : '');
    setSugar(appt.vitals?.bloodSugar || '');
  }

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    lookupMutation.mutate();
  };

  return (
    <AppShell title="Counter Desk & Vitals" navItems={adminNavItems}>
      <div className="space-y-6">
        <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <h1 className="text-lg font-semibold">QR Scan / Booking Code Check-In</h1>
          </div>
          <form onSubmit={handleLookup} className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="Paste QR token or Booking Code (e.g. MS-261206-A1B2)..."
                className="w-full rounded-lg border border-zinc-300 bg-white py-2 pr-3 pl-9 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
            >
              Find Booking
            </button>
          </form>

          {notice && (
            <div className="mt-3 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-sm text-teal-800 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-300">
              {notice}
            </div>
          )}
          {error && (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="font-semibold">Today&apos;s OPD Appointments</h2>
            <div className="mt-3 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
              {todayList?.length ? (
                todayList.map((appt) => (
                  <div
                    key={appt.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-zinc-500">{appt.bookingCode}</span>
                        <span className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] font-medium dark:bg-zinc-800">
                          {appt.status}
                        </span>
                        {appt.payment && (
                          <span className="text-xs font-medium text-teal-600 dark:text-teal-400">
                            {formatCurrency(appt.payment.amount)} ({appt.payment.status})
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-medium">
                        {appt.familyMember ? appt.familyMember.fullName : appt.patient.user.fullName}{' '}
                        → {appt.doctor?.fullName || appt.healthPackage?.name}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {appt.startTime} {appt.doctor ? `• ${appt.doctor.roomNumber}` : ''}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {(appt.status === 'CONFIRMED' || appt.status === 'CHECKED_IN') && (
                        <button
                          type="button"
                          onClick={() => selectAppointment(appt)}
                          className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
                        >
                          {appt.status === 'CHECKED_IN' ? 'Edit Vitals' : 'Check-In'}
                        </button>
                      )}
                      {appt.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={() => noShowMutation.mutate(appt.id)}
                          className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs dark:border-zinc-700"
                        >
                          No-Show
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-6 text-sm text-zinc-500">No appointments scheduled for today.</p>
              )}
            </div>
          </section>

          <section className="h-fit rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h2 className="font-semibold">Check-In, Payment &amp; Pre-Checkup Vitals</h2>
            </div>

            {!selected ? (
              <p className="py-8 text-sm text-zinc-500">
                Select a patient on the left or scan their QR code to collect payment and record vitals.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-950">
                  <p className="font-semibold">
                    {selected.familyMember
                      ? selected.familyMember.fullName
                      : selected.patient.user.fullName}{' '}
                    ({selected.bookingCode})
                  </p>
                  <p className="text-zinc-500">
                    {selected.doctor?.fullName || selected.healthPackage?.name} • {selected.startTime}
                  </p>
                </div>

                {selected.payment?.status === 'UNPAID' && (
                  <label className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                    <input
                      type="checkbox"
                      checked={collectPayment}
                      onChange={(e) => setCollectPayment(e.target.checked)}
                    />
                    <span>
                      Collect {formatCurrency(selected.payment.amount)} (Pay at Hospital) and mark PAID
                    </span>
                  </label>
                )}

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="mb-1 block text-zinc-500">Blood Pressure</label>
                    <input
                      placeholder="120/80"
                      value={bp}
                      onChange={(e) => setBp(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-zinc-500">Temperature</label>
                    <input
                      placeholder="98.6 F"
                      value={temp}
                      onChange={(e) => setTemp(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-zinc-500">Weight (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="70"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-zinc-500">Pulse (bpm)</label>
                    <input
                      type="number"
                      placeholder="76"
                      value={pulse}
                      onChange={(e) => setPulse(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block text-zinc-500">Blood Sugar</label>
                    <input
                      placeholder="110 mg/dL (Random)"
                      value={sugar}
                      onChange={(e) => setSugar(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={checkInMutation.isPending}
                  onClick={() => checkInMutation.mutate()}
                  className="w-full rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
                >
                  {checkInMutation.isPending ? 'Saving...' : 'Confirm Check-In & Save Vitals'}
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
