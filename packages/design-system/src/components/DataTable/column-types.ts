import type { CellData, RowData, TableFeatures } from '@tanstack/react-table'
import type { WeekStartsOn } from '@/design-system/lib/date-locale'

// ── Column Types ─────────────────────────────────────────────────────────────

// ── Column Types ─────────────────────────────────────────────────────────────
//
// 命名原則:描述**資料型別**本身,不是視覺變體。命名要避開撞 Button `variant` 值。
// `string` / `url` 是世界級 DS(Atlassian / Notion / Ant Table)的資料型別用語,
// 跟 Button 的視覺變體 `text` / `link` 在 consumer 心智不會混淆。
export const columnTypes = [
  'string',      // 前身為 'text',因撞 Button variant="text"(文字樣式按鈕)改名
  'number',
  'currency',
  'date',
  'time',        // Phase C(2026-05-05):time-only column,渲 `<TimePicker>`
  'select',
  'multiSelect',
  'person',
  'multiPerson',
  'boolean',
  'url',         // 前身為 'link',因撞 Button variant="link"(連結樣式按鈕)改名
  // 可開啟的文字欄(2026-11-29 實作;user 2026-11-27 H7 定案):值是這一筆的標題文字,點了開這一筆的詳情(`meta.onRowOpen`)。
  // 與 url 同一類「值裡有開啟目標」的格(data-table.spec.md「Navigate-valued cell 通用類別」);產品依情境選用,
  // 不開詳情的標題欄照舊用 'string'。名字取 Notion 資料庫的 `title` 屬性型別(開那一頁的那一欄;
  // https://developers.notion.com/reference/property-object#title )。
  'title',
] as const

export type ColumnType = (typeof columnTypes)[number]

// ── Column Type Config ───────────────────────────────────────────────────────

export interface ColumnTypeConfig {
  /** Default horizontal alignment */
  align: 'left' | 'right' | 'center'
  // L3: sortingFn → 不放在這張表:各型比法住 `./lib/column-sorting.ts`(data-table.tsx 前處理掛上;data-table.spec.md「七、Column Type」排序表)
  // L4: filterVariant, filterFn
  // L5: cellRenderer, cellEditor
}

/** Default config per column type */
export const columnTypeDefaults: Record<ColumnType, ColumnTypeConfig> = {
  string:      { align: 'left' },
  number:      { align: 'right' },
  currency:    { align: 'right' },
  date:        { align: 'left' },
  time:        { align: 'left' },
  select:      { align: 'left' },
  multiSelect: { align: 'left' },
  person:      { align: 'left' },
  multiPerson: { align: 'left' },
  boolean:     { align: 'left' },
  url:         { align: 'left' },
  title:       { align: 'left' },
}

// ── Extend TanStack Table ColumnMeta ─────────────────────────────────────────

