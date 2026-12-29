---
component: DatePicker
family: 4
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isInputLike
benchmark:
  - Ant Design DatePicker: github.com/ant-design/ant-design/tree/master/components/date-picker
  - MUI X Date Pickers: github.com/mui/mui-x/tree/master/packages/x-date-pickers
  - react-day-picker: github.com/gpbl/react-day-picker
---

# DatePicker 設計原則

## 定位

DatePicker 是**單一日期**的輸入與顯示元件(form 場景選定絕對日期的 Field control)。組成(DateGrid + Popover、`Intl.DateTimeFormat` 格式化)見下方「實作基礎」與「格式化」。

共用規則見 `../Field/field-controls.spec.md`。本文件只記錄 DatePicker 特有的原則。

**Layout Family**:Family 4(Field control),結構與外觀照 `../Field/field-controls.spec.md`(`fieldWrapperStyles + [startIcon?] [<editable>] [endAction?]`)。

**實作基礎**:
- Trigger:`<div role="combobox" tabIndex={0}>` 包 `fieldWrapperStyles`。**刻意不用 native `<button>`**:trigger 裡有 `ItemInlineAction`(本身是 `<button>`),button 包 button 是 axe serious 違規;Combobox / Select / TimePicker 同一個寫法。div 沒有原生的鍵盤開啟,由元件自己的 `onKeyDown` 補(見「A11y 預設」)。**例外**:`DatePicker.Range` 的起訖兩端是真 `<button type="button">`(各自獨立,裡面沒有 inline-action)
- Popup:`Popover`(消費 overlay-surface pattern 外殼)
- DateGrid 主體:消費 `<DateGrid>` 內部 primitive(見 `../DateGrid/date-grid.spec.md`;`react-day-picker` 包裝成本 DS token);**不是** `<Calendar>` — `<Calendar>` 是 event 檢視 canvas,跟 DatePicker 無關

---

## Controlled-only rationale(Dim 26)

單日與範圍選擇都採 controlled-only。編輯時成對傳 `value` 與 `onChange`，型別本身不強制。

- 已選值由外層持有。
- 日期草稿與範圍的作用端 `activeEnd` 由元件管理，不能當成第二份已選值。

家族狀態分工與擴充條件見 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」。

### Open-pair rationale:defaultOpen + onOpenChange,無 controlled open(2026-06-12 deep-audit R2 補)

單日的開關由元件與草稿一起管理，避免漏掉提交或讓表格停在編輯狀態。

- 要確認時，`date-picker.tsx` 的 `handleConfirm` 送出再關閉;值沒變只關閉,不呼叫 `onChange`(`../Field/field-controls.spec.md`「重選目前這一項要不要通知？」)。
- `needConfirm=false` 又只選日期時，選日即關閉。帶時間時選日、選時間都不關，按「確定」才收起（見「showTime」的「行為」）。
- Esc 或點浮層外可收起面板:要確認時 = 放棄這次的選擇、欄位回到原值;不用確認時選了就已送出。時間選擇器沒有「要確認」這一種,每選一格就送出(`../TimePicker/time-picker.spec.md`「驗證時機」)。

**範圍例外**:`DatePicker.Range` 自己協調兩端與開關,只收 `defaultOpen`,不收 `onOpenChange` 與受控 `open`。`defaultOpen` 給 `InlineEdit` 這類就地編輯用:點一下進編輯就開好日曆、焦點在日曆裡,作用端從開始端起(user 2026-11-27 的原話見 `../InlineEdit/inline-edit.spec.md`「A11y 預設」的「Focus 管理(分流)」;做法與「從開始端起」【AI 推導】)。

---

## 何時用

- **單一日期選擇**：出生日、到期日、提醒日、發佈日
- **需要 locale-aware 顯示**（`Intl.DateTimeFormat` 自動處理年月日順序、月份語言）
- **需要視覺上與 Dialog / Popover / SelectMenu 一致的浮層體驗**（所有浮層都用我們的 token）
- **DataTable 的日期欄位**（自動整合，meta.type='date'）

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 日期範圍（from → to） | **`<DatePicker.Range>`** | 一個欄位放起訖兩端、共用一個浮層,見「DatePicker.Range」段 |
| 日期 + 時間（含時分） | **本元件加 `showTime`** | 同一個欄位多一欄時間,不另做一個元件,見「showTime」段 |
| 相對時間（「3 天前」「昨天」）| 自訂展示元件 | DatePicker 的 view 態是絕對日期；相對時間需要計算 + locale 格式化 |
| 純文字 YYYY-MM-DD（不需要 picker）| `Input` | 如 API debug 介面、不需互動的純記錄 |
| 生日等「只有月日、不需要年」的欄位 | 目前用 DatePicker 忍受年份 | 多數情境可接受；要極致可自訂 MonthDayPicker |
| 月 / 週 / 日的行程(event)檢視 | **`<Calendar>`**(`../Calendar/calendar.spec.md`) | DatePicker 是「選日期」的 form control;Calendar 是「看事件」的頁面。名字都有 calendar,是兩個不同的元件 |

---

## DateGrid popup(本 DS 自建)

DatePicker 用**本 DS 自建的 DateGrid** + Popover,不用瀏覽器原生 `<input type="date">`:原生日曆的樣子不受控、跨瀏覽器不一致,做不到跟 Dialog / SelectMenu / Combobox 等浮層同一套長相。

### 架構

```
<div role="combobox" tabIndex={0} fieldWrapperStyles>  ← Input wrapper 外觀
  <span>格式化的日期文字</span>
  <ItemInlineAction X />            ← 選用,clearable=true 時顯示(本身是 button)
  <CalendarIcon />                   ← 右側固定(lucide icon,視覺 affordance)
</div>
       │ 點擊 / Enter / Space 開啟
       ▼
<Popover>
  <DateGrid />                     ← react-day-picker + 本 DS token
</Popover>
```

### Cell state canonical

日期格每種狀態的視覺與 token 角色,正本是 `../DateGrid/date-grid.spec.md`「五種 cell state canonical」的狀態表;疊加時誰贏見同檔「組合狀態」,鄰月日子見同檔「鄰月日子:一條原則」。

**為什麼 selected 用 primary 非 neutral**:DatePicker 的 selected 是「**最終選定日期**」強 affordance,用 primary 顯示確定性。時間選項用灰底是另一種語意,見 `../TimePicker/time-picker.spec.md`「欄內 item 狀態」。

月份標題、‹ › 按鈕與星期列的樣式見 `../DateGrid/date-grid.spec.md`「Nav button canonical」與「Weekday header canonical」。

期間的灰底與預覽框看設計規格「色彩對照表」,其他日期格看 DateGrid 的同名那一則;完整 class 清單在量測用的 `CalendarTokens` story(class 欄直接 import `../DateGrid/date-grid.tsx` 的 `DATE_GRID_CLASSNAMES` 等,不手抄)。

### Spacing canonical(2026-04-21 對齊 user 附圖)

- 面板內距、‹ › 與日期格的對稱、日期格與星期列的尺寸,正本都是 `../DateGrid/date-grid.spec.md`「Spacing canonical」,本處不重述數值

### Typed input(Issue 10,2026-05-10 opt-in)

`typeable?: boolean`(預設 `false`,只有單日有):觸發欄位裡換成真的 `<input type="text" role="combobox">`,可以直接打字,也照樣點得開日曆(記得日期的人直接打,要對照星期的人開日曆點)。讀屏屬性掛在哪見「A11y 預設」,打錯怎麼標見「驗證時機」。

**認得哪些寫法**

**欄位自己會寫的字,原樣打回去一定是同一天**(BL-1435):先找「哪一天寫出來就是這串字」(`range-format.ts` `parseShownDate`),日月誰在前、月份寫成字、星期、上下午都照 Intl,不逐語系列規則。例外:沒寫日的、月份只寫一個字母的(`J` 是 1、6 還是 7 月)讀不回來,標錯;沒寫年的補今年(下方)。年只寫兩位數時跟瀏覽器同一條:00–49 是 20xx、50–99 是 19xx。

Parser `parseDateInput(input, { allowTime, showSeconds, locale, formatOptions })` 其餘接 ISO YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD / YYYY年MM月DD日 + native `Date.parse` fallback(RFC 'Mar 12 2026';年、月、日三段要齊、讀回的要正是打的那一天,「5」「2026/05」「02/30/2026」這種認不出是哪一天或不存在的日子一律不合法,不讓瀏覽器自己補或進位);

**只打月和日 → 補今年**(「7/15」「7月15日」「Jul 15」「15 July」,後面可以接時間「7/15 14:30」;`range-format.ts` `withThisYear`):按 `Enter` 或離開欄位,框裡馬上換成完整的日期,年補得對不對當場看得到。

