#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#七、Column Type 「實作 `./lib/column-sorting.ts`,data-table.tsx 欄位前處理對每個有 `meta.type`、沒自帶 `sortFn`(TanStack v8 名 `sortingFn`)的欄掛上」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#七、Column Type 「`null`、空字串、空陣列在各型比法裡當最小」
 * @implements packages/design-system/src/components/DataTable/filter-operators.spec.md#8. 邊界案例 「**欄名跟資料的鍵不是同一個**」
 * @implements packages/design-system/src/components/DataTable/filter-operators.spec.md#8. 邊界案例 「每一列都有這個鍵、放的不是物件時,傳不傳 `columns` 答案都一樣」
 * @implements packages/design-system/src/components/DataTable/filter-operators.spec.md#8. 邊界案例 「同名的鍵放的是**整個物件**」
 * @gate-contract
 *   保證: DataTable 每個欄型都有自己的排序比法(components/DataTable/lib/column-sorting.ts;data-table.spec.md「七、Column Type」排序表),
 *        而且**不靠 TanStack 的自動判斷**:
 *        T 判定表:每一型給一組儲存格值,真的用 TanStack 排序列模型(v9;與 DataTable 同一份功能集合 `lib/table-features.ts`)排(升冪 / 降冪),順序 = 表上寫的期望值
 *          (期望值手寫,不是抄輸出)—— person 照名字、multiPerson 逐人比名字、string / url / time 不分大小寫且數字段照數值、
 *          date 照時間、select / multiSelect 照選項順序(欄的 meta.options;不在選項裡的排最後、沒給 options 照原始值);
 *          null / 空字串在每一型都當最小(數字類也是);
 *        O 順序無關:數字 / 金額 / 布林含空值時,同一組值的所有原始順序排出同一個結果(比較函式對稱);
 *        L 列數無關:同一組人員 / 字串值放成 ≤ 10 列與 > 10 列兩張表,排出來的順序相同(自動判斷只看部分列 —— v8 `flatRows.slice(10)`、v9 前 10 列 —— 會讓兩者不同);
 *        C 呼叫端:data-table.tsx 的欄位前處理真的對每個有 meta.type 的欄掛 `sortFnForColumnType`,且 consumer 自己寫的 sortFn 不被蓋掉
 *          (瀏覽器端由 `scripts/gates/browser/data-table-column-sorting-invariant.mjs` 驗頁面真的照這個排);
 *        F 篩選拿得到值:取值函式 / 另給 id / 巢狀路徑(有沒有自己給 id、id 剛好是路徑第一段)、同名的鍵放的是整個物件(文字、金額、選項、日期、清單)的欄各建一張真的表格,用篩選面板的欄名與
 *          表格自己的 id 各篩一次,留下的列 = 手寫的那幾列;排序面板給的 id 就是表格認的那一個;
 *          資料裡有跟欄同名的鍵(同鍵、空白格、取值函式只是排序名次、人員欄)→ 傳不傳 columns 逐列答案都一樣;
 *          有的列省略了空欄位、取值函式沒寫替代值 → 那幾列照樣算空白。
 *   紅: 任一格不符即 exit 1;`--selftest` 把每一型的比法換回修前(欄不掛 sortFn = TanStack `'auto'`),判定表必須抓到 ≥ 6 格不符
 *        (人員 / 多人亂排、≤ 10 列的字串分大小寫、≤ 10 列的時間照字元比、單選 / 多選照程式值…),抓不到 = 判定表沒在驗這條規則 → exit 1;
 *        F 另造七種錯法(一律拿欄名當鍵 = 修前、一律用取值函式、看值空不空而不看有沒有鍵、不認表格的 id、拿不到值時補一個字、物件也當成值、物件有 name 時拿到的數字當成名次),各自必須剛好紅它那幾格。
 *   綠: 全部相符時綠;純函式 + TanStack 純邏輯(table-core),無 DOM、無時鐘、無隨機。
 *
 * Run: `node scripts/tests/test-data-table-column-sorting.mjs`(`--selftest` 跑對照組)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { constructTable } from '@tanstack/table-core'
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings'
import { sortFnForColumnType } from '../../packages/design-system/src/components/DataTable/lib/column-sorting.ts'
import { dataTableFeatures } from '../../packages/design-system/src/components/DataTable/lib/table-features.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const SELFTEST = process.argv.includes('--selftest')

