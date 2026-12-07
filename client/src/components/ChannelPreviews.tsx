import { Check, ChevronDown, Copy, ExternalLink, Film, Instagram, MessageCircle, Store } from 'lucide-react';
import { useState } from 'react';
import type { OfferAudit, PromoContent } from '../../../shared/types.js';

type CopyTab = 'whatsapp' | 'instagram' | 'storefront';

interface ChannelPreviewsProps {
  offer: OfferAudit;
  content: PromoContent;
  onContentChange: (updated: PromoContent) => void;
}

export function ChannelPreviews({
  offer,
  content,
  onContentChange,
}: ChannelPreviewsProps) {
  const [activeTab, setActiveTab] = useState<CopyTab>('whatsapp');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showExtras, setShowExtras] = useState(false);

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
  const reminderShareUrl = `https://wa.me/?text=${encodeURIComponent(content.followUpReminder)}`;
  const fullInstagramText = `${content.instagramCaption}\n\n${content.hashtags.join(' ')}`;

  const activeText =
    activeTab === 'whatsapp'
      ? content.whatsappMessage
      : activeTab === 'instagram'
        ? fullInstagramText
        : content.storefrontCopy;

  return (
    <section className="ledger-card p-4 sm:p-5 space-y-4" aria-labelledby="ready-copy-heading">
      <div aria-live="polite" className="sr-only">
        {copiedKey ? `Copied ${copiedKey} text.` : ''}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="ready-copy-heading" className="font-display text-lg font-semibold">
            Ready-to-Send Text
          </h2>
          <p className="text-xs" style={{ color: 'var(--mm-ink-secondary)' }}>
            Coupon <span className="font-mono-tabular font-semibold">{offer.couponCode}</span> is already included in every message.
          </p>
        </div>
      </div>

      {/* Simple 3-Tab Switcher */}
      <div
        className="grid grid-cols-3 gap-1.5 p-1 rounded-lg border"
        style={{ backgroundColor: 'var(--mm-panel)', borderColor: 'var(--mm-border)' }}
        role="tablist"
        aria-label="Choose message channel"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'whatsapp'}
          onClick={() => setActiveTab('whatsapp')}
          className="py-2 px-2 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          style={
            activeTab === 'whatsapp'
              ? { backgroundColor: '#FFFFFF', color: 'var(--mm-accent)' }
              : { color: 'var(--mm-ink-secondary)' }
          }
        >
          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>WhatsApp</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'instagram'}
          onClick={() => setActiveTab('instagram')}
          className="py-2 px-2 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          style={
            activeTab === 'instagram'
              ? { backgroundColor: '#FFFFFF', color: 'var(--mm-highlight)' }
              : { color: 'var(--mm-ink-secondary)' }
          }
        >
          <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Instagram</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'storefront'}
          onClick={() => setActiveTab('storefront')}
          className="py-2 px-2 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          style={
            activeTab === 'storefront'
              ? { backgroundColor: '#FFFFFF', color: 'var(--mm-ink)' }
              : { color: 'var(--mm-ink-secondary)' }
          }
        >
          <Store className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Storefront</span>
        </button>
      </div>

      {/* Active Message Editor */}
      {activeTab === 'whatsapp' && (
        <div
          className="p-3.5 rounded-xl border"
          style={{ backgroundColor: '#EDF7F1', borderColor: '#CBE5D5' }}
        >
          <label htmlFor="wa-copy-editor" className="sr-only">
            WhatsApp message
          </label>
          <textarea
            id="wa-copy-editor"
            rows={5}
            className="w-full bg-transparent resize-y focus:outline-none text-sm leading-relaxed"
            style={{ color: 'var(--mm-ink)' }}
            value={content.whatsappMessage}
            onChange={(e) => onContentChange({ ...content, whatsappMessage: e.target.value })}
          />
        </div>
      )}

      {activeTab === 'instagram' && (
        <div className="space-y-3">
          <div>
            <label htmlFor="ig-copy-editor" className="sr-only">
              Instagram caption
            </label>
            <textarea
              id="ig-copy-editor"
              rows={4}
              className="input-ledger text-sm leading-relaxed"
              value={content.instagramCaption}
              onChange={(e) => onContentChange({ ...content, instagramCaption: e.target.value })}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {content.hashtags.map((tag) => (
              <span
                key={tag}
                className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--mm-canvas)',
                  color: 'var(--mm-ink-secondary)',
                  border: '1px solid var(--mm-border)',
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'storefront' && (
        <div>
          <label htmlFor="gbp-copy-editor" className="sr-only">
            Storefront and Google Business copy
          </label>
          <textarea
            id="gbp-copy-editor"
            rows={5}
            className="input-ledger text-sm leading-relaxed"
            value={content.storefrontCopy}
            onChange={(e) => onContentChange({ ...content, storefrontCopy: e.target.value })}
          />
        </div>
      )}

      {/* Primary Text Actions */}
      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => handleCopy(activeTab, activeText)}
          className="btn-secondary flex-1 py-2.5 px-4 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {copiedKey === activeTab ? (
            <Check className="w-4 h-4" style={{ color: 'var(--mm-healthy-ink)' }} aria-hidden="true" />
          ) : (
            <Copy className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{copiedKey === activeTab ? 'Copied!' : 'Copy'}</span>
        </button>

        <a
          href={whatsappShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary flex-1 py-2.5 px-4 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5"
        >
          <span>Send on WhatsApp</span>
          <ExternalLink className="w-4 h-4" aria-hidden="true" />
        </a>
      </div>

      {/* Collapsed Optional Extras: Last-Day Reminder + 15-Sec Reel Guide */}
      <div className="pt-2 border-t" style={{ borderColor: 'var(--mm-border)' }}>
        <button
          type="button"
          onClick={() => setShowExtras((v) => !v)}
          aria-expanded={showExtras}
          className="w-full flex items-center justify-between text-xs font-semibold py-1 cursor-pointer"
          style={{ color: 'var(--mm-ink-secondary)' }}
        >
          <span>Optional: Last-Day Reminder &amp; 15-Sec Reel Guide</span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${showExtras ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {showExtras && (
          <div className="space-y-3 pt-3">
            <div className="p-3 rounded-xl space-y-2" style={{ backgroundColor: 'var(--mm-canvas)', border: '1px solid var(--mm-border)' }}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">Last-Day WhatsApp Reminder</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('reminder', content.followUpReminder)}
                    className="text-xs font-semibold underline cursor-pointer"
                    style={{ color: 'var(--mm-accent)' }}
                  >
                    {copiedKey === 'reminder' ? 'Copied' : 'Copy'}
                  </button>
                  <a
                    href={reminderShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold underline"
                    style={{ color: 'var(--mm-highlight)' }}
                  >
                    Send
                  </a>
                </div>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--mm-ink-secondary)' }}>
                {content.followUpReminder}
              </p>
            </div>

            <div className="p-3 rounded-xl space-y-2" style={{ backgroundColor: 'var(--mm-canvas)', border: '1px solid var(--mm-border)' }}>
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Film className="w-3.5 h-3.5" style={{ color: 'var(--mm-highlight)' }} aria-hidden="true" />
                <span>15-Sec Video / Reel Filming Guide</span>
              </div>
              <ol className="space-y-1 text-xs list-decimal pl-4" style={{ color: 'var(--mm-ink-secondary)' }}>
                {content.reelSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
