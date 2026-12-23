import { afterEach, describe, expect, it, vi } from 'vitest'
import { sampleData } from './family'
import { GhError, loadRemote, saveRemote } from './github'

const cfg = { owner: 'me', repo: 'kakeizu-data', token: 't', path: 'family.json', branch: 'main' }

function mockFetch(handler: (url: string, init?: RequestInit) => { status: number; body?: unknown }) {
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const r = handler(url, init)
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status })
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('GitHub 保存', () => {
  it('公開リポジトリには保存しない', async () => {
    mockFetch(() => ({ status: 200, body: { private: false } }))
    await expect(saveRemote(cfg, sampleData(), null)).rejects.toThrow(/公開/)
  })
  it('ファイルがまだ無ければ空として扱う', async () => {
    mockFetch((url) => (url.endsWith('/kakeizu-data') ? { status: 200, body: { private: true } } : { status: 404, body: {} }))
    expect(await loadRemote(cfg)).toEqual({ data: null, sha: null })
  })
  it('保存して読み戻せる（日本語も壊れない）', async () => {
    let stored: { content: string; sha: string } | null = null
    mockFetch((url, init) => {
      if (url.endsWith('/kakeizu-data')) return { status: 200, body: { private: true } }
      if (init?.method === 'PUT') {
        const b = JSON.parse(String(init.body))
        if (stored && b.sha !== stored.sha) return { status: 409, body: {} }
        stored = { content: b.content, sha: 'sha' + Math.random() }
        return { status: 200, body: { content: { sha: stored.sha } } }
      }
      return stored ? { status: 200, body: { content: stored.content, encoding: 'base64', sha: stored.sha } } : { status: 404, body: {} }
    })
    const sha = await saveRemote(cfg, sampleData(), null)
    const r = await loadRemote(cfg)
    expect(r.sha).toBe(sha)
    expect(r.data?.people[0].name).toBe('山田 一郎')
    // 古い sha で保存すると衝突になる
    await saveRemote(cfg, sampleData(), sha)
    await expect(saveRemote(cfg, sampleData(), sha)).rejects.toBeInstanceOf(GhError)
  })
  it('トークンが違えば分かりやすいエラー', async () => {
    mockFetch(() => ({ status: 401, body: {} }))
    await expect(loadRemote(cfg)).rejects.toThrow(/トークン/)
  })
})
