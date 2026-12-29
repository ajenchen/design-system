---
component: Select
family: 4
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isInputLike
benchmark:
  - Radix Select primitive: github.com/radix-ui/primitives/tree/main/packages/react/select
  - Ant Design Select: github.com/ant-design/ant-design/tree/master/components/select
  - MUI Select: github.com/mui/material-ui/tree/master/packages/mui-material/src/Select
  - Polaris Select: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Select
---

# Select 設計原則

## 定位

> 寬度軸:`width="fill|hug"`(default fill;hug = 依內容收縮)— 什麼時候用哪個、SSOT → `Field/field-controls.spec.md`「寬度軸(width: fill / hug)」。

Select 是**單選下拉的表單 control**——從 3+ 選項中挑恰好一個，選項收在 dropdown 內展開。自建 combobox(`role="combobox"` + Radix Popover + Command 渲染 SelectMenu),手機與桌機同一條,見下方「單一路徑（不分裝置）」。

共用規則見 `field-controls.spec.md`。本文件只記錄 Select 特有的原則。

**Layout Family**：本元件是 `components/Field/field-controls.spec.md` 所擁有的 **Family 4（Field control layout）** 消費者。結構繼承其 `fieldWrapperStyles + [startIcon?] [<editable>] [endAction?]` 規格,視覺對齊 Family 1（Menu item）讓 SelectMenu trigger + options 連續一致。

## 單一路徑（不分裝置）

Select **只有一條實作**,觸控裝置看到的跟桌機一樣:同一個觸發欄位、同一套 SelectMenu 浮層(搜尋、選項的頭像 / 描述 / 分組都在),不換成手機系統的原生下拉。規則與 user 原話的唯一住所 = `../Combobox/combobox.spec.md`「單一路徑（不分裝置）」;user 2026-12-22 對「Select 在手機上要不要留原生下拉」回:「我們當初不是有規範過不在意手機嗎？手機就是直接沿用桌機的 ui/ux？為何還要問我？」。

閘:`scripts/gates/browser/combobox-single-path-invariant.mjs`(觸控模擬下同時量 Combobox 與 Select)。

### 原生表單參與(hidden input mirror,2026-07-13 D2;`.claude/logs/D2-decision.txt` 記為 user 拍板、沒有原話 —— 2026-12-19 改標 AI 推導,BL-269)

`name` / `required` / `form` 在型別 allowlist 內(`SelectProps` 以 `Pick<SelectHTMLAttributes>` 顯式允收,2026-07-14 API 策展 D),靠一顆 **visually-hidden `<input>` 鏡像**生效(`aria-hidden` + `tabIndex={-1}` + opacity-0,絕對定位於 trigger 內):`value` 單向鏡射受控 state,`name` / `form` forward → 裸 `<form>` submit 收得到值;顯式 `required` prop forward → 原生 required 擋 submit。

**設計規則**:

