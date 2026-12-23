import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { SharedViewer } from './SharedViewer.tsx'
import { shareTokenFromHash } from './lib/share.ts'

// 共有リンク（#share=…）で開いたときは、閲覧専用の画面だけを出す
const token = shareTokenFromHash(location.hash)

createRoot(document.getElementById('root')!).render(<StrictMode>{token ? <SharedViewer token={token} /> : <App />}</StrictMode>)

// 開いたまま共有リンクに切りかえたときも、正しい画面にする
window.addEventListener('hashchange', () => {
  if (!!shareTokenFromHash(location.hash) !== !!token) location.reload()
})
