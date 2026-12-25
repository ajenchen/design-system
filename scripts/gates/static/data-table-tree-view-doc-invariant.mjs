#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「story/anatomy/a11y/spec 的**文字宣稱 ≠ code 真實**」
 * @implements AGENTS.md#命名與語言一致性 「**語言一致性**:spec.md 繁中(技術術語保留英)/ code identifier 英 / 單一檔案不中英夾雜」
 * @gate-contract
 *   保證: DataTable / TreeView 的規格、程式註解與 story 不再出現 r1b(2026-10-21)抓到的八種「文件說的跟程式不一樣」:
 *         P1(指向 data-table.tsx / tree-view.tsx 的行號指標)2026-11-04 收進 owner-claims C6(d)(`scripts/gates/static/owner-claims-invariant.mjs`
 *            的 `SYMBOL_ONLY_TARGETS`:引用解析、歷史引用與合成夾具的排除只有 C6 一份實作),本閘不再重量;
 *         P2 虛擬捲動門檻寫的數字 ≠ data-table.tsx 的 VIRTUAL_THRESHOLD;P3 規格說列拖曳「無客製 live region」而程式其實渲染了 drag.liveRegion;
 *         P4 tree-view 把 indicator 寫成畫步驟結果的位置(退役說法 stepper status dot);P5 data-table.stories.tsx 在 Section 以外手抄區段標題(2026-12-11 BL-024 起全 DS 的程式碼行都不准手抄,見 dsHeadingCopyHits);
 *         P6 DataTable 設計規格「無障礙與鍵盤」沒寫格內鍵盤(F2)與編輯器名稱;它指回的 data-table.spec.md「Keyboard 行為」沒有
 *            一般模式 Enter / F2 那一條(頁面寫了、規格段落沒有),或那一條指的 `cellIsTabStop` 已不在 data-table.tsx;
 *         P7 story 名稱有中文字之間的機翻空格(2026-12-11 BL-024 起全 DS 的 story,不只這兩個元件);
 *         P8 進版控的檔案指向不進版控的東西(「交付報告」、`tmp/work-…`、invention-audit 的 decisions.json、只存在那裡的「待決題 D12」編號、
 *            工作資料夾的 `ssot-consolidated/` 與 `user-answers-<日期>.md` 原話檔 —— 不寫 tmp/ 前綴也是同一個死指標,2026-11-03 n4 兩支閘漏網;
 *            只抓「資料夾 /」與「檔名 .md」,不抓不帶 .md 的字串(t5 provenance 測試裡的 `/user-answers-2026-10-21/` 是比對用的正規式,不是指標))。
 *         P9 TreeView 設計規格頁「焦點在列上的按鈕」的按鍵表與規格不同(選單鈕的 ↓ 讓給按鈕開選單、Shift+Tab 先回這一列;規格 2026-09-26 起兩格都不是);
 *         P10 全 DS 的 .tsx / .ts / .md 裡,帶垃圾桶圖示的選單項沒寫 `text-error`(刪除是不可逆動作,圖示與字都用錯誤色)。
 *   紅: 任一條命中 → 指名 file:line 與修法,exit 1;`--selftest` 用修前逐字原文做成的合成檔證明九條(P2–P10)各在指定行紅,
 *       同時證明修後的寫法 0 筆(兩面對照,M32)。
 *   綠: 現況 0 筆時綠。純靜態(讀檔 + 正規表示式)、不讀時間、不開瀏覽器,同一份工作樹重複跑結果相同;
 *       掃到 0 個檔、讀不到 VIRTUAL_THRESHOLD、讀不到「無障礙與鍵盤」那則 story、讀不到規格「Keyboard 行為」段 = 儀器失效(exit 2),不讀成通過。
 *
 * 為什麼一支閘收七條(原本八條,P1 2026-11-04 移到 owner-claims C6(d)):七條都是同一個病 —— 一件事寫在兩個住所(程式 + 文件 / 註解 / 範例),改了一邊另一邊不會紅(M17、M37 第四形狀
 * 「閘存在 ≠ 有人量」)。r1b 驗證時 14 個指向這兩支檔的行號全部過期、教學頁四個門檻數字彼此矛盾、規格把已經有的播報寫成缺口。
 * 各條的規則住所:
 *   P1 符號指法 —— 已移到 owner-claims C6(d)(規則住所不變:`DataTable/active-editor-controller.ts` 檔頭「符號指法免行號漂移」)。
 *   P2 `data-table.spec.md`「二、高度模式」→「虛擬捲動什麼時候啟用」(數字只住那一句與常數)。
 *   P3 `data-table-known-defects.spec.md`「列重排的鍵盤與單指標路徑」的「拖曳播報(已有,不是待補)」(2026-12-04 從 data-table.spec.md 搬去;兩份規格都掃)。
 *   P4 `tree-view.spec.md` 禁止事項「❌ 不得用 indicator 畫步驟結果——用 status」。
 *   P5 `data-table.stories.tsx` 檔頭「範例區段」(M17:同一段標題 markup 不准再手抄);全 DS(BL-024 DT6,原 R1b-DT6)的住所是
 *      `stories-helpers/examples/tutorial-page.tsx` 的 ExampleSection 註解「不再手寫 `<h3 className="text-h6 font-semibold …">`」——
 *      標題用 `SectionTitle`(定義住 `stories-helpers/examples/section-heading.tsx`)/ `ExampleSection`。註解行不算(那句規則本身就引了這段 markup)。
 *   P6 `data-table.spec.md`「Keyboard 行為」與「試算表模式」(規格頁要指得到,不重抄按鍵細節;頁面寫的規則,指回的段落裡必須有 ——
 *      2026-10-21 r1b NEW-2 複驗缺陷 4:頁面寫「可就地編輯的格本身就是 Tab 停靠點,Enter / F2 進編輯」,規格段落 Enter / F2 只寫試算表)。
 *   P7 AGENTS.md「命名與語言一致性」(story 名稱是給人讀的中文,中文字之間不留機翻空格)。2026-12-11(BL-024,原 R1b-DT4)全 DS 剩的兩則
 *      (BulkActionBar 原則頁)清掉後,範圍由這兩個元件擴到 packages/design-system/src 底下每一個 *.stories.tsx(p7Scope)。
 *   P8 `.gitignore`「tmp/」(整個 tmp/ 不進版控,clone 下來沒有):進版控的程式 / 規格 / 閘指向它 = 死指標,與 DT-08「見 Vs*Rule stories」同一種病
 *      (2026-10-21 r1b 複驗缺陷 3:四處指向「交付報告」與只存在 tmp/ 的待決題編號)。轉交 / 待決改指待辦總帳(進版控)的列,或直接寫出題目本身。
 *   P9 `tree-view.spec.md`「鍵盤導覽」焦點在列上的按鈕那張表。
 *   P10 `components/DropdownMenu/dropdown-menu.spec.md`「刪除等不可逆動作的 prefix icon 和 label 都使用 `text-error`」。紅字靠使用端自己加 class,範例與註解漏寫就會被照抄。
 *
 * 用法:node scripts/gates/static/data-table-tree-view-doc-invariant.mjs [--selftest]
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const SELFTEST = process.argv.includes('--selftest')
const SELF = 'scripts/gates/static/data-table-tree-view-doc-invariant.mjs'
const META = 'scripts/tests/gates/static/test-data-table-tree-view-doc-invariant.mjs'

