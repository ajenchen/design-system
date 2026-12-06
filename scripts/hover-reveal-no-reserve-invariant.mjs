#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// 滑過才出現的後綴:沒出現不佔位(BL-221,2026-12-03);出現時 —— 列尾 / 表頭截斷讓位,格內浮在字上、被蓋住的字淡出(BL-251,2026-12-06)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」
// 與「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」。
// 實作 = `styles/base.css` 的 `hover-reveal-collapsed` / `hover-reveal-expanded`(列尾 / 表頭)、`hover-reveal-overlay`(格,`hoverGroup="cell"`)
// + `item-anatomy.tsx` `ItemSuffix hoverReveal`(側欄另有列鈕右內距只在出現時讓出,`sidebar.tsx` revealReserve)。
// 修前(fa22e76d 以前):只切透明度,收起時後綴的寬(+ 距離)照樣佔著 —— 字在一個看不見的鈕前面就被截斷。
// BL-251 修前(479a36c2 以前):格內鉛筆出現時也截斷讓位 → 換行的標題格字變窄、重新換行、整列長高(合回點 6 實量 61 → 82)。
//
// 量(真建置、真滑鼠、真按鍵),每個表面一列:
//   C 收起(指標在遠處、沒有焦點):後綴寬 0、透明;內容格的右緣 = 出現時後綴的右緣(= 內容用滿整列 / 整格,沒有空位)
//   列尾 / 表頭(layout: push)
//     H 滑過那一列:後綴看得見(寬 > 0、opacity 1);內容右緣不超過後綴左緣,而且內容讓出的寬 ≥ 後綴寬(截斷讓位)
//     K 鍵盤:從該表面自己的鍵盤路線走進後綴裡的鈕 → 焦點在後綴裡、是鍵盤焦點、後綴出現、內容讓位
//   格內(layout: overlay)
//     H 滑過那一格:鈕看得見(opacity 1)、最多兩顆;內容的右緣 / 高度、整列高度與 C 相同(不擠字、不重新換行);
//       鈕貼著內容右緣、蓋在內容上、對第一行;把鈕藏起來截圖:鈕底下第一行那一條沒有字(淡出到透明),
//       同一塊拿掉遮罩再截一次必須有字(儀器看得到被蓋的字;mustCover 的表面一定要有),第二行以後拿不拿掉遮罩一樣(只淡出第一行)
//     K 鍵盤:Tab 到格裡的鈕 → 是鍵盤焦點、鈕出現、內容右緣 / 高度不變
//   mustCover 的表面量之前先把情境做出來(幾何不靠字型,2026-12-06 PR #187 CI 紅的根因):CI 的 Linux runner 沒有中文字型,
//     中文每字約 8px(本機 14px),範例標題在 CI 伸不到鈕底下 → 拿掉遮罩也 0% 是字(run 47604498908:單行標題格、自訂格兩顆)。
//     同族已有 steps-connector / overflow-reveal-selected / header-tabs-slot / searchable-menu 四支。做法:第一行字的右緣離內容右緣
//     超過 COVER_SLACK(換行的表面另要至少兩行,否則「第二行不淡出」那條量不到)就在第一行斷開的那個字插入這段字裡的中文
//    (最多 COVER_MAX_PAD 次;不在字尾接長 —— 第一行若因放不下一個英文字而提早斷,字尾接再多也一樣,CI 實測過),
//     仍不夠 = 儀器失效;插了幾次記在輸出的 cover 欄。每次量測先跑儀器自檢(造一個第一行提早斷的格子,必須真的卡住、而且補得滿)。
//     `--simulate-ci-glyphs`:本機把這幾格的字距壓成每字約 8px(重現 CI),量法照舊,必須照樣綠、cover.padded > 0。
//     2026-12-06(BL-276)起 CI 的瀏覽器 job 裝固定版本中文字型(scripts/ci-install-cjk-font.mjs,理由與版本在它檔頭),CI 字寬與本機同為一個字級;插字與 --simulate-ci-glyphs 照留
//     (旗標名照舊:重現的是「沒有中文字型的機器」;證的是換一台字型不同的機器也成立)。
// 判定是純函式 judge;`--selftest` 跑判定表(只切透明度 / 只藏不讓 / 壓字 / 鍵盤走不到 / 格內擠字 / 重新換行 / 沒遮罩 / 不在第一行 /
// 超過兩顆 / 少一個表面,各必紅)+ 淡出寬與列 gap 的兩處寫法一致(base.css ↔ horizontal-overflow.tsx FADE_WIDTH / item-anatomy.tsx ROW_GAP)。
// 對照組(同一份建置,在頁面上注入 CSS):
//   `--control`:收起態改回「只切透明度」(寬照樣佔著)→ 每個表面的 C 都必紅。
//   `--control-squeeze`:格內出現時改回「截斷讓位」(寬回到內容寬)→ 每個格內表面的 H 都必紅(內容變窄;換行格另有列長高)。
//   `--control-mask`:格內拿掉遮罩 → 每個 mustCover 的格內表面 H 都必紅(鈕底下看得到字)。
//
// Run: `node scripts/hover-reveal-no-reserve-invariant.mjs [--selftest | --control | --control-squeeze | --control-mask | --simulate-ci-glyphs]`(要 storybook-static)
//
// @gate-contract
//   保證: 側欄列尾 ⋯ / +(含 SidebarMenuAction showOnHover)、樹狀列尾動作、選單項列尾(AI 對話列改名 / 刪除)、DataTable 表頭 ⌄
//         沒出現時不佔位(內容用滿整列),出現時內容截斷讓位;格內滑過才出現的鈕(網址格、標題格、換行標題格的鉛筆,自訂格兩顆)
//         沒出現時不佔位,出現時浮在字上 —— 不擠字、不重新換行、列高不變、鈕底下的字淡出、最多兩顆;鍵盤走得到而且走到就出現。
//   紅: --selftest 判定表各形狀必紅、兩處寫法不一致必紅;--control / --control-squeeze / --control-mask 在真建置上注入 CSS,
//       對應的每個表面必紅(證明量得到佔位、擠字、沒遮罩);meta-test scripts/test-hover-reveal-no-reserve-invariant.mjs 跑 --selftest 與現況兩面。
//   綠: 修後建置必綠;先等 story 裡的後綴本身(openStory waitFor),量 computed 寬 / opacity 與 getBoundingClientRect、截圖比像素
//       (hover 回饋不做過渡,兩幀後即穩態),重跑結果相同;找不到後綴 / 內容格 = 儀器失效(exit 1),不是產品裁決。
//       mustCover 的表面字伸不到鈕底下時先在頁面上補字(不靠這台機器的字型),補不到 = 儀器失效;補字的做法每次先自檢。

