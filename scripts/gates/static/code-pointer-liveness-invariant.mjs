#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/audit-prompts.md#2. SSOT dead link 「程式符號指標,那個符號必須真的定義在那支檔裡,只在註解提到不算」
 * DS 文件裡「`某檔.ts(x)` `某符號`」這種指標,那個符號必須真的定義在那個檔裡。
 *
 * 為什麼要這支(2026-10-21,r1b fields F4):「+N」量測的 `useOverflowCount` 2026-10-13 從 `combobox.tsx` 搬到
 * `OverflowIndicator/overflow-tag-list.tsx`,規格、程式註解、設計規格頁的指標沒跟著改 —— `combobox.spec.md` 仍寫「`combobox.tsx` `useOverflowCount`」,
 * 讀的人點過去找不到。同一次全 DS 掃描另抓到 `tree-view.spec.md` 仍說消費「`select-menu.tsx` `SelectMenuLiveStatus`」(那個元件早已收進
 * Command 根的 `CommandEmptyStatus`)。這跟 `check-dangling-infra-ref.mjs` 是同一種病(文件寫的東西不在了):那支查 hook 與腳本檔名,這支查程式符號。
 *
 * 判準:packages/design-system/src 底下的 .md / .ts / .tsx,同一行裡「反引號包住的檔名(.ts / .tsx / .mjs)」緊接「反引號包住的識別字」=
 * 一個指標;檔名解析成 DS 裡的那一支檔(相對路徑、或全 DS 唯一的檔名),那支檔裡必須有這個識別字的**定義**(function / const / class /
 * interface / type / enum / export { … } / 物件或介面的欄位 / 解構參數)—— 只在註解裡提到不算。
 * 放行:(a) 指標所在的那一句明講是歷史(曾是 / 之前 / 原本 / 搬出 / 搬到 / 改名 / 已移除 / 退役 / 修前 / 當時 / 舊);(b) 指的不是 DS 的檔
 * (同一句是 GitHub 等外部原始碼的連結、或檔名在 DS 裡找不到 / 有多支同名又分不出是哪一支 —— 這幾種量不了,不判)。
 *
 * 第二條(2026-12-12,BL-378 L-05):DS 規格 / README(packages/design-system/src 的 .md)裡反引號包住的 hook 名(`useXxx` / `useXxx()`)與
 * JSX 元件名(`<Xxx …>`)、裸的多段 PascalCase 名(`FileDropzone`;2026-12-12 規格核對 pointers-review.md 必修 4 擴入 —— L-05 自己舉的例子就是裸名)
 * 必須在 DS 程式碼(非註解)裡出現過 —— 修前 8 份規格寫「引入 `useControllableState`」(DS 的 hook 叫
 * `useControllable`,hooks/use-controllable.ts)、breadcrumb.spec 寫 `<TruncatedLabel>`(實際 `<TruncatedText>`)、patterns/README 寫
 * `useOverflowItems`(實際 `useScrollEdges` / `useOverflowIndices`)。放行:同一句講明是歷史、同一句是外部來源(網址 / 世界級 DS 或函式庫名)、
 * 反例(❌ / eg. / 例如)、段落標題講明是歷史(歷史 / 沿革 / 來由 / 經過);JSX 與裸名另放行假設句(未來 / 為什麼不 / 而非 / 專用 / 評估)、
 * 否定句(不叫 / 不另取 / 沒有別處用 —— 講的正是 DS 沒有這個名字)與 React 內建元件;裸名另放行「同段(連續非空行,表格整張一段)寫了外部來源」
 * —— 裸名多半是別家的內部零件(MUI `CalendarTransitionProps`、Carbon `ModalHeader`),別家名字常寫在同段上一行;代價:同段提到別家時,
 * DS 自己寫錯的裸名也放過,hook 與 JSX 仍要同一句講明。單段名(`Button`)與全大寫縮寫開頭(`HTMLElement`)不收:前者多半是一般名詞、後者是平台型別。
 *
 * 第三條(2026-12-12,BL-378 L-06 / L-08):變更帳本(packages/design-system/ds-changes.json)記為已移除 / 已改名、而且現在不存在的名字
 * (清單 = packages/design-system/tools/changes/ledger.mjs 的 removedNamesProjection,消費端寫入檢查讀的同一份),不得在 DS 的 .md / .ts / .tsx / .css
 * 裡用現在式出現 —— 修前 6 處程式註解與規格寫「DataTable `rowHeight="hug"` 的 cell」(0.1.0-beta.160 已移除),motion.spec 把 0.1.0-beta.149
 * 已退場的 `--motion-delay-plain` / `-rich` / `-close` 列成現行 token。查的形狀:CSS 變數名(整個名字,`--a-b` 不算 `--a`)、子路徑、
 * 帶元件的參數(`<DataTable rowHeight=` / `DataTable rowHeight=`)、帳本 fix 對到 null 的參數值(`rowHeight="hug"`)。匯出名不查(DS 內部仍有
 * 同名的內部符號、升版對照表都寫舊名,逐字比只會誤紅)。放行:那一句講明是歷史(第二條的字樣 + 原 / 收回 / 退場 / 升版對照 / 帳本 /
 * 「0.1.0-beta.N」/ 原話 / 引了 commit);.md 那一行在名字之前有「歷史:」;.ts / .tsx / .css 的註解常斷成多行,看前一行到後兩行。
 *
 * 第四條(2026-12-22,BL-820):規格(packages/design-system/src 的 .md)提到的範例名稱必須真的存在 —— 範例改名後規格沒跟著改,讀的人在 Storybook 找不到。
 *   名稱在、但那一則只供測試(test-only)而同一句沒講明 → 一樣紅(BL-973);「`元件名`「範例名」」的寫法只看這一點,因為它也可能是規格段名。
 * 查的形狀:「`某檔.stories.tsx`「名稱」」查那支檔;「範例「名稱」」「story「名稱」」「展示「名稱」」「設計原則「名稱」」「設計規格「名稱」」(後面緊接的
 * 「…」「…」也算)查全部範例檔。去掉空白、引號與反引號,全形標點換半形後,在範例檔(去掉註解)找得到這串字就算存在(名稱、段落標題、格子說明都可以引)。
 * 放行:那一句講明是歷史、是外部來源(網址 / 別家設計系統或規範)、名稱裡有「…」(刻意節錄),以及「刻意展示「…」」(在講示範什麼,不是範例名)。
 *
 * @gate-contract
 *   保證: DS 文件裡「`檔名` `符號`」指標的符號真的定義在那支檔裡(不是已搬走 / 已改名的舊位置);DS 規格裡反引號的 hook 名與 JSX 元件名真的存在於 DS 程式碼;
 *         帳本記為已移除的名字不在 DS 的規格與程式註解裡以現在式出現;規格提到的範例名稱真的在範例檔裡
 *   紅: 任一指標的符號不在那支檔裡、而且那一行沒講明是歷史 → 指名檔案:行號與指標,exit 1;a6390356 的原始碼紅 2 個(combobox.spec.md「欄位內搜尋框的寬度」、tree-view.spec.md「鍵盤重排」)。
 *       第二條:規格裡的 hook / JSX 元件名 / 裸名在 DS 程式碼找不到、也沒有上面的放行 → 指名檔案:行號與名字,exit 1;0559e351 的原始碼紅 16 個(useControllableState 11、TruncatedLabel、useField、useBreakpoint、ActionBar、useOverflowItems);
 *       擴到裸名後 6ff7bd82 的原始碼紅 18 個(多出 field.spec.md「已宣告 block」那一條的 `FileDropzone`、breadcrumb.spec.md「Single-line + Overflow / 長路徑處理」 `TruncateCell`),c0912f31 之後 0 個
 *       第三條:帳本已移除的名字以現在式出現 → 指名檔案:行號、名字與帳本條目 id,exit 1;帳本讀不到任何已移除的名字 = 儀器失效,exit 1;
 *       6ff7bd82 的原始碼紅 10 個(rowHeight="hug" 6:combobox.tsx、field.spec.md ×2、person-display.tsx、select.tsx、textarea.tsx;
 *       --motion-delay-plain / -rich / -close 3:motion.spec.md;--sidebar-width-min 1:sidebar.spec.md)
 *       第四條:規格提到的範例名稱在範例檔裡找不到、也沒有上面的放行 → 指名檔案:行號與名稱,exit 1;一個範例名稱都沒讀到 = 儀器失效,exit 1
 *   綠: 全部指標都解得到定義;--selftest 的對照組(以 cases 為準:搬走了紅 / 同一句標了歷史放行 / 真的在放行 / 只在註解提到仍紅 /
 *       別句的「修前」不放行這一句 / 外部原始碼不判;第二條:不存在的 hook 紅 / 外部來源放行 / 存在的 hook 放行 / 不存在的 JSX 紅 /
 *       假設句的 JSX 放行 / React 內建放行 / 歷史放行 / 裸名不存在紅 / 裸名存在放行 / 同段寫了外部來源放行裸名 / 同段外部不放行 hook /
 *       否定句放行 / 歷史標題的整段放行 / 單段名不判;第三條:已移除的 token 現在式紅 / 同句講明退場放行 / 帶元件的參數值紅 /
 *       「歷史:」之後放行 / 名字只是前綴相同不判 / 程式註解下一行講明退場放行 / 不帶元件的同名參數不判;
 *       第四條:名稱不存在紅 / 存在放行 / 指定的檔裡沒有就紅、別檔有也一樣 / 連寫的第二個也查 / 只在註解提到仍紅 / 歷史、外部、刻意展示放行)每次都跑,
 *       並要求這一趟至少解出 50 個指標(量具真的在讀,不是空掃)
 *
 * 用法:node scripts/gates/static/code-pointer-liveness-invariant.mjs [--selftest]
 */
