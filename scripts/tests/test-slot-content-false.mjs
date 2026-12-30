#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/ui-development.md#元件 Props 命名 「- ReactNode 插槽判「有沒有東西要畫」(要不要包容器 / 分隔線 / 預留空間 / 換版面模式)一律 `hasSlotContent`(`packages/design-system/src/lib/slot-content.ts`):`null` / `undefined` / `false` 都算沒有,`badge={n > 0 && <Badge/>}` 傳 false 的 DOM = 沒傳;不另寫只跟 `null` 或 `undefined` 比的判斷(閘 `scripts/tests/test-slot-content-false.mjs`(DS repo 專用;消費端寫自己的元件時同樣用 `hasSlotContent` 判);BL-766)」
 * @implements packages/design-system/src/components/Carousel/carousel.spec.md#邊界狀態 「- **條件渲染的圖**(`{cond && <CarouselItem>}`):沒畫出來的不算進「第 N 張，共 M 張」;用 Fragment 包起來的逐張算(同 Steps)。」
 * @implements packages/design-system/src/components/Steps/steps.spec.md#邊界案例 「- **條件渲染的步驟**(`{cond && <StepItem>}`):沒畫出來的不佔序號、不算進總數,最後一個畫出來的步驟後面沒有連接線;用 Fragment 包起來的步驟逐一算(同 Tabs、Toolbar 攤平子項)。」
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#邊界案例 「**Info fields 缺值**:default fields 永遠 render,缺資料(沒給、`null` 或空字串;consumer `fields` 的值同一個判斷)顯半形 `-` placeholder(`text-foreground`——對齊 DS 空值顯示 canonical:不可編輯供檢視的空值同 readonly 值色;section 結構不收合);consumer `fields` label 撞 default 時 consumer 值 win(dedup canonical,詳 `profile-card.tsx`)」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#null / undefined 值(2026-07-08 user 拍板 — 半形 hyphen + editable × surface 分流) 「| 不可編輯 — 停用 | mode='disabled' | **半形 `-` + `text-fg-disabled`**,欄位寫了提示字也不畫」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#null / undefined 值(2026-07-08 user 拍板 — 半形 hyphen + editable × surface 分流) 「打開後,停用又沒有值時畫欄位自己寫的 `placeholder`、`text-fg-disabled`,不畫「-」;`DatePicker.Range` 空的那一端各畫自己的。唯讀、檢視、表格格不變。」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#null / undefined 值(2026-07-08 user 拍板 — 半形 hyphen + editable × surface 分流) 「沒寫 `placeholder` 照舊畫「-」,不拿元件的預設字(「選擇…」「YYYY/MM/DD」)來用【AI 推導】」
 * @implements packages/design-system/src/components/Breadcrumb/breadcrumb.spec.md#Single-line + Overflow / 長路徑處理(2026-05-10 升級) 「- 一項裡並排兩塊以上、其中有標籤時(例:`<span>#12</span><span>北區</span>`)不自動包:它們是連結的直接子元素,中間 8px(`gap-2`)由連結給;要截斷就在連結裡自己放 `<TruncatedText>`。`items` 寫法照舊包。」
 * @gate-contract
 *   保證: DS 元件判「這個位置有沒有東西要畫」時,傳 `false` 跟沒傳一樣(`packages/design-system/src/lib/slot-content.ts` hasSlotContent;
 *         BL-766,0.1.0-beta.168;同一個判準 BL-370 規格核對必修 2 在 menu-item.tsx 先立)。
 *         (A) 逐元件對照:同一個元件、同一組參數,某個 ReactNode 位置傳 `false` 的靜態渲染 HTML 逐字等於不傳 ——
 *             Button / Chip / Tabs / SegmentedControl 的 badge 與字、Tabs 的 inlineAction、DataTableCellContent 的 description、
 *             FileUpload 的 fileActions 回 false、Notice 的 endContent(× 前不畫分隔線)、ChromeHeader / SurfaceHeader 的插槽、
 *             AppShell 右側面板標頭 actions、行事曆來源列 actions、Command 的 shortcut、Checkbox / Switch / RadioGroup 的 label、
 *             Switch 的 description、MenuItem 的 tag、DropdownMenuItem 的 badge / tag、SelectMenu 的 footer、思考過程的 currentStep、
 *             AppShell 的 agent 與右側面板 footer;DropdownMenuItem 的 badge 傳 0 / 空字串、選單列的 tag 傳空字串也逐字等於不傳;另有一格「真的有東西」的對照(badge 傳 <span>)必須跟不傳不同 —— 量具看得到差別。
 *             ChipGroup 溢出選單、RadioGroup 檢視文字、AgentConversation 最後一則、Field 的標籤與說明、一個步驟的名稱 / 說明 / 內容:用 Fragment 包起來跟直接寫一樣;
 *             工具列的收合鈕與「⋯」、行事曆的「…」:固定項目是 Fragment 包著沒成立的條件時跟沒給一樣(不常駐);
 *             Select 檢視 / 唯讀沒有值時,以及每一種欄位停用又沒有值時,有沒有寫 placeholder 都畫「-」。
 *             打開 `showPlaceholderWhenDisabled` 時,每一種欄位都畫自己寫的提示字(停用的淡色)、不畫「-」;沒寫提示字、唯讀、檢視都跟沒打開逐字相同。
 *             Steps / Carousel 的條件步驟、條件圖片同樣逐字相同(序號與總數不數空位;包在 Fragment 裡的攤平來數)。
 *         (B) 型別掃描:DS 原始碼(不含範例)裡每一個 `x != null` / `x !== undefined` / `x == null` / `x === undefined`,
 *             x 的型別同時可以是 `false` 與 ReactElement(= ReactNode 位置)的,只准三種:同一串 && / || 裡同一個 x 也排掉了 false / boolean;
 *             呼叫 hasSlotContent;或列在本檔 ALLOW 表(每格寫為什麼不是「要不要畫這個位置」)。新寫一個沒排掉 false 的 → 紅並指名 檔:行。
 *         (C) DS 轉交 consumer 的 ref 只有一份寫法(`lib/compose-refs.ts`,BL-295):consumer 的 callback ref 回傳清理函式(React 19)時,拿掉元素
 *             呼叫清理函式、不再給 null,DS 自己那份 ref 照樣收 null;沒有清理函式時照舊收 null。手寫轉交由 eslint.config.mjs 擋(check:react-hooks)。
 *         (D) 麵包屑的一項(連結、目前頁、asChild)並排兩塊標籤時,兩塊仍是那個元素的直接子元素,不多包一層;單一標籤、字加數字照舊包截斷層,`items` 的 asChild 項照舊包。
 *   紅: 對照組 —— 麵包屑只看「是不是純文字」(CRUMB_MUTANT)時 (D) 並排那幾格逐一紅;把 hasSlotContent 改回 `node != null`(突變 SELFTEST_MUTANT)時 (A) 的 badge / label / 插槽格逐一紅;
 *       停用時的提示字一律不畫、或唯讀與檢視也畫(HINT_MUTANTS)時,打開的那幾格逐一紅;
 *       Steps / Carousel 改回「連空位一起數」(COUNT_MUTANT)時它們那幾格逐一紅;
 *       (B) 在掃描輸入多塞一行 `badge != null` 的假檔必紅;ALLOW 裡有一格在原始碼找不到(行被改掉了)→ 紅(表不准放著過期)。
 *       ProfileCard 不把空字串當缺值、Select / Input / Textarea 檢視、停用畫提示字(FIELD_MUTANT)時它們那幾格逐一紅;攤平看不進 Fragment(FRAGMENT_MUTANT)時 Fragment 那幾格逐一紅;
 *       選單項的 badge 與 tag 只看 hasSlotContent(BADGE_MUTANT)時它們的 0 / 空字串三格紅;選單列的 tag 空字串照樣成盒、0 照樣算有行尾(TAG_MUTANTS)時各自那一格紅;
 *   綠: node --test 全過。純靜態(esbuild + react-dom/server、TypeScript 型別檢查),不開瀏覽器、不讀時間。
 *   不涵蓋: Tabs 的 endContent={false}(DOM 刻意跟不傳不同,理由在 ALLOW 表);浮層的 Portal 與右側面板的寬在靜態渲染下用替身(render-in-place),真實位置與寬由瀏覽器閘量。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import ts from 'typescript'
import { foreignModulesInMeta } from '../lib/repo-scratch.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

