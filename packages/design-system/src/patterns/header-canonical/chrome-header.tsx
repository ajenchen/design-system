import * as React from 'react'
import { cn } from '@/lib/utils'
import { FieldSurfaceSizeProvider } from '@/design-system/components/Field/field-context'
import type { FieldSize } from '@/design-system/components/Field/field-context'
import { hasSlotContent } from '@/design-system/lib/slot-content'

// 外框標頭頭像尺寸(header-canonical.spec.md「4.5 Chrome header avatar SSOT」;BL-028):跟 ChromeHeader 同一個出口對外匯出,產品讀這個名字、不寫字面值 24
export { CHROME_HEADER_AVATAR_PX } from './chrome-header-avatar'

/**
 * Header 家族 tabsSlot wrapper className(W2 SSOT,header-canonical.spec.md Rule W2)。
 * 兩家族(ChromeHeader chrome / SurfaceHeader overlay)的 column-mode tabsSlot row 共用此契約:
 * 對 `[data-tabs-inset]`(Tabs 標在「要吃容器內距」的那一層:none 模式 = role=tablist 元素,scroll / menu / 有尾端插槽 = 捲動區外面那一列;
 * tabs.tsx TABS_INSET_ATTR,標記式契約同 shadcn v4 data-slot idiom,例 https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/separator.tsx#L15 )
 * 注入 `px-loose`,把分頁推到 header content 的內距邊(對齊 header content = W2)。
 * 寬度不在此注入 — TabsList 各模式自帶(none `w-full` border-b 延展全寬 = W1 一條線;
 * scroll/menu `min-w-full` 讓 border 列隨溢出內容成長,blanket `w-full` 會把 border 截在可視寬;
 * 溢出模式看得到的灰線由 Tabs 畫在捲動遮罩外,見 tabs.tsx TabsOverflowBaseline,2026-11-17)。
 * v4(2026-07-30 regression fix):beta.86 inlineAction overlay(fc2a3a5c)包 `<div class="relative">`
 * 後,原 `[&>[role=tablist]]` direct-child 結構選擇器全滅(px-loose 靜默消失,且 scroll/menu 深度
 * 本就 >1 從未命中)→ 改 data-slot attribute contract + descendant selector,免疫 DOM 深度重構(v5 沿用 descendant selector,只換注入對象,見下)。
 * SSOT 在此(header-canonical = 跨家族 W-rule owner);overlay-surface.tsx SurfaceHeader 消費同一 const,
 * 禁各自 hardcode(原兩處逐字重複,2026-06-08 收斂為單一 SSOT;當時記為 user 核准照建議做、不改 A 壞 B,原話已不可查)。
 * v5(2026-11-29,0.1.0-beta.154):注入對象從 `[data-slot=tabs-list]` 改成 `[data-tabs-inset]` —— 由 Tabs 標出「容器內距該加在哪一層」
 * (tabs.tsx TABS_INSET_ATTR):none 模式(無尾端插槽)仍是 tablist;scroll / menu 與有尾端插槽時是分頁列最外層(捲動區、⌄、尾端插槽外面)。
 * v4 注入在 tablist,溢出模式的 tablist 在捲動區**裡面**:內距跟著內容捲走、套不到 ⌄ / 尾端插槽(⌄ 右緣貼頁首邊、最後一個字到 ⌄ 兩份 loose),
 * 與不放在頁首時的幾何對不上(user 2026-11-29:「為何 tabs內的元素看起來幾乎貼邊？其下分隔線可以貼邊，但是內容不行吧？」)。
 * `data-slot="tabs-list"` 契約照舊(閘與量測讀它),只是不再當注入對象。
 * v6(2026-12-17,BL-632):同一層另外注入 `--tab-inset`(= 同一份 loose)。menu 模式的捲動區用它把左邊推回頁首邊、內距改放進捲動內容
 * (捲動中的分頁一路捲到頁首邊才被切,捲回開頭第一個字照舊離邊一份 loose;scroll-area.spec.md「捲動區撐到邊界」);⌄ / 尾端插槽 / 箭頭照舊離邊一份 loose。
 */