import { loadCsf } from 'storybook/internal/csf-tools'
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, dirname, resolve, basename, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { removedNamesProjection } from '../../../packages/design-system/tools/changes/ledger.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const SRC = join(ROOT, 'packages/design-system/src')
const POINTER = /`((?:\.{1,2}\/)?[\w./-]*?([\w-]+\.(?:tsx?|mjs)))`\s*(?:的\s*)?`([A-Za-z_$][\w$]*)`/g
const HISTORY = /曾是|之前|原本|原 `|原名|搬出|搬到|搬進|改名|已移除|移除了|退役|修前|當時|舊的|舊名|2026-\d\d-\d\d 前/
const EXTERNAL = /https?:\/\/|github\.com|node_modules|@radix-ui|dist\/index/
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「實量 645 個指標,下限 50 個」
const MIN_RESOLVED = 50

function walk(dir, out = [], ext = /\.(md|tsx?)$/) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e)
    const st = statSync(p)
    if (st.isDirectory()) { if (e !== 'node_modules') walk(p, out, ext) } else if (ext.test(e)) out.push(p)
  }
  return out
}

/** 那支檔裡有沒有這個識別字的定義(只在註解裡提到不算) */
export function definesSymbol(source, symbol) {
  const code = maskComments(source)
  const s = symbol.replace(/\$/g, '\\$')
  return new RegExp(`(?:function\\s*\\*?\\s+${s}\\b|(?:const|let|var|class|interface|type|enum)\\s+${s}\\b|export\\s*\\{[^}]*\\b${s}\\b|^\\s*(?:readonly\\s+)?['"]?${s}['"]?\\??\\s*[:=(]|[{,]\\s*${s}\\s*[,}=:])`, 'm').test(code)
}

// ── 第二條:規格裡的 hook / JSX 元件名必須存在(BL-378 L-05)──
const HOOK_NAME = /`(use[A-Z][\w$]*)(?:\(\))?`/g
const JSX_NAME = /`<([A-Z][A-Za-z0-9]+)[^`]*>`/g
// 裸的多段 PascalCase 名(`FileDropzone` / `CalendarTransitionProps`):反引號裡只有這個名字。單段名(`Button`)與全大寫縮寫開頭(`HTMLElement`)不收 ——
// 前者多半是一般名詞、後者是平台型別;2026-12-12 規格核對 pointers-review.md 必修 4 擴進來(L-05 自己舉的例子就是裸名)
const BARE_NAME = /`([A-Z][a-z0-9]+(?:[A-Z][a-z0-9]+)+)`/g
const EXTERNAL_SOURCE = /https?:\/\/|github\.com|node_modules|@[a-z-]+\/|消費端|\b(Agent SDK|WM|MUI|Material|Ant|antd|Radix|Fluent|Mantine|AG ?Grid|Polaris|Atlassian|Atlaskit|Carbon|React Aria|Spectrum|Headless|Base UI|Chakra|Primer|Gestalt|SLDS|TanStack|dnd-kit|cmdk|Vaul|Sonner|react-day-picker|FullCalendar|Linear|Notion|Jira|Figma|Slack|Google|lucide)\b/i
const SYMBOL_HISTORY = /曾|之前|原本|原名|取代(?:原本|原|內部|舊)|搬出|搬到|搬進|改名|已移除|移除了|退役|修前|當時|舊的|舊名|過往|2026-\d\d-\d\d 前/
const ANTI_EXAMPLE = /❌|eg\.|e\.g\.|例如|例:/
const HYPOTHETICAL = /未來|future|為什麼不|而非|類自帶|專用|領域|評估|假設/i
// 否定句(「不叫 `InfoButton`」「項目不另取 `ContextMenuItem`」「全 DS 沒有別處用 `OverLimit`」):講的正是 DS 裡沒有這個名字
const NEGATION = /不叫|不另取|不取名|沒有別處用|不撞名/
// 段落標題講明是歷史的整段(「### 歷史教訓」「#### 來由」)
const HISTORY_HEADING = /歷史|沿革|來由|經過/
// React 內建元件(Activity = React 19.2 起內建,https://react.dev/reference/react/Activity)
const REACT_BUILTINS = new Set(['Profiler', 'Suspense', 'Fragment', 'StrictMode', 'Activity'])

/** DS 程式碼(去掉註解)裡出現過的識別字 */
export function codeWords(sources) {
  const words = new Set(REACT_BUILTINS)
  for (const src of sources) for (const w of maskComments(src).match(/[A-Za-z_$][\w$]*/g) ?? []) words.add(w)
  return words
}

/** 核心判定(第二條):一份 .md 的文字 → 找不到的 hook / JSX 元件名 */
export function findMissingSymbols(text, words) {
  const bad = []
  let checked = 0
  const lines = text.split('\n')
  // 每一行所在的段落(連續非空行;表格整張算一段)—— 裸名多半在講別家的內部零件,別家的名字常寫在同段的上一行
  const paragraphOf = []
  for (let i = 0; i < lines.length;) {
    if (!lines[i].trim()) { paragraphOf[i] = ''; i += 1; continue }
    let j = i
    while (j < lines.length && lines[j].trim()) j += 1
    const para = lines.slice(i, j).join('\n')
    for (let k = i; k < j; k += 1) paragraphOf[k] = para
    i = j
  }
  let heading = ''
  let fence = false
  lines.forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence
    if (!fence && /^#{1,6}\s/.test(line)) heading = line
    const judge = (m, name, extraSkip, paragraphExternal = false) => {
      checked += 1
      if (words.has(name)) return
      const sentence = sentenceAround(line, m.index, m.index + m[0].length)
      if (EXTERNAL_SOURCE.test(sentence) || SYMBOL_HISTORY.test(sentence) || ANTI_EXAMPLE.test(sentence) || HISTORY_HEADING.test(heading)) return
      if (extraSkip && (HYPOTHETICAL.test(sentence) || NEGATION.test(sentence))) return
      if (paragraphExternal && EXTERNAL_SOURCE.test(paragraphOf[i])) return
      bad.push({ line: i + 1, name: m[0], text: line.trim().slice(0, 160) })
    }
    for (const m of line.matchAll(HOOK_NAME)) judge(m, m[1], false)
    for (const m of line.matchAll(JSX_NAME)) judge(m, m[1], true)
    for (const m of line.matchAll(BARE_NAME)) judge(m, m[1], true, true)
  })
  return { bad, checked }
}

// ── 第三條:帳本已移除的名字不在現在式出現(BL-378 L-06 / L-08)──
const REMOVED_HISTORY = new RegExp(SYMBOL_HISTORY.source + '|原 |原\\(|原\\uFF08|原 `|原表|收回|退場|已刪|升版對照|帳本|ds-changes|前叫|前是|前只|前另有|0\\.1\\.0-beta\\.\\d+|歷史|原話|`[0-9a-f]{7,40}`')
const HISTORY_PARAGRAPH = /歷史[:\uFF1A]/
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** 帳本 → 要查的名字與寫法(每筆 { name, id, re })。ledger = ds-changes.json 的內容 */
export function removedNamePatterns(ledger) {
  const entries = new Map(Object.values(ledger.releases ?? {}).flatMap((r) => r.changes ?? []).map((c) => [c.id, c]))
  const out = []
  for (const row of removedNamesProjection(ledger)) {
    if (row.kind === 'token' || row.kind === 'subpath') out.push({ name: row.name, id: row.id, re: new RegExp(`${esc(row.name)}(?![\\w/-])`, 'g') })
    else if (row.kind === 'prop') {
      const c = esc(row.component)
      out.push({ name: `${row.component} ${row.name}`, id: row.id, re: new RegExp(`(?:<${c}\\b[^>\\n]{0,80}?|\\b${c}\\s{0,2})\\b${esc(row.name)}=`, 'g') })
      const fix = entries.get(row.id)?.fix
      if (fix?.op === 'rename-prop' && fix.values) {
        for (const [value, to] of Object.entries(fix.values)) {
          if (to !== null) continue
          const literal = /^(true|false|-?\d+(\.\d+)?)$/.test(value) ? `${fix.from}={${value}}` : `${fix.from}="${value}"`
          out.push({ name: literal, id: row.id, re: new RegExp(esc(literal), 'g') })
        }
      }
    }
  }
  return out
}

