/**
 * 「觸發欄位 + 它的彈出層 = 同一個欄位」的唯一判準(2026-10-01,待辦總帳 N83)。
 * **公開與否**(2026-11-28,BL-049):只有 `fieldOpenProps` 進根出口(產品自己做的欄位控件掛記號用,見檔頭最後一段);
 * 其餘出口各自標 `@internal`、不進根出口(2026-11-28 前是整個模組 `@internal`,r1b others OTH-07)。
 *
 * 問題:Select / 可搜尋的 Select / Combobox / DatePicker / TimePicker 的觸發欄位接了 `useFormValidation` 的 `onBlur`
 * (規則 2「離開欄位才驗」),可是**打開彈出層**那一刻焦點從觸發欄位搬進浮層(Radix FocusScope / 本 DS 的 onOpenAutoFocus),
 * 觸發欄位先 blur → 必填錯誤在使用者還沒選任何東西時就長出來(2026-10-01 實測四個控件都是)。對使用者而言他**還在這個欄位裡**。
 *
 * 規則:焦點在觸發欄位與它的彈出層之間移動,不算離開欄位;兩邊都不在了才算 blur 一次。
 * 世界級同一條(各家機制不同):React Aria Select 觸發鈕的 blur 在選單開著時直接 return、選單自己的 blur 只在焦點去了選單外才轉給 consumer
 * (https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/select/useSelect.ts#L244-L251、#L271-L278);
 * React Aria ComboBox "Ignore blur if focused moved to the button(if exists) or into the popover."
 * (https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/combobox/useComboBox.ts#L269-L280);
 * rc-select(Ant Design 的底層)把「容器 + 彈出層」當成同一組(`getSelectElements`,
 * https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L570-L573),
 * 根節點 blur 時以焦點還在不在這一組裡決定要不要收起(同檔 #L594-L600)。
 *
 * 「同一個欄位」的零件 = 觸發欄位(DOM 子孫)+ 彈出層(`popupId`)+ 欄位自己另掛在 portal 的東西(`extra`;Combobox 的「+N」浮出清單)。
 * 彈出層與「+N」卡都在 portal 裡、不是觸發欄位的 DOM 子孫,所以要逐一點名 —— 漏點名的零件,焦點搬進去就會被當成離開。
 *
 * 使用者(清單住 `README.md` 本模組那一列):SelectMenu(替 Select 桌機觸發區 / Combobox 觸發區(含「+N」浮出清單)/ PeoplePicker 掛;2026-10-21 起)、
 * DatePicker(觸發區與可打字欄位;日期區間的起訖兩顆鈕,2026-12-24 起)、TimePicker —— 都經下方 `useCompositeFieldBlur`。
 *
 * **兩邊都要聽,關的那一下還要補量一次**(2026-10-21,r1b fields F1;下方 `useCompositeFieldBlur`):
 * 2026-10-01 版只把判準掛在觸發欄位的 `onBlur`。彈出層在 portal 裡、在 React 樹上是觸發欄位的兄弟(SelectMenu 的 PopoverContent、
 * DatePicker / TimePicker 的面板),焦點從彈出層直接離開(開著點空白處、開著直接點下一格、不可搜尋的 Select 開著按 Tab)時,
 * 觸發欄位收不到任何 blur → 規則 2 不跑,必填錯誤要等送出才出現(修前實測:兩種 Select、DatePicker、TimePicker 都是;main 在這幾條路徑
 * 都會長出錯誤,只是長得太早)。另一個洞:握著焦點的節點隨收起卸載(可搜尋 Select 的欄位內搜尋框),瀏覽器不發 focusout,
 * 焦點悄悄落到 body。所以:觸發欄位與彈出層**兩邊**都掛同一組 `onFocus` / `onBlur`;彈出層關掉的那一下(`popupClosed`,掛在彈出層的
 * `onCloseAutoFocus` —— 浮層「還焦點」那一步之後),等這一輪事件派送完再看一次焦點還在不在這個欄位裡 —— 不在、而且這次進來之後還沒轉呼叫過,就算離開一次。
 * 為什麼掛在 `onCloseAutoFocus` 而不是看 `open` 變 false:沒有收起動畫時(BL-1473 前,使用者要求減少動態就是這樣),Radix 先卸載內容、下一輪才把焦點還給觸發點;
 * 看 `open` 的那一次檢查會早於還焦點,把「Esc 收起、焦點正要回欄位」誤判成離開(2026-10-21 實測:escape-and-focus B-popup 在沒有樣式的頁面上紅)。「進來過、還沒轉呼叫過」由同一個記號管,
 * 所以一次離開不管從哪一邊量到,consumer 的 `onBlur` 都只跑一次。
 * 世界級:React Aria useSelect 觸發鈕與選單**兩邊**都接 blur、選單那邊「only if focus moved outside the menu」才轉給 consumer
 * (https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/select/useSelect.ts#L244-L251、#L271-L278)。
 *
 * **「這個欄位自己的浮層開著」的記號也由這裡寫**(2026-11-13;`FIELD_OPEN_ATTR` = `data-field-open`,`fieldOpenProps`):同一個想法的視覺那一半 ——
 * 欄位自己的浮層開著時外框維持聚焦的樣子(field.spec.md「Field state machine」表;樣式住 `components/Field/field-wrapper.tsx`)。
 * 兩半認的範圍不同:blur 那一半另含 `extra` 零件(Combobox「+N」浮出清單);記號只跟**主浮層**(選單 / 月曆 / 時間面板)的 open 走。
 * 外框**不認** Radix 通用的 `data-state="open"`:那個屬性任何一層 Trigger 都會寫,外面的浮層(Tooltip / Popover / DropdownMenu / 導覽提示)
 * 把欄位元件當觸發點時,Radix Slot 會把外面那層的 `data-state` 蓋到欄位外框上(子元素自己的 prop 贏)→ 外面開著欄位假藍(Tooltip 除外:
 * 它寫的值是 delayed-open / instant-open)、外面包了任何一層(含 Tooltip)欄位自己開著卻是灰的(2026-11-13 實測 84 格:假藍 35 / 35、假灰 36 / 42)。
 * **誰掛記號**:每個欄位的外框宿主自己展開 `fieldOpenProps(open)`,而且寫在 consumer 傳進來的 props **之後** ——
 * 不經 PopoverTrigger 轉送(Slot 合併時子元素自己的 prop 贏,連 undefined 也贏:外面傳同名屬性就能讓欄位假開或把記號蓋掉;
 * 而且 SelectMenu 的觸發點不一定是欄位,轉送會把記號寫到按鈕上)。DS 內 5 處:Select / Combobox(PeoplePicker 走這兩支)/ DatePicker / 日期區間 / TimePicker。
 * **產品自己做的欄位控件**(DS 沒有的,例:接第三方富文字編輯器)同一個寫法:`fieldOpenProps` 從根出口公開(2026-11-28,BL-049),
 * 控件自己的主浮層開著時在外框宿主上、consumer 的 props 之後展開 —— 這是唯一公開的寫法,手寫屬性由 hook A.3.4 擋
 * (規則與邊界:`components/Field/field.spec.md`「Field state machine SSOT」記號那一條)。
 */

