import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarOff, CheckCircle2, Clock, Loader2, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import { api, getApiErrorMessage } from '../../lib/api';
import { doctorNavItems, WEEKDAY_NAMES } from '../../lib/navigation';

interface ShiftItem {
  dayOfWeek: number;
  label: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

interface LeaveItem {
  id: string;
  date: string;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
  backupDoctor: { id: string; fullName: string; roomNumber: string } | null;
}

export function DoctorSchedulePage() {
  const queryClient = useQueryClient();
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [leaveDate, setLeaveDate] = useState('');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: shiftData } = useQuery({
    queryKey: ['doctor-shifts'],
    queryFn: async () => (await api.get<{ shifts: ShiftItem[] }>('/doctor/shifts')).data.shifts,
  });

  const { data: leavesData } = useQuery({
    queryKey: ['doctor-leaves'],
    queryFn: async () => (await api.get<{ leaves: LeaveItem[] }>('/doctor/leaves')).data.leaves,
  });

  useEffect(() => {
    if (shiftData?.length) {
      setShifts(
        shiftData.map((s) => ({
          dayOfWeek: s.dayOfWeek,
          label: s.label,
          startTime: s.startTime,
          endTime: s.endTime,
          isActive: s.isActive,
        }))
      );
    }
  }, [shiftData]);

