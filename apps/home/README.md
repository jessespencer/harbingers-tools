# Home

The page at `/` of the tools server and of tools.weareharbingers.com: the wordmark tool switcher (with All tools checked), a theme menu, and a card for every tool in `packages/ui/src/tools.ts`. Each card uses that tool's `public/og.png`, so a new tool shows up here once it's in `TOOLS`.

```bash
npm run dev:home   # :5172 (cards link to each tool's own dev server)
```

`public/sw.js` isn't this page's worker: it replaces the one Punch List registered at `/` before it moved to `/punch-list/`, then unregisters itself.
