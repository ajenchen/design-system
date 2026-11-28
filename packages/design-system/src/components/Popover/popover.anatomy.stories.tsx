import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverBody, PopoverFooter, PopoverTitle } from './popover'
import { EDITABLE_TITLE_HEADER_SLOT } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { Button } from '@/design-system/components/Button/button'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { Command, CommandList, CommandGroup, CommandItem } from '@/design-system/components/Command/command'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Popover/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TYPE_OPTIONS = ['待處理', '進行中', '已完成'] as const

/**
 * 元件總覽與元件檢閱器共用的「依類型篩選」浮層(同一份內容,不抄兩次)。
 * 清除 = 全部取消勾選、套用 = 收起浮層(2026-10-28 前兩顆都沒有作用;登記簿 A16「一堆按鈕都無法正常反應」)。
 * 選項 = Command 勾選清單(自帶上下內距的清單,同 Popover 展示「篩選面板」):浮層的主體就是一份可選清單 → 走選單列、不用勾選群組自組
 * (../../patterns/overlay-surface/overlay-surface.spec.md「預設:浮層的 body 是一份可選清單 → 走選單列(2026-09-17 user 拍板)」);
 * 清單外框由 CommandList 帶 data-layout-region="unbounded",主體頂 / 底由容器自判 = 0(../../tokens/layoutSpace/layoutSpace.spec.md 規則 4 表 unbounded 列),
 * 主體只撤左右內距(列的左右由 gutter="surface" 給 loose)。2026-11-28 前是勾選群組,2026-11-27 留白改版時被當成一般元素 + footer、底變成 48。
 */
