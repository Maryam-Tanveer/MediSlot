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
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs text-zinc-500">Consultation Fee</p>
            <p className="mt-1 text-xl font-semibold">
              {data?.doctor ? formatCurrency(data.doctor.consultationFee) : '-'}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs text-zinc-500">Your Fee Split Share</p>
            <p className="mt-1 text-xl font-semibold">
              {data?.doctor ? `${data.doctor.feeSplitPercent}%` : '-'}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs text-zinc-500">Completed Paid Visits</p>
            <p className="mt-1 text-xl font-semibold">{data?.paidCompletedCount ?? 0}</p>
          </div>
        </div>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h1 className="font-semibold">Monthly Payout Statements</h1>
          </div>
          <div className="mt-4 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {data?.payouts?.length ? (
              data.payouts.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <span className="font-semibold">{p.month}</span>
                    <span className="ml-2 text-xs text-zinc-500">
                      ({p.totalAppointments} visits • Gross {formatCurrency(p.grossAmount)})
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-teal-600 dark:text-teal-400">
                      Your Share: {formatCurrency(p.doctorAmount)}
                    </span>
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                      {p.status}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-4 text-xs text-zinc-500">
                No monthly payout statements generated yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
