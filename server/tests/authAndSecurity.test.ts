import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import request from 'supertest';
import { app, isAllowedOrigin } from '../src/app.js';

describe('MediSlot CORS, Validation & Auth Guards', () => {
  it('allows localhost, production Vercel domain, and medi-slot previews while rejecting untrusted origins', () => {
    assert.equal(isAllowedOrigin(undefined), true);
    assert.equal(isAllowedOrigin('http://localhost:5173'), true);
    assert.equal(isAllowedOrigin('https://medi-slot-vfut.vercel.app'), true);
    assert.equal(isAllowedOrigin('https://medi-slot-preview123.vercel.app/'), true);
    assert.equal(isAllowedOrigin('https://evil-site.example.com'), false);
  });

  it('rejects /api/auth/register when phone lacks global country prefix', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Test Patient',
      email: 'badphone@example.com',
      phone: '03001234567',
      password: 'Password@123',
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Validation failed');
    assert.equal(res.body.details?.[0]?.path, 'phone');
  });

  it('requires authentication for /api/auth/change-password and protected role endpoints', async () => {
    const changeRes = await request(app).post('/api/auth/change-password').send({
      currentPassword: 'Password@123',
      newPassword: 'NewPassword@123',
    });
    assert.equal(changeRes.status, 401);

    const adminRes = await request(app).get('/api/admin/applications');
    assert.equal(adminRes.status, 401);

    const doctorRes = await request(app).get('/api/doctor/queue/today');
    assert.equal(doctorRes.status, 401);
  });

  it('returns 404 JSON for unknown /api routes', async () => {
    const res = await request(app).get('/api/non-existent-route');
    expectOrAssert(res.status, 404);
    assert.equal(res.body.error, 'API route not found');
  });

  it('validates forgot-password email and reset-password 6-digit code format', async () => {
    const badForgot = await request(app).post('/api/auth/forgot-password').send({
      email: 'not-an-email',
    });
    assert.equal(badForgot.status, 400);

    const badReset = await request(app).post('/api/auth/reset-password').send({
      email: 'patient@example.com',
      code: '123',
      newPassword: 'Password@123',
    });
    assert.equal(badReset.status, 400);
  });
});

function expectOrAssert(actual: number, expected: number) {
  assert.equal(actual, expected);
}
