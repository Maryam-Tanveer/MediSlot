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

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '+92 ');
  const [cnic, setCnic] = useState('');
  const [gender, setGender] = useState('Male');
  const [languagesText, setLanguagesText] = useState('English, Urdu');
  const [avatar, setAvatar] = useState<UploadedAsset | null>(null);

  const [departmentId, setDepartmentId] = useState('');
  const [degrees, setDegrees] = useState([{ title: 'MBBS', institution: '', year: '' }]);
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('');
  const [yearsExperience, setYearsExperience] = useState(3);
  const [previousHospitals, setPreviousHospitals] = useState([
    { hospitalName: '', role: 'Medical Officer', duration: '' },
  ]);

  const [degreeDocs, setDegreeDocs] = useState<DocRef[]>([]);
  const [licenseDoc, setLicenseDoc] = useState<UploadedAsset | null>(null);
  const [cnicFront, setCnicFront] = useState<UploadedAsset | null>(null);
  const [cnicBack, setCnicBack] = useState<UploadedAsset | null>(null);
  const [experienceDocs, setExperienceDocs] = useState<DocRef[]>([]);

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
        degrees: degrees.filter(
          (d) => d.title.trim() && d.institution.trim() && d.year.trim().length >= 2
        ),
        licenseNumber,
        licenseExpiry,
        yearsExperience,
        previousHospitals: previousHospitals.filter(
          (h) => h.hospitalName.trim() && h.role.trim() && h.duration.trim()
        ),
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
    onError: (err) => setError(getApiErrorMessage(err, 'Failed to submit application')),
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
    onError: (err) => setError(getApiErrorMessage(err, 'Failed to re-upload documents')),
  });

  const handleNextStep = () => {
    setError(null);
    if (step === 1) {
      if (fullName.trim().length < 2) {
        setError('Step 1: Full Name (with Dr.) is required.');
        return;
      }
      if (!/^\+\d{1,4}\s?\d{6,14}$/.test(phone.trim())) {
        setError('Step 1: Enter a valid phone number with country code.');
        return;
      }
      if (cnic.trim().length < 5) {
        setError('Step 1: CNIC / National ID is required.');
        return;
      }
    }
    if (step === 2) {
      if (!departmentId) {
        setError('Step 2: Please select your medical Department.');
        return;
      }
      if (licenseNumber.trim().length < 3) {
        setError('Step 2: PMDC / Medical License Number is required.');
        return;
      }
      if (!licenseExpiry) {
        setError('Step 2: License Expiry Date is required.');
        return;
      }
      const validDegrees = degrees.filter(
        (d) => d.title.trim() && d.institution.trim() && d.year.trim().length >= 2
      );
      if (validDegrees.length === 0) {
        setError('Step 2: Complete at least one Degree (Title, Institution, and Passing Year).');
        return;
      }
      const partialHospital = previousHospitals.find(
        (h) =>
          (h.hospitalName.trim() || h.duration.trim()) &&
          (!h.hospitalName.trim() || !h.role.trim() || !h.duration.trim())
      );
      if (partialHospital) {
        setError(
          'Step 2: Complete Hospital Name, Role, and Duration for Previous Hospitals (or leave Hospital Name empty).'
        );
        return;
      }
    }
    if (step === 3) {
      if (degreeDocs.length === 0 || !licenseDoc || !cnicFront || !cnicBack) {
        setError('Step 3: Please upload Degree Certificate(s), Medical License, and CNIC Front & Back.');
        return;
      }
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!departmentId || !licenseNumber.trim() || !licenseExpiry || cnic.trim().length < 5) {
      setError('Some required details in Step 1 or Step 2 are incomplete. Please review earlier steps.');
      return;
    }
    const validDegrees = degrees.filter(
      (d) => d.title.trim() && d.institution.trim() && d.year.trim().length >= 2
    );
    if (validDegrees.length === 0) {
      setError('Step 2: Each degree needs Title, Institution, and Passing Year (e.g. 2018).');
      return;
    }
    if (bio.trim().length < 20) {
      setError('Step 4: Professional Bio must be at least 20 characters.');
      return;
    }
    submitMutation.mutate();
  };

  const inputCls =
    'w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2.5 text-sm outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus:border-dark-primary';

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <PublicHeader />

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="mb-6 space-y-1">
          <h1 className="font-headline text-[26px] lg:text-[34px]">
            Join MediSlot as a Specialist Doctor
          </h1>
          <p className="text-[15px] text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Submit your medical degrees, PMDC/medical license, and experience privately for hospital Admin verification.
          </p>
        </div>

        {!user ? (
          <div className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
            <h2 className="font-title text-lg font-semibold">
              Step 0: Create or Sign In to Your Account First
            </h2>
            <p className="mt-1 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Sign in or register an account to upload your private credentials and track your hiring status. Once approved by Admin, your account upgrades to the Doctor Portal.
            </p>
            <div className="mt-4 flex gap-3">
              <Link
                to="/register?role=doctor"
                className="rounded-lg bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary"
              >
                Register Account
              </Link>
              <Link
                to="/login?portal=doctor"
                className="rounded-lg border border-light-outline px-4 py-2 text-sm font-semibold dark:border-dark-outline"
              >
                Sign In
              </Link>
            </div>
          </div>
        ) : user.role === 'ADMIN' ? (
          <div className="rounded-xl border border-light-outline bg-light-surface-card p-6 text-sm dark:border-dark-outline dark:bg-dark-surface-card">
            You are signed in as Admin. Review applications in{' '}
            <Link
              to="/admin/applications"
              className="font-semibold text-light-on-primary-container hover:underline dark:text-dark-primary"
            >
              Admin Doctor Hiring
            </Link>
            .
          </div>
        ) : loadingApp ? (
          <div className="py-12 text-center text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Checking application status...
          </div>
        ) : myApp && myApp.status !== 'REJECTED' ? (
          <div className="space-y-5 rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-light-on-primary-container dark:text-dark-primary" />
                <h2 className="font-title text-lg font-semibold">Application Status Tracker</h2>
              </div>
              <span className="rounded-full bg-light-primary-container px-3 py-1 text-xs font-semibold text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                {myApp.status.replace('_', ' ')}
              </span>
            </div>

            <p className="text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Applicant: <strong className="text-light-on-surface dark:text-dark-on-surface">{myApp.fullName}</strong>{' '}
              • Department:{' '}
              <strong className="text-light-on-surface dark:text-dark-on-surface">
                {myApp.department.name}
              </strong>
            </p>

            {myApp.status === 'INTERVIEW_SCHEDULED' && myApp.interviewDate && (
              <div className="rounded-lg bg-light-primary-container p-4 text-sm text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                <p className="font-semibold">In-Person Interview Scheduled</p>
                <p className="mt-1 font-mono text-xs">
                  Date &amp; Time: {new Date(myApp.interviewDate).toLocaleString()}
                </p>
                {myApp.interviewNotes && <p className="mt-1 text-xs">{myApp.interviewNotes}</p>}
              </div>
            )}

            {myApp.status === 'APPROVED' && (
              <div className="rounded-lg bg-light-emerald-container p-4 text-sm text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Approved &amp; Hired!</span>
                </div>
                <p className="mt-1 text-xs">Your Doctor Portal and public profile are active.</p>
                <Link
                  to="/doctor"
                  className="mt-3 inline-block rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary"
                >
                  Open Doctor Portal
                </Link>
              </div>
            )}

            {myApp.status === 'CHANGES_REQUESTED' && (
              <div className="space-y-4 rounded-lg bg-light-amber-container p-4 text-light-on-amber-container dark:bg-dark-amber-container dark:text-dark-on-amber-container">
                <div>
                  <p className="text-sm font-semibold">Admin Requested Document Updates</p>
                  <p className="mt-1 text-xs">{myApp.changesRequestedNote}</p>
                </div>

                {error && <p className="text-xs font-semibold">{error}</p>}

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
                  className="rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary"
                >
                  {reuploadMutation.isPending ? 'Submitting...' : 'Submit Updated Documents'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card"
          >
            {myApp?.status === 'REJECTED' && (
              <div className="rounded-lg bg-light-rose-container p-3 text-xs text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
                Previous application note: {myApp.adminNotes || 'Not approved.'} You can submit an updated application below.
              </div>
            )}

            <div className="grid grid-cols-4 gap-2 text-center text-xs font-semibold">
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
                  className={`rounded-lg border px-2 py-2.5 transition-colors duration-120 ${
                    step === s.num
                      ? 'border-light-primary bg-light-primary-container text-light-on-primary-container dark:border-dark-primary dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                      : 'border-light-outline bg-light-surface text-light-on-surface-muted dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface-muted'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="rounded-lg bg-light-rose-container px-3.5 py-2.5 text-xs font-medium text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
                {error}
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Full Name (with Dr.)</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. Hamza Siddiqui"
                    className={inputCls}
                  />
                </div>
                <PhoneInput label="Phone" value={phone} onChange={setPhone} required />
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">CNIC / National ID</label>
                  <input
                    type="text"
                    required
                    value={cnic}
                    onChange={(e) => setCnic(e.target.value)}
                    placeholder="35202-1234567-1"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Gender</label>
                  <select value={gender} onChange={(e) => setGender(e.target.value)} className={inputCls}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold">
                    Languages Spoken (comma separated)
                  </label>
                  <input
                    type="text"
                    value={languagesText}
                    onChange={(e) => setLanguagesText(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <CloudinaryUploader
                    purpose="DOCTOR_AVATAR"
                    accept="image/*"
                    label={
                      avatar
                        ? `Profile Photo Uploaded (${avatar.originalFilename})`
                        : 'Upload Profile Photo (Optional)'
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
                    <label className="mb-1.5 block text-xs font-semibold">Department</label>
                    <select
                      required
                      value={departmentId}
                      onChange={(e) => setDepartmentId(e.target.value)}
                      className={inputCls}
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
                    <label className="mb-1.5 block text-xs font-semibold">Years of Experience</label>
                    <input
                      type="number"
                      min={0}
                      max={70}
                      value={yearsExperience}
                      onChange={(e) => setYearsExperience(Number(e.target.value))}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">
                      PMDC / Medical License Number
                    </label>
                    <input
                      type="text"
                      required
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                      placeholder="PMDC-44521-P"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">License Expiry Date</label>
                    <input
                      type="date"
                      required
                      value={licenseExpiry}
                      onChange={(e) => setLicenseExpiry(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold">Degrees &amp; Qualifications</label>
                    <button
                      type="button"
                      onClick={() =>
                        setDegrees((prev) => [...prev, { title: '', institution: '', year: '' }])
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-light-on-primary-container dark:text-dark-primary"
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
                        className={inputCls}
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
                        className={inputCls}
                      />
                      <input
                        placeholder="Passing Year"
                        value={deg.year}
                        onChange={(e) =>
                          setDegrees((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, year: e.target.value } : item))
                          )
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold">Previous Hospitals (Optional)</label>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviousHospitals((prev) => [
                          ...prev,
                          { hospitalName: '', role: '', duration: '' },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-light-on-primary-container dark:text-dark-primary"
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
                        className={inputCls}
                      />
                      <input
                        placeholder="Role / Title"
                        value={h.role}
                        onChange={(e) =>
                          setPreviousHospitals((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, role: e.target.value } : item))
                          )
                        }
                        className={inputCls}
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
                        className={inputCls}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <p className="rounded-lg bg-light-primary-container p-3 text-xs text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
                  All certificates and ID files are uploaded privately via Cloudinary and viewable only by Hospital Admins during verification.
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
                    <ul className="mt-2 space-y-1 text-xs font-medium text-light-on-emerald-container dark:text-dark-on-emerald-container">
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
                    label={
                      cnicFront ? `✓ CNIC Front (${cnicFront.originalFilename})` : 'Upload CNIC Front'
                    }
                    onUploaded={setCnicFront}
                  />
                  <CloudinaryUploader
                    purpose="DOCTOR_DOCUMENT"
                    label={
                      cnicBack ? `✓ CNIC Back (${cnicBack.originalFilename})` : 'Upload CNIC Back'
                    }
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
                  <label className="mb-1.5 block text-xs font-semibold">Professional Bio</label>
                  <textarea
                    rows={3}
                    required
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Describe your clinical experience and patient care focus..."
                    className={inputCls}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">
                      Conditions Treated (comma separated)
                    </label>
                    <input
                      type="text"
                      required
                      value={conditionsText}
                      onChange={(e) => setConditionsText(e.target.value)}
                      placeholder="Hypertension, Chest Pain, Arrhythmia"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">
                      Expected Consultation Fee
                    </label>
                    <input
                      type="number"
                      min={100}
                      required
                      value={expectedFee}
                      onChange={(e) => setExpectedFee(Number(e.target.value))}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold">Preferred OPD Shifts</label>
                    <button
                      type="button"
                      onClick={() =>
                        setPreferredSchedule((prev) => [
                          ...prev,
                          { dayOfWeek: 1, label: 'Evening', startTime: '17:00', endTime: '20:00' },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-light-on-primary-container dark:text-dark-primary"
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
                        className="rounded-lg border border-light-outline bg-light-surface px-2 py-2 text-xs dark:border-dark-outline dark:bg-dark-surface"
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
                        className="rounded-lg border border-light-outline bg-light-surface px-2 py-2 text-xs dark:border-dark-outline dark:bg-dark-surface"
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
                        className="rounded-lg border border-light-outline bg-light-surface px-2 py-2 font-mono text-xs dark:border-dark-outline dark:bg-dark-surface"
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
                        className="rounded-lg border border-light-outline bg-light-surface px-2 py-2 font-mono text-xs dark:border-dark-outline dark:bg-dark-surface"
                      />
                      {preferredSchedule.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreferredSchedule((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 text-light-on-surface-muted hover:text-rose dark:text-dark-on-surface-muted"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-light-outline pt-4 dark:border-dark-outline">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="rounded-lg border border-light-outline px-4 py-2 text-sm font-semibold disabled:opacity-40 dark:border-dark-outline"
              >
                Back
              </button>

              {step < 4 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="rounded-lg bg-light-primary px-5 py-2 text-sm font-semibold text-light-on-primary transition-opacity hover:opacity-90 dark:bg-dark-primary dark:text-dark-on-primary"
                >
                  Next Step
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-light-primary px-5 py-2 text-sm font-semibold text-light-on-primary transition-opacity hover:opacity-90 disabled:opacity-60 dark:bg-dark-primary dark:text-dark-on-primary"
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
