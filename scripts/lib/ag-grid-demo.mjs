/**
 * 標竿頁的建置:AG Grid Community 37.0.0 的對照頁,兩個情境,加上同一份內容的我們自己那一頁(BL-672)。
 * 規格:packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md「標竿與目標」。
 *
 *   pin500      500 列、左右各有釘選欄、可勾選,格子是純文字,其餘照 AG Grid 預設 —— 之前五輪對照用的那一頁。
 *   same-content 「專案排程全功能整合」那一則範例原封不動,只把裡面的 DataTable 換成 AG Grid:同一份資料、同一組欄、
 *               每一格用 DS 自己的格子元件畫。比的只剩兩邊的表格怎麼捲,不是格子的內容誰重。
 *               AG Grid 社群版沒有樹狀列,展開的子項目攤平成一般列;選取欄用它自己的勾選框。
 *               文字欄點一下就能編輯(AG Grid 內建的文字編輯器),送出走範例自己的 handleCommit —— 跟我們那一邊同一份資料流
 *               (AG Grid 的 readOnlyEdit:它不改列資料,由外面換新的 rowData 進來),「點一格進編輯」「送出編輯」才比得起來。
 *   ds          同一則範例、同一份打包,用我們自己的 DataTable 畫 —— 跟 same-content 比時兩邊只差表格。
 *               `root` 換成另一棵原始碼樹(例:上一版)就是上一版的 DataTable。
 *
 * ag-grid-* 不進 package.json(不出貨、平常也用不到):裝在 repo 的 tmp/ 底下,版本與完整性雜湊寫死在本檔,對不上就停。
 * 呼叫端:scripts/tools/data-table-benchmark-table.mjs `--build-ag-demo=<輸出目錄>`。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { bundleDsHarness, compileDsCss, dsSourceDir, InstrumentError, REPO_ROOT, replaceOnce } from './ds-source-harness.mjs'

export const AG_GRID_VERSION = '37.0.0'
const INTEGRITY = {
  'ag-grid-community': 'sha512-SE0FIZf7ThOEpxWdPjvf4extYWeMpCL9h/4r+m8On83SAzAeOo6Qss3AUNAYwQ+d4H1bsC5RNEaGwlTsm00KHg==',
  'ag-grid-react': 'sha512-Jn3+FhNpXLorPfC25dJ3iJ4Chbh8glJqXC0A1KV7SXIs1Gh6DC8j3qYdIvkmTsWx53ShDunzWRhAyprbYmXSHw==',
}
export const AG_DEMO_SCENES = ['pin500', 'same-content', 'ds']
const STORY_FILE = 'components/DataTable/data-table.stories.tsx'

/** 同一則範例裡代替 DataTable 的元件:收 DataTable 的 props,用 AG Grid 畫。 */
const ADAPTER = `
import * as React from 'react'
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { resolveCellComponent } from '@/design-system/components/DataTable/cell-registry'
ModuleRegistry.registerModules([AllCommunityModule])

const noop = () => {}
function CellOf({ value, data, context, colDef }: any) {
  const meta = context.metaOf[colDef.field]
  const Cell = resolveCellComponent(meta.type)
  return <Cell value={value} meta={meta} mode="view" size="md" isEditable={Boolean(meta.editable)} row={data} ariaLabel={colDef.headerName} onRequestEdit={noop} />
}
const ActionsOf = ({ data, context }: any) => context.rowActions(data)

/** 範例裡的 <DataTable> 換成這一個:網址 scene=ds 用我們自己的表格,其餘用 AG Grid。 */
export const tableFor = (own: any): any => (new URLSearchParams(location.search).get('scene') === 'ds' ? own : AgGridTable)

function AgGridTable({ columns, data, tableOptions, pinnedLeftColumns = [], rowActions, onCellCommit }: any) {
  const expanded = tableOptions?.state?.expanded ?? {}
  const rows = React.useMemo(() => {
    const flat = (list: any[]): any[] => list.flatMap((row) => (row.children && expanded[row.id] ? [row, ...flat(row.children)] : [row]))
    return flat(data)
  }, [data, expanded])
  const metaOf = React.useMemo(() => Object.fromEntries(columns.map((c: any) => [c.accessorKey, c.meta])), [columns])
  const context = React.useMemo(() => ({ metaOf, rowActions }), [metaOf, rowActions])
  const columnDefs = React.useMemo(() => [
    ...columns.map((c: any) => ({ field: c.accessorKey, headerName: c.header, width: c.meta.width, cellRenderer: CellOf, editable: Boolean(c.meta.editable) && c.meta.type === 'string', ...(pinnedLeftColumns.includes(c.accessorKey) ? { pinned: 'left' } : {}) })),
    { colId: '__actions', headerName: '', width: 56, pinned: 'right', cellRenderer: ActionsOf },
  ], [columns, pinnedLeftColumns.join()])
  return <div style={{ flex: '1 1 0', minHeight: 0 }}><AgGridReact rowData={rows} columnDefs={columnDefs as any} context={context} getRowId={(p: any) => p.data.id}
    singleClickEdit readOnlyEdit onCellEditRequest={(e: any) => onCellCommit?.(e.data.id, e.colDef.field, e.newValue)}
    rowSelection={{ mode: 'multiRow' }} selectionColumnDef={{ pinned: 'left' }} /></div>
}
`

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { RoadmapAllInOne } from '@/design-system/${STORY_FILE.replace(/\.tsx$/, '')}'
ModuleRegistry.registerModules([AllCommunityModule])

