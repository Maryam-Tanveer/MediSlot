import { ArrowRight, Building2 } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { getHomeRouteForRole, useAuth } from '../contexts/AuthContext';
import { ThemeToggle } from './ThemeToggle';

export function PublicHeader() {
  const { user } = useAuth();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `py-5 text-sm font-semibold tracking-[0.1px] transition-colors duration-120 ${
      isActive
        ? 'border-b-2 border-light-primary text-light-on-primary-container dark:border-dark-primary dark:text-dark-primary'
        : 'text-light-on-surface-muted hover:text-light-on-surface dark:text-dark-on-surface-muted dark:hover:text-dark-on-surface'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-light-outline bg-light-surface-card dark:border-dark-outline dark:bg-dark-surface-card">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary">
              <Building2 className="h-[18px] w-[18px]" />
            </span>
            <span className="font-headline text-2xl tracking-[-0.15px] text-light-on-surface dark:text-dark-on-surface">
              MediSlot
            </span>
          </Link>

          <nav aria-label="Primary Navigation" className="hidden items-center gap-6 md:flex">
            <NavLink to="/" end className={linkClass}>
              Home
            </NavLink>
            <NavLink to="/doctors" className={linkClass}>
              Doctors
            </NavLink>
            <NavLink to="/careers/apply" className={linkClass}>
              Join as Doctor
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          {user ? (
            <Link
              to={getHomeRouteForRole(user.role)}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary transition-opacity duration-120 hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
            >
              <span>Open Portal</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="shrink-0 whitespace-nowrap rounded-lg border border-light-outline bg-light-surface-card px-3.5 py-2 text-sm font-semibold text-light-on-surface transition-colors duration-120 hover:bg-light-surface-muted dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:hover:bg-dark-surface-muted"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="shrink-0 whitespace-nowrap rounded-lg bg-light-primary px-3.5 py-2 text-sm font-semibold text-light-on-primary transition-opacity duration-120 hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
