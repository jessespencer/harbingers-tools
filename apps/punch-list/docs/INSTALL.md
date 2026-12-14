# Running Punch List on your own server

Punch List works on its own in the browser: everything is saved on the device
you're using. Run the small server (`server/index.mjs`) to keep a copy in one
SQLite file and sync between devices, such as the laptop and an iPad at the
console. It's set up the same way as Zero: Node 20.19+, better-sqlite3, pm2, and a
cron backup. The same server also hosts the other Harbingers tools in this
repo: Patchbay is at `/patchbay/` on the same port.

> **Punch List has no login.** Anyone who can reach the server can read and
> change your boards. Keep it on your own machine, home network or tailnet
> (Tailscale), and never port-forward it to the internet.

## On a Raspberry Pi (or any always-on machine)

1. Get the code and install (from the repo root: one install covers every tool):
   ```bash
   git clone https://github.com/jessespencer/harbingers-tools.git
   cd harbingers-tools
   npm install
   ```
2. Point the database somewhere permanent:
   ```bash
   cp apps/punch-list/.env.example apps/punch-list/.env.local
   # then set, for example:
   # PUNCH_DB_PATH=~/.local/share/punch-list/punch-list.db
   ```
   The other settings are in `.env.example`. Two you might hit:
   - `PUNCH_ALLOWED_HOSTS`: the server only answers to names it recognises, to
     block DNS-rebinding attacks from other websites. IP addresses, `localhost`,
     short names like `pi`, `.local` names and Tailscale `.ts.net` names work
     as they are. If you reach it by a domain name (say behind a reverse proxy),
     list it, comma-separated: `PUNCH_ALLOWED_HOSTS=punch.example.com`. A
     leading dot allows everything under it (`.home.example.org`). A
     `421 Misdirected Request` means the name you typed isn't allowed.
   - `PUNCH_MAX_BODY_MB` (default 2) is the largest board the server accepts;
     raise it if saves fail with "Too large". `PUNCH_HISTORY_MAX_MB` (default
     50) caps the space the kept past versions use, oldest first.

   Cover images no project uses any more are deleted automatically after 24
   hours.
3. From the repo root, build and start it with pm2, and have pm2 start it after a reboot:
   ```bash
   npm install -g pm2      # if Zero's already on this Pi, you have it
   npm run deploy          # build every tool + start (or restart) the "harbingers-tools" process
   pm2 startup             # follow the sudo prompt
   pm2 save
   ```
4. Open `http://<pi-address>:4050` on each device: the home page links every
   tool (Punch List is at `/punch-list/`, Patchbay at `/patchbay/`).
   Zero uses 4040, so the two run side by side.

Behind a reverse proxy, pass the original Host through (nginx:
`proxy_set_header Host $host;`) and list that name in `PUNCH_ALLOWED_HOSTS`,
otherwise saves fail with 421 or 403. The server also refuses writes that come
from a different website's origin, so the proxy must not rewrite `Origin`.

After pulling changes, run `npm run deploy` again. From your dev machine, the
`deploy-remote` skill (`/deploy-remote` in Claude Code) does it the same way as
Zero's: it checks everything is committed and pushed to GitHub, shows what's
changing, asks, then pulls, installs, builds and restarts pm2 on the server.
Set `TOOLS_REMOTE_HOST` in the repo root's `.env.local` first (see the root `.env.example`).

Use Node 22 on the server. `better-sqlite3` 12.x only publishes ready-made
binaries for Node 22 and newer, so on Node 20 every `npm ci` compiles SQLite from
source (about two minutes on a Pi). The Pi moved to Node 22 in December 2026;
Zero shares it, so rebuild Zero's `better-sqlite3` (`npm rebuild better-sqlite3`
in `~/zero`) after any Node upgrade.

## Reaching it away from home

Use the same Tailscale tailnet as Zero: open
`http://<pi-tailnet-name>:4050/punch-list/` from the laptop or iPad. See Zero's
`docs/REMOTE-ACCESS.md` for the options.

## How sync behaves

- **Every device keeps its own copy.** If the server can't be reached, the app
  keeps working and saves on the device; the status chip shows **Offline**.
  Changes upload when the server is back.
- **Edits upload about a second after you make them.** Other devices pick them
  up within 10 seconds, or as soon as you switch back to the window.
- **Nothing is overwritten silently.** Each save names the version it started
  from. If two devices both changed things since they last synced, the app asks
  which copy to keep, and offers to download this device's copy first.
- **The server keeps past versions** (the last 500 saves by default). To list
  them: `curl http://<pi>:4050/api/history`. To fetch one:
  `curl http://<pi>:4050/api/history/<version>`.
- **The first device to connect uploads its data** to an empty server. A
  brand-new device just takes what's on the server. If a device that already had
  its own data connects to a server with different data, it asks first.

Theme and board style are per device, so the laptop can be light and the iPad
dark.

## Backups

On the server:

```bash
npm run backup
```

This writes `backups/punch-list-YYYYMMDD-HHMMSS.db` next to the database (or to
`PUNCH_BACKUP_DIR`), and it's safe while the server is running. Backups pile up
forever by default; set `PUNCH_BACKUP_KEEP=14` (any positive number) to keep only
that many of the newest and delete older ones after each successful backup. To schedule it
like Zero:

```bash
crontab -e
# every 6 hours; cron needs absolute paths
0 */6 * * * cd /home/me/harbingers-tools && /usr/bin/npm run backup >> /home/me/punch-list-backup.log 2>&1
```

To restore: stop the server (`pm2 stop harbingers-tools`), delete any
`punch-list.db-wal` and `punch-list.db-shm` files next to the database (a stale
WAL could be replayed onto the restored file), copy the backup over the
database file, then `pm2 start harbingers-tools`.

You can also export a JSON backup from any device: **··· → Export backup** on
the dashboard. **Import backup…** loads one back in, replacing everything (it
syncs to the server like any other change).

Project artwork is stored on the server, in the same database file, so the
server backups above include it. A JSON export keeps each project's link to its
artwork but not the image itself.

To fill in a cover from a release link, the server fetches it from Spotify,
Bandcamp or Apple Music (and only those sites and their image hosts), so the
server needs outbound internet access for that one feature.

## Developing

Needs Node 20.19+ (22.12+ to run the tests). Run these from `apps/punch-list`
(from the repo root, `npm run dev:punch-list` and `npm run dev:server` do the
first two, and `npm test` runs every tool's tests):

```bash
npm run dev:server   # sync server on :4050 (restarts on change), DB in data/
npm run dev          # the app on :5173/punch-list/; /api is forwarded to :4050
npm test             # app tests (progress math, data migration)
npm run test:server  # server tests
```

`npm run dev` on its own works too: the app just shows **Offline**.
