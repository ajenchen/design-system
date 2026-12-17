// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Star, Tag as TagIcon } from 'lucide-react'
import { Chip, ChipGroup } from './chip'
import { H3, Desc, Td, Th, TokenCell, Swatch } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

type InspectorArgs = {
  type: 'single' | 'multiple'
  selected: boolean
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
        <Desc>Chip 是 <a href="https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/docs/components/chip.md#L228-L234" className="text-primary hover:text-primary-hover font-medium" target="_blank" rel="noreferrer">Material Design Filter Chip</a> 實作——多選或單選的 pill 控件(<code>type</code> 必填)。基於 Radix ToggleGroup,橋接 DS token。視覺上是一排獨立的 <code>rounded-full</code> pill,各自有 <code>gap-2</code> 間距(非連體,這是跟 SegmentedControl 的主要差異)。</Desc>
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
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>元件</Th><Th>主要 Props</Th></tr></thead>
            <tbody>
              <tr><Td mono>ChipGroup</Td><Td mono>type: 'single' | 'multiple'(必填,Radix ToggleGroup 要求),value / onValueChange,layout</Td></tr>
              <tr><Td mono>Chip</Td><Td mono>value(必填),startIcon,badge(計數指示器,ReactNode),endIcon(如 ChevronDown),disabled</Td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>與 SegmentedControl 的差異</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th></Th><Th>Chip</Th><Th>SegmentedControl</Th></tr></thead>
            <tbody>
              <tr><Td>選擇語意</Td><Td>多選為主,可選單選</Td><Td>固定單選(radio)</Td></tr>
              <tr><Td>視覺連接</Td><Td mono>各自獨立 pill,gap-2</Td><Td mono>Items 連體,-ml-px border 重疊</Td></tr>
              <tr><Td>圓角</Td><Td mono>rounded-full</Td><Td mono>rounded-md</Td></tr>
              <tr><Td>溢出處理</Td><Td>layout="scroll" / "menu"(共用 horizontal-overflow pattern)</Td><Td>不支援 overflow</Td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

export const Inspector: InspectorStory = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story: '在右側 Controls 面板切換 type / selected / disabled / startIcon / layout,即時查看 Chip 狀態,取代 Figma inspect。',
      },
    },
  },
  args: {
    type: 'multiple',
    selected: true,
    disabled: false,
    withStartIcon: false,
    layout: 'wrap',
  },
  argTypes: {
    type: {
      control: 'radio',
      options: ['single', 'multiple'],
      description: 'ToggleGroup 選擇模式(必填,Radix 要求):multiple(多選)/ single(單選互斥)',
    },
    selected: {
      control: 'boolean',
      description: '「精選」chip 是否選中(預覽選中態視覺)',
    },
    disabled: {
      control: 'boolean',
      description: '「下架」chip 是否停用',
    },
    withStartIcon: {
      control: 'boolean',
      description: '是否在 chip 加 startIcon(Tag / Star)',
    },
    layout: {
      control: 'radio',
      options: ['wrap', 'scroll', 'menu'],
      description: 'overflow 行為:wrap(換行,預設)/ scroll(fade mask)/ menu(收入 Dropdown)',
    },
  },
  // 2026-07-14 dim-26 修:原 mount-only defaultValue — Controls 切 selected 不生效,且
  // layout=menu 違反 chip.spec.md「menu 模式需要 controlled ChipGroup」
  // (chip.tsx#MenuChipGroup 的 toggleFromMenu runtime warn)。改 controlled inner(repo anatomy 慣例 useState Inner)+
  // key remount 讓 Controls 切換 type / selected 即時反映。
  render: (args) => <InspectorControlled key={`${args.type}-${args.selected}`} {...args} />,
}

