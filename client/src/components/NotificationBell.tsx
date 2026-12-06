import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () =>
      (await api.get<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications'))
        .data,
    refetchInterval: 15000,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMutation = useMutation({
    mutationFn: async () => api.post('/notifications/read-all'),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-light-outline bg-light-surface-card text-light-on-surface transition-colors duration-120 hover:bg-light-surface-muted dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:hover:bg-dark-surface-muted"
      >
        <Bell className="h-[18px] w-[18px]" />
        {(data?.unreadCount || 0) > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose px-1 font-mono text-[10px] font-bold text-white">
            {data!.unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-light-outline bg-light-surface-card p-3 shadow-lg dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center justify-between border-b border-light-outline pb-2 dark:border-dark-outline">
            <span className="text-xs font-semibold">Notifications</span>
            {(data?.unreadCount || 0) > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-light-on-primary-container hover:underline dark:text-dark-primary"
              >
                <CheckCheck className="h-3 w-3" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
            {data?.notifications?.length ? (
              data.notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.isRead) markReadMutation.mutate(n.id);
                    setOpen(false);
                    if (n.link) navigate(n.link);
                  }}
                  className={`w-full rounded-lg p-2.5 text-left text-xs transition-colors duration-120 ${
                    n.isRead
                      ? 'text-light-on-surface-muted hover:bg-light-surface-muted dark:text-dark-on-surface-muted dark:hover:bg-dark-surface-muted'
                      : 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                  }`}
                >
                  <p className="font-semibold">{n.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] opacity-90">{n.body}</p>
                </button>
              ))
            ) : (
              <p className="py-6 text-center text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No notifications yet.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
