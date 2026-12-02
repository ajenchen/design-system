#!/usr/bin/env node
/**
 * Dialog 契約閘(2026-09-08 並存 + 2026-09-09 進場第一幀 / docs 隔離)
 *
 * ── A/B/G 並存契約(2026-09-08)──
 * agent 原則 v14 條 A/B 要求「有 URL 的內容與 agent 並列可操作」。Radix 只給兩個極端:
 * modal 分支寫死 `hideOthers(content)`(只保留 content,無白名單),
 * `modal={false}` 則三件全關。DS 加的是中間那個狀態:`persistentElements`。
 *
 * **兩條路都驗,缺一不可**:
 *   (A) 預設路徑(沒傳 persistentElements)—— 行為必須跟過去完全一樣:背景被抑制。
 *   (B) 並存路徑 —— 指定的區域仍可聚焦、可打字;其餘仍被抑制。
 * 只驗 (B) 的話,「把預設路徑一起弄壞」不會被發現 —— 那正是 user 說的「不要改壞既有東西」。
 *
 * 判準用「真的能不能聚焦」而不是「有沒有 aria-hidden 屬性」:
 * `inertOutside`(lib/overlay-coexistence.ts)在支援 inert 的瀏覽器用原生 inert、不支援才退回 aria-hidden 套件的 hideOthers,
 * 驗屬性會綁死實作;驗行為才是驗契約(M32)。
 *
 * ── M 進場第一幀(2026-09-09,user 抓到「dialog 從左上角飛到中間」)──
 * 根因:shadcn v3 的 `slide-in-from-left-1/2 slide-in-from-top-[48%]` 是在 keyframe 的 transform 裡重寫置中位移;
 * Tailwind v4 的 `-translate-x-1/2` 改走獨立的 `translate` 屬性,不再被 keyframe 蓋掉,兩者相加 = 第一幀中心在
 * 視窗中心左 w/2、上 0.48h。canonical(dialog.spec.md「動畫」)= 從中心淡入 + 輕微縮放,不位移。
 *   (S) 靜態:DS-wide 任何檔案不得同時出現「置中 translate」與「置中 slide class」。
 *   (M) 瀏覽器:把進場動畫凍在 t=0(animation-play-state:paused + WAAPI seek),`[role=dialog]` 中心相對視窗中心 ≤ 1px;
 *       t=0 必須真的在動畫裡(scale < 1 或 opacity < 1),否則等於沒量到第一幀。
 *   對照組:把那兩組 slide class 的宣告逐字加回去(= tw-animate-css 產生的 CSS),必須量到偏移 —— 儀器會紅才算儀器。
 *
 * ── D docs 隔離(2026-09-09,user:「你有發現嗎」docs 頁 N 個 dialog 疊在一起)──
 *   (D-static) 全部 *.stories.tsx:模態浮層(Dialog/Sheet/FileViewer/CommandDialog/AlertDialog)預設開著的 story,
 *       非 test-only 就必須帶 `openOverlayDocsStory(` 或 `inline: false`(story-rules.md「預設開啟的模態浮層 story」)。
 *   (D-browser) Dialog docs 頁頂層文件 `[role=dialog]` 可見數 = 0,且至少有一個 story iframe(隔離真的生效);
 *       canvas 的 OpenSnapshot 仍開著(隔離沒把快照弄關)。修前實測:4 個可見 dialog、7 個 fixed 開啟節點、0 iframe。
 *   (D-static 追加,2026-10-15 r1b 複驗 F3)story 的 body 常只有一個 module 層元件(`<FourRegionShell />`,story-rules「元件一律定義在
 *       module 層」)—— 開不開由那個元件決定,所以追進同檔的 module 層元件再判;AppShell 裡 `AgentPanelDock defaultOpen` 也算「預設開啟、
 *       可能是模態浮層」:AI agent 放不下就是浮層(遮罩 + 宿主 inert + 焦點進面板),docs 畫布約 1000px 寬,四區版面一定放不下。
 *   (D-browser 追加)AppShell / AgentPanel 展示的 docs 頁在 1440 與 1180 視窗:頂層文件 `[inert]` = 0、焦點不在任何 story 裡、
 *       標題「展示」不在 inert 範圍裡。修前(be2f1324)AppShell 展示 docs 33 個 inert、兩個 AI agent 浮層互相 inert、× 與遮罩都按不到。
 *
 * ── AS AppShell 裡的並存(2026-11-28,下游 Tasks「任務詳情對話框 + AI agent」;useAppShell().coexistence)──
 *   AppShell 展示兩則 test-only 開啟狀態(AppShell 上方多一條平台 App Bar):並排時定位框 = 根節點扣掉 AI agent、對話框在左邊那一塊置中不與 agent 相交、
 *   遮罩 = 整個宿主(蓋 AppShell 外的 App Bar、Menu、Main,並排 agent 是洞)、agent 可點可打字、agent 裡 Esc 不關對話框;關掉 agent 時入口鈕在遮罩洞裡、
 *   點了 agent 回來對話框留著、點 App Bar 對話框關;浮層 + 水平捲動時遮罩蓋 App Bar / Menu / Right、層級 30 < 40 < 45、捲到底定位框不動、
 *   點留白只關 agent。對照組六種弄壞各自必紅(段內註解)。
 *   2026-11-29(BL-080,下游 workspace:平台 App Bar 在 AppShell 左側)加 AS4 / AS5:AppShell 的 portalContainer = App Bar 右邊那一塊(帶 transform),
 *   並存的宿主另用 AppShell `coexistence.maskContainer` 指定 = 整個畫布。遮罩分兩段(定位框裡那段 + 宿主那段,lib/overlay-coexistence.ts CoexistenceMask);
 *   量:遮罩蓋到 App Bar、對話框本體在遮罩之上(**取像素**:同一點遮罩藏起來前後的顏色 —— 本體上不得變、App Bar 上必須變暗)、點 App Bar 關對話框、
 *   浮層時 AI agent 浮層蓋在本體上。像素兩格四則都量(上方 App Bar 兩則也加)。對照組:拿掉宿主那段(= 沒有新參數:遮罩只在 Menu 浮層容器裡)→ App Bar 紅;
 *   把定位框裡那段搬到畫布(= 0.1.0-beta.154 一張遮罩傳到宿主)→ 本體被蓋紅。
 *   2026-12-01(BL-100,下游 workspace)加 AS6:左側 App Bar、關掉並存對話框只剩 AI agent 浮層 → App Bar 被 AI agent 的遮罩蓋住、點它收起面板
 *  (AI agent 浮層遮罩讀同一個 coexistence.maskContainer)。對照組:拿掉 AI agent 遮罩的宿主那段 → App Bar 被蓋紅;0.1.0-beta.157 建置兩格都紅。
 *   2026-12-01(BL-140)加 AS7:App Bar 在 AppShell 外(左側 / 上方)、關掉對話框後從畫布開頭按 Tab,第一站 = 跳到主要內容、整頁只有一個
 *  (AppShell skipToMain={false} + 根出口 <SkipToMain /> 放在 App Bar 之前)。對照組:拿掉畫布開頭那一個 → 第一站是 App Bar 必紅。
 *
 * 用法:node scripts/dialog-coexistence-invariant.mjs [--static <storybook-static dir>] [--selftest]
 *   --selftest 只跑對照組(靜態 fixture 必紅 + 瀏覽器注入 slide 必紅),不跑正式斷言。
 *
 * ── 開 story(2026-09-25 起)──
 * 每一次開 story 都走 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作):Storybook 回報渲染完成(含 play)
 * + render-health + 被量的元素出現 + 版面連續靜止 N 個影格(對話框進場、inert / aria-hidden 的套用都涵蓋在內)。
 * 原本是 `load` + 固定睡 600 / 500 / 300ms(docs 頁 4000ms),而且好幾處 `goto(...).catch(() => {})`、
 * `waitForSelector(...).catch(() => {})` 把「story 沒開起來」吞掉,再讓下游讀成產品裁決 —— 實測(2026-09-25,本機負載 ~30)
 * 舊版 A 段三跑兩紅「找不到觸發鈕」;重現舊的時間點(load + 600ms)讀到 Storybook currentRender.phase = preparing、
 * #storybook-root 裡 0 個按鈕:story 還沒畫出來,不是 Default story 沒有觸發鈕(M37)。新版同機三跑三綠。
 * docs 頁沒有 story 那套 render phase:改等 docs 容器出現、且每則 inline story 的容器都已渲染進內容,再等版面靜止。
 * story 開不起來 → **儀器失效**:點名 story、附 Storybook 錯誤原文與同源 404 帳本,exit 1 —— 不是產品裁決,也不當成通過
 * (不用 exit 2:lib/gate-selftest-meta.mjs 在 2026-09-25 修正前把 2 讀成「缺前置 → 略過」)。
 */
import { existsSync, readFileSync, statSync, readdirSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, StoryRenderInstrumentError, requireStorybookBuild } from './lib/launch-browser.mjs'
import { startA11yStaticServer } from './lib/a11y-static-server.mjs'
import { startDialogCoexistenceFixture, FixtureInstrumentError, COEXIST_FIXTURE_SOURCE } from './lib/dialog-coexistence-fixture.mjs'
import { PNG } from 'pngjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')
const argValue = (flag) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined }
const STATIC = argValue('--static') ?? join(process.cwd(), 'storybook-static')
const SELFTEST = process.argv.includes('--selftest')

const out = []; let fail = 0
const ck = (t, p, d = '') => { out.push(`${p ? '✓' : '✗'} ${t}${d ? ' | ' + d : ''}`); if (!p) fail++ }

// ═══════════════════════════════════════════════════════════════════════════
// 靜態段(不需瀏覽器)
// ═══════════════════════════════════════════════════════════════════════════
function walk(dir, pred, acc = []) {
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n === 'dist' || n === 'storybook-static') continue
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, pred, acc)
    else if (pred(n)) acc.push(p)
  }
  return acc
}

