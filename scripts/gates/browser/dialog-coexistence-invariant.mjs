#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/story-rules.md#預設開啟的模態浮層 story 「會在窄畫布變成浮層的 `AgentPanelDock` 也適用。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#預設開啟的模態浮層 story 「必須在文件頁預先開啟的既有範例，用 `parameters.docs.story = openOverlayDocsStory(高度)` 隔離。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#預設開啟的模態浮層 story 「置中版面改用 `parameters: openOverlayParameters(高度)`。」
/**
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存 「有自己 URL 的內容開著時,指定的常駐區域(代理面板、評論側欄)要**仍然可用**;它對宿主其餘部分仍然是 modal。」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存 「**遮罩不得用 clip-path 挖洞**(2026-12-09,BL-215)」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#動畫 「**Canonical = 從中心淡入 + 輕微縮放,不位移**」
 * @implements packages/design-system/ds-canonical/rules/story-rules.md#預設開啟的模態浮層 「已從文件頁排除的測試範例免設。」
 * @implements packages/design-system/ds-canonical/rules/story-rules.md#預設開啟的模態浮層 「讀者操作後才開啟模態浮層。」
 * @implements packages/design-system/ds-canonical/rules/story-rules.md#預設開啟的模態浮層 「檢查初始開啟與隔離設定，並實測文件頁的遮罩、焦點和可操作範圍。」
 * @implements packages/design-system/src/components/AppShell/app-shell.spec.md#Dialog / Sheet / Popover 互動(per user Q7 — 不是 AppShell scope) 「**置中範圍 = 並存定位框**」
 * @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#1. AgentPanel(容器) 「平台 App Bar 在 AppShell 外(左側)時一起蓋住、點它同樣關閉面板」
 * @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#1. AgentPanel(容器) 「滑鼠與觸控點 App Bar 上的遮罩都只關面板」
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
 * `inertOutside`(lib/overlay-coexistence.ts)在支援 inert 的瀏覽器用原生 inert、不支援才退回 aria-hidden 屬性(同一套上鎖),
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
 * ── L 線只有一個像素(2026-12-27,BL-359;user 問過設定對話框的標頭底線是不是特別粗)──
 * 根因:置中用 `translate: -50%`,高是奇數、或瀏覽器縮放 90 / 110 / 125% 時整個對話框落在半個裝置像素,線被攤成兩個淡的像素。
 *   真的縮放(`--force-device-scale-factor`,不是 Playwright 的模擬)90–175% × 對話框高 500 / 501px:對話框標頭、欄內標頭、頁尾的線都剛好一個裝置像素、同一個色。
 *   對照組:把置中改回 `translate: -50%` 必紅。
 *   元件自己畫的 1px 線同一條(分隔線、操作選單、指令清單、按鈕群組、側欄分組之間、步驟的連接線):每種多條落在不同的小數位置,90–175% 每一條都剛好一個裝置像素;
 *   對照組:每一種改回 1px 的底色塊,各自必紅。
 *
 * ── D docs 隔離(2026-09-09,user:「你有發現嗎」docs 頁 N 個 dialog 疊在一起)──
 *   (D-static) 全部 *.stories.tsx:模態浮層(Dialog/Sheet/FileViewer/CommandDialog/AlertDialog)預設開著的 story,
 *       非 test-only 就必須帶 `openOverlayDocsStory(` 或 `inline: false`(story-rules.md「預設開啟的模態浮層 story」)。
 *   (D-browser) Dialog docs 頁頂層文件 `[role=dialog]` 可見數 = 0,且至少有一個 story iframe(隔離真的生效);
 *       canvas 的 OpenSnapshot 仍開著(隔離沒把快照弄關)。修前實測:4 個可見 dialog、7 個 fixed 開啟節點、0 iframe。
 *   (D-static 追加,2026-10-15 r1b 複驗 F3)story 的 body 常只有一個 module 層元件(`<FourRegionShell />`,story-rules「元件一律定義在
 *       module 層」)—— 開不開由那個元件決定,所以追進同檔的 module 層元件再判;AppShell 裡 `AgentPanelDock defaultOpen` 也算「預設開啟、
 *       可能是模態浮層」:AI agent 放不下就是浮層(遮罩 + 宿主 inert + 焦點進面板),docs 畫布約 1000px 寬,四區版面一定放不下。
 *   (D-static 追加,2026-12-10)把 prop 傳下去(`<Dialog defaultOpen={x}>`,x 是元件自己收的 prop)不算開著,開不開看呼叫那個元件的地方有沒有傳 x
 *       (簡寫或 {true};多層照樣追)。修前的 `\bdefaultOpen(?![=\w])` 配到大括號裡的 `{defaultOpen}`,CI run 48395683119 誤紅沒傳 defaultOpen 的
 *       RowRemovalFocus;prop 換名字(`defaultOpen={initiallyOpen}`)修前反而漏抓(Dialog 的 ListBodyOpen / LongContentOpen,皆 test-only)。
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
 *   2026-12-03(BL-215,下游 owner Chrome 156)加 AS8;2026-12-09 改判準「遮罩不得用 clip-path 挖洞」(owner 讀回 DS 探針:每一種 clip-path 挖洞都暗、
 *  mask-image 漸層挖洞亮):每一個遮罩元素(舞台那段、宿主那段的每一條、AI agent 遮罩,與它們底下的元素)computed clip-path = none,
 *  有洞(命中層 `svg[data-coexistence-mask-hit]` 在)的那幾塊一定有 mask-image(判定 scripts/lib/clip-path-shape.mjs `maskPaintViolations`,
 *  與 scripts/tests/test-overlay-mask-geometry.mjs 同一支)。對照組:注入 0.1.0-beta.159 的讓出寫法(clip-path)必紅;拿掉有洞那塊的 mask-image 必紅。
 *  headless Chromium 把 clip-path 也畫對(重現不了),所以這裡量的是「產生器不再用 clip-path、洞有畫出來」;畫得對不對的驗收是 owner 實機讀回。
 *  洞的位置(AS1 / AS2 的「洞在哪」)從命中層的 path 讀(與畫法同一個 maskShape 算的)。
 *   2026-12-03(BL-218,user 採納建議案)AS3 / AS5 加「AI agent 的遮罩蓋住並存對話框」(像素:取樣點在遮罩藏起來前後的亮度比 < 1;藏之前關掉過渡)、
 *  AS1「並排時對話框上沒有任何遮罩」、層級 30 < 40 < 42 < 45;AS9 並存對話框 + AI agent 浮層開著,滑鼠點 / 觸控 tap 被代理遮罩蓋住的 App Bar
 *  → 只收 AI agent、對話框留著。對照組:代理遮罩改回 z-30 → 蓋住對話框紅;宿主那段 inert / 換成未登記複本 → AS9 紅。
 *
 * 用法:node scripts/gates/browser/dialog-coexistence-invariant.mjs [--static <storybook-static dir>] [--selftest | --with-selftest]
 *   --selftest 只跑對照組(靜態 fixture 必紅 + 瀏覽器注入 slide 必紅),不跑正式斷言。
 *   --with-selftest 一次跑完兩者(CI 用這個):瀏覽器的對照組兩種跑法本來就都會做,分兩次跑只是把同樣的畫面再開一遍。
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
import { launchBrowser, closeBrowserBetweenRounds, openStory, StoryRenderInstrumentError, requireStorybookBuild, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { startDialogCoexistenceFixture, FixtureInstrumentError, COEXIST_FIXTURE_SOURCE } from '../../lib/dialog-coexistence-fixture.mjs'
import { PNG } from 'pngjs'
import { maskClipGeometry, maskPaintViolations } from '../../lib/clip-path-shape.mjs'
import { maskComments } from '../../lib/source-comments.mjs'
import { bundleDsHarness, compileDsCss, mountHarness } from '../../lib/ds-source-harness.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const argValue = (flag) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined }
const STATIC = argValue('--static') ?? join(process.cwd(), 'storybook-static')
const BOTH = process.argv.includes('--with-selftest')
const SELFTEST = BOTH || process.argv.includes('--selftest')
const CHECK = BOTH || !SELFTEST

let fail = 0
const ck = (t, p, d = '') => { console.log(`${p ? '✓' : '✗'} ${t}${d ? ' | ' + d : ''}`); if (!p) fail++ } // 量到一題印一題:被時限切掉時看得到停在哪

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
export function centerSlideConflict(src, path) {
  if (!CENTER_SLIDE.test(src)) return false // 連註解裡都沒有,不必判讀註解
  const code = maskComments(src, { path })
  return CENTER_TRANSLATE.test(code) && CENTER_SLIDE.test(code)
}
function staticMotionScan() {
  const roots = ['packages/design-system/src', 'apps', 'src'].map((r) => join(REPO, r)).filter(existsSync)
  const files = roots.flatMap((r) => walk(r, (n) => /\.(tsx?|css)$/.test(n)))
  const bad = files.filter((f) => centerSlideConflict(readFileSync(f, 'utf8'), f)).map((f) => relative(REPO, f))
  ck(`S 靜態:置中 translate 與置中 slide class 不得同檔同用(掃 ${files.length} 檔)`, bad.length === 0, bad.join(', '))
}

// (D-static) 模態浮層預設開啟的 story 必帶 docs 隔離參數。
// AgentPanelHeader 的 `defaultHistoryOpen`(歷史浮層快照)也算:非模態、但 portal 到 body,2026-09-10 實測 docs 殭屍會把它帶到別的 story 左上角
const MODAL_TAG = /<(Dialog|Sheet|FileViewer|CommandDialog|AlertDialog|AgentPanelHeader)\b/
// 「寫死開著」= 布林簡寫(屬性名前面是空白、後面是空白 / `/` / `>`)或 `={true}`。2026-12-10 修(CI run 48395683119 的 a 格誤紅 RowRemovalFocus):
// 舊式 `\bdefaultOpen(?![=\w])` 會配到 `<Dialog defaultOpen={defaultOpen}>` 大括號裡的 `{defaultOpen}`,把「把 prop 傳下去」讀成「預設開著」
const openAttr = (attr) => `(?<=\\s)${attr}(?=[\\s/>])|\\b${attr}=\\{true\\}`
const MODAL_NAMES = 'Dialog|Sheet|FileViewer|CommandDialog|AlertDialog'
const MODAL_OPEN_PROP = new RegExp(`<(?:${MODAL_NAMES})\\b[^>]*?(?:${openAttr('defaultOpen')}|\\bopen=\\{true\\})|<AgentPanelHeader\\b[^>]*?(?:${openAttr('defaultHistoryOpen')})`, 's')
// 傳下去的寫法:`<Dialog defaultOpen={x}>`(x = 這個元件自己收的 prop)—— 開不開看呼叫這個元件的那一處有沒有傳 x(簡寫或 {true});
// 沒傳 = 關著。AppShell 裡的 AgentPanelDock 同一個寫法,另一張表(AGENT_OPEN_IN_SHELL 只在有 AppShell 時算)
const FORWARD_MODAL = new RegExp(`<(?:${MODAL_NAMES})\\b[^>]*?\\bdefaultOpen=\\{\\s*(\\w+)\\s*\\}|<AgentPanelHeader\\b[^>]*?\\bdefaultHistoryOpen=\\{\\s*(\\w+)\\s*\\}`, 'gs')
const FORWARD_AGENT = /<AgentPanelDock\b[^>]*?\bdefaultOpen=\{\s*(\w+)\s*\}/gs
// 開關狀態由外面給的模態:`<Dialog open={x}>`(x = 這個元件自己收的 prop);開不開看給它的那個 useState
const FORWARD_OPEN = new RegExp(`<(?:${MODAL_NAMES})\\b[^>]*?\\bopen=\\{\\s*(\\w+)\\s*\\}`, 'gs')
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
const AGENT_OPEN_IN_SHELL = (text, fwdAgent = new Map()) => /<AppShell\b/.test(text)
  && (new RegExp(`<AgentPanelDock\\b[^>]*?(?:${openAttr('defaultOpen')})`, 's').test(text) || passesOpen(text, fwdAgent))
const LITERAL = new Set(['true', 'false'])
/**
 * 同檔 module 層元件裡「把開不開傳下去」的:元件名 → 它收的那幾個 prop 名。遞迴:把自己的 prop 傳給另一個會傳下去的元件也算
 * (`<Outer open />` → `<Scene defaultOpen={open} />` → `<Dialog defaultOpen={defaultOpen}>`)。
 */
