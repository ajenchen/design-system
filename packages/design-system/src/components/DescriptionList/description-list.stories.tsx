import type { Meta, StoryObj } from '@storybook/react-vite'
import { CircleFadingCheck } from 'lucide-react'
import { DescriptionList, DescriptionItem } from './description-list'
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
/* ── User profile(Email / Role / Team)─────────────────────────────── */
export const UserProfile: Story = {
  name: '使用者個資',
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

/* ── Product spec(iPhone 規格對照風格)─────────────────────────────── */
export const ProductSpec: Story = {
  name: '產品規格',
  render: () => (
    <div className="max-w-2xl">
      <DescriptionList cols={2}>
        <DescriptionItem label="螢幕尺寸">6.7 吋 OLED</DescriptionItem>
        <DescriptionItem label="處理器">八核心</DescriptionItem>
        <DescriptionItem label="儲存容量">256 GB</DescriptionItem>
        <DescriptionItem label="主相機">48MP 廣角 + 12MP 超廣角</DescriptionItem>
        <DescriptionItem label="電池續航">最長 29 小時影片播放</DescriptionItem>
        <DescriptionItem label="防水等級">IP68</DescriptionItem>
      </DescriptionList>
    </div>
  ),
}

/* ── 訂單明細(結帳頁:品項、運費、稅、總計)────────────────────────────────── */
export const OrderSummary: Story = {
  name: '訂單明細',
  render: () => (
    <div className="max-w-md">
      {/* title 到第一個 item 的間距 = item 之間間距(Gestalt proximity canonical,見 spec;對齊 Horizontal story)(來源:https://www.nngroup.com/articles/gestalt-proximity/) */}
      <h3 className="text-h6 font-medium mb-[var(--layout-space-tight)]">訂單摘要</h3>
      <DescriptionList orientation="horizontal" divided>
        <DescriptionItem label="商品">Pro 年費方案 × 5 人</DescriptionItem>
        <DescriptionItem label="小計">NT$ 12,000</DescriptionItem>
        <DescriptionItem label="首年八折">−NT$ 2,400</DescriptionItem>
        <DescriptionItem label="稅金（5%）">NT$ 480</DescriptionItem>
        <DescriptionItem label="付款方式">Visa 末四碼 4242</DescriptionItem>
        <DescriptionItem label="總金額">
          <span className="font-medium">NT$ 10,080</span>
        </DescriptionItem>
      </DescriptionList>
    </div>
  ),
}

// description-list.spec.md「Section heading 模式」：同一筆訂單分成兩組，各有自己的標題與清單。
export const DetailPanel: Story = {
  name: '按用途分組的訂單詳情',
  parameters: {
    docs: { description: { story: '客服查配送時先看第一組，核對款項時看第二組。標題到清單的距離和清單內的列距相同。' } },
  },
  render: () => (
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

/* ── Horizontal orientation(label 左 / value 右,divided=false)──────── */
export const Horizontal: Story = {
  name: '水平佈局',
  render: () => (
    <div className="max-w-md">
      {/* title 到第一個 item 的間距 = item 之間間距(Gestalt proximity canonical,見 spec)(來源:https://www.nngroup.com/articles/gestalt-proximity/) */}
      <h3 className="text-h6 font-medium mb-[var(--layout-space-tight)]">檔案資訊</h3>
      <DescriptionList orientation="horizontal">
        <DescriptionItem label="檔名">Q1-roadmap.pdf</DescriptionItem>
        <DescriptionItem label="類型">application/pdf</DescriptionItem>
        <DescriptionItem label="大小">2.4 MB</DescriptionItem>
        <DescriptionItem label="修改時間">2026-04-18</DescriptionItem>
      </DescriptionList>
    </div>
  ),
}

/* ── 工單詳情(horizontal:值以頭像 / 圖示 / Tag 開頭,仍與標籤第一行對齊)──────── */
// 值是人員(頭像 + 名字)、帶圖示與不帶圖示的 Tag、同一排兩個 Tag、換成多排的一組 Tag(Tag 之間 gap-1,tag.spec.md「圓角與間距」)、多人頭像、兩行的描述
// —— 標籤都對值的第一行(description-list.spec.md「標籤與值的對齊」)。
// `data-alignment-cell` 只給瀏覽器閘 scripts/gates/browser/description-item-first-line-invariant.mjs 找格子用,畫面上看不到;
// divided 走 args,閘用 `&args=divided:!false` 量不分隔的那一面(M5 疊加)。
export const TicketDetail: Story = {
  name: '工單詳情',
  args: { divided: true },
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
          {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md:234)(layoutSpace.spec.md:166 同範疇 spec-own) */}
          <div className="flex flex-wrap justify-end gap-1">
            <Tag>財務部</Tag>
            <Tag>業務部</Tag>
          </div>
        </DescriptionItem>
        <DescriptionItem label="標籤" data-alignment-cell="tag-wrap">
          {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md:234)(layoutSpace.spec.md:166 同範疇 spec-own) */}
          <div className="flex flex-wrap justify-end gap-1">
            {['匯出', '報表', '500 錯誤', '效能', '客戶回報', '月底結帳', '大量資料', '後端', '金流對帳', '排程任務'].map((label) => (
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
export const ExpenseApproval: Story = {
  name: '費用申請單',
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

// @story-history: HorizontalDivided retired 2026-05-17 per audit Dim 24/25 strict re-run —
//   違 story-rules.md L42「同 affordance 內 prop variations 用 Controls 不另開」。Horizontal orientation
//   已展示;divided 是單一 prop toggle,anatomy Inspector 已 expose Controls (L85-86)。
//   原本內容 archive 於 git history(若要看 divided 視覺,進 anatomy Inspector 開 divided=true)。
//   2026-06-12:刪除 zombie export _RETIRED_HorizontalDivided,對齊 DS-wide comment-only 退役慣例(deep-audit dim25)。
