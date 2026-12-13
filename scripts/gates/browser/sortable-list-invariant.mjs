#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/SortableList/sortable-list.spec.md#禁止事項 「在本元件外再包一層 `DndContext` / `SortableContext`,或自己 import `@dnd-kit` 組同一種清單 —— 用本元件。」 sha:e466538c15f9
 * @gate-contract
 *   保證: (靜態)面板裡的可排序清單只有一份實作 —— `components/SortableList/sortable-list.tsx`(BL-078,0.1.0-beta.160):
 *         R1 DS 原始碼與 apps 裡,除了它與水平的分頁列(`components/Tabs/tabs-reorder.tsx`),沒有任何檔自己從 `@dnd-kit/sortable`
 *            拿 `SortableContext` / `verticalListSortingStrategy` 組清單(sortable-list.spec.md「禁止事項」第一條);
 *         R2 三個已收編的消費者(DataTable 欄位顯示面板、排序面板、Tabs 展示「專案檢視分頁」⌄ 面板)都用 `<SortableList`,
 *            而且自己不再有 `<DndContext`(退回手組 = 三份各自漂移,BL-078 的起因);
 *         R3 元件的把手游標只消費 `dragHandleCursorClass`,資料夾裡不寫 `cursor-grabbing`(drag-visual.ts「只 cursor-grab」)。
 *   紅: 任一條不符 → 指名 檔:行 exit 1。
 *       `--selftest`:在記憶體裡造 7 個形狀 —— 別的元件自己 import SortableContext / 自己 import verticalListSortingStrategy(多行 import)/
 *       消費者退回手組(沒有 <SortableList)/ 消費者自己包 <DndContext / 元件把手寫 active:cursor-grabbing → 這 5 格各自必紅;
 *       「元件本身與分頁列 import SortableContext」(白名單對照組)與「只 import useSortable」(每一列的接線,lib/drag-sortable-list.ts
 *       的寫法,不是組清單)這 2 格必綠。
 *       R1 白名單還有看板範例的拖曳 `components/AppShell/_board-drag.tsx`(多欄之間搬卡片,不是面板裡的單一清單;selftest 有對照組)。
 *   綠: 現行原始碼 0 筆。被掃的檔數為 0、元件檔或任一消費者不存在 = 儀器失效(INSTRUMENT-FAIL,exit 2),不讀成通過。
 *   註: 純靜態,不需要瀏覽器也不需要 storybook。畫面與鍵盤 / 拖曳行為由 drag-runtime-contract.mjs 與 drag-announcement-invariant.mjs 量。
 */
// Run: `node scripts/gates/browser/sortable-list-invariant.mjs [--selftest]`

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'

const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const OWNER = 'packages/design-system/src/components/SortableList/sortable-list.tsx'
const OWNER_DIR = 'packages/design-system/src/components/SortableList/'
/** 可以自己拿 SortableContext 的檔:元件本身 + 水平的分頁列(tabs.spec.md「拖曳排序」,被拖的是分頁本身、沒有把手) */
/** + 看板範例的拖曳(`_board-drag.tsx`,2026-12-05 最終合回點):看板是「多欄之間搬卡片」(每一欄一個 SortableContext、跨欄換狀態),
 *  不是面板裡的單一可排序清單,SortableList 沒有跨容器;範例照抄下游 Tasks 的看板,所以只放行這一個檔(其他檔照舊紅)。 */
const ALLOWED_SORTABLE_CONTEXT = new Set([
  OWNER,
  'packages/design-system/src/components/Tabs/tabs-reorder.tsx',
  'packages/design-system/src/components/AppShell/_board-drag.tsx',
])
const CONSUMERS = [
  'packages/design-system/src/components/DataTable/data-table-column-visibility-panel.tsx',
  'packages/design-system/src/components/DataTable/data-table-sort-manager.tsx',
  'packages/design-system/src/components/Tabs/tabs.stories.tsx',
]
const SCAN_ROOTS = ['packages/design-system/src', 'apps']

