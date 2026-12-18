import { ApplicationStatus, AppointmentStatus, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { createAuthenticatedAssetUrl } from '../lib/cloudinary.js';
import { prisma } from '../lib/prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditService.js';
import { createBulkNotifications, createNotification } from '../services/notificationService.js';

export const adminRouter = Router();
adminRouter.use(authenticateJWT, requireRole(UserRole.ADMIN));

const slugify = (val: string) =>
  val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const departmentSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
});

const packageSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(800),
  price: z.coerce.number().int().min(100),
  includedItems: z.array(z.string().trim().min(1)).min(1),
  departmentId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

const announcementSchema = z.object({
  title: z.string().trim().min(2).max(120),
  message: z.string().trim().min(5).max(500),
  severity: z.enum(['INFO', 'WARNING', 'URGENT']).default('INFO'),
  isActive: z.boolean().optional(),
  endsAt: z.string().nullable().optional(),
});

const reviewApplicationSchema = z.object({
  status: z.enum(['DOCUMENT_REVIEW', 'CHANGES_REQUESTED', 'INTERVIEW_SCHEDULED', 'REJECTED']),
  adminNotes: z.string().trim().max(1000).optional(),
  changesRequestedNote: z.string().trim().max(1000).optional(),
  interviewDate: z.string().optional(),
  interviewNotes: z.string().trim().max(1000).optional(),
});

const shiftSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  label: z.string().trim().min(1).max(40),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
});

const approveApplicationSchema = z.object({
  departmentId: z.string().min(1),
  roomNumber: z.string().trim().min(1).max(40),
  consultationFee: z.coerce.number().int().min(100),
  feeSplitPercent: z.coerce.number().int().min(1).max(100).default(80),
  slotIntervalMins: z.coerce.number().int().min(5).max(60).default(15),
  shifts: z.array(shiftSchema).min(1),
});

const directDoctorSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8),
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+\d{1,4}\s?\d{6,14}$/, 'Include country code prefix'),
  departmentId: z.string().min(1),
  qualifications: z.array(z.string().trim().min(1)).min(1),
  yearsExperience: z.coerce.number().int().min(0).max(70),
  languages: z.array(z.string().trim().min(1)).min(1),
  conditionsTreated: z.array(z.string().trim().min(1)).min(1),
  bio: z.string().trim().min(10).max(2000),
  licenseNumber: z.string().trim().min(3).max(60),
  licenseExpiry: z.string().min(1),
  roomNumber: z.string().trim().min(1).max(40),
  consultationFee: z.coerce.number().int().min(100),
  feeSplitPercent: z.coerce.number().int().min(1).max(100).default(80),
  slotIntervalMins: z.coerce.number().int().min(5).max(60).default(15),
  shifts: z.array(shiftSchema).min(1),
});

const updateDoctorSchema = z.object({
  departmentId: z.string().min(1).optional(),
  roomNumber: z.string().trim().min(1).max(40).optional(),
  consultationFee: z.coerce.number().int().min(100).optional(),
  feeSplitPercent: z.coerce.number().int().min(1).max(100).optional(),
  slotIntervalMins: z.coerce.number().int().min(5).max(60).optional(),
  isActive: z.boolean().optional(),
  licenseExpiry: z.string().optional(),
});