/** 核心判定(第三條):一份檔的文字 → 以現在式出現的已移除名字。isDoc = .md(看整句與「歷史:」);否則是程式註解(看前一行到後兩行) */
export function findRemovedNames(text, patterns, { isDoc }) {
  const bad = []
  let checked = 0
  const lines = text.split('\n')
  lines.forEach((line, i) => {
    const seen = new Set()
    for (const p of patterns) {
      for (const m of line.matchAll(p.re)) {
        checked += 1
        const sentence = sentenceAround(line, m.index, m.index + m[0].length)
        if (REMOVED_HISTORY.test(sentence)) continue
        if (isDoc && HISTORY_PARAGRAPH.test(line.slice(0, m.index))) continue
        if (!isDoc && REMOVED_HISTORY.test(lines.slice(Math.max(0, i - 1), i + 3).join(' '))) continue
        const key = p.id
        if (seen.has(key)) continue
        seen.add(key)
        bad.push({ line: i + 1, name: p.name, id: p.id, text: line.trim().slice(0, 160) })
      }
    }
  })
  return { bad, checked }
}

// ── 第四條:規格提到的範例名稱真的存在(BL-820)──
const STORY_REF = /(?:([\w.-]+\.stories\.tsx)`?\s*(?:的\s*)?|(?<!刻意)(?:範例|story|展示頁?|設計原則|設計規格)\s*)((?:「[^」\n]{2,80}」[、與和]?)+)/g
const STORY_EXTERNAL = new RegExp(EXTERNAL_SOURCE.source + '|W3C|APG|WAI|Shopify')
const COMPONENT_STORY = /`([A-Z][A-Za-z]+)`\s*「([^」\n]{2,80})」/g
const HALF_WIDTH = { '\uFF08': '(', '\uFF09': ')', '\uFF1A': ':', '\uFF0C': ',' }
/** 比名稱用:去掉空白、引號與反引號,全形標點換半形 */
const storyText = (t) => t.replace(/[\s`*"'“”‘’\\]/g, '').replace(/[\uFF08\uFF09\uFF1A\uFF0C]/g, (c) => HALF_WIDTH[c])
/** 範例檔裡看得到的字(去掉註解) */
export const storySourceText = (source) => storyText(maskComments(source))

/** 範例檔(檔名 → 原始碼)→ 判定「這個名稱的範例是不是全部只供測試」。只解析真的提到那個名稱、又有 test-only 的檔。 */
export function probeNames(sources) {
  const parsed = new Map()
  const storiesOf = (file) => {
    if (!parsed.has(file)) parsed.set(file, loadCsf(sources.get(file), { fileName: file, makeTitle: (title) => title }).parse().indexInputs)
    return parsed.get(file)
  }
  const text = new Map([...sources].map(([file, source]) => [file, storyText(source)]))
  return (name, file) => {
    const wanted = storyText(name)
    const candidates = (file ? [file] : [...sources.keys()]).filter((f) => text.get(f).includes(wanted))
    if (!candidates.some((f) => sources.get(f).includes('test-only'))) return false
    const hits = candidates.flatMap((f) => storiesOf(f).filter((s) => storyText(s.name) === wanted))
    return hits.length > 0 && hits.every((s) => s.tags.includes('test-only'))
  }
}

/** 指到只供測試的範例時,同一句要講明(讀者在側欄找不到它) */
const PROBE_NOTED = /test-only|測試|量測|驗證|夾具|閘|play/

/**
 * 核心判定(第四條):stories = Map(範例檔名 → storySourceText 的結果)。
 * onlyProbe(名稱, 檔名 | null) = 這個名稱的範例全部是 test-only → 同一句要講明,不然讀者照著找不到(BL-973)。
 */
export function findMissingStoryNames(text, stories, onlyProbe = () => false) {
  const bad = []
  let checked = 0
  text.split('\n').forEach((line, i) => {
    // 「`元件名`「範例名」」也可能是在講規格段名,所以只看它是不是只供測試的範例,不判名稱在不在
    for (const m of line.matchAll(COMPONENT_STORY)) {
      const sentence = sentenceAround(line, m.index, m.index + m[0].length)
      if (PROBE_NOTED.test(sentence) || SYMBOL_HISTORY.test(sentence) || STORY_EXTERNAL.test(sentence)) continue
      const file = `${m[1].replace(/([a-z\d])([A-Z])/g, '$1-$2').toLowerCase()}.stories.tsx`
      if (stories.has(file) && onlyProbe(m[2], file)) bad.push({ line: i + 1, name: `\`${m[1]}\`「${m[2]}」只供測試、讀者看不到`, text: line.trim().slice(0, 160) })
    }
    for (const m of line.matchAll(STORY_REF)) {
      const sentence = sentenceAround(line, m.index, m.index + m[0].length)
      if (SYMBOL_HISTORY.test(sentence) || STORY_EXTERNAL.test(sentence)) continue
      const sources = m[1] && stories.has(m[1]) ? [stories.get(m[1])] : [...stories.values()]
      for (const [, name] of m[2].matchAll(/「([^」]+)」/g)) {
        if (name.includes('…')) continue
        checked += 1
        if (!sources.some((s) => s.includes(storyText(name)))) bad.push({ line: i + 1, name: `${m[1] ? `${m[1]} ` : ''}「${name}」`, text: line.trim().slice(0, 160) })
        else if (!PROBE_NOTED.test(sentence) && onlyProbe(name, stories.has(m[1]) ? m[1] : null)) bad.push({ line: i + 1, name: `「${name}」只供測試、讀者看不到`, text: line.trim().slice(0, 160) })
      }
    }
  })
  return { bad, checked }
}

/** 指標所在的那一句(以 。;;( ) 等分句;規格常把整段寫成一行,整行看「歷史」字樣會讓同一行別處的「修前」放行無關的指標) */
function sentenceAround(line, start, end) {
  const STOP = /[。;\uFF1B\n]/
  let a = start
  while (a > 0 && !STOP.test(line[a - 1])) a -= 1
  let b = end
  while (b < line.length && !STOP.test(line[b])) b += 1
  return line.slice(a, b)
}

/** 核心判定:一份文件的文字 → 違規清單。resolveFile(ref, base) 回那支檔的內容,解不了回 null(不判)。 */
export function findDeadPointers(text, resolveFile) {
  const bad = []
  let resolved = 0
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(POINTER)) {
      const [, ref, base, symbol] = m
      const sentence = sentenceAround(line, m.index, m.index + m[0].length)
      if (EXTERNAL.test(sentence)) continue
      const source = resolveFile(ref, base)
      if (source == null) continue
      resolved += 1
      if (definesSymbol(source, symbol)) continue
      if (HISTORY.test(sentence)) continue
      bad.push({ line: i + 1, pointer: `\`${ref}\` \`${symbol}\``, text: line.trim().slice(0, 160) })
    }
  })
  return { bad, resolved }
}

