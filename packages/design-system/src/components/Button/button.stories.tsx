// @story-history: hasSizes 由 anatomy.stories.tsx SizeMatrix auto-compile owns size showcase(2026-05-15 F-migration);Default scenario 由 Pressed / IconOnly / 各 variant 真實業務情境 story 覆蓋。
import { useId, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { within } from 'storybook/test'
import { Plus, Trash2, Search, ChevronDown, Settings, Download, Bell, Maximize2, Save, X } from 'lucide-react'
import { Button } from './button'
import { Badge } from '@/design-system/components/Badge/badge'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Toaster } from '@/design-system/components/Toast/toast'
import { done, DemoToggle, DemoMenu, ConfirmAction, ConfirmDelete } from '@/design-system/stories-helpers/examples/demo-actions'

const meta: Meta<typeof Button> = {
  title: 'Design System/Components/Button/展示',
  component: Button,
  tags: ['autodocs'],
  // Toaster 是 app 層 Provider(toast.spec.md:consumer 在 app root 放一次)—— 放在 story 外層
  decorators: [(Story) => (<><Story /><Toaster /></>)],
  parameters: {
    docs: {
      description: {
        component: '按鈕用於送出、儲存或切換一項功能。前往其他頁面請用連結，同層檢視模式擇一則用 SegmentedControl。',
      },
    },
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['primary', 'secondary', 'tertiary', 'text', 'link'],
      description: '視覺強調等級。危險操作另用 `danger`。',
    },
    danger: {
      control: 'boolean',
      description: '危險色可搭配 primary、secondary 或 text。',
    },
    size: {
      control: 'select',
      options: ['xs', 'sm', 'md', 'lg'],
      description: '`xs` 固定尺寸；`sm` / `md`（預設）/ `lg` 會隨 density 自動縮放。',
    },
    startIcon: {
      control: false,
      description: '動作圖示，載入時由進度指示器取代。',
    },
    endIcon: {
      control: false,
      description: '放在計數右側的箭頭，提示按下會展開選單。',
    },
    badge: {
      control: false,
      description: '右側 badge 內容（`ReactNode`），通常傳入計數指示器。',
    },
    iconOnly: {
      control: 'boolean',
      description: '移除水平 padding，讓按鈕變為正方形。必須同時設定 `aria-label`。',
    },
    // 說明不在這裡另寫:Controls / 文件頁的 args 表直接讀 button.tsx ButtonProps.loading 的 JSDoc(react-docgen-typescript)。
    // 2026-10-01 loading 改成可聚焦的停用之後,這裡手寫的舊說明(說它會變成原生停用)沒跟著改,兩份說明互相矛盾(r1b NEW-03)
    loading: {
      control: 'boolean',
    },
    disabled: {
      control: 'boolean',
      description: '暫時無法執行時停用，可加 disabledReason 說明原因。',
    },
    width: {
      control: 'inline-radio',
      options: ['hug', 'fill'],
      description: '寬度模式:hug(預設)跟內容 / fill 撐滿父容器。垂直排列的按鈕群組會自動 fill。',
    },
    asChild: {
      control: false,
      description: '將樣式套用至子元件（e.g. React Router `<Link>`），使用 Radix `Slot` 實作。',
    },
  },
}

export default meta
type Story = StoryObj<typeof Button>

// 間距(layoutSpace.spec.md 規則 3;category-templates.md「教學框的間距與標題」):本檔是變體樣本的對照列 ——
// 並列的樣本之間 loose、說明 ↔ 它標的那一列樣本 tight(ExampleGroup)、一組一組的對照之間 loose。
// 2026-05-18 加(user 指出頁面開頭就是按下狀態;原話已不可考,此為轉述):Default story 放最頂,
// 入口顯預設 variant 五連發(primary / secondary / tertiary / text / link),
// 讓 user 第一眼看到按鈕長什麼樣 — 而非 transient state demo。
// 2026-10-28 BA-specimen:按鈕接上按鈕本來的行為(stories-helpers/examples/demo-actions.tsx):結果本來就不在畫面上的一次性動作
// (送出 / 儲存 / 匯出 / 下載 / 刪除…)跳 Toast、開關切 pressed、帶下拉的打開選單、後面還有確認的危險動作先開確認框
// (button.spec.md「danger prop — 語意意圖」表)。結果應該出現在畫面上、這裡卻沒有那個畫面的(取消、重設表單、查看、開啟、搜尋…)
// 不接 —— Toast 說「已…」會宣稱沒發生的事(登記簿 A13);點了要不要有反應併進「純比外觀的按鈕格」那題給 user 決定。
export const Default: Story = {
  name: '預設',
  render: () => (
    <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
      <Button variant="primary" onClick={done('已送出請假申請')}>送出申請</Button>
      <Button variant="tertiary" onClick={done('已儲存草稿')}>儲存草稿</Button>
      <Button variant="tertiary">取消</Button>
    </div>
  ),
}

