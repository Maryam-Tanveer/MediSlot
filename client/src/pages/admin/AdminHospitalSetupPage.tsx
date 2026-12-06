import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Megaphone, Package, Plus, UserCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';
import { adminNavItems } from '../../lib/navigation';

interface DeptItem {
  id: string;
  name: string;
  description: string | null;
  _count: { doctors: number };
}

interface PackageItem {
  id: string;
  name: string;
  price: number;
  includedItems: string[];
}

interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  severity: string;
  isActive: boolean;
}

interface DoctorItem {
  id: string;
  fullName: string;
  roomNumber: string;
  consultationFee: number;
  feeSplitPercent: number;
  licenseExpiry: string;
  isActive: boolean;
  department: { id: string; name: string };
}

interface LeaveItem {
  id: string;
  date: string;
  reason: string | null;
  doctor: { id: string; fullName: string; departmentId: string; department: { name: string } };
  backupDoctor: { id: string; fullName: string; roomNumber: string } | null;
}

export function AdminHospitalSetupPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');

  const [pkgName, setPkgName] = useState('');
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgPrice, setPkgPrice] = useState(3000);
  const [pkgItems, setPkgItems] = useState('Specialist Consultation, Vitals Screening');

  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');

  const [backupChoice, setBackupChoice] = useState<Record<string, string>>({});

  const { data: departments } = useQuery({
    queryKey: ['admin-departments'],
    queryFn: async () => (await api.get<{ departments: DeptItem[] }>('/admin/departments')).data.departments,
  });

  const { data: packages } = useQuery({
    queryKey: ['admin-packages'],
    queryFn: async () => (await api.get<{ packages: PackageItem[] }>('/admin/packages')).data.packages,
  });

  const { data: announcements } = useQuery({
    queryKey: ['admin-announcements'],
    queryFn: async () =>
      (await api.get<{ announcements: AnnouncementItem[] }>('/admin/announcements')).data.announcements,
  });

  const { data: doctors } = useQuery({
    queryKey: ['admin-doctors'],
    queryFn: async () => (await api.get<{ doctors: DoctorItem[] }>('/admin/doctors')).data.doctors,
  });

  const { data: leaves } = useQuery({
    queryKey: ['admin-leaves'],
    queryFn: async () => (await api.get<{ leaves: LeaveItem[] }>('/admin/leaves')).data.leaves,
  });

  const createDeptMutation = useMutation({
    mutationFn: async () => {
      await api.post('/admin/departments', { name: deptName, description: deptDesc });
    },
    onSuccess: async () => {
      setDeptName('');
      setDeptDesc('');
      await queryClient.invalidateQueries({ queryKey: ['admin-departments'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const createPkgMutation = useMutation({
    mutationFn: async () => {
      await api.post('/admin/packages', {
        name: pkgName,
        description: pkgDesc,
        price: pkgPrice,
        includedItems: pkgItems
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
    },
    onSuccess: async () => {
      setPkgName('');
      setPkgDesc('');
      await queryClient.invalidateQueries({ queryKey: ['admin-packages'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const createAnnMutation = useMutation({
    mutationFn: async () => {
      await api.post('/admin/announcements', {
        title: annTitle,
        message: annMessage,
        severity: 'INFO',
      });
    },
    onSuccess: async () => {
      setAnnTitle('');
      setAnnMessage('');
      await queryClient.invalidateQueries({ queryKey: ['admin-announcements'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const toggleAnnMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/admin/announcements/${id}/toggle`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['admin-announcements'] }),
  });

  const toggleDoctorActiveMutation = useMutation({
    mutationFn: async (doc: DoctorItem) =>
      api.put(`/admin/doctors/${doc.id}`, { isActive: !doc.isActive }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['admin-doctors'] }),
  });

  const assignBackupMutation = useMutation({
    mutationFn: async ({ leaveId, backupDoctorId }: { leaveId: string; backupDoctorId: string }) =>
      api.patch(`/admin/leaves/${leaveId}/backup`, { backupDoctorId }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['admin-leaves'] }),
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const handleSubmit = (fn: () => void) => (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    fn();
  };

  return (
    <AppShell title="Hospital Setup" navItems={adminNavItems}>
      <div className="space-y-6">
        {error && (
          <div className="rounded-lg border border-light-rose/30 bg-light-rose-container px-4 py-2.5 text-sm font-medium text-light-on-rose-container dark:border-dark-rose/30 dark:bg-dark-rose-container dark:text-dark-on-rose-container">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-light-outline bg-light-surface-card p-5 dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-center gap-2.5 border-b border-light-outline pb-3 dark:border-dark-outline">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                <Building2 className="h-4 w-4" />
              </div>
              <h2 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
                Departments
              </h2>
            </div>
            <form onSubmit={handleSubmit(() => createDeptMutation.mutate())} className="mt-4 flex flex-wrap gap-2">
              <input
                required
                placeholder="Department name"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                className="min-w-[140px] flex-1 rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
              />
              <input
                placeholder="Short description"
                value={deptDesc}
                onChange={(e) => setDeptDesc(e.target.value)}
                className="min-w-[140px] flex-1 rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary transition-colors hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
            <div className="mt-4 divide-y divide-light-outline text-sm dark:divide-dark-outline">
              {departments?.map((d) => (
                <div key={d.id} className="flex items-center justify-between py-2.5">
                  <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                    {d.name}
                  </span>
                  <span className="rounded bg-light-surface-muted px-2 py-0.5 font-mono text-xs tabular-nums text-light-on-surface-muted dark:bg-dark-surface-muted dark:text-dark-on-surface-muted">
                    {d._count.doctors} doctors
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-light-outline bg-light-surface-card p-5 dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-center gap-2.5 border-b border-light-outline pb-3 dark:border-dark-outline">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-amber-container text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container">
                <Megaphone className="h-4 w-4" />
              </div>
              <h2 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
                Hospital Announcements Banner
              </h2>
            </div>
            <form onSubmit={handleSubmit(() => createAnnMutation.mutate())} className="mt-4 space-y-2.5">
              <div className="flex gap-2">
                <input
                  required
                  placeholder="Title (e.g. Friday OPD Hours)"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  className="flex-1 rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary transition-colors hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
                >
                  Publish
                </button>
              </div>
              <input
                required
                placeholder="Banner message..."
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
              />
            </form>
            <div className="mt-4 divide-y divide-light-outline text-xs dark:divide-dark-outline">
              {announcements?.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="text-light-on-surface dark:text-dark-on-surface">
                    <span className="font-semibold">{a.title}:</span>{' '}
                    <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {a.message}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleAnnMutation.mutate(a.id)}
                    className={`ml-2 shrink-0 rounded-md border px-2.5 py-1 font-medium transition-colors ${
                      a.isActive
                        ? 'border-light-emerald/40 bg-light-emerald-container text-light-on-emerald-container dark:border-dark-emerald/40 dark:bg-dark-emerald-container dark:text-dark-on-emerald-container'
                        : 'border-light-outline bg-light-surface text-light-on-surface-muted dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface-muted'
                    }`}
                  >
                    {a.isActive ? 'Disable' : 'Enable'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-5 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center gap-2.5 border-b border-light-outline pb-3 dark:border-dark-outline">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
              <Package className="h-4 w-4" />
            </div>
            <h2 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
              Preventive Health Packages
            </h2>
          </div>
          <form onSubmit={handleSubmit(() => createPkgMutation.mutate())} className="mt-4 grid gap-2.5 sm:grid-cols-4">
            <input
              required
              placeholder="Package name"
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
            />
            <input
              required
              placeholder="Description"
              value={pkgDesc}
              onChange={(e) => setPkgDesc(e.target.value)}
              className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
            />
            <input
              required
              type="number"
              placeholder="Price"
              value={pkgPrice}
              onChange={(e) => setPkgPrice(Number(e.target.value))}
              className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-sm text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
            />
            <button
              type="submit"
              className="rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary transition-colors hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
            >
              Create Package
            </button>
            <input
              required
              placeholder="Included items (comma separated)"
              value={pkgItems}
              onChange={(e) => setPkgItems(e.target.value)}
              className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm text-light-on-surface outline-none focus:border-light-primary sm:col-span-4 dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface"
            />
          </form>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {packages?.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-light-outline bg-light-surface p-3.5 text-sm dark:border-dark-outline dark:bg-dark-surface"
              >
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                  {p.name}
                </span>
                <span className="font-mono font-semibold tabular-nums text-light-primary dark:text-dark-primary">
                  {formatCurrency(p.price)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-5 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center gap-2.5 border-b border-light-outline pb-3 dark:border-dark-outline">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
              <UserCheck className="h-4 w-4" />
            </div>
            <h2 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
              Active Hospital Doctors &amp; Leave Backup Assignments
            </h2>
          </div>

          <div className="mt-3 divide-y divide-light-outline text-sm dark:divide-dark-outline">
            {doctors?.length ? (
              doctors.map((doc) => (
                <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {doc.fullName}
                    </span>
                    <span className="ml-2 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {doc.department.name} • <span className="font-mono">{doc.roomNumber}</span> •{' '}
                      <span className="font-mono">{formatCurrency(doc.consultationFee)}</span> ({doc.feeSplitPercent}% share)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleDoctorActiveMutation.mutate(doc)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      doc.isActive
                        ? 'border-light-emerald/40 bg-light-emerald-container text-light-on-emerald-container dark:border-dark-emerald/40 dark:bg-dark-emerald-container dark:text-dark-on-emerald-container'
                        : 'border-light-outline bg-light-surface text-light-on-surface-muted dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface-muted'
                    }`}
                  >
                    {doc.isActive ? 'Active (Pause)' : 'Paused (Activate)'}
                  </button>
                </div>
              ))
            ) : (
              <p className="py-4 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No hired doctors yet. Approve an application in Doctor Hiring.
              </p>
            )}
          </div>

          {leaves?.length ? (
            <div className="mt-5 space-y-2.5 border-t border-light-outline pt-4 dark:border-dark-outline">
              <h3 className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                Recent Doctor Leaves
              </h3>
              {leaves.map((lv) => {
                const candidates =
                  doctors?.filter(
                    (d) => d.department.id === lv.doctor.departmentId && d.id !== lv.doctor.id && d.isActive
                  ) || [];
                return (
                  <div
                    key={lv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-light-outline bg-light-surface p-3.5 text-xs dark:border-dark-outline dark:bg-dark-surface"
                  >
                    <div className="text-light-on-surface dark:text-dark-on-surface">
                      <strong>{lv.doctor.fullName}</strong> on{' '}
                      <span className="font-mono">{lv.date.slice(0, 10)}</span>
                      {lv.reason ? ` (${lv.reason})` : ''}
                      {lv.backupDoctor && (
                        <span className="ml-2 font-semibold text-light-primary dark:text-dark-primary">
                          • Backup: {lv.backupDoctor.fullName}
                        </span>
                      )}
                    </div>
                    {!lv.backupDoctor && candidates.length > 0 && (
                      <div className="flex items-center gap-2">
                        <select
                          value={backupChoice[lv.id] || ''}
                          onChange={(e) =>
                            setBackupChoice((prev) => ({ ...prev, [lv.id]: e.target.value }))
                          }
                          className="rounded-lg border border-light-outline bg-light-surface-card px-2.5 py-1.5 text-light-on-surface outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface"
                        >
                          <option value="">Suggest backup doctor</option>
                          {candidates.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.fullName}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            if (backupChoice[lv.id]) {
                              assignBackupMutation.mutate({
                                leaveId: lv.id,
                                backupDoctorId: backupChoice[lv.id],
                              });
                            }
                          }}
                          className="rounded-lg bg-light-primary px-3 py-1.5 font-semibold text-light-on-primary transition-colors hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
                        >
                          Notify Patients
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : null}
        </section>
      </div>
    </AppShell>
  );
}
