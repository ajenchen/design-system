import type { Meta, StoryObj } from '@storybook/react-vite'
import { CircleFadingCheck } from 'lucide-react'
import { DescriptionList, DescriptionItem } from './description-list'
import { Separator } from '@/design-system/components/Separator/separator'
import { Tag } from '@/design-system/components/Tag/tag'
import { MultiPersonDisplay, PersonDisplay } from '@/design-system/components/PeoplePicker/person-display'
import { SAMPLE_PEOPLE, samplePersonData } from '@/design-system/stories-helpers/scene/person-card'

const meta: Meta<typeof DescriptionList> = {
  title: 'Design System/Components/DescriptionList/展示',
  component: DescriptionList,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          '一份訂單、一位成員，甚至只有一組標籤與值，都可以用 DescriptionList 顯示。需要編輯時用 Field，要比較多筆同類資料時用 DataTable。',
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof DescriptionList>

// 每則都直接放 DescriptionList(外層只給寬度),不再包手刻的卡片外框 —— DS 沒有 Card 元件,
// description-list.spec.md 的使用範例也只有一層 <div>。
// description-list.spec.md「Section heading 模式」：同一筆訂單分成兩組，各有自己的標題與清單。
export const DetailPanel: Story = {
  name: '按用途分組的訂單詳情',
  parameters: {
    docs: { description: { story: '同一筆訂單分兩組，各有標題。查出貨看配送進度，對帳看付款紀錄。標題到清單的距離和列距相同，兩組之間隔一條線，線的上下比組內寬。' } },
  },
  render: () => (
    // 兩塊各有標題 → 區塊 ↔ 區塊 = 一條分隔線的位置、上下各 loose(layoutSpace.spec.md 規則 3「組 ↔ 組」;同 Separator 展示「在 DescriptionList 區塊之間」)
    <div className="flex max-w-xl flex-col gap-[var(--layout-space-loose)]">
      <section>
        <h3 className="text-h6 font-medium mb-[var(--layout-space-tight)]">配送進度</h3>
        <DescriptionList cols={2}>
          <DescriptionItem label="狀態">已出貨</DescriptionItem>
          <DescriptionItem label="配送方式">宅配</DescriptionItem>
          <DescriptionItem label="預計送達">2026-04-20</DescriptionItem>
          <DescriptionItem label="追蹤編號">FX-1234567890</DescriptionItem>
        </DescriptionList>
      </section>
      <Separator />
      <section>
        <h3 className="text-h6 font-medium mb-[var(--layout-space-tight)]">付款紀錄</h3>
        <DescriptionList cols={2}>
          <DescriptionItem label="狀態">已付款</DescriptionItem>
          <DescriptionItem label="付款方式">信用卡</DescriptionItem>
          <DescriptionItem label="付款時間">2026-04-18 10:35</DescriptionItem>
          <DescriptionItem label="實付金額">NT$ 1,280</DescriptionItem>
        </DescriptionList>
      </section>
    </div>
  ),
}

/* ── 工單詳情(horizontal:值以頭像 / 圖示 / Tag 開頭,仍與標籤第一行對齊)──────── */
// 值是人員(頭像 + 名字)、帶圖示與不帶圖示的 Tag、同一排的一組 Tag(Tag 之間 gap-1,tag.spec.md「圓角與間距」;換成多排的由量具自己插一列,不放進給讀者看的範例)、多人頭像、兩行的描述
// —— 標籤都對值的第一行(description-list.spec.md「標籤與值的對齊」)。
// `data-alignment-cell` 只給瀏覽器閘 scripts/gates/browser/description-item-first-line-invariant.mjs 找格子用,畫面上看不到;
// divided 走 args,閘用 `&args=divided:!false` 量不分隔的那一面(M5 疊加)。
export const TicketDetail: Story = {
  name: '工單詳情',
  parameters: { docs: { description: { story: '橫排時，標籤對齊內容的第一行。在 Controls 關閉分隔線，對照多行文字、頭像和標籤的起點。' } } },
  args: { divided: true },
  argTypes: { divided: { name: '分隔線', control: 'boolean' } },
  render: (args) => (
    <div className="max-w-md">
      <h3 className="text-h6 font-medium mb-[var(--layout-space-tight)]">SUP-1042 匯出報表回 500 錯誤</h3>
      <DescriptionList orientation="horizontal" divided={args.divided}>
        <DescriptionItem label="狀態" data-alignment-cell="tag-icon">
          <Tag color="blue" icon={CircleFadingCheck}>處理中</Tag>
        </DescriptionItem>
        <DescriptionItem label="優先級" data-alignment-cell="tag-plain">
          <Tag color="red">P1 緊急</Tag>
        </DescriptionItem>
        <DescriptionItem label="影響部門" data-alignment-cell="tag-row">
          {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md「圓角與間距」)(layoutSpace.spec.md「親疏 3 級」同範疇 spec-own) */}
          <div className="flex flex-wrap justify-end gap-1">
            <Tag>財務部</Tag>
            <Tag>業務部</Tag>
          </div>
        </DescriptionItem>
        <DescriptionItem label="標籤">
          {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md「圓角與間距」)(layoutSpace.spec.md「親疏 3 級」同範疇 spec-own) */}
          <div className="flex flex-wrap justify-end gap-1">
            {['匯出', '報表', '客戶回報'].map((label) => (
              <Tag key={label}>{label}</Tag>
            ))}
          </div>
        </DescriptionItem>
        <DescriptionItem label="負責人" data-alignment-cell="person">
          <PersonDisplay value={samplePersonData(SAMPLE_PEOPLE.alice)} />
        </DescriptionItem>
        <DescriptionItem label="關注者" data-alignment-cell="avatar-stack">
          <MultiPersonDisplay value={[samplePersonData(SAMPLE_PEOPLE.bob), samplePersonData(SAMPLE_PEOPLE.carol), samplePersonData(SAMPLE_PEOPLE.dave)]} />
        </DescriptionItem>
        <DescriptionItem label="建立者" data-alignment-cell="creator">
          <PersonDisplay value={samplePersonData(SAMPLE_PEOPLE.ben)} />
        </DescriptionItem>
        <DescriptionItem label="建立時間" data-alignment-cell="text">2026-12-16 09:42</DescriptionItem>
        <DescriptionItem label="問題描述" data-alignment-cell="two-line">
          匯出「十二月營收」報表超過 5 萬列時回 500 錯誤，5 萬列以下正常；客戶急著月底對帳。
        </DescriptionItem>
      </DescriptionList>
    </div>
  ),
}

