// @anatomy-rationale: 見 dialog.spec.md「anatomy story 結構」。
//   Inspector N/A — 設計規格頁不放開得起來的對話框(登記簿 A32「dialog 的設計規格的範例給我拿掉」);可調的 props 列在元件總覽的 Props 速查,開起來的樣子在展示頁。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

// 設計規格頁只留表格與量測,不放開得起來的對話框(登記簿 A32「dialog 的設計規格的範例給我拿掉」);開起來的樣子在「展示」頁。
// 2026-10-28 前這頁還留著元件檢閱器(一進頁就開著的對話框)、高度行為兩則、尺寸表四顆開啟鈕、狀態行為兩則對話框,
// 裡面的按鈕點了都沒反應(稽核 M009 / M098);狀態行為那則還在教「破壞性確認框禁 Esc / 點遮罩」(稽核 H03,登記簿 D23) —— 一併拿掉。

const meta: Meta = {
  title: 'Design System/Components/Dialog/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>對話框與遮罩</H3>
        <Desc>開啟<StoryLink kind="Design System/Components/Dialog/展示" name="基本">邀請範例</StoryLink>，查看遮罩、固定的標頭與頁尾，以及可捲動的主體。</Desc>
      </div>

      <div>
        <H3>結構說明</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>區塊</Th><Th>CSS</Th><Th>用途</Th></tr></thead>
            <tbody>
              <tr><Td mono>DialogHeader</Td><Td mono>border-b, px-loose py-tight</Td><Td>左側顯示標題，右側放操作與關閉鈕。</Td></tr>
              <tr><Td mono>DialogBody</Td><Td mono>ScrollArea (flex-1 min-h-0), px-loose</Td><Td>主體獨立捲動。上下留白由 <code>data-layout-body="fill"</code> 按內容決定。</Td></tr>
              <tr><Td mono>DialogFooter</Td><Td mono>border-t, px-loose py-tight</Td><Td>操作按鈕靠右，間距為 <code>gap-2</code>。</Td></tr>
              <tr><Td mono>DialogPaneHeader</Td><Td mono>同 DialogHeader</Td><Td>單欄標頭含 DialogPaneTitle，可加右側操作（actions）或下方分頁（tabsSlot）。closable 的 × 只關閉該欄，onBack 在標題前加返回鈕。</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>Props 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['height', "'fill' | 'hug'", "'fill'", "hug 隨內容增高，fill 填滿可用高度。超過上限時主體可捲動。"],
                ['maxHeight', 'string | number', '—', '設定高度上限，不能超過視窗可用高度'],
                ['width', "'sm' | 'md' | 'lg' | 'xl' | number", "'md'", '實際寬度為指定寬度與容器寬度減去 96 px 的較小值。預設尺寸不適用時可指定像素值。'],
                ['actions(DialogHeader)', 'ReactNode', '—', '標頭可放上一筆、下一筆或更多操作。操作與關閉鈕之間自動加上分隔線。'],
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

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>寬度檔位</H3>
        <Desc>
          <code>width</code> 是寬度上限，預設為 <code>md</code>。相同寬度下，左右內距隨密度改變，md 各 16 px，lg 各 24 px。
          比較<StoryLink kind="Design System/Components/Dialog/展示" name="大檔位:對話框裡放表格">表格預覽</StoryLink>與
          <StoryLink kind="Design System/Components/Dialog/展示" name="超大檔位:兩欄記錄詳情">兩欄任務詳情</StoryLink>。內容放不下時加寬，避免水平捲動。
        </Desc>
        <ScrollArea className="mb-4">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>檔位</Th>
                <Th>寬</Th>
                <Th>內容寬(md / lg 密度)</Th>
                <Th>放什麼</Th>
              </tr>
            </thead>
            <tbody>
              <tr><Td mono>sm</Td><Td mono>400</Td><Td mono>368 / 352</Td><Td>單一決定或一個欄位，例如確認刪除或重新命名</Td></tr>
              <tr><Td mono>md（預設）</Td><Td mono>480</Td><Td mono>448 / 432</Td><Td>單欄表單、成員清單</Td></tr>
              <tr><Td mono>lg</Td><Td mono>640</Td><Td mono>608 / 592</Td><Td>表格、拖放上傳區或圖片預覽</Td></tr>
              <tr><Td mono>xl</Td><Td mono>960</Td><Td mono>928 / 912</Td><Td>兩欄並排或 lg 放不下的表格</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <p className="text-footnote text-fg-muted">
          四邊各留 <code>--layout-space-viewport-inset</code>（48 px）。可用寬度以視窗或指定的 <code>portalContainer</code> 為準。
          容器窄於 496、576、736、1056 px 時，sm、md、lg、xl 分別開始內縮。超過 xl 的內容優先考慮改用整頁或側板。
        </p>
      </div>
    </div>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>關閉方式</H3>
        <Desc>
          點遮罩或按 Esc 等同返回。即使是刪除確認框，也不會執行刪除。
        </Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>關閉方式</Th>
                <Th>預設行為</Th>
              </tr>
            </thead>
            <tbody>
              <tr><Td>右上角 ×(DialogHeader)</Td><Td>永遠可用</Td></tr>
              <tr><Td>Esc</Td><Td>每次關閉一層。欄位支援還原時，第一次還原修改，第二次關閉對話框。</Td></tr>
              <tr><Td>點遮罩</Td><Td>關閉 = 返回</Td></tr>
              <tr><Td>程式關閉</Td><Td mono>setOpen(false)</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>焦點移動</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>階段</Th><Th>行為</Th></tr></thead>
            <tbody>
              <tr><Td>開啟</Td><Td>先找主體中第一個可聚焦的輸入框、選單欄位或按鈕，略過停用項和關閉鈕。找不到就移到頁尾第一個可用按鈕，再退到對話框本身。可用 <code>onOpenAutoFocus</code> 指定起點。</Td></tr>
              <tr><Td>Tab / Shift+Tab</Td><Td>在對話框內向前或向後循環。</Td></tr>
              <tr><Td>關閉</Td><Td>焦點回到原本開啟對話框的元素。</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>密度</H3>
        <Desc>對話框沿用頁面密度。下表數值依 md、lg 排列，標頭高度分別為 48、56 px。</Desc>
      </div>

      <div>
        <H3>間距 token</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>區域</Th><Th>Token</Th><Th>數值</Th></tr></thead>
            <tbody>
              <tr><Td>標頭、主體和頁尾的左右內距</Td><Td mono>--layout-space-loose</Td><Td>16 / 24 px</Td></tr>
              <tr><Td>標頭與頁尾的上下內距</Td><Td mono>--layout-space-tight</Td><Td>12 / 16 px</Td></tr>
              <tr><Td>主體頂部與底部的預設留白</Td><Td mono>--layout-space-tight / --layout-space-bottom</Td><Td>頂部 12 / 16 px，底部 48 px</Td></tr>
              <tr><Td>有框表格靠近的邊，或撐滿高度的欄位下方</Td><Td mono>--layout-space-loose</Td><Td>16 / 24 px</Td></tr>
              <tr><Td>自帶內距的無框清單靠近的邊</Td><Td mono>0</Td><Td>0 px</Td></tr>
              <tr><Td>底部為表格分頁列</Td><Td mono>--layout-space-tight</Td><Td>12 / 16 px</Td></tr>
              <tr><Td>對話框到視窗四邊</Td><Td mono>--layout-space-viewport-inset</Td><Td>48 px</Td></tr>
              <tr><Td>頁尾按鈕間距</Td><Td mono>gap-2</Td><Td>8 px</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>視覺 token</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>屬性</Th><Th>Token</Th></tr></thead>
            <tbody>
              <tr><Td>遮罩</Td><Td mono>bg-overlay</Td></tr>
              <tr><Td>陰影</Td><Td mono>--elevation-200(浮層級)</Td></tr>
              <tr><Td>圓角</Td><Td mono>rounded-lg(8px)</Td></tr>
              <tr><Td>背景</Td><Td mono>bg-surface-raised</Td></tr>
              <tr><Td>外邊框</Td><Td mono>border-border</Td></tr>
              <tr><Td>標頭與頁尾分隔線</Td><Td mono>border-divider</Td></tr>
              <tr><Td>標題</Td><Td mono>text-body-lg font-medium truncate</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>動畫</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>階段</Th><Th>幾何</Th><Th>時長 / 曲線(motion token)</Th></tr></thead>
            <tbody>
              <tr><Td>進場</Td><Td mono>fade-in-0 + zoom-in-95(從中心淡入 + 輕微縮放,不位移)</Td><Td mono>--motion-duration-surface / --motion-easing-enter</Td></tr>
              <tr><Td>離場</Td><Td mono>fade-out-0 + zoom-out-95</Td><Td mono>--motion-duration-surface / --motion-easing-exit</Td></tr>
              <tr><Td>切換寬度</Td><Td mono>max-width，從中央向兩側伸縮</Td><Td mono>--motion-duration-surface (250ms) / --motion-easing-standard</Td></tr>
              <tr><Td>減少動態</Td><Td>直接切換，不播放動畫</Td><Td>—</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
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
      {/* 原本一整段 whitespace-pre-line 字串(反引號原樣顯示、開頭「詳 dialog.spec.md」是內部代號)→ 改成真的段落與清單;段落之間 tight(同一段文字流) */}
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p>保留 <code>DialogTitle</code>，即使畫面不顯示標題，也要用 <code>VisuallyHidden</code> 讓螢幕報讀器讀得到。</p>
        <ul className="list-disc pl-5">
          <li><code>role="dialog"</code> 透過 <code>aria-labelledby</code> 指向標題。確認刪除時，用 <code>aria-describedby</code> 連到後果說明。</li>
          <li>開啟時，Radix 將背景設為 <code>aria-hidden</code>，Tab 只在對話框內循環。</li>
          <li>Esc 每次關閉一層。關閉後焦點回到開啟者。</li>
        </ul>
      </div>
    </div>
  ),
}
