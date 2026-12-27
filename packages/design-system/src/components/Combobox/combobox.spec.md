---
component: Combobox
family: 4
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isInputLike
benchmark:
  - Ant Design AutoComplete: github.com/ant-design/ant-design/tree/master/components/auto-complete
  - MUI Autocomplete: github.com/mui/material-ui/tree/master/packages/mui-material/src/Autocomplete
  - Polaris Combobox: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Combobox
---


# Combobox 設計原則

## 定位

Combobox 是**多選下拉**的輸入與顯示元件。選中值以 Tag 陣列呈現，支援單行溢出與多行換行兩種版面。浮層是 SelectMenu,觸控裝置與桌機同一條實作(見「單一路徑（不分裝置）」)。

共用規則見 `../Field/field-controls.spec.md`。本文件只記錄 Combobox 特有的原則。

**Layout Family**：本元件是 `components/Field/field-controls.spec.md` 所擁有的 **Family 4（Field control layout）** 消費者。結構繼承其 `fieldWrapperStyles + [startIcon?] [<editable>] [endAction?]` 規格,視覺對齊 Family 1（Menu item）讓 SelectMenu trigger + options 連續一致。

---

## Controlled-only rationale(Dim 26)

多選結果採 controlled-only。搜尋與選值可以同時改變，但各自代表不同的資料。

| 資料 | 由誰更新 |
|---|---|
| 選取結果 | 外層依 `onChange` 更新 `value` |
| 搜尋字串 | 元件維護，透過 `onSearchChange` 通知外層 |
| 遠端選項 | 外層回傳候選清單，不覆寫已選結果 |

家族狀態分工與擴充條件見 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」。

### Open-pair rationale:defaultOpen + onOpenChange,無 controlled open(2026-06-12 deep-audit R2 補)

初始展開、關閉通知依上述家族規則。由控件協調開關，才能一併處理搜尋與鍵盤操作。

- 觸發欄位可用 Enter、Space、ArrowDown 開啟。欄位內搜尋也能點擊或直接輸入來開啟。標籤移除鈕等子按鈕的 Enter 和 Space 只啟動該按鈕。
- Esc 關閉選單，已由上層浮層處理的按鍵除外。
- 關閉時由 SelectMenu 透過 `onSearchChange('')` 清空搜尋。`searchIn='trigger'` 時每次選取或取消也會清空。

