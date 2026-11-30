# DS i18n(Route B infrastructure)

**Status**: shipped 2026-04-24(只新增、可選用:沒包 provider 時各元件照 prop 與預設文字);2026-10-27 起由套件 root 出口(`I18nProvider` / `useI18n` / `I18nLabels` / `I18nProviderProps` / `I18nHookResult`)—— 之前 root barrel 產生器只讀 lib/ 底下一層的 `.ts`,consumer import 不到

## 什麼

可選的 context-based i18n layer — consumer 在 app root 包 `<I18nProvider labels={...}>` 一次,DS 元件內部 opt-in 用 `useI18n()` hook 讀 labels。沒包 provider 完全不影響既有 prop-based 行為。

## 為什麼(vs Route A prop-only)

Route A(2026-04-24 原 ship)每元件暴露 `dismissAriaLabel` / `closeAriaLabel` 等個別 prop。Consumer 要全 app 多語 → 每 call site 傳 prop = 重複 noise。

Route B provider 一次注入 label catalog,per-call-site override 仍可(prop > context > default fallback chain)。

## Usage

```tsx
// Consumer app root(npm 套件 root;lib 沒有 subpath)
import { I18nProvider } from '@qijenchen/design-system'

// 只寫下方「已 opt-in I18nProvider 的元件」表裡真的有接的鍵(沒接的元件寫了也不會生效,要經它自己的 labels prop)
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

DS 元件內部(逐步 migration):

```tsx
import { useI18n } from '@/design-system/lib/i18n/i18n-context'

