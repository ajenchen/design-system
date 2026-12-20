// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse + Vs*Rule into single 使用指引 story per refactor task (2026-04-26)
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from './skeleton'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <p>如果知道載入後的內容會佔多少空間，先保留主要輪廓，讓文字或圖片出現時不會推動周圍內容。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialRule
          title="同一筆資料要一起顯示"
          note="等姓名和信箱都拿到再換掉整列骨架。若確定沒有信箱，就顯示「未填寫」。"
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
          <li>確認沒有資料用 Empty，載入失敗用 Alert 說明原因和重試方式。</li>
          <li>表格使用 DataTable 的 loading，讓表頭和每欄的骨架對齊。</li>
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
            <Skeleton className="h-10 w-10 rounded-full" />
            {/* @layout-space-magic-ok: 骨架文字行之間 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
            <div className="flex flex-col gap-2 flex-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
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

export const DurationRule: Story = {
  name: '何時改顯示進度',
  render: () => (
    <TutorialPage>
      <TutorialRule title="等候超過 3 秒，建議說明正在做什麼" note="骨架只能預告版面。等待變長時，要讓人知道作業還在進行，最晚在 10 秒時換掉骨架。" />
      <p>例如切換工作區時，改成<StoryLink kind="Design System/Components/CircularProgress/展示" name="全頁浮層">載入指示與文字說明</StoryLink>，指出正在開啟哪個工作區。</p>
    </TutorialPage>
  ),
}
