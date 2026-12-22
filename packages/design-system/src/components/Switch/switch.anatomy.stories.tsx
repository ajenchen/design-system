// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale:
//   ColorMatrix represented as StateBehavior「視覺狀態對照」段 — Switch 不分
//     variant 色彩(全 DS 統一 track bg-border / bg-primary,thumb 白色),色彩
//     僅由 state 驅動(OFF / ON / Disabled OFF / Disabled ON / Readonly)。
//     色彩 token 矩陣已由 StateBehavior(5.)「Track / Thumb / Check icon」三欄
//     對照涵蓋,獨立 ColorMatrix 會與 StateBehavior 重複。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Switch, type SwitchProps } from './switch'
import { H3, Desc, Td, Th, Swatch, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Switch/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj
type InspectorStory = StoryObj<SwitchProps>

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>開關結構</H3>
        <Desc>開啟後，軌道轉為主色，白色圓鈕向右移並顯示勾號。圓鈕外圈透出 2px 的軌道色。</Desc>
        <div className="flex items-center gap-6 border border-border rounded-md p-6">
          <Switch aria-label="關閉狀態 Switch" />
          <Switch defaultChecked aria-label="開啟狀態 Switch" />
        </div>
      </div>

      <div>
        <H3>Props 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['mode', "'edit' | 'view' | 'readonly' | 'disabled'", "'edit'", '預設沿用 Field 模式，檢視時顯示勾或叉'],
                ['size', "'sm' | 'md' | 'lg'", "'md'", '設定列高度跟隨欄位尺寸'],
                ['checked / defaultChecked', 'boolean', '—', '目前值或初始值'],
                ['onCheckedChange', '(checked: boolean) => void', '—', '切換時回傳新的開關值'],
                ['label', 'ReactNode', '—', '設定名稱，放在 Field 內時由 FieldLabel 提供'],
                ['description', 'ReactNode', '—', '名稱下方的說明'],
                ['disabled', 'boolean', 'false', '停用操作並降低不透明度'],
                ['readOnly', 'boolean', 'false', '獨立使用時保留原色，Field 內顯示灰框與勾或叉'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

export const Inspector: InspectorStory = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story: '在 Controls 切換尺寸和模式，檢查標籤與開關排列。',
      },
    },
  },
  args: {
    size: 'md',
    defaultChecked: true,
    disabled: false,
    readOnly: false,
    label: '啟用通知',
    description: '收到新訊息時立即提醒',
  },
  argTypes: {
    mode: {
      control: 'radio',
      options: ['edit', 'view', 'readonly', 'disabled'],
      description: '檢視模式以勾或叉顯示結果',
    },
    size: {
      control: 'radio',
      options: ['sm', 'md', 'lg'],
      description: '開關與列高尺寸',
    },
    defaultChecked: { control: 'boolean', description: '初始開關值' },
    disabled: { control: 'boolean', description: '停用並淡化開關' },
    readOnly: { control: 'boolean', description: '保留顏色並鎖定開關' },
    label: { control: 'text', description: '設定名稱' },
    description: { control: 'text', description: '補充說明，需搭配名稱' },
  },
  // 自帶標題的開關是一整列(開關在列尾),限寬才不會被拉到畫布最右邊(同展示「搭配標籤」)
  render: (args) => <div className="max-w-sm"><Switch {...args} /></div>,
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>軌道與圓鈕尺寸</H3>
        <Desc>軌道寬度是高度的兩倍。sm 與 md 的開關一樣大，設定列高度不同。</Desc>
        <ScrollArea className="mb-4">
          <table className="text-caption border-collapse">
            <thead><tr><Th>Size</Th><Th>軌道高 × 寬（px）</Th><Th>Thumb 直徑</Th><Th>白色圓</Th><Th>Check icon</Th><Th>配對 field</Th></tr></thead>
            <tbody>
              <tr><Td mono>sm / md（預設）</Td><Td mono>20 × 40</Td><Td mono>20</Td><Td mono>16</Td><Td mono>12</Td><Td>field-sm / md</Td></tr>
              <tr><Td mono>lg</Td><Td mono>24 × 48</Td><Td mono>24</Td><Td mono>20</Td><Td mono>16</Td><Td>field-lg</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <div className="flex items-center gap-8 border border-border rounded-md p-4">
          <div className="flex flex-col items-center gap-2">
            <Switch size="sm" defaultChecked aria-label="sm 尺寸開啟狀態 Switch" />
            <span className="text-caption text-fg-muted font-mono">sm</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <Switch size="md" defaultChecked aria-label="md 尺寸開啟狀態 Switch" />
            <span className="text-caption text-fg-muted font-mono">md</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <Switch size="lg" defaultChecked aria-label="lg 尺寸開啟狀態 Switch" />
            <span className="text-caption text-fg-muted font-mono">lg</span>
          </div>
        </div>
      </div>
    </div>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>視覺狀態對照</H3>
        <Desc>滑鼠移過時，關閉與開啟分別用 <code>bg-border-hover</code> 和 <code>bg-primary-hover</code>。唯讀與停用時不變色。<StoryLink kind="Design System/Components/Switch/展示" name="搭配標籤">試著關閉通知，查看保留的偏好</StoryLink></Desc>
        <ScrollArea className="mb-4">
          <table className="text-caption border-collapse">
            <thead><tr><Th>State</Th><Th>Track</Th><Th>Thumb</Th><Th>Check icon</Th></tr></thead>
            <tbody>
              <tr><Td>OFF</Td><Td><TokenCell token="--border" display="bg-border(neutral-5)" /></Td><Td><span className="inline-flex items-center gap-1.5"><Swatch value="--border" size="sm" /><span className="font-mono">白色 + 2px border-border</span></span></Td><Td>—</Td></tr>
              <tr><Td>ON</Td><Td><TokenCell token="--primary" display="bg-primary" /></Td><Td><span className="inline-flex items-center gap-1.5"><Swatch value="--primary" size="sm" /><span className="font-mono">白色 + 2px primary border</span></span></Td><Td><TokenCell token="--primary" display="primary check" /></Td></tr>
              <tr><Td>Disabled OFF</Td><Td>opacity-disabled 套於整體</Td><Td>同 OFF(顏色保留)</Td><Td>—</Td></tr>
              <tr><Td>Disabled ON</Td><Td>opacity-disabled 套於整體</Td><Td>同 ON(顏色保留)</Td><Td>同 ON</Td></tr>
              <tr><Td>Readonly(standalone)</Td><Td>正常顏色</Td><Td>正常視覺</Td><Td>視 on/off</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-sm">
          <Switch defaultChecked label="訂單狀態通知" />
          <Switch label="到貨提醒" />
          <Switch readOnly defaultChecked label="登入提醒" />
          <Switch readOnly label="行銷通知" />
          <Switch disabled defaultChecked label="安全性通知" />
          <Switch disabled label="簡訊通知" />
        </div>
      </div>

    </div>
  ),
}

