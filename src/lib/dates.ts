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
  if (on.y < p.y) return null
  if (p.approx || !p.m || !p.d) return on.y - p.y
  const before = on.m < p.m || (on.m === p.m && on.d < p.d)
  const a = on.y - p.y - (before ? 1 : 0)
  return a < 0 ? null : a
}

/** 年を指定したときの年齢（その年の誕生日を迎えた後） */
export function ageInYear(p: Pick<Person, 'y' | 'approx'>, year: number): string {
  if (year < p.y) return '誕生前'
  return (p.approx ? '約' : '') + (year - p.y) + '歳'
}

export function ageLabelOn(p: Person, on: YMD): string {
  const a = ageOn(p, on)
  return a === null ? '誕生前' : (p.approx ? '約' : '') + a + '歳'
}

export function birthEra(p: Person): string {
  if (p.approx || !p.m || !p.d) return eraAt(p.y, 12, 31) + 'ごろ'
  return eraAt(p.y, p.m, p.d)
}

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
