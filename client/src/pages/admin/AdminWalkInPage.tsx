import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2, UserPlus } from 'lucide-react';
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
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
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
      <div className="max-w-3xl space-y-5 rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
        <div className="border-b border-light-outline pb-4 dark:border-dark-outline">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
              <UserPlus className="h-4 w-4" />
            </div>
            <h1 className="font-headline text-xl font-normal text-light-on-surface dark:text-dark-on-surface">
              Walk-In Patient Booking
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Books from the exact same real-time doctor slot pool so walk-in and online bookings never clash.
          </p>
        </div>

        {createdCode && (
          <div className="flex items-center gap-2 rounded-lg border border-light-emerald/30 bg-light-emerald-container px-4 py-3 text-sm font-medium text-light-on-emerald-container dark:border-dark-emerald/30 dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Walk-in booking created! Booking Code:{' '}
              <strong className="font-mono">{createdCode}</strong>
            </span>
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-light-rose/30 bg-light-rose-container px-4 py-3 text-sm font-medium text-light-on-rose-container dark:border-dark-rose/30 dark:bg-dark-rose-container dark:text-dark-on-rose-container">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                Doctor *
              </label>
              <select
                required
                value={doctorId}
                onChange={(e) => {
                  setDoctorId(e.target.value);
                  setStartTime('');
                }}
                className="w-full rounded-lg border border-light-outline bg-light-surface px-3.5 py-2.5 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface dark:focus:border-dark-primary"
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
              <label className="mb-1.5 block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                Date *
              </label>
              <input
                type="date"
                required
                min={todayStr}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setStartTime('');
                }}
                className="w-full rounded-lg border border-light-outline bg-light-surface px-3.5 py-2.5 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface dark:focus:border-dark-primary"
              />
            </div>
          </div>

          {doctorId && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                Available Start Times
              </label>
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
              <label className="mb-1.5 block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                Patient Name *
              </label>
              <input
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="w-full rounded-lg border border-light-outline bg-light-surface px-3.5 py-2.5 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface dark:focus:border-dark-primary"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                Patient Email *
              </label>
              <input
                type="email"
                required
                value={patientEmail}
                onChange={(e) => setPatientEmail(e.target.value)}
                className="w-full rounded-lg border border-light-outline bg-light-surface px-3.5 py-2.5 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface dark:focus:border-dark-primary"
              />
            </div>
            <PhoneInput label="Patient Phone" value={patientPhone} onChange={setPatientPhone} required />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-light-outline bg-light-surface p-3.5 text-sm font-medium text-light-on-surface dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface">
            <input
              type="checkbox"
              checked={markPaid}
              onChange={(e) => setMarkPaid(e.target.checked)}
              className="h-4 w-4 rounded accent-light-primary dark:accent-dark-primary"
            />
            <span>Collect fee at counter now (mark Paid)</span>
          </label>

          <button
            type="submit"
            disabled={!startTime || walkInMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-light-primary px-5 py-2.5 text-sm font-semibold text-light-on-primary transition-colors hover:opacity-90 disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
          >
            {walkInMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Confirm Walk-In Slot</span>
          </button>
        </form>
      </div>
    </AppShell>
  );
}
