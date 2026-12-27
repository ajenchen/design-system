import * as React from 'react'
import { cn } from '@/lib/utils'; import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text' // 同一行:別處以行號引用本檔(見檔尾註)
// W2 tabsSlot wrapper 契約 SSOT 在 header-canonical(跨家族 W-rule owner);SurfaceHeader 消費同一 const 不 hardcode。
import { HEADER_TABS_SLOT_WRAPPER_CLASS, HeaderSizeRegion } from '@/design-system/patterns/header-canonical/chrome-header'; import { ButtonDivider } from '@/design-system/components/Button/button-group'; import { hasSlotContent } from '@/design-system/lib/slot-content'; import { named } from '@/design-system/lib/named-component'; import { useComposedRefs } from '@/design-system/lib/compose-refs'; import { tabbableOrder } from '@/design-system/lib/focus-after-trigger'; import { isLaidOut } from '@/design-system/lib/when-laid-out' // 同一行(見檔尾註)

/**
 * @internal — DS-internal primitive(2026-05-23 per `packages/design-system/ds-canonical/rules/ui-development.md` Public vs Internal canonical)。
 * end-user app 直接 import 無 functioning UI;由 Dialog / Sheet / Popover / Coachmark 等 DS overlay 元件 wrap 消費(HoverCard 不消費 — 2026-07-04 grep 0 import,spec「何時不用」同步)。
 *
 * Overlay Surface primitives — Dialog / Popover / Sheet 共用結構化 sub-components。
 *
 * 抽象這層避免各自硬寫 padding / border 導致漂移。有特殊行為(Dialog Close 按鈕 /
 * viewport-fill 高度)由 consumer 額外包裝,不污染 primitive。
 *
 * ── Header / Footer 高度 canonical(2026-04-22 v3 校準,user intent 精確實作)──
 * **Padding-based sizing**:`py-[var(--layout-space-tight)]`,高度 = max(child) + 2×tight
 * 不用 fixed `min-h`(先前誤用 min-h-chrome-header-height 會讓 bounded button 被鎖死在 48
 * slot 失去自然高度,違反 user 意圖)。
 *
 * 對齊 `--chrome-header-height`(48/56)的**條件**:header 只放 unbounded 控件(close X /
 * text variant button,**native sm + v5 unbounded trick layout 佔位 24**):
 *   header = 24 + 2×tight = 48 md / 56 lg ✓。
 *
 * 若 header 塞 **bounded 控件**(primary / tertiary with bg/border):header 自然長高
 * (sm 28 + 2×12 = 52 md),因 bounded 按鈕有視覺邊界,padding 不會顯得過大 — 這是預期的。
 *
 * ── Unbounded controls 在 header canonical(v5 trick,2026-04-22)──
 * Dismiss X(always unbounded)+ text variant header action → **`size="sm"` native**
 * + SurfaceHeader CSS 自動套負 my trick(對 `[data-unbounded]`),layout 佔位縮回 24
 * (xs 等同)。Rationale:button native size 跟命中區保留 sm(視覺 render 仍 28/32,命中 ≡ 可視
 * → `ds-canonical/references/hit-area-canonical.md`),layout 佔位精確匹配 chrome-header-height 幾何。
 * 縮到 xs 的問題是**與 chrome 的比例**(chrome dismiss 是 sm = 28),不是 a11y —— 24 正好是
 * `tokens/uiSize/uiSize.spec.md`「元件高度地板」訂的最小值。詳
 * `overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」(2026-09-27 自 `overlay-surface.spec.md` 拆出)。
 *
 * **Notification banner family**(Notice / Alert / Toast,fixed `px-4 py-3` variant,
 * 無 padding-based header)→ dismiss 用 `size="xs"` explicit(24 固定,無 trick)。
 *
 * ── Token 規則 ──
 * horizontal padding: `px-[var(--layout-space-loose)]`
 * vertical padding: `py-[var(--layout-space-tight)]`
 * 分隔線: `border-{b|t} border-divider`
 *
 * ── Body ──
 * Body 左右 `px-[var(--layout-space-loose)]`;上下由容器自己給(`data-layout-body="hug"`,值住 layoutSpace.spec.md 規則 4)。
 * Dialog / Sheet body 走 ScrollArea + 左右 chrome padding,上下同樣由容器自己給(`data-layout-body="fill"`)。
 * List-as-region 場景(menu / Cmd+K)由 consumer 用 className override 撤 chrome padding +
 * 自管 list outer wrapper(詳 overlay-surface.spec.md「List-as-region in overlay body」)。
 */

