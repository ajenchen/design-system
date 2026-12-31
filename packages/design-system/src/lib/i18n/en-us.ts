/**
 * EN_US_LABELS —— DS 提供的英文(美國)字表(BL-128,0.1.0-beta.158)。
 *
 * 用法:`<I18nProvider labels={EN_US_LABELS}>` 包在 app root(取值順序照 `./README.md`「Fallback chain」:個別元件的 prop 仍勝過它)。
 * 只換其中幾個字:`<I18nProvider labels={{ ...EN_US_LABELS, pagination: { ...EN_US_LABELS.pagination, next: 'Next' } }}>`
 *(巢狀 provider 以 componentKey 為單位合併,README「巢狀 provider 會合併」)。
 *
 * 名字:DS 既有的預設字常數都叫 `*_LABELS`(`DATA_TABLE_DEFAULT_LABELS`、`BULK_ACTION_BAR_DEFAULT_LABELS`…);語系代碼照世界級的寫法 ——
 * MUI 的語系物件 `enUS`(https://github.com/mui/material-ui/blob/v9.6.0/docs/data/material/guides/localization/localization.md 語言表 en-US → enUS)、
 * Ant Design 的 `en_US`(https://github.com/ant-design/ant-design/blob/6.7.2/docs/react/i18n.en-US.md)。
 *
 * 字從哪裡來(不是 AI 自己編的):每個字串照研究 158「DS 內建文字的英文版用字」(2026-12-01;研究檔路徑見待辦 BL-128 的證據列)
 * 第 3 節「英文建議」欄逐字;帶參數的句子照第 4 節的函式寫法 —— 複數只分 one / other(`n === 1 ? … : …`,MUI X 同寫法),
 * 插進句子的數字經 `toLocaleString('en-US')`(千分位)。D1 句首大寫、D2 拖曳讀屏念名稱 + 位置、永不念 id、D4「AI agent」、D5 錯誤訊息不加 Please
 * = 研究建議,user 2026-12-01「決策頁其他的部分照你建議」採用(經協調者轉述);篩選運算子不在此列 —— user 原話(BL-128 source)是
 * 「篩選面板的運算子確保就是找一家最世界級的設計且運算子種類不小於我們的,然後直接參考…」,user 2026-12-01「篩選條件用字照你建議」= 整套逐字照 AG Grid(四家一手查證都不涵蓋 DS 全部,AG Grid 缺口最少),
 * 見 `data-table-filter-panel` 那一組的註解與覆蓋表 `./en-us-filter-operators.json`。研究表沒有逐列的鍵照研究其他節的寫法:
 * `calendar.slot` / `data-table.announceSummaryEntry` / `file-viewer.dialogTitle` / `agent-panel.deleteConfirm` = 第 4 節函式;
 * `avatar.nameWithBadge` = 第 5 節第 5 點(兩段之間是英文逗號加空白,= 2026-12-01 前 avatar.tsx 寫死的 `${alt}, ${badge}`);
 * `profile-card.id` 預設本來就是英文「ID」(第 1 節);`date-picker.rangeEndpointValue` 同 `avatar.nameWithBadge` 的接法。
 * 研究沒有逐字給、由研究句型延伸的字標【AI 推導】寫在該組旁的註解(`drag-announcements`、`tree-view` 名字空白時的 item / folder /
 * parent level、`data-table.announcementSeparator`、`data-table-sort-manager` 方向選項的首字大寫)。
 *
 * 型別:`satisfies I18nLabelCatalog`(由原始碼機械產生的全部鍵,`./i18n-label-catalog.ts`;2026-12-01 起篩選運算子也有英文,不再有待定鍵),
 * 讓「少一個鍵 / 多一個不存在的鍵 / 該給函式卻給字串」在 build:lib 就紅 —— DS 新增一個可換的字,這份字表沒補就編不過。
 * 閘 `scripts/gates/browser/i18n-en-us-labels-invariant.mjs` 另外實際取值(不是空字串、不含中文;函式依參數型別造樣本呼叫,複數兩面都呼叫),
 * 並在 `<I18nProvider labels={EN_US_LABELS}>` 裡渲染一批元件,量畫面上的字與讀屏名稱沒有中文。
 */
import type { I18nLabelCatalog } from './i18n-label-catalog'

/** 插進句子的數字:千分位(研究 158 第 4 節「數字格式」,MUI X `footerRowSelected` 同寫法);編號(週數)不加,寫 `String(…)`,同 `../format-count.ts` */
let format: Intl.NumberFormat | undefined
const n = (value: number) => (format ??= new Intl.NumberFormat('en-US')).format(value)

