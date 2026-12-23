// @anatomy-rationale: 複查 2026-12-23
//   Inspector N/A — size 為自由 number prop,互動決策點少(僅 value / size /
//     affix);每個 prop 的效果在 Overview 的表,放進儲存格與整頁的樣子在展示。
//   ColorMatrix N/A — arc 預設固定 text-info;consumer 傳 className="text-current"
//     才繼承 host(如 Button loading),無 own variant × state 色彩;不會隨狀態變色
//     (完成 / 失敗由 consumer swap 整個元件,見 spec「不設 status prop」)。
//   SizeMatrix N/A — size 為自由 number,Button / Input 等 consumer 內部依規
//     則程式化縮放(field iconSize);各處用幾 px 在 Overview 的 size 那一列。
//   StateBehavior N/A — 無 hover / focus / active 狀態(載入中是唯一狀態)。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CircularProgress } from './circular-progress'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { DocTable, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

/**
 * CircularProgress 是整個設計系統「圓形進度」的單一來源——同時支援兩種模式:
 * 不傳 value 時是旋轉的載入動畫(indeterminate),傳了 value 時是固定弧長的
 * 進度圈(determinate,有底圈 + 進度弧)。
 *
 * 這頁只放兩個範例:元件總覽、無障礙。按鈕與欄位裡的載入各看 Button、Select 的展示。
 * 沒有另外做尺寸對照、顏色對照、互動狀態等示範,原因是:
 * - 尺寸是自由數值(非 sm/md/lg 階),由 Button / Input 等容器內部依規則自動縮放,
 *   範例裡直接示範比列舉一堆尺寸更實用。
 * - 顏色不隨狀態變色,預設固定 text-info(傳 text-current 才繼承容器文字色),沒有需要對照的色彩組合。
 * - 元件本身沒有 hover / focus / active 等互動狀態,唯一會變的是進度值本身。
 */

const meta: Meta = {
  title: 'Design System/Components/CircularProgress/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="圓弧與軌道"
        description={<>軌道使用 <code>--secondary</code>，圓弧使用 <code>currentColor</code>，預設為 <code>text-info</code>。線寬為 <code>Math.max(2, Math.round(size / 10))</code>。</>}
      >
        <CircularProgress value={60} aria-label="報表下載進度" />
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable>
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['value', 'number (0-100)', '—', '有值時圓弧顯示完成比例，省略時四分之一圓弧旋轉'],
                ['size', 'number', '24', '直徑，以像素計。儲存格與 sm、md 欄位用 16，lg 欄位用 20，整頁等待用 48'],
                ['label', 'string', '—', '右側文字繼承外層字級，顏色為 text-fg-muted'],
                ['affix', "'value' | ReactNode", '—', '有進度值時，右側可顯示百分比或自訂內容'],
                ['className', 'string', '—', '使用 text-current 繼承外層文字顏色'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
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
    <ExampleSection title="無障礙設計" paragraph>
      <TutorialList>
        <li>有 value 時，使用 <code>role="progressbar"</code>，提供 aria-valuenow、aria-valuemin（0）及 aria-valuemax（100）。請替工作命名。</li>
        <li>沒有 value 時，有 aria-label 或 label 就使用 <code>role="status"</code>，優先採用 aria-label。兩者都省略時，元件會加上 aria-hidden，由外層傳達忙碌狀態。</li>
        <li>圓環不取得焦點。偏好減少動態效果時，旋轉由每圈 1 秒放慢至 3 秒，已知進度的 300ms 過渡動畫則會取消。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
