import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Search, Star } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PublicHeader } from '../../components/PublicHeader';
import { api } from '../../lib/api';
import { formatCurrency } from '../../lib/globalPrefixes';

interface DoctorItem {
  id: string;
  fullName: string;
  qualifications: string[];
  yearsExperience: number;
  languages: string[];
  conditionsTreated: string[];
  roomNumber: string;
  consultationFee: number;
  isVerified: boolean;
  avgRating: number | null;
  reviewCount: number;
  department: { id: string; name: string };
}

interface DepartmentOption {
  id: string;
  name: string;
}

export function DoctorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const selectedDepartmentId = searchParams.get('departmentId') || '';

  const { data: deptData } = useQuery({
    queryKey: ['public-departments'],
    queryFn: async () => {
      const res = await api.get<{ departments: DepartmentOption[] }>('/public/departments');
      return res.data.departments;
    },
  });

  const { data: doctors, isLoading } = useQuery({
    queryKey: ['public-doctors', selectedDepartmentId, searchParams.get('search') || ''],
    queryFn: async () => {
      const res = await api.get<{ doctors: DoctorItem[] }>('/public/doctors', {
        params: {
          ...(selectedDepartmentId ? { departmentId: selectedDepartmentId } : {}),
          ...(searchParams.get('search') ? { search: searchParams.get('search') } : {}),
        },
      });
      return res.data.doctors;
    },
  });

  const updateFilter = (nextDept: string, nextSearch: string) => {
    const params = new URLSearchParams();
    if (nextDept) params.set('departmentId', nextDept);
    if (nextSearch.trim()) params.set('search', nextSearch.trim());
    setSearchParams(params);
  };

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <PublicHeader />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
        <div className="space-y-1">
          <h1 className="font-headline text-[26px] lg:text-[34px]">Hospital Doctors Directory</h1>
          <p className="text-[15px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
            All listed consultants hold hospital-verified medical degrees and practice in-person.
          </p>
        </div>

        <div className="grid gap-3 rounded-xl border border-light-outline bg-light-surface-card p-4 sm:grid-cols-[1fr_240px_auto] dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-light-on-surface-muted dark:text-dark-on-surface-muted" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search doctor name or condition..."
              className="w-full rounded-lg border border-light-outline bg-light-surface py-2.5 pr-3 pl-9 text-sm outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus:border-dark-primary"
            />
          </div>

          <select
            value={selectedDepartmentId}
            onChange={(e) => updateFilter(e.target.value, searchInput)}
            className="rounded-lg border border-light-outline bg-light-surface px-3 py-2.5 text-sm dark:border-dark-outline dark:bg-dark-surface"
          >
            <option value="">All Departments</option>
            {deptData?.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => updateFilter(selectedDepartmentId, searchInput)}
            className="rounded-lg bg-light-primary px-5 py-2.5 text-sm font-semibold text-light-on-primary transition-opacity hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
          >
            Search
          </button>
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Loading doctors...
          </div>
        ) : doctors?.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doc) => (
              <Link
                key={doc.id}
                to={`/doctors/${doc.id}`}
                className="flex flex-col justify-between rounded-xl border border-light-outline bg-light-surface-card p-6 transition-colors duration-120 hover:border-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:hover:border-dark-primary"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      {doc.isVerified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-light-emerald-container px-2.5 py-0.5 text-[11px] font-medium text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                          <BadgeCheck className="h-3.5 w-3.5" />
                          <span>Verified &amp; Licensed</span>
                        </span>
                      )}
                      <h2 className="text-lg font-semibold">{doc.fullName}</h2>
                      <p className="text-xs text-light-on-primary-container dark:text-dark-primary">
                        {doc.department.name} • <span className="font-mono">{doc.roomNumber}</span>
                      </p>
                    </div>
                    {doc.avgRating && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-light-amber-container px-2.5 py-0.5 font-mono text-xs font-medium text-light-on-amber-container tabular-nums dark:bg-dark-amber-container dark:text-dark-on-amber-container">
                        <Star className="h-3 w-3 fill-current" />
                        {doc.avgRating}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    {doc.qualifications.join(', ')} • {doc.yearsExperience} yrs experience
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {doc.conditionsTreated.slice(0, 3).map((c) => (
                      <span
                        key={c}
                        className="rounded-full bg-light-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-light-on-surface dark:bg-dark-surface-muted dark:text-dark-on-surface"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-light-outline pt-3.5 text-xs dark:border-dark-outline">
                  <span className="font-mono font-semibold tabular-nums">
                    {formatCurrency(doc.consultationFee)}
                  </span>
                  <span className="font-semibold text-light-on-primary-container dark:text-dark-primary">
                    View Profile &amp; Slots →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-light-outline bg-light-surface-card p-10 text-center text-sm text-light-on-surface-muted dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface-muted">
            No doctors matched your filter yet. New doctors appear here once verified by Admin.
          </div>
        )}
      </main>
    </div>
  );
}
