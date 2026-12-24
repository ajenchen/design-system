// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse + Vs*Rule into single 使用指引 story per refactor task (2026-04-26)
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from './skeleton'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Skeleton/設計原則',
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
        <DocText>如果知道載入後的內容會佔多少空間，先保留主要輪廓，讓文字或圖片出現時不會推動周圍內容。</DocText>
        <DocText>等候超過 3 秒，建議換成<StoryLink kind="Design System/Components/CircularProgress/展示" name="全頁浮層">載入指示與文字</StoryLink>，說明正在載入什麼。最晚到 10 秒一定要換，否則會讓人以為卡住了。</DocText>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialRule
          title="同一筆資料要一起顯示"
          note="等姓名和信箱都拿到再換掉整列骨架。若確定沒有信箱，就顯示「-」。"
        >
          <ExampleGroup>
            {/* @layout-space-magic-ok: 真 Avatar ↔ 文字區 = 列的 prefix ↔ content,item-anatomy.spec.md「頁面列表（以 slot 零件組）」表「prefix ↔ content gap」12px(`gap-3`)(已發布同值) */}
            <div className="flex items-center gap-3 border border-border rounded-md p-[var(--layout-space-loose)] w-72">
              <Avatar alt="陳小明" src={demoPersonPhoto('陳小明', 80)} size={32} color="blue" hoverCard={samplePersonCard({ name: '陳小明', avatarSrc: demoPersonPhoto('陳小明', 128) })} />
              <div className="flex flex-col gap-[var(--item-gap-label-desc-scanning)] flex-1">
                <span className="text-body font-medium">陳小明</span>
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <ExampleCaption warn>只留下信箱的骨架，看不出這筆資料是否載入完成。</ExampleCaption>
          </ExampleGroup>
        </TutorialRule>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>首次載入<StoryLink kind="Design System/Components/Skeleton/展示" name="文件載入">文件</StoryLink>時，預留標題、作者和段落的位置。</li>
          <li>確認沒有資料用 Empty，頁面裡的一區載入失敗用 Alert 說明原因和重試方式。</li>
          <li>表格使用 DataTable 的<StoryLink kind="Design System/Components/DataTable/展示" name="載入中">載入狀態</StoryLink>，讓表頭和每欄的骨架對齊。</li>
          <li>按鈕送出後等待回應，用 CircularProgress。能取得完成比例的批次工作用 ProgressBar。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ShapeMatchRule: Story = {
  name: '形狀貼合真實內容',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="比對載入前後的輪廓"
        note="頭像預留相同直徑，名字和最新訊息各佔一行。檢查資料出現後，相鄰的項目有沒有移位。"
      >
        {/* 2026-06-11:改為「載入中 vs 載入完成」對照(原單卡 demo 與使用指引「vs 近親元件」段重複)。 */}
        <ExampleGroup>
          {/* @layout-space-magic-ok: 頭像骨架 ↔ 文字區 = 載入後那一列的 prefix ↔ content,item-anatomy.spec.md「頁面列表（以 slot 零件組）」表「prefix ↔ content gap」12px(`gap-3`)(已發布同值) */}
          <div className="flex items-center gap-3 border border-border rounded-md p-[var(--layout-space-loose)] w-72">
            <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
            {/* 行高與行距同「載入完成」那張(兩行 text-body),資料出現時不移位 */}
            <div className="flex flex-col gap-[var(--item-gap-label-desc-reading)] flex-1 min-w-0">
              <div className="flex h-[1lh] items-center text-body"><Skeleton className="h-4 w-32" /></div>
              <div className="flex h-[1lh] items-center text-body"><Skeleton className="h-3 w-full max-w-48" /></div>
            </div>
          </div>
          <ExampleCaption>載入中</ExampleCaption>
        </ExampleGroup>
        <ExampleGroup>
          {/* @layout-space-magic-ok: 真 Avatar ↔ 文字區 = 列的 prefix ↔ content,item-anatomy.spec.md「頁面列表（以 slot 零件組）」表「prefix ↔ content gap」12px(`gap-3`)(已發布同值) */}
          <div className="flex items-center gap-3 border border-border rounded-md p-[var(--layout-space-loose)] w-72">
            {/* 人員頭像滑過出名片(avatar.spec.md「Avatar HoverCard 原則」;稽核 M010) */}
            <Avatar alt="林雅婷" src={demoPersonPhoto('林雅婷', 80)} size={40} color="blue" className="shrink-0" hoverCard={samplePersonCard({ name: '林雅婷', avatarSrc: demoPersonPhoto('林雅婷', 128) })} />
            <div className="flex flex-col gap-[var(--item-gap-label-desc-reading)] flex-1 min-w-0">
              <span className="text-body font-medium">林雅婷</span>
              {/* 最新訊息是要讀的句子 → 閱讀(item-anatomy.spec.md「兩種閱讀模式」):說明 14、頭像 40(同檔「Avatar 尺寸選擇」閱讀 md) */}
              <span className="text-body text-fg-secondary truncate">已傳送設計稿連結，請查收</span>
            </div>
          </div>
          <ExampleCaption>載入完成</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>

    </TutorialPage>
  ),
}
