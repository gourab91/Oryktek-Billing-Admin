# GEMINI.md — Oryktek-Billing-Admin

Separate React 19 + Vite + Tailwind CSS v4 Admin Portal for `Oryktek-Billing-API`.

## Rules
1. **Never connect directly to PostgreSQL.** All reads/writes go through `src/lib/apiClient.ts` → `/admin/v1/*`.
2. **Never store DB, payment, or API signing secrets** in `.env` or `VITE_*` variables.
3. Match the light slate + royal blue (`#1D4ED8`) design system used across Oryktek web apps.
4. Keep `src/contracts/index.ts` aligned with `Oryktek-Billing-API/src/contracts/index.ts` until Phase 3 extraction to `@oryktek/billing-contracts`.
5. Run `npm run lint` and `npm run build` after changes.
