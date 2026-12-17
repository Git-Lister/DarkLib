# TRANCHE 11 — Production Serverless Reporting, Dashboard Auth & Mobile Hardening

> **STATUS: PLACEHOLDER** — scope subject to refinement after preceding tranches land.

## Goal
Move reporting, dashboard, and mobile behavior from local mock to production-ready.

## Deliverables
- Replace the local mock event receiver with production serverless reporting
  (Turso or Neon; avoid Supabase unless keep-alive addressed), shared token auth,
  staff dashboard polling (10s), no Google login/admin rights required.
- Final mobile touch QA, responsive overlays, and deployment/build checks.

## Out of Scope
- No new art or puzzle content.

## Dependencies
- Tranche 5 (mock event receiver, `RemoteReporter`, staff dashboard).
- Tranche 7 (expanded events/content).
- Tranche 6E (mobile performance budgets and touch/mouse parity).