// (S) 置中 translate 與置中 slide class 同檔同用 → 紅。
// 置中 slide = slide-(in-from|out-to)-(left|right|top|bottom) 後接 1/2 或任意 [N%](shadcn v3 的 1/2 + [48%] 組合)。
// 一般方向性 8px(slide-in-from-top-2)是輕量浮層 canonical,不在此列。
const CENTER_TRANSLATE = /(?:^|[\s"'`])-translate-[xy]-1\/2\b|translate-[xy]-\[-50%\]/
const CENTER_SLIDE = /slide-(?:in-from|out-to)-(?:left|right|top|bottom)-(?:1\/2|\[\d+(?:\.\d+)?%\])/
// 只看 code,不看註解:記錄這個陷阱的註解(dialog.tsx 檔內就有一段)不該把閘弄紅。
export function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
}
export function centerSlideConflict(src) {
  const code = stripComments(src)
  return CENTER_TRANSLATE.test(code) && CENTER_SLIDE.test(code)
}
function staticMotionScan() {
  const roots = ['packages/design-system/src', 'apps', 'src'].map((r) => join(REPO, r)).filter(existsSync)
  const files = roots.flatMap((r) => walk(r, (n) => /\.(tsx?|css)$/.test(n)))
  const bad = files.filter((f) => centerSlideConflict(readFileSync(f, 'utf8'))).map((f) => relative(REPO, f))
  ck(`S 靜態:置中 translate 與置中 slide class 不得同檔同用(掃 ${files.length} 檔)`, bad.length === 0, bad.join(', '))
}

// (D-static) 模態浮層預設開啟的 story 必帶 docs 隔離參數。
// AgentPanelHeader 的 `defaultHistoryOpen`(歷史浮層快照)也算:非模態、但 portal 到 body,2026-09-10 實測 docs 殭屍會把它帶到別的 story 左上角
const MODAL_TAG = /<(Dialog|Sheet|FileViewer|CommandDialog|AlertDialog|AgentPanelHeader)\b/
const MODAL_OPEN_PROP = /<(?:Dialog|Sheet|FileViewer|CommandDialog|AlertDialog)\b[^>]*?\b(?:defaultOpen(?![=\w])|defaultOpen=\{true\}|open=\{true\})|<AgentPanelHeader\b[^>]*?\b(?:defaultHistoryOpen(?![=\w])|defaultHistoryOpen=\{true\})/s
// module 層元件(`function X(` / `const X = (` / `const X: … = (`,X 大寫開頭)→ 原始碼片段(到下一個 module 層宣告為止)
export function moduleComponents(src) {
  const decl = /^(?:export\s+)?(?:function\s+([A-Z]\w*)\s*\(|const\s+([A-Z]\w*)\s*(?::[^=\n]+)?=\s*(?:React\.forwardRef|\())/gm
  const starts = [...src.matchAll(/^(?:export\s+)?(?:function|const|let|type|interface|class)\s/gm)].map((m) => m.index)
  const out = new Map()
  for (const m of src.matchAll(decl)) {
    const end = starts.find((at) => at > m.index) ?? src.length
    out.set(m[1] ?? m[2], src.slice(m.index, end))
  }
  return out
}
/** story body + 它(遞迴)用到的同檔 module 層元件的原始碼 */
export function expandedBody(body, components, seen = new Set()) {
  let text = body
  for (const [, name] of body.matchAll(/<([A-Z]\w*)\b/g)) {
    if (seen.has(name) || !components.has(name)) continue
    seen.add(name)
    text += '\n' + expandedBody(components.get(name), components, seen)
  }
  return text
}
// AppShell 裡預設開著的 AI agent:放不下時是浮層(app-shell.spec.md「版面規則」§3、§9),docs 畫布寬下就是
const AGENT_OPEN_IN_SHELL = (text) => /<AppShell\b/.test(text) && /<AgentPanelDock\b[^>]*?\b(?:defaultOpen(?![=\w])|defaultOpen=\{true\})/s.test(text)
export function storyBlocks(src) {
  // 以 `export const X` 切塊;每塊到下一個 module 層宣告(export const / function / const / type …)或檔尾。
  // 2026-10-15 前切到「下一個 export const」:story 後面緊接著定義的 module 層元件會被算進前一則 story(追 module 層元件時誤報)
  const idx = [...src.matchAll(/^export const (\w+)/gm)].map((m) => ({ name: m[1], at: m.index }))
  const starts = [...src.matchAll(/^(?:export\s+)?(?:function|const|let|type|interface|class)\s/gm)].map((m) => m.index)
  return idx.map((e) => ({ name: e.name, body: src.slice(e.at, starts.find((at) => at > e.at) ?? src.length) }))
}
/** 每一則 story 的 docs 隔離狀態:預設開著(模態浮層 / AppShell 裡的 AI agent)才列;testOnly / isolated 照原始碼判 */
export function docsOpenStories(src) {
  const out = []
  const components = moduleComponents(src)
  for (const block of storyBlocks(src)) {
    // 判開不開:story 自己 + 它用到的同檔 module 層元件;判有沒有帶隔離參數:只看 story 自己(參數只能寫在 story 上)
    const b = { name: block.name, body: expandedBody(block.body, components) }
    const agentOverlay = AGENT_OPEN_IN_SHELL(b.body)
    if (!MODAL_TAG.test(b.body) && !agentOverlay) continue
    // useState(true) 只認「餵給 open 的那個 state」:`const [open, setOpen] = useState(true)` + `<Modal open={open}`;
    // 同一 story 裡別的 useState(true)(如 showFilmstrip)不算(FileViewer anatomy Inspector 曾誤報)。
    const openStateTrue = /\[\s*open\s*,[^\]]*\]\s*=\s*(?:React\.)?useState(?:<[^>]*>)?\(\s*true\s*\)/.test(b.body)
    const opensByDefault = agentOverlay || MODAL_OPEN_PROP.test(b.body)
      || (openStateTrue && /<(?:Dialog|Sheet|FileViewer|CommandDialog|AlertDialog)\b[^>]*?\bopen=\{open\}/s.test(b.body))
    if (!opensByDefault) continue
    const testOnly = /tags:\s*\[[^\]]*'test-only'/.test(block.body)
    const isolated = /openOverlay(?:DocsStory|Parameters)\(/.test(block.body) || /inline:\s*false/.test(block.body)
    out.push({ name: b.name, testOnly, isolated })
  }
  return out
}
export function docsIsolationViolations(src) {
  return docsOpenStories(src).filter((s) => !s.testOnly && !s.isolated).map((s) => s.name)
}
/** docs 頁上會進 iframe 的 story 數 = 預設開著、不是 test-only、帶隔離參數的那幾則(test-only 不進 docs 頁) */
export function docsIsolatedCount(src) {
  return docsOpenStories(src).filter((s) => !s.testOnly && s.isolated).length
}
function staticDocsScan() {
  const files = walk(join(REPO, 'packages/design-system/src'), (n) => n.endsWith('.stories.tsx'))
  const bad = []
  for (const f of files) {
    const v = docsIsolationViolations(readFileSync(f, 'utf8'))
    if (v.length) bad.push(`${relative(REPO, f)}: ${v.join(', ')}`)
  }
  ck(`D 靜態:模態浮層預設開啟的 story 必帶 openOverlayDocsStory(掃 ${files.length} stories 檔)`, bad.length === 0, bad.join(' ; '))
}

function staticSelftest() {
  // 對照組 1:shadcn v3 原始組合必紅;輕量浮層的 8px 方向 slide 不得誤報
  const v3 = 'fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]'
  const light = 'data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2'
  const centeredOnly = 'fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 data-[state=open]:zoom-in-95'
  ck('selftest S:v3 置中 + slide-1/2 組合必被抓到', centerSlideConflict(v3))
  ck('selftest S:輕量浮層 slide-*-2 不得誤報', !centerSlideConflict(light))
  ck('selftest S:只有置中沒有 slide 不得誤報', !centerSlideConflict(centeredOnly))
  ck('selftest S:註解裡提到那組 class 不得誤報(只看 code)', !centerSlideConflict(`${centeredOnly}\n// 舊的 slide-in-from-left-1/2 slide-in-from-top-[48%] 已拿掉\n/* slide-out-to-left-1/2 */`))
  // 對照組 2:預設開啟的 Dialog story 缺參數必紅;帶參數 / test-only / 關著的不得誤報
  const mk = (extra, tag = 'Dialog defaultOpen') => `export const X = {\n  name: 'x',\n${extra}\n  render: () => (<${tag}><DialogContent /></Dialog>),\n}\n`
  ck('selftest D:defaultOpen Dialog 缺 docs 隔離參數必紅', docsIsolationViolations(mk('')).length === 1)
  ck('selftest D:帶 openOverlayDocsStory 不得誤報', docsIsolationViolations(mk("  parameters: { docs: { story: openOverlayDocsStory('560px') } },")).length === 0)
  ck('selftest D:帶 openOverlayParameters 不得誤報', docsIsolationViolations(mk("  parameters: openOverlayParameters('560px'),")).length === 0)
  ck('selftest D:test-only probe 不得誤報', docsIsolationViolations(mk("  tags: ['test-only'],")).length === 0)
  ck('selftest D:docs 期望 iframe 數 —— 帶隔離參數的預設開啟 story 算 1', docsIsolatedCount(mk("  parameters: openOverlayParameters('560px'),")) === 1)
  ck('selftest D:docs 期望 iframe 數 —— test-only / 關著的 / 缺參數的都不算', docsIsolatedCount(mk("  tags: ['test-only'],\n  parameters: openOverlayParameters('560px'),")) === 0 && docsIsolatedCount(mk('', 'Dialog')) === 0 && docsIsolatedCount(mk('')) === 0)
  ck('selftest D:關著的 Dialog 不得誤報', docsIsolationViolations(mk('', 'Dialog')).length === 0)
  ck('selftest D:useState(true) 餵 open 也算預設開啟', docsIsolationViolations(`export const Y = {\n  render: () => { const [open, setOpen] = useState(true); return <Dialog open={open} onOpenChange={setOpen}><DialogContent /></Dialog> },\n}\n`).length === 1)
  // 2026-10-15(r1b 複驗 F3):body 只有一個 module 層元件 → 追進去;AppShell 裡預設開著的 AI agent 算
  const shellSrc = (params) => `function Dock() {\n  return <AgentPanelDock defaultOpen>{() => <AgentPanel />}</AgentPanelDock>\n}\nfunction Shell() {\n  return <AppShell agent={<Dock />}><main /></AppShell>\n}\nexport const FourRegions = {\n${params}\n  render: () => <Shell />,\n}\n`
  ck('selftest D:story body 只有 module 層元件、裡面是 AppShell + AgentPanelDock defaultOpen 缺隔離必紅', docsIsolationViolations(shellSrc('')).length === 1)
  ck('selftest D:同上帶 openOverlayDocsStory 不得誤報', docsIsolationViolations(shellSrc("  parameters: { docs: { story: openOverlayDocsStory('720px') } },")).length === 0)
  ck('selftest D:module 層元件裡 defaultOpen 的 Dialog 也追得到', docsIsolationViolations(`function Scene() {\n  return <Dialog defaultOpen><DialogContent /></Dialog>\n}\nexport const S = {\n  render: () => <Scene />,\n}\n`).length === 1)
  ck('selftest D:不在 AppShell 裡的 AgentPanelDock defaultOpen 不算(單獨使用多半並排,交給瀏覽器段量)', docsIsolationViolations(`export const T = {\n  render: () => <AgentPanelDock defaultOpen>{() => <AgentPanel />}</AgentPanelDock>,\n}\n`).length === 0)
  ck('selftest D:AppShell 裡 AgentPanelDock 預設關著不得誤報', docsIsolationViolations(`export const U = {\n  render: () => <AppShell agent={<AgentPanelDock defaultOpen={false}>{() => null}</AgentPanelDock>}><main /></AppShell>,\n}\n`).length === 0)
  ck('selftest D:story 後面緊接的 module 層元件不算進前一則 story', docsIsolationViolations(`export const A = {\n  render: () => <main />,\n}\n\nfunction Later() {\n  return <Dialog defaultOpen><DialogContent /></Dialog>\n}\nexport const B = {\n  parameters: { docs: { story: openOverlayDocsStory('560px') } },\n  render: () => <Later />,\n}\n`).length === 0)
  ck('selftest D:別的 useState(true) + open 初始 false 不得誤報', docsIsolationViolations(`export const Z = {\n  render: () => { const [showFilmstrip, setShow] = React.useState(true); const [open, setOpen] = React.useState(false); return <FileViewer open={open} onOpenChange={setOpen} /> },\n}\n`).length === 0)
}

if (SELFTEST) staticSelftest()
else { staticMotionScan(); staticDocsScan() }

// ═══════════════════════════════════════════════════════════════════════════
// 瀏覽器段
// ═══════════════════════════════════════════════════════════════════════════
if (!existsSync(join(STATIC, 'iframe.html'))) {
  console.log(out.join('\n'))
  // 靜態段已經有紅 → 照樣紅:缺建置只准說明「瀏覽器段沒跑到」,不得把靜態段的失敗一起讀成略過
  if (fail) { console.error(`\n✗ 靜態段 ${fail} 項未通過(瀏覽器段因缺 storybook build 沒跑)`); process.exit(1) }
}
requireStorybookBuild(join(STATIC, 'iframe.html'), '先 npm run build-storybook,或 --static <dir>')
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const sv = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && sv.notFound.length) console.error('同源 404:', [...new Set(sv.notFound)].join(', ')) })
const story = (id, mode = 'story') => `${sv.origin}/iframe.html?id=` + encodeURIComponent(id) + `&viewMode=${mode}`
// 並存夾具(B 並存路徑 / G 幾何):2026-11 起不是 story(user 2026-09-11「Dialog的並存範例給我刪掉」,登記簿 A33),
// 由 lib/dialog-coexistence-fixture.mjs 從原始碼打包、配同一份建置的 CSS 開(夾具 = scripts/test-fixtures/dialog-coexistence/fixture.tsx)
let fx = null
if (!SELFTEST) try {
  fx = await startDialogCoexistenceFixture(sv.servedRoot)
} catch (error) {
  if (!(error instanceof FixtureInstrumentError)) throw error
  if (out.length) console.log(out.join('\n'))
  console.error(`\n✗ INSTRUMENT-FAIL ${error.message}(${COEXIST_FIXTURE_SOURCE})`)
  await sv.stop(); process.exit(1)
}

