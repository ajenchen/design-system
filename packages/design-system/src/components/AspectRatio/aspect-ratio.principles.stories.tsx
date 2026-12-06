// @principles-rationale: Merged WhenToUse + WhenNotToUse into a single
// `UsageGuidance` story (3 sections — 何時用 / 何時不用 + 替代 / vs 近親 N/A) per
// 2026-04-26 user mandate. AspectRatio has no Vs*Rule (no near-sibling component).
// RatioChoice / ChildrenFillRule / PlaceholderAndSkeleton kept as separate principles.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AspectRatio } from './aspect-ratio'
import { Skeleton } from '@/design-system/components/Skeleton/skeleton'
import { Input } from '@/design-system/components/Input/input'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * AspectRatio 設計原則——何時用 / 不用 / 如何選 ratio / 與 Skeleton 分界。
 * 完整規則見 `aspect-ratio.spec.md`。
 */

const meta: Meta = {
  title: 'Design System/Components/AspectRatio/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

const Img = ({ seed, ratio }: { seed: string; ratio: number }) => {
  const h = Math.round(800 / ratio)
  return (
    <img
      src={`https://picsum.photos/seed/${seed}/800/${h}`}
      alt=""
      className="w-full h-full object-cover"
    />
  )
}

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule
          title="✅ 使用 — 防止圖片未載入時的 layout 坍塌(CLS)"
          note="圖片 src 還沒 ready 時,若容器高度為 0,頁面 layout 會在載入後跳動(Cumulative Layout Shift 問題)。AspectRatio 鎖死比例 → 載入前後位置完全相同"
        >
          <ExampleGroup className="w-[320px]">
            <AspectRatio ratio={16 / 9} className="bg-muted rounded-md overflow-hidden">
              <Img seed="when-use-1" ratio={16 / 9} />
            </AspectRatio>
            <ExampleCaption>↑ 載入後容器位置不跳動</ExampleCaption>
          </ExampleGroup>
          <ExampleGroup className="w-[320px]">
            <AspectRatio ratio={16 / 9} className="bg-muted rounded-md" />
            <ExampleCaption>↑ 未載入狀態仍佔滿 16/9 空間</ExampleCaption>
          </ExampleGroup>
        </TutorialRule>

        <TutorialRule
          title="✅ 使用 — 多張圖片需要統一比例(carousel / product grid)"
          note="輪播 / 產品列表各張圖原始比例不一,包 AspectRatio + object-cover 強制對齊,視覺整齊劃一"
        >
          {/* @layout-space-magic-ok: 圖片格之間 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
          <div className="grid grid-cols-3 gap-2 w-[480px]">
            {['grid-a', 'grid-b', 'grid-c'].map(s => (
              <AspectRatio key={s} ratio={1} className="bg-muted rounded-md overflow-hidden">
                <Img seed={s} ratio={1} />
              </AspectRatio>
            ))}
          </div>
          <ExampleCaption>↑ 原圖比例不同,AspectRatio + object-cover 強制對齊成 1/1</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ content 高度本該隨內容變"
          note="AspectRatio 鎖死比例,無法 hug content。文字 / 表單 / 按鈕等 content-driven 高度的區塊不包"
        >
          <div className="w-[320px] border border-dashed border-error rounded-md p-[var(--layout-space-loose)]">
            <div className="text-body">標題文字</div>
            <div className="text-caption text-fg-secondary mt-[var(--item-gap-label-desc-reading)]">
              內容長度不固定的段落,包 AspectRatio 會強制裁切或留大片空白。
            </div>
          </div>
          <ExampleCaption warn>↑ 此類 content 不該鎖比例</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 圖片已固定 width + height 屬性"
          note="AspectRatio 是給 responsive(width=100%)場景。若 img 已寫死 200×200,直接用 img 即可"
        >
          <div className="p-[var(--layout-space-loose)] border border-dashed border-error rounded-md">
            <img
              src="https://picsum.photos/seed/fixed-size/160/160"
              alt=""
              width={160}
              height={160}
              className="rounded-md"
            />
          </div>
          <ExampleCaption warn>↑ 固定尺寸 img 不需要 AspectRatio 包裝</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不用於 flex / grid layout"
          note="AspectRatio 是 container 鎖比例,不是佈局工具。多個元素並排用 flex / grid,不用 AspectRatio 排版"
        >
          <div className="w-[400px] border border-dashed border-error rounded-md p-[var(--layout-space-loose)]">
            <AspectRatio ratio={4 / 1} className="bg-muted rounded-md flex items-center justify-around">
              <div className="text-caption">Nike Pegasus 41</div>
              <div className="text-caption">Adidas UltraBoost</div>
              <div className="text-caption">New Balance 990</div>
            </AspectRatio>
          </div>
          <ExampleCaption warn>↑ 用 AspectRatio 當橫排容器是誤用 → 用 flex gap-2</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不放不該鎖比例的 content"
          note="文字 / 表單 / 按鈕等隨內容高度的 content 放進 AspectRatio,會強制裁切或留大片空白,違背語意"
        >
          <div className="w-[320px] border border-dashed border-error rounded-md p-[var(--layout-space-loose)]">
            <AspectRatio ratio={1} className="bg-muted rounded-md p-[var(--layout-space-loose)]">
              {/* 標題(+ 說明)→ 欄位 = tight(layoutSpace.spec.md 規則 3「標題區 → 內容」:底下只有一個 Input = 一塊 → tight);
                  這是範例裡的產品畫面,不套教學框共用元件,手寫 h4 font-medium(category-templates.md「教學框的間距與標題」:產品範例不套用、範例裡的產品標題 font-medium) */}
              <h4 className="text-h6 font-medium mb-[var(--item-gap-label-desc-reading)]">訂閱電子報</h4>
              <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">每週五寄出新品與會員優惠,可隨時取消訂閱。</div>
              <Input placeholder="name@example.com" aria-label="電子郵件" />
            </AspectRatio>
          </div>
          <ExampleCaption warn>↑ 表單內容不該鎖 1/1 比例</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不重疊多層 AspectRatio"
          note="巢狀 AspectRatio 意義不明 — 外層比例與內層比例衝突時,結果無法預測"
        >
          <div className="w-[320px] border border-dashed border-error rounded-md p-[var(--layout-space-loose)]">
            <AspectRatio ratio={16 / 9} className="bg-muted rounded-md overflow-hidden">
              <AspectRatio ratio={1} className="bg-primary-subtle">
                <div className="w-full h-full flex items-center justify-center text-caption">
                  內層 1/1 被外層 16/9 壓縮
                </div>
              </AspectRatio>
            </AspectRatio>
          </div>
          <ExampleCaption warn>↑ 巢狀 AspectRatio 語意混亂,一律只包一層</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <p className="text-caption text-fg-muted max-w-[720px]">
          AspectRatio 無直接近親元件。語意「鎖死容器比例」是獨立 concern,不與其他 layout primitive 重疊
          (Box / flex / grid 都不鎖比例)。與 Skeleton 是<strong>疊用</strong>關係(見{' '}
          <StoryLink kind="Design System/Components/AspectRatio/設計原則" name="灰底占位與 Skeleton 的分界">灰底占位與 Skeleton 的分界</StoryLink>),不是替代關係。
        </p>
      </UsageSection>
    </TutorialPage>
  ),
}

