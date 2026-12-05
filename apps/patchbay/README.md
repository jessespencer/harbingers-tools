# Patchbay

Every point labelled, every path traced. A virtual studio patchbay rack, part of Harbingers alongside Punch List.

- Stack up to 8 patchbays (24 channels / 48 TRS points each) in a rack; name, reorder or remove them, and patch cables between bays
- Label every jack, front and rear
- Set each channel to normalled, half-normalled or thru
- Patch cables between jacks and hover to trace signal flow
- Per-channel notes
- Three named presets, plus JSON export / import
- Light, dark and System themes

Everything is saved in the browser (`localStorage`). Reset, import, preset loads and unplugging can be undone from the toast.

## Keyboard

- <kbd>Tab</kbd> through jacks; <kbd>Enter</kbd> starts or finishes a patch
- <kbd>Esc</kbd> cancels a half-made patch
- <kbd>V</kbd> flips between front and rear

## Develop

```bash
npm install
npm run dev
```

## License

[AGPL-3.0](../../LICENSE), like the other Harbingers tools.
