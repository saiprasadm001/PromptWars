import {
  CURRENCY_META,
  auditOffer,
  computeCampaignLedger,
  computeProductMargin,
  formatMoney,
  generateCouponCode,
} from '../../../shared/profitEngine.js';
import type {
  BusinessProfile,
  Campaign,
  CustomerSegment,
  OfferConfig,
  OptimizationReport,
  ProductItem,
  PromoContent,
  Redemption,
  SupportedLanguage,
} from '../../../shared/types.js';

function pickProductsForStrategy(products: ProductItem[]): ProductItem[] {
  const sorted = [...products].sort((a, b) => {
    const mA = computeProductMargin(a.sellingPrice, a.unitCost).marginPct;
    const mB = computeProductMargin(b.sellingPrice, b.unitCost).marginPct;
    return mB - mA;
  });
  return [sorted[0], sorted[1] ?? sorted[0], sorted[2] ?? sorted[0]];
}

function safeDiscountPercent(product: ProductItem): number {
  const { marginPct } = computeProductMargin(product.sellingPrice, product.unitCost);
  if (marginPct >= 55) return 15;
  if (marginPct >= 35) return 10;
  return 5;
}

export function generateFallbackStrategy(
  business: Omit<BusinessProfile, 'updatedAt' | 'id'> & { id?: string },
  goal: string
): {
  segments: CustomerSegment[];
  campaigns: Array<{
    id: string;
    title: string;
    goal: string;
    segmentId: string;
    targetSegment: CustomerSegment;
    offer: ReturnType<typeof auditOffer>;
    rationale: string;
  }>;
} {
  const [topProd, secondProd, thirdProd] = pickProductsForStrategy(business.products);
  const symbol = CURRENCY_META[business.currency]?.symbol ?? '₹';

  const segments: CustomerSegment[] = [
    {
      id: 'seg-neighborhood-regulars',
      name: `${business.location.split(',')[0]} Repeat Regulars`,
      description: `Nearby residents and daily commuters who already trust ${business.name} and respond to quick WhatsApp updates.`,
      buyingTrigger: `Timely reminder during ${business.slowHours} with a simple basket bonus.`,
      bestChannel: 'WhatsApp',
      peakTime: business.slowHours,
    },
    {
      id: 'seg-local-explorers',
      name: 'Weekend & Discovery Crowd',
      description: `Local Instagram browsers within 3 km discovering ${business.category.toLowerCase()} spots through visual posts.`,
      buyingTrigger: `Signature ${secondProd.name} spotlight with an introductory add-on or bundle.`,
      bestChannel: 'Instagram',
      peakTime: 'Fri–Sun, 4:00 PM – 8:00 PM',
    },
    {
      id: 'seg-group-walkins',
      name: 'Walk-In Pair & Office Buyers',
      description: `Small office teams and pairs walking past ${business.location} who increase average ticket size when nudged at the counter.`,
      buyingTrigger: `Minimum-bill flat saving that rewards adding a second item.`,
      bestChannel: 'Walk-In',
      peakTime: '1:00 PM – 5:30 PM',
    },
  ];

  const pct1 = safeDiscountPercent(topProd);
  const minBasket1 = Math.round(topProd.sellingPrice * 1.6);
  const offer1Config: OfferConfig = {
    type: 'percent',
    value: pct1,
    minOrderValue: minBasket1,
    targetProductId: topProd.id,
    headline: `${pct1}% off ${topProd.name} baskets above ${symbol}${minBasket1}`,
    couponCode: generateCouponCode(topProd.name, String(pct1)),
    validDays: 14,
  };

  const flatValue = Math.max(10, Math.round(secondProd.sellingPrice * 0.12));
  const minBasket2 = Math.round(secondProd.sellingPrice * 1.8);
  const offer2Config: OfferConfig = {
    type: 'flat',
    value: flatValue,
    minOrderValue: minBasket2,
    targetProductId: secondProd.id,
    headline: `Flat ${symbol}${flatValue} off orders ${symbol}${minBasket2}+ featuring ${secondProd.name}`,
    couponCode: generateCouponCode(business.name, String(flatValue)),
    validDays: 10,
  };

  const bundleValue = Math.max(10, Math.round((thirdProd.sellingPrice - thirdProd.unitCost) * 0.35));
  const minBasket3 = Math.round(thirdProd.sellingPrice * 1.5);
  const offer3Config: OfferConfig = {
    type: 'bundle',
    value: bundleValue,
    minOrderValue: minBasket3,
    targetProductId: thirdProd.id,
    headline: `Combo perk worth ${symbol}${bundleValue} when pairing ${thirdProd.name} on ${symbol}${minBasket3}+ bills`,
    couponCode: generateCouponCode(thirdProd.name, 'PAIR'),
    validDays: 14,
  };

  const rawCampaigns = [
    {
      id: 'camp-sug-1',
      title: `${business.slowHours.split(',')[0]} ${topProd.name} Boost`,
      goal: goal || `Lift slow-hour traffic during ${business.slowHours}`,
      segment: segments[0],
      offerConfig: offer1Config,
      product: topProd,
      rationale: `${topProd.name} carries a ${computeProductMargin(topProd.sellingPrice, topProd.unitCost).marginPct.toFixed(0)}% gross margin, easily absorbing a ${pct1}% minimum-basket discount during ${business.slowHours}.`,
    },
    {
      id: 'camp-sug-2',
      title: `Basket-Builder Flat Saving on ${secondProd.name}`,
      goal: `Raise average order value above ${symbol}${minBasket2}`,
      segment: segments[2],
      offerConfig: offer2Config,
      product: secondProd,
      rationale: `Setting a ${symbol}${minBasket2} minimum bill protects unit margin while turning single-item walk-ins into multi-item orders.`,
    },
    {
      id: 'camp-sug-3',
      title: `${thirdProd.name} Discovery Pair`,
      goal: 'Convert Instagram discovery into tracked counter visits',
      segment: segments[1],
      offerConfig: offer3Config,
      product: thirdProd,
      rationale: `A value-added pairing worth ${symbol}${bundleValue} protects perceived price integrity better than blanket storewide markdowns.`,
    },
  ];

  const campaigns = rawCampaigns.map((c) => ({
    id: c.id,
    title: c.title,
    goal: c.goal,
    segmentId: c.segment.id,
    targetSegment: c.segment,
    offer: auditOffer(c.offerConfig, c.product, Math.round((business.monthlyBudget || 1000) * 0.25)),
    rationale: c.rationale,
  }));

  return { segments, campaigns };
}

