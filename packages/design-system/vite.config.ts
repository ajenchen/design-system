// 2026-05-22 Phase 1 team-distribution-roadmap:Vite library build for @qijenchen/design-system
// Per Decision A2(user 2026-05-22「照你建議做啊 我要世界級的」):vite build --lib(復用既有 Vite)
//
// Output:dist/index.{js,mjs,cjs} + dist/index.d.ts(via tsc emit separately, see tsconfig.json declaration:true)
// Consumer:`import { Button } from '@qijenchen/design-system'` 走 barrel,or subpath per package.json exports
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { globSync } from 'node:fs'
import { deterministicViteOutputPlugin, orderedModuleGraphPlugin } from './vite-deterministic-output.mjs'
import { devDisplayNamesPlugin } from './vite-dev-display-names.mjs'
import { dropInnerPureMarksPlugin, stripCommentsPlugin } from './vite-strip-comments.mjs'
import { publicFileTest, reexportOncePlugin } from './vite-reexport-once.mjs'
import pkg from './package.json' with { type: 'json' }

// Phase 5.1 2026-05-25:加 per-component / per-pattern index.ts 為 explicit entries
// → vite preserveModules 不會 inline 這些 re-export shim,emit dist/components/<Dir>/index.js
// → package.json exports `./components/*` → `./dist/components/*/index.js` 真正可用
const componentEntries = Object.fromEntries(
  globSync('src/{components,patterns}/**/index.ts', { cwd: __dirname })
    .map((p) => [
      p.replace(/^src\//, '').replace(/\.ts$/, ''),
      path.resolve(__dirname, p),
    ]),
)

// 2026-07-14 API 策展 A(tokens/* exports 收窄至 dist 編譯品):token JS mirrors 也要 explicit
// entries — 純 re-export facade(只轉出口別處宣告值的 token 模組;tokens/uiSize/icon-size.ts 2026-07-14 時是這種,
// 0.1.0-beta.161 起改由它自己宣告 ICON_SIZE)非 entry 時會被 rollup 收合省略 → dist/tokens/uiSize/icon-size.js 不存在 →
// package.json `./tokens/*` → dist 映射 ERR_MODULE_NOT_FOUND。entry 化保證每個 token 模組
// 都有對應 dist chunk(對齊 componentEntries 同款理由)。
const tokenEntries = Object.fromEntries(
  globSync('src/tokens/**/*.ts', { cwd: __dirname })
    .filter((p) => !p.endsWith('.d.ts') && !p.endsWith('.spec.ts'))
    .map((p) => [
      p.replace(/^src\//, '').replace(/\.ts$/, ''),
      path.resolve(__dirname, p),
    ]),
)

// 使用端進得去的檔 = package.json 的 exports。`lib/dev-warnings.js` 不在裡面,但使用端的檢查照路徑讀它的提醒清單(scripts/audit-consumer-a11y.mjs),名單照留。
const isExported = publicFileTest(pkg.exports)
const isPublic = (fileName: string) => isExported(fileName) || fileName === 'lib/dev-warnings.js'

export default defineConfig({
  // Vite pads removed CSS imports to their original (absolute-path-dependent) length.
  // Normalize that inert placeholder after every other bundle hook so npm packs are
  // byte-identical across local, Claude, Codex, and hosted checkout roots.
  // orderedModuleGraphPlugin:同一份原始碼不管機器忙不忙,打出來逐位元組相同。
  // devDisplayNamesPlugin:元件的 displayName 只在開發時給;執行時會拿來認元件的那幾個照留。
  plugins: [orderedModuleGraphPlugin(), devDisplayNamesPlugin(__dirname), stripCommentsPlugin(__dirname), react(), dropInnerPureMarksPlugin(), reexportOncePlugin({ isPublic }), deterministicViteOutputPlugin()],
  // 不替每一塊 `jsx(…)` 加「沒用到可以丟」的標記:2,400 多個、約 38 KB,而元件函式裡的 `jsx(…)` 幾乎都用得到。
  // 量過 11 格 size-limit:樣式不變,各元件壓縮後只差 0–38 位元組。最外層要丟的(`forwardRef`、`named` …)原始碼自己寫標記,照樣留著。
  esbuild: { jsxSideEffects: true },
  resolve: {
    alias: [
      // Internal package imports(specific-first per Vite alias ordering)
      { find: /^@\/design-system\/(.*)$/, replacement: path.resolve(__dirname, 'src/$1') },
      // Internal lib(cn utility etc.)— 2026-05-22 Phase 1.5 moved from root src/lib into package
      { find: /^@\/lib\/(.*)$/, replacement: path.resolve(__dirname, 'src/lib/$1') },
    ],
  },
  build: {
    lib: {
      entry: {
        index: path.resolve(__dirname, 'src/index.ts'),
        ...componentEntries,
        ...tokenEntries,
      },
      formats: ['es'],
      fileName: 'index',
    },
    // 語法基準 ES2020。Vite 預設還會照 Chrome 87 / Safari 14 把 `?.` 拆成 `x == null ? void 0 : …`,每個元件都多一截;
    // 樣式用的 Tailwind v4 最低就是 Chrome 111 / Safari 16.4 / Firefox 128(https://tailwindcss.com/docs/compatibility),拆了也沒有瀏覽器用得到(BL-1319)。
    target: 'es2020',
    sourcemap: true,
    minify: false, // 程式保持可讀,便於 consumer debug;註解另外拿掉(vite-strip-comments.mjs)
    rollupOptions: {
      external: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        /^@radix-ui\//,
        /^@dnd-kit\//,
        '@tanstack/react-table',
        '@tanstack/react-virtual',
        'class-variance-authority',
        'clsx',
        'cmdk',
        'date-fns',
        'embla-carousel-react',
        'lucide-react',
        'react-day-picker',
        'react-hook-form',  // 2026-07-05 D3:beta.80 漏列 → 整包 inline 進 dist(gzip 15.3KB + sourcemap)
        'react-remove-scroll',  // 2026-09-29 OE13:Dialog 並存捲動鎖直接 import(Radix 的相依,現為 DS 直接相依);漏列會跟 react-hook-form 一樣整包 inline
        'aria-hidden',  // 2026-09-29 OE13 同族:lib/overlay-coexistence.ts 直接 import hideOthers(Radix 的相依;2026-10-07 前是 suppressOthers,換掉的理由見該檔 inertOutside);先前沒列 → dist 已 inline(dist/lib/overlay-coexistence.js 找不到 import 只找得到內文)
        'react-zoom-pan-pinch',
        'recharts',
        'sonner',
        'tailwind-merge',
        'tailwindcss',
      ],
      output: {
        preserveModules: true,
        preserveModulesRoot: 'src',
        entryFileNames: '[name].js',
        // P1.3 Phase 4.8 fix(Figma audit):rename default 'style.css' bundle
        // (來自 date-grid.tsx 的 `import 'react-day-picker/style.css'` side-effect)
        // 避免 consumer 看到 dist/style.css 誤以為是 DS bundle entry。
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'style.css' || assetInfo.names?.includes('style.css')) {
            return 'react-day-picker.css'
          }
          return '[name][extname]'
        },
      },
    },
    outDir: 'dist',
    emptyOutDir: true,
  },
})
