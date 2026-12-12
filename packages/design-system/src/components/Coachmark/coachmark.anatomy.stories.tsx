import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Bot, Sparkles, Users } from 'lucide-react'
import { Coachmark } from './coachmark'
import { MediaGradient } from './coachmark-story-helpers'
import { Button } from '@/design-system/components/Button/button'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

const meta: Meta = {
  title: 'Design System/Components/Coachmark/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── 1. Overview ──────────────────────────────────────────────────────────────

// 2026-09-17:這個元件本來定義在 story 的 `render()` 裡面。React 用「元件函式的身分」判斷是不是同一棵樹,
// 每次 setState 都會重新建立一個新的函式 → React 視為換了元件 → 底下整棵樹**卸載重掛**。
// 在 DataTable 那支上的實際後果:篩選面板一開著,點任何一個選項(不是只有新的全選按鈕)整個面板就消失。
// 抓到它的是 `scripts/gates/browser/select-all-footer-invariant.mjs`;同一天全 DS 掃出同一寫法五處,一起搬出來。
// 檢閱器的開關用 DS Checkbox(2026-10-28,原生 <input type="checkbox"> 換掉 —— 範例只用 DS 元件,story-rules.md「禁止」)
const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <Checkbox size="sm" label={<span className="font-mono">{label}</span>} checked={value} onCheckedChange={(v) => onChange(v === true)} />
)

