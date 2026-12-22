#!/usr/bin/env node
// verify-consumer-css-entry.mjs — 機械保證 consumer CSS 入口完整,防 globals.css「掉東掉西」drift
//
// Why(2026-05-29,user「為何 globals.css 老讓 template 掉東西?怎麼永遠避免?」):
//   consumer(apps + storybook)的 CSS 入口必須含 3 片段才能正確消費 DS,缺任一就 drift:
//     1. `@import 'tailwindcss'`            — Tailwind v4 引擎(缺 → 完全沒 utility class)
//     2. `@import '@qijenchen/design-system/styles/tokens'` — tokens + base 層(缺 → 字體/底色/間距退預設,即字體 drift bug)
//        (base 層 2026-05-29 已併入 tokens aggregator,故單一 import 即拿 tokens+base)
//     3. `@source '...design-system/src'`(或 dist)— Tailwind scan DS 元件原始碼產對應 utility(缺 → DS 元件 unstyled「沒吃到元件」bug)
//   過去這 3 個都各 drift 過(font / 沒吃到元件)。本 script = 那層缺失的機械保證。
//
// Scan:遞迴掃 apps/ + .storybook/ + template/ + src/ 全部 .css,抓所有 Tailwind 入口(`@import 'tailwindcss'`),
//   排除 DS-internal dev 入口(用相對 workspace path import DS 的 repo-root globals.css),其餘視為 consumer 入口必檢。
//   2026-05-29 加固:從固定候選路徑改遞迴掃描 → 非標準路徑/檔名的 consumer 入口也抓得到(codex Q4 boundary #1 閉合)。
//   只用 tokens 的入口(2026-12-11,BL-377):不渲染 DS 元件的 Tailwind 入口(例:產品宣傳影片技能的影片引擎)不需要第 3 片段,
//   登記在 TOKENS_ONLY_ENTRIES(每筆寫理由)。登記不是放行:閘照樣要求第 1、2 片段,並且直接量「不渲染 DS 元件」這件事 ——
//   apps/<app> 的入口不用登記(2026-12-22):直接量整個 app 與它用到的 packages/* 有沒有匯入 DS 元件,沒有就免第 3 片段。
//   入口所在資料夾底下任何程式 import 了 `@qijenchen/design-system` 的 JS(`/styles/` 以外)就紅;登記的入口找不到檔也紅(例外不得腐爛)。
// 用法:node scripts/verify-consumer-css-entry.mjs [--repo <路徑>](CI:ci.yml verify-static;手動)。
//   產品端由 `npm run lint:imports` 呼叫(verify:consumer 的一步);2026-12-22 前出貨了但沒有任何步驟跑它,漏 @source 整批全綠。
//
// @implements packages/design-system/ds-canonical/rules/ui-development.md#消費端 CSS 入口三片段 「每個 Tailwind 入口 CSS(有 `@import 'tailwindcss'` 的檔)都要同時有三片段:`@import 'tailwindcss'`、`@import '@qijenchen/design-system/styles/tokens'`、指向 DS 元件原始碼的 `@source`(`src`,或套件附的 `dist`);只用 token、不渲染 DS 元件的入口可免第三片段,但它的資料夾不得 import DS 的 JS(`/styles/` 以外)。」(DS repo 專用;使用端同一條規則在 node_modules/@qijenchen/design-system/ds-canonical/rules/ui-development.md)
// @gate-contract
//   保證: apps/ .storybook/ template/ src/ 底下每個 Tailwind 入口(DS-internal 開發入口除外)都有三片段 —— tailwind、tokens、
//        掃 DS 原始碼的 @source;登記在 TOKENS_ONLY_ENTRIES 的入口免第三片段,但前兩片段照樣要、它的資料夾不得 import DS 的 JS
//        (/styles/ 以外),登記的檔也必須存在;apps/<app> 沒有匯入 DS 元件(含經 packages/* 間接用到)時也免第三片段
//   紅: 2026-12-11 逐項弄壞再還原過(BL-377):拿掉 apps/template/src/globals.css 的 @source → 指名該檔缺 @source 並 exit 1;
//       在影片引擎 src/main.tsx 加 import DS 元件 → 指名「登記成只用 tokens 的入口,但它的資料夾 import 了 DS 元件」與 main.tsx:行號並 exit 1;
//       拿掉引擎 styles.css 的 tokens import → 指名缺 tokens 片段並 exit 1;登記一個不存在的路徑 → 指名「找不到檔」並 exit 1
//       2026-12-22:app 直接、在子資料夾、經產品自己的套件匯入 DS 元件而缺 @source → 三種都紅;只用 token 但缺 tokens 片段 → 紅
//       (scripts/tests/test-setup-governance.mjs「lint:imports runs the CSS entry check」)
//   綠: 同一天還原後 exit 0,現行四個入口(apps/template globals.css、範本 .storybook/storybook.css、影片引擎 .claude / .agents 兩份)
//       各印一行 ✓;fork / 產品 repo 沒有 template/ds-product-template 時登記整筆跳過、不會誤紅。本檔沒有 --selftest,
//       上面「紅」那四種弄壞與還原的實跑結果記在 DS 待辦 BL-377 的證據

