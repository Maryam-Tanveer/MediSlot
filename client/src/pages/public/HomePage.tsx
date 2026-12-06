import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  MapPin,
  Megaphone,
  Package,
  PhoneCall,
  Search,
  Star,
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

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [pkgTarget, setPkgTarget] = useState<HomeDataResponse['packages'][0] | null>(null);
  const [pkgDate, setPkgDate] = useState(new Date().toISOString().slice(0, 10));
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
    navigate(`/doctors${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`);
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <PublicHeader />

      {data?.announcements?.length ? (
        <div className="border-b border-teal-200 bg-teal-50/80 dark:border-teal-900/60 dark:bg-teal-950/40">
          <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-4 py-2.5 text-xs sm:px-6 sm:text-sm">
            <Megaphone className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
            <p className="text-zinc-800 dark:text-zinc-200">
              <span className="font-semibold">{data.announcements[0].title}:</span>{' '}
              {data.announcements[0].message}
            </p>
          </div>
        </div>
      ) : null}

      <main className="mx-auto max-w-6xl space-y-16 px-4 py-12 sm:px-6">
        <section className="max-w-3xl space-y-5">
          <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-700 dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300">
            In-Person Hospital OPD &amp; Specialist Care
          </span>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
            Verified doctors, clean start times, zero waiting room chaos.
          </h1>
          <p className="text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
            Search specialists by department or symptom, book an exact start time online, pay ahead via Stripe or at the hospital counter, and keep all your prescriptions and reports in one portal.
          </p>

          <form onSubmit={handleSearch} className="flex flex-col gap-2.5 pt-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search doctor name or condition (e.g. Fever, Migraine)..."
                className="w-full rounded-lg border border-zinc-300 bg-white py-2.5 pr-3 pl-10 text-sm outline-none focus:border-teal-600 dark:border-zinc-800 dark:bg-zinc-900"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-teal-700 dark:bg-teal-500 dark:text-zinc-950"
            >
              <span>Find Doctors</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Clinical Departments</h2>
            <Link
              to="/doctors"
              className="text-sm font-medium text-teal-600 hover:underline dark:text-teal-400"
            >
              Browse all specialists
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data?.departments.map((dept) => (
              <Link
                key={dept.id}
                to={`/doctors?departmentId=${dept.id}`}
                className="rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-teal-500 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-teal-500"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{dept.name}</h3>
                  <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {dept._count.doctors} Doctors
                  </span>
                </div>
                {dept.description && (
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {dept.description}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>

        {data?.doctors?.length ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Verified Hospital Doctors</h2>
              <Link
                to="/doctors"
                className="text-sm font-medium text-teal-600 hover:underline dark:text-teal-400"
              >
                View all
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.doctors.map((doc) => (
                <Link
                  key={doc.id}
                  to={`/doctors/${doc.id}`}
                  className="rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-teal-500 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-semibold">{doc.fullName}</h3>
                        {doc.isVerified && (
                          <BadgeCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                        )}
                      </div>
                      <p className="text-xs text-teal-600 dark:text-teal-400">
                        {doc.department.name} • {doc.roomNumber}
                      </p>
                    </div>
                    {doc.avgRating && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                        <Star className="h-3 w-3 fill-current" />
                        {doc.avgRating}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                    {doc.qualifications.join(', ')} • {doc.yearsExperience} yrs experience
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatCurrency(doc.consultationFee)}
                    </span>
                    <span className="text-teal-600 dark:text-teal-400">View profile →</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {data?.packages?.length ? (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-xl font-semibold">Preventive Health Checkup Packages</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {data.packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{pkg.name}</h3>
                      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                        {pkg.description}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                      {formatCurrency(pkg.price)}
                    </span>
                  </div>
                  <ul className="mt-4 space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                    {pkg.includedItems.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                  <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                    {user?.role === 'PATIENT' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPkgTarget(pkg);
                          setPkgError(null);
                        }}
                        className="rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-zinc-950"
                      >
                        Book Package
                      </button>
                    ) : (
                      <Link
                        to="/login"
                        className="text-xs font-medium text-teal-600 hover:underline dark:text-teal-400"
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

        {pkgTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="text-lg font-semibold">Book {pkgTarget.name}</h3>
              <p className="text-xs text-zinc-500">{formatCurrency(pkgTarget.price)}</p>
              {pkgError && <p className="text-xs text-rose-600">{pkgError}</p>}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block">Visit Date</label>
                  <input
                    type="date"
                    min={new Date().toISOString().slice(0, 10)}
                    value={pkgDate}
                    onChange={(e) => setPkgDate(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block">Preferred Time</label>
                  <input
                    type="time"
                    value={pkgTime}
                    onChange={(e) => setPkgTime(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setPkgPayment('ONLINE')}
                  className={`rounded-lg border py-2 font-medium ${
                    pkgPayment === 'ONLINE'
                      ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/40 dark:text-teal-300'
                      : 'border-zinc-300 dark:border-zinc-700'
                  }`}
                >
                  Pay Online (Stripe)
                </button>
                <button
                  type="button"
                  onClick={() => setPkgPayment('PAY_AT_HOSPITAL')}
                  className={`rounded-lg border py-2 font-medium ${
                    pkgPayment === 'PAY_AT_HOSPITAL'
                      ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/40 dark:text-teal-300'
                      : 'border-zinc-300 dark:border-zinc-700'
                  }`}
                >
                  Pay at Hospital
                </button>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPkgTarget(null)}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-xs dark:border-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={bookPkgMutation.isPending}
                  onClick={() => bookPkgMutation.mutate()}
                  className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
                >
                  {bookPkgMutation.isPending ? 'Booking...' : 'Confirm Package'}
                </button>
              </div>
            </div>
          </div>
        )}

        <section className="grid gap-4 rounded-2xl border border-zinc-200 bg-white p-6 sm:grid-cols-3 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-start gap-3">
            <PhoneCall className="mt-0.5 h-5 w-5 text-teal-600 dark:text-teal-400" />
            <div>
              <h3 className="text-sm font-semibold">24/7 Emergency Helpline</h3>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                +92 42 111-000-911 • Walk-in emergency desk open around the clock.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 text-teal-600 dark:text-teal-400" />
            <div>
              <h3 className="text-sm font-semibold">OPD &amp; Payment Policy</h3>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Pay Online (10-min hold) or Pay at Hospital counter. Free reschedule before cutoff.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 text-teal-600 dark:text-teal-400" />
            <div>
              <h3 className="text-sm font-semibold">Hospital Campus</h3>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Main Boulevard Medical Complex • Are you a specialist?{' '}
                <Link to="/careers/apply" className="font-medium text-teal-600 hover:underline">
                  Apply here
                </Link>
                .
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
