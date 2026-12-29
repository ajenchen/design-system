#!/usr/bin/env node
// @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存 「有自己 URL 的內容開著時,指定的常駐區域(代理面板、評論側欄)要**仍然可用**;它對宿主其餘部分仍然是 modal。」
// @font-independent: Range 只取分頁 / 標題 / 連結 / 表頭字的左緣做左緣對齊;字靠左排,左緣不隨字寬變;版面寬度是寫死的視窗寬(1440 / 1180 / 900),不靠字撐,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * Agent 整頁示範閘(story `AgentPanel/展示/UrlRegistryDemo`)—— 2026-09-09 重寫(舞台改 AppShell 主內容 + 浮層收成入口鈕)
 *
 * v14 條 A/B:內容只要有自己的 URL 就能跟 agent 並存;沒有 URL 的(確認框)是純 modal,agent 被擋。
 * 本閘把示範真的走一遍,兩個並排寬度(1440 / 1180)+ 一個浮層寬度(900,容器 866:舞台最小 600 + 面板最小 360 = 960 放不下;
 * 2026-10-14 起沒有固定門檻,示意裡的面板不在 AppShell 裡、「只算自己」,舞台最小寬由 `hostMinWidth` 給 —— D:30 清單 N14):
 *   S0 舞台 = AppShell 主內容:page header(專案標題 h1)+ tabsSlot(所有任務 / 我的任務,W1 header 不畫 border、TabsList 畫;
 *      W2 tab 左緣 = 標題左緣)+ TabsContent mt-0 + toolbar(搜尋 + 新增任務 primary 在最右、右緣與表格齊)+ DataTable
 *      + 間距(tabs→toolbar 控件、toolbar→表格 = tight)+ 標題欄連結左緣 = 表頭「標題」左緣(C:Button link 內距根因)
 *      + a11y(tablist / tab aria-selected / tabpanel aria-labelledby 指回 tab、表格 aria-label = tab 名)
 *   S1 清單三列(ID / 標題 / 指派人 / 狀態 / 截止日)+ 點標題連結開有 URL 的 modal + 幾何(modal ∩ 面板 = ∅、遮罩 = 舞台)
 *      + Esc 分區(焦點在 agent 內按 Esc 不得跨區關掉舞台的 modal;對照組:焦點在 modal 內 Esc 該關)
 *   S2 header 一行標題 + 垃圾桶 icon-only 在 actions slot;footer 只有取消 / 儲存,儲存 primary 且最右
 *   S3 四個 Field(標題 / 指派人 / 狀態 / 截止日)存檔 → 清單那一列更新(含截止日欄);存檔成功跳 Toast「任務已儲存」(2026-10-07,
 *      form-validation.spec.md「Submit 成功宣告」—— user 2026-10-01 逐字「…然後送出成功跳提示」,文案 AI 擬)
 *   S4 新增任務(toolbar primary、有 URL)→ 儲存一開始就可按(form-validation.spec.md「Submit Button 狀態」新建不看填了沒、填對沒,一律 enabled);
 *      標題空白按儲存 → 對話框留著、標題欄出錯誤「標題必填」;填了再存 → 清單多一列;跳 Toast「任務已建立」
 *      (2026-10-28 稽核 H10:原本斷言「標題空白時儲存停用」,等於用閘把違反 form-validation 的寫法鎖死)
 *   S5 刪除 → 沒有 URL 的確認框(primary danger)擋住代理、置中於整個模擬視窗;取消恢復並存;確認 → 清單少一列
 *   S6 tab 與背景位置模式:代理連結「我的任務」→ 切 tab、清單篩成自己的;再點任務 → modal 背景是「我的任務」;
 *      重新整理 = 直接以任務網址進入 → 背景是預設的「所有任務」;上一頁 / 下一頁維持
 *   S7 session:歷史列多個 session、當前有標記、可切換、「+」新 session 空狀態、送出後才進歷史、切回內容仍在
 *   殘留抑制(2026-10-07 根因;lib/overlay-coexistence.ts `inertOutside`):S5 兩個對話框一起關掉後、S7 歷史浮層用完後,
 *     清單連結不得還在 `inert` / `aria-hidden` 底下,整份文件 0 個 `[inert]`(舊碼:並存鎖與 Radix 共用一份計數 → `<main>` 永遠 inert);
 *     並存對話框開著時(S5 取消確認框之後),頁面上每個**不在控件裡**的 `[aria-live]`(Toast 區、DS 播報區)都不得在 `inert` 底下(播報照常念),
 *     清單連結則必須在 `inert` 底下(宿主仍被擋)。控件裡的播報區(例:欄位內常駐的「已移除」)跟著被擋住的控件一起 inert,不算靜音;
 *     「被蓋住的宿主不得留下可聚焦控件」由 S9 與 scripts/gates/browser/app-shell-layout-invariant.mjs(S10 宿主不可操作)守。
 *   S8 關 agent → 遮罩仍在(根因錨:入口鈕 Dock 的 pointer-events-none 全舞台圖層曾被當成洞,遮罩整張被挖空)
 *   S10 入口鈕拖去貼邊再拖回家 → 遮罩只有一個洞、洞心 = 鈕心(2026-09-09 user 抓「當我把 fab推到邊緣去變成小fab之後又再拖回原本的地方,會在遮罩上挖出另一個圓形的洞？」:
 *       洞是飛回家的 250ms 過渡途中那一幀算的,過渡結束沒人重算 —— AD59)
 *   S11 遮罩在時右鍵入口鈕 → 選單留著、並存對話框不關、遮罩仍在(2026-09-09 user 抓「而且為何在遮罩上的fab不管大小被右鍵點擊都無法正常反應？？？」:portal 出去的右鍵選單
 *       被並存守衛當成 focus-outside → 對話框關、遮罩卸載、選單跟著卸載 —— AD59)
 *   S9 浮層態:工具列可點、宿主被抑制、浮層寬 = 寬度紀錄(沒調過 = 初始 400)、右貼齊、另一側至少留 48、上一頁 / 下一頁不收合 agent;
 *      **agent 點有 URL 的 modal → agent 收成入口鈕、
 *      modal 顯露可操作、焦點在 modal**(2026-09-09 user 推翻「抽屜保持開啟」);入口鈕重開 → 抽屜蓋回、modal 在後方被抑制、
 *      草稿還在;× → modal 顯露;agent 點「我的任務」→ 收成入口鈕、tab 切換、焦點交給舞台 main
 * `--static=<dir>`:讀哪個 storybook build(預設 storybook-static;並行工作者用自己的 build 目錄)
 * `--shots=<dir>`:存截圖(1440 並排開 modal / 900 浮層前 / 浮層收成入口鈕後)
 * `--slow-close=<ms>`:把歷史浮層的收起動畫拉長到 <ms>(造出「慢機器上收起動畫還沒播完」;M32 第四問「它在機器慢的時候還會綠嗎」的對照組)。
 *   數對話框 / 浮層之前一律等收起中的那一個**本身**卸載(`closingGone`、`history()` 的 detached 等待),不靠固定睡眠 ——
 *   2026-11-27 PR #174 CI [1440px] S14 假紅:S6 收尾按 Esc 關掉的歷史浮層在 300ms + 送出訊息之後還在淡出,beforeShow 數到 2 個對話框。
 *   兩面對照(實跑):舊寫法加 `--slow-close=1500` 重現同一行紅(beforeShow 2 → restored 1);新寫法加不加都綠。
 *   S12 遮罩在時滑鼠點右鍵選單的選項 → 選項執行、對話框不關、遮罩仍在(2026-09-10 user 抓「我在開啟dialog時,點擊 agent fab的右鍵再點擊展開後的選單選項,並無法執行選項,而是會直接關閉當前開啟的dialog」:
 *       守衛只認開著時的 aria-controls,選單關閉中 Radix 還焦點給選單容器那一次被當成框外;鍵盤 Enter 是對照)
 *   S13 歷史浮層開著時宿主不經指標收起面板(keep-mounted display:none)→ 浮層關了、焦點不在裡面、再開面板浮層仍關、再點標題開在觸發鈕下方
 *   S14 條 F「原分頁離開宿主後返回」:合成 pageshow(persisted:true)→ 代理關回、宿主畫面不動、重開是新對話;persisted:false 必不動(2026-09-29)
 *   S15 未存檔的修改 → 離開前先確認(story UnsavedChangesGuard,並排 + 浮層):取消留在原地、確認才前往;沒有修改時連結直接走(2026-09-29)
 *       (AD68 產品側變體:portal 浮層對 0×0 錨點只會定位到 (0,8) 還搶焦點;修法 = 觸發鈕失去版面就關)
 *   S16 觸控(pointerType=touch):並存對話框開著、agent 關著時 tap 入口鈕 → agent 開、對話框留著;900 浮層開在對話框上時 tap 留白處 → 只關面板
 *       (2026-11-28 下游回報:Radix 對觸控延到 click 才判框外,那時入口鈕 / 代理遮罩已卸載,舊守衛 contains 判成框外;修前 build 兩格皆紅)
 * `--selftest`:對照組 —— 把 S8 的洞判準餵舊 build 實測抓到的壞形狀(當時是 clip-path;2026-12-09 起洞的形狀住在遮罩命中層的 path,同一套格式),必須紅。
 *
 * 開 story(2026-09-25 起):lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)——
 *   Storybook 回報這則 story 渲染完成(含 play)+ render-health + 代理面板本身 + 版面連續 10 影格靜止,之後才開始量。
 *   取代原本的「load + 等面板(逾時被 catch 吞掉)+ 固定睡 500ms」:面板沒出現時舊寫法會一路跑下去,
 *   把「story 沒載起來」判成 A0「面板一開始就在」失敗(產品裁決)。現在 story 開不起來 = 儀器失效:
 *   點名 story 與寬度、附同源 404,exit 1(不用 2:lib/gate-selftest-meta.mjs 在 2026-09-25 修正前把 exit 2 讀成「環境起不來 → 略過」,沒量到會被 meta-test 當成綠),不是產品裁決、也不會印「全部通過」。
 *   流程中(story 開好之後)的固定等待都是**互動之後**的過渡等待,各 helper 旁註明等的是什麼。
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { join, dirname, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { closeBrowserBetweenRounds, launchBrowser, openStory, StoryRenderInstrumentError, requireStorybookBuild, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { maskClipGeometry } from '../../lib/clip-path-shape.mjs'
import { PNG } from 'pngjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const staticArg = arg('static')
const STATIC = staticArg ? (isAbsolute(staticArg) ? staticArg : join(process.cwd(), staticArg)) : join(REPO, 'storybook-static')
const SHOTS = arg('shots')
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const SLOW_CLOSE = Number(arg('slow-close') ?? 0)

const TASKS_URL = '/projects/8821/tasks'
const MINE_URL = '/projects/8821/tasks/mine'
const TASK_4821 = '/projects/8821/tasks/4821'

/**
 * 解析 CoexistenceMask 的形狀:外框 + 洞,回傳每一塊的外接框(第一個是外框,其餘是洞;圓洞算成外接方框)。
 * 2026-12-03(BL-215)起一筆畫(外框與所有洞連成一圈);2026-12-09 起遮罩不再用 clip-path,同一個一筆畫住在遮罩命中層
 * `svg[data-coexistence-mask-hit]` 的 path(lib/overlay-mask-geometry.ts `maskShape` 的 `hitPath`,與 mask-image 畫法同一支算的),解析交給
 * scripts/lib/clip-path-shape.mjs `maskClipGeometry`(並存對話框閘同一支;舊的「外框一段、每個洞各一段」也認,selftest 的舊壞值照用)。
 * 面積以外接框計(只用來守「洞不得整張挖空」這條上限,略高估無妨)。
 */
export function maskSubpaths(clip) {
  const g = maskClipGeometry(clip)
  if (!g.parsed || !g.outer) return []
  return [g.outer, ...g.holes].map((b) => ({ x: b.l, y: b.t, w: b.r - b.l, h: b.b - b.t, cx: (b.l + b.r) / 2, cy: (b.t + b.b) / 2 }))
}
export function maskHoleRatio(clip) {
  const rects = maskSubpaths(clip)
  if (rects.length === 0) return { outer: 0, holes: 0, ratio: NaN }
  const outer = rects[0].w * rects[0].h
  const holes = rects.slice(1).reduce((sum, r) => sum + r.w * r.h, 0)
  return { outer, holes, ratio: outer ? holes / outer : NaN }
}
/** 洞面積不得超過遮罩的 5%(入口鈕的洞 40×40 ≈ 0.2%;整張被挖空 = 100%)。 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「壞掉時整張被挖空(100%);門檻 0.05,在兩者之間」
const MASK_HOLE_MAX_RATIO = 0.05
/** S10 判定:遮罩恰有一個洞,且洞心與鈕心(相對遮罩座標)相距 ≤ tol px。 */
export function holeFollowsButton(clip, btnCenter, tol = 2) {
  const holes = maskSubpaths(clip).slice(1)
  if (holes.length !== 1) return { ok: false, holes: holes.length }
  const d = Math.hypot(holes[0].cx - btnCenter.x, holes[0].cy - btnCenter.y)
  return { ok: d <= tol, holes: 1, d: Math.round(d * 10) / 10, hole: [Math.round(holes[0].cx), Math.round(holes[0].cy)], btn: [Math.round(btnCenter.x), Math.round(btnCenter.y)] }
}
/** S11 判定:右鍵後選單在、並存對話框仍恰一個、遮罩仍在。 */
export const menuSurvives = (st) => !!st && st.menu === true && st.dialogs === 1 && st.mask === true
/** S12 判定:滑鼠點選單項後 —— 選項執行(鈕移位)、選單關了、並存對話框仍恰一個、遮罩仍在。 */
export const menuItemActionKeepsDialog = (st) => !!st && st.moved === true && st.menu === false && st.dialogs === 1 && st.mask === true
/** S16 判定:點之前對話框恰一個、agent 關著、入口鈕在;點之後 agent 開了、對話框仍恰一個(入口鈕被換成面板不算點到框外)。 */
export const touchPressKeepsDialog = (st) => !!st?.before && !!st?.after && st.before.dialogs === 1 && st.before.panelOpen === false && st.before.fab === true && st.after.panelOpen === true && st.after.dialogs === 1
/** S13 判定:歷史浮層開著時宿主不經指標把面板收起(display:none)→ 浮層關了、焦點不在浮層裡、面板再開時浮層仍關著、再點標題能正常開在觸發鈕下方(不是 (0,8))。 */
export const popoverFollowsHiddenAnchor = (st) => !!st && st.popoverAfterHide === 0 && st.focusInPopover === false && st.popoverAfterReopen === 0 && st.reopenedAtTrigger === true

/** 殘留抑制判定:沒有對話框開著時,清單連結不在 inert / aria-hidden 底下,且整份文件 0 個 [inert]。 */
export const noResidualSuppression = (st) => !!st && st.dialogs === 0 && st.hostUnder === false && Array.isArray(st.inert) && st.inert.length === 0
/** 並存時播報區判定:並存對話框開著(≥ 1)、宿主(清單連結)被擋在 inert 底下、而且沒有任何 [aria-live] 在 inert 底下。 */
export const liveRegionsAudible = (st) => !!st && st.dialogs >= 1 && st.hostBlocked === true && Array.isArray(st.silencedLive) && st.silencedLive.length === 0
/** S0 W2:第一個 tab 的字左緣與標題左緣差 ≤ 1px(量字,不量 tab 盒子 —— 盒子左邊多一個焦點框的位置,tabs.spec.md「焦點框不壓字」);量不到(NaN)= 紅。 */
export const tabTextAlignsTitle = ({ tabTextLeft, titleLeft }) => Number.isFinite(tabTextLeft) && Number.isFinite(titleLeft) && Math.abs(tabTextLeft - titleLeft) <= 1

if (process.argv.includes('--selftest')) {
  // 對照組:舊 build 2026-09-09 實測抓到的壞值(洞 = 外框)必須紅;修好後的值(只有入口鈕的洞)必須綠
  const bad = maskHoleRatio('path(evenodd, "M 0 0 H 1406 V 640 H 0 Z M 0 0 H 1406 V 640 H 0 Z")')
  const good = maskHoleRatio('path(evenodd, "M 0 0 H 1406 V 639 H 0 Z M 1350 583 H 1390 V 623 H 1350 Z")')
  const none = maskHoleRatio('path(evenodd, "M 0 0 H 1006 V 639 H 0 Z")')
  // 圓洞(2026-09-09 之後的真實輸出:四段 A 弧線)外接框 40×40 也要算得出來
  const round = maskHoleRatio("path(evenodd, 'M0 0H1406V639H0ZM1370 583H1370A20 20 0 0 1 1390 603V603A20 20 0 0 1 1370 623H1370A20 20 0 0 1 1350 603V603A20 20 0 0 1 1370 583Z')")
  const ok = bad.ratio > MASK_HOLE_MAX_RATIO && good.ratio <= MASK_HOLE_MAX_RATIO && none.ratio === 0 && Math.abs(round.holes - 1600) < 1
  console.log(`${ok ? '✓' : '✗'} selftest:壞 clip(洞 = 外框)ratio=${bad.ratio.toFixed(3)} 判紅;好 clip ratio=${good.ratio.toFixed(4)} 判綠;無洞 ratio=${none.ratio};圓洞外接框 ${round.holes}`)
  // S10 對照組:2026-09-09 實測的壞值 —— 拖回家後洞心停在 (1364.5, 766)、鈕心在 (1387, 847)→ 必紅;洞心 = 鈕心 → 綠;兩個洞 → 紅
  const roundAt = (cx, cy) => `M${cx - 20} ${cy - 20}H${cx - 20}A20 20 0 0 1 ${cx} ${cy - 20}V${cy - 20}A20 20 0 0 1 ${cx + 20} ${cy}H${cx + 20}A20 20 0 0 1 ${cx} ${cy + 20}V${cy + 20}A20 20 0 0 1 ${cx - 20} ${cy}Z`
  const stale = holeFollowsButton(`path(evenodd, "M0 0H1406V900H0Z${roundAt(1364.5, 766)}")`, { x: 1387, y: 847 })
  const fresh = holeFollowsButton(`path(evenodd, "M0 0H1406V900H0Z${roundAt(1387, 847)}")`, { x: 1387, y: 847 })
  const twoHoles = holeFollowsButton(`path(evenodd, "M0 0H1406V900H0Z${roundAt(1364.5, 766)}${roundAt(1387, 847)}")`, { x: 1387, y: 847 })
  // 一筆畫(2026-12-03 起的真實輸出格式):同一個圓洞要解析得出來、跟得上鈕心;壞值(洞心停在半路)照樣紅
  const keyAt = (cx, cy) => `path(evenodd, 'M0 0H1406V900H0V${cy - 20}H${cx}H${cx}A20 20 0 0 1 ${cx + 20} ${cy}V${cy}A20 20 0 0 1 ${cx} ${cy + 20}H${cx}A20 20 0 0 1 ${cx - 20} ${cy}V${cy}A20 20 0 0 1 ${cx} ${cy - 20}H0Z')`
  const keyFresh = holeFollowsButton(keyAt(1387, 847), { x: 1387, y: 847 })
  const keyStale = holeFollowsButton(keyAt(1364.5, 766), { x: 1387, y: 847 })
  const keyRatio = maskHoleRatio(keyAt(1387, 847))
  const keyOk = keyFresh.ok && !keyStale.ok && Math.abs(keyRatio.holes - 1600) < 1
  console.log(`${keyOk ? '✓' : '✗'} selftest:一筆畫格式 —— 洞心 = 鈕心判綠、洞心停在半路判紅、圓洞外接框 ${keyRatio.holes}`)
  // 命中層(2026-12-09 起的真實讀法:遮罩不再用 clip-path,洞住在 svg[data-coexistence-mask-hit] 的 path,裸 path data、沒有零長度線段)
  const hitAt = (cx, cy) => `M0 0H1406V900H0V${cy - 20}H${cx}A20 20 0 0 1 ${cx + 20} ${cy}A20 20 0 0 1 ${cx} ${cy + 20}A20 20 0 0 1 ${cx - 20} ${cy}A20 20 0 0 1 ${cx} ${cy - 20}H0Z`
  const hitRatio = maskHoleRatio(hitAt(1387, 847))
  const hitOk = holeFollowsButton(hitAt(1387, 847), { x: 1387, y: 847 }).ok && !holeFollowsButton(hitAt(1364.5, 766), { x: 1387, y: 847 }).ok
    && Math.abs(hitRatio.holes - 1600) < 1
  console.log(`${hitOk ? '✓' : '✗'} selftest:命中層格式 —— 洞心 = 鈕心判綠、洞心停在半路判紅、圓洞外接框 ${hitRatio.holes}`)

  // S11 對照組:選單消失 / 對話框關掉 / 遮罩沒了 → 都必紅
  const s11 = menuSurvives({ menu: true, dialogs: 1, mask: true }) && !menuSurvives({ menu: false, dialogs: 1, mask: true }) && !menuSurvives({ menu: true, dialogs: 0, mask: false }) && !menuSurvives(null)
  // S12 對照組:2026-09-10 實測的壞值 —— 選項有執行(鈕移位)但對話框關了、遮罩沒了 → 必紅;鈕沒移位(選項沒執行)→ 紅;全對 → 綠
  const s12 = menuItemActionKeepsDialog({ moved: true, menu: false, dialogs: 1, mask: true }) && !menuItemActionKeepsDialog({ moved: true, menu: false, dialogs: 0, mask: false }) && !menuItemActionKeepsDialog({ moved: false, menu: false, dialogs: 1, mask: true }) && !menuItemActionKeepsDialog({ moved: true, menu: true, dialogs: 1, mask: true }) && !menuItemActionKeepsDialog(null)
  // S13 對照組:2026-09-10 實測的壞值 —— 面板收起後浮層還在 (0,8) 且焦點留在搜尋框 → 必紅;全對 → 綠
  const s13 = popoverFollowsHiddenAnchor({ popoverAfterHide: 0, focusInPopover: false, popoverAfterReopen: 0, reopenedAtTrigger: true }) && !popoverFollowsHiddenAnchor({ popoverAfterHide: 1, focusInPopover: true, popoverAfterReopen: 1, reopenedAtTrigger: true }) && !popoverFollowsHiddenAnchor({ popoverAfterHide: 0, focusInPopover: false, popoverAfterReopen: 0, reopenedAtTrigger: false }) && !popoverFollowsHiddenAnchor(null)
  // 殘留抑制對照組:2026-10-07 實測的壞值 —— 兩個對話框都關了,舞台仍 inert(#demo-stage-main、#storybook-docs)→ 必紅;
  // 留下的是 aria-hidden(反向解鎖順序)→ 必紅;對話框還開著時不得判綠;乾淨 → 綠
  const s14 = noResidualSuppression({ dialogs: 0, hostUnder: false, inert: [] })
    && !noResidualSuppression({ dialogs: 0, hostUnder: true, inert: ['#demo-stage-main', '#storybook-docs'] })
    && !noResidualSuppression({ dialogs: 0, hostUnder: true, inert: [] })
    && !noResidualSuppression({ dialogs: 1, hostUnder: false, inert: [] })
  // 播報區對照組:舊碼(suppressOthers 不保留 [aria-live])Toast 與欄位播報區在 inert 底下 → 必紅;宿主沒被擋 → 紅;沒有對話框 → 紅;正確 → 綠
  const s15 = liveRegionsAudible({ dialogs: 1, hostBlocked: true, silencedLive: [] })
    && !liveRegionsAudible({ dialogs: 1, hostBlocked: true, silencedLive: ['section[aria-label=Notifications]', 'span[role=status]'] })
    && !liveRegionsAudible({ dialogs: 1, hostBlocked: false, silencedLive: [] })
    && !liveRegionsAudible({ dialogs: 0, hostBlocked: true, silencedLive: [] })
  // S0 W2 對照組(2026-11-27):字對齊標題 → 綠;字往右推偏 4px(焦點框位置補了內距卻沒借回)→ 紅;字往左偏 4px(借了沒補)→ 紅;
  // 量不到 → 紅。(CI 47c9eb64 的紅是舊量法量 tab 盒子:補內距並借回後,盒子左緣本來就在字左邊 4px)
  const w2 = tabTextAlignsTitle({ tabTextLeft: 256, titleLeft: 256 })
    && !tabTextAlignsTitle({ tabTextLeft: 260, titleLeft: 256 })
    && !tabTextAlignsTitle({ tabTextLeft: 252, titleLeft: 256 })
    && !tabTextAlignsTitle({ tabTextLeft: NaN, titleLeft: 256 })
  // S16 對照組(2026-11-28):修前 build 實量 —— 觸控點入口鈕後 agent 開了、對話框 0 個 → 必紅;點之前 agent 本來就開著 / 對話框本來就沒開 → 紅(沒量到題目);全對 → 綠
  const before = { dialogs: 1, panelOpen: false, fab: true }
  const s16 = touchPressKeepsDialog({ before, after: { dialogs: 1, panelOpen: true } })
    && !touchPressKeepsDialog({ before, after: { dialogs: 0, panelOpen: true } })
    && !touchPressKeepsDialog({ before: { ...before, panelOpen: true }, after: { dialogs: 1, panelOpen: true } })
    && !touchPressKeepsDialog({ before: { ...before, dialogs: 0 }, after: { dialogs: 0, panelOpen: true } })
    && !touchPressKeepsDialog(null)
  const ok2 = !stale.ok && fresh.ok && !twoHoles.ok && s11 && s12 && s13 && s14 && s15 && w2 && s16
  console.log(`${ok2 ? '✓' : '✗'} selftest:S10 舊洞(距 ${stale.d}px)判紅、洞心 = 鈕心判綠、兩個洞判紅;S11 選單消失 / 對話框關 / 遮罩沒了判紅;S12 對話框關 / 選項沒執行 / 選單沒關判紅;S13 浮層留在 (0,8) / 再開不在觸發鈕下判紅;殘留 inert / aria-hidden / 對話框未關判紅;播報區被靜音 / 宿主沒被擋 / 沒有對話框判紅;S0 W2 字往右 / 往左偏 4px、量不到判紅;S16 點入口鈕後對話框被關 / 點之前 agent 已開 / 對話框沒開判紅`)
  process.exit(ok && ok2 && keyOk && hitOk ? 0 : 1)
}

// (靜態)示範原始碼不得對 <DialogContent> 傳 inline style 覆蓋位置(left / top / transform / inset):
// 置中是 Dialog 的事(dialog.tsx `inset-0 m-auto` 以 portalContainer 為準),
// 消費端手算位置 = 這次 2026-09-09 確認框跑到舞台中心的根因。
{
  const src = readFileSync(join(REPO, 'packages/design-system/src/components/AgentPanel/agent-panel.stories.tsx'), 'utf8')
  const bad = [...src.matchAll(/<DialogContent\b[^>]*?\bstyle=\{[^}]*\b(left|top|transform|inset)\b/gs)].map((m) => m[0].slice(0, 80))
  if (bad.length) { console.error(`✗ 示範對 <DialogContent> 傳 inline 位置樣式(置中是 Dialog 的事):${bad.join(' | ')}`); process.exit(1) }
  console.log('✓ 靜態:示範沒有對 <DialogContent> 傳 inline 位置樣式(置中由 DS Dialog 決定)')
}
requireStorybookBuild(join(STATIC, 'index.json'), '先 build storybook(或用 --static=<dir> 指定)')
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
// index.json 也讀同一份快照,讓「找到的 story id」與「實際服務的建置」是同一份
const index = JSON.parse(readFileSync(join(server.snapshot?.dir ?? STATIC, 'index.json'), 'utf8'))
const id = Object.values(index.entries).find((e) => e.type === 'story' && /agentpanel/i.test(e.id) && /url-registry-demo/.test(e.id))?.id
if (!id) { console.error('找不到 UrlRegistryDemo story'); await server.stop(); process.exit(2) }

// 幾何:對話框不與常駐區相交、遮罩 = 舞台矩形、常駐區中心可點、對話框置中於舞台
const GEO = `(() => {
  const mask = document.querySelector('[data-coexistence-mask]:not([data-agent-panel-scrim])')
  const dialog = [...document.querySelectorAll('[role="dialog"]')].find((d) => !d.querySelector('[data-coexistence-mask]:not([data-agent-panel-scrim])')) || document.querySelector('[role="dialog"]')
  const panel = document.querySelector('[role="complementary"]')
  if (!mask || !dialog || !panel) return { missing: { mask: !mask, dialog: !dialog, panel: !panel } }
  const stage = mask.parentElement.closest(':not([data-overlay-host])') // 遮罩住在不佔版面的殼裡(lib/overlay-order.ts),舞台是殼的父層
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }
  const D = R(dialog), M = R(mask), P = R(panel), S = R(stage)
  const intersects = !(D.r <= P.l + 0.5 || D.l >= P.r - 0.5 || D.b <= P.t + 0.5 || D.t >= P.b - 0.5)
  const eq = (a, b) => Math.abs(a - b) <= 1
  const cx = (P.l + P.r) / 2, cy = (P.t + P.b) / 2
  const hit = document.elementFromPoint(cx, cy)
  const centered = Math.abs((D.l + D.r) / 2 - (S.l + S.r) / 2) <= 1
  return { intersects, maskEqStage: eq(M.l, S.l) && eq(M.r, S.r) && eq(M.t, S.t) && eq(M.b, S.b), panelHit: !!hit && panel.contains(hit), centered, D, M, P, S }
})()`

// 舞台形狀(S0):header / tabs / toolbar / 表格 的結構、間距、對齊、a11y 一次量完
const SHAPE = `(() => {
  const px = (v) => Number.parseFloat(v) || 0
  const R = (e) => e.getBoundingClientRect()
  const root = getComputedStyle(document.documentElement)
  const tight = px(root.getPropertyValue('--layout-space-tight'))
  const loose = px(root.getPropertyValue('--layout-space-loose'))
  const header = document.querySelector('header')
  const h1 = header?.querySelector('h1')
  const tablist = document.querySelector('[role="tablist"]')
  const tabs = tablist ? [...tablist.querySelectorAll('[role="tab"]')] : []
  const selected = tabs.find((t) => t.getAttribute('aria-selected') === 'true')
  // Radix 把上一個 tab 的 panel 留在 DOM(hidden、無子節點),要挑目前顯示的那個
  const panel = document.querySelector('[role="tabpanel"]:not([hidden])')
  const toolbar = document.querySelector('[data-demo-toolbar]')
  const search = toolbar?.querySelector('input')
  const newBtn = document.querySelector('#demo-new-task')
  const toolbarButtons = toolbar ? [...toolbar.querySelectorAll('button')] : []
  const table = document.querySelector('[role="table"], [role="grid"]')
  const headerCells = [...document.querySelectorAll('[role="columnheader"]')]
  const titleHeader = headerCells.find((c) => c.textContent?.trim() === '標題')
  // 表頭「標題」的文字盒(最深的、文字就是「標題」的元素)
  const deepest = (el) => { let n = el; while (n && n.children.length === 1 && n.children[0].textContent?.trim() === n.textContent?.trim()) n = n.children[0]; return n }
  const titleText = titleHeader ? deepest(titleHeader) : null
  const link = document.querySelector('[role="row"] a[href$="/tasks/4821"]')
  const textLeft = (el) => { if (!el) return NaN; const range = document.createRange(); range.selectNodeContents(el); const r = range.getBoundingClientRect(); return r.left }
  return {
    h1: h1?.textContent?.trim(), h1Tag: h1?.tagName,
    headerBorder: header ? px(getComputedStyle(header).borderBottomWidth) : NaN,
    tablistBorder: tablist ? px(getComputedStyle(tablist).borderBottomWidth) : NaN,
    tabs: tabs.map((t) => t.textContent?.trim()), selected: selected?.textContent?.trim(),
    tabControlsPanel: !!selected && !!panel && selected.getAttribute('aria-controls') === panel.id && panel.getAttribute('aria-labelledby') === selected.id,
    // W2 量第一個 tab 的**內容**(字)左緣,不量 tab 盒子:2026-11-27 起 tab 左右各有一個焦點框的位置(4px)、第一個 tab 往外借回
    //(tabs.tsx TABS_FOCUS_ROOM_PX;tabs.spec.md「焦點框不壓字」),盒子左緣本來就在字左邊 4px。判定在 tabTextAlignsTitle(selftest 有兩面)
    firstTabTextLeft: tabs[0] ? textLeft(tabs[0]) : NaN, h1Left: h1 ? R(h1).left : NaN,
    panelFlushUnderTabs: !!panel && !!tablist && Math.abs(R(panel).top - R(tablist).bottom) <= 1,
    // 間距 owner = toolbar 自帶 py-tight(WithBulkActions 同款):toolbar 上緣貼 TabsList、下緣貼表格,py 就是那兩段 tight
    toolbarPadTop: toolbar ? px(getComputedStyle(toolbar).paddingTop) : NaN,
    toolbarPadBottom: toolbar ? px(getComputedStyle(toolbar).paddingBottom) : NaN,
    toolbarFlushTabs: !!toolbar && !!tablist && Math.abs(R(toolbar).top - R(tablist).bottom) <= 1,
    tableFlushToolbar: !!toolbar && !!table && Math.abs(R(table).top - R(toolbar).bottom) <= 1,
    tight, loose,
    newBtnInToolbar: !!newBtn && !!toolbar && toolbar.contains(newBtn),
    newBtnAboveTable: !!newBtn && !!table && R(newBtn).bottom <= R(table).top + 0.5,
    newBtnRightmost: !!newBtn && toolbarButtons.every((b) => R(b).right <= R(newBtn).right + 0.5),
    newBtnRightEqTableRight: !!newBtn && !!table && Math.abs(R(newBtn).right - R(table).right) <= 1,
    newBtnRightEqH1Right: !!newBtn && !!h1 && Math.abs(R(newBtn).right - R(h1).right) <= 1,
    newBtnBg: newBtn ? getComputedStyle(newBtn).backgroundColor : null,
    searchBg: search ? getComputedStyle(search).backgroundColor : null,
    tableLabel: table?.getAttribute('aria-label'),
    linkIsAnchor: !!link && link.tagName === 'A',
    linkLeft: textLeft(link), titleHeaderLeft: textLeft(titleText),
    headers: headerCells.map((c) => c.textContent?.trim()),
  }
})()`

const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' | ' + detail : ''}`) }

function bind(page) {
  const $ = (sel) => page.evaluate((s) => !!document.querySelector(s), sel)
  const location = () => page.evaluate(() => { const el = document.querySelector('#demo-location'); return el ? (el.value ?? el.textContent ?? '') : '' })
  const selectedTab = () => page.evaluate(() => document.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim() ?? '')
  /**
   * 收起中的對話框 / 浮層(Radix Presence 播收起動畫期間仍掛著、`data-state="closed"`)全部卸載才回(2026-11-27,PR #174 CI [1440px] S14 假紅;檔頭 --slow-close)。
   * 數「現在有幾個對話框」之前一律先等這一步:固定睡眠在慢機器上會數到還在淡出的那一個(M32 第四問)。
   * 等不到(3 秒)照樣往下數 —— 收不掉的那一個會被算進去、由該格判紅(那是量到了的產品結果,不是沒量到)。
   * 選單(S12「選單關了沒」)是同一個盲點,一起等。
   */
  const closingGone = () => page.waitForFunction(() => !document.querySelector('[role="dialog"][data-state="closed"], [role="menu"][data-state="closed"]'), null, { timeout: 3000, polling: 'raf' }).then(() => true, () => false)
  const dialogs = async () => { await closingGone(); return page.evaluate(() => document.querySelectorAll('[role="dialog"]').length) }
  /** 對話框身分(名稱 + 開合狀態),只放進 detail 供判讀「多出來的是哪一個」 */
  const dialogNames = () => page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].map((d) => `${d.getAttribute('aria-label') || d.querySelector('h2')?.textContent?.trim() || '?'}:${d.getAttribute('data-state') ?? ''}`))
  const panelInput = () => page.evaluate(() => { const p = document.querySelector('[role="complementary"]'); const i = p?.querySelector('textarea, input'); return i ? { value: i.value, inert: !!p.closest('[inert]') || p.getAttribute('aria-hidden') === 'true' } : null })
  const panelOpen = () => page.evaluate(() => { const p = document.querySelector('[role="complementary"]'); return !!p && getComputedStyle(p).display !== 'none' && p.getBoundingClientRect().width > 0 })
  // 等打字觸發的受控輸入 state 提交(React commit)後再讀值
  const typeIntoPanel = async (text) => { await page.evaluate(() => { document.querySelector('[role="complementary"]')?.querySelector('textarea, input')?.focus() }); await page.keyboard.type(text); await untilSettled(page) }
  // 等點擊引發的開合過渡走完(面板 / 對話框 --motion-duration-surface 250ms、浮層 --motion-duration-overlay 150ms)與示範路由更新後再量
  const click = async (sel) => { await page.click(sel); await untilSettled(page) }
  const rows = () => page.evaluate(() => [...document.querySelectorAll('[role="row"] a[href*="/tasks/"]')].map((a) => a.closest('[role="row"]')?.textContent ?? ''))
  const panelTitle = () => page.evaluate(() => document.querySelector('[role="complementary"] button[aria-haspopup="dialog"]')?.textContent?.trim() ?? '')
  /** 殘留抑制量測:對話框數、清單連結是否在 inert / aria-hidden 底下、整份文件的 [inert] 清單。 */
  const suppressionNow = () => page.evaluate(() => {
    const d = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.getAttribute('role') ? `[role=${el.getAttribute('role')}]` : ''))
    const link = document.querySelector('[role="row"] a[href*="/tasks/"]')
    return { dialogs: document.querySelectorAll('[role="dialog"]').length, hostUnder: link ? !!link.closest('[inert], [aria-hidden="true"]') : null, inert: [...document.querySelectorAll('[inert]')].map(d) }
  })
  // 兩支都數對話框:先等收起中的那一個卸載(closingGone,同 dialogs)
  const suppression = async () => { await closingGone(); return suppressionNow() }
  /** 並存時播報區量測:對話框數、清單連結是否被 inert 擋住、哪些 [aria-live] 在 inert 底下。 */
  const liveAuditNow = () => page.evaluate(() => {
    const d = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.getAttribute('role') ? `[role=${el.getAttribute('role')}]` : '') + (el.getAttribute('aria-label') ? `[aria-label=${el.getAttribute('aria-label').slice(0, 24)}]` : ''))
    const link = document.querySelector('[role="row"] a[href*="/tasks/"]')
    // 播報區是否屬於某個控件:祖先(到 body 為止)可聚焦(tabIndex ≥ 0 或帶 tabindex)或是互動角色 → 屬於該控件,不列入「應該念得到」
    const ROLES = ['button', 'link', 'combobox', 'textbox', 'searchbox', 'listbox', 'option', 'menuitem', 'checkbox', 'radio', 'switch', 'tab', 'slider', 'spinbutton', 'gridcell', 'treeitem']
    const inControl = (el) => { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) { if (n.tabIndex >= 0 || n.hasAttribute('tabindex') || ROLES.includes(n.getAttribute('role') ?? '')) return true } return false }
    const live = [...document.querySelectorAll('[aria-live]')].filter((el) => !inControl(el))
    return { dialogs: document.querySelectorAll('[role="dialog"]').length, hostBlocked: link ? !!link.closest('[inert]') : null, live: live.length, silencedLive: live.filter((el) => el.closest('[inert]')).map(d) }
  })
  const liveAudit = async () => { await closingGone(); return liveAuditNow() }
  const inert = (sel) => page.evaluate((s) => { const el = document.querySelector(s); return el ? (!!el.closest('[inert]') || !!el.closest('[aria-hidden="true"]')) : null }, sel)
  const bg = (sel) => page.evaluate((s) => { const el = document.querySelector(s); return el ? getComputedStyle(el).backgroundColor : null }, sel)
  // 遮罩的洞住在命中層的 path(2026-12-09 BL-215 起;沒有洞 = 沒有命中層 → 'none');畫法另看 mask-image(S8 量像素)
  const mask = () => page.evaluate(() => { const m = document.querySelector('[data-coexistence-mask]:not([data-agent-panel-scrim])'); return m ? { shape: m.querySelector(':scope > svg[data-coexistence-mask-hit] > path')?.getAttribute('d') ?? 'none', maskImage: getComputedStyle(m).maskImage, clipPath: getComputedStyle(m).clipPath, bg: getComputedStyle(m).backgroundColor } : null })
  const alpha = (color) => { const m = /\/\s*([\d.]+)\)$/.exec(color ?? ''); return m ? Number(m[1]) : (/^rgba?\(/.test(color ?? '') ? (color.match(/[\d.]+/g)?.[3] ?? 1) : 0) }
  const shape = () => page.evaluate(SHAPE)
  /** 歷史浮層:開 → 讀列與當前標記 → 關(Esc)。 */
  const history = async () => {
    await click('[role="complementary"] button[aria-haspopup="dialog"]')
    const data = await page.evaluate(() => {
      const pop = document.querySelector('[role="dialog"][aria-label="歷史對話"]')
      const items = pop ? [...pop.querySelectorAll('[cmdk-item]')] : []
      return { open: !!pop, rows: items.map((i) => i.textContent?.trim() ?? ''), current: items.filter((i) => i.querySelector('[data-selected=""]')).map((i) => i.textContent?.trim() ?? '') }
    })
    // 等歷史浮層**本身**卸載(收起動畫播完)才往下,不用固定睡眠(舊:300ms —— 2026-11-27 PR #174 CI [1440px] S14 假紅:
    // 慢機器上 300ms + 送出一則訊息之後它還在淡出,下一步數到的對話框多一個;檔頭 --slow-close 兩面對照)。
    // 3 秒內沒卸載 = 量到了的產品結果(浮層收不掉),判紅。
    await page.keyboard.press('Escape')
    const gone = await page.waitForSelector('[role="dialog"][aria-label="歷史對話"]', { state: 'detached', timeout: 3000 }).then(() => true, () => false)
    if (!gone) check('歷史浮層按 Esc 後 3 秒內卸載', false, JSON.stringify(await dialogNames()))
    return data
  }
  const pickOption = async (comboSel, optionText) => {
    await click(comboSel)
    // 等選單關閉過渡與選中值寫回觸發點
    await page.click(`[role="option"]:has-text("${optionText}")`); await untilSettled(page)
  }
  const shot = async (name) => { if (SHOTS) { const file = join(SHOTS, name); await page.screenshot({ path: file, fullPage: false }); console.log(`  📷 ${file}`) } }
  return { $, location, selectedTab, closingGone, dialogs, dialogNames, panelInput, panelOpen, typeIntoPanel, click, rows, panelTitle, suppression, liveAudit, inert, bg, mask, alpha, shape, history, pickOption, shot }
}

/** story 開不起來的紀錄(儀器失效,不是產品裁決);結尾據此 exit 1。 */
const instrumentFails = []
/**
 * 開示範:回 { browser, page };story 開不起來回 null(已印出並記成儀器失效,呼叫端略過該寬度的量測)。
 * `--single-process` 沙箱:一個 browser 只能開一個 context → 每個寬度重開(launch-browser.mjs 註解)。
 */
async function openDemo(width, height = 900, storyId = id, { hasTouch = false } = {}) {
  const browser = await launchBrowser()
  // hasTouch:S16 用觸控 tap(pointerType=touch)—— 一個 browser 一個 context,所以只能在開頁時決定
  const page = await browser.newPage({ viewport: { width, height }, hasTouch })
  await installPendingTimerLedger(page, { currentDocument: true })
  try {
    // 渲染完成(含 play)+ render-health + 代理面板本身 + 版面連續 10 影格靜止:S0 一開場就量幾何,量的是穩態
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(storyId)}&viewMode=story`, {
      waitFor: '[role="complementary"]', settleFrames: 10, notFound: server.notFound,
    })
  } catch (error) {
    await closeBrowserBetweenRounds(browser)
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.log(`✗ [${width}px] ${error.message}`)
    instrumentFails.push({ width, detail: error.detail })
    return null
  }
  // 對照組(檔頭 --slow-close):只拉長歷史浮層的收起動畫;任務對話框不動(它收起期間遮罩照規格擋指標,拉長會連帶改變後面的點擊流程)
  if (SLOW_CLOSE > 0) await page.addStyleTag({ content: `[role="dialog"][aria-label="歷史對話"][data-state="closed"]{animation-duration:${SLOW_CLOSE}ms !important}` })
  return { browser, page }
}