/**
 * 獨立文字連結(`standalone`,button.spec.md「連結的三種樣子」③):內容裡自己一行的連結 —— 沒有盒子、沒有底線,字跟上面的內文同一條左緣。
 * 情境:簽核流程裡的一則審核意見,內文最多兩行,「查看全部」展開整段(點了是展開 = 動作 → 原生 button;展開後換成「收合」)。
 */
function ReviewComment() {
  const [open, setOpen] = useState(false)
  const bodyId = useId()
  return (
    <div className="flex max-w-md flex-col items-start gap-[var(--layout-space-tight)]">
      <div>
        <p className="text-caption text-fg-muted">林怡君 · 財務部 · 第 2 關審核</p>
        <p id={bodyId} className={open ? 'text-body' : 'text-body line-clamp-2'}>
          {'差旅費比上季多了 18%,請補上出差行程與核銷單據。另外廠商報價只附了一家,依採購辦法需要三家比價;補齊後我再簽核,若時程趕不上月底結帳,請先在備註寫明預計補件日期,我會通知會計保留這筆預算。'}
        </p>
      </div>
      <Button variant="link" standalone aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((v) => !v)}>
        {open ? '收合' : '查看全部'}
      </Button>
    </div>
  )
}

export const StandaloneLink: Story = {
  name: '獨立文字連結',
  render: () => <ReviewComment />,
}

export const Pressed: Story = {
  name: '按下狀態',
  render: () => (
    <DemoToggle>{(on, flip) => <Button variant="tertiary" pressed={on} onClick={flip}>自動儲存</Button>}</DemoToggle>
  ),
}

// 帶計數 / 下拉的按鈕打開的那一串(DemoMenu)
const NOTIFICATIONS = [
  { label: '張雅婷在「Q3 行銷預算」提到你', description: '10 分鐘前' },
  { label: '「官網改版」的截止日改為 11/15', description: '1 小時前' },
  { label: '李建宏把「首頁輪播圖更新」指派給你', description: '昨天' },
]
const TODOS = [
  { label: '審核「官網改版」設計稿', description: '今天到期' },
  { label: '回覆客戶報價單', description: '明天到期' },
]
const SETTINGS_MENU = ['通知設定', '帳號設定']

// ── danger prop ─────────────────────────────────────────────────

export const Danger: Story = {
  name: '危險語意',
  render: () => (
    <ConfirmAction title="是否移除成員" body="將陳志明移出「官網改版」後，他將無法再查看這個專案。" confirmLabel="移除" doneTitle="已移除陳志明">
      {(open) => <Button variant="secondary" danger onClick={open}>移除成員</Button>}
    </ConfirmAction>
  ),
}

// ── startIcon / endIcon display retired 2026-04-24 ──
// `WithStartIcon` retired(Dim 25 earn-existence):同教 principle 已在 `startIconRule`
// principles story(含視覺 + do/don't + 規則註解),display 層重複教相同原則 = noise。
// 需要 startIcon / endIcon 的 quick reference → 參考 `.principles.stories.tsx`。

// ── badge slot(獨立 rule,跟 Chip 一致)────────────────────────────────

export const WithBadge: Story = {
  // badge 是獨立 slot rule(inline 在 pill 內),不合進 WithIcon — 對齊 Chip 一致。
  // Compound(badge + endIcon)順帶展示 layering 真實情境(教 layering coexistence)。
  name: 'Badge 槽位',
  args: { size: 'sm' },
  render: (args) => (
    <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
      <DemoMenu align="start" title="通知 · 3 則" items={NOTIFICATIONS}>
        <Button size={args.size} variant="tertiary" startIcon={Bell} badge={<Badge count={3} />}>通知</Button>
      </DemoMenu>
      <DemoMenu align="start" title="待辦 · 2 件" items={TODOS}>
        <Button size={args.size} variant="tertiary" badge={<Badge count={2} />} endIcon={ChevronDown}>待辦</Button>
      </DemoMenu>
    </div>
  ),
}