const DT = 'packages/design-system/src/components/DataTable'
const TV = 'packages/design-system/src/components/TreeView'
const FILES = {
  dataTableTsx: `${DT}/data-table.tsx`,
  dataTableSpec: `${DT}/data-table.spec.md`,
  dataTableDefects: `${DT}/data-table-known-defects.spec.md`,
  dataTableStories: `${DT}/data-table.stories.tsx`,
  dataTableAnatomy: `${DT}/data-table.anatomy.stories.tsx`,
  treeViewTsx: `${TV}/tree-view.tsx`,
  treeViewSpec: `${TV}/tree-view.spec.md`,
  treeViewAnatomy: `${TV}/tree-view.anatomy.stories.tsx`,
}

// ── P2:虛擬捲動門檻 ───────────────────────────────────────────────────────────────────────────
export function readVirtualThreshold(tsx) {
  const m = tsx.match(/const VIRTUAL_THRESHOLD = (\d+)/)
  return m ? Number(m[1]) : null
}
/** 只看講虛擬捲動 / height 的那幾行(「超過 3 層的巢狀分組」之類不相干的數字不收) */
const THRESHOLD_CONTEXT = /虛擬|virtuali[sz]|height/i
const THRESHOLD_CLAIMS = [
  /[<>≤≥]\s*(\d+)\s*筆/g, // < 50 筆、> 100 筆
  /(\d+)\s*\+\s*筆/g, // 100+ 筆
  /超過\s*(\d+)\s*筆/g, // 超過 30 筆
  /穩定超過\s*(\d+)/g, // 穩定超過 50
  /(\d+)\s*筆以內/g, // 30 筆以內
]
export function thresholdHits(path, text, threshold) {
  const hits = []
  text.split('\n').forEach((line, i) => {
    if (!THRESHOLD_CONTEXT.test(line)) return
    for (const re of THRESHOLD_CLAIMS) {
      for (const m of line.matchAll(re)) {
        if (Number(m[1]) !== threshold) hits.push({ rule: 'P2', path, line: i + 1, found: m[0], fix: `虛擬捲動門檻是 ${threshold}(data-table.tsx VIRTUAL_THRESHOLD;data-table.spec.md「虛擬捲動什麼時候啟用」),文件只准引這一個數字` })
      }
    }
  })
  return hits
}

// ── P3:拖曳播報 ───────────────────────────────────────────────────────────────────────────────
export function liveRegionClaimHits(path, specText, tsxText) {
  if (!/\{drag\.liveRegion\}/.test(tsxText)) return []
  const hits = []
  specText.split('\n').forEach((line, i) => {
    if (/無客製 live region|落回 dnd-kit 英文預設/.test(line)) hits.push({ rule: 'P3', path, line: i + 1, found: line.trim().slice(0, 60), fix: 'data-table.tsx 已渲染 drag.liveRegion(lib/drag-announcements.ts useDragAccessibility,繁中 polite):規格不得再寫成缺口' })
  })
  return hits
}