const browser = await launchBrowser()
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })

// 版面連續靜止幾個影格才量(與其他瀏覽器閘同值)
const SETTLE_FRAMES = 10
/** 開 story 並等到真的畫完(openStory);證明不了 → 儀器失效:點名 story、印 404 帳本,exit 1。 */
async function open(url, options = {}) {
  try {
    return await openStory(page, url, { settleFrames: SETTLE_FRAMES, notFound: sv.notFound, ...options })
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    if (out.length) console.log(out.join('\n'))
    console.error(`\n✗ ${error.message}`)
    await browser.close(); await sv.stop(); await fx?.stop(); process.exit(1)
  }
}

// 真的去點、真的去打字 —— 「可聚焦」不等於「可操作」
const probe = (sel) => page.evaluate((s) => {
  const el = document.querySelector(s)
  if (!el) return { missing: true }
  el.focus()
  const focused = document.activeElement === el
  let typed = null
  if (el.tagName === 'INPUT') {
    el.value = ''
    el.dispatchEvent(new Event('focus'))
    // 真的送鍵盤事件會被 inert 擋掉;這裡量的是「焦點進不進得去」+ 元素自身狀態
    typed = !el.matches(':disabled')
  }
  return { focused, typed, inert: !!el.closest('[inert]'), ariaHidden: !!el.closest('[aria-hidden="true"]') }
}, sel)