  const saveShiftsMutation = useMutation({
    mutationFn: async () => {
      await api.put('/doctor/shifts', { shifts });
    },
    onSuccess: async () => {
      setError(null);
      setNotice('Weekly OPD shifts saved.');
      await queryClient.invalidateQueries({ queryKey: ['doctor-shifts'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const addLeaveMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ affectedAppointmentsCount: number }>('/doctor/leaves', {
        date: leaveDate,
        startTime: leaveStart || null,
        endTime: leaveEnd || null,
        reason: leaveReason || undefined,
      });
      return res.data;
    },
    onSuccess: async (data) => {
      setError(null);
      setNotice(
        `Leave marked.${
          data.affectedAppointmentsCount > 0
            ? ` ${data.affectedAppointmentsCount} affected patient(s) notified.`
            : ''
        }`
      );
      setLeaveDate('');
      setLeaveStart('');
      setLeaveEnd('');
      setLeaveReason('');
      await queryClient.invalidateQueries({ queryKey: ['doctor-leaves'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const deleteLeaveMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/doctor/leaves/${id}`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['doctor-leaves'] }),
  });

  const handleSaveShifts = (e: FormEvent) => {
    e.preventDefault();
    saveShiftsMutation.mutate();
  };

  const handleAddLeave = (e: FormEvent) => {
    e.preventDefault();
    if (!leaveDate) return;
    addLeaveMutation.mutate();
  };

  return (
    <AppShell title="Shifts & Leaves" navItems={doctorNavItems}>
      <div className="space-y-6">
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

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline pb-4 dark:border-dark-outline">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                <Clock className="h-4 w-4" />
              </div>
              <h1 className="font-headline text-lg font-normal text-light-on-surface dark:text-dark-on-surface">
                Multi-Shift Weekly OPD Schedule
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setShifts(
                    [1, 2, 3, 4, 5].map((dayOfWeek) => ({
                      dayOfWeek,
                      label: 'Morning OPD',
                      startTime: '09:00',
                      endTime: '13:00',
                      isActive: true,
                    }))
                  )
                }
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-1.5 text-xs font-medium hover:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
              >
                Mon–Fri (09:00–13:00)
              </button>
              <button
                type="button"
                onClick={() =>
                  setShifts(
                    [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
                      dayOfWeek,
                      label: 'Evening OPD',
                      startTime: '17:00',
                      endTime: '21:00',
                      isActive: true,
                    }))
                  )
                }
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-1.5 text-xs font-medium hover:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
              >
                Mon–Sat (17:00–21:00)
              </button>
              <button
                type="button"
                onClick={() =>
                  setShifts((prev) => [
                    ...prev,
                    { dayOfWeek: 1, label: 'Morning', startTime: '09:00', endTime: '13:00', isActive: true },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg bg-light-primary-container px-3 py-1.5 text-xs font-semibold text-light-on-primary-container hover:opacity-90 dark:bg-dark-primary-container dark:text-dark-on-primary-container"
              >
                <Plus className="h-3.5 w-3.5" /> Add Shift
              </button>
            </div>
          </div>

          <form onSubmit={handleSaveShifts} className="mt-4 space-y-2.5">
            {shifts.map((shift, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[1.2fr_1fr_1fr_1fr_auto]">
                <select
                  value={shift.dayOfWeek}
                  onChange={(e) =>
                    setShifts((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, dayOfWeek: Number(e.target.value) } : s
                      )
                    )
                  }
                  className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                >
                  {WEEKDAY_NAMES.map((day, dIdx) => (
                    <option key={day} value={dIdx}>
                      {day}
                    </option>
                  ))}
                </select>
                <input
                  value={shift.label}
                  onChange={(e) =>
                    setShifts((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s))
                    )
                  }
                  placeholder="Morning / Evening"
                  className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                />
                <input
                  type="time"
                  value={shift.startTime}
                  onChange={(e) =>
                    setShifts((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, startTime: e.target.value } : s))
                    )
                  }
                  className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                />
                <input
                  type="time"
                  value={shift.endTime}
                  onChange={(e) =>
                    setShifts((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, endTime: e.target.value } : s))
                    )
                  }
                  className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                />
                <button
                  type="button"
                  onClick={() => setShifts((prev) => prev.filter((_, i) => i !== idx))}
                  className="flex items-center justify-center rounded-lg border border-light-outline p-2 text-light-on-surface-muted transition-colors hover:border-light-rose hover:text-light-rose dark:border-dark-outline dark:text-dark-on-surface-muted dark:hover:border-dark-rose dark:hover:text-dark-rose"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}

            <div className="pt-3">
              <button
                type="submit"
                disabled={saveShiftsMutation.isPending || shifts.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-5 py-2.5 text-xs font-semibold text-light-on-primary transition-colors hover:opacity-90 disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
              >
                {saveShiftsMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Weekly Shifts</span>
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center gap-2.5 border-b border-light-outline pb-4 dark:border-dark-outline">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-amber-container text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container">
              <CalendarOff className="h-4 w-4" />
            </div>
            <h2 className="font-headline text-lg font-normal text-light-on-surface dark:text-dark-on-surface">
              Mark Leave / Unavailable Hours
            </h2>
          </div>

          <form onSubmit={handleAddLeave} className="mt-4 grid gap-3 sm:grid-cols-4">
            <input
              type="date"
              required
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
            />
            <input
              type="time"
              placeholder="From (optional)"
              value={leaveStart}
              onChange={(e) => setLeaveStart(e.target.value)}
              className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
            />
            <input
              type="time"
              placeholder="To (optional)"
              value={leaveEnd}
              onChange={(e) => setLeaveEnd(e.target.value)}
              className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
            />
            <button
              type="submit"
              disabled={addLeaveMutation.isPending}
              className="rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary transition-colors hover:opacity-90 disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
            >
              Mark Leave
            </button>
            <input
              placeholder="Reason (optional)"
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary sm:col-span-4 dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
            />
          </form>

          <div className="mt-5 divide-y divide-light-outline text-sm dark:divide-dark-outline">
            {leavesData?.map((lv) => (
              <div key={lv.id} className="flex items-center justify-between py-3">
                <div>
                  <span className="font-mono font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {lv.date.slice(0, 10)}
                  </span>
                  <span className="ml-2.5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    {lv.startTime && lv.endTime ? `${lv.startTime}–${lv.endTime}` : 'Full day'}
                    {lv.reason ? ` • ${lv.reason}` : ''}
                    {lv.backupDoctor ? ` • Backup: ${lv.backupDoctor.fullName}` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => deleteLeaveMutation.mutate(lv.id)}
                  className="rounded p-1.5 text-light-on-surface-muted hover:text-light-rose dark:text-dark-on-surface-muted dark:hover:text-dark-rose"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
