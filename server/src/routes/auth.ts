import { Router } from 'express';
import { z } from 'zod';
import { authenticateJWT } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  getUserProfileById,
  loginUser,
  refreshUserSession,
  registerPatient,
} from '../services/authService.js';

export const authRouter = Router();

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

authRouter.post('/register', validateBody(registerSchema), async (req, res) => {
  const result = await registerPatient(req.body);
  res.status(201).json(result);
});

authRouter.post('/login', validateBody(loginSchema), async (req, res) => {
  const result = await loginUser(req.body);
  res.json(result);
});

authRouter.post('/refresh', validateBody(refreshSchema), async (req, res) => {
  const result = await refreshUserSession(req.body.refreshToken);
  res.json(result);
});

authRouter.post('/logout', (_req, res) => {
  res.json({ ok: true });
});

authRouter.get('/me', authenticateJWT, async (req, res) => {
  const user = await getUserProfileById(req.user!.id);
  res.json({ user });
});
