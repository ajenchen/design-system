// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale: 複查 2026-12-23
//   StateBehavior N/A — 只有連結與省略按鈕會變色,五種狀態的顏色在 ColorMatrix,Tab 停在哪裡在 Accessibility,收合在 Inspector。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { House } from 'lucide-react'
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from './breadcrumb'
import { DocTable, DocText, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { SurfaceHeader } from '@/design-system/patterns/overlay-surface/overlay-surface'

type InspectorArgs = {
  size: 'sm' | 'md' | 'lg'
  showHomeIcon: boolean
  pathLength: 3 | 4 | 5 | 6 | 7
  maxItems: number
  itemsBeforeCollapse: number
  itemsAfterCollapse: number
}

const meta: Meta = {
  title: 'Design System/Components/Breadcrumb/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj
type InspectorStory = StoryObj<InspectorArgs>

const PARTS: readonly (readonly [part: React.ReactNode, note: React.ReactNode])[] = [
  [<code>BreadcrumbLink</code>, <>可點擊的上層與中層，輸出 <code>{'<a>'}</code>。沒有 href 時只顯示文字，輸出 <code>{'<span>'}</code>。</>],
  [<code>BreadcrumbSeparator</code>, <>分隔箭頭，輸出 <code>{'<li role="presentation">'}</code>。</>],
  [<code>BreadcrumbEllipsis</code>, <>中間層過多時出現的省略按鈕，輸出 <code>{'<button type="button">'}</code>。</>],
  [<code>BreadcrumbPage</code>, <>目前頁面，固定在最後，不可點擊，輸出 <code>{'<span role="link" aria-disabled="true" aria-current="page">'}</code>。</>],
  [<code>Breadcrumb</code>, <>最外層的導覽區，輸出 <code>{'<nav aria-label="麵包屑">'}</code>。</>],
  [<code>BreadcrumbList</code>, <>排成一列的清單，輸出 <code>{'<ol>'}</code>。</>],
  [<code>BreadcrumbItem</code>, <>每一層包一個，輸出 <code>{'<li>'}</code>。</>],
]

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleSection title="部位" description={<>上層用連結，末項顯示目前頁面。可傳入 <code>items</code> 陣列，或逐項組合下列元件。畫面見<StoryLink kind="Design System/Components/Breadcrumb/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>。</>}>
      <DocTable>
        <thead><tr><Th>元件</Th><Th>說明</Th></tr></thead>
        <tbody>
          {PARTS.map(([part, note], index) => <tr key={index}><Td className="whitespace-nowrap">{part}</Td><Td>{note}</Td></tr>)}
        </tbody>
      </DocTable>
    </ExampleSection>
  ),
}

export const Inspector: InspectorStory = {
  name: '元件檢閱器',
  args: {
    size: 'md',
    showHomeIcon: true,
    pathLength: 5,
    maxItems: 4,
    itemsBeforeCollapse: 1,
    itemsAfterCollapse: 1,
  },
  argTypes: {
    size: {
      control: 'radio',
      options: ['sm', 'md', 'lg'],
      description: '配合頁面標題大小選用。',
    },
    showHomeIcon: {
      control: 'boolean',
      description: '是否顯示首頁圖示。',
    },
    pathLength: {
      control: { type: 'radio' },
      options: [3, 4, 5, 6, 7],
      description: '總層數含首頁和目前頁面。',
    },
    maxItems: {
      control: { type: 'range', min: 2, max: 8, step: 1 },
      description: '超過這個層數就收合中段，預設為 4。',
    },
    itemsBeforeCollapse: {
      control: { type: 'range', min: 0, max: 3, step: 1 },
      description: '保留開頭幾層，預設一層。',
    },
    itemsAfterCollapse: {
      control: { type: 'range', min: 1, max: 3, step: 1 },
      description: '保留末尾幾層，至少保留目前頁面。',
    },
  },
  render: (args) => {
    // Inspector 用 BreadcrumbList items API(declarative mode)1:1 暴露 public props。
    const labels = ['首頁', '專案', 'Q1 行銷活動', '電子報', '圖檔資產', '縮圖', '主視覺.png']
    const items = labels.slice(0, args.pathLength).map((label, i) => {
      const isLast = i === args.pathLength - 1
      return {
        label,
        href: isLast ? undefined : '#', // 末位無 href → 自動 BreadcrumbPage(per spec.md Title-breadcrumb-end SSOT)
        startIcon: i === 0 && args.showHomeIcon ? House : undefined,
      }
    })
    return (
      <ExampleSection title="元件檢閱器" description={<>超過 <code>maxItems</code>（預設四層）就收起中段，預設頭尾各留一層。點省略按鈕，看選單收進了哪些項目。</>}>
        <Breadcrumb>
          <BreadcrumbList
            size={args.size}
            items={items}
            maxItems={args.maxItems}
            itemsBeforeCollapse={args.itemsBeforeCollapse}
            itemsAfterCollapse={args.itemsAfterCollapse}
          />
        </Breadcrumb>
      </ExampleSection>
    )
  },
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="節點類型 × 狀態色彩對照" description="目前頁面用較深的文字，不額外加粗。滑過上層連結會變成主色，滑過省略按鈕則顯示中性底色。">
        <DocTable>
            <thead>
              <tr>
                <Th>節點類型</Th>
                <Th>default</Th>
                <Th>hover</Th>
                <Th>focus</Th>
                <Th>aria</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>BreadcrumbLink(ancestor)</Td>
                <Td><TokenCell token="--fg-secondary" /></Td>
                <Td><TokenCell token="--primary-hover" /></Td>
                <Td mono>:focus-visible(全域規則,無 class)</Td>
                <Td>—</Td>
              </tr>
              <tr>
                <Td mono>BreadcrumbPage(current)</Td>
                <Td><TokenCell token="--foreground" /></Td>
                <Td>—(non-interactive)</Td>
                <Td>—</Td>
                <Td mono>aria-current="page"</Td>
              </tr>
              <tr>
                <Td mono>BreadcrumbSeparator</Td>
                <Td><TokenCell token="--fg-muted" /></Td>
                <Td>—(decoration)</Td>
                <Td>—</Td>
                <Td mono>role="presentation"</Td>
              </tr>
              <tr>
                <Td mono>BreadcrumbEllipsis</Td>
                <Td><TokenCell token="--fg-muted" /></Td>
                <Td><TokenCell token="--fg-secondary" /> + neutral hover bg</Td>
                <Td mono>:focus-visible(全域規則,無 class)</Td>
                <Td mono>aria-label="顯示折疊路徑"</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

    </ExampleStack>
  ),
}