// ── P4:退役說法 ───────────────────────────────────────────────────────────────────────────────
const RETIRED_TREE_PHRASES = [/stepper status dot/i]
export function retiredPhraseHits(path, text) {
  const hits = []
  text.split('\n').forEach((line, i) => {
    for (const re of RETIRED_TREE_PHRASES) if (re.test(line)) hits.push({ rule: 'P4', path, line: i + 1, found: line.trim().slice(0, 60), fix: '步驟結果走 status(列尾),indicator 只是 consumer 自訂的前方記號(tree-view.spec.md 禁止事項)' })
  })
  return hits
}

// ── P5:手抄區段標題 ───────────────────────────────────────────────────────────────────────────
const SECTION_HEADING = '<h3 className="text-h6 font-semibold'
export function handCopiedHeadingHits(path, text) {
  const lines = text.split('\n')
  const at = lines.flatMap((line, i) => (line.includes(SECTION_HEADING) ? [i + 1] : []))
  // 唯一合法的一份:Section 小元件自己(它的 JSX 裡用 {title})
  const own = at.filter((n) => lines[n - 1].includes('{title}'))
  return at.filter((n) => !own.includes(n)).map((n) => ({ rule: 'P5', path, line: n, found: lines[n - 1].trim().slice(0, 60), fix: '改用本檔的 <Section title note>(檔頭「範例區段」),標題 / 說明 / 間距只住一份' }))
    // 改用共用的 ExampleSection(stories-helpers/examples/tutorial-page.tsx)後本檔沒有自己的一份:0 份 + 真的渲染共用版(JSX `<ExampleSection`,
    // 只在註解 / import 提到不算)也合法(data 家族 handoff/GV-dttv-p5-suggestion.diff;gov report §五 10 四方合併的 (d))
    .concat(own.length === 1 || (own.length === 0 && /<ExampleSection\b/.test(text)) ? [] : [{ rule: 'P5', path, line: own[0] ?? 1, found: `Section 小元件 ${own.length} 份`, fix: 'Section 小元件只准一份(或改用共用的 ExampleSection)' }])
}

/** P5 全 DS(BL-024 DT6):data-table.stories.tsx 以外的 DS 檔,程式碼行(不含註解行)出現手抄的區段標題 = 紅。 */
export function dsHeadingCopyHits(path, text) {
  return text.split('\n').flatMap((line, i) => {
    const code = line.trim()
    if (!line.includes(SECTION_HEADING) || /^(\/\/|\/\*|\*|\{\/\*)/.test(code)) return []
    return [{ rule: 'P5', path, line: i + 1, found: code.slice(0, 60), fix: '改用 SectionTitle(stories-helpers/examples/section-heading.tsx)或 ExampleSection,標題樣式只住一份' }]
  })
}
export const p5DsScope = (f) => f.startsWith('packages/design-system/src/') && /\.tsx$/.test(f) && f !== FILES.dataTableStories

// ── P6:無障礙頁 ───────────────────────────────────────────────────────────────────────────────
export function a11yStoryText(anatomyText) {
  const start = anatomyText.indexOf("name: '無障礙與鍵盤'")
  if (start < 0) return null
  const end = anatomyText.indexOf('\n}\n', start)
  return anatomyText.slice(start, end < 0 ? undefined : end)
}
export function a11yPageHits(path, anatomyText) {
  const story = a11yStoryText(anatomyText)
  if (story == null) return null
  const missing = [['F2', '格內鍵盤(Enter / F2 進到格裡的控件、F2 / Esc 回格導覽)'], ['編輯器名稱', '格內編輯器的名字 = 欄標題']].filter(([needle]) => !story.includes(needle))
  return missing.map(([needle, what]) => ({ rule: 'P6', path, line: anatomyText.slice(0, anatomyText.indexOf("name: '無障礙與鍵盤'")).split('\n').length, found: `缺「${needle}」`, fix: `「無障礙與鍵盤」要寫${what},並指回 data-table.spec.md「Keyboard 行為」` }))
}

/** 規格「Keyboard 行為」段(到「**Focus**」為止) */
export function keyboardSectionText(specText) {
  const start = specText.indexOf('**Keyboard 行為**')
  if (start < 0) return null
  const end = specText.indexOf('\n**Focus**', start)
  return { text: specText.slice(start, end < 0 ? undefined : end), line: specText.slice(0, start).split('\n').length }
}
/** 頁面寫了一般模式「可編輯的格是 Tab 停靠點、Enter / F2 進編輯」→ 規格段落必須有那一條,而且它指的符號還在程式裡 */
export function specKeyboardHits(path, specText, tsxText) {
  const sec = keyboardSectionText(specText)
  if (sec == null) return null
  const bullet = sec.text.split('\n').find((l) => /^- Enter \/ F2\(一般模式/.test(l))
  if (!bullet || !/Tab 停靠點/.test(bullet) || !/`cellIsTabStop`/.test(bullet)) {
    return [{ rule: 'P6', path, line: sec.line, found: '「Keyboard 行為」缺一般模式 Enter / F2 那一條(可編輯格是 Tab 停靠點、Enter / F2 進編輯,指向 `cellIsTabStop`)', fix: '補那一條;「無障礙與鍵盤」頁寫的規則,它指回的段落裡必須找得到' }]
  }
  if (!/\bcellIsTabStop\b/.test(tsxText)) {
    return [{ rule: 'P6', path, line: sec.line, found: '一般模式 Enter / F2 那一條指的 `cellIsTabStop` 已不在 data-table.tsx', fix: '符號指標過期:改指現在決定「格是不是 Tab 停靠點」的那個符號' }]
  }
  return []
}

// ── P7:story 名稱的機翻空格 ───────────────────────────────────────────────────────────────────
const CJK_SPACE_CJK = /[一-鿿] [一-鿿]/
/** P7 的範圍:全 DS 的 story 檔(BL-024 前只看 DataTable / TreeView 兩個目錄) */
export const p7Scope = (f) => f.startsWith('packages/design-system/src/') && /\.stories\.tsx$/.test(f)
export function storyNameHits(path, text) {
  const hits = []
  text.split('\n').forEach((line, i) => {
    const m = line.match(/^\s*name:\s*'([^']*)'/)
    if (m && CJK_SPACE_CJK.test(m[1])) hits.push({ rule: 'P7', path, line: i + 1, found: m[1], fix: '中文字之間不留空格(英文、數字、符號兩側的空格照留)' })
  })
  return hits
}

// ── P8:指向不進版控的東西 ─────────────────────────────────────────────────────────────────────
// decisions.json 前面不准緊貼字母 / 數字 / 底線 / 連字號:`governance/decisions/user-decisions.json` 是進版控的決策登記簿,不是死指標
// (與 t5 線同一刀 `(?<![\w-])decisions\.json`,兩線合併取聯集)。invention-audit 那份是 `decisions/decisions.json`,前面是 /,照抓。
const UNVERSIONED_POINTER = /交付報告|tmp\/work-|invention-audit\/|(?<![\w-])decisions\.json|待決題 D\d+|ssot-consolidated\/|user-answers-[\d-]+\.md/g
export function unversionedPointerHits(path, text) {
  const hits = []
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(UNVERSIONED_POINTER)) hits.push({ rule: 'P8', path, line: i + 1, found: m[0], fix: 'tmp/ 不進版控(.gitignore「tmp/」),clone 下來找不到:改指待辦總帳 governance/planning/2026-09-25-interaction-and-hover-remediation.md 的列,或直接寫出題目本身' })
  })
  return hits
}

