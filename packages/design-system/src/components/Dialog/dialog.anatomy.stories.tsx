// @anatomy-rationale: 見 dialog.spec.md「anatomy story 結構」。
//   Inspector N/A — 設計規格頁不放開得起來的對話框(登記簿 A32「dialog 的設計規格的範例給我拿掉」);可調的 props 列在元件總覽的 Props 速查,開起來的樣子在展示頁。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocTable, DocText, LivePx, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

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
    <ExampleStack>
      <ExampleSection
        title="結構說明"
        description={<>開啟<StoryLink kind="Design System/Components/Dialog/展示" name="長內容">成員名單</StoryLink>，對照標頭、主體與頁尾。主體太長時只捲動中間，標頭和頁尾留在原位。</>}
      >
        <DocTable>
            <thead><tr><Th>區塊</Th><Th>CSS</Th><Th>用途</Th></tr></thead>
            <tbody>
              <tr><Td mono>DialogHeader</Td><Td mono>border-b</Td><Td>左側顯示標題，右側放操作與關閉鈕。</Td></tr>
              <tr><Td mono>DialogBody</Td><Td mono>ScrollArea (flex-1 min-h-0)</Td><Td>主體獨立捲動。上下留白由 <code>data-layout-body="fill"</code> 按內容決定。</Td></tr>
              <tr><Td mono>DialogFooter</Td><Td mono>border-t</Td><Td>操作按鈕靠右。</Td></tr>
              <tr><Td mono>DialogPaneHeader</Td><Td mono>同 DialogHeader</Td><Td>單欄標頭含 DialogPaneTitle，可加右側操作（actions）或下方分頁（tabsSlot）。closable 的 × 只關閉該欄，onBack 在標題前加返回鈕。該欄只有標題、沒有操作或分頁時，也可以改用跟著內容捲動的文字標題。</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable>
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
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleSection title="顏色與外框">
      <DocTable>
        <thead><tr><Th>屬性</Th><Th>Token</Th></tr></thead>
        <tbody>
          <tr><Td>遮罩</Td><Td><TokenCell token="--overlay" display="bg-overlay" /></Td></tr>
          <tr><Td>背景</Td><Td><TokenCell token="--surface-raised" display="bg-surface-raised" /></Td></tr>
          <tr><Td>外邊框</Td><Td><TokenCell token="--border" display="border-border" /></Td></tr>
          <tr><Td>標頭與頁尾分隔線</Td><Td><TokenCell token="--divider" display="border-divider" /></Td></tr>
          <tr><Td>陰影</Td><Td mono>--elevation-200</Td></tr>
          <tr><Td>圓角</Td><Td mono>rounded-lg（8 px）</Td></tr>
          <tr><Td>標題</Td><Td mono>text-body-lg font-medium truncate</Td></tr>
        </tbody>
      </DocTable>
    </ExampleSection>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="寬度檔位"
        description={<><code>width</code> 是寬度上限，預設為 <code>md</code>。相同寬度下，左右內距隨密度改變，內容寬跟著變。下表是目前密度的數值。<StoryLink kind="Design System/Components/Dialog/展示" name="標頭內含分頁:專案設定">專案設定</StoryLink>切到「成員」時，會從 md 換成放得下整張表格的 xl。<StoryLink kind="Design System/Components/Dialog/展示" name="超大檔位:兩欄記錄詳情">兩欄任務詳情</StoryLink>也用 xl。內容放不下時加寬，避免水平捲動。</>}
      >
        <DocTable>
            <thead>
              <tr>
                <Th>檔位</Th>
                <Th>寬</Th>
                <Th>內容寬</Th>
                <Th>放什麼</Th>
              </tr>
            </thead>
            <tbody>
              <tr><Td mono>sm</Td><Td mono>400 px</Td><Td mono><LivePx length="calc(400px - 2px - 2 * var(--layout-space-loose))" /></Td><Td>單一決定或一個欄位，例如確認刪除或重新命名</Td></tr>
              <tr><Td mono>md（預設）</Td><Td mono>480 px</Td><Td mono><LivePx length="calc(480px - 2px - 2 * var(--layout-space-loose))" /></Td><Td>單欄表單、成員清單</Td></tr>
              <tr><Td mono>lg</Td><Td mono>640 px</Td><Td mono><LivePx length="calc(640px - 2px - 2 * var(--layout-space-loose))" /></Td><Td>整張表格、拖放上傳區或圖片預覽。只有幾筆的表格不自己捲動，跟著主體一起捲動</Td></tr>
              <tr><Td mono>xl</Td><Td mono>960 px</Td><Td mono><LivePx length="calc(960px - 2px - 2 * var(--layout-space-loose))" /></Td><Td>兩欄並排或 lg 放不下的表格</Td></tr>
            </tbody>
          </DocTable>
        <DocText>
          四邊各留 <code>--layout-space-viewport-inset</code>（48 px）。可用寬度以視窗或指定的 <code>portalContainer</code> 為準。容器窄於 496、576、736、1056 px 時，sm、md、lg、xl 分別開始內縮。再窄也是往內縮，四邊一直留 48 px。超過 xl 的內容優先考慮改用整頁或側板。
        </DocText>
      </ExampleSection>

      <ExampleSection title="間距" description="對話框的間距和按鈕大小都跟著頁面密度。下表是目前密度的數值。">
        <DocTable>
            <thead><tr><Th>區域</Th><Th>Token</Th><Th>數值</Th></tr></thead>
            <tbody>
              <tr><Td>標頭、主體和頁尾的左右內距</Td><Td mono>--layout-space-loose</Td><Td><LivePx length="--layout-space-loose" /></Td></tr>
              <tr><Td>標頭高度</Td><Td>標題一行，加上下內距</Td><Td><LivePx length="calc(24px + 2 * var(--layout-space-tight))" /></Td></tr>
              <tr><Td>標頭與頁尾的上下內距</Td><Td mono>--layout-space-tight</Td><Td><LivePx length="--layout-space-tight" /></Td></tr>
              <tr><Td>主體頂部與底部的預設留白</Td><Td mono>--layout-space-tight / --layout-space-bottom</Td><Td>頂部 <LivePx length="--layout-space-tight" />，底部 <LivePx length="--layout-space-bottom" /></Td></tr>
              <tr><Td>有框表格靠近的邊，或撐滿剩餘高度的多行輸入框下方</Td><Td mono>--layout-space-loose</Td><Td><LivePx length="--layout-space-loose" /></Td></tr>
              <tr><Td>自帶內距的無框清單四周</Td><Td mono>0</Td><Td>0 px，滑過的底色貼齊對話框左右邊</Td></tr>
              <tr><Td>底部為表格分頁列</Td><Td mono>--layout-space-tight</Td><Td><LivePx length="--layout-space-tight" /></Td></tr>
              <tr><Td>對話框到視窗四邊</Td><Td mono>--layout-space-viewport-inset</Td><Td>48 px</Td></tr>
              <tr><Td>頁尾按鈕間距</Td><Td mono>gap-2</Td><Td>8 px</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection title="關閉方式" description="點遮罩或按 Esc 等同返回。即使是刪除確認框，也不會執行刪除。">
        <DocTable>
            <thead>
              <tr>
                <Th>關閉方式</Th>
                <Th>預設行為</Th>
              </tr>
            </thead>
            <tbody>
              <tr><Td>右上角 ×(DialogHeader)</Td><Td>永遠可用</Td></tr>
              <tr><Td>Esc</Td><Td>每次關閉一層。改過的表單欄位先還原成原本的內容，再按一次才關閉對話框。</Td></tr>
              <tr><Td>點遮罩</Td><Td>關閉 = 返回</Td></tr>
              <tr><Td>表單改過還沒儲存</Td><Td>以上三種關法都先問要不要放棄修改。按 Esc 時先還原游標所在的那一欄，其他欄還有修改，再按才問。按「取消」，或只有一個短欄位時，直接關閉。由產品接上，見<StoryLink kind="Design System/Components/Dialog/展示" name="表單">建立專案</StoryLink>。</Td></tr>
              <tr><Td>程式關閉</Td><Td mono>setOpen(false)</Td></tr>
            </tbody>
          </DocTable>
        <DocText>載入中、沒有資料或操作失敗時，對話框照常打開，在內容裡說明。需要暫停操作時，停用裡面的按鈕或欄位。</DocText>
      </ExampleSection>

      <ExampleSection title="動畫">
        <DocTable>
            <thead><tr><Th>階段</Th><Th>幾何</Th><Th>時長 / 曲線(motion token)</Th></tr></thead>
            <tbody>
              <tr><Td>進場</Td><Td mono>fade-in-0 + zoom-in-95(從中心淡入 + 輕微縮放,不位移)</Td><Td mono>--motion-duration-surface / --motion-easing-enter</Td></tr>
              <tr><Td>離場</Td><Td mono>fade-out-0 + zoom-out-95</Td><Td mono>--motion-duration-surface / --motion-easing-exit</Td></tr>
              <tr><Td>切換寬度</Td><Td mono>max-width，從中央向兩側伸縮</Td><Td mono>--motion-duration-surface (250ms) / --motion-easing-standard</Td></tr>
              <tr><Td>減少動態</Td><Td>直接切換，不播放動畫</Td><Td>—</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleStack>
      <ExampleSection title="無障礙設計">
      {/* 原本一整段 whitespace-pre-line 字串(反引號原樣顯示、開頭「詳 dialog.spec.md」是內部代號)→ 改成真的段落與清單;段落之間 tight(同一段文字流) */}
      <DocText>保留 <code>DialogTitle</code>，即使畫面不顯示標題，也要用 <code>VisuallyHidden</code> 讓螢幕報讀器讀得到。</DocText>
      <TutorialList>
        <li><code>role="dialog"</code> 透過 <code>aria-labelledby</code> 指向標題。確認刪除時，用 <code>aria-describedby</code> 連到後果說明。</li>
        <li>開啟時背景設為 <code>aria-hidden</code>，螢幕報讀器不會讀到背景。</li>
      </TutorialList>
      </ExampleSection>

      <ExampleSection title="焦點移動">
        <DocTable>
            <thead><tr><Th>階段</Th><Th>行為</Th></tr></thead>
            <tbody>
              <tr><Td>開啟</Td><Td>先找主體中看得到的第一個可填欄位，沒有才找第一個可用按鈕；略過停用項、關閉鈕和說明圖示。都找不到就移到頁尾第一個可用按鈕，再退到說明圖示、對話框本身。可用 <code>onOpenAutoFocus</code> 指定起點。</Td></tr>
              <tr><Td>Tab / Shift+Tab</Td><Td>在對話框內向前或向後循環。</Td></tr>
              <tr><Td>關閉</Td><Td>焦點回到原本開啟對話框的元素。</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}
