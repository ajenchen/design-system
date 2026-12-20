// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse + Vs*Rule into single 使用指引 story per refactor task (2026-04-26)
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
} from './carousel'
import { CITY_PHOTOS, LAPTOP_PHOTOS, demoPhoto } from './_carousel-demo'
import { Chip, ChipGroup } from '@/design-system/components/Chip/chip'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Carousel/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

// 樣本圖 = 展示頁「首頁主視覺橫幅」那四張城市照片,同一份資料(./_carousel-demo.ts)。之前是手寫 hex 漸層色塊 —— 展示頁 2026-05-16 已定案
// 「gradient 抽象 block 教不到真實裁切」改用真實照片,原則頁沒跟上。文字下方疊同一層由透明到半透明黑的漸層,讓白字壓在照片上讀得到。
// 2026-11-18 前本頁自己寫 seed/kyoto 等網址、註解寫「同一組」:展示頁換了照片,這裡沒跟上(京都配海鷗照,PV2 反駁 #2)→ 改成 import。
const cityPhotos = CITY_PHOTOS.map((c) => ({ label: c.city, image: demoPhoto(c.seed, 960, 360) }))
const photoBackground = (image: string) => `linear-gradient(180deg, rgba(0,0,0,0.05) 50%, rgba(0,0,0,0.6) 100%), url(${image})`

const PhotoSlide = ({ label, image, height = 160 }: { label: string; image: string; height?: number }) => (
  <div
    // @layout-space-magic-ok: 照片樣本卡文字離邊 20px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
    className="rounded-md overflow-hidden flex items-end p-5 text-on-emphasis bg-cover bg-center"
    style={{ backgroundImage: photoBackground(image), height }}
  >
    <div className="text-body-lg font-bold">{label}</div>
  </div>
)

/** 指示點樣本 = 真的 Carousel + CarouselDots(點距 / 寬度 / 顏色都是元件本身,不手抄 carousel.tsx 的點幾何)。
 *  反例只在「現張那一點」上覆寫成「同寬、只換色」—— 元件本身畫不出反例,覆寫是反例本身。 */
const DotsSample = ({ label, dotsClassName }: { label: string; dotsClassName?: string }) => (
  <Carousel aria-label={label} className="w-48">
    <CarouselContent>
      {cityPhotos.slice(0, 3).map((c) => (
        <CarouselItem key={c.label}>
          <div className="h-16 rounded-md bg-cover bg-center" style={{ backgroundImage: `url(${c.image})` }} />
        </CarouselItem>
      ))}
    </CarouselContent>
    <CarouselDots className={dotsClassName} />
  </Carousel>
)


const CATEGORY_OPTIONS = ['全部', '3C 家電', '居家生活', '服飾配件', '美妝保養', '食品飲料', '運動戶外', '圖書文具', '母嬰玩具']
/** 商品分類篩選列:DS ChipGroup 橫向捲動(可以真的勾選) */
function CategoryChipScroll() {
  const [selected, setSelected] = React.useState<string[]>(['全部'])
  return (
    <ChipGroup type="multiple" layout="scroll" aria-label="商品分類" value={selected} onValueChange={(v) => setSelected(v as string[])}>
      {CATEGORY_OPTIONS.map((label) => <Chip key={label} value={label}>{label}</Chip>)}
    </ChipGroup>
  )
}

