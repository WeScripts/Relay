# Changelog

All notable changes to **Relay** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-10

### Added
- Protocol v2-compatible Express + SSE backend (`server.ts`) with idempotency deduplication, `Last-Event-ID` SSE replay, expanded secret redaction, timing-safe `Bearer` / `x-relay-key` auth, security headers, CLI `--port` support, and JSON or optional atomic SQLite persistence.
- Real-time React 19 + Tailwind CSS v4 step journal (`Stream` Cards & `StreamTable` views), task run rollups (`Runs`), agent throughput analytics (`Velocity`), `Start-of-Chat Prompt` (with AI scenario presets), and interactive `API Guide`.
- Display & Stream Settings (`Dark` default / `Light` / `System`, 5 page width modes including `Full No-Limit` and `Custom px`, 4 stream densities `Tight`..`Relaxed`, 4 font sizes `XS`..`LG`, and optional status-colored card/row accents).
- Modular `WorkspaceSidebar` (accordion sections + mobile slide-over drawer), `StreamToolbar` (shareable URL filter sync + `Copy Link`), Quick Views (`Milestones`, `Pinned`, `Starred`), top & bottom double pagination, and expanded bulk actions (`Select All`, `Invert`, `Export Selected`).
- Live browser tab title status badge, attention banner for `waiting_user`/`blocked` gates, `ErrorBoundary` fallbacks, and scroll-to-top button.
- Multi-format exports (`JSON`, `NDJSON`, `CSV`, `Markdown`, zero-dependency `ZIP` bundle) plus copyable live REST/SSE/curl feed endpoints.
- Cross-platform launchers (`start.bat` for Windows, `start.sh` for Linux/macOS) and `npm run simulate` demo seeder (20 events across 6 agents & 6 channels).
- Offline-resilient `localStorage` caching, queue fallback, and automatic SSE reconnect resync.
- Vitest + Supertest + Testing Library test suite (10 test files, 21 tests).
