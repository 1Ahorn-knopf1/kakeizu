import { describe, expect, it } from 'vitest'
import { ageOn, eraAt, etoFull, nextOccurrence, yearEra } from './dates'
import { addPerson, removePerson, sampleData, saveEvent, updatePerson, validate } from './family'
import type { Link, PersonInput } from './family'
import { afterDeath, ageInYear, ageLabelOn, deathText, emptyParts, partsToDate, yearsForEto } from './dates'
import type { Person } from './types'
import { __test } from './github'
import { CARD_W, layoutTree } from './layout'
import type { FamilyData } from './types'
import { upcoming } from './views'

describe('和暦', () => {
  it('改元日を日付で判定する', () => {
    expect(eraAt(1989, 1, 7)).toBe('昭和64年')
    expect(eraAt(1989, 1, 8)).toBe('平成元年')
    expect(eraAt(2019, 4, 30)).toBe('平成31年')
    expect(eraAt(2019, 5, 1)).toBe('令和元年')
    expect(eraAt(1926, 12, 25)).toBe('昭和元年')
    expect(eraAt(2026, 12, 23)).toBe('令和8年')
  })
  it('改元のあった年は両方を出す', () => {
    expect(yearEra(2019)).toBe('平成31年／令和元年')
    expect(yearEra(2003)).toBe('平成15年')
  })
  it('十二支', () => {
    expect(etoFull(2003)).toBe('未（ひつじ）')
    expect(etoFull(2020)).toBe('子（ねずみ）')
  })
})

describe('年齢', () => {
  const p = { y: 2003, m: 3, d: 15 }
  it('誕生日の前後で変わる', () => {
    expect(ageOn(p, { y: 2026, m: 3, d: 14 })).toBe(22)
    expect(ageOn(p, { y: 2026, m: 3, d: 15 })).toBe(23)
    expect(ageOn(p, { y: 2002, m: 1, d: 1 })).toBeNull()
  })
  it('次の誕生日まで', () => {
    expect(nextOccurrence(12, 30, { y: 2026, m: 12, d: 23 }).days).toBe(7)
    expect(nextOccurrence(1, 5, { y: 2026, m: 12, d: 23 }).date.y).toBe(2027)
  })
})

const inp = (o: Partial<PersonInput> & { date?: string }): PersonInput => {
  const b = emptyParts()
  if (o.date) {
    const [y, m, d] = o.date.split('-')
    Object.assign(b, { y, m: String(+m), d: String(+d) })
  }
  const { date: _d, ...rest } = o
  void _d
  return { name: 'A', rel: '', sex: '', birth: b, approx: false, link: 'none', to: '', order: '', ...rest }
}

describe('和暦・干支での入力', () => {
  it('和暦で入れられる・月日は空でもよい', () => {
    expect(partsToDate({ era: '昭和', y: '37', m: '4', d: '12' })).toEqual({ y: 1962, m: 4, d: 12 })
    expect(partsToDate({ era: '平成', y: '元', m: '', d: '' })).toEqual({ y: 1989 })
    expect(partsToDate({ era: '西暦', y: '１９６２', m: '', d: '' })).toEqual({ y: 1962 })
    expect(partsToDate({ era: '西暦', y: '', m: '', d: '' })).toBeNull()
  })
  it('ありえない日付や元号の食い違いはエラー', () => {
    expect(typeof partsToDate({ era: '西暦', y: '2001', m: '2', d: '30' })).toBe('string')
    expect(typeof partsToDate({ era: '平成', y: '1', m: '1', d: '5' })).toBe('string')
    expect(typeof partsToDate({ era: '西暦', y: '2001', m: '2', d: '' })).toBe('string')
  })
  it('干支から生まれ年の候補を出す', () => {
    const ys = yearsForEto(2, 1900, 2026)
    expect(ys).toContain(1962)
    expect(ys.every((y) => (y - 4) % 12 === 2)).toBe(true)
  })
  it('干支で選んだ年で登録できる', () => {
    const r = addPerson(sampleData(), inp({ name: '山田 梅', birth: { era: '西暦', y: '1926', m: '', d: '' }, link: 'mother', to: 'ichiro' }))
    if (typeof r === 'string') throw new Error(r)
    const p = r.data.people.find((x) => x.id === r.id)!
    expect(p.y).toBe(1926)
    expect(p.sex).toBe('f')
    expect(p.gen).toBe(0)
  })
})