const SORTABLE_IMPORT = /import\s*\{([^}]*)\}\s*from\s*['"]@dnd-kit\/sortable['"]/g
const FORBIDDEN_NAMES = ['SortableContext', 'verticalListSortingStrategy']

const lineOf = (text, index) => text.slice(0, index).split('\n').length

/** R1 + R2 + R3 判定(純函式;selftest 與現況共用) */
export function judge(path, text) {
  const out = []
  if (!ALLOWED_SORTABLE_CONTEXT.has(path)) {
    for (const match of text.matchAll(SORTABLE_IMPORT)) {
      const names = match[1].split(',').map((name) => name.trim().split(/\s+as\s+/)[0].replace(/^type\s+/, ''))
      const hit = names.filter((name) => FORBIDDEN_NAMES.includes(name))
      if (hit.length) out.push({ path, line: lineOf(text, match.index), rule: 'R1', detail: `自己從 @dnd-kit/sortable 拿 ${hit.join(' / ')} 組清單 —— 用 SortableList(sortable-list.spec.md「禁止事項」)` })
    }
  }
  if (CONSUMERS.includes(path)) {
    if (!/<SortableList\b/.test(text)) out.push({ path, line: 1, rule: 'R2', detail: '已收編的消費者沒有用 <SortableList(退回手組)' })
    const dnd = text.search(/<DndContext\b/)
    if (dnd >= 0) out.push({ path, line: lineOf(text, dnd), rule: 'R2', detail: '已收編的消費者自己包 <DndContext —— 清單的 DndContext 住 SortableList' })
  }
  if (path.startsWith(OWNER_DIR) && /\.tsx?$/.test(path)) {
    const grabbing = text.search(/cursor-grabbing/)
    if (grabbing >= 0) out.push({ path, line: lineOf(text, grabbing), rule: 'R3', detail: '把手只有 grab 游標(drag-visual.ts dragHandleCursorClass;不寫 cursor-grabbing)' })
    if (path === OWNER && !/dragHandleCursorClass/.test(text)) out.push({ path, line: 1, rule: 'R3', detail: '把手沒有消費 dragHandleCursorClass' })
  }
  return out
}

function walk(dir, out) {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.') || name === 'dist' || name === 'storybook-static') continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (/\.(tsx?|mts)$/.test(name) && !name.endsWith('.d.ts')) out.push(full)
  }
  return out
}

function instrumentFail(message) {
  console.error(`${INSTRUMENT_FAIL_MARKER} sortable-list-invariant:${message}`)
  process.exit(2)
}

function selftest() {
  const OTHER = 'packages/design-system/src/components/Kanban/kanban-columns.tsx'
  const cases = [
    { name: '別的元件自己 import SortableContext', path: OTHER, text: "import { SortableContext, useSortable } from '@dnd-kit/sortable'\n", expect: 'R1' },
    { name: '別的元件自己 import verticalListSortingStrategy(多行 import)', path: OTHER, text: "import {\n  arrayMove,\n  verticalListSortingStrategy,\n} from '@dnd-kit/sortable'\n", expect: 'R1' },
    { name: '消費者退回手組(沒有 <SortableList)', path: CONSUMERS[0], text: 'export function Panel() { return <div>{rows}</div> }\n', expect: 'R2' },
    { name: '消費者自己包 <DndContext', path: CONSUMERS[1], text: 'const x = <SortableList items={[]} />\nconst y = <DndContext sensors={s} />\n', expect: 'R2' },
    { name: '元件把手寫 active:cursor-grabbing', path: OWNER, text: "import { dragHandleCursorClass } from 'x'\nconst c = 'cursor-grab active:cursor-grabbing'\n", expect: 'R3' },
    { name: '對照組:元件本身與分頁列 import SortableContext', path: 'packages/design-system/src/components/Tabs/tabs-reorder.tsx', text: "import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable'\n", expect: null },
    { name: '對照組:看板範例的拖曳(多欄之間搬卡片)import SortableContext', path: 'packages/design-system/src/components/AppShell/_board-drag.tsx', text: "import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'\n", expect: null },
    { name: '對照組:只 import useSortable(每一列的接線,lib/drag-sortable-list.ts 的寫法)', path: 'packages/design-system/src/lib/drag-sortable-list.ts', text: "import { useSortable } from '@dnd-kit/sortable'\n", expect: null },
  ]
  let bad = 0
  for (const c of cases) {
    const rules = judge(c.path, c.text).map((v) => v.rule)
    const ok = c.expect ? rules.length === 1 && rules[0] === c.expect : rules.length === 0
    console.log(`${ok ? '✓' : '✗'} ${c.name} → ${rules.length ? rules.join(',') : '綠'}(應 ${c.expect ?? '綠'})`)
    if (!ok) bad++
  }
  if (bad) { console.error(`✗ selftest ${bad} 格不符`); process.exit(1) }
  console.log(`✓ selftest ${cases.length} 格全符合(錯形狀各自紅、白名單綠)`)
}

if (process.argv.includes('--selftest')) {
  selftest()
} else {
  if (!existsSync(join(REPO_ROOT, OWNER))) instrumentFail(`元件檔不存在:${OWNER}`)
  for (const consumer of CONSUMERS) if (!existsSync(join(REPO_ROOT, consumer))) instrumentFail(`消費者不存在:${consumer}(改名了就更新本閘的 CONSUMERS)`)
  const files = SCAN_ROOTS.flatMap((root) => walk(join(REPO_ROOT, root), []))
  if (files.length === 0) instrumentFail('被掃的檔數為 0')
  const violations = files.flatMap((file) => {
    const path = relative(REPO_ROOT, file).replace(/\\/g, '/')
    return judge(path, readFileSync(file, 'utf8'))
  })
  if (violations.length) {
    console.error(`✗ sortable-list-invariant ${violations.length} 筆(packages/design-system/src/components/SortableList/sortable-list.spec.md):`)
    for (const v of violations) console.error(`  ${v.path}:${v.line} [${v.rule}] ${v.detail}`)
    process.exit(1)
  }
  console.log(`✓ sortable-list-invariant:${files.length} 個檔、${CONSUMERS.length} 個消費者 —— 面板可排序清單只有 SortableList 一份`)
}
