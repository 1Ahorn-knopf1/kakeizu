import { birthKey, normNum, parseDate, partsToDate } from './dates'
import type { DateParts } from './dates'
import type { FamilyData, FamilyEvent, House, Person } from './types'

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2)

export function emptyData(): FamilyData {
  return { version: 1, updatedAt: new Date().toISOString(), people: [], houses: [], events: [] }
}

export type Link = 'father' | 'mother' | 'son' | 'daughter' | 'husband' | 'wife' | 'olderBrother' | 'youngerBrother' | 'olderSister' | 'youngerSister' | 'none'

export type PersonInput = {
  name: string
  rel: string
  sex: '' | 'm' | 'f'
  /** 生年月日（年は西暦・和暦・干支・今の年齢のどれから入れても西暦になる） */
  birth: DateParts
  /** 年を「今の年齢」から決めたとき（誕生日によって1年ずれるので推定あつかい） */
  approx: boolean
  /** 命日（空なら未入力） */
  death?: DateParts
  link: Link
  to: string
  /** 長男・次女などの順番（子として追加するとき、または編集時） */
  order: string
  memo?: string
}

export type RelationInput = {
  father: string
  mother: string
  spouse: string
}

export const LINK_LABEL: Record<Link, string> = {
  father: '父親',
  mother: '母親',
  son: '息子',
  daughter: '娘',
  husband: '夫',
  wife: '妻',
  olderBrother: '兄',
  youngerBrother: '弟',
  olderSister: '姉',
  youngerSister: '妹',
  none: 'つながりなし',
}

const KANSUJI = ['', '長', '次', '三', '四', '五', '六', '七', '八', '九', '十']
/** 長男・次女など */
export function orderLabel(sex: Person['sex'], order?: number): string {
  if (!order) return sex === 'm' ? '息子' : sex === 'f' ? '娘' : '子'
  return (KANSUJI[order] ?? `${order}番目の`) + (sex === 'm' ? '男' : sex === 'f' ? '女' : '子')
}

/** 生年月日か今の年齢か干支から、生まれ年などを決める */
/**
 * 生年月日の欄から、生まれ年・月日を決める。何も入っていなくてもよい（不明として登録）。
 * 年は、西暦・和暦で入れても、干支や今の年齢から選んでも、ここで西暦になる。
 */
export function resolveBirth(input: Pick<PersonInput, 'birth' | 'approx'>): { y?: number; m?: number; d?: number; approx?: boolean } | string {
  const r = partsToDate(input.birth)
  if (r === null) return {}
  if (typeof r === 'string') return r
  // 月日まで入っていれば、生年月日がわかっているので推定ではない
  return { ...r, approx: r.y !== undefined && !r.m && input.approx ? true : undefined }
}

/** 命日の欄を読み取る。空なら undefined、まちがいはエラー文 */
export function resolveDeath(input: Pick<PersonInput, 'death'>, birth: { y?: number; m?: number; d?: number }): Person['death'] | string {
  if (!input.death) return undefined
  const r = partsToDate(input.death)
  if (r === null) return undefined
  if (typeof r === 'string') return `命日：${r}`
  if (r.y !== undefined && birth.y !== undefined) {
    const before = r.y < birth.y || (r.y === birth.y && r.m && birth.m && (r.m < birth.m || (r.m === birth.m && (r.d ?? 0) < (birth.d ?? 0))))
    if (before) return '命日が生年月日より前になっています'
  }
  return r
}