// Chrome-slot layout trick(2026-04-22 v5,2026-05-04 重思 parameterize):
// **所有 unbounded control**(Button with `data-unbounded="true"` — Button 自動在 variant="text" 或 dismiss
// 時標記)的 **native size 不變**(sm: 28 md / 32 lg),但 **layout 佔位** via 負 `my` 縮成 `--surface-chrome-slot-h`。
//
// **Slot height = header title 的 line-height**(讓 button 不 dominate,title 自然撐 header)
//   - Default 衍生自 title typography:`calc(var(--font-body-lg-size)*1.5)` = 16×1.5 = 24(Dialog/Sheet title = text-body-lg)。
//     2026-06-16:從寫死 `var(--field-height-xs)`(巧合也=24)改為衍生 → title 字級若改,slot 自動跟、不靠巧合(M17 SSOT;
//     1.5 = typography.spec body 行高常數,非 token 故 inline,若 body 行高改 1.3 須同步此處)。
//   - Popover-tier(title = text-body)走 `COMPACT_HEADER_SLOT`(見下)= calc(--font-body-size×1.5) = 14×1.5 = 21
//     (= PopoverTitle text-body line-box,衍生非寫死;2026-06-16 從各自寫死 1.25rem/20 巧合值收斂進 SSOT)
//
// Header 永遠 padding-based(無 min-h),但因 slot = title line-box,header 高度由 title 主導:
//   - Dialog: max(24 title, 24 slot) + py-tight(12*2)= 48 ✓ chrome-header-height
//   - Popover: max(21 title, 21 slot) + py-tight(12*2)= 45 ✓ 自然輕量
// Q10 穩定性:title-only / title+button / refresh in/out 全 case header 高度 = title + py(slot=title,不超過)
//
// 負 my 公式:(slot - native) / 2,density-aware(寫法 = styles/base.css `line-bleed`,錨線 = --surface-chrome-slot-h,子層 = --field-height-sm):
//   Dialog md: (24 - 28) / 2 = -2px;  lg: (24 - 32) / 2 = -4px
//   Popover md: (21 - 28) / 2 = -3.5px(sub-pixel,可接受)
const CHROME_UNBOUNDED_SLOT = 'surface-unbounded-slot' // 右側操作區裡的改由整區縮位(見檔尾 ACTIONS_GROUP_SLOT)

/**
 * 輕量浮層 header 的 slot override —— **SSOT,禁各自 inline**(2026-06-16 收斂)。
 * Popover-tier header(title = PopoverTitle `text-body`)的 slot = body line-box = `calc(--font-body-size×1.5)` = 21,
 * 衍生自 title typography → title 字級改,slot 自動跟(取代舊各自寫死的 1.25rem / 20 巧合值)。
 * 消費者(同設計邏輯,皆 raw SurfaceHeader + PopoverTitle):PopoverHeader / DataTable sort·filter panel /
 * FileItem upload-manager。Default slot(Dialog/Sheet,title = text-body-lg)= 24,在 CHROME_UNBOUNDED_SLOT fallback。
 * 元件內變數 `--surface-chrome-slot-h` 用本 pattern 的開頭(2026-11-15 前叫 --chrome-slot-h,像共用刻度 --chrome-header-* 那一族;稽核 P20)。
 */
export const COMPACT_HEADER_SLOT = '[--surface-chrome-slot-h:calc(var(--font-body-size)*1.5)]'

