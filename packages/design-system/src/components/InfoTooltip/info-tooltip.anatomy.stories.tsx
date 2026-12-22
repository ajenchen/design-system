// @anatomy-rationale:
//   ColorMatrix / StateBehavior / Inspector N/A —— InfoTooltip 沒有 variant / color prop,顏色只有一組、狀態只有平常 / 滑過 / 聚焦三種
//   (平常 fg-muted、滑過 fg-secondary、聚焦用全域焦點框,info-tooltip.spec.md「長相與互動」),寫在 Overview 的狀態表裡就夠;
//   沒有可調的視覺參數給 Inspector。
//   本檔保留 Overview + SizeMatrix + Accessibility 三則。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { InfoTooltip } from './info-tooltip'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/InfoTooltip/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>圖示位置</H3>
        <Desc>標題與圖示並排置中，由外層的 <code>gap-1</code> 留出 4px。圖示本身沒有外距。</Desc>
        <span className="inline-flex items-center gap-1">
          <span className="text-body text-foreground">帳單收件信箱</span>
          <InfoTooltip info="每月帳單與付款收據會寄到這個信箱" />
        </span>
      </div>

      <div>
        <H3>Props 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>info</Td><Td mono>string</Td><Td mono>—(必填)</Td><Td>提示文字。沒有內容時省略圖示</Td></tr>
              <tr><Td mono>size</Td><Td mono>{"'sm' | 'md' | 'lg'"}</Td><Td mono>列尺寸，預設 md</Td><Td>指定後會覆蓋列尺寸</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>狀態</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>狀態</Th><Th>圖示色</Th><Th>底色</Th><Th>游標</Th></tr></thead>
            <tbody>
              <tr><Td>平常</Td><Td mono>fg-muted</Td><Td>無</Td><Td mono>cursor-default</Td></tr>
              <tr><Td>滑過</Td><Td mono>fg-secondary</Td><Td>無</Td><Td mono>cursor-default</Td></tr>
              <tr><Td>鍵盤聚焦</Td><Td mono>fg-muted</Td><Td>無，顯示全域焦點框</Td><Td>—</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

// 尺寸對照:數值讀 ICON_SIZE(tokens/uiSize/icon-size.ts),表格不另寫一份數字
export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div>
      <H3>尺寸</H3>
      <Desc>未指定尺寸時跟隨所在列，列外預設 md，FieldLabel 固定 md。切換密度不會改變圖示大小。</Desc>
      <ScrollArea>
        <table className="text-caption border-collapse">
          <thead><tr><Th>size</Th><Th>圖示</Th><Th>用在</Th><Th>範例</Th></tr></thead>
          <tbody>
            <tr>
              <Td mono>sm</Td><Td mono>{ICON_SIZE.sm}px</Td><Td>小型列</Td>
              <Td><span className="inline-flex items-center gap-1 text-body">已封存<InfoTooltip size="sm" info="封存的任務可以在封存區找回" /></span></Td>
            </tr>
            <tr>
              <Td mono>md</Td><Td mono>{ICON_SIZE.md}px</Td><Td>一般標題與欄位標籤</Td>
              <Td><span className="inline-flex items-center gap-1 text-body">付款方式<InfoTooltip info="信用卡到期前 30 天會寄信提醒更新" /></span></Td>
            </tr>
            <tr>
              <Td mono>lg</Td><Td mono>{ICON_SIZE.lg}px</Td><Td>大型列或手動放大</Td>
              <Td><span className="inline-flex items-center gap-1 text-body-lg font-medium">帳單資訊<InfoTooltip size="lg" info="每月 1 號結算上個月的用量" /></span></Td>
            </tr>
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  ),
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="flex flex-col gap-4">
      <ScrollArea>
        <table className="text-caption border-collapse">
          <thead><tr><Th>項目</Th><Th>行為</Th></tr></thead>
          <tbody>
            <tr><Td>元素</Td><Td>{'<button type="button">'} 可用 Tab 聚焦</Td></tr>
            <tr><Td>聚焦</Td><Td>Tab 聚焦時顯示說明，Esc 收起</Td></tr>
            <tr><Td>讀屏名稱</Td><Td>aria-label 取自 info，圖示設為 aria-hidden，開啟時不重複朗讀</Td></tr>
            <tr><Td>點擊</Td><Td>只收起說明</Td></tr>
            <tr><Td>標籤</Td><Td>按鈕放在 <code>{'<label>'}</code> 外，避免干擾標籤對應的控制項</Td></tr>
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  ),
}
