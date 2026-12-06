import { useQuery } from '@tanstack/react-query';
import { Wallet } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { api } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';
import { doctorNavItems } from '../../lib/navigation';

interface EarningsResponse {
  doctor: { consultationFee: number; feeSplitPercent: number; roomNumber: string } | null;
  paidCompletedCount: number;
  payouts: Array<{
    id: string;
    month: string;
    totalAppointments: number;
    grossAmount: number;
    doctorSharePercent: number;
    doctorAmount: number;
    hospitalAmount: number;
    status: string;
  }>;
}

export function DoctorEarningsPage() {
  const { data } = useQuery({
    queryKey: ['doctor-earnings'],
    queryFn: async () => (await api.get<EarningsResponse>('/doctor/earnings')).data,
  });

  return (
    <AppShell title="Earnings & Payouts" navItems={doctorNavItems}>
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-light-outline bg-light-surface-card p-5 dark:border-dark-outline dark:bg-dark-surface-card">
            <p className="text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Consultation Fee
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {data?.doctor ? formatCurrency(data.doctor.consultationFee) : '-'}
            </p>
          </div>
          <div className="rounded-xl border border-light-outline bg-light-surface-card p-5 dark:border-dark-outline dark:bg-dark-surface-card">
            <p className="text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Your Fee Split Share
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-light-primary dark:text-dark-primary">
              {data?.doctor ? `${data.doctor.feeSplitPercent}%` : '-'}
            </p>
          </div>
          <div className="rounded-xl border border-light-outline bg-light-surface-card p-5 dark:border-dark-outline dark:bg-dark-surface-card">
            <p className="text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Completed Paid Visits
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {data?.paidCompletedCount ?? 0}
            </p>
          </div>
        </div>

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center gap-2.5 border-b border-light-outline pb-4 dark:border-dark-outline">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
              <Wallet className="h-4 w-4" />
            </div>
            <h1 className="font-headline text-lg font-normal text-light-on-surface dark:text-dark-on-surface">
              Monthly Payout Statements
            </h1>
          </div>
          <div className="mt-4 divide-y divide-light-outline text-sm dark:divide-dark-outline">
            {data?.payouts?.length ? (
              data.payouts.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                  <div>
                    <span className="font-mono font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {p.month}
                    </span>
                    <span className="ml-2.5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      ({p.totalAppointments} visits • Gross {formatCurrency(p.grossAmount)})
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-semibold tabular-nums text-light-primary dark:text-dark-primary">
                      Your Share: {formatCurrency(p.doctorAmount)}
                    </span>
                    <span
                      className={`rounded px-2.5 py-0.5 font-mono text-xs font-medium ${
                        p.status === 'PAID'
                          ? 'bg-light-emerald-container text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container'
                          : 'bg-light-amber-container text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-6 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No monthly payout statements generated yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
