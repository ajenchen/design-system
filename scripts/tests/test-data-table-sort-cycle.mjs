#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#九之二、Cell action primitive 分類 「循環**兩態** —— 點已排序的欄只在升冪 ↔ 降冪之間切,點表頭永遠不會變成沒排序」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#九之二、Cell action primitive 分類 「判定唯一住所 `lib/sort-cycle.ts` `nextSorting`(表頭點擊、Enter / Space、Shift 版、⌄ 選單三項全部呼叫這一支)」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#九之二、Cell action primitive 分類 「**逐欄關掉的能力,選單就不列那一項**」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#五、Filterable column 判定 「| Accessor + `meta.filterable: false`(或 `enableColumnFilter: false`)| ❌ opt-out,⌄ 選單的「依此欄篩選」一起收起 |」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#九之二、Cell action primitive 分類 「不是只有時間的欄(面板裡選不到,`lib/column-meta.ts` `canStartColumnFilter`)」
 * @gate-contract
 *   保證: DataTable 表頭排序的判定(components/DataTable/lib/sort-cycle.ts `nextSorting`)對每一種狀態轉移都回
 *        data-table.spec.md「Multi-sort header」列寫的那個結果(user 2026-11-11 R16 定案):
 *        循環兩態 —— 點已排序的欄只在升冪 ↔ 降冪之間切,點表頭永遠不會變成沒排序;第一下一律升冪、不分欄型;
 *        已排序的欄:一般點擊 = Shift+點擊 = 只翻這一欄,其他欄與順位不動(多重排序第 1 / 中間 / 最後一欄各驗);
 *        沒排序的欄:一般點擊取代全部、Shift+點擊加到最後;
 *        ⌄ 選單「取消排序」只拿掉這一欄、後面順位往前補;已排序的欄選另一方向只翻這一欄;沒排序的欄選方向取代全部;
 *        「取消排序」這一欄在排序裡就出現;「升冪 / 降冪排序」只列這一欄目前不是的那個方向;
 *        順位數字只在 ≥2 欄排序時出現、1–9 照寫、第 10 個以後「9+」;讀屏描述照實說第幾;
 *        播報 = 「這一欄發生了什麼」+「結果」(拿掉 / 換方向 / 加入 / 取代全部各一格)。
 *        另驗呼叫端(data-table.tsx)四個入口(點擊、Enter / Space、Shift 版、⌄ 三項)都只呼叫 `nextSorting` 一支,
 *        而且交給它與交給播報的「之前」是同一個值、`additive` 由 Shift + 表 / 欄允許多重排序算出(M32:值是誰算的)。
 *        **排序面板的字**(2026-11-15 A11;data-table.spec.md「Multi-sort header」列的字串那一句):`DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS`
 *        = 開放之前寫死在面板裡的 13 個字(一字未改 = 畫面不變)、升冪 / 降冪與表頭那一份同值;面板(data-table-sort-manager.tsx)收
 *        `labels?: Partial<DataTableSortManagerLabels>`、把它交給 `useI18nLabels('data-table-sort-manager', 預設, labels)`
 *        (2026-12-01 起,BL-087:取值 prop → I18nProvider → 預設;逐鍵合併住 lib/i18n `resolveI18nLabels`,「prop 勝過 I18nProvider、
 *        沒給的鍵回預設」由 i18n-labels-override-invariant 量 —— 2026-12-01 前這裡驗的是面板自己的 `resolveDataTableSortManagerLabels`,已併掉)、
 *        13 個鍵每個都有被讀,而且原始碼的字串 / JSX 文字裡**沒有任何寫死的中文**(註解不算;拖曳播報的種類 2026-12-01 起傳 `'sort'`)。
 *        **⌄ 選單的項目**(2026-11-27,workspace H42;lib/column-menu.ts `columnMenuGroups` + sort-cycle.ts `columnMenuSortItems`):
 *        沒有任何項目不畫 ⌄、分隔線只在兩組之間、整張表 `enableColumnMenu={false}` 每一欄都不畫 ⌄(判定表 7,10 格);逐欄關掉篩選 / 欄寬時選單、把手、篩選面板一起收起(判定表 8,10 格);只有時間的欄不列「依此欄篩選…」(判定表 7b,2026-12-22;修前選了打開的是一條別欄的條件);呼叫端觸發鈕與選單讀同一份清單、字走 tableLabels(labels → I18nProvider → 預設)、
 *        播報與順位描述拿同一份 tableLabels、表頭不自己判項目出不出。瀏覽器裡畫出來的樣子由 data-table-multi-sort-invariant.mjs C 段量。
 *   紅: 判定表任一格與純函式輸出不符即 exit 1(判定表列的是**期望值**,不是抄輸出);
 *        `--selftest` 換上兩份修前的行為當對照組,判定表對每一份都必須抓到 ≥ 4 格不符,抓不到 = 判定表沒在驗這條規則 → exit 1:
 *        (1) 2026-11-03 → 11-11 的三態版(升冪 → 降冪 → 清除、一般點擊清掉其他欄、⌄「取消排序」清掉全部;5db512f2 的 sort-cycle.ts 原樣搬進來);
 *        (2) 2026-11-03 以前的 TanStack v8.21.3 `toggleSorting`(add / toggle / replace / remove 分支原樣搬進來)。
 *        面板的字另有五個對照組(每一個都必須至少紅一格):預設值改一個字 / 面板把「加排序」寫回死字 /
 *        面板不把 labels 交給 useI18nLabels / 面板不讀 I18nProvider(只合併 prop 與預設 = 2026-12-01 前)/ 拖曳把手的讀屏名稱寫回死字。
 *        ⌄ 選單另有一個對照組 = 0.1.0-beta.151 的 data-table.tsx 寫法(觸發鈕一律畫、能排序時排序項後固定一條分隔線),判定表 7 必須抓到 ≥ 3 格;
 *        `--src=<修前那份 data-table.tsx>` 跑呼叫端那段,⌄ 選單幾列必紅。
 *        `--manager-src=<檔>` 改讀另一份面板原始碼(拿 2026-11-15 前那份來跑,面板那幾格必須紅)。
 *   綠: 全部相符時綠;純函式無時鐘、無隨機、無 DOM,重複跑結果恆等。
 *
 * 規格來源:user 2026-11-11 R16 定案(「循環:兩態」;已排序的欄一般點擊 = Shift+點擊;⌄ 選單「取消排序」只拿掉這一欄),
 * 原話逐字住 data-table.spec.md「Multi-sort header」列;2026-10-30 的「1. 就用ds的字眼就好」「4. 不要限制欄數,超過一律9+」仍有效。
 *
 * Run: `node scripts/tests/test-data-table-sort-cycle.mjs`(`--selftest` 跑對照組)
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