if (!SELFTEST) {
  // ── (B) 並存路徑 ────────────────────────────────────────────────────────
  // 等 story 真的渲染(共享 runner 上固定 900ms 不夠:a646b6c2 讀回「找不到 #coexist-aside-input」;本機與前幾次 CI 都過)——
  // 等被量的元素本身;對話框開啟後 inertOutside 套上 inert 的那次重畫由靜止判定涵蓋(原本另睡 600ms)
  await open(fx.url, { waitFor: '#coexist-aside-input', notFound: fx.notFound })
  const asideInput = await probe('#coexist-aside-input')
  const bgBtn = await probe('#coexist-background-btn')

  if (asideInput.missing) ck('B 並存路徑:story 有渲染', false, '找不到 #coexist-aside-input')
  else {
    ck('B 常駐區域的輸入框仍可聚焦', asideInput.focused && !asideInput.inert,
       `focused=${asideInput.focused} inert=${asideInput.inert}`)
    // 真的打字:「可聚焦」不等於「可操作」(R3 指出只 .focus() 不夠)
    await page.focus('#coexist-aside-input'); await page.keyboard.type('hello')
    const typed = await page.evaluate(() => document.querySelector('#coexist-aside-input')?.value)
    ck('B 常駐區域的輸入框真的能打字', typed === 'hello', `value=${JSON.stringify(typed)}`)
    // 送出 / 儲存 在輸入空白時停用(story 依規格),所以先打字再驗按鈕可聚焦
    const asideBtn = await probe('#coexist-aside-btn')
    ck('B 常駐區域的按鈕仍可聚焦(v14 條 B「並列可操作」)', asideBtn.focused && !asideBtn.inert && !asideBtn.ariaHidden,
       `focused=${asideBtn.focused} inert=${asideBtn.inert} ariaHidden=${asideBtn.ariaHidden}`)
    await page.focus('#coexist-inside-input'); await page.keyboard.type('x')
    const insideBtn = await probe('#coexist-inside-btn')
    ck('B 對話框自己的按鈕仍可聚焦', insideBtn.focused && !insideBtn.inert,
       `focused=${insideBtn.focused} inert=${insideBtn.inert}`)
    ck('B **其餘背景仍被抑制**(並存不等於全開)', bgBtn.inert || bgBtn.ariaHidden || !bgBtn.focused,
       `focused=${bgBtn.focused} inert=${bgBtn.inert} ariaHidden=${bgBtn.ariaHidden}`)
  }

  // ── (A) 預設路徑:沒傳 persistentElements 的 Dialog 必須照舊隔離 ──────────
  // 渲染完成才點觸發鈕(openStory 的 beforeSettle);點完等對話框本身出現(原本在頁面裡固定睡 700ms),
  // 開啟動畫與 inert / aria-hidden 的套用交給靜止判定,再在同一個 task 裡量(probe)。
  // 對話框等不到 → probe 回報「對話框沒開」(產品裁決,紅),不是略過。
  let clickedTrigger = false
  const { probe: opened } = await open(story('design-system-components-dialog-展示--default'), {
    beforeSettle: async (p) => {
      clickedTrigger = await p.evaluate(() => {
        // 只挑 story 根節點內的觸發鈕:iframe 裡還有 storybook 自己的「Set string」按鈕,
        // 抓第一個 button 會抓到它然後什麼都沒發生(2026-09-08 當場踩到)
        const root = document.querySelector('#storybook-root') || document.body
        const trigger = [...root.querySelectorAll('button')].find((b) => !b.closest('[role="dialog"]'))
        trigger?.click()
        return Boolean(trigger)
      })
      if (clickedTrigger) await p.waitForSelector('[role="dialog"]', { timeout: 15000 }).catch(() => {})
    },
    probe: () => {
      const root = document.querySelector('#storybook-root') || document.body
      const dialog = document.querySelector('[role="dialog"]')
      if (!dialog) return { skip: '對話框沒開' }
      const outside = [...root.querySelectorAll('button')].filter((b) => !dialog.contains(b))
      const stillUsable = outside.filter((b) => !b.closest('[inert]') && !b.closest('[aria-hidden="true"]'))
      return { total: outside.length, stillUsable: stillUsable.length }
    },
  })
  const defaultPath = clickedTrigger ? opened : { skip: '找不到觸發鈕(story 已渲染完成)' }
  if (defaultPath.skip) ck('A 預設路徑:背景照舊被隔離', false, defaultPath.skip)
  else ck('A 預設路徑:背景照舊被隔離(沒傳 persistentElements 就是原本的 modal)',
          defaultPath.stillUsable === 0, `框外仍可用 ${defaultPath.stillUsable}/${defaultPath.total}`)

  const GEO = () => {
    const mask = document.querySelector('[data-coexistence-mask]:not([data-agent-panel-scrim])')
    const dialog = [...document.querySelectorAll('[role="dialog"]')].find((d) => !d.querySelector('[data-coexistence-mask]:not([data-agent-panel-scrim])')) || document.querySelector('[role="dialog"]')
    const panel = document.querySelector('[role="complementary"]') || document.querySelector('aside#coexist-aside, aside#fv-aside')
    if (!mask || !dialog || !panel) return { missing: { mask: !mask, dialog: !dialog, panel: !panel } }
    const stage = mask.parentElement
    const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }
    const D = R(dialog), M = R(mask), P = R(panel), S = R(stage)
    const intersects = !(D.r <= P.l + 0.5 || D.l >= P.r - 0.5 || D.b <= P.t + 0.5 || D.t >= P.b - 0.5)
    const eq = (a, b) => Math.abs(a - b) <= 1
    const cx = (P.l + P.r) / 2, cy = (P.t + P.b) / 2
    const hit = document.elementFromPoint(cx, cy)
    const centered = Math.abs((D.l + D.r) / 2 - (S.l + S.r) / 2) <= 1
    return { intersects, maskEqStage: eq(M.l, S.l) && eq(M.r, S.r) && eq(M.t, S.t) && eq(M.b, S.b), panelHit: !!hit && panel.contains(hit), centered, D, M, P, S }
  }

  // 幾何(2026-09-08 user:「modal 整個蓋住了 agent 是要怎樣用」):對話框不與常駐區相交、遮罩 = 舞台、常駐區中心可點
  // 不以遮罩當 waitFor:遮罩是被驗的產品行為,沒出現要照實紅成「G … missing」,不能被讀成「沒量到」。
  // 渲染完成 + 靜止之後在同一個 task 裡量(原本 goto / 等遮罩兩處 .catch(() => {}) 吞掉,再固定睡 500ms)。
  {
    const { probe: g } = await open(fx.url, { probe: GEO, notFound: fx.notFound })
    ck('G 對話框不與常駐側欄相交(v14 條 B 並列可操作)', !g.missing && !g.intersects, JSON.stringify(g.missing ?? { D: g.D, P: g.P }))
    ck('G 遮罩 = 舞台矩形(只佔宿主面積)', !g.missing && g.maskEqStage, JSON.stringify(g.missing ?? { M: g.M, S: g.S }))
    ck('G 側欄中心點點得到自己(沒被遮罩蓋)', !g.missing && g.panelHit)
  }

  // ── (D-browser) docs 隔離:Dialog docs 頁頂層文件不得有可見 dialog;canvas 快照仍開著 ──
  {
    // docs 頁沒有 story 的 render phase(currentRender 是 CsfDocsRender,沒有 phase)→ 不走第 3 步;render-health 以 document 模式
    // 只驗關鍵資源 404 / 頁面例外(#storybook-root 在 docs 頁本來就是空的)。「docs 真的畫完」= docs 容器出現,
    // 而且每一則 inline story 的容器都已渲染進內容(實測載入後約 1.5s 還是空殼、約 2.3s 才全部填上);之後的 portal 掛載
    // (殭屍 dialog 就是這樣冒出來的)由靜止判定涵蓋。取代原本 goto(.catch 吞掉)+ 固定睡 4000ms。
    const { probe: d } = await open(story('design-system-components-dialog-展示--docs', 'docs'), {
      storybook: false,
      waitFor: () => {
        if (!document.querySelector('#storybook-docs .sbdocs-content')) return false
        const blocks = document.querySelectorAll('[id^="story--"]')
        const inner = [...document.querySelectorAll('[id^="story--"][id$="-inner"]')]
        return blocks.length > 0 && inner.every((el) => el.childElementCount > 0)
      },
      settleFrames: 20,
      probe: () => {
        const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0' }
        const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter(vis)
        const fixedOpen = [...document.querySelectorAll('[data-state="open"]')].filter((el) => getComputedStyle(el).position === 'fixed' && vis(el))
        const iframes = [...document.querySelectorAll('iframe')].filter((f) => (f.getAttribute('src') || '').includes('viewMode=story'))
        return { dialogs: dialogs.length, fixedOpen: fixedOpen.length, iframes: iframes.length, widths: iframes.map((f) => Math.round(f.getBoundingClientRect().width)), rendered: !!document.querySelector('#storybook-docs .sbdocs-content') }
      },
    })
    ck('D docs 頁頂層文件沒有可見的 dialog(修前 4 個)', d.rendered && d.dialogs === 0, `dialogs=${d.dialogs} fixedOpen=${d.fixedOpen} rendered=${d.rendered}`)
    // 期望的 iframe 數照 Dialog 展示原始碼算(預設開著、非 test-only、帶隔離參數的 story 數):2026-10-28 D2 甲(user「不要給我一進頁就開著」)
    // 之後展示全部改成按了才開 → 0 則、0 個 iframe 才對;原本寫死「≥ 1」等於把「Dialog docs 一定有預設開著的 story」當成要保證的性質(M37)。
    // 隔離機制本身仍由下方 AppShell / AgentPanel 展示 docs(預設開著 AI agent,≥ 2 / ≥ 1 個 iframe)與上一條「頂層 0 個 dialog」把關。
    const expectIframes = docsIsolatedCount(readFileSync(join(REPO, 'packages/design-system/src/components/Dialog/dialog.stories.tsx'), 'utf8'))
    ck(`D docs 頁預設開啟的 story 都用 iframe 隔離(原始碼算出 ${expectIframes} 則;不是沒渲染)`, d.iframes === expectIframes, `iframes=${d.iframes} expected=${expectIframes}`)
    // meta layout:'centered' 會把隔離的 iframe 縮成內建 300px(對話框被擠到 204px);openOverlayParameters 用 padded 撐滿
    if (expectIframes > 0) ck('D 隔離的 iframe 有撐滿 docs 畫布(每個 ≥ 600px,centered 縮成 300px 就是回歸)', d.widths.length === expectIframes && d.widths.every((w) => w >= 600), `widths=${d.widths.join(',')}`)
    // 不以對話框當 waitFor:「OpenSnapshot 開著」正是這條要驗的產品行為;渲染完成 + 靜止後量(原本 .catch 吞掉 + 固定睡 600ms)
    const { probe: snapshotOpen } = await open(story('design-system-components-dialog-展示--open-snapshot'), {
      probe: () => !!document.querySelector('[role="dialog"][data-state="open"]'),
    })
    ck('D canvas 的 OpenSnapshot 仍然開著(隔離只動 docs)', snapshotOpen)
  }

  // ── (D-browser 追加,2026-10-15 r1b 複驗 F3)AppShell / AgentPanel 展示 docs 頁:頂層文件不得被 story 設成不可操作 ──
  // 修前 AppShell 展示 docs(1440 / 1180):33 個 inert、標題「展示」在 inert 裡、兩個 AI agent 浮層互相 inert、焦點被拉進 inline story 的輸入盒。
  // 兩個寬度:1440 = 常見桌機;1180 = 1440 螢幕扣掉 Storybook 側欄(docs 欄更窄)。
  for (const width of [1440, 1180]) {
    await page.setViewportSize({ width, height: 800 })
    for (const [label, id, minIframes] of [['AppShell 展示', 'design-system-components-appshell-展示--docs', 2], ['AgentPanel 展示', 'design-system-components-agentpanel-展示--docs', 1]]) {
      const { probe: d } = await open(story(id, 'docs'), {
        storybook: false,
        waitFor: () => {
          if (!document.querySelector('#storybook-docs .sbdocs-content')) return false
          const inner = [...document.querySelectorAll('[id^="story--"][id$="-inner"]')]
          return document.querySelectorAll('[id^="story--"]').length > 0 && inner.every((el) => el.childElementCount > 0)
        },
        settleFrames: 20,
        probe: () => {
          const title = document.querySelector('#storybook-docs h1')
          const a = document.activeElement
          const inlineStory = a && a !== document.body && a.tagName !== 'IFRAME' ? a.closest('.docs-story') : null
          return {
            rendered: !!document.querySelector('#storybook-docs .sbdocs-content'),
            inert: document.querySelectorAll('[inert]').length,
            titleInert: !!title?.closest('[inert]'),
            focusInInlineStory: !!inlineStory,
            active: a ? `${a.tagName.toLowerCase()}${a.getAttribute('aria-label') ? `[${a.getAttribute('aria-label')}]` : ''}` : null,
            iframes: [...document.querySelectorAll('iframe')].filter((f) => (f.getAttribute('src') || '').includes('viewMode=story')).length,
          }
        },
      })
      ck(`D ${label} docs(${width}):頂層文件沒有被 story 設成 inert、標題可操作、焦點沒被拉進 inline story`,
        d.rendered && d.inert === 0 && !d.titleInert && !d.focusInInlineStory,
        `inert=${d.inert} titleInert=${d.titleInert} focusInInlineStory=${d.focusInInlineStory} active=${d.active} iframes=${d.iframes}`)
      ck(`D ${label} docs(${width}):預設開著 AI agent 的 story 各自進 iframe(≥ ${minIframes})`, d.iframes >= minIframes, `iframes=${d.iframes}`)
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 })
}