// 以下流程裡散落的 300 / 400ms 固定等待(按 Esc、點歷史項、關面板、送出訊息之後)都是**互動之後**的過渡等待:
// 等對話框 / 浮層 / 面板的 exit 或 enter 過渡(--motion-duration-overlay 150ms、--motion-duration-surface 250ms)走完、
// 示範的 URL 登錄表更新網址列之後再量 —— 被等的元素在互動前就已在畫面上,不是「story 渲染好了沒」的代理。
for (const width of [1440, 1180]) {
  const opened = await openDemo(width)
  if (!opened) continue // 已記成儀器失效(沒量到),結尾 exit 1;不得把後面的斷言跑成產品失敗
  const { browser, page } = opened
  const W = `[${width}px]`
  const h = bind(page)

  check(`${W} A0 面板一開始就在(story 示範用)`, await h.$('[role="complementary"]'))
  await h.typeIntoPanel('hello')
  check(`${W} A 面板能打字`, (await h.panelInput())?.value === 'hello', JSON.stringify(await h.panelInput()))

  // ── S0 舞台 = AppShell 主內容 ──
  const s0 = await h.shape()
  check(`${W} S0 header:專案標題 h1「結帳流程改版」(PageHeader = ChromeHeader + tabsSlot)`, s0.h1 === '結帳流程改版' && s0.h1Tag === 'H1', JSON.stringify({ h1: s0.h1, tag: s0.h1Tag }))
  check(`${W} S0 tabs:所有任務 / 我的任務,預設選「所有任務」`, JSON.stringify(s0.tabs) === JSON.stringify(['所有任務', '我的任務']) && s0.selected === '所有任務', JSON.stringify({ tabs: s0.tabs, selected: s0.selected }))
  check(`${W} S0 W1:header 不畫 border-b(0)、TabsList 畫(1)—— 視覺同一條線`, s0.headerBorder === 0 && s0.tablistBorder === 1, JSON.stringify({ header: s0.headerBorder, tablist: s0.tablistBorder }))
  check(`${W} S0 W2:第一個 tab 的字左緣 = 標題左緣(px-loose 對齊)`, tabTextAlignsTitle({ tabTextLeft: s0.firstTabTextLeft, titleLeft: s0.h1Left }))
  check(`${W} S0 W4 / TabsContent mt-0:tabpanel 緊貼 TabsList 下緣`, s0.panelFlushUnderTabs)
  check(`${W} S0 a11y:tablist / tab / aria-selected;選中 tab 的 aria-controls 指向 tabpanel、tabpanel aria-labelledby 指回 tab`, s0.tabControlsPanel)
  check(`${W} S0 toolbar:「新增任務」在 toolbar 內、表格上方、業務層最右(action-bar §二 靠右對齊,primary 最右)`, s0.newBtnInToolbar && s0.newBtnAboveTable && s0.newBtnRightmost, JSON.stringify({ inToolbar: s0.newBtnInToolbar, above: s0.newBtnAboveTable, rightmost: s0.newBtnRightmost }))
  check(`${W} S0 toolbar:「新增任務」是 primary(底色 ≠ 搜尋框)、右緣與表格右緣、標題右緣三者齊(px-loose / mx-loose)`, s0.newBtnBg !== s0.searchBg && s0.newBtnRightEqTableRight && s0.newBtnRightEqH1Right, JSON.stringify({ btn: s0.newBtnBg, search: s0.searchBg, eqTable: s0.newBtnRightEqTableRight, eqH1: s0.newBtnRightEqH1Right }))
  check(`${W} S0 間距:toolbar 上緣貼 TabsList、下緣貼表格,toolbar 自帶 py = tight(${s0.tight})= tabs→toolbar、toolbar→table 兩段(layoutSpace 規則 2 / 3:toolbar↔table 直接功能依賴)`, s0.toolbarFlushTabs && s0.tableFlushToolbar && s0.toolbarPadTop === s0.tight && s0.toolbarPadBottom === s0.tight, JSON.stringify({ flushTabs: s0.toolbarFlushTabs, flushTable: s0.tableFlushToolbar, padTop: s0.toolbarPadTop, padBottom: s0.toolbarPadBottom, tight: s0.tight }))
  check(`${W} S0 C:標題欄是 <a> 連結,文字左緣 = 表頭「標題」文字左緣(DS url 欄同一支 LinkInput view;不是 Button link 的內距)`, s0.linkIsAnchor && Math.abs(s0.linkLeft - s0.titleHeaderLeft) <= 1, JSON.stringify({ isAnchor: s0.linkIsAnchor, linkLeft: s0.linkLeft, headerLeft: s0.titleHeaderLeft }))
  check(`${W} S0 a11y:表格 aria-label = 目前 tab 名(所有任務)`, s0.tableLabel === '所有任務', String(s0.tableLabel))

  // ── S1 清單三列 + 點列開有 URL 的 modal + 幾何 + Esc 分區 ──
  const rows0 = await h.rows()
  check(`${W} S1 清單是 DataTable,三列、五欄 ID / 標題 / 指派人 / 狀態 / 截止日`, rows0.length === 3 && ['ID', '標題', '指派人', '狀態', '截止日'].every((x) => s0.headers.includes(x)), JSON.stringify({ rows: rows0, headers: s0.headers }))
  await h.click('[role="row"] a[href$="/tasks/4821"]')
  check(`${W} S1 點標題連結開了有 URL 的 modal(本分頁,不是 anchor 預設的新分頁),網址列 = 任務 URL`, (await h.dialogs()) === 1 && (await h.location()) === TASK_4821 && page.context().pages().length === 1, await h.location())
  let g = await page.evaluate(GEO)
  check(`${W} S1 對話框不與代理面板相交(v14 條 B 並列可操作)`, !g.missing && !g.intersects, JSON.stringify(g.missing ?? { D: g.D, P: g.P }))
  check(`${W} S1 遮罩 = 舞台矩形(modal 與遮罩只佔宿主面積)`, !g.missing && g.maskEqStage, JSON.stringify(g.missing ?? { M: g.M, S: g.S }))
  check(`${W} S1 對話框置中於舞台`, !g.missing && g.centered)
  check(`${W} S1 面板中心點真的點得到面板(沒被遮罩蓋)`, !g.missing && g.panelHit)
  check(`${W} S1 瀏覽器工具列不被抑制(並存 modal 開著時)`, (await h.inert('button[aria-label="上一頁"]')) === false)
  await h.typeIntoPanel(' world')
  check(`${W} S1 modal 開著時代理面板仍能打字(並存)`, (await h.panelInput())?.value === 'hello world', JSON.stringify(await h.panelInput()))
  if (width === 1440) await h.shot('1440-side-by-side-modal.png')
  await page.evaluate(() => { document.querySelector('[role="complementary"]')?.querySelector('textarea, input')?.focus() })
  await page.keyboard.press('Escape'); await untilSettled(page)
  check(`${W} S1 焦點在面板內按 Esc → modal 不關(agent-panel.spec.md 三條表)`, (await h.dialogs()) === 1)
  await page.click('#demo-task-title'); await page.keyboard.press('Escape'); await untilSettled(page)
  check(`${W} S1 對照組:焦點在 modal 內按 Esc → modal 關`, (await h.dialogs()) === 0 && (await h.location()) === TASKS_URL, await h.location())

  // ── S2 header / footer 形狀 ──
  await h.click('[role="row"] a[href$="/tasks/4821"]')
  const shape = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]')
    const title = d?.querySelector('h2')
    const del = d?.querySelector('#demo-task-delete')
    const footer = d?.querySelector('[data-dialog-footer]')
    const fbtns = footer ? [...footer.querySelectorAll('button')] : []
    return {
      title: title?.textContent?.trim(), describedBy: d?.getAttribute('aria-describedby'),
      headerRows: title ? Math.round(title.getBoundingClientRect().height / 24) : 0,
      delInHeader: !!del && !!title && Math.abs(del.getBoundingClientRect().top + del.getBoundingClientRect().height / 2 - (title.getBoundingClientRect().top + title.getBoundingClientRect().height / 2)) <= 8,
      delIconOnly: !!del && del.textContent?.trim() === '' && !!del.querySelector('svg') && del.getAttribute('aria-label') === '刪除任務',
      delLeftOfClose: !!del && (() => { const x = d.querySelector('button[aria-label="關閉"]'); return !!x && del.getBoundingClientRect().right < x.getBoundingClientRect().left })(),
      footer: fbtns.map((b) => b.textContent?.trim()), saveRightmost: fbtns.length > 0 && fbtns.every((b) => b.getBoundingClientRect().right <= document.querySelector('#demo-task-save').getBoundingClientRect().right + 0.5),
    }
  })
  check(`${W} S2 header 一行:「任務 #4821 修正登入逾時」、沒有副標(aria-describedby 空)`, shape.title === '任務 #4821 修正登入逾時' && !shape.describedBy && shape.headerRows === 1, JSON.stringify(shape))
  check(`${W} S2 垃圾桶是 icon-only(aria-label「刪除任務」)、在 header 與關閉 × 同列、在 × 左側(dialog.spec.md「Header actions slot」)`, shape.delIconOnly && shape.delInHeader && shape.delLeftOfClose, JSON.stringify(shape))
  const saveBg = await h.bg('#demo-task-save'), cancelBg = await h.bg('#demo-task-cancel')
  check(`${W} S2 footer 只有「取消」「儲存」;儲存是 primary(底色 ≠ 取消)且最右`, JSON.stringify(shape.footer) === JSON.stringify(['取消', '儲存']) && saveBg !== cancelBg && shape.saveRightmost, JSON.stringify({ footer: shape.footer, saveBg, cancelBg }))

  // ── S3 四個 Field 存檔 → 清單那一列更新 ──
  await page.fill('#demo-task-title', '修正登入逾時(含 SSO)')
  await h.pickOption('[role="combobox"][aria-label="指派人"]', 'Alan Chen')
  await h.pickOption('[role="combobox"][aria-label="狀態"]', '進行中')
  await page.fill('input[role="combobox"][aria-label="截止日"]', '2026-09-20'); await page.keyboard.press('Enter'); await untilSettled(page)
  const dueTyped = await page.evaluate(() => document.querySelector('input[role="combobox"][aria-label="截止日"]')?.value)
  await h.click('#demo-task-save')
  const toastSeen = (title) => page.waitForFunction((t) => Array.from(document.querySelectorAll('[data-sonner-toast]')).some((el) => (el.textContent ?? '').includes(t)), title, { timeout: 4000 }).then(() => true, () => false)
  const savedToast = await toastSeen('任務已儲存')
  check(`${W} S3 存檔成功跳 Toast「任務已儲存」(送出成功跳提示)`, savedToast, JSON.stringify({ toasts: await page.evaluate(() => Array.from(document.querySelectorAll('[data-sonner-toast]')).map((el) => el.textContent?.trim())) }))
  const rows1 = await h.rows()
  check(`${W} S3 儲存後 modal 關、網址列回清單、那一列更新(標題 / 指派人 / 狀態 / 截止日)`, (await h.dialogs()) === 0 && (await h.location()) === TASKS_URL && rows1.length === 3 && /修正登入逾時\(含 SSO\)/.test(rows1[0]) && /Alan Chen/.test(rows1[0]) && /進行中/.test(rows1[0]) && /2026-09-20/.test(rows1[0]), JSON.stringify({ rows1, loc: await h.location() }))
  await h.click('[role="row"] a[href$="/tasks/4821"]')
  const reopened = await page.evaluate(() => ({
    title: document.querySelector('#demo-task-title')?.value,
    assignee: document.querySelector('[role="combobox"][aria-label="指派人"]')?.textContent?.trim(),
    status: document.querySelector('[role="combobox"][aria-label="狀態"]')?.textContent?.trim(),
    due: document.querySelector('input[role="combobox"][aria-label="截止日"]')?.value,
  }))
  check(`${W} S3 再開同一張,四個欄位都是存檔後的值(含截止日)`, reopened.title === '修正登入逾時(含 SSO)' && /Alan Chen/.test(reopened.assignee ?? '') && reopened.status === '進行中' && /2026.09.20/.test(reopened.due ?? ''), JSON.stringify({ reopened, dueTyped }))
  await h.click('#demo-task-cancel')

  // ── S4 新增任務(toolbar primary)→ 清單多一列 ──
  await h.click('#demo-new-task')
  const newShape = await page.evaluate(() => ({ title: document.querySelector('[role="dialog"] h2')?.textContent?.trim(), del: !!document.querySelector('#demo-task-delete'), saveDisabled: document.querySelector('#demo-task-save')?.disabled }))
  check(`${W} S4 新增任務:網址 /tasks/new、header 一行「新增任務」、沒有垃圾桶、儲存一開始就可按(新建不看填了沒、填對沒,一律 enabled)`, (await h.location()) === '/projects/8821/tasks/new' && newShape.title === '新增任務' && !newShape.del && newShape.saveDisabled === false, JSON.stringify(newShape))
  // 標題空白直接按儲存:不建立、不關對話框,錯誤報在標題欄(送出時驗證,form-validation.spec.md)
  await h.click('#demo-task-save')
  const emptySave = await page.evaluate(() => ({
    dialogs: document.querySelectorAll('[role="dialog"]').length,
    invalid: document.querySelector('#demo-task-title')?.getAttribute('aria-invalid'),
    error: Array.from(document.querySelectorAll('[role="dialog"] *')).some((el) => el.children.length === 0 && el.textContent?.trim() === '標題必填'),
  }))
  check(`${W} S4 標題空白按儲存:對話框留著、網址仍是 /tasks/new、標題欄出錯誤「標題必填」`, emptySave.dialogs === 1 && (await h.location()) === '/projects/8821/tasks/new' && emptySave.invalid === 'true' && emptySave.error, JSON.stringify(emptySave))
  await page.click('#demo-task-title'); await page.keyboard.type('補 QA 環境資訊')
  await h.click('#demo-task-save')
  const createdToast = await toastSeen('任務已建立')
  check(`${W} S4 建立成功跳 Toast「任務已建立」(送出成功跳提示)`, createdToast, JSON.stringify({ toasts: await page.evaluate(() => Array.from(document.querySelectorAll('[data-sonner-toast]')).map((el) => el.textContent?.trim())) }))
  const rows2 = await h.rows()
  check(`${W} S4 儲存後清單多一列(#4836 補 QA 環境資訊)`, rows2.length === 4 && /#4836/.test(rows2[3]) && /補 QA 環境資訊/.test(rows2[3]) && (await h.location()) === TASKS_URL, JSON.stringify(rows2))

  // ── S5 刪除:確認框(沒有 URL)擋代理;取消恢復;確認少一列 ──
  await h.click('[role="row"] a[href$="/tasks/4836"]')
  await h.click('#demo-task-delete')
  check(`${W} S5 垃圾桶開出確認框,疊在任務 modal 上(兩層)`, (await h.dialogs()) === 2)
  // 2026-09-09 user 抓到確認框沒照 Dialog 規格:標題兩行、沒有 body。斷言:標題一行、body 有那筆任務。
  // 同日第二次 user 抓到位置:「他應該在整個模擬視窗中水平垂直置中才對吧?」—— 前一版閘寫「確認框中心 = 任務對話框中心」是我把
  // 「為何會偏移」推導成「對齊任務對話框」的結果(AI 推導,非 user 原話),還加了手算 left 蓋掉 DS 置中。現在:確認框由 DS Dialog
  // 自己置中於它被傳送進的容器 = 整個模擬視窗(`[data-simulated-canvas]`),閘量 x / y 中心都 = 視窗中心(≤ 1px)。
  const cshape = await page.evaluate(() => {
    const ds = [...document.querySelectorAll('[role="dialog"]')]; const confirm = ds[ds.length - 1]
    const canvas = document.querySelector('[data-simulated-canvas]')
    const h2 = confirm.querySelector('h2'); const cs = h2 ? getComputedStyle(h2) : null
    const lh = cs ? parseFloat(cs.lineHeight) : 0; const th = h2 ? h2.getBoundingClientRect().height : 0
    const R = (e) => e.getBoundingClientRect(); const c = R(confirm), v = canvas ? R(canvas) : null
    const mid = (r) => [(r.left + r.right) / 2, (r.top + r.bottom) / 2]
    const [cx, cy] = mid(c); const [vx, vy] = v ? mid(v) : [NaN, NaN]
    return { title: h2?.textContent?.trim() ?? '', titleLines: lh ? Math.round(th / lh) : 0, body: confirm.textContent ?? '', hasCanvas: !!v, dx: +(cx - vx).toFixed(2), dy: +(cy - vy).toFixed(2), inlineLeft: confirm.style.left || '', inlineTop: confirm.style.top || '' }
  })
  check(`${W} S5 確認框標題一行問句(不塞任務名)`, cshape.titleLines === 1 && /確定要刪除這個任務/.test(cshape.title), JSON.stringify(cshape))
  check(`${W} S5 確認框 body 寫明是哪一筆(#4836)與後果`, /#4836/.test(cshape.body) && /無法復原/.test(cshape.body), cshape.body.slice(0, 80))
  check(`${W} S5 確認框水平 + 垂直置中於整個模擬視窗(≤ 1px;遮罩蓋整張畫布含代理)`, cshape.hasCanvas && Math.abs(cshape.dx) <= 1 && Math.abs(cshape.dy) <= 1, `dx=${cshape.dx} dy=${cshape.dy} hasCanvas=${cshape.hasCanvas}`)
  check(`${W} S5 確認框位置由 DS Dialog 決定,消費端沒有 inline left / top 覆蓋`, cshape.inlineLeft === '' && cshape.inlineTop === '', JSON.stringify({ left: cshape.inlineLeft, top: cshape.inlineTop }))
  await h.typeIntoPanel('X')
  check(`${W} S5 確認框開著時代理被擋(打字無效)`, (await h.panelInput())?.value === 'hello world', JSON.stringify(await h.panelInput()))
  const delBg = await h.bg('#demo-confirm-delete'), delCancelBg = await h.bg('#demo-confirm-cancel')
  check(`${W} S5 確認框「刪除」是 primary + danger(底色 ≠ 取消、≠ 一般 primary 儲存)`, delBg !== delCancelBg && delBg !== saveBg, JSON.stringify({ delBg, delCancelBg, saveBg }))
  await h.click('#demo-confirm-cancel')
  await h.typeIntoPanel('!')
  check(`${W} S5 取消後任務 modal 還在、代理恢復並存、清單不變`, (await h.dialogs()) === 1 && (await h.panelInput())?.value === 'hello world!' && (await h.rows()).length === 4, JSON.stringify(await h.panelInput()))
  const liveS5 = await h.liveAudit()
  check(`${W} S5 並存對話框開著時播報區照常念(${liveS5.live} 個不在控件裡的 [aria-live] 全不在 inert 底下)、清單仍被擋`, liveRegionsAudible(liveS5), JSON.stringify(liveS5))
  await h.click('#demo-task-delete'); await h.click('#demo-confirm-delete')
  const rows3 = await h.rows()
  const supS5 = await h.suppression()
  check(`${W} S5 兩個對話框一起關掉後沒有殘留抑制(清單不在 inert / aria-hidden 底下、文件 0 個 [inert])`, noResidualSuppression(supS5), JSON.stringify(supS5))
  check(`${W} S5 確認刪除後 modal 全關、清單少一列、網址回清單`, (await h.dialogs()) === 0 && rows3.length === 3 && !rows3.some((r) => /#4836/.test(r)) && (await h.location()) === TASKS_URL, JSON.stringify(rows3))

  // ── S7 session:切換 / 新 session 空狀態 / 歷史當前標記 ──
  const hist0 = await h.history()
  check(`${W} S7 歷史列出 3 個 session,當前標記 = 「登入逾時追蹤」`, hist0.open && hist0.rows.length === 3 && hist0.current.length === 1 && /登入逾時追蹤/.test(hist0.current[0]), JSON.stringify(hist0))
  await h.click('[role="complementary"] button[aria-haspopup="dialog"]')
  await page.click('[role="dialog"][aria-label="歷史對話"] [cmdk-item]:has-text("Q3 客訴分類")'); await untilSettled(page)
  const switched = { title: await h.panelTitle(), body: await page.evaluate(() => document.querySelector('[role="complementary"]')?.textContent ?? ''), link: await h.$('#demo-link-task-4821') }
  check(`${W} S7 切到「Q3 客訴分類」:標題換、訊息換成該 session 的、原 session 的連結不在`, /Q3 客訴分類/.test(switched.title) && /物流延遲 41%/.test(switched.body) && !switched.link, JSON.stringify({ title: switched.title, link: switched.link }))
  const hist1 = await h.history()
  check(`${W} S7 歷史當前標記跟著移到「Q3 客訴分類」`, hist1.current.length === 1 && /Q3 客訴分類/.test(hist1.current[0]), JSON.stringify(hist1.current))
  await h.click('[role="complementary"] button[aria-label="新對話"]')
  // 「+」被按下後對話變空 → 它在握著焦點時變停用:Button 不轉原生 disabled、改 aria-disabled(可聚焦的停用,button.tsx 2026-10-01;焦點留在原鈕)—— 兩種都算「停用」
  const fresh = await page.evaluate(() => { const plus = document.querySelector('[role="complementary"] button[aria-label="新對話"]'); return ({ title: document.querySelector('[role="complementary"] button[aria-haspopup="dialog"]')?.textContent?.trim(), empty: /開始第一個對話/.test(document.querySelector('[role="complementary"]')?.textContent ?? ''), plusDisabled: !!plus && (plus.disabled || plus.getAttribute('aria-disabled') === 'true') }) })
  const hist2 = await h.history()
  check(`${W} S7 「+」開新 session:標題「新對話」、空狀態「開始第一個對話」、+ 停用、歷史仍 3 筆且無當前標記`, fresh.title === '新對話' && fresh.empty && fresh.plusDisabled === true && hist2.rows.length === 3 && hist2.current.length === 0, JSON.stringify({ fresh, hist2 }))
  await h.typeIntoPanel('排 Sprint 25 回顧會'); await page.keyboard.press('Enter'); await untilSettled(page)
  const hist3 = await h.history()
  check(`${W} S7 送出第一則後才有標題並進歷史(4 筆、當前 = 新標題)`, (await h.panelTitle()).includes('排 Sprint 25 回顧會') && hist3.rows.length === 4 && hist3.current.length === 1 && /排 Sprint 25 回顧會/.test(hist3.current[0]), JSON.stringify({ title: await h.panelTitle(), hist3 }))
  await h.click('[role="complementary"] button[aria-haspopup="dialog"]')
  await page.click('[role="dialog"][aria-label="歷史對話"] [cmdk-item]:has-text("登入逾時追蹤")'); await untilSettled(page)
  check(`${W} S7 切回舊 session,內容仍在(代理回覆裡的連結回來了)`, (await h.$('#demo-link-task-4821')) && /登入逾時追蹤/.test(await h.panelTitle()))
  const supS7 = await h.suppression()
  check(`${W} S7 歷史浮層用完後沒有殘留抑制(清單不在 inert / aria-hidden 底下、文件 0 個 [inert])`, noResidualSuppression(supS7), JSON.stringify(supS7))

  // ── S8 關 agent → 遮罩仍在(根因錨) ──
  await h.click('[role="row"] a[href$="/tasks/4821"]')
  const maskOpen = await h.mask()
  await h.click('[role="complementary"] button[aria-label="關閉面板"]'); await untilSettled(page)
  const maskClosed = await h.mask()
  const ratioClosed = maskHoleRatio(maskClosed?.shape)
  check(`${W} S8 關 agent 後遮罩仍在:底色不透明、洞面積 ≤ ${MASK_HOLE_MAX_RATIO * 100}%(舊 bug:入口鈕 Dock 的全舞台圖層被當成洞,ratio=1)`, !!maskClosed && h.alpha(maskClosed.bg) > 0 && ratioClosed.ratio <= MASK_HOLE_MAX_RATIO, JSON.stringify({ open: maskOpen?.shape, closed: maskClosed?.shape, ratio: ratioClosed }))
  check(`${W} S8 關 agent 後 modal 仍開著、可操作(標題欄能聚焦)`, (await h.dialogs()) === 1 && (await page.evaluate(() => { const i = document.querySelector('#demo-task-title'); i?.focus(); return document.activeElement === i })))
  // 2026-09-09 user:「圖一為何dialog遮罩不能在視覺上沒有沿著fab的形狀？而是在視覺上切出一個正方形放fab?」—— 洞要 = 入口鈕的可視形狀(圓),
  // 不是外接方形。命中:方框四角命中的是遮罩(不是鈕)、圓心命中的是鈕;命中層 path 含弧線。2026-12-09(BL-215)起畫法(mask-image)與命中區(svg path)
  // 分開 —— 命中對了不代表畫對了,所以另量像素(下一格):方框四角有遮罩(比藏起遮罩後暗)、圓心沒有(亮度不變)。
  const hole = await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label="開啟智慧代理"]'); const mask = document.querySelector('[data-coexistence-mask]:not([data-agent-panel-scrim])')
    if (!btn || !mask) return { missing: true }
    const r = btn.getBoundingClientRect(); const inBtn = (x, y) => { const el = document.elementFromPoint(x, y); return !!el && (btn === el || btn.contains(el)) }
    const corners = [[r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2]]
    // 遮罩自己不吃指標(洞外點擊要落到被抑制的宿主 = 「外部點擊」關 modal),所以「洞外」的判準 = 命中的東西跟遠離鈕的對照點一樣。
    const far = document.elementFromPoint(r.left - 80, r.top - 80)
    return { w: r.width, h: r.height, radius: getComputedStyle(btn).borderTopLeftRadius, cornersHitButton: corners.map(([x, y]) => inBtn(x, y)), cornersSameAsFar: corners.map(([x, y]) => document.elementFromPoint(x, y) === far), farIsButton: inBtn(r.left - 80, r.top - 80), centerHitButton: inBtn(r.left + r.width / 2, r.top + r.height / 2), arcs: ((mask.querySelector(':scope > svg[data-coexistence-mask-hit] > path')?.getAttribute('d') ?? '').match(/A/g) || []).length }
  })
  check(`${W} S8 遮罩的洞沿著入口鈕的圓形(方框四角 = 洞外,命中與遠處對照點相同、不是鈕;圓心命中鈕;命中層 path 含 4 段弧線)`, !hole.missing && hole.cornersHitButton.every((v) => !v) && hole.cornersSameAsFar.every(Boolean) && !hole.farIsButton && hole.centerHitButton && hole.arcs >= 4, JSON.stringify(hole))
  // 畫法(像素):入口鈕外接方框的四角(內縮 3px,在圓外)與圓心,遮罩在 / 藏起來各拍一次(基準圖最後拍,BL-215 evidence 的量法);
  // 亮度比 = 有遮罩 ÷ 沒遮罩 —— 四角 < 0.9(有遮罩像素)、圓心 0.95–1.05(洞裡沒有遮罩像素)。藏遮罩用 visibility(不改大小,不觸發重算洞)
  const holePaint = await (async () => {
    const b = await page.evaluate(() => { const e = document.querySelector('button[aria-label="開啟智慧代理"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height } })
    if (!b) return { missing: true }
    const region = { x: Math.floor(b.l) - 4, y: Math.floor(b.t) - 4, width: Math.ceil(b.w) + 8, height: Math.ceil(b.h) + 8 }
    const shot = async () => PNG.sync.read(await page.screenshot({ clip: region }))
    const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    // 入口鈕本身先藏起來(兩張都藏):量的是遮罩自己在洞裡畫了什麼 —— 入口鈕若疊在遮罩上面,圓心亮不代表洞畫出來了
    await page.evaluate(() => document.querySelector('button[aria-label="開啟智慧代理"]')?.style.setProperty('visibility', 'hidden', 'important'))
    await settle()
    const masked = await shot()
    await page.evaluate(() => document.querySelectorAll('[data-coexistence-mask]:not([data-agent-panel-scrim])').forEach((e) => e.style.setProperty('visibility', 'hidden', 'important')))
    await settle()
    const bare = await shot()
    await page.evaluate(() => document.querySelectorAll('[data-coexistence-mask]:not([data-agent-panel-scrim])').forEach((e) => e.style.removeProperty('visibility')))
    await page.evaluate(() => document.querySelector('button[aria-label="開啟智慧代理"]')?.style.removeProperty('visibility'))
    await settle()
    const sx = masked.width / region.width
    const lum = (png, x, y) => { const i = (Math.round((y - region.y) * sx) * png.width + Math.round((x - region.x) * sx)) * 4; return 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2] }
    const ratio = ([x, y]) => Math.round((lum(masked, x, y) / Math.max(1, lum(bare, x, y))) * 1000) / 1000
    const corners = [[b.l + 3, b.t + 3], [b.l + b.w - 3, b.t + 3], [b.l + 3, b.t + b.h - 3], [b.l + b.w - 3, b.t + b.h - 3]].map(ratio)
    const center = ratio([b.l + b.w / 2, b.t + b.h / 2])
    return { corners, center, cornersDimmed: corners.every((r) => r < 0.9), centerClear: center >= 0.95 && center <= 1.05 }
  })()
  const maskNow = await h.mask()
  check(`${W} S8 遮罩的洞畫成圓形(像素:方框四角有遮罩、圓心沒有;2026-12-09 起洞用 mask-image 畫,命中與畫法分開量)`, !holePaint.missing && holePaint.cornersDimmed && holePaint.centerClear, JSON.stringify({ ...holePaint, maskImage: maskNow?.maskImage?.slice(0, 90), clipPath: maskNow?.clipPath }))
  if (width === 1440) await h.shot('1440-fab-hole.png')

  // ── S10 拖去貼邊再拖回家 → 洞跟著回家(AD59:洞是飛回家的過渡途中算的,過渡結束要重算)──
  const fabCenter = () => page.evaluate(() => { const b = document.querySelector('button[aria-label="開啟智慧代理"]'); const m = document.querySelector('[data-coexistence-mask]:not([data-agent-panel-scrim])'); if (!b || !m) return null; const r = b.getBoundingClientRect(); const mr = m.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, rx: r.left + r.width / 2 - mr.left, ry: r.top + r.height / 2 - mr.top } })
  const canvas = await page.evaluate(() => document.querySelector('[data-simulated-canvas]')?.getBoundingClientRect().toJSON() ?? null)
  const home = await fabCenter()
  // 每步 16ms:把拖曳切成約一影格一步(拖曳手勢的節奏,不是等待);放開後等飛回家 / 貼邊的 250ms 過渡結束、遮罩重算洞(S10 量的正是過渡結束後的洞)
  const dragTo = async (from, to) => { await page.mouse.move(from.x, from.y); await page.mouse.down(); for (let i = 1; i <= 12; i++) { await page.mouse.move(from.x + (to.x - from.x) * i / 12, from.y + (to.y - from.y) * i / 12, { steps: 2 }); await page.waitForTimeout(16) } await page.mouse.up(); await untilSettled(page) } // 固定等待:每步 16ms 是拖曳手勢的節奏
  let s10 = { skipped: 'no fab / mask / canvas' }
  if (home && canvas) {
    await dragTo(home, { x: canvas.right - 4, y: home.y - 120 })
    const docked = await fabCenter()
    const dockedHole = docked ? holeFollowsButton((await h.mask())?.shape, { x: docked.rx, y: docked.ry }, 3) : { ok: false }
    await dragTo(docked ?? home, home)
    const back = await fabCenter()
    const backHole = back ? holeFollowsButton((await h.mask())?.shape, { x: back.rx, y: back.ry }, 3) : { ok: false }
    s10 = { docked: dockedHole, back: backHole, movedBack: back ? Math.hypot(back.x - home.x, back.y - home.y) <= 4 : false }
  }
  check(`${W} S10 入口鈕貼邊再拖回家:遮罩恰一個洞、洞心 = 鈕心(貼邊時與回家後皆然;舊 bug:回家後洞停在過渡途中、多一個洞)`, !!s10.docked?.ok && !!s10.back?.ok && s10.movedBack === true, JSON.stringify(s10))
  if (width === 1440) await h.shot('1440-fab-hole-after-dock-undock.png')

  // ── S11 遮罩在時右鍵入口鈕 → 選單留著、對話框不關、遮罩仍在(AD59:portal 出去的浮層要被並存守衛認成保留區)──
  const fabNow = await fabCenter()
  let s11 = null
  if (fabNow) {
    // 600ms 是被驗的時間窗(斷言寫明「600ms 後」選單仍在:舊 bug 是選單一聚焦就被並存守衛關掉),不是等渲染
    await page.mouse.click(fabNow.x, fabNow.y, { button: 'right' }); await page.waitForTimeout(600) // 固定等待:被驗的時間窗(600ms 後選單仍在)
    s11 = await page.evaluate(() => { const m = document.querySelector('[role="menu"][data-state="open"]'); return { menu: !!m && getComputedStyle(m).visibility !== 'hidden' && m.getBoundingClientRect().width > 0, items: m ? m.querySelectorAll('[role="menuitem"]').length : 0, dialogs: document.querySelectorAll('[role="dialog"]').length, mask: !!document.querySelector('[data-coexistence-mask]:not([data-agent-panel-scrim])') } })
    await page.keyboard.press('Escape'); await untilSettled(page)
  }
  check(`${W} S11 遮罩在時右鍵入口鈕:選單留著(600ms 後)、並存對話框仍開、遮罩仍在(舊 bug:選單一聚焦就被當成點到框外,對話框與選單一起消失)`, menuSurvives(s11) && (await h.dialogs()) === 1, JSON.stringify(s11))

  // ── S12 遮罩在時右鍵入口鈕 → **滑鼠**點選單項:選項執行(鈕移位)、對話框不關、遮罩仍在(AD66:守衛只認開著時的 aria-controls,
  //    選單關閉中 Radix 還一次焦點給選單容器,那次 focus-outside 沒被認出來 → 對話框關掉;鍵盤 Enter 沒有那次還焦點,是對照組)──
  const clickMenuItemByMouse = async () => {
    const at = await fabCenter(); if (!at) return null
    // 三次等待依序:右鍵選單的 enter 過渡、hover 選項(Radix 以 pointermove 標 highlighted)、選項觸發的貼邊 / 回家過渡(250ms)與選單 exit 過渡都結束
    await page.mouse.click(at.x, at.y, { button: 'right' }); await untilSettled(page)
    const item = await page.evaluate(() => { const it = document.querySelector('[role="menu"][data-state="open"] [role="menuitem"]'); if (!it) return null; const r = it.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, text: it.textContent } })
    if (!item) return { noItem: true }
    await page.mouse.move(item.x, item.y); await untilSettled(page); await page.mouse.click(item.x, item.y); await untilSettled(page)
    const after = await fabCenter()
    await h.closingGone() // 「選單關了沒」量穩態:收起中的選單卸載後再看(同 dialogs)
    const menu = await page.evaluate(() => !!document.querySelector('[role="menu"][data-state="open"]'))
    return { item: item.text, moved: !!after && Math.hypot(after.x - at.x, after.y - at.y) > 8, menu, dialogs: await h.dialogs(), mask: !!(await h.mask()) }
  }
  const s12start = await fabCenter()
  const s12a = await clickMenuItemByMouse()   // 家 → 貼邊
  const s12b = await clickMenuItemByMouse()   // 貼邊 → 回家
  const s12end = await fabCenter()
  const s12home = !!s12start && !!s12end && Math.hypot(s12end.x - s12start.x, s12end.y - s12start.y) <= 4
  check(`${W} S12 遮罩在時滑鼠點入口鈕右鍵選單的選項(貼邊、再回家):兩次選項都執行、選單關了、並存對話框仍開、遮罩仍在、鈕回到原位(舊 bug:選項執行的同時對話框被關掉)`, menuItemActionKeepsDialog(s12a) && menuItemActionKeepsDialog(s12b) && s12home, JSON.stringify({ a: s12a, b: s12b, home: s12home }))

  await h.click('button[aria-label="開啟智慧代理"]')
  await h.typeIntoPanel('?')
  check(`${W} S8 由入口鈕重開 agent,並存恢復(草稿仍在、可打字)`, (await h.panelInput())?.value === 'hello world!?', JSON.stringify(await h.panelInput()))
  await h.click('#demo-task-cancel')

  // ── S6 tab + 背景位置模式 ──
  await h.click('#demo-link-mine')
  const mineRows = await h.rows()
  const s6 = await h.shape()
  check(`${W} S6 代理連結「我的任務」→ 切 tab(aria-selected)、網址列 /tasks/mine、清單只剩指派給自己的(#4835)、表格 aria-label 跟著換、草稿還在(條 C / E;並排態代理維持開啟)`, (await h.location()) === MINE_URL && (await h.selectedTab()) === '我的任務' && mineRows.length === 1 && /#4835/.test(mineRows[0]) && s6.tableLabel === '我的任務' && s6.tabControlsPanel && (await h.panelInput())?.value === 'hello world!?' && (await h.panelOpen()), JSON.stringify({ loc: await h.location(), tab: await h.selectedTab(), mineRows, label: s6.tableLabel, tabControlsPanel: s6.tabControlsPanel, panel: await h.panelInput(), open: await h.panelOpen() }))
  // 2026-09-09 user:「此外 agent 給的任務要包括#4830吧?」(要驗證在我的任務分頁開啟它時,背景是否仍停在那一頁)—— #4830 是 Alan 的,不在「我的任務」清單裡
  await h.click('#demo-link-task-4830')
  const mineUnder4830 = await h.rows()
  check(`${W} S6 「我的任務」上點代理的「任務 #4830」(不在這個清單裡)→ modal 疊在**我的任務**上、網址 /tasks/4830、底下清單仍是自己的(沒有 #4830 列)`, (await h.dialogs()) === 1 && (await h.location()) === '/projects/8821/tasks/4830' && (await h.selectedTab()) === '我的任務' && !mineUnder4830.some((r) => /#4830/.test(r)), JSON.stringify({ loc: await h.location(), tab: await h.selectedTab(), rows: mineUnder4830 }))
  await page.keyboard.press('Escape')
  check(`${W} S6 關掉 #4830 後回到「我的任務」`, (await h.dialogs()) === 0 && (await h.location()) === MINE_URL, await h.location())
  await h.click('#demo-link-task-4821')
  check(`${W} S6 「我的任務」上再點「任務 #4821」→ modal 疊在**我的任務**上(有來源頁 → 保留來源頁作背景)`, (await h.dialogs()) === 1 && (await h.location()) === TASK_4821 && (await h.selectedTab()) === '我的任務', JSON.stringify({ loc: await h.location(), tab: await h.selectedTab() }))
  await h.click('button[aria-label="重新整理"]')
  const afterReload = { loc: await h.location(), tab: await h.selectedTab(), dialogs: await h.dialogs(), fab: await h.$('button[aria-label="開啟智慧代理"]') }
  check(`${W} S6 重新整理 = 直接以任務網址進入(沒有來源頁)→ modal 疊在**預設背景頁**(所有任務)上;代理回到初始關閉(條 F)`, afterReload.loc === TASK_4821 && afterReload.tab === '所有任務' && afterReload.dialogs === 1 && afterReload.fab, JSON.stringify(afterReload))
  await h.click('button[aria-label="上一頁"]')
  check(`${W} S6 上一頁回到「我的任務」(歷史保留)`, (await h.location()) === MINE_URL && (await h.selectedTab()) === '我的任務' && (await h.dialogs()) === 0, await h.location())
  await h.click('button[aria-label="下一頁"]')
  check(`${W} S6 下一頁回到任務網址,仍以預設背景頁承載(重新整理已丟掉來源頁)`, (await h.location()) === TASK_4821 && (await h.selectedTab()) === '所有任務' && (await h.dialogs()) === 1, JSON.stringify({ loc: await h.location(), tab: await h.selectedTab() }))
  await h.click('button[aria-label="開啟智慧代理"]')
  check(`${W} S6 重新整理後再開代理是空的新對話(條 F),歷史仍列舊 session`, (await h.panelInput())?.value === '' && (await h.panelTitle()) === '新對話' && (await h.history()).rows.length >= 3, JSON.stringify({ panel: await h.panelInput(), title: await h.panelTitle() }))

  // ── S14 條 F 最後半句「原分頁離開宿主後返回」(2026-09-29,待辦總帳 OE2):瀏覽器從 back/forward cache 還原舊畫面 ──
  //    headless 關著 bfcache(啟動參數 --disable-back-forward-cache),真的離開再回來量不到;瀏覽器還原時唯一送出的訊號就是
  //    `pageshow` + `persisted:true`,這裡合成同一個事件。對照組:`persisted:false`(一般載入也會發)必須什麼都不動。
  await h.typeIntoPanel('登入逾時的修法'); await page.keyboard.press('Enter'); await untilSettled(page)
  const beforeShow = { open: await h.panelOpen(), title: await h.panelTitle(), loc: await h.location(), tab: await h.selectedTab(), dialogs: await h.dialogs(), names: await h.dialogNames() }
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }))); await untilSettled(page)
  const notPersisted = { open: await h.panelOpen(), title: await h.panelTitle() }
  check(`${W} S14 對照組:pageshow(persisted:false = 一般載入)不動代理(仍開著、標題不變)`, beforeShow.open && notPersisted.open && notPersisted.title === beforeShow.title && /登入逾時的修法/.test(beforeShow.title), JSON.stringify({ beforeShow, notPersisted }))
  // 等面板關閉的過渡(--motion-duration-surface 250ms)走完、入口鈕掛上
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await untilSettled(page)
  const restored = { open: await h.panelOpen(), fab: await h.$('button[aria-label="開啟智慧代理"]'), loc: await h.location(), tab: await h.selectedTab(), dialogs: await h.dialogs(), names: await h.dialogNames() }
  check(`${W} S14 BFCache 返回(pageshow persisted)→ 代理回到關閉、入口鈕在;宿主畫面原封不動(網址 / tab / 對話框都跟離開前一樣)`, !restored.open && restored.fab && restored.loc === beforeShow.loc && restored.tab === beforeShow.tab && restored.dialogs === beforeShow.dialogs, JSON.stringify({ beforeShow, restored }))
  await h.click('button[aria-label="開啟智慧代理"]')
  const s14reopened = { input: (await h.panelInput())?.value, title: await h.panelTitle(), history: await h.history() }
  check(`${W} S14 重開是空的新對話,離開前那則進了歷史`, s14reopened.input === '' && s14reopened.title === '新對話' && s14reopened.history.rows.some((r) => /登入逾時的修法/.test(r)), JSON.stringify(s14reopened))

  // ── S13 歷史浮層開著時,宿主不經指標 / 焦點把面板收起(合成 click 重新整理 → 代理回初始關閉 = keep-mounted display:none)──
  //    AD68 產品側變體:浮層 portal 到 body 不會跟著消失,Radix 對 0×0 錨點只會定位到 (0,8)、焦點留在搜尋框;修法 = 觸發鈕失去版面就關浮層。
  const popoverStateNow = () => page.evaluate(() => {
    const pops = [...document.querySelectorAll('[aria-label="歷史對話"]')]
    const a = document.activeElement
    return { count: pops.length, rects: pops.map((el) => { const b = el.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y)] }), focusIn: pops.some((el) => el.contains(a)) }
  })
  // 數浮層前先等收起中的那一個卸載(h.closingGone;「浮層關了」量的是穩態,不是淡出中的那一格)
  const popoverState = async () => { await h.closingGone(); return popoverStateNow() }
  await h.click('[role="complementary"] button[aria-haspopup="dialog"]'); await untilSettled(page)
  const s13open = await popoverState()
  // 等示範的「重新整理」把代理收回初始關閉(keep-mounted display:none)與浮層的關閉過渡
  await page.evaluate(() => document.querySelector('button[aria-label="重新整理"]').click()); await untilSettled(page)
  const s13hidden = await popoverState()
  await h.click('button[aria-label="開啟智慧代理"]'); await untilSettled(page)
  const s13reopen = await popoverState()
  await h.click('[role="complementary"] button[aria-haspopup="dialog"]'); await untilSettled(page)
  const s13again = await page.evaluate(() => { const pop = document.querySelector('[aria-label="歷史對話"]'); const trig = document.querySelector('[role="complementary"] button[aria-haspopup="dialog"]'); if (!pop || !trig) return { pop: !!pop, trig: !!trig }; const p = pop.getBoundingClientRect(), t = trig.getBoundingClientRect(); return { pop: true, trig: true, atTrigger: Math.abs(p.left - t.left) <= 2 && p.top >= t.bottom && p.top <= t.bottom + 16, popRect: [Math.round(p.x), Math.round(p.y)], trigRect: [Math.round(t.x), Math.round(t.bottom)] } })
  const s13 = { popoverBefore: s13open.count, popoverAfterHide: s13hidden.count, focusInPopover: s13hidden.focusIn, popoverAfterReopen: s13reopen.count, reopenedAtTrigger: s13again.atTrigger === true, hiddenRects: s13hidden.rects, again: s13again }
  check(`${W} S13 歷史浮層開著時宿主不經指標收起面板 → 浮層關了、焦點不在浮層裡、面板再開仍關著、再點標題浮層開在觸發鈕下方(舊 bug:浮層飄到 (0,8)、焦點留在搜尋框)`, s13open.count === 1 && popoverFollowsHiddenAnchor(s13), JSON.stringify(s13))
  await page.keyboard.press('Escape')
  await closeBrowserBetweenRounds(browser)
}

