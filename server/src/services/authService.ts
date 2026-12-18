import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createHash, randomInt } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { buildNotificationEmailHtml, sendTransactionalEmail } from './emailService.js';

function getSecrets() {
  const accessSecret = process.env.JWT_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;
  if (!accessSecret || !refreshSecret) {
    throw new Error('JWT secrets are not configured');
  }
  return { accessSecret, refreshSecret };
}

function issueTokens(userId: string, role: UserRole, tokenVersion: number) {
  const { accessSecret, refreshSecret } = getSecrets();
  const accessToken = jwt.sign({ sub: userId, role, ver: tokenVersion }, accessSecret, {
    expiresIn: '1h',
  });
  const refreshToken = jwt.sign({ sub: userId, role, ver: tokenVersion }, refreshSecret, {
    expiresIn: '7d',
  });
  return { accessToken, refreshToken };
}

function hashResetCode(code: string): string {
  return createHash('sha256').update(code.trim()).digest('hex');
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

  const created = await prisma.user.create({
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

  const tokens = issueTokens(created.id, created.role, created.tokenVersion);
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

  const tokens = issueTokens(user.id, user.role, user.tokenVersion);
  return {
    user: formatSafeUser(user),
    ...tokens,
  };
}

export async function refreshUserSession(refreshToken: string) {
  const { refreshSecret } = getSecrets();
  let decoded: { sub: string; role: UserRole; ver?: number };
  try {
    decoded = jwt.verify(refreshToken, refreshSecret) as {
      sub: string;
      role: UserRole;
      ver?: number;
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

  if ((decoded.ver ?? 0) !== user.tokenVersion) {
    throw new AppError(401, 'Refresh token has been revoked. Please sign in again.');
  }

  const tokens = issueTokens(user.id, user.role, user.tokenVersion);
  return {
    user: formatSafeUser(user),
    ...tokens,
  };
}

export async function revokeUserSessions(input: {
  accessToken?: string;
  refreshToken?: string;
}) {
  const { accessSecret, refreshSecret } = getSecrets();
  let userId: string | null = null;

  if (input.accessToken) {
    try {
      const decoded = jwt.verify(input.accessToken, accessSecret) as { sub: string };
      userId = decoded.sub;
    } catch {
      // Fall back to refreshToken check
    }
  }

  if (!userId && input.refreshToken) {
    try {
      const decoded = jwt.verify(input.refreshToken, refreshSecret) as { sub: string };
      userId = decoded.sub;
    } catch {
      // Token already invalid/expired
    }
  }

  if (userId) {
    await prisma.user.updateMany({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
  }

  return { ok: true, revoked: Boolean(userId) };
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
    select: { id: true, role: true, passwordHash: true, isActive: true },
  });

  if (!user || !user.isActive) {
    throw new AppError(404, 'User account not found');
  }

  const isMatch = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new AppError(400, 'Current password is incorrect');
  }

  const nextHash = await bcrypt.hash(input.newPassword, 10);
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: nextHash,
      tokenVersion: { increment: 1 },
    },
    select: { id: true, role: true, tokenVersion: true },
  });

  const tokens = issueTokens(updated.id, updated.role, updated.tokenVersion);
  return { ok: true, ...tokens };
}

export async function requestPasswordReset(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const genericResponse = {
    ok: true,
    message: 'If an account with that email exists, a 6-digit password reset code has been sent.',
  };

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, fullName: true, isActive: true },
  });

  if (!user || !user.isActive) {
    return genericResponse;
  }

  const resetCode = String(randomInt(100000, 999999));
  const tokenHash = hashResetCode(resetCode);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: expiresAt,
    },
  });

  const emailSent = await sendTransactionalEmail({
    to: user.email,
    subject: '[MediSlot] Password Reset Code',
    html: buildNotificationEmailHtml(
      'Password Reset Request',
      `Hello ${user.fullName}, your 6-digit MediSlot password reset code is ${resetCode}. It expires in 15 minutes.`
    ),
  });

  if (!emailSent && process.env.NODE_ENV !== 'production') {
    console.info(`[MediSlot Dev] Password reset code for ${user.email}: ${resetCode}`);
    return {
      ...genericResponse,
      devResetCode: resetCode,
    };
  }

  return genericResponse;
}

export async function resetUserPassword(input: {
  email: string;
  code: string;
  newPassword: string;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const tokenHash = hashResetCode(input.code);

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      isActive: true,
      passwordResetTokenHash: true,
      passwordResetExpiresAt: true,
    },
  });

  if (
    !user ||
    !user.isActive ||
    !user.passwordResetTokenHash ||
    !user.passwordResetExpiresAt ||
    user.passwordResetExpiresAt.getTime() < Date.now() ||
    user.passwordResetTokenHash !== tokenHash
  ) {
    throw new AppError(400, 'Invalid or expired password reset code');
  }

  const nextHash = await bcrypt.hash(input.newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: nextHash,
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      tokenVersion: { increment: 1 },
    },
  });

  return { ok: true, message: 'Password has been reset. You can now sign in with your new password.' };
}
