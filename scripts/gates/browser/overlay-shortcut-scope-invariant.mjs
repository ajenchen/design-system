#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#Filmstrip 規則 「沒有縮圖、或圖片載入失敗,用同一個圖示 + 副檔名」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#Filmstrip 規則 「`thumbnailSrc` 載入失敗就用圖示 + 副檔名,圖片檔也不退回 `url`」
 * @implements packages/design-system/src/components/FileItem/file-item.spec.md#Mode 「照檔名放最接近那種檔案的圖示(對照只有一份 `../../lib/file-type-icon.ts`,認不得的用一般檔案),不寫檔名第一個字、也不寫副檔名」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#狀態處理的職責邊界 「換成跟不支援的檔案同一個版面」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#Renderer Registry(延伸機制) 「透明的地方點了會關,不透明的地方點了不關」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#視覺 Token 「跟工具列同一個底,背後頁面不會跟說明混在一起」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#畫布自適應(container resize reflow,2026-07-08 codify — 原只活在 code 註解) 「一個 fit 請求只套用一次」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#鍵盤支援 「**帶 `Ctrl` / `Cmd` / `Alt` 的組合不接手**:上表都是單鍵,組合鍵留給瀏覽器與應用程式(尋找、頁面縮放、上一頁;同 `ds-canonical/references/keyboard-model-canonical.md`「修飾鍵組合」列)。`Shift` 不在此列,多數鍵盤的 `+` 要按它。」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#Prev/Next 檔案切換(idle-fade) 「看久一點再按同一個位置,還是換檔、不會關掉檢視器」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#Prev/Next 檔案切換(idle-fade) 「多按的那一下不關檢視器」
 * @implements packages/design-system/src/components/FileUpload/file-upload.spec.md#Props 行為 「不能加檔案,清單也沒有移除鈕;`fileActions`(下載、預覽)照舊」
 * @implements packages/design-system/src/components/Carousel/carousel.spec.md#Arrow Props(API 契約,2026-07-18 決策14) 「換成別的 variant 就照那個 variant 在頁面上的樣子,跟著頁面的深淺色」
 * @implements packages/design-system/src/components/Carousel/carousel.spec.md#A11y 預設 「**其他本來就用方向鍵的控件也不接手**:單選鈕、滑桿、分頁列、清單、表格、樹、數字調整、選單與下拉的觸發欄位(組合元件的判斷 = 同檔 `nestedCompositeOf`),以及從投影片開出來的浮層;帶 `Ctrl` / `Cmd` / `Alt` 的組合留給瀏覽器(閘:`scripts/gates/browser/overlay-shortcut-scope-invariant.mjs` 原始碼段)。」
 * @implements packages/design-system/src/components/FileUpload/file-upload.spec.md#Props 行為 「不是按 ×、從外面被拿掉的(別人刪了它),焦點接到**下一列本身**,不是它的移除鈕」
 * @implements packages/design-system/src/components/FileUpload/file-upload.spec.md#A11y 預設 「焦點留在原本那一列,焦點離開後清單才變成不能停的」
 * @implements packages/design-system/src/components/FileUpload/file-upload.spec.md#四狀態視覺(world-class dropzone 慣例) 「拖著時才變成停用或載入中的,離開或放開之後照樣算結束」
 * @implements packages/design-system/src/components/FileItem/file-item.spec.md#Status ↔ Action hover-swap（passive → active affordance） 「那顆鈕留在原處(停用的樣子),焦點離開才收」
 * @implements packages/design-system/src/components/FileUpload/file-upload.spec.md#A11y 預設 「**產品傳的 `onKeyDown` / `onDragEnter` / `onDragLeave` / `onDragOver`**:先跑產品的,內建行為照跑(同 `onClick`)。」
 * @implements packages/design-system/src/components/Carousel/carousel.spec.md#減少動態 「系統設了「減少動態」時換張直接到位、不滑(箭頭、dots、方向鍵同一條;`motion.spec.md`)。」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#互動規則 「直接輸入數字 + Enter 套用,小數四捨五入成整數(`12.5%` → 13);全形照 `../NumberInput/number-input.spec.md`「邊界案例」;輸入非法值 blur 時還原為上一個有效值」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#ImageRenderer 規則 「大圖與縮圖列的縮圖都墊」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#ImageRenderer 規則 「圖片載入後才墊,載入中不會先閃一塊白」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#ImageRenderer 規則 「**滑鼠滾一格約 3%**(原 10% 在連續滾動時跳幅過大)」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#ImageRenderer 規則 「鍵盤沒有真的按著 Ctrl、一下不到 50 的才算捏合(跟 Storybook 流程畫布同一套分法),按著 Ctrl 滾滑鼠照滾輪一格算」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#ImageRenderer 規則 「**圖自己縮放後回報的百分比不拿來置中**,只有工具列與鍵盤改的才置中」
 * @implements packages/design-system/src/components/Carousel/carousel.spec.md#邊界狀態 「`outside` 一樣:兩顆箭頭收起,讓出的位置也一起收掉,投影片用滿整個寬度。」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#定位 「直接放進 `AspectRatio` 時,預設比例改用那個框的、寬撐滿,剛好填滿」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#定位 「自己寫的比例與高度照樣算數」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#視覺 token 「產品在 `tick` 傳了 `fill` 或 `style.fill`、給軸 `stroke`、或用 class 給色,就照產品的」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#視覺 token 「產品給了 `fill` 或 `fontWeight`,那一項就照產品的」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#資料標籤 「提示框的色點跟著那一條、那一點;疊起來的長條只換其中一段也對」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#軸標題 「字級跟刻度一樣是 `text-caption`,用主要文字色加 `font-medium` 分出來」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#軸標題 「刻度數字是次要文字色」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#滑過指示(Recharts 叫 tooltip cursor) 「帶 = `--neutral-hover`,不描邊,跟資料表格列滑過同一色」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#邊界案例 「提示的標題照寫滑鼠停在的那個橫軸值(0 也寫),`labelFormatter` 第一個參數收到的也是它」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#邊界案例 「提示改寫滑鼠底下現在那一格」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#邊界案例 「收掉之後換資料不會自己跑回來;滑鼠不在圖上、用方向鍵看資料點時,留在那一筆」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#邊界案例 「產品的 `onMouseMove` 不會因此多收到」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#邊界案例 「提示與滑過指示換到鍵盤停的那一格,讀屏念的也是那一格;滑鼠再動就回到滑鼠底下」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#按鈕順序(canonical triangulation) 「正在看的那個被拿掉 → 留在同一個位置,是最後一個就往前一個」
 * 浮層快捷鍵的作用域必須限定在自己那一區(2026-09-08)
 *
 * FileViewer 的 window keydown 舊版只排除 input / textarea / contentEditable,其餘一律接手。
 * 在「檢視器是唯一可聚焦的東西」的年代看不出問題 —— 但那是**被 modal 遮住而剛好沒事**,
 * 不是真的有作用域。一旦有東西與它並存(agent 原則 v14 條 A/B),在旁邊那一區的**按鈕**上
 * 按方向鍵就會操作到這個檢視器,而使用者的視線根本不在這裡。
 *
 * 兩條都驗,缺一不可:
 *   (A) 焦點在檢視器**外**的可聚焦元素 → 快捷鍵**不得**生效
 *   (B) 焦點在檢視器**內** → 快捷鍵**仍然**要生效(否則就是把功能弄壞來換綠燈)
 *
 * 開 story(2026-09-25 起):lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)——
 * Storybook 回報渲染完成(含 play)+ render-health + 檢視器標題(被量的指紋本身)出現 + 版面連續 10 影格靜止(開啟動畫走完)。
 * 取代原本「load + 等標題 30 秒(逾時被 `.catch(() => {})` 吞掉)」:舊寫法在 story 開不起來時以「前提:檢視器已開」紅,
 * 讀起來像產品沒開檢視器;`--selftest` 下則印「這支閘是假綠」—— 兩個都指控錯對象(M37)。
 * 現在開不起來 = 儀器失效:點名 story、附同源 404、exit 2 —— 不是產品裁決,也不算對照組結果。
 *
 * 原始碼段(2026-12-22;DS 原始碼打包進空白頁,`scripts/lib/ds-source-rows.mjs`,不需要 storybook 建置):檔案與媒體元件「不搶不屬於自己的東西」——
 *   FileViewer / Carousel 不接手帶修飾鍵的組合、Carousel 不搶投影片裡控件與浮層的方向鍵(carousel.spec.md「A11y 預設」)、
 *   使用者自己改的倍率不被 resize 收回、「符合寬度」只套用一次(file-viewer.spec.md「ImageRenderer 規則」)、
 *   FileUpload 收到產品的處理程式時內建行為照跑、停用時收掉移除鈕、停用時焦點留在那一列、檔案從外面被拿掉時焦點接到下一列、拖著時才停用的外框不亮著、按「重試」後焦點留在那顆鈕、檢視器的換檔箭頭淡出後照樣按得到、
 *   只有一張的輪播把放外側的箭頭與空位收掉、
 *   檢視器的圖片載入失敗時換成說明、縮圖換成那種檔案的圖示加副檔名,同一個檔案在工具列 / 中間 / 縮圖列與檔案清單是同一顆、
 *   看不到內容時檢視區不透明(背後頁面換顏色,畫面一個像素都不變)、點旁邊不關、圖後面載入後墊白底、
 *   滾輪一格 ≤ 5%(按著 Ctrl 滾也是)、觸控板捏合張開兩倍至少放大兩倍、頁面忙時捏合工具列的百分比仍跟圖一致、圖表直接放進比例框時照那個框的比例填滿、自己給的比例與高度照舊、滑過長條圖的帶不描邊、減少動態下輪播換張直接到位(一般設定照滑)。
 *   --selftest 逐一把每個根因還原成修前,必須剛好紅該紅的列;對照列恆綠。
 *
 * Run: `node scripts/gates/browser/overlay-shortcut-scope-invariant.mjs [--selftest [--shard=<k>/<n>]] [--source]`(讀 `<cwd>/storybook-static`;--source 只跑原始碼段)
 *   --shard:原始碼段的對照組分給幾格 CI 跑;第 0 片另跑現行原始碼那一整趟與 storybook 那一段。只能跟 --selftest 一起用。
 */
import { join } from 'node:path'
import { InstrumentError, radixOverlayVersions, replaceOnce, resolveSourceRoot, shardFromArgs } from '../../lib/ds-source-harness.mjs'
import { motionRows, runSourceRows, traceMove } from '../../lib/ds-source-rows.mjs'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, StoryRenderInstrumentError, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { FixtureInstrumentError, startDialogCoexistenceFixture } from '../../lib/dialog-coexistence-fixture.mjs'

const SELFTEST = process.argv.includes('--selftest')
const SHARD = shardFromArgs()
if (SHARD && !SELFTEST) { console.error('✗ --shard 只能跟 --selftest 一起用(判定只有一趟,不分片)'); process.exit(2) }

/** 檔名 → 該配的圖示(lucide 的名字)、縮圖上寫的字:每一種各一個,加上大寫、好幾個點、沒有副檔名、只有開頭一個點、點在最後、認不得的 */
const FILE_KINDS = [
  ['現場照片.JPG', 'file-image', 'JPG'], ['操作示範.mp4', 'file-play', 'MP4'], ['訪談錄音.m4a', 'file-headphone', 'M4A'], ['盤點表.xlsx', 'file-spreadsheet', 'XLSX'], ['月會簡報.pptx', 'file-chart-pie', 'PPTX'],
  ['圖面.v2.final.PDF', 'file-text', 'PDF'], ['備份.tar.gz', 'file-archive', 'GZ'], ['匯出設定.json', 'file-code', 'JSON'], ['README', 'file', '檔'], ['.gitignore', 'file', '檔'], ['備註.', 'file', '檔'], ['量測資料.dat', 'file', 'DAT'],
]
/** 圖示的名字(lucide 寫在 class 上,第一個是正名、後面是舊名)+ 旁邊的字;頁面內執行 */
const ICON_OF = `(el) => { const svg = el?.querySelector('svg'); return ([...(svg?.classList ?? [])].find((c) => c.startsWith('lucide-'))?.slice(7) ?? '沒有圖示') + (el?.textContent ?? '') }`

