# Harbingers Tools

Small, free web tools for the studio, from [Harbingers](https://jessespencer.dev). Each one runs in the browser and saves on your device; some can also sync between devices through a small server you run yourself.

| Tool | What it does |
|---|---|
| [Punch List](apps/punch-list) | Studio progress board: songs down the side, parts across the top, a light in every cell. Syncs between devices. |
| [Patchbay](apps/patchbay) | A virtual patchbay rack: label every point, set normalling, patch cables and trace signal flow. |

The audio plugins live elsewhere; these are the web tools.

## Develop

Node 20+. One install at the root covers every tool.

```bash
npm install
npm run dev:punch-list   # or dev:patchbay
npm run build            # builds every tool
npm test
```

Each tool's own README covers it in more detail.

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
