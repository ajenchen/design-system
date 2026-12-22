import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Bot, Sparkles, Users } from 'lucide-react'
import { Coachmark } from './coachmark'
import { MediaGradient } from './coachmark-story-helpers'
import { Button } from '@/design-system/components/Button/button'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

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
// 檢閱器的開關用 DS Checkbox(2026-10-28,原生 <input type="checkbox"> 換掉 —— 範例只用 DS 元件,story-rules.md「禁止自製控制項」)
const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <Checkbox size="sm" label={<span className="font-mono">{label}</span>} checked={value} onCheckedChange={(v) => onChange(v === true)} />
)

// 元件總覽的卡片接上元件本來的行為(2026-10-28;錨點是單獨的觸發鈕 → tertiary,story-rules.md「按鈕 variant 的選擇」):上一步 / 下一步換步、最後一步按「完成」關閉,點「AI 助理」再打開
const OverviewCoachmark = () => {
  const [current, setCurrent] = React.useState(2)
  const [open, setOpen] = React.useState(true)
  return (
    <Coachmark
      open={open}
      onOpenChange={setOpen}
      image={<MediaGradient from="var(--color-indigo-6)" to="var(--color-purple-6)" icon={Bot} label="AI 助理" />} // @primitive-color-allow: 圖區示意圖的風格配色,可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖)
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
        <H3>導覽卡片</H3>
        <Desc>標題列和圖片可省略。內容超過可用高度時，只有圖片和內文捲動，標題列與頁腳保持可見。</Desc>
        {/* 卡片預設打開、往下長(最高約 330px):留高,不蓋住下面的表 */}
        <div className="min-h-[22rem]">
          <OverviewCoachmark />
        </div>
      </div>

      <div>
        <H3>各區顯示條件</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>區塊</Th><Th>條件渲染</Th><Th>Padding</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td>Media</Td><Td mono>image != null</Td><Td mono>無 inner padding</Td><Td>full-width bg-muted,overflow-hidden;比例由 mediaRatio 控制(預設 16:9)</Td></tr>
              <tr><Td>Body</Td><Td mono>title || description</Td><Td mono>PopoverBody(px-loose;上下由容器自己給,layoutSpace 規則 4)</Td><Td>title(body-lg)+ desc(body)垂直 stack,desc 套 mt <code>--item-gap-label-desc-reading-lg</code>(2px)</Td></tr>
              <tr><Td>Footer</Td><Td mono>step || onSkip || onNext || onPrev</Td><Td mono>PopoverFooter(px-loose py-tight)</Td><Td>justify-between(不是 justify-end);上方不畫分隔線(PopoverFooter 預設有,這裡用 !border-t-0 拿掉)</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>Props 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>children</Td><Td mono>ReactElement</Td><Td mono>—</Td><Td>傳入一個觸發元件，省略時卡片固定在視窗右下角</Td></tr>
              <tr><Td mono>open / onOpenChange</Td><Td mono>boolean / (o) =&gt; void</Td><Td mono>—</Td><Td>由外層控制開關與導覽進度</Td></tr>
              <tr><Td mono>defaultOpen</Td><Td mono>boolean</Td><Td mono>—</Td><Td>未指定 open 時的初始狀態</Td></tr>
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
              <tr><Td mono>doneLabel</Td><Td mono>string</Td><Td mono>'知道了'</Td><Td>單步介紹的完成按鈕文字</Td></tr>
              <tr><Td mono>labels</Td><Td mono>{'Partial<{ previous; skip; next; finish; step(current, total) }>'}</Td><Td mono>上一步 / 略過 / 下一步 / 完成 / 第 N 步,共 M 步</Td><Td>逐項自訂按鈕、計數、標題列與朗讀文字</Td></tr>
              <tr><Td mono>side</Td><Td mono>'top' | 'right' | 'bottom' | 'left'</Td><Td mono>'bottom'</Td><Td>對齊 Popover props</Td></tr>
              <tr><Td mono>align</Td><Td mono>'start' | 'center' | 'end'</Td><Td mono>'center'</Td><Td>對齊 Popover props</Td></tr>
              <tr><Td mono>sideOffset</Td><Td mono>number</Td><Td mono>8</Td><Td>跟 Popover 一致的浮層間距(8px)</Td></tr>
              <tr><Td mono>className</Td><Td mono>string</Td><Td mono>'w-80 p-0 overflow-hidden'</Td><Td>預設寬 320px(比 Popover 的 w-72 寬,因放 media + 多行文字)</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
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
              image={hasImage ? <MediaGradient from="var(--color-indigo-6)" to="var(--color-purple-6)" icon={Sparkles} label="AI 續寫" /> : undefined} // @primitive-color-allow: 圖區示意圖的風格配色,可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖)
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
          <H3>檢閱設定</H3>
          <ScrollArea>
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
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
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
          背景、邊框與陰影沿用 Popover。圖片區另有底色，步驟計數採次要文字色。
        </Desc>
        <ScrollArea>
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
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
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
        <H3>卡片寬度與圖片高度</H3>
        <Desc>預設寬度為 <code>w-80</code>（320px）。圖片高度等於可用寬度除以 <code>mediaRatio</code>，超出範圍的部分會裁掉。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>用途</Th><Th>mediaRatio</Th><Th>圖片寬 320px 時的高度</Th></tr></thead>
            <tbody>
              <tr><Td>橫向示意圖（預設）</Td><Td mono>16 / 9</Td><Td>180px</Td></tr>
              <tr><Td>產品截圖</Td><Td mono>4 / 3</Td><Td>240px</Td></tr>
              <tr><Td>方形插圖</Td><Td mono>1</Td><Td>320px</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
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
          <H3>單步介紹</H3>
          <Desc>
            設定 <code>isLastStep</code> 並省略 <code>onPrev</code>，只顯示「知道了」。
          </Desc>
          <div className="flex items-start">
            <Coachmark
              open={singleOpen}
              onOpenChange={setSingleOpen}
              image={<MediaGradient from="var(--color-indigo-6)" to="var(--color-purple-6)" icon={Bot} label="AI 助理" />} // @primitive-color-allow: 圖區示意圖的風格配色,可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖)
              title="試試 AI 助理"
              description="選取會議記錄，快速整理決議與待辦事項。"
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
          <H3>多步導覽</H3>
          <Desc>
            外層更新 <code>step.current</code>。提供 <code>onPrev</code> 時，「上一步」取代「略過」。
          </Desc>
          <div className="flex items-start">
            <Coachmark
              open={tourOpen}
              onOpenChange={setTourOpen}
              image={<MediaGradient from="var(--color-indigo-6)" to="var(--color-purple-6)" icon={Users} label={`步驟 ${tourStep + 1}`} />} // @primitive-color-allow: 圖區示意圖的風格配色,可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖)
              title={['建立工作區', '邀請成員', '建立專案'][tourStep]}
              description={['輸入團隊名稱，建立共用工作區。', '輸入同事的電子郵件地址，寄送邀請。', '選擇專案範本，開始安排任務。'][tourStep]}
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
          <H3>頁腳按鈕</H3>
          <Desc>
            計數靠左，按鈕靠右。沒有計數與可用動作時省略頁腳。
          </Desc>
          <ScrollArea>
            <table className="text-caption border-collapse">
              <thead><tr><Th>情境</Th><Th>Footer 渲染</Th></tr></thead>
              <tbody>
                <tr><Td>無 step、無 callback</Td><Td>Footer 不渲染(僅 media + body)</Td></tr>
                <tr><Td>只 onNext</Td><Td>Footer 有推進鍵;左側保留 space(justify-between)</Td></tr>
                <tr><Td>step + onSkip + onNext</Td><Td>左 step 計數 / 右 略過 + 下一步</Td></tr>
                <tr><Td>step + onPrev + onSkip + onNext</Td><Td>左 step 計數 / 右 上一步 + 下一步(有 onPrev 時略過鍵被抑制,見 CTA 語義表)</Td></tr>
                <tr><Td>isLastStep + onNext + onPrev</Td><Td>「上一步」與「完成」</Td></tr>
              </tbody>
            </table>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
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
        <li>靠近按鈕的卡片開啟時，焦點先移到卡片本身。按 Tab 依序移到關閉按鈕、可捲動的內容和頁腳操作。按 Esc 關閉並返回觸發點，不會呼叫 <code>onSkip</code>。</li>
        <li>右下角卡片不會自動移動焦點。按 Alt+T（Mac 用 Option+T）進入卡片，再按 Esc 關閉。點擊頁面其他位置時卡片仍保留。</li>
        <li>卡片使用 <code>role="dialog"</code>，觸發點提供 <code>aria-expanded</code> 和 <code>aria-controls</code>。步驟計數會讀出目前進度與總步數。</li>
      </ul>
    </div>
  ),
}
