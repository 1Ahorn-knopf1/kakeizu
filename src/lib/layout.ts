import { birthKey } from './dates'
import type { Person } from './types'

const sexRank = (p: Person) => (p.sex === 'm' ? 0 : p.sex === 'f' ? 2 : 1)

/**
 * きょうだいを左から並べる順にする。
 * - 全員の生まれ年がわかっていれば、年上から
 * - わからない人がいれば、長男・長女（1番目）→ 次男・次女（2番目）…の順。
 *   順番が未設定の人は、同じ性別の中での生まれ順を使う。同じ番目なら年上、その次は男性を左に
 */
export function sortSiblings(list: Person[]): Person[] {
  if (list.every((p) => p.y !== undefined)) return list.slice().sort((a, b) => birthKey(a) - birthKey(b) || sexRank(a) - sexRank(b))
  const rank = (p: Person) => {
    if (p.order) return p.order
    if (p.y === undefined) return 99
    const same = list.filter((q) => q.sex === p.sex && q.y !== undefined).sort((a, b) => birthKey(a) - birthKey(b))
    return same.indexOf(p) + 1
  }
  return list.slice().sort((a, b) => rank(a) - rank(b) || birthKey(a) - birthKey(b) || sexRank(a) - sexRank(b))
}

export const CARD_W = 176
export const CARD_H = 84
export const STEP_X = 208
export const STEP_Y = 180
export const LEFT = 120

