# MarketMate AI — Profit-Aware Marketing Studio & Coupon Ledger

> **Event:** PromptWars × Arise & Shine – Google AI Builders  
> **Target Users:** Neighborhood cafes, bakeries, restaurants, salons, local retail shops, and home-based sellers.

MarketMate AI connects a merchant's **unit margins**, **local customer cohorts**, **profit-audited offers**, **regional-language WhatsApp/Instagram/Storefront copy**, **trackable coupon codes**, **counter redemption ledger**, and **v1 → v2 AI campaign optimization** in one continuous workflow—without fabricating social reach or encouraging margin-destroying discounts.

---

## Core Workflow & 7 Mandatory Requirements Mapping

| # | Challenge Requirement | Implementation in MarketMate AI |
| :---: | :--- | :--- |
| **1** | **Business profile creation** | **Step 01 (`Your Shop`)**: Shop identity, area, currency (`INR`, `USD`, `EUR`, `GBP`), message language (`English`, `Hindi`, `Hinglish`, `Tamil`, `Spanish`), optional preferences, and item list showing **Selling Price**, **Your Cost**, and **Profit per Sale**. |
| **2** | **AI-generated social captions & promo content** | **Step 03 (`Poster & Copy`)**: Calls `POST /api/ai/content` to generate localized WhatsApp, Instagram, and Storefront copy plus concise poster text, a last-day reminder, and a 15-sec reel guide—alongside a **100% free HTML5 Canvas Poster & QR Studio** exporting crisp `1080×1080` and `1080×1920` PNGs and printable counter flyers. |
| **3** | **Campaign suggestions based on products & audiences** | **Step 02 (`Offers & Buyers`)**: Calls `POST /api/ai/strategy` to suggest 3 ready-to-run offer ideas tied directly to the shop's items and slow hours. |
| **4** | **Potential customer group identification** | **Step 02 (`Offers & Buyers`)**: Shows **Who Will Buy From You** cards with buying reasons, peak hours, and best channel (`WhatsApp`, `Instagram`, `Walk-In`). |
| **5** | **Promotional offers & discount recommendations** | **Step 02 (`Safe to Discount?`)**: Audits `%`, `flat`, and `combo` offers against real item costs (`shared/profitEngine.ts`), showing **Profit per Sale**, **Orders Needed to Profit**, and **Safe Profit / Tight Profit / Losing Money!** alerts. |
| **6** | **Basic marketing performance analytics** | **Step 04 (`Sales & Improve`)**: 2-tap **Record a Coupon Sale** logger computing **Coupons Used**, **Money Made**, **Discounts Given**, **Actual Profit**, **Average Bill**, and channel split with an accessible custom SVG chart. |
| **7** | **Improvements based on campaign results** | **Step 04 (`How to Improve Your Next Offer`)**: Calls `POST /api/ai/optimize` on real logged sales to diagnose what worked, what held back profit, and launch an improved **v2** promotion in 1 click. |

---

## Business Model & Differentiation

### Target Customers
- **Local Food & Beverage:** Neighborhood cafes, bakeries, tiffin kitchens, and family restaurants.
- **Independent Retail & Services:** Boutiques, salons, florists, pharmacies, and local studios.
- **Home-Based Micro-Sellers:** WhatsApp & Instagram-first solo makers.

### Freemium SaaS Pricing
| Tier | Price (India / Global) | Included Capabilities |
| :--- | :--- | :--- |
| **Starter (Free)** | ₹0 / $0 forever | 1 shop profile (up to 5 products), 3 AI packs/month, coupon logger, basic profit ledger. |
| **Growth (Core SMB)** | ₹499/mo / $12/mo | Unlimited AI strategy & multilingual packs, unlimited coupon tracking, AI v2 optimizer. |
| **Multi-Outlet Pro** | ₹1,499/mo / $35/mo | Up to 5 outlets, staff counter-logger access, cross-outlet cohort comparisons. |

