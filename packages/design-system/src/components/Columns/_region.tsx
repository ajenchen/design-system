// @story-baseline: packages/design-system/src/components/Columns/columns.stories.tsx#SwitchContainerWidth
import * as React from 'react'
import { Columns } from './columns'
import { CONTENT_BLOCK_WIDTH_MIN as MIN } from '@/design-system/lib/content-block-width'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

// ── 量測:容器寬度、兩塊寬、間距、排法(展示與設計規格共用;畫面上的數字一律量出來)───────────
type Geometry = { region: number; first: number; second: number; gap: number; stacked: boolean; loose: number }

function useGeometry(ref: React.RefObject<HTMLDivElement | null>) {
  const [g, setG] = React.useState<Geometry | null>(null)
  React.useLayoutEffect(() => {
    const root = ref.current?.querySelector<HTMLElement>('[data-columns]')
    if (!root) return
    const read = () => {
      const [a, b] = [...root.children].map((el) => el.getBoundingClientRect())
      const round = (v: number) => Math.round(v * 10) / 10
      if (!a || !b) { setG(null); return }
      const stacked = b.top >= a.bottom - 0.5
      setG({
        region: round(root.getBoundingClientRect().width),
        first: round(a.width),
        second: round(b.width),
        gap: round(stacked ? b.top - a.bottom : b.left - a.right),
        stacked,
        loose: parseFloat(getComputedStyle(root).getPropertyValue('--layout-space-loose')) || 0,
      })
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(root)
    return () => ro.disconnect()
  }, [ref])
  return g
}

/** 一區(虛線框 = 那一區的邊)+ 裡面的 Columns;width = 容器寬度(px 或 CSS 長度,不含虛線框與框裡的留白)。 */
export function Region({ width, children }: { width: string; children?: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const g = useGeometry(ref)
  return (
    <ExampleGroup>
      {/* box-content:寬只算內容,框裡四周的留白與 1px 框線都加在外面,所以 Columns 量到的可用寬就是 width。留白跟 WidthContainer 那一則同樣是頂 tight、兩側與底 loose */}
      <WideFigure aria-label={`寬 ${width} 的容器`}>
        <div ref={ref} className="box-content rounded-md border border-dashed border-border pt-[var(--layout-space-tight)] px-[var(--layout-space-loose)] pb-[var(--layout-space-loose)]" style={{ width }}>
          <Columns>
            <Field>
              <FieldLabel>Email 通知</FieldLabel>
              <CheckboxGroup>
                <Checkbox defaultChecked label="有人指派議題給我" />
                <Checkbox label="每週摘要" />
              </CheckboxGroup>
            </Field>
            <Field>
              <FieldLabel>站內通知</FieldLabel>
              <CheckboxGroup>
                <Checkbox defaultChecked label="有人 @ 提及我" />
                <Checkbox defaultChecked label="議題狀態改變" />
              </CheckboxGroup>
            </Field>
          </Columns>
        </div>
      </WideFigure>
      <SpecLabel as="p" mono>
        {children}
        {g && ` · 可用 ${g.region}px，${g.stacked ? "上下排" : "並排"}，兩組各寬 ${g.first}px、${g.second}px，間距 ${g.gap}px，並排門檻 ${2 * MIN + g.loose}px`}
      </SpecLabel>
    </ExampleGroup>
  )
}

/** 剛好放得下兩塊的容器寬 = 2 × 每塊下限 + loose(值從 lib/content-block-width.ts 與 token 來,不寫死 496) */
export const THRESHOLD_WIDTH = `calc(${2 * MIN}px + var(--layout-space-loose))`
