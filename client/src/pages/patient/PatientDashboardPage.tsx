import { FileText, LayoutDashboard, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell, type NavItem } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';

export const patientNavItems: NavItem[] = [
  { to: '/patient', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/patient/profile', label: 'Medical Profile', icon: <UserRound className="h-4 w-4" /> },
];

export function PatientDashboardPage() {
  const { user } = useAuth();

  return (
    <AppShell title="Patient Portal" navItems={patientNavItems}>
      <div className="space-y-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-xl font-semibold">Welcome back, {user?.fullName}</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Your Patient Portal is active. Complete your medical profile, add family members, and upload prior medical reports ahead of your next hospital checkup.
          </p>
          <div className="mt-4">
            <Link
              to="/patient/profile"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-700 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
            >
              <FileText className="h-4 w-4" />
              <span>Manage Medical Profile &amp; Reports</span>
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
