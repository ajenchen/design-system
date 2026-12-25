# inline-edit.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/InlineEdit/inline-edit.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 退出 edit 態:卸載提交、自訂控件的 Esc、點外面結算的經過與閘的細節

規則留在 `inline-edit.spec.md`「互動模型」。

- **滑鼠 blur**(點外面)→ `commit`(草稿有變更才觸發 `onCommit`),**焦點刻意不送回**——回到純 view,不搶焦;點的是別的欄位時,輸入框等焦點落到那一欄才換回 view(`packages/design-system/src/lib/focus-landing.ts`;失焦當下就換,放在 Dialog 裡焦點會落到對話框外框)。**宿主卸載時仍在編輯 = 以草稿提交**(2026-11-25,【AI 推導】;來源 `packages/design-system/src/components/Calendar/calendar.spec.md`「點外面」(1)「浮層卸載前草稿一定已經提交」):宿主(Popover / Dialog / 詳情面板)在編輯中被拿掉,不論怎麼拿掉 —— 整棵子樹被移走(即時同步把這一筆移走、錨點那一列不在了)、由程式關閉(產品自己的快捷鍵)—— 照「滑鼠 blur」結算:草稿有變更才觸發 `onCommit`、焦點不送回。已按 Esc 取消的不提交;已 Enter / blur / 點外面結算過的不重複提交。被拿掉的輸入框不發 blur、也沒有 pointerdown,所以這一條要由 InlineEdit 自己在卸載時結算。閘:`inline-edit.stories.tsx`「浮層卸載時提交草稿」(test-only,play 斷言 `onCommit` 剛好一次、值 = 草稿;CI 由 `scripts/gates/browser/story-demo-focus-invariant.mjs` 跑每則 play)。
- **Esc**(鍵盤)→ `cancel`(放棄草稿還原 view 態,不 commit),焦點同送回 view 按鈕。**編輯中是焦點所在控件自己的一層**(2026-10-01):放在 Dialog / Sheet / Popover 裡第一下 Esc 只取消編輯、浮層不關,第二下才關(`packages/design-system/src/components/Field/field-edit-keys.ts` `editSettleKeyProps` 掛 `data-escape-layer`;規則與出處 `ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)。LinkInput 2026-10-01 起同一支結算 helper(Enter / Esc 後焦點給鉛筆,同本條分流)。**自訂 `renderEdit` 也是這一層**(2026-11-25,【AI 推導】;來源 `packages/design-system/src/components/Calendar/calendar.spec.md`「Esc(一次少一層)」):預設的 Input / Textarea 由 `editSettleKeyProps` 宣告;自訂控件(Select / DatePicker / Combobox …)不認得 InlineEdit 的 `cancel`,改由**編輯容器**宣告這一層並收這一下 —— consumer 不用在 `renderEdit` 自接 Esc。一下只少一層:控件自己的彈出層(選單 / 日曆)開著時,這一下只關彈出層、草稿不動、仍在編輯;控件自己還宣告了更內層(可打字 DatePicker 有打了還沒存的字)時先給它;都沒有了才取消編輯。閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` E-inline-edit-custom(Dialog 裡 renderEdit = Select:關選單 → 取消編輯 → 關對話框,三下)、F-inline-edit-enter-focus(不開選單:進編輯焦點在控件上 → 取消編輯 → 關對話框,兩下)、E-inline-edit-custom-date(renderEdit = 可打字 DatePicker,焦點留在輸入框:打了字 → 關日曆 → 還原草稿 → 取消編輯 → 關對話框,四下;沒打字 → 關日曆 → 取消編輯 → 關對話框,三下 —— 編輯容器「就近的那一層才收」「Radix 已用掉的不取消」兩道判斷各守一段;Select 那兩列沒有一下 Esc 要它們擋,拿掉照綠)。
- **exit 由 InlineEdit 保證、不靠 consumer 自接(2026-07-17 root cause 修:blur 後 chrome 殘留)**:自訂 `renderEdit`(Select/DatePicker 等 overlay 控件)若只接 `onChange→commit`、不接 dismiss,**不選直接點外面**時舊設計卡 `editing=true`(edit chrome 殘留)。修:InlineEdit 用 **document-level pointerdown-outside**(對齊 [Radix DismissableLayer](https://www.radix-ui.com/primitives/docs/utilities/dismissable-layer) + [Atlassian inline-edit](https://github.com/pioug/atlassian-frontend-mirror/blob/main/design-system/inline-edit/src/inline-edit.tsx) click-outside)—— editing 時點在 edit 子樹外且不在本 edit popover 內 → `commit` 回 view(「本 edit 的 popover」= 編輯容器元件樹上的子孫 —— edit 控件 portal 出去的選單 / 日曆,`packages/design-system/src/lib/composite-field-focus.ts` `useOwnTreeEvents`;InlineEdit 放在 Dialog / Sheet / Popover 裡時,宿主本身是外面 —— 不能把「任何一層 popper / listbox / dialog」都當成本 edit 的,否則點宿主空白、Tab 到宿主裡的下一格都卡在 edit;閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` I 列);+ `onBlur` focusout 補 tab-out 路徑。**任何控件(含 overlay)blur/點外面都保證回 display**。量測:放在 Dialog / Sheet / Popover 裡的由上面的 `overlay-nested-dismiss-invariant.mjs` I 列在 CI 量;沒有宿主的詳情欄位由 `scripts/gates/browser/reading-context-invariant.mjs` G5 量(進編輯 → 點範圍外空白 → 回到靜止;CI)。

## 鍵盤結算只抽一段、不抽共用狀態機的研究(2026-07-09)

規則留在 `inline-edit.spec.md`「型別化 view + 多行 + 鍵盤 SSOT」。

**鍵盤結算 SSOT**:Enter=commit / Esc=cancel + **中文 IME 組字 guard** 抽為 `packages/design-system/src/components/Field/field-edit-keys.ts` `makeEditSettleKeyHandler`,**InlineEdit 與 DataTable cell（`cell-registry.tsx`）同源消費**（2026-07-09 抽出）。edit-in-place SSOT 研究（2026-07-09,6-agent + 世界級）結論:兩 host 的 draft 擁有權 / state locus（單實例 vs 表格級 keyed）/ focus model 根本不同,故**不抽大共用狀態機**（違 M21 + 破壞表格虛擬捲動效能）,只抽此純鍵盤結算片段。世界級共識 = **field 控件 + 型別 registry 可共用,edit-in-place orchestration 各自實作**（見 `packages/design-system/src/components/Field/field-controls.spec.md`「Field 框架地圖」段 cite）。

## 空值不呼叫 `renderRead` 的修前(2026-12-01,BL-105)

規則留在 `inline-edit.spec.md`「空值」。

**傳了 `renderRead` 也一樣**:空值不呼叫 `renderRead`,照這一條畫(2026-12-01,BL-105;修前委派路徑直接 `renderRead(空值)`,委派控件畫自己的空樣子、placeholder 不出 —— 下游只好「有值才傳 renderRead」繞過,現在可以拿掉;閘 `scripts/gates/browser/inline-edit-empty-delegated-invariant.mjs`)。

## 進編輯的焦點與 `defaultOpen`:改寫前的整段

規則留在 `inline-edit.spec.md`「A11y 預設」。

**Focus 管理(分流)**:進 edit 態自動 focus 控件（`autoFocus`);控件不接 `autoFocus`(例:Select 沒有這個 prop,`packages/design-system/src/components/Select/select.tsx` SelectProps)而焦點停在 body / 宿主浮層上時,InlineEdit 把焦點交給編輯容器裡第一個可 Tab 到的元素(2026-11-25,【AI 推導】;判準 `packages/design-system/src/lib/focus-after-trigger.ts` `tabbableOrder`;控件自己把焦點搬進它的彈出層時不動)—— 否則焦點停在對話框本身,Enter / Esc 都到不了控件。**有彈出層的控件(Select / Combobox / PeoplePicker / DatePicker / DatePicker.Range / TimePicker)由 `renderEdit` 傳 `defaultOpen`**:點一下進編輯就開好,焦點落點照全欄位家族的規則(不能打字 → 彈出層裡第一個能操作的地方;能打字 —— 可搜尋 Select、單人 PeoplePicker、欄位內搜尋 —— 留在欄位內的輸入框;`packages/design-system/src/components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」三。2026-12-09 前本句寫「焦點在彈出層裡」,與能打字的那幾種不符),同 DataTable 格的一步打開(`packages/design-system/src/components/DataTable/cell-registry.tsx`;`packages/design-system/src/components/DatePicker/date-picker.spec.md`「Open-pair rationale」);不傳時焦點只落在觸發欄位、要再點一次才開(2026-11-27【AI 推導】;來源 user 2026-11-27 原話「為何日期就地編輯點了第一下不會自動 focus?」—— Calendar 詳情的時間欄,`DatePicker.Range` 當時沒有 `defaultOpen`);**鍵盤結算**(Enter commit / Esc cancel)後焦點送回 view 按鈕 + focus-visible 藍框(焦點不遺失);**滑鼠 blur 結算刻意不回焦**——回純 view 不搶焦(理由見「退出 edit 態(focus 分流)」段)。

## 「常見誤解」併進「禁止事項」與「互動模型」的兩則

規則留在 `inline-edit.spec.md`「禁止事項」。

- **「edit 態要自己刻 input chrome」** → 錯。edit 態 = 真正的 Field 控件(預設 `<Input>`),完全回歸 field-controls edit canonical,不重刻。
- **「大標題 inline edit 要自己做 focus/commit/esc」** → 錯。用 InlineEdit,生命週期(commit/cancel/Esc/focus 返回)由 primitive 統一處理。
