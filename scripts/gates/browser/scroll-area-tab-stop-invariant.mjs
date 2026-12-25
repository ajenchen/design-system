#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// ScrollArea 捲動區只有放不下時才是 Tab 停點(BL-042,2026-12-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`components/ScrollArea/scroll-area.spec.md`「A11y 預設」鍵盤捲動那條;
//       `patterns/overlay-surface/overlay-surface.spec.md`「Focus ownership」(短內容不是捲動區)。
//
// 保證(兩面都量):
//   A. 放得下:每個 tabindex="0" 的 Radix viewport 都真的捲得動(任一軸 scroll distance > 1px)——
//      DialogBody / SheetBody / AgentPanel 新對話 / FileViewer 不支援的檔案在一般尺寸不多一個 Tab 停點。
//   B. 放不下:「長內容」對話框的主體 viewport 捲得動,而且是 Tab 停點(鍵盤捲得到,axe scrollable-region-focusable)。
//      橫向同一條(2026-12-22 BL-780 / BL-656):同一頁教學表格在窄視窗放不下 → 是停點,寬視窗全部放得下 → 都不是;
//      單位是同一則範例兩種寬度 —— 範例頁的表格捲動區(254 處)全靠這一支判定。
//      同一頁另量說明頁(視窗 1440,內容區比範例頁窄,2026-12-18 實量 938)與範例頁 1440:哪一張表放不放得下隨內容變,
//      所以這兩格不預設結果,逐塊判兩面 —— 捲得動 ⇔ 是停點(BL-656 原本就是說明頁溢出卻沒有停點、範例頁放得下仍多一站)。
//   P. 手機寬(390):放不下時只有捲動區自己捲 —— 整頁不被撐寬,說明表格的文字也不先被擠成一行三四個字的窄條(typography.spec.md「表格至少這麼寬」)。
// @font-independent: 手機寬那三格的 Range 只取說明表格一格文字的框,判的是「窄於 60px 又折成 4 行以上」;會這樣只因為欄被擠窄,欄寬由表格規則給(整張照內容寬排、最後一欄至少 160),換字型只差幾 px,不會把沒被擠的格子變成又窄又多行(BL-276)
//   N. 名稱(BL-781):傳給 ScrollArea 的 aria-label 跟 role="region" 一起掛在捲得動的 viewport 上;放得下時兩者都不掛;名稱不落在沒有角色的根層。
//      指名量「第幾個捲動區、叫什麼」:那一頁三張表只有第 1 張給了名稱,在 700 寬就放得下(2026-12-22 PR #201:別張表捲得動、沒給名稱,
//      被當成「名稱不見了」);受測的那一個在這個寬度放得下 = 視窗寬不對、沒量到,跟「名稱不見了」分開講。
// 修前(0.1.0-beta.157):viewport 一律 tabindex="0" → A 在四則範例都紅(對照組實跑紀錄見 BL-042 的 commit 訊息)。
//   C. 框畫出來(BL-510,2026-12-16):捲動區(ScrollArea viewport、AppShell 主內容區)鍵盤聚焦後,焦點框四邊每一點都真的畫在畫面上
//      (lib/ring-edge-probe.mjs:`--ring` 換洋紅、沿四邊逐點判)。修前:捲動區裡放 DataTable 時,有定位的格 / 表頭畫在 Viewport 的 outline
//      上面,淺色整圈被蓋(0 點畫出)、深色頂邊與左緣缺段;0.1.0-beta.167 main 上 AppShell 主內容區底邊也被有定位的字蓋掉幾段。
//      2026-12-20 加 SurfaceBody(框由它自己的 ::after 畫在捲動內容上面;test-only 範例「內文捲動(焦點框量測)」列是 relative、壓在底緣)。
//
//   D. SurfaceBody 自己佔多大由它自己決定(2026-12-24):把同一則範例的 body 收起來(display: none),外殼裡不能還有東西佔著它原本的位置。
//      修前(0.1.0-beta.168 候選):body 外面多包一層只畫框的 div,使用端寫的隱藏 / 絕對定位 / 固定寬只落在裡面那一個,外面那一個照樣佔位。
//
//   E. SurfaceBody 被鍵盤聚焦時不改變疊放、框不畫到外層外面(2026-12-25):同一則範例,body 裡放一整面的遮罩(fixed、z 50),蓋得住 body 後面有定位的按鈕;
//      外殼沒給 `--surface-inner-radius` 時不疊畫那一圈框(那一圈是 fixed,外殼放在會捲的頁面裡時會畫到外層範圍外)。0.1.0-beta.167 兩件都對。
//
//   F. 使用端在 ScrollArea 上自己寫 `after:` 時照寫的位置畫(2026-12-25):底下一條 4px 的色條要貼底,不會被我們的框圖層的 `inset-0` 釘到頂端;
//      鍵盤聚焦時框圖層照樣畫;沒有焦點時 Root 裡不多一個元素(會改到使用端 `[&>*]`、`last:` 選到的東西);使用端寫 `[&>*]:bg-*` 時,聚焦的那段時間內容不被塗滿的框圖層蓋住。0.1.0-beta.167 沒有框圖層,本來就對。
//
// 判定是純函式 judge;`--selftest` 只跑判定表(三格:修前形狀必紅、放不下卻沒停點必紅、正確形狀必綠),不開瀏覽器。
// 量測一律等「被量的元素本身」出現(lib/launch-browser.mjs openStory),等不到 = 儀器失效 exit 1,不是產品裁決。
//
// Run: `node scripts/gates/browser/scroll-area-tab-stop-invariant.mjs`(要 storybook-static);`--selftest`
//
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「**內容真的放不下(任一軸捲得動,差 1px 以內當放得下)才**在 Viewport 加 `tabIndex={0}`」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「元件把它跟 `role="region"` 一起掛在真正捲動、會聚焦的 Viewport 上,只在捲得動時掛,放得下時兩者都不掛」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「**放得下時不掛 tabindex、不多一個 Tab 停點**」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「**Focus 可見**:聚焦的 Viewport 顯示 DS 焦點框(`focus-visible:focus-ring-inset`,往內 2px),非瀏覽器原生 focus ring(`scroll-area.tsx` Viewport 的 class)。」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「框另在 Root 上疊一層與 Viewport 同形同大的框圖層(Root 裡的一個元素,Viewport 有焦點時才放進來,z 1,疊在 z 1 以內的捲動內容上面;不佔 Root 的 `::after`,使用端自己寫的 `after:` 照寫的位置畫;Viewport 自己不 `isolate`,放在捲動區裡的全螢幕層才蓋得過旁邊的面板),內容的 z 值在 1 以內時四邊每一點都畫得出來 —— 框只畫在 Viewport 自己身上時,捲動內容裡有定位的東西(DataTable 的格與黏頂表頭、`relative` 的列)畫在它上面,框缺一段(2026-12-16 BL-510;幾何不變,`../../../ds-canonical/references/focus-canonical.md`「框怎麼畫」)。」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceBody 「SurfaceBody 被聚焦時,同一圈框在捲動內容上面再畫一次,捲到上下緣的有定位的內容(勾選框、`relative` 的列)蓋不掉框的一段」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceBody 「沒給的外殼(例:放在頁面裡、跟著頁面捲)只有 SurfaceBody 自己那一圈。聚焦不改變疊放:body 裡的整面遮罩照樣蓋得住標題區與底部區。」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceBody 「使用端寫在它身上的版面寫法(`hidden`、`absolute inset-0`、固定寬、跨欄、順序、外距、行內樣式)管得到它佔多大」
// @implements packages/design-system/src/tokens/typography/typography.spec.md#文件樣式(2026-12-22) 「手機寬時表格照內容要的寬排,放不下在框裡捲」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#禁止自製控制項 「手機寬（390）時整頁不橫向捲」
// @gate-contract
//   保證: (C)捲動區鍵盤聚焦時焦點框四邊每一點都畫在畫面上(量畫面,不讀 class);
//   保證: ScrollArea 的捲動區只有內容放不下(任一軸真的捲得動,scroll distance > 1px)時才是 Tab 停點 —— 放得下的對話框 / 側邊面板 /
//         AgentPanel 新對話 / FileViewer 不多一站;放不下的「長內容」對話框主體仍是停點(鍵盤捲得到)。量的是 viewport 的 tabindex 與捲動距離本身,不讀 class。
//   紅: 對照組 = 0.1.0-beta.157 建置(viewport 一律 tabindex=0):A 在四則範例都紅、各指名範例與 viewport(BL-042 commit dffbf398 訊息);
//       --selftest 判定表:修前形狀、放不下卻沒有停點兩格必紅,現況與 --selftest 兩面由夜間分道跑(scripts/lib/gate-selftest-meta.mjs)。
//       (C)對照組 = 0.1.0-beta.168 修前建置(Root 沒有框圖層):ScrollArea「橫向產品表」淺色 1772 點、深色 721 點沒畫出,各指名蓋在上面的表頭格;
//       --selftest 判定表另三格(被蓋、量不到、一則都沒量)必紅。
//       (D)對照組 = 多包一層的建置:body 收起來後外殼裡還有一個 div 佔著 189px(0.1.0-beta.168 候選實測,2026-12-24),紅並指名那一塊;--selftest 判定表兩格(還佔位、量不到)必紅。
//       (E)對照組 = 聚焦時 body `isolate`、框不看外殼給沒給變數的建置(0.1.0-beta.168 候選,2026-12-25):遮罩蓋不住按鈕、沒給變數的外殼照樣畫,兩條都紅;--selftest 判定表三格必紅。
//       (F)對照組 = 框圖層用 Root 的 `::after` 畫的原始碼(0.1.0-beta.168 修前):貼底的色條跑到頂端(離頂端 0px),紅;--selftest 判定表五格必紅。
//   綠: 修後建置必綠;量的是 DOM 的 tabindex 與 scrollHeight - clientHeight / scrollWidth - clientWidth(穩態值,不是時間取樣),每則先等被量的
//       viewport 出現(openStory)、等不到 = 儀器失效不算綠;本機與審查各自重跑多次結果相同,不是抽籤。

