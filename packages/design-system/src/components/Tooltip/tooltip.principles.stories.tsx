// @principles-rationale: Merged WhenToUse + VsHoverCardRule + NotForEssentialInfoRule
// into a single `UsageGuidance` story (3 sections) per 2026-04-26 user mandate to
// consolidate decision-related stories. NeedsTooltipRule kept as separate principle.
// @overlay-open-skip: 2026-12-11 BL-026 —— 本檔為設計原則頁:提示要滑過才出現,本頁多則規則並排,全部預設打開會互相蓋住、也不是使用者看到的樣子;
// 「不把關鍵資訊只放在 tooltip」那則的確認框是模態浮層,讀者看的 story 一律按了才開(story-rules.md「預設開啟的模態浮層 story」)。
// 提示打開的樣子由 tooltip.stories.tsx「基本用法」與 tooltip.anatomy.stories.tsx(defaultOpen)拍;開著的 sm 確認框由 dialog.stories.tsx 的 test-only「開啟狀態」拍。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Settings, Save, Share2 } from 'lucide-react'
import { fn } from 'storybook/test'
import { Tooltip, TooltipTrigger, TooltipContent } from './tooltip'
import { Button } from '@/design-system/components/Button/button'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { Tag } from '@/design-system/components/Tag/tag'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta = {
  title: 'Design System/Components/Tooltip/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })
// 範例是一顆觸發按鈕 / 掛著標記的按鈕:範例維持自然寬度(naturalWidth),不逐顆寫 self-start(T15)
const TriggerRule = createTutorialRule({ examples: true, naturalWidth: true, examplesClassName: 'max-w-md' })

// ── UsageGuidance — 使用指引(何時用 / 何時不用 + 替代 / vs 近親) ──

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <div className="max-w-prose">
          <p>適合 Tooltip 的真實業務場景(點擊跳轉「展示」頁範例):</p>
          <TutorialList>
            <li>
              <StoryLink kind="Design System/Components/Tooltip/展示" name="非 Button 元素">非 Button 元素</StoryLink>
            </li>
            <li>
              <StoryLink kind="Design System/Components/Tooltip/展示" name="基本用法">基本用法</StoryLink>
            </li>
            <li>
              <StoryLink kind="Design System/Components/Tooltip/展示" name="長文字">長文字</StoryLink>
            </li>
          </TutorialList>
        </div>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TriggerRule
          title="❌ 不把關鍵資訊只放在 tooltip"
          note="Tooltip 要滑過停 0.5 秒才出現、滑開就收,使用者不知道那裡藏著東西。關鍵資訊(錯誤、必填標示、操作後果)如果只靠 tooltip,沒滑過去的人就完全看不到"
        >
          {/* 觸發鈕照 button.spec.md「danger prop」:後面還有一層確認 → secondary + danger;按了開確認框,警告寫在框裡(本則要教的正確位置) */}
          <Dialog>
            {/* TooltipTrigger 放最內側:放外側時它的 data-state(closed / delayed-open)蓋掉 DialogTrigger 的 open / closed
                (lib/toggle-under-tooltip.tsx 檔頭「把 TooltipTrigger 放最內側」;scripts/gates/browser/context-menu-invariant.mjs Z2) */}
            <Tooltip>
              <DialogTrigger asChild>
                <TooltipTrigger asChild>
                  <Button variant="secondary" danger>刪除帳號</Button>
                </TooltipTrigger>
              </DialogTrigger>
              <TooltipContent>此動作會永久刪除所有資料且無法復原</TooltipContent>
            </Tooltip>
            <DialogContent width="sm">
              <DialogHeader>
                <DialogTitle>是否永久刪除帳號</DialogTitle>
              </DialogHeader>
              <DialogBody>
                <p>此動作會永久刪除所有資料且無法復原。</p>
              </DialogBody>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="tertiary">取消</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="primary" danger onClick={() => toast({ variant: 'success', title: '帳號已刪除' })}>永久刪除</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Toaster />
          <ExampleCaption warn>↑「永久刪除無法復原」是必要警告 → 必須顯示在畫面上(例如 Dialog 確認時),不能只靠 tooltip hover 才看到</ExampleCaption>
        </TriggerRule>

        <TutorialRule
          title="❌ 欄位驗證錯誤不放 tooltip"
          note="錯誤訊息必須 persistent 顯示——使用者不應該 hover 才知道哪裡填錯。用 Field 的 inline error message(Field 下方)"
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <Input error defaultValue="invalid@email" aria-label="Email" />
            </TooltipTrigger>
            <TooltipContent>Email 格式不正確</TooltipContent>
          </Tooltip>
          <ExampleCaption warn>↑ 錯誤訊息用 tooltip → 使用者需要 hover 才看到;應該直接顯示在 Field 下方</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="✅ 補充資訊可以用 tooltip(錯過也不影響主流程)"
          note="「這個設定是什麼意思」「shortcut key 是什麼」等對主流程非必要的補充可以用 tooltip——看到更好,沒看到也無傷大雅"
        >
          <FieldLabel info="影響 Button / Input / row 的垂直空間">密度設定</FieldLabel>
          <ExampleCaption>↑ info icon 的補充說明,錯過不影響使用</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="Tooltip — 純文字、語意為描述、不放互動元素"
          note="適合一句話的提示。語意是純描述（role=tooltip / aria-describedby），不該放可點擊元素。離開 trigger 往浮層移動時，靠 Radix 的 grace 區維持開啟（讓滑鼠可移入），非計時延遲。"
        >
          <FieldLabel info="這個設定會影響所有專案的預設值">預設時區</FieldLabel>{/* 只給資訊的 ⓘ 用 FieldLabel info(平常淡、滑過深一階、一般箭頭),不用 Button:Button 會帶按鈕底色與手形,iconOnly 還會自己再掛一層提示 → 同時浮出兩個 */}
          <ExampleCaption>↑ 純文字說明；滑鼠離開觸發器即關閉（移入浮層內容則保持開啟）</ExampleCaption>
        </TutorialRule>

        <TriggerRule
          title="❌ 需要放互動元素(按鈕 / 連結):用 HoverCard"
          note="Tooltip 語意是純描述（role=tooltip）,不該包含可點擊元素——即使 Radix 浮層技術上可 hover,語意上互動內容（人物名片、連結預覽、操作按鈕）屬 HoverCard。需要互動內容必須改用 HoverCard。"
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="tertiary" size="sm" onClick={fn().mockName('前往 Ada Chen 的個人頁')}>Ada Chen</Button>
            </TooltipTrigger>
            <TooltipContent>
              {/* @layout-space-magic-ok: 反例 tooltip 內 名稱 ↔ 按鈕 4px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
              <div className="flex flex-col gap-1">
                <span>Ada Chen</span>
                {/* 反例的主題就是「tooltip 裡放了可點的東西」—— 放的是 DS 按鈕,不手刻原生 button */}
                <Button variant="tertiary" size="xs" onClick={fn().mockName('查看 Ada Chen 的個人資料')}>查看個人資料</Button>
              </div>
            </TooltipContent>
          </Tooltip>
          <ExampleCaption warn>↑ tooltip 裡放「查看 profile」按鈕 → 語意是純描述（role=tooltip）不該含可點擊元素 → 改用 HoverCard</ExampleCaption>
        </TriggerRule>

        <TutorialRule
          title="判斷法:「使用者會想移到浮層上做事嗎?」"
          note="需要 → HoverCard(停留行為可互動);不需要,純看一句話 → Tooltip"
        >
          <ExampleCaption>完整對照見 <StoryLink kind="Design System/Internal/HoverCard/設計原則" name="使用指引">HoverCard 使用指引</StoryLink></ExampleCaption>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const NeedsTooltipRule: Story = {
  name: '何時需要工具提示',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="判斷核心:畫面上的資訊是否已足夠?"
        note="Tooltip 是「補救機制」——當使用者看畫面還不夠理解時才補上。不夠 → 加 tooltip;已足夠 → 不加 tooltip(重複資訊是雜訊)"
      >
        <ExampleCaption>公式:畫面已清楚 → 不用 / 畫面不清楚 → 補 tooltip</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="✅ Icon-only button 必有 tooltip(icon 沒 label)"
        note="純 icon 按鈕的視覺完全不傳達「做什麼」,hover 需要 tooltip 補 label。Button 的 iconOnly 模式內建自動 tooltip(aria-label 驅動),不需要手動包 Tooltip"
      >
        {/* 工具列的真實動作:儲存跳 Toast,開設定 / 分享記到 Storybook「Actions」面板 */}
        <ButtonGroup>
          <Button variant="tertiary" size="sm" iconOnly startIcon={Settings} aria-label="設定" onClick={fn().mockName('開啟設定')} />
          <Button variant="tertiary" size="sm" iconOnly startIcon={Save} aria-label="儲存" onClick={() => toast({ variant: 'success', title: '已儲存' })} />
          <Button variant="tertiary" size="sm" iconOnly startIcon={Share2} aria-label="分享" onClick={fn().mockName('開啟分享設定')} />
        </ButtonGroup>
        <Toaster />
        <ExampleCaption>↑ hover 每顆會跳出 aria-label 對應的 tooltip(自動,不需手動包)</ExampleCaption>
      </TutorialRule>

      <TriggerRule
        title="❌ 已有完整 label 的按鈕加 tooltip 重複文字"
        note="Button 上已有「儲存」文字 label,再加一個 tooltip 寫「儲存」是重複無價值。Tooltip 重複時完全沒有資訊增量"
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="primary" onClick={() => toast({ variant: 'success', title: '已儲存' })}>儲存</Button>
          </TooltipTrigger>
          <TooltipContent>儲存</TooltipContent>
        </Tooltip>
        <ExampleCaption warn>↑ label 已寫「儲存」,tooltip 又寫「儲存」→ 重複,去掉 tooltip</ExampleCaption>
      </TriggerRule>

      <TutorialRule
        title="✅ 截斷文字用 tooltip 顯示完整內容(僅當實際被截斷時)"
        note="Tooltip 是資訊補救 — 文字被 truncate 時才顯示完整內容。沒被截斷就不該顯示 tooltip(避免過度互動)"
      >
        {/* 用真的會截斷的 DS 元件:Tag 超過 160px 截斷,截斷時自己掛全文 tooltip、鍵盤也到得了(truncated-text.spec.md 單一 SSOT);不手刻框、不強制打開 */}
        <Tag color="neutral">2026 亞洲市場品牌改版與官網重構專案</Tag>
        <ExampleCaption>↑ 名稱超過 160px 被截斷,滑過或 Tab 到才浮出全文;沒被截斷的 Tag 不會掛 tooltip</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}