// 原始碼用 `@/design-system/…` 引共用小工具(sort-cycle.ts 的 formatCount):純 node 不認得這個別名,照 tsconfig 的 paths 轉成原始檔
registerHooks({
  resolve: (specifier, context, next) => (specifier.startsWith('@/design-system/')
    ? next(new URL(`../../packages/design-system/src/${specifier.slice('@/design-system/'.length)}.ts`, import.meta.url).href, context)
    : next(specifier, context)),
})
const real = await import('../../packages/design-system/src/components/DataTable/lib/sort-cycle.ts')
const columnMenu = await import('../../packages/design-system/src/components/DataTable/lib/column-menu.ts')
const { canStartColumnFilter } = await import('../../packages/design-system/src/components/DataTable/lib/column-meta.ts')

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const SELFTEST = process.argv.includes('--selftest')
const MANAGER_PATH = 'packages/design-system/src/components/DataTable/data-table-sort-manager.tsx'
const managerSrcArg = process.argv.find((a) => a.startsWith('--manager-src='))?.slice('--manager-src='.length)

// ── 對照組 (1):2026-11-03 → 11-11 的三態版(5db512f2 lib/sort-cycle.ts)──────────────────────────────
const legacyTriState = (() => {
  const dirOf = (sorting, id) => { const e = sorting.find((s) => s.id === id); return e ? (e.desc ? 'desc' : 'asc') : false }
  const nextDir = (cur) => (cur === false ? 'asc' : cur === 'asc' ? 'desc' : false)
  const activate = (sorting, id, additive) => {
    const next = nextDir(dirOf(sorting, id))
    if (!additive) return next === false ? [] : [{ id, desc: next === 'desc' }]
    const index = sorting.findIndex((s) => s.id === id)
    if (index < 0) return [...sorting, { id, desc: false }]
    if (next === false) return sorting.filter((_, i) => i !== index)
    return sorting.map((s, i) => (i === index ? { ...s, desc: next === 'desc' } : s))
  }
  return {
    ...real,
    nextSorting: (sorting, id, action) => {
      if (action.kind === 'activate') return activate(sorting, id, action.additive)
      if (action.kind === 'set') return [{ id, desc: action.direction === 'desc' }]
      return [] // 修前「取消排序」清掉全部
    },
    sortChangeAnnouncement: (_prev, next, _id, labelOf) => {
      if (next.length === 0) return '已取消排序'
      const d = (s) => (s.desc ? '降冪' : '升冪')
      if (next.length === 1) return `已依 ${labelOf(next[0].id)} ${d(next[0])}排序`
      return `排序:${next.map((s, i) => `${i + 1} ${labelOf(s.id)} ${d(s)}`).join(',')}`
    },
  }
})()

// ── 對照組 (2):2026-11-03 以前 TanStack v8.21.3 RowSorting.ts toggleSorting 的分支,只保留本 DS 會走到的部分 ──
// 第一下方向:字串欄升冪、其他(數字 / 物件)降冪(getAutoSortDir);sortDescFirst 本 DS 沒設。
const legacyTanstack = (() => {
  const firstDir = (kind) => (kind === 'number' ? 'desc' : 'asc')
  const next = (cur, kind) => {
    const first = firstDir(kind)
    if (!cur) return first
    if (cur !== first) return false
    return cur === 'desc' ? 'asc' : 'desc'
  }
  const toggle = (old, id, multi, kind) => {
    const existing = old.find((d) => d.id === id)
    const existingIndex = old.findIndex((d) => d.id === id)
    const cur = existing ? (existing.desc ? 'desc' : 'asc') : false
    const n = next(cur, kind)
    let action
    const nextDesc = n === 'desc'
    if (old.length && multi) action = existing ? 'toggle' : 'add'
    else if (old.length && existingIndex !== old.length - 1) action = 'replace'
    else if (existing) action = 'toggle'
    else action = 'replace'
    if (action === 'toggle' && !n) action = 'remove'
    if (action === 'add') return [...old, { id, desc: nextDesc }]
    if (action === 'toggle') return old.map((d) => (d.id === id ? { ...d, desc: nextDesc } : d))
    if (action === 'remove') return old.filter((d) => d.id !== id)
    return [{ id, desc: nextDesc }]
  }
  const menu = (old, id, dir) => {
    const existing = old.find((d) => d.id === id)
    const existingIndex = old.findIndex((d) => d.id === id)
    if (old.length && existingIndex !== old.length - 1) return [{ id, desc: dir === 'desc' }]
    if (existing) return old.map((d) => (d.id === id ? { ...d, desc: dir === 'desc' } : d))
    return [{ id, desc: dir === 'desc' }]
  }
  return {
    nextSorting: (old, id, action, kind = 'string') => {
      if (action.kind === 'activate') return toggle(old, id, action.additive, kind)
      if (action.kind === 'set') return menu(old, id, action.direction)
      return old.filter((d) => d.id !== id)
    },
    // 修前 ⌄ 選單:`sortDir && !isMultiSort` 才出「取消排序」(多重排序時不出)
    columnMenuShowsCancelSort: (old, id) => old.length === 1 && old[0].id === id,
    // 修前(2e1f2e27 以前)⌄ 選單:「升冪排序」「降冪排序」兩項永遠都列
    columnMenuShowsSortDirection: () => true,
    // 修前:多重排序時表頭不顯示任何東西(K7)
    sortPriorityLabel: () => null,
    sortPriorityDescription: () => null,
    sortChangeAnnouncement: () => '',
  }
})()

const S = (str) => (str === '' ? [] : str.split(' ').map((t) => ({ id: t.slice(0, -1), desc: t.endsWith('↓') })))
const show = (sorting) => (sorting.length ? sorting.map((s) => `${s.id}${s.desc ? '↓' : '↑'}`).join(' ') : '(無)')
const ACT = (additive) => ({ kind: 'activate', additive })
const SET = (direction) => ({ kind: 'set', direction })
const REMOVE = { kind: 'remove' }
const labelOf = (id) => ({ title: '標題', status: '狀態', priority: '優先級', owner: '負責人' }[id] ?? id)