清空與保留的判準見 `../SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」。

---

## 何時用

- **多選場景**（使用者可選 0 個或多個）：Tag、分類、配送城市;選人(協作成員、審核人)用 `PeoplePicker`。單選、多選、選人、按鈕選單之間怎麼選,住 `../Select/select.spec.md`「何時不用」
- **選項超過 5 個、空間放不下全部（Table cell、toolbar filter、窄欄位 Form），或選項之後會一直增加（標籤、分類）** —— 先後順序與例外見「與 Checkbox stack 的分界」
- **需要搜尋或大量選項**：searchable 後可處理 50+ 選項

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 單選 | `Select` | Combobox 永遠多選；單選場景強迫使用者每次手動清除再選新的 |
| 2-5 個固定的選項且放得下全部;表單裡的法律、權限類不看個數 | `<CheckboxGroup>`| 全可見 + 掃視快 + 支援描述文字;判準見「與 Checkbox stack 的分界」 |
| 階層結構（父/子節點）| `TreeView` | Combobox 是平面選項，沒有層級概念 |
| 幾件事各自的是 / 否 | 照 `../Checkbox/checkbox.spec.md`「該用哪一個」 | 每一件各管各的，不是「從清單選」 |

### 與 Checkbox stack 的分界

可以選好幾個時用哪一個(唯一住所)。從上往下問,第一個「是」就是答案:

1. 表單裡的法律、權限類,要讀完才勾?→ Checkbox stack(`<CheckboxGroup>`),不看個數(完整閱讀優先,見 `../Checkbox/checkbox.spec.md`「Clamp 政策」)。
2. 超過 5 個,或空間放不下全部?→ Combobox;選項有說明要讀也一樣,說明放進選項的第二行【AI 推導】。
3. 選項之後會一直增加(標籤、分類)?→ Combobox,現在只有兩三個也是【AI 推導】。
4. 都不是,就是 2-5 個固定的、放得下全部(例:通知類型,按儲存才套用)→ Checkbox stack。

2-5 個時兩者差在三個角度(與 Select vs RadioGroup 同構，`../Select/select.spec.md`「與 RadioGroup 的分界」):

- **Progressive disclosure 成本**：Combobox 藏（多一次點擊），Checkbox stack 全露
- **視覺重量**：Combobox 永遠一格欄位高，Checkbox stack 每個選項各一行
- **評估深度**：要仔細讀選項 / 連帶 description（權限授予、條款勾選）→ Checkbox stack；label 自帶語意、快速添加（tag、分類）→ Combobox

---

## 版面模式（`wrap` prop）

| 模式 | 行為 | 適用場景 |
|------|------|---------|
| 單行（預設） | 固定高度，溢出的 Tag 隱藏，顯示 +N 指示器 | Table cell、空間受限的 Form |
| 多行（`wrap`） | 高度隨內容展開，Tag 自然換行 | 空間充裕的 Form |

### 單行溢出

判準:**還放得下就不收;收了,「+N」就是真正收起的數量;任何一格畫面都成立。**

- 以量測為基礎:計算可用寬度,依序放入 Tag,放不下的隱藏。**每一個輸入都量真的,不猜**(實作 `../OverflowIndicator/overflow-tag-list.tsx` `useOverflowCount`,AgentPanel 輸入盒附件列同一份):
  - **「+N」一律渲染**:沒有東西要收時,它是看不見的量尺(不佔位、點不到、讀屏略過;`OverflowIndicatorMeasure`,外觀與指示器同一份 class)—— 第一次決定就有真的東西可量。
  - **每個候選數量用它自己會顯示的那個「+N」的寬**:放 c 顆時量的是「+(總數 − c)」那個字串。數字的字寬不一樣(實測「+1」33.02、「+2」34.97、「+10」41.69px),拿任何一個數字的寬代表全部,邊界就會留下一段「明明放得下,卻顯示 +N」的寬度。決定只依這一次量到的寬,沒有「上一次」可以來回跳,所以不取大值。
  - **可用寬與 Tag 寬同一種單位**(小數 px)。
  - **量「全部攤開」那一刻的版面**:先把 Tag 全部顯示、「+N」轉成量尺,再量。放幾顆只能由**不受這個決定本身影響**的寬決定,否則放在貼齊內容的外層時,會「收一顆 → 欄位變窄 → 再收一顆」一路縮到只剩「+N」。欄位自己不收 `width="hug"`(`../Field/field-controls.spec.md`「寬度軸」)。攤開時欄位被父層(`max-w-full`)擋在哪裡,可用寬就是多少;填滿寬的欄位攤開與否寬度都一樣。
  - **旁邊有標題或按鈕時,先算分得到多寬再收**:依內容寬(`width="hug"`)的欄位跟它們排在同一橫排時,**欄位要完整,不夠的寬由標題讓**(2026-12-26,BL-1270、BL-1356):
    - 標題預設先縮到 160px(同 `../../patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」下限);要別的寬,在標題上寫 `min-width`。標題本來就比 160px 短時,留它自己的寬,欄位先把標籤收進「+N」(AI 建議、user 2026-12-26 看過圖採納,原話「這兩件都可以嗎？可以」)。
    - 再放不下,欄位才把 Tag 收進「+N」。
    - 連「+N」都放不下時標題繼續往下讓,只讓到「+N」與箭頭放得下、不越過自己寫的 `min-width`;欄位不比「外框 + 『+N』 + 箭頭」窄。只有一個標籤時不收成「+N」,字縮短,最少留一個字寬。
    - 那一排不凸出:標題讓完還放不下,欄位就只有剩下的寬。並排的先一起擠掉箭頭前後的空隙(箭頭可以貼到框線),再不夠才照比例縮。【AI 推導:很窄、放不下時,少留空隙看得到完整的箭頭,照比例縮會把箭頭擠出框】
    - 並排幾個標籤欄位時一起分:各留最少的,剩下的給差最少就能多露標籤的那一個;只差一點時,還沒露標籤的那個先少留右邊的空隙(BL-1374)。旁邊有多人欄位時,一步一步給目前多拿最少的那一個。整排還空著的寬放得下下一個就不收。
    - 結果只看整排的寬與各欄位的內容,跟怎麼走到這個寬無關。旁邊沒有標籤的欄位(下拉、日期、空的)留多寬,照每個欄位都還是完整寬、瀏覽器一起縮的那一刻讀。分到的寬寫在欄位外框上,不再被標題壓窄(`../../lib/hug-room.ts`)。同排的東西變寬變窄、多一個少一個、標題換了字,或外框裡多了少了箭頭、轉圈、清除鈕,都重算。
    - 可以換行的一排(`flex-wrap`)不分寬:放不下的欄位換到下一行,標籤與人不因為旁邊還有東西就收進「+N」。那一排又放在標題旁邊時,標題先讓到 160px,一行還放不下才收(`../Field/field-controls.spec.md`「寬度軸」)。
    - 一排包在另一排裡時照同一條(2026-12-26,BL-1297):從最外面那一排算進來,每一層旁邊的標題都讓,裡面那一排也撐到裝得下;跟直接放在那一排看得到的一樣多。使用端在裡面那一排寫了最大寬(px)就照它。同一大排裡有幾小排都裝著這種欄位時,照整排一起分。
    - 填滿寬的欄位旁邊有長標題時,外框不比「內距 + 『+N』 + 圖示」窄(`../../lib/hug-room.ts` `setFillFloor`),標題讓;旁邊不讓寬的東西(按鈕)先扣掉,不把那一排撐出去。使用端自己寫的 `min-w-*` 勝過它。
    - 已知限制:並排兩個、整排只差兩三 px 就放得下時,箭頭會超出外框 2–3px(停用、整排 120px,3 項變 1 項;檢視、旁邊有按鈕、整排 200px,第一個清空)。
  - **空間回來就放回去**:依內容寬的欄位,父層變寬時 Tag 區、Tag、「+N」一個都不變、沒有任何通知。所以 ResizeObserver 另外看**欄位外框(`[data-field-mode]`)的父層**,它的寬變了就重算(PeoplePicker 頭像堆疊也看這一層,`../PeoplePicker/avatar-stack-overflow.ts` `watchStackRoom`)。
  - **全部放得下就不替「+N」留位**;放不下時依序放,每放一顆都替「+N」留位。同一列裡不是 Tag 的東西(唯讀 / 停用欄位的箭頭)與欄位內搜尋框要的寬先扣掉。
