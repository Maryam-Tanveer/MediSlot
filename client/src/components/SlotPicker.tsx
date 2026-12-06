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
    return (
      <p className="py-4 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
        Checking doctor availability...
      </p>
    );
  }

  if (!data || data.onLeave) {
    return (
      <div className="rounded-lg bg-light-amber-container p-3.5 text-xs font-medium text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container">
        Doctor is unavailable / on leave on this date. Please choose another date.
      </div>
    );
  }

  if (data.slots.length === 0) {
    return (
      <p className="rounded-lg border border-light-outline bg-light-surface p-3.5 text-xs text-light-on-surface-muted dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface-muted">
        No OPD shifts scheduled on this day.
      </p>
    );
  }

  const availableCount = data.slots.filter((s) => s.available).length;
  const shiftGroups = Array.from(new Set(data.slots.map((s) => s.shiftLabel)));

  return (
    <div className="space-y-3.5">
      {shiftGroups.map((shiftLabel) => {
        const groupSlots = data.slots.filter((s) => s.shiftLabel === shiftLabel);
        return (
          <div key={shiftLabel} className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
              <Clock className="h-3.5 w-3.5" />
              <span>{shiftLabel} OPD</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {groupSlots.map((slot) => {
                const isSelected = selectedTime === slot.time;
                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => onSelectTime(slot.time)}
                    className={`rounded-lg border py-2 font-mono text-[13px] font-medium tabular-nums transition-colors duration-120 ${
                      !slot.available
                        ? 'cursor-not-allowed border-light-outline bg-light-surface-muted text-light-on-surface-muted line-through opacity-50 dark:border-dark-outline dark:bg-dark-surface-muted dark:text-dark-on-surface-muted'
                        : isSelected
                          ? 'border-light-primary bg-light-primary-container text-light-on-primary-container dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                          : 'border-light-outline bg-light-surface-card text-light-on-surface hover:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:hover:border-dark-primary'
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
        <div className="space-y-2 rounded-lg bg-light-amber-container p-4 text-xs text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container">
          <p className="font-semibold">All start times are full for this date</p>
          <p className="opacity-90">
            Join the priority waitlist to get notified immediately if a slot opens.
          </p>
          <button
            type="button"
            disabled={joiningWaitlist}
            onClick={onJoinWaitlist}
            className="inline-flex items-center gap-1.5 rounded-lg border border-light-outline bg-light-surface-card px-3.5 py-2 font-semibold text-light-on-surface dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>{joiningWaitlist ? 'Joining...' : 'Notify Me if Slot Opens'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
