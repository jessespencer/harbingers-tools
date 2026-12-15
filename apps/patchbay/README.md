# Patchbay

Every point labelled, every path traced. A virtual studio patchbay rack, part of Harbingers alongside Punch List.

- Stack up to 8 patchbays (24 channels / 48 TRS points each) in a rack; name, reorder or remove them, and patch cables between bays
- Label every jack, front and rear
- Make two neighbouring jacks a stereo pair, so one name spans both like on a label strip: right-click (or long-press) a jack and pick the channel beside it
- Set each channel to normalled, half-normalled or thru
- Patch cables between jacks and hover to trace signal flow
- Per-channel notes
- Three preset slots (A, B, C): the light is green while the rack matches the slot, amber once you change it. Plus JSON export / import of the rack and presets together (older rack-only exports still import)
- Light, dark and System themes

Everything is saved in the browser (`localStorage`). Served from the tools server (`npm start` at the root, or the Pi), the rack and presets also sync there, so every browser sees the same bay; the header chip shows the state. The theme stays per browser. In the browser-only build, a returning visitor with work saved is asked to keep storage (`navigator.storage.persist()`), and gets a snoozable reminder to export once a week has passed without one. Reset, import, preset loads and unplugging can be undone from the toast.

## Keyboard

- <kbd>Tab</kbd> through jacks; <kbd>Enter</kbd> starts or finishes a patch
- <kbd>Esc</kbd> cancels a half-made patch
- <kbd>V</kbd> flips between front and rear
- <kbd>Shift</kbd>+<kbd>F10</kbd> or the Menu key opens a jack's stereo menu

## Develop

```bash
npm install
npm run dev
```

## License

[AGPL-3.0](../../LICENSE), like the other Harbingers tools.
