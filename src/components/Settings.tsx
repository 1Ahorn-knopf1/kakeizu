import { useRef, useState } from 'react'
import type { GhConfig } from '../lib/github'
import type { FamilyData } from '../lib/types'

type Props = {
  data: FamilyData
  gh: GhConfig | null
  busy: boolean
  onConnect: (cfg: GhConfig) => Promise<string | null>
  onDisconnect: () => void
  onImport: (file: File) => void
  onSample: () => void
  onClearLocal: () => void
  onClose: () => void
}

export function Settings(props: Props) {
  const { gh } = props
  const [f, setF] = useState<GhConfig>(gh ?? { owner: '', repo: 'kakeizu-data', token: '', path: 'family.json', branch: 'main' })
  const [err, setErr] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const isPhone = typeof navigator !== 'undefined' && /iPhone|Android|Mobile/i.test(navigator.userAgent)
  const tokenParams = new URLSearchParams({ name: isPhone ? 'kakeizu-phone' : 'kakeizu', description: '家系図アプリ（データ用リポジトリのみ）', expires_in: '90', contents: 'write' })
  if (f.owner) tokenParams.set('target_name', f.owner)
  const tokenUrl = `https://github.com/settings/personal-access-tokens/new?${tokenParams}`
  const set = (k: keyof GhConfig) => (e: { target: { value: string } }) => {
    setF({ ...f, [k]: e.target.value.trim() })
    setErr('')
  }
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(props.data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `kakeizu-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const connect = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!f.owner || !f.repo || !f.token) return setErr('ユーザー名・リポジトリ名・トークンを入れてください')
    const r = await props.onConnect({ ...f, path: f.path || 'family.json', branch: f.branch || 'main' })
    if (r) setErr(r)
  }

  return (
    <section className="card edit sheet" id="panel-form" aria-label="保存先とバックアップ">
      <div className="head">
        <h2>保存先とバックアップ</h2>
        <div className="grow" />
        <button className="btn btn-sm" onClick={props.onClose}>閉じる</button>
      </div>

      <h3>GitHub の非公開リポジトリに保存</h3>
      {gh ? (
        <div className="form" style={{ marginTop: 8 }}>
          <p>
            接続中：<span className="b">{gh.owner}/{gh.repo}</span> の <span className="b">{gh.path}</span>
          </p>
          <p className="s muted">トークンはこのブラウザの中だけに保存されています。共用のパソコンでは使い終わったら「接続を解除」してください。</p>
          <div className="row-btns">
            <button className="btn btn-danger" onClick={props.onDisconnect}>接続を解除（このブラウザからトークンを消す）</button>
          </div>
        </div>
      ) : (
        <form className="form" onSubmit={connect} style={{ marginTop: 8 }}>
          <ol className="steps-list s">
            <li>GitHub で<b>非公開（Private）</b>のリポジトリを作る（例：kakeizu-data）</li>
            <li>
              <a href={tokenUrl} target="_blank" rel="noreferrer">トークンの作成画面</a>
              を開く（名前・期限90日・Contents の読み書きは入力済み）。「Only select repositories」でデータ用リポジトリだけを選ぶ
            </li>
            <li>「Contents」が <b>Read and write</b> になっているのを確かめて「Generate token」を押す</li>
            <li>表示されたトークンを下に貼り付ける（チャットなど他の場所には貼らない）</li>
          </ol>
          <div className="two">
            <div>
              <label className="lb" htmlFor="gOwner">GitHub ユーザー名</label>
              <input id="gOwner" className="fld" value={f.owner} onChange={set('owner')} autoComplete="off" autoCapitalize="off" spellCheck={false} />
            </div>
            <div>
              <label className="lb" htmlFor="gRepo">データ用リポジトリ名</label>
              <input id="gRepo" className="fld" value={f.repo} onChange={set('repo')} autoComplete="off" autoCapitalize="off" spellCheck={false} />
            </div>
          </div>
          <div>
            <label className="lb" htmlFor="gToken">トークン</label>
            <input id="gToken" className="fld" type="password" value={f.token} onChange={set('token')} autoComplete="off" spellCheck={false} />
          </div>
          <details>
            <summary className="s muted" style={{ cursor: 'pointer', minHeight: 32 }}>詳しい設定</summary>
            <div className="two" style={{ marginTop: 8 }}>
              <div>
                <label className="lb" htmlFor="gPath">ファイル名</label>
                <input id="gPath" className="fld" value={f.path} onChange={set('path')} />
              </div>
              <div>
                <label className="lb" htmlFor="gBranch">ブランチ</label>
                <input id="gBranch" className="fld" value={f.branch} onChange={set('branch')} />
              </div>
            </div>
          </details>
          {err && <p role="alert" className="err">{err}</p>}
          <button type="submit" className="btn btn-primary" disabled={props.busy}>{props.busy ? '確認中…' : '接続を確かめて保存先にする'}</button>
          <p className="s muted">公開（Public）リポジトリを指定した場合は、保存しません。</p>
        </form>
      )}

      <h3 style={{ marginTop: 20 }}>バックアップ</h3>
      <div className="row-btns" style={{ marginTop: 8 }}>
        <button className="btn" onClick={exportJson} disabled={!props.data.people.length}>ファイルに書き出す</button>
        <button className="btn" onClick={() => fileRef.current?.click()}>ファイルから読み込む</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) props.onImport(file); e.target.value = '' }} />
      </div>

      <h3 style={{ marginTop: 20 }}>そのほか</h3>
      <div className="row-btns" style={{ marginTop: 8 }}>
        {props.data.people.length === 0 && !gh && <button className="btn" onClick={props.onSample}>架空の家族で試す</button>}
        <button className="btn btn-danger" onClick={props.onClearLocal}>このブラウザのデータを消す</button>
      </div>
    </section>
  )
}
