import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDemoSeed } from '../server/src/services/demoSeed.js';

const { mockGenerateContent } = vi.hoisted(() => ({
  mockGenerateContent: vi.fn(),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent: mockGenerateContent,
    },
  })),
}));

import {
  clearAICache,
  generateContentWithFallback,
  generateStrategyWithFallback,
} from '../server/src/services/geminiClient.js';

describe('geminiClient live parsing, retry, and fallback resilience', () => {
  const seed = createDemoSeed();

  beforeEach(() => {
    clearAICache();
    mockGenerateContent.mockReset();
    process.env.GEMINI_API_KEY = 'test-fake-key-for-unit-test';
    process.env.GEMINI_MODEL = 'gemini-test-model';
  });

  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
  });

  it('parses fenced Gemini JSON, normalizes hyphenated coupon codes & channels, and audits offers', async () => {
    const validStrategyJson = {
      segments: [
        {
          id: 'seg-1',
          name: 'Coffee Regulars',
          description: 'Neighborhood regulars visiting in the afternoon.',
          buyingTrigger: 'Afternoon coffee combo deal',
          bestChannel: 'walk-in',
          peakTime: '2:30 PM - 5:30 PM',
        },
        {
          id: 'seg-2',
          name: 'Remote Freelancers',
          description: 'Laptop workers nearby.',
          buyingTrigger: 'Quiet table + pastry discount',
          bestChannel: 'WhatsApp',
          peakTime: '3:00 PM',
        },
        {
          id: 'seg-3',
          name: 'Weekend Explorers',
          description: 'Instagram foodies within 3km.',
          buyingTrigger: 'Cardamom roll spotlight',
          bestChannel: 'Instagram',
          peakTime: 'Weekends',
        },
      ],
      campaigns: [
        {
          id: 'c-1',
          title: 'Afternoon Filter Pause',
          goal: 'Boost afternoon orders',
          segmentId: 'seg-1',
          rationale: 'High-margin coffee combo easily supports 15% off.',
          offer: {
            type: 'percent',
            value: 15,
            minOrderValue: 350,
            targetProductId: seed.business.products[0].id,
            headline: '15% off afternoon combos',
            couponCode: 'crumb-15',
            validDays: 14,
          },
        },
        {
          id: 'c-2',
          title: 'Roll Bundle',
          goal: 'Increase basket size',
          segmentId: 'seg-2',
          rationale: 'Combo adds value without hurting margin.',
          offer: {
            type: 'flat',
            value: 40,
            minOrderValue: 400,
            targetProductId: seed.business.products[1].id,
            headline: 'Flat 40 off 400+',
            couponCode: 'ROLL40',
            validDays: 10,
          },
        },
        {
          id: 'c-3',
          title: 'Sourdough Weekend',
          goal: 'Grow weekend sales',
          segmentId: 'seg-3',
          rationale: 'Sourdough has strong unit profit.',
          offer: {
            type: 'percent',
            value: 10,
            minOrderValue: 300,
            targetProductId: seed.business.products[2].id,
            headline: '10% off sourdough baskets',
            couponCode: 'LOAF10',
            validDays: 7,
          },
        },
      ],
    };

    mockGenerateContent.mockResolvedValueOnce({
      text: `\`\`\`json\n${JSON.stringify(validStrategyJson)}\n\`\`\``,
    });

    const res = await generateStrategyWithFallback(seed.business, 'Fill slow afternoon hours');
    expect(res.aiSource).toBe('gemini');
    expect(res.cached).toBe(false);
    expect(res.segments[0].bestChannel).toBe('Walk-In');
    expect(res.campaigns[0].offer.couponCode).toBe('CRUMB15');
    expect(res.campaigns[0].offer.safetyStatus).toBe('Healthy');
  });

  it('retries once on transient 429 error and succeeds on second attempt', async () => {
    const camp = seed.campaigns[0];
    const validContent = {
      whatsappMessage: 'Fresh cardamom rolls! Use code CRUMB15 on orders ₹350+.',
      instagramCaption: 'Afternoon break in Indiranagar with code CRUMB15.',
      reelHook: 'Your 3 PM coffee break just got better.',
      hashtags: ['#Coffee', '#Bakery', '#CRUMB15'],
      storefrontCopy: 'Show code CRUMB15 at counter for 15% off ₹350+.',
      posterEyebrow: 'AFTERNOON SPECIAL',
      posterHeadline: '15% Off Coffee & Rolls',
      posterSubline: 'Valid on orders ₹350+ Tue–Thu',
      posterCta: 'Show code CRUMB15',
      followUpReminder: 'Last day to use CRUMB15!',
      reelSteps: ['Show coffee pour', 'State 15% deal', 'Display CRUMB15'],
    };

    mockGenerateContent
      .mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED temporary spike'))
      .mockResolvedValueOnce({ text: JSON.stringify(validContent) });

    const res = await generateContentWithFallback({
      business: seed.business,
      campaignTitle: camp.title,
      goal: camp.goal,
      targetSegment: camp.targetSegment,
      offer: camp.offer,
      language: 'English',
    });

    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(res.aiSource).toBe('gemini');
    expect(res.posterHeadline).toBe('15% Off Coffee & Rolls');
  });

  it('degrades cleanly to fallback mode when Gemini returns malformed JSON', async () => {
    mockGenerateContent.mockResolvedValueOnce({ text: '{broken-json' });

    const res = await generateStrategyWithFallback(seed.business, 'Test resilience');
    expect(res.aiSource).toBe('fallback');
    expect(res.segments.length).toBeGreaterThanOrEqual(3);
    expect(res.campaigns.length).toBe(3);
  });
});
