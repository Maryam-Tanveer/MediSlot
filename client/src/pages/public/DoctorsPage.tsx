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
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <PublicHeader />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Hospital Doctors Directory</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            All listed doctors hold hospital-verified medical degrees and active licenses.
          </p>
        </div>

        <div className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:grid-cols-[1fr_240px_auto] dark:border-zinc-800 dark:bg-zinc-900">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search doctor name or condition..."
              className="w-full rounded-lg border border-zinc-300 bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-teal-600 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>

          <select
            value={selectedDepartmentId}
            onChange={(e) => updateFilter(e.target.value, searchInput)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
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
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-zinc-950"
          >
            Search
          </button>
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-sm text-zinc-500">Loading doctors...</div>
        ) : doctors?.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doc) => (
              <Link
                key={doc.id}
                to={`/doctors/${doc.id}`}
                className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-teal-500 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h2 className="font-semibold">{doc.fullName}</h2>
                        {doc.isVerified && (
                          <BadgeCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                        )}
                      </div>
                      <p className="text-xs text-teal-600 dark:text-teal-400">
                        {doc.department.name} • {doc.roomNumber}
                      </p>
                    </div>
                    {doc.avgRating && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                        <Star className="h-3 w-3 fill-current" />
                        {doc.avgRating} ({doc.reviewCount})
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                    {doc.qualifications.join(', ')} • {doc.yearsExperience} yrs experience
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {doc.conditionsTreated.slice(0, 3).map((c) => (
                      <span
                        key={c}
                        className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                  <span className="font-semibold">{formatCurrency(doc.consultationFee)}</span>
                  <span className="font-medium text-teal-600 dark:text-teal-400">
                    View Profile &amp; Slots →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
            No doctors matched your filter yet. New doctors appear here once verified by Admin.
          </div>
        )}
      </main>
    </div>
  );
}