export function forwardingComponents(components, forward = FORWARD_MODAL) {
  const fwd = new Map()
  const add = (name, prop) => {
    if (LITERAL.has(prop)) return false
    const set = fwd.get(name) ?? new Set()
    if (set.has(prop)) return false
    set.add(prop); fwd.set(name, set); return true
  }
  for (const [name, src] of components) for (const m of src.matchAll(forward)) add(name, m[1] ?? m[2])
  for (let changed = true; changed;) {
    changed = false
    for (const [name, src] of components) {
      for (const [inner, props] of [...fwd]) {
        if (inner === name) continue
        for (const p of props) for (const m of src.matchAll(new RegExp(`<${inner}\\b[^>]*?\\b${p}=\\{\\s*(\\w+)\\s*\\}`, 'gs'))) changed = add(name, m[1]) || changed
      }
    }
  }
  return fwd
}
/** 這段原始碼有沒有對「會傳下去的元件」傳開著(簡寫或 {true}) */
const passesOpen = (text, fwd) => [...fwd].some(([name, props]) => [...props].some((p) => new RegExp(`<${name}\\b[^>]*?(?:${openAttr(p)})`, 's').test(text)))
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
  const fwd = forwardingComponents(components)
  const fwdAgent = forwardingComponents(components, FORWARD_AGENT)
  const fwdOpen = forwardingComponents(components, FORWARD_OPEN)
  for (const block of storyBlocks(src)) {
    // 判開不開:story 自己 + 它用到的同檔 module 層元件;判有沒有帶隔離參數:只看 story 自己(參數只能寫在 story 上)
    const used = new Set()
    const b = { name: block.name, body: expandedBody(block.body, components, used) }
    const agentOverlay = AGENT_OPEN_IN_SHELL(b.body, fwdAgent)
    if (!MODAL_TAG.test(b.body) && !agentOverlay) continue
    // useState(true) 只認「餵給 open 的那個 state」:`const [open, setOpen] = useState(true)` + `<Modal open={open}`;
    // 同一 story 裡別的 useState(true)(如 showFilmstrip)不算(FileViewer anatomy Inspector 曾誤報)。
    // 逐個元件看:那個 state 要在同一個元件裡餵給模態,或傳給會餵給模態的元件。併在一起看會把 A 元件的 useState(true)
    // 跟 B 元件的 `<Dialog open={open}>`(自己的 state,關著)湊成一對(2026-12-25 Header 總覽誤報)
    const openStateTrue = [block.body, ...[...used].map((name) => components.get(name))].some((scope) =>
      /\[\s*open\s*,[^\]]*\]\s*=\s*(?:React\.)?useState(?:<[^>]*>)?\(\s*true\s*\)/.test(scope)
      && (/<(?:Dialog|Sheet|FileViewer|CommandDialog|AlertDialog)\b[^>]*?\bopen=\{open\}/s.test(scope)
        || [...fwdOpen].some(([name, props]) => [...props].some((p) => new RegExp(`<${name}\\b[^>]*?\\b${p}=\\{\\s*open\\s*\\}`, 's').test(scope)))))
    const opensByDefault = agentOverlay || MODAL_OPEN_PROP.test(b.body) || passesOpen(b.body, fwd) || openStateTrue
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

/**
 * AS9 判定(BL-218;2026-09-17 a 案「點遮罩只關 AI agent、modal 留著」):並存對話框 + AI agent 浮層都開著,點 / tap 被代理遮罩蓋住的平台 App Bar
 * → AI agent 浮層收起、對話框留著。st = { pt, before: { dialogs, overlay }, after: { dialogs, overlay } }。
 */