// 元件總覽的卡片接上元件本來的行為(2026-10-28;錨點是單獨的觸發鈕 → tertiary,story-rules.md「按鈕 variant:單獨的按鈕一律 tertiary」):上一步 / 下一步換步、最後一步按「完成」關閉,點「AI 助理」再打開
const OverviewCoachmark = () => {
  const [current, setCurrent] = React.useState(2)
  const [open, setOpen] = React.useState(true)
  return (
    <Coachmark
      open={open}
      onOpenChange={setOpen}
      image={<MediaGradient from="var(--color-indigo-6)" to="var(--color-purple-6)" icon={Bot} label="AI 助理" />}
      title="試試新的 AI 助理"
      description="在任何文件中按下 AI 按鈕,讓 Claude 幫你摘要、翻譯或改寫內容。"
      step={{ current, total: 3 }}
      onPrev={current > 1 ? () => setCurrent(current - 1) : undefined}
      onSkip={current === 1 ? () => setOpen(false) : undefined}
      onNext={() => (current === 3 ? setOpen(false) : setCurrent(current + 1))}
      isLastStep={current === 3}
      side="right"
      align="start"
    >
      <Button variant="tertiary" startIcon={Bot}>AI 助理</Button>
    </Coachmark>
  )
}

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>Anatomy</H3>
        <Desc>
          Coachmark 是 Popover 的 composition pattern——消費 Popover 的浮層外殼 + overlay-surface Body/Footer padding,自己擁有的差異僅四點:(1) Header 可選(kind="tips"/"new-features"/ReactNode;single-step 常無、multi-step tour 建議帶),(2) 有 Media 區,(3) Footer 為 justify-between,(4) Footer 上方不畫分隔線 —— 整張卡只有 Header 底下那一條線(沒有 Header 就一條都沒有)。改 Popover 視覺 Coachmark 自動跟進。
        </Desc>
        <div className="flex items-start gap-8">
          <OverviewCoachmark />
          <div className="text-caption text-fg-secondary max-w-[280px]">
            <ul className="list-disc pl-4 space-y-1.5">
              <li><b>Media</b> — 可選,預設 16:9 比例,邊緣貼齊外殼圓角(Popover 外殼本來就沒有內距,超出圓角的部分裁掉)</li>
              <li><b>Body</b> — Title(text-body-lg font-medium) + Description(text-body text-fg-secondary)</li>
              <li><b>Footer</b> — justify-between;左 step 計數 / 右 actions(有上一步時為「上一步 + 下一步」;第一步沒有上一步時為「略過 + 下一步」);上方不畫分隔線</li>
            </ul>
          </div>
        </div>
      </div>

      <div>
        <H3>Structure breakdown</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>區塊</Th><Th>條件渲染</Th><Th>Padding</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td>Media</Td><Td mono>image != null</Td><Td mono>無 inner padding</Td><Td>full-width bg-muted,overflow-hidden;比例由 mediaRatio 控制(預設 16:9)</Td></tr>
              <tr><Td>Body</Td><Td mono>title || description</Td><Td mono>PopoverBody(px-loose;上下由容器自己給,layoutSpace 規則 4)</Td><Td>title(body-lg)+ desc(body)垂直 stack,desc 套 mt <code>--item-gap-label-desc-reading-lg</code>(2px)</Td></tr>
              <tr><Td>Footer</Td><Td mono>step || onSkip || onNext || onPrev</Td><Td mono>PopoverFooter(px-loose py-tight)</Td><Td>justify-between(不是 justify-end);上方不畫分隔線(PopoverFooter 預設有,這裡用 !border-t-0 拿掉)</Td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>Props 速查</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>children</Td><Td mono>ReactElement</Td><Td mono>—</Td><Td>anchor trigger element(Popover asChild Slot 單 element 契約,2026-07-05 型別收緊)</Td></tr>
              <tr><Td mono>open / onOpenChange</Td><Td mono>boolean / (o) =&gt; void</Td><Td mono>—</Td><Td>controlled 控制(多步 tour 必用)</Td></tr>
              <tr><Td mono>defaultOpen</Td><Td mono>boolean</Td><Td mono>—</Td><Td>uncontrolled 初始開啟狀態</Td></tr>
              <tr><Td mono>kind</Td><Td mono>'tips' | 'new-features' | ReactNode</Td><Td mono>—</Td><Td>有值則渲染 Header(tour-level title);'tips'→「使用技巧」、'new-features'→「新功能介紹」、ReactNode→自訂;multi-step tour 建議傳</Td></tr>
              <tr><Td mono>image</Td><Td mono>ReactNode</Td><Td mono>—</Td><Td>頂部 media 區;不傳則不渲染</Td></tr>
              <tr><Td mono>mediaRatio</Td><Td mono>number</Td><Td mono>16/9</Td><Td>media 長寬比(寬/高);可傳 4/3 / 1/1 / 3/4 覆寫</Td></tr>
              <tr><Td mono>title</Td><Td mono>ReactNode</Td><Td mono>—</Td><Td>標題(text-body-lg font-medium)</Td></tr>
              <tr><Td mono>description</Td><Td mono>ReactNode</Td><Td mono>—</Td><Td>說明文字(text-body text-fg-secondary)</Td></tr>
              <tr><Td mono>step</Td><Td mono>{'{ current, total }'}</Td><Td mono>—</Td><Td>步驟計數;有值 footer 左顯示「第 2 步,共 3 步」</Td></tr>
              <tr><Td mono>onSkip</Td><Td mono>() =&gt; void</Td><Td mono>—</Td><Td>略過鍵;不傳則不渲染</Td></tr>
              <tr><Td mono>onNext</Td><Td mono>() =&gt; void</Td><Td mono>—</Td><Td>推進鍵(下一步 / 完成 / 知道了);不傳則不渲染</Td></tr>
              <tr><Td mono>onPrev</Td><Td mono>() =&gt; void</Td><Td mono>—</Td><Td>上一步(第 2+ 步);不傳則不渲染</Td></tr>
              <tr><Td mono>isLastStep</Td><Td mono>boolean</Td><Td mono>false</Td><Td>true 時「下一步」改「完成」(單步驟改 doneLabel)</Td></tr>
              <tr><Td mono>doneLabel</Td><Td mono>string</Td><Td mono>'知道了'</Td><Td>single-step 完成 CTA 文字(僅單步驟使用)</Td></tr>
              <tr><Td mono>labels</Td><Td mono>{'Partial<{ previous; skip; next; finish; step(current, total) }>'}</Td><Td mono>上一步 / 略過 / 下一步 / 完成 / 第 N 步,共 M 步</Td><Td>footer 文案覆寫,與 DS 預設合併(DS 預設文案 = 中文,lib/i18n/README.md「Fallback chain」)</Td></tr>
              <tr><Td mono>side</Td><Td mono>'top' | 'right' | 'bottom' | 'left'</Td><Td mono>'bottom'</Td><Td>對齊 Popover props</Td></tr>
              <tr><Td mono>align</Td><Td mono>'start' | 'center' | 'end'</Td><Td mono>'center'</Td><Td>對齊 Popover props</Td></tr>
              <tr><Td mono>sideOffset</Td><Td mono>number</Td><Td mono>8</Td><Td>跟 Popover 一致的浮層間距(8px)</Td></tr>
              <tr><Td mono>className</Td><Td mono>string</Td><Td mono>'w-80 p-0 overflow-hidden'</Td><Td>預設寬 320px(比 Popover 的 w-72 寬,因放 media + 多行文字)</Td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

