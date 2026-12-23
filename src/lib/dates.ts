import type { Person, YMD } from './types'

const ERAS: [number, string, number][] = [
  [20190501, '令和', 2018],
  [19890108, '平成', 1988],
  [19261225, '昭和', 1925],
  [19120730, '大正', 1911],
  [0, '明治', 1867],
]

/** その日付の和暦（例：平成15年）。改元日は日付で判定する */
export function eraAt(y: number, m: number, d: number): string {
  const v = y * 10000 + m * 100 + d
  for (const [start, name, offset] of ERAS) {
    if (v >= start) {
      const n = y - offset
      return name + (n === 1 ? '元' : n) + '年'
    }
  }
  return ''
}

/** 西暦の年に対応する和暦。改元のあった年は両方（例：平成31年／令和元年） */
export function yearEra(y: number): string {
  const a = eraAt(y, 1, 1)
  const b = eraAt(y, 12, 31)
  return a === b ? a : `${a}／${b}`
}

const ETO = '子丑寅卯辰巳午未申酉戌亥'
const ETO_READ = ['ねずみ', 'うし', 'とら', 'うさぎ', 'たつ', 'へび', 'うま', 'ひつじ', 'さる', 'とり', 'いぬ', 'いのしし']

export function etoIndex(y: number): number {
  return (((y - 4) % 12) + 12) % 12
}
export function etoChar(y: number): string {
  return ETO[etoIndex(y)]
}
export function etoFull(y: number): string {
  const i = etoIndex(y)
  return `${ETO[i]}（${ETO_READ[i]}）`
}

export function parseDate(s: string | undefined | null): YMD | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '')
  if (!m) return null
  const r = { y: +m[1], m: +m[2], d: +m[3] }
  if (r.m < 1 || r.m > 12 || r.d < 1 || r.d > 31) return null
  return r
}

export function toISO(d: YMD): string {
  return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
}

export function today(): YMD {
  const t = new Date()
  return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() }
}

export function fmt(d: YMD): string {
  return `${d.y}/${d.m}/${d.d}`
}

/** その日付での満年齢。生まれる前なら null */
export function ageOn(p: Pick<Person, 'y' | 'm' | 'd' | 'approx'>, on: YMD): number | null {
  if (p.y === undefined || on.y < p.y) return null
  if (p.approx || !p.m || !p.d) return on.y - p.y
  const before = on.m < p.m || (on.m === p.m && on.d < p.d)
  const a = on.y - p.y - (before ? 1 : 0)
  return a < 0 ? null : a
}

/** 年を指定したときの年齢（その年の誕生日を迎えた後） */
export function ageInYear(p: Pick<Person, 'y' | 'approx'>, year: number): string {
  if (p.y === undefined) return '年齢不明'
  if (year < p.y) return '誕生前'
  return (p.approx ? '約' : '') + (year - p.y) + '歳'
}

export function ageLabelOn(p: Pick<Person, 'y' | 'm' | 'd' | 'approx'>, on: YMD): string {
  if (p.y === undefined) return '年齢不明'
  const a = ageOn(p, on)
  if (a === null) return '誕生前'
  // 0歳は月齢も出す
  if (a === 0 && !p.approx && p.m && p.d) {
    const mo = (on.y - p.y) * 12 + (on.m - p.m) - (on.d < p.d ? 1 : 0)
    return `0歳${mo}か月`
  }
  return (p.approx ? '約' : '') + a + '歳'
}

/** 命日のあとかどうか（その年・その日で） */
export function afterDeath(p: Pick<Person, 'death'>, on: YMD | number): boolean {
  const dt = p.death
  if (!dt || dt.y === undefined) return false
  if (typeof on === 'number') return on > dt.y
  if (on.y !== dt.y) return on.y > dt.y
  if (!dt.m || !dt.d) return false
  return on.m > dt.m || (on.m === dt.m && on.d > dt.d)
}

/** 表示する年での年齢。今年なら今日の時点（0歳は月齢つき） */
export function ageForView(p: Person, year: number): string {
  const t = today()
  return year === t.y ? ageLabelOn(p, t) : ageInYear(p, year)
}

export function deathText(p: Pick<Person, 'death' | 'y' | 'm' | 'd' | 'approx'>): string {
  const dt = p.death
  if (!dt || (dt.y === undefined && !dt.m)) return ''
  const date = dt.y === undefined ? `${dt.m}月${dt.d}日（年は不明）` : dt.m ? `${dt.y}年${dt.m}月${dt.d}日（${eraAt(dt.y, dt.m, dt.d!)}${dt.m}月${dt.d}日）` : `${dt.y}年（${yearEra(dt.y)}）`
  let age = ''
  if (dt.y !== undefined && p.y !== undefined) {
    const a = dt.m && dt.d ? ageOn(p, { y: dt.y, m: dt.m, d: dt.d }) : dt.y - p.y
    if (a !== null) age = `・${p.approx || !dt.m || !p.m ? '約' : ''}${a}歳`
  }
  return date + age
}

