import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, RefreshCcw, ScrollText, Wallet } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';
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
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h1 className="text-lg font-semibold">Daily Cash vs Online Reconciliation</h1>
            </div>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>

          {recon && (
            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-zinc-50 p-4 dark:bg-zinc-950">
                <p className="text-xs text-zinc-500">Counter Cash Collected</p>
                <p className="mt-1 text-lg font-semibold">
                  {formatCurrency(recon.summary.cashCollected)}
                </p>
              </div>
              <div className="rounded-lg bg-zinc-50 p-4 dark:bg-zinc-950">
                <p className="text-xs text-zinc-500">Stripe Online Collected</p>
                <p className="mt-1 text-lg font-semibold">
                  {formatCurrency(recon.summary.onlineCollected)}
                </p>
              </div>
              <div className="rounded-lg bg-teal-50/70 p-4 dark:bg-teal-950/30">
                <p className="text-xs text-teal-700 dark:text-teal-300">Total Collected</p>
                <p className="mt-1 text-lg font-semibold text-teal-800 dark:text-teal-200">
                  {formatCurrency(recon.summary.totalCollected)}
                </p>
              </div>
              <div className="rounded-lg bg-zinc-50 p-4 dark:bg-zinc-950">
                <p className="text-xs text-zinc-500">Pending Unpaid / Refunded</p>
                <p className="mt-1 text-sm font-medium">
                  {formatCurrency(recon.summary.unpaidPending)} unpaid •{' '}
                  {formatCurrency(recon.summary.refundedTotal)} refunded
                </p>
              </div>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <RefreshCcw className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2 className="font-semibold">Cancellation Refund Requests</h2>
          </div>
          <div className="mt-3 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {refunds?.length ? (
              refunds.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <span className="font-mono text-xs text-zinc-500">
                      {r.appointment.bookingCode}
                    </span>{' '}
                    — <strong>{r.appointment.patient.user.fullName}</strong> (
                    {formatCurrency(r.amount)})
                    {r.refundReason && (
                      <p className="text-xs text-zinc-500">{r.refundReason}</p>
                    )}
                  </div>
                  {r.status === 'REFUND_PENDING' ? (
                    <button
                      type="button"
                      disabled={processRefundMutation.isPending}
                      onClick={() => processRefundMutation.mutate(r.id)}
                      className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
                    >
                      Approve &amp; Refund via Stripe
                    </button>
                  ) : (
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                      {r.status}
                    </span>
                  )}
                </div>
              ))
            ) : (
              <p className="py-4 text-xs text-zinc-500">No pending or processed refunds.</p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h2 className="font-semibold">Doctor Monthly Fee-Split Payouts</h2>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
              />
              <button
                type="button"
                onClick={() => generatePayoutsMutation.mutate()}
                className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
              >
                Calculate Payouts
              </button>
            </div>
          </div>

          <div className="mt-4 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {payouts?.length ? (
              payouts.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium">
                      {p.doctor.fullName} ({p.doctor.department.name})
                    </p>
                    <p className="text-xs text-zinc-500">
                      {p.totalAppointments} paid visits • Gross {formatCurrency(p.grossAmount)} •{' '}
                      Doctor ({p.doctorSharePercent}%):{' '}
                      <strong>{formatCurrency(p.doctorAmount)}</strong> | Hospital:{' '}
                      {formatCurrency(p.hospitalAmount)}
                    </p>
                  </div>
                  {p.status === 'PENDING' ? (
                    <button
                      type="button"
                      onClick={() => settlePayoutMutation.mutate(p.id)}
                      className="rounded-lg border border-teal-600 px-3 py-1 text-xs font-medium text-teal-700 dark:text-teal-300"
                    >
                      Mark Settled
                    </button>
                  ) : (
                    <span className="rounded bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                      SETTLED
                    </span>
                  )}
                </div>
              ))
            ) : (
              <p className="py-4 text-xs text-zinc-500">
                Click &ldquo;Calculate Payouts&rdquo; to compute monthly shares.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <ScrollText className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2 className="font-semibold">Security &amp; Operations Audit Log</h2>
          </div>
          <div className="mt-3 divide-y divide-zinc-100 text-xs dark:divide-zinc-800">
            {auditLogs?.length ? (
              auditLogs.slice(0, 15).map((log) => (
                <div key={log.id} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-semibold">{log.action}</span> on{' '}
                    <span className="text-zinc-500">{log.entityType}</span> by{' '}
                    <span>{log.actor.fullName}</span>
                  </div>
                  <span className="text-zinc-400">{new Date(log.createdAt).toLocaleString()}</span>
                </div>
              ))
            ) : (
              <p className="py-4 text-zinc-500">No audit entries yet.</p>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
