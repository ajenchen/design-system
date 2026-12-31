import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// `--mode size`:只給打包大小檢查用的第二次建置。react / react-dom / scheduler 不打進去(跟其他元件格同一個口徑:
// 使用端自己帶 React,換版不該動到本 repo 自己的上限);輸出在 dist/size,正式的 app 建置不受影響,要排在它後面。
const SIZE_EXTERNAL = [/^react($|\/)/, /^react-dom($|\/)/, /^scheduler($|\/)/]

export default defineConfig(({ mode }) => ({
  build: mode === 'size' ? { outDir: 'dist/size', rollupOptions: { external: SIZE_EXTERNAL } } : {},
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: [
      // 2026-05-22 Phase 1 team-distribution-roadmap:
      // 特定 prefix 必先(Vite alias array 順序生效,specific first general after)
      { find: /^@\/design-system\/(.*)$/, replacement: path.resolve(__dirname, './packages/design-system/src/$1') },
      // @/lib/* moved into packages/design-system/src/lib(Phase 1.5,2026-05-22)
      { find: /^@\/lib\/(.*)$/, replacement: path.resolve(__dirname, './packages/design-system/src/lib/$1') },
      { find: '@', replacement: path.resolve(__dirname, './src') },
    ],
  },
}))
