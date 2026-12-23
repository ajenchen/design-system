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

<!-- 行數說明(不是豁免標記,沒有任何工具會「准」它):行數上限以 `check_file_size_budget.sh` 的 case 表為準,本檔走一般 spec 那一檔(超過 budget 只提醒;寫完超過 transition cap 而且這次變長才擋)。本檔偏長是因為持有跨元件 SSOT「與 RadioGroup 的分界」與 3 筆拍板記錄(2026-07-13 D2 hidden-input mirror / 2026-05-21 D3 dual-mode / 2026-06-12 R2 open-pair 例外);2026-07-14 knowledge-prune P2 的結論是「殘餘超標內容全是 canonical,再砍必動 meaning」。 -->

# Select 設計原則

## 定位

> 寬度軸:`width="fill|hug"`(default fill;hug = 依內容收縮)— 什麼時候用哪個、SSOT → `Field/field-controls.spec.md`「寬度軸(width: fill / hug)」。

Select 是**單選下拉的表單 control**——從 3+ 選項中挑恰好一個，選項收在 dropdown 內展開。自建 combobox(`role="combobox"` + Radix Popover + Command 渲染 SelectMenu),手機與桌機同一條,見下方「單一路徑（不分裝置）」。

共用規則見 `field-controls.spec.md`。本文件只記錄 Select 特有的原則。

**Layout Family**：本元件是 `components/Field/field-controls.spec.md` 所擁有的 **Family 4（Field control layout）** 消費者。結構繼承其 `fieldWrapperStyles + [startIcon?] [<editable>] [endAction?]` 規格,視覺對齊 Family 1（Menu item）讓 SelectMenu trigger + options 連續一致。

## 單一路徑（不分裝置）

Select **只有一條實作**,觸控裝置看到的跟桌機一樣:同一個觸發欄位、同一套 SelectMenu 浮層(搜尋、選項的頭像 / 描述 / 分組都在)。規則與 user 原話的唯一住所 = `../Combobox/combobox.spec.md`「單一路徑（不分裝置）」;user 2026-12-22 對「Select 在手機上要不要留原生下拉」回:「我們當初不是有規範過不在意手機嗎？手機就是直接沿用桌機的 ui/ux？為何還要問我？」。在那之前觸控裝置走原生 `<select>`,已移除。

閘:`scripts/gates/browser/combobox-single-path-invariant.mjs`(觸控模擬下同時量 Combobox 與 Select)。

### 原生表單參與(hidden input mirror,2026-07-13 D2;`.claude/logs/D2-decision.txt` 記為 user 拍板、沒有原話 —— 2026-12-19 改標 AI 推導,BL-269)

`name` / `required` / `form` 在型別 allowlist 內(`SelectProps` 以 `Pick<SelectHTMLAttributes>` 顯式允收,2026-07-14 API 策展 D),靠一顆 **visually-hidden `<input>` 鏡像**生效(`aria-hidden` + `tabIndex={-1}` + opacity-0,絕對定位於 trigger 內):`value` 單向鏡射受控 state,`name` / `form` forward → 裸 `<form>` submit 收得到值;顯式 `required` prop forward → 原生 required 擋 submit。

**設計規則**:

