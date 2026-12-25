// @internal — Calendar 內部的事件詳情浮層(calendar.spec.md「事件詳情浮層」);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs findFeatureSiblings:檔頭 10 行含 @internal 的 `calendar-*.tsx` 不 re-export)。只給 Calendar 資料夾裡的檔用(calendar.tsx、詳情狀態 ./calendar-detail-state.ts、參數 ./calendar-props.tsx)。
import * as React from 'react'
import type { CategoricalColor } from '@/design-system/tokens/categorical-color'
import { Popover, PopoverAnchor, PopoverBody, PopoverContent, PopoverHeader, PopoverTitle } from '@/design-system/components/Popover/popover'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
import { Field, FieldGroup, FieldLabel } from '@/design-system/components/Field/field'
import { Switch } from '@/design-system/components/Switch/switch'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { dateSegmentSlotOptions } from '@/design-system/components/DatePicker/range-format'
import { Select, type SelectOption } from '@/design-system/components/Select/select'
import { useFieldContext, type FieldSize } from '@/design-system/components/Field/field-context'
import type { WeekStartsOn } from '@/design-system/lib/date-locale'
import { CALENDAR_EVENT_DETAIL_WIDTH_PX, calendarDetailLabelMaxPx, calendarFontOf, calendarTextRuler } from './calendar-geometry'
import { endChangePatch, parseEventDate, startChangePatch } from './calendar-layout'

/**
 * ── 消費的 SSOT ──
 * - components: [Popover(PopoverAnchor virtualRef / PopoverContent side="right" + align="start"(子選單擺法,popover.spec.md「禁止事項」用法 (2);
 *   sideOffset / collisionPadding / 碰撞翻面 = Popover 預設,tokens/elevation/overlay-geometry.ts)/ PopoverHeader closeAriaLabel + actions + PopoverTitle
 *   (事件名稱;浮層名稱經 PopoverTitle 自動接 aria-labelledby)/ PopoverBody),
 *   InlineEdit(各欄 renderRead / renderEdit / multiline / editable 閘;可改時「標題」也是一欄), Field + FieldLabel + FieldGroup(標籤在左、整組等寬、閱讀情境),
 *   Switch(全天:可改時直接切換;只能看時不畫這一欄【ALLDAY-VIEW(定)】), DatePicker(開始 / 結束各一個:檢視 mode="view"、編輯 showTime + defaultOpen;
 *   結束的日曆把開始日之前畫成不可選 disabledDate), Select(類別:display="tag" + clearable)]
 * - 寬:360(PopoverContent width = ./calendar-geometry.ts CALENDAR_EVENT_DETAIL_WIDTH_PX,popover.spec.md「寬度」的數字固定寬;calendar.spec.md「事件詳情浮層」寬【DT-WIDTH-360(定)】,2026-12-09 起;之前是 Popover 預設 288)
 * - tokens: --layout-space-loose(標題列下內距 = 標題 → 第一欄)/ --layout-space-tight(欄與欄)/ --font-body-lg-size(標題列按鈕佔位 = 16px 標題那一行)
 *   —— 都是事件詳情的客製(calendar.spec.md「事件詳情浮層」外殼 / 標題列 / 內距,2026-11-27 user 定;Popover / overlay-surface 通則不動);
 *   版面間距大檔由外殼內一層 data-layout-space="lg"(density.spec.md「局部覆蓋」)給,其餘(左右內距、底)照元件與 layoutSpace.css
 * - 資料: ./calendar-layout.ts(detailRangeOf / startChangePatch / endChangePatch / toggleAllDayPatch:開始 / 結束兩欄的值、改了一端另一端怎麼跟、
 *   全天 end 不含 ↔ 結束欄的日期含、全天切換)
 * - spec refs: calendar.spec.md「事件詳情浮層」(定位 / 外殼 / 標題列 / 內文欄位 / 位置 / 層次 / Esc / 點外面)、../Field/field.spec.md「閱讀情境」、
 *   ../InlineEdit/inline-edit.spec.md「editable 閘」(同一場景不混放純顯示與就地編輯;不能改的值用 editable={false})、
 *   ../../tokens/layoutSpace/layoutSpace.spec.md 規則 2(通則:標頭 → 第一個元素 tight;本元件客製 loose)/ 規則 4(hug 容器底,本元件 = tight)、
 *   ../../../ds-canonical/references/keyboard-model-canonical.md「Esc 一次只關最內層」、lib/overlay-focus-return.ts returnFocusToOpener
 */

