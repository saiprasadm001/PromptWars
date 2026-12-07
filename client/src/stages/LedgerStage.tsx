import { ArrowRight, CheckCircle2, ChevronDown, PlusCircle, Sparkles, TrendingUp } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  CURRENCY_META,
  auditOffer,
  computeCampaignLedger,
  formatMoney,
} from '../../../shared/profitEngine.js';
import type {
  BusinessProfile,
  Campaign,
  CustomerSegment,
  OfferAudit,
  OptimizeResponse,
  Redemption,
  RedemptionChannel,
} from '../../../shared/types.js';
import { ProfitLedgerChart } from '../components/ProfitLedgerChart';
import { apiFetch } from '../services/apiClient.js';
import type { LogRedemptionDraft } from '../services/repository.js';

const CHANNELS: RedemptionChannel[] = ['WhatsApp', 'Walk-In', 'Instagram', 'Other'];

interface LedgerStageProps {
  business: BusinessProfile;
  campaigns: Campaign[];
  redemptions: Redemption[];
  selectedCampaignId: string | null;
  onSelectCampaign: (campaignId: string) => void;
  onLogRedemption: (draft: LogRedemptionDraft) => Promise<void>;
  onUpdateCampaign: (
    campaignId: string,
    patch: Partial<{
      status: Campaign['status'];
      adSpend: number;
      latestOptimization: Campaign['latestOptimization'];
    }>
  ) => Promise<void>;
  onLaunchV2Campaign: (draft: {
    version: number;
    parentCampaignId: string;
    title: string;
    goal: string;
    targetSegment: CustomerSegment;
    offer: OfferAudit;
    adSpend: number;
    aiSource: Campaign['aiSource'];
  }) => void;
}

