# Security

## Punch List has no login — read this before exposing it

The public browser-only version at tools.weareharbingers.com has no server at all, so this section applies only to self-hosting.

Punch List is a single-user, self-hosted app with **no authentication**. Anyone who can reach the server over the network can read and change every board on it. That's deliberate: the network is the security boundary, the same as [Zero](https://github.com/jessespencer/zero-budget).

- Run it on your own machine, your home network, or a private network like Tailscale.
- **Never port-forward it to the public internet.** If you need access from outside your network, put an authentication layer in front of it: Tailscale, Cloudflare Access, or a reverse proxy with authentication.

The server does add some protection against a malicious website reaching a LAN instance from a browser on your network: it only answers to known Host names (against DNS rebinding), and refuses writes whose Origin is another site. That narrows the cross-site risk. It is not a login, so it doesn't replace the network boundary above.

## Your data stays out of this repo

Your boards live in a SQLite file outside the code (`PUNCH_DB_PATH`, e.g. `~/.local/share/punch-list/punch-list.db`) and in each browser's own storage. `.env.local`, `data/` and `backups/` are git-ignored. The sample boards that ship in `src/seed.json` are Harbingers’ own records, included as an example; they contain no private data.

## Reporting a vulnerability

Please report security problems **privately**, not in a public issue: open this repository's **Security** tab and choose **Report a vulnerability**. Include what you found, how to reproduce it, and what an attacker could do with it.

In scope: anything that lets someone without network access to an instance read or change its data; cross-site scripting (for example through an imported backup, project or song name, or note); path traversal in the server's static file handling; a dependency vulnerability that's actually reachable.

Out of scope: anything that needs network access to the instance, since it has no login by design.
