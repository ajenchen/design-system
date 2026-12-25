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
import { CITY_PHOTOS, LAPTOP_NAME, LAPTOP_PHOTOS, demoPhoto, photoUnderText } from './_carousel-demo'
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
      {/* 按鈕比一行字高,對「品名 + 價格」兩行的中間,不對第一行(row-suffix.spec.md「三個位置」的列尾表) */}
      <div className="mt-[var(--layout-space-tight)] flex items-center justify-between">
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

// 兩則的情境說明放 docs(之前印在畫布上方);圖上的字用 on-emphasis(壓在照片 + 深色漸層上的白字),不用 text-white / opacity-*
// 只供量測(視覺標準圖、test-devmode-visual.mjs):讀者看設計原則「箭頭與指示點如何顯示」,同一組城市照片、同樣循環播放
export const HomepageHeroBanner = {
  name: '首頁主視覺橫幅',
  tags: ['test-only'],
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
                style={{ backgroundImage: photoUnderText(b.image) }}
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

const reviews = [
  { quote: '合約審核從三天縮短到半天，業務不用再追著法務問進度。', author: '林怡君', role: '營運經理' },
  { quote: '新人第一天就能自己找到範本，訓練時間少了一半。', author: '陳柏宇', role: '人資主管' },
  { quote: '每次改版都看得到差異，跟客戶來回討論清楚很多。', author: '張雅婷', role: '專案負責人' },
]

export const CustomerReviews = {
  name: '顧客評語輪播',
  parameters: {
    docs: { description: { story: '投影片是文字時，箭頭放在卡片外側並一直顯示，不會蓋住內容。箭頭和指示點沒有疊在照片上，配色跟著頁面的深淺色走。' } },
  },
  render: () => (
    <div className="max-w-[640px]">
      <Carousel aria-label="顧客評語" arrowPlacement="outside">
        <CarouselContent>
          {reviews.map((review) => (
            <CarouselItem key={review.author}>
              {/* @layout-space-magic-ok: 評語與署名是同一則話的內容和出處,固定 8(user 2026-12-22「第一行距離其下footnote 8px?」);下方 bottom 不跟上方同值,是讓開疊在卡片底緣的指示點(carousel.spec.md「箭頭在外側」) */}
              <div className="flex h-full flex-col gap-2 rounded-md border border-border bg-surface px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-bottom)]">
                <p className="text-body-lg">{review.quote}</p>
                <p className="text-body text-fg-secondary">{review.author}，{review.role}</p>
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
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const dot = await waitFor(() => {
      const found = canvasElement.querySelector('[aria-label="輪播指示器"] button')
      if (!found) throw new Error('指示點還沒出現')
      return found
    })
    const card = canvasElement.querySelector('[aria-roledescription="slide"]')!.getBoundingClientRect()
    for (const name of ['上一張', '下一張']) {
      const arrow = canvasElement.querySelector(`[aria-label="${name}"]`)!
      const box = arrow.getBoundingClientRect()
      await expect(box.right <= card.left + 16 || box.left >= card.right, `「${name}」在卡片外側`).toBe(true)
      await expect(getComputedStyle(arrow.parentElement!).opacity, `「${name}」沒滑過也看得到(含端點)`).toBe('1')
    }
    const probe = document.createElement('span')
    probe.style.color = 'var(--foreground)'
    canvasElement.append(probe)
    const pageInk = getComputedStyle(probe).color
    probe.remove()
    await expect(getComputedStyle(dot).backgroundColor, '頁面底色上的指示點用頁面的字色').toBe(pageInk)
  },
}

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

// 配色只看箭頭擺哪:疊在照片上 = 白點、深色底的按鈕,不跟頁面變;放外側 = 照頁面(carousel.spec.md「配色:疊在照片上,或放在頁面上」)
const COLOR_CASES = (['light', 'dark'] as const).flatMap((page) => (['inside', 'outside'] as const).map((arrows) => ({ page, arrows, label: `${page} ${arrows}` })))

export const PhotoColorsStayFixed = {
  name: '配色:照片上固定、文字卡照頁面(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-wrap gap-[var(--layout-space-loose)]">
      {COLOR_CASES.map((c) => (
        <div key={c.label} data-theme={c.page} className="text-foreground bg-canvas p-[var(--layout-space-loose)]">
          <Carousel aria-label={c.label} arrowPlacement={c.arrows} className="w-[240px]">
            <CarouselContent>
              {productImages.map((photo) => (
                <CarouselItem key={photo.label}>
                  {c.arrows === 'inside'
                    ? <img src={photo.image} alt={photo.label} className="h-[160px] w-full object-cover" />
                    : <div className="h-[160px] rounded-md border border-border bg-surface p-[var(--layout-space-tight)] text-body">{photo.label}</div>}
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious />
            <CarouselNext />
            <CarouselDots />
          </Carousel>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const tokenColor = (theme: string, token: string) => {
      const probe = document.createElement('span')
      probe.dataset.theme = theme
      probe.style.backgroundColor = token.startsWith('--') ? `var(${token})` : token
      canvasElement.append(probe)
      const value = getComputedStyle(probe).backgroundColor
      probe.remove()
      return value
    }
    for (const c of COLOR_CASES) {
      const root = canvasElement.querySelector(`[aria-label="${c.label}"]`)!
      const dots = await waitFor(() => {
        const found = [...root.querySelectorAll('[aria-label="輪播指示器"] button')]
        if (found.length !== productImages.length) throw new Error(`「${c.label}」指示點 ${found.length} 個`)
        return found
      })
      const onPhoto = c.arrows === 'inside'
      const ink = onPhoto ? 'dark' : c.page
      const [current, ...others] = dots
      await expect(getComputedStyle(current).backgroundColor, `「${c.label}」現張`).toBe(tokenColor(ink, '--foreground'))
      for (const other of others) await expect(getComputedStyle(other).backgroundColor, `「${c.label}」其他張`).toBe(tokenColor(ink, '--fg-muted'))
      await expect(dots.map((dot) => [dot.clientWidth, dot.clientHeight]), `「${c.label}」現張 24×6、其他 6×6`).toEqual([[24, 6], [6, 6], [6, 6], [6, 6]])
      const group = getComputedStyle(current.parentElement!)
      await expect([group.columnGap, group.backgroundColor], `「${c.label}」間距 6、沒有墊底`).toEqual(['6px', 'rgba(0, 0, 0, 0)'])
      const arrow = getComputedStyle(root.querySelector('[aria-label="下一張"]')!)
      await expect([arrow.backgroundColor, arrow.color, arrow.borderTopWidth], `「${c.label}」箭頭的底、圖示、邊框`)
        .toEqual(onPhoto ? [tokenColor('dark', 'color-mix(in oklab, var(--surface-raised) 85%, transparent)'), tokenColor('dark', '--foreground'), '0px'] : [tokenColor(c.page, '--surface'), tokenColor(c.page, '--foreground'), '1px'])
    }
  },
}
