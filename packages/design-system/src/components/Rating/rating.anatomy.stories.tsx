import type { Meta } from '@storybook/react-vite'
import { useState } from 'react'
import { Rating } from './rating'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Rating/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* ── Data ─────────────────────────────────────────────── */

type SizeKey = 'sm' | 'md' | 'lg'
type ModeKey = 'interactive' | 'readOnly' | 'disabled'

const SIZES: SizeKey[] = ['sm', 'md', 'lg']
// 可以點的評分:每顆星對齊 item-anatomy inline Avatar(sm=20 / md=24 / lg=24),元件高 = 星高,詳見 rating.spec.md「Size」
const SIZE_PX: Record<SizeKey, number> = { sm: 20, md: 24, lg: 24 }
// 唯讀精簡版:星走 icon tier,星 ↔ 數值的縫三個尺寸都是 gap-1 4px(Rating 內只有一種縫;rating.spec.md「唯讀精簡版」表)
const COMPACT: Record<SizeKey, { star: number; text: string; gap: string }> = {
  sm: { star: 16, text: 'text-body (14px)', gap: 'gap-1 (4px)' },
  md: { star: 16, text: 'text-body (14px)', gap: 'gap-1 (4px)' },
  lg: { star: 20, text: 'text-body-lg (16px)', gap: 'gap-1 (4px)' },
}

// 對齊 rating.spec.md「Size」表 canonical:使用時機 = 跟所在容器(Field / 表格 / 列);獨立擺放才用預設 md。
// xs 於 2026-09-27 退役(可以點的 xs 與 sm 只差容器,容器拿掉後相同;唯讀 xs 是 AI 自訂、無 user 同意、產品零處)。
const SIZE_USE: Record<SizeKey, string> = {
  sm: 'Field sm、sm 列（緊湊清單、表格 sm）',
  md: '預設 — 一般表單、md 列、獨立擺放',
  lg: 'Field lg、lg 列',
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>星列與唯讀結果</H3>
        <Desc>評分時有 max 顆整星，間距為 gap-1（4px）。唯讀時只留一顆星，旁邊顯示分數與選填的評論數。</Desc>
        <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
          <Rating defaultValue={4} size="lg" aria-label="為這次體驗評分" />
          <Rating value={4.7} count={12843} readOnly size="lg" aria-label="平均評分 4.7 星，共 5 星，12,843 則評論" />
        </div>
      </div>

      <div>
        <H3>Props</H3>
        <table className="border-collapse">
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
              ['value', 'number', '—', '受控值介於 0 和 max 之間。給分取整數，唯讀最多顯示一位小數'],
              ['defaultValue', 'number', '0', '初始分數，0 表示未評分'],
              ['onChange', '(value: number) => void', '—', '分數變更時回傳整數'],
              ['max', 'number', '5', '滿分星數，上限建議為 7'],
              ['size', "'sm'|'md'|'lg'", 'md', '依序採用指定尺寸、所在容器尺寸或預設 md'],
              ['readOnly', 'boolean', 'false', '顯示精簡版，不能改分'],
              ['count', 'number', '—', '唯讀時顯示評論數，按語系加上千分位'],
              ['disabled', 'boolean', 'false', '完全停用'],
              ['loading', 'boolean', 'false', '資料載入或儲存中，宣告 aria-busy'],
              ['icon', 'LucideIcon', 'Star', '評分圖示，避免使用愛心或讚'],
              ['aria-label', 'string', '—', '獨立使用時必填。唯讀時包含分數及畫面上的評論數'],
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
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器
   ═══════════════════════════════════════════════════════════════════════════ */

const PropRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-start gap-3 py-2 border-b border-divider last:border-b-0">
    <span className="text-[11px] text-fg-muted font-medium w-[80px] shrink-0 pt-0.5">{label}</span>
    <div className="flex-1 text-[12px] font-mono text-fg-secondary">{children}</div>
  </div>
)

// 唯讀示範的評論數(檢閱器切到 readOnly 時接在數值後)
const INSPECTOR_REVIEW_COUNT = 128