function TypeFilterPopover({
  defaultOpen = false, side, align, sideOffset, width, showHeader = true, showFooter = true,
}: {
  defaultOpen?: boolean
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  sideOffset?: number
  /** PopoverContent 的 `width`(2026-11-15 起是真的 prop;之前這裡收 className 字串 w-72 / w-80 / w-96) */
  width?: number
  showHeader?: boolean
  showFooter?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const [checked, setChecked] = useState<string[]>(['待處理', '進行中'])
  const toggle = (value: string) => setChecked((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]))
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="tertiary">篩選設定</Button>
      </PopoverTrigger>
      <PopoverContent side={side} align={align} sideOffset={sideOffset} width={width}>
        {showHeader && (
          <PopoverHeader><PopoverTitle>依類型篩選</PopoverTitle></PopoverHeader>
        )}
        <PopoverBody className="!px-0">
          <Command label="篩選類型" gutter="surface">
            <CommandList>
              <CommandGroup>
                {TYPE_OPTIONS.map((option) => (
                  <CommandItem key={option} value={option} checkbox checked={checked.includes(option)} onSelect={() => toggle(option)}>
                    {option}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverBody>
        {showFooter && (
          // 選取類浮層的 footer:操作選取(清除)靠左、提交(套用)靠右,按鈕照內容寬
          //(overlay-surface.spec.md「選取類浮層的 footer 內容順序」UD-H15;canonical = select-menu.tsx 多選 footer 的 justify-between)
          <PopoverFooter className="justify-between">
            <Button variant="tertiary" size="sm" onClick={() => setChecked([])}>清除</Button>
            <Button variant="primary" size="sm" onClick={() => setOpen(false)}>套用</Button>
          </PopoverFooter>
        )}
      </PopoverContent>
    </Popover>
  )
}

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>Anatomy</H3>
        <Desc>Popover 是點擊觸發的浮層容器,提供定位 / 動畫 / 焦點管理 / click-outside 關閉。內容完全由 consumer 決定(可放任何 React 元素)。本 DS 在 Radix Popover 上橋接 elevation / radius / border token,並覆寫兩處 a11y 行為(非全等 Radix,詳「A11y 預設」段 DS 覆寫):開啟焦點落在 body 首個互動元素(而非 Radix 預設 close X)、以及自動接線 aria-labelledby(有 PopoverTitle 時)。</Desc>
        <div className="flex items-center gap-4">
          <TypeFilterPopover />
        </div>
      </div>

      <div>
        <H3>Props 速查</H3>
        <Desc>Popover / PopoverTrigger / PopoverContent 沿用 Radix Popover 的同名 prop（定位 / 開關 / modal 等 props 與 Radix 一致），並接上設計系統 token。唯一例外:PopoverContent 覆寫兩處 a11y 行為(<code>onOpenAutoFocus</code> 讓開啟焦點落 body 首個互動元素、自動接線 <code>aria-labelledby</code>),故行為非全等 Radix，詳「A11y 預設」段。Props 依宣告元件分開寫——定位類(align / side / sideOffset / collisionPadding)寫在 {'<PopoverContent>'} 上,開關 / modal 類(open / onOpenChange / defaultOpen / modal)寫在最外層 {'<Popover>'}(Root)上,× 的讀屏名稱(closeAriaLabel)寫在 {'<PopoverHeader>'} 上;寫錯元件不會生效(見「所屬元件」欄)。完整 API 見 <a href="https://www.radix-ui.com/primitives/docs/components/popover" className="text-primary underline hover:text-primary-hover" target="_blank" rel="noreferrer">Radix Popover 官方文件</a>。</Desc>
        <div className="overflow-x-auto">
          {/* @anatomy-exempt-next: Props 速查表為純文件對照(prop/type/default),非元件資料展示;DataTable 過重 */}
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>所屬元件</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>align</Td><Td mono>PopoverContent</Td><Td mono>'start' | 'center' | 'end'</Td><Td mono>'center'</Td><Td>相對 trigger 的對齊</Td></tr>
              <tr><Td mono>side</Td><Td mono>PopoverContent</Td><Td mono>'top' | 'right' | 'bottom' | 'left'</Td><Td mono>'bottom'</Td><Td>浮層出現在 trigger 的哪一側</Td></tr>
              <tr><Td mono>sideOffset</Td><Td mono>PopoverContent</Td><Td mono>number</Td><Td mono>8 ★default</Td><Td>與 trigger 的距離(px)。DS 設計準則 = 8(overlay 共用的呼吸距離)</Td></tr>
              <tr><Td mono>collisionPadding</Td><Td mono>PopoverContent</Td><Td mono>number</Td><Td mono>8 ★default</Td><Td>浮層與 viewport 邊緣的最小間距(px)。DS 設計準則 = 8</Td></tr>
              <tr><Td mono>open / onOpenChange</Td><Td mono>Popover(Root)</Td><Td mono>{'boolean / (o) => void'}</Td><Td mono>—</Td><Td>controlled 開關(選用)</Td></tr>
              <tr><Td mono>defaultOpen</Td><Td mono>Popover(Root)</Td><Td mono>boolean</Td><Td mono>false</Td><Td>uncontrolled 初始開啟狀態</Td></tr>
              <tr><Td mono>modal</Td><Td mono>Popover(Root)</Td><Td mono>boolean</Td><Td mono>false</Td><Td><code>true</code> 時阻斷背景互動 + 鎖 body scroll + focus trap</Td></tr>
              <tr><Td mono>closeAriaLabel</Td><Td mono>PopoverHeader</Td><Td mono>string</Td><Td mono>「關閉」</Td><Td>右上 × 的讀屏名稱。沒傳時先看 <code>I18nProvider</code> 的 <code>popover.close</code>,再沒有才念「關閉」</Td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

// ── Inspector ─────────────────────────────────────────────────────────────

interface InspectorArgs {
  side: 'top' | 'right' | 'bottom' | 'left'
  align: 'start' | 'center' | 'end'
  sideOffset: number
  width: 288 | 320 | 384
  showHeader: boolean
  showFooter: boolean
}

export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story:
          '右側 Controls 切 PopoverContent props 即時 render,取代 Figma inspect。點擊「開啟篩選設定」觸發浮層,切 `side` / `align` 看 12 種定位組合;調 `sideOffset` 看與 trigger 距離。預設 open 以便直接觀察。',
      },
    },
  },
  args: {
    side: 'bottom',
    align: 'center',
    sideOffset: 8,
    width: 288,
    showHeader: true,
    showFooter: true,
  },
  argTypes: {
    side: {
      control: 'radio',
      options: ['top', 'right', 'bottom', 'left'],
      description: '浮層出現在 trigger 的哪一側(Radix 撞牆自動翻轉)',
    },
    align: {
      control: 'radio',
      options: ['start', 'center', 'end'],
      description: '相對 trigger 的對齊',
    },
    sideOffset: {
      control: { type: 'range', min: 0, max: 24, step: 2 },
      description: 'DS 設計準則 = 8(overlay 共用的呼吸距離)',
    },
    width: {
      control: 'radio',
      options: [288, 320, 384],
      description: 'PopoverContent `width`(px,夾在視窗內;不傳 = 18rem = 288)。288★default(簡短設定)/ 384(內容複雜);跟內容寬用 `width="hug"`',
    },
    showHeader: { control: 'boolean', description: '顯示 PopoverHeader(含右上 X 關閉)' },
    showFooter: { control: 'boolean', description: '顯示 PopoverFooter(含 CTA 按鈕)' },
  },
  render: (args) => {
    const { side, align, sideOffset, width, showHeader, showFooter } = args as InspectorArgs
    return (
      <div className="flex items-center justify-center py-20">
        <TypeFilterPopover defaultOpen side={side} align={align} sideOffset={sideOffset} width={width} showHeader={showHeader} showFooter={showFooter} />
      </div>
    )
  },
}

