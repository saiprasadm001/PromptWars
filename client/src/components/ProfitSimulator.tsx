import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CURRENCY_META,
  auditOffer,
  formatMoney,
  generateCouponCode,
} from '../../../shared/profitEngine.js';
import type {
  CurrencyCode,
  OfferAudit,
  OfferConfig,
  OfferType,
  ProductItem,
} from '../../../shared/types.js';

interface ProfitSimulatorProps {
  products: ProductItem[];
  currency: CurrencyCode;
  initialOffer?: OfferConfig | null;
  initialSpend?: number;
  onApplyOffer: (auditedOffer: OfferAudit, estimatedSpend: number) => void;
}

export function ProfitSimulator({
  products,
  currency,
  initialOffer,
  initialSpend = 350,
  onApplyOffer,
}: ProfitSimulatorProps) {
  const defaultProduct = products[0];
  const [targetProductId, setTargetProductId] = useState<string>(
    initialOffer?.targetProductId || defaultProduct.id
  );
  const [type, setType] = useState<OfferType>(initialOffer?.type || 'percent');
  const [value, setValue] = useState<number>(initialOffer?.value ?? 15);
  const [minOrderValue, setMinOrderValue] = useState<number>(initialOffer?.minOrderValue ?? 350);
  const [validDays, setValidDays] = useState<number>(initialOffer?.validDays ?? 14);
  const [couponCode, setCouponCode] = useState<string>(
    initialOffer?.couponCode || generateCouponCode(defaultProduct.name, '15')
  );
  const [headline, setHeadline] = useState<string>(
    initialOffer?.headline || `15% off orders above ${formatMoney(350, currency)}`
  );
  const [estimatedSpend, setEstimatedSpend] = useState<number>(initialSpend);
  const [showMoreOptions, setShowMoreOptions] = useState(false);

  useEffect(() => {
    if (!initialOffer) return;
    setTargetProductId(
      products.some((p) => p.id === initialOffer.targetProductId)
        ? initialOffer.targetProductId
        : products[0].id
    );
    setType(initialOffer.type);
    setValue(initialOffer.value);
    setMinOrderValue(initialOffer.minOrderValue);
    setValidDays(initialOffer.validDays);
    setCouponCode(initialOffer.couponCode);
    setHeadline(initialOffer.headline);
  }, [initialOffer, products]);

  const selectedProduct = products.find((p) => p.id === targetProductId) ?? products[0];
  const symbol = CURRENCY_META[currency]?.symbol ?? '₹';

  const safeCoupon = couponCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14) || 'SAVE15';
  const audited = auditOffer(
    {
      type,
      value: Math.max(1, Number(value) || 1),
      minOrderValue: Math.max(0, Number(minOrderValue) || 0),
      targetProductId: selectedProduct.id,
      headline:
        headline.trim() ||
        (type === 'percent'
          ? `${value}% off ${selectedProduct.name}`
          : `Save ${formatMoney(value, currency)} on ${selectedProduct.name}`),
      couponCode: safeCoupon,
      validDays: Math.max(1, Math.min(90, Number(validDays) || 14)),
    },
    selectedProduct,
    Math.max(0, Number(estimatedSpend) || 0)
  );

  const maxSliderValue = type === 'percent' ? 85 : Math.max(100, Math.round(selectedProduct.sellingPrice * 1.2));

  const statusStyles =
    audited.safetyStatus === 'Healthy'
      ? {
          bg: 'var(--mm-healthy-bg)',
          ink: 'var(--mm-healthy-ink)',
          icon: <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
          label: 'Safe to Discount (Healthy Profit)',
        }
      : audited.safetyStatus === 'Thin'
        ? {
            bg: 'var(--mm-thin-bg)',
            ink: 'var(--mm-thin-ink)',
            icon: <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />,
            label: 'Tight Profit (Under 20%)',
          }
        : {
            bg: 'var(--mm-danger-bg)',
            ink: 'var(--mm-danger-ink)',
            icon: <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />,
            label: 'Unsafe — Losing Money!',
          };

  return (
    <section
      className="ledger-panel p-5 sm:p-6 space-y-5"
      aria-labelledby="profit-simulator-heading"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 id="profit-simulator-heading" className="font-display text-lg sm:text-xl font-semibold">
            Safe to Discount? Check Your Profit
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--mm-ink-secondary)' }}>
            Adjust the discount or minimum bill below to verify you still earn money on every sale.
          </p>
        </div>

        <span
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold self-start sm:self-auto"
          style={{ backgroundColor: statusStyles.bg, color: statusStyles.ink }}
        >
          {statusStyles.icon}
          <span>{statusStyles.label}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label htmlFor="sim-product" className="block text-xs font-semibold mb-1">
                Featured Item
              </label>
              <select
                id="sim-product"
                className="input-ledger"
                value={selectedProduct.id}
                onChange={(e) => setTargetProductId(e.target.value)}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — Selling Price {formatMoney(p.sellingPrice, currency)} (Your Cost {formatMoney(p.unitCost, currency)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sim-type" className="block text-xs font-semibold mb-1">
                Deal Type
              </label>
              <select
                id="sim-type"
                className="input-ledger"
                value={type}
                onChange={(e) => {
                  const nextType = e.target.value as OfferType;
                  setType(nextType);
                  if (nextType === 'percent' && value > 85) setValue(15);
                }}
              >
                <option value="percent">% Off Bill</option>
                <option value="flat">Flat {symbol} Off</option>
                <option value="bundle">Free Add-on / Combo ({symbol})</option>
              </select>
            </div>

            <div>
              <label htmlFor="sim-value" className="block text-xs font-semibold mb-1">
                {type === 'percent' ? 'Discount (%)' : `Discount Value (${symbol})`}
              </label>
              <div className="space-y-1.5">
                <input
                  id="sim-value"
                  type="number"
                  min={1}
                  max={type === 'percent' ? 95 : 100000}
                  className="input-ledger font-mono-tabular"
                  value={value}
                  onChange={(e) => setValue(Number(e.target.value))}
                />
                <input
                  type="range"
                  aria-label="Adjust discount value slider"
                  min={1}
                  max={maxSliderValue}
                  value={Math.min(value, maxSliderValue)}
                  onChange={(e) => setValue(Number(e.target.value))}
                  className="w-full accent-[#1B4D3E] cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sim-min-order" className="block text-xs font-semibold mb-1">
                Minimum Customer Bill ({symbol})
              </label>
              <input
                id="sim-min-order"
                type="number"
                min={0}
                step={10}
                className="input-ledger font-mono-tabular"
                value={minOrderValue}
                onChange={(e) => setMinOrderValue(Number(e.target.value))}
              />
            </div>

            <div>
              <label htmlFor="sim-coupon" className="block text-xs font-semibold mb-1">
                Coupon Code
              </label>
              <input
                id="sim-coupon"
                type="text"
                maxLength={14}
                className="input-ledger font-mono-tabular uppercase"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              />
            </div>
          </div>

          <div className="pt-2 border-t" style={{ borderColor: 'var(--mm-border)' }}>
            <button
              type="button"
              onClick={() => setShowMoreOptions((v) => !v)}
              aria-expanded={showMoreOptions}
              className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--mm-ink-secondary)' }}
            >
              <span>Optional: Edit Deal Headline, Validity &amp; Ad Spend</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${showMoreOptions ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {showMoreOptions && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
                <div>
                  <label htmlFor="sim-spend" className="block text-xs font-semibold mb-1">
                    Extra Ad / Print Spend ({symbol})
                  </label>
                  <input
                    id="sim-spend"
                    type="number"
                    min={0}
                    step={50}
                    className="input-ledger font-mono-tabular"
                    value={estimatedSpend}
                    onChange={(e) => setEstimatedSpend(Number(e.target.value))}
                  />
                </div>

                <div>
                  <label htmlFor="sim-days" className="block text-xs font-semibold mb-1">
                    Valid For (Days)
                  </label>
                  <input
                    id="sim-days"
                    type="number"
                    min={1}
                    max={90}
                    className="input-ledger font-mono-tabular"
                    value={validDays}
                    onChange={(e) => setValidDays(Number(e.target.value))}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="sim-headline" className="block text-xs font-semibold mb-1">
                    Deal Headline
                  </label>
                  <input
                    id="sim-headline"
                    type="text"
                    className="input-ledger"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 ledger-card p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--mm-ink-secondary)' }}>
              Profit Check on Each Order
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--mm-canvas)' }}>
                <dt className="text-[11px]" style={{ color: 'var(--mm-ink-secondary)' }}>
                  Sample Bill
                </dt>
                <dd className="font-mono-tabular font-semibold text-base mt-0.5">
                  {formatMoney(audited.qualifyingBasketValue, currency)}
                </dd>
              </div>

              <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--mm-canvas)' }}>
                <dt className="text-[11px]" style={{ color: 'var(--mm-ink-secondary)' }}>
                  Discount Given
                </dt>
                <dd className="font-mono-tabular font-semibold text-base mt-0.5" style={{ color: 'var(--mm-highlight)' }}>
                  -{formatMoney(audited.discountAmountOnTarget, currency)}
                </dd>
              </div>

              <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--mm-canvas)' }}>
                <dt className="text-[11px]" style={{ color: 'var(--mm-ink-secondary)' }}>
                  Profit per Sale
                </dt>
                <dd
                  className="font-mono-tabular font-semibold text-base mt-0.5"
                  style={{
                    color:
                      audited.unitProfitAfterDiscount > 0
                        ? 'var(--mm-healthy-ink)'
                        : 'var(--mm-danger-ink)',
                  }}
                >
                  {formatMoney(audited.unitProfitAfterDiscount, currency)}
                </dd>
              </div>

              <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--mm-canvas)' }}>
                <dt className="text-[11px]" style={{ color: 'var(--mm-ink-secondary)' }}>
                  Profit Kept (%)
                </dt>
                <dd
                  className="font-mono-tabular font-semibold text-base mt-0.5"
                  style={{ color: statusStyles.ink }}
                >
                  {audited.unitMarginAfterDiscountPct.toFixed(0)}%
                </dd>
              </div>
            </dl>

            <div className="p-3 rounded-lg border text-xs flex items-center justify-between" style={{ borderColor: 'var(--mm-border)' }}>
              <span style={{ color: 'var(--mm-ink-secondary)' }}>Orders Needed to Profit</span>
              <span className="font-mono-tabular font-semibold text-sm">
                {audited.breakevenOrders === null ? 'Never (loses money)' : `${audited.breakevenOrders} orders`}
              </span>
            </div>

            {audited.safetyStatus === 'Unprofitable' && (
              <div
                role="alert"
                className="p-3 rounded-lg text-xs font-medium leading-relaxed"
                style={{ backgroundColor: 'var(--mm-danger-bg)', color: 'var(--mm-danger-ink)' }}
              >
                <strong>Warning — Losing Money:</strong> You lose{' '}
                <span className="font-mono-tabular font-semibold">
                  {formatMoney(Math.abs(audited.unitProfitAfterDiscount), currency)}
                </span>{' '}
                on every coupon. Lower the discount or raise the Minimum Customer Bill above{' '}
                <span className="font-mono-tabular font-semibold">
                  {formatMoney(selectedProduct.sellingPrice * 1.4, currency)}
                </span>
                .
              </div>
            )}

            {audited.safetyStatus === 'Thin' && (
              <div
                className="p-3 rounded-lg text-xs font-medium leading-relaxed"
                style={{ backgroundColor: 'var(--mm-thin-bg)', color: 'var(--mm-thin-ink)' }}
              >
                <strong>Tight Profit:</strong> Less than 20% profit remains after this discount. Raising the minimum bill gives you a safer cushion.
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onApplyOffer(audited, Math.max(0, Number(estimatedSpend) || 0))}
            className="btn-primary w-full py-2.5 px-4 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Create Poster &amp; Messages</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