const InspectorControlled = (args: InspectorArgs) => {
  const [multiValue, setMultiValue] = useState<string[]>(args.selected ? ['featured'] : [])
  const [singleValue, setSingleValue] = useState<string>(args.selected ? 'featured' : '')
  const groupProps =
    args.type === 'multiple'
      ? ({ type: 'multiple' as const, value: multiValue, onValueChange: setMultiValue })
      : ({ type: 'single' as const, value: singleValue, onValueChange: setSingleValue })
  // 捲動區撐到框線(scroll / menu;組法同下方排版對照表,scroll-area.spec.md「捲動區撐到邊界」):框只留上下(menu 加右邊 ⌄ 外側)內距,
  // 左右那一份由 ChipGroup 的 className 帶(加在被捲的內容上);wrap 沒有捲動區,框照舊四邊內距
  const frameInset = args.layout === 'wrap' ? 'p-3' : args.layout === 'menu' ? 'py-3 pr-3' : 'py-3'
  const groupInset = args.layout === 'scroll' ? 'px-3' : args.layout === 'menu' ? 'pl-3' : undefined
  return (
    <div className={`max-w-md border border-border rounded-md ${frameInset}`}>
      <ChipGroup layout={args.layout} className={groupInset} {...groupProps}>
        <Chip value="featured" startIcon={args.withStartIcon ? Star : undefined}>精選</Chip>
        <Chip value="new" startIcon={args.withStartIcon ? TagIcon : undefined}>新品</Chip>
        <Chip value="sale">特價</Chip>
        <Chip value="limited">限量</Chip>
        <Chip value="discontinued" disabled={args.disabled}>下架</Chip>
      </ChipGroup>
    </div>
  )
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>狀態 × 色彩 Token 矩陣</H3>
        <Desc>
          Chip 採 pill-設計準則 選中規則(跟 SegmentedControl 共用;semantic.css SSOT,2026-07-06 拍板改 base):selected 時 <code>--primary</code> 同時染 border 和 text,
          底色維持 <code>--surface</code> 不變——不用 primary-subtle 底色(那是 Button subtle 的視覺語言,跟 filter chip 不同)。
          視覺輕量是 filter 語意必要條件,避免 chip 群組喧賓奪主壓過資料表格。
        </Desc>
        <div className="overflow-x-auto mb-4">
          <table className="text-caption border-collapse min-w-[640px]">
            <thead>
              <tr>
                <Th>狀態</Th>
                <Th>Background</Th>
                <Th>Border</Th>
                <Th>Text</Th>
                <Th>Icon</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>default(unselected)</Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--surface" size="sm" /><span className="font-mono">--surface</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--border" size="sm" /><span className="font-mono">--border</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--fg-secondary" size="sm" /><span className="font-mono">--fg-secondary</span></span></Td>
                <Td mono>currentColor</Td>
              </tr>
              <tr>
                <Td mono>hover(unselected)</Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--surface" size="sm" /><span className="font-mono">--surface</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--border-hover" size="sm" /><span className="font-mono">--border-hover</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--foreground" size="sm" /><span className="font-mono">--foreground</span></span></Td>
                <Td mono>currentColor</Td>
              </tr>
              <tr>
                <Td mono>selected</Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--surface" size="sm" /><span className="font-mono">--surface(不變)</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--primary" size="sm" /><span className="font-mono">--primary</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--primary" size="sm" /><span className="font-mono">--primary</span></span></Td>
                <Td mono>currentColor</Td>
              </tr>
              <tr>
                <Td mono>disabled</Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--surface" size="sm" /><span className="font-mono">--surface</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--border" size="sm" /><span className="font-mono">--border(不升階)</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--fg-disabled" size="sm" /><span className="font-mono">--fg-disabled</span></span></Td>
                <Td mono>currentColor</Td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>視覺並列對照</H3>
        <Desc>左 default / 中 selected / 右 disabled,觀察 border 同時染 primary(base)的視覺變化(非 bg 變化)。</Desc>
        <div className="flex items-center gap-8 px-6 py-5 rounded-md bg-canvas border border-divider">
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
        <p className="text-footnote text-fg-muted mt-3">
          selected 只把 border + text 同步染 primary、底色維持 surface 不變,不做 bg 染色——保持 filter row 的視覺輕量(理由見下一段)。
        </p>
      </div>

      <div>
        <H3>為什麼不用 primary-subtle 底色</H3>
        <Desc>
          <code>--primary-subtle</code> 的 bg 染色是 Button subtle variant 的視覺語言,適用於「行為選項」(如 pagination hover);
          Chip 是「篩選條件」,多選時可能同時亮 5-10 個——若每個都填底色,filter row 會蓋過主內容表格,破壞資訊層次。
          只染 border + text 保持背景通透,對齊 SegmentedControl / Tabs 未選 hover 的 pill-設計準則。
        </Desc>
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
        <Desc>選取任意數量——filter panel 的 tag 選取、toolbar 多選過濾。</Desc>
        <ChipGroup type="multiple" defaultValue={['zh', 'en']}>
          <Chip value="zh">中文</Chip>
          <Chip value="en">英文</Chip>
          <Chip value="ja">日文</Chip>
          <Chip value="ko">韓文</Chip>
        </ChipGroup>
      </div>

      <div>
        <H3>Single(單選)</H3>
        <Desc>互斥單選——當需要 chip 的視覺感(rounded-full, 獨立 pill)但語意是互斥時使用。若需 compact 連體,改用 SegmentedControl。</Desc>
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
        <H3>單一 size = h-field-sm(28 / 32 density-aware)</H3>
        <Desc>
          Chip 故意只有一種尺寸——既有使用場景(filter bar、tag panel)共享同一密度,多 size
          不增加語意表達力,只會擴張 API 與組合分歧。Chip 是 filter 語意,filter 列的視覺重量應該固定;如果需要多 tier,那是
          Button 或 Tabs 的領域。
        </Desc>
        <div className="overflow-x-auto mb-4">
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
        </div>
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
        <H3>四種狀態 × 色彩 Token</H3>
        <Desc>
          選中態走 pill-設計準則 規則(跟 SegmentedControl 完全一致):
          primary base 同時染 border 和 text,底色維持 bg-surface 不變——不用 primary-subtle
          底色(那是 Button subtle 的視覺語言,跟 chip 不同)。
        </Desc>
        <div className="overflow-x-auto mb-4">
          <table className="text-caption border-collapse">
            <thead><tr><Th>狀態</Th><Th>Background</Th><Th>Border</Th><Th>Text</Th></tr></thead>
            <tbody>
              <tr>
                <Td mono>default</Td>
                <Td><TokenCell token="--surface" /></Td>
                <Td><TokenCell token="--border" /></Td>
                <Td><TokenCell token="--fg-secondary" /></Td>
              </tr>
              <tr>
                <Td mono>hover(未選)</Td>
                <Td><TokenCell token="--surface" /></Td>
                <Td><TokenCell token="--border-hover" display="border-hover" /></Td>
                <Td><TokenCell token="--foreground" /></Td>
              </tr>
              <tr>
                <Td mono>selected (data-state=on)</Td>
                <Td><TokenCell token="--surface" /></Td>
                <Td><TokenCell token="--primary" display="primary" /></Td>
                <Td><TokenCell token="--primary" display="primary" /></Td>
              </tr>
              <tr>
                <Td mono>disabled</Td>
                <Td><TokenCell token="--surface" /></Td>
                <Td><TokenCell token="--border" /></Td>
                <Td><TokenCell token="--fg-disabled" display="fg-disabled" /></Td>
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <div className="text-caption text-fg-muted mb-2">四種狀態並存(hover 可在 Storybook 上試)</div>
          <ChipGroup type="multiple" defaultValue={['selected']}>
            <Chip value="default">Default(未選)</Chip>
            <Chip value="hover">Hover 我 ↓</Chip>
            <Chip value="selected">Selected</Chip>
            <Chip value="disabled" disabled>Disabled</Chip>
          </ChipGroup>
        </div>
      </div>

      <div>
        <H3>Selected 色彩跟 SegmentedControl 完全一致</H3>
        <Desc>
          兩者都是 pill 選擇語意(filter / 單選 radio),選中態視覺語言統一:
          primary base 染 border + text,底色不變。只有「連體 vs 獨立」的視覺差異,選中規則是同一套。
        </Desc>
        <div className="border border-dashed border-divider rounded-md p-4">
          <div className="text-caption text-fg-muted mb-2">Chip(獨立 pill)</div>
          <ChipGroup type="single" defaultValue="active">
            <Chip value="all">全部</Chip>
            <Chip value="active">進行中</Chip>
            <Chip value="done">已完成</Chip>
          </ChipGroup>
        </div>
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
        <Desc>超出容器自然換行。適合空間充裕的 filter panel。</Desc>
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
        <Desc>水平捲動 + fade mask(共用 <code>horizontal-overflow</code> pattern,跟 Tabs 一致)。適合空間受限但希望保留 chip 視覺的場景。</Desc>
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
        <H3>menu(show-all navigator dropdown)</H3>
        <Desc>所有 chip 留在單行水平捲動容器,全部可見可點(不隱藏);dropdown 永遠列出全部 chip 供快速勾選(show-all navigator:不做動態 overflow 計算)。適合 chip 很多但使用者不常切後面的場景。</Desc>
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
        <p><b>ARIA / Pattern</b>:繼承 Radix toggle-group 鍵盤模式(role / aria-* / 鍵盤導覽)。詳 <a href="https://www.radix-ui.com/primitives/docs/components/toggle-group#accessibility" target="_blank" rel="noopener noreferrer">Radix Accessibility docs</a>。</p>
        <p><b>Keyboard 行為</b>:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Tab — 進入整組 chip(只有一個 Tab 停留點)</li>
          <li>←/→ — 在組內 chip 之間移動焦點</li>
          <li>Tab — 再按一次離開整組</li>
          <li>Enter / Space — 切換選取</li>
        </ul>
        <p><b>Focus</b>:鍵盤焦點畫全域 :focus-visible 外描邊(outline: 2px solid var(--ring),往外 2px;元件不寫任何 class)。整組 chip 用方向鍵移動焦點、Tab 進出整組——這不是 Dialog 那種把焦點鎖在裡面的行為。</p>
        <p><b>驗證</b>:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA 對比 ≥ 4.5:1(文字)</p>
      </div>
    </div>
  ),
}
