import type { Meta, StoryObj } from '@storybook/react-vite'
import { Slider } from './slider'
import { useState } from 'react'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Slider/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="單一數值" description="軌道代表完整範圍。傳入 [60] 時，把手在 60 的位置，從起點填色到把手。">
        <Slider defaultValue={[60]} aria-label="音量" className="max-w-md" />
      </ExampleSection>
      <ExampleSection title="上下限" description="傳入 [20, 80] 時，兩個把手之間就是選取的區間。">
        <Slider defaultValue={[20, 80]} aria-label="價格範圍" className="max-w-md" />
      </ExampleSection>
      <ExampleSection title="屬性">
        <ScrollArea aria-label="Slider 屬性表">
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['value / defaultValue', 'number[]', '—', '使用非空陣列，一個值代表單一數值，兩個值代表區間'],
                ['onValueChange', '(value: number[]) => void', '—', '每次數值改變時更新預覽'],
                ['onValueCommit', '(value: number[]) => void', '—', '拖曳後放開，或鍵盤每次有效調整時提交'],
                ['min / max', 'number', '0 / 100', '值範圍'],
                ['step', 'number', '1', '步進'],
                ['size', "'sm' | 'md' | 'lg'", "'md'", '只調整容器高度，軌道厚度與把手尺寸固定'],
                ['disabled', 'boolean', 'false', '停用互動並改用灰階'],
                ['minStepsBetweenThumbs', 'number', '0', '兩個把手最少需要相隔幾個步階'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Inspector: StoryObj<typeof Slider> = {
  name: '元件檢閱器',
  parameters: {
    docs: { description: { story: '把 defaultValue 改成 [20, 80] 查看區間，再調整 step 並按方向鍵比較每次移動的距離。' } },
  },
  args: {
    'aria-label': '音量',
    defaultValue: [60],
    min: 0,
    max: 100,
    step: 1,
    size: 'md',
    disabled: false,
  },
  argTypes: {
    defaultValue: {
      control: 'object',
      description: '單值用 [60]，區間用 [20, 80]',
    },
    min: { control: { type: 'number' } },
    max: { control: { type: 'number' } },
    step: { control: { type: 'number', min: 1 } },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    disabled: { control: 'boolean' },
  },
  render: (args) => (
    <Slider key={JSON.stringify(args.defaultValue)} {...args} className="max-w-md" />
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ScrollArea aria-label="Slider 色彩表">
      <table className="text-caption border-collapse">
        <thead><tr><Th>部位</Th><Th>一般</Th><Th>停用</Th></tr></thead>
        <tbody>
          <tr><Td>軌道底色</Td><Td><TokenCell token="--secondary" /></Td><Td><TokenCell token="--bg-disabled" /></Td></tr>
          <tr><Td>選取區間與把手邊框</Td><Td><TokenCell token="--primary" /></Td><Td><TokenCell token="--border" /></Td></tr>
          <tr><Td>把手底色</Td><Td><TokenCell token="--on-emphasis" /></Td><Td><TokenCell token="--canvas" /></Td></tr>
        </tbody>
      </table>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleSection title="容器高度" description="size 決定容器高度，方便與同尺寸的欄位並排。三種尺寸的軌道厚度都是 4px，把手直徑 16px，邊框 2px。" className="max-w-md">
      {(['sm', 'md', 'lg'] as const).map(size => (
        <div key={size} className="flex items-center gap-3 px-3 border border-dashed border-divider rounded-md">
          <span className="text-caption text-fg-muted font-mono w-8">{size}</span>
          <Slider size={size} defaultValue={[50]} aria-label={size + ' 音量'} className="flex-1" />
        </div>
      ))}
    </ExampleSection>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack className="max-w-md">
      <ExampleSection title="滑過與拖曳" description="滑過把手時，邊框和陰影分別使用 --primary-hover 和 --elevation-100。按住拖曳時換成 --primary-active 和 --elevation-200。">
        <Slider defaultValue={[50]} aria-label="音量" />
      </ExampleSection>
      <ExampleSection title="停用" description="把手位置仍然可見。滑過時不顯示陰影，也無法拖動。">
        <Slider defaultValue={[50]} disabled aria-label="音量（停用）" />
      </ExampleSection>
    </ExampleStack>
  ),
}

export const ColorBindingRule: Story = {
  name: '區間填色與把手邊框',
  render: () => (
    <ExampleStack className="max-w-md">
      <ExampleSection title="一般區間" description="靜止時，把手邊框和選取區間同色。將滑鼠移到其中一端，只有該把手的邊框變色，區間填色保持不變。">
        <Slider defaultValue={[20, 80]} aria-label="價格區間" />
      </ExampleSection>
      <ExampleSection title="停用區間" description="把手邊框與區間一起變灰。把手底色改用不透明的頁面背景色，避免透出下方軌道。">
        <Slider defaultValue={[20, 80]} disabled aria-label="價格區間（停用）" />
      </ExampleSection>
    </ExampleStack>
  ),
}

export const KeyboardMatrix: Story = {
  name: '鍵盤步階',
  render: () => {
    const [volume, setVolume] = useState([50])
    return (
      <ExampleSection title="每次調整 5 個百分點" description="按 Tab 移到把手，先按一次左方向鍵，再按 Page Up。音量會從 50% 變成 45%，接著升到 95%。" className="max-w-md">
        <Slider value={volume} onValueChange={setVolume} step={5} aria-label="音量" />
        <span className="text-body">音量 {volume[0]}%</span>
        <TutorialList>
          <li>← 或 ↓ 減少一步，→ 或 ↑ 增加一步。</li>
          <li>Page Down 或 Page Up 一次減少或增加十步。</li>
          <li>Home 跳到最小值，End 跳到最大值。</li>
        </TutorialList>
      </ExampleSection>
    )
  },
}

export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>獨立使用時以 <code>aria-label</code> 標明用途。在 Field 裡可由 FieldLabel 提供名稱。</li>
      <li>區間的兩個把手都具有 <code>role="slider"</code>。傳入「價格」作為 aria-label 時，兩端分別命名為「價格 (1)」和「價格 (2)」。放在 Field 裡時，兩端是欄位標籤加上「最小」和「最大」。</li>
      <li>按 Tab 依序移到兩個把手，用 Shift + Tab 返回。鍵盤焦點以 <code>--ring</code> 標示，與滑鼠滑過的陰影分開。</li>
    </TutorialList>
  ),
}