describe('人の追加', () => {
  it('年齢だけでも登録でき、推定になる', () => {
    const d = sampleData()
    const r = addPerson(d, inp({ name: '田中 翔', rel: '妹の夫', birth: { era: '西暦', y: '2006', m: '', d: '' }, approx: true, link: 'husband', to: 'sakura' }))
    if (typeof r === 'string') throw new Error(r)
    const p = r.data.people.find((x) => x.id === r.id)!
    expect(p.approx).toBe(true)
    expect(p.gen).toBe(3)
    expect(r.data.people.find((x) => x.id === 'sakura')!.spouse).toBe(r.id)
  })
  it('子どもは両親につながり、親の家族グループに入る', () => {
    const r = addPerson(sampleData(), inp({ name: '鈴木 陽', date: '2014-06-01', link: 'son', order: '2', to: 'misaki' }))
    if (typeof r === 'string') throw new Error(r)
    const p = r.data.people.find((x) => x.id === r.id)!
    expect(p.parents.sort()).toEqual(['misaki', 'takashi'])
    expect(r.data.houses.find((h) => h.id === 'suzuki')!.members).toContain(r.id)
    expect(p.rel).toBe('美咲の次男')
  })
  it('あとから配偶者を足すと、先に登録した子どもの親にもなる', () => {
    let d = sampleData()
    const a = addPerson(d, inp({ name: '佐藤 浩', date: '1980-08-08', link: 'son', to: 'masao' }))
    if (typeof a === 'string') throw new Error(a)
    d = a.data
    const c = addPerson(d, inp({ name: '佐藤 優', date: '2012-02-02', link: 'daughter', to: a.id }))
    if (typeof c === 'string') throw new Error(c)
    d = c.data
    expect(d.people.find((x) => x.id === c.id)!.parents).toEqual([a.id])
    const w = addPerson(d, inp({ name: '佐藤 恵', date: '1982-01-01', link: 'wife', to: a.id }))
    if (typeof w === 'string') throw new Error(w)
    expect(w.data.people.find((x) => x.id === c.id)!.parents).toEqual([a.id, w.id])
  })
  it('編集で親・配偶者を付けかえられ、世代も直る', () => {
    const d = sampleData()
    const r = updatePerson(d, 'takashi', inp({ name: '鈴木 隆', date: '1978-10-02', sex: 'm' }), { father: 'masao', mother: 'kazuko', spouse: 'misaki' })
    if (typeof r === 'string') throw new Error(r)
    expect(r.people.find((x) => x.id === 'takashi')!.parents).toEqual(['masao', 'kazuko'])
    expect(typeof updatePerson(d, 'ken', inp({ name: '山田 健', date: '1975-06-21' }), { father: 'haruto', mother: '', spouse: 'yumi' })).toBe('string')
  })
  it('まちがいはエラー文を返す', () => {
    expect(addPerson(sampleData(), inp({ name: '', date: '2000-01-01' }))).toBe('名前を入れてください')
    expect(typeof addPerson(sampleData(), inp({}))).toBe('object')
    expect(typeof addPerson(sampleData(), inp({ date: '2000-01-01', link: 'wife', to: 'ken' }))).toBe('string')
  })
  it('削除するとつながりとできごとも外れる', () => {
    const d = removePerson(sampleData(), 'haruto')
    expect(d.people.some((p) => p.id === 'haruto')).toBe(false)
    expect(d.events.some((e) => e.target === 'haruto')).toBe(false)
    expect(d.houses.every((h) => !h.members.includes('haruto'))).toBe(true)
  })
})

describe('できごと', () => {
  it('家族グループのできごとを登録できる', () => {
    const r = saveEvent(sampleData(), { title: '初詣', date: '2027-01-01', kind: 'family', target: 'yamada', yearly: false })
    if (typeof r === 'string') throw new Error(r)
    expect(r.events.length).toBe(6)
  })
  it('もうすぐの予定に毎年のできごとが入る', () => {
    const list = upcoming(sampleData(), 50)
    expect(list.some((u) => u.label === '健と由美の結婚記念日')).toBe(true)
  })
})

function checkLayout(d: FamilyData) {
  const L = layoutTree(d.people)
  const P = Object.entries(L.pos)
  for (let i = 0; i < P.length; i++)
    for (let j = i + 1; j < P.length; j++) {
      const a = P[i][1]
      const b = P[j][1]
      expect(a.y === b.y && Math.abs(a.x - b.x) < CARD_W, `${P[i][0]} と ${P[j][0]} が重なる`).toBe(false)
    }
  const bars = L.lines.filter((l) => l.kind === 'child' && l.h === 2 && l.w > 2)
  for (let i = 0; i < bars.length; i++)
    for (let j = i + 1; j < bars.length; j++) {
      const a = bars[i]
      const b = bars[j]
      expect(a.y === b.y && a.x < b.x + b.w && b.x < a.x + a.w, '横線が重なる').toBe(false)
    }
  d.people.forEach((p) => {
    if (p.spouse) expect(Math.abs(L.pos[p.id].x - L.pos[p.spouse].x)).toBe(208)
  })
}