import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

// --repo:產品的 lint:imports 從已驗過的副本檢查另一份 checkout 時指名要看哪一份;沒給 = 本檔所在的 repo
const repoArg = process.argv.indexOf('--repo')
if (repoArg > 0 && !process.argv[repoArg + 1]) throw new Error('usage: verify-consumer-css-entry.mjs [--repo <path>]')
const ROOT = repoArg > 0 ? process.argv[repoArg + 1] : join(dirname(fileURLToPath(import.meta.url)), '..')

const TAILWIND_ENTRY = /@import\s+['"]tailwindcss['"]/
// DS-internal dev 入口(repo-root src/globals.css)用相對 workspace path import DS,合法用個別 token import + 相對 base.css,
// 非 consumer 路徑 → 排除,不要求 npm-path 的 tokens aggregator import。
const DS_INTERNAL = /@import\s+['"]\.\.?\/[^'"]*packages\/(design-system|storybook-config)/

// 2026-05-29 加固(user「做到完美」+ codex Q4 boundary #1):不再只掃固定候選路徑,
// 改遞迴掃 consumer 領域全部 .css → 抓所有 Tailwind 入口(含非標準路徑檔名)→ 排除 DS-internal → 其餘必須完整。
// 用手寫 walker 而非 fs.globSync:後者 `**` 不匹配 dot 目錄(.storybook)→ 會漏 storybook 入口。
const SKIP_DIR = new Set(['node_modules', 'dist', 'storybook-static', '.git'])
function walkCss(rel) {
  const abs = join(ROOT, rel)
  if (!existsSync(abs)) return []
  const out = []
  for (const e of readdirSync(abs, { withFileTypes: true })) {
    if (SKIP_DIR.has(e.name)) continue
    const child = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) out.push(...walkCss(child))
    else if (e.name.endsWith('.css')) out.push(child)
  }
  return out
}
const SCAN_DIRS = ['apps', '.storybook', 'template', 'src']
const allCss = SCAN_DIRS.flatMap(walkCss)

// Consumer 入口 = Tailwind 入口 且 非 DS-internal dev 入口。
const candidates = allCss.filter((p) => {
  const css = readFileSync(join(ROOT, p), 'utf8')
  return TAILWIND_ENTRY.test(css) && !DS_INTERNAL.test(css)
})

const REQUIRED = [
  { name: "@import 'tailwindcss'", re: /@import\s+['"]tailwindcss['"]/ },
  { name: "@import '@qijenchen/design-system/styles/tokens'", re: /@import\s+['"]@qijenchen\/design-system\/styles\/tokens['"]/ },
  { name: "@source '...design-system/src'(或套件附的 dist)", re: /@source\s+['"][^'"]*@qijenchen\/design-system\/(?:src|dist)/ },
]

// 只用 tokens 的入口:不渲染 DS 元件 → 不需要第 3 片段(@source 掃 DS 原始碼)。每筆寫理由;root 不存在的 repo(fork / 產品 repo)整筆跳過。
// 登記不是放行:第 1、2 片段照樣要求;入口所在資料夾底下有程式 import DS 的 JS(`/styles/` 以外)→ 紅;登記的檔找不到 → 紅。
const TOKENS_ONLY_ENTRIES = [
  {
    root: 'template/ds-product-template',
    paths: [
      '.claude/skills/product-story-film/assets/engine/src/styles.css',
      '.agents/skills/product-story-film/assets/engine/src/styles.css',
    ],
    why: '產品宣傳影片技能的影片引擎只用 tokens 的 CSS(該技能 references/edit.md「引擎依賴 `@qijenchen/design-system` 只是為了 tokens 的 CSS」),程式不 import DS 元件,不需要掃 DS 原始碼',
  },
]
const tokensOnly = new Map()
const staleExceptions = []
for (const entry of TOKENS_ONLY_ENTRIES) {
  if (!existsSync(join(ROOT, entry.root))) continue
  for (const p of entry.paths) {
    const rel = `${entry.root}/${p}`
    if (existsSync(join(ROOT, rel))) tokensOnly.set(rel, entry.why)
    else staleExceptions.push(rel)
  }
}

// 「不渲染 DS 元件」直接量:入口所在資料夾(遞迴)的程式有沒有 import DS 的 JS。`/styles/` 底下是 CSS,不算元件。
const CODE_FILE = /\.(?:[cm]?js|jsx|ts|tsx)$/
const DS_JS_IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"]@qijenchen\/design-system(?!\/styles\/)(?:\/[^'"]*)?['"]/
function dsComponentImports(relDir) {
  const abs = join(ROOT, relDir)
  if (!existsSync(abs)) return []
  const hits = []
  for (const e of readdirSync(abs, { withFileTypes: true })) {
    if (SKIP_DIR.has(e.name)) continue
    const child = `${relDir}/${e.name}`
    if (e.isDirectory()) hits.push(...dsComponentImports(child))
    else if (CODE_FILE.test(e.name)) {
      readFileSync(join(ROOT, child), 'utf8').split('\n').forEach((line, i) => {
        if (DS_JS_IMPORT.test(line)) hits.push(`${child}:${i + 1}`)
      })
    }
  }
  return hits
}

// 產品 app 沒有登記表:直接量整個 app(不只入口那一層,CSS 常放在 styles/)有沒有渲染 DS 元件。
// 經由產品自己的共用套件(packages/*)間接用到也算;.storybook 與其他位置看不出渲染了什麼,照樣要三片段。
function workspacePackages() {
  const found = new Map()
  const dir = join(ROOT, 'packages')
  for (const e of existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []) {
    const manifest = join(dir, e.name, 'package.json')
    if (e.isDirectory() && existsSync(manifest)) found.set(JSON.parse(readFileSync(manifest, 'utf8')).name, `packages/${e.name}`)
  }
  return found
}
const shared = workspacePackages()
const rendersMemo = new Map()
function rendersDsComponents(relDir) {
  if (rendersMemo.has(relDir)) return rendersMemo.get(relDir)
  rendersMemo.set(relDir, false) // 互相依賴的套件不繞圈
  const uses = dsComponentImports(relDir).length > 0 ||
    [...shared].some(([name, dir]) => name && dir !== relDir && mentionsPackage(relDir, name) && rendersDsComponents(dir))
  rendersMemo.set(relDir, uses)
  return uses
}
function mentionsPackage(relDir, name) {
  return readdirSync(join(ROOT, relDir), { withFileTypes: true }).some((e) => {
    if (SKIP_DIR.has(e.name)) return false
    if (e.isDirectory()) return mentionsPackage(`${relDir}/${e.name}`, name)
    if (!CODE_FILE.test(e.name)) return false
    const code = readFileSync(join(ROOT, relDir, e.name), 'utf8')
    return ["'", '"'].some((quote) => code.includes(`${quote}${name}${quote}`) || code.includes(`${quote}${name}/`))
  })
}
const appWithoutDsComponents = (rel) => {
  const app = /^apps\/[^/]+(?=\/)/.exec(rel)?.[0]
  return app && !rendersDsComponents(app) ? '這個 app 沒有匯入 DS 元件' : undefined
}

let failed = false
for (const rel of candidates) {
  const css = readFileSync(join(ROOT, rel), 'utf8')
  const registered = tokensOnly.has(rel)
  const why = tokensOnly.get(rel) ?? appWithoutDsComponents(rel)
  const required = why ? REQUIRED.slice(0, 2) : REQUIRED
  const missing = required.filter((r) => !r.re.test(css))
  const dsImports = registered ? dsComponentImports(dirname(rel)) : []
  if (missing.length || dsImports.length) {
    failed = true
    if (missing.length) {
      console.error(`❌ ${rel} 缺 consumer CSS 必要片段:`)
      for (const m of missing) console.error(`   - ${m.name}`)
    }
    if (dsImports.length) {
      console.error(`❌ ${rel} 登記成只用 tokens 的入口,但它的資料夾 import 了 DS 元件 —— 會渲染 DS 元件就要補 @source,並把它從 TOKENS_ONLY_ENTRIES 拿掉:`)
      for (const h of dsImports) console.error(`   - ${h}`)
    }
  } else if (why) {
    console.log(`✓ ${rel}(只用 tokens 的入口:tailwind + tokens+base 齊全、資料夾沒有 import DS 元件;理由:${why})`)
  } else {
    console.log(`✓ ${rel}(tailwind + tokens+base + @source 齊全)`)
  }
}
for (const rel of staleExceptions) {
  failed = true
  console.error(`❌ TOKENS_ONLY_ENTRIES 登記的 ${rel} 找不到檔 —— 例外不得留著空轉:檔搬走就改登記,退場就刪掉這筆`)
}

if (candidates.length === 0 && !failed) {
  console.log('（無 consumer CSS 入口可檢 — 非 consumer repo 或無 apps/storybook）')
  process.exit(0)
}
if (failed) {
  console.error('\n消費端 CSS 入口不完整 → DS 元件會 drift(字體/底色/unstyled)。補齊上述片段。')
  process.exit(1)
}
console.log('\n✅ 所有 consumer CSS 入口完整(tailwind + tokens+base + DS @source）— globals.css drift 防線通過')
