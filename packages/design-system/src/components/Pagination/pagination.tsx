// ────────────────────────────── 消費的 SSOT ──────────────────────────────
// - Button:../Button/button.tsx —— 全部按鈕純 variant 組裝零視覺客製(2026-07-06 user 抓出):
//   上下頁 = text iconOnly / 未選數字 = text / 當前頁 = secondary(rest primary 描邊染字不染底、
//   hover 升 hover 階、active 深一階 —— 與 semantic.css「選中」canonical + 拍板 #8 完全同拼寫);
//   選中「語意」由 aria-current="page" 承載(非 pressed —— pressed 是可取消 toggle,當前頁不可取消)
// - Select(size="sm" width="hug"):../Select/select.tsx —— 完整形態的「N 筆/頁」選單,寬度軸消費 ../Field/field-controls.spec.md「寬度軸」的 hug
// - Ellipsis icon:MoreHorizontal(packages/design-system/ds-canonical/rules/ui-development.md「Icon canonical」)
// - DOM 骨架:shadcn Pagination(nav > ul > li + aria-current="page";https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx#L11-L60 );
//   controlled 事件驅動 + total/pageSize 資料模型對齊 Ant Pagination(API 表的 current / pageSize / total / onChange,
//   https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/index.en-US.md ;2026-07-06 user 拍板:
//   Pagination 本體 = 完整功能 SSOT —— showTotal / 每頁筆數皆本元件 own,Table 轉發 config 消費)
// 設計規則:./pagination.spec.md
import * as React from 'react'
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/design-system/components/Button/button'
import { Select } from '@/design-system/components/Select/select'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { resolveI18nLabels, useI18n } from '@/design-system/lib/i18n/i18n-context'
import { inStep, sharedSizes, type Run } from '@/design-system/lib/in-step'
import { layoutBorderBox } from '@/design-system/lib/layout-box'
import { removalRelayTarget } from '@/design-system/lib/collection-removal-focus'
import { handFocusTo, isFocusLost } from '@/design-system/lib/overlay-focus-return'
import { watchSpacing } from '@/design-system/lib/watch-child-sizes'
import { formatCount } from '@/design-system/lib/format-count'

// MUI usePagination 預設同款(boundaryCount/siblingCount = 1/1;https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/usePagination/usePagination.js#L7-L18 )。內部常數不開 props(M21
// 最小 API);未來若開放,命名必沿用 MUI siblingCount / boundaryCount。
// 最大格位 = 首尾各 1 + 當前頁左右各 1 + 當前頁 + 2 顆 ellipsis = 7,超過即摺疊。
const BOUNDARY_COUNT = 1
/** 最後一階砍掉頭尾頁碼(user 2026-09-10 拍板「我覺得可以砍頭砍尾」)。
 *  砍完的最後一階 = 上一頁 · … · 現在頁 · … · 下一頁 = 5 格 × 28 + 4 × gap 4 = **156px**,
 *  低於 DS 定義的最窄容器(側欄下限 240px,扣內距約 208px),所以支援得到的寬度**都不需要捲**。
 *  世界級對照(2026-09-10 16 家原始碼掃描):收合頁碼是絕對多數解 —— 各家寫法只住 pagination.spec.md
 *  「窄容器階梯」的「為什麼不捲」條,這裡不抄(2026-11-21 前這裡另列四家、沒附連結,其中兩家 spec 也沒有列)。 */
const BOUNDARY_COUNT_NARROW = 0
const SIBLING_COUNT = 1
/**
 * 窄容器時把 sibling 轉成 0 —— 格位 7 → 5(`1 … [5] … 12`)。
 * 這**不是新機制,是轉既有參數**:`boundary` / `sibling` 本來就是摺疊演算法的入參,
 * MUI(`usePagination` 的 `boundaryCount=1` / `siblingCount=1`)與 Primer
 * (`marginPageCount = 1` / `surroundingPageCount = 2`,
 * https://github.com/primer/react/blob/31c717c3901f0940af23c40e0c54de9f54f9036c/packages/react/src/Pagination/Pagination.tsx )
 * 都把這兩顆旋鈕開成公開 API,
 * 只是交給開發者手填。**「隨容器寬自動轉」是我們的組合,沒有現成一家這樣做**(M22 誠實標註)。
 * 關鍵是它**不改變瀏覽模式**:一樣是數字頁碼派,只是視窗變小 —— 這條線是 2026-09-04 user 定的。
 */
const SIBLING_COUNT_NARROW = 0

type PaginationSlot = number | 'ellipsis-start' | 'ellipsis-end'