export const LabelIntegration: Story = {
  name: '內建標籤與說明',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>獨立的設定列</H3>
        <Desc>傳入 <code>label</code> 和選填的 <code>description</code>，開關靠右對齊第一行，點整列都能切換。獨立設定列之間用 <code>--layout-space-loose</code>。</Desc>
        <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-md border border-dashed border-divider rounded-md p-4">
          <Switch label="啟用藍牙" defaultChecked />
          <Switch
            label="啟用通知"
            description="收到新訊息時提醒"
            defaultChecked
          />
          <Switch
            label="深色模式"
            description="跟隨系統主題"
          />
        </div>
      </div>

      <div>
        <H3>放進 Field</H3>
        <Desc>由 <code>FieldLabel</code> 和 <code>FieldDescription</code> 提供名稱和說明。開關會忽略自己收到的標籤，避免重複顯示。</Desc>
      </div>
    </div>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>開關以 <code>role="switch"</code> 和 <code>aria-checked</code> 表達狀態。標籤用固定的功能名稱，讓讀屏軟體分別讀出名稱和開關值。</li>
      <li>按 Tab 聚焦，空白鍵或 Enter 切換。鍵盤焦點外框寬 2px，外距 2px。</li>
      <li>獨立的唯讀與停用開關不在 Tab 順序內。Field 內的唯讀灰框仍可聚焦。</li>
    </TutorialList>
  ),
}
