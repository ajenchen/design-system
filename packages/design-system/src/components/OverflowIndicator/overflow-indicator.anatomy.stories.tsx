// @anatomy-rationale:
//   (複查 2026-11-30:範例仍是 ShapeMatrix、沒有 ColorMatrix / StateBehavior,觸發鈕仍是 tagVariants neutral,兩條理由成立)
//   ColorMatrix represented as ShapeMatrix — Trigger pill 色彩由 shape 決定
//     (circle = bg-secondary、tag = tagVariants neutral —— 兩者同一顆 --secondary),非獨立色彩變體。
//     ShapeMatrix(3.)已對照 shape × 色彩 token + consumer 場景。HoverCard
//     content 走深色 tooltip,色彩繼承 tooltip token。
//   StateBehavior N/A — Trigger pill 本身無 hover 視覺(hover 觸發 HoverCard
//     展開即是 state 表達);無 active / disabled;focus-visible ring 屬 a11y
//     focusable 修正(2026-06-01 #13,見 Accessibility story)非獨立視覺軸。openDelay /
//     closeDelay 等行為已於 Inspector 展示。HoverCard 內容互動由消費的內容
//     元件(Avatar / Tag)各自負責。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { OverflowIndicator } from './overflow-indicator'
import { Tag } from '@/design-system/components/Tag/tag'
import { Slider } from '@/design-system/components/Slider/slider'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Avatar, AVATAR_STACK_CLASS, AVATAR_STACK_ITEM_CLASS, avatarStackItemStyle } from '@/design-system/components/Avatar/avatar'
import { samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'

// 人員名片樣本 = stories-helpers/scene/person-card.tsx(全 DS story 一份)
const personHover = (name: string, src?: string) => samplePersonCard({ name, avatarSrc: src })
const P = { A: 'Alan Chen', B: 'Betty Wu', C: 'Charlie Lee' } as const
// 真實人像走照片名冊(stories-helpers/data/people.ts):與 dialog.stories.tsx MEMBERS 同名人物同一張臉
const P_SRC = { A: demoPersonPhoto(P.A, 48), B: demoPersonPhoto(P.B, 48), C: demoPersonPhoto(P.C, 48) } as const
import { H3, Desc, Td, Th, Swatch } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Internal/OverflowIndicator/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

type SizeKey = 'sm' | 'md' | 'lg'
type ShapeKey = 'circle' | 'tag'

const SIZES: SizeKey[] = ['sm', 'md', 'lg']
const SHAPES: ShapeKey[] = ['circle', 'tag']

// 真實隱藏項目池(reviewer / assignee 溢出情境;count 可調,超出池長度時循環)— 取代編號 placeholder
const HIDDEN_REVIEWERS = ['林思妤', '陳柏宇', 'Aisha Khan', '黃冠霖', 'Diego Santos', '王品澄', 'Nadia Petrova', '張哲瑋']

// 規格頁的 +N 浮層裡放真的內容(稽核 L085「換成真實內容(隱藏的人名 / 標籤…)」),不寫「預覽」「N 人隱藏」這種佔位字。
// 圓形 = 隱藏的人:每人一列的名字,與已發布版(main ec7466f5)元件檢閱器同一份寫法 —— 人員清單長相(每人一列 / 人員 Tag 橫排)
// 待 user 決定(稽核 M083),決定前不在規格頁先改成其中一種。標籤形 = 隱藏的標籤:同產品 OverflowTagList 的預設(`<Tag size="sm">`)。
const HIDDEN_LABELS = ['付款流程', '前端', 'QA', '無障礙', '效能', '設計審查', '文件', '後端']
function HiddenPeople({ count }: { count: number }) {
  return (
    <div className="flex flex-col gap-1 text-caption min-w-[140px]">
      {Array.from({ length: Math.min(count, 8) }).map((_, i) => (
        <span key={i}>{HIDDEN_REVIEWERS[i % HIDDEN_REVIEWERS.length]}</span>
      ))}
      {count > 8 && <span className="text-fg-muted">…及其他 {count - 8} 位</span>}
    </div>
  )
}
function HiddenItems({ shape, count }: { shape: ShapeKey; count: number }) {
  if (shape === 'circle') return <HiddenPeople count={count} />
  return (
    <>
      {HIDDEN_LABELS.slice(0, Math.min(count, HIDDEN_LABELS.length)).map((label) => (
        <Tag key={label} size="sm">{label}</Tag>
      ))}
      {count > HIDDEN_LABELS.length && <span>另有 {count - HIDDEN_LABELS.length} 項</span>}
    </>
  )
}

// font-size 依 shape 分流(re-verified 2026-07-04):circle shape 走元件內建 triggerText
// map(overflow-indicator.tsx:29-33),tag shape 走 tagVariants({ size })(tag.tsx:43-47)。
// circleText / tagText 兩欄分別對應,避免把 circle-only 字級當成兩 shape 通用。
const SIZE_SPECS: Record<
  SizeKey,
  { height: string; heightPx: number; circleText: string; circleTextPx: number; tagText: string; tagTextPx: number }
> = {
  sm: { height: 'h-5 min-w-5', heightPx: 20, circleText: 'text-[10px]', circleTextPx: 10, tagText: 'text-caption', tagTextPx: 12 },
  md: { height: 'h-6 min-w-6', heightPx: 24, circleText: 'text-caption', circleTextPx: 12, tagText: 'text-body', tagTextPx: 14 },
  lg: { height: 'h-6 min-w-6', heightPx: 24, circleText: 'text-caption', circleTextPx: 12, tagText: 'text-body', tagTextPx: 14 },
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. Overview
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>計數與預覽</H3>
        <Desc><code>count</code> 是未顯示的項目數。滑過或聚焦計數時，<code>HoverCard</code> 會顯示傳入的 <code>children</code>。</Desc>
        <OverflowIndicator count={3} shape="tag" size="md">
          <HiddenItems shape="tag" count={3} />
        </OverflowIndicator>
      </div>

      <div>
        <H3>結構</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>層</Th>
                <Th>角色</Th>
                <Th>元素 / token</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>Trigger(circle)</Td>
                <Td>Avatar stack 尾端 +N pill(接在頭像後面時,被左邊那顆蓋住的地方挖空)</Td>
                <Td mono>rounded-full · 內層圓 bg-secondary · text-foreground</Td>
              </tr>
              <tr>
                <Td mono>Trigger(tag)</Td>
                <Td>Tag 組尾端 +N</Td>
                <Td mono>tagVariants{`{ color: 'neutral', size }`}</Td>
              </tr>
              <tr>
                <Td mono>HoverCardContent</Td>
                <Td>展開容器(深色 tooltip 風格)</Td>
                <Td mono>HOVER_CARD_TOOLTIP_SURFACE_CLASS(bg-tooltip · text-foreground · rounded-lg)· data-theme="dark"</Td>
              </tr>
              <tr>
                <Td mono>ShrinkWrapList</Td>
                <Td>內部 flex-wrap 容器,自動量測最大 row 寬度避免 overflow</Td>
                <Td mono>flex flex-wrap gap-1 p-2 max-w-[280px]</Td>
              </tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>Props 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>Prop</Th>
                <Th>Type</Th>
                <Th>Default</Th>
                <Th>說明</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>count</Td>
                <Td mono>number</Td>
                <Td>—(必填)</Td>
                <Td>未顯示的項目數。小於或等於零就不顯示計數。</Td>
              </tr>
              <tr>
                <Td mono>shape</Td>
                <Td mono>'circle' | 'tag'</Td>
                <Td mono>'circle'</Td>
                <Td>計數形狀</Td>
              </tr>
              <tr>
                <Td mono>size</Td>
                <Td mono>'sm' | 'md' | 'lg'</Td>
                <Td mono>'md'</Td>
                <Td>計數尺寸</Td>
              </tr>
              <tr>
                <Td mono>children</Td>
                <Td mono>ReactNode</Td>
                <Td>—(必填)</Td>
                <Td>HoverCard 內展開的隱藏內容</Td>
              </tr>
              <tr>
                <Td mono>className</Td>
                <Td mono>string</Td>
                <Td mono>undefined</Td>
                <Td>額外套到 trigger pill 上(頭像堆疊不需要:疊合幾何由 Avatar 的堆疊 SSOT 負責)</Td>
              </tr>
              {/* 2026-10-21 r1b fields F7:以下兩個 prop 2026-09-30 / 10-07 加進 overflow-indicator.tsx,速查表沒跟上 */}
              <tr>
                <Td mono>onContentMouseDown</Td>
                <Td mono>MouseEventHandler</Td>
                <Td mono>undefined</Td>
                <Td>按在浮出清單上的 mousedown:讓使用端把「按在自己的零件上焦點不動」延伸到這張卡(Combobox 搜尋框、AgentPanel 輸入盒握著焦點時按卡裡的 ×)</Td>
              </tr>
              <tr>
                <Td mono>contentId</Td>
                <Td mono>string</Td>
                <Td mono>undefined</Td>
                <Td>浮出清單的 id:讓使用端把這張卡算成同一個欄位的零件(Combobox 按卡裡的 × 不算離開欄位)</Td>
              </tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. Inspector
   ═══════════════════════════════════════════════════════════════════════════ */

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => <OverflowInspector />,
}

function OverflowInspector() {
  const [shape, setShape] = useState<ShapeKey>('circle')
  const [size, setSize] = useState<SizeKey>('md')
  const [count, setCount] = useState(5)

  const spec = SIZE_SPECS[size]
  // font-size 隨 shape 不同:circle 走 triggerText map、tag 走 tagVariants
  const textClass = shape === 'tag' ? spec.tagText : spec.circleText
  const textPx = shape === 'tag' ? spec.tagTextPx : spec.circleTextPx

  return (
    <div className="grid grid-cols-[1fr_320px] gap-8 max-w-5xl">
      <ExampleStack>
        <div>
          <H3>即時預覽</H3>
          <div className="p-6 rounded-md border border-divider bg-muted flex items-center gap-4">
            <span className="text-caption text-fg-muted">滑過或聚焦查看預覽</span>
            <OverflowIndicator count={count} shape={shape} size={size}>
              <HiddenItems shape={shape} count={count} />
            </OverflowIndicator>
          </div>
        </div>

        <div>
          <H3>尺寸藍圖</H3>
          <div className="border border-divider rounded-md p-4 bg-muted text-footnote text-fg-secondary">
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2">
              <dt className="font-medium text-foreground">設定</dt>
              <dd><code>shape={shape}</code>、<code>size={size}</code></dd>
              <dt className="font-medium text-foreground">觸發器</dt>
              <dd><code>+{count}</code> pill；高度與最小寬度皆為 <code>{spec.height}</code>（{spec.heightPx}px）</dd>
              <dt className="font-medium text-foreground">字級</dt>
              <dd><code>{textClass}</code>（{textPx}px，{shape} shape）</dd>
              <dt className="font-medium text-foreground">展開內容</dt>
              <dd><code>HoverCardContent</code> 使用 dark tooltip surface；清單以 <code>flex-wrap gap-1 p-2 max-w-[280px]</code> 收斂</dd>
              <dt className="font-medium text-foreground">互動</dt>
              <dd>滑鼠移入或鍵盤聚焦觸發器後顯示完整隱藏項目清單</dd>
            </dl>
          </div>
        </div>
      </ExampleStack>

      <ExampleStack>
        <div>
          <H3>形狀</H3>
          {/* 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項);取代手刻 pill:它靜止借 neutral-hover、hover 借 neutral-active(color.spec.md 成對 token 錯配) */}
          <SegmentedControl size="sm" aria-label="形狀" value={shape} onValueChange={(v) => setShape(v as ShapeKey)}>
            {SHAPES.map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>

        <div>
          <H3>尺寸</H3>
          <SegmentedControl size="sm" aria-label="尺寸" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>

        <div>
          <H3>隱藏數量</H3>
          {/* DS Slider 取代原生 range(稽核 L054「有元件就用元件」) */}
          <Slider min={1} max={30} value={[count]} onValueChange={(v) => setCount(v[0] ?? 1)} aria-label="調整隱藏項目數量" />
          <div className="text-caption text-fg-secondary">隱藏 {count} 項</div>
        </div>

        <div>
          <H3>Inspect</H3>
          <table className="text-caption border-collapse w-full">
            <tbody>
              <tr>
                <Td mono>height</Td>
                <Td mono>{spec.height} · {spec.heightPx}px</Td>
              </tr>
              <tr>
                <Td mono>font-size</Td>
                <Td mono>{textClass} · {textPx}px（{shape}）</Td>
              </tr>
              <tr>
                <Td mono>bg</Td>
                <Td>
                  <span className="inline-flex items-center gap-1.5">
                    <Swatch value="--secondary" size="sm" />
                    <span className="font-mono">
                      {shape === 'circle' ? '--secondary(內層圓)' : 'tagVariants neutral (--secondary)'}
                    </span>
                  </span>
                </Td>
              </tr>
              <tr>
                <Td mono>rounded</Td>
                <Td mono>{shape === 'circle' ? 'rounded-full' : 'rounded-md'}</Td>
              </tr>
              <tr>
                <Td mono>openDelay</Td>
                <Td mono>500ms（MOTION_DELAY_PLAIN_MS）</Td>
              </tr>
              <tr>
                <Td mono>closeDelay</Td>
                <Td mono>200ms（MOTION_DELAY_CLOSE_MS）</Td>
              </tr>
            </tbody>
          </table>
        </div>
      </ExampleStack>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. ShapeMatrix — 元件特有(取代 ColorMatrix,見 spec「為何無 ColorMatrix」)
   ═══════════════════════════════════════════════════════════════════════════ */

export const ShapeMatrix: Story = {
  name: '形狀對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>形狀與尺寸</H3>
        <Desc>圓形（circle）與頭像堆疊對齊，標籤形（tag）與多選欄位的標籤對齊。兩者都使用 <code>--secondary</code> 底色。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>Shape \ Size</Th>
                {SIZES.map((s) => (
                  <Th key={s}>{s}</Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SHAPES.map((shape) => (
                <tr key={shape}>
                  <Td mono>{shape}</Td>
                  {SIZES.map((size) => (
                    <Td key={size}>
                      <OverflowIndicator count={7} shape={shape} size={size}>
                        <HiddenItems shape={shape} count={7} />
                      </OverflowIndicator>
                    </Td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. SizeMatrix
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>高度與字級</H3>
        <Desc>
          中、大尺寸高度相同。相同高度下，標籤形的字比圓形大 2px。
        </Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>Size</Th>
                <Th>Height</Th>
                <Th>Min-width</Th>
                <Th>Font-size（circle）</Th>
                <Th>Font-size（tag）</Th>
                <Th>對齊</Th>
              </tr>
            </thead>
            <tbody>
              {SIZES.map((s) => (
                <tr key={s}>
                  <Td mono>{s}</Td>
                  <Td mono>{SIZE_SPECS[s].height.split(' ')[0]} · {SIZE_SPECS[s].heightPx}px</Td>
                  <Td mono>{SIZE_SPECS[s].height.split(' ')[1]} · {SIZE_SPECS[s].heightPx}px</Td>
                  <Td mono>{SIZE_SPECS[s].circleText} · {SIZE_SPECS[s].circleTextPx}px</Td>
                  <Td mono>{SIZE_SPECS[s].tagText} · {SIZE_SPECS[s].tagTextPx}px</Td>
                  <Td>{s === 'lg' ? '同 md(24px)' : `Tag ${s}`}</Td>
                </tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <p className="text-footnote text-fg-muted mt-3">
          font-size 依 shape 分流——<code className="font-mono">circle</code> 走元件內建 triggerText map、
          <code className="font-mono">tag</code> 走 <code className="font-mono">tagVariants</code>(對齊 Tag 字級)。
          circle shape 的 <code className="font-mono">sm</code> 用
          <code className="font-mono mx-1">text-[10px]</code>
          的理由見 spec「尺寸」段——與 Badge 共享 micro-indicator typography tier 的特殊例外(10px)。
        </p>
      </div>

      <div>
        <H3>計數與相鄰項目等高</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>情境</Th>
                <Th>推薦 size</Th>
                <Th>範例</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>表格內的 20px 頭像</Td>
                <Td mono>sm</Td>
                <Td>
                  <div className={`flex items-center ${AVATAR_STACK_CLASS}`}>
                    <span className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(0, 3)}>
                      <Avatar src={P_SRC.A} alt={P.A} color="indigo" size={20} stacked hoverCard={personHover(P.A, P_SRC.A)} />
                    </span>
                    <span className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(1, 3)}>
                      <Avatar src={P_SRC.B} alt={P.B} color="magenta" size={20} stacked hoverCard={personHover(P.B, P_SRC.B)} />
                    </span>
                    <span className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(2, 3)}>
                      <OverflowIndicator count={3} shape="circle" size="sm">
                        <HiddenItems shape="circle" count={3} />
                      </OverflowIndicator>
                    </span>
                  </div>
                </Td>
              </tr>
              <tr>
                <Td>單行多選標籤</Td>
                <Td mono>sm</Td>
                <Td>
                  <div className="flex items-center gap-1">
                    <Tag size="sm">bug</Tag>
                    <Tag size="sm">P0</Tag>
                    <OverflowIndicator count={3} shape="tag" size="sm">
                      <HiddenItems shape="tag" count={3} />
                    </OverflowIndicator>
                  </div>
                </Td>
              </tr>
              <tr>
                <Td>欄位內的 24px 頭像</Td>
                <Td mono>md</Td>
                <Td>
                  <div className={`flex items-center ${AVATAR_STACK_CLASS}`}>
                    <span className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(0, 2)}>
                      <Avatar src={P_SRC.A} alt={P.A} color="indigo" size={24} stacked hoverCard={personHover(P.A, P_SRC.A)} />
                    </span>
                    <span className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(1, 2)}>
                      <OverflowIndicator count={4} shape="circle" size="md">
                        <HiddenItems shape="circle" count={4} />
                      </OverflowIndicator>
                    </span>
                  </div>
                </Td>
              </tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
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
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p>按 Tab 聚焦 <code>+N</code> 就會展開預覽。計數使用 <code>tabIndex="0"</code>，不宣告按鈕角色，也無需按 Enter。</p>
        <p>鍵盤焦點無法進入預覽內容。移除或編輯等動作要在主列提供等效操作，或改用點擊開啟的 Popover。</p>
      </div>
    </div>
  ),
}