export interface SurfaceHeaderProps
  extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * Tabs row slot(2026-05-18 加 per header-canonical.spec.md W2/W4 真實能用 + user-mandated fix)。
   * 提供時 SurfaceHeader 自動 column 結構:
   *   row 1 = children(title + actions/dismiss,px-loose py-tight)
   *   row 2 = tabsSlot 包在 `HEADER_TABS_SLOT_WRAPPER_CLASS` wrapper(v5:wrapper 自身
   *           無 px / 無 border;`[&_[data-tabs-inset]]` 注入 px-loose —— none 模式加在 TabsList 內、
   *           溢出模式加在捲動區與 ⌄ 外面;寬度 TabsList 各 overflow 模式自帶,分隔線延展全寬 — W1 視覺一條線。
   *           詳 chrome-header.tsx HEADER_TABS_SLOT_WRAPPER_CLASS 註解)
   *
   * Consumer 傳:`tabsSlot={<TabsList>...</TabsList>}`,TabsContent 仍放 DialogBody 內。
   * `<Tabs>` root 必須 wrap 整 DialogContent(Radix TabsList ↔ TabsContent 同 root 連動)。
   *
   * 給了 tabsSlot,header 自身就不畫 border-b(header-canonical.spec.md W1「Header semantic owner / TabsList paint owner」);
   * Tabs 進 header 只有這一條路,不得放進 children(原 `withTabs` 布林 2026-11-16 移除,見 header-canonical.spec.md「tabsSlot 連動」)。
   */
  tabsSlot?: React.ReactNode
}

export const SurfaceHeader = /* @__PURE__ */ named('SurfaceHeader', /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  SurfaceHeaderProps
>(({ className, tabsSlot, children, actions, dismiss, back, ...props }, ref) => {
  // Column mode(tabsSlot 提供時)— 對應 header-canonical.spec.md W2 + W4
  if (hasSlotContent(tabsSlot)) {
    return (
      <div
        ref={ref}
        data-slot="surface-header"
        className={cn('flex flex-col shrink-0', className)}
        {...props}
      >
        {/* Row 1:header content row(原 single-row behavior 不變,但 border-b 撤掉,row 2 wrapper 接管 paint)*/}
        <div
          className={cn(
            'flex items-center gap-2',
            'px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]',
            CHROME_UNBOUNDED_SLOT, DISMISS_FIRST_LINE,
          )}
        >
          {surfaceHeaderRow(children, actions, dismiss, back)}
        </div>
        {/* Row 2:tabsSlot wrapper — 分隔線跨滿 + px-loose 把分頁推進來(注入對象 = [data-tabs-inset],見 chrome-header.tsx HEADER_TABS_SLOT_WRAPPER_CLASS)
            2026-05-18 v3 fix(user verbatim approval「你確定這樣是世界級的設計且符合我們一致的設計
            語言和 SSOT...就這樣做」):
            - v1: wrapper border + TabsList border = 雙線(W1 違反)
            - v2: wrapper px-loose + TabsList w-full inside = border 只跨 dialog - 2×px-loose
                 (不到 dialog 邊;user 指出分隔線寬度應該要填滿整個 dialog)
            - v3:wrapper 不 inset,TabsList 自己 px-loose 內 padding inset triggers
                  → TabsList border-b 延展全 dialog 寬,triggers 對齊 header content
            - v4(2026-07-30):選取機制改 `data-slot="tabs-list"` attribute contract
                  (beta.86 overlay 包裹層破 direct-child;詳 chrome-header.tsx 註解)
            - v5(2026-11-29):注入對象改 `data-tabs-inset`,溢出模式的內距在捲動區與 ⌄ 外面(詳 chrome-header.tsx 註解)
            對齊既有 `tabs.spec.md`「Underline 與 TabsList border 的視覺關係」段「selected 底線從
            TabsList 的 gray border 位置長出來」(token = border-divider,tabs.tsx TABS_LIST_BASE)
            + 世界級三家共識(全派 TabsList 自畫 full-width underline)。
            各家名稱與版本固定的原始碼連結只住 header-canonical.spec.md「Rule W2」,這裡不抄
            (2026-11-21 前這裡抄了三個沒有 repo 名的檔名行號,
            與 spec 那份各自過期)。*/}
        <div className={HEADER_TABS_SLOT_WRAPPER_CLASS}>
          <HeaderSizeRegion>{tabsSlot}</HeaderSizeRegion>
        </div>
      </div>
    )
  }

  // Padding-based(預設) — Dialog/Sheet 用 body-lg title (16/24)，自然撐 max(24 title, 24 button slot) = 24
  // → header = 24 + py-tight 12×2 = 48 chrome-header-height ✓ 穩定無需 min-h
  // Popover 等輕量 chrome 走 COMPACT_HEADER_SLOT(slot = calc(--font-body-size×1.5)=21 = title line-box,無 min-h / 無 py override)：max(21 title, 21 slot) + py-tight 12×2 = 45（見上方 L57）
  //
  // 沒有 tabsSlot = 沒有 tabs,header 自畫 border-b(W1)
  return (
    <div
      ref={ref}
      data-slot="surface-header"
      className={cn(
        'flex items-center gap-2 shrink-0',
        'border-b border-divider',
        'px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]',
        CHROME_UNBOUNDED_SLOT, DISMISS_FIRST_LINE,
        className,
      )}
      {...props}
    >
      {surfaceHeaderRow(children, actions, dismiss, back)}
    </div>
  )
}))

