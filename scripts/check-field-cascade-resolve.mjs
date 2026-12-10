#!/usr/bin/env node
// @implements packages/design-system/src/components/Field/field-controls.spec.md#Field context cascade — SSOT（2026-06-08） 「控件**不可各自手刻解析邏輯**，一律消費 `field-context.ts` 的 resolver hook」 sha:c0a16fab7340
// check-field-cascade-resolve.mjs — 機械防複發:Field 控件必經 resolver hook 解析 cascade(size / mode / disabled)
//
// 2026-06-08(取代舊 check-field-size-resolve.mjs,擴 size → size+mode+disabled cascade SSOT):
//   size B 組 + mode/disabled cascade bug = **同一根因**:控件各自手刻 fieldCtx 解析、precedence 不一、漏接 channel。
//     - picker `resolvedMode = disabled ? 'disabled' : mode`,不讀 fieldCtx.mode → <Field mode="display"> 失效
//     - PeoplePicker/Switch/Checkbox/RadioGroup/Slider/Avatar 漏讀 fieldCtx.disabled / 漏讀 fieldCtx.mode → <Field disabled>/<Field mode> 失效
//   根治後全控件改用 field-context.ts 的 useResolvedFieldSize / useResolvedFieldMode / useResolvedFieldDisabled SSOT。
//
// 2026-06-08 v2(對抗稽核 Lens 4 補洞):原 v1 三破綻 —
//   (a) Check 1 只驗 hook **名字存在**(string),不驗 **被呼叫** → import 了但沒 call 也綠燈。改驗 `hook(`。
//   (b) Check 2 只掃 fieldWrapperStyles importer → 漏 group 控件(Checkbox/RadioGroup/SegmentedControl)。改掃**全 components**。
//   (c) 漏「有 display/readonly branch 但不走 mode helper」的控件(此類根本不讀 fieldCtx,Check 2 抓不到)。新增 Check 1b。
//
// Run:required CI —— ci.yml verify-static「Static gates that used to run only nightly」直呼本檔,接著跑配對測試
//   scripts/test-check-field-cascade-resolve.mjs(2026-11-20 knowledge-prune WP-21 接上;2026-11-17 到接上之前只有夜間
//   governance-harnesses.yml 經配對測試帶跑,8f824bc7 當時照實寫過)。Check 1 / 1b / 2 是原始碼 grep;Check 3 用 esbuild 把 DS 原始碼打包、
//   react-dom/server 靜態渲染(scripts/lib/ds-source-harness.mjs,同 i18n-labels-override-invariant.mjs 的 node 模式),都不需要 build:lib / storybook。
//
// 2026-12-10 Check 3(BL-364):規格表 mode 那一列的優先序本身沒有任何機器在量 —— 舊序「fieldCtx.mode > readOnly」讓 Field 沒寫 mode 時的
//   預設 'edit'(field.tsx)排在控件的原生 readOnly 前面,`<Field><Input readOnly /></Field>` 畫成可編輯、可打字、沒有警告,FileViewer 唯讀時的
//   說明框就是這樣(file-viewer.tsx InfoPanel)。判定表連「ctx.mode 是誰算的」一起量(真的 <Field> 包真的 resolver 與真的控件,M37)。
//
// @gate-contract
//   保證: packages/design-system/src/components 底下(Field/ 本身、stories、test 除外)的控件 .tsx,
//         消費 fieldWrapperStyles / bareInputStyles 的都呼叫了 useResolvedFieldSize( 與 useResolvedFieldMode((Check 1);
//         有 'display' / 'readonly' 分支又讀 Field context 的都呼叫了 useResolvedFieldMode((Check 1b);
//         程式碼裡沒有任何一行直接讀 fieldCtx.size / fieldCtx.mode / fieldCtx.disabled(Check 2a / 2b,行註解與單行區塊註解先剝掉);
//         mode 的解析照 field-controls.spec.md 表 mode 列與「原生屬性與 mode」(Check 3 判定表 MODE_TABLE:真的 <Field> 裡掛 useResolvedFieldMode
//         的探針 12 格 + Input / Textarea / NumberInput / LinkInput 各 3 格,控件外框的 data-field-mode,Input / Textarea 唯讀時原生 readonly 也要在)
//   紅: Check 1 / 1b / 2 任一有命中 → 印出「檔案: 該行 / 缺哪個 hook」並 exit 1;Check 3 任一格不符 → 指名那一格(期望 / 實際)並 exit 1;
//       打包不起來、探針沒輸出、某格沒量到 = 儀器失效,印 INSTRUMENT-FAIL 並 exit 2(不讀成通過)。
//       配對測試兩個突變:Badge 末尾注入一行 `fieldCtx.size` 直讀 → 必須非 0;field-context.ts 第 3 步改回收 Field 的 'edit'(BL-364 前)→
//       必須 exit 1 且指名 fieldDefaultReadOnly 那幾格
//   綠: 現行原始碼 0 筆、判定表全符合時 exit 0,印出檢查了幾個 fieldWrapperStyles 控件與幾格;只讀檔、正規表示式與靜態渲染,
//       不讀時間、不開瀏覽器,重複跑結果相同

