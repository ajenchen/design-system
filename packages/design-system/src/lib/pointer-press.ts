/**
 * @internal — 「按下指標時,焦點該不該動」的共用判準(2026-09-30)。
 *
 * 同一件事的宿主:容器上掛 mousedown / click,按在容器裡「沒有自己行為的地方」時由容器接手 ——
 *   - Field 家族可打字欄位的外框(`components/Field/field-wrapper.tsx` `focusFieldInputFromChrome`):點外框 = 點輸入處
 *   - LinkInput 連結狀態的外框(`components/LinkInput/link-input.tsx`):點外框 = 按鉛筆進入編輯
 *   - cmdk 選單(`components/Command/command.tsx` Command 根):點選項 / 清單 / 訊息列,DOM 焦點留在控制這份清單的 combobox
 *   - 觸發欄位內有搜尋框的 Select / Combobox 觸發區(`keepFocusOnPointerPress`):搜尋框握著焦點時,按 Tag ×、一鍵清空 ×、
 *     欄位空白處都不把焦點搬走;Combobox「+N」浮出清單(另一個 portal)由它自己掛同一支(OverflowIndicator `onContentMouseDown`);
 *     可打字 DatePicker 的觸發欄位(2026-12-09 dptype):輸入框握著焦點時按日曆圖示、空白處、清除 × 都不讓輸入框失焦
 *   - AgentPanel 輸入盒(`components/AgentPanel/agent-panel.tsx` AgentPromptInput 外框 + 附件「+N」浮出清單,2026-10-01 待辦總帳 OE30):
 *     textarea 握著焦點時,按附件 ×、+、送出、停止,焦點與正在打的字都留在輸入盒(同一個複合輸入控件的零件)
 *   - DataTable 連結格(`components/DataTable/data-table.tsx` `clickIsForCellContent`):點格進編輯,點在格裡自有行為的東西上
 *     (網址文字 = 連結)照原生、不進編輯(`components/DataTable/data-table.spec.md`「Navigate-valued cell 通用類別」第 1 條「點的規則」)
 *   - AgentPanel 決策卡選項卡(`components/AgentPanel/agent-panel.tsx` `pressOptionCard`,2026-11-03):點卡 = 點控件一次 ——
 *     控件與 SelectionItem 的 `<label for>` 照原生、「其他」輸入格外框歸輸入格,其餘由卡轉給控件
 *     (`components/AgentPanel/agent-decision-card.spec.md`「整卡可點」)
 * 用 mousedown 擋預設、不等 click:click 之前焦點早已被瀏覽器搬走(blur → focus 閃一下)。
 * 世界級同一手法:rc-select 清單 `onMouseDown` → `event.preventDefault()`
 * (https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/OptionList.tsx#L79-L81)、
 * 選取區按在輸入框以外的地方同樣擋預設
 * (https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/SelectInput/index.tsx#L182-L209);
 * MUI Autocomplete 根元素 `handleMouseDown` 按在輸入框以外就擋預設
 * (https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1316-L1329)。
 * 2026-09-30 之前這份清單住 field-wrapper.tsx(`FIELD_CHROME_OWN_TARGET`,只有 Field 與 LinkInput 用);選單要用同一份,搬來這裡,不另寫第二份。
 *
 * 另一個同族判準 `pressLandedInDom`(2026-11-26,workspace F 組 F1):容器的 click「只認 DOM 上真的落在容器裡的那一下」——
 * portal 浮層(頭像名片、「+N」浮出清單)上的點擊照元件樹冒上來,不算點容器。宿主:
 *   - DataTable 儲存格(`components/DataTable/data-table.tsx` `onEditableCellClick` / `onSpreadsheetCellClick`):點名片的按鈕不進編輯、不搬格游標
 *   - Calendar 月檢視日期格(`components/Calendar/calendar-month-grid.tsx`):點「+N」清單不新增
 *   - SelectMenu 觸發欄位的開關(`components/SelectMenu/select-menu.tsx` `handleTriggerClick`):點名片 / 「+N」卡片不開關選單
 *   - 其餘欄位(2026-12-24):可打字欄位的外框(`focusFieldInputFromChrome`)、DatePicker 單日與區間、TimePicker 的觸發欄位 ——
 *     欄位自己跳出的提示(放不下的全文、動作鈕的名稱)、`endSlot` 裡的選單與彈出框也畫在 body,點它們不搬焦點、不開關浮層;欄位標籤同一條(`field.tsx` `focusLabelledControl`,手上只有原生節點,直接判包含)
 *   - TreeView 列(`components/TreeView/tree-view.tsx` `handleRowClick` + 拖曳的按下,2026-12-04):列上 ⋯ 選單裡的點擊不選列、不搶焦點、不起拖曳
 *   - DataTable 可排序的表頭、SidebarMenuButton、BreadcrumbLink(2026-12-25):名稱放不下時的全文提示畫在 body,點它不排序、不執行那一項、不換頁
 *
 * 第四個同族判準 `createDragReleaseGuard`(2026-12-25):拖過之後放開的那一下 click 不算點擊。宿主:DataTable 表頭排序區(拖欄)、TreeView(拖列)。
 *
 * 第三個同族判準 `fieldClickToggles`(2026-12-09,dptype):欄位類浮層開著時,點觸發欄位 = 收起,還是只開不關。
 * 規則只住 `components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」。
 */

