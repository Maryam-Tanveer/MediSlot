import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { PublicHeader } from '../../components/PublicHeader';
import { api } from '../../lib/api';

interface VerifySessionResponse {
  appointment: {
    id: string;
    bookingCode: string;
    appointmentDate: string;
    startTime: string;
    status: string;
    doctor?: { fullName: string; roomNumber: string } | null;
    healthPackage?: { name: string } | null;
    payment?: { status: string } | null;
  };
}

export function BookingSuccessPage() {
  const [params] = useSearchParams();
  const sessionId = params.get('session_id') || '';

  const { data, isLoading, isError } = useQuery({
    queryKey: ['verify-stripe-session', sessionId],
    queryFn: async () => {
      const res = await api.get<VerifySessionResponse>('/appointments/verify-session', {
        params: { sessionId },
      });
      return res.data.appointment;
    },
    enabled: Boolean(sessionId),
  });

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <PublicHeader />
      <main className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-xl border border-light-outline bg-light-surface-card p-7 text-center dark:border-dark-outline dark:bg-dark-surface-card">
          {isLoading ? (
            <div className="flex flex-col items-center gap-3 py-6">
              <Loader2 className="h-8 w-8 animate-spin text-light-primary dark:text-dark-primary" />
              <p className="text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Verifying your Stripe payment...
              </p>
            </div>
          ) : isError || !data ? (
            <div className="space-y-4">
              <p className="text-sm text-light-on-rose-container dark:text-dark-on-rose-container">
                Could not verify payment session.
              </p>
              <Link
                to="/patient/appointments"
                className="inline-block rounded-lg bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary"
              >
                Go to My Appointments
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald" />
              <h1 className="font-headline text-2xl">Appointment Confirmed!</h1>
              <p className="text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Booking Code:{' '}
                <strong className="font-mono text-light-on-surface dark:text-dark-on-surface">
                  {data.bookingCode}
                </strong>
                <br />
                {data.doctor
                  ? `${data.doctor.fullName} (${data.doctor.roomNumber})`
                  : data.healthPackage?.name}
                <br />
                <span className="font-mono">
                  {data.appointmentDate.slice(0, 10)} at {data.startTime}
                </span>
              </p>
              <Link
                to="/patient/appointments"
                className="inline-block rounded-lg bg-light-primary px-5 py-2.5 text-sm font-semibold text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary"
              >
                View QR Slip &amp; Appointments
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