function buildSignedApplicationDocs(app: {
  degreeDocs: unknown;
  experienceDocs: unknown;
  licenseDocPublicId: string;
  licenseDocType: string;
  cnicFrontPublicId: string;
  cnicFrontType: string;
  cnicBackPublicId: string;
  cnicBackType: string;
}) {
  const mapDocs = (list: unknown) =>
    Array.isArray(list)
      ? list.map((item) => {
          const doc = item as { publicId: string; resourceType?: 'image' | 'raw'; label?: string };
          return {
            label: doc.label || 'Document',
            publicId: doc.publicId,
            resourceType: doc.resourceType || 'image',
            signedUrl: createAuthenticatedAssetUrl(doc.publicId, doc.resourceType || 'image'),
          };
        })
      : [];

  return {
    degreeDocs: mapDocs(app.degreeDocs),
    experienceDocs: mapDocs(app.experienceDocs),
    licenseDocUrl: createAuthenticatedAssetUrl(
      app.licenseDocPublicId,
      app.licenseDocType === 'raw' ? 'raw' : 'image'
    ),
    cnicFrontUrl: createAuthenticatedAssetUrl(
      app.cnicFrontPublicId,
      app.cnicFrontType === 'raw' ? 'raw' : 'image'
    ),
    cnicBackUrl: createAuthenticatedAssetUrl(
      app.cnicBackPublicId,
      app.cnicBackType === 'raw' ? 'raw' : 'image'
    ),
  };
}

// --- Departments ---
adminRouter.get('/departments', async (_req, res) => {
  const departments = await prisma.department.findMany({
    include: { _count: { select: { doctors: true } } },
    orderBy: { name: 'asc' },
  });
  res.json({ departments });
});

adminRouter.post('/departments', validateBody(departmentSchema), async (req, res) => {
  const data = req.body as z.infer<typeof departmentSchema>;
  const department = await prisma.department.create({
    data: {
      name: data.name,
      slug: slugify(data.name),
      description: data.description || null,
      isActive: data.isActive ?? true,
    },
  });
  res.status(201).json({ department });
});

adminRouter.put('/departments/:id', validateBody(departmentSchema), async (req, res) => {
  const data = req.body as z.infer<typeof departmentSchema>;
  const department = await prisma.department.update({
    where: { id: String(req.params.id) },
    data: {
      name: data.name,
      slug: slugify(data.name),
      description: data.description || null,
      ...(typeof data.isActive === 'boolean' ? { isActive: data.isActive } : {}),
    },
  });
  res.json({ department });
});