/** 用 TanStack 真的排一次(與 DataTable 同一份功能集合);legacy = 修前(欄沒有 sortFn → 'auto') */
function sortValues(type, values, { desc = false, legacy = false, options } = {}) {
  const column = { id: 'v', accessorFn: (row) => row.v, ...(legacy ? {} : { sortFn: sortFnForColumnType(type, options) }) }
  const table = constructTable({
    features: { ...dataTableFeatures, coreReactivityFeature: storeReactivityBindings() },
    data: values.map((v, i) => ({ v, i })),
    columns: [column],
    initialState: { sorting: [{ id: 'v', desc }] },
    renderFallbackValue: null,
  })
  return table.getSortedRowModel().rows.map((r) => r.original.i)
}

const P = (name) => ({ name, avatarUrl: `https://i.pravatar.cc/128?u=${name}`, description: 'Sales' })
// 選項 = 專案排程 story 的 STATUS_OPTIONS / TAG_LABELS(data-table.stories.tsx)同一份順序
const STATUS = ['not-started', 'in-progress', 'blocked', 'done', 'cancelled'].map((value) => ({ value }))
const TAGS = ['design', 'frontend', 'backend', 'qa', 'ops', 'docs', 'mobile', 'spike'].map((value) => ({ value }))
// 每格:[欄型, 說明, 值, 期望升冪順序(值的索引), 欄的 meta.options?]
const CASES = [
  ['person', '照名字、不分大小寫;null 當最小', [P('Carol Liu'), P('alice'), 'Bob', null, P('David Wu')], [3, 1, 2, 0, 4]],
  ['person', '同名照原順序(穩定)', [P('Bob'), P('Alice'), P('Bob')], [1, 0, 2]],
  ['multiPerson', '逐人比名字,前面相同時人少的在前;空陣列最小', [[P('Bob'), P('Alice')], [P('Alice')], [], [P('Alice'), P('Carol')], [P('Bob')]], [2, 1, 3, 4, 0]],
  ['string', '不分大小寫、數字段照數值', ['第 10 版', '第 2 版', 'apple', 'Banana'], [2, 3, 1, 0]],
  ['url', '不分大小寫', ['https://figma.com/b', 'https://Atlassian.com/a'], [1, 0]],
  ['time', '9:30 < 10:00(數字段照數值)', ['10:00', '9:30', '09:15'], [2, 1, 0]],
  ['date', '照時間;Date 與 ISO 字串混用;null 最小', ['2026-03-10', new Date('2026-01-05T00:00:00'), null, '2026-02-01'], [2, 1, 3, 0]],
  ['date', '只有日期的值 = 當地那一天 00:00,排在同一天任何時間之前(當成 UTC 午夜讀,台灣時區會排到早上 7 點後面)', ['2026-06-01T07:00:00', '2026-06-01', '2026-05-31T23:00:00'], [2, 1, 0]],
  ['number', '照數值(同修前)', [10, 2, -1, 0.5], [2, 3, 1, 0]],
  ['currency', '照數值(同修前)', [1200, 99.9, 15000], [1, 0, 2]],
  ['boolean', 'false 在前(同修前)', [true, false], [1, 0]],
  // 空值句(data-table.spec.md「七、Column Type」排序表下方):null / 空字串在各型比法裡當最小 —— 數字類也一樣,
  // 不得夾在負數與正數之間(修前 `basic` 對 null 與數字互比恆回 -1,排出來隨原始順序變)
  ['number', '空值最小:null 不夾在負數與正數之間', [3, null, -5, 0, 7, null, -2], [1, 5, 2, 6, 3, 0, 4]],
  ['currency', '空值最小:空字串與 null 在負數之前', [-120, null, 80, ''], [1, 3, 0, 2]],
  ['boolean', '空值最小:null 在 false 之前', [true, null, false], [1, 2, 0]],
  // select / multiSelect 照選項順序(data-table.spec.md「七、Column Type」排序表;AI 依規格推導,出處在 lib/column-sorting.ts 檔頭)
  ['select', '照選項順序:未開始 → 進行中 → 受阻 → 完成 → 取消(修前照程式值:受阻 → 取消 → 完成 → 進行中 → 未開始)',
    ['not-started', 'blocked', 'done', 'in-progress', 'cancelled'], [0, 3, 1, 2, 4], STATUS],
  ['select', '空值最小;不在選項裡的排在所有選項之後、彼此照原始值文字比', ['done', 'archived', null, 'not-started', 'zzz-legacy'], [2, 3, 0, 1, 4], STATUS],
  ['select', '沒給 options = 照原始值(同修前)', ['not-started', 'blocked', 'done', 'in-progress'], [1, 2, 3, 0]],
  ['multiSelect', '逐項比選項位置,前面相同時項目少的在前;空陣列最小', [['frontend', 'design'], ['backend'], [], ['design', 'qa'], ['design']], [2, 4, 3, 0, 1], TAGS],
]

