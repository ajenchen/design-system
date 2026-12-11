// @story-history: SelectionControl 是 isInternal primitive,被 Checkbox / RadioGroup 消費;本檔為 primitive 自家 Internal 結構文件,裸用 <SelectionItem control={...}> 為 API 展示豁免(consumer 仍走 wrapper 形態 <Checkbox icon>/<RadioGroupItem avatar>,spec「不准裸用」;2026-07-04 audit 判定);hasSizes 由 anatomy.stories.tsx SizeMatrix auto-compile owns size showcase(2026-05-15 F-migration);Default 由 NotificationPreferences / PlanPicker 等真實 consumer 情境覆蓋。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Mail, Bell, Folder, Shield } from 'lucide-react'
import { SelectionItem } from './selection-item'
import { samplePersonCard, demoPersonPhoto, type DemoPersonName } from '@/design-system/stories-helpers/scene/person-card'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'

const meta: Meta<typeof SelectionItem> = {
  title: 'Design System/Internal/SelectionControl/展示',
  component: SelectionItem,
  tags: ['!dev'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'SelectionItem 是 Checkbox 與 RadioGroup 共用的 item 佈局 primitive——提供 control + optional prefix(icon/avatar) + content(label/description) 的 3-slot 結構,並處理 `py = (field-height - 1lh) / 2` 的 padding 公式讓單行高度對齊同 size 的 Input。App 層級應使用 Checkbox / RadioGroup,不直接使用 SelectionItem——前兩個情境展示 primitive 被 Checkbox / RadioGroup 包出的樣貌;後兩個(前綴圖示 / 前綴頭像)直接以 primitive 展示 prefix slot 結構(docs 結構展示用,非 App 層用法)。',
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof SelectionItem>

/* ═══════════════════════════════════════════════════════════════════════════
   Story 1:Checkbox consumer — 通知偏好設定
   ═══════════════════════════════════════════════════════════════════════════ */

export const NotificationPreferences: Story = {
  name: '通知偏好',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-md">
      <p className="text-caption text-fg-muted">
        帳號設定頁 — 勾選要接收的通知類型。由 Checkbox 消費 SelectionItem 提供結構。
      </p>
      <CheckboxGroup aria-label="通知類型">
        <Checkbox defaultChecked label="產品更新電子報" description="每兩週寄送,可隨時取消訂閱" />
        <Checkbox label="安全性警告" description="登入裝置變動、密碼變更等重要事件" />
        <Checkbox defaultChecked label="Workspace 邀請通知" />
        <Checkbox label="行銷活動優惠" description="我想收到優惠碼與限時活動資訊" />
      </CheckboxGroup>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   Story 2:RadioGroup consumer — 計畫方案選擇
   ═══════════════════════════════════════════════════════════════════════════ */

export const PlanPicker: Story = {
  name: '方案選擇',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-md">
      <p className="text-caption text-fg-muted">
        帳單頁切換付款週期 — RadioGroup 消費 SelectionItem。
      </p>
      <RadioGroup defaultValue="annual">
        <RadioGroupItem value="monthly" label="月繳" description="$12 / 月 · 可隨時取消" />
        <RadioGroupItem value="annual" label="年繳(省 20%)" description="$115 / 年 · 相當於 $9.6 / 月" />
        <RadioGroupItem value="lifetime" label="終身買斷" description="$299 一次付款 · 僅限 Pro plan" />
      </RadioGroup>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   Story 3:Prefix icon(Checkbox + icon)
   ═══════════════════════════════════════════════════════════════════════════ */

export const WithPrefixIcon: Story = {
  name: '前綴圖示',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-md">
      <p className="text-caption text-fg-muted">
        Figma-like permission scope picker — control + icon(24px 閾值內 inline)+ label + description。
      </p>
      <CheckboxGroup aria-label="權限範圍">
        <SelectionItem
          control={<Checkbox defaultChecked aria-label="讀取 email 信箱" />}
          icon={Mail}
          label="讀取 email 信箱"
          description="僅用於通知,永遠不會外流"
        />
        <SelectionItem
          control={<Checkbox aria-label="存取 Drive 檔案" />}
          icon={Folder}
          label="存取 Drive 檔案"
          description="讀取並修改你授權的資料夾"
        />
        <SelectionItem
          control={<Checkbox defaultChecked aria-label="推播通知權限" />}
          icon={Bell}
          label="推播通知權限"
        />
        <SelectionItem
          control={<Checkbox aria-label="Admin 層級操作" />}
          icon={Shield}
          label="Admin 層級操作"
          description="僅限 workspace owner 開啟"
          disabled
        />
      </CheckboxGroup>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   Story 4:Prefix avatar block(Checkbox + avatar + description)
   ═══════════════════════════════════════════════════════════════════════════ */

export const WithPrefixAvatarBlock: Story = {
  name: '前綴頭像',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-md">
      <p className="text-caption text-fg-muted">
        多選 reviewer — 說明是「職稱 · 團隊」這類辨認用的短資料 → 指定 readingMode="scanning" 快速找(item-anatomy「兩種閱讀模式」);
        大頭像照「Avatar 尺寸選擇」快速找那一排(md 32),跟 control 一起對齊名字 + 說明的中間。名字是勾選的選項 → 一般粗細(「名字粗細」)。
      </p>
      <CheckboxGroup aria-label="Reviewers">
        <SelectionItem
          control={<Checkbox defaultChecked aria-label="選取 Ada Chen" />}
          avatar={{ src: demoPersonPhoto('Ada Chen', 64), alt: 'Ada Chen', color: 'indigo', hoverCard: samplePersonCard({ name: 'Ada Chen', avatarSrc: demoPersonPhoto('Ada Chen', 128) }) }}
          label="Ada Chen"
          description="Design Engineer · Frontend team"
          readingMode="scanning"
        />
        <SelectionItem
          control={<Checkbox aria-label="選取張美真" />}
          avatar={{ src: demoPersonPhoto('張美真', 64), alt: '張美真', color: 'magenta', hoverCard: samplePersonCard({ name: '張美真', avatarSrc: demoPersonPhoto('張美真', 128) }) }}
          label="張美真"
          description="Product Designer · Platform team"
          readingMode="scanning"
        />
        <SelectionItem
          control={<Checkbox defaultChecked aria-label="選取林伯彥" />}
          avatar={{ src: demoPersonPhoto('林伯彥', 64), alt: '林伯彥', color: 'green', hoverCard: samplePersonCard({ name: '林伯彥', avatarSrc: demoPersonPhoto('林伯彥', 128) }) }}
          label="林伯彥"
          description="Staff Engineer · Infra team"
          readingMode="scanning"
        />
      </CheckboxGroup>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   只給量測閘用(test-only):勾選列群組有的列沒有說明(BL-441)
   ═══════════════════════════════════════════════════════════════════════════ */

// 量「同一份名單只用一種頭像」(item-anatomy.spec.md「Avatar 尺寸選擇」):CheckboxGroup / RadioGroup 裡任一列有頭像 + 說明 → 整個群組大頭像,
// 沒有說明的列也是大頭像、列跟著頭像長高、名字對頭像中間;頭像一樣大,每一列文字的起點才會同一個 x。
// 挑審核人(說明是「職稱 · 團隊」短資料 → 快速找)/ 指派值班人(說明是要讀完的句子 → 閱讀,預設)各一份;外部協作者、新進同事沒有說明。
const REVIEWER_CANDIDATES: { name: DemoPersonName; note?: string }[] = [
  { name: 'Ada Chen', note: 'Design Engineer · Frontend team' },
  { name: 'Bob Wang' },
  { name: '張美真', note: 'Product Designer · Platform team' },
  { name: '林伯彥' },
]
const ON_DUTY_CANDIDATES: { name: DemoPersonName; note?: string }[] = [
  { name: '林雅婷', note: '這週值班,通常一小時內回覆' },
  { name: '陳俊宇' },
  { name: '張詠晴', note: '負責帳務相關問題,週末不在線上' },
  { name: '王俊傑' },
]

export const MixedDescriptionGroupsProbe: Story = {
  name: '勾選挑人:有的列沒有說明',
  tags: ['test-only'],
  render: () => (
    <div className="flex items-start gap-6">
      <CheckboxGroup aria-label="加入審核人" className="w-[320px]">
        {REVIEWER_CANDIDATES.map((p) => (
          <Checkbox key={p.name} readingMode="scanning" avatar={{ src: demoPersonPhoto(p.name, 64), alt: p.name }} label={p.name} description={p.note} />
        ))}
      </CheckboxGroup>
      <RadioGroup aria-label="指派值班人" defaultValue="林雅婷" className="w-[320px]">
        {ON_DUTY_CANDIDATES.map((p) => (
          <RadioGroupItem key={p.name} value={p.name} avatar={{ src: demoPersonPhoto(p.name, 64), alt: p.name }} label={p.name} description={p.note} />
        ))}
      </RadioGroup>
    </div>
  ),
}

/* @story-history: AllSizes retired per F migration 2026-05-15 — anatomy.stories.tsx SizeMatrix auto-compile owns size showcase。 */