// ── (A) 逐元件對照 ────────────────────────────────────────────────────────────
const PROBE = `
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Star } from 'lucide-react'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Button } from '@/design-system/components/Button/button'
import { Chip, ChipGroup } from '@/design-system/components/Chip/chip'
import { Tabs, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { DataTableCellContent } from '@/design-system/components/DataTable/data-table'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { Notice } from '@/design-system/components/Notice/notice'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { SurfaceHeader } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage } from '@/design-system/components/Breadcrumb/breadcrumb'
import { AppShellAsideHeaderContent } from '@/design-system/components/AppShell/app-shell-aside-header'
import { CalendarEventSourceItem } from '@/design-system/components/Calendar/calendar-event-source'
import { Command, CommandList, CommandItem } from '@/design-system/components/Command/command'
import { Calendar, CalendarOverflowMenu, CalendarTitle } from '@/design-system/components/Calendar/calendar'
import { Toolbar, ToolbarGroup, ToolbarItem, ToolbarOverflowMenu } from '@/design-system/patterns/action-bar/toolbar'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { MenuItem } from '@/design-system/components/Menu/menu-item'
import { ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { SelectMenu } from '@/design-system/components/SelectMenu/select-menu'
import { AgentConversation, AgentMessage, AgentThinking, AgentToolbar } from '@/design-system/components/AgentPanel/agent-panel'
import { AppShell, AppShellAside } from '@/design-system/components/AppShell/app-shell'
import { Steps, StepItem, StepLabel, StepDescription, StepContent } from '@/design-system/components/Steps/steps'
import { Carousel, CarouselContent, CarouselItem } from '@/design-system/components/Carousel/carousel'
import { ProfileCard } from '@/design-system/components/ProfileCard/profile-card'
import { Select } from '@/design-system/components/Select/select'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/design-system/components/Field/field'

const wrap = (el) => <TooltipProvider>{el}</TooltipProvider>
const html = (el) => { try { return renderToStaticMarkup(wrap(el)) } catch (e) { return 'RENDER_ERROR ' + (e && e.message) } }
const noop = () => {}
const menu = (item) => <DropdownMenu open><DropdownMenuTrigger asChild><button type="button">更多</button></DropdownMenuTrigger><DropdownMenuContent>{item}</DropdownMenuContent></DropdownMenu>
const LABELS = [{ value: 'bug', label: '錯誤' }, { value: 'security', label: '資安' }]
const select = (props) => <SelectMenu open onOpenChange={noop} searchable aria-label="標籤" options={LABELS} value="bug" onValueChange={noop} {...props}><button type="button">標籤</button></SelectMenu>
const shell = (props) => <AppShell mainMinWidth={600} {...props}><p>議題清單</p></AppShell>
const aside = (props) => <AppShellAside title="議題詳情" {...props}><p>付款頁在 Safari 白畫面</p></AppShellAside>
const FILES = [{ id: 'f1', name: '2026 Q4 營收報告.pdf', size: 1048576, status: 'completed' }]
const step = (value, label) => <StepItem key={value} value={value}><StepLabel>{label}</StepLabel></StepItem>
const INFO = step('info', '基本資料'), ACCOUNT = step('account', '帳號設定'), REVIEW = step('review', '確認並送出')
const steps = (orientation, ...children) => <Steps orientation={orientation} value="account" completedValues={['info']}>{children}</Steps>
const stepParts = (orientation, ...parts) => <Steps orientation={orientation} defaultValue="info"><StepItem value="info">{parts}</StepItem>{ACCOUNT}</Steps>
const PARTS = [<StepLabel key="l">基本資料</StepLabel>, <StepDescription key="d">公司與聯絡人</StepDescription>, <StepContent key="c">公司名稱欄位</StepContent>]
const slide = (name) => <CarouselItem key={name}>{name}</CarouselItem>
const slides = (...children) => <Carousel aria-label="商品照片"><CarouselContent>{children}</CarouselContent></Carousel>
const chips = (...children) => <ChipGroup layout="menu" type="multiple" aria-label="狀態" value={[]} onValueChange={noop}>{children}</ChipGroup>
const CHIPS = ['進行中', '待審核', '已結案'].map((name) => <Chip key={name} value={name}>{name}</Chip>)
const plan = (...children) => <RadioGroup mode="view" aria-label="方案" value="pro">{children}</RadioGroup>
const PLANS = [<RadioGroupItem key="free" value="free" label="免費版" />, <RadioGroupItem key="pro" value="pro" label="專業版" />]
const talk = (...children) => <AgentConversation>{children}</AgentConversation>
const TALK = [<AgentMessage key="q" role="user">這週有幾筆逾期?</AgentMessage>, <AgentMessage key="a" role="agent">共 3 筆<AgentToolbar><Button size="xs" variant="text">複製</Button></AgentToolbar></AgentMessage>]
const wrapped = (nodes) => <React.Fragment key="f">{nodes}</React.Fragment>
const unmet = <>{false}{null}</>
const bold = <ToolbarItem priority={1} menuItem={<DropdownMenuItem>粗體</DropdownMenuItem>}><Button variant="text" size="sm">粗體</Button></ToolbarItem>
const groupMenu = (children) => <Toolbar aria-label="訊息格式"><ToolbarGroup overflow={{ label: '更多格式', icon: Star, children }}>{bold}</ToolbarGroup></Toolbar>
const endMenu = (children) => <Toolbar aria-label="訊息格式">{bold}<ToolbarOverflowMenu>{children}</ToolbarOverflowMenu></Toolbar>
const monthMenu = (children) => <Calendar events={[]} defaultReferenceDate={new Date(2026, 9, 1)} toolbar={<><CalendarTitle /><CalendarOverflowMenu>{children}</CalendarOverflowMenu></>} />
const statusSelect = (mode, props) => <Select mode={mode} options={LABELS} value="" onChange={noop} aria-label="類型" {...props} />
// 停用又沒有值的每一種欄位:[名字, 畫法, 沒寫提示字時的 props, 提示字]
const DISABLED_EMPTY = [
  ['Input', (p) => <Input disabled aria-label="專案名稱" {...p} />, '例:付款改版'],
  ['Input(Field 停用)', (p) => <Field disabled><FieldLabel>專案名稱</FieldLabel><Input {...p} /></Field>, '例:付款改版'],
  ['Textarea', (p) => <Textarea disabled aria-label="說明" {...p} />, '補充背景'],
  ['Select(文字)', (p) => statusSelect('disabled', p), '選擇類型'],
  ['Select(標籤)', (p) => statusSelect('disabled', { display: 'tag', ...p }), '選擇類型'],
  ['NumberInput', (p) => <NumberInput disabled aria-label="數量" {...p} />, '0'],
  ['LinkInput', (p) => <LinkInput disabled aria-label="連結" value="" onChange={noop} {...p} />, 'https://'],
  ['Combobox', (p) => <Combobox disabled aria-label="標籤" options={LABELS} value={[]} onChange={noop} {...p} />, '選擇標籤'],
  ['DatePicker', (p) => <DatePicker disabled aria-label="到期日" {...p} />, '選擇日期'],
  ['DatePicker.Range', (p) => <DatePicker.Range disabled aria-label="期間" {...p} />, ['開始日', '結束日']],
  // 只填一端:空的那一端也是「停用又沒有值」(2026-12-22 規格核對抓到)
  ['DatePicker.Range(只有開始)', (p) => <DatePicker.Range disabled aria-label="期間" value={['2026-01-05', null]} onChange={noop} {...p} />, ['開始日', '結束日']],
  ['DatePicker.Range(只有結束)', (p) => <DatePicker.Range disabled aria-label="期間" value={[null, '2026-01-05']} onChange={noop} {...p} />, ['開始日', '結束日']],
  ['TimePicker', (p) => <TimePicker disabled aria-label="時間" {...p} />, '選擇時間'],
  ['PeoplePicker', (p) => <PeoplePicker disabled aria-label="負責人" people={[]} value={null} onChange={noop} {...p} />, '選擇負責人'],
]
// 停用來自外層 Field(自己沒寫 disabled)也一樣;Select 那兩格用 mode、Input 上面已有一格,不重複
DISABLED_EMPTY.push(...DISABLED_EMPTY.filter(([n]) => !/^(Select|Input)/.test(n)).map(([n, draw, placeholder]) => [n + ' · 外層 Field 停用', (p) => <Field disabled><FieldLabel>專案</FieldLabel>{draw({ disabled: undefined, ...p })}</Field>, placeholder]))
// 每格:[名字, 不傳, 傳 false]
const CASES = [
  ['Button badge', <Button>匯出</Button>, <Button badge={false}>匯出</Button>],
  ['Button 字(只有圖示)', <Button iconOnly startIcon={Star} aria-label="加星號" />, <Button iconOnly startIcon={Star} aria-label="加星號">{false}</Button>],
  ['Chip badge', <Chip variant="assist">本週到期</Chip>, <Chip variant="assist" badge={false}>本週到期</Chip>],
  ['Chip 字', <Chip variant="assist" startIcon={Star} aria-label="收藏" />, <Chip variant="assist" startIcon={Star} aria-label="收藏">{false}</Chip>],
  ['Tabs badge', <Tabs defaultValue="open"><TabsList aria-label="議題"><TabsTrigger value="open">進行中</TabsTrigger></TabsList></Tabs>, <Tabs defaultValue="open"><TabsList aria-label="議題"><TabsTrigger value="open" badge={false}>進行中</TabsTrigger></TabsList></Tabs>],
  ['Tabs inlineAction', <Tabs defaultValue="open"><TabsList aria-label="議題"><TabsTrigger value="open">進行中</TabsTrigger></TabsList></Tabs>, <Tabs defaultValue="open"><TabsList aria-label="議題"><TabsTrigger value="open" inlineAction={false}>進行中</TabsTrigger></TabsList></Tabs>],
  ['Tabs 字', <Tabs defaultValue="open"><TabsList aria-label="議題"><TabsTrigger value="open" startIcon={Star} aria-label="收藏" /></TabsList></Tabs>, <Tabs defaultValue="open"><TabsList aria-label="議題"><TabsTrigger value="open" startIcon={Star} aria-label="收藏">{false}</TabsTrigger></TabsList></Tabs>],
  ['SegmentedControl badge', <SegmentedControl type="single" defaultValue="list" aria-label="檢視"><SegmentedControlItem value="list">清單</SegmentedControlItem></SegmentedControl>, <SegmentedControl type="single" defaultValue="list" aria-label="檢視"><SegmentedControlItem value="list" badge={false}>清單</SegmentedControlItem></SegmentedControl>],
  ['SegmentedControl 字', <SegmentedControl type="single" defaultValue="list" aria-label="檢視"><SegmentedControlItem value="list" startIcon={Star} aria-label="清單" /></SegmentedControl>, <SegmentedControl type="single" defaultValue="list" aria-label="檢視"><SegmentedControlItem value="list" startIcon={Star} aria-label="清單">{false}</SegmentedControlItem></SegmentedControl>],
  ['DataTableCellContent description', <DataTableCellContent>陳雅婷</DataTableCellContent>, <DataTableCellContent description={false}>陳雅婷</DataTableCellContent>],
  ['FileUpload fileActions 回 false', <FileUpload files={FILES} />, <FileUpload files={FILES} fileActions={() => false} />],
  ['Notice endContent(× 前的分隔線)', <Notice title="同步完成" dismissible onDismiss={noop} />, <Notice title="同步完成" dismissible onDismiss={noop} endContent={false} />],
  ['ChromeHeader tabsSlot', <ChromeHeader>專案設定</ChromeHeader>, <ChromeHeader tabsSlot={false}>專案設定</ChromeHeader>],
  ['ChromeHeader leadingRail', <ChromeHeader>專案設定</ChromeHeader>, <ChromeHeader leadingRail={false}>專案設定</ChromeHeader>],
  ['SurfaceHeader tabsSlot', <SurfaceHeader>篩選條件</SurfaceHeader>, <SurfaceHeader tabsSlot={false}>篩選條件</SurfaceHeader>],
  ['SurfaceHeader actions / dismiss / back', <SurfaceHeader>篩選條件</SurfaceHeader>, <SurfaceHeader actions={false} dismiss={false} back={false}>篩選條件</SurfaceHeader>],
  ['SurfaceHeader actions(有 ×,分隔線)', <SurfaceHeader dismiss={<button type="button">×</button>}>篩選條件</SurfaceHeader>, <SurfaceHeader actions={false} dismiss={<button type="button">×</button>}>篩選條件</SurfaceHeader>],
  ['AppShell 右側面板標頭 actions', <AppShellAsideHeaderContent title="留言" onClose={noop} panelMinWidth={320} />, <AppShellAsideHeaderContent title="留言" onClose={noop} panelMinWidth={320} actions={false} />],
  ['行事曆來源列 actions', <CalendarEventSourceItem source={{ id: 'team', name: '產品團隊' }} visible onVisibleChange={noop} />, <CalendarEventSourceItem source={{ id: 'team', name: '產品團隊' }} visible onVisibleChange={noop} actions={false} />],
  ['Command shortcut', <Command><CommandList><CommandItem>開啟專案</CommandItem></CommandList></Command>, <Command><CommandList><CommandItem shortcut={false}>開啟專案</CommandItem></CommandList></Command>],
  ['Checkbox label', <Checkbox aria-label="同意條款" />, <Checkbox aria-label="同意條款" label={false} />],
  ['Switch label', <Switch aria-label="通知" />, <Switch aria-label="通知" label={false} />],
  ['Switch description', <Switch label="電子郵件通知" />, <Switch label="電子郵件通知" description={false} />],
  ['RadioGroup label', <RadioGroup aria-label="方案" defaultValue="pro"><RadioGroupItem value="pro" aria-label="專業版" /></RadioGroup>, <RadioGroup aria-label="方案" defaultValue="pro"><RadioGroupItem value="pro" aria-label="專業版" label={false} /></RadioGroup>],
  ['MenuItem tag', <MenuItem>重新命名</MenuItem>, <MenuItem tag={false}>重新命名</MenuItem>],
  ['MenuItem tag(帶說明的列)', <MenuItem description="每週一上午 9 點寄出" descriptionLineEndContent={<span>啟用中</span>}>週報</MenuItem>, <MenuItem description="每週一上午 9 點寄出" descriptionLineEndContent={<span>啟用中</span>} tag={false}>週報</MenuItem>],
  ['DropdownMenuItem badge', menu(<DropdownMenuItem description="跨專案找議題" descriptionLineEndContent={<span>⌘K</span>}>搜尋</DropdownMenuItem>), menu(<DropdownMenuItem description="跨專案找議題" descriptionLineEndContent={<span>⌘K</span>} badge={false}>搜尋</DropdownMenuItem>)],
  ['DropdownMenuItem tag', menu(<DropdownMenuItem description="指派給我的" descriptionLineEndContent={<span>3 筆</span>}>收件匣</DropdownMenuItem>), menu(<DropdownMenuItem description="指派給我的" descriptionLineEndContent={<span>3 筆</span>} tag={false}>收件匣</DropdownMenuItem>)],
  // 選單項的 badge 傳 0 / 空字串也當沒有:badge={count && <Badge/>} 數量 0 時交來的就是 0(要顯示 0 用 <Badge count={0} />)。tag 是空字串時不把 badge 推到第二行、不佔行尾;滑過才出現的操作旁邊,tag 是 0 不算有行尾
  ...[['0', 0], ['空字串', '']].map(([n, v]) => ['DropdownMenuItem badge ' + n, menu(<DropdownMenuItem>收件匣</DropdownMenuItem>), menu(<DropdownMenuItem badge={v}>收件匣</DropdownMenuItem>)]),
  ['DropdownMenuItem tag 空字串', menu(<DropdownMenuItem description="三則新留言" badge={<span>3</span>}>討論</DropdownMenuItem>), menu(<DropdownMenuItem description="三則新留言" badge={<span>3</span>} tag="">討論</DropdownMenuItem>)],
  ['MenuItem tag 空字串(有快捷鍵)', <MenuItem endContent={<span>⌘K</span>}>搜尋</MenuItem>, <MenuItem endContent={<span>⌘K</span>} tag="">搜尋</MenuItem>],
  ['MenuItem tag 0(滑過才出現的操作)', <MenuItem endContent={<ItemSuffix hoverReveal>改名</ItemSuffix>}>複製</MenuItem>, <MenuItem endContent={<ItemSuffix hoverReveal>改名</ItemSuffix>} tag={0}>複製</MenuItem>],
  ['SelectMenu footer', select({}), select({ footer: false })],
  ['AgentPanel 思考過程 currentStep', <AgentThinking open thinking steps={[<span key="1">已讀取 48 筆待辦</span>]} />, <AgentThinking open thinking steps={[<span key="1">已讀取 48 筆待辦</span>]} currentStep={false} />],
  ...['vertical', 'horizontal'].flatMap((o) => [
    ['Steps ' + o + ' 中間的條件步驟', steps(o, INFO, ACCOUNT, REVIEW), steps(o, INFO, false, ACCOUNT, null, REVIEW)],
    ['Steps ' + o + ' 最後的條件步驟', steps(o, INFO, ACCOUNT, REVIEW), steps(o, INFO, ACCOUNT, REVIEW, false)],
    ['Steps ' + o + ' Fragment 包兩步', steps(o, INFO, ACCOUNT, REVIEW), steps(o, INFO, <React.Fragment key="f">{ACCOUNT}{false}{REVIEW}</React.Fragment>)],
  ]),
  ['Carousel 條件圖片', slides(slide('正面'), slide('背面')), slides(slide('正面'), false, slide('背面'), null)],
  ['Carousel Fragment 包兩張', slides(slide('正面'), slide('背面')), slides(<React.Fragment key="f">{slide('正面')}{slide('背面')}</React.Fragment>)],
  // 容器靠子項做決定的,Fragment 包起來跟直接寫一樣(lib/flatten-children.ts)
  ['Fragment ChipGroup 溢出選單的項目數', chips(CHIPS), chips(wrapped(CHIPS))],
  ['Fragment RadioGroup 檢視的已選文字', plan(PLANS), plan(wrapped(PLANS))],
  ['Fragment AgentConversation 最後一則的工具列', talk(TALK), talk(wrapped(TALK))],
  ['Fragment Field 的標籤與說明', <Field><FieldLabel>專案名稱</FieldLabel><button type="button">付款改版</button><FieldDescription>最多 40 字</FieldDescription><FieldError>名稱重複</FieldError></Field>,
    <Field><><FieldLabel>專案名稱</FieldLabel><button type="button">付款改版</button></><><FieldDescription>最多 40 字</FieldDescription><FieldError>名稱重複</FieldError></></Field>],
  ...['vertical', 'horizontal'].map((o) => ['Fragment Steps ' + o + ' 的名稱、說明與內容', stepParts(o, PARTS), stepParts(o, wrapped(PARTS))]),
  // 固定項目整段沒成立(Fragment 包著 false)= 沒有固定項目:「⋯」不常駐(打開會是空的)、選單裡不多一條分隔線
  ['Fragment 群組收合鈕的固定項目沒成立', groupMenu(undefined), groupMenu(unmet)],
  ['Fragment 工具列末端「⋯」的固定項目沒成立', endMenu(undefined), endMenu(unmet)],
  ['Fragment 行事曆「…」的固定項目沒成立', monthMenu(undefined), monthMenu(unmet)],
  // 只供檢視的 Select 沒有值時畫「-」,欄位上寫了提示字也一樣(field-controls.spec.md「null / undefined 值」)
  ...['view', 'readonly'].flatMap((mode) => [['文字', {}], ['標籤', { display: 'tag' }], ...(mode === 'view' ? [['有箭頭', { showDisplayEndIcon: true }]] : [])]
    .map(([n, props]) => ['Select ' + mode + ' 空值有提示字(' + n + ')', statusSelect(mode, props), statusSelect(mode, { ...props, placeholder: '選擇類型' })])),
  // 停用又沒有值一律畫「-」,欄位上寫了提示字也一樣(同一節;2026-12-22 user「停用一律畫橫線」)
  ...DISABLED_EMPTY.map(([n, draw, placeholder]) => ['停用空值 ' + n, draw({}), draw({ placeholder })]),
  // 同一件事的另一種空值:空字串 / null 的欄位跟沒填一樣顯示占位(profile-card.spec.md「Info fields 缺值」)
  ['ProfileCard 預設欄位空字串', <ProfileCard name="Alice Chen" />, <ProfileCard name="Alice Chen" defaultFieldValues={{ employeeNumber: '' }} />],
  ['ProfileCard 狀態訊息空字串', <ProfileCard name="Alice Chen" status="busy" />, <ProfileCard name="Alice Chen" status="busy" statusMessage="" />],
  ...[['空字串', ''], ['null', null]].map(([n, v]) => ['ProfileCard 產品欄位 ' + n, <ProfileCard name="Alice Chen" fields={[{ label: '分機', value: '-' }]} />, <ProfileCard name="Alice Chen" fields={[{ label: '分機', value: v }]} />]),
  ['AppShell agent', shell({}), shell({ agent: false })],
  ['AppShell 右側面板 footer', shell({ aside: aside({}) }), shell({ aside: aside({ footer: false }) })],
]
// 量具看得到差別:真的有東西時必須跟不傳不同
const SENSE = ['Button badge 有東西', <Button>匯出</Button>, <Button badge={<span>3</span>}>匯出</Button>]
// 浮層與面板那幾格真的畫出了內容(浮層沒展開 / 面板回 null 時,不傳與傳 false 當然相同 = 沒有眼睛)
const VISIBLE = {
  'DropdownMenuItem badge': '搜尋', 'DropdownMenuItem badge 0': '收件匣', 'DropdownMenuItem badge 空字串': '收件匣', 'DropdownMenuItem tag': '收件匣', 'DropdownMenuItem tag 空字串': '討論', 'MenuItem tag 空字串(有快捷鍵)': '搜尋', 'MenuItem tag 0(滑過才出現的操作)': '複製', 'SelectMenu footer': '資安',
  'Fragment ChipGroup 溢出選單的項目數': '3', 'Fragment 群組收合鈕的固定項目沒成立': '更多格式', 'Fragment 工具列末端「⋯」的固定項目沒成立': '更多操作', 'Fragment 行事曆「…」的固定項目沒成立': '更多操作', 'Fragment RadioGroup 檢視的已選文字': '專業版', 'Fragment AgentConversation 最後一則的工具列': '共 3 筆', 'Fragment Field 的標籤與說明': '名稱重複', 'Fragment Steps vertical 的名稱、說明與內容': '公司名稱欄位', 'Fragment Steps horizontal 的名稱、說明與內容': '基本資料', 'Select readonly 空值有提示字(文字)': '>-<', ...Object.fromEntries(DISABLED_EMPTY.map(([n]) => ['停用空值 ' + n, /^(Input|Textarea)/.test(n) ? 'placeholder="-"' : '>-<'])),
  'Carousel 條件圖片': '共 2 張', 'Steps vertical 中間的條件步驟': '確認並送出',
  'AgentPanel 思考過程 currentStep': '已讀取 48 筆待辦', 'AppShell 右側面板 footer': '付款頁在 Safari 白畫面',
}
// 停用但有值:不帶「-」那個提示字(畫面看不出來,讀屏會多念;2026-12-22 逐狀態對照抓到)
const FILLED = { Input: html(<Input disabled aria-label="專案名稱" value="付款改版" onChange={noop} />), Textarea: html(<Textarea disabled aria-label="說明" value="補充背景" onChange={noop} />) }
// 打開 showPlaceholderWhenDisabled:要看得到的提示字(區間只填一端時,只有空的那一端)
const HINTS = DISABLED_EMPTY.map(([name, draw, placeholder]) => {
  const on = { placeholder, showPlaceholderWhenDisabled: true }
  const want = [placeholder].flat().filter((_, i) => !(name.includes('只有開始') && i === 0) && !(name.includes('只有結束') && i === 1))
  const locked = ['readonly', 'view'].map((mode) => ({ mode, off: html(draw({ disabled: false, mode, placeholder })), on: html(draw({ disabled: false, mode, ...on })) }))
  return { name, want, shown: html(draw(on)), dash: html(draw({})), noText: html(draw({ showPlaceholderWhenDisabled: true })), locked }
})
// (D) 麵包屑的一項:[畫法, 要不要多包一層]
const NO = <span>#12</span>, AREA = <span>北區</span>
const crumb = (item) => <Breadcrumb><BreadcrumbList><BreadcrumbItem>{item}</BreadcrumbItem></BreadcrumbList></Breadcrumb>
const CRUMBS = {
  '連結並排兩塊': [crumb(<BreadcrumbLink href="#">{NO}{AREA}</BreadcrumbLink>), false],
  '連結並排兩塊(Fragment)': [crumb(<BreadcrumbLink href="#"><>{NO}{AREA}</></BreadcrumbLink>), false],
  '連結是字加標籤': [crumb(<BreadcrumbLink href="#">客戶 <b>北區</b></BreadcrumbLink>), false],
  'asChild 並排兩塊': [crumb(<BreadcrumbLink asChild><a href="#">{NO}{AREA}</a></BreadcrumbLink>), false],
  '目前頁並排兩塊': [crumb(<BreadcrumbPage>{NO}{AREA}</BreadcrumbPage>), false],
  '連結一塊標籤': [crumb(<BreadcrumbLink href="#">{AREA}</BreadcrumbLink>), true],
  '連結是字加數字': [crumb(<BreadcrumbLink href="#">專案 ({12})</BreadcrumbLink>), true],
  'items 的 asChild 並排兩塊': [<Breadcrumb><BreadcrumbList items={[{ label: <a href="#">{NO}{AREA}</a>, asChild: true }, { label: '訂單' }]} /></Breadcrumb>, true],
}
const out = { crumbs: Object.entries(CRUMBS).map(([name, [el, wraps]]) => ({ name, wraps, html: html(el) })), visible: VISIBLE, filled: FILLED, hints: HINTS, cases: CASES.map(([name, a, b]) => ({ name, absent: html(a), falsy: html(b) })), sense: { name: SENSE[0], absent: html(SENSE[1]), present: html(SENSE[2]) } }
export { out }
`