export const PlacementMatrix: Story = {
  name: '定位（方向 × 對齊）',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>Side × Align 組合</H3>
        <Desc>Radix 自動偵測 viewport 邊緣,撞牆時會自動翻向反向。若要強制固定方向,用 controlled <code>open</code> + 手動控制。</Desc>
        <div className="grid grid-cols-2 gap-4 max-w-2xl">
          {(['top', 'right', 'bottom', 'left'] as const).flatMap(side =>
            (['start', 'center', 'end'] as const).map(align => (
              <div key={`${side}-${align}`} className="flex items-center gap-3 border border-dashed border-divider rounded-md p-3">
                {/* side/align 屬定位參數,標在格外 caption(非浮層可見內容);浮層本體用真實使用情境 */}
                <span className="text-caption font-mono text-fg-muted shrink-0 whitespace-nowrap">{side} / {align}</span>
                {/* @overlay-open-skip:12-cell 定位矩陣示範 side×align 落點,全部 defaultOpen 會讓 12 個浮層互相重疊;點擊逐格開啟即可觀察定位,開啟態視覺覆蓋於 Inspector(defaultOpen) */}
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="tertiary" size="sm">依狀態篩選</Button>
                  </PopoverTrigger>
                  {/* 浮層內容 = Popover 合法內容(小型篩選;純文字說明是 Tooltip 的事,稽核 L003)。naked popover(無 PopoverTitle)→ 自傳 aria-label */}
                  <PopoverContent side={side} align={align} aria-label="依狀態篩選">
                    <PopoverBody>
                      <CheckboxGroup>
                        <Checkbox defaultChecked label="進行中" />
                        <Checkbox label="已完成" />
                      </CheckboxGroup>
                    </PopoverBody>
                  </PopoverContent>
                </Popover>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>浮層視覺 token(與 DropdownMenuContent / HoverCardContent 共用)</H3>
        <Desc>所有 elevation-200 浮層共用同一套 token——改其中一個應該連動其他,不讓三個浮層視覺漂移。</Desc>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>層</Th><Th>Token</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td>背景</Td><Td><TokenCell token="--surface-raised" display="bg-surface-raised" /></Td><Td>浮層背景(比 surface 高一階)</Td></tr>
              <tr><Td>邊框</Td><Td><TokenCell token="--border" display="border-border" /></Td><Td>標準邊框</Td></tr>
              <tr><Td>文字</Td><Td><TokenCell token="--foreground" display="text-foreground" /></Td><Td>主要文字色</Td></tr>
              <tr><Td>次要文字</Td><Td><TokenCell token="--fg-secondary" display="text-fg-secondary" /></Td><Td>說明 / 次要資訊</Td></tr>
              <tr><Td>圓角</Td><Td mono>rounded-lg(8px)</Td><Td>對齊 Dialog radius(浮層視覺語言一致)</Td></tr>
              <tr><Td>陰影</Td><Td mono>--elevation-200</Td><Td>浮層級 elevation(見 <StoryLink kind="Design System/Tokens/Elevation" name="總覽">Elevation 總覽</StoryLink>)</Td></tr>
              <tr><Td>Layout-space</Td><Td mono>data-layout-space="md"</Td><Td>只鎖版面間距(header py-tight 精簡);ui-size 跟觸發點那一區 → 內部控件對齊觸發點(2026-06-15 起不鎖;2026-11-11 起從跟整頁改成跟觸發點)</Td></tr>
              <tr><Td>Header/Body/Footer padding</Td><Td mono>px-[loose] py-[tight]</Td><Td>結構化 sub-components 採 Dialog 同一套 padding token</Td></tr>
              <tr><Td>Portal z-index</Td><Td mono>z-50</Td><Td>Radix Portal 統一層級,避開一般頁面內容</Td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>預設 w-72(18rem)</H3>
        <Desc>Popover content 預設寬度 <code>w-72</code>——對應多數「簡短設定面板」情境。內容複雜時 consumer 傳 <code>className="w-96"</code> 或更寬覆寫。</Desc>
        <div className="flex flex-col gap-3 max-w-md">
          <div className="flex items-center gap-3 border border-dashed border-divider rounded-md p-3">
            <span className="text-caption font-mono w-20">w-72(預設)</span>
            <Popover><PopoverTrigger asChild><Button variant="tertiary" size="sm">依狀態篩選</Button></PopoverTrigger>
              <PopoverContent aria-label="依狀態篩選">
                <PopoverBody><CheckboxGroup><Checkbox defaultChecked label="進行中" /><Checkbox label="已完成" /></CheckboxGroup></PopoverBody>
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex items-center gap-3 border border-dashed border-divider rounded-md p-3">
            <span className="text-caption font-mono w-20">w-96</span>
            <Popover><PopoverTrigger asChild><Button variant="tertiary" size="sm">進階篩選</Button></PopoverTrigger>
              <PopoverContent className="w-96" aria-label="進階篩選">
                <PopoverBody>
                  <CheckboxGroup>
                    <Checkbox defaultChecked label="指派給我、本週到期的任務" />
                    <Checkbox label="我建立但還沒指派的任務" />
                    <Checkbox label="我追蹤、最近 7 天有更新的任務" />
                  </CheckboxGroup>
                </PopoverBody>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </div>

      <div>
        <H3>sideOffset(與 trigger 的距離)</H3>
        <Desc>DS 設計準則 = 8px,overlay primitive 共用的呼吸距離。&lt; 4px 會讓浮層貼死 trigger 失去「另一層」感;&gt; 12px 會拉斷 trigger ↔ content 的視覺關聯。consumer 通常不需改,特殊情境(如 anchored tooltip-like)可傳覆蓋。</Desc>
      </div>
    </div>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3 paragraph>開啟 / 關閉</H3>
        <Desc>Radix 提供 data-state 切換 + DS Tailwind animate 驅動:進場 <code>fade-in + zoom-in-95 + slide-from-side</code>,離場 <code>fade-out + zoom-out</code>(無 slide-out,對齊 <a href="https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/popover.tsx#L32" className="text-primary hover:text-primary-hover font-medium" target="_blank" rel="noreferrer">shadcn popover</a>:進場有 slide-in、離場只有 fade-out + zoom-out)。進場方向 side-aware slide,浮層看起來從 trigger 「長出來」。</Desc>
        <ul className="text-caption text-fg-muted list-disc pl-5 space-y-1">
          <li>點擊 trigger → 開啟</li>
          <li>點 Popover 外部 → 關閉(click outside)</li>
          <li>按 Esc → 關閉</li>
          <li>焦點離開 trigger-content 樹 → 關閉(focus outside,Radix <code>DismissableLayer</code> 控制)</li>
        </ul>
      </div>

      <div>
        <H3>Modal vs Non-modal</H3>
        <Desc>預設 non-modal:不鎖 body scroll,使用者可和 popover 外部互動(例:篩選 popover 開著,使用者仍可 scroll 列表看結果)。<code>{'modal={true}'}</code> 改為 modal 行為——適合「確認後才能繼續」的場景(但通常這種情境應改用 Dialog)。</Desc>
      </div>

      <div>
        <H3>Disabled / loading / empty / error 的職責邊界</H3>
        <Desc>Popover 是容器,本身無這些狀態——內容層負責。trigger 的 disabled 由 trigger 元件自己管(<code>{'<Button disabled>'}</code>);內容的 loading / empty / error 由 consumer 在 <code>PopoverContent</code> 內部渲染對應 primitive(Skeleton / Empty / Alert)。</Desc>
      </div>
    </div>
  ),
}

// ── 可編輯標題的標題列 ─────────────────────────────────────────────────────
// 規則住 patterns/overlay-surface/overlay-chrome-sizing.spec.md「可編輯標題的標題列」;× 讀屏名稱的取值順序住 popover.spec.md「A11y 預設」。
// 看板卡片的任務預覽:標題可以就地改(InlineEdit sm),所以沒有 PopoverTitle 可以自動接浮層名字 → PopoverContent 自己傳 aria-label = 標題本身。
// probe = 只給下方 test-only 量測用:兩個浮層同時開著(不搶焦點、點另一個不關),其餘與展示這則相同。
function TaskQuickViewPopover({ defaultOpen = false, probeCase, closeAriaLabel }: { defaultOpen?: boolean; probeCase?: 'md' | 'lg'; closeAriaLabel?: string }) {
  const [title, setTitle] = useState('結帳頁信用卡分期金額顯示錯誤')
  const keepBothOpen = probeCase ? { 'data-probe-case': probeCase, onOpenAutoFocus: (e: Event) => e.preventDefault(), onInteractOutside: (e: Event) => e.preventDefault() } : null
  return (
    <Popover defaultOpen={defaultOpen}>
      <PopoverTrigger asChild>
        <Button variant="tertiary">WM-142 任務預覽</Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={title} {...keepBothOpen}>
        <PopoverHeader className={EDITABLE_TITLE_HEADER_SLOT} closeAriaLabel={closeAriaLabel}>
          {/* 清空後提交 = 維持原標題(任務一定要有標題) */}
          <InlineEdit as="h2" size="sm" readClassName="font-medium" label="任務標題" value={title} onCommit={(next) => { if (next.trim() !== '') setTitle(next) }} />
        </PopoverHeader>
        <PopoverBody>
          <p className="text-fg-secondary">指派給陳大明 · 11月28日到期</p>
        </PopoverBody>
      </PopoverContent>
    </Popover>
  )
}

export const EditableTitleHeader: Story = {
  name: '可編輯標題的標題列',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>標題可以就地修改時</H3>
        <Desc>標題位放的不是 <code>PopoverTitle</code>,而是可以就地改的 <code>InlineEdit</code>(<code>size="sm"</code>,字樣照標題 <code>font-medium</code>)時,<code>PopoverHeader</code> 加上 <code>EDITABLE_TITLE_HEADER_SLOT</code>:右上 × 的佔位從「一行字高」換成「一列 sm 欄位高」(標題這時是一列欄位,不是一行字);標題欄尾端讓出一個欄位內距,滑過標題的底色停在 × 前方,點 × 一定是關閉、不會誤進編輯。沒有 <code>PopoverTitle</code> 可以自動接浮層的名字,所以 <code>PopoverContent</code> 自己傳 <code>aria-label</code> = 標題本身。點按鈕打開後,滑過或點標題試試看。</Desc>
        <TaskQuickViewPopover />
      </div>
    </div>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <p className="whitespace-pre-line">{"焦點 / 鍵盤 / ARIA 行為（部分為 DS 覆寫,部分為 Radix 內建）：\n\n-   開啟焦點（DS 覆寫）  ：DS 以  onOpenAutoFocus  覆寫 Radix 預設,開啟時把焦點落在 body 第一個表單控件(排除右上 close X;查無時退回 footer 按鈕、再無則 content 容器),避免 Radix 預設先 focus close X 觸發 tooltip leak\n-   關閉返回（Radix 內建）  ：關閉時 focus return to trigger\n-   Esc 關閉（Radix 內建）  ：按 Esc 自動關閉並返回焦點\n-   Focus trap（Radix 內建,僅 modal）  ： modal={true}  時焦點鎖在 content 內\n-   Tab 留在面板裡（Radix 內建,modal / non-modal 皆同）  ：最後一格按 Tab 回第一格、第一格按 Shift+Tab 回最後一格,離開面板 = 按 Esc(W3C 對話框規則;2026-09-25 更正:原寫「non-modal 不鎖焦點」與實作不符)\n-   點外 / 焦點被移走即關（Radix 內建,non-modal）  ：non-modal 不 trap 的意思是滑鼠點別處、程式把焦點移走時可以離開,一離開就自動關閉（dismiss,不是「Tab 可以走出去」）\n-   例外:選單類浮層按 Tab = 收起並往下走（DropdownMenu、單選下拉,見各自 spec）\n-   ARIA（Radix 內建）  ：trigger 自動  aria-expanded  /  aria-controls ，content  role=\"dialog\" \n-   Accessible name（DS 覆寫）  ：content  role=\"dialog\"  預設無 accessible name， PopoverTitle  掛載時自動接上 content 的  aria-labelledby （consumer 自傳 aria-label / aria-labelledby 優先）\n-   × 的讀屏名稱（DS 覆寫）  ： PopoverHeader  的  closeAriaLabel  >  I18nProvider  的 popover.close > 預設「關閉」;不傳時照舊念「關閉」\n\n保留 Radix  data-state  屬性即可；無  PopoverTitle  的 naked popover 需 consumer 自傳  aria-label ，否則 role=\"dialog\" 無 accessible name。"}</p>
    </div>
  ),
}

// ── 可編輯標題的標題列(量測;test-only)──────────────────────────────────────
// 這則的 play 就是閘:story-demo-focus(ci.yml `npm run test:story-demo-focus`)逐支載入 story 並跑 play,斷言不成立 → 該 story 渲染失敗 → 紅。
// 量的是 getBoundingClientRect / elementFromPoint 的數字(M32),不讀 class。一般密度與大密度(觸發點放在 data-density="lg" 那一區;
// Popover 的控件大小跟觸發點,tokens/density/density.spec.md「浮層跟觸發點」)各開一個,兩個同時開著。
//   (1) × 的讀屏名稱:一般密度那個傳 closeAriaLabel →「關閉任務預覽」;大密度那個不傳 → 預設「關閉」(預設不變)。
//   (2) × 佔位 = 一列 sm 欄位高:× 中線離標題列內容區上緣 = --field-height-sm / 2(容許 0.5)。拿掉 slot 時差 −3.5(一般)/ −5.5(大)。
//   (3) 標題欄尾端讓位:InlineEdit 外框右緣到 × 左緣 = 標題列的 gap;× 左緣內 1px 點到的是 ×。不讓位時 InlineEdit 蓋進 × 4px、那一點是隱形編輯鈕。
//   (4) 靜止:InlineEdit 外框(含 1px 透明邊框)= --field-height-sm、標題列內容高 = 上下 tight + --field-height-sm(一般 52 / 大 56)、
//       × 中線 = 標題外框中線(容許 0.5)。InlineEdit 靜止外框多算上下 1px 邊框時(2026-11-25 前):外框 30 / 34、標題列 54 / 58、差 −1.0。
//   (5) 編輯中:標題列內容高同 (4)(兩態同高,overlay-chrome-sizing.spec.md「可編輯標題的標題列」),× 中線 = 輸入框那一列的中線(容許 0.5)。
const PROBE_CASES = [
  { probeCase: 'md', closeName: '關閉任務預覽' },
  { probeCase: 'lg', closeName: '關閉' },
] as const

/** 量一個 CSS 長度在這個節點那一區的實際 px(跟著密度):放一個高 = 該長度的隱形 div,量完移除 */
function measureLength(host: HTMLElement, length: string): number {
  const probe = document.createElement('div')
  probe.style.cssText = `position:absolute;visibility:hidden;width:0;height:${length}`
  host.appendChild(probe)
  const px = probe.getBoundingClientRect().height
  probe.remove()
  return px
}

function assertNear(actual: number, expected: number, tolerance: number, label: string) {
  if (!(Math.abs(actual - expected) <= tolerance)) throw new Error(`${label}:量到 ${actual.toFixed(2)},應 ${expected.toFixed(2)}(容許 ±${tolerance})`)
}

function headerGeometry(header: HTMLElement) {
  const style = getComputedStyle(header)
  const dismiss = header.querySelector<HTMLElement>('[data-dismiss]')
  const row = header.querySelector<HTMLElement>('[data-editing]')
  if (!dismiss || !row) throw new Error('標題列裡找不到 × 或 InlineEdit')
  const xRect = dismiss.getBoundingClientRect()
  return {
    style,
    dismiss,
    xRect,
    xMid: xRect.top + xRect.height / 2,
    contentTop: header.getBoundingClientRect().top + parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop),
    rowRect: row.getBoundingClientRect(),
  }
}

export const EditableTitleHeaderProbe: Story = {
  name: '可編輯標題的標題列(量測)',
  tags: ['test-only'],
  render: () => (
    <div className="grid grid-cols-2 w-[720px]">
      <div><TaskQuickViewPopover defaultOpen probeCase="md" closeAriaLabel="關閉任務預覽" /></div>
      <div data-density="lg"><TaskQuickViewPopover defaultOpen probeCase="lg" /></div>
    </div>
  ),
  play: async () => {
    for (const { probeCase, closeName } of PROBE_CASES) {
      // 等那個浮層本身:出現、定位進畫面、開啟動畫跑完(zoom-in-95 期間量到的是縮放中的數字)—— 不用固定睡眠
      const content = await waitFor(() => {
        const el = document.querySelector<HTMLElement>(`[role="dialog"][data-probe-case="${probeCase}"]`)
        if (!el) throw new Error(`${probeCase}:浮層還沒出現`)
        const rect = el.getBoundingClientRect()
        if (rect.top < 0 || rect.bottom > window.innerHeight) throw new Error(`${probeCase}:浮層還沒定位進畫面`)
        if (el.getAnimations({ subtree: true }).some((a) => a.playState === 'running')) throw new Error(`${probeCase}:開啟動畫還在跑`)
        return el
      }, { timeout: 5000 })
      const header = content.querySelector<HTMLElement>('[data-slot="surface-header"]')
      if (!header) throw new Error(`${probeCase}:找不到標題列`)
      const fieldHeight = measureLength(header, 'var(--field-height-sm)')
      const headerHeight = 2 * measureLength(header, 'var(--layout-space-tight)') + fieldHeight
      const view = headerGeometry(header)

      // (1) × 的讀屏名稱
      await expect(within(content).getByRole('button', { name: closeName })).toBe(view.dismiss)
      // (2) × 佔位 = 一列 sm 欄位高
      assertNear(view.xMid - view.contentTop, fieldHeight / 2, 0.5, `${probeCase}:× 中線離標題列內容區上緣`)
      // (3) 標題欄尾端讓位
      assertNear(view.xRect.left - view.rowRect.right, parseFloat(view.style.columnGap), 0.5, `${probeCase}:標題外框右緣 → × 左緣`)
      const hit = document.elementFromPoint(view.xRect.left + 1, view.xMid)
      if (!hit || !view.dismiss.contains(hit)) throw new Error(`${probeCase}:× 左緣內 1px 點到的是 ${hit ? `<${hit.tagName.toLowerCase()} aria-label="${hit.getAttribute('aria-label') ?? ''}">` : '空'},不是 ×`)
      // (4) 靜止:標題外框 = 一列 sm 欄位高,標題列 = 上下 tight + 一列 sm 欄位高,× 對準標題外框
      assertNear(view.rowRect.height, fieldHeight, 0.5, `${probeCase}:靜止標題外框高`)
      assertNear(header.clientHeight, headerHeight, 0.5, `${probeCase}:靜止標題列內容高`)
      assertNear(view.xMid, view.rowRect.top + view.rowRect.height / 2, 0.5, `${probeCase}:靜止 × 中線 − 標題外框中線`)

      // (5) 編輯中:標題列 = 上下 tight + 一列 sm 欄位高(與靜止同高),× 對準輸入框那一列
      await userEvent.click(within(header).getByRole('button', { name: '編輯 任務標題' }))
      await waitFor(() => { if (!header.querySelector('[data-editing="true"] input')) throw new Error(`${probeCase}:沒有進入編輯`) })
      const edit = headerGeometry(header)
      assertNear(header.clientHeight, headerHeight, 0.5, `${probeCase}:編輯中標題列內容高`)
      assertNear(edit.xMid, edit.rowRect.top + edit.rowRect.height / 2, 0.5, `${probeCase}:編輯中 × 中線 − 輸入框中線`)
      // 點內文收回 view(InlineEdit 點外面 = 提交;標題沒改,不會呼叫 onCommit)
      await userEvent.click(within(content).getByText('指派給陳大明 · 11月28日到期'))
      await waitFor(() => { if (!header.querySelector('[data-editing="false"]')) throw new Error(`${probeCase}:沒有回到 view`) })
    }
  },
}
