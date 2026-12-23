import type { FamilyData, Person } from './types'
import { validate } from './family'

/**
 * 閲覧専用の共有リンク。
 * 家系図のデータはリンクの「#」より後ろに入れる。この部分はブラウザの外（GitHub のサーバー）には送られない。
 * 合言葉を付けると AES-GCM で暗号化し、合言葉を知らない人には読めない。
 */

export type ShareScope = {
  /** 全体か、選んだ人を中心にするか */
  mode: 'all' | 'around'
  center: string
  /** 何親等まで（血のつながりの段数） */
  degree: number
  /** 含めた人の配偶者も入れる */
  spouses: boolean
  events: boolean
  memo: boolean
  /** 手で外した人 */
  excluded: string[]
}

/** 親子の段数（親等）を数える */
export function degreesFrom(people: Person[], center: string): Map<string, number> {
  const dist = new Map<string, number>([[center, 0]])
  const q = [center]
  while (q.length) {
    const id = q.shift()!
    const me = people.find((p) => p.id === id)
    if (!me) continue
    const next = [...me.parents, ...people.filter((p) => p.parents.includes(id)).map((p) => p.id)]
    next.forEach((n) => {
      if (!dist.has(n)) {
        dist.set(n, dist.get(id)! + 1)
        q.push(n)
      }
    })
  }
  return dist
}

/** 共有する人の一覧（手で外す前） */
export function candidates(data: FamilyData, s: ShareScope): Person[] {
  if (s.mode === 'all') return data.people
  const dist = degreesFrom(data.people, s.center)
  const ids = new Set([...dist].filter(([, d]) => d <= s.degree).map(([id]) => id))
  if (s.spouses) data.people.forEach((p) => p.spouse && ids.has(p.id) && ids.add(p.spouse))
  return data.people.filter((p) => ids.has(p.id))
}

export function buildSubset(data: FamilyData, s: ShareScope): FamilyData {
  const keep = new Set(candidates(data, s).map((p) => p.id).filter((id) => !s.excluded.includes(id)))
  const people = data.people
    .filter((p) => keep.has(p.id))
    .map((p) => ({ ...p, parents: p.parents.filter((q) => keep.has(q)), spouse: p.spouse && keep.has(p.spouse) ? p.spouse : null, memo: s.memo ? p.memo : undefined }))
  const houses = data.houses.map((h) => ({ ...h, members: h.members.filter((id) => keep.has(id)) })).filter((h) => h.members.length)
  const houseIds = new Set(houses.map((h) => h.id))
  const events = s.events ? data.events.filter((e) => (e.kind === 'person' ? keep.has(e.target) : houseIds.has(e.target))) : []
  return { version: 1, updatedAt: new Date().toISOString(), people, houses, events }
}

/* ---------- 圧縮・暗号化 ---------- */

const b64u = (bytes: Uint8Array) => {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const unb64u = (s: string) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}
const canZip = () => typeof CompressionStream !== 'undefined'

async function keyFrom(pass: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: 210000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

/** データを共有用の文字列にする。形式：s1.<z|n>.<p|e>.<本体> */
export async function encodeShare(data: FamilyData, pass: string): Promise<string> {
  let bytes: Uint8Array = new TextEncoder().encode(JSON.stringify(data))
  const z = canZip()
  if (z) bytes = await pipe(bytes, new CompressionStream('deflate-raw'))
  if (!pass) return `s1.${z ? 'z' : 'n'}.p.${b64u(bytes)}`
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const enc = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(pass, salt), bytes as BufferSource))
  const all = new Uint8Array(salt.length + iv.length + enc.length)
  all.set(salt)
  all.set(iv, 16)
  all.set(enc, 28)
  return `s1.${z ? 'z' : 'n'}.e.${b64u(all)}`
}

export const needsPass = (token: string) => token.split('.')[2] === 'e'

export class WrongPass extends Error {}

export async function decodeShare(token: string, pass = ''): Promise<FamilyData> {
  const [v, z, e, body] = token.split('.')
  if (v !== 's1' || !body) throw new Error('リンクの形式が正しくありません（途中で切れているかもしれません）')
  let bytes: Uint8Array = unb64u(body)
  if (e === 'e') {
    try {
      bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(16, 28) as BufferSource }, await keyFrom(pass, bytes.subarray(0, 16)), bytes.subarray(28) as BufferSource))
    } catch {
      throw new WrongPass('合言葉が違います')
    }
  }
  if (z === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'))
  const d = validate(JSON.parse(new TextDecoder().decode(bytes)))
  if (!d) throw new Error('リンクの中身を読み取れませんでした')
  return d
}

export function shareTokenFromHash(hash: string): string | null {
  const m = /[#&]share=([A-Za-z0-9._-]+)/.exec(hash)
  return m ? m[1] : null
}
