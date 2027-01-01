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
//   P. 窄視窗(500):放不下時只有捲動區自己捲 —— 整頁不被撐寬,說明表格的文字也不先被擠成一行三四個字的窄條(typography.spec.md「表格至少這麼寬」)。
//   R. 窄視窗(500)的自動「文件」頁:參數表右上角的還原圖示不壓到表頭最後一格的字(BL-1054;.storybook/docs-page.css)。只比兩個框有沒有重疊。
// @font-independent: R 只判圖示跟字有沒有重疊,圖示整顆在表格上面那一行、跟字寬無關。窄視窗那幾格的 Range 只取說明表格一格文字的框,判的是「窄於 60px 又折成 4 行以上」;會這樣只因為欄被擠窄,欄寬由表格規則給(整張照內容寬排、最後一欄至少 160),換字型只差幾 px,不會把沒被擠的格子變成又窄又多行(BL-276)
//   N. 名稱(BL-781):傳給 ScrollArea 的 aria-label 跟 role="region" 一起掛在捲得動的 viewport 上;放得下時兩者都不掛;名稱不落在沒有角色的根層。
//      指名量「第幾個捲動區、叫什麼」:那一頁三張表只有第 1 張給了名稱,在 700 寬就放得下(2026-12-22 PR #201:別張表捲得動、沒給名稱,
//      被當成「名稱不見了」);受測的那一個在這個寬度放得下 = 視窗寬不對、沒量到,跟「名稱不見了」分開講。
// 修前(0.1.0-beta.157):viewport 一律 tabindex="0" → A 在四則範例都紅(對照組實跑紀錄見 BL-042 的 commit 訊息)。
//   C. 框畫出來(BL-510,2026-12-16):捲動區(ScrollArea viewport、AppShell 主內容區)鍵盤聚焦後,焦點框四邊每一點都真的畫在畫面上
//      (lib/ring-edge-probe.mjs:`--ring` 換洋紅、沿四邊逐點判)。修前:捲動區裡放 DataTable 時,有定位的格 / 表頭畫在 Viewport 的 outline
//      上面,淺色整圈被蓋(0 點畫出)、深色頂邊與左緣缺段;0.1.0-beta.167 main 上 AppShell 主內容區底邊也被有定位的字蓋掉幾段。
//
//   F. 使用端在 ScrollArea 上自己寫 `after:` 時照寫的位置畫(2026-12-25):底下一條 4px 的色條要貼底,不會被我們的框圖層的 `inset-0` 釘到頂端;
//      鍵盤聚焦時框圖層照樣畫;沒有焦點時 Root 裡不多一個元素(會改到使用端 `[&>*]`、`last:` 選到的東西);使用端寫 `[&>*]:bg-*`、`[&_span]:bg-*` 時,聚焦的那段時間內容不被塗滿的框圖層蓋住。0.1.0-beta.167 沒有框圖層,本來就對。
//
//   G. 鍵盤聚焦時只看得到一圈框(2026-12-25):框圖層跟 Viewport 同一個位置、同一個大小 —— ScrollArea 沒有內距、有內距(class / 行內)、有貼底線、
//      內容有底色、使用端寫 `[&>*]:p-*`、`[&_span]:p-*` 都一樣。Viewport 自己的框就是 0.1.0-beta.167 的那一圈。
//
//   H. SurfaceBody(2026-12-26 BL-1126):聚焦、捲到一半時四邊每一點都畫在有定位的列上面 —— 有定位的外殼、沒有定位的外殼、Popover、使用端自己寫了
//      `after:`;沒有焦點時不多一個元素,聚焦前後版面不動;外面隔著另一個捲動區、使用端把內文縮放時不放框(會畫到標題列上、會看到兩圈)。
//
//   I. 整塊藏起來再切回來(BL-1373):切回來畫完的第一格,`tabindex` 與名稱就跟藏之前一樣,不晚一格才掛回去。
//
//   K. 小浮層的內文(SurfaceBody,BL-1450):放不下、裡面又沒有可 Tab 的東西時,打開後按 Tab 停得到內文、按 End 捲得到底;
//      放得下、或裡面有可 Tab 的東西時不多一站;打開後裡面換了一批、換進來的之後又變高(內文自己的大小都不變)也跟著變;使用端明傳的 `tabIndex` 照傳的值。
//
//   L. 滑過開的卡(HoverCard,BL-1450):卡裡一律沒有 Tab 停點 —— 剛打開、按鈕晚到、外面重畫之後都一樣,放不下的 ScrollArea 與 SurfaceBody、頭像的名片都算;
//      同一張名片直接擺在頁上時,放不下的捲動區仍是停點。
//
//   M. 外殼不被程式捲走(2026-12-27):AppShell 主欄 / 右側面板、對話框、側邊面板、單獨的 ScrollArea 裡放一段定位在外層的隱藏文字(DataTable 的朗讀區就是這種),
//      表單必填沒填按送出 → 只有裡面的捲動區自己捲、欄位看得到;裁切的外層與整頁都留在 0。修前(`overflow-hidden`,程式捲得動)AppShell 往上 240px,頁首不見。
//   N. 內容裡的橫向捲軸(2026-12-27):使用端把 `<ScrollBar orientation="horizontal" />` 放在內容裡(直接放、包在 Fragment、包在別的元件裡、右到左、
//      捲動區裡還有捲動區)→ 捲軸貼在自己那一個外框的底邊與左右,直橫兩條同時在時讓開角落;直的橫的都捲到底也不動;焦點框仍畫在它上面。
//      修前(捲軸留在捲動盒裡、捲動盒是定位基準)橫捲 300px 捲軸就跟著左移 300px。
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
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「ScrollArea 本身有內距時,框圖層跟 Viewport 一樣退在內距裡,只看得到一圈」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceBody 「內文**真的放不下**(差 1px 以內當放得下)、**而且裡面沒有可 Tab 的東西**時,SurfaceBody 自己掛 `tabIndex={0}`,鍵盤停得到、捲得到底」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#Body overflow canonical(Dialog / Sheet 必用 ScrollArea) 「body 裡沒有可 Tab 的東西時它自己是 Tab 停點,不用另外補」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceBody 「放得下、或裡面已經有可 Tab 的東西時不掛 —— 短內容不是捲動區,不多一個 Tab 停點」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceBody 「內文有焦點時,在 SurfaceBody 前面放一個跟它同位置、同大小的框元素」
// @implements packages/design-system/src/components/HoverCard/hover-card.spec.md#A11y 預設 「量到放不下才補的捲動區、晚到的按鈕或連結,一出現就跟其他的一樣移出 Tab 順序」
// @implements packages/design-system/src/components/HoverCard/hover-card.spec.md#A11y 預設 「同一份內容直接擺在頁上(不是滑過開的卡)時照各自的規格,放不下的捲動區仍是停點」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「卡裡一律沒有 Tab 停點,由卡自己處理」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceBody 「放在滑過開的卡裡時一律不是停點,由卡自己移出 Tab 順序」
// @implements packages/design-system/src/tokens/typography/typography.spec.md#文件樣式(2026-12-22) 「視窗窄時表格照內容要的寬排,放不下在框裡捲」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#禁止自製控制項 「桌機視窗縮到最窄」
// @implements packages/design-system/src/components/AppShell/app-shell.spec.md#8. 水平捲動 「根節點連程式也捲不動」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#Orientation 「一律畫到最近那一個 ScrollArea 的外框上,跟內建的直向捲軸並排」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#邊界案例 「內容裡絕對定位的東西都由它框住、跟著內容捲,Root 裡沒有東西可以捲」
// @gate-contract
//   保證: (C)捲動區鍵盤聚焦時焦點框四邊每一點都畫在畫面上(量畫面,不讀 class);
//   保證: ScrollArea 的捲動區只有內容放不下(任一軸真的捲得動,scroll distance > 1px)時才是 Tab 停點 —— 放得下的對話框 / 側邊面板 /
//         AgentPanel 新對話 / FileViewer 不多一站;放不下的「長內容」對話框主體仍是停點(鍵盤捲得到)。量的是 viewport 的 tabindex 與捲動距離本身,不讀 class。
//   紅: 對照組 = 0.1.0-beta.157 建置(viewport 一律 tabindex=0):A 在四則範例都紅、各指名範例與 viewport(BL-042 commit dffbf398 訊息);
//       --selftest 判定表:修前形狀、放不下卻沒有停點兩格必紅,現況與 --selftest 兩面由夜間分道跑(scripts/lib/gate-selftest-meta.mjs)。
//       (C)對照組 = 0.1.0-beta.168 修前建置(Root 沒有框圖層):ScrollArea「橫向產品表」淺色 1772 點、深色 721 點沒畫出,各指名蓋在上面的表頭格;
//       --selftest 判定表另三格(被蓋、量不到、一則都沒量)必紅。
//       (F)對照組 = 框圖層用 Root 的 `::after` 畫的原始碼(0.1.0-beta.168 修前):貼底的色條跑到頂端(離頂端 0px),紅;--selftest 判定表五格必紅。
//       (N)對照組 = 捲軸留在捲動盒裡的原始碼(捲動盒是定位基準):捲到底時偏離外框,紅;--selftest 判定表四格必紅。
//       (M)對照組 = AppShell 根節點用 `overflow-hidden`、ScrollArea 捲動盒沒有 `relative` 的原始碼(0.1.0-beta.168 修前):AppShell、對話框、側邊面板、單獨的 ScrollArea 都被捲走,紅;--selftest 判定表五格必紅。
//       (G)對照組 = 框圖層直接貼 Root 內緣的原始碼(0.1.0-beta.168 修前):有內距的三格框比 Viewport 大一圈,紅;--selftest 判定表三格必紅。
//       (H)對照組 = 0.1.0-beta.168 沒有 BodyFocusRing 的原始碼:四種外殼的框都整圈沒畫出,紅;--selftest 判定表四格必紅。
//       (I)對照組 = 0.1.0-beta.168 修前的原始碼(藏著也量):切回來第一格沒有 tabindex、沒有名稱,紅;--selftest 判定表三格必紅。
//       (K)對照組 = 0.1.0-beta.168 修前的原始碼(SurfaceBody 不掛 tabIndex):該停的三格按 Tab 都停不到內文,紅;新來的不看、或換了一批時不重看 → 都是只有「照片載好變高」那格紅;--selftest 判定表五格必紅。
//       (L)對照組 = 0.1.0-beta.168 修前的 hover-card.tsx(只靠 Radix 在內容重畫時掃一次):捲動區三格剛打開就停得到、晚到的按鈕那格按鈕到了就停得到,紅;--selftest 判定表五格必紅。
//   綠: 修後建置必綠;量的是 DOM 的 tabindex 與 scrollHeight - clientHeight / scrollWidth - clientWidth(穩態值,不是時間取樣),每則先等被量的
//       viewport 出現(openStory)、等不到 = 儀器失效不算綠;本機與審查各自重跑多次結果相同,不是抽籤。

