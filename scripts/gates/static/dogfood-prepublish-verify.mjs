#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group Q 「prepublish 攔「ship 出去裝不起來」」
 * @gate-contract
 *   保證: 本 commit 打包的 DS + storybook-config 在全新、**不鎖版**的最小專案(react@19 / vite@7 / tailwind@4)裝得起來、
 *         vite build 過;出貨檔含 ds-canonical 與 scoped AGENTS/CLAUDE、bin qijenchen-ds-init 可執行且開出的產品 repo 釘剛打包的版號
 *         —— 抓「裝完才發現少宣告的 peer」(beta.1–10 的 lucide-react / react-is 類)。每個 PR 在 ci.yml
 *         pack-release-candidate 跑(BL-279 規格 (4);也是 deep audit 第 87 項)。
 *         Step 6(2026-12-11 BL-429 s0 / s6,協調者採乙案):DS 開發提醒走消費端整條路 —— 裝好的 DS(dist/lib/dev-warnings.js)、
 *         消費端自己的 Vite 建置、消費端認領檔:正式建置不帶提醒的收集器名與登記表字句、開發模式建置帶;只存在暫存資料夾的夾具 app
 *         (明寫置中、換行欄、列高會變的一張表)經 scripts/audit-consumer-a11y.mjs 四面判定。
 *   紅: 任一步失敗即 exit 1 並印該步:Step 0 鏡像漂移 / Step 3 安裝 / 4.5 出貨清單指名缺哪個檔 / 4.55 出貨程式引用了自己沒宣告的套件 / 4.6 bin 沒裝、執行失敗或釘錯版號 /
 *       Step 5 vite build(附完整輸出)/ Step 6 正式建置帶了提醒字句、開發模式建置沒帶,或四面任一面不符(印該面與稽核輸出);
 *       夾具的中文不是由真的中文字型畫(scripts/lib/cjk-font-probe.mjs probeCjkFont;夾具靠中文換行撐高一列)= 儀器失效,四面不跑。
 *       Step 0–5 逐步弄壞一次(2026-12-23,拋棄式副本、真的連 registry,每種弄壞還原後 git 乾淨):產生檔尾加一個空白 → Step 0 指名該檔;
 *       相依版號改成不存在的 → Step 3 npm ETARGET;出貨清單排除 ds-canonical/commands → 4.5 指名;拿掉 lucide-react 或 @dnd-kit/sortable
 *       的宣告 → 4.55 指名;拿掉 bin → 4.6「not installed」;bin 一啟動就 exit 3 → 4.6「執行失敗」;拿掉 styles/tokens 出口 → Step 5。
 *       4.55 每次跑都自帶對照(拿掉一個宣告要點名它,點不到 = INSTRUMENT-FAIL)。Step 6 本身就是兩面對照
 *       (沒認領 → 紅且指名 datatable/middle-row-height-varies;改 top → 綠;認領 → 綠且照印;拿掉認領 → 紅)。
 *   綠: 六步都過才 exit 0。安裝刻意不鎖版、跟 registry 最新相容版走,結果會隨上游變 —— 上游 peer 變了就該紅,這正是它要抓的;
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