import { join } from 'node:path'
import { ringEdgeGaps } from '../../lib/ring-edge-probe.mjs'

/** 1px 以內當放得下(小數像素捨入),與 scroll-area.tsx useViewportOverflows 同一條 */
const SLACK = 1

/**
 * @param {{ name: string, mustScroll: boolean, axis?: 'x', mustFit?: boolean, named?: { index: number, label: string }, bothWays?: boolean, viewports: { tabindex: string|null, dy: number, dx: number, role?: string|null, label?: string|null, rootLabel?: string|null }[] }[]} cases
 * @returns {string[]} 不符的那幾條
 */
export function judge(cases) {
  const bad = []
  for (const c of cases) {
    if (!c.viewports.length) { bad.push(`${c.name}:量不到任何捲動區(範例改了?)`); continue }
    for (const [i, v] of c.viewports.entries()) {
      const scrolls = v.dy > SLACK || v.dx > SLACK
      if (v.tabindex === '0' && !scrolls) bad.push(`${c.name}:第 ${i + 1} 個捲動區放得下(縱 ${v.dy}px / 橫 ${v.dx}px)卻是 Tab 停點`)
      if (c.bothWays && scrolls && v.tabindex !== '0') bad.push(`${c.name}:第 ${i + 1} 個捲動區放不下(縱 ${v.dy}px / 橫 ${v.dx}px)卻不是 Tab 停點,鍵盤捲不到`)
      if (c.mustFit && scrolls) bad.push(`${c.name}:第 ${i + 1} 個捲動區應放得下,量到縱 ${v.dy}px / 橫 ${v.dx}px(視窗寬不對,這一格沒量到「放得下」那一面)`)
      if (v.label && !v.role) bad.push(`${c.name}:第 ${i + 1} 個捲動區有名稱「${v.label}」卻沒有角色`)
      if (v.rootLabel) bad.push(`${c.name}:名稱「${v.rootLabel}」落在沒有角色的根層,鍵盤停的是 Viewport、念不到`)
      if (v.role === 'region' && !scrolls) bad.push(`${c.name}:第 ${i + 1} 個捲動區放得下卻標成具名區域`)
    }
    if (c.phone) {
      if (!Number.isFinite(c.pageDx) || !Array.isArray(c.squeezed)) bad.push(`${c.name}:整頁寬或擠扁的格子沒量到`)
      else {
        if (c.pageDx > SLACK) bad.push(`${c.name}:整頁被撐寬 ${c.pageDx}px,應該只有捲動區自己捲`)
        if (c.squeezed.length) bad.push(`${c.name}:文字被擠成窄條,應該先橫向捲 —— ${c.squeezed.slice(0, 3).join(' / ')}`)
      }
    }
    if (c.axis === 'x' && c.mustScroll && !c.viewports.some((v) => v.dx > SLACK && v.tabindex === '0')) bad.push(`${c.name}:橫向放不下應是 Tab 停點,量到 ${JSON.stringify(c.viewports)}`)
    if (c.named) {
      const v = c.viewports[c.named.index]
      const which = `${c.name}:第 ${c.named.index + 1} 個捲動區(名稱「${c.named.label}」)`
      if (!v) bad.push(`${which}量不到(範例改了?)`)
      else if (!(v.dy > SLACK || v.dx > SLACK)) bad.push(`${which}在這個寬度放得下(橫 ${v.dx}px),這一格沒量到「捲得動時具名」那一面 —— 視窗寬不對,換更窄的寬`)
      else if (v.role !== 'region' || v.label !== c.named.label) bad.push(`${which}捲得動時應是具名區域,量到 role=${v.role ?? '沒有'}、名稱=${v.label ?? '沒有'}`)
    }
    if (c.mustScroll && !c.viewports.some((v) => (v.dy > SLACK || v.dx > SLACK) && v.tabindex === '0')) {
      bad.push(`${c.name}:長內容應捲得動且是 Tab 停點,量到 ${JSON.stringify(c.viewports)}`)
    }
  }
  return bad
}