export type Line = { x: number; y: number; w: number; h: number; kind: 'spouse' | 'child' }
export type TreeLayout = {
  pos: Record<string, { x: number; y: number }>
  lines: Line[]
  gens: number[]
  width: number
  height: number
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

type Unit = Person[] & { k: number | null; by: number; blood: Person[] }

/**
 * 世代ごとに横一列に並べる。
 * - 夫婦は必ず隣どうし
 * - きょうだいは生まれ順、両親の真下を中心に並べる
 * - 親がいない人（祖先）は子どもの位置の上に寄せる
 * 3回くり返して、上下の位置をなじませる。
 */
export function layoutTree(people: Person[]): TreeLayout {
  if (people.length === 0) return { pos: {}, lines: [], gens: [], width: 0, height: 0 }
  const by: Record<string, Person> = {}
  people.forEach((p) => (by[p.id] = p))
  const gens = [...new Set(people.map((p) => p.gen))].sort((a, b) => a - b)
  let pos: TreeLayout['pos'] = {}
  const childAvg: Record<string, number> = {}

  for (let pass = 0; pass < 3; pass++) {
    const np: TreeLayout['pos'] = {}
    gens.forEach((g, gi) => {
      const row = people.filter((p) => p.gen === g)
      const done = new Set<string>()
      const units: Unit[] = []
      row.forEach((p) => {
        if (done.has(p.id)) return
        const u = [p] as Unit
        done.add(p.id)
        const s = p.spouse ? by[p.spouse] : undefined
        if (s && s.gen === g && !done.has(s.id)) {
          u.push(s)
          done.add(s.id)
        }
        units.push(u)
      })
      const pk = (p: Person) => {
        const xs = p.parents.filter((q) => np[q]).map((q) => np[q].x)
        return xs.length ? avg(xs) : null
      }
      units.forEach((u) => {
        const blood = u.filter((p) => pk(p) !== null)
        const ks = blood.map((p) => pk(p) as number)
        const cs = u.map((p) => childAvg[p.id]).filter((x) => x !== undefined)
        u.k = ks.length ? Math.round(avg(ks)) : cs.length ? Math.round(avg(cs)) : null
        u.by = Math.min(...(blood.length ? blood : u).map(birthKey))
        u.blood = blood
        // 夫婦は夫が左、妻が右（性別がわからなければ年上が左）
        if (u.length === 2) u.sort((a, b) => sexRank(a) - sexRank(b) || birthKey(a) - birthKey(b))
      })
      units.sort((a, b) => (a.k ?? 1e9) - (b.k ?? 1e9) || a.by - b.by)
      // きょうだいは年上が左、年下が右（配偶者の家の位置より優先）
      const sibGroups: Record<string, { u: Unit; p: Person }[]> = {}
      units.forEach((u) =>
        u.forEach((p) => {
          const ks = p.parents.filter((q) => np[q]).sort()
          if (ks.length) (sibGroups[ks.join('|')] ??= []).push({ u, p })
        }),
      )
      Object.values(sibGroups).forEach((g) => {
        if (g.length < 2) return
        const slots = g.map((x) => units.indexOf(x.u)).sort((a, b) => a - b)
        const sorted = sortSiblings(g.map((x) => x.p))
        const ordered = sorted.map((p) => g.find((x) => x.p === p)!)
        if (new Set(slots).size !== slots.length) return
        ordered.forEach((x, i) => (units[slots[i]] = x.u))
      })
      let cur = LEFT
      let i = 0
      while (i < units.length) {
        let j = i + 1
        while (j < units.length && units[i].k !== null && units[j].k === units[i].k) j++
        const grp = units.slice(i, j)
        const n = grp.reduce((s, u) => s + u.length, 0)
        const k = grp[0].k
        const want = k === null ? cur : k + CARD_W / 2 - (n * STEP_X - (STEP_X - CARD_W)) / 2
        let x = Math.max(cur, Math.round(want))
        grp.forEach((u) =>
          u.forEach((p) => {
            np[p.id] = { x, y: 10 + gi * STEP_Y }
            x += STEP_X
          }),
        )
        cur = x
        i = j
      }
    })
    const shift = Math.min(...Object.values(np).map((q) => q.x)) - LEFT
    Object.values(np).forEach((q) => (q.x -= shift))
    pos = np
    people.forEach((p) => {
      const kids = people.filter((c) => c.parents.includes(p.id))
      if (kids.length) childAvg[p.id] = avg(kids.map((c) => pos[c.id].x))
    })
  }

  const lines: Line[] = []
  people.forEach((p) => {
    const s = p.spouse ? by[p.spouse] : undefined
    if (s && p.id < s.id && pos[s.id] && pos[p.id].y === pos[s.id].y) {
      const l = Math.min(pos[p.id].x, pos[s.id].x)
      const r = Math.max(pos[p.id].x, pos[s.id].x)
      lines.push({ x: l + CARD_W, y: pos[p.id].y + CARD_H / 2 - 2, w: r - l - CARD_W, h: 3, kind: 'spouse' })
    }
  })

  const groups: Record<string, Person[]> = {}
  people.forEach((p) => {
    const ks = p.parents.filter((q) => pos[q])
    if (ks.length) {
      const k = ks.slice().sort().join('|')
      ;(groups[k] ??= []).push(p)
    }
  })
  const G = Object.keys(groups)
    .map((k) => {
      const par = k.split('|').map((q) => pos[q])
      const kids = groups[k]
      const two = par.length === 2 && par[0].y === par[1].y && Math.abs(par[0].x - par[1].x) === STEP_X
      const dx = two ? (par[0].x + par[1].x) / 2 + CARD_W / 2 : par[0].x + CARD_W / 2
      const dTop = two ? par[0].y + CARD_H / 2 : par[0].y + CARD_H
      const cx = kids.map((c) => pos[c.id].x + CARD_W / 2)
      const cTop = Math.min(...kids.map((c) => pos[c.id].y))
      return { dx, dTop, cx, cTop, kids, lo: Math.min(dx, ...cx), hi: Math.max(dx, ...cx) }
    })
    .sort((a, b) => a.lo - b.lo)
  const lanes: Record<number, number[]> = {}
  G.forEach((g) => {
    const ls = (lanes[g.cTop] ??= [])
    let k = ls.findIndex((h) => h + 20 < g.lo)
    if (k < 0) {
      k = ls.length
      ls.push(0)
    }
    ls[k] = g.hi
    const barY = g.cTop - 72 + k * 14
    lines.push({ x: g.dx - 1, y: g.dTop, w: 2, h: barY - g.dTop, kind: 'child' })
    lines.push({ x: g.lo - 1, y: barY, w: g.hi - g.lo + 2, h: 2, kind: 'child' })
    g.kids.forEach((c, i) => lines.push({ x: g.cx[i] - 1, y: barY, w: 2, h: pos[c.id].y - barY, kind: 'child' }))
  })

  const maxX = Math.max(...Object.values(pos).map((q) => q.x))
  return { pos, lines, gens, width: maxX + CARD_W + 20, height: gens.length * STEP_Y }
}