export const SurfaceBody = /* @__PURE__ */ named('SurfaceBody', /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, onFocus, onBlur, ...props }, ref) => { const [focused, setFocused] = React.useState<HTMLElement | null>(null); const own = React.useRef<HTMLDivElement>(null); const composedRef = useComposedRefs(own, ref); const scrollStop = useScrollStop(own);
  // 2026-05-04 viewport-aware scroll canonical:
  //   parent(PopoverContent / HoverCardContent / Dialog / Sheet)是 flex flex-col + max-h + overflow-hidden
  //   header / footer shrink-0;Body flex-1 min-h-0 overflow-y-auto → 視窗太小時 body 內 scroll
  //   非 flex-col parent 內 flex-1/min-h-0 不起作用(放在任何容器都安全)【AI 推導 2026-11-16:讀 CSS 行為推出來的說法,原註解只寫了相容】
  // 上下內距由容器自己給(2026-11-17 A102):data-layout-body="hug" = 不擋頁面、高度貼內容(layoutSpace.spec.md 規則 4 第 4 列),
  //   上依第一個東西的邊緣(一般元素 tight、有框的一塊 loose、清單 0,規則 2);底依最後一個東西的邊緣與後面接不接 SurfaceFooter(2026-11-27 起接 footer 的一般元素 = bottom 48),值只住規則 4 表。
  //   實作 tokens/layoutSpace/layoutSpace.css(本檔不寫上下內距的值);consumer 的 !py-* / 「!pb-0」 照樣蓋得過。
  return (<>{focused && <BodyFocusRing body={focused} />}<div
    ref={composedRef} tabIndex={scrollStop} onFocus={(e) => { onFocus?.(e); if (e.target === e.currentTarget) setFocused(e.currentTarget) }} onBlur={(e) => { onBlur?.(e); if (e.target === e.currentTarget) setFocused(null) }}
    data-slot="surface-body"
    data-layout-body="hug"
    className={cn(
      'flex-1 min-h-0 overflow-y-auto', // @native-overflow-ok: 浮層主體自己就是捲動層(overlay-surface.spec.md「SurfaceBody」恆套 overflow-y-auto)
      'focus-visible:focus-ring-inset',
      // 這一層已給兩側 loose → 裡面的 WidthContainer 不再加自己的一層(width-container.spec.md「版面規則」,BL-630;PopoverBody 等包 SurfaceBody 的一併生效)
      'px-[var(--layout-space-loose)] [--width-container-px:0px]',
      className,
    )}
    {...props}
  /></>)
}))

