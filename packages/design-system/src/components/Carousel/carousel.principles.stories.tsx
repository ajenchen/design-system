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
import { CITY_PHOTOS, LAPTOP_PHOTOS, SEASIDE_PHOTOS, demoPhoto } from './_carousel-demo'
import { Chip, ChipGroup } from '@/design-system/components/Chip/chip'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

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
    className="rounded-md overflow-hidden flex items-end p-5 bg-cover bg-center"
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

/** 亮底照片樣本:同一組海邊照片,只差主題 */
const SeasideSample = ({ label, theme }: { label: string; theme?: 'light' }) => (
  <Carousel aria-label={label} theme={theme} className="w-60">
    <CarouselContent>
      {SEASIDE_PHOTOS.map((photo) => (
        <CarouselItem key={photo.label}>
          <div role="img" aria-label={photo.label} className="h-40 rounded-md bg-cover bg-center" style={{ backgroundImage: `url(${demoPhoto(photo.seed, 480, 480)})` }} />
        </CarouselItem>
      ))}
    </CarouselContent>
    <CarouselPrevious wrapperClassName="opacity-100" />
    <CarouselNext wrapperClassName="opacity-100" />
    <CarouselDots />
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
        <DocText>先想像使用者會說「再看下一張」，還是「我要找成員名單」。前者適合輪播，例如<StoryLink kind="Design System/Components/Carousel/展示" name="商品圖片輪播">同一商品的不同角度</StoryLink>。</DocText>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>資料表需要同時核對多筆數值，請用 DataTable。</li>
          <li>不要讓重要資訊只出現在自動切換的圖片中。預設讓讀者決定閱讀速度，若要自動播放，必須提供暫停操作。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>要直接找到成員名單，用 <StoryLink kind="Design System/Components/Tabs/設計原則" name="使用指引">Tabs</StoryLink> 按名稱切換，省去逐頁翻找。</DocText>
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
        <ExampleGroup className="w-[480px] max-w-full">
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
      <TutorialRule
        title="整個輪播固定一個主題"
        note="照片輪播預設固定深色主題，頁面切換深淺色時也不變。整組都是亮底照片時，改成固定淺色主題。疊在照片上的箭頭和指示點有不透明的底，放在頁面或文字卡片上的就用一般配色。同一組照片的明暗要一致，底部中央和左右兩側會被指示點和箭頭蓋住，不放重要內容。"
      >
        <ExampleGroup>
          <SeasideSample label="海景民宿，淺色主題" theme="light" />
          <ExampleCaption>照片偏亮，固定淺色主題，箭頭和指示點融入畫面。</ExampleCaption>
        </ExampleGroup>
        <ExampleGroup>
          <SeasideSample label="海景民宿，沿用預設" />
          <ExampleCaption warn>同一組照片沿用預設的深色主題，箭頭和指示點比照片還搶眼。</ExampleCaption>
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
        title="需要比較不同角度時，並排顯示縮圖"
        note={<>首頁主視覺建議最多五張，一般輪播最多七張。對照<StoryLink kind="Design System/Components/Carousel/展示" name="商品圖片輪播">四張商品照的輪播</StoryLink>，照片多時直接從縮圖找角度更快。</>}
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
