import { useState } from 'react'
import { ETO_CHARS, ETO_READS, ageInYear, ageLabelOn, birthEra, dateToParts, emptyParts, eraAt, etoChar, etoFull, partsToDate, today, yearEra, yearsForEto } from '../lib/dates'
import { LINK_LABEL, orderLabel } from '../lib/family'
import type { Link, PersonInput, RelationInput } from '../lib/family'
import type { FamilyData, Person } from '../lib/types'
import { DateFields } from './DateFields'

type Props = {
  data: FamilyData
  editing: Person | null
  defaultTo: string | null
  year: number
  onSave: (input: PersonInput, rel: RelationInput) => string | null
  onCancel: () => void
  /** スマホで画面全体に重ねて出すか */
  asSheet: boolean
}

const ORDER_OPTIONS = [1, 2, 3, 4, 5, 6]

export function PersonForm({ data, editing, defaultTo, year, onSave, onCancel, asSheet }: Props) {
  const first = data.people.length === 0
  const [f, setF] = useState<PersonInput>(() =>
    editing
      ? {
          name: editing.name,
          rel: editing.rel === '—' ? '' : editing.rel,
          sex: editing.sex ?? '',
          mode: editing.approx ? 'age' : 'birth',
          birth: editing.approx ? emptyParts() : dateToParts(editing.y, editing.m, editing.d),
          age: editing.approx ? String(today().y - editing.y) : '',
          etoYear: '',
          link: 'none',
          to: '',
          order: editing.order ? String(editing.order) : '',
          memo: editing.memo ?? '',
        }
      : { name: '', rel: first ? '本人' : '', sex: '', mode: 'birth', birth: emptyParts(), age: '', etoYear: '', link: first ? 'none' : 'son', to: defaultTo ?? data.people[0]?.id ?? '', order: '', memo: '' },
  )
  const [rel, setRel] = useState<RelationInput>(() => ({
    father: editing ? editing.parents.find((q) => data.people.find((p) => p.id === q)?.sex !== 'f') ?? '' : '',
    mother: editing ? editing.parents.find((q) => data.people.find((p) => p.id === q)?.sex === 'f') ?? editing.parents[1] ?? '' : '',
    spouse: editing?.spouse ?? '',
  }))
  const [eto, setEto] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const up = (patch: Partial<PersonInput>) => {
    setF({ ...f, ...patch })
    setErr('')
  }
  const target = data.people.find((p) => p.id === f.to)
  const isChild = f.link === 'son' || f.link === 'daughter'
  const childSex = f.link === 'son' ? 'm' : 'f'
  // 次の順番の候補（同じ親の同じ性別の子の数＋1）
  const nextOrder = target ? data.people.filter((p) => p.parents.includes(target.id) && p.sex === childSex).length + 1 : 1

  // 自動で入る内容
  let preview = '生まれた年（わかれば月日も）、今の年齢、干支のどれかを入れると、ここに年齢・十二支・和暦が出ます'
  if (f.mode === 'birth') {
    const r = partsToDate(f.birth)
    if (typeof r === 'string') preview = r
    else if (r) {
      const p = { ...r } as Person
      preview = `西暦：${r.y}年${r.m ? `${r.m}月${r.d}日` : '（月日不明）'}\n和暦：${r.m ? eraAt(r.y, r.m, r.d!) + `${r.m}月${r.d}日` : yearEra(r.y)}\n今の年齢：${r.m ? ageLabelOn(p, today()) : `${today().y - r.y}歳（今年の誕生日の後）`}\n十二支：${etoFull(r.y)}\n${year}年には：${ageInYear(p, year)}`
    }
  }
  if (f.mode === 'age') {
    const a = parseInt(f.age.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)), 10)
    if (!isNaN(a)) {
      const y1 = today().y - a
      preview = `生まれ年：${y1}年ごろ（${eraAt(y1, 12, 31)}）\n誕生日前なら${y1 - 1}年（${eraAt(y1 - 1, 12, 31)}）\n十二支：${etoChar(y1)}か${etoChar(y1 - 1)}（誕生日を入れると確定）\n誕生日がわからないため、カレンダーには出ません`
    }
  }
  if (f.mode === 'eto' && f.etoYear) {
    const y = +f.etoYear
    preview = `生まれ年：${y}年（${yearEra(y)}）\n十二支：${etoFull(y)}\n今年で${today().y - y}歳\n月日はあとで「編集」から足せます`
  }

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const r = onSave(isChild && !f.order ? { ...f, order: String(nextOrder) } : f, rel)
    if (r) setErr(r)
  }
  const others = data.people.filter((p) => p.id !== editing?.id)
  const title = editing ? `${editing.name}を編集` : first ? '最初の1人を追加' : '人を追加'

  return (
    <section className={'card edit' + (asSheet ? ' sheet' : '')} id="panel-form" aria-label={title}>
      <form className="form" onSubmit={submit}>
        <div className="sheet-head">
          <h2>{title}</h2>
          {(!first || editing) && <button type="button" className="btn btn-sm" onClick={onCancel}>閉じる</button>}
        </div>
        <div>
          <label className="lb" htmlFor="pName">名前</label>
          <input id="pName" className="fld" value={f.name} onChange={(e) => up({ name: e.target.value })} autoComplete="off" />
        </div>

        {!editing && !first && (
          <div>
            <span className="lb">だれの何にあたる人？</span>
            <div className="two">
              <div>
                <label className="sr" htmlFor="pTo">だれの</label>
                <select id="pTo" className="fld" value={f.to} onChange={(e) => up({ to: e.target.value })} disabled={f.link === 'none'}>
                  {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}の</option>)}
                </select>
              </div>
              <div>
                <label className="sr" htmlFor="pLink">つながり</label>
                <select id="pLink" className="fld" value={f.link} onChange={(e) => up({ link: e.target.value as Link, order: '' })}>
                  {(Object.keys(LINK_LABEL) as Link[]).map((k) => <option key={k} value={k}>{LINK_LABEL[k]}</option>)}
                </select>
              </div>
            </div>
            {isChild && (
              <div className="chips" role="group" aria-label="何番目の子か" style={{ marginTop: 8 }}>
                {ORDER_OPTIONS.map((n) => (
                  <button type="button" key={n} aria-pressed={(f.order || String(nextOrder)) === String(n)} onClick={() => up({ order: String(n) })}>
                    {orderLabel(childSex, n)}
                  </button>
                ))}
              </div>
            )}
            {(f.link === 'husband' || f.link === 'wife') && target && (
              <p className="s muted" style={{ marginTop: 6 }}>すでに登録してある{target.name}の子どもも、この人の子どもとしてつなぎます</p>
            )}
          </div>
        )}

        {(first || editing || f.link === 'none') && (
          <div>
            <span className="lb">性別（長男・長女などの表示に使います）</span>
            <div className="chips" role="group" aria-label="性別">
              <button type="button" aria-pressed={f.sex === 'm'} onClick={() => up({ sex: 'm' })}>男性</button>
              <button type="button" aria-pressed={f.sex === 'f'} onClick={() => up({ sex: 'f' })}>女性</button>
              <button type="button" aria-pressed={f.sex === ''} onClick={() => up({ sex: '' })}>指定しない</button>
            </div>
          </div>
        )}

        {editing && (
          <fieldset className="relbox">
            <legend className="lb">つながり（直すときはここを変えます）</legend>
            <div className="two">
              <div>
                <label className="lb" htmlFor="rF">父親</label>
                <select id="rF" className="fld" value={rel.father} onChange={(e) => { setRel({ ...rel, father: e.target.value }); setErr('') }}>
                  <option value="">（なし）</option>
                  {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="lb" htmlFor="rM">母親</label>
                <select id="rM" className="fld" value={rel.mother} onChange={(e) => { setRel({ ...rel, mother: e.target.value }); setErr('') }}>
                  <option value="">（なし）</option>
                  {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </div>
            <div className="two" style={{ marginTop: 8 }}>
              <div>
                <label className="lb" htmlFor="rS">配偶者</label>
                <select id="rS" className="fld" value={rel.spouse} onChange={(e) => { setRel({ ...rel, spouse: e.target.value }); setErr('') }}>
                  <option value="">（なし）</option>
                  {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="lb" htmlFor="rO">きょうだいの順番</label>
                <select id="rO" className="fld" value={f.order} onChange={(e) => up({ order: e.target.value })}>
                  <option value="">（指定しない）</option>
                  {ORDER_OPTIONS.map((n) => <option key={n} value={n}>{orderLabel(f.sex || undefined, n)}</option>)}
                </select>
              </div>
            </div>
          </fieldset>
        )}

        <div>
          <span className="lb">生まれについて、わかるものを選んでください</span>
          <div className="seg" role="group" aria-label="入力のしかた">
            <button type="button" style={{ flex: 1 }} aria-pressed={f.mode === 'birth'} onClick={() => up({ mode: 'birth' })}>生年月日</button>
            <button type="button" style={{ flex: 1 }} aria-pressed={f.mode === 'age'} onClick={() => up({ mode: 'age' })}>今の年齢</button>
            <button type="button" style={{ flex: 1 }} aria-pressed={f.mode === 'eto'} onClick={() => up({ mode: 'eto' })}>干支</button>
          </div>
        </div>

        {f.mode === 'birth' && <DateFields id="pBirth" label="生年月日（西暦か和暦）" value={f.birth} onChange={(birth) => up({ birth })} />}
        {f.mode === 'age' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label className="sr" htmlFor="pAge">今の年齢</label>
            <input id="pAge" inputMode="numeric" className="fld" style={{ width: 120 }} value={f.age} onChange={(e) => up({ age: e.target.value })} autoComplete="off" />
            <span>歳</span>
          </div>
        )}
        {f.mode === 'eto' && (
          <div>
            <div className="chips eto" role="group" aria-label="干支">
              {ETO_CHARS.map((c, i) => (
                <button type="button" key={c} aria-pressed={eto === i} onClick={() => { setEto(i); up({ etoYear: '' }) }} aria-label={`${c}（${ETO_READS[i]}）`}>
                  {c}
                </button>
              ))}
            </div>
            {eto !== null && (
              <>
                <p className="lb" style={{ marginTop: 10 }}>{ETO_CHARS[eto]}年（{ETO_READS[eto]}）生まれの候補。近いものを選んでください</p>
                <div className="cands">
                  {yearsForEto(eto, 1900).map((y) => (
                    <button type="button" key={y} aria-pressed={f.etoYear === String(y)} onClick={() => up({ etoYear: String(y) })}>
                      <span className="b">{y}年</span>
                      <span className="s">{yearEra(y)}</span>
                      <span className="s">今年{today().y - y}歳</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        <div className="preview" aria-live="polite">
          <span className="s muted">自動で入る内容</span>
          {'\n' + preview}
        </div>

        <div>
          <label className="lb" htmlFor="pRel">呼び方（空けておくと「〇〇の長男」などが自動で入ります）</label>
          <input id="pRel" className="fld" placeholder="例：父、いとこ、曾祖父" value={f.rel} onChange={(e) => up({ rel: e.target.value })} autoComplete="off" />
          {first && <p className="s muted" style={{ marginTop: 4 }}>「本人」にした人を基準に「1世代上」などと表示します</p>}
        </div>
        <div>
          <label className="lb" htmlFor="pMemo">メモ（任意）</label>
          <textarea id="pMemo" className="fld" value={f.memo} onChange={(e) => up({ memo: e.target.value })} />
        </div>
        {err && <p role="alert" className="err">{err}</p>}
        <div className="row-btns">
          <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>{editing ? '保存する' : '追加する'}</button>
          {(!first || editing) && <button type="button" className="btn" onClick={onCancel}>やめる</button>}
        </div>
        {editing && <p className="s muted">いまの生年月日：{editing.approx ? `${editing.y}年ごろ（推定）` : `${editing.y}年${editing.m ? `${editing.m}月${editing.d}日` : ''}（${birthEra(editing)}）`}</p>}
      </form>
    </section>
  )
}
