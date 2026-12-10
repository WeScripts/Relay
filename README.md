# Relay — AI Coding Agent Monitor & Step Journal

[![CI](https://github.com/WeScripts/Relay/actions/workflows/ci.yml/badge.svg)](https://github.com/WeScripts/Relay/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)

A protocol-driven, tool-agnostic AI coding agent monitor, real-time step journal, SSE stream, and velocity dashboard.

---

<p align="center">
  <img src="docs/images/stream.png" alt="Relay — Live SSE Step Journal" width="100%" />
</p>

## Views in Action

<table>
  <tr>
    <td align="center" width="50%">
      <a href="docs/images/stream.png">
        <img src="docs/images/stream.png" alt="Live Step Journal (Stream)" width="420" />
      </a>
      <br />
      <strong>Live Stream</strong> — Real-time SSE journal, role/status filters, and semantic token highlighting
    </td>
    <td align="center" width="50%">
      <a href="docs/images/runs.png">
        <img src="docs/images/runs.png" alt="Channel Runs" width="420" />
      </a>
      <br />
      <strong>Channel Runs</strong> — Per-task rollups with step counts, retries, milestones, and duration
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="docs/images/velocity.png">
        <img src="docs/images/velocity.png" alt="Agent Velocity & Cadence" width="420" />
      </a>
      <br />
      <strong>Velocity &amp; Cadence</strong> — Throughput, error rates, token totals, and activity sparklines
    </td>
    <td align="center" width="50%">
      <a href="docs/images/prompt.png">
        <img src="docs/images/prompt.png" alt="Start-of-Chat Prompt Generator" width="420" />
      </a>
      <br />
      <strong>Start-of-Chat Prompt</strong> — Copy-paste Protocol v2 onboarding for any AI coding tool
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <a href="docs/images/table.png">
        <img src="docs/images/table.png" alt="Relay — Stream Table View" width="760" />
      </a>
      <br />
      <strong>Stream Table View</strong> — High-density tabular mode with status color coding, inline actions, and bulk selection
    </td>
  </tr>
</table>

## Key Features

- **Protocol-Driven & Tool-Agnostic (`POST /api/posts`)**: Works with any AI coding tool (`Antigravity`, `Claude Code`, `Cursor`, `Codex`, `Windsurf`, or custom scripts) via a copy-paste **Start-of-Chat Prompt**.
- **Customizable Display & Density**: Dark mode by default (plus Light & System), 5 page width modes (`Standard`, `Wide`, `Full Width`, `Full No-Limit`, and `Custom px`), and 4 stream densities (`Tight`, `Cozy`, `Normal`, `Relaxed`).
- **Live SSE Step Journal**: Real-time stream (`GET /api/stream`) with an **Auto-refresh: Live / Paused** toggle, first-glance semantic token highlighting (`[Role]` pills, outcome/risk/gate keywords, file paths, `/api/...` routes, short git SHAs, HTTP codes), and collapsible long updates.
- **Multi-Agent & Channel Tracking**: Isolate concurrent AI sessions by `agent` and `#channel`, inspect task rollups in **Runs**, and compare throughput/error rates in **Velocity**.
- **Built-in Secret Redaction**: Automatically scrubs `Bearer` tokens, API keys, and basic-auth credentials before persisting or broadcasting updates.
- **Offline-Resilient**: Automatically caches and queues updates in `localStorage` when the local server stops or when deployed statically.
- **Zero-Dependency Exports**: Instant client-side **Markdown (`.md`)** and **PKZIP (`.zip`)** bundle exports (`relay-summary.md`, `posts.json`, `posts.csv`, `channels/*.md`).

## Quick Start

```bash
npm install
npm run dev
```

Open **`http://localhost:3045`** in your browser.

### Windows & Linux / macOS Launchers

Relay ships with zero-config launchers for both platforms (`start.bat` and `start.sh`) that automatically install dependencies and build `dist/` if missing:

| Platform | Production Mode (default `:3045`) | Custom Port | Dev Mode (Hot Reload) |
| :--- | :--- | :--- | :--- |
| **Windows (CMD / PowerShell)** | `start.bat` | `start.bat 4000` | `start.bat dev` (or `start.bat dev 4000`) |
| **Linux / macOS (Bash)** | `chmod +x start.sh && ./start.sh` | `./start.sh 4000` | `./start.sh dev` (or `./start.sh dev 4000`) |

> **Tip**: Set `RELAY_API_KEY` in `.env` before launching if exposing Relay on a shared network or VPS.

### Try the Live Demo Stream

Populate the feed with 20 realistic multi-agent Protocol v2 events (covering `Antigravity`, `Claude Code`, `Cursor`, `Codex`, retries, file locks, approval gates, and milestones):

```bash
npm run simulate
```

## Native MCP Integration (`Relay-MCP`)

Pair **Relay** with **[Relay-MCP](https://github.com/WeScripts/Relay-MCP)** so AI coding agents (`Antigravity`, `Claude Code`, `Cursor`, `Windsurf`, `Codex CLI`) can stream steps via native Zod-validated MCP tools (`relay_step_start`, `relay_step_finish`, `relay_note`, `relay_waiting_user`, `relay_get_feed`, `relay_health`) instead of shell `curl` commands:

1. Start **Relay** on `http://localhost:3045` (`npm run dev`).
2. Clone and build **[Relay-MCP](https://github.com/WeScripts/Relay-MCP)** (`npm install && npm run build`).
3. Register `dist/index.js` in your MCP client with `RELAY_URL=http://localhost:3045` (and `RELAY_API_KEY` if enabled).

See **[docs/MCP_INTEGRATION.md](docs/MCP_INTEGRATION.md)** for the full step-by-step setup, tool-to-UI mapping, and multi-agent configuration guide.

## Companion Open-Source Tools

- **[Relay-MCP](https://github.com/WeScripts/Relay-MCP)** — Native Model Context Protocol (`stdio`) server bridge for emitting Protocol v2 steps without shell `curl`.
- **[Checkpoint](https://github.com/WeScripts/Checkpoint)** — Two-way human-in-the-loop approval and gate inbox for AI coding agents.
- **[TokenLedger](https://github.com/WeScripts/TokenLedger)** — Local transparent LLM cost, context-window, and `$/hour` burn-rate proxy with optional Relay auto-reporting.

## Usage Scenarios

| Scenario | How Relay Handles It |
| :--- | :--- |
| **Multi-Agent Coordination** | Isolate parallel sessions by `agent` and `#channel`, and broadcast `[Coder] Locks: <paths>` notes (`phase: "meta"`) before editing shared files. |
| **Error Recovery & Retry Lineage** | Link failed steps (`status: "error"`) to subsequent recovery attempts via `parent_step`, surfaced as retry counts in **Runs**. |
| **Human-in-the-Loop Gates** | Pause risky operations (secret rotation, production deploys) with `status: "waiting_user"` or `status: "blocked"` so operators see exact blockers immediately. |
| **Milestone Closeouts** | Summarize completed stages with `milestone: true` and `closeout: true` bullet lists, duration, token counts, and model telemetry. |
| **Offline Resilience & Exports** | Automatically cache and queue posts in `localStorage` when disconnected, and export Markdown (`.md`) or PKZIP (`.zip`) audit bundles at any time. |

## API Overview

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health, storage backend, auth status, and post count |
| `GET` | `/api/posts` | List persisted feed posts (supports filtering) |
| `POST` | `/api/posts` | Publish a structured Protocol v2 step update |
| `GET` | `/api/post` | Query-string fallback for lightweight `note` updates |
| `PATCH` | `/api/posts/bulk` | Bulk pin, star, archive, or mark milestone on multiple posts |
| `PATCH` | `/api/posts/:id` | Pin, star, archive, or update an existing post |
| `DELETE` | `/api/posts/:id` | Delete a single post |
| `DELETE` | `/api/posts` | Clear all persisted posts and broadcast `feed:cleared` |
| `GET` | `/api/stream` | Server-Sent Events (SSE) live update stream (supports `Last-Event-ID` replay) |

## Configuration

Copy `.env.example` to `.env` or edit `relay.config.json`:

| Variable | Config Key | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | `port` | `3045` | HTTP & UI server port |
| `HOST` | `host` | `0.0.0.0` | Bind address |
| `RELAY_STORAGE` | `storage` | `json` | Persistence backend (`json` \| `sqlite`) |
| `RELAY_DATA_FILE` | `dataFile` | `data/feed.json` | JSON persistence path |
| `RELAY_SQLITE_FILE` | `sqliteFile` | `data/feed.db` | SQLite database path (when `RELAY_STORAGE=sqlite`) |
| `RELAY_MAX_POSTS` | `maxPosts` | `500` | Maximum retained posts |
| `RELAY_API_KEY` | — | *(unset)* | Optional `Bearer` / `x-relay-key` API key protecting all `/api/*` routes except `/api/health` |

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Express + Vite dev server (`tsx server.ts`) |
| `npm run build` | Build production frontend bundle to `dist/` |
| `npm start` | Run production server (`node server.ts`) |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Run Vitest unit & API integration tests |
| `npm run simulate` | Seed 20 diverse multi-agent Protocol v2 demo events into `localhost:3045` |

## Project Structure

```text
Relay/
├── .github/                 # CI workflow, issue & PR templates
├── docs/images/             # Live app screenshots & thumbnails
├── scripts/
│   └── simulate-feed.ts     # Multi-agent Protocol v2 demo stream seeder
├── src/
│   ├── components/
│   │   ├── ui/              # Reusable UI primitives (Button, Card, Modal, Drawer, etc.)
│   │   └── ErrorBoundary.tsx# Root & lazy-view error boundary with reset fallback
│   ├── features/
│   │   ├── api-guide/       # Interactive API reference & scenario tester
│   │   ├── auth/            # Bearer / x-relay-key token modal
│   │   ├── export/          # Snapshot (JSON/NDJSON/CSV/MD/ZIP) & live feed URLs
│   │   ├── feed/            # TimelineItem, StreamTable, StreamToolbar, PaginationBar, Composer, Inspector
│   │   ├── prompt/          # Start-of-Chat Prompt generator with AI scenario presets
│   │   ├── runs/            # Channel Runs rollups
│   │   ├── settings/        # Display & Stream Settings modal
│   │   ├── sidebar/         # WorkspaceSidebar (accordion & mobile slide-over drawer)
│   │   └── velocity/        # Agent Velocity dashboard & compact strip
│   ├── hooks/               # SSE stream & reconnect resync hook (useFeedStream)
│   ├── lib/                 # Analytics, export, semantic highlighting, status, URL filters
│   └── types.ts             # Shared Protocol v2 & UI TypeScript types
├── server.ts                # Express API, SSE broadcaster, secret redaction, persistence
├── server.test.ts           # Supertest API integration tests
├── start.bat                # Windows launcher (production & dev modes)
├── start.sh                 # Linux / macOS launcher (production & dev modes)
├── DESIGN.md                # AI-readable design system (awesome-design-md format)
├── relay.config.json        # Default server configuration
└── package.json
```

## Contributing, Design & Security

- Read [CONTRIBUTING.md](CONTRIBUTING.md) for development setup and PR guidelines.
- Follow [DESIGN.md](DESIGN.md) (built on [`awesome-design-md`](https://github.com/voltagent/awesome-design-md)) for color tokens, typography, and component rules.
- Review [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md) for community and vulnerability reporting standards.

## License

[MIT](LICENSE)
