import { ArrowRight, CalendarCheck2, ShieldCheck, Stethoscope, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '../../components/ThemeToggle';
import { getHomeRouteForRole, useAuth } from '../../contexts/AuthContext';

export function HomePage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2 text-lg font-semibold tracking-tight text-teal-600 dark:text-teal-400"
          >
            <Stethoscope className="h-5 w-5" />
            <span>MediSlot</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            {user ? (
              <Link
                to={getHomeRouteForRole(user.role)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-teal-700 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
              >
                <span>Open Portal</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg border border-zinc-200 px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-teal-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-teal-700 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl space-y-4">
          <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-700 dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300">
            Single-Hospital OPD &amp; Care Portal
          </span>
          <h1 className="text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl dark:text-zinc-50">
            Book verified hospital appointments in seconds.
          </h1>
          <p className="text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
            Check real-time doctor start times, book for yourself or family, pay online or at the hospital counter, and keep all your prescriptions and medical reports in one place.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to={user ? getHomeRouteForRole(user.role) : '/register'}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-teal-700 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
            >
              <span>{user ? 'Go to Dashboard' : 'Create Patient Account'}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Staff &amp; Patient Sign In
            </Link>
          </div>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <UserRound className="h-6 w-6 text-teal-600 dark:text-teal-400" />
            <h2 className="mt-4 text-base font-semibold">Patient Portal</h2>
            <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
              Manage family profiles, upload medical documents securely, book start-time slots, and track daily medicines.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <CalendarCheck2 className="h-6 w-6 text-teal-600 dark:text-teal-400" />
            <h2 className="mt-4 text-base font-semibold">Doctor Portal</h2>
            <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
              Verify credentials during onboarding, run morning/evening shifts, inspect vitals, and issue digital prescriptions.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <ShieldCheck className="h-6 w-6 text-teal-600 dark:text-teal-400" />
            <h2 className="mt-4 text-base font-semibold">Admin Portal</h2>
            <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
              Verify doctor documents privately, handle QR check-ins, enter pre-visit vitals, and reconcile counter payments.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
