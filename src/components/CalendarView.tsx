import { useState } from 'react'
import { eraAt, parseDate, today } from '../lib/dates'
import type { FamilyData } from '../lib/types'
import { shortName } from '../lib/views'

export function CalendarView({ data }: { data: FamilyData }) {
  const t = today()
  const [ym, setYm] = useState({ y: t.y, m: t.m - 1 })
  const go = (dm: number) => {
    const d = new Date(ym.y, ym.m + dm, 1)
    setYm({ y: d.getFullYear(), m: d.getMonth() })
  }
  const first = new Date(ym.y, ym.m, 1).getDay()
  const dim = new Date(ym.y, ym.m + 1, 0).getDate()
  const cells: ({ day: number; items: { text: string; kind: 'bd' | 'ev' }[] } | null)[] = []
  for (let i = 0; i < first; i++) cells.push(null)
  for (let d = 1; d <= dim; d++) {
    const items: { text: string; kind: 'bd' | 'ev' }[] = data.people
      .filter((p) => p.m === ym.m + 1 && p.d === d && (p.y === undefined || ym.y >= p.y))
      .map((p) => ({ text: p.y === undefined || p.death ? `${shortName(p)} 誕生日` : `${shortName(p)} ${p.approx ? '約' : ''}${ym.y - p.y}歳`, kind: 'bd' as 'bd' | 'ev' }))
      .concat(
        data.events
          .filter((e) => {
            const x = parseDate(e.date)
            return x && x.m === ym.m + 1 && x.d === d && (e.yearly ? ym.y >= x.y : ym.y === x.y)
          })
          .map((e) => ({ text: e.title, kind: 'ev' as const })),
      )
    cells.push({ day: d, items })
  }

  return (
    <section className="card" aria-label="誕生日カレンダー">
      <div className="head">
        <button className="btn" onClick={() => go(-1)} aria-label="前の月">‹</button>
        <h2 style={{ minWidth: 150, textAlign: 'center' }} aria-live="polite">{ym.y}年{ym.m + 1}月</h2>
        <button className="btn" onClick={() => go(1)} aria-label="次の月">›</button>
        <button className="btn btn-sm" onClick={() => setYm({ y: t.y, m: t.m - 1 })}>今月</button>
        <span className="s muted">{eraAt(ym.y, ym.m + 1, 28)}</span>
        <div className="grow" />
        <span className="legend s muted" style={{ marginTop: 0 }}>
          <span><span style={{ width: 12, height: 12, borderRadius: 2, background: 'var(--warm)' }} />誕生日</span>
          <span><span style={{ width: 12, height: 12, borderRadius: 2, background: 'var(--accent)' }} />できごと</span>
        </span>
      </div>
      <div className="cal-grid" aria-hidden="true">
        {['日', '月', '火', '水', '木', '金', '土'].map((w, i) => (
          <div key={w} className={'cal-dow' + (i === 0 ? ' sun' : i === 6 ? ' sat' : '')}>{w}</div>
        ))}
      </div>
      <div className="cal-grid">
        {cells.map((c, i) => {
          if (!c) return <div key={'e' + i} className="cal-cell empty" />
          const dow = (first + c.day - 1) % 7
          const isToday = t.y === ym.y && t.m === ym.m + 1 && t.d === c.day
          return (
            <div key={c.day} className={'cal-cell' + (c.items.length ? ' has' : '')}>
              <span className={'day' + (isToday ? ' today' : dow === 0 ? ' sun' : dow === 6 ? ' sat' : '')}>
                {c.day}
                {isToday && <span className="sr">（今日）</span>}
              </span>
              {c.items.map((it, j) => (
                <span key={j} className={'pill ' + it.kind}>{it.text}</span>
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}
