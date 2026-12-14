# Harbingers Tools

Public monorepo of Harbingers **web tools**: browser apps for the studio. Audio plugins (including plugin "tools" like Shell) stay in the private `harbingers-lab` / `harbingers-plugins` repos; a plugin that also gets a web version (e.g. Chord Color) can add an app here.

## Layout

- `apps/<tool>/`: one Vite + React app per tool, each self-contained with its own README. `apps/home` is not a tool: it's the page at `/`, a card per entry in `TOOLS` (image: the tool's `public/og.png`).
- `packages/ui` (`@harbingers/ui`): the tool list (`TOOLS`) and the wordmark tool switcher (links the site, the home page at `/` and every tool), styled with plain CSS from the apps' shared theme tokens. More shared UI moves here over time; until then the apps copy each other's look, so keep token names matching Punch List's.
- Production: Punch List's server (`apps/punch-list/server`) is the one server. It serves `apps/home` at `/` and every tool at `/<tool>/` (Punch List included, since it moved off `/`; `apps/home/public/sw.js` retires its old root service worker). A new tool needs an entry in `packages/ui/src/tools.ts`, Vite `base: '/<tool>/'` and its own dev port. A tool that syncs stores one JSON document at `/api/docs/<tool>` (versioned PUTs, see Patchbay's `src/sync.js`).
- npm workspaces, one lockfile at the root. Run a tool's script with `npm run <script> -w <tool>`.
- Two deploy targets:
  - **Pi (private, synced):** `/deploy-remote` (root `.claude/skills`), configured by `TOOLS_REMOTE_*` in the root `.env.local`. On the Pi it's one pm2 process, `harbingers-tools`. Default build: sync on.
  - **Cloudflare (public, browser-only):** deployed by Workers Builds on every push to `main` (build command `npm run build:public`, set in the dashboard), or by hand with `npm run deploy:public` → `bin/build-public.sh` builds with `VITE_SYNC=off` into `dist-public/` (home page at the root, each tool in `<tool>/`), then `npx wrangler deploy` (`wrangler.jsonc`, custom domain `tools.weareharbingers.com`). Each tool's `404.html` is its `index.html` (hash routing). `npm run preview:public` serves it with `wrangler dev`. `build:public` writes over `apps/*/dist`, so run `npm run build` before serving the private build from the same checkout. Workers Builds also builds a preview for each PR; it never touches the Pi.
- Any new server feature needs a `VITE_SYNC=off` path (hide it or keep it local); the public build must never call `/api`. A new tool also gets a line in `bin/build-public.sh`.

## Conventions

- History before the monorepo was imported with `git subtree`, so older commits show each app's files at the repo root.
- Release tags per tool: `<tool>/v<X.Y.Z>`, the same pattern as the plugins.
- Patchbay is still plain JS; new code and new tools are TypeScript.
- CI (`.github/workflows/ci.yml`) runs `lint`, `test`, `build` and `build:public` on every PR. Contributor-facing rules live in `CONTRIBUTING.md`; keep it in step when a convention here changes.