import { mkdtempSync, writeFileSync, mkdirSync, existsSync, readFileSync, readdirSync, rmSync, copyFileSync, symlinkSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { join, resolve, dirname, relative } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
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
  runNode(join(REPO_ROOT, 'scripts/generators/sync-ds-canonical.mjs'), ['--check'])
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
// 直接寫,不跑 `npm init`:它會載入 promzard(GHSA-fc4x-77cm-c82f,沒有修正版);認列的依據之一就是我們沒有任何地方跑它
writeFileSync(join(consumerDir, 'package.json'), `${JSON.stringify({ name: 'ds-dogfood-consumer', version: '1.0.0', private: true }, null, 2)}\n`)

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
    <Avatar alt="W" />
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

// Step 4.55: 出貨的程式引用到的套件,每個都由那個套件自己宣告。
// Step 5 的 vite build 看不出「DS 沒宣告、剛好由一起裝的另一包帶進來」:storybook-config 2026-12-21 起自己也依賴 lucide-react,
// 從那天起拿掉 DS 的 lucide-react 宣告,Step 5 照樣綠(2026-12-23 BL-279 (5) 逐步弄壞時量到)。只看 npm 裝得到不夠,要看宣告。
console.log('=== Step 4.55: every package imported by the shipped code is declared by that package ===')
function undeclaredImports(packageRoot, manifest) {
  const declared = new Set([manifest.name, ...Object.keys(manifest.dependencies ?? {}), ...Object.keys(manifest.peerDependencies ?? {})])
  const missing = new Set()
  let files = 0
  for (const entry of readdirSync(join(packageRoot, 'dist'), { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !/\.m?js$/.test(entry.name)) continue
    files += 1
    const text = readFileSync(join(entry.parentPath, entry.name), 'utf8')
    for (const match of text.matchAll(/(?:^|[;\n}])\s*(?:import|export)\b[^'"`;()]*?\bfrom\s*["']([^"']+)["']|(?:^|[;\n}])\s*import\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g)) {
      const specifier = match[1] ?? match[2] ?? match[3]
      if (/^(?:[./#]|node:|virtual:|https?:)/.test(specifier)) continue
      const name = specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/')
      if (!declared.has(name)) missing.add(name)
    }
  }
  return { files, missing: [...missing].sort() }
}
for (const name of ['design-system', 'storybook-config']) {
  const root = join(consumerDir, 'node_modules/@qijenchen', name)
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const { files, missing } = undeclaredImports(root, manifest)
  if (missing.length > 0) {
    console.error(`❌ @qijenchen/${name} 的出貨程式引用了自己沒宣告的套件:${missing.join('、')}(加進它的 dependencies 或 peerDependencies)`)
    process.exit(1)
  }
  // 對照組:每次都拿掉一個真的宣告再量一次,一定要點名它;點不到 = 量具失效,不是通過
  const control = 'lucide-react'
  const { [control]: _removed, ...rest } = manifest.dependencies ?? {}
  if (!undeclaredImports(root, { ...manifest, dependencies: rest }).missing.includes(control)) {
    console.error(`❌ INSTRUMENT-FAIL:拿掉 @qijenchen/${name} 的 ${control} 宣告卻沒有點名它(掃了 ${files} 支)`)
    process.exit(1)
  }
  console.log(`✓ @qijenchen/${name}:${files} 支出貨程式引用的套件都有宣告(拿掉 ${control} 宣告會點名)`)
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
// 逐檔等價(與 buildPublishedTemplateMirror 比)由 scripts/tests/test-product-template-init.mjs 負責,這裡只驗安裝後的入口真的能用。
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

// Step 6 的零件 ── DS 開發提醒走消費端整條路(2026-12-11 BL-429 s0 / s6;協調者採乙案:開發檢查只在非正式建置跑)
const AUDIT_SCRIPT = 'scripts/audit-consumer-a11y.mjs'
const FIXTURE_TABLE = '待核准的費用報銷'
const VARIES = 'datatable/middle-row-height-varies'

/** 稽核腳本與它相對 import 的檔(範本也是這樣放在 scripts/ + scripts/lib/) */
function relativeImportClosure(entry) {
  const seen = new Set()
  const queue = [entry]
  while (queue.length > 0) {
    const rel = queue.pop()
    if (seen.has(rel)) continue
    seen.add(rel)
    const text = readFileSync(join(REPO_ROOT, rel), 'utf8')
    for (const match of text.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
      queue.push(relative(REPO_ROOT, resolve(dirname(join(REPO_ROOT, rel)), match[1])))
    }
  }
  return [...seen]
}

/** 夾具 app 的原始碼(只存在暫存消費端;範本畫面不動):一張明寫對齊、有換行欄、其中一列事由特別長的表 */
function writeFixtureApp(fixtureDir, verticalAlign) {
  mkdirSync(join(fixtureDir, 'src'), { recursive: true })
  writeFileSync(join(fixtureDir, 'index.html'), `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"><title>費用報銷核准</title></head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>
`)
  writeFileSync(join(fixtureDir, 'vite.config.ts'), `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({ plugins: [react(), tailwindcss()] })
`)
  writeFileSync(join(fixtureDir, 'src/globals.css'), `@import 'tailwindcss';
@import '@qijenchen/design-system/styles/tokens';
@source '../../../node_modules/@qijenchen/design-system/src/**/*.{js,ts,jsx,tsx}';
`)
  writeFileSync(join(fixtureDir, 'src/align.ts'), `export const VERTICAL_ALIGN = ${JSON.stringify(verticalAlign)} as const\n`)
  writeFileSync(join(fixtureDir, 'src/main.tsx'), `import { createRoot } from 'react-dom/client'
import { TooltipProvider, DataTable, type DataTableColumnDef } from '@qijenchen/design-system'
import { VERTICAL_ALIGN } from './align'
import './globals.css'
interface Claim { id: string; applicant: string; reason: string; amount: number }
const CLAIMS: Claim[] = [
  { id: 'EXP-0312', applicant: '林雅婷', reason: '東京客戶拜訪高鐵與計程車', amount: 3860 },
  { id: 'EXP-0315', applicant: '陳柏翰', reason: '季度經銷商大會場地租借、茶點與講者交通費,依合約分攤三家經銷商後的本公司負擔部分,含會後餐敘與場地清潔費用', amount: 48200 },
  { id: 'EXP-0318', applicant: '王怡君', reason: '新加坡展覽攤位設計費', amount: 26500 },
]
const columns: DataTableColumnDef<Claim>[] = [
  { accessorKey: 'applicant', header: '申請人', meta: { type: 'string', width: 160 } },
  { accessorKey: 'reason', header: '報銷事由', meta: { type: 'string', wrap: true, maxLines: 4, width: 240 } },
  { accessorKey: 'amount', header: '金額', meta: { type: 'currency', prefix: 'NT$', width: 130 } },
]
createRoot(document.getElementById('root')!).render(
  <TooltipProvider>
    <main>
      <h1>費用報銷核准</h1>
      <DataTable aria-label="${FIXTURE_TABLE}" columns={columns} data={CLAIMS} getRowId={(r) => r.id} maxHeight="none" verticalAlign={VERTICAL_ALIGN} />
    </main>
  </TooltipProvider>,
)
`)
}

function bundleText(dir) {
  const parts = []
  const walk = (d) => {
    for (const name of readdirSync(d, { withFileTypes: true })) {
      if (name.isDirectory()) walk(join(d, name.name))
      else if (/\.(js|html)$/.test(name.name)) parts.push(readFileSync(join(d, name.name), 'utf8'))
    }
  }
  walk(dir)
  return parts.join('\n')
}

async function verifyDevWarningsConsumerPath() {
  console.log('=== Step 6: DS 開發提醒走消費端整條路(裝好的 DS → 消費端 Vite 建置 → 消費端認領檔;四面)===')
  // 6.1 稽核腳本照範本的位置放進暫存消費端:代號登記表因此從這個消費端 node_modules 裡裝好的 DS(dist/lib/dev-warnings.js)讀
  for (const rel of relativeImportClosure(AUDIT_SCRIPT)) {
    mkdirSync(dirname(join(consumerDir, rel)), { recursive: true })
    copyFileSync(join(REPO_ROOT, rel), join(consumerDir, rel))
  }
  // 量測工具沿用 DS repo 鎖定的那一份(符號連結,不另外裝、不漂版)。瀏覽器由這裡自己確保:pack-release-candidate job 沒有裝瀏覽器的步驟
  //(ci.yml 裝 Chromium 的 job 會被當成「依改動略過」的瀏覽器 job —— ci-steps-for-changes.mjs browserJobsToScope;這個 job 每個 PR 都要跑,
  // 發版自稽核逐字讀它的 check run)—— 先用稽核同一組沙箱參數開一次,開得起來就不動;開不起來才跑其他 CI job 同一個 `playwright install chromium`
  //(本機沙箱寫不進瀏覽器快取,已裝好時去跑 install 會卡在快取鎖,所以不無條件跑)。
  // 中文字型同理(2026-12-11 cifix9):其他瀏覽器 job 緊接在 Chromium 之後跑的同一支 scripts/gates/static/ci-install-cjk-font.mjs(BL-276 寫死版本;
  // 本機非 Linux 印略過、已裝同一版只重驗)。沒有它,CI runner 的中文每字約 0.57em,夾具那列事由一行就放得下 → 列高不變、
  // DS 照實 0 則提醒,四面第一面誤紅(PR 190 合回點 9 實例)。裝完由下面 6.2 的 probeCjkFont 量前提,不成立 = 儀器失效
  for (const pkg of ['playwright', 'playwright-core', 'axe-core']) {
    const link = join(consumerDir, 'node_modules', pkg)
    if (!existsSync(link)) symlinkSync(join(REPO_ROOT, 'node_modules', pkg), link, 'dir')
  }
  const { chromium } = await import(pathToFileURL(join(REPO_ROOT, 'node_modules/playwright/index.mjs')).href)
  const { SANDBOX_ARGS, capBrowserClose } = await import(pathToFileURL(join(REPO_ROOT, 'scripts/lib/launch-browser.mjs')).href)
  const browserStarts = () => chromium.launch({ headless: true, args: [...SANDBOX_ARGS] }).then((browser) => capBrowserClose(browser).close().then(() => true), () => false)
  if (await browserStarts()) console.log('✓ Chromium 開得起來(不用裝)')
  else {
    runNode(join(REPO_ROOT, 'node_modules/playwright/cli.js'), ['install', 'chromium'])
    if (!(await browserStarts())) throw new Error('裝完 Chromium 仍開不起來 —— 四面量不到(儀器失效,不是提醒有問題)')
  }
  runNode(join(REPO_ROOT, 'scripts/gates/static/ci-install-cjk-font.mjs'), [])

  const fixtureDir = join(consumerDir, 'apps/approvals')
  const viteBin = join(consumerDir, 'node_modules/vite/bin/vite.js')
  const buildFixture = (verticalAlign) => {
    writeFixtureApp(fixtureDir, verticalAlign)
    runNode(viteBin, ['build', '--logLevel', 'warn'], { cwd: fixtureDir })
  }

  // 6.2 乙案在消費端成立:正式建置不帶收集器名與登記表字句;開發模式建置(NODE_ENV=development vite build)帶
  const registryModule = await import(pathToFileURL(join(dsRoot, 'dist/lib/dev-warnings.js')).href)
  const markers = [registryModule.DS_DEV_WARNING_COLLECTOR_KEY, registryModule.DS_DEV_WARNINGS[VARIES].summary]
  buildFixture('middle')
  const devProbe = mkdtempSync(join(tmpdir(), 'ds-dogfood-devbuild-'))
  console.log(`$ NODE_ENV=development node ${viteBin} build --outDir ${devProbe}`)
  execFileSync(process.execPath, ['--', viteBin, 'build', '--outDir', devProbe, '--emptyOutDir', '--logLevel', 'warn'], {
    cwd: fixtureDir, env: { ...process.env, NODE_ENV: 'development' }, stdio: 'inherit',
  })
  const productionText = bundleText(join(fixtureDir, 'dist'))
  const developmentText = bundleText(devProbe)
  // 夾具「列高會變」靠中文換行撐高一列:中文不是由真的中文字型畫(CI runner 沒裝時每字約 0.57em,事由一行就放得下)→ 列高不變、
  // DS 照實 0 則提醒,四面第一面會誤紅、指控 DS(2026-12-11 PR 190 合回點 9 實例)。量之前用共用的那一份確認前提(BL-276),
  // 不成立 = 儀器失效,不在這裡自己補字寬
  const { startA11yStaticServer } = await import(pathToFileURL(join(REPO_ROOT, 'scripts/lib/a11y-static-server.mjs')).href)
  const fontServer = await startA11yStaticServer({ rootDirectory: devProbe, defaultFile: 'index.html' })
  const fontBrowser = capBrowserClose(await chromium.launch({ headless: true, args: [...SANDBOX_ARGS] }))
  let font
  try {
    const page = await fontBrowser.newPage()
    await page.goto(fontServer.origin, { waitUntil: 'load' })
    await page.waitForSelector(`[aria-label="${FIXTURE_TABLE}"] [data-row-index]`, { timeout: 15_000 })
    font = await probeCjkFont(page, { within: `[aria-label="${FIXTURE_TABLE}"]` })
  } finally {
    await fontBrowser.close()
    await fontServer.stop()
  }
  rmSync(devProbe, { recursive: true, force: true })
  if (!font.ok) throw new Error(`${describeCjkFont(font)} —— 夾具量不到「列高會變」(儀器失效,不是 DS 提醒有問題;字型由上面 scripts/gates/static/ci-install-cjk-font.mjs 裝)`)
  console.log(`✓ 夾具表格的${describeCjkFont(font)}`)
  const inProduction = markers.filter((m) => productionText.includes(m))
  const inDevelopment = markers.filter((m) => developmentText.includes(m))
  if (inProduction.length > 0 || inDevelopment.length !== markers.length) {
    throw new Error(`正式建置帶了 ${JSON.stringify(inProduction)}(應為 []);開發模式建置帶了 ${JSON.stringify(inDevelopment)}(應為全部 ${JSON.stringify(markers)})`)
  }
  console.log(`✓ 正式建置不帶提醒的收集器名與登記表字句、開發模式建置帶(${markers.length} 個記號)`)

  // 6.3 四面:每一面都是「改夾具 / 認領檔 → 消費端正式建置 → 稽核(它自己另建開發模式建置收提醒)」
  const claimsPath = join(consumerDir, 'governance/ds-dev-warning-claims.txt')
  mkdirSync(dirname(claimsPath), { recursive: true })
  const unclaimedLine = `approvals › ${VARIES} | ${FIXTURE_TABLE}:選擇的代價,沒有認領`
  const claimedLine = `DS dev warning claimed — approvals › ${VARIES} | ${FIXTURE_TABLE}`
  const audit = () => {
    const run = spawnSync(process.execPath, ['--', join(consumerDir, AUDIT_SCRIPT)], { cwd: consumerDir, encoding: 'utf8', env: process.env, maxBuffer: 16 * 1024 * 1024 })
    return { status: run.status, text: `${run.stdout || ''}\n${run.stderr || ''}${run.error ? `\n${run.error.message}` : ''}` }
  }
  const sides = [
    ['明寫 middle、列高會變、沒認領 → 紅且指名代號', 'middle', null, (r) => r.status === 1 && r.text.includes(unclaimedLine)],
    ['改成 top → 綠(0 則)', 'top', null, (r) => r.status === 0 && r.text.includes('0 DS dev warnings')],
    ['改回 middle、認領 → 綠且照印認領', 'middle', `${VARIES} | ${FIXTURE_TABLE} | 擁有者決定置中:事由很長的那幾列往下漂是已知代價\n`, (r) => r.status === 0 && r.text.includes(claimedLine)],
    ['拿掉認領 → 紅', 'middle', '# 認領拿掉了\n', (r) => r.status === 1 && r.text.includes(unclaimedLine)],
  ]
  let built = 'middle'
  for (const [label, verticalAlign, claims, ok] of sides) {
    if (verticalAlign !== built) { buildFixture(verticalAlign); built = verticalAlign }
    if (claims === null) rmSync(claimsPath, { force: true })
    else writeFileSync(claimsPath, claims)
    const result = audit()
    // 紅面要紅在提醒上,不是紅在量不到或 axe 違規上(否則對照組空轉)
    const confounded = /INSTRUMENT-FAIL|have a11y issues/.test(result.text)
    if (!ok(result) || confounded) {
      console.error(result.text)
      throw new Error(`四面之「${label}」不符(exit ${result.status}${confounded ? ';稽核輸出有儀器失效或 axe 違規,這一面不是在量提醒' : ''})`)
    }
    const evidence = result.text.split('\n').map((line) => line.trim()).filter((line) => line.includes(VARIES) || /DS dev warning/.test(line))
    console.log(`✓ ${label}(exit ${result.status}):${evidence.slice(0, 2).join(' / ') || '(無提醒行)'}`)
  }
}

// Step 5: vite build
console.log('=== Step 5: vite build(catches missing peer deps)===')
try {
  try {
    runNode(join(consumerDir, 'node_modules/vite/bin/vite.js'), ['build'], { cwd: consumerDir })
  } catch {
    console.error('')
    console.error('❌ DOGFOOD FAIL — consumer build broke. Likely missing transitive peer dep.')
    console.error('   Check vite build output above for `Rollup failed to resolve` errors.')
    process.exitCode = 1
  }
  if (!process.exitCode) {
    try {
      await verifyDevWarningsConsumerPath()
      console.log('')
      console.log('✅ DOGFOOD PASS — consumer install + canonical ship + vite build + DS dev warnings on the consumer path')
    } catch (error) {
      console.error('')
      console.error(`❌ DOGFOOD FAIL — Step 6 DS 開發提醒的消費端整條路:${error.message}`)
      process.exitCode = 1
    }
  }
} finally {
  // Cleanup
  try { rmSync(packDir, { recursive: true, force: true }) } catch {}
  try { rmSync(consumerDir, { recursive: true, force: true }) } catch {}
}
