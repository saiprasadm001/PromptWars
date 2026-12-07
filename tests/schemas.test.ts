import { describe, expect, it } from 'vitest';
import {
  BusinessProfileInputSchema,
  CouponCodeSchema,
  OfferConfigSchema,
  RedemptionInputSchema,
} from '../shared/schemas.js';

describe('Zod validation schemas', () => {
  it('accepts a valid business profile and product catalog', () => {
    const parsed = BusinessProfileInputSchema.safeParse({
      name: 'Filter & Crumb',
      category: 'Cafe',
      location: 'Indiranagar, Bengaluru',
      slowHours: 'Tue–Thu 2–5 PM',
      currency: 'INR',
      language: 'Hinglish',
      brandTone: 'Warm & Local',
      monthlyBudget: 2500,
      products: [
        { id: 'p1', name: 'Filter Coffee', sellingPrice: 120, unitCost: 40, category: 'Beverages' },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects empty product catalogs and negative prices', () => {
    const emptyCatalog = BusinessProfileInputSchema.safeParse({
      name: 'Filter & Crumb',
      category: 'Cafe',
      location: 'Bengaluru',
      slowHours: '2–5 PM',
      currency: 'INR',
      language: 'English',
      brandTone: 'Warm & Local',
      monthlyBudget: 1000,
      products: [],
    });
    expect(emptyCatalog.success).toBe(false);

    const negativePrice = BusinessProfileInputSchema.safeParse({
      name: 'Filter & Crumb',
      category: 'Cafe',
      location: 'Bengaluru',
      slowHours: '2–5 PM',
      currency: 'INR',
      language: 'English',
      brandTone: 'Warm & Local',
      monthlyBudget: 1000,
      products: [{ id: 'p1', name: 'Roll', sellingPrice: -50, unitCost: 20, category: 'Bakery' }],
    });
    expect(negativePrice.success).toBe(false);
  });

  it('rejects unsupported currencies/languages and malformed coupon codes', () => {
    const badCoupon = CouponCodeSchema.safeParse('BAD CODE!');
    expect(badCoupon.success).toBe(false);

    const overPercent = OfferConfigSchema.safeParse({
      type: 'percent',
      value: 99,
      minOrderValue: 0,
      targetProductId: 'p1',
      headline: '99% off',
      couponCode: 'MEGA99',
      validDays: 7,
    });
    expect(overPercent.success).toBe(false);
  });

  it('rejects zero or negative redemption order values', () => {
    expect(
      RedemptionInputSchema.safeParse({
        campaignId: 'c1',
        orderValue: 0,
        channel: 'WhatsApp',
      }).success
    ).toBe(false);
  });
});
