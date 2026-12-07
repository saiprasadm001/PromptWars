import { Download, ImagePlus, Printer, Share2, Trash2 } from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { formatMoney } from '../../../shared/profitEngine.js';
import type { CurrencyCode, OfferAudit, PromoContent } from '../../../shared/types.js';

type PosterFormat = 'square' | 'story';

interface PosterPalette {
  id: string;
  name: string;
  bg: string;
  surface: string;
  border: string;
  ink: string;
  muted: string;
  accent: string;
  accentText: string;
}

const PALETTES: PosterPalette[] = [
  {
    id: 'ivory-pine',
    name: 'Warm Ivory & Pine',
    bg: '#FAF8F4',
    surface: '#FFFFFF',
    border: '#D7CFC1',
    ink: '#1C1917',
    muted: '#57534E',
    accent: '#1B4D3E',
    accentText: '#FFFFFF',
  },
  {
    id: 'espresso-cream',
    name: 'Espresso & Cream',
    bg: '#231B16',
    surface: '#2E241E',
    border: '#5E4B3E',
    ink: '#FAF8F4',
    muted: '#D6CCC2',
    accent: '#D97745',
    accentText: '#FFFFFF',
  },
  {
    id: 'terracotta',
    name: 'Terracotta Warmth',
    bg: '#F8ECE5',
    surface: '#FFFFFF',
    border: '#DFBFA9',
    ink: '#231914',
    muted: '#665045',
    accent: '#B8502A',
    accentText: '#FFFFFF',
  },
  {
    id: 'charcoal-linen',
    name: 'Charcoal & Linen',
    bg: '#1C2124',
    surface: '#252C30',
    border: '#434E56',
    ink: '#F5F2EB',
    muted: '#B8C0C7',
    accent: '#3A7D65',
    accentText: '#FFFFFF',
  },
];

interface PosterStudioProps {
  businessName: string;
  location: string;
  currency: CurrencyCode;
  offer: OfferAudit;
  content: PromoContent;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        // Append remaining words onto the final allowed line and clamp if needed
        const rest = words.slice(i + 1);
        if (rest.length > 0) {
          current = `${current} ${rest.join(' ')}`;
        }
        break;
      }
    }
  }
  lines.push(current);

  if (lines.length > maxLines) {
    lines.length = maxLines;
  }

  // Ellipsize last line cleanly only if still wider than maxWidth
  const lastIdx = lines.length - 1;
  while (ctx.measureText(lines[lastIdx]).width > maxWidth && lines[lastIdx].length > 4) {
    lines[lastIdx] = `${lines[lastIdx].slice(0, -2).trimEnd()}…`;
  }
  return lines;
}

