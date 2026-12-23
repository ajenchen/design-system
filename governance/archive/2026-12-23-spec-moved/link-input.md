# link-input.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/LinkInput/link-input.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## View 模式幾何:改寫前的整段

規則留在 `link-input.spec.md`「View 模式幾何（不包 wrapper）」。

`mode="view"` 預設（`showDisplayEndIcon=false`）渲染**裸 anchor / span**——不包 `fieldWrapperStyles`（無 h-field 高度；左側 0 與 `packages/design-system/src/components/Field/field-controls.spec.md` 共享 contract (d)「view×default 左側歸 0、值齊標籤」結果相同,2026-10-21 起高度以外不再是例外）（2026-07-16 VERIFY 記錄為例外而非對齊 code;預設 false 的理由 = 檢視態只顯示值,跟表格 2026-07-08 A 案同一方向(user 2026-11-17 採 AI 建議甲「維持預設不畫」)—— 見 `packages/design-system/src/components/Field/field-controls.spec.md`「LinkInput / PeoplePicker 預設 view 路徑不包 wrapper」）。需要與 cell edit 像素對齊時走 `showDisplayEndIcon=true` opt-in（Field naked wrapper 包覆 anchor）。表格格(`variant="naked"`)裡的這一支也帶上下各一條 `--field-border-width` 的透明框(`nakedCellViewBorderY`,與 Field 檢視外殼同一份;左右不畫),表格的第一行盒公式才成立 —— 換行的標題兩行時第一行跟同列別格同高(`packages/design-system/src/components/DataTable/data-table.spec.md`「四、行高模式」第一行盒那一段;0.1.0-beta.168 BL-755)。typography 仍消費 contract (e)（`fieldDisplayTextClass`）。**檢視態的編輯入口(`viewEditAction`,目前只有 DataTable 可編輯的連結格用)**:給了才在外殼裡畫右側槽(`ItemSuffix`)+ 一顆 Button `iconOnly` `variant="text"` `size="xs"`「編輯連結」(24、無框;網址 → 鈕吃外殼 `gap-2`;以後加複製放同一個槽、多顆 `gap-2`)—— 依模式自己換:欄位編輯態的鉛筆是行內小按鈕 `ItemInlineAction`,表格格(naked × view)是這顆;單一主人,表格不另外畫。`revealGroup` 給了 = 只在那個群組滑過 / 鍵盤焦點時出現(瞬間、不淡入;沒出現時槽寬 0、網址用滿整格,出現時網址截斷讓位 —— 2026-12-03 user,BL-221,`packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」);鈕帶 `data-link-edit`、不擋冒泡(2026-12-04 BL-214:擋了別的浮層「點外面關閉」會失效;宿主的點擊規則認它略過),按下呼叫 `onClick`(宿主決定怎麼進編輯);外層帶 `data-link-edit-entry`(宿主找它做編輯結束的焦點歸還)。依據 `packages/design-system/src/patterns/element-anatomy/inline-action.spec.md` 實例表「DataTable body cell internal — 檢視態滑過才出現的動作」(user 2026-10-28「Q4用乙'」)。

## 接不上 `getInputProps` 的實測(2026-10-01)

規則留在 `link-input.spec.md`「驗證」。

**不在 `useFormValidation` `getInputProps` 的 v1 支援清單**(`packages/design-system/src/components/Field/form-validation.spec.md` v1 邊界 (a),2026-10-01 實測):連結狀態不渲 `<input>`,`getInputProps` 帶的 `name` / 歸屬標記 / Esc 層 / handler 到不了 —— 連結狀態下改過的值按 Esc 不回復(表單那一層輪不到),規則 8 也找不到帶 name 的元素;從輸入狀態被表單回復成合法網址時輸入框卸載、焦點掉到對話框殼。要接上得先定它在連結狀態的欄位語意(待辦總帳 N85)。
