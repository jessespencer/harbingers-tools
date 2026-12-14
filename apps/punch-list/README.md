# Punch List

**The studio progress board, without the spreadsheet.** Songs down the side, parts across the top (drums, bass, guitars, vocals, mix ready…), and a light in every cell: next up, in progress, done, or not needed. Free, and self-hostable like [Zero](https://github.com/jessespencer/zero-budget).

**[Try it in your browser](https://tools.weareharbingers.com/punch-list/)**. It runs entirely in your browser: no account, nothing to install. Self-host it if you want your boards to sync between devices.

![The Punch List board](docs/screenshot.png)

## What's inside

- **The board** — click a cell to step it through next up → in progress → done; drag to select a range; right-click for N/A or a note; drag a song or column name to reorder it. Keyboard-first: arrows, `1 2 3 0`, `/` to filter "everything still needing BGVs". Deleting a song, column or project asks first, and Undo brings it back.
- **Phases** — every song goes Tracking → Edit → Mix → Master. A phase waits, dimmed, until the one before it is done; the board shows how far each phase has got, and each record's card says which phase it's in. The **+** at the top right of the board adds columns to any phase, or a new section of your own (Vinyl, Video…) placed after any phase; it works like a phase and counts 10.
- **Honest progress** — phases are weighted (tracking 60, edit 10, mix 20, master 10), so a tracked-but-unmixed record reads 60%, not 90%. N/A cells leave the math entirely; in-progress counts for partial credit.
- **Moments** — a row lights up when a song is ready to mix, ready to master, or done. When every song is mastered, the stats and meter give way to a single Done mark, with a Listen button once you add its Spotify, Bandcamp or Apple Music link. Paste that link and the cover art fills itself in.
- **Console or whiteboard** — LED hardware look, or hand-drawn ✕ / ○ marks; light, dark, or follow your system.
- **Dashboard** — every record at a glance, as rows or tiles; grouped by artist or as one list, sorted by what you last worked on, A–Z, year, what’s left or what’s nearly done. Each project can carry a release year.
- **Syncs between your devices** — laptop and iPad at the console share one board through a small server you run; it keeps working offline and never silently overwrites.
- **Your data in one file** — a single SQLite database on your own machine, with timestamped backups and JSON export/import.

## Quick start (self-host)

The hosted version above needs nothing installed. To run your own copy, with sync between your devices:

```bash
git clone https://github.com/jessespencer/harbingers-tools.git
cd harbingers-tools/apps/punch-list
npm install
npm run build
npm start
```

Then open `http://localhost:4050/punch-list/`. Running it on a Raspberry Pi, keeping it always on, backups and updates: see the **[install guide](docs/INSTALL.md)**.

> **Punch List has no login, by design.** Keep it on your own machine or a private network, never on the open internet — see [SECURITY.md](../../SECURITY.md).

## Privacy

No account, no analytics, no cookies. In the browser version your boards never leave your browser; only you can export them. The self-hosted version stores them on your own server. The self-hosted server fetches cover art from Spotify, Bandcamp or Apple Music only when you paste a release link (see the [install guide](docs/INSTALL.md)).

## Feedback

Bugs and ideas: [GitHub issues](https://github.com/jessespencer/harbingers-tools/issues). Security problems: report them privately, see [SECURITY.md](../../SECURITY.md).

## Developing

Node 20.19+ (22.12+ to run the tests). From `apps/punch-list`:

```bash
npm run dev:server   # sync server on :4050 with a local DB in data/
npm run dev          # the app on :5173, /api forwarded to the server
npm test             # app tests (progress math, data migration)
npm run test:server  # server tests
```

## License

[AGPL-3.0](../../LICENSE). Use it, change it and self-host it freely; if you run a modified version as a service for other people, share your source with them.

Bundled fonts: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
