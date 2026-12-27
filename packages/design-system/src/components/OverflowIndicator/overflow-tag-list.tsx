/**
 * @internal — DS-internal 單元(per `packages/design-system/ds-canonical/rules/ui-development.md` Public vs Internal canonical)。
 * 不進 root barrel front-door;Combobox(含 PeoplePicker 標籤模式、DataTable 多選格、篩選值挑選器)與 AgentPanel 輸入盒附件列消費。
 *
 * 單行 Tag 列 + 「+N」:放得下幾顆、其餘收進「+N」的唯一實作(2026-10-13 自 combobox.tsx 抽出,AgentPanel 附件列改用同一份 ——
 * 修前附件列另有一份:`useOverflowIndices` + 寫死 48px 的「+N」寬、全部放得下也照留,與 Combobox 修前同一個缺口)。
 * 規則 `../Combobox/combobox.spec.md`「單行溢出」;閘 `scripts/gates/browser/tag-overflow-room-invariant.mjs`(逐格畫面、兩種時序)。
 */
import * as React from 'react'
import { canShare, dropHugRoom, takeHugRoom, watchBeside, watchTyped } from '@/design-system/lib/hug-room'
import { flushSync } from 'react-dom'
import { cn } from '@/lib/utils'
import { Tag } from '@/design-system/components/Tag/tag'
import { decideCollapsedCount, FIT_EPSILON_PX } from '@/design-system/hooks/use-overflow-items'
import { focusTargetOutside } from '@/design-system/lib/focus-after-trigger'
import { layoutBorderBox, layoutContentInlineSize } from '@/design-system/lib/layout-box'
import { OverflowIndicator, OverflowIndicatorMeasure } from './overflow-indicator'

/** Tag 列的預設間距(px;Combobox 的 Tag 區、唯讀欄位外框與 AgentPanel 附件列都是 4) */
export const TAG_ROW_GAP_PX = 4

/**
 * 單行 Tag 列的容器(`OverflowTagList` 的父元素)必掛的 class —— 四個容器(Combobox 檢視態的 Tag 列、唯讀 / 停用欄位外框、
 * 編輯態的 Tag 區、AgentPanel 輸入盒的附件列)同一份:
 * - `relative`:「+N」量尺(`OVERFLOW_MEASURE_ATTR`,絕對定位在左上)的定位容器,量尺才待在被裁切的容器裡;
 * - `isolate`:每顆 Tag 的疊放值 `--overflow-tag-stack-z` = 項目數 − 索引、聚焦時 = 項目數 + 1,**沒有上限**(四十幾顆 Tag 的表格格就是四十幾)——
 *   只能在這一列裡比,不能漏到外層去跟黏住的表頭、浮層比。與 `../Avatar/avatar.tsx` `AVATAR_STACK_CLASS`(頭像堆疊列)同一件事,
 *   對齊 Primer `.AvatarStack { isolation: isolate }`。全 DS 層級表 `../../tokens/elevation/elevation.spec.md`「疊放順序」第 1 列;(來源:https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/AvatarStack/AvatarStack.module.css#L2-L12)
 *   閘 `scripts/gates/browser/layer-order-invariant.mjs` D(真建置逐項量:每一顆用變數疊放的項目,所在那一列都自成疊放脈絡)。
 */
export const TAG_ROW_CONTAINER_CLASS = 'relative isolate'

// ── useOverflowCount ────────────────────────────────────────────────────────

/**
 * 「+N」現在只當量尺(沒有東西要收進去)時,包它的那一格掛這個屬性:不佔位、看不見、點不到、讀屏略過,但**量得到寬**。
 * 由 `useOverflowCount` 直接寫在 DOM 上(與 Tag 的 `hidden` 同一批、同一個 task),不經 React —— 收不收、幾個,一次定案。
 */
const OVERFLOW_MEASURE_ATTR = 'data-overflow-measure'
// 寬度比較的容差 FIT_EPSILON_PX 與「收起幾個」的決定 decideCollapsedCount 住在 hooks/use-overflow-items.ts(2026-11-27 H31 抽出,
// 公開的工具列收合 useOverflowCollapse 用同一份,M17)

/** 一條單行 Tag 列要量的設定,與上一次決定用過的輸入(`used`;還沒決定過 = null):量了哪些元素、各多寬(ResizeObserver 拿來比:一樣就不重算) */
interface TagRow {
  totalCount: number
  gap: number
  getReserveEl?: (container: HTMLElement) => HTMLElement | null
  setVisibleCount: (count: number) => void
  used: Map<Element | null, number> | null
}

/** 列表本身(`display: contents`)的直接子項:每顆 Tag 一格,最後一格是「+N」 */
const tagCellsOf = (list: HTMLElement): HTMLElement[] => (Array.from(list.children) as HTMLElement[]).slice(0, -1)
const indicatorCellOf = (list: HTMLElement): HTMLElement | null => list.lastElementChild as HTMLElement | null
/** 限制欄位寬度的那一層:欄位外框(`[data-field-mode]`,編輯態的 Tag 區在它裡面、唯讀 / 停用時容器就是它)的父層(見下方「誰會叫它重算」) */
const frameOf = (list: HTMLElement): HTMLElement | null => list.closest<HTMLElement>('[data-field-mode]')
/** 寬由這一列決定的外框。頭像堆疊(圓形)的寬由 PeoplePicker 自己算,也由它自己看外面 */
const ownFrameOf = (list: HTMLElement): HTMLElement | null => (list.hasAttribute('data-overflow-circle') ? null : frameOf(list))
/** 要跟同排的標題、按鈕分寬的外框(lib/hug-room.ts)。表格格子的寬 = 欄寬,不必 */
const sharingFrameOf = (list: HTMLElement): HTMLElement | null => (inTableCell(list) ? null : ownFrameOf(list))
const hugs = (frame: HTMLElement | null): boolean => !!frame?.classList.contains('w-fit')
/** 同一格裡不是 Tag 的東西(唯讀 / 停用欄位的箭頭)連同間距佔多寬;`skip` = 另外算的(欄位內搜尋框) */
const besideTagsWidth = (container: HTMLElement, list: HTMLElement, gap: number, skip?: HTMLElement | null): number =>
  Array.from(container.children).reduce((sum, child) => {
    if (child === list || (skip && child.contains(skip)) || child.getClientRects().length === 0) return sum
    const pos = getComputedStyle(child).position
    return pos === 'absolute' || pos === 'fixed' ? sum : sum + layoutBorderBox(child).width + gap
  }, 0)

/** 焦點要交出去:空字串 = 握著焦點的那一顆收起來了,交給「+N」;數字 = 「+N」不見了,交給這次放回來的第一顆(從 0 數) */
const FOLDED_FOCUS_ATTR = 'data-overflow-folded-focus'