// ── 公開型別(calendar.tsx 轉出;root barrel 只經 calendar.tsx)────────────────────────────────

/** 類別(calendar.spec.md「事件詳情浮層」內文欄位「類別」【COLORFIELD(定)】):產品給的清單,事件以 `categoryId` 指向其中一個 */
export interface CalendarCategory {
  /** 穩定的 id(與名稱分開;事件的 `categoryId` 存它) */
  id: string
  /** 顯示名稱(詳情的類別 Tag 上的字) */
  name: string
  /** 類別色(12 色相或 neutral);選了這個類別,事件的 `color` 一起換成它 */
  color: CategoricalColor
}

/**
 * 詳情交回的修改(`onEventChange(event, patch)` 的第二個參數):只帶這一次改到的欄位。
 * 時間一律是本地牆上時間字串("YYYY-MM-DD" / "YYYY-MM-DDTHH:mm";全天的 end 照舊「不含」);選了類別時 `categoryId` 與 `color` 一起給,
 * 清空類別時兩個一起給 `null`(= 這一筆沒有自己的類別與顏色,畫面回到來源的顏色 → blue)。用 `null` 不用 `undefined`:寫成 JSON 送後端時 `undefined` 整個欄位會不見,
 * 等於沒清。
 */
export interface CalendarEventPatch {
  title?: string
  start?: string
  end?: string
  allDay?: boolean
  location?: string
  description?: string
  categoryId?: string | null
  color?: CategoricalColor | null
}

/**
 * 內建詳情的欄位(calendar.spec.md「事件詳情浮層」內文欄位;`eventDetail.fields` 挑要哪幾個)。值 = 本元件既有的欄位名(`data-calendar-detail-field`):
 * `'title'` 標題(可改時才有)/ `'start'` 開始 / `'end'` 結束 / `'allDay'` 全天(可改時才有)/ `'location'` 地點 / `'description'` 說明 /
 * `'category'` 類別(有傳 `categories` 才有)。
 */
export type CalendarEventDetailField = 'title' | 'start' | 'end' | 'allDay' | 'location' | 'description' | 'category'

/** 預設 = 全部內建欄位(`eventDetail.fields` 沒傳時;順序 = 畫面上由上而下的順序,calendar.spec.md「事件詳情浮層」欄位順序) */
const CALENDAR_EVENT_DETAIL_FIELDS: readonly CalendarEventDetailField[] = ['title', 'start', 'end', 'allDay', 'location', 'description', 'category']

/** 事件方塊點了開什麼的第一種選項(calendar.spec.md「日期格與事件方塊:可點或唯讀」):內建詳情浮層 */
export interface CalendarEventDetail<E = unknown> {
  /** 詳情裡改了某一欄 → 交回這一筆與改到的欄位。必填(M23(f):沒有內建 fallback;事件資料是 consumer 的,calendar.spec.md「禁止事項」第 2 條) */
  onEventChange: (event: E, patch: CalendarEventPatch) => void
  /** 這一筆能不能改(預設全部可改;它或它的來源標了 `readOnly` 的一律不能改,不問這支);false = 詳情照開、每一欄只能看,空的欄位不列,也不畫「全天」(開始 / 結束兩欄已分得出全天;calendar.spec.md ALLDAY-VIEW(定)) */
  isEditable?: (event: E) => boolean
  /** 標題列右側操作位(〔操作〕〔分隔線〕〔×〕);刪除這類破壞性動作收進「⋯」選單(action-bar.spec.md「業務操作」)。只能看的那一筆照樣會問:不給「刪除」就回 null */
  actions?: (event: E) => React.ReactNode
  /**
   * 這一筆要顯示哪幾個內建欄位(2026-12-08 BL-353;calendar.spec.md「事件詳情浮層」挑欄位):回傳的清單只決定「有哪幾欄」,
   * 順序照規格固定(標題 → 開始 → 結束 → 全天 → 地點 → 說明 → 類別 → `renderExtra`);各欄自己的規則照舊(只能看時不列標題與全天、空的不列、
   * 沒傳 `categories` 沒有類別)。不傳或回 `undefined` = 全部內建欄位;回 `[]` = 一個內建欄位都不要(只剩 `renderExtra`)。
   * 每次打開詳情問一次,同一個月曆裡會議與任務可以不同(例:任務只留 `['title', 'description']`,截止日 / 負責人 / 狀態用 `renderExtra` 放;會議回 `undefined`)。
   */
  fields?: (event: E) => readonly CalendarEventDetailField[] | undefined
  /** 內建欄位下方的額外欄位(放在同一個 FieldGroup 裡,例:與會者、會議連結、任務的截止日與負責人);用 Field + 就地編輯組成,直接回 Field,好幾欄用 `<>…</>` 包(不包 div):排法與標籤欄寬跟著內建欄位,不用寫 */
  renderExtra?: (event: E) => React.ReactNode
  /** 類別清單;沒傳 = 不顯示「類別」欄【COLORFIELD(定)】 */
  categories?: readonly CalendarCategory[]
}

