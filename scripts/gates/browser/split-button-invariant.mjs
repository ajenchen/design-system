#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#定位 「主鈕永遠直接執行最常用的那個動作;只有箭頭那一半開選單」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#四型的組成 「**外側維持 Button 的圓角**(`rounded-md`),只有交接處兩邊是直角」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#四型的組成 「**共用的那一條框只畫一次**」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#四型的組成 「**往上疊的先後:滑過 < 聚焦 = 選單開著**」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#四型的組成 「**整組的寬 = 兩半的寬**」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#箭頭 「盒 xs / sm / md **10px**、lg **12px**,線粗 = 旁邊主圖示的實畫線粗」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#選單 「**起始邊對齊整組的起始邊**(不是箭頭鈕的起始邊);與整組的間距 = `OVERLAY_SIDE_OFFSET` 8」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#選單 「選單的結束邊對齊整組的結束邊」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#狀態 「兩半一起停用(Button `disabled`);不提供只停一半」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#狀態 「聚焦的那一半在上,焦點框四邊完整」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#A11y 預設 「**兩個 Tab 停點**:先主鈕、再箭頭鈕」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#A11y 預設 「整條只有一個 Tab 停點,主鈕與箭頭鈕各是 ← → 的一格」
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#A11y 預設 「整組一起收,不拆成兩半」
 * @implements packages/design-system/src/components/SegmentedControl/segmented-control.spec.md#Item 連體手法 「**共用的那條線**跟畫它的那一項的外框同色,深淺色都是」
 * @implements packages/design-system/src/tokens/color/color.spec.md#相連兩格共用的那條線 「這條線跟畫它的那一格的外框同色,深淺色都是」
 * @implements packages/design-system/src/components/FieldControlGroup/field-control-group.spec.md#States 「**共用的那條線**跟畫它的那一格的外框同色,深淺色都是」
 * @implements packages/design-system/src/components/FieldControlGroup/field-control-group.spec.md#States 「右邊那格停用、左邊沒停用時相反:左邊那格畫」
 * @implements packages/design-system/src/components/FieldControlGroup/field-control-group.spec.md#States 「停用格的框看起來跟旁邊沒停用那格一樣亮,深淺色都是」
 * @gate-contract
 *   保證: 分割按鈕四型的接縫(primary 空 1、其餘貼齊;secondary / tertiary 共用的那一條框只由一半畫,兩個主題都與外框同色;交接處直角、
 *         外側有圓角)、箭頭盒與箭頭鈕寬、四個尺寸、選單以整組為基準(起始邊、間距、最窄 = max(180, 整組寬);標題列右側的那一組對齊結束邊、不跑出卡片)、往上疊的先後(滑過 < 聚焦 = 開著)、
 *         焦點框往內而且滑鼠停在另一半時四邊仍畫得出來、整組一起停用(至少一組真的兩半都停)、直向容器裡不撐開、直排 ButtonGroup 裡撐滿,
 *         以及真鍵盤:兩個 Tab 停點、主鈕按 Enter 不開選單、箭頭按 Enter / ↓ 開選單且焦點到第一項、Esc 焦點回箭頭;
 *         放進 Toolbar:整條一個 Tab 停點、主鈕與箭頭鈕各是 ← → 的一格,放不下時整組收起、收起後從「⋯」點得到主動作。
 *         SegmentedControl 與 FieldControlGroup 的每一條接縫(兩個主題 × 靜止 / 滑過左右 / 聚焦左右,範例含選中、停用、驗證錯誤)跟畫它的那一格的上框同色(深色顯眼的格優先,其次疊在上面的那格;容差寫實量值,深色另在對話框底量一次),線的上下兩端沒有亮點;
 *         沒有框的格(唯讀、按下的切換鈕)不參加共用線:旁邊有框的那格照自己的框畫,兩格都沒有框就沒有線;只有一邊有框的(唯讀)那條線看得見,深色至少跟有框那格的上框一樣明顯;欄位組每一格的底色跟同一格搬到組外相同(停用、唯讀的灰底在)。欄位組裡停用那格的框跟旁邊沒停用那格同色(深淺色;頁面、對話框兩種底)。
 *   紅: 任一格不符 → 指名哪一則、哪一型、量到多少,exit 1。
 *   綠: 四型 × 量測全部相符。期望值從 icon-size.ts / overlay-geometry.ts / dropdown-menu.tsx 讀,不在這裡另寫一份。
 *   量法: 靜態站開 story,讀 getBoundingClientRect 與 computed style;接縫的顏色與焦點框讀畫面像素(焦點框的量法住 lib/ring-edge-probe.mjs)。
 *         無動畫,重複跑恆等。
 *         --selftest = 判定表(每種錯各自必紅)+ 真頁面注入錯誤(接縫留縫、外側直角、只停一半、停用範例兩半都沒停、主鈕開選單的屬性;框畫兩次、聚焦不往上疊、撐開、停用的那格蓋在旁邊、灰底變白、唯讀旁邊的線不見、深色共用的線不見、深色兩格各畫一條整的、沒有框的兩格中間多一條線、條件把唯讀與按下的切換鈕算進共用線、旁邊那格沒讓線、實色框被蓋住時上面那格沒讓線、角落沒圓掉)必紅。
 *
 * Run: `node scripts/gates/browser/split-button-invariant.mjs [--static=<dir>] [--selftest]`
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { ringEdgeGaps } from '../../lib/ring-edge-probe.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const DS = 'packages/design-system/src'
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = path.resolve(staticArg ? staticArg.slice('--static='.length) : path.join(REPO, 'storybook-static'))
const STORY = 'design-system-components-splitbutton-'
// 幾何容差:量到的是 CSS px,四捨五入誤差以內
const TOL = 0.6

function readNumber(file, pattern, label) {
  const value = Number(pattern.exec(readFileSync(path.join(REPO, DS, file), 'utf8'))?.[1])
  if (!Number.isFinite(value)) throw new StoryRenderInstrumentError(`讀不到 ${label}(${file})`)
  return value
}
export function loadExpected() {
  const icon = 'tokens/uiSize/icon-size.ts'
  const arrow = (size) => readNumber(icon, new RegExp(`DISCLOSURE_INDICATOR_SIZE = \\{[^}]*\\b${size}: (\\d+)`), `DISCLOSURE_INDICATOR_SIZE.${size}`)
  return {
    arrow: { xs: arrow('xs'), sm: arrow('sm'), md: arrow('md'), lg: arrow('lg') },
    sideOffset: readNumber('tokens/elevation/overlay-geometry.ts', /export const OVERLAY_SIDE_OFFSET = (\d+)/, 'OVERLAY_SIDE_OFFSET'),
    menuMin: readNumber('components/DropdownMenu/dropdown-menu.tsx', /DROPDOWN_MENU_MIN_WIDTH_PX = (\d+)/, 'DROPDOWN_MENU_MIN_WIDTH_PX'),
    // 往內的焦點框:一般 / 主色底各自的「退幾 px」,讀 styles/base.css 的 utility
    ring: Object.fromEntries([['inset', 'focus-ring-inset'], ['emphasis', 'focus-ring-inset-emphasis']].map(([k, name]) =>
      [k, -readNumber('styles/base.css', new RegExp(`@utility ${name} \\{[^}]*outline-offset: -(\\d+)px`), name)])),
  }
}

const SEAM = { primary: 1, secondary: 0, tertiary: 0, text: 0 }
// 交接處誰畫框 [主鈕右框, 箭頭鈕左框](px);只有 secondary / tertiary 有看得見的框
const SHARED_EDGE = { secondary: [0, 1], tertiary: [0, 1] }
// 接縫與外框的像素差:同一個顏色、同一個底,只留抗鋸齒與色彩管理的誤差(0–255)
const COLOR_TOL = 3
// 以下五個是深色共用那條線的上限(每色取最大):2026-12-27 在 state-behavior 逐條實量,不留餘裕;後面寫 0.1.0-beta.167 同一種差多少(改壞回去就超過)
// 兩格都是灰框,靜止與停用:現在 0 到 1;0.1.0-beta.167 差 52 到 53
const JOINT_TOL = 2
// 實色的框被蓋在下面、由它畫(焦點停在選中旁邊、錯誤在左):現在 16 到 18;0.1.0-beta.167 差 66 到 71
// @value-source: packages/design-system/src/tokens/color/color.spec.md 「線上多一層 8% 的底,跟它自己的外框最多差 18 階」
const UNDER_TOL = 18
// 滑過的灰框:現在 9 到 10;0.1.0-beta.167 差 38
// @value-source: packages/design-system/src/tokens/color/color.spec.md 「滑過的灰框線比外框亮 9 到 10 階」
const LIT_TOL = 10
// 線的上下兩端:靜止現在 3 到 5;0.1.0-beta.167 差 52
// @value-source: packages/design-system/src/tokens/color/color.spec.md 「端點比兩格的上框亮 5 以內不算亮點」
const CAP_TOL = 5
// 滑過的那格:端點現在 24 到 25;0.1.0-beta.167 差 38
// @value-source: packages/design-system/src/tokens/color/color.spec.md 「滑過的那格不圓,端點最多亮 25 階」
const LIT_CAP_TOL = 25
// 有鍵盤焦點的那格(圓了,焦點框的角也跟著變):端點現在 13;0.1.0-beta.167 差 52
// @value-source: packages/design-system/src/tokens/color/color.spec.md 「有鍵盤焦點的那格不圓,端點最多亮 13 階」
const CAP_FOCUS_TOL = 13
const near = (a, b) => Math.abs(a - b) <= TOL

