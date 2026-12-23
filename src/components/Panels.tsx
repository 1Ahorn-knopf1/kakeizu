import { useState } from 'react'
import { afterDeath, ageForView, ageLabelOn, birthEra, deathText, dateToParts, emptyParts, eraAt, etoFull, fmt, parseDate, partsToDate, toISO, today } from '../lib/dates'
import { orderLabel } from '../lib/family'
import { DateFields } from './DateFields'
import type { FamilyData, FamilyEvent, House, Person } from '../lib/types'
import { eventWho, eventsInYear, personEvents, shortName, upcoming } from '../lib/views'

/* ---------- 選んでいる人 ---------- */
export function DetailPanel(props: {
  data: FamilyData
  person: Person
  year: number
  onEdit: () => void
  onAddEvent: () => void
  onRemove: () => void
  onAddParent: (parentId: string) => void
  readOnly?: boolean
}) {
  const { data, person: p, year } = props
  const parents = p.parents.map((q) => data.people.find((x) => x.id === q)).filter(Boolean) as Person[]
  const lone = parents.length === 1 ? parents[0] : null
  const loneSpouse = lone?.spouse ? data.people.find((x) => x.id === lone.spouse) : undefined
  const spouse = p.spouse ? data.people.find((x) => x.id === p.spouse) : undefined
  const houses = data.houses.filter((h) => h.members.includes(p.id))
  const evs = personEvents(data, p)
  return (
    <section className="card" aria-label="選んでいる人">
      <p className="s muted">選んでいる人</p>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, margin: '2px 0 12px', flexWrap: 'wrap' }}>
        <h2>{p.name}</h2>
        <span className="muted">{p.rel}</span>
      </div>
      <dl className="info">
        <dt>生年月日</dt>
        <dd>
          {p.y === undefined
            ? p.m ? `${p.m}月${p.d}日（生まれ年は不明）` : '不明'
            : p.approx
              ? `${p.y}年ごろ（${birthEra(p)}・年齢から推定）`
              : `${p.y}年${p.m ? `${p.m}月${p.d}日` : '（月日不明）'}（${birthEra(p)}）`}
        </dd>
        {deathText(p) && (
          <>
            <dt>命日</dt>
            <dd>{deathText(p)}</dd>
          </>
        )}
        <dt>今の年齢</dt>
        <dd>{afterDeath(p, today()) ? `存命なら${ageLabelOn(p, today())}` : ageLabelOn(p, today())}</dd>
        <dt>十二支</dt>
        <dd>{p.y === undefined ? '不明' : etoFull(p.y) + (p.approx ? '・推定' : '')}</dd>
        <dt>{year}年</dt>
        <dd className="b" style={{ color: 'var(--accent)' }}>{afterDeath(p, year === today().y ? today() : year) ? '存命なら' : ''}{ageForView(p, year)}</dd>
        {parents.length > 0 && (
          <>
            <dt>親</dt>
            <dd>
              {parents.map((x) => x.name).join('・')}
              {p.order ? `（${orderLabel(p.sex, p.order)}）` : ''}
            </dd>
          </>
        )}
        {spouse && (
          <>
            <dt>配偶者</dt>
            <dd>{spouse.name}</dd>
          </>
        )}
        <dt>家族グループ</dt>
        <dd>{houses.length ? houses.map((h) => h.name).join('・') : 'なし'}</dd>
        {p.memo && (
          <>
            <dt>メモ</dt>
            <dd style={{ whiteSpace: 'pre-line' }}>{p.memo}</dd>
          </>
        )}
      </dl>
      {loneSpouse && !props.readOnly && (
        <div className="notice" style={{ marginTop: 12 }}>
          <p className="s">親が{lone!.name}だけになっています。{loneSpouse.name}も親にすると、線が夫婦の間から引かれます。</p>
          <button className="btn btn-sm" style={{ marginTop: 6 }} onClick={() => props.onAddParent(loneSpouse.id)}>{loneSpouse.name}も親にする</button>
        </div>
      )}
      <h3 className="s muted" style={{ marginTop: 14, fontWeight: 400 }}>この人のできごと（〇〇家のできごとも含む）</h3>
      <div className="list">
        {evs.length === 0 && <div className="muted">まだありません</div>}
        {evs.map(({ e, d }) => (
          <div key={e.id}>
            <span className="s muted" style={{ width: 82, flexShrink: 0 }}>{fmt(d)}</span>
            <span className="grow">
              {e.title}
              {e.yearly ? '（毎年）' : ''}
              {e.kind === 'family' ? `［${eventWho(data, e)}］` : ''}
            </span>
            <span className="s" style={{ color: 'var(--accent)', whiteSpace: 'nowrap' }}>{ageLabelOn(p, d)}</span>
          </div>
        ))}
      </div>
      {!props.readOnly && <div className="row-btns" style={{ marginTop: 12 }}>
        <button className="btn btn-sm" onClick={props.onEdit}>編集</button>
        <button className="btn btn-sm btn-outline" onClick={props.onAddEvent}>できごとを追加</button>
        <button className="btn btn-sm btn-danger" onClick={props.onRemove}>削除</button>
      </div>}
    </section>
  )
}

