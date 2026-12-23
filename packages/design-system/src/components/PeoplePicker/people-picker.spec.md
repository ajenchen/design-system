---
component: PeoplePicker
family: 4
variants: {}
sizes: {}
traits:
  - isInputLike
benchmark:
  - Ant Design Mentions: github.com/ant-design/ant-design/tree/master/components/mentions
  - MUI Autocomplete: github.com/mui/material-ui/tree/master/packages/mui-material/src/Autocomplete
  - Polaris Combobox: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Combobox
---

# PeoplePicker 設計原則

## 定位

PeoplePicker 是**人員選擇器**——專為「從人員清單中選一個或多個」設計的複合元件。外觀對齊 Select / Combobox，差異在選項前綴有 Avatar 視覺。

**實作基礎**：組合元件——single mode wrap `<Select searchable>`、multi mode wrap `<Combobox>`(stack / pill 皆同;`people-picker.tsx` 檔頭「v15.6 SSOT 重構 v2」comment SSOT),已選值 render 用 `PersonDisplay`(Avatar + Name)。Popover + Command(cmdk)搜尋 + SelectMenu 浮層是 Select / Combobox 內部下層細節,PeoplePicker 不直接 import / render 它們。

共用規則見 `../Field/field-controls.spec.md`。本文件只記錄 PeoplePicker 特有的原則。

## Controlled-only rationale(Dim 26)

本元件採 **controlled-only**:`value` + `onChange`,不支援 `defaultValue` uncontrolled fallback(value pair V1)。多選跟隨內部 wrap 的 `Combobox`(controlled-only,rationale 見其 spec「Controlled-only rationale(Dim 26)」段);單選雖 wrap dual-mode 的 `Select`(其有 `defaultValue`),但本 wrapper 刻意不 expose `defaultValue` 以維持兩 mode API 一致——wrapper 單側開放 dual-mode 會產生狀態斷層。未來要改 dual-mode 需自 primitive 層引入 `useControllable`(`hooks/use-controllable.ts`),屬 major API 擴充。

**Layout Family**：本元件是 `components/Field/field-controls.spec.md` 所擁有的 **Family 4（Field control layout）** 消費者。結構繼承其 `fieldWrapperStyles + [startIcon?] [<editable>] [endAction?]` 規格,視覺對齊 Family 1（Menu item）讓 SelectMenu trigger + options 連續一致。

---

## 何時用

- **指派人員**：指派 task、assignee、reviewer 選擇
- **加入成員**：team / channel / project 加人
- **多人協作選擇**：訂單協作人員、共同擁有者
- **需要 avatar 視覺識別**：人員清單視覺辨識高於純文字 label

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 在留言 / 文章的文字裡打 @ 叫人 | 目前沒有對應元件 | PeoplePicker 是一個欄位，值留在欄位裡，不會插進文字 |
| 一般分類選擇（非人員）| `Select` / `Combobox` | PeoplePicker 專為人員設計，有 Avatar prefix |
| 單選純文字選項（狀態 / 類別）| `Select` | PeoplePicker 開銷較大，靠 Avatar 識別；非人員用 Select |
| 多選非人員 tag | `Combobox` | Combobox 是通用多選，無 Avatar 假設 |
| 只顯示單一人員（不需選擇）| `ProfileCard` + `Avatar` | PeoplePicker 是選擇器，純展示用 ProfileCard |
| 顯示整個 team 成員列表 | `MultiPersonDisplay`(頭像堆疊)/ 自訂 list | PeoplePicker 是「選人」介面，不是「展示 team」 |

---

## 單選 vs 多選

透過 `value` prop 的類型決定：

| 模式 | value 類型 | 視覺 |
|------|-----------|------|
| 單選 | `PersonValue \| null` | Field 顯示單一 Avatar + Name |
| 多選 | `PersonValue[]` | default `multiDisplay='stack'`:Avatar 疊合陣列;`multiDisplay='pill'` opt-in:每人矩形 Tag pill |

**判斷**：
- 「這個 task 指派給誰」→ 單選（assignee 通常一個）
- 「選擇 reviewers」→ 多選（reviewer 可多人）
- 「加入 channel 的成員」→ 多選
- 「文章作者」→ 單選

### 多選顯示樣式(multiDisplay)

Multi mode 公開 `multiDisplay` / `pillShowAvatar` / `pillWrap` 三個顯示 props(jsDoc SSOT 見 `people-picker.tsx` `PeoplePickerProps`;single mode 忽略):`multiDisplay='stack'`(default)= Avatar 疊合 + 圓形 `+N` overflow、不可 wrap;`'pill'` opt-in = 每人矩形 Tag pill、可 wrap(對齊 Combobox tag-input idiom:人多時可換行,每人一顆可單獨移除)。`pillShowAvatar`(default `true`)控 pill 內 avatar prefix,`false` → 純文字 pill(對齊 Tag 元件 `avatar` prop SSOT);`pillWrap`(default `true`)控 pill 換行(對齊 Combobox `wrap` prop)。

Multi 模式搜尋文案公開 `searchPlaceholder` / `searchAriaLabel`，分別轉送 wrapped Combobox 的可見 placeholder 與搜尋 input accessible name；`emptyText` 只負責 filtered-menu 空態，三者不互相代用。Single mode 的 inline search accessible name 沿用 PeoplePicker `aria-label` / Field label，因底層 Select 不公開獨立 `searchAriaLabel`。**Multi `searchIn='trigger'`(欄位內搜尋框)與 Single 同一條**:有欄位名稱(`aria-label` / Field label)時用欄位名稱,`searchAriaLabel` 只在兩者都沒有時當退路(2026-10-21,r1b fields N2;規則住 `../Combobox/combobox.tsx` `searchAriaLabel` 與 `../Select/select.spec.md`「ARIA / Pattern」)—— 修前打字把焦點搬進欄位內搜尋框後,讀屏從「必要出席者」變成「搜尋人員」;浮層內搜尋框(`searchIn='menu'`,預設)仍用 `searchAriaLabel`。

