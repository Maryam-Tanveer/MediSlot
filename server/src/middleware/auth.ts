import type { UserRole } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { AppError } from './errorHandler.js';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  patientId?: string;
  doctorId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface JwtPayload {
  sub: string;
  role: UserRole;
  ver?: number;
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return secret;
}

/**
 * Verifies the Bearer access token and loads current role/profile IDs from the DB.
 */
export async function authenticateJWT(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    throw new AppError(401, 'Authentication required');
  }

  const token = authHeader.slice(7);
  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(token, getJwtSecret()) as JwtPayload;
  } catch {
    throw new AppError(401, 'Invalid or expired access token');
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      tokenVersion: true,
      patientProfile: { select: { id: true } },
      doctorProfile: { select: { id: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new AppError(401, 'Account is inactive or no longer exists');
  }

  if ((decoded.ver ?? 0) !== user.tokenVersion) {
    throw new AppError(401, 'Session has been signed out. Please sign in again.');
  }

  req.user = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    patientId: user.patientProfile?.id,
    doctorId: user.doctorProfile?.id,
  };

  next();
}

/**
 * Enforces that req.user holds one of the permitted roles.
 */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new AppError(401, 'Authentication required');
    }

    if (!roles.includes(req.user.role)) {
      throw new AppError(403, 'You do not have permission to access this resource');
    }

    next();
  };
}
