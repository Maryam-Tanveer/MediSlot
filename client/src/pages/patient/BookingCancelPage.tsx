import { XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicHeader } from '../../components/PublicHeader';

export function BookingCancelPage() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <PublicHeader />
      <main className="mx-auto max-w-lg px-4 py-16">
        <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-7 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <XCircle className="mx-auto h-10 w-10 text-amber-500" />
          <h1 className="text-xl font-semibold">Payment Cancelled</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Your online payment was not completed. Held slots automatically release after 10 minutes if unpaid.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              to="/doctors"
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
            >
              Browse Doctors
            </Link>
            <Link
              to="/patient/appointments"
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700"
            >
              My Appointments
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
