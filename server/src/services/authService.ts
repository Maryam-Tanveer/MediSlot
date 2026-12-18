import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

function getSecrets() {
  const accessSecret = process.env.JWT_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;
  if (!accessSecret || !refreshSecret) {
    throw new Error('JWT secrets are not configured');
  }
  return { accessSecret, refreshSecret };
}

function issueTokens(userId: string, role: UserRole) {
  const { accessSecret, refreshSecret } = getSecrets();
  const accessToken = jwt.sign({ sub: userId, role }, accessSecret, {
    expiresIn: '1h',
  });
  const refreshToken = jwt.sign({ sub: userId, role }, refreshSecret, {
    expiresIn: '7d',
  });
  return { accessToken, refreshToken };
}

function formatSafeUser(user: {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  patientProfile?: { id: string } | null;
  doctorProfile?: { id: string; roomNumber: string; isActive: boolean } | null;
  doctorApplication?: { id: string; status: string } | null;
}) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
    patientId: user.patientProfile?.id ?? null,
    doctorProfile: user.doctorProfile ?? null,
    doctorApplication: user.doctorApplication ?? null,
  };
}

export async function registerPatient(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        fullName: input.fullName.trim(),
        phone: input.phone.trim(),
        role: UserRole.PATIENT,
        patientProfile: {
          create: {
            phone: input.phone.trim(),
            allergies: [],
            chronicConditions: [],
          },
        },
      },
      include: {
        patientProfile: { select: { id: true } },
      },
    });
    return user;
  });

  const tokens = issueTokens(created.id, created.role);
  return {
    user: formatSafeUser(created),
    ...tokens,
  };
}

export async function loginUser(input: {
  email: string;
  password: string;
  expectedRole?: UserRole;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
      patientProfile: { select: { id: true } },
      doctorProfile: { select: { id: true, roomNumber: true, isActive: true } },
      doctorApplication: { select: { id: true, status: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new AppError(401, 'Invalid email or password');
  }

  const isMatch = await bcrypt.compare(input.password, user.passwordHash);
  if (!isMatch) {
    throw new AppError(401, 'Invalid email or password');
  }

  if (input.expectedRole && user.role !== input.expectedRole) {
    if (input.expectedRole === UserRole.DOCTOR && user.doctorApplication) {
      throw new AppError(
        403,
        `Your doctor application status is ${user.doctorApplication.status.replace(/_/g, ' ')}. Doctor Portal unlocks after Admin approval — sign in under the Patient tab to track it.`
      );
    }
    throw new AppError(
      403,
      `This account is registered as ${user.role}. Please switch to the ${user.role} portal tab to sign in.`
    );
  }

  const tokens = issueTokens(user.id, user.role);
  return {
    user: formatSafeUser(user),
    ...tokens,
  };
}

export async function refreshUserSession(refreshToken: string) {
  const { refreshSecret } = getSecrets();
  let decoded: { sub: string; role: UserRole };
  try {
    decoded = jwt.verify(refreshToken, refreshSecret) as {
      sub: string;
      role: UserRole;
    };
  } catch {
    throw new AppError(401, 'Invalid or expired refresh token');
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    include: {
      patientProfile: { select: { id: true } },
      doctorProfile: { select: { id: true, roomNumber: true, isActive: true } },
      doctorApplication: { select: { id: true, status: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new AppError(401, 'Account is inactive or no longer exists');
  }

  const tokens = issueTokens(user.id, user.role);
  return {
    user: formatSafeUser(user),
    ...tokens,
  };
}

export async function getUserProfileById(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      patientProfile: { select: { id: true } },
      doctorProfile: { select: { id: true, roomNumber: true, isActive: true } },
      doctorApplication: { select: { id: true, status: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new AppError(404, 'User not found');
  }

  return formatSafeUser(user);
}

export async function changeUserPassword(input: {
  userId: string;
  currentPassword: string;
  newPassword: string;
}) {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true, passwordHash: true, isActive: true },
  });

  if (!user || !user.isActive) {
    throw new AppError(404, 'User account not found');
  }

  const isMatch = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new AppError(400, 'Current password is incorrect');
  }

  const nextHash = await bcrypt.hash(input.newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: nextHash },
  });

  return { ok: true };
}