/** つながり（親・配偶者）から世代をそろえ直す */
export function recomputeGens(people: Person[]): Person[] {
  const by: Record<string, Person> = {}
  const ps = people.map((p) => ({ ...p }))
  ps.forEach((p) => (by[p.id] = p))
  for (let it = 0; it < 60; it++) {
    let changed = false
    for (const p of ps) {
      const par = p.parents.map((q) => by[q]).filter(Boolean)
      if (par.length) {
        const g = Math.max(...par.map((q) => q.gen)) + 1
        if (p.gen !== g) {
          p.gen = g
          changed = true
        }
      }
      const s = p.spouse ? by[p.spouse] : undefined
      if (s && s.gen !== p.gen) {
        const pHas = p.parents.some((q) => by[q])
        const sHas = s.parents.some((q) => by[q])
        if (pHas && !sHas) s.gen = p.gen
        else if (!pHas && sHas) p.gen = s.gen
        else if (!pHas && !sHas) s.gen = p.gen = Math.min(p.gen, s.gen)
        else continue
        changed = true
      }
      // 親のいない人は、子どもの1つ上に
      if (!par.length && !(s && s.parents.some((q) => by[q]))) {
        const kids = ps.filter((c) => c.parents.includes(p.id))
        if (kids.length) {
          const g = Math.min(...kids.map((c) => c.gen)) - 1
          if (p.gen !== g) {
            p.gen = g
            changed = true
          }
        }
      }
    }
    if (!changed) break
  }
  return ps
}

/** id の人の子孫（本人を含む） */
function descendants(people: Person[], id: string): Set<string> {
  const out = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    people.forEach((p) => {
      if (!out.has(p.id) && p.parents.some((q) => out.has(q))) {
        out.add(p.id)
        grew = true
      }
    })
  }
  return out
}

/** 人を追加する。うまくいかないときはエラー文を返す */
export function addPerson(data: FamilyData, input: PersonInput): { data: FamilyData; id: string } | string {
  const name = input.name.trim()
  if (!name) return '名前を入れてください'
  const birth = resolveBirth(input)
  if (typeof birth === 'string') return birth
  const people = data.people.map((p) => ({ ...p, parents: p.parents.slice() }))
  const id = newId()
  const topGen = people.length ? Math.min(...people.map((p) => p.gen)) : 1
  const link = input.link
  const MALE: Link[] = ['father', 'son', 'husband', 'olderBrother', 'youngerBrother']
  const FEMALE: Link[] = ['mother', 'daughter', 'wife', 'olderSister', 'youngerSister']
  const sex: Person['sex'] = MALE.includes(link) ? 'm' : FEMALE.includes(link) ? 'f' : input.sex || undefined
  const sibling = link === 'olderBrother' || link === 'youngerBrother' || link === 'olderSister' || link === 'youngerSister'
  const order = parseInt(normNum(input.order), 10) || undefined
  const death = resolveDeath(input, birth)
  if (typeof death === 'string') return death
  const np: Person = { id, name, rel: '', ...birth, death, sex, gen: topGen, parents: [], spouse: null, memo: input.memo?.trim() || undefined }
  const tg = people.find((p) => p.id === input.to)
  if (link !== 'none' && people.length && !tg) return 'つながる人を選んでください'
  let auto = ''
  if (tg && (link === 'son' || link === 'daughter')) {
    np.gen = tg.gen + 1
    np.parents = [tg.id]
    if (tg.spouse && people.some((p) => p.id === tg.spouse)) np.parents.push(tg.spouse)
    np.order = order
    auto = order ? `${short(tg)}の${orderLabel(sex, order)}` : ''
  }
  if (tg && (link === 'husband' || link === 'wife')) {
    if (tg.spouse) return `${tg.name}にはすでに配偶者がいます`
    np.gen = tg.gen
    np.spouse = tg.id
    tg.spouse = id
    // 先に登録してある子ども（親が1人だけ）を、この人の子どもにもする
    people.forEach((c) => {
      if (c.parents.length === 1 && c.parents[0] === tg.id) c.parents.push(id)
    })
    auto = `${short(tg)}の${link === 'husband' ? '夫' : '妻'}`
  }
  if (tg && sibling) {
    // 親が未登録なら、名前の入っていない親を1人つくって、きょうだいとしてつなぐ
    if (!tg.parents.length) {
      const pid = newId()
      people.push({ id: pid, name: '（名前未登録）', rel: `${short(tg)}の親`, gen: tg.gen - 1, parents: [], spouse: null })
      tg.parents = [pid]
    }
    np.parents = tg.parents.slice()
    np.gen = tg.gen
    np.order = order
    const older = link === 'olderBrother' || link === 'olderSister'
    // 生まれ年がわからないときは、兄・姉なら相手より前、弟・妹なら後ろの番目にする
    if (!order && np.y === undefined && tg.sex === sex && tg.order) {
      const at = older ? tg.order : tg.order + 1
      people.forEach((p) => {
        if (p.sex === sex && p.parents.some((q) => np.parents.includes(q)) && p.order && p.order >= at) p.order += 1
      })
      np.order = at
    }
    auto = `${short(tg)}の${LINK_LABEL[link]}`
  }
  if (tg && (link === 'father' || link === 'mother')) {
    if (tg.parents.length >= 2) return `${tg.name}の親はすでに2人います`
    if (tg.parents.some((q) => people.find((p) => p.id === q)?.sex === sex)) return `${tg.name}の${link === 'father' ? '父親' : '母親'}はすでに登録されています`
    np.gen = tg.gen - 1
    const before = tg.parents.slice()
    tg.parents.push(id)
    // きょうだい（同じ親を持つ人）にも親としてつなぐ
    if (before.length)
      people.forEach((p) => {
        if (p !== tg && p.parents.length === before.length && before.every((q) => p.parents.includes(q))) p.parents.push(id)
      })
    const other = people.find((p) => p.id === before[0])
    if (other && !other.spouse) {
      other.spouse = id
      np.spouse = other.id
    }
    auto = `${short(tg)}の${link === 'father' ? '父' : '母'}`
  }
  np.rel = input.rel.trim() || (people.length === 0 ? '本人' : auto || (tg && (link === 'son' || link === 'daughter') ? `${short(tg)}の${orderLabel(sex)}` : '—'))
  people.push(np)
  // 長男・次女などを生まれ順で付け直す（順番を手で選んだときはそのまま）
  if (np.parents.length && !order && !(sibling && np.y === undefined)) renumberSiblings(people, np.parents[0], sex)
  const join = tg && link !== 'father' && link !== 'mother' && link !== 'none'
  const houses = data.houses.map((h) => (join && h.members.includes(tg.id) ? { ...h, members: [...h.members, id] } : h))
  return { data: touch({ ...data, people: recomputeGens(people), houses }), id }
}