import { reportNotMeasured } from '../../lib/product-red-lines.mjs'
import { join } from 'node:path'
import { ringEdgeGaps } from '../../lib/ring-edge-probe.mjs'

/** 1px 以內當放得下(小數像素捨入),與 scroll-area.tsx useViewportOverflows 同一條 */
const SLACK = 1

/**
 * @param {{ name: string, mustScroll: boolean, axis?: 'x', mustFit?: boolean, named?: { index: number, label: string }, bothWays?: boolean, shrinks?: boolean, viewports: { tabindex: string|null, dy: number, dx: number, role?: string|null, label?: string|null, rootLabel?: string|null }[] }[]} cases
 * @returns {string[]} 不符的那幾條
 */
export function judge(cases) {
  const bad = []
  for (const c of cases) {
    // 跟著窄的示範(縮到放得下、不另外捲)本來就可以沒有捲動區,只判整頁寬
    if (!c.viewports.length && !c.shrinks) { bad.push(`${c.name}:量不到任何捲動區(範例改了?)`); continue }
    for (const [i, v] of c.viewports.entries()) {
      const scrolls = v.dy > SLACK || v.dx > SLACK
      if (v.tabindex === '0' && !scrolls) bad.push(`${c.name}:第 ${i + 1} 個捲動區放得下(縱 ${v.dy}px / 橫 ${v.dx}px)卻是 Tab 停點`)
      if (c.bothWays && scrolls && v.tabindex !== '0') bad.push(`${c.name}:第 ${i + 1} 個捲動區放不下(縱 ${v.dy}px / 橫 ${v.dx}px)卻不是 Tab 停點,鍵盤捲不到`)
      // axis x + mustFit:只判左右(行事曆的時間格本來就要上下捲)
      if (c.mustFit && (c.axis === 'x' ? v.dx > SLACK : scrolls)) bad.push(`${c.name}:第 ${i + 1} 個捲動區應放得下,量到縱 ${v.dy}px / 橫 ${v.dx}px(視窗寬不對,這一格沒量到「放得下」那一面)`)
      if (v.label && !v.role) bad.push(`${c.name}:第 ${i + 1} 個捲動區有名稱「${v.label}」卻沒有角色`)
      if (v.rootLabel) bad.push(`${c.name}:名稱「${v.rootLabel}」落在沒有角色的根層,鍵盤停的是 Viewport、念不到`)
      if (v.role === 'region' && !scrolls) bad.push(`${c.name}:第 ${i + 1} 個捲動區放得下卻標成具名區域`)
    }
    if (c.narrow) {
      if (!Number.isFinite(c.pageDx) || !Array.isArray(c.squeezed)) bad.push(`${c.name}:整頁寬或擠扁的格子沒量到`)
      else {
        if (c.pageDx > SLACK) bad.push(`${c.name}:整頁被撐寬 ${c.pageDx}px,應該只有捲動區自己捲`)
        if (c.clipped?.length) bad.push(`${c.name}:結構圖自己被壓窄、右邊切掉,捲到最右也看不到 —— ${c.clipped.slice(0, 3).join(' / ')}`)
        if (c.squeezed.length) bad.push(`${c.name}:文字被擠成窄條,應該先橫向捲 —— ${c.squeezed.slice(0, 3).join(' / ')}`)
      }
    }
    if (c.axis === 'x' && c.mustScroll && !c.viewports.some((v) => v.dx > SLACK && v.tabindex === '0')) bad.push(`${c.name}:橫向放不下應是 Tab 停點,量到 ${JSON.stringify(c.viewports)}`)
    if (c.named) {
      const v = c.viewports[c.named.index]
      const which = `${c.name}:第 ${c.named.index + 1} 個捲動區(名稱「${c.named.label}」)`
      if (!v) bad.push(`${which}量不到(範例改了?)`)
      else if (!(v.dy > SLACK || v.dx > SLACK)) bad.push(`${which}在這個寬度放得下(橫 ${v.dx}px),這一格沒量到「捲得動時具名」那一面 —— 視窗寬不對,換更窄的寬`)
      else if (c.axis === 'x' && v.dy > SLACK) bad.push(`${which}只該橫向捲,上下也多出 ${v.dy}px(裡面的字被壓到折行)`)
      else if (v.role !== 'region' || v.label !== c.named.label) bad.push(`${which}捲得動時應是具名區域,量到 role=${v.role ?? '沒有'}、名稱=${v.label ?? '沒有'}`)
    }
    if (c.mustScroll && !c.viewports.some((v) => (v.dy > SLACK || v.dx > SLACK) && v.tabindex === '0')) {
      bad.push(`${c.name}:長內容應捲得動且是 Tab 停點,量到 ${JSON.stringify(c.viewports)}`)
    }
  }
  return bad
}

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
  ['窄視窗:說明欄先被擠成窄條(修前形狀)', [{ name: '說明表格(500)', mustScroll: true, axis: 'x', narrow: true, pageDx: 0, squeezed: ['設定最小、初始 52px'], viewports: [{ tabindex: '0', dy: 0, dx: 60 }] }], false],
  ['窄視窗:整頁被撐寬', [{ name: '行事曆(500)', mustScroll: true, axis: 'x', narrow: true, pageDx: 10, squeezed: [], viewports: [{ tabindex: '0', dy: 0, dx: 60 }] }], false],
  ['窄視窗:整頁寬沒量到 = 紅', [{ name: '說明表格(500)', mustScroll: true, axis: 'x', narrow: true, viewports: [{ tabindex: '0', dy: 0, dx: 60 }] }], false],
  ['窄視窗:結構圖沒包進捲動區,只有上面的切換捲得動(BL-1303 修前形狀)', [{ name: '下拉選單「元件檢閱器」(500)', mustScroll: true, axis: 'x', narrow: true, pageDx: 0, squeezed: [], named: { index: 1, label: '尺寸示意圖' }, viewports: [{ tabindex: '0', dy: 0, dx: 91, role: 'region', label: '檢閱器的切換' }] }], false],
  ['窄視窗:結構圖旁的高度標註被壓到折行,上下也捲得動', [{ name: '下拉選單「元件檢閱器」(500)', mustScroll: true, axis: 'x', narrow: true, pageDx: 0, squeezed: [], named: { index: 0, label: '尺寸示意圖' }, viewports: [{ tabindex: '0', dy: 10, dx: 181, role: 'region', label: '尺寸示意圖' }] }], false],
  ['窄視窗:包進捲動區了,結構圖自己還是被壓窄切掉(BL-1303)', [{ name: 'Item Anatomy「檢閱器」(500)', mustScroll: true, axis: 'x', narrow: true, pageDx: 0, squeezed: [], clipped: ['453px 裝 489px'], viewports: [{ tabindex: '0', dy: 0, dx: 250, role: 'region', label: '結構圖' }] }], false],
  ['正確:窄視窗只有捲動區自己捲', [{ name: '說明表格(500)', mustScroll: true, axis: 'x', narrow: true, pageDx: 0, squeezed: [], viewports: [{ tabindex: '0', dy: 0, dx: 400 }] }], true],
  ['窄視窗:跟著窄的示範把整頁撐寬(BL-1274 修前)', [{ name: '分頁「預設」(500)', mustScroll: false, narrow: true, shrinks: true, pageDx: 226, squeezed: [], viewports: [] }], false],
  ['正確:跟著窄的示範沒有捲動區、整頁沒被撐寬', [{ name: '分頁「預設」(500)', mustScroll: false, narrow: true, shrinks: true, pageDx: 0, squeezed: [], viewports: [] }], true],
  ['桌機窄視窗:工具列還能收,整塊卻先左右捲(範例最小寬太大)', [{ name: '行事曆(500)', mustScroll: false, axis: 'x', mustFit: true, viewports: [{ tabindex: '0', dy: 0, dx: 12 }, { tabindex: null, dy: 756, dx: 0 }] }], false],
  ['正確:桌機窄視窗放得下,只有時間格上下捲', [{ name: '行事曆(500)', mustScroll: false, axis: 'x', mustFit: true, viewports: [{ tabindex: null, dy: 0, dx: 0 }, { tabindex: null, dy: 756, dx: 0 }] }], true],
  ['1px 捨入當放得下', [{ name: '對話框', mustScroll: false, viewports: [{ tabindex: null, dy: 1, dx: 0 }] }], true],
]

