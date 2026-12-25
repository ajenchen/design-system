// @story-baseline: patterns/header-canonical/header-canonical.stories.tsx#Overview — SurfaceHeader 段(title text-body-lg font-medium + dismiss size=sm)+ components/Dialog/dialog.stories.tsx footer 檔式(取消 tertiary + primary CTA)
//
// Internal Pattern 參照 story(對標 patterns/header-canonical 的 anatomy 參照定位)。
// SurfaceHeader / SurfaceBody / SurfaceFooter 是 @internal primitive——end-user 用
// DialogHeader / SheetHeader / PopoverHeader 等 wrapper,不直接 import;
// 本頁給 DS contributor 看「overlay 三段式結構 + padding / 分隔線契約」長什麼樣。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import * as React from 'react'
import type { ReactNode } from 'react'
import { X, ChevronUp, ChevronDown, Link2, MoreVertical, RotateCcw, Trash2 } from 'lucide-react'
import { OVERLAY_FRAME_CLASS, useOverlayFrame } from '@/design-system/lib/corner-notch'
import { cn } from '@/lib/utils'
import { SurfaceHeader, SurfaceBody, SurfaceFooter, SurfaceEyebrow, COMPACT_HEADER_SLOT } from './overlay-surface'
import { Button } from '@/design-system/components/Button/button'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose, DialogPaneHeader, DialogPaneTitle } from '@/design-system/components/Dialog/dialog'
import { Sheet, SheetHeader, SheetTitle } from '@/design-system/components/Sheet/sheet'
import { ValueTruncationTooltipProbe } from '@/design-system/components/Field/_field-contract-probes'
import { Popover, PopoverHeader, PopoverTitle } from '@/design-system/components/Popover/popover'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal Patterns/Overlay Surface',
  parameters: {
    layout: 'padded',
  },
}

export default meta
type Story = StoryObj

// 原生 inert(不可互動的示意):React 18 要傳空字串、19 起是 boolean —— 同 menu-item.tsx / sidebar.tsx 的 INERT_SPREAD 寫法
const INERT_SPREAD = (Number.parseInt(React.version, 10) >= 19 ? { inert: true } : { inert: '' }) as object

/** 模擬 consumer Content 外殼——radius / border / shadow / bg 是浮層外殼職責,
 *  由 Dialog / Popover 的 Content 自己套(spec「不屬本 primitive 的職責」段 token 組)。 */
