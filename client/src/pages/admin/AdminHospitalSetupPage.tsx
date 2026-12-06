import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Megaphone,
  Package,
  Pencil,
  Plus,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import { PhoneInput } from '../../components/PhoneInput';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';
import { adminNavItems, WEEKDAY_NAMES } from '../../lib/navigation';

interface DeptItem {
  id: string;
  name: string;
  description: string | null;
  _count: { doctors: number };
}

interface PackageItem {
  id: string;
  name: string;
  description: string;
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
  slotIntervalMins?: number;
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
  const [nowMs] = useState(() => Date.now());
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Departments state
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [editingDept, setEditingDept] = useState<DeptItem | null>(null);

  // Packages state
  const [pkgName, setPkgName] = useState('');
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgPrice, setPkgPrice] = useState(3000);
  const [pkgItems, setPkgItems] = useState('Specialist Consultation, Vitals Screening');
  const [editingPkg, setEditingPkg] = useState<PackageItem | null>(null);

  // Announcements state
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');

  // Leave backup state
  const [backupChoice, setBackupChoice] = useState<Record<string, string>>({});

  // Direct Add Doctor modal state
  const [showAddDoc, setShowAddDoc] = useState(false);
  const [docName, setDocName] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [docPassword, setDocPassword] = useState('');
  const [docPhone, setDocPhone] = useState('+92 ');
  const [docDeptId, setDocDeptId] = useState('');
  const [docRoom, setDocRoom] = useState('OPD Room #2');
  const [docFee, setDocFee] = useState(2500);
  const [docSplit, setDocSplit] = useState(80);
  const [docGap, setDocGap] = useState(15);
  const [docLicense, setDocLicense] = useState('');
  const [docLicenseExpiry, setDocLicenseExpiry] = useState('');
  const [docExpYears, setDocExpYears] = useState(5);
  const [docQuals, setDocQuals] = useState('MBBS, FCPS');
  const [docLangs, setDocLangs] = useState('English, Urdu');
  const [docConditions, setDocConditions] = useState('General Consultation');
  const [docBio, setDocBio] = useState('');
  const [docShiftDay, setDocShiftDay] = useState(1);
  const [docShiftStart, setDocShiftStart] = useState('09:00');
  const [docShiftEnd, setDocShiftEnd] = useState('14:00');

  // Edit Doctor modal state
  const [editingDoc, setEditingDoc] = useState<DoctorItem | null>(null);
  const [editDocRoom, setEditDocRoom] = useState('');
  const [editDocFee, setEditDocFee] = useState(2000);
  const [editDocSplit, setEditDocSplit] = useState(80);
  const [editDocGap, setEditDocGap] = useState(15);
  const [editDocExpiry, setEditDocExpiry] = useState('');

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
      if (editingDept) {
        await api.put(`/admin/departments/${editingDept.id}`, {
          name: deptName,
          description: deptDesc,
        });
      } else {
        await api.post('/admin/departments', { name: deptName, description: deptDesc });
      }
    },
    onSuccess: async () => {
      setNotice(editingDept ? 'Department updated.' : 'Department added.');
      setEditingDept(null);
      setDeptName('');
      setDeptDesc('');
      await queryClient.invalidateQueries({ queryKey: ['admin-departments'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const createPkgMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: pkgName,
        description: pkgDesc,
        price: pkgPrice,
        includedItems: pkgItems
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editingPkg) {
        await api.put(`/admin/packages/${editingPkg.id}`, payload);
      } else {
        await api.post('/admin/packages', payload);
      }
    },
    onSuccess: async () => {
      setNotice(editingPkg ? 'Health package updated.' : 'Health package created.');
      setEditingPkg(null);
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
      setNotice('Announcement published.');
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

  const directAddDoctorMutation = useMutation({
    mutationFn: async () => {
      const splitComma = (s: string) =>
        s
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      await api.post('/admin/doctors', {
        fullName: docName,
        email: docEmail,
        password: docPassword,
        phone: docPhone,
        departmentId: docDeptId,
        roomNumber: docRoom,
        consultationFee: docFee,
        feeSplitPercent: docSplit,
        slotIntervalMins: docGap,
        licenseNumber: docLicense,
        licenseExpiry: docLicenseExpiry,
        yearsExperience: docExpYears,
        qualifications: splitComma(docQuals),
        languages: splitComma(docLangs),
        conditionsTreated: splitComma(docConditions),
        bio: docBio,
        shifts: [
          {
            dayOfWeek: docShiftDay,
            label: 'OPD Shift',
            startTime: docShiftStart,
            endTime: docShiftEnd,
          },
        ],
      });
    },
    onSuccess: async () => {
      setError(null);
      setNotice('Doctor account created and published to directory.');
      setShowAddDoc(false);
      setDocName('');
      setDocEmail('');
      setDocPassword('');
      setDocLicense('');
      setDocBio('');
      await queryClient.invalidateQueries({ queryKey: ['admin-doctors'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const updateDoctorMutation = useMutation({
    mutationFn: async () => {
      if (!editingDoc) return;
      await api.put(`/admin/doctors/${editingDoc.id}`, {
        roomNumber: editDocRoom,
        consultationFee: editDocFee,
        feeSplitPercent: editDocSplit,
        slotIntervalMins: editDocGap,
        licenseExpiry: editDocExpiry || undefined,
      });
    },
    onSuccess: async () => {
      setError(null);
      setNotice('Doctor settings updated.');
      setEditingDoc(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-doctors'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const toggleDoctorActiveMutation = useMutation({
    mutationFn: async (doc: DoctorItem) =>
      api.put(`/admin/doctors/${doc.id}`, { isActive: !doc.isActive }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['admin-doctors'] }),
  });

  const assignBackupMutation = useMutation({
    mutationFn: async ({ leaveId, backupDoctorId }: { leaveId: string; backupDoctorId: string }) =>
      api.patch(`/admin/leaves/${leaveId}/backup`, { backupDoctorId }),
    onSuccess: async () => {
      setNotice('Backup doctor suggested and affected patients notified.');
      await queryClient.invalidateQueries({ queryKey: ['admin-leaves'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const handleSubmit = (fn: () => void) => (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    fn();
  };

  const expiringDocsCount =
    doctors?.filter((d) => {
      const days = Math.ceil((new Date(d.licenseExpiry).getTime() - nowMs) / 86400000);
      return d.isActive && days <= 30;
    }).length ?? 0;

  return (
    <AppShell title="Hospital Setup" navItems={adminNavItems}>
      <div className="space-y-6">
        {expiringDocsCount > 0 && (
          <div className="flex items-center gap-2.5 rounded-xl border border-light-amber/40 bg-light-amber-container px-4 py-3 text-xs font-medium text-light-on-amber-container dark:border-dark-amber/40 dark:bg-dark-amber-container dark:text-dark-on-amber-container">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>License Expiry Alert:</strong> {expiringDocsCount} active doctor(s) have medical licenses expiring within 30 days.
            </span>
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

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-light-outline bg-light-surface-card p-5 dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                  <Building2 className="h-4 w-4" />
                </div>
                <h2 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
                  Departments
                </h2>
              </div>
              {editingDept && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDept(null);
                    setDeptName('');
                    setDeptDesc('');
                  }}
                  className="text-xs font-medium text-light-on-surface-muted hover:underline dark:text-dark-on-surface-muted"
                >
                  Cancel Edit
                </button>
              )}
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
                <Plus className="h-3.5 w-3.5" /> {editingDept ? 'Update' : 'Add'}
              </button>
            </form>
            <div className="mt-4 divide-y divide-light-outline text-sm dark:divide-dark-outline">
              {departments?.map((d) => (
                <div key={d.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                      {d.name}
                    </span>
                    {d.description && (
                      <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {d.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-light-surface-muted px-2 py-0.5 font-mono text-xs tabular-nums text-light-on-surface-muted dark:bg-dark-surface-muted dark:text-dark-on-surface-muted">
                      {d._count.doctors} doctors
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDept(d);
                        setDeptName(d.name);
                        setDeptDesc(d.description || '');
                      }}
                      className="rounded p-1 text-light-on-surface-muted hover:text-light-primary dark:text-dark-on-surface-muted dark:hover:text-dark-primary"
                      title="Edit Department"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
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
          <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                <Package className="h-4 w-4" />
              </div>
              <h2 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
                Preventive Health Packages
              </h2>
            </div>
            {editingPkg && (
              <button
                type="button"
                onClick={() => {
                  setEditingPkg(null);
                  setPkgName('');
                  setPkgDesc('');
                  setPkgPrice(3000);
                }}
                className="text-xs font-medium text-light-on-surface-muted hover:underline dark:text-dark-on-surface-muted"
              >
                Cancel Edit
              </button>
            )}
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
              {editingPkg ? 'Update Package' : 'Create Package'}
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
                <div className="flex items-center gap-2.5">
                  <span className="font-mono font-semibold tabular-nums text-light-primary dark:text-dark-primary">
                    {formatCurrency(p.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPkg(p);
                      setPkgName(p.name);
                      setPkgDesc(p.description || '');
                      setPkgPrice(p.price);
                      setPkgItems(p.includedItems.join(', '));
                    }}
                    className="rounded p-1 text-light-on-surface-muted hover:text-light-primary dark:text-dark-on-surface-muted dark:hover:text-dark-primary"
                    title="Edit Package"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-5 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline pb-3 dark:border-dark-outline">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                <UserCheck className="h-4 w-4" />
              </div>
              <h2 className="font-headline text-base font-normal text-light-on-surface dark:text-dark-on-surface">
                Active Hospital Doctors &amp; Leave Backup Assignments
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowAddDoc(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary px-3.5 py-2 text-xs font-semibold text-light-on-primary transition-opacity hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Direct Add Doctor</span>
            </button>
          </div>

          <div className="mt-3 divide-y divide-light-outline text-sm dark:divide-dark-outline">
            {doctors?.length ? (
              doctors.map((doc) => {
                const daysLeft = Math.ceil((new Date(doc.licenseExpiry).getTime() - nowMs) / 86400000);
                return (
                  <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                          {doc.fullName}
                        </span>
                        {daysLeft <= 30 && (
                          <span className="rounded bg-light-amber-container px-2 py-0.5 font-mono text-[10px] font-semibold text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container">
                            License {daysLeft <= 0 ? 'Expired' : `exp ${daysLeft}d`}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {doc.department.name} • <span className="font-mono">{doc.roomNumber}</span> •{' '}
                        <span className="font-mono">{formatCurrency(doc.consultationFee)}</span> ({doc.feeSplitPercent}% share)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDoc(doc);
                          setEditDocRoom(doc.roomNumber);
                          setEditDocFee(doc.consultationFee);
                          setEditDocSplit(doc.feeSplitPercent);
                          setEditDocGap(doc.slotIntervalMins || 15);
                          setEditDocExpiry(doc.licenseExpiry.slice(0, 10));
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-light-outline px-2.5 py-1.5 text-xs font-medium hover:bg-light-surface-muted dark:border-dark-outline dark:hover:bg-dark-surface-muted"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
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
                  </div>
                );
              })
            ) : (
              <p className="py-4 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No hired doctors yet. Approve an application in Doctor Hiring or use Direct Add Doctor.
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

      {/* Direct Add Doctor Modal */}
      {showAddDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <form
            onSubmit={handleSubmit(() => directAddDoctorMutation.mutate())}
            className="my-8 w-full max-w-2xl space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-6 shadow-xl dark:border-dark-outline dark:bg-dark-surface-card"
          >
            <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
              <h3 className="font-headline text-lg font-normal">Direct Add Specialist Doctor</h3>
              <button
                type="button"
                onClick={() => setShowAddDoc(false)}
                className="rounded p-1 hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <input
                required
                placeholder="Full Name (Dr. ...)"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm dark:border-dark-outline dark:bg-dark-surface"
              />
              <input
                required
                type="email"
                placeholder="Doctor Login Email"
                value={docEmail}
                onChange={(e) => setDocEmail(e.target.value)}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm dark:border-dark-outline dark:bg-dark-surface"
              />
              <input
                required
                type="password"
                minLength={8}
                placeholder="Initial Password (8+ chars)"
                value={docPassword}
                onChange={(e) => setDocPassword(e.target.value)}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm dark:border-dark-outline dark:bg-dark-surface"
              />
              <PhoneInput value={docPhone} onChange={setDocPhone} required />
              <select
                required
                value={docDeptId}
                onChange={(e) => setDocDeptId(e.target.value)}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm dark:border-dark-outline dark:bg-dark-surface"
              >
                <option value="">Select Department</option>
                {departments?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="OPD Room # (e.g. Room 204)"
                value={docRoom}
                onChange={(e) => setDocRoom(e.target.value)}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm dark:border-dark-outline dark:bg-dark-surface"
              />
              <input
                required
                type="number"
                placeholder="Fee (PKR)"
                value={docFee}
                onChange={(e) => setDocFee(Number(e.target.value))}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-sm dark:border-dark-outline dark:bg-dark-surface"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="number"
                  min={1}
                  max={100}
                  placeholder="Split %"
                  value={docSplit}
                  onChange={(e) => setDocSplit(Number(e.target.value))}
                  className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-sm dark:border-dark-outline dark:bg-dark-surface"
                />
                <input
                  required
                  type="number"
                  min={5}
                  max={60}
                  placeholder="Slot gap (m)"
                  value={docGap}
                  onChange={(e) => setDocGap(Number(e.target.value))}
                  className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-sm dark:border-dark-outline dark:bg-dark-surface"
                />
              </div>
              <input
                required
                placeholder="Medical License #"
                value={docLicense}
                onChange={(e) => setDocLicense(e.target.value)}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-sm dark:border-dark-outline dark:bg-dark-surface"
              />
              <div>
                <label className="mb-1 block text-[11px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  License Expiry Date
                </label>
                <input
                  required
                  type="date"
                  value={docLicenseExpiry}
                  onChange={(e) => setDocLicenseExpiry(e.target.value)}
                  className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-1.5 font-mono text-sm dark:border-dark-outline dark:bg-dark-surface"
                />
              </div>
              <input
                required
                placeholder="Qualifications (comma separated)"
                value={docQuals}
                onChange={(e) => setDocQuals(e.target.value)}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm dark:border-dark-outline dark:bg-dark-surface"
              />
              <input
                required
                type="number"
                min={0}
                placeholder="Years experience"
                value={docExpYears}
                onChange={(e) => setDocExpYears(Number(e.target.value))}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-sm dark:border-dark-outline dark:bg-dark-surface"
              />
              <input
                required
                placeholder="Languages (comma separated)"
                value={docLangs}
                onChange={(e) => setDocLangs(e.target.value)}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm dark:border-dark-outline dark:bg-dark-surface"
              />
              <input
                required
                placeholder="Conditions treated (comma separated)"
                value={docConditions}
                onChange={(e) => setDocConditions(e.target.value)}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm dark:border-dark-outline dark:bg-dark-surface"
              />
              <textarea
                required
                minLength={10}
                rows={2}
                placeholder="Doctor short bio..."
                value={docBio}
                onChange={(e) => setDocBio(e.target.value)}
                className="rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm sm:col-span-2 dark:border-dark-outline dark:bg-dark-surface"
              />
              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <select
                  value={docShiftDay}
                  onChange={(e) => setDocShiftDay(Number(e.target.value))}
                  className="rounded-lg border border-light-outline bg-light-surface px-2.5 py-2 text-xs dark:border-dark-outline dark:bg-dark-surface"
                >
                  {WEEKDAY_NAMES.map((d, i) => (
                    <option key={d} value={i}>
                      Initial Shift: {d}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={docShiftStart}
                  onChange={(e) => setDocShiftStart(e.target.value)}
                  className="rounded-lg border border-light-outline bg-light-surface px-2.5 py-2 font-mono text-xs dark:border-dark-outline dark:bg-dark-surface"
                />
                <input
                  type="time"
                  value={docShiftEnd}
                  onChange={(e) => setDocShiftEnd(e.target.value)}
                  className="rounded-lg border border-light-outline bg-light-surface px-2.5 py-2 font-mono text-xs dark:border-dark-outline dark:bg-dark-surface"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddDoc(false)}
                className="rounded-lg border border-light-outline px-4 py-2 text-xs font-semibold dark:border-dark-outline"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={directAddDoctorMutation.isPending}
                className="rounded-lg bg-light-primary px-5 py-2 text-xs font-semibold text-light-on-primary disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
              >
                {directAddDoctorMutation.isPending ? 'Creating...' : 'Create & Publish Doctor'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Doctor Settings Modal */}
      {editingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSubmit(() => updateDoctorMutation.mutate())}
            className="w-full max-w-md space-y-4 rounded-xl border border-light-outline bg-light-surface-card p-6 shadow-xl dark:border-dark-outline dark:bg-dark-surface-card"
          >
            <div className="flex items-center justify-between border-b border-light-outline pb-3 dark:border-dark-outline">
              <h3 className="font-headline text-lg font-normal">
                Edit {editingDoc.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="rounded p-1 hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="mb-1 block font-semibold">Room / Cabin #</label>
                <input
                  required
                  value={editDocRoom}
                  onChange={(e) => setEditDocRoom(e.target.value)}
                  className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-sm dark:border-dark-outline dark:bg-dark-surface"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Consultation Fee</label>
                <input
                  required
                  type="number"
                  value={editDocFee}
                  onChange={(e) => setEditDocFee(Number(e.target.value))}
                  className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-sm dark:border-dark-outline dark:bg-dark-surface"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Doctor Share (%)</label>
                <input
                  required
                  type="number"
                  min={1}
                  max={100}
                  value={editDocSplit}
                  onChange={(e) => setEditDocSplit(Number(e.target.value))}
                  className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-sm dark:border-dark-outline dark:bg-dark-surface"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Slot Gap (mins, hidden)</label>
                <input
                  required
                  type="number"
                  min={5}
                  max={60}
                  value={editDocGap}
                  onChange={(e) => setEditDocGap(Number(e.target.value))}
                  className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-sm dark:border-dark-outline dark:bg-dark-surface"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">License Expiry</label>
                <input
                  type="date"
                  value={editDocExpiry}
                  onChange={(e) => setEditDocExpiry(e.target.value)}
                  className="w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2 font-mono text-sm dark:border-dark-outline dark:bg-dark-surface"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="rounded-lg border border-light-outline px-4 py-2 text-xs font-semibold dark:border-dark-outline"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateDoctorMutation.isPending}
                className="rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary disabled:opacity-50 dark:bg-dark-primary dark:text-dark-on-primary"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