/** 純函式:一組 SplitButton 的靜態量測 → 不符的句子。size 沒給 = 不驗箭頭盒的尺寸檔。 */
export function judgeGroup(g, expected) {
  const out = []
  const where = `${g.where} ${g.variant}${g.size ? ` ${g.size}` : ''}`
  if (!(g.variant in SEAM) || g.buttons !== 2) return [`${INSTRUMENT_FAIL_MARKER}:${where} 不是兩顆鈕或不認得的型`]
  if (!near(g.seam, SEAM[g.variant])) out.push(`${where} 交接處 ${g.seam}px,應 ${SEAM[g.variant]}`)
  const edge = SHARED_EDGE[g.variant]
  if (edge && edge.some((w, i) => !near(w, g.edge[i]))) out.push(`${where} 共用的框沒有只畫一次(主鈕右框 ${g.edge[0]} / 箭頭鈕左框 ${g.edge[1]},應 ${edge.join(' / ')})`)
  if (g.innerRadius.some((r) => r !== 0)) out.push(`${where} 交接處不是直角(${g.innerRadius.join(' / ')})`)
  if (g.outerRadius.some((r) => !(r > 0))) out.push(`${where} 外側沒有 Button 的圓角(${g.outerRadius.join(' / ')})`)
  if (!near(g.mainH, g.arrowH)) out.push(`${where} 兩半不等高(${g.mainH} / ${g.arrowH})`)
  if (g.size && !near(g.icon, expected.arrow[g.size])) out.push(`${where} 箭頭盒 ${g.icon}px,應 ${expected.arrow[g.size]}`)
  if (g.variant === 'text') { if (!near(g.arrowW, g.icon)) out.push(`${where} 箭頭鈕寬 ${g.arrowW}px,應等於箭頭 ${g.icon}`) }
  else if (!near(g.arrowW, g.arrowH)) out.push(`${where} 箭頭鈕 ${g.arrowW} × ${g.arrowH},應是正方形`)
  if (g.mainStroke !== null && !near(g.stroke, g.mainStroke)) out.push(`${where} 箭頭線粗 ${g.stroke}px,旁邊主圖示 ${g.mainStroke}px`)
  if (g.mainPopup || g.mainExpanded !== null) out.push(`${where} 主鈕帶了選單屬性(aria-haspopup / aria-expanded)`)
  if (g.arrowPopup !== 'menu' || g.arrowExpanded === null) out.push(`${where} 箭頭鈕缺 aria-haspopup="menu" 或 aria-expanded`)
  if (!g.arrowName) out.push(`${where} 箭頭鈕沒有名字`)
  if (g.disabled[0] !== g.disabled[1]) out.push(`${where} 只停了一半(主鈕 ${g.disabled[0]} / 箭頭 ${g.disabled[1]})`)
  return out
}

/** 純函式:走完的每一組 → 停用範例有沒有真的停用。judgeGroup 只比兩半一不一致,「兩半都沒停」要在這裡擋。 */
export function judgeDisabledExample(groups) {
  return groups.some((g) => g.disabled?.[0] && g.disabled[1]) ? [] : [`${groups.length} 組裡沒有一組是兩半都停用的(停用範例沒有停用,或那一則範例被拿掉了)`]
}

/** 純函式:每一半聚焦時的焦點框 → 不符的句子(另一半緊貼著,一律往內;主色底用白線那一條)。 */
export function judgeFocusRing(list, expected) {
  if (!list.length) return [`${INSTRUMENT_FAIL_MARKER}:沒有量到任何一半的焦點框`]
  return list.filter((f) => f.style === 'none' || f.offset !== (f.variant === 'primary' ? expected.ring.emphasis : expected.ring.inset))
    .map((f) => `${f.variant} ${f.half} 的焦點框退 ${f.offset}px(${f.style}),應 ${f.variant === 'primary' ? expected.ring.emphasis : expected.ring.inset}px 往內`)
}

/** 純函式:接縫與外框的像素 → 不符的句子。list = [{ where, outer: [r,g,b], seam: [r,g,b], inside: [r,g,b] }];inside = 接縫旁邊的底色(量具對照:框要跟底不同色才算看得到)。 */
export function judgeSeamColor(list) {
  if (!list.length) return [`${INSTRUMENT_FAIL_MARKER}:沒有量到任何一條接縫的顏色`]
  const far = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
  return list.flatMap((c) => {
    if (c.kind === 'dead') return far(c.live, c.inside) <= COLOR_TOL ? [`${INSTRUMENT_FAIL_MARKER}:${c.where} 沒停用那格的框跟底色分不出來(${c.live} / ${c.inside}),沒截到框`] : far(c.live, c.dead) > 2 ? [`${c.where} 停用那格的框 ${c.dead} 與旁邊沒停用那格 ${c.live} 不同色`] : []
    if (c.kind === 'fill') return far(c.got, c.alone) > 1 ? [`${c.where} 的底色 ${c.got},單獨一格是 ${c.alone}`] : []
    if (c.kind === 'dark') return far(c.outer, c.inside) <= COLOR_TOL ? [`${c.where} 沒截到框(上框 ${c.outer} 跟格子裡 ${c.inside} 同色)`] : far(c.seam, c.inside) < far(c.outer, c.inside) - COLOR_TOL ? [`${c.where} 分隔線比外框淡(線 ${c.seam},外框 ${c.outer},底 ${c.inside})`] : []
    if (c.kind === 'cap') { const most = Math.max(...c.tops.flat()); return c.caps.filter((dot) => Math.max(...dot) > most + (c.tol ?? CAP_TOL)).slice(0, 1).map((dot) => `${c.where} 線的端點有亮點(${dot},兩格的上框 ${c.tops.join(' / ')})`) }
    if (c.kind === 'bare') return c.edge.some((e, i) => e !== c.own[i]) ? [`${c.where} 沒有框的格參加了共用線:相接的兩邊是 ${c.edge.join(' / ')},照自己的框應是 ${c.own.join(' / ')}`] : []
    if (c.kind === 'line') return Math.min(far(c.seam, c.inside), far(c.seam, c.before)) <= COLOR_TOL ? [`${c.where} 分隔線看不見(線 ${c.seam},兩邊的底 ${c.before} / ${c.inside})`] : []
    if (far(c.outer, c.inside) <= COLOR_TOL) return [`${INSTRUMENT_FAIL_MARKER}:${c.where} 外框跟底色分不出來(${c.outer} / ${c.inside}),沒截到框`]
    return far(c.outer, c.seam) > (c.tol ?? COLOR_TOL) ? [`${c.where} 接縫 ${c.seam} 與外框 ${c.outer} 不同色`] : []
  })
}

/** 純函式:一半聚焦、滑鼠停在另一半時的疊放與焦點框 → 不符的句子。 */
export function judgeStack(list) {
  if (!list.length) return [`${INSTRUMENT_FAIL_MARKER}:沒有量到任何一次「聚焦 + 滑過另一半」`]
  return list.flatMap((f) => {
    if (f.instrument.length) return [`${INSTRUMENT_FAIL_MARKER}:${f.where} ${f.instrument.join(';')}`]
    const out = []
    if (!(f.hoverZ > 0)) out.push(`${f.where} 滑過的那一半沒有往上疊`)
    if (!(f.focusZ > f.hoverZ)) out.push(`${f.where} 聚焦的那一半沒有疊在滑過之上(${f.focusZ} / ${f.hoverZ})`)
    if (f.gaps > 0) out.push(`${f.where} 焦點框缺 ${f.gaps} 點(${f.segs.join('、')})`)
    return out
  })
}

/** 純函式:直向容器裡的整組寬 → 不符的句子。 */
export function judgeHug(h) {
  if (!h) return [`${INSTRUMENT_FAIL_MARKER}:沒有量到直向容器裡的那一組`]
  if (!(h.container > h.halves + 1)) return [`${INSTRUMENT_FAIL_MARKER}:直向容器(${h.container})沒有比整組寬,量不出有沒有撐開`]
  return near(h.group, h.halves) ? [] : [`直向容器裡整組被撐開(整組 ${h.group},兩半合計 ${h.halves})`]
}

