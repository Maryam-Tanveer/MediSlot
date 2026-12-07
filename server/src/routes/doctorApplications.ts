import { ApplicationStatus, UserRole } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticateJWT } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { notifyAllAdmins } from '../services/notificationService.js';

export const doctorApplicationsRouter = Router();

const docRefSchema = z.object({
  publicId: z.string().trim().min(1),
  resourceType: z.enum(['image', 'raw']),
  label: z.string().trim().min(1).max(120),
});

const applicationSchema = z.object({
  departmentId: z.string().min(1, 'Please select a Department (Step 2)'),
  fullName: z.string().trim().min(2, 'Full name is required (Step 1)').max(100),
  phone: z.string().trim().regex(/^\+\d{1,4}\s?\d{6,14}$/, 'Include country code prefix (Step 1)'),
  cnic: z.string().trim().min(5, 'CNIC / National ID is required (Step 1)').max(30),
  gender: z.string().trim().min(1, 'Gender is required (Step 1)').max(30),
  languages: z.array(z.string().trim().min(1)).min(1, 'At least one language is required (Step 1)'),
  avatarUrl: z.string().url().nullable().optional(),
  avatarPublicId: z.string().nullable().optional(),
  degrees: z
    .array(
      z.object({
        title: z.string().trim().min(1, 'Degree title is required (Step 2)'),
        institution: z.string().trim().min(1, 'Degree institution is required (Step 2)'),
        year: z.string().trim().min(2, 'Degree passing year is required (Step 2)'),
      })
    )
    .min(1, 'At least one complete degree (title, institution, year) is required (Step 2)'),
  licenseNumber: z.string().trim().min(3, 'License number is required (Step 2)').max(60),
  licenseExpiry: z.string().min(1, 'License expiry date is required (Step 2)'),
  yearsExperience: z.coerce.number().int().min(0).max(70),
  previousHospitals: z
    .array(
      z.object({
        hospitalName: z.string().trim().min(1, 'Hospital name is required'),
        role: z.string().trim().min(1, 'Role is required'),
        duration: z.string().trim().min(1, 'Duration is required'),
      })
    )
    .default([]),
  degreeDocs: z.array(docRefSchema).min(1, 'At least one degree certificate is required (Step 3)'),
  licenseDocPublicId: z.string().trim().min(1, 'Medical license document is required (Step 3)'),
  licenseDocType: z.enum(['image', 'raw']).default('image'),
  cnicFrontPublicId: z.string().trim().min(1, 'CNIC front document is required (Step 3)'),
  cnicFrontType: z.enum(['image', 'raw']).default('image'),
  cnicBackPublicId: z.string().trim().min(1, 'CNIC back document is required (Step 3)'),
  cnicBackType: z.enum(['image', 'raw']).default('image'),
  experienceDocs: z.array(docRefSchema).default([]),
  bio: z.string().trim().min(20, 'Bio must be at least 20 characters (Step 4)').max(2000),
  conditionsTreated: z
    .array(z.string().trim().min(1))
    .min(1, 'At least one condition treated is required (Step 4)'),
  expectedFee: z.coerce.number().int().min(100, 'Expected fee must be at least 100 (Step 4)'),
  preferredSchedule: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        label: z.string().trim().min(1, 'Shift label is required (Step 4)'),
        startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Shift start time is required (Step 4)'),
        endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Shift end time is required (Step 4)'),
      })
    )
    .min(1, 'At least one OPD shift is required (Step 4)'),
});

doctorApplicationsRouter.use(authenticateJWT);

doctorApplicationsRouter.get('/me', async (req, res) => {
  const application = await prisma.doctorApplication.findUnique({
    where: { userId: req.user!.id },
    include: {
      department: { select: { id: true, name: true } },
    },
  });

  res.json({ application });
});

