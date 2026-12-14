# Contributing to Harbingers Tools

Thanks for wanting to help. This repo holds small browser tools for the studio (Punch List, Patchbay and the home page that lists them), so a few conventions go a long way. This page covers what you need to open a good pull request.

## Before you start

- **Bugs and small fixes:** go ahead and open a PR.
- **Features, a new tool, or anything that changes saved data:** open an [issue](https://github.com/jessespencer/harbingers-tools/issues/new/choose) first. Boards and racks sync between devices and migrate on load, so a quick conversation saves you from building something that can't merge.
- **Security problems:** don't open a public issue. See [SECURITY.md](SECURITY.md).

## Set up

Node 20.19 or later (22.12 or later to run the tests; CI runs 22). One install at the root covers every tool.

```bash
git clone <your fork>
cd harbingers-tools
npm install
npm run dev:punch-list   # http://localhost:5173/punch-list/
```

Each tool runs on its own dev port: the home page on 5172, Punch List on 5173, Patchbay on 5174. The wordmark switcher links between them in dev too.

To work on sync, also run the server in a second terminal with `npm run dev:server`. It listens on :4050, keeps a throwaway database in `apps/punch-list/data/`, and the Punch List and Patchbay dev servers forward `/api` to it. **Never develop against your real boards:** if you self-host, keep that database at a `PUNCH_DB_PATH` outside this checkout.

### Handy commands

| Command | Does |
|---|---|
| `npm run dev:home` · `dev:punch-list` · `dev:patchbay` | One tool's dev server |
| `npm run dev:server` | The sync server on :4050, restarting on change |
| `npm test` | Every tool's tests, plus the server's |
| `npm run lint` | ESLint (Patchbay; TypeScript apps are checked by their build) |
| `npm run build` | Build every tool (type-checks the TypeScript apps) |
| `npm run build:public` | The browser-only build that tools.weareharbingers.com serves |
| `npm run preview:public` | Build it, then serve it locally on :8787 |

Each tool's own README covers it in more detail, and [CLAUDE.md](CLAUDE.md) describes the layout and architecture. It's written for AI coding agents, but it's the most complete description of how the repo works, and it applies to humans too.

## Make your change

The ones that matter most:

- **New code is TypeScript**, React function components with hooks. Patchbay is still plain JavaScript; keep changes there in JS unless you're converting it.
- **Every server feature needs a browser-only path.** The public site is built with `VITE_SYNC=off` and has no server, so it must never call `/api`: hide the feature there, or keep it local to the browser.
- **Saved data changes go through migrations** (Punch List's `src/migrate.ts`). They run on every load, sync and import, so they must be idempotent and give the same result on every device.
- **A new tool** needs an entry in `packages/ui/src/tools.ts`, Vite `base: '/<tool>/'`, its own dev port, a line in `bin/build-public.sh`, and a `public/og.png` for its card on the home page.
- **Shared UI lives in `packages/ui`.** Until more moves there, match Punch List's theme token names (`--text`, `--muted`, `--panel-2`…) so the tools look alike.
- **Light, dark and System themes**, readable contrast in both, a visible focus state on everything you can click, and a label and tooltip on every icon-only button.
- **No new dependencies** without discussing it in an issue first.

## Check it

CI runs these on every pull request; run them locally first:

```bash
npm run lint
npm test
npm run build
npm run build:public
```

Add or update tests for what you change: Vitest next to the code in each tool's `src/`, and `node --test` for the server in `apps/punch-list/server/`.

## Open the pull request

- Keep it to one change. Two unrelated fixes are two PRs.
- Write commit messages as [Conventional Commits](https://www.conventionalcommits.org/) in the imperative mood: `fix(punch-list): keep the note when moving a song`. Keep the subject under 72 characters.
- Include screenshots or a short recording for anything visible, in light and dark.
- Update `README.md`, the tool's README, or `CLAUDE.md` in the same PR if your change makes them wrong.

Merging to `main` is what publishes tools.weareharbingers.com, so only maintainers merge.

## License

Harbingers Tools is licensed under [AGPL-3.0-only](LICENSE). By submitting a contribution, you agree that it's licensed under the same terms.