/** 純函式:放進 Toolbar 的紀錄 → 不符的句子。 */
export function judgeToolbar(t) {
  const out = []
  if (t.role !== 'toolbar') out.push(`${INSTRUMENT_FAIL_MARKER}:範例裡的那一條不是 role="toolbar"(${t.role})`)
  if (t.tabStops !== 1) out.push(`Toolbar 裡有 ${t.tabStops} 個 Tab 停點,應是整條一個`)
  if (t.walk.join(',') !== 'main,arrow') out.push(`Toolbar 裡按 → 走到 ${t.walk.join(' → ')},應是主鈕 → 箭頭鈕`)
  if (t.arrowDown !== 'first-item') out.push(`Toolbar 裡箭頭鈕按 ↓:焦點在 ${t.arrowDown},應是選單第一項`)
  if (!t.collapsedWhole) out.push('Toolbar 放不下時沒有整組收起(兩半不同進退,或根本沒收)')
  else if (!t.appliedFromMenu) out.push('Toolbar 收起後,從「⋯」的子選單點目前的樣式沒有執行主動作')
  return out
}

/** 純函式:開著的選單 → 不符的句子。`align` = 應該對齊整組的哪一邊。 */
export function judgeMenu(m, expected, align = 'start') {
  const out = []
  if (!m) return [`${INSTRUMENT_FAIL_MARKER}:選單沒有打開,量不到基準`]
  if (align === 'end') {
    const gap = (m.left + m.width) - (m.groupLeft + m.groupWidth)
    if (!near(gap, 0)) out.push(`選單結束邊離整組 ${gap}px,應對齊`)
  } else if (!near(m.left, m.groupLeft)) out.push(`選單起始邊離整組 ${m.left - m.groupLeft}px,應對齊`)
  if (!near(m.top - m.groupBottom, expected.sideOffset)) out.push(`選單離整組 ${m.top - m.groupBottom}px,應 ${expected.sideOffset}`)
  if (m.width < Math.max(expected.menuMin, m.groupWidth) - TOL) out.push(`選單寬 ${m.width}px,最窄應 ${Math.max(expected.menuMin, m.groupWidth)}`)
  if (!(m.arrowZ > 0)) out.push('選單開著時箭頭鈕沒有往上疊')
  return out
}

/** 純函式:標題列右側打開的選單不得跑出它所在的卡片。`card` = 卡片的左右緣。 */
export function judgeInsideCard(m, card) {
  if (!m) return [`${INSTRUMENT_FAIL_MARKER}:選單沒有打開,量不到有沒有跑出卡片`]
  if (!card) return [`${INSTRUMENT_FAIL_MARKER}:找不到選單所在的卡片`]
  // 整組其實不在右側、或選單比卡片寬,這一題就沒有在量,不能讀成綠
  const width = card.right - card.left
  if (m.width > width || m.groupLeft + m.groupWidth / 2 < card.left + width * 2 / 3) return [`${INSTRUMENT_FAIL_MARKER}:整組不在卡片右側,量不到有沒有跑出卡片`]
  const over = Math.max(m.left + m.width - card.right, card.left - m.left)
  return over > TOL ? [`選單跑出卡片 ${Math.round(over * 100) / 100}px`] : []
}

/** 純函式:真鍵盤走一遍的紀錄 → 不符的句子。 */
export function judgeKeyboard(k) {
  const out = []
  if (k.tab.join(',') !== 'main,arrow') out.push(`Tab 依序停在 ${k.tab.join(' → ') || '(都沒停)'},應是主鈕 → 箭頭鈕`)
  if (k.mainEnterOpens) out.push('主鈕按 Enter 開了選單')
  if (k.mainEnterRan !== true) out.push('主鈕按 Enter 沒有執行主動作')
  for (const key of ['Enter', 'ArrowDown']) if (k.open[key] !== 'first-item') out.push(`箭頭鈕按 ${key}:焦點在 ${k.open[key]},應是選單第一項`)
  if (k.escape !== 'arrow') out.push(`選單裡按 Esc:焦點在 ${k.escape},應回箭頭鈕`)
  return out
}

// 頁面裡讀一組的量測(Playwright evaluate 用;不引外層變數)
const readGroups = (where) => {
  const px = (v) => Math.round(parseFloat(v) * 100) / 100
  const strokeOf = (svg) => {
    if (!svg) return null
    const w = parseFloat(getComputedStyle(svg).strokeWidth)
    return Math.round((w * svg.getBoundingClientRect().width / 24) * 100) / 100
  }
  return [...document.querySelectorAll('#storybook-root [data-split-button]')].map((group) => {
    const buttons = [...group.querySelectorAll(':scope > button')]
    const [main, arrow] = buttons
    if (buttons.length !== 2) return { where, variant: group.dataset.variant, buttons: buttons.length }
    const a = main.getBoundingClientRect(), b = arrow.getBoundingClientRect()
    const ms = getComputedStyle(main), as = getComputedStyle(arrow)
    const off = (el) => el.disabled || el.getAttribute('aria-disabled') === 'true'
    const row = group.closest('tr')?.querySelector('td')?.textContent?.match(/^(xs|sm|md|lg)\b/)?.[1] ?? null
    return {
      where, variant: group.dataset.variant, size: row, buttons: 2,
      seam: px(b.left - a.right), mainH: px(a.height), arrowH: px(b.height), arrowW: px(b.width),
      icon: px(arrow.querySelector('svg')?.getBoundingClientRect().width ?? NaN), stroke: strokeOf(arrow.querySelector('svg')), mainStroke: strokeOf(main.querySelector('svg')),
      edge: [ms.borderRightWidth, as.borderLeftWidth].map(px),
      innerRadius: [ms.borderTopRightRadius, ms.borderBottomRightRadius, as.borderTopLeftRadius, as.borderBottomLeftRadius].map(px),
      outerRadius: [ms.borderTopLeftRadius, ms.borderBottomLeftRadius, as.borderTopRightRadius, as.borderBottomRightRadius].map(px),
      mainPopup: main.getAttribute('aria-haspopup'), mainExpanded: main.getAttribute('aria-expanded'),
      arrowPopup: arrow.getAttribute('aria-haspopup'), arrowExpanded: arrow.getAttribute('aria-expanded'),
      arrowName: arrow.getAttribute('aria-label') ?? '', disabled: [off(main), off(arrow)],
    }
  })
}

const open = (page, origin, id, theme = 'light') => openStory(page, `${origin}/iframe.html?id=${encodeURIComponent(STORY + id)}&viewMode=story&globals=theme:${theme}`, { waitFor: '#storybook-root [data-split-button]', label: id })
// 只認開著的那一份:收起動畫中還掛著的選單是 data-state=closed,當成開著會讓「沒打開」讀成有打開(BL-443)
const OPEN_MENU = '[role="menu"][data-state="open"]'
const half = (page) => page.evaluate((OPEN_MENU) => {
  const el = document.activeElement
  const buttons = [...(el?.closest('[data-split-button]')?.querySelectorAll(':scope > button') ?? [])]
  if (el?.closest(OPEN_MENU)) return el === el.closest(OPEN_MENU).querySelector('[role^="menuitem"]') ? 'first-item' : 'menu'
  return ['main', 'arrow'][buttons.indexOf(el)] ?? 'elsewhere'
}, OPEN_MENU)
const menuOpen = (page) => page.evaluate((OPEN_MENU) => document.querySelector(OPEN_MENU) !== null, OPEN_MENU)
const settle = async (page) => {
  const r = await settleAfterInteraction(page, { frames: 6 })
  if (!r.ok) throw new StoryRenderInstrumentError('互動後版面一直沒有停')
}
const readMenu = (page) => page.evaluate((OPEN_MENU) => {
  const menu = document.querySelector(OPEN_MENU)
  const arrow = document.querySelector('[data-split-button] > button[aria-expanded="true"]')
  const group = arrow?.closest('[data-split-button]')
  if (!menu || !group) return null
  const m = menu.getBoundingClientRect(), g = group.getBoundingClientRect(), r = (v) => Math.round(v * 100) / 100
  return { left: r(m.left), top: r(m.top), width: r(m.width), groupLeft: r(g.left), groupBottom: r(g.bottom), groupWidth: r(g.width), arrowZ: Number(getComputedStyle(arrow).zIndex) || 0 }
}, OPEN_MENU)

// 標題列最右側的那一組(展示「建立任務」):選單對齊整組的結束邊,而且留在卡片裡
async function readHeaderMenu(page, origin, { inject = null } = {}) {
  await open(page, origin, '展示--create-task')
  await page.locator('#storybook-root [data-split-button] > button[aria-haspopup="menu"]').click(); await settle(page)
  if (inject) { await page.evaluate(inject); await settle(page) }
  const card = await page.evaluate(() => {
    const r = document.querySelector('#storybook-root [data-split-button]')?.closest('section')?.getBoundingClientRect()
    return r ? { left: r.left, right: r.right } : null
  })
  return { menu: await readMenu(page), card }
}
const judgeHeaderMenu = ({ menu, card }, expected) => [...judgeMenu(menu, expected, 'end'), ...judgeInsideCard(menu, card)].map((s) => `標題列右側:${s}`)

const ENABLED = ':not(:disabled):not([aria-disabled="true"])'

