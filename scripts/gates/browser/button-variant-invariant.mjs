#!/usr/bin/env node
// @implements packages/design-system/src/components/Button/button.spec.md#danger prop — 語意意圖 「| `primary` + `danger` | **立即且不可逆**」
// @implements packages/design-system/src/components/Button/button.spec.md#danger prop — 語意意圖 「| `secondary` + `danger` | 還會再跳確認，而且產品想在按下去之前就提醒」
// @implements packages/design-system/src/components/Button/button.spec.md#Button 設計原則 「- ❌ `danger` 僅支援 `primary`、`secondary`、`text`——`tertiary` + danger 無對應 compoundVariant,會靜默渲染成一般 tertiary」
// @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#三、Variant 與排序 「| **Standalone / labeled** sole state carrier(toolbar 外 / 單獨 filter UI 非 DataTable context) | `tertiary` + pressed |」
// @implements packages/design-system/src/components/Button/button.spec.md#垂直排列 「按鈕上明寫的 `width` 勝過群組」
// @font-independent: R8 用 Range 取「查看全部」與上一段內文的字左緣、比盒寬與字寬;兩者都靠左排、盒寬跟著字縮,字多寬左緣都不變、盒寬差都是 0;拿掉 w-fit text-start 的對照組只要字寬大於 0 就被撐滿置中而差出幾百 px,不依賴中文字寬
/**
 * @gate-contract
 *   保證: 全 DS 的 <Button> 照 button.spec.md / action-bar.spec.md 選變體 —— R1 danger 必附 explicit variant;R2 / R3 對話框類 footer 的動作鈕
 *         明寫 variant、primary 最多一顆且在最右、confirm 型 footer 不放 danger;R4 下拉箭頭的鈕必是開下一層的觸發點;
 *         R5 工具列外、帶字的可切換鈕(pressed)不用 text(action-bar.spec.md「Variant 選擇 narrow scope」Standalone / labeled sole state carrier 列
 *         「(toolbar 外 / 單獨 filter UI 非 DataTable context)| `tertiary` + pressed」;工具列裡 R5 不判);
 *         R6 連結三種樣子擺錯位置的判斷式(button.spec.md「連結的三種樣子」的開發提醒 a / b / c / d)照判定表判對;
 *         R7 三種樣子真的渲染出來:按鈕型有盒子、句中有底線、獨立文字沒有底線,兩種沒有盒子的裡面只有字;asChild 包 <a href> 時根元素就是那個 <a>;
 *         按鈕型的字包在 label 層(data-button-label,兩側隱性 px-1),加 asChild 包 <a href> 時 <a> 裡面跟原生逐字相同(button.spec.md「選元素」「外觀與三種一致」;
 *         少了這層字左緣少 4px、整顆窄 8px —— 像素兩面量在 0.1.0-beta.168 btnaschild 包的交件紀錄);
 *         兩個都傳 / 傳了不收的參數有開發期警告(esbuild + react-dom/server,NODE_ENV=development);
 *         danger 搭 tertiary / link 的警告教的是規格那一套分法(按下去之後還會不會再跳確認)。
 *         R8(`--browser`,CI 跑在 verify-browser-focus-inputs):獨立文字連結在 flex flex-col / grid / 一般區塊裡都是字的盒、字左緣跟內文差 ≤ 1px
 *         (量字形 Range 與盒寬,不是看 class 有沒有出現)。
 *         R9(`--browser`,同一頁):擺錯位置的開發提醒真的接上 —— esbuild 把同一份夾具打包成開發 / 正式兩份注入頁面,開發那份逐格對
 *         (審核意見下方的按鈕型連結、句中 standalone、自己一行的 inline、句中按鈕型連結各報一則;改成 standalone、跟按鈕排一組、句中 inline、
 *         標題列 flex 裡的 standalone、整寬的都不報),正式那份 0 則、打包裡沒有提醒字句。
 *         R10(`--browser`,R9 同一頁、同一份開發打包):直排 ButtonGroup 裡沒寫寬的按鈕撐滿、明寫 `width="hug"` 的跟內容一樣寬(= 群組外單獨一顆的寬,±0.5px;
 *         一般、只有圖示、asChild 三種),橫排群組裡寫不寫 hug 一樣寬(BL-1450)。每次同時量一份拿掉 w-fit 的複本,三種都必須變寬,看不到 = INSTRUMENT-FAIL。
 *   紅: --selftest 用內建錯誤片段(確認框 danger 吃預設、footer「儲存」吃預設、ProfileCard 箭頭直接撥出、SegmentedControl「釘選」修前那一行
 *       與工具列外單獨一顆帶字的 text + pressed 篩選鈕)跑同一套解析,每條規則都必須指名該行並紅;正式跑任一顆違規 → 印檔:行、exit 1。
 *       R6:--selftest 把 link-placement.ts 逐一改壞(容差、拿「有縮排」當代理、不看同行按鈕、置中也報、只看前面的字、句中判定反了、拿掉 d…),
 *       每一種都必須讓判定表至少一格不對;正式跑判定表任一格不對 → 指名那一格、exit 1。
 *       R7:--selftest 餵 10 種錯的渲染形狀(standalone 帶底線、inline 沒底線、asChild 外多包 button、留著高度內距、多包 label、兩種警告缺席、
 *       asChild 按鈕型連結的 <a> 裡少了 label 層、danger 的警告缺席 / 教舊分法)
 *       與空結果必紅,並確認真的渲染裡 inline / standalone 的底線分得開(儀器看得到);正式跑任一格不符 → exit 1。
 *       R8:--selftest 跑判定表(撐滿、字置中、差 1.5px、量不到必紅);--browser 每次同時量一份拿掉 w-fit text-start 的複本,
 *       flex / grid 必須被指名並印出差值,看不到 = INSTRUMENT-FAIL(exit 2);建置裡的連結沒有這兩個 class 也紅。
 *       R9:--selftest 跑判定表(漏報、改成 standalone 仍報、同一個報兩次、誤報、正式也報、正式打包留著字句必紅;開發 0 則 / 正式沒畫出 = 儀器失效);
 *       --browser 開發那一份一則都沒記到 = INSTRUMENT-FAIL(exit 2),任一格不對 → 指名那一格、exit 1。
 *   綠: 現行原始碼全部合規 → exit 0;--selftest 的合法片段(0 primary 正負配對、觸發點包著的箭頭鈕、iconOnly text + pressed、tertiary + pressed 帶字、
 *       工具列裡帶字的 text + pressed)不得誤報;R6 判定表照真的判斷式全對(含容差邊界、整寬 / 置中 / 同行有按鈕 / 量不到都不報);
 *       純靜態解析與純函式、重複跑結果相同。
 *
 * Button 變體規則閘(靜態)—— 2026-09-08
 *
 * 規則來源(逐字):
 *   button.spec.md frontmatter variants.primary.when「主要 action / CTA。**必 explicit `variant="primary"`,不靠預設**」
 *   button.spec.md「danger prop — 語意意圖」表「`primary` + `danger` | 立即且不可逆」、「`secondary` + `danger` | 還會再跳確認，而且產品想在按下去之前就提醒」
 *   button.spec.md「禁止事項」「`danger` 僅支援 primary / secondary / text —— tertiary + danger 靜默渲染成一般 tertiary」
 *   button.tsx defaultVariants:沒給 variant 的 labeled Button = tertiary(2026-06-06 起)
 *   dialog.principles.stories.tsx#UsageGuidance「頁尾右側放主要動作，左側放「取消」」與同一則的「用紅色的「刪除」」
 *
 * 2026-09-08 user 抓到:確認框的「刪除」`<Button danger>` 沒給 variant → 渲成灰色 tertiary;Dialog footer 的「儲存」吃預設 → tertiary。
 * 全 DS 之前沒有任何機械防線守這條(hook 60/60 零 headroom,所以做成 CI 靜態閘 + registry 早警)。
 *
 * 斷言(掃 packages/design-system/src 下所有 *.stories.tsx):
 *   R1 `danger` 必附 explicit variant(primary / secondary / text);
 *   R2 *Footer(Dialog / Sheet / Popover / Surface)內的按鈕:非「取消 / 關閉 / 返回」語意的動作鈕必明寫 variant(吃預設就是 9/8 那顆「儲存」
 *      變灰的根因);primary **最多一顆**(button.spec.md「Variant — 視覺強調等級」表 primary 列「每個操作區最多一個」、「禁止事項」「同一操作區不得超過一個 `primary`」),有的話必是 footer 內最後一顆 Button。
 *      2026-09-09 收窄:首版寫「恰一顆」比規範嚴 —— 規範自己的「儲存草稿(secondary)/放棄變更(secondary danger)」配對(button.spec.md「常見配對模式」)
 *      沒有 primary 也合法;世界級(Polaris `primaryAction?` 可省略、Carbon passive modal 無動作鈕、Apple 單鈕 Done)皆「最多一顆、可無」。
 *      user 9/9 原話:「footer必須給 一顆primary 是否太硬？預設應該給一個？」
 *   R3 footer 已有非 danger 的 primary(= confirm / cancel 型 footer)時,不得再放 danger 鈕:記錄級的破壞動作走 header actions 槽
 *      (dialog.spec.md「Header actions slot」)。首版「非 primary 的 danger 一律紅」同樣比規範嚴(會誤判上述配對),9/9 一併收窄。
 *   R4(2026-11-28,待辦 BL-044)下拉箭頭 = 會開下一層:`endIcon` 是方向箭頭(ChevronDown / Up / Right / Left)、自己又接了 `onClick`
 *      (按下直接執行)的 `<Button>`,必須是開下一層的觸發點 —— 直接包在 `*Trigger asChild` / `DemoMenu` 裡,或自己帶 `aria-haspopup` / `aria-expanded`。
 *      規則:button.spec.md「Icon」endIcon 列「指示按鈕會開啟下一層」與「按下去不開下一層(直接執行)的鈕不放箭頭」。錨:ProfileCard 語音通話鈕
 *      畫了箭頭、按下卻直接撥出(0.1.0-beta.154 拿掉)。掃全 DS 的 .tsx(元件檔也掃 —— 錨點就在元件檔裡)。
 *      不判:沒有 onClick 的靜態樣本(設計規格的狀態示意,按了本來就不做事)、包在別的自訂元件裡再交給觸發點的寫法(靜態看不到)。
 *   R5(2026-12-01 user 問「為何不是使用預設的 tertiary?」;2026-12-02 規格核對縮回該列原本的範圍)工具列外、帶字的可切換鈕不用 text:
 *      `variant="text"`、不是 iconOnly、帶 `pressed`(狀態只靠它自己表達),而且**不在工具列脈絡裡** → 違規。規則原文(action-bar.spec.md
 *      「Variant 選擇 narrow scope」):「**Standalone / labeled** sole state carrier(toolbar 外 / 單獨 filter UI 非 DataTable context) | `tertiary` + pressed」。
 *      工具列脈絡 = 在 `toolbar={…}` 屬性值裡,或在名字含 Toolbar / ActionBar 的元素裡 —— R5 不判(同檔「脈絡暗示可點」表 Toolbar → **text**、
 *      「常見應用」表「Dropdown trigger（Sort by ↓）在 Toolbar 內 | **text**」、分隔線規則「**切換按鈕**：`text` + `pressed` toggle」與上面那一列
 *      在工具列裡怎麼取捨,交協調者判)。掃全 DS 的 .tsx(與 R4 同範圍)。
 *      不判:Button 自己的變體 × 狀態目錄(R5_CATALOG 兩個檔:button.stories.tsx 的切換 / 停用 / 載入示範、button.anatomy.stories.tsx 的狀態疊加表)——
 *      那裡逐一列出每個 variant 的按下 / 開啟樣子(button.tsx 第 32–35 行 text + pressed 是合法 API),不是用法示範。
 *      首版(2fcf681d)另判「帶字的資料操作圖示鈕用 text」與工具列裡帶字的 text + pressed,與同檔「脈絡暗示可點」表相反,已拿掉。
 * 對照組:`--selftest` 用內建的錯誤片段跑同一套解析,必須紅;另附合法片段必須綠(0 primary 的正負配對、只有「關閉」的 footer;
 *   R4:包在 DropdownMenuTrigger asChild / PopoverTrigger asChild / DemoMenu、帶 aria-haspopup、箭頭以外的 endIcon 都不報)。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { foreignModulesInMetafile, repoScratchDir } from '../../lib/repo-scratch.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const ROOT = join(REPO, 'packages/design-system/src')
const SELFTEST = process.argv.includes('--selftest')
const DISMISS = /^(取消|關閉|返回|稍後|Cancel|Close|Back|Later|Dismiss)$/

function walk(dir, out = [], suffix = '.stories.tsx') {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, out, suffix)
    else if (n.endsWith(suffix)) out.push(p)
  }
  return out
}

// ── R4:下拉箭頭必開下一層 ──
const DISCLOSURE_END_ICON = /\bendIcon=\{\s*Chevron(Down|Up|Right|Left)(Icon)?\s*\}/
const DECLARES_POPUP = /\baria-(haspopup|expanded)\b/
/** `<Button` 前面緊貼的那個開標籤(略過 JSX 註解與空白);不是緊貼開標籤(前面是兄弟元素的關標籤、文字…)→ null */
function enclosingOpenTag(src, index) {
  const before = maskComments(src, { kind: 'tsx' }).slice(Math.max(0, index - 2000), index).replace(/\{\s*\}/g, '')
  const m = before.match(/<([A-Z][\w.]*)((?:[^<>{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)>\s*$/)
  return m ? { name: m[1], props: m[2] } : null
}
function checkDisclosure(src, file) {
  const findings = []
  for (const b of buttons(src)) {
    if (!DISCLOSURE_END_ICON.test(b.props) || !/\bonClick=/.test(b.props) || DECLARES_POPUP.test(b.props)) continue
    const host = enclosingOpenTag(src, b.index)
    const isTrigger = host && ((/Trigger$/.test(host.name) && /\basChild\b/.test(host.props)) || host.name === 'DemoMenu')
    if (!isTrigger) findings.push(`${file}:${b.line} R4 下拉箭頭(endIcon=Chevron…)的鈕接了 onClick、卻不是開下一層的觸發點 —— 按下直接執行就不放箭頭(button.spec.md「Icon」endIcon 列);要開選單就包進 *Trigger asChild`)
  }
  return findings
}

// ── R5:工具列外、帶字的可切換鈕不用 text ──
/** `index` 這個位置在不在工具列脈絡裡:`toolbar={…}` 屬性值還沒閉合,或有還沒關上的 <…Toolbar…> / <…ActionBar…> 開標籤 */
function inToolbarContext(src, index) {
  const before = src.slice(0, index)
  const attr = before.lastIndexOf('toolbar={')
  if (attr !== -1) {
    let depth = 0
    for (let i = attr + 'toolbar='.length; i < before.length; i++) { if (before[i] === '{') depth++; else if (before[i] === '}') depth-- }
    if (depth > 0) return true
  }
  const opens = {}
  for (const m of before.matchAll(/<(\/?)([A-Z][\w.]*(?:Toolbar|ActionBar)[\w.]*)\b[^>]*?(\/?)>/g)) {
    if (m[3] === '/') continue
    opens[m[2]] = (opens[m[2]] ?? 0) + (m[1] ? -1 : 1)
  }
  return Object.values(opens).some((n) => n > 0)
}
// Button 自己的變體 × 狀態目錄(見檔頭 R5「不判」)
const R5_CATALOG = new Set(['packages/design-system/src/components/Button/button.stories.tsx', 'packages/design-system/src/components/Button/button.anatomy.stories.tsx'])
function checkLabeledToggle(src, file) {
  if (R5_CATALOG.has(file)) return []
  const findings = []
  for (const b of buttons(src)) {
    if (b.variant !== 'text' || b.iconOnly || !/\bpressed\b/.test(b.props) || inToolbarContext(src, b.index)) continue
    findings.push(`${file}:${b.line} R5 工具列外、帶字的可切換鈕(pressed)用了 text —— 改 variant="tertiary" + pressed(action-bar.spec.md「Variant 選擇 narrow scope」Standalone / labeled sole state carrier 列「(toolbar 外 / 單獨 filter UI 非 DataTable context)」)`)
  }
  return findings
}

/** 逐個 `<Button` 標籤解析:找到對應的 `>`(跳過 {…} 與字串),回傳 props 原文與 children 文字。 */
function buttons(src) {
  const out = []
  const re = /<Button\b/g
  let m
  while ((m = re.exec(src))) {
    let i = m.index + 7, depth = 0, q = null
    for (; i < src.length; i++) {
      const ch = src[i]
      if (q) { if (ch === q && src[i - 1] !== '\\') q = null; continue }
      if (ch === '"' || ch === "'" || ch === '`') { q = ch; continue }
      if (ch === '{') depth++
      else if (ch === '}') depth--
      else if (ch === '>' && depth === 0) break
    }
    const props = src.slice(m.index + 7, i)
    const selfClosing = props.trimEnd().endsWith('/')
    let text = ''
    if (!selfClosing) {
      const close = src.indexOf('</Button>', i)
      text = src.slice(i + 1, close === -1 ? i + 1 : close).replace(/\{[^}]*\}/g, '').replace(/<[^>]+>/g, '').trim()
    }
    const line = src.slice(0, m.index).split('\n').length
    out.push({ index: m.index, line, props, text, variant: (props.match(/\bvariant=["']([a-z]+)["']/) || [])[1] ?? (/\bvariant=\{/.test(props) ? 'dynamic' : undefined), danger: /\bdanger\b/.test(props), iconOnly: /\biconOnly\b/.test(props), dismiss: /\bdismiss\b/.test(props) })
  }
  return out
}

function check(src, file) {
  const findings = []
  const all = buttons(src)
  for (const b of all) {
    if (b.danger && !b.variant) findings.push(`${file}:${b.line} R1 \`danger\` 沒給 variant → 渲成灰色 tertiary(button.spec.md「禁止事項」);確認框的立即刪除用 variant="primary" danger,會再確認的用 secondary danger`)
  }
  // R2:footer 區段
  const fre = /<(Dialog|Sheet|Popover|Surface)Footer\b[^>]*>([\s\S]*?)<\/\1Footer>/g
  let f
  while ((f = fre.exec(src))) {
    const inner = f[2]
    const bs = buttons(inner).filter((b) => !b.iconOnly && !b.dismiss)
    const actionable = bs.filter((b) => !DISMISS.test(b.text))
    if (actionable.length === 0) continue
    const primaries = bs.filter((b) => b.variant === 'primary')
    const line = src.slice(0, f.index).split('\n').length
    // R2(a) 動作鈕必明寫 variant:吃預設 = 靜默變成 tertiary 灰鈕(button.spec.md frontmatter variants.primary.when「必 explicit,不靠預設」);取消 / 關閉可吃預設(預設就是 tertiary)。
    for (const b of actionable) if (!b.variant) findings.push(`${file}:${b.line} R2 ${f[1]}Footer 的動作鈕「${b.text}」沒寫 variant → 吃預設變成灰色 tertiary(button.spec.md frontmatter variants.primary.when:主要動作必 explicit primary;次要動作明寫 secondary)`)
    // R2(b) primary 最多一顆(button.spec.md「Variant — 視覺強調等級」primary 列 /「禁止事項」);有的話在最右(dialog.spec.md「Footer 按鈕」/ dialog.principles.stories.tsx#UsageGuidance)。0 顆合法(正負配對見 button.spec.md「常見配對模式」、純資訊框)。
    if (primaries.length > 1) findings.push(`${file}:${line} R2 ${f[1]}Footer 有 ${primaries.length} 顆 primary(button.spec.md「Variant — 視覺強調等級」primary 列「每個操作區最多一個」、「禁止事項」)`)
    else if (primaries.length === 1 && bs[bs.length - 1].variant !== 'primary') findings.push(`${file}:${line} R2 ${f[1]}Footer 的 primary 不在最右(dialog.spec.md「Footer 按鈕」/ dialog.principles.stories.tsx#UsageGuidance)`)
    // R3(2026-09-09 user 抓到:任務 modal 的「刪除任務」放在 footer 當 secondary danger):confirm / cancel 型的 footer(已有非 danger 的 primary)
    // 不得再放 danger 鈕 —— 記錄級的破壞性動作(刪除這筆記錄)走 header actions slot 的 icon-only 鈕(dialog.spec.md「Header actions slot」:「操作對象是 dialog 承載的記錄本身」)。
    // 沒有 primary 的正負配對(儲存草稿 / 放棄變更 secondary danger)與確認框的 primary danger 都合法。
    const hasPlainPrimary = primaries.some((b) => !b.danger)
    if (hasPlainPrimary) for (const b of bs) if (b.danger) findings.push(`${file}:${b.line} R3 ${f[1]}Footer 已有 primary「${primaries.find((x) => !x.danger).text}」卻又放 danger 鈕「${b.text}」:記錄級的破壞動作走 header actions 的 icon-only 鈕(dialog.spec.md「Header actions slot」),footer 只放 confirm / cancel`)
  }
  return findings
}

// ── R6:連結三種樣子擺錯位置的判斷式(button.spec.md「連結的三種樣子」的開發提醒;BL-432 第 (4) 項)──
// 判斷式是純函式 link-placement.ts 的 judgeLinkPlacement;這裡用判定表跑真的那一支(正式跑:每格都要對),
// --selftest 再把它逐一改壞(MUTANTS),每一種改壞都必須讓判定表至少一格不對 —— 弄壞會紅、正確不紅(M32 對照組 / M37 直接量性質)。
// 判定表的輸入就是要保證的那件事本身:同一行前後有沒有字、同一行有幾顆別的按鈕、字邊多縮的量與它自己的留白(px 實量)。
const LINK_PLACEMENT_PATH = join(REPO, 'packages/design-system/src/components/Button/link-placement.ts')
const lp = (shape, o = {}) => ({ shape, textBefore: false, textAfter: false, otherButtonsOnLine: 0, alignment: 'start', textIndent: null, ownInset: 17, ...o })
const LINK_PLACEMENT_TABLE = [
  // a 按鈕型連結單獨放在內容裡:多縮的量 = 自己的留白(容差 1px)才報
  ['a 審核意見卡內文下方「查看全部」(sm:內距 12 + 框 1 + 標籤 4 = 17,字多縮 17)', lp('button', { textIndent: 17 }), 'button/link-button-alone-in-content'],
  ['a 差 1px(容差邊界內)', lp('button', { textIndent: 18 }), 'button/link-button-alone-in-content'],
  ['a 差 1.5px(超出容差)', lp('button', { textIndent: 18.5 }), null],
  ['a 字已跟內文對齊(多縮 0)', lp('button', { textIndent: 0 }), null],
  ['a 多縮的量不是自己的留白(容器本身縮排 8)', lp('button', { textIndent: 8 }), null],
  ['a 靠終點擺、量右緣多縮 17', lp('button', { alignment: 'end', textIndent: 17 }), 'button/link-button-alone-in-content'],
  ['a 跟其他按鈕排一組(表單底部「查看填寫說明」)', lp('button', { otherButtonsOnLine: 4, textIndent: 17 }), null],
  ['a 整寬(ProfileCard 底部「查看更多」)', lp('button', { alignment: 'fill', textIndent: 17 }), null],
  ['a 置中', lp('button', { alignment: 'center', textIndent: 17 }), null],
  ['a 沒有上一個區塊可比', lp('button', { textIndent: null }), null],
  // b 獨立文字連結放進句子:同一行前或後有字就報
  ['b 前面有字', lp('standalone', { textBefore: true }), 'button/standalone-link-in-sentence'],
  ['b 只有後面有字', lp('standalone', { textAfter: true }), 'button/standalone-link-in-sentence'],
  ['b 自己一行', lp('standalone'), null],
  // c 句中連結自己一行:同一行前後都沒有字才報
  ['c 自己一行', lp('inline'), 'button/inline-link-on-own-line'],
  ['c 前面有字(擴選提示列)', lp('inline', { textBefore: true }), null],
  ['c 只有後面有字(句首的連結)', lp('inline', { textAfter: true }), null],
  // d 按鈕型連結放進句子(2026-12-11 linkcal 包,BL-432【剩餘】(4)):同一行前或後有字就報、建議改 ②;句子優先於 a
  //(拿掉 d、或 a 不先排除「同一行有字」,這幾格都會紅 —— 原本 a 的 `|| textOnLine` 那一條)
  ['d 按鈕型連結、前面有字(句中)', lp('button', { textBefore: true }), 'button/link-button-in-sentence'],
  ['d 按鈕型連結、只有後面有字(句首)', lp('button', { textAfter: true }), 'button/link-button-in-sentence'],
  ['d 按鈕型連結、同一行有字而且字多縮 17(句子優先,不報 a)', lp('button', { textBefore: true, textIndent: 17 }), 'button/link-button-in-sentence'],
  ['d 按鈕型連結、同一行有字也有別的按鈕', lp('button', { textBefore: true, otherButtonsOnLine: 1 }), 'button/link-button-in-sentence'],
]
const LINK_PLACEMENT_MUTANTS = [
  ['容差改成嚴格小於', '<= LINK_PLACEMENT_TOLERANCE_PX', '< LINK_PLACEMENT_TOLERANCE_PX'],
  ['容差放大成 2px', 'LINK_PLACEMENT_TOLERANCE_PX = 1', 'LINK_PLACEMENT_TOLERANCE_PX = 2'], // 不帶 const:這是改壞用的字串,不是第二份常數(named-constant-drift-invariant 只認 const NAME = 數字)
  ['只要多縮就報(拿「有縮排」當代理)', 'return Math.abs(p.textIndent - p.ownInset) <= LINK_PLACEMENT_TOLERANCE_PX', 'return p.textIndent > 0'],
  ['不看同一行別的按鈕', 'if (p.otherButtonsOnLine > 0) return null', ''],
  ['置中也報', "if (p.alignment === 'center' || p.alignment === 'fill') return null", "if (p.alignment === 'fill') return null"],
  ['量不到當成多縮 0 以外的值', 'if (p.textIndent === null) return null', 'if (p.textIndent === null) return { code: \'button/link-button-alone-in-content\', use: \'standalone\' }'],
  ['只看前面有沒有字', 'const textOnLine = p.textBefore || p.textAfter', 'const textOnLine = p.textBefore'],
  ['句中連結的判定反了', "return textOnLine ? null : { code: LINK_PLACEMENT_CODES.inlineOnOwnLine, use: 'standalone' }", "return textOnLine ? { code: LINK_PLACEMENT_CODES.inlineOnOwnLine, use: 'standalone' } : null"],
  ['按鈕型連結放進句子不報(拿掉 d)', "if (textOnLine) return { code: LINK_PLACEMENT_CODES.buttonInSentence, use: 'inline' }", 'if (textOnLine) return null'],
  ['按鈕型連結放進句子照 a 判(拿掉 d、a 也不排除同一行有字)', "if (textOnLine) return { code: LINK_PLACEMENT_CODES.buttonInSentence, use: 'inline' }", ''],
]
function linkPlacementFindings(mod, label) {
  const out = []
  for (const [name, input, want] of LINK_PLACEMENT_TABLE) {
    const got = mod.judgeLinkPlacement(input)?.code ?? null
    if (got !== want) out.push(`${label} R6 判定表「${name}」:應為 ${want ?? '不報'},實得 ${got ?? '不報'}`)
  }
  // 字句要寫出建議改成哪一種(提醒的內容就是這個建議)
  for (const [, input, want] of LINK_PLACEMENT_TABLE) {
    if (!want) continue
    const v = mod.judgeLinkPlacement(input)
    if (v && !mod.linkPlacementMessage(v).includes('`' + v.use + '`')) out.push(`${label} R6 提醒字句沒寫出建議的 \`${v.use}\`(${want})`)
  }
  return out
}
async function linkPlacementMutantProblems() {
  const { writeFileSync, rmSync, existsSync } = await import('node:fs')
  const { pathToFileURL } = await import('node:url')
  const source = readFileSync(LINK_PLACEMENT_PATH, 'utf8')
  const problems = []
  // 暫存放 repo 的 tmp/ 底下(scripts/lib/repo-scratch.mjs;放 os.tmpdir() 會讀到暫存目錄上層剛好有的 node_modules)
  const dir = repoScratchDir('button-variant-r6-', { root: REPO })
  if (!dir || !existsSync(dir)) return ['R6 暫存資料夾建立失敗']
  try {
    for (const [index, [name, find, replace]] of LINK_PLACEMENT_MUTANTS.entries()) {
      const hits = source.split(find).length - 1
      if (hits !== 1) { problems.push(`R6 改壞「${name}」錨點出現 ${hits} 次(必須剛好 1 次)—— 判定表與判斷式脫鉤`); continue }
      const file = join(dir, `mutant-${index}.ts`)
      writeFileSync(file, source.replace(find, replace))
      const red = linkPlacementFindings(await import(pathToFileURL(file).href), 'mutant')
      if (red.length === 0) problems.push(`R6 改壞「${name}」:判定表全部照舊 —— 看不出這種偏離`)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  return problems
}
const realLinkPlacement = await import(new URL('../../../packages/design-system/src/components/Button/link-placement.ts', import.meta.url).href)

// ── R7:三種樣子真的渲染出來的 DOM(button.spec.md「連結的三種樣子」;BL-432 第 (1)(3) 項)──
// esbuild 打包 DS 原始碼、react-dom/server 渲染(NODE_ENV=development,開發期警告打開),量的是要保證的性質本身:
// 根元素是 <button> 還是 consumer 的 <a href>(asChild 只傳 consumer child,AGENTS.md 失敗記憶索引)、有沒有底線、有沒有盒子(高度 / 內距)、
// 沒有盒子的兩種裡面只有字(沒有 label 的 px-1 包層)、兩個都傳 / 傳了不收的參數有開發期警告。判斷式只有 judgeTextLinkRender 一份,
// 正式跑與 --selftest 都消費它;--selftest 另餵錯的形狀必紅、並真的渲染一次確認儀器看得到(standalone 與 inline 的底線不同)。
const RENDER_PROBE = `
import { renderToStaticMarkup } from 'react-dom/server'
import { Button } from '@/design-system/components/Button/button'
const warns: string[] = []
const origWarn = console.warn
console.warn = (...a: unknown[]) => { warns.push(a.map(String).join(' ')) }
const cases: Record<string, JSX.Element> = {
  buttonLink: <Button variant="link">匯入既有專案</Button>,
  inline: <Button variant="link" inline>點此選取全部 5,370 個項目</Button>,
  standalone: <Button variant="link" standalone>查看全部</Button>,
  inlineAnchor: <Button variant="link" inline asChild><a href="/approvals/history">審核紀錄</a></Button>,
  standaloneAnchor: <Button variant="link" standalone asChild><a href="/approvals/history">查看全部</a></Button>,
  buttonLinkAnchor: <Button variant="link" asChild><a href="/approvals/history">匯入既有專案</a></Button>,
  both: <Button variant="link" inline standalone>查看全部</Button>,
  standaloneSized: <Button variant="link" standalone size="sm">查看全部</Button>,
  dangerUnsupported: <Button variant="tertiary" danger>刪除</Button>,
}
const out: Record<string, unknown> = {}
for (const [k, el] of Object.entries(cases)) {
  const before = warns.length
  const html = renderToStaticMarkup(el)
  out[k] = { html, warns: warns.slice(before) }
}
console.warn = origWarn
process.stdout.write(JSON.stringify(out))
`
const BOX_CLASS = /^(?:h|min-h|min-w|px|py|pl|pr)-/
function rootOf(html) {
  const m = /^<(\w+)([^>]*)>([\s\S]*)<\/\1>$/.exec(html ?? '')
  if (!m) return null
  const cls = (/\bclass="([^"]*)"/.exec(m[2])?.[1] ?? '').split(/\s+/).filter(Boolean)
  return { tag: m[1], attrs: m[2], cls, inner: m[3] }
}
/** 純函式:渲染結果 → 不符的格(正式跑與 selftest 共用) */
function judgeTextLinkRender(out) {
  const bad = []
  const want = {
    buttonLink: { tag: 'button', underline: false, box: true, text: '匯入既有專案' },
    inline: { tag: 'button', underline: true, box: false, text: '點此選取全部 5,370 個項目' },
    standalone: { tag: 'button', underline: false, box: false, text: '查看全部' },
    inlineAnchor: { tag: 'a', underline: true, box: false, text: '審核紀錄' },
    standaloneAnchor: { tag: 'a', underline: false, box: false, text: '查看全部' },
    // 按鈕型連結加 asChild:<a> 裡面要跟原生 buttonLink 逐字相同(同一層 label);只看「有沒有 label」會放過 label 包錯位置的形狀
    buttonLinkAnchor: { tag: 'a', underline: false, box: true, text: '匯入既有專案', sameInnerAs: 'buttonLink' },
    both: { tag: 'button', underline: true, box: false, text: '查看全部', warn: /只能擇一/ },
    standaloneSized: { tag: 'button', underline: false, box: false, text: '查看全部', warn: /不收 size/ },
  }
  for (const [k, w] of Object.entries(want)) {
    const r = out?.[k]
    const root = rootOf(r?.html)
    if (!root) { bad.push(`R7 ${k}:沒量到根元素`); continue }
    if (root.tag !== w.tag) bad.push(`R7 ${k}:根元素應為 <${w.tag}>,實得 <${root.tag}>`)
    if (w.tag === 'a' && !/\bhref="\/approvals\/history"/.test(root.attrs)) bad.push(`R7 ${k}:<a> 沒留住 consumer 的 href`)
    if (w.tag === 'a' && /\btype=/.test(root.attrs)) bad.push(`R7 ${k}:<a> 不該帶 type(那是 <button> 的屬性)`)
    if (w.tag === 'button' && !/\btype="button"/.test(root.attrs)) bad.push(`R7 ${k}:<button> 沒有 type="button"`)
    if (root.cls.includes('underline') !== w.underline) bad.push(`R7 ${k}:${w.underline ? '應有' : '不應有'}底線(class underline)`)
    if (!root.cls.includes('text-primary')) bad.push(`R7 ${k}:沒有連結色 text-primary`)
    const box = root.cls.filter((c) => BOX_CLASS.test(c))
    if (w.box && box.length === 0) bad.push(`R7 ${k}:按鈕型連結應有高度與內距,實得沒有`)
    if (!w.box && box.length > 0) bad.push(`R7 ${k}:沒有盒子的連結不應有高度 / 內距 class(${box.join(' ')})`)
    if (!w.box && root.inner !== w.text) bad.push(`R7 ${k}:裡面應只有字「${w.text}」,實得 ${root.inner.slice(0, 80)}`)
    if (w.box && !/\bdata-button-label=""[^>]*>/.test(root.inner)) bad.push(`R7 ${k}:按鈕型的字應包在 label 層(data-button-label,兩側隱性 px-1),實得 ${root.inner.slice(0, 80)}`)
    if (w.sameInnerAs) {
      const ref = rootOf(out?.[w.sameInnerAs]?.html)
      if (!ref || root.inner !== ref.inner) bad.push(`R7 ${k}:asChild 的 <a> 裡面應與原生 ${w.sameInnerAs} 逐字相同(字的位置、整顆寬才相同),實得 ${root.inner.slice(0, 80)}`)
    }
    const warned = (r.warns ?? []).some((x) => /連結的三種樣子/.test(x) && (!w.warn || w.warn.test(x)))
    if (w.warn && !warned) bad.push(`R7 ${k}:應有開發期警告(${w.warn.source})`)
    if (!w.warn && (r.warns ?? []).length) bad.push(`R7 ${k}:不應有開發期警告,實得 ${r.warns[0].slice(0, 80)}`)
  }
  // danger 搭不支援的 variant:警告教的分法要是規格「danger prop — 語意意圖」那張表的(看之後還會不會再跳確認),不是舊的「可反悔 / 低度」(2026-12-23)
  const dangerWarn = (out?.dangerUnsupported?.warns ?? []).find((x) => /danger/.test(x))
  if (!dangerWarn) bad.push('R7 dangerUnsupported:應有開發期警告')
  else if (!/還會不會再跳確認/.test(dangerWarn) || /可反悔|低度/.test(dangerWarn)) bad.push(`R7 dangerUnsupported:警告教的分法跟規格不同:${dangerWarn}`)
  return bad
}
async function renderTextLinks() {
  const { spawnSync } = await import('node:child_process')
  const { writeFileSync, rmSync, existsSync } = await import('node:fs')
  const ESBUILD = join(REPO, 'node_modules', '.bin', 'esbuild')
  if (!existsSync(ESBUILD)) throw new Error(`R7 找不到 esbuild:${ESBUILD}(先 npm install)`)
  const dir = repoScratchDir('button-text-link-', { root: REPO })
  if (!dir || !existsSync(dir)) throw new Error('R7 mkdtemp 失敗(回空)')
  try {
    const src = join(dir, 'probe.tsx')
    const bundle = join(dir, 'probe.cjs')
    const meta = join(dir, 'meta.json')
    writeFileSync(src, RENDER_PROBE)
    // 探針放在 repo 的 tmp/ 底下:esbuild 從探針所在資料夾往上找裸模組,放 os.tmpdir() 會先讀到暫存目錄上層剛好有的 node_modules
    //(0.1.0-beta.167 實例:上層一份別的 react → 兩份 React、Invalid hook call;scripts/lib/repo-scratch.mjs)
    const env = { ...process.env, NODE_PATH: join(REPO, 'node_modules'), NODE_ENV: 'development' }
    const build = spawnSync(ESBUILD, [src, '--bundle', '--platform=node', '--format=cjs', '--jsx=automatic', `--tsconfig=${join(REPO, 'tsconfig.app.json')}`, '--loader:.css=empty', '--log-level=warning', '--define:process.env.NODE_ENV="development"', `--metafile=${meta}`, `--outfile=${bundle}`], { cwd: REPO, encoding: 'utf8', env })
    if (build.status !== 0) throw new Error(`R7 esbuild 打包失敗:\n${build.stderr}`)
    // 前提檢查(共用的那一份;scripts/lib/repo-scratch.mjs):打包進去的 node_modules 檔都要是 repo 那一份,借到 repo 上層的 = 儀器失效
    const foreign = foreignModulesInMetafile(meta, { cwd: REPO, root: REPO })
    if (foreign.length) throw new Error(`R7 前提不成立(儀器失效):探針打包進 repo 以外的 node_modules 檔 ${foreign.length} 個(例 ${foreign.slice(0, 3).join('、')})—— 不是 repo 那一份依賴`)
    const run = spawnSync(process.execPath, [bundle], { cwd: REPO, encoding: 'utf8', env })
    if (run.status !== 0) throw new Error(`R7 探針執行失敗:\n${run.stderr}`)
    const json = run.stdout.trim()
    if (!json) throw new Error('R7 探針沒有輸出(儀器失效)')
    return JSON.parse(json)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
function textLinkRenderSelftest(real) {
  const problems = []
  if (judgeTextLinkRender(real).length) problems.push('R7 真的渲染結果本身就不符:' + judgeTextLinkRender(real).join(';'))
  // 儀器有眼睛:同一次渲染裡,inline 有底線、standalone 沒有;asChild 的根是 <a>
  if (!(rootOf(real.inline?.html)?.cls.includes('underline') && !rootOf(real.standalone?.html)?.cls.includes('underline') && rootOf(real.standaloneAnchor?.html)?.tag === 'a')) problems.push('R7 對照組:真的渲染裡 inline / standalone 的底線沒有分開、或 asChild 的根不是 <a> —— 儀器看不到要量的東西')
  const swap = (k, html, warns = real[k].warns) => ({ ...real, [k]: { html, warns } })
  const shapes = [
    ['standalone 帶了底線', swap('standalone', real.standalone.html.replace('class="', 'class="underline '))],
    ['inline 沒有底線', swap('inline', real.inline.html.replace(/\bunderline\b/, ''))],
    ['asChild 沒傳到 <a>(外面多包一層 button)', swap('standaloneAnchor', `<button type="button" class="text-primary">${real.standaloneAnchor.html}</button>`)],
    ['standalone 留著按鈕的高度與內距', swap('standalone', real.standalone.html.replace('class="', 'class="h-field-md px-3 '))],
    ['standalone 裡面多包 label 的 px-1', swap('standalone', real.standalone.html.replace('>查看全部<', '><span class="px-1">查看全部</span><'))],
    ['asChild 按鈕型連結的 <a> 裡少了 label 層(0.1.0-beta.168 修前)', swap('buttonLinkAnchor', real.buttonLinkAnchor.html.replace(/<span class="px-1" data-button-label="">([^<]*)<\/span>/, '$1'))],
    ['兩個都傳卻沒有警告', swap('both', real.both.html, [])],
    ['傳了 size 卻沒有警告', swap('standaloneSized', real.standaloneSized.html, [])],
    ['danger 搭 tertiary 卻沒有警告', swap('dangerUnsupported', real.dangerUnsupported.html, [])],
    ['danger 的警告教舊分法(2026-12-23 前)', swap('dangerUnsupported', real.dangerUnsupported.html, ['[DS Button] `danger` 不支援 variant="tertiary"。危險操作請改用 primary(立即不可逆)/ secondary(可反悔)/ text(低度)。'])],
  ]
  for (const [name, shape] of shapes) if (judgeTextLinkRender(shape).length === 0) problems.push(`R7 錯的形狀「${name}」沒被抓到`)
  if (judgeTextLinkRender({}).length < 9) problems.push('R7 空結果應每格都紅')
  return problems
}

// ── R8(瀏覽器,`--browser`):獨立文字連結在任何容器裡都是字的盒、字跟內文對齊 ──
// button.spec.md「連結的三種樣子」② ③ 共同的部分「任何容器都是字的盒」。量的是字形本身(Range)的左緣與盒寬,不是 class 有沒有出現(M37)。
// 三種容器(480px 寬):會撐開子項的 flex flex-col、grid,與一般區塊(對照:本來就不會錯的那一種)。
// 同一次量測裡另做一份「拿掉 w-fit text-start」的複本:flex / grid 至少一種必須紅並指名差值,否則儀器看不到這種錯 = INSTRUMENT-FAIL。
// @value-source: packages/design-system/src/components/Button/button.spec.md 「三種容器裡字左緣與內文、盒寬與字寬各差 ≤ 1px」
export const TEXT_LINK_BOX_TOLERANCE_PX = 1
export function judgeTextLinkBox(m) {
  const bad = []
  if (!m || !Array.isArray(m.real) || m.real.length !== 3) return ['INSTRUMENT:量不到三種容器(範例改了?)']
  for (const c of m.real) {
    if (!(c.textWidth > 0)) { bad.push(`INSTRUMENT:${c.container} 量不到連結字`); continue }
    const dx = Math.round((c.linkTextLeft - c.paraTextLeft) * 10) / 10
    const dw = Math.round((c.boxWidth - c.textWidth) * 10) / 10
    if (Math.abs(dx) > TEXT_LINK_BOX_TOLERANCE_PX) bad.push(`${c.container}:連結字左緣 ${c.linkTextLeft} vs 內文 ${c.paraTextLeft},差 ${dx}px(字要跟內文對齊)`)
    if (Math.abs(dw) > TEXT_LINK_BOX_TOLERANCE_PX) bad.push(`${c.container}:盒寬 ${c.boxWidth} vs 字寬 ${c.textWidth},多 ${dw}px(命中區要是字的盒)`)
  }
  return bad
}
export function judgeTextLinkBoxControl(m) {
  // 對照組:拿掉 w-fit text-start 的複本,撐開型容器至少一種要被 judgeTextLinkBox 指名
  if (!m || !Array.isArray(m.broken) || m.broken.length !== 3) return ['INSTRUMENT:沒有對照組量測']
  const named = judgeTextLinkBox({ real: m.broken }).filter((b) => !b.startsWith('INSTRUMENT') && !b.startsWith('一般區塊'))
  return named.length ? [] : ['INSTRUMENT:拿掉 w-fit text-start 後 flex / grid 仍判綠 —— 儀器看不到「被撐滿、字置中」這種錯']
}
const BOX_OK = (container) => ({ container, linkTextLeft: 40, paraTextLeft: 40, boxWidth: 56, textWidth: 56 })
const BOX_TABLE = [
  ['三種容器都對齊、盒 = 字', { real: [BOX_OK('flex flex-col'), BOX_OK('grid'), BOX_OK('一般區塊')] }, true],
  ['容差邊界:差 1px 不報', { real: [{ ...BOX_OK('flex flex-col'), linkTextLeft: 41 }, BOX_OK('grid'), BOX_OK('一般區塊')] }, true],
  ['flex 裡被撐滿、字置中(核對實量 252 vs 40、盒 480)', { real: [{ ...BOX_OK('flex flex-col'), linkTextLeft: 252, boxWidth: 480 }, BOX_OK('grid'), BOX_OK('一般區塊')] }, false],
  ['grid 裡盒撐滿但字靠左(只看字會漏)', { real: [BOX_OK('flex flex-col'), { ...BOX_OK('grid'), boxWidth: 480 }, BOX_OK('一般區塊')] }, false],
  ['差 1.5px 要報', { real: [BOX_OK('flex flex-col'), BOX_OK('grid'), { ...BOX_OK('一般區塊'), linkTextLeft: 41.5 }] }, false],
  ['量不到字 = 儀器失效', { real: [{ ...BOX_OK('flex flex-col'), textWidth: 0 }, BOX_OK('grid'), BOX_OK('一般區塊')] }, false],
  ['少一種容器 = 儀器失效', { real: [BOX_OK('flex flex-col'), BOX_OK('grid')] }, false],
]
function textLinkBoxSelftest() {
  const problems = []
  for (const [name, m, want] of BOX_TABLE) if ((judgeTextLinkBox(m).length === 0) !== want) problems.push(`R8 判定表「${name}」判錯(應${want ? '綠' : '紅'})`)
  if (judgeTextLinkBoxControl({ broken: [{ ...BOX_OK('flex flex-col'), linkTextLeft: 252, boxWidth: 480 }, BOX_OK('grid'), BOX_OK('一般區塊')] }).length) problems.push('R8 對照組:撐開型容器錯了卻判儀器失效')
  if (!judgeTextLinkBoxControl({ broken: [BOX_OK('flex flex-col'), BOX_OK('grid'), { ...BOX_OK('一般區塊'), linkTextLeft: 252 }] }).length) problems.push('R8 對照組:只有一般區塊錯不算看得到撐開型的錯')
  return problems
}

// ── R9(瀏覽器,`--browser`):擺錯位置的開發提醒真的接上了 —— 開發模式建置兩面對照(BL-432【剩餘】(2)(3))──
// Storybook 靜態建置是正式模式、看不到提醒,所以另用 esbuild 把同一份夾具打包兩次(NODE_ENV=development / production,瀏覽器格式),
// 注入 R8 同一頁(借建置裡的 DS 樣式),flushSync 畫出來(React 18 同步提交後 effect 同步跑完,不靠等時間),讀收集器
//(lib/dev-warnings.ts DS_DEV_WARNING_COLLECTOR_KEY)。每一格的連結帶自己的 id,提醒的 subject(dsDevSubjectOf)就是那個 id。
// 開發:R6 判定表那幾種擺法逐格對(要報的剛好一則、不報的 0 則、夾具以外 0 則);正式:同一份夾具畫得出來、0 則,
// 而且打包裡找不到提醒字句(量測、判斷式與字句整段連同 import 被刪掉)。開發那一份一則都沒記到 = INSTRUMENT-FAIL(0 則不能讀成都對)。
// @value-source: packages/design-system/src/components/Button/button.spec.md 「擺錯位置時的開發提醒」(a / b / c / d 四種與不報的情況)
export const LINK_PLACEMENT_DEV_CASES = [
  ['r9-review-button', '審核意見內文下方的按鈕型連結(小尺寸,字多縮 17px)', 'button/link-button-alone-in-content'],
  ['r9-review-standalone', '同一處改成 standalone', null],
  ['r9-button-group', '跟按鈕排一組(表單底部「查看填寫說明」)', null],
  ['r9-standalone-in-sentence', '句中的 standalone', 'button/standalone-link-in-sentence'],
  ['r9-inline-own-line', '自己一行的 inline', 'button/inline-link-on-own-line'],
  ['r9-inline-in-sentence', '句中的 inline(擴選提示)', null],
  ['r9-header-standalone', '區塊標題列右側的 standalone(flex 子項,不算句子)', null],
  ['r9-button-in-sentence', '句中的按鈕型連結', 'button/link-button-in-sentence'],
  ['r9-fill-button', '整寬的按鈕型連結(ProfileCard 底部「查看更多」)', null],
  // 窄欄:句尾的連結整顆換到第二行,仍是那個句子的一部分(「同一行」= 同一個行內排版,不是畫出來的行框;linkcal 規格核對必修 1)
  ['r9-inline-wrap', '句尾的 inline 在窄欄換到第二行(擴選提示)', null],
  ['r9-standalone-wrap', '句尾的 standalone 在窄欄換到第二行', 'button/standalone-link-in-sentence'],
  ['r9-button-wrap', '句尾的按鈕型連結在窄欄換到第二行', 'button/link-button-in-sentence'],
  ['r9-inline-after-br', '<br> 之後自己一行的 inline(寫明的換行 = 不同行)', 'button/inline-link-on-own-line'],
]
/** 這幾格要真的換到第二行才量得到「換行」這件事;沒換 = 儀器失效 */
const LINK_PLACEMENT_WRAP_CASES = ['r9-inline-wrap', 'r9-standalone-wrap', 'r9-button-wrap']
/** 只在 link-placement.ts 提醒字句裡出現的一段:開發打包要有(看得到)、正式打包要沒有(整段被刪) */
const LINK_PLACEMENT_MESSAGE_MARKER = '單獨放在內容裡:字比上一個區塊多縮了自己的留白'
const LINK_PLACEMENT_FIXTURE = `
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { DS_DEV_WARNING_COLLECTOR_KEY } from '@/design-system/lib/dev-warnings'
declare const R9_MODE: string
const p = (text: string) => <p style={{ margin: 0 }}>{text}</p>
const col = { display: 'flex', flexDirection: 'column', gap: 4 } as const
const cases = [
  <div key="a" style={{ ...col, alignItems: 'flex-start' }}>{p('發票抬頭與統一編號不符,請財務確認後再核准。')}<Button id="r9-review-button" variant="link" size="sm">查看全部</Button></div>,
  <div key="a2" style={{ ...col, alignItems: 'flex-start' }}>{p('發票抬頭與統一編號不符,請財務確認後再核准。')}<Button id="r9-review-standalone" variant="link" standalone>查看全部</Button></div>,
  <div key="g">{p('送出後由部門主管審核,約需 1 個工作天。')}<div style={{ display: 'flex', gap: 8, marginTop: 8 }}><Button variant="primary">送出申請</Button><Button variant="secondary">儲存草稿</Button><Button id="r9-button-group" variant="link">查看填寫說明</Button></div></div>,
  <p key="b" style={{ margin: 0 }}>付款期限已過 3 天,<Button id="r9-standalone-in-sentence" variant="link" standalone>查看逾期規則</Button>後再補件。</p>,
  <div key="c">{p('本月共 12 筆差旅報銷待審核。')}<div><Button id="r9-inline-own-line" variant="link" inline>查看全部</Button></div></div>,
  <p key="c2" style={{ margin: 0 }}>已選取本頁 20 筆,<Button id="r9-inline-in-sentence" variant="link" inline>選取全部 248 筆</Button></p>,
  <div key="h" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h3 style={{ margin: 0 }}>最近的審核</h3><Button id="r9-header-standalone" variant="link" standalone>查看全部</Button></div>,
  <p key="d" style={{ margin: 0 }}>找不到發票檔案?<Button id="r9-button-in-sentence" variant="link" size="sm">重新上傳</Button>後再送出。</p>,
  <div key="f" style={col}>{p('產品設計部 · 資深設計師')}<Button id="r9-fill-button" variant="link">查看更多</Button></div>,
  <p key="w1" style={{ margin: 0, width: 250 }}>已選取本頁全部 50 個。<Button id="r9-inline-wrap" variant="link" inline>點此選取全部 5,370 個項目</Button></p>,
  <p key="w2" style={{ margin: 0, width: 250 }}>已選取本頁全部 50 個。<Button id="r9-standalone-wrap" variant="link" standalone>點此選取全部 5,370 個項目</Button></p>,
  <p key="w3" style={{ margin: 0, width: 250 }}>已選取本頁全部 50 個。<Button id="r9-button-wrap" variant="link" size="sm">點此選取全部 5,370 個項目</Button></p>,
  <p key="br" style={{ margin: 0 }}>本月共 12 筆差旅報銷待審核。<br /><Button id="r9-inline-after-br" variant="link" inline>查看全部</Button></p>,
]
;(async () => {
  await document.fonts.ready
  ;(globalThis as Record<string, unknown>)[DS_DEV_WARNING_COLLECTOR_KEY] = []
  const host = document.createElement('div')
  host.setAttribute('data-r9', R9_MODE)
  host.setAttribute('style', 'width:480px;padding:0 24px;font-size:14px;line-height:21px;display:flex;flex-direction:column;gap:16px')
  document.body.append(host)
  const root = createRoot(host)
  flushSync(() => root.render(<StrictMode>{cases}</StrictMode>))
  const records = ((globalThis as Record<string, unknown>)[DS_DEV_WARNING_COLLECTOR_KEY] as { code: string; subject: string | null }[]).map((r) => ({ code: r.code, subject: r.subject }))
  const rendered = [...host.querySelectorAll('[id^="r9-"]')].map((el) => el.id)
  // 連結的盒頂比段落頂低超過半行 = 換到第二行了
  const wrapped = ['r9-inline-wrap', 'r9-standalone-wrap', 'r9-button-wrap'].filter((id) => {
    const el = document.getElementById(id)
    return !!el && !!el.parentElement && el.getBoundingClientRect().top - el.parentElement.getBoundingClientRect().top > 10
  })
  // R10:群組外單獨一顆 = 答案;直排、橫排各放同樣三種
  const kinds = {
    一般: (width?: 'hug') => <Button key="t" variant="tertiary" width={width}>取消</Button>,
    只有圖示: (width?: 'hug') => <Button key="i" variant="tertiary" width={width} iconOnly aria-label="關閉">×</Button>,
    asChild: (width?: 'hug') => <Button key="a" variant="tertiary" width={width} asChild><a href="#rules">查看規則</a></Button>,
  }
  const names = Object.keys(kinds) as (keyof typeof kinds)[]
  flushSync(() => root.render(<div style={{ width: 300 }}>
    <div data-g="alone" style={{ display: 'flex' }}>{names.map((k) => kinds[k]('hug'))}</div>
    <ButtonGroup data-g="vertical" orientation="vertical">{names.map((k) => kinds[k]('hug'))}</ButtonGroup>
    <ButtonGroup data-g="verticalDefault" orientation="vertical">{names.map((k) => kinds[k]())}</ButtonGroup>
    <ButtonGroup data-g="row">{names.map((k) => kinds[k]('hug'))}</ButtonGroup>
  </div>))
  const widths = (g: string) => Object.fromEntries([...host.querySelectorAll('[data-g="' + g + '"] > *')].map((el, i) => [names[i], Math.round(el.getBoundingClientRect().width * 100) / 100]))
  const group: Record<string, unknown> = { alone: widths('alone'), vertical: widths('vertical'), verticalDefault: widths('verticalDefault'), row: widths('row') }
  host.querySelectorAll('[data-g="vertical"] > *').forEach((el) => el.classList.remove('w-fit'))
  group.broken = widths('vertical')
  root.unmount(); host.remove()
  ;(window as unknown as Record<string, unknown>).__R9_RESULT__ = { mode: R9_MODE, records, rendered, wrapped, group }
})()
`
export function judgeLinkPlacementDevBuild(m) {
  const bad = []
  if (!m?.dev || !m?.prod) return ['INSTRUMENT:沒有開發 / 正式兩份量測']
  for (const mode of ['dev', 'prod']) {
    const missing = LINK_PLACEMENT_DEV_CASES.filter(([id]) => !(m[mode].rendered ?? []).includes(id)).map(([id]) => id)
    if (missing.length) bad.push(`INSTRUMENT:${mode} 那一份沒畫出 ${missing.join('、')}`)
    const unwrapped = LINK_PLACEMENT_WRAP_CASES.filter((id) => !(m[mode].wrapped ?? []).includes(id))
    if (unwrapped.length) bad.push(`INSTRUMENT:${mode} 那一份 ${unwrapped.join('、')} 沒換到第二行(量不到「句尾換行」這件事)`)
  }
  const dev = m.dev.records ?? []
  if (dev.length === 0) bad.push('INSTRUMENT:開發模式建置一則也沒記到(收集器或接線沒接上,0 則不能讀成都對)')
  for (const [id, desc, want] of LINK_PLACEMENT_DEV_CASES) {
    const got = dev.filter((r) => r.subject === id).map((r) => r.code)
    const expect = want ? [want] : []
    if (JSON.stringify(got) !== JSON.stringify(expect)) bad.push(`開發模式「${desc}」記到 ${JSON.stringify(got)},應為 ${JSON.stringify(expect)}`)
  }
  const stray = dev.filter((r) => !LINK_PLACEMENT_DEV_CASES.some(([id]) => id === r.subject))
  if (stray.length) bad.push(`開發模式記到夾具連結以外的提醒(誤報):${JSON.stringify(stray)}`)
  if ((m.prod.records ?? []).length) bad.push(`正式建置記到 ${JSON.stringify(m.prod.records)}(正式建置不做這個檢查,應 0 則)`)
  if (!m.devBundleHasMessage) bad.push('INSTRUMENT:開發模式的打包裡找不到提醒字句(看不到「正式打包刪掉了」這件事)')
  if (m.prodBundleHasMessage) bad.push('正式建置的打包裡還留著提醒字句(量測、判斷式與字句應整段連同 import 被刪掉)')
  return bad
}
const R9_OK = () => ({
  dev: { records: LINK_PLACEMENT_DEV_CASES.filter(([, , w]) => w).map(([id, , code]) => ({ code, subject: id })), rendered: LINK_PLACEMENT_DEV_CASES.map(([id]) => id), wrapped: [...LINK_PLACEMENT_WRAP_CASES] },
  prod: { records: [], rendered: LINK_PLACEMENT_DEV_CASES.map(([id]) => id), wrapped: [...LINK_PLACEMENT_WRAP_CASES] },
  devBundleHasMessage: true,
  prodBundleHasMessage: false,
})
const R9_TABLE = [
  ['開發逐格對、正式 0 則、正式打包刪乾淨', R9_OK(), true],
  ['審核意見下方的按鈕型連結沒報(a 沒接上)', (() => { const m = R9_OK(); m.dev.records = m.dev.records.filter((r) => r.subject !== 'r9-review-button'); return m })(), false],
  ['改成 standalone 仍報', (() => { const m = R9_OK(); m.dev.records.push({ code: 'button/link-button-alone-in-content', subject: 'r9-review-standalone' }); return m })(), false],
  ['同一個連結報兩次(StrictMode 重量)', (() => { const m = R9_OK(); m.dev.records.push({ code: 'button/inline-link-on-own-line', subject: 'r9-inline-own-line' }); return m })(), false],
  ['夾具以外的元素被報', (() => { const m = R9_OK(); m.dev.records.push({ code: 'button/link-button-alone-in-content', subject: null }); return m })(), false],
  ['正式建置也報', (() => { const m = R9_OK(); m.prod.records = [{ code: 'button/standalone-link-in-sentence', subject: 'r9-standalone-in-sentence' }]; return m })(), false],
  ['正式打包留著提醒字句', { ...R9_OK(), prodBundleHasMessage: true }, false],
  ['開發一則都沒記到 = 儀器失效', (() => { const m = R9_OK(); m.dev.records = []; return m })(), false],
  ['正式那一份沒畫出來 = 儀器失效', (() => { const m = R9_OK(); m.prod.rendered = []; return m })(), false],
  ['句尾的 inline 換行被報成自己一行', (() => { const m = R9_OK(); m.dev.records.push({ code: 'button/inline-link-on-own-line', subject: 'r9-inline-wrap' }); return m })(), false],
  ['句尾的 standalone 換行就漏報', (() => { const m = R9_OK(); m.dev.records = m.dev.records.filter((r) => r.subject !== 'r9-standalone-wrap'); return m })(), false],
  ['句尾的按鈕型連結換行落到 a(建議改 standalone)', (() => { const m = R9_OK(); m.dev.records = m.dev.records.map((r) => (r.subject === 'r9-button-wrap' ? { ...r, code: 'button/link-button-alone-in-content' } : r)); return m })(), false],
  ['窄欄那幾格沒換行 = 儀器失效', (() => { const m = R9_OK(); m.dev.wrapped = []; return m })(), false],
]
function linkPlacementDevSelftest() {
  const problems = []
  for (const [name, m, want] of R9_TABLE) if ((judgeLinkPlacementDevBuild(m).length === 0) !== want) problems.push(`R9 判定表「${name}」判錯(應${want ? '綠' : '紅'})`)
  if (!judgeLinkPlacementDevBuild({ ...R9_OK(), dev: { ...R9_OK().dev, records: [] } }).some((b) => b.startsWith('INSTRUMENT'))) problems.push('R9 開發一則都沒記到沒有判成儀器失效')
  return problems
}
// ── R10(瀏覽器,R9 同一頁):直排群組裡明寫的 width 勝過群組(button.spec.md「垂直排列」;BL-1450)──
/** 純函式:一份寬度量測 → 不符的格 */
export function judgeGroupWidth(g) {
  const kinds = Object.keys(g?.alone ?? {})
  if (kinds.length !== 3 || kinds.some((k) => !(g.alone[k] > 0) || g.alone[k] > 200)) return ['INSTRUMENT:群組外的三種按鈕沒量到(或已經撐滿,當不了答案)']
  if (kinds.some((k) => !(g.broken?.[k] > g.alone[k] + 0.5))) return [`INSTRUMENT:拿掉 w-fit 的複本沒有變寬(${JSON.stringify(g.broken)})—— 看不出有沒有撐滿`]
  const near = (a, b) => typeof a === 'number' && Math.abs(a - b) <= 0.5, bad = []
  for (const k of kinds) {
    if (!near(g.vertical?.[k], g.alone[k])) bad.push(`直排群組裡寫 width="hug" 的「${k}」寬 ${g.vertical?.[k]},應跟內容一樣寬 ${g.alone[k]}`)
    if (!near(g.row?.[k], g.alone[k])) bad.push(`橫排群組裡的「${k}」寬 ${g.row?.[k]},應是 ${g.alone[k]}`)
  }
  if (!near(g.verticalDefault?.一般, 300)) bad.push(`直排群組裡沒寫寬的按鈕寬 ${g.verticalDefault?.一般},應撐滿 300`)
  return bad
}
const R10_OK = () => ({ alone: { 一般: 64, 只有圖示: 32, asChild: 82 }, vertical: { 一般: 64, 只有圖示: 32, asChild: 82 }, verticalDefault: { 一般: 300, 只有圖示: 300, asChild: 300 }, row: { 一般: 64, 只有圖示: 32, asChild: 82 }, broken: { 一般: 300, 只有圖示: 300, asChild: 300 } })
const R10_TABLE = [
  ['現行', R10_OK(), true],
  ['寫了 hug 仍撐滿(0.1.0-beta.167)', { ...R10_OK(), vertical: { 一般: 300, 只有圖示: 300, asChild: 300 } }, false],
  ['只有 asChild 仍撐滿', { ...R10_OK(), vertical: { ...R10_OK().vertical, asChild: 300 } }, false],
  ['沒寫寬的不撐滿了', { ...R10_OK(), verticalDefault: { ...R10_OK().verticalDefault, 一般: 64 } }, false],
  ['橫排跟著變寬', { ...R10_OK(), row: { ...R10_OK().row, 一般: 120 } }, false],
  ['拿掉修法也不變寬 = 儀器失效', { ...R10_OK(), broken: R10_OK().alone }, false],
  ['沒量到 = 儀器失效', undefined, false],
]
const groupWidthSelftest = () => R10_TABLE.filter(([, g, want]) => (judgeGroupWidth(g).length === 0) !== want).map(([name, , want]) => `R10 判定表「${name}」判錯(應${want ? '綠' : '紅'})`)

/** esbuild 把夾具打包成瀏覽器格式(mode = development / production);回 JS 字串 */
async function buildLinkPlacementFixture(mode) {
  const { spawnSync } = await import('node:child_process')
  const { writeFileSync, readFileSync: readFile, rmSync, existsSync } = await import('node:fs')
  const ESBUILD = join(REPO, 'node_modules', '.bin', 'esbuild')
  if (!existsSync(ESBUILD)) throw new Error(`R9 找不到 esbuild:${ESBUILD}(先 npm install)`)
  const dir = repoScratchDir('button-link-placement-', { root: REPO })
  if (!dir || !existsSync(dir)) throw new Error('R9 mkdtemp 失敗(回空)')
  try {
    const src = join(dir, 'fixture.tsx')
    const out = join(dir, 'fixture.js')
    const meta = join(dir, 'meta.json')
    writeFileSync(src, LINK_PLACEMENT_FIXTURE)
    // 夾具在 repo 的 tmp/ 底下(同 R7);--charset=utf8:esbuild 預設把中文跳脫成 \uXXXX,不加就找不到提醒字句(2026-12-11 實測,開發那一份也是 0)
    const env = { ...process.env, NODE_PATH: join(REPO, 'node_modules') }
    const build = spawnSync(ESBUILD, [src, '--bundle', '--platform=browser', '--format=iife', '--jsx=automatic', `--tsconfig=${join(REPO, 'tsconfig.app.json')}`, '--loader:.css=empty', '--log-level=warning', '--charset=utf8', `--define:process.env.NODE_ENV="${mode}"`, `--define:R9_MODE="${mode}"`, `--metafile=${meta}`, `--outfile=${out}`], { cwd: REPO, encoding: 'utf8', env })
    if (build.status !== 0) throw new Error(`R9 esbuild 打包(${mode})失敗:\n${build.stderr}`)
    // 前提檢查(共用的那一份;scripts/lib/repo-scratch.mjs):打包進去的 node_modules 檔都要是 repo 那一份,借到 repo 上層的 = 儀器失效
    const foreign = foreignModulesInMetafile(meta, { cwd: REPO, root: REPO })
    if (foreign.length) throw new Error(`R9 前提不成立(儀器失效):探針打包進 repo 以外的 node_modules 檔 ${foreign.length} 個(例 ${foreign.slice(0, 3).join('、')})—— 不是 repo 那一份依賴`)
    const js = readFile(out, 'utf8')
    if (!js) throw new Error(`R9 打包(${mode})是空的(儀器失效)`)
    return js
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

if (process.argv.includes('--browser')) {
  const r8Table = textLinkBoxSelftest()
  if (r8Table.length) { console.log('✗ INSTRUMENT-FAIL R8 判定表\n' + r8Table.join('\n')); process.exit(2) }
  const r9Table = linkPlacementDevSelftest()
  if (r9Table.length) { console.log('✗ INSTRUMENT-FAIL R9 判定表\n' + r9Table.join('\n')); process.exit(2) }
  const r10Table = groupWidthSelftest()
  if (r10Table.length) { console.log('✗ INSTRUMENT-FAIL R10 判定表\n' + r10Table.join('\n')); process.exit(2) }
  const r9Bundles = { development: await buildLinkPlacementFixture('development'), production: await buildLinkPlacementFixture('production') }
  const { join: joinPath } = await import('node:path')
  const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
  const { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild } = await import('../../lib/launch-browser.mjs')
  const S = joinPath(process.cwd(), 'storybook-static')
  requireStorybookBuild(joinPath(S, 'index.json'))
  const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
  const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
  const pg = await br.newPage({ viewport: { width: 1280, height: 800 } })
  const ID = 'design-system-components-button-展示--standalone-link'
  try { await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(ID)}&viewMode=story`, { waitFor: 'button[aria-controls]', settleFrames: 6, notFound: sv.notFound }) }
  catch (e) { if (!(e instanceof StoryRenderInstrumentError)) throw e; console.log(`✗ INSTRUMENT-FAIL ${e.message}`); await br.close(); await sv.stop(); process.exit(1) }
  const m = await pg.evaluate(() => {
    const src = document.querySelector('#storybook-root button[aria-controls]')
    if (!src) return null
    const n = (v) => Math.round(v * 10) / 10
    const textRect = (el) => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let t = w.nextNode(); t; t = w.nextNode()) if (t.textContent.trim()) { const r = document.createRange(); r.selectNodeContents(t); return r.getBoundingClientRect() }
      return null
    }
    const kinds = [['flex flex-col', 'display:flex;flex-direction:column;gap:8px'], ['grid', 'display:grid;gap:8px'], ['一般區塊', 'display:block']]
    const run = (strip) => kinds.map(([container, style]) => {
      const box = document.createElement('div')
      box.setAttribute('style', `${style};width:480px;padding:0 24px;font-size:14px;line-height:21px`)
      const p = document.createElement('p'); p.textContent = '請款金額與發票不符,請補上差額說明後再送出。'; p.style.margin = '0'
      const link = src.cloneNode(true); link.removeAttribute('id'); link.removeAttribute('aria-controls')
      if (strip) link.classList.remove('w-fit', 'text-start')
      box.append(p, link); document.body.append(box)
      const pr = textRect(p), lr = textRect(link), br = link.getBoundingClientRect()
      const out = { container, paraTextLeft: pr ? n(pr.left) : null, linkTextLeft: lr ? n(lr.left) : null, textWidth: lr ? n(lr.width) : 0, boxWidth: n(br.width) }
      box.remove()
      return out
    })
    return { hasClasses: src.classList.contains('w-fit') && src.classList.contains('text-start'), real: run(false), broken: run(true) }
  })
  // R9:同一頁(借建置裡的 DS 樣式)依序注入開發 / 正式兩份夾具,各讀一次收集器
  const r9 = { devBundleHasMessage: r9Bundles.development.includes(LINK_PLACEMENT_MESSAGE_MARKER), prodBundleHasMessage: r9Bundles.production.includes(LINK_PLACEMENT_MESSAGE_MARKER) }
  for (const [mode, key] of [['development', 'dev'], ['production', 'prod']]) {
    await pg.evaluate(() => { delete window.__R9_RESULT__ })
    await pg.addScriptTag({ content: r9Bundles[mode] })
    try {
      await pg.waitForFunction((m) => window.__R9_RESULT__?.mode === m, mode, { timeout: 15000 })
      r9[key] = await pg.evaluate(() => window.__R9_RESULT__)
    } catch (e) { r9[key] = null; console.log(`✗ INSTRUMENT-FAIL R9 ${mode} 夾具沒有回結果:${e.message.split('\n')[0]}`) }
  }
  await br.close(); await sv.stop()
  console.log(JSON.stringify(m))
  if (!m) { console.log('✗ INSTRUMENT-FAIL 範例裡找不到獨立文字連結(button[aria-controls])'); process.exit(1) }
  const bad = [...judgeTextLinkBox(m), ...judgeTextLinkBoxControl(m)]
  const brokenNamed = judgeTextLinkBox({ real: m.broken })
  console.log(`對照組(拿掉 w-fit text-start):\n${brokenNamed.map((b) => `  · ${b}`).join('\n') || '  (沒有指名任何一格)'}`)
  if (!m.hasClasses) bad.push('建置裡的獨立文字連結沒有 w-fit text-start(storybook-static 舊了,或 class 被拿掉)')
  for (const b of bad) console.log(`✗ R8 ${b}`)
  console.log(bad.length ? `\n✗ R8 ${bad.length} 項未通過` : '\n✓ R8 獨立文字連結在 flex flex-col / grid / 一般區塊裡都是字的盒、字跟內文對齊(差 ≤ 1px);拿掉 w-fit text-start 的對照組被指名')
  console.log(JSON.stringify(r9))
  const r9Bad = judgeLinkPlacementDevBuild(r9)
  for (const b of r9Bad) console.log(`✗ R9 ${b}`)
  console.log(r9Bad.length ? `\n✗ R9 ${r9Bad.length} 項未通過` : `\n✓ R9 開發模式建置:${LINK_PLACEMENT_DEV_CASES.length} 種擺法逐格對(要報的各一則 ${LINK_PLACEMENT_DEV_CASES.filter(([, , w]) => w).length} 則、其餘 0 則、夾具以外 0 則);正式建置同一份夾具 0 則、打包裡沒有提醒字句`)
  const r10Bad = judgeGroupWidth(r9.dev?.group)
  for (const b of r10Bad) console.log(`✗ R10 ${b}`)
  console.log(r10Bad.length ? `\n✗ R10 ${r10Bad.length} 項未通過` : `\n✓ R10 直排群組裡明寫 hug 的三種按鈕跟內容一樣寬、沒寫的撐滿、橫排不變(拿掉 w-fit 的複本變成 ${Object.values(r9.dev.group.broken).join(' / ')})`)
  const all = [...bad, ...r9Bad, ...r10Bad]
  process.exit(all.some((b) => b.startsWith('INSTRUMENT')) ? 2 : all.length ? 1 : 0)
}

if (SELFTEST) {
  const bad = `
<DialogFooter>
  <Button variant="tertiary">取消</Button>
  <Button danger onClick={() => x('>')}>刪除</Button>
</DialogFooter>
<DialogFooter><Button>儲存</Button></DialogFooter>
<DialogFooter>
  <Button variant="secondary" danger>刪除任務</Button>
  <Button variant="secondary">取消</Button>
  <Button variant="primary">儲存</Button>
</DialogFooter>
`
  const good = `
<DialogFooter>
  <Button variant="secondary">儲存草稿</Button>
  <Button variant="secondary" danger>放棄變更</Button>
</DialogFooter>
<DialogFooter><Button variant="tertiary">關閉</Button></DialogFooter>
<DialogFooter>
  <Button variant="tertiary">取消</Button>
  <Button variant="primary" danger>永久刪除</Button>
</DialogFooter>
<DialogFooter>
  <Button>取消</Button>
  <Button variant="primary">儲存</Button>
</DialogFooter>
`
  const f = check(bad, 'selftest.stories.tsx')
  const g = check(good, 'selftest-good.stories.tsx')
  // R4 對照組:壞 = ProfileCard 修前那一行(箭頭 + 直接撥出)與包在非觸發點的 div 裡;好 = 觸發點直接包(含中間夾註解)、DemoMenu、自帶 aria-haspopup、箭頭以外的 endIcon
  const badDisclosure = `
<>
  <Button variant="tertiary" size="sm" startIcon={MessageCircle} onClick={onChat}>{labels.chat}</Button>
  <Button variant="tertiary" size="sm" startIcon={Phone} endIcon={ChevronDown} onClick={onCall}>{labels.audioCall}</Button>
</>
<div className="flex"><Button endIcon={ChevronRight} onClick={() => go('>')}>下一步</Button></div>
`
  const goodDisclosure = `
<DropdownMenuTrigger asChild>
  {/* 觸發鈕 */}
  <Button variant="tertiary" endIcon={ChevronDown} onClick={track}>操作</Button>
</DropdownMenuTrigger>
<PopoverTrigger asChild><Button endIcon={ChevronDown} onClick={() => log('{x}')}>進階篩選</Button></PopoverTrigger>
<DemoMenu align="start" items={['a', 'b']}><Button variant="tertiary" endIcon={ChevronDown} onClick={x}>篩選條件</Button></DemoMenu>
<Button endIcon={ChevronDown} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>檢視</Button>
<Button endIcon={Download} onClick={done}>匯出</Button>
<Button endIcon={ChevronDown}>靜態樣本</Button>
`
  const fd = checkDisclosure(badDisclosure, 'selftest-disclosure.tsx')
  const gd = checkDisclosure(goodDisclosure, 'selftest-disclosure-good.tsx')
  // R5 對照組:壞 = 工具列外單獨一顆帶字的 text + pressed 篩選鈕(包在 PopoverTrigger 裡)、SegmentedControl「釘選」修前那一行;
  // 好 = icon-only text + pressed、tertiary + pressed 帶字、帶字的純動作 text(延後一週)、工具列裡帶字的 text + pressed(toolbar={…} 屬性值裡 /
  // <DataToolbar> 裡,R5 不判)、Button 目錄檔裡的 text + pressed(不判)
  const badToggle = `
<PopoverTrigger asChild>
  <Button variant="text" size="sm" startIcon={Layers} endIcon={ChevronDown} pressed={hidden.length > 0}>來源</Button>
</PopoverTrigger>
<Button variant="text" pressed={pinned} onClick={() => setPinned((v) => !v)}>{pinned ? '已釘選' : '釘選'}</Button>
`
  const goodToggle = `
<Button variant="text" size="sm" iconOnly startIcon={Filter} aria-label="篩選" pressed={mineOnly} />
<Button variant="tertiary" size="sm" startIcon={Layers} endIcon={ChevronDown} pressed={hidden.length > 0}>來源</Button>
<Button variant="text" size="sm" onClick={() => update(7)}>延後一週</Button>
<Calendar toolbar={<><CalendarTitle /><Button variant="text" size="sm" startIcon={Layers} pressed={x}>來源</Button></>} />
<DataToolbar>
  <Button variant="text" size="sm" startIcon={ArrowUpDown} pressed={sorted}>排序</Button>
</DataToolbar>
`
  const ft = checkLabeledToggle(badToggle, 'selftest-toggle.tsx')
  const gt = [...checkLabeledToggle(goodToggle, 'selftest-toggle-good.tsx'), ...checkLabeledToggle(badToggle, 'packages/design-system/src/components/Button/button.stories.tsx')]
  // bad:R1 ×1(danger 無 variant)、R2 ×2(儲存吃預設 + 第一片的「刪除」吃預設)、R3 ×1(有 primary 儲存卻放 secondary danger 刪除任務);R4 ×2
  const ok = f.filter((x) => x.includes('R1')).length === 1 && f.filter((x) => x.includes('R2')).length === 2 && f.filter((x) => x.includes('R3')).length === 1 && g.length === 0
    && fd.length === 2 && fd[0].includes(':4 R4') && gd.length === 0
    && ft.length === 2 && ft[0].includes(':3 R5') && ft[1].includes(':5 R5') && gt.length === 0
  const r6Real = linkPlacementFindings(realLinkPlacement, 'link-placement.ts')
  const r6Mutants = await linkPlacementMutantProblems()
  if (r6Real.length || r6Mutants.length) console.log('✗ selftest R6\n' + [...r6Real.map((x) => '(誤報)' + x), ...r6Mutants].join('\n'))
  else console.log(`✓ selftest R6:${LINK_PLACEMENT_TABLE.length} 格判定表照真的判斷式全對;${LINK_PLACEMENT_MUTANTS.length} 種改壞各自讓判定表紅`)
  if (r6Real.length || r6Mutants.length) process.exit(1)
  const r7Problems = textLinkRenderSelftest(await renderTextLinks())
  if (r7Problems.length) { console.log('✗ selftest R7\n' + r7Problems.join('\n')); process.exit(1) }
  const r8Problems = textLinkBoxSelftest()
  if (r8Problems.length) { console.log('✗ selftest R8\n' + r8Problems.join('\n')); process.exit(1) }
  const r9Problems = linkPlacementDevSelftest()
  if (r9Problems.length) { console.log('✗ selftest R9\n' + r9Problems.join('\n')); process.exit(1) }
  const r10Problems = groupWidthSelftest()
  if (r10Problems.length) { console.log('✗ selftest R10\n' + r10Problems.join('\n')); process.exit(1) }
  console.log(`✓ selftest R10:${R10_TABLE.length} 格判定表照判定全對(仍撐滿 / 只有 asChild 撐滿 / 沒寫的不撐滿 / 橫排變寬 / 儀器失效都紅)`)
  console.log(`✓ selftest R9:${R9_TABLE.length} 格判定表照判定全對(漏報 / 改成 standalone 仍報 / 報兩次 / 誤報 / 正式也報 / 正式打包留著字句 / 開發 0 則 / 正式沒畫出都紅)`)
  console.log(`✓ selftest R8:${BOX_TABLE.length} 格判定表照判定全對(撐滿 / 字置中 / 差 1.5px / 量不到都紅,差 1px 不報);對照組判讀兩面都對`)
  console.log('✓ selftest R7:真的渲染照判定全對、inline / standalone 底線分得開、asChild 的根是 <a>;10 種錯的形狀與空結果都被抓到')
  console.log(ok ? '✓ selftest:danger 無 variant、動作鈕吃預設、confirm 型 footer 再放 danger、箭頭鈕直接執行(ProfileCard 修前那一行)、工具列外帶字的 text + pressed(單獨的篩選鈕、「釘選」修前)都被抓到;0 primary 的正負配對 / 只有關閉 / 確認框 primary danger / 觸發點包著的箭頭鈕 / icon-only text + pressed / tertiary + pressed 帶字 / 工具列裡帶字的 text + pressed / Button 目錄檔都不誤報' : '✗ selftest 不符\n' + [...f, ...fd, ...ft, ...[...g, ...gd, ...gt].map((x) => '(誤報)' + x)].join('\n'))
  process.exit(ok ? 0 : 1)
}

let total = 0
const findings = []
for (const file of walk(ROOT)) {
  const src = readFileSync(file, 'utf8')
  total += buttons(src).length
  findings.push(...check(src, relative(REPO, file)))
}
// R4 掃全部 .tsx(元件檔 + story);0 個檔 = 儀器失效
const allTsx = walk(ROOT, [], '.tsx')
if (allTsx.length === 0) { console.log('✗ R4 掃到 0 個 .tsx —— 儀器失效'); process.exit(1) }
let disclosureButtons = 0, pressedButtons = 0
for (const file of allTsx) {
  const src = readFileSync(file, 'utf8')
  disclosureButtons += buttons(src).filter((b) => DISCLOSURE_END_ICON.test(b.props)).length
  pressedButtons += buttons(src).filter((b) => /\bpressed\b/.test(b.props)).length
  findings.push(...checkDisclosure(src, relative(REPO, file)))
  findings.push(...checkLabeledToggle(src, relative(REPO, file)))
}
if (disclosureButtons === 0) { console.log('✗ R4 全 DS 找不到任何下拉箭頭的 <Button> —— 解析失效,不讀成通過'); process.exit(1) }
if (pressedButtons === 0) { console.log('✗ R5 全 DS 找不到任何帶 pressed 的 <Button> —— 解析失效,不讀成通過'); process.exit(1) }
// R6 判定表照真的判斷式跑(弄壞的對照組在 --selftest)
// R7 三種樣子真的渲染出來的 DOM(錯的形狀對照組在 --selftest)
findings.push(...judgeTextLinkRender(await renderTextLinks()).map((x) => 'packages/design-system/src/components/Button/button.tsx ' + x))
findings.push(...linkPlacementFindings(realLinkPlacement, 'packages/design-system/src/components/Button/link-placement.ts'))
for (const x of findings) console.log('✗ ' + x)
console.log(findings.length ? `✗ ${findings.length} 條違規(掃 ${total} 顆 Button)` : `✓ Button 變體規則:${total} 顆全部合規`)
process.exit(findings.length ? 1 : 0)
