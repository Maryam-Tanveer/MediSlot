import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, QrCode, RefreshCw, XCircle } from 'lucide-react';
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
  const [slipAppt, setSlipAppt] = useState<PatientAppointmentItem | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<PatientAppointmentItem | null>(null);
  const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));
  const [newTime, setNewTime] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data: appointments, isLoading } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: async () =>
      (await api.get<{ appointments: PatientAppointmentItem[] }>('/appointments/my')).data
        .appointments,
    refetchInterval: 5000, // 5-second smart polling for live OPD queue updates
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
    <AppShell title="My Appointments" navItems={patientNavItems}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">My Appointments &amp; Live Queue</h1>
            <p className="text-xs text-zinc-500">
              Live queue refreshes every 5 seconds during hospital OPD hours.
            </p>
          </div>
          <Link
            to="/doctors"
            className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
          >
            Book New Appointment
          </Link>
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

        {isLoading ? (
          <p className="py-8 text-sm text-zinc-500">Loading appointments...</p>
        ) : appointments?.length ? (
          <div className="space-y-3">
            {appointments.map((appt) => (
              <div
                key={appt.id}
                className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-zinc-500">
                        {appt.bookingCode}
                      </span>
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                        {appt.status.replace('_', ' ')}
                      </span>
                      {appt.payment && (
                        <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                          {formatCurrency(appt.payment.amount)} • {appt.payment.status}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 font-semibold">
                      {appt.doctor?.fullName || appt.healthPackage?.name}
                    </h2>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {appt.appointmentDate.slice(0, 10)} at {appt.startTime}
                      {appt.doctor ? ` • ${appt.doctor.roomNumber}` : ''}
                      {appt.familyMember ? ` • Patient: ${appt.familyMember.fullName}` : ''}
                    </p>
                    {appt.patientsAhead !== null && (
                      <p className="mt-1.5 inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                        <CalendarClock className="h-3.5 w-3.5" />
                        <span>
                          Live Queue: {appt.patientsAhead} checked-in patient(s) ahead of you
                        </span>
                      </p>
                    )}
                    {appt.lateNoticeMinutes && (
                      <p className="mt-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                        Doctor notice: Running approximately {appt.lateNoticeMinutes} minutes late.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(appt.status === 'CONFIRMED' || appt.status === 'CHECKED_IN') && (
                      <button
                        type="button"
                        onClick={() => setSlipAppt(appt)}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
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
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Reschedule</span>
                      </button>
                    )}

                    {(appt.status === 'CONFIRMED' || appt.status === 'PENDING_PAYMENT') && (
                      <button
                        type="button"
                        onClick={() => cancelMutation.mutate(appt.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
            No appointments booked yet.
          </div>
        )}
      </div>

      {slipAppt && <QrSlipModal appointment={slipAppt} onClose={() => setSlipAppt(null)} />}

      {rescheduleTarget && rescheduleTarget.doctorId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-lg font-semibold">Free Reschedule</h2>
            <input
              type="date"
              min={new Date().toISOString().slice(0, 10)}
              value={newDate}
              onChange={(e) => {
                setNewDate(e.target.value);
                setNewTime('');
              }}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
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
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs dark:border-zinc-700"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!newTime || rescheduleMutation.isPending}
                onClick={() => rescheduleMutation.mutate()}
                className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white disabled:opacity-50 dark:bg-teal-500 dark:text-zinc-950"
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