// ── (AS) AppShell 裡的並存(2026-11-28;app-shell.spec.md「Dialog / Sheet / Popover 互動」並存 modal、useAppShell().coexistence)──
// 遮罩與本體分開定位:遮罩蓋 coexistence.maskContainer(並存的宿主;story 裡 = 模擬瀏覽器畫布)整個宿主、只替常駐節點挖洞(既有規格推得;
// 2026-11-29 起兩段:定位框裡那段在本體之下、框外由宿主那段蓋 —— 量測把兩段合起來看,見 AS_MEASURE / maskCovers);
// 本體傳到 coexistence.portalContainer(定位框)置中(【AI 推導】)。story = AppShell 展示的兩則 test-only 開啟狀態(app-shell.stories.tsx CoexistShell,
// AppShell 上方多一條平台 App Bar —— 在 AppShell 外;常駐節點 = coexistence.persistentElements + 模擬瀏覽器工具列)。量:
//   AS1 並排:定位框 = 根節點扣掉並排 AI agent;對話框在框裡置中、不與 agent 相交;遮罩 = 畫布(整個宿主),蓋住 App Bar、Menu、Main 而且那裡沒有洞,
//       並排 agent 那一塊是洞;agent 中心點得到、能打字;在 agent 裡按 Esc 不關對話框
//   AS2 關掉 agent:定位框回到全寬;入口鈕在遮罩的洞裡;點入口鈕 agent 回來、對話框留著;最後點 AppShell 外的 App Bar → 對話框關
//   AS3 浮層 + 水平捲動(畫布 900 + Right 開著):定位框 = 根節點全寬;遮罩 = 畫布,蓋 App Bar、Menu 細列與 Right 看得到的部分;層級 並存遮罩 / AI agent 遮罩 30
//       < 定位框(並存 modal)40 < AI agent 浮層 45;殼水平捲到底時定位框與對話框位置不動;點浮層左邊留白 → 只關 agent、對話框留著;再點 Main → 對話框關
// 對照組(正式跑與 --selftest 都跑):定位框右緣改 0(不扣 agent)→ AS1 置中紅;拿掉定位框 transform → AS1 置中紅;遮罩搬回定位框(= 沒傳 maskContainer
// 的舊寫法)→ AS1 遮罩蓋 App Bar 紅;定位框搬進捲動容器(並讓它成為定位祖先)→ AS3 捲動紅;定位框 z-index 改 50 → AS3 層級紅;
// agent 常駐殼設 inert → AS1 agent 可用紅。
const AS_SIDE = 'design-system-components-appshell-展示--coexisting-dialog-open'
const AS_OVERLAY = 'design-system-components-appshell-展示--coexisting-dialog-open-overlay'
// 左側平台 App Bar 兩則(BL-080;app-shell.stories.tsx CoexistShell appBar="start")
const AS_START = 'design-system-components-appshell-展示--coexisting-dialog-open-start-app-bar'
const AS_START_OVERLAY = 'design-system-components-appshell-展示--coexisting-dialog-open-start-app-bar-overlay'
const AS_MEASURE = () => {
  const R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }
  const shown = (e) => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0
  const level = (el) => { let lv = 0; for (let n = el; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.position !== 'static' && cs.zIndex !== 'auto') lv = Number(cs.zIndex) || 0 } return lv }
  const dialog = document.querySelector('[role="dialog"][data-state="open"]')
  const panel = document.querySelector('[role="complementary"]')
  const scrim = document.querySelector('[data-agent-panel-scrim]')
  const scroller = document.querySelector('[data-app-shell-scroll]')
  const fab = document.querySelector('button[aria-label="開啟智慧代理"]')
  const input = panel?.querySelector('textarea')
  const hitIn = (el) => { if (!shown(el)) return false; const r = el.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!h && el.contains(h) }
  // 並存遮罩(不含 AI agent 浮層自家的遮罩)。2026-11-29 起傳了 maskContainer 時分兩段(lib/overlay-coexistence.ts CoexistenceMask):
  //   宿主那段 `[data-coexistence-mask-host]`(外層讓出定位框 = 第二個子路徑、內層 `[data-coexistence-mask-holes]` 挖常駐節點的洞)
  //   + 定位框裡那段(跟本體同一個疊放脈絡)。沒有宿主那段 = 只有一張(沒傳 maskContainer,或對照組弄回 0.1.0-beta.154 的一張)。
  // maskEl = 宿主那一層的那張(有宿主那段就是它,否則第一張);stageEl = 定位框裡、不是宿主那段的那張
  const allMasks = [...document.querySelectorAll('[data-coexistence-mask]:not([data-agent-panel-scrim])')]
  const maskEl = allMasks.find((e) => e.hasAttribute('data-coexistence-mask-host')) ?? allMasks[0] ?? null
  const stageEl = allMasks.find((e) => e !== maskEl && !e.hasAttribute('data-coexistence-mask-host') && !!e.closest('[data-app-shell-coexistence]')) ?? null
  // 洞:clip-path path(evenodd …) 第一個子路徑是外框,其餘是洞;逐子路徑取外接框(圓角弧線 A 指令跳過半徑參數),換成視窗座標
  const holesOf = (el) => {
    if (!el) return []
    const m = el.getBoundingClientRect()
    const body = /path\((?:evenodd\s*,\s*)?["']([^"']*)["']\)/.exec(el.style.clipPath || '')?.[1] ?? ''
    return body.split(/(?=M)/).filter(Boolean).slice(1).map((sub) => {
      const t = sub.match(/[MHVLAZ]|-?[\d.]+/g) ?? []
      let x = 0, y = 0, cmd = '', l = Infinity, tp = Infinity, r = -Infinity, b = -Infinity
      const mark = () => { l = Math.min(l, x); tp = Math.min(tp, y); r = Math.max(r, x); b = Math.max(b, y) }
      for (let i = 0; i < t.length; i++) {
        if (/[MHVLAZ]/.test(t[i])) { cmd = t[i]; continue }
        const n = Number(t[i])
        if (cmd === 'M' || cmd === 'L') { x = n; y = Number(t[++i]); mark() } else if (cmd === 'H') { x = n; mark() } else if (cmd === 'V') { y = n; mark() } else if (cmd === 'A') { i += 4; x = Number(t[++i]); y = Number(t[++i]); mark() }
      }
      return { l: l + m.left, t: tp + m.top, r: r + m.left, b: b + m.top }
    })
  }
  // 宿主那段:洞在內層;外層第二個子路徑 = 讓出的定位框(stageHole)。一張的寫法:洞就在那張自己身上、沒有讓出的範圍
  const isHostSeg = !!maskEl?.hasAttribute('data-coexistence-mask-host')
  const holes = holesOf(isHostSeg ? maskEl.querySelector('[data-coexistence-mask-holes]') : maskEl)
  const stageHole = isHostSeg ? (holesOf(maskEl)[0] ?? null) : null
  return {
    dialogs: document.querySelectorAll('[role="dialog"]').length,
    root: R(document.querySelector('[data-app-shell]')), frame: R(document.querySelector('[data-app-shell-coexistence]')),
    canvas: R(document.querySelector('[data-simulated-canvas]')), appBar: R(document.querySelector('[data-demo-app-bar]')),
    fabRect: shown(fab) ? R(fab) : null, holes, stageHole, stage: R(stageEl), stageHoles: holesOf(stageEl),
    maskInFrame: !!maskEl?.closest('[data-app-shell-coexistence]'), maskLevel: maskEl ? level(maskEl) : null,
    dialog: R(dialog), mask: R(maskEl),
    panel: shown(panel) ? R(panel) : null, mode: panel?.getAttribute('data-agent-panel-mode') ?? null,
    menu: R(document.querySelector('[data-app-shell-panel="menu"]')), aside: R(document.querySelector('aside[data-app-shell-panel="right"]')),
    main: R(document.querySelector('#app-shell-main')),
    overflow: scroller ? scroller.scrollWidth - scroller.clientWidth : 0, scrollLeft: scroller ? scroller.scrollLeft : 0,
    levels: { dialog: dialog ? level(dialog) : null, scrim: shown(scrim) ? level(scrim) : null, panel: shown(panel) ? level(panel) : null },
    panelHit: hitIn(panel), panelInert: !!input?.closest('[inert]'), fab: !!fab, fabHit: hitIn(fab), fabInert: !!fab?.closest('[inert]'),
  }
}
const near = (a, b, tol = 1) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol
const contains = (o, i) => !!o && !!i && o.l <= i.l + 1 && o.t <= i.t + 1 && o.r >= i.r - 1 && o.b >= i.b - 1
const clip = (a, b) => (a && b ? { l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) } : null)
const overlaps = (a, b) => !!a && !!b && a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1
/**
 * 遮罩蓋住這塊宿主:蓋它的那一段外框包住它,而且那一段沒有任何洞落在它上面。整塊在定位框那段裡 → 看定位框那段;
 * 否則看宿主那一層那張 —— 它讓出的定位框(stageHole)也算洞(那一塊歸定位框那段管,2026-11-29 遮罩分兩段)。
 */
export const maskCovers = (m, rect) => {
  if (!rect) return false
  if (m.stage && contains(m.stage, rect)) return !m.stageHoles.some((h) => overlaps(h, rect))
  return !!m.mask && contains(m.mask, rect) && !overlaps(m.stageHole, rect) && !m.holes.some((h) => overlaps(h, rect))
}
/** 蓋住這一點的那一段遮罩的洞(在定位框那段裡 → 那段的洞;否則宿主那一層那張的洞)。 */
export const holesAt = (m, pt) => (m.stage && pt && m.stage.l <= pt.x && pt.x <= m.stage.r && m.stage.t <= pt.y && pt.y <= m.stage.b ? m.stageHoles : m.holes)
/** 宿主那一層那張遮罩 = 整個宿主(story 裡 = 模擬瀏覽器畫布),不在定位框裡。 */
export const maskIsViewport = (m) => !!m.mask && !!m.canvas && !m.maskInFrame && near(m.mask.l, m.canvas.l) && near(m.mask.r, m.canvas.r) && near(m.mask.t, m.canvas.t) && near(m.mask.b, m.canvas.b)
/** AS1 並排的判定(純函式;對照組與正式跑同一支)。回傳每一格的布林。 */
export function sideBySideCells(m) {
  const okRect = !!m.root && !!m.frame && !!m.dialog && !!m.mask && !!m.panel
  if (!okRect) return { measured: false }
  const cx = (r) => (r.l + r.r) / 2
  return {
    measured: true,
    frameIsLeftBlock: near(m.frame.l, m.root.l) && near(m.frame.r, m.panel.l) && near(m.frame.t, m.root.t) && near(m.frame.b, m.root.b),
    dialogCenteredInLeftBlock: near(cx(m.dialog), (m.root.l + m.panel.l) / 2),
    dialogClearOfAgent: m.dialog.r <= m.panel.l + 0.5,
    maskIsViewport: maskIsViewport(m),
    maskCoversHost: maskCovers(m, m.appBar) && maskCovers(m, clip(m.menu, m.root)) && maskCovers(m, clip(m.main, m.root)),
    agentIsHole: holesAt(m, { x: cx(m.panel), y: (m.panel.t + m.panel.b) / 2 }).some((h) => near(h.l, m.panel.l, 2) && near(h.r, m.panel.r, 2) && near(h.t, m.panel.t, 2) && near(h.b, m.panel.b, 2)),
    agentUsable: m.mode === 'side-by-side' && m.panelHit && !m.panelInert,
  }
}
const allTrue = (cells) => cells.measured === true && Object.values(cells).every(Boolean)
async function asFrames() { await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))) }
async function asOpen(id) {
  await open(story(id), { waitFor: '[role="dialog"][data-state="open"]' })
  await asFrames()
}
// 像素(2026-11-29):「誰畫在上面」直接看畫面,不拿節點位置或 z 值代替(M37)—— 同一點在「照常」與「把某些節點藏起來」各取一次,
// 差 > 3(任一色版)= 那些節點畫在這一點上。藏的方式是 visibility:hidden(不動版面),量完還原。
async function asPixel(pt) { const png = PNG.sync.read(await page.screenshot({ clip: { x: Math.floor(pt.x), y: Math.floor(pt.y), width: 1, height: 1 } })); return [png.data[0], png.data[1], png.data[2]] }
async function paintedBy(selector, points) {
  const before = []; for (const p of points) before.push(p ? await asPixel(p) : null)
  await page.evaluate((s) => document.querySelectorAll(s).forEach((e) => e.style.setProperty('visibility', 'hidden', 'important')), selector)
  await asFrames()
  const after = []; for (const p of points) after.push(p ? await asPixel(p) : null)
  await page.evaluate((s) => document.querySelectorAll(s).forEach((e) => e.style.removeProperty('visibility')), selector)
  await asFrames()
  return points.map((p, i) => (p ? { shown: before[i], hidden: after[i], painted: before[i].some((v, k) => Math.abs(v - after[i][k]) > 3), darker: before[i].every((v, k) => v <= after[i][k]) } : null))
}
const COEXIST_MASKS = '[data-coexistence-mask]:not([data-agent-panel-scrim])'
/** 取樣點:對話框本體左側內距(DialogBody px-loose,只有底色)、App Bar 右下角內側(只有底色)。 */
const dialogSamplePt = (m) => (m.dialog ? { x: m.dialog.l + 8, y: (m.dialog.t + m.dialog.b) / 2 } : null)
const appBarSamplePt = (m) => (m.appBar ? { x: m.appBar.r - 8, y: m.appBar.b - 8 } : null)
/** 本體在遮罩之上、App Bar 被遮(兩格的判定;正式跑與對照組同一支)。 */
async function maskPaintCells(m) {
  const [dlg, bar] = await paintedBy(COEXIST_MASKS, [dialogSamplePt(m), appBarSamplePt(m)])
  return { dialogClear: !!dlg && !dlg.painted, barDimmed: !!bar && bar.painted && bar.darker, dlg, bar }
}
/**
 * AI agent 浮層與對話框本體重疊的整塊:把本體藏起來前後整塊截圖比,一個像素都沒變 = AI agent 浮層畫在本體上面。
 * 不取單點:兩者底色都是白,單點取在白對白上永遠「沒變」(2026-11-29 對照組抓到,定位框 z 50 也量成綠);整塊裡有本體的欄位框線與字,
 * 本體在上面時一定有像素變。沒有重疊(或重疊不到 8px)= 量不到,不當成通過。
 */