/** 接縫與外框的像素:停用的那一組也量(停用框是另一個顏色)。橫線取 1/4 高,避開字與圖示 */
async function readSeamColors(page, origin, { inject = null } = {}) {
  const { PNG } = createRequire(path.join(REPO, 'package.json'))('pngjs')
  const out = []
  for (const theme of ['light', 'dark']) for (const id of ['設計規格--overview', '設計規格--state-behavior']) {
    await open(page, origin, id, theme)
    if (inject) await page.evaluate(inject)
    const groups = page.locator('#storybook-root [data-variant="secondary"], #storybook-root [data-variant="tertiary"]')
    for (let i = 0; i < await groups.count(); i++) {
      const group = groups.nth(i)
      await group.scrollIntoViewIfNeeded(); await page.mouse.move(0, 0); await settle(page)
      const box = await group.evaluate((g) => {
        const r = g.getBoundingClientRect(), a = g.querySelectorAll('button')[1].getBoundingClientRect()
        return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.right) - Math.round(r.x), height: Math.round(r.height), seam: Math.round(a.x) - Math.round(r.x), name: `${g.dataset.variant}${g.querySelector('[aria-disabled="true"], :disabled') ? ' 停用' : ''}` }
      })
      const png = PNG.sync.read(await page.screenshot({ clip: { x: box.x, y: box.y, width: box.width, height: box.height } }))
      const at = (x) => [...png.data.subarray((Math.round(png.height / 4) * png.width + x) * 4, (Math.round(png.height / 4) * png.width + x) * 4 + 3)]
      out.push({ where: `${theme} ${box.name}`, outer: at(0), seam: at(box.seam), inside: at(box.seam + 3) })
    }
  }
  return out
}

// 另外兩個把框接在一起的元件:「共用的那條線」跟畫它的那一格的外框同色(segmented-control.spec.md「Item 連體手法」、field-control-group.spec.md「States」)
const JOINED = [
  { story: 'design-system-components-segmentedcontrol-設計規格--state-behavior', cells: '#storybook-root [role="radiogroup"] > button, #storybook-root [role="group"] > button[data-state]' },
  { story: 'design-system-components-fieldcontrolgroup-設計規格--state-behavior', cells: '#storybook-root [data-field-control-group] > *' },
]
const JOINED_STATES = ['靜止', '滑過左', '滑過右', '聚焦左', '聚焦右']

/**
 * 每一對相鄰的格 × 兩個主題 × 五種狀態。兩邊都有看得見的框 → 共用的那條線跟「畫它的那格」自己的上框同色(疊在上面的那格,一樣高 = 右邊那格;深色只有一格是實色的框時是它;
 * 停用的在最底層);線的上下兩端(兩格的上框、下框也重疊)不比兩格的上框亮出 CAP_TOL。只有一邊有框(唯讀)→ 淺色那條線要看得見,深色跟底的差不小於有框那格的上框跟底的差
 * (光是半透明的底疊兩次也會亮一點,只看「跟底不同色」認不出線不見)。兩邊都沒有框 → 不量線。
 * 欄位組另量每一格靜止的底色 = 同一格搬到組外的底色(停用、唯讀的灰底要在)。
 */
async function readJoinedSeams(page, origin, { inject = null } = {}) {
  const { PNG } = createRequire(path.join(REPO, 'package.json'))('pngjs')
  const out = []
  const pixel = async (x, y) => { const png = PNG.sync.read(await page.screenshot({ clip: { x, y, width: 1, height: 1 } })); return [...png.data.subarray(0, 3)] }
  for (const theme of ['light', 'dark']) for (const { story, cells } of JOINED) {
    await openStory(page, `${origin}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story&globals=theme:${theme}`, { waitFor: cells, label: story })
    if (inject) await page.evaluate(inject)
    const all = page.locator(cells)
    const count = await all.count()
    const segmented = story.includes('segmented'), name = segmented ? 'SegmentedControl' : 'FieldControlGroup'
    if (!segmented) for (let i = 0; i < count; i++) {
      await all.nth(i).evaluate((el) => el.scrollIntoView({ block: 'center' }))
      const spot = (el) => { const q = el.getBoundingClientRect(); return [Math.round(q.x) + 4, Math.round(q.y + q.height / 4)] }
      const got = await pixel(...await all.nth(i).evaluate(spot))
      const at = await all.nth(i).evaluate((el) => {
        const alone = el.cloneNode(true)
        alone.style.width = `${el.offsetWidth}px`; alone.dataset.seamAlone = ''
        el.parentElement.after(alone)
        alone.scrollIntoView({ block: 'center' })
        const q = alone.getBoundingClientRect()
        return [Math.round(q.x) + 4, Math.round(q.y + q.height / 4)]
      })
      out.push({ kind: 'fill', where: `${theme} ${name} 第 ${i + 1} 格`, got, alone: await pixel(...at) })
      await page.evaluate(() => document.querySelector('[data-seam-alone]').remove())
    }
    // 沒有框的格(唯讀、按下的切換鈕)不參加共用線:兩格都沒有框 → 中間沒有線;只有一格有框 → 那條線就是它自己那一邊,跟自己的上框同一個框色。
    // 範例沒有每一種,拿範例的欄位、唯讀那格與一顆按下的切換鈕兩兩相接
    if (!segmented) out.push(...await page.evaluate(({ cells, theme }) => {
      const only = document.querySelector(`${cells}[data-field-mode="readonly"]`), group = only.parentElement, field = document.querySelector(`${cells}[data-field-mode="edit"]:not([aria-invalid="true"])`)
      const pressed = () => Object.assign(document.createElement('button'), { className: 'framed-control border border-transparent', textContent: '置頂', ariaPressed: 'true' }), kinds = { 欄位: () => field.cloneNode(true), 唯讀: () => only.cloneNode(true), 切換鈕: pressed }
      return Object.keys(kinds).flatMap((a) => Object.keys(kinds).filter((b) => a !== '欄位' || b !== '欄位').map((b) => {
        const row = group.cloneNode(false), left = kinds[a](), right = kinds[b](); row.append(left, right); group.after(row)
        const css = [getComputedStyle(left), getComputedStyle(right)], edge = [css[0].borderRightColor, css[1].borderLeftColor], own = css.map((c) => c.borderTopColor); row.remove()
        return { kind: 'bare', where: `${theme} FieldControlGroup ${a}接${b}`, edge, own }
      }))
    }, { cells, theme }))
    for (let i = 1; i < count; i++) {
      const left = all.nth(i - 1), right = all.nth(i)
      if (!(await right.evaluate((el, prev) => el.previousElementSibling === prev, await left.elementHandle()))) continue
      await left.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      for (const state of JOINED_STATES) {
        const target = state.endsWith('左') ? left : right
        const off = (cell) => cell.evaluate((el) => el.matches(':disabled, [aria-disabled="true"], [data-field-mode="disabled"]'))
        const focusing = state.startsWith('聚焦')
        if (focusing && await off(target)) continue // 停用的格聚焦不了
        await page.evaluate(() => document.activeElement?.blur()); await page.mouse.move(0, 0)
        if (state.startsWith('滑過')) await target.hover({ force: true })
        if (focusing) await target.evaluate((el) => (el.matches('input,button,[tabindex]') ? el : el.querySelector('input,button,[tabindex]')).focus())
        await settle(page)
        const m = await left.evaluate((a, b) => {
          const read = (el) => {
            const q = el.getBoundingClientRect(), css = getComputedStyle(el), dead = el.matches(':disabled, [aria-disabled="true"], [data-field-mode="disabled"]')
            return { x: Math.round(q.x), y: Math.round(q.y), right: Math.round(q.right), h: Math.round(q.height), dead, z: dead ? 0 : Number(css.zIndex) || 0, framed: !/^(transparent|rgba\(.*, 0\))$/.test(css.borderTopColor), solid: !/(\/ [\d.]+%?\)|rgba\(.*\)|transparent)$/.test(css.borderTopColor) }
          }
          return [read(a), read(b)]
        }, await right.elementHandle())
        // 深色:顯眼的格先畫(color.spec.md「相連兩格共用的那條線」)—— 只有一格是實色的框就是它,被蓋在下面時線上多一層 8% 的底;滑過的灰框不補色。
        // 滑過的灰框疊在實色框上 = 兩格都顯眼、兩條都畫,只要求不比外框淡
        const over = m[0].z > m[1].z ? 0 : 1, owner = theme === 'dark' && m[0].solid !== m[1].solid ? (m[0].solid ? 0 : 1) : over
        const lit = theme === 'dark' && state === (over ? '滑過右' : '滑過左') && !m[over].dead && !m[over].solid, both = lit && owner !== over
        const png = PNG.sync.read(await page.screenshot({ clip: { x: m[0].x, y: m[0].y, width: m[1].right - m[0].x, height: m[0].h } }))
        const at = (x, y) => { const k = (y * png.width + x) * 4; return [...png.data.subarray(k, k + 3)] }
        const seam = m[1].x - m[0].x, mid = Math.round((m[owner].x + m[owner].right) / 2) - m[0].x, quarter = Math.round(png.height / 4)
        const where = `${theme} ${name} 第 ${i} 條 ${state}`, inside = at(seam + 6, quarter) // 往內 6px:避開鄰居伸過來的焦點框(外擴 4px)
        if (m[0].framed && m[1].framed && !both) {
          const top = (cell) => at(Math.round((cell.x + cell.right) / 2) - m[0].x, 0)
          const tol = owner !== over ? UNDER_TOL : lit ? LIT_TOL : JOINT_TOL
          out.push({ where, outer: at(mid, 0), seam: at(seam, quarter), inside, tol }, ...(m[0].solid || m[1].solid ? [] : [{ kind: 'cap', where, tol: lit ? LIT_CAP_TOL : focusing ? CAP_FOCUS_TOL : CAP_TOL, tops: m.map(top), caps: [at(seam, 0), at(seam, png.height - 1)] }])) // 角只在兩格都是灰框時圓(color.spec.md 同一段),有實色框的不量端點
          // 對話框 / 浮層的底比頁面亮:深色的框是半透明的,顏色跟著底走,共用的那條線在那裡也要跟外框同色
          if (theme === 'dark' && state === '靜止') {
            await left.evaluate((el) => { el.parentElement.style.background = 'var(--surface-raised)' })
            const shot = PNG.sync.read(await page.screenshot({ clip: { x: m[0].x, y: m[0].y, width: m[1].right - m[0].x, height: m[0].h } }))
            const dot = (x, y) => { const k = (y * shot.width + x) * 4; return [...shot.data.subarray(k, k + 3)] }
            out.push({ where: `${where} 對話框底`, outer: dot(mid, 0), seam: dot(seam, quarter), inside: dot(seam + 6, quarter), tol })
            await left.evaluate((el) => { el.parentElement.style.background = '' })
          }
        } else if (theme === 'dark' && (m[0].framed || m[1].framed)) { const one = both ? m[over] : m[0].framed ? m[0] : m[1]; out.push({ kind: 'dark', where, outer: at(Math.round((one.x + one.right) / 2) - m[0].x, 0), seam: at(seam, quarter), inside }) }
        else if (m[0].framed || m[1].framed) out.push({ kind: 'line', where, seam: at(seam, quarter), before: at(seam - 3, quarter), inside })
        // 一格停用、一格沒停用:兩格的上框要同色。頁面與對話框 / 浮層的底不同(深色的框是半透明的,顏色跟著底走),兩種底都量
        if (!segmented && state === '靜止' && m[0].framed && m[1].framed && m[0].dead !== m[1].dead) for (const [ground, bg] of [['頁面底', ''], ['對話框底', 'var(--surface-raised)']]) {
          await left.evaluate((el, bg) => { el.parentElement.style.background = bg }, bg)
          const shot = PNG.sync.read(await page.screenshot({ clip: { x: m[0].x, y: m[0].y, width: m[1].right - m[0].x, height: m[0].h } }))
          const top = m.map((cell) => { const k = (Math.round((cell.x + cell.right) / 2) - m[0].x) * 4; return [...shot.data.subarray(k, k + 3)] })
          out.push({ kind: 'dead', where: `${theme} ${name} 第 ${i} 條 ${ground}`, live: top[m[0].dead ? 1 : 0], dead: top[m[0].dead ? 0 : 1], inside })
          await left.evaluate((el) => { el.parentElement.style.background = '' })
        }
      }
    }
  }
  return out
}