export const HEADER_TABS_SLOT_WRAPPER_CLASS =
  '[&_[data-tabs-inset]]:px-[var(--layout-space-loose)] [&_[data-tabs-inset]]:[--tab-inset:var(--layout-space-loose)]'

/**
 * Public chrome-header composition primitive(header-canonical Pattern 的 runtime 件,對標 item-anatomy 的 MenuItem/slots:屬公開 Pattern 的可 import primitive)。
 * 標準頁面 chrome 用成品元件(AppShell / Sidebar / FileViewer 內建 header);自建客製 header 才直接消費本 primitive,並 follow header-canonical.spec.md 設計契約。
 *
 * ChromeHeader — Fixed-height chrome header primitive(Layout Family B,header-canonical.spec.md)
 *
 * ── 定位 ──
 * Page chrome 級 header 共用 primitive。封裝重複 contract:
 *   flex items-center gap-2 shrink-0 h-[var(--chrome-header-height)] border-b border-divider pt-px px-[var(--layout-space-loose)]
 * 總高 = token、含底線(相鄰頁首 / Sidebar 頂列的底線在同一條線上);底線佔掉的 1px 由 pt-px 抵回 → 置中的那一格 = token − 2
 *(md 46 / lg 54,偶數)、對稱於頁首中線,偶數高的控制項落在整數像素(header-canonical.spec.md「3. Vertical rhythm」;BL-634)
 *
 * Consumers:Sidebar / FileViewer Toolbar / FileViewer InfoPanel / 未來 page top bar / Drawer
 * 跟 SurfaceHeader(overlay padding-based)是兩個並存家族(per header-canonical.spec.md「選哪個 header」)。
 *
 * ── 實作基礎 ──
 * 消費:--chrome-header-height(48/56 density-responsive)/ --layout-space-loose / border-divider
 * 對應 pattern:patterns/header-canonical
 *
 * ── 消費的 SSOT ──
 * - tokens: [--chrome-header-height, --layout-space-loose, --divider]
 * - patterns: [header-canonical(本 pattern), overlay-surface(姊妹 SurfaceHeader)]
 * - spec refs: patterns/header-canonical/header-canonical.spec.md(「選哪個 header」家族區分 / W1 border / W3 tabs size / Layer 3 ChromeHeader API)
 *
 * ── API(per M31 codex 比稿 Step 5 — narrow API,避免 M21 prop variant 風險)──
 * tabsSlot?: ReactNode
 *   給了 → column mode,自身不畫 border-b,delegate paint 給 TabsList(per W1「Header semantic owner / TabsList paint owner」);
 *   沒給 → 自畫 border-b。Tabs 進 header 只有這一條路(原 `withTabs` 布林 2026-11-16 移除,見 header-canonical.spec.md「tabsSlot 連動」)。
 *
 * 不開:density?: 'md' | 'lg' 自由 prop。M21 違反 — 任意 density 等於 cva-on-pattern。
 * 密度一律跟所在那一塊(html[data-density] 或外層區塊的屬性),本元件不在自己身上寫任何密度屬性。
 * 原 lockDensity 參數 2026-11-14 移除(AI 建議;user 沒說過要拿掉):它只在標題列上設 data-density="lg",
 * 下面內容沒跟著鎖 → 標準密度頁面標題字比內容字往右 8px;要鎖就鎖整塊(density.spec.md「Canonical 情境 3 — 局部覆蓋」,
 * Anti-patterns「把 density/layout-space lock 設在 header primitive」;閘 scripts/gates/browser/overlay-density-lock-invariant.mjs L3)。
 */
