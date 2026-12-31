# DS i18n(Route B infrastructure)

**Status**: shipped 2026-04-24(只新增、可選用:沒包 provider 時各元件照 prop 與預設文字);2026-10-27 起由套件 root 出口(`I18nProvider` / `useI18n` / `I18nLabels` / `I18nProviderProps` / `I18nHookResult`)—— 之前 root barrel 產生器只讀 lib/ 底下一層的 `.ts`,consumer import 不到

## 什麼

可選的 context-based i18n layer — consumer 在 app root 包 `<I18nProvider labels={...}>` 一次,DS 元件內部一律用 `useI18n()` hook 讀 labels(兩種寫法見「全部可換的鍵」)。沒包 provider 完全不影響既有 prop-based 行為。

## 為什麼(vs Route A prop-only)

Route A(2026-04-24 原 ship)每元件暴露 `dismissAriaLabel` / `closeAriaLabel` 等個別 prop。Consumer 要全 app 多語 → 每 call site 傳 prop = 重複 noise。

Route B provider 一次注入 label catalog,per-call-site override 仍可(prop > context > default fallback chain)。

## Usage

```tsx
// Consumer app root(npm 套件 root;lib 沒有 subpath)
import { I18nProvider } from '@qijenchen/design-system'

// 鍵見下方「全部可換的鍵」(型別 I18nLabelCatalog);只換一部分的照寫需要的鍵
const enLabels = {
  dialog: { close: 'Close' },
  pagination: { previous: 'Previous page', next: 'Next page' },
  popover: { close: 'Close' },
  // ... consumer 覆寫需要的項
}

<I18nProvider labels={enLabels}>
  <App />
</I18nProvider>
```

DS 元件內部:

```tsx
import { useI18n } from '@/design-system/lib/i18n/i18n-context'

const { t } = useI18n()
<Button aria-label={prevAriaLabelProp ?? t('pagination', 'previous', '上一頁')} />  // 同 Pagination 的實際寫法
```

## Fallback chain

1. **Consumer prop**(call-site,最優先)
2. **Context labels**(`labels[componentKey][labelKey]`)
3. **DS default**(fallback 參數,i18n-allow 的 CJK)

## 帶參數的句子 = 函式(2026-12-01,BL-086)

字表裡一個鍵的值可以是**字串**,也可以是**函式**(帶參數的句子:數字、名稱、日期插在句子裡,各語言語序不同)。函式的簽名照該元件 `labels` 同名鍵(例 `pagination.range: (start, end, total) => string`、`calendar.grid: (monthTitle) => string`、`tabs.overflowMenu: (count) => string`)。取值順序跟字串一樣走上面的 Fallback chain —— 修前 I18nProvider 只收字串,帶參數的句子只能經每個元件自己的 `labels` prop 換,產品每一處都要傳(workspace 38 張表)。

```tsx
<I18nProvider labels={{ pagination: { range: (s, e, t) => `${s}–${e} of ${t}`, pageSizeOption: (n) => `${n} / page` } }}>
```

