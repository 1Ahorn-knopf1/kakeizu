import { useState } from 'react'
import { ageInYear, ageLabelOn, birthEra, eraAt, etoChar, etoFull, fmt, parseDate, toISO, today } from '../lib/dates'
import type { PersonInput } from '../lib/family'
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
}) {
  const { data, person: p, year } = props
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
        <dd>{p.approx ? `${p.y}年ごろ（${birthEra(p)}・年齢から推定）` : `${p.y}年${p.m}月${p.d}日（${birthEra(p)}）`}</dd>
        <dt>今の年齢</dt>
        <dd>{ageLabelOn(p, today())}</dd>
        <dt>十二支</dt>
        <dd>{etoFull(p.y)}{p.approx ? '・推定' : ''}</dd>
        <dt>{year}年</dt>
        <dd className="b" style={{ color: 'var(--accent)' }}>{ageInYear(p, year)}</dd>
        <dt>家族グループ</dt>
        <dd>{houses.length ? houses.map((h) => h.name).join('・') : 'なし'}</dd>
        {p.memo && (
          <>
            <dt>メモ</dt>
            <dd style={{ whiteSpace: 'pre-line' }}>{p.memo}</dd>
          </>
        )}
      </dl>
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
      <div className="row-btns" style={{ marginTop: 12 }}>
        <button className="btn btn-sm" onClick={props.onEdit}>編集</button>
        <button className="btn btn-sm btn-outline" onClick={props.onAddEvent}>できごとを追加</button>
        <button className="btn btn-sm btn-danger" onClick={props.onRemove}>削除</button>
      </div>
    </section>
  )
}

