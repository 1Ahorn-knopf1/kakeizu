import { useMemo, useState } from 'react'
import { ageInYear, birthEra, etoChar } from '../lib/dates'
import { CARD_H, CARD_W, STEP_Y, layoutTree } from '../lib/layout'
import type { Person } from '../lib/types'

type Props = { people: Person[]; year: number; selected: string | null; onSelect: (id: string) => void }

export function TreeView({ people, year, selected, onSelect }: Props) {
  const [zoom, setZoom] = useState(1)
  const L = useMemo(() => layoutTree(people), [people])
  const self = people.find((p) => p.rel === '本人')
  const base = self ? self.gen : L.gens[0]
  const genName = (g: number) => {
    const d = g - base
    return d === 0 ? (self ? '本人の世代' : '1段目') : d < 0 ? `${-d}世代上` : `${d}世代下`
  }

  return (
    <section className="card" aria-label="家系図">
      <div className="head">
        <h2>家系図</h2>
        <span className="s muted">{people.length}人・年齢は{year}年の誕生日を迎えた後の満年齢</span>
        <div className="grow" />
        <div className="seg" role="group" aria-label="表示の大きさ">
          <button aria-pressed={zoom < 1} onClick={() => setZoom(0.65)}>全体を見る</button>
          <button aria-pressed={zoom === 1} onClick={() => setZoom(1)}>標準</button>
        </div>
      </div>
      <div className="tree-scroll">
        <div style={{ position: 'relative', width: L.width * zoom, height: L.height * zoom }}>
          <div style={{ position: 'absolute', left: 0, top: 0, width: L.width, height: L.height, transform: `scale(${zoom})`, transformOrigin: '0 0' }}>
            {L.gens.map((g, i) => (
              <span key={g} className="s muted" style={{ position: 'absolute', left: 0, top: 10 + i * STEP_Y + CARD_H / 2 - 8 }}>
                {genName(g)}
              </span>
            ))}
            {L.lines.map((l, i) => (
              <div key={i} aria-hidden="true" style={{ position: 'absolute', left: l.x, top: l.y, width: l.w, height: l.h, background: l.kind === 'spouse' ? 'var(--warm)' : '#9aa0ae' }} />
            ))}
            {people.map((p) => {
              const q = L.pos[p.id]
              const born = year >= p.y
              return (
                <button
                  key={p.id}
                  className={'tree-card' + (selected === p.id ? ' sel' : '') + (born ? '' : ' unborn')}
                  style={{ left: q.x, top: q.y, width: CARD_W, height: CARD_H }}
                  onClick={() => onSelect(p.id)}
                  aria-pressed={selected === p.id}
                >
                  <span className="r1">
                    <span>{p.name}</span>
                    <span>{ageInYear(p, year)}</span>
                  </span>
                  <span className="s">{p.rel}</span>
                  <span className="s">
                    {etoChar(p.y)}年{p.approx ? '？' : ''}・{birthEra(p)}生
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div className="legend s muted">
        <span><span style={{ width: 20, height: 3, background: 'var(--warm)' }} />夫婦</span>
        <span><span style={{ width: 20, height: 2, background: '#9aa0ae' }} />親子</span>
        <span><span style={{ width: 14, height: 10, border: '2px dashed #9aa0ae' }} />その年はまだ生まれていない</span>
      </div>
    </section>
  )
}