/** 詳情的字串(Calendar `labels` 的詳情那幾個鍵,./calendar-props.tsx `CalendarLabels` 繼承這一份;預設繁中,./calendar-props.tsx DEFAULT_LABELS) */
export interface CalendarEventDetailLabels {
  /** 事件詳情浮層右上角 × 的讀屏名稱(calendar.spec.md「A11y 預設」字串可覆寫「清單 / 詳情的關閉」;經 PopoverHeader `closeAriaLabel`) */
  detailClose: string
  /** 內文「標題」欄的標籤(可改時才有這一欄;看得見的字,也是讀屏念「編輯 {此字}」、編輯中輸入框的名稱)。事件名稱本身放在標題列 */
  detailTitle: string
  /** 詳情各欄的標籤(看得見的字,也是該欄的名稱;calendar.spec.md「事件詳情浮層」內文欄位)。開始 / 結束 = 2026-12-08 起訖拆成兩欄(BL-353;之前是一欄 `detailTime`「時間」) */
  detailStart: string
  detailEnd: string
  /** 「結束」改成比開始早時,結束欄下方的錯誤說明(2026-12-08 BL-353;留在編輯中、結束欄標錯,form-validation.spec.md「驗證分層」) */
  detailErrorEndBeforeStart: string
  detailAllDay: string
  detailLocation: string
  /** 地點空著時的佔位字(可編輯時) */
  detailLocationPlaceholder: string
  detailDescription: string
  /** 說明空著時的佔位字(可編輯時) */
  detailDescriptionPlaceholder: string
  /** 類別欄的標籤(`eventDetail.categories` 有傳才出現) */
  detailCategory: string
  /** 類別空著時的佔位字(可編輯時) */
  detailCategoryPlaceholder: string
}

// ── 錨點(calendar.spec.md「事件詳情浮層」位置)──────────────────────────────────────────────────

/** 交給 PopoverAnchor virtualRef 的錨點:Radix 只在物件換了才重算位置(popover.tsx PopoverAnchor 上方「換錨點 = 換一個包裝物件」),所以換錨點一律建新的 */
export interface CalendarDetailAnchor {
  getBoundingClientRect: () => DOMRect
  /** Popover 定位找捲動祖先用(虛擬錨點沒有自己的 DOM);lib/overlay-nesting.ts 以它認「這一層從哪一層開出來」(清單那一列 → 點詳情不關清單) */
  readonly contextElement: Element
}

/**
 * 錨點 = 被點的那個元素。`horizontalFrom` 有給(從清單打開)= 左右取清單浮層的外框、上下取那一列 ——
 * 詳情水平貼著清單外緣、垂直對齊那一列的上緣。元素不在了(事件被移走、清單列卸載)→ 回上一次量到的矩形,不回 0×0
 *(0×0 會被 hideWhenDetached 藏起來,浮層連同正在改的欄位一起消失)。
 */
export function createDetailAnchor(element: HTMLElement, horizontalFrom: HTMLElement | null): CalendarDetailAnchor {
  let last = element.getBoundingClientRect()
  return {
    contextElement: element,
    getBoundingClientRect() {
      if (!element.isConnected) return last
      const row = element.getBoundingClientRect()
      const frame = horizontalFrom?.isConnected ? horizontalFrom.getBoundingClientRect() : null
      last = frame ? new DOMRect(frame.left, row.top, frame.width, row.height) : row
      return last
    },
  }
}

// ── 詳情浮層 ─────────────────────────────────────────────────────────────────────────────

/** 一筆事件在詳情裡要用的欄位(Calendar 從當下的 events 依 id 取最新那一筆、正規化後交進來;本檔不存事件) */
export interface CalendarEventDetailEntry<E> {
  event: E & { title: string; location?: string; description?: string; categoryId?: string | null }
  allDay: boolean
  /** 開始 / 結束兩欄的值(calendar-layout.ts detailRangeOf:全天 = 日期、結束日含;Calendar 依 start / end 字面 memo,同一筆沒改就是同一個陣列) */
  range: [string, string]
}