/* ---------- 人の追加・編集 ---------- */
export function PersonForm(props: {
  data: FamilyData
  editing: Person | null
  defaultTo: string | null
  year: number
  onSave: (input: PersonInput) => string | null
  onCancel: () => void
}) {
  const { data, editing } = props
  const first = data.people.length === 0
  const [f, setF] = useState<PersonInput>(() =>
    editing
      ? {
          name: editing.name,
          rel: editing.rel === '—' ? '' : editing.rel,
          mode: editing.approx || !editing.m ? 'age' : 'birth',
          date: editing.m && editing.d ? toISO({ y: editing.y, m: editing.m, d: editing.d }) : '',
          age: editing.approx ? String(today().y - editing.y) : '',
          link: 'none',
          to: '',
          memo: editing.memo ?? '',
        }
      : { name: '', rel: first ? '本人' : '', mode: 'birth', date: '', age: '', link: first ? 'none' : 'child', to: props.defaultTo ?? data.people[0]?.id ?? '', memo: '' },
  )
  const [err, setErr] = useState('')
  const set = (k: keyof PersonInput) => (e: { target: { value: string } }) => {
    setF({ ...f, [k]: e.target.value })
    setErr('')
  }
  const bd = parseDate(f.date)
  const a = parseInt(f.age, 10)
  let preview = '生年月日か今の年齢を入れると、ここに年齢・十二支・和暦が出ます'
  if (f.mode === 'birth' && bd) {
    const p = { y: bd.y, m: bd.m, d: bd.d } as Person
    preview = `今の年齢：${ageLabelOn(p, today())}\n十二支：${etoFull(bd.y)}\n和暦：${eraAt(bd.y, bd.m, bd.d)}${bd.m}月${bd.d}日生まれ\n${props.year}年には：${ageInYear(p, props.year)}`
  }
  if (f.mode === 'age' && !isNaN(a)) {
    const y1 = today().y - a
    preview = `生まれ年：${y1}年ごろ（${eraAt(y1, 12, 31)}）\n誕生日前なら${y1 - 1}年（${eraAt(y1 - 1, 12, 31)}）\n十二支：${etoChar(y1)}か${etoChar(y1 - 1)}（誕生日を入れると確定）\n誕生日がわからないため、カレンダーには出ません`
  }
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const r = props.onSave(f)
    if (r) setErr(r)
  }
  return (
    <section className="card edit">
      <form className="form" onSubmit={submit}>
        <h2>{editing ? `${editing.name}を編集` : first ? '最初の1人を追加' : '人を追加'}</h2>
        <div>
          <label className="lb" htmlFor="pName">名前</label>
          <input id="pName" className="fld" value={f.name} onChange={set('name')} autoComplete="off" required />
        </div>
        <div>
          <label className="lb" htmlFor="pRel">続柄（呼び方）</label>
          <input id="pRel" className="fld" placeholder="例：父、いとこ、曾祖父" value={f.rel} onChange={set('rel')} autoComplete="off" />
          {first && <p className="s muted" style={{ marginTop: 4 }}>「本人」にした人を基準に「1世代上」などと表示します</p>}
        </div>
        {!editing && !first && (
          <div className="two">
            <div>
              <label className="lb" htmlFor="pTo">だれの</label>
              <select id="pTo" className="fld" value={f.to} onChange={set('to')} disabled={f.link === 'none'}>
                {data.people.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="lb" htmlFor="pLink">つながり</label>
              <select id="pLink" className="fld" value={f.link} onChange={set('link')}>
                <option value="child">子ども</option>
                <option value="spouse">配偶者</option>
                <option value="parent">親</option>
                <option value="none">つながりなし</option>
              </select>
            </div>
          </div>
        )}
        <div>
          <span className="lb">わかる方を入れてください</span>
          <div className="seg" role="group" aria-label="入力のしかた">
            <button type="button" style={{ flex: 1 }} aria-pressed={f.mode === 'birth'} onClick={() => setF({ ...f, mode: 'birth' })}>生年月日</button>
            <button type="button" style={{ flex: 1 }} aria-pressed={f.mode === 'age'} onClick={() => setF({ ...f, mode: 'age' })}>今の年齢</button>
          </div>
        </div>
        {f.mode === 'birth' ? (
          <div>
            <label className="sr" htmlFor="pDate">生年月日</label>
            <input id="pDate" type="date" className="fld" value={f.date} onChange={set('date')} min="1850-01-01" max={toISO(today())} />
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label className="sr" htmlFor="pAge">今の年齢</label>
            <input id="pAge" type="number" inputMode="numeric" min={0} max={130} className="fld" style={{ width: 120 }} value={f.age} onChange={set('age')} />
            <span>歳</span>
          </div>
        )}
        <div className="preview" aria-live="polite">
          <span className="s muted">自動で入る内容</span>
          {'\n' + preview}
        </div>
        <div>
          <label className="lb" htmlFor="pMemo">メモ（任意）</label>
          <textarea id="pMemo" className="fld" value={f.memo} onChange={set('memo')} />
        </div>
        {err && <p role="alert" className="err">{err}</p>}
        <div className="row-btns">
          <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>{editing ? '保存する' : '追加する'}</button>
          {!first || editing ? <button type="button" className="btn" onClick={props.onCancel}>やめる</button> : null}
        </div>
      </form>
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
  const [f, setF] = useState(() =>
    editing
      ? { ...editing, person: editing.kind === 'person' ? editing.target : props.defaultPerson ?? '', house: editing.kind === 'family' ? editing.target : data.houses[0]?.id ?? '' }
      : { title: '', date: toISO(today()), kind: 'person' as FamilyEvent['kind'], yearly: false, person: props.defaultPerson ?? data.people[0]?.id ?? '', house: data.houses[0]?.id ?? '', target: '' },
  )
  const [err, setErr] = useState('')
  const d = parseDate(f.date)
  const who: Person[] =
    f.kind === 'family'
      ? ((data.houses.find((h) => h.id === f.house)?.members ?? []).map((id) => data.people.find((p) => p.id === id)).filter(Boolean) as Person[])
      : data.people.filter((p) => p.id === f.person)
  const preview = d ? `${eraAt(d.y, d.m, d.d)}${d.m}月${d.d}日\n${who.map((p) => `${shortName(p)}：${ageLabelOn(p, d)}`).join('、')}` : '日付を入れると、その時の年齢と和暦が出ます'
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const r = props.onSave({ id: editing?.id, title: f.title, date: f.date, kind: f.kind, target: f.kind === 'family' ? f.house : f.person, yearly: f.yearly })
    if (r) setErr(r)
  }
  return (
    <section className="card edit">
      <form className="form" onSubmit={submit}>
        <h2>{editing ? 'できごとを編集' : 'できごとを追加'}</h2>
        <div>
          <label className="lb" htmlFor="eTitle">できごと</label>
          <input id="eTitle" className="fld" placeholder="例：入学式、家族旅行（京都）" value={f.title} onChange={(e) => { setF({ ...f, title: e.target.value }); setErr('') }} autoComplete="off" />
        </div>
        <div>
          <label className="lb" htmlFor="eDate">日付</label>
          <input id="eDate" type="date" className="fld" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </div>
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
    <section className="card edit">
      <form className="form" onSubmit={submit}>
        <h2>{editing ? '家族グループを編集' : '家族グループを作る'}</h2>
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