/** hasSlotContent 改回 `node != null` 的突變(對照組):(A) 應該逐格紅 */
export const SELFTEST_MUTANT = { file: 'packages/design-system/src/lib/slot-content.ts', from: 'return node != null && node !== false', to: 'return node != null' }

/** Steps / Carousel 改回修前「React.Children.count 連空位、Fragment 當一個」的突變(對照組) */
const RAW_CHILDREN = 'const rawChildren = (nodes: React.ReactNode): React.ReactNode[] => { const raw: React.ReactNode[] = []; React.Children.forEach(nodes, (child) => { raw.push(child) }); return raw }\n'
export const COUNT_MUTANT = [
  { filter: /Steps[\\/]steps\.tsx$/, swaps: [['const stepsRootVariants = ', `${RAW_CHILDREN}const stepsRootVariants = `], ['flattenChildren(children), [children]', 'rawChildren(children), [children]'],
    ['items.filter(child => React.isValidElement(child)).length', 'items.length'], ['        itemsWithIndex.push(child)\n', '        position += 1\n        itemsWithIndex.push(child)\n']] },
  { filter: /Carousel[\\/]carousel\.tsx$/, swaps: [['const CarouselContent = ', `${RAW_CHILDREN}const CarouselContent = `], ['const slides = flattenChildren(children)', 'const slides = rawChildren(children)'],
    ['slides.filter((child) => React.isValidElement(child)).length', 'slides.length']] },
]