/** 跑一遍全部判定表;回傳不符的格數。`quiet` = 對照組模式只印不符的格 */
function runTables(impl, { quiet = false } = {}) {
  let fail = 0
  const row = (name, got, want) => {
    if (got !== want) { fail++; console.log(`✗ ${name}:期望 ${want} 實得 ${got}`) } else if (!quiet) console.log(`✓ ${name}`)
  }
  const next = (from, col, action, kind = 'string') => impl.nextSorting(S(from), col, action, kind)

  // ── 判定表 1:表頭點擊 / Enter / Space(additive=false)與 Shift 版(additive=true)
  //    [名稱, 目前排序, 點哪一欄, Shift?, 欄型別(TanStack 對照組用), 期望] ──
  const HEADER = [
    ['一般點擊 / 沒有排序 → 升冪', '', 'title', false, 'string', 'title↑'],
    ['一般點擊 / 數字欄第一下也是升冪', '', 'progress', false, 'number', 'progress↑'],
    ['一般點擊 / 人員欄第一下也是升冪', '', 'owner', false, 'number', 'owner↑'],
    ['一般點擊 / 升冪 → 降冪', 'title↑', 'title', false, 'string', 'title↓'],
    ['一般點擊 / 降冪 → 升冪(兩態:點不回沒排序)', 'title↓', 'title', false, 'string', 'title↑'],
    ['一般點擊 / 沒排序的欄 → 只剩這一欄、升冪', 'title↑', 'status', false, 'string', 'status↑'],
    ['一般點擊 / 多重排序裡沒排序的欄 → 取代全部、升冪', 'title↑ status↓', 'priority', false, 'string', 'priority↑'],
    ['一般點擊 / 多重排序第 1 欄(升冪)→ 只翻這欄,其他欄與順位不動', 'title↑ status↑ priority↑', 'title', false, 'string', 'title↓ status↑ priority↑'],
    ['一般點擊 / 多重排序中間欄(升冪)→ 只翻這欄', 'title↑ status↑ priority↑', 'status', false, 'string', 'title↑ status↓ priority↑'],
    ['一般點擊 / 多重排序中間欄(降冪)→ 升冪,不清除', 'title↑ status↓ priority↑', 'status', false, 'string', 'title↑ status↑ priority↑'],
    ['一般點擊 / 多重排序最後一欄(升冪)→ 只翻這欄', 'title↑ status↑ priority↑', 'priority', false, 'string', 'title↑ status↑ priority↓'],
    ['一般點擊 / 多重排序最後一欄(降冪)→ 升冪,不清除', 'title↑ status↓', 'status', false, 'string', 'title↑ status↑'],
    ['Shift / 沒有排序 → 加入、升冪', '', 'title', true, 'string', 'title↑'],
    ['Shift / 加第二欄 → 接在最後、升冪', 'title↑', 'status', true, 'string', 'title↑ status↑'],
    ['Shift / 數字欄加入也是升冪', 'title↑', 'progress', true, 'number', 'title↑ progress↑'],
    ['Shift / 多重排序第 1 欄(升冪)→ 降冪,順位不動', 'title↑ status↑', 'title', true, 'string', 'title↓ status↑'],
    ['Shift / 多重排序第 1 欄(降冪)→ 升冪,不清除', 'title↓ status↑', 'title', true, 'string', 'title↑ status↑'],
    ['Shift / 多重排序中間欄(升冪)→ 降冪,順位不動', 'title↑ status↑ priority↑', 'status', true, 'string', 'title↑ status↓ priority↑'],
    ['Shift / 多重排序中間欄(降冪)→ 升冪,不清除', 'title↑ status↓ priority↑', 'status', true, 'string', 'title↑ status↑ priority↑'],
    ['Shift / 多重排序最後一欄(降冪)→ 升冪,不清除', 'title↑ status↑ priority↓', 'priority', true, 'string', 'title↑ status↑ priority↑'],
    ['Shift / 只剩一欄、降冪 → 升冪', 'title↓', 'title', true, 'string', 'title↑'],
    ['Shift / 不限欄數:第 10 欄照樣加入', 'a↑ b↑ c↑ d↑ e↑ f↑ g↑ h↑ i↑', 'j', true, 'string', 'a↑ b↑ c↑ d↑ e↑ f↑ g↑ h↑ i↑ j↑'],
    ['Shift 但不允許多重排序(additive=false 傳進來)/ 沒排序的欄 → 取代全部', 'title↑', 'status', false, 'string', 'status↑'],
  ]
  for (const [name, from, col, shift, kind, want] of HEADER) row(`表頭 ${name}`, show(next(from, col, ACT(shift), kind)), want)

  // ── 判定表 1b:已排序的欄,一般點擊 = Shift+點擊(每個狀態 × 每一欄)/ 點已排序的欄不改欄數與順位 ──
  for (const from of ['title↑', 'title↓', 'title↑ status↓', 'title↓ status↑ priority↑', 'title↑ status↓ priority↓ owner↑']) {
    for (const s of S(from)) {
      const plain = show(next(from, s.id, ACT(false))); const shift = show(next(from, s.id, ACT(true)))
      row(`表頭 已排序的欄 一般點擊 = Shift+點擊(「${from}」點 ${s.id})`, plain, shift)
      const order = (str) => (str === '(無)' ? str : str.split(' ').map((t) => t.slice(0, -1)).join(' '))
      row(`表頭 點已排序的欄不改欄數與順位(「${from}」點 ${s.id})`, order(plain), order(from))
    }
  }

  // ── 判定表 2:序列(不只測靜態格)──
  const seq = (from, col, action, times, kind = 'string') => {
    let s = S(from); const seen = []
    for (let i = 0; i < times; i++) { s = impl.nextSorting(s, col, action, kind); seen.push(show(s)) }
    return seen.join(' ⇒ ')
  }
  row('序列 Shift×3 在「優先級」:加入並升冪 → 降冪 → 升冪(不會被點掉)', seq('title↑ status↑', 'priority', ACT(true), 3), 'title↑ status↑ priority↑ ⇒ title↑ status↑ priority↓ ⇒ title↑ status↑ priority↑')
  row('序列 一般點擊×3 在數字欄:升冪 → 降冪 → 升冪', seq('', 'progress', ACT(false), 3, 'number'), 'progress↑ ⇒ progress↓ ⇒ progress↑')
  row('序列 一般點擊×4 在多重排序中間欄:只來回翻這一欄', seq('title↑ status↑ priority↑', 'status', ACT(false), 4), 'title↑ status↓ priority↑ ⇒ title↑ status↑ priority↑ ⇒ title↑ status↓ priority↑ ⇒ title↑ status↑ priority↑')

  // ── 判定表 3:⌄ 欄位選單 [名稱, 目前排序, 開哪一欄的選單, 動作, 期望] ──
  const MENU = [
    ['升冪排序 / 多重排序最後一欄(降冪)→ 只翻這欄', 'title↑ status↓', 'status', SET('asc'), 'title↑ status↑'],
    ['降冪排序 / 多重排序最後一欄(升冪)→ 只翻這欄', 'title↑ status↑', 'status', SET('desc'), 'title↑ status↓'],
    ['升冪排序 / 多重排序第 1 欄(降冪)→ 只翻這欄', 'title↓ status↑', 'title', SET('asc'), 'title↑ status↑'],
    ['降冪排序 / 多重排序中間欄(升冪)→ 只翻這欄、順位不動', 'title↑ status↑ priority↑', 'status', SET('desc'), 'title↑ status↓ priority↑'],
    ['升冪排序 / 沒排序的欄(單欄排序中)→ 取代全部', 'title↑', 'status', SET('asc'), 'status↑'],
    ['降冪排序 / 多重排序中沒排序的欄 → 取代全部', 'title↑ status↓ priority↑', 'owner', SET('desc'), 'owner↓'],
    ['升冪排序 / 沒有排序 → 只有這一欄', '', 'status', SET('asc'), 'status↑'],
    ['取消排序 / 唯一一欄 → 沒有排序', 'title↑', 'title', REMOVE, '(無)'],
    ['取消排序 / 多重排序第 1 欄 → 只拿掉這欄、後面往前補', 'title↑ status↓', 'title', REMOVE, 'status↓'],
    ['取消排序 / 多重排序中間欄 → 只拿掉這欄、後面往前補', 'title↑ status↓ priority↑', 'status', REMOVE, 'title↑ priority↑'],
    ['取消排序 / 多重排序最後一欄 → 只拿掉這欄', 'title↑ status↓ priority↑', 'priority', REMOVE, 'title↑ status↓'],
    ['取消排序 / 這一欄不在排序裡 → 不變', 'title↑', 'status', REMOVE, 'title↑'],
  ]
  for (const [name, from, col, action, want] of MENU) row(`選單 ${name}`, show(next(from, col, action)), want)

  // ── 判定表 3b:⌄ 選單要不要出「取消排序」(這一欄在排序裡就出,多重排序也出)──
  const MENU_CANCEL = [
    ['唯一一欄排序、就是這欄 → 出', 'title↑', 'title', 'true'],
    ['唯一一欄排序、不是這欄 → 不出', 'title↑', 'status', 'false'],
    ['沒有排序 → 不出', '', 'title', 'false'],
    ['多重排序、這欄在裡面 → 出', 'title↑ status↓', 'status', 'true'],
    ['多重排序、這欄是第一欄 → 出', 'title↑ status↓', 'title', 'true'],
    ['多重排序、這欄不在裡面 → 不出', 'title↑ status↓', 'priority', 'false'],
  ]
  for (const [name, from, col, want] of MENU_CANCEL) row(`選單「取消排序」${name}`, String(impl.columnMenuShowsCancelSort(S(from), col)), want)

  // ── 判定表 3c:⌄ 選單要不要列「升冪排序」/「降冪排序」(只列這一欄目前不是的那個方向;user 2026-11-10 PR #172 留言)──
  const MENU_DIRECTION = [
    ['沒有排序 → 兩項都列', '', 'title', 'true', 'true'],
    ['唯一一欄、這欄升冪 → 不列升冪、列降冪', 'title↑', 'title', 'false', 'true'],
    ['唯一一欄、這欄降冪 → 列升冪、不列降冪', 'title↓', 'title', 'true', 'false'],
    ['唯一一欄排序、不是這欄 → 兩項都列', 'title↑', 'status', 'true', 'true'],
    ['多重排序、這欄升冪(中間)→ 不列升冪、列降冪', 'title↑ status↑ priority↑', 'status', 'false', 'true'],
    ['多重排序、這欄降冪(第一欄)→ 列升冪、不列降冪', 'title↓ status↑', 'title', 'true', 'false'],
    ['多重排序、別欄降冪而這欄升冪 → 只看這欄:不列升冪', 'title↓ status↑', 'status', 'false', 'true'],
    ['多重排序、這欄不在裡面 → 兩項都列', 'title↑ status↓', 'priority', 'true', 'true'],
  ]
  for (const [name, from, col, wantAsc, wantDesc] of MENU_DIRECTION) {
    row(`選單「升冪排序」${name}`, String(impl.columnMenuShowsSortDirection(S(from), col, 'asc')), wantAsc)
    row(`選單「降冪排序」${name}`, String(impl.columnMenuShowsSortDirection(S(from), col, 'desc')), wantDesc)
  }

  // ── 判定表 4:順位數字 / 讀屏描述 ──
  const TEN = S('a↑ b↑ c↑ d↑ e↑ f↑ g↑ h↑ i↑ j↑ k↓')
  const LABEL = [
    ['只有一欄排序 → 不顯示數字', S('title↑'), 'title', 'null', 'null'],
    ['沒排序的欄 → 不顯示', S('title↑ status↑'), 'priority', 'null', 'null'],
    ['兩欄排序的第一欄 → 1', S('title↑ status↑'), 'title', '1', '排序順位 1'],
    ['兩欄排序的第二欄 → 2', S('title↑ status↓'), 'status', '2', '排序順位 2'],
    ['第 9 個 → 9', TEN, 'i', '9', '排序順位 9'],
    ['第 10 個 → 9+(讀屏照實說 10)', TEN, 'j', '9+', '排序順位 10'],
    ['第 11 個 → 9+(讀屏照實說 11)', TEN, 'k', '9+', '排序順位 11'],
  ]
  for (const [name, sorting, col, wantLabel, wantDesc] of LABEL) {
    row(`數字 ${name}`, String(impl.sortPriorityLabel(sorting, col)), wantLabel)
    row(`讀屏 ${name}`, String(impl.sortPriorityDescription(sorting, col)), wantDesc)
  }

  // ── 判定表 5:播報 = 這一欄發生了什麼 + 結果。「之後」由 nextSorting 算(與呼叫端同一條路)[名稱, 之前, 欄, 動作, 期望] ──
  const ANNOUNCE = [
    ['一欄 / 沒有排序 → 點標題', '', 'title', ACT(false), '已依 標題 升冪排序'],
    ['一欄 / 翻方向', 'title↑', 'title', ACT(false), '已依 標題 降冪排序'],
    ['一般點擊沒排序的欄 → 取代全部', 'title↑ status↓', 'priority', ACT(false), '已依 優先級 升冪排序，其他欄的排序已清除'],
    ['多重排序翻中間欄', 'title↑ status↑ priority↑', 'status', ACT(false), '已依 狀態 降冪排序，共 3 欄排序：1 標題 升冪，2 狀態 降冪，3 優先級 升冪'],
    ['Shift 加入第三欄', 'title↑ status↓', 'priority', ACT(true), '已依 優先級 升冪排序，共 3 欄排序：1 標題 升冪，2 狀態 降冪，3 優先級 升冪'],
    ['選單取消中間欄 → 剩兩欄', 'title↑ status↓ priority↑', 'status', REMOVE, '已取消 狀態 的排序，共 2 欄排序：1 標題 升冪，2 優先級 升冪'],
    ['選單取消第 1 欄 → 剩一欄', 'title↑ status↓', 'title', REMOVE, '已取消 標題 的排序，目前依 狀態 降冪排序'],
    ['選單取消唯一一欄 → 沒有排序', 'title↑', 'title', REMOVE, '已取消 標題 的排序，目前沒有排序'],
    ['選單在沒排序的欄選降冪 → 取代全部', 'title↑ status↓ priority↑', 'owner', SET('desc'), '已依 負責人 降冪排序，其他欄的排序已清除'],
  ]
  for (const [name, from, col, action, want] of ANNOUNCE) {
    const previous = S(from)
    const after = impl.nextSorting(previous, col, action)
    row(`播報 ${name}`, impl.sortChangeAnnouncement(previous, after, col, labelOf), want)
  }
  return fail
}

