import axios from 'axios';
import { Loader2, Upload } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { api, getApiErrorMessage } from '../lib/api';

export interface UploadedAsset {
  publicId: string;
  resourceType: 'image' | 'raw';
  secureUrl: string;
  originalFilename: string;
}

interface CloudinaryUploaderProps {
  purpose: 'PATIENT_DOCUMENT' | 'DOCTOR_DOCUMENT' | 'DOCTOR_AVATAR';
  accept?: string;
  label?: string;
  onUploaded: (asset: UploadedAsset) => void;
}

interface SignResponse {
  timestamp: number;
  signature: string;
  folder: string;
  type: 'upload' | 'authenticated';
  cloudName: string;
  apiKey: string;
}

export function CloudinaryUploader({
  purpose,
  accept = 'image/*,application/pdf',
  label = 'Upload file (Image or PDF, max 10MB)',
  onUploaded,
}: CloudinaryUploaderProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be under 10MB.');
      return;
    }

    setError(null);
    setIsUploading(true);

    try {
      const { data: sign } = await api.post<SignResponse>('/uploads/sign', { purpose });
      const resourceType: 'image' | 'raw' = file.type === 'application/pdf' ? 'raw' : 'image';

      const formData = new FormData();
      formData.append('file', file);
      formData.append('api_key', sign.apiKey);
      formData.append('timestamp', String(sign.timestamp));
      formData.append('signature', sign.signature);
      formData.append('folder', sign.folder);
      formData.append('type', sign.type);

      const uploadUrl = `https://api.cloudinary.com/v1_1/${sign.cloudName}/${resourceType}/upload`;
      const res = await axios.post<{
        public_id: string;
        secure_url: string;
        original_filename: string;
      }>(uploadUrl, formData);

      onUploaded({
        publicId: res.data.public_id,
        resourceType,
        secureUrl: res.data.secure_url,
        originalFilename: res.data.original_filename || file.name,
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Upload failed. Please check Cloudinary settings.'));
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-700 transition hover:border-teal-500 hover:bg-teal-50/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-teal-500 dark:hover:bg-teal-950/30">
        {isUploading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
            <span>Uploading securely...</span>
          </>
        ) : (
          <>
            <Upload className="h-4 w-4 text-teal-600" />
            <span>{label}</span>
          </>
        )}
        <input
          type="file"
          accept={accept}
          disabled={isUploading}
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
      </label>
      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}
