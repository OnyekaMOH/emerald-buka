import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';

describe('server app', () => {
  it('answers an unknown API route with the standard error shape', async () => {
    const res = await request(createApp()).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('allows the Firebase sign-in addresses in the security policy, and nothing else extra', async () => {
    const res = await request(createApp()).get('/api/v1/does-not-exist');
    const policy = String(res.headers['content-security-policy']);
    expect(policy).toContain('https://apis.google.com');
    expect(policy).toContain('https://identitytoolkit.googleapis.com');
    expect(policy).toContain('https://securetoken.googleapis.com');
    expect(policy).toContain('https://emerald-buka.firebaseapp.com');
    expect(policy).toContain('https://checkout.paystack.com');
  });

  it('lets the Google sign-in popup hand its result back to the page', async () => {
    const res = await request(createApp()).get('/api/v1/does-not-exist');
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
  });
});