interface CalendarEventDetailPopoverProps<E> {
  /** 開著時的那一筆;null = 關著 */
  entry: CalendarEventDetailEntry<E> | null
  anchor: CalendarDetailAnchor | null
  detail: CalendarEventDetail<E>
  labels: CalendarEventDetailLabels
  /** 開始 / 結束兩欄(DatePicker)的語系 = Calendar `eventDateFormat.locale`,沒傳 = Calendar 的 `locale` */
  locale: string
  /** 開始 / 結束編輯中日曆面的週起始日;undefined = DatePicker 從 `locale` 推(Calendar 只在日期段換了語系時傳,讓日曆面跟格陣同一個) */
  weekStartsOn?: WeekStartsOn
  /**
   * 開始 / 結束兩欄的寫法(DatePicker `formatOptions`;平常與編輯中同一份)—— Calendar 交進來的那一份:
   * 日期段 = Calendar `eventDateFormat.formatOptions` 的日期欄位,沒傳 = DatePicker 的預設日期寫法(兩位數月日);
   * 時間段 = 月格的 `eventTimeFormat`(同一個畫面同一種寫法);全天時只有日期段
   */
  readFormat: { timed: Intl.DateTimeFormatOptions; allDay: Intl.DateTimeFormatOptions }
  /** 開始 / 結束兩欄的日期段寫法(函式)= Calendar `eventDateFormat.format`,平常與編輯中都傳給 DatePicker `format`;undefined = 日期段照 readFormat(BL-095) */
  dateFormat?: (date: Date) => string
  onClose: () => void
  /**
   * 這一下「點外面」是不是「按下另一筆事件換詳情」的那一下(./calendar-detail-state.ts isSwitchPress):是 → 不關。
   * 按下那一刻詳情已先關、click 已打開那一筆;Radix 延到 click 才判的點外關閉會再關一次,這裡擋掉
   */
  isSwitchPress: (press: Event) => boolean
  onCloseAutoFocus: (event: Event) => void
  /** 這一欄改了:交回當下最新的那一筆 + 改到的欄位 */
  onChange: (patch: CalendarEventPatch) => void
  /** 切換全天(Calendar 從最新的那一筆算 patch 並記住原時間;calendar-layout.ts toggleAllDayPatch) */
  onToggleAllDay: (nextAllDay: boolean) => void
}