/** 只顯示前 count 顆,「+N」在有東西收進去時才顯示(否則是量尺) */
export function showTags(list: HTMLElement, count: number, totalCount: number): void {
  // 握著焦點的那一顆要收起來:一收瀏覽器就拿掉焦點,先記著,「+N」畫好再交給它(OverflowTagList)
  const cells = tagCellsOf(list)
  const indicator = indicatorCellOf(list)
  if (cells.slice(count).some((el) => !el.hidden && el.contains(document.activeElement))) list.setAttribute(FOLDED_FOCUS_ATTR, '')
  // 焦點在「+N」上、全部放回來:記下從第幾顆起是放回來的。量寬時也會先全部攤開,結果還是要收的話「+N」還在,下面把記號拿掉
  if (indicator?.contains(document.activeElement)) {
    const back = cells.findIndex((el) => el.hidden)
    if (count < totalCount) list.removeAttribute(FOLDED_FOCUS_ATTR)
    else if (back >= 0) list.setAttribute(FOLDED_FOCUS_ATTR, `${back}`)
  }
  cells.forEach((el, i) => { if (el.hidden !== i >= count) el.hidden = i >= count }) // 一樣就不寫:寫了瀏覽器就得重排
  indicator?.toggleAttribute(OVERFLOW_MEASURE_ATTR, count >= totalCount)
}

/**
 * 一條 Tag 列的一次決定,拆成「只寫」與「只讀」的步驟(名字後面標明),讓很多列可以各步驟一起做(`fitTogether`)。
 * 步驟的順序固定:unfold → read →(probe → readProbe,邊界附近要量別的「+N」數字時重複)→ fold。
 */
