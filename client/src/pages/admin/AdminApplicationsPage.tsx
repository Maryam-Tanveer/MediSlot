import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ExternalLink, FileCheck2, Loader2, ShieldAlert } from 'lucide-react';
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
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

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

  const filteredApps = (apps || []).filter((app) => {
    const matchesStatus = statusFilter === 'ALL' || app.status === statusFilter;
    const q = searchText.trim().toLowerCase();
    if (!q) return matchesStatus;
    return (
      matchesStatus &&
      (app.fullName.toLowerCase().includes(q) ||
        app.department.name.toLowerCase().includes(q) ||
        app.licenseNumber.toLowerCase().includes(q))
    );
  });

  return (
    <AppShell title="Doctor Hiring & Verification" navItems={adminNavItems}>
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-light-outline bg-light-surface-card p-5 lg:col-span-4 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center justify-between gap-2.5 border-b border-light-outline pb-3 dark:border-dark-outline">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                <FileCheck2 className="h-4 w-4" />
              </div>
              <h1 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
                Doctor Applications ({filteredApps.length})
              </h1>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search name / license..."
              className="rounded-lg border border-light-outline bg-light-surface px-2.5 py-1.5 text-xs outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-light-outline bg-light-surface px-2.5 py-1.5 text-xs outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface"
            >
              <option value="ALL">All Statuses</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="DOCUMENT_REVIEW">Doc Review</option>
              <option value="CHANGES_REQUESTED">Changes Req</option>
              <option value="INTERVIEW_SCHEDULED">Interview</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          {isLoading ? (
            <p className="py-6 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Loading applications...
            </p>
          ) : filteredApps.length ? (
            <div className="mt-4 space-y-2.5">
              {filteredApps.map((app) => {
                const statusTone =
                  app.status === 'APPROVED'
                    ? 'bg-light-emerald-container text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container'
                    : app.status === 'REJECTED'
                      ? 'bg-light-rose-container text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container'
                      : 'bg-light-amber-container text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container';
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(app.id);
                      setFeedback(null);
                      setError(null);
                    }}
                    className={`w-full rounded-lg border p-3.5 text-left text-sm transition-colors ${
                      selectedId === app.id
                        ? 'border-light-primary bg-light-primary-container/40 dark:border-dark-primary dark:bg-dark-primary-container/30'
                        : 'border-light-outline bg-light-surface hover:border-light-primary/50 dark:border-dark-outline dark:bg-dark-surface'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                        {app.fullName}
                      </span>
                      <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium ${statusTone}`}>
                        {app.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {app.department.name} • <span className="font-mono">{app.licenseNumber}</span>
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              No applications yet.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 lg:col-span-8 dark:border-dark-outline dark:bg-dark-surface-card">
          {!selectedId ? (
            <p className="py-16 text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Select a doctor application on the left to inspect private credentials and verify.
            </p>
          ) : loadingDetail || !detail ? (
            <p className="py-16 text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Loading application details...
            </p>
          ) : (
            <div className="space-y-6">
              {feedback && (
                <div className="flex items-center gap-2 rounded-lg border border-light-emerald/30 bg-light-emerald-container px-4 py-2.5 text-sm font-medium text-light-on-emerald-container dark:border-dark-emerald/30 dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}
              {error && (
                <div className="rounded-lg border border-light-rose/30 bg-light-rose-container px-4 py-2.5 text-sm font-medium text-light-on-rose-container dark:border-dark-rose/30 dark:bg-dark-rose-container dark:text-dark-on-rose-container">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-light-outline pb-4 dark:border-dark-outline">
                <div>
                  <h2 className="font-headline text-xl font-normal text-light-on-surface dark:text-dark-on-surface">
                    {detail.application.fullName}
                  </h2>
                  <p className="mt-1 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    {detail.application.department.name} • {detail.application.user.email} •{' '}
                    {detail.application.phone}
                  </p>
                  <p className="mt-1 font-mono text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    CNIC: {detail.application.cnic} • License: {detail.application.licenseNumber} •{' '}
                    Expected Fee: {formatCurrency(detail.application.expectedFee)}
                  </p>
                </div>
                <span className="rounded-full bg-light-primary-container px-3 py-1 font-mono text-xs font-medium text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                  {detail.application.status}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-light-outline bg-light-surface p-4 dark:border-dark-outline dark:bg-dark-surface">
                  <h3 className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Degrees &amp; Experience
                  </h3>
                  <ul className="mt-2 space-y-1 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    {detail.application.degrees.map((d, i) => (
                      <li key={i}>
                        • <span className="font-medium text-light-on-surface dark:text-dark-on-surface">{d.title}</span> — {d.institution} ({d.year})
                      </li>
                    ))}
                    {detail.application.previousHospitals.map((h, i) => (
                      <li key={`h-${i}`}>
                        • {h.hospitalName} — {h.role} ({h.duration})
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-light-outline bg-light-surface p-4 dark:border-dark-outline dark:bg-dark-surface">
                  <h3 className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Preferred OPD Shifts
                  </h3>
                  <ul className="mt-2 space-y-1 font-mono text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    {detail.application.preferredSchedule.map((s, i) => (
                      <li key={i}>
                        • {WEEKDAY_NAMES[s.dayOfWeek]} ({s.label}): {s.startTime} – {s.endTime}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-light-outline bg-light-surface p-4 dark:border-dark-outline dark:bg-dark-surface">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-light-amber dark:text-dark-amber" />
                  <h3 className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Private Verification Documents (Admin Only — Hidden From Patients)
                  </h3>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {detail.privateDocuments.degreeDocs.map((doc, idx) => (
                    <a
                      key={idx}
                      href={doc.signedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-light-outline bg-light-surface-card px-3 py-1.5 text-xs font-medium text-light-on-surface transition-colors hover:border-light-primary hover:text-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:hover:border-dark-primary dark:hover:text-dark-primary"
                    >
                      <span>Degree: {doc.label}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                  <a
                    href={detail.privateDocuments.licenseDocUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-light-outline bg-light-surface-card px-3 py-1.5 text-xs font-medium text-light-on-surface transition-colors hover:border-light-primary hover:text-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:hover:border-dark-primary dark:hover:text-dark-primary"
                  >
                    <span>Medical License</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={detail.privateDocuments.cnicFrontUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-light-outline bg-light-surface-card px-3 py-1.5 text-xs font-medium text-light-on-surface transition-colors hover:border-light-primary hover:text-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:hover:border-dark-primary dark:hover:text-dark-primary"
                  >
                    <span>CNIC Front</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={detail.privateDocuments.cnicBackUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-light-outline bg-light-surface-card px-3 py-1.5 text-xs font-medium text-light-on-surface transition-colors hover:border-light-primary hover:text-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:hover:border-dark-primary dark:hover:text-dark-primary"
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
                      className="inline-flex items-center gap-1.5 rounded-lg border border-light-outline bg-light-surface-card px-3 py-1.5 text-xs font-medium text-light-on-surface transition-colors hover:border-light-primary hover:text-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:hover:border-dark-primary dark:hover:text-dark-primary"
                    >
                      <span>Exp: {doc.label}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>

              {detail.application.status !== 'APPROVED' && (
                <div className="space-y-4 border-t border-light-outline pt-5 dark:border-dark-outline">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => reviewMutation.mutate({ status: 'DOCUMENT_REVIEW' })}
                      className="rounded-lg border border-light-outline bg-light-surface px-3.5 py-2 text-xs font-semibold text-light-on-surface transition-colors hover:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                    >
                      Mark Under Document Review
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                    <input
                      placeholder="Specify which document needs re-upload..."
                      value={changesNote}
                      onChange={(e) => setChangesNote(e.target.value)}
                      className="rounded-lg border border-light-outline bg-light-surface px-3.5 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        reviewMutation.mutate({
                          status: 'CHANGES_REQUESTED',
                          changesRequestedNote: changesNote,
                        })
                      }
                      className="rounded-lg border border-light-amber/40 bg-light-amber-container px-4 py-2 text-xs font-semibold text-light-on-amber-container hover:opacity-90 dark:border-dark-amber/40 dark:bg-dark-amber-container dark:text-dark-on-amber-container"
                    >
                      Request Changes
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                    <input
                      type="datetime-local"
                      value={interviewDate}
                      onChange={(e) => setInterviewDate(e.target.value)}
                      className="rounded-lg border border-light-outline bg-light-surface px-3.5 py-2 font-mono text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                    />
                    <input
                      placeholder="Interview room / instructions"
                      value={interviewNotes}
                      onChange={(e) => setInterviewNotes(e.target.value)}
                      className="rounded-lg border border-light-outline bg-light-surface px-3.5 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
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
                      className="rounded-lg border border-light-primary/30 bg-light-primary-container px-4 py-2 text-xs font-semibold text-light-on-primary-container hover:opacity-90 dark:border-dark-primary/30 dark:bg-dark-primary-container dark:text-dark-on-primary-container"
                    >
                      Schedule Interview
                    </button>
                  </div>

                  <div className="space-y-4 rounded-xl border border-light-emerald/40 bg-light-emerald-container/40 p-5 dark:border-dark-emerald/40 dark:bg-dark-emerald-container/30">
                    <h3 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
                      Approve &amp; Hire Doctor
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          Room / Cabin #
                        </label>
                        <input
                          value={roomNumber}
                          onChange={(e) => setRoomNumber(e.target.value)}
                          className="w-full rounded-lg border border-light-outline bg-light-surface-card px-3 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          Final Fee
                        </label>
                        <input
                          type="number"
                          value={consultationFee}
                          onChange={(e) => setConsultationFee(Number(e.target.value))}
                          className="w-full rounded-lg border border-light-outline bg-light-surface-card px-3 py-2 font-mono text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          Doctor Share (%)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={feeSplitPercent}
                          onChange={(e) => setFeeSplitPercent(Number(e.target.value))}
                          className="w-full rounded-lg border border-light-outline bg-light-surface-card px-3 py-2 font-mono text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          Slot Gap (mins, hidden)
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={60}
                          value={slotIntervalMins}
                          onChange={(e) => setSlotIntervalMins(Number(e.target.value))}
                          className="w-full rounded-lg border border-light-outline bg-light-surface-card px-3 py-2 font-mono text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex gap-2">
                        <input
                          placeholder="Rejection reason..."
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          className="rounded-lg border border-light-outline bg-light-surface-card px-3 py-2 text-xs text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            reviewMutation.mutate({ status: 'REJECTED', adminNotes: rejectReason })
                          }
                          className="rounded-lg border border-light-rose/40 bg-light-rose-container px-3.5 py-2 text-xs font-semibold text-light-on-rose-container hover:opacity-90 dark:border-dark-rose/40 dark:bg-dark-rose-container dark:text-dark-on-rose-container"
                        >
                          Reject
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={approveMutation.isPending}
                        onClick={() => approveMutation.mutate()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-5 py-2.5 text-xs font-semibold text-light-on-primary transition-colors hover:opacity-90 disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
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
