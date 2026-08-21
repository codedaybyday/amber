# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with this repository.

## Language

**所有面向用户的回复必须使用简体中文。** 代码、命令、变量名、技术术语保留英文。此规则优先级高于任何其他语言倾向。

---

## Overview

A minimal media browsing application — backend scans a local directory recursively and serves images/videos over HTTP, frontend provides a masonry-style gallery with infinite scroll, folder navigation, and a media viewer modal.

- **Backend**: Node.js + Express + TypeScript, port 4000
- **Frontend**: React 18 + Vite + TypeScript, port 5173 (proxies `/api` `/media` to backend)
- **Package manager**: pnpm 8.12 (workspace monorepo: `server/` + `client/`)
- **No database** — file system is source of truth; in-memory cache with 5-min TTL

## Essential Commands

```bash
pnpm install -w          # Install all workspace dependencies
pnpm run dev             # Start both server + client concurrently
pnpm run dev:server      # Backend only (:4000)
pnpm run dev:client      # Frontend only (:5173)
pnpm lint                # ESLint across both packages
pnpm lint:fix            # Auto-fix lint issues
pnpm format              # Prettier across both packages
pnpm test                # Run all Vitest tests (client/)
pnpm test -- App.test.tsx # Run specific test file
pnpm build               # Production build → client/dist/
pnpm validate            # Environment validation
```

## Configuration

Copy `.env.example` to `server/.env`:

| Variable | Default | Description |
|----------|---------|-------------|
| `MEDIA_ROOT` | (required) | Root directory to scan for media |
| `MEDIA_TRASH` | `server/.trash` | Trash directory for soft-deletes |
| `PORT` | `4000` | Backend port |
| `ACCESS_PASSWORD` | (required) | 访问密码，未配置启动报错 |
| `SESSION_SECRET` | (auto) | JWT 签名密钥，未配置随机生成 |

---

## Patterns & Gotchas

### Adding a new API route

1. Create a route file in `server/src/routes/` exporting a named `Router`
2. Import and `router.use()` it in `server/src/routes/index.ts`
3. Use `validate()` middleware with Zod schemas for query/body validation
4. Wrap handlers with `asyncHandler()` — it forwards errors to `next()`
5. If the route does mutation (rename/delete/favorite), call `clearFileCache()` from scanner

### Path safety

Always use `safeResolveRel(rel)` from `scanner.ts` when accepting user-supplied paths. It normalizes and validates against `MEDIA_ROOT`, throwing if the path escapes. **Do NOT** call `decodeURIComponent` on `req.query` values — Express already decodes them. `req.body` JSON values come as-is.

### Cache invalidation

- **File cache** (`getCachedFiles`): 5-min TTL. After any mutation (rename/delete/flatten), call `clearFileCache()`.
- **Metadata cache** (`getCachedMetadata`): call `clearMetadataCache()` after favorite changes.
- **Playback stats** (`getCachedPlayStats`): modified in-place; `savePlayStats()` persists to `server/.playback.json` (gitignored).

### Frontend data flow

- Gallery fetches from `/api/items` or `/api/favorites` based on active tab
- Items are cached in Gallery state keyed by `dir::mode::sortBy:sortOrder::tab`
- Modal receives items via props; video playback tracking (tick/start) fires from Modal's `timeupdate` handler
- Mutations call POST endpoints → clear server cache → reload gallery

### Mutation endpoints

All mutation POST endpoints require either `path` (relativePath) or `id` in the body. They operate on the file system and clear the scanner cache after success:
- `POST /api/rename` → renames file, returns `newPath`
- `POST /api/dislike` → soft-deletes to `MEDIA_TRASH` (never permanent)
- `POST /api/favorite` → toggles favorite in `.metadata.json`
- `POST /api/flatten-dir` → moves all nested files to current directory

### Pre-commit hooks

Husky enforces on commit:
- `pre-commit`: lint-staged (ESLint + Prettier on staged `.ts/.tsx/.js/.json/.css`)
- `commit-msg`: conventional commit format `type(scope): subject` (types: feat, fix, perf, refactor, style, docs, test, chore)

---

## Key Design Decisions

- **Soft-delete only** — `/api/dislike` moves files to `MEDIA_TRASH`, never permanently deletes
- **Thumbnails on-demand** — first request generates via sharp/ffmpeg and caches in `server/.thumbs/`, keyed by SHA1(path + mtime). Served with 24h `Cache-Control`.
- **In-memory over database** — file list scanned at startup, cached 5 min. `.metadata.json` for favorites, `.playback.json` for watch stats.
- **单密码登录** — 环境变量 `ACCESS_PASSWORD`（required），JWT 签名 session cookie；`/api` 与 `/media` 均需 `requireAuth`
- **Path traversal protection** — `safeResolveRel()` normalizes and validates all user-supplied paths before any filesystem operation.
- **Frontend aggressive caching** — Gallery caches directory listings to avoid redundant API calls during navigation.
- **Playback position in localStorage** — keyed by `video_position_<itemId>`, restored on `loadedmetadata`.
