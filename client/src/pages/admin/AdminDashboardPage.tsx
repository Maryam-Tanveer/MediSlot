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
      icon: <ClipboardCheck className="h-5 w-5" />,
    },
    {
      to: '/admin/walk-in',
      title: 'Walk-In Booking',
      desc: 'Book counter patients into the real-time doctor slot pool without clashes.',
      icon: <UserPlus className="h-5 w-5" />,
    },
    {
      to: '/admin/applications',
      title: 'Doctor Hiring Pipeline',
      desc: 'Inspect private credentials, schedule interviews, and approve with Room & Fee Split.',
      icon: <FileCheck2 className="h-5 w-5" />,
    },
    {
      to: '/admin/setup',
      title: 'Hospital Setup & Leaves',
      desc: 'Manage departments, packages, announcements, doctors, and backup doctors.',
      icon: <Building2 className="h-5 w-5" />,
    },
    {
      to: '/admin/finance',
      title: 'Finance, Payouts & Audit',
      desc: 'Daily Cash vs Online reconciliation, Stripe refunds, doctor payouts, and audit logs.',
      icon: <Banknote className="h-5 w-5" />,
    },
    {
      to: '/admin/helpdesk',
      title: 'Helpdesk Chat',
      desc: 'Reply to patient support inquiries in real time.',
      icon: <MessageSquare className="h-5 w-5" />,
    },
  ];

  return (
    <AppShell title="Admin Portal" navItems={adminNavItems}>
      <div className="space-y-6">
        <div className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-light-amber-container px-2.5 py-0.5 font-mono text-[11px] font-medium text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container">
              ADMIN PORTAL
            </span>
          </div>
          <h1 className="mt-2 font-headline text-2xl font-normal tracking-tight text-light-on-surface dark:text-dark-on-surface">
            Hospital Command Center — {user?.fullName}
          </h1>
          <p className="mt-1 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Complete hospital operations, doctor verification, counter desk, and financial control.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <Link
              key={card.to}
              to={card.to}
              className="group rounded-xl border border-light-outline bg-light-surface-card p-5 transition-colors hover:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:hover:border-dark-primary"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                {card.icon}
              </div>
              <h2 className="mt-4 font-headline text-base font-normal text-light-on-surface group-hover:text-light-primary dark:text-dark-on-surface dark:group-hover:text-dark-primary">
                {card.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-light-on-surface-muted dark:text-dark-on-surface-muted">
                {card.desc}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