export function generateFallbackContent(input: {
  business: Omit<BusinessProfile, 'updatedAt' | 'id'> & { id?: string };
  campaignTitle: string;
  goal: string;
  targetSegment: CustomerSegment;
  offer: OfferConfig;
  language?: SupportedLanguage;
}): PromoContent {
  const lang = input.language ?? input.business.language;
  const code = input.offer.couponCode.toUpperCase();
  const minText =
    input.offer.minOrderValue > 0
      ? ` (min order ${formatMoney(input.offer.minOrderValue, input.business.currency)})`
      : '';
  const shop = input.business.name;
  const loc = input.business.location;
  const headline = input.offer.headline;
  const tagBase = shop.replace(/[^A-Za-z0-9]/g, '').slice(0, 14) || 'LocalShop';
  const locTag = loc.split(',')[0].replace(/[^A-Za-z0-9]/g, '').slice(0, 14) || 'Neighborhood';

  if (lang === 'Hinglish') {
    return {
      whatsappMessage: `Namaste ${loc} fam! ${shop} mein aaj ka special: ${headline}${minText}. ${businessSlowNote(input.business.slowHours)} Counter ya WhatsApp order par code *${code}* use karein (valid ${input.offer.validDays} days).`,
      instagramCaption: `${loc} walo, break ka time ho gaya hai! ${shop} par aayein aur paayein: ${headline}${minText}. Order karte waqt code ${code} dikhayein — sirf ${input.offer.validDays} dino ke liye!`,
      reelHook: `POV: ${loc} mein jab craving hit kare aur code ${code} bill bachaye.`,
      hashtags: [`#${tagBase}`, `#${locTag}Specials`, '#SupportLocal', '#HinglishOffers', `#${code}`],
      storefrontCopy: `${shop} Counter Offer: ${headline}${minText}. Billing ke waqt code ${code} batayein (valid ${input.offer.validDays} days).`,
    };
  }

  if (lang === 'Hindi') {
    return {
      whatsappMessage: `नमस्ते ${loc}! ${shop} में आपके लिए खास ऑफ़र: ${headline}${minText}। ${input.business.slowHours} के दौरान कोड ${code} का उपयोग करें (वैधता ${input.offer.validDays} दिन)।`,
      instagramCaption: `${loc} के अपने पसंदीदा ${shop} पर आज ही पधारें। विशेष लाभ: ${headline}${minText}। काउंटर पर कोड ${code} दिखाएं।`,
      reelHook: `${loc} में स्वाद और बचत का सही मेल — आज ही आज़माएं।`,
      hashtags: [`#${tagBase}`, `#${locTag}`, '#LocalBusiness', '#SpecialOffer', `#${code}`],
      storefrontCopy: `${shop} विशेष सूचना: ${headline}${minText}। बिलिंग के समय कूपन कोड ${code} बताएं।`,
    };
  }

  if (lang === 'Tamil') {
    return {
      whatsappMessage: `வணக்கம் ${loc}! ${shop}-இல் சிறப்பு சலுகை: ${headline}${minText}. ${input.business.slowHours} நேரத்தில் ஆர்டர் செய்யும்போது ${code} குறியீட்டை பயன்படுத்தவும் (${input.offer.validDays} நாட்கள் செல்லுபடியாகும்).`,
      instagramCaption: `${loc}-இல் உள்ள ${shop}-க்கு வருகை தாருங்கள்! சலுகை: ${headline}${minText}. கவுண்டரில் ${code} குறியீட்டை காட்டுங்கள்.`,
      reelHook: `${loc}-இல் உங்கள் மாலை நேர ஸ்பெஷல் இப்போது ${code} உடன்!`,
      hashtags: [`#${tagBase}`, `#${locTag}`, '#TamilNaduLocal', '#ShopLocal', `#${code}`],
      storefrontCopy: `${shop} கவுண்டர் சலுகை: ${headline}${minText}. பில்லிங் செய்யும்போது ${code} குறியீட்டை குறிப்பிடவும்.`,
    };
  }

  if (lang === 'Spanish') {
    return {
      whatsappMessage: `¡Hola vecinos de ${loc}! En ${shop} tenemos una promo especial: ${headline}${minText}. Visítanos en ${input.business.slowHours} o pide por WhatsApp usando el código *${code}* (válido ${input.offer.validDays} días).`,
      instagramCaption: `Tu pausa favorita en ${loc} te espera en ${shop}. Aprovecha: ${headline}${minText}. Muestra el código ${code} al pagar.`,
      reelHook: `POV: Encuentras tu rincón favorito en ${loc} y ahorras con el código ${code}.`,
      hashtags: [`#${tagBase}`, `#${locTag}`, '#ComercioLocal', '#OfertaLocal', `#${code}`],
      storefrontCopy: `Promo en tienda (${shop}): ${headline}${minText}. Menciona el código ${code} en caja.`,
    };
  }

  return {
    whatsappMessage: `Hello from ${shop} in ${loc}! ${headline}${minText} — ideal during ${input.business.slowHours}. Reply here or show code *${code}* at the counter (valid ${input.offer.validDays} days).`,
    instagramCaption: `Local favorite in ${loc}: ${headline}${minText} at ${shop}. Designed for ${input.targetSegment.name.toLowerCase()}. Mention code ${code} when you order (valid ${input.offer.validDays} days).`,
    reelHook: `Stop scrolling if you are near ${loc} — here is your ${code} reason to drop by ${shop}.`,
    hashtags: [`#${tagBase}`, `#${locTag}Local`, '#NeighborhoodGems', '#ShopSmall', `#${code}`],
    storefrontCopy: `${shop} Counter Special (${input.business.slowHours}): ${headline}${minText}. Use coupon code ${code} at checkout.`,
  };
}