// ── P9:TreeView 設計規格頁「焦點在列上的按鈕」按鍵表 ─────────────────────────────────────────────
const RETIRED_BUTTON_KEYS = [/讓給它自己開選單/, /<Td mono>Shift\+Tab<\/Td><Td>回到這一列/]
export function treeButtonKeyHits(path, text) {
  return text.split('\n').flatMap((line, i) => (RETIRED_BUTTON_KEYS.some((re) => re.test(line))
    ? [{ rule: 'P9', path, line: i + 1, found: line.trim().slice(0, 60), fix: '照 tree-view.spec.md「鍵盤導覽」:選單鈕上 ↑ ↓ 一樣換列(開選單用 Enter / Space);Tab / Shift+Tab 都一下離開整棵樹' }] : []))
}

// ── P10:刪除選單項的紅字 ──────────────────────────────────────────────────────────────
/** 開頭標籤可以跨行;`>` 前允許一層箭頭函式的 `=>` */
const TRASH_MENU_ITEM = /<(?:DropdownMenuItem|ContextMenuItem|MenuItem)\b(?:=>|[^>])*?=\{Trash2?\}(?:=>|[^>])*>/g
export function destructiveMenuItemHits(path, text) {
  return [...text.matchAll(TRASH_MENU_ITEM)].filter((m) => !m[0].includes('text-error') && !/^\s*移[到至]垃圾桶/.test(text.slice(m.index + m[0].length)))
    .map((m) => ({ rule: 'P10', path, line: text.slice(0, m.index).split('\n').length, found: m[0].replace(/\s+/g, ' ').slice(0, 60), fix: '加 className="text-error"(dropdown-menu.spec.md:不可逆動作的圖示與字都用 text-error)' }))
}
export const p10Scope = (f) => f.startsWith('packages/design-system/src/') && /\.(tsx|ts|md)$/.test(f)

// ── 掃描 ───────────────────────────────────────────────────────────────────────────────────────
const SCAN_ROOTS = ['packages/design-system/src', 'packages/design-system/ds-canonical', 'scripts']
const SCAN_EXT = /\.(md|ts|tsx|mjs|css|json)$/
const SKIP_DIR = new Set(['node_modules', 'test-fixtures', 'storybook-static', 'dist'])
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name)) continue
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) walk(p, out)
    else if (SCAN_EXT.test(name)) out.push(p)
  }
  return out
}