function fitHeadline(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  maxLines: number,
  fontFamily: string
): { fontSize: number; lines: string[] } {
  for (let size = startSize; size >= minSize; size -= 4) {
    ctx.font = `600 ${size}px ${fontFamily}`;
    const lines = wrapLines(ctx, text, maxWidth, maxLines);
    const fitsAll = lines.every((l) => ctx.measureText(l).width <= maxWidth) && !lines[lines.length - 1]?.endsWith('…');
    if (fitsAll || size === minSize) {
      return { fontSize: size, lines };
    }
  }
  ctx.font = `600 ${minSize}px ${fontFamily}`;
  return { fontSize: minSize, lines: wrapLines(ctx, text, maxWidth, maxLines) };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function PosterStudio({
  businessName,
  location,
  currency,
  offer,
  content,
}: PosterStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [format, setFormat] = useState<PosterFormat>('square');
  const [paletteId, setPaletteId] = useState<string>(PALETTES[0].id);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [exportStatus, setExportStatus] = useState<string>('');

  const palette = PALETTES.find((p) => p.id === paletteId) ?? PALETTES[0];

  useEffect(() => {
    setCanNativeShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, []);

  const drawPoster = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    await document.fonts.ready;

    const W = 1080;
    const H = format === 'square' ? 1080 : 1920;
    canvas.width = W;
    canvas.height = H;

    // Generate crisp scannable WhatsApp QR image
    const qrPayload = `https://wa.me/?text=${encodeURIComponent(
      `Hi ${businessName}! I would like to claim code ${offer.couponCode} (${offer.headline}).`
    )}`;
    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      margin: 1,
      width: 240,
      color: { dark: '#1C1917', light: '#FFFFFF' },
    });

    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    const qrImg = await loadImg(qrDataUrl);
    const productImg = photoDataUrl ? await loadImg(photoDataUrl).catch(() => null) : null;

    // Canvas Background
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, W, H);

    const outerPad = format === 'square' ? 54 : 64;
    const contentLeft = outerPad + 44;
    const contentWidth = W - contentLeft * 2;

    if (productImg) {
      // LAYOUT 2: Real Photo Spotlight (top ~55% cover-cropped, bottom ~45% editorial info band)
      const splitY = Math.round(H * (format === 'square' ? 0.52 : 0.54));

      // Center-crop cover fit
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, splitY);
      ctx.clip();

      const imgRatio = productImg.width / productImg.height;
      const boxRatio = W / splitY;
      let drawW = W;
      let drawH = splitY;
      let drawX = 0;
      let drawY = 0;
      if (imgRatio > boxRatio) {
        drawH = splitY;
        drawW = splitY * imgRatio;
        drawX = (W - drawW) / 2;
      } else {
        drawW = W;
        drawH = W / imgRatio;
        drawY = (splitY - drawH) / 2;
      }
      ctx.drawImage(productImg, drawX, drawY, drawW, drawH);
      ctx.restore();

      // Subtle divider line between photo and editorial band
      ctx.fillStyle = palette.border;
      ctx.fillRect(0, splitY, W, 3);

      // Editorial bottom band
      const bandTop = splitY + 40;
      const qrBoxSize = format === 'square' ? 148 : 186;
      const qrX = W - outerPad - qrBoxSize;
      const qrY = H - outerPad - qrBoxSize - 24;
      const textColWidth = qrX - outerPad - 36;

      // Eyebrow + Shop Name
      ctx.fillStyle = palette.accent;
      ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
      const eyebrowText = `${content.posterEyebrow.toUpperCase()}  ·  ${businessName.toUpperCase()}`;
      const eyebrowLine = wrapLines(ctx, eyebrowText, contentWidth, 1)[0] ?? '';
      ctx.fillText(eyebrowLine, outerPad, bandTop + 18);

      // Headline (auto-clamped)
      const hl = fitHeadline(
        ctx,
        content.posterHeadline,
        contentWidth,
        format === 'square' ? 58 : 74,
        36,
        2,
        '"Fraunces", Georgia, serif'
      );
      ctx.fillStyle = palette.ink;
      ctx.font = `600 ${hl.fontSize}px "Fraunces", Georgia, serif`;
      let cursorY = bandTop + 38 + hl.fontSize;
      for (const line of hl.lines) {
        ctx.fillText(line, outerPad, cursorY);
        cursorY += hl.fontSize * 1.15;
      }

      // Offer subline
      ctx.fillStyle = palette.muted;
      ctx.font = `500 ${format === 'square' ? 27 : 33}px "Plus Jakarta Sans", sans-serif`;
      const subLines = wrapLines(ctx, content.posterSubline, textColWidth, 2);
      for (const line of subLines) {
        ctx.fillText(line, outerPad, cursorY + 8);
        cursorY += format === 'square' ? 36 : 44;
      }

      // Coupon Ticket Box in bottom-left
      const boxY = Math.max(cursorY + 24, H - outerPad - 134);
      const boxW = Math.min(textColWidth, 480);
      const boxH = 110;
      ctx.fillStyle = palette.surface;
      drawRoundedRect(ctx, outerPad, boxY, boxW, boxH, 14);
      ctx.fill();
      ctx.save();
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      drawRoundedRect(ctx, outerPad, boxY, boxW, boxH, 14);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = palette.muted;
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(content.posterCta.toUpperCase(), outerPad + 24, boxY + 34);

      ctx.fillStyle = palette.ink;
      ctx.font = '700 40px "JetBrains Mono", monospace';
      ctx.fillText(`CODE: ${offer.couponCode}`, outerPad + 24, boxY + 84);

      // QR Quiet Zone Card in bottom-right
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, qrX - 10, qrY - 10, qrBoxSize + 20, qrBoxSize + 44, 12);
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, qrX - 10, qrY - 10, qrBoxSize + 20, qrBoxSize + 44, 12);
      ctx.stroke();

      ctx.drawImage(qrImg, qrX, qrY, qrBoxSize, qrBoxSize);
      ctx.fillStyle = '#1C1917';
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SCAN FOR DEAL', qrX + qrBoxSize / 2, qrY + qrBoxSize + 22);
      ctx.textAlign = 'left';
    } else {
      // LAYOUT 1: Editorial Print Poster (Default — looks sharp with zero photo)
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(outerPad, outerPad, W - outerPad * 2, H - outerPad * 2);

      // Header row: Shop Name + Location
      let y = outerPad + 64;
      ctx.fillStyle = palette.ink;
      ctx.font = `600 ${format === 'square' ? 30 : 34}px "Fraunces", Georgia, serif`;
      ctx.fillText(wrapLines(ctx, businessName, contentWidth, 1)[0] ?? businessName, contentLeft, y);

      y += 38;
      ctx.fillStyle = palette.muted;
      ctx.font = `500 ${format === 'square' ? 22 : 26}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(wrapLines(ctx, location, contentWidth, 1)[0] ?? location, contentLeft, y);

      y += 32;
      ctx.fillStyle = palette.border;
      ctx.fillRect(contentLeft, y, contentWidth, 2);

      // Eyebrow Pill
      y += format === 'square' ? 56 : 110;
      ctx.font = `700 ${format === 'square' ? 22 : 26}px "Plus Jakarta Sans", sans-serif`;
      const eyebrow = content.posterEyebrow.toUpperCase();
      const pillW = Math.min(contentWidth, ctx.measureText(eyebrow).width + 44);
      const pillH = 48;
      ctx.fillStyle = palette.accent;
      drawRoundedRect(ctx, contentLeft, y, pillW, pillH, 24);
      ctx.fill();

      ctx.fillStyle = palette.accentText;
      ctx.fillText(eyebrow, contentLeft + 22, y + 32);

      // Bold Fraunces Headline
      y += format === 'square' ? 86 : 120;
      const hl = fitHeadline(
        ctx,
        content.posterHeadline,
        contentWidth,
        format === 'square' ? 84 : 104,
        44,
        3,
        '"Fraunces", Georgia, serif'
      );
      ctx.fillStyle = palette.ink;
      ctx.font = `600 ${hl.fontSize}px "Fraunces", Georgia, serif`;
      for (const line of hl.lines) {
        y += hl.fontSize * 1.1;
        ctx.fillText(line, contentLeft, y);
      }

      // Offer Subline + Minimum Order Detail
      y += format === 'square' ? 54 : 74;
      ctx.fillStyle = palette.muted;
      ctx.font = `500 ${format === 'square' ? 32 : 38}px "Plus Jakarta Sans", sans-serif`;
      const subLines = wrapLines(ctx, content.posterSubline, contentWidth, 2);
      for (const line of subLines) {
        ctx.fillText(line, contentLeft, y);
        y += format === 'square' ? 46 : 54;
      }

      // Validity / Min Bill meta
      const metaLine = `${offer.minOrderValue > 0 ? `Min bill ${formatMoney(offer.minOrderValue, currency)} · ` : ''}Valid ${offer.validDays} days`;
      ctx.fillStyle = palette.accent;
      ctx.font = `600 ${format === 'square' ? 23 : 27}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(metaLine, contentLeft, y + 10);

      // Footer Zone: Perforated Coupon Ticket (left) + QR Card (right)
      const qrBoxSize = format === 'square' ? 168 : 210;
      const footerBottom = H - outerPad - 44;
      const qrX = W - contentLeft - qrBoxSize - 10;
      const qrY = footerBottom - qrBoxSize - 34;

      const ticketW = qrX - contentLeft - 36;
      const ticketH = format === 'square' ? 148 : 176;
      const ticketY = footerBottom - ticketH;

      ctx.fillStyle = palette.surface;
      drawRoundedRect(ctx, contentLeft, ticketY, ticketW, ticketH, 16);
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 7]);
      drawRoundedRect(ctx, contentLeft, ticketY, ticketW, ticketH, 16);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = palette.muted;
      ctx.font = `600 ${format === 'square' ? 20 : 22}px "Plus Jakarta Sans", sans-serif`;
      const ctaLine = wrapLines(ctx, content.posterCta.toUpperCase(), ticketW - 48, 1)[0] ?? '';
      ctx.fillText(ctaLine, contentLeft + 26, ticketY + 48);

      ctx.fillStyle = palette.ink;
      ctx.font = `700 ${format === 'square' ? 48 : 56}px "JetBrains Mono", monospace`;
      ctx.fillText(offer.couponCode, contentLeft + 26, ticketY + (format === 'square' ? 112 : 128));

      // QR Quiet Zone Card
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, qrX - 10, qrY - 10, qrBoxSize + 20, qrBoxSize + 48, 14);
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, qrX - 10, qrY - 10, qrBoxSize + 20, qrBoxSize + 48, 14);
      ctx.stroke();

      ctx.drawImage(qrImg, qrX, qrY, qrBoxSize, qrBoxSize);
      ctx.fillStyle = '#1C1917';
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SCAN FOR DEAL', qrX + qrBoxSize / 2, qrY + qrBoxSize + 24);
      ctx.textAlign = 'left';
    }
  }, [businessName, content, currency, format, location, offer, palette, photoDataUrl]);

  useEffect(() => {
    void drawPoster();
  }, [drawPoster]);

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
        setExportStatus('Product photo added to poster preview.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${offer.couponCode.toLowerCase()}-${format === 'square' ? 'instagram-post' : 'whatsapp-status'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setExportStatus(`Downloaded ${format === 'square' ? 'Instagram Post' : 'WhatsApp Status'} PNG poster.`);
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !navigator.share) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `${offer.couponCode}-poster.png`, { type: 'image/png' });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${businessName} — ${offer.couponCode}`,
            text: content.whatsappMessage,
            files: [file],
          });
        } else {
          await navigator.share({
            title: `${businessName} — ${offer.couponCode}`,
            text: content.whatsappMessage,
          });
        }
      } catch {
        // User dismissed share sheet cleanly
      }
    }, 'image/png');
  };

  const handlePrintFlyer = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const win = window.open('', '_blank', 'width=820,height=960');
    if (!win) return;
    win.document.write(`<!doctype html>