export function CalendarEventDetailPopover<E>({
  entry, anchor, detail, labels, locale, weekStartsOn, readFormat, dateFormat, onClose, isSwitchPress, onCloseAutoFocus, onChange, onToggleAllDay,
}: CalendarEventDetailPopoverProps<E>) {
  // 錨點每次換成新物件(Radix 才重算位置);ref 的 current 讀當下那一個
  const anchorRef = React.useRef<CalendarDetailAnchor | null>(anchor)
  if (anchor) anchorRef.current = anchor
  const open = entry !== null && anchor !== null
  // 關閉時內容照最後那一筆畫到收起動畫結束(Radix Presence 等動畫才卸載;卸載前仍在編輯的欄位照 InlineEdit 卸載提交)
  const lastEntryRef = React.useRef(entry)
  if (entry) lastEntryRef.current = entry
  const shown = entry ?? lastEntryRef.current
  return (
    <Popover open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <PopoverAnchor virtualRef={anchorRef as React.RefObject<CalendarDetailAnchor>} />
      {shown && (
        <PopoverContent
          data-calendar-event-detail={String((shown.event as { id?: unknown }).id ?? '')}
          // DS 子選單擺法(calendar.spec.md「事件詳情浮層」位置【DT-DIRECTION(定)】→ popover.spec.md「禁止事項」用法 (2)):
          // 開在被點那一項的右側、上緣對齊;格陣與清單同一條,不依它在星期的哪一半換邊。sideOffset / collisionPadding 用 Popover 預設
          //(tokens/elevation/overlay-geometry.ts OVERLAY_SIDE_OFFSET / OVERLAY_COLLISION_PADDING,= DropdownMenuSubContent 的 sideOffset);
          // 右邊放不下由 Popover 的碰撞翻面(avoidCollisions 預設開,與 SelectMenu / DropdownMenu 同一套)翻到左側 —— 本檔不寫自己的方向邏輯
          side="right"
          align="start"
          // 寬 = 360【DT-WIDTH-360(定)】(calendar.spec.md「事件詳情浮層」寬;值、user 原話與沿革住 calendar-geometry.ts CALENDAR_EVENT_DETAIL_WIDTH_PX)
          width={CALENDAR_EVENT_DETAIL_WIDTH_PX}
          onCloseAutoFocus={onCloseAutoFocus}
          // 按下另一筆事件換詳情:按下那一刻已先關、click 已打開那一筆,延到 click 才判的點外關閉不再關它(isSwitchPress,升版回歸)
          onPointerDownOutside={(e) => { if (isSwitchPress(e.detail.originalEvent)) e.preventDefault() }}
        >
          {/* 事件詳情的客製(calendar.spec.md「事件詳情浮層」外殼 / 標題列;只寫在本元件,不改 Popover / overlay-surface 通則 ——
              user 2026-11-27「…如果要客製化的部分是很niche的，其實用不著推回主幹吧？」):
              版面間距大檔只動 layout-space 一軸,控制項大小照舊(density.spec.md「Canonical 情境 3 — 局部覆蓋」<div data-layout-space="lg">;
              不寫在 PopoverContent 上 —— 浮層內容根元素只准鎖 md,scripts/gates/browser/overlay-density-lock-invariant.mjs L2)。
              這一層要把 flex-col / min-h-0 往下傳,內文才捲得動(M25 整鏈 forward:PopoverContent flex-col overflow-hidden → 這層 → PopoverBody flex-1 min-h-0)。 */}
          <div data-layout-space="lg" className="flex flex-col flex-1 min-h-0">
            {/* 標題列:一般浮層的樣子 —— 標準 PopoverHeader(內建 ×)+ PopoverTitle 放事件名稱,一律如此(可改 / 只能看都一樣)【DT-TITLE(定)】。
                浮層的名字經 PopoverTitle 自動接 aria-labelledby = 事件名稱;內文「標題」欄提交後才換。
                標題列右側 = eventDetail.actions(沒有「儲存」鈕、沒有 footer —— 每一欄自己提交)。
                客製(calendar.spec.md「事件詳情浮層」標題列):不畫底線(border-b-0,先例 calendar-more-list.tsx「+N」清單、agent-panel.tsx 決策卡);
                標題 16px = text-body-lg(同 Dialog / Sheet 標題,user 2026-11-27「1. 照你建議」);右側按鈕佔位 = 標題那一行的高 24
                (overlay-chrome-sizing.spec.md「slot = 標題那一行的高」;= Dialog 標題列 slot,overlay-surface.tsx CHROME_UNBOUNDED_SLOT 的預設
                calc(--font-body-lg-size × 1.5))→ ⋮ / × 中線 = 標題中線。標題字底 → 第一欄頂 = loose,只由標題列的下內距給(內文頂 0;
                同「+N」清單「只由標題列的下內距給」的寫法)。 */}
            {/* @layout-space-magic-ok: 標題列下內距 loose(通則 tight)= 事件詳情客製,user 2026-11-27「詳情感覺可以照你建議」(標題 → 第一欄 = loose,calendar.spec.md「事件詳情浮層」標題列) */}
            <PopoverHeader className="border-b-0 pb-[var(--layout-space-loose)] [--surface-chrome-slot-h:calc(var(--font-body-lg-size)*1.5)]" closeAriaLabel={labels.detailClose} actions={detail.actions?.(shown.event)}>
              <PopoverTitle className="text-body-lg">{shown.event.title}</PopoverTitle>
            </PopoverHeader>
            {/* 內文:PopoverBody(左右 loose、hug → 底由容器自判 = tight;layoutSpace.spec.md 規則 4)。頂 0:標題 → 第一欄的 loose 由標題列下內距一個主人給 */}
            {/* @layout-space-magic-ok: 內文頂 0(通則 tight)—— 標題列已無底線,這一段只由標題列下內距給(同 calendar-more-list.tsx「+N」清單 pt-0) */}
            <PopoverBody className="pt-0">
              <DetailFields entry={shown} detail={detail} labels={labels} locale={locale} weekStartsOn={weekStartsOn} readFormat={readFormat} dateFormat={dateFormat} onChange={onChange} onToggleAllDay={onToggleAllDay} />
            </PopoverBody>
          </div>
        </PopoverContent>
      )}
    </Popover>
  )
}

const isEditableOf = <E,>(detail: CalendarEventDetail<E>, entry: CalendarEventDetailEntry<E>) => detail.isEditable?.(entry.event) ?? true

