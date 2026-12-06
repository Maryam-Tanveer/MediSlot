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
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-light-outline bg-light-surface px-4 py-3 text-xs font-semibold text-light-on-surface transition-colors duration-120 hover:border-light-primary hover:bg-light-primary-container/50 dark:border-dark-outline dark:bg-dark-surface dark:text-dark-on-surface dark:hover:border-dark-primary dark:hover:bg-dark-primary-container/40">
        {isUploading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-light-primary dark:text-dark-primary" />
            <span>Uploading securely...</span>
          </>
        ) : (
          <>
            <Upload className="h-4 w-4 text-light-on-primary-container dark:text-dark-primary" />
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
      {error && (
        <p className="text-xs text-light-on-rose-container dark:text-dark-on-rose-container">
          {error}
        </p>
      )}
    </div>
  );
}