/** 攤平改回「Fragment 當一個子項」的突變(對照組) */
export const FRAGMENT_MUTANT = [
  { filter: /lib[\\/]flatten-children\.ts$/, swaps: [['child.type === React.Fragment', 'false']] },
]

/** 麵包屑改回「只看是不是純文字」、並排的標籤也包一層的突變((D) 的對照組) */
export const CRUMB_MUTANT = [
  { filter: /Breadcrumb[\\/]breadcrumb\.tsx$/, swaps: [[' || (parts.length > 1 && parts.some((part) => React.isValidElement(part)))', '']] },
]

/** ProfileCard 改回修前「只有 null / undefined 才算缺、產品欄位不看」、Select / Input / Textarea 改回修前「檢視、停用也畫提示字」的突變(對照組) */
export const FIELD_MUTANT = [
  { filter: /ProfileCard[\\/]profile-card\.tsx$/, swaps: [["(value: React.ReactNode) => value == null || value === ''", '(value: React.ReactNode) => value == null'],
    ['f.value === FIELD_PLACEHOLDER || isMissingFieldValue(f.value)', 'f.value === FIELD_PLACEHOLDER']] },
  { filter: /Select[\\/]select\.tsx$/, swaps: [['function ReadonlyDisplay({', 'function ReadonlyDisplay({ placeholder,'], ['<ReadonlyDisplay frameRef={frameRef} mode=', '<ReadonlyDisplay placeholder={placeholder} frameRef={frameRef} mode='],
    ['const emptyDisplay = useFieldEmptyDisplay(whenDisabled)', 'const dash = useFieldEmptyDisplay(whenDisabled), emptyDisplay = placeholder ?? dash']] },
  // Input 與 Textarea 的提示字同一處,一處改壞兩個元件的那幾格都要紅
  { filter: /Field[\\/]text-control\.tsx$/, swaps: [['disabled && displayValue == null ? emptyDisplay : props.placeholder', 'props.placeholder']] },
  { filter: /DatePicker[\\/]date-picker\.tsx$/, swaps: [['{startIso ? startText : startEmpty}</span>\n              <ArrowRight', '{startIso ? startText : resolvedPlaceholder[0]}</span>\n              <ArrowRight'],
    ['{endIso ? endText : endEmpty}</span>\n            </>', '{endIso ? endText : resolvedPlaceholder[1]}</span>\n            </>']] },
]