// ── S9 浮層態(容器 866:舞台最小 600 + 面板最小 360 放不下):工具列可點、從代理導向舞台 → 收成入口鈕、重開蓋回、× 顯露 ──
S9: {
  const width = 900
  const opened = await openDemo(width)
  if (!opened) break S9 // 已記成儀器失效(沒量到),結尾 exit 1
  const { browser, page } = opened
  const W = `[${width}px 浮層]`
  const h = bind(page)
  const mode = await page.evaluate(() => document.querySelector('[role="complementary"]')?.getAttribute('data-agent-panel-mode'))
  check(`${W} S9 面板是浮層態(data-agent-panel-mode=overlay)`, mode === 'overlay', String(mode))
  check(`${W} S9 浮層時瀏覽器工具列不被抑制(上一頁 / 網址列)`, (await h.inert('button[aria-label="上一頁"]')) === false && (await h.inert('#demo-location')) === false)
  check(`${W} S9 浮層時宿主被抑制(新增任務鈕 inert)`, (await h.inert('#demo-new-task')) === true)
  // 浮層:寬 = 寬度紀錄(沒調過 = 初始 400)、右貼齊容器、另一側至少留 --layout-space-viewport-inset(2026-10-14 user 規格 U:55-59;
  // 2026-09-16 起的「左邊固定留 48、撐滿」退場)、底下鋪遮罩;點遮罩**關閉面板**(2026-09-17 user 改裁示,取代 09-16 的「點了不關」)。
  const scrimGeo = await page.evaluate(() => {
    const p = document.querySelector('[role="complementary"]'); const s = document.querySelector('[data-agent-panel-scrim]')
    if (!p || !s) return { p: !!p, s: !!s }
    let host = p.parentElement
    while (host && ['contents', 'none'].includes(getComputedStyle(host).display)) host = host.parentElement
    const H = host.getBoundingClientRect(), P = p.getBoundingClientRect(), S = s.getBoundingClientRect()
    const inset = parseFloat(getComputedStyle(host).getPropertyValue('--layout-space-viewport-inset'))
    const near = (a, b) => Math.abs(a - b) <= 1
    return { p: true, s: true, inset, width: Math.round(P.width), gapLeft: Math.round(P.left - H.left), gapRight: Math.round(H.right - P.right),
      scrimCoversHost: near(S.left, H.left) && near(S.right, H.right) && near(S.top, H.top) && near(S.bottom, H.bottom),
      pointer: getComputedStyle(s).pointerEvents, strip: { x: H.left + inset / 2, y: H.top + H.height / 2 },
      // 接住指標 = 留白處點下去落在遮罩(或它的命中層)上;2026-12-09 起遮罩本身 pointer-events:none、由命中層接(BL-215),量命中、不量屬性
      stripHitsScrim: (() => { const hit = document.elementFromPoint(H.left + inset / 2, H.top + H.height / 2); return !!hit && s.contains(hit) })() }
  })
  // 遮罩要**接住**指標(不是 pointer-events:none):第一版讓點擊穿透,打到底下 modal 的外部點擊偵測、把 modal 關掉(user 2026-09-16 第二次回報)
  check(`${W} S9 浮層寬 = 寬度紀錄 400、另一側至少留 --layout-space-viewport-inset(${scrimGeo.inset}px)、右貼齊容器、底下鋪接住指標的遮罩`,
    scrimGeo.p && scrimGeo.s && Number.isFinite(scrimGeo.inset) && Math.abs(scrimGeo.width - 400) <= 1 && scrimGeo.gapLeft >= scrimGeo.inset - 1 && Math.abs(scrimGeo.gapRight) <= 1 && scrimGeo.scrimCoversHost && scrimGeo.stripHitsScrim,
    JSON.stringify(scrimGeo))
  if (scrimGeo.strip) { await page.mouse.click(scrimGeo.strip.x, scrimGeo.strip.y); await untilSettled(page) }
  check(`${W} S9 點遮罩(留白處)關閉面板 → 入口鈕接手(2026-09-17 裁示,取代 09-16 的「點了不關」)`,
    (await h.panelOpen()) === false && (await h.$('button[aria-label="開啟智慧代理"]')) === true,
    JSON.stringify({ open: await h.panelOpen(), fab: await h.$('button[aria-label="開啟智慧代理"]') }))
  // 點入口鈕開回來,接著跑原本的流程(面板收起不是卸載,草稿等狀態都在)
  await h.click('button[aria-label="開啟智慧代理"]')
  check(`${W} S9 入口鈕開回浮層、網址列仍可點`, (await h.panelOpen()) && (await h.inert('#demo-location')) === false,
    JSON.stringify({ open: await h.panelOpen(), locInert: await h.inert('#demo-location') }))
  await h.typeIntoPanel('draft')
  await h.shot('900-overlay-before.png')
  // 瀏覽器 chrome 的上一頁 / 下一頁不是「代理內的動作」:宿主依歷史導航、agent 維持開啟(v14 推導表「同分頁在宿主內按上一頁 / 下一頁」)
  await h.click('#demo-link-mine')
  const collapsedByPage = { open: await h.panelOpen(), fab: await h.$('button[aria-label="開啟智慧代理"]'), loc: await h.location(), tab: await h.selectedTab(), focusMain: await page.evaluate(() => document.activeElement?.id === 'demo-stage-main'), mainInert: await h.inert('#demo-stage-main') }
  check(`${W} S9 agent 點內部另一頁(我的任務)→ agent 收成入口鈕、tab 切換、宿主解除抑制、焦點交給舞台 main(v14 推導表「窄螢幕(浮層),agent 點內部另一頁」)`, !collapsedByPage.open && collapsedByPage.fab && collapsedByPage.loc === MINE_URL && collapsedByPage.tab === '我的任務' && collapsedByPage.focusMain && collapsedByPage.mainInert === false, JSON.stringify(collapsedByPage))
  await h.click('button[aria-label="開啟智慧代理"]')
  check(`${W} S9 入口鈕重開 → 浮層回來、草稿還在(收成不是卸載)`, (await h.panelOpen()) && (await h.panelInput())?.value === 'draft' && (await page.evaluate(() => document.querySelector('[role="complementary"]')?.getAttribute('data-agent-panel-mode'))) === 'overlay', JSON.stringify(await h.panelInput()))
  await h.click('button[aria-label="上一頁"]')
  check(`${W} S9 浮層時上一頁真的點得動(網址列回清單),且 agent 不因瀏覽器 chrome 導航收合`, (await h.location()) === TASKS_URL && (await h.panelOpen()), await h.location())
  // 產品晚一點才真的關掉面板(先存檔、等伺服器回覆):舞台多停用 400 毫秒才放開,焦點一樣要到 main(BL-1390;範例原本數 10 格就放棄)
  await page.evaluate(() => document.getElementById('demo-stage-main').setAttribute('inert', ''))
  await h.click('#demo-link-mine')
  await page.waitForTimeout(400) // 固定等待:就是要演「晚 400 毫秒才放開」,這段時間裡沒有可以等的變化
  const lateMain = () => page.evaluate(() => ({ inert: document.getElementById('demo-stage-main').hasAttribute('inert'), focusMain: document.activeElement?.id === 'demo-stage-main' }))
  const held = await lateMain()
  await page.evaluate(() => document.getElementById('demo-stage-main').removeAttribute('inert'))
  await untilSettled(page)
  const released = await lateMain()
  check(`${W} S9 舞台晚 400 毫秒才解除抑制 → 解除後焦點一樣交給舞台 main`, held.inert && !held.focusMain && !released.inert && released.focusMain, JSON.stringify({ held, released }))
  await h.click('button[aria-label="開啟智慧代理"]')
  await h.click('button[aria-label="上一頁"]')
  await h.click('#demo-link-task-4821')
  const collapsedByModal = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]'); const p = document.querySelector('[role="complementary"]')
    const fab = document.querySelector('button[aria-label="開啟智慧代理"]')
    if (!d || !p) return { d: !!d, p: !!p }
    const r = d.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + 20)
    return { d: true, p: true, panelOpen: getComputedStyle(p).display !== 'none' && p.getBoundingClientRect().width > 0, fab: !!fab, fabInert: !!fab?.closest('[inert]'), dialogInert: !!d.closest('[inert]'), hitInDialog: !!hit && d.contains(hit), focusInDialog: !!document.activeElement && d.contains(document.activeElement), tab: document.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim() }
  })
  check(`${W} S9 agent 點有 URL 的 modal → agent 收成入口鈕,modal 顯露、可操作(命中 modal、不 inert、焦點在 modal 內)、入口鈕不 inert、背景 = 所有任務(v14 推導表「窄螢幕,agent 點有 URL 的 Modal」,2026-09-09)`, collapsedByModal.d && collapsedByModal.p && !collapsedByModal.panelOpen && collapsedByModal.fab && !collapsedByModal.fabInert && !collapsedByModal.dialogInert && collapsedByModal.hitInDialog && collapsedByModal.focusInDialog && collapsedByModal.tab === '所有任務' && (await h.location()) === TASK_4821, JSON.stringify(collapsedByModal))
  await h.shot('900-overlay-after-collapse.png')
  await h.click('button[aria-label="開啟智慧代理"]')
  const reopened = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]'); const p = document.querySelector('[role="complementary"]')
    if (!d || !p) return { d: !!d, p: !!p }
    const r = d.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + 20)
    const scrim = document.querySelector('[data-agent-panel-scrim]')
    return { d: true, p: true, inert: !!d.closest('[inert]'), hitInPanel: !!hit && p.contains(hit), hitInScrim: !!hit && !!scrim?.contains(hit), hitInDialog: !!hit && d.contains(hit), panelZ: getComputedStyle(p).zIndex, dialogZ: getComputedStyle(d).zIndex, panelOpen: getComputedStyle(p).display !== 'none' }
  })
  // 2026-10-14 起浮層寬 = 寬度紀錄(不再撐滿只留 48),modal 可能有一部分在浮層左側:那一點命中的必須是面板或代理遮罩,
  // 不是 modal 本身(2026-12-03 起代理遮罩 z-[42] 蓋在並存 modal 上面,BL-218;點了關 agent,與點遮罩同一個結果;dialog.spec.md「層級」)
  check(`${W} S9 入口鈕重開 → 浮層蓋回舞台,modal 在後方(那一點命中面板或代理遮罩、不命中 modal;z 面板 > modal)且被抑制;草稿還在(v14 推導表「接上題,點入口鈕重開 agent」)`, reopened.d && reopened.p && reopened.panelOpen && (reopened.hitInPanel || reopened.hitInScrim) && !reopened.hitInDialog && reopened.inert && Number(reopened.panelZ) > Number(reopened.dialogZ) && (await h.panelInput())?.value === 'draft', JSON.stringify(reopened))
  // 2026-09-16 user 第二次回報:「點擊露出的遮罩會關閉 agent panel 底下的 modal」—— 留白處點一下,面板仍開、底下 modal 仍開
  //(遮罩接住指標、不穿透;modal 的外部點擊守衛把常駐殼子樹裡的遮罩視為不關)。
  const stripPt = await page.evaluate(() => {
    const p = document.querySelector('[role="complementary"]'); let host = p?.parentElement ?? null
    while (host && ['contents', 'none'].includes(getComputedStyle(host).display)) host = host.parentElement
    if (!p || !host) return null
    const H = host.getBoundingClientRect(); const inset = parseFloat(getComputedStyle(host).getPropertyValue('--layout-space-viewport-inset'))
    return { x: H.left + inset / 2, y: H.top + H.height / 2 }
  })
  if (stripPt) { await page.mouse.click(stripPt.x, stripPt.y); await untilSettled(page) }
  const afterStrip = { panelOpen: await h.panelOpen(), dialogs: await h.dialogs() }
  // 2026-09-17 user 在 a / b 兩案中選 a:「只關代理面板,modal 留著」。遮罩仍然接住指標、不穿透 ——
  // 所以 modal 的外部點擊守衛不會被觸發,dialogs 必須還是 1。
  check(`${W} S9 浮層留白處點一下 → 只關面板、底下的 modal 留著(2026-09-17 a 案)`, !afterStrip.panelOpen && afterStrip.dialogs === 1, JSON.stringify(afterStrip))
  // × 那條關閉路徑也要覆蓋:先用入口鈕把面板開回來
  await h.click('button[aria-label="開啟智慧代理"]')
  check(`${W} S9 入口鈕開回浮層,並存 modal 仍在後方`, (await h.panelOpen()) && (await h.dialogs()) === 1,
    JSON.stringify({ open: await h.panelOpen(), dialogs: await h.dialogs() }))
  await h.click('[role="complementary"] button[aria-label="關閉面板"]')
  const revealed = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]'); if (!d) return { d: false }
    const r = d.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + 20)
    const i = document.querySelector('#demo-task-title'); i?.focus()
    return { d: true, inert: !!d.closest('[inert]'), hitInDialog: !!hit && d.contains(hit), focused: document.activeElement === i }
  })
  check(`${W} S9 再按 × 收起 agent → modal 顯露、可操作(命中 modal、可聚焦、不 inert)`, revealed.d && !revealed.inert && revealed.hitInDialog && revealed.focused, JSON.stringify(revealed))
  await closeBrowserBetweenRounds(browser)
}