export function analyze(files, read) {
  const hits = []
  const instrument = []
  // P8 的檔案清單(P1 已收進 owner-claims C6(d))
  const scanned = files.filter((f) => f !== SELF && f !== META)
  if (scanned.length === 0) instrument.push('P8 掃到 0 個檔')
  // P2
  const tsx = read(FILES.dataTableTsx)
  const threshold = readVirtualThreshold(tsx)
  if (threshold == null) instrument.push('P2 在 data-table.tsx 讀不到 VIRTUAL_THRESHOLD')
  else {
    const dtDocs = files.filter((f) => f.startsWith(`${DT}/`) && (/\.stories\.tsx$/.test(f) || /\.spec\.md$/.test(f)))
    if (dtDocs.length === 0) instrument.push('P2 掃到 0 個 DataTable story / spec')
    for (const f of dtDocs) hits.push(...thresholdHits(f, read(f), threshold))
  }
  // P3
  hits.push(...liveRegionClaimHits(FILES.dataTableSpec, read(FILES.dataTableSpec), tsx))
  hits.push(...liveRegionClaimHits(FILES.dataTableDefects, read(FILES.dataTableDefects), tsx))
  // P4
  for (const f of [FILES.treeViewTsx, FILES.treeViewSpec]) hits.push(...retiredPhraseHits(f, read(f)))
  // P5
  hits.push(...handCopiedHeadingHits(FILES.dataTableStories, read(FILES.dataTableStories)))
  const p5ds = files.filter(p5DsScope)
  if (p5ds.length === 0) instrument.push('P5 全 DS 掃到 0 個 .tsx')
  for (const f of p5ds) hits.push(...dsHeadingCopyHits(f, read(f)))
  // P6
  const p6 = a11yPageHits(FILES.dataTableAnatomy, read(FILES.dataTableAnatomy))
  if (p6 == null) instrument.push('P6 讀不到 DataTable 設計規格「無障礙與鍵盤」那則 story')
  else hits.push(...p6)
  const p6spec = specKeyboardHits(FILES.dataTableSpec, read(FILES.dataTableSpec), tsx)
  if (p6spec == null) instrument.push('P6 讀不到 data-table.spec.md「Keyboard 行為」段')
  else hits.push(...p6spec)
  // P7
  const named = files.filter(p7Scope)
  if (named.length === 0) instrument.push('P7 掃到 0 個 story 檔')
  for (const f of named) hits.push(...storyNameHits(f, read(f)))
  // P8
  for (const f of scanned) hits.push(...unversionedPointerHits(f, read(f)))
  // P9
  hits.push(...treeButtonKeyHits(FILES.treeViewAnatomy, read(FILES.treeViewAnatomy)))
  // P10:掃到 0 個帶垃圾桶的選單項 = 正規表示式認不得現在的寫法,不讀成通過
  const p10files = files.filter(p10Scope)
  if (!p10files.some((f) => new RegExp(TRASH_MENU_ITEM.source).test(read(f)))) instrument.push('P10 掃到 0 個帶垃圾桶圖示的選單項')
  for (const f of p10files) hits.push(...destructiveMenuItemHits(f, read(f)))
  return { hits, instrument, scanned: scanned.length, threshold }
}