// ── Stories ──────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>先想像使用者會說「再看下一張」，還是「我要找成員名單」。前者適合輪播，例如<StoryLink kind="Design System/Components/Carousel/展示" name="商品圖片輪播">同一商品的不同角度</StoryLink>。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>資料表需要同時核對多筆數值，請用 DataTable。</li>
          <li>不要讓重要資訊只出現在自動切換的圖片中。預設讓讀者決定閱讀速度，若要自動播放，必須提供暫停操作。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialRule title="按名稱切換畫面時用 Tabs" note="讀者可以直接找到成員，不必記住它是第幾頁。">
          <ExampleGroup className="w-[480px] max-w-full">
            <Tabs defaultValue="overview">
              <TabsList>
                <TabsTrigger value="overview">總覽</TabsTrigger>
                <TabsTrigger value="members">成員</TabsTrigger>
                <TabsTrigger value="settings">設定</TabsTrigger>
              </TabsList>
              <TabsContent value="overview">結帳流程改版已完成 8 項任務，剩下 3 項待驗收。</TabsContent>
              <TabsContent value="members">林怡君負責設計，陳冠宇負責開發。</TabsContent>
              <TabsContent value="settings">每週一寄送專案摘要給全體成員。</TabsContent>
            </Tabs>
          </ExampleGroup>
        </TutorialRule>
        <TutorialRule title="分類篩選列用水平捲動" note="使用者需要掃視並勾選多個分類，可讓標籤列在任意位置停下。">
          <div className="w-[480px] max-w-full">
            <CategoryChipScroll />
          </div>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ArrowHoverOnly: Story = {
  name: '箭頭與指示點如何顯示',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="讓箭頭避開文字"
        note="箭頭只疊在照片或背景上。把標題放在下緣，切換圖片時就能讀完城市名稱。"
      >
        <ExampleGroup className="w-[480px]">
          <Carousel opts={{ loop: true }}>
            <CarouselContent>
              {cityPhotos.map((c) => (
                <CarouselItem key={c.label}>
                  <PhotoSlide label={c.label} image={c.image} />
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious />
            <CarouselNext />
            <CarouselDots />
          </Carousel>
          <ExampleCaption>先移入指標，再移開並按 Tab。箭頭取得鍵盤焦點時仍然可見。</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>
      <TutorialRule title="以寬度標示目前位置" note="即使照片底色使色差不明顯，仍然能從指示點的形狀辨認目前是哪張。">
        <ExampleGroup>
          <DotsSample label="目前位置的指示點加寬" />
          <ExampleCaption>目前所在的指示點較寬。</ExampleCaption>
        </ExampleGroup>
        <ExampleGroup>
          <DotsSample label="僅以顏色標示位置" dotsClassName="[&>[aria-current=true]]:w-1.5 [&>[aria-current=true]]:bg-info" />
          <ExampleCaption warn>若只改顏色，相同寬度的點就難以辨認。</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const ItemCountLimit: Story = {
  name: '輪播適合放幾張照片',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="超過七張時，改用縮圖總覽"
        note="首頁主視覺建議最多五張，一般輪播建議最多七張。若讀者需要尋找某個角度，逐張翻找容易錯過。"
      >
        <ExampleGroup className="w-[480px]">
          <Carousel opts={{ loop: true }}>
            <CarouselContent>
              {cityPhotos.map((c) => (
                <CarouselItem key={c.label}>
                  <PhotoSlide label={c.label} image={c.image} />
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious />
            <CarouselNext />
            <CarouselDots />
          </Carousel>
          <ExampleCaption>4 張推薦目的地 · 使用者記得住 · dots 清晰</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>

      <TutorialRule
        title="❌ 不要把 carousel 當 gallery 用"
        note="超過 7 張,使用者『找不到特定項』——不記得想看的那張在第幾張,要按多次才到。dots 也變得過密難以點擊。應改用 Grid(一眼看全)或 thumbnail + preview pattern。"
      >
        <ExampleGroup className="w-[600px] max-w-full">
          {/* 8 張商品總覽 = 展示頁「商品圖片輪播」那台筆電的八張照片(同一份資料,./_carousel-demo.ts;輪播只用前四張) */}
          {/* @layout-space-magic-ok: 相簿縮圖格之間 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
          <div className="grid grid-cols-4 gap-2">
            {LAPTOP_PHOTOS.map((p) => (
              <div key={p.seed} role="img" aria-label={p.label} className="aspect-square rounded-md bg-cover bg-center" style={{ backgroundImage: `url(${demoPhoto(p.seed, 240, 240)})` }} />
            ))}
          </div>
          <ExampleCaption>八張筆電照片同時呈現，讀者可以直接比較俯視與側面。</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}