// ── 判定表 6:排序面板的字(2026-11-15 A11:面板收 `labels`,形狀照抄篩選面板)──────────────────────────────
// 期望值 = 開放之前寫死在 data-table-sort-manager.tsx 的字(9d3c4736:80-81 方向選項、:173-176 標題列、:216-219 加排序那一排、
// :257 / :263 / :266 / :269 每一列的讀屏名稱),一字未改 = 不傳 labels 時畫面與讀屏都不變。
const SORT_MANAGER_LABELS_BEFORE = {
  title: '排序', resetToDefault: '恢復預設', resetToDefaultDone: '已恢復預設排序', clearAll: '清除全部', clearAllDone: '已清除全部排序',
  close: '關閉', addSort: '加排序', fieldAriaLabel: '排序欄位', directionAriaLabel: '排序方向', ascending: '升冪', descending: '降冪',
  deleteCondition: '刪除', dragToReorder: '拖曳重排',
}
/** 面板原始碼裡准許的中文字串:無(2026-12-01 前准許交給拖曳播報的「排序條件」;BL-085 起播報種類傳 `'sort'`、字經 I18nProvider `drag-announcements`) */
const MANAGER_CJK_ALLOWED = new Set()
const CJK = /[㐀-鿿豈-﫿]/

/** 面板原始碼裡(註解以外)每一段字串 / 模板字串 / JSX 文字中含中文的,排除准許清單;回傳 [{ text, line }] */
function hardCodedCjk(src) {
  const sf = ts.createSourceFile('data-table-sort-manager.tsx', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const hits = []
  const add = (node, text) => {
    const t = String(text).trim()
    if (t && CJK.test(t) && !MANAGER_CJK_ALLOWED.has(t)) hits.push({ text: t, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1 })
  }
  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isJsxText(node)) add(node, node.text)
    else if (ts.isTemplateExpression(node)) { add(node, node.head.text); for (const span of node.templateSpans) add(span, span.literal.text) }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return hits
}