const short = (p: Person) => p.name.split(/[ 　]/).pop() || p.name

/**
 * 同じ親の、同じ性別の子どもに、生まれ順で長男・次男…（長女・次女…）を付け直す。
 * 生まれ年がわからない人はそのまま。自動で入った呼び方（「健の長男」など）も直す。
 */
export function renumberSiblings(people: Person[], parentId: string, sex: Person['sex']) {
  if (!sex) return
  const parent = people.find((p) => p.id === parentId)
  const sibs = people.filter((p) => p.parents.includes(parentId) && p.sex === sex && p.y !== undefined).sort((a, b) => birthKey(a) - birthKey(b))
  const fixed = new Set(people.filter((p) => p.parents.includes(parentId) && p.sex === sex && p.y === undefined && p.order).map((p) => p.order))
  let n = 1
  sibs.forEach((p) => {
    while (fixed.has(n)) n++
    const old = p.order
    p.order = n++
    if (parent && old !== p.order) {
      const parents = p.parents.map((q) => people.find((x) => x.id === q)).filter(Boolean) as Person[]
      const autoNames = parents.map((x) => `${short(x)}の${orderLabel(sex, old)}`)
      if (!p.rel || p.rel === '—' || autoNames.includes(p.rel)) p.rel = `${short(parent)}の${orderLabel(sex, p.order)}`
    }
  })
}

