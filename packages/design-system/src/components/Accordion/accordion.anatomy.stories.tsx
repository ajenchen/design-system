import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChevronDown } from 'lucide-react'
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from './accordion'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Accordion/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

/* ═══════════════════════════════════════════════════════════════════════════
   1. Overview — 結構 + Props 速查
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>結構</H3>
        <Desc>
          每個 <code>AccordionItem</code> 包含標題按鈕 <code>AccordionTrigger</code> 與展開內容 <code>AccordionContent</code>。每段底部都有分隔線，包括最後一段。
        </Desc>
        <div className="border border-border rounded-md p-4 max-w-[640px]">
          <Accordion type="single" collapsible defaultValue="anatomy">
            <AccordionItem value="anatomy">
              <AccordionTrigger>退款要多久才會入帳？</AccordionTrigger>
              <AccordionContent>
                信用卡退款通常在 5 至 10 個工作天內入帳。
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-2">
              <AccordionTrigger>退款會扣手續費嗎？</AccordionTrigger>
              <AccordionContent>退款不收手續費。</AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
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
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. Inspector — 即時預覽 + 藍圖 + Inspect 面板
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
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-[1fr_320px] gap-6">
        {/* 左:即時預覽 + 藍圖 */}
        <ExampleStack>
          <div>
            <H3>即時預覽</H3>
            <div className="border border-border rounded-md p-4">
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
              </Accordion>
            </div>
            <p className="text-footnote text-fg-muted mt-2">
              目前展開的項目為 <code>{open || '無'}</code>。
            </p>
          </div>

          <div>
            <H3>藍圖(Blueprint)</H3>
            <Desc>標題左右各留 4px，再用負外距維持文字和箭頭對齊底線兩端。鍵盤焦點框與文字相隔 2px。</Desc>
            <div className="border border-border rounded-md p-4 max-w-[520px] bg-muted/40">
              <div className="border border-dashed border-primary-hover py-1 px-2 rounded mb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-body font-medium text-foreground">如何更改訂閱方案？</span>
                  <ChevronDown size={16} className="text-fg-muted shrink-0" aria-hidden />
                </div>
                <p className="text-footnote text-fg-muted mt-1 font-mono">
                  py-4 · text-body · font-medium · flex items-center justify-between · gap-2
                </p>
              </div>
              <div className="border border-dashed border-fg-muted py-2 px-2 rounded">
                <p className="text-body text-fg-secondary">在帳單設定中選擇新方案。</p>
                <p className="text-footnote text-fg-muted mt-1 font-mono">
                  pb-4 · text-body · text-fg-secondary · overflow-hidden(打開且動畫停下後 overflow-visible)
                </p>
              </div>
              <p className="text-footnote text-fg-muted mt-3 font-mono">
                AccordionItem: border-b border-divider
              </p>
            </div>
          </div>
        </ExampleStack>

        {/* 右:Inspect 面板 */}
        <div>
          <H3>Inspect 面板</H3>
          <div className="border border-border rounded-md p-4 flex flex-col gap-4 text-caption">
            <section>
              <p className="font-mono text-fg-muted mb-2">LAYOUT</p>
              <ul className="flex flex-col gap-1">
                <li><span className="font-mono">trigger padding-y</span> · <span className="font-mono">py-4</span> (16px)</li>
                <li><span className="font-mono">trigger padding-x</span> · 4px(焦點框位置,負外距借回)</li>
                <li><span className="font-mono">content padding-bottom</span> · <span className="font-mono">pb-4</span> (16px)</li>
                <li><span className="font-mono">trigger gap</span> · <span className="font-mono">gap-2</span> (8px)</li>
                <li><span className="font-mono">chevron size</span> · <span className="font-mono">16px</span></li>
                <li><span className="font-mono">item border</span> · <span className="font-mono">border-b</span></li>
              </ul>
            </section>
            <section>
              <p className="font-mono text-fg-muted mb-2">COLOR</p>
              <ul className="flex flex-col gap-1">
                <li><TokenCell token="--foreground" display="trigger · text-foreground" /></li>
                <li><TokenCell token="--fg-secondary" display="hover · text-fg-secondary" /></li>
                <li><TokenCell token="--fg-muted" display="chevron · text-fg-muted" /></li>
                <li><TokenCell token="--fg-secondary" display="content · text-fg-secondary" /></li>
                <li><TokenCell token="--divider" display="item border · border-divider" /></li>
                <li><TokenCell token="--ring" display="focus ring · focus-ring-inset" /></li>
              </ul>
            </section>
            <section>
              <p className="font-mono text-fg-muted mb-2">TYPOGRAPHY</p>
              <ul className="flex flex-col gap-1">
                <li><span className="font-mono">trigger</span> · <span className="font-mono">text-body</span> + <span className="font-mono">font-medium</span></li>
                <li><span className="font-mono">content</span> · <span className="font-mono">text-body</span> (regular)</li>
              </ul>
            </section>
            <section>
              <p className="font-mono text-fg-muted mb-2">MOTION</p>
              <ul className="flex flex-col gap-1">
                <li><span className="font-mono">chevron rotate</span> · <span className="font-mono">200ms --motion-easing-standard</span>(同內容)</li>
                <li><span className="font-mono">content open / close</span> · <span className="font-mono">disclosureMotion 200ms</span></li>
                <li><span className="font-mono">reduced motion</span> · <span className="font-mono">不播</span></li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. Color Matrix — state × token
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>Trigger 五態色彩</H3>
        <Desc>
          標題會在原處展開內容。滑過時只改字色，避免讓人誤以為是連結。
        </Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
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
                  外加內描邊 <span className="font-mono">focus-visible:focus-ring-inset</span>(往內 2px)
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
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>結構 token</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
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
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. Size — 本元件無 size 切換
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-6">
      <div>
        <H3>固定尺寸</H3>
        <Desc>
          標題和內容都使用 <code>text-body</code>，間距不隨密度改變。
        </Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>屬性</Th>
                <Th>固定值</Th>
                <Th>Token</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>Trigger 字級</Td>
                <Td>14px / medium</Td>
                <Td mono>text-body + font-medium</Td>
              </tr>
              <tr>
                <Td>Content 字級</Td>
                <Td>14px / regular</Td>
                <Td mono>text-body</Td>
              </tr>
              <tr>
                <Td>垂直 padding</Td>
                <Td>16px · 16px</Td>
                <Td mono>py-4 / pb-4</Td>
              </tr>
              <tr>
                <Td>標題水平 padding(焦點框位置)</Td>
                <Td>4px · 負外距借回</Td>
                <Td mono>calc(var(--stack-gap) + 2px)</Td>
              </tr>
              <tr>
                <Td>Chevron 尺寸</Td>
                <Td>16px</Td>
                <Td mono>size={16}</Td>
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
   5. State 行為
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>展開、收合與停用</H3>
        <Desc>按標題切換 <code>data-state</code>（open 或 closed）。箭頭旋轉 180°，與內容同步在 200ms 內完成切換。開啟「減少動態」時直接切換。</Desc>
        <div className="border border-border rounded-md p-4 max-w-[640px]">
          <Accordion type="single" collapsible defaultValue="a">
            <AccordionItem value="a">
              <AccordionTrigger>個人資料</AccordionTrigger>
              <AccordionContent>姓名、聯絡方式與頭像設定。</AccordionContent>
            </AccordionItem>
            <AccordionItem value="b" disabled>
              <AccordionTrigger>進階分析(升級 Pro 解鎖)</AccordionTrigger>
              <AccordionContent>此區塊需 Pro 方案才可使用。</AccordionContent>
            </AccordionItem>
            <AccordionItem value="c">
              <AccordionTrigger>通知偏好</AccordionTrigger>
              <AccordionContent>Email 每日摘要、@提及立即通知。</AccordionContent>
            </AccordionItem>
          </Accordion>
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
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <ul className="ml-5 list-disc space-y-1">
        <li><kbd>Tab</kbd> 與 <kbd>Shift + Tab</kbd> 依序走訪標題和展開區內的控制項。</li>
        <li><kbd>↑</kbd>、<kbd>↓</kbd> 在標題之間移動，<kbd>Home</kbd>、<kbd>End</kbd> 前往首尾。停用的標題會被跳過。</li>
        <li><kbd>Enter</kbd> 或 <kbd>Space</kbd> 切換展開狀態。收合後焦點留在標題。</li>
        <li>ARIA:標題列帶 <code>aria-expanded</code> / <code>aria-controls</code>,內容區是 <code>role="region"</code> + <code>aria-labelledby</code>(由 Radix Accordion 處理,用的時候不用另外加)。</li>
      </ul>
    </div>
  ),
}
