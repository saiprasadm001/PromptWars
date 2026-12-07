import type {
  Campaign,
  CampaignLedgerSummary,
  CurrencyCode,
  OfferAudit,
  OfferConfig,
  ProductItem,
  Redemption,
  RedemptionChannel,
  SafetyStatus,
} from './types.js';

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; locale: string; label: string }> = {
  INR: { symbol: '₹', locale: 'en-IN', label: 'INR (₹)' },
  USD: { symbol: '$', locale: 'en-US', label: 'USD ($)' },
  EUR: { symbol: '€', locale: 'en-IE', label: 'EUR (€)' },
  GBP: { symbol: '£', locale: 'en-GB', label: 'GBP (£)' },
};

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number, currency: CurrencyCode = 'INR'): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.INR;
  const absFormatted = new Intl.NumberFormat(meta.locale, {
    minimumFractionDigits: Number.isInteger(round2(amount)) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(round2(amount)));
  return amount < 0 ? `-${meta.symbol}${absFormatted}` : `${meta.symbol}${absFormatted}`;
}

export function computeProductMargin(sellingPrice: number, unitCost: number): {
  unitProfit: number;
  marginPct: number;
} {
  if (sellingPrice <= 0) {
    return { unitProfit: 0, marginPct: 0 };
  }
  const unitProfit = round2(sellingPrice - unitCost);
  const marginPct = round2((unitProfit / sellingPrice) * 100);
  return { unitProfit, marginPct };
}

export function generateCouponCode(seedText: string, suffix = '15'): string {
  const cleanedWords = seedText
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const prefixSource = cleanedWords.find((w) => w.length >= 3) ?? cleanedWords[0] ?? 'SHOP';
  const prefix = prefixSource.slice(0, 5);
  const cleanSuffix = suffix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || '15';
  const code = `${prefix}${cleanSuffix}`.slice(0, 12);
  return code.length >= 3 ? code : `${code}SAVE`.slice(0, 6);
}

/**
 * Audits an offer against the target product's real unit cost and minimum basket requirement.
 * Returns post-discount margin %, unit profit, breakeven orders, and safety status.
 */
export function auditOffer(
  offer: OfferConfig,
  product: ProductItem,
  estimatedPromoSpend = 0
): OfferAudit {
  const sellingPrice = Math.max(product.sellingPrice, 0.01);
  const cogsRatio = Math.max(0, product.unitCost / sellingPrice);

  // If minOrderValue exceeds the target product price, model blended basket COGS using the product's cost ratio.
  const qualifyingBasketValue = round2(
    offer.minOrderValue > sellingPrice ? offer.minOrderValue : sellingPrice
  );
  const estimatedBasketCost = round2(
    offer.minOrderValue > sellingPrice ? qualifyingBasketValue * cogsRatio : product.unitCost
  );

  let rawDiscount = 0;
  if (offer.type === 'percent') {
    rawDiscount = qualifyingBasketValue * (Math.min(Math.max(offer.value, 0), 95) / 100);
  } else {
    // Both flat discount and bundle add-on value reduce net realized contribution by offer.value.
    rawDiscount = Math.max(offer.value, 0);
  }

  const discountAmountOnTarget = round2(rawDiscount);
  const netRealizedRevenue = round2(qualifyingBasketValue - discountAmountOnTarget);
  const unitProfitAfterDiscount = round2(netRealizedRevenue - estimatedBasketCost);

  let unitMarginAfterDiscountPct = 0;
  if (netRealizedRevenue > 0) {
    unitMarginAfterDiscountPct = round2((unitProfitAfterDiscount / netRealizedRevenue) * 100);
  } else if (unitProfitAfterDiscount < 0) {
    unitMarginAfterDiscountPct = -100;
  }

  let safetyStatus: SafetyStatus = 'Healthy';
  if (unitProfitAfterDiscount <= 0 || unitMarginAfterDiscountPct <= 0) {
    safetyStatus = 'Unprofitable';
  } else if (unitMarginAfterDiscountPct < 20) {
    safetyStatus = 'Thin';
  }

  let breakevenOrders: number | null = null;
  if (unitProfitAfterDiscount > 0) {
    breakevenOrders =
      estimatedPromoSpend > 0
        ? Math.max(1, Math.ceil(estimatedPromoSpend / unitProfitAfterDiscount))
        : 1;
  }

  return {
    ...offer,
    couponCode: offer.couponCode.trim().toUpperCase(),
    unitMarginAfterDiscountPct,
    unitProfitAfterDiscount,
    discountAmountOnTarget,
    qualifyingBasketValue,
    breakevenOrders,
    safetyStatus,
  };
}