import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const TOL = 1

/** 格內最多幾顆(item-anatomy.spec.md「格內滑過才出現的鈕」;一手對照 governance/planning/2026-12-06-bl251-cell-hover-actions-overlay.md) */
const MAX_OVERLAY_ACTIONS = 2
/** mustCover:第一行字的右緣最多離內容右緣多遠(約一個字寬;鈕最窄 24px,底下至少還有 8px 的字) */
const COVER_SLACK = 16
const COVER_MAX_PAD = 8
/** 鈕底下「沒有字」的上限 / 「有字」的下限(像素比例;字是 14px 的中文 / 英文,一顆鈕 24×24 底下有字時實量 ≥ 8%) */
const INK_GONE = 0.005
const INK_SEEN = 0.02

/** @returns {string[]} 不符的那幾條 */
export function judge(rows, expectedNames) {
  const bad = []
  const names = (rows ?? []).map((r) => r.name)
  for (const n of expectedNames) if (!names.includes(n)) bad.push(`少量了「${n}」這個表面`)
  for (const r of rows ?? []) {
    const { C, H, K } = r
    if (!(C.sW <= 0.5)) bad.push(`${r.name} C 收起:後綴寬 ${C.sW.toFixed(1)} ≠ 0(沒出現卻佔位)`)
    if (C.op !== '0') bad.push(`${r.name} C 收起:後綴 opacity ${C.op} ≠ 0`)
    if (r.layout === 'overlay') { judgeOverlay(r, bad); continue }
    if (!(C.cR >= H.sR - TOL)) bad.push(`${r.name} C 收起:內容右緣 ${C.cR.toFixed(1)} 沒到整列(出現時後綴右緣 ${H.sR.toFixed(1)}),空出 ${(H.sR - C.cR).toFixed(1)}px`)
    if (!(H.sW > 0) || H.op !== '1') bad.push(`${r.name} H 滑過:後綴寬 ${H.sW.toFixed(1)} / opacity ${H.op}(應看得見)`)
    else {
      if (!(H.cR <= H.sL + 0.5)) bad.push(`${r.name} H 滑過:內容右緣 ${H.cR.toFixed(1)} 壓到後綴左緣 ${H.sL.toFixed(1)}(沒讓位)`)
      if (!(C.cR - H.cR >= H.sW - 0.5)) bad.push(`${r.name} H 滑過:內容只讓出 ${(C.cR - H.cR).toFixed(1)}px < 後綴寬 ${H.sW.toFixed(1)}`)
    }
    if (!K.inSuffix) bad.push(`${r.name} K 鍵盤:走完路線焦點不在後綴裡(在 ${K.who})`)
    else {
      if (!K.keyboard) bad.push(`${r.name} K 鍵盤:焦點在後綴裡但不是鍵盤焦點(${K.who})`)
      if (!(K.sW > 0) || K.op !== '1') bad.push(`${r.name} K 鍵盤:焦點在後綴裡、後綴寬 ${K.sW.toFixed(1)} / opacity ${K.op}(應出現)`)
      else if (!(K.cR <= K.sL + 0.5)) bad.push(`${r.name} K 鍵盤:內容右緣 ${K.cR.toFixed(1)} 壓到後綴左緣 ${K.sL.toFixed(1)}`)
    }
  }
  return bad
}

