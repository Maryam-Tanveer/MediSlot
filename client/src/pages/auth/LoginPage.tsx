import {
  ArrowRight,
  Building2,
  Loader2,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ThemeToggle } from '../../components/ThemeToggle';
import { getHomeRouteForRole, useAuth, type UserRole } from '../../contexts/AuthContext';
import { getApiErrorMessage } from '../../lib/api';

const PORTAL_CONFIG: Record<
  UserRole,
  {
    label: string;
    heading: string;
    subtitle: string;
    emailPlaceholder: string;
    badgeTone: string;
  }
> = {
  PATIENT: {
    label: 'Patient',
    heading: 'Patient Portal Sign In',
    subtitle:
      'Book in-person OPD appointments, view your QR slip, track live queue, and manage family medical records.',
    emailPlaceholder: 'patient@example.com',
    badgeTone:
      'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container',
  },
  DOCTOR: {
    label: 'Doctor',
    heading: 'Doctor Portal Sign In',
    subtitle:
      'Access today’s live OPD queue, pre-checkup vitals, digital prescriptions, shifts, and monthly payouts.',
    emailPlaceholder: 'doctor@medislot.local',
    badgeTone:
      'bg-light-emerald-container text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container',
  },
  ADMIN: {
    label: 'Admin',
    heading: 'Hospital Admin Sign In',
    subtitle:
      'Reception counter QR check-in, walk-in bookings, doctor credential verification, and finance audit.',
    emailPlaceholder: 'admin@medislot.local',
    badgeTone:
      'bg-light-amber-container text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container',
  },
};

function parsePortalParam(raw: string | null): UserRole {
  const upper = (raw || '').toUpperCase();
  if (upper === 'DOCTOR') return 'DOCTOR';
  if (upper === 'ADMIN') return 'ADMIN';
  return 'PATIENT';
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [portal, setPortal] = useState<UserRole>(() =>
    parsePortalParam(searchParams.get('portal'))
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }

  const activeConfig = PORTAL_CONFIG[portal];

  const handleSelectPortal = (next: UserRole) => {
    setPortal(next);
    setError(null);
    setSearchParams({ portal: next.toLowerCase() }, { replace: true });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const signedIn = await login({ email, password, expectedRole: portal });
      navigate(getHomeRouteForRole(signedIn.role), { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to sign in'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-light-surface px-4 py-8 text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <div className="flex w-full max-w-lg flex-col gap-5">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary">
              <Building2 className="h-[18px] w-[18px]" />
            </span>
            <span className="font-headline text-2xl tracking-[-0.15px]">MediSlot</span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="rounded-xl border border-light-outline bg-light-surface-card p-6 sm:p-7 dark:border-dark-outline dark:bg-dark-surface-card">
          {/* Mode Switcher: Sign In vs Register */}
          <div className="grid grid-cols-2 rounded-lg bg-light-surface-muted p-1 text-center text-sm font-semibold dark:bg-dark-surface-muted">
            <span className="rounded-md bg-light-surface-card py-2 text-light-on-surface dark:bg-dark-surface-card dark:text-dark-on-surface">
              Sign In
            </span>
            <Link
              to={portal === 'DOCTOR' ? '/register?role=doctor' : '/register'}
              className="rounded-md py-2 text-light-on-surface-muted hover:text-light-on-surface dark:text-dark-on-surface-muted dark:hover:text-dark-on-surface"
            >
              Register
            </Link>
          </div>

          {/* 3-Role Portal Selector */}
          <div className="mt-5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Select Your Portal
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleSelectPortal('PATIENT')}
                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-semibold transition-colors ${
                  portal === 'PATIENT'
                    ? 'border-light-primary bg-light-primary-container text-light-on-primary-container dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                    : 'border-light-outline bg-light-surface text-light-on-surface-muted hover:text-light-on-surface dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface-muted'
                }`}
              >
                <UserRound className="h-4 w-4" />
                <span>Patient</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectPortal('DOCTOR')}
                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-semibold transition-colors ${
                  portal === 'DOCTOR'
                    ? 'border-light-primary bg-light-primary-container text-light-on-primary-container dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                    : 'border-light-outline bg-light-surface text-light-on-surface-muted hover:text-light-on-surface dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface-muted'
                }`}
              >
                <Stethoscope className="h-4 w-4" />
                <span>Doctor</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectPortal('ADMIN')}
                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-semibold transition-colors ${
                  portal === 'ADMIN'
                    ? 'border-light-amber bg-light-amber-container text-light-on-amber-container dark:border-dark-amber dark:bg-dark-amber-container dark:text-dark-on-amber-container'
                    : 'border-light-outline bg-light-surface text-light-on-surface-muted hover:text-light-on-surface dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface-muted'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Admin</span>
              </button>
            </div>
          </div>

          <div className="mt-5">
            <span
              className={`inline-block rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${activeConfig.badgeTone}`}
            >
              {activeConfig.label} Portal
            </span>
            <h1 className="mt-2 font-headline text-2xl">{activeConfig.heading}</h1>
            <p className="mt-1 text-xs leading-relaxed text-light-on-surface-muted dark:text-dark-on-surface-muted">
              {activeConfig.subtitle}
            </p>
          </div>

          {error && (
            <div className="mt-4 rounded-lg bg-light-rose-container px-3.5 py-2.5 text-xs font-medium text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-semibold">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={activeConfig.emailPlaceholder}
                className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2.5 text-sm outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus:border-dark-primary dark:focus:ring-dark-primary"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-xs font-semibold">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2.5 text-sm outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus:border-dark-primary dark:focus:ring-dark-primary"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-light-primary px-4 py-2.5 text-sm font-semibold text-light-on-primary transition-opacity duration-120 hover:opacity-90 disabled:opacity-60 dark:bg-dark-primary dark:text-dark-on-primary"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{submitting ? 'Signing in...' : `Sign In to ${activeConfig.label} Portal`}</span>
            </button>
          </form>

          {/* Role-Specific Guidance Footer */}
          <div className="mt-5 border-t border-light-outline pt-4 text-xs text-light-on-surface-muted dark:border-dark-outline dark:text-dark-on-surface-muted">
            {portal === 'PATIENT' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>New patient at MediSlot?</span>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1 font-semibold text-light-primary hover:underline dark:text-dark-primary"
                >
                  Create Patient Account <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            )}

            {portal === 'DOCTOR' && (
              <div className="space-y-1">
                <p>
                  Only Admin-verified specialist doctors can access the Doctor Portal.
                </p>
                <Link
                  to="/register?role=doctor"
                  className="inline-flex items-center gap-1 font-semibold text-light-primary hover:underline dark:text-dark-primary"
                >
                  Joining as a Doctor? Register &amp; submit credentials <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            )}

            {portal === 'ADMIN' && (
              <p>
                Hospital Admin accounts cannot self-register publicly. Use your provisioned staff credentials (`SEED_ADMIN_EMAIL` / IT account).
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