/** 停用時的提示字:一律不畫 / 唯讀與檢視也畫,兩種改壞(對照組;所有欄位同一支 disabledPlaceholder) */
const HINT_RULE = "return mode === 'disabled' && show ? placeholder || undefined : undefined"
export const HINT_MUTANTS = {
  hintNever: [{ filter: /Field[\\/]field-context\.ts$/, swaps: [[HINT_RULE, 'return undefined']] }],
  hintLocked: [{ filter: /Field[\\/]field-context\.ts$/, swaps: [[HINT_RULE, 'return show ? placeholder || undefined : undefined']] }],
}

/** 選單項的 badge 與 tag 改回只看 hasSlotContent(0 與空字串算有東西)的突變(對照組) */
export const BADGE_MUTANT = [
  { filter: /DropdownMenu[\\/]dropdown-menu\.tsx$/, swaps: [["const [tag, badge] = [tagProp === '' ? undefined : tagProp, badgeProp || undefined]", 'const [tag, badge] = [tagProp, badgeProp]']] },
]
/** 選單列(MenuItem)的 tag:空字串照樣成盒、0 照樣算有行尾,兩種改壞各一條(對照組) */
export const TAG_MUTANTS = {
  tagEmpty: [{ filter: /Menu[\\/]menu-item\.tsx$/, swaps: [["const tag = tagProp === '' ? undefined : tagProp", 'const tag = tagProp']] }],
  tagZero: [{ filter: /Menu[\\/]menu-item\.tsx$/, swaps: [['!!revealSuffix && (!!tag || lineEndsInContent)', '!!revealSuffix && (hasSlotContent(tag) || lineEndsInContent)']] }],
}

