// @story-baseline: packages/design-system/src/components/DataTable/data-table.anatomy.stories.tsx#AlignmentRule
// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @anatomy-rationale:
//   StateBehavior represented as OrientationBehavior — ScrollArea 是 OS chrome
//     類功能性 primitive,thumb 唯一狀態(default / hover)已於 ColorMatrix 展示。
//     真正的行為差異是 orientation(vertical / horizontal / both)與 type(hover /
//     scroll / always / auto)顯示時機,由 OrientationBehavior(5.)涵蓋。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ScrollArea, ScrollBar } from './scroll-area'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { STRIPE_PRODUCTS, PRODUCT_COLUMNS } from '@/design-system/stories-helpers/data/stripe-products'

const meta: Meta = {
  title: 'Design System/Components/ScrollArea/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 真實 Notion sidebar 頁面清單 — 垂直捲動 preview 內容(對齊展示頁 NOTION_NAV)
const NOTION_PAGES = [
  '新手入門', '每日日誌', '閱讀清單', '食譜', '週末小專案',
  '2026 日本旅行', '工程知識庫', '設計系統規格', '會議記錄',
  'Q2 產品路線圖', '事故檢討', '新人到職文件', '產品手冊',
  '品牌規範', '客戶訪談', '競品分析', '媒體資料包',
  '招募進度',
]

const PreviewList = () => (
  <div className="p-2">
    {NOTION_PAGES.map(page => (
      <div key={page} className="px-3 py-2 text-caption border-b border-divider last:border-b-0">
        {page}
      </div>
    ))}
  </div>
)

// 寬欄位商品表 — 水平捲動 demo 內容,消費真 DataTable(per data-table.spec.md「簡單展示也用 DataTable」;
// 對齊展示頁 HorizontalProductTable 同模式)。maxHeight="none" + min-w-max:DataTable 無高度約束、不啟內部捲軸,
// 捲動完全由外層 ScrollArea own。資料與欄位 = stories-helpers 共用的那一份。

const WideTable = () => (
  <div className="min-w-max">
    <DataTable columns={PRODUCT_COLUMNS} data={STRIPE_PRODUCTS} getRowId={(p) => p.sku} maxHeight="none" bordered={false} />
  </div>
)

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <div>
        <H3>捲動區 ScrollArea</H3>
        <Desc>外層決定可用尺寸，內容在內層捲動。捲軸疊在內容上方，不會改變欄寬。</Desc>
        {/* doc-table:規格說明對照(說明文字非業務資料)— raw table 為 anatomy doc-table 慣例,不消費 DataTable */}
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['className', 'string', '—', '設定外框尺寸與樣式。內容的內距放在捲動區裡。'],
                ['children', 'ReactNode', '—', '要捲動的內容，以及選用的水平捲軸。'],
                ['type', 'auto | always | scroll | hover', 'hover', '控制捲軸何時顯示。'],
                ['dir', 'ltr', 'ltr', '支援由左至右的排列。'],
                ['scrollHideDelay', 'number', '600', 'hover 和 scroll 模式下，隱藏前等待的毫秒數。'],
                ['fillX', 'boolean', '未開啟', '讓內容符合可視區寬度，適用於垂直捲動的多欄版面。'],
                ['fillY', 'boolean', '未開啟', '內容短時至少撐滿可視高度。需要水平捲動時，fillX 和 fillY 都不要開。'],
                ['viewportTabIndex', '0 | -1 | null', '依溢出情況', '控制鍵盤能否聚焦在可視區。'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>捲軸 ScrollBar</H3>
        {/* doc-table:規格說明對照(說明文字非業務資料)— raw table 為 anatomy doc-table 慣例,不消費 DataTable */}
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['orientation', "'vertical' | 'horizontal'", "'vertical'", '捲軸方向'],
                ['className',   'string',                    '—',          '套用到捲軸的樣式。'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ExampleStack>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => (
    <div>
      <H3>捲軸與滑塊</H3>
      <Desc>將指標移入清單，試著拖曳右側滑塊。滑塊會立刻變深，清單文字維持原位。</Desc>
      <div className="flex flex-wrap items-start gap-[var(--layout-space-loose)]">
        <ScrollArea className="h-[200px] w-[320px] max-w-full border border-border rounded-md bg-surface">
          <PreviewList />
        </ScrollArea>
        <table className="text-caption border-collapse">
          <thead><tr><Th>部位</Th><Th>樣式</Th></tr></thead>
          <tbody>
            <tr><Td>可視區</Td><Td mono>flex-1 min-h-0 w-full rounded-[inherit]</Td></tr>
            <tr><Td>垂直捲軸</Td><Td mono>w-2.5 border-l border-l-transparent p-[1px]</Td></tr>
            <tr><Td>滑塊</Td><Td mono>rounded-full</Td></tr>
            <tr><Td>鍵盤焦點</Td><Td mono>focus-visible:focus-ring-inset</Td></tr>
          </tbody>
        </table>
      </div>
    </div>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div>
      <H3>軌道與滑塊顏色</H3>
      <Desc>軌道保持透明。只有指標移到滑塊上時，滑塊才會加深。</Desc>
      <div className="overflow-x-auto">
        {/* doc-table:規格說明對照(說明文字非業務資料)— raw table 為 anatomy doc-table 慣例,不消費 DataTable */}
        <table className="border-collapse">
          <thead><tr><Th>元素</Th><Th>預設</Th><Th>指標移入</Th></tr></thead>
          <tbody>
            <tr>
              <Td>軌道</Td>
              <Td><TokenCell token="transparent" display="transparent" /></Td>
              <Td><TokenCell token="transparent" display="transparent" /></Td>
            </tr>
            <tr>
              <Td>滑塊</Td>
              <Td><TokenCell token="--scrollbar-thumb" /></Td>
              <Td><TokenCell token="--scrollbar-thumb-hover" /></Td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div>
      <H3>捲軸尺寸</H3>
      <Desc>兩個方向的捲軸厚度都固定為 10px，不隨內容字級或頁面密度改變。</Desc>
      <div className="overflow-x-auto">
        <table className="text-caption border-collapse">
          <thead><tr><Th>部位</Th><Th>尺寸</Th><Th>樣式</Th></tr></thead>
          <tbody>
            <tr><Td>垂直捲軸</Td><Td>寬 10px</Td><Td mono>w-2.5</Td></tr>
            <tr><Td>水平捲軸</Td><Td>高 10px</Td><Td mono>h-2.5</Td></tr>
            <tr><Td>滑塊與軌道邊緣的內距</Td><Td>1px</Td><Td mono>p-[1px]</Td></tr>
            <tr><Td>滑塊端點</Td><Td>全圓角</Td><Td mono>rounded-full</Td></tr>
          </tbody>
        </table>
      </div>
    </div>
  ),
}

export const OrientationBehavior: Story = {
  name: '方向行為',
  render: () => (
    <ExampleStack>
      <div>
        <H3>同一個區域內雙向捲動</H3>
        <Desc>ScrollArea 內建垂直捲軸。加入 <code>&lt;ScrollBar orientation="horizontal" /&gt;</code> 可左右捲動，再限制高度即可上下捲動。</Desc>
        <ScrollArea className="h-[220px] w-[460px] border border-border rounded-md bg-surface">
          <WideTable />
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>捲軸顯示時機</H3>
        <table className="text-caption border-collapse">
          <thead><tr><Th>type</Th><Th>顯示條件</Th></tr></thead>
          <tbody>
            <tr><Td mono>hover（預設）</Td><Td>內容溢出且指標在區域內。只用鍵盤捲動時不會浮出。</Td></tr>
            <tr><Td mono>scroll</Td><Td>捲動時出現，停止後延遲隱藏。</Td></tr>
            <tr><Td mono>always</Td><Td>持續顯示軌道。</Td></tr>
            <tr><Td mono>auto</Td><Td>只要內容溢出就顯示。</Td></tr>
          </tbody>
        </table>
      </div>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      {/* 標題 → 一段文字 = tight(純文字的內容之間是 tight,A4;原本寫死 mb-2 = 8、不跟密度) */}
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <p>任一方向溢出超過 1px 時，可視區預設加入 Tab 順序。聚焦後會出現向內 2px 的焦點框，可用方向鍵、Page Up、Page Down、Home 和 End 捲動。滑塊不另占一個焦點，滑鼠可拖曳滑塊或點選軌道。</p>
      <p>若內容已有鍵盤導覽，可用 <code>viewportTabIndex=&#123;-1&#125;</code> 略過可視區。由外層複合元件管理焦點時，可用 <code>null</code> 省略此屬性。具名區域應在對應的語意容器提供 <code>aria-label</code>。</p>
    </div>
  ),
}