/* ---------- できごとの追加・編集 ---------- */
export function EventForm(props: {
  data: FamilyData
  editing: FamilyEvent | null
  defaultPerson: string | null
  onSave: (e: Omit<FamilyEvent, 'id'> & { id?: string }) => string | null
  onRemove: (id: string) => void
  onCancel: () => void
}) {
  const { data, editing } = props
  const [f, setF] = useState(() => {
    const e0 = editing ? parseDate(editing.date) : null
    return editing
      ? { ...editing, parts: e0 ? dateToParts(e0.y, e0.m, e0.d) : emptyParts(), person: editing.kind === 'person' ? editing.target : props.defaultPerson ?? '', house: editing.kind === 'family' ? editing.target : data.houses[0]?.id ?? '' }
      : { title: '', parts: emptyParts(), kind: 'person' as FamilyEvent['kind'], yearly: false, person: props.defaultPerson ?? data.people[0]?.id ?? '', house: data.houses[0]?.id ?? '', target: '' }
  })
  const [err, setErr] = useState('')
  const pr = partsToDate(f.parts, { needDay: true, needYear: true })
  const d = pr && typeof pr !== 'string' && pr.m && pr.y !== undefined ? { y: pr.y, m: pr.m, d: pr.d! } : null
  const who: Person[] =
    f.kind === 'family'
      ? ((data.houses.find((h) => h.id === f.house)?.members ?? []).map((id) => data.people.find((p) => p.id === id)).filter(Boolean) as Person[])
      : data.people.filter((p) => p.id === f.person)
  const preview = d ? `${eraAt(d.y, d.m, d.d)}${d.m}月${d.d}日\n${who.map((p) => `${shortName(p)}：${ageLabelOn(p, d)}`).join('、')}` : typeof pr === 'string' ? pr : '日付を入れると、その時の年齢と和暦が出ます'
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault()
    if (typeof pr === 'string') return setErr(pr)
    if (!d) return setErr('日付（年・月・日）を入れてください')
    const r = props.onSave({ id: editing?.id, title: f.title, date: toISO(d), kind: f.kind, target: f.kind === 'family' ? f.house : f.person, yearly: f.yearly })
    if (r) setErr(r)
  }
  return (
    <section className="card edit sheet" id="panel-form">
      <form className="form" onSubmit={submit}>
        <div className="sheet-head">
          <h2>{editing ? 'できごとを編集' : 'できごとを追加'}</h2>
          <button type="button" className="btn btn-sm" onClick={props.onCancel}>閉じる</button>
        </div>
        <div>
          <label className="lb" htmlFor="eTitle">できごと</label>
          <input id="eTitle" className="fld" placeholder="例：入学式、家族旅行（京都）" value={f.title} onChange={(e) => { setF({ ...f, title: e.target.value }); setErr('') }} autoComplete="off" />
        </div>
        <DateFields id="eDate" label="日付（西暦か和暦）" optionalDay={false} value={f.parts} onChange={(parts) => { setF({ ...f, parts }); setErr('') }} />
        <div>
          <span className="lb">だれのできごと？</span>
          <div className="seg" role="group" aria-label="対象">
            <button type="button" style={{ flex: 1 }} aria-pressed={f.kind === 'person'} onClick={() => setF({ ...f, kind: 'person' })}>個人</button>
            <button type="button" style={{ flex: 1 }} aria-pressed={f.kind === 'family'} onClick={() => setF({ ...f, kind: 'family' })}>〇〇家（家族）</button>
          </div>
        </div>
        {f.kind === 'person' ? (
          <div>
            <label className="sr" htmlFor="ePerson">人</label>
            <select id="ePerson" className="fld" value={f.person} onChange={(e) => setF({ ...f, person: e.target.value })}>
              {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        ) : data.houses.length === 0 ? (
          <p className="notice">先に「できごと・家族グループ」画面で家族グループ（例：山田家）を作ってください。</p>
        ) : (
          <div>
            <label className="sr" htmlFor="eHouse">家族グループ</label>
            <select id="eHouse" className="fld" value={f.house} onChange={(e) => setF({ ...f, house: e.target.value })}>
              {data.houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </div>
        )}
        <label className="check">
          <input type="checkbox" checked={f.yearly} onChange={() => setF({ ...f, yearly: !f.yearly })} />
          毎年くり返す（結婚記念日など）
        </label>
        <div className="preview" aria-live="polite">{preview}</div>
        {err && <p role="alert" className="err">{err}</p>}
        <div className="row-btns">
          <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>{editing ? '保存する' : '追加する'}</button>
          <button type="button" className="btn" onClick={props.onCancel}>やめる</button>
          {editing && <button type="button" className="btn btn-danger" onClick={() => props.onRemove(editing.id)}>削除</button>}
        </div>
      </form>
    </section>
  )
}

/* ---------- 家族グループ ---------- */
export function HouseForm(props: {
  data: FamilyData
  editing: House | null
  onSave: (h: Omit<House, 'id'> & { id?: string }) => string | null
  onRemove: (id: string) => void
  onCancel: () => void
}) {
  const { data, editing } = props
  const [name, setName] = useState(editing?.name ?? '')
  const [members, setMembers] = useState<string[]>(editing?.members ?? [])
  const [err, setErr] = useState('')
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const r = props.onSave({ id: editing?.id, name, members })
    if (r) setErr(r)
  }
  return (
    <section className="card edit sheet" id="panel-form">
      <form className="form" onSubmit={submit}>
        <div className="sheet-head">
          <h2>{editing ? '家族グループを編集' : '家族グループを作る'}</h2>
          <button type="button" className="btn btn-sm" onClick={props.onCancel}>閉じる</button>
        </div>
        <div>
          <label className="lb" htmlFor="hName">グループ名</label>
          <input id="hName" className="fld" placeholder="例：鈴木家、母方の実家" value={name} onChange={(e) => { setName(e.target.value); setErr('') }} autoComplete="off" />
        </div>
        <fieldset style={{ margin: 0, padding: 0, border: 'none' }}>
          <legend className="lb">メンバー</legend>
          <div className="two" style={{ gap: '0 12px' }}>
            {data.people.map((p) => (
              <label key={p.id} className="check">
                <input type="checkbox" checked={members.includes(p.id)} onChange={() => setMembers(members.includes(p.id) ? members.filter((x) => x !== p.id) : [...members, p.id])} />
                {p.name}
              </label>
            ))}
          </div>
        </fieldset>
        {err && <p role="alert" className="err">{err}</p>}
        <div className="row-btns">
          <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>{editing ? '保存する' : '作る'}</button>
          <button type="button" className="btn" onClick={props.onCancel}>やめる</button>
          {editing && <button type="button" className="btn btn-danger" onClick={() => props.onRemove(editing.id)}>削除</button>}
        </div>
      </form>
    </section>
  )
}

