import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'
import { CalendarView } from './components/CalendarView'
import { EventsView } from './components/EventsView'
import { DetailPanel, EventForm, HouseForm, UpcomingCard, YearEventsCard } from './components/Panels'
import { PersonForm } from './components/PersonForm'
import { Settings } from './components/Settings'
import { SharePanel } from './components/SharePanel'
import { TimelineView } from './components/TimelineView'
import { TreeView } from './components/TreeView'
import { today, yearEra } from './lib/dates'
import { addPerson, emptyData, recomputeGens, removeEvent, removeHouse, removePerson, sampleData, saveEvent, saveHouse, touch, updatePerson, validate } from './lib/family'
import type { PersonInput, RelationInput } from './lib/family'
import { GhError, loadRemote, saveRemote } from './lib/github'
import type { GhConfig } from './lib/github'
import { clearAllLocal, loadGh, loadLocal, loadSync, saveGh, saveLocal, saveSync } from './lib/storage'
import type { SyncMeta } from './lib/storage'
import type { FamilyData, FamilyEvent, House } from './lib/types'

type View = 'tree' | 'time' | 'cal' | 'ev'
type Panel =
  | { t: 'detail' }
  | { t: 'person'; editId?: string }
  | { t: 'event'; edit?: FamilyEvent }
  | { t: 'house'; edit?: House }
  | { t: 'settings' }
  | { t: 'share' }
type Status = { kind: 'local' | 'saving' | 'saved' | 'error' | 'conflict' | 'loading'; text: string }

