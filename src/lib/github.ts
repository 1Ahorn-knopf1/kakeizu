import type { FamilyData } from './types'
import { validate } from './family'

/** GitHub の非公開リポジトリにデータを置くための設定。トークンはこのブラウザの中だけに保存する */
export type GhConfig = {
  owner: string
  repo: string
  token: string
  path: string
  branch: string
}

export class GhError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

const API = 'https://api.github.com'

function headers(cfg: GhConfig): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${cfg.token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

const enc = (s: string) => encodeURIComponent(s)
const contentsUrl = (cfg: GhConfig) => `${API}/repos/${enc(cfg.owner)}/${enc(cfg.repo)}/contents/${cfg.path.split('/').map(enc).join('/')}`

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}
function fromBase64(b64: string): string {
  const bin = atob(b64.replace(/\n/g, ''))
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function explain(status: number): string {
  if (status === 401) return 'トークンが正しくないか、期限が切れています'
  if (status === 403) return 'トークンにこのリポジトリの「Contents：読み書き」の権限がありません'
  if (status === 404) return 'リポジトリが見つかりません（名前か、トークンの対象リポジトリを確認してください）'
  if (status === 409 || status === 422) return '他の端末で先に保存されています'
  return `GitHub との通信に失敗しました（${status}）`
}

/** リポジトリが存在し、非公開であることを確かめる。公開リポジトリには絶対に保存しない */
export async function checkRepo(cfg: GhConfig): Promise<void> {
  const r = await fetch(`${API}/repos/${enc(cfg.owner)}/${enc(cfg.repo)}`, { headers: headers(cfg) })
  if (!r.ok) throw new GhError(explain(r.status), r.status)
  const repo = (await r.json()) as { private?: boolean; permissions?: { push?: boolean } }
  if (repo.private !== true) throw new GhError('このリポジトリは公開（Public）です。家族の情報を守るため、非公開（Private）のリポジトリだけに保存します', 400)
}

export async function loadRemote(cfg: GhConfig): Promise<{ data: FamilyData | null; sha: string | null }> {
  await checkRepo(cfg)
  const r = await fetch(`${contentsUrl(cfg)}?ref=${enc(cfg.branch)}`, { headers: headers(cfg), cache: 'no-store' })
  if (r.status === 404) return { data: null, sha: null }
  if (!r.ok) throw new GhError(explain(r.status), r.status)
  const j = (await r.json()) as { content?: string; sha: string; encoding?: string; download_url?: string }
  let text: string
  if (j.content && j.encoding === 'base64') text = fromBase64(j.content)
  else {
    const raw = await fetch(`${contentsUrl(cfg)}?ref=${enc(cfg.branch)}`, { headers: { ...headers(cfg), Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' })
    if (!raw.ok) throw new GhError(explain(raw.status), raw.status)
    text = await raw.text()
  }
  const data = validate(JSON.parse(text))
  if (!data) throw new GhError('GitHub にあるデータの形式が正しくありません', 400)
  return { data, sha: j.sha }
}

export async function saveRemote(cfg: GhConfig, data: FamilyData, sha: string | null): Promise<string> {
  await checkRepo(cfg)
  const body: Record<string, string> = {
    message: `家系図を更新 ${new Date().toLocaleString('ja-JP')}`,
    content: toBase64(JSON.stringify(data, null, 2) + '\n'),
    branch: cfg.branch,
  }
  if (sha) body.sha = sha
  const r = await fetch(contentsUrl(cfg), { method: 'PUT', headers: { ...headers(cfg), 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new GhError(explain(r.status), r.status)
  const j = (await r.json()) as { content: { sha: string } }
  return j.content.sha
}

export const __test = { toBase64, fromBase64 }
