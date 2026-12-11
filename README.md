# Harbingers Tools

Small, free web tools for the studio, from [Harbingers](https://jessespencer.dev). Each one runs in the browser and saves on your device; some can also sync between devices through a small server you run yourself.

| Tool | What it does |
|---|---|
| [Punch List](apps/punch-list) ([try it](https://tools.weareharbingers.com/punch-list/)) | Studio progress board: songs down the side, parts across the top, a light in every cell. Runs in your browser, or syncs between devices when self-hosted. |
| [Patchbay](apps/patchbay) | A virtual patchbay rack: label every point, set normalling, patch cables and trace signal flow. |

The audio plugins live elsewhere; these are the web tools.

## Develop

Node 20.19+ (22.12+ to run the tests). One install at the root covers every tool.

```bash
npm install
npm run dev:punch-list   # or dev:patchbay
npm run build            # builds every tool
npm test
```

Each tool's own README covers it in more detail.

## Two ways it's deployed

| | Public | Private |
|---|---|---|
| Where | [tools.weareharbingers.com](https://tools.weareharbingers.com/punch-list/) (Cloudflare Workers static assets) | Your own server, e.g. a Raspberry Pi (pm2) |
| Saves | In the browser only, with JSON export / import | In the browser, and syncs between devices through the server |
| Paths | `/punch-list/`, `/patchbay/`; `/` redirects to weareharbingers.com/tools | Punch List at `/`, Patchbay at `/patchbay/` |
| Deploy | Automatic on push to `main` (Workers Builds), or `npm run deploy:public` | `npm run deploy` (or `/deploy-remote` from a dev machine) |

The public build is the same apps built with `VITE_SYNC=off` (no `/api` calls, no sync chip; Punch List keeps artwork inline and skips "cover from release link") and `VITE_PUNCH_LIST_BASE=/punch-list/`. Both tools show a first-visit welcome plus a "This browser only" chip explaining that changes stay in the browser until exported.

```bash
npm run build:public     # both tools into dist-public/
npm run preview:public   # build, then serve it locally with wrangler dev (:8787)
npm run deploy:public    # build, then wrangler deploy (needs `npx wrangler login`)
```

Cloudflare Workers Builds is connected to this repo: every push to `main` runs `npm run build:public`, then `npx wrangler deploy`, and other branches and PRs get a preview version. Pushing never touches the Pi; that still deploys only through `npm run deploy` / `/deploy-remote`.

`wrangler.jsonc` sets the Worker (`harbingers-tools`), the `workers.dev` address and the `tools.weareharbingers.com` custom domain. `build:public` writes over `apps/*/dist`, so run `npm run build` again before serving the private build from the same checkout.

## Run it on your own server

One small Node server runs every tool on one port: Punch List at `/` (with its sync API), Patchbay at `/patchbay/`. The wordmark in each tool's header switches between them.

```bash
npm install
npm run deploy    # build every tool + start (or restart) the "harbingers-tools" pm2 process
```

Then open `http://<server>:4050`. Setting up a Raspberry Pi, backups and updating from your dev machine: [Punch List's install guide](apps/punch-list/docs/INSTALL.md).

> **No login, by design.** Keep it on your own machine, home network or tailnet, never on the open internet.

## License

[AGPL-3.0](LICENSE). Use it, change it and self-host it freely; if you run a modified version as a service for other people, share your source with them.