---

## 搜尋

PeoplePicker 永遠支援搜尋（內部使用 `Command` / cmdk）——因為人員清單通常規模較大且使用者記得人名關鍵字（符合 Select spec「Searchable 開啟判斷」的「label 性質」主判準：人名是獨特關鍵字）。

- **搜尋 placeholder**：預設「搜尋人員…」，可透過 `searchPlaceholder` 覆寫。**僅 multi 模式 panel-top search（`searchIn='menu'`，default）生效**——single mode wrap `<Select searchable>` 走 inline-trigger 搜尋，提示取自 `placeholder`（Select 無 searchPlaceholder prop）；multi `searchIn='trigger'` inline 搜尋同理走 placeholder 規則（見「Trigger display SSOT canonical table」§E）
- **空狀態**：預設「沒有人員」(2026-09-08 一句到底,`people-picker.tsx` `emptyText`),透過 `emptyText` 覆寫;渲成選單的一列 `MenuItem message`(與 1 筆結果等高、無最小高度、不用 `Empty`),SSOT `../SelectMenu/select-menu.spec.md`「Empty state」

---

## 一鍵清空(clearable)

`clearable`(2026-08-05 加)機械轉發 wrapped Select(single)/ Combobox(multi)——X 的渲染、位置與清空行為 SSOT 在基座與 family canonical,本元件不另定義:

