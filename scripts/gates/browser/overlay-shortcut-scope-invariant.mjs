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
 * @implements packages/design-system/src/components/Carousel/carousel.spec.md#Arrow Props(API 契約,2026-07-18 決策14) 「換成別的 variant 就照那個 variant 在頁面上的樣子,跟著頁面的深淺色」
 * @implements packages/design-system/src/components/Carousel/carousel.spec.md#A11y 預設 「**其他本來就用方向鍵的控件也不接手**:單選鈕、滑桿、分頁列、清單、表格、樹、數字調整、選單與下拉的觸發欄位(組合元件的判斷 = 同檔 `nestedCompositeOf`),以及從投影片開出來的浮層;帶 `Ctrl` / `Cmd` / `Alt` 的組合留給瀏覽器(閘:`scripts/gates/browser/overlay-shortcut-scope-invariant.mjs` 原始碼段)。」
 * @implements packages/design-system/src/components/FileUpload/file-upload.spec.md#A11y 預設 「**產品傳的 `onKeyDown` / `onDragEnter` / `onDragLeave` / `onDragOver`**:先跑產品的,內建行為照跑(同 `onClick`)。」
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#開合動畫 「對話框、側板、檢視器、Popover、選單、名片、提示開著時,外層把整塊藏起來再切回來,本體與遮罩直接在定位,不重播;收起、再打開、收到一半又打開照樣播」
 * @implements packages/design-system/src/components/Carousel/carousel.spec.md#減少動態 「系統設了「減少動態」時換張直接到位、不滑(箭頭、dots、方向鍵同一條;`motion.spec.md`)。」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#互動規則 「直接輸入數字 + Enter 套用,小數四捨五入成整數(`12.5%` → 13);輸入非法值 blur 時還原為上一個有效值」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#ImageRenderer 規則 「大圖與縮圖列的縮圖都墊」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#ImageRenderer 規則 「圖片載入後才墊,載入中不會先閃一塊白」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#ImageRenderer 規則 「**滑鼠滾一格約 3%**(原 10% 在連續滾動時跳幅過大)」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#ImageRenderer 規則 「鍵盤沒有真的按著 Ctrl、一下不到 50 的才算捏合(跟 Storybook 流程畫布同一套分法),按著 Ctrl 滾滑鼠照滾輪一格算」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#ImageRenderer 規則 「**圖自己縮放後回報的百分比不拿來置中**,只有工具列與鍵盤改的才置中」
 * @implements packages/design-system/src/components/Carousel/carousel.spec.md#邊界狀態 「`outside` 一樣:兩顆箭頭收起,讓出的位置也一起收掉,投影片用滿整個寬度。」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#定位 「直接放進 `AspectRatio` 時,預設比例改用那個框的、寬撐滿,剛好填滿」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#定位 「自己寫的比例與高度照樣算數」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#視覺 token 「產品在 `tick` 傳了 `fill` 或 `style.fill`、給軸 `stroke`、或用 class 給色,就照產品的」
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
 *   FileUpload 收到產品的處理程式時內建行為照跑、
 *   只有一張的輪播把放外側的箭頭與空位收掉、
 *   檢視器的圖片載入失敗時換成說明、縮圖換成那種檔案的圖示加副檔名,同一個檔案在工具列 / 中間 / 縮圖列與檔案清單是同一顆、
 *   看不到內容時檢視區不透明(背後頁面換顏色,畫面一個像素都不變)、點旁邊不關、圖後面載入後墊白底、
 *   滾輪一格 ≤ 5%(按著 Ctrl 滾也是)、觸控板捏合張開兩倍至少放大兩倍、頁面忙時捏合工具列的百分比仍跟圖一致、圖表直接放進比例框時照那個框的比例填滿、自己給的比例與高度照舊、減少動態下輪播換張直接到位(一般設定照滑)。
 *   --selftest 逐一把每個根因還原成修前,必須剛好紅該紅的列;對照列恆綠。
 *
 * Run: `node scripts/gates/browser/overlay-shortcut-scope-invariant.mjs [--selftest [--shard=<k>/<n>]] [--source]`(讀 `<cwd>/storybook-static`;--source 只跑原始碼段)
 *   --shard:原始碼段的對照組分給幾格 CI 跑;第 0 片另跑現行原始碼那一整趟與 storybook 那一段。只能跟 --selftest 一起用。
 */