export const SurfaceFooter = /* @__PURE__ */ named('SurfaceFooter', /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    data-slot="surface-footer"
    className={cn(
      'flex flex-wrap items-center justify-end gap-2 shrink-0 border-t border-divider', // 放不下 → 按鈕換到下一行(規格「SurfaceFooter」)
      'px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]',
      className,
    )}
    {...props}
  />
)))

// (本檔尾:別處以行號引用本檔前段,新增的常數放這裡不讓行號位移;module 層 const 在 render 時已初始化)
// 關閉 × 對齊標題第一行(2026-10-27,OV-ga02):標題區有說明(DialogDescription,dialog.spec.md「Header 可成長」)時,`items-center` 把 ×
// 放在「標題 + 說明」兩行塊的正中(實測比標題第一行低 11.5px)。× 經 CHROME_UNBOUNDED_SLOT 的縮位佔位 = 標題行高(slot),所以只要它靠上,
// 就落在第一行;單行標題時兩者等高,位置不變。規則照列尾的同一條:row-suffix.spec.md「列後面的東西:三個位置」
//(沒有大前綴的列,列尾對第一行)。世界級(2026-10-28 讀原始碼):shadcn(Radix)Dialog 關閉鈕 `absolute 「top-4」 「right-4」`
//(https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/dialog.tsx)、Carbon modal `.cds--modal-close-button`
// `inset-block-start: 0`(https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/modal/_modal.scss)、
// Primer Dialog `.HeaderInner { display: flex }` 不置中、關閉鈕是固定高度 → 靠上(https://github.com/primer/react/blob/main/packages/react/src/Dialog/Dialog.module.css)。
// 只管直接放在標題區的 ×;DialogHeader 的 actions 群組在 dialog.tsx 同樣靠上。
const DISMISS_FIRST_LINE = '[&>[data-dismiss]]:self-start'

/**
 * 標題區小標(eyebrow):放在標題正上方、同一欄。字樣 / 間距 / 行數 / 與說明不並用 → overlay-surface.spec.md「SurfaceHeader」標題區。
 * 一行:超出截斷,截斷時滑過出全文(tooltip.spec.md「截斷文字 → 用 tooltip 顯示完整內容」,同 DialogTitle 的 TruncatedText display="block")。
 * 與標題的距離由小標自己帶(mb),同 DialogDescription 由說明自己帶 mt —— 標題元件不必知道上下有沒有東西。
 * × 不因小標而移動:× 的佔位是標題一行高、靠上(CHROME_UNBOUNDED_SLOT + DISMISS_FIRST_LINE),小標只把左欄撐高。
 */
export const SurfaceEyebrow = /* @__PURE__ */ named('SurfaceEyebrow', /* @__PURE__ */ React.forwardRef<
  HTMLSpanElement,
  React.HTMLAttributes<HTMLSpanElement>
>(({ className, children, ...props }, ref) => (
  <span
    ref={ref}
    data-slot="surface-eyebrow"
    className={cn('block mb-[var(--item-gap-eyebrow-title)] text-caption font-medium text-fg-secondary', className)}
    {...props}
  >
    <TruncatedText display="block">{children}</TruncatedText>
  </span>
)))


/**
 * 標題列右側按鈕位(2026-11-10;規則住 overlay-surface.spec.md「SurfaceHeader」右側按鈕位,本處不重述)。
 * 與上方 SurfaceHeaderProps 是同一個介面(TS 介面合併)—— 寫在檔尾是為了不讓別處引用的行號位移。
 */