- **決定與「+N」的數字在同一次畫面更新前定案**:掛載與值變了的時候在 layout effect 裡量、收、改數字;之後的重算由 ResizeObserver 觸發,以 `flushSync` 同步提交。任何一格畫面都不會是「Tag 收了、數字還沒變」或「數字對、Tag 還沒收」。
- 滑過溢出指示器 `+N` 時,浮出卡片列出全部被隱藏的 Tag。
- **焦點不掉到最外層**:握著焦點的那一顆被收起來 → 焦點交給「+N」;焦點在「+N」上、全部放得下而「+N」不見了 → 交給這次放回來的第一顆(它的移除鈕或頭像),放回來的都沒有東西可停(唯讀的純文字標籤)→ 交給欄位;停用的欄位自己也停不住 → 交給它原來位置的下一站,沒有才上一站(`../../../ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」同一個順序);表格裡只能看的格沒有欄位可以交 → 留在這一格放回來的第一顆上、不進 `Tab` 序,不跳去別列【AI 推導】。頭像堆疊同一條(閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-folded-tag / F-unfolded-tag / F-unfolded-rows)。
- **Tag 列的容器**一律掛 `../OverflowIndicator/overflow-tag-list.tsx` `TAG_ROW_CONTAINER_CLASS`(`relative isolate`;檢視態的 Tag 列、唯讀 / 停用欄位外框、編輯態的 Tag 區、AgentPanel 輸入盒附件列四個容器共用):`relative` 讓「+N」量尺待在被裁切的容器裡;`isolate` 讓每顆 Tag 的疊放值(= 項目數 − 索引,聚焦時 = 項目數 + 1,沒有上限)只在這一列裡比,不漏到外層去跟黏住的表頭、浮層比。層級表 `../../tokens/elevation/elevation.spec.md`「疊放順序」第 1 列;閘 `scripts/gates/browser/layer-order-invariant.mjs` D。
- **一次掛載只量一次**:掛載時量一趟即定案。ResizeObserver 送來的每一發先跟這次決定用過的輸入比 —— 容器內容寬、每顆看得見的 Tag 寬、搜尋框量尺寬、欄位外框父層的寬都一樣,「+N」的寬等於這次決定量到的那一個,就不重算。所以填滿寬的儲存格掛載只跑一趟(虛擬捲動時每個新進視窗的儲存格都掛一次 Combobox);依內容寬而且有東西收進「+N」時多一趟(收起之後欄位本來就會變窄)。**不可改成「捲動中延後量測」**:初始狀態是全部標籤都顯示,延後會讓標籤在捲動中溢出儲存格。
- **表格格子裡的列一起量(2026-12-23)**:表格排序、篩選、換頁、拖欄寬會一次換掉或改寬幾十個標籤格。格子的寬 = 欄寬、不隨內容變,所以先把每一格都攤開、一次讀完、最後才一起收,強制版面的次數不隨格數變多;看得見幾顆與一格一格量時相同。表格以外,填滿寬、那一排只有自己的欄位(`Field` 裡的都是)寬也不隨內容變,同樣一起量(2026-12-26;AI 推導):一張表單幾十個多選欄位掛上、改寬,瀏覽器排版的次數不隨欄位數變多。表格與欄位分兩批,一張小表單退回時不連累整張表格。外層的寬其實隨內容變時(兩欄各依內容寬),收完再看一次寬,對不上就退回一個一個量。依內容寬、或跟別的東西同排的會互相影響,照舊一個一個照順序決定。
- 世界級:rc-overflow(Ant Design 單行多選 responsive 用的就是它)—— 「+N」一律渲染以量真寬(<https://github.com/react-component/overflow/blob/f1c801c98d76af8763448d3c55f88a7fc40ab5bc/src/Overflow.tsx#L133-L138>),不顯示時 `opacity: 0` + 絕對定位、仍量得到(<https://github.com/react-component/overflow/blob/f1c801c98d76af8763448d3c55f88a7fc40ab5bc/src/Item.tsx#L74-L83>);最後兩顆放得下就不留「+N」的位、在 layout effect 裡定案(<https://github.com/react-component/overflow/blob/f1c801c98d76af8763448d3c55f88a7fc40ab5bc/src/Overflow.tsx#L247-L316>)。「+N」寬取前後兩次的較大值以免閃動(<https://github.com/react-component/overflow/blob/f1c801c98d76af8763448d3c55f88a7fc40ab5bc/src/Overflow.tsx#L125-L126>)這一條本元件**不跟**(AI 推導):那是為了跨畫格的兩次量測,本元件每次決定都在畫面更新前一次做完。
- 機械閘:`scripts/gates/browser/overflow-indicator-containment.mjs`(「+N」不出容器,只數畫出來的「+N」,看不見的量尺不算)、`scripts/gates/browser/tag-overflow-room-invariant.mjs`(**每一格畫面**都不能「還有空位卻顯示 +N」或數字對不上;標籤在窄欄位裡自己縮、不被切也不壓到箭頭,一顆 / 多顆 / 換行 / 單選都量;欄位內搜尋只選一顆時,窄欄位也看得到打的字;含 DataTable 標籤格點進編輯、填滿寬欄位的寬度掃描、依內容寬欄位父層來回變寬;有 Tag 列的 story 沒列進清單就紅)。

---

## Tag 操作

已選的 Tag 預設只寫選項名稱,不帶選項的圖示、頭像或顏色(選單裡的列照樣有)。選人而且要在欄位裡看到頭像 → `PeoplePicker`(它用 `tagRenderer` 換掉標籤)。別的資料要在標籤上帶圖示 → 用 `tagRenderer(item, onRemove, { mode })` 自己畫 `<Tag>`,把 `onRemove` 交給它:四種模式套用同一支,非編輯時收不到 `onRemove`、不畫 ×;停用時不會自動變灰,自己讀 `mode`;收進「+N」的要另外寫 `renderHiddenTag`,不寫就只有名稱(`../Field/field-controls.spec.md`「共享 contract」;參數說明見設計規格「元件總覽」,同一個做法的畫面見 PeoplePicker 展示「多人」)【AI 推導】。

### 個別移除

每個 Tag 有 dismiss 按鈕（X），點擊移除該選項;停用而已選的那一項沒有(見下方「停用而已選的那一項」)。

- **移除後焦點**:移除後焦點去哪照 `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」;本元件的退路(owner):`searchable` + `searchIn='trigger'` 時是欄位內的搜尋框(它恆在,見「邊界案例」Empty),其餘是 combobox 觸發區。PeoplePicker 的自訂 avatar Tag 亦走相同 `data-collection-remove` contract。
- **「+N」浮出清單裡的 ×** 走同一條移除路徑:焦點在那顆 × 上(滑鼠按下、搜尋框沒握著焦點時)→ 移除後交回 owner(卡片裡的 × 不在欄位的接力序上),不掉到 `body`。consumer 自訂的隱藏項(`renderHiddenTag`)一律用它的第二個參數 `onRemove` 移除 —— 自己呼叫 `onChange` 會跳過焦點接力。
- **搜尋框握著焦點時用滑鼠按 ×**(浮層開著、欄位內或浮層內的搜尋框都算):移除那一項,焦點與關鍵字都留在搜尋框、浮層不關 —— 觸發區 `onMouseDown` 擋預設、click 照常(判準共用 `../../lib/pointer-press.ts` `keepFocusOnPointerPress`)。同一條也管一鍵清空 ×、Tag 本體、欄位空白處,以及「+N」浮出清單裡的 Tag ×(浮出清單在另一個 portal,本元件在那張卡上掛同一支判準:`../OverflowIndicator/overflow-indicator.tsx` `onContentMouseDown` ← `combobox.tsx` `keepSearchFocus`)。世界級同做法:rc-select 選取區按在輸入框以外就擋預設(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/SelectInput/index.tsx#L182-L209>)、MUI Autocomplete 根元素 `handleMouseDown` 同(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1316-L1329>)。四種搜尋框位置的完整焦點表住 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段「按清單以外的地方」。

**`Backspace`**(關鍵字空白時),看焦點在哪:

| 焦點在 | 結果 |
|---|---|
| 欄位內搜尋框(`searchIn='trigger'`),或觸發區本身(`searchIn='menu'` 與不可搜尋的欄位也是,清單關著時) | 等於按最後一個 Tag 的 ×,刪掉它(停用而已選的跳過);只選「不限」時刪掉「不限」、回到未選。刪完焦點不動、清單開關不變;按住連發不連刪、組字中不刪;讀屏念「已移除『X』」 |
| 浮層裡的搜尋框(`searchIn='menu'`,本元件與 PeoplePicker 多選的**預設**) | 只刪字、不刪值(搜尋框在另一個 portal、跟 Tag 不相鄰) |

規則、三家依據與哪幾項是 AI 推導住 `../SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard `Backspace` 列。

### 全部清除

`clearable` 在有可以拿掉的值時顯示 clear all 按鈕(最右側，ChevronDown 左邊)，一次清掉它們;`searchIn='trigger'` 時欄位裡只打了字(還沒有值)也顯示。何時出現、清什麼、讀屏名稱,全欄位家族一條,住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二。Combobox 落地成:

- 打到一半的關鍵字一起清(兩種搜尋框位置都是);清單開著時按它,清單**不收**(多選)、反白回到第一列(開了「不限」時第一列就是「不限」本身)。規則住 `../SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」。
- **清空後焦點**:按鈕隨清空卸載。焦點在它身上時(鍵盤 Tab 到它按 `Enter` / 空白、或 Chrome 滑鼠按下給了焦點)先交給 owner(與「個別移除」同一個),不掉到 `body`;搜尋框握著焦點、浮層開著時按它,焦點留在搜尋框。交接只有一支 `../Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`,Select / TimePicker / DatePicker 同用。

### 停用而已選的那一項

選項停用、又已經在值裡(例:文章的主分類)→ 這個欄位拿不掉它。user 2026-12-24:「那tag也不能有清除吧？」「標籤就應該只是把x拿掉不會有什麼問題吧」「沒有可以清除的tag時，右邊就不會有清除全部吧」;看過三種狀態的改前改後圖:「標籤的圖沒問題」(下表三列都在圖上)。

| 在哪 | 怎麼做 |
|---|---|
| Tag(欄位上、「+N」浮出清單裡;PeoplePicker 多人的頭像與標籤同一份) | 不畫 ×,其餘長相不變 |
| 全部清除 | 清掉其他的,留著它;沒有可以拿掉的值、欄位裡也沒打字時按鈕不出現、不留空位 |
| `Backspace` | 跳過它,刪前一個可以拿掉的;前面沒有就不動 |

- 「取消全選」同樣留著它(`../SelectMenu/select-menu.spec.md`「架構」)。
- **選「不限」是例外**【AI 推導】:它把整組換成「不限」,停用而已選的也一起清掉(`../SelectMenu/select-menu-unrestricted.spec.md`「互斥(三條)」)。有不能拿掉的項目,就不要開 `unrestricted`。
- **還要拿得掉就不要標停用**:例如休假的人不能新指派、已指派的要能移除 → 產品只在這個人還沒被選時才標 `disabled`。
- **單選不管**【AI 推導】:單選換一個就是拿掉原本的,所以停用而已選的照樣能清、能換(四家的單選也都這樣,出處見下)。
- 依據(2026-12-24 讀各家套件原始碼):
  - **標籤不放 ×**:Ant Design([`MultipleContent.js:109`](https://unpkg.com/@rc-component/select@1.13.0/es/SelectInput/Content/MultipleContent.js))、Element Plus([`select2.mjs:86`](https://unpkg.com/element-plus@2.14.10/es/components/select/src/select2.mjs))、Arco([`select-view.js:249`](https://unpkg.com/@arco-design/web-react@2.66.20/es/_class/select-view.js))、Mantine([`MultiSelect.mjs:133`](https://unpkg.com/@mantine/core@9.9.1/esm/components/MultiSelect/MultiSelect.mjs))四家都這樣。
  - **`Backspace` 跳過它刪前一個**:Ant Design([`BaseSelect/index.js:260`](https://unpkg.com/@rc-component/select@1.13.0/es/BaseSelect/index.js))、Element Plus([`useSelect.mjs:283`](https://unpkg.com/element-plus@2.14.10/es/components/select/src/useSelect.mjs));Mantine 停在它、不刪([`MultiSelect.mjs:113`](https://unpkg.com/@mantine/core@9.9.1/esm/components/MultiSelect/MultiSelect.mjs))。
  - **全部清除留著它**:Element Plus([`useSelect.mjs:318`](https://unpkg.com/element-plus@2.14.10/es/components/select/src/useSelect.mjs))、Arco([`select.js:601`](https://unpkg.com/@arco-design/web-react@2.66.20/es/Select/select.js))、MUI 的固定標籤範例(<https://mui.com/material-ui/react-autocomplete/#fixed-options>)。Ant Design([`BaseSelect/index.js:428`](https://unpkg.com/@rc-component/select@1.13.0/es/BaseSelect/index.js))、Mantine([`MultiSelect.mjs:157`](https://unpkg.com/@mantine/core@9.9.1/esm/components/MultiSelect/MultiSelect.mjs))會連它一起清,不跟:× 拿不掉的,一鍵也不該拿掉。
  - **單選有值就能清,不看那一項停不停用**:Ant Design([`useAllowClear.js:6`](https://unpkg.com/@rc-component/select@1.13.0/es/hooks/useAllowClear.js))、Element Plus([`useSelect.mjs:84`](https://unpkg.com/element-plus@2.14.10/es/components/select/src/useSelect.mjs))、Arco([`select-view.js:370`](https://unpkg.com/@arco-design/web-react@2.66.20/es/_class/select-view.js))、Mantine([`Select.mjs:103`](https://unpkg.com/@mantine/core@9.9.1/esm/components/Select/Select.mjs))。

### 欄位內搜尋框的寬度(`searchIn='trigger'`;2026-09-30 取代 60px 固定下限)

**規則**:欄位內搜尋框的最小寬 = **打的字的寬 + 插入點**,空的時候只剩插入點(欄位一個值都沒有時是提示字的寬 —— 依內容寬的欄位才放得下整句提示字,與下方「searchIn='trigger'」那條「字級、顏色、左緣與上一條的 span 逐像素相同」同一件事);它仍吃掉這一列剩下的空間(點那裡照樣是點輸入處),最寬到整列(字比整列還長時停在整列寬、在框裡捲動,同一般文字欄位)。「使用者永遠看得到自己打的字」這個理由不變,由下面兩條保證:

- `wrap`:打的字放不下這一列剩下的寬時,搜尋框整個換到下一列;空的時候不會自己佔一整列 —— **關著的欄位不會多出一列空白**。換到下一列時字從那一列的起點開始,與 Tag 盒的左緣同一條線(Tag 內距公式 `../Field/field-wrapper.tsx` `fieldTagInsetX` 那條邊)。
- 單行(+N):搜尋框要的寬算進「看得見幾個 Tag」—— 放不下時把最後幾個 Tag 收進 +N,讓出打字的位置;關著也算進去,點開時欄位才不跳(AI 提的;user 2026-10-27 對確認題 Q3 回覆照 AI 建議 = 維持)。Combobox 的 DOM 量測(`../OverflowIndicator/overflow-tag-list.tsx` `useOverflowCount`)與 PeoplePicker 頭像堆疊的公式(`../PeoplePicker/people-picker.tsx`)讀同一支量尺(`combobox.tsx` `findInlineSearchMirror`),打字變寬就重算。
  - **只有一顆也一樣讓位**:還沒打字時標籤留著,放不下就自己縮、讓出插入點(關著也一樣);打的字和標籤一起放不下 → 標籤收成「+1」,字刪光標籤就回來。

**作法**(不用 JS 量字寬、不訂任何 px 常數):

- 外層一格 grid,裡面一顆看不見的量尺(內容 = 打的字 + 一個空白;沒有值也還沒打字時 = 提示字)與輸入框疊在同一格:量尺撐出這一格要的寬,輸入框填滿這一格。外層 `flex: 1 1 auto` —— 基準寬 = 量尺寬(決定放不放得下這一列),再吃掉這一列剩下的空間。
- `wrap` 已有 Tag、還沒打字時這一格閒著:基準寬 0(`flex: 1 1 0%`)、負外距抵掉前一道 Tag 間距(插入點由輸入框的 `text-indent` 補回原位),不參與換列,所以每顆 Tag 都撐滿一列時也不多一列空白。
- **那一格的欄寬上限是整列**(`grid-template-columns: minmax(0, 100%)`),不能只靠外層 `max-w-full`:外層管不到隱含的 auto 欄,輸入框會跟著字長出欄位。
- 輸入框自己不帶寬(`width: 0`、`min-width: 100%`):原生輸入框就算 `size=1` 也有約 14px 的固有寬,會被算進基準寬,Tag 排滿時空的輸入框就自己擠到下一列。
- 輸入框其餘樣式消費 `../Field/field-wrapper.tsx` `bareInputStyles`,與 Select 觸發欄位內的搜尋框同一份;本元件只另加文字游標(`FIELD_TEXT_ENTRY_CURSOR`)與一列 Tag 高(`TAG_HEIGHT_PX`,照「列數 × Tag 高」公式,`../Field/field-controls.spec.md`「Tag 自己的 y」)。
- 閘 `scripts/gates/browser/searchable-menu-focus-invariant.mjs` `[typed-visible]`:比整列還長的字,框的右緣不超出欄位、框真的捲過去。

**世界級**:

- react-select 同一招:輸入框外層 `flex: 1 1 auto`、`display: inline-grid`,以 `::after { content: attr(data-value) " " }` 當看不見的量尺,輸入框 `minWidth: 2px`、`width: 100%`(<https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/components/Input.tsx#L63-L94>)。
- Ant Design(rc-select)多選:輸入框寬 = 量到的字寬(先把寬設 0 讀 `scrollWidth`,<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/SelectInput/Input.tsx#L144-L159>),樣式 `width: calc(var(--select-input-width, 0) * 1px)`、`minWidth: 4`、`maxWidth: 100%`(<https://github.com/ant-design/ant-design/blob/bde03c864b2e9feb7f86f86d8a4b4451f8aefa6a/components/select/style/select-input-multiple.ts#L135-L144>);單行 responsive 由 rc-overflow 把輸入框(suffix)的寬算進可見數(<https://github.com/react-component/overflow/blob/f1c801c98d76af8763448d3c55f88a7fc40ab5bc/src/Overflow.tsx#L238-L300>)。
- MUI Autocomplete 不同:輸入框 `width: 0`、`minWidth: 30`(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/Autocomplete/Autocomplete.js#L112-L115>)、`flexGrow: 1`(同檔 <https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/Autocomplete/Autocomplete.js#L192-L196>)—— 固定下限,這一列剩不到 30px 時同樣會自己換到一列空白。本 DS 取前兩家。
- 換到下一列時字從哪裡開始(AI 推導,照世界級的做法寫):Ant 的輸入框換列後從那一列的起點開始,只有它是整個欄位第一格時才另加內距(<https://github.com/ant-design/ant-design/blob/bde03c864b2e9feb7f86f86d8a4b4451f8aefa6a/components/select/style/select-input-multiple.ts#L88-L91>);react-select 的輸入框是值容器(`display: flex`、`flexWrap: 'wrap'`,<https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/components/containers.tsx#L90-L93>)裡的一般項目,只帶自己的外距 `baseUnit / 2`(<https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/components/Input.tsx#L53-L60>),換列後同樣從列首排起。空值時(沒有 Tag)欄位內距退回 `--field-px`,提示字的左緣與不可搜尋的欄位相同(見「邊界案例」Empty)。

範例:`combobox.stories.tsx`「搜尋」把搜尋框的位置切到欄位裡、`../PeoplePicker/people-picker.stories.tsx`「多人」最下面兩個欄位;`scripts/data/visual-assertions.json` 量 Tag 與搜尋框等高、列距 4px、搜尋框不單獨佔一列。2026-09-30 前的固定下限(`min-w-[60px]`)為什麼不行,逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」。

---

## readonly / disabled 的 Tag

- 沒有 dismiss 按鈕——不可操作
- disabled 的 Tag 換成停用的底與字色,同 Select(`../Select/select.spec.md`「選項顏色 `tagVariant`」);產品用 `tagRenderer` 自己畫的由產品換
- ChevronDown:**readonly 不顯示**(純值、不可開下拉)/ **disabled 保留**(類型身份 indicator,`fg-disabled`,`pointer-events-none`)/ naked cell 依 `showDisplayEndIcon`。打開時要不要換成搜尋圖示,住 `../Field/field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」段
- 沒有 clear 按鈕——不可清除
- 溢出行為與 edit 模式相同（+N 指示器）

---

## Loading(2026-09-09:兩件事 = user 原話「但這跟選單的內容讀取是兩件事欸」;拆成兩個字 = AI 建議、user 採納「Props改名照你建議」)

- `loading` = **這個值**在讀取 / 驗證 / 儲存:觸發點右側、ChevronDown 左邊轉圈 + 觸發點 `aria-busy`,選單照常可開可選。住 `../Field/field-controls.spec.md`「Loading state」。
- `optionsLoading` = **選項清單**在抓:轉給 SelectMenu,指示只在選單內,**觸發點與浮層搜尋列都不轉圈**。住 `../SelectMenu/select-menu.spec.md`「Loading」。
- `optionsError` = 選項清單抓失敗:轉給 SelectMenu,清單裡一列「選項載入失敗，請重試」,欄位不變紅。住 `../SelectMenu/select-menu-load-error.spec.md`。

**遠端搜尋**(`filterOption` / `onSearchChange` / `suggestions` / `suggestionsLabel` / `searchHintText`):原樣轉給 SelectMenu,規則與 user 原話住 `../SelectMenu/select-menu.spec.md`「遠端搜尋」「Suggestions」。Combobox 自己只多兩件:

- **可搜尋時搜尋字一律由本元件持有**、以受控 `search` 交給 SelectMenu,兩種搜尋框位置都是(欄位上的一鍵清空才碰得到浮層內搜尋框的字);清空規則住 SelectMenu、經 `onSearchChange('')` 叫本元件清(「搜尋關鍵字何時保留、何時清空」實作條)。
- 已選 tag 的 label 同時回查 `options` 與 `suggestions`(`combobox.tsx` `items`)。

---

## 邊界案例

- **清單的高度上限(`maxHeight`,2026-11-24)**:預設半列原則(最後一列切在半列),傳 `maxHeight`(數字 px 或字串)取代預設、不超出可用高;轉給 SelectMenu(`../SelectMenu/select-menu.spec.md`「清單的高度上限」)。
- **選項上千個、開得慢(`virtualScroll`)**:預設關;開了只把看得到的選項放進 DOM,取捨住 `../SelectMenu/select-menu.spec.md`「長清單只畫看得到的列」。
- **分組(`groups`)與浮層最小寬度(`minWidth`)**:兩個都原樣轉給 SelectMenu。`groups` 與選項的 `group` 欄位配對,何時分組、標題與分隔線照 `../SelectMenu/select-menu.spec.md`「分組（group）」;`minWidth` 只能把下限往上拉(有效下限 = max(觸發欄位寬, 15rem, minWidth)),照同檔「視覺 vs 語意」。分組的樣子看 `../Select/select.stories.tsx`「搜尋分組選項」(同一份 SelectMenu)。
- **Disabled**:Field SSOT own(`Field/field-controls.spec.md`)。trigger / tag dismiss / 搜尋 input 全部 disabled,token 走 M24 state precedence(`text-fg-disabled`);已選 Tag 的 dismiss X 自動隱藏(見「readonly / disabled 的 Tag」段)。
- **Loading**:見「Loading」段。
- **Empty(no search results)**:清單只剩一列 `emptyText`(未傳時「沒有選項」)——只在真的沒有任何可選時;遠端搜尋還沒打字是建議群組或「輸入關鍵字搜尋」提示列(`../SelectMenu/select-menu.spec.md`「Empty state」「Suggestions」)。
- **建立新選項(`creatable` / `onCreate` / `createLabel`)**:原樣轉給 SelectMenu,搜尋非空且無完全同名既有選項時顯示建立列(`Plus` + `createLabel`)【AI 推導】;顯隱與互動的 SSOT 住 `../SelectMenu/select-menu.spec.md`「Creatable（建立新選項）」。對齊 Ant tags / react-select Creatable([來源](https://github.com/JedWatson/react-select/blob/4b6948078684bee394e09dd8e7cdc2d7f89e0fad/packages/react-select/src/useCreatable.ts#L82-L95)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/select/index.en-US.md#L94))。
- **Empty(no value selected)**:`value=[]` 時不渲 Tag 區,欄位內距退回標準 `--field-px`(同一個 `hasTags` 判斷式)。提示文字一律是 `placeholder`(未傳時「選擇…」)。**由誰顯示它,看搜尋框在哪**:
  - 不可搜尋 / `searchIn='menu'`:一顆 placeholder span(`text-fg-muted`、單行省略)。
  - `searchable` + `searchIn='trigger'`:**欄位內的搜尋框恆在**,不論有無已選、浮層開或關都渲染,永遠是 Tag 區的最後一格:
    - 空值時它佔滿 Tag 區,由自己的 `placeholder` 屬性顯示同一句字(字級、顏色、左緣與上一條的 span 逐像素相同);開啟後插入點就在這裡,打字即過濾,關著時打字也會把清單打開(焦點停在觸發區本身時打字同樣 —— 焦點交給這個搜尋框、字落進來,`../SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard 段)。
    - 有 Tag 時接在後面、不顯示提示字(`../PeoplePicker/people-picker.spec.md` §E「Avatar-presence → placeholder」)。
    - **只選「不限」時**它佔滿 Tag 區,「不限」照單選欄位的讓位做法畫在同一格(關著黑字、打開還沒打字變灰色提示且讀屏略過、一打字就讓位、字刪光回來;`../SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」)。
    - 狀態轉換時不換輸入框:第一次選(空 → 有值)、在清單裡取消最後一項或按最後一個 Tag 的 ×(有值 → 空)都不卸載;焦點與關鍵字照 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段與「搜尋關鍵字何時保留、何時清空」走。
    - 它不是另一個 Tab 停靠點(`tabIndex=-1`,見「禁止事項」單一鍵盤聚焦點):開啟時由 `onOpenAutoFocus` 把焦點交給它,滑鼠點它也會聚焦。開著時點它 = 點欄位(`../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」一)。
  - 機械閘:`scripts/gates/browser/searchable-menu-focus-invariant.mjs` 對每一個欄位內搜尋 × 多選,按 Tag 的 × 移到 value=[] 後量搜尋框看得見、點得到、打得進字、`Enter` 選得到且清空關鍵字(規則與整支閘的範圍見 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段)。
- **Dark mode / density**:走 Field + SelectMenu SSOT 自動 adapt。

## 驗證時機

走 Field SSOT(`Field/form-validation.spec.md`)。Combobox 為 form control,validation 行為:

- `required` + `value=[]` → submit 時 trigger error,`aria-invalid="true"` + error border
- 錯誤文字用 `<FieldError>`,顯示在欄位下方
- 可附 `min` / `max` selected count 限制(consumer 自驗,Combobox 不獨立 own validation rules)
- 何時驗證、何時清掉錯誤:`../Field/form-validation.spec.md` 規則 1-9

## 表單整合(`useFormValidation`,2026-10-01)

`<Combobox {...form.getInputProps('tags')} />` 直接接得上(`../Field/form-validation.spec.md` v1 邊界 (a));接線照 Select 的 allowlist 做法(`combobox.tsx` ComboboxProps 檔頭):

- `name` 掛在**可聚焦的觸發區**(規則 8「焦點移到第一個錯誤欄位」以 `name` 定位並聚焦;Combobox 沒有任何隱藏的原生控件,觸發區就是唯一的焦點站 —— 「單一路徑(不分裝置)」)
- `onBlur`:**觸發區 + 它的清單浮層 + 「+N」浮出清單 = 同一個欄位**(`../../lib/composite-field-focus.ts`)—— 開啟時焦點搬進浮層、或按「+N」卡裡的 Tag ×(卡在另一個 portal,以 `../OverflowIndicator/overflow-indicator.tsx` `contentId` 認得)都不算離開,規則 2 的驗證只在真的離開時跑一次。哪些情形算離開一次只住 `../Field/form-validation.spec.md`「可執行層:`useFormValidation`」v1 邊界 (a);判準由 SelectMenu 掛(`onFieldBlur` / `fieldParts`)
- `onKeyDown`:consumer 先跑、擋了預設就不走元件導覽;規則 4 的 Esc 回復只在那一下**歸欄位**時動作(`../../lib/overlay-escape.ts`):清單開著按 Esc 只關清單、值不動;清單關著、值改過 → 回復值(規則與出處 `ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)
- `data-*`(`data-form-validation` 歸屬標記、`data-escape-layer` Esc 層宣告)轉到觸發區

## Ref 契約(cross-mode 例外,2026-07-17 原記 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)

Combobox 是 **4-mode field**(edit / view / readonly / disabled),各 mode 渲染**本質不同的 subtree**(edit = 觸發區 + 自建浮層選單,沒有隱藏的原生控件;view/readonly = `ReadonlyMultiSelect`)。**`ref` 只保證在 edit mode 指向 trigger root(`__triggerRef`)**;view / readonly / disabled mode **不保證穩定 root**(對齊 React「avoid over-exposing DOM nodes in higher-level components」)。需在任意 mode 取穩定 DOM root 的 consumer 應在外層自包一層容器,不依賴 Combobox `ref` 跨 mode 一致。

---

## 禁止事項

- ❌ 不在已選中的選項上再顯示 dismiss 以外的互動——Tag 只能被移除，不能被編輯或重新排序
- ❌ 溢出指示器 `+N` 不可省略——使用者需要知道有多少被隱藏的項目
- ❌ 不破壞「單一鍵盤聚焦點 + 多滑鼠點擊區」無障礙——浮層選單（`role="combobox"` 容器 + 選單鍵盤導覽）提供完整鍵盤可達性，欄位內的滑鼠點擊區不可加 `tabIndex` 搶 focus（見「A11y 預設」段）
- ❌ 欄位內搜尋框跟著「有沒有 Tag」掛載 / 卸載 —— 空值時沒有地方打字、取消最後一項會讓關鍵字看不見卻仍在過濾(見「邊界案例」Empty)
- ❌ 單選、法律 / 權限類、2-5 個固定而且放得下全部的多選用 Combobox —— 見「何時不用」與「與 Checkbox stack 的分界」

---

## Internal API（PeoplePicker stack wrapper 私用，end-user 勿用）

`tagWrapperClassName` / `overflowWrapperClassName` / `tagAreaGapPx` / `tagAreaPaddingLeftPx` / `visibleCountOverride` / `yieldedTagText` 是 Combobox overflow 量測層的內部 hook,只供 DS-internal wrapper(PeoplePicker)用,已標 `@internal`。`tagAreaPaddingLeftPx` 目前沒有人用,保留供未來精準 padding,新 consumer 請先評估。`overflowShape` 是 public typed enum(矩形/圓形 +N),不在此列。

---

## A11y 預設

**Focus**:欄位外框的焦點指示(含關閉時的觸發器、自己的浮層開著時、唯讀態)照 `../Field/field.spec.md`「A11y 預設」Focus 段,本元件不重述(owner = `ds-canonical/references/focus-canonical.md` 規則二「Field 家族控件本身」列 + 「唯讀的 Field 控件」列);不分裝置同一條。閘:`virtual-cursor-modality-invariant.mjs` G / H 段。

### 單一路徑（不分裝置）

**2026-09-18 user 拍板逐字**:「我完全不想要為了手機客製化元件,我希望就是 SSOT,直接用桌機版的,
什麼都完全不動,就只是讓手機跟桌機同步而已」。

Combobox **只有一條實作**,觸控裝置看到的跟桌機完全一樣:觸發區是一個 `role="combobox"` 的容器（`aria-expanded` / `aria-controls` 指向選單 / `tabIndex={0}` 可 tab 聚焦），開啟後是自建浮層選單（內含搜尋 + 選項清單）。「手機上要另做嗎」這一題已經定案:不另做。

**鍵盤**:Tab 聚焦觸發區，方向鍵在選項間移動，Enter 選取，Esc 關閉。滑鼠點選與 `Enter` 選完,焦點都不離開開啟時的落點。開著時的落點與 `Tab` 看搜尋框在哪(觸發區宣告與 `onOpenAutoFocus` 用同一個條件,`combobox.tsx`):

| `searchIn` | 開啟後焦點 | `Tab` / `Shift+Tab` | 觸發區宣告 |
|---|---|---|---|
| `'menu'`(預設,可搜尋與否皆同) | 進到浮層 | 在面板裡繞圈;停哪幾格見下面指的那一節(選項不是 Tab 的一格) | `aria-haspopup="dialog"` |
| `'trigger'` | 留在觸發區(可搜尋時在欄位內的搜尋框),清單靠該輸入框上的 `aria-activedescendant`(沒開搜尋 = 沒有輸入框,寫在觸發區本身) | 照 DOM 順序走,浮層隨之收起;觸發區已是頁面最後一格時會走進浮層並在裡面繞圈 | `aria-haspopup="listbox"` |

規則與 W3C 出處的單一住所 = `../SelectMenu/select-menu.spec.md`「A11y 預設」(Focus 段、Keyboard 多選 Tab 列);開啟時焦點落點的全家族規則住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」三。

**欄位內搜尋框的名字 = 欄位的名字**:consumer `aria-label` 優先,其次 Field label(`aria-labelledby`),兩者都沒有才用 `searchAriaLabel`(預設「搜尋選項」)—— 與 Select 欄位內搜尋框同一條(`../Select/select.spec.md`「ARIA / Pattern」)。焦點在觸發區上打字會把焦點搬進這顆輸入框,名字不同就聽不出還在哪個欄位(WCAG 2.4.6 / 4.1.2)。浮層內搜尋框(`searchIn='menu'`)在浮層那一層裡,仍用 `searchAriaLabel`。

**輸入法組字中**的 `Enter` / 空白 / 方向鍵 / `Esc` 是在選字:觸發區 `onKeyDown` 開頭先問 `../../lib/ime-composition.ts` `isImeComposing`,不開關選單、不轉送給清單;`Esc` 另有 Radix 在 document 捕獲階段那一條(只看 `event.key`,<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/use-escape-keydown/src/use-escape-keydown.tsx#L14-L19>),由浮層 `PopoverContent` 的 `onEscapeKeyDown` 經 `../../lib/overlay-escape.ts` `withOverlayEscape` 擋掉。

#### 為什麼移除原本的觸控分支

2026-09-18 前,觸控裝置走一個隱藏的原生 `<select>`。移除的理由不只是 user 要一致:原生 `<select multiple>` 在任何裝置上都**不是下拉**(瀏覽器改渲染成常駐捲動清單),那條路徑先天做不到多選選單,而且搜尋 / 全選 / 分組 / 遠端搜尋 / 可建立 /「不限」在觸控上全部無效、沒有任何警告。[Base UI](https://base-ui.com/) 也是同一元件 + `multiple`,觸控只調定位與 modal 行為;[Apple HIG](https://developer.apple.com/design/human-interface-guidelines/pop-up-buttons) pop-up button「iOS 無額外考量」。

**刻意不為觸控加大尺寸**:為手機另訂一套尺寸會製造第二套規格,正是這次要消滅的東西(390px 寬下浮層實測 356px、不溢出、高度放得下)。列高照 DS 自己的地板(`../../tokens/uiSize/uiSize.spec.md`「元件高度地板」);**依據不是觸控尺寸建議**(`ds-canonical/references/hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」)。

**同一條的還有**:`PeoplePicker` 多人(包 `<Combobox>`)、`DataTable` 的多選儲存格、`Select`(`../Select/select.spec.md`「單一路徑（不分裝置）」)。

**閘**:`scripts/gates/browser/combobox-single-path-invariant.mjs` —— 在 `(pointer: coarse)` 為真的瀏覽器 context 下確認欄位裡沒有原生 `<select>`、點下去開的是 cmdk 浮層、搜尋 / 全選 footer /「不限」列 / 分組分隔線都在、浮層不溢出;對照組塞回原生 `<select>`,必須紅。

**為什麼欄位裡的滑鼠點擊區不加 `role="button" tabIndex`**: 每個點擊區都加 `tabIndex={0}` 會搶走真正聚焦目標（combobox 容器,只有這一個）的 tab focus，反而破壞鍵盤體驗。所以混合型控制項一律「單一鍵盤聚焦點 + 多個滑鼠點擊區」;這是評估過的做法,不是需要修復的 bug。

---

## 相關

- `../Select/select.spec.md` — 單選對應元件；「與 RadioGroup 的分界」是 Combobox vs Checkbox stack 的 framework 來源
- `../Checkbox/checkbox.spec.md` — Checkbox stack（多選全可見場景）
- `../TreeView/tree-view.spec.md` — 階層式選擇
- `../Switch/switch.spec.md` — 布林開關群組
- `../Field/field-controls.spec.md` — Field Control 共用規則（mode / size / endAction / error）
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/combobox.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `action-bar.spec.md`
- `agent-panel.spec.md`
- `overflow-indicator.spec.md`
- `people-picker.spec.md`
- `select-menu.spec.md`
- `select.spec.md`
- `tag.spec.md`