// ── selftest:a6390356(修前)逐字原文 → 七條各在指定行紅;修後寫法 → 0 筆 ─────────────────────────
function selftest() {
  const problems = []
  const expect = (cond, msg) => { if (!cond) problems.push(msg) }
  // P2(a6390356 data-table.principles.stories.tsx「虛擬捲動時機」的四句)
  const before = [
    `          title="height='auto' — 少量資料(< 50 筆),全部渲染"`,
    `          title="固定 height 數字 — 大量資料(> 100 筆),啟用 virtualization"`,
    `          title="❌ 100+ 筆資料用 height='auto'"`,
    `          <ExampleCaption warn>判斷法:資料筆數會穩定超過 50 就用固定 height</ExampleCaption>`,
  ].join('\n')
  const p2 = thresholdHits('x', before, 30).map((h) => h.line).join(',')
  expect(p2 === '1,2,3,4', `P2 修前四句應各紅一次(:1 :2 :3 :4),實得 ${p2}`)
  const after = [
    `          title="height='auto' — 少量資料(30 筆以內),全部渲染"`,
    `          title="固定 height — 超過 30 筆時自動虛擬捲動"`,
    `          <ExampleCaption warn>判斷法:資料會超過 30 筆、或筆數會隨使用者資料成長,就用固定 height</ExampleCaption>`,
    `          50 筆(超過虛擬門檻 30);捲動時被撐高的列進出視窗`,
    `        title="❌ 不用 DataTable 做超過 3 層的巢狀分組"`,
  ].join('\n')
  expect(thresholdHits('x', after, 30).length === 0, `P2 修後寫法(含資料筆數、與虛擬捲動無關的「超過 3 層」)應 0 筆,實得 ${JSON.stringify(thresholdHits('x', after, 30))}`)
  // P3(@cite-fixture:specBefore 是 a6390356 修前逐字原文,舊行號故意保留)
  const specBefore = '  (c) 列拖曳無客製 live region,落回 dnd-kit 英文預設字串(TreeView 有自己的,`tree-view.tsx:374-378`)。'
  expect(liveRegionClaimHits('x', specBefore, '{drag.liveRegion}').length === 1, 'P3 修前規格句應紅')
  expect(liveRegionClaimHits('x', specBefore, 'no live region here').length === 0, 'P3 程式真的沒渲染播報時,規格寫缺口是對的,應 0 筆')
  expect(liveRegionClaimHits('x', '- **拖曳播報(已有,不是待補)**:列與欄位拖曳的播報走 useDragAccessibility', '{drag.liveRegion}').length === 0, 'P3 修後寫法應 0 筆')
  // P4
  expect(retiredPhraseHits('x', '                  indicator 是 escape hatch(stepper status dot 等客製內容),消費 `<ItemPrefix>` 鎖 chevron 槽寬;').length === 1, 'P4 修前 tree-view.tsx 註解應紅')
  expect(retiredPhraseHits('x', '                  indicator = consumer 自訂的前方記號,步驟結果不走這裡(走 `status`)').length === 0, 'P4 修後註解應 0 筆')
  // P5
  const storiesBefore = [
    'const Section = ({ title }) => (',
    '    <h3 className="text-h6 font-semibold mb-[var(--layout-space-tight)]">{title}</h3>',
    ')',
    '      <div>',
    '        <h3 className="text-h6 font-semibold text-foreground mb-[var(--layout-space-tight)]">固定行高（預設）</h3>',
  ].join('\n')
  const p5 = handCopiedHeadingHits('x', storiesBefore).map((h) => h.line).join(',')
  expect(p5 === '5', `P5 修前手抄的那一行(:5)應紅、Section 自己那一行不算,實得 ${p5}`)
  expect(handCopiedHeadingHits('x', storiesBefore.split('\n').slice(0, 3).join('\n')).length === 0, 'P5 只剩 Section 一份時應 0 筆')
  // P5 共用版放行的兩面:0 份 + 渲染 <ExampleSection → 0 筆;0 份又沒用共用版 / 只在註解與 import 提到 / 兩份 → 仍紅
  const sharedImport = "import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'"
  expect(handCopiedHeadingHits('x', [sharedImport, '      <ExampleSection title="固定行高(預設)">', '      </ExampleSection>'].join('\n')).length === 0, 'P5 本檔 0 份、改用共用 ExampleSection 時應 0 筆')
  expect(handCopiedHeadingHits('x', ['      <div>', '      </div>'].join('\n')).some((h) => /0 份/.test(h.found)), 'P5 本檔 0 份又沒用共用版時應紅')
  expect(handCopiedHeadingHits('x', [sharedImport, '// 範例區段改用 ExampleSection', '      <div>'].join('\n')).some((h) => /0 份/.test(h.found)), 'P5 只在 import / 註解提到 ExampleSection、沒有真的渲染時應紅')
  expect(handCopiedHeadingHits('x', [storiesBefore.split('\n').slice(0, 3).join('\n'), storiesBefore.split('\n').slice(0, 3).join('\n'), '      <ExampleSection title="x" />'].join('\n')).some((h) => /2 份/.test(h.found)), 'P5 兩份 Section 小元件時即使也用了共用版仍應紅')
  // P6
  const a11yBefore = "export const Accessibility = {\n  name: '無障礙與鍵盤',\n  render: () => (<p>{\"  鍵盤  :一般表格模式下,用 Tab 進入表格後可操作排序與勾選;方向鍵在儲存格之間移動是試算表模式才開啟的功能\"}</p>),\n}\n"
  expect((a11yPageHits('x', a11yBefore) ?? []).length === 2, 'P6 修前(沒有 F2、沒有編輯器名稱)應紅兩筆')
  const a11yAfter = a11yBefore.replace('功能', '功能;連結格與開關格按 Enter / F2 焦點進到格裡的控件。\\n\\n  編輯器名稱  :以欄標題當名字')
  expect((a11yPageHits('x', a11yAfter) ?? ['x']).length === 0, 'P6 修後應 0 筆')
  expect(a11yPageHits('x', 'no story here') === null, 'P6 讀不到那則 story 應回報儀器失效(null)')
  // P6 規格段落(a6390356 的「Keyboard 行為」:Enter / F2 只寫試算表、Tab 只寫排序與勾選)
  const kbBefore = [
    '**Keyboard 行為**(目前實作 — `tableKeyboardHandler`):',
    '- Enter / F2:spreadsheet 模式下進 cell editing(cell 可編輯、且不是連結格 / 開關格時)',
    '- Tab:進入表格後操作排序與勾選',
    '',
    '**Focus**:table root `tabIndex=0`',
  ].join('\n')
  expect((specKeyboardHits('x', kbBefore, 'const cellIsTabStop = true') ?? []).length === 1, 'P6 修前規格段落(沒有一般模式那一條)應紅')
  const kbAfter = kbBefore.replace('- Tab:', '- Enter / F2(一般模式,`inlineEdit` 的可編輯格):**格本身是 Tab 停靠點**(`data-table.tsx` 的 `cellIsTabStop`),Enter / F2 進編輯\n- Tab:')
  expect((specKeyboardHits('x', kbAfter, 'const cellIsTabStop = true') ?? ['x']).length === 0, 'P6 修後規格段落應 0 筆')
  expect((specKeyboardHits('x', kbAfter, 'const somethingElse = true') ?? []).length === 1, 'P6 規格指的 cellIsTabStop 不在程式裡(符號指標過期)應紅')
  expect(specKeyboardHits('x', 'no keyboard section', '') === null, 'P6 讀不到「Keyboard 行為」段應回報儀器失效(null)')
  // P7
  expect(storyNameHits('x', "  name: '用 欄類型 自動渲染,不手寫 儲存格',\n  name: '展開 與 Select 語意分離',\n  name: '空 / 錯誤 / 載入中 的對應元件',").length === 3, 'P7 修前三則 story 名應紅')
  // P5 全 DS(BL-024 DT6):_field-contract-probes.tsx 修前那一行紅;改用 SectionTitle 與註解裡引用這段 markup 的那句不算;data-table.stories.tsx 走自己的判法
  const probeBefore = '        <h3 className="text-h6 font-semibold text-foreground">只選「不限」· 依內容寬(欄位內搜尋 / 不可搜尋對照)</h3>'
  expect(dsHeadingCopyHits('x', ['      <div>', probeBefore].join('\n')).map((h) => h.line).join() === '2', 'P5 全 DS:手抄的區段標題那一行(:2)應紅')
  expect(dsHeadingCopyHits('x', ['        <SectionTitle>只選「不限」· 依內容寬</SectionTitle>', ' * 一律用這支,不再手寫 `<h3 className="text-h6 font-semibold …">`;', '  // 修前:<h3 className="text-h6 font-semibold text-foreground">'].join('\n')).length === 0, 'P5 全 DS:SectionTitle 與註解行應 0 筆')
  expect(p5DsScope('packages/design-system/src/components/Field/_field-contract-probes.tsx') && !p5DsScope(FILES.dataTableStories) && !p5DsScope('packages/design-system/src/components/Field/field.spec.md'), 'P5 全 DS 範圍:含元件資料夾的 .tsx、不含 data-table.stories.tsx(它走 Section 判法)與規格檔')
  // P7 範圍(BL-024):DataTable / TreeView 以外的 story 也在範圍內;規格 / 腳本不在
  expect(['packages/design-system/src/components/BulkActionBar/bulk-action-bar.principles.stories.tsx', `${DT}/data-table.stories.tsx`, `${TV}/tree-view.stories.tsx`].every(p7Scope), 'P7 範圍應含全 DS 的 *.stories.tsx(含 DataTable / TreeView 以外的元件)')
  expect(![`${DT}/data-table.spec.md`, 'scripts/test-x.stories.tsx', 'apps/template/src/x.stories.tsx'].some(p7Scope), 'P7 範圍不含規格檔與 packages/design-system/src 以外的檔')
  expect(storyNameHits('x', "  name: '動作 變體 規則（不用 主要）',\n  name: '提示 橫幅 — 用 Alert 不自刻',").length === 2, 'P7 BulkActionBar 原則頁修前兩則應紅')
  expect(storyNameHits('x', "  name: '用欄類型自動渲染,不手寫儲存格',\n  name: '展開與 Select 語意分離',\n  name: '空 / 錯誤 / 載入中的對應元件',\n  name: '進階篩選 — 各種狀態',").length === 0, 'P7 修後(英文 / 符號兩側的空格照留)應 0 筆')
  // P8(複驗抓到的四處原文)
  const p8Before = [
    '//   (這兩段間距是照抄前的原值;「標題 ↔ 說明」該是多少,layoutSpace.spec.md 目前沒有明文 —— 見交付報告的逐段推導表,未拍板前不改。)',
    '            代價照實記:滑鼠點過排序區後 ⌄ 會留到焦點離開(r1b DT-06 同族,交付報告)。',
    ' *      清單在 r1b datatable 交付報告;本閘只守這兩個元件(已清零)。',
    ' *  (而且「DS 只做桌機」的前提另有待決題 D12 / D18),本閘不替它決定。',
    '見 tmp/work-2026-10-13/invention-audit/decisions/decisions.json',
    // 2026-11-03 n4 兩支閘的修前原文(沒寫 tmp/ 前綴,舊的正規式抓不到)
    ' * 規格(user 2026-10-30 第十五〜十七輪,逐字在工作資料夾 ssot-consolidated/user-answers-2026-10-27.md;規範住 data-table.spec.md「Multi-sort header」列):',
    ' * 規格來源:user 2026-10-30 第十五〜十七輪(逐字在工作資料夾 ssot-consolidated/user-answers-2026-10-27.md):',
  ].join('\n')
  const p8 = unversionedPointerHits('x', p8Before).map((h) => h.line).join(',')
  expect(p8 === '1,2,3,4,5,5,5,6,6,7,7', `P8 修前四處 + 一行 tmp 路徑 + n4 兩行原話檔指標應各紅(:1 :2 :3 :4、:5 三個、:6 :7 各兩個),實得 ${p8}`)
  const p8After = [
    '//   沒講標題 ↔ 它自己的說明 —— 規範缺口,待 user 拍板,登記在待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` R1b-DT7;拍板前不改。)',
    ' *  (而且「DS 只做桌機」這個前提還有兩題等 user 決定:「lg 密度給什麼情境用」「Tooltip 規格裡的觸控理由怎麼改」),本閘不替它決定。',
    "const ESCAPE_KEY = 'Escape' // D12 不是待決題編號的寫法不算",
    "  assert.ok(!reg.entries.some((e) => verifiedBy(e).some((s) => /user-answers-2026-10-21/.test(s.locator))), '沒有任何驗過的條目拿 user-answers(原話的出處)當驗證來源')",
    ' * 規格(user 2026-10-30 15:26 / 17:08 / 17:09(台灣時間)對話;規範與原話住 data-table.spec.md「Multi-sort header」列):',
    ' * 規格來源:user 2026-10-30 15:26 / 17:08(台灣時間)對話;規範與原話住 data-table.spec.md「Multi-sort header」列。本表直接驗的幾句原話:',
    // 進版控的決策登記簿(t5 線):檔名結尾也是 decisions.json,但前面緊貼連字號 → 不是 invention-audit 那份,不算死指標
    ' * 決策出處住 governance/decisions/user-decisions.json(進版控)。',
  ].join('\n')
  expect(unversionedPointerHits('x', p8After).length === 0, `P8 修後寫法應 0 筆,實得 ${JSON.stringify(unversionedPointerHits('x', p8After))}`)
  // P9(6d5bff68d 修前的兩列)
  const p9Before = ['<tr><Td mono>↑ / ↓</Td><Td>回到上 / 下一列(選單鈕的 ↓ 讓給它自己開選單)</Td></tr>', '<tr><Td mono>Tab</Td><Td>一下就離開整棵樹</Td></tr>', '<tr><Td mono>Shift+Tab</Td><Td>回到這一列</Td></tr>'].join('\n')
  expect(treeButtonKeyHits('x', p9Before).map((h) => h.line).join() === '1,3', 'P9 修前兩列(:1 :3)應各紅一次')
  expect(treeButtonKeyHits('x', '<tr><Td mono>↑ / ↓</Td><Td>回到上 / 下一列(選單鈕也一樣;開選單用 Enter / Space)</Td></tr>\n<tr><Td mono>Tab / Shift+Tab</Td><Td>一下就離開整棵樹</Td></tr>\n<tr><Td mono>←</Td><Td>已是第一顆 → 回到這一列</Td></tr>').length === 0, 'P9 修後寫法應 0 筆')
  // P10(修前的範例原文;跨行與箭頭函式都要認得)
  const p10Before = ['<DropdownMenuItem startIcon={Trash2} onClick={() => setDeleting(row)}>刪除</DropdownMenuItem>', '<DropdownMenuItem', '  startIcon={Trash2}', '  onSelect={() => remove()}', '>刪除</DropdownMenuItem>', '<DropdownMenuItem startIcon={Pencil}>編輯</DropdownMenuItem>'].join('\n')
  expect(destructiveMenuItemHits('x', p10Before).map((h) => h.line).join() === '1,2', `P10 修前兩種寫法(:1 :2)應各紅一次,實得 ${JSON.stringify(destructiveMenuItemHits('x', p10Before))}`)
  expect(destructiveMenuItemHits('x', '<DropdownMenuItem startIcon={Trash2} className="text-error" onClick={() => setDeleting(row)}>刪除</DropdownMenuItem>\n<DropdownMenuItem onSelect={() => remove()} startIcon={Trash2} className="text-error">刪除</DropdownMenuItem>\n<Button startIcon={Trash2} danger>刪除</Button>').length === 0, 'P10 修後寫法(與不是選單項的按鈕)應 0 筆')
  expect(destructiveMenuItemHits('x', '<DropdownMenuItem startIcon={Trash2}>移到垃圾桶</DropdownMenuItem>\n<DropdownMenuItem startIcon={Trash2}>永久刪除</DropdownMenuItem>\n<DropdownMenuItem startIcon={Trash2}>從垃圾桶刪除</DropdownMenuItem>').map((h) => h.line).join() === '2,3', 'P10 只放過可以還原的「移到垃圾桶」,其他刪除照紅')
  return problems
}