/** mutate:false = 現行;true = SELFTEST_MUTANT;'count' = COUNT_MUTANT;'field' = FIELD_MUTANT;'fragment' = FRAGMENT_MUTANT;'crumb' = CRUMB_MUTANT;'badge' = BADGE_MUTANT;'tagEmpty' / 'tagZero' = TAG_MUTANTS;'hintNever' / 'hintLocked' = HINT_MUTANTS */
const SWAPS = { field: FIELD_MUTANT, count: COUNT_MUTANT, fragment: FRAGMENT_MUTANT, crumb: CRUMB_MUTANT, badge: BADGE_MUTANT, ...TAG_MUTANTS, ...HINT_MUTANTS }
export async function measure({ mutate = false } = {}) {
  mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })
  // 浮層的 Portal 在靜態渲染下不畫(要 document):換成就地畫的 div(只換 Portal 與 Root,其餘匯出照真的套件,它多匯出什麼都跟著有);浮層「打開的那一輪先不畫」(overlay-portal.tsx Layer)在只跑一輪的靜態渲染下永遠不畫,換成第一輪就畫;右側面板的寬要瀏覽器量,換成固定值。這些替身都不碰被測的插槽判斷。
  const inPlace = {
    name: 'render-in-place',
    setup(b) {
      // 替身自己 import 的那一份放行,照平常解析到真的套件
      b.onResolve({ filter: /^@radix-ui\/react-portal$/ }, (args) => (args.namespace === 'slot-probe' ? undefined : { path: 'portal', namespace: 'slot-probe' }))
      b.onLoad({ filter: /.*/, namespace: 'slot-probe' }, () => ({
        contents: "import * as React from 'react'\nexport * from '@radix-ui/react-portal'\nexport const Portal = React.forwardRef(({ container, asChild, ...props }, ref) => <div ref={ref} {...props} />)\nexport const Root = Portal\n",
        loader: 'tsx', resolveDir: ROOT,
      }))
      b.onLoad({ filter: /lib[\\/]overlay-portal\.tsx$/ }, async (args) => {
        const { readFileSync } = await import('node:fs')
        const src = readFileSync(args.path, 'utf8')
        const wait = 'const [ready, setReady] = React.useState(false)'
        if (src.split(wait).length !== 2) throw new Error('替身點找不到(儀器失效):overlay-portal.tsx 的 Layer 已改寫')
        return { contents: src.replace(wait, wait.replace('false', 'true')), loader: 'tsx' }
      })
      // ChipGroup 的溢出選單鈕要量得到捲動才畫:固定成「放不下」
      b.onLoad({ filter: /Chip[\\/]chip\.tsx$/ }, async (args) => {
        const { readFileSync } = await import('node:fs')
        const src = readFileSync(args.path, 'utf8')
        const hook = 'useScrollEdges<HTMLDivElement>()'
        if (!src.includes(hook)) throw new Error('替身點找不到(儀器失效):chip.tsx 的 useScrollEdges 已改名')
        return { contents: src.replaceAll(hook, `{ ...${hook}, canScroll: true }`), loader: 'tsx' }
      })
      b.onLoad({ filter: /AppShell[\\/]app-shell-context\.ts$/ }, async (args) => {
        const { readFileSync } = await import('node:fs')
        const src = readFileSync(args.path, 'utf8')
        const decl = 'export function useAppShellPanel('
        if (!src.includes(decl)) throw new Error('替身點找不到(儀器失效):app-shell-context.ts 的 useAppShellPanel 已改名')
        return { contents: `${src.replace(decl, 'export function measuredAppShellPanel(')}\nexport const useAppShellPanel = () => ({ display: 'side-by-side', width: 360, range: { min: 320, initial: 360, max: 640 }, onResize() {}, onResizeCommit() {}, onDraggingChange() {} })\n`, loader: 'ts' }
      })
    },
  }
  const swapMutant = {
    name: 'swap-mutant',
    setup(b) {
      for (const { filter, swaps } of SWAPS[mutate]) b.onLoad({ filter }, async (args) => {
        const { readFileSync } = await import('node:fs')
        let src = readFileSync(args.path, 'utf8')
        for (const [from, to] of swaps) {
          if (src.split(from).length !== 2) throw new Error(`突變點找不到(儀器失效):${args.path} 的「${from.trim()}」,更新 COUNT_MUTANT / FIELD_MUTANT / FRAGMENT_MUTANT / CRUMB_MUTANT / BADGE_MUTANT / TAG_MUTANTS / HINT_MUTANTS`)
          src = src.replace(from, () => to)
        }
        return { contents: src, loader: args.path.endsWith('.ts') ? 'ts' : 'tsx' }
      })
    },
  }
  const plugins = typeof mutate === 'string' ? [inPlace, swapMutant] : mutate ? [inPlace, {
    name: 'slot-content-mutant',
    setup(b) {
      b.onLoad({ filter: /lib[\\/]slot-content\.ts$/ }, async (args) => {
        const { readFileSync } = await import('node:fs')
        const src = readFileSync(args.path, 'utf8')
        if (!src.includes(SELFTEST_MUTANT.from)) throw new Error('突變點找不到(儀器失效):slot-content.ts 已改寫,更新 SELFTEST_MUTANT')
        return { contents: src.replace(SELFTEST_MUTANT.from, SELFTEST_MUTANT.to), loader: 'ts' }
      })
    },
  }] : [inPlace]
  const outName = mutate === 'hintNever' ? 'slot-content-false-probe-hint-never-mutant.mjs' : mutate === 'hintLocked' ? 'slot-content-false-probe-hint-locked-mutant.mjs' : mutate === 'crumb' ? 'slot-content-false-probe-crumb-mutant.mjs' : mutate === 'tagEmpty' ? 'slot-content-false-probe-tag-empty-mutant.mjs' : mutate === 'tagZero' ? 'slot-content-false-probe-tag-zero-mutant.mjs' : mutate === 'badge' ? 'slot-content-false-probe-badge-mutant.mjs' : mutate === 'fragment' ? 'slot-content-false-probe-fragment-mutant.mjs' : mutate === 'field' ? 'slot-content-false-probe-field-mutant.mjs' : mutate === 'count' ? 'slot-content-false-probe-count-mutant.mjs' : mutate ? 'slot-content-false-probe-mutant.mjs' : 'slot-content-false-probe.mjs'
  let built
  try {
    built = await build({
      stdin: { contents: PROBE, resolveDir: ROOT, loader: 'tsx', sourcefile: 'slot-content-false-probe.tsx' },
      bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', logLevel: 'silent',
      tsconfig: join(ROOT, 'tsconfig.app.json'), loader: { '.css': 'empty' },
      define: { 'process.env.NODE_ENV': '"production"' },
      minifyWhitespace: true, legalComments: 'none', metafile: true, plugins,
      banner: { js: "import { createRequire as __slotProbeRequire } from 'node:module'; const require = __slotProbeRequire(import.meta.url);" },
      outfile: join(ROOT, 'scripts/.gate-bundles', outName),
    })
  } catch (error) {
    throw new Error(`esbuild 打包失敗:\n${(error.errors ?? []).map((e) => e.text).join('\n') || error.message}`)
  }
  const foreign = foreignModulesInMeta(built.metafile, { cwd: ROOT })
  if (foreign.length) throw new Error(`前提不成立(儀器失效):探針打包進 repo 以外的 node_modules 檔 ${foreign.length} 個(例 ${foreign.slice(0, 3).join('、')})`)
  // import() 只准字面字串(scripts/.gate-bundles/README.md)
  const mod = mutate === 'hintNever' ? await import('../.gate-bundles/slot-content-false-probe-hint-never-mutant.mjs') : mutate === 'hintLocked' ? await import('../.gate-bundles/slot-content-false-probe-hint-locked-mutant.mjs') : mutate === 'crumb' ? await import('../.gate-bundles/slot-content-false-probe-crumb-mutant.mjs') : mutate === 'tagEmpty' ? await import('../.gate-bundles/slot-content-false-probe-tag-empty-mutant.mjs') : mutate === 'tagZero' ? await import('../.gate-bundles/slot-content-false-probe-tag-zero-mutant.mjs') : mutate === 'badge' ? await import('../.gate-bundles/slot-content-false-probe-badge-mutant.mjs') : mutate === 'fragment' ? await import('../.gate-bundles/slot-content-false-probe-fragment-mutant.mjs') : mutate === 'field' ? await import('../.gate-bundles/slot-content-false-probe-field-mutant.mjs') : mutate === 'count' ? await import('../.gate-bundles/slot-content-false-probe-count-mutant.mjs') : mutate ? await import('../.gate-bundles/slot-content-false-probe-mutant.mjs') : await import('../.gate-bundles/slot-content-false-probe.mjs')
  if (!mod.out || !Array.isArray(mod.out.cases)) throw new Error('探針沒有輸出(儀器失效)')
  return JSON.parse(JSON.stringify(mod.out))
}

/** (A) 判定(純函式):回 [{ name, problem }] */
export function caseProblems(out) {
  const problems = []
  for (const c of out.cases) {
    if (c.absent.startsWith('RENDER_ERROR') || c.falsy.startsWith('RENDER_ERROR')) problems.push({ name: c.name, problem: `渲染失敗(儀器失效):${c.absent.startsWith('RENDER_ERROR') ? c.absent : c.falsy}` })
    else if (out.visible?.[c.name] && !c.absent.includes(out.visible[c.name])) problems.push({ name: c.name, problem: `內容沒有畫出來(儀器失效):HTML 裡找不到「${out.visible[c.name]}」` })
    else if (c.absent !== c.falsy) problems.push({ name: c.name, problem: '傳 false 的 DOM 跟不傳不同' })
  }
  return problems
}

/** 停用時的提示字(純函式):回 { shown: 該畫沒畫(或顏色不對、還留著「-」)的欄位, extra: 不該受影響卻變了的「欄位 · 情況」 } */
export function hintProblems(out) {
  const shown = [], extra = []
  for (const { name, want, shown: on, dash, noText, locked } of out.hints) {
    const htmls = [on, dash, noText, ...locked.flatMap((l) => [l.off, l.on])]
    const broken = htmls.find((h) => h.startsWith('RENDER_ERROR'))
    if (broken) throw new Error(`渲染失敗(儀器失效):${name} ${broken}`)
    // 「-」= 原生輸入元素的提示字,或某一段字剛好只有「-」
    const hasDash = (h) => /placeholder="-"|>-</u.test(h)
    if (!hasDash(dash)) throw new Error(`沒打開時找不到「-」(儀器失效):${name} ${dash}`)
    const drawn = (text) => [...on.matchAll(/<[^>]+>[^<]*/gu)].some(([tag]) => tag.includes(`placeholder="${text}"`) ? /placeholder:text-fg-disabled/u.test(tag) : tag.endsWith(`>${text}`) && /[" ]text-fg-disabled[" ]/u.test(tag))
    if (!want.length || !want.every(drawn) || hasDash(on)) shown.push(name)
    if (noText !== dash) extra.push(`${name} · 沒寫提示字`)
    for (const { mode, off, on: opened } of locked) if (off !== opened) extra.push(`${name} · ${mode}`)
  }
  return { shown, extra }
}

