import { auditOffer, computeRedemptionProfit } from '../../../shared/profitEngine.js';
import type {
  BusinessProfile,
  Campaign,
  ProductItem,
  Redemption,
  RedemptionChannel,
  WorkspaceSnapshot,
} from '../../../shared/types.js';

export function createDemoSeed(): WorkspaceSnapshot {
  const now = new Date().toISOString();

  const products: ProductItem[] = [
    {
      id: 'prod-filter-chai',
      name: 'Madras Filter Coffee + Cookie Combo',
      sellingPrice: 190,
      unitCost: 62,
      category: 'Beverages',
    },
    {
      id: 'prod-cinnamon-roll',
      name: 'Cardamom Cinnamon Roll',
      sellingPrice: 160,
      unitCost: 58,
      category: 'Pastry',
    },
    {
      id: 'prod-sourdough',
      name: 'Artisan Sourdough Loaf',
      sellingPrice: 280,
      unitCost: 105,
      category: 'Bakery',
    },
    {
      id: 'prod-focaccia-box',
      name: 'Savory Focaccia Melt Box',
      sellingPrice: 340,
      unitCost: 145,
      category: 'Savory',
    },
  ];

  const business: BusinessProfile = {
    id: 'biz-filter-crumb',
    name: 'Filter & Crumb Bakehouse',
    category: 'Neighborhood Bakery & Coffee Bar',
    location: 'Indiranagar, Bengaluru',
    slowHours: 'Tue–Thu, 2:30 PM – 5:30 PM',
    currency: 'INR',
    language: 'English',
    brandTone: 'Warm & Local',
    monthlyBudget: 2500,
    products,
    updatedAt: now,
  };

  const targetProduct = products[0];
  const auditedOffer = auditOffer(
    {
      type: 'percent',
      value: 15,
      minOrderValue: 350,
      targetProductId: targetProduct.id,
      headline: '15% off afternoon coffee & bakes on orders ₹350+',
      couponCode: 'CRUMB15',
      validDays: 14,
    },
    targetProduct,
    350
  );

  const demoCampaign: Campaign = {
    id: 'camp-demo-crumb15',
    version: 1,
    parentCampaignId: null,
    title: 'Afternoon Filter & Roll Pause',
    status: 'active',
    goal: 'Boost Tue–Thu 2:30–5:30 PM walk-in & WhatsApp combo orders above ₹350',
    targetSegment: {
      id: 'seg-remote-workers',
      name: 'Neighborhood Remote Workers',
      description: 'Freelancers and hybrid staff nearby looking for a quiet afternoon coffee + warm snack.',
      buyingTrigger: 'Afternoon slump craving paired with a clear minimum-basket combo deal.',
      bestChannel: 'WhatsApp',
      peakTime: 'Tue–Thu, 2:30 PM – 5:00 PM',
    },
    offer: auditedOffer,
    promoContent: {
      whatsappMessage:
        'Fresh cardamom rolls just came out of the oven at Filter & Crumb Bakehouse! Drop by between 2:30–5:30 PM (Tue–Thu) or reply to order. Use code CRUMB15 for 15% off orders ₹350+ (valid 14 days).',
      instagramCaption:
        '3 PM slump solved in Indiranagar. Pair our Madras Filter Coffee + Cookie Combo with a warm Cardamom Roll and take 15% off baskets ₹350+ with code CRUMB15.',
      reelHook: 'POV: Your 3 PM desk break smells like roasted coffee and warm cardamom.',
      hashtags: ['#IndiranagarEats', '#BengaluruCafes', '#FilterCoffee', '#NeighborhoodBakery', '#CRUMB15'],
      storefrontCopy:
        'Afternoon Bakehouse Pause (Tue–Thu, 2:30–5:30 PM): Mention code CRUMB15 at the counter for 15% off bills ₹350 and above.',
      posterEyebrow: 'WEEKDAY 2:30–5:30 PM',
      posterHeadline: 'Afternoon Coffee & Roll',
      posterSubline: '15% off orders ₹350+ on Tue–Thu',
      posterCta: 'Show code CRUMB15 at counter',
      followUpReminder:
        'Last chance this week! Drop by Filter & Crumb before 5:30 PM or reply with CRUMB15 for 15% off orders ₹350+.',
      reelSteps: [
        'Hook (2s): Pouring fresh filter coffee beside warm cardamom rolls.',
        'Show Product (5s): Close-up of the cookie & roll combo.',
        'Show Code (3s): Text overlay "Use CRUMB15 · 15% off ₹350+".',
      ],
    },
    adSpend: 350,
    reportedReach: 240,
    aiSource: 'fallback',
    latestOptimization: null,
    createdAt: now,
    updatedAt: now,
  };

  const sampleOrders: Array<{
    id: string;
    orderValue: number;
    channel: RedemptionChannel;
    note: string;
    hoursAgo: number;
  }> = [
    {
      id: 'red-demo-1',
      orderValue: 410,
      channel: 'WhatsApp',
      note: '2 coffee combos pre-ordered for 3:30 PM pickup',
      hoursAgo: 48,
    },
    {
      id: 'red-demo-2',
      orderValue: 520,
      channel: 'Walk-In',
      note: 'Table of two remote workers, showed storefront card',
      hoursAgo: 30,
    },
    {
      id: 'red-demo-3',
      orderValue: 380,
      channel: 'WhatsApp',
      note: 'Office snack order from 12th Main',
      hoursAgo: 20,
    },
    {
      id: 'red-demo-4',
      orderValue: 460,
      channel: 'Instagram',
      note: 'Saw afternoon reel story, redeemed at counter',
      hoursAgo: 6,
    },
  ];

  const redemptions: Redemption[] = sampleOrders.map((entry) => {
    const math = computeRedemptionProfit(entry.orderValue, demoCampaign, products);
    return {
      id: entry.id,
      campaignId: demoCampaign.id,
      couponCode: demoCampaign.offer.couponCode,
      orderValue: entry.orderValue,
      discountAmount: math.discountAmount,
      estimatedUnitCost: math.estimatedUnitCost,
      netProfitContribution: math.netProfitContribution,
      channel: entry.channel,
      note: entry.note,
      recordedAt: new Date(Date.now() - entry.hoursAgo * 3600 * 1000).toISOString(),
    };
  });

  return {
    dataMode: 'demo',
    business,
    campaigns: [demoCampaign],
    redemptions,
  };
}
