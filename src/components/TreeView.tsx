import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { afterDeath, ageForView, birthEra, etoChar, today } from '../lib/dates'
import { CARD_H, CARD_W, STEP_Y, layoutTree } from '../lib/layout'
import type { Person } from '../lib/types'

const MIN = 0.2
const MAX = 1.6

type Props = { people: Person[]; year: number; selected: string | null; onSelect: (id: string) => void }

export function TreeView({ people, year, selected, onSelect }: Props) {
  const L = useMemo(() => layoutTree(people), [people])
  const box = useRef<HTMLDivElement>(null)
  const fitZoom = useCallback(() => {
    const w = box.current?.clientWidth ?? 800
    return Math.max(MIN, Math.min(1, (w - 8) / L.width))
  }, [L.width])
  const [zoom, setZoomState] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 700 ? 0.5 : 1))
  const zoomRef = useRef(zoom)
  /** 指の間（cx, cy）を中心に拡大・縮小する */
  const setZoom = useCallback((z: number, cx?: number, cy?: number) => {
    const el = box.current
    const nz = Math.max(MIN, Math.min(MAX, z))
    const old = zoomRef.current
    zoomRef.current = nz
    setZoomState(nz)
    if (el) {
      const mx = cx ?? el.clientWidth / 2
      const my = cy ?? el.clientHeight / 2
      const sx = ((el.scrollLeft + mx) * nz) / old - mx
      const sy = ((el.scrollTop + my) * nz) / old - my
      requestAnimationFrame(() => {
        el.scrollLeft = sx
        el.scrollTop = sy
      })
    }
  }, [])
  // スマホでは最初に全体が入る大きさにする
  useEffect(() => {
    if (window.innerWidth >= 700) return
    const id = requestAnimationFrame(() => setZoom(fitZoom()))
    return () => cancelAnimationFrame(id)
    // 最初の1回だけ
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // 2本指のピンチと、パソコンのトラックパッドのピンチ（ctrl＋ホイール）
  useEffect(() => {
    const el = box.current
    if (!el) return
    let start: { d: number; z: number } | null = null
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const mid = (t: TouchList) => {
      const r = el.getBoundingClientRect()
      return [(t[0].clientX + t[1].clientX) / 2 - r.left, (t[0].clientY + t[1].clientY) / 2 - r.top]
    }
    const ts = (e: TouchEvent) => {
      if (e.touches.length === 2) start = { d: dist(e.touches), z: zoomRef.current }
    }
    const tm = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !start) return
      e.preventDefault()
      const [cx, cy] = mid(e.touches)
      setZoom((start.z * dist(e.touches)) / start.d, cx, cy)
    }
    const te = (e: TouchEvent) => {
      if (e.touches.length < 2) start = null
    }
    const wh = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      setZoom(zoomRef.current * Math.exp(-e.deltaY / 200), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('touchstart', ts, { passive: true })
    el.addEventListener('touchmove', tm, { passive: false })
    el.addEventListener('touchend', te)
    el.addEventListener('wheel', wh, { passive: false })
    return () => {
      el.removeEventListener('touchstart', ts)
      el.removeEventListener('touchmove', tm)
      el.removeEventListener('touchend', te)
      el.removeEventListener('wheel', wh)
    }
  }, [setZoom])
  const self = people.find((p) => p.rel === '本人')
  const base = self ? self.gen : L.gens[0]
  const genName = (g: number) => {
    const d = g - base
    if (!self) return `${L.gens.indexOf(g) + 1}段目`
    return d === 0 ? '本人の世代' : d < 0 ? `${-d}世代上` : `${d}世代下`
  }

  return (
    <section className="card" aria-label="家系図">
      <div className="head">
        <h2>家系図</h2>
        <span className="s muted">{people.length}人・年齢は{year === today().y ? '今日の時点' : `${year}年の誕生日を迎えた後`}の満年齢</span>
        <div className="grow" />
        <div className="zoombar" role="group" aria-label="表示の大きさ">
          <button className="btn" onClick={() => setZoom(zoom / 1.25)} aria-label="縮小">－</button>
          <span className="s muted" style={{ minWidth: 40, textAlign: 'center' }} aria-live="polite">{Math.round(zoom * 100)}%</span>
          <button className="btn" onClick={() => setZoom(zoom * 1.25)} aria-label="拡大">＋</button>
          <button className="btn" onClick={() => setZoom(fitZoom())}>全体</button>
          <button className="btn" onClick={() => setZoom(1)}>標準</button>
        </div>
      </div>
      <p className="s muted" style={{ marginBottom: 6 }}>2本の指で広げる・つまむと拡大・縮小できます</p>
      <div className="tree-scroll" ref={box}>
        <div style={{ position: 'relative', width: L.width * zoom, height: L.height * zoom }}>
          <div style={{ position: 'absolute', left: 0, top: 0, width: L.width, height: L.height, transform: `scale(${zoom})`, transformOrigin: '0 0' }}>
            {L.gens.map((g, i) => (
              <span key={g} className="s muted" style={{ position: 'absolute', left: 0, top: 10 + i * STEP_Y + CARD_H / 2 - 8 }}>
                {genName(g)}
              </span>
            ))}
            {L.lines.map((l, i) => (
              <div key={i} aria-hidden="true" style={{ position: 'absolute', left: l.x, top: l.y, width: l.w, height: l.h, background: l.kind === 'spouse' ? 'var(--warm)' : '#9aa0ae' }} />
            ))}
            {people.map((p) => {
              const q = L.pos[p.id]
              const born = p.y === undefined || year >= p.y
              const passed = afterDeath(p, year === today().y ? today() : year)
              return (
                <button
                  key={p.id}
                  className={'tree-card' + (selected === p.id ? ' sel' : '') + (born ? '' : ' unborn') + (passed ? ' passed' : '')}
                  style={{ left: q.x, top: q.y, width: CARD_W, height: CARD_H }}
                  onClick={() => onSelect(p.id)}
                  aria-pressed={selected === p.id}
                >
                  <span className="r1">
                    <span>{p.name}</span>
                    <span>{passed ? <span className="late">存命なら</span> : null}{ageForView(p, year)}</span>
                  </span>
                  <span className="s">{p.rel}{p.death && (p.death.y === undefined || year >= p.death.y) ? `・${p.death.y ?? ''}${p.death.y ? '年' : ''}ご逝去` : ''}</span>
                  <span className="s">
                    {p.y === undefined ? (p.m ? `誕生日 ${p.m}/${p.d}・生年不明` : '生年月日 不明') : `${etoChar(p.y)}年${p.approx ? '？' : ''}・${birthEra(p)}生`}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div className="legend s muted">
        <span><span style={{ width: 20, height: 3, background: 'var(--warm)' }} />夫婦</span>
        <span><span style={{ width: 20, height: 2, background: '#9aa0ae' }} />親子</span>
        <span><span style={{ width: 14, height: 10, border: '2px dashed #9aa0ae' }} />その年はまだ生まれていない</span>
      </div>
    </section>
  )
}