/** (D) 判定(純函式):那一項裡的內容外面有沒有多一層截斷用的 span,跟該不該有對不上的名字 */
export function crumbProblems(out) {
  return out.crumbs.filter(({ html, wraps }) => {
    const item = /<li[^>]*>\s*<(a|span)\b[^>]*>(.*?)<\/\1><\/li>/su.exec(html)?.[2]
    if (item == null) throw new Error(`麵包屑的一項沒有畫出來(儀器失效):${html.slice(0, 200)}`)
    return /^<span[^>]*\btruncate\b/u.test(item) !== wraps
  }).map(({ name }) => name)
}

// ── (B) 型別掃描 ──────────────────────────────────────────────────────────────
/**
 * 不是「要不要畫這個位置」的 nullish 比較(檔 + 原文 → 理由)。行號會動,所以用原文比;原始碼裡找不到 = 表過期 → 紅。
 * 同一串 && / || 裡已排掉 false / boolean 的,不必列(自動認)。
 */
export const ALLOW = [
  { file: 'packages/design-system/src/components/Breadcrumb/breadcrumb.tsx', expr: 'node.props.children == null', why: '取連結的純文字(plainTextOf);false 子節點在下一層 plainTextOf 本來就回空字串,不決定畫不畫' },
  { file: 'packages/design-system/src/components/Breadcrumb/breadcrumb.tsx', expr: 'content == null', why: 'items 寫法的 asChild 項取純文字決定要不要包截斷層;連結一定有字,false 不是可用的連結內容' },
  { file: 'packages/design-system/src/components/Button/button.tsx', expr: 'v !== undefined', why: '開發期提醒列出「沒有盒子的連結」會忽略哪些參數,不決定畫面' },
  { file: 'packages/design-system/src/components/Button/button.tsx', expr: 'v !== null', why: '同上一格' },
  { file: 'packages/design-system/src/components/ProfileCard/profile-card.tsx', expr: 'value == null', why: '預設欄位的值有沒有填(開發期列出缺漏的鍵),不決定畫不畫位置' },
  { file: 'packages/design-system/src/components/Tabs/tabs-trailing.tsx', expr: 'endContent === undefined', why: '尾端插槽:沒傳才回 null,傳了再經下一行 typeof boolean 排掉(resolveTabsEndContent)' },
  { file: 'packages/design-system/src/components/Tabs/tabs-trailing.tsx', expr: 'node === null', why: 'resolveTabsEndContent 的回傳(已排掉 boolean / 空字串)' },
  { file: 'packages/design-system/src/components/Tabs/tabs.tsx', expr: 'endContent !== undefined', why: '刻意只看「有沒有傳」,所以字面 endContent={false} 的 DOM 跟不傳不同(捲動區 class 是 flex-[0_1_auto] 不是 flex-1,並多掛一個回 null 的 TabsEndSlot;畫面上不多任何東西):外框形狀不隨函式這一次回什麼變(捲動容器不重掛),畫不畫由 resolveTabsEndContent 判(已排掉 boolean)' },
  { file: 'packages/design-system/src/components/Tabs/tabs.tsx', expr: 'resolveTabsEndContent(endContent, canScroll) !== null', why: '同上(回傳已排掉 boolean)' },
  { file: 'packages/design-system/src/components/DataTable/data-table.tsx', expr: 'cellStartContent(colType, meta, cell.row.original) != null', why: 'cellStartContent(lib/navigate-valued.ts)已把 false 換成 null' },
  { file: 'packages/design-system/src/components/FileUpload/file-upload.tsx', expr: 'product != null', why: 'product 只存 isRenderableNode 過的值(file-upload.tsx productActions.set 前已排掉 boolean / 空字串),由 (A)「FileUpload fileActions 回 false」格守' },
  { file: 'packages/design-system/src/components/Calendar/_calendar-demo.tsx', expr: 'extra == null', why: '範例用的示範資料(不出貨的 demo helper),extraActions 只回 null 或節點' },
]

const OPS = ['ExclamationEqualsToken', 'ExclamationEqualsEqualsToken', 'EqualsEqualsToken', 'EqualsEqualsEqualsToken']

/** (B) 掃描:回 { files, hits: [{ file, line, expr, operand, ok, why }] }。`extra` = 額外塞進來的假檔(對照組用){ name, text } */
export function scanNullishReactNode({ extra } = {}) {
  const cfgPath = join(ROOT, 'packages/design-system/tsconfig.json')
  const cfg = ts.readConfigFile(cfgPath, ts.sys.readFile)
  const parsed = ts.parseJsonConfigFileContent(cfg.config, ts.sys, dirname(cfgPath))
  const fileNames = [...parsed.fileNames]
  const host = ts.createCompilerHost({ ...parsed.options, noEmit: true })
  if (extra) {
    const abs = join(ROOT, 'packages/design-system/src', extra.name)
    fileNames.push(abs)
    const orig = host.getSourceFile.bind(host)
    host.getSourceFile = (name, lang, ...rest) => name === abs ? ts.createSourceFile(name, extra.text, lang, true, ts.ScriptKind.TSX) : orig(name, lang, ...rest)
    const origExists = host.fileExists.bind(host)
    host.fileExists = (name) => name === abs || origExists(name)
  }
  const program = ts.createProgram(fileNames, { ...parsed.options, noEmit: true }, host)
  const checker = program.getTypeChecker()
  const opKinds = new Set(OPS.map((k) => ts.SyntaxKind[k]))
  const isNullish = (n) => n.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(n) && n.text === 'undefined')
  const nodeish = (t) => {
    const parts = t.isUnion() ? t.types : [t]
    return parts.some((p) => (p.flags & ts.TypeFlags.BooleanLiteral) && checker.typeToString(p) === 'false') && parts.some((p) => /ReactElement|ReactPortal/.test(checker.typeToString(p)))
  }
  const srcRoot = join(ROOT, 'packages/design-system/src')
  const hits = []
  let files = 0
  for (const sf of program.getSourceFiles()) {
    if (!sf.fileName.startsWith(srcRoot)) continue
    files++
    const rel = relative(ROOT, sf.fileName)
    const visit = (n) => {
      if (ts.isBinaryExpression(n) && opKinds.has(n.operatorToken.kind)) {
        const operand = isNullish(n.right) ? n.left : isNullish(n.left) ? n.right : null
        if (operand && nodeish(checker.getTypeAtLocation(operand))) {
          const opText = operand.getText(sf)
          // 同一串 && / || 往上找:同一個 operand 也排掉 false / boolean → 自動算過
          let top = n
          while (top.parent && ts.isBinaryExpression(top.parent) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken].includes(top.parent.operatorToken.kind)) top = top.parent
          while (top.parent && ts.isParenthesizedExpression(top.parent)) top = top.parent
          const chain = top.getText(sf).replace(/\s+/g, ' ')
          const esc = opText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          const selfGuard = new RegExp(`${esc} (?:!==|===) false\\b|typeof ${esc} (?:!==|===) 'boolean'`).test(chain)
          const allow = ALLOW.find((a) => a.file === rel && a.expr === n.getText(sf))
          const { line } = sf.getLineAndCharacterOfPosition(n.getStart(sf))
          hits.push({ file: rel, line: line + 1, expr: n.getText(sf), operand: opText, ok: selfGuard || !!allow, why: selfGuard ? '同一串排掉了 false' : allow?.why ?? null })
        }
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }
  return { files, hits }
}

/** ALLOW 表裡在掃描結果找不到的格(表過期) */
export function staleAllow(hits) {
  return ALLOW.filter((a) => !hits.some((h) => h.file === a.file && h.expr === a.expr))
}

