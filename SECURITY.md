# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |

## Reporting a Vulnerability

If you discover a security vulnerability in **Relay** (such as secret redaction bypasses, XSS in feed rendering, or API authentication issues):

1. **Do not** open a public GitHub issue with exploit details.
2. Report the issue privately via GitHub Security Advisories on `WeScripts/Relay` or contact the maintainers directly.
3. Include steps to reproduce, affected files, and potential impact.

We will acknowledge receipt promptly and work on a fix before public disclosure.

## Built-in Protections

- `server.ts` automatically redacts common secret patterns (`Bearer` tokens, `sk-*`, `AKIA*`, `AIza*`, `npm_*`, `ghp-*`/`gho-*`/`ghu-*`/`ghs-*`/`glpat-*`/`xox*-*`, inline `password`/`secret`/`api_key`/`access_token` values, and URL basic-auth credentials) via `redactSecrets()` before persisting or broadcasting feed posts.
- Optional API authentication can be enabled by setting `RELAY_API_KEY` in `.env`, which enforces timing-safe `Bearer` or `x-relay-key` validation across all `/api/*` endpoints except `/api/health`.
- Responses include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: same-origin` headers.
