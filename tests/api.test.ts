import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/src/app.js';
import { clearAICache } from '../server/src/services/geminiClient.js';

const testStorePath = path.join(os.tmpdir(), `marketmate-test-${Date.now()}.json`);
const app = createApp();

describe('MarketMate AI API Integration', () => {
  beforeAll(() => {
    process.env.MARKETMATE_STORE_PATH = testStorePath;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
    clearAICache();
  });

  afterAll(async () => {
    delete process.env.MARKETMATE_STORE_PATH;
    await fs.rm(testStorePath, { force: true }).catch(() => {});
  });

  it('GET /api/health returns 200 with safe config metadata', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.geminiReady).toBe(false);
    expect(res.body.storageMode).toBe('local-json');
  });

  it('persists business edits, campaigns, and redemptions across reads', async () => {
    const initial = await request(app).get('/api/workspace');
    expect(initial.status).toBe(200);
    expect(initial.body.dataMode).toBe('demo');
    expect(initial.body.business.products.length).toBeGreaterThan(0);

    const updatedBizPayload = {
      ...initial.body.business,
      name: 'Test Bakehouse',
      products: [
        ...initial.body.business.products,
        {
          id: 'prod-test-tart',
          name: 'Almond Tart',
          sellingPrice: 220,
          unitCost: 70,
          category: 'Pastry',
        },
      ],
    };

    const putRes = await request(app).put('/api/workspace/business').send(updatedBizPayload);
    expect(putRes.status).toBe(200);
    expect(putRes.body.name).toBe('Test Bakehouse');

    // Verify persisted on disk in a fresh GET
    const reloaded = await request(app).get('/api/workspace');
    expect(reloaded.status).toBe(200);
    expect(reloaded.body.business.name).toBe('Test Bakehouse');
    expect(reloaded.body.business.products.some((p: { id: string }) => p.id === 'prod-test-tart')).toBe(true);

    // Log a redemption against the seeded campaign
    const campaignId = reloaded.body.campaigns[0].id;
    const redRes = await request(app).post('/api/workspace/redemptions').send({
      campaignId,
      orderValue: 500,
      channel: 'WhatsApp',
      note: 'Integration test order',
    });
    expect(redRes.status).toBe(201);
    expect(redRes.body.orderValue).toBe(500);
    expect(redRes.body.discountAmount).toBe(75);
  });

  it('returns fallback AI strategy, caches repeats, and rejects invalid input with 400', async () => {
    const ws = await request(app).get('/api/workspace');
    const strategyPayload = {
      business: ws.body.business,
      goal: 'Boost weekday afternoon orders',
    };

    const first = await request(app).post('/api/ai/strategy').send(strategyPayload);
    expect(first.status).toBe(200);
    expect(first.body.aiSource).toBe('fallback');
    expect(first.body.cached).toBe(false);
    expect(first.body.segments.length).toBeGreaterThanOrEqual(3);
    expect(first.body.campaigns.length).toBe(3);

    const second = await request(app).post('/api/ai/strategy').send(strategyPayload);
    expect(second.status).toBe(200);
    expect(second.body.cached).toBe(true);

    const invalid = await request(app).post('/api/ai/strategy').send({
      business: { name: 'X', products: [] },
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toBeTruthy();
    const bodyJson = JSON.stringify(invalid.body);
    expect(bodyJson).not.toContain('stack');
    expect(bodyJson).not.toContain('.ts:');
    expect(bodyJson).not.toContain('node_modules');
  });

  it('generates localized content embedding coupon code and optimizes campaign outcomes', async () => {
    const ws = await request(app).get('/api/workspace');
    const camp = ws.body.campaigns[0];

    const contentRes = await request(app).post('/api/ai/content').send({
      business: ws.body.business,
      campaignTitle: camp.title,
      goal: camp.goal,
      targetSegment: camp.targetSegment,
      offer: {
        type: camp.offer.type,
        value: camp.offer.value,
        minOrderValue: camp.offer.minOrderValue,
        targetProductId: camp.offer.targetProductId,
        headline: camp.offer.headline,
        couponCode: 'CHAI300',
        validDays: 14,
      },
      language: 'Hinglish',
    });

    expect(contentRes.status).toBe(200);
    expect(contentRes.body.aiSource).toBe('fallback');
    expect(contentRes.body.whatsappMessage).toContain('CHAI300');
    expect(contentRes.body.instagramCaption).toContain('CHAI300');
    expect(contentRes.body.storefrontCopy).toContain('CHAI300');
    expect(contentRes.body.posterEyebrow).toBeTruthy();
    expect(contentRes.body.posterHeadline).toBeTruthy();
    expect(contentRes.body.posterSubline).toBeTruthy();
    expect(contentRes.body.posterCta).toContain('CHAI300');
    expect(contentRes.body.followUpReminder).toContain('CHAI300');
    expect(contentRes.body.reelSteps.length).toBeGreaterThanOrEqual(1);

    const optRes = await request(app).post('/api/ai/optimize').send({
      business: ws.body.business,
      campaign: camp,
      redemptions: ws.body.redemptions,
    });
    expect(optRes.status).toBe(200);
    expect(optRes.body.aiSource).toBe('fallback');
    expect(optRes.body.improvements.length).toBeGreaterThan(0);
    expect(optRes.body.suggestedNextOffer.couponCode).toBeTruthy();
  });

  it('creates campaigns, patches spend/optimization, handles 404, and resets Demo Mode', async () => {
    const ws = await request(app).get('/api/workspace');
    const baseCamp = ws.body.campaigns[0];

    const createRes = await request(app).post('/api/workspace/campaigns').send({
      version: 2,
      parentCampaignId: baseCamp.id,
      title: 'Afternoon Filter Pause v2',
      status: 'active',
      goal: baseCamp.goal,
      targetSegment: baseCamp.targetSegment,
      offer: {
        ...baseCamp.offer,
        couponCode: 'CRUMBV2',
        minOrderValue: 400,
      },
      promoContent: baseCamp.promoContent,
      adSpend: 200,
      reportedReach: null,
      aiSource: 'fallback',
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.offer.couponCode).toBe('CRUMBV2');
    expect(createRes.body.version).toBe(2);

    const patchRes = await request(app)
      .patch(`/api/workspace/campaigns/${createRes.body.id}`)
      .send({ adSpend: 500, status: 'completed' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.adSpend).toBe(500);
    expect(patchRes.body.status).toBe('completed');

    const missingPatch = await request(app)
      .patch('/api/workspace/campaigns/non-existent-id')
      .send({ adSpend: 100 });
    expect(missingPatch.status).toBe(404);

    const resetRes = await request(app).post('/api/workspace/reset');
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.campaigns.length).toBe(1);
    expect(resetRes.body.campaigns[0].offer.couponCode).toBe('CRUMB15');
  });
});