/** @internal 「欄位自己的浮層開著」的記號(屬性存在 = 開著;同 `data-field-invalid` / `data-field-disabled` 的寫法)。唯一寫入者 = 本模組的 `fieldOpenProps`。 */
export const FIELD_OPEN_ATTR = 'data-field-open'

/**
 * 要掛在欄位外框宿主上的記號 props(「這個欄位自己的主浮層開著」)。由外框自己展開、寫在 consumer 的 props 之後(見檔頭最後一段「誰掛記號」)。
 * 根出口公開:產品自己做的欄位控件寫法相同,例 `<div {...props} {...fieldOpenProps(menuOpen)}>`;只跟控件自己的主浮層走
 *(哪些浮層算,照 `components/Field/field.spec.md`「Field state machine SSOT」的「邊界」那一條判)。
 */
export function fieldOpenProps(open: boolean | undefined): { 'data-field-open': '' | undefined } {
  return { [FIELD_OPEN_ATTR]: open ? '' : undefined } as { 'data-field-open': '' | undefined }
}

/** @internal 「浮層是用鍵盤打開的」:打開那一刻外框正畫著鍵盤焦點框。只有驗證錯誤的欄位讀它(`styles/base.css` 全域焦點框的第二行、往內畫的兩處)。 */
export const FIELD_KEYBOARD_OPEN_ATTR = 'data-field-keyboard-open'

