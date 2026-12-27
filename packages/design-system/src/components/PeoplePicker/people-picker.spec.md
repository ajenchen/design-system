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

**實作基礎**：單選包 `<Select searchable>`、多選包 `<Combobox>`(頭像堆疊與每人一顆標籤皆同;`people-picker.tsx` 檔頭),已選值用 `PersonDisplay`(Avatar + Name)畫。Popover、Command(cmdk)、SelectMenu 是那兩個元件內部的下層細節,PeoplePicker 不直接 import / render 它們。所以本文件沒寫到的開關、鍵盤、清除、讀取、觸控,單選照 Select、多選照 Combobox。

共用規則見 `../Field/field-controls.spec.md`。本文件只記錄 PeoplePicker 特有的原則。

## Controlled-only rationale(Dim 26)

本元件採 **controlled-only**:`value` + `onChange`,不支援 `defaultValue`。多選跟隨內部的 `Combobox`(理由見其 spec「Controlled-only rationale(Dim 26)」段);單選包的 `Select` 雖然兩種都支援,本元件刻意不開放 `defaultValue`,讓單選與多選的用法一致。未來要改 dual-mode 需自 primitive 層引入 `useControllable`(`hooks/use-controllable.ts`),屬 major API 擴充。

**Layout Family**：本元件是 `components/Field/field-controls.spec.md` 所擁有的 **Family 4（Field control layout）** 消費者。結構繼承其 `fieldWrapperStyles + [startIcon?] [<editable>] [endAction?]` 規格,視覺對齊 Family 1（Menu item）讓 SelectMenu trigger + options 連續一致。

### 選單的開關:`defaultOpen` + `onOpenChange`,沒有受控 `open`

跟內部的 Select、Combobox 一樣:開關由控件自己管,產品只給一開始開不開、收開關通知。理由與什麼時候用哪一個見 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」,不能從外面控制是因為搜尋字、鍵盤與焦點要跟著開關一起處理(`../Combobox/combobox.spec.md`「Open-pair rationale」)【AI 推導】。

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
| 選的不是人（狀態 / 類別 / 專案 / 部門）| 一個用 `Select`、多個用 `Combobox` | PeoplePicker 靠頭像辨識,非人員沒有頭像可認;五個元件之間怎麼選見 `../Select/select.spec.md`「何時不用」 |
| 只顯示單一人員（不需選擇）| `PersonDisplay`（頭像加名字）| PeoplePicker 是選擇器；完整資料由滑過頭像才出現的 `ProfileCard` 顯示 |
| 顯示整個 team 成員列表 | `MultiPersonDisplay`(頭像堆疊)/ 自訂 list | PeoplePicker 是「選人」介面，不是「展示 team」 |

---

## 單選 vs 多選

透過 `value` prop 的類型決定：

| 模式 | value 類型 | 視覺 |
|------|-----------|------|
| 單選 | `PersonValue \| null` | Field 顯示單一 Avatar + Name |
| 多選 | `PersonValue[]` | default `multiDisplay='stack'`:Avatar 疊合陣列;`multiDisplay='pill'` opt-in:每人矩形 Tag pill |

**判斷**:這件事同時只有一個人(「這個 task 指派給誰」「文章作者」)→ 單選;可以有好幾個人(「選擇 reviewers」「加入 channel 的成員」)→ 多選。

### 多選顯示樣式(multiDisplay)

三個顯示參數只管多選,單選忽略(jsDoc SSOT 見 `people-picker.tsx` `PeoplePickerProps`):

- `multiDisplay='stack'`(default):Avatar 疊合 + 圓形 `+N` overflow、不可 wrap。
- `multiDisplay='pill'`(opt-in):每人矩形 Tag pill、可 wrap(對齊 Combobox tag-input idiom:人多時可換行,每人一顆可單獨移除)。
  - `pillShowAvatar`(default `true`):`false` → 純文字 pill(對齊 Tag 元件 `avatar` prop SSOT)。
  - `pillWrap`(default `true`):pill 換行(對齊 Combobox `wrap` prop)。

搜尋的三段字各管各的,不互相代用:

- `searchPlaceholder`:搜尋框的提示字(只在多選、浮層內搜尋時用得到,見「搜尋」)。
- `searchAriaLabel`:浮層內搜尋框(`searchIn='menu'`,多選預設)的讀屏名稱。欄位內的搜尋框(單選,與多選 `searchIn='trigger'`)用欄位自己的名稱(`aria-label` / Field label);多選兩者都沒有時才退回 `searchAriaLabel`,單選沒有這個退路(Select 不公開它)。規則住 `../Select/select.spec.md`「ARIA / Pattern」與 `../Combobox/combobox.spec.md`「單一路徑（不分裝置）」。
- `emptyText`:只負責搜尋不到人時的那一列。

---

