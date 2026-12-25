# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with this repository.

## Language

**所有面向用户的回复必须使用简体中文。** 代码、命令、变量名、技术术语保留英文。此规则优先级高于任何其他语言倾向。

---

## 规范入口

通用规范见 [.claude/rules/general.md](.claude/rules/general.md)（语言与文档、编码格式化、Git 与提交、质量门禁、评审协作，始终生效）；领域细则见 `.claude/rules/` 下其它文件。

---

## Overview

A minimal local media browser. The backend recursively scans `MEDIA_ROOT`, serves original files and on-demand thumbnails; the frontend renders a masonry gallery with infinite scroll, folder navigation, and a fullscreen viewer.

- **Backend**: NestJS 11 + TypeScript (strict) + Prisma 7, port 4000 — `server-v2/` (the only backend; the old Express `server/` is archived under git tag `archive/express-server`)
- **Frontend**: React 18 + Vite + TypeScript, port 5173 (proxies `/api` to backend); production build is served by Nest at `/`
- **Package manager**: pnpm 8.12, workspace packages: `server-v2/`, `client/`
- **No business database** — the filesystem is the source of truth; favorites live in `.metadata.json`, playback stats in `.playback.json`, thumbnails in `.thumbs/`. Prisma is wired but its schema is still the scaffold `User/Post` template, and `PrismaService.onModuleInit` does `$connect()`, so a reachable `DATABASE_URL` is a startup prerequisite.

## Essential Commands

```bash
pnpm install -w                 # install all workspace deps
pnpm -C server-v2 exec prisma generate   # generate Prisma Client (needed after schema change / fresh clone)
pnpm run dev                    # backend (:4000) + frontend (:5173)
pnpm run dev:server             # backend only
pnpm run dev:server:watch       # backend only, watch mode
pnpm run dev:client             # frontend only
pnpm lint / lint:fix / format   # across server-v2 + client
pnpm type-check                 # client tsc + server-v2 tsc --noEmit
pnpm test                       # client vitest --run + server-v2 jest
pnpm test:server                # server-v2 jest only
pnpm build                      # client/dist + server-v2/dist
pnpm start                      # node server-v2/dist/main
pnpm validate                   # environment self-check (.scripts/validate-env.js)
```

## Configuration

`cp server-v2/.env.example server-v2/.env`. `ConfigModule.forRoot({ envFilePath: ['.env'] })` reads it **relative to the process cwd**, so always start through `pnpm -C server-v2 ...`.

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `MEDIA_ROOT` | ✅ | — | Root directory to scan |
| `ACCESS_PASSWORD` | ✅ | — | Single access password (Joi validates presence) |
| `DATABASE_URL` | ✅ (runtime) | — | PostgreSQL DSN; Prisma connects on module init |
| `MEDIA_TRASH` | | `<repo>/.trash` | Trash dir (currently unused by the delete path) |
| `PORT` | | `4000` | Backend port |
| `SESSION_SECRET` | | random per boot | JWT signing key; restart invalidates old cookies |
| `NODE_ENV` | | `development` | `production` also serves `client/dist` at `/` |

---

## Patterns & Gotchas

### Adding a new API endpoint

1. Put it in an existing module under `server-v2/src/modules/<domain>/`, or create a new module (`x.module.ts` + `x.controller.ts` + `x.service.ts`).
2. Declare a DTO in `dto.ts` with `class-validator`; the global `ValidationPipe` (`whitelist: true`, `transform: true`) validates and converts automatically.
3. Register the module in `server-v2/src/app.module.ts` imports. Controllers are auto-registered by the module; routes get the global `/api` prefix from `main.ts`.
4. Every route is protected by the global `AuthGuard` unless annotated `@Public()`.
5. Path-taking handlers must call `safeResolveRel(mediaRoot, rel)` before touching the filesystem.
6. Mutations (rename / delete / flatten / favorite) must call `clearFileCache()` from `common/utils/media-scan.util.ts` afterwards.

### Auth

- `AuthService`: `passwordMatches()` (timing-safe compare), `getToken()` (signs a JWT), `check(token)` (verifies).
- `AuthGuard` is registered globally via `APP_GUARD`; `@Public()` is read through `Reflector.getAllAndOverride`.
- Cookie name is `tv_token` (httpOnly, `sameSite: lax`); the constant is currently duplicated in `auth.controller.ts` and `auth.guard.ts`.

