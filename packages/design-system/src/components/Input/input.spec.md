---
component: Input
family: 4
variants:
  default: { when: "Field wrapper 完整 chrome(bg-surface + border + hover/focus 回饋)— 表單 / Field 內嵌" }
sizes:
  sm: { when: "field-height 28、icon 16、text-body" }
  md: { when: "default 一般表單(field-height 32、icon 16)" }   # ★ default
  lg: { when: "大字級(field-height 36、icon 20、text-body-lg);不以觸控當理由(hit-area-canonical「本 DS 不採納觸控尺寸建議」)" }
traits:
  - hasInteractiveStates
  - isInputLike
benchmark:
  - Ant Design Input: github.com/ant-design/ant-design/tree/master/components/input
  - MUI TextField: github.com/mui/material-ui/tree/master/packages/mui-material/src/TextField
  - Polaris TextField: github.com/Shopify/polaris/tree/main/polaris-react/src/components/TextField
  - Carbon TextInput: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/TextInput
---


# Input 設計原則

## 定位

Input 是**純文字**的輸入與顯示元件。格式化邏輯為 identity（value → value）——使用者打什麼就存什麼、顯示什麼。

共用規則見 `../Field/field-controls.spec.md`。本文件只記錄 Input 特有的原則。

**Layout Family**：本元件是 `components/Field/field-controls.spec.md` 所擁有的 **Family 4（Field control layout）** 消費者,結構見該檔。

---

## 何時用

- **純文字資料**：姓名、標題、搜尋字串、slug、ID、隨意 label
- **email / password** 等特殊但仍屬「文字」的資料（搭配對應的 `type` + 適合的 `startIcon`）；網址只是貼一次、之後不需要點開（例：行事曆訂閱網址）才用 `type="url"`
- **格式化邏輯是 identity** 的場景——value → value，不需要千分位、不需要 locale、不需要 picker
- **單行** 輸入（多行用 Textarea）

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 數字 / 金額 / 百分比 | `NumberInput` | 需要千分位、prefix/suffix、locale、precision |
| 日期 / 日期時間 | `DatePicker` | 需要月曆選取與日期格式顯示 |
| 要儲存、之後會點開的網址 | `LinkInput` | 自動驗證網址，非編輯時是可點的連結 |
| 多行文字（description、note、備註）| `Textarea` | Input 是單行 |
| 密碼且需複雜性檢查 | `Input` + 外掛驗證 | Input 本身只負責輸入，驗證是 form 層 |

---

## startIcon 的使用場景

startIcon 用於輔助使用者理解「這個 input 是做什麼的」，不是描述 value 的類型。

| 適合 | 範例 |
|------|------|
| 搜尋 | `Search` |
| Email | `Mail` |
| 密碼 | `Lock` |
| URL | `Globe` |

startIcon 不隨 value 變化——它描述的是 input 的用途，不是 value 的狀態。

**`startContent`(自訂前置節點,0.1.0-beta.160)**:LucideIcon 表達不了、或描述「這一筆是什麼」的前置節點(例:表格標題格裡工作項的類型圖示,`../DataTable/data-table.spec.md`「可開啟的文字欄」的「前置節點」)。畫在與 `startIcon` 同一格(`ItemPrefix`:跟第一行字置中、不縮、與值之間 8),在外框裡、值的前面;**只在顯示狀態畫**(檢視 / 唯讀 / 停用),編輯(打字狀態)不畫 —— 框裡是正在改的完整值、不是值的顯示(同 `../LinkInput/link-input.spec.md`「值的前綴圖示」打字狀態那一句;閘 `scripts/tools/link-input-url-display-invariant.mjs` 打字狀態那一組)。名字與語意同 MenuItem / SelectMenuOption / DropdownMenu / CommandItem 的 `startContent`(`../Menu/menu-item.spec.md`「startIcon vs avatar vs startContent」);節點自帶顏色與尺寸(尺寸對齊 `ICON_SIZE[size]`),停用時外層帶 `text-fg-disabled` 給沒自帶顏色的部分繼承(同 Select 的值前綴);它代表內容時照「icon 代表內容 → 與字同色」(`../Field/field-controls.spec.md`「Icon 色彩原則」)。與 `startIcon` 二選一,兩個都傳時畫 `startIcon`。