## 搜尋

PeoplePicker 永遠支援搜尋（內部使用 `Command` / cmdk）——因為人員清單通常規模較大且使用者記得人名關鍵字（符合 Select spec「Searchable 開啟判斷」的「label 性質」主判準：人名是獨特關鍵字）。

- **搜尋 placeholder**：預設「搜尋人員…」，可透過 `searchPlaceholder` 覆寫。**僅 multi 模式 panel-top search（`searchIn='menu'`，default）生效**——single mode wrap `<Select searchable>` 走 inline-trigger 搜尋，提示取自 `placeholder`（Select 無 searchPlaceholder prop）；multi `searchIn='trigger'` inline 搜尋同理走 placeholder 規則（見「Trigger display SSOT canonical table」§E）
- **空狀態**：預設「沒有人員」,透過 `emptyText` 覆寫;渲成選單的一列 `MenuItem message`(與 1 筆結果等高、無最小高度、不用 `Empty`),SSOT `../SelectMenu/select-menu.spec.md`「Empty state」

---

## 一鍵清空(clearable)

`clearable` 機械轉發 wrapped Select(single)/ Combobox(multi)。× 的位置、何時出現、清完收不收、焦點,全欄位家族一條,住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」與 `../Field/field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」段。套到本元件:

- **單選**(= 能打字的單選):× 只打了字也出現、清完收起,回到 placeholder(`../Select/select.spec.md`「Clearable」);wrapper 把基座 clear 的空字串映射為 `onChange([])`,不進 people 回查(fallback 會產生空名假人員)
- **多選**:一次清除所有已選人員、清完不收(`../Combobox/combobox.spec.md`「全部清除」),與 per-chip 移除並存
- **何時開**:照 `../Select/select.spec.md`「Clearable」的「何時開」——「無選擇」是有效狀態(選填人員欄位如觀察者 / 可清的人員 filter)開;必須有人(assignee 必填)不開
- 只在 edit 模式顯示;readonly / disabled 不渲(基座行為)

---

## Loading(2026-09-08 補轉發;2026-09-09 拆成兩個字:AI 建議、user 採納,原話「Props改名照你建議，確保符合我們一致的設計語言且不違背世界級的設計即可」)

兩個 prop 都機械轉發 wrapped Select(single)/ Combobox(multi),行為 SSOT 在基座:

- `loading` = **這個值**(指派的人)在讀取 / 驗證 / 儲存:觸發點轉圈,選單照常可開。住 `../Field/field-controls.spec.md`「Loading state」。
- `optionsLoading` = **人員名錄**在抓:只在選單內,觸發點不轉圈。住 `../SelectMenu/select-menu.spec.md`「Loading」。**名錄還在抓時不可以傳 `people=[]` 代替** —— 開選單會看到「沒有人員」,把「還在載入」講成「確定沒有」(`../Empty/empty.spec.md`「何時不用」Loading 列)。
- `optionsError` = 人員名錄抓失敗:轉給 SelectMenu,清單裡一列「選項載入失敗，請重試」,欄位不變紅。住 `../SelectMenu/select-menu-load-error.spec.md`。

遠端搜尋名錄(人數多、只能問伺服器)的 `filterOption` / `onSearchChange` / `suggestions` / `suggestionsLabel`(預設「建議」)/ `searchHintText`(預設「輸入關鍵字搜尋」)同樣原樣轉發,SSOT `../SelectMenu/select-menu.spec.md`「遠端搜尋」「Suggestions」。本元件特有:`filterOption` 的函式收到的是 `people` 裡那一位,不是選項;建議人員 = 最近指派 / 同團隊;人員經 `personToSelectOption` 轉成選項,已選的人回查 `people` + `suggestions`(`directory`)。

---

## 與 Select / Combobox 的分界

| | PeoplePicker | Select | Combobox |
|---|---|---|---|
| 資料類型 | **人員**（含 Avatar） | 任意（可帶圖示 / 描述）| 任意（可帶圖示 / 描述）|
| 單選 / 多選 | 兩者皆支援（value 類型決定）| 單選 | 多選 |
| 視覺 prefix | Avatar（必備） | 可選 startIcon | 無 |
| 底層實作 | 單選包 `<Select searchable>`、多選包 `<Combobox>` | SelectMenu 浮層(`select.tsx`) | SelectMenu 浮層 + Tag(`combobox.tsx`) |
| 搜尋 | 永遠啟用（人名本質）；型態見下表 | 可選 `searchable`（只有 inline-trigger）| 可選 `searchable` + `searchIn='menu' \| 'trigger'` |

三者都不分裝置,只有一條實作(`../Combobox/combobox.spec.md`「單一路徑（不分裝置）」)。

**搜尋型態 SSOT canonical**：

| 型態 | 使用情境 | 元件 API |
|---|---|---|
| **none** | 人少、一眼掃得完(門檻見 `../SelectMenu/select-menu.spec.md`「何時開搜尋」) | 不傳 `searchable` |
| **inline-trigger**(= 觸發欄位內的搜尋框,`searchIn='trigger'`) | 單選 + 需快速 type-and-pick(選完收起);多選 opt-in 時每選一位清空關鍵字、接著打下一位 | `<Select searchable />` / `<Combobox searchable searchIn='trigger' />` / `<PeoplePicker value={person} />` / `<PeoplePicker value={[...]} searchIn='trigger' />`(沒有 `multi` prop,見「單選 vs 多選」)|
| **panel-top**(= 浮層內搜尋框,`searchIn='menu'`) | 多選 + 連續勾同一批結果(選完關鍵字保留、焦點留在搜尋框) | `<Combobox searchable searchIn='menu' />` / `<PeoplePicker value={[...]} />`(multi default menu)|

關鍵字去留與選完焦點的單一住所 = `../SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」與「A11y 預設」Focus 段;本表只標型態。範例 = `people-picker.stories.tsx`「多人」(上面在選單裡搜尋,最下面兩個欄位在欄位裡搜尋);閘 `scripts/gates/browser/searchable-menu-focus-invariant.mjs` 從 Storybook index 找出每一個可搜尋的選單來量。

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
| 選 1 人、closed | avatar + 人名 + 按空間 ellipsis(`person-display.tsx` `PersonDisplay`);滑過 / 聚焦頭像只出名片,**沒有移除 ×**(要清空用 `clearable`);點頭像、觸控見 §D「互動」列 |
| open + inline-search、未選 | input cursor + placeholder「請選擇人員」(trigger empty placeholder,**不**用「搜尋…」)|
| open + inline-search、選 1 人 | input cursor + 該人名 overlay(本人名字當記憶提示,按空間 ellipsis;`select.tsx` `showSelectedOverlay` 那一段 span)|