/**
 * 窄容器階梯:每一階砍掉的都**不是導覽模型本身**,所以數字頁碼一路活到最窄。
 *
 *   0 full         第 1–20 筆，共 128 筆   ◀ 1 … 4 [5] 6 … 12 ▶   [20 筆/頁 ▾]
 *   1 no-sizer     ── 收「每頁筆數」(是**設定**,不是導覽)
 *   2 compact      ── 格位 7 → 5(**同一模式,視窗變小**;轉 sibling 參數)
 *   3 pages-only   ── 收「第 x–y 筆」(是 opt-in **資訊**)
 *   4 no-boundary  ── 收頭尾頁碼(`boundary` 1 → 0;剩 上一頁 · … · 現在頁 · … · 下一頁)
 *   (再窄)         ── 沒有下一階,也不捲(pagination.spec.md「為什麼不捲」;2026-12-10 BL-379 L-14 更正,修前這行寫「整條橫向可捲」、也漏列第 4 階)
 *
 * **量的是容器不是視窗**(ResizeObserver,對齊 Carbon 用 container query 的量測語意:https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/pagination/_pagination.scss#L44-L62 ):
 * 視窗可能是 1440px 而表格被側欄擠成 300px,`sm:`/`lg:` 這類視窗斷點在那個情境一律判「寬螢幕」。
 * 用 ResizeObserver 而不是 CSS container query,是因為第 2 階(改格位數)本來就得在 JS 做,
 * 用兩套機制守同一條階梯只會讓它們有機會不同步。
 *
 * **門檻不寫死**:總筆數變六位數、頁數變四位數時任何固定 px 都會錯。改成量各階的自然寬
 * (子元素寬總和 + gap —— 子元素都 `shrink-0`、文字 `nowrap`,所以那個值與容器寬無關),
 * 記進 `needRef` 再挑最高的可容納階。`Math.max` 只增不減 → 收斂,不會在兩階之間來回跳。
 * 內容換了(`contentKey` 變:總筆數、每頁筆數、換字、開關資訊文字或選單)就清掉 —— 舊的寬是照長內容量的,留著的話內容變短也放不回來。
 * **翻頁不算換內容**:每一頁的寬本來就差一點,翻頁就重量會讓分頁列在兩階之間跳、下一頁鈕在指標底下移走。
 */
const NARROW_TIERS = 5 // 0 full / 1 no-sizer / 2 compact-pages / 3 pages-only / 4 no-boundary(砍頭尾)

/** 這一階需要多寬。跟可用寬(clientWidth)同一種單位 = 版面盒;量畫面上的寬在 Dialog 開場縮放時會偏小、降階降少了(lib/layout-box.ts,2026-11-29 BL-040) */
function widthOf(nav: HTMLElement): number {
  const kids = Array.from(nav.children)
  return kids.reduce((sum, kid) => sum + layoutBorderBox(kid).width, 0) + (parseFloat(getComputedStyle(nav).columnGap || '0') || 0) * (kids.length - 1)
}

/** 排版條件:間距、上一頁鈕的高 */
const layoutOf = (nav: HTMLElement) => `${getComputedStyle(nav).columnGap}|${nav.querySelector('button')?.offsetHeight}`

/**
 * 同一排會縮的先縮到下限,分頁列才收(action-bar.spec.md「搜尋框 / 標題」)。瀏覽器預設大家照比例一起縮,所以替分頁列寫最窄:
 * 完整形態的寬,或整排扣掉旁邊的下限,取小的。寫成算式 = 之後外層怎麼變寬變窄都由瀏覽器算,不用再量。旁邊沒有能縮的 = 不寫。
 */
function* makeWay(nav: HTMLElement, full: number): Generator<void, string> {
  const row = nav.parentElement
  const style = row && getComputedStyle(row)
  if (!style || !/flex/.test(style.display) || !style.flexDirection.startsWith('row') || style.flexWrap !== 'nowrap' || getComputedStyle(nav).minWidth !== '0px') return ''
  const beside = Array.from(row.children).filter((el) => el !== nav && el.getClientRects().length && !/absolute|fixed/.test(getComputedStyle(el).position))
  if (!beside.length) return ''
  const widths = () => beside.reduce((sum, el) => sum + el.getBoundingClientRect().width, 0)
  yield
  nav.style.maxWidth = '0px'
  yield
  const most = widths()
  yield
  nav.style.maxWidth = ''
  nav.style.minWidth = '99999px'
  yield
  const least = widths()
  const px = (value: string) => parseFloat(value) || 0
  const around = [nav, ...beside].reduce((sum, el) => { const { marginLeft, marginRight } = getComputedStyle(el); return sum + px(marginLeft) + px(marginRight) }, beside.length * px(style.columnGap))
  yield
  return most - least > 0.5 ? `min(${full}px, 100% - ${least + around}px)` : ''
}

