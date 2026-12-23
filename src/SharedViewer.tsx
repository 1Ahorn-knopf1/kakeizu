import { useEffect, useState } from 'react'
import './App.css'
import { CalendarView } from './components/CalendarView'
import { EventsView } from './components/EventsView'
import { DetailPanel, UpcomingCard, YearEventsCard } from './components/Panels'
import { TimelineView } from './components/TimelineView'
import { TreeView } from './components/TreeView'
import { today, yearEra } from './lib/dates'
import { WrongPass, decodeShare, needsPass } from './lib/share'
import type { FamilyData } from './lib/types'

type View = 'tree' | 'time' | 'cal' | 'ev'

/**
 * 共有リンクで開いたときの、閲覧専用の画面。
 * 受け取った人のブラウザには何も保存しない（その人自身の家系図データにもさわらない）。
 */
export function SharedViewer({ token }: { token: string }) {
  const [data, setData] = useState<FamilyData | null>(null)
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<View>('tree')
  const [year, setYear] = useState(today().y)
  const [sel, setSel] = useState<string | null>(null)
  const locked = needsPass(token)

  const open = async (p = '') => {
    setBusy(true)
    setErr('')
    try {
      const d = await decodeShare(token, p)
      setData(d)
      setSel((d.people.find((x) => x.rel === '本人') ?? d.people[0])?.id ?? null)
    } catch (e) {
      setErr(e instanceof WrongPass ? '合言葉が違います' : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    // 合言葉のないリンクは、そのまま開く
    if (!locked) void Promise.resolve().then(() => open())
    // 最初の1回だけ
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!data)
    return (
      <div className="app">
        <header className="topbar">
          <h1>家系図（閲覧のみ）</h1>
        </header>
        <main className="main">
          <section className="card empty-state" style={{ maxWidth: 520 }}>
            {locked ? (
              <form className="form" style={{ width: '100%' }} onSubmit={(e) => { e.preventDefault(); void open(pass) }}>
                <h2>合言葉を入れてください</h2>
                <p className="s muted">この家系図は合言葉で守られています。送ってくれた人から聞いた合言葉を入れてください。</p>
                <label className="sr" htmlFor="vp">合言葉</label>
                <input id="vp" className="fld" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="off" />
                {err && <p role="alert" className="err">{err}</p>}
                <button className="btn btn-primary" disabled={busy || !pass}>{busy ? '確認中…' : '開く'}</button>
              </form>
            ) : (
              <p role="status">{err || '読み込み中…'}</p>
            )}
          </section>
        </main>
      </div>
    )

  const person = data.people.find((p) => p.id === sel) ?? null
  const known = data.people.filter((p) => p.y !== undefined).map((p) => Math.floor(((p.y as number) - 5) / 10) * 10)
  const minYear = Math.min(1940, ...known)
  const setY = (y: number) => setYear(Math.max(minYear, Math.min(2060, y)))
  const era = yearEra(year)
  const noop = () => {}

  return (
    <div className="app">
      <header className="topbar">
        <h1>家系図</h1>
        <span className="status warn" style={{ fontWeight: 700 }}>閲覧のみ（変更はできません）</span>
        <nav className="seg" aria-label="表示の切り替え">
          <button aria-pressed={view === 'tree'} onClick={() => setView('tree')}>ツリー</button>
          <button aria-pressed={view === 'time'} onClick={() => setView('time')}>年表</button>
          <button aria-pressed={view === 'cal'} onClick={() => setView('cal')}>カレンダー</button>
          <button aria-pressed={view === 'ev'} onClick={() => setView('ev')}>できごと</button>
        </nav>
        <div className="grow" />
        <span className="s muted">{new Date(data.updatedAt).toLocaleDateString('ja-JP')} 時点の内容</span>
      </header>
      <section className="yearbar" aria-label="表示する年">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span className="s muted">表示する年</span>
          <span className="year">{year}</span>
          <span className="era">年 {era}</span>
        </div>
        <label className="sr" htmlFor="vyr">西暦</label>
        <input id="vyr" type="range" min={minYear} max={2060} value={year} onChange={(e) => setY(Number(e.target.value))} />
        <div className="steps">
          <button className="btn" onClick={() => setY(year - 10)}>−10</button>
          <button className="btn" onClick={() => setY(year - 1)}>−1</button>
          <button className="btn btn-outline" onClick={() => setY(today().y)}>今年</button>
          <button className="btn" onClick={() => setY(year + 1)}>＋1</button>
          <button className="btn" onClick={() => setY(year + 10)}>＋10</button>
        </div>
      </section>
      <main className="main">
        <div className="stage">
          {view === 'tree' ? (
            <TreeView people={data.people} year={year} selected={sel} onSelect={setSel} />
          ) : view === 'time' ? (
            <TimelineView data={data} year={year} onSelect={setSel} />
          ) : view === 'cal' ? (
            <CalendarView data={data} />
          ) : (
            <EventsView data={data} readOnly onEditEvent={noop} onAddHouse={noop} onEditHouse={noop} />
          )}
        </div>
        <aside className="side">
          {person && <DetailPanel data={data} person={person} year={year} readOnly onEdit={noop} onAddEvent={noop} onRemove={noop} onAddParent={noop} />}
          <UpcomingCard data={data} />
          <YearEventsCard data={data} year={year} era={era} />
        </aside>
      </main>
    </div>
  )
}
