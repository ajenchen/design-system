/**
 * @internal — DS 開發提醒的唯一出口 + 代號登記表(2026-12-11 BL-429)。
 *
 * 不進 root barrel:DS 元件自己呼叫;消費端不 import 它,只讀它在畫面上留下的紀錄
 *(見下方「收集」)與它建出來的檔(`dist/lib/dev-warnings.js`,消費端測試讀代號登記表)。
 *
 * 規則住處:認領規則 → 本資料夾 `README.md`「dev-warnings.ts:開發提醒的出口與認領」;DataTable 的兩類提醒與給消費者的判斷句 →
 * `components/DataTable/data-table.spec.md`「四、行高模式」。這裡只放程式。
 *
 * 開發檢查只在非正式建置跑(協調者 2026-12-11 採乙案):呼叫端一律包在 `process.env.NODE_ENV !== 'production'` 底下
 *(開頭 `if (process.env.NODE_ENV === 'production') return` 也刪得掉這支出口與字句,但 esbuild 會留下 return 之後呼叫到的其他函式;只給提醒用的函式要跟著刪就整段包起來),消費端打包器在正式建置把整段連同登記表一起刪掉。
 * 消費端要收提醒就另建一份開發模式建置(`NODE_ENV=development vite build`,範本 `npm run audit:a11y` 這樣做)。
 *
 * 兩支:
 *   - `dsDevWarn(code, message, { subject, detail })`:印一則提醒。代號必須登記在 `DS_DEV_WARNINGS`(型別擋 + `scripts/gates/static/ds-dev-warning-invariant.mjs`
 *     擋:src 裡 console.warn / console.error 不經這裡 = 紅、呼叫不在 NODE_ENV 判斷底下 = 紅、代號沒登記 = 紅)。字句原樣印、句尾加代號與類別;
 *     頁面放了收集器(`globalThis.__QIJENCHEN_DS_DEV_WARNINGS__ = []`)就同時記一筆 `{ code, kind, subject, message }`。
 *     `subject` = 哪一個(例:哪張表),消費端認領檔的「哪張表」比對的就是它。
 *   - `dsDevSubjectOf(el)`:從元件根元素讀「哪一個」—— `aria-label` → `aria-labelledby` 指到的字 → `id`;都沒有 = null(不能逐張認領)。
 *
 * 兩類(一翻兩瞪眼,BL-429):
 *   - `misuse`(甲類,寫錯):寫的值沒作用、被退回或被夾 —— 只能改掉那個寫法,**不可認領**。
 *   - `tradeoff`(乙類,選擇的代價):寫法合法、有後果 —— 產品決定承擔就在消費端認領,認領了照印、測試不紅。
 *
 * 不改任何畫面:這支只印字、記紀錄,不回傳任何會影響渲染的值;正式建置裡它整支不在。
 */

import { useEffect, type DependencyList, type EffectCallback } from 'react'

/** 甲類 `misuse` = 寫錯(不可認領);乙類 `tradeoff` = 選擇的代價(可認領) */
export type DsDevWarningKind = 'misuse' | 'tradeoff'

export interface DsDevWarningEntry {
  kind: DsDevWarningKind
  /** 一句話:什麼情況會出這則 */
  summary: string
}

