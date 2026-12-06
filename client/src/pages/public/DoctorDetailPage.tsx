import { useMutation, useQuery } from '@tanstack/react-query';
import { BadgeCheck, Calendar, CreditCard, Hospital, Languages, Loader2, MapPin, Star } from 'lucide-react';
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

  const todayStr = new Date().toISOString().slice(0, 10);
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
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <PublicHeader />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {isLoading || !doctor ? (
          <div className="py-12 text-center text-sm text-zinc-500">
            {isLoading ? 'Loading doctor profile...' : 'Doctor not found.'}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-6">
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-semibold">{doctor.fullName}</h1>
                    {doctor.isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Verified &amp; Licensed
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-teal-600 dark:text-teal-400">
                    {doctor.department.name} • {doctor.qualifications.join(', ')}
                  </p>
                  <div className="flex flex-wrap gap-4 text-xs text-zinc-600 dark:text-zinc-400">
                    <span>{doctor.yearsExperience} Years Experience</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {doctor.roomNumber} (In-Person Checkup)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Languages className="h-3.5 w-3.5" />
                      {doctor.languages.join(', ')}
                    </span>
                  </div>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {doctor.bio}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {doctor.conditionsTreated.map((cond) => (
                    <span
                      key={cond}
                      className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                    >
                      {cond}
                    </span>
                  ))}
                </div>
              </div>

              <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                  <h2 className="font-semibold">Weekly OPD Shifts</h2>
                </div>
                <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                  {doctor.shifts.map((shift) => (
                    <div
                      key={shift.id}
                      className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-950"
                    >
                      <span className="text-xs font-medium">
                        {WEEKDAY_NAMES[shift.dayOfWeek]} ({shift.label})
                      </span>
                      <span className="text-xs text-zinc-600 dark:text-zinc-400">
                        {shift.startTime} – {shift.endTime}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">Verified Patient Reviews</h2>
                  {doctor.avgRating && (
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600 dark:text-amber-400">
                      <Star className="h-4 w-4 fill-current" />
                      {doctor.avgRating} ({doctor.reviewCount})
                    </span>
                  )}
                </div>
                <div className="mt-4 space-y-3">
                  {doctor.reviews.length ? (
                    doctor.reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-lg border border-zinc-100 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium">{rev.patientName}</span>
                          <span className="text-amber-600 dark:text-amber-400">
                            {'★'.repeat(rev.rating)}
                          </span>
                        </div>
                        {rev.comment && (
                          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                            {rev.comment}
                          </p>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-zinc-500">No verified reviews yet.</p>
                  )}
                </div>
              </section>
            </div>

            <aside className="h-fit rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-zinc-800">
                <div>
                  <p className="text-xs text-zinc-500">In-Person Consultation</p>
                  <p className="text-xl font-semibold">{formatCurrency(doctor.consultationFee)}</p>
                </div>
                <span className="rounded-lg bg-zinc-100 px-2.5 py-1 text-xs font-medium dark:bg-zinc-800">
                  {doctor.roomNumber}
                </span>
              </div>

              <div className="mt-4 space-y-4">
                {bookingNotice && (
                  <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-800 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-300">
                    {bookingNotice}
                  </div>
                )}
                {bookingError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                    {bookingError}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    1. Select Checkup Date
                  </label>
                  <input
                    type="date"
                    min={todayStr}
                    value={selectedDate}
                    onChange={(e) => {
                      setSelectedDate(e.target.value);
                      setSelectedTime('');
                    }}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    2. Select Start Time
                  </label>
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
                      <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                        3. Booking For
                      </label>
                      <select
                        value={familyMemberId}
                        onChange={(e) => setFamilyMemberId(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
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
                      <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                        4. Payment Option (Required)
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('ONLINE')}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${
                            paymentMethod === 'ONLINE'
                              ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-300'
                              : 'border-zinc-300 dark:border-zinc-700'
                          }`}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          <span>Pay Online</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('PAY_AT_HOSPITAL')}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${
                            paymentMethod === 'PAY_AT_HOSPITAL'
                              ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-300'
                              : 'border-zinc-300 dark:border-zinc-700'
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
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-teal-700 disabled:opacity-50 dark:bg-teal-500 dark:text-zinc-950"
                    >
                      {bookMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>
                        {paymentMethod === 'ONLINE'
                          ? 'Proceed to Stripe Payment'
                          : 'Confirm Pay-at-Hospital Booking'}
                      </span>
                    </button>
                  </>
                ) : (
                  <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-center text-xs dark:border-zinc-800 dark:bg-zinc-950">
                    {user ? (
                      <span>Switch to a Patient account to book appointments online.</span>
                    ) : (
                      <span>
                        <Link to="/login" className="font-semibold text-teal-600 hover:underline">
                          Sign in
                        </Link>{' '}
                        or{' '}
                        <Link to="/register" className="font-semibold text-teal-600 hover:underline">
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
