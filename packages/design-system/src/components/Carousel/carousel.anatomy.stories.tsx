// @anatomy-rationale: (2026-12-24 複查)
//   StateBehavior N/A — 到首尾、循環與只有一張時的變化,都在「元件檢閱器」用開關切換。
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
} from './carousel'
import { CITY_PHOTOS, demoPhoto, photoUnderText } from './_carousel-demo'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { DocTable, DocText, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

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
// 用純色才能精準標三階字色。

const slides = CITY_PHOTOS.map((c) => ({ label: c.city, image: demoPhoto(c.seed, 720, 360) }))

const SampleSlide = ({ label, image, height = 240 }: { label: string; image: string; height?: number }) => (
  <div
    className="rounded-md overflow-hidden flex items-end p-6 text-on-emphasis bg-cover bg-center"
    style={{ backgroundImage: photoUnderText(image), height }}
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

const PARTS: readonly (readonly [part: React.ReactNode, note: React.ReactNode])[] = [
  [<code>CarouselItem</code>, <>一張投影片，預設占滿可視寬度。<code>basis-full · pl-4</code></>],
  [<code>CarouselPrevious</code>, <>左箭頭，疊在圖片上時，移入指標或鍵盤聚焦才顯示。<code>absolute left-3 top-1/2</code></>],
  [<code>CarouselNext</code>, <>右箭頭，顯示條件相同。<code>absolute right-3 top-1/2</code></>],
  [<code>CarouselDots</code>, <>底部中央的指示點，有兩個以上停靠位置才出現。<code>absolute bottom-3 left-1/2</code></>],
  [<code>Carousel</code>, <>最外層，負責鍵盤換圖。<code>role="region"</code></>],
  [<code>CarouselContent</code>, <>可視區。圖片在裡面滑動，箭頭與指示點不跟著動。<code>overflow-hidden</code></>],
]

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="部位" description={<>畫面見<StoryLink kind="Design System/Components/Carousel/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>，箭頭、循環與張數都能切換。</>}>
        <DocTable>
          <thead><tr><Th>元件</Th><Th>說明</Th></tr></thead>
          <tbody>
            {PARTS.map(([part, note], index) => <tr key={index}><Td className="whitespace-nowrap">{part}</Td><Td>{note}</Td></tr>)}
          </tbody>
        </DocTable>
      </ExampleSection>

      <ExampleSection title="屬性速查">
        <DocTable>
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['arrowPlacement', "'inside'|'outside'", "'inside'", '箭頭疊在照片上，或放在文字卡外側並一直顯示。配色跟著它走'],
                ['orientation', "'horizontal'|'vertical'", "'horizontal'", '水平使用左右方向鍵。垂直使用上下方向鍵，箭頭移到上下兩端，指示點在右側中央直排'],
                ['opts', 'EmblaOptionsType', '—', <>Embla options(<code>loop</code>、<code>align</code>、<code>dragFree</code> 等)</>],
                ['plugins', 'EmblaPluginType[]', '—', '如加入自動播放外掛，必須提供暫停操作'],
                ['setApi', '(api: CarouselApi) => void', '—', '取得輪播實例，以便從外部切換圖片'],
              ].map(([p, t, d, desc]) => (
                <tr key={p as string}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器 — hover 顯示行為藍圖
   ═══════════════════════════════════════════════════════════════════════════ */

/** 一組互斥選項:名稱 + 連體按鈕 */
const Choice = ({ label, value, options, onChange }: { label: string; value: string; options: Record<string, string>; onChange: (v: string) => void }) => (
  <div className="flex items-center gap-3">
    <SpecLabel>{label}</SpecLabel>
    <SegmentedControl size="sm" aria-label={label} value={value} onValueChange={onChange}>
      {Object.entries(options).map(([v, text]) => <SegmentedControlItem key={v} value={v}>{text}</SegmentedControlItem>)}
    </SegmentedControl>
  </div>
)

const InspectorInner = () => {
  const [arrows, setArrows] = useState('hidden')
  const [loop, setLoop] = useState('off')
  const [count, setCount] = useState('3')
  const arrowClass = arrows === 'shown' ? 'opacity-100' : undefined
  const single = count === '1'

  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-[560px]">
      <div className="flex flex-wrap gap-x-[var(--layout-space-loose)] gap-y-2">
        <Choice label="箭頭顯示" value={arrows} options={{ hidden: '預設', shown: '固定顯示' }} onChange={setArrows} />
        <Choice label="循環" value={loop} options={{ off: '關', on: '開' }} onChange={setLoop} />
        <Choice label="張數" value={count} options={{ 3: '3 張', 1: '1 張' }} onChange={setCount} />
      </div>

      <Carousel key={`${loop}|${count}`} opts={{ loop: loop === 'on' }}>
        <CarouselContent>
          {slides.slice(0, Number(count)).map((s) => (
            <CarouselItem key={s.label}>
              <SampleSlide label={s.label} image={s.image} height={200} />
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious wrapperClassName={arrowClass} />
        <CarouselNext wrapperClassName={arrowClass} />
        <CarouselDots />
      </Carousel>
      <DocTable>
        <thead><tr><Th>部位</Th><Th>位置與顯示條件</Th></tr></thead>
        <tbody>
          <tr>
            <Td>切換箭頭</Td>
            <Td>
              左右各內縮 12px，垂直置中。垂直輪播改在上下兩端。
              {single
                ? '只有一張時自動收起。放在卡片外側時，兩側讓出的位置也一起收掉。'
                : arrows === 'shown' ? '目前固定顯示。' : '指標移入或鍵盤聚焦時顯示。'}
              {!single && (loop === 'on'
                ? '循環時，最後一張仍可往後切換。'
                : '不循環時，到了第一張或最後一張，不能再前進的箭頭會隱藏，放在卡片外側時改成停用。用鍵盤按到端點，箭頭會留到焦點離開。')}
            </Td>
          </tr>
          <tr>
            <Td>指示點</Td>
            <Td>{single ? '只有一張時自動收起，不用另外判斷張數。' : '底部內縮 12px，水平置中，選中時寬度增加至 24px，點了直接換圖。垂直輪播改在右側中央直排，選中時加高。'}</Td>
          </tr>
        </tbody>
      </DocTable>
    </div>
  )
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="箭頭與指示點何時出現" description="切到「固定顯示」後逐張檢查，確認兩側的箭頭沒有遮住照片上的標題。切到最後一張，看右箭頭怎麼收起，再打開循環比較。">
      <InspectorInner />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表
   ═══════════════════════════════════════════════════════════════════════════ */

/** 指示點樣本:左 = 照片上(固定深色主題的白點),右 = 淺色頁面上 */
const DotSwatches = ({ dot }: { dot: string }) => (
  <div className="flex gap-2">
    {(['dark', 'light'] as const).map((theme) => (
      // @layout-space-magic-ok: 指示點的底色樣本(左 = 照片、右 = 淺色頁面),不是框住示範的外框(layoutSpace.spec.md 規則 1);內距是色樣自己的留白
      <div key={theme} data-theme={theme} className="bg-surface-raised text-foreground border border-border p-4 rounded-md">
        <span className={`hc-edge block h-1.5 rounded-full bg-current ${dot}`} />
      </div>
    ))}
  </div>
)

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="疊在照片上的箭頭" description="圓形的按鈕，固定用深色主題的浮層底加 85% 透明度，沒有邊框，也沒有陰影，頁面切換深淺色時不變。圖示永遠跟目前的指示點同色，滑過時只有底亮一點。實際的樣子在「元件檢閱器」切到「固定顯示」看。">
        <DocTable>
            <thead><tr><Th>State</Th><Th>Fill</Th><Th>Stroke</Th><Th>Opacity</Th></tr></thead>
            <tbody>
              <tr>
                <Td mono>default</Td>
                <Td mono>bg-surface-raised/85</Td>
                <Td mono>—</Td>
                <Td mono>0(隱藏)</Td>
              </tr>
              <tr>
                <Td mono>group-hover</Td>
                <Td mono>bg-surface-raised/85</Td>
                <Td mono>—</Td>
                <Td mono>1(顯示)</Td>
              </tr>
              <tr>
                <Td mono>hover(button 自身)</Td>
                <Td mono>bg-surface-raised/85<br />疊 bg-interaction-hover</Td>
                <Td mono>—</Td>
                <Td mono>1</Td>
              </tr>
              <tr>
                <Td mono>focus-visible</Td>
                <Td mono>bg-surface-raised/85</Td>
                <Td mono>outline 2px --ring，外移 2px</Td>
                <Td mono>1(強制顯示 / a11y)</Td>
              </tr>
              <tr>
                <Td mono>disabled(邊界)</Td>
                <Td mono>—</Td>
                <Td mono>—</Td>
                <Td mono>0 + pointer-events-none</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="放在頁面上的箭頭" description="除了圓形，其餘跟一般的 tertiary 按鈕一樣，跟著頁面的深淺色走。">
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
      </ExampleSection>

      <ExampleSection title="指示點" description="目前的指示點較寬，指標移入時保持原色。其他指示點較淡，移入時更明顯。疊在照片上時固定白色（樣本左邊），放在文字卡上時用頁面的字色（樣本右邊是淺色模式）。">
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
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. 尺寸對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="固定尺寸" description="箭頭沿用按鈕尺寸，指示點維持固定大小。圖片高度由外層版面或長寬比決定。">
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
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
// 出處(不給讀者看):carousel.spec.md「A11y 預設」
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>輪播是具名的 <code>region</code>，每張投影片是 <code>group</code>。自訂 <code>aria-label</code> 時請保留可辨識的名稱與位置。指示點是一組按鈕，<code>aria-current="true"</code> 表示目前位置。</DocText>
      <DocText>按 Tab 依序移到可用的箭頭和各個指示點，按 Enter 或空白鍵啟動。焦點在輪播裡時，用左右方向鍵換圖，垂直輪播則用上下方向鍵。焦點在輸入框或下拉選單上時，方向鍵留給它，不換圖。鍵盤聚焦時箭頭會顯示，即使到了端點也會保留到焦點離開。</DocText>
    </ExampleSection>
  ),
}