/** 格內(浮在字上):C 收起時內容用滿整格(到鈕的右緣);H / K 出現時內容與整列都不動、鈕蓋在第一行字尾、鈕底下的字淡出 */
function judgeOverlay(r, bad) {
  const { C, H, K, ink } = r
  const same = (a, b) => Math.abs(a - b) <= TOL
  if (!(C.cR >= H.bR - TOL)) bad.push(`${r.name} C 收起:內容右緣 ${C.cR.toFixed(1)} 沒到整格(鈕的右緣 ${H.bR.toFixed(1)}),空出 ${(H.bR - C.cR).toFixed(1)}px`)
  if (H.op !== '1' || !(H.n > 0)) bad.push(`${r.name} H 滑過:鈕沒出現(opacity ${H.op}、${H.n} 顆)`)
  else {
    if (H.n > MAX_OVERLAY_ACTIONS) bad.push(`${r.name} H 滑過:${H.n} 顆 > 最多 ${MAX_OVERLAY_ACTIONS} 顆(第三顆起收進「⋯」選單)`)
    if (!same(H.cR, C.cR) || !same(H.cW, C.cW)) bad.push(`${r.name} H 滑過:內容寬 ${C.cW.toFixed(1)} → ${H.cW.toFixed(1)}、右緣 ${C.cR.toFixed(1)} → ${H.cR.toFixed(1)}(擠字;格內的鈕要浮在字上)`)
    if (!same(H.cH, C.cH)) bad.push(`${r.name} H 滑過:內容高 ${C.cH.toFixed(1)} → ${H.cH.toFixed(1)}(字重新換行)`)
    if (!same(H.rowH, C.rowH)) bad.push(`${r.name} H 滑過:列高 ${C.rowH.toFixed(1)} → ${H.rowH.toFixed(1)}(整列長高)`)
    if (!same(H.bR, H.cR) || !(H.bL >= H.cL - TOL)) bad.push(`${r.name} H 滑過:鈕 ${H.bL.toFixed(1)}–${H.bR.toFixed(1)} 沒有貼著內容右緣 ${H.cR.toFixed(1)} 蓋在內容上(內容 ${H.cL.toFixed(1)} 起)`)
    const mid = (H.bT + H.bB) / 2, line = H.cT + H.lh / 2
    if (!(Math.abs(mid - line) <= 2)) bad.push(`${r.name} H 滑過:鈕的中線 ${mid.toFixed(1)} 不在第一行中線 ${line.toFixed(1)}`)
    if (!ink) bad.push(`${r.name} H 滑過:沒有鈕底下的截圖(儀器)`)
    else {
      if (r.mustCover && !(ink.underNoMask >= INK_SEEN)) bad.push(`${r.name} H 滑過:拿掉遮罩後鈕底下也只有 ${(ink.underNoMask * 100).toFixed(1)}% 是字 —— 這個表面必須量得到被蓋的字(儀器)`)
      if (ink.underNoMask >= INK_SEEN && !(ink.under <= INK_GONE)) bad.push(`${r.name} H 滑過:鈕底下還有 ${(ink.under * 100).toFixed(1)}% 是字(沒淡出;拿掉遮罩 ${(ink.underNoMask * 100).toFixed(1)}%)`)
      if (ink.below != null && !(ink.below <= INK_GONE)) bad.push(`${r.name} H 滑過:第二行鈕的下方拿不拿掉遮罩差 ${(ink.below * 100).toFixed(1)}%(只該淡出第一行)`)
    }
  }
  if (!K.inSuffix) bad.push(`${r.name} K 鍵盤:走完路線焦點不在格裡的鈕上(在 ${K.who})`)
  else {
    if (!K.keyboard) bad.push(`${r.name} K 鍵盤:焦點在鈕上但不是鍵盤焦點(${K.who})`)
    if (K.op !== '1') bad.push(`${r.name} K 鍵盤:焦點在鈕上、鈕 opacity ${K.op}(應出現)`)
    else if (!same(K.cR, C.cR) || !same(K.cH, C.cH)) bad.push(`${r.name} K 鍵盤:內容右緣 ${C.cR.toFixed(1)} → ${K.cR.toFixed(1)}、高 ${C.cH.toFixed(1)} → ${K.cH.toFixed(1)}(鍵盤出現時也擠字 / 重新換行)`)
  }
}

/**
 * 兩處寫法一致:base.css `hover-reveal-overlay` 的淡出寬 = horizontal-overflow.tsx `FADE_WIDTH`(Tabs 溢出同一個淡出),
 * 出現時往回挪的量與兩顆鈕之間的距離 = item-anatomy.tsx `ROW_GAP`(收起時 ItemSuffix 抵掉的列 gap、ItemSuffix 的 gap-2);
 * 樣式檔寫成 Tailwind gap-N 的同一個式子 `var(--spacing) * N`(--spacing 沿用 Tailwind 預設 0.25rem,DS 沒有覆寫)。純函式,回傳不符的那幾條。
 */
export function parity({ css, overflowTs, anatomyTs }) {
  const bad = []
  const fade = css.match(/--hover-reveal-overlay-fade:\s*(\d+)px/)?.[1]
  const shift = css.match(/margin-inline-start:\s*calc\(var\(--spacing\)\s*\*\s*-(\d+)\)/)?.[1]
  const between = css.match(/--hover-reveal-overlay-actions:\s*calc\(2 \* var\(--field-height-xs\)\s*\+\s*var\(--spacing\)\s*\*\s*(\d+)\)/)?.[1]
  const fadeTs = overflowTs.match(/export const FADE_WIDTH = (\d+)/)?.[1]
  const rowGapRem = anatomyTs.match(/const ROW_GAP = "([\d.]+)rem"/)?.[1]
  const gapTs = rowGapRem != null ? String(Number(rowGapRem) / 0.25) : null // ROW_GAP 換成 gap-N 的 N
  if (!fade || !fadeTs) bad.push(`讀不到淡出寬(base.css ${fade ?? '無'} / FADE_WIDTH ${fadeTs ?? '無'})`)
  else if (fade !== fadeTs) bad.push(`淡出寬 base.css ${fade}px ≠ horizontal-overflow.tsx FADE_WIDTH ${fadeTs}`)
  if (!shift || !between || !gapTs) bad.push(`讀不到列 gap(base.css 往回挪 ${shift ?? '無'} / 兩顆之間 ${between ?? '無'} / ROW_GAP gap-${gapTs ?? '無'})`)
  else {
    if (shift !== gapTs) bad.push(`往回挪 base.css gap-${shift} ≠ item-anatomy.tsx ROW_GAP gap-${gapTs}`)
    if (between !== gapTs) bad.push(`兩顆之間 base.css gap-${between} ≠ item-anatomy.tsx ROW_GAP gap-${gapTs}`)
  }
  return bad
}
const SRC = 'packages/design-system/src'
const readParitySources = () => ({
  css: readFileSync(join(process.cwd(), SRC, 'styles/base.css'), 'utf8'),
  overflowTs: readFileSync(join(process.cwd(), SRC, 'patterns/horizontal-overflow/horizontal-overflow.tsx'), 'utf8'),
  anatomyTs: readFileSync(join(process.cwd(), SRC, 'patterns/element-anatomy/item-anatomy.tsx'), 'utf8'),
})

