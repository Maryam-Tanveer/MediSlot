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
      title: 'Find a Specialist',
      desc: 'Browse verified hospital consultants and pick an exact start time.',
      icon: <Stethoscope className="h-6 w-6 text-light-on-primary-container dark:text-dark-primary" />,
    },
    {
      to: '/patient/appointments',
      title: 'My Appointments & Queue',
      desc: 'View live OPD queue position, QR slip, reschedule, or cancel.',
      icon: <CalendarCheck2 className="h-6 w-6 text-light-on-primary-container dark:text-dark-primary" />,
    },
    {
      to: '/patient/care',
      title: 'Prescriptions & Med Tracker',
      desc: 'Check off Morning/Afternoon/Night doses and print PDFs.',
      icon: <FileText className="h-6 w-6 text-light-on-primary-container dark:text-dark-primary" />,
    },
    {
      to: '/patient/profile',
      title: 'Medical Profile & Family',
      desc: 'Manage allergies, dependents, and private lab reports.',
      icon: <UserRound className="h-6 w-6 text-light-on-primary-container dark:text-dark-primary" />,
    },
    {
      to: '/patient/helpdesk',
      title: 'Hospital Helpdesk Chat',
      desc: 'Message hospital desk for billing or schedule support.',
      icon: <MessageSquare className="h-6 w-6 text-light-on-primary-container dark:text-dark-primary" />,
    },
  ];

  return (
    <AppShell title="Overview" navItems={patientNavItems}>
      <div className="space-y-8">
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-light-outline bg-light-surface-card p-6 sm:flex-row sm:items-center dark:border-dark-outline dark:bg-dark-surface-card">
          <div>
            <h1 className="font-headline text-[26px] lg:text-[34px]">
              Welcome back, {user?.fullName}
            </h1>
            <p className="mt-1 text-[15px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Book in-person OPD visits, view live queue updates, and keep prescriptions and family records organized.
            </p>
          </div>
          <Link
            to="/doctors"
            className="shrink-0 rounded-lg bg-light-primary px-4 py-2.5 text-sm font-semibold text-light-on-primary transition-opacity hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
          >
            Book New OPD Visit
          </Link>
        </section>

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <Link
              key={card.to}
              to={card.to}
              className="flex flex-col gap-2 rounded-xl border border-light-outline bg-light-surface-card p-5 transition-colors duration-120 hover:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:hover:border-dark-primary"
            >
              {card.icon}
              <h2 className="text-lg font-semibold">{card.title}</h2>
              <p className="text-[13px] leading-relaxed text-light-on-surface-muted dark:text-dark-on-surface-muted">
                {card.desc}
              </p>
            </Link>
          ))}
        </section>
      </div>
    </AppShell>
  );
}
