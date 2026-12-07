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
import { apiFetch } from '../services/apiClient.js';
import { ProfitSimulator } from '../components/ProfitSimulator';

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
    `Fill ${business.slowHours} tables and WhatsApp orders while protecting margin`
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
      setError(err instanceof Error ? err.message : 'Unable to generate strategy.');
    } finally {
      setLoading(false);
    }
  };

  const fallbackSegment: CustomerSegment = {
    id: 'seg-local-default',
    name: `${business.location.split(',')[0]} Walk-In & WhatsApp Regulars`,
    description: `Local patrons near ${business.location} looking for quick ${business.category.toLowerCase()} picks.`,
    buyingTrigger: `Timely offer during ${business.slowHours}.`,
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
            Stage 02 · Customer Cohorts &amp; Profit-Safe Strategy
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            Audience Segments &amp; Offer Guardrails
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--mm-ink-secondary)' }}>
            Identify who buys during your slow hours, link offers to high-margin items, and stress-test discounts before launch.
          </p>
        </div>

        {strategy && (
          <div className="flex items-center gap-2 shrink-0">
            <span
              className="px-2.5 py-1 rounded-full text-xs font-semibold"
              style={
                strategy.aiSource === 'gemini'
                  ? { backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }
                  : { backgroundColor: 'var(--mm-demo-bg)', color: 'var(--mm-demo-ink)' }
              }
            >
              {strategy.aiSource === 'gemini' ? 'Gemini AI' : 'Fallback Mode (Rule Engine)'}
            </span>
            {strategy.cached && (
              <span
                className="px-2.5 py-1 rounded-full text-xs font-medium"
                style={{ backgroundColor: 'var(--mm-panel)', color: 'var(--mm-ink-secondary)' }}
              >
                Cached
              </span>
            )}
          </div>
        )}
      </div>

      <section className="ledger-card p-5 space-y-3" aria-label="Generate marketing strategy">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label htmlFor="strategy-goal" className="block text-xs font-semibold mb-1">
              Campaign Objective
            </label>
            <input
              id="strategy-goal"
              type="text"
              className="input-ledger"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g., Lift Tuesday–Thursday afternoon footfall"
            />
          </div>
          <button
            type="button"
            onClick={handleGenerateStrategy}
            disabled={loading}
            className="btn-primary px-5 py-2.5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{loading ? 'Analyzing Margins…' : strategy ? 'Regenerate Strategy' : 'Generate Marketing Strategy'}</span>
          </button>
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
                Potential Customer Groups ({strategy.segments.length})
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {strategy.segments.map((seg) => (
                <article key={seg.id} className="ledger-card p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-sm leading-snug">{seg.name}</h3>
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                      style={{ backgroundColor: 'var(--mm-panel)', color: 'var(--mm-accent)' }}
                    >
                      {seg.bestChannel}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--mm-ink-secondary)' }}>
                    {seg.description}
                  </p>
                  <div className="pt-2 border-t text-xs space-y-1" style={{ borderColor: 'var(--mm-border)' }}>
                    <div>
                      <span className="font-semibold">Trigger:</span>{' '}
                      <span style={{ color: 'var(--mm-ink-secondary)' }}>{seg.buyingTrigger}</span>
                    </div>
                    <div>
                      <span className="font-semibold">Peak Window:</span>{' '}
                      <span className="font-mono-tabular" style={{ color: 'var(--mm-ink-secondary)' }}>
                        {seg.peakTime}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-3" aria-labelledby="suggestions-heading">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4" style={{ color: 'var(--mm-highlight)' }} aria-hidden="true" />
              <h2 id="suggestions-heading" className="font-display text-lg font-semibold">
                Product-Linked Campaign Suggestions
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
                          {camp.offer.couponCode}
                        </span>
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                          style={badgeStyle}
                        >
                          {camp.offer.safetyStatus} · {camp.offer.unitMarginAfterDiscountPct.toFixed(0)}%
                        </span>
                      </div>

                      <h3 className="font-display text-base font-semibold leading-snug">
                        {camp.title}
                      </h3>

                      <p className="text-xs font-medium" style={{ color: 'var(--mm-accent)' }}>
                        Audience: {camp.targetSegment.name}
                      </p>

                      <div
                        className="p-2.5 rounded-lg text-xs font-medium"
                        style={{ backgroundColor: 'var(--mm-canvas)' }}
                      >
                        {camp.offer.headline}
                        <div className="font-mono-tabular text-[11px] mt-1" style={{ color: 'var(--mm-ink-secondary)' }}>
                          Est. Unit Profit: {formatMoney(camp.offer.unitProfitAfterDiscount, business.currency)}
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
                        {isSelected ? 'In Simulator' : 'Simulate Offer'}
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
                        <span>Launch</span>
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
