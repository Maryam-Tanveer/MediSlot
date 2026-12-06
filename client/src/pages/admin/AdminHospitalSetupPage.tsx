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
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h2 className="font-semibold">Departments</h2>
            </div>
            <form onSubmit={handleSubmit(() => createDeptMutation.mutate())} className="mt-3 flex gap-2">
              <input
                required
                placeholder="Department name"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              />
              <input
                placeholder="Short description"
                value={deptDesc}
                onChange={(e) => setDeptDesc(e.target.value)}
                className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
            <div className="mt-3 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
              {departments?.map((d) => (
                <div key={d.id} className="flex items-center justify-between py-2">
                  <span>{d.name}</span>
                  <span className="text-xs text-zinc-500">{d._count.doctors} doctors</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h2 className="font-semibold">Hospital Announcements Banner</h2>
            </div>
            <form onSubmit={handleSubmit(() => createAnnMutation.mutate())} className="mt-3 space-y-2">
              <div className="flex gap-2">
                <input
                  required
                  placeholder="Title (e.g. Friday OPD Hours)"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
                >
                  Publish
                </button>
              </div>
              <input
                required
                placeholder="Banner message..."
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              />
            </form>
            <div className="mt-3 divide-y divide-zinc-100 text-xs dark:divide-zinc-800">
              {announcements?.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-semibold">{a.title}:</span> {a.message}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleAnnMutation.mutate(a.id)}
                    className="ml-2 shrink-0 rounded border border-zinc-300 px-2 py-0.5 dark:border-zinc-700"
                  >
                    {a.isActive ? 'Disable' : 'Enable'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2 className="font-semibold">Preventive Health Packages</h2>
          </div>
          <form onSubmit={handleSubmit(() => createPkgMutation.mutate())} className="mt-3 grid gap-2 sm:grid-cols-4">
            <input
              required
              placeholder="Package name"
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
            <input
              required
              placeholder="Description"
              value={pkgDesc}
              onChange={(e) => setPkgDesc(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
            <input
              required
              type="number"
              placeholder="Price"
              value={pkgPrice}
              onChange={(e) => setPkgPrice(Number(e.target.value))}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
            >
              Create Package
            </button>
            <input
              required
              placeholder="Included items (comma separated)"
              value={pkgItems}
              onChange={(e) => setPkgItems(e.target.value)}
              className="sm:col-span-4 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </form>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {packages?.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800"
              >
                <span>{p.name}</span>
                <span className="font-semibold">{formatCurrency(p.price)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2 className="font-semibold">Active Hospital Doctors &amp; Leave Backup Assignments</h2>
          </div>

          <div className="mt-3 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {doctors?.length ? (
              doctors.map((doc) => (
                <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-medium">{doc.fullName}</span>
                    <span className="ml-2 text-xs text-zinc-500">
                      {doc.department.name} • {doc.roomNumber} • {formatCurrency(doc.consultationFee)} (
                      {doc.feeSplitPercent}% share)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleDoctorActiveMutation.mutate(doc)}
                    className="rounded border border-zinc-300 px-2.5 py-1 text-xs dark:border-zinc-700"
                  >
                    {doc.isActive ? 'Active (Pause)' : 'Paused (Activate)'}
                  </button>
                </div>
              ))
            ) : (
              <p className="py-3 text-xs text-zinc-500">
                No hired doctors yet. Approve an application in Doctor Hiring.
              </p>
            )}
          </div>

          {leaves?.length ? (
            <div className="mt-5 space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <h3 className="text-sm font-semibold">Recent Doctor Leaves</h3>
              {leaves.map((lv) => {
                const candidates =
                  doctors?.filter(
                    (d) => d.department.id === lv.doctor.departmentId && d.id !== lv.doctor.id && d.isActive
                  ) || [];
                return (
                  <div
                    key={lv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-950"
                  >
                    <div>
                      <strong>{lv.doctor.fullName}</strong> on {lv.date.slice(0, 10)}
                      {lv.reason ? ` (${lv.reason})` : ''}
                      {lv.backupDoctor && (
                        <span className="ml-2 text-teal-600">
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
                          className="rounded border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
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
                          className="rounded bg-teal-600 px-2.5 py-1 text-white dark:bg-teal-500 dark:text-zinc-950"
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