/** (R)還原圖示與表頭的字:m = { icon, text }(各 { left, right, top, bottom });量不到 = 紅 */
export function judgeReset(m) {
  if (!m?.icon || !m?.text) return ['參數表的還原圖示:量不到圖示或表頭的字(Storybook 換了結構?)']
  const w = Math.min(m.icon.right, m.text.right) - Math.max(m.icon.left, m.text.left), h = Math.min(m.icon.bottom, m.text.bottom) - Math.max(m.icon.top, m.text.top)
  return w > 0 && h > 0 ? [`參數表的還原圖示:窄視窗壓到「Control」${Math.round(w)}px 寬、${Math.round(h)}px 高`] : []
}
const RESET_TABLE = [
  ['還原圖示:修前形狀(壓到字)', { icon: { left: 319, right: 333, top: 40, bottom: 54 }, text: { left: 291, right: 339, top: 38, bottom: 58 } }, false],
  ['還原圖示:在表格上面一行', { icon: { left: 319, right: 333, top: 7, bottom: 21 }, text: { left: 291, right: 339, top: 38, bottom: 58 } }, true],
  ['還原圖示:量不到 = 紅', { icon: null, text: null }, false],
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
  if (painted) bad.push('使用端寫 [&>*]:bg-*、[&_span]:bg-* 時,聚焦的框圖層被塗滿、蓋住整塊內容(scroll-area.tsx:外面那層要是 `contents`,裡面兩層 `bg-transparent!`)')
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

/**
 * (G)框圖層與 Viewport 同一個位置、同一個大小。`d` = 上右下左各差幾 px;量不到 = 紅。
 * @param {{ name: string, d?: number[] }[]} rows
 */
export function judgeOneRing(rows) {
  if (!rows.length) return ['一圈框:一格都沒量到,儀器失效不算通過']
  return rows.flatMap(({ name, d }) => !d ? [`一圈框「${name}」:聚焦時量不到框圖層或 Viewport`]
    : d.some((n) => Math.abs(n) > 0.5) ? [`一圈框「${name}」:框圖層跟 Viewport 差 ${d.join(' / ')}px(上右下左),會看到兩圈(scroll-area.tsx)`] : [])
}
const ONE_RING_TABLE = [
  ['修前形狀:有內距時框圖層貼外框內緣', [{ name: '有內距', d: [-24, 24, 24, -24] }], false],
  ['量不到 = 紅', [{ name: '有內距' }], false],
  ['一格都沒量 = 紅', [], false],
  ['正確', [{ name: '有內距', d: [0, 0, 0, 0] }], true],
]

/**
 * (H)SurfaceBody 的框元素:`rest` = 沒有焦點時的框元素數、`shown` = 聚焦時畫出來的數、`moved` = 聚焦前後版面有沒有動、`none` = 這一格不該有框
 * @param {{ name: string, rest?: number, shown?: number, moved?: boolean, none?: boolean }[]} rows
 */
export function judgeSurfaceRing(rows) {
  if (!rows.length) return ['SurfaceBody 的框:一格都沒量到,儀器失效不算通過']
  return rows.flatMap(({ name, rest, shown, moved, none }) => rest === undefined ? [`SurfaceBody「${name}」:沒量到,儀器失效不算通過`] : [
    rest > 0 && `SurfaceBody「${name}」:沒有焦點時就有框元素 ${rest} 個(會改到使用端 [&>*]、first: 選到的東西)`,
    moved && `SurfaceBody「${name}」:聚焦之後版面動了`,
    shown !== (none ? 0 : 1) && `SurfaceBody「${name}」:聚焦時框元素畫了 ${shown} 個(應 ${none ? 0 : 1})`,
  ].filter(Boolean))
}
const SURFACE_RING_TABLE = [
  ['修前形狀:沒有框元素', [{ name: 'Popover', rest: 0, shown: 0, moved: false }], false],
  ['沒有焦點時就多一個元素', [{ name: 'Popover', rest: 1, shown: 1, moved: false }], false],
  ['聚焦之後版面動了', [{ name: 'Popover', rest: 0, shown: 1, moved: true }], false],
  ['外面隔著捲動區還畫', [{ name: '隔著捲動區', rest: 0, shown: 1, moved: false, none: true }], false],
  ['沒量到 = 紅', [{ name: 'Popover' }], false],
  ['正確', [{ name: 'Popover', rest: 0, shown: 1, moved: false }, { name: '隔著捲動區', rest: 0, shown: 0, moved: false, none: true }], true],
]

/**
 * (I)藏起來再切回來。三個讀數都是 `tabindex / role / 名稱`:`before` = 藏之前、`hidden` = 真的藏住了、`first` = 切回來畫完的第一格
 * @param {{ before?: string, hidden?: boolean, first?: string }} m
 */
export function judgeReshow({ before, hidden, first }) {
  if (!hidden || before !== '0 / region / 任務清單') return [`藏起來再切回來:沒量到(藏之前 ${before}、藏住 ${hidden}),儀器失效不算通過`]
  return first === before ? [] : [`藏起來再切回來:第一格是「${first}」,應跟藏之前一樣「${before}」(scroll-area.tsx useViewportOverflows:藏著時不量)`]
}
const RESHOW_TABLE = [
  ['修前形狀:第一格不是停點、沒有名稱', { before: '0 / region / 任務清單', hidden: true, first: 'null / null / null' }, false],
  ['沒真的藏住 = 紅', { before: '0 / region / 任務清單', hidden: false, first: '0 / region / 任務清單' }, false],
  ['沒量到 = 紅', {}, false],
  ['正確', { before: '0 / region / 任務清單', hidden: true, first: '0 / region / 任務清單' }, true],
]

/**
 * (K)小浮層的內文是不是 Tab 停點。`dy` = 還有多少捲不到、`stop` = 內文的 tabindex、`want` = 應該是停點、`tabbed` = 打開後按 Tab 停得到內文、`bottom` = 停到之後按 End 捲到底
 * @param {{ name: string, want?: boolean, dy?: number, stop?: string | null, tabbed?: boolean, bottom?: boolean }[]} rows
 */
export function judgeSurfaceStop(rows) {
  if (!rows.length) return ['小浮層的內文:一格都沒量到,儀器失效不算通過']
  return rows.flatMap(({ name, want, dy, stop, tabbed, bottom }) => dy === undefined || (want && dy <= SLACK) ? [`小浮層「${name}」:沒量到(捲動距離 ${dy}),儀器失效不算通過`]
    : want && !(tabbed && bottom) ? [`小浮層「${name}」:內文還有 ${dy}px 捲不到,按 Tab ${tabbed ? '停得到、按 End 卻捲不到底' : '停不到內文'}(overlay-surface.tsx useScrollStop)`]
    : !want && stop === '0' ? [`小浮層「${name}」:內文不該是 Tab 停點卻掛了 tabindex 0`] : [])
}
const SURFACE_STOP_TABLE = [
  ['修前形狀:放不下卻停不到', [{ name: '只有長文字', want: true, dy: 740, stop: null, tabbed: false, bottom: false }], false],
  ['停得到卻捲不動', [{ name: '只有長文字', want: true, dy: 740, stop: '0', tabbed: true, bottom: false }], false],
  ['放得下卻多一站', [{ name: '短文字', want: false, dy: 0, stop: '0' }], false],
  ['該放不下的那格放得下 = 沒量到', [{ name: '只有長文字', want: true, dy: 0, stop: null, tabbed: false }], false],
  ['一格都沒量 = 紅', [], false],
  ['正確', [{ name: '只有長文字', want: true, dy: 740, stop: '0', tabbed: true, bottom: true }, { name: '短文字', want: false, dy: 0, stop: null }], true],
]

/**
 * (L)滑過開的卡裡沒有 Tab 停點。`has` = 那一刻卡裡有幾個「不處理就會是停點」的東西(捲得動的區域、按鈕、連結)、`stops` = 其中真的停得到的;
 * `page` = 直接擺在頁上的那一格:捲動區要是停點
 * @param {{ name: string, page?: boolean, reads?: { when: string, has: number, stops: string[], scroller?: string | null }[] }[]} rows
 */
export function judgeHoverStops(rows) {
  if (!rows.length) return ['滑過開的卡:一格都沒量到,儀器失效不算通過']
  return rows.flatMap(({ name, page, reads }) => !reads?.length || reads.some((r) => !r.has) ? [`「${name}」:卡沒打開、或裡面沒有東西可以停(${JSON.stringify(reads ?? null)}),儀器失效不算通過`]
    : reads.flatMap(({ when, stops, scroller }) => page ? (scroller === '0' ? [] : [`「${name}」${when}:放不下的捲動區不是 Tab 停點(tabindex ${scroller ?? '沒有'}),鍵盤捲不到`])
      : stops.length ? [`滑過開的卡「${name}」${when}:裡面停得到 ${stops.join('、')}(hover-card.tsx useNoTabStops)`] : []))
}
const HOVER_STOP_TABLE = [
  ['修前形狀:剛打開停得到捲動區,重畫後停不到', [{ name: '頭像的名片', reads: [{ when: '剛打開', has: 5, stops: ['捲動區'] }, { when: '外面重畫後', has: 5, stops: [] }] }], false],
  ['修前形狀:晚到的按鈕停得到', [{ name: '晚到的按鈕', reads: [{ when: '按鈕到了', has: 1, stops: ['邀請加入'] }] }], false],
  ['連頁上那一張的捲動區也拿掉', [{ name: '直接擺在頁上的名片', page: true, reads: [{ when: '擺好', has: 5, stops: ['傳訊息'], scroller: '-1' }] }], false],
  ['卡沒打開 = 紅', [{ name: '頭像的名片', reads: [{ when: '剛打開', has: 0, stops: [] }] }], false],
  ['一格都沒量 = 紅', [], false],
  ['正確', [{ name: '頭像的名片', reads: [{ when: '剛打開', has: 5, stops: [] }] }, { name: '直接擺在頁上的名片', page: true, reads: [{ when: '擺好', has: 5, stops: ['捲動區', '傳訊息'], scroller: '0' }] }], true],
]
/**
 * 外殼不被程式捲走(M):送出後欄位要看得到、隱藏文字真的超出外層(不然量不到),外層與整頁一格都不能動。
 * @param {Array<{name:string, over?:number, seen?:boolean, moved?:string[]}>} rows
 */
export function judgeShellStill(rows) {
  if (!rows.length) return ['外殼不被捲走:一格都沒量到,儀器失效不算通過']
  return rows.flatMap(({ name, over, seen, moved }) => !(over > 1) ? [`外殼「${name}」:裡面沒有東西超出外層(${over ?? '沒開起來'}),量不到會不會被捲走`]
    : [...(seen ? [] : [`外殼「${name}」:送出後看不到沒填的欄位`]), ...(moved.length ? [`外殼「${name}」:送出後外層被捲走 ${moved.join('、')} —— ScrollArea 的捲動盒要 relative(scroll-area.tsx);AppShell 根節點用 overflow-clip,不用 overflow-hidden(app-shell.tsx)`] : [])])
}
const SHELL_STILL_TABLE = [
  ['修前形狀:外殼被捲走', [{ name: 'AppShell 主欄', over: 469, seen: true, moved: ['240px'] }], false],
  ['看不到沒填的欄位', [{ name: 'AppShell 主欄', over: 469, seen: false, moved: [] }], false],
  ['沒有東西超出外層 = 沒量到', [{ name: 'AppShell 主欄', over: 0, seen: true, moved: [] }], false],
  ['沒開起來 = 紅', [{ name: '對話框' }], false],
  ['一格都沒量 = 紅', [], false],
  ['正確', [{ name: 'AppShell 主欄', over: 469, seen: true, moved: [] }], true],
]
/**
 * 內容裡的橫向捲軸(N):`reads` = 剛開始與直橫都捲到底各量一次,`off` = 捲軸跟應該在的位置(外框底邊、左右,直捲軸那一側讓開它的寬)差幾 px。
 * @param {Array<{name:string, reads?:Array<{scrolled:number, off?:number[]}>}>} rows
 */
export function judgeContentBar(rows) {
  if (!rows.length) return ['內容裡的橫向捲軸:一格都沒量到,儀器失效不算通過']
  return rows.flatMap(({ name, reads = [] }) => {
    if (reads.length < 2 || reads.some((r) => !r.off) || !(reads.at(-1).scrolled > 1)) return [`橫向捲軸「${name}」:沒看到捲軸或沒捲到(${JSON.stringify(reads)}),儀器失效不算通過`]
    return reads.flatMap((r, i) => r.off.some((d) => Math.abs(d) > 1) ? [`橫向捲軸「${name}」${i ? '捲到底' : '剛開始'}沒貼在外框底邊(底、左、右差 ${r.off.join(' / ')}px)—— 捲軸要畫在外框裡、跟捲動盒並排(scroll-area.tsx ScrollBar)`] : [])
  })
}
const CONTENT_BAR_TABLE = [
  ['跟著內容捲走', [{ name: '直接放', reads: [{ scrolled: 0, off: [0, 0, 0] }, { scrolled: 300, off: [0, -300, -300] }] }], false],
  ['懸在半空', [{ name: '直接放', reads: [{ scrolled: 0, off: [-441, 0, 0] }, { scrolled: 300, off: [-441, 0, 0] }] }], false],
  ['沒看到捲軸', [{ name: '直接放', reads: [{ scrolled: 0 }, { scrolled: 300 }] }], false],
  ['一格都沒量 = 紅', [], false],
  ['正確', [{ name: '直接放', reads: [{ scrolled: 0, off: [0, 0, 0] }, { scrolled: 300, off: [0, 0, 0] }] }], true],
]

/** 量到一半打不開:已經量到的不對(還沒開始量的段不算) */
const redsBeforeStop = ({ cases, reset, ringRows }) => [...judge(cases), ...(reset ? judgeReset(reset) : []), ...(ringRows.length ? judgeRing(ringRows) : [])]
function selftest() {
  let fail = 0
  const fits = { name: '短表單', mustScroll: false, viewports: [{ tabindex: null, dy: 0, dx: 0 }] }
  for (const [name, soFar, want] of [
    ['什麼都還沒量', {}, 0], ['量到的都對', { cases: [fits] }, 0], ['已量到放得下卻是停點', { cases: [fits, { ...fits, viewports: [{ tabindex: '0', dy: 0, dx: 0 }] }] }, 1],
    ['已量到還原圖示壓到字', { reset: RESET_TABLE[0][1] }, 1], ['已量到焦點框沒畫出', { ringRows: RING_SELFTEST_TABLE[0][1] }, 1],
  ]) {
    const got = redsBeforeStop({ cases: [], reset: null, ringRows: [], ...soFar }).length
    if (got !== want) fail++
    console.log(`${got === want ? '✓' : '✗'} selftest(量到一半打不開)「${name}」→ 印 ${got} 項(應 ${want})`)
  }
  for (const [name, rows, wantPass] of CONTENT_BAR_TABLE) {
    const pass = judgeContentBar(rows).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(內容裡的橫向捲軸)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, rows, wantPass] of SHELL_STILL_TABLE) {
    const pass = judgeShellStill(rows).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(外殼不被捲走)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, rows, wantPass] of HOVER_STOP_TABLE) {
    const pass = judgeHoverStops(rows).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(滑過開的卡)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, rows, wantPass] of SURFACE_STOP_TABLE) {
    const pass = judgeSurfaceStop(rows).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(小浮層的內文)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, m, wantPass] of RESHOW_TABLE) {
    const pass = judgeReshow(m).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(藏起來再切回來)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, cases, wantPass] of RING_SELFTEST_TABLE) {
    const pass = judgeRing(cases).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(框)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, rows, wantPass] of ONE_RING_TABLE) {
    const pass = judgeOneRing(rows).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(一圈框)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, row, wantPass] of OWN_AFTER_TABLE) {
    const pass = judgeOwnAfter(row).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(自己的 after:)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, rows, wantPass] of SURFACE_RING_TABLE) {
    const pass = judgeSurfaceRing(rows).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(SurfaceBody 的框)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, m, wantPass] of RESET_TABLE) {
    const pass = judgeReset(m).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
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

/** 橫向那一對:教學表格欄不換行,三張表 2026-12-22 實量寬 525(給了名稱的那張)/ 780 / 572px → 窄視窗 500 每張都放不下、1920 寬每張都放得下。
 *  範例的字改短改長會改這三個寬度;對不上時判定會說「視窗寬不對」,不會安靜地沒量到 */
const TABLE_PAGE = 'design-system-patterns-item-anatomy--icon-action-primitive-decision'
/** 同一頁的說明頁:這一則在說明頁裡的容器是 `#story--<id>`(它最後才畫,等它的捲動區出現才量) */
const TABLE_DOCS = 'design-system-patterns-item-anatomy--docs'
/** [名稱, story id, 放不下才對, 開之前要點的按鈕(沒有 = null;好幾個照順序點), 其他:視窗寬 / 橫向 / 應全放得下 / 給了名稱的是第幾個、叫什麼 / 逐塊判兩面 / 說明頁 / 窄視窗(narrow)/ 跟著窄、不另外捲(shrinks)] */
const STORIES = [
  ['對話框「開啟狀態」(短表單)', 'design-system-components-dialog-展示--open-snapshot', false, null],
  ['側邊面板「開啟狀態」', 'design-system-components-sheet-展示--open-snapshot', false, null],
  ['AgentPanel「新對話(空狀態)」', 'design-system-components-agentpanel-展示--new-conversation', false, null],
  ['FileViewer「不支援的檔案類型」', 'design-system-components-fileviewer-展示--fallback-unknown-type', false, '#storybook-root button'],
  ['對話框「長內容:開啟狀態」', 'design-system-components-dialog-展示--long-content-open', true, null],
  ['教學表格「圖示能不能點、用哪種按鈕」(視窗寬 500)', TABLE_PAGE, true, null, { width: 500, axis: 'x', named: { index: 0, label: '圖示動作 2 步決策樹(可橫向捲動)' } }],
  ['教學表格「圖示能不能點、用哪種按鈕」(視窗寬 1920)', TABLE_PAGE, false, null, { width: 1920, mustFit: true }],
  ['教學表格「圖示能不能點、用哪種按鈕」(視窗寬 1440)', TABLE_PAGE, false, null, { width: 1440, bothWays: true }],
  ['說明表格「ProgressBar 總覽」(視窗寬 500)', 'design-system-components-progressbar-設計規格--overview', true, null, { width: 500, axis: 'x', narrow: true }],
  ['說明表格「Field 總覽」型別欄加起來超過 760(視窗寬 500)', 'design-system-components-field-設計規格--overview', true, null, { width: 500, axis: 'x', narrow: true }],
  ['行事曆「近午夜的短事件」(視窗寬 500)', 'design-system-components-calendar-設計規格--late-night-short-events', false, null, { width: 500, narrow: true, shrinks: true }],
  ['分頁「容器變窄時先收什麼」(視窗寬 500)', 'design-system-components-pagination-設計規格--narrow-ladder', true, null, { width: 500, axis: 'x', narrow: true }],
  ['單選清單「元件檢閱器」(視窗寬 500)', 'design-system-components-radiogroup-設計規格--inspector', false, null, { width: 500, narrow: true, shrinks: true }],
  // 視窗 500 就放得下的幾則(標 shrinks):只判整頁不被撐寬、圖沒被切。為更窄的寬度另外判的不留(ui-development.md「以桌機為準,不為手機另做」)
  // 指名的那幾則不等捲動區出現:沒包進捲動區是產品的錯,要判紅、不是儀器失效
  // 檢閱器的結構圖(BL-1303):指名「尺寸示意圖」那一塊捲得動 —— 內框會裁切,沒包進捲動區時右邊幾格看不到也捲不到。預設寬度剛好放得下的,先切到較寬的狀態再量
  ['可輸入下拉「元件檢閱器」的結構圖(視窗寬 500)', 'design-system-components-combobox-設計規格--inspector', true, null, { width: 500, axis: 'x', narrow: true, named: { index: 0, label: '尺寸示意圖' } }],
  ['下拉單選「元件檢閱器」的結構圖(視窗寬 500)', 'design-system-components-select-設計規格--inspector', true, null, { width: 500, axis: 'x', narrow: true, named: { index: 0, label: '尺寸示意圖' } }],
  ['下拉選單「元件檢閱器」的結構圖(視窗寬 500)', 'design-system-components-dropdownmenu-設計規格--inspector', true, null, { width: 500, axis: 'x', narrow: true, named: { index: 1, label: '尺寸示意圖' } }],
  ['選單列「元件檢閱器」的結構圖(視窗寬 500)', 'design-system-internal-menu-設計規格--inspector', true, null, { width: 500, axis: 'x', narrow: true, named: { index: 0, label: '尺寸示意圖' } }],
  ['按鈕「元件檢閱器」的結構圖(視窗寬 500)', 'design-system-components-button-設計規格--inspector', false, null, { width: 500, narrow: true, shrinks: true }],
  ['日期欄位「元件檢閱器」的結構圖(視窗寬 500)', 'design-system-components-datepicker-設計規格--inspector', true, ['[aria-label="Clearable"] [role=radio]:last-child'], { width: 500, axis: 'x', narrow: true, named: { index: 0, label: '尺寸示意圖' } }],
  ['標籤「元件檢閱器」的結構圖(視窗寬 500)', 'design-system-components-tag-設計規格--inspector', false, ['[aria-label="Size"] [role=radio]:last-child', '[aria-label="Icon"] [role=radio]:last-child', '[aria-label="Dismiss"] [role=radio]:last-child', '[aria-label="Solid"] [role=radio]:last-child'], { width: 500, narrow: true, shrinks: true }],
  // 768 寬時右側面板還在旁邊,圖比 500 寬更擠:在這個寬度量捲得動的那一面
  ['標籤「元件檢閱器」的結構圖(視窗寬 768)', 'design-system-components-tag-設計規格--inspector', true, ['[aria-label="Size"] [role=radio]:last-child', '[aria-label="Icon"] [role=radio]:last-child', '[aria-label="Dismiss"] [role=radio]:last-child', '[aria-label="Solid"] [role=radio]:last-child'], { width: 768, axis: 'x', narrow: true, named: { index: 0, label: '尺寸示意圖' } }],
  ['輸入欄位「元件檢閱器」的結構圖(視窗寬 500)', 'design-system-components-input-設計規格--inspector', false, ['[aria-label="startIcon"] [role=radio]:last-child', '[aria-label="loading"] [role=radio]:last-child'], { width: 500, narrow: true, shrinks: true }],
  ['數字欄位「元件檢閱器」的結構圖(視窗寬 500)', 'design-system-components-numberinput-設計規格--inspector', false, ['[aria-label="endAction"] [role=radio]:last-child'], { width: 500, narrow: true, shrinks: true }],
  // 桌機把視窗縮到最窄(500):工具列照規格收進「…」、表單跟著縮,都放得下 —— 範例外框的最小寬太大會先左右捲、切掉主按鈕
  ['行事曆「團隊行事曆」(視窗寬 500)', 'design-system-components-calendar-展示--team-week-view', false, null, { width: 500, axis: 'x', narrow: true, mustFit: true }],
  ['行事曆「工具列由產品自己組」(視窗寬 500)', 'design-system-components-calendar-展示--product-composed-toolbar', false, null, { width: 500, axis: 'x', narrow: true, mustFit: true }],
  ['行事曆「多個來源」(視窗寬 500)', 'design-system-components-calendar-展示--workspace-event-sources', false, null, { width: 500, axis: 'x', narrow: true, mustFit: true }],
  ['標題列「溢出機制」(視窗寬 500)', 'design-system-patterns-action-bar--overflow', true, null, { width: 500, axis: 'x', narrow: true }],
  ['Item Anatomy「檢閱器」(視窗寬 500)', 'design-system-patterns-item-anatomy--inspector', true, null, { width: 500, axis: 'x', narrow: true }],
  ['Item Anatomy「檢閱器」前綴與後綴都開(視窗寬 500)', 'design-system-patterns-item-anatomy--inspector', true, ['[aria-label="有無後綴"] [role=radio]:first-child'], { width: 500, axis: 'x', narrow: true }],
  // 中間寬度也量:整塊包進捲動區時,900 寬的右側面板會被擠出去(BL-1274)
  ['Item Anatomy「檢閱器」(視窗寬 768)', 'design-system-patterns-item-anatomy--inspector', false, null, { width: 768, narrow: true, mustFit: true }],
  ['Item Anatomy「檢閱器」(視窗寬 900)', 'design-system-patterns-item-anatomy--inspector', false, null, { width: 900, narrow: true, mustFit: true }],
  ['Item Anatomy「對齊容器」(視窗寬 500)', 'design-system-patterns-item-anatomy--alignment-threshold', true, null, { width: 500, axis: 'x', narrow: true }],
  ['樹「步驟引導」(視窗寬 500)', 'design-system-components-treeview-展示--stepper', false, null, { width: 500, axis: 'x', narrow: true, mustFit: true }],
  ['表格「選取 + 批次操作」:工具列收進「⋯」、不另外捲(視窗寬 500)', 'design-system-components-datatable-展示--with-bulk-actions', false, null, { width: 500, narrow: true, shrinks: true }],
  ['表格「專案排程全功能整合」:工具列收進「⋯」、不另外捲(視窗寬 500)', 'design-system-components-datatable-展示--roadmap-all-in-one', false, null, { width: 500, narrow: true, shrinks: true }],
  ['分頁「預設」(視窗寬 500)', 'design-system-components-tabs-展示--default', false, null, { width: 500, narrow: true, shrinks: true }],
  ['分頁「分頁旁的按鈕不切換分頁」(視窗寬 500)', 'design-system-components-tabs-展示--with-suffix', false, null, { width: 500, narrow: true, shrinks: true }],
  ['分頁「權限改變後換到可用的分頁」(視窗寬 500)', 'design-system-components-tabs-展示--permission-change', false, null, { width: 500, narrow: true, shrinks: true }],
  ['就地編輯「任務標題」(視窗寬 500)', 'design-system-components-inlineedit-展示--task-title', false, null, { width: 500, narrow: true, shrinks: true }],
  ['Item Anatomy「閱讀模式比較」(視窗寬 500)', 'design-system-patterns-item-anatomy--reading-modes', false, null, { width: 500, narrow: true, shrinks: true }],
  ['Item Anatomy「閱讀模式比較」(視窗寬 640)', 'design-system-patterns-item-anatomy--reading-modes', false, null, { width: 640, narrow: true, shrinks: true }],
  ['Item Anatomy「列後面的三個位置」(視窗寬 500)', 'design-system-patterns-item-anatomy--row-end-positions', false, null, { width: 500, narrow: true, shrinks: true }],
  ['Item Anatomy 說明頁的教學表格(視窗寬 1440)', TABLE_DOCS, false, null, { width: 1440, bothWays: true, docs: true }],
]

const cases = []
const ringRows = []
let reset = null
/** 打不開:先印前面已經量到的不對,再說沒量到 */
const stopNotMeasured = async (message) => {
  const code = reportNotMeasured(message, redsBeforeStop({ cases, reset, ringRows }))
  await br.close(); await sv.stop(); process.exit(code)
}
for (const [name, id, mustScroll, clickFirst, { width = 1280, docs = false, ...extra } = {}] of STORIES) {
  const clicks = [clickFirst ?? []].flat()
  try {
    await pg.setViewportSize({ width, height: 800 })
    if (docs) {
      const url = `${sv.origin}/iframe.html?id=${id}&viewMode=docs`
      await pg.goto(url)
      await waitForDocsRender(pg, { docsId: id, label: name, url, notFound: sv.notFound })
      await pg.waitForSelector(`#story--${TABLE_PAGE} ${VP}`, { timeout: 30000 })
    } else await openStory(pg, `${sv.origin}/iframe.html?id=${id}&viewMode=story`, { waitFor: clicks[0] ?? (extra.shrinks || extra.named ? '#storybook-root > *' : VP), settleFrames: 10, notFound: sv.notFound })
    if (clicks.length) {
      for (const c of clicks) await pg.click(c)
      if (!extra.named && !extra.shrinks) await pg.waitForSelector(VP, { timeout: 10000 })
    }
  } catch (e) {
    if (!(e instanceof StoryRenderInstrumentError) && !/Timeout/.test(String(e))) throw e
    await stopNotMeasured(`${name}:${e.message}`)
  }
  const r = await settleAfterInteraction(pg, { frames: 10 })
  if (!r.ok) await stopNotMeasured(`${name}:版面 ${r.framesWaited} 格內沒有靜止`)
  const viewports = await pg.evaluate((sel) => [...document.querySelectorAll(sel)].map((v) => ({
    tabindex: v.getAttribute('tabindex'), dy: v.scrollHeight - v.clientHeight, dx: v.scrollWidth - v.clientWidth, w: v.clientWidth,
    role: v.getAttribute('role'), label: v.getAttribute('aria-label'),
    rootLabel: v.parentElement.hasAttribute('role') ? null : v.parentElement.getAttribute('aria-label'),
  })), VP)
  // 窄視窗另量兩件:整頁有沒有被撐寬、說明表格的格子有沒有被擠成窄條(6 字以上、寬 60px 以下、4 行以上)
  const narrow = extra.narrow ? await pg.evaluate(() => ({
    pageDx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    // 結構圖的外框(行內樣式畫一圈 outline、自己會裁切)
    clipped: [...document.querySelectorAll('#storybook-root [style*="outline"]')].flatMap((e) => (/hidden|clip/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1 ? [`${e.clientWidth}px 裝 ${e.scrollWidth}px`] : [])),
    squeezed: [...document.querySelectorAll('#storybook-root .document-table :is(td, th)')].flatMap((e) => {
      const range = document.createRange(); range.selectNodeContents(e)
      const b = range.getBoundingClientRect(), text = e.textContent.trim()
      return text.length >= 6 && b.width < 60 && b.height / (parseFloat(getComputedStyle(e).lineHeight) || 20) >= 3.5 ? [`${text.slice(0, 8)} ${Math.round(b.width)}px`] : []
    }),
  })) : {}
  cases.push({ name, mustScroll, viewports, ...extra, ...narrow })
  console.log(`  ${name}:${JSON.stringify(viewports)}`)
}

// (C)框畫出來:鍵盤互動後以程式聚焦(Chromium:最後一次互動是鍵盤 → 命中 :focus-visible;量具另驗),兩個主題各量一次。
// AppShell 主內容區是 tabIndex -1(跳到主內容、面板收起後的後備才聚焦),所以也用程式聚焦。
/** [名稱, story id, 受測元素] */
const RING_STORIES = [
  ['ScrollArea「橫向產品表」(捲動區裡放 DataTable)', 'design-system-components-scrollarea-展示--horizontal-product-table', `${VP}[tabindex="0"]`],
  ['對話框「長內容:開啟狀態」主體', 'design-system-components-dialog-展示--long-content-open', `${VP}[tabindex="0"]`],
  ['AppShell 主內容區(行事曆:側欄日期導覽)', 'design-system-components-calendar-展示--sidebar-date-navigator-and-sources', '#app-shell-main'],
]
// (R)窄視窗的自動文件頁:還原圖示與表頭的字
await pg.setViewportSize({ width: 500, height: 800 })
const RESET_DOCS = 'design-system-components-pagination-展示--docs'
try {
  const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(RESET_DOCS)}&viewMode=docs`
  await pg.goto(url)
  await waitForDocsRender(pg, { docsId: RESET_DOCS, label: '參數表的還原圖示', url, notFound: sv.notFound })
  await pg.waitForSelector('.docblock-argstable thead th', { timeout: 30000 })
  await settleAfterInteraction(pg, { frames: 10 })
  reset = await pg.evaluate(() => {
    const table = document.querySelector('.docblock-argstable'), text = document.createRange()
    text.selectNodeContents([...table.querySelectorAll('thead th')].at(-1))
    const box = (r) => r && { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
    return { icon: box(table.parentElement.querySelector(':scope > div > button svg')?.getBoundingClientRect()), text: box(text.getBoundingClientRect()) }
  })
} catch (e) {
  if (!(e instanceof StoryRenderInstrumentError) && !/Timeout/.test(String(e))) throw e
  await stopNotMeasured(`參數表的還原圖示:${e.message}`)
}
console.log(`  還原圖示:${JSON.stringify(reset)}`)
await pg.setViewportSize({ width: 1280, height: 800 })
const settle = async () => (await settleAfterInteraction(pg, { frames: 6 })).ok
for (const [name, id, sel] of RING_STORIES) {
  try {
    await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor: sel, settleFrames: 10, notFound: sv.notFound })
  } catch (e) {
    if (!(e instanceof StoryRenderInstrumentError) && !/Timeout/.test(String(e))) throw e
    await stopNotMeasured(`${name}:${e.message}`)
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
// (F)使用端自己寫 `after:`、(G)一圈框:直接用元件原始碼畫,範例裡沒有這些寫法
// 每一段換一份全新的文件:只換內容時上一段的 React 還活著,它開著的提示會畫進這一段的 body,被當成要量的卡
const freshPage = async (html) => { await pg.goto('about:blank'); await pg.setContent(html) }
const { bundleDsHarness, compileDsCss } = await import('../../lib/ds-source-harness.mjs')
const AFTER_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
const rows = <div style={{ height: 600 }}><p>任務</p></div>
createRoot(document.getElementById('root')!).render(<ScrollArea data-bar="" className="h-40 after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-error [&>*]:bg-surface [&_span]:bg-surface">{rows}</ScrollArea>)
const filled = <div className="relative bg-secondary" style={{ height: 600 }}><p>任務</p></div>
const ONE_RING = [
  ['沒有內距', {}], ['有內距(class)', { className: 'p-6' }], ['有內距(行內,四邊不同)', { style: { padding: '8px 24px 16px 12px' } }],
  ['有內距,使用端寫 [&>*]:p-* 與 [&_span]:p-*', { className: 'p-6 [&>*]:p-2 [&_span]:p-1' }], ['貼底線', { className: 'border-b-4 border-error' }], ['貼底線 + 有內距', { className: 'border-b-4 border-error p-6' }],
]
createRoot(document.getElementById('rings')!).render(<>{ONE_RING.map(([name, { className = '', style }]: any) => <ScrollArea key={name} data-ring-case={name} className={'h-40 ' + className} style={style}>{filled}</ScrollArea>)}<div id="reshow"><ScrollArea aria-label="任務清單" className="h-40">{filled}</ScrollArea></div></>)`
const [afterCode, afterCss] = await Promise.all([bundleDsHarness({ root: process.cwd(), harness: AFTER_HARNESS, harnessName: 'own-after.tsx' }), compileDsCss({ root: process.cwd(), extraSources: [AFTER_HARNESS] })])
const SURFACE_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { SurfaceHeader, SurfaceBody, SurfaceFooter } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverTitle, PopoverBody } from '@/design-system/components/Popover/popover'
const rows = Array.from({ length: 30 }, (_, i) => <div key={i} className="relative -mx-[var(--layout-space-loose)] h-8 bg-secondary">任務 {i}</div>)
const body = { id: 'body', tabIndex: 0, role: 'region', 'aria-label': '任務清單' }
const shell = 'flex h-[280px] w-[360px] flex-col overflow-hidden rounded-lg border border-border bg-surface-raised'
const Shell = ({ className = '', bodyClass = '', footer = false }) => <div data-shell="" className={shell + ' ' + className}><SurfaceHeader>任務</SurfaceHeader><SurfaceBody {...body} className={bodyClass}>{rows}</SurfaceBody>{footer && <SurfaceFooter>共 30 筆</SurfaceFooter>}</div>
const CASES: any = {
  '有定位的外殼,後面接頁尾': <Shell className="relative" footer />,
  '沒有定位的外殼': <Shell />,
  'Popover': <Popover defaultOpen><PopoverTrigger asChild><button>開</button></PopoverTrigger><PopoverContent data-shell="" maxHeight={260}><PopoverHeader><PopoverTitle>任務</PopoverTitle></PopoverHeader><PopoverBody {...body}>{rows}</PopoverBody></PopoverContent></Popover>,
  '使用端自己寫了 after:': <Shell bodyClass="after:block after:h-1 after:bg-error" />,
  '使用端給了圓角': <Shell bodyClass="rounded-lg" />,
  '不該有框:使用端縮小內文': <Shell bodyClass="scale-95" />,
  '不該有框:外面隔著另一個捲動區': <div className="relative w-fit"><div className="h-[200px] overflow-auto"><div className="flex h-[320px] w-[340px] flex-col"><SurfaceHeader>任務</SurfaceHeader><SurfaceBody {...body}>{rows}</SurfaceBody></div></div></div>,
}
const text = Array.from({ length: 60 }, (_, i) => <p key={i}>第 {i + 1} 條</p>)
const Swap = () => { const [button, setButton] = React.useState(true); w.__swap = () => setButton(false); return <>{button && <button>前往說明</button>}{text}</> }
const Late = () => { const [step, setStep] = React.useState(0); w.__swap = () => setStep((n) => n + 1); return step === 0 ? <div key="wait">載入中</div> : <div key="photo" style={{ height: step === 1 ? 40 : 1500 }}>退貨包裝照片</div> }
const pop = (children: any, props = {}, height?: number) => <Popover><PopoverTrigger asChild><button id="trigger">退貨規則</button></PopoverTrigger><PopoverContent style={{ height }}><PopoverHeader><PopoverTitle>退貨規則</PopoverTitle></PopoverHeader><PopoverBody {...props}>{children}</PopoverBody></PopoverContent></Popover>
const w = window as any
const STOPS: any = { '只有長文字': [true, pop(text)], '打開後裡面的按鈕拿掉,只剩長文字': [true, pop(<Swap />)], '打開後換成照片、照片載好變高(定高 300)': [true, pop(<Late />, {}, 300)], '短文字': [false, pop(text.slice(0, 3))], '長文字裡有按鈕': [false, pop([...text, <button key="b">看全文</button>])], '使用端明傳 -1': [false, pop(text, { tabIndex: -1 })] }
w.__stops = Object.entries(STOPS).map(([name, [want]]: any) => ({ name, want }))
w.__mountStop = (name: string) => root.render(<div key={name}>{STOPS[name][1]}</div>)
w.__surfaces = Object.keys(CASES).map((name) => ({ name, none: name.startsWith('不該有框') }))
const root = createRoot(document.getElementById('root')!)
w.__mount = (name: string) => root.render(<div key={name} style={{ padding: 40 }}>{CASES[name]}</div>)`
// (L)滑過開的卡:內容是真的名片與捲動區;`__late` = 按鈕晚到、`__tick` = 外面重畫一次
const HOVER_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Avatar, ProfileCard, ProfileCardDefaultActions, ScrollArea, TooltipProvider } from '@/design-system/index'
import { HoverCard, HoverCardTrigger, HoverCardContent, HOVER_CARD_SURFACE_CLASS } from '@/design-system/components/HoverCard/hover-card'
import { SurfaceBody } from '@/design-system/patterns/overlay-surface/overlay-surface'
const w = window as any, f = () => {}
const card = (n: number) => <ProfileCard name="陳怡君" subtitle="設計｜E1｜1048217" status="online" statusMessage="本週在台北參加客戶工作坊" defaultFieldValues={{ id: 'E1', employeeNumber: '1048217' }} fields={Array.from({ length: n }, (_, i) => ({ label: '專案 ' + (i + 1), value: '會員中心改版' }))} actions={<ProfileCardDefaultActions onChat={f} onCall={f} />} onViewMore={f} />
const Late = () => { const [on, set] = React.useState(false); w.__late = () => flushSync(() => set(true)); return <div style={{ height: 80 }}>{on ? <button>邀請加入</button> : '載入中'}</div> }
const hover = (children: any) => <HoverCard openDelay={0}><HoverCardTrigger asChild><button>會員中心改版</button></HoverCardTrigger><HoverCardContent className={HOVER_CARD_SURFACE_CLASS}>{children}</HoverCardContent></HoverCard>
const text = Array.from({ length: 60 }, (_, i) => <p key={i}>第 {i + 1} 條</p>)
const CASES: any = {
  '頭像的名片': (n: number) => <Avatar alt="陳怡君" size={32} hoverCard={card(4 + n)} />,
  '放不下的 ScrollArea': (n: number) => hover(<ScrollArea className="min-h-0 flex-1">{text}{n}</ScrollArea>),
  '放不下的 SurfaceBody': (n: number) => hover(<SurfaceBody>{text}{n}</SurfaceBody>),
  '晚到的按鈕': () => hover(<Late />),
  '直接擺在頁上的名片': (n: number) => <div data-page="" style={{ display: 'flex', flexDirection: 'column', height: 140, width: 280 }}>{card(4 + n)}</div>,
}
w.__hovers = Object.keys(CASES)
const App = ({ name }: any) => { const [n, set] = React.useState(0); w.__tick = () => flushSync(() => set((x) => x + 1)); return <TooltipProvider><div style={{ padding: 24 }}>{CASES[name](n)}</div></TooltipProvider> }
const root = createRoot(document.getElementById('root')!)
w.__mountHover = (name: string) => { delete w.__late; root.render(<App key={name} name={name} />) }`
const [hoverCode, hoverCss] = await Promise.all([bundleDsHarness({ root: process.cwd(), harness: HOVER_HARNESS, harnessName: 'hover-stops.tsx' }), compileDsCss({ root: process.cwd(), extraSources: [HOVER_HARNESS] })])
const [surfaceCode, surfaceCss] = await Promise.all([bundleDsHarness({ root: process.cwd(), harness: SURFACE_HARNESS, harnessName: 'surface-ring.tsx' }), compileDsCss({ root: process.cwd(), extraSources: [SURFACE_HARNESS] })])
await freshPage('<!doctype html><html><body><div id="root"></div><div id="rings"></div></body></html>')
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
const oneRing = []
for (const name of await pg.evaluate(() => [...document.querySelectorAll('[data-ring-case]')].map((e) => e.dataset.ringCase))) {
  await pg.evaluate(([n, vp]) => document.querySelector(`[data-ring-case="${CSS.escape(n)}"] ${vp}`)?.focus(), [name, VP])
  await settle()
  oneRing.push(await pg.evaluate(([n, vp]) => {
    const area = document.querySelector(`[data-ring-case="${CSS.escape(n)}"]`)
    const r = area.querySelector('[data-scroll-ring]')?.getClientRects()[0], v = area.querySelector(`${vp}:focus-visible`)?.getBoundingClientRect()
    return r && v ? { name: n, d: [r.top - v.top, r.right - v.right, r.bottom - v.bottom, r.left - v.left] } : { name: n }
  }, [name, VP]))
}
console.log(`  一圈框:${JSON.stringify(oneRing)}`)
// (I)藏起來再切回來:直接改 DOM 的 display(不經 React),第一格 = 那一格畫完之後、下一格之前讀
await pg.waitForSelector(`#reshow ${VP}[tabindex="0"]`, { timeout: 10000 }).catch(() => {})
const reshow = await pg.evaluate(async (vp) => {
  const box = document.querySelector('#reshow'), v = box?.querySelector(vp)
  if (!v) return {}
  const read = () => ['tabindex', 'role', 'aria-label'].map((a) => v.getAttribute(a)).join(' / ')
  const painted = () => new Promise((done) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = done; c.port2.postMessage(0) }))
  const before = read()
  box.style.display = 'none'
  for (let i = 0; i < 4; i++) await painted()
  const hidden = v.getClientRects().length === 0
  box.style.display = ''
  await painted()
  return { before, hidden, first: read() }
}, VP)
console.log(`  藏起來再切回來:${JSON.stringify(reshow)}`)
// (H)SurfaceBody:每一格單獨掛(Popover 開著會搶焦點),捲到一半再聚焦
const surfaceRows = []
await freshPage('<!doctype html><html><body><div id="root"></div></body></html>')
await pg.addStyleTag({ content: surfaceCss + '*{animation-duration:0s!important}' }); await pg.addScriptTag({ content: surfaceCode })
for (const { name, none } of await pg.evaluate(() => window.__surfaces ?? [])) {
  await pg.evaluate((n) => window.__mount(n), name)
  await pg.waitForSelector('#body', { timeout: 10000 }).catch(() => {})
  await settle()
  const look = () => pg.evaluate(() => { const b = document.querySelector('#body'); return b && { boxes: [...document.querySelectorAll('[data-slot^="surface-"], [data-shell]')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join() }).join('|'), rings: [...document.querySelectorAll('[data-surface-ring]')].map((e) => e.getClientRects().length) } })
  await pg.evaluate(() => { document.activeElement?.blur(); const b = document.querySelector('#body'); if (b) b.scrollTop = 50 })
  await settle()
  const rest = await look()
  if (!rest) { surfaceRows.push({ name }); continue }
  await pg.keyboard.press('Shift')
  await pg.evaluate(() => document.querySelector('#body').focus({ preventScroll: true }))
  await settle()
  const now = await look()
  surfaceRows.push({ name, none, rest: rest.rings.length, shown: now.rings.filter(Boolean).length, moved: rest.boxes !== now.boxes })
  if (!none) ringRows.push({ name: `SurfaceBody「${name}」`, ...await ringEdgeGaps(pg, { selector: '#body', settle }) })
}
console.log(`  SurfaceBody 的框:${JSON.stringify(surfaceRows)}`)
// (K)小浮層的內文:從按鈕打開,真的按 Tab 找內文,停到了再按 End
const stopRows = []
for (const { name, want } of await pg.evaluate(() => window.__stops ?? [])) {
  await pg.evaluate((n) => window.__mountStop(n), name)
  await settle() // 上一格的浮層卸掉時會還焦點,等它還完再按
  await pg.focus('#trigger'); await pg.keyboard.press('Enter')
  await pg.waitForSelector('[data-popover-body]', { timeout: 10000 }).catch(() => {})
  if (name.startsWith('打開後')) { await settle(); await pg.focus('[data-dismiss]'); for (let i = 0; i < (name.includes('照片') ? 2 : 1); i++) { await pg.evaluate(() => window.__swap()); await settle() } } // 焦點先移到 ×:拿掉握著焦點的東西是另一件事
  await settle()
  const read = () => pg.evaluate(() => { const b = document.querySelector('[data-popover-body]'); return b ? { dy: b.scrollHeight - b.clientHeight, stop: b.getAttribute('tabindex'), at: document.activeElement === b, left: b.scrollHeight - b.clientHeight - b.scrollTop } : {} })
  const { dy, stop } = await read()
  let tabbed = false
  for (let i = 0; i < 4 && !tabbed; i++) { await pg.keyboard.press('Tab'); tabbed = !!(await read()).at }
  if (tabbed) await pg.keyboard.press('End')
  const bottom = tabbed && await pg.waitForFunction(() => { const b = document.querySelector('[data-popover-body]'); return b.scrollHeight - b.clientHeight - b.scrollTop <= 1 }, null, { timeout: 3000 }).then(() => true, () => false)
  stopRows.push({ name, want, dy, stop, tabbed, bottom })
}
console.log(`  小浮層的內文:${JSON.stringify(stopRows)}`)
// (L)滑過開的卡:鍵盤停到觸發點打開,數卡裡停得到的東西。視窗矮,名片才放不下
const hoverRows = []
await pg.setViewportSize({ width: 900, height: 300 })
await freshPage('<!doctype html><html><body><div id="root"></div></body></html>')
await pg.addStyleTag({ content: hoverCss + '*{animation-duration:0s!important}' }); await pg.addScriptTag({ content: hoverCode })
const HOVER_ROOT = ':is([data-radix-popper-content-wrapper], [data-page])'
for (const name of await pg.evaluate(() => window.__hovers ?? [])) {
  const page = name.startsWith('直接擺在頁上')
  // 先放開焦點、等上一張卡收掉再換:停在觸發點上時整塊換掉 = 那一列不見了,焦點會接到新的觸發點(hover-card.spec.md「Focus」),再按 Tab 就走出頁面、卡跟著收
  await pg.evaluate(() => document.activeElement?.blur())
  await pg.waitForSelector('[data-radix-popper-content-wrapper]', { state: 'detached', timeout: 10000 }).catch(() => {})
  await pg.evaluate((n) => window.__mountHover(n), name)
  await settle()
  if (!page) await pg.keyboard.press('Tab')
  await pg.waitForSelector(HOVER_ROOT, { timeout: 10000 }).catch(() => {})
  const read = async (when) => { await settle(); return { when, ...await pg.evaluate((sel) => {
    const inside = [...document.querySelector(sel)?.querySelectorAll('*') ?? []], scrolls = (e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1
    const could = inside.filter((e) => scrolls(e) || e.matches('button, a[href]')), call = (e) => scrolls(e) ? '捲動區' : e.getAttribute('aria-label') ?? e.textContent
    return { has: could.length, stops: inside.filter((e) => e.tabIndex >= 0).map(call), scroller: inside.find(scrolls)?.getAttribute('tabindex') ?? null }
  }, HOVER_ROOT) } }
  const late = await pg.evaluate(() => !!window.__late), reads = late ? [] : [await read(page ? '擺好' : '剛打開')]
  if (late) { await settle(); await pg.evaluate(() => window.__late()); reads.push(await read('按鈕到了')) }
  await pg.evaluate(() => window.__tick()); reads.push(await read('外面重畫後'))
  hoverRows.push({ name, page, reads })
}
console.log(`  滑過開的卡:${JSON.stringify(hoverRows)}`)
// (M)外殼不被程式捲走:真的表單、真的按送出。表單要有左內距:隱藏文字自帶 -1px 外距,貼著左緣時落在捲不到的那一側,外殼就沒有東西可捲
const SHELL_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import * as DS from '@/design-system/index'
import { AppShell, AppShellAside } from '@/design-system/components/AppShell/app-shell'
import { SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
const w = window as any, D = DS as any
const tall = (n: number) => <div style={{ height: n }} />
const Form = () => {
  const form = D.useFormValidation({ intent: 'create', initialValues: { name: '' }, validate: { name: (v: any) => String(v).trim() ? undefined : '請填專案名稱' }, onSubmit: () => {} })
  return <form onSubmit={form.handleSubmit} style={{ padding: 24 }}><D.Button id="send" type="submit">建立</D.Button>{tall(1000)}<span id="hidden" className="sr-only">已載入 12 筆</span><D.Field invalid={!!form.errors?.name}><D.FieldLabel>專案名稱</D.FieldLabel><D.Input id="name" {...form.getInputProps('name')} /></D.Field>{tall(60)}</form>
}
const shell = (props: any, children: any) => <SidebarProvider><AppShell layout="primary-header" header={<div style={{ height: 48 }}>專案</div>} {...props}>{children}</AppShell></SidebarProvider>
const CASES: any = {
  'AppShell 主欄': () => shell({}, <Form />),
  'AppShell 右側面板': () => shell({ asideOpen: true, aside: <AppShellAside title="新增專案"><Form /></AppShellAside> }, <p>專案</p>),
  '對話框': () => <D.Dialog open><D.DialogContent aria-describedby={undefined}><D.DialogHeader><D.DialogTitle>新增專案</D.DialogTitle></D.DialogHeader><D.DialogBody><Form /></D.DialogBody></D.DialogContent></D.Dialog>,
  '側邊面板': () => <D.Sheet open><D.SheetContent aria-describedby={undefined}><D.SheetHeader><D.SheetTitle>新增專案</D.SheetTitle></D.SheetHeader><D.SheetBody><Form /></D.SheetBody></D.SheetContent></D.Sheet>,
  '單獨的 ScrollArea': () => <D.ScrollArea style={{ height: 400 }}><Form /></D.ScrollArea>,
}
w.__shells = Object.keys(CASES)
const root = createRoot(document.getElementById('root')!)
w.__mountShell = (name: string) => root.render(<D.TooltipProvider key={name}>{CASES[name]()}</D.TooltipProvider>)`
const [shellCode, shellCss] = await Promise.all([bundleDsHarness({ root: process.cwd(), harness: SHELL_HARNESS, harnessName: 'shell-still.tsx' }), compileDsCss({ root: process.cwd(), extraSources: [SHELL_HARNESS] })])
const shellRows = []
await pg.emulateMedia({ reducedMotion: 'reduce' }) // 送出後的捲動改成一步到位,不會量到捲一半
await freshPage('<!doctype html><html><body style="margin:0"><div id="root"></div></body></html>')
await pg.addStyleTag({ content: shellCss + '*{animation-duration:0s!important}' }); await pg.addScriptTag({ content: shellCode })
for (const width of [1100, 500]) for (const name of await pg.evaluate(() => window.__shells ?? [])) {
  await pg.setViewportSize({ width, height: 640 })
  await pg.evaluate((n) => window.__mountShell(n), name)
  await pg.waitForSelector('#send', { timeout: 10000 }).catch(() => {})
  await settle()
  await pg.evaluate(() => document.querySelector('#send')?.click())
  await pg.waitForSelector('#name[aria-invalid="true"]', { timeout: 10000 }).catch(() => {})
  await settle()
  shellRows.push({ name: `${name} ${width}`, ...await pg.evaluate(() => {
    const field = document.querySelector('#name'), hidden = document.querySelector('#hidden'), box = hidden?.offsetParent
    if (!field || !box) return {}
    const moved = [], r = field.getBoundingClientRect()
    for (let e = field.parentElement; e; e = e.parentElement) if (e.scrollTop && (e === document.documentElement || e === document.body || /hidden|clip/.test(getComputedStyle(e).overflowY))) moved.push(`${e.scrollTop}px`)
    return { over: box.scrollHeight - box.clientHeight, seen: r.top >= 0 && r.bottom <= innerHeight, moved }
  }) })
}
console.log(`  外殼不被捲走:${JSON.stringify(shellRows)}`)
// (N)內容裡的橫向捲軸:指標先移進去捲軸才出現;先聚焦再移進去,捲軸就比焦點框晚畫進外框(最容易蓋住框的順序)
const BAR_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { ScrollArea, ScrollBar } from '@/design-system/index'
const w = window as any, H = () => <ScrollBar orientation="horizontal" data-bar="" />, Wrapped = () => <div className="relative"><H /></div>
const area = (bar: any, props: any = {}, height = 900) => <ScrollArea data-frame="" viewportTabIndex={0} style={{ width: 400, height: 240 }} {...props}><div style={{ width: 900, height }}>商品清單</div>{bar}</ScrollArea>
const CASES: any = {
  '直接放': () => area(<H />),
  '只有橫向': () => area(<H />, {}, 100),
  '包在 Fragment': () => area(<><H /></>),
  '包在有定位的元件裡': () => area(<Wrapped />),
  '右到左': () => area(<H />, { dir: 'rtl' }),
  '捲動區裡的捲動區': () => <ScrollArea style={{ width: 600, height: 400 }}>{area(<H />)}<div style={{ height: 900 }} /></ScrollArea>,
}
w.__bars = Object.keys(CASES)
const root = createRoot(document.getElementById('root')!)
w.__mountBar = (name: string) => root.render(<div key={name} style={{ padding: 24 }}>{CASES[name]()}</div>)`
const [barCode, barCss] = await Promise.all([bundleDsHarness({ root: process.cwd(), harness: BAR_HARNESS, harnessName: 'content-bar.tsx' }), compileDsCss({ root: process.cwd(), extraSources: [BAR_HARNESS] })])
const barRows = []
await pg.setViewportSize({ width: 900, height: 640 })
await pg.setContent('<!doctype html><html><body style="margin:0"><div id="root"></div></body></html>')
await pg.addStyleTag({ content: barCss + '*{animation-duration:0s!important}' }); await pg.addScriptTag({ content: barCode })
const FRAME_VP = '[data-frame] > [data-radix-scroll-area-viewport]'
for (const name of await pg.evaluate(() => window.__bars ?? [])) {
  await pg.mouse.move(890, 630)
  await pg.evaluate((n) => window.__mountBar(n), name)
  await pg.waitForSelector(FRAME_VP, { timeout: 10000 }).catch(() => {})
  await settle()
  await pg.keyboard.press('Shift')
  await pg.evaluate((sel) => document.querySelector(sel)?.focus(), FRAME_VP)
  await pg.mouse.move(200, 80)
  await pg.waitForSelector('[data-bar]', { timeout: 10000 }).catch(() => {})
  const read = async () => { await settle(); return pg.evaluate((sel) => {
    const vp = document.querySelector(sel), bar = document.querySelector('[data-bar]')?.getBoundingClientRect(), frame = vp?.parentElement.getBoundingClientRect()
    const side = vp?.parentElement.querySelector(':scope > [data-orientation="vertical"]')?.offsetWidth ?? 0, rtl = vp && getComputedStyle(vp).direction === 'rtl'
    return { scrolled: Math.abs(vp?.scrollLeft ?? 0), ...(bar && { off: [bar.bottom - frame.bottom, bar.left - frame.left - (rtl ? side : 0), bar.right - frame.right + (rtl ? 0 : side)].map(Math.round) }) }
  }, FRAME_VP) }
  const reads = [await read()]
  ringRows.push({ name: `橫向捲軸「${name}」`, ...await ringEdgeGaps(pg, { selector: FRAME_VP, settle }) })
  await pg.evaluate((sel) => { const v = document.querySelector(sel); v?.scrollTo({ left: getComputedStyle(v).direction === 'rtl' ? -9999 : 9999, top: 9999, behavior: 'instant' }) }, FRAME_VP)
  reads.push(await read())
  barRows.push({ name, reads })
}
console.log(`  內容裡的橫向捲軸:${JSON.stringify(barRows)}`)
await br.close(); await sv.stop()
if (ringRows.some((r) => r.instrument?.length)) console.error('✗ INSTRUMENT-FAIL 焦點框有量不到的(見上)')
const bad = [...judge(cases), ...judgeReset(reset), ...judgeRing(ringRows), ...judgeOwnAfter(ownAfter), ...judgeOneRing(oneRing), ...judgeSurfaceRing(surfaceRows), ...judgeSurfaceStop(stopRows), ...judgeHoverStops(hoverRows), ...judgeReshow(reshow), ...judgeShellStill(shellRows), ...judgeContentBar(barRows)]
for (const b of bad) console.log(`✗ ${b}`)
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : `\n✓ 全部通過(${cases.length} 則範例:放得下的不是 Tab 停點、放不下的是;${ringRows.length} 個焦點框四邊都畫出來;${oneRing.length} 種寫法聚焦時都只有一圈框;藏起來再切回來第一格就是停點;小浮層的內文 ${stopRows.length} 格;滑過開的卡 ${hoverRows.length} 格;送出後外殼不動 ${shellRows.length} 格;內容裡的橫向捲軸 ${barRows.length} 格)`)
process.exit(bad.length ? 1 : 0)
