# Changelog

Punch List releases are tagged `punch-list/vX.Y.Z`.

## 1.0.0 — 2026-12-10

First public release. Try it at [tools.weareharbingers.com/punch-list](https://tools.weareharbingers.com/punch-list/), or run your own copy for sync between devices.

### The app
- The board: songs down the side, parts across the top, a light in every cell. Click to step a cell through next up → in progress → done; drag to select; right-click (or press and hold on touch) for N/A or a note; drag songs and columns to reorder. Keyboard-first, with Undo for deletions.
- Phases (Tracking → Edit → Mix → Master) with weighted progress, plus your own sections (Vinyl, Video…).
- Dashboard of every record, as rows or tiles, grouped and sorted how you like.
- Console or whiteboard look; light, dark or system theme.
- Browser-only version with JSON export and import, or self-hosted with sync between devices, history and backups.

### Ready for launch
- Imports are checked field by field, and a crash shows a recovery screen with **Download my data** instead of a blank page.
- Full browser storage, or storage the browser blocks, no longer loses edits silently; a reminder nudges you to export a backup.
- Works on touch: press and hold a cell for its menu, hold a song or column to drag it; no accidental drags while scrolling.
- Works offline once opened.
- Fonts are bundled with the app: nothing loads from Google.
- Screen-reader support on the board: a labelled grid, focus that follows the cursor, and announcements when cells change. Toasts pause while hovered or focused.
- Self-hosted server: protected against DNS rebinding and cross-site writes, bounded storage (body size, history, unused images), clearer sync errors, and recovery after a server reset.
- Security headers on the public site.
