import { CalendarCheck2, FileText, MessageSquare, Stethoscope, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { patientNavItems } from '../../lib/navigation';

export function PatientDashboardPage() {
  const { user } = useAuth();

  const cards = [
    {
      to: '/doctors',
      title: 'Find & Book a Doctor',
      desc: 'Browse verified specialists and pick an available start time.',
      icon: <Stethoscope className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
    },
    {
      to: '/patient/appointments',
      title: 'My Appointments & QR Slip',
      desc: 'View live OPD queue ahead count, print QR slips, reschedule, or cancel.',
      icon: <CalendarCheck2 className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
    },
    {
      to: '/patient/care',
      title: 'Prescriptions & Medicine Tracker',
      desc: 'Download Prescription & Medical Certificate PDFs and track daily doses.',
      icon: <FileText className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
    },
    {
      to: '/patient/profile',
      title: 'Medical Profile & Family',
      desc: 'Manage allergies, chronic conditions, dependents, and private old reports.',
      icon: <UserRound className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
    },
    {
      to: '/patient/helpdesk',
      title: 'Hospital Helpdesk Chat',
      desc: 'Message hospital reception about timings, visits, or refunds.',
      icon: <MessageSquare className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
    },
  ];

  return (
    <AppShell title="Patient Portal" navItems={patientNavItems}>
      <div className="space-y-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-xl font-semibold">Welcome back, {user?.fullName}</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Book in-person OPD consultations, view live queue updates, and keep prescriptions and family medical records organized.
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
