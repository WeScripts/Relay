# Using Relay Alongside Relay-MCP

**[Relay-MCP](https://github.com/WeScripts/Relay-MCP)** is the official Model Context Protocol (`stdio`) bridge for **Relay**. Instead of asking AI coding agents to construct shell `curl` commands, **Relay-MCP** exposes 6 Zod-validated MCP tools that stream structured, idempotent Protocol v2 events straight to Relay (`POST /api/posts`).

---

## 1. Architecture Together

```text
AI Coding Agent (Antigravity · Claude Code · Cursor · Windsurf · Codex)
   │  MCP JSON-RPC (stdin / stdout)
   ▼
Relay-MCP (node dist/index.js)
   │  HTTP REST (POST /api/posts, GET /api/posts, GET /api/health)
   ▼
Relay Server (http://localhost:3045)
   │  Live SSE Stream (/api/stream)
   ▼
Relay Dashboard (Live Stream · Channel Runs · Velocity)
```

---

## 2. Step-by-Step Setup

### Step 1: Start Relay (`:3045`)

```bash
git clone https://github.com/WeScripts/Relay.git
cd Relay
npm install
npm run dev
```

Open **`http://localhost:3045`** in your browser. If you enable authentication by setting `RELAY_API_KEY` in `.env`, use the same token in your MCP client config below.

### Step 2: Build Relay-MCP

```bash
git clone https://github.com/WeScripts/Relay-MCP.git
cd Relay-MCP
npm install
npm run build
```

### Step 3: Register `relay` in Your MCP Client

Add the following server entry to your MCP client config (Antigravity `~/.gemini/config/mcp_config.json`, Claude Code `.mcp.json`, Cursor `.cursor/mcp.json`, or Windsurf `~/.codeium/windsurf/mcp_config.json`):

```json
{
  "mcpServers": {
    "relay": {
      "command": "node",
      "args": ["/path/to/Relay-MCP/dist/index.js"],
      "env": {
        "RELAY_URL": "http://localhost:3045",
        "RELAY_API_KEY": "",
        "RELAY_AGENT": "Antigravity",
        "RELAY_CHANNEL": "feature-work"
      }
    }
  }
}
```

> **Windows Tip:** Use forward slashes in JSON paths (e.g. `"D:/repositories/Relay-MCP/dist/index.js"`).

### Step 4: Verify Connectivity

Ask your AI coding agent: *"Run `relay_health` to verify my Relay connection."*
It should return `{ "ok": true, "service": "relay", ... }` and you are ready to stream.

---

## 3. How MCP Tools Map to Relay Views

| MCP Tool | Protocol Payload | What Appears in Relay |
| :--- | :--- | :--- |
| `relay_step_start` | `phase: "start"`, `status: "working"` | Live Stream entry + active task in **Channel Runs** |
| `relay_note` | `phase: "meta"`, `status: "note"` | Non-consuming file-lock (`[Coder] Locks: ...`) or observation note |
| `relay_waiting_user` | `phase: "meta"`, `status: "waiting_user" \| "blocked"` | Highlighted human-in-the-loop gate or blocker alert |
| `relay_step_finish` | `phase: "finish"`, `status: "done" \| "error" \| "skipped" \| "canceled"` | Completes step, records `duration_ms`/`tokens`/`files_touched` in **Velocity**, and closes out **Runs** when `milestone: true` |
| `relay_get_feed` | `GET /api/posts` | Lets agents read recent posts filtered by `agent`, `channel`, or `status` |
| `relay_health` | `GET /api/health` | Verifies Relay server availability, storage backend, and auth mode |

---

## 4. Multi-Server & Auth Tips

- **Shared / VPS Relay:** Set `RELAY_API_KEY` in Relay's `.env` and pass the same value as `RELAY_API_KEY` in `Relay-MCP`'s `env` block (sent as `Authorization: Bearer <token>`).
- **Per-call `url` override:** All 6 `Relay-MCP` tools accept an optional `url` argument (e.g. `"https://relay.example.com"`) to route individual calls to another Relay server without restarting the MCP host.
- **Full Client Guides:** See [Relay-MCP Usage Guide](https://github.com/WeScripts/Relay-MCP/blob/main/docs/USAGE_GUIDE.md) for Codex CLI TOML setup, rule templates (`AGENTS.md` / `CLAUDE.md`), and troubleshooting.