// 代號登記表(唯一住處;代號 = `元件/情況`,kebab-case)。新增提醒先在這裡登記,呼叫端才編譯得過。
// i18n-dev-only: 說明只給寫程式的人看(開發提醒的登記表),不進畫面
export const DS_DEV_WARNINGS = {
  'account-menu/default-items-without-handlers': { kind: 'misuse', summary: 'AccountMenu 預設選單項沒接任何 handler,點了沒反應' },
  'agent-decision-card/authoring-rule': { kind: 'misuse', summary: 'AgentDecisionCard 的題目違反產題守則' },
  'app-shell/panel-width-range-invalid': { kind: 'misuse', summary: 'AppShell 面板的寬度設定不合法,這個設定不採用' },
  'app-shell/main-min-width-invalid': { kind: 'misuse', summary: 'AppShell mainMinWidth 不是正數' },
  'button/overlay-badge-without-icon-only': { kind: 'misuse', summary: '有字的 Button 傳 overlayBadge,被忽略' },
  'button/icon-only-with-end-icon-or-badge': { kind: 'misuse', summary: 'iconOnly 與 endIcon / badge 並用' },
  'button/end-icon-without-label': { kind: 'misuse', summary: '沒有字的 Button 傳 endIcon(下拉箭頭只畫在有字的鈕上)' },
  'button/text-link-props': { kind: 'misuse', summary: '沒有盒子的連結(inline / standalone)配了非 link 的 variant、兩者同時開，或傳了會被忽略的參數' },
  'button/danger-unsupported-variant': { kind: 'misuse', summary: 'danger 配 tertiary / link,沒有紅色外觀' },
  'button/link-button-alone-in-content': { kind: 'misuse', summary: '按鈕型連結單獨放在內容裡,字比上一個區塊多縮了自己的留白(該用獨立文字連結 standalone)' },
  'button/link-button-in-sentence': { kind: 'misuse', summary: '按鈕型連結放在句子裡,同一行前後有字(該用句中連結 inline)' },
  'button/standalone-link-in-sentence': { kind: 'misuse', summary: '獨立文字連結(standalone)放在句子裡,同一行前後有字(該用句中連結 inline)' },
  'button/inline-link-on-own-line': { kind: 'misuse', summary: '句中連結(inline)自己一行,同一行前後沒有字(該用獨立文字連結 standalone)' },
  'calendar/event-date-unparseable': { kind: 'misuse', summary: '事件的 start / end 解析不了,這一筆不畫' },
  'calendar/event-start-after-end': { kind: 'misuse', summary: '事件 start 晚於 end,當成零長度' },
  'calendar/all-day-end-not-exclusive': { kind: 'misuse', summary: '全天事件 end 等於 start(end 不含)' },
  'calendar/create-button-hidden': { kind: 'misuse', summary: '傳了 hideCreate 又放 CalendarCreateButton,這一顆不畫' },
  'calendar/view-not-enabled': { kind: 'misuse', summary: 'view 不在 views 裡或已停用,改畫預設檢視(有月開月,沒有月開第一個沒停用的)' },
  'calendar/views-order': { kind: 'misuse', summary: 'views 的順序不是時間跨度由小到大(日 → 週 → 月 → 年)、議程最後' },
  'chart/series-name-collides-raw-color': { kind: 'misuse', summary: '圖表系列名跟原料色同名' },
  'chip-group/menu-layout-uncontrolled': { kind: 'misuse', summary: 'ChipGroup layout="menu" 沒有 value + onValueChange' },
  'datatable/middle-on-editable': { kind: 'misuse', summary: '可編輯的表寫 verticalAlign="middle",退回靠上' },
  'datatable/max-height-invalid': { kind: 'misuse', summary: 'DataTable maxHeight 不是有效的 CSS 長度' },
  'datatable/standard-row-height-below-min': { kind: 'misuse', summary: 'standardRowHeight 小於該密度最矮的一檔,夾到下限' },
  'datatable/grouped-columns': { kind: 'misuse', summary: 'DataTable 不收手寫的巢狀 columns,標頭分組用 dataTableColumnGroup' },
  'datatable/panel-width-below-floor': { kind: 'misuse', summary: '工具面板 width 比下限窄,照下限畫' },
  'datatable/middle-row-height-varies': { kind: 'tradeoff', summary: '明寫 verticalAlign="middle" 的表,有一列因換行欄比其他置中列高' },
  'datatable/undeclared-extra-content': { kind: 'tradeoff', summary: '置中的表裡有一列長出沒宣告的內容,比其他置中列高' },
  'command/option-wrapped-outside-group': { kind: 'misuse', summary: 'CommandList 裡的選項外面多包一層、不在 CommandGroup 裡,搜尋時整塊畫面會壞掉' },
  'dialog/unknown-width-tier': { kind: 'misuse', summary: 'DialogContent 不認得的寬度檔位,以 md 為準' },
  'field/label-action-without-label': { kind: 'misuse', summary: 'FieldLabelAction 沒有 FieldLabel,不畫' },
  'notice/dismissible-without-handler': { kind: 'misuse', summary: 'dismissible=true 沒接 onDismiss,關閉鈕不畫' },
  'number-input/precision-out-of-range': { kind: 'misuse', summary: 'NumberInput precision 超出 0–6 或非整數,被夾' },
  'popover/cover-anchor-without-virtual-anchor': { kind: 'misuse', summary: 'coverAnchor 沒有 PopoverAnchor virtualRef,照一般擺法' },
  'profile-card/default-actions-without-handlers': { kind: 'misuse', summary: 'ProfileCardDefaultActions 沒接 onChat / onCall' },
  'profile-card/view-more-without-handler': { kind: 'misuse', summary: '滑過頭像的名片沒接 onViewProfile,「查看更多」按了沒反應(按下時才印)' },
  'profile-card/field-duplicates-default': { kind: 'misuse', summary: 'fields 的欄名跟預設欄位同名(預設欄位的值走 defaultFieldValues)' },
  'profile-card/default-field-value-missing': { kind: 'tradeoff', summary: 'ProfileCard 預設欄位缺值,顯示 - placeholder' },
  'rating/max-invalid': { kind: 'misuse', summary: 'Rating max 小於 1 或非整數' },
  'rating/max-above-recommended': { kind: 'misuse', summary: 'Rating max 超過 7(rating.spec.md 禁止;要更細的分度改用 Slider)' },
  'segmented-control/icon-only-item-missing-icon': { kind: 'misuse', summary: 'iconOnly 群組的項目沒有 startIcon' },
  'segmented-control/icon-only-item-missing-label': { kind: 'misuse', summary: 'iconOnly 群組的項目沒有 aria-label' },
  'select-menu/unrestricted-value-collision': { kind: 'misuse', summary: 'unrestrictedValue 跟某個選項 value 撞名' },
  'select-menu/unrestricted-without-options': { kind: 'misuse', summary: '開了 unrestricted 卻一個選項都沒有' },
  'selection-item/icon-and-avatar': { kind: 'misuse', summary: 'SelectionItem 同時傳 icon 與 avatar,只畫 icon' },
  'sidebar/collapsible-none-in-app-shell': { kind: 'misuse', summary: 'AppShell 的 Menu 用 collapsible="none"' },
  'sidebar/width-range-missing-in-app-shell': { kind: 'misuse', summary: 'AppShell 的 Menu 沒給 widthRange' },
  'switch/label-inside-field': { kind: 'misuse', summary: 'Field 裡的 Switch 傳 label / description,被忽略' },
  'tabs/controlled-value-disabled': { kind: 'tradeoff', summary: 'Tabs 傳了 value,目前的分頁停用、還有別的可用;DS 不替產品換頁' },
  'tag/icon-and-avatar': { kind: 'misuse', summary: 'Tag 同時傳 icon 與 avatar' },
  'tree-view/step-navigation-needs-single-selection': { kind: 'misuse', summary: 'stepNavigation 用在非單選的樹' },
  'tree-view/step-tree-mixed-big-steps': { kind: 'misuse', summary: '步驟導覽樹混用有頁面與沒有頁面的大步驟' },
  'tree-view/unselectable-leaf-step': { kind: 'misuse', summary: 'selectable={false} 用在沒有子步驟的列' },
  'tree-view/unselectable-outside-step-tree': { kind: 'misuse', summary: 'selectable={false} 用在步驟導覽樹以外' },
  'tree-view/status-on-pageless-step': { kind: 'misuse', summary: '沒有自己頁面的大步驟傳 status,被忽略' },
  'tree-view/status-outside-step-tree': { kind: 'misuse', summary: 'status 用在步驟導覽樹以外,不畫' },
  'tree-view/step-child-not-tree-item': { kind: 'misuse', summary: '步驟導覽樹的子步驟包了一層、不是 TreeItem' },
  'tree-view/missing-accessible-name': { kind: 'misuse', summary: 'TreeView 缺 aria-label / aria-labelledby' },
  'tree-view/inline-action-unnamed': { kind: 'misuse', summary: 'TreeItem inlineActionsSlot 裡的可聚焦元素沒有可讀名稱' },
  'overflow-collapse/item-without-min-width': { kind: 'misuse', summary: '收合容器裡可壓縮的子項沒有下限,按鈕永遠不收' },
  'i18n/label-type-mismatch': { kind: 'misuse', summary: 'I18nProvider 字表的值型別跟 DS 預設不同,不採用' },
  'line-clamp/out-of-range': { kind: 'misuse', summary: 'line-clamp 值超出 1–6 或非整數,被夾' },
} as const satisfies Record<string, DsDevWarningEntry>

