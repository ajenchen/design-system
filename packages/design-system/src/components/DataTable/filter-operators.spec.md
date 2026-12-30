# Advanced Filter 設計原則(Operator × ColumnType × ValueShape SSOT,v3)

> **狀態**:已落地。型別與運算子登記住 `filter-operators.ts`,求值住 `filter-tree.ts`,面板是 `data-table-filter-panel.tsx`(列與值控件在 `data-table-filter-group.tsx` / `data-table-filter-value-picker.tsx`)。
> **M8 benchmark**:對照 Airtable(AT,[篩選條件說明](https://support.airtable.com/docs/filtering-records-using-conditions))/ Notion(NT,[資料庫查詢篩選 API](https://developers.notion.com/reference/post-database-query-filter))兩家。**只引這兩家**:原本的第三家說明頁讀不到,API 文件講的是 API 的運算子、不是畫面上那一組(查證經過 → `governance/archive/2026-12-23-spec-moved/filter-operators.md`)。
> **設計路線**:以「**同一欄可以疊多條 + `is` 一次收多個值**」為底,只收真的有人用、彼此不衝突的擴充。
> **檔位**:暫放 DataTable/,若決定抽 `patterns/advanced-filter/` 再搬。

## v3 變動 changelog

v3 改的三件事,現行規則各住一處:

- 數字欄沒有「介於」→ 第 2 節 `number`。
- 日期欄用一個旗標 `includeTime` 決定含不含時間,不另設含時間的欄型 → 第 2 節 `date`。
- 相對日期不分含不含時間(沒有 `datetime_relative`)→ 第 2 節 `date`。

**只有時刻的欄(`time`)不能篩選**:

- 欄型只管格子的顯示與編輯(`<TimePicker>`),沒有對應的運算子,也沒有 `time_*` ValueShape。
- **`time` 欄不進篩選面板的欄位清單**,寫 `filterable: true` 也不放行:時間值套日期的條件必定 0 筆(【AI 推導】,依本檔「2026-05-02 v3 datetime 拍板」第 13 項)。
- **例外**(2026-12-22):之前存下來的條件已經用了它 → 那一列照樣顯示它的欄名、那一列的清單裡也還有它,使用者才看得出要改或刪哪一條;別的列與新加的條件都選不到。同樣做法:
  - [MUI X](https://github.com/mui/mui-x/blob/4dd2a2eb1ab206288b2095a99a0117adf9c20bb4/packages/x-data-grid/src/components/panel/filterPanel/GridFilterFormBase.tsx#L269-L278)「Yields a valid value if the current filter belongs to a column that is not filterable」
  - [NocoDB](https://github.com/nocodb/nocodb/blob/bdf95372eccb04f77fcba61dc44765f5aa53dec2/packages/nc-gui/components/smartsheet/toolbar/FieldListAutoCompleteDropdown.vue#L82-L87)「if the field is used in filter, then show it anyway」(平常不列的系統欄)
  - [Baserow](https://github.com/baserow/baserow/blob/0cae32194171ed649a93f2facc320b05d33081fb/web-frontend/modules/database/components/view/ViewFieldConditionItem.vue#L23-L28)「:disabled="!hasCompatibleFilterTypes(field, filterTypes)"」,欄名看得到、選不到。

## 1. ValueShape canonical(12 種)

值用什麼控件填,由 ValueShape 決定:面板只認 ValueShape、不認運算子。新增運算子時對到既有的 shape 就好。

| ValueShape | UI 渲染 | 何時用 |
|---|---|---|
| `none` | (不渲) | `is_set / is_not_set / is_true / is_false` 純 predicate |
| `text` | `<Input>` | 單行文字 |
| `number` | `<NumberInput>` | 單一數字 |
| `date_single` | `<DatePicker>` 單選 | 特定日期(`includeTime=false`) |
| `date_range` | `<DatePickerRange>`(已是 Ant-style split-input:起訖兩個 input,https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/Selector/RangeSelector.tsx#L257-L274) | 日期介於(`includeTime=false`) |
| `date_relative` | `<Select>` 預設選項 | 相對日期 |
| `datetime_single` | `<DatePicker showTime>` | 特定 datetime(`includeTime=true`) |
| `datetime_range` | `<DatePickerRange showTime>` | datetime 介於(`includeTime=true`) |
| `select_multi` | `<Combobox>` from `column.meta.options` | 多選(`select.is` 也走這 — OR 語意) |
| `person_multi` | `<PeoplePicker multiple>` | 多人員(`person.is` 也走這 — OR 語意) |
| `select_single` | `<Select>` from `column.meta.options` | 目前沒有運算子用到 |
| `person_single` | `<PeoplePicker>` 單選 | (預留)罕用 |

**date_relative 預設選項**(13 個,分過去 / 目前 / 未來三組 — 對齊 code `DATE_RELATIVE_OPTIONS` / `DATE_RELATIVE_GROUPS`):
`today / yesterday / tomorrow / this_week / last_week / next_week / this_month / last_month / next_month / past_7_days / past_30_days / next_7_days / next_30_days`

## 2. Operator Registry — 各 columnType 完整 op set

英文字住 `lib/i18n/en-us.ts`,用字原則見第 9 節英文那一條。

### `string`(6 ops)
| op key | 中 | valueShape | AT | NT |
|---|---|---|---|---|
| `contains` | 包含 | `text` | ✓ | ✓ |
| `does_not_contain` | 不包含 | `text` | ✓ | ✓ |
| `is` | 等於 | `text` | ✓ | ✓ |
| `is_not` | 不等於 | `text` | ✓ | ✓ |
| `is_set` | 已設定 | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | `none` | ✓ | ✓ |

**default op**:`contains`。
**為何有 `is` / `is_not`**:`title is "Project Alpha"` 跟 `contains "Project"` 語意不同,精確等於不會被部分符合誤觸發。
**比對**:文字一律不分大小寫;「不等於」「不包含」會留下空白的列。

### `url`(8 ops — 獨立於 string)
| op key | 中 | valueShape | AT | NT |
|---|---|---|---|---|
| `contains` | 包含 | `text` | ✓ | ✓ |
| `does_not_contain` | 不包含 | `text` | ✓ | ✓ |
| `is` | 等於 | `text` | ✓ | ✓ |
| `is_not` | 不等於 | `text` | ✓ | ✓ |
| `starts_with` | 開頭為 | `text` | — | ✓ |
| `ends_with` | 結尾為 | `text` | — | ✓ |
| `is_set` | 已設定 | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | `none` | ✓ | ✓ |

**default op**:`contains`。
**為何比 `string` 多兩個**:篩網址常要比開頭與結尾(`starts_with "https://"` / `ends_with ".pdf"`),一般文字不需要。

### `number` / `currency`(8 ops — v3 砍 between)
| op key | 中 | valueShape | AT | NT |
|---|---|---|---|---|
| `equals` | 等於 | `number` | ✓ | ✓ |
| `not_equals` | 不等於 | `number` | ✓ | ✓ |
| `gt` | 大於 | `number` | ✓ | ✓ |
| `gte` | 大於等於 | `number` | ✓ | ✓ |
| `lt` | 小於 | `number` | ✓ | ✓ |
| `lte` | 小於等於 | `number` | ✓ | ✓ |
| `is_set` | 已設定 | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | `none` | ✓ | ✓ |

**default op**:`equals`。`currency` 共用同一組。格子的顯示照 `column.meta.precision/prefix`;篩選框跟編輯格子時一樣,是原始數字(`../NumberInput/number-input.spec.md`「格式化選項」)。
**沒有「介於」**(`between` 已砍):同一欄疊兩條 `gte X` 且 `lte Y` 就是區間(第 7 節),而且區間沒有單一控件可以填 —— 本 DS 沒有 NumberRangeInput。日期欄有「介於」,因為一個 `<DatePickerRange>` 就填得了。

### `date` / `datetime`(9 ops — `includeTime` 旗標切 ValueShape)
| op key | 中 | valueShape(includeTime=false → true) | AT | NT |
|---|---|---|---|---|
| `is` | 是 | `date_single` → `datetime_single` | ✓ | ✓ |
| `is_before` | 早於 | `date_single` → `datetime_single` | ✓ | ✓ |
| `is_after` | 晚於 | `date_single` → `datetime_single` | ✓ | ✓ |
| `is_on_or_before` | 不晚於 | `date_single` → `datetime_single` | ✓ | ✓ |
| `is_on_or_after` | 不早於 | `date_single` → `datetime_single` | ✓ | ✓ |
| `is_between` | 介於 | `date_range` → `datetime_range` | ✓ | — |
| `is_relative` | 相對 | `date_relative`(不變,relative 仍 day-level) | ✓ | ✓ |
| `is_set` | 已設定 | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | `none` | ✓ | ✓ |

**default op**:`is`。
**`is_between` 頭尾兩天都算在內**(`cv >= start && cv <= end`);只填一頭 = 那一邊不設限。
**為何有 `is_on_or_before` / `is_on_or_after`**:「截止日在今天以前,含今天」用 `is_before` 表達不出來。
**`column.meta.includeTime`**(一個旗標,不另設含時間的欄型):

| | 不寫(預設) | `true` |
|---|---|---|
| 值的控件 | `date_single` / `date_range` | `datetime_single` / `datetime_range` |
| 比對 | 只比日期(兩邊都截到當天 00:00,`is` 也是) | 比到毫秒,同一天不同時刻不算相等 |
| `is_relative` | 以整天算(`today` = 今天 00:00 到 23:59:59) | 相同,不受影響 |
| 值的日期寫法 | 照這一欄的 `formatOptions`、`locale`,跟格子同一種;有寫時、分就拿掉(選的是整天) | 跟格子一樣是日期加時間(`./data-table.spec.md`「含時間的日期格」) |

**條件沒帶日期欄位時**(產品自己組的、以前存的條件;面板建的一律自己帶 `datePrecision` 與 `weekStartsOn`):`evaluateTree` 第三個參數傳了 `columns` → 照那一欄的定義補,比對照上表。沒傳 → 只有日期欄才有的運算照只比日期;`is` / `is_not` 每種欄型都用,看不出是不是日期欄,格值或條件值是 `Date` 才照日期比,兩邊都是字串就照字串比(同一天不同時刻不算相等)。
**只有日期的字串**(`2026-06-01`)照當地那一天 00:00 讀,跟日期格顯示的同一天;篩選與排序用同一支。

### `select`(4 ops — `is` 直接收多值,不另設 is_any_of)
| op key | 中 | valueShape | AT | NT |
|---|---|---|---|---|
| `is` | 是 | `select_multi` | ✓ | ✓ |
| `is_not` | 不是 | `select_multi` | ✓ | ✓ |
| `is_set` | 已設定 | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | `none` | ✓ | ✓ |

**default op**:`is`。
**`is` 直接接受多值,不另設 `is_any_of` / `is_none_of`**:`is [Open]` = Open;`is [Open, Review]` = Open 或 Review(Airtable 單選欄另有 "is any of",https://support.airtable.com/docs/filtering-records-using-conditions;本 DS 認為切得太細)。

### `multiSelect`(5 ops)
| op key | 中 | valueShape | AT | NT |
|---|---|---|---|---|
| `has_any_of` | 含其中之一 | `select_multi` | ✓ | ✓(叫 contains)|
| `has_all_of` | 全部包含 | `select_multi` | ✓ | — |
| `has_none_of` | 不含其中任一 | `select_multi` | ✓ | ✓(叫 does_not_contain)|
| `is_set` | 已設定 | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | `none` | ✓ | ✓ |

**default op**:`has_any_of`。**`is_exactly` 已砍**(原記 user 確認 v1 不需,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;實務 edge case)。

### `select` vs `multiSelect` op set 為何不同(根源 cell 資料形狀)

| | `select`(cell = 單一字串) | `multiSelect`(cell = 字串陣列) |
|---|---|---|
| 1-to-1 比對 | ✓ `is` / `is_not`(picker 多選 OR-語意) | ✗ 不適用(陣列比單值 ambiguous) |
| 集合運算 | ✗ 不適用 | ✓ `has_any_of` / `has_all_of` / `has_none_of` |

看**一格裡存一個值還是一串值**,不看值的控件 —— 兩者都用同一個 `<Combobox>`(`data-table-filter-value-picker.tsx`)。人員欄同理:一格一人照 `select`,一格多人照 `multiSelect`。

### `person`(4 ops — 跟 select 同邏輯)
| op key | 中 | valueShape | AT | NT |
|---|---|---|---|---|
| `is` | 是 | `person_multi` | ✓ | ✓ |
| `is_not` | 不是 | `person_multi` | ✓ | ✓ |
| `is_set` | 已指派 | `none` | ✓ | ✓ |
| `is_not_set` | 未指派 | `none` | ✓ | ✓ |

**default op**:`is`。一格一個人、picker 可多選(同 `select`:`is [甲, 乙]` = 甲 OR 乙)。

### `multiPerson`(5 ops — 跟 multiSelect 同邏輯)
| op key | 中 | valueShape | AT | NT |
|---|---|---|---|---|
| `has_any_of` | 含其中之一 | `person_multi` | ✓ | ✓ |
| `has_all_of` | 全部包含 | `person_multi` | ✓ | — |
| `has_none_of` | 不含其中任一 | `person_multi` | ✓ | ✓ |
| `is_set` | 已指派 | `none` | ✓ | ✓ |
| `is_not_set` | 未指派 | `none` | ✓ | ✓ |

**default op**:`has_any_of`。

### `boolean`(2 ops)
| op key | 中 | valueShape | AT | NT |
|---|---|---|---|---|
| `is_true` | 是 | `none` | ✓ | ✓ |
| `is_false` | 否 | `none` | ✓ | ✓ |

**default op**:`is_true`。**沒有 `is_set`**(boolean 在 DB 通常 default false,語意上不存在 unset 狀態;資料是 `null` 時「是」「否」都找不到那一列,先轉成 `false` 再給表格)。

## 3. 數量總覽(v3)

| Type | ops 數 | 備註 |
|---|---|---|
| `string` | 6 | — |
| `title`(可開啟的文字欄)| 6 | 與 `string` 同一組(`filter-operators.ts` `title: STRING_OPS`;開詳情是格的行為,不是資料的差別;不另計入下方總數) |
| `url` | 8 | 比 `string` 多 `starts_with` / `ends_with` |
| `number` / `currency` | 8 | — |
| `date` | 9 | `includeTime` 只換 ValueShape,不多運算子 |
| `select` | 4 | — |
| `multiSelect` | 5 | — |
| `person` | 4 | — |
| `multiPerson` | 5 | — |
| `boolean` | 2 | — |
| **總計** | **51 ops, 9 types** | — |

**日期欄的兩個 meta**:`includeTime?: boolean`(第 2 節 `date`)、`weekStartsOn?: 0–6`(第 8 節「相對日期的區間」)。

## 4. 設計語言一致性自查(本 DS 內部一致;外部對照只看 AT / NT 兩欄)

新增欄型或運算子時照這幾條取名與選控件:

- 有沒有值:一律 `is_set` / `is_not_set`,不用 `is_empty`(Airtable 的寫法,https://support.airtable.com/docs/filtering-records-using-conditions)。布林欄沒有這一對,理由見第 2 節 `boolean`。
- 一格存一個值:`is` / `is_not` 配可多選的控件,不另設 `is_any_of`。
- 一格存一串值:`has_*`。
- 日期:`before` / `after` / `between` / `relative`。
- key 一律 snake_case。

只跟 AT / NT 兩家的說明文件比對過(網址見檔頭與檔尾 Sources),各運算子兩家有沒有看上方各表。

## 5. TypeScript 結構(已落地)

以程式為準:`filter-operators.ts` 的 `ValueShape` / `OPERATOR_REGISTRY` / `DEFAULT_OPERATOR` / `getValueShape`(`includeTime` 在這裡換 shape),條件樹的型別與求值在 `filter-tree.ts`。

## 6. 拍板紀錄

決議的規則已寫進上面各節,這裡只留編號對照與別處沒有的幾條;兩張表改前全文 → `governance/archive/2026-12-23-spec-moved/filter-operators.md`。

### 2026-05-02 v2 拍板

#1 設計路線 → 檔頭;#2 / #3 / #4 / #5 / #6 各欄型的運算子 → 第 2 節;#7 換字 → 第 9 節;#8 / #9 命名 → 第 4 節。

### 2026-05-02 v3 datetime 拍板

#10 數字沒有「介於」、#11 / #12 `includeTime` → 第 2 節;#16 先後順序已做完。

| # | 決議 |
|---|---|
| 13 | 只有時刻的篩選(`time-only`)v1 不做:業界沒人做。`time` 欄怎麼處理見「v3 變動 changelog」 |
| 14 | 含時間的日期選擇器走 Ant 的寫法(`showTime`) |
| 15 | 含時間的日期範圍選擇器 = 一個月曆 + 時間欄(對齊 Ant 實際行為,rc-picker:showTime 時 `internalMode` 變成 `'datetime'`,`multiplePanel = internalMode === picker && internalMode !== 'time'` 為 false → 只開一個月曆,https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/RangePicker.tsx#L388-L392) |
| 17 | 篩選的範圍輸入不需要新的 Input 變體 |

## 7. 同 field 可重複加 condition(設計約束)

同一欄可以疊多條條件,用來組出區間或排除:

- **一段區間**:兩條用「且」。例:

```
金額 ≥ 1000 AND 金額 ≤ 5000
```

- **一段區間,或另外的值**(例:20 到 40 之間,或 80 以上):要用巢狀模式。最外層用「或」,一段區間一個群組(群組裡用「且」),另外那一條也自己一個群組 —— 巢狀模式的最外層只放群組。平鋪模式全部條件共用同一個「且 / 或」,組不出來。

求值怎麼做:`data-table.spec.md`「二、求值策略」。

## 8. 邊界案例(code 真值 — `filter-tree.ts` / filter panel 家族:`data-table-filter-panel.tsx` + `data-table-filter-group.tsx`)

- **條件沒填完**(沒選欄位、或值是空的):求值 **pass-through**,不過濾任何一列(`isConditionComplete`)。沒填值不等於「未設定」,要找空白格得明選 `is_not_set`
- **群組裡的條件刪光**:空群組留著、不過濾任何一列;面板顯示「移除空群組」,由使用者自己刪,不自動消失
- **巢狀深度**:群組只有一層,由型別擋(`FilterGroup.children: FilterCondition[]`),執行時沒有另外擋;繞過型別塞進來的東西缺 `field` / `op` → 當成沒填完,不過濾、不壞掉
- **相對日期的區間**:全部用本地時間,頭尾都含(當天 00:00 到 23:59:59)
  - `past_7_days` = 7 天前的 00:00 起,**含今天整天**
  - `this_week` / `last_week` / `next_week` 從哪一天開始,照這一欄:有寫 `meta.weekStartsOn` 用它 → 沒寫由 `meta.locale` 推(語系 → CLDR,規則住 `../DateGrid/date-grid.spec.md`「週起始日」,實作 `../../lib/date-locale.ts`)→ 都沒寫 = 日期元件的預設語系 zh-TW = **週日起**
  - 面板建立條件時把那個值寫進 `condition.weekStartsOn`(與 `datePrecision` 同一處寫入);沒帶的條件:傳了 `columns` 照那一欄,沒傳用週日(見「條件沒帶日期欄位時」)
  - 同一欄的日期格編輯器與篩選值的日期選擇器用同一個值,畫面上的週與篩出來的週一致
  - 依據:user 2026-11-24 先問「應該是不同的設定？但都可以有預設？世界級的設計如何設計？」,看過研究與 CLDR 實測後選「跟語系的 CLDR (Recommended)」(選項為 AI 擬)。不照 Jira:它的 `startOfWeek` 跟站台設定走(官方沒寫 `endOfWeek`;https://support.atlassian.com/jira-software-cloud/docs/jql-functions/)、日期欄位跟個人語系走(https://jira.atlassian.com/browse/JRACLOUD-71611),兩者可能不同週
- **欄名跟資料的鍵不是同一個**(取值函式 `accessorFn`、另給 `id`、巢狀路徑 `'owner.name'`):`evaluateTree` 傳了 `columns` → 照那一欄自己的取值方式拿值,跟排序、畫格子同一個來源;沒傳 → 拿不到值,怎麼篩都 0 筆。`accessorFn` 的第二個參數(第幾列)這裡沒有,給 -1
  - 資料裡剛好**有**跟欄同名的鍵就拿它(那一欄的取值函式可能只是排序用的名次);看有沒有這個鍵,不看值空不空。每一列都有這個鍵、放的不是物件時,傳不傳 `columns` 答案都一樣
  - 同名的鍵放的是**整個物件**(`id: 'dept'`、取值函式拿 `row.dept?.title`;清單裡放物件也算)→ 照取值方式拿。照舊讀那個物件的 `name` 只有人員欄,和沒寫 `meta.type` 的欄(篩選面板不列它,只有自己組的條件碰得到)。取值函式給什麼就比什麼,跟格子畫的一樣:`{ id: 3, name: '開發' }` 拿 `id`,格子畫 3,就用 3 比
  - 資料會省略空欄位(後端沒值就不送那個鍵)時,那幾列也走取值函式:函式寫了替代值(`row.size ?? '-'`、`rank[row.status] ?? 99`),那幾列就算有值,「沒有設定」找不到。替代值寫在 `cell`、不寫在取值函式,或先把空值補成 `null`
- **巢狀路徑沒給 `id` 的欄有兩個名字**:篩選面板交出來的 `field` 是 `owner.name`,表格自己認的是 `owner_name`(TanStack 把「.」換成「_」)。條件裡兩種都認得,面板兩種都顯示欄名。排序面板交出來的是表格認的那一個(表格才會排),存過的 `owner.name` 也認得出是哪一欄;兩個都存過 → 只列表格真的在排的 `owner_name`
- **空值只有一種判法**(格的值與條件的值同一個,`filter-tree.ts` `isEmptyValue`):`null` / `undefined` / 空字串 / 空陣列。多選、多人清空後的值是 `[]`,跟從沒填過一樣 —— `is_not_set` 找得到、`is_set` 不列出(排序同一條,`data-table.spec.md`);條件的值選了又全部取消(`[]`)= 沒填,照本段第一條 pass-through
- **空白的數字格不是 0**:`equals` / `gt` / `gte` / `lt` / `lte` 都不列出它(要找空白格用 `is_not_set`);同空白的日期格

**A11y / Loading(明文 N/A)**:本 spec 是 Operator × ColumnType × ValueShape 資料模型 SSOT(非 UI 元件)——filter panel 的互動 a11y / loading 狀態屬 UI 層 owner(`data-table.spec.md` + filter panel 家族元件)與各 Field 控件 spec。

## 9. 換字與英文用字

**換字**(產品怎麼換):

- 取值順序:`DataTableFilterPanel` 的 `labels.operatorLabels[op]` → I18nProvider `data-table-filter-panel.<鍵>` → DS 預設(繁中)。`labels` 只給要換的那幾個,運算子、相對日期的分組與選項、面板上的字都能換。
- 一個語意一個鍵(`FILTER_OPERATOR_DEFAULT_LABELS`):同一個運算子在不同欄型意思不同就分鍵 —— 文字 `is` = `operatorTextIs`、單選 / 人員 `is` = `operatorIs`、日期 `is` = `operatorDateIs`(英文不同)、人員 `is_set` = `operatorIsAssigned`…。登記表每條的 `labelKey` 指向它、`label` 從它取;相對日期同法(`DATE_RELATIVE_DEFAULT_LABELS`)。

**英文用字**(新增運算子時也照這裡):

- user 原話:「篩選面板的運算子確保就是找一家最世界級的設計且運算子種類不小於我們的,然後直接參考,不同運算子的文案請勿分不同的設計系統去參考」。查過四家,**都不涵蓋 DS 全部運算子**,user 2026-12-01 回「篩選條件用字照你建議」= **整套逐字照 AG Grid advancedFilter**(缺口最少、同樣是「欄位 / 運算子 / 值」小寫片語),AG Grid 沒有的兩個鍵由 DS 照同一種小寫片語自補、逐個標「AG Grid 沒有,DS 自己的字」:`operatorHasAllOf`「is all of」、`operatorIsRelative`「is within」;
- 日期不晚於 / 不早於用 AG Grid 原字 `<=` / `>=`(<https://github.com/ag-grid/ag-grid/blob/release-36.3.0/community-modules/locale/src/en-US.ts#L129-L131>)。
- 對照表 = `../../lib/i18n/en-us-filter-operators.json`(DS 鍵 → AG Grid 鍵、行號、逐字);閘 `scripts/gates/browser/i18n-en-us-labels-invariant.mjs` OP-AG:英文字表 = 對照表 = 記錄的 AG Grid 原文,例外只准上面那兩個。
- 四家各缺什麼:

| 家 | 缺的運算子 |
|---|---|
| [AG Grid](https://github.com/ag-grid/ag-grid/blob/release-36.3.0/community-modules/locale/src/en-US.ts#L118-L158)(採用) | has all of;相對日期是逐區間各一個運算子 |
| [MUI X](https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/constants/localeTextConstants.ts#L153-L202) | between、相對日期、has all of、has none of、布林述語 |
| [Airtable](https://support.airtable.com/docs/filtering-records-using-conditions) | starts / ends with、between、布林述語 |
| [HubSpot](https://knowledge.hubspot.com/segments/determine-filter-criteria) | 布林述語、日期 on or before / after |

## Sources(M8 benchmark)

- [Airtable filter records](https://support.airtable.com/docs/filtering-records-using-conditions)
- [Airtable single select](https://support.airtable.com/docs/single-select-field)
- [Airtable multiple select](https://support.airtable.com/docs/multiple-select-field)
- [Notion API filter](https://developers.notion.com/reference/post-database-query-filter)
- [go-notion SDK source](https://github.com/sorcererxw/go-notion/blob/master/api.go)

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `data-table.spec.md`
