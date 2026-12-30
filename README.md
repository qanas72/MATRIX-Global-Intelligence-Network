# MATRIX — Global Intelligence Network

A global intelligence-mission platform prototype built with React, Vite and Supabase.

## Product areas
- **Arena:** staged puzzle and intelligence missions, points and ranks.
- **Vault:** gated content and reward access (foundation implemented; access experience is in progress).
- **Shadow Network:** codename-based squads and collaboration (planned).

## Stack
- React + Vite
- Supabase Auth and PostgreSQL
- Server-side mission answer validation through a restricted PostgreSQL function

## Implemented foundation
- Supabase database schema with row-level security.
- Published mission and stage retrieval.
- Private mission answer hashes; clients cannot read answer keys.
- Secure answer submission RPC with attempt limits, stage-order checks and idempotent XP awards.
- Sequential multi-stage mission progression in the frontend.
- Agent profile dashboard with XP, current rank and progress to the next rank.
- GitHub Actions workflow that runs the Vite production build on pushes and pull requests.

## Local development
1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Run `npm install` and `npm run dev`.

Create a production bundle with `npm run build`.

## Security notes
- Never place a Supabase service-role key in frontend code.
- Mission answer hashes are stored in the private schema; browser clients cannot read them.
- XP and EMPC reward records are server-controlled. EMPC entries remain pending until a separate verified payout process is implemented.
- Pending EMPC ledger entries are not on-chain transfers.
- No token burn mechanism is part of MATRIX.

## Current prototype status
Email/password authentication is currently scaffolded. Telegram login / Telegram Mini App integration, secure admin tooling, wallet verification, expanded Vault and Shadow Network experiences, and production deployment remain to be implemented. The current CI workflow verifies that the frontend builds; it does not mean the website has been deployed.
