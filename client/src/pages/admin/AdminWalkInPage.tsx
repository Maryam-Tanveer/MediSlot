import { useMutation, useQuery } from '@tanstack/react-query';
import { Loader2, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import { PhoneInput } from '../../components/PhoneInput';
import { SlotPicker } from '../../components/SlotPicker';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';
import { adminNavItems } from '../../lib/navigation';

interface DoctorOption {
  id: string;
  fullName: string;
  roomNumber: string;
  consultationFee: number;
  department: { name: string };
}

export function AdminWalkInPage() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [patientPhone, setPatientPhone] = useState('+92 ');
  const [markPaid, setMarkPaid] = useState(true);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: doctors } = useQuery({
    queryKey: ['public-doctors-walkin'],
    queryFn: async () => (await api.get<{ doctors: DoctorOption[] }>('/public/doctors')).data.doctors,
  });

  const walkInMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ appointment: { bookingCode: string } }>(
        '/admin/appointments/walk-in',
        {
          patientName,
          patientEmail,
          patientPhone,
          doctorId,
          appointmentDate: date,
          startTime,
          markPaidAtCounter: markPaid,
        }
      );
      return res.data.appointment;
    },
    onSuccess: (appt) => {
      setError(null);
      setCreatedCode(appt.bookingCode);
      setStartTime('');
      setPatientName('');
      setPatientEmail('');
      setPatientPhone('+92 ');
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    walkInMutation.mutate();
  };

  return (
    <AppShell title="Walk-In Counter Booking" navItems={adminNavItems}>
      <div className="max-w-3xl space-y-5 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          <h1 className="text-lg font-semibold">Walk-In Patient Booking</h1>
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Books from the exact same real-time doctor slot pool so walk-in and online bookings never clash.
        </p>

        {createdCode && (
          <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm text-teal-800 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-300">
            Walk-in booking created! Booking Code: <strong className="font-mono">{createdCode}</strong>
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Doctor</label>
              <select
                required
                value={doctorId}
                onChange={(e) => {
                  setDoctorId(e.target.value);
                  setStartTime('');
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="">Select active doctor</option>
                {doctors?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName} ({d.department.name}) — {formatCurrency(d.consultationFee)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Date</label>
              <input
                type="date"
                required
                min={todayStr}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setStartTime('');
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>
          </div>

          {doctorId && (
            <div>
              <label className="mb-1.5 block text-xs font-medium">Available Start Times</label>
              <SlotPicker
                doctorId={doctorId}
                date={date}
                selectedTime={startTime}
                onSelectTime={setStartTime}
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Patient Name</label>
              <input
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Patient Email</label>
              <input
                type="email"
                required
                value={patientEmail}
                onChange={(e) => setPatientEmail(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>
            <PhoneInput label="Patient Phone" value={patientPhone} onChange={setPatientPhone} required />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={markPaid}
              onChange={(e) => setMarkPaid(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-teal-600"
            />
            <span>Collect fee at counter now (mark Paid)</span>
          </label>

          <button
            type="submit"
            disabled={!startTime || walkInMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-teal-500 dark:text-zinc-950"
          >
            {walkInMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Confirm Walk-In Slot</span>
          </button>
        </form>
      </div>
    </AppShell>
  );
}
