import { describe, expect, it } from 'vitest'
import { ageOn, eraAt, etoFull, nextOccurrence, yearEra } from './dates'
import { addPerson, removePerson, sampleData, saveEvent, validate } from './family'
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

describe('人の追加', () => {
  it('年齢だけでも登録でき、推定になる', () => {
    const d = sampleData()
    const r = addPerson(d, { name: '田中 翔', rel: '妹の夫', mode: 'age', date: '', age: '20', link: 'spouse', to: 'sakura' })
    if (typeof r === 'string') throw new Error(r)
    const p = r.data.people.find((x) => x.id === r.id)!
    expect(p.approx).toBe(true)
    expect(p.gen).toBe(3)
    expect(r.data.people.find((x) => x.id === 'sakura')!.spouse).toBe(r.id)
  })
  it('子どもは両親につながり、親の家族グループに入る', () => {
    const r = addPerson(sampleData(), { name: '鈴木 陽', rel: 'いとこ', mode: 'birth', date: '2014-06-01', age: '', link: 'child', to: 'misaki' })
    if (typeof r === 'string') throw new Error(r)
    const p = r.data.people.find((x) => x.id === r.id)!
    expect(p.parents.sort()).toEqual(['misaki', 'takashi'])
    expect(r.data.houses.find((h) => h.id === 'suzuki')!.members).toContain(r.id)
  })
  it('まちがいはエラー文を返す', () => {
    expect(addPerson(sampleData(), { name: '', rel: '', mode: 'birth', date: '2000-01-01', age: '', link: 'none', to: '' })).toBe('名前を入れてください')
    expect(addPerson(sampleData(), { name: 'A', rel: '', mode: 'birth', date: '', age: '', link: 'none', to: '' })).toBe('生年月日を入れてください')
    expect(typeof addPerson(sampleData(), { name: 'A', rel: '', mode: 'birth', date: '2000-01-01', age: '', link: 'spouse', to: 'ken' })).toBe('string')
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

describe('家系図の配置', () => {
  it('サンプル（いとこ・母方の祖父母を含む）が重ならない', () => checkLayout(sampleData()))
  it('親戚を増やしても重ならない', () => {
    let d = sampleData()
    const add = (name: string, link: 'child' | 'spouse' | 'parent', to: string, date: string) => {
      const r = addPerson(d, { name, rel: '', mode: 'birth', date, age: '', link, to })
      if (typeof r === 'string') throw new Error(r)
      d = r.data
      return r.id
    }
    add('田中 翔', 'spouse', 'sakura', '2005-01-01')
    add('田中 結', 'child', 'sakura', '2026-10-01')
    const g = add('山田 太郎', 'parent', 'ichiro', '1920-05-05')
    const j = add('山田 二郎', 'child', g, '1952-03-03')
    add('山田 久美', 'spouse', j, '1955-03-03')
    add('山田 光', 'child', j, '1980-03-03')
    const h = add('佐藤 浩', 'child', 'masao', '1980-08-08')
    add('佐藤 優', 'child', h, '2012-02-02')
    add('佐藤 舞', 'child', h, '2015-02-02')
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
