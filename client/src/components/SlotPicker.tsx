import { useQuery } from '@tanstack/react-query';
import { Bell, Clock } from 'lucide-react';
import { api } from '../lib/api';

export interface SlotItem {
  time: string;
  label: string;
  shiftLabel: string;
  available: boolean;
}

interface SlotResponse {
  doctorId: string;
  date: string;
  slots: SlotItem[];
  onLeave: boolean;
}

interface SlotPickerProps {
  doctorId: string;
  date: string;
  selectedTime: string;
  onSelectTime: (time: string) => void;
  onJoinWaitlist?: () => void;
  joiningWaitlist?: boolean;
}

export function SlotPicker({
  doctorId,
  date,
  selectedTime,
  onSelectTime,
  onJoinWaitlist,
  joiningWaitlist,
}: SlotPickerProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['doctor-slots', doctorId, date],
    queryFn: async () => {
      const res = await api.get<SlotResponse>(`/public/doctors/${doctorId}/slots`, {
        params: { date },
      });
      return res.data;
    },
    enabled: Boolean(doctorId && date),
  });

  if (isLoading) {
    return <p className="py-4 text-xs text-zinc-500">Checking doctor availability...</p>;
  }

  if (!data || data.onLeave) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
        Doctor is unavailable / on leave on this date. Please choose another date.
      </div>
    );
  }

  if (data.slots.length === 0) {
    return (
      <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950">
        No OPD shifts scheduled on this day.
      </p>
    );
  }

  const availableCount = data.slots.filter((s) => s.available).length;
  const shiftGroups = Array.from(new Set(data.slots.map((s) => s.shiftLabel)));

  return (
    <div className="space-y-3">
      {shiftGroups.map((shiftLabel) => {
        const groupSlots = data.slots.filter((s) => s.shiftLabel === shiftLabel);
        return (
          <div key={shiftLabel} className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <Clock className="h-3.5 w-3.5" />
              <span>{shiftLabel} OPD</span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {groupSlots.map((slot) => {
                const isSelected = selectedTime === slot.time;
                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => onSelectTime(slot.time)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                      !slot.available
                        ? 'cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400 line-through dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-600'
                        : isSelected
                          ? 'border-teal-600 bg-teal-600 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-zinc-950'
                          : 'border-zinc-300 bg-white text-zinc-800 hover:border-teal-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200'
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {availableCount === 0 && onJoinWaitlist && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
          <span>All start times are booked for this date.</span>
          <button
            type="button"
            disabled={joiningWaitlist}
            onClick={onJoinWaitlist}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>{joiningWaitlist ? 'Joining...' : 'Notify Me if Slot Opens'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