// --- Health Packages ---
adminRouter.get('/packages', async (_req, res) => {
  const packages = await prisma.healthPackage.findMany({
    include: { department: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ packages });
});

adminRouter.post('/packages', validateBody(packageSchema), async (req, res) => {
  const data = req.body as z.infer<typeof packageSchema>;
  const pkg = await prisma.healthPackage.create({
    data: {
      name: data.name,
      slug: slugify(data.name),
      description: data.description,
      price: data.price,
      includedItems: data.includedItems,
      departmentId: data.departmentId || null,
      isActive: data.isActive ?? true,
    },
  });
  res.status(201).json({ package: pkg });
});

adminRouter.put('/packages/:id', validateBody(packageSchema.partial()), async (req, res) => {
  const data = req.body as Partial<z.infer<typeof packageSchema>>;
  const pkg = await prisma.healthPackage.update({
    where: { id: String(req.params.id) },
    data: {
      ...(data.name ? { name: data.name, slug: slugify(data.name) } : {}),
      ...(data.description ? { description: data.description } : {}),
      ...(data.price !== undefined ? { price: data.price } : {}),
      ...(data.includedItems ? { includedItems: data.includedItems } : {}),
      ...(data.departmentId !== undefined ? { departmentId: data.departmentId || null } : {}),
      ...(typeof data.isActive === 'boolean' ? { isActive: data.isActive } : {}),
    },
  });
  res.json({ package: pkg });
});

// --- Announcements ---
adminRouter.get('/announcements', async (_req, res) => {
  const announcements = await prisma.announcement.findMany({
    orderBy: { createdAt: 'desc' },
  });
  res.json({ announcements });
});

adminRouter.post('/announcements', validateBody(announcementSchema), async (req, res) => {
  const data = req.body as z.infer<typeof announcementSchema>;
  const announcement = await prisma.announcement.create({
    data: {
      title: data.title,
      message: data.message,
      severity: data.severity,
      isActive: data.isActive ?? true,
      endsAt: data.endsAt ? new Date(data.endsAt) : null,
    },
  });
  res.status(201).json({ announcement });
});

adminRouter.patch('/announcements/:id/toggle', async (req, res) => {
  const current = await prisma.announcement.findUnique({
    where: { id: String(req.params.id) },
  });
  if (!current) throw new AppError(404, 'Announcement not found');
  const announcement = await prisma.announcement.update({
    where: { id: current.id },
    data: { isActive: !current.isActive },
  });
  res.json({ announcement });
});

// --- Doctor Hiring & Verification Pipeline ---
adminRouter.get('/applications', async (req, res) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const applications = await prisma.doctorApplication.findMany({
    where: status ? { status: status as ApplicationStatus } : undefined,
    include: {
      department: { select: { id: true, name: true } },
      user: { select: { email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ applications });
});

adminRouter.get('/applications/:id', async (req, res) => {
  const application = await prisma.doctorApplication.findUnique({
    where: { id: String(req.params.id) },
    include: {
      department: { select: { id: true, name: true } },
      user: { select: { id: true, email: true } },
    },
  });

  if (!application) {
    throw new AppError(404, 'Doctor application not found');
  }

  res.json({
    application,
    privateDocuments: buildSignedApplicationDocs(application),
  });
});

adminRouter.patch(
  '/applications/:id/review',
  validateBody(reviewApplicationSchema),
  async (req, res) => {
    const id = String(req.params.id);
    const data = req.body as z.infer<typeof reviewApplicationSchema>;

    const existing = await prisma.doctorApplication.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Application not found');
    if (existing.status === ApplicationStatus.APPROVED) {
      throw new AppError(400, 'Approved applications cannot be reverted here');
    }

    if (data.status === 'CHANGES_REQUESTED' && !data.changesRequestedNote?.trim()) {
      throw new AppError(400, 'Please explain what changes or documents are requested');
    }

    if (data.status === 'INTERVIEW_SCHEDULED' && !data.interviewDate) {
      throw new AppError(400, 'Interview date and time are required');
    }

    const updated = await prisma.doctorApplication.update({
      where: { id },
      data: {
        status: data.status as ApplicationStatus,
        adminNotes: data.adminNotes ?? existing.adminNotes,
        changesRequestedNote:
          data.status === 'CHANGES_REQUESTED' ? data.changesRequestedNote : null,
        interviewDate: data.interviewDate ? new Date(data.interviewDate) : existing.interviewDate,
        interviewNotes: data.interviewNotes ?? existing.interviewNotes,
        reviewedById: req.user!.id,
        reviewedAt: new Date(),
      },
    });

    const titleMap: Record<string, string> = {
      DOCUMENT_REVIEW: 'Application Under Document Review',
      CHANGES_REQUESTED: 'Document Changes Requested',
      INTERVIEW_SCHEDULED: 'Hospital Interview Scheduled',
      REJECTED: 'Doctor Application Update',
    };

    const bodyMap: Record<string, string> = {
      DOCUMENT_REVIEW: 'Your doctor application is currently under document verification.',
      CHANGES_REQUESTED: `Please re-upload or update your documents: ${data.changesRequestedNote}`,
      INTERVIEW_SCHEDULED: `Your in-person interview is scheduled for ${new Date(
        data.interviewDate!
      ).toLocaleString()}.`,
      REJECTED: data.adminNotes || 'Your application was not approved at this time.',
    };

    await createNotification({
      userId: existing.userId,
      title: titleMap[data.status],
      body: bodyMap[data.status],
      type: 'DOCTOR_APPLICATION',
      link: '/careers/apply',
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: `APPLICATION_${data.status}`,
      entityType: 'DoctorApplication',
      entityId: id,
      metadata: { status: data.status },
    });

    res.json({ application: updated });
  }
);

adminRouter.post(
  '/applications/:id/approve',
  validateBody(approveApplicationSchema),
  async (req, res) => {
    const id = String(req.params.id);
    const data = req.body as z.infer<typeof approveApplicationSchema>;

    const application = await prisma.doctorApplication.findUnique({ where: { id } });
    if (!application) throw new AppError(404, 'Application not found');
    if (application.status === ApplicationStatus.APPROVED) {
      throw new AppError(409, 'Application has already been approved');
    }

    const degreesList = Array.isArray(application.degrees)
      ? (application.degrees as Array<{ title?: string }>)
          .map((d) => d.title?.trim())
          .filter((v): v is string => Boolean(v))
      : [];

    const doctor = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: application.userId },
        data: { role: UserRole.DOCTOR, fullName: application.fullName, phone: application.phone },
      });

      const createdDoctor = await tx.doctor.create({
        data: {
          userId: application.userId,
          departmentId: data.departmentId,
          applicationId: application.id,
          fullName: application.fullName,
          avatarUrl: application.avatarUrl,
          bio: application.bio,
          qualifications: degreesList.length ? degreesList : ['MBBS'],
          yearsExperience: application.yearsExperience,
          languages: application.languages,
          conditionsTreated: application.conditionsTreated,
          licenseNumber: application.licenseNumber,
          licenseExpiry: application.licenseExpiry,
          roomNumber: data.roomNumber,
          consultationFee: data.consultationFee,
          feeSplitPercent: data.feeSplitPercent,
          slotIntervalMins: data.slotIntervalMins,
          isVerified: true,
          isActive: true,
          shifts: {
            create: data.shifts.map((shift) => ({
              dayOfWeek: shift.dayOfWeek,
              label: shift.label,
              startTime: shift.startTime,
              endTime: shift.endTime,
              isActive: true,
            })),
          },
        },
        include: { shifts: true, department: true },
      });

      await tx.doctorApplication.update({
        where: { id: application.id },
        data: {
          status: ApplicationStatus.APPROVED,
          reviewedById: req.user!.id,
          reviewedAt: new Date(),
        },
      });

      return createdDoctor;
    });

    await createNotification({
      userId: application.userId,
      title: 'Congratulations! Doctor Account Approved',
      body: `You are assigned to ${doctor.roomNumber}. Your Doctor Portal and public profile are now live.`,
      type: 'DOCTOR_APPROVED',
      link: '/doctor',
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: 'APPROVE_DOCTOR_APPLICATION',
      entityType: 'Doctor',
      entityId: doctor.id,
      metadata: {
        applicationId: application.id,
        roomNumber: data.roomNumber,
        consultationFee: data.consultationFee,
        feeSplitPercent: data.feeSplitPercent,
      },
    });

    res.status(201).json({ doctor });
  }
);

