# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Language
- **所有面向用户的回复必须使用简体中文。** 包括但不限于：解释、报告、问答、计划、commit message 中的描述部分、错误提示、状态汇报等。
- 代码、命令、变量名、技术术语（如 React, FastAPI, Express）保留英文，不翻译。
- 代码注释的语言可跟随团队习惯，但面向开发者的说明性文字（如 README 中的解释）仍建议使用中文。
- **此规则优先级高于任何其他语言倾向，且贯穿整个对话。**

---

## Overview

A minimal media browsing application — backend scans a local directory recursively and serves images/videos over HTTP, frontend provides a masonry-style gallery with infinite scroll, folder navigation, and a media viewer modal.

- **Backend**: Node.js + Express + TypeScript, runs on port 4000
- **Frontend**: React 18 + Vite + TypeScript, runs on port 5173 (proxies `/api` and `/media` to backend)
- **Package manager**: pnpm 8.12 (workspace monorepo: `server/` + `client/`)

## Essential Commands

```bash
# Install all workspace dependencies
pnpm install -w

# Development (both server + client concurrently)
pnpm run dev

# Or start individually
pnpm run dev:server   # backend on :4000
pnpm run dev:client   # frontend on :5173

# Linting & formatting
pnpm lint             # ESLint across both packages
pnpm lint:fix         # Auto-fix lint issues
pnpm format           # Prettier across both packages
pnpm type-check       # TypeScript check (client only)

# Testing (Vitest in client/)
pnpm test             # Run all tests
pnpm test -- App.test.tsx     # Run a specific test file
pnpm test -- --grep "should render"  # Run tests matching a pattern
pnpm test:ui          # Vitest UI
pnpm test:coverage    # Coverage report

# Build for production
pnpm build            # Build client to client/dist/

# Environment validation
pnpm validate         # Runs .scripts/validate-env.js
```

## Configuration

Copy `.env.example` to `server/.env` and set `MEDIA_ROOT` to your media directory. Key env vars:
- `MEDIA_ROOT` — root directory to scan for media (required)
- `MEDIA_TRASH` — trash directory for soft-deletes (default: `server/.trash`)
- `PORT` — backend port (default: `4000`)

## Architecture

### Backend (`server/`)

Entry point: `server/index.ts` → creates HTTP server → imports `server/src/app.ts`

**`server/src/app.ts`** wires up the Express app:
- Security middleware: `helmet`, `cors`, `express-rate-limit`
- Routes mounted at `/api` (see route modules)
- `/media` serves static files from `MEDIA_ROOT`
- `/` serves the built client from `client/dist/` (production)
- Error handling: `notFound` → `errorHandler`

**Route modules** (`server/src/routes/`):
- `items.ts` — `GET /api/items` (unified, supports `mode=folder|flat`, sorting, pagination) and legacy `/api/files`, `/api/folders`
- `favorites.ts` — `GET /api/favorites` and `POST /api/favorite` (persisted in `.metadata.json`)
- `files.ts` — mutations: `POST /api/rename`, `POST /api/dislike` (soft-delete to trash), `POST /api/flatten-dir`
- `media.ts` — `GET /api/thumb` (thumbnail generation with caching)

**Services** (`server/src/services/`):
- `scanner.ts` — Recursively scans `MEDIA_ROOT`, filters by extension (image/video), returns flat file list. In-memory cache with 5-min TTL (`getCachedFiles`, `clearFileCache`). Also provides `safeResolveRel()` for path traversal protection.
- `thumbnail.ts` — Generates JPEG thumbnails: `sharp` for images, `ffmpeg-static` (with system fallback) for videos. Caches in `server/.thumbs/` keyed by SHA1(path + mtime). Served with 24h `Cache-Control`.
- `trash.ts` — Moves files to trash dir with cross-device fallback (copy+delete on `EXDEV`).
- `favorite.ts` — Reads/writes `server/.metadata.json` ({ favorites: string[] }), in-memory cached.