/** 一半用鍵盤聚焦、滑鼠停在另一半(secondary / tertiary 各兩種) */
async function readStack(page, origin, { inject = null } = {}) {
  const out = []
  await open(page, origin, '設計規格--overview')
  if (inject) await page.evaluate(inject)
  await page.keyboard.press('Tab')
  for (const variant of ['secondary', 'tertiary']) for (const [f, h, name] of [[0, 1, '主鈕聚焦 + 滑過箭頭鈕'], [1, 0, '箭頭鈕聚焦 + 滑過主鈕']]) {
    const buttons = page.locator(`#storybook-root [data-variant="${variant}"] > button`)
    await buttons.nth(h).hover(); await buttons.nth(f).focus(); await settle(page)
    const z = (i) => buttons.nth(i).evaluate((el) => Number(getComputedStyle(el).zIndex) || 0)
    const focusZ = await z(f), hoverZ = await z(h)
    const ring = await ringEdgeGaps(page, { selector: `#storybook-root [data-variant="${variant}"] > button:nth-of-type(${f + 1})`, settle: async () => (await settleAfterInteraction(page, { frames: 6 })).ok })
    out.push({ where: `${variant} ${name}`, focusZ, hoverZ, instrument: ring.instrument, gaps: ring.total ?? 0, segs: ring.segs ?? [] })
  }
  return out
}

/** 把一組搬進比它寬的直向容器,量它有沒有被撐開 */
const readHug = (page) => page.evaluate(() => {
  const group = document.querySelector('#storybook-root [data-variant="tertiary"]')
  if (!group) return null
  const box = document.createElement('div')
  box.style.cssText = 'display:flex;flex-direction:column;width:600px'
  group.before(box); box.append(group)
  const w = (el) => el.getBoundingClientRect().width
  return { container: w(box), group: w(group), halves: [...group.querySelectorAll(':scope > button')].reduce((n, b) => n + w(b), 0) }
})

/** 放進 Toolbar(展示「編輯器工具列」:寬的一條全放得下,窄的一條會收) */
async function readToolbar(page, origin) {
  await open(page, origin, '展示--editor-toolbar')
  const bar = page.locator('#storybook-root [data-toolbar]')
  const t = { walk: [], collapsedWhole: false, appliedFromMenu: false }
  t.role = await bar.first().getAttribute('role')
  t.tabStops = await bar.first().evaluate((el) => [...el.querySelectorAll('button')].filter((b) => b.tabIndex >= 0 && b.offsetWidth > 0).length)
  // 走到第一個 SplitButton 的前一顆,再按兩次 →
  await page.evaluate(() => { const el = document.querySelector('[data-toolbar]'); const start = document.createElement('span'); start.tabIndex = -1; el.before(start); start.focus() })
  await page.keyboard.press('Tab')
  const before = await bar.first().evaluate((el) => [...el.querySelectorAll('button')].filter((b) => b.offsetWidth > 0).findIndex((b) => b.closest('[data-split-button]')))
  for (let i = 1; i < before; i++) await page.keyboard.press('ArrowRight')
  for (const _ of [0, 1]) { await page.keyboard.press('ArrowRight'); t.walk.push(await half(page)) }
  await page.keyboard.press('ArrowDown'); await settle(page); t.arrowDown = await half(page)
  await page.keyboard.press('Escape'); await settle(page)
  // 窄的那一條:兩半同進退、至少收了一組;從「⋯」的子選單點目前的樣式
  const narrow = bar.last()
  const split = await narrow.evaluate((el) => [...el.querySelectorAll('[data-split-button]')].map((g) => [...g.querySelectorAll('button')].map((b) => b.offsetWidth > 0)))
  t.collapsedWhole = split.some((halves) => halves.every((shown) => !shown)) && split.every(([a, b]) => a === b)
  if (!t.collapsedWhole) return t
  await narrow.locator('button[aria-haspopup="menu"]:visible').last().focus()
  await page.keyboard.press('Enter'); await settle(page)
  const sub = page.locator(`${OPEN_MENU} [role="menuitem"][aria-haspopup="menu"]`).first()
  if (!(await sub.count())) return t
  await sub.focus(); await page.keyboard.press('ArrowRight'); await settle(page)
  const checked = page.locator('[role="menuitemradio"][aria-checked="true"]').first()
  if (!(await checked.count())) return t
  const style = ((await checked.textContent()) ?? '').trim()
  await checked.focus(); await page.keyboard.press('Enter'); await settle(page)
  t.appliedFromMenu = await page.evaluate((want) => [...document.querySelectorAll('#storybook-root [aria-live="polite"]')].at(-1)?.textContent?.endsWith(want) ?? false, `:${style}`)
  return t
}

const STATIC_STORIES = ['設計規格--overview', '設計規格--size-matrix', '設計規格--state-behavior']