// ── Icon-only ──────────────────────────────────────────────────

export const IconOnly: Story = {
  name: '純圖示',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <ExampleGroup>
        <p className="text-caption text-fg-muted">小尺寸 · 各強調等級</p>
        <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
          <Button size="sm" iconOnly variant="primary"   startIcon={Plus}     aria-label="新增" onClick={done('已新增「未命名文件」')} />
          <Button size="sm" iconOnly variant="secondary" startIcon={Download}  aria-label="下載" onClick={done('已下載「2026 Q3 營收報告.pdf」')} />
          <Button size="sm" iconOnly variant="tertiary"  startIcon={Search}    aria-label="搜尋" />
          {/* 這一列靠左:選單 align="start"(elevation.spec.md「擺放」第 2 條觸發點在左 → start;DemoMenu 預設 end 給列尾的溢出鈕) */}
          <DemoMenu align="start" items={SETTINGS_MENU}><Button size="sm" iconOnly variant="text" startIcon={Settings} aria-label="設定" /></DemoMenu>
          <DemoToggle defaultOn>{(on, flip) => <Button size="sm" iconOnly variant="text" pressed={on} onClick={flip} startIcon={Maximize2} aria-label={on ? '全螢幕（開啟中）' : '全螢幕'} />}</DemoToggle>
        </div>
      </ExampleGroup>
      <ExampleGroup>
        <p className="text-caption text-fg-muted">小尺寸 · 危險動作</p>
        <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
          <Button size="sm" iconOnly variant="primary"    danger startIcon={Trash2} aria-label="永久刪除" onClick={done('已永久刪除「2026 Q3 營收報告.pdf」')} />
          <ConfirmDelete noun="檔案" target="「2026 Q3 營收報告.pdf」">{(open) => <Button size="sm" iconOnly variant="secondary" danger startIcon={Trash2} aria-label="刪除（有確認）" onClick={open} />}</ConfirmDelete>
          <ConfirmDelete noun="檔案" target="「2026 Q3 營收報告.pdf」">{(open) => <Button size="sm" iconOnly variant="text" danger startIcon={Trash2} aria-label="刪除" onClick={open} />}</ConfirmDelete>
        </div>
      </ExampleGroup>
      <ExampleGroup>
        <p className="text-caption text-fg-muted">文字按鈕 · 由小到大四種尺寸</p>
        <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
          {/* 同上:這一列靠左 → align="start" */}
          <DemoMenu align="start" items={SETTINGS_MENU}><Button size="xs" iconOnly variant="text" startIcon={Settings} aria-label="設定 xs" /></DemoMenu>
          <DemoMenu align="start" items={SETTINGS_MENU}><Button size="sm" iconOnly variant="text" startIcon={Settings} aria-label="設定 sm" /></DemoMenu>
          <DemoMenu align="start" items={SETTINGS_MENU}><Button size="md" iconOnly variant="text" startIcon={Settings} aria-label="設定 md" /></DemoMenu>
          <DemoMenu align="start" items={SETTINGS_MENU}><Button size="lg" iconOnly variant="text" startIcon={Settings} aria-label="設定 lg" /></DemoMenu>
        </div>
      </ExampleGroup>
    </div>
  ),
}

// ── 狀態 ────────────────────────────────────────────────────────

export const Disabled: Story = {
  name: '停用',
  render: () => (
    <div className="flex flex-wrap gap-[var(--layout-space-loose)]">
      <Button variant="primary" disabled disabledReason="請先填寫請假日期">送出申請</Button>
      <Button variant="tertiary" disabled disabledReason="目前沒有可以儲存的變更">儲存草稿</Button>
    </div>
  ),
}

export const Loading: Story = {
  name: '載入中',
  render: () => (
    // @layout-space-magic-ok: 依 layoutSpace.spec.md「刻意固定」的視覺平衡原則，載入前後對照表固定欄距 24px、列距 12px，方便逐欄比較（F-S7）。
    <div className="grid grid-cols-[auto_auto_1fr] items-center gap-x-6 gap-y-3">
      <span className="text-caption text-fg-muted">操作前</span>
      <span className="text-caption text-fg-muted">載入中</span>
      <span />
      <Button variant="primary" startIcon={Download} onClick={done('已匯出「Q3 訂單.csv」')}>匯出</Button>
      <Button variant="primary" startIcon={Download} loading>匯出中</Button>
      <span className="text-caption text-fg-muted">前面的圖示換成轉圈，位置不變</span>
      <Button variant="primary" onClick={done('已儲存變更')}>儲存</Button>
      <Button variant="primary" loading>儲存中</Button>
      <span className="text-caption text-fg-muted">轉圈出現在文字左側，按鈕略寬</span>
      <Button size="sm" iconOnly startIcon={Download} aria-label="下載" onClick={done('已下載「Q3 訂單.csv」')} />
      <Button size="sm" iconOnly startIcon={Download} loading aria-label="下載中" />
      <span className="text-caption text-fg-muted">純圖示：圖示換成轉圈</span>
    </div>
  ),
}

