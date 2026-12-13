// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse + Vs*Rule into single 使用指引 story per refactor task (2026-04-26)
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from './skeleton'
import { CircularProgress } from '@/design-system/components/CircularProgress/circular-progress'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { Button } from '@/design-system/components/Button/button'
import { Empty } from '@/design-system/components/Empty/empty'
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
        <div className="max-w-prose">
          <p>適合 Skeleton 的真實業務場景(點擊跳轉「展示」頁範例):</p>
          <TutorialList>
            <li><StoryLink kind="Design System/Components/Skeleton/展示" name="個人資料卡載入">個人資料卡載入</StoryLink></li>
            <li><StoryLink kind="Design System/Components/Skeleton/展示" name="任務列表載入">任務列表載入</StoryLink></li>
            <li><StoryLink kind="Design System/Components/Skeleton/展示" name="表格列載入">表格列載入</StoryLink></li>
            <li><StoryLink kind="Design System/Components/Skeleton/展示" name="文件載入">文件載入</StoryLink></li>
            <li><StoryLink kind="Design System/Components/Skeleton/展示" name="卡片網格載入">卡片網格載入</StoryLink></li>
          </TutorialList>
        </div>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 不用 Skeleton 做裝飾"
          note="Skeleton 是 loading 語意,不是視覺裝飾元件。把它當灰色色塊用會混淆使用者對「載入中」的認知"
        >
          {/* @layout-space-magic-ok: 灰色圓點 ↔ 旁邊的說明文字 12px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
          <div className="flex items-center gap-3 border border-border rounded-md p-[var(--layout-space-loose)] w-72">
            <Skeleton className="h-8 w-8 rounded-full" />
            <span className="text-body">分隔用的灰色圓點</span>
          </div>
          <ExampleCaption warn>Skeleton 不是 decoration — 裝飾用 bg-muted div,不要用 Skeleton</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不要 nested skeleton"
          note="Skeleton 裡包 Skeleton 視覺上會疊加 animation,造成閃爍感。如果需要複合結構,用多個並列 Skeleton 各自模擬一塊"
        >
          <div className="border border-border rounded-md p-[var(--layout-space-loose)] w-72">
            {/* @story-counter-example: ❌ 反例:巢狀 Skeleton 本身 —— 外層 Skeleton 當容器加內距 p 12px,本則教的正是不要 nested skeleton */}
            <Skeleton className="h-20 w-full p-3">
              <Skeleton className="h-4 w-1/2" />
            </Skeleton>
          </div>
          <ExampleCaption warn>外層 Skeleton 包內層 Skeleton → 動畫疊加閃爍</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不要 mix 資料跟 skeleton 在同一 row"
          note="同一個 row 裡一半顯示真實資料、一半顯示 skeleton,視覺上會像「半載入」狀態,使用者不知道這筆資料到底算不算讀完。Row 是原子單位,要嘛全 skeleton 要嘛全真實"
        >
          {/* @layout-space-magic-ok: 真 Avatar ↔ 文字區 = 列的 prefix ↔ content,item-anatomy.spec.md「頁面列表（以 slot 零件組）」表「prefix ↔ content gap」12px(`gap-3`)(已發布同值) */}
          <div className="flex items-center gap-3 border border-border rounded-md p-[var(--layout-space-loose)] w-72">
            {/* 人員頭像滑過出名片(avatar.spec.md「Avatar HoverCard 原則」:ALL person avatars,無例外;稽核 M010)——
                反例示範的是「半載入」,已經載入的頭像行為仍跟正式產品一樣 */}
            {/* 頭像 32 = item-anatomy.spec.md「Avatar 尺寸選擇」大頭像・快速找 md(說明是信箱 = 辨認用的短資料);名字 medium(同檔「名字粗細」) */}
            <Avatar alt="陳小明" src={demoPersonPhoto('陳小明', 80)} size={32} color="blue" hoverCard={samplePersonCard({ name: '陳小明', avatarSrc: demoPersonPhoto('陳小明', 128) })} />
            <div className="flex flex-col gap-[var(--item-gap-label-desc-scanning)] flex-1">
              <span className="text-body font-medium">陳小明</span>
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <ExampleCaption warn>Avatar + name 已載,email 還在 skeleton → 使用者困惑「這筆好了沒」</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不用 Skeleton 取代 Empty 或 Error"
          note="確定沒有資料 → Empty;載入失敗 → Alert + 重試按鈕。Skeleton 的語意是「還沒來」,不是「沒有」也不是「壞了」"
        >
          <ExampleCaption warn>Skeleton 無錯誤語意 → 使用者會一直等,不會重試</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="Skeleton — 佈局已知,等資料填入即成最終樣貌"
          note="初次載入 list / table / card grid 時使用。Skeleton 的形狀貼近真實內容,資料回來後版面不跳動,使用者預期不被打破"
        >
          <div className="flex flex-col w-72 border border-border rounded-md p-[var(--layout-space-loose)]">
            {/* @layout-space-magic-ok: 頭像骨架 ↔ 文字區 = 載入後那一列的 prefix ↔ content,item-anatomy.spec.md「頁面列表（以 slot 零件組）」表「prefix ↔ content gap」12px(`gap-3`)(已發布同值) */}
            <div className="flex items-center gap-3">
              {/* 頭像骨架 32 = 載入後那一列的頭像(成員名單 = 快速找 md 32,item-anatomy.spec.md「Avatar 尺寸選擇」) */}
              <Skeleton className="h-8 w-8 rounded-full" />
              {/* @layout-space-magic-ok: 骨架文字行之間 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
              <div className="flex flex-col gap-2 flex-1">
                <Skeleton className="h-4 w-3/5" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          </div>
          <ExampleCaption>Linear 專案成員列表:佈局固定,只等資料填入</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="CircularProgress — 不可預期時長 / 不知佈局的操作"
          note="Button loading、form submitting、小區塊 inline 等待——當「會出現什麼」不確定,或根本不是內容佔位而是行為回饋時,用 CircularProgress(indeterminate)"
        >
          {/* 送出中 = 按鈕自己的 loading(button.spec.md「loading」:內建 CircularProgress + aria-busy);
              2026-10-27 前是手刻的有框小列塞一個轉圈(稽核 L049),規則文字自己寫的正是 Button loading / form submitting */}
          <Button variant="primary" loading>送出訂單</Button>
          <ExampleCaption>結帳送出中:沒有「佈局」可佔位,只是行為回饋</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="判準——先問「佈局已知嗎?」"
          note="能描述「資料回來後會是什麼樣」→ Skeleton;只知道「有事情在進行」→ CircularProgress"
        >
          <ExampleCaption>佈局已知 → Skeleton(內容佔位)</ExampleCaption>
          <ExampleCaption>佈局未知 → CircularProgress(行為回饋)</ExampleCaption>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ShapeMatchRule: Story = {
  name: '形狀貼合真實內容',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="✅ 形狀模擬最終內容"
        note="avatar 圓形對應圓形頭像、text 行寬度對應真實文字長度、title 高度對應標題字級。資料回來後使用者不會感到「跳版」"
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
          <ExampleCaption>載入中 — 圓形對應頭像、兩行對應名字 + 最新訊息</ExampleCaption>
        </ExampleGroup>
        <ExampleGroup>
          {/* @layout-space-magic-ok: 真 Avatar ↔ 文字區 = 列的 prefix ↔ content,item-anatomy.spec.md「頁面列表（以 slot 零件組）」表「prefix ↔ content gap」12px(`gap-3`)(已發布同值) */}
          <div className="flex items-center gap-3 border border-border rounded-md p-[var(--layout-space-loose)] w-72">
            {/* 人員頭像滑過出名片(avatar.spec.md「Avatar HoverCard 原則」;稽核 M010) */}
            <Avatar alt="林雅婷" src={demoPersonPhoto('林雅婷', 80)} size={40} color="blue" className="shrink-0" hoverCard={samplePersonCard({ name: '林雅婷', avatarSrc: demoPersonPhoto('林雅婷', 128) })} />
            <div className="flex flex-col gap-[var(--item-gap-label-desc-reading)] flex-1 min-w-0">
              <span className="text-body font-medium">林雅婷</span>
              {/* 最新訊息是要讀的句子 → 閱讀(item-anatomy.spec.md「兩種閱讀模式」):說明 14、頭像 40(同檔「Avatar 尺寸選擇」閱讀 md) */}
              <span className="text-body text-fg-secondary truncate">已傳送設計稿連結,請查收</span>
            </div>
          </div>
          <ExampleCaption>載入完成 — 形狀一一對應,版面不跳動(Slack DM 列表)</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>

      <TutorialRule
        title="❌ 過度代表——塞太多 skeleton 讓畫面看起來「很重」"
        note="skeleton 密度超過真實內容會讓使用者以為「資料很多」,實際回來卻很少,體感是畫面縮水"
      >
        {/* @layout-space-magic-ok: 七行骨架行之間 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
        <div className="flex flex-col gap-2 border border-border rounded-md p-[var(--layout-space-loose)] w-72">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
        </div>
        <ExampleCaption warn>七行等寬色塊 → 真實內容只有兩行,資料回來版面縮水</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="❌ 不代表——形狀完全不對應真實內容"
        note="拿方形佔位代表圓形 avatar、拿短色塊代表段落,資料回來後版面大幅跳動"
      >
        {/* @layout-space-magic-ok: 反例的兩個佔位(方形色塊 ↔ 短色塊)12px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
        <div className="flex items-center gap-3 border border-border rounded-md p-[var(--layout-space-loose)] w-72">
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-4 w-8" />
        </div>
        <ExampleCaption warn>方形色塊無法代表圓形頭像,短色塊無法代表姓名欄位</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const DurationRule: Story = {
  name: '顯示時間短暫',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="✅ 短暫顯示(1–3s)——初次載入完成即替換為真實內容"
        note="Skeleton 的語意是「資料很快會來」。短時間出現後被真實內容取代,是它設計上最順暢的樣子"
      >
        {/* @layout-space-magic-ok: 標題骨架 ↔ 副標骨架 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
        <div className="flex flex-col gap-2 border border-border rounded-md p-[var(--layout-space-loose)] w-72">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
        </div>
        <ExampleCaption>Notion 頁面載入:&lt; 2s 完成,Skeleton 合理</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="❌ 長時間(&gt; 10s)一直 Skeleton——使用者懷疑卡住"
        note="長時間靜態 skeleton 會讓使用者以為網路斷線或系統卡住。此時改用 CircularProgress + 進度文案(「處理中,大約 10 秒」),或 ProgressBar"
      >
        {/* 長時間工作 = 轉圈 + 說明文字,用 Empty 組(skeleton.spec.md「A11y 預設」的「替代文字」:長時間 loading fallback 為
            <Empty icon={<CircularProgress/>} description=… />);2026-10-27 前是手刻的有框小列(稽核 L049) */}
        <div className="w-72">
          {/* @empty-placement-ok: 示範卡只示範長時間載入用 Empty + CircularProgress 組,不是擺位情境(放進頁面或框時照 empty.spec.md「垂直定位」選 placement) */}
          <Empty icon={<CircularProgress size={48} aria-label="分析中" />} description="分析中,這可能需要一分鐘" />
        </div>
        <ExampleCaption>&gt; 10s 的長工作 → 改用 CircularProgress + 進度文字,告知使用者仍在處理</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}