// ── 2. Inspector ─────────────────────────────────────────────────────────────

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => {
    const [hasImage, setHasImage] = React.useState(true)
    const [hasStep, setHasStep] = React.useState(true)
    const [isLast, setIsLast] = React.useState(false)
    const [hasPrev, setHasPrev] = React.useState(true)
    const [hasSkip, setHasSkip] = React.useState(true)
    // 卡片的按鈕接上元件本來的行為(2026-10-28):上一步 / 下一步換步,略過與「完成」關閉,點錨點再打開
    const [current, setCurrent] = React.useState(2)
    const [open, setOpen] = React.useState(true)

    return (
      <div className="grid grid-cols-2 gap-8">
        <div>
          <H3>預覽</H3>
          <div className="flex flex-col gap-4 items-start">
            {/* 五個開關是同一組選項 → <CheckboxGroup orientation="horizontal">,水平間距由它自帶(checkbox.spec.md「Orientation」),不手刻 flex-wrap gap */}
            <CheckboxGroup orientation="horizontal" aria-label="檢閱器開關" className="p-3 bg-muted rounded-md text-caption">
              <Toggle label="hasImage" value={hasImage} onChange={setHasImage} />
              <Toggle label="hasStep" value={hasStep} onChange={setHasStep} />
              <Toggle label="hasPrev" value={hasPrev} onChange={setHasPrev} />
              <Toggle label="hasSkip" value={hasSkip} onChange={setHasSkip} />
              <Toggle label="isLastStep" value={isLast} onChange={setIsLast} />
            </CheckboxGroup>
            <Coachmark
              open={open}
              onOpenChange={setOpen}
              image={hasImage ? <MediaGradient from="var(--color-indigo-6)" to="var(--color-purple-6)" icon={Sparkles} label="AI 續寫" /> : undefined}
              title="讓 AI 幫你續寫草稿"
              description="選取一段文字,AI 會依前後文續寫並保留你的語氣;不滿意可以一鍵重新產生。"
              step={hasStep ? { current, total: 3 } : undefined}
              onPrev={hasPrev ? () => setCurrent(Math.max(1, current - 1)) : undefined}
              onSkip={hasSkip ? () => setOpen(false) : undefined}
              onNext={() => (isLast ? setOpen(false) : setCurrent(Math.min(3, current + 1)))}
              isLastStep={isLast}
              side="right"
              align="start"
            >
              <Button variant="tertiary" size="sm" startIcon={Sparkles}>AI 續寫</Button>
            </Coachmark>
          </div>
        </div>

        <div>
          <H3>Inspect 面板</H3>
          <div className="overflow-x-auto">
            <table className="text-caption border-collapse w-full">
              <thead><tr><Th>類別</Th><Th>Token / 值</Th></tr></thead>
              <tbody>
                <tr><Td>外殼 bg</Td><Td><TokenCell token="--surface-raised" display="bg-surface-raised" /></Td></tr>
                <tr><Td>外殼 border</Td><Td><TokenCell token="--border" display="border-border" /></Td></tr>
                <tr><Td>外殼 radius</Td><Td mono>rounded-lg(8px)</Td></tr>
                <tr><Td>外殼 shadow</Td><Td mono>--elevation-200</Td></tr>
                <tr><Td>Width</Td><Td mono>w-80(320px)</Td></tr>
                <tr><Td>Media 背景</Td><Td><TokenCell token="--muted" display="bg-muted" /></Td></tr>
                <tr><Td>Media 比例</Td><Td mono>mediaRatio 預設 16/9(16:9);可覆寫</Td></tr>
                <tr><Td>Body padding</Td><Td mono>px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]</Td></tr>
                <tr><Td>Body gap</Td><Td mono>--item-gap-label-desc-reading-lg(Title body-lg → Description body,2px)</Td></tr>
                <tr><Td>Title typography</Td><Td mono>text-body-lg font-medium text-foreground</Td></tr>
                <tr><Td>Description typography</Td><Td mono>text-body text-fg-secondary</Td></tr>
                <tr><Td>Footer padding</Td><Td mono>px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]</Td></tr>
                <tr><Td>Footer layout</Td><Td mono>justify-between(左 step / 右 actions)</Td></tr>
                <tr><Td>Footer actions gap</Td><Td mono>gap-2</Td></tr>
                <tr><Td>Step typography</Td><Td mono>text-body text-fg-secondary tabular-nums</Td></tr>
                <tr><Td>Button size</Td><Td mono>sm(上一步 / 略過 / 下一步 全 sm)</Td></tr>
                <tr><Td>上一步 / 略過 variant</Td><Td mono>tertiary</Td></tr>
                <tr><Td>下一步 / 完成 variant</Td><Td mono>primary</Td></tr>
                <tr><Td>sideOffset</Td><Td mono>8px(對齊 Popover DS 設計準則)</Td></tr>
                <tr><Td>Layout-space</Td><Td mono>繼承 Popover(鎖 layout-space md;ui-size 跟觸發點那一區)</Td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )
  },
}