// ── 表面(story、後綴、鍵盤路線)────────────────────────────────────────────
// keyStart:鍵盤路線的起點。'row' = 列本身(側欄是列鈕);其他字串 = 在列裡找的選擇器;`doc:` 開頭 = 整頁找。
const SURFACES = [
  { name: '側欄列尾 ⋯ / +', id: 'design-system-components-sidebar-展示--mixed-content', suffix: '[data-sidebar="menu-inline-actions"][data-hover-reveal]', keyStart: 'row', keys: ['ArrowRight'] },
  // SidebarMenuAction showOnHover(絕對定位的單顆動作鈕;2026-12-04 規格核對必修 2 補進來 —— 之前只切透明度、列一直預留)
  { name: '側欄 SidebarMenuAction(showOnHover)', id: 'design-system-components-sidebar-展示--action-hover-state', suffix: '[data-sidebar="menu-action"][data-hover-reveal]', keyStart: 'row', keys: ['ArrowRight'] },
  { name: '樹狀列尾動作', id: 'design-system-components-treeview-展示--row-actions', suffix: '[data-tree-row]:not([aria-expanded]) > [data-hover-reveal]', keyStart: 'row', keys: ['ArrowRight'] },
  { name: '選單項列尾(AI 對話列)', id: 'design-system-components-agentpanel-展示--history-open', suffix: '[cmdk-item] [data-hover-reveal]', keyStart: 'doc:[cmdk-input]', keys: ['ArrowRight'] },
  // 格內(BL-251):浮在字上。mustCover = 這一格的字一定伸到鈕底下(量得到淡出);網址格的主機名短,伸不到就只量不擠字 / 不換行
  { name: '格內鉛筆(網址格)', layout: 'overlay', id: 'design-system-components-datatable-展示--inline-edit', suffix: '[data-cell-id] [data-hover-reveal]', keyStart: 'a', keys: ['Tab'] },
  { name: '格內鉛筆(標題格,單行截斷)', layout: 'overlay', mustCover: true, id: 'design-system-components-datatable-展示--title-start-content-probe', suffix: '[data-cell-id="SHOP-311:title"] [data-hover-reveal]', keyStart: '[data-link-stretch]', keys: ['Tab'] },
  { name: '格內鉛筆(標題格,換行)', layout: 'overlay', mustCover: true, wrapped: true, id: 'design-system-components-datatable-展示--title-start-content-probe', suffix: '[data-cell-id="SHOP-311:titleWrap"] [data-hover-reveal]', keyStart: '[data-link-stretch]', keys: ['Tab'] },
  // 自訂格:格裡只有這兩顆鈕可聚焦,鍵盤從下一列同一格的第一顆往回 Shift+Tab 進來(落在這一格的第二顆)
  { name: '格內兩顆鈕(自訂格,換行)', layout: 'overlay', mustCover: true, wrapped: true, id: 'design-system-components-datatable-展示--cell-hover-actions', suffix: '[data-cell-id="DOC-1:title"] [data-hover-reveal]', keyStart: 'doc:[data-cell-id="DOC-2:title"] button', keys: ['Shift+Tab'] },
  { name: '表頭 ⌄ 欄位選單', id: 'design-system-components-datatable-展示--inline-edit', suffix: '[role="columnheader"] [data-col-menu]', keyStart: '[role="button"]', keys: ['Tab'] },
]
const NAMES = SURFACES.map((s) => s.name)

