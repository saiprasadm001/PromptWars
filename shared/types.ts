export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type SupportedLanguage = 'English' | 'Hindi' | 'Hinglish' | 'Tamil' | 'Spanish';

export type BrandTone = 'Warm & Local' | 'Playful' | 'Premium & Calm' | 'Direct';

export type OfferType = 'percent' | 'flat' | 'bundle';

export type SafetyStatus = 'Healthy' | 'Thin' | 'Unprofitable';

export type CampaignStatus = 'draft' | 'active' | 'completed';

export type RedemptionChannel = 'WhatsApp' | 'Instagram' | 'Walk-In' | 'Other';

export type AISource = 'gemini' | 'fallback';

export type DataMode = 'demo' | 'account' | 'live';

export interface AuthUser {
  id: string;
  email: string;
  businessName: string;
}

export interface AuthStatusResponse {
  authenticated: boolean;
  user: AuthUser | null;
}

export interface ProductItem {
  id: string;
  name: string;
  sellingPrice: number;
  unitCost: number;
  category: string;
}

export interface BusinessProfile {
  id: string;
  name: string;
  category: string;
  location: string;
  slowHours: string;
  currency: CurrencyCode;
  language: SupportedLanguage;
  brandTone: BrandTone;
  monthlyBudget: number;
  products: ProductItem[];
  updatedAt: string;
}

export interface CustomerSegment {
  id: string;
  name: string;
  description: string;
  buyingTrigger: string;
  bestChannel: RedemptionChannel;
  peakTime: string;
}

export interface OfferConfig {
  type: OfferType;
  value: number;
  minOrderValue: number;
  targetProductId: string;
  headline: string;
  couponCode: string;
  validDays: number;
}

export interface OfferAudit extends OfferConfig {
  unitMarginAfterDiscountPct: number;
  unitProfitAfterDiscount: number;
  discountAmountOnTarget: number;
  qualifyingBasketValue: number;
  breakevenOrders: number | null;
  safetyStatus: SafetyStatus;
}

export interface PromoContent {
  whatsappMessage: string;
  instagramCaption: string;
  reelHook: string;
  hashtags: string[];
  storefrontCopy: string;
  posterEyebrow: string;
  posterHeadline: string;
  posterSubline: string;
  posterCta: string;
  followUpReminder: string;
  reelSteps: string[];
}

export interface OptimizationSuggestion {
  title: string;
  rationale: string;
  priority: 'High' | 'Medium' | 'Low';
}

export interface OptimizationReport {
  summary: string;
  workedWell: string[];
  bottlenecks: string[];
  improvements: OptimizationSuggestion[];
  suggestedNextOffer: OfferConfig;
  generatedAt: string;
  aiSource: AISource;
}

export interface Campaign {
  id: string;
  version: number;
  parentCampaignId: string | null;
  title: string;
  status: CampaignStatus;
  goal: string;
  targetSegment: CustomerSegment;
  offer: OfferAudit;
  promoContent: PromoContent;
  adSpend: number;
  reportedReach: number | null;
  aiSource: AISource;
  latestOptimization: OptimizationReport | null;
  createdAt: string;
  updatedAt: string;
}

export interface Redemption {
  id: string;
  campaignId: string;
  couponCode: string;
  orderValue: number;
  discountAmount: number;
  estimatedUnitCost: number;
  netProfitContribution: number;
  channel: RedemptionChannel;
  note: string;
  recordedAt: string;
}

export interface WorkspaceSnapshot {
  dataMode: DataMode;
  business: BusinessProfile;
  campaigns: Campaign[];
  redemptions: Redemption[];
}

export interface CampaignSuggestion {
  id: string;
  title: string;
  goal: string;
  segmentId: string;
  targetSegment: CustomerSegment;
  offer: OfferAudit;
  rationale: string;
}

export interface StrategyResponse {
  aiSource: AISource;
  cached: boolean;
  segments: CustomerSegment[];
  campaigns: CampaignSuggestion[];
}

export interface ContentResponse extends PromoContent {
  aiSource: AISource;
  cached: boolean;
}

export interface OptimizeResponse extends OptimizationReport {
  cached: boolean;
}

export interface CampaignLedgerSummary {
  campaignId: string;
  redemptionCount: number;
  grossRevenue: number;
  totalDiscountCost: number;
  totalEstimatedUnitCost: number;
  netProfitBeforeSpend: number;
  netProfitAfterSpend: number;
  averageOrderValue: number;
  roiPct: number | null;
  channelBreakdown: Record<RedemptionChannel, { count: number; revenue: number }>;
}