// --- Doctors Management & Direct Add ---
adminRouter.get('/doctors', async (_req, res) => {
  const doctors = await prisma.doctor.findMany({
    include: {
      department: { select: { id: true, name: true } },
      user: { select: { email: true, phone: true } },
      shifts: { orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ doctors });
});

adminRouter.post('/doctors', validateBody(directDoctorSchema), async (req, res) => {
  const data = req.body as z.infer<typeof directDoctorSchema>;
  const normalizedEmail = data.email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw new AppError(409, 'A user with this email already exists');
  }

  const passwordHash = await bcrypt.hash(data.password, 10);

  const doctor = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        fullName: data.fullName,
        phone: data.phone,
        role: UserRole.DOCTOR,
      },
    });

    return tx.doctor.create({
      data: {
        userId: user.id,
        departmentId: data.departmentId,
        fullName: data.fullName,
        bio: data.bio,
        qualifications: data.qualifications,
        yearsExperience: data.yearsExperience,
        languages: data.languages,
        conditionsTreated: data.conditionsTreated,
        licenseNumber: data.licenseNumber,
        licenseExpiry: new Date(data.licenseExpiry),
        roomNumber: data.roomNumber,
        consultationFee: data.consultationFee,
        feeSplitPercent: data.feeSplitPercent,
        slotIntervalMins: data.slotIntervalMins,
        isVerified: true,
        isActive: true,
        shifts: {
          create: data.shifts.map((s) => ({
            dayOfWeek: s.dayOfWeek,
            label: s.label,
            startTime: s.startTime,
            endTime: s.endTime,
            isActive: true,
          })),
        },
      },
      include: { department: true, shifts: true },
    });
  });

  await recordAuditLog({
    actorId: req.user!.id,
    action: 'DIRECT_CREATE_DOCTOR',
    entityType: 'Doctor',
    entityId: doctor.id,
    metadata: { roomNumber: data.roomNumber, consultationFee: data.consultationFee },
  });

  res.status(201).json({ doctor });
});