async function check(page, origin, expected, { inject = null } = {}) {
  const failures = [], seen = new Set(), measured = []
  for (const id of STATIC_STORIES) {
    await open(page, origin, id)
    if (inject) await page.evaluate(inject)
    for (const g of await page.evaluate(readGroups, id.split('--')[1])) { failures.push(...judgeGroup(g, expected)); measured.push(g); seen.add(g.size ? `${g.variant}-${g.size}` : g.variant) }
  }
  for (const need of ['primary', 'secondary', 'tertiary', 'text', 'tertiary-xs', 'tertiary-lg', 'text-xs', 'text-lg']) if (!seen.has(need)) failures.push(`${INSTRUMENT_FAIL_MARKER}:範例裡找不到 ${need}`)
  failures.push(...judgeDisabledExample(measured))
  if (inject) return { failures, seen: seen.size }

  // 滑過的那一半往上疊;直排撐滿、箭頭照舊(state-behavior 還開著;停用的那一組有原因 → aria-disabled,不會往上疊,要排除)
  const hover = page.locator(`#storybook-root [data-variant="tertiary"] > button${ENABLED}`).first()
  await hover.hover(); await settle(page)
  if (!(await hover.evaluate((el) => Number(getComputedStyle(el).zIndex) > 0))) failures.push('滑過主鈕時沒有往上疊')
  const vertical = await page.evaluate(() => {
    const groups = [...document.querySelectorAll('#storybook-root [data-variant="primary"]')], group = groups.at(-1)
    if (!group) return null
    const [main, arrow] = group.querySelectorAll(':scope > button')
    return { group: group.getBoundingClientRect().width, parent: group.parentElement.getBoundingClientRect().width, sum: main.getBoundingClientRect().width + arrow.getBoundingClientRect().width + 1 }
  })
  if (!vertical) failures.push(`${INSTRUMENT_FAIL_MARKER}:找不到直排的那一組`)
  else if (!near(vertical.group, vertical.parent) || !near(vertical.sum, vertical.group)) failures.push(`直排 ButtonGroup 裡沒有撐滿(整組 ${vertical.group} / 可用 ${vertical.parent} / 兩半合計 ${vertical.sum})`)

  // 選單基準:短字(最窄 180)與長字(最窄 = 整組寬)各量一次
  for (const index of [0, 1]) {
    await open(page, origin, '設計規格--menu-anchor')
    await page.locator('#storybook-root [data-split-button] > button[aria-haspopup="menu"]').nth(index).click(); await settle(page)
    failures.push(...judgeMenu(await readMenu(page), expected).map((s) => `第 ${index + 1} 組:${s}`))
  }
  failures.push(...judgeHeaderMenu(await readHeaderMenu(page, origin), expected))
  // 掛上時祖先正在縮放(Dialog / Popover 的 zoom-in-95 進場),縮放結束後才開選單:基準仍是整組。取長字那一組(短字會被 180 的下限蓋過去,寬度看不出錯)
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('mount-scaled')) return
    const sheet = new CSSStyleSheet(); sheet.replaceSync('#storybook-root { transform: scale(.95) }'); document.adoptedStyleSheets = [sheet]
  })
  await page.evaluate(() => sessionStorage.setItem('mount-scaled', '1'))
  await open(page, origin, '設計規格--menu-anchor')
  await page.evaluate(() => { sessionStorage.removeItem('mount-scaled'); document.adoptedStyleSheets = [] }); await settle(page)
  await page.locator('#storybook-root [data-split-button] > button[aria-haspopup="menu"]').nth(1).click(); await settle(page)
  failures.push(...judgeMenu(await readMenu(page), expected).map((s) => `在縮放進場的容器裡掛上:${s}`))

  // 焦點框:按過一次 Tab(鍵盤模式)之後逐一聚焦每一半
  await open(page, origin, STATIC_STORIES[0])
  await page.keyboard.press('Tab')
  failures.push(...judgeFocusRing(await page.evaluate(() => [...document.querySelectorAll('#storybook-root [data-split-button]')].flatMap((group) => [...group.querySelectorAll(':scope > button:not(:disabled)')].map((button, i) => {
    button.focus()
    const cs = getComputedStyle(button)
    return { variant: group.dataset.variant, half: i ? '箭頭鈕' : '主鈕', style: button.matches(':focus-visible') ? cs.outlineStyle : 'none', offset: parseFloat(cs.outlineOffset) }
  }))), expected))

  // 真鍵盤
  await open(page, origin, '展示--create-task')
  const k = { tab: [], open: {} }
  const items = () => page.locator('#storybook-root ul[aria-label="任務"] > li').count()
  await page.evaluate(() => { const g = document.querySelector('[data-split-button]'); const start = document.createElement('span'); start.tabIndex = -1; g.before(start); start.focus() })
  for (const _ of [0, 1]) { await page.keyboard.press('Tab'); k.tab.push(await half(page)) }
  await page.keyboard.press('Shift+Tab')
  const before = await items()
  await page.keyboard.press('Enter'); await settle(page)
  k.mainEnterOpens = await menuOpen(page); k.mainEnterRan = (await items()) > before
  await page.keyboard.press('Tab')
  for (const key of ['Enter', 'ArrowDown']) {
    await page.keyboard.press(key); await settle(page); k.open[key] = await half(page)
    await page.keyboard.press('Escape'); await settle(page); k.escape = await half(page)
  }
  failures.push(...judgeKeyboard(k))

  const joined = await readJoinedSeams(page, origin)
  if (joined.length < 40) failures.push(`${INSTRUMENT_FAIL_MARKER}:相鄰兩格的接縫只量到 ${joined.length} 條`)
  failures.push(...judgeSeamColor(joined))
  failures.push(...judgeSeamColor(await readSeamColors(page, origin)), ...judgeStack(await readStack(page, origin)))
  await open(page, origin, STATIC_STORIES[0])
  failures.push(...judgeHug(await readHug(page)), ...judgeToolbar(await readToolbar(page, origin)))
  return { failures, seen: seen.size, joined: joined.length }
}