export interface SurfaceHeaderProps {
  /**
   * 右側操作區(標題列操作:上一筆 / 下一筆、複製連結、恢復預設、更多 ⋮ …)。只傳按鈕:排序與 variant 照 `action-bar.spec.md` 二、三節
   * (預設 `variant="text"`,無外框鈕不撐高標題列;有外框的允許,標題列自然長高)。
   * 與 `dismiss` 都有時,SurfaceHeader 自動在兩者之間放分隔線(`action-bar.spec.md`「五、分隔線規則」第 3 條,兩側各 12 =「分隔線幾何」);
   * **禁**在 children 自刻右側操作區或分隔線(閘 `scripts/gates/browser/overlay-header-actions-invariant.mjs`)。
   */
  actions?: React.ReactNode
  /**
   * 關閉 / 跳過 ×(永遠最右)。綁哪個 Radix Close 由各元件給(DialogHeader / SheetHeader / PopoverHeader 已內建),放在哪由 SurfaceHeader 決定。
   */
  dismiss?: React.ReactNode
  /**
   * 返回鈕位(2026-11-30,BL-038;規則住 overlay-surface.spec.md「SurfaceHeader」標題前的返回鈕位,本處不重述):標題同一列、最前面。
   * 只收那一顆返回鈕(無框 sm 圖示鈕),由各元件給(目前只有 `DialogPaneHeader` 的 `onBack`);佔位照 × 那套縮回標題一行高,標題列不長高、對齊標題第一行。
   */
  back?: React.ReactNode
}

// 右側按鈕位的排法(SurfaceHeader 兩個分支共用):左欄 flex-1 min-w-0,右側〔操作〕〔分隔線〕〔×〕。
// 都沒傳 → children 原樣(沒有右側按鈕位要排,標題列的內容就是 consumer 給的 children);只有 × → × 直接是標題列的子節點(靠上那條規則 DISMISS_FIRST_LINE 認它)。
// 操作區靠上(self-start):同 ×,群組對齊標題第一行;單行標題時位置不變(原 dialog.tsx#DialogHeader 的同一段,2026-11-10 搬下來共用)。
// 右側操作區的縮位(2026-11-10,n7 第七節 2):縮位從「每顆無外框鈕」移到「整個操作區」—— 區內按鈕回到原生高(sm 28 / 寬鬆 32),
// 區整體佔位縮回標題行高(公式同 CHROME_UNBOUNDED_SLOT,× 與操作的位置、標題列高度都不變)。理由:分隔線長 = 同列最高元件 − 8,
// 基準要在「自動高度的操作區」裡才成立(action-bar.spec.md「分隔線幾何」前提);每顆鈕各自縮成 24 時,區高 24 → 線 16(Popover 21 → 13 → 地板 16),
// 比常駐標題列(AI 面板 / FileViewer,同樣 sm 鈕)的 20 短。區裡有外框按鈕時不縮(有外框的不縮,標題列自然長高 —— overlay-chrome-sizing.spec.md「Bounded」列)。
const ACTIONS_GROUP_SLOT = 'surface-actions-slot'
// 操作區靠上,有外框的按鈕又不縮:標題下面有說明時不能再靠置中對齊,標題那一行與返回鈕自己讓到按鈕中線(BL-1450;overlay-surface.css)
const BESIDE_BOUNDED = 'surface-beside-bounded'

// 返回鈕(back)在左欄之前、同一列最前面;包一層 self-start 同 ×(DISMISS_FIRST_LINE):標題區有小標 / 說明時仍對齊標題第一行。
// 返回鈕是無框鈕(data-unbounded),由 CHROME_UNBOUNDED_SLOT 縮回標題一行高 → 標題列高度不變(overlay-surface.spec.md「SurfaceHeader」標題前的返回鈕位)。
// 整列包在標頭區域裡(chrome-header.tsx HeaderSizeRegion;BL-689):沒寫 size 的欄位控件與按鈕 = sm,明寫的優先 —— 分頁那一列(tabsSlot)上面另包一次
function surfaceHeaderRow(children: React.ReactNode, actions: React.ReactNode, dismiss: React.ReactNode, back?: React.ReactNode) {
  if (!hasSlotContent(actions) && !hasSlotContent(dismiss) && !hasSlotContent(back)) return <HeaderSizeRegion>{children}</HeaderSizeRegion>
  return (
    <HeaderSizeRegion>
      {hasSlotContent(back) && <div data-slot="surface-header-back" className={cn('flex shrink-0 self-start', BESIDE_BOUNDED)}>{back}</div>}
      <div className={cn('flex-1 min-w-0 mr-[var(--surface-title-bleed,0px)]', BESIDE_BOUNDED)}>{children}</div>{/* 尾端讓位:見檔尾 EDITABLE_TITLE_HEADER_SLOT(預設 0,畫面不變) */}
      {hasSlotContent(actions) ? (
        // @layout-space-magic-ok: gap-2 = packages/design-system/src/patterns/action-bar/action-bar.spec.md「分隔線幾何」的「自身兩端各 4px 於 `gap-2` 容器」(分隔線兩側 12px 對稱)
        <div data-slot="surface-header-actions" className={cn('flex items-center gap-2 shrink-0 self-start', ACTIONS_GROUP_SLOT)}>
          {actions}
          {hasSlotContent(dismiss) && <ButtonDivider />}
          {dismiss}
        </div>
      ) : dismiss}
    </HeaderSizeRegion>
  )
}