function startFit(row: TagRow, list: HTMLElement, container: HTMLElement) {
  const { totalCount, gap } = row
  const tags = tagCellsOf(list)
  const indicator = indicatorCellOf(list)
  const frame = sharingFrameOf(list)
  const reserveEl = row.getReserveEl?.(container) ?? null
  // 只有一顆、搜尋框還沒打字(量尺裡只有插入點的空白)→ 這一顆留著,放不下就自己縮、讓出插入點;打了字才照多顆的規則讓位(收成「+1」)
  const soleStays = totalCount === 1 && !reserveEl?.textContent?.trim()
  // 「+N」的字(單一文字節點,OverflowIndicator `OverflowCount`):量各個候選數字時改它、量完改回 React 給的字
  const countText = indicator?.querySelector('[data-overflow-count]')?.firstChild
  const countNode = countText && countText.nodeType === Node.TEXT_NODE ? countText as Text : null
  const before = {
    hidden: tags.map((el) => el.hidden), measuring: indicator?.hasAttribute(OVERFLOW_MEASURE_ATTR) ?? false, text: countNode?.data ?? '',
    maxInlineSize: container.style.getPropertyValue('--tag-max-inline-size'), minInlineSize: container.style.minInlineSize,
  }
  /** 依內容寬:自己收了就變窄,看的是外層給多寬 */
  const roomW = () => layoutContentInlineSize((hugs(frame) && frame!.parentElement) || container)
  let contentW = 0, roomThen = 0, available = 0, reserveW = 0, reserve = 0, count = totalCount
  const used = new Map<Element | null, number>()
  const prefix = [0] // prefix[c] = 前 c 顆 Tag 連同中間間距的寬
  /** 「+N」的寬,一個數字一個寬:「+總數」在 read 那一次就量好;其他數字要用到才量(probe / readProbe) */
  const plusW = new Map<number, number>()
  let probing: number | null = null
  const plusWidth = (n: number) => plusW.get(n) ?? plusW.get(totalCount) ?? 0
  /** 每顆 Tag 與「+總數」的寬 */
  const measureTags = () => {
    prefix.length = 1
    for (let i = 0; i < totalCount; i++) {
      const el = tags[i]
      const w = el ? layoutBorderBox(el.querySelector<HTMLElement>('[data-tag-root]') ?? el).width : 0
      used.set(el, w)
      prefix.push(prefix[i] + (i > 0 ? gap : 0) + w)
    }
    plusW.set(totalCount, indicator ? layoutBorderBox(indicator).width : 0)
  }
  /** 看得見 0、1、2… 顆時外框各多寬(跟同排分寬時,外框撐開那一刻量)。「+N」每個數字各量一次:字型的數字不一定等寬,照「+7」估「+6」會少 1px,放不下就整個收起來 */
  const tagsPx = () => {
    measureTags()
    const chrome = layoutBorderBox(frame!).width - layoutContentInlineSize(container) + besideTagsWidth(container, list, gap, reserveEl) + reserve
    const px = prefix.map((width, c) => {
      const n = totalCount - c
      if (countNode && width < innerWidth && !plusW.has(n)) {
        countNode.data = `+${n}`
        plusW.set(n, layoutBorderBox(indicator!).width)
      }
      return chrome + width + (n && (c && gap) + plusWidth(n))
    })
    if (countNode) countNode.data = `+${totalCount}`
    return px
  }

  return {
    row, list,
    /** 寫 ①:攤開 —— 全部 Tag 顯示、「+N」轉量尺(不佔位)並寫成全部收起時的數字(最壞情況,「+N」的寬下限要用它)、Tag 寬上限變數拿掉 ——
     *  這一刻的版面與上一次決定無關 */
    unfold() {
      container.style.removeProperty('--tag-max-inline-size')
      showTags(list, totalCount, totalCount)
      if (countNode) countNode.data = `+${totalCount}`
    },
    /** 讀 ②:可用寬、每顆 Tag 的寬、「+總數」的寬,都在同一份攤開的版面上讀 */
    read() {
      reserveW = reserveEl ? layoutBorderBox(reserveEl).width : 0
      reserve = reserveW > 0 ? gap + reserveW : 0
      // 分到的寬寫上去之後,焦點框的留位(這一格右邊的內距)擠的時候用得掉,不然差一兩個 px 就多收一顆
      const endPad = parseFloat(getComputedStyle(container).paddingRight) || 0
      const spare = frame && takeHugRoom(frame, soleStays ? undefined : tagsPx, endPad) ? endPad : 0
      // 可用寬(小數 px):容器內容寬,扣掉同一列裡不是 Tag 的東西(唯讀欄位的箭頭;欄位內搜尋框另外以量尺計)
      contentW = layoutContentInlineSize(container)
      roomThen = roomW()
      available = contentW + spare - besideTagsWidth(container, list, gap, reserveEl)
      // Tag 寬:量 paint target `[data-tag-root]`(2026-05-18 Round 5:wrapper 可能被 consumer 的 class 撐寬)。
      // 量的是沒有寬上限變數時的寬(Tag 自己的 160px 上限照舊):比可用寬還寬的那顆本來就放不進(放得進的每一顆都 ≤ 可用寬,
      // 上限變數對它們不起作用),所以決定與「先設上限再量」相同 —— 少一次強制版面。
      measureTags()
    },
    /** 算 ③、寫:決定看得見幾顆;還缺某個「+N」數字的寬 → 把字改成那個數字、回傳 true(接著要 readProbe 再回來) */
    probe(): boolean {
      // 全部放得下 → 全顯示、不留「+N」的位;否則找最多能放幾顆 c,使「c 顆 Tag + 它自己的『+(總數 − c)』」放得下
      //(**#3 fix 2026-05-04**:含第一顆 —— 一顆自己就太寬時 c = 0,全部進 +N)。
      // 決定本身是全 DS 一份的 decideCollapsedCount(收起順序 = 從尾端收,收起 k 顆時看得見前 n − k 顆):
      // 內容寬已經放不下的候選不量「+N」,所以只在邊界附近量一兩個數字(2026-11-27 前這裡是同一條規則的本地版本)
      if (soleStays) return false // count 仍是 1
      let missing: number | null = null
      count = totalCount - decideCollapsedCount({
        count: totalCount,
        available,
        contentWidth: (k) => prefix[totalCount - k] + reserve,
        triggerWidth: (k) => {
          if (countNode && !plusW.has(k)) missing ??= k
          return gap + plusWidth(k)
        },
      })
      probing = missing
      if (countNode && probing !== null) countNode.data = `+${probing}`
      return probing !== null
    },
    /** 讀:probe 剛寫上去的那個數字的寬 */
    readProbe() {
      if (indicator && probing !== null) plusW.set(probing, layoutBorderBox(indicator).width)
    },
    /** 寫 ④:照決定收起來,記下這次用過的輸入;回傳看得見幾顆 */
    fold(): number {
      const allCollapsedW = plusWidth(totalCount)
      if (countNode) countNode.data = before.text // React 給的字放回去(React 只在數字變了時才寫這個節點)
      showTags(list, count, totalCount)
      // 2026-05-18 Round 5:可用寬以 CSS 變數交給 Tag 當上限(explicit length,避開 CSS Sizing 3 §5.2.1 cyclic percentage);
      // 有欄位內搜尋框時扣掉它的位:一顆長 Tag 截斷在搜尋框前面,不把它擠出去(只有一顆、它自己就比可用寬還寬時才真的起作用)。
      // 名字:Tag 的值 --tag-max-inline-size(tag.spec.md;2026-11-15 前叫 --combobox-tag-area-inline-size,稽核 P17)
      const tagCap = Math.max(0, available - reserve)
      container.style.setProperty('--tag-max-inline-size', `${tagCap}px`)
      if (soleStays) used.set(tags[0], Math.min(prefix[1], tagCap)) // 記縮過之後的寬:觀察到的就是它,不必多量一趟
      // (2026-05-18 Round 5 曾在這裡加「最後一顆看得見的 Tag 右緣超出容器就再收一顆」的保險,防整數 / 小數混用的進位誤差。
      //  可用寬與 Tag 寬改成同一種小數單位之後,算式本身就是版面:不再需要事後量一次 —— 拿掉它也少一次強制版面。)
      // 2026-09-08:標籤列是 `flex-1 min-w-0`,容器夠窄時它會被壓到 0 寬,而「+N」在裁切容器內、會一起被裁掉 ——
      // 空間不足時唯一還帶資訊的元素反而看不到。給容器一個下限 = 全部收起時那個「+N」的寬(它是最後才被放棄的東西,那時顯示的就是它)。
      // 用量到的寬(修前在沒量到時是猜的 60px,卡住時欄位多佔 25px)。下限不隨這次決定改變,以免「設下限 → 夠了 → 收起 → 撤下限 → 不夠」來回跑。
      // 唯讀 / 停用時容器就是外框:多寬由 lib/hug-room.ts 分(連箭頭)
      container.style.minInlineSize = container === frame ? '' : `${allCollapsedW}px`
      // indicatorW:決定之後「+N」那一格會是多寬。有收 → 顯示的那個數字(上面判它放得下時量過);沒收 → 量尺,React 畫的是「+總數」
      row.used = used.set(container, contentW).set(reserveEl, reserveW).set(indicator, count < totalCount ? plusWidth(totalCount - count) : allCollapsedW)
      return count
    },
    /** 讀:大家都收好之後,這一列量到的寬還成不成立 */
    holds(): boolean {
      return Math.abs(roomW() - roomThen) <= FIT_EPSILON_PX
    },
    /** 寫:放回 unfold 之前的樣子,當作還沒決定過 */
    restore() {
      row.used = null
      tags.forEach((el, i) => { el.hidden = before.hidden[i] })
      indicator?.toggleAttribute(OVERFLOW_MEASURE_ATTR, before.measuring)
      if (countNode) countNode.data = before.text
      container.style.setProperty('--tag-max-inline-size', before.maxInlineSize) // 原本沒有時是空字串 = 移除
      container.style.minInlineSize = before.minInlineSize
    },
  }
}
type TagRowFit = ReturnType<typeof startFit>

/**
 * 決定幾列各看得見幾顆:每個步驟先替每一列做完,才進下一步 —— 讀與寫不交錯,強制版面的次數與列數無關。
 *
 * 一起量的前提是列與列互不影響,所以只有表格格子裡的列、與那一排只有自己的填滿寬欄位一起量(`standsAlone`)。格子裡又並排兩個依內容寬的欄位時前提不成立
 *(全部攤開時量到的寬,比旁邊收好之後窄,會明明有空位卻多收):收好後再看一次寬還成不成立(`holds`),有一列不成立就全部放回原樣、
 * 一個都不決定(`used` = null),由呼叫端照原本的時點與順序一列一列來(`fitTagRow`)。
 */
function fitTagRows(fits: TagRowFit[]): TagRowDecision[] {
  for (const fit of fits) fit.unfold()
  for (const fit of fits) fit.read()
  let probing = fits.filter((fit) => fit.probe())
  while (probing.length > 0) {
    for (const fit of probing) fit.readProbe()
    probing = probing.filter((fit) => fit.probe())
  }
  const decisions = fits.map((fit) => ({ row: fit.row, count: fit.fold() }))
  if (fits.length === 1 || fits.every((fit) => fit.holds())) return decisions
  for (const fit of fits) fit.restore()
  return []
}
interface TagRowDecision { row: TagRow; count: number }
const startFits = (rows: [TagRow, HTMLElement][]): TagRowFit[] => rows.flatMap(([row, list]) => (list.parentElement ? [startFit(row, list, list.parentElement)] : []))
const fitTagRow = (row: TagRow, list: HTMLElement): TagRowDecision[] => fitTagRows(startFits([[row, list]]))
const showDecisions = (decisions: TagRowDecision[]) => { for (const { row, count } of decisions) row.setVisibleCount(count) }

