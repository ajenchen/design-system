import type { Meta, StoryObj } from '@storybook/react-vite'
import { StatusFilterPopover } from '@/design-system/stories-helpers/scene/status-filter-popover'

const meta: Meta = {
  title: 'Design System/Components/Popover/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: { description: { component: '由 trigger 錨定的輕量浮層，可承載簡短資訊、篩選或小型表單。內容需要保留來源位置且不值得打斷整頁時使用；複雜流程改用 Dialog 或 Sheet。' } },
  },
}
export default meta
type Story = StoryObj

// 狀態篩選面板 —— 篩選浮層的唯一一份內容住 stories-helpers/scene/status-filter-popover.tsx(設計規格 / 設計原則 / Coachmark / Sheet 也用它),
// 這裡的互動版與截圖版共用,避免只改一邊造成漂移。內容依據(清單走選單列、暫存 → 套用、footer 順序、align)寫在該檔檔頭。
export const FilterPanel: Story = {
  name: '篩選面板',
  render: () => <StatusFilterPopover />,
}

// 開啟狀態 —— 只給截圖 / 閘看(test-only,不進文件頁):defaultOpen 讓浮層一掛上就開著,截得到 Header + × / Body / Footer。
// 情境沿用篩選面板(多選 + footer 套用),涵蓋 Header ×、可勾選清單、footer 兩顆按鈕整組 chrome。
export const OpenSnapshot: Story = {
  name: '開啟狀態',
  tags: ['test-only'],
  render: () => <StatusFilterPopover defaultOpen />,
}

// SettingsPanel story 於 2026-04-20 移除:
//   原本是「顯示設定 mini panel(頁面設定)」— 用 Popover + 多個 horizontal
//   Field + Switch 展示 settings list。
//
//   B13 決策(user 回饋):頁面設定這類純開關清單,實際產品的做法是 `<DropdownMenu>` +
//   `<DropdownMenuCheckboxItem>` — menu 內 binary toggle 已由 CheckboxItem 覆蓋
//   (見 `../DropdownMenu/dropdown-menu.stories.tsx` 的 `CheckboxItems` / `SwitchItems` story;
//   2026-11-27 起單獨一個設定用開關外觀 `indicator="switch"`,判準 checkbox.spec.md「選單裡」)。
//   Popover 的 canonical 是「自由組合 UI 面板」(filter / form / 圖表),純 toggle
//   列表用 DropdownMenu 語意更準確 + 鍵盤上下導覽更自然。
//
//   同一情境兩處 demo = 噪音 + 教壞 consumer,不保留重複範例。Popover 只保留
//   FilterPanel(多選 checkbox + footer save CTA — Popover canonical)即可。

// BareBody 範例於 2026-04-20 移除:
//   原 demo 是「選擇優先度」(5 個選項選一個)、在浮層內手刻原生按鈕當作
//   item 列表 — 這是 `<Select>` / `<DropdownMenu>` 的標準情境,不該走 Popover。
//
//   B1 決策(user):menu / select / combobox 早已定義過那種「格式化的選單範例」,
//   Popover 不再 demo。Popover 的本質是「輕量盡量不干擾使用者心流的 modal」—
//   結構化 form / filter / settings 等情境才是 canonical。