/**
 * 可編輯標題的標題列(2026-11-25;規則住 overlay-chrome-sizing.spec.md「可編輯標題的標題列」,本處不重述)。
 * 標題位放 `InlineEdit size="sm"`(不是 PopoverTitle / DialogTitle)時,套在那個 Header 的 className:
 * `<PopoverHeader className={EDITABLE_TITLE_HEADER_SLOT}>`(DialogHeader / SheetHeader / raw SurfaceHeader 同一個常數)。兩件事:
 *   (1) × 與右側操作區的佔位 = 一列 sm 欄位高(`--field-height-sm`,取代標題行高)→ × 中線 = 標題那一列的中線(InlineEdit 靜止 / 編輯中外框同為一列 sm 欄位高,見規格同段「靜止 / 編輯同高」)
 *       (沿用 CHROME_UNBOUNDED_SLOT / ACTIONS_GROUP_SLOT 同一個變數,公式不變;sm 欄位高 = × 原生高,縮位量 0);
 *   (2) 標題欄尾端讓出 `--field-bleed`(上方 surfaceHeaderRow 左欄的 `--surface-title-bleed`):InlineEdit 直向排列把滑過底色、外框與隱形編輯鈕
 *       往左右各外伸 `--field-bleed`(inline-edit.tsx 的 alignBleed),不讓位時右緣蓋進 ×,點 × 左緣會進編輯而不是關閉(2026-11-25 實測)。
 *       讓位直接讀外伸的同一顆 token:外伸量改了,讓位跟著改,框到 × 的距離永遠 = 標題列的 gap(2026-11-25 前讀 --field-px、外伸 12)。
 * 消費的 SSOT:`--field-height-sm`(tokens/uiSize/uiSize.css)、`--field-bleed`(同檔衍生值段)、`--layout-space-tight`(SurfaceHeader 上下內距)、SurfaceHeader。
 */
export const EDITABLE_TITLE_HEADER_SLOT = '[--surface-chrome-slot-h:var(--field-height-sm)] [--surface-title-bleed:var(--field-bleed)]'

/**
 * 內文聚焦時疊在內容上面的焦點框(BL-1126;focus-canonical.md「框怎麼畫」捲動區那一列)。
 * 框只畫在內文自己身上時,捲到邊緣的有定位的內容(勾選框、`relative` 的列)在它之後畫、蓋掉一段;內文自己的框照舊留著,兩者同位置。
 *   - 放在內文**前面**、內文有焦點時才放進來,外層 `contents` 不產生盒子:不包內文(產品寫的寬度、隱藏、跨欄都要落在內文上),
 *     不佔內文的 `::before` / `::after`(產品自己會寫),也不影響看「後面接不接頁尾」的底部留白。
 *   - 位置與大小照內文量(offset* 與 computed 尺寸,不受進場縮放影響)。
 *   - 裁切內文的外殼沒有定位時(Popover)裁不到這個框,所以照外殼的內緣與圓角自己裁。
 *   - 兩種情形不畫,維持只有內文自己的框:中間隔著另一個捲得動、沒有定位的區域(框跟不上那一層的捲動,會畫到標題列上);
 *     產品讓內文自己變形、半透明、遮罩或裁切(框要跟著一起變才會重疊,不然看得到兩圈)。
 */
