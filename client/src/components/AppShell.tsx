import { Building2, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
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

  const handleLogout = () => {
    logout();
    navigate('/login');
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

        <div className="flex items-center gap-2.5">
          {user && (
            <span className="hidden text-sm font-semibold sm:inline">{user.fullName}</span>
          )}
          <NotificationBell />
          <ThemeToggle />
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
    </div>
  );
}
