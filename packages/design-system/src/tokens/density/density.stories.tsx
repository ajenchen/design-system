import type { Meta, StoryObj } from '@storybook/react-vite'
import { Input } from '@/design-system/components/Input/input'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { TutorialPage, TutorialSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Tokens/Density',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: '用 `data-density` 同時調整元件高度和版面間距。標準密度（md）適合資訊較多的頁面，寬鬆密度（lg）讓操作區和留白更大。',
      },
    },
  },
}

export default meta
type Story = StoryObj

// ── Helpers ──────────────────────────────────────────────────────────────────

const columns = 'minmax(0, 2fr) 1fr 5ch 1fr 5ch'

function ColHeader() {
  return (
    // @layout-space-magic-ok: token 表表頭列幾何 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="grid gap-x-4 pb-2 border-b border-border mb-1" style={{ gridTemplateColumns: columns }}>
      <span />
      <span className="text-caption text-fg-muted">標準 md</span>
      <span />
      <span className="text-caption text-fg-muted">寬鬆 lg</span>
      <span />
    </div>
  )
}

function TokenRow({
  token, md, lg, desc, attr, isSolid = true,
}: {
  token: string; md: string; lg: string; desc?: string
  attr: string; isSolid?: boolean
}) {
  return (
    // @layout-space-magic-ok: token 表同質列 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="grid items-center gap-x-4 border-b border-border py-3 last:border-0"
      style={{ gridTemplateColumns: columns }}>
      <div>
        <code className="block whitespace-normal wrap-anywhere text-caption font-medium text-fg-secondary">{token}</code>
        {desc && <span className="text-caption text-fg-muted">{desc}</span>}
      </div>
      {/* md */}
      <div className="min-w-0" {...{ [attr]: 'md' }}>
        <div
          className={`max-w-full rounded-md ${isSolid ? 'bg-primary' : 'bg-primary-subtle'}`}
          style={isSolid
            ? { height: `var(${token})`, width: '100%' }
            : { height: '20px', width: `var(${token})` }
          }
        />
      </div>
      <span className="text-caption text-fg-muted text-right">{md}</span>
      {/* lg */}
      <div className="min-w-0" {...{ [attr]: 'lg' }}>
        <div
          className={`max-w-full rounded-md ${isSolid ? 'bg-primary' : 'bg-primary-subtle'}`}
          style={isSolid
            ? { height: `var(${token})`, width: '100%' }
            : { height: '20px', width: `var(${token})` }
          }
        />
      </div>
      <span className="text-caption text-fg-muted text-right">{lg}</span>
    </div>
  )
}

// ── 1. Overview ──────────────────────────────────────────────────────────────

// 2026-09-17:這個元件本來定義在 story 的 `render()` 裡面。React 用「元件函式的身分」判斷是不是同一棵樹,
// 每次 setState 都會重新建立一個新的函式 → React 視為換了元件 → 底下整棵樹**卸載重掛**。
// 在 DataTable 那支上的實際後果:篩選面板一開著,點任何一個選項(不是只有新的全選按鈕)整個面板就消失。
// 抓到它的是 `scripts/gates/browser/select-all-footer-invariant.mjs`;同一天全 DS 掃出同一寫法五處,一起搬出來。
const Page = ({ mode }: { mode: 'md' | 'lg' }) => (
  <div data-density={mode} className="flex-1 border-r border-border last:border-0">
    <div
      className="border-b border-border bg-surface flex items-center"
      style={{ paddingLeft: 'var(--layout-space-loose)', paddingRight: 'var(--layout-space-loose)', paddingTop: 'var(--layout-space-tight)', paddingBottom: 'var(--layout-space-tight)' }}
    >
      <span className="text-caption font-medium text-fg-secondary">
        {mode === 'md' ? '標準密度（md）' : '寬鬆密度（lg）'}
      </span>
    </div>
    <div style={{ padding: `var(--layout-space-tight) var(--layout-space-loose) 0` }}>
      <Input aria-label="專案名稱" defaultValue="行動版改版" />
    </div>
    {/* 表單欄位與操作列各為一組。 */}
    <div
      className="flex"
      style={{ padding: 'calc(var(--layout-space-loose) * 2) var(--layout-space-loose) 0' }}
    >
      <Button variant="primary" onClick={() => toast({ variant: 'success', title: '已儲存變更' })}>儲存變更</Button>
    </div>
    {/* 按鈕 → 整頁底 = bottom 48:整頁高度撐滿、最後是一般元素(layoutSpace.spec.md 規則 4 第 1 列;user 2026-10-28 對整頁 Main 改 48
        回「這個沒問題」)。2026-07-14 audit Dim 68 之後這段 48 一度畫在「內容 → 按鈕」之間,照規則 4 改回 body 最後一個元素之下。 */}
    <div style={{ height: 'var(--layout-space-bottom)', borderTop: '1px dashed var(--border)' }}
      className="flex items-center justify-center">
      <span className="text-caption text-fg-muted">按鈕下方固定留 48px</span>
    </div>
  </div>
)