export interface ChromeHeaderProps
  extends React.HTMLAttributes<HTMLElement> {
  /**
   * Tabs row slot(2026-05-18 加 per W2/W4 真實能用 + user-mandated fix)。
   * 提供時 ChromeHeader 自動 column 結構:
   *   row 1 = children(h-chrome-header-height 固定,px-loose,跟 single-row 模式同)
   *   row 2 = tabsSlot 包在 `HEADER_TABS_SLOT_WRAPPER_CLASS` wrapper
   *           (`[&_[data-tabs-inset]]` 注入 px-loose:none 模式加在 TabsList 內、溢出模式加在分頁列外層(捲動區與 ⌄ 外面);
   *           寬度 TabsList 各 overflow 模式自帶 w-full / min-w-full;wrapper 本身無 padding 無 border——
   *           分隔線由 Tabs 自畫,W1 全寬 paint 一條線:none = TabsList border,
   *           scroll / menu = 捲動遮罩外的 TabsOverflowBaseline)
   *
   * Consumer 傳:`tabsSlot={<TabsList>...</TabsList>}`,TabsContent 放 ChromeHeader 之外。
   * Standalone Tabs(無 chrome header)該直接用 `<TabsList>` 不需 wrapper。
   *
   * 給了 tabsSlot,header 自身就不畫 border-b(W1:線由 TabsList 畫);Tabs 不得放進 children(hook `_header_with_tabs_border.sh` 擋)。
   */
  tabsSlot?: React.ReactNode
  /**
   * Leading rail slot(2026-05-21 ship per AppShell primary-header globalHeader 用例,
   * codex M31 Layer C 建議 codify into ChromeHeader API):
   * 固定寬度 = `var(--sidebar-width-icon)` 的左邊容器,內 `justify-center` 排列。
   *
   * 用途:primary-header globalHeader 左側 SidebarTrigger,跟 sidebar 收合 icon 完美水平對齊
   * (sidebar 收合 width = sidebar-width-icon,toggle container 同寬 = toggle center x = sidebar
   * collapsed icon center x = perfect alignment)。
   *
   * 固定寬度讓 toggle / logo 跟 sidebar 收合後的 icon 欄落在同一條中線。
   * 提供時自動結構:
   *   row1: [leadingRail (width=sidebar-width-icon)] [children (px-loose flex-1)]
   * 不提供時 fallback 預設 single-row(全 px-loose)。
   *
   * 與 tabsSlot 互斥(tabsSlot 啟動 column mode,本 prop 不生效)。
   */
  leadingRail?: React.ReactNode
  /**
   * 放 children 的那一列(header content row)的元素(2026-12-06 BL-253,0.1.0-beta.161)。
   * 三種模式都指向 children 的直接父層:單列 = header 本身(與 `ref` 同一個元素);tabsSlot = 第一列;leadingRail = rail 右邊那一格。
   * 用途:預設把 `<Toolbar>`(patterns/action-bar/toolbar.tsx,2026-12-19 BL-633)放進 children 就會收合,不需要這個 ref;
   * 包不住時(例:標題與按鈕同一列、拿標題列本身當收合容器)才接 `useOverflowCollapse`,把它的 `containerRef` 給這裡
   *(action-bar.spec.md 七「量法」;hook 量容器的寬與直接子項;header-canonical.spec.md「`contentRowRef`」同一句)——
   * 帶 tabsSlot 時 `ref` 是外層直向的 header,不是按鈕所在的那一列。命名與三重 test → header-canonical.spec.md「Layer 3」。
   */
  contentRowRef?: React.Ref<HTMLElement>
}

/**
 * @internal 外層給裡面 ChromeHeader 的預設 role(2026-12-12,BL-382 M-01):AppShell `primary-header` 版面的頁標頭欄給 `'none'` = 不當 banner
 * (整頁只有頁頂那一條是 banner —— header-canonical.spec.md「7. Element contract」、app-shell.spec.md「A11y landmark」)。
 * 只給 DS 內部的殼層用,不進 npm front door;consumer 要讓單一標頭不當 banner 直接傳 `role="none"`(HTML 屬性照常往下傳,不另開 prop)。
 */
export const ChromeHeaderDefaultRoleContext = React.createContext<'none' | undefined>(undefined)