### Competitor Comparison
| Capability | **MarketMate AI** | Generic AI Chatbots | Design Apps (Canva) | Enterprise Suites (HubSpot) |
| :--- | :--- | :--- | :--- | :--- |
| **Profit-Safe Offer Math** | Built-in unit margin & breakeven engine | None | None | None |
| **WhatsApp & Regional Copy** | Native 1-click `wa.me` + 5 languages | Manual prompting | Static templates | Email-first |
| **Honest Walk-In Attribution** | Trackable coupon redemption ledger | None | None | Complex POS/CRM required |
| **Closed-Loop v2 Tuning** | Reads real ledger outcomes into v2 | Stateless | None | Paid enterprise add-ons |

### Scalability
- Stateless Express API container + per-tenant Cloud Firestore paths (`/users/{uid}/businesses/{businessId}/...`).
- Consolidating AI generation into 3 structured endpoints (`/strategy`, `/content`, `/optimize`) with 10-minute TTL caching keeps inference costs minimal per merchant.

---

## Tech Stack & Data Provenance

- **Frontend (`client/`):** React 18, TypeScript, Vite, Tailwind CSS (`Warm Merchant Ledger` theme), `lucide-react`, HTML5 Canvas Poster Studio + `qrcode` (client-side scannable WhatsApp QR), custom accessible SVG chart.
- **Backend (`server/`):** Node.js, Express, TypeScript, `helmet`, `cors`, `express-rate-limit`, `zod`, `@google/genai`.
- **Shared Core (`shared/`):** `types.ts`, `schemas.ts`, `profitEngine.ts` shared across client, server, and tests.
- **Persistence & Account Isolation:**
  - **`MY SHOP` (Business Account Mode):** Email/password registration and login using `crypto.scrypt` + per-user random salt, `crypto.timingSafeEqual`, and HMAC-SHA256 `HttpOnly` `SameSite=Lax` session cookies (`SESSION_SECRET`). Each shop's profile, products, campaigns, and redemptions are isolated under `workspacesByUserId[userId]` in `server/data/local-store.json`.
  - **`DEMO DATA` (1-Click Trial Mode):** Strictly isolated `demoWorkspace` pre-seeded with *Filter & Crumb Bakehouse, Bengaluru*—accessible immediately from the Sign In screen via **"Try Demo Shop"** with zero registration required.
  - **`LIVE DATA` (Optional Firebase Mode):** Activated automatically when `VITE_FIREBASE_*` keys are configured and the merchant signs in via Google Auth (`firestore.rules` enforces strict owner isolation).

---

## Local Setup & Execution

### 1. Environment Configuration
> **Important:** Verify an active supported model ID for your API key/region in **Google AI Studio** before setting `GEMINI_MODEL`. No model ID is hardcoded in the codebase.

```bash
cp .env.example .env
# Edit .env and set:
#   SESSION_SECRET=your_random_32_plus_char_secret   # Keeps logins valid across restarts
#   GEMINI_API_KEY=your_google_ai_studio_key
#   GEMINI_MODEL=your_verified_model_id_from_ai_studio
```

If `GEMINI_API_KEY` or `GEMINI_MODEL` is left unset (or during upstream rate limits), the server transparently runs its deterministic rule-based engine and tags responses with `aiSource: "fallback"`.

### 2. Install & Run Locally
```bash
npm install
npm run dev
```
- Frontend (Vite): `http://localhost:5173` (proxies `/api/*` to `:8080`)
- Backend (Express): `http://localhost:8080`

### 3. Automated Tests & Unified Production Build
```bash
npm run typecheck
npm run test
npm run build
npm start   # Serves both compiled SPA and /api/* at http://localhost:8080
```

---

## Optional Deferred Google Cloud Deployment

Once local verification is complete and GCP billing/permissions are available, deploy to **Google Cloud Run** and **Firebase Firestore**:

```bash
# Deploy owner-isolated Firestore rules (if using Live Mode)
firebase deploy --only firestore:rules

# Deploy stateless Node/Express + React SPA container to Cloud Run
gcloud run deploy marketmate-ai \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,GEMINI_MODEL=<verified_model_id_from_ai_studio>" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest"
```