doctorApplicationsRouter.post('/', validateBody(applicationSchema), async (req, res) => {
  if (req.user!.role === UserRole.ADMIN) {
    throw new AppError(403, 'Admin accounts cannot submit doctor applications');
  }

  const existing = await prisma.doctorApplication.findUnique({
    where: { userId: req.user!.id },
    select: { id: true, status: true },
  });

  if (existing && existing.status !== ApplicationStatus.REJECTED) {
    throw new AppError(409, 'You have already submitted a doctor application');
  }

  const data = req.body as z.infer<typeof applicationSchema>;
  const department = await prisma.department.findFirst({
    where: { id: data.departmentId, isActive: true },
    select: { id: true },
  });

  if (!department) {
    throw new AppError(404, 'Selected department not found');
  }

  const payload = {
    departmentId: data.departmentId,
    status: ApplicationStatus.SUBMITTED,
    fullName: data.fullName,
    phone: data.phone,
    cnic: data.cnic,
    gender: data.gender,
    languages: data.languages,
    avatarUrl: data.avatarUrl || null,
    avatarPublicId: data.avatarPublicId || null,
    degrees: data.degrees,
    licenseNumber: data.licenseNumber,
    licenseExpiry: new Date(data.licenseExpiry),
    yearsExperience: data.yearsExperience,
    previousHospitals: data.previousHospitals,
    degreeDocs: data.degreeDocs,
    licenseDocPublicId: data.licenseDocPublicId,
    licenseDocType: data.licenseDocType,
    cnicFrontPublicId: data.cnicFrontPublicId,
    cnicFrontType: data.cnicFrontType,
    cnicBackPublicId: data.cnicBackPublicId,
    cnicBackType: data.cnicBackType,
    experienceDocs: data.experienceDocs,
    bio: data.bio,
    conditionsTreated: data.conditionsTreated,
    expectedFee: data.expectedFee,
    preferredSchedule: data.preferredSchedule,
    changesRequestedNote: null,
  };

  const application = existing
    ? await prisma.doctorApplication.update({
        where: { id: existing.id },
        data: payload,
      })
    : await prisma.doctorApplication.create({
        data: {
          ...payload,
          userId: req.user!.id,
        },
      });

  await notifyAllAdmins({
    title: 'New Doctor Application',
    body: `${data.fullName} submitted a doctor application for review.`,
    type: 'DOCTOR_APPLICATION',
    link: `/admin/applications`,
  });

  res.status(201).json({ application });
});

doctorApplicationsRouter.put(
  '/me/reupload',
  validateBody(applicationSchema.partial()),
  async (req, res) => {
    const existing = await prisma.doctorApplication.findUnique({
      where: { userId: req.user!.id },
    });

    if (!existing) {
      throw new AppError(404, 'Doctor application not found');
    }

    if (existing.status !== ApplicationStatus.CHANGES_REQUESTED) {
      throw new AppError(400, 'Re-upload is only available when changes are requested');
    }

    const data = req.body as Partial<z.infer<typeof applicationSchema>>;

    const updated = await prisma.doctorApplication.update({
      where: { id: existing.id },
      data: {
        ...(data.departmentId ? { departmentId: data.departmentId } : {}),
        ...(data.fullName ? { fullName: data.fullName } : {}),
        ...(data.phone ? { phone: data.phone } : {}),
        ...(data.cnic ? { cnic: data.cnic } : {}),
        ...(data.licenseNumber ? { licenseNumber: data.licenseNumber } : {}),
        ...(data.licenseExpiry ? { licenseExpiry: new Date(data.licenseExpiry) } : {}),
        ...(data.degrees ? { degrees: data.degrees } : {}),
        ...(data.degreeDocs ? { degreeDocs: data.degreeDocs } : {}),
        ...(data.licenseDocPublicId ? { licenseDocPublicId: data.licenseDocPublicId } : {}),
        ...(data.licenseDocType ? { licenseDocType: data.licenseDocType } : {}),
        ...(data.cnicFrontPublicId ? { cnicFrontPublicId: data.cnicFrontPublicId } : {}),
        ...(data.cnicFrontType ? { cnicFrontType: data.cnicFrontType } : {}),
        ...(data.cnicBackPublicId ? { cnicBackPublicId: data.cnicBackPublicId } : {}),
        ...(data.cnicBackType ? { cnicBackType: data.cnicBackType } : {}),
        ...(data.experienceDocs ? { experienceDocs: data.experienceDocs } : {}),
        ...(data.bio ? { bio: data.bio } : {}),
        status: ApplicationStatus.DOCUMENT_REVIEW,
        changesRequestedNote: null,
      },
    });

    await notifyAllAdmins({
      title: 'Doctor Documents Updated',
      body: `${updated.fullName} re-uploaded requested documents for verification.`,
      type: 'DOCTOR_APPLICATION',
      link: '/admin/applications',
    });

    res.json({ application: updated });
  }
);