/** 這次畫面更新裡要量的分頁列:第一列的 layout effect 替大家一起量(做法同 lib/hug-room.ts),外層在自己的 layout effect 裡讀到的就是定案的樣子 */
const fresh = new Set<Run>()

/** `nav` 是元素本身(state),不是 ref 物件:0 筆時沒有 nav,資料到了才出現 —— 換了元素,量測器才會重掛 */
function useNarrowTier(nav: HTMLElement | null, contentKey: string) {
  const [tier, setTier] = React.useState(0)
  const needRef = React.useRef<number[]>([])
  /** 記下那些寬時的排版條件(間距、上一頁鈕的高):換了密度才會不同,換階、翻頁都不會變 */
  const layoutRef = React.useRef('')
  /** 先不看、下一格再接著看 */
  const rewatchRef = React.useRef(() => {})
  /** 寫在分頁列上的最窄(見 `makeWay`);跟元素上的不同 = 產品自己寫了,不動它 */
  const floorRef = React.useRef('')
  /** 換階那一刻整列的控件(原順序),與握著焦點的是第幾顆(不在這一列 = -1) */
  const heldRef = React.useRef<{ all: HTMLElement[]; at: number } | null>(null)
  /** 換頁拿掉頁碼那一刻,焦點在這一列裡(React 拿掉那一格之前先呼叫它的 ref) */
  const pageGoneRef = React.useRef(false)
  const pageSlotRef = React.useCallback((slot: HTMLLIElement | null) => {
    if (!slot && nav?.contains(document.activeElement)) pageGoneRef.current = true
  }, [nav])
  const tierRef = React.useRef(tier)
  tierRef.current = tier

  /**
   * 收起來之後,照樣跟外層要完整形態那麼寬。不要的話,放在一排裡、或外層依內容寬時,收了就少要一點,外層變寬它不會跟著變寬,就放不回來。
   * 由第一塊(資訊文字;只有頁碼時是頁碼那一塊)多要,最窄還是它自己的內容。只有頁碼時,多出來的空白照它原本站的位置放:靠右的照樣靠右,置中的照樣置中。
   * 讀跟寫分開走(lib/in-step.ts):並排的兩列都要好寬了才讀,分到多少才跟先後無關。
   */
  const measure = React.useCallback(function* (): ReturnType<Run> {
    const first = nav?.firstElementChild as HTMLElement | null | undefined
    if (!nav || !first) return
    // 整塊藏著(例:切到別的分頁)時量到的全是 0:不量、留著原本的階,切回來第一格才不會用錯的階畫。不看寬是不是 0:旁邊的標題把整排佔滿時也是 0,那時要收
    if (!nav.getClientRects().length) return
    const was = nav.clientWidth
    // 密度換了 = 每一階的寬都變了,記下的是舊密度的。清掉重量,不然換回較窄的密度時放不回來
    const layout = layoutOf(nav)
    if (layout !== layoutRef.current) { layoutRef.current = layout; needRef.current = [] }
    yield
    if (first.style.width) first.removeAttribute('style')
    const mine = nav.style.minWidth === floorRef.current
    if (mine && floorRef.current) nav.style.minWidth = ''
    yield
    const t = tierRef.current
    const need = widthOf(nav)
    needRef.current[t] = Math.max(needRef.current[t] ?? 0, need)
    const spare = (needRef.current[0] ?? 0) - need
    const own = layoutBorderBox(first).width
    const stood = first.getBoundingClientRect()
    const alone = !first.nextElementSibling
    // 產品把完整形態改成別的排法時不多要:多要的寬會推走旁邊那一塊
    const asks = spare > 0 && (alone || getComputedStyle(nav).justifyContent === 'space-between')
    yield
    if (asks) Object.assign(first.style, { width: `${own + spare}px`, minWidth: 'max-content', flexShrink: '1' })
    yield
    if (mine) {
      const floor = yield* makeWay(nav, Math.max(needRef.current[0] ?? 0, need))
      if (nav.style.minWidth !== floor) nav.style.minWidth = floor
      floorRef.current = nav.style.minWidth
      yield
    }
    const avail = nav.clientWidth
    // 寫了最窄,寬跟瀏覽器剛通知的不同:先不看,下一格再接著看(同 lib/in-step.ts 重畫改到大小時)
    if (avail !== was) rewatchRef.current()
    const box = first.getBoundingClientRect()
    const lean = asks && alone ? (stood.left - box.left) / (box.width - stood.width || 1) : 0
    if (lean > 0.25) first.style.justifyContent = lean > 0.75 ? 'right' : 'center'
    const goTo = (next: number) => {
      const all = Array.from(nav.querySelectorAll<HTMLElement>('button, [role="combobox"]'))
      heldRef.current ??= { all, at: all.findIndex((el) => el.contains(document.activeElement)) }
      setTier(next)
    }
    if (need > avail + 0.5 && t < NARROW_TIERS - 1) goTo(t + 1)
    // 上一階沒有記錄(剛清掉)→ 放回去量一次;放不下會再收下來,這時就有記錄了,不會重試
    else if (t > 0 && (needRef.current[t - 1] ?? 0) <= avail + 0.5) goTo(t - 1)
  }, [nav])

  // 這兩支要在任何一列開始量之前跑完,所以用 insertion effect(比同一次更新的每一支 layout effect 都早)
  React.useInsertionEffect(() => { needRef.current = [] }, [contentKey])
  React.useInsertionEffect(() => { fresh.add(measure); return () => { fresh.delete(measure) } })
  React.useLayoutEffect(() => {
    // 握著焦點的那一顆不見了,不掉到 body;焦點已在別處就不搶。收掉的照「鍵盤移除接力」交給旁邊那一顆(下一個 → 上一個);
    // 產品從外面換頁時整排都換過,旁邊那一顆沒有意義 → 目前頁
    const held = heldRef.current
    const gone = pageGoneRef.current || held?.all[held.at]?.isConnected === false
    heldRef.current = null
    pageGoneRef.current = false
    if (gone && isFocusLost(document.activeElement, nav)) {
      const target = removalRelayTarget(held?.all ?? [], held?.at ?? -1, nav?.querySelector<HTMLElement>('[aria-current="page"]') ?? null)
      if (target) handFocusTo(target, { preventScroll: true })
    }
    const runs = [...fresh]
    fresh.clear()
    inStep(runs.map((run) => run()))
  })
  React.useEffect(() => {
    if (!nav) return
    // 同一格就收好,不會先畫一格超出容器的(例:一開始藏著、第一次打開)
    const sizes = sharedSizes(measure)
    sizes.observe(nav)
    rewatchRef.current = () => { sizes.disconnect(); sizes.observe(nav) }
    // 間距或密度可能換了(外層的密度屬性、斷點、產品的 class;BL-1311、BL-1316):再量一次。要不要清掉由 measure 看排版條件有沒有真的變 —— 寫回同一個值不能換階
    // 自己寫上去的最窄也會通知到這裡:排版條件沒變就不用再量
    const stopSpacing = watchSpacing([nav], (records) => { if (!records || records.some((r) => r.attributeName !== 'style') || layoutOf(nav) !== layoutRef.current) sizes.again() })
    return () => { rewatchRef.current = () => {}; sizes.disconnect(); stopSpacing() }
  }, [nav, measure])

  return { tier, pageSlotRef }
}