/** 這次畫面更新裡要重量的列(insertion effect 登記,第一個跑到的 layout effect 一次做完);鍵 = 列表的 `data-overflow-list` */
const pendingRows = new Map<string, TagRow>()
/** 登記過的每一列;`used` 還是空的 = 還沒決定露幾個(整批退回時留給它自己的 layout effect) */
const fittedRows = new Map<string, TagRow>()
/** 這一列還沒收好:這時候它的容器可能還被全部的項目撐著,不能拿來量 */
export const isUnfolded = (list: HTMLElement | null): boolean => {
  const row = fittedRows.get(list?.dataset.overflowList ?? '')
  return !!row && !row.used
}

/**
 * 在表格的格子裡嗎:格子的寬 = 欄寬,不隨內容變,一列收了別列的寬不會動。
 * 別處(表單、對話框、輸入區)的欄位可以依內容寬並排、互相影響,一列一列照順序決定才對。
 */
const inTableCell = (list: HTMLElement): boolean => list.closest('[data-column-id]') !== null

/**
 * 寬不隨自己與別列的內容變,可以跟別列一起量:表格的格子,或填滿寬、那一排只有自己的欄位(`Field` 裡的都是)。頭像堆疊旁邊有別的也算:顆數由 PeoplePicker 給,這裡只量「+N」多寬。
 * 一張表單幾十個多選欄位各量各的,每一個都逼瀏覽器重排;標籤在左、整組對齊時,一次要重排整組(2026-12-26)。
 * 外層的寬其實隨內容變的(兩欄各依內容寬),由 `holds` 認出來、退回一列一列量。
 */
const standsAlone = (list: HTMLElement): boolean => {
  const frame = frameOf(list)
  return inTableCell(list) || (!!frame && !hugs(frame) && (list.hasAttribute('data-overflow-circle') || !canShare(frame)))
}
/** 依內容寬、那一排只有自己的也能一起量:最多多寬由外層給,跟別列收幾個無關。只用在掛上那一次 */
const measuresAlone = (list: HTMLElement): boolean => {
  const frame = frameOf(list)
  const outer = frame?.parentElement // 直接在 shadow root 底下時沒有
  return standsAlone(list) || (!!outer && hugs(frame) && !inTableCell(list) && !canShare(frame!) && getComputedStyle(outer).flexWrap === 'nowrap')
}

/** 登記中可以跟自己一起量的每一列(連同自己);其餘的留給它自己的 layout effect。表格配表格、欄位配欄位:一批裡有一列對不上就整批退回,不能讓一張小表單連累整張表格 */
function takePendingRows(id: string, row: TagRow, list: HTMLElement): [TagRow, HTMLElement][] {
  const rows: [TagRow, HTMLElement][] = [[row, list]]
  pendingRows.delete(id)
  if (pendingRows.size === 0 || !measuresAlone(list)) return rows
  const table = inTableCell(list)
  const root = list.getRootNode() as Document | ShadowRoot | Element
  const others = Array.from(root.querySelectorAll<HTMLElement>('[data-overflow-list]')).filter((el) => pendingRows.has(el.dataset.overflowList ?? '') && inTableCell(el) === table)
  // 同一次掛上的有人要跟同排分寬:依內容寬的照舊一個一個量,先收好的會讓分到的寬差 1px
  const alone = others.every(measuresAlone) ? measuresAlone : standsAlone
  if (!alone(list)) return rows
  for (const el of others) if (alone(el)) {
    const key = el.dataset.overflowList!
    rows.push([pendingRows.get(key)!, el])
    pendingRows.delete(key)
  }
  return rows
}

/** 輸入變了才重算(見下方「一次掛載只量一次」):被收起的 Tag 不比(寬 0 是自己收的) */
function isStale(used: Map<Element | null, number>, target: Element, width: number): boolean {
  if ((target as HTMLElement).hidden) return false
  const was = used.get(target)
  return was === undefined || Math.abs(width - was) > FIT_EPSILON_PX
}

/** 一個 ResizeObserver 看很多列:輸入變了的列一起重算 */
function createTagRowWatcher(): (row: TagRow, list: HTMLElement) => () => void {
  if (typeof ResizeObserver === 'undefined') return () => () => {} // 產品的單元測試沒有它:那裡沒有版面,全部照畫
  const watchedBy = new Map<Element, Map<TagRow, HTMLElement>>()
  const observer = new ResizeObserver((entries) => {
    const stale = new Map<TagRow, HTMLElement>()
    for (const { target, contentRect } of entries) {
      watchedBy.get(target)?.forEach((list, row) => { if (!row.used || isStale(row.used, target, contentRect.width)) stale.set(row, list) })
    }
    if (stale.size === 0) return
    // 回呼在下一格畫面之前跑:Tag 的 hidden 與「+N」的數字都要在這一格定案 → 同步提交
    const rows = Array.from(stale)
    const settled = fitTagRows(startFits(rows))
    if (settled.length > 0) flushSync(() => showDecisions(settled))
    else for (const [row, list] of rows) {
      const decision = fitTagRow(row, list)
      flushSync(() => showDecisions(decision))
    }
    rows[0][1].getBoundingClientRect() // 當場排完版:瀏覽器輪到下一個觀察時才讀寬,不排完它會讀到量的時候撐開的寬,之後又不同,就報「ResizeObserver loop」
  })
  return (row, list) => {
    // 容器、每顆 Tag、「+N」、欄位內搜尋框的量尺(打字變寬 / 刪字變窄都重算)。欄位外面的東西由 `watchBeside` 看
    const targets = [...(row.used?.keys() ?? [])].filter((el) => el != null)
    for (const el of targets) {
      const rows = watchedBy.get(el) ?? new Map<TagRow, HTMLElement>()
      watchedBy.set(el, rows.set(row, list))
      observer.unobserve(el) // 同一個父層的別列已經在看時也要重送第一發:這一列量的時候父層可能還沒定下來
      observer.observe(el)
    }
    return () => {
      for (const el of targets) {
        const rows = watchedBy.get(el)
        rows?.delete(row)
        if (rows?.size === 0) { watchedBy.delete(el); observer.unobserve(el) }
      }
    }
  }
}
/** 表格格子裡的列共用一個、單獨一排的欄位共用一個:一次改很多列的寬(拖欄寬、改視窗寬)時,一個回呼就拿到每一列的通知,才能一起量 */
let watchTableRow: ReturnType<typeof createTagRowWatcher> | null = null
let watchFieldRow: ReturnType<typeof createTagRowWatcher> | null = null
/** 拿掉量完寫在容器上的寬下限與 Tag 寬上限:它們是照那一批項目算的 */
const dropSizes = (container: HTMLElement | null): void => {
  if (!container) return
  container.style.minInlineSize = ''
  container.style.removeProperty('--tag-max-inline-size')
}
/** 開始觀察。會互相影響的列各用各的:並排的欄位要等前一列重算完,下一列的通知帶的才是那之後的寬 */
const watchTagRow = (row: TagRow, list: HTMLElement): (() => void) =>
  (inTableCell(list) ? (watchTableRow ??= createTagRowWatcher()) : standsAlone(list) ? (watchFieldRow ??= createTagRowWatcher()) : createTagRowWatcher())(row, list)

