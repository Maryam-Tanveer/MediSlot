import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import jsQR from 'jsqr';
import { Camera, CheckCircle2, QrCode, Search, Stethoscope, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';
import { adminNavItems } from '../../lib/navigation';

interface CounterAppointment {
  id: string;
  bookingCode: string;
  qrToken: string;
  startTime: string;
  status: string;
  paymentMethod: string;
  patient: { user: { fullName: string; phone: string | null } };
  familyMember: { fullName: string; relation: string } | null;
  doctor: { id: string; fullName: string; roomNumber: string } | null;
  healthPackage: { name: string } | null;
  payment: { id: string; amount: number; status: string } | null;
  vitals: {
    bloodPressure: string | null;
    temperature: string | null;
    weightKg: number | null;
    pulseBpm: number | null;
    bloodSugar: string | null;
  } | null;
}

export function AdminCounterDeskPage() {
  const queryClient = useQueryClient();
  const [lookupCode, setLookupCode] = useState('');
  const [selected, setSelected] = useState<CounterAppointment | null>(null);
  const [collectPayment, setCollectPayment] = useState(true);
  const [bp, setBp] = useState('');
  const [temp, setTemp] = useState('');
  const [weight, setWeight] = useState('');
  const [pulse, setPulse] = useState('');
  const [sugar, setSugar] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const { data: todayList } = useQuery({
    queryKey: ['admin-counter-today'],
    queryFn: async () =>
      (await api.get<{ appointments: CounterAppointment[] }>('/admin/counter/today')).data
        .appointments,
    refetchInterval: 8000,
  });

  const lookupMutation = useMutation({
    mutationFn: async () =>
      (
        await api.get<{ appointment: CounterAppointment }>('/admin/counter/lookup', {
          params: { code: lookupCode },
        })
      ).data.appointment,
    onSuccess: (appt) => {
      setError(null);
      selectAppointment(appt);
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const checkInMutation = useMutation({
    mutationFn: async () => {
      if (!selected) return;
      await api.post(`/admin/counter/appointments/${selected.id}/check-in`, {
        collectPayment,
        vitals:
          bp || temp || weight || pulse || sugar
            ? {
                bloodPressure: bp || undefined,
                temperature: temp || undefined,
                weightKg: weight ? Number(weight) : null,
                pulseBpm: pulse ? Number(pulse) : null,
                bloodSugar: sugar || undefined,
              }
            : undefined,
      });
    },
    onSuccess: async () => {
      setError(null);
      setNotice(`Checked in ${selected?.bookingCode} and sent to Doctor Queue.`);
      setSelected(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-counter-today'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const noShowMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/admin/counter/appointments/${id}/no-show`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['admin-counter-today'] }),
  });

  function selectAppointment(appt: CounterAppointment) {
    setSelected(appt);
    setCollectPayment(appt.payment?.status === 'UNPAID');
    setBp(appt.vitals?.bloodPressure || '');
    setTemp(appt.vitals?.temperature || '');
    setWeight(appt.vitals?.weightKg ? String(appt.vitals.weightKg) : '');
    setPulse(appt.vitals?.pulseBpm ? String(appt.vitals.pulseBpm) : '');
    setSugar(appt.vitals?.bloodSugar || '');
  }

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    lookupMutation.mutate();
  };

  const lookupDecodedCode = (value: string) => {
    setLookupCode(value);
    setScannerOpen(false);
    api
      .get<{ appointment: CounterAppointment }>('/admin/counter/lookup', {
        params: { code: value },
      })
      .then((res) => {
        setError(null);
        selectAppointment(res.data.appointment);
      })
      .catch((err) => setError(getApiErrorMessage(err)));
  };

  const handleQrImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScannerError(null);

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setScannerError('Could not read uploaded image.');
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (decoded?.data?.trim()) {
          lookupDecodedCode(decoded.data.trim());
        } else {
          setScannerError('No MediSlot QR code found in this image. Try a clearer crop.');
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setScannerError('Invalid image file.');
    };
    img.src = objectUrl;
    e.target.value = '';
  };

  useEffect(() => {
    if (!scannerOpen) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;

    async function startScanner() {
      setScannerError(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setScannerError(
          'Camera is unavailable in this browser/context (requires HTTPS or localhost). You can upload a QR screenshot below.'
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        const tick = () => {
          if (cancelled || !videoRef.current) return;
          const video = videoRef.current;
          if (video.readyState === video.HAVE_ENOUGH_DATA && ctx && video.videoWidth > 0) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert',
            });
            const value = code?.data?.trim();
            if (value) {
              lookupDecodedCode(value);
              return;
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        setScannerError(
          'Camera permission denied or no webcam found. You can still upload a QR screenshot below.'
        );
      }
    }

    void startScanner();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scannerOpen]);

  const filteredTodayList = (todayList || []).filter((appt) => {
    const matchesStatus = statusFilter === 'ALL' || appt.status === statusFilter;
    const q = listFilter.trim().toLowerCase();
    if (!q) return matchesStatus;
    const patientName = (
      appt.familyMember ? appt.familyMember.fullName : appt.patient.user.fullName
    ).toLowerCase();
    const targetName = (appt.doctor?.fullName || appt.healthPackage?.name || '').toLowerCase();
    return (
      matchesStatus &&
      (appt.bookingCode.toLowerCase().includes(q) ||
        patientName.includes(q) ||
        targetName.includes(q))
    );
  });

  return (
    <AppShell title="Counter Desk & Vitals" navItems={adminNavItems}>
      <div className="space-y-6">
        <section className="rounded-xl border border-light-outline bg-light-surface-card p-5 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
              <QrCode className="h-4 w-4" />
            </div>
            <h1 className="font-headline text-lg font-normal text-light-on-surface dark:text-dark-on-surface">
              QR Scan / Booking Code Check-In
            </h1>
          </div>
          <form onSubmit={handleLookup} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-light-on-surface-muted dark:text-dark-on-surface-muted" />
              <input
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="Paste QR token or Booking Code (e.g. MS-261206-A1B2)..."
                className="w-full rounded-lg border border-light-outline bg-light-surface py-2.5 pr-3.5 pl-10 font-mono text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface dark:focus:border-dark-primary"
              />
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-light-outline bg-light-surface px-4 py-2.5 text-sm font-semibold text-light-on-surface transition-colors hover:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
            >
              <Camera className="h-4 w-4" />
              <span>Scan QR</span>
            </button>
            <button
              type="submit"
              className="rounded-lg bg-light-primary px-5 py-2.5 text-sm font-semibold text-light-on-primary transition-colors hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
            >
              Find Booking
            </button>
          </form>

          {notice && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-light-emerald/30 bg-light-emerald-container px-4 py-2.5 text-sm font-medium text-light-on-emerald-container dark:border-dark-emerald/30 dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}
          {error && (
            <div className="mt-3 rounded-lg border border-light-rose/30 bg-light-rose-container px-4 py-2.5 text-sm font-medium text-light-on-rose-container dark:border-dark-rose/30 dark:bg-dark-rose-container dark:text-dark-on-rose-container">
              {error}
            </div>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-light-outline bg-light-surface-card p-5 lg:col-span-7 dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline pb-3 dark:border-dark-outline">
              <h2 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
                Today&apos;s OPD Appointments ({filteredTodayList.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={listFilter}
                  onChange={(e) => setListFilter(e.target.value)}
                  placeholder="Filter name / code..."
                  className="rounded-lg border border-light-outline bg-light-surface px-2.5 py-1.5 text-xs outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-light-outline bg-light-surface px-2.5 py-1.5 text-xs outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="CHECKED_IN">Checked In</option>
                  <option value="WITH_DOCTOR">With Doctor</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="NO_SHOW">No Show</option>
                </select>
              </div>
            </div>
            <div className="mt-3 divide-y divide-light-outline text-sm dark:divide-dark-outline">
              {filteredTodayList.length ? (
                filteredTodayList.map((appt) => (
                  <div
                    key={appt.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3.5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-medium tabular-nums text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {appt.bookingCode}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium ${
                            appt.status === 'CHECKED_IN' || appt.status === 'COMPLETED'
                              ? 'bg-light-emerald-container text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container'
                              : appt.status === 'NO_SHOW'
                                ? 'bg-light-rose-container text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container'
                                : 'bg-light-amber-container text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container'
                          }`}
                        >
                          {appt.status}
                        </span>
                        {appt.payment && (
                          <span className="font-mono text-xs font-medium text-light-primary dark:text-dark-primary">
                            {formatCurrency(appt.payment.amount)} ({appt.payment.status})
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-semibold text-light-on-surface dark:text-dark-on-surface">
                        {appt.familyMember ? appt.familyMember.fullName : appt.patient.user.fullName}{' '}
                        <span className="font-normal text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          → {appt.doctor?.fullName || appt.healthPackage?.name}
                        </span>
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {appt.startTime} {appt.doctor ? `• ${appt.doctor.roomNumber}` : ''}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {(appt.status === 'CONFIRMED' || appt.status === 'CHECKED_IN') && (
                        <button
                          type="button"
                          onClick={() => selectAppointment(appt)}
                          className="rounded-lg bg-light-primary px-3 py-1.5 text-xs font-semibold text-light-on-primary transition-colors hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
                        >
                          {appt.status === 'CHECKED_IN' ? 'Edit Vitals' : 'Check-In'}
                        </button>
                      )}
                      {appt.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={() => noShowMutation.mutate(appt.id)}
                          className="rounded-lg border border-light-outline bg-light-surface px-3 py-1.5 text-xs font-medium text-light-on-surface transition-colors hover:border-light-rose hover:text-light-rose dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface dark:hover:border-dark-rose dark:hover:text-dark-rose"
                        >
                          No-Show
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-8 text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  No appointments scheduled for today.
                </p>
              )}
            </div>
          </section>

          <section className="h-fit rounded-xl border border-light-outline bg-light-surface-card p-5 lg:col-span-5 dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-center gap-2 border-b border-light-outline pb-3 dark:border-dark-outline">
              <Stethoscope className="h-4 w-4 text-light-primary dark:text-dark-primary" />
              <h2 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
                Check-In, Payment &amp; Vitals
              </h2>
            </div>

            {!selected ? (
              <p className="py-10 text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Select a patient on the left or scan their QR code to collect payment and record vitals.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="rounded-lg border border-light-outline bg-light-surface p-3.5 text-xs dark:border-dark-outline dark:bg-dark-surface">
                  <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {selected.familyMember
                      ? selected.familyMember.fullName
                      : selected.patient.user.fullName}{' '}
                    <span className="font-mono text-light-primary dark:text-dark-primary">
                      ({selected.bookingCode})
                    </span>
                  </p>
                  <p className="mt-0.5 text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    {selected.doctor?.fullName || selected.healthPackage?.name} • {selected.startTime}
                  </p>
                </div>

                {selected.payment?.status === 'UNPAID' && (
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-light-amber/40 bg-light-amber-container p-3.5 text-xs font-semibold text-light-on-amber-container dark:border-dark-amber/40 dark:bg-dark-amber-container dark:text-dark-on-amber-container">
                    <input
                      type="checkbox"
                      checked={collectPayment}
                      onChange={(e) => setCollectPayment(e.target.checked)}
                      className="accent-light-primary dark:accent-dark-primary"
                    />
                    <span>
                      Collect {formatCurrency(selected.payment.amount)} (Pay at Hospital) and mark PAID
                    </span>
                  </label>
                )}

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="mb-1 block font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      Blood Pressure
                    </label>
                    <input
                      placeholder="120/80"
                      value={bp}
                      onChange={(e) => setBp(e.target.value)}
                      className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      Temperature
                    </label>
                    <input
                      placeholder="98.6 F"
                      value={temp}
                      onChange={(e) => setTemp(e.target.value)}
                      className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      Weight (kg)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="70"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      Pulse (bpm)
                    </label>
                    <input
                      type="number"
                      placeholder="76"
                      value={pulse}
                      onChange={(e) => setPulse(e.target.value)}
                      className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      Blood Sugar
                    </label>
                    <input
                      placeholder="110 mg/dL (Random)"
                      value={sugar}
                      onChange={(e) => setSugar(e.target.value)}
                      className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={checkInMutation.isPending}
                  onClick={() => checkInMutation.mutate()}
                  className="w-full rounded-lg bg-light-primary px-4 py-2.5 text-sm font-semibold text-light-on-primary transition-colors hover:opacity-90 disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
                >
                  Confirm Check-In &amp; Send to Doctor
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {scannerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-5 shadow-xl dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-light-primary dark:text-dark-primary" />
                <h2 className="font-headline text-base font-normal">Camera QR Slip Scanner</h2>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                className="rounded p-1 hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {scannerError ? (
              <p className="rounded-lg bg-light-amber-container p-3 text-xs text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container">
                {scannerError}
              </p>
            ) : (
              <div className="overflow-hidden rounded-lg border border-light-outline bg-black dark:border-dark-outline">
                <video ref={videoRef} muted playsInline className="h-64 w-full object-cover" />
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-light-outline pt-3 dark:border-dark-outline">
              <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Point webcam at QR slip or upload a QR image:
              </p>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-light-outline bg-light-surface px-3 py-1.5 text-xs font-semibold text-light-on-surface hover:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload QR Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleQrImageUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
