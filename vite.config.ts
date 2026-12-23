import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// GitHub Pages ではリポジトリ名の下に置かれるので、相対パスで出力する
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { environment: 'node' },
})