// ── 測試 ────────────────────────────────────────────────────────────────────
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain || process.env.NODE_TEST_CONTEXT) {
  test('(A) 傳 false 的 DOM = 不傳(逐元件)', async () => {
    const out = await measure()
    assert.notEqual(out.sense.absent, out.sense.present, '量具沒有眼睛:badge 真的有東西時 HTML 也跟不傳一樣')
    assert.ok(!out.sense.absent.startsWith('RENDER_ERROR'), out.sense.absent)
    const problems = caseProblems(out)
    assert.deepEqual(problems, [], problems.map((p) => `${p.name}:${p.problem}`).join('\n'))
    assert.ok(out.cases.length >= 32, `格數 ${out.cases.length}`)
    for (const [name, value] of [['Input', '付款改版'], ['Textarea', '補充背景']]) {
      assert.ok(out.filled[name].includes(value), `停用有值的 ${name} 沒畫出值(儀器失效):${out.filled[name]}`)
      assert.ok(!out.filled[name].includes('placeholder='), `停用有值的 ${name} 不該帶提示字:${out.filled[name]}`)
    }
  })

  test('(A) 停用時打開提示字:每一種欄位都畫自己寫的那一句,其他情況不變', async () => {
    const out = await measure()
    assert.equal(out.hints.length, 24, `欄位格數 ${out.hints.length}(應 24)`)
    assert.deepEqual(hintProblems(out), { shown: [], extra: [] })
  })

  test('(A) 對照組:提示字一律不畫時每一格紅;唯讀、檢視也畫時逐一紅', async () => {
    const never = await measure({ mutate: 'hintNever' })
    assert.deepEqual(hintProblems(never), { shown: never.hints.map((h) => h.name), extra: [] })
    const { shown, extra } = hintProblems(await measure({ mutate: 'hintLocked' }))
    assert.deepEqual(shown, [])
    for (const { name } of never.hints) assert.ok(extra.includes(`${name} · readonly`), `對照組沒紅:${name} 唯讀(量具看不到差別)`)
    // 檢視:LinkInput / Combobox / DatePicker.Range 的檢視那一支不讀提示字,改壞了也不變;其餘都要紅
    for (const { name } of never.hints.filter((h) => !/^(LinkInput|Combobox|DatePicker\.Range)/.test(h.name))) assert.ok(extra.includes(`${name} · view`), `對照組沒紅:${name} 檢視(量具看不到差別)`)
  })

  test('(A) 對照組:hasSlotContent 改回 != null 時 badge / 字 / 插槽格逐一紅', async () => {
    const out = await measure({ mutate: true })
    const red = new Set(caseProblems(out).map((p) => p.name))
    for (const name of ['Button badge', 'Chip badge', 'Tabs badge', 'Tabs inlineAction', 'SegmentedControl badge', 'DataTableCellContent description', 'Notice endContent(× 前的分隔線)', 'ChromeHeader tabsSlot', 'SurfaceHeader actions(有 ×,分隔線)', 'AppShell 右側面板標頭 actions', '行事曆來源列 actions', 'Checkbox label', 'Switch label', 'RadioGroup label', 'MenuItem tag(帶說明的列)', 'DropdownMenuItem tag', 'SelectMenu footer', 'AgentPanel 思考過程 currentStep', 'AppShell agent', 'AppShell 右側面板 footer']) {
      assert.ok(red.has(name), `對照組沒紅:${name}(量具看不到差別)`)
    }
    // FileUpload 那一格不經 hasSlotContent(isRenderableNode 先排掉),突變後仍綠;選單項的 badge 先把 0、空字串與 false 收成沒有(下面 'badge' 那一組對照);沒有說明 / 行尾操作的 MenuItem tag 不組行尾容器,突變後也不變(帶說明的那一格會紅)
    assert.ok(!red.has('FileUpload fileActions 回 false'), 'FileUpload 那一格不該受 hasSlotContent 突變影響')
  })

  test('(A) 對照組:Steps / Carousel 連空位一起數時,條件步驟與條件圖片那幾格逐一紅、其他格不變', async () => {
    const out = await measure({ mutate: 'count' })
    const expected = out.cases.map((c) => c.name).filter((name) => /^(Steps|Carousel) /.test(name))
    assert.equal(expected.length, 8, `Steps / Carousel 的格數 ${expected.length}(應 8)`)
    assert.deepEqual(caseProblems(out).filter((p) => p.problem === '傳 false 的 DOM 跟不傳不同').map((p) => p.name), expected)
  })

  test('(A) 對照組:攤平看不進 Fragment 時,Fragment 那幾格逐一紅、其他格不變', async () => {
    const out = await measure({ mutate: 'fragment' })
    const expected = out.cases.map((c) => c.name).filter((name) => name.includes('Fragment ')) // Steps / Carousel 也用同一支 flattenChildren
    assert.equal(expected.length, 12, `Fragment 的格數 ${expected.length}(應 12)`)
    assert.deepEqual(caseProblems(out).map((p) => p.name), expected)
  })

  test('(A) 對照組:ProfileCard 不把空字串當缺值、檢視與停用也畫提示字時,那幾格逐一紅、其他格不變', async () => {
    const out = await measure({ mutate: 'field' })
    const expected = out.cases.map((c) => c.name).filter((name) => /^(ProfileCard |Select |停用空值 (Input|Textarea|Select|DatePicker\.Range\(只有))/.test(name))
    assert.equal(expected.length, 19, `ProfileCard / Select / 停用空值的格數 ${expected.length}(應 19)`)
    assert.deepEqual(caseProblems(out).map((p) => p.name), expected)
  })

  test('(A) 對照組:選單項的 badge 與 tag 把 0 與空字串當有東西時,那三格紅、其他格不變', async () => {
    const out = await measure({ mutate: 'badge' })
    assert.deepEqual(caseProblems(out).map((p) => p.name), ['DropdownMenuItem badge 0', 'DropdownMenuItem badge 空字串', 'DropdownMenuItem tag 空字串'])
  })

  for (const [mutate, name] of [['tagEmpty', 'MenuItem tag 空字串(有快捷鍵)'], ['tagZero', 'MenuItem tag 0(滑過才出現的操作)']]) test(`(A) 對照組:選單列的 tag 改壞(${mutate})時,剛好「${name}」那一格紅`, async () => {
    assert.deepEqual(caseProblems(await measure({ mutate })).map((p) => p.name), [name])
  })

  test('(B) DS 原始碼的 ReactNode 位置都排掉 false(型別掃描)', () => {
    const { files, hits } = scanNullishReactNode()
    assert.ok(files > 200, `掃到的檔太少(儀器失效):${files}`)
    assert.ok(hits.length > 10, `命中太少(儀器失效):${hits.length}`)
    const bad = hits.filter((h) => !h.ok)
    assert.deepEqual(bad.map((h) => `${h.file}:${h.line} ${h.expr}`), [], '這些位置用 != null / === undefined 判 ReactNode,沒排掉 false:改用 lib/slot-content.ts hasSlotContent,或(不是畫不畫位置的判斷)列進 ALLOW 寫理由')
    const stale = staleAllow(hits)
    assert.deepEqual(stale.map((a) => `${a.file} ${a.expr}`), [], 'ALLOW 表有過期的格(原始碼已找不到那一句)')
  })

  test('(C) ref 合流:清理函式只在 consumer 有回傳時才回傳,收回時各得其所', async () => {
    const { composeRefs } = await import('../../packages/design-system/src/lib/compose-refs.ts')
    const el = { tag: 'header' }
    const seen = []
    const own = { current: null }
    const cleanup = composeRefs(own, (node) => { seen.push(['consumer', node]); return () => seen.push(['清理']) }, undefined)(el)
    assert.equal(own.current, el)
    assert.equal(typeof cleanup, 'function', 'consumer 回傳了清理函式,合流後卻沒交回給 React')
    cleanup()
    assert.equal(own.current, null, 'DS 自己那份 ref 沒有收回')
    assert.deepEqual(seen, [['consumer', el], ['清理']], '有清理函式時不得再給 consumer null')
    const plain = composeRefs(own, (node) => { seen.push(['沒有清理', node]) })
    assert.equal(plain(el), undefined, '沒有人回傳清理函式就不得回傳(React 18 會警告)')
    plain(null)
    assert.deepEqual(seen.slice(2), [['沒有清理', el], ['沒有清理', null]])
  })

  test('(D) 麵包屑一項裡並排的標籤不多包一層,其餘照舊包截斷層', async () => {
    assert.deepEqual(crumbProblems(await measure()), [], '麵包屑的截斷層包錯了:並排兩塊標籤要是連結的直接子元素(中間 8px 由連結給)')
    const mutated = await measure({ mutate: 'crumb' })
    assert.deepEqual(crumbProblems(mutated), mutated.crumbs.filter((c) => !c.wraps).map((c) => c.name), '對照組:並排的標籤也包一層時,那幾格要逐一紅、其他格不變')
  })

  test('(B) 對照組:多塞一行沒排掉 false 的 badge 判斷必紅', () => {
    const extra = { name: '__slot_probe_fixture__.tsx', text: "import * as React from 'react'\nexport function Probe({ badge }: { badge?: React.ReactNode }) { return badge != null ? <span>{badge}</span> : null }\n" }
    const { hits } = scanNullishReactNode({ extra })
    const bad = hits.filter((h) => !h.ok)
    assert.ok(bad.some((h) => h.file.endsWith('__slot_probe_fixture__.tsx') && h.expr === 'badge != null'), '假檔的 badge != null 沒被指名')
  })
}
