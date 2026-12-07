import { ArrowRight, ChevronDown, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  CURRENCY_META,
  computeProductMargin,
  formatMoney,
} from '../../../shared/profitEngine.js';
import type {
  BrandTone,
  BusinessProfile,
  CurrencyCode,
  ProductItem,
  SupportedLanguage,
} from '../../../shared/types.js';
import type { BusinessProfileDraft } from '../services/repository.js';

const CURRENCIES: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP'];
const LANGUAGES: SupportedLanguage[] = ['English', 'Hindi', 'Hinglish', 'Tamil', 'Spanish'];
const TONES: BrandTone[] = ['Warm & Local', 'Playful', 'Premium & Calm', 'Direct'];

interface ProfileStageProps {
  business: BusinessProfile;
  onSave: (draft: BusinessProfileDraft) => Promise<void>;
  onProceedToStrategy: () => void;
}

export function ProfileStage({ business, onSave, onProceedToStrategy }: ProfileStageProps) {
  const [name, setName] = useState(business.name);
  const [category, setCategory] = useState(business.category);
  const [location, setLocation] = useState(business.location);
  const [slowHours, setSlowHours] = useState(business.slowHours);
  const [currency, setCurrency] = useState<CurrencyCode>(business.currency);
  const [language, setLanguage] = useState<SupportedLanguage>(business.language);
  const [brandTone, setBrandTone] = useState<BrandTone>(business.brandTone);
  const [monthlyBudget, setMonthlyBudget] = useState<number>(business.monthlyBudget);
  const [products, setProducts] = useState<ProductItem[]>(business.products);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setName(business.name);
    setCategory(business.category);
    setLocation(business.location);
    setSlowHours(business.slowHours);
    setCurrency(business.currency);
    setLanguage(business.language);
    setBrandTone(business.brandTone);
    setMonthlyBudget(business.monthlyBudget);
    setProducts(business.products);
  }, [business]);

  const handleProductChange = <K extends keyof ProductItem>(
    index: number,
    field: K,
    value: ProductItem[K]
  ) => {
    setProducts((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleAddProduct = () => {
    if (products.length >= 12) return;
    setProducts((prev) => [
      ...prev,
      {
        id: `prod-${Date.now().toString(36)}`,
        name: '',
        sellingPrice: 200,
        unitCost: 80,
        category: 'General',
      },
    ]);
  };

  const handleRemoveProduct = (index: number) => {
    if (products.length <= 1) return;
    setProducts((prev) => prev.filter((_, idx) => idx !== index));
  };

  const buildDraft = (): BusinessProfileDraft => ({
    id: business.id,
    name: name.trim(),
    category: category.trim(),
    location: location.trim(),
    slowHours: slowHours.trim() || 'Weekday afternoons',
    currency,
    language,
    brandTone,
    monthlyBudget: Number(monthlyBudget) || 0,
    products: products.map((p) => ({
      ...p,
      name: p.name.trim(),
      category: p.category.trim() || 'General',
      sellingPrice: Number(p.sellingPrice) || 0,
      unitCost: Number(p.unitCost) || 0,
    })),
  });

  const handleSubmit = async (e: FormEvent, goNext = false) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const draft = buildDraft();
    if (!draft.name || !draft.category || !draft.location) {
      setErrorMessage('Please enter your shop name, type of business, and neighborhood/city.');
      return;
    }
    if (draft.products.some((p) => !p.name || p.sellingPrice <= 0 || p.unitCost < 0)) {
      setErrorMessage('Each item needs a name, a Selling Price above 0, and Your Cost (0 or more).');
      return;
    }

    setSaving(true);
    try {
      await onSave(draft);
      setStatusMessage('Shop details and item profits saved.');
      if (goNext) {
        onProceedToStrategy();
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save shop details.');
    } finally {
      setSaving(false);
    }
  };

  const avgMargin =
    products.length > 0
      ? products.reduce((sum, p) => sum + computeProductMargin(p.sellingPrice, p.unitCost).marginPct, 0) /
        products.length
      : 0;

  return (
    <form onSubmit={(e) => handleSubmit(e, false)} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-wider mb-1"
            style={{ color: 'var(--mm-highlight)' }}
          >
            Step 1 of 4 · Your Shop &amp; Prices
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            Tell Us About Your Shop
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--mm-ink-secondary)' }}>
            Enter your items, selling prices, and what each item costs you — we will make sure you never offer a money-losing discount.
          </p>
        </div>

        <div className="ledger-panel px-4 py-2.5 flex items-center gap-4 shrink-0">
          <div>
            <div className="text-[11px]" style={{ color: 'var(--mm-ink-secondary)' }}>
              Your Items
            </div>
            <div className="font-mono-tabular text-lg font-semibold">{products.length}</div>
          </div>
          <div className="h-7 w-px" style={{ backgroundColor: 'var(--mm-border)' }} aria-hidden="true" />
          <div>
            <div className="text-[11px]" style={{ color: 'var(--mm-ink-secondary)' }}>
              Avg Profit Margin
            </div>
            <div
              className="font-mono-tabular text-lg font-semibold"
              style={{ color: avgMargin >= 20 ? 'var(--mm-healthy-ink)' : 'var(--mm-thin-ink)' }}
            >
              {avgMargin.toFixed(0)}%
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 ledger-card p-5 space-y-4" aria-labelledby="shop-details-heading">
          <h2 id="shop-details-heading" className="font-display text-lg font-semibold">
            Shop Basics
          </h2>

          <div>
            <label htmlFor="biz-name" className="block text-xs font-semibold mb-1">
              Shop Name
            </label>
            <input
              id="biz-name"
              type="text"
              required
              aria-invalid={Boolean(errorMessage) && !name.trim()}
              aria-describedby={errorMessage ? 'profile-form-error' : undefined}
              className="input-ledger"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Filter & Crumb Bakehouse"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="biz-category" className="block text-xs font-semibold mb-1">
                Type of Business
              </label>
              <input
                id="biz-category"
                type="text"
                required
                className="input-ledger"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Bakery, Cafe, Salon..."
              />
            </div>

            <div>
              <label htmlFor="biz-location" className="block text-xs font-semibold mb-1">
                Area &amp; City
              </label>
              <input
                id="biz-location"
                type="text"
                required
                className="input-ledger"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Indiranagar, Bengaluru"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="biz-currency" className="block text-xs font-semibold mb-1">
                Currency
              </label>
              <select
                id="biz-currency"
                className="input-ledger"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {CURRENCY_META[c].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="biz-language" className="block text-xs font-semibold mb-1">
                Message Language
              </label>
              <select
                id="biz-language"
                className="input-ledger"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-2 border-t" style={{ borderColor: 'var(--mm-border)' }}>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
              className="w-full flex items-center justify-between text-xs font-semibold py-1 cursor-pointer"
              style={{ color: 'var(--mm-ink-secondary)' }}
            >
              <span>Optional: Slow Hours, Tone &amp; Monthly Budget</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${showAdvanced ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {showAdvanced && (
              <div className="space-y-3 pt-3">
                <div>
                  <label htmlFor="biz-slow-hours" className="block text-xs font-semibold mb-1">
                    Quiet / Slow Hours You Want to Fill
                  </label>
                  <input
                    id="biz-slow-hours"
                    type="text"
                    className="input-ledger"
                    value={slowHours}
                    onChange={(e) => setSlowHours(e.target.value)}
                    placeholder="Tue–Thu, 2:30 PM – 5:30 PM"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="biz-tone" className="block text-xs font-semibold mb-1">
                      Writing Style
                    </label>
                    <select
                      id="biz-tone"
                      className="input-ledger"
                      value={brandTone}
                      onChange={(e) => setBrandTone(e.target.value as BrandTone)}
                    >
                      {TONES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="biz-budget" className="block text-xs font-semibold mb-1">
                      Monthly Ad Budget ({CURRENCY_META[currency].symbol})
                    </label>
                    <input
                      id="biz-budget"
                      type="number"
                      min={0}
                      step={50}
                      className="input-ledger font-mono-tabular"
                      value={monthlyBudget}
                      onChange={(e) => setMonthlyBudget(Number(e.target.value))}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-7 ledger-card p-5 space-y-4" aria-labelledby="catalog-heading">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="catalog-heading" className="font-display text-lg font-semibold">
                Items You Sell
              </h2>
              <p className="text-xs" style={{ color: 'var(--mm-ink-secondary)' }}>
                We calculate your <strong>Profit per Sale</strong> automatically as you type.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddProduct}
              disabled={products.length >= 12}
              className="btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Item
            </button>
          </div>

          <div className="space-y-3">
            {products.map((product, index) => {
              const { unitProfit, marginPct } = computeProductMargin(
                product.sellingPrice,
                product.unitCost
              );
              const badgeStyle =
                unitProfit <= 0
                  ? { backgroundColor: 'var(--mm-danger-bg)', color: 'var(--mm-danger-ink)' }
                  : marginPct < 20
                    ? { backgroundColor: 'var(--mm-thin-bg)', color: 'var(--mm-thin-ink)' }
                    : { backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' };

              return (
                <div
                  key={product.id}
                  className="p-3.5 rounded-xl border space-y-2.5"
                  style={{ backgroundColor: 'var(--mm-canvas)', borderColor: 'var(--mm-border)' }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                    <div className="sm:col-span-6">
                      <label htmlFor={`prod-name-${index}`} className="block text-[11px] font-semibold mb-1">
                        Item Name
                      </label>
                      <input
                        id={`prod-name-${index}`}
                        type="text"
                        required
                        className="input-ledger text-sm"
                        value={product.name}
                        onChange={(e) => handleProductChange(index, 'name', e.target.value)}
                        placeholder="e.g., Cardamom Roll"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label htmlFor={`prod-price-${index}`} className="block text-[11px] font-semibold mb-1">
                        Selling Price ({CURRENCY_META[currency].symbol})
                      </label>
                      <input
                        id={`prod-price-${index}`}
                        type="number"
                        min={1}
                        step="any"
                        required
                        className="input-ledger text-sm font-mono-tabular"
                        value={product.sellingPrice}
                        onChange={(e) =>
                          handleProductChange(index, 'sellingPrice', Number(e.target.value))
                        }
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label htmlFor={`prod-cost-${index}`} className="block text-[11px] font-semibold mb-1">
                        Your Cost ({CURRENCY_META[currency].symbol})
                      </label>
                      <input
                        id={`prod-cost-${index}`}
                        type="number"
                        min={0}
                        step="any"
                        required
                        className="input-ledger text-sm font-mono-tabular"
                        value={product.unitCost}
                        onChange={(e) =>
                          handleProductChange(index, 'unitCost', Number(e.target.value))
                        }
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-tabular text-xs" style={{ color: 'var(--mm-ink-secondary)' }}>
                        Profit per Sale:{' '}
                        <strong style={{ color: 'var(--mm-ink)' }}>
                          {formatMoney(unitProfit, currency)}
                        </strong>
                      </span>
                      <span
                        className="font-mono-tabular text-xs font-semibold px-2.5 py-0.5 rounded-full"
                        style={badgeStyle}
                      >
                        {marginPct.toFixed(0)}% kept
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveProduct(index)}
                      disabled={products.length <= 1}
                      aria-label={`Remove ${product.name || `item ${index + 1}`}`}
                      className="text-xs px-2 py-1 rounded-md hover:bg-red-50 disabled:opacity-35 cursor-pointer inline-flex items-center gap-1"
                      style={{ color: 'var(--mm-danger-ink)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div aria-live="polite" className="min-h-6">
        {errorMessage && (
          <div
            id="profile-form-error"
            role="alert"
            className="p-3 rounded-lg text-sm font-medium"
            style={{ backgroundColor: 'var(--mm-danger-bg)', color: 'var(--mm-danger-ink)' }}
          >
            {errorMessage}
          </div>
        )}
        {statusMessage && (
          <div
            className="p-3 rounded-lg text-sm font-medium"
            style={{ backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }}
          >
            {statusMessage}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t" style={{ borderColor: 'var(--mm-border)' }}>
        <button
          type="submit"
          disabled={saving}
          className="btn-secondary px-4 py-2.5 text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{saving ? 'Saving…' : 'Save Changes'}</span>
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={(e) => handleSubmit(e as unknown as FormEvent, true)}
          className="btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <span>Save &amp; Find Customers</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