- **句子裡的數字加千分位**:預設字裡每個數字都經 `lib/format-count.ts` 的 `formatCount`(5370 → 5,370;英文字表同一條),看得見的字數計數也是;頁碼按鈕不加;週數是編號不是數量,也不加,寫 `String(…)`【AI 推導 2026-12-29】。user 2026-12-23「加，現在做一做」(BL-875)。閘:`scripts/gates/static/i18n-hardcoded-cjk-invariant.mjs`(預設字的數字參數直接插進句子 → 紅)。
- **型別錯 = 不採用**:該給函式卻給了字串(或反過來)→ 用 DS 預設,開發模式警告一次,不丟例外。
- 世界級同做法:MUI X `localeText` 的函式項(`columnMenuAriaLabel: (columnName) => …`,<https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/constants/localeTextConstants.ts#L206>);MUI Material 語言包同(`labelDisplayedRows: ({ from, to, count }) => …`,<https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/locale/zhTW.ts#L28-L29>)。
- 元件內部:一整份 `labels` 預設字物件用 `resolveI18nLabels(t, '<componentKey>', 預設, labels)` / `useI18nLabels(…)`(逐鍵 prop → I18nProvider → 預設,字串與函式同一條路);單一個字用 `t('<componentKey>', '<鍵>', 預設)`。閘:`scripts/tools/i18n-labels-override-invariant.mjs` 的 F 段(provider 給函式、prop 勝過它、型別錯回預設、巢狀時外層的函式鍵照樣生效)與 `TB-i18n-menu`。

## 巢狀 provider 會合併(2026-11-27)

`I18nProvider` 包在另一個 `I18nProvider` 裡時,內層讀外層的 labels,**以 componentKey 為單位合併**:內層沒寫的 componentKey 照外層;同一個 componentKey 兩層都寫時以內層那一組為準(整組取代,不逐字合併 —— 要沿用外層同一組的其他字,內層那一組要寫齊)。例:app root 包整份英文字表,某一區再包 `{ dialog: { close: 'Dismiss' } }`,那一區裡 Pagination、Sidebar 等元件照樣是英文,只有 Dialog 的 × 換掉。修前內層整份取代外層,那一區裡其他元件全部退回 DS 預設中文(workspace H 組 H23)。閘:`scripts/tools/i18n-labels-override-invariant.mjs` 的 `I-nest-other-key` / `I-nest-same-key`。

## DS 內建英文字表 `EN_US_LABELS`(2026-12-01,BL-128)

```tsx
import { I18nProvider, EN_US_LABELS } from '@qijenchen/design-system'
<I18nProvider labels={EN_US_LABELS}><App /></I18nProvider>
```

- 涵蓋「全部可換的鍵」的每一個鍵(`satisfies I18nLabelCatalog`,少鍵 / 多鍵在 build 就紅)。用字原則(研究建議,user 2026-12-01「其他的部分照你建議」採用):句首大寫、拖曳讀屏念名稱 + 位置(永不念 id)、「AI agent」、錯誤訊息不加 Please;每個字的依據在 `en-us.ts` 註解。
- **篩選運算子**:整套逐字照 AG Grid release-36.3.0 advancedFilter(user 2026-12-01「篩選條件用字照你建議」;四家一手查證都不涵蓋 DS 全部運算子,AG Grid 缺口最少),AG Grid 沒有的兩個鍵(has_all_of「is all of」、相對日期「is within」)由 DS 照同一種小寫片語自補、逐個標明;覆蓋表 `./en-us-filter-operators.json`(規格 `../../components/DataTable/filter-operators.spec.md`「9. 換字與英文用字」英文那條)。
- 只換一部分、或在它上面改幾個字:`{ ...EN_US_LABELS, dialog: { ...EN_US_LABELS.dialog, close: 'Dismiss' } }`(巢狀 provider 以 componentKey 整組取代,見上方「巢狀 provider 會合併」)。
- 閘:`scripts/gates/browser/i18n-en-us-labels-invariant.mjs`(每個鍵都有英文、篩選運算子逐列對照上面的 AG Grid 覆蓋表(OP-AG)、值與函式樣本呼叫沒有中文、包 provider SSR 一批元件畫面沒有中文 + 不包的對照組)。

## 全部可換的鍵(2026-12-01,BL-087)

**DS 畫面看得到、讀屏念得到的每一個預設字都經 I18nProvider**(2026-12-01 前「逐元件 opt-in」,只有 17 個元件接上,其餘 357 處只能每個呼叫點傳參數或根本換不了,英文產品畫面默默出現中文)。

- **元件內部只有兩種寫法**:單一個字 `t('<componentKey>', '<鍵>', 中文預設)`;一整份 `labels` 預設字物件 `useI18nLabels('<componentKey>', 預設字物件, labels)` / `resolveI18nLabels(t, …)`。componentKey 與鍵寫字面字串。
- **閘**:`scripts/gates/static/i18n-hardcoded-cjk-invariant.mjs` —— 出貨原始碼裡畫面 / 讀屏看得到的中文不在上面兩種預設位置 → 紅(stories / demo / 探針、console / Error / 開發模式區塊 / componentMeta 不算;語法判不出的開發者訊息標 `i18n-dev-only: <理由>`)。
- **鍵清單與型別由原始碼機械產生**(`scripts/gates/static/i18n-label-catalog.mjs --write`;CI 跑 `--check` 比對):型別 `I18nLabelCatalog`(root 出口,`./i18n-label-catalog.ts`)列出每個 componentKey 的每個鍵與型別(字串或函式簽名)。下游整份字表寫成 `const labels = { … } satisfies I18nLabelCatalog`,少一個鍵、多一個不存在的鍵、型別不對在型別層就報 —— DS 新版多了鍵,沒補的字表編不過(= 缺鍵的訊號)。只換一部分照舊用 `I18nLabels`。
- 下表 = 同一份產生的鍵清單(不要手改;各元件 `labels` prop 的鍵名與這裡相同):

<!-- i18n-label-catalog:start(scripts/gates/static/i18n-label-catalog.mjs --write 產生,不要手改)-->

共 47 個 componentKey、491 個鍵(其中 85 個是函式 = 帶參數的句子,標 `()`;簽名見 `I18nLabelCatalog`,`./i18n-label-catalog.ts`)。

| componentKey | 鍵 |
|---|---|
| `account-menu` | `profile` · `settings` · `signOut` · `triggerAriaLabel` · `triggerWithStatus()` |
| `agent-panel` | `addAttachment` · `attachment()` · `cancel` · `closePanel` · `copy` · `decisionCancel` · `decisionClearSelection` · `decisionErrorMulti` · `decisionErrorOther` · `decisionErrorSingle` · `decisionNext` · `decisionOptionalSuffix` · `decisionOther` · `decisionOtherAriaLabel` · `decisionOtherPlaceholder` · `decisionPrevious` · `decisionRecommendedSuffix` · `decisionSubmit` · `delete` · `deleteConfirm()` · `deleteDialogTitle` · `dislike` · `fabDock` · `fabHome` · `fabOpen` · `fabTooltip` · `fabTooltipDock` · `historyEmptyText` · `historyLabel` · `historyListLabel` · `historySearchPlaceholder` · `like` · `messageInputLabel` · `newConversation` · `panelLabel` · `placeholder` · `rename` · `renameDialogTitle` · `renameErrorEmpty` · `renameNameLabel` · `resizePanel` · `responding` · `save` · `send` · `stopGenerating` · `titleDone` · `titleThinking` |
| `app-shell` | `closePanel` · `resizePanel()` · `skipLinks` · `skipToMain` |
| `avatar` | `badgeAriaLabel()` · `hoverTriggerLabel` · `nameWithBadge()` |
| `boolean-value` | `false` · `mixed` · `true` |
| `breadcrumb` | `navigation` · `showCollapsed` |
| `bulk-action-bar` | `ariaLabel` · `clear` · `count()` |
| `calendar` | `addEventSource` · `agenda()` · `agendaDayOf()` · `agendaEmpty` · `agendaFrom()` · `agendaNext()` · `agendaPrev()` · `agendaUntil()` · `allDay` · `allDayCell()` · `create` · `dateNavigator` · `day()` · `dayGrid()` · `dayNext` · `dayPrev` · `detailAllDay` · `detailCategory` · `detailCategoryPlaceholder` · `detailClose` · `detailDescription` · `detailDescriptionPlaceholder` · `detailEnd` · `detailErrorEndBeforeStart` · `detailLocation` · `detailLocationPlaceholder` · `detailStart` · `detailTitle` · `event()` · `goToDay()` · `goToMonth()` · `goToWeek()` · `grid()` · `more()` · `moreListClose` · `navigation` · `next` · `previous` · `slot()` · `today` · `todayPrefix` · `toolbar` · `toolbarMore` · `toolbarMoreApplied()` · `viewAgenda` · `viewDay` · `viewMonth` · `viewNav()` · `viewSwitch` · `viewSwitchMenu()` · `viewWeek` · `viewYear` · `weekGrid()` · `weekNext` · `weekNumber()` · `weekNumberHeader` · `weekPrev` · `year()` · `yearNext` · `yearPrev` |
| `carousel` | `dotsLabel` · `goToSlide()` · `next` · `previous` · `regionLabel` · `slideLabel()` |
| `chip` | `overflowMenu()` · `scrollLeft` · `scrollRight` |
| `coachmark` | `ariaLabel` · `doneLabel` · `finish` · `kindNewFeatures` · `kindTips` · `next` · `previous` · `skip` · `step()` |
| `combobox` | `clearAll` · `placeholder` · `searchAriaLabel` · `searchPlaceholder` · `unrestrictedLabel` |
| `command` | `dialogLabel` · `dialogTitle` · `listLabel` |
| `data-table` | `announcementSeparator` · `announceNone` · `announceOthersCleared` · `announceRemaining()` · `announceRemoved()` · `announceSorted()` · `announceSummary()` · `announceSummaryEntry()` · `ascending` · `autoFitColumnWidth` · `cancelSort` · `cellErrorCount()` · `collapseRow` · `columnMenu()` · `columnResizeHandle()` · `descending` · `editCell()` · `emptyState` · `expandRow` · `filterByColumn` · `hideColumn` · `moveRowAtFirst` · `moveRowAtLast` · `moveRowCancel` · `moveRowDialogTitle()` · `moveRowDown` · `moveRowNoParent` · `moveRowNotAllowed` · `moveRowNoTarget` · `moveRowParentDescription()` · `moveRowParentLabel` · `moveRowPositionBefore()` · `moveRowPositionLabel` · `moveRowPositionLast` · `moveRowSorted` · `moveRowSubmit` · `moveRowTo` · `moveRowUnnamed()` · `moveRowUp` · `priorityDescription()` · `rowDragDisabledReason` · `rowDragDisabledTooltip` · `rowDragHandle` · `rowDragHandleDisabled` · `rowLevel()` · `rowMoreActions` · `scrollRegion` · `selectAllVisibleRows` · `selectRow` · `sortAscending` · `sortDescending` · `toggleCell` |
| `data-table-column-visibility-panel` | `dragToReorder` · `emptyText` · `hideAll` · `hideAllDone` · `hideColumn` · `hideGroup` · `resetToDefault` · `resetToDefaultDone` · `searchAriaLabel` · `searchPlaceholder` · `showAll` · `showAllDone` · `showColumn` · `showGroup` · `title` |
| `data-table-filter-panel` | `addFilter` · `addGroup` · `addNestedFilter` · `and` · `clearAll` · `clearAllDone` · `close` · `conjunctionAriaLabel` · `deleteCondition` · `fieldAriaLabel` · `fieldPlaceholder` · `filterValueAriaLabel()` · `multiSelectEmptyText` · `multiSelectPlaceholder` · `numberPlaceholder` · `operatorAriaLabel` · `operatorContains` · `operatorDateIs` · `operatorDoesNotContain` · `operatorEndsWith` · `operatorEquals` · `operatorGt` · `operatorGte` · `operatorHasAllOf` · `operatorHasAnyOf` · `operatorHasNoneOf` · `operatorIs` · `operatorIsAfter` · `operatorIsAssigned` · `operatorIsBefore` · `operatorIsBetween` · `operatorIsFalse` · `operatorIsNot` · `operatorIsNotAssigned` · `operatorIsNotSet` · `operatorIsOnOrAfter` · `operatorIsOnOrBefore` · `operatorIsRelative` · `operatorIsSet` · `operatorIsTrue` · `operatorLt` · `operatorLte` · `operatorNotEquals` · `operatorPlaceholder` · `operatorStartsWith` · `operatorTextIs` · `operatorTextIsNot` · `or` · `peopleEmptyText` · `peoplePlaceholder` · `peopleSearchAriaLabel` · `peopleSearchPlaceholder` · `relativeDateGroupCurrent` · `relativeDateGroupFuture` · `relativeDateGroupPast` · `relativeDateLastMonth` · `relativeDateLastWeek` · `relativeDateNext30Days` · `relativeDateNext7Days` · `relativeDateNextMonth` · `relativeDateNextWeek` · `relativeDatePast30Days` · `relativeDatePast7Days` · `relativeDatePlaceholder` · `relativeDateThisMonth` · `relativeDateThisWeek` · `relativeDateToday` · `relativeDateTomorrow` · `relativeDateYesterday` · `removeEmptyGroup` · `resetToDefault` · `resetToDefaultDone` · `singleSelectPlaceholder` · `title` · `valuePlaceholder` · `where` |
| `data-table-sort-manager` | `addSort` · `ascending` · `clearAll` · `clearAllDone` · `close` · `deleteCondition` · `descending` · `directionAriaLabel` · `dragToReorder` · `fieldAriaLabel` · `resetToDefault` · `resetToDefaultDone` · `title` |
| `date-grid` | `monthDropdown` · `next` · `previous` · `selectedSuffix` · `todayPrefix` · `weekNumber()` · `weekNumberHeader` · `yearDropdown` |
| `date-picker` | `clear` · `clearRange` · `confirm` · `now` · `nowDisabledReason` · `panelLabel` · `rangeEndDateTimePlaceholder` · `rangeEndPlaceholder` · `rangeEndpointValue()` · `rangePanelLabel` · `rangeStartDateTimePlaceholder` · `rangeStartPlaceholder` · `today` |
| `dialog` | `back` · `close` · `closePane` |
| `drag-announcements` | `canceled()` · `instructions` · `kindColumn` · `kindItem` · `kindRow` · `kindSort` · `kindTab` · `moved()` · `movedOver()` · `movedToParent()` · `notOverTarget` · `pickedUp()` · `pickedUpPointer()` · `pointerInstructions` · `tabListInstructions` · `unchanged` |
| `field` | `characterCount()` · `characterCountOverLimit()` · `characterCountWithMax()` · `overLimitError()` |
| `file-item` | `actionAriaLabel()` · `download()` · `retry()` · `uploadProgress()` |
| `file-upload` | `buttonLabel` · `descriptionMultiple` · `descriptionSingle` · `fileListLabel` · `loadingTitle` · `removeAriaLabel()` · `title` |
| `file-viewer` | `close` · `descriptionLabel` · `descriptionPlaceholderEdit` · `descriptionPlaceholderReadOnly` · `detailPanel` · `detailPanelClose` · `detailsHeading` · `dialogTitle()` · `download` · `extensionFallback` · `fileInfoHeading` · `fileNameLabel` · `fileSizeLabel` · `fileTypeLabel` · `filmstripLabel` · `fitPage` · `fitWidth` · `imageLoadFailed` · `imageLoadFailedNoDownload` · `infoToggleCollapse` · `infoToggleExpand` · `nextFile` · `previewUnavailable()` · `previewUnavailableNoDownload()` · `previousFile` · `scrollLeft` · `scrollRight` · `zoomIn` · `zoomInput` · `zoomMenu` · `zoomOut` |
| `inline-edit` | `edit()` |
| `link-input` | `clear` · `editLink` · `errorText` · `opensInNewTab` |
| `notice` | `dismissAriaLabel` |
| `pagination` | `label` · `next` · `pageSize` · `pageSizeOption()` · `previous` · `range()` |
| `people-picker` | `emptyText` · `placeholder` · `remove()` · `searchAriaLabel` · `searchPlaceholder` |
| `popover` | `close` |
| `profile-card` | `audioCall` · `chat` · `employeeNumber` · `id` · `statusAway` · `statusBusy` · `statusDoNotDisturb` · `statusMessage` · `statusOffline` · `statusOnline` · `viewMore` |
| `rating` | `valueText()` |
| `select` | `clear` · `placeholder` · `searchAriaLabel` · `searchPlaceholder` |
| `select-menu` | `ariaLabel` · `createLabel()` · `deselectAllLabel` · `emptyText` · `listboxLabel` · `loadErrorText` · `loadingText` · `removalAnnouncement()` · `retryLabel` · `searchAriaLabel` · `searchHintText` · `searchPlaceholder` · `selectAllLabel` · `suggestionsLabel` · `unrestrictedLabel` |
| `sheet` | `close` |
| `sidebar` | `overlayTitle` · `resizeHandle` · `toggleAriaLabel` · `trigger` |
| `slider` | `maximum` · `minimum` · `thumb()` |
| `sortable-list` | `locked` |
| `split-button` | `more` |
| `steps` | `statusCompleted` · `statusCurrent` · `statusError` · `statusReachable` · `statusUpcoming` · `stepPosition()` |
| `tabs` | `overflowMenu()` · `scrollLeft` · `scrollRight` |
| `tag` | `remove()` |
| `time-picker` | `clear` · `confirm` · `hour` · `minute` · `now` · `nowDisabledReason` · `panelLabel` · `period` · `second` |
| `toast` | `announcementSeparator` · `containerAriaLabel` |
| `toolbar` | `more` · `moreApplied()` |
| `tree-view` | `blocked()` · `collapse` · `expand` · `instructions` · `moreActions` · `moved()` · `movedInside()` · `movedOut()` · `moveDown` · `moveInside` · `moveOut` · `moveUp` · `stepProxyCompleted` · `stepProxyError` |

<!-- i18n-label-catalog:end -->

## 世界級對照

- **Material MUI**:`createTheme({ locale })` — monolithic locale
- **Ant Design**:`<ConfigProvider locale={zhCN}>` — context inject locale
- **Carbon**:`<PrefixContext>` + locale 分離 — modular
- **Radix Primitives**:無 i18n layer,留給 consumer

本 DS 選「additive optional context」對齊 Ant / Carbon 彈性路徑:consumer 想要時包一次,不想要保持 prop API。
