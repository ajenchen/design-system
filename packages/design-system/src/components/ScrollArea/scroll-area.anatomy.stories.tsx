// @anatomy-rationale: (2026-12-23 複查)
//   SizeMatrix N/A — 捲軸只有一種厚度、沒有尺寸可選,10px 與內距寫在 Inspector 的說明與部位表。
//   StateBehavior N/A — 沒有可以切換的狀態:滑塊變深在 ColorMatrix,捲動方向與捲軸何時出現在 OrientationBehavior。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ScrollArea, ScrollBar } from './scroll-area'
import { DocTable, DocText, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/ScrollArea/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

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

// 匯入記錄:每行不換行、往右長,行數也超過高度 → 同一區上下左右都能捲(scroll-area.spec.md「何時用」寬內容:程式碼區塊等)。
// 不用表格示範:表格由 DataTable 自己捲,外面不套 ScrollArea。
const IMPORT_LOG = [
  '09:12:03  開始匯入 customers-2026-q2.csv，共 1,250 筆',
  '09:12:04  第 18 筆略過：電子郵件 lin.yating@example 格式不完整，請補上完整地址後重新匯入這一筆',
  '09:12:04  第 42 筆已更新：陳小明，聯絡時間由上午改為下午，地址維持不變',
  '09:12:05  第 97 筆略過：客戶編號 C-20418 重複，已保留 2026-03-12 建立的那一筆資料',
  '09:12:06  第 133 筆已新增：王俊傑，負責業務為黃怡君，來源為 2026 春季商展名單',
  '09:12:07  第 208 筆略過：統一編號只有七碼，請補上最後一碼後重新匯入這一筆',
  '09:12:08  第 251 筆已更新：張美真，會員等級由一般改為金卡，生效日為 2026-04-01',
  '09:12:09  第 366 筆已新增：林雅婷，負責業務為陳俊宇，來源為官網聯絡表單',
  '09:12:11  第 512 筆略過：產業欄位「軟體/服務」無法辨識，請改成系統清單裡的名稱',
  '09:12:14  第 804 筆已更新：李思妤，帳單週期由每月改為每季，下次請款日為 2026-07-01',
  '09:12:18  完成：新增 936 筆、更新 298 筆、略過 16 筆',
]

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="捲動區 ScrollArea" description="外層決定可用尺寸，內容在內層捲動。捲軸疊在內容上方，不會改變欄寬。">
        {/* doc-table:規格說明對照(說明文字非業務資料)— raw table 為 anatomy doc-table 慣例,不消費 DataTable */}
        <DocTable aria-label="ScrollArea 屬性表">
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
                ['aria-label / aria-labelledby', 'string', '—', '捲動區的名稱，例如「留言列表」。內容放不下、可以捲動時才會生效。'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="捲軸 ScrollBar">
        {/* doc-table:規格說明對照(說明文字非業務資料)— raw table 為 anatomy doc-table 慣例,不消費 DataTable */}
        <DocTable aria-label="ScrollBar 屬性表">
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['orientation', "'vertical' | 'horizontal'", "'vertical'", '捲軸方向'],
                ['className',   'string',                    '—',          '套用到捲軸的樣式。'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="捲軸與滑塊" description="將指標移入清單，右側會浮出捲軸，文字不會被推開。可以拖曳滑塊，或按 Tab 聚焦後用方向鍵捲動。兩個方向的捲軸都固定 10px，不隨內容字級或頁面密度改變。">
      <div className="flex flex-wrap items-start gap-[var(--layout-space-loose)]">
        <ScrollArea className="h-[200px] w-[320px] max-w-full border border-border rounded-md bg-surface">
          <PreviewList />
        </ScrollArea>
        <DocTable>
          <thead><tr><Th>部位</Th><Th>尺寸</Th><Th>樣式</Th></tr></thead>
          <tbody>
            <tr><Td>可視區</Td><Td>填滿外框</Td><Td mono>flex-1 min-h-0 w-full rounded-[inherit]</Td></tr>
            <tr><Td>垂直捲軸</Td><Td>寬 10px</Td><Td mono>w-2.5 border-l border-l-transparent</Td></tr>
            <tr><Td>滑塊與軌道邊緣的內距</Td><Td>1px</Td><Td mono>p-[1px]</Td></tr>
            <tr><Td>滑塊端點</Td><Td>全圓角</Td><Td mono>rounded-full</Td></tr>
            <tr><Td>鍵盤焦點框</Td><Td>往內 2px</Td><Td mono>focus-visible:focus-ring-inset</Td></tr>
          </tbody>
        </DocTable>
      </div>
    </ExampleSection>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleSection title="軌道與滑塊顏色" description="軌道保持透明。只有指標移到滑塊上時，滑塊才會加深。">
      {/* doc-table:規格說明對照(說明文字非業務資料)— raw table 為 anatomy doc-table 慣例,不消費 DataTable */}
      <DocTable>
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
      </DocTable>
    </ExampleSection>
  ),
}

export const OrientationBehavior: Story = {
  name: '方向行為',
  render: () => (
    <ExampleStack>
      <ExampleSection title="同一個區域內雙向捲動" description={<>ScrollArea 內建垂直捲軸，限制高度即可上下捲動。內容不能換行時，例如記錄或程式碼，再加入 <code>&lt;ScrollBar orientation="horizontal" /&gt;</code> 就能左右捲動。</>}>
        <ScrollArea aria-label="匯入記錄" className="h-[180px] w-[460px] max-w-full border border-border rounded-md bg-surface">
          <pre className="m-0 w-max px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] font-mono text-body">{IMPORT_LOG.join('\n')}</pre>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      <ExampleSection title="捲軸顯示時機">
        <DocTable>
          <thead><tr><Th>type</Th><Th>顯示條件</Th></tr></thead>
          <tbody>
            <tr><Td mono>hover（預設）</Td><Td>內容溢出且指標在區域內。只用鍵盤捲動時不會浮出。</Td></tr>
            <tr><Td mono>scroll</Td><Td>捲動時出現，停止後延遲隱藏。</Td></tr>
            <tr><Td mono>always</Td><Td>持續顯示軌道。</Td></tr>
            <tr><Td mono>auto</Td><Td>只要內容溢出就顯示。</Td></tr>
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
      <DocText>任一方向溢出超過 1px 時，可視區預設加入 Tab 順序。聚焦後會出現向內 2px 的焦點框，可用方向鍵、Page Up、Page Down、Home 和 End 捲動。滑塊不另占一個焦點，滑鼠可拖曳滑塊或點選軌道。</DocText>
      <DocText>若內容已有鍵盤導覽，可用 <code>viewportTabIndex=&#123;-1&#125;</code> 略過可視區。由外層複合元件管理焦點時，可用 <code>null</code> 省略此屬性。有名稱的區域（例如「留言列表」）直接在 ScrollArea 設定 <code>aria-label</code>，可以捲動時會連同 <code>role="region"</code> 一起生效。</DocText>
    </ExampleSection>
  ),
}