#### C. 多人 length=1 trigger SSOT(降階為單人視覺)

| state | trigger 顯示 |
|---|---|
| closed | avatar + 人名 + ellipsis(= 單人 closed,共享 `PersonDisplay`)。搜尋框在欄位內(`searchIn='trigger'`)時,同一列還有恆在的搜尋框那一格:名字那一格**只拿自己要的寬**、放不下才省略,剩下的給搜尋框(`people-picker-helpers.ts` `getPeoplePickerTagWrapperClass` 第二個參數;閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs` K4-people-narrow)|
| open + panel-search | avatar + 人名 + ellipsis(panel 內搜尋,trigger 視覺不變)|
| 互動(滑過 / 聚焦頭像,各 state 皆同) | **= 單人**:只出名片,**沒有移除 ×**(§E「互動」列)。降階的是整個單人樣子,不是只換外觀 —— 多人才有的頭像 ×(§D「互動」列)不帶過來;點頭像、觸控照那一列。移除這一位:選單裡取消勾選 / 關鍵字空白時按 Backspace(`../SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard Backspace 列)/ `clearable` 的一鍵清空 |
| open + inline-search | avatar + **input cursor**(原本人名位置被輸入區取代;**因 avatar 仍可見,placeholder 永遠空,只剩 cursor** — 對齊 §E 「avatar 存在 → placeholder 空」rule,避免視覺重複造成混亂)|

名字讓位給搜尋框時(open + inline-search):

