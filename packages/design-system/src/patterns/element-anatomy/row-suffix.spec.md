<!-- @benchmark-cited: 2026-12-12 從 item-anatomy.spec.md 原文搬出(BL-373),外部對照各自在段內附一手來源(同 item-anatomy.spec.md 檔頭)。 -->
<!-- @split-from: packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md -->
# 列後面的東西(Row suffix)設計原則

**Layout Family**:Family 1(選單項)+ Family 2(清單列)的子規格 —— 列的字後面、行尾、列尾放什麼與怎麼對齊;列本身的結構(四個 slot、前綴、24px 閾值)走 `item-anatomy.spec.md`。

**本 spec 是「列後面的東西」的獨立 SSOT**(2026-12-12 從 `item-anatomy.spec.md` 原文搬出,BL-373 —— 該檔超過行數上限;同 2026-04-24 `inline-action.spec.md` 的拆法)。下面各段的文字、日期與出處照搬,只把指回 `item-anatomy.spec.md` 的段名補上檔名。

---

## 列後面的東西:三個位置

> 「一列的字後面放什麼、放哪、怎麼對齊」的唯一住處(2026-12-09 user 定)。各元件規格只寫自己的參數對到哪個位置,不重寫規則。
> 「對第一行中線、比那一行高的溢出不撐高」這條本身的原則正本(含兩個例外、程式兩層寫法)= `element-anatomy.spec.md`「第一行中線」;本節寫三個位置各對哪一條線。

**一句話**:放在某一行的東西對那一行;放在列尾的東西對前綴那條線(列尾自己比 24px 高、又有說明時,這條線就是兩行字中間,同大前綴)。**對齊由 DS 固定,產品只選位置與內容**(下面的「建議放」是建議,產品可依情境調整;對齊不能改)。

```
[前綴]  名字 [名字後面] ············ [第一行行尾]  [列尾]
        說明 ························ [第二行行尾]
```

### 三個位置

| 位置 | 在哪 | 上下對哪裡 | 建議放(= 下面「這樣東西放哪」第幾題的答案;放什麼只寫在那張表) |
|---|---|---|---|
| **名字後面** | 緊接名字、同一行(間距 8)。名字太長時名字先截斷,它留著 | 名字那一行 | 第 4 題:補充這個名字的註記 |
| **行尾** | 某一行的最右邊;每一列的右緣對成一直線 | 那一行 | 第 3 題:要上下比較的東西(先第一行行尾,塞不下才用第二行行尾)。第 1 題:列尾會和行尾不同高的列,整列的操作也排在第一行行尾 |
| **列尾** | 整列的最右邊 | 前綴那條線(下表) | 第 2 題:整列的操作或控制 |

列尾對哪裡(跟前綴同一條線,公式在 `item-anatomy.spec.md`「24px 閾值對齊規則」):

| 這一列 | 列尾對 |
|---|---|
| 前綴 ≤ 24px 或沒有前綴、列尾裡的東西也都 ≤ 24px;或沒有說明 | 第一行 |
| 有說明,而且大前綴(> 24px)或列尾裡有 > 24px 的東西(欄位高的下拉、28 的角色鈕) | 前綴的對齊盒中線 =「名字一行 + 間距 + 說明一行」的中間(同一條公式)。**不是整列中間**:說明有兩行以上時,前綴和列尾都留在前兩行中間 |

**為什麼沒有前綴、列尾 ≤ 24px 的兩行列仍對第一行**:同一份清單常有的列有小圖示、有的沒有;沒有前綴的列要跟小前綴的列同一條線(第一行),否則同一份清單的列尾高低不一;≤ 24px 的東西對第一行時落在列的上內距裡、不凸出【AI 推導,依 user 2026-12-12 推理「有不超過24px的前綴時，列尾一樣對齊第一行？我覺得是，否則對齊的基線就會歪七扭八？用這樣推到底該做什麼選擇？」】。**為什麼 > 24px 的列尾改對兩行中間**:它對第一行會凸出第一行(實量:掃描式 md 列上內距約 6.9px,32px 下拉對第一行中線約凸出 5.5px;沒有前綴的兩行列放 32px 下拉,對第一行 = 下拉上緣貼齊列頂 0px、下方 17.6px,對兩行中間 = 上下各 8.8px),小尺寸可能壓到上一列;佔兩行高的東西就對兩行中間,跟大前綴同一個盒子(經過與原話見「來由」)。量法(誰算大):列尾裡畫出來的東西,最高的那一個的高度 > 24px,不看它是什麼元件。

**直式 DescriptionList 的值沒有列的上內距**:值上方只有標籤 → 值的 2px,24px 頭像的上溢出(1.5px)落不進去、會吃掉這段間距,所以那裡改由值往下推上溢出量、下溢出落在 item 之間的間距 —— `../../components/DescriptionList/description-list.spec.md`「間距 › Vertical orientation」。

FileItem 大縮圖版的縮圖靠上不是例外,前綴的對齊見 `../../components/FileItem/file-item.spec.md`「Rich Avatar 對齊的明文例外」。它的列尾照上表,對「檔名一行 + 間距 + 說明一行」的中間(2026-12-09 user 定)。

### 一條限制:行尾和列尾不以不同的基準同時出現

兩者都在右邊,一個對某一行、一個對前綴;高低不同,畫面就亂。下表每一列怎麼放,都是下一張表「這樣東西放哪」的答案(右欄是題號),不另立規則。

| 這一列 | 右邊怎麼放 | 題 |
|---|---|---|
| 前綴與列尾都 ≤ 24px(或沒有前綴)、或沒有說明 | 列尾就在第一行,和第一行行尾同一條線:兩者都能用(例:設定列「繁體中文 ›」) | 2、3 |
| 大前綴 + 有說明,右邊有要上下比較的東西 | 列尾會落在兩行之間,和行尾不同高 → 只用行尾:操作排在第一行行尾的最右邊(例:通知列「10:42 ⋯」) | 1、3 |
| 大前綴或大列尾 + 有說明,右邊只有操作 | 只用列尾,對兩行字中間(例:成員名單的 ×、通知設定列的頻率下拉) | 2 |
| 大列尾 + 有說明,右邊還有要上下比較的東西 | 比 24 高的控件放不進行尾(行尾限 24px)→ 這一列不放行尾,要比較的值就寫在控件上(下拉顯示目前的值)【AI 推導:由上面兩列與 `item-anatomy.spec.md`「名字後面與行尾限 24px 高」推出】 | 2 |
| 大前綴或大列尾 + 有說明,操作滑過 / 聚焦才出現、出現時行尾藏起 | 兩者沒有同時看得到 → 操作放列尾,它出現時行尾藏起(成組切換,寫法見「怎麼寫」) | 2 |
| 第一行行尾 + 第二行行尾 | 各跟各的行,可以並存(例:聊天列表右上時間、右下未讀數) | 3 |

### 一翻兩瞪眼:這樣東西放哪

