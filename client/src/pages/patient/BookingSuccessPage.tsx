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
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <PublicHeader />
      <main className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-2xl border border-zinc-200 bg-white p-7 text-center dark:border-zinc-800 dark:bg-zinc-900">
          {isLoading ? (
            <div className="flex flex-col items-center gap-3 py-6">
              <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
              <p className="text-sm text-zinc-500">Verifying your Stripe payment...</p>
            </div>
          ) : isError || !data ? (
            <div className="space-y-4">
              <p className="text-sm text-rose-600">Could not verify payment session.</p>
              <Link
                to="/patient/appointments"
                className="inline-block rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white"
              >
                Go to My Appointments
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <CheckCircle2 className="mx-auto h-10 w-10 text-teal-600 dark:text-teal-400" />
              <h1 className="text-xl font-semibold">Appointment Confirmed!</h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Booking Code: <strong className="font-mono">{data.bookingCode}</strong>
                <br />
                {data.doctor ? `${data.doctor.fullName} (${data.doctor.roomNumber})` : data.healthPackage?.name}
                <br />
                {data.appointmentDate.slice(0, 10)} at {data.startTime}
              </p>
              <Link
                to="/patient/appointments"
                className="inline-block rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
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
