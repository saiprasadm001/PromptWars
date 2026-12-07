import { describe, expect, it } from 'vitest';
import {
  auditOffer,
  computeCampaignLedger,
  computeProductMargin,
  computeRedemptionProfit,
  generateCouponCode,
} from '../shared/profitEngine.js';
import type { ProductItem, Redemption } from '../shared/types.js';

const coffeeCombo: ProductItem = {
  id: 'prod-coffee',
  name: 'Filter Coffee + Cookie',
  sellingPrice: 200,
  unitCost: 80,
  category: 'Beverages',
};

const zeroCostService: ProductItem = {
  id: 'prod-consult',
  name: 'Style Consultation',
  sellingPrice: 500,
  unitCost: 0,
  category: 'Services',
};

describe('profitEngine', () => {
  it('computes product margin and unit profit accurately', () => {
    const res = computeProductMargin(200, 80);
    expect(res.unitProfit).toBe(120);
    expect(res.marginPct).toBe(60);
  });

  it('handles zero selling price safely without division by zero', () => {
    const res = computeProductMargin(0, 50);
    expect(res.unitProfit).toBe(0);
    expect(res.marginPct).toBe(0);
  });

  it('audits a healthy percentage offer with minimum basket', () => {
    const audit = auditOffer(
      {
        type: 'percent',
        value: 15,
        minOrderValue: 350,
        targetProductId: coffeeCombo.id,
        headline: '15% off ₹350+',
        couponCode: 'COFF15',
        validDays: 14,
      },
      coffeeCombo,
      300
    );

    expect(audit.qualifyingBasketValue).toBe(350);
    expect(audit.discountAmountOnTarget).toBe(52.5);
    expect(audit.unitProfitAfterDiscount).toBe(157.5);
    expect(audit.safetyStatus).toBe('Healthy');
    expect(audit.breakevenOrders).toBe(2);
  });

  it('flags Thin Margin when post-discount margin is >0% and <20%', () => {
    // Price 200, cost 80 (40% COGS). 52% discount => net revenue 96, cost 80 => profit 16 (16.67%) -> Thin
    const audit = auditOffer(
      {
        type: 'percent',
        value: 52,
        minOrderValue: 0,
        targetProductId: coffeeCombo.id,
        headline: '52% flash',
        couponCode: 'FLASH52',
        validDays: 3,
      },
      coffeeCombo,
      200
    );

    expect(audit.unitProfitAfterDiscount).toBe(16);
    expect(audit.unitMarginAfterDiscountPct).toBeCloseTo(16.67, 1);
    expect(audit.safetyStatus).toBe('Thin');
  });

  it('flags Unprofitable and null breakeven when discount wipes out margin', () => {
    // Price 200, cost 80. 70% off => discount 140, net revenue 60, profit -20
    const audit = auditOffer(
      {
        type: 'percent',
        value: 70,
        minOrderValue: 0,
        targetProductId: coffeeCombo.id,
        headline: '70% off',
        couponCode: 'LOSS70',
        validDays: 7,
      },
      coffeeCombo,
      500
    );

    expect(audit.unitProfitAfterDiscount).toBe(-20);
    expect(audit.safetyStatus).toBe('Unprofitable');
    expect(audit.breakevenOrders).toBeNull();
  });

  it('handles zero-cost services and bundle offers cleanly', () => {
    const audit = auditOffer(
      {
        type: 'bundle',
        value: 100,
        minOrderValue: 500,
        targetProductId: zeroCostService.id,
        headline: 'Free add-on worth 100',
        couponCode: 'STYLE100',
        validDays: 10,
      },
      zeroCostService,
      0
    );

    expect(audit.unitProfitAfterDiscount).toBe(400);
    expect(audit.unitMarginAfterDiscountPct).toBe(100);
    expect(audit.safetyStatus).toBe('Healthy');
    expect(audit.breakevenOrders).toBe(1);
  });

  it('computes redemption profit and zero-redemption ROI safely', () => {
    const offer = auditOffer(
      {
        type: 'flat',
        value: 50,
        minOrderValue: 300,
        targetProductId: coffeeCombo.id,
        headline: 'Flat 50 off 300+',
        couponCode: 'FLAT50',
        validDays: 10,
      },
      coffeeCombo,
      200
    );

    const emptyLedger = computeCampaignLedger({ id: 'c1', adSpend: 200 }, []);
    expect(emptyLedger.redemptionCount).toBe(0);
    expect(emptyLedger.roiPct).toBeNull();

    const r1Math = computeRedemptionProfit(400, { offer }, [coffeeCombo]);
    expect(r1Math.discountAmount).toBe(50);
    expect(r1Math.estimatedUnitCost).toBe(160);
    expect(r1Math.netProfitContribution).toBe(190);

    const r2Math = computeRedemptionProfit(200, { offer }, [coffeeCombo]);
    // Below minOrderValue 300 -> 0 discount
    expect(r2Math.discountAmount).toBe(0);
    expect(r2Math.netProfitContribution).toBe(120);

    const redemptions: Redemption[] = [
      {
        id: 'r1',
        campaignId: 'c1',
        couponCode: 'FLAT50',
        orderValue: 400,
        ...r1Math,
        channel: 'WhatsApp',
        note: '',
        recordedAt: new Date().toISOString(),
      },
      {
        id: 'r2',
        campaignId: 'c1',
        couponCode: 'FLAT50',
        orderValue: 200,
        ...r2Math,
        channel: 'Walk-In',
        note: '',
        recordedAt: new Date().toISOString(),
      },
    ];

    const summary = computeCampaignLedger({ id: 'c1', adSpend: 100 }, redemptions);
    expect(summary.redemptionCount).toBe(2);
    expect(summary.grossRevenue).toBe(600);
    expect(summary.totalDiscountCost).toBe(50);
    expect(summary.netProfitBeforeSpend).toBe(310);
    expect(summary.netProfitAfterSpend).toBe(210);
    expect(summary.averageOrderValue).toBe(300);
    // Promo investment = 50 discount + 100 adSpend = 150 -> ROI = 210/150 * 100 = 140%
    expect(summary.roiPct).toBe(140);
    expect(summary.channelBreakdown.WhatsApp.count).toBe(1);
    expect(summary.channelBreakdown['Walk-In'].count).toBe(1);
  });

  it('generates clean uppercase alphanumeric coupon codes', () => {
    const code = generateCouponCode('Cardamom Roll!', '15');
    expect(code).toMatch(/^[A-Z0-9]{3,14}$/);
    expect(code).toBe('CARDA15');
  });
});