let fails = 0
const mismatch = []
const record = (ok, label, detail) => {
  if (!ok) { mismatch.push(label); if (!SELFTEST) console.log(`✗ ${label} | ${detail}`) }
  else if (!SELFTEST) console.log(`✓ ${label}`)
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])

for (const [type, why, values, expectAsc, options] of CASES) {
  const asc = sortValues(type, values, { legacy: SELFTEST, options })
  record(same(asc, expectAsc), `T ${type} 升冪:${why}`, `得 ${JSON.stringify(asc)} 應 ${JSON.stringify(expectAsc)}`)
  // 降冪 = 升冪反過來(相等的那幾格維持原順序,TanStack 的平手規則);本表只放沒有平手的值時才驗降冪
  const hasTie = (type === 'person' && why.startsWith('同名')) || why.startsWith('空值最小')
  if (!hasTie) {
    const desc = sortValues(type, values, { desc: true, legacy: SELFTEST, options })
    record(same(desc, [...expectAsc].reverse()), `T ${type} 降冪:${why}`, `得 ${JSON.stringify(desc)} 應 ${JSON.stringify([...expectAsc].reverse())}`)
  }
}

// O:順序無關 —— 同一組值不管原本怎麼排,排出來的值序列都一樣(比較函式不對稱時,結果會隨原始順序變:修前 [null,0,5] → 0,null,5、[0,null,5] → null,0,5)
const permutations = (xs) => xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest]))
for (const [type, values] of [['number', [null, 0, 5, -3]], ['currency', [null, -0.5, 0, 12]], ['boolean', [null, false, true, null]]]) {
  const seqs = new Set(permutations(values).map((perm) => JSON.stringify(sortValues(type, perm, { legacy: SELFTEST }).map((i) => perm[i]))))
  record(seqs.size === 1, `O ${type} 含空值:原始順序不影響結果`, `${permutations(values).length} 種原始順序排出 ${seqs.size} 種結果:${[...seqs].slice(0, 3).join(' / ')}`)
}

// L:列數無關 —— 自動判斷看的是第 11 列以後,≤ 10 列與 > 10 列會選到不同比法
const NAMES = ['carol', 'Alice', 'bob', 'David', 'erin', 'Frank', 'grace', 'Heidi', 'ivan', 'Judy', 'Ken', 'liam', 'Mallory', 'nina', 'Oscar']
for (const [type, make] of [['person', (n) => P(n)], ['string', (n) => n]]) {
  const small = sortValues(type, NAMES.slice(0, 5).map(make), { legacy: SELFTEST }).map((i) => NAMES[i])
  const big = sortValues(type, NAMES.map(make), { legacy: SELFTEST }).map((i) => NAMES[i]).filter((n) => NAMES.slice(0, 5).includes(n))
  const expect = ['Alice', 'bob', 'carol', 'David', 'erin']
  record(same(small, expect) && same(big, expect), `L ${type} ≤ 10 列與 > 10 列同序`, `5 列 ${small.join(' ')} / 15 列 ${big.join(' ')} 應 ${expect.join(' ')}`)
}

// C:呼叫端真的消費(selftest 下不驗 —— 對照組只換比法)
if (!SELFTEST) {
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const block = src.slice(src.indexOf('const dsProcessedColumns = React.useMemo'), src.indexOf('const columnsWithSelection = React.useMemo'))
  record(block.length > 0 && /meta\.type !== undefined && cAny\.sortFn === undefined\) updates\.sortFn = sortFnForColumnType<TData>\(meta\.type, meta\.options\)/.test(block),
    'C data-table.tsx 前處理對有 meta.type 且沒自帶 sortFn(v8 名 sortingFn)的欄掛 sortFnForColumnType(帶 meta.options)', '前處理裡找不到那一行')
}