/**
 * (D)body 收起來後,外殼裡除了標題列還有沒有東西佔高。量不到 = 紅。
 * @param {{ name: string, before: number|null, left: { tag: string, h: number }[] }} row before = 收起前 body 的高;left = 收起後佔高的其他直接子元素
 * @returns {string[]}
 */
export function judgeOwnBox({ name, before, left }) {
  if (!(before > SLACK)) return [`${name}:收起前量不到 body 的高(範例改了?)`]
  return left.filter((e) => e.h > SLACK).map((e) => `${name}:body 收起來後,${e.tag} 還佔著 ${e.h}px —— 使用端寫在 body 上的版面 class 管不到它佔多大`)
}

const OWN_BOX_TABLE = [
  ['多包一層:body 收起來,外面那一層照樣佔位', { name: '甲', before: 189, left: [{ tag: 'div', h: 189 }] }, false],
  ['收起前就量不到 = 紅', { name: '甲', before: null, left: [] }, false],
  ['正確:收起來就沒有東西佔位', { name: '甲', before: 189, left: [] }, true],
]

/**
 * (E)聚焦時的疊放與框。量不到 = 紅。
 * @param {{ name: string, focused: boolean, maskOver: boolean, ringGiven: boolean, ringBare: boolean }} row
 *   maskOver = 遮罩蓋住 body 後面的按鈕;ringGiven / ringBare = 外殼有給 / 沒給變數時有沒有疊畫那一圈框
 * @returns {string[]}
 */