const CITY = ['北區', '中區', '南區', '東區', '外島']
const STATE = ['待出貨', '出貨中', '已送達', '退貨中']
const rows = Array.from({ length: 500 }, (_, i) => ({
  id: 'SO-' + String(24001 + i), customer: CITY[i % 5] + '門市 ' + (i % 40 + 1), state: STATE[i % 4], city: CITY[i % 5],
  items: i % 9 + 1, amount: 1200 + (i * 137) % 9800, owner: '業務 ' + (i % 12 + 1), due: '2026-12-' + String(i % 28 + 1).padStart(2, '0'), note: '第 ' + (i + 1) + ' 筆',
}))
const columnDefs = [
  { field: 'id', headerName: '訂單', width: 120, pinned: 'left' }, { field: 'customer', headerName: '客戶', width: 180 }, { field: 'state', headerName: '狀態', width: 130 },
  { field: 'city', headerName: '出貨倉', width: 130 }, { field: 'items', headerName: '品項', width: 100 }, { field: 'amount', headerName: '金額', width: 130 },
  { field: 'owner', headerName: '負責人', width: 150 }, { field: 'due', headerName: '到貨日', width: 140 }, { field: 'note', headerName: '備註', width: 120, pinned: 'right' },
]
const Pin500 = () => <div style={{ height: '100vh' }}><AgGridReact rowData={rows} columnDefs={columnDefs as any} getRowId={(p: any) => p.data.id} rowSelection={{ mode: 'multiRow' }} selectionColumnDef={{ pinned: 'left' }} /></div>
const SameContent = (RoadmapAllInOne as any).render
const scene = new URLSearchParams(location.search).get('scene')
createRoot(document.getElementById('root')!).render(<TooltipProvider>{scene === 'pin500' ? <Pin500 /> : <SameContent />}</TooltipProvider>)
`

function installAgGrid(dir) {
  const names = Object.keys(INTEGRITY)
  if (!names.every((name) => existsSync(join(dir, 'node_modules', name, 'package.json')))) {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'package.json'), `${JSON.stringify({ private: true, dependencies: Object.fromEntries(names.map((n) => [n, AG_GRID_VERSION])) }, null, 2)}\n`)
    // React 用 repo 自己的那一份(不裝 peer),兩邊同一個 React 才比得起來
    const run = spawnSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--legacy-peer-deps'], { cwd: dir, encoding: 'utf8' })
    if (run.status !== 0) throw new InstrumentError(`裝不到 AG Grid ${AG_GRID_VERSION}:${(run.stderr || run.stdout || '').trim().split('\n').slice(-3).join(' / ')}`)
  }
  const lock = JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf8')).packages
  for (const name of names) {
    const got = lock[`node_modules/${name}`]
    if (got?.version !== AG_GRID_VERSION || got?.integrity !== INTEGRITY[name]) throw new InstrumentError(`${name} 裝到的不是釘住的那一份(${got?.version} ${got?.integrity})`)
  }
}

/** 建到 outDir(index.html + app.js + app.css);回傳給量測工具的 `<名>=<目錄>#<網址>`,每個情境一段。 */
export async function buildAgGridDemo(outDir, { root = REPO_ROOT } = {}) {
  const work = join(REPO_ROOT, 'tmp/ag-grid-demo')
  installAgGrid(work)
  const adapter = join(work, 'ag-grid-table.tsx')
  writeFileSync(adapter, ADAPTER)
  const story = resolve(dsSourceDir(root), STORY_FILE)
  let swapped = false
  const code = await bundleDsHarness({
    root, harness: HARNESS, harnessName: 'ag-grid-demo.tsx',
    resolveFrom: { dir: work, packages: Object.keys(INTEGRITY) },
    mutate: (path, src) => {
      if (path !== story) return src
      swapped = true
      return `import { tableFor } from ${JSON.stringify(adapter)}\n${replaceOnce(src, /<DataTable\n(\s+)columns=\{columns\}\n(\s+)data=\{filteredData\}\n(\s+)maxHeight="100%"\n(\s+)inlineEdit\n/, '<BenchmarkTable\n$1columns={columns}\n$2data={filteredData}\n$3maxHeight="100%"\n$4inlineEdit\n')}\nconst BenchmarkTable = tableFor(DataTable)\n`
    },
  })
  if (!swapped) throw new InstrumentError(`${STORY_FILE} 沒被打包進標竿頁`)
  const css = await compileDsCss({ root, extraSources: [HARNESS, ADAPTER] })
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'app.js'), code)
  writeFileSync(join(outDir, 'app.css'), css)
  writeFileSync(join(outDir, 'index.html'), '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>AG Grid 對照頁</title><link rel="stylesheet" href="app.css"></head><body style="margin:0"><div id="root"></div><script src="app.js"></script></body></html>\n')
  return AG_DEMO_SCENES.map((scene) => `${scene === 'ds' ? 'ds' : `ag37-${scene}`}=${outDir}#/index.html?scene=${scene}`)
}