- **型別 = allowlist,不 extends 全開**【AI 推導】:`SelectProps` 只 `Pick<>` 有實作出口的原生屬性(`id`/`className`/`style`/`name`/`form`/`required`/`disabled`/`onFocus`/`onBlur`/`onKeyDown`/`aria-label`/`aria-describedby`/`aria-errormessage` + `data-*` passthrough);沒接線的(`multiple`/`aria-labelledby`/`tabIndex` 等)不進型別,需要時先接線再加 — 完整盤點見 `select.tsx` SelectProps docblock
- **單向 projection,非第二 SSOT(M17)**:mirror 的 value 恆來自既有 canonical state(`useControllable`);唯一寫回通道是瀏覽器 autofill,且僅在 match 既有非 disabled option 時經 canonical setter 生效(MUI SelectInput 同款 guard,https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Select/SelectInput.js#L484-L495)
- **空值 = `value=''`**:無選擇時送空字串,**不** default 第一項——採 MUI 式**單一 hidden input**而非 Radix BubbleSelect 完整 `<select>` option tree(後者無空 option 時 default 第一項,radix-ui/primitives issue #3521)
- **原生 required 僅收顯式 `required` prop**(裸表單 opt-in):`<Field required>` 的 context required 續走 `aria-required` + `useFormValidation`(RHF)方法論(`form-validation.spec.md` 規則 1-9),不對既有 Field+RHF consumer 注入瀏覽器原生 bubble
- **a11y 不變**:mirror `aria-hidden` + 不入 Tab 序,semantics 仍由 `role="combobox"` trigger own;顯式 `required` prop 同步進 trigger `aria-required`
- **副作用(升級)**:`useFormValidation` 規則 8(focus-first-error 以 DOM name 定位)Select 可被定位——focus 落 mirror → trigger `focus-within` 顯示 focus 邊框,不再落入 v1 邊界 (b)「控件沒有帶 name 的元素就不移焦點」那一支

**世界級對照**:MUI Select 非原生模式同步 opacity-0 hidden input 攜 `name`/`required`(官方測試涵蓋 required 阻止提交 + FormData 值,[github.com/mui/material-ui Select.test.js](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Select/Select.test.js))/ React Spectrum [HiddenSelect](https://github.com/adobe/react-spectrum/blob/main/packages/%40react-aria/select/src/HiddenSelect.tsx) / Headless UI Listbox `name` → [hidden input kept in sync](https://headlessui.com/react/listbox#using-with-html-forms)。不選「完全不送原生表單」那一派,因為型別已承諾 `name`/`form`/`required`,收了卻不生效更危險。

---

## Controlled / Uncontrolled dual-mode(Dim 26,2026-05-21 D3 audit ship)

consumer 可選 controlled 或 uncontrolled,同 React `<input>`。**互斥規則**:`value !== undefined` 就是 controlled;同時傳 `value` + `defaultValue` 時 `value` 勝,`defaultValue` 只在第一次掛載時用。

### Controlled 模式(consumer 自管 state)

傳 `value` + `onChange`(如 `<Select value={country} onChange={setCountry}>`)。**何時用**:表單套件(react-hook-form / Formik)/ Redux / 跨元件同步 / 值來自伺服器。

### Uncontrolled 模式(Select 自管 state)

不傳 `value`(可傳 `defaultValue` 設初始值,如 `<Select defaultValue="tw" onChange={...}>`),變更時 fire `onChange` 通知 consumer(重選目前這一項不算變更,清單照收,見 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」)。**何時用**:純展示 / 一次性表單 submit / consumer 不需要 read 當前值。

### 為什麼支援 dual-mode(非 controlled-only)

原生 `<input>` / `<select>` 兩種並存,簡單場景不該強制管 state。Radix / shadcn(<https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/select.tsx#L8-L11>)、MUI(<https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Select/SelectInput.js#L187-L191>)、Ant(<https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/select/index.en-US.md#L72>)同樣兩種都收。

### 歷史

2026-05-21 前刻意只有 controlled(「內部狀態複雜易 race」);那一天 user 拍板(決策三照 AI 建議)改成兩種都支援。

### Open-pair 例外:open 軸維持 uncontrolled-only(2026-06-12 deep-audit R2 補)

初始展開與關閉通知的家族規則見 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」。

自建選單由元件協調觸發欄位與選單。開啟時，可搜尋欄位切換為輸入模式。關閉時，SelectMenu 透過 `onSearchChange('')` 通知欄位清空搜尋（`../SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」）。Enter、Space、ArrowDown 展開與 Esc 收起都必須完成這些切換，交由外層逐一回應容易遺漏。

---

## 何時用

- **表單中節省垂直空間**：create user 的 role、profile settings 的 timezone、product form 的 category
- **Toolbar / filter 的選擇**：table 上方的 category filter、sort by、狀態篩選
- **Table cell 的 inline edit**：工單式 task 的 status / priority（見下文「即時 vs on-submit」）;指派人這類選人的欄位用 `PeoplePicker`
- **選項 label 自帶語意**：國家、類別、時區——使用者看 label 就知道要選什麼，不需要額外 description
- **選項十來個、照固定順序好掃**：12 個月份、公司部門（要不要開搜尋見下「Searchable 開啟判斷」）

## 何時不用

**Select / Combobox / PeoplePicker / DropdownMenu / ContextMenu 怎麼選**【AI 推導】—— 依序答:

1. **觸發點是一個欄位、選到的值留在欄位裡?** 是 → 看第 2 題。不是(執行一個動作,或切一個馬上生效的設定)→ 看第 3 題。值什麼時候生效不影響這一題(見「即時 vs on-submit」)。
2. **放的是什麼、放幾個?**

   | 放的是 | 只能一個 | 可以多個 |
   |---|---|---|
   | 人(負責人、審核人、協作成員) | `PeoplePicker`(`value` 給單一值) | `PeoplePicker`(`value` 給陣列) |
   | 不是人 | `Select` | `Combobox` |

3. **使用者從哪裡打開?** 一顆專門開清單的鈕(`⋯`、「更多」、「新增 ▾」)→ `DropdownMenu`;要搜尋框、底部按鈕或「套用」時不是它,照 `../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」。一塊另有主要用途的內容(檔案列、卡片、分頁鈕)按右鍵 / 長按 → `ContextMenu`,同一組動作另放一個看得到的入口。

最像但答案不同的一對:建立成員表單的「角色」是欄位 → `Select`;分享名單列尾顯示目前角色的鈕,選了馬上改權限 → `DropdownMenu` 的 RadioItem(BL-451)。

**第 2 題答 Select 之後,還要再看選項長什麼樣**:

| 場景 | 改用 | 原因 |
|------|------|------|
| 2-5 個選項且選擇是「決策節點」 | `RadioGroup` | 使用者需要看到全部選項比較——見下「與 RadioGroup 的分界」 |
| 2-5 個緊湊切換（filter / view mode） | `SegmentedControl` | 更 compact，跟 Button / Input 並排不違和。詳見 `segmented-control.spec.md` |
| 2-5 個選項,要逐項讀完描述、互相比較才能選 | `RadioGroup` | Select 的選項可以帶描述、頭像、圖示,但收在清單裡要點開才看得到;攤開比較好讀。超過 5 個仍用 Select,見下「與 RadioGroup 的分界」 |
| 多選 | `Combobox`(選人用 `PeoplePicker`) | Select 永遠單選 |
| 一件事的是 / 否 | 照 `../Checkbox/checkbox.spec.md`「該用哪一個」 | 布林不需要「選一個」的心智模型 |

---

## 與 RadioGroup 的分界

兩者都能「從 N 個選項中挑一個」，在 2-5 個選項的範圍內常被誤用互換。本節只管 2-5 個:超過 5 個、或欄位的空間放不下全部選項 → Select,要逐項比較也一樣(例:7 種付款方式,手續費與入帳時間放進選項的第二行;`../RadioGroup/radio-group.spec.md`「禁止事項」)【AI 推導】。範圍內判斷**不是數量**，而是以下三個角度——**任何一個明確傾向哪邊就選哪邊**；都不明確時，問：**「使用者看一眼 label 就能下決定嗎？」** 能 → Select；不能、需要閱讀 → RadioGroup。

| 角度 | Select | RadioGroup |
|---|---|---|
| 1. Progressive disclosure 成本 | 選項收著,多一次點擊才看到。適合「label 本身就夠清楚」的場景(國家、類別、角色) | 一次全部看得到。適合「使用者需要看完所有選項才能決定」的場景(付款方式、訂閱方案、票種) |
| 2. 視覺重量 | 永遠佔一格欄位高,3 個或 300 個選項都一樣;表單要省垂直空間時選它 | 每個選項一行,總高度隨選項數增加;超過 5 個開始主導表單的視覺節奏 |
| 3. 評估深度 | 使用者已經知道要選什麼,label 只是確認 | 要仔細讀每個選項的 label 與描述(比較價格 / 權限 / 時長)才做選擇 |

### 情境對照表

| 場景 | 選哪個 | 原因 |
|------|-------|------|
| 國家 / 時區選擇 | Select + searchable | label 自帶語意、使用者記得名字、選項多(時區 > 100 個) |
| Table cell 的 status 切換 | Select | 空間受限、使用者熟悉 status 名 |
| Toolbar 的 filter(3 個選項也是) | Select / `SegmentedControl` | RadioGroup 不符 toolbar 視覺 |
| 類別（Electronics / Furniture / Food）| Select 或 RadioGroup | 看容器空間；3-4 個且在 form 中傾向 RadioGroup |
| **付款方式 / 訂閱方案 / 票種**(3 個也是) | RadioGroup | 決策節點、通常連帶手續費 / 價格 / 功能說明要比較 |
| 使用者角色（Admin / Editor / Viewer）| Select 或 RadioGroup | 新手用 RadioGroup（要解釋權限）、熟悉使用者 Select |

**本節是 Select vs RadioGroup 的 SSOT**，`radio-group.spec.md` 和 `checkbox.spec.md` 點回本節，不重複書寫。

---

## 即時 vs on-submit

Select 的值什麼時候套用,由 `onChange` 做什麼決定,不是 Select 本身的屬性。兩種都是正當用法：

| | 即時套用 | 隨表單送出 |
|---|---|---|
| `onChange` 做什麼 | 直接呼叫 mutation / API / 更新父層 | 只更新 React state,submit 才送出 |
| 能不能取消 | 沒有「取消」的概念,改了就是改了 | 有「取消」可回復 |
| 例子 | 工單的 status / priority 欄位、表格上方的篩選器、theme 設定、URL param 綁定(改值立刻 push,可以深連結) | 建立 / 編輯表單、按確認才生效的對話框、多步驟精靈 |
| 怎麼讓人分得出來 | `aria-label` 或旁邊的 label 明確告知「這個改了會立刻套用」 | `<Field>` 容器 + submit button |

---

## Searchable 開啟判斷

`searchable` 啟用後 field 變 input，打字即篩選 options。先看 label 性質,再看數量。

**開了搜尋之後,欄位本身怎麼變**:

- **打開時**:已選值讓位給搜尋輸入框 —— 還沒打字時,值以灰色提示疊在同一個位置(讀屏略過),一打字就消失,字刪光又回來(`select.tsx` `CustomSelectTriggerContent` 的 `showSelectedOverlay`)。規則住 `../PeoplePicker/people-picker.spec.md` §B「open + inline-search、選 1 人」列與 §E 提示字公式(「規則一句話」)。
- **開關前後欄寬不變**:依內容寬(`width="hug"`)的欄位,輸入框那一格的寬 = 關著時那一段值的寬與打的字取大,打的字比值寬才跟著長;有起始圖示時圖示與輸入處的間距同關著時。規則 `../Field/field-controls.spec.md`「寬度軸」;閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs` K7 兩列。
- **searchable × tag 模式的內距**(2026-09-15 記為 user 裁定,查不到原話):searchable 是單選、關閉時框裡仍是「輸入」語意,已選的 Tag 跟其他文字選項一樣貼 `--field-px`(12px),**不套** `fieldTagInsetX` 的四邊等距公式(那是非 searchable tag 模式與 Combobox 的)—— 開啟時同一個框放搜尋輸入,套了會在開關之間跳 9px(`select.tsx` `!searchable && tagPadding[size]`)。

### 主判準：label 性質

- ✅ **需要 searchable**：label 是獨特關鍵字 / 代碼 / 非自然語言，使用者**無法靠捲動快速定位**
  - 產品代碼：`SKU-4837`、`ORDER-2024-001`
  - 郵遞區號、機場代碼（TPE / NRT / JFK）
  - 使用者 ID、專案 slug、ticket number
  - 中文姓名（同姓大量集中，字母跳不動）;選人用 `PeoplePicker`,它自帶搜尋
- ❌ **不需要 searchable**：label 是流暢自然語言、品類名稱，且選項數量在捲動可輕鬆掃完的範圍
  - `Electronics`、`Furniture`、`Food`
  - `Draft` / `In progress` / `Done`
  - 12 個月份（照固定順序,捲動即可；國家、時區這種長清單要開搜尋,非搜尋模式沒有逐字定位）

### 次要啟發：選項數量

50 個以內數量只是啟發，主判準是 label 性質。門檻(幾個不開、幾個以上一定要開)住 `../SelectMenu/select-menu.spec.md`「何時開搜尋」。

### 門檻以內，為什麼還要看 label

只看數量會誤判這兩端：

- 26 個 `a` / `b` / `c` / ... 因 label 有序好掃，捲動定位心智成本低（超過 50 個仍要開）
- 5 個 `SKU-4837` / `SKU-8210` / ... 需要搜尋（使用者記不起哪個代碼對應哪個產品）

### 建立新選項（`creatable`，2026-07-18 決策11）

- `creatable` **需搭配 `searchable`**(沒有輸入處就沒有建立的入口,單獨傳無效):搜尋字串非空且無完全同名既有選項時,dropdown 底部出現 create row(`Plus` icon + `createLabel`,預設「直接使用「{query}」」),點擊觸發 `onCreate(query)`。
- `onCreate` 由 consumer 實作(通常:加進 options + 選取新值);create row 選取後跟選既有選項一樣收起,search 隨收起清空。顯隱與互動的 SSOT 住 `../SelectMenu/select-menu.spec.md`「Creatable（建立新選項）」「搜尋關鍵字何時保留、何時清空」。
- 何時用:label 是使用者自訂的自由文字集合(標籤 / 分類 / 專案名),清單非窮舉、允許擴充。何時不用:固定 enum(狀態 / 角色 / 國家)——不該讓使用者新增。

---

## 顯示模式（`display` prop）

| 模式 | 何時使用 |
|------|---------|
| `plain`（預設） | 選項語意靠文字表達（類別、國家、角色） |
| `tag` | 選項有色彩語意，顏色加速掃視（狀態：紅黃綠） |

**為什麼叫 `plain` 不叫 `text`**:`Button variant="text"` 已經是「無 chrome 文字按鈕」,同一個字兩種意思會混(2026-05-01)。

**`selectedItemRenderer` 優先於兩種顯示模式**:設定時已選值改渲 consumer renderer 輸出(status icon+text 等),且 **edit / view / readonly / disabled 4 mode 共享同一 renderer**(`field-controls.spec.md` 共享 contract (a),禁 edit-only)。renderer 輸出屬「值內容」— `mode="view"` 照常渲染(無 chrome 無 chevron);與 affordance(chevron/outline)分層見 `field.spec.md` L6。

### plain 模式

欄位前面的圖示 / 節點從哪來(只畫一個,由上往下第一個有給的):

| Icon 角色 | Prop | 語意 | 色彩 | 優先序 |
|---|---|---|---|---|
| **Indicator icon**(field-level leading hint)| `startIcon` | 提示 field 類型 / 屬性(`Mail` / `Globe` / `Lock` / `Flag`),與選中值無關 | muted(對齊 `Input.startIcon` search-icon pattern)| 設定時恆顯,優先 |
| **Value icon**(代表選中項)| `option.icon`(per-option)| 隨 selected option 變動 | fg-default(對齊 `MenuItem.startIcon` 跨元件 SSOT);選項帶 `iconClassName` 時欄位上同樣套(與選單列同色);停用時 fg-disabled 勝出(M24,同選單列的停用列)| `startIcon` unset 時 fallback;編輯 / 檢視 / 唯讀 / 停用都畫(`field-controls.spec.md` 共享 contract (a)) |
| **Value 前綴節點**(代表選中項)| `option.startContent`(per-option;例:工作項類型方塊)| 隨 selected option 變動;欄位上的值前綴 = 選中項的前綴【AI 推導】| 節點自帶;停用時外層帶 fg-disabled,給沒自帶顏色的部分繼承【AI 推導】| `startIcon` unset 且選中項沒有 `icon` 時;四個 mode 都畫(上一列同一條) |

**選顏色的選單 = 前綴色票 + 顏色名稱**(user 2026-12-22「為何顏色選單不能是文字選項前綴圖示是色票？放狀態點的選項不是也有類似設計嗎？」):選項的 `startContent` 放一顆圓色票,名稱是純文字;欄位上的已選值也是色票 + 名稱(上表「Value 前綴節點」)。
- 選的是**顏色本身**才用色票;選的是帶顏色的**分類**(狀態、類別)用 tag 模式(下節)。
- 色票大小同狀態點的選項:外框 = 圖示格、圓 = 圖示格 − 2,置中(`../Avatar/avatar.spec.md`「PresenceDot(公開零件)」)【AI 推導】。
- 色票的顏色 = 選了以後畫面上真的會出現的那一階,不另挑淡底【AI 推導】;色票不念,念的是名稱。
- 範例:Calendar「多個來源:會議、任務與公司活動」的「新增來源」→「顏色」。

### tag 模式

- 用 Tag 呈現選中值,由觸發欄位開啟 SelectMenu
- edit 模式：Tag + ChevronDown + 可選 clear(可搜尋時打開換成搜尋圖示、關上換回,2026-12-09;規則住 `../Field/field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」段)
- readonly：Tag 顯示，**ChevronDown 不顯示**（純值、不可開選單）；disabled：Tag 顯示 + **ChevronDown 保留**（類型身份 indicator，fg-disabled），不可開選單
- **放不下時**(編輯、唯讀、停用):全文由整個欄位出,跟值是文字時一樣(`../../patterns/element-anatomy/truncated-text.spec.md`「消費者變異點」);標籤自己不出、不多一個 Tab 停點。點標籤照樣開清單(游標跟外框一樣是手指),清單開著時不出【AI 推導 2026-12-28】。
- **檢視放不下時**:沒有外框,標籤用滿自己那一格就截字(「…」,滑過或用鍵盤停上去看得到全文),不超出,跟 Combobox 檢視只有一個標籤時一樣。寬由內容決定的外層(靠左的直排、`w-fit`、`max-content` 的欄)裡照樣是整個字的寬、最寬 160px;那種欄自己寫了不縮,標籤也不縮。最窄 10px(標籤自己的左右內距加框);要看得到一個中文字加「…」,那一格至少留 46px(`md`)。跟標題同排時,標題照 `../Field/field-controls.spec.md`「寬度軸」寫 `flex-1 min-w-40`;只寫 `min-w-0 truncate`、那一排又放不下時,字超過 160px 的標籤會少分到寬、讓給標題,字越長少越多(17 個字約少 37px,32 個字約 63px)【AI 推導 2026-12-27,BL-1356】。
- **選項顏色 `tagVariant`** = Tag 的 `color`,只收 `CategoricalColor` —— `'neutral'` 或 12 個類別色相(唯一住所 `../../tokens/categorical-color.ts`)。欄位上(編輯 / 唯讀 / 檢視)與選單列都從同一個取值處拿顏色(`select.tsx` `optionTagColor`);沒給或認不得的值(JS、`as` 繞過型別):欄位上是 neutral Tag、選單列是純文字。**停用的欄位例外**:標籤換成停用的底與字色,不留選項的顏色,跟 Combobox 同一份(`FIELD_DISABLED_TAG_CLASS`;理由 `../../tokens/color/color.spec.md`「兩種 disabled 策略」)。
- `tagVariant` 只有 Select 有,**不上擴到 SelectMenu primitive**(Combobox / PeoplePicker 的 Tag 不畫類別色)【AI 推導 2026-11-25】。
- 對照表看 Tag 設計規格「色彩對照表」;選項顏色有沒有轉到標籤,由量測用的 `select.anatomy.stories.tsx` `TagColorContract` 的 play 量(每列 Tag 的底色 / 字色 = 該色 token);型別放寬回 string,同檔的 `@ts-expect-error` 就編不過(`npm run typecheck:stories`)。

---

## 表單接線(`useFormValidation`,2026-10-01)

**觸發欄位 + 它的清單浮層 = 同一個欄位**:

- `onBlur`:開啟時焦點搬進浮層不算離開,驗證只在真的離開時跑一次(哪些情形算離開只住 `../Field/form-validation.spec.md`「可執行層:`useFormValidation`」v1 邊界 (a);判準 `../../lib/composite-field-focus.ts`,由 SelectMenu 掛 `onFieldBlur`)。
- `Esc`:清單開著時只關清單、值不動;關著時才輪到表單的 Esc 回復(`../../lib/overlay-escape.ts`;`ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)。
- `onKeyDown`:consumer 的先跑。

## Clearable

`clearable` 在有值時顯示 clear 按鈕(ChevronDown 左側,只在 edit 模式);可搜尋時只打了字(還沒有值)也顯示。何時出現、清什麼、清完收不收、焦點、讀屏名稱,全欄位家族一條,住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二。Select 落地成:

- **按 ×**:值與打到一半的關鍵字一起清、回到 placeholder;清單開著時**清完收起**(單選 = 選了空值,跟選完一項一樣收起);焦點回觸發欄位(欄位裡的搜尋框只在清單開著時存在),不掉到 `body`。
- **按 `Backspace`**(關鍵字空白;不可搜尋時 = 清單關著、焦點在欄位本身):清的東西同 ×、反白回第一列、讀屏念「已移除『X』」,但**清單不收** —— 打字中按 `Backspace` 就關清單太突兀【AI 推導】。**沒開 `clearable` 時 `Backspace` 不清值**:必須有值的欄位,Backspace 不能做出 × 做不到的事。規則住 `../SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard `Backspace` 列。

**何時開 clearable**：
- 「無選擇」是有效狀態（選填欄位、可清除的 filter）→ 開
- 必須有選擇（每個項目都必須有 status）→ 不開

---
---

## Loading(2026-09-09:兩件事 = user 原話「但這跟選單的內容讀取是兩件事欸」;拆成兩個字 = AI 建議、user 採納「Props改名照你建議」)

- `loading` = **這個值**在讀取 / 驗證 / 儲存:觸發欄位右側、ChevronDown 左邊轉圈 + 觸發點 `aria-busy`,選單照常可開可選。住 `../Field/field-controls.spec.md`「Loading state」。
- `optionsLoading` = **選項清單**在抓:轉給 SelectMenu,指示只在選單內,**觸發點不轉圈**。住 `../SelectMenu/select-menu.spec.md`「Loading」(為什麼拆成兩個字也在那裡)。
- `optionsError` = 選項清單抓失敗:轉給 SelectMenu,清單裡一列「選項載入失敗，請重試」,欄位不變紅。住 `../SelectMenu/select-menu-load-error.spec.md`。

**遠端搜尋**(`filterOption` / `onSearchChange` / `suggestions` / `suggestionsLabel` / `searchHintText`):原樣轉給 SelectMenu,規則與 user 原話住 `../SelectMenu/select-menu.spec.md`「遠端搜尋」「Suggestions」。Select 自己只多一件:從建議選到的值 `selectedOpt` 同時回查 `options` 與 `suggestions`。

---

## 邊界案例

- **搜尋結果空**:清單只剩一列 `emptyText`(預設「沒有選項」,可覆寫)——只在真的沒有任何可選時;遠端搜尋還沒打字是建議群組或「輸入關鍵字搜尋」提示列。SSOT `select-menu.spec.md`「Empty state」「Suggestions」
- **disabled 選項**:`option.disabled` forward 至 menu item——不可點選,鍵盤導覽自動跳過(cmdk `aria-disabled` 行為);帶 `disabledReason` 的方向鍵停得到、不能選,原因出在右側(`../SelectMenu/select-menu.spec.md`「邊界案例」)
- **大量選項**:清單在高度上限內捲動,`maxHeight`(數字 px 或字串)換掉預設、不超出可用高(`../SelectMenu/select-menu.spec.md`「清單的高度上限」);長清單開 `searchable`(見「Searchable 開啟判斷」);上千個、開得慢再加 `virtualScroll`(預設關;同檔「長清單只畫看得到的列」)
- **浮層最小寬度(`minWidth`)**:原樣轉給 SelectMenu,只能把下限往上拉(有效下限 = max(觸發欄位寬, 15rem, minWidth)),規則住 `../SelectMenu/select-menu.spec.md`「視覺 vs 語意」
- **空值**:檢視 / 唯讀 / 停用一律「-」,傳了 placeholder 也不畫(`../Field/field-controls.spec.md`「null / undefined 值」);編輯時無選擇顯 placeholder(預設「選擇…」,省略號是單一字元,同全 DS),放不下就截斷、不折行,兩種 `display` 相同(BL-1378)。預設字經 I18nProvider 換:`select.placeholder`、搜尋框提示字「搜尋…」`select.searchPlaceholder`、讀屏名稱「搜尋選項」`select.searchAriaLabel`、清除鈕「清除選取」`select.clear`
- **值不在選項裡**(選項還沒載入、或那一項已經下架):顯示那個值本身,不改選別的選項

---

## 禁止事項

- ❌ `startIcon` 不可用於 tag 模式——Tag 本身已有視覺標記，startIcon 是冗餘的
- ❌ 為觸控裝置另寫一條實作或換成原生 `<select>`（見「單一路徑（不分裝置）」）
- ❌ 讓使用者搞不清楚是即時還是 on-submit——用 label / 按鈕位置明確傳達
- ❌ 2-5 個選項時,把「決策節點」選擇塞進 Select（付款方式、訂閱方案）——使用者需要對比評估，用 RadioGroup

---

## 為何無 StateBehavior

Select 是 **Field Controls family 成員**——互動狀態(focus / invalid / disabled / readonly)完全繼承 `../Field/field-controls.spec.md` SSOT「Mode 狀態」。dropdown 開啟時的 MenuItem hover / selected 狀態由 MenuItem primitive own(`patterns/element-anatomy/item-anatomy.spec.md`)。Select 層級無自有 state 行為。重寫 StateBehavior = 複製 Field Controls + MenuItem SSOT 內容,雙邊漂移風險。

對應 anatomy story:保留 `Overview` + `Inspector` + `ColorMatrix` + `SizeMatrix` + `Accessibility`。Field-level state 見 Input `StateBehavior` + field-controls.spec.md;item-level state 見 MenuItem `ColorMatrix`。

---

## 相關

- `segmented-control.spec.md` — 2-5 個緊湊互斥切換；「何時不用」的主要去處
- `../Checkbox/checkbox.spec.md`（含 RadioGroup 設計原則）— RadioGroup 共用規則
- `combobox.spec.md` — 多選的對應元件
- `../Switch/switch.spec.md` — 布林切換
- `../Field/field-controls.spec.md` — Select 作為 Field control 時的共用規則（mode、size、endAction）
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/select.md`

## A11y 預設

**ARIA / Pattern**:

- 觸發點是容器 `<div>`,標記 `role="combobox"` + `aria-expanded` / `aria-haspopup="listbox"`,選項在浮層 listbox 裡。`aria-invalid` / `aria-required` / `aria-describedby` / `aria-errormessage` 由 Field wrapper 補。
- searchable 打開時,容器內另有一顆可打字篩選的 `<input>`,是實際聚焦的元素,帶 `aria-activedescendant` 指向反白的選項(規則 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段)。它的 accessible name 直接接在自己身上:consumer `aria-label` 優先,其次 Field label(`aria-labelledby`),兩者皆無時「搜尋選項」——與 Combobox 搜尋框 `searchAriaLabel` 同 canonical。
- 這顆 input 不寫 `tabIndex`,但它只在開啟時存在,開著按 Tab 由下方 Tab 列接管,所以不會變成第二個 Tab 停靠點。

**Keyboard 行為**:

- Tab — 聚焦到觸發點
- Enter / Space — 展開選單(searchable 模式則直接進入打字篩選)
- ↓ — 選單關閉時亦可直接展開(APG combobox「It is displayed when the Down Arrow key is pressed」,https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/combobox/combobox-pattern.html#L48)
- ↑ / ↓ — 選單展開後在選項間移動
- Tab / Shift+Tab(選單展開時,searchable 與否皆同)— 選定反白那一項 → 收起 → 焦點落到觸發點的下一個 / 上一個可 Tab 元素;在對話框 / 小面板裡只在那一層裡走、到邊緣繞回。規則與 W3C 出處住 `../../../ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」
- Esc — 關閉選單、不選定(清除值走右側 clear 按鈕,非 Esc),焦點回觸發點;按過欄位上的東西(清除 ×、再點一下搜尋框)之後按 Esc 也一樣
- 字母鍵(searchable,焦點在觸發點本身、選單關著)— 打開選單,這個字進搜尋框;輸入法第一鍵同樣(規則住 `../SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard 段)
- Backspace(clearable,關鍵字空白)— 清掉值,但清單不收(見上方「Clearable」)

**Focus**:

- 欄位外框的焦點指示(含關閉時的觸發器、選單開著時、唯讀態)照 `../Field/field.spec.md`「A11y 預設」Focus 段。
- 打開時焦點去哪、開著點欄位關不關,住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」。Select 落地成:可搜尋 = 能打字 → 焦點留在欄位內的搜尋輸入框,開著點欄位不關,打開時箭頭換成搜尋圖示(`../Field/field-controls.spec.md`「下拉箭頭」段);不可搜尋 → 焦點搬進浮層。
- 關閉時觸發器本身是焦點站(`tabIndex=0`):選完 / Esc 後焦點還給它;按 Tab 收起時焦點直接走到下一格。
- 閘:`virtual-cursor-modality-invariant.mjs` G 段(Select / SelectMenu / PeoplePicker)、H 段(DatePicker / TimePicker / Combobox 觸發器);唯讀 `readonly-focus-pointer-invariant.mjs`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar-parts.spec.md`
- `checkbox.spec.md`
- `combobox.spec.md`
- `data-table.spec.md`
- `link-input.spec.md`
- `people-picker.spec.md`
- `radio-group.spec.md`
- `select-menu.spec.md`