function businessSlowNote(slowHours: string): string {
  return slowHours ? `${slowHours} ke beech best availability milegi.` : '';
}

export function generateFallbackOptimization(input: {
  business: Omit<BusinessProfile, 'updatedAt' | 'id'> & { id?: string };
  campaign: Campaign;
  redemptions: Redemption[];
}): Omit<OptimizationReport, 'generatedAt' | 'aiSource'> {
  const ledger = computeCampaignLedger(input.campaign, input.redemptions);
  const currency = input.business.currency;
  const targetProduct =
    input.business.products.find((p) => p.id === input.campaign.offer.targetProductId) ??
    input.business.products[0];

  const channels = Object.entries(ledger.channelBreakdown)
    .sort((a, b) => b[1].count - a[1].count);
  const topChannel = channels[0]?.[1].count > 0 ? channels[0][0] : input.campaign.targetSegment.bestChannel;

  if (ledger.redemptionCount === 0) {
    const adjustedMin = Math.max(
      Math.round(targetProduct.sellingPrice * 1.25),
      Math.round((input.campaign.offer.minOrderValue || targetProduct.sellingPrice) * 0.85)
    );
    return {
      summary: `${input.campaign.title} (${input.campaign.offer.couponCode}) has 0 logged redemptions so far. Lowering the friction to redeem and tightening channel focus on ${topChannel} is recommended for v2.`,
      workedWell: [
        `Offer margin stays protected at ${input.campaign.offer.unitMarginAfterDiscountPct.toFixed(1)}% post-discount.`,
        `Coupon code ${input.campaign.offer.couponCode} is short and counter-ready.`,
      ],
      bottlenecks: [
        `No counter or WhatsApp redemptions have been recorded yet.`,
        input.campaign.offer.minOrderValue > targetProduct.sellingPrice * 1.6
          ? `Minimum order threshold (${formatMoney(input.campaign.offer.minOrderValue, currency)}) may feel too high for first-time buyers.`
          : `Distribution may need a direct ${topChannel} broadcast reminder during ${input.business.slowHours}.`,
      ],
      improvements: [
        {
          title: 'Lower the entry basket slightly while keeping margin > 25%',
          rationale: `Testing a ${formatMoney(adjustedMin, currency)} threshold makes the offer easier to claim on a solo visit.`,
          priority: 'High',
        },
        {
          title: `Lead with a direct ${topChannel} reminder during ${input.business.slowHours}`,
          rationale: 'Neighborhood offers convert best within 2 hours of the target slow window.',
          priority: 'High',
        },
        {
          title: 'Place the coupon code visibly at the billing counter',
          rationale: 'Walk-in customers convert when staff can apply the code in one tap.',
          priority: 'Medium',
        },
      ],
      suggestedNextOffer: {
        ...input.campaign.offer,
        minOrderValue: adjustedMin,
        couponCode: generateCouponCode(targetProduct.name, 'V2'),
        headline: `${input.campaign.offer.value}${input.campaign.offer.type === 'percent' ? '%' : ` ${CURRENCY_META[currency].symbol}`} off on orders ${formatMoney(adjustedMin, currency)}+`,
      },
    };
  }

  const discountRatio =
    ledger.grossRevenue > 0 ? (ledger.totalDiscountCost / ledger.grossRevenue) * 100 : 0;
  const isProfitable = ledger.netProfitAfterSpend > 0;
  const nextMinOrder = Math.round(
    Math.max(input.campaign.offer.minOrderValue, ledger.averageOrderValue * 1.1)
  );
  const nextValue =
    input.campaign.offer.type === 'percent' && discountRatio > 14
      ? Math.max(5, input.campaign.offer.value - 3)
      : input.campaign.offer.value;

  return {
    summary: `${input.campaign.title} recorded ${ledger.redemptionCount} redemptions generating ${formatMoney(ledger.grossRevenue, currency)} gross revenue and ${formatMoney(ledger.netProfitAfterSpend, currency)} net profit after ${formatMoney(ledger.totalDiscountCost, currency)} in discounts${input.campaign.adSpend > 0 ? ` and ${formatMoney(input.campaign.adSpend, currency)} promo spend` : ''}.`,
    workedWell: [
      `${topChannel} led conversions (${ledger.channelBreakdown[topChannel as keyof typeof ledger.channelBreakdown]?.count ?? ledger.redemptionCount} orders), validating channel fit.`,
      `Average basket reached ${formatMoney(ledger.averageOrderValue, currency)} with ${isProfitable ? 'positive' : 'negative'} net profit of ${formatMoney(ledger.netProfitAfterSpend, currency)}.`,
    ],
    bottlenecks: [
      discountRatio > 15
        ? `Discounts consumed ${discountRatio.toFixed(1)}% of gross revenue; tightening the offer or raising basket floor will retain more cash.`
        : `Order volume (${ledger.redemptionCount} redemptions) can scale further by repeating ${topChannel} sends before ${input.business.slowHours}.`,
      input.campaign.adSpend > ledger.netProfitBeforeSpend * 0.4
        ? `Promo spend (${formatMoney(input.campaign.adSpend, currency)}) took a large share of contribution margin.`
        : `Secondary channels beyond ${topChannel} contributed fewer orders.`,
    ],
    improvements: [
      {
        title: `Raise minimum basket to ${formatMoney(nextMinOrder, currency)} in v2`,
        rationale: `Your actual average bill is ${formatMoney(ledger.averageOrderValue, currency)}; nudging the floor by ~10% expands net profit per order.`,
        priority: 'High',
      },
      {
        title: `Double down on ${topChannel} timing`,
        rationale: `${topChannel} delivered your strongest response; schedule v2 broadcasts 90 minutes before ${input.business.slowHours}.`,
        priority: 'Medium',
      },
      {
        title: discountRatio > 15 ? 'Trim discount depth slightly to protect unit cash' : 'Pair coupon with a high-margin add-on',
        rationale: 'Preserves repeat-visit momentum while improving contribution margin.',
        priority: 'Medium',
      },
    ],
    suggestedNextOffer: {
      ...input.campaign.offer,
      value: nextValue,
      minOrderValue: nextMinOrder,
      couponCode: generateCouponCode(input.campaign.title, `V${input.campaign.version + 1}`),
      headline:
        input.campaign.offer.type === 'percent'
          ? `${nextValue}% off orders ${formatMoney(nextMinOrder, currency)}+`
          : input.campaign.offer.type === 'flat'
            ? `Flat ${formatMoney(nextValue, currency)} off orders ${formatMoney(nextMinOrder, currency)}+`
            : `Combo perk worth ${formatMoney(nextValue, currency)} on ${formatMoney(nextMinOrder, currency)}+`,
    },
  };
}