export function judgeFocusLayers({ name, focused, maskOver, ringGiven, ringBare }) {
  if (!focused) return [`${name}:body 沒有被鍵盤聚焦,量不到聚焦時的疊放`]
  const bad = []
  if (!ringGiven) bad.push(`${name}:外殼給了 --surface-inner-radius,聚焦時卻沒有疊畫框`)
  if (!maskOver) bad.push(`${name}:body 被聚焦時,裡面的整面遮罩蓋不住 body 後面有定位的按鈕 —— 聚焦時把捲動內容圈成一層了`)
  if (ringBare) bad.push(`${name}:外殼沒給 --surface-inner-radius 仍疊畫框 —— 外殼放在會捲的頁面裡時,框會畫到外層範圍外`)
  return bad
}

const FOCUS_LAYER_TABLE = [
  ['聚焦時圈住內容:遮罩蓋不住按鈕', { name: '甲', focused: true, maskOver: false, ringGiven: true, ringBare: false }, false],
  ['外殼沒給變數照樣畫', { name: '甲', focused: true, maskOver: true, ringGiven: true, ringBare: true }, false],
  ['沒聚焦到 = 紅(不准當通過)', { name: '甲', focused: false, maskOver: true, ringGiven: true, ringBare: false }, false],
  ['正確:遮罩蓋得住、只有給變數的外殼才畫', { name: '甲', focused: true, maskOver: true, ringGiven: true, ringBare: false }, true],
]

const SELFTEST_TABLE = [
  ['修前形狀:放得下仍 tabindex 0', [{ name: '對話框', mustScroll: false, viewports: [{ tabindex: '0', dy: 0, dx: 0 }] }], false],
  ['放不下卻沒有停點', [{ name: '長內容', mustScroll: true, viewports: [{ tabindex: null, dy: 876, dx: 0 }] }], false],
  ['量不到捲動區 = 紅(不准當通過)', [{ name: '空', mustScroll: false, viewports: [] }], false],
  ['正確:放得下沒有停點、放不下有', [
    { name: '對話框', mustScroll: false, viewports: [{ tabindex: null, dy: 0, dx: 0 }] },
    { name: '長內容', mustScroll: true, viewports: [{ tabindex: '0', dy: 876, dx: 0 }] },
  ], true],
  ['橫向放不下卻沒有停點', [{ name: '教學表格(窄)', mustScroll: true, axis: 'x', viewports: [{ tabindex: null, dy: 0, dx: 300 }] }], false],
  ['橫向放得下仍是停點(手寫 tabIndex 的修前形狀)', [{ name: '教學表格(寬)', mustScroll: false, mustFit: true, viewports: [{ tabindex: '0', dy: 0, dx: 0 }] }], false],
  ['寬視窗仍放不下 = 沒量到放得下那一面', [{ name: '教學表格(寬)', mustScroll: false, mustFit: true, viewports: [{ tabindex: '0', dy: 0, dx: 40 }] }], false],
  ['正確:同一則窄的是停點而且具名、寬的不是', [
    { name: '教學表格(窄)', mustScroll: true, axis: 'x', named: { index: 0, label: '決策樹' }, viewports: [{ tabindex: '0', dy: 0, dx: 300, role: 'region', label: '決策樹' }, { tabindex: '0', dy: 0, dx: 140, role: null, label: null }] },
    { name: '教學表格(寬)', mustScroll: false, mustFit: true, viewports: [{ tabindex: null, dy: 0, dx: 0, role: null, label: null }] },
  ], true],
  ['名稱落在沒有角色的根層(BL-781 修前)', [{ name: '教學表格(窄)', mustScroll: true, axis: 'x', named: { index: 0, label: '決策樹' }, viewports: [{ tabindex: '0', dy: 0, dx: 300, role: null, label: null, rootLabel: '決策樹' }] }], false],
  ['給了名稱、捲得動卻沒有角色與名稱', [{ name: '教學表格(窄)', mustScroll: true, axis: 'x', named: { index: 0, label: '決策樹' }, viewports: [{ tabindex: '0', dy: 0, dx: 300, role: null, label: null }] }], false],
  ['給了名稱的那張放得下、捲得動的是別張 = 沒量到(2026-12-22 PR #201)', [{ name: '教學表格(700)', mustScroll: true, axis: 'x', named: { index: 0, label: '決策樹' }, viewports: [{ tabindex: null, dy: 0, dx: 0, role: null, label: null }, { tabindex: '0', dy: 0, dx: 140, role: null, label: null }] }], false],
  ['放得下卻標成具名區域', [{ name: '教學表格(寬)', mustScroll: false, mustFit: true, viewports: [{ tabindex: null, dy: 0, dx: 0, role: 'region', label: '決策樹' }] }], false],
  ['說明頁有一張表放不下卻沒有停點(BL-656 修前形狀)', [{ name: '說明頁', mustScroll: false, bothWays: true, viewports: [{ tabindex: null, dy: 0, dx: 0 }, { tabindex: null, dy: 0, dx: 297 }] }], false],
  ['正確:說明頁放得下的不是停點、放不下的是', [{ name: '說明頁', mustScroll: false, bothWays: true, viewports: [{ tabindex: null, dy: 0, dx: 0 }, { tabindex: '0', dy: 0, dx: 297 }] }], true],
  ['手機寬:說明欄先被擠成窄條(修前形狀)', [{ name: '說明表格(390)', mustScroll: true, axis: 'x', phone: true, pageDx: 0, squeezed: ['設定最小、初始 52px'], viewports: [{ tabindex: '0', dy: 0, dx: 60 }] }], false],
  ['手機寬:整頁被撐寬', [{ name: '行事曆(390)', mustScroll: true, axis: 'x', phone: true, pageDx: 10, squeezed: [], viewports: [{ tabindex: '0', dy: 0, dx: 60 }] }], false],
  ['手機寬:整頁寬沒量到 = 紅', [{ name: '說明表格(390)', mustScroll: true, axis: 'x', phone: true, viewports: [{ tabindex: '0', dy: 0, dx: 60 }] }], false],
  ['正確:手機寬只有捲動區自己捲', [{ name: '說明表格(390)', mustScroll: true, axis: 'x', phone: true, pageDx: 0, squeezed: [], viewports: [{ tabindex: '0', dy: 0, dx: 400 }] }], true],
  ['1px 捨入當放得下', [{ name: '對話框', mustScroll: false, viewports: [{ tabindex: null, dy: 1, dx: 0 }] }], true],
]

