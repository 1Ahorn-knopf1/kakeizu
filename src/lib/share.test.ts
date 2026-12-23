import { describe, expect, it } from 'vitest'
import { sampleData } from './family'
import { buildSubset, candidates, decodeShare, encodeShare, needsPass, shareTokenFromHash } from './share'
import type { ShareScope } from './share'

const base: ShareScope = { mode: 'all', center: 'haruto', degree: 2, spouses: true, events: true, memo: false, excluded: [] }

describe('共有の範囲', () => {
  it('全体', () => {
    expect(candidates(sampleData(), base).length).toBe(12)
  })
  it('選んだ人から1親等（親・子）＋配偶者', () => {
    const ids = candidates(sampleData(), { ...base, mode: 'around', center: 'ken', degree: 1 }).map((p) => p.id).sort()
    expect(ids).toEqual(['hanako', 'haruto', 'ichiro', 'ken', 'sakura', 'yumi'].sort())
  })
  it('4親等ならいとこまで', () => {
    const ids = candidates(sampleData(), { ...base, mode: 'around', degree: 4, spouses: false }).map((p) => p.id)
    expect(ids).toContain('ren')
    expect(ids).not.toContain('takashi')
  })
  it('外した人・メモ・つながりを整える', () => {
    const d = sampleData()
    d.people[0].memo = '秘密'
    const s = buildSubset(d, { ...base, excluded: ['ken'] })
    expect(s.people.some((p) => p.id === 'ken')).toBe(false)
    expect(s.people.find((p) => p.id === 'haruto')!.parents).toEqual(['yumi'])
    expect(s.people[0].memo).toBeUndefined()
    expect(s.people.find((p) => p.id === 'yumi')!.spouse).toBeNull()
  })
})

describe('共有リンク', () => {
  it('合言葉なしで往復できる', async () => {
    const t = await encodeShare(sampleData(), '')
    expect(needsPass(t)).toBe(false)
    expect((await decodeShare(t)).people.length).toBe(12)
  })
  it('合言葉ありは、合言葉がないと読めない', async () => {
    const t = await encodeShare(sampleData(), 'さくら2026')
    expect(needsPass(t)).toBe(true)
    await expect(decodeShare(t, 'ちがう')).rejects.toThrow('合言葉')
    expect((await decodeShare(t, 'さくら2026')).people[0].name).toBe('山田 一郎')
  })
  it('URL の # から取り出す', () => {
    expect(shareTokenFromHash('#share=s1.z.p.abc_-')).toBe('s1.z.p.abc_-')
    expect(shareTokenFromHash('')).toBeNull()
  })
})