export const appBarPressClosesOnlyAgent = (st) => !!st?.pt && st.before?.dialogs === 1 && st.before?.overlay === true && st.after?.dialogs === 1 && st.after?.overlay === false
function staticSelftest() {
  {
    const before = { dialogs: 1, overlay: true }
    ck('selftest AS9:對話框留著、AI agent 收起 → 過', appBarPressClosesOnlyAgent({ pt: { x: 1, y: 1 }, before, after: { dialogs: 1, overlay: false } }))
    ck('selftest AS9:對話框被關、AI agent 留著(0.1.0-beta.159 滑鼠的結果)→ 紅', !appBarPressClosesOnlyAgent({ pt: { x: 1, y: 1 }, before, after: { dialogs: 0, overlay: true } }))
    ck('selftest AS9:兩個都關(只保留遮罩舞台那段時觸控的結果)→ 紅', !appBarPressClosesOnlyAgent({ pt: { x: 1, y: 1 }, before, after: { dialogs: 0, overlay: false } }))
    ck('selftest AS9:按之前 AI agent 不是浮層(前提不成立)→ 紅', !appBarPressClosesOnlyAgent({ pt: { x: 1, y: 1 }, before: { dialogs: 1, overlay: false }, after: { dialogs: 1, overlay: false } }))
    ck('selftest AS9:找不到 App Bar(沒按)→ 紅', !appBarPressClosesOnlyAgent({ pt: null, before, after: { dialogs: 1, overlay: false } }))
  }
  // 對照組 1:shadcn v3 原始組合必紅;輕量浮層的 8px 方向 slide 不得誤報
  const v3 = 'fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]'
  const light = 'data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2'
  const centeredOnly = 'fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 data-[state=open]:zoom-in-95'
  ck('selftest S:v3 置中 + slide-1/2 組合必被抓到', centerSlideConflict(v3))
  ck('selftest S:輕量浮層 slide-*-2 不得誤報', !centerSlideConflict(light))
  ck('selftest S:只有置中沒有 slide 不得誤報', !centerSlideConflict(centeredOnly))
  ck('selftest S:字串裡有註解記號(image/*),那組 class 寫在它後面照抓', centerSlideConflict(`const accept = 'image/*'\nconst c = '${v3}'\n/* 說明 */`))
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
  // 2026-12-10(CI run 48395683119 a 格誤紅 RowRemovalFocus):`<Dialog defaultOpen={defaultOpen}>` 是把 prop 傳下去,開不開看呼叫的那一處
  const fwdSrc = (call, params = '') => `function Share({ defaultOpen = false }: { defaultOpen?: boolean }) {\n  return <Dialog defaultOpen={defaultOpen}><DialogContent /></Dialog>\n}\nexport const R = {\n${params}\n  render: () => ${call},\n}\n`
  ck('selftest D:傳下去、story 沒傳 defaultOpen(關著)不得誤報', docsIsolationViolations(fwdSrc('<Share />')).length === 0)
  ck('selftest D:傳下去、story 傳 defaultOpen 又沒隔離參數必紅', docsIsolationViolations(fwdSrc('<Share defaultOpen />')).length === 1)
  ck('selftest D:傳下去、story 傳 defaultOpen={true} 又沒隔離參數必紅', docsIsolationViolations(fwdSrc('<Share defaultOpen={true} />')).length === 1)
  ck('selftest D:傳下去、story 傳 defaultOpen={false} 不得誤報', docsIsolationViolations(fwdSrc('<Share defaultOpen={false} />')).length === 0)
  ck('selftest D:傳下去、story 傳了但是 test-only 不得誤報', docsIsolationViolations(fwdSrc('<Share defaultOpen />', "  tags: ['test-only'],")).length === 0)
  ck('selftest D:傳下去、story 傳了且帶 openOverlayDocsStory 不得誤報', docsIsolationViolations(fwdSrc('<Share defaultOpen />', "  parameters: { docs: { story: openOverlayDocsStory('560px') } },")).length === 0)
  ck('selftest D:傳下去的 prop 換名字(initiallyOpen)也追得到', docsIsolationViolations(`function L({ initiallyOpen = false }) {\n  return <Dialog defaultOpen={initiallyOpen}><DialogContent /></Dialog>\n}\nexport const M = {\n  render: () => <L initiallyOpen />,\n}\n`).length === 1)
  {
    const twoLevel = (call) => `function Scene({ defaultOpen = false }) {\n  return <Dialog defaultOpen={defaultOpen}><DialogContent /></Dialog>\n}\nfunction Outer({ open = false }) {\n  return <Scene defaultOpen={open} />\n}\nexport const N = {\n  render: () => ${call},\n}\n`
    ck('selftest D:兩層傳下去、最外層傳開著必紅;沒傳不得誤報', docsIsolationViolations(twoLevel('<Outer open />')).length === 1 && docsIsolationViolations(twoLevel('<Outer />')).length === 0)
  }
  ck('selftest D:AppShell 裡 AgentPanelDock 的 defaultOpen 傳下去、沒傳不得誤報;傳了必紅', (() => {
    const shell = (call) => `function Dock({ defaultOpen = false }) {\n  return <AgentPanelDock defaultOpen={defaultOpen}>{() => <AgentPanel />}</AgentPanelDock>\n}\nexport const V = {\n  render: () => <AppShell agent={${call}}><main /></AppShell>,\n}\n`
    return docsIsolationViolations(shell('<Dock />')).length === 0 && docsIsolationViolations(shell('<Dock defaultOpen />')).length === 1
  })())
  {
    const panel = `function Closable({ children }) {\n  const [open, setOpen] = React.useState(true)\n  return open ? children : null\n}\n\n`
    const dialog = (init) => `function Edit() {\n  const [open, setOpen] = React.useState(${init})\n  return <Dialog open={open} onOpenChange={setOpen}><DialogContent /></Dialog>\n}\n\n`
    const story = `export const O = () => <><Closable>說明</Closable><Edit /></>\n`
    ck('selftest D:別的元件的 useState(true) 不跟關著的 Dialog 湊成一對', docsIsolationViolations(panel + dialog('false') + story).length === 0)
    ck('selftest D:Dialog 自己那個元件的 useState(true) 必紅', docsIsolationViolations(panel + dialog('true') + story).length === 1)
    const given = `function Edit({ shown, onChange }) {\n  return <Dialog open={shown} onOpenChange={onChange}><DialogContent /></Dialog>\n}\n\n`
    const host = (init) => `export const O = {\n  render: () => { const [open, setOpen] = React.useState(${init}); return <Edit shown={open} onChange={setOpen} /> },\n}\n`
    ck('selftest D:story 的 useState 傳進包著 Dialog 的元件:true 必紅、false 不得誤報', docsIsolationViolations(given + host('true')).length === 1 && docsIsolationViolations(given + host('false')).length === 0)
  }
  ck('selftest D:別的 useState(true) + open 初始 false 不得誤報', docsIsolationViolations(`export const Z = {\n  render: () => { const [showFilmstrip, setShow] = React.useState(true); const [open, setOpen] = React.useState(false); return <FileViewer open={open} onOpenChange={setOpen} /> },\n}\n`).length === 0)
}

if (SELFTEST) staticSelftest()
if (CHECK) { staticMotionScan(); staticDocsScan() }

