import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { PhoneInput } from '../../components/PhoneInput';
import { ThemeToggle } from '../../components/ThemeToggle';
import { getHomeRouteForRole, useAuth } from '../../contexts/AuthContext';
import { getApiErrorMessage } from '../../lib/api';

type SignupMode = 'PATIENT' | 'DOCTOR_APPLICANT' | 'ADMIN_INFO';

function parseRoleParam(raw: string | null): SignupMode {
  const lower = (raw || '').toLowerCase();
  if (lower === 'doctor') return 'DOCTOR_APPLICANT';
  if (lower === 'admin') return 'ADMIN_INFO';
  return 'PATIENT';
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mode, setMode] = useState<SignupMode>(() =>
    parseRoleParam(searchParams.get('role'))
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+92 ');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    if (mode === 'DOCTOR_APPLICANT' && user.role === 'PATIENT') {
      return <Navigate to="/careers/apply" replace />;
    }
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }

  const handleSelectMode = (next: SignupMode) => {
    setMode(next);
    setError(null);
    const param =
      next === 'DOCTOR_APPLICANT' ? 'doctor' : next === 'ADMIN_INFO' ? 'admin' : 'patient';
    setSearchParams({ role: param }, { replace: true });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'ADMIN_INFO') return;
    setError(null);
    setSubmitting(true);

    try {
      const created = await register({ fullName, email, phone, password });
      if (mode === 'DOCTOR_APPLICANT') {
        navigate('/careers/apply', { replace: true });
      } else {
        navigate(getHomeRouteForRole(created.role), { replace: true });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Registration failed'));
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
          <div className="grid grid-cols-2 rounded-lg bg-light-surface-muted p-1 text-center text-sm font-semibold dark:bg-dark-surface-muted">
            <Link
              to={mode === 'DOCTOR_APPLICANT' ? '/login?portal=doctor' : '/login'}
              className="rounded-md py-2 text-light-on-surface-muted hover:text-light-on-surface dark:text-dark-on-surface-muted dark:hover:text-dark-on-surface"
            >
              Sign In
            </Link>
            <span className="rounded-md bg-light-surface-card py-2 text-light-on-surface dark:bg-dark-surface-card dark:text-dark-on-surface">
              Register
            </span>
          </div>

          {/* Account Type Selector matching Schema & Architecture */}
          <div className="mt-5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Who are you registering as?
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleSelectMode('PATIENT')}
                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-semibold transition-colors ${
                  mode === 'PATIENT'
                    ? 'border-light-primary bg-light-primary-container text-light-on-primary-container dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                    : 'border-light-outline bg-light-surface text-light-on-surface-muted hover:text-light-on-surface dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface-muted'
                }`}
              >
                <UserRound className="h-4 w-4" />
                <span>Patient</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectMode('DOCTOR_APPLICANT')}
                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-semibold transition-colors ${
                  mode === 'DOCTOR_APPLICANT'
                    ? 'border-light-primary bg-light-primary-container text-light-on-primary-container dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                    : 'border-light-outline bg-light-surface text-light-on-surface-muted hover:text-light-on-surface dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface-muted'
                }`}
              >
                <Stethoscope className="h-4 w-4" />
                <span>Doctor</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectMode('ADMIN_INFO')}
                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-semibold transition-colors ${
                  mode === 'ADMIN_INFO'
                    ? 'border-light-amber bg-light-amber-container text-light-on-amber-container dark:border-dark-amber dark:bg-dark-amber-container dark:text-dark-on-amber-container'
                    : 'border-light-outline bg-light-surface text-light-on-surface-muted hover:text-light-on-surface dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface-muted'
                }`}
              >
                <ShieldAlert className="h-4 w-4" />
                <span>Admin</span>
              </button>
            </div>
          </div>

          {mode === 'ADMIN_INFO' ? (
            <div className="mt-6 space-y-4 rounded-xl border border-light-amber/40 bg-light-amber-container/60 p-5 text-xs text-light-on-amber-container dark:border-dark-amber/40 dark:bg-dark-amber-container/40 dark:text-dark-on-amber-container">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>Admin Accounts Are Provisioned Internally</span>
              </div>
              <p className="leading-relaxed">
                For hospital security and RBAC compliance, Hospital Admin accounts cannot be created from the public signup form. Administrators sign in using provisioned hospital credentials.
              </p>
              <Link
                to="/login?portal=admin"
                className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
              >
                <span>Go to Admin Sign In</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-5">
                <h1 className="font-headline text-2xl">
                  {mode === 'DOCTOR_APPLICANT'
                    ? 'Doctor Onboarding — Step 1'
                    : 'Create Patient Account'}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  {mode === 'DOCTOR_APPLICANT'
                    ? 'Create your base MediSlot account first, then complete your 4-step PMDC credential verification on the Careers page.'
                    : 'Book in-person OPD appointments, manage family dependents, and access digital prescriptions.'}
                </p>
              </div>

              {mode === 'DOCTOR_APPLICANT' && (
                <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-light-emerald/30 bg-light-emerald-container px-3.5 py-2.5 text-xs text-light-on-emerald-container dark:border-dark-emerald/30 dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong>Verification Flow:</strong> Account Creation → 4-Step Medical Credentials &amp; CNIC Upload → Hospital Admin Approval unlocks Doctor Portal.
                  </span>
                </div>
              )}

              {error && (
                <div className="mt-4 rounded-lg bg-light-rose-container px-3.5 py-2.5 text-xs font-medium text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
                  {error}
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="fullName" className="mb-1.5 block text-xs font-semibold">
                    {mode === 'DOCTOR_APPLICANT' ? 'Full name (with Dr. title)' : 'Full name'}
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={mode === 'DOCTOR_APPLICANT' ? 'Dr. Ayesha Khan' : 'Ayesha Khan'}
                    className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2.5 text-sm outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus:border-dark-primary dark:focus:ring-dark-primary"
                  />
                </div>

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
                    placeholder={
                      mode === 'DOCTOR_APPLICANT' ? 'dr.ayesha@example.com' : 'ayesha@example.com'
                    }
                    className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2.5 text-sm outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus:border-dark-primary dark:focus:ring-dark-primary"
                  />
                </div>

                <PhoneInput
                  id="phone"
                  label="Phone number"
                  value={phone}
                  onChange={setPhone}
                  required
                />

                <div>
                  <label htmlFor="password" className="mb-1.5 block text-xs font-semibold">
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2.5 text-sm outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus:border-dark-primary dark:focus:ring-dark-primary"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-light-primary px-4 py-2.5 text-sm font-semibold text-light-on-primary transition-opacity duration-120 hover:opacity-90 disabled:opacity-60 dark:bg-dark-primary dark:text-dark-on-primary"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {submitting
                      ? 'Creating account...'
                      : mode === 'DOCTOR_APPLICANT'
                        ? 'Create Account & Continue to Application'
                        : 'Create Patient Account'}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