/* ── 費用申請單(vertical 兩欄:值以頭像 / Tag 開頭,標籤到值仍是 2px)──────── */
// 值是人員(申請人)、多人頭像(簽核人)、帶圖示與不帶圖示的 Tag、金額、兩行的事由 —— 標籤 → 值的 2px 量到值第一行畫出來的東西的頂,
// 頭像比一行高時值往下推它的上溢出、那一行不撐高(description-list.spec.md「間距 › Vertical orientation」)。
// `data-alignment-cell` 只給瀏覽器閘 scripts/gates/browser/description-item-first-line-invariant.mjs 找格子用,畫面上看不到。
// 量測依據 description-item-first-line-invariant.mjs, avatar-anchor-box-inventory.json;讀者看「工單詳情」與「按用途分組的訂單詳情」
export const ExpenseApproval: Story = {
  name: '費用申請單',
  tags: ['test-only'],
  render: () => (
    <div className="max-w-xl">
      <h3 className="text-h6 font-medium mb-[var(--layout-space-tight)]">EXP-2612-0318 客戶拜訪差旅費</h3>
      <DescriptionList cols={2}>
        <DescriptionItem label="申請人" data-alignment-cell="person">
          <PersonDisplay value={samplePersonData(SAMPLE_PEOPLE.alice)} />
        </DescriptionItem>
        <DescriptionItem label="狀態" data-alignment-cell="tag-icon">
          <Tag color="blue" icon={CircleFadingCheck}>簽核中</Tag>
        </DescriptionItem>
        <DescriptionItem label="簽核人" data-alignment-cell="avatar-stack">
          <MultiPersonDisplay value={[samplePersonData(SAMPLE_PEOPLE.bob), samplePersonData(SAMPLE_PEOPLE.carol), samplePersonData(SAMPLE_PEOPLE.dave)]} />
        </DescriptionItem>
        <DescriptionItem label="費用類別" data-alignment-cell="tag-plain">
          <Tag>差旅</Tag>
        </DescriptionItem>
        <DescriptionItem label="申請金額" data-alignment-cell="text">NT$ 18,450</DescriptionItem>
        <DescriptionItem label="事由" data-alignment-cell="two-line">
          12/9–12/11 到台中拜訪三家經銷商談明年度合約，含高鐵來回、兩晚住宿與客戶餐敘。
        </DescriptionItem>
      </DescriptionList>
    </div>
  ),
}

// 量測依據 visual-assertions.json;讀者看「按用途分組的訂單詳情」與設計規格「元件檢閱器」。
// 放在檔尾:文件頁拿第一則當主範例,第一則若是測試專用就不會列出屬性表(.storybook/docs-page.tsx)
export const UserProfile: Story = {
  name: '使用者個資',
  tags: ['test-only'],
  render: () => (
    <div className="max-w-md">
      <DescriptionList cols={1}>
        <DescriptionItem label="姓名">Ada Chen</DescriptionItem>
        <DescriptionItem label="Email">ada.chen@example.com</DescriptionItem>
        <DescriptionItem label="職稱">設計工程師</DescriptionItem>
        <DescriptionItem label="時區">台北（UTC+8）</DescriptionItem>
      </DescriptionList>
    </div>
  ),
}