/**
 * (C)焦點框畫出來:量不到(儀器)= 紅,不是通過;有任何一點沒畫出 = 紅。
 * @param {{ name: string, instrument?: string[], total?: number, segs?: string[] }[]} rows
 * @returns {string[]}
 */
export function judgeRing(rows) {
  const bad = []
  if (!rows.length) bad.push('一則焦點框都沒量到(範例改了?)')
  for (const r of rows) {
    if (r.instrument?.length) { bad.push(`${r.name}:量不到焦點框(${r.instrument.join(';')}),儀器失效不算通過`); continue }
    if (r.total > 0) bad.push(`${r.name}:焦點框有 ${r.total} 點沒畫出來 —— ${(r.segs ?? []).slice(0, 4).join(' / ')}`)
  }
  return bad
}

const RING_SELFTEST_TABLE = [
  ['修前形狀:表頭格蓋住捲動區的框', [{ name: '橫向產品表', instrument: [], total: 1772, segs: ['top 25–646(622px,div[columnheader](relative))'] }], false],
  ['量不到 = 紅(不准當通過)', [{ name: '橫向產品表', instrument: ['受測元素沒命中 :focus-visible'] }], false],
  ['一則都沒量 = 紅', [], false],
  ['正確:整圈畫出', [{ name: '橫向產品表', instrument: [], total: 0, segs: [] }], true],
  // SurfaceBody(BL-510):修前形狀 = 框只畫在捲動層自己身上,壓在底緣的 relative 列蓋掉底邊一段;修後框在捲動內容上面再畫一次、整圈畫出
  ['SurfaceBody 修前形狀:底緣的列蓋住捲動層的框', [{ name: 'SurfaceBody「內文捲動(焦點框量測)」', instrument: [], total: 320, segs: ['bottom 2–321(320px,div(relative))'] }], false],
  ['SurfaceBody 正確:整圈畫出', [{ name: 'SurfaceBody「內文捲動(焦點框量測)」', instrument: [], total: 0, segs: [] }], true],
]

/**
 * (F)使用端在 ScrollArea 上自己寫的 `after:`(4px 貼底色條)。`top` = 色條離頂端多遠(量 `bottom` 看不出來,瀏覽器照寫的值回 0)、
 * `ring` = 鍵盤聚焦時框圖層有畫、`extra` = 沒有焦點時就在 Root 裡的框圖層數、`painted` = 聚焦時使用端的 `[&>*]:bg-*` 塗到框圖層
 * @param {{ top?: number, area?: number, ring?: boolean, extra?: number, painted?: boolean }} row
 */
export function judgeOwnAfter({ top, area, ring, extra, painted }) {
  if (!area) return ['使用端自己的 after::沒量到(夾具沒畫出來),儀器失效不算通過']
  const bad = []
  if (top !== area - 4) bad.push(`使用端自己的 after::寫貼底的 4px 色條離頂端 ${top}px(捲動區高 ${area},要 ${area - 4})—— 框圖層又佔了 Root 的 ::after(scroll-area.tsx)`)
  if (!ring) bad.push('使用端自己的 after::鍵盤聚焦時框圖層沒有畫')
  if (painted) bad.push('使用端寫 [&>*]:bg-* 時,聚焦的框圖層被塗滿、蓋住整塊內容(scroll-area.tsx:外面那層要是 `contents`)')
  if (extra) bad.push(`沒有焦點時 Root 裡就有框圖層 ${extra} 個(scroll-area.tsx:只在 Viewport 有焦點時放)`)
  return bad
}
const OWN_AFTER_TABLE = [
  ['修前形狀:貼底的色條跑到頂端', { top: 0, area: 160, ring: true, extra: 0 }, false],
  ['聚焦時框圖層沒畫', { top: 156, area: 160, ring: false, extra: 0 }, false],
  ['沒有焦點時就多一個元素', { top: 156, area: 160, ring: true, extra: 1 }, false],
  ['聚焦時框圖層被塗滿、蓋住內容', { top: 156, area: 160, ring: true, extra: 0, painted: true }, false],
  ['沒量到 = 紅', {}, false],
  ['正確', { top: 156, area: 160, ring: true, extra: 0 }, true],
]

