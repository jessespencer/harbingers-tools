<p align="center">
  <a href="https://weareharbingers.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/harbingers-logo-dark.svg">
      <img src=".github/assets/harbingers-logo.svg" alt="Harbingers" width="208">
    </picture>
  </a>
</p>

<h1 align="center">Harbingers Tools</h1>

<p align="center">
  Small, free web tools for the studio, from <a href="https://weareharbingers.com">Harbingers</a>.<br>
  Each one runs in your browser and saves on your device. Self-host them to sync between devices.
</p>

<p align="center"><a href="https://tools.weareharbingers.com/"><b>Open the tools →</b></a></p>

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://tools.weareharbingers.com/punch-list/"><img src="apps/punch-list/public/og.png" alt="Punch List: what's left to track, on every record"></a>
      <h3>Punch List</h3>
      Studio progress board: songs down the side, parts across the top, a light in every cell.
      <p><a href="https://tools.weareharbingers.com/punch-list/"><b>Open Punch List&nbsp;→</b></a> &nbsp;·&nbsp; <a href="apps/punch-list">Source &amp; docs</a></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://tools.weareharbingers.com/patchbay/"><img src="apps/patchbay/public/og.png" alt="Patchbay: every point labelled, every path traced"></a>
      <h3>Patchbay</h3>
      A virtual patchbay rack: label every point, set normalling, patch cables and trace signal flow.
      <p><a href="https://tools.weareharbingers.com/patchbay/"><b>Open Patchbay&nbsp;→</b></a> &nbsp;·&nbsp; <a href="apps/patchbay">Source &amp; docs</a></p>
    </td>
  </tr>
</table>

No account, nothing to install. The audio plugins live elsewhere; these are the web tools.

## Develop

Node 20.19+ (22.12+ to run the tests). One install at the root covers every tool.

```bash
npm install
npm run dev:punch-list   # or dev:patchbay, dev:home
npm run build            # builds every tool
npm test
```

Each tool's own README covers it in more detail.

## Two ways it's deployed

| | Public | Private |
|---|---|---|
| Where | [tools.weareharbingers.com](https://tools.weareharbingers.com/) (Cloudflare Workers static assets) | Your own server, e.g. a Raspberry Pi (pm2) |
| Saves | In the browser only, with JSON export / import | In the browser, and syncs between devices through the server |
| Paths | Home page at `/`, then `/punch-list/`, `/patchbay/` | The same |
| Deploy | Automatic on push to `main` (Workers Builds), or `npm run deploy:public` | `npm run deploy` (or `/deploy-remote` from a dev machine) |

The public build is the same apps built with `VITE_SYNC=off` (no `/api` calls, no sync chip; Punch List keeps artwork inline and skips "cover from release link"). Both tools show a first-visit welcome plus a "This browser only" chip explaining that changes stay in the browser until exported.

```bash
npm run build:public     # the home page and every tool into dist-public/
npm run preview:public   # build, then serve it locally with wrangler dev (:8787)
npm run deploy:public    # build, then wrangler deploy (needs `npx wrangler login`)
```

Cloudflare Workers Builds is connected to this repo: every push to `main` runs `npm run build:public`, then `npx wrangler deploy`, and other branches and PRs get a preview version. Pushing never touches the Pi; that still deploys only through `npm run deploy` / `/deploy-remote`.

`wrangler.jsonc` sets the Worker (`harbingers-tools`), the `workers.dev` address and the `tools.weareharbingers.com` custom domain. `build:public` writes over `apps/*/dist`, so run `npm run build` again before serving the private build from the same checkout.

## Run it on your own server

One small Node server runs every tool on one port: a home page at `/`, Punch List at `/punch-list/` (with the sync API), Patchbay at `/patchbay/`. The wordmark in each tool's header switches between them.

> **Upgrading from when Punch List lived at `/`?** Nothing to do. Your boards stay put, old `/#/…` links and home-screen icons open Punch List at its new address, and the old offline copy at `/` retires itself on the next visit.

```bash
npm install
npm run deploy    # build every tool + start (or restart) the "harbingers-tools" pm2 process
```

Then open `http://<server>:4050`. Setting up a Raspberry Pi, backups and updating from your dev machine: [Punch List's install guide](apps/punch-list/docs/INSTALL.md).

> **No login, by design.** Keep it on your own machine, home network or tailnet, never on the open internet.

## License

[AGPL-3.0](LICENSE). Use it, change it and self-host it freely; if you run a modified version as a service for other people, share your source with them.