if (SELFTEST) {
  const problems = selftest()
  if (problems.length) {
    console.log(`✗ data-table-tree-view-doc selftest:\n  ${problems.join('\n  ')}`)
    process.exit(1)
  }
  console.log('✓ data-table-tree-view-doc selftest:P2–P10 各自在修前原文紅、修後寫法 0 筆(兩面對照;P1 在 owner-claims C6(d))')
  process.exit(0)
}

const files = SCAN_ROOTS.flatMap((r) => walk(join(ROOT, r))).map((p) => relative(ROOT, p))
const cache = new Map()
const read = (f) => { if (!cache.has(f)) cache.set(f, readFileSync(join(ROOT, f), 'utf8')); return cache.get(f) }
const { hits, instrument, scanned, threshold } = analyze(files, read)
if (instrument.length) {
  console.log(`✗ INSTRUMENT-FAIL data-table-tree-view-doc:${instrument.join(';')} —— 沒有量到,不讀成通過`)
  process.exit(2)
}
for (const h of hits) console.log(`✗ ${h.rule} ${h.path}:${h.line} 「${h.found}」\n    修法:${h.fix}`)
if (hits.length) {
  console.log(`\n✗ data-table-tree-view-doc:${hits.length} 筆(掃 ${scanned} 檔;VIRTUAL_THRESHOLD = ${threshold})`)
  process.exit(1)
}
console.log(`✓ data-table-tree-view-doc:P2–P10 0 筆(掃 ${scanned} 檔;VIRTUAL_THRESHOLD = ${threshold})`)
