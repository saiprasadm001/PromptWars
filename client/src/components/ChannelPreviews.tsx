import { Check, Copy, ExternalLink, Instagram, MessageCircle, Store, Ticket } from 'lucide-react';
import { useState } from 'react';
import { formatMoney } from '../../../shared/profitEngine.js';
import type { CurrencyCode, OfferAudit, PromoContent } from '../../../shared/types.js';

interface ChannelPreviewsProps {
  businessName: string;
  location: string;
  currency: CurrencyCode;
  offer: OfferAudit;
  content: PromoContent;
  onContentChange: (updated: PromoContent) => void;
}

export function ChannelPreviews({
  businessName,
  location,
  currency,
  offer,
  content,
  onContentChange,
}: ChannelPreviewsProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(content.whatsappMessage)}`;
  const fullInstagramText = `${content.instagramCaption}\n\nReel Hook: ${content.reelHook}\n\n${content.hashtags.join(' ')}`;

  const safetyBadge =
    offer.safetyStatus === 'Healthy'
      ? { bg: 'var(--mm-healthy-bg)', ink: 'var(--mm-healthy-ink)' }
      : offer.safetyStatus === 'Thin'
        ? { bg: 'var(--mm-thin-bg)', color: 'var(--mm-thin-ink)', ink: 'var(--mm-thin-ink)' }
        : { bg: 'var(--mm-danger-bg)', ink: 'var(--mm-danger-ink)' };

  return (
    <div className="space-y-5">
      <div aria-live="polite" className="sr-only">
        {copiedKey ? `Copied ${copiedKey} copy to clipboard.` : ''}
      </div>

      {/* Perforated Visual Coupon Ticket */}
      <section
        className="ledger-panel p-5 relative overflow-hidden"
        aria-labelledby="coupon-ticket-heading"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: '#FFFFFF', color: 'var(--mm-highlight)' }}
              >
                <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
                Counter &amp; WhatsApp Coupon Ticket
              </span>
              <span
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: safetyBadge.bg, color: safetyBadge.ink }}
              >
                {offer.safetyStatus} · {offer.unitMarginAfterDiscountPct.toFixed(1)}% post-discount margin
              </span>
            </div>

            <h2 id="coupon-ticket-heading" className="font-display text-xl font-semibold">
              {offer.headline}
            </h2>
            <p className="text-xs" style={{ color: 'var(--mm-ink-secondary)' }}>
              {businessName} · {location} ·{' '}
              {offer.minOrderValue > 0
                ? `Min bill ${formatMoney(offer.minOrderValue, currency)}`
                : 'No minimum bill'}{' '}
              · Valid {offer.validDays} days
            </p>
          </div>

          <div
            className="px-5 py-3 rounded-xl border-2 border-dashed flex items-center justify-between md:justify-center gap-4 shrink-0"
            style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--mm-highlight)' }}
          >
            <div>
              <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--mm-ink-secondary)' }}>
                Coupon Code
              </div>
              <div
                className="font-mono-tabular text-2xl font-bold tracking-wider"
                style={{ color: 'var(--mm-ink)' }}
              >
                {offer.couponCode}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('coupon code', offer.couponCode)}
              className="btn-secondary px-2.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
              aria-label={`Copy coupon code ${offer.couponCode}`}
            >
              {copiedKey === 'coupon code' ? (
                <Check className="w-3.5 h-3.5" style={{ color: 'var(--mm-healthy-ink)' }} aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copiedKey === 'coupon code' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Three Channel Copy Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* WhatsApp Broadcast Card */}
        <article className="ledger-card p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: 'var(--mm-healthy-bg)', color: 'var(--mm-healthy-ink)' }}
                  aria-hidden="true"
                >
                  <MessageCircle className="w-4 h-4" />
                </span>
                <h3 className="font-semibold text-sm">WhatsApp Broadcast / Status</h3>
              </div>
            </div>

            <div
              className="p-3 rounded-xl border text-xs leading-relaxed"
              style={{ backgroundColor: '#EDF7F1', borderColor: '#CBE5D5' }}
            >
              <label htmlFor="wa-copy-editor" className="sr-only">
                WhatsApp Broadcast Copy
              </label>
              <textarea
                id="wa-copy-editor"
                rows={5}
                className="w-full bg-transparent resize-y focus:outline-none text-sm leading-relaxed"
                style={{ color: 'var(--mm-ink)' }}
                value={content.whatsappMessage}
                onChange={(e) =>
                  onContentChange({ ...content, whatsappMessage: e.target.value })
                }
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy('WhatsApp', content.whatsappMessage)}
              className="btn-secondary flex-1 py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'WhatsApp' ? (
                <Check className="w-3.5 h-3.5" style={{ color: 'var(--mm-healthy-ink)' }} aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copiedKey === 'WhatsApp' ? 'Copied!' : 'Copy Copy'}</span>
            </button>

            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary flex-1 py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5"
            >
              <span>Share via WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </article>

        {/* Instagram Post & Reel Hook Card */}
        <article className="ledger-card p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: '#FCEEE8', color: 'var(--mm-highlight)' }}
                aria-hidden="true"
              >
                <Instagram className="w-4 h-4" />
              </span>
              <h3 className="font-semibold text-sm">Instagram Post &amp; Reel Hook</h3>
            </div>

            <div className="p-2.5 rounded-lg text-xs" style={{ backgroundColor: 'var(--mm-panel)' }}>
              <span className="font-semibold">Reel Hook: </span>
              <span>{content.reelHook}</span>
            </div>

            <div>
              <label htmlFor="ig-copy-editor" className="sr-only">
                Instagram Caption
              </label>
              <textarea
                id="ig-copy-editor"
                rows={4}
                className="input-ledger text-xs sm:text-sm leading-relaxed"
                value={content.instagramCaption}
                onChange={(e) =>
                  onContentChange({ ...content, instagramCaption: e.target.value })
                }
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {content.hashtags.map((tag) => (
                <span
                  key={tag}
                  className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--mm-canvas)', color: 'var(--mm-ink-secondary)', border: '1px solid var(--mm-border)' }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleCopy('Instagram', fullInstagramText)}
            className="btn-secondary w-full py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copiedKey === 'Instagram' ? (
              <Check className="w-3.5 h-3.5" style={{ color: 'var(--mm-healthy-ink)' }} aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copiedKey === 'Instagram' ? 'Copied Caption & Tags!' : 'Copy Caption & Tags'}</span>
          </button>
        </article>

        {/* Storefront / Google Business Card */}
        <article className="ledger-card p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: 'var(--mm-demo-bg)', color: 'var(--mm-demo-ink)' }}
                aria-hidden="true"
              >
                <Store className="w-4 h-4" />
              </span>
              <h3 className="font-semibold text-sm">Storefront &amp; Google Business</h3>
            </div>

            <div>
              <label htmlFor="gbp-copy-editor" className="sr-only">
                Storefront and Google Business Copy
              </label>
              <textarea
                id="gbp-copy-editor"
                rows={6}
                className="input-ledger text-xs sm:text-sm leading-relaxed"
                value={content.storefrontCopy}
                onChange={(e) =>
                  onContentChange({ ...content, storefrontCopy: e.target.value })
                }
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleCopy('Storefront', content.storefrontCopy)}
            className="btn-secondary w-full py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copiedKey === 'Storefront' ? (
              <Check className="w-3.5 h-3.5" style={{ color: 'var(--mm-healthy-ink)' }} aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copiedKey === 'Storefront' ? 'Copied Storefront Copy!' : 'Copy Storefront Update'}</span>
          </button>
        </article>
      </div>
    </div>
  );
}
