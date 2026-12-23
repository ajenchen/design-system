# filter-operators.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/DataTable/filter-operators.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## ClickUp 對照撤回的經過

規則留在 `filter-operators.spec.md`「檔頭」。

ClickUp(原本的 CU 欄)2026-11-16 因沒留一手網址撤回;2026-12-11(BL-265)重讀檔尾當時留下的 4 條 ClickUp 網址:兩條說明中心頁(help.clickup.com)回 403、讀不到;兩條 API 文件講的是 API 的運算子,不是使用者在畫面上看到的那一組,而且和 CU 欄對不上 —— [filter-views](https://developer.clickup.com/docs/filter-views) 逐字「All Custom Field types support the EQ (equals) and NOT (not equals) filter operators.」、「EQ (equals): Checks if the field exactly matches the specified value(s).」(CU 欄卻寫文字欄沒有 `is`),全頁沒有「contains」運算子(CU 欄卻寫文字欄有 `contains`);[range](https://developer.clickup.com/docs/range) 只寫 `RANGE`「allows you to filter tasks using Custom Fields by specifying a range of values」。四條都不支持 CU 欄任何一格,所以 CU 欄與依它寫的句子全部拿掉,設計理由改寫成本 DS 自己的(M22;運算子組合本身沒有改)。

## v3 變動清單(2026-12-23 整理前)

規則留在 `filter-operators.spec.md`「v3 變動 changelog」。

- **砍 `number.between`**(9→8 ops)— 同 field 重複 condition 可組合 `gte X AND lte Y`,區間沒有自然的單一控件視覺,本 DS 也沒有 NumberRangeInput 元件
- **加 `column.meta.includeTime: boolean` 旗標** — 同一欄型用旗標切換是否含時間,不另設 datetime column type
- **加 ValueShape `datetime_single` / `datetime_range`** — `includeTime=true` 時切到這兩個 shape
- **datetime 不另設 relative shape** — `is_relative` 維持 `date_relative`(relative 邏輯不變;12-shape 表與 code `ValueShape` union 皆無 `datetime_relative`)
- **filter 比對精度**:`includeTime=true` 走 ms 精度;default day 級(`startOfDay` 截斷,含 `is` 日期比對 — 2026-07-04 Q6 實作於 `filter-tree.ts` `datePrecision`)(含時間的欄若照日截斷,同一天不同時刻的值會被當成相等)
- **不新增 `time-only` column type**(業界沒人做,罕見場景)—— 後續 Phase C(2026-05-05)已補 `'time'` columnType 供 cell render(`<TimePicker>`);`time_*` ValueShape 留待日後。**`time` 欄不進篩選面板的欄位清單**(【AI 推導】:依`filter-operators.spec.md`「2026-05-02 v3 datetime 拍板」第 13 項 `time-only` 場景 v1 不做;時間值套日期的條件必定 0 筆,寫 `filterable: true` 也不放行)。之前存下來的條件若已經用了它,那一列照樣顯示它的欄名、清單裡也還有它,才看得出要改或刪哪一條;別的列與新加的條件都選不到(2026-12-22)。依據:[MUI X](https://github.com/mui/mui-x/blob/4dd2a2eb1ab206288b2095a99a0117adf9c20bb4/packages/x-data-grid/src/components/panel/filterPanel/GridFilterFormBase.tsx#L269-L278)「Yields a valid value if the current filter belongs to a column that is not filterable」,那一列照樣列出這個欄,新條件只列可篩選的;[NocoDB](https://github.com/nocodb/nocodb/blob/bdf95372eccb04f77fcba61dc44765f5aa53dec2/packages/nc-gui/components/smartsheet/toolbar/FieldListAutoCompleteDropdown.vue#L82-L87)「if the field is used in filter, then show it anyway」(平常不列的系統欄);[Baserow](https://github.com/baserow/baserow/blob/0cae32194171ed649a93f2facc320b05d33081fb/web-frontend/modules/database/components/view/ViewFieldConditionItem.vue#L23-L28)「:disabled="!hasCompatibleFilterTypes(field, filterTypes)"」,欄名看得到、選不到

## 設計語言一致性自查表

規則留在 `filter-operators.spec.md`「4. 設計語言一致性自查」。

| 一致性面向 | 對齊狀態 |
|---|---|
| 統一用 `is_set` / `is_not_set`(不混 `is_empty`) | 9 types 全用(boolean 豁免) |
| select / person 用 `is` 配多值 picker(不另設 `is_any_of`) | ✓ |
| multiSelect / multiPerson 用 `has_*` 動詞 | ✓ |
| number 不設 `between`(v3 砍 — 同 field `gte AND lte` 組合替代,見拍板 #10) | ✓ |
| date 用 `before/after/between/relative` + `is_set` 不混 Airtable `is_empty` 風(https://support.airtable.com/docs/filtering-records-using-conditions) | ✓ |
| v2 加的 6 個:`is` / `is_not`(string、url)與 `is_on_or_before` / `is_on_or_after` AT 與 NT 都有;`starts_with` / `ends_with` 只有 NT(理由見 `url` 段) | 照上方各表的 AT / NT 欄 |

**未跑 audit / test 驗證**,只與 AT / NT 兩家的說明文件自我比對(網址見檔頭與檔尾 Sources)。

## 2026-05-02 v2 / v3 拍板紀錄兩張表

規則留在 `filter-operators.spec.md`「6. 拍板紀錄」。

> 2026-12-11(BL-265):#2、#4、#10 括號裡的理由原本引第三方對照(原文「CU minimal 不夠」「CU gap」「2/3 業界共識」;那一家的對照已撤回,見檔頭),改成本 DS 自己的理由;決議本身不變。

**2026-05-02 v2 拍板**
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

**2026-05-02 v3 datetime 拍板**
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

## 「本週」從寫死週一改成跟語系

規則留在 `filter-operators.spec.md`「8. 邊界案例」。

- **relative 區間邊界**:全部 local time、雙端 inclusive(`startOfDay`–`endOfDay`);`past_7_days` = 7 天前 00:00 起**含今天整天**;`this_week` / `last_week` / `next_week` 的「一週從哪天開始」照這一欄:`meta.weekStartsOn` 有寫就用,沒寫由 `meta.locale` 推(語系 → CLDR,規則住 `packages/design-system/src/components/DateGrid/date-grid.spec.md`「週起始日」,實作 `packages/design-system/src/lib/date-locale.ts`),都沒寫 = DS 日期元件預設語系 zh-TW = **週日起**。panel 建 condition 時固化進 `condition.weekStartsOn`(與 `datePrecision` 同一組寫入點);沒帶這個欄位的 condition(舊 tree、consumer 自己組的)同樣用 zh-TW = 週日。同一欄的日期格編輯器與篩選值的日期選擇器用同一個值,畫面上的週與篩出來的週一致。**2026-11-24 前寫死週一**,跟同一欄日期選擇器(週日起)不一致;改依據 = user 2026-11-24 先問「應該是不同的設定？但都可以有預設？世界級的設計如何設計？」,看過研究與 CLDR 實測後選「跟語系的 CLDR (Recommended)」(選項為 AI 擬;決策總帳該列備註:行事曆 / 日期選擇器 / 表格「本週」篩選各有 weekStartsOn 參數,沒傳時同一個規則)。對照:官方寫明「本週」篩選與日期選擇器跟不同來源走的只查到 Jira —— JQL `startOfWeek` 在站台「Look and feel」的 Date Picker ISO8601 設定關閉時預設週日、可加位移改週一(https://support.atlassian.com/jira-software-cloud/docs/jql-functions/;這筆研究核對為部分成立,只引成立的這一段 —— 官方沒寫 `endOfWeek` 也跟這個設定,也沒正面寫開啟 ISO8601 後改週一),issue view 的日期欄位則跟使用者個人語系(https://jira.atlassian.com/browse/JRACLOUD-71611);本 DS 讓兩者同一個來源,不重演這個不一致。

## 英文用字照 AG Grid 的查證

規則留在 `filter-operators.spec.md`「9. 換字與英文用字」。

- i18n 策略 — registry 繁中 label 保持預設 SSOT；`DataTableFilterPanel labels` 可 deep-partial override operator、relative-date group / option 與全部 panel chrome(2026-07-31)
- I18nProvider(2026-12-01,BL-087)— 運算子的字一個語意一個鍵(`FILTER_OPERATOR_DEFAULT_LABELS`,同一個 op 在不同欄型別意思不同就分鍵:文字 `is` = `operatorTextIs`、單選 / 人員 `is` = `operatorIs`、日期 `is` = `operatorDateIs`(2026-12-01 BL-128 拆出,英文不同)、人員 `is_set` = `operatorIsAssigned`…),registry 每條 `labelKey` 指向它、`label` 從它取;相對日期同法(`DATE_RELATIVE_DEFAULT_LABELS`)。順序:`labels.operatorLabels[op]` → I18nProvider `data-table-filter-panel.<鍵>` → 預設。`OperatorSpec.labelEn` 已刪(沒有出處的英文)
- 英文(2026-12-01,BL-128)— user 原話:「篩選面板的運算子確保就是找一家最世界級的設計且運算子種類不小於我們的,然後直接參考,不同運算子的文案請勿分不同的設計系統去參考」。一手查證四家**都不涵蓋 DS 全部運算子**:MUI X(<https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/constants/localeTextConstants.ts#L153-L202>)缺 between / 相對日期 / has all of / has none of / 布林述語;AG Grid(<https://github.com/ag-grid/ag-grid/blob/release-36.3.0/community-modules/locale/src/en-US.ts#L118-L158>)缺 has all of、相對日期是逐區間各一個運算子;Airtable(<https://support.airtable.com/docs/filtering-records-using-conditions>)缺 starts / ends with、between、布林述語;HubSpot(<https://knowledge.hubspot.com/segments/determine-filter-criteria>)缺布林述語與日期 on or before / after。user 2026-12-01「篩選條件用字照你建議」= **整套逐字照 AG Grid advancedFilter**(缺口最少、同樣是「欄位 / 運算子 / 值」小寫片語),AG Grid 沒有的兩個鍵由 DS 照同一種小寫片語自補、逐個標「AG Grid 沒有,DS 自己的字」:`operatorHasAllOf`「is all of」、`operatorIsRelative`「is within」;日期不晚於 / 不早於用 AG Grid 原字 `<=` / `>=`(<https://github.com/ag-grid/ag-grid/blob/release-36.3.0/community-modules/locale/src/en-US.ts#L129-L131>;2026-12-01 協調者更正:給 user 的選項原先把它們列成 AG Grid 缺的,實際 AG Grid 有,照「整套照一家」原則改用)。覆蓋表 = `packages/design-system/src/lib/i18n/en-us-filter-operators.json`(DS 鍵 → AG Grid 鍵、行號、逐字);閘 `scripts/gates/browser/i18n-en-us-labels-invariant.mjs` OP-AG(英文字表 = 覆蓋表 = 記錄的 AG Grid 原文,例外只准這兩個;對照組:改一個字、多一個沒列的例外各自紅)
