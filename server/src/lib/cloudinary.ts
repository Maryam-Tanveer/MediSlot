import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export interface UploadSignatureParams {
  folder: string;
  deliveryType?: 'upload' | 'authenticated';
}

/**
 * Generates signed upload parameters so the browser can upload directly to Cloudinary
 * without passing files through Vercel's 4.5MB serverless body limit.
 */
export function createCloudinaryUploadSignature({
  folder,
  deliveryType = 'authenticated',
}: UploadSignatureParams) {
  const timestamp = Math.round(Date.now() / 1000);
  const paramsToSign: Record<string, string | number> = {
    folder,
    timestamp,
    type: deliveryType,
  };

  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    process.env.CLOUDINARY_API_SECRET || ''
  );

  return {
    timestamp,
    signature,
    folder,
    type: deliveryType,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
  };
}

/**
 * Generates a backend-signed delivery URL for private authenticated Cloudinary assets.
 */
export function createAuthenticatedAssetUrl(
  publicId: string,
  resourceType: 'image' | 'raw' = 'image'
) {
  return cloudinary.url(publicId, {
    resource_type: resourceType,
    type: 'authenticated',
    sign_url: true,
    secure: true,
  });
}

export { cloudinary };