// 摺疊演算法照 MUI usePagination(1/1 配置;https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/usePagination/usePagination.js#L7-L96 );兩顆 ellipsis 用 distinct 穩定 key
// (Breadcrumb Math.random key remount 前車之鑑,breadcrumb.tsx#renderItem)。
function getPaginationRange(
  page: number,
  totalPages: number,
  siblingCount: number,
  boundaryCount: number = BOUNDARY_COUNT,
): PaginationSlot[] {
  const range = (start: number, end: number) =>
    Array.from({ length: end - start + 1 }, (_, i) => start + i)

  // 全部放得下(≤ 7 頁)→ 不摺疊
  if (totalPages <= boundaryCount * 2 + siblingCount * 2 + 3) return range(1, totalPages)

  const startPages = range(1, boundaryCount)
  const endPages = range(totalPages - boundaryCount + 1, totalPages)
  const siblingsStart = Math.max(
    Math.min(page - siblingCount, totalPages - boundaryCount - siblingCount * 2 - 1),
    boundaryCount + 2,
  )
  const siblingsEnd = Math.min(
    Math.max(page + siblingCount, boundaryCount + siblingCount * 2 + 2),
    totalPages - boundaryCount - 1,
  )

  return [
    ...startPages,
    ...(siblingsStart > boundaryCount + 2
      ? (['ellipsis-start'] as const)
      : [boundaryCount + 1]),
    ...range(siblingsStart, siblingsEnd),
    ...(siblingsEnd < totalPages - boundaryCount - 1
      ? (['ellipsis-end'] as const)
      : [totalPages - boundaryCount]),
    ...endPages,
  ]
}