**Middleware** (`server/src/middleware/`):
- `validate.ts` — Zod schema validation for query/body/params; replaces `req.query`/`req.body` with parsed data
- `asyncHandler.ts` — Wraps async route handlers, forwarding errors to `next()`
- `errorHandler.ts` — Structured error responses: `AppError` subclasses (NotFoundError, ValidationError, ConflictError) get appropriate status codes; unhandled errors return 500 with stack in dev only

### Frontend (`client/`)

Entry point: `client/src/main.tsx` → renders `<App />`

**`App.tsx`**: BrowserRouter with query-param-based routing (`?type=all|image|video|favorite&dir=<path>`). Renders `<Gallery>` as the main content, plus `<ToastContainer>` and `<ConfirmDialog>` for global notifications.

**`Gallery/` components** (`client/src/components/Gallery/`):
- `Gallery.tsx` — Main controller: manages data loading, infinite scroll (IntersectionObserver), selection mode, keyboard shortcuts (Ctrl+A, Escape), caching strategy. Loads items from `/api/items` or `/api/favorites` based on tab.
- `FileGallery.tsx` — CSS-columns masonry layout rendering file/folder cards
- `FileCard.tsx` — Individual media card with lazy-loaded thumbnail, long-press for selection, favorite toggle
- `FolderCard.tsx` — Folder card with item count, thumbnail preview from first contained item
- `FilterBar.tsx` — Sort controls (name/size/date, asc/desc), folder/file filters, size range filter
- `Tabs.tsx` — Tab bar (All/Images/Videos/Favorites), group-by-folder toggle, selection mode controls

**Other components**:
- `Modal.tsx` — Full-screen media viewer with swipe gesture navigation, loading states
- `ImageViewer.tsx` — Image display within modal (zoom/pan)
- `BreadcrumbNav.tsx` — Directory breadcrumb navigation
- `RenameDialog.tsx` — Inline rename dialog
- `SkeletonLoader.tsx` — Skeleton placeholder during loading
- `Toast/` — Toast notification system with `useToast` hook and `ConfirmDialog`

**Hooks**: `useToast.ts` (toast + confirm dialogs), `useMediaQuery.ts` (responsive breakpoints)

**State management**: React local state + URL query params (no global store for gallery data; Zustand is listed as a dependency but not heavily used).

### Data Flow

1. User opens page → Gallery mounts → `loadItems(0)` calls `/api/items?type=all&mode=folder&offset=0&limit=50`
2. Backend `getCachedFiles()` returns flat file list (cached 5 min) → route handler filters/sorts/paginates in-memory
3. Frontend renders cards; as user scrolls, IntersectionObserver triggers `loadMoreItems()` → next page
4. Clicking a file opens Modal; clicking a folder navigates by updating `?dir=` query param
5. Mutations (rename, delete, favorite) call POST endpoints → clear cache → reload

### Pre-commit Hooks

Husky runs on commit:
- `pre-commit`: lint-staged (ESLint + Prettier on staged `.ts/.tsx/.js/.json/.css` files)
- `commit-msg`: enforces conventional commit format: `type(scope): subject` (types: feat, fix, perf, refactor, style, docs, test, chore)

### CI/CD

GitHub Actions: `.github/workflows/lint.yml` and `build.yml` run lint and build checks on push/PR.

## Key Design Decisions

- **No database** — file system is the source of truth, scanned on startup and cached in memory
- **Thumbnails generated on-demand** — first request generates and caches; subsequent requests serve the cached JPEG
- **Soft-delete only** — `/api/dislike` moves files to `MEDIA_TRASH`, never permanently deletes
- **Path traversal protection** — `safeResolveRel()` in scanner.ts normalizes and validates all paths against `MEDIA_ROOT`
- **Aggressive frontend caching** — Gallery caches directory listings by `dir::mode::sortBy:sortOrder::tab` key to avoid redundant API calls
- **5-minute file cache TTL** — balances freshness with performance on large media libraries
