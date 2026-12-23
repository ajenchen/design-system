# row-suffix.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 列尾 > 24px 改對兩行中間的實量數字

規則留在 `row-suffix.spec.md`「三個位置」。

**為什麼沒有前綴、列尾 ≤ 24px 的兩行列仍對第一行**:同一份清單常有的列有小圖示、有的沒有;沒有前綴的列要跟小前綴的列同一條線(第一行),否則同一份清單的列尾高低不一;≤ 24px 的東西對第一行時落在列的上內距裡、不凸出【AI 推導,依 user 2026-12-12 推理「有不超過24px的前綴時，列尾一樣對齊第一行？我覺得是，否則對齊的基線就會歪七扭八？用這樣推到底該做什麼選擇？」】。**為什麼 > 24px 的列尾改對兩行中間**:它對第一行會凸出第一行(實量:掃描式 md 列上內距約 6.9px,32px 下拉對第一行中線約凸出 5.5px;沒有前綴的兩行列放 32px 下拉,對第一行 = 下拉上緣貼齊列頂 0px、下方 17.6px,對兩行中間 = 上下各 8.8px),小尺寸可能壓到上一列;佔兩行高的東西就對兩行中間,跟大前綴同一個盒子(經過與原話見「來由」)。量法(誰算大):列尾裡畫出來的東西,最高的那一個的高度 > 24px,不看它是什麼元件。

## 後綴只有一個位置的舊規則、同日改名與三處說法收斂

規則留在 `row-suffix.spec.md`「來由(2026-12-09 取代的舊規則)」。

2026-12-09 前`row-suffix.spec.md`只有一個後綴位置,寫「Suffix 一律 `h-[1lh]` inline 對齊第一行 label,跟 prefix 各自獨立」。user 看了成員清單(大頭像 + 兩行字 + 列尾 ×:× 浮在右上,和頭像不同線)後定三個位置與上面那條限制。舊規則在新規則裡 =「第一行行尾」加「小前綴列的列尾」,那些列畫面不變;變的只有「大前綴 + 說明的列尾」(第一行 → 跟前綴)。被取代的原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段 Item Anatomy 小節。下一節同日改名:舊標題「24px 閾值對齊規則(Prefix)與 Suffix inline 對齊」→ 現名(後綴的對齊搬到本節;變更帳本 0.1.0-beta.162 那一節較早登記的條目寫的是舊標題,指的是同一節)。「這樣東西放哪」第 1 題的依據:同日 user 問「所以大avatar配兩行的列但是右上角行尾放不超過24px的'...'是合法的,對吧？」,答合法,條件是這一列右邊不同時出現列尾的東西。同日較早的版本把它寫成行尾那一格的一句附註,判斷表仍寫「對整列做事的操作 → 列尾」、限制表寫「擇一」,三處各說各話;改成現在這張表後,其餘各表都由題號推出。

## 列尾也看自己多大(BL-449)的查證與問答

規則留在 `row-suffix.spec.md`「來由(2026-12-09 取代的舊規則)」。

**2026-12-12 補:列尾也看自己多大(BL-449)**。user 問(逐字)「前幾版的規則有看列尾多大吧？只是後來被AI刪了？」—— 查證屬實:2026-06-01 版的 `item-anatomy.spec.md`(a342a9717 第 389、502 行)寫後綴跟前綴同一條 24px 公式、「`suffix > 24px` 的場景雖然罕見,但**完全套用同一條公式**」;2026-06-12 深度稽核(9935caf90)以「零實作」改成後綴一律一行高,查無 user 對這題的原話。user 又問(逐字)「前綴不超過24px,那列尾也應該建議不超過24px?如果列尾超過24px,應該建議用大前綴圖示？」與「除非列尾裝了超過24px的元件才會變成跟兩行垂直置中？」;研究查 8 家清單元件,二行列的列尾貼上與置中各 3 家、查不到 2 家,沒有一家依列尾大小切換,也沒有一家把列尾限在 24px 或建議改用大前綴(2026-12-12 研究代理,逐家出處未存檔,search-only confidence)→ 不採「列尾限 24px」。決策頁(0.1.0-beta.162,留言 c26fe35f 貼在選項乙「列尾 > 24px + 有說明 → 對兩行中間」)user 原話(逐字)「確保符合我們ds一致設計語言且不違背世界級設計且不漂移且SSOT且整個item anatomy設計原則合理乾淨簡潔一氣呵成且沒有衝突且SSOT且在各種情境都有一翻兩瞪眼的建議用法就照你建議」= 乙。實作只用既有的 `PREFIX_BLOCK_FORMULA` / `ROW_END_BLOCK_WHEN_DESCRIBED`(`item-anatomy.tsx`),不新增數值。