export interface PaginationProps extends React.ComponentPropsWithoutRef<'nav'> {
  /** 資料總筆數(Ant `total` 同款資料模型,https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/index.en-US.md#L65 ;<= 0 不渲染)。總頁數 = ceil(total / pageSize) 內部推導。 */
  total: number
  /** 每頁筆數(controlled;搭配 onPageSizeChange)。不傳 = uncontrolled(defaultPageSize 起始)。 */
  pageSize?: number
  /** uncontrolled 每頁筆數初始值(預設 20)。 */
  defaultPageSize?: number
  /** 當前頁(1-based,controlled)。不傳 = uncontrolled(defaultPage 起始)。越界防禦性 clamp。 */
  page?: number
  /** uncontrolled 初始頁(1-based,預設 1)。 */
  defaultPage?: number
  /** 換頁 callback(1-based)。URL 同步在此接 router,不把按鈕換 <a>。每頁筆數變更時自動回第 1 頁並 fire。 */
  onPageChange?: (page: number) => void
  /** 每頁筆數變更 callback。 */
  onPageSizeChange?: (pageSize: number) => void
  /** 完整形態:左側顯示「第 x–y 筆，共 N 筆」range 資訊(三家同款,各家格式與出處見 pagination.spec.md「完整形態」;opt-in)。 */
  showTotal?: boolean
  /** 完整形態:頁碼右側渲染「N 筆/頁」選單(消費 Select sm;Ant showSizeChanger 同款,opt-in)。 */
  pageSizeOptions?: number[]
  /** 上一頁按鈕 aria-label(iconOnly 必有名)。 */
  prevAriaLabel?: string
  /** 下一頁按鈕 aria-label。 */
  nextAriaLabel?: string
  /**
   * 完整形態兩段帶數字的字(Partial 傳入、與 DS 預設合併 —— 同 Coachmark `labels.step(current, total)` 的函式寫法;
   * 2026-12-01 起也可經 I18nProvider `pagination.range` / `.pageSizeOption` 給函式;2026-11-26 前寫死、改不了)。預設「第 x–y 筆，共 N 筆」「N 筆/頁」,
   * 規則見 pagination.spec.md「完整形態」。其他讀屏名稱照舊走個別 prop / I18nProvider(`pagination.*`)。
   */
  labels?: Partial<PaginationLabels>
}

/** 完整形態上帶數字的字(全部可覆寫;函式,因為句子裡有數字)。 */
export interface PaginationLabels {
  /** `showTotal` 左側 range 資訊(1-based,start / end 為這一頁第一 / 最後一筆) */
  range: (start: number, end: number, total: number) => string
  /** `pageSizeOptions` 選單每一項(含觸發鈕上顯示的那一項) */
  pageSizeOption: (size: number) => string
}

// i18n-allow: DS 預設文案(中文;lib/i18n/README.md「Fallback chain」3)—— consumer 經 `labels` 覆寫(同 Coachmark DEFAULT_LABELS)。
// range 格式的依據與出處見 pagination.spec.md「完整形態」;「N 筆/頁」= Ant「20 / page」內嵌同款
//(rc-pagination 英文語系 `items_per_page: '/ page'`,https://github.com/react-component/pagination/blob/f71d381edfabb6047ff5f1f3d8a82651f1377fcd/src/locale/en_US.ts )
const DEFAULT_PAGINATION_LABELS: PaginationLabels = {
  range: (start, end, total) => `第 ${formatCount(start)}–${formatCount(end)} 筆，共 ${formatCount(total)} 筆`,
  pageSizeOption: (size) => `${formatCount(size)} 筆/頁`,
}

/**
 * Pagination —— 大量資料切頁後的位置導覽(數字頁碼派,2026-07-05 user 拍板)。
 *
 * 本元件是分頁的**完整功能 SSOT**(2026-07-06 user 拍板):頁碼 + 總筆數資訊(showTotal)
 * + 每頁筆數選單(pageSizeOptions)全部 own 在此;完整形態 layout =「資訊左、操作右」
 * (Ant 源碼結構同款:total 文字最左、size changer 最右;https://github.com/react-component/pagination/blob/f71d381edfabb6047ff5f1f3d8a82651f1377fcd/src/Pagination.tsx#L629-L652 )。DataTable 等 consumer 轉發
 * config 消費本元件,不自拼分頁列。與虛擬滾動互斥。詳 ./pagination.spec.md。
 */