/**
 * 單行 Tag 列看得見幾個(其餘收進「+N」)。規則 combobox.spec.md「單行溢出」;2026-10-13 重寫(待辦 Q1 / K6)。
 *
 * **每一個輸入都是真的量到的,不猜**:
 * - 「+N」一律渲染(沒有東西要收時是量尺,`OVERFLOW_MEASURE_ATTR`),所以第一次決定就有真的東西可量。
 *   修前沒溢出時「+N」根本不渲染、量到 0 就拿 60px 頂替(實際 33–35px)—— DataTable「專案排程全功能整合」標籤格一點就變「+2」的直接原因
 *   (同一個病 2026-05-15 就記在 `../PeoplePicker/avatar-stack-overflow.ts` 檔頭,當時只替頭像堆疊換成公式)。
 * - **每個候選數量用它自己會顯示的那個「+N」的寬**:放 c 顆時顯示的是「+(總數 − c)」,就量那個字串(把「+N」那個文字節點改成該數字、量、改回來)。
 *   數字的字寬不一樣(+1 33.02 / +2 34.97 / +10 41.69px),拿「全部收起時的 +N」或「看過最寬的 +N」代表每一個候選,
 *   會在邊界附近留下一段「明明放得下,卻顯示 +N」的寬度(2026-10-13 獨立驗證:2px;收起數有兩位數時 6–8px)。只在邊界附近多量一兩次。
 * - 可用寬與 Tag 寬同一種單位(小數 px)。修前可用寬用整數 `clientWidth`,272.36 讀成 272、三顆 Tag 272.35 就放不下(K6)。
 *   一律量**版面盒**(`../../lib/layout-box.ts`,2026-11-29 BL-040):Dialog / Popover 開場 「zoom-in-95」 時祖先正在縮放,
 *   量畫面上的大小(`getBoundingClientRect`)會量到縮小後的寬,門檻附近多收一顆、縮放結束不重算。
 * - 量的是「全部攤開」那一刻的版面:先把 Tag 全部顯示、「+N」轉成量尺、Tag 寬上限變數拿掉,再量。所以量到的寬不受上一次決定影響 ——
 *   依內容寬(`width="hug"`)的欄位攤開時被父層(`max-w-full`)擋住的地方,就是它真的能用的寬(與 PeoplePicker 頭像堆疊 2026-09-07 拆的棘輪同一類:
 *   量一個不隨這次決定改變的寬)。填滿寬的欄位攤開與否寬度都一樣,結果與只量一次相同。
 * - 全部放得下就不替「+N」留位(rc-overflow「最後兩顆」那一條)。(來源:https://github.com/react-component/overflow/blob/f1c801c98d76af8763448d3c55f88a7fc40ab5bc/src/Overflow.tsx#L281-L289)
 *
 * **誰會叫它重算**:ResizeObserver 看容器、每顆 Tag、「+N」、搜尋框量尺,**依內容寬的再加欄位外框(`[data-field-mode]`)的父層與同排的東西**(lib/hug-room.ts `watchBeside`)。
 * 依內容寬的欄位,容器的寬是自己的內容決定的:父層變寬時容器、Tag、「+N」一個都不會變,沒有任何通知 —— 「+N」就卡住,空間回來也放不回去
 *(2026-10-13 獨立驗證:窄容器 192 → 400px 仍是「Electronics +2」;縮到 120 再放大永遠停在「+3」)。所以要看那個**限制它寬度的人**:
 * 欄位外框的父層(PeoplePicker 頭像堆疊也看這一層,`../PeoplePicker/avatar-stack-overflow.ts` `watchStackRoom`)。父層寬變了就重算 —— 重算時照樣攤開量,
 * 攤開的欄位被父層擋在哪裡,可用寬就是多少(不另算「父層寬 − 外框開銷」:攤開量到的就是那個數,而且連欄位自己若另有寬上限也一併算進去)。
 *
 * **決定與「+N」的數字在同一次畫面更新前定案**:在 layout effect(畫面更新前)量、寫 Tag 的 `hidden` 與量尺屬性、setState ——
 * layout effect 裡的 setState 會在同一次畫面更新前同步重繪,所以不會有任何一格畫面是「Tag 收了、數字還沒變」或「數字對、Tag 還沒收」。
 * 之後的重算由 ResizeObserver 觸發,回呼在瀏覽器畫下一格之前跑,以 `flushSync` 同步提交,一樣同一格定案。
 * 修前判斷在 passive effect(畫完之後才跑)、數字等 React 下一個工作才畫:中間插進一格就會畫出錯的樣子;
 * 而「錯了能不能改回來」全看點擊和 React 補畫之間剛好有沒有一格畫面(Chromium 的輸入後先畫一格政策會給,遠端隔離環境、Safari、Firefox 不一定)。
 *
 * **一次掛載只量一次**(2026-09-10 的效能目標保留):ResizeObserver 送來的每一發都先跟這次決定用過的輸入比 ——
 * 容器內容寬、每顆看得見的 Tag 寬、搜尋框量尺寬一樣,「+N」的寬等於這次決定量到的那一個,就不重算。`observe()` 必送的初始觀測回報的就是剛定案的版面,
 * 所以填滿寬的儲存格掛載只跑一趟。2026-10-13 修前是「不分青紅皂白吞掉第一發」:第一發剛好是決定之後版面變了的那一發時(例如「+N」從 0 變 35px),
 * 該改正的機會就被吞掉 —— 判斷「這次量測可不可信」時也沒把「+N 的寬是猜的」算進去。
 *
 * **同一次畫面更新裡,表格格子裡的列、單獨一排的填滿寬欄位一起量**(2026-12-23;欄位 2026-12-26):一次掛上、換掉很多列(排序、篩選、換頁)或一次改很多列的寬(拖欄寬)時,
 * 先把每一列都攤開、再一次讀完、最後才一起收(`fitTagRows`)—— 強制版面的次數不隨列數變多。那之前是一列量完就寫、下一列一讀又重排一次。
 * 順序:要重量的列在 insertion effect 登記(這次畫面更新的所有 DOM 都換好之前,任何 layout effect 都還沒跑),
 * 第一個跑到 layout effect 的列替登記的每一列做完決定 —— 所以外層的 layout effect 看到的一樣是已經定案的樣子。
 *
 * 容器 = 列表本身(`display: contents` 的那一層)的父元素,不經呼叫端的 ref:layout effect 跑的時候祖先的 ref 還沒接上
 * (React 先跑子層的 layout effect、後接祖先的 ref;2026-05-18 Round 5 因此退回 passive effect),但 DOM 已經插好,父元素拿得到。
 */