/** 跑面板的字;回傳不符的格數。impl = sort-cycle 模組(或對照組換過的版本),managerSrc = 面板原始碼字串 */
function checkManagerLabels(impl, managerSrc, { quiet = false } = {}) {
  let fail = 0
  const row = (name, ok, detail = '') => {
    if (!ok) { fail++; console.log(`✗ 面板字 ${name}${detail ? ` | ${detail}` : ''}`) } else if (!quiet) console.log(`✓ 面板字 ${name}`)
  }
  const keys = Object.keys(SORT_MANAGER_LABELS_BEFORE)
  const defaults = impl.DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS ?? {}
  const sameKeys = JSON.stringify(Object.keys(defaults).sort()) === JSON.stringify([...keys].sort())
  const changed = keys.filter((k) => defaults[k] !== SORT_MANAGER_LABELS_BEFORE[k])
  row(`預設值 = 開放前寫死的 ${keys.length} 個字(鍵一樣、字一樣)`, sameKeys && changed.length === 0, `鍵 ${JSON.stringify(Object.keys(defaults))};不一樣的 ${JSON.stringify(changed.map((k) => `${k}=${defaults[k]}`))}`)
  row('升冪 / 降冪與表頭那一份(DATA_TABLE_SORT_DEFAULT_LABELS)同一個值', defaults.ascending === impl.DATA_TABLE_SORT_DEFAULT_LABELS?.ascending && defaults.descending === impl.DATA_TABLE_SORT_DEFAULT_LABELS?.descending)
  // 呼叫端:面板真的從 labels 取字(M37:預設值對了不等於面板用的是它;值由誰算 —— M32)
  row('面板收 `labels?: Partial<DataTableSortManagerLabels>`', /\blabels\?: Partial<DataTableSortManagerLabels>/.test(managerSrc))
  // 2026-12-01(BL-087):取值 labels prop → I18nProvider `data-table-sort-manager` → 預設,一支 useI18nLabels(逐鍵合併的判定表在 i18n-labels-override)
  row('面板把 consumer 給的 labels 與預設值交給 useI18nLabels(\'data-table-sort-manager\', …)(prop → I18nProvider → 預設)',
    /labels: labelsOverride,/.test(managerSrc) && /useI18nLabels\('data-table-sort-manager', DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS, labelsOverride\)/.test(managerSrc))
  // 這裡只查「鍵有被讀」,不查字畫在哪(對調兩個讀屏名稱照樣綠 —— 審查 A 第 2 輪);每個字畫在對的元素 / 屬性上由
  // scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs 的 sort-labels-* 列在瀏覽器裡量(突變 sort-labels-swap-aria 必紅)
  const unread = keys.filter((k) => !new RegExp(`\\blabels\\.${k}\\b`).test(managerSrc))
  row(`面板讀了全部 ${keys.length} 個鍵(沒讀 = 那個字還寫死在別處或沒畫出來)`, unread.length === 0, `沒讀的鍵 ${JSON.stringify(unread)}`)
  const cjk = hardCodedCjk(managerSrc)
  row('面板原始碼(註解以外)沒有寫死的中文', cjk.length === 0, cjk.slice(0, 6).map((h) => `:${h.line}「${h.text}」`).join('、'))
  row('預設值與型別由面板出口(進 root barrel,同篩選面板)', /export \{ DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS \}/.test(managerSrc) && /export type \{ DataTableSortManagerLabels \}/.test(managerSrc))
  return fail
}

