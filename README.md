# Oryktek-Billing-Admin

Separate Admin Portal web app for managing **Oryktek** apps, plans, categories, coupons, customers, grandfathered/lifetime overrides, referral rules, and audit logs.

**No database credentials live here.** This app communicates exclusively with `Oryktek-Billing-API` over `/admin/v1/*`.

## Quick Start

```bash
npm install
cp .env.example .env      # Set VITE_BILLING_ADMIN_API_URL=http://localhost:4000
npm run dev               # Opens on http://localhost:5174
```

## Scripts
- `npm run dev` — Start Vite dev server on port 5174
- `npm run build` — Build production static bundle into `dist/`
- `npm run lint` — TypeScript check (`tsc --noEmit`)

## Shared Contracts
`src/contracts/index.ts` is kept in sync with `Oryktek-Billing-API/src/contracts/index.ts` during Phase 1–2. In Phase 3, replace both copies with the private `@oryktek/billing-contracts` GitHub Package.
