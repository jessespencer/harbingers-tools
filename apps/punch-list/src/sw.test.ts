import { beforeEach, describe, expect, it, vi } from 'vitest'
// the worker itself, run below with fake browser globals: one source, no mirrored copy
import swSource from '../public/sw.js?raw'
import { loadedUrls } from './registerSW'

type Handler = (event: unknown) => void
type Kind = 'page' | 'asset' | 'static' | null
interface Worker {
  route: (href: string, scope: string, method: string) => Kind
  assetsIn: (html: string, scope: string) => Set<string>
  on: Record<string, Handler>
}

/** A response as our own server sends it (type 'basic', which a plain Response isn't). */
function basic(res: Response): Response {
  const clone = res.clone.bind(res)
  Object.defineProperty(res, 'type', { value: 'basic' })
  res.clone = () => basic(clone())
  return res
}

function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>()
  const key = (r: string | { url: string }) => (typeof r === 'string' ? r : r.url)
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map())
    const m = stores.get(name)!
    return {
      match: async (r: string | { url: string }) => m.get(key(r))?.clone(),
      put: async (r: string | { url: string }, res: Response) => void m.set(key(r), res),
      delete: async (r: string | { url: string }) => m.delete(key(r)),
    }
  }
  return {
    stores,
    api: {
      open,
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
    },
  }
}

function loadWorker(scope: string, fetchImpl: (input: unknown) => Promise<Response>) {
  const on: Record<string, Handler> = {}
  const self = {
    registration: { scope },
    addEventListener: (type: string, fn: Handler) => (on[type] = fn),
    skipWaiting: () => Promise.resolve(),
    clients: { claim: () => Promise.resolve() },
  }
  const c = fakeCaches()
  const run = new Function('self', 'caches', 'fetch', `${swSource}\nreturn { route, assetsIn }`)
  const api = run(self, c.api, fetchImpl) as Omit<Worker, 'on'>
  return { ...api, on, stores: c.stores }
}

function fetchEvent(url: string, method = 'GET') {
  const waits: Promise<unknown>[] = []
  let response: Promise<Response> | undefined
  return {
    request: { url, method },
    respondWith: (p: Promise<Response>) => (response = p),
    waitUntil: (p: Promise<unknown>) => void waits.push(p),
    get response() { return response },
    settled: () => Promise.all(waits),
  }
}

const PUBLIC = 'https://tools.weareharbingers.com/punch-list/'
const SELF_HOSTED = 'http://pi.local:4050/'

describe('service worker route()', () => {
  const { route } = loadWorker(PUBLIC, vi.fn())

  it('treats the base and index.html as the app page, ignoring the query', () => {
    expect(route(PUBLIC, PUBLIC, 'GET')).toBe('page')
    expect(route(`${PUBLIC}index.html`, PUBLIC, 'GET')).toBe('page')
    expect(route(`${PUBLIC}?nosw`, PUBLIC, 'GET')).toBe('page')
  })

  it('serves hashed assets cache-first and its own icons, manifest and seed art stale-while-revalidate', () => {
    expect(route(`${PUBLIC}assets/index-abc123.js`, PUBLIC, 'GET')).toBe('asset')
    expect(route(`${PUBLIC}assets/space-grotesk-latin.woff2`, PUBLIC, 'GET')).toBe('asset')
    expect(route(`${PUBLIC}icon-192.png`, PUBLIC, 'GET')).toBe('static')
    expect(route(`${PUBLIC}manifest.webmanifest`, PUBLIC, 'GET')).toBe('static')
    expect(route(`${PUBLIC}seed/0d03cf50.webp`, PUBLIC, 'GET')).toBe('static')
  })

  it('leaves other tools on the same origin alone', () => {
    expect(route('https://tools.weareharbingers.com/patchbay/', PUBLIC, 'GET')).toBeNull()
    expect(route('https://tools.weareharbingers.com/patchbay/assets/index-abc.js', PUBLIC, 'GET')).toBeNull()
    expect(route('https://tools.weareharbingers.com/punch-list', PUBLIC, 'GET')).toBeNull()
  })

  it('never handles the sync API, other tools or unknown paths when the scope is /', () => {
    expect(route(SELF_HOSTED, SELF_HOSTED, 'GET')).toBe('page')
    expect(route(`${SELF_HOSTED}assets/index-abc.js`, SELF_HOSTED, 'GET')).toBe('asset')
    expect(route(`${SELF_HOSTED}api/state`, SELF_HOSTED, 'GET')).toBeNull()
    expect(route(`${SELF_HOSTED}api/images/1234`, SELF_HOSTED, 'GET')).toBeNull()
    expect(route(`${SELF_HOSTED}patchbay/`, SELF_HOSTED, 'GET')).toBeNull()
    expect(route(`${SELF_HOSTED}patchbay/assets/index-abc.js`, SELF_HOSTED, 'GET')).toBeNull()
    expect(route(`${SELF_HOSTED}sw.js`, SELF_HOSTED, 'GET')).toBeNull()
    expect(route(`${SELF_HOSTED}something-else`, SELF_HOSTED, 'GET')).toBeNull()
  })

  it('ignores other origins and anything but GET', () => {
    expect(route('https://fonts.gstatic.com/s/font.woff2', PUBLIC, 'GET')).toBeNull()
    expect(route('https://evil.example/punch-list/assets/x.js', PUBLIC, 'GET')).toBeNull()
    expect(route(`${PUBLIC}assets/index-abc.js`, PUBLIC, 'POST')).toBeNull()
    expect(route(`${SELF_HOSTED}api/state`, SELF_HOSTED, 'PUT')).toBeNull()
  })
})

