import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, within } from 'storybook/test'
import { Mail, Bell, Settings, FileText, Bug, Rocket, ChevronDown, ClipboardPaste, Copy, ExternalLink, Eye, Pencil } from 'lucide-react'
import { MenuItem, MenuGroup } from './menu-item'
import { SelectMenu, type SelectMenuOption } from '@/design-system/components/SelectMenu/select-menu'
import { Avatar, AVATAR_STACK_CLASS, AVATAR_STACK_ITEM_CLASS, avatarStackItemStyle, type AvatarData } from '@/design-system/components/Avatar/avatar'
import { Button } from '@/design-system/components/Button/button'
import { Tag } from '@/design-system/components/Tag/tag'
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
  tags: ['!dev'],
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

// ── 基本 ──

export const Default: Story = {
  name: '基本',
  render: () => (
    <MenuContainer><MenuGroup>
      <MenuItem role="presentation">收件匣</MenuItem>
      <MenuItem role="presentation">草稿</MenuItem>
      <MenuItem role="presentation">已傳送</MenuItem>
    </MenuGroup></MenuContainer>
  ),
}

export const WithDescription: Story = {
  name: '前置圖示 + 說明文字',
  render: () => (
    <MenuContainer>
      <MenuGroup>
        <MenuItem role="presentation" header>通知方式</MenuItem>
        <MenuItem role="presentation" startIcon={Mail} description="每天寄送一封摘要">電子郵件</MenuItem>
        <MenuItem role="presentation" startIcon={Bell} description="即時傳送到手機">推播通知</MenuItem>
      </MenuGroup>
      <MenuGroup>
        <MenuItem role="presentation" header>通知時間</MenuItem>
        <MenuItem role="presentation" startIcon={Settings} description="設定暫停收信和推播的時段">勿擾時段</MenuItem>
      </MenuGroup>
    </MenuContainer>
  ),
}

// ── Avatar（無 description → inline 20/24px）──

export const AvatarInline: Story = {
  name: '頭像',
  render: () => (
    <MenuContainer><MenuGroup>
      <MenuItem role="presentation" avatar={{ src: avatarSrc('Alice Chen', 48), alt: "Alice Chen", color: "indigo", hoverCard: personHover('Alice Chen') }}>Alice Chen</MenuItem>
      <MenuItem role="presentation" avatar={{ src: avatarSrc('Bob Wang', 48), alt: "Bob Wang", color: "magenta", hoverCard: personHover('Bob Wang') }}>Bob Wang</MenuItem>
      <MenuItem role="presentation" avatar={{ src: avatarSrc('Carol Lin', 48), alt: "Carol Lin", color: "green", hoverCard: personHover('Carol Lin') }}>Carol Lin</MenuItem>
    </MenuGroup></MenuContainer>
  ),
}

// ── Avatar + description（block 32/40px) ──

export const AvatarBlock: Story = {
  name: '頭像 + 說明文字',
  render: () => (
    <MenuContainer><MenuGroup>
      <MenuItem role="presentation" avatar={{ src: avatarSrc('Alice Chen', 64), alt: "Alice Chen", color: "indigo", hoverCard: personHover('Alice Chen', '設計部門') }} description="設計部門">Alice Chen</MenuItem>
      <MenuItem role="presentation" avatar={{ src: avatarSrc('Bob Wang', 64), alt: "Bob Wang", color: "magenta", hoverCard: personHover('Bob Wang', '工程部門') }} description="工程部門">Bob Wang</MenuItem>
      <MenuItem role="presentation" avatar={{ src: avatarSrc('Carol Lin', 64), alt: "Carol Lin", color: "green", hoverCard: personHover('Carol Lin', '行銷部門') }} description="行銷部門">Carol Lin</MenuItem>
    </MenuGroup></MenuContainer>
  ),
}

// ── startContent(自訂 leading 徽章;佔位排列 = startIcon 同容器,見 menu-item.spec.md「結構」)──

// 類型徽章 demo helper(CAT_SOLID token pair;size-4 = ICON_SIZE sm/md)—— 2026-11-26 搬到 stories-helpers/scene/work-item-type.tsx,
// Select / Combobox / DropdownMenu 的「選項前綴:工作項類型」範例共用同一個(Rule-of-3)。

export const WithStartContent: Story = {
  name: '自訂前綴內容',
  render: () => (
    // 工作項類型設定的左側導覽(專案管理工具的類型設定頁):類型徽章 = 彩底 + glyph,
    // LucideIcon 表達不了 → startContent;selected = 目前編輯中的類型
    <MenuContainer width={224}>
      <MenuGroup>
        <MenuItem role="presentation" size="sm" startContent={<TypeBadge hue="indigo" glyph={FileText} />} selected>Task</MenuItem>
        <MenuItem role="presentation" size="sm" startContent={<TypeBadge hue="red" glyph={Bug} />}>Bug</MenuItem>
        <MenuItem role="presentation" size="sm" startContent={<TypeBadge hue="turquoise" glyph={Rocket} />}>Release</MenuItem>
        <MenuItem role="presentation" size="sm" startContent={<TypeBadge hue="purple" glyph={FileText} />} disabled>Epic（已停用）</MenuItem>
      </MenuGroup>
    </MenuContainer>
  ),
}

// ── 訊息列(沒有選項 / 載入中):與 header 同族的非互動列,列幾何同選項、次要色、內容置中 ──

export const Messages: Story = {
  name: '訊息列(沒有選項 / 載入中)',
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

function projectMember(value: string, name: DemoPersonName, department: string, color: AvatarData['color']) {
  return {
    value,
    label: name,
    description: department,
    avatar: { src: avatarSrc(name, 64), alt: name, color, hoverCard: personHover(name, department) },
  }
}

const members = [
  projectMember('alice', 'Alice Chen', '設計部門', 'indigo'),
  projectMember('bob', 'Bob Wang', '工程部門', 'magenta'),
  {
    ...projectMember('carol', 'Carol Lin', '行銷部門', 'green'),
    disabled: true, disabledReason: '已離職，無法加入專案',
  },
  projectMember('david', 'David Wu', '工程部門', 'blue'),
  projectMember('emma', 'Emma Yang', '行銷部門', 'yellow'),
] satisfies SelectMenuOption[]

function MemberSelection() {
  const [selected, setSelected] = useState(['alice', 'david', 'emma'])
  const current = members.filter(({ value }) => selected.includes(value))
  return (
    <div className="flex flex-wrap items-center gap-[var(--layout-space-tight)]">
      <SelectMenu
        multiple
        aria-label="專案成員"
        options={members}
        value={selected}
        onValueChange={(value) => setSelected(value as string[])}
      >
        <Button variant="tertiary" endIcon={ChevronDown}>專案成員（{selected.length}）</Button>
      </SelectMenu>
      {current.length > 0 && (
        <div role="group" aria-label="已選成員" className={`flex items-center ${AVATAR_STACK_CLASS}`}>
          {current.map(({ value, avatar }, i) => (
            <span key={value} className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(i, current.length)}>
              <Avatar {...avatar} stacked size={24} />
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export const FullExample: Story = {
  name: '多選成員',
  render: () => <MemberSelection />,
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
