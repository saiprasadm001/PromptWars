import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/src/app.js';
import { resetEphemeralSecretForTests } from '../server/src/services/authService.js';

const testStorePath = path.join(os.tmpdir(), `marketmate-auth-test-${Date.now()}.json`);
const app = createApp();

describe('Business Authentication & Tenant Isolation', () => {
  beforeAll(() => {
    process.env.MARKETMATE_STORE_PATH = testStorePath;
    resetEphemeralSecretForTests();
  });

  afterAll(async () => {
    delete process.env.MARKETMATE_STORE_PATH;
    await fs.rm(testStorePath, { force: true }).catch(() => {});
  });

  it('registers a business with HttpOnly cookie, hides hashes, and rejects duplicates with 409', async () => {
    const agentA = request.agent(app);

    const regRes = await agentA.post('/api/auth/register').send({
      businessName: 'Sunrise Chai House',
      email: 'Owner@SunriseChai.com',
      password: 'strong-password-123',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.user).toEqual({
      id: expect.any(String),
      email: 'owner@sunrisechai.com',
      businessName: 'Sunrise Chai House',
    });

    const rawResp = JSON.stringify(regRes.body);
    expect(rawResp).not.toContain('passwordHash');
    expect(rawResp).not.toContain('passwordSalt');
    expect(rawResp).not.toContain('strong-password-123');

    const setCookieHeader = regRes.headers['set-cookie'];
    expect(Array.isArray(setCookieHeader)).toBe(true);
    const cookieStr = (setCookieHeader as string[]).join('; ');
    expect(cookieStr).toContain('mm_session=');
    expect(cookieStr).toContain('HttpOnly');
    expect(cookieStr).toContain('SameSite=Lax');

    const meRes = await agentA.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body).toEqual({
      authenticated: true,
      user: {
        id: regRes.body.user.id,
        email: 'owner@sunrisechai.com',
        businessName: 'Sunrise Chai House',
      },
    });

    // Duplicate email rejected cleanly with 409
    const dupRes = await request(app).post('/api/auth/register').send({
      businessName: 'Duplicate Shop',
      email: 'owner@sunrisechai.com',
      password: 'another-password-123',
    });
    expect(dupRes.status).toBe(409);
  });

  it('rejects wrong password login with HTTP 401 and generic error message', async () => {
    const wrongPassRes = await request(app).post('/api/auth/login').send({
      email: 'owner@sunrisechai.com',
      password: 'wrong-password',
    });
    expect(wrongPassRes.status).toBe(401);
    expect(wrongPassRes.body.error).toBe('Invalid email or password');

    const unknownEmailRes = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'wrong-password',
    });
    expect(unknownEmailRes.status).toBe(401);
    expect(unknownEmailRes.body.error).toBe('Invalid email or password');
  });

  it('isolates tenant workspaces strictly between Business A, Business B, and Demo Mode', async () => {
    const agentA = request.agent(app);
    const loginA = await agentA.post('/api/auth/login').send({
      email: 'owner@sunrisechai.com',
      password: 'strong-password-123',
    });
    expect(loginA.status).toBe(200);

    const wsAInitial = await agentA.get('/api/workspace');
    expect(wsAInitial.status).toBe(200);
    expect(wsAInitial.body.dataMode).toBe('account');
    expect(wsAInitial.body.business.name).toBe('Sunrise Chai House');

    // Business A saves a secret custom product
    const saveARes = await agentA.put('/api/workspace/business').send({
      ...wsAInitial.body.business,
      products: [
        {
          id: 'prod-secret-a',
          name: 'Secret Saffron Chai',
          sellingPrice: 250,
          unitCost: 70,
          category: 'Beverages',
        },
      ],
    });
    expect(saveARes.status).toBe(200);

    // Register Business B in a separate agent
    const agentB = request.agent(app);
    const regB = await agentB.post('/api/auth/register').send({
      businessName: 'Lotus Florist',
      email: 'team@lotusflorist.com',
      password: 'florist-password-99',
    });
    expect(regB.status).toBe(201);

    const wsB = await agentB.get('/api/workspace');
    expect(wsB.status).toBe(200);
    expect(wsB.body.dataMode).toBe('account');
    expect(wsB.body.business.name).toBe('Lotus Florist');
    expect(JSON.stringify(wsB.body)).not.toContain('Secret Saffron Chai');

    // Unauthenticated Demo Mode must not see Business A or Business B data
    const demoWs = await request(app).get('/api/workspace');
    expect(demoWs.status).toBe(200);
    expect(demoWs.body.dataMode).toBe('demo');
    expect(demoWs.body.business.name).toBe('Filter & Crumb Bakehouse');
    expect(JSON.stringify(demoWs.body)).not.toContain('Secret Saffron Chai');
    expect(JSON.stringify(demoWs.body)).not.toContain('Lotus Florist');
  });

  it('clears the session cookie on logout so /api/auth/me returns authenticated: false', async () => {
    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/login').send({
      email: 'team@lotusflorist.com',
      password: 'florist-password-99',
    });
    expect(loginRes.status).toBe(200);

    const beforeLogout = await agent.get('/api/auth/me');
    expect(beforeLogout.body.authenticated).toBe(true);

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    const afterLogout = await agent.get('/api/auth/me');
    expect(afterLogout.status).toBe(200);
    expect(afterLogout.body).toEqual({
      authenticated: false,
      user: null,
    });
  });

  it('blocks authenticated business accounts from resetting Demo Mode (HTTP 403) and enforces login rate limits (HTTP 429)', async () => {
    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/login').send({
      email: 'owner@sunrisechai.com',
      password: 'strong-password-123',
    });
    expect(loginRes.status).toBe(200);

    const forbiddenReset = await agent.post('/api/workspace/reset');
    expect(forbiddenReset.status).toBe(403);

    // Earlier auth.test.ts calls used 5 of the 10 allowed requests; exhaust remaining quota to verify HTTP 429
    let hit429 = false;
    for (let i = 0; i < 10; i++) {
      const attempt = await request(app).post('/api/auth/login').send({
        email: 'owner@sunrisechai.com',
        password: 'wrong-password',
      });
      if (attempt.status === 429) {
        hit429 = true;
        break;
      }
    }
    expect(hit429).toBe(true);
  });
});