export const Overview: Story = {
  name: '總覽',
  render: () => (
    <TutorialPage>
      <TutorialSection title="只增加留白，還是同步放大按鈕">
        <div className="flex flex-wrap gap-[var(--layout-space-loose)]">
          {[
            { label: '標準密度', density: 'md', uiSize: undefined },
            { label: '只放大間距', density: 'lg', uiSize: 'md' },
            { label: '寬鬆密度', density: 'lg', uiSize: undefined },
          ].map(({ label, density, uiSize }) => (
            <div key={label} className="flex flex-col gap-[var(--layout-space-tight)]">
              <span>{label}</span>
              <div data-density={density} data-ui-size={uiSize}
                className="rounded-md border border-border bg-surface p-[var(--layout-space-loose)]">
                <Button onClick={() => toast({ title: '已儲存變更', variant: 'success' })}>儲存變更</Button>
              </div>
            </div>
          ))}
        </div>
        <p>中間一組使用 <code>data-density="lg"</code>，再用 <code>data-ui-size="md"</code> 保留原本的按鈕高度。</p>
      </TutorialSection>
      <Toaster />
    </TutorialPage>
  ),
}

export const UISize: Story = {
  name: 'UI 尺寸',
  parameters: {
    docs: {
      description: {
        story: '比較兩種密度下的元件高度。最小尺寸 xs 固定為 24px。',
      },
    },
  },
  render: () => (
    // 段落 = 共用教學頁元件的 TutorialSection(2026-10-20 T7 甲:原本兩組表格之間只有 loose,與組內「標題 → 表格」同一個量級)
    <TutorialPage>
      {/* 表格寬 = 原本的整頁 max-w-2xl(頁根不再自訂寬,BA-tutorial-width) */}
      <TutorialSection title="按鈕與輸入框高度">
        <div className="max-w-2xl">
          <ColHeader />
          <TokenRow attr="data-ui-size" token="--field-height-xs" md="24px" lg="24px" />
          <TokenRow attr="data-ui-size" token="--field-height-sm" md="28px" lg="32px" />
          <TokenRow attr="data-ui-size" token="--field-height-md" md="32px" lg="36px" />
          <TokenRow attr="data-ui-size" token="--field-height-lg" md="36px" lg="40px" />
        </div>
      </TutorialSection>
      <TutorialSection title="表格列高">
        <div className="max-w-2xl">
          <ColHeader />
          <TokenRow attr="data-ui-size" token="--table-row-sm" md="32px" lg="40px" />
          <TokenRow attr="data-ui-size" token="--table-row-md" md="40px" lg="48px" />
          <TokenRow attr="data-ui-size" token="--table-row-lg" md="48px" lg="56px" />
        </div>
      </TutorialSection>
    </TutorialPage>
  ),
}

// ── 3. Layout Space ──────────────────────────────────────────────────────────

export const LayoutSpace: Story = {
  name: '版面間距',
  parameters: {
    docs: {
      description: {
        story: '切換密度時，頁面側邊和標頭留白跟著變，底部留白維持 48px。',
      },
    },
  },
  render: () => (
    <div className="max-w-2xl">
      <ColHeader />
      <TokenRow attr="data-layout-space" token="--layout-space-loose"  md="16px" lg="24px" desc="頁面側邊、內容區外層" isSolid={false} />
      <TokenRow attr="data-layout-space" token="--layout-space-tight"  md="12px" lg="16px" desc="標頭上下內距" isSolid={false} />
      {/* 2026-07-14 audit Dim 68:bottom ≠ 通用「頁面底部留白」— layoutSpace.spec.md 定義為
          「結論留白」(body 收尾);容器底看最後一個東西(spec 規則 4)*/}
      <TokenRow attr="data-layout-space" token="--layout-space-bottom" md="48px" lg="48px" desc="內容區底部留白" isSolid={false} />
    </div>
  ),
}

// ── 4. Page Layout ───────────────────────────────────────────────────────────

export const PageLayout: Story = {
  name: '頁面版型',
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        story: '編輯專案名稱，對照兩種密度下的欄位、按鈕與頁面留白。',
      },
    },
  },
  render: () => {

    return (
      <>
        <div className="grid min-h-64 grid-cols-1 sm:grid-cols-2">
          <Page mode="md" />
          <Page mode="lg" />
        </div>
        {/* 「儲存變更」的回饋 Toast(toast.spec.md:每個獨立 story root 一個 Toaster) */}
        <Toaster />
      </>
    )
  },
}
