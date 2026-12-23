import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { Mail, Bell, FileText, Bug, Rocket, ClipboardPaste, Copy, ExternalLink, Eye, Pencil } from 'lucide-react'
import { MenuItem, MenuGroup } from './menu-item'
import { Tag } from '@/design-system/components/Tag/tag'
import { CaptionedExamples, ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'
import { TypeBadge } from '@/design-system/stories-helpers/scene/work-item-type'
import { samplePersonCard, demoPersonPhoto, type DemoPersonName } from '@/design-system/stories-helpers/scene/person-card'
import { CircularProgress } from '@/design-system/components/CircularProgress/circular-progress'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'

// DS-wide canonical:person avatar 必 hover → ProfileCard(含 status / statusMessage / fields
// / actions / onViewMore,profile-card.spec.md 重要資訊)。demo helper:
// 真實人像走照片名冊(stories-helpers/data/people.ts,2026-11-11):頭像與名片同一張臉
const avatarSrc = (name: DemoPersonName, px = 96) => demoPersonPhoto(name, px)
// 人員名片樣本 = stories-helpers/scene/person-card.tsx(全 DS story 一份)
const personHover = (name: DemoPersonName, subtitle?: string) => samplePersonCard({ name, subtitle, avatarSrc: avatarSrc(name) })

const meta: Meta<typeof MenuItem> = {
  title: 'Design System/Internal/Menu/展示',
  component: MenuItem,
  tags: ['!dev'], // 內部元件不進側欄:產品拿不到它,讀者看設計原則和用到它的元件頁
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj<typeof MenuItem>

// 靜態預覽只呈現選項的排版。要勾選與鍵盤操作時，交給 SelectMenu。
const MenuContainer = ({ children, width = 320, role = 'group', label = '選項預覽' }: { children: React.ReactNode; width?: number; role?: 'group' | 'listbox'; label?: string }) => (
  <div role={role} aria-label={label} className="rounded-lg bg-surface-raised border border-border overflow-hidden"
    style={{ boxShadow: 'var(--elevation-200)', width }}>
    {children}
  </div>
)

// ── 名稱旁要放什麼(一頁比完五種做法)──
// 頭像兩格由 scripts/gates/browser/row-suffix-first-line-invariant.mjs 量:沒有說明 → 小頭像對第一行;有說明 → 大頭像對兩行的中間。

const Choice = ({ caption, label, children }: { caption: string; label: string; children: React.ReactNode }) => (
  <ExampleGroup className="w-[260px]">
    <ExampleCaption>{caption}</ExampleCaption>
    <MenuContainer width={260} label={label}><MenuGroup>{children}</MenuGroup></MenuContainer>
  </ExampleGroup>
)

export const RowContent: Story = {
  name: '名稱旁要放什麼',
  render: () => (
    <ExampleSection description="先問讀者只看名稱認不認得出來。認不出來，才多放一樣能分辨的東西。同一組選項用同一種做法，文字才會從同一條線開始。">
      <CaptionedExamples layout="wrap">
        <Choice caption="看名稱就懂，只放名稱" label="信箱">
          <MenuItem role="presentation">收件匣</MenuItem>
          <MenuItem role="presentation">草稿</MenuItem>
          <MenuItem role="presentation">已傳送</MenuItem>
        </Choice>
        <Choice caption="要知道差在哪裡，加圖示和一行說明" label="通知方式">
          <MenuItem role="presentation" startIcon={Mail} description="每天寄送一封摘要">電子郵件</MenuItem>
          <MenuItem role="presentation" startIcon={Bell} description="即時傳送到手機">推播通知</MenuItem>
        </Choice>
        {/* 類型徽章 = 彩底 + glyph,LucideIcon 表達不了 → startContent;stories-helpers/scene/work-item-type.tsx 的 TypeBadge(Select / Combobox / DropdownMenu 共用) */}
        <Choice caption="類型有固定顏色，放徽章" label="工作項類型">
          <MenuItem role="presentation" startContent={<TypeBadge hue="indigo" glyph={FileText} />} selected>Task</MenuItem>
          <MenuItem role="presentation" startContent={<TypeBadge hue="red" glyph={Bug} />}>Bug</MenuItem>
          <MenuItem role="presentation" startContent={<TypeBadge hue="turquoise" glyph={Rocket} />}>Release</MenuItem>
          <MenuItem role="presentation" startContent={<TypeBadge hue="purple" glyph={FileText} />} disabled>Epic（已停用）</MenuItem>
        </Choice>
        <Choice caption="選人，放頭像" label="負責人">
          <MenuItem role="presentation" avatar={{ src: avatarSrc('Alice Chen', 48), alt: 'Alice Chen', color: 'indigo', hoverCard: personHover('Alice Chen') }}>Alice Chen</MenuItem>
          <MenuItem role="presentation" avatar={{ src: avatarSrc('Bob Wang', 48), alt: 'Bob Wang', color: 'magenta', hoverCard: personHover('Bob Wang') }}>Bob Wang</MenuItem>
          <MenuItem role="presentation" avatar={{ src: avatarSrc('Carol Lin', 48), alt: 'Carol Lin', color: 'green', hoverCard: personHover('Carol Lin') }}>Carol Lin</MenuItem>
        </Choice>
        <Choice caption="跨部門選人，再補上部門" label="跨部門負責人">
          <MenuItem role="presentation" avatar={{ src: avatarSrc('Alice Chen', 64), alt: 'Alice Chen', color: 'indigo', hoverCard: personHover('Alice Chen', '設計部門') }} description="設計部門">Alice Chen</MenuItem>
          <MenuItem role="presentation" avatar={{ src: avatarSrc('Bob Wang', 64), alt: 'Bob Wang', color: 'magenta', hoverCard: personHover('Bob Wang', '工程部門') }} description="工程部門">Bob Wang</MenuItem>
          <MenuItem role="presentation" avatar={{ src: avatarSrc('Carol Lin', 64), alt: 'Carol Lin', color: 'green', hoverCard: personHover('Carol Lin', '行銷部門') }} description="行銷部門">Carol Lin</MenuItem>
        </Choice>
      </CaptionedExamples>
    </ExampleSection>
  ),
}

// visual-assertions.json 固定量測這個案例;只放名稱的樣子讀者看上面「名稱旁要放什麼」第一格。
export const Default: Story = {
  name: '基本',
  tags: ['test-only'],
  render: () => (
    <MenuContainer><MenuGroup>
      <MenuItem role="presentation">收件匣</MenuItem>
      <MenuItem role="presentation">草稿</MenuItem>
      <MenuItem role="presentation">已傳送</MenuItem>
    </MenuGroup></MenuContainer>
  ),
}

// ── 訊息列(沒有選項 / 載入中):與 header 同族的非互動列,列幾何同選項、次要色、內容置中 ──

// 測試專用:讀者看設計規格「色彩對照表」的訊息列;這一則留給 menu-message-row 閘量 MenuItem 自己的訊息列。
export const Messages: Story = {
  name: '訊息列(沒有選項 / 載入中)',
  tags: ['test-only'],
  render: () => (
    // 工單「指派人員」選單的兩種非選項狀態:名錄回來但沒有人 / 名錄還在載入。
    // 前綴槽放列圖示尺寸(md = ICON_SIZE.md)的轉圈,文字仍可見。
    <div className="flex gap-[var(--layout-space-loose)]">
      <MenuContainer width={240}><MenuGroup>
        <MenuItem role="presentation" message>沒有人員</MenuItem>
      </MenuGroup></MenuContainer>
      <MenuContainer width={240}><MenuGroup>
        <MenuItem role="presentation" message startContent={<CircularProgress size={ICON_SIZE.md} />}>載入選項中</MenuItem>
      </MenuGroup></MenuContainer>
    </div>
  ),
}

// 停用的列:文字與圖示換停用字色(跟名字同一個灰)、自帶顏色的標籤整塊變淡,都只變淡一次(menu-item.spec.md「狀態」disabled)。
// 列維持元件自己的 option 角色(外層是 listbox):停用要能被輔助技術讀到,對比檢查才知道這一列不能用。
export const DisabledRowDimsOnce: Story = {
  name: '停用的操作與選項(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-wrap items-start gap-[var(--layout-space-loose)]">
      <MenuContainer /* @composite-role-allow: 只服務自動量測(test-only)的停用列顏色樣本,不給人操作;真正的選單由 SelectMenu / DropdownMenu 管鍵盤(複查 2026-12-22) */ role="listbox" label="合約檔案的操作"><MenuGroup>
        <MenuItem startIcon={Copy} endContent={<span className="text-caption text-fg-muted tracking-shortcut">⌘C</span>}>複製</MenuItem>
        <MenuItem startIcon={ClipboardPaste} disabled endContent={<span data-text className="text-caption text-fg-muted tracking-shortcut">⌘V</span>}>貼上</MenuItem>
      </MenuGroup><MenuGroup>
        <MenuItem startIcon={Pencil} endContent={<ExternalLink size={16} aria-hidden className="text-fg-muted" />}>在雲端硬碟編輯</MenuItem>
        <MenuItem startIcon={Eye} disabled endContent={<ExternalLink data-text size={16} aria-hidden className="text-fg-muted" />}>在新分頁預覽</MenuItem>
      </MenuGroup></MenuContainer>
      <MenuContainer /* @composite-role-allow: 只服務自動量測(test-only)的停用列顏色樣本,不給人操作;真正的選單由 SelectMenu / DropdownMenu 管鍵盤(複查 2026-12-22) */ role="listbox" label="合約"><MenuGroup>
        <MenuItem startIcon={FileText} description="第三季" tag={<Tag color="green">已簽署</Tag>}>採購合約</MenuItem>
        <MenuItem startIcon={FileText} description="第四季" tag={<Tag color="blue">審核中</Tag>}>保密合約</MenuItem>
        <MenuItem startIcon={FileText} description="已過期，不能再選" disabled tag={<span data-own-color className="inline-flex"><Tag color="red">已過期</Tag></span>}>租賃合約</MenuItem>
      </MenuGroup></MenuContainer>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const layers = (start: Element) => {
      let faded = 0
      for (let el: Element | null = start; el && el !== canvasElement; el = el.parentElement) if (Number(getComputedStyle(el).opacity) < 1) faded += 1
      return faded
    }
    const labelInk = getComputedStyle(within(canvasElement).getByText('貼上')).color
    for (const part of canvasElement.querySelectorAll('[data-text]')) {
      await expect(getComputedStyle(part).color, '行尾的字、圖示跟名字同一個灰').toBe(labelInk)
      await expect(layers(part), '換了字色就不再降透明').toBe(0)
    }
    await expect(layers(canvasElement.querySelector('[data-own-color] > * > *, [data-own-color] > *')!), '彩色標籤只有一層降透明').toBe(1)
  },
}