export function birthEra(p: Pick<Person, 'y' | 'm' | 'd' | 'approx'>): string {
  if (p.y === undefined) return '生まれ年不明'
  if (p.approx) return eraAt(p.y, 12, 31) + 'ごろ'
  if (!p.m || !p.d) return yearEra(p.y)
  return eraAt(p.y, p.m, p.d)
}

/* ---------- 和暦・西暦の手入力 ---------- */

export const ERA_NAMES = ['西暦', '令和', '平成', '昭和', '大正', '明治'] as const
export type EraName = (typeof ERA_NAMES)[number]
const ERA_OFFSET: Record<Exclude<EraName, '西暦'>, number> = { 令和: 2018, 平成: 1988, 昭和: 1925, 大正: 1911, 明治: 1867 }

/** 全角数字や「元」を半角の数字に */
export function normNum(s: string): string {
  return s
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/元/g, '1')
    .replace(/[^0-9]/g, '')
}

export type DateParts = { era: EraName; y: string; m: string; d: string }
export const emptyParts = (): DateParts => ({ era: '西暦', y: '', m: '', d: '' })

/**
 * 入力欄の内容を日付にする。月・日は空でもよい（年だけわかる人のため）。
 * うまくいかないときはエラー文を返す。何も入っていなければ null。
 */
export function partsToDate(p: DateParts, opts: { needDay?: boolean; needYear?: boolean } = {}): { y?: number; m?: number; d?: number } | string | null {
  const ys = normNum(p.y)
  const ms = normNum(p.m)
  const ds = normNum(p.d)
  if (!ys && !ms && !ds) return null
  if ((ms || ds) && (!ms || !ds)) return '月と日は両方入れるか、両方空けてください'
  if (!ys) {
    if (opts.needYear) return '年を入れてください'
    const m = parseInt(ms, 10)
    const d = parseInt(ds, 10)
    const dt = new Date(2000, m - 1, d)
    if (m < 1 || m > 12 || dt.getMonth() !== m - 1 || dt.getDate() !== d) return 'その日付はありません'
    return { m, d }
  }
  let y = parseInt(ys, 10)
  if (p.era !== '西暦') {
    if (y < 1 || y > 99) return `${p.era}の年は1〜99で入れてください`
    y += ERA_OFFSET[p.era]
  }
  if (y < 1850 || y > today().y + 1) return '年が正しくないようです'
  if (!ms && !ds) return opts.needDay ? '月と日も入れてください' : { y }
  const m = parseInt(ms, 10)
  const d = parseInt(ds, 10)
  const dt = new Date(y, m - 1, d)
  if (m < 1 || m > 12 || dt.getMonth() !== m - 1 || dt.getDate() !== d) return 'その日付はありません'
  if (p.era !== '西暦' && eraAt(y, m, d).slice(0, 2) !== p.era) return `その日付は${eraAt(y, m, d)}です（${p.era}ではありません）`
  return { y, m, d }
}

export function dateToParts(y?: number, m?: number, d?: number): DateParts {
  return { era: '西暦', y: y ? String(y) : '', m: m ? String(m) : '', d: d ? String(d) : '' }
}

/** 年月日をくらべるための数（年がわからない人はいちばん後ろ） */
export function birthKey(p: Pick<Person, 'y' | 'm' | 'd' | 'order'>): number {
  if (p.y === undefined) return 1e9 + (p.order ?? 50)
  return p.y * 10000 + (p.m ?? 6) * 100 + (p.d ?? 15)
}

/** 干支の1文字（年がわからなければ空） */
export function etoOf(p: Pick<Person, 'y'>): string {
  return p.y === undefined ? '' : etoChar(p.y)
}

/** 干支から考えられる生まれ年（新しい順） */
export function yearsForEto(etoI: number, from = 1880, to = today().y): number[] {
  const r: number[] = []
  for (let y = to; y >= from; y--) if (etoIndex(y) === etoI) r.push(y)
  return r
}
export const ETO_CHARS = '子丑寅卯辰巳午未申酉戌亥'.split('')
export const ETO_READS = ETO_READ

/** 今日から見て次に来るその月日（今日を含む）と、何日後か */
export function nextOccurrence(m: number, d: number, from: YMD = today()): { date: YMD; days: number } {
  const base = new Date(from.y, from.m - 1, from.d)
  let n = new Date(from.y, m - 1, d)
  if (n < base) n = new Date(from.y + 1, m - 1, d)
  const days = Math.round((n.getTime() - base.getTime()) / 86400000)
  return { date: { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() }, days }
}

export function daysUntil(target: YMD, from: YMD = today()): number {
  const a = new Date(from.y, from.m - 1, from.d).getTime()
  const b = new Date(target.y, target.m - 1, target.d).getTime()
  return Math.round((b - a) / 86400000)
}
