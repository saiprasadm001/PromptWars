import { z } from 'zod';

export const CurrencyCodeSchema = z.enum(['INR', 'USD', 'EUR', 'GBP']);
export const SupportedLanguageSchema = z.enum(['English', 'Hindi', 'Hinglish', 'Tamil', 'Spanish']);
export const BrandToneSchema = z.enum(['Warm & Local', 'Playful', 'Premium & Calm', 'Direct']);
export const OfferTypeSchema = z.enum(['percent', 'flat', 'bundle']);
export const SafetyStatusSchema = z.enum(['Healthy', 'Thin', 'Unprofitable']);
export const CampaignStatusSchema = z.enum(['draft', 'active', 'completed']);
export const RedemptionChannelSchema = z.enum(['WhatsApp', 'Instagram', 'Walk-In', 'Other']);

export const CouponCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{3,14}$/, 'Coupon code must be 3-14 uppercase letters or numbers');

export const ProductItemSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    name: z.string().trim().min(1, 'Product name is required').max(80),
    sellingPrice: z.number().finite().positive('Selling price must be greater than 0').max(1_000_000),
    unitCost: z.number().finite().min(0, 'Unit cost cannot be negative').max(1_000_000),
    category: z.string().trim().min(1).max(50),
  })
  .refine((p) => p.unitCost <= p.sellingPrice * 5, {
    message: 'Unit cost appears unrealistically high relative to selling price',
    path: ['unitCost'],
  });

export const BusinessProfileInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  name: z.string().trim().min(2, 'Business name is required').max(100),
  category: z.string().trim().min(2, 'Category is required').max(60),
  location: z.string().trim().min(2, 'Location is required').max(100),
  slowHours: z.string().trim().min(2, 'Slow hours window is required').max(100),
  currency: CurrencyCodeSchema,
  language: SupportedLanguageSchema,
  brandTone: BrandToneSchema,
  monthlyBudget: z.number().finite().min(0).max(10_000_000),
  products: z.array(ProductItemSchema).min(1, 'Add at least 1 product or service').max(12),
});

export const CustomerSegmentSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(260),
  buyingTrigger: z.string().trim().min(3).max(200),
  bestChannel: RedemptionChannelSchema,
  peakTime: z.string().trim().min(2).max(80),
});

export const OfferConfigSchema = z
  .object({
    type: OfferTypeSchema,
    value: z.number().finite().positive('Offer value must be positive').max(100_000),
    minOrderValue: z.number().finite().min(0).max(1_000_000),
    targetProductId: z.string().trim().min(1).max(64),
    headline: z.string().trim().min(2).max(120),
    couponCode: CouponCodeSchema,
    validDays: z.number().int().min(1).max(90),
  })
  .refine((o) => (o.type === 'percent' ? o.value <= 95 : true), {
    message: 'Percentage discount cannot exceed 95%',
    path: ['value'],
  });

export const OfferAuditSchema = OfferConfigSchema.and(
  z.object({
    unitMarginAfterDiscountPct: z.number().finite(),
    unitProfitAfterDiscount: z.number().finite(),
    discountAmountOnTarget: z.number().finite().min(0),
    qualifyingBasketValue: z.number().finite().min(0),
    breakevenOrders: z.number().int().positive().nullable(),
    safetyStatus: SafetyStatusSchema,
  })
);

export const ContentAIOutputSchema = z.object({
  whatsappMessage: z.string().trim().min(10).max(1500),
  instagramCaption: z.string().trim().min(10).max(2200),
  reelHook: z.string().trim().min(5).max(300),
  hashtags: z.array(z.string().trim().min(2).max(50)).min(1).max(15),
  storefrontCopy: z.string().trim().min(10).max(1000),
  posterEyebrow: z.string().trim().min(2).max(60),
  posterHeadline: z.string().trim().min(2).max(70),
  posterSubline: z.string().trim().min(4).max(100),
  posterCta: z.string().trim().min(3).max(80),
  followUpReminder: z.string().trim().min(8).max(500),
  reelSteps: z.array(z.string().trim().min(3).max(140)).min(1).max(4),
});

export const PromoContentSchema = z.object({
  whatsappMessage: z.string().trim().min(10).max(1500),
  instagramCaption: z.string().trim().min(10).max(2200),
  reelHook: z.string().trim().min(5).max(300),
  hashtags: z.array(z.string().trim().min(2).max(50)).min(1).max(15),
  storefrontCopy: z.string().trim().min(10).max(1000),
  posterEyebrow: z.string().trim().min(2).max(60).default('NEIGHBORHOOD SPECIAL'),
  posterHeadline: z.string().trim().min(2).max(70).default('Fresh Local Offer'),
  posterSubline: z.string().trim().min(4).max(100).default('Limited time savings at the counter'),
  posterCta: z.string().trim().min(3).max(80).default('Show code at counter'),
  followUpReminder: z.string().trim().min(8).max(500).default('Last day to claim your neighborhood offer!'),
  reelSteps: z.array(z.string().trim().min(3).max(140)).min(1).max(4).default([
    'Hook: Show your signature item fresh off the counter.',
    'Offer: Share the deal clearly in one sentence.',
    'Action: End with your coupon code on screen.',
  ]),
});

