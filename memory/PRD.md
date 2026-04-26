# MakerHub 3D - PRD

## Overview
Mobile-first Expo app (Spanish) to manage a 3D-printing business: jobs, filament inventory, custom-formula pricing, and WhatsApp receipt sharing. Dark "Performance Pro" UI with neon-cyan/magenta accents.

## Stack
- Frontend: Expo SDK 54, expo-router (file-based routing), TypeScript, React Native
- Backend: FastAPI + Motor (async MongoDB) on `/api`
- Auth: Emergent-managed Google OAuth (Bearer session token)
- Storage: MongoDB

## Features (v1)
1. **Auth** — Google OAuth via Emergent. Manual token entry available for dev/testing.
2. **Dashboard (`/(tabs)`)** — Total revenue, pending revenue, job counts (pending/in_progress/completed), filament remaining, recent jobs, low-stock filaments.
3. **Jobs (`/(tabs)/jobs`)** — List with status filters; FAB → `/job/new`; tap → `/job/[id]` (edit, delete, change status, generate receipt). Auto-deducts filament grams on completion.
4. **Inventory (`/(tabs)/inventory`)** — 2-col grid of filament spools with material/color/progress bar.
5. **Calculator (`/(tabs)/calculator`)** — Inputs (grams, hours, failure %, extra) → live total preview using stored hourly_rate, energy_cost, profit_margin, plus filament cost_per_kg. Saves as a job and goes to receipt.
6. **Settings (`/(tabs)/settings`)** — Business profile, currency, formula values, accent color presets, WhatsApp number, receipt footer, logout.
7. **Receipt (`/receipt/[id]`)** — Backend-formatted WhatsApp text. Buttons: WhatsApp send (`https://wa.me/...`), copy, native share.

## Pricing Formula
```
total = ((grams/1000)*cost_per_kg + hours*hourly_rate + hours*energy_cost + extra) 
        * (1 + failure_rate/100) 
        * (1 + profit_margin/100)
```
`custom_price` if set overrides calculation.

## API Endpoints (all under /api, Bearer auth except session exchange)
- POST `/auth/google/session`, GET `/auth/me`, POST `/auth/logout`
- GET/POST `/jobs`, GET/PUT/DELETE `/jobs/{id}`, GET `/jobs/{id}/receipt`
- GET/POST `/filaments`, PUT/DELETE `/filaments/{id}`
- GET/PUT `/settings`
- GET `/dashboard/summary`

## Smart Business Enhancement
WhatsApp-ready receipts plus auto-generated low-filament alerts on the dashboard help the maker stay always-stocked and convert quotes into payments without leaving the app.
