# BinLens — Multi-City Civic Waste Sorter & Surplus Rescue Router

Built for **Arbiter Hacks V1 — Theme Track: "Rethinking Waste"**.

Live Web App: https://oppo2357.github.io/binlens-waste-router/

## What Problem It Solves
1. **Curbside Recycling Contamination:** Identical household items follow opposite municipal rules depending on city infrastructure (e.g., greasy pizza boxes go to **Green Compost** in San Francisco, **Burnable** in Tokyo, and **Restmüll** in Berlin; PET bottles require 3-part separation in Tokyo, cap-on in San Francisco, and uncrushed Pfand return in Berlin). Guessing wrong ruins entire recycling bales or triggers lithium-ion truck fires.
2. **Commercial Food Surplus Waste:** Bakeries, kitchens, and events discard edible surplus because matching expiring lots to nearby food hubs with available **cold-chain capacity** is manual and slow.

## Key Features
- **4-City Municipal Rulebook & Cross-City Comparison:** Instant bilingual search (English & Japanese aliases) across **Tokyo (Shibuya)**, **San Francisco**, **Berlin**, and **London**, showing exact prep checklists, contamination explanations, and side-by-side city differences.
- **Urgency-First Constrained Surplus Rescue Router (`src/engine/rescueRouter.ts`):** Deterministically matches expiring commercial food lots to local community fridges and shelters while enforcing cold-chain and distance constraints—routing ambient lots to dry shelters first so scarce refrigerated capacity is preserved for perishable lots.
- **CSV Dispatch Export & Local CO₂e Diversion Tracker:** Zero-backend, offline-ready TypeScript bundle with 8/8 automated Vitest unit tests.

## Quick Start
```bash
npm install
npm test
npm run dev
npm run build
```

## License
MIT