// v9(2026-12-03,BL-011):宣告合併的型別參數要與 table-core 原宣告逐字相同(`in out TFeatures` / `in out TData` / `TValue = CellData`),
// 否則 TS2428。TFeatures / TValue 本檔沒有讀,保留只為了對上原宣告。
declare module '@tanstack/react-table' {
  interface ColumnMeta<in out TFeatures extends TableFeatures, in out TData extends RowData, TValue extends CellData = CellData> {
    /**
     * Column data type — determines default alignment, rendering, sorting, filtering.
     *
     * **Filterable column 必須設此 prop**(filter UI 只列有 `type` 的 column,
     * 對齊 Notion / Airtable / Linear:每 property 強制有 type)。
     */
    type?: ColumnType
    /** Override default alignment from column type */
    align?: 'left' | 'right' | 'center'
    /** 這一欄換行、撐高那一列(換不換行逐欄決定,沒標的文字欄單行截斷 —— data-table.spec.md「四、行高模式」);
     *  沒有空白的長字在字中斷行(同檔「十一、Cell 單行截斷原則」換行欄的長字) */
    wrap?: boolean
    /** 這一欄的**欄名**放不下就換行、標頭跟著長高(預設一行、「…」);其他欄名留在第一行。跟資料格的 `wrap` 各管各的(data-table-header.spec.md「標頭標題換行」) */
    headerWrap?: boolean
    /**
     * Max visible lines before ellipsis(2026-05-14 I9 per codex verdict + user 拍板)。
     * Only effective when `wrap=true`。view 用 `line-clamp-N`,edit textarea
     * 高度 match clamp。對齊 Notion 「Truncate」row toggle / AG Grid `cellClassRules` 上限 row height。
     * Default = undefined(無 clamp,完整 wrap)。
     */
    maxLines?: number
    /**
     * Column 寬度(px)— DS canonical 命名(2026-05-06 v14.3)。
     *
     * **為何不用 TanStack 的 `size`** — DS 內 `size` 既定意為元件 density string
     * `'sm' | 'md' | 'lg'`(Field / Button / Input 等 49+ 處 use case)。Column 寬
     * 是 px 數字,跟 density 概念衝突 → 走 DS-internal 命名 `width`/`minWidth`/`maxWidth`
     * (對齊 CSS 原生 + AG Grid 的命名共識)。
     *
     * 內部 pre-process 會把 `meta.width` copy 到 TanStack 的 root `size`,確保 column
     * resize feature(`enableColumnResize=true` 拖拉 + columnSizing state)正常運作。
     *
     * - **No resize mode**(default): `width` = column 寬度 reserve(cell ≥ width,
     *   flex 可 grow,**不可 shrink** 低於 width)。對齊 user 預期(轉述:設多寬就多寬)。
     * - **Resize mode**(`enableColumnResize=true`):`width` = 初始寬度,user 可拖拉
     *   到 `minWidth` 為止。
     */
    width?: number
    /**
     * Column 最小寬度(px)— resize 模式下的拖拉下限。No resize 模式不使用(`width` 即下限)。
     * Default(resize mode 沒明示時)= 80px(`MIN_COLUMN_WIDTH`)。
     */
    minWidth?: number
    /**
     * Column 最大寬度(px)— resize 模式下的拖拉上限。預設無上限。
     */
    maxWidth?: number
    /**
     * Column 是否可被 user 拖拉 resize(opt-out per col)。Default `true`(when `enableColumnResize` 也 true)。
     *
     * Set `false` 表「此 col 寬度由內容決定不允許 resize」(2026-05-10 加,per user
     * 轉述:操作列這種內容決定寬度的欄位不允許 resize)。對齊 AG Grid `colDef.resizable` /
     * Material X-DataGrid 同 API。
     *
     * System cols(__select__ / __drag__ / __actions__)自動 false(內部 hard-code,
     * consumer 不需設)— 永遠固定寬。
     *
     * 欄寬把手與 ⌄ 選單的「自動調整寬度」一起收起(TanStack 的 `enableResizing: false` 同效)。
     *
     * 典型 use case:custom 圖示欄、status indicator 欄、密度太緊不該 user 動的欄。
     */
    resizable?: boolean
    /**
     * Explicit opt-out from filter UI,包含篩選面板與 ⌄ 選單的「依此欄篩選」(TanStack 的 `enableColumnFilter: false` 同效;預設 accessor column 有 type 即 filterable;`time` 欄例外,不能新選 —— 還沒有時間專用的條件)。已經存下來的條件用到不能選的欄,那一列照樣看得到欄名與值。
     *
     * 用於:有 `type` 但不想在 filter UI 出現的 accessor column
     * (例如:internal sorting key、composite display 用的 hidden column)。
     */
    filterable?: boolean
    /** Number/currency formatting options */
    prefix?: string
    suffix?: string
    precision?: number
    /**
     * 語系(BCP 47)。number / currency 的數字格式、date / time 格的 `Intl.DateTimeFormat`(轉給 DatePicker / TimePicker 的 `locale`),
     * 以及 date 欄的週起始日(沒傳 `weekStartsOn` 時由它推,語系 → CLDR;`locale` 也沒傳時用 DS 日期元件的預設語系 zh-TW = 週日)都讀它。
     */
    locale?: string
    /** Select/multiSelect options — maps value to display label */
    /** select/multiSelect 選項:消費 Select 的 SelectOption 完整 schema(M30 wrapper-extends-primitive;
     *  2026-07-08 原 {value,label} 窄型別讓 icon/description/iconClassName 傳不進 = 假 SSOT;
     *  startContent(選項前綴節點)2026-11-26 起同樣轉發,iconClassName 也是那天起才真的轉進選單 —— select-menu.tsx `toSelectMenuOption`)*/
    options?: Array<import('../Select/select').SelectOption>
    /**
     * select 欄:這一列編輯時能選的選項(例:工單狀態流轉,已完成的單不能回到未開始)。只影響**編輯器的選單**;
     * 格子顯示、篩選、排序仍用上面的整欄 `options`,所以 `options` 要放完整清單。
     *
     * - 不傳 = 每一列都用整欄 `options`(現況)。
     * - 預設建議**只回傳這一列能選的值**(user 2026-11-26 第五輪決策卡 C4 選「B:只列可選的」);要「列出但停用」就讓回傳項目帶 `disabled`,
     *   照 Select 既有的停用呈現(不可點、鍵盤跳過)。
     * - 目前的值不在回傳清單裡時,編輯器會從整欄 `options` 補回那一項並顯示為已選(選它 = 不變),不會被清掉。
     * - 只有 `type: 'select'` 讀這個欄位。
     *
     * 規則 → data-table.spec.md「七、Column Type」的「依列可選項」段。
     */
    getRowOptions?: (row: TData) => Array<import('../Select/select').SelectOption>
    /** select cell 的 trigger/display 自訂渲染(轉發 Select.selectedItemRenderer;status 彩色 icon 場景)*/
    selectedItemRenderer?: (opt: import('../Select/select').SelectOption) => React.ReactNode
    /** select cell 顯示模式(轉發 Select.display;cell-registry SelectCell 消費 `meta?.display`)。
     *  default `'plain'` 純文字;`'tag'` opt-in 內容導向 Tag 視覺(status / category 彩色標籤,
     *  搭配 options 的 `tagVariant`)。2026-07-14 deep-audit 補型別:runtime 一直消費此欄位
     *  (cell-registry.tsx SelectCell displayMode),但 ColumnMeta 漏宣告 → typed consumer 傳不進(假 SSOT)。 */
    display?: 'plain' | 'tag'
    /**
     * boolean 欄可編輯時用哪一種控件(2026-11-27 決策頁第 9 題,user 採乙):`'checkbox'`(預設)| `'switch'`。
     * 資料型別仍是 boolean —— 排序、篩選運算子、試算表按鍵、讀屏全部共用;唯讀格兩種都畫 ✓ / ✗。
     * 判準(一列的某個功能開不開 → switch;一列的資料屬性 → checkbox)住 `../Checkbox/checkbox.spec.md`「表格格子裡」。
     * 只對 `type: 'boolean'` 有作用;名字取 item-anatomy 的 `control` 槽(selection 機制)同義。
     */
    control?: 'checkbox' | 'switch'
    /** Date: Intl.DateTimeFormat options */
    formatOptions?: Intl.DateTimeFormatOptions
    /**
     * Date: 是否含時間部分(datetime mode)。對齊 Notion idiom — 不另設 datetime column type。
     *
     * - `false`(default):cell 顯示與 filter 比對僅日期(day-level 精度)
     * - `true`:cell 渲 date+time;filter 比對走 ms 精度(避開 Airtable 著名地雷)
     *
     * 在 advanced filter 中,`date` columnType 配 `includeTime=true` 時,
     * `date_*` ValueShape 自動 promote 到 `datetime_*`,渲 `<DatePicker showTime>` /
     * `<DatePickerRange showTime>`(詳 `filter-operators.ts` `getValueShape`)。
     */
    includeTime?: boolean
    /**
     * date 欄:編輯器日曆上不可選的日期(2026-12-01,BL-142)。名字與形狀照 DatePicker 的 `disabledDate(date)`,多傳第二個參數 = 這一列
     * (依列的限制,例:截止日不可早於這一列的開始日 → `(date, row) => date < new Date(row.start)`);整欄同一條限制就不讀 row。
     * 只影響**編輯器的日曆**(不可選的日子照 DatePicker「不可選日期」的長相與行為:不能點、鍵盤跳過);格子顯示、篩選、排序不變。
     * 只有 `type: 'date'` 讀這個欄位。規則 → data-table.spec.md「七、Column Type」的「日期格的不可選日期」段。
     */
    disabledDate?: (date: Date, row: TData) => boolean
    /**
     * Date: 這一欄的一週從哪天開始(0 = 週日 … 6 = 週六)。篩選「本週 / 上週 / 下週」的區間、日期格編輯器與篩選值的日曆面都用它;
     * 沒傳 = 由 `locale` 推(語系 → CLDR,`lib/date-locale.ts`)。規則 → filter-operators.spec.md「8. 邊界案例」relative 區間邊界。
     */
    weekStartsOn?: WeekStartsOn
    /** Link: 自訂顯示文字（不設則自動從 URL 提取 hostname）。值不是能開的網址時不套,照原字顯示(../LinkInput/link-input.spec.md) */
    linkLabel?: string
    /**
     * Link: 值的前綴圖示(轉發 LinkInput `icon`;2026-11-27):整欄同一個圖示,畫在格裡網址文字前面、在連結裡、跟字同為連結色。
     * 規則 → `../LinkInput/link-input.spec.md`「值的前綴圖示」。
     */
    linkIcon?: import('lucide-react').LucideIcon
    /**
     * Title(`type: 'title'`,可開啟的文字欄):點這一格的文字開這一筆的詳情 —— 產品自己決定怎麼開(側板、對話框或換頁)。
     * 與網址欄同一套(data-table.spec.md「Navigate-valued cell 通用類別」):格裡鉛筆以外點了就呼叫它,能編輯時鉛筆才進編輯;
     * 字靜止是主文字色、滑過整格才換 hover 藍。跟 `getRowHref` 都沒傳(或這一格沒有字)= 沒有可開的目標,照一般文字格畫,可編輯時點格進編輯。
     * 同時傳 `getRowHref` 時:一般左鍵呼叫它(擋下連結的預設導覽,產品用自己的方式開),中鍵 / Cmd·Ctrl+點 / 右鍵選單照瀏覽器開新分頁。
     * 只有 `type: 'title'` 讀這個欄位。
     */
    onRowOpen?: (row: TData) => void
    /**
     * Title(`type: 'title'`):這一筆詳情的網址(站內路徑 `/tasks/OPS-118` 或 https 網址;2026-11-29,user「為何不能另開新分頁？我覺得要可以吧？」)。
     * 有網址 = 格裡畫真連結(`<a href>`,同一個分頁開 —— 詳情是站內的):中鍵、Cmd / Ctrl + 點、右鍵「在新分頁開啟」都照瀏覽器原生;
     * 只給網址、沒給 `onRowOpen` = 一般左鍵照連結導覽。只給 `onRowOpen` = 按鈕(沒有網址可開新分頁)。
     * 回傳空字串 / undefined / 不是網址也不是站內路徑的值(例:`javascript:`)= 這一列沒有網址(同 LinkInput 判斷畫不畫連結的那一支)。
     * 只有 `type: 'title'` 讀這個欄位。規則 → data-table.spec.md「可開啟的文字欄」。
     */
    getRowHref?: (row: TData) => string | undefined
    /**
     * Title(`type: 'title'`):這一列標題字前面的前置節點(0.1.0-beta.160,BL-201;例:工作項的類型圖示)。回傳 null / undefined = 這一列沒有。
     * - 位置:在格裡、字的前面(`ItemPrefix`:跟第一行字置中、不縮,與字之間 8);有可開的目標時畫在連結 / 按鈕**裡面**。
     *   只在檢視畫:編輯(打字狀態)不畫,框裡是正在改的完整標題(同 LinkInput「值的前綴圖示」打字狀態),編輯框照舊是整格。
     * - 點擊範圍與鉛筆照 title 欄:有可開的目標時點它 = 點字(開詳情),鉛筆照舊在格尾;沒有目標時照文字格(可編輯時點格進編輯)。
     * - 顏色:currentColor 的單色圖示跟著字 / 連結色(滑過一起變),自帶顏色的圖 / 徽章照原樣;尺寸對齊 `ICON_SIZE[size]`(同 MenuItem `startContent`)。
     * - 讀屏:有可開的目標時,連結名字 = 看得到的標題 + 節點的替代文字(標題在前,同 LinkInput「新分頁預告」)—— 類型有意義時節點自帶 `role="img"` + `aria-label`(念成「標題 缺陷」),純裝飾的 `aria-hidden`(只念標題)。
     * - 換不換行照 `meta.wrap`(預設單行;換行時節點對第一行)。只有 `type: 'title'` 讀這個欄位。
     * 規則 → data-table.spec.md「可開啟的文字欄」的「前置節點」。
     */
    getRowStartContent?: (row: TData) => React.ReactNode
    /**
     * 這一欄的名字(字串;2026-12-01,BL-150)。欄標題 `header` 是函式或元素(圖示、徽章、自訂排版)時,DS 拿不到字可念,就讀這裡。
     * 讀它的地方:表頭 ⌄ 欄位選單的讀屏名(「{欄名} 欄位選單」)、欄寬把手的讀屏名(「調整 {欄名} 欄寬」)、排序播報、
     * 格內控件沒給 `ariaLabel` 時的名字,以及篩選面板 / 排序面板列出的欄名。
     * 取值順序:`headerName` → 字串的 `header` → 欄 id(修前只有後兩個:非字串標題念成欄 id,對讀屏使用者沒有意義)。空字串 = 沒給。
     * - 跟 TanStack `header` 分工:`header` 管表頭格**畫什麼**(字串、函式或元素;TanStack:「The header to display for the column.」
     *   https://tanstack.com/table/v8/docs/api/core/column-def ),`headerName` 是這一欄**叫什麼**(只能是字串)。`header` 本身是字串時不必再給。
     * - 跟 `ariaLabel` 不同:`ariaLabel` 是格內控件的名字(可依列),`headerName` 是整欄的名字。
     * - 名字與分工照 MUI X `GridColDef.headerName`「The title displayed in the column header cell.」
     *   (https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/models/colDef/gridColDef.ts#L88-L91 );自訂表頭 `renderHeader` 時
     *   ⌄ 的讀屏名仍取 `colDef.headerName ?? colDef.field`(https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/components/columnHeaders/ColumnHeaderMenuIcon.tsx#L49-L62 )。
     *   AG Grid `headerName`「The name to render in the column header.」(https://github.com/ag-grid/ag-grid/blob/release-36.3.0/packages/ag-grid-community/src/entities/colDef.ts#L33-L34 ),
     *   自訂表頭元件收到的 `displayName` 由它算出(https://github.com/ag-grid/ag-grid/blob/release-36.3.0/packages/ag-grid-community/src/columns/columnNameService.ts#L88-L89 )。
     * 規則 → data-table.spec.md「A11y 預設」欄的名字。
     */
    headerName?: string
    /**
     * 這一欄格內控件的讀屏名稱(勾選框 / 開關、各型編輯器;2026-11-29,工作區 H9)。不給 = 欄名(`headerName` → 字串欄標題 → 欄 id)。
     * - 字串:整欄同一個名字(欄標題是圖示、或要念得比欄標題完整時)。
     * - `(row) => string`:每一列各自的名字 —— 用 Tab 走到格裡的控件時,讀屏只念控件自己的名字、不念表頭與列,
     *   整欄同名的話 12 個勾選框都叫同一個字;例:`(row) => \`${row.label}:建立頁顯示\``。
     * 寫法同 `editable`(值或「列 → 值」的函式);唯讀布林格(✓ / ✗)不用它,讀屏念的是值(I18nProvider `boolean-value`)。
     * 規則 → data-table.spec.md「A11y 預設」格內控件的名字。
     */
    ariaLabel?: string | ((row: TData) => string)
    /**
     * Inline edit:column 是否可編輯。
     * - `true`:可編
     * - `false`(default):唯讀
     * - `(row) => boolean`:per-row 動態決定(e.g. row.status !== 'archived' 才能編)
     *
     * 互動 per type(對齊 Notion / Airtable):
     * - string / number / currency:click cell → 格裡的 `<Input>`(換行欄是 `<Textarea>`),游標在字的最後
     * - date / select / multiSelect / person / multiPerson:click cell → 進 edit mode 的 Field control(用戶按 trigger 開 picker)
     * - boolean:不分 read/edit mode,直接 `<Checkbox>`(`meta.control: 'switch'` 時 `<Switch>`)點即 toggle + commit
     * - url:read = 連結(盒子只有網址文字寬,點擊範圍延伸到整格)+ 滑過格 / 鍵盤聚焦時出現的 Pencil;格裡 Pencil 以外開連結,Pencil 進 `<Input>` edit mode(空值 / 不是網址時點格也進)
     * - title:同 url —— 格裡 Pencil 以外呼叫 `meta.onRowOpen(row)`,Pencil 進文字編輯(同 string 的編輯器);沒有 `onRowOpen` 或沒有字時點格進
     *
     * 打字的格:Esc 取消;blur 或 Enter 結束編輯,值有改才呼叫 `onCellCommit`。
     * 選的格(日期、選項、人員、時間):選的那一下就呼叫(日期加時間按「確定」才呼叫),收起不再呼叫。
     */
    editable?: boolean | ((row: TData) => boolean)
    // 2026-07-16 round16:cell `disabled` 已廢除。世界級 grid(MUI X isCellEditable / AG Grid editable /
    //   Handsontable readOnly)皆無 disabled cell 態 — 鎖定用 `editable:(row)=>false`(可看不可編、不灰化),
    //   非 disabled 灰化態。原 `disabled?: boolean | ((row)=>boolean)` + bg-disabled TD 灰化全移除(全庫 0 消費)。
    /**
     * Locked column — column reorder 不可拖,Notion 「primary column」 pattern。
     * 對齊 SKU / ID 等不可移欄位。
     */
    locked?: boolean
    /** Person/multiPerson edit mode: people pool for picker(2026-05-05 v4 type-augmentation)。 */
    people?: Array<{ name: string; avatarUrl?: string; description?: string }>
  }
  interface ColumnDef_ColumnSizing {
    /** `false` = 這一欄不能調欄寬:沒有把手,⌄ 選單也沒有「自動調整寬度」(同 `meta.resizable: false`)。整張表的開關是 `enableColumnResize`。 */
    enableResizing?: boolean
  }
}