export default function App() {
  const [data, setData] = useState<FamilyData>(loadLocal)
  const [gh, setGh] = useState<GhConfig | null>(loadGh)
  const [sync, setSync] = useState<SyncMeta>(loadSync)
  const [status, setStatus] = useState<Status>({ kind: 'local', text: 'この端末に保存' })
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<View>('tree')
  const [panel, setPanel] = useState<Panel>({ t: 'detail' })
  const [year, setYear] = useState(today().y)
  const [sel, setSel] = useState<string | null>(() => {
    const d = loadLocal()
    return (d.people.find((p) => p.rel === '本人') ?? d.people[0])?.id ?? null
  })

  const dataRef = useRef(data)
  const syncRef = useRef(sync)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    dataRef.current = data
    syncRef.current = sync
  }, [data, sync])

  const updateSync = useCallback((m: SyncMeta) => {
    syncRef.current = m
    setSync(m)
    saveSync(m)
  }, [])

  const push = useCallback(
    async (cfg: GhConfig, force = false) => {
      setStatus({ kind: 'saving', text: 'GitHub に保存中…' })
      try {
        let sha = syncRef.current.sha
        if (force) sha = (await loadRemote(cfg)).sha
        const newSha = await saveRemote(cfg, dataRef.current, sha)
        updateSync({ sha: newSha, dirty: false, lastSyncedAt: new Date().toISOString() })
        setStatus({ kind: 'saved', text: `GitHub に保存済み（${new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}）` })
      } catch (e) {
        const st = e instanceof GhError ? e.status : 0
        if (st === 409 || st === 422) setStatus({ kind: 'conflict', text: '他の端末で先に保存されています。「保存先」から、どちらを残すか選んでください' })
        else setStatus({ kind: 'error', text: `GitHub に保存できませんでした：${(e as Error).message}（この端末には保存済み）` })
      }
    },
    [updateSync],
  )

  /** データを変えるときは必ずここを通す */
  const commit = useCallback(
    (next: FamilyData) => {
      setData(next)
      dataRef.current = next
      saveLocal(next)
      updateSync({ ...syncRef.current, dirty: true })
      if (gh) {
        window.clearTimeout(timer.current)
        setStatus({ kind: 'saving', text: '保存を待っています…' })
        timer.current = window.setTimeout(() => push(gh), 1200)
      } else setStatus({ kind: 'local', text: 'この端末に保存しました' })
    },
    [gh, push, updateSync],
  )

  // 起動時：GitHub から最新を読み込む
  useEffect(() => {
    const cfg = loadGh()
    if (!cfg) return
    let alive = true
    ;(async () => {
      setStatus({ kind: 'loading', text: 'GitHub から読み込み中…' })
      try {
        const r = await loadRemote(cfg)
        if (!alive) return
        const s = syncRef.current
        if (!r.data) {
          if (dataRef.current.people.length) await push(cfg)
          else setStatus({ kind: 'saved', text: 'GitHub に接続済み（まだデータなし）' })
          return
        }
        if (s.dirty && r.sha !== s.sha) {
          setStatus({ kind: 'conflict', text: 'この端末の未保存の変更と、GitHub の内容が食い違っています。「保存先」から、どちらを残すか選んでください' })
          return
        }
        if (s.dirty) return void (await push(cfg))
        setData(r.data)
        dataRef.current = r.data
        saveLocal(r.data)
        updateSync({ sha: r.sha, dirty: false, lastSyncedAt: new Date().toISOString() })
        setSel((cur) => (cur && r.data!.people.some((p) => p.id === cur) ? cur : (r.data!.people.find((p) => p.rel === '本人') ?? r.data!.people[0])?.id ?? null))
        setStatus({ kind: 'saved', text: 'GitHub から最新を読み込みました' })
      } catch (e) {
        if (alive) setStatus({ kind: 'error', text: `GitHub から読み込めませんでした：${(e as Error).message}` })
      }
    })()
    return () => {
      alive = false
    }
  }, [push, updateSync])

  // スマホでは入力画面を前面に出す（画面の一番上から見えるように）
  const sheetOpen = panel.t !== 'detail' || data.people.length === 0
  useEffect(() => {
    if (panel.t === 'detail') return
    const el = document.getElementById('panel-form')
    if (!el) return
    el.scrollTop = 0
    if (window.matchMedia('(min-width: 901px)').matches) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    el.querySelector<HTMLElement>('input, select, textarea')?.focus({ preventScroll: true })
  }, [panel])
  useEffect(() => {
    const small = window.matchMedia('(max-width: 900px)').matches
    document.body.style.overflow = small && sheetOpen && panel.t !== 'detail' ? 'hidden' : ''
  }, [sheetOpen, panel])

  // 閉じる前に未保存があれば知らせる
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (gh && syncRef.current.dirty) e.preventDefault()
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [gh])

  const connect = async (cfg: GhConfig): Promise<string | null> => {
    setBusy(true)
    try {
      const r = await loadRemote(cfg)
      const local = dataRef.current
      if (r.data && local.people.length) {
        const useRemote = window.confirm(
          `GitHub にすでにデータがあります（${r.data.people.length}人）。\n\n「OK」：GitHub のデータを読み込む（この端末の${local.people.length}人分は置き換わります）\n「キャンセル」：この端末のデータで GitHub を上書きする`,
        )
        if (!useRemote && !window.confirm('この端末のデータで GitHub のデータを上書きします。GitHub 上の以前の内容は履歴にだけ残ります。よろしいですか？')) return '接続を取りやめました'
        saveGh(cfg)
        setGh(cfg)
        if (useRemote) {
          setData(r.data)
          saveLocal(r.data)
          updateSync({ sha: r.sha, dirty: false, lastSyncedAt: new Date().toISOString() })
          setStatus({ kind: 'saved', text: 'GitHub から読み込みました' })
        } else {
          updateSync({ sha: r.sha, dirty: true, lastSyncedAt: null })
          await push(cfg)
        }
      } else if (r.data) {
        saveGh(cfg)
        setGh(cfg)
        setData(r.data)
        saveLocal(r.data)
        updateSync({ sha: r.sha, dirty: false, lastSyncedAt: new Date().toISOString() })
        setSel((r.data.people.find((p) => p.rel === '本人') ?? r.data.people[0])?.id ?? null)
        setStatus({ kind: 'saved', text: 'GitHub から読み込みました' })
      } else {
        saveGh(cfg)
        setGh(cfg)
        updateSync({ sha: null, dirty: true, lastSyncedAt: null })
        if (local.people.length) await push(cfg)
        else setStatus({ kind: 'saved', text: 'GitHub に接続しました（まだデータなし）' })
      }
      setPanel({ t: 'detail' })
      return null
    } catch (e) {
      return (e as Error).message
    } finally {
      setBusy(false)
    }
  }

  const resolveConflict = async (keep: 'remote' | 'local') => {
    if (!gh) return
    if (keep === 'remote') {
      if (!window.confirm('GitHub の内容を読み込みます。この端末でまだ保存されていない変更は消えます。よろしいですか？')) return
      const r = await loadRemote(gh)
      if (r.data) {
        setData(r.data)
        saveLocal(r.data)
      }
      updateSync({ sha: r.sha, dirty: false, lastSyncedAt: new Date().toISOString() })
      setStatus({ kind: 'saved', text: 'GitHub から読み込みました' })
    } else {
      if (!window.confirm('この端末の内容で GitHub を上書きします。他の端末で保存した変更は履歴にだけ残ります。よろしいですか？')) return
      await push(gh, true)
    }
  }

  const person = data.people.find((p) => p.id === sel) ?? null
  const era = yearEra(year)
  const minYear = Math.min(1940, ...data.people.filter((p) => p.y !== undefined).map((p) => Math.floor((p.y! - 5) / 10) * 10))
  const setY = (y: number) => setYear(Math.max(minYear, Math.min(2060, y)))

  const onSavePerson = (input: PersonInput, rel: RelationInput): string | null => {
    if (panel.t === 'person' && panel.editId) {
      const r = updatePerson(data, panel.editId, input, rel)
      if (typeof r === 'string') return r
      commit(r)
    } else {
      const r = addPerson(data, input)
      if (typeof r === 'string') return r
      commit(r.data)
      setSel(r.id)
    }
    setPanel({ t: 'detail' })
    return null
  }

  const onRemovePerson = () => {
    if (!person) return
    if (!window.confirm(`${person.name}を削除します。この人の個人のできごとも消えます。よろしいですか？`)) return
    const next = removePerson(data, person.id)
    commit(next)
    setSel((next.people.find((p) => p.rel === '本人') ?? next.people[0])?.id ?? null)
  }

  const empty = data.people.length === 0
  const editingPerson = panel.t === 'person' && panel.editId ? data.people.find((p) => p.id === panel.editId) ?? null : null
  const showPersonForm = panel.t === 'person' || (empty && panel.t !== 'settings')

  return (
    <div className="app">
      <header className="topbar">
        <h1>わが家の家系図</h1>
        <nav className="seg" aria-label="表示の切り替え">
          <button aria-pressed={view === 'tree'} onClick={() => setView('tree')}>ツリー</button>
          <button aria-pressed={view === 'time'} onClick={() => setView('time')}>年表</button>
          <button aria-pressed={view === 'cal'} onClick={() => setView('cal')}>カレンダー</button>
          <button aria-pressed={view === 'ev'} onClick={() => setView('ev')}>できごと・家族グループ</button>
        </nav>
        <div className="grow" />
        <span role="status" className={'status ' + (status.kind === 'saved' || status.kind === 'local' ? 'ok' : status.kind === 'error' || status.kind === 'conflict' ? 'err' : 'warn')}>
          {gh ? status.text : 'この端末だけに保存（GitHub 未接続）'}
        </span>
        <button className="btn" onClick={() => setPanel({ t: 'settings' })}>保存先・バックアップ</button>
        <button className="btn" onClick={() => setPanel({ t: 'share' })} disabled={empty}>共有</button>
        <button className="btn btn-outline" onClick={() => setPanel({ t: 'event' })} disabled={empty}>＋ できごと</button>
        <button className="btn btn-primary" onClick={() => setPanel({ t: 'person' })}>＋ 人を追加</button>
      </header>

      <section className="yearbar" aria-label="表示する年">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span className="s muted">表示する年</span>
          <span className="year">{year}</span>
          <span className="era">年 {era}</span>
        </div>
        <label className="sr" htmlFor="yr">西暦</label>
        <input id="yr" type="range" min={minYear} max={2060} value={year} onChange={(e) => setY(Number(e.target.value))} />
        <div className="steps">
          <button className="btn" onClick={() => setY(year - 10)}>−10</button>
          <button className="btn" onClick={() => setY(year - 1)}>−1</button>
          <button className="btn btn-outline" onClick={() => setY(today().y)}>今年</button>
          <button className="btn" onClick={() => setY(year + 1)}>＋1</button>
          <button className="btn" onClick={() => setY(year + 10)}>＋10</button>
        </div>
      </section>

      {status.kind === 'conflict' && gh && (
        <div className="main" style={{ paddingBottom: 0 }}>
          <div className="notice" role="alert" style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <span className="grow">{status.text}</span>
            <button className="btn" onClick={() => resolveConflict('remote')}>GitHub の内容を読み込む</button>
            <button className="btn" onClick={() => resolveConflict('local')}>この端末の内容で上書き</button>
          </div>
        </div>
      )}

      <main className="main">
        <div className="stage">
          {empty ? (
            <section className="card empty-state">
              <h2>家系図をはじめましょう</h2>
              <p>「最初の1人を追加」の欄から、まず「本人」を1人追加してください。そこから親・子ども・配偶者をつなげていきます。</p>
              <p className="s muted">入れた情報はこのブラウザに保存されます。GitHub の非公開リポジトリにも保存したい場合は「保存先・バックアップ」から設定できます。</p>
              {!gh && <button className="btn" onClick={() => { const d = sampleData(); commit(d); setSel('haruto') }}>架空の家族で試してみる</button>}
            </section>
          ) : view === 'tree' ? (
            <TreeView people={data.people} year={year} selected={sel} onSelect={(id) => { setSel(id); setPanel({ t: 'detail' }) }} />
          ) : view === 'time' ? (
            <TimelineView data={data} year={year} onSelect={(id) => { setSel(id); setPanel({ t: 'detail' }) }} />
          ) : view === 'cal' ? (
            <CalendarView data={data} />
          ) : (
            <EventsView data={data} onEditEvent={(e) => setPanel({ t: 'event', edit: e })} onAddHouse={() => setPanel({ t: 'house' })} onEditHouse={(h) => setPanel({ t: 'house', edit: h })} />
          )}
        </div>

        <aside className="side">
          {panel.t === 'share' && <SharePanel data={data} defaultCenter={sel} onClose={() => setPanel({ t: 'detail' })} />}
          {panel.t === 'settings' && (
            <Settings
              data={data}
              gh={gh}
              busy={busy}
              onConnect={connect}
              onDisconnect={() => {
                if (!window.confirm('このブラウザから GitHub のトークンを消します（GitHub 上のデータは消えません）。よろしいですか？')) return
                saveGh(null)
                setGh(null)
                setStatus({ kind: 'local', text: 'この端末に保存' })
              }}
              onImport={async (file) => {
                try {
                  const d = validate(JSON.parse(await file.text()))
                  if (!d) return window.alert('家系図のバックアップファイルではないようです')
                  if (!window.confirm(`バックアップ（${d.people.length}人）を読み込みます。今の内容（${data.people.length}人）は置き換わります。よろしいですか？`)) return
                  commit({ ...d, updatedAt: new Date().toISOString() })
                  setSel((d.people.find((p) => p.rel === '本人') ?? d.people[0])?.id ?? null)
                } catch {
                  window.alert('ファイルを読み込めませんでした')
                }
              }}
              onSample={() => { commit(sampleData()); setSel('haruto'); setPanel({ t: 'detail' }) }}
              onClearLocal={() => {
                if (!window.confirm('このブラウザから家系図のデータと GitHub の設定を消します。GitHub 上のデータは消えません。元に戻せません。よろしいですか？')) return
                clearAllLocal()
                setData(emptyData())
                setGh(null)
                updateSync({ sha: null, dirty: false, lastSyncedAt: null })
                setSel(null)
                setStatus({ kind: 'local', text: 'この端末に保存' })
              }}
              onClose={() => setPanel({ t: 'detail' })}
            />
          )}
          {status.kind === 'conflict' && panel.t === 'settings' && (
            <div className="row-btns">
              <button className="btn" onClick={() => resolveConflict('remote')}>GitHub の内容を読み込む</button>
              <button className="btn" onClick={() => resolveConflict('local')}>この端末の内容で上書き</button>
            </div>
          )}
          {showPersonForm && (
            <PersonForm
              key={panel.t === 'person' ? panel.editId ?? 'new' : 'first'}
              data={data}
              editing={editingPerson}
              defaultTo={sel}
              year={year}
              asSheet={panel.t === 'person'}
              onSave={onSavePerson}
              onCancel={() => setPanel({ t: 'detail' })}
            />
          )}
          {panel.t === 'event' && !empty && (
            <EventForm
              key={panel.edit?.id ?? 'new'}
              data={data}
              editing={panel.edit ?? null}
              defaultPerson={sel}
              onSave={(e) => {
                const r = saveEvent(data, e)
                if (typeof r === 'string') return r
                commit(r)
                const y = Number(e.date.slice(0, 4))
                if (y) setY(y)
                setPanel({ t: 'detail' })
                return null
              }}
              onRemove={(id) => {
                if (!window.confirm('このできごとを削除します。よろしいですか？')) return
                commit(removeEvent(data, id))
                setPanel({ t: 'detail' })
              }}
              onCancel={() => setPanel({ t: 'detail' })}
            />
          )}
          {panel.t === 'house' && (
            <HouseForm
              key={panel.edit?.id ?? 'new'}
              data={data}
              editing={panel.edit ?? null}
              onSave={(h) => {
                const r = saveHouse(data, h)
                if (typeof r === 'string') return r
                commit(r)
                setPanel({ t: 'detail' })
                return null
              }}
              onRemove={(id) => {
                if (!window.confirm('この家族グループと、そのグループのできごとを削除します。メンバーの人は消えません。よろしいですか？')) return
                commit(removeHouse(data, id))
                setPanel({ t: 'detail' })
              }}
              onCancel={() => setPanel({ t: 'detail' })}
            />
          )}
          {panel.t === 'detail' && person && (
            <DetailPanel
              data={data}
              person={person}
              year={year}
              onEdit={() => setPanel({ t: 'person', editId: person.id })}
              onAddEvent={() => setPanel({ t: 'event' })}
              onRemove={onRemovePerson}
              onAddParent={(pid) => {
                const people = data.people.map((x) => (x.id === person.id && !x.parents.includes(pid) && x.parents.length < 2 ? { ...x, parents: [...x.parents, pid] } : x))
                commit(touch({ ...data, people: recomputeGens(people) }))
              }}
            />
          )}
          {!empty && <UpcomingCard data={data} />}
          {!empty && <YearEventsCard data={data} year={year} era={era} />}
        </aside>
      </main>
    </div>
  )
}