// ── 原始碼段:檔案與媒體元件的按鍵、縮放與容器(FileViewer / Carousel / FileUpload / FileItem)──────────────
const MEDIA_HARNESS = `
import * as React from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import { Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext } from '@/design-system/components/Carousel/carousel'
import { ChevronLeft } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { Slider } from '@/design-system/components/Slider/slider'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { FileItem } from '@/design-system/components/FileItem/file-item'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { AspectRatio } from '@/design-system/components/AspectRatio/aspect-ratio'
import { ChartContainer, ChartLabelList, ChartTooltipContent } from '@/design-system/components/Chart/chart'
import { Area, AreaChart, Bar, BarChart, Brush, Cell, ComposedChart, Funnel, FunnelChart, Label, LabelList, Line, LineChart, Pie, PieChart, PolarAngleAxis, PolarRadiusAxis, Radar, RadarChart, RadialBar, RadialBarChart, ReferenceLine, Scatter, ScatterChart, Tooltip, XAxis, YAxis, Sankey } from 'recharts'

const w = window as any
w.__log = []
// w.__slowRead 打開時,每讀一次檔名空轉那麼多毫秒(pinchInPage 的 afterPaint 用)
const image = (id: string, name: string, size: string) => ({ id, get name() { for (const end = performance.now() + (w.__slowRead ?? 0); performance.now() < end;); return name }, url: 'https://media.example.com/' + size + '/' + id + '-' + (w.__n ?? 0) + '.svg', mimeType: 'image/svg+xml', size: 2048 })
const viewer = () => <FileViewer defaultOpen files={[image('a', '廠區平面圖.svg', '1600x900'), image('b', '設備立面圖.svg', '1000x1600')]} aria-label="附件" />
// 整塊換成載入中再換回來:layout effect 重跑、狀態都還在(React 19 的 Activity 也是)
const never = new Promise(() => {}), Hold = ({ on }: { on: boolean }) => { if (on) throw never; return null }
// 開著時清單會變的檢視器;held = 位置由產品管
function ViewerList({ held }: any) {
  const [names, setNames] = React.useState('abcde'), [at, setAt] = React.useState(4)
  w.__list = (next: string) => flushSync(() => setNames(next)); w.__told ??= []
  return <FileViewer defaultOpen showFilmstrip files={[...names].map((id) => image(id, id + '.svg', '1600x900'))} initialIndex={2} {...(held ? { index: at } : {})} onIndexChange={(i) => { w.__told.push(i); setAt(i) }} aria-label="附件" />
}
const Reshown = () => {
  const [held, setHeld] = React.useState(false), [files] = React.useState(() => [image('a', '廠區平面圖.svg', 'once-' + Date.now())])
  w.__hold = (on: boolean) => flushSync(() => setHeld(on))
  return <React.Suspense fallback={null}><FileViewer defaultOpen files={files} aria-label="附件" /><Hold on={held} /></React.Suspense>
}
// 操作到一半才停用 / 載入中的上傳欄;按了「重試」就變成傳送中的檔案列
const UploadHeld = () => { const [own, setOwn] = React.useState<any>({}); w.__own = (next: any) => flushSync(() => setOwn(next))
  return <div style={{ width: 400 }}><FileUpload files={[{ id: 'a', name: '合約.pdf' }, { id: 'b', name: '報價單.pdf' }]} onRemove={log('remove')} {...own} /><button type="button">下一步</button></div> }
// 三份檔案、每列一顆 ⋯ 選單;window.__own 從外面換清單(不是按 ×)
const UploadGone = ({ mode }: { mode?: 'readonly' }) => { const [own, setOwn] = React.useState<any>({}); w.__own = (next: any) => flushSync(() => setOwn(next))
  return <div style={{ width: 400 }}><button type="button">上一步</button><Field mode={mode}><FieldLabel>合約附件</FieldLabel><FileUpload data-t="files" files={['合約', '報價單', '驗收單'].map((name) => ({ id: name, name: name + '.pdf' }))} onRemove={log('remove')}
    fileActions={(file) => <DropdownMenu><DropdownMenuTrigger asChild><Button iconOnly variant="text" size="xs" startIcon={ChevronLeft} aria-label={'更多 ' + file.name} /></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>下載</DropdownMenuItem></DropdownMenuContent></DropdownMenu>} {...own} /></Field></div> }
const FileRetry = () => { const [status, setStatus] = React.useState<any>('error'); w.__own = (next: any) => flushSync(() => setStatus(next))
  return <div style={{ width: 400 }}><FileItem name="合約.pdf" status={status} progress={20} onRetry={() => { w.__log.push('retry'); setStatus('uploading') }} /><button type="button">下一步</button></div> }
const slide = (label: string, child?: React.ReactNode) => <CarouselItem key={label}><p>{label}</p>{child}</CarouselItem>
const outside = (count: number, orientation: 'horizontal' | 'vertical' = 'horizontal') => (
  <Carousel arrowPlacement="outside" orientation={orientation} aria-label="顧客評語" data-t="outside" style={{ width: 400, margin: 60 }} setApi={(api: any) => { w.__api = api }}>
    <CarouselContent style={{ height: 160 }}>{Array.from({ length: count }, (_, i) => slide('評語 ' + (i + 1)))}</CarouselContent>
    <CarouselPrevious /><CarouselNext />
  </Carousel>
)
const carousel = (first: React.ReactNode, orientation: 'horizontal' | 'vertical' = 'horizontal') => (
  <Carousel orientation={orientation} aria-label="設備巡檢" style={{ width: 400, margin: 60 }} setApi={(api: any) => { w.__api = api }}>
    <CarouselContent style={{ height: 160 }}>{slide('巡檢項目', first)}{slide('照片')}{slide('簽核')}</CarouselContent>
  </Carousel>
)
const radios = <div><label><input type="radio" name="result" value="ok" defaultChecked data-t="target" />正常</label><label><input type="radio" name="result" value="ng" />異常</label></div>
const menu = <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-t="target">更多</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>複製</DropdownMenuItem><DropdownMenuItem>刪除</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
const log = (name: string) => () => { w.__log.push(name) }
// 比例框裡的圖表:每一格是「比例 × 產品在框上寫的排版 × 產品給圖表的尺寸」,都放在 400 寬的欄裡
// 下一行是突變會換成的 class:樣式照原始碼出現過的字產生,不列在這裡,突變套上去就沒有樣式、紅得不對
// aspect-video [&_.recharts-label>tspan]:!fill-[#808080] [&_.recharts-polar-angle-axis-tick-value>tspan]:!fill-[#808080] [[data-ds-aspect-ratio]>&]:h-full [[data-ds-aspect-ratio]_&]:[--chart-ratio:var(--aspect-ratio-value)] [[data-ds-aspect-ratio]_&]:[--chart-width:100%] [&_tspan]:fill-fg-secondary [&_.recharts-cartesian-axis-tick-value:not([fill^=rgb])>tspan]:fill-fg-secondary
const SALES = [{ month: '一月', amount: 3 }, { month: '二月', amount: 5 }]
const chart = (own: any = {}) => <ChartContainer config={{ amount: { label: '金額' } }} {...own}><BarChart data={SALES}><Bar dataKey="amount" isAnimationActive={false} /></BarChart></ChartContainer>
const BOX_LAYOUTS = ['', 'block', 'flex', 'flex flex-col', 'grid', 'flex items-center justify-center']
const inRatio = (ratio: number, layout: string, own?: any, key?: string) => <div key={key ?? ratio + layout} data-cell={(ratio.toFixed(2) + ' ' + layout).trim()} style={{ width: 400 }}><AspectRatio ratio={ratio} className={layout}>{chart(own)}</AspectRatio></div>
const CHART_CONFIG = { amount: { label: '金額' } }, STILL = { dataKey: 'amount', isAnimationActive: false }, TIP = <Tooltip isAnimationActive={false} />
const nth = (count: number, at = (i: number) => i) => Array.from({ length: count }, (_, i) => ({ month: '第' + (i + 1) + '筆', amount: i + 1, at: at(i) }))
const OwnChart = ({ rows, hear }: any) => <LineChart data={rows} {...hear}><XAxis dataKey="month" />{TIP}<Line {...STILL} /></LineChart>
const SwapData = () => {
  const [step, setStep] = React.useState(0)
  w.__step = (n: number) => flushSync(() => setStep(n))
  const rows = nth(step ? 24 : 6), box = (cell: string, chart: any) => <div data-cell={cell}><ChartContainer config={CHART_CONFIG}>{chart}</ChartContainer></div>
  const byTime = (data: any, domain: any) => <LineChart data={data}><XAxis dataKey="at" type="number" domain={domain} allowDataOverflow />{TIP}<Line {...STILL} /></LineChart>
  return <div style={{ width: 400 }}>
    {box('折線', <LineChart data={rows}><XAxis dataKey="month" />{TIP}<Line {...STILL} /></LineChart>)}
    {box('橫條', <BarChart data={rows} layout="vertical"><XAxis type="number" /><YAxis type="category" dataKey="month" />{TIP}<Bar {...STILL} /></BarChart>)}
    {box('每條線自己帶資料', <LineChart><XAxis dataKey="month" allowDuplicatedCategory={false} />{TIP}<Line data={rows} {...STILL} /></LineChart>)}
    {box('包成自己的元件', <OwnChart rows={rows} />)}
    {box('時間軸,筆數一樣、位置變', byTime(nth(11, step ? (i) => (i < 10 ? i * 2 : 100) : (i) => i * 10), [0, 100]))}
    {box('時間軸,資料一樣、範圍變', byTime(ELEVEN, step ? [0, 50] : [0, 100]))}
  </div>
}
const ELEVEN = nth(11, (i) => i * 10)
const NUMBERS = { type: 'number', domain: ['dataMin', 'dataMax'] }, WORDS = { type: 'category' }
const TITLES = [['數字 0', 0, NUMBERS], ['時間戳', 1767225600000, NUMBERS], ['類別軸上的數字', 2026, WORDS], ['日期', new Date(1767225600000), WORDS], ['空字串', '', WORDS], ['字', '一月', WORDS], ['設定裡有名字的字', 'q1', WORDS], ['圓餅,沒有橫軸', '一月', null],
  // 軸沒寫 dataKey:Recharts 交進來的是第幾筆(第一筆是 0),不是資料
  ['折線,沒寫橫軸', 5, (rows: any, tip: any) => <LineChart data={rows}>{tip}<Line {...STILL} /></LineChart>],
  ['橫軸沒寫 dataKey', 5, (rows: any, tip: any) => <LineChart data={rows}><XAxis />{tip}<Line {...STILL} /></LineChart>],
  ['橫條,沒寫縱軸', 5, (rows: any, tip: any) => <BarChart data={rows} layout="vertical"><XAxis type="number" dataKey="amount" />{tip}<Bar {...STILL} /></BarChart>],
  ['環形長條,沒寫軸', 5, (rows: any, tip: any) => <RadialBarChart data={rows}>{tip}<RadialBar {...STILL} /></RadialBarChart>],
  ['橫條,縱軸從 0 起', 0, (rows: any, tip: any) => <BarChart data={rows} layout="vertical"><XAxis type="number" /><><YAxis type="category" dataKey="at" /></>{tip}<Bar {...STILL} /></BarChart>],
  ['包成自己的元件,時間戳', 1767225600000, (rows: any, tip: any) => <OwnTimeChart rows={rows} tip={tip} />]]
const OwnTimeChart = ({ rows, tip, ...size }: any) => <LineChart data={[rows[0], { at: rows[0].at + 10, amount: 5 }]} {...size}><XAxis dataKey="at" {...NUMBERS} />{tip}<Line {...STILL} /></LineChart>
// 產品在事件裡加一筆(停在最右邊就載入更多;到 30 筆為止,弄壞時才停得下來、量得到次數)。[聽哪個事件, 寫在外框上, 圖表包成自己的元件(事件寫在元件裡面), 只聽、不加]
const HEARD: any = { '聽在圖表': ['onMouseMove'], '聽在外框': ['onMouseMove', true], '包成自己的元件': ['onMouseMove', false, true], '聽滑鼠進來': ['onMouseEnter'], '外框聽滑鼠離開': ['onMouseOut', true], '包成自己的元件,聽滑鼠進來': ['onMouseEnter', false, true, true] }
const HeardChart = ({ cell }: any) => {
  const [event, outside, own, still] = HEARD[cell], [count, setCount] = React.useState(12), [, redraw] = React.useState(0)
  const heard = { [event]: () => { w.__heard[cell] = (w.__heard[cell] ?? 0) + 1; if (!still) setCount((n) => Math.min(n + 1, 30)) } }, on = outside ? {} : heard
  w.__add[cell] = () => flushSync(() => setCount((n) => n + 6)); w.__redraw[cell] = () => flushSync(() => redraw((n) => n + 1))
  // 圖表外面那一層只數「滑鼠離開這一格」,在裡面的東西之間移動不算
  return <div data-cell={cell} onMouseOut={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) w.__left[cell] = (w.__left[cell] ?? 0) + 1 }}><ChartContainer config={CHART_CONFIG} {...(outside ? heard : {})}>{own ? <OwnChart rows={nth(count)} hear={on} /> : <LineChart data={nth(count)} {...on}><XAxis dataKey="month" />{TIP}<Line {...STILL} /></LineChart>}</ChartContainer></div>
}
const FlowChart = () => {
  const [step, setStep] = React.useState(0); w.__step = (n: number) => flushSync(() => setStep(n)); w.__flow = []
  const hear = (item: any, type: any, e: any) => { w.__flow.push([item && typeof item === 'object' ? '物件' : String(item), type, e?.nativeEvent instanceof MouseEvent ? 'mouse' : '沒有事件'].join('/')) }
  const data = { nodes: [{ name: '下單' }, { name: '出貨' }, { name: '退回' }], links: [{ source: 0, target: 1, value: 8 + step }, { source: 0, target: 2, value: 3 }] }
  return <div data-cell="流向" style={{ width: 400 }}><ChartContainer config={{ value: { label: '件數' } }}><Sankey data={data} nodeWidth={24} onMouseEnter={hear} onMouseLeave={hear}><Tooltip /></Sankey></ChartContainer></div>
}
const byMonth = (_: any, [item]: any) => item.payload.month
// 每一筆從左邊一塊連到右邊一塊,兩塊同名
const flow = (rows: any[]) => ({ nodes: [...rows, ...rows].map((row) => ({ name: row.month })), links: rows.map((row, i) => ({ source: i, target: rows.length + i, value: row.amount })) })
// 滑鼠停著按左右鍵:提示用 ChartTooltipContent(讀屏念的就是它),w.__left 數產品寫在圖表上的 onMouseLeave
const KeysCharts = () => {
  const [step, setStep] = React.useState(0); w.__step = (n: number) => flushSync(() => setStep(n)); w.__left ??= 0; w.__keys ??= 0
  const tip = <Tooltip isAnimationActive={false} content={<ChartTooltipContent />} />, rows = nth(step || 6), left = () => { w.__left++ }, key = () => { w.__keys++ }, axis = <XAxis dataKey="month" interval={0} padding={{ left: 24, right: 24 }} />
  const box = (cell: string, chart: any) => <div data-cell={cell}><ChartContainer config={CHART_CONFIG} onKeyDown={key}>{chart}</ChartContainer></div>
  return <div style={{ width: 400 }} onKeyDown={key}>
    {box('折線', <LineChart data={rows} onMouseLeave={left}>{axis}{tip}<Line {...STILL} /></LineChart>)}
    {box('長條', <BarChart data={rows} onMouseLeave={left}>{axis}{tip}<Bar {...STILL} /></BarChart>)}
    {box('圓餅', <PieChart>{tip}<Pie data={rows} nameKey="month" {...STILL} /></PieChart>)}
    {box('按鍵延後', <LineChart data={rows} throttledEvents="all">{axis}{tip}<Line {...STILL} /></LineChart>)}
    {box('一直開著', <LineChart data={rows}>{axis}<Tooltip defaultIndex={3} isAnimationActive={false} content={<ChartTooltipContent />} /><Line {...STILL} /></LineChart>)}
    {box('只指單根', <BarChart data={rows}>{axis}<Tooltip shared={false} isAnimationActive={false} content={<ChartTooltipContent labelFormatter={byMonth} />} /><Bar {...STILL} /></BarChart>)}
    {box('環形,有底色', <RadialBarChart data={rows}><Tooltip shared={false} isAnimationActive={false} content={<ChartTooltipContent labelFormatter={byMonth} />} /><RadialBar background {...STILL} /></RadialBarChart>)}
    {box('散佈', <ScatterChart><XAxis dataKey="at" type="number" /><YAxis dataKey="amount" type="number" /><Tooltip isAnimationActive={false} content={<ChartTooltipContent labelFormatter={byMonth} />} /><Scatter data={rows} isAnimationActive={false} /></ScatterChart>)}
    {box('散佈,有動畫', <ScatterChart><XAxis dataKey="at" type="number" /><YAxis dataKey="amount" type="number" /><Tooltip isAnimationActive={false} content={<ChartTooltipContent labelFormatter={byMonth} />} /><Scatter data={rows} /></ScatterChart>)}
    {box('環形,資料帶類別', <RadialBarChart data={rows.map((row) => ({ ...row, className: 'mine' }))}><Tooltip shared={false} isAnimationActive={false} content={<ChartTooltipContent labelFormatter={byMonth} />} /><RadialBar {...STILL} /></RadialBarChart>)}
    {['桑基圖的方塊', '桑基圖的連線'].map((cell) => <React.Fragment key={cell}>{box(cell, <Sankey data={flow(rows)}><Tooltip isAnimationActive={false} content={<ChartTooltipContent hideLabel nameKey="name" />} /></Sankey>)}</React.Fragment>)}
  </div>
}
// 產品滑過時存一個新物件:整張重畫,資料也是新的陣列。w.__in 數被叫幾次
const StoreChart = ({ cell }: any) => {
  const [, store] = React.useState<any>(), rows = nth(6), axis = <XAxis dataKey="month" />, hear = { onMouseEnter: () => { w.__in[cell] = (w.__in[cell] ?? 0) + 1; store({}) } }
  const charts: any = {
    '折線': () => <LineChart data={rows} {...hear}>{axis}<Tooltip /><Line dataKey="amount" /></LineChart>, '圓餅': () => <PieChart><Tooltip /><Pie data={rows} nameKey="month" dataKey="amount" {...hear} /></PieChart>,
    '只指單根': () => <BarChart data={rows}>{axis}<Tooltip shared={false} /><Bar dataKey="amount" {...hear} /></BarChart>, '散佈': () => <ScatterChart><XAxis dataKey="at" type="number" /><YAxis dataKey="amount" type="number" /><Tooltip /><Scatter data={rows} {...hear} /></ScatterChart>,
  }
  return <div data-cell={cell}><ChartContainer config={CHART_CONFIG}>{charts[cell]()}</ChartContainer></div>
}
const KINDS = ${JSON.stringify(FILE_KINDS.map(([name]) => name))}
const CASES: Record<string, () => React.ReactNode> = {
  viewer,
  'carousel-outside-one': () => outside(1),
  'carousel-outside-one-vertical': () => outside(1, 'vertical'),
  'carousel-outside-two': () => outside(2),
  'carousel-button': () => carousel(<button type="button" data-t="target">查看</button>),
  'carousel-radio': () => carousel(radios),
  'carousel-range': () => carousel(<input type="range" defaultValue={50} data-t="target" aria-label="音量" />),
  'carousel-slider': () => carousel(<Slider defaultValue={[50]} aria-label="音量" />),
  'carousel-menu': () => carousel(menu, 'vertical'),
  'carousel-variants': () => <>{(['tertiary', 'primary', 'secondary', 'text', 'link'] as const).map((v) => <div key={v} data-variant-row={v}>
    <Carousel aria-label={v} opts={{ loop: true }} style={{ width: 400 }}><CarouselContent style={{ height: 60 }}>{slide('一')}{slide('二')}{slide('三')}</CarouselContent><CarouselPrevious variant={v} /><CarouselNext variant={v} /></Carousel>
    <Button data-t="plain" variant={v} iconOnly startIcon={ChevronLeft} aria-label="一般按鈕" />
  </div>)}</>,
  upload: () => <div style={{ width: 400 }}><FileUpload /></div>,
  'upload-handlers': () => <div style={{ width: 400 }}><FileUpload onKeyDown={log('keydown')} onDragEnter={log('enter')} onDragLeave={log('leave')} onDragOver={log('over')} /></div>,
  blank: () => <p>沒有檢視器</p>,
  'chart-fills': () => <>{[1, 16 / 9, 21 / 9].flatMap((ratio) => BOX_LAYOUTS.map((layout) => inRatio(ratio, layout)))}</>,
  'chart-own-ratio': () => <>{inRatio(1, '', { className: 'aspect-[4/3]' }, 'class')}{inRatio(1, 'block', { style: { aspectRatio: '4 / 3' } }, 'style')}{inRatio(1, 'flex flex-col', { className: 'aspect-[4/3]' }, 'col')}</>,
  'chart-own-height': () => <>{BOX_LAYOUTS.flatMap((layout) => [inRatio(1, layout, { className: 'h-[200px]' }, layout + 'h'), inRatio(1, layout, { style: { height: 200 } }, layout + 's'), inRatio(1, layout, { className: 'max-h-[200px]' }, layout + 'm')])}</>,
  'chart-axis-text': () => <div style={{ width: 400 }}>{[['淺色', 'light'], ['深色', 'dark'], ['產品自己給色', 'light', { fill: 'rgb(200, 0, 0)' }], ['產品用 style 給色', 'light', { style: { fill: 'rgb(200, 0, 0)' } }], ['產品給軸 stroke', 'light', undefined, 'rgb(200, 0, 0)'], ['產品用 class 給色', 'light', undefined, undefined, '[&_tspan]:fill-[rgb(200,0,0)]'], ['產品用 class 只給 x 軸色', 'light', undefined, undefined, '[&_.recharts-xAxis-tick-labels_.recharts-cartesian-axis-tick-value>tspan]:fill-[rgb(200,0,0)]']].map(([cell, theme, tick, stroke, className]: any) => <div key={cell} data-cell={cell} data-theme={theme}><span data-want className="text-fg-secondary">字</span><ChartContainer className={className} config={{ amount: { label: '金額' } }}><BarChart data={SALES}><XAxis dataKey="month" tick={tick} stroke={stroke} /><Bar dataKey="amount" isAnimationActive={false} /></BarChart></ChartContainer></div>)}<div data-cell="半徑刻度"><span data-want className="text-fg-secondary">字</span><ChartContainer config={{ amount: { label: '金額' } }}><RadarChart data={SALES}><PolarRadiusAxis /><Radar dataKey="amount" isAnimationActive={false} /></RadarChart></ChartContainer></div><div data-cell="產品用 style 給半徑刻度色"><ChartContainer config={{ amount: { label: '金額' } }}><RadarChart data={SALES}><PolarRadiusAxis tick={{ style: { fill: 'rgb(200, 0, 0)' } }} /><Radar dataKey="amount" isAnimationActive={false} /></RadarChart></ChartContainer></div></div>,
  'chart-label-text': () => <div style={{ width: 400 }}>{[['淺色', 'light'], ['深色', 'dark'], ['產品自己給色', 'light', 'rgb(200, 0, 0)']].map(([cell, theme, fill]: any) => <div key={cell} data-cell={cell} data-theme={theme}><span data-want className="text-fg-secondary">字</span><span data-title className="text-foreground">字</span><ChartContainer config={{ amount: { label: '金額' } }}><BarChart data={SALES}><XAxis dataKey="month" label={{ value: '月份', position: 'insideBottom', ...(fill && { fill }) }} /><ReferenceLine y={1} label={{ value: '目標', ...(fill && { fill }) }} /><Bar dataKey="amount" isAnimationActive={false}><LabelList dataKey="amount" fill="rgb(1, 2, 3)" /></Bar></BarChart></ChartContainer><ChartContainer config={{ amount: { label: '金額' } }}><RadarChart data={SALES}><PolarAngleAxis dataKey="month" tick={fill && { fill }} /><Radar dataKey="amount" isAnimationActive={false} /></RadarChart></ChartContainer></div>)}</div>,
  'chart-axis-title': () => <div style={{ width: 400 }}><span data-want className="text-fg-secondary">字</span><span data-title className="text-foreground">字</span>{[['文字', '標題'], ['物件', { value: '標題' }], ['一個 <Label>', <Label value="標題" />], ['寫在軸裡面', undefined, <Label value="標題" />], ['產品給 fill', { value: '標題', fill: 'rgb(200, 0, 0)' }], ['產品用 style 給色', { value: '標題', style: { fill: 'rgb(200, 0, 0)' } }], ['產品給 fontWeight', { value: '標題', fontWeight: 700 }], ['產品用 class 給字重', { value: '標題', className: 'font-bold' }]].map(([cell, label, child]: any) => <div key={cell} data-cell={cell}><ChartContainer config={{ amount: { label: '金額' } }}><BarChart data={SALES}><XAxis dataKey="month" label={label}>{child}</XAxis><YAxis label={label}>{child}</YAxis><ReferenceLine y={1} label="目標" /><ReferenceLine y={2}><Label value="目標" /></ReferenceLine><Bar dataKey="amount" isAnimationActive={false} /></BarChart></ChartContainer></div>)}<div data-cell="圓環中央"><ChartContainer config={{ amount: { label: '金額' } }}><PieChart><Pie data={SALES} dataKey="amount" innerRadius={40} isAnimationActive={false}><Label value="目標" position="center" /></Pie></PieChart></ChartContainer></div></div>,
  'chart-data-label': () => {
    const five = [1, 2, 3, 4, 5].map((n) => ({ name: String(n), value: 40 + n * 8, fill: 'var(--chart-' + n + ')' }))
    const box = (cell: string, on: string, chart: any) => <div data-cell={cell} data-on={on}><span data-fg className="text-foreground">字</span><span data-light className="text-on-emphasis">字</span><span data-dark className="text-on-emphasis-dark">字</span><ChartContainer config={{ a: { color: 'var(--chart-1)' }, b: { color: 'var(--chart-4)' } }}>{chart}</ChartContainer></div>
    const bars = (label: any, more: any = {}) => <BarChart data={five} {...more}>{more.layout && <XAxis type="number" hide />}{more.layout && <YAxis type="category" dataKey="name" />}<Bar dataKey="value" isAnimationActive={false}>{five.map((d) => <Cell key={d.name} fill={d.fill} />)}{label}</Bar></BarChart>
    const pie = (label: any) => <PieChart><Pie data={five} dataKey="value" outerRadius={60} isAnimationActive={false}>{label}</Pie></PieChart>
    return <div style={{ width: 360 }}>{['light', 'dark'].map((theme) => <div key={theme} data-theme={theme}>
      {box('長條裡', 'shape', bars(<ChartLabelList />))}
      {box('長條上方', 'beside', bars(<ChartLabelList position="top" />))}
      {box('橫條裡', 'shape', bars(<ChartLabelList position="insideRight" />, { layout: 'vertical' }))}
      {box('堆疊,系列色', 'series', <BarChart data={five.map(({ name, value }) => ({ name, value }))}><Bar dataKey="value" stackId="s" fill="var(--color-a)" isAnimationActive={false}><ChartLabelList dataKey="name" /></Bar><Bar dataKey="value" stackId="s" fill="var(--color-b)" isAnimationActive={false}><ChartLabelList dataKey="name" /></Bar></BarChart>)}
      {box('資料列沒有 fill,用 Cell 換色', 'shape', <BarChart data={five.map(({ name, value }) => ({ name, value }))}><Bar dataKey="value" fill="var(--color-b)" isAnimationActive={false}>{five.map((d) => <Cell key={d.name} fill={d.fill} />)}<ChartLabelList dataKey="name" /></Bar></BarChart>)}
      {box('警示色', 'dark', <BarChart data={five.map(({ name, value }) => ({ name, value }))}><Bar dataKey="value" fill="var(--warning)" isAnimationActive={false}><ChartLabelList /></Bar></BarChart>)}
      {box('輻射長條', 'shape', <RadialBarChart data={five} innerRadius={20} outerRadius={90}><RadialBar dataKey="value" isAnimationActive={false}><ChartLabelList position="insideStart" /></RadialBar></RadialBarChart>)}
      {box('漏斗', 'shape', <FunnelChart><Funnel data={five} dataKey="value" isAnimationActive={false}><ChartLabelList /></Funnel></FunnelChart>)}
      {box('圓餅裡', 'shape', pie(<ChartLabelList />))}
      {box('圓餅外', 'beside', pie(<ChartLabelList position="outside" />))}
      {box('折線', 'beside', <LineChart data={five}><Line dataKey="value" stroke="var(--color-a)" isAnimationActive={false}><ChartLabelList /></Line></LineChart>)}
      {box('自己給 fill', 'own', bars(<ChartLabelList fill="rgb(200, 0, 0)" />))}
      {box('自己給 style', 'own', bars(<ChartLabelList style={{ fill: 'rgb(200, 0, 0)' }} />))}
    </div>)}</div>
  },
  'chart-tooltip-dot': () => {
    const still = { dataKey: 'v', isAnimationActive: false }, hues = [1, 2, 3].map((n) => 'rgb(' + n * 60 + ', 0, 0)')
    const rows = hues.map((_, x) => ({ x, n: 'n' + x, v: 10, w: 5 })), filled = rows.map((row, i) => ({ ...row, fill: hues[i] })), hollow = rows.map((row, i) => ({ ...row, fill: 'none', stroke: hues[i] }))
    const cells = hues.map((hue) => <Cell key={hue} fill={hue} />), rings = hues.map((hue) => <Cell key={hue} fill="none" stroke={hue} />)
    const tip = <Tooltip isAnimationActive={false} defaultIndex={1} content={<ChartTooltipContent />} />, own = 'var(--color-v)'
    const bar = (inside: any, more: any = {}, data = rows) => <BarChart data={data}>{tip}<Bar {...still} fill={own} {...more}>{inside}</Bar></BarChart>
    const lying = (inside: any, data = rows) => <BarChart data={data} layout="vertical">{tip}<XAxis type="number" hide /><YAxis type="category" dataKey="n" hide /><Bar {...still} fill={own}>{inside}</Bar></BarChart>
    const dots = (inside: any, data = rows) => <ScatterChart>{tip}<XAxis dataKey="x" type="number" hide /><YAxis dataKey="v" type="number" hide /><Scatter data={data} isAnimationActive={false} fill={own}>{inside}</Scatter></ScatterChart>
    const all: any = {
      '長條 + Cell': bar(cells), '長條沒給 fill + Cell': bar(cells, { fill: undefined }), '長條自己有 id + Cell': bar(cells, { id: 'mine' }), 'Fragment 裡的 Cell': bar(<>{cells}</>), '長條 + 資料列 fill': bar(null, {}, filled),
      '橫條 + Cell': lying(cells), '橫條 + 資料列 fill': lying(null, filled),
      '堆疊,只換第一段': <BarChart data={rows}>{tip}<Bar {...still} stackId="s" fill={own}>{cells}</Bar><Bar dataKey="w" isAnimationActive={false} stackId="s" fill="rgb(0, 0, 200)" /></BarChart>,
      '縮放列只看後兩筆': <BarChart data={rows}>{tip}<Bar {...still} fill={own}>{cells}</Bar><Brush dataKey="n" startIndex={1} endIndex={2} height={20} /></BarChart>,
      '空心長條': bar(rings), '空心長條,資料列': bar(null, {}, hollow), '空心長條,只換框線': bar(hues.map((hue) => <Cell key={hue} stroke={hue} />), { fill: 'none', stroke: own }),
      '散佈 + Cell': dots(cells), '散佈 + 資料列 fill': dots(null, filled), '空心散佈': dots(rings),
      '環形長條 + Cell': <RadialBarChart data={rows} innerRadius={20} outerRadius={90}>{tip}<RadialBar {...still} fill={own}>{cells}</RadialBar></RadialBarChart>,
      '漏斗 + Cell': <FunnelChart>{tip}<Funnel data={rows} {...still} nameKey="n">{cells}</Funnel></FunnelChart>,
      '圓餅 + Cell': <PieChart>{tip}<Pie data={rows} {...still} nameKey="n">{cells}</Pie></PieChart>,
      '長條旁邊有折線': <ComposedChart data={rows}>{tip}<Bar {...still} fill={own}>{cells}</Bar><Line dataKey="w" isAnimationActive={false} stroke="rgb(0, 0, 200)" /></ComposedChart>,
      '系列色:類別重複,只留一個': <BarChart data={[rows[0], { ...rows[2], n: 'n0' }, rows[1]]}>{tip}<XAxis dataKey="n" allowDuplicatedCategory={false} hide /><Bar {...still} fill={own}>{[hues[0], 'rgb(200, 0, 200)', hues[1]].map((hue) => <Cell key={hue} fill={hue} />)}</Bar></BarChart>,
      '系列色:類別重複、只留一個,又有縮放列': <BarChart data={[rows[0], rows[1], rows[1], rows[2]]}>{tip}<XAxis dataKey="n" allowDuplicatedCategory={false} hide /><Bar {...still} fill={own}>{cells}</Bar><Brush dataKey="n" startIndex={1} endIndex={3} height={20} /></BarChart>,
      '系列色:花紋的 Cell': bar(hues.map((hue) => <Cell key={hue} fill="url(#none)" />)), '系列色:沒有換色': bar(null),
    }
    return <div style={{ width: 300 }}>{Object.entries(all).map(([cell, chart]: any) => <div key={cell} data-cell={cell}><ChartContainer config={{ v: { label: '營收', color: 'rgb(0, 200, 0)' } }}>{chart}</ChartContainer></div>)}</div>
  },
  'chart-cursor': () => {
    const still = { dataKey: 'amount', isAnimationActive: false }
    const box = (cell: string, on: string, chart: any) => <div data-cell={cell} data-on={on}><ChartContainer config={{ amount: { label: '金額' } }}>{chart}</ChartContainer></div>
    const bars = (cursor?: any, more: any = {}) => <BarChart data={SALES} {...more}><XAxis {...(more.layout ? { type: 'number' } : { dataKey: 'month' })} /><YAxis {...(more.layout && { type: 'category', dataKey: 'month' })} /><Tooltip defaultIndex={1} cursor={cursor} /><Bar {...still} stackId="s" /><Bar {...still} stackId="s" /></BarChart>
    return <div style={{ width: 400 }}>{['light', 'dark'].map((theme) => <div key={theme} data-theme={theme}><span data-band className="bg-neutral-hover">帶</span><span data-line className="border border-border">線</span>
      {box('長條', 'band', bars())}
      {box('橫條', 'band', bars(undefined, { layout: 'vertical' }))}
      {box('產品給填色', 'own-fill', bars({ fill: 'rgb(200, 0, 0)' }))}
      {box('產品給描邊', 'own-stroke', bars({ stroke: 'rgb(200, 0, 0)' }))}
      {box('長條加線', 'line', <ComposedChart data={SALES}><XAxis dataKey="month" /><Tooltip defaultIndex={1} /><Bar {...still} /><Line {...still} /></ComposedChart>)}
      {box('折線', 'line', <LineChart data={SALES}><XAxis dataKey="month" /><Tooltip defaultIndex={1} /><Line {...still} /></LineChart>)}
      {box('面積', 'line', <AreaChart data={SALES}><XAxis dataKey="month" /><Tooltip defaultIndex={1} /><Area {...still} /></AreaChart>)}
      {box('雷達', 'line', <RadarChart data={SALES}><PolarAngleAxis dataKey="month" /><Tooltip defaultIndex={1} /><Radar {...still} /></RadarChart>)}
      {box('散佈', 'line', <ScatterChart><XAxis type="number" dataKey="amount" /><YAxis type="number" dataKey="amount" /><Tooltip defaultIndex={1} /><Scatter data={SALES} isAnimationActive={false} /></ScatterChart>)}
    </div>)}</div>
  },
  'chart-data-swap': () => <SwapData />,
  'chart-keys': () => <KeysCharts />,
  'chart-store': () => { w.__in = {}; return <div style={{ width: 400 }}>{['折線', '圓餅', '只指單根', '散佈'].map((cell) => <StoreChart key={cell} cell={cell} />)}</div> },
  // 提示的標題:[格, 橫軸的值, 軸];每一格兩張圖,一張不寫 labelFormatter、一張把收到的值照型別寫出來。提示一直開著(defaultIndex)
  'chart-titles': () => <div style={{ width: 400 }}>{TITLES.flatMap(([cell, at, axis]: any) => [undefined, (value: any) => Object.prototype.toString.call(value).slice(8, -1) + ' ' + String(value)].map((labelFormatter: any, i) => {
    const tip = <Tooltip defaultIndex={0} isAnimationActive={false} content={<ChartTooltipContent labelFormatter={labelFormatter} />} />, data = [{ at, amount: 3 }, { at: '後一筆', amount: 5 }]
    return <div key={cell + i} data-cell={cell} data-formatted={i}><ChartContainer config={{ ...CHART_CONFIG, q1: { label: '第一季' } }}>{typeof axis === 'function' ? axis(data, tip) : axis
      ? <LineChart data={axis.type === 'number' ? [data[0], { at: at + 10, amount: 5 }] : data}><XAxis dataKey="at" {...axis} />{tip}<Line {...STILL} /></LineChart>
      : <PieChart>{tip}<Pie data={data} {...STILL} nameKey="at" /></PieChart>}</ChartContainer></div>
  }))}</div>,
  'chart-flow': () => <FlowChart />,
  'chart-data-heard': () => { w.__heard = {}; w.__left = {}; w.__add = {}; w.__redraw = {}; w.__heardCells = Object.keys(HEARD); return <div style={{ width: 400 }}>{Object.keys(HEARD).map((cell) => <HeardChart key={cell} cell={cell} />)}</div> },
  'chart-alone': () => <div style={{ width: 400 }}><div data-cell="單獨放">{chart()}</div><AspectRatio ratio={1}><div data-cell="隔一層">{chart()}</div></AspectRatio></div>,
  // 裡面那張只放空的 svg:recharts 的圖表放在另一張裡面時一律用外層的寬高(ResponsiveContainer 的設計),放真的圖表量不到自己的比例
  'chart-nested': () => <div style={{ width: 400 }}><AspectRatio ratio={1}><ChartContainer config={{ amount: { label: '金額' } }}><BarChart data={SALES}><Bar dataKey="amount" isAnimationActive={false} /><Tooltip active defaultIndex={0} content={() => <div data-cell="提示裡的圖表" style={{ width: 160 }}><ChartContainer config={{ amount: { label: '金額' } }}><svg width="10" height="10" /></ChartContainer></div>} /></BarChart></ChartContainer></AspectRatio></div>,
  // 載入失敗 → 看得到 → 兩個同一種不支援的檔案(說明同一句)
  'viewer-notices': () => <FileViewer defaultOpen files={[image('a', '廠區平面圖.svg', 'missing'), image('b', '設備立面圖.svg', '1000x1600'), ...['驗收報告.pdf', '驗收附件.pdf'].map((name) => ({ id: name, name, url: 'https://media.example.com/file', mimeType: 'application/pdf' }))]} aria-label="附件" />,
  'viewer-broken': () => <FileViewer defaultOpen files={[image('a', '廠區平面圖.svg', 'missing'), image('b', '設備立面圖.svg', '1000x1600'), { id: 'c', name: '驗收報告.pdf', url: 'https://media.example.com/report', mimeType: 'application/pdf' }]} showFilmstrip aria-label="附件" />,
  'viewer-kinds': () => <FileViewer defaultOpen files={KINDS.map((name) => ({ id: name, name, url: 'https://media.example.com/missing/' + encodeURIComponent(name), mimeType: 'application/octet-stream' }))} showFilmstrip aria-label="附件" />,
  'file-rows': () => <div style={{ width: 400 }}>{KINDS.map((name) => <FileItem key={name} mode="rich" name={name} />)}<FileItem mode="rich" name="廠區平面圖.svg" thumbnailSrc="https://media.example.com/missing/plan.svg" /><FileItem mode="rich" name="設備立面圖.svg" thumbnailSrc="https://media.example.com/96x96/unit.svg" /></div>,
  'viewer-steps': () => <FileViewer defaultOpen files={['一', '二', '三', '四'].map((n) => image(n, '直式照片' + n + '.svg', '1000x1600'))} aria-label="附件" />,
  'viewer-steps-wide': () => <FileViewer defaultOpen files={['一', '二', '三'].map((n) => image(n, '橫式照片' + n + '.svg', '1600x500'))} aria-label="附件" />,
  'upload-disabled': () => <div style={{ width: 400 }}>{(['field', 'own'] as const).map((who) => <div key={who} data-who={who}><Field disabled={who === 'field'}><FieldLabel>合約附件</FieldLabel><FileUpload disabled={who === 'own' || undefined} files={[{ id: 'a', name: '合約.pdf', size: 1000 }]} onRemove={log('remove ' + who)} fileActions={() => <Button iconOnly variant="text" size="xs" startIcon={ChevronLeft} aria-label="下載 合約.pdf" />} /></Field></div>)}</div>,
  'upload-held': () => <UploadHeld />,
  'upload-gone': () => <UploadGone />,
  'upload-gone-readonly': () => <UploadGone mode="readonly" />,
  'file-retry': () => <FileRetry />,
  'viewer-loading': () => <FileViewer defaultOpen files={[image('a', '廠區平面圖.svg', 'pending')]} aria-label="附件" />,
  'viewer-strip': () => <FileViewer defaultOpen showFilmstrip files={[image('a', '廠區平面圖.svg', '1600x900'), image('b', '設備立面圖.svg', '1000x1600')]} aria-label="附件" />,
  'viewer-list': () => <ViewerList />, 'viewer-list-held': () => <ViewerList held />,
  'viewer-loading-two': () => <FileViewer defaultOpen showFilmstrip files={[image('a', '廠區平面圖.svg', 'pending'), image('b', '設備立面圖.svg', 'pending')]} aria-label="附件" />,
  'viewer-unsupported': () => <FileViewer defaultOpen files={[{ id: 'c', name: '驗收報告.zip', url: 'https://media.example.com/report', mimeType: 'application/zip' }]} aria-label="附件" />,
  'viewer-thumb-source': () => <FileViewer defaultOpen files={[
    { id: 'a', name: '驗收報告.pdf', url: 'https://media.example.com/report', mimeType: 'application/pdf', thumbnailSrc: 'https://media.example.com/96x128/report.svg' },
    { id: 'b', name: '施工規範.pdf', url: 'https://media.example.com/spec', mimeType: 'application/pdf', thumbnailSrc: 'https://media.example.com/missing/spec.svg' },
    { id: 'c', name: '設備清單.pdf', url: 'https://media.example.com/list', mimeType: 'application/pdf' },
    { ...image('d', '廠區空拍.svg', '1600x900'), thumbnailSrc: 'https://media.example.com/96x54/aerial.svg' },
    { ...image('e', '屋頂空拍.svg', '1600x900'), thumbnailSrc: 'https://media.example.com/missing/roof.svg' },
  ]} showFilmstrip aria-label="附件" />,
  'viewer-thumb-once': () => <FileViewer defaultOpen files={[image('a', '廠區平面圖.svg', '1600x900'), image('b', '設備立面圖.svg', 'once-' + Date.now())]} showFilmstrip aria-label="附件" />,
  'viewer-reshown': () => <Reshown />,
  'viewer-broken-locked': () => <FileViewer defaultOpen allowDownload={false} files={[image('a', '廠區平面圖.svg', 'missing')]} aria-label="附件" />,
}
const root = createRoot(document.getElementById('root')!)
w.__show = (id: string) => { w.__n = (w.__n ?? 0) + 1; w.__log = []; root.render(<TooltipProvider key={w.__n}><div data-case={id}>{CASES[id]()}</div></TooltipProvider>) }
root.render(<p data-harness-ready="">ready</p>)
`

const askedOnce = new Set()
/** 圖檔由網址裡的寬高現畫;每次 __show 換新網址 = 一定沒快取(#12 只在沒快取時發生) */
const mediaPage = async (page) => { page.on('filechooser', () => {})
  // React 每更新一次畫面就叫 window.__onCommit。發行版的 React 只通知開發者工具的掛鉤,所以在它載入前先放一個
  await page.addInitScript(() => { window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, inject: () => 1, onCommitFiberRoot: () => window.__onCommit?.(), onCommitFiberUnmount() {}, onPostCommitFiberRoot() {} } })
  await page.route('https://media.example.com/**', (route) => {
  const size = new URL(route.request().url()).pathname.split('/')[1]
  if (size === 'pending') return // 一直載入中
  if (size === 'missing') return route.fulfill({ status: 404, body: '' })
  if (size.startsWith('once-')) { // 第一次抓不到,之後都抓得到
    const url = route.request().url(), again = askedOnce.has(url); askedOnce.add(url)
    return again ? route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="100%" height="100%" fill="#888"/></svg>' }) : route.fulfill({ status: 404, body: '' })
  }
  const [w, h] = size.split('x')
  return route.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#888"/></svg>` })
}) }

const viewerState = (page) => page.evaluate(() => {
  const dialog = document.querySelector('[role="dialog"]')
  const img = [...dialog.querySelectorAll('img')].sort((a, b) => b.naturalWidth - a.naturalWidth)[0]
  const r = img.getBoundingClientRect()
  const pane = img.closest('.react-transform-wrapper').getBoundingClientRect()
  return {
    title: img.alt,
    zoom: parseInt(dialog.querySelector('input').value, 10),
    scale: Math.round(r.width / img.naturalWidth * 100), // 真的畫多大,要跟工具列的數字一樣
    info: !!dialog.querySelector('textarea'),
    fits: r.left >= pane.left - 1 && r.right <= pane.right + 1 && r.top >= pane.top - 1 && r.bottom <= pane.bottom + 1,
    offX: Math.round((r.left + r.right) / 2 - (pane.left + pane.right) / 2),
  }
})
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
/** 等檢視器把圖載好、置中動畫(200ms)走完、連續兩次讀到同一個狀態 */
async function viewerReady(page) {
  await page.waitForFunction(() => [...document.querySelectorAll('.react-transform-wrapper img')].some((i) => i.complete && i.naturalWidth > 0), null, { timeout: 10_000 })
    .catch(() => { throw new InstrumentError('檢視器的圖沒有載入') })
  let last = null
  for (let i = 0; i < 30; i++) {
    await untilSettled(page)
    const now = await viewerState(page)
    if (last && same(now, last)) return now
    last = now
  }
  throw new InstrumentError('檢視器的縮放一直沒有停')
}
const viewerPress = async (page, ...keys) => { for (const k of keys) { await page.keyboard.press(k); await viewerReady(page) } return viewerReady(page) }
/** 把頁面的時鐘放慢 10 倍(計時器與動畫讀的時間一起),`__realClock()` 還原:要落在 200 毫秒動畫半路的事,不靠機器夠快 */
const SLOW_CLOCK = () => {
  const { getTime } = Date.prototype, { setTimeout: later } = window, t0 = Date.now()
  Date.prototype.getTime = function () { return t0 + (getTime.call(this) - t0) / 10 }
  window.setTimeout = (fn, ms = 0, ...args) => later(fn, ms * 10, ...args)
  window.__realClock = () => { Date.prototype.getTime = getTime; window.setTimeout = later; delete window.__realClock }
}
/**
 * 指標移到圖中央,回傳「送帶 ctrlKey 的捲動、但鍵盤沒按 Ctrl」:瀏覽器把觸控板捏合送成這樣(真的觸控板量不到)。
 * 每送一下等畫面停:不等的話,機器慢時下一下會追上還沒畫完的上一下,變成「頁面忙」那一種(由 viewer-pinch-busy 自己排死先後去量),對照組會多紅。
 */