// F:直接讀 .ts 解不開 `@/` 路徑 → 先打包
const DT = join(ROOT, 'packages/design-system/src/components/DataTable')
async function bundleFilter(file, mutate = {}) {
  mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })
  await build({
    stdin: { contents: "export { evaluateTree } from './filter-tree'\nexport { getColumnId, getTableColumnId } from './lib/column-meta'", resolveDir: DT, loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', logLevel: 'silent', tsconfig: join(ROOT, 'packages/design-system/tsconfig.json'),
    outfile: join(ROOT, 'scripts/.gate-bundles', file),
    plugins: [{ name: 'mutate', setup: (b) => b.onLoad({ filter: /DataTable\/(filter-tree|lib\/column-meta)\.ts$/ }, ({ path }) => {
      const source = readFileSync(path, 'utf8')
      const [from, to] = mutate[path.slice(DT.length + 1)] ?? ['', '']
      if (source.split(from).length !== 2 && from) { console.error(`INSTRUMENT-FAIL: ${path} 找不到(或不只一處)「${from}」`); process.exit(2) }
      return { contents: from ? source.replace(from, to) : source, loader: 'ts' }
    }) }],
  })
}
const TASKS = [
  { task: '供應商對帳', owner: { name: '林怡君' }, qty: 3, price: 120, dept: { title: '工程部' }, lane: { id: 3, title: '開發' }, floor: { no: 13 }, depot: { id: 3, name: '北倉' }, budget: { amount: 1200 }, stage: { key: 'dev', name: '開發中', at: '2026-06-02' }, labels: [{ key: 'urgent' }] },
  { task: '盤點', owner: { name: '陳志明' }, qty: 0, price: 80, dept: { title: '倉儲' }, lane: { id: 5, title: '測試' }, floor: { no: 2 }, depot: { id: 5, name: '南倉' }, budget: { amount: 300 }, stage: { key: 'todo', name: '未開始', at: '2026-06-09' }, labels: [] },
  { task: '新人訓練', owner: null, qty: 5, price: 40, dept: null, lane: null, floor: null, depot: null, budget: null, stage: null, labels: [{ key: 'hr' }, { key: 'urgent' }] },
]
// 拿欄名當鍵拿不到值的欄:[欄的寫法, 欄定義, 條件, 該留下的列]
const SOURCES = [
  ['取值函式(兩欄相乘)', { id: 'total', accessorFn: (row) => row.qty * row.price }, ['gte', 200], ['供應商對帳', '新人訓練']],
  ['另給 id', { id: 'title', accessorKey: 'task' }, ['contains', '對帳'], ['供應商對帳']],
  ['路徑、另給 id', { id: 'ownerName', accessorKey: 'owner.name' }, ['is_set', ''], ['供應商對帳', '盤點']],
  ['路徑、沒給 id', { accessorKey: 'owner.name' }, ['contains', '林'], ['供應商對帳']],
]
// 資料裡有同名的鍵,放的卻是整個物件
const OBJECTS = [
  ['路徑、id 是第一段', { id: 'owner', accessorKey: 'owner.name', meta: { type: 'string' } }, ['contains', '林'], ['供應商對帳']],
  ['函式拿文字', { id: 'dept', accessorFn: (row) => row.dept?.title, meta: { type: 'string' } }, ['contains', '工程'], ['供應商對帳']],
  ['函式拿物件的 name', { id: 'owner', accessorFn: (row) => row.owner?.name, meta: { type: 'string' } }, ['contains', '林'], ['供應商對帳']],
  ['函式拿金額', { id: 'budget', accessorFn: (row) => row.budget?.amount, meta: { type: 'currency' } }, ['gte', 1000], ['供應商對帳']],
  ['函式拿選項(物件另有 name)', { id: 'stage', accessorFn: (row) => row.stage?.key, meta: { type: 'select' } }, ['is', ['dev']], ['供應商對帳']],
  ['函式拿選項,值本來就是數字', { id: 'lane', accessorFn: (row) => row.lane?.id, meta: { type: 'select' } }, ['is', ['3']], ['供應商對帳']],
  ['路徑拿選項,值本來就是數字', { id: 'lane', accessorKey: 'lane.id', meta: { type: 'select' } }, ['is', ['3']], ['供應商對帳']],
  ['函式拿文字,值本來就是數字', { id: 'floor', accessorFn: (row) => row.floor?.no, meta: { type: 'string' } }, ['contains', '3'], ['供應商對帳']],
  ['函式拿文字,值是數字、物件另有 name:包含', { id: 'depot', accessorFn: (row) => row.depot?.id, meta: { type: 'string' } }, ['contains', '3'], ['供應商對帳']],
  ['函式拿文字,值是數字、物件另有 name:是', { id: 'depot', accessorFn: (row) => row.depot?.id, meta: { type: 'string' } }, ['is', '3'], ['供應商對帳']],
  ['函式拿選項,值是數字、物件另有 name', { id: 'depot', accessorFn: (row) => row.depot?.id, meta: { type: 'select' } }, ['is', ['3']], ['供應商對帳']],
  ['函式拿日期', { id: 'stage', accessorFn: (row) => row.stage?.at, meta: { type: 'date' } }, ['is_on_or_before', '2026-06-05'], ['供應商對帳']],
  ['函式拿清單', { id: 'labels', accessorFn: (row) => row.labels.map((label) => label.key), meta: { type: 'multiSelect' } }, ['has_any_of', ['urgent']], ['供應商對帳', '新人訓練']],
]
// 資料裡有同名的鍵:傳不傳 columns 都一樣
const RANK = { todo: 1, done: 2 }
const OMITTED = Symbol('這一列沒有這個鍵')
const KEYED = [
  ['同鍵', { accessorKey: 'v' }, ['盤點', '', null, undefined, 0, 3, true, false, [], ['林怡君'], '2026-06-01', { name: '林怡君' }]],
  ['取值函式只是排序名次', { id: 'v', accessorFn: (row) => RANK[row.v] ?? 0 }, ['done', 'todo', '', null, undefined]],
  ['有的列省略了空欄位', { id: 'v', accessorFn: (row) => row.v }, [12, null, OMITTED]],
  ['人員欄,函式拿名次', { id: 'v', accessorFn: (row) => RANK[row.v?.name] ?? 0, meta: { type: 'person' } }, [{ name: 'done' }, { name: 'todo' }, null]],
  ['人員欄,路徑的第一段是 id', { id: 'v', accessorKey: 'v.name', meta: { type: 'person' } }, [{ name: '林怡君' }, { name: '' }, null]],
]
const tree = (field, op, value) => ({ mode: 'flat', conjunction: 'and', children: [{ kind: 'cond', id: 'c', field, op, value }] })
/** 回不符的那幾格的名字 */
function filterMismatches({ evaluateTree, getColumnId, getTableColumnId }) {
  const bad = []
  for (const [name, column, [op, value], want] of [...SOURCES, ...OBJECTS]) {
    const columns = [column]
    const makeTable = (state) => constructTable({
      features: { ...dataTableFeatures, coreReactivityFeature: storeReactivityBindings() },
      data: TASKS, columns, renderFallbackValue: null, state,
      getColumnCanGlobalFilter: () => true, globalFilterFn: (row, _id, t) => evaluateTree(t, row.original, columns),
    })
    const id = makeTable({}).getAllLeafColumns()[0].id
    if (getTableColumnId(column) !== id) bad.push(`F ${name}:排序面板的 id | 給「${getTableColumnId(column)}」,表格認「${id}」`)
    for (const [who, field] of [['面板的欄名', getColumnId(column)], ['表格的 id', id]]) {
      const kept = makeTable({ globalFilter: tree(field, op, value) }).getFilteredRowModel().rows.map((row) => row.original.task)
      if (!same(kept, want)) bad.push(`F ${name}:${who} | ${field} 得 ${JSON.stringify(kept)} 應 ${JSON.stringify(want)}`)
    }
  }
  for (const [name, column, values] of KEYED) {
    const differs = []
    for (const [op, value] of [['contains', '盤'], ['is', 'done'], ['is', [{ name: '林怡君' }]], ['is_not', 'done'], ['is_set', ''], ['is_not_set', ''], ['gte', 0], ['is_true', ''], ['has_any_of', ['林怡君']]]) {
      for (const v of values) {
        const row = v === OMITTED ? {} : { v }
        if (evaluateTree(tree('v', op, value), row) !== evaluateTree(tree('v', op, value), row, [column])) differs.push(`${op} ${JSON.stringify(value)} × ${JSON.stringify(row)}`)
      }
    }
    if (differs.length) bad.push(`F ${name}:傳 columns 前後一樣 | ${differs.join('、')}`)
  }
  return bad
}
if (!SELFTEST) {
  await bundleFilter('column-sorting-filter.mjs')
  const bad = filterMismatches(await import('../.gate-bundles/column-sorting-filter.mjs'))
  record(bad.length === 0, `F 篩選拿得到值(${SOURCES.length} 種沒有同名鍵、${OBJECTS.length} 種同名鍵放整個物件的欄 × 兩種欄名;${KEYED.length} 種有同名鍵的,傳 columns 前後一樣)`, bad.join(';'))
}