function useOverflowCount({
  listRef, totalCount, contentKey, enabled, gap, visibleCountOverride, getReserveEl,
}: {
  /** 列表本身(`display: contents`);它的父元素就是量寬的容器,子項是每顆 Tag 一格 + 最後的「+N」 */
  listRef: React.RefObject<HTMLElement | null>
  totalCount: number
  /** 各項的值與文字(任一變了就重量 —— 被收起來的 Tag 文字變了,ResizeObserver 看不到) */
  contentKey: string
  enabled: boolean
  /** (2026-05-07 v15.13)stack avatar 模式傳 0 */
  gap: number
  /** 2026-05-15 Bug 3 fix:override DOM measurement(PeoplePicker stack 走 formula primitive) */
  visibleCountOverride?: number
  /**
   * 2026-09-30:Tag 後面要留給別的東西的寬 —— Combobox 欄位內搜尋框的量尺(`findInlineSearchMirror`,在容器裡找)。量它、也觀察它:打字變寬就重算,
   * 放不下時把 Tag 收進 +N,讓打的字看得見(rc-overflow 把 suffix 的寬算進可見數,Ant 單行多選 responsive 就是這條,出處見 combobox.spec.md)(來源:https://github.com/react-component/overflow/blob/f1c801c98d76af8763448d3c55f88a7fc40ab5bc/src/Overflow.tsx#L253)
   */
  getReserveEl?: (container: HTMLElement) => HTMLElement | null
}): { visibleCount: number; listId: string } {
  const [visibleCount, setVisibleCount] = React.useState(totalCount)
  const listId = React.useId()
  const rowRef = React.useRef<TagRow>({ totalCount, gap, getReserveEl, setVisibleCount, used: null })
  // totalCount=1 fast path:single-tag case 直接 visible 不跑 measurement loop(後面有欄位內搜尋框時照量:要替打的字讓位,見 `startFit` soleStays)。
  // (歷史:c90d029 曾移除此 bypass,後復原 — 移除會造成 narrow cell 1-selected 跑 unbounded Tag
  // measurement 後 visibleCount=0 → 顯 +1 indicator 而非 single tag,違反 PeoplePicker length===1
  // 走 PersonDisplay SSOT。)明確 unhide(從 length>1 降到 1 時可能殘留 hidden)。
  const fixedCount = !enabled || totalCount === 0 ? totalCount : visibleCountOverride ?? (totalCount === 1 && !getReserveEl ? 1 : undefined)

  // 登記要在任何 layout effect 之前(見上方「表格格子裡的列一起量」);這時 ref 還沒接上,只記設定不碰 DOM
  React.useInsertionEffect(() => {
    if (fixedCount !== undefined) return
    Object.assign(rowRef.current, { totalCount, gap, getReserveEl })
    pendingRows.set(listId, rowRef.current)
    fittedRows.set(listId, rowRef.current)
    return () => { pendingRows.delete(listId); fittedRows.delete(listId) }
  }, [listId, totalCount, contentKey, enabled, gap, fixedCount, getReserveEl])

  /** 寫過寬下限(替「+N」留的)與 Tag 寬上限的容器 */
  const sizedRef = React.useRef<HTMLElement | null>(null)

  React.useLayoutEffect(() => {
    const list = listRef.current
    if (fixedCount !== undefined) {
      if (list && enabled && totalCount > 0) showTags(list, fixedCount, totalCount)
      setVisibleCount(fixedCount)
      if (visibleCountOverride !== undefined && totalCount > 1) return
      // 不收了(剩一個、換成換行):上一次寫的寬拿掉(BL-1277)。兩個以上的頭像堆疊除外:顆數由公式給,「+N」照樣要那個寬下限
      dropSizes(sizedRef.current)
      const container = list?.parentElement
      if (!container || !list || !enabled || totalCount === 0 || inTableCell(list)) return
      const frame = sharingFrameOf(list)
      if (!frame) {
        // 檢視態沒有外框,跟標題同排時這一格會被壓到 0:留得住一個「+N」寬,標籤自己比它窄就留標籤的寬(BL-1270)
        const tag = tagCellsOf(list)[0]?.querySelector<HTMLElement>('[data-tag-root]'), text = tag?.querySelector<HTMLElement>('[data-tag-text]'), indicator = indicatorCellOf(list)
        if (!tag || !text || !indicator) return
        sizedRef.current = container
        container.style.minInlineSize = `${Math.min(layoutBorderBox(indicator).width, layoutBorderBox(tag).width - text.clientWidth + text.scrollWidth)}px`
        return
      }
      // 只剩一個:不必決定看得見幾個,但跟標題同排時還是要算分得到多寬,不然會被壓到看不見(BL-1270)
      const fit = () => takeHugRoom(frame)
      fit()
      const unwatch = watchBeside(frame, fit)
      return () => { unwatch(); dropHugRoom(frame) }
    }
    if (!list?.parentElement) return
    sizedRef.current = list.parentElement
    const row = Object.assign(rowRef.current, { totalCount, gap, getReserveEl })
    if (!row.used) showDecisions(fitTagRows(startFits(takePendingRows(listId, row, list)))) // 前面的列已經一起量過 → used 有值,不再量
    if (!row.used) showDecisions(fitTagRow(row, list)) // 一起量的前提不成立 → 自己量
    const unwatch = watchTagRow(row, list), frame = sharingFrameOf(list)
    // 依內容寬的欄位:空間回來、同排的東西變寬變窄時,自己裡面沒有誰會變
    const refit = () => {
      const decision = fitTagRow(row, list)
      flushSync(() => showDecisions(decision))
    }
    const unwatchBeside = watchBeside(ownFrameOf(list), refit), unwatchTyped = watchTyped(getReserveEl?.(list.parentElement), () => {
      refit()
      row.used?.set(list.parentElement, layoutContentInlineSize(list.parentElement!)) // 收完之後的寬:隨後的尺寸通知帶的就是它,不必再量一趟
    })
    return () => { unwatchTyped(); unwatchBeside(); unwatch(); row.used = null; if (frame) dropHugRoom(frame) }
  // 2026-09-29 exhaustive-deps:listRef 是 OverflowTagList 自己 useRef 出來的 ref 物件,身分整個生命週期不變;
  // getReserveEl 由呼叫端傳模組層函式(身分不變)或 undefined。
  }, [listRef, listId, totalCount, contentKey, enabled, gap, fixedCount, getReserveEl, visibleCountOverride])

  // 整條列不見了(清空):寬下限一起拿掉,不然欄位比一開始就沒有項目時寬(BL-1277)
  React.useLayoutEffect(() => () => dropSizes(sizedRef.current), [])

  return { visibleCount, listId }
}