function selftest() {
  let fail = 0
  for (const [name, cases, wantPass] of RING_SELFTEST_TABLE) {
    const pass = judgeRing(cases).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(框)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, row, wantPass] of OWN_BOX_TABLE) {
    const pass = judgeOwnBox(row).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(佔位)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, row, wantPass] of FOCUS_LAYER_TABLE) {
    const pass = judgeFocusLayers(row).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(聚焦疊放)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, row, wantPass] of OWN_AFTER_TABLE) {
    const pass = judgeOwnAfter(row).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(自己的 after:)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, cases, wantPass] of SELFTEST_TABLE) {
    const pass = judge(cases).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  return fail
}

if (process.argv.includes('--selftest')) {
  const f = selftest()
  console.log(f ? `\n✗ selftest ${f} 格不符` : '\n✓ selftest 全部符合')
  process.exit(f ? 1 : 0)
}

const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { openStory, waitForDocsRender, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } = await import('../../lib/launch-browser.mjs')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
// 判定表先跑一次:判定本身失效就不用開瀏覽器
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符,量具不可信'); process.exit(2) }
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: 1280, height: 800 } })
const VP = '[data-radix-scroll-area-viewport]'

/** 橫向那一對:教學表格欄不換行,三張表 2026-12-22 實量寬 525(給了名稱的那張)/ 780 / 572px → 手機寬 390 每張都放不下、1920 寬每張都放得下。
 *  範例的字改短改長會改這三個寬度;對不上時判定會說「視窗寬不對」,不會安靜地沒量到 */
const TABLE_PAGE = 'design-system-patterns-item-anatomy--icon-action-primitive-decision'
/** 同一頁的說明頁:這一則在說明頁裡的容器是 `#story--<id>`(它最後才畫,等它的捲動區出現才量) */
const TABLE_DOCS = 'design-system-patterns-item-anatomy--docs'
/** [名稱, story id, 放不下才對, 開之前要點的按鈕(沒有 = null), 其他:視窗寬 / 橫向 / 應全放得下 / 給了名稱的是第幾個、叫什麼 / 逐塊判兩面 / 說明頁] */
const STORIES = [
  ['對話框「開啟狀態」(短表單)', 'design-system-components-dialog-展示--open-snapshot', false, null],
  ['側邊面板「開啟狀態」', 'design-system-components-sheet-展示--open-snapshot', false, null],
  ['AgentPanel「新對話(空狀態)」', 'design-system-components-agentpanel-展示--new-conversation', false, null],
  ['FileViewer「不支援的檔案類型」', 'design-system-components-fileviewer-展示--fallback-unknown-type', false, '#storybook-root button'],
  ['對話框「長內容:開啟狀態」', 'design-system-components-dialog-展示--long-content-open', true, null],
  ['教學表格「圖示能不能點、用哪種按鈕」(視窗寬 390)', TABLE_PAGE, true, null, { width: 390, axis: 'x', named: { index: 0, label: '圖示動作 2 步決策樹(可橫向捲動)' } }],
  ['教學表格「圖示能不能點、用哪種按鈕」(視窗寬 1920)', TABLE_PAGE, false, null, { width: 1920, mustFit: true }],
  ['教學表格「圖示能不能點、用哪種按鈕」(視窗寬 1440)', TABLE_PAGE, false, null, { width: 1440, bothWays: true }],
  ['說明表格「ProgressBar 總覽」(視窗寬 390)', 'design-system-components-progressbar-設計規格--overview', true, null, { width: 390, axis: 'x', phone: true }],
  ['說明表格「Field 總覽」型別欄加起來超過 760(視窗寬 390)', 'design-system-components-field-設計規格--overview', true, null, { width: 390, axis: 'x', phone: true }],
  ['行事曆「近午夜的短事件」(視窗寬 390)', 'design-system-components-calendar-設計規格--late-night-short-events', true, null, { width: 390, axis: 'x', phone: true }],
  ['Item Anatomy 說明頁的教學表格(視窗寬 1440)', TABLE_DOCS, false, null, { width: 1440, bothWays: true, docs: true }],
]

