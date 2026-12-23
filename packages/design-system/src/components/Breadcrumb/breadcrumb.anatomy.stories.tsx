// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { House } from 'lucide-react'
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
} from './breadcrumb'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { DocTable, DocText, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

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

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="結構" description={<>上層用連結，末項顯示目前頁面。可傳入 <code>items</code> 陣列，或逐項組合下列元件。</>}>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#">專案</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="#">Q1 行銷活動</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>電子報設計</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </ExampleSection>

      <ExampleSection title="結構元件">
        <DocTable>
            <thead><tr><Th>元件</Th><Th>作用</Th><Th>HTML</Th></tr></thead>
            <tbody>
              <tr><Td mono>Breadcrumb</Td><Td>外層 nav,aria-label="麵包屑"</Td><Td mono>&lt;nav&gt;</Td></tr>
              <tr><Td mono>BreadcrumbList</Td><Td>flex 容器</Td><Td mono>&lt;ol&gt;</Td></tr>
              <tr><Td mono>BreadcrumbItem</Td><Td>單一層級</Td><Td mono>&lt;li&gt;</Td></tr>
              <tr><Td mono>BreadcrumbLink</Td><Td>可點擊的上層 / 中層；沒有 href 時只顯示文字</Td><Td mono>&lt;a&gt;；沒有 href 為 &lt;span&gt;</Td></tr>
              <tr><Td mono>BreadcrumbPage</Td><Td>當前頁(最末項,不可點擊)</Td><Td mono>&lt;span role="link" aria-disabled="true" aria-current="page"&gt;</Td></tr>
              <tr><Td mono>BreadcrumbSeparator</Td><Td>ChevronRight 分隔符</Td><Td mono>&lt;li role="presentation"&gt;</Td></tr>
              <tr><Td mono>BreadcrumbEllipsis</Td><Td>中間層過多時可點擊展開的省略符</Td><Td mono>&lt;button type="button"&gt;</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Inspector: InspectorStory = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story: '調整路徑層數和收合門檻，檢查選單收進了哪些項目。',
      },
    },
  },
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
      <Breadcrumb>
        <BreadcrumbList
          size={args.size}
          items={items}
          maxItems={args.maxItems}
          itemsBeforeCollapse={args.itemsBeforeCollapse}
          itemsAfterCollapse={args.itemsAfterCollapse}
        />
      </Breadcrumb>
    )
  },
}

// @overlay-open-skip: 這一則看的是路徑列靜態與滑過的顏色;摺疊選單打開的樣子由 breadcrumb.stories.tsx 的 IntegrateRouterLinkAutoCollapse(play 打開選單)與 dropdown-menu.stories.tsx 的 OpenSnapshot 負責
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

      <ExampleSection title="視覺對照">
        <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
          <Breadcrumb>
            <BreadcrumbList size="md">
              <BreadcrumbItem>
                <BreadcrumbLink href="#">團隊空間</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="#">行銷 OKR Q2</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {/* ⋯ 點得開:列出被收起的中間層級(稽核 L029)。選單項照元件自己收合時的做法渲染成連結
                    (breadcrumb.tsx 自動收合的選單項 = `<a href>`、不攔點擊),目的地跟這一則其他節點一樣是 href="#" */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <BreadcrumbEllipsis />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem asChild>
                      <a href="#">成長行銷</a>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <a href="#">電子郵件</a>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="#">Email 再行銷</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>5 月電子報 A/B 測試</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="與頁面標題配對">
        <DocTable>
            <thead><tr><Th>Size</Th><Th>字體 Token</Th><Th>Separator icon</Th><Th>配對 title</Th><Th>使用場景</Th></tr></thead>
            <tbody>
              <tr><Td mono>sm</Td><Td mono>text-body(14px)</Td><Td mono>16px</Td><Td>照容器自己的(Dialog / Sheet 16px)</Td><Td>Dialog / panel / drawer header</Td></tr>
              <tr><Td mono>md ★default</Td><Td mono>text-body(14px)</Td><Td mono>16px</Td><Td>頁首裡 16px;內容區大標題 24px(text-h3)</Td><Td>頁首裡,或內容區大標題上方</Td></tr>
              <tr><Td mono>lg</Td><Td mono>text-body-lg(16px)</Td><Td mono>20px</Td><Td mono>text-h2(32px)</Td><Td>Detail page hero / landing</Td></tr>
            </tbody>
          </DocTable>
        <div className="flex flex-col gap-[var(--layout-space-loose)]">
          {(['sm', 'md', 'lg'] as const).map(size => (
            <ExampleGroup key={size} className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
              <SpecLabel as="div" mono>size="{size}"</SpecLabel>
              <Breadcrumb>
                <BreadcrumbList size={size}>
                  <BreadcrumbItem><BreadcrumbLink href="#">專案</BreadcrumbLink></BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem><BreadcrumbLink href="#">Q1 行銷活動</BreadcrumbLink></BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem><BreadcrumbPage>電子報設計</BreadcrumbPage></BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>
            </ExampleGroup>
          ))}
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleSection title="上層連結與目前頁面" description="滑過「團隊空間」或「設計系統」可看到連結變色。按 Tab 只會停在這兩個連結，略過目前的「元件規格」。">
      <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#">團隊空間</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="#">設計系統</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>元件規格</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
    </ExampleSection>
  ),
}

export const CollapseMatrix: Story = {
  name: '長路徑收合（Ellipsis）',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="自動收合條件"
        description={<>當層數超過 <code>maxItems</code>（預設 4），只保留首尾各一層。用 <code>itemsBeforeCollapse</code> 和 <code>itemsAfterCollapse</code> 調整兩端保留的層數。</>}
      >
        {/* 用 items 傳路徑,收合與 ⋯ 的選單由元件自己接(稽核 L029:原本手寫 ⋯ 沒接選單、點了沒反應;說明寫「最後兩層」與預設不符) */}
        <ExampleGroup>
          <Breadcrumb>
            <BreadcrumbList
              items={[
                { label: '首頁', href: '#' },
                { label: '專案', href: '#' },
                { label: 'Q1 行銷活動', href: '#' },
                { label: '電子報', href: '#' },
                { label: '設定' },
              ]}
            />
          </Breadcrumb>
          <DocText>
            可在<StoryLink kind="Design System/Components/Breadcrumb/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>調整層數。在<StoryLink kind="Design System/Components/Breadcrumb/展示" name="用路徑確認目前頁面">專案頁面</StoryLink>試著從選單跳回上層。
          </DocText>
        </ExampleGroup>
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