const HEADER_REGION_SIZE: FieldSize = 'sm'
/**
 * @internal 標頭區域給沒寫 size 的欄位控件與按鈕的預設尺寸 = sm(header-canonical.spec.md「4. Dismiss icon button」:header 內所有 field-height 控件一律 sm;
 * 2026-12-20 BL-689)。兩個家族的根(本檔 ChromeHeader、overlay-surface.tsx SurfaceHeader)共用這一個,SidebarHeader / DialogHeader / DialogPaneHeader /
 * SheetHeader / PopoverHeader / AgentPanelHeader 都經它們拿到,各元件不另給。機制與其他區域同一份
 *(field-context.ts FieldSurfaceSizeProvider kind="region";區域清單與解析順序只住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」):
 * 明寫的 size 照樣優先,從標頭打開的浮層不繼承(各浮層內容根的 FieldSurfaceSizeBoundary)。Tabs 不讀這一層(自己的 size,header-canonical.spec.md 同段的例外)。
 * 只給 DS 內部的兩個標頭根用,不進 npm front door(同 ChromeHeaderDefaultRoleContext)。
 */
export function HeaderSizeRegion({ children }: { children?: React.ReactNode }): React.ReactElement {
  return <FieldSurfaceSizeProvider size={HEADER_REGION_SIZE} kind="region">{children}</FieldSurfaceSizeProvider>
}

/** 把元素交給一個 ref(物件或函式;LinkInput setRef idiom,link-input.tsx#setRef) */
function assignRef<T>(ref: React.Ref<T> | undefined, el: T | null) {
  if (typeof ref === 'function') ref(el)
  else if (ref) (ref as React.MutableRefObject<T | null>).current = el
}

