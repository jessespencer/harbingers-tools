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

Each tool's own README covers running and self-hosting it.

## License

[AGPL-3.0](LICENSE). Use it, change it and self-host it freely; if you run a modified version as a service for other people, share your source with them.
