import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, QrCode, RefreshCw, Users, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { QrSlipModal, type SlipAppointment } from '../../components/QrSlipModal';
import { SlotPicker } from '../../components/SlotPicker';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';
import { patientNavItems } from '../../lib/navigation';

interface PatientAppointmentItem extends SlipAppointment {
  id: string;
  doctorId: string | null;
  lateNoticeMinutes: number | null;
  patientsAhead: number | null;
}

export function PatientAppointmentsPage() {
  const queryClient = useQueryClient();
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [slipAppt, setSlipAppt] = useState<PatientAppointmentItem | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<PatientAppointmentItem | null>(null);
  const [newDate, setNewDate] = useState(todayStr);
  const [newTime, setNewTime] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data: appointments, isLoading } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: async () =>
      (await api.get<{ appointments: PatientAppointmentItem[] }>('/appointments/my')).data
        .appointments,
    refetchInterval: 5000,
  });

  const rescheduleMutation = useMutation({
    mutationFn: async () => {
      if (!rescheduleTarget) return;
      await api.patch(`/appointments/${rescheduleTarget.id}/reschedule`, {
        appointmentDate: newDate,
        startTime: newTime,
      });
    },
    onSuccess: async () => {
      setError(null);
      setNotice('Appointment rescheduled successfully.');
      setRescheduleTarget(null);
      setNewTime('');
      await queryClient.invalidateQueries({ queryKey: ['my-appointments'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.patch<{ refundRequested: boolean }>(`/appointments/${id}/cancel`, {
        reason: 'Cancelled by patient',
      });
      return res.data;
    },
    onSuccess: async (data) => {
      setError(null);
      setNotice(
        data.refundRequested
          ? 'Appointment cancelled and refund request sent to Admin.'
          : 'Appointment cancelled.'
      );
      await queryClient.invalidateQueries({ queryKey: ['my-appointments'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  return (
    <AppShell title="My Appointments & Live Queue" navItems={patientNavItems}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[26px] lg:text-[34px]">
              My Appointments &amp; Live Queue
            </h1>
            <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Live queue refreshes every 5 seconds during hospital OPD hours.
            </p>
          </div>
          <Link
            to="/doctors"
            className="rounded-lg bg-light-primary px-4 py-2.5 text-xs font-semibold text-light-on-primary transition-opacity hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
          >
            Book New Appointment
          </Link>
        </div>

        {notice && (
          <div className="rounded-lg bg-light-emerald-container px-4 py-2.5 text-sm font-medium text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-lg bg-light-rose-container px-4 py-2.5 text-sm font-medium text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
            {error}
          </div>
        )}

        {isLoading ? (
          <p className="py-8 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Loading appointments...
          </p>
        ) : appointments?.length ? (
          <div className="space-y-4">
            {appointments.map((appt) => (
              <article
                key={appt.id}
                className="flex flex-col gap-4 rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-light-surface-muted px-2.5 py-0.5 font-mono text-xs font-medium dark:bg-dark-surface-muted">
                        {appt.bookingCode}
                      </span>
                      <span className="rounded-full bg-light-emerald-container px-2.5 py-0.5 text-xs font-medium text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                        {appt.status.replace('_', ' ')}
                      </span>
                      {appt.payment && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums ${
                            appt.payment.status === 'PAID'
                              ? 'bg-light-emerald-container text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container'
                              : 'bg-light-amber-container text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container'
                          }`}
                        >
                          {formatCurrency(appt.payment.amount)} • {appt.payment.status}
                        </span>
                      )}
                    </div>

                    <h2 className="pt-1 text-lg font-semibold">
                      {appt.doctor?.fullName || appt.healthPackage?.name}
                    </h2>
                    <p className="text-[13px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {appt.appointmentDate.slice(0, 10)} • Start Time:{' '}
                      <span className="font-mono font-medium">{appt.startTime}</span>
                      {appt.doctor ? ` • ${appt.doctor.roomNumber}` : ''}
                      {appt.familyMember ? ` • For: ${appt.familyMember.fullName}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(appt.status === 'CONFIRMED' || appt.status === 'CHECKED_IN') && (
                      <button
                        type="button"
                        onClick={() => setSlipAppt(appt)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-3.5 py-2 text-xs font-semibold text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>QR Slip</span>
                      </button>
                    )}

                    {appt.status === 'CONFIRMED' && appt.doctorId && (
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleTarget(appt);
                          setNewDate(appt.appointmentDate.slice(0, 10));
                          setNewTime('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-light-outline px-3.5 py-2 text-xs font-semibold hover:bg-light-surface-muted dark:border-dark-outline dark:hover:bg-dark-surface-muted"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Reschedule</span>
                      </button>
                    )}

                    {(appt.status === 'CONFIRMED' || appt.status === 'PENDING_PAYMENT') && (
                      <button
                        type="button"
                        onClick={() => cancelMutation.mutate(appt.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-light-rose-container px-3.5 py-2 text-xs font-semibold text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>
                </div>

                {(appt.patientsAhead !== null || appt.lateNoticeMinutes) && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {appt.patientsAhead !== null && (
                      <div className="flex items-center gap-2.5 rounded-lg bg-light-primary-container p-3 text-xs font-medium text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                        <Users className="h-4 w-4 shrink-0" />
                        <span>
                          Live Queue: {appt.patientsAhead} checked-in patient(s) ahead of you
                        </span>
                      </div>
                    )}
                    {appt.lateNoticeMinutes && (
                      <div className="flex items-center gap-2.5 rounded-lg bg-light-amber-container p-3 text-xs font-medium text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container">
                        <CalendarClock className="h-4 w-4 shrink-0" />
                        <span>Doctor running {appt.lateNoticeMinutes} mins late</span>
                      </div>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-light-outline bg-light-surface-card p-10 text-center text-sm text-light-on-surface-muted dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface-muted">
            No appointments booked yet.
          </div>
        )}
      </div>

      {slipAppt && <QrSlipModal appointment={slipAppt} onClose={() => setSlipAppt(null)} />}

      {rescheduleTarget && rescheduleTarget.doctorId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-6 shadow-xl dark:border-dark-outline dark:bg-dark-surface-card">
            <h2 className="border-b border-light-outline pb-3 text-lg font-semibold dark:border-dark-outline">
              Free Reschedule
            </h2>
            <input
              type="date"
              min={todayStr}
              value={newDate}
              onChange={(e) => {
                setNewDate(e.target.value);
                setNewTime('');
              }}
              className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm dark:border-dark-outline dark:bg-dark-surface"
            />
            <SlotPicker
              doctorId={rescheduleTarget.doctorId}
              date={newDate}
              selectedTime={newTime}
              onSelectTime={setNewTime}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-lg border border-light-outline px-4 py-2 text-xs font-semibold dark:border-dark-outline"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!newTime || rescheduleMutation.isPending}
                onClick={() => rescheduleMutation.mutate()}
                className="rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
              >
                Confirm Reschedule
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