| 從上往下問,第一個「是」就是答案 | 是 → 放 | 例 |
|---|---|---|
| 1. 它是對整列做事的操作或控制,而且這一列的列尾會和行尾不同高嗎?(= 大前綴 + 有說明的列,右邊又同時看得到第 3 題的東西;操作本身比 24 高 → 上表「大列尾 + 有說明」那一列) | **第一行行尾**,排在最右邊;這一列不放列尾。鈕 ≤ 24px,不撐高那一行 | 通知列時間右邊的「⋯」;大頭像 + 說明的選單項,標籤右邊的箭頭 |
| 2. 它是對整列做事的操作或控制嗎?(緊貼操作、或滑過會換成操作的狀態,算同一組 —— 「換成操作的狀態」= 狀態本身就是這個操作的前一態,滑過換成它自己的下一步,如 FileItem 的 ✓ → 下載、✗ → 重試;時間、未讀數滑過被整列的操作取代不算,它們是第 3 題、照「一條限制」倒數第二列成組切換【AI 推導,2026-12-20 BL-370,出處四條:本表第 3 題那一列的例子欄點名「時間、狀態、未讀數」,答案第一行行尾 / 第二行行尾;本檔「一條限制」表倒數第二列專講操作出現時行尾藏起、操作放列尾;`governance/backlog/items.json` BL-370 suggestion「「滑過 / 聚焦時行尾藏起、列尾出現」做成一組開關」、title「滑過時用列尾取代行尾」;FileItem 的互換是「狀態 icon 自動換成「相應的操作」」(`../../components/FileItem/file-item.spec.md`「Status ↔ Action hover-swap」)】) | **列尾** | ×、⋯、開關、勾選、下拉、前往箭頭、快捷鍵;FileItem 的百分比與 ✓ / ✗ |
| 3. 使用者會上下比較它、每一列都到同一個位置找它嗎? | **第一行行尾**;第一行行尾已經有時間、人數,或塞不下 → **第二行行尾**(要有說明)。只有一個計數(未讀數),右邊沒有別的行尾 → **列尾**(這時沒有第二個基準,不會高低不同);同一份清單有的列還有時間、人數時,整份都放行尾【後半句 AI 推導 2026-12-22,由「同一份選單整份照同一種做」推出】 | 時間、狀態、未讀數、金額、目前的值;每一列都有的標籤、釘選圖示 |
| 4. 它是補充這個名字、只有部分列才有嗎? | **名字後面**;名字設成可換行的列 → **第一行行尾** | 「外部」「你」「新」、已驗證、靜音;只有部分列才有的標籤、釘選圖示、狀態文字 |

### 各種列怎麼放

| 列 | 前綴 | 名字後面 | 第一行行尾 | 第二行行尾 | 列尾 |
|---|---|---|---|---|---|
| 聊天列表 | 大頭像 | 「外部」標籤、靜音圖示 | 時間;要放操作 → 排在時間右邊(第 1 題) | 未讀數 | 不放(第 1 題) |
| 郵件列表 | 大頭像 | 討論串封數 | 日期;要放操作 → 排在日期右邊(第 1 題) | 附件 / 星號圖示 | 不放(第 1 題) |
| 通知列表 | 大頭像 | — | 時間、⋯(第 1 題) | 未讀點 | 不放(第 1 題) |
| 成員 / 分享名單 | 大頭像 | 「你」「擁有者」 | — | — | 角色下拉、× |
| 檔案列(小圖示) | 小圖示 | — | — | — | 下載、× |
| 檔案列(大縮圖 + 說明) | 大縮圖 | — | — | — | 百分比、✓ / ✗、下載、×(右邊只有操作那一組 → 第 2 題) |
| 選單項 | 小圖示 | 「新」標籤 | 標籤 | — | 快捷鍵、箭頭、開關 |
| 設定列 | 無或小圖示 | — | 目前的值 | — | 開關、前往箭頭 |
| 設定列(名字 + 說明,列尾是欄位高的下拉) | 無或小圖示 | — | 不放(值寫在下拉上) | — | 下拉,對兩行字中間 |
| 側欄項 | 小圖示 | — | 計數 | — | 滑過的 ＋ / ⋯ |
| 搜尋結果 / 命令面板 | 圖示 | 類型標籤 | 日期 | — | 快捷鍵 |
| 任務列 | 勾選框 | 標籤 | 到期日、負責人 | 專案名 | ⋯ |

### 怎麼寫

| 位置 | 以零件組的列 | `MenuItem`(DropdownMenu / Command / SelectMenu 的選項都經它) |
|---|---|---|
| 名字後面 | `<ItemContent labelEndContent>` | `labelEndContent`(同名轉給 ItemContent;0.1.0-beta.168) |
| 第一行行尾 | `<ItemContent labelLineEndContent>` | `tag`(DropdownMenu 的 `badge` 跟 `tag` 同時有、又沒有說明時也在這裡、`tag` 右邊) |
| 第二行行尾 | `<ItemContent descriptionLineEndContent>`(要有 `description`) | `descriptionLineEndContent`(同名轉給 ItemContent,要有 `description`;0.1.0-beta.168);DropdownMenu 的 `badge` 跟 `tag`、`description` 同時有時自動放這裡 |
| 列尾 | `<ItemSuffix>` | `endContent`、`switchIndicator`(DropdownMenu 的 `endIcon` / `shortcut`、單獨的 `badge` 組進 `endContent`) |
| 成組切換(列尾滑過才出現、出現時行尾藏起) | 列尾放一顆 `<ItemSuffix hoverReveal>`,行尾照上面寫;不另傳參數 | `endContent` 只放一顆 `<ItemSuffix hoverReveal>`(0.1.0-beta.168) |