const InspectorInner = () => {
  const [size, setSize] = useState<SizeKey>('md')
  const [mode, setMode] = useState<ModeKey>('interactive')
  const [value, setValue] = useState(3)

  const readOnly = mode === 'readOnly'
  const disabled = mode === 'disabled'
  const compact = COMPACT[size]

  return (
    <div className="flex flex-col gap-6">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-20 shrink-0">Size</span>
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-20 shrink-0">Mode</span>
          <SegmentedControl size="sm" aria-label="Mode" value={mode} onValueChange={(v) => setMode(v as ModeKey)}>
            {(['interactive', 'readOnly', 'disabled'] as const).map((m) => <SegmentedControlItem key={m} value={m}>{m}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="flex gap-6 items-start flex-wrap">
        <div className="flex flex-col gap-5 min-w-[300px]">
          <div className="px-10 py-8 rounded-md bg-canvas border border-divider flex items-center justify-center">
            <Rating
              value={value}
              onChange={setValue}
              size={size}
              readOnly={readOnly}
              count={readOnly ? INSPECTOR_REVIEW_COUNT : undefined}
              disabled={disabled}
              aria-label={readOnly
                ? `平均評分 ${value} 星，共 5 星，${INSPECTOR_REVIEW_COUNT} 則評論`
                : `為這次體驗評分，目前 ${value} 星，共 5 星`}
            />
          </div>
          <div className="text-caption text-fg-muted font-mono">
            當前值：{value} / 5
          </div>
        </div>

        {/* Right panel */}
        <div className="w-[320px] shrink-0 border border-divider rounded-md bg-surface overflow-hidden">
          <div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">
            <span className="text-[12px] font-semibold text-foreground">Inspect</span>
          </div>

          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider">
              <span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Color</span>
            </div>
            <PropRow label="Filled"><TokenCell token="--warning" /></PropRow>
            {readOnly ? (
              <>
                <PropRow label="Value"><TokenCell token="--foreground" display="text-foreground" /></PropRow>
                <PropRow label="Count"><TokenCell token="--fg-secondary" display="text-fg-secondary" /></PropRow>
              </>
            ) : (
              <>
                <PropRow label="Empty"><TokenCell token="--divider" /></PropRow>
                <PropRow label="Focus ring"><TokenCell token="--ring" display="outline: 2px solid var(--ring),往外 2px(全域 :focus-visible 規則,無 class)" /></PropRow>
              </>
            )}
          </div>

          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider">
              <span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Layout</span>
            </div>
            {readOnly ? (
              <>
                <PropRow label="Star">{compact.star}px(icon tier,一顆)</PropRow>
                <PropRow label="Text">{compact.text}</PropRow>
                <PropRow label="Gap">{compact.gap}</PropRow>
                <PropRow label="Container">inline-flex · items-center</PropRow>
              </>
            ) : (
              <>
                <PropRow label="Icon size">{SIZE_PX[size]}px × 5</PropRow>
                <PropRow label="Gap">gap-1 (4px)</PropRow>
                <PropRow label="Container">inline-flex · items-center</PropRow>
                <PropRow label="Rounded">rounded-md (focus box)</PropRow>
              </>
            )}
          </div>

          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider">
              <span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Behavior</span>
            </div>
            <PropRow label="Role">{readOnly || disabled ? 'img' : 'slider'}</PropRow>
            <PropRow label="tabIndex">{readOnly || disabled ? '—' : '0'}</PropRow>
            <PropRow label="Hover">{readOnly || disabled ? '—' : '填色預覽至游標所在星（只有整顆，不改尺寸）'}</PropRow>
            <PropRow label="Gap click">{readOnly || disabled ? '—' : '預覽亮著時點縫 = 確認預覽值'}</PropRow>
            <PropRow label="Keyboard">{readOnly || disabled ? '—' : 'Arrow ± 1 · Home=0 · End=max'}</PropRow>
          </div>

          <div className="px-4 py-1 pb-3">
            <div className="py-2 border-b border-divider">
              <span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">A11y</span>
            </div>
            <PropRow label="aria-valuenow">{readOnly || disabled ? '—' : value}</PropRow>
            <PropRow label="aria-valuemin">{readOnly || disabled ? '—' : '0'}</PropRow>
            <PropRow label="aria-valuemax">{readOnly || disabled ? '—' : '5'}</PropRow>
            <PropRow label="aria-valuetext">{readOnly || disabled ? '—' : `${value} 星,共 5 星`}</PropRow>
            <PropRow label="aria-label">{readOnly ? '獨立使用時提供分數與評論數' : '獨立使用時提供評分項目'}</PropRow>
            <PropRow label="aria-labelledby">Field 內指向 FieldLabel，唯讀、停用與載入時同時指向分數</PropRow>
          </div>
        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="元件檢閱器" description="先點選星數，再切換唯讀模式，查看星星大小、文字與無障礙屬性的變化。">
      <InspectorInner />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-6">
      <div>
        <H3>星星與文字色彩</H3>
        <Desc>滑鼠移過只改變亮起的星數。鍵盤聚焦時外框包住整排星星，停用時整排淡化。</Desc>
      </div>
      <table className="border-collapse">
        <thead>
          <tr>
            <Th>State</Th>
            <Th>預覽</Th>
            <Th>Filled token</Th>
            <Th>Empty token</Th>
            <Th>額外視覺</Th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <Td mono>filled</Td>
            <Td><Rating value={5} size="md" aria-label="滿分示意" /></Td>
            <Td><TokenCell token="--warning" /></Td>
            <Td>—</Td>
            <Td>—</Td>
          </tr>
          <tr>
            <Td mono>empty</Td>
            <Td><Rating value={0} size="md" aria-label="零分示意" /></Td>
            <Td>—</Td>
            <Td><TokenCell token="--divider" /></Td>
            <Td>—</Td>
          </tr>
          <tr>
            <Td mono>readOnly(精簡版)</Td>
            <Td><Rating value={4.7} count={12843} readOnly size="md" aria-label="平均評分 4.7 星，共 5 星，12,843 則評論" /></Td>
            <Td><TokenCell token="--warning" /></Td>
            <Td>—</Td>
            <Td className="text-[11px]">數值 text-foreground · 評論數 text-fg-secondary</Td>
          </tr>
          <tr>
            <Td mono>hover (interactive)</Td>
            <Td><Rating defaultValue={3} size="md" aria-label="hover 範例" /></Td>
            <Td><TokenCell token="--warning" /></Td>
            <Td><TokenCell token="--divider" /></Td>
            <Td className="text-[11px]">填色預覽至游標所在星</Td>
          </tr>
          <tr>
            <Td mono>focus (keyboard)</Td>
            <Td><Rating defaultValue={3} size="md" aria-label="focus 範例" /></Td>
            <Td><TokenCell token="--warning" /></Td>
            <Td><TokenCell token="--divider" /></Td>
            <Td className="text-[11px]">outline: 2px solid var(--ring),往外 2px(全域 :focus-visible 規則,無 class)</Td>
          </tr>
          <tr>
            <Td mono>disabled</Td>
            <Td><Rating value={3} disabled size="md" aria-label="disabled 範例" /></Td>
            <Td><TokenCell token="--warning" /></Td>
            <Td><TokenCell token="--divider" /></Td>
            <Td className="text-[11px]">opacity-disabled · pointer-events-none</Td>
          </tr>
        </tbody>
      </table>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. 尺寸對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>星星尺寸與列高</H3>
        <Desc>評分時以星高為準，唯讀時由文字行高撐開。Field 或表格決定列高。星與星、星與分數都間隔 4px。</Desc>
      </div>

      <table className="border-collapse text-caption">
        <thead>
          <tr>
            <Th>Size</Th>
            <Th>可以點:星 px</Th>
            <Th>可以點:預覽</Th>
            <Th>唯讀:星 / 字 / 間距</Th>
            <Th>唯讀:預覽</Th>
            <Th>使用情境</Th>
          </tr>
        </thead>
        <tbody>
          {SIZES.map((sz) => (
            <tr key={sz}>
              <Td mono>{sz}{sz === 'md' ? ' ★Field default' : ''}</Td>
              <Td mono>{SIZE_PX[sz]}px · gap-1 (4px)</Td>
              <Td>
                <Rating defaultValue={4} size={sz} aria-label={`${sz} 尺寸示意，可以點的評分`} />
              </Td>
              <Td mono>{COMPACT[sz].star}px / {COMPACT[sz].text} / {COMPACT[sz].gap}</Td>
              <Td>
                <Rating value={4.5} count={892} readOnly size={sz} aria-label={`${sz} 尺寸示意，平均評分 4.5 星，共 5 星，892 則評論`} />
              </Td>
              <Td>{SIZE_USE[sz]}</Td>
            </tr>
          ))}
        </tbody>
      </table>

    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. 狀態行為
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior = {
  name: '狀態行為',
  render: () => {
    const [value, setValue] = useState(0)
    return (
      <ExampleStack>
        <ExampleSection
          title="預覽與給分"
          description="滑過星星只預覽，點選才更新分數。移到星星之間時仍可點選確認預覽值，移出整列則恢復原分數。"
        >
          <div className="flex items-center gap-[var(--layout-space-loose)]">
            <Rating value={value} onChange={setValue} size="lg" aria-label="為這次體驗評分" />
            <span className="text-caption text-fg-muted">{value ? value + ' 星' : '尚未評分'}</span>
          </div>
        </ExampleSection>
        <ExampleSection title="儲存中與停用" description="兩者都保留整排星星並暫停操作。儲存時用 loading，超過評分期限等限制用 disabled。">
          <Rating value={4} loading size="lg" aria-label="正在儲存 4 星評分" />
          <Rating value={4} disabled size="lg" aria-label="已超過評分期限，評分 4 星" />
        </ExampleSection>
        <ExampleSection title="唯讀結果">
          <Rating value={4.5} count={8921} readOnly size="lg" aria-label="平均評分 4.5 星，共 5 星，8,921 則評論" />
        </ExampleSection>
      </ExampleStack>
    )
  },
}

export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>可評分時，整列是單一 <code>slider</code>。<code>aria-valuenow</code> 是整星數，<code>aria-valuetext</code> 同時說出分數與滿分。</li>
      <li>Tab 聚焦整列，向上或向右加一星，向下或向左減一星。Home 回到 0，End 設為滿分。</li>
      <li>唯讀、停用與載入時改用 <code>role="img"</code>，不佔 Tab 停留點。停用時宣告 <code>aria-disabled</code>，載入時宣告 <code>aria-busy</code>。</li>
      <li>獨立使用唯讀評分時，提供完整名稱，例如 <code>aria-label="平均評分 4.7 星，共 5 星，12,843 則評論"</code>。Field 內的唯讀、停用與載入中評分會自動讀出標籤與分數。</li>
    </TutorialList>
  ),
}
