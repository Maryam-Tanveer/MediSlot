import { UserRole } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import {
  createAuthenticatedAssetUrl,
  createCloudinaryUploadSignature,
} from '../lib/cloudinary.js';
import { prisma } from '../lib/prisma.js';
import { authenticateJWT } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';

export const uploadsRouter = Router();

const signUploadSchema = z.object({
  purpose: z.enum(['PATIENT_DOCUMENT', 'DOCTOR_DOCUMENT', 'DOCTOR_AVATAR']),
});

const FOLDER_MAP = {
  PATIENT_DOCUMENT: {
    folder: 'medislot/patient-documents',
    deliveryType: 'authenticated' as const,
  },
  DOCTOR_DOCUMENT: {
    folder: 'medislot/doctor-credentials',
    deliveryType: 'authenticated' as const,
  },
  DOCTOR_AVATAR: {
    folder: 'medislot/doctor-avatars',
    deliveryType: 'upload' as const,
  },
};

function applicationContainsPublicId(
  app: {
    licenseDocPublicId: string;
    cnicFrontPublicId: string;
    cnicBackPublicId: string;
    degreeDocs: unknown;
    experienceDocs: unknown;
  },
  publicId: string
): boolean {
  if (
    app.licenseDocPublicId === publicId ||
    app.cnicFrontPublicId === publicId ||
    app.cnicBackPublicId === publicId
  ) {
    return true;
  }

  const listArrays = [app.degreeDocs, app.experienceDocs];
  for (const list of listArrays) {
    if (Array.isArray(list)) {
      const matched = list.some(
        (item) =>
          typeof item === 'object' &&
          item !== null &&
          'publicId' in item &&
          (item as { publicId?: string }).publicId === publicId
      );
      if (matched) return true;
    }
  }
  return false;
}

uploadsRouter.post(
  '/sign',
  authenticateJWT,
  validateBody(signUploadSchema),
  (req, res) => {
    const { purpose } = req.body as z.infer<typeof signUploadSchema>;
    if (purpose === 'PATIENT_DOCUMENT' && req.user!.role === UserRole.DOCTOR) {
      throw new AppError(403, 'Doctors cannot upload patient documents here');
    }

    const config = FOLDER_MAP[purpose];
    const signed = createCloudinaryUploadSignature({
      folder: `${config.folder}/${req.user!.id}`,
      deliveryType: config.deliveryType,
    });

    res.json(signed);
  }
);

uploadsRouter.get('/signed-url', authenticateJWT, async (req, res) => {
  const publicId = String(req.query.publicId || '').trim();
  const resourceType = req.query.resourceType === 'raw' ? 'raw' : 'image';

  if (!publicId) {
    throw new AppError(400, 'publicId query parameter is required');
  }

  const user = req.user!;

  if (user.role === UserRole.ADMIN) {
    res.json({ url: createAuthenticatedAssetUrl(publicId, resourceType) });
    return;
  }

  // Check if asset belongs to a patient medical document
  const medicalDoc = await prisma.medicalDocument.findFirst({
    where: { cloudinaryPublicId: publicId },
    select: { patientId: true },
  });

  if (medicalDoc) {
    if (user.role === UserRole.PATIENT && medicalDoc.patientId === user.patientId) {
      res.json({ url: createAuthenticatedAssetUrl(publicId, resourceType) });
      return;
    }

    if (user.role === UserRole.DOCTOR && user.doctorId) {
      const hasAppointment = await prisma.appointment.findFirst({
        where: {
          doctorId: user.doctorId,
          patientId: medicalDoc.patientId,
        },
        select: { id: true },
      });
      if (hasAppointment) {
        res.json({ url: createAuthenticatedAssetUrl(publicId, resourceType) });
        return;
      }
    }
  }

  // Allow doctor applicant to view their own submitted credentials
  const ownApplication = await prisma.doctorApplication.findUnique({
    where: { userId: user.id },
    select: {
      licenseDocPublicId: true,
      cnicFrontPublicId: true,
      cnicBackPublicId: true,
      degreeDocs: true,
      experienceDocs: true,
    },
  });

  if (ownApplication && applicationContainsPublicId(ownApplication, publicId)) {
    res.json({ url: createAuthenticatedAssetUrl(publicId, resourceType) });
    return;
  }

  throw new AppError(403, 'You are not authorized to view this document');
});