const ctrlWheel = async (page) => {
  const pane = await page.locator('.react-transform-wrapper').first().boundingBox()
  const at = { x: pane.x + pane.width / 2, y: pane.y + pane.height / 2 }
  await page.mouse.move(at.x, at.y)
  const cdp = await page.context().newCDPSession(page)
  return async (deltaY, times) => { for (let i = 0; i < times; i++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...at, deltaX: 0, deltaY, modifiers: 2 }); await untilSettled(page) } }
}
/**
 * 在頁面裡連捏(合成事件,游標在檢視區由左算起 at 的位置;跟畫面更新的先後要排死,從外面送、或放慢 CPU 去撞都不一定撞得到)。
 * afterPaint:下一下落在「這次畫好了、React 的 effect 還沒跑」中間 = 頁面忙時的捏合;不給就全部擠在同一格。
 *   先後由這裡排死:檔名每讀一次空轉 3 毫秒,每次畫都超過 React 排程器一輪的 5 毫秒,effect 一定留到下一則訊息才跑;捏合一則訊息一下,就排在兩者中間。
 *   不能等工具列的數字變才捏:從外面看到它變,這一次的 effect 多半已經跑完了。
 * thenKey:捏完同一刻按這個鍵,並把頁面的時鐘放慢 10 倍到套件「滾輪停下 100 毫秒後的對齊」響過為止:機器再忙,它也一定落在 200 毫秒的置中動畫半路
 *   (不放慢時,慢機器還沒開始置中它就響了,弄壞也不紅)。
 * 回傳捏完的狀態;left = 工具列不再更新、沒捏完的下數。
 */
async function pinchInPage(page, deltas, { afterPaint = false, at = 0.5, thenKey } = {}) {
  if (thenKey) await page.evaluate(SLOW_CLOCK)
  const left = await page.evaluate(async ({ deltas, afterPaint, at, thenKey }) => {
    const pane = document.querySelector('.react-transform-wrapper'), r = pane.getBoundingClientRect()
    const point = { clientX: r.left + r.width * at, clientY: r.top + r.height / 2 }
    const pinch = () => pane.querySelector('img').dispatchEvent(new WheelEvent('wheel', { ...point, deltaY: deltas.shift(), ctrlKey: true, bubbles: true, cancelable: true }))
    const rest = () => { while (deltas.length) pinch() }
    if (!afterPaint) rest()
    else await new Promise((done) => {
      window.__slowRead = 3
      const turn = new MessageChannel()
      turn.port1.onmessage = () => { if (deltas.length) { pinch(); turn.port2.postMessage(0) } else { window.__slowRead = 0; done() } }
      turn.port2.postMessage(0)
    })
    if (thenKey) {
      (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: thenKey, bubbles: true, cancelable: true }))
      await new Promise((done) => window.setTimeout(done, 120)) // 固定等待:等套件 100 毫秒的那一下響過(兩者走同一個放慢的時鐘)
    }
    window.__realClock?.()
    return deltas.length
  }, { deltas, afterPaint, at, thenKey })
  return { ...await viewerReady(page), left }
}
/**
 * 按一個鍵,等圖動了一段就回來(置中動畫還在走)。頁面的時鐘一直放慢著,下一個動作不管機器多忙都落在動畫半路;
 * 那個動作做完要叫 `__realClock()` 還原。
 */
const pressUntilMoving = async (page, key) => {
  await page.evaluate(SLOW_CLOCK)
  const moved = await page.evaluate(async (key) => {
    const img = document.querySelector('.react-transform-wrapper img'), width = () => img.getBoundingClientRect().width, start = width()
    ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    const far = () => Math.abs(width() / start - 1) > 0.04
    for (let i = 0; i < 300 && !far(); i++) await new Promise(requestAnimationFrame)
    return far()
  }, key)
  if (!moved) throw new InstrumentError(`按 ${key} 之後置中動畫沒有開始`)
}
/** 按 + 之後置中動畫走到一半,做 act(指標在圖中央),再還原時鐘等畫面停;回傳前後的狀態。stays = 圖要留在半路的倍率(這張圖 + 的目標是 100%),不准自己走完 */
const whileCentering = async (page, act, { stays = false } = {}) => {
  const a = await viewerReady(page)
  const pane = await page.locator('.react-transform-wrapper').first().boundingBox()
  await pressUntilMoving(page, '+')
  const held = await act({ x: pane.x + pane.width / 2, y: pane.y + pane.height / 2 })
  await page.evaluate(() => window.__realClock())
  const after = await viewerReady(page)
  return [held !== false && after.zoom >= a.zoom && after.scale === after.zoom && !(stays && after.zoom >= 100), `${a.zoom}% → ${after.zoom}%(實際 ${after.scale}%)${held === false ? ';按著的時候數字跟圖不同' : ''}`]
}
/** 手指(合成的觸控事件):每一筆是「這一刻按著的手指」,空的 = 全部放開。兩指同時落下由這裡排死,真的觸控螢幕兩種都會發生 */
const touches = (page, ...frames) => page.evaluate(async (frames) => {
  const target = document.querySelector('.react-transform-wrapper img')
  for (const [i, points] of frames.entries()) {
    const list = points.map(([clientX, clientY], identifier) => new Touch({ identifier, target, clientX, clientY, pageX: clientX, pageY: clientY }))
    target.dispatchEvent(new TouchEvent(!points.length ? 'touchend' : i ? 'touchmove' : 'touchstart', { touches: list, targetTouches: list, changedTouches: list, bubbles: true, cancelable: true }))
    await new Promise(requestAnimationFrame)
  }
}, frames)
/** 工具列的數字等於圖的倍率;最多等 2 秒 */
const agrees = (page) => page.waitForFunction(() => {
  const img = document.querySelector('.react-transform-wrapper img')
  return parseInt(document.querySelector('[role="dialog"] input').value, 10) === Math.round(img.getBoundingClientRect().width / img.naturalWidth * 100)
}, null, { timeout: 2000 }).then(() => true, () => false)
/** 送一個合成按鍵到目前焦點,回傳有沒有被接手(真的 Ctrl+F / Alt+← 會動到瀏覽器本身,不能真按) */
const swallowed = (page, init) => page.evaluate((i) => {
  const e = new KeyboardEvent('keydown', { ...i, bubbles: true, cancelable: true })
  ;(document.activeElement ?? document.body).dispatchEvent(e)
  return e.defaultPrevented
}, init)
const COMBOS = [
  { key: 'f', ctrlKey: true }, { key: 'f', metaKey: true }, { key: '+', ctrlKey: true }, { key: '-', ctrlKey: true },
  { key: '0', ctrlKey: true }, { key: 'i', metaKey: true }, { key: 'ArrowRight', altKey: true },
]
const slideIndex = (page) => page.evaluate(() => window.__api.selectedScrollSnap())
const dropzone = '[data-file-upload-owner]'
const drag = (page, type) => page.evaluate(([sel, t]) => {
  const e = new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() })
  document.querySelector(sel).dispatchEvent(e)
  return e.defaultPrevented
}, [dropzone, type])
const opensPicker = async (page) => {
  await page.focus(dropzone)
  // 攔截在 mediaPage 就先開好:現開的話 Playwright 的攔截指令會跟這次按鍵賽跑
  const chooser = page.waitForEvent('filechooser', { timeout: 3000 }).then(() => true, () => false)
  await page.keyboard.press('Enter')
  return chooser
}

/** 檢視器舞台上的說明版面:檔名、說明、還有沒有破圖、工具列還有沒有縮放 */
const failedNotice = async (page) => {
  await page.waitForFunction(() => document.querySelector('[role="dialog"]'), null, { timeout: 10_000 }).catch(() => { throw new InstrumentError('檢視器沒有打開') })
  await page.waitForFunction(() => document.querySelector('[role="dialog"] [data-empty]') || [...document.querySelectorAll('.react-transform-wrapper img')].some((i) => i.complete), null, { timeout: 10_000 })
    .catch(() => { throw new InstrumentError('圖片一直沒有載完或失敗') })
  await untilSettled(page)
  return page.evaluate((iconOf) => {
    const dialog = document.querySelector('[role="dialog"]'), icon = eval(iconOf)
    const thumb = (i) => dialog.querySelector(`[data-thumb-index="${i}"]`)
    // 圖示與副檔名的大小、相距多少、離縮圖正中間多少、顏色、底色:載入失敗的與本來就沒有預覽圖的要一樣(字寬跟著字走,不比)
    const look = (i) => {
      const g = thumb(i)?.querySelector('svg'), t = g?.nextElementSibling
      if (!g) return null
      const o = thumb(i).getBoundingClientRect(), a = g.getBoundingClientRect(), b = (t ?? g).getBoundingClientRect(), k = getComputedStyle(t ?? g)
      const off = (from, to, start, end) => Math.round(((from + to) / 2 - (start + end) / 2) * 2) / 2
      return JSON.stringify({ icon: [a.width, a.height], gap: b.top - a.bottom, center: [off(a.left, a.right, o.left, o.right), off(b.left, b.right, o.left, o.right), off(a.top, b.bottom, o.top, o.bottom)], text: [k.fontSize, k.fontWeight], sameColor: k.color === getComputedStyle(g).color, color: k.color, on: getComputedStyle(g.parentElement).backgroundColor })
    }
    return {
      text: dialog.querySelector('[data-empty]')?.textContent ?? '(沒有說明)', broken: dialog.querySelectorAll('.react-transform-wrapper img').length, zoom: !!dialog.querySelector('input'),
      thumbs: [...dialog.querySelectorAll('[data-thumb-index]')].map((b) => b.querySelector('img') ? '圖' : icon(b)).join('/'), look: look(0), sameThumb: !!look(0) && look(0) === look(2),
      thumbName: thumb(0)?.getAttribute('aria-label') ?? '',
    }
  }, ICON_OF)
}
/** 縮圖列每一格:放的是哪一張圖(網址路徑),沒有圖的是哪一顆圖示 + 字;後面接讀屏名稱。等每張圖都載好、壞掉的都換掉才讀 */
const strip = async (page) => {
  await page.waitForFunction(() => { const imgs = [...document.querySelectorAll('[data-thumb-index] img')]; return document.querySelector('[data-thumb-index]') && imgs.every((i) => i.complete && i.naturalWidth > 0) }, null, { timeout: 5_000 }).catch(() => {}) // 留著破圖 = 下面照樣讀得到、判紅
  return page.evaluate((iconOf) => { const icon = eval(iconOf); return [...document.querySelectorAll('[data-thumb-index]')].map((b) => { const img = b.querySelector('img'); return `${img ? (img.naturalWidth ? '' : '破圖 ') + new URL(img.src).pathname : icon(b)}|${b.getAttribute('aria-label')}` }) }, ICON_OF)
}
const bigImage = (page) => page.evaluate(() => { const img = document.querySelector('.react-transform-wrapper img'); return img ? new URL(img.src).pathname : '沒有大圖' })
const failedRow = (id, show, want) => ({ id, group: 'viewer-failed', show, what: `圖片載入失敗 → 「${want}」、沒有破圖、沒有縮放`, run: async ({ page }) => {
  const s = await failedNotice(page)
  return [s.text === `廠區平面圖.svg${want}` && !s.broken && !s.zoom, JSON.stringify(s)]
} })
/** 點檢視區左緣(離圖片與箭頭都遠),回檢視器還在不在 */
const pressBeside = async (page) => {
  const box = await page.evaluate(() => { const r = document.querySelector('[role="dialog"]').getBoundingClientRect(); return { x: r.left + 8, y: r.top + 160 } })
  await page.mouse.click(box.x, box.y)
  await page.waitForTimeout(400) // 固定等待:要證明檢視器「沒有」關掉,只能等過關閉動畫
  return await page.locator('[role="dialog"]').count() > 0
}
/** 指標停在「下一個檔案」上按 n 下(每一下都等換檔),回那一點的座標 */
const pressNext = async (page, n) => {
  await page.mouse.move(400, 200); await page.mouse.move(420, 210)
  const box = await page.getByRole('button', { name: '下一個檔案', includeHidden: true }).boundingBox()
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  await page.mouse.move(x, y)
  for (let i = 0; i < n; i++) { await page.mouse.down(); await page.mouse.up(); await viewerReady(page) }
}
const nextArrow = (page) => page.evaluate(() => { const c = getComputedStyle(document.querySelector('[aria-label="下一個檔案"]').parentElement); return { opacity: c.opacity, pointer: c.pointerEvents } })
const arrowFaded = (page) => page.waitForFunction(() => getComputedStyle(document.querySelector('[aria-label="下一個檔案"]').parentElement).opacity === '0', null, { timeout: 5000 }).catch(() => { throw new InstrumentError('箭頭一直沒有淡出') })
const pressAfterFade = (id, show, what) => ({ id, group: 'viewer-arrow', show, what, run: async ({ page }) => {
  await viewerReady(page); await pressNext(page, 1)
  const first = (await viewerState(page)).title
  await arrowFaded(page)
  await page.mouse.down(); await page.mouse.up()
  await page.waitForTimeout(400) // 固定等待:要證明檢視器「沒有」關掉,只能等過關閉動畫
  const after = await page.locator('[role="dialog"]').count() ? (await viewerState(page)).title : '檢視器關了'
  return [/二/.test(first) && /三/.test(after), `${first} → 淡出後沒動就按 → ${after}`]
} })
/** 背後頁面整片換顏色,檢視器的截圖逐位元組相同 = 沒有一個像素透出背後頁面 */
const opaque = async (page) => {
  const shots = []
  try {
    for (const color of ['rgb(255, 0, 0)', 'rgb(0, 255, 0)']) {
      await page.evaluate((c) => { document.documentElement.style.background = c; document.body.style.background = c }, color)
      await page.waitForTimeout(200) // 固定等待:要證明畫面「沒有」跟著背後頁面變,沒有可等的變化
      shots.push(await page.screenshot({ animations: 'disabled', caret: 'hide' }))
    }
  } finally {
    await page.evaluate(() => { document.documentElement.style.background = ''; document.body.style.background = '' })
  }
  return shots[0].equals(shots[1])
}
/** 大圖與第一張縮圖後面的底色(畫進 canvas 讀 rgba,不比顏色字串的寫法) */
const imageGrounds = (page) => page.evaluate(() => {
  const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  const rgba = (el) => {
    if (!el) return '沒有圖'
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = getComputedStyle(el).backgroundColor
    ctx.fillRect(0, 0, 1, 1)
    return [...ctx.getImageData(0, 0, 1, 1).data].join(',')
  }
  const dialog = document.querySelector('[role="dialog"]')
  return { main: rgba(dialog.querySelector('.react-transform-wrapper img')), thumb: rgba(dialog.querySelector('[data-thumb-index] img')) }
})

/** 每一種 variant:照片上兩顆箭頭、與頁面上同一種按鈕的底 / 圖示色 / 框 */
const arrowLooks = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-variant-row]')].map((row) => {
  const look = (el) => { const s = getComputedStyle(el); return `底 ${s.backgroundColor} 圖示 ${getComputedStyle(el.querySelector('svg')).color} 框 ${s.borderTopWidth}` }
  return [row.dataset.variantRow, { arrows: [...row.querySelectorAll('[aria-roledescription="carousel"] button')].map(look), plain: look(row.querySelector('[data-t="plain"]')) }]
})))
/** 箭頭放外側:根容器兩側讓出多少、兩顆箭頭看不看得到 */
const outsideBox = async (page) => {
  await page.waitForFunction(() => window.__api, null, { timeout: 5000 }).catch(() => { throw new InstrumentError('輪播沒有就緒') })
  await untilSettled(page)
  return page.evaluate(() => {
    const root = document.querySelector('[data-t="outside"]'), cs = getComputedStyle(root)
    return { pad: ['Top', 'Right', 'Bottom', 'Left'].reduce((sum, side) => sum + parseFloat(cs[`padding${side}`]), 0), arrows: [...root.querySelectorAll('button')].map((b) => getComputedStyle(b.parentElement).opacity).join('/') }
  })
}
const outsideRow = (id, what, judge, control = false) => ({ id, group: 'carousel-outside', show: id, what, control, run: async ({ page }) => {
  const s = await outsideBox(page); return [judge(s), `讓出 ${s.pad}px、箭頭不透明度 ${s.arrows}`]
} })

/** 檢視器的播報區(file-viewer.spec.md「A11y 預設」) */
const announcer = '[data-file-announcer]'
/** 每一格圖表的寬高與比例框的寬高(整數) */
const chartCells = (page) => page.evaluate(() => [...document.querySelectorAll('[data-cell]')].map((cell) => {
  const size = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] }
  return { cell: cell.dataset.cell, chart: size(cell.querySelector('[data-chart]')), box: size(cell.querySelector('[data-radix-aspect-ratio-wrapper]') ?? cell) }
}))
const chartTip = (page, cell) => page.evaluate((c) => { const box = document.querySelector(`[data-cell="${c}"] .recharts-tooltip-wrapper`); return !box || getComputedStyle(box).visibility === 'hidden' ? '' : box.innerText.replace(/\s+/g, ' ').trim() }, cell)
/** 圖表裡離左邊七成、離上面四成五的那一點 */
/** 讀屏念的那一格,與滑過指示的中線最近的是哪一格;兩個一樣就只回那一格 */
const keyTip = (page, at) => page.evaluate((at) => {
  const box = document.querySelector(at), wrap = box.querySelector('.recharts-tooltip-wrapper'), mark = box.querySelector('.recharts-tooltip-cursor')?.getBoundingClientRect(), mid = (r) => r.left + r.width / 2
  if (!wrap || getComputedStyle(wrap).visibility === 'hidden') return '沒有提示'
  const says = wrap.textContent.match(/第\d+筆/)?.[0], near = mark && [...box.querySelectorAll('.recharts-cartesian-axis-tick-value')].map((t) => [t.textContent, Math.abs(mid(t.getBoundingClientRect()) - mid(mark))]).sort((a, b) => a[1] - b[1])[0][0]
  return !near || says === near ? says : `念「${says}」、標在「${near}」`
}, at)
const inChart = async (page, cell) => { const chart = page.locator(`[data-cell="${cell}"] .recharts-surface`); await chart.scrollIntoViewIfNeeded(); const box = await chart.boundingBox(); return [box.x + box.width * 0.7, box.y + box.height * 0.45] }
const chartRow = (id, what, ok, extra = {}) => ({ id, group: 'chart-ratio', show: id, what, ...extra, run: async ({ page }) => {
  const cells = await chartCells(page), bad = cells.filter((c) => !ok(c))
  return [cells.length > 0 && bad.length === 0, bad.length ? bad.map((c) => `「${c.cell}」圖 ${c.chart.join('×')} / 框 ${c.box.join('×')}`).join(';') : `${cells.length} 格`]
} })
const near = (a, b) => Math.abs(a - b) <= 1

