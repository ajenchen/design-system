// @story-baseline: packages/design-system/src/components/WidthContainer/width-container.stories.tsx#SwitchRegionWidth
// ── 消費的 SSOT ──
// - components: [WidthContainer(width-container.tsx), Field / FieldLabel / FieldGroup, Input]
// - patterns: [stories-helpers/anatomy/anatomy-utils(SpecLabel), stories-helpers/examples/document(WideFigure), stories-helpers/examples/example-captions(ExampleGroup)]
// - tokens: [--layout-space-loose, --layout-space-tight]
// - spec refs: [width-container.spec.md(版面規則), ../../tokens/layoutSpace/layoutSpace.spec.md(規則 1 的 B)]
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { WidthContainer } from './width-container'
import { cn } from '@/lib/utils'
import { Field, FieldLabel, FieldGroup } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

// ── 量測:區塊內緣 → 內容框(展示與設計規格共用;畫面上的數字一律量出來)──────────────
type Geometry = { region: number; content: number; left: number; right: number; loose: number }

function useGeometry(regionRef: React.RefObject<HTMLDivElement | null>) {
  const [g, setG] = React.useState<Geometry | null>(null)
  useLayoutEffect(() => {
    const region = regionRef.current
    if (!region) return
    const read = () => {
      const box = region.querySelector<HTMLElement>('[data-width-container]')
      const num = (el: Element, p: string) => parseFloat(getComputedStyle(el).getPropertyValue(p)) || 0
      const r = region.getBoundingClientRect()
      const innerL = r.left + num(region, 'border-left-width'), innerR = r.right - num(region, 'border-right-width')
      const round = (v: number) => Math.round(v * 10) / 10
      if (!box) { setG(null); return }
      const b = box.getBoundingClientRect()
      const cL = b.left + num(box, 'padding-left'), cR = b.right - num(box, 'padding-right')
      setG({ region: round(innerR - innerL), content: round(cR - cL), left: round(cL - innerL), right: round(innerR - cR), loose: num(box, '--layout-space-loose') })
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(region)
    return () => ro.disconnect()
  }, [regionRef])
  return g
}

/** 一個內容區(虛線框 = 區塊邊)+ 裡面的表單;寬度由呼叫端給(模擬主區 / 面板寬)。`measured`:下面印一行量到的數字,寬度固定(設計規格頁用);展示頁不放數字,寬度最多到視窗寬。 */
export function Region({ width, maxWidth, measured = true, children }: { width: string; maxWidth: number | null; measured?: boolean; children?: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const g = useGeometry(ref)
  const form = (
    <FieldGroup>
      <Field>
        <FieldLabel>工作區名稱</FieldLabel>
        <Input defaultValue="Acme 產品團隊" />
      </Field>
      <Field>
        <FieldLabel>工作區網址</FieldLabel>
        <Input defaultValue="acme-product" />
      </Field>
    </FieldGroup>
  )
  const box = (
    <div ref={ref} style={{ width }} className={cn('rounded-md border border-dashed border-border pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]', !measured && 'max-w-full')}>
      {maxWidth === null
        // 沒有最大寬 = 現況:使用端那一層自己給左右 loose(layoutSpace.spec.md 規則 1 的 B)
        ? <div className="px-[var(--layout-space-loose)]">{form}</div>
        : <WidthContainer maxWidth={maxWidth}>{form}</WidthContainer>}
    </div>
  )
  // 展示頁的區塊跟著視窗縮,右邊一直看得到;設計規格要的是標出來的那個寬,放不下時只有這一塊橫向捲
  if (!measured) return box
  return (
    <ExampleGroup>
      <WideFigure aria-label={`寬 ${width} 的內容區`}>{box}</WideFigure>
      <SpecLabel as="p" mono>
        {children}
        {g && maxWidth !== null && ` · 可用 ${g.region}px，內容 ${g.content}px，左側 ${g.left}px，右側 ${g.right}px，置中門檻 ${maxWidth + 2 * g.loose}px`}
      </SpecLabel>
    </ExampleGroup>
  )
}

/** 剛好等於門檻的區塊寬:上限 480 + 兩側內距(+2 = 虛線框左右各 1px 框線) */
export const THRESHOLD_WIDTH = 'calc(480px + 2 * var(--layout-space-loose) + 2px)'
export const PANEL_WIDTH = '360px'
