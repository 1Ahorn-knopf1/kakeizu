import { ERA_NAMES } from '../lib/dates'
import type { DateParts, EraName } from '../lib/dates'

/**
 * 年月日の入力欄。カレンダーは出さず、キーボードか音声で入れる。
 * 暦は西暦・令和・平成・昭和・大正・明治から選べる。
 */
export function DateFields({ id, value, onChange, label, optionalDay = true }: { id: string; value: DateParts; onChange: (v: DateParts) => void; label: string; optionalDay?: boolean }) {
  const set = (k: keyof DateParts) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value })
  return (
    <fieldset className="datefields">
      <legend className="lb">
        {label}
        {optionalDay && <span className="muted">（月・日がわからなければ空けたままで大丈夫）</span>}
      </legend>
      <div className="date-row">
        <label className="sr" htmlFor={id + '-era'}>暦</label>
        <select id={id + '-era'} className="fld era" value={value.era} onChange={(e) => onChange({ ...value, era: e.target.value as EraName })}>
          {ERA_NAMES.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <span className="unit-wrap">
          <label className="sr" htmlFor={id + '-y'}>年</label>
          <input id={id + '-y'} className="fld num" inputMode="numeric" autoComplete="off" placeholder={value.era === '西暦' ? '1962' : '37'} value={value.y} onChange={set('y')} />
          <span>年</span>
        </span>
        <span className="unit-wrap">
          <label className="sr" htmlFor={id + '-m'}>月</label>
          <input id={id + '-m'} className="fld num2" inputMode="numeric" autoComplete="off" value={value.m} onChange={set('m')} />
          <span>月</span>
        </span>
        <span className="unit-wrap">
          <label className="sr" htmlFor={id + '-d'}>日</label>
          <input id={id + '-d'} className="fld num2" inputMode="numeric" autoComplete="off" value={value.d} onChange={set('d')} />
          <span>日</span>
        </span>
      </div>
    </fieldset>
  )
}
