import { emptyData, validate } from './family'
import type { GhConfig } from './github'
import type { FamilyData } from './types'

/** このブラウザの中だけに保存する（外部には送らない） */
const K_DATA = 'kakeizu:data'
const K_GH = 'kakeizu:github'
const K_SYNC = 'kakeizu:sync'

export type SyncMeta = { sha: string | null; dirty: boolean; lastSyncedAt: string | null }

function read<T>(key: string): T | null {
  try {
    const s = localStorage.getItem(key)
    return s ? (JSON.parse(s) as T) : null
  } catch {
    return null
  }
}
function write(key: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(v))
  } catch {
    /* 保存できない環境では何もしない */
  }
}

export const loadLocal = (): FamilyData => validate(read(K_DATA)) ?? emptyData()
export const saveLocal = (d: FamilyData) => write(K_DATA, d)
export const loadGh = (): GhConfig | null => read<GhConfig>(K_GH)
export const saveGh = (c: GhConfig | null) => write(K_GH, c)
export const loadSync = (): SyncMeta => read<SyncMeta>(K_SYNC) ?? { sha: null, dirty: false, lastSyncedAt: null }
export const saveSync = (m: SyncMeta) => write(K_SYNC, m)

/** このブラウザから家系図のデータと GitHub の設定を消す（GitHub 上のデータは消えない） */
export function clearAllLocal() {
  write(K_DATA, null)
  write(K_GH, null)
  write(K_SYNC, null)
}