## 列距 12 的頁面列表修前修後實測(BL-371)

規則留在 `row-suffix.spec.md`「列的右端後綴與內容的最小距離(2026-11-29)」。

**列距不是 8 的列也一樣**(2026-12-10,BL-371):「列的右端後綴與內容的最小距離」看的是右內距,不是列距。以 slot 零件組的頁面列表列距是 `gap-3` = 12、右內距 16 → 最小距離 16;列給 0、右邊的留白由外面的面板 / 對話框給時,等於那段留白(`--layout-space-loose`:標準 16、寬鬆 24)。實測(0.1.0-beta.162,`scripts/gates/browser/row-suffix-first-line-invariant.mjs` 水平段;「列後面的三個位置」第二段成員名單、「分享名單」對話框、「圖示色彩 + 消費元件預設」的 ListItem 模擬):修前內容 → 列尾一律只有列距 12(右內距:成員名單與分享名單標準 16、寬鬆 24,ListItem 模擬是列自己的 `px-4`、兩種密度都 16);修後都等於右內距(20 處)。成員名單與分享名單的第一列換成長名字、截斷之後(臨時量測,範例資料不改):看得到的字右緣 → 列尾的鈕修前 12、修後 16(標準)/ 24(寬鬆),與閘量的內容欄右緣 → 列尾相同。

## 右端後綴逐處盤點的原表與修前狀況

規則留在 `row-suffix.spec.md`「列的右端後綴與內容的最小距離(2026-11-29)」。

**實作(單一主人 = 列自己寫右內距的那個運算式)**:`item-anatomy.tsx` 的 `rowEndSuffixStyle(rowPaddingEnd, rowColumnGap)` —— 後綴補 `右內距 − 列距`(列的 flex gap 已給列距;不傳列距 = 8,`gap-2`),`content-box` 讓補的距離長在後綴外側;`<ItemSuffix rowPaddingEnd="…" rowColumnGap="…">` 與 MenuItem 自有的後綴容器共用它。各列傳的值:MenuItem `var(--item-px,var(--field-px))`、Sidebar 群組標題列 `var(--layout-space-loose)`、TreeView `var(--tree-view-px)`、FileItem `fileItemRowPadX(surface)`、Notice(Alert / Toast)`var(--notice-px)`、DataTable 欄位顯示面板的列 `var(--layout-space-loose)`(以上列距都是 `gap-2`,不傳 `rowColumnGap`);以 slot 零件組的頁面列表(列距 `gap-3`)傳右內距(列自己的 `1rem`,或給留白的容器那個運算式,例 `var(--layout-space-loose)`)+ `rowColumnGap="0.75rem"`。2026-12-10 前列距固定當 8 算,頁面列表列達不到「列的右端後綴與內容的最小距離」:不傳 `rowPaddingEnd` 只有 12、傳 `"1rem"` 變 20(BL-371)。行尾(`ItemContent rowPaddingEnd`)不收列距:行尾與字之間是 `ItemContent` 自己那一行的 `gap-2`。列尾動作是絕對定位、靠列讓出右內距的(SidebarMenuButton `inlineActions`、`SidebarMenuAction`、`SidebarMenuBadge`),讓出的量 = `loose + 動作寬 + loose`(徽章寬隨數字變,由徽章量自己、寫到列上);滑過才出現的只在出現時讓出(下一節)。