- **幾何**:出現 × 時 clear X 在 ChevronDown 左(`../Field/field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」段)
- **何時出現、清完收不收、點欄位開關、打開時焦點與後綴圖示**:全欄位家族一條,住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」與「下拉箭頭」段(2026-12-09:單人 = 能打字的單選,× 只打了字也出現、清完收起、打開時箭頭換成搜尋圖示;多人欄位內搜尋 = 能打字的多選,清完不收)
- **單選**:清除後回 placeholder 態(`../Select/select.spec.md`「Clearable」);wrapper 把基座 clear 的空字串映射為 `onChange([])`,不進 people 回查(fallback 會產生空名假人員)
- **多選**:clear all 一次清除所有已選人員(`../Combobox/combobox.spec.md`「全部清除」),與 per-chip 移除並存
- **何時開**:繼承 select.spec.md「何時開 clearable」判準——「無選擇是有效狀態」(選填人員欄位如觀察者 / 可清的人員 filter)開;必須有人(assignee 必填)不開
- 只在 edit 模式顯示;readonly / disabled 不渲(基座行為)

---

## Loading(2026-09-08 補轉發;2026-09-09 拆成兩個字:AI 建議、user 採納,原話「Props改名照你建議，確保符合我們一致的設計語言且不違背世界級的設計即可」)

兩個 prop 都機械轉發 wrapped Select(single)/ Combobox(multi)三個分支(`people-picker.tsx`),行為 SSOT 在基座,本元件不另定義:

| Prop | 意思 | 指示 | SSOT |
|---|---|---|---|
| `loading?: boolean` | **這個值**(指派的人)在讀取 / 驗證 / 儲存 | 觸發點右側、ChevronDown 左邊列圖示尺寸轉圈 + `aria-busy`;選單照常可開 | `../Field/field-controls.spec.md`「Loading state」 |
| `optionsLoading?: boolean` | **人員名錄**在抓(2026-09-09 改名自 `loading`) | 只在選單內;觸發點不轉圈 | `../SelectMenu/select-menu.spec.md`「Loading」 |

`filterOption?: boolean` / `onSearchChange?: (value: string) => void`:遠端搜尋名錄(人數多、只能問伺服器)時的開關與回呼,機械轉發 Select / Combobox。`suggestions?: PersonValue[]` / `suggestionsLabel?: string`(預設「建議」)/ `searchHintText?: string`(預設「輸入關鍵字搜尋」)(2026-09-09):建議人員 = 最近指派 / 同團隊;人員經 `personToSelectOption` 轉成選項後 forward,已選的人回查 `people` + `suggestions`(`directory`)。SSOT `select-menu.spec.md`「遠端搜尋」「Suggestions」。

**為什麼補 `optionsLoading`**:之前 PeoplePicker 沒有這個 prop,consumer 只能在 fetch 完成前傳 `people=[]`——開選單看到的是「沒有人員」,把「還在載入」講成「確定沒有」,語意錯(`../Empty/empty.spec.md`「何時不用」Loading 列)。

---

## 與 Select / Combobox 的分界

| | PeoplePicker | Select | Combobox |
|---|---|---|---|
| 資料類型 | **人員**（含 Avatar） | 任意（可帶圖示 / 描述）| 任意（可帶圖示 / 描述）|
| 單選 / 多選 | 兩者皆支援（value 類型決定）| 單選 | 多選 |
| 視覺 prefix | Avatar（必備） | 可選 startIcon | 無 |
| 底層實作 | Popover + Command + SelectMenu | 自建 listbox（`role="combobox"` div + cmdk SelectMenu，`select.tsx`）,不分裝置同一條(`../Select/select.spec.md`「單一路徑（不分裝置）」) | 自建 listbox（`role="combobox"` div + cmdk SelectMenu + Tag overlay，`combobox.tsx` CustomCombobox）,不分裝置同一條(2026-09-18 移除原生分支,`../Combobox/combobox.spec.md`「單一路徑（不分裝置）」) |
| 搜尋 | 永遠啟用（人名本質）；single = inline-trigger（wrap `<Select searchable>`），multi 預設 panel-top（`searchIn='menu'`，`searchIn='trigger'` opt-in）— 對齊下方「搜尋型態 SSOT canonical」表 | 可選 `searchable`（單選短列表 → inline-trigger only）| 可選 `searchable` + `searchIn='menu' \| 'trigger'`（多選 → 兩種模式）|

**搜尋型態 SSOT canonical**（A1-A5 spec,2026-05-11;2026-05-12 補 PeoplePicker multi `searchIn` opt-in）：

| 型態 | 使用情境 | 元件 API |
|---|---|---|
| **none** | 人少、一眼掃得完(門檻見 `../SelectMenu/select-menu.spec.md`「何時開搜尋」) | 不傳 `searchable` |
| **inline-trigger**(= 觸發欄位內的搜尋框,`searchIn='trigger'`) | 單選 + 需快速 type-and-pick(選完收起);多選 opt-in 時每選一位清空關鍵字、接著打下一位 | `<Select searchable />` / `<Combobox searchable searchIn='trigger' />` / `<PeoplePicker value={person} />`(single = value 非陣列)/ `<PeoplePicker value={[...]} searchIn='trigger' />`(multi opt-in;無 `multi` prop — 單/多選由 value 是否為陣列決定,見「單選 vs 多選」)|
| **panel-top**(= 浮層內搜尋框,`searchIn='menu'`) | 多選 + 連續勾同一批結果(選完關鍵字保留、焦點留在搜尋框) | `<Combobox searchable searchIn='menu' />` / `<PeoplePicker value={[...]} />`(multi default menu)|

關鍵字去留與選完焦點的單一住所 = `../SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」與「A11y 預設」Focus 段;本表只標型態。多選 × inline-trigger 的兩種顯示(頭像堆疊 / 每人一顆標籤)× 已有人 / 還沒選,範例 = `people-picker.stories.tsx`「多人 × 欄位內搜尋」(瀏覽器閘 `scripts/gates/browser/searchable-menu-focus-invariant.mjs` 從 index 讀到它,量焦點、關鍵字、Tag ×、一鍵清空與空值)。

### Trigger display SSOT canonical table(2026-05-15 v3 user verbatim 整理)

**PeoplePicker 是獨立元件,有自己的另一層 SSOT,並非完全繼承 Select / Combobox**。下表標出哪些繼承、哪些 PeoplePicker 自己定義 — **改一處先看本表,違反該層 SSOT = 漂移**。

**讀表方式**:每 row 的設計意圖(canonical)為主體;`file:line` cite 是 drift 防護的實作錨點(改 code 必同步 cite),非要求讀者 trace 實作。

#### A. 元件本質繼承表

| 面向 | 來源 SSOT |
|---|---|
| 單人互動邏輯(open/close/keyboard/搜尋)| **繼承 Select**(只多套一層 Avatar 視覺包裝)|
| 多人互動邏輯(N tag / overflow / inline-search)| **繼承 Combobox**(但 tag 和溢出**換成圓形 avatar 視覺**)|
| Avatar 在 field 內 padding(值見「Avatar 左 inset SSOT」)| **PeoplePicker 自己**(不繼承 Combobox density-dependent 公式)|
| +N 溢出 chip 形狀(**圓形**;stack mode)| **PeoplePicker 自己**(不繼承 Combobox 矩形 tag) |
| 多人 tag 視覺(default `multiDisplay='stack'`:**圓形 avatar 往左疊 2px,疊在一起處挖空分開**,畫法 SSOT = `../Avatar/avatar.spec.md`「頭像堆疊(疊在一起時)」) | **PeoplePicker 自己**(`multiDisplay='pill'` opt-in 才用 Combobox 矩形 Tag pill,見「多選顯示樣式」)|
| 多人 length=1 視覺(降階為 avatar+人名,跟單人視覺一致)| **PeoplePicker 自己**(Combobox 無此特殊)|

#### B. 單人完整 trigger SSOT

| state | trigger 顯示 |
|---|---|
| 空、closed | placeholder「請選擇人員」+ 按空間 ellipsis |
| 選 1 人、closed | avatar + 人名 + 按空間 ellipsis(`person-display.tsx` `PersonDisplay`);滑過 / 聚焦頭像只出名片,**沒有移除 ×**(要清空用 `clearable`)|
| open + inline-search、未選 | input cursor + placeholder「請選擇人員」(trigger empty placeholder,**不**用「搜尋…」)|
| open + inline-search、選 1 人 | input cursor + 該人名 overlay(本人名字當記憶提示,按空間 ellipsis;`select.tsx` `triggerEmptyPlaceholder = placeholder \|\| '搜尋…'` + `showSelectedOverlay` span 顯人名,2026-05-15 Bug 2 fix 改 span overlay 取代原 native placeholder)|

#### C. 多人 length=1 trigger SSOT(降階為單人視覺)

| state | trigger 顯示 |
|---|---|
| closed | avatar + 人名 + ellipsis(= 單人 closed,共享 `PersonDisplay`)。搜尋框在欄位內(`searchIn='trigger'`)時,同一列還有恆在的搜尋框那一格(Combobox `flex-auto`):名字那一格**只拿自己要的寬**、放不下才省略,剩下的給搜尋框(`people-picker-helpers.ts` `getPeoplePickerTagWrapperClass` 第二個參數)。閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs` K4-people-narrow,與同寬單人欄位比(2026-10-07 前兩格平分寬度的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)|
| open + panel-search | avatar + 人名 + ellipsis(panel 內搜尋,trigger 視覺不變)|
| 互動(滑過 / 聚焦頭像,各 state 皆同) | **= 單人**:只出名片,**沒有移除 ×**(§E「互動」列)。降階的是整個單人樣子,不是只換外觀 —— 多人才有的頭像 ×(§D)不帶過來。移除這一位:選單裡取消勾選 / 關鍵字空白時按 Backspace(`../SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard Backspace 列)/ `clearable` 的一鍵清空。2026-08-02 至 2026-12-01 這裡有 ×(滑過頭像出現、單人欄位沒有,user 2026-11-30 截圖;BL-098),閘 `scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs` |
| open + inline-search | avatar + **input cursor**(原本人名位置被輸入區取代;**因 avatar 仍可見,placeholder 永遠空,只剩 cursor** — 對齊 §E 「avatar 存在 → placeholder 空」rule,避免視覺重複造成混亂)。實作:Combobox 以 `tagRenderer` 第三個參數 `ComboboxTagRenderState.searchActive`(欄位內搜尋框開著)告訴本元件,這時那一格只畫頭像、名字的位置空出來(`person-display.tsx` `PersonDisplay` 的 `nameYielded`:頭像到名字之間同一個 `gap-2` 留著,搜尋框剛好從原本名字那條線開始;外層不撐滿,`people-picker-helpers.ts` `getPeoplePickerTagWrapperClass` 第二個參數)。2026-10-07 前這一列有寫、程式沒做:打字時畫成「Alice Chen bo」(待辦總帳 K4,閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs`)。**讓位不改欄寬**:名字原本的寬(連同後面那個插入點)併進搜尋框那一格(Combobox `yieldedTagText`,看不見的量尺)—— 依內容寬(`width="hug"`)的欄位打開、打的字沒超過名字之前欄寬都不變(同日驗證回報:沒有這一格時打開就縮 69px、× 與箭頭往左跳;與「不限」同一條,`../SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」)|