const cases = []
for (const [name, id, mustScroll, clickFirst, { width = 1280, docs = false, ...extra } = {}] of STORIES) {
  try {
    await pg.setViewportSize({ width, height: 800 })
    if (docs) {
      const url = `${sv.origin}/iframe.html?id=${id}&viewMode=docs`
      await pg.goto(url)
      await waitForDocsRender(pg, { docsId: id, label: name, url, notFound: sv.notFound })
      await pg.waitForSelector(`#story--${TABLE_PAGE} ${VP}`, { timeout: 30000 })
    } else await openStory(pg, `${sv.origin}/iframe.html?id=${id}&viewMode=story`, { waitFor: clickFirst ?? VP, settleFrames: 10, notFound: sv.notFound })
    if (clickFirst) {
      await pg.click(clickFirst)
      await pg.waitForSelector(VP, { timeout: 10000 })
    }
  } catch (e) {
    if (!(e instanceof StoryRenderInstrumentError) && !/Timeout/.test(String(e))) throw e
    console.error(`✗ INSTRUMENT-FAIL ${name}:${e.message}`); await br.close(); await sv.stop(); process.exit(1)
  }
  const r = await settleAfterInteraction(pg, { frames: 10 })
  if (!r.ok) { console.error(`✗ INSTRUMENT-FAIL ${name}:版面 ${r.framesWaited} 格內沒有靜止`); await br.close(); await sv.stop(); process.exit(1) }
  const viewports = await pg.evaluate((sel) => [...document.querySelectorAll(sel)].map((v) => ({
    tabindex: v.getAttribute('tabindex'), dy: v.scrollHeight - v.clientHeight, dx: v.scrollWidth - v.clientWidth, w: v.clientWidth,
    role: v.getAttribute('role'), label: v.getAttribute('aria-label'),
    rootLabel: v.parentElement.hasAttribute('role') ? null : v.parentElement.getAttribute('aria-label'),
  })), VP)
  // 手機寬另量兩件:整頁有沒有被撐寬、說明表格的格子有沒有被擠成窄條(6 字以上、寬 60px 以下、4 行以上)
  const phone = extra.phone ? await pg.evaluate(() => ({
    pageDx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    squeezed: [...document.querySelectorAll('#storybook-root .document-table :is(td, th)')].flatMap((e) => {
      const range = document.createRange(); range.selectNodeContents(e)
      const b = range.getBoundingClientRect(), text = e.textContent.trim()
      return text.length >= 6 && b.width < 60 && b.height / (parseFloat(getComputedStyle(e).lineHeight) || 20) >= 3.5 ? [`${text.slice(0, 8)} ${Math.round(b.width)}px`] : []
    }),
  })) : {}
  cases.push({ name, mustScroll, viewports, ...extra, ...phone })
  console.log(`  ${name}:${JSON.stringify(viewports)}`)
}