function NewsletterPath({ size }: { size: 'sm' | 'md' | 'lg' }) {
  return (
    <Breadcrumb>
      <BreadcrumbList size={size}>
        <BreadcrumbItem><BreadcrumbLink href="#">專案</BreadcrumbLink></BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem><BreadcrumbLink href="#">Q1 行銷活動</BreadcrumbLink></BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem><BreadcrumbPage>電子報設計</BreadcrumbPage></BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

// 三種大小各配它的標題。末位與標題同字(breadcrumb.spec.md「Title-breadcrumb-end 同步」);麵包屑 → 標題 = tight(layoutSpace.spec.md 規則 3)。
// sm 住對話框 / 側板的標題列:用它們共用的 SurfaceHeader,標題字照容器自己的 16(header-canonical.spec.md「5. Title typography」)。
export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="與頁面標題配對">
        <DocTable>
            <thead><tr><Th>Size</Th><Th>字體 Token</Th><Th>Separator icon</Th><Th>配對 title</Th><Th>使用場景</Th></tr></thead>
            <tbody>
              <tr><Td mono>sm</Td><Td mono>text-body(14px)</Td><Td mono>16px</Td><Td>照容器自己的(Dialog / Sheet 16px)</Td><Td>Dialog / panel / drawer header</Td></tr>
              <tr><Td mono>md ★default</Td><Td mono>text-body(14px)</Td><Td mono>16px</Td><Td>頁首裡另外有標題時 16px。內容區的大標題 24px（text-h3）</Td><Td>頁首裡,或內容區大標題上方</Td></tr>
              <tr><Td mono>lg</Td><Td mono>text-body-lg(16px)</Td><Td mono>20px</Td><Td mono>text-h2(32px)</Td><Td>Detail page hero / landing</Td></tr>
            </tbody>
          </DocTable>
        <div className="flex flex-col gap-[var(--layout-space-loose)]">
          {(['sm', 'md', 'lg'] as const).map(size => (
            <ExampleGroup key={size}>
              <SpecLabel as="div" mono>size="{size}"</SpecLabel>
              {size === 'sm' ? (
                <div className="max-w-md rounded-t-md border border-b-0 border-border bg-surface-raised">
                  <SurfaceHeader>
                    <div className="flex min-w-0 flex-col gap-[var(--layout-space-tight)]">
                      <NewsletterPath size="sm" />
                      <h4 className="text-body-lg font-medium text-foreground">電子報設計</h4>
                    </div>
                  </SurfaceHeader>
                </div>
              ) : (
                <div className="flex flex-col gap-[var(--layout-space-tight)] rounded-md border border-border bg-canvas px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
                  <NewsletterPath size={size} />
                  {size === 'md' ? <h3 className="text-h3 text-foreground">電子報設計</h3> : <h2 className="text-h2 text-foreground">電子報設計</h2>}
                </div>
              )}
            </ExampleGroup>
          ))}
        </div>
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
      <DocText>
        導覽區的預設名稱是「麵包屑」。末項帶有 <code>aria-current="page"</code>，分隔符號會從讀屏內容中略過。
      </DocText>
      <DocText><strong>鍵盤</strong>:</DocText>
      <TutorialList>
        <li>按 Tab 依序聚焦上層連結與省略按鈕，焦點框向外延伸 2px。沒有連結的層級只顯示文字，Tab 會跳過。</li>
        <li>按 Enter 前往連結或開啟選單，按 Esc 關閉選單。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
