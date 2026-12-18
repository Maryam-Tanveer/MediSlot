import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CheckCircle2, RefreshCcw, ScrollText, Wallet } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency, getLocalMonthStr, getLocalTodayStr } from '../../lib/globalPrefixes';
import { adminNavItems } from '../../lib/navigation';

interface ReconciliationResponse {
  date: string;
  summary: {
    cashCollected: number;
    onlineCollected: number;
    totalCollected: number;
    unpaidPending: number;
    refundedTotal: number;
  };
  payments: Array<{
    id: string;
    amount: number;
    method: string;
    status: string;
    appointment: {
      bookingCode: string;
      doctor: { fullName: string } | null;
      healthPackage: { name: string } | null;
    };
    collectedByAdmin: { fullName: string } | null;
  }>;
}

interface RefundItem {
  id: string;
  amount: number;
  status: string;
  refundReason: string | null;
  appointment: {
    bookingCode: string;
    patient: { user: { fullName: string; email: string } };
    doctor: { fullName: string } | null;
  };
}

interface PayoutItem {
  id: string;
  month: string;
  totalAppointments: number;
  grossAmount: number;
  doctorSharePercent: number;
  doctorAmount: number;
  hospitalAmount: number;
  status: string;
  doctor: { fullName: string; roomNumber: string; department: { name: string } };
}

interface AuditItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  actor: { fullName: string; role: string };
}