- **型別 = allowlist,不 extends 全開(2026-07-14 API 策展 D,原記 user 拍板全部收窄,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)**:`SelectProps` 只 `Pick<>` 有實作出口的原生屬性(`id`/`className`/`style`/`name`/`form`/`required`/`disabled`/`onFocus`/`onBlur`/`onKeyDown`/`aria-label`/`aria-describedby`/`aria-errormessage` + `data-*` passthrough);「型別承諾 ≠ 實作出口」者(`multiple`/`aria-labelledby`/`tabIndex` 等)不進型別,需要時先接線再入表 — 完整盤點依據見 `select.tsx` SelectProps docblock
- **單向 projection,非第二 SSOT(M17)**:mirror 的 value 恆來自既有 canonical state(`useControllable`);唯一寫回通道是瀏覽器 autofill,且僅在 match 既有非 disabled option 時經 canonical setter 生效(MUI SelectInput 同款 guard,https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Select/SelectInput.js#L484-L495)
- **空值 = `value=''`**:無選擇時送空字串,**不** default 第一項——採 MUI 式**單一 hidden input**而非 Radix BubbleSelect 完整 `<select>` option tree(後者無空 option 時 default 第一項,radix-ui/primitives issue #3521 documented footgun;2026-07-13 codex 辯論 verdict)
- **原生 required 僅收顯式 `required` prop**(裸表單 opt-in):`<Field required>` 的 context required 續走 `aria-required` + `useFormValidation`(RHF)方法論(`form-validation.spec.md` 規則 1-9),不對既有 Field+RHF consumer 注入瀏覽器原生 bubble
- **a11y 不變**:mirror `aria-hidden` + 不入 Tab 序,semantics 仍由 `role="combobox"` trigger own;顯式 `required` prop 同步進 trigger `aria-required`
- **副作用(升級)**:`useFormValidation` 規則 8(focus-first-error 以 DOM name 定位)Select 可被定位——focus 落 mirror → trigger `focus-within` 顯示 focus 邊框,不再落入 v1 邊界 (b)「控件沒有帶 name 的元素就不移焦點」那一支

**世界級對照**:MUI Select 非原生模式同步 opacity-0 hidden input 攜 `name`/`required`(官方測試涵蓋 required 阻止提交 + FormData 值,[github.com/mui/material-ui Select.test.js](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Select/Select.test.js))/ React Spectrum [HiddenSelect](https://github.com/adobe/react-spectrum/blob/main/packages/%40react-aria/select/src/HiddenSelect.tsx) / Headless UI Listbox `name` → [hidden input kept in sync](https://headlessui.com/react/listbox#using-with-html-forms)。也有做法是完全不送原生表單、只靠框架的表單狀態;本 DS 因型別已承諾 `name`/`form`/`required`,型別收了卻不生效比補鏡像更危險(codex verdict),故補鏡像。

---

## Controlled / Uncontrolled dual-mode(Dim 26,2026-05-21 D3 audit ship)

本元件支援 **dual-mode**:consumer 可選 controlled OR uncontrolled,對齊 React `<input>` / Radix Select / shadcn Select 共識(shadcn 把 value / defaultValue 原樣傳給 Radix Root,https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/select.tsx#L8-L11)。**互斥規則**:同時傳 `value` + `defaultValue` 走 controlled(value 勝),`defaultValue` 僅 first-mount 用。

### Controlled 模式(consumer 自管 state)

傳 `value` + `onChange`(如 `<Select value={country} onChange={setCountry}>`),Select **不**自管 state。**何時用**:Form library(react-hook-form / Formik)/ Redux / 跨元件 sync / server-state driven。

### Uncontrolled 模式(Select 自管 state)

不傳 `value`(可傳 `defaultValue` 設初始值,如 `<Select defaultValue="tw" onChange={...}>`),Select 內部自管,變更時 fire `onChange` 通知 consumer。**何時用**:純展示 / 一次性表單 submit / consumer 不需要 read 當前值。

### 為什麼支援 dual-mode(非 controlled-only)

- **React canonical**:`<input>` / `<select>` 原生兩模式並存,Radix / shadcn / MUI / Ant 共識 form-like primitive 必支援 dual-mode(shadcn https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/select.tsx#L8-L11;MUI https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Select/SelectInput.js#L187-L191;Ant `defaultValue` / `value` https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/select/index.en-US.md#L72、#L116)
- **Consumer ergonomics**:簡單場景不該強制管 state(prototype / 一次性 form / a11y testing)
- **互斥規則消除 ambiguity**:`value !== undefined` 為 controlled signal,decisive 不模糊

### 歷史

原刻意 controlled-only(「內部狀態複雜易 race」);**2026-05-21 D3 audit** per Dim 26 verify + user 拍板(決策三照 AI 建議)補 `defaultValue` + 互斥 signal — 走既有 `useControllable` hook,`valueProp !== undefined` 為 controlled signal(M17 SSOT)。

### Open-pair 例外:open 軸維持 uncontrolled-only(2026-06-12 deep-audit R2 補)

初始展開與關閉通知的家族規則見 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」。

自建選單由元件協調觸發欄位與選單。開啟時，可搜尋欄位切換為輸入模式。關閉時，SelectMenu 透過 `onSearchChange('')` 通知欄位清空搜尋（`../SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」）。Enter、Space、ArrowDown 展開與 Esc 收起都必須完成這些切換，交由外層逐一回應容易遺漏。

---

## 何時用

- **表單中節省垂直空間**：create user 的 role、profile settings 的 timezone、product form 的 category
- **Toolbar / filter 的選擇**：table 上方的 category filter、sort by、狀態篩選
- **Table cell 的 inline edit**：工單式 task 的 status / priority / assignee（見下文「即時 vs on-submit」）
- **選項 label 自帶語意**：國家、類別、時區——使用者看 label 就知道要選什麼，不需要額外 description
- **選項十來個、照固定順序好掃**：12 個月份、公司部門（要不要開搜尋見下「Searchable 開啟判斷」）

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 2-5 個選項且選擇是「決策節點」 | `RadioGroup` | 使用者需要看到全部選項比較——見下「與 RadioGroup 的分界」 |
| 2-5 個緊湊切換（filter / view mode） | `SegmentedControl` | 更 compact，跟 Button / Input 並排不違和。詳見 `segmented-control.spec.md` |
| 要逐項讀完描述、互相比較才能選 | `RadioGroup` | Select 的選項可以帶描述、頭像、圖示,但收在清單裡要點開才看得到;攤開比較好讀 |
| 多選 | `Combobox` | Select 永遠單選 |
| 布林切換（on / off） | `Switch` | 布林不需要「選一個」的心智模型 |

---

## 與 RadioGroup 的分界

兩者都能「從 N 個選項中挑一個」，在 2-5 個選項的範圍內常被誤用互換。判斷**不是數量**，而是以下三個角度——**任何一個明確傾向哪邊就選哪邊**：

### 1. Progressive disclosure 成本

- **Select**：選項隱藏，使用者多一次點擊才看到。適合「label 本身就夠清楚」的場景（國家、類別、角色）——使用者已經知道自己要選什麼，只是需要一個 picker
- **RadioGroup**：全部選項一次可見。適合「使用者需要看完所有選項才能決定」——付款方式、訂閱方案、票種，選擇本身是決策動作

### 2. 視覺重量

- **Select**：O(1)——永遠佔 field height 一格空間，無論 3 個或 300 個選項
- **RadioGroup**：O(n)——每個選項各佔一行（block 模式），總高度隨選項數線性增加。超過 5 個 option 會開始主導 form 的視覺節奏

### 3. 評估深度

- **Select**：使用者已經知道要選什麼，label 只是確認。例：我知道我要選「Electronics」，dropdown 只是找到它的工具
- **RadioGroup**：使用者需要仔細讀每個選項的 label（有時連帶 description 比較價格 / 權限 / 時長），評估才做選擇

### Fallback heuristic

- **表單中要節省垂直空間 / label 自帶語意 / 使用者熟悉選項 → Select**
- **選擇本身是決策節點（使用者需要對比評估） → RadioGroup**
- **灰色地帶時，問：「使用者看一眼 label 就能下決定嗎？」** 能 → Select；不能、需要閱讀 → RadioGroup

### 情境對照表

| 場景 | 選哪個 | 原因 |
|------|-------|------|
| 國家 / 時區選擇 | Select（可配 searchable） | label 自帶語意、使用者熟悉、選項數多 |
| Table cell 的 status 切換 | Select | 空間受限、使用者熟悉 status 名 |
| 類別（Electronics / Furniture / Food）| Select 或 RadioGroup | 看容器空間；3-4 個且在 form 中傾向 RadioGroup |
| **付款方式**（信用卡 / 轉帳 / 現金）| RadioGroup | 決策節點、通常連帶手續費或處理時間 description |
| **訂閱方案**（Basic / Pro / Enterprise）| RadioGroup | 決策節點、通常連帶價格比較與 feature list |
| **票種**（成人 / 兒童 / 敬老）| RadioGroup | 決策節點、通常連帶價格 |
| 使用者角色（Admin / Editor / Viewer）| Select 或 RadioGroup | 新手用 RadioGroup（要解釋權限）、熟悉使用者 Select |
| 時區選擇 | Select + searchable | 選項 > 100 個、使用者記得時區名 |

**本節是 Select vs RadioGroup 的 SSOT**，`radio-group.spec.md` 和 `checkbox.spec.md` 點回本節，不重複書寫。

---

## 即時 vs on-submit

Select 的值套用時機是**由 onChange handler 的副作用決定**，不是 Select 本身的屬性——兩種場景都是正當用法：

### 即時套用（change → API）

選值一變就直接觸發外部動作，不經 form submit：

- **工單式 view/edit**：task 的 status / priority / assignee 欄位，改了立刻寫回 DB
- **篩選器**：table 上方的 category / status filter，改了立刻篩 table
- **即時設定**：notification preference、theme dropdown
- **URL param 綁定**：改 value 立刻 push URL（deep-linkable）

這類場景的 onChange 通常呼叫 mutation / API / setState 更新父層。**沒有「取消」的概念**——改了就是改了。

### 隨 form 送出（change → local state → submit）

選值先寫進 local state，等 form submit 才套用：

- **建立 / 編輯表單**：create project 裡的 type、edit user 的 role
- **對話框設定**：dialog 內的選項，按確認才生效
- **精靈流程**：多步驟表單的中間選擇

這類場景 onChange 只更新 React state，直到 submit handler 才送出。**有「取消」可回復**。

### 設計規則

- 即時場景：用 `aria-label` 或旁邊的 label 明確告知「這個改了會立刻套用」
- on-submit 場景：搭配 `<Field>` 容器 + submit button，使用者清楚哪個動作觸發儲存
- **不要讓使用者搞不清楚是哪種**——這是 DS 最常見的信任破壞點

---

## Searchable 開啟判斷

`searchable` 啟用後 field 變 input，打字即篩選 options。判斷依以下順序：

**開啟時已選值怎麼顯示**(指標,不在這裡重寫):已選值讓位給搜尋輸入框 —— 打開還沒打字時,值以灰色提示疊在同一個位置(讀屏略過),一打字就消失,字從 `--field-px` 那條線開始,字刪光又回來(`select.tsx` `CustomSelectTriggerContent` 的 `showSelectedOverlay`)。規則住 `../PeoplePicker/people-picker.spec.md` §B「open + inline-search、選 1 人」列與 §E 提示字公式(「規則一句話」),Combobox 只選「不限」× 欄位內搜尋同一條(`../SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」)。

**searchable 開關前後欄寬不變(2026-10-13,待辦 K7)**:打開時框裡換成搜尋輸入框,那一格的寬 = 關著時那一段值的寬(值的圖示 / `selectedItemRenderer` / Tag / 提示字,同一支函式畫的看不見的量尺)與打的字取大 —— 依內容寬(`width="hug"`)的欄位打開前後欄寬一樣,打的字比值寬才跟著長;有起始圖示時圖示與輸入處的間距同關著時(欄位外框的 gap)。修前打開就撐成原生輸入框的固有寬(PeoplePicker 單人依內容寬 151 → 204px),有起始圖示時字往左跳 8px。規則 `../Field/field-controls.spec.md`「寬度軸」;閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs` K7 兩列。

**searchable × tag 模式的內距(2026-09-15 user 裁定)**:searchable 是單選、關閉時框裡仍是「輸入」語意,已選的 Tag 跟其他文字選項一樣貼 `--field-px`(12px),**不套** `fieldTagInsetX` 的四邊等距公式(那是非 searchable tag 模式與 Combobox 的);開啟時同一個框放搜尋輸入,套了會在開關之間跳 9px。code:`select.tsx` `!searchable && tagPadding[size]`。

### 主判準：label 性質

- ✅ **需要 searchable**：label 是獨特關鍵字 / 代碼 / 非自然語言，使用者**無法靠捲動快速定位**
  - 產品代碼：`SKU-4837`、`ORDER-2024-001`
  - 郵遞區號、機場代碼（TPE / NRT / JFK）
  - 使用者 ID、專案 slug、ticket number
  - 中文姓名（同姓大量集中，字母跳不動）
- ❌ **不需要 searchable**：label 是流暢自然語言、品類名稱，且選項數量在捲動可輕鬆掃完的範圍
  - `Electronics`、`Furniture`、`Food`
  - `Draft` / `In progress` / `Done`
  - 12 個月份（照固定順序,捲動即可；國家、時區這種長清單要開搜尋,非搜尋模式沒有逐字定位）

### 次要啟發：選項數量

50 個以內數量只是啟發，主判準是 label 性質。

門檻住 `../SelectMenu/select-menu.spec.md`「何時開搜尋」。

### 門檻以內，為什麼還要看 label

- 26 個 `a` / `b` / `c` / ... 因 label 有序好掃，捲動定位心智成本低（超過 50 個仍要開,見上面的門檻）
- 5 個 `SKU-4837` / `SKU-8210` / ... 需要搜尋（使用者記不起哪個代碼對應哪個產品）

50 個以內只看數量會誤判這兩端，主判準是 label 性質。

### 建立新選項（`creatable`，2026-07-18 決策11）

- `creatable` **需搭配 `searchable`**——搜尋字串非空且無完全同名既有選項時,dropdown 底部出現 create row(`Plus` icon + `createLabel`,預設「直接使用「{query}」」),點擊觸發 `onCreate(query)`。
- **邏輯 / 顯示 / 互動 SSOT 住在 `SelectMenu`**(與 `Combobox.creatable` 同一底層):Select 的 trigger 內嵌搜尋 input 以**受控 `search`** 驅動 SelectMenu 的 create-row 顯隱(`SelectMenu.search` prop,選配受控;不傳 = 內部 uncontrolled —— DS 受控 / 非受控的一般慣例:值選配,不傳就元件自己管)。
- `onCreate` 由 consumer 實作(通常:加進 options + 選取新值);create row 選取後跟選既有選項一樣收起,search 隨收起清空(受控時回呼 `onSearchChange`;同表「選建立列」那一列,`../SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」)。
- **非 searchable 時無 create 通道**(沒有輸入處);`creatable` 單獨傳無效。
- 何時用:label 是使用者自訂的自由文字集合(標籤 / 分類 / 專案名),清單非窮舉、允許擴充。何時不用:固定 enum(狀態 / 角色 / 國家)——不該讓使用者新增。

---

## 顯示模式（`display` prop）

| 模式 | 何時使用 |
|------|---------|
| `plain`（預設） | 選項語意靠文字表達（類別、國家、角色） |
| `tag` | 選項有色彩語意，顏色加速掃視（狀態：紅黃綠） |

**命名 rationale**(2026-05-01 從 `'text'` 改 `'plain'`):跨元件 prop value 衝突防避 — `Button variant="text"` 表「無 chrome 文字按鈕」,跟 Select.display 的「純文字呈現」是兩個不同概念,共用 `'text'` 字面值會造成 consumer 認知衝突(命名三 test 第 3 條)。改 `'plain'` 後語意專屬:plain = 樸素文字呈現,對立 tag = 用 Tag 元件呈現。

**`selectedItemRenderer` 優先於兩種顯示模式**(2026-07-08 A 案回歸修正):設定時已選值改渲 consumer renderer 輸出(status icon+text / PersonDisplay 等),且 **edit / view / readonly / disabled 4 mode 共享同一 renderer**(`field-controls.spec.md` 共享 contract (a),禁 edit-only)。renderer 輸出屬「值內容」— `mode="view"` 照常渲染(無 chrome 無 chevron);與 affordance(chevron/outline)分層見 `field.spec.md` L6。

### plain 模式

- **Icon-binding 矩陣**(icon kind canonical,2026-05-09 clarified):

| Icon 角色 | Prop | 語意 | 色彩 | 優先序 |
|---|---|---|---|---|
| **Indicator icon**(field-level leading hint)| `startIcon` | 提示 field 類型 / 屬性(`Mail` / `Globe` / `Lock` / `Flag`),與選中值無關 | muted(對齊 `Input.startIcon` search-icon pattern)| 設定時恆顯,優先 |
| **Value icon**(代表選中項)| `option.icon`(per-option)| 隨 selected option 變動 | fg-default(對齊 `MenuItem.startIcon` 跨元件 SSOT);選項帶 `iconClassName` 時欄位上同樣套(與選單列同色,2026-11-26 前欄位上沒套);編輯 / 檢視 / 唯讀 / 停用都畫(`field-controls.spec.md` 共享 contract (a);2026-11-27 前只有編輯態畫,workspace H33),停用時 fg-disabled 勝出(M24,同選單列的停用列)| `startIcon` unset 時 fallback |
| **Value 前綴節點**(代表選中項,2026-11-26,workspace F 組 F4-2)| `option.startContent`(per-option;例:工作項類型方塊)| 隨 selected option 變動;欄位上的值前綴 = 選中項的前綴(AI 推導,沿用上一列同一條規則)| 節點自帶(停用時外層帶 fg-disabled,給沒自帶顏色的部分繼承【AI 推導 2026-11-27:同 `selectedItemRenderer` 唯讀 / 停用路徑的外層】)| `startIcon` unset 且選中項沒有 `icon` 時;四個 mode 都畫(上一列同一條) |

兩 prop 不互斥——同時設定時 `startIcon` 勝(渲染分支見 `select.tsx`)。

**選顏色的選單 = 前綴色票 + 顏色名稱**(user 2026-12-22「為何顏色選單不能是文字選項前綴圖示是色票？放狀態點的選項不是也有類似設計嗎？」):選項的 `startContent` 放一顆圓色票,名稱是純文字;欄位上的已選值也是色票 + 名稱(上表「Value 前綴節點」)。
- 選的是**顏色本身**才用色票;選的是帶顏色的**分類**(狀態、類別)用 tag 模式(下節)。
- 色票大小同狀態點的選項:外框 = 圖示格、圓 = 圖示格 − 2,置中(`../Avatar/avatar.spec.md`「PresenceDot(公開零件)」)【AI 推導】。
- 色票的顏色 = 選了以後畫面上真的會出現的那一階,不另挑淡底【AI 推導】;色票不念,念的是名稱。
- 範例:Calendar「多個來源:會議、任務與公司活動」的「新增來源」→「顏色」。

### tag 模式

- 用 Tag 呈現選中值,由觸發欄位開啟 SelectMenu
- edit 模式：Tag + ChevronDown + 可選 clear(可搜尋時打開換成搜尋圖示、關上換回,2026-12-09;規則住 `../Field/field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」段)
- readonly：Tag 顯示，**ChevronDown 不顯示**（純值、不可開選單）；disabled：Tag 顯示 + **ChevronDown 保留**（類型身份 indicator，fg-disabled），不可開選單
- **選項顏色 `tagVariant`**(2026-11-25 型別收窄):= Tag 的 `color`,只收 `CategoricalColor` —— `'neutral'` 或 12 個類別色相(唯一住所 `../../tokens/categorical-color.ts`)。欄位上(編輯 / 唯讀 / 停用 / 檢視)與選單列都從同一個取值處拿顏色(`select.tsx` `optionTagColor`);沒給或認不得的值(JS、`as` 繞過型別):欄位上是 neutral Tag、選單列是純文字。修前型別收任何字串、內部再轉型成五色 —— 轉型只在型別層,執行期仍把原字串交給 Tag:13 個合法值本來就畫得出顏色,認不得的字讓 Tag 沒有底色。顏色是 Select 的 wrapper 專屬欄位,**不上擴到 SelectMenu primitive**(`select.tsx` `SelectOption` 上方的 M30 註解;Combobox / PeoplePicker 的 Tag 不畫類別色)【AI 推導 2026-11-25:Calendar 事件詳情「顏色」欄要用 Select 選出全部類別色(Calendar 規格事件詳情「內文欄位」表的「顏色」列),工程上選「留在 wrapper、只把型別收成 `CategoricalColor`」,消費端不必改用新欄位名】。對照表:Tag 設計規格「色彩對照表」;選項顏色有沒有轉到標籤由 `select.anatomy.stories.tsx` `TagColorContract` 的 play 量(每列 Tag 的底色 / 字色 = 該色 token);型別守門 = 同檔的 `@ts-expect-error`(`npm run typecheck:stories`,型別放寬回 string 就編不過)。

---

## 表單接線(`useFormValidation`,2026-10-01)

`onBlur` 以**觸發欄位 + 它的清單浮層 = 同一個欄位**判定(`../../lib/composite-field-focus.ts`,待辦總帳 N83):開啟時焦點搬進浮層(不可搜尋 → cmdk 殼;可搜尋 → 欄位內搜尋框)不算離開,`useFormValidation` 規則 2 的驗證只在真的離開時跑一次 —— 修前一開清單,必填錯誤就長出來(實測)。哪些情形算離開一次只住 `../Field/form-validation.spec.md`「可執行層:`useFormValidation`」v1 邊界 (a);判準由同時握著觸發欄位與浮層的 SelectMenu 掛(`onFieldBlur`)。`onKeyDown` consumer 先跑(dim-9 既有);規則 4 的 Esc 回復只在那一下歸欄位時動作:清單開著按 Esc 只關清單、值不動(`../../lib/overlay-escape.ts`;`ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)。

## Clearable

`clearable` 在有值時顯示 clear 按鈕;可搜尋時只打了字(還沒有值)也顯示(2026-12-09)。何時出現、清什麼、清完收不收、讀屏名稱,全欄位家族一條,住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二;下列只記 Select 的落地。

- Clear 按鈕在 ChevronDown 左側
- 清除後回到 placeholder 狀態;可搜尋時打到一半的關鍵字一起清(2026-09-30,規則與三家查證住 `../SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」一鍵清空列)
- 只在 edit 模式顯示
- 清單開著時按它:**清完收起**(2026-12-09 起;單選 = 選了空值,跟選完一項一樣收起)。2026-12-09 前寫「反白回第一列」(K2),那條現在只管多選與下一條的 `Backspace`
- `clearable`(可搜尋與否皆同):關鍵字空白時按 `Backspace` = 清值(同 × 清的東西、反白回第一列、讀屏念「已移除『X』」;**清單不收**,與 × 不同 —— 打字中按 `Backspace` 就關清單太突兀,【AI 推導,維持現狀】);不可搜尋時 = 清單關著、焦點在欄位本身(開著時焦點在浮層裡,與不可搜尋的 Combobox 同一格;2026-10-21 前程式多了「可搜尋」的條件,不可搜尋 + 可清除按了不清,r1b fields F3);**沒開 clearable 時 `Backspace` 不清值** —— 必須有值的欄位 Backspace 不能做出 × 做不到的事(下方「何時開 clearable」)。規則與哪幾項是 AI 推導住 `../SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard `Backspace` 列(2026-10-07 待辦總帳 K1)
- **清除後焦點**:按鈕隨清除卸載 —— 焦點在它身上(鍵盤按 `Enter` / 空白、Chrome 滑鼠按下)時交回觸發欄位,不掉到 `body`;可搜尋而且浮層開著、欄位內搜尋框握著焦點時按它,清完收起、搜尋框隨收起卸載,焦點回觸發欄位(2026-12-09 前清單不收、焦點留在搜尋框)。交接只有一支 `../Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`(Combobox / TimePicker / DatePicker 同用);四種搜尋框位置的焦點表住 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段。2026-09-30 前:鍵盤按「清除選取」後焦點落在 `body`(實測,PeoplePicker 單人「一鍵清空」)。

**何時開 clearable**：
- 「無選擇」是有效狀態（選填欄位、可清除的 filter）→ 開
- 必須有選擇（每個項目都必須有 status）→ 不開

---

## 常見誤解

**誤解**：「Select 只用於表單送出，即時套用應該用別的元件」。
**事實**：Select 的表單送出與即時套用都是正當用法。inline status dropdown 用 Select + 即時 onChange 是正當用法(選了就生效,沒有確認步驟)。關鍵是 onChange 的副作用清楚，不是 Select 本身。

**誤解**：「3-5 個選項一定要用 RadioGroup」。
**事實**：看容器與決策性質，不看數量。Toolbar 的 3 個 filter 必須是 Select / SegmentedControl（RadioGroup 不符 toolbar 視覺）；form 中 3 個付款方式用 RadioGroup（決策節點）。見「與 RadioGroup 的分界」。

**誤解**：「選項超過 N 個一定要開 searchable」。
**事實**：主判準是 label 性質，不是數量。見「Searchable 開啟判斷」。

---

## Loading(2026-09-09:兩件事 = user 原話「但這跟選單的內容讀取是兩件事欸」;拆成兩個字 = AI 建議、user 採納「Props改名照你建議」)

| Prop | 意思 | 指示 | SSOT |
|---|---|---|---|
| `loading?: boolean` | **這個值**在讀取 / 驗證 / 儲存(與 Input `loading` 同義) | 觸發點右側、ChevronDown 左邊放列圖示尺寸的 `CircularProgress`(`select.tsx` `chevronEl`;`iconSize` sm/md 16 / lg 20)+ 觸發點 `aria-busy`;選單照常可開可選、與選項多寡無關 | `../Field/field-controls.spec.md`「Loading state」 |
| `optionsLoading?: boolean` | **選項清單**在抓(2026-09-09 改名自 `loading`) | forward 給 SelectMenu,只在選單內;**觸發點不轉圈** | `../SelectMenu/select-menu.spec.md`「Loading」 |

拆成兩個 prop 的理由:同一時刻兩顆轉圈的病根是同字兩義(見 select-menu.spec.md「Loading」的世界級對照);沿革原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

**遠端搜尋**(`filterOption` / `onSearchChange` / `suggestions` / `suggestionsLabel` / `searchHintText`):原樣轉給 SelectMenu,規則與 user 原話住 `../SelectMenu/select-menu.spec.md`「遠端搜尋」「Suggestions」。Select 自己只多一件:從建議選到的值 `selectedOpt` 同時回查 `options` 與 `suggestions`。

---

## 邊界案例

- **搜尋結果空**:dropdown 顯一列 `MenuItem message` 的 `emptyText`(預設「沒有選項」,可覆寫;與 1 筆結果等高、無最小高度、不用 `Empty`)——只在真的沒有任何可選時;遠端搜尋還沒打字是建議群組或「輸入關鍵字搜尋」提示列,不是「沒有選項」。SSOT `select-menu.spec.md`「Empty state」「Suggestions」
- **disabled 選項**:`option.disabled` forward 至 menu item——不可點選,鍵盤導覽自動跳過(cmdk `aria-disabled` 行為);帶 `disabledReason` 的方向鍵停得到、不能選,原因出在右側(`../SelectMenu/select-menu.spec.md`「邊界案例」)
- **大量選項**:選單在高度上限內捲動 —— 預設半列原則(最後一列切在半列),`maxHeight`(數字 px 或字串)取代預設、不超出可用高(理由與公式住 `../Command/command.spec.md`「清單捲動上限(半列原則)」,參數轉給 `../SelectMenu/select-menu.spec.md`「清單的高度上限」),長清單開 `searchable`(見「Searchable 開啟判斷」);上千個、開得慢再加 `virtualScroll`(預設關;`../SelectMenu/select-menu.spec.md`「長清單只畫看得到的列」)
- **浮層最小寬度(`minWidth`,2026-11-26,產品 canary 回報 C1)**:原樣轉給 SelectMenu,只能把下限往上拉(有效下限 = max(觸發欄位寬, 15rem, minWidth)),規則住 `../SelectMenu/select-menu.spec.md`「視覺 vs 語意」
- **空值**:檢視 / 唯讀 / 停用一律「-」,傳了 placeholder 也不畫(`../Field/field-controls.spec.md`「null / undefined 值」);編輯時無選擇顯 placeholder(沒傳時 DS 預設「選擇…」,省略號是單一字元,同全 DS;經 I18nProvider `select.placeholder` 換。可搜尋時搜尋框的提示字「搜尋…」與讀屏名稱「搜尋選項」、清除鈕「清除選取」同樣經 `select.searchPlaceholder` / `select.searchAriaLabel` / `select.clear`,0.1.0-beta.158 起);「無選擇是有效狀態」場景開 `clearable`(見「Clearable」)
- **值不在選項裡**(選項還沒載入、或那一項已經下架):顯示那個值本身,不改選別的選項

---

## 禁止事項

- ❌ `startIcon` 不可用於 tag 模式——Tag 本身已有視覺標記，startIcon 是冗餘的
- ❌ 為觸控裝置另寫一條實作或換成原生 `<select>`（見「單一路徑（不分裝置）」）
- ❌ 讓使用者搞不清楚是即時還是 on-submit——用 label / 按鈕位置明確傳達
- ❌ 把「決策節點」選擇塞進 Select（付款方式、訂閱方案）——使用者需要對比評估，用 RadioGroup

---

## 為何無 StateBehavior

Select 是 **Field Controls family 成員**——互動狀態(focus / invalid / disabled / readonly)完全繼承 `../Field/field-controls.spec.md` SSOT「Mode 狀態」。dropdown 開啟時的 MenuItem hover / selected 狀態由 MenuItem primitive own(`patterns/element-anatomy/item-anatomy.spec.md`)。Select 層級無自有 state 行為。重寫 StateBehavior = 複製 Field Controls + MenuItem SSOT 內容,雙邊漂移風險。

對應 anatomy story:保留 `Overview` + `Inspector` + `ColorMatrix` + `SizeMatrix`。Field-level state 見 Input `StateBehavior` + field-controls.spec.md;item-level state 見 MenuItem `ColorMatrix`。

---

## 相關

- `segmented-control.spec.md` — 2-5 個緊湊互斥切換；「何時不用」的主要去處
- `../Checkbox/checkbox.spec.md`（含 RadioGroup 設計原則）— RadioGroup 共用規則
- `combobox.spec.md` — 多選的對應元件
- `../Switch/switch.spec.md` — 布林切換
- `../Field/field-controls.spec.md` — Select 作為 Field control 時的共用規則（mode、size、endAction）

## A11y 預設

**ARIA / Pattern**:觸發點是容器 `<div>`,標記 `role="combobox"` + `aria-expanded` / `aria-haspopup="listbox"`,選項在浮層 listbox 裡;searchable 模式時容器內另放可打字篩選的 `<input>`(開啟時實際聚焦的元素,帶 `aria-activedescendant` 指向反白的選項,規則 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段;accessible name 直接接在 input 本身:有 Field label 時 `aria-labelledby` 指向之、consumer `aria-label` 優先,兩者皆無時 fallback「搜尋選項」——與 Combobox 搜尋框 `searchAriaLabel` 同 canonical；這顆 input 不寫 `tabIndex`,但它只在開啟時存在,開著按 Tab 由下方 Keyboard 的 Tab 列接管(選定 + 收起 + 走到下一格),所以不會變成第二個 Tab 停靠點 —— 與 Combobox 欄位內搜尋框 `tabIndex=-1`「單一鍵盤聚焦點」同一個結果,2026-10-07 補記)。由 Field wrapper 補 `aria-invalid` / `aria-required` / `aria-describedby` / `aria-errormessage`。

**Keyboard 行為**:

- Tab — 聚焦到觸發點
- Enter / Space — 展開選單(searchable 模式則直接進入打字篩選)
- ↓ — 選單關閉時亦可直接展開(APG combobox 展開鍵:「It is displayed when the Down Arrow key is pressed」,https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/combobox/combobox-pattern.html#L48;與 Combobox 同 pattern;展開後不攔,讓方向鍵導覽選單)
- ↑ / ↓ — 選單展開後在選項間移動
- Tab / Shift+Tab(選單展開時,searchable 與否皆同)— 選定反白那一項 → 收起 → 焦點落到觸發點的下一個 / 上一個可 Tab 元素(= 選單關著時從觸發點按 Tab / Shift+Tab 會到的那一格;在對話框 / 小面板裡則只在那一層裡走、到邊緣繞回;2026-09-25 前的實測行為 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」,W3C 出處見 `../SelectMenu/select-menu.spec.md`「A11y 預設」(單選那一條);來源 = 待辦總帳 B11
- Esc — 關閉選單、不選定(清除值走右側 clear 按鈕,非 Esc);按過欄位上的東西(清除 ×、再點一下搜尋框)之後按 Esc 收起,焦點同樣回觸發點、不掉到頁面上(2026-10-07,`../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段「指標按在觸發欄位上不算按在外面」)
- 字母鍵(searchable,焦點在觸發點本身、選單關著:Tab 進來、Esc 收起、選完 / 清空之後)— 打開選單,這個字進搜尋框;輸入法第一鍵同樣(2026-10-07 待辦總帳 K3,規則住 `../SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard 段)
- Backspace(clearable,關鍵字空白;不可搜尋時清單關著)— 清掉值,清的東西同清除 ×,但清單不收(見上方「Clearable」)

**Focus**:欄位外框的焦點指示(含關閉時的觸發器、選單開著時、唯讀態)照 `../Field/field.spec.md`「A11y 預設」Focus 段,本元件不重述(owner = `ds-canonical/references/focus-canonical.md` 規則二「Field 家族控件本身」列 + 「唯讀的 Field 控件」列;本段重述時的兩次更正原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。打開時焦點去哪、開著點欄位關不關,全欄位家族一條,住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」(可搜尋 = 能打字:開著點欄位不關、打開時箭頭換成搜尋圖示,`../Field/field-controls.spec.md`「下拉箭頭」段)。Select 自己的部分:**選單開著時**可搜尋 → 焦點在欄位內的搜尋輸入框(插入點控件;滑鼠點選項與 `Enter` 相同,收起前焦點不離開它,`../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段),不可搜尋 → 焦點搬進浮層;**關閉時**觸發器本身是焦點站(`tabIndex=0`,選完 / Esc 後 Radix 把焦點還給它;按 Tab 收起時焦點直接走到下一格,不回觸發器)。閘:`virtual-cursor-modality-invariant.mjs` G 段(Select / SelectMenu / PeoplePicker)、H 段(DatePicker / TimePicker / Combobox 觸發器);唯讀 `readonly-focus-pointer-invariant.mjs`。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar-parts.spec.md`
- `checkbox.spec.md`
- `combobox.spec.md`
- `command.spec.md`
- `data-table.spec.md`
- `link-input.spec.md`
- `people-picker.spec.md`
- `radio-group.spec.md`
- `select-menu.spec.md`