- **MenuItem**:`tag` 是第 3 題的東西(第一行行尾),`endContent` / `switchIndicator` 是整列的操作或控制(第 2 題 → 列尾)。小前綴或沒有說明的列,列尾就在第一行,所以「值 + 箭頭」一起放 `endContent` 與分開放畫面相同。大頭像 + 說明的列:沒有 `tag` → `endContent` 是列尾,跟頭像同一條線;有 `tag` → `endContent` 排在第一行行尾、`tag` 的右邊(第 1 題)。`endContent` 裡有比 24 高的東西 + 說明(不論前綴):沒有 `tag` → 列尾對兩行字中間;有 `tag` → 同上排在第一行行尾(行尾限 24,這是誤用,見「一條限制」)。**有第二行行尾(`descriptionLineEndContent`)的列**:右邊一定看得到第 3 題的東西 → 大頭像 + 說明的列 `endContent` / 開關排在第一行行尾的最右邊、不放列尾(不論有沒有 `tag`,第 1 題);小前綴的列列尾照舊在第一行,和兩個行尾並存。這種列的第一行行尾(`tag` 與排在它右邊的操作)跟第二行行尾一起由 `ItemContent` 排,右緣對成一直線、與字的最小距離照下一條;沒有第二行行尾的列,`tag` 照舊住 MenuItem 自己的後綴容器(畫面相同)。例外:`endContent` 只裝一顆滑過才出現的 `<ItemSuffix hoverReveal>` 的大頭像 + 說明列,走下面「成組切換」。
- 行尾是這一列最右端的東西(後面沒有列尾)時,`ItemContent` 傳 `rowPaddingEnd`(同 `ItemSuffix`):它與字的最小距離 = 列的右內距(「列的右端後綴與內容的最小距離」)。
- 名字設成可換行(`labelTruncate={false}`)的列不放名字後面(它會排在名字那一塊的右邊,不是最後一個字後面),改放行尾。
- 行尾的純文字(時間、人數、狀態這類)預設弱化色(`text-fg-muted`),字級跟這一列的說明同一級:快速找的列 12、閱讀的列 14、大尺寸的列 14;沒有說明的列跟名字一樣大、只弱化顏色;子選單列尾的目前的值(主題 › 深色)照舊跟名字一樣大(它在列尾、不在行尾)。字級掛在裝字的那一層、不掛那一格(格子的一行高仍是名字那一行,對中線不變);這是預設,傳入的元素自帶字級 / 顏色時照它自己(產品要別的字級就傳帶字級的元素),圖示不改顏色:直接傳進來的圖示照名字的顏色,不跟著變弱化色。沒寫顏色的元素跟著弱化色(包在它裡面的圖示也跟它走)。`ItemContent` 的 `labelLineEndContent` 與 `MenuItem` 的 `tag` 結果相同【沒寫顏色的元素這一句 AI 推導,0.1.0-beta.168 BL-787:依據 = 本條「時間」的例子包在沒寫顏色的 `<span>` 裡也要弱化;修前 `ItemContent` 連圖示一起弱化、`MenuItem` 連這種元素都不弱化,各錯一半】。字級表只住 `item-anatomy.tsx` `descriptionTextClass`(說明那一行共用同一份)。照第 1 題排在第一行行尾的操作,寫在 `labelLineEndContent` 裡、放最後一個(例:`<><span>10:42</span><Button size="xs" iconOnly … /></>`)。【0.1.0-beta.168 BL-754,user 2026-12-19 核准協調者寫的這一句(字級那半句),原話逐字:先問「行尾預設字體大小跟description 差不多即可吧？」,再答「可以，這是預設值，消費者可以再客製化對吧？」(問句;客製化 = 上面「傳入的元素自帶字級時照它自己」)。修前寫「字級同那一行」,MenuItem 的 `tag` 純文字也沒套弱化色(BL-754 R2,程式違規格)】
- 既有先例不變:區段標題的展開箭頭(名字後面)、分組標題的計數(行尾)—— 見 `item-anatomy.spec.md`「Row primitives 必須共用的規格」。
- **成組切換**(0.1.0-beta.168,BL-370):大前綴 + 說明的列,列尾只放一顆滑過才出現的 `<ItemSuffix hoverReveal>` 時,它出現(滑過 / 鍵盤走到)那一刻同一列的行尾(兩行都是)藏起、不佔位,列高不變;它收起時行尾回來。列尾裡有 > 24px 的東西 + 說明的列(列尾也跟前綴那條線、不在第一行)一樣;出現的條件不另寫,跟著列尾有沒有出現走(裡面選單開著、宿主另加的出現條件也算)。不另傳參數,放進哪個位置就定了。藏起 = 寬 0 + 透明,讀屏照樣念得到。所以這種列的行尾只放狀態(時間、未讀數),操作都放列尾。小前綴或沒有說明的列,列尾在第一行、和行尾並存(「一條限制」第一列),不藏。MenuItem:有 `tag` 或第二行行尾、`endContent` 只裝一顆 `<ItemSuffix hoverReveal>` 時(不論前綴),`tag` 進內容欄的行尾、那一顆直接當列尾(第 2 題),不排進第一行行尾 —— 第 1 題只管同時看得到的操作;也不包後綴容器 —— 包著的話它收起時容器的補距與 gap 仍佔位(下一節「沒出現時不佔位」;BL-370 規格核對 B-7)。大前綴 + 說明的列它出現時行尾藏起,小前綴的列並存。實作:`ItemSuffix` 量自己的寬、出現時在自己身上標 `data-row-end-shown`,行尾的藏起只住 `../../styles/base.css` `line-end-swap`。範例:`Patterns/Item Anatomy`「滑過才出現的操作:行尾讓位給列尾」、`Command`「對話列的封存鈕」。
  - **行尾怎麼藏**:寬 0 + 透明 + 裁掉,不佔位,名字 / 說明用滿那一行;列高不變。【AI 推導,2026-12-20:三家藏起的那一格都不留位置 —— Fluent Northstar 藏起的 header media 套 `screenReaderContainerStyles`(1px、`position: 'absolute'`)、content media `display: 'none'`([來源](https://github.com/microsoft/fluentui/blob/1686a4eba6f81f6e7b4b49ba3fad57bce5ea6d37/packages/fluentui/react-northstar/src/themes/teams/components/List/listItemStyles.ts#L21-L29);[樣式來源](https://github.com/microsoft/fluentui/blob/1686a4eba6f81f6e7b4b49ba3fad57bce5ea6d37/packages/fluentui/react-northstar/src/utils/accessibility/Styles/accessibilityStyles.ts#L3-L13));Fluent 2 Tree 動作出現時不畫 `aside` 那一格(`useTreeItemLayout` 只在 `isActionsVisible` 為 false 時給 `aside` slot,[來源](https://github.com/microsoft/fluentui/blob/f16a9bb9a30ef8c648e4c38056d0fcf810078b92/packages/react-components/react-tree/library/src/components/TreeItemLayout/useTreeItemLayout.tsx));Atlassian 側欄列滑過 / 焦點時 `elemAfter` 改 `display: none`,原註解「remove elemAfter to make more space for actionsOnHover」([來源](https://bitbucket.org/atlassian/atlassian-frontend-mirror/src/baca770d717216f68e5636da40c1113b09319cf0/navigation/side-nav-items/src/ui/menu-item/menu-item.tsx));下一節「沒出現時不佔位」寫的是動作鈕,行尾這一條另有上面的依據,不是外推】
  - **藏哪幾個**:同一列的行尾全藏(第一行、第二行)。DropdownMenuItem 沒有放滑過才出現列尾的位置(它的列尾只組 `badge`、`endIcon` 與 `shortcut`),不會發生成組切換,它的 `badge` 照常顯示。【AI 推導:只藏一個,留下的那一個對自己那一行、列尾對兩行中間,又是本節開頭「兩者都在右邊,一個對某一行、一個對前綴;高低不同,畫面就亂」;Northstar 兩個都藏(同上)】
  - **讀屏**:藏起的行尾照樣念得到(不用 `display: none` / `visibility: hidden`)。【AI 推導:DS 既有 `../../components/FileItem/file-item.spec.md`「hover-swap 不改變 SR 語意」;鍵盤反白這一列就會藏起,拿掉的話讀屏走到這一列時正好念不到時間與未讀數;外部各家不一(Northstar 時間照念、`screenReaderContainerStyles` 註解「Visually hides elements which remain visible for screen reader」;它的 content media、Fluent 2、Atlassian 拿掉),DS 既有立場優先(`../../../ds-canonical/rules/meta-patterns.md` M23)】
  - **選單裡的「聚焦」**:選單的聚焦是虛擬游標(cmdk `data-selected`、Radix `data-highlighted`),不是 `:focus-visible` → 宿主照下一節「實作」掛 `group-data-[selected=true]/menu-item:hover-reveal-expanded`,只在鍵盤移動游標時掛(先例 `../../components/AgentPanel/agent-panel.tsx` 對話紀錄列的 `cursorByKeyboard`;範例 `Command`「對話列的封存鈕」)。
  - **裡面的選單開著**:列尾照下一節的出現條件(選單開著)出現,行尾跟著藏;藏起看的是列尾真的出現了沒,不另寫條件。【一手:Atlassian「If there is a nested open popup, and both `actionsOnHover` and `elemAfter` exist, we want to hide the `elemAfter`.」(同上來源)】
  - **適用哪些列**:「一條限制」倒數第二列那種(大前綴或大列尾 + 有說明);小前綴或沒有說明的列照同表第一列並存、不藏(上面)。
- 0.1.0-beta.168(BL-370)起提供:MenuItem 的名字後面(`labelEndContent`)與第二行行尾(`descriptionLineEndContent`),DropdownMenu / Command 的選項同名轉給它;DropdownMenu 的 `badge` 跟 `tag` 同時有時不再放列尾:有說明放第二行行尾、沒有說明排在 `tag` 右邊(只有 `badge` 時照舊在列尾;user 2026-12-22 看列對照圖,逐字「為何這個badge不是放在第二行行尾？你其他地方不是很多都放在第二行行尾？」;2026-12-23 定案,逐字「預期的結果會是照妳建議的樣子，但這些消費者都是有能力再進行客製化調整的」)。這是預設,產品要別的位置就不傳 `badge`,自己把 Badge 放進上表的位置:名字後面 `labelEndContent`、第一行行尾 `tag`、第二行行尾 `descriptionLineEndContent`,元件不再代排;「滑過 / 聚焦時行尾藏起、列尾出現」的成組切換(上一條)。讀屏念選項的順序照畫面由左而右、由上而下:名字、名字後面、第一行行尾、說明、第二行行尾(有第二行行尾的列;沒有的列第一行行尾住後綴容器,念在說明後面)。

### 世界級對照

- **每一行各自的行尾**:Fluent 2 iOS TableViewCell 的 title / subtitle / footer 各有一個 trailing accessory([來源](https://github.com/microsoft/fluentui-apple/blob/010867421d5a909e56bb12c233e11df54d31374d/Sources/FluentUI_iOS/Components/TableView/TableViewCell.swift#L114-L122));Fluent Northstar ListItem(Teams 那一代)的 `headerMedia` / `contentMedia` 加列尾 `endMedia`([來源](https://github.com/microsoft/fluentui/blob/1686a4eba6f81f6e7b4b49ba3fad57bce5ea6d37/packages/fluentui/react-northstar/src/components/List/ListItem.tsx#L42-L51));SAP UI5 ObjectListItem 每一行右邊一個狀態([來源](https://github.com/SAP/openui5/blob/c586680fda4fa2c4b0bdc055a00ea39ff51e30c2/src/sap.m/src/sap/m/ObjectListItem.js#L182-L195));Signal Desktop 對話清單第一行名字 + 時間、第二行預覽 + 未讀數([來源](https://github.com/signalapp/Signal-Desktop/blob/c1bd1e308ca5339577d55b7380f183ab3040bdcc/ts/components/conversationList/BaseConversationListItem.dom.tsx#L212-L237))。
- **名字後面**:Primer ActionList 的說明預設「rendered inline (next to the label) by default」([來源](https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/components/action-list.mdx#L342));Fluent 2 web TreeItemLayout 的 `iconAfter`「Icon slot that renders right after main content」([來源](https://github.com/microsoft/fluentui/blob/9a73c452efb72738fade544c1317137c7cdc891e/packages/react-components/react-tree/library/src/components/TreeItemLayout/TreeItemLayout.types.ts#L40-L63))。
- **行尾和列尾不同時出現**:Fluent Northstar「hide the header media and content media on hover」「show the end media on hover」([來源](https://github.com/microsoft/fluentui/blob/1686a4eba6f81f6e7b4b49ba3fad57bce5ea6d37/packages/fluentui/react-northstar/src/themes/teams/components/List/listItemStyles.ts#L21-L29));Fluent 2 web「`actions` and `aside` slots are positioned on the exact same spot」(同上 TreeItemLayout 來源);Atlassian 側邊導覽項的 `actionsOnHover`「will replace `elemAfter` on hover or focus」([來源](https://bitbucket.org/atlassian/atlassian-frontend-mirror/src/baca770d717216f68e5636da40c1113b09319cf0/navigation/side-nav-items/src/ui/menu-item/types.tsx#lines-97:145))。藏起的方式:Northstar 滑過時第一行尾改成讀屏可讀的隱藏(`...screenReaderContainerStyles`)、第二行尾 `display: 'none'`(同上 listItemStyles 來源第 22–26 行);本 DS 兩行都用「看不見、讀屏念得到」那一種(寬 0 + 透明),列聚焦時讀屏念得到時間與未讀數。
- **列尾跟前面的圖同一條線**:Fluent Northstar 的列尾與前面的媒體都置中([來源](https://github.com/microsoft/fluentui/blob/1686a4eba6f81f6e7b4b49ba3fad57bce5ea6d37/packages/fluentui/react-northstar/src/themes/teams/components/List/listItemStyles.ts#L45));Material Web 整個項目 `align-items: center`([來源](https://github.com/material-components/material-web/blob/96dc665cea8e0e03e888b10c2c7d12f9d972399e/labs/item/internal/_item.scss#L36))。本 DS 的前綴只對前兩行(說明多行時不跟著往下),所以列尾跟的是「前綴的對齊盒」,不是整列中間。
- **位置決定對齊**:上面各家的槽都沒有「這一顆要對哪一行」的參數;放進哪個槽,對齊就定了。
- **行尾字級**:行尾的字跟第二行同一級、比名字小 —— Fluent Northstar(Teams 主題 ListItem)第一行行尾 `headerMediaFontSize: siteVariables.fontSizes.small,`,第二行 `contentFontSize` 也是 small(12;[來源](https://github.com/microsoft/fluentui/blob/1686a4eba6f81f6e7b4b49ba3fad57bce5ea6d37/packages/fluentui/react-northstar/src/themes/teams/components/List/listItemVariables.ts));Fluent 2 web 選單項的 secondaryContent `...typographyStyles.caption1,`(12,選項字 14;[來源](https://cdn.jsdelivr.net/npm/@fluentui/react-menu@9.25.10/lib/components/MenuItem/useMenuItemStyles.styles.raw.js));Ant Design 選單項 extra `fontSize: token.fontSizeSM,`(12,選項字 14;[來源](https://unpkg.com/antd@6.7.2/es/dropdown/style/index.js))。對照:Material 3 選單項行尾更小(`var(--md-sys-typescale-label-small-size, 0.6875rem)`,[來源](https://unpkg.com/@material/web@2.5.0/menu/internal/menuitem/menu-item-styles.css));Primer ActionList 的 TrailingVisual 跟名字一樣大(`font-size: var(--text-body-size-medium);`,[來源](https://github.com/primer/react/blob/b2b9b1cb1193958f790ea5bb6dfaf157ed77d6ac/packages/react/src/ActionList/ActionList.module.css))。本 DS 取「跟說明同一級」(user 2026-12-19 核准),沒有說明的列跟名字一樣大(user 2026-12-22 選;Primer 的做法);兩句都見上方「怎麼寫」的行尾字級那一條。

### 來由(2026-12-09 取代的舊規則)

2026-12-09 前本檔只有一個後綴位置,寫「Suffix 一律 `h-[1lh]` inline 對齊第一行 label,跟 prefix 各自獨立」。user 看了成員清單(大頭像 + 兩行字 + 列尾 ×:× 浮在右上,和頭像不同線)後定三個位置與上面那條限制。舊規則在新規則裡 =「第一行行尾」加「小前綴列的列尾」,那些列畫面不變;變的只有「大前綴 + 說明的列尾」(第一行 → 跟前綴)。被取代的原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段 Item Anatomy 小節。下一節同日改名:舊標題「24px 閾值對齊規則(Prefix)與 Suffix inline 對齊」→ 現名(後綴的對齊搬到本節;變更帳本 0.1.0-beta.162 那一節較早登記的條目寫的是舊標題,指的是同一節)。「這樣東西放哪」第 1 題的依據:同日 user 問「所以大avatar配兩行的列但是右上角行尾放不超過24px的'...'是合法的,對吧？」,答合法,條件是這一列右邊不同時出現列尾的東西。同日較早的版本把它寫成行尾那一格的一句附註,判斷表仍寫「對整列做事的操作 → 列尾」、限制表寫「擇一」,三處各說各話;改成現在這張表後,其餘各表都由題號推出。

**2026-12-12 補:列尾也看自己多大(BL-449)**。user 問(逐字)「前幾版的規則有看列尾多大吧？只是後來被AI刪了？」—— 查證屬實:2026-06-01 版的 `item-anatomy.spec.md`(a342a9717 第 389、502 行)寫後綴跟前綴同一條 24px 公式、「`suffix > 24px` 的場景雖然罕見,但**完全套用同一條公式**」;2026-06-12 深度稽核(9935caf90)以「零實作」改成後綴一律一行高,查無 user 對這題的原話。user 又問(逐字)「前綴不超過24px,那列尾也應該建議不超過24px?如果列尾超過24px,應該建議用大前綴圖示？」與「除非列尾裝了超過24px的元件才會變成跟兩行垂直置中？」;研究查 8 家清單元件,二行列的列尾貼上與置中各 3 家、查不到 2 家,沒有一家依列尾大小切換,也沒有一家把列尾限在 24px 或建議改用大前綴(2026-12-12 研究代理,逐家出處未存檔,search-only confidence)→ 不採「列尾限 24px」。決策頁(0.1.0-beta.162,留言 c26fe35f 貼在選項乙「列尾 > 24px + 有說明 → 對兩行中間」)user 原話(逐字)「確保符合我們ds一致設計語言且不違背世界級設計且不漂移且SSOT且整個item anatomy設計原則合理乾淨簡潔一氣呵成且沒有衝突且SSOT且在各種情境都有一翻兩瞪眼的建議用法就照你建議」= 乙。實作只用既有的 `PREFIX_BLOCK_FORMULA` / `ROW_END_BLOCK_WHEN_DESCRIBED`(`item-anatomy.tsx`),不新增數值。

---

## 列的右端後綴與內容的最小距離(2026-11-29)

**規則**:Family 1(選單項)與 Family 2(清單列)裡,**推到列最右端的後綴**(開關、快捷鍵、標籤、計數、列尾動作…)與內容(字 / 說明)之間的最小距離 = **該列自己的右內距**。寬度跟內容的選單,最長那一列剛好等於右內距;其他列更寬。修前是整列共用的 `gap-2` = 8。
user 原話(2026-11-29,逐字):「所以意思是要調整 item anatomy 後綴與label的最小間距？我確認一下，如果是緊跟在label後面的圖示或元件應該還是可以維持原本8而不因此變動？會變得只有置item右的後綴距離label的最小距離會改變？建議變成多少？至少不小於後綴距離右邊的距離？等於後綴距離右邊的距離應該也可以？仔細查證我上述所說」,之後回「…其他照你建議」。值「等於右內距」是 AI 建議、user 以這句採納。

**列距不是 8 的列也一樣**(2026-12-10,BL-371):「列的右端後綴與內容的最小距離」看的是右內距,不是列距。以 slot 零件組的頁面列表列距是 `gap-3` = 12、右內距 16 → 最小距離 16;列給 0、右邊的留白由外面的面板 / 對話框給時,等於那段留白(`--layout-space-loose`:標準 16、寬鬆 24)。實測(0.1.0-beta.162,`scripts/gates/browser/row-suffix-first-line-invariant.mjs` 水平段;「列後面的三個位置」第二段成員名單、「分享名單」對話框、「圖示色彩 + 消費元件預設」的 ListItem 模擬):修前內容 → 列尾一律只有列距 12(右內距:成員名單與分享名單標準 16、寬鬆 24,ListItem 模擬是列自己的 `px-4`、兩種密度都 16);修後都等於右內距(20 處)。成員名單與分享名單的第一列換成長名字、截斷之後(臨時量測,範例資料不改):看得到的字右緣 → 列尾的鈕修前 12、修後 16(標準)/ 24(寬鬆),與閘量的內容欄右緣 → 列尾相同。

**哪一個算「推到列最右端的後綴」**(2026-12-09,位置見「列後面的東西:三個位置」):有列尾 → 列尾;沒有列尾、行尾就是最右端 → 行尾(`<ItemContent rowPaddingEnd>`,同一個算法)。名字後面不算(緊跟在字後面,維持 8)。

**不變**:緊跟在字後面的元素(名字後面、標題後的行內動作,`inline-action.spec.md`)、後綴之間的 `gap-2`、圖示 → 字的 `gap-2`、子選單指示那組內部的 `gap-1`、**欄位控件(Family 4)的值 → 清除 / 下拉箭頭**(`field-wrapper` 也用 `ItemSuffix`,但不傳 `rowPaddingEnd`,仍是 8)。

**實作(單一主人 = 列自己寫右內距的那個運算式)**:`item-anatomy.tsx` 的 `rowEndSuffixStyle(rowPaddingEnd, rowColumnGap)` —— 後綴補 `右內距 − 列距`(列的 flex gap 已給列距;不傳列距 = 8,`gap-2`),`content-box` 讓補的距離長在後綴外側;`<ItemSuffix rowPaddingEnd="…" rowColumnGap="…">` 與 MenuItem 自有的後綴容器共用它。各列傳的值:MenuItem `var(--item-px,var(--field-px))`、Sidebar 群組標題列 `var(--layout-space-loose)`、TreeView `var(--tree-view-px)`、FileItem `fileItemRowPadX(surface)`、Notice(Alert / Toast)`var(--notice-px)`、DataTable 欄位顯示面板的列 `var(--layout-space-loose)`(以上列距都是 `gap-2`,不傳 `rowColumnGap`);以 slot 零件組的頁面列表(列距 `gap-3`)傳右內距(列自己的 `1rem`,或給留白的容器那個運算式,例 `var(--layout-space-loose)`)+ `rowColumnGap="0.75rem"`。2026-12-10 前列距固定當 8 算,頁面列表列達不到「列的右端後綴與內容的最小距離」:不傳 `rowPaddingEnd` 只有 12、傳 `"1rem"` 變 20(BL-371)。行尾(`ItemContent rowPaddingEnd`)不收列距:行尾與字之間是 `ItemContent` 自己那一行的 `gap-2`。列尾動作是絕對定位、靠列讓出右內距的(SidebarMenuButton `inlineActions`、`SidebarMenuAction`、`SidebarMenuBadge`),讓出的量 = `loose + 動作寬 + loose`(徽章寬隨數字變,由徽章量自己、寫到列上);滑過才出現的只在出現時讓出(下一節)。

**使用處逐處判定(2026-11-29 盤點)**【AI 推導:哪些算「列的右端後綴」是逐處套用,不是 user 逐元件確認】:

| 使用處 | 判定 | 理由 |
|---|---|---|
| MenuItem 後綴容器(DropdownMenu / SelectMenu / Command 列 / AgentPanel 對話列) | 套用 | 選單項的列尾;SubTrigger 那組內部 `gap-1` 不變,整組隨後綴容器 |
| Sidebar 群組標題列尾槽、`inlineActions`、`SidebarMenuAction` | 套用 | 後兩者絕對定位,改的是列鈕讓出的量 |
| `SidebarMenuBadge` | 套用(2026-12-03 起,BL-067) | 絕對定位在列尾,同 `SidebarMenuAction`:列鈕讓出 `loose + 徽章寬 + loose`;徽章寬度不定,由徽章量自己的版面寬、寫到列上的 `--sidebar-menu-badge-w`(`../../components/Sidebar/sidebar.tsx` `SidebarMenuBadgeWidthContext`)。修前不讓,長標籤跑到徽章底下(下游 workspace 已用,觸發條件「有產品用到再做」成立)。範例:`sidebar.stories.tsx`「收件匣未讀數」 |
| SidebarGroupAction 的退回路徑(無標題列可掛時) | 不套用 | 外框裡只有動作、同列沒有內容;DS 與產品端沒有使用處 |
| TreeView 結果格 / 動作格、FileItem 列尾、Notice(Alert / Toast)右側操作區、DataTable 欄位顯示面板眼睛鈕 | 套用 | 清單列的列尾(眼睛鈕原本是列的直屬子項,改包進 `ItemSuffix`) |
| Select / Combobox / DatePicker / TimePicker / PeoplePicker / LinkInput 的 `ItemSuffix` | 不套用 | 欄位控件(Family 4),值 → 清除 / 箭頭維持 8 |
| 以 slot 零件組的頁面列表列尾(`ItemSuffix`;列距 `gap-3`) | 套用(2026-12-10 起,BL-371) | 產品自組的清單列;要同時傳 `rowPaddingEnd` 與 `rowColumnGap`,才達到「列的右端後綴與內容的最小距離」。範例:`item-anatomy.stories.tsx`「列後面的三個位置」第二段成員名單、「分享名單:角色選擇器與移除確認」、「圖示色彩 + 消費元件預設」的 ListItem 模擬 |
| AgentPanel 對話列 `endContent` 裡的 `ItemSuffix hoverReveal` | 套用(MenuItem 代傳) | `endContent` 只裝這一顆時,MenuItem 不再包自己的後綴容器,直接拿它當列的右端後綴、補傳同一個 `rowPaddingEnd`(2026-12-03 起;包著的話收起時容器的距離仍佔位,見下一節) |

| 對照(後綴到列右緣 A / 字到後綴最小 B) | A | B | 出處 |
|---|---|---|---|
| Material Web menu item | 16 | 16 | `:host{display:flex;gap:16px}` + `padding-inline-end:var(--md-menu-item-trailing-space, 16px)`(<https://unpkg.com/@material/web@2.5.0/menu/internal/menuitem/menu-item-styles.css>) |
| Material Compose DropdownMenuItem | 12 | 12 | <https://github.com/androidx/androidx/blob/23acf55b06e89671e04bb7cd53c3c92bc76685d9/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/Menu.kt> |
| Primer ActionList | 8 | 8 | <https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/css/functional/size/size.css> |
| Fluent MenuItem | 8 | 8 | <https://cdn.jsdelivr.net/npm/@fluentui/react-menu@9.25.10/lib/components/MenuItem/useMenuItemStyles.styles.raw.js> |
| Radix Themes DropdownMenu | 12 | 24 | <https://unpkg.com/@radix-ui/themes@3.3.0/styles.css> |
| Ant Design Dropdown | 12 | 16 | <https://unpkg.com/antd@6.7.2/es/dropdown/style/index.js> |
| Atlassian menu(cozy) | 16 | 12 | `padding-inline:var(--ds-space-200)`(<https://unpkg.com/@atlaskit/menu@8.0.0/dist/es2019/internal/components/menu-item-primitive.compiled.css>)+ `gapMap.cozy = 'space.150'`(<https://unpkg.com/@atlaskit/menu@8.0.0/dist/es2019/internal/components/menu-item-primitive.js>) |

A = B 四家、A < B 兩家、A > B 一家;本 DS 取 A = B。**機械閘**:`scripts/gates/browser/row-suffix-first-line-invariant.mjs` 的水平段(量右端後綴可見元素左緣到內容字尾、對照列的右內距;欄位控件值 → 箭頭仍 8)。

## 滑過才出現的列尾後綴:沒出現不佔位(2026-12-03)

**什麼時候可以用滑過才出現(2026-12-06,BL-272)**:**同一區塊裡每個選項滑過時出現的操作都一樣**,才用滑過才出現。同一區塊 = 同一串列(側欄的一組、選單、AI 面板對話列)或同一棵樹(展開的子層算同一棵)。比的是**滑過時出現的操作**,不是顯示方式:某一列的 ⋯ 常駐、其他列滑過才出現 ⋯,出現的都是 ⋯ → 符合(user 2026-12-06:「要限制的不是一律都是hover才出現或是一律都是永遠出現吧？」)。
- **有選項沒有那組操作、或操作不一樣** → 那一區不用滑過才出現:讓每一列都有同一組(「⋯」打開的選單項可以依列不同),做不到就改常駐,或收進每一列都有的「⋯」。理由(user 2026-12-06 逐字):「怕的是那種某個選項可能就是本來沒有其他更多的功能，hover時也顯示不出任何東西，但其他選項可能有，這時候就會有拆盲盒的問題出現吧？甚至會讓使用者覺得壞掉為何沒出現東西吧，所以通常這種hover才出現按鈕的比較適用的情境應該是每個選項hover上去都會出現一樣的操作項目的情境吧？」。一手來源同一句:KDE 介面準則「On-Demand Controls」「Only use on-demand controls, if the actions are the same for each item.」(<https://invent.kde.org/documentation/develop-kde-org/-/raw/9cbaa88601e7557b0c07396e1d6e64bfddfec23c/content/hig/patterns-command/ondemand.md> 第 30–31 行;該頁現已轉址,這是轉址前最後一版);Notion 側欄每一頁滑過都出 ＋:「if you hover over any existing page in your sidebar, you'll see a `+` appear.」(<https://www.notion.com/help/navigate-with-the-sidebar>)。
- **停用列例外**:停用的列滑過不出那組操作,不算違反(user 2026-12-06 逐字:「停用的列可視上就知道他沒有作用了，所以使用者也不會去預期他可能有操作，頂多預期會有禁用說明而已」);要說明為什麼停用,照 `disabledReason`(`../../../ds-canonical/references/keyboard-model-canonical.md`「一串裡停用、但說明原因的項目:停得到」)。Atlassian 側欄列的滑過才出現動作在停用列同樣不畫:「They will not be rendered when the menu item is disabled.」(`actionsOnHover`,<https://bitbucket.org/atlassian/atlassian-frontend-mirror/src/baca770d717216f68e5636da40c1113b09319cf0/navigation/side-nav-items/src/ui/menu-item/types.tsx#lines-107:123>)。
- **狀態型按鈕一律常駐**(例:已加星號、可見 / 鎖定):它顯示的是這一列現在的狀態,藏起來就看不到狀態,不放進滑過才出現的那一組(DS 內部理由;原住 `../../components/TreeView/tree-view.spec.md`「Uniform 規則」,2026-12-06 搬來)。
- **範圍**:列尾後綴(側欄列、選單項、樹狀列、AI 面板對話列)。DataTable 格內的鈕(下一節)與表頭 ⌄ **不在本條**:它們依每一格 / 每一欄的資料狀態而有無(不能編輯的格沒有鉛筆、沒有選單項的欄不畫 ⌄),把本條外推到格與表頭是新主張,要另做世界級對照(`../../../ds-canonical/rules/meta-patterns.md` M8「跨類別外推本身就是新主張」)【AI 推導(M8),非 user 決定】;閘明列排除。觸控不另寫特例:觸控裝置的滑過照 BL-006(`../../styles/base.css` 的 `hover:` 變體那段)。
- **機械**:`scripts/gates/browser/hover-reveal-uniform-actions-invariant.mjs`(全 story 不抽樣;同一區塊有列少了別列滑過會出現的操作 → 紅,停用列不比;`--control` 在真建置上拿掉一列的操作必紅、再標停用必不紅)。

**規則(一條,全 DS)**:滑過 / 鍵盤焦點 / 裡面選單開著才出現的橫向動作鈕 —— DataTable 表頭欄位選單 ⌄、側欄列尾 ⋯ / +(`inlineActions` `actionsReveal="hover"`)、樹狀列尾動作、選單項列尾(AgentPanel 對話列改名 / 刪除)—— **沒出現時不佔位,內容用滿整列;出現時內容截斷讓位**。**格內的鈕**(網址格 / 標題格的編輯鉛筆、自訂格的動作)收起一樣不佔位,出現時改成浮在字上,見下一節(2026-12-06 BL-251)。收起 = 寬 0 + 透明 + 裁掉,節點留在版面與焦點順序裡(鍵盤 Tab 得到、Tab 到就出現;浮層關掉焦點回得去);兩態之間不做過渡(`../../tokens/motion/motion.spec.md`「hover 回饋不做過渡」);出現時與內容的距離照上一節。**不在此列**:AgentPanel 訊息工具列(縱向、疊在訊息之間的空隙,只切透明度)、FileItem / Notice(沒有用 `hoverReveal`:FileItem 是狀態圖示 ↔ 操作鈕在同一個固定格互換,Notice 一直顯示)。

**user 決定(2026-12-03 DS 對話,選項由 AI 提供)**:表頭沿用 2026-05-06 v3「不顯示時不佔位」(原寫在 `../../components/DataTable/data-table.tsx` 註解,原話未存檔);側欄 / 樹狀 / 選單項 —— 問題逐字「BL-221:側邊欄列尾的 ⋯ / +、樹狀清單列尾、選單項列尾這三處「滑過才出現」的按鈕,要不要改成跟表格表頭 ⌄ 一樣「沒出現時不佔位,文字用滿整列;出現時文字截斷讓位」?…」,選「改成不佔位 (Recommended)」;格內鉛筆 —— user 先問「是嗎？ClickUp, notion 等產品呢？確定真的沒有人這樣做？不這樣做具體合理原因為何？」,實測後(ClickUp 公開清單 <https://sharing.clickup.com/1266293/l/h/6-186786419-1/4118eaca630a714>)問題逐字「BL-221 格子裡「滑過才出現」的編輯鉛筆(Tasks 標題格、網址格),實測後三種做法都有世界級先例:…要用哪一種?」,選「跟列尾一樣出現時擠字 (Recommended)」(2026-12-05 user 否決換行格的擠字 / 預留,格內改走下一節)。完整題目與實測在 `governance/backlog/items.json` BL-221 evidence。

**實作(一份)**:兩態的 CSS 只住 `../../styles/base.css` 的 `hover-reveal-collapsed` / `hover-reveal-expanded`;出現條件只住 `item-anatomy.tsx` 的 `SUFFIX_HOVER_REVEAL_BASE`(選單開著)+ `SUFFIX_HOVER_REVEAL_BY_GROUP`(各 `hoverGroup` 同一個寫法:滑過那一列 / 列裡有 `:focus-visible:not([data-pointer-focus])`),`ItemSuffix hoverReveal` 掛上它們,並以負的 `margin-inline-end` 抵掉列的 gap 與補距(收起時內容拿到整列寬)。宿主要另加出現條件只掛 `<條件>:hover-reveal-expanded` 那一個 utility(TreeView 列本身聚焦、AgentPanel 鍵盤反白);只掛 `opacity-100` 會是寬 0 的透明鈕。絕對定位的側欄列尾:列鈕的右內距預留跟同一組出現條件走(`../../components/Sidebar/sidebar.tsx` `revealReserve`);不包 ItemSuffix 的單顆鈕(`SidebarMenuAction showOnHover`,要保留跟列鈕的 peer 關係)消費同檔 `hoverRevealSelfClassName`,選單開著看它自己的 aria 屬性。MenuItem 的 `endContent` 只裝一顆 `ItemSuffix hoverReveal` 時不包自己的後綴容器(見上一節表)。**列尾另有常駐指示**(TreeView 步驟導覽樹的結果格)時,動作出現會把它往左推 —— 這就是 `../../components/TreeView/tree-view.spec.md`「步驟結果(步驟導覽樹)」已定的「跟滑過才出現的按鈕**並排**」,本規則只讓動作收起時不佔位。**對照(一手原始碼,釘 commit)**:不佔 —— MUI X 表頭選單鈕 `width: 0, visibility: 'hidden'`,滑過 / 焦點 / 選單開著 `width: 'auto'`(<https://github.com/mui/mui-x/blob/5f6a93fde7954fe1105cb36598e5828d0d97056f/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L546-L557>)、Atlassian 側邊導覽 `actionsOnHover` 寬 0 + 透明,原文說明不用 display:none 是為了浮層關掉後焦點回得到觸發鈕(<https://bitbucket.org/atlassian/atlassian-frontend-mirror/src/baca770d717216f68e5636da40c1113b09319cf0/navigation/side-nav-items/src/ui/menu-item/menu-item.tsx#lines-183:205>)、VS Code 樹狀 view 列尾 `display: none` → `block`(<https://github.com/microsoft/vscode/blob/911bb1f43ff2145fe9e660ea2f9f5c746674de81/src/vs/workbench/browser/parts/views/media/views.css#L245-L257>)、Fluent v9 Tree `actions` 沒啟用時不畫(<https://github.com/microsoft/fluentui/blob/f16a9bb9a30ef8c648e4c38056d0fcf810078b92/packages/react-components/react-tree/library/src/components/TreeItemLayout/useTreeItemLayout.tsx#L318-L386>)、Chromium 分頁搜尋寬 0(列上有媒體提示時才預留,<https://github.com/chromium/chromium/blob/177a68156a19d7fc3d978322ef27b0e2342fdecd/chrome/browser/resources/tab_search/tab_search_item.ts#L136-L144>);預留 —— shadcn/ui 側欄 `pr-8`(<https://github.com/shadcn-ui/ui/blob/785028269797bb650d76465df23536869651bf3b/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L548-L578>)、Salesforce SLDS 格內鉛筆(<https://github.com/salesforce-ux/design-system/blob/9bc6a4046d10d95b4f3fb9cee7c7dc036bf43ad2/ui/components/data-tables/inline-edit/_index.scss#L325-L357>);格內出現時擠字的實例 = ClickUp 公開清單(<https://sharing.clickup.com/1266293/l/h/6-186786419-1/4118eaca630a714>,2026-12-03 DOM 實測文字 −28px)。**機械閘**:`scripts/gates/browser/hover-reveal-no-reserve-invariant.mjs`(真建置量每個表面收起時內容可用寬 = 整列 / 整格、列尾 / 表頭出現時截斷讓位、鍵盤 Tab 得到且出現;對照組 = 改回只切透明度必紅)。

## 格內滑過才出現的鈕:浮在字上、被蓋住的字淡出(2026-12-06)

**規則(格,全 DS)**:表格格子裡滑過 / 鍵盤焦點 / 裡面選單開著才出現的鈕(`ItemSuffix hoverReveal hoverGroup="cell"`:網址格與標題格的編輯鉛筆 = LinkInput `viewEditAction` `revealGroup: 'cell'`,以及產品自訂格的動作)—— **收起同上一節(寬 0、不佔位);出現時浮在字上:不讓位、字不重新換行、整列高度不變**。鈕貼著內容右緣、對第一行(`h-[1lh]`);被蓋住的第一行字尾用遮罩淡出:鈕底下透明、往左 16px 漸淡(= Tabs 溢出的淡出寬,`../horizontal-overflow/horizontal-overflow.tsx` `FADE_WIDTH`;用遮罩、不疊底色,同 `../../components/Tabs/tabs.spec.md`「Mask 不用 gradient overlay」),第二行以後不淡出。**一格最多兩顆**(Button text xs iconOnly,`./inline-action.spec.md` 實例表),第三顆起收進「⋯」選單(那一顆算在兩顆裡)。鍵盤 / 觸控照上一節(鍵盤焦點 = `:focus-visible:not([data-pointer-focus])`;觸控 = 點到的格就是滑過,BL-006)。**實作(一份)**:出現條件與兩塊的樣子只住 `../../styles/base.css` 的 `hover-reveal-overlay`(鈕:寬仍 0、不裁、往回挪一個列 gap,從內容右緣往左長)與 `hover-reveal-overlay-content`(鈕前一格內容:遮罩;出現時往外多長 `--stack-gap + 2px` 再用負外距抵回,焦點框不被裁);`ItemSuffix` 在 `hoverGroup="cell"` 時掛前者,宿主只要在鈕前一個元素(撐滿的內容)掛後者(LinkInput 檢視外殼已掛;自訂格範例 = DataTable 展示「滑過或聚焦時顯示操作」)。

**鈕在字的上層,滑鼠與點擊都落在鈕上**(2026-12-10):鈕出現時,每顆鈕中心最上層的元素是那顆鈕、游標是手指、按下去按到的是鈕。被蓋住的那一格掛了遮罩就自成一層,蓋在沒定位的東西上面(滑鼠命中照畫的順序),所以鈕本身要定位(`hover-reveal-overlay` 的 `position: relative`,不設 z-index)。實測(user 2026-12-10 逐字「滑過才出現的按鈕的範例的按鈕是連cursor 都沒出現」):0.1.0-beta.160–161 的自訂格範例,滑到「新進工程師入職指南」那一格再移到「在側邊預覽」鈕中心,`document.elementFromPoint` 是前面那段字(`span.hover-reveal-overlay-content`,游標 auto);鈕本身 cursor pointer、看得見,卻沒有滑過底色、按了範例紀錄不寫入。同一份建置拿掉遮罩、或把鈕外框改成 `position: relative`,兩種都量到鈕本身、紀錄寫入「預覽 DOC-2」。LinkInput 鉛筆(網址格 / 標題格)外殼本來就自己加了 `relative`,當時量到的是鉛筆本身。

**user 原話與判讀**:2026-12-05 DS 160 session(逐字)「我不喜歡乙，所以正因此原因才會有其他設計系統做出了cell hover 才出現的按鈕是不佔位置的且會有像是 tab item 溢出的那種淡出漸層讓被按鈕蓋住的文字也有淡出效果？」、「「換行標題格的丙」這個要做成足夠通用吧？例如可以再多一個按鈕，最多兩個按鈕之類的，以及所有hover可以出現按鈕的cell 也都應該ssot,這是這個待辦要研究的吧」(乙 = 預留寬度,丙 = 本節)。單行的格(網址格、沒換行的標題格)一併浮在字上、取代 2026-12-03 格內「擠字」那一題:協調者原本把「ssot」讀成同一種排法(`governance/planning/2026-12-06-bl251-cell-hover-actions-overlay.md` 第四節題 1),user 2026-12-06 看過改前改後實拍後定案 —— 檢視頁「BL-251 表格格子裡滑過才出現的鉛筆:改動前後與兩題」(artifact dff96591)留言串 3e311471(逐字)「都照你建議」(= 題 1 甲:單行的格也蓋在字上、字尾淡出;題 2 甲:表頭 ⌄ 不算格子),對話(逐字)「可以，DataTable BL-251 照題 1 甲、題 2 甲進 160」(出處 `governance/backlog/items.json` BL-251 evidence 最後兩則)。**對照(一手,釘 commit)**:Fluent 2 `TableCellActions` 絕對定位貼右、不佔位,官方範例兩顆(<https://github.com/microsoft/fluentui/blob/ca03c4c48574f8704f1c1442599a97fef5a12e68/packages/react-components/react-table/library/src/components/TableCellActions/useTableCellActionsStyles.styles.ts#L14-L28>、<https://github.com/microsoft/fluentui/blob/ca03c4c48574f8704f1c1442599a97fef5a12e68/packages/react-components/react-table/stories/src/Table/CellActions.stories.tsx#L94-L97>);Polaris Navigation 動作條絕對定位、左側漸層淡出字尾、`MAX_SECONDARY_ACTIONS = 2`(<https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Navigation/Navigation.module.css#L615-L653>、<https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Navigation/components/Item/Item.tsx#L23>);Carbon Data table「When the overflow menu contains fewer than three options, keep the actions inline as icon buttons instead.」(<https://github.com/carbon-design-system/carbon-website/blob/998144a36a4ccaaa0305c7c9f3a538ca7de96686/src/pages/components/data-table/usage.mdx#L580-L609>);Notion 表格標題格的 OPEN 在浮層裡、不佔位(官方說明「In tables, hover over your first column and click the OPEN button that appears.」<https://www.notion.com/help/intro-to-databases>;2026-12-03 公開頁 DOM 實測 <https://chocolate-laser-64f.notion.site/1fe1c826760080f68e61c5be7695e0c2>);Firefox 分頁溢出用 `mask-image` 淡化字本身(<https://github.com/mozilla-firefox/firefox/blob/b3adef4f7c1f5f785f810b1aedf222582a7af6dc/browser/themes/shared/tabbrowser/tabs.css#L967-L978>)。完整表與逐句出處在上述 planning 檔。**機械閘**:`scripts/gates/browser/hover-reveal-no-reserve-invariant.mjs` 的格內表面(網址格、單行與換行標題格、兩顆的自訂格:出現時內容寬 / 高與列高不變、鈕貼內容右緣對第一行、鈕底下的字淡出、最多兩顆、鍵盤 Tab 得到且出現;每顆鈕中心 `elementFromPoint` 是那顆鈕、游標是手指,真滑鼠按第一顆落在鈕上、自訂格範例紀錄寫入;對照組 `--control-squeeze` / `--control-mask` 必紅,鈕在字上層那一項以修前建置 94439a2f 跑紅一次為證)。

---

## 列尾移除:要不要先確認

看這一下移除**什麼時候生效**:

| 什麼時候生效 | 做法 | 例 |
|---|---|---|
| 按下去當下就生效(畫面上沒有「儲存」,按了就回不去) | **先跳確認框**,按了確認才移除 | 分享名單、成員管理 |
| 表單按「儲存」時才生效(不儲存就等於沒移除) | **直接拿掉**,不跳確認框 | 表單欄位裡的人員、附件、標籤 |

- **出處**:user 2026-12-09(問句,逐字)「第三題，這種移除都要有確認對話框不能直接移除吧？畢竟這裡完全沒有草稿的概念所以要有確認移除對話框吧。」;協調者查證後同意(協調者轉述)。第二列由這一句的理由(「沒有草稿」)反過來推:有草稿、還要按儲存的移除,不必再問一次【AI 推導,協調者定】。
- **接得上 DS 既有的規則**:確認用 Dialog(`../../components/Dialog/dialog.spec.md`「何時用」:「**破壞性動作確認**：刪除、離開不儲存、登出多個裝置」;同檔「禁止事項」:二次確認可以疊在開著的對話框上;後果句怎麼寫、怎麼讓讀屏念到,見同檔「A11y 預設」),不用 Toast(`../../components/Toast/toast.spec.md`「禁止事項」:「強制 CTA（付款、確認刪除）用 Dialog」)。
- **外部對照**(2026-12-09 讀):GitHub 把外部協作者移出一個 repo,按了移除還要再按一次確認 ——「To confirm, click Remove access.」(<https://github.com/github/docs/blob/5819d9914e6632f7b7d208ce02cdbf0f8424cf0e/content/organizations/managing-user-access-to-your-organizations-repositories/managing-outside-collaborators/removing-an-outside-collaborator-from-an-organization-repository.md#L57>);Google 雲端硬碟的分享對話框走另一條路,移除先記著、按儲存才生效 ——「Select Remove access.」「Click Save.」(<https://support.google.com/drive/answer/2494893?hl=en>「Stop sharing」)。兩家各對到上表一列。
- **焦點**:先確認的那一種,`focusAfterCollectionRemoval` 在確認框的「移除」鈕按下時呼叫(`item-anatomy.spec.md`「頁面列表」屬性表「列尾移除」那一列:「從列上 ⋯ 選單 / 確認框移除也在那一下呼叫」)。
- **確認框怎麼寫**(`../../components/Dialog/dialog.spec.md`「A11y 預設」確認框的後果句):寬 `sm`、高 `hug`;標題寫動作 + 對象(「移除 {名字}？」);內文一句後果,綁成對話框的說明(`aria-describedby`),寫名字不寫他 / 她(「{名字} 將無法再開啟「官網改版」，之後要重新邀請才能加回。」);按鈕「取消」+ 紅色「移除」。取消 / Esc 焦點回到開啟它的那一顆(開啟者在已收起的選單裡 → 選單的觸發鈕)。範例:`Patterns/Item Anatomy`「分享名單:角色選擇器與移除確認」(從角色選擇器的「移除」開)、同頁「列後面的三個位置」第二段(從列尾 × 開)。外部對照(2026-12-10 讀):GitLab 17.6 的移除成員確認框內文寫名字和專案(「Are you sure you want to remove {name} from the {project} project?」)、按鈕 Cancel + 紅色「Remove member」(<https://gitlab.com/gitlab-org/gitlab/-/raw/v17.6.0-ee/app/assets/javascripts/members/components/modals/remove_member_modal.vue>);後果句是本 DS 自己的寫法(dialog.spec.md 同節)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `data-table.spec.md`
- `dropdown-menu.spec.md`
- `element-anatomy.spec.md`
- `item-anatomy.spec.md`
- `link-input.spec.md`
- `menu-item.spec.md`
- `notice.spec.md`
- `sidebar.spec.md`
- `tree-view.spec.md`
