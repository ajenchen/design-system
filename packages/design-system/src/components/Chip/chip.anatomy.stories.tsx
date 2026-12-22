// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { useArgs } from 'storybook/preview-api'
import { Star, Tag as TagIcon } from 'lucide-react'
import { Chip, ChipGroup } from './chip'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

type InspectorArgs = {
  type: 'single' | 'multiple'
  singleValue: string
  multiValue: string[]
  disabled: boolean
  withStartIcon: boolean
  layout: 'wrap' | 'scroll' | 'menu'
}

const meta: Meta = {
  title: 'Design System/Components/Chip/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj
type InspectorStory = StoryObj<InspectorArgs>

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>Anatomy</H3>
        <Desc>篩選選項放入 ChipGroup，指定 <code>type</code> 為 single 或 multiple。選項彼此以 <code>gap-2</code> 分開。獨立動作用 <code>variant="assist"</code>。</Desc>
        <ChipGroup type="multiple" defaultValue={['electronics', 'food']}>
          <Chip value="electronics">電子產品</Chip>
          <Chip value="furniture">家具</Chip>
          <Chip value="food">食品</Chip>
          <Chip value="clothing">服飾</Chip>
          <Chip value="books">書籍</Chip>
        </ChipGroup>
      </div>

      <div>
        <H3>Props 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>元件</Th><Th>主要 Props</Th></tr></thead>
            <tbody>
              <tr><Td mono>ChipGroup</Td><Td mono>type: 'single' | 'multiple'(必填,Radix ToggleGroup 要求),value / onValueChange,layout</Td></tr>
              <tr><Td mono>Chip</Td><Td mono>value(必填),startIcon,badge(計數指示器,ReactNode),endIcon(如 ChevronDown),disabled</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>與 SegmentedControl 的差異</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th></Th><Th>Chip</Th><Th>SegmentedControl</Th></tr></thead>
            <tbody>
              <tr><Td>選擇語意</Td><Td>多選為主,可選單選</Td><Td>固定單選(radio)</Td></tr>
              <tr><Td>視覺連接</Td><Td mono>各自獨立 pill,gap-2</Td><Td mono>Items 連體,-ml-px border 重疊</Td></tr>
              <tr><Td>圓角</Td><Td mono>rounded-full</Td><Td mono>rounded-md</Td></tr>
              <tr><Td>溢出處理</Td><Td>layout="scroll" / "menu"(共用 horizontal-overflow pattern)</Td><Td>不支援 overflow</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

const FILTERS = {
  featured: '精選', new: '新品', sale: '特價', limited: '限量',
  preorder: '預購', restocked: '補貨到店', discontinued: '下架',
}
const filterOptions = Object.keys(FILTERS)

export const Inspector: InspectorStory = {
  name: '元件檢閱器',
  parameters: {
    docs: { description: { story: '切換單選與多選，再從範例或 Controls 選取商品條件。兩種模式各自保留選取結果。' } },
  },
  args: {
    type: 'multiple',
    singleValue: 'featured',
    multiValue: ['featured'],
    disabled: false,
    withStartIcon: false,
    layout: 'wrap',
  },
  argTypes: {
    type: {
      name: '選取方式',
      control: { type: 'radio', labels: { single: '單選', multiple: '多選' } },
      options: ['single', 'multiple'],
    },
    singleValue: {
      name: '單選條件',
      if: { arg: 'type', eq: 'single' },
      control: { type: 'radio', labels: FILTERS },
      options: filterOptions,
    },
    multiValue: {
      name: '多選條件',
      if: { arg: 'type', eq: 'multiple' },
      control: { type: 'check', labels: FILTERS },
      options: filterOptions,
    },
    disabled: { name: '停用「下架」', control: 'boolean' },
    withStartIcon: { name: '顯示圖示', control: 'boolean' },
    layout: {
      name: '空間不足時',
      control: { type: 'radio', labels: { wrap: '換行', scroll: '橫向捲動', menu: '選單' } },
      options: ['wrap', 'scroll', 'menu'],
    },
  },
  render: function InspectorPreview(args) {
    const [, updateArgs] = useArgs<InspectorArgs>()
    const groupProps = args.type === 'multiple'
      ? { type: 'multiple' as const, value: args.multiValue, onValueChange: (multiValue: string[]) => updateArgs({ multiValue }) }
      : { type: 'single' as const, value: args.singleValue, onValueChange: (singleValue: string) => updateArgs({ singleValue }) }
    // 捲動區撐到框線(scroll / menu;組法同下方排版對照表,scroll-area.spec.md「捲動區撐到邊界」):框只留上下(menu 加右邊 ⌄ 外側)內距,
    // 左右那一份由 ChipGroup 的 className 帶(加在被捲的內容上);wrap 沒有捲動區,框照舊四邊內距
    const frameInset = args.layout === 'wrap' ? 'p-3' : args.layout === 'menu' ? 'py-3 pr-3' : 'py-3'
    const groupInset = args.layout === 'scroll' ? 'px-3' : args.layout === 'menu' ? 'pl-3' : undefined
    return (
      <div className={`max-w-md border border-border rounded-md ${frameInset}`}>
        <ChipGroup aria-label="商品篩選" layout={args.layout} className={groupInset} {...groupProps}>
          {Object.entries(FILTERS).map(([value, label]) => (
            <Chip
              key={value}
              value={value}
              startIcon={args.withStartIcon ? (value === 'featured' ? Star : TagIcon) : undefined}
              disabled={value === 'discontinued' && args.disabled}
            >
              {label}
            </Chip>
          ))}
        </ChipGroup>
      </div>
    )
  },
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>各狀態的色彩</H3>
        <Desc>底色固定為 <code>--surface</code>，圖示跟隨文字變色。停用時即使已選取，也會移除選取色。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>狀態</Th><Th>底色</Th><Th>邊框</Th><Th>文字與圖示</Th></tr></thead>
            <tbody>
              {[
                ['未選取', '--border', '--fg-secondary'],
                ['滑過未選取項目', '--border-hover', '--foreground'],
                ['已選取', '--primary', '--primary'],
                ['滑過已選取項目', '--primary-hover', '--primary-hover'],
                ['停用', '--border', '--fg-disabled'],
              ].map(([state, border, text]) => (
                <tr key={state}>
                  <Td>{state}</Td>
                  <Td><TokenCell token="--surface" /></Td>
                  <Td><TokenCell token={border} /></Td>
                  <Td><TokenCell token={text} /></Td>
                </tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>視覺並列對照</H3>
        <Desc>比較一般、已選、停用與已選後停用的差異。</Desc>
        <div className="flex flex-wrap items-center gap-8 px-6 py-5 rounded-md bg-canvas border border-divider">
          <div className="flex flex-col gap-2 items-start">
            <span className="text-footnote text-fg-muted font-mono">default</span>
            <ChipGroup type="multiple" defaultValue={[]}>
              <Chip value="electronics">電子產品</Chip>
            </ChipGroup>
          </div>
          <div className="flex flex-col gap-2 items-start">
            <span className="text-footnote text-fg-muted font-mono">selected</span>
            <ChipGroup type="multiple" defaultValue={['electronics']}>
              <Chip value="electronics">電子產品</Chip>
            </ChipGroup>
          </div>
          <div className="flex flex-col gap-2 items-start">
            <span className="text-footnote text-fg-muted font-mono">disabled</span>
            <ChipGroup type="multiple" defaultValue={[]}>
              <Chip value="electronics" disabled>電子產品</Chip>
            </ChipGroup>
          </div>
          <div className="flex flex-col gap-2 items-start">
            <span className="text-footnote text-fg-muted font-mono">selected + disabled</span>
            <ChipGroup type="multiple" defaultValue={['electronics']}>
              <Chip value="electronics" disabled>電子產品</Chip>
            </ChipGroup>
          </div>
        </div>
      </div>
    </div>
  ),
}

export const SelectionMatrix: Story = {
  name: '多選與單選',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>Multiple</H3>
        <Desc>再按一次可取消，選取值以陣列保存。</Desc>
        <ChipGroup type="multiple" defaultValue={['zh', 'en']}>
          <Chip value="zh">中文</Chip>
          <Chip value="en">英文</Chip>
          <Chip value="ja">日文</Chip>
          <Chip value="ko">韓文</Chip>
        </ChipGroup>
      </div>

      <div>
        <H3>Single(單選)</H3>
        <Desc>選取值為單一字串。切換項目會取消前一項。</Desc>
        <ChipGroup type="single" defaultValue="all">
          <Chip value="all">全部</Chip>
          <Chip value="active">進行中</Chip>
          <Chip value="done">已完成</Chip>
        </ChipGroup>
      </div>
    </div>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>高度跟隨 h-field-sm</H3>
        <ScrollArea className="mb-4">
          <table className="text-caption border-collapse">
            <thead><tr><Th>項目</Th><Th>值</Th><Th>Token / 對齊</Th></tr></thead>
            <tbody>
              <tr><Td>高度</Td><Td mono>h-field-sm</Td><Td>28px (md) / 32px (lg) — density-aware</Td></tr>
              <tr><Td>水平 padding</Td><Td mono>px-3</Td><Td>12px(對齊 Button sm)</Td></tr>
              <tr><Td>內部 gap</Td><Td mono>gap-1</Td><Td>4px(icon → label → suffix)</Td></tr>
              <tr><Td>Label 左右留白</Td><Td mono>px-1</Td><Td>4px 貼合視覺中心</Td></tr>
              <tr><Td>Chip 之間 gap</Td><Td mono>gap-2</Td><Td>8px(獨立 pill 間距)</Td></tr>
              <tr><Td>Icon size</Td><Td mono>16px</Td><Td>對齊 Button sm icon</Td></tr>
              <tr><Td>Border radius</Td><Td mono>rounded-full</Td><Td>獨立 pill 外形(非連體,與 SegmentedControl 區隔)</Td></tr>
              <tr><Td>Typography</Td><Td mono>text-body font-medium</Td><Td>14px 500 leading-compact</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <ChipGroup type="single" defaultValue="all">
          <Chip value="all">全部</Chip>
          <Chip value="active">進行中</Chip>
          <Chip value="done">已完成</Chip>
        </ChipGroup>
      </div>
    </div>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>篩選條件</H3>
        <Desc>滑過「新品」和已選取的「精選」，再按一下切換選取。停用的「下架」不會跟著變色，也不能選取。</Desc>
        <ChipGroup type="multiple" aria-label="商品狀態" defaultValue={['featured']}>
          <Chip value="new">新品</Chip>
          <Chip value="featured">精選</Chip>
          <Chip value="discontinued" disabled>下架</Chip>
        </ChipGroup>
      </div>
      <div>
        <H3>失效的附件</H3>
        <Desc>附件不能開啟時，滑過或按 Tab 聚焦仍能讀到原因。</Desc>
        <Chip variant="assist" disabled disabledReason="寄件人已移除這份附件">商品報價單.pdf</Chip>
      </div>
    </div>
  ),
}

// menu layout 必為 controlled(spec 禁止事項:uncontrolled menu 無法同步狀態);故獨立成元件用 useState
const MENU_LAYOUT_OPTIONS = ['電子產品', '家具', '食品', '服飾', '書籍', '運動', '玩具', '美妝', '家電']
function MenuLayoutExample({ className }: { className?: string }) {
  const [value, setValue] = useState<string[]>(['電子產品'])
  return (
    <ChipGroup type="multiple" layout="menu" value={value} onValueChange={(v) => setValue(v as string[])} className={className}>
      {MENU_LAYOUT_OPTIONS.map((label) => (
        <Chip key={label} value={label}>{label}</Chip>
      ))}
    </ChipGroup>
  )
}

export const LayoutMatrix: Story = {
  name: '排版（換行 vs 捲動 vs 選單）',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>wrap(預設)</H3>
        <Desc>寬度不足時依序換行，容器隨列數增高。</Desc>
        <div className="max-w-md border border-border rounded-md p-3">
          {/* defaultValue 必對應真實 chip value(chip value=中文 label);原 'a' 無對應 → 初始 0 選取的死示範 */}
          <ChipGroup type="multiple" defaultValue={['電子產品']}>
            {['電子產品', '家具', '食品', '服飾', '書籍', '運動', '玩具', '美妝', '家電'].map(label => (
              <Chip key={label} value={label}>{label}</Chip>
            ))}
          </ChipGroup>
        </div>
      </div>

      <div>
        <H3>scroll</H3>
        <Desc>單行捲動，邊緣淡出提示還有其他選項。水平內距設在捲動內容上。</Desc>
        {/* 捲動區撐到框線:框只留上下內距,左右那一份放進捲動內容(className 加在被捲的內容上;scroll-area.spec.md「捲動區撐到邊界」) */}
        <div className="max-w-md border border-border rounded-md py-3">
          {/* defaultValue 必對應真實 chip value(chip value=中文 label);原 'a' 無對應 → 初始 0 選取的死示範 */}
          <ChipGroup type="multiple" layout="scroll" defaultValue={['電子產品']} className="px-3">
            {['電子產品', '家具', '食品', '服飾', '書籍', '運動', '玩具', '美妝', '家電'].map(label => (
              <Chip key={label} value={label}>{label}</Chip>
            ))}
          </ChipGroup>
        </div>
      </div>

      <div>
        <H3>menu</H3>
        <Desc>單行保留所有選項，溢出時才顯示選單。以 <code>value</code> 與 <code>onValueChange</code> 同步選單與列上的狀態。</Desc>
        {/* 捲動區撐到框線:框只留上下與右邊(⌄ 外側)內距,左邊那一份放進捲動內容(className 加在被捲的內容上;scroll-area.spec.md「捲動區撐到邊界」) */}
        <div className="max-w-md border border-border rounded-md py-3 pr-3">
          <MenuLayoutExample className="pl-3" />
        </div>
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
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <ul className="list-disc pl-5 space-y-1">
          <li>按 Tab 進入群組，左右方向鍵移動焦點，再按 Tab 離開。</li>
          <li>按 Enter 或空白鍵切換選取。單選以 <code>aria-checked</code> 表示，多選以 <code>aria-pressed</code> 表示。</li>
          <li>鍵盤焦點框使用 <code>--ring</code>，線寬 2px，向外偏移 2px。文字對比至少 4.5:1（WCAG AA）。</li>
        </ul>
        <a href="https://www.radix-ui.com/primitives/docs/components/toggle-group#accessibility" target="_blank" rel="noopener noreferrer">Radix 群組鍵盤操作說明</a>
      </div>
    </div>
  ),
}