import { join } from 'node:path'
import { InstrumentError, replaceOnce, shardFromArgs } from '../../lib/ds-source-harness.mjs'
import { motionRows, runSourceRows, traceMove } from '../../lib/ds-source-rows.mjs'
import { launchBrowser, openStory, StoryRenderInstrumentError, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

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
import { createRoot } from 'react-dom/client'
import { Tooltip as Tip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { Popover as Pop, PopoverContent as PopBody, PopoverTrigger as PopButton } from '@/design-system/components/Popover/popover'
import { HoverCard as Card, HoverCardContent as CardBody, HoverCardTrigger as CardButton } from '@/design-system/components/HoverCard/hover-card'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import { Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext } from '@/design-system/components/Carousel/carousel'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/design-system/components/Dialog/dialog'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/design-system/components/Sheet/sheet'
import { ChevronLeft } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { Slider } from '@/design-system/components/Slider/slider'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Coachmark } from '@/design-system/components/Coachmark/coachmark'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { FileItem } from '@/design-system/components/FileItem/file-item'
import { AspectRatio } from '@/design-system/components/AspectRatio/aspect-ratio'
import { ChartContainer, ChartLabelList } from '@/design-system/components/Chart/chart'
import { Bar, BarChart, Cell, Funnel, FunnelChart, LabelList, Line, LineChart, Pie, PieChart, PolarAngleAxis, PolarRadiusAxis, Radar, RadarChart, RadialBar, RadialBarChart, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts'

const w = window as any
w.__log = []
// w.__slowRead 打開時,每讀一次檔名空轉那麼多毫秒(pinchInPage 的 afterPaint 用)
const image = (id: string, name: string, size: string) => ({ id, get name() { for (const end = performance.now() + (w.__slowRead ?? 0); performance.now() < end;); return name }, url: 'https://media.example.com/' + size + '/' + id + '-' + (w.__n ?? 0) + '.svg', mimeType: 'image/svg+xml', size: 2048 })
const viewer = () => <FileViewer defaultOpen files={[image('a', '廠區平面圖.svg', '1600x900'), image('b', '設備立面圖.svg', '1000x1600')]} aria-label="附件" />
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
const KINDS = ${JSON.stringify(FILE_KINDS.map(([name]) => name))}
// 三種模態面板,一次開一種(w.__surface)
function Surfaces() {
  const [open, setOpen] = React.useState(''); w.__surface = setOpen
  return <>
    <Dialog open={open === 'Dialog'}><DialogContent height="hug" aria-describedby={undefined}><DialogHeader><DialogTitle>工單 1042</DialogTitle></DialogHeader><DialogBody>更換馬達</DialogBody></DialogContent></Dialog>
    <Sheet open={open === 'Sheet'}><SheetContent aria-describedby={undefined}><SheetHeader><SheetTitle>工單 1042</SheetTitle></SheetHeader><SheetBody>更換馬達</SheetBody></SheetContent></Sheet>
    <FileViewer open={open === 'FileViewer'} onOpenChange={() => {}} files={[image('a', '廠區平面圖.svg', '1600x900')]} aria-label="附件" /></>
}
// 四種輕量浮層,一次開一種(w.__light)
function Lights() {
  const [open, setOpen] = React.useState(''); w.__light = setOpen
  return <div style={{ display: 'flex', gap: 80, padding: 120 }}>
    <Pop open={open === 'Popover'}><PopButton asChild><button type="button">篩選</button></PopButton><PopBody aria-label="篩選">內容</PopBody></Pop>
    <DropdownMenu open={open === 'DropdownMenu'} modal={false}><DropdownMenuTrigger asChild><button type="button">更多</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>複製</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    <Card open={open === 'HoverCard'}><CardButton asChild><button type="button">王小明</button></CardButton><CardBody>王小明的名片</CardBody></Card>
    <Tip open={open === 'Tooltip'}><TooltipTrigger asChild><button type="button">匯出</button></TooltipTrigger><TooltipContent>匯出工單</TooltipContent></Tip>
  </div>
}
const CASES: Record<string, () => React.ReactNode> = {
  surfaces: () => <Surfaces />,
  lights: () => <Lights />,
  // 內容比放得下的高度長的導覽卡,觸發處在頁面正中間:觸發處藏起來再出現,放得下的高度變了,卡片自己跟著變高變矮。
  // 觸發處直接放在案例那一層:包得比卡片深時,定位套件量觸發處的那一支自己就會丟這種錯(0.1.0-beta.167 就有),分不出是誰。
  'long-tour': () => <Coachmark open onOpenChange={() => {}} kind="new-features" image={<div style={{ height: 200 }} />} title="這次更新的重點" description={'報表可以排程寄送:設定每天、每週或每月的時間,系統會把最新結果寄給你指定的成員。'.repeat(6)} onNext={() => {}} isLastStep side="bottom" align="center"><button type="button" style={{ position: 'fixed', top: 390, left: '50%' }}>版本更新</button></Coachmark>,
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
  'chart-label-text': () => <div style={{ width: 400 }}>{[['淺色', 'light'], ['深色', 'dark'], ['產品自己給色', 'light', 'rgb(200, 0, 0)']].map(([cell, theme, fill]: any) => <div key={cell} data-cell={cell} data-theme={theme}><span data-want className="text-fg-secondary">字</span><ChartContainer config={{ amount: { label: '金額' } }}><BarChart data={SALES}><XAxis dataKey="month" label={{ value: '月份', position: 'insideBottom', ...(fill && { fill }) }} /><ReferenceLine y={1} label={{ value: '目標', ...(fill && { fill }) }} /><Bar dataKey="amount" isAnimationActive={false}><LabelList dataKey="amount" fill="rgb(1, 2, 3)" /></Bar></BarChart></ChartContainer><ChartContainer config={{ amount: { label: '金額' } }}><RadarChart data={SALES}><PolarAngleAxis dataKey="month" tick={fill && { fill }} /><Radar dataKey="amount" isAnimationActive={false} /></RadarChart></ChartContainer></div>)}</div>,
  // 逐條用 Cell 換色(第三條空心),<Bar> 有給、沒給 fill 各一張,每一種位置都畫
  'chart-label-cell': () => <div style={{ width: 300 }}><span data-fg className="text-foreground">字</span><span data-light className="text-on-emphasis">字</span><span data-dark className="text-on-emphasis-dark">字</span>
    {[undefined, 'inside', 'center', 'middle', 'insideTop', 'insideBottom', 'insideLeft', 'insideRight', 'centerTop', 'centerBottom', 'outside', 'end', 'top', 'bottom', 'left', 'right', { x: 5, y: 5 }].map((position: any, i) => [true, false].map((given) => <div key={i + String(given)} data-pos={typeof position === 'object' ? '{x,y}' : String(position)} data-given={String(given)}><ChartContainer config={{ v: { color: 'var(--chart-1)' } }}><BarChart data={['1', '2', '3'].map((name) => ({ name, value: 40 }))}><Bar dataKey="value" {...(given && { fill: 'var(--color-v)' })} isAnimationActive={false}>{['var(--chart-1)', 'var(--chart-4)', 'none'].map((fill) => <Cell key={fill} fill={fill} />)}<ChartLabelList dataKey="name" position={position} /></Bar></BarChart></ChartContainer></div>))}</div>,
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
  'chart-alone': () => <div style={{ width: 400 }}><div data-cell="單獨放">{chart()}</div><AspectRatio ratio={1}><div data-cell="隔一層">{chart()}</div></AspectRatio></div>,
  // 裡面那張只放空的 svg:recharts 的圖表放在另一張裡面時一律用外層的寬高(ResponsiveContainer 的設計),放真的圖表量不到自己的比例
  'chart-nested': () => <div style={{ width: 400 }}><AspectRatio ratio={1}><ChartContainer config={{ amount: { label: '金額' } }}><BarChart data={SALES}><Bar dataKey="amount" isAnimationActive={false} /><Tooltip active defaultIndex={0} content={() => <div data-cell="提示裡的圖表" style={{ width: 160 }}><ChartContainer config={{ amount: { label: '金額' } }}><svg width="10" height="10" /></ChartContainer></div>} /></BarChart></ChartContainer></AspectRatio></div>,
  // 載入失敗 → 看得到 → 兩個同一種不支援的檔案(說明同一句)
  'viewer-notices': () => <FileViewer defaultOpen files={[image('a', '廠區平面圖.svg', 'missing'), image('b', '設備立面圖.svg', '1000x1600'), ...['驗收報告.pdf', '驗收附件.pdf'].map((name) => ({ id: name, name, url: 'https://media.example.com/file', mimeType: 'application/pdf' }))]} aria-label="附件" />,
  'viewer-broken': () => <FileViewer defaultOpen files={[image('a', '廠區平面圖.svg', 'missing'), image('b', '設備立面圖.svg', '1000x1600'), { id: 'c', name: '驗收報告.pdf', url: 'https://media.example.com/report', mimeType: 'application/pdf' }]} showFilmstrip aria-label="附件" />,
  'viewer-kinds': () => <FileViewer defaultOpen files={KINDS.map((name) => ({ id: name, name, url: 'https://media.example.com/missing/' + encodeURIComponent(name), mimeType: 'application/octet-stream' }))} showFilmstrip aria-label="附件" />,
  'file-rows': () => <div style={{ width: 400 }}>{KINDS.map((name) => <FileItem key={name} mode="rich" name={name} />)}<FileItem mode="rich" name="廠區平面圖.svg" thumbnailSrc="https://media.example.com/missing/plan.svg" /><FileItem mode="rich" name="設備立面圖.svg" thumbnailSrc="https://media.example.com/96x96/unit.svg" /></div>,
  'viewer-loading': () => <FileViewer defaultOpen files={[image('a', '廠區平面圖.svg', 'pending')]} aria-label="附件" />,
  'viewer-strip': () => <FileViewer defaultOpen showFilmstrip files={[image('a', '廠區平面圖.svg', '1600x900'), image('b', '設備立面圖.svg', '1000x1600')]} aria-label="附件" />,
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
  { id: 'chart-label-text', group: 'chart-axis', show: 'chart-label-text', what: '軸標題、參考線的字、雷達外圈的分類字是次要文字色,深淺主題都是;產品自己給色就照產品的', run: async ({ page }) => {
    const cells = await page.evaluate(() => [...document.querySelectorAll('[data-cell]')].map((cell) => {
      const fills = (selector) => [...cell.querySelectorAll(selector)].map((t) => getComputedStyle(t).fill)
      return { cell: cell.dataset.cell, want: cell.dataset.cell.startsWith('產品') ? 'rgb(200, 0, 0)' : getComputedStyle(cell.querySelector('[data-want]')).color,
        titles: fills(':not(.recharts-label-list) > .recharts-label tspan'), angles: fills('.recharts-polar-angle-axis-tick-value tspan') }
    }))
    const bad = cells.filter((c) => c.titles.length !== 2 || c.angles.length === 0 || [...c.titles, ...c.angles].some((v) => v !== c.want))
    return [cells.length === 3 && bad.length === 0, bad.length ? bad.map((c) => `「${c.cell}」標題與參考線 ${c.titles.join('、') || '找不到'},外圈 ${c.angles.join('、') || '找不到'},應是 ${c.want}`).join(';') : `${cells.length} 格`]
  } },
  { id: 'chart-label-cell', group: 'chart-label-cell', show: 'chart-label-cell', what: '長條逐條用 Cell 換色:<Bar> 沒給 fill 時,每一種位置的字色都跟有給時一樣;裡面 = 藍白字、黃深字,四邊與指定座標 = 主要文字色,空心的那一條一律主要文字色(BL-1344)', run: async ({ page }) => {
    await page.waitForFunction(() => [...document.querySelectorAll('[data-pos]')].every((el) => el.querySelectorAll('.recharts-label-list text').length === 3), null, { timeout: 10000 })
    const got = await page.evaluate(() => {
      const color = (s) => getComputedStyle(document.querySelector(s)).color, name = { [color('[data-fg]')]: '一般', [color('[data-light]')]: '白', [color('[data-dark]')]: '深' }, out = {}
      for (const el of document.querySelectorAll('[data-pos]')) (out[el.dataset.pos] ??= {})[el.dataset.given] = ['1', '2', '3'].map((n) => { const t = [...el.querySelectorAll('.recharts-label-list text')].find((x) => x.textContent === n); return name[getComputedStyle(t).fill] ?? getComputedStyle(t).fill }).join('')
      return out
    })
    const wrong = Object.entries(got).filter(([at, g]) => g.true !== g.false || g.false !== (['top', 'bottom', 'left', 'right', '{x,y}'].includes(at) ? '一般一般一般' : '白深一般'))
    return [wrong.length === 0 && Object.keys(got).length === 17, wrong.length ? wrong.map(([at, g]) => `${at}:有給 ${g.true}、沒給 ${g.false}`).join(';') : '17 種位置都對']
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
    for (const [typed, want] of [['12.5%', '13%'], ['150%', '150%'], ['.', '150%'], ['1,234', '400%']]) {
      await page.click('[role="dialog"] input'); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type(typed); await page.keyboard.press('Enter')
      const { scale } = await viewerReady(page), shown = await page.locator('[role="dialog"] input').inputValue()
      if (shown !== want || Math.abs(scale - parseInt(want, 10)) > 1) bad.push(`打「${typed}」→ ${shown}(實際 ${scale}%),要 ${want}`)
    }
    return [!bad.length, bad.join('、') || '4 種都對']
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
  { id: 'viewer-opaque-notice', group: 'viewer-ground', show: 'viewer-broken', what: '看不到內容時,背後頁面換顏色畫面一個像素都不變', run: async ({ page }) => {
    await failedNotice(page)
    return [await opaque(page), '紅底與綠底各拍一次']
  } },
  { id: 'surface-enter-once', group: 'surface', show: 'surfaces', motion: 'no-preference', what: '對話框、側板、檢視器開著時整塊藏起來再切回來 → 本體與遮罩都不重播進場;收起、再打開、收到一半又打開 → 照樣播', run: async ({ page }) => {
    const seen = await page.evaluate(async () => {
      const html = document.documentElement, frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done)) }
      const over = async () => { await frames(3); await Promise.allSettled(document.getAnimations().map((a) => a.finished)); await frames(3) } // 等動畫自己播完
      const played = [], on = ({ animationName, target }) => { if (/^overlay-/.test(animationName)) played.push(animationName.slice(8) + (target.matches('[role="dialog"]') ? '' : '遮罩')) }
      const during = async (act) => { played.length = 0; act(); await over(); return [...played].sort().join('+') || '沒有' }
      const out = {}
      document.addEventListener('animationstart', on, true)
      for (const kind of ['Dialog', 'Sheet', 'FileViewer']) {
        const open = () => window.__surface(kind), close = () => window.__surface('')
        const steps = [await during(open)]
        html.style.display = 'none'; await frames(6)
        steps.push(await during(() => { html.style.display = '' }))
        close(); await frames(4); steps.push(await during(open)) // 藏過的,還在收起就打開
        steps.push(await during(close), await during(open))
        out[kind] = steps.join(' → '); close(); await over()
      }
      document.removeEventListener('animationstart', on, true)
      return out
    })
    const want = 'enter+enter遮罩 → 沒有 → enter+enter遮罩 → exit+exit遮罩 → enter+enter遮罩', wrong = Object.entries(seen).filter(([, got]) => got !== want)
    return [wrong.length === 0, wrong.length ? wrong.map(([kind, got]) => `${kind}:${got}`).join(';') : `三種都是 ${want}`]
  } },
  { id: 'light-enter-once', group: 'light', show: 'lights', motion: 'no-preference', what: 'Popover、選單、名片、提示開著時整塊藏起來再切回來(播完才藏、還在進場就藏、連藏兩次)→ 都不重播進場;收起、再打開、收到一半又打開 → 照樣播', run: async ({ page }) => {
    const seen = await page.evaluate(async () => {
      const html = document.documentElement, frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done)) }
      const over = async () => { await frames(3); await Promise.allSettled(document.getAnimations().map((a) => a.finished)); await frames(3) } // 等動畫自己播完
      const played = [], on = ({ animationName }) => { if (/^overlay-/.test(animationName)) played.push(animationName.slice(8)) }
      const during = async (act) => { played.length = 0; act(); await over(); return played.join('+') || '沒有' }
      const hide = async () => { html.style.display = 'none'; await frames(6) }, back = () => during(() => { html.style.display = '' })
      const out = {}
      document.addEventListener('animationstart', on, true)
      for (const kind of ['Popover', 'DropdownMenu', 'HoverCard', 'Tooltip']) {
        const open = () => window.__light(kind), close = () => window.__light('')
        const steps = [await during(open)]
        await hide(); steps.push(await back()); await hide(); steps.push(await back()) // 連藏兩次
        close(); await frames(4); steps.push(await during(open)) // 藏過的,還在收起就打開
        steps.push(await during(close), await during(open))
        close(); await over(); open(); await frames(3); await hide(); steps.push(await back()) // 還在進場就藏
        out[kind] = steps.join(' → '); close(); await over()
      }
      document.removeEventListener('animationstart', on, true)
      return out
    })
    const want = 'enter → 沒有 → 沒有 → enter → exit → enter → 沒有', wrong = Object.entries(seen).filter(([, got]) => got !== want)
    return [wrong.length === 0, wrong.length ? wrong.map(([kind, got]) => `${kind}:${got}`).join(';') : `四種都是 ${want}`]
  } },
  { id: 'long-tour-quiet', group: 'long-tour', show: 'long-tour', motion: 'no-preference', what: '長內容的導覽卡開著,觸發處藏起來、改視窗寬、再出現(三種寬)→ 頁面沒有「ResizeObserver loop」錯誤', run: async ({ page }) => {
    const tall = () => page.locator('[role="dialog"]').evaluate((e) => Math.round(e.getBoundingClientRect().height))
    await page.evaluate(() => { window.__loops = 0; window.addEventListener('error', window.__onLoop = (e) => { if (/ResizeObserver loop/.test(e.message)) window.__loops++ }) })
    const trigger = (display) => page.evaluate(async (v) => { document.getElementById('root').style.display = v; for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done)) }, display)
    const heights = []
    for (const width of [700, 420, 900]) {
      await trigger('none'); await page.setViewportSize({ width, height: 800 }); heights.push(await tall())
      await trigger(''); heights.push(await tall())
    }
    const loops = await page.evaluate(() => { window.removeEventListener('error', window.__onLoop); return window.__loops })
    if (heights.includes(0) || heights.some((h, i) => i && h === heights[i - 1])) throw new InstrumentError(`卡片沒有跟著變高變矮(${heights.join(' / ')})—— 情境沒造出來`)
    return [loops === 0, `錯誤 ${loops} 次,卡片高 ${heights.join(' / ')}`]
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
]