#### D. 多人 length≥2 trigger SSOT(avatar stack 視覺)

| state | trigger 顯示 |
|---|---|
| closed | **圓形 avatar stack(往左疊 2px、疊在一起處挖空,見 `../Avatar/avatar.spec.md`「頭像堆疊(疊在一起時)」)+ 圓形 +N 溢出 chip**(本來放人名的地方不放人名)|
| open + inline-search、**未選**(length=0)| input cursor + placeholder「請選擇人員」(trigger empty placeholder,**不**用「搜尋…」)|
| open + inline-search、**已選**(length≥2)| **avatar stack + 圓形 +N + input cursor 在 +N 的右側**(空的搜尋框只佔一個插入點寬,stack 跟 +N 不動;打的字放不下時頭像收進 +N 讓出打字的位置 —— 頭像數公式先扣搜尋框的量尺寬,`../Combobox/combobox.spec.md`「欄位內搜尋框的寬度」,2026-09-30;cursor 接在 +N 後;empty search 不顯 placeholder,純 cursor。Combobox 欄位內搜尋框恆為 Tag 區最後一格,見 `../Combobox/combobox.spec.md`「邊界案例」Empty)|
| open + panel-search、已選 | avatar stack + 圓形 +N(searchbox 在 panel 內,trigger 視覺不變)|

`MultiPersonDisplay`(頭像疊)放在 PeoplePicker 以外、直接放進一段文字的行框裡時(例:水平 DescriptionList 的值),整個頭像疊靠行頂、佔滿第一行、不撐高那一行(`person-display.tsx` 根元素 `align-top`;規則與修前實量見 `../DescriptionList/description-list.spec.md`「標籤與值的對齊」做法第 2 點)。

#### E. 共享 SSOT(單人 ↔ 多人 length=1 必對齊)

| 共享項 | SSOT owner |
|---|---|
| Avatar 左 inset | 本 spec「Avatar 左 inset SSOT」段 |
| Avatar+人名視覺 | `person-display.tsx` `PersonDisplay`(共享 renderer:單選 `selectedItemRenderer`、多人 1 位 `tagRenderer`、`MultiPersonDisplay` 剩 1 人的回退都畫它)|
| 互動:滑過 / 聚焦頭像只出名片,**不出移除 ×** | 單人那一份 —— `person-display.tsx` `PersonDisplay` **型別上不收 `onRemove`**(再傳進去 `npm run build:lib` 紅;型別對照組 = `people-picker.stories.tsx` 的 `@ts-expect-error`);瀏覽器閘 `scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs`(編輯態滑過頭像,單人 vs 多人 1 位:兩格都沒有移除鈕、頭像那一塊逐像素相同;對照組 = 在多人 1 位那格放回 × 必紅)|
| 人名按空間 ellipsis,放不下時滑過看全名 | `person-display.tsx` `PersonDisplay` 名字那一格 `TruncatedText` |
| Placeholder ellipsis(inline-search active 時)| `field-wrapper.tsx#bareInputStyles` 含 `truncate` |
| Empty-state inline-search placeholder(未選時 → trigger empty placeholder) | `select.tsx` `triggerEmptyPlaceholder = placeholder \|\| '搜尋…'` / `combobox.tsx` CustomCombobox 欄位內搜尋框(空值也渲染,`placeholder` 屬性顯示 trigger empty placeholder;2026-09-30 修正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)|

**Avatar-presence → placeholder 規則(2026-05-15 user verbatim「只要有 avatar 存在,placeholder 都是空的,只會出現 cursor,這樣才不會造成混亂」)**:

| 場景 | avatar 是否可見 | placeholder 行為 |
|---|---|---|
| 單人 inline-search、已選、open | ❌(input **取代** avatar/name,avatar 消失)| 該人名以 span overlay 顯示(memory aid)— `select.tsx` `triggerEmptyPlaceholder` / `showSelectedOverlay`(2026-05-15 Bug 2 fix 改 span overlay)|
| 單人 inline-search、未選、open | ❌(從來沒 avatar)| placeholder = **trigger empty placeholder「請選擇人員」** |
| 多人 inline-search、length≥1、open | ✅(avatar/stack 仍在,input 在 trailing)| **placeholder = '' 純 cursor**(避免跟 avatar 重複)|
| 多人 inline-search、length=0、open | ❌(empty)| placeholder = **trigger empty placeholder「請選擇人員」** — `combobox.tsx` CustomCombobox 欄位內搜尋框(2026-09-30 起真的渲染,見上表 Empty-state 列)|

**規則一句話**:`placeholder = (visible_avatar_exists) ? '' : (selectedLabel ?? triggerEmptyPlaceholder)`。

**搜尋預設模式(2026-05-15 原記 user 拍板〔UD-J37〕,查無原話 —— 2026-12-22 改標 AI 推導,BL-269)**:多選系列 default `searchIn='menu'`(panel-top search)。`searchIn='trigger'` 為 opt-in。Single mode 永遠 inline-search(Select 慣例)。