// ── 判定表 ──────────────────────────────────────────────────────────────────
const ROW = (name, o = {}) => ({
  name,
  C: { sW: 0, op: '0', sL: 300, sR: 300, cR: 300, ...o.C },
  H: { sW: 40, op: '1', sL: 252, sR: 292, cR: 244, ...o.H },
  K: { inSuffix: true, keyboard: true, who: 'button', sW: 40, op: '1', sL: 252, sR: 292, cR: 244, ...o.K },
})
// 格內一列的正確形狀:內容 100–300(寬 200)、鈕 276–300 蓋在第一行(內容上緣 30、行高 20 → 中線 40)
const OROW = (name, o = {}, flags = {}) => ({
  name, layout: 'overlay', ...flags,
  C: { sW: 0, op: '0', cL: 100, cR: 300, cW: 200, cT: 30, cH: 40, rowH: 61, lh: 20, ...o.C },
  H: { op: '1', n: 1, cL: 100, cR: 300, cW: 200, cT: 30, cH: 40, rowH: 61, lh: 20, bL: 276, bR: 300, bT: 28, bB: 52, ...o.H },
  K: { inSuffix: true, keyboard: true, who: 'button', op: '1', cR: 300, cW: 200, cH: 40, ...o.K },
  ink: { under: 0, underNoMask: 0.12, below: 0, ...o.ink },
})
const isOverlay = (n) => SURFACES.find((s) => s.name === n)?.layout === 'overlay'
const flagsOf = (n) => { const s = SURFACES.find((x) => x.name === n); return { mustCover: s?.mustCover === true } }
const GOOD = NAMES.map((n) => (isOverlay(n) ? OROW(n, {}, flagsOf(n)) : ROW(n)))
const swap = (i, o) => GOOD.map((r, j) => (j === i ? ROW(r.name, o) : r))
const PUSH_IDX = GOOD.map((r, i) => (r.layout === 'overlay' ? -1 : i)).filter((i) => i >= 0)
const OVERLAY_IDX = GOOD.map((r, i) => (r.layout === 'overlay' ? i : -1)).filter((i) => i >= 0)
const swapO = (k, o) => GOOD.map((r, j) => (j === OVERLAY_IDX[k] ? OROW(r.name, o, flagsOf(r.name)) : r))
const TABLE = [
  ['正確形狀', GOOD, true],
  ['修前形狀:只切透明度(收起時寬照樣佔著、內容沒到整列)', swap(0, { C: { sW: 40, cR: 244 } }), false],
  ['只藏不讓:寬 0 但內容沒拿回(右內距仍預留)', swap(1, { C: { cR: 244 } }), false],
  ['收起時仍看得見', swap(2, { C: { op: '1' } }), false],
  ['出現時壓到字', swap(3, { H: { cR: 270 } }), false],
  ['出現時內容沒讓夠', swap(3, { H: { cR: 252 }, C: { cR: 270 } }), false],
  ['滑過沒出現', swap(PUSH_IDX[4], { H: { sW: 0, op: '0' } }), false],
  ['鍵盤走不到後綴', swap(PUSH_IDX[2], { K: { inSuffix: false, who: 'body' } }), false],
  ['鍵盤走到了但沒出現(寬 0 的透明鈕)', swap(0, { K: { sW: 0, op: '0' } }), false],
  ['焦點在後綴裡但是指標焦點', swap(1, { K: { keyboard: false } }), false],
  ['少一個表面', GOOD.slice(1), false],
  // 格內(浮在字上)
  ['格內:出現時擠字(內容變窄)', swapO(0, { H: { cR: 270, cW: 170 } }), false],
  ['格內:出現時字重新換行(內容長高)', swapO(1, { H: { cH: 60 } }), false],
  ['格內:出現時整列長高', swapO(1, { H: { rowH: 82 } }), false],
  ['格內:鈕沒蓋在內容上(畫在內容右邊外面)', swapO(0, { H: { bL: 300, bR: 324 } }), false],
  ['格內:鈕不在第一行', swapO(1, { H: { bT: 48, bB: 72 } }), false],
  ['格內:鈕底下的字沒淡出', swapO(2, { ink: { under: 0.12 } }), false],
  ['格內:第二行也被淡出', swapO(2, { ink: { below: 0.08 } }), false],
  ['格內:該量得到被蓋的字卻沒量到(儀器)', swapO(1, { ink: { underNoMask: 0, under: 0 } }), false],
  ['格內:三顆', swapO(3, { H: { n: 3 } }), false],
  ['格內:收起時內容沒用滿整格', swapO(0, { C: { cR: 270 } }), false],
  ['格內:鍵盤出現時擠字', swapO(1, { K: { cR: 270 } }), false],
  ['格內:鍵盤走到了但鈕沒出現', swapO(2, { K: { op: '0' } }), false],
  ['格內:不是 mustCover、伸不到鈕底下(字短)→ 不判淡出', swapO(0, { ink: { underNoMask: 0, under: 0 } }), true],
]
function selftest() {
  let f = 0
  for (const [name, rows, want] of TABLE) {
    const pass = judge(rows, NAMES).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`)
  }
  // 兩處寫法一致:現行原始碼必綠;改掉其中一邊必紅(對照組)
  const src = readParitySources()
  const cases = [
    ['現行原始碼:淡出寬與列 gap 兩處一致', src, true],
    ['對照:base.css 淡出寬改成 24px', { ...src, css: src.css.replace(/(--hover-reveal-overlay-fade:\s*)\d+px/, '$124px') }, false],
    ['對照:ROW_GAP 改成 0.75rem', { ...src, anatomyTs: src.anatomyTs.replace(/const ROW_GAP = "[^"]+"/, 'const ROW_GAP = "0.75rem"') }, false],
    ['對照:樣式檔往回挪改成 gap-3', { ...src, css: src.css.replace(/(margin-inline-start:\s*calc\(var\(--spacing\)\s*\*\s*-)\d+/, '$13') }, false],
    ['對照:樣式檔兩顆之間改成 gap-1', { ...src, css: src.css.replace(/(--hover-reveal-overlay-actions:\s*calc\(2 \* var\(--field-height-xs\)\s*\+\s*var\(--spacing\)\s*\*\s*)\d+/, '$11') }, false],
  ]
  for (const [name, input, want] of cases) {
    const p = parity(input)
    const pass = p.length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})${p.length ? `:${p.join(';')}` : ''}`)
  }
  return f
}
if (process.argv.includes('--selftest')) { const f = selftest(); process.exit(f ? 1 : 0) }

// ── 量測 ────────────────────────────────────────────────────────────────────
const CONTROL = process.argv.includes('--control')
const CONTROL_SQUEEZE = process.argv.includes('--control-squeeze')
const CONTROL_MASK = process.argv.includes('--control-mask')
const SIMULATE_CI_GLYPHS = process.argv.includes('--simulate-ci-glyphs')
// 對照組:收起態改回「只切透明度」—— 寬照樣佔著(連同與內容的距離);側欄列鈕的預留一直套上;表頭修前寫法的 ⌄ 一樣佔寬
const CONTROL_CSS = [
  '.hover-reveal-collapsed{width:auto!important;overflow:visible!important;margin-inline-end:0!important}',
  '[data-sidebar="menu-button"][style*="--sidebar-inline-actions-reserve"]{padding-right:var(--sidebar-inline-actions-reserve)!important}',
  // SidebarMenuAction showOnHover:修前列鈕一直讓出 --sidebar-menu-action-reserve
  'li:has(> [data-sidebar="menu-action"][data-hover-reveal]) > [data-sidebar="menu-button"]{padding-right:var(--sidebar-menu-action-reserve)!important}',
  '[data-col-menu]:not([data-hover-reveal]){width:auto!important;margin-inline-start:.5rem!important}',
].join('\n')
// 對照組(格內):滑過那一格時改回 BL-221 的「截斷讓位」(= 479a36c2 以前格內鉛筆的樣子):寬回到內容寬、不往回挪
const CONTROL_SQUEEZE_CSS = '[role="row"] :hover .hover-reveal-overlay, [role="row"] :hover.hover-reveal-overlay{width:auto!important;margin-inline-start:0!important}'
// 對照組(格內):拿掉遮罩 → 鈕底下的字露出來
const CONTROL_MASK_CSS = ':has(+ .hover-reveal-overlay){mask-image:none!important;-webkit-mask-image:none!important}'

