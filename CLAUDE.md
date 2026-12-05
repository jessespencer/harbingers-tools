# Harbingers Tools

Public monorepo of Harbingers **web tools**: browser apps for the studio. Audio plugins (including plugin "tools" like Shell) stay in the private `harbingers-lab` / `harbingers-plugins` repos; a plugin that also gets a web version (e.g. Chord Color) can add an app here.

## Layout

- `apps/<tool>/`: one Vite + React app per tool, each self-contained with its own README.
- `packages/ui` (`@harbingers/ui`): the tool list (`TOOLS`) and the wordmark tool switcher, styled with plain CSS from the apps' shared theme tokens. More shared UI moves here over time; until then the apps copy each other's look, so keep token names matching Punch List's.
- Production: Punch List's server (`apps/punch-list/server`) is the one server. It serves its own app at `/` and every other built app at `/<tool>/`. A new tool needs an entry in `packages/ui/src/tools.ts`, Vite `base: '/<tool>/'` and its own dev port. A tool that syncs stores one JSON document at `/api/docs/<tool>` (versioned PUTs, see Patchbay's `src/sync.js`).
- npm workspaces, one lockfile at the root. Run a tool's script with `npm run <script> -w <tool>`.
- Deploy: `/deploy-remote` (root `.claude/skills`), configured by `TOOLS_REMOTE_*` in the root `.env.local`. On the Pi it's one pm2 process, `harbingers-tools`.

## Conventions

- History before the monorepo was imported with `git subtree`, so older commits show each app's files at the repo root.
- Release tags per tool: `<tool>/v<X.Y.Z>`, the same pattern as the plugins.
- Patchbay is still plain JS; new code and new tools are TypeScript.