describe('年がわからない人', () => {
  it('生年月日なしでも、誕生日の月日だけでも登録できる', () => {
    const r = addPerson(sampleData(), inp({ name: '山田 不明', link: 'son', to: 'ken' }))
    if (typeof r === 'string') throw new Error(r)
    expect(r.data.people.find((x) => x.id === r.id)!.y).toBeUndefined()
    const r2 = addPerson(r.data, inp({ name: '山田 月日', birth: { era: '西暦', y: '', m: '3', d: '3' }, link: 'daughter', to: 'ken' }))
    if (typeof r2 === 'string') throw new Error(r2)
    const p = r2.data.people.find((x) => x.id === r2.id)!
    expect([p.y, p.m, p.d]).toEqual([undefined, 3, 3])
    checkLayout(r2.data)
  })
})

describe('並び順', () => {
  it('きょうだいは年上が左、夫婦は夫が左', () => {
    let d = sampleData()
    // 長女（年上）をあとから登録しても左に来る
    const r = addPerson(d, inp({ name: '山田 姉', date: '1970-01-01', link: 'daughter', to: 'ichiro' }))
    if (typeof r === 'string') throw new Error(r)
    d = r.data
    const L = layoutTree(d.people)
    const x = (id: string) => L.pos[id].x
    expect(x(r.id)).toBeLessThan(x('ken'))
    expect(x('ken')).toBeLessThan(x('misaki'))
    expect(x('ken')).toBeLessThan(x('yumi'))
    expect(x('takashi')).toBeLessThan(x('misaki'))
    expect(x('ichiro')).toBeLessThan(x('hanako'))
    expect(x('haruto')).toBeLessThan(x('sakura'))
    // 年上の娘をあとから足すと長女になり、美咲は次女に繰り下がる
    expect(d.people.find((p) => p.id === r.id)!.order).toBe(1)
    expect(d.people.find((p) => p.id === r.id)!.rel).toBe('一郎の長女')
    expect(d.people.find((p) => p.id === 'misaki')!.order).toBe(2)
  })
})

describe('きょうだいの追加', () => {
  it('兄・妹を追加すると同じ親につながる', () => {
    let d = sampleData()
    const r = addPerson(d, inp({ name: '山田 兄', date: '2000-01-01', link: 'olderBrother', to: 'haruto' }))
    if (typeof r === 'string') throw new Error(r)
    d = r.data
    const p = d.people.find((x) => x.id === r.id)!
    expect(p.parents.sort()).toEqual(['ken', 'yumi'])
    expect(p.order).toBe(1)
    expect(d.people.find((x) => x.id === 'haruto')!.order).toBe(2)
    expect(p.rel).toBe('陽翔の兄')
  })
  it('親が未登録でも、名前未登録の親をつくってつなぐ', () => {
    const r = addPerson(sampleData(), inp({ name: '佐藤 妹', link: 'youngerSister', to: 'kazuko' }))
    if (typeof r === 'string') throw new Error(r)
    const p = r.data.people.find((x) => x.id === r.id)!
    const k = r.data.people.find((x) => x.id === 'kazuko')!
    expect(p.parents).toEqual(k.parents)
    expect(p.parents.length).toBe(1)
    checkLayout(r.data)
  })
  it('年がわからないときは、兄は前・弟は後ろの番目になる', () => {
    let d = sampleData()
    const a = addPerson(d, inp({ name: '山田 弟', link: 'youngerBrother', to: 'haruto' }))
    if (typeof a === 'string') throw new Error(a)
    d = a.data
    expect(d.people.find((x) => x.id === a.id)!.order).toBe(2)
  })
})