const BODY_EFFECTS = ['transform', 'translate', 'scale', 'rotate', 'maskImage', 'clipPath'] as const
function BodyFocusRing({ body }: { body: HTMLElement }) {
  const ringRef = React.useRef<HTMLSpanElement>(null)
  React.useLayoutEffect(() => {
    if (typeof ResizeObserver === "undefined") return
    const ring = ringRef.current
    const host = body.offsetParent
    const own = getComputedStyle(body)
    if (own.opacity !== '1' || BODY_EFFECTS.some((key) => own[key] !== 'none')) return
    // 往外第一個會裁切內文的外殼;在它之前先碰到定位基準(host)就不用自己裁
    let shell = body.parentElement
    while (shell && shell !== host && getComputedStyle(shell).overflow === 'visible') shell = shell.parentElement
    if (!ring || !shell || (shell !== host && shell.scrollHeight > shell.clientHeight)) return
    const box = shell
    const place = () => {
      const { width, height, borderRadius } = getComputedStyle(body)
      const left = body.offsetLeft, top = body.offsetTop
      Object.assign(ring.style, { display: 'block', left: `${left}px`, top: `${top}px`, width, height, borderRadius })
      if (box === host) return
      // 外殼內緣相對內文四邊的距離(負 = 外殼在內文外面)
      const x = box.offsetLeft + box.clientLeft - left, y = box.offsetTop + box.clientTop - top
      const right = body.offsetWidth - x - box.clientWidth, bottom = body.offsetHeight - y - box.clientHeight
      ring.style.clipPath = `inset(${y}px ${right}px ${bottom}px ${x}px round ${parseFloat(getComputedStyle(box).borderRadius) - box.clientTop}px)`
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(body)
    observer.observe(box)
    return () => observer.disconnect()
  }, [body])
  return (
    <span aria-hidden className="hidden has-[+:focus-visible]:contents">
      {/* z 1:同 ScrollArea 的框圖層,疊在 z 1 以內的內容上面 */}
      <span ref={ringRef} data-surface-ring="" className="pointer-events-none absolute z-1 hidden focus-ring-inset" />
    </span>
  )
}

/**
 * 內文放不下、裡面又沒有可 Tab 的東西時,內文自己是一個 Tab 停點,不然只用鍵盤捲不到底(BL-1450;overlay-surface.spec.md「Focus ownership」)。
 * 要寫出 `tabIndex`:Chrome 對這種捲動區本來就有一站,但浮層裡的 Tab 圈(Radix FocusScope)只認 `tabIndex`,Safari 則沒有這一站。
 * 量法同 ScrollArea `useViewportOverflows`(任一軸捲得動,差 1px 以內當放得下;整塊藏著時不量;不在掛載當下同步讀版面)。
 */
function useScrollStop(ref: React.RefObject<HTMLElement | null>): 0 | undefined {
  const [stop, setStop] = React.useState(false)
  React.useLayoutEffect(() => {
    const body = ref.current
    if (!body || typeof ResizeObserver === 'undefined') return
    const check = () => { if (isLaidOut(body)) setStop((body.scrollHeight - body.clientHeight > 1 || body.scrollWidth - body.clientWidth > 1) && tabbableOrder(body).length === 0) }
    const sizes = new ResizeObserver(check)
    const watch = () => { for (const el of [body, ...body.children]) sizes.observe(el) }
    watch()
    // 內文的高已經固定(頂到上限、或定高的浮層)時,裡面換一批它自己的大小不變 → 換的時候重看;新來的也要看,它之後可能再變高(圖片載好)
    const members = new MutationObserver(() => { watch(); check() })
    members.observe(body, { childList: true, subtree: true })
    return () => { sizes.disconnect(); members.disconnect() }
  }, [ref])
  return stop ? 0 : undefined
}