// 換了上層的放下句:drag-announcements.movedToParent 與 tree-view 的 movedInside / movedOut 共用同一句(2026-12-06 BL-250 乙,
// user「可以，en-us 和 drag-announcements 的 BL-250 讀屏文案改成乙」;繁中預設同樣共用 DRAG_ANNOUNCEMENT_DEFAULT_LABELS.movedToParent)
const movedUnderParent = ({ kind, name, parent, topLevel, position, count }: { kind: string; name?: string; parent?: string; topLevel: boolean; position?: number; count?: number }) =>
  `Moved ${kind}${name ? ` ${name}` : ''} ${topLevel ? 'to the top level' : parent ? `under ${parent}` : 'under another row'}${position && count ? `, position ${n(position)} of ${n(count)}` : ''}`

/** DS 全部可換的字的英文(美國)版;鍵與型別 = `I18nLabelCatalog` */
// code-quality-allow: dead-export — public API surface(consumer 包 `<I18nProvider labels={EN_US_LABELS}>`;DS 內部沒有人 import 它)2026-12-01(BL-128)
export const EN_US_LABELS = {
  'account-menu': {
    profile: 'Profile',
    settings: 'Settings',
    signOut: 'Sign out',
    triggerAriaLabel: 'Account and settings',
    // 觸發鈕讀屏名 + 在線狀態(BL-423):兩段之間英文逗號加空白,同 avatar.nameWithBadge(研究 158 第 5 節第 5 點的接法)
    triggerWithStatus: (label, status) => `${label}, ${status}`,
  },
  'agent-panel': {
    addAttachment: 'Add attachment',
    attachment: (label) => `Attachment: ${label}`,
    cancel: 'Cancel',
    closePanel: 'Close panel',
    copy: 'Copy',
    decisionCancel: 'Cancel',
    decisionClearSelection: 'Clear selection',
    decisionErrorMulti: 'Select at least one option',
    decisionErrorOther: 'Enter another option',
    decisionErrorSingle: 'Select an option',
    decisionNext: 'Next',
    decisionOptionalSuffix: ' (optional)',
    decisionOther: 'Other',
    decisionOtherAriaLabel: 'Other (free text)',
    decisionOtherPlaceholder: 'Enter another option',
    decisionPrevious: 'Previous',
    decisionRecommendedSuffix: ' (recommended)',
    decisionSubmit: 'Submit',
    delete: 'Delete',
    deleteConfirm: (conversationTitle) => `Delete “${conversationTitle}”? This takes effect immediately and can’t be undone.`,
    deleteDialogTitle: 'Delete conversation',
    dislike: 'Dislike',
    fabDock: 'Shrink button',
    fabHome: 'Enlarge button',
    fabOpen: 'Open AI agent',
    fabTooltip: 'Ask me, or push me aside',
    fabTooltipDock: 'Open AI agent',
    historyEmptyText: 'No conversations',
    historyLabel: 'Conversation history',
    historyListLabel: 'Conversations',
    historySearchPlaceholder: 'Search conversations',
    like: 'Like',
    messageInputLabel: 'Message',
    newConversation: 'New conversation',
    panelLabel: 'AI agent',
    placeholder: 'Type a message…',
    rename: 'Rename',
    renameDialogTitle: 'Rename conversation',
    renameErrorEmpty: 'Enter a name',
    renameNameLabel: 'Name',
    resizePanel: 'Resize AI agent panel',
    responding: 'Responding',
    save: 'Save',
    send: 'Send',
    stopGenerating: 'Stop generating',
    titleDone: 'Thought process',
    titleThinking: 'Thinking',
  },
  'app-shell': {
    closePanel: 'Close',
    resizePanel: (panelTitle) => `Resize ${panelTitle}`,
    skipLinks: 'Skip links',
    skipToMain: 'Skip to main content',
  },
  avatar: {
    badgeAriaLabel: (count) => `${n(count)} unread`,
    hoverTriggerLabel: 'View profile',
    nameWithBadge: (name, badge) => `${name}, ${badge}`,
  },
  'boolean-value': {
    false: 'No',
    mixed: 'Partially selected',
    true: 'Yes',
  },
  breadcrumb: {
    navigation: 'Breadcrumbs',
    showCollapsed: 'Show path',
  },
  'bulk-action-bar': {
    ariaLabel: 'Bulk actions',
    clear: 'Clear selection',
    count: (count) => `${n(count)} selected`,
  },
  calendar: {
    // 合回時併入(包 B / C 的 CalendarAddEventSourceButton「新增來源」):照 DS 同一顆「加一筆」鈕的英文 Add filter / Add sort 寫法【AI 推導】
    addEventSource: 'Add source',
    agenda: (title) => `Agenda, ${title}`,
    agendaDayOf: (day, total) => `Day ${n(day)} of ${n(total)}`,
    agendaEmpty: 'No events',
    agendaFrom: (time) => `From ${time}`,
    agendaNext: (days) => `Next ${n(days)} ${days === 1 ? 'day' : 'days'}`,
    agendaUntil: (time) => `Until ${time}`,
    agendaPrev: (days) => `Previous ${n(days)} ${days === 1 ? 'day' : 'days'}`,
    allDay: 'All day',
    allDayCell: (fullDate, eventCount) => `${fullDate}, all day, ${n(eventCount)} ${eventCount === 1 ? 'event' : 'events'}`,
    create: 'New event',
    // CalendarDateNavigator 的讀屏名稱:Outlook 官方的名字「Date Navigator」(calendar-parts.spec.md「導覽小月曆」)【AI 推導】
    dateNavigator: 'Date navigator',
    day: (fullDate, eventCount) => `${fullDate}, ${n(eventCount)} ${eventCount === 1 ? 'event' : 'events'}`,
    dayGrid: (title) => `Day calendar, ${title}`,
    dayNext: 'Next day',
    dayPrev: 'Previous day',
    detailAllDay: 'All day',
    detailCategory: 'Category',
    detailCategoryPlaceholder: 'Select category…',
    detailClose: 'Close',
    detailDescription: 'Description',
    detailDescriptionPlaceholder: 'Add description…',
    detailEnd: 'End',
    detailErrorEndBeforeStart: 'End can’t be before start',
    detailLocation: 'Location',
    detailLocationPlaceholder: 'Add location…',
    detailStart: 'Start',
    detailTitle: 'Title',
    event: (title, when, allDay) => `${title}, ${when}${allDay ? ', all day' : ''}`,
    goToDay: (fullDate) => `${fullDate}, go to day view`,
    goToMonth: (monthTitle) => `${monthTitle}, go to month view`,
    goToWeek: (week) => `Week ${String(week)}, go to week view`,
    grid: (monthTitle) => `Month calendar, ${monthTitle}`,
    more: (fullDate, count) => `${fullDate}, ${n(count)} more ${count === 1 ? 'event' : 'events'}`,
    moreListClose: 'Close',
    navigation: 'Calendar month navigation',
    next: 'Next month',
    previous: 'Previous month',
    slot: (fullDate, time) => `${fullDate} ${time}`,
    today: 'Today',
    todayPrefix: 'Today, ',
    viewAgenda: 'Agenda',
    viewDay: 'Day',
    viewMonth: 'Month',
    viewNav: (viewName) => `${viewName} calendar navigation`,
    viewSwitch: 'View',
    // 窄寬的檢視下拉鈕:照 Primer SegmentedControl dropdown 的 `${selected}, ${ariaLabel}`【AI 推導】
    viewSwitchMenu: (viewName) => `${viewName}, View`,
    toolbarMore: 'More actions',
    toolbarMoreApplied: (label, applied) => `${label} (applied: ${applied.join(', ')})`,
    toolbar: 'Calendar toolbar',
    viewWeek: 'Week',
    viewYear: 'Year',
    weekGrid: (title) => `Week calendar, ${title}`,
    weekNext: 'Next week',
    weekNumber: (week) => `Week ${String(week)}`,
    weekNumberHeader: 'W',
    weekPrev: 'Previous week',
    year: (title) => `Year calendar, ${title}`,
    yearNext: 'Next year',
    yearPrev: 'Previous year',
  },
  carousel: {
    dotsLabel: 'Slides',
    goToSlide: (position) => `Go to slide ${n(position)}`,
    next: 'Next slide',
    previous: 'Previous slide',
    regionLabel: 'Carousel',
    slideLabel: (position, total) => `Slide ${n(position)} of ${n(total)}`,
  },
  chip: {
    overflowMenu: (count) => `Option menu (${n(count)} ${count === 1 ? 'option' : 'options'})`,
    scrollLeft: 'Scroll left',
    scrollRight: 'Scroll right',
  },
  coachmark: {
    ariaLabel: 'Tip',
    doneLabel: 'Got it',
    finish: 'Finish',
    kindNewFeatures: 'New features',
    kindTips: 'Tips',
    next: 'Next',
    previous: 'Previous',
    skip: 'Skip',
    step: (current, total) => `Step ${n(current)} of ${n(total)}`,
  },
  combobox: {
    clearAll: 'Clear all',
    placeholder: 'Select…',
    searchAriaLabel: 'Search options',
    searchPlaceholder: 'Search…',
    unrestrictedLabel: 'Any',
  },
  command: {
    dialogLabel: 'Search commands',
    dialogTitle: 'Command palette',
    listLabel: 'Options',
  },
  'data-table': {
    announceNone: 'Not sorted',
    announceOthersCleared: 'Sorting on other columns cleared',
    announceRemaining: (column, direction) => `Now sorted by ${column} in ${direction} order`,
    announceRemoved: (column) => `Sorting removed from ${column}`,
    announceSorted: (column, direction) => `Sorted by ${column} in ${direction} order`,
    announceSummary: (count, entries) => `Sorted by ${n(count)} ${count === 1 ? 'column' : 'columns'}: ${entries}`,
    announceSummaryEntry: (priority, column, direction) => `${n(priority)}. ${column}, ${direction}`,
    // 播報句與句、排序清單項與項之間的接字【AI 推導】:清單項本身是「1. Name, ascending」(研究 158 第 4 節,項內已用逗號),
    // 項與項之間再用逗號會念不清 → 用句點加空白;同 Toast 的 `toast.announcementSeparator`(研究 #428,sort-cycle.ts 註解:同一件事)
    announcementSeparator: '. ',
    ascending: 'ascending',
    autoFitColumnWidth: 'Autosize column',
    cancelSort: 'Clear sort',
    cellErrorCount: (count) => `${n(count)} ${count === 1 ? 'cell has an error' : 'cells have errors'}`,
    collapseRow: 'Collapse',
    columnMenu: (column) => `${column} column menu`,
    columnResizeHandle: (column) => `Resize ${column} column`,
    descending: 'descending',
    // 格內控件沒有名字時只念動作(研究 158 第 4 節:「沒有名稱時 `Edit`」)
    editCell: (name) => (name ? `Edit ${name}` : 'Edit'),
    emptyState: 'No data',
    expandRow: 'Expand',
    filterByColumn: 'Filter by this column…',
    hideColumn: 'Hide column',
    // 列選單的搬移項與「移到…」對話框(2026-12-04 BL-084 + BL-029);對話框字眼照 Atlassian 樹狀範例 move-dialog(Move / Parent / No parent / Position / Cancel)
    moveRowAtFirst: 'Already first',
    moveRowAtLast: 'Already last',
    moveRowCancel: 'Cancel',
    moveRowDialogTitle: (name) => (name ? `Move ${name}` : 'Move row'),
    moveRowDown: 'Move down',
    moveRowNoParent: 'No parent',
    moveRowNoTarget: 'No row can take this one',
    moveRowNotAllowed: 'Can’t move to this position',
    moveRowParentDescription: (parent) => `Under ${parent}`,
    moveRowParentLabel: 'Parent',
    moveRowPositionBefore: (name, position) => (name ? `Before ${name}` : `Position ${n(position)}`),
    moveRowPositionLabel: 'Position',
    moveRowPositionLast: 'Last',
    moveRowSorted: 'Rows can’t be moved while sorted. Clear sorting to move.',
    moveRowSubmit: 'Move',
    moveRowTo: 'Move to…',
    moveRowUnnamed: (position) => `Row ${n(position)}`,
    moveRowUp: 'Move up',
    priorityDescription: (priority) => `Sort priority ${n(priority)}`,
    rowDragDisabledReason: 'This row can’t be moved',
    rowDragDisabledTooltip: 'Rows can’t be reordered while sorted. Clear sorting to reorder.',
    rowDragHandle: 'Drag to reorder row',
    rowDragHandleDisabled: 'Can’t reorder while sorted',
    rowLevel: (level) => `Level ${n(level)}`,
    rowMoreActions: 'More actions',
    scrollRegion: 'Table content, scrollable',
    selectAllVisibleRows: 'Select all visible rows',
    selectRow: 'Select row',
    sortAscending: 'Sort ascending',
    sortDescending: 'Sort descending',
    toggleCell: 'Toggle',
  },
  'data-table-column-visibility-panel': {
    dragToReorder: 'Drag to reorder',
    hideAll: 'Hide all',
    hideAllDone: 'All columns hidden',
    hideColumn: 'Hide column',
    resetToDefault: 'Reset',
    resetToDefaultDone: 'Columns reset to default',
    searchAriaLabel: 'Search columns',
    searchPlaceholder: 'Search columns…',
    emptyText: 'No matching columns',
    showAll: 'Show all',
    showAllDone: 'All columns shown',
    showColumn: 'Show column',
    hideGroup: 'Hide group',
    showGroup: 'Show group',
    title: 'Columns',
  },
  // Where / And / Or 照 MUI X 英文(研究 158 第 1 節;中文預設 2026-12-01 起「當 / 且 / 或」)。
  // 運算子(`operator*` 30 個鍵)整套逐字取自 AG Grid release-36.3.0 advancedFilter(user 2026-12-01「篩選條件用字照你建議」,BL-128):
  // 覆蓋表 = `./en-us-filter-operators.json`(DS 鍵 → AG Grid 鍵與行號、逐字);AG Grid 沒有的兩個鍵標「AG Grid 沒有,DS 自己的字」——
  // operatorHasAllOf「is all of」、operatorIsRelative「is within」(日期不晚於 / 不早於是 AG Grid 原字 <= / >=;2026-12-01 協調者更正,原先誤列為例外)。
  // 閘 scripts/gates/browser/i18n-en-us-labels-invariant.mjs OP-AG:這裡的字 = 覆蓋表 = 表裡記錄的 AG Grid 原文,例外只准這兩個。
  'data-table-filter-panel': {
    operatorContains: 'contains',
    operatorDoesNotContain: 'does not contain',
    operatorTextIs: 'equals',
    operatorTextIsNot: 'does not equal',
    operatorStartsWith: 'begins with',
    operatorEndsWith: 'ends with',
    operatorIsNotSet: 'is blank',
    operatorIsSet: 'is not blank',
    operatorIsNotAssigned: 'is blank',
    operatorIsAssigned: 'is not blank',
    operatorEquals: '=',
    operatorNotEquals: '!=',
    operatorGt: '>',
    operatorGte: '>=',
    operatorLt: '<',
    operatorLte: '<=',
    operatorDateIs: '=',
    operatorIsBefore: '<',
    operatorIsAfter: '>',
    operatorIsOnOrBefore: '<=',
    operatorIsOnOrAfter: '>=',
    operatorIsBetween: 'is between',
    operatorIsRelative: 'is within', // AG Grid 沒有,DS 自己的字
    operatorIs: 'is any of',
    operatorIsNot: 'is none of',
    operatorHasAnyOf: 'is any of',
    operatorHasNoneOf: 'is none of',
    operatorHasAllOf: 'is all of', // AG Grid 沒有,DS 自己的字
    operatorIsTrue: 'is true',
    operatorIsFalse: 'is false',
    addFilter: 'Add filter',
    addGroup: 'Add filter group',
    addNestedFilter: 'Add nested filter',
    and: 'And',
    clearAll: 'Clear all',
    clearAllDone: 'All filters cleared',
    close: 'Close',
    conjunctionAriaLabel: 'Logic operator (shared within group)',
    deleteCondition: 'Delete',
    fieldAriaLabel: 'Filter column',
    fieldPlaceholder: 'Select column',
    filterValueAriaLabel: (columnLabel) => (columnLabel ? `${columnLabel} filter value` : 'Filter value'),
    multiSelectEmptyText: 'No matching values',
    multiSelectPlaceholder: 'Select values…',
    numberPlaceholder: 'Enter number…',
    operatorAriaLabel: 'Filter operator',
    operatorPlaceholder: 'Operator',
    or: 'Or',
    peopleEmptyText: 'No matching people',
    peoplePlaceholder: 'Select people',
    peopleSearchAriaLabel: 'Search people to filter',
    peopleSearchPlaceholder: 'Search people…',
    relativeDateGroupCurrent: 'Current',
    relativeDateGroupFuture: 'Future',
    relativeDateGroupPast: 'Past',
    relativeDateLastMonth: 'Last month',
    relativeDateLastWeek: 'Last week',
    relativeDateNext30Days: 'Next 30 days',
    relativeDateNext7Days: 'Next 7 days',
    relativeDateNextMonth: 'Next month',
    relativeDateNextWeek: 'Next week',
    relativeDatePast30Days: 'Past 30 days',
    relativeDatePast7Days: 'Past 7 days',
    relativeDatePlaceholder: 'Select relative date',
    relativeDateThisMonth: 'This month',
    relativeDateThisWeek: 'This week',
    relativeDateToday: 'Today',
    relativeDateTomorrow: 'Tomorrow',
    relativeDateYesterday: 'Yesterday',
    removeEmptyGroup: 'Remove empty group',
    resetToDefault: 'Reset',
    resetToDefaultDone: 'Filters reset to default',
    singleSelectPlaceholder: 'Select value',
    title: 'Filters',
    valuePlaceholder: 'Enter value…',
    where: 'Where',
  },
  'data-table-sort-manager': {
    addSort: 'Add sort',
    // 方向下拉的兩個選項:字取研究 #271 / #272(預設字同 `data-table.ascending` / `.descending`);那兩列是插在句子中間的小寫,
    // 這裡是獨立的選項 → 依 D1 句首大寫【AI 推導】
    ascending: 'Ascending',
    clearAll: 'Clear all',
    clearAllDone: 'All sorts cleared',
    close: 'Close',
    deleteCondition: 'Delete',
    descending: 'Descending',
    directionAriaLabel: 'Sort direction',
    dragToReorder: 'Drag to reorder',
    fieldAriaLabel: 'Sort column',
    resetToDefault: 'Reset',
    resetToDefaultDone: 'Sort reset to default',
    title: 'Sort',
  },
  'date-picker': {
    clear: 'Clear date',
    clearRange: 'Clear date range',
    confirm: 'OK',
    now: 'Now',
    nowDisabledReason: 'Today is unavailable',
    panelLabel: 'Choose date',
    // 起訖兩格:DS 預設本來就是英文(研究 158 第 5 節第 6 點 Start date / End date,MUI X 同字);帶時間的兩格沿用 DS 預設原字
    rangeEndDateTimePlaceholder: 'End date time',
    rangeEndPlaceholder: 'End date',
    // 端點名 + 已選值的讀屏名:兩段之間英文逗號加空白(同 avatar.nameWithBadge;研究 158 第 5 節第 5 點)
    rangeEndpointValue: (endpoint, value) => `${endpoint}, ${value}`,
    rangePanelLabel: 'Choose date range',
    rangeStartDateTimePlaceholder: 'Start date time',
    rangeStartPlaceholder: 'Start date',
    today: 'Today',
  },
  'date-grid': {
    monthDropdown: 'Choose a month',
    next: 'Next month',
    previous: 'Previous month',
    selectedSuffix: ', selected',
    todayPrefix: 'Today, ',
    weekNumber: (weekNumber) => `Week ${String(weekNumber)}`,
    weekNumberHeader: 'Week number',
    yearDropdown: 'Choose a year',
  },
  dialog: {
    back: 'Back',
    close: 'Close',
    closePane: 'Close panel',
  },
  // 拖曳播報(D2:念名稱 + 位置、永不念 id;沒有名稱時省掉名稱)。研究 158 第 4 節與 #446–#452 的句型;
  // instructions / pickedUp 的「Space or Enter」、canceled 句首種類字大寫(D1)、moved 沒有位置、movedOver 只有位置 / 都沒有的三種寫法
  // 【AI 推導,研究 158 句型延伸;協調者判定】—— 中文已統一成「空白鍵或 Enter」(dnd-kit 6.3.1 defaultKeyboardCodes 的 start / end 都含 Space 與 Enter)
  'drag-announcements': {
    canceled: ({ kind, name }) => `Move canceled. ${kind.charAt(0).toUpperCase()}${kind.slice(1)}${name ? ` ${name}` : ''} returned to its original position.`,
    instructions: 'Press Space or Enter to pick up. Use the arrow keys to move, then press Space or Enter again to drop. Press Escape to cancel.',
    kindColumn: 'column',
    kindItem: 'item',
    kindRow: 'row',
    kindSort: 'sort',
    kindTab: 'tab',
    // destination(放到另一個容器,BL-184)= 下游回報原例「Moved P9-4 to In progress」;React Aria en-US dropOnItem「Drop on {itemText}」同以落點容器為受詞
    // (https://github.com/adobe/react-spectrum/blob/cdffc68fd13db922ddbf497d94d1c6d83e0bb1c5/packages/react-aria/intl/dnd/en-US.json#L25)
    moved: ({ kind, name, destination, position, count }) =>
      `Moved ${kind}${name ? ` ${name}` : ''}${destination ? ` to ${destination}` : ''}${position && count ? `${destination ? ',' : ' to'} position ${n(position)} of ${n(count)}` : ''}`,
    // 樹狀表格換了上層(DragOutcome.destination 的 `{ parent }`,BL-084)
    movedToParent: movedUnderParent,
    // placement(可排序清單才有)= React Aria en-US insertBefore「Insert before {itemText}」/ insertAfter 的 before / after(BL-171)
    movedOver: ({ name, position, placement }) => {
      const where = placement === 'before' ? 'before' : placement === 'after' ? 'after' : 'over'
      return name ? `Moved ${where} ${name}` : position ? `Moved ${where} item ${n(position)}` : 'Over a drop target'
    },
    notOverTarget: 'Not over a drop target',
    pickedUp: ({ kind, name }) => `Picked up ${kind}${name ? ` ${name}` : ''}. Use the arrow keys to move, press Space or Enter to drop, or press Escape to cancel.`,
    pickedUpPointer: ({ kind, name }) => `Picked up ${kind}${name ? ` ${name}` : ''}. Release to drop, or press Escape to cancel.`,
    tabListInstructions: 'Press Ctrl+Shift+Page Up to move the tab left, or Ctrl+Shift+Page Down to move it right.',
    // keyboard: 'none'(只有指標拖曳):句型同 pickedUpPointer「Release to drop」,不教任何鍵
    pointerInstructions: 'Drag to where you want it, then release to drop.',
    unchanged: 'Order unchanged',
  },
  field: {
    characterCount: (count) => `${n(count)} ${count === 1 ? 'character' : 'characters'}`,
    characterCountWithMax: (count, max) => `${n(count)} of ${n(max)} characters used`,
    // 超過上限的兩句(合回時與包 FD「超過上限」併入,BL-087):研究 158 沒有逐列,照上面兩句的寫法延伸【AI 推導】
    characterCountOverLimit: (count, over) => `${n(count)} ${count === 1 ? 'character' : 'characters'} used, ${n(over)} over the limit`,
    overLimitError: (over) => `${n(over)} ${over === 1 ? 'character' : 'characters'} over the limit`,
  },
  'file-item': {
    actionAriaLabel: (fileName) => `Open ${fileName}`,
    download: (fileName) => `Download ${fileName}`,
    retry: (fileName) => `Retry ${fileName}`,
    uploadProgress: (fileName) => `${fileName} upload progress`,
  },
  'file-upload': {
    buttonLabel: 'Choose file',
    descriptionMultiple: 'You can upload multiple files at once',
    descriptionSingle: 'Upload one file at a time',
    fileListLabel: 'Uploaded files',
    loadingTitle: 'Uploading…',
    removeAriaLabel: (name) => `Remove ${name}`,
    title: 'Drag files here, or click to choose',
  },
  'file-viewer': {
    close: 'Close viewer',
    descriptionLabel: 'Description',
    descriptionPlaceholderEdit: 'Add a description for this file…',
    descriptionPlaceholderReadOnly: 'No description',
    detailPanel: 'File details',
    detailPanelClose: 'Close details',
    detailsHeading: 'Details',
    dialogTitle: (fileName) => `File viewer: ${fileName}`,
    download: 'Download file',
    extensionFallback: 'File',
    fileInfoHeading: 'File info',
    fileNameLabel: 'File name',
    fileSizeLabel: 'Size',
    fileTypeLabel: 'Type',
    filmstripLabel: 'Files',
    fitPage: 'Fit to page',
    fitWidth: 'Fit to width',
    imageLoadFailed: 'This image couldn’t be loaded. Download it to view.',
    imageLoadFailedNoDownload: 'This image couldn’t be loaded.',
    infoToggleCollapse: 'Collapse details panel',
    infoToggleExpand: 'Expand details panel',
    nextFile: 'Next file',
    previewUnavailable: (mimeType) => `This file type (${mimeType}) can’t be previewed in the browser. Download it to view.`,
    previewUnavailableNoDownload: (mimeType) => `This file type (${mimeType}) can’t be previewed in the browser.`,
    previousFile: 'Previous file',
    scrollLeft: 'Scroll left',
    scrollRight: 'Scroll right',
    zoomIn: 'Zoom in',
    zoomInput: 'Zoom level',
    zoomMenu: 'Open zoom menu',
    zoomOut: 'Zoom out',
  },
  'inline-edit': {
    edit: (name) => (name ? `Edit ${name}` : 'Edit'),
  },
  'link-input': {
    clear: 'Clear URL',
    editLink: 'Edit link',
    errorText: 'Enter a URL, such as acme.com',
    opensInNewTab: ' (opens in a new tab)',
  },
  notice: {
    dismissAriaLabel: 'Close notification',
  },
  pagination: {
    label: 'Pagination',
    next: 'Next page',
    pageSize: 'Items per page',
    pageSizeOption: (size) => `${n(size)} / page`,
    previous: 'Previous page',
    range: (start, end, total) => `${n(start)}–${n(end)} of ${n(total)} ${total === 1 ? 'item' : 'items'}`,
  },
  'people-picker': {
    emptyText: 'No people',
    placeholder: 'Select people',
    remove: (name) => `Remove ${name}`,
    searchAriaLabel: 'Search people',
    searchPlaceholder: 'Search people…',
  },
  popover: {
    close: 'Close',
  },
  'profile-card': {
    audioCall: 'Audio call',
    chat: 'Message',
    employeeNumber: 'Employee number',
    id: 'ID',
    statusAway: 'Away',
    statusBusy: 'Busy',
    statusDoNotDisturb: 'Do not disturb',
    statusMessage: 'Status message',
    statusOffline: 'Offline',
    statusOnline: 'Online',
    viewMore: 'View more',
  },
  rating: {
    valueText: (value, max) => `${n(value)} of ${n(max)} ${max === 1 ? 'star' : 'stars'}`,
  },
  select: {
    clear: 'Clear selection',
    placeholder: 'Select…',
    searchAriaLabel: 'Search options',
    searchPlaceholder: 'Search…',
  },
  'select-menu': {
    ariaLabel: 'Options',
    createLabel: (query) => `Use “${query}”`,
    deselectAllLabel: 'Deselect all',
    emptyText: 'No options',
    listboxLabel: 'Options',
    loadErrorText: 'Couldn’t load options. Retry',
    loadingText: 'Loading options',
    removalAnnouncement: (label) => `${label} removed`,
    retryLabel: 'Retry',
    searchAriaLabel: 'Search options',
    searchHintText: 'Type to search',
    searchPlaceholder: 'Search…',
    selectAllLabel: 'Select all',
    suggestionsLabel: 'Suggestions',
    unrestrictedLabel: 'Any',
  },
  sheet: {
    close: 'Close',
  },
  sidebar: {
    overlayTitle: 'Menu',
    resizeHandle: 'Resize menu',
    toggleAriaLabel: 'Expand or collapse',
    trigger: 'Toggle sidebar',
  },
  // 'Minimum' / 'Maximum' / 'Value N of M' 逐字照 Radix Slider 內建的把手名稱(@radix-ui/react-slider getLabel)
  slider: {
    maximum: 'Maximum',
    minimum: 'Minimum',
    thumb: (position, total) => `Value ${n(position)} of ${n(total)}`,
  },
  'sortable-list': {
    // 鎖定的列:把手位那顆鎖頭的名字【AI 推導】
    locked: 'Locked',
  },
  'split-button': {
    // 分割按鈕箭頭那一半的名字(產品沒傳 menuLabel 時)
    more: 'More options',
  },
  steps: {
    statusCompleted: 'Completed',
    statusCurrent: 'In progress',
    statusError: 'Error',
    statusReachable: 'Not started',
    statusUpcoming: 'Not started',
    stepPosition: (step, total, status) => `Step ${n(step)} of ${n(total)}, ${status}`,
  },
  tabs: {
    overflowMenu: (count) => `Tab menu (${n(count)} ${count === 1 ? 'tab' : 'tabs'})`,
    scrollLeft: 'Scroll left',
    scrollRight: 'Scroll right',
  },
  tag: {
    remove: (name) => (name ? `Remove ${name}` : 'Remove'),
  },
  // 鍵盤重排播報:研究 158 #430–#439 與第 4 節函式;名字是空字串時的 item / folder / parent level(中文「項目 / 資料夾 / 上一層」)【AI 推導,研究句型延伸】
  'tree-view': {
    blocked: ({ reason, targetLabel }) =>
      reason === 'top'
        ? 'Already at the top'
        : reason === 'bottom'
          ? 'Already at the bottom'
          : reason === 'root'
            ? 'Already at the top level'
            : targetLabel
              ? `Can’t move into ${targetLabel}: not a folder`
              : 'Can’t move here',
    collapse: 'Collapse',
    expand: 'Expand',
    instructions: 'Press Cmd (Ctrl)+Shift+Arrow keys to reorder items',
    // 列的 ⋯ 搬移選單(2026-12-04,tree-view.spec.md「點得到的替代路徑」):Move up / Move down / More actions 同 DataTable 列選單的英文;
    // 移入 / 移出兩項照中文字面譯【AI 推導,研究 158 之後新增的鍵】
    moreActions: 'More actions',
    moveDown: 'Move down',
    moveInside: 'Move into folder above',
    moveOut: 'Move out one level',
    moveUp: 'Move up',
    moved: ({ label, targetLabel, position, index, count }) =>
      `Moved ${label || 'item'} ${position} ${targetLabel || 'item'}, item ${n(index)} of ${n(count)}`,
    // 換了上層與指標拖曳、DataTable 樹狀搬移同一句(movedUnderParent;2026-12-06 BL-250 乙)
    movedInside: ({ label, folderLabel, index, count }) =>
      movedUnderParent({ kind: 'item', name: label, parent: folderLabel || undefined, topLevel: false, position: index, count }),
    movedOut: ({ label, newParentLabel, topLevel, index, count }) =>
      movedUnderParent({ kind: 'item', name: label, parent: newParentLabel || undefined, topLevel, position: index, count }),
    stepProxyCompleted: 'All completed',
    stepProxyError: 'Contains errors',
  },
  'time-picker': {
    clear: 'Clear time',
    confirm: 'OK',
    hour: 'Hour',
    minute: 'Minute',
    now: 'Now',
    nowDisabledReason: 'The current time is unavailable',
    panelLabel: 'Select time',
    period: 'AM/PM',
    second: 'Second',
  },
  toast: {
    announcementSeparator: '. ',
    containerAriaLabel: 'Notifications',
  },
  toolbar: {
    // 同 calendar.toolbarMore(工具列末端「⋯」同一句)
    more: 'More actions',
    moreApplied: (label, applied) => `${label} (applied: ${applied.join(', ')})`,
  },
} satisfies I18nLabelCatalog
