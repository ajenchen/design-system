import type { Meta, StoryObj } from '@storybook/react-vite'
import { CircularProgress } from './circular-progress'
import { StatusSuccessIcon } from '@/design-system/patterns/element-anatomy/status-icon'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <TutorialList>
          <li>在原位置顯示等待狀態。<StoryLink kind="Design System/Components/Button/展示" name="載入中">送出按鈕</StoryLink>要防止重複下單，<StoryLink kind="Design System/Components/Select/設計規格" name="元件檢閱器">欄位</StoryLink>要讓人知道正在儲存或讀取。</li>
          <li>知道總量，才能顯示<StoryLink kind="Design System/Components/CircularProgress/展示" name="儲存格局部載入">每個檔案的完成比例</StoryLink>。等待連線時讓圓環轉動即可。</li>
          <li>單獨顯示預設為 24px，取代頭像時沿用原直徑。<StoryLink kind="Design System/Components/CircularProgress/展示" name="全頁浮層">整頁等待</StoryLink>時搭配 Empty，用 48px 並說明正在做什麼。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialRule title="清單一起載入時，只顯示一次進度" note="整份清單在等同一個回應，第一次載入用 Skeleton。已經有資料時，讓資料變淡留在原處，中央放一個 CircularProgress。">
          {/* 一串同質的載入列(語意清單 ul / li;列距 8px 由 micro 分類器認得的清單結構擁有) */}
          <ul aria-label="載入中的項目" className="flex flex-col gap-2 w-72">
            {['本月訂單', '上月訂單'].map((label, i) => (
              // @layout-space-magic-ok: 列內 旋轉指示 ↔ 文字 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值);左右 loose = item-anatomy.spec.md「頁面列表」padding-x(每列自己有框、外面的 ul 沒有左右留白;2026-12-12 前借欄位的 --field-px 12,BL-456),上下 = item-anatomy.tsx ROW_TEXT_PADDING(item-anatomy.spec.md「列的上下留白」);指示照同檔「Prefix 垂直對齊」包進 ItemPrefix
              <li key={i} className={cn('flex items-start gap-2 border border-border rounded-md px-[var(--layout-space-loose)]', ROW_TEXT_PADDING.reading.md)}>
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
        <TutorialRule title="完成後換成結果" note="滿圈和接近完成的圓弧很難區分。工作結束後，直接顯示內容或完成標記。失敗時也換成錯誤圖示和訊息，圓環不會變紅。">
          {/* 兩組「範例在上、說明在下」並排:靠下對齊,兩則說明才在同一條線(範例高度不同:圓環 24px、圖示 + 文字一行;
              2026-10-20 前 items-center → 兩則說明差 1.5px,同 HoverCard 原則「判斷法」那一列,獨立驗證 OV-13 同族) */}
          <div data-example-completion className="flex items-end gap-[var(--layout-space-loose)]">
            <ExampleGroup align="center">
              <CircularProgress value={100} size={24} aria-label="進度 100%" />
              <ExampleCaption warn>停在 100%，看不出是否結束</ExampleCaption>
            </ExampleGroup>
            <ExampleGroup align="center">
              {/* @layout-space-magic-ok: 完成態 圖示 ↔ 文字 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
              <div className="inline-flex items-center gap-2">
                <StatusSuccessIcon size={16} className="text-success" aria-hidden />
                <span className="text-body text-success-text">已完成</span>
              </div>
              <ExampleCaption>換成圈起來的勾和完成訊息</ExampleCaption>
            </ExampleGroup>
          </div>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <DocText>第一次載入、已知清單或卡片的版面時，用 Skeleton 預留空間。要讓人讀取整批工作的完成比例，用 ProgressBar。儲存格一開始就算得出比例，而且<StoryLink kind="Design System/Components/ProgressBar/展示" name="DataTable 儲存格內進度">放得下長條</StoryLink>，也用 ProgressBar。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