function selftest() {
  const files = {
    'overflow-tag-list.tsx': 'function useOverflowCount() {}\nexport { OverflowTagList }',
    'accept.tsx': "const accept = 'image/*'\nfunction useDropTarget() {}\n/* 說明 */",
    'combobox.tsx': '// 單行 +N 由 useOverflowCount 量(見 overflow-tag-list.tsx)\nconst CustomCombobox = () => null',
  }
  const resolveFile = (_ref, base) => files[base] ?? null
  const cases = [
    { why: '符號已搬走(2026-10-13 搬到 overflow-tag-list.tsx),文件仍指舊檔 → 必須紅', text: 'Combobox 的 DOM 量測(`combobox.tsx` `useOverflowCount`)', expectBad: true },
    { why: '同一個舊位置,但那一行講明是歷史 → 放行', text: '2026-10-13 前住 `combobox.tsx` `useOverflowCount`,之後搬到 overflow-tag-list.tsx', expectBad: false },
    { why: '符號真的定義在那支檔 → 放行', text: '實作 `overflow-tag-list.tsx` `useOverflowCount`', expectBad: false },
    { why: '檔裡只有註解提到這個字(不是定義)→ 仍然紅', text: '見 `combobox.tsx` `useOverflowCount`', expectBad: true },
    { why: '定義寫在帶註解記號的字串(image/*)後面 → 看得到定義,放行', text: '實作 `accept.tsx` `useDropTarget`', expectBad: false },
    { why: '同一行別的句子講到「修前」,不放行這一句的舊指標 → 仍然紅', text: '修前欄位會跳。量測住 `combobox.tsx` `useOverflowCount`', expectBad: true },
    { why: '外部原始碼的連結(GitHub)不是 DS 的檔 → 不判', text: 'Radix `dialog.tsx` `DialogOverlayImpl`(https://github.com/radix-ui/primitives/blob/main/packages/react/dialog/src/dialog.tsx)', expectBad: false },
  ]
  const words = codeWords(['export function useControllable() {}\nconst TruncatedText = () => null\nexport function FileUpload() {}', files['accept.tsx']])
  const symbolCases = [
    { why: '第二條:規格寫的 hook 在 DS 程式碼裡不存在(實際叫 useControllable)→ 必須紅', text: '未來要改 dual-mode 需 `useControllableState` helper', expectBad: true },
    { why: '第二條:同名 hook 但那一句是外部來源(Radix)→ 放行', text: '對齊 Radix `useControllableState` 慣例', expectBad: false },
    { why: '第二條:hook 真的存在 → 放行', text: '需 `useControllable`(`hooks/use-controllable.ts`)', expectBad: false },
    { why: '第二條:hook 定義寫在帶註解記號的字串(image/*)後面 → 放行', text: '需 `useDropTarget`', expectBad: false },
    { why: '第二條:JSX 元件名不存在(實際叫 TruncatedText)→ 必須紅', text: '內部 wrap `<TruncatedLabel>` 截斷', expectBad: true },
    { why: '第二條:JSX 名字出現在假設句(為什麼用 prop 而非分離元件)→ 放行', text: '為什麼用 prop 而非分離 `<DateTimePicker>` 元件', expectBad: false },
    { why: '第二條:React 內建元件 → 放行', text: '`<Profiler>` 量 commit', expectBad: false },
    { why: '第二條:React 19.2 內建的 Activity → 放行', text: '`<Activity>` 由藏到顯之後也一樣貼 PopoverAnchor', expectBad: false },
    { why: '第二條:同一句講明是歷史 → 放行', text: '原名 `useOverflowItems`,已拆成兩支', expectBad: false },
    { why: '第二條:裸的元件名不存在(= 起點 field.spec.md 寫「新增 `FileDropzone` 等同模式加」,實際是 FileUpload variant="dropzone")→ 必須紅', text: '新增 `FileDropzone` 等同模式加', expectBad: true },
    { why: '第二條:裸的元件名真的存在 → 放行', text: '拖放區 `FileUpload` 宣告 block', expectBad: false },
    { why: '第二條:裸名是別家的內部零件,別家名字寫在同段上一行 → 放行', text: '對照 MUI 的實作:\n清除掛在 `CalendarTransitionProps` 的 onMouseLeave', expectBad: false },
    { why: '第二條:同段有別家名字只放行裸名,不放行 hook(hook 仍要同一句講明)→ 必須紅', text: '對照 MUI 的實作:\n需引入 `useControllableState`', expectBad: true },
    { why: '第二條:否定句講的正是 DS 沒有這個名字 → 放行', text: '不叫 `InfoButton` —— 這顆點了不做事', expectBad: false },
    { why: '第二條:段落標題講明是歷史 → 放行', text: '### 歷史教訓\n\n`ScrollArrow` 元件在兩處逐行複製', expectBad: false },
    { why: '第二條:單段名(一般名詞)不收 → 不判', text: '`Toast` 之類的通知', expectBad: false },
  ]
  const ledger = { releases: {
    '0.1.0-beta.149': { changes: [{ id: '0.1.0-beta.149/--motion-delay-plain', surface: 'token', target: '--motion-delay-plain', change: 'removed', do: 'x', spec: 'x' },
      { id: '0.1.0-beta.149/--sidebar-width-min', surface: 'token', target: '--sidebar-width-min', change: 'removed', do: 'x', spec: 'x' }] },
    '0.1.0-beta.160': { changes: [{ id: '0.1.0-beta.160/DataTableProps.rowHeight', surface: 'prop', target: 'DataTableProps.rowHeight', change: 'removed', fix: { op: 'rename-prop', components: ['DataTable'], from: 'rowHeight', to: 'rowHeight', values: { hug: null } }, do: 'x', spec: 'x' }] },
  } }
  const patterns = removedNamePatterns(ledger)
  const removedCases = [
    { why: '第三條:帳本已移除的 token 在規格表裡當現行名字 → 必須紅', text: '| `--motion-delay-plain` | `500ms` | Tooltip 純文字提示 |', isDoc: true, expectBad: true },
    { why: '第三條:同一個名字,那一句講明已退場 → 放行', text: '2026-11-15 前另有 CSS 名 `--motion-delay-plain`,已退場', isDoc: true, expectBad: false },
    { why: '第三條:帳本 fix 對到 null 的參數值(0.1.0-beta.160 移除)在程式註解用現在式 → 必須紅', text: '// 多行(DataTable rowHeight="hug" 的 cell)避免整列置中', isDoc: false, expectBad: true },
    { why: '第三條:.md 那一行在名字之前寫了「歷史:」→ 放行', text: '**參數**:沒有行高模式參數。歷史:2026-11-17 改名。`rowHeight="hug"` 這個名字的依據:決策頁', isDoc: true, expectBad: false },
    { why: '第三條:現行名字只是已移除名字的前綴(--sidebar-width ≠ --sidebar-width-min)→ 不判', text: '側欄寬 `--sidebar-width` 240px', isDoc: true, expectBad: false },
    { why: '第三條:程式註解斷行,下一行講明退場 → 放行', text: '/* 側欄 --sidebar-width-min\n   2026-11-13 退場 */', isDoc: false, expectBad: false },
    { why: '第三條:同名參數掛在別的元件上(Textarea 的 height 不是 DataTable 的 rowHeight)→ 不判', text: '`<Textarea rowHeight="fill">`', isDoc: true, expectBad: false },
  ]
  const stories = new Map([
    ['textarea.stories.tsx', storySourceText("export const A = { name: '放在表單欄位裡' }\n// 舊名「在 Field 內」")],
    ['field.stories.tsx', storySourceText("export const B = { name: '在 Field 內' }\nexport const C = { name: '使用者名單(可排序)' }")],
  ])
  const storyCases = [
    { why: '第四條:規格提到的範例名稱不存在(DataTable 展示「布林欄:開關與勾選」已改名)→ 必須紅', text: '範例:DataTable 展示「布林欄:開關與勾選」。', expectBad: true },
    { why: '第四條:範例存在(全形括號與空白不同也算)→ 放行', text: '範例「使用者名單（可排序）」。', expectBad: false },
    { why: '第四條:寫明了哪一支檔,名稱只在別支檔、這支檔只有註解提到 → 必須紅', text: '範例:`../Textarea/textarea.stories.tsx`「在 Field 內」', expectBad: true },
    { why: '第四條:連寫兩個名稱,第二個不存在 → 必須紅', text: '範例「在 Field 內」「試算表模式」', expectBad: true },
    { why: '第四條:同一句講明是舊名 → 放行', text: '範例「試算表模式」已移除', expectBad: false },
    { why: '第四條:外部來源的範例 → 不判', text: '依據:W3C 單選下拉範例「Listbox Popup」表', expectBad: false },
    { why: '第四條:在講示範什麼,不是範例名 → 不判', text: '某個反例刻意展示「不該用 Tabs」的產品語意', expectBad: false },
  ]
  const probeOf = probeNames(new Map([
    ['command.stories.tsx', "export default { title: 'C' }\nexport const A = { name: '對話列的封存鈕', tags: ['test-only'] }\nexport const B = { name: '換頁' }"],
    ['tabs.stories.tsx', "export default { title: 'T' }\nexport const A = { name: '換頁', tags: ['test-only'] }"],
  ]))
  stories.set('command.stories.tsx', storySourceText("'對話列的封存鈕' '換頁'"))
  stories.set('tabs.stories.tsx', storySourceText("'換頁'"))
  storyCases.push(
    { why: '第四條:指到只供測試的範例又沒講明 → 必須紅', text: '範例「對話列的封存鈕」。', expectBad: true },
    { why: '第四條:寫成「`元件名`「範例名」」也一樣 → 必須紅', text: '長相看 `Command`「對話列的封存鈕」。', expectBad: true },
    { why: '第四條:同一句講明是 test-only → 放行', text: 'test-only 範例 `Command`「對話列的封存鈕」。', expectBad: false },
    { why: '第四條:同名的有公開的一則 → 放行', text: '範例「換頁」。', expectBad: false },
    { why: '第四條:寫明的那支檔裡只有測試的那一則 → 必須紅', text: '範例:`tabs.stories.tsx`「換頁」', expectBad: true },
  )
  let ok = true
  for (const c of storyCases) {
    const got = findMissingStoryNames(c.text, stories, probeOf).bad.length > 0
    const pass = got === c.expectBad
    if (!pass) ok = false
    console.log(`${pass ? '✓' : '✗'} 對照組:${c.why}(預期${c.expectBad ? '紅' : '綠'},實得${got ? '紅' : '綠'})`)
  }
  if (patterns.length !== 4) { ok = false; console.log(`✗ 對照組:合成帳本應展開成 4 種寫法(兩個 token、一個帶元件的參數、一個參數值),實得 ${patterns.length}`) }
  for (const c of removedCases) {
    const got = findRemovedNames(c.text, patterns, { isDoc: c.isDoc }).bad.length > 0
    const pass = got === c.expectBad
    if (!pass) ok = false
    console.log(`${pass ? '✓' : '✗'} 對照組:${c.why}(預期${c.expectBad ? '紅' : '綠'},實得${got ? '紅' : '綠'})`)
  }
  for (const c of symbolCases) {
    const got = findMissingSymbols(c.text, words).bad.length > 0
    const pass = got === c.expectBad
    if (!pass) ok = false
    console.log(`${pass ? '✓' : '✗'} 對照組:${c.why}(預期${c.expectBad ? '紅' : '綠'},實得${got ? '紅' : '綠'})`)
  }
  for (const c of cases) {
    const got = findDeadPointers(c.text, resolveFile).bad.length > 0
    const pass = got === c.expectBad
    if (!pass) ok = false
    console.log(`${pass ? '✓' : '✗'} 對照組:${c.why}(預期${c.expectBad ? '紅' : '綠'},實得${got ? '紅' : '綠'})`)
  }
  return ok
}

