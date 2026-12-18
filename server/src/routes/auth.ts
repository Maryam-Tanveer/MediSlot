import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { authenticateJWT } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  changeUserPassword,
  getUserProfileById,
  loginUser,
  refreshUserSession,
  registerPatient,
  requestPasswordReset,
  resetUserPassword,
  revokeUserSessions,
} from '../services/authService.js';

export const authRouter = Router();

const authStrictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Valid email is required'),
  phone: z
    .string()
    .trim()
    .regex(/^\+\d{1,4}\s?\d{6,14}$/, 'Include country code prefix (e.g. +92 3001234567)'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
  expectedRole: z.enum(['ADMIN', 'DOCTOR', 'PATIENT']).optional(),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(100),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
});

const resetPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  code: z.string().trim().length(6, 'Enter the 6-digit reset code'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(100),
});

authRouter.post('/register', authStrictLimiter, validateBody(registerSchema), async (req, res) => {
  const result = await registerPatient(req.body);
  res.status(201).json(result);
});

authRouter.post('/login', authStrictLimiter, validateBody(loginSchema), async (req, res) => {
  const result = await loginUser(req.body);
  res.json(result);
});

authRouter.post('/refresh', validateBody(refreshSchema), async (req, res) => {
  const result = await refreshUserSession(req.body.refreshToken);
  res.json(result);
});

authRouter.post(
  '/forgot-password',
  authStrictLimiter,
  validateBody(forgotPasswordSchema),
  async (req, res) => {
    const result = await requestPasswordReset(req.body.email);
    res.json(result);
  }
);

authRouter.post(
  '/reset-password',
  authStrictLimiter,
  validateBody(resetPasswordSchema),
  async (req, res) => {
    const result = await resetUserPassword(req.body);
    res.json(result);
  }
);

authRouter.post(
  '/change-password',
  authenticateJWT,
  validateBody(changePasswordSchema),
  async (req, res) => {
    const result = await changeUserPassword({
      userId: req.user!.id,
      currentPassword: req.body.currentPassword,
      newPassword: req.body.newPassword,
    });
    res.json(result);
  }
);

authRouter.post('/logout', async (req, res) => {
  const authHeader = req.headers.authorization;
  const accessToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const refreshToken =
    typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined;
  const result = await revokeUserSessions({ accessToken, refreshToken });
  res.json(result);
});

authRouter.get('/me', authenticateJWT, async (req, res) => {
  const user = await getUserProfileById(req.user!.id);
  res.json({ user });
});
