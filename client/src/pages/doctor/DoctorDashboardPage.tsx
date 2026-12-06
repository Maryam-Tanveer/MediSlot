import { Calendar, LayoutDashboard } from 'lucide-react';
import { AppShell, type NavItem } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';

const doctorNavItems: NavItem[] = [
  { to: '/doctor', label: 'OPD Queue', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/doctor', label: 'Schedule (Phase 2)', icon: <Calendar className="h-4 w-4" /> },
];

export function DoctorDashboardPage() {
  const { user } = useAuth();

  return (
    <AppShell title="Doctor Portal" navItems={doctorNavItems}>
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-xl font-semibold">Doctor Portal — {user?.fullName}</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Role access verified. Phase 2 will enable onboarding, multi-shift schedules, and leave management; Phase 4 will enable the live OPD consultation queue.
        </p>
      </div>
    </AppShell>
  );
}