export type DsDevWarningCode = keyof typeof DS_DEV_WARNINGS

/** 收集器放在 globalThis 的這個名字(一個陣列;測試開開發模式建置、在頁面載入前放 `[]`,讀回每一筆 `DsDevWarningRecord`) */
export const DS_DEV_WARNING_COLLECTOR_KEY = '__QIJENCHEN_DS_DEV_WARNINGS__'

export interface DsDevWarningRecord {
  code: DsDevWarningCode
  kind: DsDevWarningKind
  /** 哪一個(例:哪張表);讀不到 = null */
  subject: string | null
  message: string
}

function collector(): DsDevWarningRecord[] | undefined {
  const value = (globalThis as Record<string, unknown>)[DS_DEV_WARNING_COLLECTOR_KEY]
  return Array.isArray(value) ? (value as DsDevWarningRecord[]) : undefined
}

/** 印一則 DS 開發提醒(唯一出口;見檔頭)。`detail` 原樣附在字句後面(例:沒有名稱的那個元素) */
export function dsDevWarn(code: DsDevWarningCode, message: string, options: { subject?: string | null; detail?: unknown } = {}): void {
  // 整段包在判斷裡、不寫開頭 return:esbuild(size-limit 量體積用的打包器)遇到開頭 return 後面的程式只刪印出來的字,登記表仍算有人用、整份留下(2026-12-11 實測;ds-dev-warning-invariant W6)
  if (process.env.NODE_ENV !== 'production') {
    const { kind } = DS_DEV_WARNINGS[code]
    const subject = options.subject ?? null
    collector()?.push({ code, kind, subject, message })
    const tail = kind === 'tradeoff'
      ? `${code};選擇的代價,要承擔就在消費端認領(lib/README.md「dev-warnings.ts」)` // i18n-dev-only: 開發提醒的句尾,只進 console.warn
      : `${code};寫錯,不能認領,請改掉這個寫法` // i18n-dev-only: 同上
    if (options.detail === undefined) console.warn(`${message}(${tail})`)
    else console.warn(`${message}(${tail})`, options.detail)
  }
}