/** click 事件裡 `pressLandedInDom` 用得到的部分(React 合成事件符合;原生事件的 `currentTarget` 型別是 `EventTarget | null`,不符合)。 */
export interface DomPressEvent {
  readonly target: EventTarget | null
  readonly currentTarget: Node
}

/**
 * 這一下點擊是否**在 DOM 上**落在掛事件的容器(`currentTarget`)裡。
 * React 的合成事件照元件樹冒泡、不照 DOM:React 文件 `createPortal` 注意事項原文
 * 「Events from portals propagate according to the React tree rather than the DOM tree. For example, if you click inside a portal,
 * and the portal is wrapped in `<div onClick>`, that `onClick` handler will fire.」
 * (<https://react.dev/reference/react-dom/createPortal>;釘版 <https://github.com/reactjs/react.dev/blob/75ef18a9172e4c100b5d5650ae14c395c5c8ef42/src/content/reference/react-dom/createPortal.md#L61>)。
 * 所以掛在容器上的 click,也會收到「畫在 body 的另一層、但元件樹上是容器子孫」的點擊(Avatar 的名片、「+N」浮出清單)——
 * 那不是點容器。容器的「點一下 = 做某件事」一律先過這一關;不擋事件(照常往上冒,浮層自己的按鈕照常動作)。
 */
export function pressLandedInDom(event: DomPressEvent): boolean {
  return event.target instanceof Node && event.currentTarget.contains(event.target)
}

/**
 * 這一下點擊落在容器裡**另有自己動作**的子元素上(`selector` 比對;容器本身不算)—— 容器的「點一下 = 做某件事」用它略過,
 * 取代在子元素的 onClick 上 `stopPropagation()`(2026-12-03 BL-214 (B),下游回報 ws-1203-2)。
 * 為什麼不擋冒泡:`@radix-ui/react-popover` 1.3.1 起非 modal 浮層「按下外面」要等到 click 冒泡到 document 才決定關不關
 * (`@radix-ui/react-dismissable-layer` 1.2.1 `deferPointerDownOutside`:「wait for the interaction's click event before dispatching,
 * allowing third-party code to stop propagation of later events and cancel dismissal」)—— 子元素擋掉冒泡 = 叫別人開著的浮層不要關。
 * DS 擋冒泡原本只是不讓容器接到(例:點月曆事件不變成在這天新增),不是要留住別的浮層,所以改由容器自己判。
 * 宿主:Calendar 月格 / 時間格 / 全天列(`components/Calendar/calendar-grid-helpers.ts` `CALENDAR_OWN_CLICK`);
 * 2026-12-04 同族全修(BL-214,M10):觸發欄位的開關(`FIELD_TRIGGER_OWN_CLICK`:SelectMenu / DatePicker)、FileItem 整列、
 * TreeView 列(展開箭頭)、AgentPanel 對話紀錄列、DataTable 選取格 / 表頭全選格 / 巢狀列箭頭所在的格。
 * 全 DS 的 click 一律不擋冒泡;僅有的例外(鍵盤、拖曳 / 長按後吞掉的那一下、同原生 disabled 的鈕)與理由逐檔列在
 * 閘 `scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs` 的 ALLOWED_STOPS,新增一處擋冒泡就紅。
 */
export function pressLandedOnInner(event: DomPressEvent, selector: string): boolean {
  if (!(event.target instanceof Element)) return false
  const hit = event.target.closest(selector)
  return hit !== null && hit !== event.currentTarget && event.currentTarget.contains(hit)
}

/**
 * 整列可點的列裡另有自己動作的控件:按鈕、連結、開關、勾選框、欄位(可編輯、唯讀、停用的都連外框一起算)、可打分的評分、滑桿(連軌道一起算:點軌道時落點
 * 不在 `role="slider"` 那顆把手上)、停用或載入中的控件(點了什麼都不做,也不算點這一列)。列用 `pressLandedOnInner` 略過落在它們上面的點擊;看的是「點到什麼」,不是「點在列尾那一格裡」——
 * 列尾只給人看的東西(筆數、時間、標記)與鈕之間的空隙照樣是點這一列(patterns/element-anatomy/item-anatomy.spec.md「suffix 可以塞什麼」)。
 * 宿主:FileItem 整列、TreeView 的列尾、SortableList 可點的列。Calendar 的格子不用這份:它要略過的是事件、日期鈕、「+N」(`CALENDAR_OWN_CLICK`)。
 */
