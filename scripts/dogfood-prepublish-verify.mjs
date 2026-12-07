#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group Q 「prepublish 攔「ship 出去裝不起來」」 sha:4e766328325a
 * @gate-contract
 *   保證: 本 commit 打包的 DS + storybook-config 在全新、**不鎖版**的最小專案(react@19 / vite@7 / tailwind@4)裝得起來、
 *         vite build 過;出貨檔含 ds-canonical 與 scoped AGENTS/CLAUDE、bin qijenchen-ds-init 可執行且開出的產品 repo 釘剛打包的版號
 *         —— 抓「裝完才發現少宣告的 peer」(beta.1–10 的 lucide-react / react-is 類)。2026-12-07 起每個 PR 在 ci.yml
 *         verify-fresh-consumer 跑(BL-279 規格 (4);原本只在叫 deep audit 時才跑,第 87 項)。
 *   紅: 任一步失敗即 exit 1 並印該步:Step 0 鏡像漂移 / Step 3 安裝 / 4.5 出貨清單指名缺哪個檔 / 4.6 bin 沒裝、執行失敗或釘錯版號 /
 *       Step 5 vite build(附完整輸出)。弄壞一次看它紅的兩面對照組**還沒做**(本機 npm 封閉跑不了;接進 PR CI 時記為 BL-279 待補)。
 *   綠: 五步都過才 exit 0。安裝刻意不鎖版、跟 registry 最新相容版走,結果會隨上游變 —— 上游 peer 變了就該紅,這正是它要抓的;
 *       網路失敗也是 exit 1(不分「上游壞」與「連不上」,紅了先看 Step 3 輸出)。
 */
// dogfood-prepublish-verify.mjs — pre-publish 真實 consumer install + vite build verify
//
// Why: beta.1-10 連 ship 多次「裝完才發現少 transitive peer dep」class bug
//   (lucide-react / react-is / etc.) — release.yml audit gates 沒 catch,只有 Netlify
//   consumer build 才炸。
//   本 script 在 publish 前 simulate fresh consumer install + vite build,
//   提前 catch missing peer dep。
//
// 流程:
//   1. npm pack DS + storybook-config to tmp
//   2. mkdtemp 全新 consumer project
//   3. npm install 兩 tarball + react + react-dom + vite
//   4. 寫 minimal App.tsx import 各 component + vite build
//   5. 0 error pass / 任一 error fail with full log
//
// 加進 release.yml audit gates → fail 該 block publish。

