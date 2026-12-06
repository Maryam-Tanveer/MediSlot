import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, Loader2, Plus, Trash2, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import { CloudinaryUploader, type UploadedAsset } from '../../components/CloudinaryUploader';
import { PhoneInput } from '../../components/PhoneInput';
import { useAuth } from '../../contexts/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { patientNavItems } from './PatientDashboardPage';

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
    mutationFn: async (id: string) => {
      await api.delete(`/patient/family/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['patient-family'] });
    },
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
    onError: (err) => {
      setDocError(getApiErrorMessage(err, 'Could not save document'));
    },
  });

  const deleteDocumentMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/patient/documents/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['patient-documents'] });
    },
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

  return (
    <AppShell title="Medical Profile" navItems={patientNavItems}>
      <div className="space-y-6">
        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-lg font-semibold">Personal &amp; Medical Details</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Allergies and chronic conditions alert your doctor during hospital consultations.
          </p>

          {loadingProfile ? (
            <div className="py-8 text-sm text-zinc-500">Loading profile...</div>
          ) : (
            <form onSubmit={handleProfileSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
              {profileNotice && (
                <div className="sm:col-span-2 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-sm text-teal-800 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300">
                  {profileNotice}
                </div>
              )}
              {profileError && (
                <div className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                  {profileError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>

              <PhoneInput label="Phone number" value={phone} onChange={setPhone} required />

              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Date of birth
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Blood group
                  </label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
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
                <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Allergies (comma separated)
                </label>
                <input
                  type="text"
                  value={allergiesText}
                  onChange={(e) => setAllergiesText(e.target.value)}
                  placeholder="Penicillin, Peanuts"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Chronic conditions (comma separated)
                </label>
                <input
                  type="text"
                  value={chronicText}
                  onChange={(e) => setChronicText(e.target.value)}
                  placeholder="Diabetes, Hypertension"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Emergency contact name
                </label>
                <input
                  type="text"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                  placeholder="Contact person"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>

              <PhoneInput
                id="emergencyPhone"
                label="Emergency contact phone"
                value={emergencyPhone}
                onChange={setEmergencyPhone}
              />

              <div className="sm:col-span-2 flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-700 disabled:opacity-60 dark:bg-teal-500 dark:text-zinc-950"
                >
                  {updateProfileMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Save Medical Profile</span>
                </button>
              </div>
            </form>
          )}
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <h2 className="text-lg font-semibold">Family Members / Dependents</h2>
          </div>

          <form onSubmit={handleAddFamily} className="mt-4 grid gap-3 sm:grid-cols-4">
            <input
              type="text"
              placeholder="Full name"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
            <input
              type="text"
              placeholder="Relation (e.g. Mother, Son)"
              value={memberRelation}
              onChange={(e) => setMemberRelation(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
            <select
              value={memberBloodGroup}
              onChange={(e) => setMemberBloodGroup(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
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
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:bg-zinc-800"
            >
              <Plus className="h-4 w-4" />
              <span>Add Member</span>
            </button>
          </form>

          <div className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800">
            {familyData?.length ? (
              familyData.map((member) => (
                <div key={member.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <span className="font-medium">{member.fullName}</span>
                    <span className="ml-2 text-zinc-500 dark:text-zinc-400">
                      ({member.relation}
                      {member.bloodGroup ? ` • ${member.bloodGroup}` : ''})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteFamilyMutation.mutate(member.id)}
                    className="rounded p-1.5 text-zinc-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                    title="Remove member"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            ) : (
              <p className="py-3 text-sm text-zinc-500 dark:text-zinc-400">
                No family members added yet.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <h2 className="text-lg font-semibold">Private Medical Documents &amp; Old Reports</h2>
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Uploaded privately to Cloudinary; only you and doctors you visit can access them.
          </p>

          {docError && (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              {docError}
            </div>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Document title (e.g. CBC Blood Report)"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
            <select
              value={docCategory}
              onChange={(e) =>
                setDocCategory(e.target.value as 'LAB_REPORT' | 'XRAY' | 'OLD_RX' | 'OTHER')
              }
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="LAB_REPORT">Lab Report</option>
              <option value="XRAY">X-Ray / Scan</option>
              <option value="OLD_RX">Previous Prescription</option>
              <option value="OTHER">Other</option>
            </select>
            <select
              value={docFamilyId}
              onChange={(e) => setDocFamilyId(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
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

          <div className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800">
            {docsData?.length ? (
              docsData.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <span className="font-medium">{doc.title}</span>
                    <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                      {doc.category}
                      {doc.familyMember ? ` • ${doc.familyMember.fullName}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openSignedDocument(doc)}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      <span>View</span>
                      <ExternalLink className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDocumentMutation.mutate(doc.id)}
                      className="rounded p-1.5 text-zinc-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      title="Delete document"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-3 text-sm text-zinc-500 dark:text-zinc-400">
                No medical documents uploaded yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