<html>
<head>
  <title>${businessName} Counter Flyer — ${offer.couponCode}</title>
  <style>
    body { margin: 0; padding: 24px; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; }
    img { max-width: 100%; max-height: 88vh; border: 1px solid #ddd; }
    p { margin-top: 12px; font-size: 13px; color: #555; }
    @media print { p { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <img src="${dataUrl}" alt="${businessName} counter flyer for ${offer.couponCode}" />
  <p>Printing counter flyer for ${businessName}…</p>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
    win.document.close();
    setExportStatus('Opened counter flyer print view.');
  };

  return (
    <section className="ledger-card p-4 sm:p-5 space-y-4" aria-labelledby="poster-studio-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="poster-studio-heading" className="font-display text-lg font-semibold">
            Ready-to-Post Poster &amp; Counter QR
          </h2>
          <p className="text-xs" style={{ color: 'var(--mm-ink-secondary)' }}>
            {photoDataUrl
              ? 'Real Photo Spotlight layout active — your photo stays in your browser.'
              : 'Editorial Print layout active — looks crisp with or without a photo.'}
          </p>
        </div>

        {/* 2-Button Format Toggle */}
        <div className="inline-flex rounded-lg p-1 border" style={{ backgroundColor: 'var(--mm-panel)', borderColor: 'var(--mm-border)' }}>
          <button
            type="button"
            onClick={() => setFormat('square')}
            aria-pressed={format === 'square'}
            className="px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors"
            style={
              format === 'square'
                ? { backgroundColor: 'var(--mm-accent)', color: '#FFFFFF' }
                : { color: 'var(--mm-ink)' }
            }
          >
            Instagram Post (1:1)
          </button>
          <button
            type="button"
            onClick={() => setFormat('story')}
            aria-pressed={format === 'story'}
            className="px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors"
            style={
              format === 'story'
                ? { backgroundColor: 'var(--mm-accent)', color: '#FFFFFF' }
                : { color: 'var(--mm-ink)' }
            }
          >
            WhatsApp Status (9:16)
          </button>
        </div>
      </div>

      {/* Live Canvas Preview */}
      <div
        className="rounded-xl border p-3 flex items-center justify-center"
        style={{ backgroundColor: 'var(--mm-panel)', borderColor: 'var(--mm-border)' }}
      >
        <canvas
          ref={canvasRef}
          className="rounded-lg shadow-sm max-w-full"
          style={{
            maxHeight: format === 'square' ? '400px' : '460px',
            width: 'auto',
            height: 'auto',
          }}
          aria-label={`Generated ${format === 'square' ? 'Instagram Post' : 'WhatsApp Status'} poster preview for coupon ${offer.couponCode}`}
        />
      </div>

      {/* Curated Color Swatches + Photo Upload */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold" style={{ color: 'var(--mm-ink-secondary)' }}>
            Style:
          </span>
          <div className="flex items-center gap-2" role="group" aria-label="Choose poster palette">
            {PALETTES.map((p) => {
              const active = p.id === palette.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPaletteId(p.id)}
                  title={p.name}
                  aria-label={p.name}
                  aria-pressed={active}
                  className="w-11 h-11 rounded-full border-2 cursor-pointer transition-transform flex items-center justify-center"
                  style={{
                    backgroundColor: p.bg,
                    borderColor: active ? 'var(--mm-accent)' : 'var(--mm-border)',
                    transform: active ? 'scale(1.08)' : 'scale(1)',
                  }}
                >
                  <span
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: p.accent }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUpload}
            className="hidden"
            aria-label="Add your product photo"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{photoDataUrl ? 'Change Photo' : 'Add Your Product Photo'}</span>
          </button>

          {photoDataUrl && (
            <button
              type="button"
              onClick={() => {
                setPhotoDataUrl(null);
                setExportStatus('Removed product photo and restored editorial layout.');
              }}
              className="btn-secondary px-2.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
              style={{ color: 'var(--mm-danger-ink)' }}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Remove Photo</span>
            </button>
          )}
        </div>
      </div>

      <div aria-live="polite" className="sr-only">
        {exportStatus}
      </div>

      {/* Primary Visual Export Actions */}
      <div className="flex flex-wrap gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--mm-border)' }}>
        <button
          type="button"
          onClick={handleDownloadPng}
          className="btn-primary flex-1 min-w-[170px] py-2.5 px-4 text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Download Poster PNG</span>
        </button>

        {canNativeShare && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="btn-secondary py-2.5 px-3.5 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
            <span>Share</span>
          </button>
        )}

        <button
          type="button"
          onClick={handlePrintFlyer}
          className="btn-secondary py-2.5 px-3.5 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
          <span>Print Counter Flyer</span>
        </button>
      </div>
    </section>
  );
}
