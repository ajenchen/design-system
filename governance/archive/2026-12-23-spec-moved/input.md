# input.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Input/input.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 頁內尋找:四家逐項對照(2026-12-22)

規則留在 `input.spec.md`「在內容裡尋找」。

| | 筆數在哪 | 有相符 | 沒有相符 | 還沒輸入 | 清除 × |
|---|---|---|---|---|---|
| Chrome | 看起來在輸入框裡的右端、上下鈕左邊([#L511-L515](https://github.com/chromium/chromium/blob/23285c64979c234d20b4cb3461f6ee0d5c8844e0/chrome/browser/ui/views/find_bar_view.cc#L511-L515)) | `1/3`([#L8-L10](https://github.com/chromium/chromium/blob/23285c64979c234d20b4cb3461f6ee0d5c8844e0/components/find_in_page_strings.grdp#L8-L10)) | `0/0`、上下鈕停用([#L702-L704](https://github.com/chromium/chromium/blob/23285c64979c234d20b4cb3461f6ee0d5c8844e0/chrome/browser/ui/views/find_bar_view.cc#L702-L704));讀屏另念「No results」([#L18-L20](https://github.com/chromium/chromium/blob/23285c64979c234d20b4cb3461f6ee0d5c8844e0/components/find_in_page_strings.grdp#L18-L20)) | 不寫([#L473-L477](https://github.com/chromium/chromium/blob/23285c64979c234d20b4cb3461f6ee0d5c8844e0/chrome/browser/ui/views/find_bar_view.cc#L473-L477)) | 沒有 |
| Google 文件(2026-12-22 在瀏覽器實測;[官方說明](https://support.google.com/docs/answer/62754?hl=en)沒寫筆數長相) | 框裡右端;上下鈕在框外 | 「1 of 1」 | 「0 of 0」、上下鈕停用 | 不寫 | 沒有 |
| VS Code | 框外、上下鈕左邊([#L1087-L1091](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/editor/contrib/find/browser/findWidget.ts#L1087-L1091)) | 「1 of 3」([#L77](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/editor/contrib/find/browser/findWidget.ts#L77)) | 「No results」([#L78](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/editor/contrib/find/browser/findWidget.ts#L78))、上下鈕停用([#L537-L539](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/editor/contrib/find/browser/findWidget.ts#L537-L539)) | 也寫「No results」([#L481](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/editor/contrib/find/browser/findWidget.ts#L481)) | 沒有 |
| Firefox | 框外([#L57](https://github.com/mozilla-firefox/firefox/blob/a05ab036b550f8363ea85944026437dd178abae0/toolkit/content/widgets/findbar.js#L57)) | 「1 of 3 matches」([#L60-L65](https://github.com/mozilla-firefox/firefox/blob/a05ab036b550f8363ea85944026437dd178abae0/toolkit/locales/en-US/toolkit/main-window/findbar.ftl#L60-L65)) | 「Phrase not found」([#L38](https://github.com/mozilla-firefox/firefox/blob/a05ab036b550f8363ea85944026437dd178abae0/toolkit/locales/en-US/toolkit/main-window/findbar.ftl#L38)) | 不寫([#L1325-L1328](https://github.com/mozilla-firefox/firefox/blob/a05ab036b550f8363ea85944026437dd178abae0/toolkit/content/widgets/findbar.js#L1325-L1328))、上下鈕停用([#L1370](https://github.com/mozilla-firefox/firefox/blob/a05ab036b550f8363ea85944026437dd178abae0/toolkit/content/widgets/findbar.js#L1370)) | 沒有 |

## 字數上限與計數:三個參數改寫前的整段與出處

規則留在 `input.spec.md`「字數上限與計數」。

- `maxLength`(原生 HTML 屬性)= 上限:預設交給 `<input>`,打到上限擋住不能再打。
- `allowOverLimit?: boolean`(預設 `false`;2026-12-01 BL-139 乙)= 可以超打:`maxLength` 不交給 `<input>`,貼上的字整段進來,字數超過時計數當下變錯誤色,離開欄位(或送出)時紅框 + 「超過上限 N 字」,使用者自己刪到上限以內。
- `showCount?: boolean`(預設 `false`)= 顯示字數:有上限「12 / 100」、沒有上限「12」。在 Field 裡畫在說明那一行的右端、沒有說明時那一行只有計數;不在 Field 裡時畫在框下一行的右端;純顯示(`mode="view"`)不畫。
- 位置、長相、超過上限(含可以超打與外部給的值本來就超過)、數法、讀屏的規則只住 `packages/design-system/src/components/Field/field-controls.spec.md`「字數計數」(本段不重述)。出處:user 2026-11-26 第五輪決策卡 C7 點選「A:放在說明那一行的右端(「12 / 100」);沒有說明時那一行只有計數」(選項是 AI 擬的);`showCount` 這個名字與預設關、上限用原生 `maxLength`【AI 推導 2026-11-26,依據見 field-controls.spec.md 同段;名字同 DS 既有的 `show*` 開關 `showTime` / `showSeconds`】。

## `bare` variant 退役的盤點(2026-07-09)

規則留在 `input.spec.md`「Variant(visual chrome,正交於 mode)」。

> **`bare` variant 退役(2026-07-09,user 拍板)**:原「透明外殼、hover/focus 才顯 border」variant,宣稱用途 = toolbar inline editing,但全 repo(DS + apps + stories)**零真實 JSX 消費者**——FileViewer zoom 實為 `<Input size="sm" autoWidth>`(default variant),非 bare(2026-11-15 起寫 `width="hug"`);唯一出現處是一個 ❌ 反例 story + 過時註解。toolbar 小輸入用 `default`(對齊「邊框給互動元素、輸入框就該有邊框」原則),cell-as-input 用 `naked` → `bare` 純冗餘,移除。Benchmark:[Ant Input](https://github.com/ant-design/ant-design/blob/master/components/input/index.en-US.md) 有 `variant="borderless"`(概念合法),但 [Material M3](https://github.com/material-components/material-web/blob/main/docs/components/text-field.md) 只有 filled/outlined、無無邊框變體;我們無真實消費場景 → 不留純預留 variant。詳 `field-types.ts` FieldVariant note。

## 點外框 = 點輸入處:為什麼是 bug 不是新規則(2026-09-26)

規則留在 `input.spec.md`「點外框 = 點輸入處」。

- **為什麼是 bug 不是新規則**:規則早就寫在 `packages/design-system/src/components/Field/field-controls.spec.md`「點擊與游標原則」——「讓點擊穿透到底層的 input/select,確保使用者點擊 Field 內任何位置都能 focus/activate」、游標「input → `cursor-text`」。缺的是外框自己的內距與邊框:底下沒有 input 可以穿透,指到時外框變色(`hover:border-border-hover`),點下去卻不聚焦 —— 正是 `packages/design-system/ds-canonical/references/hit-area-canonical.md` 要防的「看到亮起來卻點不到」。同家族 Select / Combobox / TimePicker / PeoplePicker / Textarea 的外框本身就是點擊目標,本來就沒有這個缺口。

## `autoWidth` 改名的經過(2026-11-15)

規則留在 `input.spec.md`「寬度」。

**改名紀錄**(2026-11-15;user 2026-11-11 回覆「尺寸:甲」,甲 = 決策頁選項原文,AI 擬、user 選:「寬度一律叫 width,可以填 "fill"(撐滿)、"hug"(跟內容)或數字;……輸入框、下拉需要固定寬時也用 width 填數字。舊名字保留一個版本,畫面不變。」):
原本的 `autoWidth` 就是 `width="hug"`(同一組 class)。「舊名字保留一個版本」那一句已被 user 2026-11-15 原話「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分」取代(0.x 相容政策 = `packages/design-system/ds-canonical/references/props-naming.md`「相容政策」):`autoWidth` 已移除、不留舊名。
同時拿掉型別上的 HTML 原生 `width` / `height`:`<input type="text">` 的這兩個屬性沒有作用,留著會讓型別過、畫面毫無反應(經過見 `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。