---

## endAction 的常見模式

使用宣告式 API（`InlineActionConfig`，一顆或陣列），Field 自動根據 size 渲染：

```tsx
// 顯示/隱藏密碼
<Input
  endAction={{ icon: showPwd ? EyeOff : Eye, label: showPwd ? '隱藏密碼' : '顯示密碼', onClick: () => setShowPwd(!showPwd) }}
/>

// 清除內容（有值時才顯示）
<Input
  endAction={query ? { icon: X, label: '清除搜尋', onClick: () => setQuery('') } : undefined}
/>

// 存取權杖：顯示 / 隱藏 + 複製（陣列，順序 = 畫面左到右；還沒產生時複製那顆停用）
<Input
  type={shown ? 'text' : 'password'}
  endAction={[
    { icon: shown ? EyeOff : Eye, label: shown ? '隱藏權杖' : '顯示權杖', onClick: () => setShown(!shown) },
    { icon: Copy, label: '複製權杖', onClick: copyToken, disabled: !token },
  ]}
/>
```

| 模式 | Icon | 行為 |
|------|------|------|
| 顯示/隱藏密碼 | `Eye` / `EyeOff` | toggle `type="password"` ↔ `type="text"` |
| 清除內容 | `X` | 清空 value，有值時出現、清空後消失 |
| 顯示 / 隱藏 + 複製 | `Eye` / `EyeOff`、`Copy` | 兩顆並排；沒有值可複製時複製那顆 `disabled`（單顆停用的寫法見 `../../patterns/element-anatomy/inline-action.spec.md`「一顆或多顆、單顆停用」） |

清除按鈕消失後不佔位——input 自然擴展。多顆時每一顆與清除 × 同一套（尺寸、右緣距離、色、滑過、焦點框、提示），顆與顆之間 `gap-2`；**不要改用 `endSlot` + `Button`**（長相不同一套，`../../patterns/element-anatomy/inline-action.spec.md`「Same-row consistency rule」）。`endSlot` 只留給宣告式表達不出的（例：框內小鈕當選單觸發、框內還要寫筆數，見下方「在內容裡尋找」），裡面用公開的 `ItemInlineActionButton` / `ItemInlineAction`、不傳 `size`（同檔「Escape hatch」規則）。

endAction(host 內嵌 inline action)vs 獨立 `<Button iconOnly>` 的分界詳 `../../patterns/element-anatomy/inline-action.spec.md`「Inline Action vs Button iconOnly」predicate。

---

## 在內容裡尋找

在一份內容裡找字、一筆一筆跳過去的那一欄(頁內尋找)。**這一欄的長相只住本段**,其他地方只指過來。篩選清單的搜尋框不算:結果直接列在下面,沒有「目前第幾筆」。

| 狀態 | 框內右側(左到右) | 讀屏念的整句 |
|---|---|---|
| 有相符 | `1/3`、上一筆、下一筆 | 「第 1 筆，共 3 筆」 |
| 沒有相符 | `0/0`、上一筆與下一筆都停用 | 「找不到符合「招聘」的內容」 |
| 還沒輸入 | 不寫筆數、上一筆與下一筆都停用 | 不念 |

- **筆數**:放在框裡、上一筆的左邊,寫「目前/總數」,框外不再寫一行。`text-fg-secondary` + `tabular-nums`(同 `../Field/field-controls.spec.md`「字數計數」),字級不另寫、跟輸入的字一樣,間距就是外框的 `gap-2`。
- **放不下時**輸入的字先讓:筆數加 `shrink-0 whitespace-nowrap`,跟兩顆鈕一起保持完整。
- **看的字與念的字分開**:筆數 `aria-hidden`;旁邊放一個一直掛著、只換字的 `role="status"` + `aria-live="polite"` + `sr-only` 念整句,不念兩次。找不到時句子帶搜尋詞(`../Empty/empty.spec.md`「A11y 預設」)。
- **先不放清除 ×**。別的欄位照常用上方「清除內容」模式。
- **用 `endSlot`**:筆數不是按鈕,`endAction` 表達不出;兩顆鈕用公開的 `ItemInlineAction`,不傳 `size`(`../../patterns/element-anatomy/inline-action.spec.md`「Escape hatch」)。整段寫法與操作看展示「尾端操作」(`input.stories.tsx`)。
- 內容裡相符的字的底色 → `../../tokens/color/color.spec.md`「Highlight — 文字反白與搜尋配對」。