// ── S16 觸控:並存對話框開著時,點保留區裡「一點就被卸載」的東西,對話框不關(2026-11-28 下游回報;lib/overlay-coexistence.ts
//    createPersistentGuard「按下當時在保留區裡的目標不算框外」)──
//    根因:Radix 對 pointerType=touch 的按下**延到 click 才判框外**(@radix-ui/react-dismissable-layer usePointerDownOutside 的 touch 分支),
//    那時入口鈕已被換成面板、代理遮罩已隨面板收起而卸載(React 在 click 的根節點 listener 之後、document listener 之前的 microtask 提交);
//    舊守衛用 `contains(target)` 判斷 → 脫離的節點不在任何保留節點裡 → 判成框外、關掉對話框。滑鼠在 pointerdown 當下就判(入口鈕還在),
//    所以 S8 / S9 的滑鼠路徑一直是綠的。兩個寬度:1440 並排(關掉 agent → 點入口鈕)、900 浮層(點入口鈕開浮層 → 點浮層留白處的代理遮罩)。
//    判定是純函式 touchPressKeepsDialog(selftest 兩面)。兩面對照實跑:修前 build(52663cc0)三格皆紅 —— 1440 / 900 點入口鈕後 agent 開、
//    對話框 0 個,900 點留白處後對話框 0 個;同一支閘的滑鼠路徑(S8 / S9)同一個 build 全綠。修後 build 三格皆綠。
S16: for (const width of [1440, 900]) {
  const opened = await openDemo(width, 900, id, { hasTouch: true })
  if (!opened) continue
  const { browser, page } = opened
  const W = `[${width}px 觸控]`
  const h = bind(page)
  const FAB = 'button[aria-label="開啟智慧代理"]'
  // 同 h.click:等觸控引發的開合過渡(--motion-duration-surface 250ms)與示範路由更新
  const tap = async (sel) => { await page.tap(sel); await untilSettled(page) }
  const stripPoint = () => page.evaluate(() => {
    const p = document.querySelector('[role="complementary"]'); let host = p?.parentElement ?? null
    while (host && ['contents', 'none'].includes(getComputedStyle(host).display)) host = host.parentElement
    if (!p || !host) return null
    const H = host.getBoundingClientRect(); const inset = parseFloat(getComputedStyle(host).getPropertyValue('--layout-space-viewport-inset'))
    return { x: H.left + inset / 2, y: H.top + H.height / 2 }
  })
  const tapStrip = async () => { const pt = await stripPoint(); if (pt) { await page.touchscreen.tap(pt.x, pt.y); await untilSettled(page) } return !!pt }
  // 900 一開場是浮層、宿主被擋:先點留白處收起(此時沒有對話框,只是回到起點)
  if (width === 900) await tapStrip()
  await tap('[role="row"] a[href$="/tasks/4821"]')
  const dialogOpened = await h.dialogs()
  if (width === 1440) await tap('[role="complementary"] button[aria-label="關閉面板"]')
  const before = { dialogs: await h.dialogs(), panelOpen: await h.panelOpen(), fab: await h.$(FAB) }
  if (before.fab) await tap(FAB)
  const afterFab = { dialogs: await h.dialogs(), panelOpen: await h.panelOpen(), loc: await h.location() }
  check(`${W} S16 對話框開著、agent 關著,觸控點入口鈕 → agent 開、對話框留著(舊 bug:入口鈕被換成面板之後才判框外,對話框被關)`,
    dialogOpened === 1 && touchPressKeepsDialog({ before, after: afterFab }) && afterFab.loc === TASK_4821, JSON.stringify({ dialogOpened, before, afterFab }))
  if (width === 900) {
    const tapped = await tapStrip()
    const afterStrip = { dialogs: await h.dialogs(), panelOpen: await h.panelOpen() }
    check(`${W} S16 浮層開在對話框上,觸控點浮層留白處 → 只關面板、對話框留著(2026-09-17 a 案;舊 bug:代理遮罩隨面板卸載之後才判框外)`,
      tapped && afterStrip.panelOpen === false && afterStrip.dialogs === 1, JSON.stringify({ tapped, afterStrip }))
  }
  await closeBrowserBetweenRounds(browser)
}

