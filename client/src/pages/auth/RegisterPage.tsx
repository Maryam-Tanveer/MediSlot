import { Building2, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PhoneInput } from '../../components/PhoneInput';
import { ThemeToggle } from '../../components/ThemeToggle';
import { getHomeRouteForRole, useAuth } from '../../contexts/AuthContext';
import { getApiErrorMessage } from '../../lib/api';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+92 ');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const user = await register({ fullName, email, phone, password });
      navigate(getHomeRouteForRole(user.role), { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-light-surface px-4 py-8 text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <div className="flex w-full max-w-md flex-col gap-6">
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
              to="/login"
              className="rounded-md py-2 text-light-on-surface-muted hover:text-light-on-surface dark:text-dark-on-surface-muted dark:hover:text-dark-on-surface"
            >
              Sign In
            </Link>
            <span className="rounded-md bg-light-surface-card py-2 text-light-on-surface dark:bg-dark-surface-card dark:text-dark-on-surface">
              Register
            </span>
          </div>

          <h1 className="mt-5 font-headline text-2xl">Create Patient Account</h1>
          <p className="mt-1 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Book in-person OPD appointments and manage family records.
          </p>

          {error && (
            <div className="mt-4 rounded-lg bg-light-rose-container px-3.5 py-2.5 text-xs font-medium text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            <div>
              <label htmlFor="fullName" className="mb-1.5 block text-xs font-semibold">
                Full name
              </label>
              <input
                id="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ayesha Khan"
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
                placeholder="ayesha@example.com"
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
              <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
