---
name: deploy-remote
description: Deploy the current origin/main of the Harbingers tools monorepo to the self-hosted server (a Raspberry Pi, home server, or VPS running every tool in one pm2 process). Use this skill when the user asks to "deploy", "deploy to the server", "deploy to pi", "ship to pi", "push to prod", or runs `/deploy-remote`. Refuses to deploy if the working tree is dirty or local commits are unpushed. Needs TOOLS_REMOTE_HOST configured in the root .env.local (see .env.example).
---

# Deploy to the remote server

Deploys the current `origin/main` to the production pm2 process on your self-hosted server. One process serves every tool on one port: the home page at `/`, each tool at `/<tool>/` (Punch List's carries the sync API). Only deploys code that is **already committed and pushed**. Same flow as Zero's deploy-remote.

## Configuration

Server-side steps go through `scripts/remote.sh`, which loads these via the root `bin/remote-env.sh` from the environment or the root `.env.local` (run it with `bash`):

| Variable | Meaning | Default |
|---|---|---|
| `TOOLS_REMOTE_HOST` | ssh target (`user@host` or an `~/.ssh/config` alias) | **required** |
| `TOOLS_REMOTE_DIR` | the server's checkout, relative to its home dir or absolute (no `~`) | `harbingers-tools` |
| `TOOLS_REMOTE_PM2_NAME` | pm2 process to restart | `harbingers-tools` |
| `TOOLS_REMOTE_URL` | app URL, shown in the final report | — |

Run `bash .claude/skills/deploy-remote/scripts/remote.sh info` first to show where the deploy is headed. If it exits with "not configured", stop and tell the user which variables to add to `.env.local`. Do not guess a host.

## Steps

### 1. Preflight — verify local state is clean and pushed

Run these three checks in parallel:

```bash
git status --porcelain
git fetch origin main
git log --oneline origin/main..HEAD
```

Abort with a clear message if either:

- `git status --porcelain` is non-empty → "Working tree has uncommitted changes. Commit or stash before deploying." Show the files. Do not offer to stash automatically.
- `git log --oneline origin/main..HEAD` is non-empty → "Local branch is ahead of origin/main by N commits. Push before deploying." Show the unpushed commits.

Do not auto-commit or auto-push. Deploy means "things I have committed and pushed to my remote".

### 2. Show what will be deployed

Get the local origin SHA and the currently-deployed server SHA in parallel:

```bash
git rev-parse --short origin/main
git log -1 --format='%s' origin/main
bash .claude/skills/deploy-remote/scripts/remote.sh sha
```

Show a one-line summary:

```
Deploying <local-short-sha> "<subject>" → <host from info> (currently on <server-short-sha>)
```

If `local == server`, say "The server is already on origin/main — nothing to deploy." and stop.

If there are commits between them, list them with `git log --oneline <server-sha>..origin/main`.

Ask for confirmation before running the deploy command. Use AskUserQuestion with a "Deploy" / "Cancel" choice.

### 3. Deploy

After confirmation, run the deploy — one SSH command chaining `git pull --ff-only && npm ci && npm run build && pm2 restart <pm2-name>`:

```bash
bash .claude/skills/deploy-remote/scripts/remote.sh deploy
```

The `&&` chain ensures pm2 is only restarted on a successful build. If any step fails, surface the failing step clearly. The chain is capped at 20 minutes: exit 124 means a step hung and was killed, so pm2 was not restarted. Do not try to "fix" server state — report and stop.

### 4. Verify the process is healthy

```bash
bash .claude/skills/deploy-remote/scripts/remote.sh status
bash .claude/skills/deploy-remote/scripts/remote.sh health
```

Expect `online` and `{"ok":true,...}`. If `errored` or `stopped`, fetch the last 30 log lines with `remote.sh logs`.

### 5. Report

```
Deployed <short-sha> to <host>. harbingers-tools is online (N restarts). <TOOLS_REMOTE_URL>
```

## Notes

- **Schema migrations** run automatically on boot (`migrate()` in `apps/punch-list/server/index.mjs`, tracked with SQLite's `user_version`).
- **Database backups** come from the server's own cron running `npm run backup` (the one database: Punch List's data and Patchbay's rack). A deploy does not trigger one. To force one before a risky deploy: `bash .claude/skills/deploy-remote/scripts/remote.sh backup`.
- **Unreachable host**: override for one run with `TOOLS_REMOTE_HOST=<other>` in front of the command — a real env var wins over `.env.local`.
- **Branch**: deploys `origin/main`, which the server's checkout tracks.