const readManagerSrc = () => readFileSync(managerSrcArg ?? join(ROOT, MANAGER_PATH), 'utf8')

// ── 判定表 7:⌄ 選單的項目(2026-11-27,workspace H42;lib/column-menu.ts `columnMenuGroups` + sort-cycle.ts `columnMenuSortItems`)──
// 期望 = 畫出來的樣子:⌄ 畫不畫(trigger)+ 選單依序的項目('|' = 分隔線)。data-table.spec.md「九之二」表頭選單那一列:
// 沒有任何項目不畫 ⌄;分隔線只在兩組之間。[名稱, 排序, 欄, 這一欄做得到的事, 期望 trigger, 期望項目]
const MENU_ALL_OFF = { enabled: true, canSort: false, canFilter: false, canHide: false, canAutoFit: false }
const MENU_ALL_ON = { enabled: true, canSort: true, canFilter: true, canHide: true, canAutoFit: true }
const COLUMN_MENU_TABLE = [
  ['workspace 回報:關掉隱藏的不可排序欄(沒有篩選 / 欄寬)→ 不畫 ⌄', '', 'sku', MENU_ALL_OFF, false, ''],
  ['關掉隱藏、可排序、沒排序 → 升冪 降冪,沒有分隔線', '', 'title', { ...MENU_ALL_OFF, canSort: true }, true, 'sortAscending sortDescending'],
  ['關掉隱藏、可排序、這一欄升冪 → 降冪 取消排序,沒有分隔線', 'title↑', 'title', { ...MENU_ALL_OFF, canSort: true }, true, 'sortDescending cancelSort'],
  ['開著隱藏、可排序、沒排序 → 升冪 降冪 | 隱藏欄位', '', 'title', { ...MENU_ALL_OFF, canSort: true, canHide: true }, true, 'sortAscending sortDescending | hideColumn'],
  ['開著隱藏、不可排序 → 只有隱藏欄位,沒有分隔線', '', 'sku', { ...MENU_ALL_OFF, canHide: true }, true, 'hideColumn'],
  ['不可排序、只有篩選與欄寬 → 依此欄篩選 自動調整寬度', '', 'sku', { ...MENU_ALL_OFF, canFilter: true, canAutoFit: true }, true, 'filterByColumn autoFitColumnWidth'],
  ['六項都能做、多重排序中間欄降冪 → 升冪 取消排序 | 篩選 隱藏 自動調整寬度', 'title↑ status↓ priority↑', 'status', MENU_ALL_ON, true, 'sortAscending cancelSort | filterByColumn hideColumn autoFitColumnWidth'],
  ['不可排序、受控排序裡卻有這一欄 → 排序組照樣不列', 'sku↑', 'sku', { ...MENU_ALL_OFF, canHide: true }, true, 'hideColumn'],
  // 整張表 enableColumnMenu={false}(workspace 2026-11-27 追加):每一欄都不畫 ⌄,不論能做幾件事、排序狀態如何
  ['enableColumnMenu={false}、六項都能做、沒排序 → 不畫 ⌄', '', 'title', { ...MENU_ALL_ON, enabled: false }, false, ''],
  ['enableColumnMenu={false}、這一欄在多重排序裡 → 不畫 ⌄', 'title↑ status↓', 'status', { ...MENU_ALL_ON, enabled: false }, false, ''],
]
const realColumnMenuView = (sorting, col, can) => {
  const groups = columnMenu.columnMenuGroups(can.canSort ? real.columnMenuSortItems(sorting, col) : [], can)
  return { trigger: groups.length > 0, items: groups.map((g) => g.join(' ')).join(' | ') }
}
// 對照組:0.1.0-beta.151 的 data-table.tsx(觸發鈕一律畫;能排序時排序項後面固定一條分隔線,不看後面有沒有東西)
const legacyColumnMenuView = (sorting, col, can) => {
  const sort = can.canSort ? ['sortAscending', 'sortDescending'].filter((k) => real.columnMenuShowsSortDirection(sorting, col, k === 'sortAscending' ? 'asc' : 'desc')).concat(real.columnMenuShowsCancelSort(sorting, col) ? ['cancelSort'] : []) : []
  const actions = [can.canFilter && 'filterByColumn', can.canHide && 'hideColumn', can.canAutoFit && 'autoFitColumnWidth'].filter(Boolean)
  const seq = [...sort, ...(can.canSort ? ['|'] : []), ...actions]
  return { trigger: true, items: seq.join(' ') }
}
function checkColumnMenu(view, { quiet = false } = {}) {
  let fail = 0
  for (const [name, from, col, can, wantTrigger, wantItems] of COLUMN_MENU_TABLE) {
    const got = view(S(from), col, can)
    const ok = got.trigger === wantTrigger && (wantTrigger ? got.items === wantItems : true)
    if (!ok) { fail++; console.log(`✗ ⌄ 選單 ${name}:期望 ${wantTrigger ? `⌄ +「${wantItems}」` : '不畫 ⌄'} 實得 ${got.trigger ? `⌄ +「${got.items}」` : '不畫 ⌄'}`) } else if (!quiet) console.log(`✓ ⌄ 選單 ${name}`)
  }
  return fail
}