**使用處逐處判定(2026-11-29 盤點)**【AI 推導:哪些算「列的右端後綴」是逐處套用,不是 user 逐元件確認】:

| 使用處 | 判定 | 理由 |
|---|---|---|
| MenuItem 後綴容器(DropdownMenu / SelectMenu / Command 列 / AgentPanel 對話列) | 套用 | 選單項的列尾;SubTrigger 那組內部 `gap-1` 不變,整組隨後綴容器 |
| Sidebar 群組標題列尾槽、`inlineActions`、`SidebarMenuAction` | 套用 | 後兩者絕對定位,改的是列鈕讓出的量 |
| `SidebarMenuBadge` | 套用(2026-12-03 起,BL-067) | 絕對定位在列尾,同 `SidebarMenuAction`:列鈕讓出 `loose + 徽章寬 + loose`;徽章寬度不定,由徽章量自己的版面寬、寫到列上的 `--sidebar-menu-badge-w`(`packages/design-system/src/components/Sidebar/sidebar.tsx` `SidebarMenuBadgeWidthContext`)。修前不讓,長標籤跑到徽章底下(下游 workspace 已用,觸發條件「有產品用到再做」成立)。範例:`sidebar.stories.tsx`「收件匣未讀數」 |
| SidebarGroupAction 的退回路徑(無標題列可掛時) | 不套用 | 外框裡只有動作、同列沒有內容;DS 與產品端沒有使用處 |
| TreeView 結果格 / 動作格、FileItem 列尾、Notice(Alert / Toast)右側操作區、DataTable 欄位顯示面板眼睛鈕 | 套用 | 清單列的列尾(眼睛鈕原本是列的直屬子項,改包進 `ItemSuffix`) |
| Select / Combobox / DatePicker / TimePicker / PeoplePicker / LinkInput 的 `ItemSuffix` | 不套用 | 欄位控件(Family 4),值 → 清除 / 箭頭維持 8 |
| 以 slot 零件組的頁面列表列尾(`ItemSuffix`;列距 `gap-3`) | 套用(2026-12-10 起,BL-371) | 產品自組的清單列;要同時傳 `rowPaddingEnd` 與 `rowColumnGap`,才達到「列的右端後綴與內容的最小距離」。範例:`item-anatomy.stories.tsx`「列後面的三個位置」第二段成員名單、「分享名單:角色選擇器與移除確認」、「圖示色彩 + 消費元件預設」的 ListItem 模擬 |
| AgentPanel 對話列 `endContent` 裡的 `ItemSuffix hoverReveal` | 套用(MenuItem 代傳) | `endContent` 只裝這一顆時,MenuItem 不再包自己的後綴容器,直接拿它當列的右端後綴、補傳同一個 `rowPaddingEnd`(2026-12-03 起;包著的話收起時容器的距離仍佔位,見下一節) |

## 沒出現不佔位的決定經過(BL-221)

規則留在 `row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位(2026-12-03)」。

**user 決定(2026-12-03 DS 對話,選項由 AI 提供)**:表頭沿用 2026-05-06 v3「不顯示時不佔位」(原寫在 `packages/design-system/src/components/DataTable/data-table.tsx` 註解,原話未存檔);側欄 / 樹狀 / 選單項 —— 問題逐字「BL-221:側邊欄列尾的 ⋯ / +、樹狀清單列尾、選單項列尾這三處「滑過才出現」的按鈕,要不要改成跟表格表頭 ⌄ 一樣「沒出現時不佔位,文字用滿整列;出現時文字截斷讓位」?…」,選「改成不佔位 (Recommended)」;格內鉛筆 —— user 先問「是嗎？ClickUp, notion 等產品呢？確定真的沒有人這樣做？不這樣做具體合理原因為何？」,實測後(ClickUp 公開清單 <https://sharing.clickup.com/1266293/l/h/6-186786419-1/4118eaca630a714>)問題逐字「BL-221 格子裡「滑過才出現」的編輯鉛筆(Tasks 標題格、網址格),實測後三種做法都有世界級先例:…要用哪一種?」,選「跟列尾一樣出現時擠字 (Recommended)」(2026-12-05 user 否決換行格的擠字 / 預留,格內改走下一節)。完整題目與實測在 `governance/backlog/items.json` BL-221 evidence。

## 沒出現不佔位的實作與逐家對照

規則留在 `row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位(2026-12-03)」。

