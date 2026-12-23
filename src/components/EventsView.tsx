import { useState } from 'react'
import { eraAt, fmt, parseDate } from '../lib/dates'
import type { FamilyData, FamilyEvent, House } from '../lib/types'
import { agesAt, eventWho, shortName } from '../lib/views'

type Props = {
  data: FamilyData
  onEditEvent: (e: FamilyEvent) => void
  onAddHouse: () => void
  onEditHouse: (h: House) => void
  readOnly?: boolean
}

export function EventsView({ data, onEditEvent, onAddHouse, onEditHouse, readOnly }: Props) {
  const [filter, setFilter] = useState('all')
  const filters = [{ id: 'all', label: 'すべて' }, ...data.houses.map((h) => ({ id: h.id, label: h.name })), { id: 'person', label: '個人のできごと' }]
  const rows = data.events
    .filter((e) => filter === 'all' || (filter === 'person' ? e.kind === 'person' : e.kind === 'family' && e.target === filter))
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : 1))

  return (
    <section className="card" aria-label="できごとと家族グループ">
      <div className="head">
        <h2>できごと</h2>
      </div>
      <div className="seg" role="group" aria-label="しぼりこみ" style={{ marginBottom: 12, width: 'fit-content' }}>
        {filters.map((f) => (
          <button key={f.id} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="muted">{readOnly ? 'できごとはありません。' : 'まだできごとがありません。上の「＋ できごと」から追加できます。'}</p>
      ) : (
        <div className="tbl">
          <table className="t">
            <thead>
              <tr>
                <th scope="col" style={{ width: '14%' }}>日付</th>
                <th scope="col" style={{ width: '13%' }}>和暦</th>
                <th scope="col" style={{ width: '27%' }}>できごと</th>
                <th scope="col" style={{ width: '16%' }}>だれの・どの家の</th>
                <th scope="col" style={{ width: '22%' }}>その時の年齢</th>
                <th scope="col" style={{ width: '8%' }}><span className="sr">操作</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => {
                const d = parseDate(e.date)!
                return (
                  <tr key={e.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{fmt(d)}</td>
                    <td className="muted" style={{ whiteSpace: 'nowrap' }}>{eraAt(d.y, d.m, d.d)}</td>
                    <th scope="row">{e.title}{e.yearly ? '（毎年）' : ''}</th>
                    <td>{eventWho(data, e)}</td>
                    <td className="s muted">{agesAt(data, e)}</td>
                    <td>{!readOnly && <button className="btn btn-sm" onClick={() => onEditEvent(e)}>編集</button>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="head" style={{ marginTop: 24 }}>
        <h2>家族グループ</h2>
        <span className="s muted">「〇〇家」ごとにできごとをまとめられます。1人が複数の家に入れます。</span>
        <div className="grow" />
        {!readOnly && <button className="btn btn-outline" onClick={onAddHouse}>＋ 家族グループを作る</button>}
      </div>
      {data.houses.length === 0 ? (
        <p className="muted">まだ家族グループがありません。</p>
      ) : (
        <div className="houses">
          {data.houses.map((h) => (
            <div key={h.id} className="house">
              <span className="b">{h.name}</span>
              <span className="s muted">
                {h.members.map((id) => data.people.find((p) => p.id === id)).filter(Boolean).map((p) => shortName(p!)).join('・') || 'メンバーなし'}
              </span>
              <span className="s" style={{ color: 'var(--accent)' }}>できごと {data.events.filter((e) => e.kind === 'family' && e.target === h.id).length}件</span>
              {!readOnly && <div><button className="btn btn-sm" onClick={() => onEditHouse(h)}>編集</button></div>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