function main() {
  const files = walk(SRC)
  const byBase = new Map()
  for (const f of files) { const b = basename(f); if (!byBase.has(b)) byBase.set(b, []); byBase.get(b).push(f) }
  const cache = new Map()
  const read = (p) => { if (!cache.has(p)) cache.set(p, readFileSync(p, 'utf8')); return cache.get(p) }
  const violations = []
  let resolved = 0
  for (const file of files) {
    const resolveFile = (ref, base) => {
      if (ref.includes('/')) {
        const rel = resolve(dirname(file), ref)
        if (existsSync(rel) && rel.startsWith(SRC)) return read(rel)
        const fromSrc = resolve(SRC, ref.replace(/^(?:\.\.?\/)+/, ''))
        if (existsSync(fromSrc)) return read(fromSrc)
      }
      const same = byBase.get(base) ?? []
      if (same.length === 1) return read(same[0])
      const near = same.filter((p) => dirname(p) === dirname(file))
      return near.length === 1 ? read(near[0]) : null
    }
    const r = findDeadPointers(read(file), resolveFile)
    resolved += r.resolved
    for (const b of r.bad) violations.push(`${relative(ROOT, file)}:${b.line} ${b.pointer} —— 那支檔裡沒有這個定義 | ${b.text}`)
  }
  const words = codeWords(files.filter((f) => /\.tsx?$/.test(f)).map(read))
  let symbolsChecked = 0
  for (const file of files.filter((f) => f.endsWith('.md'))) {
    const r = findMissingSymbols(read(file), words)
    symbolsChecked += r.checked
    for (const b of r.bad) violations.push(`${relative(ROOT, file)}:${b.line} ${b.name} —— DS 程式碼裡沒有這個 hook / 元件(改成現行名字,或在那一句講明是歷史 / 外部來源)| ${b.text}`)
  }
  const patterns = removedNamePatterns(JSON.parse(readFileSync(join(ROOT, 'packages/design-system/ds-changes.json'), 'utf8')))
  if (patterns.length === 0) {
    console.error('✗ code-pointer-liveness:帳本裡讀不到任何已移除的名字 —— 量具沒在讀(儀器失效,不是通過)')
    return 1
  }
  let removedChecked = 0
  for (const file of walk(SRC, [], /\.(md|tsx?|css)$/)) {
    const r = findRemovedNames(read(file), patterns, { isDoc: file.endsWith('.md') })
    removedChecked += r.checked
    for (const b of r.bad) violations.push(`${relative(ROOT, file)}:${b.line} ${b.name} —— 帳本 ${b.id} 已移除,這裡卻寫成現行的(改成現行寫法,或在那一句講明是歷史)| ${b.text}`)
  }
  const stories = new Map(files.filter((f) => f.endsWith('.stories.tsx')).map((f) => [basename(f), storySourceText(read(f))]))
  const onlyProbe = probeNames(new Map(files.filter((f) => f.endsWith('.stories.tsx')).map((f) => [basename(f), read(f)])))
  let storiesChecked = 0
  for (const file of files.filter((f) => f.endsWith('.md'))) {
    const r = findMissingStoryNames(read(file), stories, onlyProbe)
    storiesChecked += r.checked
    for (const b of r.bad) violations.push(`${relative(ROOT, file)}:${b.line} ${b.name} —— 範例檔裡沒有這個名稱,或只供測試(改成現在的公開範例,或在那一句講明是歷史 / 外部來源 / test-only)| ${b.text}`)
  }
  if (storiesChecked === 0) {
    console.error('✗ code-pointer-liveness:規格裡一個範例名稱都沒讀到 —— 量具沒在讀(儀器失效,不是通過)')
    return 1
  }
  if (symbolsChecked === 0) {
    console.error('✗ code-pointer-liveness:規格裡一個 hook / JSX 元件名都沒讀到 —— 量具沒在讀(儀器失效,不是通過)')
    return 1
  }
  if (resolved < MIN_RESOLVED) {
    console.error(`✗ code-pointer-liveness:只解出 ${resolved} 個指標(下限 ${MIN_RESOLVED})—— 量具沒在讀(儀器失效,不是通過)`)
    return 1
  }
  if (violations.length) {
    console.error(`✗ code-pointer-liveness:${violations.length} 個指標 / 名字找不到(已搬走 / 已改名 / 不存在;改指新位置或現行名字,或在那一句講明是歷史)`)
    for (const v of violations) console.error(`  ${v}`)
    return 1
  }
  console.log(`✓ code-pointer-liveness:${resolved} 個「\`檔名\` \`符號\`」指標全部解得到定義;規格裡 ${symbolsChecked} 個 hook / JSX 元件名都在 DS 程式碼裡;${storiesChecked} 個範例名稱都找得到;帳本 ${patterns.length} 種已移除寫法出現 ${removedChecked} 次,都在歷史句裡`)
  return 0
}

const isMain = isDirectRun(import.meta.url)
if (isMain) process.exit(process.argv.includes('--selftest') ? (selftest() ? 0 : 1) : main())
