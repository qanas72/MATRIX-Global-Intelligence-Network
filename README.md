# MATRIX — Global Intelligence Network

A global intelligence-mission platform prototype built with React, Vite and Supabase.

## Product areas
- **Arena:** staged puzzle and intelligence missions, points and ranks.
- **Vault:** gated content and reward access.
- **Shadow Network:** codename-based squads and collaboration (planned).

## Stack
- React + Vite
- Supabase Auth and PostgreSQL
- Server-side mission answer validation through a restricted PostgreSQL function

## Local development
1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Run `npm install` and `npm run dev`.

Create a production bundle with `npm run build`.

## Security notes
- Never place a Supabase service-role key in frontend code.
- Mission answer hashes are stored in the private schema; browser clients cannot read them.
- XP and EMPC reward records are server-controlled. EMPC entries remain pending until a separate verified payout process is implemented.
- No token burn mechanism is part of MATRIX.

## Current prototype status
Email/password authentication and the first sample mission are scaffolded. Telegram login, multi-stage progression UI, rank aggregation, admin tooling, wallet verification and production deployment remain future work. Pending EMPC ledger entries are not on-chain transfers.