const trackedDocuments = new WeakSet<Document>()

/**
 * @internal 浮層開著時外框維持打開前的樣子(規則住 `components/Field/field.spec.md`「Error × focus 疊加 canonical」)。一般欄位看 `data-field-open` 就夠:
 * 滑鼠、鍵盤都是同一個藍框。驗證錯誤的欄位只有鍵盤停上來才多一圈,而焦點搬進浮層後外框的 `:focus-visible` 不再成立,所以要記著:
 * 畫著那一圈的外框把焦點交給框外的東西、自己又掛著 `data-field-open` = 焦點進了它的浮層 → 掛記號;焦點回到框裡、或浮層已經關了 → 拿掉。
 * 焦點在打字處的不掛(搬進框裡的搜尋框、外框自己就是編輯器 `:read-write`):那裡看得到插入點。一個 document 裝一次、元件不用接線;SSR 沒有 document 時不做事。
 */
export function installFieldKeyboardOpenTracking(doc: Document | undefined = typeof document === 'undefined' ? undefined : document): void {
  if (!doc || trackedDocuments.has(doc)) return
  trackedDocuments.add(doc)
  let ringed: Element | null = null
  let marked: Element | null = null
  // 滑鼠點過的欄位,真的按了鍵才開始畫(判準同 pointer-focus-guard.ts)
  doc.addEventListener('keydown', (e) => { if (isKeyboardModalityKey(e)) ringed = doc.activeElement?.matches(':read-write') ? null : doc.activeElement }, true)
  doc.addEventListener('focusin', () => {
    const left = ringed
    const active = doc.activeElement
    ringed = active?.matches(':focus-visible:not([data-pointer-focus]):not(:read-write)') ? active : null
    if (left?.hasAttribute(FIELD_OPEN_ATTR) && !left.contains(active)) {
      left.setAttribute(FIELD_KEYBOARD_OPEN_ATTR, '')
      marked = left
    } else if (marked && (marked.contains(active) || !marked.hasAttribute(FIELD_OPEN_ATTR))) {
      marked.removeAttribute(FIELD_KEYBOARD_OPEN_ATTR)
      marked = null
    }
  }, true)
}

installFieldKeyboardOpenTracking()

import { useLatest } from '@/design-system/hooks/effects'
import * as React from 'react'
import { isKeyboardModalityKey } from './pointer-focus-guard'

/** @internal 這個欄位的零件:觸發欄位本身與它的彈出層(用 id 找,彈出層在 portal 裡、不是 DOM 子孫)。 */
export interface CompositeFieldParts {
  /** 觸發欄位(含欄位內搜尋框、清除鈕等) */
  trigger: Element | null | undefined
  /** 彈出層內容的 id(PopoverContent / listbox 容器);關著時 getElementById 回 null,照常算離開 */
  popupId?: string | null
  /** 其他也算「同一個欄位」的節點(例:Combobox「+N」浮出清單) */
  extra?: () => Array<Element | null | undefined>
}

/** @internal 某個節點是否在這個欄位的任一零件裡。 */
export function isWithinCompositeField(target: EventTarget | null, parts: CompositeFieldParts): boolean {
  if (!(target instanceof Node)) return false
  if (parts.trigger?.contains(target)) return true
  const popup = parts.popupId ? parts.trigger?.ownerDocument.getElementById(parts.popupId) : null
  if (popup?.contains(target)) return true
  for (const el of parts.extra?.() ?? []) if (el?.contains(target)) return true
  return false
}

