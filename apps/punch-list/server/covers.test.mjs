// npm run test:server
import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { openDb, makeStore, makeApi } from './index.mjs'
import { fetchCover, isReleaseLink } from './covers.mjs'

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])

/** A fake internet: url → Response (or a function making one). Records what was fetched. */
function fakeWeb(routes) {
  const seen = []
  const impl = async (url) => {
    seen.push(url)
    const r = routes[url]
    if (!r) return new Response('nope', { status: 404 })
    return typeof r === 'function' ? r() : r.clone()
  }
  return { impl, seen }
}
const json = (o) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } })
const image = (type = 'image/jpeg', bytes = JPEG) => new Response(bytes, { headers: { 'content-type': type } })
const redirect = (to) => new Response(null, { status: 302, headers: { location: to } })

const ALBUM = 'https://open.spotify.com/album/abc123?si=xyz'
const OEMBED = `https://open.spotify.com/oembed?url=${encodeURIComponent('https://open.spotify.com/album/abc123')}`

test('only Spotify, Bandcamp and Apple Music links over https are accepted', () => {
  assert.ok(isReleaseLink(ALBUM))
  assert.ok(isReleaseLink('https://harbingers.bandcamp.com/album/x'))
  assert.ok(isReleaseLink('https://music.apple.com/us/album/x/1'))
  for (const bad of ['http://open.spotify.com/album/a', 'https://open.spotify.com.evil.com/a', 'https://evilbandcamp.com/a',
    'https://localhost/a', 'https://192.168.1.1/a', 'https://open.spotify.com:8443/a', 'file:///etc/passwd', 'nonsense']) {
    assert.equal(isReleaseLink(bad), false, bad)
  }
})

test('Spotify: reads the cover from oEmbed, dropping tracking params', async () => {
  const web = fakeWeb({ [OEMBED]: json({ thumbnail_url: 'https://i.scdn.co/image/cover' }), 'https://i.scdn.co/image/cover': image() })
  const c = await fetchCover(ALBUM, web.impl)
  assert.equal(c.mime, 'image/jpeg')
  assert.deepEqual([...c.bytes], [...JPEG])
  assert.deepEqual(web.seen, [OEMBED, 'https://i.scdn.co/image/cover'])
})

test('Bandcamp: reads og:image from the page', async () => {
  const page = 'https://harbingers.bandcamp.com/album/x'
  const web = fakeWeb({
    [page]: new Response('<html><head><meta property="og:image" content="https://f4.bcbits.com/img/a1_10.jpg"></head></html>'),
    'https://f4.bcbits.com/img/a1_10.jpg': image('image/png'),
  })
  assert.equal((await fetchCover(page, web.impl)).mime, 'image/png')
})

test('a cover that points anywhere else is refused, even via redirect', async () => {
  const web = fakeWeb({ [OEMBED]: json({ thumbnail_url: 'https://169.254.169.254/latest' }) })
  await assert.rejects(fetchCover(ALBUM, web.impl), /Not a link we can read/)
  const web2 = fakeWeb({ [OEMBED]: json({ thumbnail_url: 'https://i.scdn.co/image/c' }), 'https://i.scdn.co/image/c': redirect('http://127.0.0.1:4050/api/state') })
  await assert.rejects(fetchCover(ALBUM, web2.impl), /Not a link we can read/)
  assert.ok(!web2.seen.some((u) => u.includes('127.0.0.1')))
})

test('non-image and oversized covers are refused', async () => {
  const svg = fakeWeb({ [OEMBED]: json({ thumbnail_url: 'https://i.scdn.co/x' }), 'https://i.scdn.co/x': image('image/svg+xml', Buffer.from('<svg/>')) })
  await assert.rejects(fetchCover(ALBUM, svg.impl), /JPEG, PNG or WebP/)
  const big = fakeWeb({ [OEMBED]: json({ thumbnail_url: 'https://i.scdn.co/x' }), 'https://i.scdn.co/x': () => image('image/jpeg', Buffer.alloc(6 * 1024 * 1024)) })
  await assert.rejects(fetchCover(ALBUM, big.impl), /Too large/)
})

test('a body with no content-length is cut off as it streams, not read to the end', async () => {
  let pulled = 0
  let cancelled = false
  // an endless image: buffering it whole would never finish
  const endless = () => new Response(new ReadableStream({
    pull(c) { pulled++; c.enqueue(new Uint8Array(64 * 1024)) },
    cancel() { cancelled = true },
  }), { headers: { 'content-type': 'image/jpeg' } })
  const web = fakeWeb({ [OEMBED]: json({ thumbnail_url: 'https://i.scdn.co/x' }), 'https://i.scdn.co/x': endless })
  await assert.rejects(fetchCover(ALBUM, web.impl), /Too large/)
  assert.ok(cancelled)
  assert.ok(pulled * 64 * 1024 <= 6 * 1024 * 1024, `read ${pulled} chunks`)
})

async function withServer(fn, fetchImpl) {
  const store = makeStore(openDb(':memory:'))
  const api = makeApi(store, { fetch: fetchImpl })
  const server = http.createServer((req, res) => api(req, res, new URL(req.url, 'http://x')))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  try { await fn(`http://127.0.0.1:${server.address().port}`) } finally { server.close() }
}
const post = (base, body) => fetch(`${base}/api/covers`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

test('POST /api/covers stores the cover as artwork', async () => {
  const web = fakeWeb({ [OEMBED]: json({ thumbnail_url: 'https://i.scdn.co/image/cover' }), 'https://i.scdn.co/image/cover': image() })
  await withServer(async (base) => {
    const r = await post(base, { url: ALBUM })
    assert.equal(r.status, 201)
    const { url } = await r.json()
    const img = await fetch(base + url)
    assert.equal(img.headers.get('content-type'), 'image/jpeg')
    assert.deepEqual([...Buffer.from(await img.arrayBuffer())], [...JPEG])
  }, web.impl)
})

test('POST /api/covers explains what went wrong', async () => {
  const web = fakeWeb({})
  await withServer(async (base) => {
    const bad = await post(base, { url: 'https://example.com/x' })
    assert.equal(bad.status, 400)
    assert.match((await bad.json()).error, /Spotify, Bandcamp or Apple Music/)
    assert.equal((await post(base, {})).status, 400)
    const missing = await post(base, { url: ALBUM })
    assert.equal(missing.status, 502)
    assert.match((await missing.json()).error, /Couldn’t find a release/)
  }, web.impl)
})

test('POST /api/covers only takes JSON, so another site can’t send it a text/plain form post', async () => {
  const web = fakeWeb({})
  await withServer(async (base) => {
    const r = await fetch(`${base}/api/covers`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ url: ALBUM }) })
    assert.equal(r.status, 415)
    assert.deepEqual(web.seen, [])
  }, web.impl)
})