// ── 3. Color ─────────────────────────────────────────────────────────────────

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>區塊色彩對照</H3>
        <Desc>
          Coachmark 外殼 token 完全繼承 Popover(<code>--surface-raised</code> / <code>--border</code> / <code>--elevation-200</code>);自己擁有的色彩決策僅 Media bg 和 Step 計數。改 Popover 外殼 token 連動,不在此 override。
        </Desc>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>區塊</Th><Th>Token</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td>外殼 bg(繼承 Popover)</Td><Td><TokenCell token="--surface-raised" display="bg-surface-raised" /></Td><Td>浮層背景,比 surface 高一階</Td></tr>
              <tr><Td>外殼 border</Td><Td><TokenCell token="--border" display="border-border" /></Td><Td>標準邊框</Td></tr>
              <tr><Td>Media bg(Coachmark own)</Td><Td><TokenCell token="--muted" display="bg-muted" /></Td><Td>illustration / 透明 PNG 底色</Td></tr>
              <tr><Td>Title</Td><Td><TokenCell token="--foreground" display="text-foreground" /></Td><Td>主文字色</Td></tr>
              <tr><Td>Description</Td><Td><TokenCell token="--fg-secondary" display="text-fg-secondary" /></Td><Td>次要說明文字</Td></tr>
              <tr><Td>Step 計數</Td><Td><TokenCell token="--fg-secondary" display="text-fg-secondary" /></Td><Td>footer 左側數字(tabular-nums)</Td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