// (C)框畫出來:鍵盤互動後以程式聚焦(Chromium:最後一次互動是鍵盤 → 命中 :focus-visible;量具另驗),兩個主題各量一次。
// AppShell 主內容區是 tabIndex -1(跳到主內容、面板收起後的後備才聚焦),所以也用程式聚焦。
/** [名稱, story id, 受測元素] */
const RING_STORIES = [
  ['ScrollArea「橫向產品表」(捲動區裡放 DataTable)', 'design-system-components-scrollarea-展示--horizontal-product-table', `${VP}[tabindex="0"]`],
  ['對話框「長內容:開啟狀態」主體', 'design-system-components-dialog-展示--long-content-open', `${VP}[tabindex="0"]`],
  ['AppShell 主內容區(行事曆:側欄日期導覽)', 'design-system-components-calendar-展示--sidebar-date-navigator-and-sources', '#app-shell-main'],
  // SurfaceBody(2026-12-20,BL-510):放不下時使用端傳 tabIndex 0 的捲動層;列是 relative、壓在底緣,框(SurfaceBody 自己的 ::after)要畫在列上面
  ['SurfaceBody「內文捲動(焦點框量測)」', 'design-system-internal-patterns-overlay-surface--body-scroll-ring', '[data-slot="surface-body"][tabindex="0"]'],
]
const ringRows = []
await pg.setViewportSize({ width: 1280, height: 800 })
const settle = async () => (await settleAfterInteraction(pg, { frames: 6 })).ok
for (const [name, id, sel] of RING_STORIES) {
  try {
    await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor: sel, settleFrames: 10, notFound: sv.notFound })
  } catch (e) {
    if (!(e instanceof StoryRenderInstrumentError) && !/Timeout/.test(String(e))) throw e
    console.error(`✗ INSTRUMENT-FAIL ${name}:${e.message}`); await br.close(); await sv.stop(); process.exit(1)
  }
  for (const theme of ['light', 'dark']) {
    await pg.evaluate((t) => { document.documentElement.dataset.theme = t }, theme)
    await pg.keyboard.press('Shift')
    await pg.evaluate((s) => { const el = document.querySelector(s); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); el.focus({ preventScroll: true }) }, sel)
    const r = await ringEdgeGaps(pg, { selector: sel, settle })
    ringRows.push({ name: `${name}(${theme === 'light' ? '淺色' : '深色'})`, ...r })
    console.log(`  框 ${name} ${theme}:${r.instrument.length ? `量不到 ${r.instrument.join(';')}` : `沒畫出 ${r.total} 點${r.segs.length ? ' ' + r.segs.slice(0, 3).join(' / ') : ''}`}`)
    await pg.evaluate((s) => document.querySelector(s)?.blur(), sel)
  }
}
// (E)聚焦時的疊放與框:上一則範例還開著;按一下鍵盤再聚焦 = :focus-visible。放進去的按鈕與遮罩量完就拿掉
await pg.keyboard.press('Shift')
const focusLayers = await pg.evaluate(() => {
  const body = document.querySelector('[data-slot="surface-body"]')
  body?.focus()
  if (!body?.matches(':focus-visible')) return { focused: false }
  const shell = body.parentElement
  const ring = () => getComputedStyle(body, '::after').content !== 'none'
  const ringGiven = ring()
  const button = document.createElement('button')
  button.textContent = '儲存'
  button.style.cssText = 'position: relative; z-index: 1; flex: none'
  body.after(button)
  const mask = document.createElement('div')
  mask.style.cssText = 'position: fixed; inset: 0; z-index: 50'
  body.append(mask)
  const r = button.getBoundingClientRect()
  const maskOver = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === mask
  button.remove()
  mask.remove()
  shell.style.setProperty('--surface-inner-radius', 'initial')
  const ringBare = ring()
  shell.style.removeProperty('--surface-inner-radius')
  return { focused: true, maskOver, ringGiven, ringBare }
})
console.log(`  聚焦疊放 SurfaceBody:${JSON.stringify(focusLayers)}`)
// (D)SurfaceBody 自己佔多大由它自己決定:上一則範例還開著,把 body 收起來(行內 display: none,等同使用端寫 hidden),看外殼裡誰還佔高
const ownBox = await pg.evaluate(() => {
  const body = document.querySelector('[data-slot="surface-body"]')
  const header = document.querySelector('[data-slot="surface-header"]')
  const shell = header?.parentElement
  if (!body || !shell?.contains(body)) return { before: null, left: [] }
  const before = body.getBoundingClientRect().height
  body.style.display = 'none'
  const left = [...shell.children].filter((e) => e !== header && e !== body).map((e) => ({ tag: e.tagName.toLowerCase(), h: Math.round(e.getBoundingClientRect().height) }))
  return { before, left }
})
console.log(`  佔位 SurfaceBody:收起前 ${ownBox.before}px,收起後外殼裡其他東西 ${JSON.stringify(ownBox.left)}`)
// (F)使用端自己寫 `after:`:直接用元件原始碼畫,範例裡沒有這種寫法
const { bundleDsHarness, compileDsCss } = await import('../../lib/ds-source-harness.mjs')
const AFTER_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
const rows = <div style={{ height: 600 }}><p>任務</p></div>
createRoot(document.getElementById('root')!).render(<ScrollArea data-bar="" className="h-40 after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-error [&>*]:bg-surface">{rows}</ScrollArea>)`
const [afterCode, afterCss] = await Promise.all([bundleDsHarness({ root: process.cwd(), harness: AFTER_HARNESS, harnessName: 'own-after.tsx' }), compileDsCss({ root: process.cwd(), extraSources: [AFTER_HARNESS] })])
await pg.setContent('<!doctype html><html><body><div id="root"></div></body></html>')
await pg.addStyleTag({ content: afterCss }); await pg.addScriptTag({ content: afterCode })
await pg.waitForSelector(`[data-bar] > ${VP}[tabindex="0"]`, { timeout: 10000 }).catch(() => {})
await pg.keyboard.press('Shift')
const rest = await pg.evaluate((vp) => {
  const bar = document.querySelector('[data-bar]')
  if (!bar?.querySelector(vp)) return {}
  const out = { top: parseFloat(getComputedStyle(bar, '::after').top), area: bar.clientHeight, extra: bar.querySelectorAll('[data-scroll-ring]').length }
  bar.querySelector(vp).focus()
  return out
}, VP)
await settle()
const ownAfter = { ...rest, ...await pg.evaluate(() => {
  const ring = document.querySelector('[data-scroll-ring]'), drawn = !!ring && ring.getClientRects().length > 0, s = ring && getComputedStyle(ring)
  // 從框圖層往外到 Root:有盒子、又有底色的 = 塗在內容上面
  let painted = false
  for (let e = ring; e && !e.matches('[data-bar]'); e = e.parentElement) painted ||= e.getClientRects().length > 0 && getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)'
  return { ring: drawn && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0, painted }
}) }
console.log(`  使用端自己的 after::${JSON.stringify(ownAfter)}`)
await br.close(); await sv.stop()
if (ringRows.some((r) => r.instrument?.length)) console.error('✗ INSTRUMENT-FAIL 焦點框有量不到的(見上)')
const bad = [...judge(cases), ...judgeRing(ringRows), ...judgeFocusLayers({ name: 'SurfaceBody「內文捲動(焦點框量測)」', ...focusLayers }), ...judgeOwnBox({ name: 'SurfaceBody「內文捲動(焦點框量測)」', ...ownBox }), ...judgeOwnAfter(ownAfter)]
for (const b of bad) console.log(`✗ ${b}`)
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : `\n✓ 全部通過(${cases.length} 則範例:放得下的不是 Tab 停點、放不下的是;${ringRows.length} 個焦點框四邊都畫出來;SurfaceBody 聚焦時不改變疊放、收起來就不佔位)`)
process.exit(bad.length ? 1 : 0)