/**
 * 這個語言、這個時制最寬的一串「日期 時間」有多寬(px):內建的日期寫法,一天每個整點各寫一次(上午 / 下午不一樣寬),
 * 數字換成這個字型裡最寬的那一個 —— 選到哪一天、幾點幾分都不會更寬,不用逐日逐分量。
 */
function widestDateTimePx(element: Element, locale: string, timed: Intl.DateTimeFormatOptions): number {
  const width = calendarTextRuler(calendarFontOf(element))
  const digit = [...'0123456789'].reduce((widest, next) => (width(next) > width(widest) ? next : widest))
  const formatter = new Intl.DateTimeFormat(locale, dateSegmentSlotOptions(timed))
  return Math.max(...Array.from({ length: 24 }, (_, hour) => width(formatter.format(new Date(2026, 11, 22, hour, 22)).replace(/\d/g, digit))))
}

/**
 * 內文欄位(calendar.spec.md「事件詳情浮層」內文欄位):**標籤在左**【FIELD-HORIZONTAL(定)】,包在一個 FieldGroup 裡 ——
 * 方向與標籤欄寬都由這一組往下帶(../Field/field-group.spec.md),產品的 `renderExtra` 不用寫;
 * 組裡有就地編輯 = 閱讀情境(../Field/field.spec.md「閱讀情境」:標籤次要色、同組同高,自動生效,本檔不另寫)。
 * 每一欄都是 Field;可改的值走 InlineEdit、不能改的值 InlineEdit editable={false}(不混放純顯示,inline-edit.spec.md「editable 閘」);
 * 「全天」是自己一個 Field、Switch 直接切換【Q5(定)】,只能看時不畫【ALLDAY-VIEW(定)】。可改時第一欄是「標題」,只能看時不列【DT-TITLE(定)】。
 * 只能看時空欄位不列【AI 推導】。有哪幾欄另由產品的 `eventDetail.fields(event)` 挑(BL-353;順序不變,`renderExtra` 恆在最後、同一個 FieldGroup)。
 */
/**
 * 把編輯中的錯誤說明交給外層 Field 的錯誤區畫(同 LinkInput 的 `registerControlError`:畫法同 `<FieldError>`、id = Field 的 errorId,
 * DatePicker `error` 時 `aria-errormessage` 接它);離開編輯(提交 / Esc / 點外面)= 這個元件卸載 = 收回,檢視態不留錯誤。
 */
function FieldErrorReport({ message }: { message: string | null }) {
  const register = useFieldContext()?.registerControlError
  React.useEffect(() => {
    if (!register || message == null) return
    register(message)
    return () => register(null)
  }, [register, message])
  return null
}