// ── OverflowTagList ──────────────────────────────────────────────────────────

export type OverflowTagShape = 'circle' | 'tag'

// 2026-05-16 fix:overflow chip wrapper 必能跟 tag wrapper 套同 overlap class
// (per user 物理模型:avatar 和 +N 都是同尺寸圓形 + 同 step)。原 chip wrapper
// 只有 `shrink-0`,在 stack 模式 「-ml-0.5」 不 apply → chip 不 overlap → 視覺多 22px
// 額外空間 → length=4→4 / length=5→2+3 saw bug 物理根因。
// PeoplePicker stack mode pass `'「-ml-0.5」 first:ml-0 relative inline-flex'` 對齊。
export interface OverflowTagListProps {
  /** 換了就重量:欄位的寬度模式,與右側畫了什麼(唯讀、停用傳模式,編輯傳有沒有清除鈕、轉圈)。標籤沒變、只是右側多了箭頭時,量過的寬已經寫死,不重量就把箭頭擠出去(BL-1356;填滿寬、固定寬一樣) */
  refit?: string
  items: { value: string; label: string }[]
  size: 'sm' | 'md' | 'lg'
  wrap: boolean
  renderTag: (item: { value: string; label: string }, index: number) => React.ReactNode
  /**
   * 2026-05-14 I4 fix(per codex M31 verdict + user 抓到 display overflow 有 avatar、edit 沒有):
   * Optional renderer for hidden items in `+N` overflow popover。Default fallback = `<Tag>{label}</Tag>`
   * (純文字 chip,一般選項只有文字標籤)。Consumer pass 此 prop 讓 hidden items 顯示同 avatar 視覺
   * (對齊 view path MultiPersonDisplay overflow popover Tag avatar SSOT)。
   * 第二個參數 = 這一項的移除(與 `renderTag` 的 Tag 同一條移除路徑,見下方 `removeAction`)。
   */
  renderHiddenTag?: (item: { value: string; label: string }, onRemove: (() => void) | undefined) => React.ReactNode
  /** 這一項的移除動作;不能移除的回 `undefined`(那顆 Tag 就不畫 ×)。都不能移除就不傳 */
  removeAction?: (value: string) => (() => void) | undefined
  /** 按在 +N 浮出清單上的 mousedown(portal;觸發欄位上的 onMouseDown 看不到它),見 CustomCombobox `keepSearchFocus` */
  onOverflowMouseDown?: React.MouseEventHandler<HTMLDivElement>
  /** +N 浮出清單的 id(portal;觸發欄位以它把這張卡算成同一個欄位的零件,見 CustomCombobox 觸發區的 onBlur) */
  overflowContentId?: string
  /** 單行模式要在 Tag 後面替別的東西留位時,傳「從容器找到那個東西」的函式(Combobox 欄位內搜尋框:`findInlineSearchMirror`);沒有就不傳 */
  getReserveEl?: (container: HTMLElement) => HTMLElement | null
  /** Tag area gap in px(default 4)。Stack mode 傳 0 讓 negative margin 生效 */
  gap?: number
  /**
   * Optional class merged into each tag's outer measurement wrapper `<div className="shrink-0">`.
   * (2026-05-07 v15.13)為 PeoplePicker stack mode 提供 hook point — 讓 stack avatar 走
   * `「-ml-0.5」 first:ml-0 relative inline-flex group/avatar` 達成 overlap + dismiss group selector,
   * 同時保留 `useOverflowCount` 量測 wrapper(必要,不可移除)。
   * (stack 模式的可見數走 `visibleCountOverride` 公式,不經 DOM 量測,負 margin 不影響。)
   */
  tagWrapperClassName?: string
  /** 2026-05-16 fix:overflow chip 圓形 wrapper 套此 class(stack 模式套 「-ml-0.5」 overlap),
   *  讓 chip 跟 avatar 同 step 物理 — 避免「chip 多 24px 額外空間」造成 saw transition。*/
  overflowWrapperClassName?: string
  /**
   * Overflow indicator(+N)形狀(2026-05-12 Round 7 fix,user 抓 PeoplePicker stack +N 該圓形):
   * - `'tag'`(預設)— 矩形 chip(跟它旁邊的文字 tag 同形狀;對齊 Combobox 文字 tag)
   * - `'circle'`(opt-in for avatar stack consumers)— 圓形 avatar-shape +N:跟它旁邊的圓形頭像同形狀,讀起來是「還有 N 個人」而不是一顆標籤
   * PeoplePicker stack mode pass `'circle'`,Combobox 文字 tag 自走 `'tag'`。
   */
  overflowShape?: OverflowTagShape
  /**
   * 2026-05-15 Bug 3 fix:override visible count via formula-based primitive(PeoplePicker stack
   * 用 `avatar-stack-overflow` primitive deterministic formula 計算 visible,bypass DOM offsetWidth
   * measurement)。對齊 user 要求的 SSOT:同 cell width 同 overflow 判斷。
   */
  visibleCountOverride?: number
}

/**
 * @internal 單行(+N)/ 換行兩種 Tag 列。單行時的可見數見 `useOverflowCount`。
 * 容器 = 這個列表的父元素(呼叫端把它放在要量寬的那一層裡,而且那一層要掛 `TAG_ROW_CONTAINER_CLASS`:定位容器 + 自成疊放脈絡 ——
 * Combobox 觸發欄位的 Tag 區、唯讀欄位外框、檢視態的 Tag 列,AgentPanel 輸入盒的附件列)。
 */
