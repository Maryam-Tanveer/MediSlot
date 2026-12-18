import {
  ArrowRight,
  Building2,
  KeyRound,
  Loader2,
  ShieldCheck,
  Stethoscope,
  UserRound,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ThemeToggle } from '../../components/ThemeToggle';
import { getHomeRouteForRole, useAuth, type UserRole } from '../../contexts/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';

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

  // Forgot / Reset Password modal state
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState<'REQUEST' | 'CONFIRM'>('REQUEST');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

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

  const handleRequestReset = async (e: FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetNotice(null);
    setResetLoading(true);
    try {
      const { data } = await api.post<{ ok: boolean; message: string; devResetCode?: string }>(
        '/auth/forgot-password',
        { email: resetEmail }
      );
      setResetNotice(
        data.devResetCode
          ? `${data.message} (Dev Reset Code: ${data.devResetCode})`
          : data.message
      );
      setResetStep('CONFIRM');
    } catch (err) {
      setResetError(getApiErrorMessage(err, 'Could not send reset code'));
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmReset = async (e: FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetNotice(null);
    setResetLoading(true);
    try {
      const { data } = await api.post<{ ok: boolean; message: string }>(
        '/auth/reset-password',
        {
          email: resetEmail,
          code: resetCode,
          newPassword: resetNewPassword,
        }
      );
      setResetNotice(data.message);
      setEmail(resetEmail);
      setPassword('');
      setResetCode('');
      setResetNewPassword('');
      setTimeout(() => setResetOpen(false), 1200);
    } catch (err) {
      setResetError(getApiErrorMessage(err, 'Could not reset password'));
    } finally {
      setResetLoading(false);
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
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="block text-xs font-semibold">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetStep('REQUEST');
                    setResetError(null);
                    setResetNotice(null);
                    setResetOpen(true);
                  }}
                  className="text-xs font-semibold text-light-primary hover:underline dark:text-dark-primary"
                >
                  Forgot password?
                </button>
              </div>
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

      {/* Forgot / Reset Password Modal */}
      {resetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-6 shadow-xl dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-light-primary dark:text-dark-primary" />
                <h2 className="font-headline text-base font-normal">Reset Password</h2>
              </div>
              <button
                type="button"
                onClick={() => setResetOpen(false)}
                className="rounded p-1 hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {resetNotice && (
              <div className="rounded-lg bg-light-emerald-container px-3 py-2 text-xs font-medium text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                {resetNotice}
              </div>
            )}
            {resetError && (
              <div className="rounded-lg bg-light-rose-container px-3 py-2 text-xs font-medium text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
                {resetError}
              </div>
            )}

            {resetStep === 'REQUEST' ? (
              <form onSubmit={(e) => void handleRequestReset(e)} className="space-y-3">
                <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Enter your MediSlot account email. We&apos;ll send a 6-digit reset code valid for 15 minutes.
                </p>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
                />
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setResetStep('CONFIRM')}
                    className="text-xs font-medium text-light-primary hover:underline dark:text-dark-primary"
                  >
                    Already have a code?
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
                  >
                    {resetLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Send Reset Code</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={(e) => void handleConfirmReset(e)} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Email</label>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">6-Digit Reset Code</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="123456"
                    className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-sm tracking-widest outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">New Password (8+ chars)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setResetStep('REQUEST')}
                    className="text-xs font-medium text-light-on-surface-muted hover:underline dark:text-dark-on-surface-muted"
                  >
                    Resend code
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
                  >
                    {resetLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Reset Password</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
