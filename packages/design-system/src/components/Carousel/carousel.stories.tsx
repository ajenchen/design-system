// @story-history: Carousel 是 composite UX showcase(Hero banner + Product gallery 兩個 hero scenario)
// 而非 prop-variant control;互動 state 由 embla 內建處理(arrow visibility hover-revealed / dots active state)
// 在 hero story 內已 demonstrate。Trait gap pre-existing(非本 audit fix scope),allowlist for image-content fix。
import type { Meta } from '@storybook/react-vite'
import { expect, userEvent, waitFor } from 'storybook/test'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
} from './carousel'
import { CITY_PHOTOS, LAPTOP_NAME, LAPTOP_PHOTOS, demoPhoto } from './_carousel-demo'
import { Button } from '@/design-system/components/Button/button'
import { AspectRatio } from '@/design-system/components/AspectRatio/aspect-ratio'
import { Toaster, toast } from '@/design-system/components/Toast/toast'

const meta: Meta = {
  title: 'Design System/Components/Carousel/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '少量同類圖片需要逐張瀏覽時，用輪播。需要同時比較多張照片時，改用縮圖總覽。' } },
  },
}
export default meta

// ── Real-content data ────────────────────────────────────────────────────────

// 照片三層共用一份(./_carousel-demo.ts:為什麼用真實照片、每張照片的內容、seed 的找法與不寫 /id/<n>/ 的理由都寫在那裡)。
const heroBanners = CITY_PHOTOS.map((c) => ({ city: c.city, tagline: c.tagline, image: demoPhoto(c.seed, 960, 360) }))

// 同一台筆電的前四張;label = 這張拍的是什麼,給讀屏的圖片名稱用(畫面上不再疊手刻的角度標籤膠囊,張數由底下的指示點表達)。
const productImages = LAPTOP_PHOTOS.slice(0, 4).map((p) => ({ label: p.label, image: demoPhoto(p.seed, 480, 480) }))
const PRODUCT_NAME = LAPTOP_NAME


// ── Stories ─────────────────────────────────────────────────────────────────

// 兩則的情境說明放 docs(之前印在畫布上方);圖上的字用 on-emphasis(壓在照片 + 深色漸層上的白字),不用 text-white / opacity-*
export const HomepageHeroBanner = {
  name: '首頁主視覺橫幅',
  parameters: {
    docs: { description: { story: '移入指標或用 Tab 聚焦箭頭。瀏覽完四個推薦城市後，按下一張會回到第一個城市。' } },
  },
  render: () => (
    <div className="max-w-[960px]">
      <Carousel aria-label="推薦目的地" opts={{ loop: true }}>
        <CarouselContent>
          {heroBanners.map((b) => (
            <CarouselItem key={b.city}>
              <div
                // @layout-space-magic-ok: 主視覺圖上文字離圖邊 32px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
                className="relative h-[360px] rounded-md overflow-hidden flex items-end p-8 bg-cover bg-center"
                style={{ backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.05) 50%, rgba(0,0,0,0.6) 100%), url(${b.image})` }}
              >
                {/* @layout-space-magic-ok: 主視覺圖上小字 ↔ 城市名 ↔ 標語各 4px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 是各一個 mb-1,同值) */}
                <div className="text-on-emphasis relative z-10 flex flex-col gap-1">
                  <div className="text-caption font-medium">推薦目的地</div>
                  <div className="text-h2 font-bold">{b.city}</div>
                  <div className="text-body-lg">{b.tagline}</div>
                </div>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
        <CarouselDots />
      </Carousel>
    </div>
  ),
}

export const ProductImageGallery = {
  name: '商品圖片輪播',
  parameters: {
    docs: { description: { story: '切換筆電照片，觀察第一張與最後一張可用的箭頭。商品名稱、價格與購物車按鈕會留在原位。' } },
  },
  render: () => (
    <div className="max-w-[480px]">
      <Toaster />
      <Carousel aria-label={PRODUCT_NAME}>
        <CarouselContent>
          {productImages.map((img) => (
            <CarouselItem key={img.label}>
              <AspectRatio
                ratio={1}
                role="img"
                aria-label={`${PRODUCT_NAME} ${img.label}`}
                className="relative rounded-md overflow-hidden bg-cover bg-center"
                style={{ backgroundImage: `url(${img.image})` }}
              />
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
        <CarouselDots />
      </Carousel>
      <div className="mt-[var(--layout-space-tight)] flex items-baseline justify-between">
        <div>
          <div className="text-body font-medium">{PRODUCT_NAME}</div>
          <div className="text-caption text-fg-muted">NT$ 32,900</div>
        </div>
        {/* 頁面上的主要動作用預設 md(之前 sm 且按了沒反應);按下跳通知 */}
        <Button variant="primary" onClick={() => toast({ variant: 'success', title: '已加入購物車', description: `${PRODUCT_NAME} × 1` })}>加入購物車</Button>
      </div>
    </div>
  ),
}

// TestimonialCarousel / VerticalOrientation 範例於 2026-04-20 移除:
//   - TestimonialCarousel:箭頭直接覆蓋文字 card(text 佔滿卡片高度),
//     違反「箭頭 overlay 只覆蓋圖 / 背景,不壓文字」原則(見 principles story)。
//     純文字 carousel 若真要保留,應改為 arrows OUTSIDE the card(旁邊,非 overlay)
//     — 但該 layout 較少見,DS 不主動 demo
//   - VerticalOrientation:垂直輪播使用情境少見(story feed / 影片 feed 外難找),
//     且 embla 垂直模式在 a11y / touch gesture 上都次等,不值得做為 DS canonical
//     範例示範
//
// 如果 consumer 有這兩類需求,自己評估合適性 — DS 不 demo 等於不背書

// 垂直輪播:指示點在右側中央直排,不疊到底部中央的「下一張」(carousel.spec.md「Orientation」)
export const VerticalDotsClearArrows = {
  name: '垂直:指示點不疊到箭頭、點了會跳張(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <Carousel orientation="vertical" className="w-[320px]" aria-label={`${PRODUCT_NAME}照片`}>
      <CarouselContent className="h-[320px]">
        {productImages.map((photo) => (
          <CarouselItem key={photo.label}><img src={photo.image} alt={photo.label} className="h-[320px] w-full object-cover" /></CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
      <CarouselDots />
    </Carousel>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const box = (el: Element) => el.getBoundingClientRect()
    const dots = await waitFor(() => {
      const found = [...canvasElement.querySelectorAll('[aria-label="輪播指示器"] button')]
      if (found.length !== productImages.length) throw new Error(`指示點 ${found.length} 個`)
      return found
    })
    const arrows = [...canvasElement.querySelectorAll('[aria-label="上一張"], [aria-label="下一張"]')]
    await expect(arrows).toHaveLength(2)
    for (const dot of dots) for (const arrow of arrows) {
      const a = box(dot), b = box(arrow)
      const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top
      await expect(apart, `「${dot.getAttribute('aria-label')}」疊到「${arrow.getAttribute('aria-label')}」`).toBe(true)
    }
    await expect(new Set(dots.map((dot) => Math.round(box(dot).left))).size, '指示點排成一直排').toBe(1)
    await userEvent.click(dots[1])
    await waitFor(() => expect(dots.findIndex((dot) => dot.getAttribute('aria-current') === 'true'), '點第 2 個指示點,現張跟著變').toBe(1))
  },
}
