import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Each test loads the sync engine fresh against a stand-in localStorage and fetch.
function fakeStorage(seed: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(seed))
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v) },
    removeItem: (k: string) => { data.delete(k) },
  }
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

async function load(meta: { version: number; dirty?: boolean }) {
  vi.stubGlobal('localStorage', fakeStorage({ 'punch-list-sync': JSON.stringify({ version: meta.version, dirty: !!meta.dirty, clientId: 'c1', lastSyncedAt: null }) }))
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: () => {} })
  vi.stubGlobal('window', { addEventListener: () => {} })
  return import('./sync')
}

type Call = [string, RequestInit | undefined]
const puts = (fetchMock: { mock: { calls: unknown[][] } }) =>
  (fetchMock.mock.calls as Call[]).filter(([, init]) => init?.method === 'PUT')
const baseVersions = (fetchMock: { mock: { calls: unknown[][] } }) =>
  puts(fetchMock).map(([, init]) => JSON.parse(String(init?.body)).baseVersion)

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('sync after a server reset', () => {
  it('re-seeds an empty server from local data and leaves Saving', async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        const body = JSON.parse(String(init.body))
        return body.baseVersion === 0
          ? json(200, { version: 1, updatedAt: '2026-01-01T00:00:00Z' })
          : json(409, { error: 'conflict', version: 0, updatedAt: null, data: null })
      }
      return json(200, { version: 0, updatedAt: null, data: null })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { useSync, pull } = await load({ version: 7 })

    await pull()
    await vi.advanceTimersByTimeAsync(50)

    expect(baseVersions(fetchMock)).toEqual([0])
    expect(useSync.getState().status).toBe('synced')
    expect(useSync.getState().dirty).toBe(false)
  })

  it('treats a 409 with null data as a reset and retries from version 0', async () => {
    let first = true
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== 'PUT') return json(200, { version: 7, updatedAt: null, unchanged: true })
      if (first) { first = false; return json(409, { error: 'conflict', version: 0, updatedAt: null, data: null }) }
      return json(200, { version: 1, updatedAt: '2026-01-01T00:00:00Z' })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { useSync, pull } = await load({ version: 7, dirty: true })

    await pull()
    await vi.advanceTimersByTimeAsync(50)

    expect(baseVersions(fetchMock)).toEqual([7, 0])
    expect(useSync.getState().status).toBe('synced')
  })

  it('does not reset when the server still has newer data', async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') return json(409, { error: 'conflict', version: 9, updatedAt: null, data: { projects: [], inProgressWeight: 0.5 } })
      return json(200, { version: 7, updatedAt: null, unchanged: true })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { useSync, pull } = await load({ version: 7, dirty: true })

    await pull()
    await vi.advanceTimersByTimeAsync(50)

    expect(baseVersions(fetchMock)).toEqual([7])
    expect(useSync.getState().status).toBe('conflict')
  })
})

describe('server rejections', () => {
  async function dirtyPush(status: number, body: unknown) {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? json(status, body) : json(200, { version: 7, updatedAt: null, unchanged: true }))
    vi.stubGlobal('fetch', fetchMock)
    const sync = await load({ version: 7, dirty: true })
    await sync.pull()
    await vi.advanceTimersByTimeAsync(50)
    return { fetchMock, ...sync }
  }

  it('shows the server message on a 413 and sets no retry timer', async () => {
    const { fetchMock, useSync } = await dirtyPush(413, { error: 'Payload too large' })
    expect(useSync.getState().status).toBe('error')
    expect(useSync.getState().errorMessage).toBe('Payload too large')
    expect(puts(fetchMock)).toHaveLength(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('falls back to a generic message when the body has no error', async () => {
    const { useSync } = await dirtyPush(415, {})
    expect(useSync.getState().errorMessage).toBe('The sync server rejected this save (415)')
  })

  it('does not retry on the next poll after a 4xx', async () => {
    const { fetchMock, pull, useSync } = await dirtyPush(413, { error: 'Payload too large' })
    await pull()
    await vi.advanceTimersByTimeAsync(50)
    expect(puts(fetchMock)).toHaveLength(1)
    expect(useSync.getState().status).toBe('error')
  })

  it('stays Offline on a 500 and keeps retrying', async () => {
    const { fetchMock, pull, useSync } = await dirtyPush(500, { error: 'boom' })
    expect(useSync.getState().status).toBe('offline')
    await pull()
    await vi.advanceTimersByTimeAsync(50)
    expect(puts(fetchMock)).toHaveLength(2)
  })
})

describe('requests', () => {
  it('sends content-type: application/json on PUT', async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? json(200, { version: 8, updatedAt: null }) : json(200, { version: 7, updatedAt: null, unchanged: true }))
    vi.stubGlobal('fetch', fetchMock)
    const { pull } = await load({ version: 7, dirty: true })
    await pull()
    await vi.advanceTimersByTimeAsync(50)
    const init = puts(fetchMock)[0][1]
    expect((init?.headers as Record<string, string>)['content-type']).toBe('application/json')
  })
})
