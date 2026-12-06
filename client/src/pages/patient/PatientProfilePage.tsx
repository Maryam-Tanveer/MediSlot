import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, Loader2, Plus, Trash2, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import { CloudinaryUploader, type UploadedAsset } from '../../components/CloudinaryUploader';
import { PhoneInput } from '../../components/PhoneInput';
import { useAuth } from '../../contexts/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { patientNavItems } from '../../lib/navigation';

interface PatientProfileData {
  id: string;
  phone: string;
  dateOfBirth: string | null;
  gender: string | null;
  bloodGroup: string | null;
  allergies: string[];
  chronicConditions: string[];
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  user: { id: string; email: string; fullName: string; phone: string | null };
}

interface FamilyMemberData {
  id: string;
  fullName: string;
  relation: string;
  bloodGroup: string | null;
  gender: string | null;
}

interface MedicalDocumentData {
  id: string;
  title: string;
  category: string;
  cloudinaryPublicId: string;
  resourceType: 'image' | 'raw';
  uploadedAt: string;
  familyMember: { id: string; fullName: string; relation: string } | null;
}

export function PatientProfilePage() {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();

  const { data: profileData, isLoading: loadingProfile } = useQuery({
    queryKey: ['patient-profile'],
    queryFn: async () => {
      const { data } = await api.get<{ profile: PatientProfileData }>('/patient/profile');
      return data.profile;
    },
  });

  const { data: familyData } = useQuery({
    queryKey: ['patient-family'],
    queryFn: async () => {
      const { data } = await api.get<{ members: FamilyMemberData[] }>('/patient/family');
      return data.members;
    },
  });

  const { data: docsData } = useQuery({
    queryKey: ['patient-documents'],
    queryFn: async () => {
      const { data } = await api.get<{ documents: MedicalDocumentData[] }>('/patient/documents');
      return data.documents;
    },
  });

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+92 ');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [allergiesText, setAllergiesText] = useState('');
  const [chronicText, setChronicText] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('+92 ');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [memberName, setMemberName] = useState('');
  const [memberRelation, setMemberRelation] = useState('');
  const [memberBloodGroup, setMemberBloodGroup] = useState('');

  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<'LAB_REPORT' | 'XRAY' | 'OLD_RX' | 'OTHER'>('LAB_REPORT');
  const [docFamilyId, setDocFamilyId] = useState('');
  const [docError, setDocError] = useState<string | null>(null);

  useEffect(() => {
    if (!profileData) return;
    setFullName(profileData.user.fullName);
    setPhone(profileData.phone || '+92 ');
    setDateOfBirth(profileData.dateOfBirth ? profileData.dateOfBirth.slice(0, 10) : '');
    setGender(profileData.gender || '');
    setBloodGroup(profileData.bloodGroup || '');
    setAllergiesText(profileData.allergies.join(', '));
    setChronicText(profileData.chronicConditions.join(', '));
    setEmergencyName(profileData.emergencyContactName || '');
    setEmergencyPhone(profileData.emergencyContactPhone || '');
  }, [profileData]);

  const updateProfileMutation = useMutation({
    mutationFn: async () => {
      const splitList = (val: string) =>
        val
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);

      await api.put('/patient/profile', {
        fullName,
        phone,
        dateOfBirth: dateOfBirth || null,
        gender: gender || null,
        bloodGroup: bloodGroup || null,
        allergies: splitList(allergiesText),
        chronicConditions: splitList(chronicText),
        emergencyContactName: emergencyName || null,
        emergencyContactPhone: emergencyPhone.trim() || null,
      });
    },
    onSuccess: async () => {
      setProfileError(null);
      setProfileNotice('Medical profile saved.');
      await queryClient.invalidateQueries({ queryKey: ['patient-profile'] });
      await refreshUser();
    },
    onError: (err) => {
      setProfileNotice(null);
      setProfileError(getApiErrorMessage(err, 'Could not update profile'));
    },
  });

  const addFamilyMutation = useMutation({
    mutationFn: async () => {
      await api.post('/patient/family', {
        fullName: memberName,
        relation: memberRelation,
        bloodGroup: memberBloodGroup || null,
      });
    },
    onSuccess: async () => {
      setMemberName('');
      setMemberRelation('');
      setMemberBloodGroup('');
      await queryClient.invalidateQueries({ queryKey: ['patient-family'] });
    },
  });

  const deleteFamilyMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/patient/family/${id}`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['patient-family'] }),
  });

  const saveDocumentMutation = useMutation({
    mutationFn: async (asset: UploadedAsset) => {
      await api.post('/patient/documents', {
        title: docTitle.trim() || asset.originalFilename,
        category: docCategory,
        familyMemberId: docFamilyId || null,
        cloudinaryPublicId: asset.publicId,
        resourceType: asset.resourceType,
      });
    },
    onSuccess: async () => {
      setDocTitle('');
      setDocError(null);
      await queryClient.invalidateQueries({ queryKey: ['patient-documents'] });
    },
    onError: (err) => setDocError(getApiErrorMessage(err, 'Could not save document')),
  });

  const deleteDocumentMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/patient/documents/${id}`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['patient-documents'] }),
  });

  const openSignedDocument = async (doc: MedicalDocumentData) => {
    try {
      const { data } = await api.get<{ url: string }>('/uploads/signed-url', {
        params: { publicId: doc.cloudinaryPublicId, resourceType: doc.resourceType },
      });
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setDocError(getApiErrorMessage(err, 'Unable to open document'));
    }
  };

  const handleProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateProfileMutation.mutate();
  };

  const handleAddFamily = (e: FormEvent) => {
    e.preventDefault();
    if (!memberName.trim() || !memberRelation.trim()) return;
    addFamilyMutation.mutate();
  };

  const inputCls =
    'w-full rounded-lg border border-light-outline bg-light-surface px-3 py-2.5 text-sm outline-none focus:border-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus:border-dark-primary';

  return (
    <AppShell title="Medical Profile" navItems={patientNavItems}>
      <div className="space-y-6">
        <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
          <h1 className="font-headline text-2xl">Personal &amp; Medical Details</h1>
          <p className="mt-1 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Allergies and chronic conditions alert your doctor during hospital consultations.
          </p>

          {loadingProfile ? (
            <div className="py-8 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Loading profile...
            </div>
          ) : (
            <form onSubmit={handleProfileSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
              {profileNotice && (
                <div className="sm:col-span-2 rounded-lg bg-light-emerald-container px-3.5 py-2.5 text-sm font-medium text-light-on-emerald-container dark:bg-dark-emerald-container dark:text-dark-on-emerald-container">
                  {profileNotice}
                </div>
              )}
              {profileError && (
                <div className="sm:col-span-2 rounded-lg bg-light-rose-container px-3.5 py-2.5 text-sm font-medium text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
                  {profileError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold">Full name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputCls}
                />
              </div>

              <PhoneInput label="Phone number" value={phone} onChange={setPhone} required />

              <div>
                <label className="mb-1.5 block text-xs font-semibold">Date of birth</label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Gender</label>
                  <select value={gender} onChange={(e) => setGender(e.target.value)} className={inputCls}>
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Blood group</label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Select</option>
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">
                  Allergies (comma separated)
                </label>
                <input
                  type="text"
                  value={allergiesText}
                  onChange={(e) => setAllergiesText(e.target.value)}
                  placeholder="Penicillin, Peanuts"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">
                  Chronic conditions (comma separated)
                </label>
                <input
                  type="text"
                  value={chronicText}
                  onChange={(e) => setChronicText(e.target.value)}
                  placeholder="Diabetes, Hypertension"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">Emergency contact name</label>
                <input
                  type="text"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                  placeholder="Contact person"
                  className={inputCls}
                />
              </div>

              <PhoneInput
                id="emergencyPhone"
                label="Emergency contact phone"
                value={emergencyPhone}
                onChange={setEmergencyPhone}
              />

              <div className="flex justify-end pt-2 sm:col-span-2">
                <button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-light-primary px-4 py-2.5 text-sm font-semibold text-light-on-primary transition-opacity hover:opacity-90 disabled:opacity-60 dark:bg-dark-primary dark:text-dark-on-primary"
                >
                  {updateProfileMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Save Medical Profile</span>
                </button>
              </div>
            </form>
          )}
        </section>

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-light-on-primary-container dark:text-dark-primary" />
            <h2 className="font-title text-lg font-semibold">Family Members / Dependents</h2>
          </div>

          <form onSubmit={handleAddFamily} className="mt-4 grid gap-3 sm:grid-cols-4">
            <input
              type="text"
              placeholder="Full name"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              className={inputCls}
            />
            <input
              type="text"
              placeholder="Relation (e.g. Mother, Son)"
              value={memberRelation}
              onChange={(e) => setMemberRelation(e.target.value)}
              className={inputCls}
            />
            <select
              value={memberBloodGroup}
              onChange={(e) => setMemberBloodGroup(e.target.value)}
              className={inputCls}
            >
              <option value="">Blood group (optional)</option>
              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={addFamilyMutation.isPending}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-light-outline bg-light-surface px-3 py-2 text-xs font-semibold hover:bg-light-surface-muted dark:border-dark-outline dark:bg-dark-surface dark:hover:bg-dark-surface-muted"
            >
              <Plus className="h-4 w-4" />
              <span>Add Member</span>
            </button>
          </form>

          <div className="mt-4 divide-y divide-light-outline dark:divide-dark-outline">
            {familyData?.length ? (
              familyData.map((member) => (
                <div key={member.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <span className="font-medium">{member.fullName}</span>
                    <span className="ml-2 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      ({member.relation}
                      {member.bloodGroup ? ` • ${member.bloodGroup}` : ''})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteFamilyMutation.mutate(member.id)}
                    className="rounded-lg p-1.5 text-light-on-surface-muted hover:bg-light-rose-container hover:text-light-on-rose-container dark:text-dark-on-surface-muted dark:hover:bg-dark-rose-container dark:hover:text-dark-on-rose-container"
                    title="Remove member"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            ) : (
              <p className="py-3 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No family members added yet.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-light-outline bg-light-surface-card p-6 dark:border-dark-outline dark:bg-dark-surface-card">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-light-on-primary-container dark:text-dark-primary" />
            <h2 className="font-title text-lg font-semibold">
              Private Medical Documents &amp; Old Reports
            </h2>
          </div>
          <p className="mt-1 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Uploaded privately to Cloudinary; only you and doctors you visit can access them.
          </p>

          {docError && (
            <div className="mt-3 rounded-lg bg-light-rose-container px-3 py-2 text-xs font-medium text-light-on-rose-container dark:bg-dark-rose-container dark:text-dark-on-rose-container">
              {docError}
            </div>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Document title (e.g. CBC Blood Report)"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className={inputCls}
            />
            <select
              value={docCategory}
              onChange={(e) =>
                setDocCategory(e.target.value as 'LAB_REPORT' | 'XRAY' | 'OLD_RX' | 'OTHER')
              }
              className={inputCls}
            >
              <option value="LAB_REPORT">Lab Report</option>
              <option value="XRAY">X-Ray / Scan</option>
              <option value="OLD_RX">Previous Prescription</option>
              <option value="OTHER">Other</option>
            </select>
            <select
              value={docFamilyId}
              onChange={(e) => setDocFamilyId(e.target.value)}
              className={inputCls}
            >
              <option value="">For: Myself</option>
              {familyData?.map((m) => (
                <option key={m.id} value={m.id}>
                  For: {m.fullName} ({m.relation})
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3">
            <CloudinaryUploader
              purpose="PATIENT_DOCUMENT"
              label="Upload Report or Scan (PDF / Image)"
              onUploaded={(asset) => saveDocumentMutation.mutate(asset)}
            />
          </div>

          <div className="mt-4 divide-y divide-light-outline dark:divide-dark-outline">
            {docsData?.length ? (
              docsData.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <span className="font-medium">{doc.title}</span>
                    <span className="ml-2 text-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {doc.category}
                      {doc.familyMember ? ` • ${doc.familyMember.fullName}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openSignedDocument(doc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-light-outline px-2.5 py-1 text-xs font-semibold hover:bg-light-surface-muted dark:border-dark-outline dark:hover:bg-dark-surface-muted"
                    >
                      <span>View</span>
                      <ExternalLink className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDocumentMutation.mutate(doc.id)}
                      className="rounded-lg p-1.5 text-light-on-surface-muted hover:bg-light-rose-container hover:text-light-on-rose-container dark:text-dark-on-surface-muted dark:hover:bg-dark-rose-container dark:hover:text-dark-on-rose-container"
                      title="Delete document"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-3 text-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No medical documents uploaded yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
