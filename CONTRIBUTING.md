# Contributing to Relay

Thank you for your interest in contributing to **Relay**!

## Development Setup

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/WeScripts/Relay.git
   cd Relay
   ```
2. Install dependencies (Node.js 20+ recommended):
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` if you want to customize local settings:
   ```bash
   cp .env.example .env
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
   Relay serves both the API and the Vite-powered UI at `http://localhost:3045`.

## Verification Before Opening a PR

Run all checks locally before submitting changes:

```bash
npm run lint   # TypeScript type-checking (tsc --noEmit)
npm test       # Vitest unit & API integration tests
npm run build  # Production Vite build
```

## Coding & Commit Conventions

- Follow the formatting rules in `.editorconfig` (2-space indentation, LF line endings, UTF-8).
- Keep TypeScript types strict (`noEmit` clean) and add unit tests for new server routes or analytics helpers.
- Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages (e.g., `feat(feed): ...`, `fix(server): ...`, `docs(readme): ...`).
- Never commit `.env` files, API tokens, or local `data/` state.