export function computeRedemptionProfit(
  orderValue: number,
  campaign: Pick<Campaign, 'offer'>,
  products: ProductItem[]
): {
  discountAmount: number;
  estimatedUnitCost: number;
  netProfitContribution: number;
} {
  const safeOrder = Math.max(0, round2(orderValue));
  const targetProduct =
    products.find((p) => p.id === campaign.offer.targetProductId) ?? products[0];

  const cogsRatio = targetProduct
    ? Math.max(0, targetProduct.unitCost / Math.max(targetProduct.sellingPrice, 0.01))
    : 0.4;

  const estimatedUnitCost = round2(safeOrder * cogsRatio);

  let discountAmount = 0;
  if (safeOrder >= campaign.offer.minOrderValue || campaign.offer.minOrderValue === 0) {
    if (campaign.offer.type === 'percent') {
      discountAmount = round2(safeOrder * (campaign.offer.value / 100));
    } else {
      discountAmount = round2(Math.min(campaign.offer.value, safeOrder));
    }
  }

  const netProfitContribution = round2(safeOrder - discountAmount - estimatedUnitCost);
  return { discountAmount, estimatedUnitCost, netProfitContribution };
}

export function computeCampaignLedger(
  campaign: Pick<Campaign, 'id' | 'adSpend'>,
  allRedemptions: Redemption[]
): CampaignLedgerSummary {
  const redemptions = allRedemptions.filter((r) => r.campaignId === campaign.id);
  const channelBreakdown: Record<RedemptionChannel, { count: number; revenue: number }> = {
    WhatsApp: { count: 0, revenue: 0 },
    Instagram: { count: 0, revenue: 0 },
    'Walk-In': { count: 0, revenue: 0 },
    Other: { count: 0, revenue: 0 },
  };

  let grossRevenue = 0;
  let totalDiscountCost = 0;
  let totalEstimatedUnitCost = 0;
  let netProfitBeforeSpend = 0;

  for (const r of redemptions) {
    grossRevenue += r.orderValue;
    totalDiscountCost += r.discountAmount;
    totalEstimatedUnitCost += r.estimatedUnitCost;
    netProfitBeforeSpend += r.netProfitContribution;

    const bucket = channelBreakdown[r.channel] ?? channelBreakdown.Other;
    bucket.count += 1;
    bucket.revenue = round2(bucket.revenue + r.orderValue);
  }

  grossRevenue = round2(grossRevenue);
  totalDiscountCost = round2(totalDiscountCost);
  totalEstimatedUnitCost = round2(totalEstimatedUnitCost);
  netProfitBeforeSpend = round2(netProfitBeforeSpend);

  const adSpend = round2(campaign.adSpend || 0);
  const netProfitAfterSpend = round2(netProfitBeforeSpend - adSpend);
  const redemptionCount = redemptions.length;
  const averageOrderValue = redemptionCount > 0 ? round2(grossRevenue / redemptionCount) : 0;

  // ROI compares net profit after spend against total promotional investment (discount cost + adSpend).
  const totalPromoInvestment = round2(totalDiscountCost + adSpend);
  const roiPct =
    redemptionCount > 0 && totalPromoInvestment > 0
      ? round2((netProfitAfterSpend / totalPromoInvestment) * 100)
      : null;

  return {
    campaignId: campaign.id,
    redemptionCount,
    grossRevenue,
    totalDiscountCost,
    totalEstimatedUnitCost,
    netProfitBeforeSpend,
    netProfitAfterSpend,
    averageOrderValue,
    roiPct,
    channelBreakdown,
  };
}
