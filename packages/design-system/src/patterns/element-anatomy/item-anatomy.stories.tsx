// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @anatomy-exempt: Item Anatomy pattern spec 的教學 story,使用 raw <table> 呈現 token/align/primitive 對照表(類似 Figma inspect)。DataTable 的密度 / row 交互行為不適合純文件靜態對照;此為 pattern 自身 anatomy 檔,屬合理例外。
// @story-baseline: packages/design-system/src/components/Dialog/dialog.stories.tsx#ListBody(「分享名單:角色選擇器與移除確認」的分享對話框:觸發鈕 + 標頭 + 主體照這一則;不放頁尾,關閉靠標題列 ×,BL-448)
import type { Meta } from '@storybook/react-vite'
import { useId, useRef, useState } from 'react'
import type { MouseEvent, Ref } from 'react'
import {
  Mail, Bell, Settings, Star, ChevronRight, Globe, Lock,
  Trash2, MoreVertical, Download, RotateCw, Share2, RefreshCw, X, ChevronDown, Search, SearchX, Hash,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { MenuItem } from '@/design-system/components/Menu/menu-item'
import { SelectionItem } from '@/design-system/components/SelectionControl/selection-item'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Tag } from '@/design-system/components/Tag/tag'
import type { AvatarData } from '@/design-system/components/Avatar/avatar'
import { samplePersonCard, demoPersonPhoto, type DemoPersonName } from '@/design-system/stories-helpers/scene/person-card'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

/** Person avatar hover canonical helper — avatar.spec.md DS-wide rule:
 *  profile-card.spec.md 重要資訊 canonical(status / statusMessage / fields 皆必含)
 *  真實人像走照片名冊(stories-helpers/data/people.ts,2026-11-11):頭像與名片同一張臉 */
const avatarSrc = (name: DemoPersonName, px = 96) => demoPersonPhoto(name, px)
// 人員名片樣本 = stories-helpers/scene/person-card.tsx(全 DS story 一份)
const personHover = (name: DemoPersonName, subtitle?: string) => samplePersonCard({ name, subtitle, avatarSrc: avatarSrc(name) })
import { Button } from '@/design-system/components/Button/button'
import { Alert } from '@/design-system/components/Alert/alert'
import { ItemInlineActionButton, ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { cn } from '@/lib/utils'
import { TutorialPage, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { Swatch } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ItemAvatar, ItemContent, ItemIcon, ROW_TEXT_PADDING, RowSizeProvider } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { FileItem } from '@/design-system/components/FileItem/file-item'
import { Input } from '@/design-system/components/Input/input'
import { useFormValidation } from '@/design-system/components/Field/field'
import { Select } from '@/design-system/components/Select/select'
import { Empty } from '@/design-system/components/Empty/empty'
import { Badge } from '@/design-system/components/Badge/badge'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { focusAfterCollectionRemoval } from '@/design-system/lib/collection-removal-focus'
import { Toaster } from '@/design-system/components/Toast/toast'
import { done, DemoMenu } from '@/design-system/stories-helpers/examples/demo-actions'

const meta: Meta = {
  title: 'Design System/Patterns/Item Anatomy',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '先看整列的內容，再決定時間、標籤和操作要放在哪裡。切換情境可比較選單、選項和清單的間距。' } },
  },
  // Toaster 是 app 層 Provider(toast.spec.md:consumer 在 app root 放一次)—— 放在 story 外層
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type SizeKey = 'sm' | 'md' | 'lg'
type ConsumerKey = 'MenuItem' | 'SelectionItem' | 'ListItem'
type PrefixType = 'icon' | 'avatar'

const SIZES: SizeKey[] = ['sm', 'md', 'lg']

/** Consumer preset definitions — spacing varies by consumer, structure is shared */
interface ConsumerPreset {
  label: string
  desc: string
  mode: 'scanning' | 'reading'
  py: string
  pyDesc: string
  px: string
  pxDesc: string
  gap: string
  gapDesc: string
  suffixGap: string
  suffixGapDesc: string
  /**
   * Label / description 的截斷政策(per-consumer 設計決定)。
   * `undefined` = 不截斷(自然 wrap 到任意行數)。
   * `1` = line-clamp-1(用 truncate / line-clamp css 截斷,顯示 ellipsis)。
   * `2` = line-clamp-2(最多兩行)。
   */
  labelMaxLines: number | undefined
  descMaxLines: number | undefined
  /** 預留最少行數(避免 layout shift)。預設 0(完全不預留,內容沒有就高度為 0) */
  labelMinLines: number
  descMinLines: number
}

/** Consumer tab 顯示名(情境導向,不用元件名) */
const CONSUMER_DISPLAY: Record<ConsumerKey, { tab: string; sub: string }> = {
  MenuItem: { tab: '選單', sub: 'MenuItem · 浮層內快速掃視' },
  SelectionItem:  { tab: '表單選項', sub: 'SelectionItem · Checkbox / RadioGroup' },
  ListItem:       { tab: '列表', sub: 'ListItem · 頁面內瀏覽' },
}

const CONSUMERS: Record<ConsumerKey, ConsumerPreset> = {
  MenuItem: {
    label: 'MenuItem',
    desc: '浮層選單（DropdownMenu / ComboBox）',
    mode: 'scanning',
    py: '(field-height − 一行文字高度) / 2',
    pyDesc: '單行 = field-height',
    px: '--item-px (12px)',
    pxDesc: '預設 --field-px;清單容器可改',
    gap: 'gap-2 (8px)',
    gapDesc: 'prefix-content 間距',
    suffixGap: 'gap-2 (8px)',
    suffixGapDesc: 'value + endContent(menu-item.tsx 用 gap-2,同 prefix gap)',
    // Source: menu-item.tsx — label / description 都截到 1 行,維持掃視節奏
    labelMaxLines: 1,
    descMaxLines: 1,
    labelMinLines: 0,
    descMinLines: 0,
  },
  SelectionItem: {
    label: 'SelectionItem',
    desc: '表單 Checkbox / RadioGroup',
    mode: 'reading',
    py: '(field-height − 一行文字高度) / 2',
    pyDesc: '單行 = field-height',
    px: 'none',
    pxDesc: '由外層容器決定',
    gap: 'gap-2 (8px)',
    gapDesc: '控件與 label 間距',
    suffixGap: '--',
    suffixGapDesc: '無 suffix',
    // Source: selection-item.tsx — 兩者皆無 clamp,form 欄位允許任意長度
    labelMaxLines: undefined,
    descMaxLines: undefined,
    labelMinLines: 0,
    descMinLines: 0,
  },
  ListItem: {
    label: 'ListItem',
    desc: '頁面列表（以 slot 零件組）',
    mode: 'reading',
    py: '(field-height − 一行文字高度) / 2',
    pyDesc: '同選單 / 勾選列(ROW_TEXT_PADDING);有分隔線 → tight',
    px: 'px-4 (16px)',
    pxDesc: '頁面標準水平間距',
    gap: 'gap-3 (12px)',
    gapDesc: '頭像到文字 ≤ 左內距(頭像要看起來屬於自己的文字)',
    suffixGap: 'gap-2 (8px)',
    suffixGapDesc: '後綴元素間距',
    // Convention: label 截到 1 行,description 截到 2 行
    labelMaxLines: 1,
    descMaxLines: 2,
    labelMinLines: 0,
    descMinLines: 0,
  },
}

interface TypoSpec {
  labelFont: string
  labelSize: string
  labelLh: string
  descFont: string
  descSize: string
  descLh: string
  iconPx: number
}

const SCANNING_SPECS: Record<SizeKey, TypoSpec> = {
  sm: { labelFont: 'text-body leading-compact', labelSize: '14px', labelLh: '1.3', descFont: 'text-caption', descSize: '12px', descLh: '1.3', iconPx: 16 },
  md: { labelFont: 'text-body leading-compact', labelSize: '14px', labelLh: '1.3', descFont: 'text-caption', descSize: '12px', descLh: '1.3', iconPx: 16 },
  lg: { labelFont: 'text-body-lg leading-compact', labelSize: '16px', labelLh: '1.3', descFont: 'text-body leading-compact', descSize: '14px', descLh: '1.3', iconPx: 20 },
}

const READING_SPECS: Record<SizeKey, TypoSpec> = {
  sm: { labelFont: 'text-body', labelSize: '14px', labelLh: '1.5', descFont: 'text-body', descSize: '14px', descLh: '1.5', iconPx: 16 },
  md: { labelFont: 'text-body', labelSize: '14px', labelLh: '1.5', descFont: 'text-body', descSize: '14px', descLh: '1.5', iconPx: 16 },
  lg: { labelFont: 'text-body-lg', labelSize: '16px', labelLh: '1.5', descFont: 'text-body', descSize: '14px', descLh: '1.5', iconPx: 20 },
}

/* ═══════════════════════════════════════════════════════════════════════════
   Shared UI Components
   ═══════════════════════════════════════════════════════════════════════════ */

// 規則外框 = 共用教學頁元件(2026-10-20 T8:原本本檔自抄 H3 / Desc 與 span 小標的教學框;規則之間 loose × 2、
// 規則標題 h3 text-h6 半粗體、說明 text-caption,由 tutorial-page.tsx 擁有)。規則的內容是一段示範 / 表格,子節點照順序以 tight 排。
const TutorialRule = createTutorialRule()
// 本頁的表格欄一律不換行(Th / Td 的 whitespace-nowrap),放不放得下要看內容區多寬(範例頁與說明頁不同寬)。每張表都包在
// ScrollArea 裡、加一條橫向捲軸:停點由 ScrollArea 量 —— 捲得動才是 Tab 停點,放得下時不掛 tabindex(scroll-area.spec.md「A11y 預設」
// 鍵盤捲動;BL-656)。不寫死 tabIndex:寫死只在量到的那個寬度成立(修前「實戰情境對照」在說明頁溢出卻沒有停點、決策樹放得下仍多一站)
const Th = ({ children }: { children: React.ReactNode }) => (
  // @layout-space-magic-ok: 規格表 / 屬性列量測工具(Th / Td / TkVal / PropRow)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
  <th className="text-left p-2 border-b border-divider text-fg-muted font-medium text-caption whitespace-nowrap">{children}</th>
)
const Td = ({ children, mono }: { children: React.ReactNode; mono?: boolean }) => (
  // @layout-space-magic-ok: 規格表 / 屬性列量測工具(Th / Td / TkVal / PropRow)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
  <td className={`p-2 border-b border-divider align-top whitespace-nowrap text-caption ${mono ? 'font-mono' : ''}`}>{children}</td>
)

const TkVal = ({ token, value }: { token: string; value?: string }) => (
  // @layout-space-magic-ok: 規格表 / 屬性列量測工具(Th / Td / TkVal / PropRow)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
  <div className="flex flex-col gap-0.5">
    <span className="font-mono text-caption text-fg-secondary">{token}</span>
    {value && <span className="font-mono text-footnote text-fg-muted">{value}</span>}
  </div>
)