**實作(一份)**:兩態的 CSS 只住 `packages/design-system/src/styles/base.css` 的 `hover-reveal-collapsed` / `hover-reveal-expanded`;出現條件只住 `item-anatomy.tsx` 的 `SUFFIX_HOVER_REVEAL_BASE`(選單開著)+ `SUFFIX_HOVER_REVEAL_BY_GROUP`(各 `hoverGroup` 同一個寫法:滑過那一列 / 列裡有 `:focus-visible:not([data-pointer-focus])`),`ItemSuffix hoverReveal` 掛上它們,並以負的 `margin-inline-end` 抵掉列的 gap 與補距(收起時內容拿到整列寬)。宿主要另加出現條件只掛 `<條件>:hover-reveal-expanded` 那一個 utility(TreeView 列本身聚焦、AgentPanel 鍵盤反白);只掛 `opacity-100` 會是寬 0 的透明鈕。絕對定位的側欄列尾:列鈕的右內距預留跟同一組出現條件走(`packages/design-system/src/components/Sidebar/sidebar.tsx` `revealReserve`);不包 ItemSuffix 的單顆鈕(`SidebarMenuAction showOnHover`,要保留跟列鈕的 peer 關係)消費同檔 `hoverRevealSelfClassName`,選單開著看它自己的 aria 屬性。MenuItem 的 `endContent` 只裝一顆 `ItemSuffix hoverReveal` 時不包自己的後綴容器(見上一節表)。**列尾另有常駐指示**(TreeView 步驟導覽樹的結果格)時,動作出現會把它往左推 —— 這就是 `packages/design-system/src/components/TreeView/tree-view.spec.md`「步驟結果(步驟導覽樹)」已定的「跟滑過才出現的按鈕**並排**」,本規則只讓動作收起時不佔位。**對照(一手原始碼,釘 commit)**:不佔 —— MUI X 表頭選單鈕 `width: 0, visibility: 'hidden'`,滑過 / 焦點 / 選單開著 `width: 'auto'`(<https://github.com/mui/mui-x/blob/5f6a93fde7954fe1105cb36598e5828d0d97056f/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L546-L557>)、Atlassian 側邊導覽 `actionsOnHover` 寬 0 + 透明,原文說明不用 display:none 是為了浮層關掉後焦點回得到觸發鈕(<https://bitbucket.org/atlassian/atlassian-frontend-mirror/src/baca770d717216f68e5636da40c1113b09319cf0/navigation/side-nav-items/src/ui/menu-item/menu-item.tsx#lines-183:205>)、VS Code 樹狀 view 列尾 `display: none` → `block`(<https://github.com/microsoft/vscode/blob/911bb1f43ff2145fe9e660ea2f9f5c746674de81/src/vs/workbench/browser/parts/views/media/views.css#L245-L257>)、Fluent v9 Tree `actions` 沒啟用時不畫(<https://github.com/microsoft/fluentui/blob/f16a9bb9a30ef8c648e4c38056d0fcf810078b92/packages/react-components/react-tree/library/src/components/TreeItemLayout/useTreeItemLayout.tsx#L318-L386>)、Chromium 分頁搜尋寬 0(列上有媒體提示時才預留,<https://github.com/chromium/chromium/blob/177a68156a19d7fc3d978322ef27b0e2342fdecd/chrome/browser/resources/tab_search/tab_search_item.ts#L136-L144>);預留 —— shadcn/ui 側欄 `pr-8`(<https://github.com/shadcn-ui/ui/blob/785028269797bb650d76465df23536869651bf3b/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L548-L578>)、Salesforce SLDS 格內鉛筆(<https://github.com/salesforce-ux/design-system/blob/9bc6a4046d10d95b4f3fb9cee7c7dc036bf43ad2/ui/components/data-tables/inline-edit/_index.scss#L325-L357>);格內出現時擠字的實例 = ClickUp 公開清單(<https://sharing.clickup.com/1266293/l/h/6-186786419-1/4118eaca630a714>,2026-12-03 DOM 實測文字 −28px)。**機械閘**:`scripts/gates/browser/hover-reveal-no-reserve-invariant.mjs`(真建置量每個表面收起時內容可用寬 = 整列 / 整格、列尾 / 表頭出現時截斷讓位、鍵盤 Tab 得到且出現;對照組 = 改回只切透明度必紅)。

## 格內滑過才出現的鈕:規則原文

規則留在 `row-suffix.spec.md`「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出(2026-12-06)」。

**規則(格,全 DS)**:表格格子裡滑過 / 鍵盤焦點 / 裡面選單開著才出現的鈕(`ItemSuffix hoverReveal hoverGroup="cell"`:網址格與標題格的編輯鉛筆 = LinkInput `viewEditAction` `revealGroup: 'cell'`,以及產品自訂格的動作)—— **收起同上一節(寬 0、不佔位);出現時浮在字上:不讓位、字不重新換行、整列高度不變**。鈕貼著內容右緣、對第一行(`h-[1lh]`);被蓋住的第一行字尾用遮罩淡出:鈕底下透明、往左 16px 漸淡(= Tabs 溢出的淡出寬,`packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.tsx` `FADE_WIDTH`;用遮罩、不疊底色,同 `packages/design-system/src/components/Tabs/tabs.spec.md`「Mask 不用 gradient overlay」),第二行以後不淡出。**一格最多兩顆**(Button text xs iconOnly,`packages/design-system/src/patterns/element-anatomy/inline-action.spec.md` 實例表),第三顆起收進「⋯」選單(那一顆算在兩顆裡)。鍵盤 / 觸控照上一節(鍵盤焦點 = `:focus-visible:not([data-pointer-focus])`;觸控 = 點到的格就是滑過,BL-006)。**實作(一份)**:出現條件與兩塊的樣子只住 `packages/design-system/src/styles/base.css` 的 `hover-reveal-overlay`(鈕:寬仍 0、不裁、往回挪一個列 gap,從內容右緣往左長)與 `hover-reveal-overlay-content`(鈕前一格內容:遮罩;出現時往外多長 `--stack-gap + 2px` 再用負外距抵回,焦點框不被裁);`ItemSuffix` 在 `hoverGroup="cell"` 時掛前者,宿主只要在鈕前一個元素(撐滿的內容)掛後者(LinkInput 檢視外殼已掛;自訂格範例 = DataTable 展示「滑過或聚焦時顯示操作」)。

## 格內的鈕按不到(0.1.0-beta.160–161)的實測

規則留在 `row-suffix.spec.md`「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出(2026-12-06)」。

**鈕在字的上層,滑鼠與點擊都落在鈕上**(2026-12-10):鈕出現時,每顆鈕中心最上層的元素是那顆鈕、游標是手指、按下去按到的是鈕。被蓋住的那一格掛了遮罩就自成一層,蓋在沒定位的東西上面(滑鼠命中照畫的順序),所以鈕本身要定位(`hover-reveal-overlay` 的 `position: relative`,不設 z-index)。實測(user 2026-12-10 逐字「滑過才出現的按鈕的範例的按鈕是連cursor 都沒出現」):0.1.0-beta.160–161 的自訂格範例,滑到「新進工程師入職指南」那一格再移到「在側邊預覽」鈕中心,`document.elementFromPoint` 是前面那段字(`span.hover-reveal-overlay-content`,游標 auto);鈕本身 cursor pointer、看得見,卻沒有滑過底色、按了範例紀錄不寫入。同一份建置拿掉遮罩、或把鈕外框改成 `position: relative`,兩種都量到鈕本身、紀錄寫入「預覽 DOC-2」。LinkInput 鉛筆(網址格 / 標題格)外殼本來就自己加了 `relative`,當時量到的是鉛筆本身。

## 格內的鈕浮在字上的決定經過與逐家對照(BL-251)

規則留在 `row-suffix.spec.md`「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出(2026-12-06)」。

**user 原話與判讀**:2026-12-05 DS 160 session(逐字)「我不喜歡乙，所以正因此原因才會有其他設計系統做出了cell hover 才出現的按鈕是不佔位置的且會有像是 tab item 溢出的那種淡出漸層讓被按鈕蓋住的文字也有淡出效果？」、「「換行標題格的丙」這個要做成足夠通用吧？例如可以再多一個按鈕，最多兩個按鈕之類的，以及所有hover可以出現按鈕的cell 也都應該ssot,這是這個待辦要研究的吧」(乙 = 預留寬度,丙 = 本節)。單行的格(網址格、沒換行的標題格)一併浮在字上、取代 2026-12-03 格內「擠字」那一題:協調者原本把「ssot」讀成同一種排法(`governance/planning/2026-12-06-bl251-cell-hover-actions-overlay.md` 第四節題 1),user 2026-12-06 看過改前改後實拍後定案 —— 檢視頁「BL-251 表格格子裡滑過才出現的鉛筆:改動前後與兩題」(artifact dff96591)留言串 3e311471(逐字)「都照你建議」(= 題 1 甲:單行的格也蓋在字上、字尾淡出;題 2 甲:表頭 ⌄ 不算格子),對話(逐字)「可以，DataTable BL-251 照題 1 甲、題 2 甲進 160」(出處 `governance/backlog/items.json` BL-251 evidence 最後兩則)。**對照(一手,釘 commit)**:Fluent 2 `TableCellActions` 絕對定位貼右、不佔位,官方範例兩顆(<https://github.com/microsoft/fluentui/blob/ca03c4c48574f8704f1c1442599a97fef5a12e68/packages/react-components/react-table/library/src/components/TableCellActions/useTableCellActionsStyles.styles.ts#L14-L28>、<https://github.com/microsoft/fluentui/blob/ca03c4c48574f8704f1c1442599a97fef5a12e68/packages/react-components/react-table/stories/src/Table/CellActions.stories.tsx#L94-L97>);Polaris Navigation 動作條絕對定位、左側漸層淡出字尾、`MAX_SECONDARY_ACTIONS = 2`(<https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Navigation/Navigation.module.css#L615-L653>、<https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Navigation/components/Item/Item.tsx#L23>);Carbon Data table「When the overflow menu contains fewer than three options, keep the actions inline as icon buttons instead.」(<https://github.com/carbon-design-system/carbon-website/blob/998144a36a4ccaaa0305c7c9f3a538ca7de96686/src/pages/components/data-table/usage.mdx#L580-L609>);Notion 表格標題格的 OPEN 在浮層裡、不佔位(官方說明「In tables, hover over your first column and click the OPEN button that appears.」<https://www.notion.com/help/intro-to-databases>;2026-12-03 公開頁 DOM 實測 <https://chocolate-laser-64f.notion.site/1fe1c826760080f68e61c5be7695e0c2>);Firefox 分頁溢出用 `mask-image` 淡化字本身(<https://github.com/mozilla-firefox/firefox/blob/b3adef4f7c1f5f785f810b1aedf222582a7af6dc/browser/themes/shared/tabbrowser/tabs.css#L967-L978>)。完整表與逐句出處在上述 planning 檔。**機械閘**:`scripts/gates/browser/hover-reveal-no-reserve-invariant.mjs` 的格內表面(網址格、單行與換行標題格、兩顆的自訂格:出現時內容寬 / 高與列高不變、鈕貼內容右緣對第一行、鈕底下的字淡出、最多兩顆、鍵盤 Tab 得到且出現;每顆鈕中心 `elementFromPoint` 是那顆鈕、游標是手指,真滑鼠按第一顆落在鈕上、自訂格範例紀錄寫入;對照組 `--control-squeeze` / `--control-mask` 必紅,鈕在字上層那一項以修前建置 94439a2f 跑紅一次為證)。

## 列尾移除要不要先確認:出處與外部對照原文

規則留在 `row-suffix.spec.md`「列尾移除:要不要先確認」。

- **出處**:user 2026-12-09(問句,逐字)「第三題，這種移除都要有確認對話框不能直接移除吧？畢竟這裡完全沒有草稿的概念所以要有確認移除對話框吧。」;協調者查證後同意(協調者轉述)。第二列由這一句的理由(「沒有草稿」)反過來推:有草稿、還要按儲存的移除,不必再問一次【AI 推導,協調者定】。
- **接得上 DS 既有的規則**:確認用 Dialog(`packages/design-system/src/components/Dialog/dialog.spec.md`「何時用」:「**破壞性動作確認**：刪除、離開不儲存、登出多個裝置」;同檔「禁止事項」:二次確認可以疊在開著的對話框上;後果句怎麼寫、怎麼讓讀屏念到,見同檔「A11y 預設」),不用 Toast(`packages/design-system/src/components/Toast/toast.spec.md`「禁止事項」:「強制 CTA（付款、確認刪除）用 Dialog」)。
- **外部對照**(2026-12-09 讀):GitHub 把外部協作者移出一個 repo,按了移除還要再按一次確認 ——「To confirm, click Remove access.」(<https://github.com/github/docs/blob/5819d9914e6632f7b7d208ce02cdbf0f8424cf0e/content/organizations/managing-user-access-to-your-organizations-repositories/managing-outside-collaborators/removing-an-outside-collaborator-from-an-organization-repository.md#L57>);Google 雲端硬碟的分享對話框走另一條路,移除先記著、按儲存才生效 ——「Select Remove access.」「Click Save.」(<https://support.google.com/drive/answer/2494893?hl=en>「Stop sharing」)。兩家各對到上表一列。
- **焦點**:先確認的那一種,`focusAfterCollectionRemoval` 在確認框的「移除」鈕按下時呼叫(`item-anatomy.spec.md`「頁面列表」屬性表「列尾移除」那一列:「從列上 ⋯ 選單 / 確認框移除也在那一下呼叫」)。
- **確認框怎麼寫**(`packages/design-system/src/components/Dialog/dialog.spec.md`「A11y 預設」確認框的後果句):寬 `sm`、高 `hug`;標題寫動作 + 對象(「移除 {名字}？」);內文一句後果,綁成對話框的說明(`aria-describedby`),寫名字不寫他 / 她(「{名字} 將無法再開啟「官網改版」，之後要重新邀請才能加回。」);按鈕「取消」+ 紅色「移除」。取消 / Esc 焦點回到開啟它的那一顆(開啟者在已收起的選單裡 → 選單的觸發鈕)。範例:`Patterns/Item Anatomy`「分享名單:角色選擇器與移除確認」(從角色選擇器的「移除」開)、同頁「列後面的三個位置」第二段(從列尾 × 開)。外部對照(2026-12-10 讀):GitLab 17.6 的移除成員確認框內文寫名字和專案(「Are you sure you want to remove {name} from the {project} project?」)、按鈕 Cancel + 紅色「Remove member」(<https://gitlab.com/gitlab-org/gitlab/-/raw/v17.6.0-ee/app/assets/javascripts/members/components/modals/remove_member_modal.vue>);後果句是本 DS 自己的寫法(dialog.spec.md 同節)。
