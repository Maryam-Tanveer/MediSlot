import { XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicHeader } from '../../components/PublicHeader';

export function BookingCancelPage() {
  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <PublicHeader />
      <main className="mx-auto max-w-lg px-4 py-16">
        <div className="space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-7 text-center dark:border-dark-outline dark:bg-dark-surface-card">
          <XCircle className="mx-auto h-10 w-10 text-amber" />
          <h1 className="font-headline text-2xl">Payment Cancelled</h1>
          <p className="text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Your online payment was not completed. Held slots automatically release after 10 minutes if unpaid.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              to="/doctors"
              className="rounded-lg bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary"
            >
              Browse Doctors
            </Link>
            <Link
              to="/patient/appointments"
              className="rounded-lg border border-light-outline px-4 py-2 text-sm font-semibold dark:border-dark-outline"
            >
              My Appointments
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