async function agentOverDialog(m) {
  const o = clip(m.panel, m.dialog)
  if (!o || o.r - o.l < 8 || o.b - o.t < 8) return { overlap: false, panel: m.panel, dialog: m.dialog }
  const region = { x: Math.ceil(o.l) + 1, y: Math.ceil(o.t) + 1, width: Math.floor(o.r - o.l) - 2, height: Math.floor(o.b - o.t) - 2 }
  // 游標閃爍不算「本體露出來」:兩張截圖之間游標可能換了明暗
  await page.addStyleTag({ content: '*{caret-color:transparent !important}' })
  const shot = async () => PNG.sync.read(await page.screenshot({ clip: region })).data
  const before = await shot()
  await page.evaluate(() => document.querySelectorAll('[role="dialog"][data-state="open"]').forEach((e) => e.style.setProperty('visibility', 'hidden', 'important')))
  await asFrames()
  const after = await shot()
  await page.evaluate(() => document.querySelectorAll('[role="dialog"][data-state="open"]').forEach((e) => e.style.removeProperty('visibility')))
  await asFrames()
  let changed = 0
  for (let i = 0; i < before.length; i += 4) if (Math.max(Math.abs(before[i] - after[i]), Math.abs(before[i + 1] - after[i + 1]), Math.abs(before[i + 2] - after[i + 2])) > 3) changed++
  return { overlap: true, region, changed, agentOnTop: changed === 0 }
}
await page.setViewportSize({ width: 1440, height: 900 })
if (!SELFTEST) {
  await asOpen(AS_SIDE)
  const s = await page.evaluate(AS_MEASURE)
  const c = sideBySideCells(s)
  ck('AS1 並排:定位框 = AppShell 根節點扣掉並排的 AI agent(左、上、下貼根節點,右緣 = agent 左緣)', c.measured && c.frameIsLeftBlock, JSON.stringify({ root: s.root, frame: s.frame, panel: s.panel }))
  ck('AS1 並排:對話框在左邊那一塊置中、不與 AI agent 相交', c.measured && c.dialogCenteredInLeftBlock && c.dialogClearOfAgent, JSON.stringify({ dialog: s.dialog, panel: s.panel }))
  ck('AS1 並排:遮罩 = 整個宿主(畫布,不在定位框裡),蓋住 AppShell 外的 App Bar、Menu、Main(那裡沒有洞)', c.measured && c.maskIsViewport && c.maskCoversHost, JSON.stringify({ mask: s.mask, canvas: s.canvas, inFrame: s.maskInFrame, appBar: s.appBar, holes: s.holes }))
  ck('AS1 並排:並排的 AI agent 是遮罩的洞(不被蓋)', c.measured && c.agentIsHole, JSON.stringify({ panel: s.panel, holes: s.holes }))
  ck('AS1 並排:AI agent 並排、中心點得到、輸入盒不 inert', c.measured && c.agentUsable, JSON.stringify({ mode: s.mode, hit: s.panelHit, inert: s.panelInert }))
  const sPaint = await maskPaintCells(s)
  ck('AS1 並排(像素):對話框本體上沒有遮罩(本體在遮罩之上)、App Bar 被遮罩蓋暗', sPaint.dialogClear && sPaint.barDimmed, JSON.stringify({ dialog: sPaint.dlg, appBar: sPaint.bar }))
  await page.focus('[role="complementary"] textarea'); await page.keyboard.type('幫我看 ENG-1042')
  const typed = await page.evaluate(() => document.querySelector('[role="complementary"] textarea')?.value)
  await page.keyboard.press('Escape'); await asFrames()
  const afterEsc = await page.evaluate(() => document.querySelectorAll('[role="dialog"][data-state="open"]').length)
  ck('AS1 並排:AI agent 裡能打字、按 Esc 不關對話框', typed === '幫我看 ENG-1042' && afterEsc === 1, JSON.stringify({ typed, afterEsc }))
  // AS2 關掉 agent → 定位框全寬、入口鈕在洞裡可點、點了 agent 回來對話框留著
  await page.click('[role="complementary"] button[aria-label="關閉面板"]')
  await page.waitForFunction(() => !!document.querySelector('button[aria-label="開啟智慧代理"]'), null, { timeout: 5000, polling: 'raf' }).catch(() => {})
  await page.waitForTimeout(400) // 面板收起過渡(--motion-duration-surface 250ms)與遮罩重算洞
  const closed = await page.evaluate(AS_MEASURE)
  ck('AS2 關掉 AI agent:定位框回到根節點全寬、對話框留著', closed.dialogs === 1 && !!closed.frame && near(closed.frame.l, closed.root.l) && near(closed.frame.r, closed.root.r), JSON.stringify({ dialogs: closed.dialogs, frame: closed.frame, root: closed.root }))
  const fabC = closed.fabRect ? { x: (closed.fabRect.l + closed.fabRect.r) / 2, y: (closed.fabRect.t + closed.fabRect.b) / 2 } : null
  const fabInHole = !!fabC && holesAt(closed, fabC).some((h) => h.l <= fabC.x && fabC.x <= h.r && h.t <= fabC.y && fabC.y <= h.b)
  ck('AS2 關掉 AI agent:入口鈕在遮罩的洞裡(洞包住鈕心、中心命中入口鈕、不 inert)', closed.fab && fabInHole && closed.fabHit && !closed.fabInert, JSON.stringify({ fab: closed.fabRect, holes: closed.holes, hit: closed.fabHit, inert: closed.fabInert }))
  await page.click('button[aria-label="開啟智慧代理"]')
  await page.waitForFunction(() => { const p = document.querySelector('[role="complementary"]'); return !!p && getComputedStyle(p).display !== 'none' && p.getBoundingClientRect().width > 0 }, null, { timeout: 5000, polling: 'raf' }).catch(() => {})
  await page.waitForTimeout(400) // 面板展開過渡
  const reopened = await page.evaluate(AS_MEASURE)
  ck('AS2 點入口鈕 → AI agent 回來並排、對話框留著、定位框又扣掉 agent', reopened.dialogs === 1 && reopened.mode === 'side-by-side' && !!reopened.panel && near(reopened.frame?.r, reopened.panel.l), JSON.stringify({ dialogs: reopened.dialogs, mode: reopened.mode, frame: reopened.frame, panel: reopened.panel }))
  // 點 AppShell 外的 App Bar(被遮罩蓋住的宿主)→ 外部點擊 → 對話框關
  const barPt = reopened.appBar ? { x: (reopened.appBar.l + reopened.appBar.r) / 2, y: (reopened.appBar.t + reopened.appBar.b) / 2 } : null
  if (barPt) await page.mouse.click(barPt.x, barPt.y)
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  ck('AS2 點 AppShell 外的 App Bar(被遮罩蓋住)→ 對話框關(並存對宿主其餘部分仍是 modal)', !!barPt && await page.evaluate(() => document.querySelectorAll('[role="dialog"]').length) === 0, JSON.stringify({ barPt }))

  // AS3 浮層 + 水平捲動
  await asOpen(AS_OVERLAY)
  const o = await page.evaluate(AS_MEASURE)
  ck('AS3 浮層:AI agent 是浮層、殼真的有水平捲動(Right 開著放不下)', o.mode === 'overlay' && o.overflow > 0, JSON.stringify({ mode: o.mode, overflow: o.overflow }))
  // Right 這時整個在 AI agent 浮層底下(浮層是常駐節點 = 遮罩的洞),「遮罩蓋 Right」等浮層收起後再量(下方點留白之後)
  ck('AS3 浮層:定位框 = 根節點全寬;遮罩 = 整個宿主(畫布),蓋 App Bar 與 Menu 細列;AI agent 浮層是洞', !!o.frame && near(o.frame.l, o.root.l) && near(o.frame.r, o.root.r) && maskIsViewport(o) && maskCovers(o, o.appBar) && maskCovers(o, clip(o.menu, o.root)) && !!o.panel && holesAt(o, { x: (o.panel.l + o.panel.r) / 2, y: (o.panel.t + o.panel.b) / 2 }).some((h) => near(h.l, o.panel.l, 2) && near(h.r, o.panel.r, 2)), JSON.stringify({ frame: o.frame, mask: o.mask, canvas: o.canvas, appBar: o.appBar, menu: o.menu, panel: o.panel, holes: o.holes, stage: o.stage, stageHoles: o.stageHoles }))
  ck('AS3 層級:並存遮罩 / AI agent 遮罩 30 < 並存 modal(定位框)40 < AI agent 浮層 45(dialog.spec.md 層級表,與傳送到 body 時相同)', o.maskLevel === 30 && o.levels.scrim === 30 && o.levels.dialog === 40 && o.levels.panel === 45, JSON.stringify({ mask: o.maskLevel, ...o.levels }))
  const oPaint = await maskPaintCells(o)
  ck('AS3 浮層(像素):對話框本體上沒有遮罩(本體在遮罩之上)、App Bar 被遮罩蓋暗', oPaint.dialogClear && oPaint.barDimmed, JSON.stringify({ dialog: oPaint.dlg, appBar: oPaint.bar }))
  await page.evaluate(() => { const s = document.querySelector('[data-app-shell-scroll]'); if (s) s.scrollLeft = s.scrollWidth })
  await asFrames()
  const scrolled = await page.evaluate(AS_MEASURE)
  ck('AS3 殼水平捲到底:定位框與對話框位置不動(釘在看得到的範圍)', scrolled.scrollLeft > 0 && near(scrolled.frame?.l, o.frame?.l) && near(scrolled.frame?.r, o.frame?.r) && near(scrolled.dialog?.l, o.dialog?.l), JSON.stringify({ scrollLeft: scrolled.scrollLeft, before: { frame: o.frame, dialog: o.dialog }, after: { frame: scrolled.frame, dialog: scrolled.dialog } }))
  const strip = o.panel ? { x: o.root.l + 20, y: (o.root.t + o.root.b) / 2 } : null
  if (strip) await page.mouse.click(strip.x, strip.y)
  await page.waitForTimeout(400) // 面板收起過渡
  const afterStrip = await page.evaluate(AS_MEASURE)
  ck('AS3 點浮層左邊留白 → 只關 AI agent、對話框留著(agent-panel.spec.md 2026-09-17 a 案)', !!strip && !afterStrip.panel && afterStrip.dialogs === 1, JSON.stringify({ panel: afterStrip.panel, dialogs: afterStrip.dialogs }))
  // AI agent 收起後 Right 露出來:遮罩蓋 Right 看得到的上半部(下半部右下角是入口鈕的洞)
  const asideTop = (() => { const a = clip(afterStrip.aside, afterStrip.root); return a ? { ...a, b: a.t + (a.b - a.t) / 2 } : null })()
  ck('AS3 AI agent 收起後:遮罩蓋住 Right 看得到的部分(上半部,沒有洞)', maskCovers(afterStrip, asideTop), JSON.stringify({ aside: afterStrip.aside, asideTop, holes: afterStrip.holes }))
  // 點宿主(Main 左上角、對話框外)→ 外部點擊 → 對話框關
  if (afterStrip.main) await page.mouse.click(afterStrip.main.l + 24, afterStrip.main.t + 24)
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  ck('AS3 點宿主 Main → 對話框關', !!afterStrip.main && await page.evaluate(() => document.querySelectorAll('[role="dialog"]').length) === 0)

  // AS4 左側平台 App Bar + AI agent 並排(BL-080):AppShell portalContainer = App Bar 右邊那一塊(帶 transform),宿主 = 畫布(coexistence.maskContainer)
  await asOpen(AS_START)
  const a = await page.evaluate(AS_MEASURE)
  const ac = sideBySideCells(a)
  ck('AS4 左側 App Bar 並排:定位框 = 根節點扣掉並排的 AI agent;對話框在左邊那一塊置中、不與 agent 相交', ac.measured && ac.frameIsLeftBlock && ac.dialogCenteredInLeftBlock && ac.dialogClearOfAgent, JSON.stringify({ root: a.root, frame: a.frame, dialog: a.dialog, panel: a.panel }))
  ck('AS4 左側 App Bar 並排:遮罩 = 整個宿主(畫布,不是 Menu 浮層那一塊),蓋住 App Bar、Menu、Main(沒有洞);並排 AI agent 是洞、可用', ac.measured && ac.maskIsViewport && ac.maskCoversHost && ac.agentIsHole && ac.agentUsable, JSON.stringify({ mask: a.mask, canvas: a.canvas, appBar: a.appBar, stage: a.stage, stageHole: a.stageHole, holes: a.holes, mode: a.mode }))
  const aPaint = await maskPaintCells(a)
  ck('AS4 左側 App Bar 並排(像素):對話框本體上沒有遮罩(本體在遮罩之上)', aPaint.dialogClear, JSON.stringify(aPaint.dlg))
  ck('AS4 左側 App Bar 並排(像素):App Bar 被遮罩蓋暗', aPaint.barDimmed, JSON.stringify(aPaint.bar))
  const aBar = appBarSamplePt(a)
  if (aBar) await page.mouse.click(aBar.x, aBar.y)
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  ck('AS4 點左側 App Bar(被遮罩蓋住)→ 對話框關', !!aBar && await page.evaluate(() => document.querySelectorAll('[role="dialog"]').length) === 0, JSON.stringify({ aBar }))

  // AS5 左側平台 App Bar + AI agent 浮層(畫布 900):AI agent 浮層要蓋在本體上(層級表第 5 列 > 第 4 列),即使兩者都困在 Menu 浮層那一塊的疊放脈絡裡
  await asOpen(AS_START_OVERLAY)
  const v = await page.evaluate(AS_MEASURE)
  ck('AS5 左側 App Bar 浮層:AI agent 是浮層;定位框 = 根節點全寬;遮罩 = 整個畫布,蓋 App Bar 與 Menu 細列;AI agent 浮層是洞', v.mode === 'overlay' && !!v.frame && near(v.frame.l, v.root.l) && near(v.frame.r, v.root.r) && maskIsViewport(v) && maskCovers(v, v.appBar) && maskCovers(v, clip(v.menu, v.root)) && !!v.panel && holesAt(v, { x: (v.panel.l + v.panel.r) / 2, y: (v.panel.t + v.panel.b) / 2 }).some((h) => near(h.l, v.panel.l, 2) && near(h.r, v.panel.r, 2)), JSON.stringify({ mode: v.mode, frame: v.frame, root: v.root, mask: v.mask, canvas: v.canvas, appBar: v.appBar, panel: v.panel, stage: v.stage, stageHoles: v.stageHoles }))
  const vPaint = await maskPaintCells(v)
  ck('AS5 左側 App Bar 浮層(像素):對話框本體上沒有遮罩、App Bar 被遮罩蓋暗', vPaint.dialogClear && vPaint.barDimmed, JSON.stringify({ dialog: vPaint.dlg, appBar: vPaint.bar }))
  const vAbove = await agentOverDialog(v)
  ck('AS5 左側 App Bar 浮層(像素):AI agent 浮層蓋在對話框本體上(兩者重疊的整塊,把本體藏起來前後 0 個像素變)', vAbove.overlap && vAbove.agentOnTop, JSON.stringify(vAbove))
  const vStrip = { x: v.root.l + 20, y: (v.root.t + v.root.b) / 2 }
  await page.mouse.click(vStrip.x, vStrip.y)
  await page.waitForTimeout(400) // 面板收起過渡
  const vAfter = await page.evaluate(AS_MEASURE)
  ck('AS5 點浮層左邊留白 → 只關 AI agent、對話框留著', !vAfter.panel && vAfter.dialogs === 1, JSON.stringify({ panel: vAfter.panel, dialogs: vAfter.dialogs }))
  const vBar = appBarSamplePt(vAfter)
  if (vBar) await page.mouse.click(vBar.x, vBar.y)
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  ck('AS5 再點左側 App Bar → 對話框關', !!vBar && await page.evaluate(() => document.querySelectorAll('[role="dialog"]').length) === 0)

  // AS6 左側平台 App Bar + 只有 AI agent 浮層(BL-100,2026-12-01;agent-panel.spec.md「遮罩」範圍那條):AI agent 浮層的遮罩讀同一個
  // AppShell coexistence.maskContainer → 蓋到 AppShell 外的 App Bar,點它收起面板(修前只蓋 AppShell 根節點:App Bar 被設 inert 卻沒被蓋,點了沒反應)
  const g = await asAgentOnly()
  ck('AS6 左側 App Bar + 只有 AI agent 浮層:App Bar 被 AI agent 的遮罩蓋住(App Bar 取樣點命中遮罩)', g.dialogs === 0 && g.mode === 'overlay' && g.barHitScrim, JSON.stringify(g))
  if (g.barPt) await page.mouse.click(g.barPt.x, g.barPt.y)
  await page.waitForFunction(() => !document.querySelector('[role="complementary"][data-agent-panel-mode="overlay"]'), null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  ck('AS6 點 App Bar 上的遮罩 → 收起 AI agent 浮層', !!g.barPt && await page.evaluate(() => !document.querySelector('[role="complementary"][data-agent-panel-mode="overlay"]')))

  // AS7 跳到主要內容是整頁 Tab 第一站(BL-140,2026-12-01;app-shell.spec.md Skip-to-main 列「Tab 第一站」):平台 App Bar 在 AppShell 外
  // (左側 / 上方)時,產品傳 AppShell skipToMain={false}、把根出口的 <SkipToMain /> 放在 App Bar 之前。量:關掉並存對話框後從畫布開頭真按 Tab,
  // 第一站 = 跳到主要內容的連結(href="#app-shell-main"),而且整頁只有一個;0.1.0-beta.157(skip link 只能畫在 AppShell 根節點)第一站是 App Bar。
  for (const [name, id] of [['左側 App Bar', AS_START], ['上方 App Bar', AS_SIDE]]) {
    const t = await asFirstTab(id)
    ck(`AS7 ${name}:從畫布開頭按 Tab,第一站是「跳到主要內容」(而且整頁只有一個)`, t.dialogs === 0 && t.first === '#app-shell-main' && t.skipLinks === 1, JSON.stringify(t))
  }
}
/** AS6:左側 App Bar 畫布、先關掉並存對話框(焦點進對話框按 Esc),只剩 AI agent 浮層;量 App Bar 取樣點命中的是不是 AI agent 的遮罩 */
async function asAgentOnly(sabotage) {
  await asOpen(AS_START_OVERLAY)
  await page.evaluate(() => document.querySelector('[role="dialog"][data-state="open"]')?.focus())
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  if (sabotage) await page.evaluate(sabotage)
  await asFrames()
  return page.evaluate(() => {
    const bar = document.querySelector('[data-demo-app-bar]')?.getBoundingClientRect()
    const barPt = bar ? { x: bar.right - 8, y: bar.bottom - 8 } : null
    const hit = barPt ? document.elementFromPoint(barPt.x, barPt.y) : null
    return {
      dialogs: document.querySelectorAll('[role="dialog"]').length,
      mode: document.querySelector('[role="complementary"]')?.getAttribute('data-agent-panel-mode') ?? null,
      barPt, barHitScrim: !!hit?.closest('[data-agent-panel-scrim]'), hit: hit ? hit.tagName.toLowerCase() : null,
    }
  })
}
/** AS7:關掉並存對話框(焦點進對話框按 Esc)→ 焦點放到畫布開頭 → 真按 Tab → 第一站是誰、頁上有幾個跳到主要內容 */
async function asFirstTab(id, sabotage) {
  await asOpen(id)
  await page.evaluate(() => document.querySelector('[role="dialog"][data-state="open"]')?.focus())
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  if (sabotage) await page.evaluate(sabotage)
  await asFrames()
  await page.evaluate(() => { const c = document.querySelector('[data-simulated-canvas]'); c.setAttribute('tabindex', '-1'); c.focus() })
  await page.keyboard.press('Tab')
  await asFrames()
  return page.evaluate(() => {
    const a = document.activeElement
    return {
      dialogs: document.querySelectorAll('[role="dialog"]').length,
      first: a?.getAttribute('href') ?? `${a?.tagName.toLowerCase()}「${(a?.getAttribute('aria-label') ?? a?.textContent ?? '').trim().slice(0, 16)}」`,
      skipLinks: document.querySelectorAll('a[href="#app-shell-main"]').length,
    }
  })
}
// AS 對照組:弄壞會紅(正式跑與 --selftest 都跑)
{
  const sabotaged = async (id, fn) => { await asOpen(id); await page.evaluate(fn); await asFrames(); return page.evaluate(AS_MEASURE) }
  const noInset = sideBySideCells(await sabotaged(AS_SIDE, () => { document.querySelector('[data-app-shell-coexistence]').style.right = '0px' }))
  ck('對照組 AS1:定位框不扣 AI agent(右緣 0)→ 置中於左邊那一塊必紅', noInset.measured && !noInset.frameIsLeftBlock && !noInset.dialogCenteredInLeftBlock, JSON.stringify(noInset))
  const noTransform = sideBySideCells(await sabotaged(AS_SIDE, () => { document.querySelector('[data-app-shell-coexistence]').style.transform = 'none' }))
  ck('對照組 AS1:定位框拿掉 transform(fixed 改以畫布為準)→ 置中必紅', noTransform.measured && !noTransform.dialogCenteredInLeftBlock, JSON.stringify(noTransform))
  // 只剩定位框裡那段(= 沒傳 maskContainer 的寫法:遮罩只蓋定位框;2026-11-29 前這格是把唯一那張搬回定位框,遮罩分兩段後改成拿掉宿主那段)→ App Bar 沒被蓋
  const maskInFrame = sideBySideCells(await sabotaged(AS_SIDE, () => { document.querySelector('[data-coexistence-mask-host]')?.remove() }))
  ck('對照組 AS1:只剩定位框裡那段(沒傳 maskContainer)→ 遮罩蓋整個宿主 / App Bar 必紅', maskInFrame.measured && !maskInFrame.maskIsViewport && !maskInFrame.maskCoversHost, JSON.stringify(maskInFrame))
  // AS4 對照組(BL-080):(甲)宿主那段搬進 Menu 浮層那一塊 = 沒有 AppShell coexistence.maskContainer(宿主 = portalContainer,0.1.0-beta.154 起的預設)
  //   → App Bar 沒被蓋(幾何與像素都紅);(乙)定位框裡那段搬到畫布、拿掉宿主那段 = 0.1.0-beta.154 把一張遮罩傳到含 App Bar 的根(下游 workspace 試過的寫法)
  //   → 遮罩疊在本體上(像素紅)
  const noHostParam = await sabotaged(AS_START, () => { document.querySelector('[data-demo-shell-block]').appendChild(document.querySelector('[data-coexistence-mask-host]')) })
  const noHostCells = sideBySideCells(noHostParam); const noHostPaint = await maskPaintCells(noHostParam)
  ck('對照組 AS4 甲:宿主那段只在 Menu 浮層那一塊(沒傳 coexistence.maskContainer)→ 遮罩蓋到 App Bar 必紅(幾何 + 像素)', noHostCells.measured && !noHostCells.maskIsViewport && !maskCovers(noHostParam, noHostParam.appBar) && !noHostPaint.barDimmed, JSON.stringify({ mask: noHostParam.mask, appBar: noHostParam.appBar, bar: noHostPaint.bar }))
  const oneSheet = await sabotaged(AS_START, () => {
    const host = document.querySelector('[data-coexistence-mask-host]'); const stage = document.querySelector('[data-app-shell-coexistence] [data-coexistence-mask]')
    document.querySelector('[data-simulated-canvas]').appendChild(stage); host?.remove()
  })
  const oneSheetPaint = await maskPaintCells(oneSheet)
  ck('對照組 AS4 乙:一張遮罩傳到含 App Bar 的畫布(0.1.0-beta.154 寫法)→ 本體在遮罩之上(像素)必紅', !oneSheetPaint.dialogClear && oneSheetPaint.barDimmed, JSON.stringify({ dialog: oneSheetPaint.dlg, appBar: oneSheetPaint.bar }))
  // AS5 對照組:定位框 z-index 50(本體蓋過 AI agent 浮層)→ 重疊處本體露出來必紅
  const vZ50 = await sabotaged(AS_START_OVERLAY, () => { document.querySelector('[data-app-shell-coexistence]').style.zIndex = '50' })
  const vZ50Above = await agentOverDialog(vZ50)
  ck('對照組 AS5:定位框 z-index 50 → AI agent 浮層蓋在本體上(重疊整塊有像素變)必紅', vZ50Above.overlap && !vZ50Above.agentOnTop, JSON.stringify(vZ50Above))
  // AS6 對照組(BL-100):拿掉 AI agent 遮罩的宿主那段(= 沒接 AppShell coexistence.maskContainer,0.1.0-beta.157 的寫法)→ App Bar 沒被蓋必紅
  const noAgentHost = await asAgentOnly(() => document.querySelectorAll('[data-agent-panel-scrim][data-coexistence-mask-host]').forEach((e) => e.remove()))
  ck('對照組 AS6:AI agent 遮罩只蓋 AppShell 根節點(沒有宿主那段)→ App Bar 被蓋必紅', noAgentHost.dialogs === 0 && noAgentHost.mode === 'overlay' && !noAgentHost.barHitScrim, JSON.stringify(noAgentHost))
  // AS7 對照組(BL-140):拿掉畫布開頭那一個跳到主要內容(= 只靠 AppShell 根節點裡的那一個,0.1.0-beta.157 的唯一寫法)→ 第一站變 App Bar 必紅
  const noLead = await asFirstTab(AS_START, () => document.querySelector('[data-simulated-canvas] > nav')?.remove())
  ck('對照組 AS7:畫布開頭沒有跳到主要內容 → 第一站不是它必紅', noLead.first !== '#app-shell-main', JSON.stringify(noLead))
  const inertAgent = sideBySideCells(await sabotaged(AS_SIDE, () => { document.querySelector('[data-app-shell-agent-host]')?.querySelector('[role="complementary"]')?.setAttribute('inert', '') }))
  ck('對照組 AS1:AI agent 被設成 inert(常駐節點沒保留)→ agent 可用必紅', inertAgent.measured && !inertAgent.agentUsable, JSON.stringify(inertAgent))
  const inScroller = await sabotaged(AS_OVERLAY, () => {
    const s = document.querySelector('[data-app-shell-scroll]'); const f = document.querySelector('[data-app-shell-coexistence]')
    s.style.position = 'relative'; s.appendChild(f)
  })
  await page.evaluate(() => { const s = document.querySelector('[data-app-shell-scroll]'); s.scrollLeft = s.scrollWidth }); await asFrames()
  const inScrollerAfter = await page.evaluate(AS_MEASURE)
  ck('對照組 AS3:定位框住進捲動容器 → 捲到底時定位框跟著跑必紅', inScrollerAfter.scrollLeft > 0 && !near(inScrollerAfter.frame?.l, inScroller.frame?.l), JSON.stringify({ before: inScroller.frame, after: inScrollerAfter.frame, scrollLeft: inScrollerAfter.scrollLeft }))
  const z50 = await sabotaged(AS_OVERLAY, () => { document.querySelector('[data-app-shell-coexistence]').style.zIndex = '50' })
  ck('對照組 AS3:定位框 z-index 50(蓋過 AI agent 浮層)→ 層級必紅', !(z50.levels.scrim === 30 && z50.levels.dialog === 40 && z50.levels.panel === 45), JSON.stringify(z50.levels))
}
await page.setViewportSize({ width: 1280, height: 800 })

// ── (M) 進場第一幀:載入即凍住進場動畫,WAAPI seek 到 t=0 量中心偏移 ──
// addInitScript 只對之後的導覽生效,所以放在其他斷言之後;只在 story 模式凍(docs 頁要量真實可見數)。
await page.addInitScript(() => {
  if (!location.search.includes('viewMode=story')) return
  const st = document.createElement('style'); st.textContent = '[role="dialog"]{animation-play-state:paused !important}'
  document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st))
})
// 對照組注入:逐字 = tw-animate-css 對 slide-in-from-left-1/2 / slide-in-from-top-[48%] 產生的宣告
const SLIDE_CSS = '.slide-in-from-left-1\\/2{--tw-enter-translate-x:calc(1/2 * -100%)}.slide-in-from-top-\\[48\\%\\]{--tw-enter-translate-y:calc(48% * -1)}'
const FIRST_FRAME = `(async () => {
  const dlg = document.querySelector('[role="dialog"][data-state="open"]')
  if (!dlg) return { missing: true }
  const anims = dlg.getAnimations()
  const measure = () => {
    const r = dlg.getBoundingClientRect()
    const cs = getComputedStyle(dlg)
    return { dx: +((r.left + r.width / 2) - innerWidth / 2).toFixed(2), dy: +((r.top + r.height / 2) - innerHeight / 2).toFixed(2), opacity: +cs.opacity, transform: cs.transform }
  }
  const at = async (t) => { for (const a of anims) { a.currentTime = t }; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return measure() }
  const dur = anims[0] ? anims[0].effect.getTiming().duration : 0
  return { anims: anims.length, dur, first: await at(0), last: await at(dur) }
})()`
async function firstFrame(inject) {
  // 等被量的對話框本身 + 版面靜止(原本等到之後固定睡 300ms)。對話框的進場動畫被上面的 init script 暫停在 t=0,
  // 暫停中的動畫(playState = paused)不算「還在動」,所以靜止判定不會等它;遮罩等其他有限動畫則會等到跑完。
  await open(story('design-system-components-dialog-展示--open-snapshot'), { waitFor: '[role="dialog"][data-state="open"]' })
  if (inject) {
    await page.addStyleTag({ content: SLIDE_CSS })
    await page.evaluate(() => document.querySelector('[role="dialog"][data-state="open"]').classList.add('slide-in-from-left-1/2', 'slide-in-from-top-[48%]'))
  }
  return page.evaluate(FIRST_FRAME)
}
const centered = (m) => Math.abs(m.dx) <= 1 && Math.abs(m.dy) <= 1
if (!SELFTEST) {
  const m = await firstFrame(false)
  ck('M 進場動畫有抓到(paused 的 CSS animation 出現在 getAnimations)', !m.missing && m.anims >= 1 && m.dur > 0, `anims=${m.anims} dur=${m.dur}`)
  ck('M t=0 真的是動畫第一幀(scale<1 或 opacity<1),不是量到定格', !m.missing && (m.first.opacity < 1 || /matrix/.test(m.first.transform)), JSON.stringify(m.first))
  ck('M t=0 對話框中心 = 視窗中心(≤1px;修前 -240 / -90.72)', !m.missing && centered(m.first), `dx=${m.first?.dx} dy=${m.first?.dy}`)
  ck('M t=end 對話框中心 = 視窗中心', !m.missing && centered(m.last), `dx=${m.last?.dx} dy=${m.last?.dy}`)
}
// 對照組:加回 slide class 必須量到偏移(儀器會紅才算儀器;正式跑與 --selftest 都跑)
{
  const c = await firstFrame(true)
  ck('對照組 M:把 slide-in-from-left-1/2 + slide-in-from-top-[48%] 加回去,t=0 必須偏離中心', !c.missing && !centered(c.first), `dx=${c.first?.dx} dy=${c.first?.dy}`)
  ck('對照組 M:偏移方向 = 左上(dx<0 且 dy<0,即「從左上角飛入」)', !c.missing && c.first.dx < -1 && c.first.dy < -1)
}

await browser.close(); await sv.stop(); await fx?.stop()
console.log(out.join('\n'))
console.log(fail ? `\n✗ ${fail} 項未通過` : `\n✓ ${SELFTEST ? '對照組全紅(儀器有效)' : '並存 / 進場第一幀 / docs 隔離 全通過'}`)
process.exit(fail ? 1 : 0)
