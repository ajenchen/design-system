# Advanced Filter 設計原則(Operator × ColumnType × ValueShape SSOT,v3)

> **狀態**:已落地 — registry 寫成 `filter-operators.ts`,`filter-tree.ts` + filter panel 家族消費(`data-table-filter-panel.tsx`;row/picker 直接消費點在 2026-07-14 拆檔子模組 `data-table-filter-group.tsx` / `data-table-filter-value-picker.tsx`)(原 draft 兩個升級條件皆已達成,2026-06-11 對齊)。
> **M8 benchmark**:對照 Airtable(AT,[篩選條件說明](https://support.airtable.com/docs/filtering-records-using-conditions))/ Notion(NT,[資料庫查詢篩選 API](https://developers.notion.com/reference/post-database-query-filter))兩家。ClickUp(原本的 CU 欄)2026-11-16 因沒留一手網址撤回;2026-12-11(BL-265)重讀檔尾當時留下的 4 條 ClickUp 網址:兩條說明中心頁(help.clickup.com)回 403、讀不到;兩條 API 文件講的是 API 的運算子,不是使用者在畫面上看到的那一組,而且和 CU 欄對不上 —— [filter-views](https://developer.clickup.com/docs/filter-views) 逐字「All Custom Field types support the EQ (equals) and NOT (not equals) filter operators.」、「EQ (equals): Checks if the field exactly matches the specified value(s).」(CU 欄卻寫文字欄沒有 `is`),全頁沒有「contains」運算子(CU 欄卻寫文字欄有 `contains`);[range](https://developer.clickup.com/docs/range) 只寫 `RANGE`「allows you to filter tasks using Custom Fields by specifying a range of values」。四條都不支持 CU 欄任何一格,所以 CU 欄與依它寫的句子全部拿掉,設計理由改寫成本 DS 自己的(M22;運算子組合本身沒有改)。**v3 加 datetime / includeTime + 砍 number.between(同 field 兩筆 condition 即可組出區間)**。
> **設計路線**:**同欄多條件 + `is` 多值** 為 baseline,合理 + 不衝突 + 真實用的擴充採納。
> **檔位**:暫放 DataTable/,若決定抽 `patterns/advanced-filter/` 再搬。

## v3 變動 changelog

- **砍 `number.between`**(9→8 ops)— 同 field 重複 condition 可組合 `gte X AND lte Y`,區間沒有自然的單一控件視覺,本 DS 也沒有 NumberRangeInput 元件
- **加 `column.meta.includeTime: boolean` 旗標** — 同一欄型用旗標切換是否含時間,不另設 datetime column type
- **加 ValueShape `datetime_single` / `datetime_range`** — `includeTime=true` 時切到這兩個 shape
- **datetime 不另設 relative shape** — `is_relative` 維持 `date_relative`(relative 邏輯不變;12-shape 表與 code `ValueShape` union 皆無 `datetime_relative`)
- **filter 比對精度**:`includeTime=true` 走 ms 精度;default day 級(`startOfDay` 截斷,含 `is` 日期比對 — 2026-07-04 Q6 實作於 `filter-tree.ts` `datePrecision`)(含時間的欄若照日截斷,同一天不同時刻的值會被當成相等)
- **不新增 `time-only` column type**(業界沒人做,罕見場景)—— 後續 Phase C(2026-05-05)已補 `'time'` columnType 供 cell render(`<TimePicker>`);`time_*` ValueShape 留待日後。**`time` 欄不進篩選面板的欄位清單**(【AI 推導】:依本檔「2026-05-02 v3 datetime 拍板」第 13 項 `time-only` 場景 v1 不做;時間值套日期的條件必定 0 筆,寫 `filterable: true` 也不放行)。之前存下來的條件若已經用了它,那一列照樣顯示它的欄名、清單裡也還有它,才看得出要改或刪哪一條;別的列與新加的條件都選不到(【AI 推導】,2026-12-22)

## 1. ValueShape canonical(12 種)

每個 operator 的「值該用什麼 picker」由 ValueShape 決定 — panel 只認 ValueShape,不認 op。新增 op 只需 map 到既有 shape。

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
| `select_single` | `<Select>` from `column.meta.options` | (預留)罕用 |
| `person_single` | `<PeoplePicker>` 單選 | (預留)罕用 |

**date_relative 預設選項**(13 個,分過去 / 目前 / 未來三組 — 對齊 code `DATE_RELATIVE_OPTIONS` / `DATE_RELATIVE_GROUPS`):
`today / yesterday / tomorrow / this_week / last_week / next_week / this_month / last_month / next_month / past_7_days / past_30_days / next_7_days / next_30_days`

**`number_range` 已砍**(配合 `number.between` 砍除)。

## 2. Operator Registry — 各 columnType 完整 op set

### `string`(6 ops)
| op key | 中 | en | valueShape | AT | NT |
|---|---|---|---|---|---|
| `contains` | 包含 | contains | `text` | ✓ | ✓ |
| `does_not_contain` | 不包含 | does not contain | `text` | ✓ | ✓ |
| `is` | 等於 | is | `text` | ✓ | ✓ |
| `is_not` | 不等於 | is not | `text` | ✓ | ✓ |
| `is_set` | 已設定 | is set | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | is not set | `none` | ✓ | ✓ |

**default op**:`contains`。
**為何有 `is` / `is_not`**(v2 加;AT + NT 都有):`title is "Project Alpha"` 跟 `contains "Project"` 語意不同 — 精確等於不被部分匹配誤觸發。

### `url`(8 ops — 獨立於 string)
| op key | 中 | en | valueShape | AT | NT |
|---|---|---|---|---|---|
| `contains` | 包含 | contains | `text` | ✓ | ✓ |
| `does_not_contain` | 不包含 | does not contain | `text` | ✓ | ✓ |
| `is` | 等於 | is | `text` | ✓ | ✓ |
| `is_not` | 不等於 | is not | `text` | ✓ | ✓ |
| `starts_with` | 開頭為 | starts with | `text` | — | ✓ |
| `ends_with` | 結尾為 | ends with | `text` | — | ✓ |
| `is_set` | 已設定 | is set | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | is not set | `none` | ✓ | ✓ |

**default op**:`contains`。
**為何獨立 string**:URL filtering 場景 prefix / suffix 匹配是強剛需(`starts_with "https://"` / `ends_with ".pdf"`)。string 場景則否。語意分流避免 over-extension。

### `number` / `currency`(8 ops — v3 砍 between)
| op key | 中 | en | valueShape | AT | NT |
|---|---|---|---|---|---|
| `equals` | 等於 | = | `number` | ✓ | ✓ |
| `not_equals` | 不等於 | ≠ | `number` | ✓ | ✓ |
| `gt` | 大於 | > | `number` | ✓ | ✓ |
| `gte` | 大於等於 | ≥ | `number` | ✓ | ✓ |
| `lt` | 小於 | < | `number` | ✓ | ✓ |
| `lte` | 小於等於 | ≤ | `number` | ✓ | ✓ |
| `is_set` | 已設定 | is set | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | is not set | `none` | ✓ | ✓ |

**default op**:`equals`。`currency` 共用同 set,渲染依 `column.meta.precision/prefix` 格式化。
**`between` 已砍**:同 field 重複 condition 可組 `gte X AND lte Y`,區間沒有自然的單一控件,本 DS 也沒有 NumberRangeInput 元件。

### `date` / `datetime`(9 ops — `includeTime` 旗標切 ValueShape)
| op key | 中 | en | valueShape(includeTime=false → true) | AT | NT |
|---|---|---|---|---|---|
| `is` | 是 | is | `date_single` → `datetime_single` | ✓ | ✓ |
| `is_before` | 早於 | before | `date_single` → `datetime_single` | ✓ | ✓ |
| `is_after` | 晚於 | after | `date_single` → `datetime_single` | ✓ | ✓ |
| `is_on_or_before` | 不晚於 | on or before | `date_single` → `datetime_single` | ✓ | ✓ |
| `is_on_or_after` | 不早於 | on or after | `date_single` → `datetime_single` | ✓ | ✓ |
| `is_between` | 介於 | between | `date_range` → `datetime_range` | ✓ | — |
| `is_relative` | 相對 | relative | `date_relative`(不變,relative 仍 day-level) | ✓ | ✓ |
| `is_set` | 已設定 | is set | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | is not set | `none` | ✓ | ✓ |

**default op**:`is`。
**為何有 `is_on_or_before` / `is_on_or_after`**(v2 加;AT + NT 都有):實務「截止 ≤ 今天(含當天)」不能用嚴格 `before` 表達。
**`includeTime` 行為**:`column.meta.includeTime=true` 時 ValueShape 切 datetime_*,filter 比對走 ms 精度。`is_relative` 不受影響(relative 本質仍 day-level,`today` = 從今天 00:00 到 23:59:59)。

### `select`(4 ops — `is` 直接收多值,不另設 is_any_of)
| op key | 中 | en | valueShape | AT | NT |
|---|---|---|---|---|---|
| `is` | 是 | is | `select_multi` | ✓ | ✓ |
| `is_not` | 不是 | is not | `select_multi` | ✓ | ✓ |
| `is_set` | 已設定 | is set | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | is not set | `none` | ✓ | ✓ |

**default op**:`is`。
**關鍵**:`is` / `is_not` 配 `select_multi`(picker 多選,1 個值也合法)。
- `is [Open]` = Open
- `is [Open, Review]` = Open OR Review

`is` 直接接受多值,**不另設 `is_any_of` / `is_none_of`**(Airtable 單選欄另有 "is any of",https://support.airtable.com/docs/filtering-records-using-conditions;本 DS 認為過度切)。

### `multiSelect`(5 ops)
| op key | 中 | en | valueShape | AT | NT |
|---|---|---|---|---|---|
| `has_any_of` | 含其中之一 | Any | `select_multi` | ✓ | ✓(叫 contains)|
| `has_all_of` | 全部包含 | All | `select_multi` | ✓ | — |
| `has_none_of` | 不含其中任一 | None of | `select_multi` | ✓ | ✓(叫 does_not_contain)|
| `is_set` | 已設定 | is set | `none` | ✓ | ✓ |
| `is_not_set` | 未設定 | is not set | `none` | ✓ | ✓ |

**default op**:`has_any_of`。**`is_exactly` 已砍**(原記 user 確認 v1 不需,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;實務 edge case)。

### `select` vs `multiSelect` op set 為何不同(根源 cell 資料形狀)

| | `select`(cell = 單一字串) | `multiSelect`(cell = 字串陣列) |
|---|---|---|
| 1-to-1 比對 | ✓ `is` / `is_not`(picker 多選 OR-語意) | ✗ 不適用(陣列比單值 ambiguous) |
| 集合運算 | ✗ 不適用 | ✓ `has_any_of` / `has_all_of` / `has_none_of` |

差異**根源於 cell 資料形狀**,不是 picker 不同。Value picker 兩者都共用 `<Combobox>` DS 既有元件(code 真值 `data-table-filter-value-picker.tsx` select_multi case;2026-07-14 拆檔自 panel)。

### `person`(4 ops — 跟 select 同邏輯)
| op key | 中 | en | valueShape | AT | NT |
|---|---|---|---|---|---|
| `is` | 是 | is | `person_multi` | ✓ | ✓ |
| `is_not` | 不是 | is not | `person_multi` | ✓ | ✓ |
| `is_set` | 已指派 | is set | `none` | ✓ | ✓ |
| `is_not_set` | 未指派 | is not set | `none` | ✓ | ✓ |

**default op**:`is`。一格一個人、picker 可多選(同 `select`:`is [甲, 乙]` = 甲 OR 乙)。

### `multiPerson`(5 ops — 跟 multiSelect 同邏輯)
| op key | 中 | en | valueShape | AT | NT |
|---|---|---|---|---|---|
| `has_any_of` | 含其中之一 | Any | `person_multi` | ✓ | ✓ |
| `has_all_of` | 全部包含 | All | `person_multi` | ✓ | — |
| `has_none_of` | 不含其中任一 | None of | `person_multi` | ✓ | ✓ |
| `is_set` | 已指派 | is set | `none` | ✓ | ✓ |
| `is_not_set` | 未指派 | is not set | `none` | ✓ | ✓ |

**default op**:`has_any_of`。

### `boolean`(2 ops)
| op key | 中 | en | valueShape | AT | NT |
|---|---|---|---|---|---|
| `is_true` | 是 | is checked | `none` | ✓ | ✓ |
| `is_false` | 否 | is not checked | `none` | ✓ | ✓ |

**default op**:`is_true`。**沒有 `is_set`**(boolean 在 DB 通常 default false,語意上不存在 unset 狀態)。

## 3. 數量總覽(v3)

| Type | ops 數 | 備註 |
|---|---|---|
| `string` | 6 | v2 加 `is` / `is_not` |
| `title`(可開啟的文字欄,2026-11-29)| 6 | 與 `string` 同一組(`filter-operators.ts` `title: STRING_OPS`;開詳情是格的行為,不是資料的差別;不另計入下方總數) |
| `url` | 8 | 比 `string` 多 `starts_with` / `ends_with`(獨立 type) |
| `number` / `currency` | **8**(v3 砍 between) | — |
| `date` | 9 | v2 加 `is_on_or_before` / `is_on_or_after`(`includeTime` 切 ValueShape) |
| `select` | 4 | — |
| `multiSelect` | 5 | — |
| `person` | 4 | — |
| `multiPerson` | 5 | — |
| `boolean` | 2 | — |
| **總計** | **51 ops, 9 types** | — |

**ColumnType meta 擴充**:`includeTime?: boolean`(date 用);`weekStartsOn?: 0–6`(date 用,2026-11-24;見「8. 邊界案例」relative 區間邊界)。
**ValueShape 12 種**(加 `datetime_single` / `datetime_range`,砍 `number_range`)。

## 4. 設計語言一致性自查(本 DS 內部一致;外部對照只看 AT / NT 兩欄)

| 一致性面向 | 對齊狀態 |
|---|---|
| 統一用 `is_set` / `is_not_set`(不混 `is_empty`) | 9 types 全用(boolean 豁免) |
| select / person 用 `is` 配多值 picker(不另設 `is_any_of`) | ✓ |
| multiSelect / multiPerson 用 `has_*` 動詞 | ✓ |
| number 不設 `between`(v3 砍 — 同 field `gte AND lte` 組合替代,見拍板 #10) | ✓ |
| date 用 `before/after/between/relative` + `is_set` 不混 Airtable `is_empty` 風(https://support.airtable.com/docs/filtering-records-using-conditions) | ✓ |
| v2 加的 6 個:`is` / `is_not`(string、url)與 `is_on_or_before` / `is_on_or_after` AT 與 NT 都有;`starts_with` / `ends_with` 只有 NT(理由見 `url` 段) | 照上方各表的 AT / NT 欄 |

**未跑 audit / test 驗證**,只與 AT / NT 兩家的說明文件自我比對(網址見檔頭與檔尾 Sources)。

## 5. TypeScript 結構(已落地)

型別與 registry 落地於 `filter-operators.ts`(`ValueShape` 12 種含 `datetime_*`、無 `number_range`;`OPERATOR_REGISTRY` / `DEFAULT_OPERATOR`;`getValueShape` 處理 `includeTime` auto-promote)。Tree 型別與求值在 `filter-tree.ts`。原 v2 草案已退役,以 code 為準。

## 6. 拍板紀錄

> 2026-12-11(BL-265):#2、#4、#10 括號裡的理由原本引第三方對照(原文「CU minimal 不夠」「CU gap」「2/3 業界共識」;那一家的對照已撤回,見檔頭),改成本 DS 自己的理由;決議本身不變。

### 2026-05-02 v2 拍板
| # | 議題 | 決議 |
|---|---|---|
| 1 | 設計路線 | **同一欄位可疊多筆 condition、`is` 直接收多值**為 baseline,合理擴充採納 |
| 2 | `string` 擴 `is` / `is_not` | ✅ 採用(精確等於不被部分匹配誤觸發,見第 2 節 `string`) |
| 3 | `url` 獨立 type 擴 `starts_with` / `ends_with` | ✅ 採用(URL prefix 強剛需) |
| 4 | `date` 擴 `is_on_or_before` / `is_on_or_after` | ✅ 採用(「截止 ≤ 今天」要含當天,見第 2 節 `date`) |
| 5 | `multiSelect` 走 5 ops(含 `has_all_of`)| ✅ |
| 6 | `is_exactly` 全砍 | ✅ |
| 7 | registry 繁中 label 作預設；panel 以 `labels.operatorLabels` / relative-date maps 提供 consumer i18n override | ✅ 2026-07-31 落地 |
| 8 | op 命名 snake_case | ✅ |
| 9 | 統一 `is_set` / `is_not_set`(不混 `is_empty`) | ✅ |

### 2026-05-02 v3 datetime 拍板
| # | 議題 | 決議 |
|---|---|---|
| 10 | `number.between` | ❌ 砍(同欄 `gte AND lte` 組得出區間,見第 2 節 `number`) |
| 11 | `date` 加 `includeTime` 旗標,不另設 datetime column type | ✅ 一個欄型 + 旗標,欄型清單不為時間多一種 |
| 12 | `includeTime=true` 時 filter 走 ms 精度 | ✅ 含時間的值不被截到當天 |
| 13 | `time-only` 場景 v1 不做 | ✅ 業界沒人做 |
| 14 | DateTimePicker 走 Ant idiom(`showTime`)| ✅ |
| 15 | DateTimeRangePicker layout = single calendar + time panel(showTime 模式)| ✅ 對齊 Ant 實際行為(rc-picker:showTime 時 `internalMode` 變成 `'datetime'`,`multiplePanel = internalMode === picker && internalMode !== 'time'` 為 false → 只開一個月曆,https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/RangePicker.tsx#L388-L392)|
| 16 | 先做 advanced filter 主架構,DateTimePicker 排 phase D 平行 track | ✅ |
| 17 | filter 範圍 Input 不需新變體 | ✅ |

## 7. 同 field 可重複加 condition(設計約束)

同一 field 可加多筆 condition(用 AND 組出區間或排除),例:

```
(Status is Open OR Status is Review) AND Priority is High
```

我們的 FilterTree model 天然支援。

**技術坑(信心 85%,`data-table.spec.md`「L4:Advanced Filter」「二、求值策略」詳)**:TanStack `ColumnFiltersState` per-column 一筆 filter value,N 條同 column 會 AND-chain 不能 OR。**業界標準解法**:棄用 `columnFilters`,改自管 FilterTree state + 用 `globalFilter` + 自訂 `globalFilterFn` 走樹求 boolean。

## 8. 邊界案例(code 真值 — `filter-tree.ts` / filter panel 家族:`data-table-filter-panel.tsx` + `data-table-filter-group.tsx`)

- **Condition 值空 / 未選 field**:視為 incomplete,求值 **pass-through**(不過濾任何 row);空值 ≠ `is_not_set`(後者是顯式 op)— `isConditionComplete` 守門
- **空值只有一種判法**(格的值與條件的值同一個,`filter-tree.ts` `isEmptyValue`):`null` / `undefined` / 空字串 / 空陣列。多選、多人清空後的值是 `[]`,跟從沒填過一樣 —— `is_not_set` 找得到、`is_set` 不列出(排序同一條,`data-table.spec.md`);條件的值選了又全部取消(`[]`)= 沒填,照上一條 pass-through
- **空白的數字格不是 0**:`equals` / `gt` / `gte` / `lt` / `lte` 都不列出它(要找空白格用 `is_not_set`);同空白的日期格
- **群組刪光 condition**:空群組保留並 pass-through(true),panel 顯示「移除空群組」按鈕由 user 顯式刪除,不自動消失
- **巢狀深度**:1-level cap 由 TypeScript 型別鎖死(`FilterGroup.children: FilterCondition[]`),無 runtime guard;繞過型別塞入的非 condition 物件缺 `field`/`op` → incomplete → pass-through,不 crash
- **relative 區間邊界**:全部 local time、雙端 inclusive(`startOfDay`–`endOfDay`);`past_7_days` = 7 天前 00:00 起**含今天整天**;`this_week` / `last_week` / `next_week` 的「一週從哪天開始」照這一欄:`meta.weekStartsOn` 有寫就用,沒寫由 `meta.locale` 推(語系 → CLDR,規則住 `../DateGrid/date-grid.spec.md`「週起始日」,實作 `../../lib/date-locale.ts`),都沒寫 = DS 日期元件預設語系 zh-TW = **週日起**。panel 建 condition 時固化進 `condition.weekStartsOn`(與 `datePrecision` 同一組寫入點);沒帶這個欄位的 condition(舊 tree、consumer 自己組的)同樣用 zh-TW = 週日。同一欄的日期格編輯器與篩選值的日期選擇器用同一個值,畫面上的週與篩出來的週一致。**2026-11-24 前寫死週一**,跟同一欄日期選擇器(週日起)不一致;改依據 = user 2026-11-24 先問「應該是不同的設定？但都可以有預設？世界級的設計如何設計？」,看過研究與 CLDR 實測後選「跟語系的 CLDR (Recommended)」(選項為 AI 擬;決策總帳該列備註:行事曆 / 日期選擇器 / 表格「本週」篩選各有 weekStartsOn 參數,沒傳時同一個規則)。對照:官方寫明「本週」篩選與日期選擇器跟不同來源走的只查到 Jira —— JQL `startOfWeek` 在站台「Look and feel」的 Date Picker ISO8601 設定關閉時預設週日、可加位移改週一(https://support.atlassian.com/jira-software-cloud/docs/jql-functions/;這筆研究核對為部分成立,只引成立的這一段 —— 官方沒寫 `endOfWeek` 也跟這個設定,也沒正面寫開啟 ISO8601 後改週一),issue view 的日期欄位則跟使用者個人語系(https://jira.atlassian.com/browse/JRACLOUD-71611);本 DS 讓兩者同一個來源,不重演這個不一致。

**A11y / Loading(明文 N/A)**:本 spec 是 Operator × ColumnType × ValueShape 資料模型 SSOT(非 UI 元件)——filter panel 的互動 a11y / loading 狀態屬 UI 層 owner(`data-table.spec.md` + filter panel 家族元件)與各 Field 控件 spec。

## 9. Phase B 進度

- [x] ValueShape × DS 元件對照 — 完成,coverage 10/12 直接消費 + 2 預留;datetime 走 `<DatePicker showTime>` / `<DatePickerRange showTime>` prop variant(M21,非新元件)
- [x] InputSurface 議題消失(配合砍 `number.between`)
- [x] FilterTree data model + DataTable 耦合 — 已落地 `filter-tree.ts` + `data-table-filter-panel.tsx`(原規劃 `advanced-filter.draft.md` 未另立檔,內容即本 spec + code)
- [x] datetime spec — 併入本 spec v3(原規劃 `datetime-picker.draft.md` 不需要,無新元件)
- [x] i18n 策略 — registry 繁中 label 保持預設 SSOT；`DataTableFilterPanel labels` 可 deep-partial override operator、relative-date group / option 與全部 panel chrome(2026-07-31)
- [x] I18nProvider(2026-12-01,BL-087)— 運算子的字一個語意一個鍵(`FILTER_OPERATOR_DEFAULT_LABELS`,同一個 op 在不同欄型別意思不同就分鍵:文字 `is` = `operatorTextIs`、單選 / 人員 `is` = `operatorIs`、日期 `is` = `operatorDateIs`(2026-12-01 BL-128 拆出,英文不同)、人員 `is_set` = `operatorIsAssigned`…),registry 每條 `labelKey` 指向它、`label` 從它取;相對日期同法(`DATE_RELATIVE_DEFAULT_LABELS`)。順序:`labels.operatorLabels[op]` → I18nProvider `data-table-filter-panel.<鍵>` → 預設。`OperatorSpec.labelEn` 已刪(沒有出處的英文)
- [x] 英文(2026-12-01,BL-128)— user 原話:「篩選面板的運算子確保就是找一家最世界級的設計且運算子種類不小於我們的,然後直接參考,不同運算子的文案請勿分不同的設計系統去參考」。一手查證四家**都不涵蓋 DS 全部運算子**:MUI X(<https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/constants/localeTextConstants.ts#L153-L202>)缺 between / 相對日期 / has all of / has none of / 布林述語;AG Grid(<https://github.com/ag-grid/ag-grid/blob/release-36.3.0/community-modules/locale/src/en-US.ts#L118-L158>)缺 has all of、相對日期是逐區間各一個運算子;Airtable(<https://support.airtable.com/docs/filtering-records-using-conditions>)缺 starts / ends with、between、布林述語;HubSpot(<https://knowledge.hubspot.com/segments/determine-filter-criteria>)缺布林述語與日期 on or before / after。user 2026-12-01「篩選條件用字照你建議」= **整套逐字照 AG Grid advancedFilter**(缺口最少、同樣是「欄位 / 運算子 / 值」小寫片語),AG Grid 沒有的兩個鍵由 DS 照同一種小寫片語自補、逐個標「AG Grid 沒有,DS 自己的字」:`operatorHasAllOf`「is all of」、`operatorIsRelative`「is within」;日期不晚於 / 不早於用 AG Grid 原字 `<=` / `>=`(<https://github.com/ag-grid/ag-grid/blob/release-36.3.0/community-modules/locale/src/en-US.ts#L129-L131>;2026-12-01 協調者更正:給 user 的選項原先把它們列成 AG Grid 缺的,實際 AG Grid 有,照「整套照一家」原則改用)。覆蓋表 = `../../lib/i18n/en-us-filter-operators.json`(DS 鍵 → AG Grid 鍵、行號、逐字);閘 `scripts/gates/browser/i18n-en-us-labels-invariant.mjs` OP-AG(英文字表 = 覆蓋表 = 記錄的 AG Grid 原文,例外只准這兩個;對照組:改一個字、多一個沒列的例外各自紅)
- [→] Phase B.5 lock canonical via `/ensure-canonical`(spec 全收斂後)

## Sources(M8 benchmark)

- [Airtable filter records](https://support.airtable.com/docs/filtering-records-using-conditions)
- [Airtable single select](https://support.airtable.com/docs/single-select-field)
- [Airtable multiple select](https://support.airtable.com/docs/multiple-select-field)
- [Notion API filter](https://developers.notion.com/reference/post-database-query-filter)
- [go-notion SDK source](https://github.com/sorcererxw/go-notion/blob/master/api.go)

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `data-table.spec.md`
