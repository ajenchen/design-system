// @principles-rationale: Merged WhenNotToUse + CircularVsSkeletonRule into a single
// `UsageGuidance` story (3 sections — 何時用 / 何時不用 / vs 近親) per 2026-04-26 user
// mandate. IndeterminateVsDeterminateRule / ConsumptionScenarioRule / SizeMatchContextRule
// kept as separate principles.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Mail, Check } from 'lucide-react'
import { CircularProgress } from './circular-progress'
import { Button } from '@/design-system/components/Button/button'
import { Input } from '@/design-system/components/Input/input'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

import { ItemContent, ItemPrefix, ROW_TEXT_PADDING } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { cn } from '@/lib/utils'

const meta: Meta = {
  title: 'Design System/Components/CircularProgress/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>按鈕送出、搜尋欄查詢或單格資料更新時，在原位置顯示進度，讓人知道哪個動作仍在進行。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialRule title="清單一起載入時，只顯示一次進度" note="如果整份清單都在等同一個回應，用一個指示器就夠了。">
          {/* 一串同質的載入列(語意清單 ul / li;列距 8px 由 micro 分類器認得的清單結構擁有) */}
          <ul aria-label="載入中的項目" className="flex flex-col gap-2 w-72">
            {['本月訂單', '上月訂單'].map((label, i) => (
              // @layout-space-magic-ok: 列內 旋轉指示 ↔ 文字 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值);左右 16 = item-anatomy.spec.md「頁面列表」padding-x(每列自己有框、外面的 ul 沒有左右留白;2026-12-12 前借欄位的 --field-px 12,BL-456),上下 = item-anatomy.tsx ROW_TEXT_PADDING(item-anatomy.spec.md「列的上下留白」);指示照同檔「Prefix 垂直對齊」包進 ItemPrefix
              <li key={i} className={cn('flex items-start gap-2 border border-border rounded-md px-4', ROW_TEXT_PADDING.reading.md)}>
                {/* size=16 = field-inline canonical;此例為反例(不該多個一起轉)。 */}
                <ItemPrefix>
                  <CircularProgress size={16} aria-label="載入中" />
                </ItemPrefix>
                <ItemContent label={label} labelClassName="text-fg-muted" />
              </li>
            ))}
          </ul>
          <ExampleCaption warn>每列都在轉，讓人以為各列在分開載入。</ExampleCaption>
        </TutorialRule>
        <TutorialRule title="完成後換成結果" note="滿圈和接近完成的圓弧很難區分。工作結束後，直接顯示內容或完成標記。">
          {/* 兩組「範例在上、說明在下」並排:靠下對齊,兩則說明才在同一條線(範例高度不同:圓環 24px、Check + 文字一行;
              2026-10-20 前 items-center → 兩則說明差 1.5px,同 HoverCard 原則「判斷法」那一列,獨立驗證 OV-13 同族) */}
          <div className="flex items-end gap-[var(--layout-space-loose)]">
            <ExampleGroup align="center">
              <CircularProgress value={100} size={24} aria-label="進度 100%（穩態誤用）" />
              <ExampleCaption warn>穩態停留 100%，難辨是否結束</ExampleCaption>
            </ExampleGroup>
            <ExampleGroup align="center">
              {/* @layout-space-magic-ok: 完成態 圖示 ↔ 文字 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
              <div className="inline-flex items-center gap-2 text-success">
                <Check size={16} aria-hidden />
                <span className="text-body">已完成</span>
              </div>
              <ExampleCaption>Swap 為 Check icon，標明已完成</ExampleCaption>
            </ExampleGroup>
          </div>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <p>已知清單或卡片的版面時，用 Skeleton 預留空間。要讓人讀取整批工作的完成比例，用 ProgressBar。</p>
      </UsageSection>
    </TutorialPage>
  ),
}

export const IndeterminateVsDeterminateRule: Story = {
  name: '能算出完成比例嗎',
  render: () => (
    <TutorialPage>
      <TutorialRule title="有總量才顯示百分比" note="等待銀行回覆時無法預估進度。檔案下載有總大小與已下載量，才算得出比例。">
        <CircularProgress label="等待銀行驗證" />
        <CircularProgress value={65} affix="value" label="下載對帳單" />
      </TutorialRule>
    </TutorialPage>
  ),
}

export const ConsumptionScenarioRule: Story = {
  name: '等候時還能做什麼',
  render: () => (
    <TutorialPage>
      <TutorialRule title="送出後避免重複操作" note="送出訂單後，讓按鈕顯示處理狀態，避免使用者重複送出。">
        <Button variant="primary" loading>送出訂單</Button>
      </TutorialRule>
      <TutorialRule title="等待驗證時仍可修改" note="電子郵件驗證期間，讓使用者直接修正地址。">
        <Input
          startIcon={Mail}
          loading
          defaultValue="lin.yating@acme.com"
          placeholder="name@company.com"
          aria-label="Email"
          width={288}
        />
      </TutorialRule>
    </TutorialPage>
  ),
}

export const SizeMatchContextRule: Story = {
  name: '尺寸對應使用情境',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>按鈕與欄位使用內建載入狀態，指示器會配合原本的圖示大小。</li>
        <li>獨立顯示時預設 24px。取代頭像時，保持原本的直徑。</li>
        <li>全頁等待且有文字說明時，搭配 Empty 使用 48px，見<StoryLink kind="Design System/Components/CircularProgress/展示" name="全頁浮層">切換工作區</StoryLink>。</li>
      </TutorialList>
    </TutorialPage>
  ),
}