// ═══════════════════════════════════════════════════════════════════════════
// 瀏覽器段
// ═══════════════════════════════════════════════════════════════════════════
if (!existsSync(join(STATIC, 'iframe.html'))) {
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
if (CHECK) try {
  fx = await startDialogCoexistenceFixture(sv.servedRoot)
} catch (error) {
  if (!(error instanceof FixtureInstrumentError)) throw error
  console.error(`\n✗ INSTRUMENT-FAIL ${error.message}(${COEXIST_FIXTURE_SOURCE})`)
  await sv.stop(); process.exit(1)
}

const browser = await launchBrowser()
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
await installPendingTimerLedger(page, { currentDocument: true })
// AS9 觸控 tap 用 CDP 直接派 touch 事件(pointerType=touch、合成 click),不開 hasTouch —— hasTouch 會改 pointer 媒體查詢,影響整支閘的其他量測
const cdp = await page.context().newCDPSession(page)

// 版面連續靜止幾個影格才量(與其他瀏覽器閘同值)
const SETTLE_FRAMES = 10
/** 開 story 並等到真的畫完(openStory);證明不了 → 儀器失效:點名 story、印 404 帳本,exit 1。 */
async function open(url, options = {}) {
  try {
    return await openStory(page, url, { settleFrames: SETTLE_FRAMES, notFound: sv.notFound, ...options })
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.error(`\n✗ ${error.message}`)
    await closeBrowserBetweenRounds(browser); await sv.stop(); await fx?.stop(); process.exit(1)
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

if (CHECK) {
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
    const stage = mask.parentElement.closest(':not([data-overlay-host])') // 遮罩住在不佔版面的殼裡(lib/overlay-order.ts),舞台是殼的父節點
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
    // 隔離機制本身仍由下方 AppShell 展示 docs(預設開著 AI agent,≥ 2 個 iframe)與上一條「頂層 0 個 dialog」把關。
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
    for (const [label, id, minIframes] of [['AppShell 展示', 'design-system-components-appshell-展示--docs', 2], ['AgentPanel 展示', 'design-system-components-agentpanel-展示--docs', 0]]) {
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
      // 0 = 這一頁現在沒有「預設開著 AI agent」的公開範例(2026-12-23 歷史浮層、未存檔兩則改成只供量測,docs 頁不列);上一句照量整頁沒被設成 inert
      if (minIframes) ck(`D ${label} docs(${width}):預設開著 AI agent 的 story 各自進 iframe(≥ ${minIframes})`, d.iframes >= minIframes, `iframes=${d.iframes}`)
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
  //   宿主那段 `[data-coexistence-mask-host]`(2026-12-03 BL-215 起 = 盒子幾何:外層不畫,舞台以外最多四條 `[data-coexistence-mask-strip]`,
  //   每條自己挖常駐節點的洞)+ 定位框裡那段(跟本體同一個疊放脈絡)。沒有宿主那段 = 只有一張(沒傳 maskContainer,或對照組弄回一張)。
  // maskEl = 宿主那一層的那張(有宿主那段就是它,否則第一張);stageEl = 定位框裡、不是宿主那段的那張
  const allMasks = [...document.querySelectorAll('[data-coexistence-mask]:not([data-agent-panel-scrim])')]
  const maskEl = allMasks.find((e) => e.hasAttribute('data-coexistence-mask-host')) ?? allMasks[0] ?? null
  const stageEl = allMasks.find((e) => e !== maskEl && !e.hasAttribute('data-coexistence-mask-host') && !!e.closest('[data-app-shell-coexistence]')) ?? null
  // 每一塊畫遮罩的盒子 + 它的洞(2026-12-09 BL-215 起洞住在命中層 `svg[data-coexistence-mask-hit]` 的 path;整塊被蓋住 = visibility hidden;
  // 洞的解析在 Node 端,與 scripts/lib/clip-path-shape.mjs 同一支 —— asMeasure)
  const shapeOf = (e) => {
    if (!e) return null
    if (getComputedStyle(e).visibility === 'hidden') return 'covered'
    return e.querySelector(':scope > svg[data-coexistence-mask-hit] > path')?.getAttribute('d') ?? 'none'
  }
  const isHostSeg = !!maskEl?.hasAttribute('data-coexistence-mask-host')
  const pieceEls = isHostSeg ? [...maskEl.querySelectorAll('[data-coexistence-mask-strip]')] : (maskEl ? [maskEl] : [])
  const pieces = pieceEls.map((e) => ({ rect: R(e), shape: shapeOf(e) }))
  return {
    dialogs: document.querySelectorAll('[role="dialog"]').length,
    root: R(document.querySelector('[data-app-shell]')), frame: R(document.querySelector('[data-app-shell-coexistence]')),
    canvas: R(document.querySelector('[data-simulated-canvas]')), appBar: R(document.querySelector('[data-demo-app-bar]')),
    fabRect: shown(fab) ? R(fab) : null, pieces, stage: R(stageEl), stageShape: shapeOf(stageEl),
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
/**
 * 洞的解析(Node 端;2026-12-03 BL-215,2026-12-09 改讀命中層):每一塊命中層的 path 交給 scripts/lib/clip-path-shape.mjs maskClipGeometry
 * (一筆畫與舊的多段都認),換成視窗座標。`covered` = 舞台那段整塊是洞(某個直角常駐節點蓋住整個舞台,那段 visibility hidden)。
 * 認不出的形狀記進 unparsed —— 呼叫端當儀器失效,不當成「沒有洞」。
 */
export function withHoles(raw) {
  const unparsed = []
  const holesIn = (rect, shape) => {
    if (!rect || shape == null) return []
    if (shape === 'covered') return [{ ...rect }]
    const g = maskClipGeometry(shape)
    if (!g.parsed) { unparsed.push(shape); return [] }
    return g.holes.map((h) => ({ l: h.l + rect.l, t: h.t + rect.t, r: h.r + rect.l, b: h.b + rect.t }))
  }
  const pieces = (raw.pieces ?? []).map((p) => ({ rect: p.rect, holes: holesIn(p.rect, p.shape) }))
  return { ...raw, pieces, holes: pieces.flatMap((p) => p.holes), stageHoles: holesIn(raw.stage, raw.stageShape), unparsed }
}
async function asMeasure() {
  const m = withHoles(await page.evaluate(AS_MEASURE))
  if (m.unparsed.length) ck('儀器:遮罩命中層的形狀認不出來(不是產品裁決;洞量不到就不能判「沒有洞」)', false, JSON.stringify(m.unparsed))
  return m
}
const near = (a, b, tol = 1) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol
const contains = (o, i) => !!o && !!i && o.l <= i.l + 1 && o.t <= i.t + 1 && o.r >= i.r - 1 && o.b >= i.b - 1
const clip = (a, b) => (a && b ? { l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) } : null)
const overlaps = (a, b) => !!a && !!b && a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1
const inRect = (r, p) => !!r && !!p && r.l <= p.x && p.x <= r.r && r.t <= p.y && p.y <= r.b
/** 這一點有沒有遮罩像素:在定位框那段裡 → 那段沒在這裡挖洞;否則 → 宿主那一層有一塊蓋到這裡、而且那一塊沒在這裡挖洞。 */
export const paintedAt = (m, pt) => {
  if (m.stage && inRect(m.stage, pt)) return !m.stageHoles.some((h) => inRect(h, pt))
  return (m.pieces ?? []).some((p) => inRect(p.rect, pt) && !p.holes.some((h) => inRect(h, pt)))
}
/** 方塊內縮 inset 後的 n×n 取樣點。 */
const samplesOf = (r, inset = 2, n = 5) => {
  const pts = []
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) pts.push({ x: r.l + inset + ((r.r - r.l - 2 * inset) * i) / (n - 1), y: r.t + inset + ((r.b - r.t - 2 * inset) * k) / (n - 1) })
  return pts
}
/**
 * 遮罩蓋住這塊宿主:整塊在宿主那一層的盒子裡、每個取樣點都有遮罩像素,而且沒有任何洞落在它上面(落在定位框那段的 → 看那段的洞;
 * 其餘 → 宿主那一層每一塊的洞)。2026-12-03 前(BL-215)宿主那段是「一張 + 讓出舞台的子路徑」,判法是「外框包住、不碰讓出的範圍」;
 * 現在宿主那段是幾條盒子,改成取樣 —— 跨兩段的方塊兩段都算(兩段都畫遮罩)。
 */
export const maskCovers = (m, rect) => {
  if (!rect) return false
  if (m.stage && contains(m.stage, rect)) return !m.stageHoles.some((h) => overlaps(h, rect))
  if (!m.mask || !contains(m.mask, rect)) return false
  return samplesOf(rect, 1).every((p) => paintedAt(m, p)) && !m.holes.some((h) => overlaps(h, rect)) && !(m.stage && overlaps(m.stage, rect) && m.stageHoles.some((h) => overlaps(h, rect)))
}
/** 這塊整塊沒有遮罩像素(取樣點全沒畫)—— 並排 AI agent:舞台外那一條整條被它蓋住時不畫(lib/overlay-mask-geometry.ts),不一定留得下一個洞。 */
export const exposed = (m, rect) => !!rect && samplesOf(rect, 3).every((p) => !paintedAt(m, p))
/** 蓋住這一點的那一段遮罩的洞(在定位框那段裡 → 那段的洞;否則宿主那一層每一塊的洞)。 */
export const holesAt = (m, pt) => (m.stage && pt && inRect(m.stage, pt) ? m.stageHoles : m.holes)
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
    // 並排 agent 沒有遮罩像素(整塊取樣);緊貼它左緣外側那一點有遮罩(洞沒有大過 agent)
    agentIsHole: exposed(m, m.panel) && paintedAt(m, { x: m.panel.l - 4, y: (m.panel.t + m.panel.b) / 2 }),
    agentUsable: m.mode === 'side-by-side' && m.panelHit && !m.panelInert,
  }
}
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
  // 藏之前先關掉過渡:AI agent 遮罩帶 `duration-[var(--motion-duration-surface)]`(給進場動畫用),Tailwind v4 同時設了 transition-duration,
  // transition-property 初始值是 all → visibility 也跟著過渡、整段時間維持 visible,兩幀後量到的仍是「照常」(2026-12-03 實測:藏後 37 / 153ms
  // 計算值仍 visible、271ms 才 hidden)。這是 M32「量的值會不會受動畫/時序影響」那一題;關掉過渡後判定與機器速度無關。
  await page.evaluate((s) => document.querySelectorAll(s).forEach((e) => { e.style.setProperty('transition', 'none', 'important'); e.style.setProperty('visibility', 'hidden', 'important') }), selector)
  await asFrames()
  const after = []; for (const p of points) after.push(p ? await asPixel(p) : null)
  await page.evaluate((s) => document.querySelectorAll(s).forEach((e) => { e.style.removeProperty('visibility'); e.style.removeProperty('transition') }), selector)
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
 * AI agent 浮層的遮罩蓋住並存對話框(BL-218,2026-12-03 user「照你建議」:浮層時遮罩蓋住面板以外的一切,含並存 modal):
 * 對話框取樣點在 AI agent 遮罩藏起來前後變亮(亮度比 = 照常 ÷ 藏起來 < 1)。命中測試只當旁證:對話框被抑制(inert)時指標本來就穿過它落到
 * 底下的代理遮罩,改動前後都命中遮罩、分不出誰畫在上面(M37),所以判定看像素。
 */
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
async function scrimOverDialog(m) {
  const pt = dialogSamplePt(m)
  const [px] = await paintedBy('[data-agent-panel-scrim]', [pt])
  const hit = pt ? await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[data-agent-panel-scrim]'), pt) : null
  const ratio = px ? lum(px.shown) / Math.max(1, lum(px.hidden)) : null
  return { dimmed: !!px && px.painted && px.darker && ratio < 1, ratio, hitScrim: hit, px }
}
/** 對話框亮著、可點:任何遮罩(並存遮罩、AI agent 遮罩)都不在取樣點上,中心點命中對話框、不 inert(並排時、關掉 AI agent 浮層後)。 */
async function dialogBright(m) {
  const [px] = await paintedBy('[data-coexistence-mask]', [dialogSamplePt(m)])
  const usable = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"][data-state="open"]'); if (!d) return false
    const r = d.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return !!h && d.contains(h) && !d.closest('[inert]')
  })
  return { bright: !!px && !px.painted, usable, px }
}
/** BL-215 AS8:頁面上每一個遮罩元素(並存遮罩兩段、每一條、AI agent 遮罩,與它們底下的每一個元素)的 computed clip-path / mask-image、有沒有命中層。 */
const AS8_COLLECT = () => [...document.querySelectorAll('[data-coexistence-mask], [data-coexistence-mask] *')].map((e) => {
  const cs = getComputedStyle(e)
  const host = e.hasAttribute('data-coexistence-mask-host'), strip = e.hasAttribute('data-coexistence-mask-strip'), scrim = !!e.closest('[data-agent-panel-scrim]')
  return {
    where: `${e.tagName.toLowerCase()}${host ? '[host]' : ''}${strip ? '[strip]' : ''}${scrim ? '(AI agent 遮罩)' : ''}`, strip,
    clip: cs.clipPath, maskImage: cs.maskImage, hasHitLayer: !!e.querySelector(':scope > svg[data-coexistence-mask-hit]'),
  }
})
/** 判定(正式跑與對照組同一支):scripts/lib/clip-path-shape.mjs `maskPaintViolations` —— 沒有 clip-path、有洞的那幾塊有 mask-image。 */
export function maskShapeCells(list) {
  return {
    elements: list.length, holed: list.filter((x) => x.hasHitLayer).length,
    painted: list.filter((x) => x.hasHitLayer && String(x.maskImage ?? 'none') !== 'none').length, strips: list.filter((x) => x.strip).length,
    bad: maskPaintViolations(list),
  }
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
if (CHECK) {
  await asOpen(AS_SIDE)
  const s = await asMeasure()
  const c = sideBySideCells(s)
  ck('AS1 並排:定位框 = AppShell 根節點扣掉並排的 AI agent(左、上、下貼根節點,右緣 = agent 左緣)', c.measured && c.frameIsLeftBlock, JSON.stringify({ root: s.root, frame: s.frame, panel: s.panel }))
  ck('AS1 並排:對話框在左邊那一塊置中、不與 AI agent 相交', c.measured && c.dialogCenteredInLeftBlock && c.dialogClearOfAgent, JSON.stringify({ dialog: s.dialog, panel: s.panel }))
  ck('AS1 並排:遮罩 = 整個宿主(畫布,不在定位框裡),蓋住 AppShell 外的 App Bar、Menu、Main(那裡沒有洞)', c.measured && c.maskIsViewport && c.maskCoversHost, JSON.stringify({ mask: s.mask, canvas: s.canvas, inFrame: s.maskInFrame, appBar: s.appBar, holes: s.holes }))
  ck('AS1 並排:並排的 AI agent 是遮罩的洞(不被蓋)', c.measured && c.agentIsHole, JSON.stringify({ panel: s.panel, holes: s.holes }))
  ck('AS1 並排:AI agent 並排、中心點得到、輸入盒不 inert', c.measured && c.agentUsable, JSON.stringify({ mode: s.mode, hit: s.panelHit, inert: s.panelInert }))
  const sPaint = await maskPaintCells(s)
  ck('AS1 並排(像素):對話框本體上沒有遮罩(本體在遮罩之上)、App Bar 被遮罩蓋暗', sPaint.dialogClear && sPaint.barDimmed, JSON.stringify({ dialog: sPaint.dlg, appBar: sPaint.bar }))
  const sBright = await dialogBright(s)
  ck('AS1 並排(像素,BL-218 並排不變):對話框上沒有任何遮罩(含 AI agent 的)、中心點得到', sBright.bright && sBright.usable, JSON.stringify(sBright))
  await page.focus('[role="complementary"] textarea'); await page.keyboard.type('幫我看 ENG-1042')
  const typed = await page.evaluate(() => document.querySelector('[role="complementary"] textarea')?.value)
  await page.keyboard.press('Escape'); await asFrames()
  const afterEsc = await page.evaluate(() => document.querySelectorAll('[role="dialog"][data-state="open"]').length)
  ck('AS1 並排:AI agent 裡能打字、按 Esc 不關對話框', typed === '幫我看 ENG-1042' && afterEsc === 1, JSON.stringify({ typed, afterEsc }))
  // AS2 關掉 agent → 定位框全寬、入口鈕在洞裡可點、點了 agent 回來對話框留著
  await page.click('[role="complementary"] button[aria-label="關閉面板"]')
  await page.waitForFunction(() => !!document.querySelector('button[aria-label="開啟智慧代理"]'), null, { timeout: 5000, polling: 'raf' }).catch(() => {})
  await untilSettled(page) // 面板收起過渡(--motion-duration-surface 250ms)與遮罩重算洞
  const closed = await asMeasure()
  ck('AS2 關掉 AI agent:定位框回到根節點全寬、對話框留著', closed.dialogs === 1 && !!closed.frame && near(closed.frame.l, closed.root.l) && near(closed.frame.r, closed.root.r), JSON.stringify({ dialogs: closed.dialogs, frame: closed.frame, root: closed.root }))
  const fabC = closed.fabRect ? { x: (closed.fabRect.l + closed.fabRect.r) / 2, y: (closed.fabRect.t + closed.fabRect.b) / 2 } : null
  const fabInHole = !!fabC && holesAt(closed, fabC).some((h) => h.l <= fabC.x && fabC.x <= h.r && h.t <= fabC.y && fabC.y <= h.b)
  ck('AS2 關掉 AI agent:入口鈕在遮罩的洞裡(洞包住鈕心、中心命中入口鈕、不 inert)', closed.fab && fabInHole && closed.fabHit && !closed.fabInert, JSON.stringify({ fab: closed.fabRect, holes: closed.holes, hit: closed.fabHit, inert: closed.fabInert }))
  await page.click('button[aria-label="開啟智慧代理"]')
  await page.waitForFunction(() => { const p = document.querySelector('[role="complementary"]'); return !!p && getComputedStyle(p).display !== 'none' && p.getBoundingClientRect().width > 0 }, null, { timeout: 5000, polling: 'raf' }).catch(() => {})
  await untilSettled(page) // 面板展開過渡
  const reopened = await asMeasure()
  ck('AS2 點入口鈕 → AI agent 回來並排、對話框留著、定位框又扣掉 agent', reopened.dialogs === 1 && reopened.mode === 'side-by-side' && !!reopened.panel && near(reopened.frame?.r, reopened.panel.l), JSON.stringify({ dialogs: reopened.dialogs, mode: reopened.mode, frame: reopened.frame, panel: reopened.panel }))
  // 點 AppShell 外的 App Bar(被遮罩蓋住的宿主)→ 外部點擊 → 對話框關
  const barPt = reopened.appBar ? { x: (reopened.appBar.l + reopened.appBar.r) / 2, y: (reopened.appBar.t + reopened.appBar.b) / 2 } : null
  if (barPt) await page.mouse.click(barPt.x, barPt.y)
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  ck('AS2 點 AppShell 外的 App Bar(被遮罩蓋住)→ 對話框關(並存對宿主其餘部分仍是 modal)', !!barPt && await page.evaluate(() => document.querySelectorAll('[role="dialog"]').length) === 0, JSON.stringify({ barPt }))

  // AS3 浮層 + 水平捲動
  await asOpen(AS_OVERLAY)
  const o = await asMeasure()
  ck('AS3 浮層:AI agent 是浮層、殼真的有水平捲動(Right 開著放不下)', o.mode === 'overlay' && o.overflow > 0, JSON.stringify({ mode: o.mode, overflow: o.overflow }))
  // Right 這時整個在 AI agent 浮層底下(浮層是常駐節點 = 遮罩的洞),「遮罩蓋 Right」等浮層收起後再量(下方點留白之後)
  ck('AS3 浮層:定位框 = 根節點全寬;遮罩 = 整個宿主(畫布),蓋 App Bar 與 Menu 細列;AI agent 浮層是洞', !!o.frame && near(o.frame.l, o.root.l) && near(o.frame.r, o.root.r) && maskIsViewport(o) && maskCovers(o, o.appBar) && maskCovers(o, clip(o.menu, o.root)) && !!o.panel && holesAt(o, { x: (o.panel.l + o.panel.r) / 2, y: (o.panel.t + o.panel.b) / 2 }).some((h) => near(h.l, o.panel.l, 2) && near(h.r, o.panel.r, 2)), JSON.stringify({ frame: o.frame, mask: o.mask, canvas: o.canvas, appBar: o.appBar, menu: o.menu, panel: o.panel, holes: o.holes, stage: o.stage, stageHoles: o.stageHoles }))
  ck('AS3 層級:並存遮罩 30 < 並存 modal(定位框)40 < AI agent 浮層遮罩 42 < AI agent 浮層 45(elevation.spec.md 層級表第 3–6 列;BL-218)', o.maskLevel === 30 && o.levels.dialog === 40 && o.levels.scrim === 42 && o.levels.panel === 45, JSON.stringify({ mask: o.maskLevel, ...o.levels }))
  const oPaint = await maskPaintCells(o)
  ck('AS3 浮層(像素):對話框本體上沒有並存遮罩(本體在並存遮罩之上)、App Bar 被遮罩蓋暗', oPaint.dialogClear && oPaint.barDimmed, JSON.stringify({ dialog: oPaint.dlg, appBar: oPaint.bar }))
  const oScrim = await scrimOverDialog(o)
  ck('AS3 浮層(像素,BL-218):AI agent 的遮罩蓋住並存對話框(取樣點亮度比 < 1)', oScrim.dimmed, JSON.stringify(oScrim))
  await page.evaluate(() => { const s = document.querySelector('[data-app-shell-scroll]'); if (s) s.scrollLeft = s.scrollWidth })
  await asFrames()
  const scrolled = await asMeasure()
  ck('AS3 殼水平捲到底:定位框與對話框位置不動(釘在看得到的範圍)', scrolled.scrollLeft > 0 && near(scrolled.frame?.l, o.frame?.l) && near(scrolled.frame?.r, o.frame?.r) && near(scrolled.dialog?.l, o.dialog?.l), JSON.stringify({ scrollLeft: scrolled.scrollLeft, before: { frame: o.frame, dialog: o.dialog }, after: { frame: scrolled.frame, dialog: scrolled.dialog } }))
  const strip = o.panel ? { x: o.root.l + 20, y: (o.root.t + o.root.b) / 2 } : null
  if (strip) await page.mouse.click(strip.x, strip.y)
  await untilSettled(page) // 面板收起過渡
  const afterStrip = await asMeasure()
  ck('AS3 點浮層左邊留白 → 只關 AI agent、對話框留著(agent-panel.spec.md 2026-09-17 a 案)', !!strip && !afterStrip.panel && afterStrip.dialogs === 1, JSON.stringify({ panel: afterStrip.panel, dialogs: afterStrip.dialogs }))
  const oBright = await dialogBright(afterStrip)
  ck('AS3 關掉 AI agent 浮層後(BL-218):對話框恢復亮(任何遮罩都不在它上面)、中心點得到', oBright.bright && oBright.usable, JSON.stringify(oBright))
  // AI agent 收起後 Right 露出來:遮罩蓋 Right 看得到的上半部(下半部右下角是入口鈕的洞)
  const asideTop = (() => { const a = clip(afterStrip.aside, afterStrip.root); return a ? { ...a, b: a.t + (a.b - a.t) / 2 } : null })()
  ck('AS3 AI agent 收起後:遮罩蓋住 Right 看得到的部分(上半部,沒有洞)', maskCovers(afterStrip, asideTop), JSON.stringify({ aside: afterStrip.aside, asideTop, holes: afterStrip.holes }))
  // 點宿主(Main 左上角、對話框外)→ 外部點擊 → 對話框關
  if (afterStrip.main) await page.mouse.click(afterStrip.main.l + 24, afterStrip.main.t + 24)
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  ck('AS3 點宿主 Main → 對話框關', !!afterStrip.main && await page.evaluate(() => document.querySelectorAll('[role="dialog"]').length) === 0)

  // AS4 左側平台 App Bar + AI agent 並排(BL-080):AppShell portalContainer = App Bar 右邊那一塊(帶 transform),宿主 = 畫布(coexistence.maskContainer)
  await asOpen(AS_START)
  const a = await asMeasure()
  const ac = sideBySideCells(a)
  ck('AS4 左側 App Bar 並排:定位框 = 根節點扣掉並排的 AI agent;對話框在左邊那一塊置中、不與 agent 相交', ac.measured && ac.frameIsLeftBlock && ac.dialogCenteredInLeftBlock && ac.dialogClearOfAgent, JSON.stringify({ root: a.root, frame: a.frame, dialog: a.dialog, panel: a.panel }))
  ck('AS4 左側 App Bar 並排:遮罩 = 整個宿主(畫布,不是 Menu 浮層那一塊),蓋住 App Bar、Menu、Main(沒有洞);並排 AI agent 是洞、可用', ac.measured && ac.maskIsViewport && ac.maskCoversHost && ac.agentIsHole && ac.agentUsable, JSON.stringify({ mask: a.mask, canvas: a.canvas, appBar: a.appBar, stage: a.stage, pieces: a.pieces, holes: a.holes, mode: a.mode }))
  const aPaint = await maskPaintCells(a)
  ck('AS4 左側 App Bar 並排(像素):對話框本體上沒有遮罩(本體在遮罩之上)', aPaint.dialogClear, JSON.stringify(aPaint.dlg))
  ck('AS4 左側 App Bar 並排(像素):App Bar 被遮罩蓋暗', aPaint.barDimmed, JSON.stringify(aPaint.bar))
  const aBar = appBarSamplePt(a)
  if (aBar) await page.mouse.click(aBar.x, aBar.y)
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  ck('AS4 點左側 App Bar(被遮罩蓋住)→ 對話框關', !!aBar && await page.evaluate(() => document.querySelectorAll('[role="dialog"]').length) === 0, JSON.stringify({ aBar }))

  // AS5 左側平台 App Bar + AI agent 浮層(畫布 900):AI agent 浮層與它的遮罩要蓋在本體上(層級表第 6、5 列 > 第 4 列),即使兩者都困在 Menu 浮層那一塊的疊放脈絡裡
  await asOpen(AS_START_OVERLAY)
  const v = await asMeasure()
  ck('AS5 左側 App Bar 浮層:AI agent 是浮層;定位框 = 根節點全寬;遮罩 = 整個畫布,蓋 App Bar 與 Menu 細列;AI agent 浮層是洞', v.mode === 'overlay' && !!v.frame && near(v.frame.l, v.root.l) && near(v.frame.r, v.root.r) && maskIsViewport(v) && maskCovers(v, v.appBar) && maskCovers(v, clip(v.menu, v.root)) && !!v.panel && holesAt(v, { x: (v.panel.l + v.panel.r) / 2, y: (v.panel.t + v.panel.b) / 2 }).some((h) => near(h.l, v.panel.l, 2) && near(h.r, v.panel.r, 2)), JSON.stringify({ mode: v.mode, frame: v.frame, root: v.root, mask: v.mask, canvas: v.canvas, appBar: v.appBar, panel: v.panel, stage: v.stage, stageHoles: v.stageHoles }))
  const vPaint = await maskPaintCells(v)
  ck('AS5 左側 App Bar 浮層(像素):對話框本體上沒有遮罩、App Bar 被遮罩蓋暗', vPaint.dialogClear && vPaint.barDimmed, JSON.stringify({ dialog: vPaint.dlg, appBar: vPaint.bar }))
  const vScrim = await scrimOverDialog(v)
  ck('AS5 左側 App Bar 浮層(像素,BL-218):AI agent 的遮罩蓋住並存對話框(取樣點亮度比 < 1)', vScrim.dimmed, JSON.stringify(vScrim))
  const vAbove = await agentOverDialog(v)
  ck('AS5 左側 App Bar 浮層(像素):AI agent 浮層蓋在對話框本體上(兩者重疊的整塊,把本體藏起來前後 0 個像素變)', vAbove.overlap && vAbove.agentOnTop, JSON.stringify(vAbove))
  const vStrip = { x: v.root.l + 20, y: (v.root.t + v.root.b) / 2 }
  await page.mouse.click(vStrip.x, vStrip.y)
  await untilSettled(page) // 面板收起過渡
  const vAfter = await asMeasure()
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

  // AS9 並存對話框 + AI agent 浮層都開著,點 / tap 被代理遮罩蓋住的 App Bar → 只收 AI agent、對話框留著(BL-218;2026-09-17 a 案)。
  // 修前(0.1.0-beta.159 起):代理遮罩宿主那段不在並存對話框的保留集合裡 → 被它設成 inert、指標穿過去打到 App Bar → 滑鼠關掉的是對話框;
  // 只補保留集合時觸控仍兩個都關(框外判定延到 click,遮罩已卸載)。修法 lib/overlay-coexistence.ts `withMaskHostSegments` / `logicalPath`
  for (const [name, id] of [['上方 App Bar', AS_OVERLAY], ['左側 App Bar', AS_START_OVERLAY]]) {
    for (const how of ['mouse', 'touch']) {
      const r = await asPressAppBar(id, how)
      ck(`AS9 ${name}(${how === 'touch' ? '觸控 tap' : '滑鼠點'}):並存對話框 + AI agent 浮層開著,按被遮罩蓋住的 App Bar → 只收 AI agent、對話框留著`, appBarPressClosesOnlyAgent(r), JSON.stringify(r))
    }
  }

  // AS7 跳到主要內容是整頁 Tab 第一站(BL-140,2026-12-01;app-shell.spec.md Skip-to-main 列「Tab 第一站」):平台 App Bar 在 AppShell 外
  // (左側 / 上方)時,產品傳 AppShell skipToMain={false}、把根出口的 <SkipToMain /> 放在 App Bar 之前。量:關掉並存對話框後從畫布開頭真按 Tab,
  // 第一站 = 跳到主要內容的連結(href="#app-shell-main"),而且整頁只有一個;0.1.0-beta.157(skip link 只能畫在 AppShell 根節點)第一站是 App Bar。
  for (const [name, id] of [['左側 App Bar', AS_START], ['上方 App Bar', AS_SIDE]]) {
    const t = await asFirstTab(id)
    ck(`AS7 ${name}:從畫布開頭按 Tab,第一站是「跳到主要內容」(而且整頁只有一個)`, t.dialogs === 0 && t.first === '#app-shell-main' && t.skipLinks === 1, JSON.stringify(t))
  }

  // AS8 遮罩不得用 clip-path 挖洞(BL-215,2026-12-03 立、2026-12-09 改判準):四則並存 story(並排 / 浮層 × 上方 / 左側 App Bar)頁上每一個遮罩元素
  // computed clip-path = none、有洞的那幾塊有 mask-image(scripts/lib/clip-path-shape.mjs maskPaintViolations);左側 App Bar 兩則宿主那段至少一條。
  // 浮層兩則同時量到 AI agent 的遮罩(AI agent 開著)。對照組:注入 0.1.0-beta.159 的讓出寫法(clip-path)、拿掉有洞那塊的 mask-image → 各自必紅。
  // 並排兩則沒有任何洞(AI agent 在定位框外、整條不畫)→ 0 塊有洞是對的;浮層兩則 AI agent 面板是洞 → 至少一塊有洞、而且畫了(儀器真的讀到形狀)
  for (const [name, id, wantStrips, wantHoled] of [['上方 App Bar 並排', AS_SIDE, 1, 0], ['上方 App Bar 浮層', AS_OVERLAY, 1, 1], ['左側 App Bar 並排', AS_START, 1, 0], ['左側 App Bar 浮層', AS_START_OVERLAY, 1, 1]]) {
    await asOpen(id)
    const c = maskShapeCells(await page.evaluate(AS8_COLLECT))
    ck(`AS8 ${name}:遮罩不用 clip-path 挖洞、有洞的都用 mask-image 畫(量到 ${c.elements} 個元素、${c.holed} 塊有洞 / ${c.painted} 塊畫了、宿主那段 ${c.strips} 條)`, c.elements > 0 && c.holed >= wantHoled && c.painted === c.holed && c.strips >= wantStrips && c.bad.length === 0, JSON.stringify(c))
  }
}
/**
 * AS6:左側 App Bar 畫布、只剩 AI agent 浮層;量 App Bar 取樣點命中的是不是 AI agent 的遮罩。
 * 一載入時對話框被浮層蓋住、不能操作(`focus()` 進不去),這時按 Esc 收的是浮層(agent-panel.spec.md「Esc 與關閉語意」),關不到對話框 →
 * 照使用者的順序走:在 AI agent 裡按 Esc 收起浮層、在露出來的對話框裡按 Esc 關掉它、按入口鈕重開 AI agent。每一步先把焦點放好,不靠載入時剛好停在哪。
 */
async function asAgentOnly(sabotage) {
  const until = (ready) => page.waitForFunction(ready, null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  await asOpen(AS_START_OVERLAY)
  await page.evaluate(() => document.querySelector('[role="complementary"] textarea')?.focus())
  await page.keyboard.press('Escape')
  await until(() => { const dialog = document.querySelector('[role="dialog"][data-state="open"]'); return dialog && !dialog.closest('[inert]') })
  await page.evaluate(() => document.querySelector('[role="dialog"][data-state="open"]')?.focus())
  await page.keyboard.press('Escape')
  await until(() => !document.querySelector('[role="dialog"]'))
  await page.click('button[aria-label="開啟智慧代理"]', { timeout: 3000 }).catch(() => {})
  await until(() => document.querySelector('[role="complementary"][data-agent-panel-mode="overlay"]'))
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
/**
 * AS9:並存對話框 + AI agent 浮層都開著,滑鼠點 / 觸控 tap 平台 App Bar(被 AI agent 的遮罩宿主那段蓋住)→ 量按前按後對話框與浮層。
 * 觸控要另外量:Radix 對 pointerType=touch 把框外判定延到 click,那時代理遮罩(兩段)已卸載 —— 只靠「此刻」認保留區的寫法滑鼠過、觸控紅。
 * 等的是「浮層收起」這件事本身(等不到 = 3 秒後照實量),再等版面靜止;不用固定睡眠(M32 第四題)。
 */
async function asPressAppBar(id, how, sabotage) {
  await asOpen(id)
  if (sabotage) await page.evaluate(sabotage)
  await asFrames()
  const state = () => page.evaluate(() => ({
    dialogs: document.querySelectorAll('[role="dialog"][data-state="open"]').length,
    overlay: !!document.querySelector('[role="complementary"][data-agent-panel-mode="overlay"]'),
  }))
  const pt = await page.evaluate(() => { const b = document.querySelector('[data-demo-app-bar]')?.getBoundingClientRect(); return b ? { x: b.right - 8, y: b.bottom - 8 } : null })
  const before = await state()
  if (pt && how === 'touch') {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pt.x, y: pt.y }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else if (pt) await page.mouse.click(pt.x, pt.y)
  await page.waitForFunction(() => !document.querySelector('[role="complementary"][data-agent-panel-mode="overlay"]'), null, { timeout: 3000, polling: 'raf' }).catch(() => {})
  await asFrames()
  return { how, pt, before, after: await state() }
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
  const sabotaged = async (id, fn) => { await asOpen(id); await page.evaluate(fn); await asFrames(); return asMeasure() }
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
  const inScrollerAfter = await asMeasure()
  ck('對照組 AS3:定位框住進捲動容器 → 捲到底時定位框跟著跑必紅', inScrollerAfter.scrollLeft > 0 && !near(inScrollerAfter.frame?.l, inScroller.frame?.l), JSON.stringify({ before: inScroller.frame, after: inScrollerAfter.frame, scrollLeft: inScrollerAfter.scrollLeft }))
  // AS8 對照組(BL-215):宿主那段的一條換成 0.1.0-beta.159 的讓出寫法(clip-path)→ 必紅;有洞那塊拿掉 mask-image(= 洞沒畫出來、入口鈕被蓋暗)→ 必紅
  await asOpen(AS_START)
  await page.evaluate(() => { const st = document.querySelector('[data-coexistence-mask-strip]'); if (st) st.style.clipPath = "path(evenodd, 'M0 0H1406V821H0ZM48 0H1006V821H48Z')" })
  const legacyShape = maskShapeCells(await page.evaluate(AS8_COLLECT))
  ck('對照組 AS8:注入 0.1.0-beta.159 的讓出寫法(clip-path)→ 判定必紅', legacyShape.elements > 0 && legacyShape.bad.length === 1, JSON.stringify(legacyShape))
  await asOpen(AS_START_OVERLAY)
  await page.evaluate(() => document.querySelectorAll('[data-coexistence-mask], [data-coexistence-mask-strip]').forEach((e) => { if (e.querySelector(':scope > svg[data-coexistence-mask-hit]')) e.style.maskImage = 'none' }))
  const unpainted = maskShapeCells(await page.evaluate(AS8_COLLECT))
  ck('對照組 AS8:有洞那塊拿掉 mask-image(洞沒畫出來)→ 判定必紅', unpainted.holed >= 1 && unpainted.bad.length >= 1 && unpainted.painted < unpainted.holed, JSON.stringify(unpainted))
  // BL-218 對照組:AI agent 遮罩兩段改回 z-30(= 0.1.0-beta.159 併在並存遮罩那一列)→ 對話框不被它蓋(像素)必紅
  for (const [name, id] of [['上方 App Bar', AS_OVERLAY], ['左側 App Bar', AS_START_OVERLAY]]) {
    const low = await sabotaged(id, () => document.querySelectorAll('[data-agent-panel-scrim]').forEach((e) => { e.style.zIndex = '30' }))
    const lowScrim = await scrimOverDialog(low)
    ck(`對照組 BL-218 ${name}:AI agent 遮罩在 z-30(並存 modal 之下)→ 蓋住對話框必紅`, low.mode === 'overlay' && !!low.dialog && !lowScrim.dimmed, JSON.stringify(lowScrim))
  }
  // AS9 對照組:代理遮罩宿主那段被設成 inert(= 0.1.0-beta.159 被並存對話框抑制的狀態)→ 滑鼠點 App Bar 關掉的是對話框,必紅;
  // 換成沒登記過的複本(認不出它屬於哪個舞台那段、也沒有點擊處理)→ 觸控 tap 後對話框被當成框外關掉,必紅
  {
    const inert = await asPressAppBar(AS_OVERLAY, 'mouse', () => document.querySelectorAll('[data-agent-panel-scrim][data-coexistence-mask-host]').forEach((e) => e.setAttribute('inert', '')))
    ck('對照組 AS9:代理遮罩宿主那段 inert → 滑鼠點 App Bar「只收 AI agent」必紅', !appBarPressClosesOnlyAgent(inert) && inert.before.dialogs === 1, JSON.stringify(inert))
    const clone = await asPressAppBar(AS_START_OVERLAY, 'touch', () => document.querySelectorAll('[data-agent-panel-scrim][data-coexistence-mask-host]').forEach((e) => e.replaceWith(e.cloneNode(true))))
    ck('對照組 AS9:代理遮罩宿主那段換成未登記的複本 → 觸控 tap App Bar「只收 AI agent」必紅', !appBarPressClosesOnlyAgent(clone) && clone.before.dialogs === 1, JSON.stringify(clone))
  }
  const z50 = await sabotaged(AS_OVERLAY, () => { document.querySelector('[data-app-shell-coexistence]').style.zIndex = '50' })
  ck('對照組 AS3:定位框 z-index 50(蓋過 AI agent 浮層)→ 層級必紅', !(z50.levels.scrim === 42 && z50.levels.dialog === 40 && z50.levels.panel === 45), JSON.stringify(z50.levels))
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
if (CHECK) {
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

// ── (L) 對話框裡的線在各種縮放下都剛好一個裝置像素 ──
// 每種縮放要兩個瀏覽器(縮放只能在開的時候給)→ 兩個同時量,收尾走共用的那一支:GitHub 上關不掉的,直接 close() 每個空等 30 秒,十幾個加起來撞到單支上限
const LINE_SCALES = [0.9, 1, 1.1, 1.25, 1.5, 1.75]
const OLD_CENTER = '[role="dialog"]{inset:auto !important;left:50% !important;top:50% !important;margin:0 !important;translate:-50% -50% !important}'
async function dialogLines(scale, css) {
  const scaled = await launchBrowser({ args: [`--force-device-scale-factor=${scale}`, `--window-size=${Math.round(1440 / scale)},${Math.round(900 / scale)}`] })
  try {
    const p = await (await scaled.newContext({ viewport: null, reducedMotion: 'reduce' })).newPage()
    await openStory(p, story('design-system-components-dialog-展示--side-panel-in-dialog'), { settleFrames: SETTLE_FRAMES, notFound: sv.notFound })
    if (!(await p.locator('[role="dialog"]').count())) await p.locator('#storybook-root button').first().click()
    await p.waitForSelector('[role="dialog"] aside [data-slot="surface-header"]')
    if (css) await p.addStyleTag({ content: css })
    if (Math.abs(await p.evaluate(() => devicePixelRatio) - scale) > 0.01) throw new StoryRenderInstrumentError(`L:縮放 ${scale} 沒套上`)
    const seen = []
    for (const height of [500, 501]) {
      const spots = await p.evaluate(async (height) => {
        const dialog = document.querySelector('[role="dialog"]')
        dialog.style.height = `${height}px`
        for (let i = 0; i < 12; i++) await new Promise((next) => requestAnimationFrame(next))
        // 量每一條線靠右 6px 的那一欄:那裡沒有字與按鈕
        const rows = [...dialog.querySelectorAll('[data-slot="surface-header"]')].map((el) => ({ el, at: 'bottom' })).concat([...dialog.querySelectorAll('[data-slot="surface-footer"]')].map((el) => ({ el, at: 'top' })))
        return rows.map(({ el, at }) => { const b = el.getBoundingClientRect(); return { name: `${at === 'top' ? '頁尾' : el.closest('aside') ? '欄內標頭' : '對話框標頭'}`, x: b.right - 6, y: at === 'top' ? b.top + 0.5 : b.bottom - 0.5 } })
      }, height)
      const { data } = await (await p.context().newCDPSession(p)).send('Page.captureScreenshot', { format: 'png' })
      seen.push(...await p.evaluate(async ({ data, spots, scale, height }) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
        const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
        ctx.drawImage(bitmap, 0, 0)
        return spots.map(({ name, x, y }) => {
          const column = [...ctx.getImageData(Math.round(x * scale), Math.floor(y * scale) - 4, 1, 9).data].filter((_, i) => i % 4 === 0)
          return { height, name, ink: column.filter((v) => Math.min(Math.abs(v - column[0]), Math.abs(v - column[8])) > 1) }
        })
      }, { data, spots, scale, height }))
    }
    return seen
  } finally { await closeBrowserBetweenRounds(scaled) }
}
// 自己畫 1px 線的元件全列(原始碼直接打包,不經 storybook);每種 48 條(步驟 8 條),每一條往下 / 往右多 0.37px
const LINE_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { ButtonDivider, DropdownMenuSeparator, Separator, SidebarGroup, SidebarProvider, StepItem, StepLabel, Steps, TooltipProvider } from '@/design-system/index'
import { Command, CommandList, CommandSeparator } from '@/design-system/components/Command/command'
const inset = { ['--layout-space-loose']: '0px' } as React.CSSProperties
const kinds: [string, 'across' | 'down', () => React.ReactNode][] = [
  ['分隔線 橫', 'across', () => <Separator />],
  ['分隔線 直', 'down', () => <Separator orientation="vertical" />],
  ['操作選單', 'across', () => <DropdownMenuSeparator />],
  ['指令清單', 'across', () => <Command style={{ overflow: 'visible' }}><CommandList style={{ overflow: 'visible' }}><CommandSeparator /></CommandList></Command>],
  ['按鈕群組 直', 'down', () => <div style={{ display: 'flex', height: 24 }}><ButtonDivider /></div>],
  ['按鈕群組 橫', 'across', () => <ButtonDivider orientation="horizontal" />],
  ['側欄分組之間', 'across', () => <div style={inset}><SidebarGroup className="py-0" /><SidebarGroup className="py-0" /></div>],
]
const steps = (orientation: 'horizontal' | 'vertical') => <Steps orientation={orientation} value="b" completedValues={['a']} onValueChange={() => {}}>{['a', 'b', 'c'].map((v) => <StepItem key={v} value={v}><StepLabel>步驟</StepLabel></StepItem>)}</Steps>
createRoot(document.getElementById('root')!).render(<TooltipProvider><SidebarProvider style={{ display: 'block' }}><div id="ready" style={{ background: '#fff', padding: 20, width: 760 }}>
  {kinds.map(([name, way, make]) => <div key={name} style={{ display: 'flex', height: 46 }}>{[...Array(48).keys()].map((i) => <div key={i} data-line={name} data-way={way} style={{ position: 'relative', flex: 'none', width: 10, height: 24, marginRight: way === 'down' ? 4.37 : 4, top: way === 'across' ? i * 0.37 : 0 }}>{make()}</div>)}</div>)}
  <div style={{ display: 'flex', gap: 30 }}>{[...Array(8).keys()].map((i) => <div key={i} style={{ flex: 'none', paddingLeft: i * 0.37 }}>{steps('vertical')}</div>)}</div>
  {[...Array(8).keys()].map((i) => <div key={i} style={{ width: 400, paddingTop: i * 0.37 }}>{steps('horizontal')}</div>)}
</div></SidebarProvider></TooltipProvider>)`
// 對照組:每個元件都改回 1px 的底色塊
const GROUP_LINE_BLOCK = '[&+&]:before:absolute [&+&]:before:top-0 [&+&]:before:left-[var(--layout-space-loose)] [&+&]:before:right-[var(--layout-space-loose)] [&+&]:before:h-px [&+&]:before:bg-divider'
const ONE_PX_BLOCK = {
  'Separator/separator.tsx': [['h-0 w-full border-t border-t-transparent', 'h-px w-full'], ['h-full w-0 border-l border-l-transparent', 'h-full w-px']],
  'DropdownMenu/dropdown-menu.tsx': [['my-2 h-0 border-t border-t-transparent', 'my-2 h-px']],
  'Command/command.tsx': [['h-0 border-t border-t-transparent bg-divider', 'h-px bg-divider']],
  'Button/button-group.tsx': [['w-0 border-l border-l-transparent', 'w-px'], ['h-0 border-t border-t-transparent', 'h-px']],
  'Sidebar/sidebar.tsx': [['"sidebar-group-line"', `"${GROUP_LINE_BLOCK}"`]],
  'Steps/steps.tsx': [['w-0 border-l border-l-transparent', 'w-px'], ['h-0 w-full border-t border-t-transparent', 'h-px w-full']],
}
const oneLineCss = await compileDsCss({ root: REPO, extraSources: [`h-px w-px ${GROUP_LINE_BLOCK}`] })
const lineBundle = (block) => {
  const left = new Set(block ? Object.keys(ONE_PX_BLOCK) : [])
  return bundleDsHarness({ root: REPO, harness: LINE_HARNESS, harnessName: 'one-pixel-lines.tsx', mutate: (file, src) => {
    const key = block && Object.keys(ONE_PX_BLOCK).find((k) => file.endsWith(k))
    if (!key) return src
    left.delete(key)
    return ONE_PX_BLOCK[key].reduce((code, [from, to]) => {
      if (code.split(from).length !== 2) throw new StoryRenderInstrumentError(`L 對照組:${key} 裡「${from}」不是剛好一處`)
      return code.replace(from, to)
    }, src)
  } }).then((code) => { if (left.size) throw new StoryRenderInstrumentError(`L 對照組:沒套到 ${[...left].join('、')}`); return code })
}
async function ownLines(scale, code) {
  const scaled = await launchBrowser({ args: [`--force-device-scale-factor=${scale}`, '--window-size=900,900'] })
  try {
    const p = await (await scaled.newContext({ viewport: null, reducedMotion: 'reduce' })).newPage()
    await mountHarness(p, code, '#ready')
    await p.addStyleTag({ content: oneLineCss })
    await untilLinesStill(p)
    if (Math.abs(await p.evaluate(() => devicePixelRatio) - scale) > 0.01) throw new StoryRenderInstrumentError(`L:縮放 ${scale} 沒套上`)
    const spots = await p.evaluate(() => [...document.querySelectorAll('[data-line]')].map((el) => ({
      name: el.dataset.line, way: el.dataset.way, // 畫線的那個元素自己:帶分隔線底色的,側欄那條是第二個分組的偽元素(貼著它的頂)
      el: el.querySelector('.bg-divider, [data-sidebar="group"] + [data-sidebar="group"]'),
    })).concat([...document.querySelectorAll('[data-steps-connector]')].map((el) => ({ name: `步驟 ${el.dataset.stepsConnector === 'vertical' ? '直' : '橫'}`, way: el.dataset.stepsConnector === 'vertical' ? 'down' : 'across', el })))
      .map(({ name, way, el }) => { const b = el.getBoundingClientRect(); return { name, way, x: way === 'across' ? b.left + b.width / 2 : b.left, y: way === 'across' ? b.top : b.top + b.height / 2 } }))
    const { data } = await (await p.context().newCDPSession(p)).send('Page.captureScreenshot', { format: 'png' })
    const png = PNG.sync.read(Buffer.from(data, 'base64'))
    return spots.map(({ name, way, x, y }) => {
      const ink = []
      for (let k = -3; k < 6; k++) {
        const [px, py] = way === 'across' ? [Math.round(x * scale), Math.round(y * scale) + k] : [Math.round(x * scale) + k, Math.round(y * scale)]
        if (px < 0 || py < 0 || px >= png.width || py >= png.height) throw new StoryRenderInstrumentError(`L:${name} 在畫面外(${px}, ${py})`)
        const v = png.data[(py * png.width + px) * 4]
        if (v < 254) ink.push(v)
      }
      return { name, ink }
    })
  } finally { await closeBrowserBetweenRounds(scaled) }
}
/** 樣式後補上去,等排版連續 6 個影格不動 */
const untilLinesStill = (p) => p.evaluate(async () => {
  const at = () => [...document.querySelectorAll('[data-line], [data-steps-connector]')].map((el) => { const b = el.getBoundingClientRect(); return `${b.x},${b.y},${b.width},${b.height}` }).join()
  let last = '', still = 0
  while (still < 6) { await new Promise((next) => requestAnimationFrame(next)); const now = at(); still = now === last ? still + 1 : 0; last = now }
})
const OWN_LINE_KINDS = ['分隔線 橫', '分隔線 直', '操作選單', '指令清單', '按鈕群組 直', '按鈕群組 橫', '側欄分組之間', '步驟 直', '步驟 橫']
const oneLine = (seen) => seen.every((line) => line.ink.length === 1 && line.ink[0] === seen[0].ink[0])
if (CHECK) {
  const lineCode = await lineBundle(false)
  for (const scale of LINE_SCALES) {
    const [seen, own] = await Promise.all([dialogLines(scale), ownLines(scale, lineCode)])
    ck(`L 縮放 ${Math.round(scale * 100)}%:對話框標頭、欄內標頭、頁尾的線都剛好一個裝置像素、同一個色(高 500 / 501px)`, seen.length === 6 && oneLine(seen), JSON.stringify(seen.filter((line) => line.ink.length !== 1 || line.ink[0] !== seen[0].ink[0]).slice(0, 4)) + ` 量到 ${seen.length} 條`)
    const bad = OWN_LINE_KINDS.filter((kind) => { const seen = own.filter((line) => line.name === kind); return seen.length < 16 || seen.some((line) => line.ink.length !== 1) })
    ck(`L 縮放 ${Math.round(scale * 100)}%:元件自己畫的 ${OWN_LINE_KINDS.length} 種 1px 線(${own.length} 條)都剛好一個裝置像素`, bad.length === 0, bad.join('、'))
  }
}
{
  const [block, old] = await Promise.all([lineBundle(true).then((code) => ownLines(1.5, code)), dialogLines(1.1, OLD_CENTER)])
  for (const kind of OWN_LINE_KINDS) ck(`對照組 L:「${kind}」改回 1px 的底色塊,150% 時必有畫成兩個像素的`, block.some((line) => line.name === kind && line.ink.length === 2), JSON.stringify(block.filter((line) => line.name === kind).slice(0, 4).map((line) => line.ink.length)))
  ck('對照組 L:置中改回 translate -50%,110% 時必有線攤成兩個像素', old.length === 6 && !oneLine(old), JSON.stringify(old.slice(0, 4)))
}

console.log(fail ? `\n✗ ${fail} 項未通過` : `\n✓ ${[CHECK && '並存 / 進場第一幀 / docs 隔離 全通過', SELFTEST && '對照組全紅(儀器有效)'].filter(Boolean).join(';')}`)
await closeBrowserBetweenRounds(browser); await sv.stop(); await fx?.stop()
process.exit(fail ? 1 : 0)