const PropRow = ({ label, dot, children }: { label: string; dot?: string; children: React.ReactNode }) => (
  // @layout-space-magic-ok: 規格表 / 屬性列量測工具(Th / Td / TkVal / PropRow)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
  <div className="flex items-start gap-3 py-2 border-b border-divider last:border-b-0">
    {/* @layout-space-magic-ok: 規格表 / 屬性列量測工具(Th / Td / TkVal / PropRow)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
    <span className="text-caption text-fg-muted font-medium w-[88px] shrink-0 pt-0.5 flex items-center gap-1.5">
      {dot && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dot }} />}
      {label}
    </span>
    <div className="flex-1 text-caption font-mono text-fg-secondary">{children}</div>
  </div>
)

/** Blueprint zone colors
 * Text colors darkened 2026-04-22 to pass WCAG 4.5:1 contrast on 0.6-alpha tint bgs
 * (previous text 3.41-4.25 ratio failed Layer A audit — `pad/icon/gap/label`).
 */
const Z = {
  pad:     { bg: 'rgba(194,225,154,0.6)', border: 'rgba(139,179,91,0.9)', text: '#3d5520' },
  /** Control slot(SelectionItem 的 Checkbox / RadioGroupItem,永遠 inline) */
  control: { bg: 'rgba(170,222,180,0.6)', border: 'rgba(85,165,110,0.9)', text: '#1f5030' },
  icon:    { bg: 'rgba(166,208,245,0.6)', border: 'rgba(80,145,210,0.9)', text: '#1f4d82' },
  gap:     { bg: 'rgba(253,218,158,0.6)', border: 'rgba(218,165,60,0.9)', text: '#664500' },
  label:   { bg: 'rgba(199,178,230,0.6)', border: 'rgba(138,103,190,0.9)', text: '#452578' },
  dim:     { text: '#d04040' },
  suffix:  { bg: 'rgba(253,186,186,0.5)', border: 'rgba(210,80,80,0.7)', text: '#a03030' },
  /** flex-1 spacer:把 suffix 推到右邊的可擴展區域。用斜紋背景表達「會撐開」的性質,跟其他固定寬度的彩色區塊區隔 */
  spacer:  {
    bg: 'repeating-linear-gradient(45deg, rgba(160,160,160,0.12) 0 6px, rgba(160,160,160,0.22) 6px 12px)',
    border: 'rgba(140,140,140,0.6)',
    text: '#666666',
  },
}

/**
 * Menu container — **靜態視覺預覽,不是真的 listbox**。
 *
 * 2026-09-24:原本是 `role="listbox"`,理由是「滿足內部 MenuItem role=option 的 parent
 *(axe aria-required-parent)」。那是拿一個 ARIA 角色去消 lint,而不是描述這東西真的是什麼 ——
 * 這個容器沒有選取狀態、沒有方向鍵、沒有焦點管理,`listbox` 是對輔助科技的空頭承諾
 *(SSOT:`ds-canonical/references/keyboard-model-canonical.md`「鐵律」)。
 * 正解是**兩邊一起拿掉**:容器改 `role="group"`(結構角色,不承諾鍵盤),
 * 裡面的 MenuItem 傳 `role="presentation"`(元件本就支援,見 menu-item.tsx 的「ARIA 單一 owner gate」),
 * 於是既沒有孤兒 option,也沒有假的 composite。
 */
const MenuFrame = ({ children, width = 320 }: { children: React.ReactNode; width?: number }) => (
  <div
    role="group"
    aria-label="Anatomy inspector menu preview"
    // @layout-space-magic-ok: 選單容器上下 8px = item-anatomy.spec.md「MenuItem 集合」表 `MenuGroup`:`py-2`(「每個 group 上下各 8px padding」)
    className="rounded-lg bg-surface-raised border border-border overflow-hidden py-2"
    style={{ width, boxShadow: 'var(--elevation-200)' }}
  >
    {children}
  </div>
)



/** 頁面列表列預覽(模擬:DS 不另做 ListItem 元件,消費端以 slot 零件組,見 item-anatomy.spec.md 判斷流程「頁面上、overlay body 內」那一支)。
 *  尺寸、對齊、字級都交給零件(ItemIcon / ItemAvatar 查表、ItemContent 選字級、ItemSuffix 跟前綴同一條線),範例不自己算 */
const ListItemPreview = ({ size, startIcon, avatar, label, description, suffix, labelMaxLines = 1, descMaxLines = 2 }: {
  size: SizeKey
  startIcon?: LucideIcon
  avatar?: AvatarData
  label: string
  description?: string
  suffix?: React.ReactNode
  labelMaxLines?: number | 'none'
  descMaxLines?: number | 'none'
}) => (
  <RowSizeProvider value={size}>
    {/* 頁面列表列:左右 16 / 頭像到文字 12 / 上下 = 閱讀那一排的共用寫法(item-anatomy.spec.md「消費元件預設」頁面列表、「列的上下留白」) */}
    <div className={cn('flex items-start gap-3 px-4', ROW_TEXT_PADDING.reading[size])}>
      {startIcon && <ItemIcon icon={startIcon} />}
      {avatar && <ItemAvatar mode={description ? 'block' : 'inline'} src={avatar.src} alt={avatar.alt} color={avatar.color} hoverCard={avatar.hoverCard} />}
      <ItemContent
        className="flex-1"
        size={size === 'lg' ? 'lg' : 'md'}
        label={label}
        // 這個預覽的列都是設定列(電子郵件通知 ›):設定列一律一般粗細,同一份清單每一列一樣(item-anatomy.spec.md「名字粗細」)
        labelTruncate={labelMaxLines === 1}
        description={description}
        descriptionClamp={typeof descMaxLines === 'number' ? descMaxLines : undefined}
      />
      {/* 列尾(前往箭頭 = 整列的指示):跟前綴同一條線(row-suffix.spec.md「列後面的東西:三個位置」);
          與字的最小距離 = 右內距 16(px-4),列距是 12(gap-3)→ 兩個都傳(同檔「列的右端後綴與內容的最小距離」) */}
      {suffix && <ItemSuffix rowPaddingEnd="1rem" rowColumnGap="0.75rem">{suffix}</ItemSuffix>}
    </div>
  </RowSizeProvider>
)

/* ═══════════════════════════════════════════════════════════════════════════
   1. 檢閱器
   ═══════════════════════════════════════════════════════════════════════════ */

type ContentLength = 'short' | 'medium' | 'long'
type DescContent = 'none' | ContentLength
type ClampOverride = 'preset' | 'unbounded' | 1 | 2 | 3

/**
 * 真實內容字串——長度遞增,放進固定寬度的容器後 wrap 行為是 emergent 的。
 * 容器寬度約 200px(藍圖) / 300px(live preview),md size text-body(14px)。
 * - short:約 6 字 → 1 行
 * - medium:約 14 字 → 2 行
 * - long:約 28 字 → 3+ 行
 *
 * 注意:**不指定行數**——行數由「容器寬度 + 內容長度 + clamp 政策」共同決定。
 */
const LABEL_TEXT: Record<ContentLength, string> = {
  short: '電子郵件通知',
  medium: '電子郵件通知與每週重點摘要信件',
  long: '電子郵件通知與每週重點摘要信件以及帳戶異常即時警示提醒功能',
}
const DESC_TEXT: Record<ContentLength, string> = {
  short: '每日摘要',
  medium: '每日寄送摘要信件到您的電子信箱',
  long: '每日寄送摘要信件到您的電子信箱,可在帳戶設定中隨時調整或關閉此功能',
}

/**
 * 解析 clamp override → 顯示用的 effective value(`undefined` = ∞,for inspect panel display)。
 */
function resolveClamp(override: ClampOverride, presetVal: number | undefined): number | undefined {
  if (override === 'preset') return presetVal
  if (override === 'unbounded') return undefined
  return override
}

/**
 * 解析 clamp override → 傳給元件 prop 的值(永遠是 `number | 'none'`,絕不傳 undefined)。
 *
 * 為什麼不能傳 undefined?React props 的 destructure default 在 undefined 時會接管,
 * 例如 `<MenuItem labelMaxLines={undefined}>` 等同沒傳,fallback 到元件預設。
 * 要明確覆寫成「不截斷」,必須傳 `'none'` 這個非 undefined 的 sentinel。
 */
function resolveClampProp(override: ClampOverride, presetVal: number | undefined): number | 'none' {
  if (override === 'preset') return presetVal ?? 'none'
  if (override === 'unbounded') return 'none'
  return override
}

const InspectorInner = () => {
  const [consumer, setConsumer] = useState<ConsumerKey>('MenuItem')
  const [size, setSize] = useState<SizeKey>('md')
  const [hasPrefix, setHasPrefix] = useState(true)
  const [prefixType, setPrefixType] = useState<PrefixType>('icon')
  // (SelectionItem 沒有 block 模式,prefix 永遠 inline)
  const [labelLength, setLabelLength] = useState<ContentLength>('short')
  const [descContent, setDescContent] = useState<DescContent>('short')
  const [labelClampOverride, setLabelClampOverride] = useState<ClampOverride>('preset')
  const [descClampOverride, setDescClampOverride] = useState<ClampOverride>('preset')
  const [hasSuffix, setHasSuffix] = useState(false)

  const hasDescription = descContent !== 'none'

  const preset = CONSUMERS[consumer]
  const spec = preset.mode === 'scanning' ? SCANNING_SPECS[size] : READING_SPECS[size]

  // SelectionItem 也支援 icon/avatar prefix(在 control 之後、label 之前),
  // 套用同樣的 24px 閾值對齊規則。所以這幾個 toggle 對 SelectionItem 完全有效。
  // SelectionItem 沒有 suffix(form 欄位通常不用 suffix),強制 hasSuffix=false。
  const effectiveHasPrefix = hasPrefix
  const effectivePrefixType: PrefixType = prefixType
  const effectiveHasSuffix = consumer === 'SelectionItem' ? false : hasSuffix

  // Control slot 只有 SelectionItem 有(Checkbox/RadioGroupItem),其他 consumer 無
  const hasControl = consumer === 'SelectionItem'

  // 解析有效的 clamp:
  // - effective*Clamp:用於 inspect panel 顯示(undefined = ∞)
  // - prop*Clamp:直接傳給元件 prop(用 'none' sentinel,避免 undefined 觸發 destructure default)
  const effectiveLabelClamp = resolveClamp(labelClampOverride, preset.labelMaxLines)
  const effectiveDescClamp = resolveClamp(descClampOverride, preset.descMaxLines)
  const propLabelClamp = resolveClampProp(labelClampOverride, preset.labelMaxLines)
  const propDescClamp = resolveClampProp(descClampOverride, preset.descMaxLines)

  // Block 對齊規則:所有 consumer 統一——avatar + desc → block。
  // SelectionItem 的差異:block 時 control 也跟著走 block 高度(跟 prefix 同步),不會歪斜。
  const isBlockAlign = effectivePrefixType === 'avatar' && hasDescription
  const alignContainer = isBlockAlign ? '= label 文字塊 + 2px + desc 文字塊' : '= 一行文字高度'
  const alignDesc = isBlockAlign
    ? consumer === 'SelectionItem'
      ? 'avatar + desc → block;control 跟 prefix 同高度(都在 text block center,不歪斜)'
      : 'prefix > 24px(avatar)+ description → 對齊 label + description 文字塊中心'
    : 'prefix ≤ 24px(或無 description)→ 對齊第一行 label 中線'

  // 真實內容字串
  const labelText = LABEL_TEXT[labelLength]
  const descText = hasDescription ? DESC_TEXT[descContent as ContentLength] : ''

  const PY_ZONE = 20
  const hasPx = consumer !== 'SelectionItem'
  const gapLabel = consumer === 'ListItem' ? 'gap-3' : 'gap-2'
  const gapPx = consumer === 'ListItem' ? '12px' : '8px'
  const pxLabel = consumer === 'ListItem' ? 'px-4' : 'px-3'
  const pxPx = consumer === 'ListItem' ? '16px' : '12px'

  // line-clamp 產生的 CSS class
  const labelClampClass =
    effectiveLabelClamp === 1 ? 'line-clamp-1' :
    effectiveLabelClamp === 2 ? 'line-clamp-2' :
    effectiveLabelClamp === 3 ? 'line-clamp-3' : ''
  const descClampClass =
    effectiveDescClamp === 1 ? 'line-clamp-1' :
    effectiveDescClamp === 2 ? 'line-clamp-2' :
    effectiveDescClamp === 3 ? 'line-clamp-3' : ''

  return (
    // @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
    <div className="flex flex-col gap-6">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
      <div className="flex flex-col gap-2.5">
        {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
        <div className="flex items-center gap-2">
          <span className="text-caption text-fg-muted w-24 shrink-0">情境</span>
          <SegmentedControl size="sm" aria-label="情境" value={consumer} onValueChange={(v) => setConsumer(v as ConsumerKey)}>
            {(Object.keys(CONSUMERS) as ConsumerKey[]).map((c) => (
              <SegmentedControlItem key={c} value={c}>{CONSUMER_DISPLAY[c].tab}</SegmentedControlItem>
            ))}
          </SegmentedControl>
          <span className="text-footnote text-fg-muted font-mono">{CONSUMER_DISPLAY[consumer].sub}</span>
        </div>
        {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
        <div className="flex items-center gap-2">
          <span className="text-caption text-fg-muted w-24 shrink-0">尺寸</span>
          <SegmentedControl size="sm" aria-label="尺寸" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
        <div className="flex items-center gap-2">
          <span className="text-caption text-fg-muted w-24 shrink-0">有無前綴</span>
          <SegmentedControl size="sm" aria-label="有無前綴" value={hasPrefix ? 'on' : 'off'} onValueChange={(v) => setHasPrefix(v === 'on')}>
            <SegmentedControlItem value="on">on</SegmentedControlItem>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
          </SegmentedControl>
          {consumer === 'SelectionItem' && (
            <span className="text-caption text-fg-muted">
              SelectionItem 的 prefix 是<strong>除了 control 之外</strong>的視覺輔助
            </span>
          )}
        </div>
        {hasPrefix && (
          // @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
          <div className="flex items-center gap-2">
            <span className="text-caption text-fg-muted w-24 shrink-0">前綴類型</span>
            <SegmentedControl size="sm" aria-label="前綴類型" value={prefixType} onValueChange={(v) => setPrefixType(v as PrefixType)}>
              <SegmentedControlItem value="icon">icon</SegmentedControlItem>
              <SegmentedControlItem value="avatar">avatar</SegmentedControlItem>
            </SegmentedControl>
          </div>
        )}
        {/* SelectionItem avatar 沒有 block 模式(left checkbox + block avatar = 歪斜) */}
        {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
        <div className="flex items-center gap-2">
          <span className="text-caption text-fg-muted w-24 shrink-0">標籤長度</span>
          <SegmentedControl size="sm" aria-label="標籤長度" value={labelLength} onValueChange={(v) => setLabelLength(v as ContentLength)}>
            <SegmentedControlItem value="short">short</SegmentedControlItem>
            <SegmentedControlItem value="medium">medium</SegmentedControlItem>
            <SegmentedControlItem value="long">long</SegmentedControlItem>
          </SegmentedControl>
        </div>
        {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
        <div className="flex items-center gap-2">
          <span className="text-caption text-fg-muted w-24 shrink-0">標籤截斷</span>
          {/* 值有數字(1 / 2)也有字串(preset / unbounded);SegmentedControl 的 value 是字串 → 轉 String、回寫時還原型別 */}
          <SegmentedControl size="sm" aria-label="標籤截斷" value={String(labelClampOverride)} onValueChange={(v) => setLabelClampOverride(v === '1' ? 1 : v === '2' ? 2 : (v as 'preset' | 'unbounded'))}>
            <SegmentedControlItem value="preset">
              preset({preset.labelMaxLines ?? '∞'})
            </SegmentedControlItem>
            <SegmentedControlItem value="1">1</SegmentedControlItem>
            <SegmentedControlItem value="2">2</SegmentedControlItem>
            <SegmentedControlItem value="unbounded">∞</SegmentedControlItem>
          </SegmentedControl>
        </div>
        {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
        <div className="flex items-center gap-2">
          <span className="text-caption text-fg-muted w-24 shrink-0">說明</span>
          <SegmentedControl size="sm" aria-label="說明" value={descContent} onValueChange={(v) => setDescContent(v as DescContent)}>
            <SegmentedControlItem value="none">none</SegmentedControlItem>
            <SegmentedControlItem value="short">short</SegmentedControlItem>
            <SegmentedControlItem value="medium">medium</SegmentedControlItem>
            <SegmentedControlItem value="long">long</SegmentedControlItem>
          </SegmentedControl>
        </div>
        {hasDescription && (
          // @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
          <div className="flex items-center gap-2">
            <span className="text-caption text-fg-muted w-24 shrink-0">說明截斷</span>
            {/* 值有數字(1 / 2)也有字串(preset / unbounded);SegmentedControl 的 value 是字串 → 轉 String、回寫時還原型別 */}
            <SegmentedControl size="sm" aria-label="說明截斷" value={String(descClampOverride)} onValueChange={(v) => setDescClampOverride(v === '1' ? 1 : v === '2' ? 2 : (v as 'preset' | 'unbounded'))}>
              <SegmentedControlItem value="preset">
                preset({preset.descMaxLines ?? '∞'})
              </SegmentedControlItem>
              <SegmentedControlItem value="1">1</SegmentedControlItem>
              <SegmentedControlItem value="2">2</SegmentedControlItem>
              <SegmentedControlItem value="unbounded">∞</SegmentedControlItem>
            </SegmentedControl>
          </div>
        )}
        {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
        <div className="flex items-center gap-2">
          <span className="text-caption text-fg-muted w-24 shrink-0">有無後綴</span>
          <SegmentedControl size="sm" aria-label="有無後綴" value={hasSuffix ? 'on' : 'off'} onValueChange={(v) => setHasSuffix(v === 'on')}>
            <SegmentedControlItem value="on">on</SegmentedControlItem>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
          </SegmentedControl>
        </div>
      </div>

      {/* Preview + Panel */}
      {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
      <div className="flex gap-8 items-start">
        {/* Left: live preview + blueprint */}
        {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
        <div className="flex flex-col gap-6 min-w-[440px]">
          {/* Live preview */}
          {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
          <div className="px-8 py-8 rounded-md bg-canvas border border-divider flex items-center justify-center">
            {consumer === 'MenuItem' && (
              <MenuFrame width={360}>
                <MenuItem role="presentation"
                  size={size}
                  startIcon={effectiveHasPrefix && effectivePrefixType === 'icon' ? Mail : undefined}
                  avatar={effectiveHasPrefix && effectivePrefixType === 'avatar' ? { src: avatarSrc("Alice Chen", 64), alt: "Alice", color: "indigo" as const, hoverCard: personHover("Alice Chen", "Design team lead") } : undefined}
                  description={hasDescription ? descText : undefined}
                  tag={effectiveHasSuffix ? <Tag size={size} color="blue">Pro</Tag> : undefined}
                  labelMaxLines={propLabelClamp}
                  descMaxLines={propDescClamp}
                >
                  {labelText}
                </MenuItem>
              </MenuFrame>
            )}
            {consumer === 'SelectionItem' && (
              <div className="w-[360px]">
                <SelectionItem
                  size={size}
                  control={<Checkbox size={size} checked={true} aria-label={labelText} />}
                  icon={effectiveHasPrefix && effectivePrefixType === 'icon' ? Mail : undefined}
                  avatar={effectiveHasPrefix && effectivePrefixType === 'avatar' ? { src: avatarSrc("Alice Chen", 64), alt: "Alice", color: "indigo" as const, hoverCard: personHover("Alice Chen", "Design team lead") } : undefined}
                  label={labelText}
                  description={hasDescription ? descText : undefined}
                  labelMaxLines={propLabelClamp}
                  descMaxLines={propDescClamp}
                />
              </div>
            )}
            {consumer === 'ListItem' && (
              <div className="w-[360px] rounded-md border border-divider overflow-hidden bg-surface">
                <ListItemPreview
                  size={size}
                  startIcon={effectiveHasPrefix && effectivePrefixType === 'icon' ? Mail : undefined}
                  avatar={effectiveHasPrefix && effectivePrefixType === 'avatar' ? { src: avatarSrc("Alice Chen", 64), alt: "Alice", color: "indigo" as const, hoverCard: personHover("Alice Chen", "Design team lead") } : undefined}
                  label={labelText}
                  description={hasDescription ? descText : undefined}
                  suffix={effectiveHasSuffix ? <ChevronRight size={spec.iconPx} className="text-fg-muted" /> : undefined}
                  labelMaxLines={propLabelClamp}
                  descMaxLines={propDescClamp}
                />
              </div>
            )}
          </div>

          {/* Blueprint */}
          {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
          <div className="flex flex-col gap-3">
            {/* Legend */}
            {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div className="flex items-center gap-4 text-caption flex-wrap">
              {[
                ...(hasPx ? [{ c: Z.pad, l: 'Padding' }] : []),
                ...(hasControl ? [{ c: Z.control, l: 'Control' }] : []),
                ...(effectiveHasPrefix ? [{ c: Z.icon, l: 'Prefix' }] : []),
                { c: Z.gap, l: 'Gap' },
                { c: Z.label, l: 'Content' },
                { c: Z.spacer, l: 'flex-1 spacer' },
                ...(effectiveHasSuffix ? [{ c: Z.suffix, l: 'Suffix' }] : []),
              ].map(({ c, l }) => (
                // @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
                <span key={l} className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-md" style={{ background: c.bg, border: `1.5px dashed ${c.border}` }} />
                  <span className="font-medium" style={{ color: c.text }}>{l}</span>
                </span>
              ))}
            </div>

            {/*
              Diagram — 2D: vertical padding-y + horizontal zones
              ────────────────────────────────────────────────────
              Container 寬度固定 520px,讓 flex-1 spacer 真的能撐開,
              如實反映真實元件的 layout 行為(避免 fit-content 造成的視覺混淆)。

              Row 結構:
                [px] [prefix] [gap] [Label/desc, 220px 固定寬] [flex-1 spacer] [suffix] [px]

              Label box 高度由「真實字串 + 容器寬 + line-clamp」共同決定,
              padding-y 區域固定 PY_ZONE(20px),演示「padding 不變,內容自然撐高」的 calc() 公式。
            */}
            <div className="flex items-start">
              <div className="flex flex-col rounded-md overflow-hidden" style={{ width: 520, outline: `2px solid ${Z.dim.text}22` }}>
                {/* Top padding zone */}
                <div className="flex items-center justify-center"
                  style={{ height: PY_ZONE, background: Z.pad.bg, borderBottom: `1.5px dashed ${Z.pad.border}` }}>
                  <span className="text-footnote font-mono font-bold" style={{ color: Z.pad.text }}>padding-y</span>
                </div>
                {/*
                  Horizontal content row — 高度由 Label box 內容決定(text 自然 wrap)
                  items-stretch:讓 prefix / spacer / suffix / px 都跟 Label box 同高
                */}
                <div className="flex items-stretch">
                  {hasPx && (
                    <div className="flex items-center justify-center shrink-0"
                      style={{ width: 48, background: Z.pad.bg, borderRight: `1.5px dashed ${Z.pad.border}` }}>
                      <span className="text-caption font-mono font-bold" style={{ color: Z.pad.text }}>{pxLabel}</span>
                    </div>
                  )}
                  {hasControl && (
                    <>
                      <div
                        className="flex shrink-0 items-center justify-center"
                        style={{
                          width: 50,
                          background: Z.control.bg,
                          borderLeft: `1.5px dashed ${Z.control.border}`,
                          borderRight: `1.5px dashed ${Z.control.border}`,
                        }}
                      >
                        <span className="text-caption font-mono font-bold text-center" style={{ color: Z.control.text, whiteSpace: 'pre-line' }}>
                          {`control\n${spec.iconPx}px`}
                        </span>
                      </div>
                      <div className="flex items-center justify-center shrink-0"
                        style={{ width: 32, background: Z.gap.bg, borderRight: `1.5px dashed ${Z.gap.border}` }}>
                        <span className="text-footnote font-mono font-bold" style={{ color: Z.gap.text }}>gap-2</span>
                      </div>
                    </>
                  )}
                  {effectiveHasPrefix && (
                    <>
                      <div
                        className="flex shrink-0 items-center justify-center"
                        style={{
                          width: 52,
                          background: Z.icon.bg,
                          borderLeft: `1.5px dashed ${Z.icon.border}`,
                          borderRight: `1.5px dashed ${Z.icon.border}`,
                        }}
                      >
                        <span className="text-caption font-mono font-bold text-center" style={{ color: Z.icon.text, whiteSpace: 'pre-line' }}>
                          {effectivePrefixType === 'icon'
                            ? `icon\n${spec.iconPx}px`
                            : isBlockAlign
                              ? `avatar\n${size === 'lg' ? '40' : '32'}px`
                              : `avatar\n${size === 'sm' ? '20' : '24'}px`}
                        </span>
                      </div>
                      <div className="flex items-center justify-center shrink-0"
                        style={{ width: 38, background: Z.gap.bg, borderRight: `1.5px dashed ${Z.gap.border}` }}>
                        <span className="text-caption font-mono font-bold" style={{ color: Z.gap.text }}>{gapLabel}</span>
                      </div>
                    </>
                  )}
                  {/*
                    Label / description box:固定寬度 220px,**渲染真實字串**讓 wrap 自然發生。
                    行數是 emergent(內容長度 + 容器寬度 + clamp 三者決定),不是寫死的離散值。
                    line-clamp class 演示 max-lines 截斷;若內容超過 clamp,瀏覽器自動加 ellipsis。
                  */}
                  <div
                    // @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
                    className="flex flex-col shrink-0 justify-center py-1"
                    style={{
                      width: 220,
                      background: Z.label.bg,
                      borderLeft: `1.5px dashed ${Z.label.border}`,
                      borderRight: `1.5px dashed ${Z.label.border}`,
                    }}
                  >
                    <span
                      // @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
                      className={cn('text-caption font-mono font-bold px-2 break-words', labelClampClass)}
                      style={{ color: Z.label.text }}
                    >
                      {labelText}
                    </span>
                    {hasDescription && (
                      <>
                        <div className="h-0.5" />
                        <span
                          // @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
                          className={cn('text-footnote font-mono px-2 text-fg-secondary break-words', descClampClass)}
                        >
                          {descText}
                        </span>
                      </>
                    )}
                  </div>
                  {/* flex-1 spacer:斜紋背景,撐開 Label 與 suffix(或右 padding)之間的剩餘寬度 */}
                  <div
                    className="flex items-center justify-center"
                    style={{
                      flex: '1 1 0',
                      minWidth: 24,
                      background: Z.spacer.bg,
                      borderRight: `1.5px dashed ${Z.spacer.border}`,
                    }}
                  >
                    <span className="text-footnote font-mono font-bold text-center" style={{ color: Z.spacer.text, whiteSpace: 'pre-line' }}>
                      {'flex-1\npush →'}
                    </span>
                  </div>
                  {effectiveHasSuffix && (
                    <div className="flex items-center justify-center shrink-0"
                      style={{ width: 50, background: Z.suffix.bg, borderRight: `1.5px dashed ${Z.suffix.border}` }}>
                      <span className="text-caption font-mono font-bold" style={{ color: Z.suffix.text }}>suffix</span>
                    </div>
                  )}
                  {hasPx && (
                    <div className="flex items-center justify-center shrink-0"
                      style={{ width: 48, background: Z.pad.bg, borderLeft: `1.5px dashed ${Z.pad.border}` }}>
                      <span className="text-caption font-mono font-bold" style={{ color: Z.pad.text }}>{pxLabel}</span>
                    </div>
                  )}
                </div>
                {/* Bottom padding zone */}
                <div className="flex items-center justify-center"
                  style={{ height: PY_ZONE, background: Z.pad.bg, borderTop: `1.5px dashed ${Z.pad.border}` }}>
                  <span className="text-footnote font-mono font-bold" style={{ color: Z.pad.text }}>padding-y</span>
                </div>
              </div>

              {/* Height annotation — 文字版,不再需要精確 px(高度由 Label box 內容決定) */}
              {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
              <div className="ml-4 flex items-start pt-2">
                <div className="text-footnote font-mono text-fg-muted">
                  {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                  <div className="text-fg-secondary font-bold mb-1">高度公式</div>
                  <div>= padding-y × 2</div>
                  <div>+ label content height</div>
                  {hasDescription && <div>+ 2px(label-desc gap)</div>}
                  {hasDescription && <div>+ desc content height</div>}
                  {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                  <div className="mt-2 text-fg-muted">內容多行 → 自然撐高</div>
                  <div className="text-fg-muted">padding-y 不變</div>
                </div>
              </div>
            </div>

            {/* 對齊規則 annotation */}
            {effectiveHasPrefix && (
              <div
                // @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
                className="rounded-md px-3 py-2 text-caption flex items-start gap-2"
                style={{
                  background: isBlockAlign ? 'rgba(166,208,245,0.18)' : 'rgba(199,178,230,0.18)',
                  border: `1px dashed ${isBlockAlign ? Z.icon.border : Z.label.border}`,
                }}
              >
                {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                <span className="font-mono font-bold mt-0.5 shrink-0" style={{ color: isBlockAlign ? Z.icon.text : Z.label.text }}>
                  {isBlockAlign ? '◫ Block 對齊' : '— Inline 對齊'}
                </span>
                <span className="text-fg-secondary">{alignDesc}</span>
              </div>
            )}

            {/* Clamp 政策說明 */}
            {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div className="rounded-md px-3 py-2 text-caption bg-muted border border-divider flex flex-col gap-1">
              {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-fg-secondary">Clamp 政策</span>
                <span className="text-fg-muted">由 consumer 透過 prop 決定(每個 consumer 有預設,可 per-instance override)</span>
              </div>
              {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
              <div className="flex flex-wrap gap-x-4 font-mono text-footnote text-fg-secondary">
                <span>
                  <code>labelMaxLines</code> = <strong>{effectiveLabelClamp ?? '∞ (unbounded)'}</strong>
                  {labelClampOverride !== 'preset' && <span className="text-error-text"> · override</span>}
                  {labelClampOverride === 'preset' && <span className="text-fg-muted"> · {preset.label} default</span>}
                </span>
                <span>
                  <code>labelMinLines</code> = <strong>{preset.labelMinLines}</strong>
                  {preset.labelMinLines === 0 && <span className="text-fg-muted"> · 不預留(內容空 → 高度 0)</span>}
                </span>
              </div>
              {hasDescription && (
                // @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
                <div className="flex flex-wrap gap-x-4 font-mono text-footnote text-fg-secondary">
                  <span>
                    <code>descMaxLines</code> = <strong>{effectiveDescClamp ?? '∞ (unbounded)'}</strong>
                    {descClampOverride !== 'preset' && <span className="text-error-text"> · override</span>}
                    {descClampOverride === 'preset' && <span className="text-fg-muted"> · {preset.label} default</span>}
                  </span>
                  <span>
                    <code>descMinLines</code> = <strong>{preset.descMinLines}</strong>
                  </span>
                </div>
              )}
              <div className="text-footnote text-fg-muted">
                行數是 <strong>內容長度 + 容器寬 + clamp</strong> 三者共同決定的 emergent 結果,不是離散設定值。
                左側 live preview 和右側藍圖同步反映相同的 clamp—改 toggle 兩邊一起變。
                <br />
                ※ <code>minLines</code> 概念目前在所有 consumer 都是 0,保留欄位是為了將來「避免 layout shift」的需求(例如 grid 列表需要每個 item 等高)
              </div>
            </div>

            {/* Annotations below the blueprint */}
            {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-footnote font-mono text-fg-muted">
              {hasPx && <span><strong style={{ color: Z.pad.text }}>padding-x</strong> = {pxPx}</span>}
              {effectiveHasPrefix && <span><strong style={{ color: Z.icon.text }}>prefix-content gap</strong> = {gapPx}</span>}
              <span><strong style={{ color: Z.label.text }}>py</strong> = {preset.py.includes('calc') ? `calc((field-height-${size} − 一行文字高度) / 2)` : preset.py}</span>
              {hasDescription && <span>{`label-desc gap = --item-gap-label-desc-${preset.mode}${size === 'lg' ? '-lg' : ''} (2px)`}</span>}
            </div>
          </div>
        </div>

        {/* Right: Inspect panel */}
        <div className="w-[320px] shrink-0 border border-divider rounded-md bg-surface overflow-hidden">
          {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
          <div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">
            <div className="flex items-center justify-between">
              <span className="text-caption font-semibold text-foreground">Inspect</span>
              <span className="text-footnote font-mono text-fg-muted">{preset.label}</span>
            </div>
          </div>

          {/* LAYOUT */}
          {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
          <div className="px-4 py-1">
            {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div className="py-2 border-b border-divider"><span className="text-footnote font-semibold text-fg-muted uppercase tracking-wider">Layout</span></div>
            <PropRow label="padding-y" dot={Z.pad.text}>
              <TkVal token={preset.py} value={preset.pyDesc} />
            </PropRow>
            <PropRow label="padding-x" dot={Z.pad.text}>
              <TkVal token={preset.px} value={preset.pxDesc} />
            </PropRow>
            <PropRow label="prefix-content" dot={Z.gap.text}>
              <TkVal token={preset.gap} value={preset.gapDesc} />
            </PropRow>
            {hasDescription && (
              <PropRow label="label-desc" dot={Z.gap.text}><TkVal token={`--item-gap-label-desc-${preset.mode}${size === 'lg' ? '-lg' : ''}`} value="2px" /></PropRow>
            )}
            {effectiveHasSuffix && (
              <PropRow label="suffix gap" dot={Z.suffix.text}>
                <TkVal token={preset.suffixGap} value={preset.suffixGapDesc} />
              </PropRow>
            )}
            {effectiveHasPrefix && (
              <PropRow label="icon size" dot={Z.icon.text}>{spec.iconPx}px</PropRow>
            )}
          </div>

          {/* TYPOGRAPHY */}
          {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
          <div className="px-4 py-1">
            {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div className="py-2 border-b border-divider"><span className="text-footnote font-semibold text-fg-muted uppercase tracking-wider">Typography</span></div>
            <PropRow label="Label"><TkVal token={spec.labelFont} value={spec.labelSize} /></PropRow>
            <PropRow label="Label lh"><TkVal token={preset.mode === 'scanning' ? 'leading-compact' : 'default'} value={spec.labelLh} /></PropRow>
            <PropRow label="Label content">
              <TkVal token={labelLength} value={`${labelText.length} 字`} />
            </PropRow>
            <PropRow label="Label maxLines">
              <TkVal
                token={effectiveLabelClamp ? `line-clamp-${effectiveLabelClamp}` : 'unbounded'}
                value={labelClampOverride === 'preset' ? `${preset.label} default` : 'override'}
              />
            </PropRow>
            {hasDescription && (
              <>
                <PropRow label="Desc"><TkVal token={spec.descFont} value={spec.descSize} /></PropRow>
                <PropRow label="Desc content">
                  <TkVal token={descContent as string} value={`${descText.length} 字`} />
                </PropRow>
                <PropRow label="Desc maxLines">
                  <TkVal
                    token={effectiveDescClamp ? `line-clamp-${effectiveDescClamp}` : 'unbounded'}
                    value={descClampOverride === 'preset' ? `${preset.label} default` : 'override'}
                  />
                </PropRow>
                <PropRow label="Desc color">
                  <span className="inline-flex items-center gap-2"><Swatch value="--fg-secondary" size="md" /><span>fg-secondary</span></span>
                </PropRow>
              </>
            )}
          </div>

          {/* ALIGNMENT */}
          {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
          <div className="px-4 py-1 pb-3">
            {/* @layout-space-magic-ok: 檢閱器的量測版面(控制列 / 預覽框 / 量測標註 / 屬性面板)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div className="py-2 border-b border-divider"><span className="text-footnote font-semibold text-fg-muted uppercase tracking-wider">Alignment</span></div>
            <PropRow label="outer"><TkVal token="flex items-start" /></PropRow>
            <PropRow label="prefix align"><TkVal token={alignContainer} value={alignDesc} /></PropRow>
            <PropRow label="prefix threshold"><TkVal token="24px" value="prefix > 24px triggers block align" /></PropRow>
            {effectiveHasSuffix && (
              <PropRow label="suffix align">
                {consumer === 'ListItem'
                  ? <TkVal token={alignContainer} value="列尾(前往箭頭):跟 prefix 同一條線" />
                  : <TkVal token="= 一行文字高度" value="第一行行尾(tag):對第一行" />}
              </PropRow>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '檢閱器',
  render: () => (
    <TutorialPage>
      <TutorialRule
        paragraph={false}
        title="切換情境，比較同一列的排法"
        note="先選情境，再加上圖示或說明。各元件的間距不同，但都按同一套規則對齊。"
      >
        <InspectorInner />
      </TutorialRule>
    </TutorialPage>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 對齊容器（24px 閾值）
   ═══════════════════════════════════════════════════════════════════════════ */

export const AlignmentThreshold = {
  name: '對齊容器（24px 閾值）',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="先看操作屬於哪一行"
        note="標籤跟著名字，時間和未讀數各自對齊所在行。整列的操作則跟前方圖示或頭像對齊。"
      />
      {/* 並排兩個有標題的區段放在規則之後(不在規則的範例區裡):規則說明 → 區段小標 = 規則 ↔ 規則 = loose × 2(TutorialPage 的間距),
          小標離上方的規則說明比離自己的內容(loose)遠,看得出屬於下面(A42【AI 推導】,依 user 2026-10-27「Q2照你建議」的同一理由推;
          category-templates.md「教學框的間距與標題」)。原本放在規則裡 = 規則標題區 → 內容 loose,小標上下等距 */}
        {/* Side-by-side comparison */}
        <div className="flex gap-[var(--layout-space-loose)] items-start">
          {/* Inline: <= 24px */}
          {/* A4:小標 ↔ 說明 2px、小標區 → 底下的藍圖與範例 loose(ExampleSection);藍圖 ↔ 範例維持 tight */}
          <ExampleSection title="24px 以下，對齊第一行" description="圖示和核取方塊常用 16 或 20px">
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            {/* Blueprint diagram — LARGE */}
            <div className="flex flex-col gap-[var(--layout-space-tight)]">
              <div className="inline-flex items-stretch self-start rounded-md overflow-hidden" style={{ height: 88, outline: `2px solid ${Z.dim.text}22` }}>
                <div className="flex items-center justify-center shrink-0"
                  style={{ width: 72, height: '100%', background: Z.icon.bg, borderRight: `1.5px dashed ${Z.icon.border}` }}>
                  {/* @layout-space-magic-ok: 藍圖量測標註(區塊標籤 / token 名 / 對齊位移)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-body font-mono font-bold" style={{ color: Z.icon.text }}>prefix</span>
                    <span className="text-caption font-mono font-semibold" style={{ color: Z.icon.text }}>一行文字高度</span>
                  </div>
                </div>
                <div className="flex items-center justify-center shrink-0"
                  style={{ width: 48, height: '100%', background: Z.gap.bg }}>
                  <span className="text-caption font-mono font-bold" style={{ color: Z.gap.text }}>gap</span>
                </div>
                <div className="flex flex-col items-center justify-center shrink-0"
                  style={{ width: 120, height: '100%', background: Z.label.bg }}>
                  <span className="text-body font-mono font-bold" style={{ color: Z.label.text }}>Label</span>
                  {/* @layout-space-magic-ok: 藍圖量測標註(區塊標籤 / token 名 / 對齊位移)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                  <span className="text-footnote font-mono mt-1 text-fg-muted">--item-gap-label-desc-*</span>
                  <span className="text-caption font-mono text-fg-secondary">description</span>
                </div>
                <div className="flex items-center justify-center shrink-0"
                  style={{ width: 72, height: '100%', background: Z.suffix.bg, borderLeft: `1.5px dashed ${Z.suffix.border}` }}>
                  {/* @layout-space-magic-ok: 藍圖量測標註(區塊標籤 / token 名 / 對齊位移)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-body font-mono font-bold" style={{ color: Z.suffix.text }}>suffix</span>
                    <span className="text-caption font-mono font-semibold" style={{ color: Z.suffix.text }}>一行文字高度</span>
                  </div>
                </div>
              </div>
              <span className="text-caption text-fg-muted">prefix center = label 第一行垂直中心；行尾與列尾都在第一行,同一條線</span>
            </div>

            {/* Live example */}
            <MenuFrame width={360}>
              <MenuItem role="presentation" size="md" startIcon={Mail} description="每日寄送摘要信件" tag={<Tag size="md" color="blue">Pro</Tag>}>
                電子郵件通知
              </MenuItem>
              <MenuItem role="presentation" size="md" startIcon={Bell} description="瀏覽器推送即時通知" tag={<Tag size="md" color="green">Free</Tag>}>
                推送通知
              </MenuItem>
            </MenuFrame>
          </div>
          </ExampleSection>

          {/* Block: > 24px */}
          <ExampleSection title="超過 24px，對齊兩行中間" description="32 或 40px 頭像搭配名字和說明">
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            {/* Blueprint diagram — LARGE */}
            <div className="flex flex-col gap-[var(--layout-space-tight)]">
              <div className="inline-flex items-stretch self-start rounded-md overflow-hidden" style={{ height: 88, outline: `2px solid ${Z.dim.text}22` }}>
                <div className="flex items-center justify-center shrink-0"
                  style={{ width: 72, height: '100%', background: Z.icon.bg, borderRight: `1.5px dashed ${Z.icon.border}` }}>
                  {/* @layout-space-magic-ok: 藍圖量測標註(區塊標籤 / token 名 / 對齊位移)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-body font-mono font-bold" style={{ color: Z.icon.text }}>prefix</span>
                    <span className="text-footnote font-mono" style={{ color: Z.icon.text }}>label行高</span>
                    <span className="text-footnote font-mono" style={{ color: Z.icon.text }}>+2px+desc行高</span>
                  </div>
                </div>
                <div className="flex items-center justify-center shrink-0"
                  style={{ width: 48, height: '100%', background: Z.gap.bg }}>
                  <span className="text-caption font-mono font-bold" style={{ color: Z.gap.text }}>gap</span>
                </div>
                <div className="flex flex-col items-center justify-center shrink-0"
                  style={{ width: 120, height: '100%', background: Z.label.bg }}>
                  <span className="text-body font-mono font-bold" style={{ color: Z.label.text }}>Label</span>
                  {/* @layout-space-magic-ok: 藍圖量測標註(區塊標籤 / token 名 / 對齊位移)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                  <span className="text-footnote font-mono mt-1 text-fg-muted">--item-gap-label-desc-*</span>
                  <span className="text-caption font-mono text-fg-secondary">description</span>
                </div>
                {/* @layout-space-magic-ok: 藍圖量測標註(區塊標籤 / token 名 / 對齊位移)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                <div className="flex items-center justify-center shrink-0"
                  style={{ width: 72, height: '100%', background: Z.suffix.bg, borderLeft: `1.5px dashed ${Z.suffix.border}` }}>
                  {/* @layout-space-magic-ok: 藍圖量測標註(區塊標籤 / token 名 / 對齊位移)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-body font-mono font-bold" style={{ color: Z.suffix.text }}>列尾</span>
                    <span className="text-footnote font-mono font-semibold" style={{ color: Z.suffix.text }}>同 prefix 的高度</span>
                    <span className="text-footnote font-mono text-fg-secondary">同一條線</span>
                  </div>
                </div>
              </div>
              <span className="text-caption text-fg-muted">
                prefix center = label + description 文字塊中心(block);
                <strong>列尾跟 prefix 同一條線,行尾對自己那一行</strong>
              </span>
            </div>

            {/* Live example:列尾的前往箭頭跟頭像同一條線(同一個對齊容器) */}
            <MenuFrame width={360}>
              <MenuItem role="presentation" size="md" avatar={{ src: avatarSrc("Alice Chen", 64), alt: "Alice", color: "indigo" as const, hoverCard: personHover("Alice Chen", "Design team lead") }} description="Design team lead" endContent={<ChevronRight size={16} className="text-fg-muted" aria-hidden />}>
                Alice Chen
              </MenuItem>
              <MenuItem role="presentation" size="md" avatar={{ src: avatarSrc("Bob Wang", 64), alt: "Bob", color: "yellow" as const, hoverCard: personHover("Bob Wang", "Backend engineer") }} description="Backend engineer" endContent={<ChevronRight size={16} className="text-fg-muted" aria-hidden />}>
                Bob Wang
              </MenuItem>
            </MenuFrame>
          </div>
          </ExampleSection>
        </div>
      {/* Rules table */}
      <TutorialRule
        paragraph={false}
        title="對齊規則總覽"
      >
        <ScrollArea>
          <table className="border-collapse text-caption">
            <thead><tr><Th>對象</Th><Th>條件</Th><Th>對齊容器</Th><Th>對齊目標</Th></tr></thead>
            <tbody>
              <tr>
                <Td><strong>Prefix</strong></Td>
                <Td>≤ 24px(icon / checkbox / 小 avatar)</Td>
                <Td mono>一行文字高度</Td>
                <Td>第一行 label 垂直中心</Td>
              </tr>
              <tr>
                <Td><strong>Prefix</strong></Td>
                <Td>&gt; 24px(avatar)+ 有 description</Td>
                <Td mono>label行高 + 2px + desc行高</Td>
                <Td>label + gap + desc 文字塊中心</Td>
              </tr>
              <tr>
                <Td><strong>Prefix</strong></Td>
                <Td>無 description</Td>
                <Td mono>一行文字高度</Td>
                <Td>強制 inline(prefix 上限 24px)</Td>
              </tr>
              <tr>
                <Td><strong>名字後面</strong></Td>
                <Td>緊接名字、同一行</Td>
                <Td mono>一行文字高度</Td>
                <Td>名字那一行</Td>
              </tr>
              <tr>
                <Td><strong>行尾</strong></Td>
                <Td>某一行的最右邊(第一行 / 第二行)</Td>
                <Td mono>那一行的文字高度</Td>
                <Td>那一行</Td>
              </tr>
              <tr>
                <Td><strong>列尾</strong></Td>
                <Td>整列的最右邊</Td>
                <Td mono>同這一列 prefix 的對齊容器</Td>
                <Td>跟 prefix 同一條線</Td>
              </tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <p className="text-caption text-fg-muted max-w-[720px]">
          ※ 對齊由 DS 固定,產品只選位置與內容。大 prefix + 說明的列,行尾和列尾的基準不同,不同時出現。
        </p>
      </TutorialRule>
    </TutorialPage>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 閱讀模式比較
   ═══════════════════════════════════════════════════════════════════════════ */

export const ReadingModes = {
  name: '閱讀模式比較',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="快速找選項，或仔細讀內容"
        note="選單和指令面板讓人快速掃過選項。表單和對話框常需要讀完說明，行高和說明字級會跟著調整。"
      />
      {/* 並排兩個有標題的區段放在規則之後:規則說明 → 區段小標 = loose × 2(同上方「對齊容器」那則,A42) */}
        {/* Side-by-side at all sizes */}
        <div className="flex gap-[var(--layout-space-loose)] items-start">
          {/* Scanning */}
          {/* A4:小標 ↔ 說明 2px、小標區 → 底下的三列 loose(ExampleSection);列 ↔ 列、列 ↔ 註記維持 tight */}
          <ExampleSection title="快速找選項" description="選單與下拉選項">
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            {SIZES.map((sz) => (
              <div key={sz} className="flex items-start gap-[var(--layout-space-tight)]">
                {/* @layout-space-magic-ok: 尺寸標籤 pt 8px 對齊列首文字 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                <span className="text-caption text-fg-muted w-6 shrink-0 pt-2 font-mono font-semibold">{sz}</span>
                <MenuFrame width={300}>
                  <MenuItem role="presentation" size={sz} startIcon={Mail} description="每日寄送摘要信件">
                    電子郵件通知
                  </MenuItem>
                </MenuFrame>
              </div>
            ))}
            {/* @layout-space-magic-ok: 模式註記三行之間 4px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div className="flex flex-col gap-1 text-caption text-fg-muted">
              <p><strong>Label:</strong> leading-compact (1.3)</p>
              <p><strong>Desc:</strong> 降一級字體 + fg-secondary</p>
              <p><strong>Gap:</strong> --item-gap-label-desc-scanning (2px,sm/md)/ -scanning-lg (lg)</p>
            </div>
          </div>
          </ExampleSection>

          {/* Reading */}
          <ExampleSection title="仔細讀內容" description="頁面、表單與對話框中的選項">
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            {SIZES.map((sz) => (
              <div key={sz} className="flex items-start gap-[var(--layout-space-tight)]">
                {/* @layout-space-magic-ok: 尺寸標籤 pt 8px 對齊列首文字 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
                <span className="text-caption text-fg-muted w-6 shrink-0 pt-2 font-mono font-semibold">{sz}</span>
                <div className="w-[300px]">
                  <SelectionItem
                    size={sz}
                    control={<Checkbox size={sz} checked={true} aria-label={`${sz} 尺寸電子郵件通知`} />}
                    label="電子郵件通知"
                    description="每日寄送摘要信件到您的電子信箱"
                  />
                </div>
              </div>
            ))}
            {/* @layout-space-magic-ok: 模式註記三行之間 4px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div className="flex flex-col gap-1 text-caption text-fg-muted">
              <p><strong>Label:</strong> default line-height (1.5)</p>
              <p><strong>Desc:</strong> 最小 14px + fg-secondary（14→14px, 16→14px）</p>
              <p><strong>Gap:</strong> --item-gap-label-desc-reading (2px,sm/md)/ -reading-lg (lg)</p>
            </div>
          </div>
          </ExampleSection>
        </div>
      {/* Token comparison table */}
      <TutorialRule
        paragraph={false}
        title="字級與行高對照"
      >
        <ScrollArea>
          <table className="border-collapse text-caption">
            <thead>
              <tr>
                <Th>Size</Th>
                <Th>掃描 — Label</Th>
                <Th>掃描 — Desc</Th>
                <Th>閱讀 — Label</Th>
                <Th>閱讀 — Desc</Th>
                <Th>Label-Desc Gap</Th>
              </tr>
            </thead>
            <tbody>
              {SIZES.map((sz) => {
                const sc = SCANNING_SPECS[sz]
                const rd = READING_SPECS[sz]
                return (
                  <tr key={sz}>
                    <Td mono>{sz}</Td>
                    <Td><TkVal token={sc.labelFont} value={`${sc.labelSize}, lh ${sc.labelLh}`} /></Td>
                    <Td><TkVal token={sc.descFont} value={`${sc.descSize}, lh ${sc.descLh}`} /></Td>
                    <Td><TkVal token={rd.labelFont} value={`${rd.labelSize}, lh ${rd.labelLh}`} /></Td>
                    <Td><TkVal token={rd.descFont} value={`${rd.descSize}, lh ${rd.descLh}`} /></Td>
                    <Td mono>--item-gap-label-desc-* (2px)</Td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </TutorialRule>
    </TutorialPage>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. Icon 色彩 + 消費元件預設
   ═══════════════════════════════════════════════════════════════════════════ */

export const IconColorsAndPresets = {
  name: '圖示色彩 + 消費元件預設',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="圖示何時要淡化"
        note="代表內容的圖示跟文字同色。只用來指示方向或展開時，改用較淡的顏色。"
      />
      {/* Color rule table */}
      <TutorialRule
        paragraph={false}
        title="顏色與用途"
      >
        <ScrollArea>
          <table className="border-collapse text-caption">
            <thead><tr><Th>判斷</Th><Th>顏色</Th><Th>範例</Th></tr></thead>
            <tbody>
              <tr>
                <Td>代表內容/類別</Td>
                <Td>
                  <span className="inline-flex items-center gap-2">
                    <Swatch value="--foreground" size="md" />
                    <span className="font-mono">foreground（繼承）</span>
                  </span>
                </Td>
                <Td>Mail, Settings, Star</Td>
              </tr>
              <tr>
                <Td>代表危險操作</Td>
                <Td>
                  <span className="inline-flex items-center gap-2">
                    <Swatch value="--error" size="md" />
                    <span className="font-mono">text-error（與文字同色）</span>
                  </span>
                </Td>
                <Td>Trash2 + 紅字</Td>
              </tr>
              <tr>
                <Td>指示方向/展開</Td>
                <Td>
                  <span className="inline-flex items-center gap-2">
                    <Swatch value="--fg-muted" size="md" />
                    <span className="font-mono">text-fg-muted</span>
                  </span>
                </Td>
                <Td>ChevronRight, ChevronDown, ExternalLink</Td>
              </tr>
              <tr>
                <Td>子選單目前的值</Td>
                <Td>
                  <span className="inline-flex items-center gap-2">
                    <Swatch value="--fg-muted" size="md" />
                    <span className="font-mono">fg-muted，字級與名稱相同</span>
                  </span>
                </Td>
                <Td>「深色」</Td>
              </tr>
              <tr>
                <Td>disabled</Td>
                <Td>
                  <span className="inline-flex items-center gap-2">
                    <Swatch value="--fg-disabled" size="md" />
                    <span className="font-mono">text-fg-disabled</span>
                  </span>
                </Td>
                <Td>全部統一</Td>
              </tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </TutorialRule>
      {/* Visual reference — live examples */}
      <TutorialRule
        paragraph={false}
        title="視覺參考"
      >
        <div className="flex gap-[var(--layout-space-loose)] items-start">
          {/* Prefix icons: inherit foreground */}
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <span className="text-caption text-fg-muted font-medium">Prefix icon = foreground（代表內容）</span>
            <MenuFrame width={260}>
              <MenuItem role="presentation" size="md" startIcon={Mail}>電子郵件</MenuItem>
              <MenuItem role="presentation" size="md" startIcon={Settings}>設定</MenuItem>
              <MenuItem role="presentation" size="md" startIcon={Star}>收藏</MenuItem>
            </MenuFrame>
          </div>

          {/* Suffix indicator: fg-muted */}
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <span className="text-caption text-fg-muted font-medium">Suffix indicator = fg-muted（指示方向）</span>
            <MenuFrame width={280}>
              <MenuItem role="presentation"
                size="md"
                startIcon={Globe}
                endContent={
                  // @layout-space-magic-ok: 選單列 suffix:文字 ↔ ChevronRight 4px = chip.spec.md「Suffix wrapper `<span className="inline-flex items-center gap-1">`，與 Button 一致」
                  <div className="line-slot gap-1 ml-auto">
                    <span className="text-body text-fg-muted">English</span>
                    <ChevronRight size={16} className="text-fg-muted" />
                  </div>
                }
              >
                語言
              </MenuItem>
              <MenuItem role="presentation"
                size="md"
                startIcon={Lock}
                endContent={
                  <div className="line-slot ml-auto">
                    <ChevronRight size={16} className="text-fg-muted" />
                  </div>
                }
              >
                隱私設定
              </MenuItem>
            </MenuFrame>
          </div>

          {/* Danger: same color as label */}
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <span className="text-caption text-fg-muted font-medium">危險操作 = 與文字同色（text-error）</span>
            <MenuFrame width={260}>
              <MenuItem role="presentation" size="md" startIcon={Trash2} className="text-error">
                刪除專案
              </MenuItem>
            </MenuFrame>
          </div>
        </div>
      </TutorialRule>
      {/* Consumer preset comparison */}
      <TutorialRule
        paragraph={false}
        title="各種清單的預設間距"
        note="比較列內留白，以及圖示與文字之間的距離。"
      >

        <ScrollArea>
          <table className="border-collapse text-caption">
            <thead>
              <tr>
                <Th>屬性</Th>
                <Th>MenuItem</Th>
                <Th>SelectionItem</Th>
                <Th>ListItem</Th>
              </tr>
            </thead>
            <tbody>
              {[
                { label: '場景', k: 'desc' as const },
                { label: '閱讀模式', k: 'mode' as const },
                { label: 'padding-y', k: 'py' as const },
                { label: 'padding-x', k: 'px' as const },
                { label: 'prefix-content gap', k: 'gap' as const },
                { label: 'suffix gap', k: 'suffixGap' as const },
              ].map(({ label, k }) => (
                <tr key={label}>
                  <Td>{label}</Td>
                  <Td mono>{CONSUMERS.MenuItem[k]}</Td>
                  <Td mono>{CONSUMERS.SelectionItem[k]}</Td>
                  <Td mono>{CONSUMERS.ListItem[k]}</Td>
                </tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </TutorialRule>
      {/* Live consumer examples */}
      <TutorialRule
        paragraph={false}
        title="中尺寸實例"
      >
        <div className="flex gap-[var(--layout-space-loose)] items-start">
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <span className="text-caption text-fg-muted font-medium">MenuItem</span>
            <MenuFrame width={280}>
              <MenuItem role="presentation" size="md" startIcon={Mail} description="每日寄送摘要信件">
                電子郵件通知
              </MenuItem>
              <MenuItem role="presentation" size="md" startIcon={Bell}>
                推送通知
              </MenuItem>
            </MenuFrame>
          </div>

          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <span className="text-caption text-fg-muted font-medium">SelectionItem</span>
            <div className="w-[280px]">
              <SelectionItem
                size="md"
                control={<Checkbox size="md" checked={true} aria-label="電子郵件通知" />}
                label="電子郵件通知"
                description="每日寄送摘要信件"
              />
              <SelectionItem
                size="md"
                control={<Checkbox size="md" aria-label="推送通知" />}
                label="推送通知"
              />
            </div>
          </div>

          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <span className="text-caption text-fg-muted font-medium">ListItem（模擬）</span>
            <div className="w-[280px] rounded-md border border-divider overflow-hidden bg-surface">
              <ListItemPreview
                size="md"
                startIcon={Mail}
                label="電子郵件通知"
                description="每日寄送摘要信件"
                suffix={<ChevronRight size={16} className="text-fg-muted" />}
              />
              <ListItemPreview
                size="md"
                startIcon={Bell}
                label="推送通知"
                suffix={<ChevronRight size={16} className="text-fg-muted" />}
              />
            </div>
          </div>
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. Icon Action Primitive 決策樹（設計準則 2026-04-22）
   ═══════════════════════════════════════════════════════════════════════════ */

export const InlineActionHoverState = {
  name: '行內動作懸停狀態',
  tags: ['test-only'],
  render: () => (
    // 列尾動作住 ItemSuffix,對齊標題第一行 —— 不是整塊「標題 + 說明」的中間(row-suffix.spec.md「列後面的東西:三個位置」:沒有大前綴的列,列尾對第一行);
    // 容器設 text-body 讓 1lh = 標題那一行的行高(2026-10-27 前這列是 items-center,⋮ 比標題中線低約 8px)
    <div className="flex w-[360px] items-start gap-3 rounded-md border border-divider bg-surface px-3 py-2 text-body">
      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-medium text-foreground">正式環境部署</p>
        <p className="truncate text-caption text-fg-secondary">版本 v2.4.0 · 5 分鐘前</p>
      </div>
      <ItemSuffix>
        <ItemInlineActionButton
          icon={MoreVertical}
          size="md"
          aria-label="更多部署操作"
          data-visual-hover-target
        />
      </ItemSuffix>
    </div>
  ),
}

/** 「新版本可用」通知:重新整理 = 載入最新版(通知收起 + Toast);× = 收起通知;收起後原位留「重新顯示通知」 */
function NewVersionAlert() {
  const [open, setOpen] = useState(true)
  if (!open) return <Button variant="tertiary" size="sm" className="self-start" onClick={() => setOpen(true)}>重新顯示通知</Button>
  return (
    <Alert
      variant="info"
      appearance="subtle"
      title="新版本可用"
      description="點擊重新整理載入最新版。"
      onDismiss={() => setOpen(false)}
      endContent={
        <Button variant="text" size="xs" iconOnly startIcon={RefreshCw} aria-label="重新整理" onClick={() => { setOpen(false); done('已載入最新版本')() }} />
      }
      className="max-w-lg"
    />
  )
}

export const IconActionPrimitiveDecision = {
  name: '圖示動作通用零件決策',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="圖示可以點嗎？"
        note="先確認用途，再看圖示的位置和列高，決定要放行內操作還是獨立按鈕。"
      />
      {/* Decision tree visual */}
      <TutorialRule
        paragraph={false}
        title="三步選出合適的操作"
      >
        {/* Q3 那列的例外說明最長,這張表捲不捲得動看內容區多寬(說明頁比範例頁窄)。停點與焦點框交給 ScrollArea(捲得動才是停點、框照 scroll-area.spec.md「A11y 預設」;見 Th / Td 上方說明);
            這裡另給具名區域(role="region" + 名稱,掛在 ScrollArea 根層 —— 根層包住真正捲動的 Viewport,讀屏進到停點時報得出是哪一張表) */}
        <ScrollArea role="region" aria-label="圖示動作 3 步決策樹(可橫向捲動)">
          <table className="border-collapse text-caption">
            <thead>
              <tr>
                <Th>步驟</Th>
                <Th>問題</Th>
                <Th>結果</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>Q1</Td>
                <Td>能點擊嗎？</Td>
                <Td>
                  <strong>否</strong> → 裝飾圖示（<code className="font-mono">&lt;Icon aria-hidden pointer-events-none /&gt;</code>）
                  <br /><strong>是</strong> → 繼續 Q2
                </Td>
              </tr>
              <tr>
                <Td mono>Q2</Td>
                <Td>放在哪裡？</Td>
                <Td>
                  欄位內或文字旁 → <strong>Inline Action</strong>
                  <br />列尾有獨立操作區  → 看 Q3
                  <br />工具列、視窗角落或獨立操作 → <strong>Button</strong>
                </Td>
              </tr>
              <tr>
                <Td mono>Q3</Td>
                <Td>列高是多少？</Td>
                <Td>
                  24px 以下 → <strong>Inline Action</strong>（24px 的按鈕會填滿整列）
                  <br />28px 以上 → <strong>Button iconOnly size="xs"（固定 24px）</strong>
                  <br /><span className="text-fg-muted">FileItem 是例外，兩種列高都用 24px 圖示按鈕。</span>
                </Td>
              </tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <p className="text-caption text-fg-muted max-w-[720px]">
          <strong>核心原則:Row dedicated action 永遠 &le; 24px cap</strong>,不隨 row tier 放大——超過 24 的 action
          會搶 content 視覺焦點,違反「資料 &gt; 行動」的視覺階層。
        </p>
      </TutorialRule>
      {/* Real case table */}
      <TutorialRule
        paragraph={false}
        title="常見操作對照"
      >
        <ScrollArea>
          <table className="border-collapse text-caption">
            <thead>
              <tr>
                <Th>情境</Th>
                <Th>位置</Th>
                <Th>使用元件</Th>
                <Th>理由</Th>
              </tr>
            </thead>
            <tbody>
              <tr><Td>清空 Input、NumberInput 或 Combobox</Td><Td>輸入框內</Td><Td mono>Inline Action</Td><Td>前兩者傳入 endAction，Combobox 用 clearable</Td></tr>
              <tr><Td>移除 Tag</Td><Td>標籤內</Td><Td mono>Inline Action</Td><Td>沿用標籤顏色</Td></tr>
              <tr><Td>Menu 或 TreeView 的行內操作</Td><Td>文字旁</Td><Td mono>Inline Action</Td><Td>跟著文字排列</Td></tr>
              <tr><Td>展開 SidebarGroup</Td><Td>標題旁</Td><Td mono>Inline Action</Td><Td>在標題內切換</Td></tr>
              <tr><Td>FileItem 緊湊列（24px）</Td><Td>列尾</Td><Td mono>Button xs iconOnly</Td><Td>與一般列共用同一種按鈕</Td></tr>
              <tr><Td>FileItem 一般列（56px）</Td><Td>列尾</Td><Td mono>Button xs iconOnly</Td><Td>列高增加，按鈕仍為 24px</Td></tr>
              <tr><Td>DataTable 的單列操作</Td><Td>操作欄</Td><Td mono>Button xs iconOnly</Td><Td>不同列高都用 24px</Td></tr>
              <tr><Td>關閉 Dialog 或 Sheet</Td><Td>右上角</Td><Td mono>Button sm iconOnly dismiss</Td><Td>可與重新整理或分享並排</Td></tr>
              <tr><Td>關閉 Alert 或 Toast</Td><Td>操作區</Td><Td mono>Button xs iconOnly dismiss</Td><Td>同一排的按鈕都用 xs</Td></tr>
              <tr><Td>關閉 Popover 或 Coachmark</Td><Td>標題列</Td><Td mono>Button sm iconOnly dismiss</Td><Td>與對話框相同</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </TutorialRule>
      {/* Dismiss X canonical */}
      <TutorialRule
        paragraph={false}
        title="關閉、刪除和清空有什麼差別？"
        note="關閉視窗或忽略訊息才用 dismiss。即使同樣畫成 ×，清空欄位和移除項目仍要用各自的操作。"
      >
        <ScrollArea>
          <table className="border-collapse text-caption">
            <thead>
              <tr>
                <Th>語意</Th>
                <Th>圖示</Th>
                <Th>事件</Th>
                <Th>使用元件</Th>
              </tr>
            </thead>
            <tbody>
              <tr><Td>關閉視窗</Td><Td mono>X</Td><Td mono>onClose / onDismiss</Td><Td>Button <code>dismiss</code>（角落）或行內操作（內容區）</Td></tr>
              <tr><Td>刪除資料</Td><Td mono>Trash2</Td><Td mono>onDelete</Td><Td>依位置和列高選擇，<strong>不加 dismiss</strong></Td></tr>
              <tr><Td>清空欄位</Td><Td mono>X</Td><Td mono>onClear</Td><Td>欄位內的行內操作</Td></tr>
              <tr><Td>移除項目</Td><Td mono>X / Trash2</Td><Td mono>onRemove</Td><Td>依位置和列高選擇</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </TutorialRule>
      {/* Live case: Alert chrome corner action group */}
      <TutorialRule
        paragraph={false}
        title="把重新整理和關閉放在一起"
        note="Alert 會替這兩個按鈕加上分隔線。同一組用相同大小的按鈕，間距才會一致。"
      >
        {/* 稽核 L036:「分享」對「新版本可用」說不通 → 拿掉;重新整理與 × 真的有作用(重新整理 = 載入最新版、通知收起;× = 收起通知) */}
        <NewVersionAlert />
        {/* 2026-10-20 T6:原本是手寫的 <p>(caption 字級 + 720 限寬,長得像規則說明)把 ✅ / ❌ 兩句用 <br /> 接在一起;範例的說明一律 ExampleCaption */}
        <ExampleCaption>兩個操作都用 xs 圖示按鈕。</ExampleCaption>
        <ExampleCaption warn>如果只把關閉換成行內操作，兩個按鈕的間距會不一致。</ExampleCaption>
      </TutorialRule>
      {/* Same-row consistency */}
      <TutorialRule
        paragraph={false}
        title="同一排操作選用同一種按鈕"
        note="比較下面三列的圖示顏色、可點範圍和間距。"
      >
        {/* 稽核 L061:三列改成真實列 + 真實內容(檔案列 FileItem;精簡列 = item-anatomy 的 ItemContent + ItemSuffix),✅ / ❌ 說明移到列下方的 ExampleCaption
            (A15:說明不放進畫面元素裡);列尾動作都接上本來的行為(demo-actions.tsx) */}
        <div data-example-actions="file" className="max-w-xl">
          <FileItem
            mode="rich"
            name="2026 Q3 營收報告.pdf"
            description="2.4 MB · 10 分鐘前上傳"
            actions={
              <>
                <Button variant="text" size="xs" iconOnly startIcon={Download} aria-label="下載" onClick={done('已下載「2026 Q3 營收報告.pdf」')} />
                <Button variant="text" size="xs" iconOnly startIcon={Share2} aria-label="分享" onClick={done('已複製「2026 Q3 營收報告.pdf」的分享連結', 'neutral')} />
                <DemoMenu items={['重新命名', '移動到資料夾']}><Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label="更多" /></DemoMenu>
              </>
            }
          />
        </div>
        <ExampleCaption>✅ 都用 Button xs iconOnly。三個操作都用 24px 按鈕。</ExampleCaption>
        {/* 精簡列 = 以零件自組的頁面列表列(item-anatomy.spec.md「頁面列表」):左右 16(px-4,本身有框、外面沒有左右留白)、列距 12(gap-3);
            上下 = ROW_TEXT_PADDING(同檔「列的上下留白」);內容 ↔ 動作群 = 右內距 16,由 ItemSuffix 的 rowPaddingEnd + rowColumnGap 補(row-suffix.spec.md「列的右端後綴與內容的最小距離」);2026-12-12 前左右借欄位的 --field-px(12),BL-456 */}
        <div data-example-actions="compact" className={cn('flex max-w-xl items-start gap-3 rounded-md border border-border bg-surface px-4', ROW_TEXT_PADDING.scanning.md)}>
          <ItemContent className="flex-1" label="季度預算.xlsx" description="陳志明 · 昨天更新" mode="scanning" />
          {/* 列尾動作群消費 suffix 槽 primitive(ItemSuffix 自帶 8px 槽距、跟名字第一行對齊) */}
          <ItemSuffix rowPaddingEnd="1rem" rowColumnGap="0.75rem">
            <ItemInlineActionButton icon={RotateCw} size="sm" aria-label="重新整理" onClick={done('已重新整理「季度預算.xlsx」')} />
            <ItemInlineActionButton icon={Download} size="sm" aria-label="下載" onClick={done('已下載「季度預算.xlsx」')} />
            <DemoMenu items={['重新命名', '移動到資料夾']}><ItemInlineActionButton icon={MoreVertical} size="sm" aria-label="更多" /></DemoMenu>
          </ItemSuffix>
        </div>
        <ExampleCaption>✅ 精簡列統一用行內操作，圖示 16px，滑過時底色範圍 18px。</ExampleCaption>
        {/* 精簡列 = 以零件自組的頁面列表列(item-anatomy.spec.md「頁面列表」):左右 16(px-4,本身有框、外面沒有左右留白)、列距 12(gap-3);
            上下 = ROW_TEXT_PADDING(同檔「列的上下留白」);內容 ↔ 動作群 = 右內距 16,由 ItemSuffix 的 rowPaddingEnd + rowColumnGap 補(row-suffix.spec.md「列的右端後綴與內容的最小距離」);2026-12-12 前左右借欄位的 --field-px(12),BL-456 */}
        <div data-example-actions="mixed" className={cn('flex max-w-xl items-start gap-3 rounded-md border border-border bg-surface px-4', ROW_TEXT_PADDING.scanning.md)}>
          <ItemContent className="flex-1" label="季度預算.xlsx" description="陳志明 · 昨天更新" mode="scanning" />
          <ItemSuffix rowPaddingEnd="1rem" rowColumnGap="0.75rem">
            <ItemInlineActionButton icon={RotateCw} size="sm" aria-label="重新整理" onClick={done('已重新整理「季度預算.xlsx」')} />
            <Button variant="text" size="xs" iconOnly startIcon={Download} aria-label="下載" onClick={done('已下載「季度預算.xlsx」')} />
          </ItemSuffix>
        </div>
        <ExampleCaption warn>❌ 禁止混 Inline Action 和 Button，按鈕大小和圖示顏色會不一致。</ExampleCaption>
      </TutorialRule>
      {/* Overflow menu icon canonical */}
      <TutorialRule
        title="「更多」用直排三點"
        note="更多操作用 MoreVertical。橫排的 MoreHorizontal 留給麵包屑，表示中間省略了一段路徑。"
      />
    </TutorialPage>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   7. 分享名單:角色選擇器 + 移除先確認(item-anatomy.spec.md「消費元件預設」頁面列表表的「列尾移除」列;
      「列的上下留白」「Avatar 尺寸選擇」;成員名單 = 快速找)
   ═══════════════════════════════════════════════════════════════════════════ */

type MemberAccess = 'editor' | 'viewer'
const ACCESS_LABEL: Record<MemberAccess, string> = { editor: '編輯者', viewer: '檢視者' }
// 說明那一行 = 辨認用的短資料(職稱 · 信箱;外部協作者加到期日)→ 快速找(item-anatomy.spec.md「兩種閱讀模式」)
type ProjectMember = { id: string; name: DemoPersonName; role: string; email: string; access: MemberAccess; external?: boolean; expires?: string }
const PROJECT_MEMBERS: ProjectMember[] = [
  { id: 'ada', name: 'Ada Chen', role: '設計主管', email: 'ada.chen@acme.com', access: 'editor' },
  { id: 'bob', name: 'Bob Wang', role: '後端工程師', email: 'bob.wang@acme.com', access: 'editor' },
  // 外部協作者:名字後面一枚「外部」標籤;說明多一段到期日(窄的容器裡會換成兩行,頭像與列尾仍留在前兩行中間)
  { id: 'carol', name: 'Carol Lee', role: '品牌顧問', email: 'carol.lee@northwind.studio', access: 'viewer', external: true, expires: '12/31' },
  { id: 'dave', name: 'Dave Lin', role: 'QA 工程師', email: 'dave.lin@acme.com', access: 'viewer' },
]
const memberDescription = (m: ProjectMember) => [m.role, m.email, m.expires && `${m.expires} 到期`].filter(Boolean).join(' · ')
const externalTag = (m: ProjectMember) => (m.external ? <Tag size="sm">外部</Tag> : undefined)
// 名單每一列的接力落點 = 角色選擇器(移除後焦點接到下一列的角色選擇器;collection-removal-focus.ts 的 selector)
const MEMBER_ROLE_SELECTOR = '[data-member-role]'

/**
 * 移除成員的確認框(分享名單、「列後面的三個位置」成員名單共用一份):只有一件事 → sm;開著時內容不變 → hug;
 * 後果句綁成說明(dialog.spec.md「A11y 預設」)。取消 / Esc:焦點回到開啟它的那一顆(Dialog 預設;開啟者在已收起的選單裡 → 還給選單的觸發鈕)。
 * 標題寫動作 + 對象、內文寫後果、寫名字不用代名詞(row-suffix.spec.md「列尾移除:要不要先確認」的「確認框怎麼寫」)。
 */
function RemoveMemberConfirm({ member, open, onOpenChange, onConfirm }: {
  member: ProjectMember | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (event: MouseEvent<HTMLButtonElement>) => void
}) {
  const consequenceId = useId()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent height="hug" width="sm" aria-describedby={consequenceId}>
        <DialogHeader>
          <DialogTitle>移除 {member?.name}？</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <p id={consequenceId} className="text-body">{member?.name} 將無法再開啟「官網改版」，之後要重新邀請才能加回。</p>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" danger onClick={onConfirm}>移除</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 邀請欄:一個 Email 欄位 + 「邀請」(分享對話框與專案成員面板共用)。需要填的只有 Email、唯一擋住送出的是它空白 → 表單 + 送出鈕,
 * 空白時「邀請」停用(form-validation.spec.md「Submit Button 狀態」第三列「需要填的欄位只有一個」,寫法照同段:hook 的 soleRequiredField 算、
 * `type="submit"`;在欄位裡按 Enter 也送出)。欄位 → 「邀請」= tight(layoutSpace.spec.md 總原則 ①「操作它」:「邀請」送出的就是這一欄),
 * 不是 action-bar.spec.md「搜尋框 / 標題」那種並列的操作群。
 */
function InviteRow({ inputRef, placeholder }: { inputRef: Ref<HTMLInputElement>; placeholder: string }) {
  const form = useFormValidation({
    initialValues: { email: '' },
    soleRequiredField: 'email',
    onSubmit: () => { done('已寄出邀請')() },
  })
  return (
    <form onSubmit={form.handleSubmit} className="flex gap-[var(--layout-space-tight)]">
      <Input ref={inputRef} type="email" aria-label="以 Email 邀請成員" placeholder={placeholder} {...form.getInputProps('email')} />
      <Button type="submit" variant="tertiary" disabled={form.submitDisabled}>邀請</Button>
    </form>
  )
}

/**
 * 分享對話框裡「已加入的人」:上方邀請欄位,下方每一列 = 大頭像 + 名字(medium;外部協作者名字後面一枚「外部」)+ 職稱 · 信箱 + 列尾的角色選擇器。
 * - 對話框本身就是看得出邊界的容器:邀請欄與名單在同一個容器裡,名單外不再另外包框(像選單)。
 * - 列:成員名單 = 快速找 → `ROW_TEXT_PADDING.scanning.md`(上下 = (欄位高 − 第一行行高)/2)、ItemContent `mode="scanning"`、
 *   頭像查表 32、頭像到文字 12、左右 0(留白歸對話框主體)。
 * - 角色選擇器:檢視者 / 編輯者 單選,最下面隔一條線放「移除」(破壞性,紅字)→ 疊一層確認框,按「移除」才移出;
 *   沒有草稿可以反悔(改了就生效),所以移除一定先確認(row-suffix.spec.md「列尾移除:要不要先確認」)。
 * - 焦點:確認移除 → 下一列的角色選擇器 → 上一列的 → 邀請欄;取消 / Esc → 回到開啟它的那個角色選擇器(Dialog 預設還給開啟者)。
 * - 清空後的空狀態在邀請欄下面靠上(empty.spec.md「垂直定位」)。頁面上要排序、篩選的成員管理用表格(DataTable「自動行高 × 整列置中:專案成員」)。
 */
function ShareMembersDialog({ defaultOpen = false, initialMembers = PROJECT_MEMBERS }: { defaultOpen?: boolean; initialMembers?: ProjectMember[] }) {
  const [members, setMembers] = useState(initialMembers)
  const [pending, setPending] = useState<ProjectMember | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)
  const inviteRef = useRef<HTMLInputElement>(null)
  const setAccess = (member: ProjectMember, access: MemberAccess) => {
    setMembers((list) => list.map((m) => (m.id === member.id ? { ...m, access } : m)))
    done(`${member.name} 改為${ACCESS_LABEL[access]}`, 'neutral')()
  }
  const askRemove = (member: ProjectMember) => {
    setPending(member)
    setConfirmOpen(true)
  }
  const remove = (event: MouseEvent<HTMLButtonElement>) => {
    if (!pending) return
    // 確認框還開著時呼叫:以「確認框關閉後焦點要回去的那一顆」(這一列的角色選擇器)為基準,落點交給確認框關閉那一步 ——
    // 下一列的角色選擇器 → 上一列的 → 邀請欄(ds-canonical/references/keyboard-model-canonical.md「鍵盤移除接力」)
    focusAfterCollectionRemoval(listRef.current, { removed: event.currentTarget, fallback: inviteRef.current, selector: MEMBER_ROLE_SELECTOR })
    setMembers((list) => list.filter((m) => m.id !== pending.id))
    setConfirmOpen(false)
    done(`已將 ${pending.name} 移出「官網改版」`, 'neutral')()
  }
  return (
    <Dialog defaultOpen={defaultOpen}>
      <DialogTrigger asChild>
        <Button variant="tertiary">分享「官網改版」</Button>
      </DialogTrigger>
      {/* 最大高 560(user 2026-12-12「我覺得至少560吧」,BL-448):高度照 dialog.spec.md「最大高度(上限)」只往更矮調,沒有檔位;
          預設高度軸 fill = 撐到上限,名單多了由主體捲 */}
      <DialogContent maxHeight={560}>
        <DialogHeader>
          <DialogTitle>分享「官網改版」</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <InviteRow inputRef={inviteRef} placeholder="輸入同事的 Email 邀請加入專案" />
            {members.length > 0 && (
              <ul ref={listRef} aria-label="已加入「官網改版」的人" className="flex flex-col">
                {/* 列的 key 用資料 id(用索引當 key,移除前面的列後焦點會停在另一筆資料的選擇器上 —— keyboard-model-canonical.md「鍵盤移除接力」) */}
                {members.map((member) => (
                  // 頭像到文字 12、左右 0(item-anatomy.spec.md「消費元件預設」頁面列表);上下 = 快速找那一排的共用寫法
                  <li key={member.id} className={cn('flex items-start gap-3', ROW_TEXT_PADDING.scanning.md)}>
                    <ItemAvatar mode="block" src={avatarSrc(member.name, 64)} alt={member.name} hoverCard={personHover(member.name, member.role)} />
                    <ItemContent mode="scanning" className="flex-1" label={member.name} labelClassName="font-medium" labelEndContent={externalTag(member)} description={memberDescription(member)} />
                    {/* 與字的最小距離 = 右邊的留白(列給 0,由對話框主體給 loose);列距 12(gap-3)→ 兩個都傳(spec「列的右端後綴與內容的最小距離」) */}
                    <ItemSuffix rowPaddingEnd="var(--layout-space-loose)" rowColumnGap="0.75rem">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="text" size="sm" endIcon={ChevronDown} data-member-role aria-label={`${member.name} 的權限:${ACCESS_LABEL[member.access]}`}>
                            {ACCESS_LABEL[member.access]}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuRadioGroup value={member.access} onValueChange={(v) => setAccess(member, v as MemberAccess)}>
                            {/* 只列角色名:權限的解釋是要讀完的句子,不放進這份快速找的選單(item-anatomy.spec.md「兩種閱讀模式」) */}
                            <DropdownMenuRadioItem value="viewer">檢視者</DropdownMenuRadioItem>
                            <DropdownMenuRadioItem value="editor">編輯者</DropdownMenuRadioItem>
                          </DropdownMenuRadioGroup>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-error" onSelect={() => askRemove(member)}>移除</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </ItemSuffix>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {/* 清空:空狀態那一塊的上緣是邀請欄(別的內容)→ 靠上、上下各 2 × --layout-space-bottom,由 Empty 給(empty.spec.md「垂直定位」無框那一列)。
              放在上面那層間距容器的外面:邀請欄底 → 空狀態頂只有 Empty 自己的那一段,不再疊一個清單間距 */}
          {members.length === 0 && <Empty placement="page" title="還沒有其他人加入" description="在上方輸入同事的 Email 邀請加入。" />}
        </DialogBody>
        {/* 不放底部按鈕列:改權限、移除都是改了就生效,沒有要確認的整批動作;關閉靠標題列 ×(user 2026-12-12「我認為圖二不用footer」,BL-448) */}
        {/* 確認框疊在分享對話框上(dialog.spec.md「禁止事項」第一條收窄後允許的二次確認;Esc 只關最上層) */}
        <RemoveMemberConfirm member={pending} open={confirmOpen} onOpenChange={setConfirmOpen} onConfirm={remove} />
      </DialogContent>
    </Dialog>
  )
}

export const RowRemovalFocus = {
  name: '分享名單:角色選擇器與移除確認',
  // 示範焦點接力:保留程式搬來的焦點框(story-rules.md「示範 = 滑鼠使用者」)
  parameters: { demoFocus: 'keep' },
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="在角色選單改權限或移除成員"
        note="移除前先確認。取消或按 Esc 會回到原來的角色選單按鈕。確認後焦點移到下一位，若移除最後一位就回到上一位。清空名單後，焦點回到邀請欄。"
      >
        <ShareMembersDialog />
      </TutorialRule>
    </TutorialPage>
  ),
}

// 只給量測閘與截圖用(test-only,不進文件頁):對話框開著 —— 量「列尾跟頭像同一條線」
export const RowRemovalFocusOpen = {
  name: '分享名單:開啟狀態',
  tags: ['test-only'],
  render: () => <ShareMembersDialog defaultOpen />,
}

// 只給量測閘與截圖用(test-only):對話框開著、清單已清空 —— 量「空狀態在邀請欄下面靠上」
export const RowRemovalFocusEmpty = {
  name: '分享名單:清空',
  tags: ['test-only'],
  render: () => <ShareMembersDialog defaultOpen initialMembers={[]} />,
}

// 只給量測閘用(test-only):MenuItem 的後綴對到哪個位置 —— 大頭像 + 說明的列:只有 tag(第一行行尾)/ 只有箭頭(列尾,跟頭像同一條線)/
// tag + 箭頭(箭頭排在第一行行尾、tag 的右邊,這一列不放列尾);第四列是小圖示的列,列尾在第一行(menu-item.spec.md「後綴的位置與對齊」)。
// 第二行行尾(BL-370):第五列小圖示 + 說明 + 第二行行尾 + 箭頭(列尾在第一行,和行尾並存);第六列大頭像 + 說明 + 第二行行尾 + 箭頭、沒有 tag
//(右邊看得到要比較的東西 → 箭頭排在第一行行尾,這一列不放列尾;row-suffix.spec.md「一翻兩瞪眼」第 1 題)。
// 第五列單獨一份清單:它的列尾佔第一行最右邊,兩個行尾停在列尾左邊;跟沒有列尾的列放同一份清單,行尾右緣本來就差一個列尾寬
//(閘的「同一份清單行尾右緣同一個 x」量的是同一種列;選單裡混放有 / 沒有列尾的列,既有的 tag 也是這樣)
export const MenuItemRowEndProbe = {
  name: 'MenuItem 後綴的位置',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-4">
    <MenuFrame width={360}>
      <MenuItem role="presentation" size="md" avatar={{ src: avatarSrc('Alice Chen', 64), alt: 'Alice', color: 'indigo' as const }} description="Design team lead" tag={<Tag size="md" color="blue">Pro</Tag>}>
        Alice Chen
      </MenuItem>
      <MenuItem role="presentation" size="md" avatar={{ src: avatarSrc('Bob Wang', 64), alt: 'Bob', color: 'yellow' as const }} description="Backend engineer" endContent={<ChevronRight size={16} className="text-fg-muted" aria-hidden />}>
        Bob Wang
      </MenuItem>
      <MenuItem role="presentation" size="md" avatar={{ src: avatarSrc('Carol Lee', 64), alt: 'Carol', color: 'green' as const }} description="Brand consultant" tag={<Tag size="md" color="blue">Pro</Tag>} endContent={<ChevronRight size={16} className="text-fg-muted" aria-hidden />}>
        Carol Lee
      </MenuItem>
      <MenuItem role="presentation" size="md" startIcon={Mail} description="每日寄送摘要信件" endContent={<ChevronRight size={16} className="text-fg-muted" aria-hidden />}>
        電子郵件通知
      </MenuItem>
      <MenuItem role="presentation" size="md" avatar={{ src: avatarSrc('Dave Lin', 64), alt: 'Dave Lin', color: 'blue' as const, hoverCard: personHover('Dave Lin') }} description="回歸測試全數通過" descriptionLineEndContent={<Badge count={2} variant="critical" aria-label="2 則未讀" />} endContent={<ChevronRight size={16} className="text-fg-muted" aria-hidden />}>
        Dave Lin
      </MenuItem>
    </MenuFrame>
    <MenuFrame width={360}>
      <MenuItem role="presentation" size="md" startIcon={Bell} description="提及你與指派給你的" descriptionLineEndContent={<Badge count={5} variant="critical" aria-label="5 則未讀" />} endContent={<ChevronRight size={16} className="text-fg-muted" aria-hidden />}>
        收件匣
      </MenuItem>
    </MenuFrame>
    {/* 純文字的 `tag`(BL-754):字級同這一列的說明(快速找 12)、弱化色;有說明 / 沒有說明各一列(行尾字級段量) */}
    <MenuFrame width={360}>
      <MenuItem role="presentation" size="md" startIcon={Hash} description="產品設計組的日常討論" tag="9 人">
        design-team
      </MenuItem>
      <MenuItem role="presentation" size="md" startIcon={Hash} tag="24 人">
        general
      </MenuItem>
    </MenuFrame>
    </div>
  ),
}

// 只給量測閘用(test-only):自組名單照「同一份名單只用一種頭像」每一列都寫 ItemAvatar mode="block",有的列沒有說明 ——
// 量「沒有說明的列,列至少跟頭像一樣高、名字對頭像中間」(BL-390;item-anatomy.spec.md「同一份選單 / 名單只用一種頭像」)。快速找 / 閱讀各一份
const ON_CALL_CONTACTS: { name: DemoPersonName; note?: string }[] = [
  { name: '林雅婷', note: '主要值班 · 分機 2301' },
  { name: '陳俊宇' },
  { name: '張詠晴', note: '備援 · 週末' },
  { name: '王俊傑' },
]
export const MixedDescriptionRowsProbe = {
  name: '自組名單:有的列沒有說明',
  tags: ['test-only'],
  render: () => (
    <div className="flex items-start gap-6">
      {(['scanning', 'reading'] as const).map((mode) => (
        <ul key={mode} aria-label={`值班聯絡人(${mode === 'scanning' ? '快速找' : '閱讀'})`} className="flex w-[320px] flex-col rounded-md border border-border bg-surface px-[var(--layout-space-loose)]">
          {ON_CALL_CONTACTS.map((p) => (
            // @layout-space-magic-ok: 頭像到文字 12 = item-anatomy.spec.md「消費元件預設」頁面列表 gap-3;列放在已經有左右留白的面板裡 → 左右 0
            <li key={p.name} className={cn('flex items-start gap-3', ROW_TEXT_PADDING[mode].md)}>
              <ItemAvatar mode="block" src={avatarSrc(p.name, 64)} alt={p.name} />
              <ItemContent mode={mode} className="flex-1" label={p.name} labelClassName="font-medium" description={p.note} />
            </li>
          ))}
        </ul>
      ))}
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   8. 列後面的三個位置(row-suffix.spec.md「列後面的東西:三個位置」)
   ═══════════════════════════════════════════════════════════════════════════ */

const CONVERSATIONS: { id: string; name: DemoPersonName; preview: string; time: string; unread: number; external?: boolean }[] = [
  { id: 'ada', name: 'Ada Chen', preview: '首頁主視覺我改了第三版,你有空幫我看一下配色', time: '10:42', unread: 3 },
  { id: 'carol', name: 'Carol Lee', preview: '合約已經回簽,掃描檔放在共用資料夾', time: '09:15', unread: 12, external: true },
  { id: 'bob', name: 'Bob Wang', preview: 'API 文件更新好了', time: '昨天', unread: 0 },
  { id: 'dave', name: 'Dave Lin', preview: '回歸測試全數通過,可以排上線時間了', time: '週一', unread: 0 },
]

const NOTIFICATIONS: { id: string; name: DemoPersonName; text: string; time: string }[] = [
  { id: 'ada', name: 'Ada Chen', text: '在「首頁改版」留言給你', time: '10:42' },
  { id: 'bob', name: 'Bob Wang', text: '把你加進「API 文件」專案,並指派了三件待辦給你,最早的一件這週五到期', time: '昨天' },
  { id: 'carol', name: 'Carol Lee', text: '回簽了合約', time: '週一' },
]

/**
 * 「列後面的三個位置」第二段:專案成員面板。邀請欄 + 名單放在同一個有框的面板裡(面板四邊 loose,一整塊貼邊 → 上下跟左右一樣,
 * layoutSpace.spec.md 通則 ③ 第 2 條;邀請欄 → 名單 tight),名單列放在已經有左右留白的面板裡 → 左右 0(item-anatomy.spec.md 頁面列表 padding-x)。
 * 列尾 × 先確認再移除(同分享名單那一份確認框),焦點接到下一列的 × → 上一列 → 邀請欄。
 */
function MemberListPanel() {
  const [members, setMembers] = useState(PROJECT_MEMBERS)
  const [pending, setPending] = useState<ProjectMember | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)
  const inviteRef = useRef<HTMLInputElement>(null)
  const remove = (event: MouseEvent<HTMLButtonElement>) => {
    if (!pending) return
    // 確認框還開著時呼叫:落點(下一列的 × → 上一列的 × → 邀請欄)交給確認框關閉那一步(collection-removal-focus.ts「從這一項開出來的浮層裡移除」)
    focusAfterCollectionRemoval(listRef.current, { removed: event.currentTarget, fallback: inviteRef.current })
    setMembers((list) => list.filter((m) => m.id !== pending.id))
    setConfirmOpen(false)
    done(`已將 ${pending.name} 移出「官網改版」`, 'neutral')()
  }
  return (
    <div className="flex w-[360px] flex-col gap-[var(--layout-space-tight)] rounded-md border border-border bg-surface p-[var(--layout-space-loose)]">
      <InviteRow inputRef={inviteRef} placeholder="輸入 Email 邀請" />
      <ul ref={listRef} aria-label="專案成員" className="flex flex-col">
        {members.map((member) => (
          // @layout-space-magic-ok: 頭像到文字 12 = item-anatomy.spec.md「消費元件預設」頁面列表 gap-3;列放在已經有左右留白的面板裡 → 左右 0(同表 padding-x 那一列)
          <li key={member.id} className={cn('flex items-start gap-3', ROW_TEXT_PADDING.scanning.md)}>
            <ItemAvatar mode="block" src={avatarSrc(member.name, 64)} alt={member.name} />
            <ItemContent mode="scanning" className="flex-1" label={member.name} labelClassName="font-medium" labelEndContent={externalTag(member)} description={memberDescription(member)} />
            {/* 與字的最小距離 = 右邊的留白(列給 0,由面板給 loose);列距 12(gap-3)→ 兩個都傳(spec「列的右端後綴與內容的最小距離」) */}
            <ItemSuffix rowPaddingEnd="var(--layout-space-loose)" rowColumnGap="0.75rem">
              <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={`移除 ${member.name}`} data-collection-remove onClick={() => { setPending(member); setConfirmOpen(true) }} />
            </ItemSuffix>
          </li>
        ))}
      </ul>
      <RemoveMemberConfirm member={pending} open={confirmOpen} onOpenChange={setConfirmOpen} onConfirm={remove} />
    </div>
  )
}

/** ConversationPanel:搜尋框真的會篩(名字或內容含關鍵字);沒有相符的顯示空狀態(同 Empty 範例「搜尋沒有結果」的寫法:SearchX + 說明怎麼回到全部)。 */
function ConversationPanel() {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = CONVERSATIONS.filter((c) => !q || c.name.toLowerCase().includes(q) || c.preview.toLowerCase().includes(q))
  return (
    // 搜不到時最後一塊是靠上的空狀態:它自己帶下面那一段(2 × bottom),卡片的底內距寫 0 —— 同一段距離只由一層給
    // (empty.spec.md「每一列怎麼做到」自己寫的有框卡片那一條;DS 主體由 layoutSpace.css「靠上的狀態」自動做,自己寫的卡片沒有那條)
    <div className={cn('flex w-[360px] flex-col rounded-md border border-border bg-surface p-[var(--layout-space-loose)]', shown.length === 0 && 'pb-0')}>
      {/* 搜尋框 → 清單 = tight(搜尋的值驅動下面的清單 = functional 交互,layoutSpace.spec.md「具體推導 walkthrough」範例 2) */}
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <Input
          aria-label="搜尋對話"
          placeholder="搜尋對話"
          startIcon={Search}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          endAction={query ? { icon: X, label: '清除搜尋', onClick: () => setQuery('') } : undefined}
        />
        {shown.length > 0 && (
          <ul aria-label="最近的對話" className="flex flex-col">
            {shown.map((c) => (
              // @layout-space-magic-ok: 頭像到文字 12 = item-anatomy.spec.md「消費元件預設」頁面列表 gap-3;列放在已經有左右留白的面板裡 → 左右 0(同表 padding-x 那一列)
              <li key={c.id} className={cn('flex items-start gap-3', ROW_TEXT_PADDING.reading.md)}>
                <ItemAvatar mode="block" src={avatarSrc(c.name, 64)} alt={c.name} />
                <ItemContent
                  className="flex-1"
                  label={c.name}
                  labelClassName="font-medium"
                  labelEndContent={c.external ? <Tag size="sm">外部</Tag> : undefined}
                  labelLineEndContent={c.time}
                  description={c.preview}
                  descriptionWrap={false}
                  descriptionLineEndContent={c.unread > 0 ? <Badge count={c.unread} variant="critical" aria-label={`${c.unread} 則未讀`} /> : undefined}
                  // 行尾就是這一列最右端的東西(沒有列尾)→ 與字的最小距離 = 右邊的留白 = 面板的 loose(標準 16、寬鬆 24;列給 0,由面板給;spec「列的右端後綴與內容的最小距離」)
                  rowPaddingEnd="var(--layout-space-loose)"
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      {/* 搜不到:空狀態那一塊的上緣是搜尋框(別的內容)→ 靠上、上下各 2 × --layout-space-bottom(empty.spec.md「垂直定位」那一張表「上方還有別的內容」那一列;
          同「分享名單」清空的寫法)。放在上面那層間距容器的外面:搜尋框底 → 空狀態頂只有 Empty 自己的那一段,不再疊一個 tight。
          aria-live + 字裡帶搜尋詞:搜不到時讀屏念出來(empty.spec.md「A11y 預設」搜尋無結果那一列)。 */}
      <div aria-live="polite">
        {shown.length === 0 && (
          <Empty placement="page" icon={SearchX} title={`找不到符合「${query.trim()}」的對話`} description="試試其他名字或關鍵字,或清除搜尋框看全部對話" />
        )}
      </div>
    </div>
  )
}

/** NotificationPanel:搜尋框真的會篩(名字或內容含關鍵字);沒有相符的顯示空狀態(同 Empty 範例「搜尋沒有結果」的寫法:SearchX + 說明怎麼回到全部)。 */
function NotificationPanel() {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = NOTIFICATIONS.filter((n) => !q || n.name.toLowerCase().includes(q) || n.text.toLowerCase().includes(q))
  return (
    // 搜不到時最後一塊是靠上的空狀態:它自己帶下面那一段(2 × bottom),卡片的底內距寫 0 —— 同一段距離只由一層給
    // (empty.spec.md「每一列怎麼做到」自己寫的有框卡片那一條;DS 主體由 layoutSpace.css「靠上的狀態」自動做,自己寫的卡片沒有那條)
    <div className={cn('flex w-[360px] flex-col rounded-md border border-border bg-surface p-[var(--layout-space-loose)]', shown.length === 0 && 'pb-0')}>
      {/* 搜尋框 → 清單 = tight(搜尋的值驅動下面的清單 = functional 交互,layoutSpace.spec.md「具體推導 walkthrough」範例 2) */}
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <Input
          aria-label="搜尋通知"
          placeholder="搜尋通知"
          startIcon={Search}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          endAction={query ? { icon: X, label: '清除搜尋', onClick: () => setQuery('') } : undefined}
        />
        {shown.length > 0 && (
          <ul aria-label="通知" className="flex flex-col">
            {shown.map((n) => (
              // @layout-space-magic-ok: 頭像到文字 12 = item-anatomy.spec.md「消費元件預設」頁面列表 gap-3;列放在已經有左右留白的面板裡 → 左右 0(同表 padding-x 那一列)
              <li key={n.id} className={cn('flex items-start gap-3', ROW_TEXT_PADDING.reading.md)}>
                <ItemAvatar mode="block" src={avatarSrc(n.name, 64)} alt={n.name} />
                <ItemContent
                  className="flex-1"
                  label={n.name}
                  labelClassName="font-medium"
                  labelLineEndContent={
                    <>
                      <span>{n.time}</span>
                      <DemoMenu items={[{ label: '標為已讀', done: `已將 ${n.name} 的通知標為已讀`, doneVariant: 'neutral' }, { label: '關閉這類通知', done: '已關閉這類通知', doneVariant: 'neutral' }]}>
                        <Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label={`${n.name} 的通知:更多操作`} />
                      </DemoMenu>
                    </>
                  }
                  description={n.text}
                  // 行尾就是這一列最右端的東西(沒有列尾)→ 與字的最小距離 = 右邊的留白 = 面板的 loose(標準 16、寬鬆 24;列給 0,由面板給)
                  rowPaddingEnd="var(--layout-space-loose)"
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      {/* 搜不到:空狀態那一塊的上緣是搜尋框(別的內容)→ 靠上、上下各 2 × --layout-space-bottom(empty.spec.md「垂直定位」那一張表「上方還有別的內容」那一列;
          同「分享名單」清空的寫法)。放在上面那層間距容器的外面:搜尋框底 → 空狀態頂只有 Empty 自己的那一段,不再疊一個 tight。
          aria-live + 字裡帶搜尋詞:搜不到時讀屏念出來(empty.spec.md「A11y 預設」搜尋無結果那一列)。 */}
      <div aria-live="polite">
        {shown.length === 0 && (
          <Empty placement="page" icon={SearchX} title={`找不到符合「${query.trim()}」的通知`} description="試試其他名字或關鍵字,或清除搜尋框看全部通知" />
        )}
      </div>
    </div>
  )
}

const NOTIFY_FREQUENCY = [
  { value: 'instant', label: '立即' },
  { value: 'daily', label: '每日彙整' },
  { value: 'weekly', label: '每週彙整' },
  { value: 'off', label: '不通知' },
]
const NOTIFY_SETTINGS = [
  { id: 'mention', label: '有人提及你或留言', description: '在你參與的專案裡被 @,或你的檔案有新留言', frequency: 'instant' },
  { id: 'progress', label: '專案進度', description: '你追蹤的專案有任務完成或延期', frequency: 'daily' },
  { id: 'due', label: '任務到期提醒', description: '到期前一天提醒負責人與追蹤的人', frequency: 'off' },
]

/** NotificationSettingsCard:通知設定(沒有前綴,名字 + 說明兩行,列尾是欄位高的下拉)。下拉真的能選。 */
function NotificationSettingsCard() {
  return (
    <div className="w-[480px] rounded-md border border-border bg-surface p-[var(--layout-space-loose)]">
      <ul aria-label="通知方式" className="flex flex-col">
        {NOTIFY_SETTINGS.map((s) => (
          // 說明是要讀的句子 → 閱讀,上下 = 閱讀那一排的共用寫法
          // @layout-space-magic-ok: 內容到列尾 12 = item-anatomy.spec.md「消費元件預設」頁面列表 gap-3;列放在已經有左右留白的卡片裡 → 左右 0(同表 padding-x 那一列)
          <li key={s.id} className={cn('flex items-start gap-3', ROW_TEXT_PADDING.reading.md)}>
            <ItemContent className="flex-1" label={s.label} description={s.description} />
            {/* 列尾 = 欄位高的下拉(> 24px)+ 有說明 → 對兩行字的中間(row-suffix.spec.md「列尾對哪裡」第二列);三列同寬,右緣對齊。
                與字的最小距離 = 右邊的留白(卡片給 loose)、列距 12 → 兩個都傳(spec「列的右端後綴與內容的最小距離」) */}
            <ItemSuffix rowPaddingEnd="var(--layout-space-loose)" rowColumnGap="0.75rem">
              <Select width={144} options={NOTIFY_FREQUENCY} defaultValue={s.frequency} aria-label={`${s.label}:通知頻率`} />
            </ItemSuffix>
          </li>
        ))}
      </ul>
    </div>
  )
}

export const RowEndPositions = {
  name: '列後面的三個位置',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="跟著名字的標籤靠左，要逐列比較的資料靠右"
        note="「外部」緊跟名字，空間不足時先縮短名字。時間和未讀數分別靠第一行與第二行的右緣，方便上下比較。"
      >
        {/* 搜尋與名單放在同一個有框的面板(示意用的訊息欄),名單本身不另外包框(只框一份清單,看起來會像選單)。
            列照「頁面列表(以 slot 零件組)」:面板已留左右 → 列左右 0、頭像到文字 12;
            預覽是要讀的句子 → 閱讀,上下 = 閱讀那一排的共用寫法、頭像查表 40、名字 medium */}
        <ConversationPanel />
        <ExampleCaption>沒有未讀訊息時，第二行右邊留空，時間仍排在同一欄。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="整列的操作跟頭像對齊"
        note="移除會影響整列，所以把 × 放在列尾，對齊頭像中心。邀請欄和名單放在同一個有框的面板裡,名單本身不另外包框，以免看起來像選單。"
      >
        <MemberListPanel />
        <ExampleCaption>按 × 不會直接移除:這裡沒有草稿可以反悔，必須先確認。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="時間和操作都要顯示時，放在同一行"
        note="把 24px 的「更多」按鈕放在時間右邊。即使說明換行，按鈕也不會移到兩行中間。"
      >
        {/* 面板同第一段(示意用的通知欄:搜尋與名單一個框);列同第一段(通知內容是要讀的句子 → 閱讀)。時間包一層 span:行尾盒裡每一樣東西各是一個元素(量測閘逐樣量) */}
        <NotificationPanel />
        <ExampleCaption>比較第二列與其他列的時間和按鈕位置。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="超過 24px 的選單對齊兩行中間"
        note="即使沒有頭像，高於 24px 的選單也要對齊名字與說明的中間。較小的箭頭或開關則對齊第一行。"
      >
        <NotificationSettingsCard />
        <ExampleCaption>目前的值直接顯示在選單上。各列選單同寬、靠右對齊。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   9. 滑過才出現的操作:行尾讓位給列尾(row-suffix.spec.md「一條限制」倒數第二列;成組切換,BL-370)
   ═══════════════════════════════════════════════════════════════════════════ */

const CONVERSATION_ACTIONS = (name: string) => [
  { label: '標為已讀', done: `已將與 ${name} 的對話標為已讀`, doneVariant: 'neutral' as const },
  { label: '靜音這段對話', done: `已靜音與 ${name} 的對話`, doneVariant: 'neutral' as const },
  { label: '封存', done: `已封存與 ${name} 的對話`, doneVariant: 'neutral' as const },
]

/** 第一段:訊息中心的對話清單(大頭像 + 預覽兩行;時間、未讀數在行尾;每一列滑過 / 鍵盤走到才出現同一顆「⋯」)。 */
function ConversationActionsPanel() {
  return (
    <div className="w-[360px] rounded-md border border-border bg-surface p-[var(--layout-space-loose)]">
      <ul aria-label="最近的對話" className="flex flex-col">
        {CONVERSATIONS.map((c) => (
          // group/row:列的 hover 群組(ItemSuffix hoverGroup="row")
          // @layout-space-magic-ok: 頭像到文字 12 = item-anatomy.spec.md「消費元件預設」頁面列表 gap-3;列放在已經有左右留白的面板裡 → 左右 0(同表 padding-x 那一列)
          <li key={c.id} className={cn('group/row flex items-start gap-3', ROW_TEXT_PADDING.reading.md)}>
            <ItemAvatar mode="block" src={avatarSrc(c.name, 64)} alt={c.name} />
            <ItemContent
              className="flex-1"
              label={c.name}
              labelClassName="font-medium"
              labelEndContent={c.external ? <Tag size="sm">外部</Tag> : undefined}
              labelLineEndContent={c.time}
              description={c.preview}
              descriptionWrap={false}
              descriptionLineEndContent={c.unread > 0 ? <Badge count={c.unread} variant="critical" aria-label={`${c.unread} 則未讀`} /> : undefined}
              // 「⋯」收起時行尾就是最右端 → 與字的最小距離 = 面板的 loose(同第一段)
              rowPaddingEnd="var(--layout-space-loose)"
            />
            {/* 只放一顆滑過才出現的列尾:大頭像 + 說明 → 它跟頭像那條線,出現時同一列的行尾藏起(ItemContent 自己做,不另寫);
                與字的最小距離 = 面板的 loose、列距 12 → 兩個都傳(同第二段成員名單) */}
            <ItemSuffix hoverReveal hoverGroup="row" rowPaddingEnd="var(--layout-space-loose)" rowColumnGap="0.75rem">
              <DemoMenu items={CONVERSATION_ACTIONS(c.name)}>
                <Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label={`與 ${c.name} 的對話:更多操作`} />
              </DemoMenu>
            </ItemSuffix>
          </li>
        ))}
      </ul>
    </div>
  )
}

const CHANNELS: { id: string; name: string; topic: string; unread: number }[] = [
  { id: 'design', name: 'design-system', topic: '元件規格與設計語言討論', unread: 4 },
  { id: 'frontend', name: 'frontend', topic: '前端架構、建置與效能', unread: 0 },
  { id: 'release', name: 'release-train', topic: '每週二發版排程與檢查清單', unread: 12 },
]

/** 第二段:頻道清單(小圖示 + 名字 + 說明;未讀數在第一行行尾;每一列滑過 / 鍵盤走到才出現同一顆「⋯」)。 */
function ChannelActionsPanel() {
  return (
    <div className="w-[360px] rounded-md border border-border bg-surface p-[var(--layout-space-loose)]">
      <ul aria-label="頻道" className="flex flex-col">
        {CHANNELS.map((c) => (
          // @layout-space-magic-ok: 圖示到文字 12 = item-anatomy.spec.md「消費元件預設」頁面列表 gap-3;列放在已經有左右留白的面板裡 → 左右 0(同表 padding-x 那一列)
          <li key={c.id} className={cn('group/row flex items-start gap-3', ROW_TEXT_PADDING.reading.md)}>
            <ItemIcon icon={Hash} />
            <ItemContent
              className="flex-1"
              label={c.name}
              labelClassName="font-medium"
              labelLineEndContent={c.unread > 0 ? <Badge count={c.unread} variant="critical" aria-label={`${c.unread} 則未讀`} /> : undefined}
              description={c.topic}
              descriptionWrap={false}
              rowPaddingEnd="var(--layout-space-loose)"
            />
            <ItemSuffix hoverReveal hoverGroup="row" rowPaddingEnd="var(--layout-space-loose)" rowColumnGap="0.75rem">
              <DemoMenu items={CONVERSATION_ACTIONS(`#${c.name}`)}>
                <Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label={`#${c.name}:更多操作`} />
              </DemoMenu>
            </ItemSuffix>
          </li>
        ))}
      </ul>
    </div>
  )
}

export const RowEndRevealSwap = {
  name: '滑過才出現的操作:行尾讓位給列尾',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="操作和時間不同高時，交替顯示"
        note="滑過對話或用 Tab 移到「更多」，時間與未讀數會暫時隱藏，讀屏軟體仍可讀出。若操作必須常駐，請把它放在時間右邊。"
      >
        <ConversationActionsPanel />
        <ExampleCaption>移開游標和鍵盤焦點，時間和未讀數就會再出現。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="操作和未讀數同高時，可以並排"
        note="頻道的小圖示和操作都對齊第一行。滑過時可以直接在未讀數旁顯示「更多」。"
      >
        <ChannelActionsPanel />
        <ExampleCaption>滑過不同頻道，確認未讀數一直可見。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}