export const OptimizationSuggestionSchema = z.object({
  title: z.string().trim().min(3).max(100),
  rationale: z.string().trim().min(5).max(300),
  priority: z.enum(['High', 'Medium', 'Low']),
});

export const OptimizationReportSchema = z.object({
  summary: z.string().trim().min(10).max(500),
  workedWell: z.array(z.string().trim().min(3).max(220)).min(1).max(5),
  bottlenecks: z.array(z.string().trim().min(3).max(220)).min(1).max(5),
  improvements: z.array(OptimizationSuggestionSchema).min(1).max(5),
  suggestedNextOffer: OfferConfigSchema,
  generatedAt: z.string().trim().min(1),
  aiSource: z.enum(['gemini', 'fallback']),
});

export const CampaignInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  version: z.number().int().min(1).max(99).default(1),
  parentCampaignId: z.string().trim().max(64).nullable().default(null),
  title: z.string().trim().min(2).max(120),
  status: CampaignStatusSchema.default('active'),
  goal: z.string().trim().min(2).max(200),
  targetSegment: CustomerSegmentSchema,
  offer: OfferAuditSchema,
  promoContent: PromoContentSchema,
  adSpend: z.number().finite().min(0).max(1_000_000).default(0),
  reportedReach: z.number().int().min(0).max(10_000_000).nullable().default(null),
  aiSource: z.enum(['gemini', 'fallback']).default('fallback'),
});

export const CampaignPatchSchema = z.object({
  status: CampaignStatusSchema.optional(),
  adSpend: z.number().finite().min(0).max(1_000_000).optional(),
  reportedReach: z.number().int().min(0).max(10_000_000).nullable().optional(),
  latestOptimization: OptimizationReportSchema.nullable().optional(),
  promoContent: PromoContentSchema.optional(),
});

export const RedemptionInputSchema = z.object({
  campaignId: z.string().trim().min(1).max(64),
  orderValue: z.number().finite().positive('Order value must be greater than 0').max(1_000_000),
  channel: RedemptionChannelSchema,
  note: z.string().trim().max(200).optional().default(''),
});

export const StrategyRequestSchema = z.object({
  business: BusinessProfileInputSchema,
  goal: z.string().trim().max(200).optional().default('Boost slow-hour orders while protecting margin'),
});

export const StrategyAIOutputSchema = z.object({
  segments: z.array(CustomerSegmentSchema).min(3).max(4),
  campaigns: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(64),
        title: z.string().trim().min(2).max(120),
        goal: z.string().trim().min(2).max(200),
        segmentId: z.string().trim().min(1).max(64),
        rationale: z.string().trim().min(5).max(300),
        offer: OfferConfigSchema,
      })
    )
    .min(3)
    .max(3),
});

export const ContentRequestSchema = z.object({
  business: BusinessProfileInputSchema,
  campaignTitle: z.string().trim().min(2).max(120),
  goal: z.string().trim().min(2).max(200),
  targetSegment: CustomerSegmentSchema,
  offer: OfferConfigSchema,
  language: SupportedLanguageSchema.optional(),
});

export const OptimizeRequestSchema = z.object({
  business: BusinessProfileInputSchema,
  campaign: CampaignInputSchema.extend({ id: z.string().trim().min(1) }),
  redemptions: z.array(
    z.object({
      id: z.string(),
      orderValue: z.number().finite().positive(),
      discountAmount: z.number().finite().min(0),
      estimatedUnitCost: z.number().finite().min(0),
      netProfitContribution: z.number().finite(),
      channel: RedemptionChannelSchema,
      note: z.string().optional().default(''),
      recordedAt: z.string(),
    })
  ),
});

export const OptimizeAIOutputSchema = z.object({
  summary: z.string().trim().min(10).max(500),
  workedWell: z.array(z.string().trim().min(3).max(220)).min(1).max(5),
  bottlenecks: z.array(z.string().trim().min(3).max(220)).min(1).max(5),
  improvements: z.array(OptimizationSuggestionSchema).min(1).max(5),
  suggestedNextOffer: OfferConfigSchema,
});

export const RegisterInputSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name must be at least 2 characters').max(100),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(120),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or fewer'),
});

export const LoginInputSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(120),
  password: z.string().min(1, 'Password is required').max(128),
});