**出處**:筆數放框裡、寫 `1/3`、沒有相符寫 `0/0`、先不放清除 = user 2026-12-22 看圖後同意,verbatim「0/0和箭頭inline action也是距離8px就照你建議」;實量 `1/3`、`0/0` 兩種狀態到上一筆箭頭都是 8px。做法是 Google 文件的位置(筆數在框裡;2026-12-22 在瀏覽器實測,[官方說明](https://support.google.com/docs/answer/62754?hl=en)沒寫筆數長相)加 Chrome 的寫法(`1/3`、`0/0`)。其餘【AI 推導 2026-12-22】:還沒輸入時不寫筆數,因為 Chrome、Google 文件、Firefox 三家空白時都不寫;上一筆 / 下一筆照舊留在框內。

| | 筆數在哪 | 有相符 | 沒有相符 | 還沒輸入 | 清除 × |
|---|---|---|---|---|---|
| Chrome | 看起來在輸入框裡的右端、上下鈕左邊([#L511-L515](https://github.com/chromium/chromium/blob/23285c64979c234d20b4cb3461f6ee0d5c8844e0/chrome/browser/ui/views/find_bar_view.cc#L511-L515)) | `1/3`([#L8-L10](https://github.com/chromium/chromium/blob/23285c64979c234d20b4cb3461f6ee0d5c8844e0/components/find_in_page_strings.grdp#L8-L10)) | `0/0`、上下鈕停用([#L702-L704](https://github.com/chromium/chromium/blob/23285c64979c234d20b4cb3461f6ee0d5c8844e0/chrome/browser/ui/views/find_bar_view.cc#L702-L704));讀屏另念「No results」([#L18-L20](https://github.com/chromium/chromium/blob/23285c64979c234d20b4cb3461f6ee0d5c8844e0/components/find_in_page_strings.grdp#L18-L20)) | 不寫([#L473-L477](https://github.com/chromium/chromium/blob/23285c64979c234d20b4cb3461f6ee0d5c8844e0/chrome/browser/ui/views/find_bar_view.cc#L473-L477)) | 沒有 |
| Google 文件(2026-12-22 在瀏覽器實測;[官方說明](https://support.google.com/docs/answer/62754?hl=en)沒寫筆數長相) | 框裡右端;上下鈕在框外 | 「1 of 1」 | 「0 of 0」、上下鈕停用 | 不寫 | 沒有 |
| VS Code | 框外、上下鈕左邊([#L1087-L1091](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/editor/contrib/find/browser/findWidget.ts#L1087-L1091)) | 「1 of 3」([#L77](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/editor/contrib/find/browser/findWidget.ts#L77)) | 「No results」([#L78](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/editor/contrib/find/browser/findWidget.ts#L78))、上下鈕停用([#L537-L539](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/editor/contrib/find/browser/findWidget.ts#L537-L539)) | 也寫「No results」([#L481](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/editor/contrib/find/browser/findWidget.ts#L481)) | 沒有 |
| Firefox | 框外([#L57](https://github.com/mozilla-firefox/firefox/blob/a05ab036b550f8363ea85944026437dd178abae0/toolkit/content/widgets/findbar.js#L57)) | 「1 of 3 matches」([#L60-L65](https://github.com/mozilla-firefox/firefox/blob/a05ab036b550f8363ea85944026437dd178abae0/toolkit/locales/en-US/toolkit/main-window/findbar.ftl#L60-L65)) | 「Phrase not found」([#L38](https://github.com/mozilla-firefox/firefox/blob/a05ab036b550f8363ea85944026437dd178abae0/toolkit/locales/en-US/toolkit/main-window/findbar.ftl#L38)) | 不寫([#L1325-L1328](https://github.com/mozilla-firefox/firefox/blob/a05ab036b550f8363ea85944026437dd178abae0/toolkit/content/widgets/findbar.js#L1325-L1328))、上下鈕停用([#L1370](https://github.com/mozilla-firefox/firefox/blob/a05ab036b550f8363ea85944026437dd178abae0/toolkit/content/widgets/findbar.js#L1370)) | 沒有 |

---

## View

`<Input mode="view">` 是 identity 顯示：
- 有值：原樣輸出
- null / undefined / 空字串：半形 `-`（hyphen），`text-foreground`（view/readonly 供檢視值同色;disabled → fg-disabled）

純顯示、唯讀、停用的值放不下時單行截斷，滑過看全文（`../Tooltip/tooltip.spec.md`「何時用」；怎麼量住 `../../patterns/element-anatomy/truncated-text.spec.md`「消費者變異點」）。可編輯時不出提示：點進去就能捲著看。密碼例外，見「密碼不外露」。

---

## Loading

`loading?: boolean`(Field SSOT,詳 `Field/field-controls.spec.md`「Loading state」段):語意 = **這個值**在讀取 / 驗證 / 儲存(2026-09-09 user 拍板收窄;不是「建議清單在抓」—— 那是 Select / Combobox 的 `optionsLoading`,Input 沒有選項清單所以沒有)。右側 endAction 自動顯 `<CircularProgress/>` + `aria-busy="true"`;input 維持可編輯(Ant Input.Search 同款:loading 只交給搜尋鈕,輸入框的 disabled 不受 loading 影響,https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/input/Search.tsx#L208-L212)。

## 字數上限與計數(`maxLength` / `showCount`;2026-11-26)

- `maxLength`(原生 HTML 屬性)= 上限:預設交給 `<input>`,打到上限擋住不能再打。
- `allowOverLimit?: boolean`(預設 `false`;2026-12-01 BL-139 乙)= 可以超打:`maxLength` 不交給 `<input>`,貼上的字整段進來,字數超過時計數當下變錯誤色,離開欄位(或送出)時紅框 + 「超過上限 N 字」,使用者自己刪到上限以內。
- `showCount?: boolean`(預設 `false`)= 顯示字數:有上限「12 / 100」、沒有上限「12」。在 Field 裡畫在說明那一行的右端、沒有說明時那一行只有計數;不在 Field 裡時畫在框下一行的右端;純顯示(`mode="view"`)不畫。
- 位置、長相、超過上限(含可以超打與外部給的值本來就超過)、數法、讀屏的規則只住 `../Field/field-controls.spec.md`「字數計數」(本段不重述)。出處:user 2026-11-26 第五輪決策卡 C7 點選「A:放在說明那一行的右端(「12 / 100」);沒有說明時那一行只有計數」(選項是 AI 擬的);`showCount` 這個名字與預設關、上限用原生 `maxLength`【AI 推導 2026-11-26,依據見 field-controls.spec.md 同段;名字同 DS 既有的 `show*` 開關 `showTime` / `showSeconds`】。

## 禁止事項

- ❌ startIcon 不可隨 value 變化——它描述用途，不是狀態
- ❌ 不可用 Input 顯示需要格式化的資料（數字、日期、貨幣）——用對應的 Field 元件

---

## 邊界案例

- **Disabled**:`disabled` prop 由 Field SSOT own(`Field/field-controls.spec.md`「Mode — 表單三態」)。視覺 token:wrapper bg → `bg-disabled`(neutral-2)、text → `text-fg-disabled`(neutral-6,M24 state>emphasis canonical)、startIcon → `text-fg-disabled`、endAction 不渲染(僅 edit mode 渲染)、cursor → `cursor-not-allowed`、無邊框、無 hover/focus ring。`readOnly` 與 `disabled` 視覺分離:readOnly 維持 default text color(可選取複製)、disabled 全面弱化(不可選)。
- **Loading**:已 codify(見「Loading」段)。`loading=true`(這個值在處理)時 endAction slot 自動切 `<CircularProgress/>`,input 仍可編輯(Ant Search 派 idiom)([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/input/Search.tsx#L208-L212)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/input/Search.tsx#L286-L292))。
- **Empty(no value)**:placeholder 走 `text-fg-muted`(neutral-7);停用又沒有值時畫半形 `-` + `text-fg-disabled`,欄位寫了提示字也不畫(`../Field/field-controls.spec.md`「null / undefined 值」)。
- **Dark mode**:走 semantic token 自動 adapt,無 per-component override。
- **Density**:`size` 由 Field SSOT(sm/md/lg)決定 height + padding;Input 不獨立 own density。

---

## Mode / Validation / a11y

詳見 `../Field/field-controls.spec.md`(Mode / Validation)+ `../Field/form-validation.spec.md`(驗證時機)。

---

## Variant(visual chrome,正交於 mode)

Input 有**一個公開** visual chrome variant `default`(+ 一個 `@internal` 的 `naked`),**獨立於 mode**(mode 是 state,variant 是 chrome look):

| Variant | 原則 | 適用場景 | 世界級對照 |
|---------|------|---------|-----------|
| `'default'`(預設) | 完整 field chrome(背景 + 常態 border + hover/focus 回饋)——明確邀請輸入 | 表單 / Field 內嵌 / 標準 edit UI / toolbar 內小尺寸輸入(如 FileViewer zoom,搭 `size="sm" width="hug"`) | [Material Input](https://github.com/material-components/material-web/blob/main/docs/components/text-field.md) / [Ant Input](https://github.com/ant-design/ant-design/blob/master/components/input/index.en-US.md) default |

**透傳**:在 `<Field variant="default">` 內自動繼承 context variant,per-prop override(code:`useResolvedFieldVariant`)。

> **內部 variant `naked`(@internal,非公開)**：`FieldVariant` 型別含第二值 `'naked'`,但**不是公開 Input variant**——單獨使用無視覺邊界,**不可 standalone**。naked = 剝除 chrome(無 padding / bg / rounded),但 **edit 態仍由自身 border-based state machine 渲染 border + focus 藍框**（field-wrapper.tsx edit×naked compound = cell-as-input state machine;非「完全無 border」、亦非「host cell 自管」）；正被 `FieldSurfaceContext='table-cell'` 取代。consumer 只用 `default`。對齊 public-vs-internal canonical（`ui-development.md`：能直接被使用且用在合理地方才公開）。

> **`bare` variant 退役(2026-07-09,user 拍板)**:原「透明外殼、hover/focus 才顯 border」variant,宣稱用途 = toolbar inline editing,但全 repo(DS + apps + stories)**零真實 JSX 消費者**——FileViewer zoom 實為 `<Input size="sm" autoWidth>`(default variant),非 bare(2026-11-15 起寫 `width="hug"`);唯一出現處是一個 ❌ 反例 story + 過時註解。toolbar 小輸入用 `default`(對齊「邊框給互動元素、輸入框就該有邊框」原則),cell-as-input 用 `naked` → `bare` 純冗餘,移除。Benchmark:[Ant Input](https://github.com/ant-design/ant-design/blob/master/components/input/index.en-US.md) 有 `variant="borderless"`(概念合法),但 [Material M3](https://github.com/material-components/material-web/blob/main/docs/components/text-field.md) 只有 filled/outlined、無無邊框變體;我們無真實消費場景 → 不留純預留 variant。詳 `field-types.ts` FieldVariant note。

---

## 點外框 = 點輸入處(2026-09-26,待辦總帳 N53③)

`default` 外框「明確邀請輸入」(上表),所以**外框裡任何不是按鈕 / 連結的地方,點下去都聚焦輸入處**:外框內距(N53 實測左 13px、上 5.5px,含 1px 邊框)、1px 邊框本身、前置 `startIcon`。`endAction` / `endSlot` 的按鈕照它自己的行為走,不搶焦點。外框用文字游標(`cursor-text`);停用時不掛(停用自有 `cursor-not-allowed`)。

- **為什麼是 bug 不是新規則**:規則早就寫在 `../Field/field-controls.spec.md`「點擊與游標原則」——「讓點擊穿透到底層的 input/select,確保使用者點擊 Field 內任何位置都能 focus/activate」、游標「input → `cursor-text`」。缺的是外框自己的內距與邊框:底下沒有 input 可以穿透,指到時外框變色(`hover:border-border-hover`),點下去卻不聚焦 —— 正是 `../../../ds-canonical/references/hit-area-canonical.md` 要防的「看到亮起來卻點不到」。同家族 Select / Combobox / TimePicker / PeoplePicker / Textarea 的外框本身就是點擊目標,本來就沒有這個缺口。
- **實作只有一份**:`../Field/field-wrapper.tsx` 的 `focusFieldInputFromChrome`(外框 `onMouseDown`)+ `FIELD_TEXT_ENTRY_CURSOR`。所有「外框包著一個 `<input>`」的可打字控件(Input、NumberInput、LinkInput 編輯態)消費同一支,不各寫一份。用 mousedown 而不是 click:click 之前焦點會先離開輸入處(blur → focus 閃一下、`onBlur` 驗證誤觸)。插入點落在點的那一側:點在輸入處右邊放最後、左邊放最前。
- **畫面**:外框顏色、焦點框都不變(聚焦後的藍框與直接點輸入處相同);只有游標與點擊結果改變。
- **世界級對照**:[MUI InputBase `InputBase.js#L478-L481`](https://github.com/mui/material-ui/blob/v9.4.0/packages/mui-material/src/InputBase/InputBase.js#L478-L481)(點根元素 → `inputRef.current.focus()`)、根元素 [`cursor: 'text'`(#L105)](https://github.com/mui/material-ui/blob/v9.4.0/packages/mui-material/src/InputBase/InputBase.js#L105);[Primer `TextInput.tsx#L150-L154`](https://github.com/primer/react/blob/%40primer/react%4038.40.0/packages/react/src/TextInput/TextInput.tsx#L150-L154)(外框 `onClick={focusInput}`,[#L217](https://github.com/primer/react/blob/%40primer/react%4038.40.0/packages/react/src/TextInput/TextInput.tsx#L217));[rc-input(Ant Design)`BaseInput.tsx#L48-L51`](https://github.com/react-component/input/blob/v1.8.0/src/BaseInput.tsx#L48-L51)(容器內任何點擊 → `triggerFocus`)。

---

## 寬度(`width`;Auto-width AR46,2026-04-21)

`width` prop(與 Select / Combobox / DatePicker 同一個寬度軸,`../Field/field-controls.spec.md`「寬度軸(width: fill / hug)」):

| 屬性 | 行為 |
|------|------|
| `width="fill"`(預設)| 走 Field canonical(w-full 或 Field wrapper 規則),寬度固定、跟欄位對齊 |
| `width="hug"` | 跟內容寬:寬度自動等於「內容寬(value / placeholder)+ startIcon + endAction + padding」,基於 CSS `field-sizing: content`(Chrome 123+ / Safari 17.4+)。wrapper 改 `inline-flex w-auto`;input 改 `field-sizing:content w-auto min-w-0`,寬度隨 value 文字變化 |
| `width={數字}` | 固定寬(px;`max-w-full`,窄容器裡不超出容器)—— 篩選列條件欄、國碼下拉這類不可壓縮、「要固定寬」的那一格(與 `../Field/field-controls.spec.md`「寬度軸」數字那一列同一組例子),不再寫 `className="!w-[…]"` |

**搜尋框用哪一種寬度**(各用在什麼情況;值不在本檔重述):
- 資料工具列(左搜尋 / 右操作,例:表格上方)的搜尋框 → **不用** `width={數字}`:照 `../../patterns/action-bar/action-bar.spec.md` 七「搜尋框」—— 外層撐開(`flex-1`)+ 下限 + 上限,空間不夠時搜尋框先縮。視窗(Dialog / Sheet)裡「搜尋 + 表格」上方若同樣是左搜尋 / 右操作那一列,套同一條,不另立規則。
- 浮層或面板頂端單獨一顆、整列只有它的搜尋框 → 預設 `fill`(例:DataTable 欄位顯示面板 `../DataTable/data-table-column-visibility-panel.tsx` 的「搜尋欄位…」)。

**改名紀錄**(2026-11-15;user 2026-11-11 回覆「尺寸:甲」,甲 = 決策頁選項原文,AI 擬、user 選:「寬度一律叫 width,可以填 "fill"(撐滿)、"hug"(跟內容)或數字;……輸入框、下拉需要固定寬時也用 width 填數字。舊名字保留一個版本,畫面不變。」):
原本的 `autoWidth` 就是 `width="hug"`(同一組 class)。「舊名字保留一個版本」那一句已被 user 2026-11-15 原話「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分」取代(0.x 相容政策 = `../../../ds-canonical/references/props-naming.md`「相容政策」):`autoWidth` 已移除、不留舊名。
同時拿掉型別上的 HTML 原生 `width` / `height`:`<input type="text">` 的這兩個屬性沒有作用,留著會讓型別過、畫面毫無反應(經過見 `../../../ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

**使用情境**:
- **Inline edit**:FileViewer `ZoomInput`(輸入「100%」縮到三位數寬)、工具列上的數值輸入、設定清單裡每列右側的小輸入框
- **Tag / Chip rename**:選中 chip 進入 inline edit,寬度跟 chip 內容保持視覺一致

**邊界(內容超寬)**:寬度上限 = 父容器可用寬(wrapper `inline-flex w-auto` shrink-to-fit);超過後 input 不再增寬,溢出文字走原生水平捲動。不支援 `field-sizing` 的瀏覽器退化 `w-auto`(fallback 細節見 tsx jsDoc)。

**禁止**:
- ❌ **表單 Field 內**——Field 欄位必須遵守共享欄寬；內容驅動寬度會破壞 grid alignment contract
- ❌ **放在主表單欄位區**——主表單需要穩定的 column sizing；`width="hug"` 只適用 toolbar / page-body inline 場景，使用 `variant="default"`（`bare` 已退役）

Auto-size 只服務 inline editing：view 與 edit 共用內容寬度，避免進入編輯態時欄位突然撐滿整列。

---

## 相關

- `../NumberInput/number-input.spec.md` — 數值資料
- `../DatePicker/date-picker.spec.md` — 日期
- `../LinkInput/link-input.spec.md` — 要儲存、之後會點開的網址
- `../Textarea/textarea.spec.md` — 多行文字
- `../Field/field-controls.spec.md` — Field Control 共用規則（mode / size / endAction / error）

## A11y 預設

**ARIA / Pattern**:native `<input>` element 預設 a11y。Label 關聯走原生 `<label htmlFor={fieldCtx.id}>` ↔ input `id`(FieldLabel 提供,非 `aria-labelledby`;同一個 Field 的第二個以後才改接 `aria-labelledby`,`../Field/field.spec.md`「一個 Field 放一組控件」)。Input 自身在 `<input>` 上設 `aria-invalid`(error 時)/ `aria-required` / `aria-describedby`(說明、字數計數與超過上限那行)/ `aria-errormessage`(error 時指向 errorId)。

**Keyboard 行為**:

- Tab — focus
- 字母鍵 — 輸入
- 一般文字編輯鍵(方向鍵 / Backspace / Delete / 全選)由瀏覽器原生提供
- **密碼不外露**(2026-12-22,AI 推導):`type="password"` 的值不出「滑過看全文」的提示,純顯示固定畫八個點、不照字數;要看明文由產品切 `type`。原生密碼欄本來就遮住,提示或純顯示把它印出來等於洩漏
- `endAction` 按下後那顆消失(例:有值才顯示的「清除搜尋」)— 焦點回輸入框,不掉到 `body`(`../../../ds-canonical/references/keyboard-model-canonical.md`「焦點不可因 DOM unmount 掉到 `body`」;實作 `../Field/field-end-actions.tsx`)。按鈕還在(含只換名字的「顯示密碼 ↔ 隱藏密碼」)、或使用端已把焦點移走就不動

**Focus**:原生 input outline 已關閉（`outline-none`）；focus 視覺提示由 Field wrapper 的 `focus-within:!border-primary` 提供。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `date-picker.spec.md`
- `field-controls.spec.md`
- `form-validation.spec.md`
- `inline-action.spec.md`
- `inline-edit.spec.md`
- `link-input.spec.md`
- `number-input.spec.md`
- `select-menu.spec.md`
- `textarea.spec.md`
- `time-picker.spec.md`