export const ROW_OWN_CLICK =
  'button, a[href], input, textarea, select, label, [role="button"], [role="link"], [role="switch"], [role="checkbox"], [role="combobox"], [role="slider"], [data-orientation]:has([role="slider"]), [contenteditable="true"], [data-field-mode="edit"], [data-field-mode="readonly"], [data-field-mode="disabled"], [aria-disabled="true"], [aria-busy="true"]'

/**
 * 列尾那一格蓋在列上、自己不接指標時(側欄:空隙與只給人看的字要點到底下的列),讓 `ROW_OWN_CLICK` 的控件整顆接回指標的 class。
 * 名單 = `ROW_OWN_CLICK` 加 `[tabindex]`(產品自己做的可聚焦元素);Tailwind 要看得到整串字,所以寫成字面,兩份不同就紅
 *(scripts/tests/test-roving-list-keyboard.mjs)。
 */
export const ROW_OWN_CLICK_TAKES_POINTER =
  '[&_:is(button,a[href],input,textarea,select,label,[role=button],[role=link],[role=switch],[role=checkbox],[role=combobox],[role=slider],[data-orientation]:has([role=slider]),[contenteditable=true],[data-field-mode=edit],[data-field-mode=readonly],[data-field-mode=disabled],[aria-disabled=true],[aria-busy=true],[tabindex])]:pointer-events-auto'

/**
 * 拖過之後(放下,或按 Esc 取消後才放開)的那一下 click 不算點擊(ds-canonical/references/drag-canonical.md「共同 invariant」第 8 點)。
 * 拖曳套件只擋結束後 50ms 內的 click,過了才放開,瀏覽器照樣算成點一下。旗標由下一次按下清掉、不靠計時器;鍵盤與讀屏合成的 click(detail 0)放行。
 */
export function createDragReleaseGuard() {
  let dragged = false
  return {
    dragStarted: () => { dragged = true },
    pressed: () => { dragged = false },
    isRelease: (event: { readonly detail: number }) => dragged && event.detail !== 0,
  }
}

/**
 * 觸發欄位(Radix `PopoverTrigger asChild`)裡另有自己動作的零件:Tag 與頭像的移除 ×(`data-collection-remove`)、一鍵清空 ×
 * (`data-field-clear`,`components/Field/field-clear-button.tsx`)。
 * 觸發欄位的 click 落在它們上面時不開關浮層(`preventDefault`:Radix 組合 handler 時,consumer 先跑、`defaultPrevented` 就不跑自己的開關),
 * 取代零件上的 stopPropagation(2026-12-04 BL-214 同族)。刻意不用泛用的 `button`:清單只收原本擋冒泡的那幾種零件,欄位裡其他按鈕維持原本的行為。
 * 2026-12-09(dptype)前還收 Combobox 欄位內搜尋框(`data-field-own-click`,點了一律只開);現在點它跟點欄位其他地方同一條 `fieldClickToggles`
 * (框裡有字只開、沒字切換),不再是另有動作的零件。
 */
export const FIELD_TRIGGER_OWN_CLICK = '[data-collection-remove], [data-field-clear]'

/** `fieldClickToggles` 要知道的三件事。 */
export interface FieldClickShape {
  /** 字打在欄位裡(Select `searchable`、Combobox / PeoplePicker `searchIn='trigger'`、DatePicker `typeable`) */
  readonly typeable: boolean
  /** 挑一項之後浮層自己收起(單選、單日、日期加時間、要按確定的也算 —— 按了確定才算挑完) */
  readonly closesOnPick: boolean
  /** 此刻欄位裡有沒有打的字(不論能不能解析、有沒有選中值) */
  readonly hasTypedText: boolean
}

/**
 * 欄位類浮層**開著**時,指標點在觸發欄位上(打字區、空白、已選項目、後綴圖示 —— 欄位裡另有動作的零件除外,見 `FIELD_TRIGGER_OWN_CLICK`)
 * 要不要收起。回傳 `true` = 切換(收起),`false` = 只開不關。關著時點一律打開,不經這裡。
 * - 不能打字 → 切換(Select / Combobox 不可搜尋與浮層內搜尋、DatePicker 不可打字、TimePicker:Radix `PopoverTrigger` 原樣)
 * - 能打字、挑完會自己收起 → 只開不關
 * - 能打字、挑完不收起(多選)→ 框裡有字只開不關,沒字切換
 * 日期區間不走這裡:欄位是兩顆端點鈕,點哪一端 = 開那一端(`components/DatePicker/date-picker.spec.md`「Active-end 機制」),開著不關。
 * 規則與 user 原話:`components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」;
 * 呼叫端:`components/SelectMenu/select-menu.tsx` `handleTriggerClick`(Select / Combobox / PeoplePicker)、`components/DatePicker/date-picker.tsx` 單日觸發欄位。
 */
