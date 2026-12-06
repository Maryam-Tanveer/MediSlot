import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileCheck2, Loader2, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CloudinaryUploader, type UploadedAsset } from '../../components/CloudinaryUploader';
import { PhoneInput } from '../../components/PhoneInput';
import { PublicHeader } from '../../components/PublicHeader';
import { useAuth } from '../../contexts/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { WEEKDAY_NAMES } from '../../lib/navigation';

interface DepartmentOption {
  id: string;
  name: string;
}

interface ApplicationStatusData {
  id: string;
  status:
    | 'SUBMITTED'
    | 'DOCUMENT_REVIEW'
    | 'CHANGES_REQUESTED'
    | 'INTERVIEW_SCHEDULED'
    | 'APPROVED'
    | 'REJECTED';
  fullName: string;
  changesRequestedNote: string | null;
  interviewDate: string | null;
  interviewNotes: string | null;
  adminNotes: string | null;
  department: { id: string; name: string };
}

interface DocRef {
  publicId: string;
  resourceType: 'image' | 'raw';
  label: string;
}

export function CareersApplyPage() {
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const { data: departments } = useQuery({
    queryKey: ['public-departments'],
    queryFn: async () => {
      const res = await api.get<{ departments: DepartmentOption[] }>('/public/departments');
      return res.data.departments;
    },
  });

  const { data: myApp, isLoading: loadingApp } = useQuery({
    queryKey: ['my-doctor-application', user?.id],
    queryFn: async () => {
      const res = await api.get<{ application: ApplicationStatusData | null }>(
        '/doctor-applications/me'
      );
      return res.data.application;
    },
    enabled: Boolean(user && user.role !== 'ADMIN'),
  });

  // Step 1
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '+92 ');
  const [cnic, setCnic] = useState('');
  const [gender, setGender] = useState('Male');
  const [languagesText, setLanguagesText] = useState('English, Urdu');
  const [avatar, setAvatar] = useState<UploadedAsset | null>(null);

  // Step 2
  const [departmentId, setDepartmentId] = useState('');
  const [degrees, setDegrees] = useState([{ title: 'MBBS', institution: '', year: '' }]);
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('');
  const [yearsExperience, setYearsExperience] = useState(3);
  const [previousHospitals, setPreviousHospitals] = useState([
    { hospitalName: '', role: 'Medical Officer', duration: '' },
  ]);

  // Step 3 (Private Cloudinary docs)
  const [degreeDocs, setDegreeDocs] = useState<DocRef[]>([]);
  const [licenseDoc, setLicenseDoc] = useState<UploadedAsset | null>(null);
  const [cnicFront, setCnicFront] = useState<UploadedAsset | null>(null);
  const [cnicBack, setCnicBack] = useState<UploadedAsset | null>(null);
  const [experienceDocs, setExperienceDocs] = useState<DocRef[]>([]);

  // Step 4
  const [bio, setBio] = useState('');
  const [conditionsText, setConditionsText] = useState('');
  const [expectedFee, setExpectedFee] = useState(2000);
  const [preferredSchedule, setPreferredSchedule] = useState([
    { dayOfWeek: 1, label: 'Morning', startTime: '09:00', endTime: '13:00' },
  ]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      const splitList = (val: string) =>
        val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

      if (!licenseDoc || !cnicFront || !cnicBack || degreeDocs.length === 0) {
        throw new Error('Please upload Degree Certificates, Medical License, and CNIC Front & Back.');
      }

      await api.post('/doctor-applications', {
        departmentId,
        fullName,
        phone,
        cnic,
        gender,
        languages: splitList(languagesText),
        avatarUrl: avatar?.secureUrl || null,
        avatarPublicId: avatar?.publicId || null,
        degrees: degrees.filter((d) => d.title.trim() && d.institution.trim()),
        licenseNumber,
        licenseExpiry,
        yearsExperience,
        previousHospitals: previousHospitals.filter((h) => h.hospitalName.trim()),
        degreeDocs,
        licenseDocPublicId: licenseDoc.publicId,
        licenseDocType: licenseDoc.resourceType,
        cnicFrontPublicId: cnicFront.publicId,
        cnicFrontType: cnicFront.resourceType,
        cnicBackPublicId: cnicBack.publicId,
        cnicBackType: cnicBack.resourceType,
        experienceDocs,
        bio,
        conditionsTreated: splitList(conditionsText),
        expectedFee,
        preferredSchedule,
      });
    },
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['my-doctor-application'] });
      await refreshUser();
    },
    onError: (err) => {
      setError(getApiErrorMessage(err, 'Failed to submit application'));
    },
  });

  const reuploadMutation = useMutation({
    mutationFn: async () => {
      await api.put('/doctor-applications/me/reupload', {
        ...(degreeDocs.length ? { degreeDocs } : {}),
        ...(licenseDoc
          ? { licenseDocPublicId: licenseDoc.publicId, licenseDocType: licenseDoc.resourceType }
          : {}),
        ...(cnicFront
          ? { cnicFrontPublicId: cnicFront.publicId, cnicFrontType: cnicFront.resourceType }
          : {}),
        ...(cnicBack
          ? { cnicBackPublicId: cnicBack.publicId, cnicBackType: cnicBack.resourceType }
          : {}),
        ...(experienceDocs.length ? { experienceDocs } : {}),
      });
    },
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['my-doctor-application'] });
    },
    onError: (err) => {
      setError(getApiErrorMessage(err, 'Failed to re-upload documents'));
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    submitMutation.mutate();
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <PublicHeader />

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="mb-6 space-y-1">
          <h1 className="text-2xl font-semibold">Join MediSlot as a Specialist Doctor</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Submit your medical degrees, PMDC/medical license, and experience privately for hospital Admin verification.
          </p>
        </div>

        {!user ? (
          <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="font-semibold">Step 0: Create or Sign In to Your Account First</h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Sign in or register an account to upload your private credentials and track your hiring status. Once approved by Admin, your account upgrades to the Doctor Portal.
            </p>
            <div className="mt-4 flex gap-3">
              <Link
                to="/register"
                className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-zinc-950"
              >
                Register Account
              </Link>
              <Link
                to="/login"
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700"
              >
                Sign In
              </Link>
            </div>
          </div>
        ) : user.role === 'ADMIN' ? (
          <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm dark:border-zinc-800 dark:bg-zinc-900">
            You are signed in as Admin. Review applications in{' '}
            <Link to="/admin/applications" className="font-medium text-teal-600 hover:underline">
              Admin Doctor Hiring
            </Link>
            .
          </div>
        ) : loadingApp ? (
          <div className="py-12 text-center text-sm text-zinc-500">Checking application status...</div>
        ) : myApp && myApp.status !== 'REJECTED' ? (
          <div className="space-y-5 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                <h2 className="text-lg font-semibold">Application Status</h2>
              </div>
              <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                {myApp.status.replace('_', ' ')}
              </span>
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Applicant: <strong>{myApp.fullName}</strong> • Department:{' '}
              <strong>{myApp.department.name}</strong>
            </p>

            {myApp.status === 'INTERVIEW_SCHEDULED' && myApp.interviewDate && (
              <div className="rounded-lg border border-teal-200 bg-teal-50 p-4 text-sm dark:border-teal-900 dark:bg-teal-950/40">
                <p className="font-semibold">In-Person Interview Scheduled</p>
                <p className="mt-1">
                  Date &amp; Time: {new Date(myApp.interviewDate).toLocaleString()}
                </p>
                {myApp.interviewNotes && <p className="mt-1 text-xs">{myApp.interviewNotes}</p>}
              </div>
            )}

            {myApp.status === 'APPROVED' && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm dark:border-emerald-900 dark:bg-emerald-950/40">
                <div className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Approved &amp; Hired!</span>
                </div>
                <p className="mt-1 text-xs">
                  Your Doctor Portal and public profile are active.
                </p>
                <Link
                  to="/doctor"
                  className="mt-3 inline-block rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
                >
                  Open Doctor Portal
                </Link>
              </div>
            )}

            {myApp.status === 'CHANGES_REQUESTED' && (
              <div className="space-y-4 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/40">
                <div>
                  <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                    Admin Requested Document Updates
                  </p>
                  <p className="mt-1 text-xs text-amber-700 dark:text-amber-200">
                    {myApp.changesRequestedNote}
                  </p>
                </div>

                {error && <p className="text-xs text-rose-600">{error}</p>}

                <div className="grid gap-3 sm:grid-cols-2">
                  <CloudinaryUploader
                    purpose="DOCTOR_DOCUMENT"
                    label="Re-upload Degree Certificate (Optional)"
                    onUploaded={(asset) =>
                      setDegreeDocs((prev) => [
                        ...prev,
                        {
                          publicId: asset.publicId,
                          resourceType: asset.resourceType,
                          label: asset.originalFilename,
                        },
                      ])
                    }
                  />
                  <CloudinaryUploader
                    purpose="DOCTOR_DOCUMENT"
                    label="Re-upload Medical License (Optional)"
                    onUploaded={setLicenseDoc}
                  />
                  <CloudinaryUploader
                    purpose="DOCTOR_DOCUMENT"
                    label="Re-upload CNIC Front (Optional)"
                    onUploaded={setCnicFront}
                  />
                  <CloudinaryUploader
                    purpose="DOCTOR_DOCUMENT"
                    label="Re-upload CNIC Back (Optional)"
                    onUploaded={setCnicBack}
                  />
                </div>

                <button
                  type="button"
                  disabled={reuploadMutation.isPending}
                  onClick={() => reuploadMutation.mutate()}
                  className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white dark:bg-teal-500 dark:text-zinc-950"
                >
                  {reuploadMutation.isPending ? 'Submitting...' : 'Submit Updated Documents'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
          >
            {myApp?.status === 'REJECTED' && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                Previous application note: {myApp.adminNotes || 'Not approved.'} You can submit an updated application below.
              </div>
            )}

            <div className="grid grid-cols-4 gap-2 text-center text-xs font-medium">
              {[
                { num: 1, label: '1. Identity' },
                { num: 2, label: '2. Credentials' },
                { num: 3, label: '3. Private Docs' },
                { num: 4, label: '4. Fee & Shifts' },
              ].map((s) => (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setStep(s.num)}
                  className={`rounded-lg border px-2 py-2 transition ${
                    step === s.num
                      ? 'border-teal-600 bg-teal-600 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-zinc-950'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Full Name (with Dr.)</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. Hamza Siddiqui"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <PhoneInput label="Phone" value={phone} onChange={setPhone} required />
                <div>
                  <label className="mb-1.5 block text-sm font-medium">CNIC / National ID</label>
                  <input
                    type="text"
                    required
                    value={cnic}
                    onChange={(e) => setCnic(e.target.value)}
                    placeholder="35202-1234567-1"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium">
                    Languages Spoken (comma separated)
                  </label>
                  <input
                    type="text"
                    value={languagesText}
                    onChange={(e) => setLanguagesText(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <CloudinaryUploader
                    purpose="DOCTOR_AVATAR"
                    accept="image/*"
                    label={
                      avatar ? `Profile Photo Uploaded (${avatar.originalFilename})` : 'Upload Profile Photo (Optional)'
                    }
                    onUploaded={setAvatar}
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">Department</label>
                    <select
                      required
                      value={departmentId}
                      onChange={(e) => setDepartmentId(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      <option value="">Select department</option>
                      {departments?.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">Years of Experience</label>
                    <input
                      type="number"
                      min={0}
                      max={70}
                      value={yearsExperience}
                      onChange={(e) => setYearsExperience(Number(e.target.value))}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      PMDC / Medical License Number
                    </label>
                    <input
                      type="text"
                      required
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                      placeholder="PMDC-44521-P"
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">License Expiry Date</label>
                    <input
                      type="date"
                      required
                      value={licenseExpiry}
                      onChange={(e) => setLicenseExpiry(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Degrees &amp; Qualifications</label>
                    <button
                      type="button"
                      onClick={() =>
                        setDegrees((prev) => [...prev, { title: '', institution: '', year: '' }])
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-600"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Degree
                    </button>
                  </div>
                  {degrees.map((deg, idx) => (
                    <div key={idx} className="grid gap-2 sm:grid-cols-3">
                      <input
                        placeholder="Degree (e.g. FCPS)"
                        value={deg.title}
                        onChange={(e) =>
                          setDegrees((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                          )
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        placeholder="Institution / University"
                        value={deg.institution}
                        onChange={(e) =>
                          setDegrees((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, institution: e.target.value } : item
                            )
                          )
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        placeholder="Passing Year"
                        value={deg.year}
                        onChange={(e) =>
                          setDegrees((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, year: e.target.value } : item))
                          )
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Previous Hospitals (Optional)</label>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviousHospitals((prev) => [
                          ...prev,
                          { hospitalName: '', role: '', duration: '' },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-600"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Hospital
                    </button>
                  </div>
                  {previousHospitals.map((h, idx) => (
                    <div key={idx} className="grid gap-2 sm:grid-cols-3">
                      <input
                        placeholder="Hospital name"
                        value={h.hospitalName}
                        onChange={(e) =>
                          setPreviousHospitals((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, hospitalName: e.target.value } : item
                            )
                          )
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        placeholder="Role / Title"
                        value={h.role}
                        onChange={(e) =>
                          setPreviousHospitals((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, role: e.target.value } : item))
                          )
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        placeholder="Duration (e.g. 2021-2025)"
                        value={h.duration}
                        onChange={(e) =>
                          setPreviousHospitals((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, duration: e.target.value } : item
                            )
                          )
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  All certificates and ID files are stored privately and viewable only by Hospital Admins during verification.
                </p>

                <div>
                  <CloudinaryUploader
                    purpose="DOCTOR_DOCUMENT"
                    label={`Upload Degree Certificate(s) (${degreeDocs.length} uploaded)`}
                    onUploaded={(asset) =>
                      setDegreeDocs((prev) => [
                        ...prev,
                        {
                          publicId: asset.publicId,
                          resourceType: asset.resourceType,
                          label: asset.originalFilename,
                        },
                      ])
                    }
                  />
                  {degreeDocs.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-teal-600">
                      {degreeDocs.map((d, i) => (
                        <li key={i}>✓ {d.label}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <CloudinaryUploader
                  purpose="DOCTOR_DOCUMENT"
                  label={
                    licenseDoc
                      ? `✓ Medical License Uploaded (${licenseDoc.originalFilename})`
                      : 'Upload PMDC / Medical License Document'
                  }
                  onUploaded={setLicenseDoc}
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <CloudinaryUploader
                    purpose="DOCTOR_DOCUMENT"
                    label={cnicFront ? `✓ CNIC Front (${cnicFront.originalFilename})` : 'Upload CNIC Front'}
                    onUploaded={setCnicFront}
                  />
                  <CloudinaryUploader
                    purpose="DOCTOR_DOCUMENT"
                    label={cnicBack ? `✓ CNIC Back (${cnicBack.originalFilename})` : 'Upload CNIC Back'}
                    onUploaded={setCnicBack}
                  />
                </div>

                <CloudinaryUploader
                  purpose="DOCTOR_DOCUMENT"
                  label={`Upload Experience Letters / CV (${experienceDocs.length} uploaded)`}
                  onUploaded={(asset) =>
                    setExperienceDocs((prev) => [
                      ...prev,
                      {
                        publicId: asset.publicId,
                        resourceType: asset.resourceType,
                        label: asset.originalFilename,
                      },
                    ])
                  }
                />
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Professional Bio</label>
                  <textarea
                    rows={3}
                    required
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Describe your clinical experience and patient care focus..."
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Conditions Treated (comma separated)
                    </label>
                    <input
                      type="text"
                      required
                      value={conditionsText}
                      onChange={(e) => setConditionsText(e.target.value)}
                      placeholder="Hypertension, Chest Pain, Arrhythmia"
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Expected Consultation Fee
                    </label>
                    <input
                      type="number"
                      min={100}
                      required
                      value={expectedFee}
                      onChange={(e) => setExpectedFee(Number(e.target.value))}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Preferred OPD Shifts</label>
                    <button
                      type="button"
                      onClick={() =>
                        setPreferredSchedule((prev) => [
                          ...prev,
                          { dayOfWeek: 1, label: 'Evening', startTime: '17:00', endTime: '20:00' },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-600"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Shift
                    </button>
                  </div>
                  {preferredSchedule.map((s, idx) => (
                    <div key={idx} className="grid grid-cols-[1.2fr_1fr_1fr_1fr_auto] gap-2">
                      <select
                        value={s.dayOfWeek}
                        onChange={(e) =>
                          setPreferredSchedule((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, dayOfWeek: Number(e.target.value) } : item
                            )
                          )
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        {WEEKDAY_NAMES.map((day, dIdx) => (
                          <option key={day} value={dIdx}>
                            {day}
                          </option>
                        ))}
                      </select>
                      <input
                        value={s.label}
                        onChange={(e) =>
                          setPreferredSchedule((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                          )
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        type="time"
                        value={s.startTime}
                        onChange={(e) =>
                          setPreferredSchedule((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, startTime: e.target.value } : item
                            )
                          )
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        type="time"
                        value={s.endTime}
                        onChange={(e) =>
                          setPreferredSchedule((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, endTime: e.target.value } : item
                            )
                          )
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      {preferredSchedule.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreferredSchedule((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 text-zinc-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium disabled:opacity-40 dark:border-zinc-700"
              >
                Back
              </button>

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(4, s + 1))}
                  className="rounded-lg bg-teal-600 px-5 py-2 text-sm font-medium text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-zinc-950"
                >
                  Next Step
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-60 dark:bg-teal-500 dark:text-zinc-950"
                >
                  {submitMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Submit Application</span>
                </button>
              )}
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