export function OverflowTagList({ refit, items, size, wrap, renderTag, renderHiddenTag, removeAction, onOverflowMouseDown, overflowContentId, getReserveEl, tagWrapperClassName, overflowWrapperClassName, gap = TAG_ROW_GAP_PX, overflowShape = 'tag', visibleCountOverride }: OverflowTagListProps) {
  const listRef = React.useRef<HTMLSpanElement>(null)
  // 能不能移除也算內容:有沒有 × 會改變 Tag 的寬
  const contentKey = items.map((item) => `${item.value}\u0001${item.label}\u0001${removeAction?.(item.value) ? 1 : 0}`).join('\u0000') + refit + size
  const { visibleCount, listId } = useOverflowCount({ listRef, totalCount: items.length, contentKey, enabled: !wrap, gap, visibleCountOverride, getReserveEl })

  // 焦點還在、或已經在別處的不動。放回來的標籤裡沒有按鈕或頭像可以停 → 交給裝著它的欄位。不停在標籤本身:它截斷時才停得住,
  // 收著的時候量不到寬,剛放回來那一刻記的還是收起來前的樣子,重量完停點就拿掉、焦點又掉。
  // 例外:表格裡只能看的格,沒有欄位可以交 → 留在這一格放回來的第一顆上,不進 Tab 序(同 Tag 握著焦點時變寬),不跳去別列(BL-1298)
  React.useLayoutEffect(() => {
    const list = listRef.current
    const from = list?.getAttribute(FOLDED_FOCUS_ATTR)
    if (!list || from == null) return
    const cell = from === '' ? indicatorCellOf(list) : tagCellsOf(list)[+from]
    const stop = cell?.querySelector<HTMLElement>(from === '' ? '[tabindex="0"]' : '[tabindex="0"]:not([data-tag-root]), button')
    if (from === '' && !stop) return // 「+N」還沒畫好,下一次提交再交
    list.removeAttribute(FOLDED_FOCUS_ATTR)
    if (document.activeElement !== document.body && !list.contains(document.activeElement)) return
    const held = stop || !inTableCell(list) || list.closest('[tabindex="0"]') ? null : cell?.querySelector<HTMLElement>('[data-tag-root]')
    if (held && !held.hasAttribute('tabindex')) held.tabIndex = -1
    ;(stop ?? held ?? focusTargetOutside(list))?.focus({ preventScroll: true })
  })

  // key 用值(2026-09-30 補):renderTag 回傳的節點本身不帶 key,缺 key 時 React 以索引對應 —— 移除一個 Tag,後面那一顆會沿用它的 DOM
  if (wrap) return <>{items.map((item, i) => <React.Fragment key={item.value}>{renderTag(item, i)}</React.Fragment>)}</>

  const overflow = items.length - visibleCount
  const hiddenItems = items.slice(visibleCount)

  // `<span className="contents">`:列表本身不產生盒子(Tag 與「+N」直接是容器的 flex 子項);它的父元素就是量寬的容器(useOverflowCount)。
  // **量測 wrapper 必須是 flex 容器,不能是區塊盒**(2026-09-15 user 抓到 sm 的 tag 沒垂直置中,像素實測):
  // 區塊盒的高度由繼承的字型行高決定(欄位 text-body = 21px),sm 的 Tag 只有 20px(h-5),行內的 Tag 對齊
  // 行盒基線、沉到底部 → tag 區 21.8px、tag 上隙 3.9 / 下隙 2.1。md/lg 的 Tag 是 24px ≥ 21,盒子被撐滿才看不出來。
  // flex 容器沒有行盒:高度 = Tag 高度,wrapper `items-center` 直接對 Tag 的盒子置中(sm 3/3、md 3/3、lg 5/5)。
  // Select 的 tag 模式沒有這層 wrapper,一直是正的 —— 這層 wrapper 是 useOverflowCount 量寬用的,寬度量法不變
  //(flex 容器在 flex row 裡 shrink-0 的 max-content 寬 = 內容寬,跟區塊盒相同)。閘:`scripts/gates/browser/tag-field-vertical-inset.mjs`。
  return (
    <span ref={listRef} data-overflow-list={listId} data-overflow-circle={overflowShape === 'circle' ? '' : undefined} className="contents">
      {items.map((item, i) => (
        // 2026-05-14 I5 fix(per codex M31 verdict + user 抓到 avatar stack 堆疊方向不一致):
        // 加 z-index per-index — 前 item z 高(對齊 MultiPersonDisplay zIndex: visible.length - i
        // canonical + MUI AvatarGroup surplus pattern)。view + edit stack 堆疊方向統一。(來源:https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/AvatarGroup/AvatarGroup.js#L108-L147)
        // 2026-09-26:疊放順序改走 CSS 變數,裡面有東西拿到鍵盤焦點時整項升到最上層 —— 焦點框往外畫,不升的話
        // 左半圈會被前一項蓋住(同 avatar.tsx AVATAR_STACK_ITEM_CLASS 的理由;頭像堆疊只在 PeoplePicker 會重疊,一般 Tag 不重疊、升層無副作用)。
        // 這兩個值沒有上限,只在容器那一列裡比 —— 容器必掛 TAG_ROW_CONTAINER_CLASS(`isolate`,見檔頭)。
        <div key={item.value}
          // 只有一個時由它自己縮(字出省略號),不把同一格的箭頭推出去(BL-1356);後面有欄位內搜尋框的照量到的寬設上限
          className={cn(items.length === 1 && !getReserveEl ? 'min-w-0' : 'shrink-0', 'max-w-full flex z-[var(--overflow-tag-stack-z)] has-[:focus-visible]:z-[var(--overflow-tag-stack-z-focus)]', tagWrapperClassName)}
          style={{ ['--overflow-tag-stack-z' as string]: items.length - i, ['--overflow-tag-stack-z-focus' as string]: items.length + 1 }}>{renderTag(item, i)}</div>
      ))}
      {/* 「+N」恆在:有東西收進去時是可互動的指示器;沒有時是量尺(OVERFLOW_MEASURE_ATTR:絕對定位在容器左上、看不見、點不到、讀屏略過),
          數字是全部收起時的 N(useOverflowCount 量各個候選數字時會暫時改它的字、量完改回)—— 第一次決定就有真的東西可量。容器要是定位容器,量尺才待在被裁切的容器裡,
          不會撐出外層捲動範圍(Tag 區 / 欄位外框都是 relative)。 */}
      <div data-overflow-measure={overflow > 0 ? undefined : ''}
        className={cn('shrink-0 flex has-[:focus-visible]:z-[var(--overflow-tag-stack-z-focus)]',
          'data-[overflow-measure]:absolute data-[overflow-measure]:left-0 data-[overflow-measure]:top-0 data-[overflow-measure]:invisible data-[overflow-measure]:pointer-events-none',
          overflowWrapperClassName)}
        style={{ ['--overflow-tag-stack-z-focus' as string]: items.length + 1 }}>
        {overflow > 0 ? (
          <OverflowIndicator count={overflow} shape={overflowShape} size={size} onContentMouseDown={onOverflowMouseDown} contentId={overflowContentId}>
            {hiddenItems.map(item => (
              renderHiddenTag
                ? <React.Fragment key={item.value}>{renderHiddenTag(item, removeAction?.(item.value))}</React.Fragment>
                : <Tag key={item.value} size="sm" onRemove={removeAction?.(item.value)}>
                    {item.label}
                  </Tag>
            ))}
          </OverflowIndicator>
        ) : (
          <OverflowIndicatorMeasure count={items.length} shape={overflowShape} size={size} />
        )}
      </div>
    </span>
  )
}
