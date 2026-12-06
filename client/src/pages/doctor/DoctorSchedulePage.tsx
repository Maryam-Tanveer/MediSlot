import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarOff, Clock, Loader2, Plus, Trash2 } from 'lucide-react';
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
          <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-300">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h1 className="font-semibold">Multi-Shift Weekly OPD Schedule</h1>
            </div>
            <button
              type="button"
              onClick={() =>
                setShifts((prev) => [
                  ...prev,
                  { dayOfWeek: 1, label: 'Morning', startTime: '09:00', endTime: '13:00', isActive: true },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-600"
            >
              <Plus className="h-3.5 w-3.5" /> Add Shift
            </button>
          </div>

          <form onSubmit={handleSaveShifts} className="mt-4 space-y-2.5">
            {shifts.map((shift, idx) => (
              <div key={idx} className="grid grid-cols-[1.2fr_1fr_1fr_1fr_auto] gap-2">
                <select
                  value={shift.dayOfWeek}
                  onChange={(e) =>
                    setShifts((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, dayOfWeek: Number(e.target.value) } : s
                      )
                    )
                  }
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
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
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                />
                <input
                  type="time"
                  value={shift.startTime}
                  onChange={(e) =>
                    setShifts((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, startTime: e.target.value } : s))
                    )
                  }
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                />
                <input
                  type="time"
                  value={shift.endTime}
                  onChange={(e) =>
                    setShifts((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, endTime: e.target.value } : s))
                    )
                  }
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                />
                <button
                  type="button"
                  onClick={() => setShifts((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-2 text-zinc-400 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}

            <div className="pt-2">
              <button
                type="submit"
                disabled={saveShiftsMutation.isPending || shifts.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white disabled:opacity-50 dark:bg-teal-500 dark:text-zinc-950"
              >
                {saveShiftsMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Weekly Shifts</span>
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <CalendarOff className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2 className="font-semibold">Mark Leave / Unavailable Hours</h2>
          </div>

          <form onSubmit={handleAddLeave} className="mt-4 grid gap-3 sm:grid-cols-4">
            <input
              type="date"
              required
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            />
            <input
              type="time"
              placeholder="From (optional)"
              value={leaveStart}
              onChange={(e) => setLeaveStart(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            />
            <input
              type="time"
              placeholder="To (optional)"
              value={leaveEnd}
              onChange={(e) => setLeaveEnd(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            />
            <button
              type="submit"
              disabled={addLeaveMutation.isPending}
              className="rounded-lg bg-teal-600 px-3 py-2 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
            >
              Mark Leave
            </button>
            <input
              placeholder="Reason (optional)"
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              className="sm:col-span-4 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            />
          </form>

          <div className="mt-4 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {leavesData?.map((lv) => (
              <div key={lv.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-medium">{lv.date.slice(0, 10)}</span>
                  <span className="ml-2 text-xs text-zinc-500">
                    {lv.startTime && lv.endTime ? `${lv.startTime}–${lv.endTime}` : 'Full day'}
                    {lv.reason ? ` • ${lv.reason}` : ''}
                    {lv.backupDoctor ? ` • Backup: ${lv.backupDoctor.fullName}` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => deleteLeaveMutation.mutate(lv.id)}
                  className="p-1 text-zinc-400 hover:text-rose-500"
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
