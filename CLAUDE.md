# Harbingers Tools

Public monorepo of Harbingers **web tools**: browser apps for the studio. Audio plugins (including plugin "tools" like Shell) stay in the private `harbingers-lab` / `harbingers-plugins` repos; a plugin that also gets a web version (e.g. Chord Color) can add an app here.

## Layout

- `apps/<tool>/`: one Vite + React app per tool, each self-contained with its own README.
- `packages/`: shared code (brand tokens and UI, server kit) as it gets pulled out of the apps. Until then the apps copy each other's look; keep token names matching Punch List's when touching them.
- npm workspaces, one lockfile at the root. Run a tool's script with `npm run <script> -w <tool>`.

## Conventions

- History before the monorepo was imported with `git subtree`, so older commits show each app's files at the repo root.
- Release tags per tool: `<tool>/v<X.Y.Z>`, the same pattern as the plugins.
- Patchbay is still plain JS; new code and new tools are TypeScript.
