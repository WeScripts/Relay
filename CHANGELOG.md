# Changelog

All notable changes to **Relay** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-10

### Added
- Protocol v2-compatible Express + SSE backend (`server.ts`) with idempotency deduplication, secret redaction, and JSON persistence.
- Real-time React 19 + Tailwind CSS v4 step journal (`Stream`), task run rollups (`Runs`), agent throughput analytics (`Velocity`), `Start-of-Chat Prompt`, and `API Guide`.
- Client-side Markdown (`.md`) and zero-dependency PKZIP (`.zip`) bundle exports.
- Offline-resilient `localStorage` caching and queue fallback.
- Vitest + Supertest + Testing Library test suite (`server.test.ts`, `src/lib/analytics.test.ts`, `src/App.test.tsx`).