export function LedgerStage({
  business,
  campaigns,
  redemptions,
  selectedCampaignId,
  onSelectCampaign,
  onLogRedemption,
  onUpdateCampaign,
  onLaunchV2Campaign,
}: LedgerStageProps) {
  const activeCampaign =
    campaigns.find((c) => c.id === selectedCampaignId) ?? campaigns[0] ?? null;

  const [orderValue, setOrderValue] = useState<string>(
    activeCampaign ? String(Math.max(activeCampaign.offer.minOrderValue || 350, 250)) : '350'
  );
  const [channel, setChannel] = useState<RedemptionChannel>('WhatsApp');
  const [note, setNote] = useState('');
  const [logging, setLogging] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);
  const [logSuccess, setLogSuccess] = useState<string | null>(null);

  const [showSpendEditor, setShowSpendEditor] = useState(false);
  const [spendInput, setSpendInput] = useState<string>(
    activeCampaign ? String(activeCampaign.adSpend) : '0'
  );
  const [savingSpend, setSavingSpend] = useState(false);

  const [optimizing, setOptimizing] = useState(false);
  const [optimizeError, setOptimizeError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeCampaign) return;
    setSpendInput(String(activeCampaign.adSpend));
    setOrderValue(String(Math.max(activeCampaign.offer.minOrderValue || 350, 250)));
  }, [activeCampaign]);

  if (!activeCampaign) {
    return (
      <div className="ledger-card p-6 text-center space-y-2">
        <h1 className="font-display text-xl font-semibold">No Saved Promotions Yet</h1>
        <p className="text-sm" style={{ color: 'var(--mm-ink-secondary)' }}>
          Go to Step 3 (Poster &amp; Copy) and click &ldquo;Save &amp; Track&rdquo; to start recording coupon sales.
        </p>
      </div>
    );
  }

  const campaignRedemptions = redemptions.filter((r) => r.campaignId === activeCampaign.id);
  const summary = computeCampaignLedger(activeCampaign, redemptions);
  const symbol = CURRENCY_META[business.currency]?.symbol ?? '₹';

  const handleSubmitRedemption = async (e: FormEvent) => {
    e.preventDefault();
    setLogError(null);
    setLogSuccess(null);

    const parsedBill = Number(orderValue);
    if (!Number.isFinite(parsedBill) || parsedBill <= 0) {
      setLogError('Please enter a bill total above 0.');
      return;
    }

    setLogging(true);
    try {
      await onLogRedemption({
        campaignId: activeCampaign.id,
        orderValue: parsedBill,
        channel,
        note: note.trim(),
      });
      setNote('');
      setLogSuccess(
        `Saved! ${activeCampaign.offer.couponCode} bill of ${formatMoney(parsedBill, business.currency)} (${channel}).`
      );
    } catch (err) {
      setLogError(err instanceof Error ? err.message : 'Unable to save sale.');
    } finally {
      setLogging(false);
    }
  };

  const handleSaveSpend = async () => {
    const parsedSpend = Math.max(0, Number(spendInput) || 0);
    setSavingSpend(true);
    try {
      await onUpdateCampaign(activeCampaign.id, { adSpend: parsedSpend });
    } finally {
      setSavingSpend(false);
    }
  };

  const handleRunOptimize = async () => {
    setOptimizing(true);
    setOptimizeError(null);
    try {
      const result = await apiFetch<OptimizeResponse>('/api/ai/optimize', {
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
          campaign: activeCampaign,
          redemptions: campaignRedemptions.map((r) => ({
            id: r.id,
            orderValue: r.orderValue,
            discountAmount: r.discountAmount,
            estimatedUnitCost: r.estimatedUnitCost,
            netProfitContribution: r.netProfitContribution,
            channel: r.channel,
            note: r.note,
            recordedAt: r.recordedAt,
          })),
        }),
      });

      const report = {
        summary: result.summary,
        workedWell: result.workedWell,
        bottlenecks: result.bottlenecks,
        improvements: result.improvements,
        suggestedNextOffer: result.suggestedNextOffer,
        generatedAt: result.generatedAt,
        aiSource: result.aiSource,
      };
      await onUpdateCampaign(activeCampaign.id, { latestOptimization: report });
    } catch (err) {
      setOptimizeError(err instanceof Error ? err.message : 'Unable to review promotion.');
    } finally {
      setOptimizing(false);
    }
  };

  const handleSpawnV2 = () => {
    const report = activeCampaign.latestOptimization;
    if (!report) return;
    const targetProduct =
      business.products.find((p) => p.id === report.suggestedNextOffer.targetProductId) ??
      business.products[0];
    const auditedV2 = auditOffer(
      report.suggestedNextOffer,
      targetProduct,
      activeCampaign.adSpend
    );

    onLaunchV2Campaign({
      version: activeCampaign.version + 1,
      parentCampaignId: activeCampaign.id,
      title: `${activeCampaign.title.replace(/\s+v\d+$/i, '')} v${activeCampaign.version + 1}`,
      goal: activeCampaign.goal,
      targetSegment: activeCampaign.targetSegment,
      offer: auditedV2,
      adSpend: activeCampaign.adSpend,
      aiSource: report.aiSource,
    });
  };

  const optimization = activeCampaign.latestOptimization;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-wider mb-1"
            style={{ color: 'var(--mm-highlight)' }}
          >
            Step 4 of 4 · Track Sales &amp; Improve
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            Your Sales Results &amp; Next-Round Tips
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--mm-ink-secondary)' }}>
            Whenever a customer uses your coupon code, log the bill below to see your actual profit and get ideas for next time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="ledger-campaign-select" className="text-xs font-semibold">
            Promotion:
          </label>
          <select
            id="ledger-campaign-select"
            className="input-ledger w-auto min-w-[230px] text-sm"
            value={activeCampaign.id}
            onChange={(e) => onSelectCampaign(e.target.value)}
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                [{c.offer.couponCode}] {c.title} (v{c.version})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main 2-Column Ledger Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: 2-Tap Counter Sale Logger */}
        <div className="lg:col-span-5 space-y-4">
          <section className="ledger-panel p-5 space-y-4" aria-labelledby="counter-logger-heading">
            <div>
              <h2 id="counter-logger-heading" className="font-display text-lg font-semibold">
                Record a Coupon Sale
              </h2>
              <p className="text-xs" style={{ color: 'var(--mm-ink-secondary)' }}>
                Code:{' '}
                <span className="font-mono-tabular font-semibold" style={{ color: 'var(--mm-highlight)' }}>
                  {activeCampaign.offer.couponCode}
                </span>{' '}
                — {activeCampaign.offer.headline}
              </p>
            </div>

            <form onSubmit={handleSubmitRedemption} className="space-y-3.5">
              <div>
                <label htmlFor="red-order-value" className="block text-xs font-semibold mb-1">
                  Total Bill Amount ({symbol})
                </label>
                <input
                  id="red-order-value"
                  type="number"
                  min={1}
                  step="any"
                  required
                  aria-invalid={Boolean(logError)}
                  aria-describedby={logError ? 'redemption-form-error' : undefined}
                  className="input-ledger font-mono-tabular text-base"
                  value={orderValue}
                  onChange={(e) => setOrderValue(e.target.value)}
                />
                {activeCampaign.offer.minOrderValue > 0 && Number(orderValue) < activeCampaign.offer.minOrderValue && (
                  <p className="text-[11px] mt-1" style={{ color: 'var(--mm-thin-ink)' }}>
                    Below minimum bill ({formatMoney(activeCampaign.offer.minOrderValue, business.currency)}); {symbol}0 discount applies.
                  </p>
                )}
              </div>

              <div>
                <span className="block text-xs font-semibold mb-1.5">How They Ordered</span>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Select order channel">
                  {CHANNELS.map((ch) => {
                    const selected = channel === ch;
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setChannel(ch)}
                        aria-pressed={selected}
                        className="py-2 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer"
                        style={
                          selected
                            ? {
                                backgroundColor: 'var(--mm-accent)',
                                color: '#FFFFFF',
                                borderColor: 'var(--mm-accent)',
                              }
                            : {
                                backgroundColor: '#FFFFFF',
                                color: 'var(--mm-ink)',
                                borderColor: 'var(--mm-border)',
                              }
                        }
                      >
                        {ch}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="red-note" className="block text-xs font-semibold mb-1">
                  Short Note (Optional)
                </label>
                <input
                  id="red-note"
                  type="text"
                  maxLength={200}
                  className="input-ledger text-sm"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Afternoon pair order"
                />
              </div>

              <div aria-live="polite">
                {logError && (
                  <div
                    id="redemption-form-error"
                    role="alert"
                    className="p-2.5 rounded-lg text-xs font-medium"
                    style={{ backgroundColor: 'var(--mm-danger-bg)', color: 'var(--mm-danger-ink)' }}
                  >
                    {logError}
                  </div>
                )}
                {logSuccess && (
                  <div
                    className="p-2.5 rounded-lg text-xs font-medium"
                    style={{ backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }}
                  >
                    {logSuccess}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={logging}
                className="btn-primary w-full py-2.5 px-4 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>{logging ? 'Saving…' : 'Add Sale to Ledger'}</span>
              </button>
            </form>

            {/* Collapsed Optional Ad/Print Spend */}
            <div className="pt-2 border-t" style={{ borderColor: 'var(--mm-border)' }}>
              <button
                type="button"
                onClick={() => setShowSpendEditor((v) => !v)}
                aria-expanded={showSpendEditor}
                className="w-full flex items-center justify-between text-xs font-semibold py-1 cursor-pointer"
                style={{ color: 'var(--mm-ink-secondary)' }}
              >
                <span>Optional: Update Ad / Print Flyer Spend ({formatMoney(activeCampaign.adSpend, business.currency)})</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showSpendEditor ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {showSpendEditor && (
                <div className="flex items-end gap-2 pt-3">
                  <div className="flex-1">
                    <label htmlFor="camp-spend-input" className="block text-xs font-semibold mb-1">
                      Ad / Print Spend ({symbol})
                    </label>
                    <input
                      id="camp-spend-input"
                      type="number"
                      min={0}
                      step={50}
                      className="input-ledger font-mono-tabular text-sm"
                      value={spendInput}
                      onChange={(e) => setSpendInput(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveSpend}
                    disabled={savingSpend}
                    className="btn-secondary px-3 py-2 text-xs cursor-pointer shrink-0"
                  >
                    {savingSpend ? 'Saving…' : 'Save'}
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right: Money Made & Actual Profit Summary + Chart */}
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="ledger-card p-3.5">
              <div className="text-[11px]" style={{ color: 'var(--mm-ink-secondary)' }}>
                Coupons Used
              </div>
              <div className="font-mono-tabular text-xl font-semibold mt-0.5">
                {summary.redemptionCount}
              </div>
            </div>

            <div className="ledger-card p-3.5">
              <div className="text-[11px]" style={{ color: 'var(--mm-ink-secondary)' }}>
                Money Made
              </div>
              <div className="font-mono-tabular text-xl font-semibold mt-0.5">
                {formatMoney(summary.grossRevenue, business.currency)}
              </div>
            </div>

            <div className="ledger-card p-3.5">
              <div className="text-[11px]" style={{ color: 'var(--mm-ink-secondary)' }}>
                Discounts Given
              </div>
              <div className="font-mono-tabular text-xl font-semibold mt-0.5" style={{ color: 'var(--mm-highlight)' }}>
                {formatMoney(summary.totalDiscountCost, business.currency)}
              </div>
            </div>

            <div className="ledger-card p-3.5">
              <div className="text-[11px]" style={{ color: 'var(--mm-ink-secondary)' }}>
                Actual Profit
              </div>
              <div
                className="font-mono-tabular text-xl font-semibold mt-0.5"
                style={{
                  color:
                    summary.netProfitAfterSpend >= 0
                      ? 'var(--mm-healthy-ink)'
                      : 'var(--mm-danger-ink)',
                }}
              >
                {formatMoney(summary.netProfitAfterSpend, business.currency)}
              </div>
            </div>
          </div>

          <div className="ledger-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <span style={{ color: 'var(--mm-ink-secondary)' }}>Average Bill: </span>
              <span className="font-mono-tabular font-semibold">
                {formatMoney(summary.averageOrderValue, business.currency)}
              </span>
            </div>
            <div>
              <span style={{ color: 'var(--mm-ink-secondary)' }}>Return on Promo Cost: </span>
              <span className="font-mono-tabular font-semibold">
                {summary.roiPct === null ? 'Waiting for first sale' : `${summary.roiPct.toFixed(0)}%`}
              </span>
            </div>
          </div>

          {summary.redemptionCount === 0 ? (
            <div className="ledger-card p-6 text-center space-y-1.5">
              <div className="font-semibold text-sm">No Sales Logged Yet</div>
              <p className="text-xs" style={{ color: 'var(--mm-ink-secondary)' }}>
                We never make up fake numbers. Add your first customer bill on the left whenever someone uses{' '}
                <span className="font-mono-tabular font-semibold">{activeCampaign.offer.couponCode}</span>.
              </p>
            </div>
          ) : (
            <ProfitLedgerChart
              summary={summary}
              adSpend={activeCampaign.adSpend}
              currency={business.currency}
            />
          )}
        </div>
      </div>

      {/* AI Post-Campaign Optimizer & v2 Loop */}
      <section className="ledger-card p-5 sm:p-6 space-y-4" aria-labelledby="optimizer-heading">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4" style={{ color: 'var(--mm-accent)' }} aria-hidden="true" />
              <h2 id="optimizer-heading" className="font-display text-lg sm:text-xl font-semibold">
                How to Improve Your Next Offer
              </h2>
            </div>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--mm-ink-secondary)' }}>
              Reviews your real logged sales and prepares a stronger v{activeCampaign.version + 1} deal in one click.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRunOptimize}
            disabled={optimizing}
            className="btn-primary px-4 py-2.5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{optimizing ? 'Reviewing Sales…' : optimization ? 'Refresh Advice' : 'See What Worked & Improve'}</span>
          </button>
        </div>

        {optimizeError && (
          <div
            role="alert"
            className="p-3 rounded-lg text-sm font-medium"
            style={{ backgroundColor: 'var(--mm-danger-bg)', color: 'var(--mm-danger-ink)' }}
          >
            {optimizeError}
          </div>
        )}

        {optimization && (
          <div className="space-y-4 pt-2 border-t" style={{ borderColor: 'var(--mm-border)' }}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-sm font-medium leading-relaxed">{optimization.summary}</p>
              <span
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0"
                style={
                  optimization.aiSource === 'gemini'
                    ? { backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }
                    : { backgroundColor: 'var(--mm-demo-bg)', color: 'var(--mm-demo-ink)' }
                }
              >
                {optimization.aiSource === 'gemini' ? 'Gemini AI Review' : 'Smart Rule Review'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl" style={{ backgroundColor: 'var(--mm-healthy-bg)' }}>
                <h3 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--mm-healthy-ink)' }}>
                  What Worked Well
                </h3>
                <ul className="space-y-1.5 text-xs" style={{ color: 'var(--mm-ink)' }}>
                  {optimization.workedWell.map((item, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--mm-healthy-ink)' }} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-xl" style={{ backgroundColor: 'var(--mm-thin-bg)' }}>
                <h3 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--mm-thin-ink)' }}>
                  What Held Back Profit
                </h3>
                <ul className="space-y-1.5 text-xs list-disc pl-4" style={{ color: 'var(--mm-ink)' }}>
                  {optimization.bottlenecks.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {optimization.improvements.map((imp, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border space-y-1"
                  style={{ backgroundColor: 'var(--mm-canvas)', borderColor: 'var(--mm-border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{imp.title}</span>
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                      style={
                        imp.priority === 'High'
                          ? { backgroundColor: 'var(--mm-danger-bg)', color: 'var(--mm-danger-ink)' }
                          : { backgroundColor: 'var(--mm-panel)', color: 'var(--mm-ink-secondary)' }
                      }
                    >
                      {imp.priority}
                    </span>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--mm-ink-secondary)' }}>
                    {imp.rationale}
                  </p>
                </div>
              ))}
            </div>

            <div
              className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{ backgroundColor: 'var(--mm-panel)', borderColor: 'var(--mm-border)' }}
            >
              <div className="space-y-1">
                <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--mm-accent)' }}>
                  Suggested v{activeCampaign.version + 1} Offer
                </div>
                <div className="text-sm font-semibold">
                  {optimization.suggestedNextOffer.headline}{' '}
                  <span className="font-mono-tabular text-xs px-2 py-0.5 rounded bg-white ml-1">
                    {optimization.suggestedNextOffer.couponCode}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSpawnV2}
                className="btn-primary px-4 py-2.5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
              >
                <span>Launch Improved v{activeCampaign.version + 1} Campaign</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Sales History Table */}
      {campaignRedemptions.length > 0 && (
        <section className="ledger-card p-5 space-y-3" aria-labelledby="redemption-log-heading">
          <h2 id="redemption-log-heading" className="font-display text-base font-semibold">
            Logged Coupon Sales ({campaignRedemptions.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--mm-border)', color: 'var(--mm-ink-secondary)' }}>
                  <th scope="col" className="pb-2 font-semibold">Code</th>
                  <th scope="col" className="pb-2 font-semibold">Channel</th>
                  <th scope="col" className="pb-2 font-semibold text-right">Bill</th>
                  <th scope="col" className="pb-2 font-semibold text-right">Discount</th>
                  <th scope="col" className="pb-2 font-semibold text-right">Profit</th>
                  <th scope="col" className="pb-2 pl-4 font-semibold">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--mm-border)' }}>
                {campaignRedemptions.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 font-mono-tabular font-semibold">{r.couponCode}</td>
                    <td className="py-2">{r.channel}</td>
                    <td className="py-2 text-right font-mono-tabular">
                      {formatMoney(r.orderValue, business.currency)}
                    </td>
                    <td className="py-2 text-right font-mono-tabular" style={{ color: 'var(--mm-highlight)' }}>
                      -{formatMoney(r.discountAmount, business.currency)}
                    </td>
                    <td
                      className="py-2 text-right font-mono-tabular font-semibold"
                      style={{
                        color:
                          r.netProfitContribution >= 0
                            ? 'var(--mm-healthy-ink)'
                            : 'var(--mm-danger-ink)',
                      }}
                    >
                      {formatMoney(r.netProfitContribution, business.currency)}
                    </td>
                    <td className="py-2 pl-4" style={{ color: 'var(--mm-ink-secondary)' }}>
                      {r.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