describe('推定の印', () => {
  it('年齢から年を決めたあと月日を入れたら、推定ではなくなる', () => {
    const d = sampleData()
    const r = updatePerson(d, 'aoi', inp({ name: '鈴木 葵', birth: { era: '西暦', y: '2023', m: '8', d: '19' }, approx: true }), { father: 'takashi', mother: 'misaki', spouse: '' })
    if (typeof r === 'string') throw new Error(r)
    const p = r.people.find((x) => x.id === 'aoi')!
    expect(p.approx).toBeUndefined()
    expect(ageLabelOn(p, { y: 2026, m: 12, d: 24 })).toBe('3歳')
  })
  it('以前の版で残った推定の印は、読み込むときに直す', () => {
    const d = sampleData()
    d.people[0] = { ...d.people[0], approx: true }
    expect(validate(d)!.people[0].approx).toBeUndefined()
  })
})

describe('命日と月齢', () => {
  it('0歳は月齢を出す', () => {
    expect(ageLabelOn({ y: 2026, m: 5, d: 10 } as Person, { y: 2026, m: 12, d: 24 })).toBe('0歳7か月')
    expect(ageLabelOn({ y: 2026, m: 5, d: 30 } as Person, { y: 2026, m: 12, d: 24 })).toBe('0歳6か月')
    expect(ageLabelOn({ y: 2025, m: 5, d: 30 } as Person, { y: 2026, m: 12, d: 24 })).toBe('1歳')
  })
  it('命日を登録でき、そのあとも存命なら何歳かがわかる', () => {
    const b = emptyParts()
    const r = addPerson(sampleData(), inp({ name: '山田 梅', date: '1926-03-01', link: 'mother', to: 'ichiro', death: { ...b, era: '平成', y: '20', m: '5', d: '1' } }))
    if (typeof r === 'string') throw new Error(r)
    const p = r.data.people.find((x) => x.id === r.id)!
    expect(p.death).toEqual({ y: 2008, m: 5, d: 1 })
    expect(deathText(p)).toContain('82歳')
    expect(afterDeath(p, 2026)).toBe(true)
    expect(ageInYear(p, 2026)).toBe('100歳')
    expect(typeof addPerson(sampleData(), inp({ name: 'X', date: '2000-01-01', death: { ...b, y: '1990', m: '', d: '' } }))).toBe('string')
  })
})

describe('年がわからないきょうだい', () => {
  it('長男・長女が左、次男・次女がその右', () => {
    let d = sampleData()
    const add = (name: string, link: Link, order: string) => {
      const r = addPerson(d, inp({ name, link, to: 'masao', order }))
      if (typeof r === 'string') throw new Error(r)
      d = r.data
      return r.id
    }
    const jiro = add('佐藤 次郎', 'son', '2')
    const jijo = add('佐藤 次女', 'daughter', '2')
    const taro = add('佐藤 太郎', 'son', '1')
    const L = layoutTree(d.people)
    const x = (id: string) => L.pos[id].x
    // 由美（長女・1977年生まれ）と太郎（長男・年不明）が、次郎・次女より左
    expect(x(taro)).toBeLessThan(x(jiro))
    expect(x(taro)).toBeLessThan(x(jijo))
    expect(x('yumi')).toBeLessThan(x(jiro))
    expect(x(jiro)).toBeLessThan(x(jijo))
    checkLayout(d)
  })
})

describe('家系図の配置', () => {
  it('サンプル（いとこ・母方の祖父母を含む）が重ならない', () => checkLayout(sampleData()))
  it('親戚を増やしても重ならない', () => {
    let d = sampleData()
    const add = (name: string, link: Link, to: string, date: string) => {
      const r = addPerson(d, inp({ name, date, link, to }))
      if (typeof r === 'string') throw new Error(r)
      d = r.data
      return r.id
    }
    add('田中 翔', 'husband', 'sakura', '2005-01-01')
    add('田中 結', 'daughter', 'sakura', '2026-10-01')
    const g = add('山田 太郎', 'father', 'ichiro', '1920-05-05')
    const j = add('山田 二郎', 'son', g, '1952-03-03')
    add('山田 久美', 'wife', j, '1955-03-03')
    add('山田 光', 'son', j, '1980-03-03')
    const h = add('佐藤 浩', 'son', 'masao', '1980-08-08')
    add('佐藤 優', 'daughter', h, '2012-02-02')
    add('佐藤 舞', 'daughter', h, '2015-02-02')
    checkLayout(d)
  })
})

describe('保存', () => {
  it('日本語を含むデータを base64 で往復できる', () => {
    const s = JSON.stringify(sampleData())
    expect(__test.fromBase64(__test.toBase64(s))).toBe(s)
  })
  it('形式の違うデータは読み込まない', () => {
    expect(validate({ foo: 1 })).toBeNull()
    expect(validate(sampleData())).not.toBeNull()
  })
})
