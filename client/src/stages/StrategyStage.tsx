import { ArrowRight, Sparkles, Tag, Users } from 'lucide-react';
import { useState } from 'react';
import { formatMoney } from '../../../shared/profitEngine.js';
import type {
  BusinessProfile,
  CampaignSuggestion,
  CustomerSegment,
  OfferAudit,
  StrategyResponse,
} from '../../../shared/types.js';
import { ProfitSimulator } from '../components/ProfitSimulator';
import { apiFetch } from '../services/apiClient.js';

interface StrategyStageProps {
  business: BusinessProfile;
  strategy: StrategyResponse | null;
  onStrategyLoaded: (strategy: StrategyResponse) => void;
  onLaunchCampaignDraft: (draft: {
    title: string;
    goal: string;
    targetSegment: CustomerSegment;
    offer: OfferAudit;
    adSpend: number;
    aiSource: StrategyResponse['aiSource'];
  }) => void;
}

export function StrategyStage({
  business,
  strategy,
  onStrategyLoaded,
  onLaunchCampaignDraft,
}: StrategyStageProps) {
  const [goal, setGoal] = useState(
    `Bring more customers during ${business.slowHours} without losing profit`
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSuggestion, setSelectedSuggestion] = useState<CampaignSuggestion | null>(
    strategy?.campaigns[0] ?? null
  );

  const handleGenerateStrategy = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch<StrategyResponse>('/api/ai/strategy', {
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
          goal: goal.trim() || undefined,
        }),
      });
      onStrategyLoaded(result);
      setSelectedSuggestion(result.campaigns[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create offer ideas.');
    } finally {
      setLoading(false);
    }
  };

  const fallbackSegment: CustomerSegment = {
    id: 'seg-local-default',
    name: `${business.location.split(',')[0]} Local Regulars`,
    description: `Nearby shoppers near ${business.location} who buy from ${business.name}.`,
    buyingTrigger: `A timely deal during ${business.slowHours}.`,
    bestChannel: 'WhatsApp',
    peakTime: business.slowHours,
  };

  const activeSuggestion = selectedSuggestion ?? strategy?.campaigns[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-wider mb-1"
            style={{ color: 'var(--mm-highlight)' }}
          >
            Step 2 of 4 · Buyers &amp; Profit-Safe Deals
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            Who Will Buy &amp; What Deal Is Safe
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--mm-ink-secondary)' }}>
            Click &ldquo;Suggest Buyers &amp; Deals&rdquo; to find local customers and pick a discount that keeps your profit healthy.
          </p>
        </div>

        {strategy && (
          <span
            className="px-2.5 py-1 rounded-full text-xs font-semibold self-start lg:self-auto"
            style={
              strategy.aiSource === 'gemini'
                ? { backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }
                : { backgroundColor: 'var(--mm-demo-bg)', color: 'var(--mm-demo-ink)' }
            }
          >
            {strategy.aiSource === 'gemini' ? 'Gemini AI Suggestions' : 'Smart Rule Suggestions'}
          </span>
        )}
      </div>

      <section className="ledger-card p-5 space-y-3" aria-label="Generate marketing ideas">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label htmlFor="strategy-goal" className="block text-xs font-semibold mb-1">
              What Do You Want to Achieve?
            </label>
            <input
              id="strategy-goal"
              type="text"
              className="input-ledger"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g., Get more afternoon orders on weekdays"
            />
          </div>
          <button
            type="button"
            onClick={handleGenerateStrategy}
            disabled={loading}
            className="btn-primary px-5 py-2.5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{loading ? 'Finding Ideas…' : strategy ? 'Refresh Ideas' : 'Suggest Buyers & Deals'}</span>
          </button>
        </div>
        <div aria-live="polite" className="sr-only">
          {loading ? 'Generating buyer segments and safe discount suggestions.' : strategy ? 'Offer suggestions ready.' : ''}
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

      {strategy && (
        <>
          <section className="space-y-3" aria-labelledby="segments-heading">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4" style={{ color: 'var(--mm-accent)' }} aria-hidden="true" />
              <h2 id="segments-heading" className="font-display text-lg font-semibold">
                Who Will Buy From You
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {strategy.segments.map((seg) => (
                <article key={seg.id} className="ledger-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-sm leading-snug">{seg.name}</h3>
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                      style={{ backgroundColor: 'var(--mm-panel)', color: 'var(--mm-accent)' }}
                    >
                      Best on {seg.bestChannel}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--mm-ink-secondary)' }}>
                    {seg.description}
                  </p>
                  <div className="pt-2 border-t text-xs" style={{ borderColor: 'var(--mm-border)' }}>
                    <span className="font-semibold">Why they buy:</span>{' '}
                    <span style={{ color: 'var(--mm-ink-secondary)' }}>{seg.buyingTrigger}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-3" aria-labelledby="suggestions-heading">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4" style={{ color: 'var(--mm-highlight)' }} aria-hidden="true" />
              <h2 id="suggestions-heading" className="font-display text-lg font-semibold">
                Ready-to-Run Offer Ideas
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {strategy.campaigns.map((camp) => {
                const isSelected = activeSuggestion?.id === camp.id;
                const badgeStyle =
                  camp.offer.safetyStatus === 'Healthy'
                    ? { backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }
                    : camp.offer.safetyStatus === 'Thin'
                      ? { backgroundColor: 'var(--mm-thin-bg)', color: 'var(--mm-thin-ink)' }
                      : { backgroundColor: 'var(--mm-danger-bg)', color: 'var(--mm-danger-ink)' };

                return (
                  <article
                    key={camp.id}
                    className="ledger-card p-4 flex flex-col justify-between gap-4 transition-all"
                    style={{
                      borderColor: isSelected ? 'var(--mm-accent)' : 'var(--mm-border)',
                      boxShadow: isSelected ? '0 2px 12px rgba(27, 77, 62, 0.08)' : 'none',
                    }}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className="font-mono-tabular text-[11px] font-semibold px-2 py-0.5 rounded"
                          style={{ backgroundColor: 'var(--mm-panel)', color: 'var(--mm-ink)' }}
                        >
                          Code: {camp.offer.couponCode}
                        </span>
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                          style={badgeStyle}
                        >
                          {camp.offer.safetyStatus === 'Healthy' ? 'Safe Profit' : camp.offer.safetyStatus}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-semibold leading-snug">
                        {camp.title}
                      </h3>

                      <div
                        className="p-2.5 rounded-lg text-xs font-medium"
                        style={{ backgroundColor: 'var(--mm-canvas)' }}
                      >
                        {camp.offer.headline}
                        <div className="font-mono-tabular text-[11px] mt-1" style={{ color: 'var(--mm-ink-secondary)' }}>
                          Profit per Sale: {formatMoney(camp.offer.unitProfitAfterDiscount, business.currency)}
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed" style={{ color: 'var(--mm-ink-secondary)' }}>
                        {camp.rationale}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--mm-border)' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedSuggestion(camp)}
                        className="btn-secondary flex-1 py-2 px-3 text-xs cursor-pointer"
                      >
                        {isSelected ? 'Selected Below' : 'Adjust Deal'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onLaunchCampaignDraft({
                            title: camp.title,
                            goal: camp.goal,
                            targetSegment: camp.targetSegment,
                            offer: camp.offer,
                            adSpend: Math.round((business.monthlyBudget || 1000) * 0.25),
                            aiSource: strategy.aiSource,
                          })
                        }
                        className="btn-primary flex-1 py-2 px-3 text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <span>Use This Deal</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      <ProfitSimulator
        products={business.products}
        currency={business.currency}
        initialOffer={activeSuggestion?.offer ?? null}
        initialSpend={Math.round((business.monthlyBudget || 1000) * 0.25)}
        onApplyOffer={(auditedOffer, estimatedSpend) =>
          onLaunchCampaignDraft({
            title: activeSuggestion?.title || `${business.name} ${auditedOffer.couponCode} Offer`,
            goal: activeSuggestion?.goal || goal,
            targetSegment: activeSuggestion?.targetSegment || fallbackSegment,
            offer: auditedOffer,
            adSpend: estimatedSpend,
            aiSource: strategy?.aiSource || 'fallback',
          })
        }
      />
    </div>
  );
}
