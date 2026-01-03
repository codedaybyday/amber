# Media Browser (Simple)

This project is a minimal image/video browsing UI.

- Backend: Node.js + Express
  - Scans a local directory recursively and returns media items
  - Serves media files at `/media/...`
  - Default media root: `/Users/liubeijing/Downloads/v` (set `MEDIA_ROOT` env var to change)

- Frontend: React + Vite + TypeScript
  - Masonry-style gallery (CSS columns)
  - Click to view image or play video in a modal

## Quick start (using pnpm)

Recommended: install dependencies for the whole workspace from the project root:

```bash
pnpm install -w
```

Start the backend (in a terminal):

```bash
pnpm -C server install
pnpm -C server dev     # or `pnpm -C server start`
```

Start the frontend (in another terminal):

```bash
pnpm -C client install
pnpm -C client dev
```

You can also run the per-package dev scripts from project root:

```bash
pnpm run dev:server
pnpm run dev:client
```

Open http://localhost:5173

## Notes
- Vite dev server proxies `/api` and `/media` to the backend (see `client/vite.config.ts`).
- The backend supports pagination on `/api/files` using `?offset=<n>&limit=<m>` and the client loads pages incrementally (infinite scroll / "Load more").
- The backend will skip non-media files and only return images and common video formats.
- The server generates and caches thumbnails for images/videos at `/api/thumb?path=<relativePath>` using `sharp` (images) and `ffmpeg` (videos). This uses `ffmpeg-static` (bundled ffmpeg) and caches outputs in `server/.thumbs` (make sure your environment supports building `sharp` or has compatible binaries).