const { t } = useI18n()
<Button aria-label={prevAriaLabelProp ?? t('pagination', 'previous', '上一頁')} />  // 同 Pagination 的實際寫法
```

## Fallback chain

1. **Consumer prop**(call-site,最優先)
2. **Context labels**(`labels[componentKey][labelKey]`)
3. **DS default**(fallback 參數,i18n-allow 的 CJK)

## 巢狀 provider 會合併(2026-11-27)

`I18nProvider` 包在另一個 `I18nProvider` 裡時,內層讀外層的 labels,**以 componentKey 為單位合併**:內層沒寫的 componentKey 照外層;同一個 componentKey 兩層都寫時以內層那一組為準(整組取代,不逐字合併 —— 要沿用外層同一組的其他字,內層那一組要寫齊)。例:app root 包整份英文字表,某一區再包 `{ dialog: { close: 'Dismiss' } }`,那一區裡 Pagination、Sidebar 等元件照樣是英文,只有 Dialog 的 × 換掉。修前內層整份取代外層,那一區裡其他元件全部退回 DS 預設中文(workspace H 組 H23)。閘:`scripts/i18n-labels-override-invariant.mjs` 的 `I-nest-other-key` / `I-nest-same-key`。

## Migration status

- **infrastructure**:✅ shipped(`i18n-context.tsx`);root 出口 ✅ 2026-10-27
- **元件逐步 adopt**:Notice / FileViewer labels object / etc 已 Route A prop-based;Route B 可並存,未來有需要再逐元件 opt-in 換成 context reader
- **AgentPanel 訊息工具列**:✅ 2026-11-26(產品 canary 回報 C19)—— `agent-panel.copy` / `agent-panel.like` / `agent-panel.dislike`,面板其他字串尚未接(`../../components/AgentPanel/agent-panel.spec.md`「AgentToolbar」)

### 已 opt-in I18nProvider 的元件(componentKey → 鍵)

照原始碼 `t('<componentKey>', '<鍵>', …)` 列(2026-11-26 整理;新增 opt-in 時同一次改這張表):

| componentKey | 鍵 | 元件 |
|---|---|---|
| `app-shell` | `skipLinks` / `skipToMain` / `closePanel` | AppShell |
| `boolean-value` | `true` / `false` | Checkbox / Switch 的檢視態(勾 / 叉)讀屏字,預設「是」/「否」—— DataTable 唯讀布林格也是它(2026-11-29,工作區 H9;`../../components/SelectionControl/boolean-value.tsx` `useBooleanValueLabel`)。使用端給的 `aria-label` 仍最優先 |
| `breadcrumb` | `navigation` / `showCollapsed` | Breadcrumb |
| `calendar` | `CalendarLabels` 的每個字串鍵(例 `todayPrefix` / `weekNumberHeader` / `moreListClose` / `detail…` / `viewMonth`… / `allDay` / `agendaEmpty`);工具列五個個別參數的鍵 `previous` / `next` / `navigation` / `today` / `create`(= `prevAriaLabel` / `nextAriaLabel` / `navAriaLabel` / `todayLabel` / `createLabel`) | Calendar(2026-11-29 起,產品 canary 回報)。帶參數的句子(`grid` / `day` / `event` / `more` / `weekNumber` / `agendaPrev`…)是函式,只經 `labels` prop;鍵清單 = `calendar.tsx` `DEFAULT_LABELS` 的鍵(`../../components/Calendar/calendar.spec.md`「A11y 預設」字串可覆寫) |
| `data-table` | `DataTableLabels` 的每個字串鍵(列拖曳把手 `rowDragHandle` / `rowDragHandleDisabled` / `rowDragDisabledTooltip`、`selectAllVisibleRows`、表頭 ⌄ 選單 `sortAscending` / `sortDescending` / `cancelSort` / `filterByColumn` / `hideColumn` / `autoFitColumnWidth`、排序播報的 `ascending` / `descending` / `announceOthersCleared` / `announceNone`) | DataTable 主體(2026-11-26 F3 起;表頭選單與排序播報 2026-11-27 H42 起)。帶參數的句子(`columnMenu`、`priorityDescription`、`announce…` 其餘幾句)是函式,只經 `labels` prop;鍵清單 = `DATA_TABLE_DEFAULT_LABELS` 的鍵 |
| `dialog` | `close` / `closePane` / `back` | Dialog(`closePane` / `back` = 欄內標頭 `DialogPaneHeader` 的面板 × 與子頁返回鈕,2026-11-30) |
| `sheet` | `close` | Sheet |
| `popover` | `close` | PopoverHeader 的 ×(DataTable 欄位顯示面板的 × 也是它) |
| `file-upload` | `buttonLabel` / `loadingTitle` / `title` / `descriptionMultiple` / `descriptionSingle` | FileUpload |
| `link-input` | `opensInNewTab` | LinkInput 的連結(含 DataTable 網址格):讀屏名字後面接的新分頁預告,預設「(在新分頁開啟)」(2026-11-27,`../../components/LinkInput/link-input.spec.md`「新分頁預告」) |
| `pagination` | `label` / `previous` / `next` / `pageSize` | Pagination(帶數字的 range 資訊與「N 筆/頁」只經 `labels` 函式,見 pagination.spec.md「完整形態」) |
| `profile-card` | `chat` / `audioCall` / `viewMore` | ProfileCard |
| `sidebar` | `resizeHandle` / `overlayTitle` | Sidebar |
| `tabs` | `scrollLeft` / `scrollRight` | TabsList 捲動模式的左右箭頭(2026-11-29;⌄ 的「頁籤選單(共 N 個)」帶數字,只經 `TabsList labels.overflowMenu`) |
| `chip` | `scrollLeft` / `scrollRight` | ChipGroup 捲動模式的左右箭頭(2026-11-29;⌄ 的「選項選單(共 N 個)」只經 `ChipGroup labels.overflowMenu`) |
| `agent-panel` | `titleThinking` / `titleDone`(AgentThinking);`decision` + `AgentDecisionCardLabels` 的鍵首字大寫(AgentDecisionCard,例:`decisionCancel` / `decisionNext` / `decisionErrorOther`) | AgentPanel 家族共用一個 componentKey(2026-11-26;兩者的 `labels` prop 照舊最優先)。決策卡的鍵加 `decision` 前綴:卡上的 `submit` / `cancel` / `next` / `other` 跟面板其他零件同字不同義,同一個 namespace 不加前綴會撞名 |

只經 `labels` prop、沒有 I18nProvider 這一層的(Route A):Coachmark、FileViewer、DataTable 排序 / 篩選 / 欄位顯示三個工具面板(欄位顯示面板 2026-11-26 起)等。閘:`scripts/i18n-labels-override-invariant.mjs` 量 Pagination / AgentThinking / AgentDecisionCard「傳進去真的換字」;`scripts/calendar-render-contract-invariant.mjs` I 量 Calendar(I18nProvider 換字、參數勝過它、不包 = 預設);`scripts/data-table-panel-reset-clear-invariant.mjs` (5) / (5b) 量排序與欄位顯示面板的 `labels`。

## 世界級對照

- **Material MUI**:`createTheme({ locale })` — monolithic locale
- **Ant Design**:`<ConfigProvider locale={zhCN}>` — context inject locale
- **Carbon**:`<PrefixContext>` + locale 分離 — modular
- **Radix Primitives**:無 i18n layer,留給 consumer

本 DS 選「additive optional context」對齊 Ant / Carbon 彈性路徑:consumer 想要時包一次,不想要保持 prop API。
