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
import { DocTable, DocText, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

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

// 「+N」是「這一排放不下的還有幾個」,規格頁也要看得出來:前面一定有頭像或標籤,不單獨擺一顆(user 2026-12-23,BL-888)。
const VISIBLE_PEOPLE = [{ name: P.A, src: P_SRC.A, color: 'indigo' as const }, { name: P.B, src: P_SRC.B, color: 'magenta' as const }]
function WithVisibleItems({ shape, size, count }: { shape: ShapeKey; size: SizeKey; count: number }) {
  const indicator = <OverflowIndicator count={count} shape={shape} size={size}><HiddenItems shape={shape} count={count} /></OverflowIndicator>
  if (shape === 'tag') return <div className="flex items-center gap-1"><Tag size={size}>bug</Tag><Tag size={size}>P0</Tag>{indicator}</div>
  return (
    <div className={`flex items-center ${AVATAR_STACK_CLASS}`}>
      {VISIBLE_PEOPLE.map((p, i) => (
        <span key={p.name} className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(i, 3)}>
          <Avatar src={p.src} alt={p.name} color={p.color} size={SIZE_SPECS[size].heightPx as 20 | 24} stacked hoverCard={personHover(p.name, p.src)} />
        </span>
      ))}
      <span className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(2, 3)}>{indicator}</span>
    </div>
  )
}

// font-size 依 shape 分流(re-verified 2026-07-04):circle shape 走元件內建 triggerText
// map(overflow-indicator.tsx `triggerText`),tag shape 走 tagVariants({ size })(tag.tsx)。
// circleText / tagText 兩欄分別對應,避免把 circle-only 字級當成兩 shape 通用。
const SIZE_SPECS: Record<
  SizeKey,
  { heightPx: number; circleText: string; circleTextPx: number; tagText: string; tagTextPx: number }