const { startA11yStaticServer } = await import('./lib/a11y-static-server.mjs')
const { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild } = await import('./lib/launch-browser.mjs')
const { PNG } = createRequire(join(process.cwd(), 'package.json'))('pngjs')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符'); process.exit(2) }
const VW = 1600
const VH = 1000
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: VW, height: VH } })
const frames = () => pg.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))))
const away = async () => { await pg.mouse.move(VW - 2, VH - 2); await frames() }

// 頁內:後綴 → 列(側欄 = 同一個 li 的列鈕,後綴絕對定位在它外面)→ 內容格(列裡撐滿的那一格)
// 格內:內容 = 鈕前面那一個元素(base.css hover-reveal-overlay 的遮罩就是掛在它上面);量內容框(扣掉出現時為了焦點框加的內距)
const IN_PAGE = `
window.__hrRowOf = (s) => s.matches('[data-sidebar="menu-inline-actions"], [data-sidebar="menu-action"]') ? s.closest('li')?.querySelector('[data-sidebar="menu-button"]') : s.parentElement
window.__hrContentOf = (row, s) => row ? [...row.children].find((c) => c !== s && !c.contains(s) && getComputedStyle(c).position !== 'absolute' && parseFloat(getComputedStyle(c).flexGrow) >= 1) : null
window.__hrGeom = (s) => {
  const row = window.__hrRowOf(s); const content = window.__hrContentOf(row, s)
  if (!row || !content) return { error: !row ? '找不到後綴所在的列' : '列裡找不到撐滿的內容格(flex-grow ≥ 1)' }
  const r = s.getBoundingClientRect(); const c = content.getBoundingClientRect()
  return { sW: r.width, sL: r.left, sR: r.right, op: getComputedStyle(s).opacity, cR: c.right }
}
// mustCover:第一行字伸到內容右緣附近(換行的表面另要至少兩行,第二行那條才量得到)。
// 不夠就在「第一行斷在哪個字」那裡插入這段字裡的中文(中文逐字可斷,第一行一定填到離右緣一個字以內);
// 不在字尾接長 —— 字尾接長改不了第一行:第一行若因放不下一個英文字 / 數字而提早斷,接再多也一樣(2026-12-06 CI 實例:自訂格接 6 次仍差 34px)。
window.__hrEnsureCover = (s, slack, maxPad, narrow, wrapped) => {
  const content = s.previousElementSibling
  if (!content) return { ok: false, padded: 0, gap0: null, gap: null, lines: 0, why: '鈕前面找不到內容' }
  if (narrow) content.style.letterSpacing = '-6px'
  const cs = getComputedStyle(content); const n = (v) => parseFloat(v) || 0
  const right = content.getBoundingClientRect().right - n(cs.paddingRight) - n(cs.borderRightWidth)
  const texts = []; const w = document.createTreeWalker(content, NodeFilter.SHOW_TEXT)
  for (let t = w.nextNode(); t; t = w.nextNode()) if (t.data.trim()) texts.push(t)
  if (!texts.length) return { ok: false, padded: 0, gap0: null, gap: null, lines: 0, why: '內容裡沒有字' }
  const longest = texts.reduce((a, b) => (b.data.trim().length > a.data.trim().length ? b : a))
  let filler = Array.from(longest.data).filter((ch) => /[\u3400-\u9fff\uf900-\ufaff]/.test(ch)).join('') || longest.data.replace(/\s+/g, '')
  while (filler.length < 12) filler += filler
  const lh = n(cs.lineHeight) || 21
  const rectsOf = (node, a, b) => { const rg = document.createRange(); rg.setStart(node, a); rg.setEnd(node, b); return [...rg.getClientRects()].filter((r) => r.width > 0 && r.height > 0) }
  // 只量字(不量元素框:撐滿整格的子元素會讓短字看起來伸到了右緣)
  const measure = () => {
    const rs = texts.flatMap((t) => rectsOf(t, 0, t.data.length))
    if (!rs.length) return { gap: null, lines: 0, top: 0 }
    const top = Math.min(...rs.map((r) => r.top))
    const lines = new Set(rs.map((r) => Math.round((r.top - top) / lh))).size
    return { gap: right - Math.max(...rs.filter((r) => r.top < top + lh / 2).map((r) => r.right)), lines, top }
  }
  // 第二行從 longest 的第幾個字開始(整段都在第一行 = 字尾)
  const lineOneEnd = (top) => {
    for (let i = 0; i < longest.data.length; i++) { const r = rectsOf(longest, i, i + 1)[0]; if (r && r.top >= top + lh / 2) return i }
    return longest.data.length
  }
  const enough = (m) => m.gap !== null && m.gap <= slack && (!wrapped || m.lines >= 2)
  let padded = 0; let m = measure(); const gap0 = m.gap
  while (m.gap !== null && !enough(m) && padded < maxPad) { longest.insertData(lineOneEnd(m.top), filler); padded++; m = measure() }
  const r2 = (v) => (v === null ? null : Math.round(v * 100) / 100)
  return { ok: enough(m), padded, gap0: r2(gap0), gap: r2(m.gap), lines: m.lines }
}
// 儀器自檢(不靠字型):前面兩個中文、後面一個放不下任何一行的長英文字 → 第一行提早斷、右邊空一大段。
// 必須:一開始真的卡住(gap0 > slack,否則這題是空的)、而且補得滿。
window.__hrCoverSelfCheck = (slack, maxPad) => {
  const host = document.createElement('div')
  host.style.cssText = 'position:absolute;left:0;top:0;display:flex;width:160px;font-size:14px;line-height:21px'
  host.innerHTML = '<div style="flex:1 1 auto;min-width:0;overflow-wrap:break-word">路線 ' + 'Internationalization'.repeat(3) + ' 結帳流程改版</div><span></span>'
  document.body.appendChild(host)
  const res = window.__hrEnsureCover(host.lastElementChild, slack, maxPad, false, true)
  host.remove()
  return res
}
window.__hrOverlay = (s) => {
  const content = s.previousElementSibling
  if (!content) return { error: '格內的鈕前面找不到內容(previousElementSibling)' }
  const cs = getComputedStyle(content); const r = content.getBoundingClientRect(); const n = (v) => parseFloat(v) || 0
  const pl = n(cs.paddingLeft) + n(cs.borderLeftWidth), pr = n(cs.paddingRight) + n(cs.borderRightWidth)
  const pt = n(cs.paddingTop) + n(cs.borderTopWidth), pb = n(cs.paddingBottom) + n(cs.borderBottomWidth)
  const kids = [...s.children].filter((k) => getComputedStyle(k).display !== 'none'); const kr = kids.map((k) => k.getBoundingClientRect())
  const row = s.closest('[role="row"]')
  if (!row) return { error: '格內的鈕不在任何 role=row 裡' }
  if (!kr.length) return { error: '格內的後綴裡沒有鈕' }
  return { sW: s.getBoundingClientRect().width, op: getComputedStyle(s).opacity, n: kids.length,
    cL: r.left + pl, cR: r.right - pr, cW: r.width - pl - pr, cT: r.top + pt, cH: r.height - pt - pb, lh: n(cs.lineHeight),
    bL: Math.min(...kr.map((k) => k.left)), bR: Math.max(...kr.map((k) => k.right)), bT: Math.min(...kr.map((k) => k.top)), bB: Math.max(...kr.map((k) => k.bottom)),
    rowH: row.getBoundingClientRect().height }
}
`
const geomFn = (sf) => (sf.layout === 'overlay' ? '__hrOverlay' : '__hrGeom')

