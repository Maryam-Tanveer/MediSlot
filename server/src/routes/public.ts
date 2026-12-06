import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { getDoctorAvailableSlots } from '../services/slotEngine.js';
import { expireStaleHoldsAndNotify } from '../services/waitlistService.js';

export const publicRouter = Router();

publicRouter.get('/home', async (_req, res) => {
  const now = new Date();
  const [announcements, departments, packages, doctors] = await Promise.all([
    prisma.announcement.findMany({
      where: {
        isActive: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
      },
      orderBy: { createdAt: 'desc' },
      take: 3,
    }),
    prisma.department.findMany({
      where: { isActive: true },
      include: {
        _count: { select: { doctors: { where: { isActive: true } } } },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.healthPackage.findMany({
      where: { isActive: true },
      include: { department: { select: { id: true, name: true, slug: true } } },
      orderBy: { price: 'asc' },
    }),
    prisma.doctor.findMany({
      where: { isActive: true },
      include: {
        department: { select: { id: true, name: true, slug: true } },
        reviews: { where: { isVisible: true }, select: { rating: true } },
      },
      orderBy: { yearsExperience: 'desc' },
      take: 6,
    }),
  ]);

  const enrichedDoctors = doctors.map(({ reviews, ...doc }) => {
    const reviewCount = reviews.length;
    const avgRating =
      reviewCount > 0
        ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
        : null;
    return { ...doc, reviewCount, avgRating };
  });

  res.json({
    announcements,
    departments,
    packages,
    doctors: enrichedDoctors,
  });
});

publicRouter.get('/departments', async (_req, res) => {
  const departments = await prisma.department.findMany({
    where: { isActive: true },
    include: {
      doctors: {
        where: { isActive: true },
        select: {
          id: true,
          fullName: true,
          avatarUrl: true,
          qualifications: true,
          yearsExperience: true,
          consultationFee: true,
          roomNumber: true,
          isVerified: true,
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  res.json({ departments });
});

publicRouter.get('/doctors', async (req, res) => {
  const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
  const search = req.query.search ? String(req.query.search).trim() : undefined;

  const doctors = await prisma.doctor.findMany({
    where: {
      isActive: true,
      ...(departmentId ? { departmentId } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { bio: { contains: search, mode: 'insensitive' } },
              { conditionsTreated: { hasSome: [search] } },
            ],
          }
        : {}),
    },
    include: {
      department: { select: { id: true, name: true, slug: true } },
      shifts: { where: { isActive: true }, orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] },
      reviews: { where: { isVisible: true }, select: { rating: true } },
    },
    orderBy: { fullName: 'asc' },
  });

  const formatted = doctors.map(({ reviews, ...doc }) => {
    const reviewCount = reviews.length;
    const avgRating =
      reviewCount > 0
        ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
        : null;
    return { ...doc, reviewCount, avgRating };
  });

  res.json({ doctors: formatted });
});

publicRouter.get('/doctors/:id', async (req, res) => {
  const doctor = await prisma.doctor.findFirst({
    where: { id: String(req.params.id), isActive: true },
    include: {
      department: { select: { id: true, name: true, slug: true, description: true } },
      shifts: { where: { isActive: true }, orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] },
      reviews: {
        where: { isVisible: true },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          patient: {
            select: {
              user: { select: { fullName: true } },
            },
          },
        },
      },
    },
  });

  if (!doctor) {
    throw new AppError(404, 'Doctor not found');
  }

  const reviewCount = doctor.reviews.length;
  const avgRating =
    reviewCount > 0
      ? Number((doctor.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
      : null;

  res.json({
    doctor: {
      ...doctor,
      reviewCount,
      avgRating,
      reviews: doctor.reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        patientName: r.patient.user.fullName,
      })),
    },
  });
});

publicRouter.get('/doctors/:id/slots', async (req, res) => {
  const dateStr = String(req.query.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new AppError(400, 'Valid date (YYYY-MM-DD) query parameter is required');
  }

  const doctorId = String(req.params.id);
  await expireStaleHoldsAndNotify({
    doctorId,
    appointmentDate: new Date(`${dateStr}T00:00:00.000Z`),
  });

  const result = await getDoctorAvailableSlots(doctorId, dateStr);
  if (!result) {
    throw new AppError(404, 'Doctor not found');
  }

  res.json(result);
});

publicRouter.get('/packages', async (_req, res) => {
  const packages = await prisma.healthPackage.findMany({
    where: { isActive: true },
    include: { department: { select: { id: true, name: true, slug: true } } },
    orderBy: { price: 'asc' },
  });
  res.json({ packages });
});
