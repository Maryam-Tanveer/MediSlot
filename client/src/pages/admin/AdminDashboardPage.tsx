import { Banknote, Building2, ClipboardCheck, FileCheck2, MessageSquare, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { adminNavItems } from '../../lib/navigation';

export function AdminDashboardPage() {
  const { user } = useAuth();

  const cards = [
    {
      to: '/admin/counter',
      title: 'Counter Desk & QR Check-In',
      desc: 'Scan QR slips, enter pre-checkup vitals, and collect Pay at Hospital fees.',
      icon: <ClipboardCheck className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
    },
    {
      to: '/admin/walk-in',
      title: 'Walk-In Booking',
      desc: 'Book counter patients into the real-time doctor slot pool without clashes.',
      icon: <UserPlus className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
    },
    {
      to: '/admin/applications',
      title: 'Doctor Hiring Pipeline',
      desc: 'Inspect private credentials, schedule interviews, and approve with Room & Fee Split.',
      icon: <FileCheck2 className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
    },
    {
      to: '/admin/setup',
      title: 'Hospital Setup & Leaves',
      desc: 'Manage departments, packages, announcements, doctors, and backup doctors.',
      icon: <Building2 className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
    },
    {
      to: '/admin/finance',
      title: 'Finance, Payouts & Audit',
      desc: 'Daily Cash vs Online reconciliation, Stripe refunds, doctor payouts, and audit logs.',
      icon: <Banknote className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
    },
    {
      to: '/admin/helpdesk',
      title: 'Helpdesk Chat',
      desc: 'Reply to patient support inquiries in real time.',
      icon: <MessageSquare className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
    },
  ];

  return (
    <AppShell title="Admin Portal" navItems={adminNavItems}>
      <div className="space-y-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-xl font-semibold">Admin Portal — {user?.fullName}</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Complete hospital operations, verification, counter desk, and financial control.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <Link
              key={card.to}
              to={card.to}
              className="rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-teal-500 dark:border-zinc-800 dark:bg-zinc-900"
            >
              {card.icon}
              <h2 className="mt-3 font-semibold">{card.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {card.desc}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
