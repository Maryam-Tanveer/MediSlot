import {
  Banknote,
  Building2,
  Calendar,
  CalendarCheck2,
  ClipboardCheck,
  FileCheck2,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Stethoscope,
  UserPlus,
  UserRound,
  Wallet,
} from 'lucide-react';
import type { NavItem } from '../components/AppShell';

export const patientNavItems: NavItem[] = [
  { to: '/patient', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  {
    to: '/patient/appointments',
    label: 'My Appointments',
    icon: <CalendarCheck2 className="h-4 w-4" />,
  },
  {
    to: '/patient/care',
    label: 'Rx & Med Tracker',
    icon: <FileText className="h-4 w-4" />,
  },
  { to: '/patient/profile', label: 'Medical Profile', icon: <UserRound className="h-4 w-4" /> },
  { to: '/patient/helpdesk', label: 'Helpdesk Chat', icon: <MessageSquare className="h-4 w-4" /> },
];

export const doctorNavItems: NavItem[] = [
  { to: '/doctor', label: 'OPD Queue', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/doctor/schedule', label: 'Shifts & Leaves', icon: <Calendar className="h-4 w-4" /> },
  { to: '/doctor/earnings', label: 'Earnings', icon: <Wallet className="h-4 w-4" /> },
  { to: '/doctor/profile', label: 'My Profile', icon: <UserRound className="h-4 w-4" /> },
];

export const adminNavItems: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  {
    to: '/admin/counter',
    label: 'Counter Desk',
    icon: <ClipboardCheck className="h-4 w-4" />,
  },
  {
    to: '/admin/walk-in',
    label: 'Walk-In Booking',
    icon: <UserPlus className="h-4 w-4" />,
  },
  {
    to: '/admin/applications',
    label: 'Doctor Hiring',
    icon: <FileCheck2 className="h-4 w-4" />,
  },
  {
    to: '/admin/setup',
    label: 'Hospital Setup',
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    to: '/admin/finance',
    label: 'Finance & Audit',
    icon: <Banknote className="h-4 w-4" />,
  },
  {
    to: '/admin/helpdesk',
    label: 'Helpdesk Chat',
    icon: <MessageSquare className="h-4 w-4" />,
  },
  {
    to: '/doctors',
    label: 'Public Directory',
    icon: <Stethoscope className="h-4 w-4" />,
  },
];

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