> = {
  sm: { heightPx: 20, circleText: 'text-[10px]', circleTextPx: 10, tagText: 'text-caption', tagTextPx: 12 },
  md: { heightPx: 24, circleText: 'text-caption', circleTextPx: 12, tagText: 'text-body', tagTextPx: 14 },
  lg: { heightPx: 24, circleText: 'text-caption', circleTextPx: 12, tagText: 'text-body', tagTextPx: 14 },
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. Overview
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="計數與預覽" description={<><code>count</code> 是未顯示的項目數。滑過或聚焦計數時，<code>HoverCard</code> 會顯示傳入的 <code>children</code>。</>}>
        <WithVisibleItems shape="tag" size="md" count={3} />
      </ExampleSection>

      <ExampleSection title="結構">
        <DocTable aria-label="OverflowIndicator 結構表">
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
          </DocTable>
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable aria-label="OverflowIndicator 屬性表">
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
          </DocTable>
      </ExampleSection>
    </ExampleStack>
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
    <div className="grid grid-cols-[1fr_320px] max-md:grid-cols-1 gap-[calc(var(--layout-space-loose)*2)] max-w-5xl">
      <ExampleStack>
        <ExampleSection title="即時預覽">
          <div className="p-[var(--layout-space-loose)] rounded-md border border-divider bg-muted flex items-center gap-4">
            <DocText>滑過或聚焦查看預覽</DocText>
            <WithVisibleItems shape={shape} size={size} count={count} />
          </div>
        </ExampleSection>

        <ExampleSection title="尺寸藍圖">
          <DocTable>
            <tbody>
              <tr><Th scope="row">設定</Th><Td><code>shape={shape}</code>、<code>size={size}</code></Td></tr>
              <tr><Th scope="row">觸發器</Th><Td>{shape === 'circle' ? <>正圓，寬高都是 {spec.heightPx}px；10 個以上寫 <code>9+</code></> : <>高 {spec.heightPx}px，寬度隨數字變；照實寫 <code>+{count}</code></>}</Td></tr>
              <tr><Th scope="row">字級</Th><Td><code>{textClass}</code>（{textPx}px，{shape} shape）</Td></tr>
              <tr><Th scope="row">展開內容</Th><Td><code>HoverCardContent</code> 使用 dark tooltip surface；清單以 <code>flex-wrap gap-1 p-2 max-w-[280px]</code> 收斂</Td></tr>
              <tr><Th scope="row">互動</Th><Td>滑鼠移入或鍵盤聚焦觸發器後顯示完整隱藏項目清單</Td></tr>
            </tbody>
          </DocTable>
        </ExampleSection>
      </ExampleStack>

      <ExampleStack>
        <ExampleSection title="形狀">
          {/* 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項);取代手刻 pill:它靜止借 neutral-hover、hover 借 neutral-active(color.spec.md 成對 token 錯配) */}
          <SegmentedControl size="sm" aria-label="形狀" value={shape} onValueChange={(v) => setShape(v as ShapeKey)}>
            {SHAPES.map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
          </SegmentedControl>
        </ExampleSection>

        <ExampleSection title="尺寸">
          <SegmentedControl size="sm" aria-label="尺寸" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
          </SegmentedControl>
        </ExampleSection>

        <ExampleSection title="隱藏數量">
          <ExampleGroup>
            {/* DS Slider 取代原生 range(稽核 L054「有元件就用元件」) */}
            <Slider min={1} max={30} value={[count]} onValueChange={(v) => setCount(v[0] ?? 1)} aria-label="調整隱藏項目數量" />
            <SpecLabel as="p">隱藏 {count} 項</SpecLabel>
          </ExampleGroup>
        </ExampleSection>

        <ExampleSection title="Inspect">
          <DocTable>
            <tbody>
              <tr>
                <Td mono>height</Td>
                <Td mono>{spec.heightPx}px</Td>
              </tr>
              <tr>
                <Td mono>font-size</Td>
                <Td mono>{textClass} · {textPx}px</Td>
              </tr>
              <tr>
                <Td mono>bg</Td>
                <Td><TokenCell token="--secondary" display={shape === 'circle' ? '--secondary(內層圓)' : 'tagVariants neutral (--secondary)'} /></Td>
              </tr>
              <tr>
                <Td mono>rounded</Td>
                <Td mono>{shape === 'circle' ? 'rounded-full' : 'rounded-md'}</Td>
              </tr>
              <tr>
                <Td mono>openDelay</Td>
                <Td><code>MOTION_DELAY_PLAIN_MS</code>（500ms）</Td>
              </tr>
              <tr>
                <Td mono>closeDelay</Td>
                <Td><code>MOTION_DELAY_CLOSE_MS</code>（200ms）</Td>
              </tr>
            </tbody>
          </DocTable>
        </ExampleSection>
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
    <ExampleSection title="形狀與尺寸" description={<>圓形（circle）與頭像堆疊對齊，標籤形（tag）與多選欄位的標籤對齊。圓形收起 10 個以上時一律寫 9+，標籤形照實寫。兩者都使用 <code>--secondary</code> 底色。</>}>
      <DocTable align="middle">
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
                    <WithVisibleItems shape={shape} size={size} count={7} />
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </DocTable>
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. SizeMatrix
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="高度與字級" description="中、大尺寸高度相同。相同高度下，標籤形的字比圓形大 2px。">
        <DocTable aria-label="OverflowIndicator 尺寸表">
            <thead>
              <tr>
                <Th>Size</Th>
                <Th>Height</Th>
                <Th>寬(circle)</Th>
                <Th>Font-size（circle）</Th>
                <Th>Font-size（tag）</Th>
                <Th>對齊</Th>
              </tr>
            </thead>
            <tbody>
              {SIZES.map((s) => (
                <tr key={s}>
                  <Td mono>{s}</Td>
                  <Td mono>{SIZE_SPECS[s].heightPx}px</Td>
                  <Td mono>{SIZE_SPECS[s].heightPx}px</Td>
                  <Td mono>{SIZE_SPECS[s].circleText} · {SIZE_SPECS[s].circleTextPx}px</Td>
                  <Td mono>{SIZE_SPECS[s].tagText} · {SIZE_SPECS[s].tagTextPx}px</Td>
                  <Td>{s === 'lg' ? '同 md(24px)' : `Tag ${s}`}</Td>
                </tr>
              ))}
            </tbody>
          </DocTable>
        <DocText>
          font-size 依 shape 分流——<code>circle</code> 走元件內建 triggerText map、
          <code>tag</code> 走 <code>tagVariants</code>(對齊 Tag 字級)。circle shape 的 <code>sm</code> 用
          <code>text-[10px]</code>
          的理由見 spec「尺寸」段——與 Badge 共享 micro-indicator typography tier 的特殊例外(10px)。
        </DocText>
      </ExampleSection>

      <ExampleSection title="計數與相鄰項目等高">
        <DocTable aria-label="各情境的建議尺寸表" align="middle">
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
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>按 Tab 聚焦 <code>+N</code> 就會展開預覽。計數使用 <code>tabIndex="0"</code>，不宣告按鈕角色，也無需按 Enter。</DocText>
      <DocText>鍵盤焦點無法進入預覽內容。移除或編輯等動作要在主列提供等效操作，或改用點擊開啟的 Popover。</DocText>
    </ExampleSection>
  ),
}