// ── 4. Size ──────────────────────────────────────────────────────────────────

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>預設 w-80(320px)</H3>
        <Desc>
          Coachmark 預設寬 320px,比 Popover 預設 w-72(288px)寬 32px——因為 Coachmark 主動推送,必須容納 media + 多行 description。Popover 多用於篩選 / 設定的短文字所以較窄。Coachmark 無 size variants(不像 Family 3 / 4 的 sm/md/lg)——單一預設寬符合「固定說明密度」的定位;特殊情境 consumer 用 className 覆寫。
        </Desc>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>元件</Th><Th>預設寬</Th><Th>px</Th><Th>為什麼</Th></tr></thead>
            <tbody>
              <tr><Td>Popover</Td><Td mono>w-72</Td><Td mono>288px</Td><Td>篩選 / 設定面板,內容短</Td></tr>
              <tr><Td>Coachmark</Td><Td mono>w-80</Td><Td mono>320px</Td><Td>需放 media + 多行 description</Td></tr>
              <tr><Td>Dialog</Td><Td mono>maxWidth 變動</Td><Td mono>400–720px</Td><Td>modal 內容量級別最大</Td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>Media 比例由 mediaRatio 控制(預設 16:9)</H3>
        <Desc>
          Media 區高度由寬度 × (1 / mediaRatio) 決定;預設 16:9(w-80 → media 高約 180px),同一段 tour 各步驟維持一致比例,consumer 不需自己算高度。需要時 consumer 可傳 mediaRatio(4/3 產品截圖 / 1/1 方圖 / 3/4 直式)覆寫。若 media 內容比例與設定不符,<code>overflow-hidden</code> 會裁切超出部分。
        </Desc>
      </div>

      <div>
        <H3>固定 width 的理由(無 sm/md/lg variant)</H3>
        <Desc>
          Coachmark 定位是「標準化教學卡片」,每個 tour 步驟應該視覺一致,讓使用者學會「Coachmark = 320px 說明卡」的 pattern。提供 size variant 會讓不同步驟大小不一造成視覺跳動,反而降低可用性。特殊情境(寬 media)由 consumer 傳 className 覆寫。
        </Desc>
      </div>
    </div>
  ),
}

