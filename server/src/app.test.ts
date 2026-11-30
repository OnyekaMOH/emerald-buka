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
});