/** 判定表:每種錯各自必紅(純函式)。 */
function selftestTable(expected) {
  const ok = { where: 't', variant: 'primary', size: 'md', buttons: 2, seam: 1, mainH: 32, arrowH: 32, arrowW: 32, icon: expected.arrow.md, stroke: 1.17, mainStroke: 1.17, edge: [0, 0], innerRadius: [0, 0, 0, 0], outerRadius: [6, 6, 6, 6], mainPopup: null, mainExpanded: null, arrowPopup: 'menu', arrowExpanded: 'false', arrowName: '更多', disabled: [false, false] }
  const text = { ...ok, variant: 'text', seam: 0, arrowW: expected.arrow.md }
  const menu = { left: 10, top: 40 + expected.sideOffset, width: expected.menuMin, groupLeft: 10, groupBottom: 40, groupWidth: 120, arrowZ: 10 }
  const keys = { tab: ['main', 'arrow'], mainEnterOpens: false, mainEnterRan: true, open: { Enter: 'first-item', ArrowDown: 'first-item' }, escape: 'arrow' }
  const shared = { ...ok, variant: 'tertiary', seam: 0, edge: [0, 1] }
  const colors = { where: 't', outer: [85, 85, 85], seam: [85, 85, 85], inside: [29, 29, 29] }
  const stack = { where: 't', focusZ: 20, hoverZ: 10, instrument: [], gaps: 0, segs: [] }
  const bar = { role: 'toolbar', tabStops: 1, walk: ['main', 'arrow'], arrowDown: 'first-item', collapsedWhole: true, appliedFromMenu: true }
  const cases = [
    ['好的共用框', judgeGroup(shared, expected), 0], ['框畫兩次', judgeGroup({ ...shared, edge: [1, 1] }, expected), 1], ['沒有框', judgeGroup({ ...shared, edge: [0, 0] }, expected), 1],
    ['好的接縫顏色', judgeSeamColor([colors]), 0], ['接縫比外框亮(2026-12-22 實量值)', judgeSeamColor([{ ...colors, seam: [137, 137, 137] }]), 1], ['沒截到框', judgeSeamColor([{ ...colors, outer: [29, 29, 29] }]), 1], ['沒有接縫', judgeSeamColor([]), 1],
    ['停用那格的框跟旁邊同色', judgeSeamColor([{ kind: 'dead', where: 't', live: [85, 85, 85], dead: [85, 85, 85], inside: [29, 29, 29] }]), 0], ['停用那格的框比旁邊暗(2026-12-24 實量值)', judgeSeamColor([{ kind: 'dead', where: 't', live: [85, 85, 85], dead: [64, 64, 64], inside: [29, 29, 29] }]), 1], ['停用格旁邊沒截到框', judgeSeamColor([{ kind: 'dead', where: 't', live: [29, 29, 29], dead: [29, 29, 29], inside: [29, 29, 29] }]), 1],
    ['灰底還在', judgeSeamColor([{ kind: 'fill', where: 't', got: [245, 245, 245], alone: [245, 245, 245] }]), 0], ['灰底變白(2026-12-22 實量值)', judgeSeamColor([{ kind: 'fill', where: 't', got: [255, 255, 255], alone: [245, 245, 245] }]), 1],
    ['沒有框的兩格', judgeSeamColor([{ kind: 'bare', where: 't', edge: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'], own: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'] }]), 0], ['沒有框的兩格多一條線(2026-12-27 實際寫錯過)', judgeSeamColor([{ kind: 'bare', where: 't', edge: ['rgba(0, 0, 0, 0)', 'oklch(1 0 0 / 0.1848)'], own: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'] }]), 1],
    ['唯讀旁邊那格自己的框', judgeSeamColor([{ kind: 'bare', where: 't', edge: ['oklch(1 0 0 / 0.25)', 'rgba(0, 0, 0, 0)'], own: ['oklch(1 0 0 / 0.25)', 'rgba(0, 0, 0, 0)'] }]), 0], ['唯讀算進共用線(2026-12-27 實際寫錯過)', judgeSeamColor([{ kind: 'bare', where: 't', edge: ['rgba(0, 0, 0, 0)', 'oklch(1 0 0 / 0.1848)'], own: ['oklch(1 0 0 / 0.25)', 'rgba(0, 0, 0, 0)'] }]), 1],
    ['好的端點', judgeSeamColor([{ kind: 'cap', where: 't', tops: [[85, 85, 85], [85, 85, 85]], caps: [[89, 89, 89], [89, 89, 89]] }]), 0], ['滑過的端點照改前那麼亮(2026-12-27 實量值)', judgeSeamColor([{ kind: 'cap', where: 't', tol: LIT_CAP_TOL, tops: [[131, 131, 131], [85, 85, 85]], caps: [[169, 169, 169], [156, 156, 156]] }]), 1], ['靜止的端點多 1 階', judgeSeamColor([{ kind: 'cap', where: 't', tops: [[85, 85, 85], [85, 85, 85]], caps: [[91, 91, 91], [89, 89, 89]] }]), 1], ['聚焦那格的端點(2026-12-27 實量值)', judgeSeamColor([{ kind: 'cap', tol: CAP_FOCUS_TOL, where: 't', tops: [[86, 86, 86], [86, 86, 86]], caps: [[99, 99, 99], [99, 99, 99]] }]), 0], ['聚焦那格的端點跟改前一樣亮', judgeSeamColor([{ kind: 'cap', tol: CAP_FOCUS_TOL, where: 't', tops: [[86, 86, 86], [86, 86, 86]], caps: [[138, 138, 138], [99, 99, 99]] }]), 1],
    ['共用的線差 2 階', judgeSeamColor([{ ...colors, tol: JOINT_TOL, seam: [87, 87, 87] }]), 0], ['共用的線差 3 階', judgeSeamColor([{ ...colors, tol: JOINT_TOL, seam: [88, 88, 88] }]), 1],
    ['滑過的灰框線(2026-12-27 實量值)', judgeSeamColor([{ ...colors, tol: LIT_TOL, outer: [131, 131, 131], seam: [141, 141, 141] }]), 0], ['滑過的灰框線多 1 階', judgeSeamColor([{ ...colors, tol: LIT_TOL, outer: [131, 131, 131], seam: [142, 142, 142] }]), 1],
    ['選中被聚焦那格蓋住(2026-12-27 實量值)', judgeSeamColor([{ ...colors, tol: UNDER_TOL, outer: [25, 130, 255], seam: [43, 139, 255] }]), 0], ['選中被蓋住、兩條疊亮(0.1.0-beta.167 實量值)', judgeSeamColor([{ ...colors, tol: UNDER_TOL, outer: [25, 130, 255], seam: [96, 168, 255] }]), 1], ['端點有亮點(2026-12-27 實量值)', judgeSeamColor([{ kind: 'cap', where: 't', tops: [[85, 85, 85], [85, 85, 85]], caps: [[114, 114, 114], [114, 114, 114]] }]), 1],
    ['深色只剩底疊兩次、線不見(2026-12-27 實量值)', judgeSeamColor([{ kind: 'dark', where: 't', outer: [85, 85, 85], seam: [47, 47, 47], inside: [29, 29, 29] }]), 1],
    ['唯讀旁邊的線', judgeSeamColor([{ kind: 'line', where: 't', seam: [208, 208, 208], before: [255, 255, 255], inside: [245, 245, 245] }]), 0], ['唯讀旁邊的線不見(2026-12-22 實量值)', judgeSeamColor([{ kind: 'line', where: 't', seam: [255, 255, 255], before: [255, 255, 255], inside: [245, 245, 245] }]), 1],
    ['好的疊放', judgeStack([stack]), 0], ['聚焦跟滑過同層', judgeStack([{ ...stack, focusZ: 10 }]), 1], ['焦點框被蓋', judgeStack([{ ...stack, gaps: 16, segs: ['right'] }]), 1], ['滑過沒往上疊', judgeStack([{ ...stack, hoverZ: 0 }]), 1], ['焦點框量不到', judgeStack([{ ...stack, instrument: ['x'] }]), 1],
    ['好的寬', judgeHug({ container: 600, group: 143, halves: 143 }), 0], ['直向容器撐開', judgeHug({ container: 600, group: 600, halves: 143 }), 1], ['容器不夠寬', judgeHug({ container: 143, group: 143, halves: 143 }), 1],
    ['好的 Toolbar', judgeToolbar(bar), 0], ['Toolbar 裡兩個停點', judgeToolbar({ ...bar, tabStops: 2 }), 1], ['Toolbar 裡跳過箭頭鈕', judgeToolbar({ ...bar, walk: ['main', 'elsewhere'] }), 1], ['Toolbar 裡 ↓ 沒開', judgeToolbar({ ...bar, arrowDown: 'arrow' }), 1], ['Toolbar 只收一半', judgeToolbar({ ...bar, collapsedWhole: false }), 1], ['收起後主動作不見', judgeToolbar({ ...bar, appliedFromMenu: false }), 1],
    ['好的有字', judgeGroup(ok, expected), 0], ['好的只有圖示', judgeGroup(text, expected), 0], ['好的選單', judgeMenu(menu, expected), 0], ['好的鍵盤', judgeKeyboard(keys), 0],
    ['接縫', judgeGroup({ ...ok, seam: 0 }, expected), 1], ['交接處圓角', judgeGroup({ ...ok, innerRadius: [6, 6, 0, 0] }, expected), 1], ['外側直角', judgeGroup({ ...ok, outerRadius: [0, 0, 6, 6] }, expected), 1],
    ['箭頭盒', judgeGroup({ ...ok, icon: 16 }, expected), 1], ['只有圖示的箭頭鈕太寬', judgeGroup({ ...text, arrowW: 32 }, expected), 1], ['有字的箭頭鈕不方', judgeGroup({ ...ok, arrowW: 20 }, expected), 1],
    ['箭頭線粗', judgeGroup({ ...ok, stroke: 2 }, expected), 1], ['主鈕帶選單屬性', judgeGroup({ ...ok, mainPopup: 'menu' }, expected), 1], ['箭頭沒名字', judgeGroup({ ...ok, arrowName: '' }, expected), 1], ['只停一半', judgeGroup({ ...ok, disabled: [false, true] }, expected), 1],
    ['停用範例兩半都停', judgeDisabledExample([ok, { ...ok, disabled: [true, true] }]), 0], ['停用範例兩半都沒停', judgeDisabledExample([ok, ok]), 1], ['只有停一半的不算停用範例', judgeDisabledExample([{ ...ok, disabled: [true, false] }, { ...ok, disabled: [false, true] }]), 1],
    ['選單對齊箭頭鈕', judgeMenu({ ...menu, left: 90 }, expected), 1], ['好的靠右選單', judgeMenu({ ...menu, left: 10 + 120 - expected.menuMin }, expected, 'end'), 0], ['靠右的選單對齊起始邊', judgeMenu(menu, expected, 'end'), 1],
    ['留在卡片裡', judgeInsideCard({ ...menu, left: 459, groupLeft: 500, groupWidth: 139, width: 180 }, { left: 17, right: 655 }), 0], ['跑出卡片(2026-12-26 實量值)', judgeInsideCard({ ...menu, left: 500, groupLeft: 500, groupWidth: 139, width: 180 }, { left: 17, right: 655 }), 1],
    ['整組不在右側', judgeInsideCard({ ...menu, left: 17, groupLeft: 17, groupWidth: 139, width: 180 }, { left: 17, right: 655 }), 1], ['找不到卡片', judgeInsideCard(menu, null), 1],
    ['選單太窄', judgeMenu({ ...menu, groupWidth: 260 }, expected), 1], ['選單間距', judgeMenu({ ...menu, top: 40 }, expected), 1], ['沒往上疊', judgeMenu({ ...menu, arrowZ: 0 }, expected), 1], ['選單沒開', judgeMenu(null, expected), 1],
    ['好的焦點框', judgeFocusRing([{ variant: 'primary', half: '主鈕', style: 'solid', offset: expected.ring.emphasis }, { variant: 'text', half: '箭頭鈕', style: 'solid', offset: expected.ring.inset }], expected), 0],
    ['焦點框往外', judgeFocusRing([{ variant: 'secondary', half: '主鈕', style: 'solid', offset: 2 }], expected), 1], ['主色底用藍線', judgeFocusRing([{ variant: 'primary', half: '主鈕', style: 'solid', offset: expected.ring.inset }], expected), 1], ['沒有焦點框', judgeFocusRing([{ variant: 'text', half: '主鈕', style: 'none', offset: expected.ring.inset }], expected), 1],
    ['一個停點', judgeKeyboard({ ...keys, tab: ['main', 'elsewhere'] }), 1], ['主鈕開選單', judgeKeyboard({ ...keys, mainEnterOpens: true }), 1], ['主動作沒跑', judgeKeyboard({ ...keys, mainEnterRan: false }), 1], ['↓ 沒開', judgeKeyboard({ ...keys, open: { ...keys.open, ArrowDown: 'arrow' } }), 1], ['Esc 沒還焦點', judgeKeyboard({ ...keys, escape: 'elsewhere' }), 1],
  ]
  return cases.filter(([, got, want]) => (want === 0) !== (got.length === 0)).map(([name, got, want]) => `判定表「${name}」應${want ? '紅' : '綠'},實得 ${JSON.stringify(got)}`)
}

const INJECT = {
  '交接處': () => { for (const g of document.querySelectorAll('[data-split-button]')) g.style.gap = '4px' },
  '外側沒有': () => { for (const b of document.querySelectorAll('[data-split-button] > button')) b.style.borderRadius = '0' },
  '只停了一半': () => { for (const g of document.querySelectorAll('[data-split-button]')) { const b = g.querySelector('button'); b.removeAttribute('aria-disabled'); b.disabled = false; g.querySelectorAll('button')[1].disabled = true } },
  '兩半都停用的': () => { for (const b of document.querySelectorAll('[data-split-button] > button')) { b.removeAttribute('aria-disabled'); b.disabled = false } },
  '主鈕帶了選單屬性': () => { for (const g of document.querySelectorAll('[data-split-button]')) g.querySelector('button').setAttribute('aria-haspopup', 'menu') },
}

// 像素與疊放的注入:[說明, 注入, 量, 判, 應出現的字]
const PIXEL_INJECT = [
  ['框畫兩次', () => { for (const g of document.querySelectorAll('[data-variant="tertiary"]')) { const [m, a] = g.querySelectorAll('button'); m.style.borderRightWidth = '1px'; a.style.marginLeft = '-1px' } }, readSeamColors, judgeSeamColor, '不同色'],
  ['停用的那格蓋在旁邊那格上面', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-field-control-group]>button:disabled{z-index:5!important;border-color:var(--error)!important}' })) }, readJoinedSeams, (l) => judgeSeamColor(l.filter((c) => c.where.includes('FieldControlGroup'))), '不同色'],
  ['停用那格換回固定的灰', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-theme="dark"]{--border-on-disabled:var(--color-neutral-5-opaque)!important}' })) }, readJoinedSeams, (l) => judgeSeamColor(l.filter((c) => c.kind === 'dead')), '不同色'],
  ['停用的灰底變白', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-field-control-group]>[data-field-mode=disabled]{background:var(--surface)!important}' })) }, readJoinedSeams, judgeSeamColor, '單獨一格是'],
  ['唯讀的灰底變白', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-field-control-group]>[data-field-mode=readonly]{background:var(--surface)!important}' })) }, readJoinedSeams, judgeSeamColor, '單獨一格是'],
  ['深色共用的線不見', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-field-control-group]>*,[role="radiogroup"]>button,[role="group"]>button[data-state]{border-left-color:transparent!important;border-right-color:transparent!important}' })) }, readJoinedSeams, (l) => judgeSeamColor(l.filter((c) => c.where.startsWith('dark') && c.where.endsWith('靜止'))), '不同色'],
  ['深色兩格各畫一條整的', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-theme="dark"]{--border-seam:var(--border)!important;--border-seam-off:var(--border)!important}' })) }, readJoinedSeams, (l) => judgeSeamColor(l.filter((c) => c.where.endsWith('靜止'))), '不同色'],
  ['深色沒有框的兩格中間多一條線', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-theme="dark"] .seam-row>*+*{border-left-color:var(--border-seam)!important}' })) }, readJoinedSeams, (l) => judgeSeamColor(l.filter((c) => c.kind === 'bare')), '參加了共用線'],
  ['條件把唯讀、按下的切換鈕算進共用線', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-theme="dark"] .seam-row>:is(*,#x)+:is([data-field-mode=readonly],[aria-pressed=true]),[data-theme="dark"] .seam-row>:is([data-field-mode=readonly],[aria-pressed=true])+*{border-left-color:var(--border-seam)!important}[data-theme="dark"] .seam-row>:has(+:is([data-field-mode=readonly],[aria-pressed=true])),[data-theme="dark"] .seam-row>:is([data-field-mode=readonly],[aria-pressed=true]):not(:last-child){border-right-color:var(--border-seam-off)!important}' })) }, readJoinedSeams, (l) => judgeSeamColor(l.filter((c) => c.kind === 'bare' && c.where.includes('欄位'))), '參加了共用線'],
  ['深色旁邊那格沒讓線', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-theme="dark"]{--border-seam-off:var(--border)!important}' })) }, readJoinedSeams, (l) => judgeSeamColor(l.filter((c) => /滑過.$/.test(c.where))), '不同色'],
  ['深色實色框被蓋住、上面那格沒讓線', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-theme="dark"]{--border-seam-off:var(--border)!important}' })) }, readJoinedSeams, (l) => judgeSeamColor(l.filter((c) => c.tol === UNDER_TOL)), '不同色'],
  ['深色角落沒圓掉', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-theme="dark"]{--border-seam-corner:0px!important}' })) }, readJoinedSeams, judgeSeamColor, '線的端點有亮點'],
  ['沒有框的鄰居旁邊也讓線', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-field-control-group]>:not(:last-child){border-right-color:transparent!important}' })) }, readJoinedSeams, judgeSeamColor, '分隔線看不見'],
  ['聚焦不往上疊', () => { for (const b of document.querySelectorAll('[data-split-button] > button')) b.style.zIndex = '10' }, readStack, judgeStack, '沒有疊在滑過之上'],
]

async function main() {
  const expected = loadExpected()
  const selftest = process.argv.includes('--selftest')
  const problems = selftest ? selftestTable(expected) : []
  if (!staticArg) requireFreshStorybookBuild(STATIC, [`${DS}/components/SplitButton/split-button.tsx`, `${DS}/components/SplitButton/split-button.stories.tsx`, `${DS}/components/SplitButton/split-button.anatomy.stories.tsx`, `${DS}/components/Button/button.tsx`, `${DS}/components/DropdownMenu/dropdown-menu.tsx`, `${DS}/components/SegmentedControl/segmented-control.tsx`, `${DS}/components/FieldControlGroup/field-control-group.tsx`])
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    if (selftest) {
      for (const [want, inject] of Object.entries(INJECT)) {
        const { failures } = await check(page, server.origin, expected, { inject })
        if (!failures.some((s) => s.includes(want))) problems.push(`注入「${want}」沒有被抓到`)
      }
      for (const [name, inject, read, judge, want] of PIXEL_INJECT) {
        if (!judge(await read(page, server.origin, { inject })).some((s) => s.includes(want))) problems.push(`注入「${name}」沒有被抓到`)
      }
      // 標題列右側的選單改回對齊起始邊(往右移「選單比整組寬的那一段」):對齊與跑出卡片兩句都要紅
      const shifted = judgeHeaderMenu(await readHeaderMenu(page, server.origin, { inject: () => {
        const menu = document.querySelector('[role="menu"][data-state="open"]'), group = document.querySelector('#storybook-root [data-split-button]')
        menu.style.translate = `${menu.getBoundingClientRect().width - group.getBoundingClientRect().width}px`
      } }), expected)
      for (const want of ['結束邊', '跑出卡片']) if (!shifted.some((s) => s.includes(want))) problems.push(`注入「靠右的選單改回往右開」沒有報「${want}」`)
      await open(page, server.origin, STATIC_STORIES[0])
      await page.addStyleTag({ content: '#storybook-root [data-variant="tertiary"] { width: 100% }' })
      if (!judgeHug(await readHug(page)).length) problems.push('注入「撐開」沒有被抓到')
      // 收起中還掛著的選單:三個讀法都不得當成開著;同一份改成開著 → 都認得出(證明不是一律讀不到)
      await open(page, server.origin, STATIC_STORIES[0])
      const readStale = async (state) => {
        await page.evaluate((state) => {
          const menu = document.querySelector('#stale-menu') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'stale-menu', innerHTML: '<div role="menuitem" tabindex="-1">建立多筆</div>' }))
          menu.setAttribute('role', 'menu'); menu.dataset.state = state
          document.querySelector('[data-split-button] > button:last-of-type').setAttribute('aria-expanded', 'true')
          menu.firstElementChild.focus()
        }, state)
        return [await menuOpen(page), (await readMenu(page)) !== null, (await half(page)) === 'first-item']
      }
      const closing = await readStale('closed'), opened = await readStale('open')
      if (closing.some(Boolean) || !opened.every(Boolean)) problems.push(`收起中的選單應讀成沒開、開著的應讀成開著;實得 收起中 ${JSON.stringify(closing)} / 開著 ${JSON.stringify(opened)}`)
      if (problems.length) { console.error(`❌ split-button selftest FAIL:\n  ${problems.join('\n  ')}`); return 1 }
      console.log(`✅ split-button selftest PASS(判定表 + 真頁面注入 ${Object.keys(INJECT).length + PIXEL_INJECT.length + 2} 種)`)
      return 0
    }
    const { failures, seen, joined } = await check(page, server.origin, expected)
    if (failures.length) { console.error(`❌ split-button FAIL(split-button.spec.md):\n  ${failures.join('\n  ')}`); return 1 }
    console.log(`✅ split-button PASS(${seen} 種型 × 尺寸的接縫 / 箭頭 / 停用、選單基準 2 組 + 縮放進場 1 組 + 標題列右側 1 組、鍵盤一輪、接縫顏色兩個主題、SegmentedControl 與 FieldControlGroup 的接縫與底色 ${joined} 處、聚焦 + 滑過、直向容器、Toolbar)`)
    return 0
  } finally { await browser.close(); await server.stop() }
}

if (isDirectRun(import.meta.url)) {
  try { process.exitCode = await main() } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); process.exitCode = 1
  }
}
