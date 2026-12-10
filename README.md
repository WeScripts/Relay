# Relay — AI Coding Agent Monitor & Step Journal

A protocol-driven, tool-agnostic AI coding agent monitor, real-time step journal, SSE stream, and velocity dashboard.

## Features

- **Protocol-Driven & Tool-Agnostic (`POST /api/posts`)**: Works with any AI coding tool (`Antigravity`, `Claude Code`, `Cursor`, `Codex`, `Windsurf`, custom scripts) via a copy-paste **Start-of-Chat Prompt**.
- **Live SSE Step Journal**: Real-time stream (`GET /api/stream`) with an **Auto-refresh: Live / Paused** toggle, semantic token highlighting (`[Role]`, file paths, `/api/...` routes, HTTP codes, status keywords), and collapsible long updates.
- **Multi-Agent & Channel Tracking**: Isolate concurrent AI sessions by `agent` and `#channel`, inspect task rollups in **Runs**, and compare throughput/error rates in **Velocity**.
- **Offline-Resilient**: Automatically caches and queues updates in `localStorage` if the local server stops or when deployed statically.
- **Zero-Dependency Exports**: Instant client-side **Markdown (`.md`)** and **PKZIP (`.zip`)** bundle exports (`relay-summary.md`, `posts.json`, `posts.csv`, `channels/*.md`).

## Quick Start

```bash
npm install
npm run dev
```

Open **`http://localhost:3045`** in your browser.

## Verification

```bash
npm run lint
npm test
npm run build
```

## Configuration

Copy `.env.example` to `.env` (or edit `relay.config.json`) to customize `PORT` (`3045`), `HOST` (`0.0.0.0`), `RELAY_DATA_FILE` (`data/feed.json`), `RELAY_MAX_POSTS` (`500`), and optional `RELAY_API_KEY`.

## License

[MIT](LICENSE)

