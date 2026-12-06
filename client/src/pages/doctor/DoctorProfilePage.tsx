import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck, Star, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';
import { doctorNavItems } from '../../lib/navigation';

interface DoctorProfileData {
  id: string;
  fullName: string;
  roomNumber: string;
  consultationFee: number;
  feeSplitPercent: number;
  yearsExperience: number;
  qualifications: string[];
  languages: string[];
  conditionsTreated: string[];
  bio: string;
  licenseNumber: string;
  licenseExpiry: string;
  isVerified: boolean;
  department: { name: string };
  reviews: Array<{
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    patient: { user: { fullName: string } };
  }>;
}

export function DoctorProfilePage() {
  const queryClient = useQueryClient();
  const [nowMs] = useState(() => Date.now());
  const [bio, setBio] = useState('');
  const [languagesText, setLanguagesText] = useState('');
  const [conditionsText, setConditionsText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: doctor, isLoading } = useQuery({
    queryKey: ['doctor-profile'],
    queryFn: async () =>
      (await api.get<{ doctor: DoctorProfileData }>('/doctor/profile')).data.doctor,
  });

  useEffect(() => {
    if (!doctor) return;
    setBio(doctor.bio || '');
    setLanguagesText(doctor.languages.join(', '));
    setConditionsText(doctor.conditionsTreated.join(', '));
  }, [doctor]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const splitComma = (text: string) =>
        text
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

      await api.put('/doctor/profile', {
        bio: bio.trim(),
        languages: splitComma(languagesText),
        conditionsTreated: splitComma(conditionsText),
      });
    },
    onSuccess: async () => {
      setError(null);
      setNotice('Public doctor profile updated successfully.');
      await queryClient.invalidateQueries({ queryKey: ['doctor-profile'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateMutation.mutate();
  };

  const daysToExpiry = doctor
    ? Math.ceil(
        (new Date(doctor.licenseExpiry).getTime() - nowMs) / (1000 * 60 * 60 * 24)
      )
    : null;

  return (
    <AppShell title="My Profile & Reviews" navItems={doctorNavItems}>
      <div className="space-y-6">
        {daysToExpiry !== null && daysToExpiry <= 30 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-light-amber/40 bg-light-amber-container p-4 text-xs font-medium text-light-on-amber-container dark:border-dark-amber/40 dark:bg-dark-amber-container dark:text-dark-on-amber-container">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                {daysToExpiry <= 0
                  ? 'Medical License Expired'
                  : `Medical License Expiring in ${daysToExpiry} day(s)`}
              </p>
              <p className="mt-0.5">
                License <span className="font-mono">{doctor?.licenseNumber}</span> expires on{' '}
                <span className="font-mono">{doctor?.licenseExpiry.slice(0, 10)}</span>. Please submit renewed credentials to Hospital Admin.
              </p>
            </div>
          </div>
        )}

        {notice && (
          <div className="flex items-center gap-2 rounded-lg border border-light-emerald/30 bg-light-emerald-container px-4 py-2.5 text-sm font-medium text-light-on-emerald-container dark:border-dark-emerald/30 dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-light-rose/30 bg-light-rose-container px-4 py-2.5 text-sm font-medium text-light-on-rose-container dark:border-dark-rose/30 dark:bg-dark-rose-container dark:text-dark-on-rose-container">
            {error}
          </div>
        )}

        {isLoading || !doctor ? (
          <div className="rounded-xl border border-light-outline bg-light-surface-card p-8 text-sm text-light-on-surface-muted dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface-muted">
            Loading doctor profile...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="space-y-5 rounded-xl border border-light-outline bg-light-surface-card p-6 lg:col-span-7 dark:border-dark-outline dark:bg-dark-surface-card">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-light-outline pb-4 dark:border-dark-outline">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                    <UserRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="font-headline text-xl font-normal">{doctor.fullName}</h1>
                    <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {doctor.department.name} •{' '}
                      <span className="font-mono">{doctor.roomNumber}</span> •{' '}
                      <span className="font-mono">{formatCurrency(doctor.consultationFee)}</span>
                    </p>
                  </div>
                </div>
                {doctor.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-light-emerald-container px-3 py-1 text-xs font-semibold text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified &amp; Licensed
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-lg border border-light-outline bg-light-surface p-3 dark:border-dark-outline dark:bg-dark-surface">
                  <p className="text-light-on-surface-muted dark:text-dark-on-surface-muted">License #</p>
                  <p className="mt-1 font-mono font-semibold">{doctor.licenseNumber}</p>
                </div>
                <div className="rounded-lg border border-light-outline bg-light-surface p-3 dark:border-dark-outline dark:bg-dark-surface">
                  <p className="text-light-on-surface-muted dark:text-dark-on-surface-muted">Expiry Date</p>
                  <p className="mt-1 font-mono font-semibold">{doctor.licenseExpiry.slice(0, 10)}</p>
                </div>
                <div className="rounded-lg border border-light-outline bg-light-surface p-3 dark:border-dark-outline dark:bg-dark-surface">
                  <p className="text-light-on-surface-muted dark:text-dark-on-surface-muted">Fee Split</p>
                  <p className="mt-1 font-mono font-semibold">{doctor.feeSplitPercent}% Share</p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Clinical Bio</label>
                  <textarea
                    required
                    minLength={20}
                    rows={4}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Describe your specialty experience and patient approach..."
                    className="w-full rounded-lg border border-light-outline bg-light-surface px-3.5 py-2.5 text-sm outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus:border-dark-primary"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold">
                    Spoken Languages (comma separated)
                  </label>
                  <input
                    required
                    value={languagesText}
                    onChange={(e) => setLanguagesText(e.target.value)}
                    placeholder="English, Urdu, Punjabi"
                    className="w-full rounded-lg border border-light-outline bg-light-surface px-3.5 py-2.5 text-sm outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus:border-dark-primary"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold">
                    Conditions Treated (comma separated)
                  </label>
                  <input
                    required
                    value={conditionsText}
                    onChange={(e) => setConditionsText(e.target.value)}
                    placeholder="Hypertension, Chest Pain, Arrhythmia"
                    className="w-full rounded-lg border border-light-outline bg-light-surface px-3.5 py-2.5 text-sm outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus:border-dark-primary"
                  />
                </div>

                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-light-primary px-5 py-2.5 text-sm font-semibold text-light-on-primary transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
                >
                  {updateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Save Public Profile</span>
                </button>
              </form>
            </section>

            <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 lg:col-span-5 dark:border-dark-outline dark:bg-dark-surface-card">
              <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
                <h2 className="font-headline text-lg font-normal">Verified Patient Reviews</h2>
                <span className="rounded bg-light-surface-muted px-2 py-0.5 font-mono text-xs dark:bg-dark-surface-muted">
                  {doctor.reviews.length}
                </span>
              </div>
              {doctor.reviews.length ? (
                <div className="mt-4 space-y-3">
                  {doctor.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-lg border border-light-outline bg-light-surface p-3.5 text-xs dark:border-dark-outline dark:bg-dark-surface"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{rev.patient.user.fullName}</span>
                        <span className="inline-flex items-center gap-1 font-mono font-semibold text-light-amber dark:text-dark-amber">
                          <Star className="h-3.5 w-3.5 fill-current" />
                          {rev.rating}/5
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="mt-1.5 text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {rev.comment}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-10 text-center text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  No verified reviews submitted yet.
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