// @story-history: 教「如何選 ratio」的決策邏輯(原則層),不是「5 個 ratio 長怎樣」
//   的視覺對照——後者 SSOT 在 anatomy「標準比例視覺對照」(StandardRatios)。此處只給判斷準則
//   + LinkTo,不重畫 5 張圖(per 2026-05-30 EXAMPLE_REDUNDANT prune,避免 3 file 各畫一次)。
const RATIO_RULES = [
  { label: '16/9', when: '橫向、寬螢幕,要「影片 / 電影」感但不到 ultra-wide', example: 'Airbnb listing hero、YouTube 縮圖、onboarding tour 截圖' },
  { label: '4/3', when: '橫向但要更方,容納更多垂直內容', example: 'Stripe product listing、Notion gallery cover' },
  { label: '1/1', when: 'feed grid 要對齊一致、無方向偏好', example: 'Instagram 貼文、Dribbble shot 縮圖' },
  { label: '3/4', when: '直向,呈現「站立」視覺', example: '人物 portrait、iOS App Store screenshot' },
  { label: '21/9', when: '極寬幅,強化 cinematic 視覺', example: '儀表板頂部的公告橫幅、活動頁首橫幅' },
]

export const RatioChoice: Story = {
  name: '如何選 ratio',
  render: () => (
    // 說明 → 準則列 → 附註 = tight(ExampleGroup:說明 / 附註都在替中間那組準則列命名);整頁外框 = 共用教學頁元件
    <TutorialPage>
      <ExampleGroup>
        <p className="text-caption text-fg-muted max-w-[720px]">
          先看內容方向(橫 / 方 / 直),再對到下方的判斷準則即可選定。五個 ratio 的並排視覺對照見{' '}
          <StoryLink kind="Design System/Components/AspectRatio/設計規格" name="標準比例視覺對照">設計規格 → 標準比例視覺對照</StoryLink>
          ,此處只講「怎麼選」的決策邏輯,不重畫圖。
        </p>

        {/* @layout-space-magic-ok: 判斷準則列之間 20px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
        <div className="flex flex-col gap-5 max-w-[720px]">
          {RATIO_RULES.map(r => (
            // @layout-space-magic-ok: 準則列內比例標籤 ↔ 說明 16px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
            <div key={r.label} className="flex gap-4 items-baseline">
              <div className="w-[60px] shrink-0 text-body font-mono font-bold text-foreground">{r.label}</div>
              <div className="flex-1">
                <div className="text-body text-foreground">{r.when}</div>
                <div className="text-caption text-fg-muted mt-[var(--item-gap-label-desc-reading)]">{r.example}</div>
              </div>
            </div>
          ))}
        </div>

        <ExampleCaption>
          偏離這五個標準 ratio 需提出理由——非標準比例會破壞 feed / grid 的視覺一致性。
        </ExampleCaption>
      </ExampleGroup>
    </TutorialPage>
  ),
}

export const ChildrenFillRule: Story = {
  name: 'children 要填滿容器',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="✅ 正確 — children 加 w-full h-full object-cover"
        note="AspectRatio 本身不強制 children 尺寸;consumer 必須加 w-full h-full 讓 children 佔滿 + object-cover 防變形"
      >
        <ExampleGroup className="w-[320px]">
          <AspectRatio ratio={16 / 9} className="bg-muted rounded-md overflow-hidden">
            <img
              src="https://picsum.photos/seed/fill-correct/800/450"
              alt=""
              className="w-full h-full object-cover"
            />
          </AspectRatio>
          <ExampleCaption>圖片填滿容器,裁切超出部分</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>

      <TutorialRule
        title="❌ 錯誤 — children 沒加 w-full h-full"
        note="img 預設 inline-size,不會撐滿容器 → AspectRatio 鎖的空間內出現空白"
      >
        <ExampleGroup className="w-[320px]">
          <AspectRatio ratio={16 / 9} className="bg-muted rounded-md overflow-hidden">
            <img
              src="https://picsum.photos/seed/fill-wrong/100/100"
              alt=""
            />
          </AspectRatio>
          <ExampleCaption warn>↑ 左上角小圖 + 大片空白</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const PlaceholderAndSkeleton: Story = {
  name: '灰底占位與 Skeleton 的分界',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="bg-muted — 簡單 placeholder 色(載入前的「空間佔位」)"
        note="AspectRatio 本身無色彩,consumer 慣例套 bg-muted 作為低成本 placeholder — 只表達「這裡會有圖」,無 loading 動態"
      >
        <ExampleGroup className="w-[320px]">
          <AspectRatio ratio={16 / 9} className="bg-muted rounded-md" />
          <ExampleCaption>靜態灰底 — 圖片尚未載入的預設色</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>

      <TutorialRule
        title="Skeleton — 明確的 loading state(脈動動畫)"
        note="當需要明確告訴使用者「正在載入」,AspectRatio 疊 Skeleton:AspectRatio 負責鎖比例,Skeleton 負責表達 loading 狀態"
      >
        <ExampleGroup className="w-[320px]">
          <AspectRatio ratio={16 / 9} className="rounded-md overflow-hidden">
            <Skeleton className="w-full h-full" />
          </AspectRatio>
          <ExampleCaption>AspectRatio(鎖比例)+ Skeleton(loading 動畫)</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>

      <TutorialRule
        title="分界 — 兩者可疊用,職責不同"
        note="AspectRatio = container 鎖比例(解決 CLS);Skeleton = loading state 視覺。「鎖比例」與「標示 loading」是兩個獨立問題,疊用是 慣用組合"
      >
        {/* @layout-space-magic-ok: 圖片格之間 12px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 是 gap-3;7ec9cb61 改成 gap-2 沒有依據,改回) */}
        <div className="grid grid-cols-3 gap-3 w-[480px]">
          {[1, 2, 3].map(i => (
            <AspectRatio key={i} ratio={1} className="rounded-md overflow-hidden">
              <Skeleton className="w-full h-full" />
            </AspectRatio>
          ))}
        </div>
        <ExampleCaption>↑ Product grid loading state — 三格 1/1 + Skeleton</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}
