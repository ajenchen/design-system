// @principles-rationale: Merged WhenNotToUse + CircularVsSkeletonRule into a single
// `UsageGuidance` story (3 sections — 何時用 / 何時不用 / vs 近親) per 2026-04-26 user
// mandate. IndeterminateVsDeterminateRule / ConsumptionScenarioRule / SizeMatchContextRule
// kept as separate principles.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Mail, Check } from 'lucide-react'
import { CircularProgress } from './circular-progress'
import { Button } from '@/design-system/components/Button/button'
import { Skeleton } from '@/design-system/components/Skeleton/skeleton'
import { Empty } from '@/design-system/components/Empty/empty'
import { Input } from '@/design-system/components/Input/input'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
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
        <p className="text-caption text-fg-muted max-w-[720px]">
          CircularProgress 用於「使用者觸發 async 動作後的即時回饋」與「全頁 / 浮層的 loading 訊號」。
          詳細情境見{' '}<StoryLink kind="Design System/Components/CircularProgress/設計原則" name="常見消費場景（內嵌於 Button / Input / Empty）">常見消費場景</StoryLink>(Button loading / Inline 表單驗證 / Empty 全頁 overlay)。
        </p>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 不用 CircularProgress 當常駐視覺裝飾"
          note="語意鎖「正在載入、正在處理」。永遠旋轉的裝飾會讓 a11y 使用者(螢幕閱讀器)持續收到 loading 通知,也讓視覺使用者無法判斷何時結束"
        >
          {/* @layout-space-magic-ok: 示範卡內 圖示 ↔ 文字 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
          <div className="flex items-center gap-2 border border-border rounded-md p-[var(--layout-space-loose)] w-72">
            <CircularProgress aria-label="載入中（裝飾誤用示範）" />
            <span className="text-body">歡迎使用本系統</span>
          </div>
          <ExampleCaption warn>Welcome banner 裡無限轉的 CircularProgress → 使用者以為系統卡住</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不要多個 CircularProgress 同時旋轉"
          note="同一畫面多個 indeterminate 會讓使用者不知道注意力該放哪。通常是結構問題:應該用父層單一 overlay,或改用 Skeleton 描述整個佈局"
        >
          {/* 一串同質的載入列(語意清單 ul / li;列距 8px 由 micro 分類器認得的清單結構擁有) */}
          <ul aria-label="載入中的項目" className="flex flex-col gap-2 w-72">
            {Array.from({ length: 4 }).map((_, i) => (
              // @layout-space-magic-ok: 列內 旋轉指示 ↔ 文字 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值);左右 16 = item-anatomy.spec.md「頁面列表」padding-x(每列自己有框、外面的 ul 沒有左右留白;2026-12-12 前借欄位的 --field-px 12,BL-456),上下 = item-anatomy.tsx ROW_TEXT_PADDING(item-anatomy.spec.md「列的上下留白」);指示照同檔「Prefix 垂直對齊」包進 ItemPrefix
              <li key={i} className={cn('flex items-start gap-2 border border-border rounded-md px-4', ROW_TEXT_PADDING.reading.md)}>
                {/* size=16 = field-inline canonical;此例為反例(不該多個一起轉)。 */}
                <ItemPrefix>
                  <CircularProgress size={16} aria-label={`載入項目 ${i + 1}`} />
                </ItemPrefix>
                <ItemContent label={`載入項目 ${i + 1}`} labelClassName="text-fg-muted" />
              </li>
            ))}
          </ul>
          <ExampleCaption warn>四個同時轉 → 改用 Skeleton 做整個列表佔位</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不要在本元件外包 overlay 容器做全頁遮罩"
          note={'CircularProgress 是純 primitive,不管 overlay / centering / 背景。全頁 loading 有文字解釋時走 <Empty icon={<CircularProgress/>} description="…" /> compose;只有轉圈不得用 Empty,改用具名的 role="status" 包 CircularProgress(empty.spec.md「禁止事項」);都不要手刻 absolute inset-0 + flex center'}
        >
          <ExampleCaption warn>不要加 color / variant / speed / thickness prop — 本元件單一職責</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不要 inline copy Loader2"
          note={<>設計系統裡任何 loading 視覺都從 CircularProgress import。自己寫 <code>{'<Loader2 className="animate-spin" />'}</code> 會造成 icon / animation / a11y 漂移</>}
        >
          <ExampleCaption warn>所有 loading 都走 CircularProgress,不要 inline Loader2</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 達 100% 不 swap,留在 value=100"
          note="CircularProgress 語義是「進行中」,停在 100% 跟「完成」語義衝突,使用者看到「滿的 circle」會困惑「還在跑嗎?」。完成即把它換掉:swap 為 ✓ icon / 實際內容 / Empty。本 DS 不提供 success / error variant——consumer 端替換整個元件,不在 CircularProgress 內做狀態 morph"
        >
          {/* 兩組「範例在上、說明在下」並排:靠下對齊,兩則說明才在同一條線(範例高度不同:圓環 24px、Check + 文字一行;
              2026-10-20 前 items-center → 兩則說明差 1.5px,同 HoverCard 原則「判斷法」那一列,獨立驗證 OV-13 同族) */}
          <div className="flex items-end gap-[var(--layout-space-loose)]">
            <ExampleGroup align="center">
              <CircularProgress value={100} size={24} aria-label="進度 100%（穩態誤用）" />
              <ExampleCaption warn>❌ 穩態停留 100% → 使用者困惑</ExampleCaption>
            </ExampleGroup>
            <ExampleGroup align="center">
              {/* @layout-space-magic-ok: 完成態 圖示 ↔ 文字 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
              <div className="inline-flex items-center gap-2 text-success">
                <Check size={16} aria-hidden />
                <span className="text-body">已完成</span>
              </div>
              <ExampleCaption>✅ Swap 為 Check icon + label / 直接呈現該呈現的內容</ExampleCaption>
            </ExampleGroup>
          </div>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="CircularProgress — 行為回饋(不可預期時長、不知佈局)"
          note="Button 送出中、API 等待、upload 進行中——沒有「資料形狀」可以佔位,只是告訴使用者「正在處理,請稍候」"
        >
          <Button variant="primary" loading>處理付款中</Button>
          <ExampleCaption>Stripe 結帳:只需要「在做事」的訊號,不需要佔位</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="Skeleton — 內容佔位(佈局已知、等資料填入)"
          note="List / table / card grid 初次載入——佈局結構確定,只差資料。用 Skeleton 讓版面先定型,避免資料回來時跳動"
        >
          {/* @layout-space-magic-ok: 骨架列 頭像佔位 ↔ 文字佔位 12px = 載入後那一列的 item-anatomy.spec.md「頁面列表（以 slot 零件組）」表「prefix ↔ content gap」12px(`gap-3`)(已發布同值) */}
          <div className="flex items-center gap-3 w-72 border border-border rounded-md p-[var(--layout-space-loose)]">
            <Skeleton className="h-10 w-10 rounded-full" />
            {/* @layout-space-magic-ok: 骨架文字兩行之間 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
            <div className="flex flex-col gap-2 flex-1">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
          <ExampleCaption>Linear 成員列表:佈局已定,等資料填入</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="判準"
          note="要描述「佈局」還是「行為」?描述佈局 → Skeleton;描述行為 → CircularProgress"
        >
          <ExampleCaption>能畫出最終樣貌 → Skeleton</ExampleCaption>
          <ExampleCaption>只知道「在進行」 → CircularProgress(indeterminate)</ExampleCaption>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const IndeterminateVsDeterminateRule: Story = {
  name: '不確定 vs 確定進度',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="不知道時長 → 不傳 value(indeterminate);能量化進度 → 傳 value(determinate)"
        note="CircularProgress 兩態合一(Material / Chakra 流派)。判斷法:consumer 能告訴使用者「完成了 X%」嗎?能 → determinate、不能 → indeterminate。選錯會讓使用者一直盯著 0% 以為壞掉,或看著旋轉以為是裝飾。" /* 來源:https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/docs/data/material/components/progress/progress.md#L25-L41 https://github.com/chakra-ui/chakra-ui/blob/a1005f7f129f225058e7616c52e580b6cf8dcfdc/packages/components/src/progress/circular-progress.tsx#L63 */
      >
        <ExampleGroup align="center">
          <CircularProgress aria-label="等待第三方驗證" />
          <ExampleCaption>✅ 第三方金流驗證:不知道要多久 → 不傳 value</ExampleCaption>
        </ExampleGroup>
        <ExampleGroup align="center">
          <CircularProgress value={65} affix="value" aria-label="檔案上傳進度 65%" />
          <ExampleCaption>✅ 檔案上傳:bytes 已知 → 傳 value={'{N}'}</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>

      <TutorialRule
        title="Determinate 若無法量化會變假進度"
        note="value 永遠停在 0% 或隨機亂跳會讓使用者懷疑 app 壞掉。若操作本質不可量化,維持 indeterminate 到底,不要硬傳 value 假裝。"
      >
        <ExampleGroup align="center">
          <CircularProgress value={0} aria-label="報表產生進度 0%（假進度誤用）" />
          <ExampleCaption warn>❌ 生成報表中卻永遠卡 0% → 改用 indeterminate(不傳 value)</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}