export const ChromeHeader = React.forwardRef<HTMLElement, ChromeHeaderProps>(
  (
    { className, tabsSlot, leadingRail, contentRowRef, children, ...props },
    ref,
  ) => {
    // 外層給的預設 role(沒給 = 不寫 role,交給瀏覽器依位置判 banner);寫在 {...props} 前面:consumer 明寫的 role 優先
    const role = React.useContext(ChromeHeaderDefaultRoleContext)
    // 單列模式 header 本身就是 content row:兩個 ref 都指向它(hook 一律呼叫,Rules of Hooks)
    const singleRowRef = React.useCallback((el: HTMLElement | null) => {
      assignRef(ref, el)
      assignRef(contentRowRef, el)
    }, [ref, contentRowRef])
    // Column mode(tabsSlot 提供時)— per W2 + W4
    // 2026-05-20:`<div>` → `<header>`(HTML5 sectional content 允許 multiple `<header>`,
    // page-level / sectional 都 a11y safe;統一 element contract 消除「何時用 header / 何時用 div」
    // 的 consumer drift)。 對應 header-canonical.spec.md「7. Element contract」段。
    if (hasSlotContent(tabsSlot)) {
      return (
        <HeaderSizeRegion><header
          ref={ref}
          role={role}
          data-slot="chrome-header"
          className={cn('flex flex-col shrink-0', className)}
          {...props}
        >
          {/* Row 1:header content(固定高度,跟 single-row 模式同 visual)。data-slot="chrome-header-row" = 量頁首高時量這一列(header-canonical.spec.md「7. Element contract」)*/}
          <div
            ref={contentRowRef as React.Ref<HTMLDivElement>}
            data-slot="chrome-header-row"
            className={cn(
              'flex items-center gap-2',
              'h-[var(--chrome-header-height)]',
              'px-[var(--layout-space-loose)]',
            )}
          >
            {children}
          </div>
          {/* Row 2:tabsSlot wrapper — 分隔線跨滿 + px-loose 把分頁推進來(注入對象 = [data-tabs-inset],見 HEADER_TABS_SLOT_WRAPPER_CLASS)
              2026-05-18 v3 fix(同 SurfaceHeader,per user verbatim「分隔線寬度應該要填滿整個
              dialog」+「就這樣做」approval):TabsList 自己 px-loose 內 padding 而非 wrapper
              提供,讓 TabsList border-b 延展全 dialog 寬。對齊 `tabs.spec.md`「Underline 與 TabsList border 的視覺關係」既有 canonical。
              2026-07-30 v4:選取機制改 `data-slot="tabs-list"` attribute contract(beta.86
              overlay 包裹層破 direct-child;詳 HEADER_TABS_SLOT_WRAPPER_CLASS 註解)。
              2026-11-29 v5:注入對象改 `data-tabs-inset`(溢出模式加在捲動區外面,詳同一段註解)。*/}
          <div className={HEADER_TABS_SLOT_WRAPPER_CLASS}>
            {tabsSlot}
          </div>
        </header></HeaderSizeRegion>
      )
    }

    // Leading rail mode(2026-05-21 ship per AppShell primary-header globalHeader):
    // [leadingRail (width=sidebar-width-icon, justify-center)] [children (flex-1 px-loose)]
    // 整 header 仍 fixed-height chrome-header-height + border-b。Rail 容器左右無 padding(內元素
    // 透過 sidebar-width-icon 幾何自然居中,跟 sidebar 收合 icon center x 對齊)。
    if (hasSlotContent(leadingRail)) {
      return (
        <HeaderSizeRegion><header
          ref={ref}
          role={role}
          data-slot="chrome-header"
          className={cn(
            'flex items-center shrink-0',
            'h-[var(--chrome-header-height)]',
            'border-b border-divider',
            'pt-px', // 抵回底線那 1px:置中格偶數高、對稱於中線(同 single-row,見檔頭契約)
            className,
          )}
          {...props}
        >
          {/* Rail:固定寬度 = sidebar-width-icon,內容 justify-center 居中(toggle center x
              = rail 寬度的中點 = sidebar 收合 icon center x = 完美 vertical 對齊)
              右邊線(user 2026-05-21,8329015a1 commit 訊息逐字):
              「toggle button的容器右側應該要有分隔線吧該分隔線在sidebar收合時，會跟sidebar右側的分隔線連成一線」
              → 線要從頁首頂一路畫到底線,底線下面就是側欄的右邊線。只畫控制項那一段(items-center 下左格高 = 鈕高 28)上下會各斷約 10px。
              畫法:self-stretch 撐滿內容框;-mt-px 往上抵掉頁首的 pt-px(否則頁首頂那 1 列沒有線);
              自己再補 pt-px,置中格才跟右邊那一格同一個(總高 − 2,鈕中線 = 總高 ÷ 2,同檔頭契約)。
              data-header-rail:不帶樣式的記號,閘 header-tabs-slot-invariants H4 靠它認左格(不認框線 class,BL-653)。 */}
          <div data-header-rail="" className="-mt-px flex w-[var(--sidebar-width-icon)] shrink-0 items-center justify-center self-stretch border-r border-divider pt-px">
            {leadingRail}
          </div>
          {/* Main:flex-1 + px-loose(沿用 header 既有左右 padding canonical)+ gap-2 */}
          <div ref={contentRowRef as React.Ref<HTMLDivElement>} className="flex flex-1 items-center gap-2 min-w-0 px-[var(--layout-space-loose)]">
            {children}
          </div>
        </header></HeaderSizeRegion>
      )
    }

    // Single-row(預設):沒有 tabsSlot = 沒有 tabs,header 自畫 border-b(W1)
    return (
      <HeaderSizeRegion><header
        ref={singleRowRef}
        role={role}
        data-slot="chrome-header"
        className={cn(
          'flex items-center gap-2 shrink-0',
          'h-[var(--chrome-header-height)]',
          'px-[var(--layout-space-loose)]',
          'border-b border-divider',
          // 總高含底線;上方 1px 內距抵回底線那 1px → 置中格 = token − 2(偶數)、對稱於中線,28px 的鈕上緣落在 10(同 tabsSlot 模式第一列)。
          // 沒有這 1px 時置中格 47 / 55 是奇數,鈕落在 9.5,字與圖示往不同方向吸附、差約 1px(BL-634)
          'pt-px',
          className,
        )}
        {...props}
      >
        {children}
      </header></HeaderSizeRegion>
    )
  },
)
ChromeHeader.displayName = 'ChromeHeader'
