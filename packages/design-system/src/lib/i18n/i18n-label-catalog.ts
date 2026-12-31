// 自動產生 —— `node scripts/gates/static/i18n-label-catalog.mjs --write`;不要手改(CI 跑 `--check` 比對原始碼)。
// 鍵與型別由原始碼裡的 t() / resolveI18nLabels / useI18nLabels 呼叫機械讀出(scripts/lib/i18n-catalog.mjs;lib/i18n/README.md「全部可換的鍵」)。

/**
 * DS 全部可換的字:componentKey → 鍵 → 型別(字串,或帶參數的句子的函式簽名)。
 * 下游整份字表寫成 `const labels = { … } satisfies I18nLabelCatalog`,少一個鍵、多一個不存在的鍵、
 * 型別不對(該給函式卻給字串)在型別層就報;只換一部分的照舊用 `I18nLabels` / `Partial`。
 * 新版 DS 多了鍵 → 這個型別跟著多,沒補的字表編不過(= 「缺鍵」的訊號,BL-087 (a))。
 */
export interface I18nLabelCatalog {
  'account-menu': {
    profile: string
    settings: string
    signOut: string
    triggerAriaLabel: string
    triggerWithStatus: (label: string, status: string) => string
  }
  'agent-panel': {
    addAttachment: string
    attachment: (label: string) => string
    cancel: string
    closePanel: string
    copy: string
    decisionCancel: string
    decisionClearSelection: string
    decisionErrorMulti: string
    decisionErrorOther: string
    decisionErrorSingle: string
    decisionNext: string
    decisionOptionalSuffix: string
    decisionOther: string
    decisionOtherAriaLabel: string
    decisionOtherPlaceholder: string
    decisionPrevious: string
    decisionRecommendedSuffix: string
    decisionSubmit: string
    delete: string
    deleteConfirm: (conversationTitle: string) => string
    deleteDialogTitle: string
    dislike: string
    fabDock: string
    fabHome: string
    fabOpen: string
    fabTooltip: string
    fabTooltipDock: string
    historyEmptyText: string
    historyLabel: string
    historyListLabel: string
    historySearchPlaceholder: string
    like: string
    messageInputLabel: string
    newConversation: string
    panelLabel: string
    placeholder: string
    rename: string
    renameDialogTitle: string
    renameErrorEmpty: string
    renameNameLabel: string
    resizePanel: string
    responding: string
    save: string
    send: string
    stopGenerating: string
    titleDone: string
    titleThinking: string
  }
  'app-shell': {
    closePanel: string
    resizePanel: (panelTitle: string) => string
    skipLinks: string
    skipToMain: string
  }
  avatar: {
    badgeAriaLabel: (count: number) => string
    hoverTriggerLabel: string
    nameWithBadge: (name: string, badge: string) => string
  }
  'boolean-value': {
    false: string
    mixed: string
    true: string
  }
  breadcrumb: {
    navigation: string
    showCollapsed: string
  }
  'bulk-action-bar': {
    ariaLabel: string
    clear: string
    count: (n: number) => string
  }
  calendar: {
    addEventSource: string
    agenda: (title: string) => string
    agendaDayOf: (day: number, total: number) => string
    agendaEmpty: string
    agendaFrom: (time: string) => string
    agendaNext: (days: number) => string
    agendaPrev: (days: number) => string
    agendaUntil: (time: string) => string
    allDay: string
    allDayCell: (fullDate: string, eventCount: number) => string
    create: string
    dateNavigator: string
    day: (fullDate: string, eventCount: number) => string
    dayGrid: (title: string) => string
    dayNext: string
    dayPrev: string
    detailAllDay: string
    detailCategory: string
    detailCategoryPlaceholder: string
    detailClose: string
    detailDescription: string
    detailDescriptionPlaceholder: string
    detailEnd: string
    detailErrorEndBeforeStart: string
    detailLocation: string
    detailLocationPlaceholder: string
    detailStart: string
    detailTitle: string
    event: (title: string, when: string, allDay: boolean) => string
    goToDay: (fullDate: string) => string
    goToMonth: (monthTitle: string) => string
    goToWeek: (week: number) => string
    grid: (monthTitle: string) => string
    more: (fullDate: string, count: number) => string
    moreListClose: string
    navigation: string
    next: string
    previous: string
    slot: (fullDate: string, time: string) => string
    today: string
    todayPrefix: string
    toolbar: string
    toolbarMore: string
    toolbarMoreApplied: (label: string, applied: string[]) => string
    viewAgenda: string
    viewDay: string
    viewMonth: string
    viewNav: (viewName: string) => string
    viewSwitch: string
    viewSwitchMenu: (viewName: string) => string
    viewWeek: string
    viewYear: string
    weekGrid: (title: string) => string
    weekNext: string
    weekNumber: (week: number) => string
    weekNumberHeader: string
    weekPrev: string
    year: (title: string) => string
    yearNext: string
    yearPrev: string
  }
  carousel: {
    dotsLabel: string
    goToSlide: (position: number) => string
    next: string
    previous: string
    regionLabel: string
    slideLabel: (position: number, total: number) => string
  }
  chip: {
    overflowMenu: (count: number) => string
    scrollLeft: string
    scrollRight: string
  }
  coachmark: {
    ariaLabel: string
    doneLabel: string
    finish: string
    kindNewFeatures: string
    kindTips: string
    next: string
    previous: string
    skip: string
    step: (current: number, total: number) => string
  }
  combobox: {
    clearAll: string
    placeholder: string
    searchAriaLabel: string
    searchPlaceholder: string
    unrestrictedLabel: string
  }
  command: {
    dialogLabel: string
    dialogTitle: string
    listLabel: string
  }
  'data-table': {
    announcementSeparator: string
    announceNone: string
    announceOthersCleared: string
    announceRemaining: (column: string, direction: string) => string
    announceRemoved: (column: string) => string
    announceSorted: (column: string, direction: string) => string
    announceSummary: (count: number, entries: string) => string
    announceSummaryEntry: (priority: number, column: string, direction: string) => string
    ascending: string
    autoFitColumnWidth: string
    cancelSort: string
    cellErrorCount: (count: number) => string
    collapseRow: string
    columnMenu: (column: string) => string
    columnResizeHandle: (column: string) => string
    descending: string
    editCell: (name: string) => string
    emptyState: string
    expandRow: string
    filterByColumn: string
    hideColumn: string
    moveRowAtFirst: string
    moveRowAtLast: string
    moveRowCancel: string
    moveRowDialogTitle: (name?: string) => string
    moveRowDown: string
    moveRowNoParent: string
    moveRowNotAllowed: string
    moveRowNoTarget: string
    moveRowParentDescription: (parent: string) => string
    moveRowParentLabel: string
    moveRowPositionBefore: (name: undefined | string, position: number) => string
    moveRowPositionLabel: string
    moveRowPositionLast: string
    moveRowSorted: string
    moveRowSubmit: string
    moveRowTo: string
    moveRowUnnamed: (position: number) => string
    moveRowUp: string
    priorityDescription: (priority: number) => string
    rowDragDisabledReason: string
    rowDragDisabledTooltip: string
    rowDragHandle: string
    rowDragHandleDisabled: string
    rowLevel: (level: number) => string
    rowMoreActions: string
    scrollRegion: string
    selectAllVisibleRows: string
    selectRow: string
    sortAscending: string
    sortDescending: string
    toggleCell: string
  }
  'data-table-column-visibility-panel': {
    dragToReorder: string
    emptyText: string
    hideAll: string
    hideAllDone: string
    hideColumn: string
    hideGroup: string
    resetToDefault: string
    resetToDefaultDone: string
    searchAriaLabel: string
    searchPlaceholder: string
    showAll: string
    showAllDone: string
    showColumn: string
    showGroup: string
    title: string
  }
  'data-table-filter-panel': {
    addFilter: string
    addGroup: string
    addNestedFilter: string
    and: string
    clearAll: string
    clearAllDone: string
    close: string
    conjunctionAriaLabel: string
    deleteCondition: string
    fieldAriaLabel: string
    fieldPlaceholder: string
    filterValueAriaLabel: (columnLabel?: string) => string
    multiSelectEmptyText: string
    multiSelectPlaceholder: string
    numberPlaceholder: string
    operatorAriaLabel: string
    operatorContains: string
    operatorDateIs: string
    operatorDoesNotContain: string
    operatorEndsWith: string
    operatorEquals: string
    operatorGt: string
    operatorGte: string
    operatorHasAllOf: string
    operatorHasAnyOf: string
    operatorHasNoneOf: string
    operatorIs: string
    operatorIsAfter: string
    operatorIsAssigned: string
    operatorIsBefore: string
    operatorIsBetween: string
    operatorIsFalse: string
    operatorIsNot: string
    operatorIsNotAssigned: string
    operatorIsNotSet: string
    operatorIsOnOrAfter: string
    operatorIsOnOrBefore: string
    operatorIsRelative: string
    operatorIsSet: string
    operatorIsTrue: string
    operatorLt: string
    operatorLte: string
    operatorNotEquals: string
    operatorPlaceholder: string
    operatorStartsWith: string
    operatorTextIs: string
    operatorTextIsNot: string
    or: string
    peopleEmptyText: string
    peoplePlaceholder: string
    peopleSearchAriaLabel: string
    peopleSearchPlaceholder: string
    relativeDateGroupCurrent: string
    relativeDateGroupFuture: string
    relativeDateGroupPast: string
    relativeDateLastMonth: string
    relativeDateLastWeek: string
    relativeDateNext30Days: string
    relativeDateNext7Days: string
    relativeDateNextMonth: string
    relativeDateNextWeek: string
    relativeDatePast30Days: string
    relativeDatePast7Days: string
    relativeDatePlaceholder: string
    relativeDateThisMonth: string
    relativeDateThisWeek: string
    relativeDateToday: string
    relativeDateTomorrow: string
    relativeDateYesterday: string
    removeEmptyGroup: string
    resetToDefault: string
    resetToDefaultDone: string
    singleSelectPlaceholder: string
    title: string
    valuePlaceholder: string
    where: string
  }
  'data-table-sort-manager': {
    addSort: string
    ascending: string
    clearAll: string
    clearAllDone: string
    close: string
    deleteCondition: string
    descending: string
    directionAriaLabel: string
    dragToReorder: string
    fieldAriaLabel: string
    resetToDefault: string
    resetToDefaultDone: string
    title: string
  }
  'date-grid': {
    monthDropdown: string
    next: string
    previous: string
    selectedSuffix: string
    todayPrefix: string
    weekNumber: (weekNumber: number) => string
    weekNumberHeader: string
    yearDropdown: string
  }
  'date-picker': {
    clear: string
    clearRange: string
    confirm: string
    now: string
    nowDisabledReason: string
    panelLabel: string
    rangeEndDateTimePlaceholder: string
    rangeEndPlaceholder: string
    rangeEndpointValue: (endpoint: string, value: string) => string
    rangePanelLabel: string
    rangeStartDateTimePlaceholder: string
    rangeStartPlaceholder: string
    today: string
  }
  dialog: {
    back: string
    close: string
    closePane: string
  }
  'drag-announcements': {
    canceled: (args: { kind: string; name?: string }) => string
    instructions: string
    kindColumn: string
    kindItem: string
    kindRow: string
    kindSort: string
    kindTab: string
    moved: (args: { kind: string; name?: string; destination?: string; position?: number; count?: number }) => string
    movedOver: (args: { name?: string; position?: number; placement?: 'after' | 'before' }) => string
    movedToParent: (args: { kind: string; name?: string; parent?: string; topLevel: boolean; position?: number; count?: number }) => string
    notOverTarget: string
    pickedUp: (args: { kind: string; name?: string }) => string
    pickedUpPointer: (args: { kind: string; name?: string }) => string
    pointerInstructions: string
    tabListInstructions: string
    unchanged: string
  }
  field: {
    characterCount: (count: number) => string
    characterCountOverLimit: (count: number, over: number) => string
    characterCountWithMax: (count: number, max: number) => string
    overLimitError: (over: number) => string
  }
  'file-item': {
    actionAriaLabel: (fileName: string) => string
    download: (fileName: string) => string
    retry: (fileName: string) => string
    uploadProgress: (fileName: string) => string
  }
  'file-upload': {
    buttonLabel: string
    descriptionMultiple: string
    descriptionSingle: string
    fileListLabel: string
    loadingTitle: string
    removeAriaLabel: (name: string) => string
    title: string
  }
  'file-viewer': {
    close: string
    descriptionLabel: string
    descriptionPlaceholderEdit: string
    descriptionPlaceholderReadOnly: string
    detailPanel: string
    detailPanelClose: string
    detailsHeading: string
    dialogTitle: (fileName: string) => string
    download: string
    extensionFallback: string
    fileInfoHeading: string
    fileNameLabel: string
    fileSizeLabel: string
    fileTypeLabel: string
    filmstripLabel: string
    fitPage: string
    fitWidth: string
    imageLoadFailed: string
    imageLoadFailedNoDownload: string
    infoToggleCollapse: string
    infoToggleExpand: string
    nextFile: string
    previewUnavailable: (mimeType: string) => string
    previewUnavailableNoDownload: (mimeType: string) => string
    previousFile: string
    scrollLeft: string
    scrollRight: string
    zoomIn: string
    zoomInput: string
    zoomMenu: string
    zoomOut: string
  }
  'inline-edit': {
    edit: (name?: string) => string
  }
  'link-input': {
    clear: string
    editLink: string
    errorText: string
    opensInNewTab: string
  }
  notice: {
    dismissAriaLabel: string
  }
  pagination: {
    label: string
    next: string
    pageSize: string
    pageSizeOption: (size: number) => string
    previous: string
    range: (start: number, end: number, total: number) => string
  }
  'people-picker': {
    emptyText: string
    placeholder: string
    remove: (name: string) => string
    searchAriaLabel: string
    searchPlaceholder: string
  }
  popover: {
    close: string
  }
  'profile-card': {
    audioCall: string
    chat: string
    employeeNumber: string
    id: string
    statusAway: string
    statusBusy: string
    statusDoNotDisturb: string
    statusMessage: string
    statusOffline: string
    statusOnline: string
    viewMore: string
  }
  rating: {
    valueText: (value: number, max: number) => string
  }
  select: {
    clear: string
    placeholder: string
    searchAriaLabel: string
    searchPlaceholder: string
  }
  'select-menu': {
    ariaLabel: string
    createLabel: (query: string) => string
    deselectAllLabel: string
    emptyText: string
    listboxLabel: string
    loadErrorText: string
    loadingText: string
    removalAnnouncement: (label: string) => string
    retryLabel: string
    searchAriaLabel: string
    searchHintText: string
    searchPlaceholder: string
    selectAllLabel: string
    suggestionsLabel: string
    unrestrictedLabel: string
  }
  sheet: {
    close: string
  }
  sidebar: {
    overlayTitle: string
    resizeHandle: string
    toggleAriaLabel: string
    trigger: string
  }
  slider: {
    maximum: string
    minimum: string
    thumb: (position: number, total: number) => string
  }
  'sortable-list': {
    locked: string
  }
  'split-button': {
    more: string
  }
  steps: {
    statusCompleted: string
    statusCurrent: string
    statusError: string
    statusReachable: string
    statusUpcoming: string
    stepPosition: (step: number, total: number, status: string) => string
  }
  tabs: {
    overflowMenu: (count: number) => string
    scrollLeft: string
    scrollRight: string
  }
  tag: {
    remove: (name?: string) => string
  }
  'time-picker': {
    clear: string
    confirm: string
    hour: string
    minute: string
    now: string
    nowDisabledReason: string
    panelLabel: string
    period: string
    second: string
  }
  toast: {
    announcementSeparator: string
    containerAriaLabel: string
  }
  toolbar: {
    more: string
    moreApplied: (label: string, applied: string[]) => string
  }
  'tree-view': {
    blocked: (args: { reason: 'top' | 'bottom' | 'root' | 'not-folder'; label: string; targetLabel?: string }) => string
    collapse: string
    expand: string
    instructions: string
    moreActions: string
    moved: (args: { label: string; targetLabel: string; position: 'after' | 'before'; index: number; count: number }) => string
    movedInside: (args: { label: string; folderLabel: string; index?: number; count?: number }) => string
    movedOut: (args: { label: string; parentLabel: string; level: number; newParentLabel: string; topLevel: boolean; index: number; count: number }) => string
    moveDown: string
    moveInside: string
    moveOut: string
    moveUp: string
    stepProxyCompleted: string
    stepProxyError: string
  }
}