// 2026-07-14 rename per audit Dim 14:原 name「使用情境」與同檔 UsageGuidance「使用指引」/
// SizeMatchContextRule「尺寸對應使用情境」語意撞名,讀者難分。本 story 教的是「CircularProgress
// 內嵌於 Button / Input / Empty 的常見消費場景」,name 改為可區辨的人話。
export const ConsumptionScenarioRule: Story = {
  name: '常見消費場景（內嵌於 Button / Input / Empty）',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="✅ Button loading — 使用者觸發動作後的即時回饋"
        note="表單送出、API 呼叫、執行動作中,Button 的 loading prop 內部自動渲染 CircularProgress。是最常見的消費場景"
      >
        <Button variant="primary" loading>送出訂單</Button>
        <Button variant="tertiary" loading>儲存變更</Button>
        <ExampleCaption>按鈕按下後的即時回饋,告訴使用者「已收到,在處理」</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="✅ Inline 表單驗證 / async search"
        note="輸入後等待伺服器驗證或搜尋結果時,Input 的 loading prop 內部自動在 endAction 塞 16px CircularProgress。視覺干擾最小,使用者可繼續輸入"
      >
        <Input
          startIcon={Mail}
          loading
          defaultValue="lin.yating@acme.com"
          placeholder="name@company.com"
          aria-label="Email"
          width={288}
        />
        <ExampleCaption>驗證 email 唯一性(GitHub 註冊場景)</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="✅ 延遲加載浮層 / 全頁 overlay — 用 Empty compose"
        note="切換 workspace / 載入 dashboard 等需要阻擋互動的場景,走 Empty compose:<Empty icon={<CircularProgress size={48} />} title=... description=... />。不要自己手刻 absolute overlay"
      >
        {/* 2026-07-04 audit:改消費 <Empty> compose(原手刻垂直堆疊與本則自教規則+spec Do 矛盾)。
            2026-10-27:拿掉外面那層手刻的灰底框(bg-muted/40 不是 DS token,opacity.spec.md 只有 opacity-disabled;稽核 L056),
            說明改成使用者真的會看到的話。
            2026-12-09(BL-357 規格核對 S1):全頁浮層 = 有框撐滿 → placement="framed"(empty.spec.md「垂直定位」);
            這張示範卡本身不定高 = 高度跟著內容:2026-12-12 起 framed 在這種地方上下各 --layout-space-bottom,示範卡上下各多 48(真的浮層撐滿時照舊置中) */}
        <div className="w-96">
          <Empty
            placement="framed"
            icon={<CircularProgress size={48} aria-label="切換工作區中" />}
            title="正在切換工作區"
            description="正在切換到 Acme 工作區,請稍候"
          />
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const SizeMatchContextRule: Story = {
  name: '尺寸對應使用情境',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="16px — Button 內、Field endAction、Tag 內(inline 小空間)"
        note="inline 元素內部,尺寸對齊旁邊的 text / icon。不能更大,會撐破容器。多數情境由 Button / Input 內部程式化決定(consumer 不需手傳)"
      >
        <Button variant="tertiary" loading>送出</Button>
        <Input
          loading
          defaultValue="lin.yating@acme.com"
          placeholder="name@company.com"
          aria-label="Email"
          width={240}
        />
      </TutorialRule>

      <TutorialRule
        title="24px(預設)— row primitive 的 loading footer、card 內 inline loading"
        note="中等尺寸,放在 row / card 內容區,視覺重量足夠吸引注意但不喧賓奪主"
      >
        {/* @layout-space-magic-ok: 載入列內 旋轉指示 ↔ 文字 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
        <div className="flex items-center justify-center gap-2 border border-border rounded-md p-[var(--layout-space-loose)] w-72">
          <CircularProgress size={24} aria-label="載入更多留言" />
          <span className="text-body text-fg-muted">載入更多留言...</span>
        </div>
        <ExampleCaption>Slack channel 載入更多訊息的 footer</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}