describe('service worker assetsIn()', () => {
  it('finds the scripts, styles and preloads a built page links to, and nothing else', () => {
    const { assetsIn } = loadWorker(PUBLIC, vi.fn())
    const html = `<link rel="icon" href="/punch-list/favicon.svg">
      <script type="module" crossorigin src="/punch-list/assets/index-AAA.js"></script>
      <link rel="modulepreload" href="/punch-list/assets/vendor-BBB.js">
      <link rel="stylesheet" crossorigin href="/punch-list/assets/index-CCC.css">
      <link href="https://fonts.googleapis.com/css2?family=X" rel="stylesheet">`
    expect([...assetsIn(html, PUBLIC)]).toEqual([
      `${PUBLIC}assets/index-AAA.js`,
      `${PUBLIC}assets/vendor-BBB.js`,
      `${PUBLIC}assets/index-CCC.css`,
    ])
  })
})

describe('service worker fetch handling', () => {
  let net: ReturnType<typeof vi.fn<(input: unknown) => Promise<Response>>>
  beforeEach(() => {
    net = vi.fn<(input: unknown) => Promise<Response>>()
  })

  it('does not answer API, other tools, other origins or non-GET requests', () => {
    const sw = loadWorker(SELF_HOSTED, net)
    for (const [url, method] of [
      [`${SELF_HOSTED}api/state`, 'GET'],
      [`${SELF_HOSTED}api/state`, 'PUT'],
      [`${SELF_HOSTED}patchbay/`, 'GET'],
      ['https://fonts.gstatic.com/x.woff2', 'GET'],
      [`${SELF_HOSTED}assets/index.js`, 'POST'],
    ]) {
      const e = fetchEvent(url, method)
      sw.on.fetch(e)
      expect(e.response, url).toBeUndefined()
    }
    expect(net).not.toHaveBeenCalled()
  })

  it('opens the cached app when the network is down, and the fresh one when it is up', async () => {
    const sw = loadWorker(PUBLIC, net)
    net.mockResolvedValueOnce(basic(new Response('<p>v1</p>')))
    const online = fetchEvent(PUBLIC)
    sw.on.fetch(online)
    expect(await (await online.response!).text()).toBe('<p>v1</p>')
    await online.settled()

    net.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const offline = fetchEvent(PUBLIC)
    sw.on.fetch(offline)
    expect(await (await offline.response!).text()).toBe('<p>v1</p>')
  })

  it('replaces the cached app on a deploy and drops the assets only the old one used', async () => {
    const sw = loadWorker(PUBLIC, net)
    const cache = () => sw.stores.get('punch-list-v1')!
    const page = (js: string) => basic(new Response(`<script src="/punch-list/assets/${js}"></script>`))

    net.mockResolvedValueOnce(page('index-OLD.js'))
    let e = fetchEvent(PUBLIC)
    sw.on.fetch(e)
    await (await e.response!).text()
    await e.settled()

    net.mockResolvedValueOnce(basic(new Response('old code')))
    e = fetchEvent(`${PUBLIC}assets/index-OLD.js`)
    sw.on.fetch(e)
    await e.response
    net.mockResolvedValueOnce(basic(new Response('font')))
    e = fetchEvent(`${PUBLIC}assets/font-AAA.woff2`)
    sw.on.fetch(e)
    await e.response
    expect(cache().has(`${PUBLIC}assets/index-OLD.js`)).toBe(true)

    net.mockResolvedValueOnce(page('index-NEW.js'))
    e = fetchEvent(PUBLIC)
    sw.on.fetch(e)
    expect(await (await e.response!).text()).toContain('index-NEW.js')
    await e.settled()
    expect(cache().has(`${PUBLIC}assets/index-OLD.js`)).toBe(false)
    expect(cache().has(`${PUBLIC}assets/font-AAA.woff2`)).toBe(true) // not linked from the page, so kept
    expect(await cache().get(PUBLIC)!.clone().text()).toContain('index-NEW.js')
  })

  it('serves hashed assets from the cache without asking the network again', async () => {
    const sw = loadWorker(PUBLIC, net)
    net.mockResolvedValueOnce(basic(new Response('code')))
    let e = fetchEvent(`${PUBLIC}assets/index-AAA.js`)
    sw.on.fetch(e)
    await e.response
    e = fetchEvent(`${PUBLIC}assets/index-AAA.js`)
    sw.on.fetch(e)
    expect(await (await e.response!).text()).toBe('code')
    expect(net).toHaveBeenCalledTimes(1)
  })

  it('does not cache an error page as the app', async () => {
    const sw = loadWorker(PUBLIC, net)
    net.mockResolvedValueOnce(basic(new Response('down', { status: 503 })))
    const e = fetchEvent(PUBLIC)
    sw.on.fetch(e)
    expect((await e.response!).status).toBe(503) // nothing cached yet to fall back to
    await e.settled()
    expect(sw.stores.get('punch-list-v1')?.has(PUBLIC)).toBeFalsy()
  })
})

describe('loadedUrls()', () => {
  it('keeps only this app’s same-origin URLs, once each', () => {
    const origin = 'https://tools.weareharbingers.com'
    expect(
      loadedUrls('/punch-list/', origin, [
        `${origin}/punch-list/assets/index-AAA.js`,
        `${origin}/punch-list/assets/index-AAA.js`,
        `${origin}/patchbay/assets/x.js`,
        'https://fonts.gstatic.com/x.woff2',
      ]),
    ).toEqual([`${origin}/punch-list/assets/index-AAA.js`])
  })
})