const Pagination = React.forwardRef<HTMLElement, PaginationProps>(
  (
    {
      total,
      pageSize: pageSizeProp,
      defaultPageSize = 20,
      page: pageProp,
      defaultPage = 1,
      onPageChange,
      onPageSizeChange,
      showTotal = false,
      pageSizeOptions,
      prevAriaLabel: prevAriaLabelProp,
      nextAriaLabel: nextAriaLabelProp,
      labels: labelsOverride,
      className,
      ...props
    },
    ref,
  ) => {
    // 帶數字的兩段字:consumer `labels` → I18nProvider `pagination.range` / `.pageSizeOption`(函式,2026-12-01 起收,BL-086)→ DS 預設中文
    const { t } = useI18n()
    const labels = resolveI18nLabels(t, 'pagination', DEFAULT_PAGINATION_LABELS, labelsOverride)
    // 讀屏名稱的換字管道:prop → I18nProvider(`pagination.*`)→ DS 預設中文(lib/i18n/README.md「Fallback chain」;
    // user 2026-10-21 F1「預設語言是中文」,WM 要能一次換成英文)
    const prevAriaLabel = prevAriaLabelProp ?? t('pagination', 'previous', '上一頁') // i18n-allow: DS 預設
    const nextAriaLabel = nextAriaLabelProp ?? t('pagination', 'next', '下一頁') // i18n-allow: DS 預設
    // Hooks 必在 early return 之前(React #310 canonical,select.tsx#Select 同慣例)
    const [pageSize, setPageSize] = useControllable<number>({
      value: pageSizeProp,
      defaultValue: defaultPageSize,
      onChange: onPageSizeChange,
    })
    const [page, setPage] = useControllable<number>({
      value: pageProp,
      defaultValue: defaultPage,
      onChange: onPageChange,
    })

    // 階梯量測掛在 nav 自己身上(容器,不是視窗);與 consumer 傳進來的 ref 合流。
    const [nav, setNav] = React.useState<HTMLElement | null>(null)
    const setNavRef = useComposedRefs<HTMLElement>(setNav, ref)
    // 決定各階寬度、又跟「現在第幾頁」無關的內容(字用第一頁的,labels 每次都是新函式也不會誤判成換了內容)
    const contentKey = [
      total,
      pageSize,
      showTotal && total > 0 ? labels.range(1, pageSize, total) : '',
      ...(pageSizeOptions ?? []).map((size) => labels.pageSizeOption(size)),
    ].join('|')
    const { tier, pageSlotRef } = useNarrowTier(nav, contentKey)

    // 無資料 → 不渲染(空狀態由 Empty / 列表層表達,詳 spec 邊界案例)
    if (total <= 0) return null

    // pageSize <= 0 防禦 clamp(consumer contract violation)——防 totalPages 變 Infinity/NaN
    // 渲染垃圾格位(spec 邊界案例表有對應 row)
    const safePageSize = Math.max(1, Math.floor(pageSize))
    const totalPages = Math.max(1, Math.ceil(total / safePageSize))
    const current = Math.min(Math.max(page, 1), totalPages)
    const hasSizeChangerAtFull = !!pageSizeOptions && pageSizeOptions.length > 0
    // 階梯:0 全開 / 1 收每頁筆數 / 2 格位 7→5 / 3 再收資訊文字 / 4 砍頭尾頁碼(最後一階)
    const hasSizeChanger = hasSizeChangerAtFull && tier < 1
    const showTotalNow = showTotal && tier < 3
    const slots = getPaginationRange(current, totalPages, tier < 2 ? SIBLING_COUNT : SIBLING_COUNT_NARROW, tier < 4 ? BOUNDARY_COUNT : BOUNDARY_COUNT_NARROW)
    const hasExtras = showTotal || hasSizeChangerAtFull
    const rangeStart = (current - 1) * safePageSize + 1
    const rangeEnd = Math.min(current * safePageSize, total)
    // 當前 pageSize 不在 options 內時補進清單頭(否則 Select trigger 顯示裸值失去「N 筆/頁」文案)
    const sizeOptions = hasSizeChanger
      ? (pageSizeOptions!.includes(safePageSize) ? pageSizeOptions! : [safePageSize, ...pageSizeOptions!])
      : []

    // 2026-09-10:本列所有按鈕**回到預設的往外描邊**(= 什麼都不寫)。歷程與理由:
    //
    //   user 第一問「我們的 pagination 完全不會有可以捲動的情況吧?」→ 會,但很窄才會:
    //     視窗 200px(nav 168px)起 scrollWidth 220–244 > clientWidth;280px 以上一路到 1440px 都不捲。
    //
    //   user 第二問(轉述:原則的重點是判斷元件視覺上四周是否有足夠空間)→ 對,而且這一題我上一版答錯了。
    //     我當時把「鈕高 28 = nav 內高 → 上下淨空 0」當理由,但那個 0 是 `overflow-x-auto` 的**副作用**:
    //     CSS 規範讓另一軸從 visible 算成 auto,於是縱向也裁。可是這一列縱向**永遠不會捲**,拿掉那道裁切
    //     畫面一點都不會壞(實測:給 nav 上下各 4px 內距 + 等量負外距 → 版面高度不變、按鈕座標不變 43.6,
    //     往外的框上下從 0 / 0 變 224 / 178 像素)。依 focus-canonical「正當障礙」那節:
    //     **不會壞 → 不是正當障礙**,不能拿它當往內的理由。
    //
    //   最後一階改成砍頭尾頁碼(156px)之後,`overflow-x-auto` 整條拿掉 —— **沒有裁切邊了**,
    //   四周淨空恢復成真實的視覺空間(鈕與鈕之間 gap 4px、上下是頁面留白),依 focus-canonical
    //   `:485`「≥ 4px 往外」就是往外。這也回答了 user 的原則問題:判準看的是**視覺上**的空間,
    //   技術性的裁切副作用不算正當障礙。
    const pageList = (
      <ul className="flex items-center gap-1">
        <li>
          <Button
            variant="text"
            size="sm"
            iconOnly
            startIcon={ChevronLeft}
            aria-label={prevAriaLabel}
            disabled={current <= 1}
            onClick={() => setPage(current - 1)}
          />
        </li>
        {slots.map((slot) =>
          typeof slot === 'number' ? (
            <li key={slot} ref={pageSlotRef}>
              {/* 當前頁 = <Button variant="secondary"> 一比一零客製(2026-07-06 user 抓出可純組裝):
                  secondary 的 rest(primary 描邊+染字+不染底)/ hover(升 hover 階)/ active(深一階)
                  與 semantic.css「選中」canonical + 拍板 #8 完全同拼寫,且無 neutral 灰底 hover —
                  消費既有 variant 取代手寫平行拼寫(M17/M23 SSOT)。選中「語意」由 aria-current="page"
                  承載,Button 僅為視覺 host;未選 = text variant。className 只剩等寬幾何
                  (蓋掉 size sm 的 min-w-14/px-3,方形 item 對齊 Ant(minWidth = height,https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/style/index.ts#L484-L485);兩 variant 同 border 寬零位移)。 */}
              <Button
                variant={slot === current ? 'secondary' : 'text'}
                size="sm"
                aria-current={slot === current ? 'page' : undefined}
                className="min-w-[var(--field-height-sm)] px-1 justify-center tabular-nums"
                onClick={() => setPage(slot)}
              >
                {slot}
              </Button>
            </li>
          ) : (
            // Ellipsis 純指示不可點(世界級的兩派與各家原始碼連結見 pagination.spec.md「Ellipsis 非互動」條);寬度對齊數字鈕保持節奏
            <li
              key={slot}
              aria-hidden
              className="flex min-w-[var(--field-height-sm)] items-center justify-center"
            >
              <MoreHorizontal size={16} className="text-fg-muted" />
            </li>
          ),
        )}
        <li>
          <Button
            variant="text"
            size="sm"
            iconOnly
            startIcon={ChevronRight}
            aria-label={nextAriaLabel}
            disabled={current >= totalPages}
            onClick={() => setPage(current + 1)}
          />
        </li>
      </ul>
    )

    return (
      <nav
        ref={setNavRef}
        // landmark 名稱預設中文「分頁」(2026-10-28 前寫死英文 "Pagination");consumer 傳 aria-label 一樣蓋過(下方 {...props})
        aria-label={t('pagination', 'label', '分頁')} // i18n-allow: DS 預設
        className={cn(
          // **2026-09-10 拿掉 `overflow-x-auto`**(user:「我覺得可以砍頭砍尾」+ 16 家原始碼查證)。
          // 原本它是「砍無可砍時整條橫向可捲」的最後一道,由 2026-09-04 的 commit 0eff9ab6 依我們自己的
          // Tabs canonical 類推而來,**沒有任何 user 原話核准過**。查證結果:16 家世界級設計系統掃過約 20 個
          // 分頁原始檔,`overflow: auto|scroll` 只中一條 —— MUI 的 `TablePagination.js`(https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/TablePagination/TablePagination.js#L26-L31 ),而那是表格頁尾
          // 工具列(`<td>`)不是頁碼導覽;Carbon 甚至在 `_pagination.scss` 明文寫 `overflow: initial` 擋掉捲動
          // (https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/pagination/_pagination.scss#L39 ;
          // 2026-11-21 前這裡寫成第 37 行,與 spec 的 #L39 不一致)。
          // 沒有任何一家讓數字頁碼列橫向捲。改用主流解:多砍一階(見 BOUNDARY_COUNT_NARROW),
          // 最後一階只要 156px,低於 DS 最窄容器,所以支援得到的寬度都不需要捲。
          // 連帶好處:沒有裁切邊之後,焦點框、陰影、浮層在所有寬度都不再被切。
          // `min-w-0`(橫排裡)、`max-w-full`(直排靠一側時):瀏覽器才准它比內容窄;沒有的話量到的「可用寬」永遠是自己的內容寬,一階都不收、整列凸出去
          'flex min-w-0 max-w-full items-center',
          // 完整形態 =「資訊左、操作右」(Ant 源碼結構:total 文字最左 li、size changer 最右 li —— rc-pagination 的 `<ul>`
          // 第一個子元素是 `{totalText}`、最後一個是 `<Options`,https://github.com/react-component/pagination/blob/f71d381edfabb6047ff5f1f3d8a82651f1377fcd/src/Pagination.tsx )
          hasExtras && 'w-full justify-between gap-[var(--layout-space-tight)]',
          className,
        )}
        {...props}
      >
        {hasExtras && (
          // 字 = `labels.range`(預設「第 x–y 筆，共 N 筆」,DEFAULT_PAGINATION_LABELS);showTotal=false 時渲染
          // 空 span 佔 justify-between 左位,不含 stray 文字節點
          // `whitespace-nowrap` + `shrink-0`:資訊文字**永遠不會超過一行**(2026-09-04 user 要求)。
          // 沒有這兩個,flex 會把它壓到剩一個字寬再逐字斷行 —— 實測 440px 容器下分頁列高度
          // 從 28px 爆成 147px。階梯在它需要換行之前就先砍別的,砍到最後是整段拿掉,不會有半行。
          <span className="text-body text-fg-secondary shrink-0 whitespace-nowrap">
            {showTotalNow ? labels.range(rangeStart, rangeEnd, total) : null}
          </span>
        )}
        <div className="flex shrink-0 items-center gap-[var(--layout-space-tight)]">
          {pageList}
          {hasSizeChanger && (
            <Select
              size="sm"
              aria-label={t('pagination', 'pageSize', '每頁筆數')} // i18n-allow: DS default
              // 依內容寬(FieldWidth hug,../Field/field-controls.spec.md「寬度軸」):觸發鈕上的字可經 labels.pageSizeOption 換成
              // 英 / 德 / 日等較長的字,寬度跟著字走才不截斷(2026-12-20 BL-751;修前寫死 「w-28」 = 112px,長字被省略號吃掉)
              width="hug"
              value={String(safePageSize)}
              onChange={(v) => {
                const next = Number(v)
                // 同值重選 / 非法值不動作——防「重選 20 筆/頁」誤把頁碼重置回第 1 頁
                if (!Number.isFinite(next) || next <= 0 || next === safePageSize) return
                setPageSize(next)
                // 換每頁筆數回第 1 頁——MUI TablePagination / TanStack autoResetPageIndex 派;
                // Ant 為 preserve-position(clamp)派(rc-pagination 換每頁筆數時只在頁碼超過新的最後一頁才夾回:
                // `current > newCurrent && newCurrent !== 0 ? newCurrent : current`,同上 rc-pagination Pagination.tsx),
                // 本 DS 採 reset-to-1(spec「完整形態」段有註記)
                setPage(1)
              }}
              options={sizeOptions.map((n) => ({ value: String(n), label: labels.pageSizeOption(n) }))}
            />
          )}
        </div>
      </nav>
    )
  },
)
Pagination.displayName = 'Pagination'

export const paginationMeta = {
  component: 'Pagination',
  family: null, // non-family composite(nav 橫排 control row;按鈕消費 Family 3 Button Pill)
  variants: {},
  // 單一尺寸(按鈕固定 Button sm;無 size 軸)—— 頁碼列是 chrome 級導覽不隨 Field 密度縮放,
  // spec「SizeMatrix N/A rationale」段有完整理由
  sizes: {},
  // 'selected' = 當前頁(語意由 aria-current="page" 承載;2026-07-07 meta 詞彙統一:持續選中一律 'selected')
  states: ['default', 'hover', 'active', 'selected', 'focus-visible', 'disabled'],
  tokens: {
    // bg:未選/上下頁(Button text)hover 灰底 + active 深一階;當前頁(secondary)bg-surface
    bg: ['bg-surface', 'bg-neutral-hover', 'bg-neutral-active'],
    fg: ['text-foreground', 'text-primary', 'text-primary-hover', 'text-primary-active', 'text-fg-muted', 'text-fg-secondary', 'text-fg-disabled'],
    border: ['border-primary', 'border-primary-hover', 'border-primary-active'],
    ring: ['--ring'],
  },
} as const

export { Pagination }