adminRouter.put('/doctors/:id', validateBody(updateDoctorSchema), async (req, res) => {
  const data = req.body as z.infer<typeof updateDoctorSchema>;
  const doctor = await prisma.doctor.update({
    where: { id: String(req.params.id) },
    data: {
      ...(data.departmentId ? { departmentId: data.departmentId } : {}),
      ...(data.roomNumber ? { roomNumber: data.roomNumber } : {}),
      ...(data.consultationFee !== undefined ? { consultationFee: data.consultationFee } : {}),
      ...(data.feeSplitPercent !== undefined ? { feeSplitPercent: data.feeSplitPercent } : {}),
      ...(data.slotIntervalMins !== undefined ? { slotIntervalMins: data.slotIntervalMins } : {}),
      ...(typeof data.isActive === 'boolean' ? { isActive: data.isActive } : {}),
      ...(data.licenseExpiry ? { licenseExpiry: new Date(data.licenseExpiry) } : {}),
    },
    include: { department: true, shifts: true },
  });

  await recordAuditLog({
    actorId: req.user!.id,
    action: 'UPDATE_DOCTOR_SETTINGS',
    entityType: 'Doctor',
    entityId: doctor.id,
    metadata: data,
  });

  res.json({ doctor });
});

// --- Leaves & Backup Doctor Suggestion ---
adminRouter.get('/leaves', async (_req, res) => {
  const leaves = await prisma.doctorLeave.findMany({
    include: {
      doctor: { select: { id: true, fullName: true, departmentId: true, department: true } },
      backupDoctor: { select: { id: true, fullName: true, roomNumber: true } },
    },
    orderBy: { date: 'desc' },
    take: 50,
  });
  res.json({ leaves });
});

adminRouter.patch(
  '/leaves/:id/backup',
  validateBody(z.object({ backupDoctorId: z.string().min(1) })),
  async (req, res) => {
    const leaveId = String(req.params.id);
    const { backupDoctorId } = req.body as { backupDoctorId: string };

    const leave = await prisma.doctorLeave.findUnique({
      where: { id: leaveId },
      include: { doctor: true },
    });
    if (!leave) throw new AppError(404, 'Leave record not found');

    const backupDoctor = await prisma.doctor.findFirst({
      where: {
        id: backupDoctorId,
        departmentId: leave.doctor.departmentId,
        isActive: true,
      },
    });
    if (!backupDoctor) {
      throw new AppError(404, 'Active backup doctor not found in the same department');
    }

    const updated = await prisma.doctorLeave.update({
      where: { id: leaveId },
      data: { backupDoctorId },
      include: { backupDoctor: true },
    });

    const affectedAppointments = await prisma.appointment.findMany({
      where: {
        doctorId: leave.doctorId,
        appointmentDate: leave.date,
        status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING_PAYMENT] },
      },
      include: { patient: { select: { userId: true } } },
    });

    await createBulkNotifications(
      affectedAppointments.map((appt) => ({
        userId: appt.patient.userId,
        title: 'Backup Doctor Available',
        body: `Dr. ${leave.doctor.fullName} is unavailable on ${leave.date
          .toISOString()
          .slice(0, 10)}. You can reschedule to Dr. ${backupDoctor.fullName} or request a full refund.`,
        type: 'BACKUP_DOCTOR_SUGGESTION',
        link: '/patient/appointments',
      }))
    );

    res.json({ leave: updated, notifiedPatients: affectedAppointments.length });
  }
);