/** 像素:以 bg 為底色,差 > 60(RGB 三色差的和)的像素比例 */
function inkRatio(png, bg) {
  let ink = 0
  for (let i = 0; i < png.data.length; i += 4) if (Math.abs(png.data[i] - bg[0]) + Math.abs(png.data[i + 1] - bg[1]) + Math.abs(png.data[i + 2] - bg[2]) > 60) ink++
  return ink / (png.data.length / 4)
}
/** 出現最多的顏色(遮罩下應該整塊都是底色) */
function modeColor(png) {
  const m = new Map(); let best = null, bestN = 0
  for (let i = 0; i < png.data.length; i += 4) { const k = `${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`; const c = (m.get(k) ?? 0) + 1; m.set(k, c); if (c > bestN) { bestN = c; best = k } }
  return best.split(',').map(Number)
}
function diffRatio(a, b) {
  let d = 0
  for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 60) d++
  return d / (a.data.length / 4)
}
/**
 * 格內 H 狀態(指標仍在那一格上)的鈕底下:把鈕藏起來(visibility,不影響滑過狀態),截第一行那一條(鈕的左右 × 內容第一行)
 * 與第二行那一條(換行的表面);再拿掉遮罩截同兩塊。回傳 { under, underNoMask, below }。
 */
async function overlayInk(H, wrapped) {
  await pg.evaluate(() => document.querySelector('[data-hr-target]').previousElementSibling.setAttribute('data-hr-content', ''))
  const clipOf = (y0, y1) => { const x = Math.ceil(H.bL) + 1, y = Math.ceil(y0) + 1; return { x, y, width: Math.max(1, Math.floor(H.bR) - 1 - x), height: Math.max(1, Math.floor(y1) - 1 - y) } }
  const under = clipOf(H.cT, H.cT + H.lh)
  const below = wrapped && H.cH >= 2 * H.lh - 1 ? clipOf(H.cT + H.lh, H.cT + 2 * H.lh) : null
  const shoot = async () => ({ under: PNG.sync.read(await pg.screenshot({ clip: under })), below: below ? PNG.sync.read(await pg.screenshot({ clip: below })) : null })
  const hide = await pg.addStyleTag({ content: '[data-hr-target] > * { visibility: hidden !important }' })
  await frames()
  const masked = await shoot()
  const nomask = await pg.addStyleTag({ content: '[data-hr-content] { mask-image: none !important; -webkit-mask-image: none !important }' })
  await frames()
  const open = await shoot()
  await pg.evaluate((els) => els.forEach((el) => el.remove()), [hide, nomask])
  await pg.evaluate(() => document.querySelector('[data-hr-content]')?.removeAttribute('data-hr-content'))
  await frames()
  const bg = modeColor(masked.under)
  return { under: inkRatio(masked.under, bg), underNoMask: inkRatio(open.under, bg), below: below ? diffRatio(masked.below, open.below) : null }
}