const MEDIA_ROWS = [
  chartRow('chart-fills', '圖表直接放進比例框 → 剛好填滿,框上寫 block / flex / grid 都一樣', (c) => near(c.chart[0], c.box[0]) && near(c.chart[1], c.box[1])),
  chartRow('chart-own-ratio', '圖表自己寫了比例 → 照自己的 4:3', (c) => near(c.chart[0], 400) && near(c.chart[1], 300)),
  chartRow('chart-own-height', '圖表自己給高度 → 高照給的,寬不縮、也不超出框', (c) => near(c.chart[1], 200) && c.chart[0] >= 356 && c.chart[0] <= 400),
  chartRow('chart-alone', '對照:單獨放、或跟比例框隔一層 → 照舊 16:9', (c) => near(c.chart[0], 400) && near(c.chart[1], 225)),
  chartRow('chart-nested', '比例框裡的圖表,提示裡再放一張圖表 → 裡面那張照舊 16:9', (c) => near(c.chart[0], 160) && near(c.chart[1], 90)),
  { id: 'chart-axis-text', group: 'chart-axis', show: 'chart-axis-text', what: '座標軸與半徑刻度的字是次要文字色,深淺主題都是;產品自己給色就照產品的', run: async ({ page }) => {
    const cells = await page.evaluate(() => [...document.querySelectorAll('[data-cell]')].map((cell) => ({
      cell: cell.dataset.cell, want: cell.dataset.cell.startsWith('產品') ? 'rgb(200, 0, 0)' : getComputedStyle(cell.querySelector('[data-want]')).color,
      got: [...cell.querySelectorAll('[class*=axis-tick-value] tspan')].map((t) => getComputedStyle(t).fill) })))
    const bad = cells.filter((c) => c.got.length === 0 || c.got.some((v) => v !== c.want))
    return [cells.length === 9 && bad.length === 0, bad.length ? bad.map((c) => `「${c.cell}」${c.got.join('、') || '找不到座標軸的字'},應是 ${c.want}`).join(';') : `${cells.length} 格`]
  } },
  { id: 'chart-label-text', group: 'chart-axis', show: 'chart-label-text', what: '軸標題是主要文字色,參考線的字、雷達外圈的分類字是次要文字色,深淺主題都是;產品自己給色就照產品的', run: async ({ page }) => {
    const cells = await page.evaluate(() => [...document.querySelectorAll('[data-cell]')].map((cell) => {
      const fills = (selector) => [...cell.querySelectorAll(selector)].map((t) => getComputedStyle(t).fill)
      return { cell: cell.dataset.cell, want: cell.dataset.cell.startsWith('產品') ? 'rgb(200, 0, 0)' : getComputedStyle(cell.querySelector('[data-want]')).color,
        axis: cell.dataset.cell.startsWith('產品') ? 'rgb(200, 0, 0)' : getComputedStyle(cell.querySelector('[data-title]')).color,
        titles: fills(':not(.recharts-label-list) > .recharts-label tspan'), angles: fills('.recharts-polar-angle-axis-tick-value tspan') }
    }))
    const bad = cells.filter((c) => c.titles.length !== 2 || c.angles.length === 0 || c.titles[0] !== c.axis || [c.titles[1], ...c.angles].some((v) => v !== c.want))
    return [cells.length === 3 && bad.length === 0, bad.length ? bad.map((c) => `「${c.cell}」標題與參考線 ${c.titles.join('、') || '找不到'},外圈 ${c.angles.join('、') || '找不到'},標題應是 ${c.axis}、其餘 ${c.want}`).join(';') : `${cells.length} 格`]
  } },
  { id: 'chart-axis-title', group: 'chart-axis', show: 'chart-axis-title', what: '軸標題四種寫法都是主要文字色加 500、字級跟刻度一樣;參考線與圓環中央的字不跟著;產品給 fill、fontWeight 或 class 就照產品的', run: async ({ page }) => {
    const { fg, second, cells } = await page.evaluate(() => {
      const color = (mark) => getComputedStyle(document.querySelector(mark)).color
      const texts = (cell, text) => [...cell.querySelectorAll('svg text')].filter((t) => t.textContent === text).map((t) => { const { fill, fontWeight } = getComputedStyle(t.querySelector('tspan')); return `${fill} ${fontWeight}` })
      return { fg: color('[data-title]'), second: color('[data-want]'), cells: [...document.querySelectorAll('[data-cell]')].map((cell) => ({ cell: cell.dataset.cell, titles: texts(cell, '標題'), others: texts(cell, '目標'), sizes: [...cell.querySelectorAll('svg text')].map((t) => getComputedStyle(t.querySelector('tspan')).fontSize) })) }
    })
    const want = { '產品給 fill': 'rgb(200, 0, 0) 500', '產品用 style 給色': 'rgb(200, 0, 0) 500', '產品給 fontWeight': `${fg} 700`, '產品用 class 給字重': `${fg} 700` }
    const bad = cells.filter((c) => {
      const pie = c.cell === '圓環中央'
      return c.titles.length !== (pie ? 0 : 2) || c.others.length !== (pie ? 1 : 2) || c.titles.some((v) => v !== (want[c.cell] ?? `${fg} 500`)) || c.others.some((v) => v !== `${second} 400`) || c.sizes.some((v) => v !== '12px')
    })
    return [cells.length === 9 && fg !== second && bad.length === 0, bad.length ? bad.map((c) => `「${c.cell}」標題 ${c.titles.join('、') || '找不到'},其他的字 ${c.others.join('、') || '找不到'},字級 ${[...new Set(c.sizes)].join('、')}`).join(';') : `${cells.length} 格`]
  } },
  { id: 'chart-data-label', group: 'chart-data-label', show: 'chart-data-label', what: '資料標籤:站在色塊上 → 白字、黃色用深字;在旁邊 → 主要文字色;產品自己給色就照產品的', run: async ({ page }) => {
    const cells = await page.evaluate(() => [...document.querySelectorAll('[data-cell]')].map((cell) => {
      const color = (mark) => getComputedStyle(cell.querySelector(mark)).color
      const [fg, light, dark] = [color('[data-fg]'), color('[data-light]'), color('[data-dark]')]
      const white5 = [light, light, light, dark, light]
      const want = { shape: white5, beside: Array(5).fill(fg), own: Array(5).fill('rgb(200, 0, 0)'), dark: Array(5).fill(dark), series: [...Array(5).fill(light), ...Array(5).fill(dark)] }[cell.dataset.on]
      const got = [...cell.querySelectorAll('.recharts-label-list text')].map((t) => getComputedStyle(t.querySelector('tspan') ?? t).fill)
      return { cell: `${cell.closest('[data-theme]').dataset.theme} ${cell.dataset.cell}`, want: want.join(), got: got.join() }
    }))
    const bad = cells.filter((c) => c.got !== c.want)
    return [cells.length === 26 && bad.length === 0, bad.length ? bad.map((c) => `「${c.cell}」${c.got || '找不到字'},應是 ${c.want}`).join(';') : `${cells.length} 格`]
  } },
  { id: 'chart-tooltip-dot', group: 'chart-tooltip-dot', show: 'chart-tooltip-dot', what: '提示框的色點跟圖上那一條、那一點同色:用 Cell 或資料列逐條換色都是,空心的照框線;花紋畫不進色點、同名的類別只留一個時對不出是哪一條,照系列色', run: async ({ page }) => {
    const cells = await page.evaluate(() => [...document.querySelectorAll('[data-cell]')].map((cell) => ({ cell: cell.dataset.cell, got: [...cell.querySelectorAll('[role="status"] [style*="--color-bg"]')].map((dot) => getComputedStyle(dot).backgroundColor) })))
    // 停在第二筆;縮放列從第二筆開始,Cell 照看得到的那幾筆從頭數(Recharts 畫的時候也是),所以同一個顏色
    const second = 'rgb(120, 0, 0)', blue = 'rgb(0, 0, 200)', green = 'rgb(0, 200, 0)'
    const want = (cell) => (cell.startsWith('系列色') ? [green] : cell.includes('散佈') ? [second, second] : ['堆疊,只換第一段', '長條旁邊有折線'].includes(cell) ? [second, blue] : [second]).join('、')
    const bad = cells.filter((c) => c.got.join('、') !== want(c.cell))
    return [cells.length === 23 && bad.length === 0, bad.length ? bad.map((c) => `「${c.cell}」${c.got.join('、') || '找不到色點'},應是 ${want(c.cell)}`).join(';') : `${cells.length} 格`]
  } },
  { id: 'chart-cursor', group: 'chart-cursor', show: 'chart-cursor', what: '滑過指示:長條的帶是滑過色、不描邊,其他圖的線是框線色,深淺主題都是;產品自己給色就照產品的', run: async ({ page }) => {
    const cells = await page.evaluate(() => [...document.querySelectorAll('[data-cell]')].map((cell) => {
      const theme = cell.closest('[data-theme]'), band = getComputedStyle(theme.querySelector('[data-band]')).backgroundColor, line = getComputedStyle(theme.querySelector('[data-line]')).borderTopColor
      const got = [...cell.querySelectorAll('.recharts-tooltip-cursor')].map((mark) => { const { fill, stroke } = getComputedStyle(mark); return cell.dataset.on === 'line' ? stroke : `${fill} / ${stroke}` })
      return { cell: `${theme.dataset.theme} ${cell.dataset.cell}`, got: got.join(), want: { band: `${band} / none`, line, 'own-fill': 'rgb(200, 0, 0) / none', 'own-stroke': `${band} / rgb(200, 0, 0)` }[cell.dataset.on] }
    }))
    const bad = cells.filter((c) => c.got !== c.want)
    return [cells.length === 18 && bad.length === 0, bad.length ? bad.map((c) => `「${c.cell}」${c.got || '找不到指示'},應是 ${c.want}`).join(';') : `${cells.length} 格`]
  } },
  { id: 'chart-tooltip-title', group: 'chart-tooltip-title', show: 'chart-titles', what: '提示的標題寫滑鼠停在的那個橫軸值(0、時間戳、日期都是),`labelFormatter` 收到的也是原本的值;空字串不留空行;沒有橫軸的圓餅、軸沒寫 `dataKey` 的(只有第幾筆)寫系列名', run: async ({ page }) => {
    const day = await page.evaluate(() => String(new Date(1767225600000)))
    const want = { '數字 0': ['0', 'Number 0'], 時間戳: ['1767225600000', 'Number 1767225600000'], 類別軸上的數字: ['2026', 'Number 2026'], 日期: [day, `Date ${day}`], 空字串: [null, 'String '], 字: ['一月', 'String 一月'], 設定裡有名字的字: ['第一季', 'String 第一季'], ...Object.fromEntries(['圓餅,沒有橫軸', '折線,沒寫橫軸', '橫軸沒寫 dataKey', '橫條,沒寫縱軸', '環形長條,沒寫軸'].map((cell) => [cell, ['金額', 'String 金額']])), '橫條,縱軸從 0 起': ['0', 'Number 0'], '包成自己的元件,時間戳': ['1767225600000', 'Number 1767225600000'] }
    const got = await page.evaluate(() => [...document.querySelectorAll('[data-cell]')].map((cell) => ({ cell: cell.dataset.cell, at: Number(cell.dataset.formatted), shown: !!cell.querySelector('[role="status"]'), title: cell.querySelector('[role="status"] > .font-medium')?.textContent ?? null })))
    if (got.length !== 28 || got.some((c) => !c.shown)) throw new InstrumentError(`${got.filter((c) => !c.shown).map((c) => c.cell).join('、') || got.length + ' 格'}:提示沒有開`)
    const bad = got.filter((c) => c.title !== want[c.cell][c.at])
    return [bad.length === 0, bad.length ? bad.map((c) => `${c.cell}${c.at ? '(有 labelFormatter)' : ''}:「${c.title}」,應是「${want[c.cell][c.at]}」`).join(';') : '十四種都對']
  } },
  { id: 'chart-tooltip-follows-data', group: 'chart-tooltip-data', show: 'chart-data-swap', what: '滑鼠停在圖上不動、換了資料或座標軸的範圍 → 提示寫滑鼠底下現在那一格,跟再動 1px 之後一樣(圖表的資料、每條線自己的資料、圖表包成自己的元件、筆數一樣但位置變、範圍變)', run: async ({ page, d }) => {
    const bad = []
    for (const [cell, to] of [['折線', 1], ['折線', 0], ['橫條', 1], ['每條線自己帶資料', 0], ['包成自己的元件', 1], ['時間軸,筆數一樣、位置變', 1], ['時間軸,資料一樣、範圍變', 1]]) {
      await page.mouse.move(0, 0); await page.evaluate((n) => window.__step(n), 1 - to); await d.settle()
      const [x, y] = await inChart(page, cell)
      await page.mouse.move(x, y); await d.settle(); const before = await chartTip(page, cell)
      await page.evaluate((n) => window.__step(n), to); await d.settle(); const still = await chartTip(page, cell)
      await page.mouse.move(x + 1, y); await d.settle(); const moved = await chartTip(page, cell)
      if (!before || !moved || before === moved) throw new InstrumentError(`${cell}:換之前與之後滑鼠底下是同一格(${before} / ${moved}),量不出差別`)
      if (still !== moved) bad.push(`${cell}${to ? '' : '(換回去)'}:寫「${still}」,滑鼠底下是「${moved}」`)
    }
    return [bad.length === 0, bad.length ? bad.join(';') : '六種換法都對,筆數變多變少都對']
  } },
  { id: 'chart-tooltip-item-data', group: 'chart-tooltip-data', show: 'chart-keys', what: '圓餅、只指單根的長條、環形長條(資料帶 `className` 的也是)、散佈、桑基圖的方塊與連線(提示聽的是滑鼠底下那一塊;散佈有動畫、沒有動畫都量):滑鼠不動、換一次到連換三次資料 → 畫完時底下是哪一塊就寫哪一塊,變成空白(環形長條的底色也是)就收掉', run: async ({ page, d }) => {
    const bad = [], seen = new Set(), CELLS = ['圓餅', '只指單根', '環形,有底色', '散佈', '散佈,有動畫', '環形,資料帶類別', '桑基圖的方塊', '桑基圖的連線']
    // 等動畫走完:每一塊的位置連續十格沒有再變
    const drawn = async (at) => { await d.settle(); await page.evaluate(async (at) => { for (let same = 0, was; same < 10; await new Promise(requestAnimationFrame)) { const now = [...document.querySelectorAll(at)].map((piece) => JSON.stringify(piece.getBoundingClientRect())).join(); same = now === was ? same + 1 : 0; was = now } }, at) }
    for (const cell of CELLS) for (const swaps of [[12], [11, 5], [12, 6, 12]]) {
      const at = `[data-cell="${cell}"]`, pieces = `${at} ${cell === '桑基圖的連線' ? '.recharts-sankey-link' : ':is(.recharts-pie-sector, .recharts-bar-rectangle, .recharts-radial-bar-sector, .recharts-scatter-symbol, .recharts-sankey-node)'}`, says = async () => (await chartTip(page, cell)).match(/第\d+筆/)?.[0] ?? '沒有提示'
      await page.mouse.move(-5, 0); await page.evaluate(() => window.__step(6)); await page.locator(`${at} .recharts-surface`).scrollIntoViewIfNeeded(); await drawn(pieces)
      const [x, y] = await page.evaluate((at) => {
        const piece = document.querySelectorAll(at)[3], mid = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }
        if (!piece.matches('.recharts-radial-bar-sector')) return mid(piece.localName === 'g' ? piece.querySelector('path') : piece)
        // 環形的一圈中間是空的:停在靠近尾端那一段,圈數變多時底下常常剩別圈的底色
        const [cx, cy] = mid(piece.ownerSVGElement)
        for (let turn = 350; turn > 0; turn -= 5) for (let far = 10; far < cy; far += 2) { const x = cx + far * Math.cos(turn * Math.PI / 180), y = cy - far * Math.sin(turn * Math.PI / 180); if ([-2, 0, 2].every((d) => document.elementFromPoint(x + d, y + d) === piece)) return [x, y] }
      }, pieces)
      await page.mouse.move(x, y); await d.settle(); if (await says() !== '第4筆') throw new InstrumentError(`${cell}:停在第 4 塊上,提示是「${await says()}」`)
      for (const [i, to] of swaps.entries()) { // 後面幾次換也不動滑鼠:自動更新的報表就是這樣
        await page.evaluate((n) => window.__step(n), to); await drawn(pieces); const got = await says()
        const under = await page.evaluate(([at, x, y]) => [...document.querySelectorAll(at)].findIndex((piece) => piece.contains(document.elementFromPoint(x, y))) + 1, [pieces, x, y])
        const want = under ? `第${under}筆` : '沒有提示'; seen.add(under ? '別塊' : `${cell}空白`)
        if (got !== want) bad.push(`${cell},6 → ${swaps.slice(0, i + 1).join(' → ')} 筆:${got},應是「${want}」`)
      }
    }
    // 圓餅換了資料還是滿的一圈,底下不會變成空白
    const missed = ['別塊', ...CELLS.slice(1).map((cell) => `${cell}空白`)].filter((kind) => !seen.has(kind)); if (missed.length) throw new InstrumentError(`換完滑鼠底下沒有遇過:${missed}`)
    return [bad.length === 0, bad.length ? bad.join(';') : `${CELLS.length} 種都對`]
  } },
  { id: 'chart-tooltip-store', group: 'chart-tooltip-data', show: 'chart-store', what: '滑鼠停著不動、產品在 `onMouseEnter` 存一個新物件(整張重畫,資料也是新陣列):寫在折線圖上的不再被叫;寫在扇形、長條、點上的 40 格畫面裡不超過 60 次(瀏覽器自己每格重送一次,多留半倍);提示都還在', run: async ({ page }) => {
    const bad = [], frames = (n) => page.evaluate(async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }, n), heard = (cell) => page.evaluate((c) => window.__in[c] ?? 0, cell)
    for (const [cell, piece] of [['折線', '.recharts-line-dot'], ['圓餅', '.recharts-pie-sector path'], ['只指單根', '.recharts-bar-rectangle path'], ['散佈', '.recharts-scatter-symbol path']]) {
      const at = page.locator(`[data-cell="${cell}"] ${piece}`).nth(2); await page.mouse.move(-5, 0); await page.locator(`[data-cell="${cell}"] .recharts-surface`).scrollIntoViewIfNeeded(); await at.waitFor(); await frames(120)
      const box = await at.boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await frames(30); const before = await heard(cell); if (!before) throw new InstrumentError(`${cell}:滑進去沒有叫到產品`)
      await frames(40); const more = await heard(cell) - before, most = cell === '折線' ? 0 : 60
      if (more > most) bad.push(`${cell}:40 格畫面裡又被叫 ${more} 次`); if (!await chartTip(page, cell)) bad.push(`${cell}:提示不見了`)
    }
    return [bad.length === 0, bad.length ? bad.join(';') : '折線 0 次,其他三種 40 格畫面裡不超過 60 次']
  } },
  { id: 'chart-tooltip-stays-closed', group: 'chart-tooltip-closed', show: 'chart-data-swap', what: '提示已經收掉(滑鼠離開、手指點開後碰別的地方)再換資料 → 不自己跑回來;只用鍵盤看資料點時,換資料後留在那一筆', run: async ({ page, d }) => {
    const bad = [], [x, y] = await inChart(page, '折線'), step = async (n) => { await page.evaluate((n) => window.__step(n), n); await d.settle(); return chartTip(page, '折線') }
    await page.mouse.move(x, y); await d.settle(); if (!await chartTip(page, '折線')) throw new InstrumentError('滑過折線圖沒有提示')
    await page.mouse.move(-5, y); await d.settle(); if (await chartTip(page, '折線')) throw new InstrumentError('滑鼠離開視窗後提示還在')
    if (await step(1)) bad.push('滑鼠離開視窗之後')
    // 手指點過之後,Recharts 等到碰圖表外面才收;頁面上的滑鼠不動,所以跟真的手指一樣沒有 mouseleave
    await page.mouse.move(x, y); await d.settle()
    await page.evaluate(([x, y]) => { document.elementFromPoint(x, y).dispatchEvent(new PointerEvent('click', { bubbles: true, pointerType: 'touch', clientX: x, clientY: y })); document.body.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'touch' })) }, [x, y])
    await d.settle(); if (await chartTip(page, '折線')) throw new InstrumentError('手指碰別的地方之後提示還在')
    if (await step(0)) bad.push('手指碰別的地方之後')
    await page.mouse.move(0, 0)
    await page.locator('[data-cell="折線"] .recharts-surface').focus(); await page.keyboard.press('ArrowRight'); await d.settle()
    const byKey = await chartTip(page, '折線'), kept = await step(1)
    if (!byKey || kept !== byKey) bad.push(`方向鍵停在「${byKey}」,換資料後變「${kept}」`)
    return [bad.length === 0, bad.length ? bad.join(';') : '三種情況都對']
  } },
  { id: 'chart-tooltip-keys', group: 'chart-tooltip-keys', show: 'chart-keys', what: '滑鼠停在圖上不動、按左右鍵 → 提示換到鍵盤停的那一格,讀屏念的、滑過指示標的都是同一格;已經在頭上再按 ← 不換也不消失;按完換資料,折線留在鍵盤那一格,折線與長條都還按得動;滑鼠真的再動就回到滑鼠那一格;產品的 `onMouseLeave` 不會多收到', run: async ({ page, d }) => {
    const bad = []
    for (const cell of ['折線', '長條']) {
      const at = `[data-cell="${cell}"]`, [x, y] = await inChart(page, cell)
      const read = () => keyTip(page, at)
      const want = async (what, text) => { await d.settle(); const got = await read(); if (got !== text) bad.push(`${cell},${what}:${got},應是「${text}」`) }
      const left = () => page.evaluate(() => window.__left)
      await page.mouse.move(-5, y); await page.evaluate(() => window.__step(0)); await page.locator(`${at} .recharts-surface`).focus(); await want('只有鍵盤,剛聚焦', '第1筆')
      await page.mouse.move(x, y); await d.settle(); const byMouse = await read(), from = await left()
      if (!/^第[4-6]筆$/.test(byMouse)) throw new InstrumentError(`${cell}:滑鼠底下是「${byMouse}」,跟鍵盤那幾格分不開`)
      await page.keyboard.press('ArrowLeft'); await want('已經在頭上再按 ←', byMouse)
      await page.keyboard.press('ArrowRight'); await want('按 →', '第2筆')
      await page.keyboard.press('ArrowRight'); await want('再按 →', '第3筆')
      await page.keyboard.press('ArrowLeft'); await want('按 ←', '第2筆')
      // 長條不看這一項:換資料會換掉滑鼠底下那一條,瀏覽器自己補一次「滑鼠進來」,提示就回到滑鼠那一格(規格寫明)
      await page.evaluate(() => window.__step(8)); if (cell === '折線') await want('按完換資料', '第2筆'); else await d.settle()
      await page.keyboard.press('ArrowRight'); await want('按完換資料,再按 →', '第3筆')
      await page.evaluate(() => window.__step(0)); await d.settle()
      if (await left() !== from) bad.push(`${cell}:滑鼠沒離開,產品的 onMouseLeave 多收到 ${await left() - from} 次`)
      await page.mouse.move(x + 1, y); await want('滑鼠再動', byMouse)
      await page.mouse.move(-5, y); await d.settle(); if (await left() !== from + 1) bad.push(`${cell}:滑鼠真的離開,產品的 onMouseLeave 收到 ${await left() - from} 次,應是 1 次`)
      await page.evaluate(() => document.activeElement.blur()); await d.settle()
    }
    return [bad.length === 0, bad.length ? bad.join(';') : '折線、長條都對']
  } },
  { id: 'chart-tooltip-keys-item', group: 'chart-tooltip-keys', show: 'chart-keys', what: '圓餅、只指單根的長條(提示聽的是滑鼠底下那一塊):按左右鍵一樣換得到、在頭上再按 ← 不消失;滑鼠在同一塊裡再動就回到那一塊,移開就收掉', run: async ({ page, d }) => {
    const bad = []; await page.evaluate(() => window.__step(0))
    for (const cell of ['圓餅', '只指單根']) {
      const at = `[data-cell="${cell}"]`, want = async (what, text) => { await d.settle(); const got = await keyTip(page, at); if (got !== text) bad.push(`${cell},${what}:${got},應是「${text}」`) }
      await page.locator(`${at} .recharts-surface`).scrollIntoViewIfNeeded(); await page.mouse.move(-5, 0); await page.locator(`${at} .recharts-surface`).focus()
      const [x, y] = await page.evaluate((at) => { const r = document.querySelectorAll(`${at} :is(.recharts-pie-sector, .recharts-bar-rectangle) path`)[3].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, at)
      await page.mouse.move(x, y); await d.settle(); const byMouse = await keyTip(page, at)
      if (byMouse !== '第4筆') throw new InstrumentError(`${cell}:停在第 4 塊上,提示是「${byMouse}」`)
      await page.keyboard.press('ArrowLeft'); await want('在頭上再按 ←', '第4筆')
      await page.keyboard.press('ArrowRight'); await want('按 →', '第2筆')
      await page.mouse.move(x + 1, y); await want('同一塊裡滑鼠再動', '第4筆')
      await page.keyboard.press('ArrowRight'); await want('再按 →', '第3筆')
      await page.mouse.move(x, y); await want('滑鼠又動', '第4筆')
      await page.mouse.move(-5, 0); await want('滑鼠移開', '沒有提示')
      // 滑鼠點進去:焦點落在那一塊上,不在圖表本身
      await page.evaluate(() => document.activeElement.blur()); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up(); await want('點第 4 塊', '第4筆')
      await page.keyboard.press('ArrowLeft'); await want('點進去,按 ←', '第2筆'); await page.mouse.move(-5, 0)
      await page.evaluate(() => document.activeElement.blur()); await d.settle()
    }
    return [bad.length === 0, bad.length ? bad.join(';') : '圓餅、只指單根的長條都對']
  } },
  { id: 'chart-keyboard-data', group: 'chart-tooltip-keys', show: 'chart-keys', what: '只用鍵盤看資料點、換資料:念的跟滑過指示標的是同一筆(停在頭上、中間,筆數變多變少;那一筆沒了就停在最後一筆,只剩一筆也不消失);用 Enter 收掉的不會自己跑回來;產品聽按鍵的收不到替鍵盤走的那兩步;圖表把按鍵延後時不會自己多走一格', run: async ({ page, d }) => {
    const bad = []; await page.evaluate(() => { window.__native = 0; window.addEventListener('keydown', (e) => { if (/^Arrow/.test(e.key)) window.__native++ }, true) }); await page.mouse.move(-5, 0)
    for (const cell of ['折線', '長條']) {
      const at = `[data-cell="${cell}"]`; let pressed = 0
      const heard = () => page.evaluate(() => [window.__keys, window.__native].join()), start = await page.evaluate(() => [window.__keys, window.__native])
      const want = async (what, text) => { await d.settle(); const got = await keyTip(page, at); if (got !== text) bad.push(`${cell},${what}:${got},應是「${text}」`) }
      const press = async (key, n = 1) => { for (; n--; pressed++) await page.keyboard.press(key) }, rows = (n) => page.evaluate((n) => window.__step(n), n)
      await rows(6); await page.locator(`${at} .recharts-surface`).focus(); await want('剛聚焦', '第1筆')
      await rows(8); await want('停在頭上,6 → 8 筆', '第1筆')
      await rows(6); await press('ArrowRight', 2); await want('按兩下 →', '第3筆')
      await rows(8); await want('停在第 3 筆,6 → 8 筆', '第3筆')
      await rows(5); await want('停在第 3 筆,8 → 5 筆', '第3筆')
      await rows(8); await press('ArrowRight', 5); await want('走到最後', '第8筆')
      await rows(4); await want('停在第 8 筆,8 → 4 筆', '第4筆')
      await press('ArrowLeft'); await want('再按 ←', '第3筆')
      await rows(1); await want('停在第 3 筆,只剩 1 筆', '第1筆')
      await rows(6); await want('1 → 6 筆', '第3筆')
      if (await heard() !== [start[0] + pressed * 2, start[1] + pressed].join()) bad.push(`${cell}:按了 ${pressed} 下,圖表外框與外面那一層、視窗共收到 ${await heard()}(開始是 ${start})`)
      await page.keyboard.press('Enter'); await want('按 Enter 收掉', '沒有提示'); await rows(8); await want('收掉之後換資料', '沒有提示')
      await page.evaluate(() => document.activeElement.blur()); await d.settle()
    }
    // 圖表設了把按鍵延後:標線的位置算不了(規格的限度),但不可以自己多走一格
    await page.evaluate(() => window.__step(6)); await page.locator('[data-cell="按鍵延後"] .recharts-surface').focus(); await d.settle()
    for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowRight'); await d.settle() }
    await page.evaluate(() => window.__step(8)); await d.settle()
    const late = await page.evaluate(() => document.querySelector('[data-cell="按鍵延後"] .recharts-tooltip-wrapper').textContent.match(/第\d+筆/)?.[0])
    if (late !== '第3筆') bad.push(`按鍵延後的折線,停在第 3 筆換資料:念「${late}」`)
    return [bad.length === 0, bad.length ? bad.join(';') : '折線、長條、按鍵延後的折線都對']
  } },
  { id: 'chart-tooltip-keys-touch', group: 'chart-tooltip-keys', show: 'chart-keys', what: '手指點開的提示(Recharts 釘住,碰到圖表外面才放):按過左右鍵再換資料,念的跟滑過指示標的是同一筆,焦點離開圖表之後也是', run: async ({ page, d }) => {
    const bad = []
    for (const cell of ['折線', '長條']) {
      const at = `[data-cell="${cell}"]`, same = async (what) => { await d.settle(); const got = await keyTip(page, at); if (!/^第\d+筆$/.test(got)) bad.push(`${cell},${what}:${got}`) }
      await page.evaluate(() => window.__step(6)); const [x, y] = await inChart(page, cell); await page.locator(`${at} .recharts-surface`).focus(); await page.mouse.move(x, y); await d.settle()
      const tapped = await keyTip(page, at)
      await page.evaluate(([x, y]) => document.elementFromPoint(x, y).dispatchEvent(new PointerEvent('click', { bubbles: true, pointerType: 'touch', clientX: x, clientY: y })), [x, y])
      await page.keyboard.press('ArrowRight'); await d.settle(); if (await keyTip(page, at) !== tapped) throw new InstrumentError(`${cell}:手指點開的提示沒有釘住`)
      for (const n of [8, 5]) { await page.evaluate((n) => window.__step(n), n); await same(`按過 →、換成 ${n} 筆`) }
      await page.evaluate(() => { document.activeElement.blur(); window.__step(8) }); await same('焦點離開、換成 8 筆')
      await page.mouse.move(-5, 0); await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))); await d.settle()
    }
    return [bad.length === 0, bad.length ? bad.join(';') : '折線、長條都對']
  } },
  { id: 'chart-tooltip-keys-only', group: 'chart-tooltip-keys', show: 'chart-keys', what: '按著 Alt、Ctrl、⌘ 的左右鍵是瀏覽器的快捷鍵,提示不換格;產品一直開著的提示,焦點不在圖上時換資料也不換到鍵盤那一格', run: async ({ page, d }) => {
    const bad = [], at = '[data-cell="折線"]'; await page.evaluate(() => window.__step(6))
    const [x, y] = await inChart(page, '折線'); await page.mouse.move(x, y); await d.settle(); await page.locator(`${at} .recharts-surface`).focus(); await d.settle()
    const byMouse = await keyTip(page, at)
    for (const key of ['Control+ArrowRight', 'Alt+ArrowLeft', 'Meta+ArrowRight']) { await page.keyboard.press(key); await d.settle(); const got = await keyTip(page, at); if (got !== byMouse) bad.push(`按 ${key}:${got},應是「${byMouse}」`) }
    await page.keyboard.press('ArrowRight'); await d.settle(); if (await keyTip(page, at) === byMouse) bad.push('只按 → 也沒有換格')
    await page.mouse.move(-5, 0); await page.evaluate(() => document.activeElement.blur())
    const open = () => page.evaluate(() => document.querySelector('[data-cell="一直開著"] .recharts-tooltip-wrapper').textContent.match(/第\d+筆/)?.[0]), was = await open()
    if (was !== '第4筆') throw new InstrumentError(`一直開著的提示是「${was}」`)
    await page.evaluate(() => window.__step(8)); await d.settle(); const now = await open(); if (now !== was) bad.push(`一直開著的提示,換資料後:${now},應是「${was}」`)
    return [bad.length === 0, bad.length ? bad.join(';') : '三種快捷鍵、一直開著的提示都對']
  } },
  { id: 'chart-tooltip-move-is-real', group: 'chart-tooltip-heard', show: 'chart-data-heard', what: '產品在 `onMouseMove` 裡換資料(停在最右邊就載入更多)→ 滑鼠真的動一次就只收到一次,不自己一直換下去;剛動完就換資料時那一次不漏;沒換東西的重畫不補送', run: async ({ page, d }) => {
    const bad = []
    for (const cell of await page.evaluate(() => window.__heardCells)) {
      await page.mouse.move(0, 0); await d.settle()
      const [x, y] = await inChart(page, cell), heard = () => page.evaluate((c) => window.__heard[c] ?? 0, cell), run = async (what, want, act) => { const from = await heard(); await act(); await d.settle(); await page.waitForTimeout(200); const got = await heard() - from; if (got !== want) bad.push(`${cell},${what}:收到 ${got} 次,應是 ${want} 次`) } // 固定等待:要證明「沒有」自己一直換下去,沒有可等的變化
      const add = () => page.evaluate((c) => window.__add[c](), cell)
      // 滑過去的路上「離開」本來就會收到好幾次,那一格只看換資料
      if (cell === '外框聽滑鼠離開') { await page.mouse.move(x, y); await d.settle(); await run('滑鼠沒動、資料從外面換', 0, add); continue }
      await run('滑鼠進來', 1, () => page.mouse.move(x, y))
      await run('滑鼠沒動、沒換東西的重畫', 0, () => page.evaluate((c) => window.__redraw[c](), cell))
      if (cell === '包成自己的元件,聽滑鼠進來') continue // 自己的元件裡聽「進來」的會收到補送的那一次,分不出來(規格寫明)
      await run('滑鼠沒動、資料從外面換', 0, add)
      // 同一輪事件裡先動、再換資料:Recharts 還沒把那一次交給產品
      await run('剛動完就換資料', cell === '聽滑鼠進來' ? 0 : 1, () => page.evaluate(([c, x, y]) => { document.elementFromPoint(x, y).dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y })); window.__add[c]() }, [cell, x + 2, y]))
    }
    return [bad.length === 0, bad.length ? bad.join(';') : '六種聽法都對']
  } },
  { id: 'chart-enter-all-args', group: 'chart-tooltip-heard', show: 'chart-flow', what: '桑基圖的 `onMouseEnter`、`onMouseLeave` 照 Recharts 收到三個:那一塊、「node」或「link」、滑鼠事件;換過資料也一樣', run: async ({ page, d }) => {
    const bad = []
    for (const after of ['還沒換資料', '換過資料']) {
      for (const [kind, sel] of [['node', '.recharts-sankey-nodes path, .recharts-sankey-nodes rect'], ['link', '.recharts-sankey-links path']]) {
        await page.mouse.move(-5, 0); await d.settle()
        const at = await page.evaluate((sel) => { const el = document.querySelector(`[data-cell="流向"] :is(${sel})`), r = el?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2] }, sel)
        if (!at) throw new InstrumentError(`桑基圖沒有畫出 ${kind}`)
        for (const [way, to] of [['滑到', at], ['離開', [-5, 0]]]) {
          await page.evaluate(() => { window.__flow = [] }); await page.mouse.move(...to); await d.settle()
          const got = await page.evaluate(() => window.__flow)
          if (got.join() !== `物件/${kind}/mouse`) bad.push(`${after},${way} ${kind}:收到「${got.join() || '沒有收到'}」`)
        }
      }
      await page.evaluate(() => window.__step(1)); await d.settle()
    }
    return [bad.length === 0, bad.length ? bad.join(';') : '八次都收到三個']
  } },
  { id: 'chart-tooltip-leave-heard', group: 'chart-tooltip-heard', show: 'chart-data-heard', what: '滑鼠停在圖上、換過資料(補送過)之後真的移出圖表 → 圖表外面那一層的 `onMouseOut` 收到一次,跟沒補送過一樣', run: async ({ page, d }) => {
    const bad = []
    for (const cell of await page.evaluate(() => window.__heardCells)) {
      await page.mouse.move(0, 0); await d.settle()
      const [x, y] = await inChart(page, cell), left = () => page.evaluate((c) => window.__left[c] ?? 0, cell)
      for (const swap of [false, true]) {
        await page.mouse.move(x, y); await d.settle()
        if (swap) { await page.evaluate((c) => window.__add[c](), cell); await d.settle() }
        const from = await left(); await page.mouse.move(-5, y); await d.settle(); const got = await left() - from
        if (got !== 1) bad.push(`${cell}${swap ? ',換過資料' : ''}:收到 ${got} 次,應是 1 次`)
      }
    }
    return [bad.length === 0, bad.length ? bad.join(';') : '六種聽法、換不換資料都收到一次']
  } },

  // 要排第一:整頁第一次打開檢視器(圖片那一段程式才剛載入)時才會漏接,之後的列就量不到了
  { id: 'viewer-image-failed-fast', group: 'viewer-failed', show: 'blank', what: '圖片壞得比一般 effect 早(內嵌的壞圖、已失效的本機網址)→ 照樣換成說明', run: async ({ page }) => {
    // 先後由這裡決定,不靠放慢 CPU 去湊(機器忙的時候順序會反過來,弄壞也不紅):ImageRenderer 的一般 effect 讀 `complete` 那一刻就讓圖失敗 ——
    // layout effect 都跑完了,外層的一般 effect 還沒跑。開發模式的 effect 會重跑一次,所以同一輪裡每讀一次就失敗一次
    const asked = await page.evaluate(() => new Promise((done) => {
      const proto = HTMLImageElement.prototype
      const real = Object.getOwnPropertyDescriptor(proto, 'complete')
      const stop = (hit) => { Object.defineProperty(proto, 'complete', real); clearTimeout(cap); done(hit) }
      const cap = setTimeout(() => stop(false), 10_000)
      let ending = 0
      Object.defineProperty(proto, 'complete', { ...real, get() {
        ending ||= setTimeout(() => stop(true))
        this.dispatchEvent(new Event('error'))
        return real.get.call(this)
      } })
      window.__show('viewer')
    }))
    if (!asked) throw new InstrumentError('檢視器打開圖片時沒有讀 `complete`,造不出「失敗得比一般 effect 早」')
    const s = await failedNotice(page)
    return [s.text === '廠區平面圖.svg圖片載入失敗。請下載後檢視。' && !s.broken, JSON.stringify(s)]
  } },
  outsideRow('carousel-outside-one', '只有一張、箭頭放外側 → 不讓位、兩顆箭頭都收起', (s) => s.pad === 0 && s.arrows === '0/0'),
  outsideRow('carousel-outside-one-vertical', '同上,垂直', (s) => s.pad === 0 && s.arrows === '0/0'),
  outsideRow('carousel-outside-two', '對照:兩張 → 照樣讓位、箭頭一直看得到', (s) => s.pad > 0 && s.arrows === '1/1', true),
  { id: 'viewer-combo', group: 'viewer', show: 'viewer', what: 'FileViewer:Ctrl / Cmd / Alt 組合鍵不接手、畫面不變', run: async ({ page }) => {
    const before = await viewerReady(page)
    const eaten = []
    for (const c of COMBOS) if (await swallowed(page, c)) eaten.push(`${c.ctrlKey ? 'Ctrl' : c.metaKey ? 'Cmd' : 'Alt'}+${c.key}`)
    const after = await viewerReady(page)
    return [!eaten.length && same(before, after), `被接手 ${eaten.join('、') || '無'}`]
  } },
  { id: 'viewer-plain-keys', group: 'viewer', show: 'viewer', control: true, what: '對照:單鍵 + / F / I / → 照常', run: async ({ page }) => {
    const a = await viewerReady(page)
    const plus = await viewerPress(page, '+')
    const fit = await viewerPress(page, 'f')
    const info = await viewerPress(page, 'i')
    const next = await viewerPress(page, 'ArrowRight')
    return [plus.zoom > a.zoom && fit.zoom === a.zoom && info.info && next.title !== a.title, `${a.zoom}% → + ${plus.zoom}% → F ${fit.zoom}% → I ${info.info} → ${next.title}`]
  } },
  { id: 'viewer-key-zoom-info', group: 'viewer', show: 'viewer', what: '按 + 放大後開詳細資訊:倍率不變、中心還在中央', run: async ({ page }) => {
    const zoomed = await viewerPress(page, '+', '+')
    const after = await viewerPress(page, 'i')
    return [after.info && after.zoom === zoomed.zoom && after.scale === after.zoom && Math.abs(after.offX) <= 2, `${zoomed.zoom}% → ${after.zoom}%(實際 ${after.scale}%),中心偏 ${after.offX}px`]
  } },
  { id: 'viewer-fast-zoom-info', group: 'viewer', show: 'viewer', what: '置中動畫還在跑就開詳細資訊:同上', run: async ({ page }) => {
    const start = await viewerReady(page)
    // 放大之後把頁面的時鐘放慢 10 倍再開面板:機器再忙,容器變窄也一定落在 200ms 的置中動畫半路
    await page.evaluate(async () => {
      const frames = (n) => new Promise((done) => { const step = () => (n-- > 0 ? requestAnimationFrame(step) : done()); step() })
      const press = (key) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      const { getTime } = Date.prototype, { setTimeout: later } = window, t0 = Date.now()
      Date.prototype.getTime = function () { return t0 + (getTime.call(this) - t0) / 10 }
      window.setTimeout = (fn, ms = 0, ...args) => later(fn, ms * 10, ...args)
      const pane = document.querySelector('.react-transform-wrapper'), width = pane.clientWidth
      try {
        for (const key of ['+', '+', 'i']) { press(key); await frames(3) }
        for (let i = 0; i < 60 && pane.clientWidth === width; i++) await frames(1)
        await frames(5)
      } finally { Date.prototype.getTime = getTime; window.setTimeout = later }
    })
    const after = await viewerReady(page)
    return [after.info && after.zoom > start.zoom && after.scale === after.zoom && Math.abs(after.offX) <= 2, `${start.zoom}% → ${after.zoom}%(實際 ${after.scale}%),中心偏 ${after.offX}px`]
  } },
  { id: 'viewer-zero-resize', group: 'viewer', show: 'viewer', what: '按 0 到 100% 後視窗變窄:仍是 100%', run: async ({ page }) => {
    await viewerPress(page, '0')
    await page.setViewportSize({ width: 1100, height: 760 })
    const after = await viewerReady(page)
    return [after.zoom === 100, `${after.zoom}%`]
  } },
  { id: 'viewer-fit-resize', group: 'viewer', show: 'viewer', control: true, what: '對照:沒動過倍率時視窗變窄 → 照新大小重新放好', run: async ({ page }) => {
    const before = await viewerReady(page)
    await page.setViewportSize({ width: 800, height: 700 })
    const after = await viewerReady(page)
    return [after.zoom < before.zoom && after.fits, `${before.zoom}% → ${after.zoom}%,整張可見 ${after.fits}`]
  } },
  { id: 'viewer-fit-width-next', group: 'viewer', show: 'viewer', what: '選過「符合寬度」再換檔:新檔整張可見', run: async ({ page }) => {
    await viewerReady(page)
    await page.click('[role="dialog"] button[aria-haspopup="menu"]')
    await page.locator('[role="menuitem"]', { hasText: '寬度' }).click()
    await viewerReady(page)
    const next = await viewerPress(page, 'ArrowRight')
    return [next.title.includes('立面圖') && next.fits, `${next.title} ${next.zoom}%,整張可見 ${next.fits}`]
  } },
  { id: 'viewer-fit-width', group: 'viewer', show: 'viewer', control: true, what: '對照:「符合寬度」本身有作用、同一檔再選一次也有', run: async ({ page }) => {
    const portrait = await viewerPress(page, 'ArrowRight')
    const pick = async () => { await page.click('[role="dialog"] button[aria-haspopup="menu"]'); await page.locator('[role="menuitem"]', { hasText: '寬度' }).click(); return viewerReady(page) }
    const wide = await pick()
    await viewerPress(page, 'f')
    const again = await pick()
    return [wide.zoom > portrait.zoom && again.zoom === wide.zoom, `${portrait.zoom}% → ${wide.zoom}% → ${again.zoom}%`]
  } },
  { id: 'viewer-wheel', group: 'wheel', show: 'viewer', what: '滑鼠滾輪一格放大 ≤ 5%,往回滾一格回到原位', run: async ({ page }) => {
    const a = await viewerReady(page)
    const pane = await page.locator('.react-transform-wrapper').first().boundingBox()
    await page.mouse.move(pane.x + pane.width / 2, pane.y + pane.height / 2)
    await page.mouse.wheel(0, -100); const up = await viewerReady(page)
    await page.mouse.wheel(0, 100); const back = await viewerReady(page)
    return [up.zoom > a.zoom && up.zoom - a.zoom <= 5 && up.scale === up.zoom && back.zoom === a.zoom, `${a.zoom}% → ${up.zoom}% → ${back.zoom}%`]
  } },
  { id: 'viewer-pinch', group: 'wheel', show: 'viewer', what: '觸控板捏合:張開兩倍至少放大兩倍,捏回去回到原位', run: async ({ page }) => {
    const a = await viewerReady(page)
    const send = await ctrlWheel(page)
    await send(-6.9, 10); const up = await viewerReady(page)
    await send(6.9, 10); const back = await viewerReady(page)
    return [up.zoom >= a.zoom * 2 && Math.abs(back.zoom - a.zoom) <= 1, `${a.zoom}% → ${up.zoom}% → ${back.zoom}%`]
  } },
  { id: 'viewer-pinch-busy', group: 'wheel', show: 'viewer', what: '頁面忙、畫面慢半拍時捏合:工具列的百分比跟圖一致、圖留在游標那裡不被拉回中央,捏回去回到原位', run: async ({ page }) => {
    const a = await viewerReady(page)
    const up = await pinchInPage(page, Array(10).fill(-6.9), { afterPaint: true, at: 0.25 })
    const back = await pinchInPage(page, Array(10).fill(6.9), { afterPaint: true, at: 0.25 })
    const left = up.left + back.left
    return [!left && up.zoom >= a.zoom * 2 && up.scale === up.zoom && up.offX > 200 && Math.abs(back.zoom - a.zoom) <= 1 && back.scale === back.zoom, `${a.zoom}% → ${up.zoom}%(實際 ${up.scale}%、中心偏 ${up.offX}px)→ ${back.zoom}%(實際 ${back.scale}%)${left ? `;工具列不再更新,${left} 下沒捏完` : ''}`]
  } },
  { id: 'viewer-pinch-same-frame', group: 'wheel', show: 'viewer', what: '同一格畫面裡捏出去又捏回來:停在原位,工具列的百分比跟圖一致', run: async ({ page }) => {
    const a = await viewerReady(page)
    const back = await pinchInPage(page, [-6.9, 6.9])
    return [back.zoom === a.zoom && back.scale === back.zoom, `${a.zoom}% → ${back.zoom}%(實際 ${back.scale}%)`]
  } },
  { id: 'viewer-pinch-while-centering', group: 'wheel', show: 'viewer', what: '按 + 之後置中動畫還沒走完就捏合:工具列的百分比跟圖一致', run: async ({ page }) => {
    const a = await viewerReady(page)
    await pressUntilMoving(page, '+')
    const after = await pinchInPage(page, [-6.9])
    return [after.zoom > a.zoom && after.scale === after.zoom, `${a.zoom}% → ${after.zoom}%(實際 ${after.scale}%)`]
  } },
  { id: 'viewer-drag-while-centering', group: 'centering', show: 'viewer', what: '按 + 之後置中動畫還沒走完就用滑鼠拖:工具列的百分比跟圖一致', run: ({ page }) => whileCentering(page, async ({ x, y }) => {
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 40, y - 20, { steps: 4 }); await page.mouse.up()
  }, { stays: true }) },
  { id: 'viewer-press-while-centering', group: 'centering', show: 'viewer', what: '同上,只按著不拖:按著的時候就一致(按下去圖就停住)', run: ({ page }) => whileCentering(page, async ({ x, y }) => {
    await page.mouse.move(x, y); await page.mouse.down()
    const ok = await agrees(page)
    await page.mouse.up()
    return ok
  }, { stays: true }) },
  { id: 'viewer-touch-while-centering', group: 'centering', show: 'viewer', what: '同上,用一根手指拖', run: ({ page }) => whileCentering(page, async ({ x, y }) => { await touches(page, [[x, y]], [[x - 20, y - 10]], [[x - 40, y - 20]], []) }, { stays: true }) },
  { id: 'viewer-touch-pinch-while-centering', group: 'centering', show: 'viewer', what: '同上,兩指同時落下捏開(圖跟著放大)', run: async ({ page }) => {
    const width = () => page.evaluate(() => document.querySelector('.react-transform-wrapper img').getBoundingClientRect().width)
    let grew = 0
    const [ok, detail] = await whileCentering(page, async ({ x, y }) => {
      await touches(page, [[x - 60, y], [x + 60, y]]); const from = await width()
      await touches(page, [[x - 60, y], [x + 60, y]], [[x - 70, y], [x + 70, y]], [[x - 80, y], [x + 80, y]], []); grew = await width() / from
    })
    return [ok && grew > 1.2, `${detail},捏開 ${grew.toFixed(2)} 倍`]
  } },
  // 不是手勢停掉的(版面變了、放開滑鼠時被套件丟掉、三指同時落下):圖要走到使用者要的倍率,不能停在半路、工具列卻寫著目標
  { id: 'viewer-shorter-while-fitting', group: 'centering', show: 'viewer', what: '放大後按 F,置中動畫還在走視窗就變矮:走完,整張可見', run: async ({ page }) => {
    await viewerPress(page, '+', '+', '+')
    await pressUntilMoving(page, 'f')
    const { width, height } = page.viewportSize()
    await page.setViewportSize({ width, height: height - 20 })
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => { window.__realClock(); done() }))))
    const after = await viewerReady(page)
    return [after.scale === after.zoom && after.fits, `${after.zoom}%(實際 ${after.scale}%),整張可見 ${after.fits}`]
  } },
  { id: 'viewer-info-while-switching', group: 'centering', show: 'viewer', what: '放大後換檔,置中動畫還在走就開詳細資訊:新檔走完,整張可見', run: async ({ page }) => {
    await viewerPress(page, '+', '+', '+')
    await page.evaluate(SLOW_CLOCK)
    await page.keyboard.press('ArrowRight')
    // 新的圖載入、工具列已經換成符合頁面的百分比、圖還沒到:動畫一定在走
    await page.waitForFunction(() => {
      const img = document.querySelector('.react-transform-wrapper img'), pct = parseInt(document.querySelector('[role="dialog"] input').value, 10)
      return img.alt.includes('立面圖') && pct < 100 && img.getBoundingClientRect().width / img.naturalWidth * 100 > pct + 5
    }, null, { timeout: 5000, polling: 'raf' }).catch(() => { throw new InstrumentError('換檔後的置中動畫沒有等到') })
    await page.keyboard.press('i')
    await page.waitForFunction(() => !!document.querySelector('[role="dialog"] textarea'))
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => { window.__realClock(); done() }))))
    const after = await viewerReady(page)
    return [after.info && after.scale === after.zoom && after.fits, `${after.title} ${after.zoom}%(實際 ${after.scale}%),整張可見 ${after.fits}`]
  } },
  { id: 'viewer-plus-while-held', group: 'centering', show: 'viewer', what: '按著圖時按 +,慢慢拖一下就放開:走到要的倍率', run: async ({ page }) => {
    await viewerPress(page, '+', '+') // 圖比檢視區大:放開時套件不必把圖推回邊界內,不會再起一段動畫
    const pane = await page.locator('.react-transform-wrapper').first().boundingBox()
    const x = pane.x + pane.width / 2, y = pane.y + pane.height / 2
    await page.mouse.move(x, y); await page.mouse.down()
    await pressUntilMoving(page, '+')
    await page.mouse.move(x - 9, y); await page.mouse.up()
    await page.evaluate(() => window.__realClock())
    const after = await viewerReady(page)
    return [after.zoom === 150 && after.scale === 150, `${after.zoom}%(實際 ${after.scale}%)`]
  } },
  { id: 'viewer-fit-before-moving', group: 'centering', show: 'viewer', what: '按 + 之後圖還沒動到就按 F:回到符合頁面,工具列的百分比跟圖一致', run: async ({ page }) => {
    const a = await viewerReady(page)
    // 兩下是兩個工作(真的按鍵不會擠在同一個工作裡),中間不等畫面:這一刻圖的倍率還是舊的,剛好等於 F 要的。
    // 時鐘放慢 10 倍:機器忙、中間插進一兩格時,動畫也走不到下一個百分比
    await page.evaluate(SLOW_CLOCK)
    await page.evaluate(async (from) => {
      const press = (key) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      press('+')
      await new Promise((done) => { const turn = new MessageChannel(); turn.port1.onmessage = done; turn.port2.postMessage(0) })
      press('f')
      // 產品處理到 F(工具列回到原本的數字、effect 跑過)才還原時鐘:馬上還原的話,中間多畫一格圖就先動了,弄壞也不紅
      const frame = () => new Promise(requestAnimationFrame), shown = () => parseInt(document.querySelector('[role="dialog"] input').value, 10)
      for (let i = 0; i < 300 && shown() !== from; i++) await frame()
      await frame(); await frame()
      window.__realClock()
    }, a.zoom)
    const after = await viewerReady(page)
    return [after.zoom === a.zoom && after.scale === a.zoom, `${a.zoom}% → ${after.zoom}%(實際 ${after.scale}%)`]
  } },
  { id: 'viewer-small-keeps-center', group: 'centering', show: 'viewer', what: '縮小後開詳細資訊(檢視區變窄):畫出來的每一格圖都在中央,停下來也是', run: async ({ page }) => {
    await viewerPress(page, '-')
    const seen = await page.evaluate(async () => {
      const img = document.querySelector('.react-transform-wrapper img'), pane = document.querySelector('.react-transform-wrapper'), from = pane.clientWidth, seen = []
      // 讀的是「這一格畫完」:在一格的開頭排一則訊息,輪到它時這一格的 ResizeObserver 與繪製都過了。按鍵也在一格的開頭,版面就在同一格變
      const painted = (first) => new Promise((done) => requestAnimationFrame(() => { first?.(); const turn = new MessageChannel(); turn.port1.onmessage = done; turn.port2.postMessage(0) }))
      for (let i = 0; i < 40; i++) {
        await painted(i ? undefined : () => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'i', bubbles: true, cancelable: true })))
        const r = img.getBoundingClientRect(), p = pane.getBoundingClientRect()
        seen.push(Math.round((r.left + r.right - p.left - p.right) / 2))
      }
      return { narrower: pane.clientWidth < from, off: seen }
    })
    if (!seen.narrower) throw new InstrumentError('開了詳細資訊,檢視區沒有變窄 —— 情境沒造出來')
    const after = await viewerReady(page)
    return [seen.off.every((x) => Math.abs(x) <= 1) && Math.abs(after.offX) <= 1, `途中最多偏 ${Math.max(...seen.off.map(Math.abs))}px,停下偏 ${after.offX}px`]
  } },
  { id: 'viewer-three-fingers-while-centering', group: 'centering', show: 'viewer', what: '按 + 之後置中動畫還沒走完,三指同時落下(套件停掉動畫、也不當成手勢):走到要的倍率', run: ({ page }) => whileCentering(page, async ({ x, y }) => { await touches(page, [[x - 60, y], [x, y], [x + 60, y]], []) }) },
  { id: 'viewer-zoom-one-update', group: 'zoom-draft', show: 'viewer', what: '縮放時畫面每更新一次,工具列的數字都已經跟圖一致(不先畫舊數字再補一次)', run: async ({ page }) => {
    const send = await ctrlWheel(page)
    await viewerReady(page)
    await page.evaluate(() => {
      const img = document.querySelector('.react-transform-wrapper img'), input = document.querySelector('[role="dialog"] input')
      window.__seen = []
      window.__onCommit = () => window.__seen.push(`${Math.round(img.getBoundingClientRect().width / img.naturalWidth * 100)}/${parseInt(input.value, 10)}`)
    })
    await send(-6.9, 5)
    const seen = await page.evaluate(() => { delete window.__onCommit; return window.__seen })
    const off = seen.filter((t) => t.split('/')[0] !== t.split('/')[1])
    return [new Set(seen).size >= 5 && !off.length, `圖 / 數字:${seen.join('、')}`]
  } },
  { id: 'viewer-zoom-typed', group: 'zoom-draft', show: 'viewer', what: '縮放框打字按 Enter:小數四捨五入(12.5% → 13%)、千分位與整數照讀、讀不懂的還原', run: async ({ page }) => {
    await viewerReady(page)
    const bad = []
    for (const [typed, want] of [['12.5%', '13%'], ['150%', '150%'], ['.', '150%'], ['1,234', '400%'], ['１２．５％', '13%']]) {
      await page.click('[role="dialog"] input'); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type(typed); await page.keyboard.press('Enter')
      const { scale } = await viewerReady(page), shown = await page.locator('[role="dialog"] input').inputValue()
      if (shown !== want || Math.abs(scale - parseInt(want, 10)) > 1) bad.push(`打「${typed}」→ ${shown}(實際 ${scale}%),要 ${want}`)
    }
    return [!bad.length, bad.join('、') || '5 種都對']
  } },
  { id: 'viewer-key-after-pinch', group: 'wheel', show: 'viewer', what: '直式的圖捏大到偏一邊,馬上按 0:停在 100%、回到中央(套件停下後的對齊不蓋掉置中)', run: async ({ page }) => {
    const a = await viewerPress(page, 'ArrowRight') // 直式:縮回 100% 比檢視區窄,置中途中會超出套件算的邊界,它的對齊才會動手
    const after = await pinchInPage(page, Array(10).fill(-6.9), { at: 0.02, thenKey: '0' })
    return [after.zoom === 100 && after.scale === 100 && Math.abs(after.offX) <= 2, `${a.zoom}% → ${after.zoom}%(實際 ${after.scale}%),中心偏 ${after.offX}px`]
  } },
  { id: 'viewer-sideways-while-centering', group: 'wheel', show: 'viewer', what: '放大後按 F,置中動畫還在走就橫滑:之後改視窗大小仍符合頁面', run: async ({ page }) => {
    const a = await viewerReady(page)
    await viewerPress(page, '+', '+', '+')
    await pressUntilMoving(page, 'f')
    await page.evaluate(async () => {
      const img = document.querySelector('.react-transform-wrapper img'), width = () => img.getBoundingClientRect().width, from = width()
      img.dispatchEvent(new WheelEvent('wheel', { deltaX: 24, deltaY: 0, bubbles: true, cancelable: true }))
      // 動畫再走一段才還原時鐘:馬上還原會一格跳到底,「剩下的動畫被當成使用者縮放」就沒有機會發生
      for (let i = 0; i < 300 && Math.abs(width() / from - 1) < 0.04; i++) await new Promise(requestAnimationFrame)
      window.__realClock()
    })
    const fit = await viewerReady(page)
    await page.setViewportSize({ width: 760, height: 620 })
    const after = await viewerReady(page)
    return [fit.zoom === a.zoom && after.zoom < fit.zoom && after.fits, `F ${fit.zoom}% → 視窗變小 ${after.zoom}%,整張可見 ${after.fits}`]
  } },
  { id: 'viewer-ctrl-wheel', group: 'wheel', show: 'viewer', what: '按著 Ctrl 滾滑鼠一格 ≤ 5%(細滾輪的小步、頁面沒收到 Ctrl 鍵時也是)', run: async ({ page }) => {
    const a = await viewerReady(page)
    const send = await ctrlWheel(page)
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, -100); const notch = await viewerReady(page)
    for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -10)
    const fine = await viewerReady(page)
    await page.keyboard.up('Control')
    await send(-100, 1); const unseen = await viewerReady(page)
    const steps = [notch.zoom - a.zoom, fine.zoom - notch.zoom, unseen.zoom - fine.zoom]
    return [steps.every((n) => n > 0 && n <= 5), `一格 +${steps[0]}、小步 5 下 +${steps[1]}、沒收到鍵的一格 +${steps[2]}`]
  } },
  { id: 'viewer-two-finger', group: 'wheel', show: 'viewer', what: '兩指捲動(沒有 Ctrl)照捲動量算:合計 120 ≤ 5%', run: async ({ page }) => {
    const a = await viewerReady(page)
    await ctrlWheel(page)
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -10)
    const up = await viewerReady(page)
    return [up.zoom > a.zoom && up.zoom - a.zoom <= 5, `${a.zoom}% → ${up.zoom}%`]
  } },
  { id: 'viewer-wheel-half', group: 'wheel-half', show: 'viewer', what: '連續滾半格(每下剛好差 1.5%):每一下都算數,不會停在四捨五入的那一格', run: async ({ page }) => {
    await page.setViewportSize({ width: 1040, height: 800 }) // 符合頁面 = 65%:66.5% 與回報的 67% 剛好差半格
    const a = await viewerReady(page)
    await ctrlWheel(page)
    const seen = [a.zoom]
    for (let i = 0; i < 3; i++) {
      await page.mouse.wheel(0, -50)
      await page.waitForTimeout(80) // 固定等待:被驗的情境就是連續滾、每下隔 80 毫秒;等畫面停下來再滾,置中動畫就吃不到下一下、改壞了也不紅
      seen.push((await viewerState(page)).zoom)
    }
    const up = await viewerReady(page)
    return [a.zoom === 65 && up.zoom >= 69 && up.zoom <= 70, `${seen.join(' → ')} → 停在 ${up.zoom}%`]
  } },
  ...motionRows({ id: 'carousel-motion', group: 'carousel-motion', show: 'carousel-button', what: '輪播換張', move: async ({ page }) => traceMove(page, '[data-case] [aria-roledescription="slide"]', 'left', () => page.evaluate(() => window.__api.scrollNext())) }),
  { id: 'carousel-arrow-variant', group: 'carousel-variant', show: 'carousel-variants', what: '照片上的箭頭換 variant:底、圖示、框跟頁面上同一種按鈕一樣', run: async ({ page }) => {
    const seen = await arrowLooks(page)
    const off = ['primary', 'secondary', 'text', 'link'].filter((v) => seen[v].arrows.some((a) => a !== seen[v].plain))
    return [!off.length, off.length ? off.map((v) => `${v}:${seen[v].arrows[0]}(應 ${seen[v].plain})`).join('、') : '四種都一樣']
  } },
  { id: 'carousel-arrow-photo', group: 'carousel-variant', show: 'carousel-variants', control: true, what: '對照:沒換 variant 的照片箭頭仍是深色主題、沒有框', run: async ({ page }) => {
    const { arrows, plain } = (await arrowLooks(page)).tertiary
    return [arrows.every((a) => a !== plain && a.endsWith('框 0px')), arrows[0]]
  } },
  { id: 'carousel-arrows', group: 'carousel', show: 'carousel-button', control: true, what: '對照:焦點在一般按鈕上按 → 換張', run: async ({ page, d }) => {
    await d.focus('[data-t="target"]'); await d.press('ArrowRight')
    const i = await slideIndex(page); return [i === 1, `第 ${i + 1} 張`]
  } },
  { id: 'carousel-combo', group: 'carousel', show: 'carousel-button', what: 'Alt+→ 不接手', run: async ({ page, d }) => {
    await d.focus('[data-t="target"]')
    const eaten = await swallowed(page, { key: 'ArrowRight', altKey: true }); await d.settle()
    const i = await slideIndex(page); return [!eaten && i === 0, `被接手 ${eaten}、第 ${i + 1} 張`]
  } },
  { id: 'carousel-radio', group: 'carousel', show: 'carousel-radio', what: '投影片裡的單選鈕按 → 換選項、不換張', run: async ({ page, d }) => {
    await d.focus('[data-t="target"]'); await d.press('ArrowRight')
    const v = await page.evaluate(() => document.querySelector('input[type=radio]:checked').value); const i = await slideIndex(page)
    return [v === 'ng' && i === 0, `選到 ${v}、第 ${i + 1} 張`]
  } },
  { id: 'carousel-range', group: 'carousel', show: 'carousel-range', what: '原生滑桿按 → 加一、不換張', run: async ({ page, d }) => {
    await d.focus('[data-t="target"]'); await d.press('ArrowRight')
    const v = await page.evaluate(() => document.querySelector('input[type=range]').value); const i = await slideIndex(page)
    return [v === '51' && i === 0, `值 ${v}、第 ${i + 1} 張`]
  } },
  { id: 'carousel-slider', group: 'carousel', show: 'carousel-slider', what: 'DS 滑桿按 → 加一、不換張', run: async ({ page, d }) => {
    await d.focus('[role="slider"]'); await d.press('ArrowRight')
    const v = await page.getAttribute('[role="slider"]', 'aria-valuenow'); const i = await slideIndex(page)
    return [v === '51' && i === 0, `值 ${v}、第 ${i + 1} 張`]
  } },
  { id: 'carousel-menu', group: 'carousel', show: 'carousel-menu', what: '直式輪播裡開的選單按 ↓ 走選單、不換張', run: async ({ page, d }) => {
    await d.focus('[data-t="target"]'); await d.press('Enter')
    const first = await page.evaluate(() => document.activeElement?.textContent)
    await d.press('ArrowDown')
    const second = await page.evaluate(() => document.activeElement?.textContent); const i = await slideIndex(page)
    return [first === '複製' && second === '刪除' && i === 0, `${first} → ${second}、第 ${i + 1} 張`]
  } },
  { id: 'upload-keydown', group: 'upload', show: 'upload-handlers', what: '產品傳 onKeyDown 後 Enter 仍開選檔視窗,兩支都跑', run: async ({ page }) => {
    const opened = await opensPicker(page); const log = await page.evaluate(() => window.__log)
    return [opened && log.includes('keydown'), `開了 ${opened}、產品收到 ${log.join(',')}`]
  } },
  { id: 'upload-drag', group: 'upload', show: 'upload-handlers', what: '產品傳 onDrag* 後拖入仍高亮、拖出仍復原、dragover 仍擋瀏覽器預設', run: async ({ page, d }) => {
    await drag(page, 'dragenter'); await d.settle(); const on = await page.getAttribute(dropzone, 'data-state')
    const prevented = await drag(page, 'dragover')
    await drag(page, 'dragleave'); await d.settle(); const off = await page.getAttribute(dropzone, 'data-state')
    const log = await page.evaluate(() => window.__log)
    return [on === 'drag-over' && off === 'idle' && prevented && ['enter', 'over', 'leave'].every((n) => log.includes(n)), `${on} → ${off}、dragover 擋下 ${prevented}、產品收到 ${log.join(',')}`]
  } },
  { id: 'upload-plain', group: 'upload', show: 'upload', control: true, what: '對照:沒傳處理程式時 Enter 開選檔視窗、拖入高亮', run: async ({ page, d }) => {
    const opened = await opensPicker(page); await drag(page, 'dragenter'); await d.settle(); const on = await page.getAttribute(dropzone, 'data-state')
    return [opened && on === 'drag-over', `開了 ${opened}、${on}`]
  } },
  failedRow('viewer-image-failed', 'viewer-broken', '圖片載入失敗。請下載後檢視。'),
  failedRow('viewer-image-failed-locked', 'viewer-broken-locked', '圖片載入失敗。'),
  { id: 'viewer-thumb-failed', group: 'viewer-failed', show: 'viewer-broken', what: '底部縮圖載入失敗 → 那種檔案的圖示(20)+ 副檔名(10、相距 2、同色)、整組在正中間,樣子跟 PDF 一樣;讀屏名稱有檔名與載入失敗;載得出來的照樣是圖', run: async ({ page }) => {
    const s = await failedNotice(page)
    return [s.thumbs === 'file-imageSVG/圖/file-textPDF' && s.sameThumb && s.look.startsWith('{"icon":[20,20],"gap":2,"center":[0,0,0],"text":["10px","500"],"sameColor":true,') && s.thumbName === '1 / 3:廠區平面圖.svg, 圖片載入失敗。', `${s.thumbs}|${s.look}|同一個樣子 ${s.sameThumb}|${s.thumbName}`]
  } },
  { id: 'viewer-file-icon', group: 'file-icon', show: 'viewer-kinds', what: '沒有預覽圖的檔案:工具列、中間、縮圖列是同一顆那種檔案的圖示;縮圖下面寫副檔名,沒有副檔名的寫「檔」', run: async ({ page }) => {
    const got = []
    for (const [i, [name]] of FILE_KINDS.entries()) {
      await failedNotice(page)
      got.push(await page.evaluate(([iconOf, at, file]) => {
        const dialog = document.querySelector('[role="dialog"]'), icon = eval(iconOf)
        const title = [...dialog.querySelectorAll('div')].find((d) => d.firstElementChild?.matches('svg') && d.textContent === file)
        return [title ? icon(title).replace(file, '') : '工具列沒有檔名', icon(dialog.querySelector('[data-empty] [data-avatar-size]')), icon(dialog.querySelector(`[data-thumb-index="${at}"]`))]
      }, [ICON_OF, i, name]))
      if (i < FILE_KINDS.length - 1) await page.keyboard.press('ArrowRight')
    }
    const wrong = got.map((g, i) => [FILE_KINDS[i], g]).filter(([[, want, label], g]) => g.join() !== [want, want, want + label].join())
    return [got.length === FILE_KINDS.length && !wrong.length, wrong.length ? wrong.map(([[name, want, label], g]) => `${name} 應 ${want} / ${label}:${g.join('/')}`).join('|') : `${got.length} 種都對`]
  } },
  { id: 'file-row-icon', group: 'file-icon', show: 'file-rows', what: '檔案清單沒有縮圖、縮圖載入失敗 → 那種檔案的圖示(28)、不寫檔名第一個字,讀屏名稱照舊是檔名;有縮圖的照樣是圖', run: async ({ page }) => {
    await page.waitForFunction(() => document.querySelectorAll('[data-avatar-size] img').length === 1 && document.querySelector('[data-avatar-size] img').naturalWidth > 0, null, { timeout: 10_000 }).catch(() => { throw new InstrumentError('縮圖一直沒有載完或失敗') })
    const got = await page.evaluate((iconOf) => { const icon = eval(iconOf); return [...document.querySelectorAll('[data-avatar-size]')].map((a) => a.querySelector('img') ? '圖' : `${a.getAttribute('aria-label')}:${icon(a)}:${a.querySelector('svg')?.getBoundingClientRect().width}`) }, ICON_OF)
    const want = [...FILE_KINDS.map(([name, icon]) => `${name}:${icon}:28`), '廠區平面圖.svg:file-image:28', '圖']
    const wrong = want.map((w, i) => [w, got[i]]).filter(([w, g]) => w !== g)
    return [got.length === want.length && !wrong.length, wrong.length ? wrong.map(([w, g]) => `應 ${w}、實得 ${g}`).join('|') : `${got.length} 列都對`]
  } },
  { id: 'viewer-image-recovers', group: 'viewer-failed', show: 'viewer-broken', what: '網路恢復後切走再切回來 → 大圖與縮圖都看得到,讀屏名稱不再說失敗', run: async ({ page }) => {
    await failedNotice(page)
    const restored = 'https://media.example.com/missing/**'
    await page.route(restored, (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="100%" height="100%" fill="#888"/></svg>' }))
    await page.keyboard.press('ArrowRight')
    await viewerReady(page)
    await page.keyboard.press('ArrowLeft')
    const s = await failedNotice(page)
    await page.unroute(restored)
    return [s.broken === 1 && s.thumbs === '圖/圖/file-textPDF' && s.thumbName === '1 / 3:廠區平面圖.svg', JSON.stringify(s)]
  } },
  { id: 'viewer-image-recovers-reshown', group: 'viewer-failed', show: 'viewer-reshown', what: '圖片失敗後整塊換成載入中、再換回來,這時抓得到了 → 自己換成圖', run: async ({ page, d }) => {
    const before = await failedNotice(page)
    await page.evaluate(() => window.__hold(true)); await d.settle(); await page.evaluate(() => window.__hold(false))
    const shown = await page.waitForFunction(() => document.querySelector('.react-transform-wrapper img')?.naturalWidth > 0, null, { timeout: 5_000 }).then(() => true, () => false)
    const after = await failedNotice(page)
    return [before.text.includes('圖片載入失敗') && shown && after.text === '(沒有說明)', `${before.text} → ${after.text}、圖 ${shown ? '看得到' : '沒有出來'}`]
  } },
  { id: 'viewer-thumb-source', group: 'viewer-thumb-source', show: 'viewer-thumb-source', what: '縮圖列有給縮圖就用縮圖(PDF、圖片檔都一樣);沒給、或縮圖載入失敗 → 圖示 + 副檔名,圖片檔也不退回原圖,讀屏不說失敗;中間的大圖照樣用原圖', run: async ({ page }) => {
    const want = ['/96x128/report.svg|1 / 5:驗收報告.pdf', 'file-textPDF|2 / 5:施工規範.pdf', 'file-textPDF|3 / 5:設備清單.pdf', '/96x54/aerial.svg|4 / 5:廠區空拍.svg', 'file-imageSVG|5 / 5:屋頂空拍.svg']
    const got = await strip(page), big = []
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight')
    for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowRight'); await viewerReady(page); big.push(await bigImage(page)) }
    const last = (await strip(page))[4] // 選到的那一張:縮圖又試一次還是壞的,大圖好好的
    return [same(got, want) && /^\/1600x900\/d-/.test(big[0]) && /^\/1600x900\/e-/.test(big[1]) && last === want[4], `${got.join('、')};大圖 ${big.join('、')};選到第 5 張時 ${last}`]
  } },
  { id: 'viewer-thumb-source-recovers', group: 'viewer-thumb-source', show: 'viewer-thumb-source', what: '給的縮圖載入失敗,再選到那一張 → 重新載入', run: async ({ page }) => {
    const before = (await strip(page))[1]
    const restored = 'https://media.example.com/missing/**'
    await page.route(restored, (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="128"><rect width="100%" height="100%" fill="#888"/></svg>' }))
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(() => document.querySelector('[data-thumb-index="1"] img')?.naturalWidth > 0, null, { timeout: 5_000 }).catch(() => {}) // 沒有重新載入 = 下面判紅
    const after = (await strip(page))[1]
    await page.unroute(restored)
    return [after === '/missing/spec.svg|2 / 5:施工規範.pdf', `${before} → ${after}`]
  } },
  { id: 'viewer-thumb-fails-as-selected', group: 'viewer-thumb-source', show: 'blank', what: '縮圖剛好在選到它的同一刻載入失敗 → 照樣重新載入,不留破圖', run: async ({ page }) => {
    // 先後由這裡決定:React 的失敗處理一跑完,同一個事件裡就點那一張
    const hit = await page.evaluate(() => new Promise((done) => {
      const cap = setTimeout(() => stop(false), 10_000)
      const stop = (ok) => { document.removeEventListener('error', aim, true); clearTimeout(cap); done(ok) }
      const aim = (e) => {
        const thumb = e.target.closest?.('[data-thumb-index="1"]')
        if (thumb) e.target.addEventListener('error', () => { thumb.click(); stop(true) }, { once: true })
      }
      document.addEventListener('error', aim, true)
      window.__show('viewer-thumb-once')
    }))
    if (!hit) throw new InstrumentError('第二張縮圖沒有載入失敗,造不出「失敗跟選到同一刻」')
    await page.waitForFunction(() => document.querySelector('[data-thumb-index="1"] img')?.naturalWidth > 0, null, { timeout: 5_000 }).catch(() => {}) // 留著破圖 = 下面判紅
    await page.waitForFunction(() => document.querySelector('.react-transform-wrapper img')?.naturalWidth > 0, null, { timeout: 10_000 }).catch(() => { throw new InstrumentError('中間的大圖沒有載入') })
    const [, thumb] = await strip(page), big = await bigImage(page)
    return [/^\/once-\d+\/b-\d+\.svg\|2 \/ 2:設備立面圖\.svg$/.test(thumb) && big.startsWith('/once-'), `${thumb};大圖 ${big}`]
  } },
  { id: 'viewer-image-failed-next', group: 'viewer-failed', show: 'viewer-broken', control: true, what: '對照:失敗後切到下一張 → 圖片與縮放照常', run: async ({ page }) => {
    await failedNotice(page)
    await page.keyboard.press('ArrowRight')
    const s = await viewerReady(page)
    return [s.title === '設備立面圖.svg' && s.fits && s.zoom === s.scale, JSON.stringify(s)]
  } },
  { id: 'viewer-says-notice', group: 'viewer-announce', show: 'viewer-notices', what: '看不到內容時念畫面上那句說明:載入失敗、不支援的檔案、換檔後還是同一句;各念一次,檔名不重複,字只有一份,元素不換', run: async ({ page }) => {
    // 讀屏只念「播報區已經在、之後才進去」的字 → 記下每次放進播報區的字,跟著播報區一起出現的不算
    await failedNotice(page)
    await page.evaluate(() => {
      window.__said = []
      const say = (at, text) => { if (at?.closest?.('[role="status"]') && text) window.__said.push(text) }
      new MutationObserver((list) => list.forEach((m) => (m.type === 'childList' ? m.addedNodes.forEach((n) => say(m.target, n.textContent)) : say(m.target.parentElement, m.target.data)))).observe(document.body, { childList: true, characterData: true, subtree: true })
    })
    const said = async (keys, name, text) => {
      for (const key of keys.slice(0, -1)) { await page.keyboard.press(key); await viewerReady(page).catch(() => {}) }
      await page.evaluate(() => { window.__said = [] })
      await page.keyboard.press(keys.at(-1))
      // 說明一出現就記下那個元素,念完再看是不是同一個(整塊換掉 → 按在上面的那一下會落空)
      const kept = await page.waitForFunction((t) => [...document.querySelectorAll('[role="dialog"] [data-file-content] *')].find((e) => !e.childElementCount && e.textContent.includes(t)), text, { timeout: 3000 }).catch(() => null)
      await page.waitForFunction((t) => window.__said.some((x) => x.includes(t)), text, { timeout: 3000 }).catch(() => {})
      return page.evaluate(([t, n, el]) => ({
        times: window.__said.filter((x) => x.includes(t)).length,
        names: window.__said.filter((x) => x.includes(n)).length,
        copies: [...document.querySelectorAll('[role="dialog"] *')].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.data.includes(t))).length,
        kept: !!el?.isConnected,
      }), [text, name, kept])
    }
    const got = {
      不支援: await said(['ArrowRight', 'ArrowRight'], '驗收報告.pdf', 'application/pdf'),
      換檔後還是同一句: await said(['ArrowRight'], '驗收附件.pdf', 'application/pdf'),
      載入失敗: await said(['ArrowLeft', 'ArrowLeft', 'ArrowLeft'], '廠區平面圖.svg', '圖片載入失敗'),
    }
    return [Object.values(got).every((m) => m.times === 1 && m.names <= 1 && m.copies === 1 && m.kept), JSON.stringify(got)]
  } },
  { id: 'viewer-says-file', group: 'viewer-announce', show: 'viewer-strip', what: '左右鍵換檔,播報區念第幾個、共幾個與檔名;剛打開時不念(對話框的名字已經有檔名)', run: async ({ page, d }) => {
    const read = () => page.locator(announcer).evaluate((e) => e.textContent)
    await viewerReady(page); const opened = await read()
    await d.press('ArrowRight'); const next = await read(); await d.press('ArrowLeft'); const back = await read()
    return [opened === '' && next === '2 / 2:設備立面圖.svg' && back === '1 / 2:廠區平面圖.svg', JSON.stringify({ opened, next, back })]
  } },
  { id: 'viewer-list-change', group: 'viewer-list', show: 'viewer-list', what: '開著時清單變了:跟著正在看的那個檔;它被拿掉 → 留在同一個位置,是最後一個就往前一個;位置變了才通知', run: async ({ page, d }) => {
    const got = []
    const see = async () => { await d.settle(); got.push(await page.evaluate(() => `${document.querySelector('[role="dialog"] [aria-current]')?.getAttribute('aria-label') ?? '沒有'} 通知${window.__told.splice(0)}`)) }
    for (const next of [null, 'abde', 'bde', 'bd', 'abcd', 'wxyz', 'yx', 'yqs', 'qs']) { if (next) await page.evaluate((x) => window.__list(x), next); await see() }
    await page.evaluate(() => window.__show('viewer-list-held')); await see(); await page.evaluate(() => window.__list('abc')); await see()
    const want = ['3 / 5:c.svg 通知', '3 / 4:d.svg 通知', '2 / 3:d.svg 通知1', '2 / 2:d.svg 通知', '4 / 4:d.svg 通知3', '3 / 4:y.svg 通知2', '1 / 2:y.svg 通知0', '1 / 3:y.svg 通知', '1 / 2:q.svg 通知', '5 / 5:e.svg 通知', '3 / 3:c.svg 通知2']
    return [JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got)]
  } },
  { id: 'viewer-opaque-notice', group: 'viewer-ground', show: 'viewer-broken', what: '看不到內容時,背後頁面換顏色畫面一個像素都不變', run: async ({ page }) => {
    await failedNotice(page)
    return [await opaque(page), '紅底與綠底各拍一次']
  } },
  { id: 'viewer-clear-image', group: 'viewer-ground', show: 'viewer-broken', control: true, what: '對照:看得到圖時,圖片周圍照舊透出背後頁面', run: async ({ page }) => {
    await failedNotice(page)
    await page.keyboard.press('ArrowRight')
    await viewerReady(page)
    return [!(await opaque(page)), '紅底與綠底各拍一次']
  } },
  { id: 'viewer-image-white', group: 'viewer-white', show: 'viewer-strip', what: '圖載入後,大圖與縮圖後面都是白底', run: async ({ page }) => {
    await viewerReady(page)
    await page.waitForFunction(() => { const i = document.querySelector('[role="dialog"] [data-thumb-index] img'); return i?.complete && i.naturalWidth > 0 }, undefined, { timeout: 5000 }).catch(() => { throw new InstrumentError('縮圖沒有載入') })
    await page.waitForTimeout(200) // 固定等待:截圖取色前讓載入後的重畫落地
    const g = await imageGrounds(page)
    return [g.main === '255,255,255,255' && g.thumb === '255,255,255,255', JSON.stringify(g)]
  } },
  { id: 'viewer-pending-clear', group: 'viewer-white', show: 'viewer-loading-two', what: '圖還在載入時,大圖與縮圖後面都不先墊白', run: async ({ page }) => {
    await page.waitForSelector('[role="dialog"] .react-transform-wrapper img', { state: 'attached', timeout: 5000 }).catch(() => { throw new InstrumentError('載入中的圖沒有放進畫面') })
    await page.waitForTimeout(200) // 固定等待:要證明載入中「沒有」先墊白,沒有可等的變化
    const g = await imageGrounds(page)
    return [g.main === '0,0,0,0' && g.thumb === '0,0,0,0', JSON.stringify(g)]
  } },
  { id: 'viewer-press-failed', group: 'viewer-press', show: 'viewer-broken', what: '圖片載入失敗時點旁邊 → 不關', run: async ({ page }) => {
    await failedNotice(page)
    return [await pressBeside(page), '點檢視區左緣']
  } },
  { id: 'viewer-press-unsupported', group: 'viewer-press', show: 'viewer-unsupported', what: '不支援的檔案點旁邊 → 不關', run: async ({ page }) => {
    await failedNotice(page)
    return [await pressBeside(page), '點檢視區左緣']
  } },
  { id: 'viewer-press-loading', group: 'viewer-press', show: 'viewer-loading', control: true, what: '對照:圖片還在載入時檢視區照舊透明,點旁邊會關', run: async ({ page }) => {
    await page.waitForSelector('[role="dialog"] .react-transform-wrapper img', { state: 'attached', timeout: 5000 }).catch(() => { throw new InstrumentError('載入中的圖沒有放進畫面') })
    const clear = !(await opaque(page))
    const closed = !(await pressBeside(page))
    return [clear && closed, `透明 ${clear}、關閉 ${closed}`]
  } },
  { id: 'viewer-press-image', group: 'viewer-press', show: 'viewer-broken', control: true, what: '對照:看得到圖時點旁邊 → 照舊關閉', run: async ({ page }) => {
    await failedNotice(page)
    await page.keyboard.press('ArrowRight')
    await viewerReady(page)
    return [!(await pressBeside(page)), '點檢視區左緣']
  } },
  pressAfterFade('viewer-arrow-after-fade', 'viewer-steps', '箭頭淡出後指標沒動就按 → 換到下一個,檢視器不關'),
  pressAfterFade('viewer-arrow-after-fade-wide', 'viewer-steps-wide', '照片寬到箭頭底下時也一樣'),
  { id: 'viewer-arrow-past-end', group: 'viewer-arrow', show: 'viewer-steps', what: '滑鼠按到最後一個,箭頭收起後同一個位置再按 → 檢視器不關', run: async ({ page }) => {
    await viewerReady(page); await pressNext(page, 3)
    const arrow = await nextArrow(page)
    await page.mouse.down(); await page.mouse.up()
    await page.waitForTimeout(400) // 固定等待:同上
    const open = await page.locator('[role="dialog"]').count() > 0
    return [arrow.opacity === '0' && arrow.pointer === 'none' && open, `箭頭 ${JSON.stringify(arrow)}、檢視器還開著 ${open}`]
  } },
  { id: 'viewer-arrow-faded-wheel', group: 'viewer-arrow', show: 'viewer-steps-wide', what: '箭頭淡出後指標沒動就滾 → 照樣縮放底下的圖', run: async ({ page }) => {
    await viewerReady(page); await pressNext(page, 1); await arrowFaded(page)
    const before = (await viewerState(page)).zoom; await page.mouse.wheel(0, -300); const after = (await viewerReady(page)).zoom
    return [after > before, `${before}% → ${after}%`]
  } },
  { id: 'viewer-arrow-drag-onto', group: 'viewer-arrow', show: 'viewer-steps-wide', what: '箭頭淡出後從圖上按住、拖到箭頭上放開 → 不換檔', run: async ({ page }) => {
    await viewerReady(page); await pressNext(page, 1); const arrow = await page.evaluate(() => { const r = document.querySelector('[aria-label="下一個檔案"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })
    await page.mouse.move(400, 300); await arrowFaded(page)
    await page.mouse.down(); await page.mouse.move(...arrow, { steps: 5 }); await page.mouse.up()
    const { title } = await viewerReady(page)
    return [/二/.test(title), title]
  } },
  { id: 'viewer-arrow-leave', group: 'viewer-arrow', show: 'viewer-steps', control: true, what: '對照:指標離開預覽區,箭頭當場收起、不佔點擊', run: async ({ page }) => {
    await viewerReady(page); await pressNext(page, 1)
    const on = await nextArrow(page); await page.mouse.move(400, 8); await untilSettled(page); const off = await nextArrow(page)
    return [on.opacity === '1' && off.opacity === '0' && off.pointer === 'none', `${JSON.stringify(on)} → ${JSON.stringify(off)}`]
  } },
  ...[['row', '列上', '合約.pdf', []], ['button', '移除鈕上', '合約.pdf', ['ArrowRight']], ['window', '列上、中間切到別的視窗', '合約.pdf', []]].map(([id, where, name, keys]) => ({ id: `upload-held-${id}`, group: 'upload-held', show: 'upload-held', what: `焦點在${where}時整欄停用 → 焦點留在那一列、Delete 不刪;走開後清單不能停`, run: async ({ page, d }) => {
    const at = () => page.evaluate(() => document.activeElement?.getAttribute('data-file-upload-row') ?? document.activeElement?.textContent ?? 'body')
    await d.focus('[data-file-upload-row="a"]'); for (const key of keys) await d.press(key)
    if (id === 'window') await page.evaluate(() => document.activeElement.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    await page.evaluate(() => window.__own({ disabled: true })); await d.settle()
    const held = await at(); await d.press('Delete'); const log = await page.evaluate(() => window.__log.join())
    await d.press('Tab'); const left = await at(), tag = await page.evaluate(() => document.querySelector('[data-file-upload-list]').tagName)
    return [held === 'a' && log === '' && left === '下一步' && tag === 'UL', `焦點 ${held || 'body'}(${name} 是 a)、刪了 ${log || '沒有'}、走到 ${left}、清單 ${tag}`]
  } })),
  ...[['row-gone', '那一列', [{ id: 'b', name: '報價單.pdf' }], 'b,DIV'], ['all-gone', '全部的列', [], ',UL']].map(([id, what, left, want]) => ({ id: `upload-held-${id}`, group: 'upload-held', show: 'upload-held', what: `焦點那一列握著時,產品拿掉${what}、整欄停用、再放回來 → 焦點留在接住它的地方(${id === 'row-gone' ? '下一列' : '拖放區,清單不能停'}),不搶回那一列`, run: async ({ page, d }) => {
    await d.focus('[data-file-upload-row="a"]')
    for (const props of [{ files: left }, { files: left, disabled: true }, { disabled: true }]) { await page.evaluate((p) => window.__own(p), props); await d.settle() }
    const seen = await page.evaluate(() => [document.activeElement.getAttribute('data-file-upload-row') ?? (document.activeElement.matches('[data-file-upload-owner]') ? '' : document.activeElement.tagName), document.querySelector('[data-file-upload-list]')?.tagName ?? '沒有'].join())
    return [seen === want, `焦點,清單 ${seen}`]
  } })),
  // 不是按 ×、從外面被拿掉(別人刪了它):落點是列本身 —— 停在 × 上的話,使用者正要按的 Enter 會刪錯檔
  ...[
    ['row', '焦點在那一列', '報價單', [], ['合約', '驗收單'], '驗收單'],
    ['button', '焦點在那一列的移除鈕', '報價單', ['ArrowRight', 'ArrowRight'], ['合約', '驗收單'], '驗收單'],
    ['last', '拿掉的是最後一列', '驗收單', [], ['合約', '報價單'], '報價單'],
    ['menu', '那一列的 ⋯ 選單開著', '報價單', ['ArrowRight', 'Enter'], ['合約', '驗收單'], '驗收單'],
    ['all', '清單清空', '報價單', [], [], '拖放區'],
    ['readonly', '唯讀(沒有拖放區)、清單清空', '報價單', [], [], '元件外框', 'upload-gone-readonly'],
    ['elsewhere', '焦點在別處', null, [], ['合約', '驗收單'], '上一步'],
  ].map(([id, where, from, keys, left, want, show = 'upload-gone']) => ({ id: `upload-gone-${id}`, group: 'upload-gone', show, control: id === 'elsewhere', what: `檔案從外面被拿掉,${where} → 焦點到${want},再按 Enter 不刪別的檔`, run: async ({ page, d }) => {
    await d.focus(from ? `[data-file-upload-row="${from}"]` : 'button'); for (const key of keys) { await d.press(key); await d.settle() }
    const before = await page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.getAttribute('role') ?? document.activeElement.tagName)
    await page.evaluate((names) => window.__own({ files: names.map((name) => ({ id: name, name: name + '.pdf' })) }), left); await d.settle(); await d.focusStable()
    const at = await page.evaluate(() => { const el = document.activeElement; if (el === document.body) return '頁面'; return el.getAttribute('data-file-upload-row') ?? (el.matches('[data-file-upload-owner]') ? '拖放區' : el.matches('[data-t="files"]') ? '元件外框' : el.textContent.slice(0, 6) || el.tagName) })
    if (at !== '拖放區') await d.press('Enter')
    const removed = await page.evaluate(() => window.__log.join())
    return [at === want && removed === '', `從 ${before} 到 ${at},刪了 ${removed || '沒有'}`]
  } })),
  ...[['dragleave', 'disabled', '離開'], ['drop', 'loading', '放開']].map(([type, prop, how]) => ({ id: `upload-drag-${prop}`, group: 'upload-held', show: 'upload-held', what: `拖著時才變成 ${prop},${how}後恢復 → 外框不亮著`, run: async ({ page, d }) => {
    await drag(page, 'dragenter'); await d.settle(); const on = await page.getAttribute(dropzone, 'data-state')
    await page.evaluate((k) => window.__own({ [k]: true }), prop); await d.settle(); await drag(page, type)
    await page.evaluate(() => window.__own({})); await d.settle(); const off = await page.getAttribute(dropzone, 'data-state')
    return [on === 'drag-over' && off === 'idle', `${on} → ${off}`]
  } })),
  { id: 'file-retry-key', group: 'file-retry', show: 'file-retry', what: '用鍵盤按「重試」變成傳送中 → 焦點留在那顆鈕、看得到、再按不重複送;又失敗可以再按;走開才收', run: async ({ page, d }) => {
    const at = () => page.evaluate(() => { const b = document.activeElement; return b?.tagName === 'BUTTON' ? `${b.getAttribute('aria-label') ?? b.textContent} ${b.getAttribute('aria-disabled') ?? 'false'} ${getComputedStyle(b).opacity}` : 'body' })
    const retry = '重試 合約.pdf'
    await d.focus(`[aria-label="${retry}"]`); await d.press('Enter'); const sent = await at(); await d.press('Enter')
    const once = await page.evaluate(() => window.__log.length)
    await page.evaluate(() => window.__own('error')); await d.settle(); const again = await at()
    await d.press('Enter'); await d.press('Tab'); const left = await at(), gone = await page.locator(`[aria-label="${retry}"]`).count()
    return [sent === `${retry} true 1` && once === 1 && again === `${retry} false 1` && left.startsWith('下一步') && gone === 0, `${sent} → 送了 ${once} 次 → ${again} → ${left}、剩 ${gone} 顆`]
  } },
  { id: 'file-retry-pointer', group: 'file-retry', show: 'file-retry', what: '用滑鼠按「重試」→ 變成傳送中就沒有那顆鈕', run: async ({ page, d }) => {
    await page.locator('[aria-label="重試 合約.pdf"]').click(); await d.settle()
    const sent = await page.evaluate(() => window.__log.length), left = await page.locator('[aria-label="重試 合約.pdf"]').count()
    return [sent === 1 && left === 0, `送了 ${sent} 次、剩 ${left} 顆`]
  } },
  ...[['field', '外層欄位停用'], ['own', '元件自己寫 disabled']].map(([who, what]) => ({ id: `upload-${who}-disabled`, group: 'upload-disabled', show: 'upload-disabled', what: `${what} → 清單沒有移除鈕,下載照舊`, run: async ({ page }) => {
    const names = await page.evaluate((w) => [...document.querySelectorAll(`[data-who="${w}"] [data-file-upload-list] button[aria-label*="合約"]`)].map((b) => b.getAttribute('aria-label')), who)
    return [same(names, ['下載 合約.pdf']), names.join('、')]
  } })),
]

/** 每個突變 = 把一個根因還原成修前 */
const VIEWER = 'components/FileViewer/file-viewer.tsx'
const IMAGE = 'components/FileViewer/image-renderer.tsx'
const FILE_ICON = 'lib/file-type-icon.ts'
const CAROUSEL = 'components/Carousel/carousel.tsx'
const UPLOAD = 'components/FileUpload/file-upload.tsx'
const FILE_ITEM = 'components/FileItem/file-item.tsx'
const CHART = 'components/Chart/chart.tsx'
/** 修前(BL-1240):不聽套件的通知,動畫何時結束用猜的 —— 固定 280 毫秒後才解除,這之間滾的、拖的都不回報,被停掉的也不接著走完 */
const guessCenteringEnd = (s) => replaceOnce(s, /void api\.centerView\(scale, 200\)\.then\(\(\) => \{/, 'api.centerView(scale, 200); void new Promise<void>((done) => { window.setTimeout(done, 280) }).then(() => {\n if (centeringRef.current === run) centeringRef.current = null\n return\n')
const MEDIA_MUTANTS = [
  { id: 'chart-fixed-ratio', group: 'chart-ratio', what: '圖表寫死 16:9(0.1.0-beta.167)', file: CHART, red: ['chart-fills', 'chart-own-height'],
    apply: (src) => replaceOnce(src, /aspect-\[var\(--chart-ratio,16\/9\)\] w-\[var\(--chart-width,auto\)\]/, 'aspect-video') },
  { id: 'chart-ratio-only', group: 'chart-ratio', what: '只換比例、不撐寬', file: CHART, red: ['chart-fills', 'chart-own-height'],
    apply: (src) => replaceOnce(src, / w-\[var\(--chart-width,auto\)\]/, '') },
  { id: 'chart-full-height', group: 'chart-ratio', what: '在比例框裡寫死滿高', file: CHART, red: ['chart-own-ratio', 'chart-own-height'],
    apply: (src) => replaceOnce(src, /(?<=:\[--chart-width:100%\])/, ' [[data-ds-aspect-ratio]>&]:h-full') },
  { id: 'chart-ratio-inherits', group: 'chart-ratio', what: '比例變數往下傳給裡面的圖表', file: CHART, red: ['chart-nested'],
    apply: (src) => replaceOnce(src, /'\[--chart-ratio:initial\] \[--chart-width:initial\]',/, '') },
  { id: 'chart-any-depth', group: 'chart-ratio', what: '隔幾層都跟著比例框', file: CHART, red: ['chart-alone', 'chart-nested'],
    apply: (src) => src.replaceAll('[[data-ds-aspect-ratio]>&]', '[[data-ds-aspect-ratio]_&]') },
  { id: 'chart-axis-package-grey', group: 'chart-axis', what: '座標軸的字留著套件自己的灰(0.1.0-beta.167)', file: CHART, red: ['chart-axis-text', 'chart-label-text', 'chart-axis-title'],
    apply: (src) => src.replaceAll(/(?<=['\s])chart-recharts(?=['\s])/g, 'chart-recharts-off') },
  { id: 'chart-axis-by-attribute', group: 'chart-axis', what: '認 fill 屬性、不看 style(產品用 style 給的色被蓋掉)', file: CHART, red: ['chart-axis-text'],
    apply: (src) => src.replaceAll(/(?<=['\s])chart-recharts(?=['\s])/g, 'chart-recharts [&_.recharts-cartesian-axis-tick-value:not([fill^=rgb])>tspan]:fill-fg-secondary') },
  { id: 'chart-axis-over-product', group: 'chart-axis', what: '連產品自己給的顏色也蓋掉', file: CHART, red: ['chart-axis-text', 'chart-label-text', 'chart-axis-title'],
    apply: (src) => src.replaceAll(/(?<=['\s])chart-recharts(?=['\s])/g, 'chart-recharts [&_tspan]:fill-fg-secondary') },
  { id: 'chart-axis-over-class', group: 'chart-axis', what: '優先度跟產品的 class 一樣高:產品用 class 給的色被蓋掉', file: CHART, red: ['chart-axis-text', 'chart-label-text', 'chart-axis-title'],
    apply: (src) => src.replaceAll(':where(.chart-recharts)', '.chart-recharts') },
  { id: 'chart-label-package-grey', group: 'chart-axis', what: '軸標題、參考線、雷達外圈的字留著套件自己的灰(修前)', file: CHART, red: ['chart-label-text', 'chart-axis-title'],
    apply: (src) => src.replaceAll(/(?<=['\s])chart-recharts(?=['\s])/g, 'chart-recharts [&_.recharts-label>tspan]:!fill-[#808080] [&_.recharts-polar-angle-axis-tick-value>tspan]:!fill-[#808080]') },
  { id: 'chart-axis-title-unmarked', group: 'chart-axis', what: '軸標題沒做記號(跟刻度同一個顏色)', file: CHART, red: ['chart-label-text', 'chart-axis-title'],
    apply: (s) => replaceOnce(s, /mark\(chart, \[\]\) as T/, 'chart') },
  { id: 'chart-axis-title-all-labels', group: 'chart-axis', what: '參考線、圓環中央的字也一起變', file: CHART, red: ['chart-label-text', 'chart-axis-title'],
    apply: (s) => s.replaceAll(/\[data-axis-title~=\w+\]/g, '.recharts-label') },
  { id: 'chart-axis-title-bigger', group: 'chart-axis', what: '軸標題比刻度大一級', file: CHART, red: ['chart-axis-title'],
    apply: (s) => replaceOnce(s, /\{ font-weight: 500 \}/, '{ font-weight: 500; font-size: 14px }') },
  { id: 'chart-axis-title-over-fill', group: 'chart-axis', what: '產品給標題的顏色被蓋掉', file: CHART, red: ['chart-label-text', 'chart-axis-title'],
    apply: (s) => replaceOnce(s, /\[data-axis-title~=fill\]/, '[data-axis-title]') },
  { id: 'chart-axis-title-over-product', group: 'chart-axis', what: '產品給的字重被蓋掉', file: CHART, red: ['chart-axis-title'],
    apply: (s) => replaceOnce(s, /:where\(\.chart-recharts \[data-axis-title~=weight\]\)/, '.chart-recharts [data-axis-title]') },
  { id: 'chart-data-label-one-color', group: 'chart-data-label', what: '資料標籤不分在不在色塊上,一律主要文字色', file: CHART, red: ['chart-data-label'],
    apply: (s) => replaceOnce(s, /label\.fill === ON_SHAPE \? /, 'false ? ') },
  { id: 'chart-data-label-yellow-white', group: 'chart-data-label', what: '黃色長條上也用白字', file: CHART, red: ['chart-data-label'],
    apply: (s) => replaceOnce(s, /'chart-4': 'yellow'/, "'chart-4': 'blue'") },
  { id: 'chart-data-label-series-color', group: 'chart-data-label', what: '逐條換色時字仍配系列色', file: CHART, red: ['chart-data-label'],
    apply: (s) => replaceOnce(s, /shapeColors\.set\(index, entry\.fill\)/, 'shapeColors.delete(index)') },
  { id: 'chart-tooltip-dot-no-cell', group: 'chart-tooltip-dot', what: '色點不看 Cell(0.1.0-beta.167)', file: CHART, red: ['chart-tooltip-dot'],
    apply: (s) => replaceOnce(s, /cells\.push\(node\.props\)/, 'void 0') },
  { id: 'chart-tooltip-dot-hollow', group: 'chart-tooltip-dot', what: '空心的色點照 fill,看不見(0.1.0-beta.167)', file: CHART, red: ['chart-tooltip-dot'],
    apply: (s) => replaceOnce(s, /\/\^\(no\|tr\)\/\.test\(fill!\)/, 'false') },
  { id: 'chart-tooltip-dot-pattern', group: 'chart-tooltip-dot', what: '花紋直接當色點的底色,看不見', file: CHART, red: ['chart-tooltip-dot'],
    apply: (s) => replaceOnce(s, /\/\^url\/\.test\(fill!\)/, 'false') },
  { id: 'chart-tooltip-dot-merged-category', group: 'chart-tooltip-dot', what: '同名的類別只留一個時,拿第幾格當第幾個 Cell(指到別條的顏色)', file: CHART, red: ['chart-tooltip-dot'],
    apply: (s) => replaceOnce(s, /axis\?\.allowDuplicatedCategory !== false && /, '') },
  { id: 'chart-band-outlined', group: 'chart-cursor', what: '帶也描邊(0.1.0-beta.167:套件升到帶上同時有 fill 與 stroke 之後,線那條規則連帶也套到)', red: ['chart-cursor'],
    css: '.chart-recharts .recharts-tooltip-cursor[stroke="#ccc"] { stroke: var(--border); }' },
  { id: 'chart-line-taken-for-band', group: 'chart-cursor', what: '有 fill 就當成帶、不描邊(線也有 fill,整條不見)', red: ['chart-cursor'],
    css: '.chart-recharts .recharts-tooltip-cursor[fill="#ccc"] { stroke: none; }' },
  { id: 'chart-tooltip-title-words-only', group: 'chart-tooltip-title', what: '只有字串才當橫軸的值(0.1.0-beta.167)', file: CHART, red: ['chart-tooltip-title'],
    apply: (s) => replaceOnce(s, /label == null \|\| isRowNumber(?=\n)/, "typeof label !== 'string'") },
  { id: 'chart-tooltip-title-row-number', group: 'chart-tooltip-title', what: '軸沒寫 dataKey,標題寫成第幾筆', file: CHART, red: ['chart-tooltip-title'],
    apply: (s) => replaceOnce(s, / \|\| isRowNumber(?=\n)/, '') },
  { id: 'chart-tooltip-title-any-number', group: 'chart-tooltip-title', what: '值剛好等於第幾筆就當成不是資料,不看軸有沒有寫 dataKey', file: CHART, red: ['chart-tooltip-title'],
    apply: (s) => replaceOnce(s, / && !axis(?=\n)/, '') },
  { id: 'chart-tooltip-title-own-chart', group: 'chart-tooltip-title', what: '看不到軸就當成不是資料:圖表包成自己的元件,時間戳寫成系列名', file: CHART, red: ['chart-tooltip-title'],
    apply: (s) => replaceOnce(s, /label === Number\(activeIndex\)(?= && layout)/, "typeof label === 'number'") },
  { id: 'chart-tooltip-title-zero-lost', group: 'chart-tooltip-title', what: '0 當成沒有標題', file: CHART, red: ['chart-tooltip-title'],
    apply: (s) => replaceOnce(s, /\(title == null \|\| title === ''\)/, '!title') },
  { id: 'chart-tooltip-stays', group: 'chart-tooltip-data', what: '換資料後不重算停在哪一格(0.1.0-beta.167)', file: CHART, red: ['chart-tooltip-follows-data'],
    apply: (s) => replaceOnce(s, /sendMouse\(mouse, true\)(?=\n {4}\/\/ 等這一輪)/, 'return') },
  { id: 'chart-tooltip-item-stays', group: 'chart-tooltip-data', what: '滑鼠底下那一塊被換掉時不替它送「離開」,提示一直寫拿掉的那一塊(0.1.0-beta.167)', file: CHART, red: ['chart-tooltip-item-data'],
    apply: (s) => replaceOnce(s, /\n {6}sendMouse\(mouse, false\)/, '') },
  { id: 'chart-tooltip-item-once', group: 'chart-tooltip-data', what: '滑鼠真的動了才記底下是哪一塊,圖自己移到滑鼠底下的不記', file: CHART, red: ['chart-tooltip-item-data'],
    apply: (s) => replaceOnce(s, /host\[on\]\('mouseover', over/, "host[on]('mousemove', over") },
  { id: 'chart-tooltip-item-again', group: 'chart-tooltip-data', what: '底下還是另一塊也再送一次「進來」,跟瀏覽器自己送的疊在一起', file: CHART, red: ['chart-tooltip-store'],
    apply: (s) => replaceOnce(s, / \|\| mouse\.on(?= \|\| mouse\.last === mouse\.left\))([^]*?sendMouse\(mouse, false\)\n {6}sendMouse\(mouse, true)\)/, '$1, true)') },
  { id: 'chart-tooltip-item-any', group: 'chart-tooltip-data', what: '底下一變成空白就替它離開再進來,不看原本是不是停在那一塊上(折線的圓點也算)', file: CHART, red: ['chart-tooltip-store'],
    apply: (s) => replaceOnce(s, /!was \|\| was\.isConnected \|\| /, '') },
  { id: 'chart-tooltip-item-ring', group: 'chart-tooltip-data', what: '環形長條的底色也算「那一塊」,底下剩別圈的底色時不收提示', file: CHART, red: ['chart-tooltip-item-data'],
    apply: (s) => replaceOnce(s, /\[class\$=pie-sector\],\[class\*=bar-sector\]/, '[class$=pie-sector],[class*=-sector]') },
  { id: 'chart-tooltip-item-classed', group: 'chart-tooltip-data', what: '環形長條只看類別的結尾,資料帶 `className` 的認不出來', file: CHART, red: ['chart-tooltip-item-data'],
    apply: (s) => replaceOnce(s, /\[class\*=bar-sector\]/, '[class$=bar-sector]') },
  { id: 'chart-tooltip-item-flow', group: 'chart-tooltip-data', what: '桑基圖的方塊與連線不算「那一塊」,拿掉了提示還在', file: CHART, red: ['chart-tooltip-item-data'],
    apply: (s) => replaceOnce(s, /,\[class\*=sankey-\]/, '') },
  { id: 'chart-tooltip-own-data-missed', group: 'chart-tooltip-data', what: '只看圖表自己的資料,不看每條線的資料、座標軸的範圍、包成自己的元件的', file: CHART, red: ['chart-tooltip-follows-data'],
    apply: (s) => replaceOnce(s, /sameContent\(was, chart\)/, '(was as any)?.props?.data === (chart as any)?.props?.data') },
  { id: 'chart-tooltip-keys-ignored', group: 'chart-tooltip-keys', what: '滑鼠停著時按左右鍵沒反應(0.1.0-beta.167)', file: CHART, red: ['chart-tooltip-keys', 'chart-tooltip-keys-item', 'chart-tooltip-keys-only'],
    apply: (s) => replaceOnce(s, /real\(byKey\)/, 'real(onKeyDown)') },
  { id: 'chart-tooltip-keys-lost-at-end', group: 'chart-tooltip-keys', what: '在頭上再按 ←,提示不見', file: CHART, red: ['chart-tooltip-keys', 'chart-tooltip-keys-item'],
    apply: (s) => replaceOnce(s, /\n {4}if \(!shown\) [^\n]*/, '') },
  { id: 'chart-tooltip-keys-back-to-mouse', group: 'chart-tooltip-keys', what: '按完換資料,提示自己跳回滑鼠那一格', file: CHART, red: ['chart-tooltip-keys'],
    apply: (s) => replaceOnce(s, / && mouse\.last !== mouse\.left/, '') },
  { id: 'chart-tooltip-keys-tell-leave', group: 'chart-tooltip-keys', what: '替滑鼠送的「離開」也交給產品的 onMouseLeave', file: CHART, red: ['chart-tooltip-keys'],
    apply: (s) => replaceOnce(s, /onMouseLeave: real\((onMouseLeave)\)/, 'onMouseLeave: $1') },
  { id: 'chart-tooltip-keys-once', group: 'chart-tooltip-keys', what: '按過一次就忘掉滑鼠的位置,換資料後再按沒反應', file: CHART, red: ['chart-tooltip-keys', 'chart-tooltip-keys-item', 'chart-tooltip-keys-touch'],
    apply: (s) => replaceOnce(s, /\n {4}mouse\.left = shown && mouse\.last/, '\n    mouse.left = null; if (shown) mouse.last = undefined') },
  { id: 'chart-tooltip-keys-item-stuck', group: 'chart-tooltip-keys', what: '按過鍵之後滑鼠再動,不替它送「進來」給底下那一塊', file: CHART, red: ['chart-tooltip-keys-item'],
    apply: (s) => replaceOnce(s, /; if \(back\) sendMouse\(mouse, true, true\)/, '') },
  { id: 'chart-tooltip-keys-plot-only', group: 'chart-tooltip-keys', what: '「進來」只送到圖表那一層', file: CHART, red: ['chart-tooltip-keys-item'],
    apply: (s) => replaceOnce(s, /piece \? document\.elementFromPoint\?\.\(clientX, clientY\) : /, '') },
  { id: 'chart-tooltip-keys-stop-early', group: 'chart-tooltip-keys', what: '自己送的在圖表那一層就停掉傳遞,底下那一塊收不到', file: CHART, red: ['chart-tooltip-keys-item'],
    apply: (s) => replaceOnce(replaceOnce(s, /else if \(e\.currentTarget === ref\.current\) (?=e\.stop)/, 'else '), /onMouseEnter \|\| onMouseLeave \?/, 'chart ?') },
  { id: 'chart-keyboard-mark-stays', group: 'chart-tooltip-keys', what: '鍵盤停著換資料,標線留在按鍵那一刻的位置(0.1.0-beta.167)', file: CHART, red: ['chart-keyboard-data', 'chart-tooltip-keys-touch'],
    apply: (s) => replaceOnce(s, /if \(!tip\) return/, 'return') },
  { id: 'chart-keyboard-one-way', group: 'chart-tooltip-keys', what: '一律先左再右,不管左邊那一步有沒有走成', file: CHART, red: ['chart-keyboard-data', 'chart-tooltip-keys-touch'],
    apply: (s) => replaceOnce(s, /if \(press\(tip, 'Left'\)\) (?=press\(tip, 'Right'\)\n)/, "if (press(tip, 'Left') || true) ") },
  { id: 'chart-keyboard-late-step', group: 'chart-tooltip-keys', what: '圖表把按鍵延後時,沒走成的那一步不取消,換完資料自己多走一格', file: CHART, red: ['chart-keyboard-data'],
    apply: (s) => replaceOnce(s, /\n {8}press\(tip, ''\)/, '') },
  { id: 'chart-keyboard-reopens', group: 'chart-tooltip-keys', what: '不看提示有沒有開著就走那兩步', file: CHART, red: ['chart-keyboard-data'],
    apply: (s) => replaceOnce(s, /(?<=const tip = )shownTip\(ref\.current\)/, "ref.current?.querySelector('.recharts-tooltip-wrapper')") },
  { id: 'chart-tooltip-keys-touch-stale', group: 'chart-tooltip-keys', what: '手指點開的當成已經交給鍵盤,換資料後不照滑鼠的位置重算', file: CHART, red: ['chart-tooltip-keys-touch'],
    apply: (s) => replaceOnce(s, /\n {8}if \(mouse\.last\) sendMouse\([^\n]*/, '') },
  { id: 'chart-tooltip-keys-shortcut', group: 'chart-tooltip-keys', what: '不分有沒有按著 Alt、Ctrl、⌘', file: CHART, red: ['chart-tooltip-keys-only'],
    apply: (s) => replaceOnce(s, /hasModifier\(e\) \|\| /, '') },
  { id: 'chart-tooltip-keys-surface-only', group: 'chart-tooltip-keys', what: '焦點在圖裡那一塊上時,按鍵不算', file: CHART, red: ['chart-tooltip-keys-item'],
    apply: (s) => replaceOnce(s, /hasModifier\(e\)/, '!e.defaultPrevented') },
  { id: 'chart-keyboard-without-focus', group: 'chart-tooltip-keys', what: '焦點不在圖上也替鍵盤走那兩步', file: CHART, red: ['chart-tooltip-keys-only'],
    apply: (s) => replaceOnce(s, /\n {2}if \(!tip\.closest\([^\n]*/, '') },
  { id: 'chart-keyboard-real-names', group: 'chart-tooltip-keys', what: '替鍵盤走的那兩步用新的鍵名,產品自己聽原生事件的當成使用者按的', file: CHART, red: ['chart-keyboard-data'],
    apply: (s) => replaceOnce(s, /\.\.\.OWN, key \}/, "...OWN, key: 'Arrow' + key }") },
  { id: 'chart-tooltip-tells-product', group: 'chart-tooltip-heard', what: '補送的是「移動」,產品的 onMouseMove 收得到', file: CHART, red: ['chart-tooltip-move-is-real'],
    apply: (s) => replaceOnce(replaceOnce(s, /\(enter \? around : plot\)(?=\?\.dispatchEvent)/, 'plot'), /MouseEvent\('mouseout'/, "MouseEvent('mousemove'") },
  { id: 'chart-tooltip-tells-enter', group: 'chart-tooltip-heard', what: '補送的那一次也交給圖表的 onMouseEnter', file: CHART, red: ['chart-tooltip-move-is-real'],
    apply: (s) => replaceOnce(s, /if \(e\.detail >= 0\) (?=heard)/, 'if (e.detail >= 0 || e.currentTarget !== ref.current) ') },
  { id: 'chart-enter-two-args', group: 'chart-tooltip-heard', what: '只轉給產品兩個參數(修前)', file: CHART, red: ['chart-enter-all-args'],
    apply: (s) => replaceOnce(s, /heard\?\.\(\.\.\.args\)/, 'heard?.(args[0], args[1])') },
  { id: 'chart-tooltip-bubbles-out', group: 'chart-tooltip-heard', what: '補送的那一次傳到圖表外框', file: CHART, red: ['chart-tooltip-move-is-real'],
    apply: (s) => replaceOnce(s, /\n {4}else if \(e\.currentTarget === ref\.current\) e\.stopPropagation\(\)/, '\n    else if (e.currentTarget === ref.current) heard?.(...args)') },
  { id: 'chart-tooltip-stops-real-leave', group: 'chart-tooltip-heard', what: '使用者真的移出的那一次也擋在圖表裡', file: CHART, red: ['chart-tooltip-leave-heard'],
    apply: (s) => replaceOnce(s, /if \(e\.detail >= 0\) (heard\?\.\(\.\.\.args\))\n {4}else if \(e\.currentTarget === ref\.current\) /, 'if (e.detail >= 0) $1\n    if (e.currentTarget === ref.current) ') },
  { id: 'chart-tooltip-every-redraw', group: 'chart-tooltip-heard', what: '每次重畫都補送,不比內容', file: CHART, red: ['chart-tooltip-move-is-real'],
    apply: (s) => replaceOnce(s, /if \(sameContent\(was, chart\)\) return\n/, '\n') },
  { id: 'chart-tooltip-back-after-leave', group: 'chart-tooltip-closed', what: '滑鼠離開後還記著最後的位置', file: CHART, red: ['chart-tooltip-stays-closed'],
    apply: (s) => replaceOnce(s, /\n {6}host\[on\]\('mouseleave', drop\)/, '') },
  { id: 'chart-tooltip-back-after-tap', group: 'chart-tooltip-closed', what: '手指碰別的地方之後還記著點過的位置', file: CHART, red: ['chart-tooltip-stays-closed'],
    apply: (s) => replaceOnce(s, /(\n {6}document\[on\]\('pointer(down|move)', drop, true\)){2}/, '') },
  { id: 'viewer-steals-combos', group: 'viewer', what: 'FileViewer 不看修飾鍵', file: VIEWER, red: ['viewer-combo'],
    apply: (s) => replaceOnce(s, /if \(hasModifier\(e\)\) return\n/, '\n') },
  { id: 'viewer-forgets-manual', group: 'viewer', what: '只有滾輪 / 捏合 / 雙擊算手動縮放', file: IMAGE, red: ['viewer-key-zoom-info', 'viewer-fast-zoom-info', 'viewer-zero-resize'],
    apply: (s) => replaceOnce(s, /if \(zoom !== emittedZoomRef\.current\) lastFitModeRef\.current = 'manual'/, '') },
  { id: 'viewer-replays-fit', group: 'viewer', what: '換檔後把上一個檔的 fit 指令再跑一次', file: IMAGE, red: ['viewer-fit-width-next'],
    apply: (s) => replaceOnce(s, / \|\| handledFitRef\.current === fitRequest\) return/, ') return') },
  { id: 'viewer-wheel-coarse', group: 'wheel', what: '滾輪步進當成每格 3%(套件其實會乘上捲動量)', file: IMAGE, red: ['viewer-wheel', 'viewer-ctrl-wheel', 'viewer-two-finger'],
    apply: (s) => replaceOnce(s, /(?<=WHEEL_STEP = )0\.0003/, '0.03') },
  { id: 'viewer-pinch-as-wheel', group: 'wheel', what: '捏合照滾輪的步進算(幾乎不動)', file: IMAGE, red: ['viewer-pinch', 'viewer-pinch-busy'],
    apply: (s) => replaceOnce(s, /pinch \? PINCH_STEP : WHEEL_STEP/, 'WHEEL_STEP') },
  { id: 'viewer-recenters-own-report', group: 'wheel', what: '自己回報的百分比又當成使用者在工具列改的', file: IMAGE, red: ['viewer-pinch-busy'],
    apply: (s) => replaceOnce(s, / \|\| fromGesture\) return/, ') return') },
  { id: 'viewer-drops-unrendered-report', group: 'wheel', what: '還沒畫出來的回報不算,只跟畫面上的百分比比', file: IMAGE, red: ['viewer-pinch-same-frame'],
    apply: (s) => replaceOnce(s, /nextZoom !== \(reported && reported !== handledGestureRef\.current \? reported\.zoom : zoom\)/, 'nextZoom !== zoom') },
  ...[['centering', ['viewer-drag-while-centering', 'viewer-press-while-centering', 'viewer-touch-while-centering', 'viewer-touch-pinch-while-centering', 'viewer-shorter-while-fitting', 'viewer-info-while-switching', 'viewer-three-fingers-while-centering']], ['wheel', ['viewer-pinch-while-centering', 'viewer-key-after-pinch']], ['viewer', ['viewer-fast-zoom-info']]].map(([group, red]) => ({
    id: `viewer-guesses-centering-end-${group}`, group, what: '置中動畫何時結束用猜的(固定 280 毫秒)', file: IMAGE, red,
    apply: guessCenteringEnd })),
  { id: 'viewer-trusts-passing-scale', group: 'centering', what: '置中動畫經過的倍率剛好等於新的數字,就當成已經到了', file: IMAGE, red: ['viewer-fit-before-moving'],
    apply: (s) => replaceOnce(s, /centeringRef\.current\?\.scale \?\? api\.state\.scale/, 'api.state.scale') },
  { id: 'viewer-moves-next-frame', group: 'centering', what: '檢視區變大小時排到下一格才搬圖(讀到套件搬了一半的位置)', file: IMAGE, red: ['viewer-small-keeps-center'],
    apply: (s) => replaceOnce(s, /api\.setTransform\(api\.state\.positionX \+ \(w - prevW\) \/ 2, api\.state\.positionY \+ \(h - prevH\) \/ 2, api\.state\.scale, 0\)/,
      'const dw = w - prevW, dh = h - prevH\n requestAnimationFrame(() => { api.setTransform(api.state.positionX + dw / 2, api.state.positionY + dh / 2, api.state.scale, 0) })') },
  { id: 'viewer-takes-back-the-picture', group: 'centering', what: '使用者動手停掉的置中又自己走完', file: IMAGE, red: ['viewer-drag-while-centering', 'viewer-press-while-centering', 'viewer-touch-while-centering', 'viewer-touch-pinch-while-centering'],
    apply: (s) => replaceOnce(s, /if \(lib\.isPanning \|\| lib\.isPinching \|\| lib\.wheelAnimationTimer\)/, 'if (false)') },
  { id: 'viewer-leaves-halfway', group: 'centering', what: '版面變了被套件停掉的置中沒有接著走完', file: IMAGE, red: ['viewer-shorter-while-fitting', 'viewer-info-while-switching', 'viewer-three-fingers-while-centering'],
    apply: (s) => replaceOnce(s, /\n\s*else centerOn\(scale\)/, '') },
  { id: 'viewer-leaves-halfway-info', group: 'viewer', what: '同上,開詳細資訊那一列', file: IMAGE, red: ['viewer-fast-zoom-info'],
    apply: (s) => replaceOnce(s, /\n\s*else centerOn\(scale\)/, '') },
  { id: 'viewer-release-drops-centering', group: 'centering', what: '放開滑鼠時被套件丟掉的置中沒有接著走完', file: IMAGE, red: ['viewer-plus-while-held'],
    apply: (s) => replaceOnce(s, /onPanningStop=\{[^\n]*\}\n/, '\n') },
  { id: 'viewer-draft-by-effect', group: 'zoom-draft', what: '縮放比例的草稿改回用 effect 抄', file: VIEWER, red: ['viewer-zoom-one-update'],
    apply: (s) => replaceOnce(s, /if \(draftOf !== shown\) \{ setDraftOf\(shown\); setDraft\(shown\) \}/, 'React.useEffect(() => { setDraftOf(shown); setDraft(shown) }, [shown])') },
  { id: 'viewer-zoom-drops-dot', group: 'zoom-draft', what: '縮放框把小數點丟掉再讀(修前:12.5% 變成 125%)', file: VIEWER, red: ['viewer-zoom-typed'],
    apply: (s) => replaceOnce(s, /replace\(\/\[\^0-9\.\]\/g, ''\)/, "replace(/[^0-9]/g, '')") },
  { id: 'viewer-zoom-half-width-only', group: 'zoom-draft', what: '縮放框不認全形(「１２．５％」被丟掉、還原成原本的)', file: VIEWER, red: ['viewer-zoom-typed'],
    apply: (s) => replaceOnce(s, /toHalfWidth\(draft\)/, 'draft') },
  { id: 'viewer-sideways-frees-centering', group: 'wheel', what: '橫滑也當成停掉了置中', file: IMAGE, red: ['viewer-sideways-while-centering'],
    apply: (s) => replaceOnce(s, /(?=const pinch = e\.ctrlKey)/, 'centeringRef.current = null\n') },
  { id: 'viewer-leaves-halfway-wheel', group: 'wheel', what: '滾輪停下後套件自己的對齊蓋掉置中,沒有接著走完', file: IMAGE, red: ['viewer-key-after-pinch'],
    apply: (s) => replaceOnce(s, /\n\s*else centerOn\(scale\)/, '') },
  { id: 'viewer-held-ctrl-as-pinch', group: 'wheel', what: '不看鍵盤有沒有真的按著 Ctrl', file: IMAGE, red: ['viewer-ctrl-wheel'],
    apply: (s) => replaceOnce(s, / && !ctrlHeld/, '') },
  { id: 'viewer-notch-as-pinch', group: 'wheel', what: '一下的量再大也當捏合', file: IMAGE, red: ['viewer-ctrl-wheel'],
    apply: (s) => replaceOnce(s, / && Math\.hypot\(e\.deltaX, e\.deltaY\) < 50/, '') },
  // 三道一起拿掉才會卡住:自己的回報不置中、半個百分比算到了、置中期間滾的照算,各自都擋得住這條路
  { id: 'viewer-recenters-rounded', group: 'wheel-half', what: '停在半個百分比時又置中到四捨五入的倍率,置中期間滾的不算', file: IMAGE, red: ['viewer-wheel-half'],
    apply: (s) => [
      [/ \|\| fromGesture\) return/, ') return'],
      [/if \(Math\.round\(currentScale \* 100\) === zoom\) return/, 'if (Math.abs(currentScale - zoom / 100) < 0.005) return'],
    ].reduce((code, [from, to]) => replaceOnce(code, from, to), guessCenteringEnd(s)) },
  { id: 'carousel-outside-keeps-room', group: 'carousel-outside', what: '只有一張時外側仍讓位', file: CAROUSEL, red: ['carousel-outside-one', 'carousel-outside-one-vertical'],
    apply: (s) => replaceOnce(s, / && scrollSnaps\.length !== 1 && \(orientation/, ' && (orientation') },
  { id: 'carousel-outside-keeps-arrows', group: 'carousel-outside', what: '只有一張時外側兩顆箭頭還在', file: CAROUSEL, red: ['carousel-outside-one', 'carousel-outside-one-vertical'],
    apply: (s) => s.replaceAll('outside && scrollSnaps.length === 1 && HIDE_AT_END_UNLESS_KEYBOARD,', '') },
  { id: 'carousel-dark-every-variant', group: 'carousel-variant', what: '不管哪一種 variant,照片上的箭頭都換成深色主題', file: CAROUSEL, red: ['carousel-arrow-variant'],
    apply: (s) => replaceOnce(s, /!outside && variant === 'tertiary' \? 'dark'/, "!outside ? 'dark'") },
  { id: 'carousel-ignores-motion', group: 'carousel-motion', what: '輪播不看減少動態', file: CAROUSEL, red: ['carousel-motion'],
    apply: (s) => replaceOnce(s, /, breakpoints: \{ \.\.\.opts\?\.breakpoints, [^\n]*duration: 0 \} \} \},/, ' },') },
  { id: 'carousel-steals-arrows', group: 'carousel', what: '輪播只放過文字輸入', file: CAROUSEL, red: ['carousel-radio', 'carousel-range', 'carousel-slider', 'carousel-menu'],
    apply: (s) => replaceOnce(s, /if \(ownsArrowKeys\([^\n]*\) return\n/, '\n') },
  { id: 'carousel-steals-combos', group: 'carousel', what: '輪播不看修飾鍵', file: CAROUSEL, red: ['carousel-combo'],
    apply: (s) => replaceOnce(s, /if \(hasModifier\(e\)\) return\n/, '\n') },
  { id: 'upload-props-override', group: 'upload', what: '產品的處理程式蓋掉內建', file: UPLOAD, red: ['upload-keydown', 'upload-drag'],
    apply: (s) => replaceOnce(s, /(\n {10}className,\n {8}\)\}\n {8}\{\.\.\.props\})/, '$1 {...Object.fromEntries(Object.entries({ onKeyDown, onDragEnter, onDragLeave, onDragOver }).filter(([, h]) => h))}') },
  { id: 'viewer-ignores-load-error', group: 'viewer-failed', what: '圖片載入失敗沒有人接(留一張破圖)', file: IMAGE, red: ['viewer-image-failed', 'viewer-image-failed-locked', 'viewer-image-failed-fast', 'viewer-image-recovers-reshown'],
    apply: (s) => replaceOnce(s, /onError=\{onLoadError\}/, '') },
  { id: 'viewer-thumb-keeps-broken', group: 'viewer-failed', what: '縮圖載入失敗沒有人接(留一張破圖)', file: VIEWER, red: ['viewer-thumb-failed'],
    apply: (s) => replaceOnce(s, /onError=\{\(\) => setLoads[^\n]*\}/, '') },
  { id: 'viewer-failure-cleared-late', group: 'viewer-failed', what: '清掉上一張的失敗改回一般 effect(把這一張剛記下的失敗也清掉;換回來時不重跑,也就不重抓)', file: VIEWER, red: ['viewer-image-failed-fast', 'viewer-image-recovers-reshown'],
    apply: (s) => replaceOnce(s, /useLayoutEffect\(\(\) => \{\n    if \(!failedUrl\) return\n/, 'React.useEffect(() => {\n    return setFailedUrl(null)\n') },
  { id: 'viewer-reshown-no-retry', group: 'viewer-failed', what: '再打開只留著說明,抓得到了也不換成圖', file: VIEWER, red: ['viewer-image-recovers-reshown'],
    apply: (s) => replaceOnce(s, /img\.onload = loaded/, 'img.onload = null') },
  { id: 'viewer-thumb-stays-failed', group: 'viewer-failed', what: '再選到時縮圖不重新載入', file: VIEWER, red: ['viewer-image-recovers'],
    apply: (s) => replaceOnce(s, /return last\?\.failed \?/, 'return false ?') },
  { id: 'viewer-thumb-own-look', group: 'viewer-failed', what: '載入失敗的縮圖自成一種樣子(圖示比較小)', file: VIEWER, red: ['viewer-thumb-failed'],
    apply: (s) => replaceOnce(s, /size=\{THUMB_ICON_SIZE\}/, 'size={failed ? 16 : THUMB_ICON_SIZE}') },
  { id: 'viewer-thumb-scaled', group: 'viewer-failed', what: '縮圖的圖示照頭像的比例跟著縮圖放大(64 × 0.6)', file: VIEWER, red: ['viewer-thumb-failed'],
    apply: (s) => replaceOnce(s, /size=\{THUMB_ICON_SIZE\}/, 'size={Math.round(THUMB_SIZE * 0.3) * 2}') },
  { id: 'viewer-thumb-translucent', group: 'viewer-failed', what: '縮圖的圖示跟下面的副檔名不同色', file: VIEWER, red: ['viewer-thumb-failed'],
    apply: (s) => replaceOnce(s, /(size=\{THUMB_ICON_SIZE\} className=")text-fg-muted/, '$1text-foreground') },
  { id: 'viewer-thumb-no-label', group: 'viewer-failed', what: '縮圖只放圖示、不寫副檔名', file: VIEWER, red: ['viewer-thumb-failed', 'viewer-image-recovers'],
    apply: (s) => replaceOnce(s, /<span[^\n]*>\{ext\}<\/span>/, '') },
  { id: 'viewer-thumb-whole-name', group: 'file-icon', what: '沒有副檔名時把整個檔名寫進縮圖', file: VIEWER, red: ['viewer-file-icon'],
    apply: (s) => replaceOnce(s, /fileExtension\(file\.name\)\.toUpperCase\(\) \|\| labels\.extensionFallback/, "file.name.split('.').pop()?.toUpperCase() ?? labels.extensionFallback") },
  { id: 'viewer-notice-one-icon', group: 'file-icon', what: '中間看不到內容時不管哪種檔案都用同一顆', file: VIEWER, red: ['viewer-file-icon'],
    apply: (s) => replaceOnce(s, /icon=\{fileTypeIcon\(file\.name\)\}/, 'icon={Info}') },
  { id: 'viewer-toolbar-one-icon', group: 'file-icon', what: '工具列不管哪種檔案都用同一顆', file: VIEWER, red: ['viewer-file-icon'],
    apply: (s) => replaceOnce(s, /\n  const TypeIcon = fileTypeIcon\(file\.name\)\n/, '\n  const TypeIcon = Info\n') },
  { id: 'file-row-first-letter', group: 'file-icon', what: '檔案清單沒有縮圖時又寫檔名第一個字', file: 'components/FileItem/file-item.tsx', red: ['file-row-icon'],
    apply: (s) => replaceOnce(s, / icon=\{fileTypeIcon\(name\)\}/, '') },
  { id: 'file-icon-case', group: 'file-icon', what: '副檔名分大小寫', file: FILE_ICON, red: ['viewer-file-icon', 'file-row-icon'],
    apply: (s) => replaceOnce(s, /\.toLowerCase\(\)/, '') },
  { id: 'file-icon-first-dot', group: 'file-icon', what: '從第一個點切副檔名(檔名有好幾個點就認不得)', file: FILE_ICON, red: ['viewer-file-icon', 'file-row-icon'],
    apply: (s) => replaceOnce(s, /name\.lastIndexOf\('\.'\)/, "name.indexOf('.')") },
  { id: 'viewer-thumb-silent', group: 'viewer-failed', what: '讀屏聽不出縮圖載入失敗', file: VIEWER, red: ['viewer-thumb-failed'],
    apply: (s) => replaceOnce(s, /\$\{failed && src === file\.url \? `, \$\{labels\.imageLoadFailedNoDownload\}` : ''\}/, '') },
  { id: 'viewer-thumb-ignores-source', group: 'viewer-thumb-source', what: '縮圖列不看檔案有沒有給縮圖', file: VIEWER, red: ['viewer-thumb-source', 'viewer-thumb-source-recovers'],
    apply: (s) => replaceOnce(s, /file\.thumbnailSrc \|\| \(canRenderImage\(file\) \? file\.url : undefined\)/, '(canRenderImage(file) ? file.url : undefined)') },
  { id: 'viewer-thumb-source-images-only', group: 'viewer-thumb-source', what: '只有圖片檔才用給的縮圖', file: VIEWER, red: ['viewer-thumb-source', 'viewer-thumb-source-recovers'],
    apply: (s) => replaceOnce(s, /file\.thumbnailSrc \|\| \(canRenderImage\(file\) \? file\.url : undefined\)/, '(canRenderImage(file) ? file.thumbnailSrc || file.url : undefined)') },
  { id: 'viewer-thumb-source-falls-back', group: 'viewer-thumb-source', what: '給的縮圖載入失敗又去抓原圖', file: VIEWER, red: ['viewer-thumb-source'],
    apply: (s) => replaceOnce(s, /const src = thumbSource\(file\)/, "const src = canRenderImage(file) && loads.get(file.thumbnailSrc ?? '')?.failed ? file.url : thumbSource(file)") },
  { id: 'viewer-thumb-source-says-failed', group: 'viewer-thumb-source', what: '給的縮圖載入失敗,讀屏說成檔案載入失敗', file: VIEWER, red: ['viewer-thumb-source'],
    apply: (s) => replaceOnce(s, /failed && src === file\.url \?/, 'failed ?') },
  { id: 'viewer-thumb-source-stays-failed', group: 'viewer-thumb-source', what: '再選到時只重抓原圖,不重抓給的縮圖', file: VIEWER, red: ['viewer-thumb-source-recovers'],
    apply: (s) => replaceOnce(s, /thumbSource\(files\[activeIndex\]\)/, 'files[activeIndex]?.url') },
  { id: 'viewer-thumb-never-reloads', group: 'viewer-thumb-source', what: '再選到失敗的縮圖不重新載入', file: VIEWER, red: ['viewer-thumb-source-recovers', 'viewer-thumb-fails-as-selected'],
    apply: (s) => replaceOnce(s, /return last\?\.failed \? new Map\(all\)\.set\(activeSrc, \{ failed: false, retries: last\.retries \+ 1 \}\) : all/, 'return all') },
  // react18Only:只有 React 18 把「記下失敗」與點下去的那次分開算、前後抵銷;19 同一次畫面就拿掉壞圖,換不換 key 都一樣(2026-12-30)
  { id: 'viewer-thumb-keeps-same-img', react18Only: true, group: 'viewer-thumb-source', what: '重新載入時不換掉壞掉的那張 <img>', file: VIEWER, red: ['viewer-thumb-fails-as-selected'],
    apply: (s) => replaceOnce(s, /key=\{`\$\{src\} \$\{retries\}`\}/, 'key={src}') },
  { id: 'viewer-failed-always-download', group: 'viewer-failed', what: '沒有下載鈕也叫人下載', file: VIEWER, red: ['viewer-image-failed-locked'],
    apply: (s) => replaceOnce(s, /allowDownload \? labels\.imageLoadFailed : labels\.imageLoadFailedNoDownload/, 'labels.imageLoadFailed') },
  { id: 'viewer-white-main-missing', group: 'viewer-white', what: '大圖後面沒有墊白', file: IMAGE, red: ['viewer-image-white'],
    apply: (s) => replaceOnce(s, /loaded && 'bg-surface text-foreground'/, "loaded && ''") },
  { id: 'viewer-white-thumb-missing', group: 'viewer-white', what: '縮圖後面沒有墊白', file: VIEWER, red: ['viewer-image-white'],
    apply: (s) => replaceOnce(s, /loadedUrls\.has\(src\) && 'bg-surface text-foreground'/, "loadedUrls.has(src) && ''") },
  { id: 'viewer-white-dark-theme', group: 'viewer-white', what: '大圖後面用檢視器自己的深色底', file: IMAGE, red: ['viewer-image-white'],
    apply: (s) => replaceOnce(s, /loaded \? 'light' : undefined/, "loaded ? 'dark' : undefined") },
  { id: 'viewer-white-too-early', group: 'viewer-white', what: '還沒載入就墊白(先閃一塊白)', file: IMAGE, red: ['viewer-pending-clear'],
    apply: (s) => replaceOnce(replaceOnce(s, /loaded \? 'light' : undefined/, "'light'"), /loaded && 'bg-surface text-foreground'/, "'bg-surface text-foreground'") },
  { id: 'viewer-notice-silent', group: 'viewer-announce', what: '看不到內容的說明不念', file: VIEWER, red: ['viewer-says-notice'],
    apply: (s) => replaceOnce(s, /setTimeout\(replay, /, 'setTimeout(() => {}, ') },
  { id: 'viewer-notice-twice', group: 'viewer-announce', what: '說明另放一份看不到的給讀屏(逐段瀏覽碰到兩次)', file: VIEWER, red: ['viewer-says-notice'],
    apply: (s) => replaceOnce(s, /      <Empty\n        placement="framed"/, '      <span className="sr-only">{description}</span><Empty\n        placement="framed"') },
  { id: 'viewer-notice-with-name', group: 'viewer-announce', what: '播報區包住整塊、整塊重放(檔名念兩次、元素換掉)', file: VIEWER, red: ['viewer-says-notice'],
    apply: (s) => replaceOnce(replaceOnce(s, /<ScrollArea fillX fillY data-file-content=""/, '<ScrollArea role="status" fillX fillY data-file-content=""'), /      <Empty\n        placement="framed"/, '      <Empty\n        key={round}\n        placement="framed"') },
  { id: 'viewer-move-silent', group: 'viewer-announce', what: '換檔不念', file: VIEWER, red: ['viewer-says-file'],
    apply: (s) => replaceOnce(s, /\{moved \? position : ''\}/, '') },
  { id: 'viewer-list-restarts', group: 'viewer-list', what: '清單一變就回到一開始那一個(修前)', file: VIEWER, red: ['viewer-list-change'],
    apply: (s) => replaceOnce(s, /kept >= 0 \? kept : files\.some\(.*\) \? at\.index : initialIndex/, 'initialIndex') },
  { id: 'viewer-list-stale', group: 'viewer-list', what: '正在看的那個沒動、旁邊的全換過,沒記住新的清單:之後它被拿掉就跳回一開始那一個', file: VIEWER, red: ['viewer-list-change'],
    apply: (s) => replaceOnce(s, /at\.files !== files\) setAt/, 'file.id !== seenId) setAt') },
  { id: 'viewer-list-silent', group: 'viewer-list', what: '位置變了不通知產品', file: VIEWER, red: ['viewer-list-change'],
    apply: (s) => replaceOnce(s, /file && moved\) setIndex\(activeIndex\)/, 'file && moved) setAt({ files, index: activeIndex })') },
  { id: 'viewer-list-held-blank', group: 'viewer-list', what: '產品自己管位置時,最後一個被拿掉就整個不見(修前)', file: VIEWER, red: ['viewer-list-change'],
    apply: (s) => replaceOnce(s, /= clampIndex\(indexProp \?\? \((.*)\), files\)/, '= indexProp ?? clampIndex($1, files)') },
  { id: 'viewer-see-through', group: 'viewer-ground', what: '看不到內容時檢視區沒有底(背後頁面透上來)', file: VIEWER, red: ['viewer-opaque-notice'],
    // 底有兩層:這裡的 class,與 styles/base.css 認 `data-file-scroll` 給的;只拿掉一層還是不透明
    apply: (s) => replaceOnce(s, / data-file-scroll="" className="w-full h-full bg-surface-raised"/, ' className="w-full h-full"') },
  { id: 'viewer-arrow-as-blank', group: 'viewer-arrow', what: '箭頭那一塊當成空白處(0.1.0-beta.167)', file: VIEWER, red: ['viewer-arrow-after-fade', 'viewer-arrow-after-fade-wide', 'viewer-arrow-past-end'],
    apply: (s) => replaceOnce(s, /if \(arrow\) \{[\s\S]*?\n {18}\}/, '') },
  { id: 'viewer-faded-ignores-press', group: 'viewer-arrow', what: '淡出的箭頭只擋關閉、不換檔', file: VIEWER, red: ['viewer-arrow-after-fade', 'viewer-arrow-after-fade-wide'],
    apply: (s) => replaceOnce(s, /if \(pressStartedOnFadedArrowRef\.current === arrow\)[^\n]*/, '') },
  { id: 'viewer-faded-any-press', group: 'viewer-arrow', what: '不看是不是按在箭頭上', file: VIEWER, red: ['viewer-arrow-drag-onto'],
    apply: (s) => replaceOnce(s, /(arrows === 'faded' \? )stepArrowAt\([^)]*\) : undefined/, "$1stageAnyArrow : undefined").replace('const pressStartedOnFadedArrowRef', "const stageAnyArrow = {} as any\n  const pressStartedOnFadedArrowRef").replace('pressStartedOnFadedArrowRef.current === arrow', 'pressStartedOnFadedArrowRef.current') },
  { id: 'viewer-faded-blocks-wheel', group: 'viewer-arrow', what: '淡出的箭頭擋住底下的圖', file: VIEWER, red: ['viewer-arrow-faded-wheel'],
    apply: (s) => replaceOnce(s, /'opacity-0 pointer-events-none'/, "arrows === 'faded' ? 'opacity-0' : 'opacity-0 pointer-events-none'") },
  { id: 'upload-list-not-held', group: 'upload-held', what: '一停用清單就變成不能停的', file: UPLOAD, red: ['upload-held-row', 'upload-held-button', 'upload-held-window', 'upload-held-row-gone'],
    apply: (s) => replaceOnce(s, / \|\| listHeld\)/, ')') },
  { id: 'upload-list-held-forever', group: 'upload-held', what: '焦點離開後清單還能停', file: UPLOAD, red: ['upload-held-row', 'upload-held-button', 'upload-held-window'],
    apply: (s) => replaceOnce(s, /\n {8}onBlur=\{handleFileListBlur\}/, '') },
  { id: 'upload-held-any-blur', group: 'upload-held', what: '切到別的視窗也算離開', file: UPLOAD, red: ['upload-held-window'],
    apply: (s) => replaceOnce(s, / && !list\.contains\(list\.ownerDocument\.activeElement\)/, '') },
  { id: 'upload-held-no-handoff', group: 'upload-held', what: '移除鈕收走時不接到那一列', file: UPLOAD, red: ['upload-held-button'],
    apply: (s) => replaceOnce(s, /if \(listHeld && list\./, 'if (false && list.') },
  { id: 'upload-held-row-lost', group: 'upload-held', what: '那一列不在了還當成握著焦點', file: UPLOAD, red: ['upload-held-all-gone'],
    apply: (s) => replaceOnce(s, /\n {4}if \(listHeld && !files.*/, '') },
  { id: 'upload-gone-no-relay', group: 'upload-gone', what: '檔案從外面被拿掉時不接焦點(修前)', file: UPLOAD, red: ['upload-gone-row', 'upload-gone-button', 'upload-gone-last', 'upload-gone-menu', 'upload-gone-all', 'upload-gone-readonly'],
    apply: (s) => replaceOnce(s, /if \(!row \|\| !list \|\| !root\) return/, 'if (row) return') },
  { id: 'upload-gone-to-remove', group: 'upload-gone', what: '落在下一列的移除鈕(再按一下 Enter 就刪錯檔)', file: 'lib/collection-removal-focus.ts', red: ['upload-gone-row', 'upload-gone-button', 'upload-gone-menu'],
    apply: (s) => replaceOnce(s, /all\.slice\(index \+ 1\)\.find\(canTakeFocus\)/, "all.slice(index + 1).map((r) => r?.querySelector<HTMLElement>('[data-collection-remove]') ?? r).find(canTakeFocus)") },
  { id: 'upload-gone-menu-late', group: 'upload-gone', what: '從那一列開著的選單不算握著焦點', file: 'lib/collection-removal-focus.ts', red: ['upload-gone-menu'],
    apply: (s) => replaceOnce(s, /if \(!held\) return/, 'if (!held || held.layers.length > 0) return') },
  { id: 'upload-gone-no-frame', group: 'upload-gone', what: '沒有拖放區時不接(掉到頁面)', file: UPLOAD, red: ['upload-gone-readonly'],
    apply: (s) => replaceOnce(s, /canTakeFocus\(owner\) \? owner : focusableContainer\(root\)/, 'owner') },
  { id: 'upload-leave-blocked', group: 'upload-held', what: '停用時不算離開', file: UPLOAD, red: ['upload-drag-disabled'],
    apply: (s) => replaceOnce(s, /(onDragLeave\?\.\(e\)\n)/, '$1          if (isBlocked) return\n') },
  { id: 'upload-drop-blocked', group: 'upload-held', what: '載入中放開不算結束', file: UPLOAD, red: ['upload-drag-loading'],
    apply: (s) => replaceOnce(s, /( {10})(dragDepth\.current = 0 \/\/)/, '$1if (isBlocked) return\n$1$2') },
  { id: 'file-retry-dropped', group: 'file-retry', what: '狀態一換鈕就不見', file: FILE_ITEM, red: ['file-retry-key'],
    apply: (s) => replaceOnce(s, /hoverAction \?\? pressed/, 'hoverAction') },
  { id: 'file-retry-pointer-kept', group: 'file-retry', what: '滑鼠按的也留著', file: FILE_ITEM, red: ['file-retry-pointer'],
    apply: (s) => replaceOnce(s, /e\.currentTarget\.matches\(':focus-visible'\) \? slotAction : null/, 'slotAction') },
  { id: 'file-retry-kept-forever', group: 'file-retry', what: '焦點離開後還留著', file: FILE_ITEM, red: ['file-retry-key'],
    apply: (s) => replaceOnce(s, /onBlur=\{\(\) => setPressed\(null\)\}/, '') },
  { id: 'upload-disabled-keeps-remove', group: 'upload-disabled', what: '停用時移除鈕還在(0.1.0-beta.167)', file: UPLOAD, red: ['upload-field-disabled', 'upload-own-disabled'],
    apply: (s) => replaceOnce(s, /displayOnly \|\| disabled \?/, 'displayOnly ?') },
  { id: 'viewer-notice-text-only', group: 'viewer-press', what: '只把說明文字當內容(點說明以外就關)', file: VIEWER, red: ['viewer-press-failed', 'viewer-press-unsupported'],
    apply: (s) => replaceOnce(replaceOnce(s, /fillY data-file-content=""/, 'fillY'), /description=\{<span role="status">/, 'description={<span role="status" data-file-content="">') },
]
/** 每一組的一列大約幾秒(2026-12-27 本機量的;沒寫的約 1 秒)。只給分片排時間用,不影響判定 */
const GROUP_SECS = { 'chart-tooltip-title': 2.5, 'chart-tooltip-data': 16, 'chart-tooltip-heard': 8, 'chart-tooltip-keys': 8, 'chart-tooltip-closed': 2.5, wheel: 3.2, 'viewer-arrow': 3.5, centering: 1.9, viewer: 2.3, 'viewer-announce': 8, 'viewer-thumb-source': 2.2, 'file-icon': 2.2 }
const secs = Object.fromEntries(MEDIA_ROWS.map((row) => [row.id, GROUP_SECS[row.group] ?? 1]))
// react18Only 的突變只在 React 18 的樹上帶;`--version-dependent`(範圍內最新依賴那一格與 react18 那一格)只跑現行原始碼加這幾個
const HERE_MUTANTS = MEDIA_MUTANTS.filter((m) => !m.react18Only || Number.parseInt(radixOverlayVersions(resolveSourceRoot()).react ?? '0', 10) < 19)
const VERSION_DEPENDENT = process.argv.includes('--version-dependent')
const RUN_MUTANTS = VERSION_DEPENDENT ? HERE_MUTANTS.filter((m) => m.react18Only) : HERE_MUTANTS
const sourceExit = await runSourceRows({ name: 'overlay-shortcut-scope', harness: MEDIA_HARNESS, rows: MEDIA_ROWS, mutants: RUN_MUTANTS, partial: VERSION_DEPENDENT, selftest: SELFTEST && RUN_MUTANTS.length > 0, shard: SHARD, secs, route: mediaPage })
// --source:只跑原始碼段(不需要 storybook 建置);分片時 storybook 那一段只在第 0 片跑
if (process.argv.includes('--source') || (SHARD && SHARD.k > 0)) process.exit(sourceExit)

const STATIC = join(process.cwd(), 'storybook-static')
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
const report404 = () => { const missing = [...server.notFound, ...(fixture?.notFound ?? [])]; if (missing.length) console.error('同源 404:', [...new Set(missing)].join(', ')) }

const out = []; let fail = 0
const ck = (t, p, d = '') => { out.push(`${p ? '✓' : '✗'} ${t}${d ? ' | ' + d : ''}`); if (!p) fail++ }
/** 夾具起不來或頁面開不起來:儀器失效,結尾 exit 2 */
let instrumentFailure = null
let fixture = null

try {
  fixture = await startDialogCoexistenceFixture(server.servedRoot)
  const browser = await launchBrowser()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await installPendingTimerLedger(page, { currentDocument: true })
  // 檢視器目前顯示哪一個檔案 —— 用標題文字當指紋
  const title = () => page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]')
    return dialog?.querySelector('h1,h2,[data-slot="title"],header')?.textContent?.trim().slice(0, 40) ?? null
  })

  // 等到檢視器真的掛出來再量,不用固定睡 1 秒 —— 共享 runner 上 1 秒不夠,story 還沒 mount 就讀到 null,
  // 這支閘會以「前提不成立」翻紅(2026-09-11 c34e035c 的 component + interaction gates 就是這樣紅的)。
  // 等的是被量的指紋本身(與 title() 同一個選擇器);等不到 = 儀器失效(openStory 丟例外),不再吞掉後以「前提」指控產品。
  await openStory(page, `${fixture.url}?viewer`, {
    storybook: false,
    waitFor: () => !!document.querySelector('[role="dialog"]')?.querySelector('h1,h2,[data-slot="title"],header')?.textContent?.trim(),
    settleFrames: 10,
    notFound: fixture.notFound,
  })

  if (SELFTEST) {
    // 對照組:把 2026-09-08 的舊 bug 原樣種回去 —— 一個掛在 window 上、不看焦點在哪裡的
    // 方向鍵處理器。它走的是使用者看得見的同一條路(標題會換檔),所以 (A) 若抓不到,
    // 就代表這支閘的綠燈是零證據,而不是「作用域真的守住了」。
    await page.evaluate(() => {
      window.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowRight') return
        const dialog = document.querySelector('[role="dialog"]')
        const next = dialog && [...dialog.querySelectorAll('button')]
          .find((button) => (button.getAttribute('aria-label') || '').includes('下一個檔案'))
        next?.click()
      }, true)
    })
  }

  const before = await title()
  ck('前提:檢視器已開且讀得到目前檔名', !!before, `目前=${before}`)

  if (before) {
    // ── (A) 焦點在檢視器外 ────────────────────────────────────────────────
    // 造一個檢視器外、非輸入框的可聚焦元素(這正是舊版判準漏掉的形狀)
    // 用夾具裡真的常駐區按鈕,不自己 append 一個 —— 自己 append 的節點不在保留集合裡,
    // 會被 `inertOutside`(lib/overlay-coexistence.ts)inert 掉而聚焦不了,那樣測到的是「探針壞了」不是「作用域對了」。
    // 送出鈕在輸入空白時停用,先打字讓它可聚焦
    await page.focus('#coexist-aside-input').catch(() => {}); await page.keyboard.type('x')
    await page.evaluate(() => {
      (document.querySelector('#coexist-aside-btn'))?.focus()
    })
    const focusedOutside = await page.evaluate(() => document.activeElement?.id === 'coexist-aside-btn')
    ck('前提:焦點真的在檢視器外的按鈕上', focusedOutside)
    if (focusedOutside) {
      await page.keyboard.press('ArrowRight')
      // 等到沒有計時器在排隊、畫面停下:不看焦點的快捷鍵處理器若會把檔案切走,這時已經切走了
      await untilSettled(page)
      const after = await title()
      ck('A 焦點在檢視器外時,方向鍵**不得**切換檔案', after === before, `前=${before} 後=${after}`)
    }

    // ── (B) 對照組:焦點在檢視器內時仍然要能切 ──────────────────────────
    const focusedInside = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]')
      const btn = dialog?.querySelector('button:not([disabled])')
      btn?.focus()
      return !!btn && dialog?.contains(document.activeElement)
    })
    ck('前提:焦點真的進到檢視器內', !!focusedInside)
    if (focusedInside) {
      await page.keyboard.press('ArrowRight')
      // 等方向鍵切檔後檢視器標題重畫(與上面 (A) 同一個觀察窗,兩邊才可比)
      await untilSettled(page)
      const after = await title()
      ck('B 對照組:焦點在檢視器內時,方向鍵**仍然**要切換檔案(沒把功能弄壞換綠燈)',
         after !== before, `前=${before} 後=${after}`)
    }
  }

  await browser.close()
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError || error instanceof FixtureInstrumentError)) { report404(); throw error }
  instrumentFailure = error
} finally {
  await fixture?.stop()
  await server.stop()
}
console.log(out.join('\n'))

if (instrumentFailure) {
  // 沒量到 ≠ 沒問題:夾具開不起來是儀器失效(exit 2),不是產品裁決,也絕不算通過(selftest 亦同 —— 不得算成「對照組抓到 / 沒抓到」)
  console.error(`✗ ${instrumentFailure.message}`)
  report404()
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER} overlay-shortcut-scope —— 並存夾具那一段這次什麼都沒量到`)
  process.exit(2)
}

if (SELFTEST) {
  // 紅在對的地方才算數:必須是 (A)「焦點在外不得切檔」那一條被打到。
  const caught = out.some((line) => line.startsWith('✗') && line.includes('A 焦點在檢視器外'))
  console.log(caught
    ? '\n✓ selftest:不看焦點的 window 快捷鍵被 (A) 抓到,量具會紅'
    : `\n✗ selftest:種回舊 bug 卻沒被 (A) 抓到 —— 這支閘是假綠(總失敗 ${fail})`)
  if (!caught) report404()
  process.exit(caught ? sourceExit : 1)
}

console.log(fail ? `\n✗ ${fail} 項未通過` : '\n✓ 全部通過')
if (fail) report404()
process.exit(fail ? 1 : sourceExit)
