import { ageLabelOn, daysUntil, fmt, nextOccurrence, parseDate, today } from './dates'
import type { FamilyData, FamilyEvent, Person } from './types'

export function eventWho(data: FamilyData, e: FamilyEvent): string {
  if (e.kind === 'family') return data.houses.find((h) => h.id === e.target)?.name ?? '（削除した家族）'
  return data.people.find((p) => p.id === e.target)?.name ?? '（削除した人）'
}

export function eventPeople(data: FamilyData, e: FamilyEvent): Person[] {
  if (e.kind === 'person') return data.people.filter((p) => p.id === e.target)
  const h = data.houses.find((x) => x.id === e.target)
  return h ? (h.members.map((id) => data.people.find((p) => p.id === id)).filter(Boolean) as Person[]) : []
}

export const shortName = (p: Person) => p.name.split(/[ 　]/).pop() || p.name

export function agesAt(data: FamilyData, e: FamilyEvent): string {
  const d = parseDate(e.date)
  if (!d) return ''
  return (
    eventPeople(data, e)
      .filter((p) => p.y === undefined || p.y <= d.y)
      .map((p) => `${shortName(p)} ${ageLabelOn(p, d)}`)
      .join('、') || '—'
  )
}

export type Upcoming = { key: string; days: number; label: string; sub: string; kind: 'bd' | 'ev' }

export function upcoming(data: FamilyData, limit = 6): Upcoming[] {
  const t = today()
  const list: Upcoming[] = []
  data.people.forEach((p) => {
    if (!p.m || !p.d) return
    const n = nextOccurrence(p.m, p.d, t)
    const passed = !!p.death && (p.death.y !== undefined || !!p.death.m)
    const turn = p.y === undefined ? '誕生日' : `${passed ? '存命なら' : ''}${p.approx ? '約' : ''}${n.date.y - p.y}歳に`
    list.push({ key: 'b' + p.id, days: n.days, label: p.name, sub: `${p.m}/${p.d}・${turn}`, kind: 'bd' })
  })
  data.events.forEach((e) => {
    const d = parseDate(e.date)
    if (!d) return
    if (e.yearly) {
      const n = nextOccurrence(d.m, d.d, t)
      if (n.date.y < d.y) return
      list.push({ key: 'e' + e.id, days: n.days, label: e.title, sub: `${d.m}/${d.d}・${eventWho(data, e)}・${n.date.y - d.y}年目`, kind: 'ev' })
    } else {
      const days = daysUntil(d, t)
      if (days >= 0) list.push({ key: 'e' + e.id, days, label: e.title, sub: `${fmt(d)}・${eventWho(data, e)}`, kind: 'ev' })
    }
  })
  return list.sort((a, b) => a.days - b.days).slice(0, limit)
}

/** その年にあるできごと（毎年のものはその年の回として） */
export function eventsInYear(data: FamilyData, year: number) {
  return data.events
    .map((e) => ({ e, d: parseDate(e.date)! }))
    .filter(({ e, d }) => d && (e.yearly ? year >= d.y : d.y === year))
    .sort((a, b) => a.d.m - b.d.m || a.d.d - b.d.d)
}

export function personEvents(data: FamilyData, p: Person) {
  const houses = data.houses.filter((h) => h.members.includes(p.id)).map((h) => h.id)
  return data.events
    .filter((e) => (e.kind === 'person' && e.target === p.id) || (e.kind === 'family' && houses.includes(e.target)))
    .map((e) => ({ e, d: parseDate(e.date)! }))
    .filter((x) => x.d)
    .sort((a, b) => (a.e.date < b.e.date ? -1 : 1))
}