if (SELFTEST) {
  const OWN = 'field in Object(row) && !isUnreadable(own, personal)'
  await bundleFilter('column-sorting-filter-by-name.mjs', { 'filter-tree.ts': ['read ? read(row) : row?.[cond.field]', 'row?.[cond.field]'] })
  await bundleFilter('column-sorting-filter-always-read.mjs', { 'filter-tree.ts': [OWN, 'false'] })
  await bundleFilter('column-sorting-filter-blank-read.mjs', { 'filter-tree.ts': [OWN, 'own && !isUnreadable(own, personal)'] })
  await bundleFilter('column-sorting-filter-object-value.mjs', { 'filter-tree.ts': [OWN, 'field in Object(row)'] })
  await bundleFilter('column-sorting-filter-number-is-rank.mjs', { 'filter-tree.ts': ['return read(row)', "const value = read(row)\n    return own != null && !isUnreadable(own, true) && typeof value === 'number' && !/number|currency|date/.test(type ?? '') ? own : value"] })
  await bundleFilter('column-sorting-filter-filled.mjs', { 'filter-tree.ts': ['return read(row)', "return read(row) ?? '-'"] })
  await bundleFilter('column-sorting-filter-panel-name-only.mjs', { 'filter-tree.ts': [' ?? columns.find((col) => getTableColumnId(col) === c.field)', ''] })
  const rows = (list) => list.flatMap(([name]) => [`F ${name}:面板的欄名`, `F ${name}:表格的 id`])
  const keyed = (...names) => names.map((name) => `F ${name}:傳 columns 前後一樣`)
  for (const [what, mod, want] of [
    ['一律拿欄名當鍵(修前)', await import('../.gate-bundles/column-sorting-filter-by-name.mjs'), rows([...SOURCES, ...OBJECTS])],
    ['有同名的鍵也用取值函式', await import('../.gate-bundles/column-sorting-filter-always-read.mjs'), keyed('取值函式只是排序名次', '人員欄,函式拿名次', '人員欄,路徑的第一段是 id')], // 名次紅在空白格:null 變成第 0 名
    ['看值空不空,不看有沒有鍵', await import('../.gate-bundles/column-sorting-filter-blank-read.mjs'), keyed('取值函式只是排序名次', '人員欄,函式拿名次')],
    ['物件也當成值', await import('../.gate-bundles/column-sorting-filter-object-value.mjs'), rows(OBJECTS)],
    ['物件有 name 時,拿到的數字當成名次', await import('../.gate-bundles/column-sorting-filter-number-is-rank.mjs'), rows(OBJECTS.filter(([name]) => name.includes('物件另有 name:') || name.endsWith('值是數字、物件另有 name')))],
    ['拿不到值時補一個字', await import('../.gate-bundles/column-sorting-filter-filled.mjs'), [...rows([SOURCES[2]]), ...keyed('有的列省略了空欄位')]],
    ['不認表格的 id', await import('../.gate-bundles/column-sorting-filter-panel-name-only.mjs'), ['F 路徑、沒給 id:表格的 id']],
  ]) {
    const got = filterMismatches(mod).map((line) => line.split(' | ')[0])
    if (!same(got, want)) { console.log(`✗ 對照「${what}」該剛好紅 ${want.join('、')},紅了 ${got.join('、') || '無'}`); process.exit(1) }
    console.log(`[selftest] 對照「${what}」剛好紅了該紅的 ${want.length} 格:${want.join(' / ')}`)
  }
  const need = 6
  console.log(`[selftest] 修前比法(TanStack 'auto')被判定表抓到 ${mismatch.length} 格不符(需 ≥ ${need}):${mismatch.join(' / ')}`)
  if (mismatch.length < need) { console.log('✗ 判定表抓不到修前的病 → 沒在驗這條規則'); process.exit(1) }
  console.log('✓ selftest:判定表會紅')
  process.exit(0)
}
fails = mismatch.length
console.log(fails === 0 ? `✓ test-data-table-column-sorting:全部相符` : `✗ test-data-table-column-sorting:${fails} 格不符`)
process.exit(fails === 0 ? 0 : 1)
