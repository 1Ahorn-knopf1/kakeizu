import { useMemo, useState } from 'react'
import { buildSubset, candidates, encodeShare } from '../lib/share'
import type { ShareScope } from '../lib/share'
import type { FamilyData } from '../lib/types'

const DEGREES = [
  { n: 1, label: '1親等（親・子）' },
  { n: 2, label: '2親等（＋祖父母・孫・きょうだい）' },
  { n: 3, label: '3親等（＋おじ・おば・おい・めい・曾祖父母）' },
  { n: 4, label: '4親等（＋いとこ）' },
  { n: 6, label: 'もっと広く（6親等まで）' },
]

export function SharePanel({ data, defaultCenter, onClose }: { data: FamilyData; defaultCenter: string | null; onClose: () => void }) {
  const [s, setS] = useState<ShareScope>({ mode: 'all', center: defaultCenter ?? data.people[0]?.id ?? '', degree: 2, spouses: true, events: true, memo: false, excluded: [] })
  const [pass, setPass] = useState('')
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const list = useMemo(() => candidates(data, s), [data, s])
  const count = list.filter((p) => !s.excluded.includes(p.id)).length
  const up = (patch: Partial<ShareScope>) => {
    setS({ ...s, ...patch })
    setLink('')
    setMsg('')
  }

  const make = async () => {
    setBusy(true)
    try {
      const token = await encodeShare(buildSubset(data, s), pass)
      setLink(`${location.origin}${location.pathname}#share=${token}`)
    } catch (e) {
      setMsg(`リンクを作れませんでした：${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setMsg('リンクをコピーしました')
    } catch {
      setMsg('コピーできませんでした。下の欄を長押しして選んでください')
    }
  }
  const send = async () => {
    try {
      await navigator.share({ title: '家系図（閲覧のみ）', url: link })
    } catch {
      /* 取りやめたときは何もしない */
    }
  }

  return (
    <section className="card edit sheet" id="panel-form" aria-label="閲覧専用で共有">
      <div className="form">
        <div className="sheet-head">
          <h2>閲覧専用で共有</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>閉じる</button>
        </div>
        <div className="helper s" style={{ lineHeight: 1.8 }}>
          リンクを受け取った人は<b>見るだけ</b>で、あなたの家系図を変えることはできません。
          リンクの中に、選んだ範囲の家系図が入ります（いま作った時点の内容です。あとで直した分は入りません）。
          <br />
          <b>一度送ったリンクは取り消せません。</b>合言葉を付けると、合言葉を知らない人は開けません。
        </div>

        <div>
          <span className="lb">共有する範囲</span>
          <div className="seg" role="group" aria-label="共有する範囲">
            <button type="button" style={{ flex: 1 }} aria-pressed={s.mode === 'all'} onClick={() => up({ mode: 'all', excluded: [] })}>全体</button>
            <button type="button" style={{ flex: 1 }} aria-pressed={s.mode === 'around'} onClick={() => up({ mode: 'around', excluded: [] })}>選んだ人の近くだけ</button>
          </div>
        </div>
        {s.mode === 'around' && (
          <div className="relrows">
            <label htmlFor="shC">中心にする人</label>
            <select id="shC" className="fld" value={s.center} onChange={(e) => up({ center: e.target.value, excluded: [] })}>
              {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <label htmlFor="shD">どこまで</label>
            <select id="shD" className="fld" value={s.degree} onChange={(e) => up({ degree: Number(e.target.value), excluded: [] })}>
              {DEGREES.map((d) => <option key={d.n} value={d.n}>{d.label}</option>)}
            </select>
          </div>
        )}
        <div>
          {s.mode === 'around' && (
            <label className="check"><input type="checkbox" checked={s.spouses} onChange={() => up({ spouses: !s.spouses })} />その人たちの配偶者も入れる</label>
          )}
          <label className="check"><input type="checkbox" checked={s.events} onChange={() => up({ events: !s.events })} />できごと（入学式・家族旅行など）も入れる</label>
          <label className="check"><input type="checkbox" checked={s.memo} onChange={() => up({ memo: !s.memo })} />メモも入れる</label>
        </div>

        <fieldset style={{ margin: 0, padding: 0, border: 'none', minWidth: 0 }}>
          <legend className="lb">共有する人（{count}人）。外したい人はチェックを外してください</legend>
          <div className="two" style={{ gap: '0 12px', maxHeight: 240, overflow: 'auto' }}>
            {list.map((p) => (
              <label key={p.id} className="check">
                <input type="checkbox" checked={!s.excluded.includes(p.id)} onChange={() => up({ excluded: s.excluded.includes(p.id) ? s.excluded.filter((x) => x !== p.id) : [...s.excluded, p.id] })} />
                {p.name}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="lb" htmlFor="shP">合言葉（おすすめ。リンクとは別の方法で伝えてください）</label>
          <input id="shP" className="fld" value={pass} onChange={(e) => { setPass(e.target.value); setLink('') }} autoComplete="off" placeholder="例：家族だけが知っている言葉" />
        </div>

        <button type="button" className="btn btn-primary" onClick={make} disabled={busy || count === 0}>{busy ? '作成中…' : '閲覧専用のリンクを作る'}</button>

        {link && (
          <div className="helper">
            <p className="s" style={{ marginBottom: 6 }}>
              できました（{count}人{pass ? '・合言葉つき' : '・合言葉なし'}）。{!pass && 'リンクを知っている人は誰でも見られます。'}
            </p>
            <label className="sr" htmlFor="shL">共有リンク</label>
            <textarea id="shL" className="fld" readOnly value={link} onFocus={(e) => e.currentTarget.select()} style={{ height: 72, fontSize: 'var(--fs-s)' }} />
            <div className="row-btns" style={{ marginTop: 8 }}>
              <button type="button" className="btn" onClick={copy}>リンクをコピー</button>
              {'share' in navigator && <button type="button" className="btn" onClick={send}>LINE などで送る</button>}
            </div>
          </div>
        )}
        {msg && <p role="status" className="s" style={{ color: 'var(--accent)' }}>{msg}</p>}
      </div>
    </section>
  )
}
