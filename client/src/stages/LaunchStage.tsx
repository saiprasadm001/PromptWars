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
import { PosterStudio } from '../components/PosterStudio';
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
      name: `${business.location.split(',')[0]} Local Regulars`,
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
          posterEyebrow: res.posterEyebrow,
          posterHeadline: res.posterHeadline,
          posterSubline: res.posterSubline,
          posterCta: res.posterCta,
          followUpReminder: res.followUpReminder,
          reelSteps: res.reelSteps,
        });
        setContentSource(res.aiSource);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to generate poster and copy.');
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
      setError(err instanceof Error ? err.message : 'Unable to save campaign.');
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
              Step 3 of 4 · Poster &amp; Messages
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
            Your Poster, QR Code &amp; Ready Messages
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--mm-ink-secondary)' }}>
            Download your ready-to-post poster, send the message on WhatsApp, and click &ldquo;Save &amp; Track Sales&rdquo; when you launch.
          </p>
        </div>

        <span
          className="px-2.5 py-1 rounded-full text-xs font-semibold self-start lg:self-auto"
          style={
            contentSource === 'gemini'
              ? { backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }
              : { backgroundColor: 'var(--mm-demo-bg)', color: 'var(--mm-demo-ink)' }
          }
        >
          {contentSource === 'gemini' ? 'Gemini AI Copy' : 'Rule-Based Copy'}
        </span>
      </div>

      {/* Compact Top Bar */}
      <section className="ledger-card p-4 sm:p-5 space-y-3" aria-label="Campaign controls">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label htmlFor="launch-title" className="block text-xs font-semibold mb-1">
              Promotion Name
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
              <span>{generating ? 'Writing…' : 'Rewrite'}</span>
            </button>

            <button
              type="button"
              onClick={handleActivate}
              disabled={activating || generating || !content}
              className="btn-primary flex-1 py-2.5 px-3 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activating ? 'Saving…' : 'Save & Track'}</span>
            </button>
          </div>
        </div>

        <div aria-live="polite" className="sr-only">
          {generating ? 'Generating poster copy and ready messages.' : content ? 'Poster and messages updated.' : ''}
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

      {/* Clean 2-Column Stage 3 Layout: Left = Visual Poster, Right = Ready-to-Send Text */}
      {content ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7">
            <PosterStudio
              businessName={business.name}
              location={business.location}
              currency={business.currency}
              offer={activeOffer}
              content={content}
            />
          </div>

          <div className="lg:col-span-5">
            <ChannelPreviews
              offer={activeOffer}
              content={content}
              onContentChange={setContent}
            />
          </div>
        </div>
      ) : (
        <div className="ledger-card p-6 text-sm" style={{ color: 'var(--mm-ink-secondary)' }}>
          Creating your poster and messages…
        </div>
      )}

      {existingCampaigns.length > 0 && (
        <section className="ledger-card p-4 sm:p-5 space-y-3" aria-labelledby="saved-campaigns-heading">
          <h2 id="saved-campaigns-heading" className="font-display text-base font-semibold">
            Your Saved Promotions ({existingCampaigns.length})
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
                  <span>Track Sales</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
