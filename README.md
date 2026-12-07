# MarketMate AI — Profit-Aware Marketing Studio & Coupon Ledger

> **Event:** PromptWars × Arise & Shine – Google AI Builders  
> **Target Users:** Neighborhood cafes, bakeries, restaurants, salons, local retail shops, and home-based sellers.

MarketMate AI connects a merchant's **unit margins**, **local customer cohorts**, **profit-audited offers**, **regional-language WhatsApp/Instagram/Storefront copy**, **trackable coupon codes**, **counter redemption ledger**, and **v1 → v2 AI campaign optimization** in one continuous workflow—without fabricating social reach or encouraging margin-destroying discounts.

---

## Core Workflow & 7 Mandatory Requirements Mapping

| # | Challenge Requirement | Implementation in MarketMate AI |
| :---: | :--- | :--- |
| **1** | **Business profile creation** | **Stage 01 (`Shop & Margins`)**: Shop identity, neighborhood, slow hours, currency (`INR`, `USD`, `EUR`, `GBP`), promo language (`English`, `Hindi`, `Hinglish`, `Tamil`, `Spanish`), brand voice, and product catalog with live gross margin `%` and unit profit math. |
| **2** | **AI-generated social captions & promo content** | **Stage 03 (`Launch Studio`)**: Calls `POST /api/ai/content` to generate WhatsApp Broadcast copy (with live `https://wa.me/?text=...` link), Instagram caption + Reel hook + hashtags, and Storefront/Google Business copy embedding the campaign coupon code. |
| **3** | **Campaign suggestions based on products & audiences** | **Stage 02 (`Strategy & Offers`)**: Calls `POST /api/ai/strategy` to produce 3 actionable campaigns explicitly linked to the shop's catalog items and slow hours. |
| **4** | **Potential customer group identification** | **Stage 02 (`Strategy & Offers`)**: Identifies 3–4 local customer cohorts with buying triggers, preferred channel (`WhatsApp`, `Instagram`, `Walk-In`), and peak hours. |
| **5** | **Promotional offers & discount recommendations** | **Stage 02 (`Profit-Guard Simulator`)**: Audits `%`, `flat`, and `bundle` offers against real unit costs (`shared/profitEngine.ts`), computing post-discount margin `%`, breakeven orders, and `Healthy / Thin / Unprofitable` alerts. |
| **6** | **Basic marketing performance analytics** | **Stage 04 (`Ledger & Improve`)**: 2-tap Counter Redemption Logger + Profit & Attribution Ledger computing real redemptions, gross revenue, discount cost, net profit contribution, average basket, channel split, and ROI, rendered with an accessible custom SVG chart. |
| **7** | **Improvements based on campaign results** | **Stage 04 (`AI Optimizer & v2 Loop`)**: Calls `POST /api/ai/optimize` on actual recorded redemptions to diagnose bottlenecks, rank improvements, and spawn a pre-filled **v2** campaign in 1 click. |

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

- **Frontend (`client/`):** React 18, TypeScript, Vite, Tailwind CSS (`Warm Merchant Ledger` theme), `lucide-react`, custom accessible SVG chart.
- **Backend (`server/`):** Node.js, Express, TypeScript, `helmet`, `cors`, `express-rate-limit`, `zod`, `@google/genai`.
- **Shared Core (`shared/`):** `types.ts`, `schemas.ts`, `profitEngine.ts` shared across client, server, and tests.
- **Persistence:**
  - **`DEMO DATA` (Default Local Mode):** Atomic file persistence in `server/data/local-store.json` (gitignored, auto-seeded with *Filter & Crumb Bakehouse, Bengaluru*)—survives browser reloads and server restarts with zero cloud setup.
  - **`LIVE DATA` (Optional Firebase Mode):** Activated automatically when `VITE_FIREBASE_*` keys are configured and the merchant signs in via Google Auth (`firestore.rules` enforces strict owner isolation).

---

## Local Setup & Execution

### 1. Environment Configuration
> **Important:** Verify an active supported model ID for your API key/region in **Google AI Studio** before setting `GEMINI_MODEL`. No model ID is hardcoded in the codebase.

```bash
cp .env.example .env
# Edit .env and set:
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