import { readFileSync, readdirSync, statSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { InstrumentError, REPO_ROOT, bundleDsHarness } from './lib/ds-source-harness.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const COMPONENTS = join(__dirname, '..', 'packages/design-system/src/components')

function walk(dir) {
  const out = []
  for (const e of readdirSync(dir)) {
    const fp = join(dir, e)
    if (statSync(fp).isDirectory()) out.push(...walk(fp))
    else if (e.endsWith('.tsx') && !e.includes('.stories.') && !e.endsWith('.test.tsx')) out.push(fp)
  }
  return out
}

// 逐行剝行尾(含整行)// 註解後回傳 code-only 文本(避免 SSOT 註解 prose 的 'fieldCtx.mode' 誤判)
function codeOnly(src) {
  return src.split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n')
}

const FIELD_STYLE_IMPORT = /(fieldWrapperStyles|bareInputStyles)/
const v1 = []           // Check 1:fieldWrapperStyles 控件缺 size/mode resolver call
const v1b = []          // Check 1b:有 display/readonly branch 但沒 call useResolvedFieldMode
const scatteredSize = []     // Check 2a:散落直讀 fieldCtx.size
const scatteredCascade = []  // Check 2b:散落直讀 fieldCtx.mode/disabled
let checked = 0

for (const f of walk(COMPONENTS)) {
  if (f.includes('/Field/')) continue // Field 基建本身豁免
  const raw = readFileSync(f, 'utf8')
  const code = codeOnly(raw)
  const rel = f.replace(/.*packages\/design-system\/src\//, 'src/')

  const importsWrapper =
    /from '@\/design-system\/components\/Field\/field-wrapper'/.test(raw) && FIELD_STYLE_IMPORT.test(raw)
  const callsSize = /useResolvedFieldSize\(/.test(code)
  const callsMode = /useResolvedFieldMode\(/.test(code)
  // field-context-aware = 消費 Field context(讀 / resolve),非單純 host(只 provide surface)
  const fieldContextAware = /useFieldContext\b|useResolvedFieldMode\b|useResolvedFieldDisabled\b/.test(code)
  const hasModeBranch = /===\s*'(display|readonly)'/.test(code)

  // ── Check 1:fieldWrapperStyles 控件必 **呼叫** useResolvedFieldSize + useResolvedFieldMode ──
  if (importsWrapper) {
    checked++
    const missing = []
    if (!callsSize) missing.push('useResolvedFieldSize()')
    if (!callsMode) missing.push('useResolvedFieldMode()')
    if (missing.length) v1.push(`${rel}: 未呼叫 ${missing.join(' + ')}`)
  }

  // ── Check 1b:有 display/readonly mode branch + 消費 Field context 的控件,必呼叫 useResolvedFieldMode ──
  //   (抓「ignore fieldCtx.mode、用 raw mode prop 判 display」的 bug pattern — Check 2 抓不到因為它沒讀 fieldCtx)
  if (hasModeBranch && fieldContextAware && !callsMode) {
    v1b.push(`${rel}: 有 'display'/'readonly' mode branch + 消費 Field context,但沒呼叫 useResolvedFieldMode()`)
  }

  // ── Check 2(全 components 掃):散落直讀 fieldCtx.size / .mode / .disabled(該走 resolver hook)──
  for (const rawLine of raw.split('\n')) {
    // 剝 `//` 行註解 + 單行 `/* */` block/JSDoc 註解 —— 本 gate 只查「code 直讀 fieldCtx.size」,
    // 註解裡描述性提及 fieldCtx.size(如 InlineEdit JSDoc 說明 resolver fallback 行為)非違規。
    // (2026-07-18:原僅剝 `//`,漏 `/** … */` 單行 JSDoc → InlineEdit:84 誤報;補剝 block 註解修根。)
    const c = rawLine.replace(/\/\*.*?\*\//g, '').replace(/\/\/.*$/, '')
    if (/fieldCtx\??\.size/.test(c)) { scatteredSize.push(`${rel}: ${rawLine.trim().slice(0, 80)}`); }
    if (/fieldCtx\??\.(mode|disabled)\b/.test(c)) { scatteredCascade.push(`${rel}: ${rawLine.trim().slice(0, 80)}`); }
  }
}

// ── Check 3:mode 解析判定表(field-controls.spec.md 表 mode 列 +「原生屬性與 mode」;BL-364)──
//   探針 = 真的 <Field> 裡一個只呼叫 useResolvedFieldMode 的元件(量規則本身);控件列 = 真的控件放進真的 <Field>(量呼叫端真的消費它)。
//   key 的寫法:`probe:<情境>` / `<控件>:<情境>`;值 = 期望的 mode(控件列量 data-field-slot="control" 裡第一個 data-field-mode)。
export const MODE_TABLE = {
  'probe:standalone': 'edit',
  'probe:standaloneReadOnly': 'readonly',
  'probe:standaloneDisabledReadOnly': 'disabled',
  'probe:fieldDefault': 'edit',
  'probe:fieldDefaultReadOnly': 'readonly',      // BL-364:Field 沒寫 mode(context 預設 'edit')+ 原生 readOnly → 唯讀
  'probe:fieldEditReadOnly': 'readonly',         // Field 明寫 edit 也不蓋控件的 readOnly(規格「原生屬性與 mode」【AI 推導】)
  'probe:fieldViewReadOnly': 'view',             // Field 的 view / readonly / disabled 蓋過控件的 readOnly
  'probe:fieldReadonly': 'readonly',
  'probe:fieldDisabledReadOnly': 'disabled',
  'probe:fieldModeDisabledReadOnly': 'disabled',
  'probe:fieldReadOnlyExplicitEdit': 'edit',     // 顯式 mode prop 永遠最優先,原生 readOnly 不蓋它
  'probe:fieldViewExplicitEdit': 'edit',
}
for (const control of ['Input', 'Textarea', 'NumberInput', 'LinkInput']) {
  MODE_TABLE[`${control}:fieldDefault`] = 'edit'
  MODE_TABLE[`${control}:fieldDefaultReadOnly`] = 'readonly'
  MODE_TABLE[`${control}:fieldEditReadOnly`] = 'readonly'
}
/** 唯讀時保留原生 readonly(可選取 / 複製;field-controls.spec.md「null / undefined 值」readonly native input 兩派統一)的控件 */
const NATIVE_READONLY_CONTROLS = new Set(['Input', 'Textarea'])

/** 純函式:每格量到的 { mode, nativeReadonly } → 不符的格(呼叫端與配對測試讀同一份輸出,判定只有這一份,M37)。 */
export function judgeModeTable(results) {
  const failures = []
  for (const [key, want] of Object.entries(MODE_TABLE)) {
    const r = results?.[key]
    if (!r || typeof r.mode !== 'string') { failures.push(`${key}: 沒量到 mode(儀器)`); continue }
    if (r.mode !== want) failures.push(`${key}: 期望 ${want},實際 ${r.mode}`)
    const control = key.split(':')[0]
    if (want === 'readonly' && NATIVE_READONLY_CONTROLS.has(control) && r.nativeReadonly !== true) failures.push(`${key}: 唯讀卻沒有原生 readonly 屬性(打得進字)`)
  }
  return failures
}

const MODE_PROBE = `
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { useResolvedFieldMode } from '@/design-system/components/Field/field-context'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'

function ModeProbe(props: { mode?: 'edit' | 'view' | 'readonly' | 'disabled'; disabled?: boolean; readOnly?: boolean }) {
  return <span data-field-slot="control"><span data-field-mode={useResolvedFieldMode(props)} /></span>
}
// 工單詳情的「工單編號」:系統產生、不能改 —— 原生 readOnly 的典型用法
const field = (fieldProps: Record<string, unknown>, child: React.ReactNode) => <Field {...fieldProps}><FieldLabel>工單編號</FieldLabel>{child}</Field>
const controls: Record<string, (p: Record<string, unknown>) => React.ReactNode> = {
  Input: (p) => <Input value="OPS-1024" onChange={() => {}} {...p} />,
  Textarea: (p) => <Textarea value="OPS-1024" onChange={() => {}} {...p} />,
  NumberInput: (p) => <NumberInput value={1024} onChange={() => {}} {...p} />,
  LinkInput: (p) => <LinkInput value="https://ops.example.com/tickets/1024" onChange={() => {}} {...p} />,
}
const cases: Record<string, React.ReactNode> = {
  'probe:standalone': <ModeProbe />,
  'probe:standaloneReadOnly': <ModeProbe readOnly />,
  'probe:standaloneDisabledReadOnly': <ModeProbe disabled readOnly />,
  'probe:fieldDefault': field({}, <ModeProbe />),
  'probe:fieldDefaultReadOnly': field({}, <ModeProbe readOnly />),
  'probe:fieldEditReadOnly': field({ mode: 'edit' }, <ModeProbe readOnly />),
  'probe:fieldViewReadOnly': field({ mode: 'view' }, <ModeProbe readOnly />),
  'probe:fieldReadonly': field({ mode: 'readonly' }, <ModeProbe />),
  'probe:fieldDisabledReadOnly': field({ disabled: true }, <ModeProbe readOnly />),
  'probe:fieldModeDisabledReadOnly': field({ mode: 'disabled' }, <ModeProbe readOnly />),
  'probe:fieldReadOnlyExplicitEdit': field({}, <ModeProbe readOnly mode="edit" />),
  'probe:fieldViewExplicitEdit': field({ mode: 'view' }, <ModeProbe mode="edit" />),
}
for (const [name, C] of Object.entries(controls)) {
  cases[name + ':fieldDefault'] = field({}, C({}))
  cases[name + ':fieldDefaultReadOnly'] = field({}, C({ readOnly: true }))
  cases[name + ':fieldEditReadOnly'] = field({ mode: 'edit' }, C({ readOnly: true }))
}
const out: Record<string, { mode: string | null; nativeReadonly: boolean }> = {}
for (const [key, el] of Object.entries(cases)) {
  const html = renderToStaticMarkup(<TooltipProvider>{el}</TooltipProvider>)
  const slot = html.indexOf('data-field-slot="control"')
  const mode = slot < 0 ? null : (html.slice(slot).match(/data-field-mode="([^"]*)"/)?.[1] ?? null)
  out[key] = { mode, nativeReadonly: /<(input|textarea)[^>]*\\sreadonly=""/.test(html) }
}
process.stdout.write(JSON.stringify(out))
`

/** 打包 → node 執行 → { 格: { mode, nativeReadonly } };任何一步失敗 = 儀器失效 */
async function measureModeTable() {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: MODE_PROBE, harnessName: 'field-mode-table-probe.tsx', platform: 'node', format: 'cjs' })
  const dir = mkdtempSync(join(tmpdir(), 'field-mode-table-'))
  if (!dir || !existsSync(dir)) throw new InstrumentError('mkdtemp 失敗(回空)')
  const file = join(dir, 'probe.cjs')
  writeFileSync(file, code)
  const run = spawnSync(process.execPath, [file], { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, env: { ...process.env, NODE_PATH: join(REPO_ROOT, 'node_modules') } })
  if (run.status !== 0) throw new InstrumentError(`探針執行失敗:${String(run.stderr).split('\n').find((l) => l.trim() && !l.includes('trust settings')) ?? '(沒有輸出)'}`)
  try { return JSON.parse(run.stdout.trim()) } catch { throw new InstrumentError('探針沒有輸出 JSON') }
}

// Check 3 量不到(打包 / 執行失敗、某格沒量到)= 儀器失效:印 INSTRUMENT-FAIL;Check 1 / 1b / 2 有命中時仍以它們的裁決 exit 1
// (例:配對測試把 fieldCtx.size 注入 Badge,Badge 也被打包進探針,探針會先在載入時丟錯 —— 不能讓儀器失效蓋掉 grep 的裁決)
let modeFailures = []
let modeInstrument = null
try {
  const judged = judgeModeTable(await measureModeTable())
  const gaps = judged.filter((f) => f.endsWith('(儀器)'))
  if (gaps.length) modeInstrument = `有格沒量到:${gaps.join(';')}`
  else modeFailures = judged
} catch (error) {
  if (!(error instanceof InstrumentError)) throw error
  modeInstrument = error.message
}
const grepFail = v1.length || v1b.length || scatteredSize.length || scatteredCascade.length
if (modeInstrument) console.error(`INSTRUMENT-FAIL Check 3(mode 判定表):${modeInstrument}`)
if (modeInstrument && !grepFail) process.exit(2)

const fail = grepFail || modeFailures.length
if (fail) {
  if (v1.length) { console.error('❌ fieldWrapperStyles 控件未呼叫 size/mode resolver:'); v1.forEach((x) => console.error('   - ' + x)) }
  if (v1b.length) { console.error('❌ 有 display/readonly branch 卻沒走 useResolvedFieldMode(<Field mode> 不會 cascade):'); v1b.forEach((x) => console.error('   - ' + x)) }
  if (scatteredSize.length) { console.error('❌ 散落直讀 fieldCtx.size(應走 useResolvedFieldSize):'); scatteredSize.forEach((x) => console.error('   - ' + x)) }
  if (scatteredCascade.length) { console.error('❌ 散落直讀 fieldCtx.mode/disabled(應走 useResolvedFieldMode / useResolvedFieldDisabled):'); scatteredCascade.forEach((x) => console.error('   - ' + x)) }
  if (modeFailures.length) { console.error('❌ mode 解析不照規格(field-controls.spec.md 表 mode 列 +「原生屬性與 mode」;判定表 MODE_TABLE):'); modeFailures.forEach((x) => console.error('   - ' + x)) }
  console.error('\n   修:改用 field-context.ts 的 useResolvedFieldSize / useResolvedFieldMode({ mode, disabled, readOnly }) / useResolvedFieldDisabled(prop)。')
  console.error('   SSOT:components/Field/field-context.ts + field-controls.spec.md「Field context cascade — SSOT」。')
  process.exit(1)
}
console.log(`✓ Field cascade-resolve gate:${checked} 個 fieldWrapperStyles 控件全呼叫 size+mode resolver;display-branch 控件全走 useResolvedFieldMode;0 散落 fieldCtx.size/mode/disabled(cascade SSOT 統一);mode 判定表 ${Object.keys(MODE_TABLE).length} 格全符合`)