const rows = []
const instrument = []
let coverSelfCheck = null
try {
  for (const sf of SURFACES) {
    await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(sf.id)}&viewMode=story`, { waitFor: sf.suffix, settleFrames: 6, notFound: sv.notFound })
    if (CONTROL) await pg.addStyleTag({ content: CONTROL_CSS })
    if (CONTROL_SQUEEZE) await pg.addStyleTag({ content: CONTROL_SQUEEZE_CSS })
    if (CONTROL_MASK) await pg.addStyleTag({ content: CONTROL_MASK_CSS })
    await pg.addScriptTag({ content: IN_PAGE })
    if (!coverSelfCheck) {
      coverSelfCheck = await pg.evaluate(([slack, maxPad]) => window.__hrCoverSelfCheck(slack, maxPad), [COVER_SLACK, COVER_MAX_PAD])
      if (!(coverSelfCheck.gap0 > COVER_SLACK) || !coverSelfCheck.ok) instrument.push(`儀器自檢:第一行提早斷的格子${coverSelfCheck.gap0 > COVER_SLACK ? '補不滿' : '一開始就沒卡住(題目是空的)'}(${JSON.stringify(coverSelfCheck)})`)
    }
    const marked = await pg.evaluate((sel) => {
      document.querySelectorAll('[data-hr-target]').forEach((e) => e.removeAttribute('data-hr-target'))
      const s = document.querySelector(sel)
      if (!s) return false
      s.setAttribute('data-hr-target', '')
      window.__hrRowOf(s)?.scrollIntoView({ block: 'center', inline: 'center' })
      return true
    }, sf.suffix)
    if (!marked) { instrument.push(`${sf.name}:找不到後綴 ${sf.suffix}`); continue }
    let cover = null
    if (sf.layout === 'overlay' && sf.mustCover) {
      cover = await pg.evaluate(([slack, maxPad, narrow, wrapped]) => window.__hrEnsureCover(document.querySelector('[data-hr-target]'), slack, maxPad, narrow, wrapped), [COVER_SLACK, COVER_MAX_PAD, SIMULATE_CI_GLYPHS, sf.wrapped === true])
      if (!cover.ok) { instrument.push(`${sf.name}:補字 ${cover.padded} 次仍伸不到鈕底下${sf.wrapped ? '或不到兩行' : ''}(第一行右緣離內容右緣 ${cover.gap}px、${cover.lines} 行${cover.why ? `;${cover.why}` : ''})`); continue }
      await frames()
    }
    const geom = (fn) => pg.evaluate((f) => window[f](document.querySelector('[data-hr-target]')), fn)
    // C:指標在遠處、沒有焦點
    await pg.evaluate(() => document.activeElement?.blur?.())
    await away()
    const C = await geom(geomFn(sf))
    // H:真滑鼠滑過那一列(列的左側,不碰後綴);格內 = 那一格的左側
    const pt = await pg.evaluate(() => { const row = window.__hrRowOf(document.querySelector('[data-hr-target]')); const b = row.getBoundingClientRect(); return { x: b.left + 6, y: b.top + Math.min(b.height / 2, 10) } })
    await pg.mouse.move(pt.x + 40, pt.y)
    await pg.mouse.move(pt.x, pt.y)
    await frames()
    const H = await geom(geomFn(sf))
    const ink = sf.layout === 'overlay' && !H.error && H.op === '1' ? await overlayInk(H, sf.wrapped === true) : null
    // K:指標移開,從該表面的鍵盤起點走進後綴
    await away()
    await pg.keyboard.press('Shift')
    const started = await pg.evaluate((start) => {
      const s = document.querySelector('[data-hr-target]'); const row = window.__hrRowOf(s)
      const el = start === 'row' ? row : start.startsWith('doc:') ? document.querySelector(start.slice(4)) : row?.querySelector(start) ?? row?.parentElement?.querySelector(start)
      if (!el) return false
      el.focus()
      return document.activeElement === el
    }, sf.keyStart)
    if (!started) { instrument.push(`${sf.name}:鍵盤起點 ${sf.keyStart} 找不到或拿不到焦點`); continue }
    for (const k of sf.keys) { await pg.keyboard.press(k); await frames() }
    await frames()
    const K = await pg.evaluate((f) => {
      const a = document.activeElement
      const who = a ? `${a.tagName.toLowerCase()}${a.getAttribute('aria-label') ? `「${a.getAttribute('aria-label')}」` : ''}` : 'none'
      const s = a?.closest('[data-hover-reveal], [data-col-menu]')
      if (!s || (f === '__hrOverlay' && s !== document.querySelector('[data-hr-target]'))) return { inSuffix: false, who }
      return { inSuffix: true, who, keyboard: a.matches(':focus-visible') && !a.hasAttribute('data-pointer-focus'), ...window[f](s) }
    }, geomFn(sf))
    for (const [k, v] of [['C', C], ['H', H], ['K', K]]) if (v.error) instrument.push(`${sf.name} ${k}:${v.error}`)
    rows.push({ name: sf.name, layout: sf.layout, mustCover: sf.mustCover === true, cover, C, H, K, ink })
  }
} catch (e) {
  if (!(e instanceof StoryRenderInstrumentError)) throw e
  instrument.push(e.message)
}
await br.close(); await sv.stop()
if (instrument.length) {
  for (const m of instrument) console.error(`✗ INSTRUMENT-FAIL ${m}`)
  process.exit(1)
}
const bad = judge(rows, NAMES)
console.log(`儀器自檢(第一行提早斷的格子):${JSON.stringify(coverSelfCheck)}`)
console.log(JSON.stringify(rows))
for (const b of bad) console.log(`✗ ${b}`)
/** 對照組:每個該紅的表面都要有指定開頭的那一條 */
function controlVerdict(label, names, prefixes, what) {
  const missed = names.filter((n) => !bad.some((b) => prefixes.some((p) => b.startsWith(`${n} ${p}`))))
  console.log(missed.length
    ? `\n✗ 對照組(${label})這幾個表面仍判綠 —— 量具看不到${what}:${missed.join('、')}`
    : `\n✓ 對照組(${label})${names.length} 個表面全部判紅(量得到${what})`)
  process.exit(missed.length ? 1 : 0)
}
const OVERLAY_NAMES = SURFACES.filter((s) => s.layout === 'overlay').map((s) => s.name)
if (CONTROL) controlVerdict('改回只切透明度', NAMES, ['C 收起'], '佔位')
if (CONTROL_SQUEEZE) controlVerdict('格內改回截斷讓位', OVERLAY_NAMES, ['H 滑過:內容寬', 'H 滑過:列高'], '擠字')
if (CONTROL_MASK) controlVerdict('格內拿掉遮罩', SURFACES.filter((s) => s.layout === 'overlay' && s.mustCover).map((s) => s.name), ['H 滑過:鈕底下還有'], '沒淡出的字')
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : `\n✓ 全部通過(${NAMES.length} 個表面:沒出現不佔位;列尾 / 表頭出現時讓位、格內出現時浮在字上且被蓋的字淡出;鍵盤走得到而且出現)`)
process.exit(bad.length ? 1 : 0)