- 只補年。兩個數字誰是月,跟框裡看到的同一個先後:年寫在最後的照完整日期(en-GB「15/7」);年寫在最前的看不出來,照這個語系只寫月和日時的先後(sv-SE 框裡是「2026-07-01」,「1/7」是 7 月 1 日);欄位自己只寫月和日的照它(`range-format.ts` `isDayFirstNoYear`)。補完跟打了完整日期走同一條路,沒有那一天(「2/30」、平年的「2/29」)、不可選的日子照樣標錯。
- 只打一段(「5」)、只打年和月(「2026/05」)不補。不是西曆的語系(th-TH)不補:分不出打的是哪一種年。
- 今年 = 使用者的裝置現在的年份,不看欄位原本是哪一年。
- 例外:框裡沒寫出四位數的年(產品的 `formatOptions` / `format` 只寫月和日)而欄位原本有值 → 沿用原值那一年。補了今年畫面也看不出來,等於悄悄換掉年份【AI 推導】;user 2026-12-28 看過，答「都可以」。
- 依據:user 2026-12-28「自動填的體驗比較好吧？」,提案「只打月和日，自動補今年;2/30 這種不存在的日子，還是標錯;代價:年底要填明年 1 月時，要自己打年份」,同日答「可以」。
- 也補今年的:Excel「[first attempts to resolve the entry as a Day/Month entry in the current year](https://learn.microsoft.com/en-us/troubleshoot/microsoft-365-apps/excel/two-digit-year-numbers)」;Atlassian datetime-picker「[Missing date pieces are filled in with their current date values](https://unpkg.com/@atlaskit/locale@5.5.1/dist/es2019/internal/date-parser/normalize-date.js)」(年在前的語系例外,「7/15」讀不出);Kendo 在格式沒有年時[用現在的年](https://unpkg.com/@progress/kendo-intl@3.2.1/dist/es/dates/parse-date.js)。
- 不補的:GOV.UK 年是獨立一格,漏填就提示「[must include a year](https://design-system.service.gov.uk/components/date-input/)」;Kendo 在格式有年時讀不出;Fluent UI v8 預設[直接交給瀏覽器](https://unpkg.com/@fluentui/react@8.125.11/lib/components/DatePicker/DatePicker.base.js),Chrome 會讀成 2001 年 —— 這正是不能交給瀏覽器補的原因。

時間段可以是 24 小時 `HH:MM[:SS]`(照舊),或這個語系 12 小時制的上下午寫法(zh-TW「2026/07/05 下午2:30」、en-US「2:30 PM」,大小寫不分)—— 顯示跟語系之後(下方「格式化」)輸入框裡就是這種寫法,打回去必須認得;上下午的字從 Intl `formatToParts` 反推、不寫死任何語言,「下午13:00」、認不得的字一律不合法(`range-format.ts` `parseTimeText`,判定表 `scripts/tests/test-date-range-format.mjs` Q 列含三個語系 × 0–23 點的往返)【AI 推導 2026-11-26,DATE-TIME(定)的落地細節】。英文的 AM / PM 任何語系都收:en-CA 自己寫「p.m.」,打「2:30 pm」一樣讀得懂。

**什麼時候送、什麼時候還原**

Partial input allow;`Enter`/`Blur` commit(字沒改就不解析、不送 `onChange`,不論語系寫法;`needConfirm` 時框裡是面板的草稿,離開欄位不等於按「確定」;提交後框裡換成這個值的顯示寫法,重打同一天也一樣 —— 修前值沒變就停在打的樣子,2026-12-22);

`Esc` reset(**草稿 ≠ 顯示值或格式錯時,那一下 Esc 歸輸入框還原草稿、不關外層浮層**:放在 Dialog 裡第一下只還原草稿、第二下才輪到表單回復 / 關對話框;日曆開著時日曆才是最內層 —— 只關日曆、草稿不動,2026-10-01 前同一下又關日曆又還原;`ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」);

接 `useFormValidation` 時 consumer 的 `onKeyDown` / `onBlur` 先跑再走元件的、`name` 掛在這個 `<input>`(規則 8 聚焦),輸入框 + 日曆浮層算同一個欄位(`../../lib/composite-field-focus.ts`:焦點搬進日曆不算離開,2026-10-01 待辦總帳 N83;哪些情形算離開一次只住 `../Field/form-validation.spec.md`「可執行層:`useFormValidation`」v1 邊界 (a);不可打字的觸發欄位、區間欄的起訖兩顆鈕同一條);

IME 組字中不誤觸發(鍵盤 `Enter` / `Esc` / `↓` 走全 DS 一支 `../../lib/ime-composition.ts` `isImeComposing` —— 2026-09-30 前這裡只看 `compositionstart/end` 記的旗標,Safari 注音按 `Enter` 選字時 `compositionend` 先到,那一下被當成提交;失焦不是鍵盤事件,仍靠那個旗標)。

在面板選日期、時間或按「確定」,框裡打的字(產品沒收下的、打錯的)一樣換成那個值的寫法。改到一半變成停用或唯讀:草稿當下放棄(`../Field/field-controls.spec.md`「Mode — 表單三態」)。

**換回顯示寫法**別家同樣做:
- [Blueprint `dateInput.tsx`](https://unpkg.com/@blueprintjs/datetime@6.3.8/src/components/date-input/dateInput.tsx):離開欄位後一律顯示格式化的值「`value={(isInputFocused ? inputValue : formattedDateString) ?? ""}`」。
- [Mantine `DateInput`](https://unpkg.com/@mantine/dates@9.9.2/esm/components/DateInput/DateInput.mjs):預設離開就換回「`fixOnBlur && setInputValue(formatValue(_value))`」;只在離開時換,按 `Enter` 不換(按 `Enter` 也換的依據是下一家)。
- [Fluent UI `useDatePicker.js`](https://unpkg.com/@fluentui/react-datepicker-compat@0.6.42/lib/components/DatePicker/useDatePicker.js):離開或 `Enter` 都走 `validateTextInput`,讀得出來就換成「`setFormattedDate(newDate && formatDate ? formatDate(newDate) : '')`」。

**打字途中外面換了值**(產品晚一點才存完、別人改了):框裡先留使用者打的字,離開欄位或 `Enter` 時送打完的那一份;沒有要改(改回原本的字、打成新值的寫法)或按 `Esc`,就換成新的值、不送。焦點不在框裡、或在框裡但沒改字時,當下就換【AI 推導 2026-12-26;Blueprint [`DateInput`](https://github.com/palantir/blueprint/blob/develop/packages/datetime/src/components/date-input/dateInput.tsx) 輸入框有焦點時不同步外面的值】。

**數字日期照 `locale` 的日月順序讀**(BL-1435;順序取自 Intl `formatToParts`)【AI 推導 2026-12-27】。別家同樣照語系:
date-fns 4.4.0 `parse(字, 'P', …, { locale: enGB })` 把 `05/07/2026` 讀成 7 月 5 日、`12/25/2026` 是 Invalid Date,換成 `enUS` 就是 5 月 7 日(實跑;en-GB 的格式 https://unpkg.com/date-fns@4.4.0/locale/en-GB/_lib/formatLong.js 第 7 行 `short: "dd/MM/yyyy"`);
React Aria 的日期欄照語系的 `formatToParts` 排年月日三格(https://github.com/adobe/react-spectrum/blob/dc1ebd8570b660daea0af0212b12fe1e3b348fa0/packages/react-stately/src/datepicker/useDateFieldState.ts#L473 );
rc-picker 1.18.0 照產品給的格式嚴格解析,不合就不收(https://unpkg.com/@rc-component/picker@1.18.0/lib/generate/dayjs.js 第 183 行)。

- 年寫在前面 → 任何語系都是年、月、日,照西曆。
- 日在前的語系(en-GB、de-DE …)→ 日、月、年:`05/07/2026`、`5.7.26` 都是 7 月 5 日。其餘語系(含預設 zh-TW)→ 月、日、年,跟美式一樣。完整日期年在前、只寫月和日時日在前的語系(sv-SE、en-ZA、af-ZA …),把四位數的年寫在最後也是日、月、年(`1/7/2026` 是 7 月 1 日),跟只打「1/7」一致;兩位數的年不算,`26-07-01` 標錯。數字前面寫了這個語系的「月」字,那個數字就是月(vi-VN `tháng 1 5, 2026` 是 1 月 5 日)。
- 照語系讀不合法就標錯,不改照美式讀:en-GB 的 `12/25/2026` 標錯。同一個欄位 `12/11/2026` 照日月讀、`12/25/2026` 卻照月日讀,使用者看不出差別。
- 年不是西曆的語系只收欄位自己會寫的字與年在前的西曆,其他標錯。

**月份的字照 `locale` 認**:先換成英文再讀(de-DE `5. Mai 2026`),英文月份任何語系都認。年寫在前面的語系不換。全形的數字與標點當成半形讀(`../NumberInput/number-input.spec.md`「邊界案例」)。

**還不支援**:TimePicker 還不能打字(分欄選的操作不同)。

**預設 `false` 的理由**:要不要能直接打字,由消費者依情境開 —— user 2026-11-17 原話「我要選甲，維持，這開關本來就是由消費者自行評斷情境決定開與否，改成乙並不是在所有情境都比較方便」。

## 可輸入模式的開啟行為(2026-09-07 訂;2026-12-09 收進全家族一處)

規則住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」:點欄位任何地方(文字、空白、圖示)只開不關,焦點全程留在輸入框、可以繼續打字;鍵盤 `↓` / `Alt+↓` 打開則進日期格(該處三的例外)。本元件落地:指標打開時日期格不 `autoFocus`、`PopoverContent` `onOpenAutoFocus` 擋預設落點、外框 `onMouseDown` 把焦點留在 / 放進輸入框(`date-picker.tsx` `handleFieldClick` / `handleFieldMouseDown` / `openFocusInGrid`)。

機械閘:`scripts/gates/browser/datepicker-typeable-open.mjs`。

---

## DatePicker.Range(2026-04-21 新增,仿 Ant Design RangePicker:https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/date-picker/index.en-US.md#L248)

### API

```tsx
<DatePicker.Range
  value={[startIso, endIso]}           // [string | null, string | null] | null
  onChange={([start, end]) => ...}
  size="sm" | "md" | "lg"              // default md,對齊 field-height family
  placeholder={['入住日期', '退房日期']}   // 雙 placeholder,也是兩顆端點鈕的讀屏名稱;沒傳時的預設字見「A11y 預設」端點鈕那條
  disabled
  clearable                             // 一次清空兩端點
  formatOptions                         // Intl.DateTimeFormatOptions,與 single 共用
  locale                                // 預設 'zh-TW';月份標題、星期列、週首日也跟它(見「週起始日」)
  format                                // 選填,(date: Date) => string:日期段寫法函式,與 single 共用(見「格式化」日期段寫法)
  weekStartsOn={prefs.weekStartsOn}     // 選填,0 = 週日 … 6 = 週六;沒傳由 locale 推,與 single 共用(app 層同一個值)
  showTime                              // 啟用時間欄位 → value 變 [datetime, datetime]
  showSeconds                           // showTime 時是否顯示秒
  minuteStep={15}
  needConfirm                           // 預設 showTime=true 時為 true
  defaultOpen                           // 選填,預設 false;掛上時面板就開著(見「Open-pair rationale」)
  formatRange                           // 選填,預設 false;只管 mode="view":兩端寫成一段(同一天合併),見「區間檢視合併(formatRange)」
  disabledDate                          // 選填,不可選的日子,與 single 共用(見「不可選日期」)
  labels                                // 選填,文案覆寫,與 single 共用(見「A11y 預設」)
/>
```

### 結構

外層是 `fieldWrapperStyles` 容器,內含**兩顆獨立的 button**(起 / 訖,點哪一顆都開 Popover **並把作用端 `activeEnd` 設成那一端**)、中間 `ArrowRight` icon(`text-fg-muted`)、右側固定 `CalendarIcon`。兩顆鈕的長相見下方「Active-end 機制」視覺指示。構成同 Ant RangePicker:[雙輸入](https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/Selector/RangeSelector.tsx#L257-L266)、[箭頭](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/date-picker/generatePicker/generateRangePicker.tsx#L177)、[兩張月曆](https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/RangePicker.tsx#L388-L392)。

**三段間距都 = 欄位元素間距**(`fieldWrapperStyles` 的 `gap-2` = 8,外框自己帶,這裡不另寫):開始的字 → 箭頭 → 結束的字 → 右側下一個元素(清除鈕,沒有就是日曆圖示)。有框的三種(編輯、唯讀、停用)同一套,起訖兩段平分剩下的寬度、可用寬度永遠相同。欄寬依內容(`width="hug"`)時照比較寬的那一段算,兩段都完整顯示;外層放不下時兩段一起縮、字各自截斷。清除鈕與日曆圖示之間、純文字的檢視(`mode="view"`)箭頭兩邊也是 8。來源:user 2026-12-26 同意「日期區間欄位的箭頭左右、結束日期到後面圖示，這三段從 12 改成 8，並放進 168」,原話「確定SSOT即可」(同日稍早定的 12 由這一條取代);每一種欄位的值到後面的圖示都是這個間距(`../Field/field-wrapper.tsx`、`../../patterns/element-anatomy/row-suffix.spec.md`「不變」)。閘 `scripts/gates/browser/datepicker-range-active-underline-invariant.mjs` G、S、W、U 列。

**外框本身就是點擊目標**:指到外框的內距與 1px 邊框時外框會亮(`hover:border-border-hover`),所以那裡也要點得到(`ds-canonical/references/hit-area-canonical.md` 一-1)。
- 點在外框裡、不是任何控件上 → **開離指標最近的那一段**(以起訖兩顆鈕的中線為界:左半開起始日、右半開結束日),焦點落在該鈕。這是滑鼠點,該鈕不畫鍵盤焦點框(`lib/pointer-focus-guard.ts`,依 `ds-canonical/references/focus-canonical.md`「什麼時候畫」第三個差異;閘 `scripts/gates/browser/pointer-focus-ring-inventory.mjs` FRAME_PROBES)。
- 外框游標是一般手形:它會開面板,不能打字。
- 同向做法:Ant RangePicker 也是整個外框掛 `onClick`([RangeSelector.tsx](https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/Selector/RangeSelector.tsx#L238-L249))。
- 來源:做法由 AI 提出;user 2026-09-27 對「點外框 = 開那一段」答「確保符合我們一致的設計語言且不違背世界級的設計就照你建議」。

### Active-end 機制(canonical 2026-05-02,對齊 Ant Design RangePicker:聚焦哪一個 input 就切到哪一端,https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/RangePicker.tsx#L690-L698)

點哪一端的鈕就切到哪一端,**不**用 footer 切換鈕或 radio:欄位本身就是「現在在選哪一端」的指示,再加一組切換鈕等於兩個入口說同一件事。同 [Ant RangePicker](https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/RangePicker.tsx#L690-L698)。

- 點 start input → `activeEnd='start'` + 開 popover;DateGrid range 選的端點落到 start
- 點 end input → `activeEnd='end'` + 開 popover;同理只更新 end
- **選完會怎樣**(跳不跳到另一端、關不關)見「Popover 行為」的表
- **showTime=true 時 TimeColumns 套 active end 的 time**(只能編一端的時間,符合單一焦點原則)
- 視覺指示 = 作用端**盒子**,沒有線(RANGE-END(定)2026-11-27):
  - 盒子 = 欄位裡 Tag 的四邊等距矩形:內縮 =(欄位高 − 2 × 框寬 − Tag 高)/ 2(`../Field/field-wrapper.tsx` `fieldTagInsetX` 同一個式子:小 3 / 中 3 / 大 5px),上下離框內緣、開始端離框左內緣都 = 內縮;離箭頭、離右側圖示那兩側從**看得到的線**量,不從圖示的方框量(箭頭左右各空 5/24、日曆左邊空 3/24,清除鈕也照 3/24:照 × 自己的 6/24 會壓到它滑過的底色;照方框量,眼睛看到的會比離框遠,寬鬆密度大尺寸的字也只剩 1px)【AI 推導:讓「相等的邊距」在眼睛看來相等】,也 = 內縮;高 = `--tag-height-*`(`../Tag/tag.spec.md`「尺寸」);圓角同 Tag(`rounded-md`)。字到隔壁的距離見「結構」三段間距(盒內左右距 = 那段距離 − 內縮;離框那一側是 `--field-px`)。來源:user 原話(決策頁 q6 備註)「不要有底線，然後整段寬上淺藍色底，但會有相等的邊距不會貼在邊上？邊距看要怎麼訂比較符合我們ds一致的設計語言」;內縮的數值【AI 推導:沿用欄位裡已有的 Tag 內縮,不新增數值】。
  - 面板開著那一端(`data-active-end="true"`):鋪 `--primary-subtle`。面板開著時焦點在日曆裡,作用端是「選中」類狀態、不是焦點(`ds-canonical/references/focus-canonical.md`「底色只有兩個主人」)【AI 推導】;欄位外框照 `../Field/field.spec.md`「Field state machine SSOT」維持主色。欄位錯誤時底色換 `--error-subtle`,跟外框同色系【AI 推導】。
  - 面板關著、鍵盤 Tab 到一端:那一顆畫自己的焦點框 `focus-visible:not-data-pointer-focus:focus-ring-inset`,不鋪底(`ds-canonical/references/focus-canonical.md`「規則二:游標長什麼樣 —— 一律畫框,不上底色」);四周淨空 3px < 4 所以往內(同檔「框怎麼畫」)。滑鼠點外框空白處時外框程式聚焦的那一顆不畫(見「結構」)。來源:user 原話「那為何不能直接以原本焦點框的視覺定義原則去決定到底焦點框⏎要怎麼長？為何要執著在那一條線？⏎那一條線不就是因為不清楚才被淘汰掉的嗎？？？？？」
  - 欄位外框照 `focus-within:!border-primary` 一起轉主色,不是只亮那一顆:編輯態的欄位裡有東西自己畫框時,外框一律一起亮(DS 同族 7 類都這樣),唯讀控件才只亮自己那一個。一手先例多數如此:外框照亮的有 [Fluent 2 TagPicker](https://github.com/microsoft/fluentui/blob/b9b6302a1b00e739e18c799cd1e74a62cd2a7ea7/packages/react-components/react-tag-picker/library/src/components/TagPickerControl/useTagPickerControlStyles.styles.ts#L67-L68)、[Primer TextInputWithTokens](https://github.com/primer/react/blob/7cf064cd860065c0614d575d78fe1632a0634e5d/packages/react/src/internal/components/TextInputWrapper.module.css#L35-L40)、[React Spectrum DatePicker](https://unpkg.com/@react-spectrum/datepicker@3.14.1/src/Input.tsx),只有 [Carbon ComboBox](https://github.com/carbon-design-system/carbon/blob/ee5f318855db9a30f7cc2e3d72b8da5c8fdab915/packages/styles/scss/components/list-box/_list-box.scss#L371-L385) 不亮。【user 對「外框不亮」的建議回「確認的話就照你建議」,確認不成立,協調者依這句的條件改採一起亮並已告知;user 沒有另外選】
  - 滑鼠:起訖兩半自己沒有滑過樣式;開著時滑到另一端,作用端底色與外框都不變。
  - 高對比模式(forced-colors)會把 `background-color` 換成底色([W3C](https://www.w3.org/TR/css-color-adjust-1/)「Properties Affected by Forced Colors Mode」),淺藍底會消失 → 作用端改鋪系統色 `Highlight`、字 `HighlightText`(畫法住 [forced-colors.spec.md](../../tokens/color/forced-colors.spec.md),認「開著」`aria-expanded`;[React Spectrum 同做法](https://unpkg.com/@react-spectrum/datepicker@3.14.1/src/styles.css));焦點框是 outline,該模式照畫。
  - 閘 `scripts/gates/browser/datepicker-range-active-underline-invariant.mjs`(檔名沿用;量像素:幾何、底色與外框、滑過、焦點框、沒有線、高對比、長日期截斷,各密度 × 尺寸 × 錯誤態)

### Popover 行為

- 用 `mode="single"` + 自管 `rangeModifiers`,**不**用 react-day-picker 內建的 `mode="range"`:它的點擊配對會跟作用端衝突(`date-picker.tsx` Range DateGrid 註解)
- 月曆張數 `numberOfMonths={showTime ? 1 : 2}`:只有日期 = 兩張並列(窄畫面改上下排),同時看得到起訖、鄰月日子不渲染;帶時間 = 一張,位置留給時間欄、鄰月日子顯示淡字。鄰月規則 owner `../DateGrid/date-grid.spec.md`「鄰月日子:一條原則」
- 點 date → 依 `activeEnd` 更新對應端點(start | end),接著:

| 情況 | 選完一天之後 |
|---|---|
| 只有日期 | 每選一天就送一次,另一端還空著也送(空的那端是 `null`);接著兩端都有值 → 關閉;只有開始 → 跳到結束那端;只有結束 → 留在結束那端,不跳回 |
| 只有日期 + `needConfirm` | 選了開始 → 跳到結束那端;兩端都填好也不關,按「確定」才送出並關閉 |
| 帶時間(`showTime`) | 選日、選時間都不跳端;要確認時(預設)「確定」在開始端 = 換到結束端,在結束端 = 送出並關閉;`needConfirm={false}` 時按「確定」只收起面板(值已經邊選邊送) |

- 點 / 按 `Enter` **作用端已選的那天**也一樣(照常前進 / 關閉;值沒變,不通知,見 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」),不是清空(BL-041;清空只走清除鈕,見「Clearable」)
- 灰色區間底由面板上目前的兩端算出(要確認時 = 草稿,否則 = 已送出的值);停在某一天時,用藍色細框框出「點下去會變成」的區間,見「區間預覽」
- **帶時間的區間**:日曆只標正在改的那一端(藍圓),不畫灰色區間底、另一端也不標。停留預覽框照畫(user 2026-09-23 答 Q7「照你建議」)

### Range 視覺規則

區間長相見 `../DateGrid/date-grid.spec.md`「Range track canonical」。停留時不畫單格 hover 圈,由「區間預覽」的框接手(見下段)。

### 區間預覽(2026-09-23 user 拍板)

停留(滑鼠 / 看得見的鍵盤焦點)在某一天 d 時,依正在選的那一端算出「點下去會變成」的區間,交給 DateGrid 以藍色細框畫出(畫法 owner:`../DateGrid/date-grid.spec.md`「區間預覽框」;判定純函式 `range-preview.ts`,判定表 `scripts/tests/test-range-preview.mjs`,幾何閘 `scripts/gates/browser/datepicker-range-preview.mjs`):

| 狀態 | 停留在 d | 預覽區間 | 例(已選 5/4–5/12) |
|---|---|---|---|
| 正在選結束日,開始日已選 | d ≥ 開始日 | [開始日, d] | 停 5/20 → 框 5/4→5/20;停 5/7 → 框 5/4→5/7(縮小也看得見) |
| 正在選開始日,結束日已選 | d ≤ 結束日 | [d, 結束日] | 停 5/1 → 框 5/1→5/12 |
| 只選了開始日(第一次點完) | d ≥ 開始日 | [開始日, d] | 選完起點掃過去就看得到長度 |
| 正在選的那一端,對面還空(兩端都空;或正在選開始日而只有開始日) | 任一天 | 不預覽,只有單格 hover 圈 | 沒有另一端可以框 |
| 順序不合(不可點的日子) | — | 不預覽 | 選結束日時停在 5/3 |
| d 與對面那一端同一天 | — | 單格(完整一圈) | 選結束日時停在開始日 5/4(停在既有結束日則仍是 [開始日, 結束日]) |

- **灰色 track 留著**,框疊在上面(現在是這樣 / 準備變成這樣同時看得到)。
- **停留日 = 框的那一端**:不畫單格 hover 圈,只有框的半圓端點,缺口朝區間內側;正在選結束日時停留日在右端(半圓朝右)、選開始日時鏡射。
- **鍵盤同權**:方向鍵移動焦點時同樣預覽(焦點日 = 停留日);只算看得見的焦點(`:focus-visible`),浮層開啟時程式搬過去的焦點不算,滑鼠使用者不會先看到整段框。
- **滑鼠與鍵盤,最後一個輸入贏**:滑鼠移進某格、或鍵盤把看得見的焦點移到某格,框就到那格,即使另一個還停在別格。
  - 滑鼠離開**日期格區**時,框退回仍帶著鍵盤焦點的那一天;沒有鍵盤焦點就消失。
  - 格與格之間的縫、可點日子圓外的四個角不算離開(框不會先消失再出現);月份標題、星期列、footer、兩張月曆之間的空白算離開,移得多慢都算。機制 owner `../DateGrid/date-grid.spec.md`「現行機制」。
  - 清除只由同一種來源做:滑鼠離開只清滑鼠設的、失焦只清鍵盤設的,所以點日期時前一格的 blur 不會清掉滑鼠剛設的停留日。
- **縫與角裡點下去 = 點停留日**:什麼時候有反應、游標、觸控與鍵盤怎麼算 → `../DateGrid/date-grid.spec.md`「縫與角裡的點擊」;閘 `scripts/gates/browser/datepicker-range-preview.mjs` `corner` / `gapclick` 兩家族。
- **框不是游標,鍵盤焦點框留在原地**:預覽框只回答「現在點下去會變成什麼」,滑鼠滑過不搬、不抹鍵盤焦點。所以焦點在 5/5、滑鼠停在 5/20 時,5/5 的焦點框與 5/4→5/20 的預覽框同時存在 —— 這是預期,不是不一致。理由與各家出處見 `ds-canonical/references/focus-canonical.md`「兩類元件:會搶反白的浮層選單 vs 不搶的常駐清單」,user 的提問原文見同檔「來源總帳」;閘 `scripts/gates/browser/datepicker-range-preview.mjs` 互搶段。
- **停留日的單格圈是靜態壓掉的**:對面那端已有值時,每一個停留會有框的格,在停留**之前**就不畫單格 hover 圈 —— 單格圈是 CSS 即時的、框慢一幀,壓制若掛在框上,每次停留都先閃一圈整圓再變成半圓。順序不合的日子與兩端都空時不壓,單格圈照畫。
- **鍵盤焦點框往內畫**:格與格只隔 4px,灰底與預覽框就在縫裡。一般格往內 2px,藍底格 1px 白線退 3px;幾何 owner `ds-canonical/references/focus-canonical.md`「填色元素上的內描邊」。
- **showTime 單月同一套規則**(灰底是否顯示另管,見「Popover 行為」)。
- 比較只看日,端點帶時間也一樣。

**來源總帳**(user 原話,逐字;各條都已落在上面的規則或指到的 owner):
- 要有預覽框(2026-09-23):「我反而認為這種日期區間選擇器hover 到日期應該要讓使用者可以看出到底選下去之後實際的區間會變成怎樣，所以我反而認為是可以用現在藍色邊框的視覺語言去預框出選中後的區間」;Q1–Q4、Q6、Q7 「照你建議」(做 / 實線藍框 / 兩端都預覽 / track 留著 / 鍵盤同權 / showTime 同一套)。先前「無 hover 預覽」這類句子是 AI 把程式行為抄成文件,不是 user 的決定,已撤。
- 停留日是半圓(Q5):「若有藍框區間的話,所 hover 到的日期不會是完整的一個圓圈,應該要與藍框區間在視覺上一氣呵成,所以所hover的日期的藍框不會是完整的圓形,而會是一個半圓,至於這個半圓的缺口朝向哪一邊則取決於正在選的是起始日還是結束日」。
- 不先閃整圓、最後一個輸入贏:「為何我 hover 到日期都會先看到一圈圓形藍色外框,閃了一下,才會變成半圓? 此外,鍵盤操作和滑鼠會hover在日期會造成畫面上的預期區間變得不精確,因為滑鼠和鍵盤沒有搶走彼此的焦點?」(bug 回報,解法由 AI 定)。
- 鄰月日子(2026-09-23):「圖一為何五月的區塊非五月沒有變成該有非當月的樣式?以前是這樣?我怎麼印象中我們有討論甚至修正過類似的東西?」→ 結構化選擇「兩月時不顯示鄰月日子」;2026-09-24 追問「我的意思是兩月不渲染的世界級設計，其一個月預設會怎樣？到底要渲染還是不渲染？是否要一致？世界級的設計是怎樣？」→ 結構化選擇「維持現況,改寫成一條原則」。
- 跨格不閃:「為何選區間,從某日「水平」移動到其隔日,藍色的區間框線都會閃動一下?」(bug 回報,根因 4px 縫隙,解法由 AI 定);「我不要用滑鼠看範例結果直接就看到鍵盤焦點,我當下明明就沒有用鍵盤操作」(示範層規則,owner `ds-canonical/rules/story-rules.md`「示範時的焦點」)。
- 鍵盤焦點框往內與白線粗細:原話在 `ds-canonical/references/focus-canonical.md`「這條規則的來源總帳」。縫與角:原話在 `../DateGrid/date-grid.spec.md`「縫與角裡的點擊」。

### 區間檢視合併(formatRange)

**來源**:user 2026-11-25 選「日期元件檢視加「自動合併」選項，行事曆開啟 (Recommended)」(選項文字由 AI 擬,逐字):`DatePicker.Range` 的 view 加一個選填設定,預設關,Calendar 詳情開啟。參數名、預設寫法與退回條件是 AI 依此推導的工程細節,逐條標【AI 推導】。

**規則**:
- `formatRange`(預設 `false`)只管 `mode="view"`:兩端都有值時輸出**一段文字**,交給標準的 [`Intl.DateTimeFormat.prototype.formatRange`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/formatRange) —— 同一天自動合併、跨日寫兩端、起訖完全相同只寫一個值。元件不自己判斷「同一天」。
- **不合併、退回兩段**【AI 推導】:只有一端有值;任一端解析不了;起點晚於終點(值本身有問題,照兩段讓人看到兩端;舊版引擎的 formatRange 對它丟例外、新版照順序寫,兩種都不採);`showTime` 但一端帶時間、一端沒有(合併會吃掉其中一端的時間);執行環境沒有 `formatRange`。
- **退回兩段的長相**【AI 推導 2026-11-25】:版面與 `formatRange={false}` 相同(起 → 終兩段、中間箭頭、各自截斷、空的那端照 `../Field/field-controls.spec.md`「null / undefined 值」),**每一端的寫法用合併顯示的同一套**(兩位數月日、12 / 24 跟語系;傳了 `formatOptions` 也是同一套補法),所以同一頁合併的列與退回的列樣式一致。時間照每一端自己:只有一端帶時間時,另一端只寫日期;解析不了的那一端照原樣。實作 `range-format.ts` `formatDateRangeEndpoint`。
- **只管 view**【AI 推導】:edit / readonly / disabled 仍是起 → 終兩段 —— 那三種模式的兩端各是一個欄位值,合併之後「改哪一端」沒有對象。所以開了 `formatRange` 的 view 與 edit 觸發文字**刻意不同**(下方「格式化」那句「兩者一致」的例外)。
- **結束日照舊是「含」**:不做全天換算;拿「不含結束日」的資料(例 iCal 的 DTEND)來顯示時,呼叫端先換成含(Calendar 由 `../Calendar/calendar.spec.md` 那一端換算)。
- **截斷照舊**:一段文字一個 `TruncatedText`,實際截斷才顯示完整值的 tooltip。

**日期寫法(判定表)**【DATE-TIME(定)2026-11-26】:沒傳 `formatOptions` 時,合併顯示與兩段顯示、edit 觸發文字、可打字輸入框同一套 —— 日期兩位數月日、時間 12 / 24 跟語系;規則與覆寫方法見下方「格式化」的「日期一律補零、時間跟語系」。

- **user 原話**(2026-11-26 決策卡 DATE-TIME,逐字):第一輪兩則留言「為何不補零？」「可以跟著語系有一個預設？但是一樣可以獨立調整？然後跟著中文語系預設是12小時，英文的話是24小時？」;第二輪點選「時間跟語系(12 / 24)、日期一律補零,兩者都能單獨覆寫」(選項文字與建議由 AI 擬),同卡留言「補零這件事應該可以不用給覆寫？一律都補零？」(問句;協調者依此回覆「日期一律補零、不另給補零開關;時間 12 / 24 跟語系、可用既有參數覆寫」)。卡上註明 CLDR 依地區不依語言:en-US 也是 12 小時(「10:00 AM」),英文要 24 小時傳 `en-GB` 或用參數覆寫。
- **補回 ICU 丟掉的零**:只有日期的跨日區間與帶秒的區間,ICU 會丟掉補零,同一頁就會同時出現 `07` 與 `7`。做法是合併時拿 `formatRangeToParts` 的每一段,選項要求兩位數的月 / 日若被寫成一位數就前面補 0 再接起來(`range-format.ts` `padRangeDateParts`;只補請求了兩位數的欄位,consumer 傳 `month: 'numeric'` 照它)。
- **上下午的字跟單一時刻同一個**(「晚上9:00至10:00」→「下午9:00至10:00」:user 2026-12-25 看前後圖同意;中午 / 凌晨 / 清晨三個字照同一條推導【AI 推導】,依 TIME-12H-PANEL(定)的欄是「上午 / 下午」):繁體中文的 ICU 只在區間換成「凌晨 / 清晨 / 中午 / 晚上」,同一頁就會同時出現「下午9:00」與「晚上9:00至10:00」。做法是合併時把區間裡的上下午字換成那一端單獨寫的字(`range-format.ts` `matchRangeDayPeriods`;字仍取自 Intl、不寫死語言,預設寫法下其他語系兩種寫法本來就同字)。兩端共用一個字、而兩端單獨寫的字不同時不換,留 Intl 原本的字:傳 `dayPeriod: 'long'` 時 en-US 的 12:00 → 13:30 是「12:00 – 1:30 in the afternoon」,不拿 12:00 的「noon」代表整段。Calendar 的時間區間經同一支。

下表是 `range-format.ts` 的實際輸出(Node 24.14.0 / ICU 78.2 / CLDR 48.0;分隔號兩側與 en-US AM / PM 前的窄空白照 ICU;判定表與對照組 `scripts/tests/test-date-range-format.mjs`):

| 情況 | 值 | zh-TW | en-US | en-GB |
|---|---|---|---|---|
| 同一天有時段 | 7/15 10:00 → 7/15 11:00 | `2026/07/15 上午10:00至11:00` | `07/15/2026, 10:00 – 11:00 AM` | `15/07/2026, 10:00–11:00` |
| 同一天下午 | 7/5 14:30 → 7/5 16:00 | `2026/07/05 下午2:30至4:00` | `07/05/2026, 2:30 – 4:00 PM` | `05/07/2026, 14:30–16:00` |
| 同一天晚上 | 7/15 21:00 → 7/15 22:00 | `2026/07/15 下午9:00至10:00`(換字) | `07/15/2026, 9:00 – 10:00 PM` | `15/07/2026, 21:00–22:00` |
| 跨日全天(只有日期) | 7/15 → 7/17 | `2026/07/15至2026/07/17`(補回) | `07/15/2026 – 07/17/2026`(補回) | `15/07/2026 – 17/07/2026` |
| 跨日有時段 | 7/15 22:00 → 7/16 01:00 | `2026/07/15 下午10:00 – 2026/07/16 上午1:00` | `07/15/2026, 10:00 PM – 07/16/2026, 1:00 AM` | `15/07/2026, 22:00 – 16/07/2026, 01:00` |
| 同一刻 | 7/15 10:00 → 7/15 10:00 | `2026/07/15 上午10:00` | `07/15/2026, 10:00 AM` | `15/07/2026, 10:00` |
| 一端空 | 7/15 10:00 → 空 | 兩段:`2026/07/15 上午10:00` → `-` | 兩段:`07/15/2026, 10:00 AM` → `-` | (同左,兩段) |

**傳了 `formatOptions` 時**:日期段照它;`showTime` 而它沒寫任何時間欄位,就補上預設時間(用 `dateStyle` 的補 `timeStyle`,因為 Intl 不准兩者與 `hour` 混用;其餘補「時 + 兩位數分」、12 / 24 跟語系,有秒再補秒);退回兩段的每一端也用這同一組選項。樣式一致由呼叫端負責 —— 文字月份與 `dateStyle` 在 zh-TW 只有日期的跨日區間會被 ICU 換成數字月日(`2026/7/15星期三至2026/7/17星期五`),同一頁就會有兩種寫法。

本表只保證 zh-TW、en-US、en-GB;其他語系照 CLDR 的區間資料,元件不改寫(例 ja-JP 同一天有時段的區間是「14時30分～16時00分」,單獨寫是「14:30」)。

**為什麼是選填、預設關**:各家元件都不在檢視時自動合併 —— Mantine 兩端各自格式化再接起來([get-formatted-date.ts](https://github.com/mantinedev/mantine/blob/8f2ae606f8a37d5971f8315685e7daab44d9fbe2/packages/@mantine/dates/src/utils/get-formatted-date/get-formatted-date.ts#L31-L33)),MUI X 只給中間的分隔號 `dateSeparator`([custom-field.md](https://github.com/mui/mui-x/blob/30c4193c80aaaa0362aad752ae92fbfeb61b4461/docs/data/date-pickers/custom-field/custom-field.md#L27)),React Aria 把 `formatRange` 留給欄位外的文字([DateRangePicker.mdx](https://github.com/adobe/react-spectrum/blob/b1e8cf579fcc4cda0031f09d7d4e3bdff299fc3a/packages/@adobe/react-spectrum/docs/datepicker/DateRangePicker.mdx#L300))。本 DS 收成元件自己的 view 選項,讓 InlineEdit 這類「檢視文字要渲染控件自己的 `mode="view"`、禁止自刻」的消費端(`../InlineEdit/inline-edit.spec.md` `renderRead` 那一列)不必另組字串。

**參數名**【AI 推導】:跟 `formatOptions` 同一族(都是「交給 Intl 怎麼寫」),與 Intl 自己的 `formatRange` 同名同義。

### 禁止

- ❌ 不自刻「兩個 `<Input>` + 中間箭頭」繞過 `DatePicker.Range`(canonical 本元件提供)
- ❌ value 用單字串 `"2026-01-01/2026-01-07"`——必 `[string | null, string | null]`,語意清楚 + 避免 parse 錯誤

---

## showTime(2026-05-02 新增,Ant idiom 整合 datetime:https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/date-picker/index.en-US.md#L188)

### API

```tsx
<DatePicker
  showTime                              // 啟用時間欄位 → value 變 ISO datetime
  showSeconds={false}                   // 是否顯示秒(預設 false:表單多半只到分鐘,秒欄是雜訊;Ant 預設含秒,這裡刻意不同)([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/time-picker/index.en-US.md#L63))
  minuteStep={15}                       // 分鐘步進,會議常用 15
  secondStep={1}
  needConfirm                           // 預設 showTime=true 時為 true(Ant idiom)
  value={iso}                           // 'YYYY-MM-DDTHH:MM:SS'
  onChange={...}
/>

<DatePicker.Range showTime ... />       // Range 同樣 props
```

### 行為

- `showTime`:月曆右側多一個時間面板 `<TimePickerSidePanel>`(內部用 TimeColumns),中間一條直的分隔線;`<CalendarTimeContainer>` 讓月曆決定面板高度,時間欄不撐高
- **視窗窄於 640px(`sm`)時時間欄改排到月曆下面、與月曆同寬**(2026-12-22【AI 推導:`../DateGrid/date-grid.spec.md`「Spacing canonical」兩張月曆在同一個寬度改上下排;高度照 `../Popover/popover.spec.md`「邊界案例」極長內容】):分隔線換到時間欄上緣,欄高同 TimePicker 面板 216。整塊放不下時月曆與時間欄在面板裡一起捲,底部按鈕列固定;打開時停在月曆;點時、分只捲它自己那一欄,面板不跟著跳。單日與 Range 相同。閘 `scripts/gates/browser/overlay-placement-invariant.mjs` D 列
- 時間面板的標題顯示目前的時間,空值是「--:--」【AI 推導】(同 [Ant 的時間面板](https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerPanel/TimePanel/index.tsx#L33-L35))。**面板跟欄位同一份 12 / 24(TIME-12H-PANEL(定)2026-11-26)**:12 小時語系(例預設 zh-TW)多一欄上下午、時欄只列這半天、標題寫「下午2:30」;24 小時語系寫 `HH:MM`;`formatOptions` 寫了 `hourCycle: 'h23'` 的面板也是 24 小時。欄位順序、上下午的字、面板寬度與 user 原話都住 `../TimePicker/time-picker.spec.md`「顯示格式化」與「Panel 寬度」
- 時間面板的標題列與月曆的月份標題對齊同一條線(上內距 `var(--field-px)` + `h-field-xs` 置中 + `mb-3`,`../DateGrid/date-grid.spec.md`「Caption row alignment canonical」),TimePickerSidePanel header **下方無 divider**(月曆的也沒有,兩個面板的標題才對稱);下內距 0,時間欄一路捲到 footer 的上邊線
- 底部 footer **消費 SurfaceFooter SSOT**(`patterns/overlay-surface`):上邊線 + `py-tight`,**不**自寫 Separator 與 wrapper。左右內距覆寫成 `px-[var(--item-px,var(--field-px))]`,與 `DateGrid` 每張月曆同一個運算式:
  footer 對齊的是**這個浮層的內容左邊界** = **12px**,不是預設的 `px-loose`。判準 owner 是 `../../patterns/overlay-surface/overlay-surface.spec.md`「`SurfaceFooter` 的左右內距要對齊誰」;12 這個值依 user 2026-09-18 原話「我認為就是以原本規格說的12px為主吧?」。容器覆寫 `--item-px` 只動左右,上下讀 `--field-px`【AI 推導,出處見 `../Calendar/calendar-parts.spec.md`「導覽小月曆」】。閘 `scripts/gates/browser/overlay-footer-gutter-invariant.mjs` 量像素、不看寫法,不得退役
- footer 裡放什麼:左邊是填入現在的那顆鈕(填進面板、不關閉,要確認時仍要按「確定」)、右「確定」。Range 帶時間時沒有左邊那顆
- **右邊那顆一律是藍色主按鈕「確定」,跟 TimePicker 面板同一條規則**:它代表「選好了」(`../Button/button.spec.md`「離開、做完、往前」;AI 建議,使用者 2026-12-24 答應這一版修)。`needConfirm={false}` 又帶時間時值已經邊選邊送,按了只收起面板、不再送一次,起訖兩端都一樣,也不會停用(同 `../TimePicker/time-picker.spec.md`「驗證時機」)。要確認時按了才送出,還沒選好就停用:單日還沒選日;Range 帶時間在開始端時開始端還空、其餘任一端還空。閘 `scripts/gates/browser/datepicker-typeable-open.mjs` H-done-button
- **左邊那顆寫什麼,看面板有沒有時間**:只選日期寫「今天」(`labels.today`,英文字表 Today),帶時間寫「此刻」(`labels.now`,Now)【AI 推導 2026-12-23,user 照建議】。同做法:[Ant 依面板模式擇一](https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/Popup/Footer.tsx#L94)(`internalMode === 'date' ? locale.today : locale.now`,zh_TW「今天」/「此刻」)、[MUI X 日期面板](https://github.com/mui/mui-x/blob/v9.18.1/packages/x-date-pickers/src/locales/enUS.ts#L31)的同一顆鈕寫 Today。只給了 `now`、沒給 `today` 的產品,兩種面板都照 `now` 的字(`labels.now` 或字表的 `date-picker.now`;從 `EN_US_LABELS` 展開的字表已經有 `today`)【AI 推導 2026-12-23】
- value 格式:`'YYYY-MM-DDTHH:MM:SS'`(local-time 語意,不帶 timezone)。只選日期、或可打字時只打日期 = 時間 00:00;只選時間 = 日期用今天(今天不可選時先記著時間,見「不可選日期」)
- 沒有停用某些時段的參數(TimePicker 的 `disabledTime` 這裡沒有),時段限制在表單送出時驗證
- `needConfirm` 為真時,編輯先記在草稿,欄位即時顯示草稿,按確定才 onChange;為假時邊編邊送。它**獨立於 `showTime`**:只有日期的 `needConfirm` 也有 footer(單日與 Range 一致),「確定」是唯一的送出入口,漏渲就永遠送不出去
- 不需確認、產品晚一點才存完時,月曆與時間欄照最後選的那個畫、下一次選接著它改,單日與區間都一樣;規則住 `../TimePicker/time-picker.spec.md`「驗證時機」
- `showSeconds` 為假(預設)→ 不顯示秒欄
- Range cell disable:選開始端時晚於結束日不可選、選結束端時早於開始日不可選(同一天可以),與 `disabledDate` 怎麼合見「不可選日期」(同 Ant [`useRangeDisabledDate`](https://github.com/react-component/picker/blob/master/src/PickerInput/hooks/useRangeDisabledDate.ts))

### 為什麼用 prop 而非分離 `<DateTimePicker>` 元件

同一個欄位、同一種值,只多一欄時間:API 只多幾個時間參數,只選日期的欄位要加時間時加參數就好、不必換元件,也不會長出「日期 / 日期時間 × 單日 / 區間」四個元件。Ant 也是用參數([`showTime`](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/date-picker/index.en-US.md#L188));MUI X 與 Atlassian 是分開的 `<DateTimePicker>`([MUI X](https://cdn.jsdelivr.net/npm/@mui/x-date-pickers@8.29.5/DateTimePicker/index.d.ts)、[Atlassian](https://cdn.jsdelivr.net/npm/@atlaskit/datetime-picker@19.4.2/dist/types/index.d.ts)),本 DS 不跟。

---

## 格式化

| 選項 | 說明 | 範例 |
|------|------|------|
| `formatOptions` | `Intl.DateTimeFormatOptions` | `{ year: 'numeric', month: 'short', day: 'numeric' }` |
| `locale` | BCP 47 locale,預設 `'zh-TW'`(DS 日期元件共用的 `DEFAULT_DATE_LOCALE`,`../../lib/date-locale.ts`) | `'zh-TW'`、`'en-US'` |
| `format` | `(date: Date) => string`,日期段寫法(函式),見下方「日期段寫法(函式)」 | 回 `2026/07/15` 的函式 + `locale="en-US"` |

**日期段寫法(函式)`format`(2026-12-01;形狀與下列細節【AI 推導】)**:給 Intl 沒有的組合用。例:英文介面要「2026/07/15」,借 zh-TW 會連跨日的連接字一起變成「至」。
- **只換日期段**:收到那一天的 `Date`、回日期段的字;`showTime` 的時間段、日期與時間之間的字、Range 合併顯示的區間連接字照 `locale` 交給 Intl,與沒給時同一套(en-US「2026/07/15, 10:30 – 11:30」「2026/07/08 – 2026/07/09」)。給了它,`formatOptions` 只剩時間欄位與 12 / 24 有作用,同一天合不合併以「日」判斷。
- **套用**:單日的每一種模式、Range 兩段與合併顯示、Calendar `eventDateFormat`(同一個型別,`../Calendar/calendar.spec.md`「事件詳情浮層」日期段格式)。日曆面不受影響。**不傳 = 現況完全不變。**
- **可打字**:打的字照上方「Typed input」既有解析,不拿函式反解;函式寫出來的字沒改就失焦 = 值不變(不解析、不送 `onChange`)。
- **與 Ant 的 [`format`](https://github.com/ant-design/ant-design/blob/6.7.2/components/date-picker/index.en-US.md#L280-L290) 不同**:Ant 帶時間時寫整個值,本 DS 只寫日期段。區間的連接字不另給參數,照舊跟 `locale`。閘 `scripts/tools/date-segment-format-invariant.mjs`。

**預設寫法**:`formatOptions` 與 `locale` 都沒傳 → 直接組 `YYYY/MM/DD`,不看語系(年在前,字面與 zh-TW 走 Intl 的輸出相同)。傳了任一個才走 `Intl.DateTimeFormat`:沒傳 `formatOptions` 用兩位數年月日(`range-format.ts` `DATE_RANGE_DEFAULT_DATE_OPTIONS`),沒傳 `locale` 用 zh-TW。

**日期一律補零、時間跟語系(DATE-TIME(定)2026-11-26)**:數字日期一律兩位數月日,不給補零開關;`showTime` 且值帶時間時,時間段 =「時(不補零)+ 兩位數分」、12 / 24 小時跟語系(CLDR 依地區):zh-TW「2026/07/05 下午2:30」、en-US「07/05/2026, 2:30 PM」、en-GB「05/07/2026, 14:30」。單日、Range 兩段、edit 觸發文字、可打字輸入框、合併顯示全部同一套(`range-format.ts` `resolveDateRangeFormatOptions` 一支)。
- **要別的寫法**:傳 `formatOptions`。寫了時間欄位就照它、不補,所以固定 24 小時是 `{ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }`。
- **跟語系是多數做法**:React Aria `hourCycle`「By default, this is determined by the user's locale.」(<https://react-aria.adobe.com/DateField>)、MUI X `ampm` 預設看語系(<https://mui.com/x/api/date-pickers/date-time-picker/>);Ant 預設固定 24 小時(<https://raw.githubusercontent.com/ant-design/ant-design/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/time-picker/index.en-US.md>),本 DS 不跟。
- user 原話見「區間檢視合併(formatRange)」日期寫法;TimePicker(`../TimePicker/time-picker.spec.md`「顯示格式化」)與 Calendar(`../Calendar/calendar.spec.md`「資料語意」時間顯示)是同一條規則。

View / readonly / disabled 模式(含 DataTable cell)與 Edit 模式 trigger 文字同一條格式化路徑,兩者一致;唯一例外是 `DatePicker.Range` 開了 `formatRange` 的 view(見「區間檢視合併(formatRange)」)。

**預設語系 zh-TW(2026-11-24)**:user 選「全 DS 日期元件一起改 zh-TW (Recommended)」(選項為 AI 擬;Calendar / DatePicker / TimePicker 同一個預設)。選單裡的日曆(月份標題、星期列)跟同一個語系,規則見 `../DateGrid/date-grid.spec.md`「語系」。

## 不可選日期(`disabledDate`,2026-11-26)

`disabledDate?: (date: Date) => boolean`:回 `true` 的那天不可選。單日與 `DatePicker.Range` 都收。

- **畫面與互動**:不另定 —— 轉給 DateGrid 的 `disabled`,灰底圓圈 + 淺灰字、點不動、鍵盤導覽跳過(date-grid.spec.md「Disabled day」)。
- **Range**:「順序不合」與 `disabledDate` 任一成立就不可選(同一支判斷,`date-picker.tsx` `isDayDisabled`)。順序不合 = 選結束日時早於開始日、選開始日時晚於結束日;同一天不算。起訖兩端都不能落在不可選的日子;區間中間跨過不可選的日子不另擋(本參數只管「能不能點那一天」)。
- **可打字**(`typeable`):打進一個不可選的日期 = 跟解析失敗同一條路(`aria-invalid`、保留草稿讓使用者修,見「驗證時機」)【AI 推導 2026-11-26】。
- **後端給清單**:在函式裡查那份清單;清單還在抓時怎麼辦見「邊界案例」Loading 那條。
- **範例**:`date-picker.stories.tsx`「不可選日期:門市維修預約」(週末、12/25 與今天不可選,可打字)。
- **命名**:不叫 `disabled`,那是整個欄位停用。與 [Ant DatePicker](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/date-picker/index.en-US.md) 同名同義「disabledDate — Specify the date that cannot be selected」;DataTable 日期欄的 `meta.disabledDate` 照這支再多傳一個列。
- **「此刻」在今天不可選時停用**(user 2026-11-28 對「日期時間選擇面板底下的「此刻」鈕，在今天不能選的時候要不要變成停用」回「好」):`disabledDate(今天)` 為真時走 Button `aria-disabled`(長相照 `../Button/button.spec.md`「狀態疊加」表 `aria-disabled` 列、按了不做事、Tab 停得到),Tooltip 說明原因,字走 `labels.nowDisabledReason`,預設「今天不可選」【AI 推導】。
  - 不帶時間的「今天」(單日 `needConfirm`、`DatePicker.Range` 不帶時間 —— 區間的「不可選」照上面 Range 那條,順序不合也算)同樣停用、同一個原因(`DatePicker.Range` 也收 `labels`):同一顆鈕、同一個停用規則(`../Tooltip/tooltip.spec.md`「觸發點是停用的控件」),修前按下會把不可選的今天寫進值(bug 修正,不是 user 原話)。
  - 還沒選日就先選時間、而今天不可選時,時間先記著等選日,不拿今天湊成值(同一個 bug 的時間欄那一側)。選了日子就把記著的時間套到那一天;還沒選日就收起面板(區間換到另一端也算)= 忘掉。今天可選時,日期就用今天。
  - 範例:`date-picker.stories.tsx`「不可選日期:門市維修預約」打開 `showTime`:今天盤點不能選,「此刻」停用,滑過看得到原因。

## 週起始日

日曆面(單日與 `DatePicker.Range` 都是)都收 `weekStartsOn`;沒傳由 `locale` 推,預設語系 zh-TW 是週日。規則見 `../DateGrid/date-grid.spec.md`「週起始日」。產品有「一週從週一開始」這類使用者偏好時,在 app 層把同一個值傳給每一個日期元件,不在個別元件寫死數字。

---

## Clearable

`clearable`:何時出現、清什麼、清完收不收、讀屏名稱,全欄位家族一條,住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二。本元件的落地:

- 只在 edit 模式顯示
- **× 立刻送出空值,同時清掉草稿與打的字**,不等「確定」:單日有值時送 `''`(框裡只有打的字時只清字與格式錯誤標記),區間送 `[null, null]`。只清一邊的話,`needConfirm` 開著面板時欄位仍顯示草稿的舊值,看起來沒清
- **清完收起**(單日、日期加時間、區間都是),由 × 自己關(`onClear` / `handleClearRange`);× 的按下不算點外面(`useOwnTreeEvents`)
- **清空只有清除鈕這一條路**:日曆上點 / 按 `Enter` 已選的那天 = **選這一天**(要不要等「確定」、面板關不關,都跟選別天一樣;只差值沒變、不通知),不是取消選取(`date-picker.tsx` 兩處 `onSelect` 用 `triggerDate`;閘 `scripts/gates/browser/datepicker-typeable-open.mjs` E / F 段)
- **鍵盤清得掉**:焦點在清除鈕上按 `Enter` / 空白 = 清除,**不**打開日曆 —— 觸發欄位的 `onKeyDown` 對「事件來自欄位裡的按鈕」直接放行
- **清除後焦點**交回欄位,不掉到 `body`:可打字 → 輸入框;不可打字 → 觸發欄位;區間 → 起始日那顆鈕(`../Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`)。離開輸入框時框裡剛好清空(刪光、只剩空白)也一樣:焦點到了 ×,× 就留到焦點離開才收(`../../lib/focus-landing.ts`)

---

## 禁止事項

- ❌ 不改 DateGrid 視覺 token 為本 DS 以外的顏色(`bg-primary` 等必須來自 semantic token,不可硬寫)
- ❌ 不用其他 calendar library 平行實作(區間與日期加時間都用本元件)

---

## 元件封裝慣例例外說明(稽核第 9 維)

DatePicker 套 `React.forwardRef` + `displayName`;`DatePickerProps` extends `Omit<React.HTMLAttributes<HTMLDivElement>, 'value' | 'onChange' | 'placeholder' | 'defaultValue'>`,`ref` 與剩餘 DOM attrs `...props` 都落在**當前 mode 的 root wrapper**(edit trigger `<div role="combobox">` / readonly · disabled wrapper div / `mode="view"` + `showDisplayEndIcon` wrapper div / Range wrapper div)。

**例外**:`mode="view"` 預設(未 opt-in `showDisplayEndIcon`)輸出裸 `<span>`,不接 `ref`、**不** spread `...props`——consumer 傳 DOM attrs(`data-testid` / `onFocus` 等)時注意這一種不生效(`DatePicker.Range` 的純顯示恆是這一種);`className` 各 mode 皆顯式接收(套在該 mode 的 root 元素)。

**`asChild` 不支援**:trigger 是 compound(view 裸 span / edit `div role="combobox"` 不同 render tree),無單一 Slot 目標。consumer 若要自訂 trigger 視覺,改用 `<DatePicker mode="view">` + 自家 Button composition。

---

## A11y 預設

**Focus**:欄位外框的焦點指示(含關閉時的觸發器、自己的浮層開著時、唯讀態)照 `../Field/field.spec.md`「A11y 預設」Focus 段;閘 `virtual-cursor-modality-invariant.mjs` G / H 段。typeable 變體焦點在真 `<input>`(插入點控件)、非 typeable 在 wrapper,兩者同樣只有邊框轉色;Range 的起訖兩顆共用同一圈邊框,靠各自的焦點框區分(見上方「Active-end 機制」視覺指示)。

- Trigger:非 typeable 由 Field wrapper 持 `role="combobox"`;typeable 由真 `<input>` 持 combobox 語意,外層 wrapper 不重複 ARIA。兩者皆有 `aria-haspopup="dialog"` + `aria-expanded={open}` + accessible name(`aria-label` / `aria-labelledby` / 外層 `<label>` / fieldCtx label),並只在 popup 已掛載時輸出 `aria-controls` 指向同一個 dialog ID(關閉時移除,不得留下懸空 IDREF)
- Popover content:`role="dialog"`,讀屏名稱單日 = `labels.panelLabel`(預設「日期選擇」)、Range = `labels.rangePanelLabel`(預設「日期區間選擇」)。面板底的鈕與清除鈕的字也在同一份 `labels`:`today`「今天」/ `now`「此刻」(各在什麼時候用見「行為」)/ `confirm`「確定」/ `clear`「清除日期」/ `clearRange`「清除日期區間」。每個鍵的順序:`labels` prop → I18nProvider `date-picker.<鍵>` → 預設(`../../lib/i18n/README.md`「Fallback chain」)
- 日曆鍵盤見 `../DateGrid/date-grid.spec.md`「A11y 預設」;Range 模式下焦點移到哪一天就預覽哪一天(見「區間預覽」),鍵盤與滑鼠看到同一件事
- Trigger 鍵盤:`Space` / `Enter` / `↓` 開啟(可不可以打字都一樣),`Esc` 關閉並回焦。單日的 `<div role="combobox">` 由元件**自建 `onKeyDown`** 補開啟;Range 是原生 `<button>`,`↓` / `Alt+↓` 由元件補(開自己那一端)
- **關閉後焦點回哪**:鍵盤收起、或在日曆裡挑了日期 → 不可打字回觸發欄位、可打字回輸入框(指標挑的不畫鍵盤框)、Range 回作用端那顆鈕;點外面收起不搶焦點。可打字與 Range 經 `../../lib/overlay-focus-return.ts` `returnFocusToOpener`(可打字這條【AI 推導,同 Range 的既有做法】);閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-date-return
- Range 雙 trigger:`activeEnd` state 指向當前編輯端,`aria-expanded` 對應只當該 trigger active 時 true
- **Range 的欄位名稱、說明、錯誤**:外框是帶欄位名稱的 `role="group"`(出錯時帶 `aria-invalid`;沒有名字就不掛),它不收焦點;說明與錯誤訊息由兩顆端點鈕的 `aria-describedby` 接,走到哪一顆都念得到(同 React Aria 的 [`useDateRangePicker`](https://unpkg.com/react-aria@3.54.0/dist/private/datepicker/useDateRangePicker.mjs):外框 `role="group"`、兩端各接 `aria-describedby`)。按鈕不准用 `aria-errormessage` / `aria-required`(WAI-ARIA 1.2),必填靠標籤的 `*`(`../Field/field.spec.md`「驗證與 aria 屬性」)。閘 `scripts/gates/static/field-label-binding-invariant.mjs` 保證(六)
- **Range 端點鈕的讀屏名稱要含已選的值**:有值 = 端點名 + 鈕上看得到的那串值(`labels.rangeEndpointValue(端點名, 值)`,預設「{端點名}，{值}」,例「開始日期，2026/07/08」;I18nProvider `date-picker.rangeEndpointValue` 可換),沒值 = 端點名。理由:`aria-label` 蓋過鈕的內容([accname 1.2](https://www.w3.org/TR/accname-1.2/) 步驟 2D 先於 2F),只給端點名就念不到日期;同 [WAI-ARIA APG 日期選擇對話框](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/),選了日期就把日期寫進按鈕名稱
  - 端點名 = 消費端的 `placeholder`,沒傳 = `labels.rangeStartPlaceholder` / `rangeEndPlaceholder`(帶時間 `rangeStartDateTimePlaceholder` / `rangeEndDateTimePlaceholder`),預設「開始日期 / 結束日期」、帶時間同字,英文字表 `EN_US_LABELS` 是 Start date / End date【AI 推導;同 [Ant zh_TW](https://github.com/ant-design/ant-design/blob/6.7.2/components/date-picker/locale/zh_TW.ts#L14)、[MUI X zhTW](https://github.com/mui/mui-x/blob/v9.18.1/packages/x-date-pickers/src/locales/zhTW.ts#L26-L28)】
  - 閘 `scripts/tools/date-segment-format-invariant.mjs` EP-VALUE / EP-EMPTY / EP-I18N

---

## 驗證時機

走 Field SSOT(`Field/form-validation.spec.md`)。DatePicker 為 form control,validation 行為:

- `required` + `value=null` → submit 時 trigger error,`aria-invalid="true"` + error border
- Range:起日晚於迄日 = invalid。面板端先把順序不合的日子設成不可選(見「不可選日期」),但只擋日期:同一天時間先後(15:00 → 10:00)面板不擋,由表單送出驗證報錯。另一端不跟著移;行事曆事件詳情改開始整筆移是事件專屬的例外,理由與範圍見 `../Calendar/calendar.spec.md`「事件詳情浮層」內文欄位「開始」列(DT-START-SHIFT(定))
- Typed input(`typeable=true`):`parseDateInput` 失敗 → `aria-invalid` + error border(欄位自己掛;說明文字由外層 Field 給,Field 沒標錯時不寫 `aria-errormessage`,免得指到沒有的那一行),blur 觸發;解析成功但落在 `disabledDate` 回 `true` 的日子,同樣處理(見「不可選日期」)
- Validation timing:typed input → blur + submit;picker pick → onChange 即時(已選有效日期不需延遲)

## 邊界案例

- **Disabled**:不開面板,文字與 Calendar icon 切 `text-fg-disabled`;readonly 不顯示 Calendar icon(`../Field/field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」)。顯式 `mode="view"` 永遠最優先(`useResolvedFieldMode`):view + disabled 同傳不套停用色,要停用的樣子就傳 `disabled` 或 `mode="disabled"`。
- **Loading**:DatePicker 是同步元件,自己沒有載入狀態。不可選日期要從後端抓時(清單經 `disabledDate` 傳入,見「不可選日期」),消費端先停用欄位,抓完再打開。面板內容由元件自己畫、沒有換成載入狀態的參數,所以只有這條路。
- **Empty(no value)**:`value=null` → 編輯時 trigger 顯 placeholder,停用時畫「-」(`../Field/field-controls.spec.md`「null / undefined 值」)。placeholder 預設 `YYYY/MM/DD`,showTime 時 24 小時語系 `YYYY/MM/DD HH:MM`、12 小時語系照面板同一份 12 / 24 寫成 zh-TW `YYYY/MM/DD 上午/下午HH:MM`【AI 推導 2026-11-26】;consumer 可傳 `placeholder` 覆寫。無導覽目標時鍵盤焦點停留(react-day-picker 內建)。
- **Invalid date input**:打錯、或打到不可選的日期,紅框與 `aria-invalid` 由欄位自己掛,下方說明文字由外層 Field 給(見「驗證時機」);其他驗證規則不屬於 DatePicker。
- **極長格式化日期**:單行截斷,不換行不撐高(View / Edit / typeable / Range 兩端皆同);實際截斷時 hover / focus 顯完整值 tooltip(`components/Tooltip/tooltip.spec.md`「截斷文字 → 用 tooltip 顯示完整內容。」),popover 開啟時不出。Edit trigger 與 Range 兩端自組量測,理由見 `patterns/element-anatomy/truncated-text.spec.md`「兩層架構(對齊世界級聯集)」。typeable `<input>` 可捲動編輯,不另補。
- **RTL**:不支援,全域契約見 `packages/design-system/README.md#compatibility-matrix`。
- **Dark mode / density**:顏色走 Field + Popover;日期格尺寸隨密度縮放(`../DateGrid/date-grid.spec.md`「Spacing canonical」)。

---

## 相關

- `../Input/input.spec.md` — 純文字 YYYY-MM-DD（不需 picker 互動的場景）
- `../NumberInput/number-input.spec.md` — 年齡、天數等數值
- `../Field/field-controls.spec.md` — Field Control 共用規則（mode / size / endAction / error）
- `../TimePicker/time-picker.spec.md` — 只選時間的姊妹元件;`showTime` 的時間欄、12 / 24 小時與面板寬度住那裡
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/date-picker.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar.spec.md`
- `data-table.spec.md`
- `date-grid.spec.md`
- `header-canonical.spec.md`
- `inline-edit.spec.md`
- `input.spec.md`
- `link-input.spec.md`
- `number-input.spec.md`
- `time-picker.spec.md`