export const FullWidth: Story = {
  name: '全寬',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-xs">
      <Button variant="primary" width="fill" onClick={done('已送出訂單')}>確認送出</Button>
      <Button variant="tertiary" width="fill">取消</Button>
      <Button variant="primary" danger width="fill" startIcon={Trash2} onClick={done('已永久刪除訂單 #4210')}>永久刪除</Button>
    </div>
  ),
}

// ── Interactive State Pilot(視覺稽核用)─────────────────────────────
// play() 只建立 focus / tooltip 等非 pointer 狀態；CSS :hover 一律由
// visual-audit 的真實 Playwright pointer 建立，避免 synthetic hover 假綠。
// 詳見 .claude/skills/visual-audit/SKILL.md 的「Layer A interactive state coverage」。

export const DismissHoverState: Story = {
  name: '關閉按鈕懸停狀態',
  tags: ['test-only'],
  render: () => (
    // 關閉鈕住列尾槽 ItemSuffix,對齊標題第一行(row-suffix.spec.md「列後面的東西:三個位置」:沒有大前綴的列,列尾對第一行;
    // 同 Notice / Alert / Toast 的關閉鈕);容器設 text-body 讓 1lh = 標題行高。2026-10-27 前是 items-center,× 落在兩行字塊正中、比標題中線低約 8px
    <div className="flex items-start gap-3 rounded-md border border-divider bg-surface p-4 text-body">
      <div className="min-w-0 flex-1">
        <p className="text-body font-medium text-foreground">付款方式已更新</p>
        <p className="text-caption text-fg-secondary">此通知可直接關閉。</p>
      </div>
      <ItemSuffix>
        <Button dismiss size="sm" startIcon={X} aria-label="關閉付款通知" data-visual-hover-target />
      </ItemSuffix>
    </div>
  ),
}

export const HoverFocusState: Story = {
  name: '滑鼠移過 / 鍵盤聚焦',
  // 示範焦點是本則的主題(story-rules「示範 = 滑鼠使用者」):不放掉 play 造出的鍵盤焦點
  // @example-basis: packages/design-system/ds-canonical/rules/story-rules.md「示範 = 滑鼠使用者」段:「滑鼠移過 / 鍵盤聚焦、焦點鎖、焦點接力、play 裡明寫 `.focus()` 或 `userEvent.keyboard`」
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => (
    <div className="flex gap-4">
      <Button variant="primary" data-testid="hover-target" data-visual-hover-target>查看帳單</Button>
      <Button variant="primary" data-testid="focus-target">下載明細</Button>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByTestId('hover-target')
    const focusEl = await canvas.findByTestId('focus-target')
    focusEl.focus()
    // visual-audit 會在 play 完成後把真實 pointer 留在 hover target。
    await new Promise((r) => setTimeout(r, 400))
  },
}

export const TooltipVisible: Story = {
  name: '純圖示加 Tooltip',
  // 示範焦點是本則的主題(story-rules「示範 = 滑鼠使用者」):不放掉 play 造出的鍵盤焦點
  // @example-basis: packages/design-system/ds-canonical/rules/story-rules.md「示範 = 滑鼠使用者」段:「滑鼠移過 / 鍵盤聚焦、焦點鎖、焦點接力、play 裡明寫 `.focus()` 或 `userEvent.keyboard`」
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => (
    <div className="p-12">
      <Button iconOnly startIcon={Save} aria-label="儲存" data-testid="tooltip-target" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const btn = await canvas.findByTestId('tooltip-target')
    btn.focus()
    // Tooltip open delay(Radix 預設 ~700ms warm-up / instant after warm);
    // 給足 1000ms 確保 content 已 render 到 Portal
    await new Promise((r) => setTimeout(r, 1000))
  },
}