/** 每個突變 = 把一個根因還原成修前 */
const VIEWER = 'components/FileViewer/file-viewer.tsx'
const IMAGE = 'components/FileViewer/image-renderer.tsx'
const FILE_ICON = 'lib/file-type-icon.ts'
const CAROUSEL = 'components/Carousel/carousel.tsx'
const UPLOAD = 'components/FileUpload/file-upload.tsx'
const CHART = 'components/Chart/chart.tsx'
const OVERLAY_MOTION = 'tokens/motion/overlay-motion.ts'
/** 修前(BL-1240):不聽套件的通知,動畫何時結束用猜的 —— 固定 280 毫秒後才解除,這之間滾的、拖的都不回報,被停掉的也不接著走完 */
const guessCenteringEnd = (s) => replaceOnce(s, /void api\.centerView\(scale, duration\)\.then\(\(\) => \{/, 'api.centerView(scale, duration); void new Promise<void>((done) => { window.setTimeout(done, 280) }).then(() => {\n if (centeringRef.current === run) centeringRef.current = null\n return\n')
const MEDIA_MUTANTS = [
  { id: 'surface-replays', group: 'surface', what: '藏起來時不記(修前):切回來從頭播一次', file: OVERLAY_MOTION, red: ['surface-enter-once'], apply: (s) => replaceOnce(s, /target\.toggleAttribute\('data-entered', true\)/, '') },
  { id: 'surface-never-again', group: 'surface', what: '收起時不拿掉記號:收到一半又打開就沒有進場', file: OVERLAY_MOTION, red: ['surface-enter-once'], apply: (s) => replaceOnce(s, /\.removeAttribute\('data-entered'\)/, '.id') },
  { id: 'light-replays', group: 'light', what: '輕量浮層藏起來時不記(修前):切回來從頭播一次', file: OVERLAY_MOTION, red: ['light-enter-once'], apply: (s) => replaceOnce(s, /target\.toggleAttribute\('data-entered', true\)/, '') },
  { id: 'light-never-again', group: 'light', what: '輕量浮層收起時不拿掉記號:再打開就沒有進場', file: OVERLAY_MOTION, red: ['light-enter-once'], apply: (s) => replaceOnce(s, /\.removeAttribute\('data-entered'\)/, '.id') },
  { id: 'long-tour-watch-size', group: 'long-tour', what: '用尺寸觀察看浮層有沒有被藏起來(修前)', file: OVERLAY_MOTION, red: ['long-tour-quiet'],
    apply: (s) => replaceOnce(replaceOnce(s, /new IntersectionObserver\(/, 'new ResizeObserver('), /boundingClientRect: \{ width, height \}/, 'contentRect: { width, height }') },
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
  { id: 'chart-axis-package-grey', group: 'chart-axis', what: '座標軸的字留著套件自己的灰(0.1.0-beta.167)', file: CHART, red: ['chart-axis-text', 'chart-label-text'],
    apply: (src) => src.replaceAll(/(?<=['\s])chart-recharts(?=['\s])/g, 'chart-recharts-off') },
  { id: 'chart-axis-by-attribute', group: 'chart-axis', what: '認 fill 屬性、不看 style(產品用 style 給的色被蓋掉)', file: CHART, red: ['chart-axis-text'],
    apply: (src) => src.replaceAll(/(?<=['\s])chart-recharts(?=['\s])/g, 'chart-recharts [&_.recharts-cartesian-axis-tick-value:not([fill^=rgb])>tspan]:fill-fg-secondary') },
  { id: 'chart-axis-over-product', group: 'chart-axis', what: '連產品自己給的顏色也蓋掉', file: CHART, red: ['chart-axis-text', 'chart-label-text'],
    apply: (src) => src.replaceAll(/(?<=['\s])chart-recharts(?=['\s])/g, 'chart-recharts [&_tspan]:fill-fg-secondary') },
  { id: 'chart-axis-over-class', group: 'chart-axis', what: '優先度跟產品的 class 一樣高:產品用 class 給的色被蓋掉', file: CHART, red: ['chart-axis-text'],
    apply: (src) => src.replaceAll(':where(.chart-recharts)', '.chart-recharts') },
  { id: 'chart-label-package-grey', group: 'chart-axis', what: '軸標題、參考線、雷達外圈的字留著套件自己的灰(修前)', file: CHART, red: ['chart-label-text'],
    apply: (src) => src.replaceAll(/(?<=['\s])chart-recharts(?=['\s])/g, 'chart-recharts [&_.recharts-label>tspan]:!fill-[#808080] [&_.recharts-polar-angle-axis-tick-value>tspan]:!fill-[#808080]') },
  { id: 'chart-data-label-one-color', group: 'chart-data-label', what: '資料標籤不分在不在色塊上,一律主要文字色', file: CHART, red: ['chart-data-label'],
    apply: (s) => replaceOnce(s, /onShape \? /, 'false ? ') },
  { id: 'chart-label-cell-unseen', group: 'chart-label-cell', what: '<Bar> 沒給 fill 時不認 Cell 的顏色(修前)', file: CHART, red: ['chart-label-cell'],
    apply: (s) => replaceOnce(s, /\(label\.fill \?\? \([^\n]*\)\) === ON_SHAPE/, 'label.fill === ON_SHAPE') },
  { id: 'chart-label-cell-beside', group: 'chart-label-cell', what: '不看位置,放在長條旁邊的字也配色塊', file: CHART, red: ['chart-label-cell'],
    apply: (s) => replaceOnce(s, /\/\^\[tlrb\[\]\/\.test\([^)]*\)/, 'false') },
  { id: 'chart-label-cell-hollow', group: 'chart-label-cell', what: '空心的長條上也寫白字(修前)', file: CHART, red: ['chart-label-cell'],
    apply: (s) => replaceOnce(s, / && !\/\^\(none\|transparent\)\$\/\.test\(shape\)/, '') },
  { id: 'chart-data-label-yellow-white', group: 'chart-data-label', what: '黃色長條上也用白字', file: CHART, red: ['chart-data-label'],
    apply: (s) => replaceOnce(s, /'chart-4': 'yellow'/, "'chart-4': 'blue'") },
  { id: 'chart-data-label-series-color', group: 'chart-data-label', what: '逐條換色時字仍配系列色', file: CHART, red: ['chart-data-label'],
    apply: (s) => replaceOnce(s, /shapeColors\.set\(index, entry\.fill\)/, 'shapeColors.delete(index)') },
  { id: 'viewer-steals-combos', group: 'viewer', what: 'FileViewer 不看修飾鍵', file: VIEWER, red: ['viewer-combo'],
    apply: (s) => replaceOnce(s, /if \(e\.ctrlKey \|\| e\.metaKey \|\| e\.altKey\) return\n/, '\n') },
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
    apply: (s) => replaceOnce(s, /const \{ positionX, positionY, scale \} = (\(back && restRef\.current\) \|\| api\.state)\n\s*api\.setTransform\(positionX \+ \(w - prevW\) \/ 2, positionY \+ \(h - prevH\) \/ 2, scale, 0\)/,
      'const dw = w - prevW, dh = h - prevH\n requestAnimationFrame(() => { const { positionX, positionY, scale } = $1; api.setTransform(positionX + dw / 2, positionY + dh / 2, scale, 0) })') },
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
    apply: (s) => replaceOnce(s, /if \(e\.ctrlKey \|\| e\.metaKey \|\| e\.altKey\) return\n/, '\n') },
  { id: 'upload-props-override', group: 'upload', what: '產品的處理程式蓋掉內建', file: UPLOAD, red: ['upload-keydown', 'upload-drag'],
    apply: (s) => replaceOnce(s, /(\n {10}className,\n {8}\)\}\n {8}\{\.\.\.props\})/, '$1 {...Object.fromEntries(Object.entries({ onKeyDown, onDragEnter, onDragLeave, onDragOver }).filter(([, h]) => h))}') },
  { id: 'viewer-ignores-load-error', group: 'viewer-failed', what: '圖片載入失敗沒有人接(留一張破圖)', file: IMAGE, red: ['viewer-image-failed', 'viewer-image-failed-locked', 'viewer-image-failed-fast'],
    apply: (s) => replaceOnce(s, /onError=\{onLoadError\}/, '') },
  { id: 'viewer-thumb-keeps-broken', group: 'viewer-failed', what: '縮圖載入失敗沒有人接(留一張破圖)', file: VIEWER, red: ['viewer-thumb-failed'],
    apply: (s) => replaceOnce(s, /onError=\{\(\) => setLoads[^\n]*\}/, '') },
  { id: 'viewer-failure-cleared-late', group: 'viewer-failed', what: '清掉上一張的失敗改回一般 effect(把這一張剛記下的失敗也清掉)', file: VIEWER, red: ['viewer-image-failed-fast'],
    apply: (s) => replaceOnce(s, /React\.useLayoutEffect\(\(\) => setFailedUrl\(null\)/, 'React.useEffect(() => setFailedUrl(null)') },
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
  { id: 'viewer-thumb-keeps-same-img', group: 'viewer-thumb-source', what: '重新載入時不換掉壞掉的那張 <img>', file: VIEWER, red: ['viewer-thumb-fails-as-selected'],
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
  { id: 'viewer-see-through', group: 'viewer-ground', what: '看不到內容時檢視區沒有底(背後頁面透上來)', file: VIEWER, red: ['viewer-opaque-notice'],
    apply: (s) => replaceOnce(s, /w-full h-full bg-surface-raised"/, 'w-full h-full"') },
  { id: 'viewer-notice-text-only', group: 'viewer-press', what: '只把說明文字當內容(點說明以外就關)', file: VIEWER, red: ['viewer-press-failed', 'viewer-press-unsupported'],
    apply: (s) => replaceOnce(replaceOnce(s, /fillY data-file-content=""/, 'fillY'), /description=\{<span role="status">/, 'description={<span role="status" data-file-content="">') },
]
/** 每一組的一列大約幾秒(2026-12-27 本機量的;沒寫的約 1 秒)。只給分片排時間用,不影響判定 */
const GROUP_SECS = { wheel: 3.2, centering: 1.9, viewer: 2.3, 'viewer-announce': 8, 'viewer-thumb-source': 2.2, 'file-icon': 2.2, light: 8.5, surface: 5.5 }
const secs = Object.fromEntries(MEDIA_ROWS.map((row) => [row.id, GROUP_SECS[row.group] ?? 1]))
const sourceExit = await runSourceRows({ name: 'overlay-shortcut-scope', harness: MEDIA_HARNESS, rows: MEDIA_ROWS, mutants: MEDIA_MUTANTS, selftest: SELFTEST, shard: SHARD, secs, route: mediaPage })
// --source:只跑原始碼段(不需要 storybook 建置);分片時 storybook 那一段只在第 0 片跑
if (process.argv.includes('--source') || (SHARD && SHARD.k > 0)) process.exit(sourceExit)

const STATIC = join(process.cwd(), 'storybook-static')
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
const report404 = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }

const out = []; let fail = 0
const ck = (t, p, d = '') => { out.push(`${p ? '✓' : '✗'} ${t}${d ? ' | ' + d : ''}`); if (!p) fail++ }
const STORY = 'design-system-components-fileviewer-展示--coexistence-contract'
/** story 開不起來(StoryRenderInstrumentError):儀器失效,結尾 exit 2 */
let instrumentFailure = null

try {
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
  await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`, {
    waitFor: () => !!document.querySelector('[role="dialog"]')?.querySelector('h1,h2,[data-slot="title"],header')?.textContent?.trim(),
    settleFrames: 10,
    notFound: server.notFound,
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
    // 用 story 裡真的常駐區按鈕,不自己 append 一個 —— 自己 append 的節點不在保留集合裡,
    // 會被 `inertOutside`(lib/overlay-coexistence.ts)inert 掉而聚焦不了,那樣測到的是「探針壞了」不是「作用域對了」。
    // 送出鈕在輸入空白時停用(story 依規格),先打字讓它可聚焦
    await page.focus('#fv-aside-input').catch(() => {}); await page.keyboard.type('x')
    await page.evaluate(() => {
      (document.querySelector('#fv-aside-btn'))?.focus()
    })
    const focusedOutside = await page.evaluate(() => document.activeElement?.id === 'fv-aside-btn')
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
  if (!(error instanceof StoryRenderInstrumentError)) { report404(); throw error }
  instrumentFailure = error
} finally {
  await server.stop()
}
console.log(out.join('\n'))

if (instrumentFailure) {
  // 沒量到 ≠ 沒問題:story 開不起來是儀器失效(exit 2),不是產品裁決,也絕不算通過(selftest 亦同 —— 不得算成「對照組抓到 / 沒抓到」)
  console.error(`✗ ${instrumentFailure.message}`)
  report404()
  console.error('✗ overlay-shortcut-scope:儀器失效 —— 這次什麼都沒量到')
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
