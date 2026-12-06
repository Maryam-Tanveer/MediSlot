import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  ChevronDown,
  Clock,
  CreditCard,
  HelpCircle,
  MapPin,
  Megaphone,
  Package,
  PhoneCall,
  Search,
  ShieldCheck,
  Star,
  Stethoscope,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PublicHeader } from '../../components/PublicHeader';
import { useAuth } from '../../contexts/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';

interface HomeDataResponse {
  announcements: Array<{ id: string; title: string; message: string; severity: string }>;
  departments: Array<{
    id: string;
    name: string;
    description: string | null;
    _count: { doctors: number };
  }>;
  packages: Array<{
    id: string;
    name: string;
    description: string;
    price: number;
    includedItems: string[];
  }>;
  doctors: Array<{
    id: string;
    fullName: string;
    avatarUrl: string | null;
    qualifications: string[];
    yearsExperience: number;
    consultationFee: number;
    roomNumber: string;
    isVerified: boolean;
    avgRating: number | null;
    reviewCount: number;
    department: { id: string; name: string };
  }>;
}

const HOME_FAQS = [
  {
    q: 'Are MediSlot appointments online video calls or in-person visits?',
    a: 'All MediSlot consultations are strictly in-person OPD hospital checkups. Once booked, bring your digital QR Appointment Slip to the reception counter for vitals screening and room check-in.',
  },
  {
    q: 'What is the difference between Pay Online and Pay at Hospital?',
    a: 'Pay Online reserves your slot with a 10-minute Stripe checkout hold and marks your booking PAID automatically. Pay at Hospital confirms your slot right away and you pay in cash at the reception counter upon arrival.',
  },
  {
    q: 'Can I reschedule or cancel an appointment?',
    a: 'Yes. Free rescheduling and cancellation refund requests are available before the 2-hour cutoff prior to your scheduled checkup time (or anytime if your doctor takes leave).',
  },
  {
    q: 'How does MediSlot verify doctors?',
    a: 'Every doctor applying through Careers submits PMDC/medical license, degrees, experience letters, and CNIC privately to Hospital Admin. Patient-facing profiles show verified credentials and a "Verified & Licensed" badge while private IDs remain protected.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [pkgTarget, setPkgTarget] = useState<HomeDataResponse['packages'][0] | null>(null);
  const [pkgDate, setPkgDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pkgTime, setPkgTime] = useState('10:00');
  const [pkgPayment, setPkgPayment] = useState<'ONLINE' | 'PAY_AT_HOSPITAL'>('ONLINE');
  const [pkgError, setPkgError] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['public-home'],
    queryFn: async () => {
      const res = await api.get<HomeDataResponse>('/public/home');
      return res.data;
    },
  });

  const bookPkgMutation = useMutation({
    mutationFn: async () => {
      if (!pkgTarget) return null;
      const res = await api.post<{ checkoutUrl: string | null }>('/appointments', {
        packageId: pkgTarget.id,
        appointmentDate: pkgDate,
        startTime: pkgTime,
        paymentMethod: pkgPayment,
      });
      return res.data;
    },
    onSuccess: (res) => {
      if (res?.checkoutUrl) {
        window.location.href = res.checkoutUrl;
        return;
      }
      setPkgTarget(null);
      navigate('/patient/appointments');
    },
    onError: (err) => setPkgError(getApiErrorMessage(err)),
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (deptFilter) params.set('departmentId', deptFilter);
    const qs = params.toString();
    navigate(`/doctors${qs ? `?${qs}` : ''}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      {!bannerDismissed && data?.announcements?.length ? (
        <div className="border-b border-light-outline bg-light-primary-container dark:border-dark-outline dark:bg-dark-primary-container">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
            <div className="flex items-center gap-2.5">
              <Megaphone className="h-4 w-4 shrink-0 text-light-on-primary-container dark:text-dark-on-primary-container" />
              <p className="text-[13px] text-light-on-primary-container dark:text-dark-on-primary-container">
                <span className="font-semibold">{data.announcements[0].title}:</span>{' '}
                {data.announcements[0].message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss announcement"
              className="text-light-on-primary-container transition-opacity hover:opacity-75 dark:text-dark-on-primary-container"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}

      <PublicHeader />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-light-outline bg-light-surface-card dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12">
            <div className="flex flex-col gap-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 self-start rounded-full bg-light-emerald-container px-3 py-1 text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="text-xs font-medium">
                  In-Person Hospital OPD • Verified Specialists
                </span>
              </div>

              <h1 className="font-display text-[32px] leading-[38px] tracking-[-0.25px] lg:text-[44px] lg:leading-[52px] lg:tracking-[-0.5px]">
                Book Confirmed In-Person OPD Visits Without the Wait
              </h1>

              <p className="max-w-prose text-[15px] leading-6 text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Reserve an exact start time with licensed hospital specialists, track live OPD queue updates, and pay online via Stripe or at the hospital counter.
              </p>

              <form
                onSubmit={handleSearch}
                className="grid grid-cols-1 items-center gap-2 rounded-xl border border-light-outline bg-light-surface p-3 sm:grid-cols-12 dark:border-dark-outline dark:bg-dark-surface"
              >
                <div className="relative flex items-center sm:col-span-6">
                  <Search className="pointer-events-none absolute left-3 h-4 w-4 text-light-on-surface-muted dark:text-dark-on-surface-muted" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search doctor name or condition..."
                    className="w-full rounded-lg border border-light-outline bg-light-surface-card py-2.5 pr-3 pl-9 text-[13px] text-light-on-surface outline-none placeholder:text-light-on-surface-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:placeholder:text-dark-on-surface-muted dark:focus:border-dark-primary dark:focus:ring-dark-primary"
                  />
                </div>
                <div className="sm:col-span-4">
                  <select
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    className="w-full rounded-lg border border-light-outline bg-light-surface-card px-3 py-2.5 text-[13px] text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:focus:border-dark-primary"
                  >
                    <option value="">All Departments</option>
                    {data?.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center rounded-lg bg-light-primary px-4 py-2.5 text-sm font-semibold text-light-on-primary transition-opacity duration-120 hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
                  >
                    Search
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center gap-6 pt-1 text-[13px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-light-on-primary-container dark:text-dark-primary" />
                  <span>Exact Start Times (10:00 AM, 10:15 AM)</span>
                </div>
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-light-on-primary-container dark:text-dark-primary" />
                  <span>Pay Online (Stripe) or at Hospital</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-light-outline bg-light-surface-muted dark:border-dark-outline dark:bg-dark-surface-muted">
                <div className="flex h-64 flex-col justify-between bg-gradient-to-br from-light-primary-container via-light-surface to-light-emerald-container p-6 dark:from-dark-primary-container dark:via-dark-surface-card dark:to-dark-emerald-container">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary">
                      <Building2 className="h-6 w-6" />
                    </span>
                    <span className="rounded-full bg-light-surface-card px-3 py-1 font-mono text-xs font-medium text-light-on-surface shadow-xs dark:bg-dark-surface-card dark:text-dark-on-surface">
                      24/7 Emergency • Mon–Sat OPD
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <p className="font-headline text-2xl">Single-Hospital Care Hub</p>
                    <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      QR check-in at reception, pre-visit vitals, digital prescriptions &amp; daily dose tracking.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-light-outline bg-light-surface-card p-4 dark:border-dark-outline dark:bg-dark-surface-card">
                  <div>
                    <p className="text-sm font-semibold">Main Campus OPD Desk</p>
                    <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      Morning &amp; Evening Shifts Open
                    </p>
                  </div>
                  <span className="rounded-full bg-light-emerald-container px-3 py-1 font-mono text-xs font-medium text-light-on-emerald-container tabular-nums dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                    In-Person OPD
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Clinical Departments */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-headline text-[26px] leading-8 lg:text-[34px] lg:leading-10">
                Clinical Departments
              </h2>
              <p className="mt-1 text-[15px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Select a specialty to browse verified hospital consultants and start-time slots.
              </p>
            </div>
            <Link
              to="/doctors"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-light-on-primary-container hover:underline dark:text-dark-primary"
            >
              <span>View All Doctors</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data?.departments.map((dept) => (
              <Link
                key={dept.id}
                to={`/doctors?departmentId=${dept.id}`}
                className="flex h-full flex-col justify-between gap-3 rounded-xl border border-light-outline bg-light-surface-card p-5 transition-colors duration-120 hover:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:hover:border-dark-primary"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                      <Stethoscope className="h-5 w-5" />
                    </span>
                    <h3 className="text-base font-semibold">{dept.name}</h3>
                  </div>
                  <span className="font-mono text-xs text-light-on-surface-muted tabular-nums dark:text-dark-on-surface-muted">
                    {dept._count.doctors} Doctors
                  </span>
                </div>
                {dept.description && (
                  <p className="line-clamp-2 text-[13px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    {dept.description}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>

        {/* Verified Hospital Doctors */}
        {data?.doctors?.length ? (
          <section className="border-t border-light-outline bg-light-surface-muted dark:border-dark-outline dark:bg-dark-surface-muted">
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
              <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="font-headline text-[26px] leading-8 lg:text-[34px] lg:leading-10">
                    Verified Hospital Doctors
                  </h2>
                  <p className="mt-1 text-[15px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    All consultants are credential-verified and practice in-person at MediSlot Main Campus.
                  </p>
                </div>
                <Link
                  to="/doctors"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-light-on-primary-container hover:underline dark:text-dark-primary"
                >
                  <span>Browse Full Directory</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {data.doctors.map((doc) => (
                  <article
                    key={doc.id}
                    className="flex h-full flex-col justify-between gap-4 rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card"
                  >
                    <div className="flex flex-col gap-4">
                      <div className="flex flex-col gap-1.5">
                        {doc.isVerified && (
                          <span className="inline-flex items-center gap-1 self-start rounded-full bg-light-emerald-container px-2.5 py-0.5 text-xs font-medium text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                            <BadgeCheck className="h-3.5 w-3.5" />
                            <span>Verified &amp; Licensed</span>
                          </span>
                        )}
                        <h3 className="text-lg font-semibold">{doc.fullName}</h3>
                        <p className="text-[13px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {doc.qualifications.join(', ')} ({doc.department.name})
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3 rounded-lg border border-light-outline bg-light-surface p-3 dark:border-dark-outline dark:bg-dark-surface">
                        <div>
                          <p className="text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                            OPD Room
                          </p>
                          <p className="font-mono text-[13px] font-medium tabular-nums">
                            {doc.roomNumber}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                            Rating / Exp
                          </p>
                          <p className="inline-flex items-center gap-1 font-mono text-[13px] font-medium tabular-nums">
                            {doc.avgRating ? (
                              <>
                                <Star className="h-3.5 w-3.5 fill-amber text-amber" />
                                {doc.avgRating} ({doc.reviewCount})
                              </>
                            ) : (
                              `${doc.yearsExperience} yrs`
                            )}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-light-outline pt-4 dark:border-dark-outline">
                      <div>
                        <p className="text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          Consultation Fee
                        </p>
                        <p className="font-mono text-sm font-semibold tabular-nums">
                          {formatCurrency(doc.consultationFee)}
                        </p>
                      </div>
                      <Link
                        to={`/doctors/${doc.id}`}
                        className="inline-flex items-center justify-center rounded-lg bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary transition-opacity duration-120 hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
                      >
                        Book Visit
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* Preventive Health Packages */}
        {data?.packages?.length ? (
          <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
            <div className="mb-6 flex items-center gap-2.5">
              <Package className="h-5 w-5 text-light-on-primary-container dark:text-dark-primary" />
              <h2 className="font-headline text-2xl">Preventive Health Checkup Packages</h2>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {data.packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="flex flex-col justify-between rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold">{pkg.name}</h3>
                        <p className="mt-1 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {pkg.description}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-light-primary-container px-3 py-1 font-mono text-sm font-semibold text-light-on-primary-container tabular-nums dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                        {formatCurrency(pkg.price)}
                      </span>
                    </div>
                    <ul className="mt-4 space-y-1 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {pkg.includedItems.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-5 border-t border-light-outline pt-4 dark:border-dark-outline">
                    {user?.role === 'PATIENT' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPkgTarget(pkg);
                          setPkgError(null);
                        }}
                        className="rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary transition-opacity hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
                      >
                        Book Package
                      </button>
                    ) : (
                      <Link
                        to="/login"
                        className="text-xs font-semibold text-light-on-primary-container hover:underline dark:text-dark-primary"
                      >
                        Sign in as Patient to book →
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Emergency & Campus Strip */}
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
          <div className="grid gap-6 rounded-2xl border border-light-outline bg-light-surface-card p-6 sm:grid-cols-3 dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-start gap-3">
              <PhoneCall className="mt-0.5 h-5 w-5 text-light-on-primary-container dark:text-dark-primary" />
              <div>
                <h3 className="text-sm font-semibold">24/7 Emergency Helpline</h3>
                <p className="mt-1 font-mono text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  +92 42 111-000-911
                </p>
                <p className="mt-0.5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Walk-in emergency desk open around the clock.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 text-light-on-primary-container dark:text-dark-primary" />
              <div>
                <h3 className="text-sm font-semibold">OPD &amp; Payment Policy</h3>
                <p className="mt-1 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Pay Online (10-min hold) or Pay at Hospital counter. Free reschedule before 2-hr cutoff.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 text-light-on-primary-container dark:text-dark-primary" />
              <div>
                <h3 className="text-sm font-semibold">Hospital Campus &amp; Careers</h3>
                <p className="mt-1 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Main Boulevard Medical Complex • Specialist doctor?{' '}
                  <Link
                    to="/careers/apply"
                    className="font-semibold text-light-on-primary-container hover:underline dark:text-dark-primary"
                  >
                    Apply here
                  </Link>
                  .
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Hospital Campus Map & FAQs */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-light-outline bg-light-surface-card p-6 lg:col-span-5 dark:border-dark-outline dark:bg-dark-surface-card">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-light-primary dark:text-dark-primary" />
                <h2 className="font-headline text-xl">Hospital Location &amp; OPD Campus</h2>
              </div>
              <p className="mt-1.5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Main Boulevard Medical Complex, Gulberg III, Lahore • Gate 1: OPD &amp; Reception, Gate 2: 24/7 Emergency.
              </p>
              <div className="mt-4 overflow-hidden rounded-xl border border-light-outline dark:border-dark-outline">
                <iframe
                  title="MediSlot Hospital Campus Location"
                  src="https://www.openstreetmap.org/export/embed.html?bbox=74.335%2C31.505%2C74.365%2C31.525&layer=mapnik"
                  className="h-56 w-full border-0"
                  loading="lazy"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-light-outline bg-light-surface-card p-6 lg:col-span-7 dark:border-dark-outline dark:bg-dark-surface-card">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-light-primary dark:text-dark-primary" />
                <h2 className="font-headline text-xl">Frequently Asked Questions</h2>
              </div>
              <div className="mt-4 divide-y divide-light-outline dark:divide-dark-outline">
                {HOME_FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q} className="py-3">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-3 text-left text-sm font-semibold text-light-on-surface dark:text-dark-on-surface"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-light-on-surface-muted transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-2 text-xs leading-relaxed text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {item.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-light-outline bg-light-surface-card dark:border-dark-outline dark:bg-dark-surface-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-light-on-surface-muted sm:px-6 dark:text-dark-on-surface-muted">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-light-primary dark:text-dark-primary" />
            <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
              MediSlot Hospital OPD
            </span>
            <span>• Verified In-Person Specialist Care</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/doctors" className="hover:text-light-primary dark:hover:text-dark-primary">
              Find Doctors
            </Link>
            <Link to="/careers/apply" className="hover:text-light-primary dark:hover:text-dark-primary">
              Apply as Doctor
            </Link>
            <Link to="/login" className="hover:text-light-primary dark:hover:text-dark-primary">
              Patient / Staff Sign In
            </Link>
            <span className="font-mono">Emergency: +92 42 111-000-911</span>
          </div>
        </div>
      </footer>

      {pkgTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-6 shadow-xl dark:border-dark-outline dark:bg-dark-surface-card">
            <h3 className="text-lg font-semibold">Book {pkgTarget.name}</h3>
            <p className="font-mono text-sm font-semibold text-light-on-primary-container dark:text-dark-primary">
              {formatCurrency(pkgTarget.price)}
            </p>
            {pkgError && (
              <p className="rounded-lg bg-light-rose-container p-2.5 text-xs text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
                {pkgError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">Visit Date</label>
                <input
                  type="date"
                  min={todayStr}
                  value={pkgDate}
                  onChange={(e) => setPkgDate(e.target.value)}
                  className="w-full rounded-lg border border-light-outline bg-light-surface px-2.5 py-2 dark:border-dark-outline dark:bg-dark-surface"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Start Time</label>
                <input
                  type="time"
                  value={pkgTime}
                  onChange={(e) => setPkgTime(e.target.value)}
                  className="w-full rounded-lg border border-light-outline bg-light-surface px-2.5 py-2 font-mono dark:border-dark-outline dark:bg-dark-surface"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setPkgPayment('ONLINE')}
                className={`rounded-lg border py-2.5 font-semibold ${
                  pkgPayment === 'ONLINE'
                    ? 'border-light-primary bg-light-primary-container text-light-on-primary-container dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                    : 'border-light-outline dark:border-dark-outline'
                }`}
              >
                Pay Online (Stripe)
              </button>
              <button
                type="button"
                onClick={() => setPkgPayment('PAY_AT_HOSPITAL')}
                className={`rounded-lg border py-2.5 font-semibold ${
                  pkgPayment === 'PAY_AT_HOSPITAL'
                    ? 'border-light-primary bg-light-primary-container text-light-on-primary-container dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                    : 'border-light-outline dark:border-dark-outline'
                }`}
              >
                Pay at Hospital
              </button>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPkgTarget(null)}
                className="rounded-lg border border-light-outline px-4 py-2 text-xs font-semibold dark:border-dark-outline"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bookPkgMutation.isPending}
                onClick={() => bookPkgMutation.mutate()}
                className="rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary"
              >
                {bookPkgMutation.isPending ? 'Booking...' : 'Confirm Package'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