import { mkdtempSync, writeFileSync, mkdirSync, existsSync, readFileSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DS = join(REPO_ROOT, 'packages/design-system')
const SB = join(REPO_ROOT, 'packages/storybook-config')
const NPM_CLI = join(REPO_ROOT, 'node_modules/npm/bin/npm-cli.js')

function runNode(entrypoint, args, { cwd = REPO_ROOT } = {}) {
  console.log(`$ node ${entrypoint} ${args.join(' ')}`)
  return execFileSync(process.execPath, ['--', entrypoint, ...args], {
    cwd,
    shell: false,
    stdio: 'inherit',
  })
}

function runNpm(args, { cwd = REPO_ROOT, capture = false } = {}) {
  console.log(`$ node ${NPM_CLI} ${args.join(' ')}`)
  const output = execFileSync(process.execPath, ['--', NPM_CLI, ...args], {
    cwd,
    encoding: capture ? 'utf8' : undefined,
    shell: false,
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  })
  return capture ? output.trim() : output
}

// Step 0: canonical/provider projection drift gate (canonical ds-canonical sources own policy;
// npm mirrors and provider homes are deterministic outputs only).
console.log('=== Step 0: ds-canonical mirror drift check ===')
try {
  runNode(join(REPO_ROOT, 'scripts/sync-ds-canonical.mjs'), ['--check'])
} catch {
  console.error('❌ ds-canonical mirror drift — run `npm run sync:ds-canonical` then re-commit before publish')
  process.exit(1)
}

// Step 1: pack
console.log('=== Step 1: pack DS + storybook-config ===')
const packDir = mkdtempSync(join(tmpdir(), 'ds-dogfood-pack-'))
const dsTgz = runNpm(['pack', '--pack-destination', packDir], { cwd: DS, capture: true })
const sbTgz = runNpm(['pack', '--pack-destination', packDir], { cwd: SB, capture: true })
console.log('  packed:', dsTgz, sbTgz)

// Step 2: fresh consumer project
console.log('=== Step 2: fresh consumer project ===')
const consumerDir = mkdtempSync(join(tmpdir(), 'ds-dogfood-consumer-'))
console.log('  consumer:', consumerDir)
runNpm(['init', '-y'], { cwd: consumerDir })

// Step 3: install
console.log('=== Step 3: install ===')
runNpm([
  'install',
  '--no-audit',
  '--no-fund',
  join(packDir, dsTgz),
  join(packDir, sbTgz),
  'react@19',
  'react-dom@19',
  'vite@7',
  '@vitejs/plugin-react@5',
  'tailwindcss@4',
  '@tailwindcss/vite@4',
  'typescript@5',
], { cwd: consumerDir })

// Step 4: write minimal App.tsx + index.html + vite.config + globals.css
console.log('=== Step 4: write consumer app ===')
const srcDir = join(consumerDir, 'src')
mkdirSync(srcDir, { recursive: true })

writeFileSync(join(consumerDir, 'index.html'), `<!doctype html>
<html><head><title>Dogfood</title></head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>
`)

writeFileSync(join(consumerDir, 'vite.config.ts'), `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({ plugins: [react(), tailwindcss()] })
`)

writeFileSync(join(consumerDir, 'tsconfig.json'), JSON.stringify({
  compilerOptions: {
    target: 'ES2022',
    lib: ['ES2022', 'DOM'],
    module: 'ESNext',
    moduleResolution: 'bundler',
    jsx: 'react-jsx',
    strict: true,
    skipLibCheck: true,
    esModuleInterop: true,
    isolatedModules: true,
    noEmit: false,
  },
  include: ['src'],
}, null, 2))

writeFileSync(join(srcDir, 'globals.css'), `@import 'tailwindcss';
@import '@qijenchen/design-system/styles/tokens';
@source '../node_modules/@qijenchen/design-system/src/**/*.{js,ts,jsx,tsx}';
`)

// Cover MAJOR component families to surface missing peer deps:
//   Button(lucide-react)/ Chart(recharts → react-is)/ DataTable(tanstack)/
//   Dialog(radix)/ Sortable(dnd-kit)/ DatePicker(react-day-picker)
writeFileSync(join(srcDir, 'main.tsx'), `import { createRoot } from 'react-dom/client'
import { TooltipProvider, Button, Avatar, Dialog, Chart, DataTable } from '@qijenchen/design-system'
import './globals.css'
createRoot(document.getElementById('root')!).render(
  <TooltipProvider>
    <Button variant="primary">Hello</Button>
    <Avatar name="W" />
  </TooltipProvider>
)
`)

// Step 4.5: verify ds-canonical + scoped AGENTS/CLAUDE instructions + spec.md ship
console.log('=== Step 4.5: verify ds-canonical + scoped AGENTS/CLAUDE instructions ship ===')
const dsRoot = join(consumerDir, 'node_modules/@qijenchen/design-system')
const canonicalChecks = [
  ['AGENTS.md', 'scoped package AGENTS.md'],
  ['CLAUDE.md', 'CLAUDE.md'],
  ['ds-canonical/skills', 'ds-canonical/skills/'],
  ['ds-canonical/hooks', 'ds-canonical/hooks/'],
  ['ds-canonical/rules', 'ds-canonical/rules/'],
  ['ds-canonical/references', 'ds-canonical/references/'],
  ['ds-canonical/commands', 'ds-canonical/commands/'],
  ['src/components/Button/button.spec.md', 'Button spec.md'],
  // C-prime fork 治理 corpus(fork 取得治理的命脈;漏 ship = fork 完全拿不到治理)
  ['ds-canonical/fork/manifest.json', 'fork manifest(dispatcher 清單)'],
  ['ds-canonical/fork/hooks', 'fork hook bodies(機械強制)'],
  ['ds-canonical/fork/launchers/fork-governance-dispatcher.sh', 'fork 接線骨架(sync-all 刷新源)'],
  ['ds-canonical/fork/launchers/settings-hooks.json', 'fork settings hooks 模板'],
  // fork hook 依賴的 registry(漏 ship → opacity/layout-space hook 在 fork 降級 fallback、失去 radius/typography/elevation block-list)
  ['src/tokens/utility-registry.json', 'utility-registry(fork opacity/layout-space hook 依賴)'],
]
for (const [path, label] of canonicalChecks) {
  if (!existsSync(join(dsRoot, path))) {
    console.error(`❌ ${label} NOT shipped to npm pack(${path})`)
    process.exit(1)
  }
  console.log(`✓ ${label} shipped`)
}

// Step 4.6: verify CLI bin
console.log('=== Step 4.6: verify bin qijenchen-ds-init ===')
const binPath = join(consumerDir, 'node_modules/.bin/qijenchen-ds-init')
if (!existsSync(binPath)) {
  console.error('❌ qijenchen-ds-init bin not installed')
  process.exit(1)
}
console.log('✓ qijenchen-ds-init bin available')
// 真的跑一次已安裝的 bin(2026-11-30 起它從套件內附的 product-template 開新產品 repo):寫進全新暫存資料夾、必須 exit 0,
// 產品 repo 的關鍵檔都在(.npmrc / .gitignore 是 npm pack 會丟的 dotfile,payload 以 blob 帶過去),而且釘的是剛打包的這一版。
// 逐檔等價(與 buildPublishedTemplateMirror 比)由 scripts/test-product-template-init.mjs 負責,這裡只驗安裝後的入口真的能用。
const initTarget = join(mkdtempSync(join(tmpdir(), 'ds-dogfood-init-')), 'product')
try {
  runNode(binPath, [initTarget], { cwd: consumerDir })
} catch {
  console.error('❌ qijenchen-ds-init 執行失敗(見上方輸出)')
  process.exit(1)
}
const installedVersion = JSON.parse(readFileSync(join(dsRoot, 'package.json'), 'utf8')).version
for (const path of ['package.json', 'AGENTS.md', 'CLAUDE.md', '.npmrc', '.gitignore', 'apps/template/package.json', 'governance/lock.json', 'scripts/setup-workspace.mjs']) {
  if (!existsSync(join(initTarget, path))) {
    console.error(`❌ qijenchen-ds-init 產出的產品 repo 缺 ${path}`)
    process.exit(1)
  }
}
const scaffoldPin = JSON.parse(readFileSync(join(initTarget, 'package.json'), 'utf8')).dependencies?.['@qijenchen/design-system']
if (scaffoldPin !== installedVersion) {
  console.error(`❌ qijenchen-ds-init 產出的 package.json 釘 @qijenchen/design-system ${scaffoldPin},應為剛打包的 ${installedVersion}`)
  process.exit(1)
}
console.log(`✓ qijenchen-ds-init 建出產品 repo(釘 @qijenchen/design-system ${installedVersion})`)
rmSync(dirname(initTarget), { recursive: true, force: true })

// Step 5: vite build
console.log('=== Step 5: vite build(catches missing peer deps)===')
try {
  runNode(join(consumerDir, 'node_modules/vite/bin/vite.js'), ['build'], { cwd: consumerDir })
  console.log('')
  console.log('✅ DOGFOOD PASS — consumer install + canonical ship + vite build success')
} catch (e) {
  console.error('')
  console.error('❌ DOGFOOD FAIL — consumer build broke. Likely missing transitive peer dep.')
  console.error('   Check vite build output above for `Rollup failed to resolve` errors.')
  process.exit(1)
} finally {
  // Cleanup
  try { rmSync(packDir, { recursive: true, force: true }) } catch {}
  try { rmSync(consumerDir, { recursive: true, force: true }) } catch {}
}