⚠️ Known defect: `AuthGuard.canActivate` calls `authService.getToken()` (which **signs a fresh token**) instead of `check(token)`, so any non-empty `tv_token` cookie passes. Fix before touching auth: verify the incoming token.

### Path safety

`safeResolveRel(mediaRoot, rel)` normalizes `path.join(mediaRoot, rel)` and rejects escapes. Its current check is `abs.startsWith(mediaRoot)`, which also accepts sibling directories sharing the prefix (`/media-backup`) — prefer `path.relative()` semantics when you touch it. Do not re-`decodeURIComponent` query values (Express/Nest already decode them).

### Cache invalidation

- **File list** — module-level `cachedFiles` with 5-min TTL (`fileCacheTTL`). After any fs mutation call `clearFileCache()`.
- **Favorites** — `FavoritesService.cachedMetadata` (no TTL). `saveMetadata()` writes `.metadata.json` at repo root.
- **Playback** — `PlaybackService.cachedStats` loaded from a path computed via `__dirname`, so dev (`src/.playback.json`) and prod (`dist/.playback.json`) differ.
- **Thumbnails** — `MediaService.thumbPathFor()` keys on `SHA1(absolutePath|mtimeMs)`; files are written tmp-then-rename; no eviction.

### Mutation endpoints

| Endpoint | Body | Notes |
|---|---|---|
| `POST /api/list-item/rename` | `{ path, newName }` | `newName` is only `@IsString()` today — no invalid-char / separator validation |
| `POST /api/list-item/dislike` | `{ id, ids, path, paths }` | Controller **does not await** the service; folder deletion uses `fs.unlink` and fails with `EISDIR` |
| `POST /api/list-item/flatten-dir` | `{ dirPath }` | Copies children up then `rm`s the source; name collisions are skipped, so the skipped file is lost |
| `POST /api/favorites` | `{ path, isFavorite }` | Persists to `.metadata.json` |

### Frontend data flow

- `Gallery.tsx` drives loading from `/api/list` or `/api/list/favorites` keyed by `dir::mode::sortBy:sortOrder::tab`.
- Router state lives in URL query params (`?type=&dir=`), not React Router pages.
- `Modal.tsx` gets `items` by props and renders `item.url` (an absolute `/media-files/...` string produced by the backend scan) and `item.thumb`.
- Playback tracking / heatmap is disabled in the client (`Modal.tsx`) and the backend only exposes a stub `GET /api/playback/start`.

### Dev proxy

`server-v2/src/main.ts` reverse-proxies non-`/api`, non-`/media-files` traffic to `http://192.168.1.101:5173`; `client/vite.config.ts` proxies `/api` to `http://192.168.1.101:4000`. Both are hardcoded LAN IPs and the backend proxy is mounted unconditionally (including production).

### Pre-commit hooks

- `pre-commit`: lint-staged (ESLint --fix + Prettier on staged files)
- `commit-msg`: conventional commits `type(scope): subject` — feat, fix, perf, refactor, style, docs, test, chore

---

## Key Design Decisions

- **Filesystem as source of truth** — no media table; in-memory file list with 5-min TTL, JSON sidecar files for favorites/playback.
- **Thumbnails on demand** — `sharp` for images (max width 640, JPEG q80), `ffmpeg-static` first frame at 1s for videos, tmp+rename, `Cache-Control: public, max-age=86400`.
- **Single-password auth** — `ACCESS_PASSWORD` env var + JWT cookie; `/media-files` is served by `ServeStaticModule` without a guard.
- **Folder mode vs flat mode** — `mode=folder` returns one folder level (with counts and total size), `mode=flat` returns every descendant file.
- **File ID** — `Buffer.from(absolutePath).toString('base64')`; decoding yields the absolute path, which is then re-checked against `MEDIA_ROOT`.
- **Frontend aggressive caching** — directory listings cached in Gallery state to avoid redundant fetches while navigating.
- **Playback position** — kept in localStorage (`video_position_<itemId>`), independent of server stats.
