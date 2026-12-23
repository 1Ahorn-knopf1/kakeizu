import { useRef } from 'react'
import { ERA_NAMES, etoChar, normNum, partsToDate, yearEra } from '../lib/dates'
import type { DateParts, EraName } from '../lib/dates'

const OFFSET: Record<EraName, number> = { 西暦: 0, 令和: 2018, 平成: 1988, 昭和: 1925, 大正: 1911, 明治: 1867 }

/** 暦を切りかえたとき、同じ年をその暦の数字に直す（西暦と結びつける） */
function switchEra(v: DateParts, era: EraName): DateParts {
  const n = parseInt(normNum(v.y), 10)
  if (!n) return { ...v, era }
  const western = n + OFFSET[v.era]
  const local = western - OFFSET[era]
  return { ...v, era, y: era === '西暦' || (local >= 1 && local <= 99) ? String(local) : v.y }
}

/**
 * 年月日の入力欄。カレンダーは出さず、キーボードか音声で入れる。
 * 暦は西暦・令和・平成・昭和・大正・明治から選べる。
 */
export function DateFields({ id, value, onChange, label, optionalDay = true }: { id: string; value: DateParts; onChange: (v: DateParts) => void; label: string; optionalDay?: boolean }) {
  const mRef = useRef<HTMLInputElement>(null)
  const dRef = useRef<HTMLInputElement>(null)
  const set = (k: keyof DateParts) => (e: { target: { value: string } }) => {
    const v = e.target.value
    onChange({ ...value, [k]: v })
    // 入れ終わったら次の欄へ自動で移る（年→月→日）
    const n = normNum(v)
    if (k === 'y' && n.length >= (value.era === '西暦' ? 4 : 2)) mRef.current?.focus()
    if (k === 'm' && (n.length >= 2 || (n.length === 1 && +n >= 2))) dRef.current?.focus()
  }
  const onEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const next = e.currentTarget.id.endsWith('-y') ? mRef : dRef
    next.current?.focus()
  }
  return (
    <fieldset className="datefields">
      <legend className="lb">
        {label}
        {optionalDay && <span className="muted">（月・日がわからなければ空けたままで大丈夫）</span>}
      </legend>
      <div className="date-row">
        <label className="sr" htmlFor={id + '-era'}>暦</label>
        <select id={id + '-era'} className="fld era" value={value.era} onChange={(e) => onChange(switchEra(value, e.target.value as EraName))}>
          {ERA_NAMES.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <span className="unit-wrap">
          <label className="sr" htmlFor={id + '-y'}>年</label>
          <input id={id + '-y'} className="fld num" inputMode="numeric" autoComplete="off" placeholder={value.era === '西暦' ? '1962' : '37'} value={value.y} onChange={set('y')} onKeyDown={onEnter} enterKeyHint="next" />
          <span>年</span>
        </span>
        <span className="unit-wrap">
          <label className="sr" htmlFor={id + '-m'}>月</label>
          <input id={id + '-m'} ref={mRef} className="fld num2" inputMode="numeric" autoComplete="off" value={value.m} onChange={set('m')} onKeyDown={onEnter} enterKeyHint="next" />
          <span>月</span>
        </span>
        <span className="unit-wrap">
          <label className="sr" htmlFor={id + '-d'}>日</label>
          <input id={id + '-d'} ref={dRef} className="fld num2" inputMode="numeric" autoComplete="off" value={value.d} onChange={set('d')} enterKeyHint="done" />
          <span>日</span>
        </span>
      </div>
      {(() => {
        const r = partsToDate(value)
        if (!r || typeof r === 'string' || r.y === undefined) return null
        return (
          <p className="s" style={{ marginTop: 6, color: 'var(--accent)' }}>
            ＝ 西暦{r.y}年・{yearEra(r.y)}・{etoChar(r.y)}年
          </p>
        )
      })()}
    </fieldset>
  )
}