/** @internal 本元件的元件樹經過了哪些事件(見 `useOwnTreeEvents`)。 */
export interface OwnTreeEvents {
  /**
   * 掛在元件的根(SelectMenu:觸發欄位;InlineEdit:編輯容器)。只記錄、不攔、不改事件。
   * React 的合成事件沿**元件樹**傳遞、會穿過 portal,所以元件自己掛在另一層的零件(Combobox「+N」浮出清單、卡片裡頭像的名片、
   * InlineEdit 編輯控件開的選單)上發生的事件,也會經過這裡。
   */
  capture: {
    onPointerDownCapture: (event: React.SyntheticEvent) => void
    onFocusCapture: (event: React.SyntheticEvent) => void
    onBlurCapture: () => void
  }
  /** 這**一個**原生事件有沒有經過本元件的元件樹。React 在 root / portal 容器上收事件 —— 要等事件派送到那裡之後才問得準(document 冒泡階段或之後)。 */
  owns: (event: Event | null | undefined) => boolean
  /** 焦點此刻是不是在本元件的元件樹裡(最近一次焦點移動是進來、還沒離開) */
  focusInside: () => boolean
}

/**
 * @internal 「這一下按 / 聚焦是不是發生在**這個元件自己**的零件上」的判準(2026-11-03;user 2026-10-30 第十五輪回報 DataTable 篩選 / 排序面板的
 * 欄位選單點外不關、可同時開好幾個)。以**元件樹**認,不以 DOM 位置猜:元件掛在另一層(portal)的零件在 DOM 上不是它的子孫,
 * 在 React 元件樹上是。在元件的根掛捕獲階段的 handler,記下經過的那一個原生事件;之後收到「按在外面」的通知時問的是
 * 「**這一個事件**有沒有經過我」。Radix DismissableLayer 判斷「按在這一層裡」用的是同一個機制(`isPointerInsideReactTreeRef` /
 * `isFocusInsideReactTreeRef`,「ensures we check React component tree (not just DOM tree)」,
 * https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/dismissable-layer/src/dismissable-layer.tsx#L221-L296、#L302-L326)。
 * 裝著這個元件的宿主(Popover 面板 / Dialog / Sheet)是它的**祖先**、同一個宿主裡的另一個欄位(連同那個欄位的「+N」卡)是**兄弟**,
 * 兩者的事件都不經過它 → 是外面,照 Radix 關(`patterns/overlay-surface/overlay-surface.spec.md`「Esc / 點外面關閉」)。
 * 修前是代理(M37):SelectMenu「按在任何一個 Radix popper 殼裡」、InlineEdit「按在任何 popper / listbox / dialog 裡」都算自己的 ——
 * 宿主也是殼;11-03 第一版改成「按在不裝著它的那一層」,另一個欄位的「+N」卡又被算成自己的(獨立審查實測抓到)。
 */
export function useOwnTreeEvents(): OwnTreeEvents {
  const seen = React.useRef<WeakSet<Event>>(new WeakSet())
  const focusInsideRef = React.useRef(false)
  return React.useMemo<OwnTreeEvents>(() => ({
    capture: {
      onPointerDownCapture: (event) => { seen.current.add(event.nativeEvent) },
      onFocusCapture: (event) => { seen.current.add(event.nativeEvent); focusInsideRef.current = true },
      // 在樹裡移動 = 先 blur 再 focus(focusout 先於 focusin),離開樹 = 只有 blur
      onBlurCapture: () => { focusInsideRef.current = false },
    },
    owns: (event) => !!event && seen.current.has(event),
    focusInside: () => focusInsideRef.current,
  }), [])
}

/** @internal FocusEvent 裡本判準用得到的部分(React 合成事件與原生事件都符合)。 */
export interface FocusEventLike {
  readonly currentTarget: EventTarget | null
  readonly relatedTarget: EventTarget | null
}