function Shell({ children, className, inert, dialog }: { children: ReactNode; className?: string; inert?: boolean; /** 內文會捲的那幾則:跟真的對話框一樣帶角色與名稱(捲動區的圖層認這個角色,styles/base.css「浮層裡的捲動區自己一層」) */ dialog?: string }) {
  return (
    <div
      {...(inert ? INERT_SPREAD : {})}
      {...(dialog ? { role: 'dialog', 'aria-label': dialog } : {})}
      // 圓角怎麼裁跟真的浮層外框同一套(Dialog / Popover:三個一起用,lib/corner-notch.ts)
      ref={useOverlayFrame()}
      data-corner-frame=""
      className={cn(
        OVERLAY_FRAME_CLASS,
        'rounded-lg border border-border bg-surface-raised shadow-[var(--elevation-200)] [--surface-inner-radius:calc(var(--radius-lg)-1px)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

// 三段式結構:Header(border-b)/ Body / Footer(border-t)各自的 padding 契約。
// 對標 Dialog「邀請成員」場景;header title = modal-tier typography(text-body-lg font-medium)。
// 這一則只示範版面:整個外殼 inert(不可互動的示意,按鈕不會假裝能按);可操作的版本見 Dialog 展示。
// 測試專用:讀者看「內文捲動」就有同樣三段;內容短、不捲的這個狀態留給 header-first-gap、layout-body-edges 與
// overlay-footer-gutter 三支閘量。
export const ThreePartStructure: Story = {
  name: '三段式結構',
  tags: ['test-only'],
  render: () => (
    <ExampleSection description="這是靜態示意。標題與操作列各自帶分隔線，內容區不必再加線。">
      <Shell className="w-[420px] max-w-full" inert>
        <SurfaceHeader>
          {/* 標題單行截斷 → 截斷時掛全文 tooltip(同 DialogTitle:TruncatedText display="block") */}
          <h2 className="flex-1 min-w-0 text-body-lg font-medium text-foreground"><TruncatedText display="block">邀請成員加入專案</TruncatedText></h2>
          <Button iconOnly dismiss size="sm" startIcon={X} aria-label="關閉" />
        </SurfaceHeader>
        <SurfaceBody>
          <p className="text-body text-foreground">
            邀請林雅婷加入「Acme 品牌改版」專案？
          </p>
          {/* @layout-space-magic-ok: SurfaceBody 內第二段落的段距 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
          <p className="mt-2 text-caption text-fg-secondary">
            她接受邀請後，就能檢視專案並留言。
          </p>
        </SurfaceBody>
        <SurfaceFooter>
          <Button variant="tertiary">取消</Button>
          <Button variant="primary">寄出邀請</Button>
        </SurfaceFooter>
      </Shell>
    </ExampleSection>
  ),
}

// 條款內文:讀者看的 Dialog 與測試專用的骨架共用一份。長度照真的條款更新寫,一般視窗高度放不下才看得到內文捲動
const TERMS_UPDATES = [
  { title: '1. 資料保存期限', body: '工作區內容的保存期限由 30 天調整為 90 天。刪除的專案、留言與附件在這段期間內可以由管理員復原，到期後我們會將資料匿名化，之後就無法還原。' },
  { title: '2. 資料存放區域', body: '新增亞太區域的資料中心。新建立的工作區可以在建立時選擇區域；既有工作區由管理員到「設定 › 資料區域」提出遷移，過程中可以照常使用，完成後會寄信通知。' },
  { title: '3. API 使用額度', body: '免費方案的 API 呼叫額度調整為每月 10,000 次，超過的部分依實際用量計費。用量達到 80% 與 100% 時，我們會通知工作區的帳務聯絡人。' },
  { title: '4. 協助處理資料的廠商', body: '清單新增兩家內容傳遞服務廠商，負責加快圖片與附件的載入速度。它們只會處理檔案內容，不會取得成員的帳號資料。完整清單請見信任中心。' },
  { title: '5. 帳單爭議', body: '對帳單有疑問時，可以提出申訴的期限由收到帳單後 14 天延長為 30 天。申訴期間該筆費用暫緩收取，工作區的功能不受影響。' },
  { title: '6. 帳號安全', body: '管理員可以要求所有成員開啟兩步驟驗證。未在期限內完成設定的成員，下次登入時需要先完成設定才能繼續使用。' },
  { title: '7. AI 功能', body: '工作區內容不會用來訓練模型。使用 AI 摘要與改寫時，內容只用來產生當次的結果，管理員可以在設定頁關閉整個工作區的 AI 功能。' },
  { title: '8. 服務中斷的補償', body: '付費方案每月可用率低於 99.9% 時，可以在次月底前申請費用折抵。預先公告的維護時間不列入計算。' },
  { title: '9. 終止服務', body: '取消訂閱後，工作區會保留到當期結束。結束前可以匯出全部內容；結束後 90 天內重新訂閱，仍可以恢復原本的資料。' },
  { title: '10. 生效日期', body: '這次更新於 2027 年 2 月 1 日生效。生效後繼續使用服務，表示你同意更新後的條款；不同意的話，可以在生效前取消訂閱並匯出資料。' },
]

// 內文捲動:標題列與操作列固定、內文自己捲。讀者看的用真的 Dialog,按了才開(story-rules「預設開啟的模態浮層 story」);
// 條款是固定文案 → height="hug"(dialog.spec.md「高度軸」),長到視窗上限才由內文捲,不另外壓低高度。
function BodyScrollDialog() {
  return (
    <>
      <Toaster />
      <ExampleSection description="標題與操作列留在原位，各自帶一條分隔線，內容區不必再加線。打開後用 Tab 移到條款，按方向鍵捲動。">
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="tertiary">查看服務條款更新</Button>
          </DialogTrigger>
          <DialogContent height="hug">
            <DialogHeader>
              <DialogTitle>服務條款更新</DialogTitle>
            </DialogHeader>
            <DialogBody>
              <div className="flex flex-col gap-[var(--layout-space-loose)] text-body text-foreground">
                {TERMS_UPDATES.map(({ title, body }) => (
                  <div key={title}>
                    <h3 className="text-h6 font-medium mb-[var(--layout-space-tight)]">{title}</h3>
                    <p>{body}</p>
                  </div>
                ))}
              </div>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="tertiary">稍後再讀</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="primary" onClick={() => toast({ variant: 'success', title: '已同意服務條款' })}>我已閱讀並同意</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </ExampleSection>
    </>
  )
}

// 測試專用的骨架:直接用 SurfaceBody,驗它自己接得到 tabIndex 與具名區域(Dialog 的內文走 DialogBody,量不到這件事)。
// Shell 需 flex flex-col(viewport-aware scroll chain:中間 wrapper 斷鏈 = body 不捲);標題列與頁尾 inert。
function BodyScrollFixture() {
  return (
    <Shell dialog="服務條款更新" className="flex h-[280px] w-[420px] max-w-full flex-col">
      <SurfaceHeader {...INERT_SPREAD}>
        <h2 className="flex-1 min-w-0 text-body-lg font-medium text-foreground"><TruncatedText display="block">服務條款更新</TruncatedText></h2>
        <Button iconOnly dismiss size="sm" startIcon={X} aria-label="關閉" />
      </SurfaceHeader>
      <SurfaceBody
        tabIndex={0}
        role="region"
        aria-label="服務條款更新內容"
      >
        <div className="flex flex-col gap-[var(--layout-space-loose)] text-body text-foreground">
          {TERMS_UPDATES.map(({ title, body }) => (
            <div key={title}>
              <h3 className="text-h6 font-medium mb-[var(--layout-space-tight)]">{title}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </SurfaceBody>
      <SurfaceFooter {...INERT_SPREAD}>
        <Button variant="tertiary">稍後再讀</Button>
        <Button variant="primary">我已閱讀並同意</Button>
      </SurfaceFooter>
    </Shell>
  )
}

export const BodyScroll: Story = {
  name: '內文捲動',
  render: () => <BodyScrollDialog />,
}

// test-only:內文區可捲、可用鍵盤聚焦(原本寫在展示那則的 play 裡,並用 demoFocus keep 留住焦點)
export const BodyScrollKeyboard: Story = {
  name: '內文捲動(鍵盤)',
  tags: ['test-only'],
  // @example-basis: overlay-surface.spec.md「機械驗證該具名節點確實 overflow 且可聚焦」
  parameters: { demoFocus: 'keep' },
  render: () => <BodyScrollFixture />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const scrollRegion = canvas.getByRole('region', {
      name: '服務條款更新內容',
    })

    await expect(scrollRegion.scrollHeight).toBeGreaterThan(scrollRegion.clientHeight)
    await expect(scrollRegion).toHaveAttribute('tabindex', '0')
    scrollRegion.focus()
    await expect(scrollRegion).toHaveFocus()
  },
}

// test-only:捲動層焦點框四邊都畫得出來(閘 scripts/gates/browser/scroll-area-tab-stop-invariant.mjs (C) 量;BL-510)。
// 列是 relative(產品常見:列上掛角標 / 浮出操作),內容放不下、捲到底緣時列壓在框的底邊上 —— 框只畫在捲動層自己身上時被列蓋掉一段,
// SurfaceBody 自己的 `::after` 把同一圈框再畫在列上面(overlay-surface.spec.md「SurfaceBody」)。只服務量測,不是給讀者看的範例。
const NOTIFY_ROWS = ['新留言提到你', '指派給你的工單有更新', '你追蹤的專案改了截止日', '每週摘要', '帳單與付款通知', '登入新裝置提醒', '整合服務斷線', '團隊成員加入或離開']
export const BodyScrollRing: Story = {
  name: '內文捲動(焦點框量測)',
  tags: ['test-only'],
  // @example-basis: overlay-surface.spec.md「Focus ownership」放不下時使用端傳 tabIndex={0} + role="region" + aria-label
  render: () => (
    <Shell dialog="通知設定" className="flex h-[240px] w-[360px] flex-col">
      <SurfaceHeader {...INERT_SPREAD}>
        <h2 className="flex-1 min-w-0 text-body-lg font-medium text-foreground"><TruncatedText display="block">通知設定</TruncatedText></h2>
      </SurfaceHeader>
      <SurfaceBody tabIndex={0} role="region" aria-label="通知項目">
        {NOTIFY_ROWS.map((label) => (
          <div key={label} className="relative flex items-center bg-surface py-[var(--layout-space-tight)] text-body text-foreground">{label}</div>
        ))}
      </SurfaceBody>
    </Shell>
  ),
}

// test-only:標題區幾何夾具(閘 scripts/gates/browser/overlay-header-title-area-invariant.mjs 量)。
// 規則住 overlay-surface.spec.md「SurfaceHeader」標題區:× 固定頂部、佔位 = 標題一行高,小標 / 說明出現與否都不移動;小標 12 / 500 / fg-secondary、距標題 2px、一行;
// 說明與小標不並用(所以沒有「小標 + 說明」這格)。Modal 層級(標題 16,Dialog / Sheet)與非 modal 層級(標題 14、COMPACT_HEADER_SLOT,Popover / 決策卡)各一組。
// 寫法照 DialogHeader / PopoverHeader:左欄 flex-1 min-w-0、× 帶 data-dismiss(靠上那條規則認它);說明照 DialogDescription 的字樣與間距。
function TitleAreaCase({ tier, name, eyebrow, title, description }: { tier: 'modal' | 'popover'; name: string; eyebrow?: string; title: string; description?: string }) {
  const modal = tier === 'modal'
  return (
    <Shell className="w-[420px] max-w-full" inert>
      <div data-tier={tier} data-case={name}>
        <SurfaceHeader className={modal ? undefined : COMPACT_HEADER_SLOT}>
          <div className="flex-1 min-w-0">
            {eyebrow && <SurfaceEyebrow>{eyebrow}</SurfaceEyebrow>}
            <h2 data-header-part="title" className={cn('font-medium text-foreground', modal ? 'text-body-lg' : 'text-body')}>
              <TruncatedText display="block">{title}</TruncatedText>
            </h2>
            {description && (
              <p data-header-part="description" className="mt-[var(--item-gap-label-desc-reading-lg)] text-body text-fg-secondary">{description}</p>
            )}
          </div>
          <Button data-dismiss iconOnly dismiss size="sm" startIcon={X} aria-label="關閉" />
        </SurfaceHeader>
      </div>
    </Shell>
  )
}

export const HeaderTitleArea: Story = {
  name: '標題區組合',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      <TitleAreaCase tier="modal" name="modal-title" title="修復付款流程 bug" />
      <TitleAreaCase tier="modal" name="modal-description" title="修復付款流程 bug" description="#PROJ-1234 · 指派給陳大明" />
      <TitleAreaCase tier="modal" name="modal-eyebrow" eyebrow="Acme 品牌改版 · 官網、App 與門市視覺識別全面更新(設計、行銷、工程三組共同專案)" title="邀請成員加入專案" />
      <TitleAreaCase tier="popover" name="popover-title" title="看板篩選" />
      <TitleAreaCase tier="popover" name="popover-eyebrow" eyebrow="專案 Apollo" title="看板篩選" />
    </div>
  ),
}

// ── 標題列右側按鈕位(測試;閘 scripts/gates/browser/overlay-header-actions-invariant.mjs)──
// 規則住 overlay-surface.spec.md「SurfaceHeader」右側按鈕位:consumer 只傳按鈕(`actions`)與 ×(`dismiss`),
// 兩者都有時分隔線由 SurfaceHeader 自動放(action-bar.spec.md「五、分隔線規則」第 3 條、「分隔線幾何」兩側各 12)。
// data-expect 寫明這一格該有什麼,閘照它判(少了 / 多了都紅)。Dialog / Sheet / Popover 各自的 Header 也各放一格,
// 證明三個 wrapper 都把 actions 交給同一個位子(不是各自排)。
const prev = <Button variant="text" iconOnly size="sm" startIcon={ChevronUp} aria-label="上一筆任務" />
const next = <Button variant="text" iconOnly size="sm" startIcon={ChevronDown} aria-label="下一筆任務" />
const xBtn = <Button data-dismiss iconOnly dismiss size="sm" startIcon={X} aria-label="關閉" />
function ActionsCase({ name, expect, compact, children }: { name: string; expect: string; compact?: boolean; children: ReactNode }) {
  return (
    <Shell className={compact ? 'w-[320px]' : 'w-[480px]'} inert>
      <div data-case={name} data-expect={expect}>{children}</div>
    </Shell>
  )
}
// 標題寫在標題槽裡(同上方 TitleAreaCase):chrome / 浮層標題槽裡的 <h2> 是範例的產品標題,
// 包成回傳 <h2> 的小元件會被 tutorial-page-invariant R2 當成手寫段落標題(Patterns 文件頁)。
const caseTitleClass = (compact?: boolean) => cn('font-medium text-foreground', compact ? 'text-body' : 'text-body-lg')

export const HeaderActions: Story = {
  name: '標題列右側按鈕位',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      <ActionsCase name="surface-actions-dismiss" expect="actions,dismiss">
        <SurfaceHeader actions={<>{prev}{next}</>} dismiss={xBtn}><h2 data-header-part="title" className={caseTitleClass()}><TruncatedText display="block">WM-142 結帳流程改版</TruncatedText></h2></SurfaceHeader>
      </ActionsCase>
      <ActionsCase name="surface-bounded-dismiss" expect="actions,dismiss,bounded">
        <SurfaceHeader actions={<Button variant="tertiary" size="sm" startIcon={Link2}>複製連結</Button>} dismiss={xBtn}><h2 data-header-part="title" className={caseTitleClass()}><TruncatedText display="block">WM-142 結帳流程改版</TruncatedText></h2></SurfaceHeader>
      </ActionsCase>
      <ActionsCase name="surface-actions-only" expect="actions">
        <SurfaceHeader actions={<Button variant="text" iconOnly size="sm" startIcon={ChevronDown} aria-label="收合" />}><h2 data-header-part="title" className={caseTitleClass()}><TruncatedText display="block">上傳 3 個檔案</TruncatedText></h2></SurfaceHeader>
      </ActionsCase>
      <ActionsCase name="surface-dismiss-only" expect="dismiss">
        <SurfaceHeader dismiss={xBtn}><h2 data-header-part="title" className={caseTitleClass()}><TruncatedText display="block">邀請成員加入專案</TruncatedText></h2></SurfaceHeader>
      </ActionsCase>
      <ActionsCase name="surface-compact-actions-dismiss" expect="actions,dismiss" compact>
        <SurfaceHeader className={COMPACT_HEADER_SLOT} actions={<Button variant="text" iconOnly size="sm" startIcon={RotateCcw} aria-label="恢復預設" />} dismiss={xBtn}><h2 data-header-part="title" className={caseTitleClass(true)}><TruncatedText display="block">看板篩選</TruncatedText></h2></SurfaceHeader>
      </ActionsCase>
      <ActionsCase name="dialog-header" expect="actions,dismiss">
        <Dialog><DialogHeader actions={<>{prev}{next}</>}><DialogTitle>WM-142 結帳流程改版</DialogTitle></DialogHeader></Dialog>
      </ActionsCase>
      <ActionsCase name="sheet-header" expect="actions,dismiss">
        <Sheet><SheetHeader actions={<Button variant="text" iconOnly size="sm" startIcon={MoreVertical} aria-label="更多操作" />}><SheetTitle>修復付款流程 bug</SheetTitle></SheetHeader></Sheet>
      </ActionsCase>
      <ActionsCase name="popover-header" expect="actions,dismiss" compact>
        <Popover><PopoverHeader actions={<Button variant="text" iconOnly size="sm" startIcon={RotateCcw} aria-label="恢復預設" />}><PopoverTitle>看板篩選</PopoverTitle></PopoverHeader></Popover>
      </ActionsCase>
      {/* 欄內標頭(dialog.spec.md「欄內標頭(DialogPaneHeader)」):不能單獨關的右欄只有操作;能單獨關的並排面板 closable → 操作 + 分隔線 + ×(BL-065);
          子頁 onBack → 標題前的返回鈕,不長高、對齊標題、不算右側操作(BL-038)。標題帶 data-header-part 給返回鈕那幾項量。 */}
      <ActionsCase name="dialog-pane-header" expect="actions">
        <Dialog><DialogPaneHeader actions={<Button variant="text" iconOnly size="sm" startIcon={RotateCcw} aria-label="通知全部恢復預設" />}><DialogPaneTitle data-header-part="title">通知</DialogPaneTitle></DialogPaneHeader></Dialog>
      </ActionsCase>
      <ActionsCase name="dialog-pane-header-closable" expect="actions,dismiss">
        <Dialog><DialogPaneHeader closable onClose={() => {}} closeAriaLabel="關閉狀態設定" actions={<Button variant="text" iconOnly size="sm" startIcon={Trash2} aria-label="刪除狀態" />}><DialogPaneTitle data-header-part="title">進行中</DialogPaneTitle></DialogPaneHeader></Dialog>
      </ActionsCase>
      <ActionsCase name="dialog-pane-header-closable-only" expect="dismiss">
        <Dialog><DialogPaneHeader closable onClose={() => {}} closeAriaLabel="關閉欄位設定"><DialogPaneTitle data-header-part="title">預計完成日</DialogPaneTitle></DialogPaneHeader></Dialog>
      </ActionsCase>
      <ActionsCase name="dialog-pane-header-back" expect="back">
        <Dialog><DialogPaneHeader onBack={() => {}} backAriaLabel="返回通知"><DialogPaneTitle data-header-part="title">新增通知規則</DialogPaneTitle></DialogPaneHeader></Dialog>
      </ActionsCase>
      <ActionsCase name="dialog-pane-header-back-actions-dismiss" expect="back,actions,dismiss">
        <Dialog><DialogPaneHeader onBack={() => {}} backAriaLabel="返回狀態清單" closable onClose={() => {}} closeAriaLabel="關閉狀態設定" actions={<Button variant="text" iconOnly size="sm" startIcon={Trash2} aria-label="刪除轉換規則" />}><DialogPaneTitle data-header-part="title">進行中 → 已完成 的轉換規則</DialogPaneTitle></DialogPaneHeader></Dialog>
      </ActionsCase>
    </div>
  ),
}

// ── 標題截斷 tooltip(測試;閘 scripts/gates/browser/overlay-header-title-area-invariant.mjs 第 (3) 層)──
// 規則住 overlay-surface.spec.md「SurfaceHeader」標題:單行截斷 + 截斷才顯的 tooltip(tooltip.spec.md「截斷文字 → 用 tooltip 顯示完整內容」)。
// Dialog / Sheet / Popover 的真標題元件各一格(不 inert:閘要真的滑過)+ 一格沒截斷的對照(不該出 tooltip)。
// 同一條規則的欄位值(純顯示 / 唯讀 / 停用)與 TruncatedText 直接用,一起量(BL-816;格子住 Field 的 probe 檔)。
// 那一組放在標頭各格的**前面**:標頭後面緊接的那一塊會被當成它的內容區(layout-body-edges 的容器判法),這組不是內容區,底下沒有收尾內距。
const LONG_TITLE = 'WM-142 結帳流程改版:信用卡分期、行動支付與發票載具整合(第二階段)'
function TooltipCase({ name, expect, children }: { name: string; expect: 'tooltip' | 'none'; children: ReactNode }) {
  return (
    <Shell className="w-[280px]">
      <div data-tooltip-case={name} data-expect={expect}>{children}</div>
    </Shell>
  )
}
export const HeaderTitleTooltip: Story = {
  name: '標題與欄位的值截斷時滑過看全文',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      <ValueTruncationTooltipProbe />
      <TooltipCase name="dialog" expect="tooltip"><Dialog><DialogHeader><DialogTitle>{LONG_TITLE}</DialogTitle></DialogHeader></Dialog></TooltipCase>
      <TooltipCase name="sheet" expect="tooltip"><Sheet><SheetHeader><SheetTitle>{LONG_TITLE}</SheetTitle></SheetHeader></Sheet></TooltipCase>
      <TooltipCase name="popover" expect="tooltip"><Popover><PopoverHeader><PopoverTitle>{LONG_TITLE}</PopoverTitle></PopoverHeader></Popover></TooltipCase>
      <TooltipCase name="sheet-short" expect="none"><Sheet><SheetHeader><SheetTitle>邀請成員</SheetTitle></SheetHeader></Sheet></TooltipCase>
    </div>
  ),
}