/* ---------- もうすぐ／その年 ---------- */
export function UpcomingCard({ data }: { data: FamilyData }) {
  const list = upcoming(data)
  return (
    <section className="card" aria-label="もうすぐの誕生日と予定">
      <h3 style={{ marginBottom: 8 }}>もうすぐの誕生日・予定</h3>
      <div className="list">
        {list.length === 0 && <div className="muted s">予定はまだありません</div>}
        {list.map((u) => (
          <div key={u.key}>
            <span className="b" style={{ width: 64, flexShrink: 0, color: u.kind === 'bd' ? 'var(--warm)' : 'var(--accent)' }}>{u.days === 0 ? '今日' : `${u.days}日後`}</span>
            <span className="grow">{u.label}</span>
            <span className="s muted" style={{ textAlign: 'right' }}>{u.sub}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

export function YearEventsCard({ data, year, era }: { data: FamilyData; year: number; era: string }) {
  const list = eventsInYear(data, year)
  return (
    <section className="card" aria-label="その年のできごと">
      <h3 style={{ marginBottom: 8 }}>{year}年（{era}）のできごと</h3>
      <div className="list">
        {list.length === 0 && <div className="muted s">この年のできごとはまだありません</div>}
        {list.map(({ e, d }) => (
          <div key={e.id} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
            <span>
              <span className="s muted">{d.m}/{d.d}</span>　{e.title}
              {e.yearly && year > d.y ? `（${year - d.y}年目）` : ''}
            </span>
            <span className="s muted">{eventWho(data, e)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