/**
 * @internal 包在觸發欄位的 `onBlur` 外面:焦點只是搬進自己的彈出層(或從彈出層回到欄位、在欄位的零件之間移動)→ 不轉呼叫;
 * 真的離開(`relatedTarget` 在外面)→ 轉呼叫一次。`relatedTarget` 為 null(焦點落到非可聚焦處 / 視窗失焦)時
 * 等這一輪事件派送完再看 `document.activeElement`:還在欄位裡就不算離開。
 * 轉呼叫時傳一個保留 `currentTarget` 的事件殼(React 的合成事件在 handler 回傳後 `currentTarget` 會被清掉,
 * `useFormValidation` 要用它判斷「延後的驗證跑之前焦點回到這一格了嗎」)。
 */
export function compositeFieldBlur<E extends FocusEventLike>(
  event: E,
  parts: CompositeFieldParts,
  onBlur: ((event: E) => void) | undefined,
): void {
  if (!onBlur) return
  const currentTarget = event.currentTarget
  const forward = () => onBlur(Object.assign(Object.create(Object.getPrototypeOf(event) as object) as E, event, { currentTarget, relatedTarget: event.relatedTarget }))
  if (event.relatedTarget) {
    if (!isWithinCompositeField(event.relatedTarget, parts)) forward()
    return
  }
  const doc = (currentTarget instanceof Node ? currentTarget.ownerDocument : null) ?? document
  setTimeout(() => {
    if (isWithinCompositeField(doc.activeElement, parts)) return
    forward()
  }, 0)
}

/** @internal 只給 DS 元件用(見 useCompositeFieldBlur);不進 root barrel(lib/README「公開與否」) */
export interface UseCompositeFieldBlurOptions<E extends FocusEventLike> {
  /** 彈出層內容的 id(彈出層在 portal 裡,用 id 找) */
  popupId: string | undefined
  /** 其他也算同一個欄位的節點(例:Combobox「+N」浮出清單) */
  extra?: () => Array<Element | null | undefined>
  /**
   * 觸發欄位的 ref(PopoverTrigger asChild 的那一個)。觸發欄位那一邊的事件本身就帶著它(`currentTarget`),這個 ref 只在
   * 「焦點直接進了彈出層、觸發欄位一次都還沒收過事件」時才用得到(`defaultOpen`)。不能只靠它:Radix Slot 每次重繪換一支合併後的 ref,
   * React 在 commit 中先給 null 再給節點 —— 開啟那一下欄位內搜尋框 `autoFocus` 搬焦點時正好落在 null 的那一段(2026-10-21 實測)。
   */
  triggerRef?: React.RefObject<Element | null>
  /** consumer 的 onBlur:真的離開這個欄位才轉呼叫,一次離開只一次 */
  onBlur: ((event: E) => void) | undefined
}

type FocusHandlers = { onFocus: (event: FocusEventLike) => void; onBlur: (event: FocusEventLike) => void }

/**
 * @internal —— DS 元件(SelectMenu 替 Select / Combobox / PeoplePicker 掛、DatePicker、TimePicker)內部用,不是公開 API;
 * 判準是上方同一支 `compositeFieldBlur`;兩者都標 `@internal`、不進 root barrel(lib/README「公開與否」,2026-10-21)。本模組只有
 * `fieldOpenProps` 公開(2026-11-28 起;之前整支 `@internal`,r1b others OTH-07),見檔頭第一段。
 *
 * 回傳兩組 handler:`trigger` 掛在觸發欄位(PopoverTrigger asChild,Slot 會與欄位自己的 handler 串起來)、`popup` 掛在彈出層內容
 * (見檔頭「兩邊都要聽」)。收的是任一零件的事件(元素型別不同),轉給 consumer 時才是 E。
 * 轉給 consumer 的事件:`currentTarget` 一律是觸發欄位(彈出層那一邊量到的、關的那一下補量的也一樣)——
 * `useFormValidation` 用它判斷「延後的驗證跑之前焦點回到這一格了嗎」,彈出層隨收起卸載,拿它來判斷會判錯。
 */