export function AdminFinancePage() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(() => getLocalTodayStr());
  const [month, setMonth] = useState(() => getLocalMonthStr());
  const [auditSearch, setAuditSearch] = useState('');
  const [auditLimit, setAuditLimit] = useState(15);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: recon } = useQuery({
    queryKey: ['admin-reconciliation', date],
    queryFn: async () =>
      (await api.get<ReconciliationResponse>('/admin/finance/reconciliation', { params: { date } }))
        .data,
  });

  const { data: refunds } = useQuery({
    queryKey: ['admin-refunds'],
    queryFn: async () => (await api.get<{ refunds: RefundItem[] }>('/admin/refunds')).data.refunds,
  });

  const { data: payouts } = useQuery({
    queryKey: ['admin-payouts', month],
    queryFn: async () =>
      (await api.get<{ payouts: PayoutItem[] }>('/admin/finance/payouts', { params: { month } }))
        .data.payouts,
  });

  const { data: auditLogs } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: async () =>
      (await api.get<{ logs: AuditItem[] }>('/admin/finance/audit-logs')).data.logs,
  });

  const processRefundMutation = useMutation({
    mutationFn: async (paymentId: string) => api.post(`/admin/payments/${paymentId}/refund`),
    onSuccess: async () => {
      setError(null);
      setNotice('Refund processed cleanly.');
      await queryClient.invalidateQueries({ queryKey: ['admin-refunds'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-reconciliation', date] });
      await queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const generatePayoutsMutation = useMutation({
    mutationFn: async () => api.post('/admin/finance/payouts/generate', { month }),
    onSuccess: async () => {
      setError(null);
      setNotice(`Doctor payouts calculated for ${month}.`);
      await queryClient.invalidateQueries({ queryKey: ['admin-payouts', month] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const settlePayoutMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/admin/finance/payouts/${id}/settle`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-payouts', month] });
      await queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
  });

  return (
    <AppShell title="Finance, Payouts & Audit" navItems={adminNavItems}>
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
                <Banknote className="h-4 w-4" />
              </div>
              <h1 className="font-headline text-lg font-normal text-light-on-surface dark:text-dark-on-surface">
                Daily Cash vs Online Reconciliation
              </h1>
            </div>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-light-outline bg-light-surface px-3 py-1.5 font-mono text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
            />
          </div>

          {recon && (
            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-light-outline bg-light-surface p-4 dark:border-dark-outline dark:bg-dark-surface">
                <p className="text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Counter Cash Collected
                </p>
                <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-light-on-surface dark:text-dark-on-surface">
                  {formatCurrency(recon.summary.cashCollected)}
                </p>
              </div>
              <div className="rounded-xl border border-light-outline bg-light-surface p-4 dark:border-dark-outline dark:bg-dark-surface">
                <p className="text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Stripe Online Collected
                </p>
                <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-light-on-surface dark:text-dark-on-surface">
                  {formatCurrency(recon.summary.onlineCollected)}
                </p>
              </div>
              <div className="rounded-xl border border-light-primary/30 bg-light-primary-container p-4 dark:border-dark-primary/30 dark:bg-dark-primary-container">
                <p className="text-xs font-semibold text-light-on-primary-container dark:text-dark-on-primary-container">
                  Total Collected
                </p>
                <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-light-primary dark:text-dark-primary">
                  {formatCurrency(recon.summary.totalCollected)}
                </p>
              </div>
              <div className="rounded-xl border border-light-outline bg-light-surface p-4 dark:border-dark-outline dark:bg-dark-surface">
                <p className="text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Pending Unpaid / Refunded
                </p>
                <p className="mt-1.5 font-mono text-sm font-medium tabular-nums text-light-on-surface dark:text-dark-on-surface">
                  {formatCurrency(recon.summary.unpaidPending)} unpaid •{' '}
                  {formatCurrency(recon.summary.refundedTotal)} refunded
                </p>
              </div>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center gap-2.5 border-b border-light-outline pb-4 dark:border-dark-outline">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-amber-container text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container">
              <RefreshCcw className="h-4 w-4" />
            </div>
            <h2 className="font-headline text-lg font-normal text-light-on-surface dark:text-dark-on-surface">
              Cancellation Refund Requests
            </h2>
          </div>
          <div className="mt-3 divide-y divide-light-outline text-sm dark:divide-dark-outline">
            {refunds?.length ? (
              refunds.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                  <div>
                    <span className="font-mono text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {r.appointment.bookingCode}
                    </span>{' '}
                    —{' '}
                    <strong className="text-light-on-surface dark:text-dark-on-surface">
                      {r.appointment.patient.user.fullName}
                    </strong>{' '}
                    <span className="font-mono text-xs font-semibold text-light-primary dark:text-dark-primary">
                      ({formatCurrency(r.amount)})
                    </span>
                    {r.refundReason && (
                      <p className="mt-0.5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {r.refundReason}
                      </p>
                    )}
                  </div>
                  {r.status === 'REFUND_PENDING' ? (
                    <button
                      type="button"
                      disabled={processRefundMutation.isPending}
                      onClick={() => processRefundMutation.mutate(r.id)}
                      className="rounded-lg bg-light-primary px-3.5 py-2 text-xs font-semibold text-light-on-primary transition-colors hover:opacity-90 disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
                    >
                      Approve &amp; Refund via Stripe
                    </button>
                  ) : (
                    <span className="rounded bg-light-emerald-container px-2.5 py-0.5 font-mono text-xs font-medium text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                      {r.status}
                    </span>
                  )}
                </div>
              ))
            ) : (
              <p className="py-5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No pending or processed refunds.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline pb-4 dark:border-dark-outline">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                <Wallet className="h-4 w-4" />
              </div>
              <h2 className="font-headline text-lg font-normal text-light-on-surface dark:text-dark-on-surface">
                Doctor Monthly Fee-Split Payouts
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-1.5 font-mono text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
              />
              <button
                type="button"
                onClick={() => generatePayoutsMutation.mutate()}
                className="rounded-lg bg-light-primary px-4 py-1.5 text-xs font-semibold text-light-on-primary transition-colors hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
              >
                Calculate Payouts
              </button>
            </div>
          </div>

          <div className="mt-4 divide-y divide-light-outline text-sm dark:divide-dark-outline">
            {payouts?.length ? (
              payouts.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                  <div>
                    <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {p.doctor.fullName}{' '}
                      <span className="font-normal text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        ({p.doctor.department.name})
                      </span>
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {p.totalAppointments} paid visits • Gross {formatCurrency(p.grossAmount)} •{' '}
                      Doctor ({p.doctorSharePercent}%):{' '}
                      <strong className="text-light-on-surface dark:text-dark-on-surface">
                        {formatCurrency(p.doctorAmount)}
                      </strong>{' '}
                      | Hospital: {formatCurrency(p.hospitalAmount)}
                    </p>
                  </div>
                  {p.status === 'PENDING' ? (
                    <button
                      type="button"
                      onClick={() => settlePayoutMutation.mutate(p.id)}
                      className="rounded-lg border border-light-primary bg-light-primary-container px-3.5 py-1.5 text-xs font-semibold text-light-on-primary-container hover:opacity-90 dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container"
                    >
                      Mark Settled
                    </button>
                  ) : (
                    <span className="rounded bg-light-emerald-container px-2.5 py-1 font-mono text-xs font-medium text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                      SETTLED
                    </span>
                  )}
                </div>
              ))
            ) : (
              <p className="py-5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Click &ldquo;Calculate Payouts&rdquo; to compute monthly shares.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline pb-4 dark:border-dark-outline">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-surface-muted text-light-on-surface dark:bg-dark-surface-muted dark:text-dark-on-surface">
                <ScrollText className="h-4 w-4" />
              </div>
              <h2 className="font-headline text-lg font-normal text-light-on-surface dark:text-dark-on-surface">
                Security &amp; Operations Audit Log
              </h2>
            </div>
            <input
              value={auditSearch}
              onChange={(e) => {
                setAuditSearch(e.target.value);
                setAuditLimit(15);
              }}
              placeholder="Search action / actor..."
              className="rounded-lg border border-light-outline bg-light-surface px-3 py-1.5 text-xs outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
            />
          </div>
          {(() => {
            const q = auditSearch.trim().toLowerCase();
            const filteredLogs = (auditLogs || []).filter(
              (log) =>
                !q ||
                log.action.toLowerCase().includes(q) ||
                log.entityType.toLowerCase().includes(q) ||
                log.actor.fullName.toLowerCase().includes(q)
            );
            return (
              <>
                <div className="mt-3 divide-y divide-light-outline text-xs dark:divide-dark-outline">
                  {filteredLogs.length ? (
                    filteredLogs.slice(0, auditLimit).map((log) => (
                      <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <div>
                          <span className="font-mono font-semibold text-light-primary dark:text-dark-primary">
                            {log.action}
                          </span>{' '}
                          on{' '}
                          <span className="font-mono text-light-on-surface-muted dark:text-dark-on-surface-muted">
                            {log.entityType}
                          </span>{' '}
                          by{' '}
                          <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                            {log.actor.fullName}
                          </span>
                        </div>
                        <span className="font-mono text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="py-5 text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      No matching audit entries.
                    </p>
                  )}
                </div>
                {filteredLogs.length > auditLimit && (
                  <div className="mt-3 text-center">
                    <button
                      type="button"
                      onClick={() => setAuditLimit((prev) => prev + 25)}
                      className="rounded-lg border border-light-outline px-4 py-1.5 text-xs font-semibold hover:bg-light-surface-muted dark:border-dark-outline dark:hover:bg-dark-surface-muted"
                    >
                      Show More ({filteredLogs.length - auditLimit} remaining)
                    </button>
                  </div>
                )}
              </>
            );
          })()}
        </section>
      </div>
    </AppShell>
  );
}
