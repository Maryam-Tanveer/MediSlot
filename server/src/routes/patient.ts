import { UserRole } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';

export const patientRouter = Router();

patientRouter.use(authenticateJWT, requireRole(UserRole.PATIENT));

const phoneRegex = /^\+\d{1,4}\s?\d{6,14}$/;

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(phoneRegex, 'Include country code prefix'),
  dateOfBirth: z.string().nullable().optional(),
  gender: z.string().trim().max(30).nullable().optional(),
  bloodGroup: z.string().trim().max(10).nullable().optional(),
  allergies: z.array(z.string().trim().min(1)).default([]),
  chronicConditions: z.array(z.string().trim().min(1)).default([]),
  emergencyContactName: z.string().trim().max(100).nullable().optional(),
  emergencyContactPhone: z
    .string()
    .trim()
    .regex(phoneRegex, 'Include country code prefix')
    .nullable()
    .optional()
    .or(z.literal('')),
});

const familyMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  relation: z.string().trim().min(2).max(40),
  dateOfBirth: z.string().nullable().optional(),
  gender: z.string().trim().max(30).nullable().optional(),
  bloodGroup: z.string().trim().max(10).nullable().optional(),
  allergies: z.array(z.string().trim().min(1)).default([]),
  chronicConditions: z.array(z.string().trim().min(1)).default([]),
});

const createDocumentSchema = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.enum(['LAB_REPORT', 'XRAY', 'OLD_RX', 'OTHER']),
  familyMemberId: z.string().nullable().optional(),
  cloudinaryPublicId: z.string().trim().min(1),
  resourceType: z.enum(['image', 'raw']),
});

function requirePatientId(patientId?: string): string {
  if (!patientId) {
    throw new AppError(404, 'Patient profile not found');
  }
  return patientId;
}

patientRouter.get('/profile', async (req, res) => {
  const patientId = requirePatientId(req.user!.patientId);
  const profile = await prisma.patient.findUnique({
    where: { id: patientId },
    include: {
      user: { select: { id: true, email: true, fullName: true, phone: true } },
    },
  });

  res.json({ profile });
});

patientRouter.put('/profile', validateBody(updateProfileSchema), async (req, res) => {
  const patientId = requirePatientId(req.user!.patientId);
  const data = req.body as z.infer<typeof updateProfileSchema>;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: req.user!.id },
      data: {
        fullName: data.fullName,
        phone: data.phone,
      },
    });

    return tx.patient.update({
      where: { id: patientId },
      data: {
        phone: data.phone,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        gender: data.gender || null,
        bloodGroup: data.bloodGroup || null,
        allergies: data.allergies,
        chronicConditions: data.chronicConditions,
        emergencyContactName: data.emergencyContactName || null,
        emergencyContactPhone: data.emergencyContactPhone || null,
      },
      include: {
        user: { select: { id: true, email: true, fullName: true, phone: true } },
      },
    });
  });

  res.json({ profile: updated });
});

patientRouter.get('/family', async (req, res) => {
  const patientId = requirePatientId(req.user!.patientId);
  const members = await prisma.familyMember.findMany({
    where: { patientId },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ members });
});

patientRouter.post('/family', validateBody(familyMemberSchema), async (req, res) => {
  const patientId = requirePatientId(req.user!.patientId);
  const data = req.body as z.infer<typeof familyMemberSchema>;

  const member = await prisma.familyMember.create({
    data: {
      patientId,
      fullName: data.fullName,
      relation: data.relation,
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
      gender: data.gender || null,
      bloodGroup: data.bloodGroup || null,
      allergies: data.allergies,
      chronicConditions: data.chronicConditions,
    },
  });

  res.status(201).json({ member });
});

patientRouter.delete('/family/:id', async (req, res) => {
  const patientId = requirePatientId(req.user!.patientId);
  const existing = await prisma.familyMember.findFirst({
    where: { id: String(req.params.id), patientId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'Family member not found');
  }

  await prisma.familyMember.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});

patientRouter.get('/documents', async (req, res) => {
  const patientId = requirePatientId(req.user!.patientId);
  const documents = await prisma.medicalDocument.findMany({
    where: { patientId },
    include: { familyMember: { select: { id: true, fullName: true, relation: true } } },
    orderBy: { uploadedAt: 'desc' },
  });
  res.json({ documents });
});

patientRouter.post('/documents', validateBody(createDocumentSchema), async (req, res) => {
  const patientId = requirePatientId(req.user!.patientId);
  const data = req.body as z.infer<typeof createDocumentSchema>;

  if (data.familyMemberId) {
    const member = await prisma.familyMember.findFirst({
      where: { id: data.familyMemberId, patientId },
      select: { id: true },
    });
    if (!member) {
      throw new AppError(404, 'Selected family member not found');
    }
  }

  const document = await prisma.medicalDocument.create({
    data: {
      patientId,
      familyMemberId: data.familyMemberId || null,
      title: data.title,
      category: data.category,
      cloudinaryPublicId: data.cloudinaryPublicId,
      resourceType: data.resourceType,
    },
    include: { familyMember: { select: { id: true, fullName: true, relation: true } } },
  });

  res.status(201).json({ document });
});

patientRouter.delete('/documents/:id', async (req, res) => {
  const patientId = requirePatientId(req.user!.patientId);
  const existing = await prisma.medicalDocument.findFirst({
    where: { id: String(req.params.id), patientId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'Document not found');
  }

  await prisma.medicalDocument.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});
