import { LayoutDashboard, ShieldCheck } from 'lucide-react';
import { AppShell, type NavItem } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';

const adminNavItems: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/admin', label: 'Doctor Hiring (Phase 2)', icon: <ShieldCheck className="h-4 w-4" /> },
];

export function AdminDashboardPage() {
  const { user } = useAuth();

  return (
    <AppShell title="Admin Portal" navItems={adminNavItems}>
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-xl font-semibold">Admin Portal — {user?.fullName}</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Role access verified. Phase 2 will add doctor credential verification, department management, and schedules.
        </p>
      </div>
    </AppShell>
  );
}