- 只畫頭像、名字的位置空出來,搜尋框剛好從原本名字那條線開始(Combobox `tagRenderer` 第三個參數 `searchActive` → `PersonDisplay` 的 `nameYielded`)。
- **讓位不改欄寬**:名字原本的寬(連同後面那個插入點)併進搜尋框那一格(Combobox `yieldedTagText`,看不見的量尺)—— 外層貼齊內容時,欄位打開、打的字沒超過名字之前欄寬都不變(與「不限」同一條,`../SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」)。
- 閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs`。

#### D. 多人 length≥2 trigger SSOT(avatar stack 視覺)

| state | trigger 顯示 |
|---|---|
| closed | **圓形 avatar stack(往左疊 2px、疊在一起處挖空,見 `../Avatar/avatar.spec.md`「頭像堆疊(疊在一起時)」)+ 圓形 +N 溢出 chip**(本來放人名的地方不放人名)|
| open + inline-search、**未選**(length=0)| input cursor + placeholder「請選擇人員」(trigger empty placeholder,**不**用「搜尋…」)|
| open + inline-search、**已選**(length≥2)| **avatar stack + 圓形 +N + input cursor 在 +N 的右側**(空的搜尋框只佔一個插入點寬,stack 跟 +N 不動;打的字放不下時頭像收進 +N 讓出打字的位置,`../Combobox/combobox.spec.md`「欄位內搜尋框的寬度」;empty search 不顯 placeholder,純 cursor)|
| open + panel-search、已選 | avatar stack + 圓形 +N(searchbox 在 panel 內,trigger 視覺不變)|
| 互動(編輯態,各 state 皆同) | **滑過 / 鍵盤聚焦頭像**:那顆的移除 × 現身,跟自己與右邊那一項之間都留縫(`../Avatar/avatar.spec.md`「編輯態人員標籤的移除 ×」),停一下出名片(延遲住 `../HoverCard/hover-card.spec.md`)。**點頭像 = 點欄位**(`../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」一):關著就打開清單,焦點隨之離開頭像、名片不出來。**點 ×** = 移除那一位,清單開關不變。**觸控**:點一下頭像同樣是打開清單、名片不出來,那顆的 × 現身、留到點別處;按住頭像超過同一段延遲才出名片,抬手收起(`../Tooltip/tooltip.spec.md`「出現時機」的「觸控」)。單人與多人剩 1 位時除了沒有 ×,其餘相同。【照程式讀(`../../lib/touch-hover.ts`、`../SelectMenu/select-menu.tsx` `handleTriggerClick`),這個組合未在觸控上量過】|

`MultiPersonDisplay`(頭像疊)放在 PeoplePicker 以外、直接放進一段文字的行框裡時(例:水平 DescriptionList 的值),整個頭像疊靠行頂、佔滿第一行、不撐高那一行(`person-display.tsx` 根元素 `align-top`;規則見 `../DescriptionList/description-list.spec.md`「標籤與值的對齊」做法第 2 點)。

#### E. 共享 SSOT(單人 ↔ 多人 length=1 必對齊)

| 共享項 | SSOT owner |
|---|---|
| Avatar 左 inset | 本 spec「Avatar 左 inset SSOT」段 |
| Avatar+人名視覺 | `person-display.tsx` `PersonDisplay`(共享 renderer:單選 `selectedItemRenderer`、多人 1 位 `tagRenderer`、`MultiPersonDisplay` 剩 1 人的回退都畫它)|
| 互動:滑過 / 聚焦頭像只出名片,**不出移除 ×** | 單人那一份 —— `person-display.tsx` `PersonDisplay` **型別上不收 `onRemove`**(再傳進去 `npm run build:lib` 紅;型別對照組 = `people-picker.stories.tsx` 的 `@ts-expect-error`);瀏覽器閘 `scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs`(編輯態滑過頭像,單人 vs 多人 1 位:兩格都沒有移除鈕、頭像那一塊逐像素相同;對照組 = 在多人 1 位那格放回 × 必紅)|
| 人名按空間 ellipsis,放不下時滑過看全名 | `person-display.tsx` `PersonDisplay` 名字那一格 `TruncatedText` |
| Placeholder ellipsis(inline-search active 時)| `field-wrapper.tsx#bareInputStyles` 含 `truncate` |
| Empty-state inline-search placeholder(未選時 → trigger empty placeholder) | `select.tsx` `triggerEmptyPlaceholder`(`placeholder`,沒給才用搜尋框預設提示字)/ `combobox.tsx` 欄位內搜尋框(空值也渲染,`placeholder` 屬性顯示同一句)|

**Avatar-presence → placeholder 規則(2026-05-15 user verbatim「只要有 avatar 存在,placeholder 都是空的,只會出現 cursor,這樣才不會造成混亂」)**:

| 場景 | avatar 是否可見 | placeholder 行為 |
|---|---|---|
| 單人 inline-search、已選、open | ❌(input **取代** avatar/name,avatar 消失)| 該人名以 span overlay 顯示(memory aid)— `select.tsx` `showSelectedOverlay` |
| 單人 inline-search、未選、open | ❌(從來沒 avatar)| placeholder = **trigger empty placeholder「請選擇人員」** |
| 多人 inline-search、length≥1、open | ✅(avatar/stack 仍在,input 在 trailing)| **placeholder = '' 純 cursor**(避免跟 avatar 重複)|
| 多人 inline-search、length=0、open | ❌(empty)| placeholder = **trigger empty placeholder「請選擇人員」** |

**規則一句話**:`placeholder = (visible_avatar_exists) ? '' : (selectedLabel ?? triggerEmptyPlaceholder)`。

**搜尋預設模式**【AI 推導】:多選系列 default `searchIn='menu'`(panel-top search),`searchIn='trigger'` 為 opt-in。Single mode 永遠 inline-search(Select 慣例)。

#### F. Cell-edit ↔ Field-edit 一致性 invariant

`MultiPersonCell` / `PersonCell`(`cell-registry.tsx` cell-as-input,DataTable)+ form context PeoplePicker **包同一個元件**,所以 §B/§C/§D 規則對兩 surface 都成立。差別只在 padding 機制(共 §E)— 兩 surface 都產出 12px inset,**禁分歧**。

**觸控也沒有例外(2026-12-20 起)**:觸控上兩個 surface 都跟桌機一樣照 §B/§C/§D(user 原話見「觸控裝置」段),cell 觸控編輯開的也是與桌機同一套自訂浮層。

**改 PeoplePicker 視覺前必查本表,動 trigger render / placeholder / overflowShape / tagWrapperClassName 前先 cite 對應 row。** Hook `post_edit_contract_dispatcher.sh`(lib `_peoplepicker_ssot_drift.sh`)寫入當下擋:三支檔(people-picker.tsx / person-display.tsx / combobox.tsx)這次新增的行動到這些名稱,而這次寫入沒附本表 §A–§F 的引用、該行或上一行也沒有 → 擋。

**Avatar 左 inset SSOT**:single trigger / multi stack 第一個 avatar 距 trigger.left = **12px 固定**(`--field-px`,不隨 size / density 漂移),讓頭像與其他 Field control 的文字起點同一條線。

- **表單**:有 tag 時 PeoplePicker 給 Combobox 的欄位外框 `!px-[var(--field-px)]`,**覆蓋** Combobox 給 Tag 用的四邊等距內距(`../Field/field-wrapper.tsx` `fieldTagInsetX`,比 12px 小);`tagAreaPaddingLeftPx` 不傳。
- **表格格子**:不覆蓋。無框款的左右內距 = `--table-cell-px` − `--field-border-width`,第一個頭像在格子左緣往內 `--table-cell-px`(= 表頭字;`../Field/field-controls.spec.md`「Field 框架地圖」的「軸一 `mode`(4)× 軸二 `variant`(2)」那句)。

---

## 觸控裝置

**單人**(包 Select)與**多人**(包 Combobox)都不分裝置,只有自建浮層一條路(`../Combobox/combobox.spec.md`「單一路徑（不分裝置）」,user 原話在那裡)。**Display 層與桌機同 SSOT — 「Trigger display SSOT canonical table」§B-§D 對觸控同樣成立**:

- **單人 edit**:avatar + 人名,點欄位開同一套清單(搜尋、頭像都在)
- **多人 edit → 跟桌機一樣(2026-12-20 改;取代 2026-08-05 的自動降階 pill)**:不看裝置,照 consumer 給的 `multiDisplay` —— 預設頭像堆疊 + 圓形 +N;明寫 `multiDisplay='pill'` 時手機與桌機都是 pill。form / table-cell / inline-edit / toolbar 都一樣,沒有觸控分支。
  - **user 原話**(2026-12-20,逐字;回答選項題「乙:改成跟桌機一樣，用頭像疊在一起顯示。缺點是在手機上比較容易誤刪。」):「改成跟桌機一樣」。
  - 移除 × 照桌機是滑過才出現(觸控上點一下頭像 × 就現身,`../../styles/base.css` 的 hover 變體;清單與名片照 §D「互動」列)。**已知代價**(選項題裡寫明,user 照選):× 平時透明,手指直接點到 × 的位置時 × 現身與移除同時發生,比 pill 容易誤刪。
- **移除與新增**:pill 上的 X 照常可點(移除成員);新增成員是點欄位開同一套浮層,avatar + description 選項照常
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
- **readonly 的焦點**:外框本身不是 tab stop,頭像才是(開名片卡)—— 鍵盤聚焦頭像 = 頭像自己的全域 2px 外描邊,**欄位邊框不亮**(一個 tab stop 一個指示器);滑鼠點頭像兩者都不畫(規則 `../Field/field-controls.spec.md`「Focus 行為」readonly 段)
- **disabled**：灰化整個 field，不可互動——含 avatar dim（host-controlled opacity）,也不出 avatar 的 ProfileCard（無 HoverCard wrapper / 無 tab stop）
- **讀屏**:兩種的外框都是帶名字的 `role="group"`,名字 = 欄位標籤(自己給了 `aria-label` / `aria-labelledby` 照自己的),念得到「負責人」是哪一欄、不只念人名;欄位的說明與錯誤也接在外框上;做法同 `../RadioGroup/radio-group.spec.md`「A11y 預設」唯讀灰框。沒有名字(例:表格格子)就不掛群組。閘 `scripts/gates/static/field-label-binding-invariant.mjs` 保證(六)

---

## 禁止事項

- ❌ 拿來選非人員（部門 / 專案 / 類別）,或拿來展示 team 名單（不選人、只看名單）——見「何時不用」
- ❌ 在 readonly 模式顯示搜尋或 dropdown——readonly 是純展示
- ❌ 多選情境強制單選（限制 value.length === 1）——真的只選一個就用 PeoplePicker 的單選
- ❌ 不搭配 Avatar 視覺（純文字名字）——失去 PeoplePicker 存在的理由，直接用 Select / Combobox（例外：多人 pill 可用 `pillShowAvatar={false}`，選單裡仍有頭像）

---

## Anatomy story 結構

PeoplePicker 是 **composite Field Control**(Field shell + Avatar + SelectMenu),規格頁留:

- `Overview` —— 欄位的部位、人員資料、常用屬性
- `Inspector` —— 即時切換 `mode` × `variant` × `size` 與載入
- `SizeMatrix` —— 頭像尺寸(欄高看 Field 設計規格的 `SizeMatrix`)
- `StateBehavior` —— 頭像放不下
- `Accessibility`

不另做 ColorMatrix:外框色與四種模式的顏色是輸入欄位共用的(`../Field/field-controls.spec.md`)。

---

## ref / props 轉發例外說明

PeoplePicker 是 **composite 元件**(包 `<Select>` / `<Combobox>`),主 API 是宣告式的(value / onChange / size / mode / people...),同時收 ref 與其餘 HTML 屬性(`people-picker.tsx#PeoplePicker` 的 `forwardRef` 與 `...rest`):

- **單一 root**:ref 與 `...rest`(`id` / `data-testid` / `onBlur` / `onFocus` / `aria-*` 等)轉到內部 trigger 容器(readonly / disabled 的 root div、或 wrapped Select / Combobox 的 root)
- **`onChange` 與 `defaultValue` 不沿用 HTML 的**(`Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'>`):`onChange` 是 `(value: PersonValue[]) => void`;`defaultValue` 不支援(見「Controlled-only rationale」)
- **要更細的 DOM 控制**(自己組彈出選單、搜尋):用底層 Popover + Combobox 自組,不透過 PeoplePicker

無 `asChild`(composite 不是 Slot-compat)。

---

## 邊界案例

- **清單的高度上限(`maxHeight`,2026-11-24)**:人員帶 `description`(例:職稱、信箱)時是兩行列,預設上限用兩行列的半列原則(標準密度 5.5 列,最後一個人切在半列);沒有說明時照單行列;傳 `maxHeight`(數字 px 或字串)取代預設、不超出可用高。住 `../SelectMenu/select-menu.spec.md`「清單的高度上限」。
- **選單浮層的最小寬度(`minWidth`)**:只能把下限往上拉(有效下限 = max(觸發欄位寬, 15rem, minWidth)),住 `../SelectMenu/select-menu.spec.md`「視覺 vs 語意」。
- **分組(`groups`)不收**:人員資料(`PersonData`)沒有 `group` 欄位,要分組得先定人員資料的分組欄位。
- **放入表單(`useFormValidation`)**:`<PeoplePicker {...form.getInputProps('reviewers')} />` 單選與多選都支援(`../Field/form-validation.spec.md`「v1 邊界」(a))。
  - **單選要在展開之後蓋上 value**:`<PeoplePicker {...form.getInputProps('owner')} value={form.values.owner[0] ?? null} />` —— 單選 / 多選由 `value` 是不是陣列決定,而表單裡的值與 onChange 一律是陣列(`people-picker.tsx` 的 `isMulti` 與 `handleSingleChange`)。
  - `name` 只轉給編輯中的 Select / Combobox(規則 8 靠它找到要聚焦的欄位);檢視 / 唯讀 / 停用不掛(沒有可聚焦的欄位)。其餘(value / onChange / onBlur / onKeyDown / data-*)原樣轉下去,所以規則 2 / 4 / 8 走的是 Select / Combobox 那一條。
  - 閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` 的 B-popup(單選、多選打開彈出層不提早報錯)與 C-people-focus(送出失敗焦點落在第一個錯誤欄位),對照組 `people-picker-drops-name`。
- **Disabled**:不包 Select / Combobox,直接畫靜態的 `MultiPersonDisplay` / `PersonDisplay` + ChevronDown 類型身份 indicator(disabled 保留 chevron、readonly 不顯示;naked variant 依 `showDisplayEndIcon`),無 dismiss X、無搜尋框。token 走 M24 state precedence(`text-fg-disabled`,含 chevron)。
- **停用某一位(`PersonData.disabled` + `disabledReason`)**:例:休假中不可指派。user 2026-11-29「人員要可以停用吧？記得這個要做不要漏掉，但不一定要這版上」。
  - 行為與長相照選單停用項同一套:帶原因的方向鍵停得到、不能選,停到或滑過時原因出在選項右側(Tooltip),讀屏固定念;沒原因的照舊跳過;原因不寫進 `description`(`../SelectMenu/select-menu.spec.md`「邊界案例」Disabled option,行為 owner `../Command/command.spec.md`「邊界案例」Disabled item)。
  - 已選的停用那一位:頭像與名字的長相不變;多人時拿不掉(`../Combobox/combobox.spec.md`「停用而已選的那一項」)。
  - 頭像照既有規則:不變暗(`../Menu/menu-item.spec.md` `startContent` 段「與 `avatar` 不變暗的分界」)、滑過照出名片(`../Avatar/avatar.spec.md`「Avatar HoverCard 原則」)【AI 推導:兩條既有規則套到停用列】。範例 `people-picker.stories.tsx`「單人」的「重新指派負責人」,休假中的 Eric Tsai。
- **Loading(async people fetch)**:用 `optionsLoading`,見「Loading」段。
- **Empty(no search results)**:`emptyText`,見「搜尋」段;只在真的沒有任何可選時 —— 遠端搜尋還沒打字是建議群組或「輸入關鍵字搜尋」;無 creatable mode(人員不可建立)。
- **Empty(no value selected)**:trigger 顯 placeholder「請選擇人員」(多選 `value=[]` 同,不畫頭像堆疊);詳「Trigger display SSOT canonical table」B-D 段。
- **`people` 清單變動(async fetch 後更新)**:已選 value 顯示不依賴 `people` 查找 — display 路徑直接渲染 value 自帶資料;edit 路徑回查 `people` 與 `suggestions`(兩邊都有 `id` 比 `id`,否則比姓名),查不到就用值自己帶的資料(頭像加名字;沒有照片用姓名縮寫),不報錯(`people-picker-helpers.ts#indexPeople`)。在名單裡出現過的人照 `id` 記住:選了他之後,清單清空、換成別人或換成同名的另一位,欄位都是他本人的名字與頭像。同一位的名字在值與名單(或記住的)不同時,欄位、表單與移除播報照值,值沒寫的頭像等用名單的補;選單那一列照名單、照樣打勾,點它就換成名單那一筆。選單選項即時跟隨 props 重渲。
- **同名的人**:名單裡有兩位以上同名時,每一位都要給 `PersonData.id`,才選得到、也才標得出已選的是哪一位;沒給 `id` 的同名項目無法分辨(比姓名,取第一位)。只有同名的那幾位改用 `id` 當選項的識別值,`name` 表單送出的也是它;其他人照舊是姓名。`id` 管的是選得到;讓人看得出是哪一位,清單裡靠 `description`(名字下的部門、職稱)、欄位上靠 `avatarUrl`【AI 推導】。依據(顯示的字會重複時,由使用端給唯一的識別值):[MUI Autocomplete](https://github.com/mui/material-ui/blob/b38a4ad20d69ca9ab4a9f9e8630eb5fbe33000f8/packages/mui-material/src/useAutocomplete/useAutocomplete.d.ts#L197-L198)「This can be useful when the labels of options are not unique (since labels are used as keys by default).」;[Fluent UI Option](https://github.com/microsoft/fluentui/blob/5c5f85992e8ceef8187f985a5d7fe58bd1ddc024/packages/react-components/react-combobox/library/src/components/Option/Option.types.ts#L23-L25)「Defines a unique identifier for the option.」「Defaults to `text` if not provided.」;[cmdk](https://github.com/pacocoursey/cmdk/blob/dd2250ed608443e8f32bafc5fa2d1d07a3746aa3/README.md#L214)「You should provide a unique `value` for each item」。(user 沒有拍板過這一條。)閘:`scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs` 原始碼段。
- **多選不收 `width="hug"`**:只收填滿與數字;單選三種都收(`../Field/field-controls.spec.md`「寬度軸」)。
- **頭像堆疊放得下幾顆**:量的是頭像那一格分到的寬 —— 父層的內距、同排的標籤都已扣掉,`+N` 一定完整留在欄位裡。依內容寬(`width="hug"`)的欄位跟標題、按鈕或另一個多人欄位同一排時,欄位完整是前提(頭像不半顆、箭頭在框內),不夠的寬由標題讓:標題先讓到自己寫的 `min-width`,沒寫就讓到 160px(`../../patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」),剩下放得下幾顆就畫幾顆,其餘收進 `+N`;連 `+N` 與箭頭都放不下時標題再往下讓。要別的寬,在標題上寫 `min-width`(BL-1120;`avatar-stack-overflow.ts` `measureStackAvailablePx`)。一排包在另一排裡照同一條,每一層旁邊的標題都讓;填滿寬的欄位旁邊有長標題時,外框不比一個圓加圖示窄;跟標題、按鈕同排時,多用掉箭頭前的空隙就能多露一顆才用(BL-1297,細節同 `../Combobox/combobox.spec.md`「單行溢出」)。跟別的依內容寬欄位並排、兩邊都露不滿時,多出來的寬一次給一個、給目前多拿最少的那一個;剩的寬放不下一整個標籤時給人員欄(跟 0.1.0-beta.167 看得到的一樣)【AI 推導】。欄位開好之後裡面才多出或少掉東西(轉圈、停用的箭頭),這一格的寬變了就重算:少畫一顆讓出位置,東西不見了再放回來,跟一開始就那樣相同(BL-1312)。一頁很多份填滿寬的一起掛上、一起改寬時,一起量、一起重畫,瀏覽器排版幾次不隨份數變(BL-1297)。
- **RTL**:不支援；全域 LTR-only compatibility contract 見 `packages/design-system/README.md#compatibility-matrix`。avatar overlap / inset 不在本檔另立支援決策。
- **Dark mode / density**:Avatar 12px inset 固定不隨 density 漂移(PeoplePicker own,見「Trigger display SSOT canonical table」§E + Avatar 左 inset SSOT 段);其他走 Field + SelectMenu SSOT。

---

## 相關

- `./person-display.tsx` — PersonValue 的顯示元件（Avatar + Name，readonly / DataTable cell 用）
- `../Select/select.spec.md` — 非人員單選的對應元件
- `../Combobox/combobox.spec.md` — 非人員多選的對應元件
- `../SelectMenu/select-menu.tsx` — PeoplePicker edit mode 的浮層選單（內部消費）
- `../Avatar/avatar.spec.md` — 選項與已選值的 Avatar 視覺
- `../ProfileCard/profile-card.spec.md` — 滑過頭像出現的名片（完整資料）；純顯示一個人用上面的 `PersonDisplay`
- `../Field/field-controls.spec.md` — Field Control 共用規則
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/people-picker.md`

## A11y 預設

**ARIA / Pattern**:單選照 `../Select/select.spec.md`「A11y 預設」,多選照 `../Combobox/combobox.spec.md`「A11y 預設」(對應 [W3C ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/patterns/) 的 combobox pattern)。

**Keyboard 行為**:

- Tab — focus trigger
- Enter / Space — 開啟 picker
- 字母鍵 — type-ahead 搜尋
- ↑/↓ — 導覽 people
- Enter — 選擇 / 取消選擇
- Tab / Shift+Tab(picker 開著)— **single**:選定反白那一位 → 收起 → 焦點走到觸發欄位的下一個 / 上一個可 Tab 元素;**multi**:看搜尋框在哪,照 `../Combobox/combobox.spec.md`「單一路徑（不分裝置）」的表。規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」
- →(選單清單裡的頭像名片)— 每一位的頭像(名片觸發點)**不在 Tab 路上**;多選浮層內搜尋時,插入點在字尾按 `→` 進反白那一位的頭像(名片浮出),`←` 回搜尋框;頭像上 ↑↓ / Home / End 回搜尋框並移反白、Tab / Shift+Tab 一下離開清單、Enter / Space **不**選這一位。user 逐字「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」(2026-09-25,待辦總帳 B9 路線乙);按鍵表住 `../Command/command.spec.md`「A11y 預設」(鍵盤路由 Command 提供,本元件不另寫)
- 欄位裡已選人員的頭像 / 移除 ×(stack)與「+N」浮出清單裡的人員 Tag × 照 Combobox Tag 移除契約(`../Combobox/combobox.spec.md`「Tag 操作」):`renderHiddenTag` 用 Combobox 給的第二個參數 `onRemove` 移除,不自己呼叫 `onChange`

**Focus**:照 `../Select/select.spec.md`「A11y 預設」Focus 段(單選)與 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段(多選):

- **開啟時**焦點在可打字的插入點控件 → 不畫外框、Field wrapper 邊框轉色;浮層開著時欄位一律維持聚焦的框,不看焦點在欄位內還是浮層內(唯一出處 `../Field/field.spec.md`「Field state machine SSOT」的「欄位自己的浮層開著」)。
- **單選選完(Enter / 點選)收起後**觸發器拿回焦點,同樣只有邊框轉色、**不畫外框**(Field 家族一致;起因是 user 問「people picker 明明是可以打字的輸入框，按照畫框原則在此情境是要畫成外框的嗎？」與「Combobox 和 select 這兩大類的鍵盤焦點是否設計不一致？」)。多選收起前焦點留在搜尋框。
- 閘:`virtual-cursor-modality-invariant.mjs` G 段。

移除已選人員後的 focus order 消費 Combobox collection contract：下一個 remove control → 前一個 → owner combobox trigger，禁止 focus 掉到 `body`(實作全 DS 一支 `../../lib/collection-removal-focus.ts`)。Stack avatar remove button 必保留 `data-collection-remove` marker 供 owner 統一接管。移到只剩 1 位時那一位降階成單人樣子、沒有 ×(§C「互動」列),下一個 / 前一個都沒有 → 焦點回欄位(由 `people-picker.stories.tsx`「移除焦點接力驗證」的 play 量)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `combobox.spec.md`
- `hover-card.spec.md`
- `select-menu.spec.md`
