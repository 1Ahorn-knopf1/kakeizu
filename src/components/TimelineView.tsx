import { useMemo, useState } from 'react'
import { afterDeath, ageInYear, birthKey, eraAt, fmt, parseDate } from '../lib/dates'
import type { FamilyData, Person } from '../lib/types'
import { eventPeople } from '../lib/views'

type Props = { data: FamilyData; year: number; onSelect: (id: string) => void }

const TRACK = 880

export function TimelineView({ data, year, onSelect }: Props) {
  const [tip, setTip] = useState<string>('')
  const people = data.people
  const top = Math.min(...people.map((p) => p.gen))
  const known = people.filter((p) => p.y !== undefined).map((p) => p.y as number)
  const minYear = Math.min(1940, Math.floor((Math.min(2000, ...known) - 5) / 10) * 10)
  const span = 2060 - minYear
  const X = (y: number) => 4 + ((y - minYear) * TRACK) / span
  const col = (g: number) => (g - top <= 0 ? '#8c96c8' : g - top === 1 ? '#2f3e8f' : '#1a2150')
  const sorted = useMemo(
    () => people.slice().sort((a, b) => birthKey(a) - birthKey(b)),
    [people],
  )
  const H = 44 + sorted.length * 44
  const step = span > 150 ? 20 : 10
  const ticks: number[] = []
  for (let y = minYear; y <= 2060; y += step) ticks.push(y)
  const cy = Math.max(minYear, Math.min(2060, year))

  const marks = (p: Person) =>
    data.events
      .filter((e) => !e.yearly && eventPeople(data, e).includes(p))
      .map((e) => ({ e, d: parseDate(e.date)! }))

  return (
    <section className="card" aria-label="年表">
      <div className="head">
        <h2>年表</h2>
        <span className="s muted">年上の人が上、年下の人が下。縦線が表示中の年、青い印がその人のできごと（押すと内容が出ます）</span>
      </div>
      <p className="s" aria-live="polite" style={{ minHeight: 18, marginBottom: 6, color: 'var(--accent)' }}>{tip}</p>
      <div style={{ overflowX: 'auto' }}>
        <div style={{ display: 'flex', width: 180 + TRACK + 20 }}>
          <div className="tl-names" style={{ width: 180, flexShrink: 0 }}>
            <div style={{ borderTop: 'none' }} />
            {sorted.map((p) => (
              <div key={p.id}>
                <button onClick={() => onSelect(p.id)} style={{ border: 'none', background: 'none', padding: 0, textAlign: 'left' }}>
                  <span className="b">{p.name}</span>
                  <br />
                  <span className="s muted">
                    {p.rel}・{p.y === undefined ? '生年不明' : p.approx ? `${p.y}年ごろ` : p.m ? `${p.y}.${p.m}.${p.d}` : `${p.y}年`}
                  </span>
                </button>
              </div>
            ))}
          </div>
          <div style={{ position: 'relative', width: TRACK + 20, height: H, flexShrink: 0 }}>
            {ticks.map((y) => (
              <div key={y}>
                <span className="s muted" style={{ position: 'absolute', top: 2, left: X(y), transform: 'translateX(-50%)', textAlign: 'center', lineHeight: 1.3, whiteSpace: 'pre-line' }}>
                  {y + '\n' + eraAt(y, 12, 31).replace('年', '')}
                </span>
                <span style={{ position: 'absolute', top: 44, left: X(y), width: 1, height: H - 44, background: 'var(--line-soft)' }} />
              </div>
            ))}
            {sorted.map((p, i) => {
              const r = 44 + i * 44
              return (
                <div key={p.id}>
                  {p.y !== undefined && (() => {
                    const end = p.death?.y !== undefined ? Math.max(p.y, p.death.y + ((p.death.m ?? 12) - 1) / 12) : 2060
                    return (
                      <>
                        <div style={{ position: 'absolute', left: X(p.y), width: Math.max(4, X(end) - X(p.y)), top: r + 17, height: 10, borderRadius: 5, background: col(p.gen) }} />
                        {end < 2060 && <div title="ご逝去のあと" style={{ position: 'absolute', left: X(end), width: X(2060) - X(end), top: r + 20, height: 4, borderRadius: 2, background: '#d5d8e0' }} />}
                      </>
                    )
                  })()}
                  {marks(p).map(({ e, d }) => (
                    <button
                      key={e.id}
                      className="mark"
                      title={`${fmt(d)} ${e.title}`}
                      aria-label={`${fmt(d)} ${e.title}`}
                      onClick={() => setTip(`${p.name}：${fmt(d)}（${eraAt(d.y, d.m, d.d)}）${e.title}`)}
                      style={{ left: X(d.y + (d.m - 1) / 12) - 6, top: r + 16 }}
                    />
                  ))}
                  {p.y !== undefined && year >= p.y && (
                    <span className="chip" style={{ left: Math.min(X(cy) + 6, TRACK - 60), top: r + 10 }}>
                      {afterDeath(p, year) ? '存命なら' : ''}{ageInYear(p, year)}
                    </span>
                  )}
                </div>
              )
            })}
            <div aria-hidden="true" style={{ position: 'absolute', top: 38, left: X(cy) - 1, width: 2, height: H - 38, background: 'var(--warm)' }} />
          </div>
        </div>
      </div>
    </section>
  )
}