export function useCompositeFieldBlur<E extends FocusEventLike>({ popupId, extra, triggerRef, onBlur }: UseCompositeFieldBlurOptions<E>): {
  trigger: FocusHandlers
  popup: FocusHandlers
  /** 掛在彈出層的 `onCloseAutoFocus`(與既有的那一支串起來):關掉的那一下補量一次(見檔頭) */
  popupClosed: () => void
} {
  // 焦點進了這個欄位(任一零件)、還沒轉呼叫過 consumer 的 onBlur
  const insideRef = React.useRef(false)
  // 觸發欄位那一邊最近一次事件的 currentTarget(= 觸發欄位本身)
  const seenTriggerRef = React.useRef<Element | null>(null)
  // 最近一次進來的 focus 事件:關的那一下補量時,照它的形狀做一個 blur 事件殼(consumer 收到的仍是 React 合成事件的樣子)
  const lastFocusRef = React.useRef<FocusEventLike | null>(null)
  const latest = useLatest({ popupId, extra, triggerRef, onBlur })

  const parts = React.useCallback((): CompositeFieldParts => ({
    trigger: latest.current.triggerRef?.current ?? seenTriggerRef.current,
    popupId: latest.current.popupId,
    extra: latest.current.extra,
  }), [latest])
  const leave = React.useCallback((event: FocusEventLike) => {
    if (!insideRef.current) return
    insideRef.current = false
    lastFocusRef.current = null // 事件指著彈出層裡的東西,離開後不留,否則關掉的那一份收不回記憶體
    const trigger = parts().trigger
    const fromTrigger = trigger && event.currentTarget instanceof Node && trigger.contains(event.currentTarget)
    latest.current.onBlur?.((trigger && !fromTrigger ? withFieldTarget(event, trigger) : event) as E)
  }, [latest, parts])
  const focus = React.useCallback((event: FocusEventLike) => {
    insideRef.current = true
    lastFocusRef.current = event
  }, [])
  const blur = React.useCallback((event: FocusEventLike) => {
    if (latest.current.onBlur) compositeFieldBlur(event, parts(), leave)
    else lastFocusRef.current = null // 進到下一個零件時 focus 會再記
  }, [latest, parts, leave])
  const trigger = React.useMemo<FocusHandlers>(() => ({
    onFocus: (event) => { if (event.currentTarget instanceof Element) seenTriggerRef.current = event.currentTarget; focus(event) },
    onBlur: (event) => { if (event.currentTarget instanceof Element) seenTriggerRef.current = event.currentTarget; blur(event) },
  }), [focus, blur])
  const popup = React.useMemo<FocusHandlers>(() => ({ onFocus: focus, onBlur: blur }), [focus, blur])

  const popupClosed = React.useCallback(() => {
    if (!insideRef.current || !latest.current.onBlur) return
    // 呼叫時浮層還在決定焦點去哪(consumer 的 onCloseAutoFocus 之後還有 Radix 的預設);按下指標的預設動作也在這一輪之內 → 下一輪再看
    setTimeout(() => {
      const p = parts()
      const doc = p.trigger?.ownerDocument ?? document
      if (!insideRef.current || isWithinCompositeField(doc.activeElement, p)) return
      const base = lastFocusRef.current
      if (!base || !p.trigger) { insideRef.current = false; return }
      leave(withFieldTarget(base, p.trigger, { type: 'blur', target: p.trigger, relatedTarget: null }))
    }, 0)
  }, [latest, parts, leave])

  return { trigger, popup, popupClosed }
}

/** 事件殼:保留原事件的形狀與方法(同 compositeFieldBlur 的 forward —— React 合成事件的 handler 回傳後 currentTarget 會被清掉),currentTarget 換成觸發欄位 */
function withFieldTarget<E extends FocusEventLike>(event: E, trigger: Element, extra?: Record<string, unknown>): E {
  return Object.assign(Object.create(Object.getPrototypeOf(event) as object) as E, event, { currentTarget: trigger }, extra)
}
