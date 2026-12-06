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
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h1 className="font-semibold">Support Inquiries</h1>
          </div>

          {!isAdmin && (
            <form onSubmit={handleCreate} className="space-y-2 border-b border-zinc-200 pb-4 dark:border-zinc-800">
              <input
                required
                placeholder="Subject (e.g. Refund / Timing)"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
              />
              <textarea
                required
                rows={2}
                placeholder="Write your question..."
                value={firstMessage}
                onChange={(e) => setFirstMessage(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-teal-600 py-1.5 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
              >
                Start Helpdesk Chat
              </button>
            </form>
          )}

          <div className="space-y-2">
            {threads?.length ? (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full rounded-lg border p-3 text-left text-xs ${
                    activeThread?.id === t.id
                      ? 'border-teal-600 bg-teal-50/40 dark:border-teal-500 dark:bg-teal-950/30'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{t.subject}</span>
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] dark:bg-zinc-800">
                      {t.status}
                    </span>
                  </div>
                  {isAdmin && (
                    <p className="mt-0.5 text-[11px] text-zinc-500">{t.patient.user.fullName}</p>
                  )}
                </button>
              ))
            ) : (
              <p className="py-4 text-xs text-zinc-500">No support chats yet.</p>
            )}
          </div>
        </section>

        <section className="flex min-h-[420px] flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          {!activeThread ? (
            <p className="my-auto text-center text-sm text-zinc-500">
              Select a thread or start a new inquiry.
            </p>
          ) : (
            <>
              <div>
                <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
                  <div>
                    <h2 className="font-semibold">{activeThread.subject}</h2>
                    <p className="text-xs text-zinc-500">
                      {activeThread.patient.user.fullName} • {activeThread.status}
                    </p>
                  </div>
                  {isAdmin && activeThread.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={() => resolveMutation.mutate(activeThread.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1 text-xs dark:border-zinc-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                      <span>Mark Resolved</span>
                    </button>
                  )}
                </div>

                <div className="my-4 max-h-80 space-y-2.5 overflow-y-auto">
                  {activeThread.messages.map((m) => {
                    const isMine = m.sender.id === user?.id;
                    return (
                      <div
                        key={m.id}
                        className={`max-w-md rounded-xl px-3.5 py-2 text-xs ${
                          isMine
                            ? 'ml-auto bg-teal-600 text-white dark:bg-teal-500 dark:text-zinc-950'
                            : 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                        }`}
                      >
                        <p className="font-semibold opacity-80">
                          {m.sender.fullName} ({m.sender.role})
                        </p>
                        <p className="mt-0.5">{m.message}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleReply} className="flex gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Type a reply..."
                  className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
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