if (SELFTEST) {
  // 對照組:兩份修前行為在判定表上都必須大量不符(各 ≥ 4 格);全綠 = 判定表沒在驗規則
  let ok = true
  for (const [name, impl] of [['2026-11-03 → 11-11 三態版(5db512f2)', legacyTriState], ['2026-11-03 以前 TanStack toggleSorting', legacyTanstack]]) {
    console.log(`── 對照組:${name}`)
    const caught = runTables(impl, { quiet: true })
    console.log(caught >= 4 ? `✅ 對照組 ${name}:被判定表抓到 ${caught} 格不符(≥ 4)` : `✗ 對照組 ${name}:只被抓到 ${caught} 格(< 4),判定表沒在驗這條規則`)
    if (caught < 4) ok = false
  }
  // ⌄ 選單的項目:現況必綠(前提),0.1.0-beta.151 的寫法必須被抓到 ≥ 3 格(不畫 ⌄ 那格 + 兩格「後面沒東西的分隔線」)
  const menuBase = checkColumnMenu(realColumnMenuView, { quiet: true })
  const menuCaught = checkColumnMenu(legacyColumnMenuView, { quiet: true })
  console.log(menuBase === 0 ? '✅ ⌄ 選單:現況全綠(對照組的前提)' : `✗ ⌄ 選單:現況就有 ${menuBase} 格不符`)
  console.log(menuCaught >= 3 ? `✅ ⌄ 選單對照組 0.1.0-beta.151(觸發鈕一律畫、排序項後固定一條分隔線):被抓到 ${menuCaught} 格不符(≥ 3)` : `✗ ⌄ 選單對照組 0.1.0-beta.151:只被抓到 ${menuCaught} 格(< 3),判定表沒在驗這條規則`)
  if (menuBase !== 0 || menuCaught < 3) ok = false
  // 面板的字:現況必綠(前提),五個破法各至少紅一格;破法套不上(要換的那段字不在)= 對照組不成立,也算失敗
  const managerSrc = readManagerSrc()
  const base = checkManagerLabels(real, managerSrc, { quiet: true })
  console.log(base === 0 ? '✅ 面板的字:現況全綠(對照組的前提)' : `✗ 面板的字:現況就有 ${base} 格不符,對照組的紅燈無法歸因`)
  if (base !== 0) ok = false
  const swap = (from, to) => (managerSrc.includes(from) ? managerSrc.replace(from, to) : null)
  const controls = [
    ['預設值改了一個字(「加排序」→「新增排序」)', { ...real, DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS: { ...real.DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS, addSort: '新增排序' } }, managerSrc],
    ['面板把「加排序」寫回死字', real, swap('{labels.addSort}', '加排序')],
    ['面板不把 labels 交給 useI18nLabels', real, swap("useI18nLabels('data-table-sort-manager', DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS, labelsOverride)", "useI18nLabels('data-table-sort-manager', DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS)")],
    ['面板不讀 I18nProvider(只合併 prop 與預設 = 2026-12-01 前)', real, swap("useI18nLabels('data-table-sort-manager', DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS, labelsOverride)", '({ ...DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS, ...labelsOverride })')],
    ['拖曳把手的讀屏名稱寫回死字', real, swap('aria-label={`${labels.dragToReorder} ${name}`}', 'aria-label="拖曳重排"')],
  ]
  for (const [name, impl, src] of controls) {
    if (src === null) { console.log(`✗ 面板字對照組「${name}」:要改的那段原始碼不在了,對照組不成立`); ok = false; continue }
    const caught = checkManagerLabels(impl, src, { quiet: true })
    console.log(caught >= 1 ? `✅ 面板字對照組「${name}」:紅 ${caught} 格` : `✗ 面板字對照組「${name}」:0 格紅 —— 這一格的綠燈是零證據`)
    if (caught < 1) ok = false
  }
  process.exit(ok ? 0 : 1)
}

let fail = runTables(real)
fail += checkManagerLabels(real, readManagerSrc())
fail += checkColumnMenu(realColumnMenuView)

// ── 判定表 8:逐欄關掉的能力,⌄ 選單、欄寬把手與篩選面板都收起(2026-12-22;修前選單只看整張表,關掉篩選或欄寬的欄照樣列出那一項)──
const COLUMN_SWITCH_TABLE = [
  ['篩選:什麼都沒寫 → 可以', 'columnAllowsFilter', {}, {}, true],
  ['篩選:enableColumnFilter: false → 收起', 'columnAllowsFilter', { enableColumnFilter: false }, {}, false],
  ['篩選:meta.filterable: false → 收起', 'columnAllowsFilter', { meta: { filterable: false } }, {}, false],
  ['篩選:整張表 enableColumnFilters: false → 照列(篩選面板不走 TanStack 的逐欄篩選)', 'columnAllowsFilter', {}, { enableColumnFilters: false }, true],
  ['篩選:整張表 enableFilters: false → 照列', 'columnAllowsFilter', {}, { enableFilters: false }, true],
  ['篩選:關的是欄寬 → 不受影響', 'columnAllowsFilter', { enableResizing: false, meta: { resizable: false } }, {}, true],
  ['欄寬:什麼都沒寫 → 可以', 'columnAllowsResize', {}, {}, true],
  ['欄寬:meta.resizable: false → 收起', 'columnAllowsResize', { meta: { resizable: false } }, {}, false],
  ['欄寬:enableResizing: false → 收起', 'columnAllowsResize', { enableResizing: false }, {}, false],
  ['欄寬:關的是篩選 → 不受影響', 'columnAllowsResize', { enableColumnFilter: false, meta: { filterable: false } }, {}, true],
]
for (const [name, fn, column, options, want] of COLUMN_SWITCH_TABLE) {
  const got = columnMenu[fn]?.(column, options)
  if (got !== want) fail++
  console.log(`${got === want ? '✓' : '✗'} 逐欄開關 ${name}${got === want ? '' : `:期望 ${want} 實得 ${got}`}`)
}