export function fieldClickToggles({ typeable, closesOnPick, hasTypedText }: FieldClickShape): boolean {
  if (!typeable) return true
  if (closesOnPick) return false
  return !hasTypedText
}

/**
 * 容器裡本身可操作、照它自己行為走的東西:按它不擋預設(按鈕照常聚焦與啟動 / 輸入框放插入點、拖曳選字 / 連結照常)。
 * **刻意不含 `[tabindex]`**:cmdk 的清單殼(`tabIndex -1`)、選項裡的名片頭像(`tabIndex -1`)都算「按在選項上」,不是另一個控件。
 */
const POINTER_OWN_TARGET =
  'button, a[href], input, textarea, select, [role="button"], [role="link"], [contenteditable="true"]'

/** 會自己放插入點 / 拖曳選字 / 展開原生選單的東西:不論誰握著焦點,按它一律照原生。 */
const POINTER_TEXT_ENTRY_TARGET = 'input, textarea, select, [contenteditable="true"]'

/** 按下的目標是否落在容器裡「自有行為」的東西上(容器自己不算)。 */
export function isOwnPointerTarget(container: Element, target: Element): boolean {
  const own = target.closest(POINTER_OWN_TARGET)
  return !!own && own !== container && container.contains(own)
}

/** mousedown 事件裡本判準用得到的部分(React 合成事件與原生事件都符合)。 */
export interface PointerPressEvent {
  readonly button: number
  readonly defaultPrevented: boolean
  readonly target: EventTarget | null
  preventDefault(): void
}

/**
 * 焦點此刻握在 `holder` 上(可打字的搜尋框,或它所屬的 combobox),按在同一個控件的其他部位時**焦點不動**:
 * 擋 mousedown 預設,click 照常觸發(按鈕照常動作)。回傳是否擋了。
 * 全部成立才擋:左鍵;沒被別人擋過;按下點在 `container` 的 DOM 裡(React 事件會穿過 portal 冒泡 —— 在另一個 portal 裡、
 * 卻是**同一個控件的零件**的(Combobox 的「+N」浮出清單)由那個 portal 自己再掛一次本判準、container 傳它自己;
 * 名片這類**另一個控件**的浮層不掛,照原生);`holder` 就是此刻的 `document.activeElement`;按下的不是 `holder` 本身,
 * 也不是另一個文字輸入(那裡要放插入點)。
 * 按鈕**也擋**(與 `isOwnPointerTarget` 不同):這條給「DOM 焦點的主人是搜尋框,清單、欄位上的按鈕都是同一個控件的零件」的控件 ——
 * 按零件是在同一個控件上下指令(移除一項、全選、清空),不換焦點的主人;這些按鈕照樣可以用鍵盤 Tab 到(Tag × 在 Tab 序上)。
 * rc-select / MUI 的選取區同樣連 Tag 的移除鈕一起擋(出處見檔頭)。
 */
export function keepFocusOnPointerPress(event: PointerPressEvent, container: Element, holder: Element | null | undefined): boolean {
  if (event.button !== 0 || event.defaultPrevented || !holder) return false
  if (holder.ownerDocument.activeElement !== holder) return false
  const target = event.target
  if (!(target instanceof Element) || !container.contains(target) || holder.contains(target)) return false
  if (target.closest(POINTER_TEXT_ENTRY_TARGET)) return false
  event.preventDefault()
  return true
}

/**
 * 同 `keepFocusOnPointerPress`,容器 = 掛事件的那個控件,**加上它自己跳出的提示**(清除 × 的名稱、放不下的全文)。
 * 提示畫在 body,按下去照元件樹冒上來;不算進來的話,打字打到一半按到提示,焦點就掉到頁面、接著打的字沒進去。
 * 只收提示:頭像名片是另一個控件的浮層,照原生(上方說明)。Input、LinkInput 走 `components/Field/field-wrapper.tsx` `focusFieldInputFromChrome`。
 */
export function keepFieldFocusOnPointerPress(event: PointerPressEvent & DomPressEvent & { readonly currentTarget: Element }, holder: Element | null | undefined): boolean {
  if (pressLandedInDom(event)) return keepFocusOnPointerPress(event, event.currentTarget, holder)
  const layer = event.target instanceof Element ? event.target.closest('[data-radix-popper-content-wrapper]') : null
  return !!layer?.querySelector('[role="tooltip"]') && keepFocusOnPointerPress(event, layer, holder)
}
