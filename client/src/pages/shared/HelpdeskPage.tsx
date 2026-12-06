import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MessageSquare, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { adminNavItems, patientNavItems } from '../../lib/navigation';

interface ThreadItem {
  id: string;
  subject: string;
  status: 'OPEN' | 'RESOLVED';
  patient: { user: { fullName: string; email: string } };
  messages: Array<{
    id: string;
    message: string;
    createdAt: string;
    sender: { id: string; fullName: string; role: string };
  }>;
}

export function HelpdeskPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [firstMessage, setFirstMessage] = useState('');
  const [replyText, setReplyText] = useState('');

  const { data: threads } = useQuery({
    queryKey: ['helpdesk-threads'],
    queryFn: async () =>
      (await api.get<{ threads: ThreadItem[] }>('/helpdesk/threads')).data.threads,
    refetchInterval: 5000,
  });

  const activeThread = threads?.find((t) => t.id === selectedId) || threads?.[0] || null;

  const createThreadMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post<{ thread: ThreadItem }>('/helpdesk/threads', {
          subject,
          message: firstMessage,
        })
      ).data.thread,
    onSuccess: async (thread) => {
      setSubject('');
      setFirstMessage('');
      setSelectedId(thread.id);
      await queryClient.invalidateQueries({ queryKey: ['helpdesk-threads'] });
    },
  });

  const replyMutation = useMutation({
    mutationFn: async () => {
      if (!activeThread) return;
      await api.post(`/helpdesk/threads/${activeThread.id}/messages`, { message: replyText });
    },
    onSuccess: async () => {
      setReplyText('');
      await queryClient.invalidateQueries({ queryKey: ['helpdesk-threads'] });
    },
  });

  const resolveMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/helpdesk/threads/${id}/resolve`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['helpdesk-threads'] }),
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !firstMessage.trim()) return;
    createThreadMutation.mutate();
  };

  const handleReply = (e: FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    replyMutation.mutate();
  };

  return (
    <AppShell
      title="Hospital Helpdesk"
      navItems={isAdmin ? adminNavItems : patientNavItems}
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-5 lg:col-span-4 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center gap-2.5 border-b border-light-outline pb-3 dark:border-dark-outline">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
              <MessageSquare className="h-4 w-4" />
            </div>
            <h1 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
              Support Inquiries
            </h1>
          </div>

          {!isAdmin && (
            <form
              onSubmit={handleCreate}
              className="space-y-2.5 border-b border-light-outline pb-4 dark:border-dark-outline"
            >
              <input
                required
                placeholder="Subject (e.g. Refund / Timing)"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
              />
              <textarea
                required
                rows={2}
                placeholder="Write your question..."
                value={firstMessage}
                onChange={(e) => setFirstMessage(e.target.value)}
                className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-light-primary py-2 text-xs font-semibold text-light-on-primary transition-colors hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
              >
                Start Helpdesk Chat
              </button>
            </form>
          )}

          <div className="space-y-2">
            {threads?.length ? (
              threads.map((t) => {
                const isSelected = activeThread?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full rounded-lg border p-3 text-left text-xs transition-colors ${
                      isSelected
                        ? 'border-light-primary bg-light-primary-container/40 dark:border-dark-primary dark:bg-dark-primary-container/30'
                        : 'border-light-outline bg-light-surface hover:border-light-primary/50 dark:border-dark-outline dark:bg-dark-surface'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                        {t.subject}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium ${
                          t.status === 'RESOLVED'
                            ? 'bg-light-emerald-container text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container'
                            : 'bg-light-amber-container text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    {isAdmin && (
                      <p className="mt-1 text-[11px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {t.patient.user.fullName}
                      </p>
                    )}
                  </button>
                );
              })
            ) : (
              <p className="py-6 text-center text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No support chats yet.
              </p>
            )}
          </div>
        </section>

        <section className="flex min-h-[460px] flex-col justify-between rounded-xl border border-light-outline bg-light-surface-card p-5 lg:col-span-8 dark:border-dark-outline dark:bg-dark-surface-card">
          {!activeThread ? (
            <p className="my-auto text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Select a thread or start a new inquiry.
            </p>
          ) : (
            <>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline pb-3.5 dark:border-dark-outline">
                  <div>
                    <h2 className="font-headline text-lg font-normal text-light-on-surface dark:text-dark-on-surface">
                      {activeThread.subject}
                    </h2>
                    <p className="mt-0.5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {activeThread.patient.user.fullName} •{' '}
                      <span className="font-mono">{activeThread.status}</span>
                    </p>
                  </div>
                  {isAdmin && activeThread.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={() => resolveMutation.mutate(activeThread.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-light-emerald/40 bg-light-emerald-container px-3 py-1.5 text-xs font-semibold text-light-on-emerald-container hover:opacity-90 dark:border-dark-emerald/40 dark:bg-dark-emerald-container dark:text-dark-on-emerald-container"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Mark Resolved</span>
                    </button>
                  )}
                </div>

                <div className="my-4 max-h-96 space-y-3 overflow-y-auto pr-1">
                  {activeThread.messages.map((m) => {
                    const isMine = m.sender.id === user?.id;
                    return (
                      <div
                        key={m.id}
                        className={`max-w-md rounded-xl px-4 py-2.5 text-xs ${
                          isMine
                            ? 'ml-auto bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                            : 'border border-light-outline bg-light-surface text-light-on-surface dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface'
                        }`}
                      >
                        <p className="font-semibold opacity-80">
                          {m.sender.fullName} ({m.sender.role})
                        </p>
                        <p className="mt-1 leading-relaxed">{m.message}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <form
                onSubmit={handleReply}
                className="flex gap-2 border-t border-light-outline pt-4 dark:border-dark-outline"
              >
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Type a reply..."
                  className="flex-1 rounded-lg border border-light-outline bg-light-surface px-3.5 py-2.5 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-4 py-2.5 text-xs font-semibold text-light-on-primary transition-colors hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