// ── 判定表 7b:哪些欄能新設篩選條件(lib/column-meta.ts `canStartColumnFilter`;篩選面板的欄位選單與 ⌄「依此欄篩選…」同一支)──
const FILTER_START_TABLE = [
  ['沒寫 meta 的欄', undefined, true], ['文字欄', { type: 'text' }, true], ['日期時間欄', { type: 'datetime' }, true],
  ['只有時間的欄(還沒有自己的條件)', { type: 'time' }, false],
]
const checkFilterStart = (can) => FILTER_START_TABLE.filter(([, meta, want]) => can(meta) !== want).map(([name]) => name)
{
  const bad = checkFilterStart(canStartColumnFilter)
  if (bad.length) fail++
  console.log(`${bad.length ? '✗' : '✓'} 能新設篩選條件的欄 ${FILTER_START_TABLE.length} 格${bad.length ? ` | 不符:${bad.join('、')}` : ''}`)
  if (SELFTEST) {
    // 對照組 = 修前的 ⌄(有接篩選、沒關掉就列)
    const caught = checkFilterStart(() => true).length
    if (caught !== 1) fail++
    console.log(`${caught === 1 ? '✓' : '✗'} selftest:修前「沒關掉就列」抓到 ${caught} 格`)
  }
}
// ── 呼叫端真的消費這支判定、值由誰算(M37 / M32:判定表測的若是平行實作,或呼叫端交的值另外推,等於沒測)──
// `--src=<檔>`:改讀另一份 data-table.tsx(對照組用:拿修前那份來跑,呼叫端這段必須紅)
const srcArg = process.argv.find((a) => a.startsWith('--src='))?.slice('--src='.length)
const src = readFileSync(srcArg ?? join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
const must = [
  ['「之前」= 表格此刻的排序(TanStack v9 `table.store.state`,v8 名 `getState()`),交給 nextSorting 與播報的是同一個值', /const previous = table\.(?:getState\(\)|store\.state)\.sorting \?\? \[\]\s*\n\s*const next = nextSorting\(previous, columnId, action\)\s*\n\s*table\.setSorting\(next\)\s*\n\s*setSortAnnouncement\(sortChangeAnnouncement\(previous, next, columnId,/],
  ['additive 由 Shift + 表允許 + 欄允許多重排序算出,表頭點擊 / 鍵盤經 nextSorting', /const additive = shiftKey && enableMultiSort && header\.column\.getCanMultiSort\(\)\s*\n\s*applyHeaderSorting\(header\.column\.id, \{ kind: 'activate', additive \}\)/],
  ['點擊帶 Shift;落在標題自己的提示上、拖欄之後補送的那一下不算', /onClick=\{canSort \? \(e\) => \{ if \(pressLandedInDom\(e\) && !columnDragRelease\.isRelease\(e\)\) activateSort\(e\.shiftKey\) \}/],
  ['Enter / Space 帶 Shift(與點擊同一支)', /if \(e\.key === 'Enter' \|\| e\.key === ' '\) \{ e\.preventDefault\(\); activateSort\(e\.shiftKey\) \}/],
  // ⌄ 選單(2026-11-27 H42 起項目清單只有一份):出不出經 columnMenuGroups(排序組 = columnMenuSortItems,內含 columnMenuShows… 兩支判定);
  // 觸發鈕與選單內容讀同一份 `columnMenu`;每一項做什麼在 runColumnMenuItem 的 switch,排序三項經 nextSorting
  ['⌄ 選單項目清單 = columnMenuGroups(能排序的欄,排序組 = columnMenuSortItems)', /const columnMenu = columnMenuGroups\(canSort \? columnMenuSortItems\(sortingState, header\.column\.id\) : \[\], \{/],
  ['⌄ 觸發鈕只在清單有項目時畫(與選單內容讀同一份)', /\{columnMenu\.length > 0 && <ItemSuffix data-col-menu/],
  ['整張表開關 enableColumnMenu 交給同一份清單(預設 true)', /enableColumnMenu = true,/],
  ['清單的 enabled = enableColumnMenu', /enabled: enableColumnMenu,/],
  ['「依此欄篩選」看這一欄有沒有關掉篩選', /canFilter: Boolean\(onColumnFilterTrigger\) && columnAllowsFilter\(header\.column\.columnDef\) &&/],
  ['「自動調整寬度」與欄寬把手看同一支開關', /const isResizable = enableColumnResize && [^\n]*columnAllowsResize\(header\.column\.columnDef\)\n[\s\S]*canAutoFit: isResizable,[\s\S]*disabled=\{!isResizable\}/],
  ['「依此欄篩選…」只在面板選得到這一欄時列(canStartColumnFilter)', /columnDef\) && canStartColumnFilter\(header\.column\.columnDef\.meta\),/],
  ['分隔線只畫在組與組之間', /\{columnMenu\.map\(\(group, groupIndex\) => \([\s\S]{0,80}\{groupIndex > 0 && <DropdownMenuSeparator \/>\}/],
  ['⌄ 選單「升冪排序」:按了經 nextSorting set asc', /case 'sortAscending': return applyHeaderSorting\(header\.column\.id, \{ kind: 'set', direction: 'asc' \}\)/],
  ['⌄ 選單「降冪排序」:按了經 nextSorting set desc', /case 'sortDescending': return applyHeaderSorting\(header\.column\.id, \{ kind: 'set', direction: 'desc' \}\)/],
  ['⌄ 選單「取消排序」:按了經 nextSorting remove', /case 'cancelSort': return applyHeaderSorting\(header\.column\.id, \{ kind: 'remove' \}\)/],
  ['選單項與 ⌄ 讀屏名的字走 tableLabels(labels prop → I18nProvider → 預設)', /startIcon=\{COLUMN_MENU_ICONS\[item\]\} onClick=\{\(\) => runColumnMenuItem\(item\)\}>\{tableLabels\[item\]\}/],
  ['⌄ 讀屏名 = tableLabels.columnMenu(欄名)', /aria-label=\{tableLabels\.columnMenu\(columnAccessibleName\(header\.column\)\)\}/],
  ['播報與順位描述用 tableLabels(不是寫死的預設那一份)', /setSortAnnouncement\(sortChangeAnnouncement\([\s\S]{0,260}?\n    \}, tableLabels\)\)\n  \}\n/],
  ['順位描述用 tableLabels', /sortPriorityDescription\(sortingState, header\.column\.id, tableLabels\)/],
  ['數字經 sortPriorityLabel', /sortPriorityLabel\(sortingState, header\.column\.id\)/],
]
for (const [name, re] of must) { const ok = re.test(src); if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 呼叫端 ${name}`) }
const forbid = [
  ['表頭不再用 TanStack getToggleSortingHandler', /getToggleSortingHandler\(/],
  ['表頭不再用 column.toggleSorting / clearSorting', /header\.column\.(toggleSorting|clearSorting)\(/],
  ['多重排序不再藏箭頭(isMultiSort)', /isMultiSort/],
  ['舊的兩支判定(sortingAfterHeaderActivate / sortingFromColumnMenu)不再出現 = 只有 nextSorting 一支', /sortingAfterHeaderActivate|sortingFromColumnMenu/],
  ['表頭不自己判 ⌄ 選單項出不出(columnMenuShows… 只經 columnMenuSortItems)', /columnMenuShows(SortDirection|CancelSort)\(/],
  ['選單項不再直接讀寫死的預設字(DATA_TABLE_SORT_DEFAULT_LABELS.xxx)', /DATA_TABLE_SORT_DEFAULT_LABELS\./],
]
for (const [name, re] of forbid) { const hit = re.test(src); if (hit) fail++; console.log(`${hit ? '✗' : '✓'} 呼叫端 ${name}`) }
const setSortingCalls = (src.match(/table\.setSorting\(/g) || []).length
if (setSortingCalls !== 1) fail++
console.log(`${setSortingCalls === 1 ? '✓' : '✗'} 呼叫端 table.setSorting 只有一處(applyHeaderSorting),沒有繞過 nextSorting 的入口 | 實得 ${setSortingCalls} 處`)

const panelSrc = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table-filter-panel.tsx'), 'utf8')
if (!/closed: !columnAllowsFilter\(col\),/.test(panelSrc)) { fail++; console.log('✗ 篩選面板沒有讀同一支 columnAllowsFilter') } else console.log('✓ 篩選面板與 ⌄ 選單讀同一支 columnAllowsFilter')

console.log(fail ? `✗ ${fail} 項不符` : '✅ 表頭排序判定表 PASS')
process.exit(fail ? 1 : 0)
