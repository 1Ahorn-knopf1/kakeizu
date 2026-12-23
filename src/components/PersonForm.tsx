import { useState } from 'react'
import { ETO_CHARS, ETO_READS, ageInYear, ageLabelOn, birthEra, dateToParts, emptyParts, eraAt, etoFull, partsToDate, today, yearEra, yearsForEto } from '../lib/dates'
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
          birth: dateToParts(editing.y, editing.m, editing.d),
          approx: !!editing.approx,
          link: 'none',
          to: '',
          order: editing.order ? String(editing.order) : '',
          memo: editing.memo ?? '',
          death: editing.death ? dateToParts(editing.death.y, editing.death.m, editing.death.d) : emptyParts(),
        }
      : { name: '', rel: first ? '本人' : '', sex: '', birth: emptyParts(), approx: false, link: first ? 'none' : 'son', to: defaultTo ?? data.people[0]?.id ?? '', order: '', memo: '', death: emptyParts() },
  )
  const [rel, setRel] = useState<RelationInput>(() => ({
    father: editing ? editing.parents.find((q) => data.people.find((p) => p.id === q)?.sex !== 'f') ?? '' : '',
    mother: editing ? editing.parents.find((q) => data.people.find((p) => p.id === q)?.sex === 'f') ?? editing.parents[1] ?? '' : '',
    spouse: editing?.spouse ?? '',
  }))
  const [eto, setEto] = useState<number | null>(null)
  const [helper, setHelper] = useState<'' | 'eto' | 'age'>('')
  const [age, setAge] = useState('')
  const [showExtra, setShowExtra] = useState(() => !!editing?.death)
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

  // 自動で入る内容（年は西暦に結びつけて表示）
  const r = partsToDate(f.birth)
  let preview = '生年月日は、わかるところだけで大丈夫です。空のままでも登録できます（年齢は「不明」になります）'
  if (typeof r === 'string') preview = r
  else if (r) {
    const lines: string[] = []
    if (r.y !== undefined) {
      const p = { ...r, approx: f.approx } as Person
      lines.push(`西暦：${r.y}年${r.m ? `${r.m}月${r.d}日` : '（月日不明）'}${f.approx ? '（今の年齢から推定）' : ''}`)
      lines.push(`和暦：${r.m ? eraAt(r.y, r.m, r.d!) + `${r.m}月${r.d}日` : yearEra(r.y)}`)
      lines.push(`十二支：${etoFull(r.y)}`)
      lines.push(`今の年齢：${r.m && !f.approx ? ageLabelOn(p, today()) : `${f.approx ? '約' : ''}${today().y - r.y}歳（今年の誕生日の後）`}`)
      lines.push(`${year}年には：${ageInYear(p, year)}`)
    } else {
      lines.push(`誕生日：${r.m}月${r.d}日（生まれ年は不明）`)
      lines.push('年がわからなければ、下の「干支から選ぶ」「今の年齢から」で決められます')
    }
    preview = lines.join('\n')
  }
  const setYear = (y: number, approx: boolean) => {
    setF({ ...f, birth: { ...f.birth, era: '西暦', y: String(y) }, approx })
    setErr('')
  }
  const applyAge = () => {
    const a = parseInt(age.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)), 10)
    if (isNaN(a) || a < 0 || a > 130) return setErr('年齢は0〜130で入れてください')
    const t = today()
    // 誕生日がわかっていれば、今年の誕生日が来たかどうかで正確に決まる
    if (r && typeof r !== 'string' && r.m && r.d) {
      const before = t.m < r.m || (t.m === r.m && t.d < r.d)
      setYear(t.y - a - (before ? 1 : 0), false)
    } else setYear(t.y - a, true)
    setHelper('')
  }

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault()
    // 生まれ年がわからず順番も選んでいないときは、今いるきょうだいの次にする
    const noYear = !(r && typeof r !== 'string' && r.y !== undefined)
    const res = onSave(isChild && !f.order && noYear ? { ...f, order: String(nextOrder) } : f, rel)
    if (res) setErr(res)
  }
  const others = data.people.filter((p) => p.id !== editing?.id)
  const kids = editing ? data.people.filter((p) => p.parents.includes(editing.id)) : []
  const sibs = editing && editing.parents.length ? data.people.filter((p) => p.id !== editing.id && p.parents.some((q) => editing.parents.includes(q))) : []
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
                <button type="button" aria-pressed={f.order === ''} onClick={() => up({ order: '' })}>生まれ順で自動</button>
                {ORDER_OPTIONS.map((n) => (
                  <button type="button" key={n} aria-pressed={f.order === String(n)} onClick={() => up({ order: String(n) })}>
                    {orderLabel(childSex, n)}
                  </button>
                ))}
              </div>
            )}
            {['olderBrother', 'youngerBrother', 'olderSister', 'youngerSister'].includes(f.link) && target && !target.parents.length && (
              <p className="s muted" style={{ marginTop: 6 }}>{target.name}の親がまだ登録されていないので、「（名前未登録）」の親をつくってつなぎます。あとで名前を入れられます</p>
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
            <legend className="lb">つながり（1行ずつ。直すときは右の欄を変えます）</legend>
            <div className="relrows">
              <label htmlFor="rF">父親</label>
              <select id="rF" className="fld" value={rel.father} onChange={(e) => { setRel({ ...rel, father: e.target.value }); setErr('') }}>
                <option value="">（いない・わからない）</option>
                {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <label htmlFor="rM">母親</label>
              <select id="rM" className="fld" value={rel.mother} onChange={(e) => { setRel({ ...rel, mother: e.target.value }); setErr('') }}>
                <option value="">（いない・わからない）</option>
                {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <label htmlFor="rS">配偶者</label>
              <select id="rS" className="fld" value={rel.spouse} onChange={(e) => { setRel({ ...rel, spouse: e.target.value }); setErr('') }}>
                <option value="">（いない）</option>
                {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <label htmlFor="rO">きょうだいの順番</label>
              <select id="rO" className="fld" value={f.order} onChange={(e) => up({ order: e.target.value })}>
                <option value="">（指定しない）</option>
                {ORDER_OPTIONS.map((n) => <option key={n} value={n}>{orderLabel(f.sex || undefined, n)}</option>)}
              </select>
              <span className="rl">子ども</span>
              <span className="rv">{kids.length ? kids.map((k) => `${k.name}${k.order ? `（${orderLabel(k.sex, k.order)}）` : ''}`).join('\n') : 'いない'}</span>
              <span className="rl">きょうだい</span>
              <span className="rv">{sibs.length ? sibs.map((k) => `${k.name}${k.order ? `（${orderLabel(k.sex, k.order)}）` : ''}`).join('\n') : 'いない'}</span>
            </div>
            <p className="s muted" style={{ marginTop: 6 }}>子どもは、その子の「編集」で父親・母親を選ぶとつながります</p>
          </fieldset>
        )}

        <DateFields
          id="pBirth"
          label="生年月日（西暦か和暦）"
          value={f.birth}
          onChange={(birth) => {
            setF({ ...f, birth, approx: birth.y !== f.birth.y || (birth.m && birth.d) ? false : f.approx })
            setErr('')
          }}
        />
        <div>
          <span className="lb">生まれ年がわからないときは</span>
          <div className="chips">
            <button type="button" aria-pressed={helper === 'eto'} onClick={() => setHelper(helper === 'eto' ? '' : 'eto')}>干支から選ぶ</button>
            <button type="button" aria-pressed={helper === 'age'} onClick={() => setHelper(helper === 'age' ? '' : 'age')}>今の年齢から</button>
          </div>
        </div>
        {helper === 'age' && (
          <div className="helper">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label className="sr" htmlFor="pAge">今の年齢</label>
              <input id="pAge" inputMode="numeric" className="fld" style={{ width: 100 }} value={age} onChange={(e) => setAge(e.target.value)} autoComplete="off" />
              <span>歳</span>
              <button type="button" className="btn btn-outline" onClick={applyAge}>この年齢で生まれ年を入れる</button>
            </div>
            <p className="s muted" style={{ marginTop: 6 }}>誕生日（月・日）も入れてあれば、生まれ年が正確に決まります</p>
          </div>
        )}
        {helper === 'eto' && (
          <div className="helper">
            <div className="chips eto" role="group" aria-label="干支">
              {ETO_CHARS.map((c, i) => (
                <button type="button" key={c} aria-pressed={eto === i} onClick={() => setEto(i)} aria-label={`${c}（${ETO_READS[i]}）`}>
                  {c}
                </button>
              ))}
            </div>
            {eto !== null && (
              <>
                <p className="lb" style={{ marginTop: 10 }}>{ETO_CHARS[eto]}年（{ETO_READS[eto]}）生まれの候補。選ぶと上の生年月日の「年」に入ります</p>
                <div className="cands">
                  {yearsForEto(eto, 1900).map((y) => (
                    <button type="button" key={y} aria-pressed={f.birth.era === '西暦' && f.birth.y === String(y)} onClick={() => { setYear(y, false); setHelper('') }}>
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
          <button type="button" className="btn btn-sm" aria-expanded={showExtra} onClick={() => setShowExtra(!showExtra)}>
            {showExtra ? '補足を閉じる' : '＋ 補足（命日など）'}
          </button>
        </div>
        {showExtra && (
          <div className="helper">
            <DateFields id="pDeath" label="命日（ご逝去の日）" value={f.death ?? emptyParts()} onChange={(death) => up({ death })} />
            <p className="s muted" style={{ marginTop: 6 }}>入れると、家系図に「ご逝去」と小さく添えます。命日のあとの年も、存命なら何歳かを表示します。</p>
          </div>
        )}
        <div>
          <label className="lb" htmlFor="pMemo">メモ（任意）</label>
          <textarea id="pMemo" className="fld" value={f.memo} onChange={(e) => up({ memo: e.target.value })} />
        </div>
        {err && <p role="alert" className="err">{err}</p>}
        <div className="row-btns">
          <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>{editing ? '保存する' : '追加する'}</button>
          {(!first || editing) && <button type="button" className="btn" onClick={onCancel}>やめる</button>}
        </div>
        {editing && <p className="s muted">いまの生年月日：{editing.y === undefined ? (editing.m ? `${editing.m}月${editing.d}日（年は不明）` : '不明') : `${editing.y}年${editing.approx ? 'ごろ' : ''}${editing.m ? `${editing.m}月${editing.d}日` : ''}（${birthEra(editing)}）`}</p>}
      </form>
    </section>
  )
}
