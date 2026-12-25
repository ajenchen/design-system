# time-picker.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/TimePicker/time-picker.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 觸發器為什麼不用 `<button>`、鍵盤開啟為什麼要自己補

規則留在 `time-picker.spec.md`「定位」。

- **Trigger**:`<div role="combobox">` + `fieldWrapperStyles`(視覺 = Input wrapper;**不用 `<button>`** —— 避免內層 `ItemInlineAction` 清除 button 構成 nested-interactive,對齊 Select / Combobox 同 pattern。Radix PopoverTrigger 在 `asChild` 下只 compose onClick 與 aria / data attributes,**不** inject 任何 onKeyDown——Enter / Space / ↓ 鍵盤開啟由 trigger 顯式 `onKeyDown` 實作,對齊 select.tsx canonical + APG select-only combobox 範例的開啟鍵)([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/combobox/examples/combobox-select-only.html#L102-L131)、[來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/combobox/combobox-pattern.html#L126))

## 預設語系與 12 / 24 小時、上下午欄、等寬數字的決定經過與各家對照(2026-11-17 → 11-26)

規則留在 `time-picker.spec.md`「顯示格式化」。

  endIcon={Clock}                // 預設 Clock,傳 null 關閉(2026-05-05 v9:點擊觸發浮層 indicator 一律 suffix,對齊 DatePicker / Material endAdornment)([來源](https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/docs/data/date-pickers/custom-opening-button/custom-opening-button.md?plain=1#L42-L44))
  locale="zh-TW"                 // 預設 'zh-TW'(DS 日期元件共用的 DEFAULT_DATE_LOCALE;2026-11-24 前是 'en-US')

**預設語系 zh-TW(2026-11-24)**:user 選「全 DS 日期元件一起改 zh-TW (Recommended)」(選項為 AI 擬;Calendar / DatePicker / TimePicker 同一個預設,`packages/design-system/src/lib/date-locale.ts` `DEFAULT_DATE_LOCALE`)。自己傳了 12 小時制 `formatOptions` 卻沒傳 `locale` 的,「02:30 PM」→「下午02:30」。TimePicker 只選時分秒,沒有「一週從哪天開始」這件事。

**時間 12 / 24 跟語系(DATE-TIME(定)2026-11-26)**:沒傳 `formatOptions` 時顯示 =「時(不補零)+ 兩位數分」,`showSeconds` 再加兩位數秒,12 / 24 小時交給語系(CLDR 依地區):zh-TW「下午2:30」、en-US「2:30 PM」、en-GB「14:30」;與 DatePicker 帶時間的顯示、Calendar 月格的開始時間同一份(`packages/design-system/src/components/DatePicker/range-format.ts` `resolveTimeFormatOptions`)。user 點選「時間跟語系(12 / 24)、日期一律補零,兩者都能單獨覆寫」(選項文字由 AI 擬;原話與卡上的 CLDR 說明見 `packages/design-system/src/components/DatePicker/date-picker.spec.md`「區間檢視合併(formatRange)」日期寫法)。覆寫用既有的 `formatOptions`:要固定 24 小時傳 `{ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }`。`showSeconds` 時顯示照同一條規則加秒【AI 推導】(改前的預設與舊行為 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。下拉面板也跟同一份 12 / 24,見下一段。

- **上下午欄排在最後**【AI 推導 2026-11-26,列入預覽清單】:時 → 分 →(秒)→ 上下午。開面板時焦點照舊落在第一欄(時)。世界級對照:rc-picker(Ant 的面板)`use12Hours` 才畫上下午欄、時欄依上下午只列那半天、欄位依「時、分、秒、毫秒、上下午」的順序渲染,上下午的字取 9 點與 15 點的寫法(https://github.com/react-component/picker/blob/master/src/PickerPanel/TimePanel/TimePanelBody/index.tsx);MUI TimePicker 的 `ampm` 預設 = `adapter.is12HourCycleInCurrentLocale()`,跟語系(https://mui.com/x/api/date-pickers/time-picker/);Carbon 的 TimePicker 用另一個 `TimePickerSelect` 選 AM / PM(https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TimePicker/TimePicker.stories.js)。

**數字等寬(`tabular-nums`)**:觸發欄位與各 mode 顯示的時間值,跟下拉時間欄(`time-columns.tsx` 的欄內 item)同一個寫法 —— 同一個元件兩處一致;值的寬度不隨字型的數字寬度變(例:系統字型下「22:00」比「10:00」寬,兩個欄位並排時一寬一窄)。【AI 推導 2026-11-17:起因是「店家營業時間」展示在 macOS 字型下把「22:00」截成「22:…」;time-picker.spec.md原本沒有相反規定】

## footer 左右內距唯一例外的掃描與實測(2026-09-18)

規則留在 `time-picker.spec.md`「Spacing + 結構」。

- Footer 內 padding = `--layout-space-tight`(12px;浮層鎖 `data-layout-space="md"`,不隨頁面密度變);**消費 `<SurfaceFooter>` SSOT**(border-t + py + gap + justify + shrink-0),px 經 `className` override 回 tight。**本元件是「footer 對齊浮層內容左邊界」那條規則的唯一例外**(判準 owner:`packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`「`SurfaceFooter` 的左右內距要對齊誰」;2026-09-18 全庫掃描確認只有這一個):時 / 分 / 秒是**置中的數字欄、欄本身零內距**(2026-09-18 實測 2 欄面板寬 162、欄寬 79.5 且貼齊面板邊;12 小時制多上下午一欄,欄寬相同),沒有任何內容左邊界可以對齊,所以這裡的 px 是**面板自己的內距**、與同一顆 footer 的 `py-tight` 成對,不是在對齊誰。此刻按鈕 `mr-auto` 推右,視覺等同原 justify-between(零視覺變化)

## 「此刻」落在停用時刻時按不得:三家的原始碼字句

規則留在 `time-picker.spec.md`「驗證時機」。

- `disabledTime` 在 Panel 開啟時套用(selected hour 改變會重算 disabledMinutes);停用的時刻不寫進值:換了時之後原本的分變成不可選、或空值的起點 00:00 不可選時,落到第一個可選的(同切上下午那條),「此刻」落在停用的時刻時按不得,滑過 / 聚焦顯示原因「現在的時間不可選」(做法同 DatePicker,`packages/design-system/src/components/DatePicker/date-picker.spec.md`「不可選日期」)。按不得的依據:[rc-picker(Ant 的面板)](https://github.com/react-component/picker/blob/ce15063aee1c9dde9155fa98531d0a14d93360f7/src/PickerInput/Popup/Footer.tsx#L73-L91)「disabled={nowDisabled}」、[Element Plus](https://github.com/element-plus/element-plus/blob/2d4feb2952e68bc07a2a109fdda0ab3f2ff47b07/packages/components/date-picker-panel/src/date-picker-com/panel-date-pick.vue#L212)「:disabled="disabledNow"」、[MUI X 捷徑](https://github.com/mui/mui-x/blob/4dd2a2eb1ab206288b2095a99a0117adf9c20bb4/packages/x-date-pickers/src/PickersShortcuts/PickersShortcuts.tsx#L85)「disabled: !isValidValue(newValue)」,三家都在那個值不可選時停用。【原因那句字 AI 推導:同三家停用時都不附原因,沒有現成的字可照;附原因照 `packages/design-system/src/components/Tooltip/tooltip.spec.md`「觸發點是停用的控件」】

## 清除後焦點與表單接線的經過(2026-10-01)

規則留在 `time-picker.spec.md`「Dismiss / Clear 規則」。

- **清空值** → `clearable={true}` 在 trigger 的 endAction slot 顯示 `X` 透過 `ItemInlineActionButton`(canonical),點擊 `onChange("")`;按鈕隨清空卸載,焦點在它身上(鍵盤按 `Enter` / 空白、Chrome 滑鼠按下)時交回觸發欄位,不掉到 `body`(`packages/design-system/src/components/Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`,Select / Combobox / DatePicker 同一支)

- **表單接線**(2026-10-01,`packages/design-system/src/components/Field/form-validation.spec.md` v1 邊界 (a)):接 `useFormValidation` 時 consumer 的 `onKeyDown` / `onBlur` 先跑再走元件的(不得讓 consumer 的 onKeyDown 整支蓋掉元件的;修前實測 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段);`name` 掛在可聚焦的觸發欄位(規則 8 聚焦);**觸發欄位 + 面板 = 同一個欄位**(`packages/design-system/src/lib/composite-field-focus.ts`,待辦總帳 N83):開面板焦點搬進面板不算離開,必填錯誤不會在還沒選時間時就長出來;哪些情形算離開一次只住 `packages/design-system/src/components/Field/form-validation.spec.md`「可執行層:`useFormValidation`」v1 邊界 (a)