// ── 5. State / Multi-step Behavior ───────────────────────────────────────────

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => {
    const [singleOpen, setSingleOpen] = React.useState(true)

    // 錨點本身就是卡片的觸發點(點它開關卡片),不另放「重新開啟 / 重設」(2026-10-28;登記簿 A19 / A12:範例不放測試用控制項)
    const [tourStep, setTourStep] = React.useState(0)
    const [tourOpen, setTourOpen] = React.useState(true)
    const tourTotal = 3
    const isLast = tourStep === tourTotal - 1

    return (
      <div className="flex flex-col gap-10">
        <div>
          <H3>單步 Coachmark(無 step,僅完成 CTA「知道了」)</H3>
          <Desc>
            最簡 Coachmark:單一完成 CTA(<code>doneLabel</code>,預設「知道了」),無 step 計數、無略過鍵(單步的略過與關閉是同一件事)。Esc 關閉;點「AI 助理」再打開。
          </Desc>
          <div className="flex items-start">
            <Coachmark
              open={singleOpen}
              onOpenChange={setSingleOpen}
              image={<MediaGradient from="var(--color-indigo-6)" to="var(--color-purple-6)" icon={Bot} label="AI 助理" />}
              title="試試 AI 助理"
              description="單步 Coachmark,僅一個完成 CTA(知道了),無步驟計數 / 略過鍵。"
              isLastStep
              onNext={() => setSingleOpen(false)}
              side="right"
              align="start"
            >
              <Button variant="tertiary" size="sm" startIcon={Bot}>AI 助理</Button>
            </Coachmark>
          </div>
        </div>

        <div>
          <H3>多步 Tour(第 N 步,共 M 步;含上一步)</H3>
          <Desc>
            Consumer 管理 <code>step</code> state;每步傳不同 <code>current</code>。第 2+ 步顯示「上一步」,最後步「下一步」變「完成」(<code>isLastStep</code>)。Footer 左側 step 計數使用 <code>tabular-nums</code> 讓數字等寬,切換步驟時不跳動。走完或略過後點錨點再打開。
          </Desc>
          <div className="flex items-start">
            <Coachmark
              open={tourOpen}
              onOpenChange={setTourOpen}
              image={<MediaGradient from="var(--color-indigo-6)" to="var(--color-purple-6)" icon={Users} label={`步驟 ${tourStep + 1}`} />}
              title={`步驟 ${tourStep + 1}:${['建立 Workspace', '邀請成員', '建立專案'][tourStep]}`}
              description="多步 tour 由 consumer 管理 current step,每步渲染一個 Coachmark anchor 到對應 feature。"
              step={{ current: tourStep + 1, total: tourTotal }}
              onPrev={tourStep > 0 ? () => setTourStep(tourStep - 1) : undefined}
              onSkip={() => setTourOpen(false)}
              onNext={() => (isLast ? setTourOpen(false) : setTourStep(tourStep + 1))}
              isLastStep={isLast}
              side="right"
              align="start"
            >
              <Button variant="tertiary" size="sm" startIcon={Users}>步驟 {tourStep + 1}</Button>
            </Coachmark>
          </div>
        </div>

        <div>
          <H3>Footer 按鈕渲染規則</H3>
          <Desc>
            每個 callback 有傳才渲染對應按鈕;無任何 footer callback 且無 step 時整個 Footer 不渲染(Body-only Coachmark)。
          </Desc>
          <div className="overflow-x-auto">
            <table className="text-caption border-collapse">
              <thead><tr><Th>情境</Th><Th>Footer 渲染</Th></tr></thead>
              <tbody>
                <tr><Td>無 step、無 callback</Td><Td>Footer 不渲染(僅 media + body)</Td></tr>
                <tr><Td>只 onNext</Td><Td>Footer 有推進鍵;左側保留 space(justify-between)</Td></tr>
                <tr><Td>step + onSkip + onNext</Td><Td>左 step 計數 / 右 略過 + 下一步</Td></tr>
                <tr><Td>step + onPrev + onSkip + onNext</Td><Td>左 step 計數 / 右 上一步 + 下一步(有 onPrev 時略過鍵被抑制,見 CTA 語義表)</Td></tr>
                <tr><Td>isLastStep + onNext</Td><Td>「下一步」→「完成」</Td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <H3>Focus / Esc / Click-outside(繼承 Popover)</H3>
          <Desc>
            Coachmark 大部分互動行為繼承 Popover。開啟時焦點落在內容區、不會自動跳到按鈕,避免你還在讀內容時就誤觸推進——按 Tab 才移到按鈕(單步、無標題列時一下即達推進鍵;有標題列會先到右上的關閉 X,多步則先經「上一步 / 略過」)。關閉後焦點回到觸發元素;按 Esc 關閉(效果等同退出,但不會觸發 <code>onSkip</code>);預設不鎖背景,你可以忽略它繼續原本的操作。
          </Desc>
        </div>
      </div>
    )
  },
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      {/* 原本一整段 whitespace-pre-line 字串(反引號原樣顯示、開頭「詳 coachmark.spec.md」是內部代號)→ 改成真的清單 */}
      <ul className="list-disc pl-5">
        <li><b className="text-foreground">焦點管理</b>:開啟時焦點落在內容區、不自動跳到按鈕,避免你還在讀內容時誤觸;按 Tab 才移到按鈕(單步、無標題列時一下即達推進鍵;有標題列 / 多步會先到關閉 X / 上一步 / 略過);關閉後焦點回到觸發元素</li>
        <li><b className="text-foreground">Esc 關閉</b>:預設啟用 —— 按 Esc 關閉浮層(效果等同退出),但不觸發 <code>onSkip</code>(Esc 是「關閉浮層」,不是「明確略過」)</li>
        <li><b className="text-foreground">ARIA</b>:觸發點自動帶 <code>aria-expanded</code> / <code>aria-controls</code>,內容是 <code>role=&quot;dialog&quot;</code></li>
        <li><b className="text-foreground">步驟計數</b>:<code>tabular-nums</code>,螢幕閱讀器讀「第 2 步,共 3 步」</li>
      </ul>
    </div>
  ),
}
