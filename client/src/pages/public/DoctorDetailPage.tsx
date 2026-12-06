import { useMutation, useQuery } from '@tanstack/react-query';
import {
  BadgeCheck,
  Calendar,
  CreditCard,
  Hospital,
  Languages,
  Loader2,
  MapPin,
  Star,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PublicHeader } from '../../components/PublicHeader';
import { SlotPicker } from '../../components/SlotPicker';
import { useAuth } from '../../contexts/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';
import { WEEKDAY_NAMES } from '../../lib/navigation';

interface DoctorDetailResponse {
  doctor: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    bio: string;
    qualifications: string[];
    yearsExperience: number;
    languages: string[];
    conditionsTreated: string[];
    roomNumber: string;
    consultationFee: number;
    isVerified: boolean;
    avgRating: number | null;
    reviewCount: number;
    department: { id: string; name: string; description: string | null };
    shifts: Array<{
      id: string;
      dayOfWeek: number;
      label: string;
      startTime: string;
      endTime: string;
    }>;
    reviews: Array<{
      id: string;
      rating: number;
      comment: string | null;
      createdAt: string;
      patientName: string;
    }>;
  };
}

interface FamilyMember {
  id: string;
  fullName: string;
  relation: string;
}

export function DoctorDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedTime, setSelectedTime] = useState('');
  const [familyMemberId, setFamilyMemberId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'ONLINE' | 'PAY_AT_HOSPITAL'>('ONLINE');
  const [bookingNotice, setBookingNotice] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const { data: doctor, isLoading } = useQuery({
    queryKey: ['public-doctor', id],
    queryFn: async () => {
      const res = await api.get<DoctorDetailResponse>(`/public/doctors/${id}`);
      return res.data.doctor;
    },
    enabled: Boolean(id),
  });

  const { data: familyMembers } = useQuery({
    queryKey: ['patient-family-for-booking'],
    queryFn: async () => (await api.get<{ members: FamilyMember[] }>('/patient/family')).data.members,
    enabled: user?.role === 'PATIENT',
  });

  const bookMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ checkoutUrl: string | null }>('/appointments', {
        doctorId: id,
        familyMemberId: familyMemberId || null,
        appointmentDate: selectedDate,
        startTime: selectedTime,
        paymentMethod,
      });
      return res.data;
    },
    onSuccess: (data) => {
      setBookingError(null);
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      navigate('/patient/appointments');
    },
    onError: (err) => setBookingError(getApiErrorMessage(err, 'Could not complete booking')),
  });

  const waitlistMutation = useMutation({
    mutationFn: async () => {
      await api.post('/waitlist', {
        doctorId: id,
        targetDate: selectedDate,
      });
    },
    onSuccess: () => {
      setBookingError(null);
      setBookingNotice('Added to waitlist! We will alert you as soon as a slot opens on this date.');
    },
    onError: (err) => setBookingError(getApiErrorMessage(err, 'Could not join waitlist')),
  });

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <PublicHeader />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {isLoading || !doctor ? (
          <div className="py-12 text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            {isLoading ? 'Loading doctor profile...' : 'Doctor not found.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Left Column: Doctor Profile & Reviews */}
            <div className="space-y-6 lg:col-span-7">
              <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {doctor.isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-light-emerald-container px-2.5 py-0.5 text-xs font-medium text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        <span>Verified &amp; Licensed</span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full bg-light-surface-muted px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums dark:bg-dark-surface-muted">
                      <MapPin className="h-3.5 w-3.5" />
                      {doctor.roomNumber}
                    </span>
                  </div>

                  <h1 className="font-headline text-[26px] lg:text-[34px]">{doctor.fullName}</h1>
                  <p className="text-[15px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    {doctor.qualifications.join(', ')} ({doctor.department.name}) •{' '}
                    {doctor.yearsExperience} Years Experience
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    <Languages className="h-3.5 w-3.5" />
                    <span>
                      Languages: {doctor.languages.join(', ')} • In-person hospital consultations only.
                    </span>
                  </p>
                </div>
              </section>

              <section className="space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
                <h2 className="font-title text-lg font-semibold">Clinical Bio &amp; Conditions Treated</h2>
                <p className="text-[15px] leading-relaxed text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  {doctor.bio}
                </p>
                <div className="flex flex-wrap gap-2">
                  {doctor.conditionsTreated.map((cond) => (
                    <span
                      key={cond}
                      className="rounded-full bg-light-surface-muted px-3 py-1 text-xs font-medium dark:bg-dark-surface-muted"
                    >
                      {cond}
                    </span>
                  ))}
                </div>
              </section>

              <section className="space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-light-on-primary-container dark:text-dark-primary" />
                  <h2 className="font-title text-lg font-semibold">Weekly OPD Shifts (Main Campus)</h2>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {doctor.shifts.map((shift) => (
                    <div
                      key={shift.id}
                      className="rounded-lg border border-light-outline bg-light-surface p-3.5 dark:border-dark-outline dark:bg-dark-surface"
                    >
                      <p className="text-sm font-semibold">
                        {WEEKDAY_NAMES[shift.dayOfWeek]} ({shift.label})
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {shift.startTime} – {shift.endTime}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-lg font-semibold">Verified Patient Reviews</h2>
                  {doctor.avgRating && (
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums">
                      <Star className="h-4 w-4 fill-amber text-amber" />
                      {doctor.avgRating} / 5.0 ({doctor.reviewCount})
                    </span>
                  )}
                </div>
                <div className="space-y-3">
                  {doctor.reviews.length ? (
                    doctor.reviews.map((rev) => (
                      <article
                        key={rev.id}
                        className="rounded-lg border border-light-outline bg-light-surface p-4 dark:border-dark-outline dark:bg-dark-surface"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">{rev.patientName} • Verified Visit</span>
                          <span className="font-mono font-medium text-light-on-amber-container dark:text-dark-on-amber-container">
                            {rev.rating}.0 ★
                          </span>
                        </div>
                        {rev.comment && (
                          <p className="mt-1.5 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                            {rev.comment}
                          </p>
                        )}
                      </article>
                    ))
                  ) : (
                    <p className="text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      No verified reviews yet.
                    </p>
                  )}
                </div>
              </section>
            </div>

            {/* Right Column: Sticky Booking Card */}
            <aside className="rounded-xl border border-light-outline bg-light-surface-card p-6 lg:sticky lg:top-24 lg:col-span-5 dark:border-dark-outline dark:bg-dark-surface-card">
              <div className="flex items-center justify-between border-b border-light-outline pb-4 dark:border-dark-outline">
                <div>
                  <h2 className="font-title text-lg font-semibold">Book In-Person Checkup</h2>
                  <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    {doctor.roomNumber} • Main Campus
                  </p>
                </div>
                <p className="font-mono text-sm font-semibold text-light-on-primary-container tabular-nums dark:text-dark-primary">
                  {formatCurrency(doctor.consultationFee)}
                </p>
              </div>

              <div className="mt-5 space-y-4">
                {bookingNotice && (
                  <div className="rounded-lg bg-light-primary-container p-3 text-xs font-medium text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                    {bookingNotice}
                  </div>
                )}
                {bookingError && (
                  <div className="rounded-lg bg-light-rose-container p-3 text-xs font-medium text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
                    {bookingError}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold">1. Select OPD Date</label>
                  <input
                    type="date"
                    min={todayStr}
                    value={selectedDate}
                    onChange={(e) => {
                      setSelectedDate(e.target.value);
                      setSelectedTime('');
                    }}
                    className="w-full rounded-lg border border-light-outline bg-light-surface px-3.5 py-2.5 text-sm dark:border-dark-outline dark:bg-dark-surface"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold">2. Select Start Time</label>
                  <SlotPicker
                    doctorId={doctor.id}
                    date={selectedDate}
                    selectedTime={selectedTime}
                    onSelectTime={setSelectedTime}
                    onJoinWaitlist={
                      user?.role === 'PATIENT' ? () => waitlistMutation.mutate() : undefined
                    }
                    joiningWaitlist={waitlistMutation.isPending}
                  />
                </div>

                {user?.role === 'PATIENT' ? (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">3. Booking For</label>
                      <select
                        value={familyMemberId}
                        onChange={(e) => setFamilyMemberId(e.target.value)}
                        className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2.5 text-sm dark:border-dark-outline dark:bg-dark-surface"
                      >
                        <option value="">Myself ({user.fullName})</option>
                        {familyMembers?.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fullName} ({m.relation})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">
                        4. Payment Method (No Free Booking)
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('ONLINE')}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors duration-120 ${
                            paymentMethod === 'ONLINE'
                              ? 'border-light-primary bg-light-primary-container text-light-on-primary-container dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                              : 'border-light-outline dark:border-dark-outline'
                          }`}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          <span>Pay Online (Stripe)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('PAY_AT_HOSPITAL')}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors duration-120 ${
                            paymentMethod === 'PAY_AT_HOSPITAL'
                              ? 'border-light-primary bg-light-primary-container text-light-on-primary-container dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                              : 'border-light-outline dark:border-dark-outline'
                          }`}
                        >
                          <Hospital className="h-3.5 w-3.5" />
                          <span>Pay at Hospital</span>
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!selectedTime || bookMutation.isPending}
                      onClick={() => bookMutation.mutate()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-light-primary px-4 py-3 text-sm font-semibold text-light-on-primary transition-opacity duration-120 hover:opacity-90 disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
                    >
                      {bookMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>
                        {paymentMethod === 'ONLINE'
                          ? 'Confirm & Pay via Stripe'
                          : 'Confirm Pay-at-Hospital Visit'}
                      </span>
                    </button>
                  </>
                ) : (
                  <div className="rounded-lg border border-light-outline bg-light-surface p-3.5 text-center text-xs dark:border-dark-outline dark:bg-dark-surface">
                    {user ? (
                      <span>Switch to a Patient account to book appointments online.</span>
                    ) : (
                      <span>
                        <Link
                          to="/login"
                          className="font-semibold text-light-on-primary-container hover:underline dark:text-dark-primary"
                        >
                          Sign In
                        </Link>{' '}
                        or{' '}
                        <Link
                          to="/register"
                          className="font-semibold text-light-on-primary-container hover:underline dark:text-dark-primary"
                        >
                          Register
                        </Link>{' '}
                        as a patient to book this slot.
                      </span>
                    )}
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