/**
 * 只給開發提醒用的 effect,正式建置整個拿掉。寫成 `React.useEffect(() => { if (NODE_ENV …) … })` 會留一個空的 effect,正式版每次重畫照樣比一次相依值。
 * 相依值照 `useEffect` 檢查(eslint.config.mjs `additionalHooks`)。
 */
export function useDevEffect(effect: EffectCallback, deps?: DependencyList): void {
  // eslint-disable-next-line react-hooks/rules-of-hooks, react-hooks/exhaustive-deps -- (2026-12-26 BL-1365)同一份成品裡 NODE_ENV 不會變,每次重畫走的是同一邊;相依值由呼叫端給
  if (process.env.NODE_ENV !== 'production') useEffect(effect, deps)
}

/** 從元件根元素讀「哪一個」:`aria-label` → `aria-labelledby` 指到的字 → `id`;都沒有 = null */
export function dsDevSubjectOf(el: Element | null | undefined): string | null {
  // 正式建置直接是 null:呼叫端用開頭 return 擋的那幾處,esbuild 會把這支整份留下來(見檔頭)
  if (process.env.NODE_ENV === 'production' || !el) return null
  const label = el.getAttribute('aria-label')?.trim()
  if (label) return label
  const labelledBy = el.getAttribute('aria-labelledby')?.trim()
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? '')
      .filter(Boolean)
      .join(' ')
    if (text) return text
  }
  return el.id || null
}
