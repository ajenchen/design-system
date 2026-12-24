// @anatomy-rationale: 複查 2026-12-23
//   SizeMatrix N/A — Accordion 沒有 size:字級、上下內距、箭頭都是固定值,不隨密度變,五個值都在「元件檢閱器」的 Inspect 面板。
//   StateBehavior N/A — 開合、停用與動畫都在「元件檢閱器」操作得到,各狀態的顏色在「色彩對照表」。
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from './accordion'
import { DocTable, DocText, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta = {
  title: 'Design System/Components/Accordion/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

/* ═══════════════════════════════════════════════════════════════════════════
   1. Overview — 結構 + Props 速查
   ═══════════════════════════════════════════════════════════════════════════ */

const PARTS: readonly (readonly [part: React.ReactNode, note: React.ReactNode])[] = [
  [<code>AccordionTrigger</code>, '標題按鈕，整列都能按。文字和箭頭對齊底線兩端。'],
  ['箭頭', '元件自動加上，收合時朝下、展開時朝上。'],
  [<code>AccordionContent</code>, '展開後才出現的內容。開合時裁掉超出的部分，停下來後不裁。'],
  [<code>AccordionItem</code>, '一段標題加內容。底部都有分隔線，包括最後一段。'],
]

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="部位" description={<>畫面見<StoryLink kind="Design System/Components/Accordion/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>，展開、收合都能試。</>}>
        <DocTable>
          <thead><tr><Th>部位</Th><Th>說明</Th></tr></thead>
          <tbody>
            {PARTS.map(([part, note], index) => <tr key={index}><Td className="whitespace-nowrap">{part}</Td><Td>{note}</Td></tr>)}
          </tbody>
        </DocTable>
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable>
            <thead>
              <tr>
                <Th>Prop</Th>
                <Th>Type</Th>
                <Th>Default</Th>
                <Th>說明</Th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Accordion', '', '', ''],
                ['  type', "'single' | 'multiple'", '必填', 'single 最多展開一段，multiple 可同時展開多段'],
                ['  collapsible', 'boolean', 'false', '僅限 single。允許再按標題收起最後一段'],
                ['  defaultValue', 'string | string[]', '—', '初始展開項目。single 傳字串，multiple 傳陣列'],
                ['  value', 'string | string[]', '—', '由外部指定展開項目，與 defaultValue 擇一'],
                ['  onValueChange', '(value) => void', '—', '回傳更新後的字串或陣列'],
                ['  disabled', 'boolean', 'false', '停用全部標題'],
                ['AccordionItem', '', '', ''],
                ['  value', 'string', '必填', '唯一識別碼'],
                ['  disabled', 'boolean', 'false', '停用此段標題'],
                ['AccordionTrigger', '', '', ''],
                ['  children', 'ReactNode', '必填', '標題文字，右側自動加上箭頭'],
                ['AccordionContent', '', '', ''],
                ['  children', 'ReactNode', '必填', '展開內容'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}>
                  <Td mono>{p}</Td>
                  <Td mono>{t}</Td>
                  <Td mono>{d}</Td>
                  <Td>{desc}</Td>
                </tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. Inspector — 操作 + 規格面板
   ═══════════════════════════════════════════════════════════════════════════ */

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => {
    return <InspectorView />
  },
}

const InspectorView = () => {
  const [open, setOpen] = useState<string>('item-1')

  return (
    <div className="grid grid-cols-[1fr_320px] max-md:grid-cols-1 gap-[calc(var(--layout-space-loose)*2)]">
      {/* 左:操作 */}
      <ExampleStack>
        <ExampleSection title="展開、收合與停用" description={<>按標題切換 <code>data-state</code>（open 或 closed）。箭頭旋轉 180°，與內容同步在 200ms 內完成切換。開啟「減少動態」時直接切換。停用的那段按了沒有反應。</>}>
          <ExampleGroup>
            <div className="border border-border rounded-md p-[var(--layout-space-loose)]">
              <Accordion
                type="single"
                collapsible
                value={open}
                onValueChange={(v) => setOpen(v)}
              >
                <AccordionItem value="item-1">
                  <AccordionTrigger>如何更改訂閱方案？</AccordionTrigger>
                  <AccordionContent>
                    在帳單設定中選擇新方案。升級立即生效，降級從下一個帳單週期開始。
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-2">
                  <AccordionTrigger>支援 SSO 嗎?</AccordionTrigger>
                  <AccordionContent>企業方案支援 SAML 2.0。</AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-3" disabled>
                  <AccordionTrigger>進階分析(升級 Pro 解鎖)</AccordionTrigger>
                  <AccordionContent>此區塊需 Pro 方案才可使用。</AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
            <DocText>目前展開的項目為 <code>{open || '無'}</code>。</DocText>
          </ExampleGroup>
        </ExampleSection>
      </ExampleStack>

      {/* 右:Inspect 面板 */}
      <ExampleSection title="Inspect 面板">
        <SpecLabel as="div" tone="foreground" className="border border-border rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] flex flex-col gap-4">
          <ExampleGroup>
            <SpecLabel as="p" mono>LAYOUT(固定值,不隨密度改變)</SpecLabel>
            <ul className="flex flex-col gap-1">
              <li><SpecLabel tone="foreground" mono>trigger padding-y</SpecLabel> · <SpecLabel tone="foreground" mono>py-4</SpecLabel> (16px)</li>
              <li><SpecLabel tone="foreground" mono>trigger padding-x</SpecLabel> · 4px(焦點框位置,負外距借回)</li>
              <li><SpecLabel tone="foreground" mono>content padding-bottom</SpecLabel> · <SpecLabel tone="foreground" mono>pb-4</SpecLabel> (16px)</li>
              <li><SpecLabel tone="foreground" mono>trigger gap</SpecLabel> · <SpecLabel tone="foreground" mono>gap-2</SpecLabel> (8px)</li>
              <li><SpecLabel tone="foreground" mono>chevron size</SpecLabel> · <SpecLabel tone="foreground" mono>16px</SpecLabel></li>
              <li><SpecLabel tone="foreground" mono>item border</SpecLabel> · <SpecLabel tone="foreground" mono>border-b</SpecLabel></li>
            </ul>
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel as="p" mono>TYPOGRAPHY</SpecLabel>
            <ul className="flex flex-col gap-1">
              <li><SpecLabel tone="foreground" mono>trigger</SpecLabel> · <SpecLabel tone="foreground" mono>text-body</SpecLabel> + <SpecLabel tone="foreground" mono>font-medium</SpecLabel> (14px)</li>
              <li><SpecLabel tone="foreground" mono>content</SpecLabel> · <SpecLabel tone="foreground" mono>text-body</SpecLabel> (14px / regular)</li>
            </ul>
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel as="p" mono>MOTION</SpecLabel>
            <ul className="flex flex-col gap-1">
              <li><SpecLabel tone="foreground" mono>chevron rotate</SpecLabel> · <SpecLabel tone="foreground" mono>200ms --motion-easing-standard</SpecLabel>(同內容)</li>
              <li><SpecLabel tone="foreground" mono>content open / close</SpecLabel> · <SpecLabel tone="foreground" mono>disclosureMotion 200ms</SpecLabel></li>
              <li><SpecLabel tone="foreground" mono>reduced motion</SpecLabel> · <SpecLabel tone="foreground" mono>不播</SpecLabel></li>
            </ul>
          </ExampleGroup>
        </SpecLabel>
      </ExampleSection>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. Color Matrix — state × token
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="Trigger 五態色彩" description="標題會在原處展開內容。滑過時只改字色，避免讓人誤以為是連結。">
        <DocTable>
            <thead>
              <tr>
                <Th>狀態</Th>
                <Th>Text</Th>
                <Th>Chevron</Th>
                <Th>說明</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>collapsed(default)</Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted" /></Td>
                <Td>閱讀態,chevron 朝下</Td>
              </tr>
              <tr>
                <Td mono>hover</Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted" /></Td>
                <Td>字色變淡，無底線</Td>
              </tr>
              <tr>
                <Td mono>expanded</Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted(rotate 180°)" /></Td>
                <Td>chevron 旋轉 180° 朝上</Td>
              </tr>
              <tr>
                <Td mono>focus-visible</Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted" /></Td>
                <Td>
                  外加內描邊 <code>focus-visible:focus-ring-inset</code>(往內 2px)
                </Td>
              </tr>
              <tr>
                <Td mono>disabled</Td>
                <Td>
                  <TokenCell token="--fg-disabled" display="text-fg-disabled" />
                </Td>
                <Td>
                  <TokenCell token="--fg-disabled" display="text-fg-disabled" />
                </Td>
                <Td>文字和箭頭使用停用色，游標顯示禁止符號</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="結構 token">
        <DocTable>
            <thead>
              <tr>
                <Th>區塊</Th>
                <Th>Token</Th>
                <Th>Class</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>AccordionItem 底線</Td>
                <Td><TokenCell token="--divider" display="divider" /></Td>
                <Td mono>border-b border-divider</Td>
              </tr>
              <tr>
                <Td>Content 文字</Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td mono>text-body text-fg-secondary</Td>
              </tr>
              <tr>
                <Td>Focus ring</Td>
                <Td><TokenCell token="--ring" display="ring" /></Td>
                <Td mono>focus-visible:focus-ring-inset</Td>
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
      <TutorialList>
        <li><kbd>Tab</kbd> 與 <kbd>Shift + Tab</kbd> 依序走訪標題和展開區內的控制項。</li>
        <li><kbd>↑</kbd>、<kbd>↓</kbd> 在標題之間移動，<kbd>Home</kbd>、<kbd>End</kbd> 前往首尾。停用的標題會被跳過。</li>
        <li><kbd>Enter</kbd> 或 <kbd>Space</kbd> 切換展開狀態。收合後焦點留在標題。</li>
        <li>ARIA:標題列帶 <code>aria-expanded</code> / <code>aria-controls</code>,內容區是 <code>role="region"</code> + <code>aria-labelledby</code>(由 Radix Accordion 處理,用的時候不用另外加)。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