// ── S15 未存檔的修改 → 離開前先確認(v14 推導表「窄螢幕,內部導航觸發沒有 URL 的未存檔確認框」+ 取消 / 確認前往兩列;
//    2026-09-29,待辦總帳 OE11;story `UnsavedChangesGuard` 一開場就停在確認框上)──
//    並排 1440 與浮層 900 各走一次:確認框蓋住代理(條 A)→ 取消:對話框、修改、代理都在原地 → 再從代理點「我的任務」又被攔 →
//    確認:宿主到「我的任務」、對話框關;並排代理維持開啟、浮層代理收成入口鈕(條 B·C·E)。
const guardId = Object.values(index.entries).find((e) => e.type === 'story' && /agentpanel/i.test(e.id) && /unsaved-changes-guard/.test(e.id))?.id
if (!guardId) { console.log('✗ 找不到 UnsavedChangesGuard story'); instrumentFails.push({ width: 0, detail: 'UnsavedChangesGuard story 不在 index.json' }) }
for (const width of guardId ? [1440, 900] : []) {
  const opened = await openDemo(width, 900, guardId)
  if (!opened) continue
  const { browser, page } = opened
  // 900 的畫布 866 放不下舞台最小 600 + 面板最小 360 → 浮層;1440 放得下 → 並排(沒有固定門檻,這兩個寬度落在兩邊)
  const overlay = width < 960
  const W = `[${width}px ${overlay ? '浮層' : '並排'}]`
  const h = bind(page)
  const DIRTY_TITLE = '修正登入逾時(含 SSO 逾時)'
  const FAB = 'button[aria-label="開啟智慧代理"]'
  const titleValue = () => page.evaluate(() => document.querySelector('#demo-task-title')?.value ?? null)
  const state = async () => ({ dialogs: await h.dialogs(), confirm: await h.$('#demo-leave-confirm'), loc: await h.location(), tab: await h.selectedTab(), title: await titleValue(), panelOpen: await h.panelOpen(), draft: (await h.panelInput())?.value ?? null, fab: await h.$(FAB) })
  // 「代理被擋」的判準與 S5 同一個:打字無效(一般 modal 的焦點鎖 + pointer-events,不是 inert 屬性 —— S5 實測並存中的面板不會被標 inert)
  const s0 = await state()
  await h.typeIntoPanel('x')
  const s0typed = (await h.panelInput())?.value ?? null
  check(`${W} S15 開場:任務對話框帶著未儲存的修改 + 沒有網址的確認框在上面(兩層)、網址仍是任務網址、代理被擋(打字無效;條 A)`, s0.dialogs === 2 && s0.confirm && s0.title === DIRTY_TITLE && s0.loc === TASK_4821 && s0.draft === '' && s0typed === '', JSON.stringify({ ...s0, typed: s0typed }))
  await h.click('#demo-leave-cancel')
  const s1 = await state()
  await h.typeIntoPanel('y')
  const s1typed = (await h.panelInput())?.value ?? null
  check(`${W} S15 取消:確認框消失,對話框與修改都還在、網址不動、代理面板仍開著且可用(打得進字;推導表「按取消」)`, s1.dialogs === 1 && !s1.confirm && s1.title === DIRTY_TITLE && s1.loc === TASK_4821 && s1.panelOpen && s1typed === 'y', JSON.stringify({ ...s1, typed: s1typed }))
  await h.click('#demo-link-mine')
  const s2 = await state()
  check(`${W} S15 再從代理點「我的任務」:導航停下來等確認(確認框回來、網址不動、修改還在)`, s2.dialogs === 2 && s2.confirm && s2.loc === TASK_4821 && s2.title === DIRTY_TITLE, JSON.stringify(s2))
  await h.click('#demo-leave-confirm')
  const s3 = await state()
  check(`${W} S15 不儲存並前往:宿主到「我的任務」、對話框關;${overlay ? '浮層代理收成入口鈕' : '並排代理維持開啟'}(推導表「按確認前往」)`, s3.dialogs === 0 && s3.loc === MINE_URL && s3.tab === '我的任務' && (overlay ? (!s3.panelOpen && s3.fab) : s3.panelOpen), JSON.stringify(s3))
  // 對照組:對話框剛開、沒有修改 → 代理的連結照舊直接走,不出確認框(浮層態每次從代理導向舞台都會收成入口鈕,先點回來)
  if (overlay) await h.click(FAB)
  await h.click('#demo-link-task-4821')
  const s4 = await state()
  if (overlay) await h.click(FAB)
  await h.click('#demo-link-mine')
  const s5 = await state()
  check(`${W} S15 對照組:對話框剛開、沒有修改 → 代理再點「我的任務」直接走,不出確認框`, s4.dialogs === 1 && s4.loc === TASK_4821 && s5.dialogs === 0 && !s5.confirm && s5.loc === MINE_URL, JSON.stringify({ s4, s5 }))
  await closeBrowserBetweenRounds(browser)
}

await server.stop()
const failed = results.filter((r) => !r.ok).length
if (instrumentFails.length) {
  // 沒量到 ≠ 通過:story 開不起來的寬度一條斷言都沒跑,不得印「全部通過」,也不得算成產品失敗
  console.log(`✗ 儀器失效:${instrumentFails.map((f) => `${f.width}px`).join(' / ')} 的示範 story「${id}」沒有量到 —— 這不是產品裁決,但本次不能宣稱這些寬度通過`)
  for (const f of instrumentFails) console.log(`  · ${f.width}px:${f.detail}`)
  // 同源 404 帳本由上方 process.once('exit') 在非零結束時印出
}
if (failed) { console.log(`✗ ${failed} 條失敗`); process.exit(1) }
if (instrumentFails.length) process.exit(1)
console.log(`✓ 代理整頁示範全部通過(${results.length} 條;1440 / 1180 並排 + 900 浮層)`)
process.exit(0)
