import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileCheck2, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';
import { adminNavItems, WEEKDAY_NAMES } from '../../lib/navigation';

interface ApplicationSummary {
  id: string;
  status: string;
  fullName: string;
  phone: string;
  licenseNumber: string;
  yearsExperience: number;
  expectedFee: number;
  createdAt: string;
  department: { id: string; name: string };
  user: { email: string };
}

interface ApplicationDetailResponse {
  application: ApplicationSummary & {
    cnic: string;
    bio: string;
    languages: string[];
    conditionsTreated: string[];
    degrees: Array<{ title: string; institution: string; year: string }>;
    previousHospitals: Array<{ hospitalName: string; role: string; duration: string }>;
    preferredSchedule: Array<{ dayOfWeek: number; label: string; startTime: string; endTime: string }>;
    changesRequestedNote: string | null;
    interviewDate: string | null;
  };
  privateDocuments: {
    degreeDocs: Array<{ label: string; signedUrl: string }>;
    experienceDocs: Array<{ label: string; signedUrl: string }>;
    licenseDocUrl: string;
    cnicFrontUrl: string;
    cnicBackUrl: string;
  };
}

export function AdminApplicationsPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [changesNote, setChangesNote] = useState('');
  const [interviewDate, setInterviewDate] = useState('');
  const [interviewNotes, setInterviewNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  const [roomNumber, setRoomNumber] = useState('OPD Room #1');
  const [consultationFee, setConsultationFee] = useState(2000);
  const [feeSplitPercent, setFeeSplitPercent] = useState(80);
  const [slotIntervalMins, setSlotIntervalMins] = useState(15);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: apps, isLoading } = useQuery({
    queryKey: ['admin-applications'],
    queryFn: async () => {
      const res = await api.get<{ applications: ApplicationSummary[] }>('/admin/applications');
      return res.data.applications;
    },
  });

  const { data: detail, isLoading: loadingDetail } = useQuery({
    queryKey: ['admin-application-detail', selectedId],
    queryFn: async () => {
      const res = await api.get<ApplicationDetailResponse>(`/admin/applications/${selectedId}`);
      setConsultationFee(res.data.application.expectedFee);
      return res.data;
    },
    enabled: Boolean(selectedId),
  });

  const reviewMutation = useMutation({
    mutationFn: async (payload: {
      status: 'DOCUMENT_REVIEW' | 'CHANGES_REQUESTED' | 'INTERVIEW_SCHEDULED' | 'REJECTED';
      changesRequestedNote?: string;
      interviewDate?: string;
      interviewNotes?: string;
      adminNotes?: string;
    }) => {
      await api.patch(`/admin/applications/${selectedId}/review`, payload);
    },
    onSuccess: async () => {
      setError(null);
      setFeedback('Application status updated.');
      await queryClient.invalidateQueries({ queryKey: ['admin-applications'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-application-detail', selectedId] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const approveMutation = useMutation({
    mutationFn: async () => {
      if (!detail) return;
      await api.post(`/admin/applications/${selectedId}/approve`, {
        departmentId: detail.application.department.id,
        roomNumber,
        consultationFee,
        feeSplitPercent,
        slotIntervalMins,
        shifts: detail.application.preferredSchedule,
      });
    },
    onSuccess: async () => {
      setError(null);
      setFeedback('Doctor approved, hired, and published!');
      await queryClient.invalidateQueries({ queryKey: ['admin-applications'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-application-detail', selectedId] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  return (
    <AppShell title="Doctor Hiring & Verification" navItems={adminNavItems}>
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2 pb-3">
            <FileCheck2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h1 className="font-semibold">Doctor Applications</h1>
          </div>

          {isLoading ? (
            <p className="py-6 text-sm text-zinc-500">Loading applications...</p>
          ) : apps?.length ? (
            <div className="space-y-2">
              {apps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(app.id);
                    setFeedback(null);
                    setError(null);
                  }}
                  className={`w-full rounded-lg border p-3 text-left text-sm transition ${
                    selectedId === app.id
                      ? 'border-teal-600 bg-teal-50/50 dark:border-teal-500 dark:bg-teal-950/30'
                      : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-950'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{app.fullName}</span>
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold dark:bg-zinc-800">
                      {app.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {app.department.name} • {app.licenseNumber}
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <p className="py-6 text-sm text-zinc-500">No applications yet.</p>
          )}
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          {!selectedId ? (
            <p className="py-12 text-center text-sm text-zinc-500">
              Select a doctor application on the left to review private credentials and verify.
            </p>
          ) : loadingDetail || !detail ? (
            <p className="py-12 text-center text-sm text-zinc-500">Loading application details...</p>
          ) : (
            <div className="space-y-6">
              {feedback && (
                <div className="rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-sm text-teal-800 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-300">
                  {feedback}
                </div>
              )}
              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
                <div>
                  <h2 className="text-xl font-semibold">{detail.application.fullName}</h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {detail.application.department.name} • {detail.application.user.email} •{' '}
                    {detail.application.phone}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    CNIC: {detail.application.cnic} • License: {detail.application.licenseNumber} •{' '}
                    Expected Fee: {formatCurrency(detail.application.expectedFee)}
                  </p>
                </div>
                <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  {detail.application.status}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold">Degrees &amp; Experience</h3>
                  <ul className="mt-2 space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                    {detail.application.degrees.map((d, i) => (
                      <li key={i}>
                        • {d.title} — {d.institution} ({d.year})
                      </li>
                    ))}
                    {detail.application.previousHospitals.map((h, i) => (
                      <li key={`h-${i}`}>
                        • {h.hospitalName} — {h.role} ({h.duration})
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-semibold">Preferred OPD Shifts</h3>
                  <ul className="mt-2 space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                    {detail.application.preferredSchedule.map((s, i) => (
                      <li key={i}>
                        • {WEEKDAY_NAMES[s.dayOfWeek]} ({s.label}): {s.startTime} – {s.endTime}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <h3 className="text-sm font-semibold">Private Verification Documents (Admin Only)</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {detail.privateDocuments.degreeDocs.map((doc, idx) => (
                    <a
                      key={idx}
                      href={doc.signedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      <span>Degree: {doc.label}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                  <a
                    href={detail.privateDocuments.licenseDocUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    <span>Medical License</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={detail.privateDocuments.cnicFrontUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    <span>CNIC Front</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={detail.privateDocuments.cnicBackUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    <span>CNIC Back</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  {detail.privateDocuments.experienceDocs.map((doc, idx) => (
                    <a
                      key={`exp-${idx}`}
                      href={doc.signedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      <span>Exp: {doc.label}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>

              {detail.application.status !== 'APPROVED' && (
                <div className="space-y-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => reviewMutation.mutate({ status: 'DOCUMENT_REVIEW' })}
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium dark:border-zinc-700"
                    >
                      Mark Under Document Review
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                    <input
                      placeholder="Specify which document needs re-upload..."
                      value={changesNote}
                      onChange={(e) => setChangesNote(e.target.value)}
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        reviewMutation.mutate({
                          status: 'CHANGES_REQUESTED',
                          changesRequestedNote: changesNote,
                        })
                      }
                      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                    >
                      Request Changes
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                    <input
                      type="datetime-local"
                      value={interviewDate}
                      onChange={(e) => setInterviewDate(e.target.value)}
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <input
                      placeholder="Interview room / instructions"
                      value={interviewNotes}
                      onChange={(e) => setInterviewNotes(e.target.value)}
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        reviewMutation.mutate({
                          status: 'INTERVIEW_SCHEDULED',
                          interviewDate,
                          interviewNotes,
                        })
                      }
                      className="rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300"
                    >
                      Schedule Interview
                    </button>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3 dark:border-emerald-900 dark:bg-emerald-950/20">
                    <h3 className="text-sm font-semibold">Approve &amp; Hire Doctor</h3>
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400">
                          Room / Cabin #
                        </label>
                        <input
                          value={roomNumber}
                          onChange={(e) => setRoomNumber(e.target.value)}
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400">
                          Final Fee
                        </label>
                        <input
                          type="number"
                          value={consultationFee}
                          onChange={(e) => setConsultationFee(Number(e.target.value))}
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400">
                          Doctor Share (%)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={feeSplitPercent}
                          onChange={(e) => setFeeSplitPercent(Number(e.target.value))}
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400">
                          Slot Gap (mins, hidden)
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={60}
                          value={slotIntervalMins}
                          onChange={(e) => setSlotIntervalMins(Number(e.target.value))}
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex gap-2">
                        <input
                          placeholder="Rejection reason..."
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            reviewMutation.mutate({ status: 'REJECTED', adminNotes: rejectReason })
                          }
                          className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-medium text-rose-700 dark:border-rose-800 dark:text-rose-300"
                        >
                          Reject
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={approveMutation.isPending}
                        onClick={() => approveMutation.mutate()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-zinc-950"
                      >
                        {approveMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Approve &amp; Activate Doctor</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