function DetailFields<E>({ entry, detail, labels, locale, weekStartsOn, readFormat, dateFormat, onChange, onToggleAllDay }: Omit<CalendarEventDetailPopoverProps<E>, 'anchor' | 'onClose' | 'isSwitchPress' | 'onCloseAutoFocus'> & { entry: CalendarEventDetailEntry<E> }) {
  const editable = isEditableOf(detail, entry)
  const { event, allDay, range } = entry
  const showTime = !allDay
  // 產品挑的內建欄位(每次打開問一次;沒傳 = 全部)。只決定有沒有,不決定順序(順序照規格固定,同一個月曆裡會議與任務的欄位不會換位置)
  const picked = new Set<CalendarEventDetailField>(detail.fields?.(entry.event) ?? CALENDAR_EVENT_DETAIL_FIELDS)
  const categories = detail.categories
  const category = categories?.find((c) => c.id === event.categoryId)
  const categoryOptions = React.useMemo(
    () => (categories ?? []).map((c) => ({ value: c.id, label: c.name, tagVariant: c.color })),
    [categories],
  )
  // 開始 / 結束兩欄共用的寫法(DATE-TIME(定)2026-11-26:看和改同一份 —— 日期兩位數月日、時間同月格的 eventTimeFormat)
  const formatOptions = showTime ? readFormat.timed : readFormat.allDay
  // 標籤欄跟著最長的標籤,最寬到「編輯中的日期加時間不被切」為止;畫出來之前量好,打開時不跳
  const groupRef = React.useRef<HTMLDivElement | null>(null)
  const [labelMax, setLabelMax] = React.useState(0)
  React.useLayoutEffect(() => {
    if (groupRef.current) setLabelMax(calendarDetailLabelMaxPx(widestDateTimePx(groupRef.current, locale, readFormat.timed)))
  }, [locale, readFormat])
  // 開始那一天(本地 00:00;結束欄 disabledDate 比的是日曆日)—— 只取日期那一段,與事件資料同一支解析(calendar-layout.ts parseEventDate)
  const startDay = parseEventDate(range[0].slice(0, 10))
  // 起訖拆成兩欄(2026-12-08 BL-353,user「popover內我覺得好像可以把起訖拆開」):開始、結束各自一個 Field,各自就地改一端 ——
  // 一個 Field 只有一個控件(../Field/field.spec.md「結構」control slot、FieldContext 單一 id;M4 一組控件不共用 fieldCtx.id),
  // DatePicker.Range 沒有上下兩列的排法,所以不是「一個 Field 兩列」。另一端怎麼跟:calendar-layout.ts startChangePatch / endChangePatch。
  const endpoint = (which: 'start' | 'end') => {
    const label = which === 'start' ? labels.detailStart : labels.detailEnd
    return (
      <Field data-calendar-detail-field={which}>
        <FieldLabel>{label}</FieldLabel>
        <InlineEdit<string>
          value={which === 'start' ? range[0] : range[1]}
          label={label}
          editable={editable}
          // 改開始 = 整筆移過去、長度不變;改結束 = 只改結束。全天的結束日「含」→ end「不含」在 calendar-layout.ts 換算。
          // 早於開始:編輯中按「確定」不提交、留在編輯中標錯(下方 renderEdit);仍帶著它離開(點外面)= InlineEdit 照常結算,這裡不交回
          // (inline-edit.spec.md「驗證」:在 onCommit 做值檢查,reject 時可不呼叫真正的資料更新)
          onCommit={(next) => {
            const patch = which === 'start' ? startChangePatch(range, allDay, next) : endChangePatch(range, allDay, next)
            if (patch) onChange(patch)
          }}
          // 平常:一端一行,DatePicker 的檢視(寫法 = Calendar 交進來的 readFormat;全天只有日期、有時段寫到幾點 —— 分得出全天,ALLDAY-VIEW(定))
          renderRead={(value) => (
            <DatePicker mode="view" value={value} showTime={showTime} locale={locale} formatOptions={formatOptions} format={dateFormat} />
          )}
          // 編輯:一個 DatePicker,有時段時加 showTime(date-picker.spec.md「何時不用」;showTime 預設要按「確定」才交回)。
          // defaultOpen:點一下進編輯就開日曆、焦點在日曆裡(同類別欄的 Select defaultOpen、DataTable 日期格)。
          // 結束欄的日曆:開始日之前畫成不可選(同 DatePicker.Range「選結束日時早於開始日不可選」,date-picker.spec.md showTime 行為「Range cell disable」)。
          // 同一天選了比開始早的時刻(DatePicker 沒有停用時刻的參數):不提交、留在編輯中,結束欄紅框 + 一句說明
          // (inline-edit.spec.md「驗證」:經 renderEdit 傳帶 error 的 Field 控件;form-validation.spec.md:業務驗證經 error 呈現、紅框之外必有文字訊息)
          renderEdit={(p) => {
            const endBeforeStart = (value: string) => which === 'end' && endChangePatch(range, allDay, value) === null
            const invalid = endBeforeStart(p.value)
            return (
              <>
                <DatePicker
                  defaultOpen
                  size={p.size}
                  value={p.value}
                  error={invalid}
                  showTime={showTime}
                  locale={locale}
                  weekStartsOn={weekStartsOn}
                  formatOptions={formatOptions}
                  format={dateFormat}
                  disabledDate={which === 'end' ? (date) => date < startDay : undefined}
                  aria-label={label}
                  onChange={(next) => {
                    if (!next) return
                    p.onChange(next)
                    if (!endBeforeStart(next)) p.commit()
                  }}
                />
                <FieldErrorReport message={invalid ? labels.detailErrorEndBeforeStart : null} />
              </>
            )
          }}
        />
      </Field>
    )
  }
  return (
    // 欄與欄 = tight(事件詳情客製,不是 FieldGroup 通則的例外;通則一律 loose,field-group.spec.md「欄位垂直間距」)—— 152 決策頁第 3 題
    // user 提法(逐字節錄,問句)「…field之間的間距是 tight,其他間距都按照規範…針對這種情境客製化成這樣,如何？」;user 2026-11-28(逐字節錄)
    //「…行事曆詳情確實是我確認也覺得沒問題的…」(calendar.spec.md「事件詳情浮層」外殼)。
    // @layout-space-magic-ok: FieldGroup 欄距 tight(通則 loose)= 事件詳情客製,依據見上三行與 calendar.spec.md「事件詳情浮層」
    <FieldGroup ref={groupRef} orientation="horizontal" labelWidth={`fit-content(${labelMax}px)`} className="gap-[var(--layout-space-tight)]">
      {/* 標題:可改時才列,第一欄(Field + InlineEdit,與其他欄同一套);只能看時不列 —— 事件名稱已在標題列(同「全天」只能看時不畫的邏輯)【DT-TITLE(定)】。
          清空後提交 = 還原原值(不交回空標題) */}
      {editable && picked.has('title') && (
        <Field data-calendar-detail-field="title">
          <FieldLabel>{labels.detailTitle}</FieldLabel>
          <InlineEdit value={event.title} label={labels.detailTitle} onCommit={(next) => { if (next.trim() !== '') onChange({ title: next }) }} />
        </Field>
      )}
      {picked.has('start') && endpoint('start')}
      {picked.has('end') && endpoint('end')}
      {/* 只能看時不畫這一欄【ALLDAY-VIEW(定)】:開始 / 結束的寫法已分得出全天(全天只寫日期、有時段寫到幾點),整欄不渲染 = 讀屏與 Tab 順序跟著少一欄 */}
      {editable && picked.has('allDay') && (
        <Field data-calendar-detail-field="allDay">
          <FieldLabel>{labels.detailAllDay}</FieldLabel>
          {/* 直接切換(就地編輯沒有給布林值的編輯態;同 DataTable 布林欄 data-table.spec.md「Inline Edit — per-column opt-in」boolean 列) */}
          <Switch checked={allDay} onCheckedChange={onToggleAllDay} />
        </Field>
      )}
      {picked.has('location') && (editable || !!event.location) && (
        <Field data-calendar-detail-field="location">
          <FieldLabel>{labels.detailLocation}</FieldLabel>
          <InlineEdit value={event.location ?? ''} label={labels.detailLocation} placeholder={labels.detailLocationPlaceholder} editable={editable} onCommit={(next) => onChange({ location: next })} />
        </Field>
      )}
      {picked.has('description') && (editable || !!event.description) && (
        <Field data-calendar-detail-field="description">
          <FieldLabel>{labels.detailDescription}</FieldLabel>
          <InlineEdit multiline value={event.description ?? ''} label={labels.detailDescription} placeholder={labels.detailDescriptionPlaceholder} editable={editable} onCommit={(next) => onChange({ description: next })} />
        </Field>
      )}
      {picked.has('category') && categories && (editable || !!category) && (
        <Field data-calendar-detail-field="category">
          <FieldLabel>{labels.detailCategory}</FieldLabel>
          <InlineEdit<string>
            value={category?.id ?? ''}
            label={labels.detailCategory}
            placeholder={labels.detailCategoryPlaceholder}
            editable={editable}
            // 選了類別 → categoryId 與 color 一起交回(月格畫的是 event.color,兩者同一下換;AI 推導);
            // 清空 → 兩個一起交回 null(顏色回到來源 → blue)【COLOR-CLEAR(定),user 2026-12-22】
            onCommit={(id) => {
              const next = categories.find((c) => c.id === id)
              onChange({ categoryId: next?.id ?? null, color: next?.color ?? null })
            }}
            // 有值:類別 Tag(Select 的檢視,inline-edit.tsx「格式化 read 鐵律」);沒值:InlineEdit 自己的佔位字
            renderRead={category ? (value) => <SelectView value={value} options={categoryOptions} /> : undefined}
            renderEdit={(p) => (
              <SelectEdit size={p.size} value={p.value} options={categoryOptions} label={labels.detailCategory}
                onChange={(next) => { p.onChange(next); p.commit() }} />
            )}
          />
        </Field>
      )}
      {detail.renderExtra?.(event)}
    </FieldGroup>
  )
}

function SelectView({ value, options }: { value: string; options: SelectOption[] }) {
  return <Select mode="view" display="tag" value={value} options={options} />
}

function SelectEdit({ size, value, options, label, onChange }: { size: FieldSize; value: string; options: SelectOption[]; label: string; onChange: (next: string) => void }) {
  // clearable:可以清空(何時出現 ×、清完收起、讀屏名稱 = 全欄位家族同一條,../Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」二)
  return <Select defaultOpen clearable display="tag" size={size} value={value} options={options} aria-label={label} onChange={(next) => onChange(next as string)} />
}
