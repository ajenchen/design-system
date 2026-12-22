import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChevronRight } from 'lucide-react'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
} from './carousel'
import { CITY_PHOTOS, demoPhoto } from './_carousel-demo'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Desc, DocTable, H3, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

const meta: Meta = {
  title: 'Design System/Components/Carousel/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── Sample slides ────────────────────────────────────────────────────────────
// 展示 / 設計原則 / 設計規格三層用同一組真實照片,資料只住 ./_carousel-demo.ts(為什麼用真實照片、seed 怎麼找的都寫在那裡)。
// 2026-11-18 前本頁自己寫 seed/kyoto 等網址:展示頁因稽核 A113 換了照片,這裡沒跟上(「推薦目的地 京都」配海鷗照,PV2 反駁 #2);
// 這段註解原本還寫「設計原則層刻意用輕量 gradient placeholder、media 來源與此二層不同」—— 原則頁早已改用同一組照片,一併刪。
// 註:ColorMatrix「視覺樣本」cell 刻意保留純色 swatch(深色、淺色主題的 bg-surface-raised)——那是 token 色票,非 slide 內容,
// 用純色才能精準標三階字色。深色那塊 = 照片上(固定白點),淺色那塊 = 放在淺色頁面上。

const slides = CITY_PHOTOS.map((c) => ({ label: c.city, image: demoPhoto(c.seed, 720, 360) }))

const SampleSlide = ({ label, image, height = 240 }: { label: string; image: string; height?: number }) => (
  <div
    className="rounded-md overflow-hidden flex items-end p-6 text-on-emphasis bg-cover bg-center"
    style={{ backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.05) 50%, rgba(0,0,0,0.6) 100%), url(${image})`, height }}
  >
    <div className="relative z-10">
      <div className="text-caption">推薦目的地</div>
      <div className="text-h3 font-bold">{label}</div>
    </div>
  </div>
)

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>輪播結構</H3>
        <Desc>圖片在可視區內滑動，箭頭與指示點固定在可視區上方。這組照片會循環播放，最後一張仍可往後切換。</Desc>
        <div className="max-w-[640px]">
          <Carousel opts={{ loop: true }}>
            <CarouselContent>
              {slides.map((s) => (
                <CarouselItem key={s.label}>
                  <SampleSlide label={s.label} image={s.image} />
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious />
            <CarouselNext />
            <CarouselDots />
          </Carousel>
        </div>
      </div>

      <div>
        <H3>結構說明</H3>
        <DocTable>
            <thead><tr><Th>區塊</Th><Th>角色</Th><Th>關鍵 CSS</Th></tr></thead>
            <tbody>
              <tr><Td mono>Carousel</Td><Td>根容器(role=region),onKeyDownCapture 鍵盤導覽,提供 context</Td><Td mono>relative · group/carousel</Td></tr>
              <tr><Td mono>CarouselContent</Td><Td>掛 Embla ref 的 overflow-hidden 視窗,內層 flex 排列 slides</Td><Td mono>overflow-hidden + flex(-ml-4)</Td></tr>
              <tr><Td mono>CarouselItem</Td><Td>單張 slide(role=group, aria-roledescription=slide)</Td><Td mono>shrink-0 grow-0 basis-full · pl-4</Td></tr>
              <tr><Td mono>CarouselPrevious</Td><Td>左箭頭,移入指標或鍵盤聚焦時顯示</Td><Td mono>absolute left-3 top-1/2 · opacity-0 → hover 100%</Td></tr>
              <tr><Td mono>CarouselNext</Td><Td>右箭頭,移入指標或鍵盤聚焦時顯示</Td><Td mono>absolute right-3 top-1/2 · opacity-0 → hover 100%</Td></tr>
              <tr><Td mono>CarouselDots</Td><Td>底部中央指示器(scrollSnaps &gt; 1 才渲染)</Td><Td mono>absolute bottom-3 left-1/2</Td></tr>
            </tbody>
          </DocTable>
      </div>

      <div>
        <H3>屬性速查</H3>
        <DocTable>
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['arrowPlacement', "'inside'|'outside'", "'inside'", '箭頭疊在照片上，或放在文字卡外側並一直顯示。配色跟著它走'],
                ['orientation', "'horizontal'|'vertical'", "'horizontal'", '水平使用左右方向鍵，垂直使用上下方向鍵'],
                ['opts', 'EmblaOptionsType', '—', <>Embla options(<code>loop</code>、<code>align</code>、<code>dragFree</code> 等)</>],
                ['plugins', 'EmblaPluginType[]', '—', '如加入自動播放外掛，必須提供暫停操作'],
                ['setApi', '(api: CarouselApi) => void', '—', '取得輪播實例，以便從外部切換圖片'],
              ].map(([p, t, d, desc]) => (
                <tr key={p as string}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器 — hover 顯示行為藍圖
   ═══════════════════════════════════════════════════════════════════════════ */

const InspectorInner = () => {
  const [simulateHover, setSimulateHover] = useState(false)

  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-[560px]">
      <div className="flex items-center gap-3">
        <span className="text-caption text-fg-muted">箭頭顯示:</span>
        <SegmentedControl
          size="sm"
          aria-label="箭頭顯示"
          value={simulateHover ? 'shown' : 'hidden'}
          onValueChange={(v) => setSimulateHover(v === 'shown')}
        >
          <SegmentedControlItem value="hidden">預設</SegmentedControlItem>
          <SegmentedControlItem value="shown">固定顯示</SegmentedControlItem>
        </SegmentedControl>
      </div>

      <Carousel opts={{ loop: true }}>
        <CarouselContent>
          {slides.slice(0, 3).map((s) => (
            <CarouselItem key={s.label}>
              <SampleSlide label={s.label} image={s.image} height={200} />
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious wrapperClassName={simulateHover ? 'opacity-100' : undefined} />
        <CarouselNext wrapperClassName={simulateHover ? 'opacity-100' : undefined} />
        <CarouselDots />
      </Carousel>
      <DocTable>
        <thead><tr><Th>部位</Th><Th>位置與顯示條件</Th></tr></thead>
        <tbody>
          <tr><Td>切換箭頭</Td><Td>左右各內縮 12px，垂直置中。{simulateHover ? '目前固定顯示。' : '指標移入或鍵盤聚焦時顯示。'}</Td></tr>
          <tr><Td>指示點</Td><Td>底部內縮 12px，水平置中，選中時寬度增加至 24px。</Td></tr>
        </tbody>
      </DocTable>
    </div>
  )
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => (
    <div className="flex flex-col gap-4">
      <div>
        <H3>檢查箭頭位置</H3>
        <Desc>切到「固定顯示」後逐張檢查，確認兩側的箭頭沒有遮住照片上的標題。</Desc>
      </div>
      <InspectorInner />
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表
   ═══════════════════════════════════════════════════════════════════════════ */

/** 指示點樣本:左 = 照片上(固定深色主題的白點),右 = 淺色頁面上 */
const DotSwatches = ({ dot }: { dot: string }) => (
  <div className="flex gap-2">
    {(['dark', 'light'] as const).map((theme) => (
      <div key={theme} data-theme={theme} className="bg-surface-raised text-foreground border border-border p-4 rounded-md">
        <span className={`block h-1.5 rounded-full bg-current ${dot}`} />
      </div>
    ))}
  </div>
)

/** 疊在照片上的箭頭樣本:跟元件同一組樣式(固定深色主題) */
const ArrowSwatch = ({ hover = false }: { hover?: boolean }) => (
  <span data-theme="dark" className={`flex size-8 items-center justify-center rounded-full bg-surface-raised/85 text-foreground ${hover ? 'bg-interaction-hover' : ''}`}>
    <ChevronRight size={16} aria-hidden />
  </span>
)

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>疊在照片上的箭頭</H3>
        <Desc>圓形的按鈕，固定用深色主題的浮層底加 85% 透明度，沒有邊框，也沒有陰影，頁面切換深淺色時不變。圖示永遠跟目前的指示點同色，滑過時只有底亮一點。</Desc>
        <DocTable>
            <thead><tr><Th>State</Th><Th>Fill</Th><Th>Stroke</Th><Th>Opacity</Th><Th>視覺樣本</Th></tr></thead>
            <tbody>
              <tr>
                <Td mono>default</Td>
                <Td mono>bg-surface-raised/85</Td>
                <Td mono>—</Td>
                <Td mono>0(隱藏)</Td>
                <Td><ArrowSwatch /></Td>
              </tr>
              <tr>
                <Td mono>group-hover</Td>
                <Td mono>bg-surface-raised/85</Td>
                <Td mono>—</Td>
                <Td mono>1(顯示)</Td>
                <Td><ArrowSwatch /></Td>
              </tr>
              <tr>
                <Td mono>hover(button 自身)</Td>
                <Td mono>bg-surface-raised/85<br />疊 bg-interaction-hover</Td>
                <Td mono>—</Td>
                <Td mono>1</Td>
                <Td><ArrowSwatch hover /></Td>
              </tr>
              <tr>
                <Td mono>focus-visible</Td>
                <Td mono>bg-surface-raised/85</Td>
                <Td mono>outline 2px --ring，外移 2px</Td>
                <Td mono>1(強制顯示 / a11y)</Td>
                <Td><ArrowSwatch /></Td>
              </tr>
              <tr>
                <Td mono>disabled(邊界)</Td>
                <Td mono>—</Td>
                <Td mono>—</Td>
                <Td mono>0 + pointer-events-none</Td>
                <Td mono>—</Td>
              </tr>
            </tbody>
          </DocTable>
      </div>

      <div>
        <H3>放在頁面上的箭頭</H3>
        <Desc>除了圓形，其餘跟一般的 tertiary 按鈕一樣，跟著頁面的深淺色走。</Desc>
        <DocTable>
            <thead><tr><Th>State</Th><Th>Fill</Th><Th>Stroke</Th><Th>Opacity</Th></tr></thead>
            <tbody>
              <tr>
                <Td mono>default</Td>
                <Td mono><TokenCell token="--surface" /></Td>
                <Td mono><TokenCell token="--border" /></Td>
                <Td mono>1</Td>
              </tr>
              <tr>
                <Td mono>hover(button 自身)</Td>
                <Td mono><TokenCell token="--surface" /></Td>
                <Td mono>text/border → --primary-hover</Td>
                <Td mono>1</Td>
              </tr>
              <tr>
                <Td mono>focus-visible</Td>
                <Td mono><TokenCell token="--surface" /></Td>
                <Td mono>outline 2px --ring，外移 2px</Td>
                <Td mono>1</Td>
              </tr>
              <tr>
                <Td mono>disabled(邊界)</Td>
                <Td mono>transparent</Td>
                <Td mono><TokenCell token="--border" /></Td>
                <Td mono>1(停用，不消失)</Td>
              </tr>
            </tbody>
          </DocTable>
      </div>

      <div>
        <H3>指示點</H3>
        <Desc>目前的指示點較寬，指標移入時保持原色。其他指示點較淡，移入時更明顯。疊在照片上時固定白色（樣本左邊），放在文字卡上時用頁面的字色（樣本右邊是淺色模式）。</Desc>
        <DocTable>
            <thead><tr><Th>State</Th><Th>Width × Height</Th><Th>Fill</Th><Th>視覺樣本</Th></tr></thead>
            <tbody>
              <tr>
                <Td mono>inactive</Td>
                <Td mono>6 × 6 px</Td>
                <Td mono>text-fg-muted</Td>
                <Td>
                  <DotSwatches dot="w-1.5 text-fg-muted" />
                </Td>
              </tr>
              <tr>
                <Td mono>hover</Td>
                <Td mono>6 × 6 px</Td>
                <Td mono>text-fg-secondary</Td>
                <Td>
                  <DotSwatches dot="w-1.5 text-fg-secondary" />
                </Td>
              </tr>
              <tr>
                <Td mono>active</Td>
                <Td mono>24 × 6 px</Td>
                <Td mono>text-foreground</Td>
                <Td>
                  <DotSwatches dot="w-6 text-foreground" />
                </Td>
              </tr>
            </tbody>
          </DocTable>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. 尺寸對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>固定尺寸</H3>
        <Desc>箭頭沿用按鈕尺寸，指示點維持固定大小。圖片高度由外層版面或長寬比決定。</Desc>
        <DocTable>
            <thead><tr><Th>元素</Th><Th>Size</Th><Th>理由</Th></tr></thead>
            <tbody>
              <tr>
                <Td mono>Arrow button</Td>
                <Td mono>size="md"(h-field-md,default/md 32px / lg 36px)</Td>
                <Td>按鈕隨欄位尺寸設定調整，保持圓形。</Td>
              </tr>
              <tr>
                <Td mono>Arrow icon</Td>
                <Td mono>size={'{16}'}</Td>
                <Td>與 Button size sm/md 的 icon size 一致</Td>
              </tr>
              <tr>
                <Td mono>Arrow offset</Td>
                <Td mono>left-3 / right-3(12px)</Td>
                <Td>離 slide 邊緣 12px,不貼邊也不過度侵入內容</Td>
              </tr>
              <tr>
                <Td mono>Dot inactive</Td>
                <Td mono>6 × 6 px</Td>
                {/* 命中區實作 = carousel.tsx#CarouselDots;規則 = ds-canonical/references/hit-area-canonical.md「線與點」(原文「符合 minimum touch target」已於 2026-09-24 撤回) */}
                <Td>可點範圍上下各增加 9px，左右各增加 3px，避免和相鄰指示點重疊。</Td>
              </tr>
              <tr>
                <Td mono>Dot active</Td>
                <Td mono>24 × 6 px</Td>
                <Td>寬度變化 4× 提供明確焦點;對色弱友善</Td>
              </tr>
              <tr>
                <Td mono>Dot gap</Td>
                <Td mono>gap-1.5(6px)</Td>
                <Td>dot 間距與 dot 尺寸同值,視覺節奏平均</Td>
              </tr>
              <tr>
                <Td mono>Dots offset</Td>
                <Td mono>bottom-3(12px)</Td>
                <Td>與 arrow offset 對稱</Td>
              </tr>
            </tbody>
          </DocTable>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. 狀態行為
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>切換到第一張與最後一張</H3>
        <Desc>點指示點直接換圖。非循環模式下，到達端點時會隱藏不能再前進的箭頭。若用鍵盤按到端點，該箭頭會保留至焦點離開。</Desc>
        <div className="max-w-[560px]">
          <Carousel>
            <CarouselContent>
              {slides.slice(0, 3).map((s) => (
                <CarouselItem key={s.label}>
                  <SampleSlide label={s.label} image={s.image} height={200} />
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious />
            <CarouselNext />
            <CarouselDots />
          </Carousel>
        </div>
      </div>
      <div>
        <H3>只有一張照片</H3>
        <Desc>只有一個停靠位置時，指示點會自動省略，兩側箭頭也無法操作。</Desc>
        <div className="max-w-[560px]">
          <Carousel>
            <CarouselContent>
              <CarouselItem>
                <SampleSlide label={slides[0].label} image={slides[0].image} height={200} />
              </CarouselItem>
            </CarouselContent>
            <CarouselPrevious />
            <CarouselNext />
            <CarouselDots />
          </Carousel>
        </div>
      </div>
    </div>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      {/* 標題 → 一段文字 = tight(內容之間本來就是 tight;A4 甲,寫死 mb-2 改 token、跟著密度)。出處(不給讀者看):carousel.spec.md「A11y 預設」 */}
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <p>輪播是具名的 <code>region</code>，每張投影片是 <code>group</code>。自訂 <code>aria-label</code> 時請保留可辨識的名稱與位置。指示點是一組按鈕，<code>aria-current="true"</code> 表示目前位置。</p>
      <p>按 Tab 依序移到可用的箭頭和各個指示點，按 Enter 或空白鍵啟動。焦點在輪播裡時，用左右方向鍵換圖，垂直輪播則用上下方向鍵。鍵盤聚焦時箭頭會顯示，即使到了端點也會保留到焦點離開。</p>
    </div>
  ),
}