/** 名前・生年月日などと、親・配偶者のつながりを直す */
export function updatePerson(data: FamilyData, id: string, input: PersonInput, rel: RelationInput): FamilyData | string {
  const name = input.name.trim()
  if (!name) return '名前を入れてください'
  const birth = resolveBirth(input)
  if (typeof birth === 'string') return birth
  const people = data.people.map((p) => ({ ...p, parents: p.parents.slice() }))
  const me = people.find((p) => p.id === id)
  if (!me) return 'この人が見つかりません'
  const death = resolveDeath(input, birth)
  if (typeof death === 'string') return death
  const desc = descendants(people, id)
  for (const q of [rel.father, rel.mother]) if (q && desc.has(q)) return '自分や自分の子孫を親にはできません'
  if (rel.father && rel.father === rel.mother) return '父親と母親に同じ人は選べません'
  if (rel.spouse && (rel.spouse === rel.father || rel.spouse === rel.mother)) return '親を配偶者にはできません'
  // 配偶者のつけかえ
  if ((rel.spouse || null) !== me.spouse) {
    const ns = rel.spouse ? people.find((p) => p.id === rel.spouse) : undefined
    if (ns && ns.spouse && ns.spouse !== id) return `${ns.name}にはすでに配偶者がいます（先にそちらを外してください）`
    const old = me.spouse ? people.find((p) => p.id === me.spouse) : undefined
    if (old) old.spouse = null
    me.spouse = ns ? ns.id : null
    if (ns) ns.spouse = id
  }
  me.parents = [rel.father, rel.mother].filter(Boolean)
  me.name = name
  me.rel = input.rel.trim() || '—'
  me.y = birth.y
  me.m = birth.m
  me.d = birth.d
  me.approx = birth.approx
  me.sex = input.sex || undefined
  me.order = parseInt(normNum(input.order), 10) || undefined
  me.memo = input.memo?.trim() || undefined
  me.death = death
  return touch({ ...data, people: recomputeGens(people) })
}

export function removePerson(data: FamilyData, id: string): FamilyData {
  return touch({
    ...data,
    people: data.people
      .filter((p) => p.id !== id)
      .map((p) => ({ ...p, parents: p.parents.filter((q) => q !== id), spouse: p.spouse === id ? null : p.spouse })),
    houses: data.houses.map((h) => ({ ...h, members: h.members.filter((q) => q !== id) })),
    events: data.events.filter((e) => !(e.kind === 'person' && e.target === id)),
  })
}

export function saveEvent(data: FamilyData, ev: Omit<FamilyEvent, 'id'> & { id?: string }): FamilyData | string {
  if (!ev.title.trim()) return 'できごとの名前を入れてください'
  if (!parseDate(ev.date)) return '日付を入れてください'
  const ok = ev.kind === 'family' ? data.houses.some((h) => h.id === ev.target) : data.people.some((p) => p.id === ev.target)
  if (!ok) return ev.kind === 'family' ? '家族グループを選んでください' : '人を選んでください'
  const item: FamilyEvent = { ...ev, id: ev.id ?? newId(), title: ev.title.trim() }
  const events = ev.id ? data.events.map((e) => (e.id === ev.id ? item : e)) : [...data.events, item]
  return touch({ ...data, events })
}

export function removeEvent(data: FamilyData, id: string): FamilyData {
  return touch({ ...data, events: data.events.filter((e) => e.id !== id) })
}

export function saveHouse(data: FamilyData, h: Omit<House, 'id'> & { id?: string }): FamilyData | string {
  if (!h.name.trim()) return 'グループ名を入れてください'
  const item: House = { ...h, id: h.id ?? newId(), name: h.name.trim() }
  const houses = h.id ? data.houses.map((x) => (x.id === h.id ? item : x)) : [...data.houses, item]
  return touch({ ...data, houses })
}

export function removeHouse(data: FamilyData, id: string): FamilyData {
  return touch({ ...data, houses: data.houses.filter((h) => h.id !== id), events: data.events.filter((e) => !(e.kind === 'family' && e.target === id)) })
}

