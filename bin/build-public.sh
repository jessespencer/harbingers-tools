#!/usr/bin/env bash
# Public, browser-only build of every tool for Cloudflare (wrangler.jsonc):
# sync off (localStorage only, no /api), Punch List under /punch-list/.
# Assembles dist-public/<tool>/. The Pi build (`npm run build`) is untouched,
# but this writes the same apps/*/dist, so rebuild before deploying to the Pi.
set -euo pipefail
cd "$(dirname "$0")/.."

export VITE_SYNC=off
export VITE_PUNCH_LIST_BASE=/punch-list/

npm run build -w punch-list
npm run build -w patchbay

rm -rf dist-public
mkdir -p dist-public
cp -R apps/punch-list/dist dist-public/punch-list
cp -R apps/patchbay/dist dist-public/patchbay

# hash routing, so any unknown path under a tool just opens that tool
for tool in punch-list patchbay; do cp "dist-public/$tool/index.html" "dist-public/$tool/404.html"; done

cp apps/punch-list/THIRD_PARTY_NOTICES.md dist-public/punch-list/THIRD_PARTY_NOTICES.md

# Security + caching headers (Workers static assets read _headers; matching rules
# are all applied and repeated headers are comma-joined). Only frame-ancestors is
# in the CSP: both apps have an inline theme script, so no script-src yet. The
# immutable rules cover only hashed assets/ files, never sw.js or index.html.
cat > dist-public/_headers <<'H'
/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Content-Security-Policy: frame-ancestors 'none'
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/punch-list/sw.js
  Cache-Control: no-cache

/punch-list/assets/*
  Cache-Control: public, max-age=31536000, immutable

/patchbay/assets/*
  Cache-Control: public, max-age=31536000, immutable
H

# the tools are listed on the marketing site
cat > dist-public/_redirects <<'R'
/ https://weareharbingers.com/tools 302
R
cat > dist-public/404.html <<'H'
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found · Harbingers tools</title>
<style>:root{color-scheme:light dark;--bg:#f2efe9;--text:#131110;--muted:#5c5650}@media (prefers-color-scheme:dark){:root{--bg:#131110;--text:#f2efe9;--muted:#a8a097}}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,sans-serif;padding:16px}a{color:inherit}p{color:var(--muted)}</style></head>
<body><main><h1>Nothing here</h1><p>See the tools at <a href="https://weareharbingers.com/tools">weareharbingers.com/tools</a>.</p></main></body></html>
H
echo "dist-public ready"
