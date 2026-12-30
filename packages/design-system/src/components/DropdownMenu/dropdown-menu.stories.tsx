// @story-history: isOverlay OpenSnapshot / hasInteractiveStates Disabled 由 anatomy.stories.tsx StateBehavior + Inspector auto-compile owns(2026-05-15 F-migration);showcase 展示真實多選 / 角色切換 / Checkbox 整合情境。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Trash2, Copy, Pencil, ExternalLink, ChevronDown, FileText, FileSpreadsheet, CalendarClock, MessageSquare, ListCollapse, Rows3, RotateCcw, FolderInput, Link, Share2, UserPlus, Eye, Hash, MoveHorizontal, Languages, MoreVertical, Download, Paperclip, Settings, Layers } from 'lucide-react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { WORK_ITEM_STATUSES, WORK_ITEM_TYPES, workItemTypeBadge } from '@/design-system/stories-helpers/scene/work-item-type'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuCheckboxItem, DropdownMenuRadioGroup, DropdownMenuRadioItem,
  DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuGroup, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent,
} from './dropdown-menu'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { Badge } from '@/design-system/components/Badge/badge'
import { demoPersonPhoto, samplePersonCard } from '@/design-system/stories-helpers/scene/person-card'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { STORAGE_BINS } from '@/design-system/stories-helpers/data/storage-bins'

const meta: Meta = {
  title: 'Design System/Components/DropdownMenu/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '按下按鈕，選擇次要動作或立即調整設定。主要動作直接放按鈕，表單選值用 Select。' } },
  },
}
export default meta

// ── 基本 ──

export const Default: StoryObj = {
  name: '基本',
  parameters: { docs: { description: { story: '打開「操作」。數量、外開箭頭和快捷鍵各自成組。' } } },
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="tertiary" endIcon={ChevronDown}>操作</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {/* 同一組裡右邊放同一種東西:數量、前往別處的箭頭、快捷鍵各一組(menu-item.spec.md「後綴的位置與對齊」) */}
        <DropdownMenuItem startIcon={MessageSquare} badge={<Badge count={3} aria-label="3 則留言" />} onSelect={fn().mockName('開啟留言')}>
          留言
        </DropdownMenuItem>
        <DropdownMenuItem startIcon={Paperclip} badge={<Badge count={2} aria-label="2 個附件" />} onSelect={fn().mockName('開啟附件')}>
          附件
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem startIcon={Pencil} endIcon={ExternalLink} onSelect={fn().mockName('在雲端硬碟編輯')}>
          在雲端硬碟編輯
        </DropdownMenuItem>
        <DropdownMenuItem startIcon={Eye} endIcon={ExternalLink} onSelect={fn().mockName('在新分頁預覽')}>
          在新分頁預覽
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem startIcon={Copy} shortcut="⌘C" onSelect={fn().mockName('複製檔案')}>
          複製
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem startIcon={Trash2} shortcut="⌘⌫" className="text-error" onSelect={fn().mockName('刪除檔案')}>
          刪除
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
}

// ── 群組 + Label ──
// 一般動作選單用 raw DropdownMenu(account-menu.spec.md「何時不用」:排序 / 匯出 / row actions);帳號選單由 AccountMenu 負責

// 量測依據 visual-assertions.json;讀者看的在「開關項」(兩組之間自動加線)與「勾選項」(群組標題)
export const Groups: StoryObj = {
  name: '群組',
  tags: ['test-only'],
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="tertiary" endIcon={ChevronDown}>匯出</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {/* Group auto-separation canonical(spec):相鄰 Group 自動 border-divider 分隔,
            不手動加 Separator(手動 Separator 保留給群組內子分組 / 破壞性動作前的強調) */}
        {/* 選了就做:下載與開設定在範例裡記到 Storybook「Actions」面板 */}
        <DropdownMenuGroup>
          <DropdownMenuLabel>下載目前檢視</DropdownMenuLabel>
          <DropdownMenuItem startIcon={FileText} onSelect={fn().mockName('下載 CSV')}>
            CSV
          </DropdownMenuItem>
          <DropdownMenuItem startIcon={FileSpreadsheet} onSelect={fn().mockName('下載 Excel')}>
            Excel (.xlsx)
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuGroup>
          <DropdownMenuItem startIcon={CalendarClock} onSelect={fn().mockName('開啟排程匯出設定')}>
            排程匯出…
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
}