export function touch(d: FamilyData): FamilyData {
  return { ...d, updatedAt: new Date().toISOString() }
}

/** 読み込んだ JSON が家系図データとして正しいか確かめる */
export function validate(x: unknown): FamilyData | null {
  if (!x || typeof x !== 'object') return null
  const d = x as FamilyData
  if (d.version !== 1 || !Array.isArray(d.people) || !Array.isArray(d.houses) || !Array.isArray(d.events)) return null
  if (!d.people.every((p) => typeof p.id === 'string' && typeof p.name === 'string' && (p.y === undefined || typeof p.y === 'number') && Array.isArray(p.parents))) return null
  // 以前の版で、月日を入れても「推定」の印が残っていた人を直す
  return { ...d, people: d.people.map((p) => (p.approx && p.m && p.d ? { ...p, approx: undefined } : p)) }
}

/** 試してみる用の架空の家族 */
export function sampleData(): FamilyData {
  const P = (id: string, name: string, rel: string, date: string, gen: number, parents: string[], spouse: string | null, sex: 'm' | 'f', order?: number): Person => {
    const [y, m, d] = date.split('-').map(Number)
    return { id, name, rel, y, m, d, gen, parents, spouse, sex, order }
  }
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    people: [
      P('ichiro', '山田 一郎', '祖父（父方）', '1948-04-12', 1, [], 'hanako', 'm'),
      P('hanako', '山田 花子', '祖母（父方）', '1951-09-03', 1, [], 'ichiro', 'f'),
      P('masao', '佐藤 正男', '祖父（母方）', '1950-02-20', 1, [], 'kazuko', 'm'),
      P('kazuko', '佐藤 和子', '祖母（母方）', '1953-07-11', 1, [], 'masao', 'f'),
      P('ken', '山田 健', '父', '1975-06-21', 2, ['ichiro', 'hanako'], 'yumi', 'm', 1),
      P('yumi', '山田 由美', '母', '1977-12-30', 2, ['masao', 'kazuko'], 'ken', 'f', 1),
      P('misaki', '鈴木 美咲', '叔母', '1979-01-08', 2, ['ichiro', 'hanako'], 'takashi', 'f', 1),
      P('takashi', '鈴木 隆', '叔父', '1978-10-02', 2, [], 'misaki', 'm'),
      P('haruto', '山田 陽翔', '本人', '2003-03-15', 3, ['ken', 'yumi'], null, 'm', 1),
      P('sakura', '山田 さくら', '妹', '2007-01-05', 3, ['ken', 'yumi'], null, 'f', 1),
      P('ren', '鈴木 蓮', 'いとこ', '2006-05-27', 3, ['misaki', 'takashi'], null, 'm', 1),
      P('aoi', '鈴木 葵', 'いとこ', '2010-08-19', 3, ['misaki', 'takashi'], null, 'f', 1),
    ],
    houses: [
      { id: 'yamada', name: '山田家', members: ['ichiro', 'hanako', 'ken', 'yumi', 'haruto', 'sakura'] },
      { id: 'sato', name: '佐藤家', members: ['masao', 'kazuko', 'yumi'] },
      { id: 'suzuki', name: '鈴木家', members: ['takashi', 'misaki', 'ren', 'aoi'] },
    ],
    events: [
      { id: 'e1', title: '健と由美の結婚記念日', date: '2001-11-22', kind: 'family', target: 'yamada', yearly: true },
      { id: 'e2', title: '小学校入学式', date: '2009-04-07', kind: 'person', target: 'haruto', yearly: false },
      { id: 'e3', title: '家族旅行（沖縄）', date: '2019-08-10', kind: 'family', target: 'yamada', yearly: false },
      { id: 'e4', title: '新居に引っ越し', date: '2015-03-28', kind: 'family', target: 'suzuki', yearly: false },
      { id: 'e5', title: '高校卒業式', date: '2025-03-01', kind: 'person', target: 'sakura', yearly: false },
    ],
  }
}
