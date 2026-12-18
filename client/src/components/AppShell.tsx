import { Building2, KeyRound, Loader2, LogOut, X } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api, getApiErrorMessage, tokenStorage } from '../lib/api';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from './ThemeToggle';

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

interface AppShellProps {
  title: string;
  navItems: NavItem[];
  children: ReactNode;
}

export function AppShell({ title, navItems, children }: AppShellProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [pwOpen, setPwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwNotice, setPwNotice] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwNotice(null);
    setPwSaving(true);
    try {
      const { data } = await api.post<{ ok: boolean; accessToken?: string; refreshToken?: string }>(
        '/auth/change-password',
        { currentPassword, newPassword }
      );
      if (data.accessToken && data.refreshToken) {
        tokenStorage.setTokens(data.accessToken, data.refreshToken);
      }
      setPwNotice('Password updated cleanly. Other active sessions were signed out.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwError(getApiErrorMessage(err, 'Could not update password'));
    } finally {
      setPwSaving(false);
    }
  };

  const roleBadgeStyle =
    user?.role === 'ADMIN'
      ? 'bg-light-amber-container text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container'
      : user?.role === 'DOCTOR'
        ? 'bg-light-emerald-container text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container'
        : 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container';

  const roleLabel =
    user?.role === 'ADMIN'
      ? 'Admin Portal'
      : user?.role === 'DOCTOR'
        ? 'Doctor Portal'
        : 'Patient Portal';

  return (
    <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-light-outline bg-light-surface-card px-4 sm:px-6 dark:border-dark-outline dark:bg-dark-surface-card">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary">
              <Building2 className="h-[18px] w-[18px]" />
            </span>
            <span className="font-headline text-2xl tracking-[-0.15px]">MediSlot</span>
          </Link>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${roleBadgeStyle}`}>
            {roleLabel}
          </span>
          <span className="hidden text-xs text-light-on-surface-muted lg:inline dark:text-dark-on-surface-muted">
            • {title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {user && (
            <span className="hidden text-sm font-semibold sm:inline">{user.fullName}</span>
          )}
          <NotificationBell />
          <ThemeToggle />
          <button
            type="button"
            title="Change Password"
            onClick={() => {
              setPwError(null);
              setPwNotice(null);
              setPwOpen(true);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-light-outline bg-light-surface-card px-3 text-xs font-semibold text-light-on-surface transition-colors duration-120 hover:bg-light-surface-muted dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:hover:bg-dark-surface-muted"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Password</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-light-outline bg-light-surface-card px-3 text-xs font-semibold text-light-on-surface transition-colors duration-120 hover:bg-light-surface-muted dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:hover:bg-dark-surface-muted"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        {/* Persistent Desktop Sidebar + Mobile Horizontal Strip */}
        <aside className="flex shrink-0 gap-1 overflow-x-auto border-b border-light-outline bg-light-surface-card p-3 md:w-60 md:flex-col md:border-r md:border-b-0 md:p-4 dark:border-dark-outline dark:bg-dark-surface-card">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors duration-120 ${
                  isActive
                    ? 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                    : 'text-light-on-surface-muted hover:bg-light-surface-muted hover:text-light-on-surface dark:text-dark-on-surface-muted dark:hover:bg-dark-surface-muted dark:hover:text-dark-on-surface'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </aside>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      {pwOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => void handleChangePassword(e)}
            className="w-full max-w-sm space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-6 shadow-xl dark:border-dark-outline dark:bg-dark-surface-card"
          >
            <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-light-primary dark:text-dark-primary" />
                <h2 className="font-headline text-base font-normal">Change Password</h2>
              </div>
              <button
                type="button"
                onClick={() => setPwOpen(false)}
                className="rounded p-1 hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pwNotice && (
              <div className="rounded-lg bg-light-emerald-container px-3 py-2 text-xs font-medium text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                {pwNotice}
              </div>
            )}
            {pwError && (
              <div className="rounded-lg bg-light-rose-container px-3 py-2 text-xs font-medium text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
                {pwError}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">New Password (8+ chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPwOpen(false)}
                className="rounded-lg border border-light-outline px-4 py-2 text-xs font-semibold dark:border-dark-outline"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={pwSaving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
              >
                {pwSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Update Password</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