// ── 子選單 ──

const SubMenuDemo = () => {
  const [density, setDensity] = useState('standard')
  const densityLabels: Record<string, string> = { compact: '精簡', standard: '標準', comfortable: '寬鬆' }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="tertiary" endIcon={ChevronDown}>檢視</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem startIcon={ListCollapse} onSelect={fn().mockName('全部收合')}>
          全部收合
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger startIcon={Rows3} value={densityLabels[density]}>
            列密度
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {/* RadioGroup 內必用 RadioItem(spec 結構表):Radix 給 menuitemradio 語義 +
                aria-checked,選中底色由元件內建,不用手動 selected。單選選完就關;列密度要連著換來看效果,所以明寫留著 */}
            <DropdownMenuRadioGroup value={density} onValueChange={setDensity}>
              {(['compact', 'standard', 'comfortable'] as const).map((d) => (
                <DropdownMenuRadioItem key={d} value={d} onSelect={(e) => e.preventDefault()}>
                  {densityLabels[d]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem startIcon={RotateCcw} onSelect={() => setDensity('standard')}>
          重設檢視
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export const SubMenu: StoryObj = {
  name: '子選單',
  parameters: {
    docs: {
      description: {
        story:
          '打開「檢視」。「列密度」右側直接寫出目前的值，不必展開就看得到。在子選單改選一項，選單保持開啟，再選另一項就會換掉。' +
          '子選單裡還能再放一層，按 Esc 或左方向鍵一次回上一層。',
      },
    },
  },
  render: () => <SubMenuDemo />,
}

// ── 多層子選單:Esc 一次只關一層、Tab 收起全部往下走(2026-09-25,待辦總帳 B10 / B11)──
// 情境:工作項目頁首的工具列「指派給我 / 更多動作 / 分享」,更多動作 → 移動到 → 專案 → 欄位,共三層。
// 觸發鈕前後各一顆真按鈕,Tab / Shift+Tab 的落點看得見也量得到(dropdown-menu-keyboard-invariant 的量測對象)。
// @overlay-open-skip: 本則教的是鍵盤開關行為(每按一次 Esc 少一層、Tab 收起往下走),要從「關著」開始操作;
//   浮層開著的視覺快照由同檔 OpenSnapshot(defaultOpen)負責。
const MOVE_TARGETS = [
  { project: '行動 App 改版', columns: ['待辦', '進行中', '完成'] },
  { project: '官網重構', columns: ['待辦', '設計審查', '完成'] },
] as const

// 前後兩顆按鈕與每個選項都有結果:做完的事跳 Toast、開分享設定記到 Actions 面板
const NestedSubMenuDemo = () => (
  <>
  <ButtonGroup>
    <Button variant="tertiary" startIcon={UserPlus} onClick={() => toast({ variant: 'success', title: '已指派給你' })}>指派給我</Button>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="tertiary" endIcon={ChevronDown}>更多動作</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem startIcon={Link} onSelect={() => toast({ title: '已複製連結' })}>複製連結</DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger startIcon={FolderInput}>移動到</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {MOVE_TARGETS.map(({ project, columns }) => (
              <DropdownMenuSub key={project}>
                <DropdownMenuSubTrigger>{project}</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {columns.map((column) => (
                    <DropdownMenuItem key={column} onSelect={() => toast({ variant: 'success', title: `已移到「${project}」的「${column}」` })}>{column}</DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem startIcon={Trash2} className="text-error" onSelect={() => toast({ variant: 'success', title: '工作項目已刪除', action: { label: '復原', onClick: () => toast({ title: '已復原工作項目' }) } })}>刪除</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <Button variant="tertiary" startIcon={Share2} onClick={fn().mockName('開啟分享設定')}>分享</Button>
  </ButtonGroup>
  <Toaster />
  </>
)

// 量測依據 dropdown-menu-keyboard-invariant.mjs(Esc 一次關一層、Tab 收起全部);讀者看的在「子選單」
export const NestedSubMenu: StoryObj = {
  name: '多層子選單',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '開啟「更多動作」，用右方向鍵展開「移動到」，再展開任一專案。按 Esc 或左方向鍵退回上一層，按 Esc 三次可回到「更多動作」。' +
          '在任一層按 Tab 會收起全部選單並移到「分享」，Shift+Tab 則移到「指派給我」。',
      },
    },
  },
  render: () => <NestedSubMenuDemo />,
}

// ── 上千個項目(virtualScroll,BL-505)──

// 量測依據 dropdown-menu-rows.tsx 的 @story-baseline 與全部範例的無障礙檢查;讀者看的在 Select「上千個選項」
export const ThousandsOfItems: StoryObj = {
  name: '上千個項目',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '子選單列出 3000 個貨位，只畫看得到的那幾列。打開「移到貨位」後直接輸入「退貨」，焦點跳到那一區的第一個貨位。' } } },
  render: () => {
    const [bin, setBin] = useState('常溫區 10-05-2')
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="tertiary" endIcon={ChevronDown}>{bin}</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem startIcon={Copy} onSelect={fn().mockName('複製貨位編號')}>複製貨位編號</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger startIcon={FolderInput}>移到貨位</DropdownMenuSubTrigger>
            <DropdownMenuSubContent virtualScroll>
              {STORAGE_BINS.map((option) => (
                <DropdownMenuItem key={option.value} onSelect={() => setBin(option.label)}>{option.label}</DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  },
}

// ── Checkbox Items ──

const CheckboxDemo = () => {
  const [showStatus, setShowStatus] = useState(true)
  const [showActivity, setShowActivity] = useState(false)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* 同 DataTable 正式元件的「欄位顯示」(Eye 圖示、同一個詞;獨立驗證 OV-V07) */}
        <Button variant="tertiary" startIcon={Eye} endIcon={ChevronDown}>欄位顯示</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>可見欄位</DropdownMenuLabel>
        <DropdownMenuCheckboxItem checked={showStatus} onCheckedChange={setShowStatus}>
          狀態
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem checked={showActivity} onCheckedChange={setShowActivity}>
          最近活動
        </DropdownMenuCheckboxItem>
        {/* 停用原因不寫進選項,滑過 / 方向鍵停到時出在選項右邊(dropdown-menu.spec.md「停用項的原因」) */}
        <DropdownMenuCheckboxItem checked disabled disabledReason="每一列都要有名稱，不能隱藏">
          名稱
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export const CheckboxItems: StoryObj = {
  name: '勾選項',
  parameters: {
    docs: { description: { story: '連續勾選要顯示的欄位，再取消其中一項。選單會保持開啟。滑過「名稱」或用方向鍵移到該列，可查看不能隱藏的原因。' } },
  },
  render: () => <CheckboxDemo />,
}

// ── 開關項:單獨一個即時生效的設定 → indicator="switch"(2026-11-27 H41;判準 checkbox.spec.md「選單裡」)──

const SwitchDemo = () => {
  const [fullWidth, setFullWidth] = useState(false)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* 聊天室標題列的頻道名 = 開聊天室選單 */}
        <Button variant="tertiary" startIcon={Hash} endIcon={ChevronDown}>行動 App 改版</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuGroup>
          <DropdownMenuItem startIcon={Link} onSelect={fn().mockName('複製聊天室連結')}>複製聊天室連結</DropdownMenuItem>
          <DropdownMenuItem startIcon={UserPlus} onSelect={fn().mockName('開啟邀請成員')}>邀請成員</DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuGroup>
          <DropdownMenuCheckboxItem indicator="switch" startIcon={MoveHorizontal} checked={fullWidth} onCheckedChange={setFullWidth}>
            全寬顯示
          </DropdownMenuCheckboxItem>
          {/* 停用原因不寫進選項,滑過 / 方向鍵停到時出在選項右邊(dropdown-menu.spec.md「停用項的原因」;BL-003) */}
          <DropdownMenuCheckboxItem indicator="switch" startIcon={Languages} checked disabled disabledReason="工作區管理員已統一開啟">
            自動翻譯訊息
          </DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export const SwitchItems: StoryObj = {
  name: '開關項',
  parameters: {
    docs: {
      description: {
        story:
          '點「全寬顯示」整列切換設定。開關只顯示狀態，螢幕報讀器會讀出整列的勾選狀態。' +
          '滑過「自動翻譯訊息」或用方向鍵移到該列，可查看管理員鎖定設定的原因。動作和設定各包成一組，中間會自動加線。',
      },
    },
  },
  render: () => <SwitchDemo />,
  // 打開選單給截圖與讀者看到開關外觀;整列點擊切換 / 選單不關 / 開關不可聚焦的量測在 scripts/gates/browser/dropdown-menu-keyboard-invariant.mjs 的 W 情境
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('button', { name: /行動 App 改版/ }))
    const row = await body.findByRole('menuitemcheckbox', { name: /全寬顯示/ })
    await expect(row).toHaveAttribute('aria-checked', 'false')
  },
}

// ── 勾選框當顏色圖例:行事曆工具列收進「⋯」的「來源」子選單(2026-12-05;dropdown-menu.spec.md「Item 類型」勾選框染色)──
// 情境同 Calendar 展示「多個來源」的工具列:寬度不夠時「來源」整顆收進末端「⋯」(CalendarToolbarItem 的 menuItem = DropdownMenuSub),
// 子選單放與工具列上同一份選項,勾選框照樣染成來源色 —— 顏色同時是月曆上事件的圖例(calendar-parts.spec.md「工具列」窄寬那條)。
// 「⋯」照 CalendarOverflowMenu 的觸發鈕(text sm iconOnly + MoreVertical、讀屏名「更多操作」),常駐的匯出 / 行事曆設定在前、收起的項目接在後面。
const CALENDAR_SOURCES = [
  { id: 'meetings', name: '團隊會議', color: 'blue' },
  { id: 'tasks', name: 'Orion 專案任務', color: 'green' },
  { id: 'company', name: '公司活動', color: 'purple' },
] as const

const SourceLegendDemo = () => {
  // 公司活動先隱藏:看得出「沒勾」的那一列也還是來源色的框
  const [visible, setVisible] = useState<Record<string, boolean>>({ meetings: true, tasks: true, company: false })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多操作" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuItem startIcon={Download} onSelect={() => toast({ variant: 'success', title: '已匯出 Orion 專案.ics' })}>匯出成 .ics</DropdownMenuItem>
            <DropdownMenuItem startIcon={Settings} onSelect={() => toast({ title: '已開啟行事曆設定' })}>行事曆設定</DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuGroup>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger startIcon={Layers}>來源</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {CALENDAR_SOURCES.map((source) => (
                  <DropdownMenuCheckboxItem
                    key={source.id}
                    checkboxColor={source.color}
                    checked={visible[source.id]}
                    onCheckedChange={(checked) => setVisible((prev) => ({ ...prev, [source.id]: checked === true }))}
                  >
                    {source.name}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Toaster />
    </>
  )
}

// 量測依據 本則的 play(子選單裡染色勾選框的勾選狀態);讀者看的在 SelectMenu「按鈕觸發」
export const ColoredCheckboxItems: StoryObj = {
  name: '勾選框當顏色圖例:行事曆來源收進更多操作',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '從「更多操作」打開「來源」，勾選要顯示的行事曆。勾選框顏色對應日曆上的事件，方便辨認來源。',
      },
    },
  },
  render: () => <SourceLegendDemo />,
  // 打開「⋯」與「來源」子選單給截圖與讀者看到染色的勾選框;勾選狀態照 aria-checked 讀
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('button', { name: '更多操作' }))
    await userEvent.click(await body.findByRole('menuitem', { name: /來源/ }))
    const meetings = await body.findByRole('menuitemcheckbox', { name: /團隊會議/ })
    await expect(meetings).toHaveAttribute('aria-checked', 'true')
    await expect(body.getByRole('menuitemcheckbox', { name: /公司活動/ })).toHaveAttribute('aria-checked', 'false')
  },
}

// ── 單選（RadioGroup + selected + bg-neutral-selected）──

const RadioDemo = () => {
  const [sort, setSort] = useState('name')
  const options = [
    { value: 'name', label: '名稱' },
    { value: 'date', label: '日期' },
    { value: 'size', label: '大小' },
  ]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="tertiary" endIcon={ChevronDown}>排序</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>排序方式</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={sort} onValueChange={setSort}>
          {options.map((opt) => (
            <DropdownMenuRadioItem key={opt.value} value={opt.value} onSelect={(e) => e.preventDefault()}>
              {opt.label}
            </DropdownMenuRadioItem>
          ))}
          {/* 刻意不寫停用原因:方向鍵跳過、滑過不反白的那一種停用項,只有這一列給檢查量(dropdown-menu.spec.md「邊界案例」Disabled item) */}
          <DropdownMenuRadioItem value="owner" disabled>
            擁有者
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// 量測依據 virtual-cursor-modality-invariant.mjs(一打開就看得到單選、沒寫原因的停用項);讀者看的在「子選單」
export const RadioItems: StoryObj = {
  name: '單選',
  tags: ['test-only'],
  render: () => <RadioDemo />,
}

// ── 選項前綴:工作項類型方塊 + 狀態色(2026-11-26,workspace F 組 F4-2)──
// 工作項詳情頁的「變更類型」選單:類型項目前面是類型方塊(`startContent`);同一個選單下半段以「設定狀態」標題分組的項目是圖示 + 語意色
//(`startIcon` + `startIconClassName`)。play 斷言:類型每一項都有自訂前綴節點、「已完成」的圖示是 success 色 —— 轉發一斷就紅,並點名是哪一項。
function WorkItemTypeMenuDemo() {
  const [type, setType] = useState('bug')
  const [status, setStatus] = useState('in_progress')
  const current = WORK_ITEM_TYPES.find((t) => t.value === type)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="tertiary" endIcon={ChevronDown}>類型:{current?.label}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>變更類型</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={type} onValueChange={setType}>
          {WORK_ITEM_TYPES.map((t) => (
            <DropdownMenuRadioItem key={t.value} value={t.value} onSelect={(e) => e.preventDefault()} startContent={workItemTypeBadge(t.value)} description={t.description}>{t.label}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>設定狀態</DropdownMenuLabel>
        {WORK_ITEM_STATUSES.map((s) => (
          <DropdownMenuItem key={s.value} startIcon={s.icon} startIconClassName={s.iconClassName} selected={status === s.value}
            onSelect={() => { setStatus(s.value); toast({ variant: 'success', title: `狀態已改為「${s.label}」` }) }}>{s.label}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// 量測依據 本則的 play(前綴與圖示顏色有沒有轉過來);讀者看的在 Select「選項前綴:工作項類型」
export const OptionPrefix: StoryObj = {
  name: '選項前綴:工作項類型',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '打開類型選單。上半部用彩色方塊區分類型，下半部用圖示顏色區分狀態。' } } },
  render: () => (<><WorkItemTypeMenuDemo /><Toaster /></>),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const probe = canvasElement.ownerDocument.createElement('span')
    probe.className = 'text-success'
    canvasElement.appendChild(probe)
    const successColor = getComputedStyle(probe).color
    probe.remove()
    await userEvent.click(canvas.getByRole('button', { name: /類型/ }))
    const typeItems = await body.findAllByRole('menuitemradio')
    await expect(typeItems).toHaveLength(WORK_ITEM_TYPES.length)
    for (const item of typeItems) {
      await expect(item.querySelector('[data-prefix-type="content"]'), `類型項目「${item.textContent}」沒有前綴節點`).not.toBeNull()
    }
    const done = body.getByRole('menuitem', { name: /已完成/ })
    // MenuItem 的前綴圖示本身就是帶 data-prefix-type="icon" 的 svg(menu-item.tsx)
    const doneIcon = done.querySelector('[data-prefix-type="icon"]')
    await expect(doneIcon, '「已完成」沒有前綴圖示').not.toBeNull()
    await expect(getComputedStyle(doneIcon!).color, '「已完成」的圖示沒有套 startIconClassName').toBe(successColor)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(body.queryAllByRole('menuitemradio')).toHaveLength(0))
  },
}

// ── OpenSnapshot(視覺稽核用) ──
// 用 `defaultOpen` 讓 overlay 在 render 當下就開著,Playwright 截圖才抓得到
// Dropdown chrome(item / icon / shortcut / separator)。不用 play() + userEvent,
// 是因為 Radix `defaultOpen` 對 Portal 自動生效 — 世界級 DS 的 chromatic 稽核
// 也走同 pattern。
//
// 情境用 Basic 複製模板(複製 / 編輯 / 刪除),涵蓋 startIcon / shortcut /
// separator / danger item 等 row-anatomy 核心 slot。

export const OpenSnapshot: StoryObj = {
  name: '開啟狀態',
  tags: ['test-only'],
  render: () => (
    <DropdownMenu defaultOpen>
      <DropdownMenuTrigger asChild>
        <Button variant="tertiary" endIcon={ChevronDown}>操作</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem startIcon={Copy} shortcut="⌘C">
          複製
        </DropdownMenuItem>
        <DropdownMenuItem startIcon={Pencil} shortcut="⌘E">
          編輯
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem startIcon={Trash2} shortcut="⌘⌫" className="text-error">
          刪除
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
}

// 只給量測閘用(test-only):大頭像 + 說明的選項上只有 `badge` 時在列尾、對兩行字中間(row-suffix.spec.md「一翻兩瞪眼:這樣東西放哪」
// 第 3 題)。情境:切換帳號,右邊是未讀數;最後一列沒有未讀、只有外部連結箭頭,同樣是列尾。
// 「Orion 設計團隊」同時有 `tag`(成員數)、說明與 `badge`:成員數在第一行行尾、未讀數在第二行行尾。
// 「前端小組」沒有說明:兩者合成同一個第一行行尾,成員數照樣是行尾的純文字(row-suffix.spec.md「怎麼寫」行尾的純文字那一條),給 row-suffix-first-line-invariant 行尾字級段量 tag + badge 那一格
export const BadgeOnAvatarRowsOpen: StoryObj = {
  name: '大頭像選項的 Badge',
  tags: ['test-only'],
  render: () => (
    <DropdownMenu defaultOpen>
      <DropdownMenuTrigger asChild>
        <Button variant="tertiary" endIcon={ChevronDown}>切換帳號</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem avatar={{ src: demoPersonPhoto('Ada Chen', 64), alt: 'Ada Chen', hoverCard: samplePersonCard({ name: 'Ada Chen', avatarSrc: demoPersonPhoto('Ada Chen', 128) }) }} description="ada@orion.design" badge={<Badge count={3} variant="critical" aria-label="3 則未讀" />}>
          Ada Chen
        </DropdownMenuItem>
        <DropdownMenuItem avatar={{ src: demoPersonPhoto('Bob Wang', 64), alt: 'Bob Wang', hoverCard: samplePersonCard({ name: 'Bob Wang', avatarSrc: demoPersonPhoto('Bob Wang', 128) }) }} description="bob@orion.design" badge={<Badge count={12} variant="critical" aria-label="12 則未讀" />}>
          Bob Wang
        </DropdownMenuItem>
        <DropdownMenuItem avatar={{ alt: 'Orion 設計團隊', color: 'blue' }} description="team@orion.design" tag="9 人" badge={<Badge count={5} aria-label="5 則未讀" />}>
          Orion 設計團隊
        </DropdownMenuItem>
        <DropdownMenuItem avatar={{ alt: '前端小組', color: 'green' }} tag="4 人" badge={<Badge count={2} aria-label="2 則未讀" />}>
          前端小組
        </DropdownMenuItem>
        <DropdownMenuItem avatar={{ src: demoPersonPhoto('Carol Lee', 64), alt: 'Carol Lee', hoverCard: samplePersonCard({ name: 'Carol Lee', avatarSrc: demoPersonPhoto('Carol Lee', 128) }) }} description="carol@partner.studio" endIcon={ExternalLink}>
          Carol Lee
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
}

// ── ItemHover(視覺稽核用 — 互動狀態 pilot)──
// defaultOpen 建立 Portal；visual-audit 的真實 Playwright pointer 負責
// 第一個 item 的 CSS :hover，截圖同時保留相鄰未 hover item 作對照。
// 詳見 ds-canonical/skills/visual-audit/references/audit-architecture.md「Layer A interactive state coverage canonical」。

export const ItemHover: StoryObj = {
  name: '選項懸停高亮',
  tags: ['test-only'],
  render: () => (
    <DropdownMenu defaultOpen>
      <DropdownMenuTrigger asChild>
        <Button variant="tertiary" endIcon={ChevronDown}>操作</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem startIcon={Copy} shortcut="⌘C" data-testid="item-hover-target" data-visual-hover-target>
          複製
        </DropdownMenuItem>
        <DropdownMenuItem startIcon={Pencil} shortcut="⌘E">
          編輯
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem startIcon={Trash2} shortcut="⌘⌫" className="text-error">
          刪除
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
}

// @story-history: AllSizes retired per F migration 2026-05-15 — anatomy.stories.tsx SizeMatrix auto-compile owns size showcase。
