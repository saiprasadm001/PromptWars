import { CheckCircle2, Globe, Rocket, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { auditOffer, generateCouponCode } from '../../../shared/profitEngine.js';
import type {
  AISource,
  BusinessProfile,
  Campaign,
  ContentResponse,
  PromoContent,
  SupportedLanguage,
} from '../../../shared/types.js';
import type { LaunchCampaignDraft } from '../App';
import { ChannelPreviews } from '../components/ChannelPreviews';
import { apiFetch } from '../services/apiClient.js';
import type { CreateCampaignDraft } from '../services/repository.js';

const LANGUAGES: SupportedLanguage[] = ['English', 'Hindi', 'Hinglish', 'Tamil', 'Spanish'];

interface LaunchStageProps {
  business: BusinessProfile;
  draft: LaunchCampaignDraft | null;
  existingCampaigns: Campaign[];
  onActivateCampaign: (campaign: CreateCampaignDraft) => Promise<void>;
  onSelectExistingForLedger: (campaignId: string) => void;
}

export function LaunchStage({
  business,
  draft,
  existingCampaigns,
  onActivateCampaign,
  onSelectExistingForLedger,
}: LaunchStageProps) {
  const defaultProduct = business.products[0];
  const fallbackOffer = auditOffer(
    {
      type: 'percent',
      value: 15,
      minOrderValue: Math.round(defaultProduct.sellingPrice * 1.5),
      targetProductId: defaultProduct.id,
      headline: `15% off ${defaultProduct.name} combos`,
      couponCode: generateCouponCode(defaultProduct.name, '15'),
      validDays: 14,
    },
    defaultProduct,
    Math.round((business.monthlyBudget || 1000) * 0.25)
  );

  const initialDraft: LaunchCampaignDraft = draft ?? {
    version: 1,
    parentCampaignId: null,
    title: `${business.slowHours.split(',')[0]} ${defaultProduct.name} Special`,
    goal: `Lift orders during ${business.slowHours}`,
    targetSegment: {
      id: 'seg-default-local',
      name: `${business.location.split(',')[0]} Neighborhood Regulars`,
      description: `Nearby customers visiting ${business.name}.`,
      buyingTrigger: `Timely savings during ${business.slowHours}.`,
      bestChannel: 'WhatsApp',
      peakTime: business.slowHours,
    },
    offer: fallbackOffer,
    adSpend: Math.round((business.monthlyBudget || 1000) * 0.25),
    aiSource: 'fallback',
  };

  const [title, setTitle] = useState(initialDraft.title);
  const [couponCode, setCouponCode] = useState(initialDraft.offer.couponCode);
  const [language, setLanguage] = useState<SupportedLanguage>(business.language);
  const [content, setContent] = useState<PromoContent | null>(null);
  const [contentSource, setContentSource] = useState<AISource>(initialDraft.aiSource);
  const [cached, setCached] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeOffer = {
    ...initialDraft.offer,
    couponCode: couponCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14) || 'SAVE15',
  };

  const generatePack = useCallback(
    async (targetLang: SupportedLanguage, codeOverride?: string) => {
      setGenerating(true);
      setError(null);
      const effectiveCode =
        (codeOverride ?? couponCode).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14) || 'SAVE15';

      try {
        const res = await apiFetch<ContentResponse>('/api/ai/content', {
          method: 'POST',
          body: JSON.stringify({
            business: {
              id: business.id,
              name: business.name,
              category: business.category,
              location: business.location,
              slowHours: business.slowHours,
              currency: business.currency,
              language: business.language,
              brandTone: business.brandTone,
              monthlyBudget: business.monthlyBudget,
              products: business.products,
            },
            campaignTitle: title.trim() || initialDraft.title,
            goal: initialDraft.goal,
            targetSegment: initialDraft.targetSegment,
            offer: {
              type: initialDraft.offer.type,
              value: initialDraft.offer.value,
              minOrderValue: initialDraft.offer.minOrderValue,
              targetProductId: initialDraft.offer.targetProductId,
              headline: initialDraft.offer.headline,
              couponCode: effectiveCode,
              validDays: initialDraft.offer.validDays,
            },
            language: targetLang,
          }),
        });

        setContent({
          whatsappMessage: res.whatsappMessage,
          instagramCaption: res.instagramCaption,
          reelHook: res.reelHook,
          hashtags: res.hashtags,
          storefrontCopy: res.storefrontCopy,
        });
        setContentSource(res.aiSource);
        setCached(res.cached);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to generate launch copy.');
      } finally {
        setGenerating(false);
      }
    },
    [business, couponCode, initialDraft, title]
  );

  useEffect(() => {
    if (draft) {
      setTitle(draft.title);
      setCouponCode(draft.offer.couponCode);
    }
    void generatePack(language, draft?.offer.couponCode ?? initialDraft.offer.couponCode);
    // Re-generate cleanly whenever a new draft arrives from Stage 2 or Stage 4 v2 loop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const handleActivate = async () => {
    if (!content) return;
    if (!/^[A-Z0-9]{3,14}$/.test(activeOffer.couponCode)) {
      setError('Coupon code must be 3–14 uppercase letters or numbers.');
      return;
    }

    setActivating(true);
    setError(null);
    try {
      await onActivateCampaign({
        version: initialDraft.version,
        parentCampaignId: initialDraft.parentCampaignId,
        title: title.trim() || initialDraft.title,
        status: 'active',
        goal: initialDraft.goal,
        targetSegment: initialDraft.targetSegment,
        offer: activeOffer,
        promoContent: content,
        adSpend: initialDraft.adSpend,
        reportedReach: null,
        aiSource: contentSource,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to activate campaign.');
    } finally {
      setActivating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <p
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--mm-highlight)' }}
            >
              Stage 03 · Channel Launch Studio
            </p>
            {initialDraft.version > 1 && (
              <span
                className="font-mono-tabular text-[11px] font-semibold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }}
              >
                Improved v{initialDraft.version}
              </span>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            Trackable Coupon &amp; Multilingual Promo Pack
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--mm-ink-secondary)' }}>
            Switch languages, verify your coupon code in every message, and activate to start logging counter redemptions.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className="px-2.5 py-1 rounded-full text-xs font-semibold"
            style={
              contentSource === 'gemini'
                ? { backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }
                : { backgroundColor: 'var(--mm-demo-bg)', color: 'var(--mm-demo-ink)' }
            }
          >
            {contentSource === 'gemini' ? 'Gemini AI Copy' : 'Fallback Mode Copy'}
          </span>
          {cached && (
            <span
              className="px-2.5 py-1 rounded-full text-xs font-medium"
              style={{ backgroundColor: 'var(--mm-panel)', color: 'var(--mm-ink-secondary)' }}
            >
              Cached
            </span>
          )}
        </div>
      </div>

      {/* Controls Bar */}
      <section className="ledger-card p-5 space-y-4" aria-label="Campaign launch configuration">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          <div className="md:col-span-5">
            <label htmlFor="launch-title" className="block text-xs font-semibold mb-1">
              Campaign Title
            </label>
            <input
              id="launch-title"
              type="text"
              className="input-ledger"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="launch-coupon" className="block text-xs font-semibold mb-1">
              Coupon Code
            </label>
            <input
              id="launch-coupon"
              type="text"
              maxLength={14}
              className="input-ledger font-mono-tabular uppercase"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="launch-language" className="block text-xs font-semibold mb-1">
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                Language
              </span>
            </label>
            <select
              id="launch-language"
              className="input-ledger"
              value={language}
              onChange={(e) => {
                const nextLang = e.target.value as SupportedLanguage;
                setLanguage(nextLang);
                void generatePack(nextLang);
              }}
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex gap-2">
            <button
              type="button"
              onClick={() => void generatePack(language)}
              disabled={generating}
              className="btn-secondary flex-1 py-2.5 px-3 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{generating ? 'Writing…' : 'Regenerate'}</span>
            </button>

            <button
              type="button"
              onClick={handleActivate}
              disabled={activating || generating || !content}
              className="btn-primary flex-1 py-2.5 px-3 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activating ? 'Saving…' : 'Activate'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg text-sm font-medium"
            style={{ backgroundColor: 'var(--mm-danger-bg)', color: 'var(--mm-danger-ink)' }}
          >
            {error}
          </div>
        )}
      </section>

      {content ? (
        <ChannelPreviews
          businessName={business.name}
          location={business.location}
          currency={business.currency}
          offer={activeOffer}
          content={content}
          onContentChange={setContent}
        />
      ) : (
        <div className="ledger-card p-6 text-sm" style={{ color: 'var(--mm-ink-secondary)' }}>
          Generating localized promotional copy…
        </div>
      )}

      {existingCampaigns.length > 0 && (
        <section className="ledger-card p-5 space-y-3" aria-labelledby="saved-campaigns-heading">
          <h2 id="saved-campaigns-heading" className="font-display text-base font-semibold">
            Active &amp; Saved Campaigns ({existingCampaigns.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {existingCampaigns.map((camp) => (
              <div
                key={camp.id}
                className="p-3 rounded-xl border flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--mm-canvas)', borderColor: 'var(--mm-border)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-tabular text-xs font-semibold" style={{ color: 'var(--mm-highlight)' }}>
                      {camp.offer.couponCode}
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--mm-ink-secondary)' }}>
                      v{camp.version}
                    </span>
                  </div>
                  <div className="text-xs font-semibold truncate">{camp.title}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectExistingForLedger(camp.id)}
                  className="btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  <span>Open Ledger</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