#### F. Cell-edit ↔ Field-edit 一致性 invariant

`MultiPersonCell` / `PersonCell`(`cell-registry.tsx` cell-as-input,DataTable)+ form context PeoplePicker **包同一個元件**,所以 §B/§C/§D 規則對兩 surface 都成立。差別只在 padding 機制(共 §E)— 兩 surface 都產出 12px inset,**禁分歧**。

**觸控也沒有例外(2026-12-20 起)**:觸控上兩個 surface 都跟桌機一樣照 §B/§C/§D(user 原話與經過見「觸控裝置」段)。cell 觸控編輯開的是與桌機同一套自訂浮層(Combobox 沒有觸控原生路徑,見 `combobox.spec.md`「單一路徑(不分裝置)」),已選成員在浮層裡打勾、可再點取消(2026-09-18 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

**改 PeoplePicker 視覺前必查本表,動 trigger render / placeholder / overflowShape / tagWrapperClassName 前先 cite 對應 row。** Hook `post_edit_contract_dispatcher.sh`(lib `_peoplepicker_ssot_drift.sh`)寫入當下擋:三支檔(people-picker.tsx / person-display.tsx / combobox.tsx)這次新增的行動到這些名稱,而這次寫入沒附本表 §A–§F 的引用、該行或上一行也沒有 → 擋。

**Avatar 左 inset SSOT**:single trigger / multi stack 第一個 avatar 距 trigger.left = **12px 固定**(不隨 size / density 漂移)。實作:PeoplePicker form context + 有 tag → `cn(className, '!px-[var(--field-px)]')` inject 12px override 到 Combobox Field wrapper,**覆蓋** Combobox `tagPadding[size]` density-dependent calc 公式(該公式在 default lg + 全 comfortable 共 4/6 組合漂離 12px,故報廢改固定值;推導史詳 git log 2026-05-13);`tagAreaPaddingLeftPx={undefined}` 不再 +8 magic。Cell context 不 inject:無框款的左右內距 = `--table-cell-px` − `--field-border-width`,第一個頭像在格子左緣往內 `--table-cell-px`(= 表頭字;2026-11-25 前內距寫 `--table-cell-px`、頭像在 13,`../Field/field-controls.spec.md`「Field 框架地圖」的「軸一 `mode`(4)× 軸二 `variant`(2)」那句)。固定 inset 讓 avatar 與其他 Field control 的文字起點共享同一水平節奏，不被 density 改寫。

**判準**：
- **選人 → PeoplePicker**（不用 Select / Combobox 代替，失去 Avatar 視覺）
- **非人員單選 → Select**
- **非人員多選 → Combobox**

**常見誤解**:(1)「PeoplePicker 只是 Combobox + avatar 皮」— 它有自己一層 SSOT(avatar 12px 固定 inset / 圓形 +N chip / avatar-presence placeholder 規則),見上方 §A 繼承表;(2)「拿來展示 team 名單」— 它是選擇器,純展示用 `MultiPersonDisplay` / `ProfileCard`(見禁止事項)。

---

## 觸控裝置

**單人**(wrapped Select)與**多人**(wrapped Combobox)都不分裝置,只有自建浮層一條路(`../Combobox/combobox.spec.md`「單一路徑（不分裝置）」)。**Display 層與桌機同 SSOT — 「Trigger display SSOT canonical table」§B-§D 對觸控同樣成立**(2026-08-05 user 回答 AI 選項題的原話「你能確保完全不動到桌機，然後手機上自動把多選 people picker 改成 combobox的型態？基本上所有樣式互動都是combobox 的SSOT,不要再另外造輪子」;單人分支照同一原則延伸 = AI 推導,2026-12-06 knowledge-prune 補原話;先前 native 分支硬編碼純文字/文字 Tag,手機 edit 單人無 avatar、多人掉回矩形 pill = canonical 違反,已修):

- **單人 edit**:avatar + 人名,點欄位開同一套清單(搜尋、頭像都在)
- **多人 edit → 跟桌機一樣(2026-12-20 改;取代 2026-08-05 的自動降階 pill)**:觸控多選不看裝置,照 consumer 給的 `multiDisplay` —— 預設頭像堆疊 + 圓形 +N,移除 × 照桌機是滑過才出現(觸控上點一下就是滑過,`../../styles/base.css` 的 hover 變體,BL-006);明寫 `multiDisplay='pill'` 時手機與桌機都是 pill。form / table-cell / inline-edit / toolbar 都一樣,沒有觸控分支。**user 原話**(2026-12-20,逐字,協調者 session 9ad80e37;回答協調者的選項題「乙:改成跟桌機一樣，用頭像疊在一起顯示。缺點是在手機上比較容易誤刪。」):「改成跟桌機一樣」。這則**取代**前一個決定:2026-08-05 觸控多選在 form surface 自動降階為既有 `multiDisplay='pill'`、table-cell / inline-edit / toolbar 維持 stack(那次的原話見上段「你能確保完全不動到桌機，然後手機上自動把多選 people picker 改成 combobox的型態？基本上所有樣式互動都是combobox 的SSOT,不要再另外造輪子」;當時的理由是 stack 的移除鈕要滑過才出現、觸控沒有滑過,而讓每個 avatar 恆顯 X 視覺過載 —— 前半句在 2026-12-04 觸控也有滑過之後不成立)。**已知代價**(選項題裡寫明「缺點是在手機上比較容易誤刪」,user 照選):移除 × 平時透明,手指直接點到 × 的位置時 × 現身與移除同時發生,比 pill 容易誤刪。
- **移除與新增**:pill 上的 X 照常可點(移除成員);新增成員是點欄位開同一套自訂浮層(Combobox 沒有原生路徑,見 `combobox.spec.md`「單一路徑(不分裝置)」;2026-09-18 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)
- **選單**:單人與多人在觸控上開的都是與桌機同一套自建浮層,avatar + description 選項照常(本段 2026-10-21 更正的原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)
- 一鍵清空 X(`clearable`):與桌機同一個觸發區,觸控同樣可用

---

## PersonValue 型別

```tsx
type PersonValue = string | PersonData

interface PersonData {
  name: string
  avatarUrl?: string
  description?: string
  status?: AvatarProps['status']  // 'online' | 'busy' | 'do-not-disturb' | 'away' | 'offline'(五種形狀見 ../Avatar/avatar.spec.md「Status 形狀(五態)」)
  statusMessage?: React.ReactNode
  id?: string
  employeeNumber?: string
  fields?: { label: string; value: string }[]
  onViewProfile?: () => void
  onChat?: () => void       // 名片上的傳訊息鈕
  onCall?: () => void       // 名片上的語音通話鈕(按下直接撥出)
  disabled?: boolean        // 選單裡這一位不能選(見「邊界案例」停用某一位)
  disabledReason?: string   // 停用的原因
  actionStates?: { chat?, call?, viewMore?: { disabled?, disabledReason? } }  // 名片上個別停用某一顆動作(BL-185,見 profile-card.spec.md「View More」)
}
```

- **簡單用 string**：只有名字（fallback 顯示 initials）
- **完整物件 `PersonData`**：name + avatar + presence 狀態 + 狀態訊息 + 員工 ID + 自訂欄位 + profile 跳轉（展示完整 ProfileCard，對齊 `avatar.spec.md`「Avatar HoverCard 原則(DS-wide canonical,必遵守)」；SSOT 型別見 `person-display.tsx` PersonData）

---

## readonly / disabled

與其他 Field 一致：
- **readonly**：顯示選中人員（Avatar + Name），無 dropdown trigger、無搜尋；avatar hover ProfileCard 保留（純展示仍可查閱人員資訊）
- **readonly 的焦點**(2026-11-11):外框本身不是 tab stop,頭像才是(開名片卡)—— 鍵盤聚焦頭像 = 頭像自己的全域 2px 外描邊,**欄位邊框不亮**(一個 tab stop 一個指示器;修前 `focus-within` 讓頭像外描邊 + 欄位邊框兩個同時出現);滑鼠點頭像兩者都不畫(唯讀欄位滑鼠點不變,規則 `../Field/field-controls.spec.md`「Focus 行為」readonly 段)
- **disabled**：灰化整個 field，不可互動——含 avatar dim（host-controlled opacity）+ 抑制 avatar ProfileCard hoverCard（無 HoverCard wrapper / 無 tab stop；2026-07-14 修，原 hoverCard 未抑制 falsify「不可互動」）

---

## 禁止事項

- ❌ 用 PeoplePicker 選非人員（部門 / 專案 / 類別）——那些用 Select / Combobox
- ❌ 在 readonly 模式顯示搜尋或 dropdown——readonly 是純展示
- ❌ 多選情境強制單選（限制 value.length === 1）——真的只選一個就用 PeoplePicker 的單選
- ❌ 把 PeoplePicker 當 Team Member 展示元件用（不選人、只看名單）——用 `MultiPersonDisplay`(頭像堆疊)或自訂 list
- ❌ 不搭配 Avatar 視覺（純文字名字）——失去 PeoplePicker 存在的理由，直接用 Select / Combobox（例外：多人 pill 可用 `pillShowAvatar={false}`，選單裡仍有頭像）

---

## Anatomy story 結構

PeoplePicker 是 **composite Field Control**(Field shell + Avatar + SelectMenu),anatomy 採 DS 標準結構:

- `Overview` —— 組成、值與回傳格式、人員資料、常用屬性
- `Inspector` —— 互動式 prop 試玩(`mode` × `size` × `disabled` 即時切換,搭 `SAMPLE_PEOPLE` fixture)。對齊全部同類 composite Field Control(Combobox / Select / SelectMenu / DatePicker / TimePicker / NumberInput / LinkInput 皆有 Inspector)的 DS 慣例,單組合即時試玩 prop。
- 標準 `SizeMatrix` / `StateBehavior`(頭像放不下、唯讀時查看名片)/ `Accessibility`
- 省略 `ColorMatrix`:欄位外框的顏色看 Field 設計規格、選單列看 Menu 設計規格的同名對照表(§A 繼承表),理由寫在 anatomy 檔首;四種模式看 Field 展示 `ValueInsteadOfControl`

---

## ref / props 轉發例外說明

PeoplePicker 是 **composite 元件**(內部 wrap `<Select>`(single)/ `<Combobox>`(multi)),其主 API 為 declarative(value / onChange / size / mode / people...)。**有套 `forwardRef` + HTML root props spread**(codex P2 fix 2026-05-07 v15.10,`people-picker.tsx#PeoplePicker` 的 `forwardRef` 與 `...rest`):

- **forwardRef + 單一 root**:`PeoplePickerProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'>`,ref 與 `...rest`(`id` / `data-testid` / `onBlur` / `onFocus` / `aria-*` 等 HTML root props)forward 到內部 trigger 容器(readonly/disabled root div、或 wrapped Select / Combobox 的 root),對齊 DS 既有 Combobox / Select 慣例
- **`onChange` 走 Omit**:本元件 onChange 用 `(value: PersonValue[]) => void` custom signature,跟 HTMLAttributes onChange 衝突,故 Omit
- **API 邊界明確才是 composite 價值**:PeoplePicker 暴露的是「選人」語意,不是「彈出選單 + 搜尋 + 渲染頭像」的 DOM 細節。若 consumer 需要更細的 DOM-level 控制,該用底層 Popover + Combobox 自組,不該透過 PeoplePicker

`displayName = 'PeoplePicker'` 保留,無 `asChild`(composite 不是 Slot-compat)。

---

## 邊界案例

- **清單的高度上限(`maxHeight`,2026-11-24)**:人員帶 `description`(例:職稱、信箱)時是兩行列,預設上限用兩行列的半列原則(標準密度 5.5 列,最後一個人切在半列);沒有說明時照單行列;傳 `maxHeight`(數字 px 或字串)取代預設、不超出可用高。單選轉給 Select、多選轉給 Combobox,最後到 SelectMenu(`../SelectMenu/select-menu.spec.md`「清單的高度上限」);理由與公式住 `../Command/command.spec.md`「清單捲動上限(半列原則)」。
- **選單浮層的最小寬度(`minWidth`,2026-11-26,產品 canary 回報 C1)**:單選轉給 Select、多選轉給 Combobox,最後到 SelectMenu;只能把下限往上拉(有效下限 = max(觸發欄位寬, 15rem, minWidth)),規則住 `../SelectMenu/select-menu.spec.md`「視覺 vs 語意」。分組(`groups`)本元件不收:人員資料(`PersonData`)沒有 `group` 欄位,要分組得先定人員資料的分組欄位,不在本次範圍。
- **放入表單(`useFormValidation`,2026-11-26,產品 canary 回報 C25)**:`<PeoplePicker {...form.getInputProps('reviewers')} />` 單選與多選都支援(`../Field/form-validation.spec.md`「v1 邊界」(a))。`name` 是明列的參數,只轉給編輯中的 Select / Combobox(掛在可聚焦的觸發欄位,規則 8 靠它定位);value / onChange / onBlur / onKeyDown / data-* 經其餘屬性轉下去,所以規則 2 / 4 / 8 走的是 Select / Combobox 那一條。檢視 / 唯讀 / 停用不掛 `name`(沒有可聚焦的欄位)。單選 / 多選由 `value` 的形狀決定(陣列 = 多選),而表單裡的值與 onChange 一律是陣列:單選要在展開之後蓋上 value:`<PeoplePicker {...form.getInputProps('owner')} value={form.values.owner[0] ?? null} />`(`people-picker.tsx` 的 `isMulti` 與 `handleSingleChange`)。閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` 的 B-popup(單選、多選打開彈出層不提早報錯)與 C-people-focus(送出失敗焦點落在第一個錯誤欄位),對照組 `people-picker-drops-name`。
- **Disabled**:`disabled` → `resolvedMode='disabled'`(`useResolvedFieldMode`),走獨立 static-display 分支(`people-picker.tsx`「readonly / disabled」段)——渲染靜態 `<div>` 包 `MultiPersonDisplay` / `PersonDisplay` + `ItemSuffix` ChevronDown 類型身份 indicator(2026-06-26:disabled 保留 chevron、readonly 不顯示;naked variant 依 `showDisplayEndIcon`),**不** wrap Select / Combobox、無 dismiss X、無 inline-search input。token 走 M24 state precedence(`text-fg-disabled`,含 chevron)。
- **停用某一位(`PersonData.disabled` + `disabledReason`,2026-12-03,BL-059)**:user 2026-11-29「人員要可以停用吧？記得這個要做不要漏掉，但不一定要這版上」。例:休假中不可指派。人員資料帶 `disabled`(與原因)→ 轉成選項的 `disabled` / `disabledReason`(`people-picker-helpers.ts` `personToSelectOption`;單選 Select、多選 Combobox 同一支),行為與長相照選單停用項同一套:帶原因的方向鍵停得到、不能選,停到或滑過時原因出在選項右側(Tooltip),讀屏固定念;沒原因的照舊跳過;原因不寫進 `description`(`../SelectMenu/select-menu.spec.md`「邊界案例」Disabled option,行為 owner `../Command/command.spec.md`「邊界案例」Disabled item)。只影響選單裡那一列:已選值的顯示不變。頭像照既有規則:不變暗(`../Menu/menu-item.spec.md` `startContent` 段「與 `avatar` 不變暗的分界」)、滑過照出名片(`../Avatar/avatar.spec.md`「Avatar HoverCard 原則」人員頭像一律觸發;頭像是名片的觸發點,不是選項本身)【AI 推導:兩條既有規則套到停用列】。範例 `people-picker.stories.tsx`「停用某位成員」。
- **Loading(async people fetch)**:`optionsLoading`(2026-09-08 補轉發、09-09 改名,見「Loading」段):選單內僅空清單時載入列、觸發點不轉圈。**禁**再用 `people=[]` 假裝 loading(會顯示「沒有人員」,語意錯);`loading` 是值處理中(觸發點轉圈),不是名錄載入。
- **Empty(no search results)**:`emptyText` 預設「沒有人員」(見「搜尋」段;渲成一列 `MenuItem message`,不用 `Empty`);只在真的沒有任何可選時 —— 遠端搜尋還沒打字是建議群組或「輸入關鍵字搜尋」;無 creatable mode(人員不可建立)。
- **Empty(no value selected)**:single mode → trigger 顯 placeholder「請選擇人員」;multi mode `value=[]` → trigger 同 placeholder(無 avatar stack 渲);詳「Trigger display SSOT canonical table」B-D 段。
- **`people` 清單變動(async fetch 後更新)**:已選 value 顯示不依賴 `people` 查找 — display 路徑直接渲染 value 自帶資料;edit 路徑回查 `people` 與 `suggestions`(兩邊都有 `id` 比 `id`,否則比姓名),查不到降級為值自己帶的資料或純名字 string(initials fallback),不報錯(`people-picker-helpers.ts#indexPeople`)。選單選項即時跟隨 props 重渲。
- **同名的人**:名單裡有兩位以上同名時,每一位都要給 `PersonData.id`,才選得到、也才標得出已選的是哪一位;沒給 `id` 的同名項目無法分辨(比姓名,取第一位)。只有同名的那幾位改用 `id` 當選項的識別值,`name` 表單送出的也是它;其他人照舊是姓名。依據(顯示的字會重複時,由使用端給唯一的識別值):[MUI Autocomplete](https://github.com/mui/material-ui/blob/b38a4ad20d69ca9ab4a9f9e8630eb5fbe33000f8/packages/mui-material/src/useAutocomplete/useAutocomplete.d.ts#L197-L198)「This can be useful when the labels of options are not unique (since labels are used as keys by default).」;[Fluent UI Option](https://github.com/microsoft/fluentui/blob/5c5f85992e8ceef8187f985a5d7fe58bd1ddc024/packages/react-components/react-combobox/library/src/components/Option/Option.types.ts#L23-L25)「Defines a unique identifier for the option.」「Defaults to `text` if not provided.」;[cmdk](https://github.com/pacocoursey/cmdk/blob/dd2250ed608443e8f32bafc5fa2d1d07a3746aa3/README.md#L214)「You should provide a unique `value` for each item」。(user 沒有拍板過這一條。)閘:`scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs` 原始碼段。
- **頭像堆疊放得下幾顆**:量的是頭像那一格分到的寬 —— 父層的內距、同排的標籤都已扣掉,`+N` 一定完整留在欄位裡;依內容寬(`width="hug"`)時改算容器分得給它的寬(`avatar-stack-overflow.ts` `measureStackAvailablePx`)。
- **RTL**:不支援；全域 LTR-only compatibility contract 見 `packages/design-system/README.md#compatibility-matrix`。avatar overlap / inset 不在本檔另立支援決策。
- **Dark mode / density**:Avatar 12px inset 固定不隨 density 漂移(PeoplePicker own,見「Trigger display SSOT canonical table」§E + Avatar 左 inset SSOT 段);其他走 Field + SelectMenu SSOT。

---

## 相關

- `./person-display.tsx` — PersonValue 的顯示元件（Avatar + Name，readonly / DataTable cell 用）
- `../Select/select.spec.md` — 非人員單選的對應元件
- `../Combobox/combobox.spec.md` — 非人員多選的對應元件
- `../SelectMenu/select-menu.tsx` — PeoplePicker edit mode 的浮層選單（內部消費）
- `../Avatar/avatar.spec.md` — 選項與已選值的 Avatar 視覺
- `../ProfileCard/profile-card.spec.md` — 純顯示人員資訊的對應元件（非選擇器）
- `../Field/field-controls.spec.md` — Field Control 共用規則

## A11y 預設

**ARIA / Pattern**:對齊 [W3C ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/patterns/) 對應 pattern。

**Keyboard 行為**:

- Tab — focus trigger
- Enter / Space — 開啟 picker
- 字母鍵 — type-ahead 搜尋
- ↑/↓ — 導覽 people
- Enter — 選擇 / 取消選擇
- Tab / Shift+Tab(picker 開著)— **single**(包 `<Select searchable>`):選定反白那一位 → 收起 → 焦點走到觸發欄位的下一個 / 上一個可 Tab 元素;**multi**(包 `<Combobox>`):行為不變,預設 panel-top 搜尋時 Tab 在面板裡繞圈(搜尋框 → 清單 → 全選),`searchIn='trigger'` 時焦點在欄位內、Tab 照 DOM 順序走(觸發欄位已是頁面最後一格時會走進浮層,2026-09-30 實測)。規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」;單選的細節與 W3C 出處見 `../SelectMenu/select-menu.spec.md`「A11y 預設」(來源 = 待辦總帳 B11)
- →(選單清單裡的頭像名片)— 每一位的頭像(名片觸發點)**不在 Tab 路上**(09-25 前多選浮層 4 人 = 4 站);多選浮層內搜尋時,插入點在字尾按 `→` 進反白那一位的頭像(名片浮出),`←` 回搜尋框;頭像上 ↑↓ / Home / End 回搜尋框並移反白、Tab / Shift+Tab 一下離開清單、Enter / Space **不**選這一位。2026-09-25 待辦總帳 B9 路線乙,user 逐字「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」;按鍵表住 `../Command/command.spec.md`「A11y 預設」(鍵盤路由 Command 提供,本元件不另寫)。欄位裡已選人員的頭像 / 移除 ×(stack)照 Combobox Tag 移除契約(`../Combobox/combobox.spec.md`「Tag 操作」),不在此列;「+N」浮出清單裡的人員 Tag × 也是同一條:本元件的 `renderHiddenTag` 用 Combobox 給的第二個參數 `onRemove` 移除(2026-09-30 前自己呼叫 `onChange`,跳過焦點接力 → 焦點掉到 body;搜尋框握著焦點時按它,焦點也被搬走,實測)

**Focus**:single mode 包 `<Select searchable>`,規則同 Select spec「Focus」段(2026-09-10 更正兩次;user 問「people picker 明明是可以打字的輸入框，按照畫框原則在此情境是要畫成外框的嗎？」與「Combobox 和 select 這兩大類的鍵盤焦點是否設計不一致？」):**開啟時**是可打字的插入點控件 → 不畫外框、Field wrapper 邊框轉色;**選完(Enter / 點選)浮層關閉後**輸入框卸載、觸發器顯示已選人員並拿回焦點 —— 此時同樣只有邊框轉色、**不畫外框**(Field 家族一致;multi mode 開著時焦點留在搜尋框(浮層內或欄位內),滑鼠點選與 `Enter` 相同,規則 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段;插入點控件本來就沒有外框)。浮層開著時欄位外框一律維持聚焦的框,不看焦點在欄位內還是浮層內(single / multi 都是;唯一出處 `../Field/field.spec.md`「Field state machine SSOT」的「欄位自己的浮層開著」)。focus management 由元件 own。閘:`virtual-cursor-modality-invariant.mjs` G 段。

移除已選人員後的 focus order 消費 Combobox collection contract：下一個 remove control → 前一個 → owner combobox trigger，禁止 focus 掉到 `body`(實作全 DS 一支 `../../lib/collection-removal-focus.ts`,2026-10-01)。Stack avatar remove button 必保留 `data-collection-remove` marker 供 owner 統一接管。移到只剩 1 位時那一位降階成單人樣子、沒有 ×(§C「互動」列),下一個 / 前一個都沒有 → 焦點回欄位(範例 `people-picker.stories.tsx`「移除焦點接力驗證」)。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `combobox.spec.md`
- `select-menu.spec.md`
