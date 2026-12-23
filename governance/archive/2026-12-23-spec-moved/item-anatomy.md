# item-anatomy.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 行數上限例外與 2026-04-24 的收斂路徑

規則留在 `item-anatomy.spec.md`「Item Anatomy 設計原則(Family 1 + Family 2 row 結構 SSOT)」。

> **Super-foundational SSOT rationale**(2026-04-24 approved,cap 1200 例外):
> 涵蓋 Family 1 + Family 2 跨 10+ row primitive 的 SSOT(結構 canonical、slot 規則、24px 閾值對齊公式、選擇狀態視覺、新 primitive 建立指南、Inline Action 分家)。`item-anatomy.spec.md` 是**全 DS 最大 SSOT**,前次 prune 嘗試搬 canonical 搬到 references 後 原記 user 確認違反 2-home(查無原話 —— 2026-12-19 改標 AI 推導,BL-269),restored。長期收斂路徑:`governance/planning/row-primitive-consolidation.md.rejected.20260424.md`(提案 2026-04-24 二次評估 declined、已改名歸檔;SidebarMenuButton / TreeItem 消費 menuItemVariants 後可搬「獨立實作風險」節,估縮 ~100 行)。

## 選單列「部分繼承者」原表(Tabs)

規則留在 `item-anatomy.spec.md`「列怎麼組、怎麼算(先看這兩張表)」。

以下元件**只繼承 Family 1 的部分規則**（如 gap-2 slot 間距 / 字體 tier / hover 行為），結構上不是 row primitive。列在此保持 reciprocal 完整,但不強制 follow 全部 Family 1 規格:

| 元件 | 繼承的部分 | 不繼承的部分 |
|------|----------|-----------|
| `Tabs`（Trigger） | gap-2 slot 間距、scanning 字體 tier、hover 行為 | 結構是**橫向 inline**（非垂直 row）, 高度系統對標 Button, 無 prefix/content/suffix column;詳細對標分析見 `components/Tabs/tabs.spec.md`「對標對象與故意的偏離」段 |

## 選中 × 互動疊加各格的來歷

規則留在 `item-anatomy.spec.md`「Row primitives 必須共用的規格」。

| **未選中列 × 鍵盤焦點／反白** | **畫框**（`focus-ring-inset`，2px 內描邊），底色**不變**（透明） | **user 2026-09-09 拍板**〔UD-D11〕「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」「唯一不畫框的例外就是你所謂“單一狀態控制項(文字輸入框、Textarea、Field 內的輸入)”」（owner = `ds-canonical/references/focus-canonical.md` 規則二）。2026-09-07〜09-08 這格的舊寫法是 AI 推導、不是 user 決定，已撤回（撤回紀錄原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段）。hover × 游標分兩類元件：**常駐清單**（TreeView／Sidebar／Tabs／DataTable／TimePicker 欄）底色 + 框都在；**會搶反白的浮層選單**（CommandItem／DropdownMenu）依**反白來歷**二擇一（`hooks/use-input-modality.ts` `useCursorMover`；滑鼠搬的 = 底色、鍵盤搬的 = 框）—— owner = focus-canonical 規則一「兩類元件」，本格不重述 |
| 選中列 × 鍵盤焦點／反白 | **畫框**（`focus-ring-inset`，2px 內描邊） | **2026-09-07 user 拍板**，原話「A5畫框」。底色已經被「選中」佔走，不能再把「游標在這裡」這第二個意義擠進同一個通道——**同一個元素上不得有兩種焦點指示**。原本的 `bg-neutral-selected-focus`（深一階）已隨此格退役。**框疊在選中底色上**。虛擬焦點選單（cmdk／Radix 反白）**另加鍵盤模態條件**（`hooks/use-input-modality.ts`；滑鼠點開時已選項不畫框,2026-09-08）；滑鼠停在游標列上時底色釘住、框照畫（2026-09-09 起不再用 `not-hover:` 分流）；真焦點元件用 `focus-visible:` |
| 選中列 × 按壓 | 列元件不設按壓底色；`--neutral-selected-active` 為**按壓專屬**（唯一消費者 Button toggle） | active = 瞬時按壓（2026-04-10 誕生教義；2026-07-05 借用與 2026-08-11 歸位經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段） |
消費者：SelectMenu／DropdownMenu（含 RadioItem）／SidebarMenuButton／TreeItem(single)／MenuItem／FileViewer 縮放選單。**TimePicker 欄項 2026-09-07 移出**：它的 `aria-activedescendant` 永遠指向 `selected`（selection-follows-focus），游標與選中不會分離，選中底色本身就是唯一且足夠的指示器，沒有「疊加」可言。本格缺席時的歷史偏移錨 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

## 整列可點那一節為什麼改成先問設計(2026-09-24)

規則留在 `item-anatomy.spec.md`「整列可點時,誰當那顆控件(2026-09-24 立;本節是全家族唯一 owner,消費者禁自行發明)」。

原本的四題,第二題是「動作鈕排到外面後,剩下的內容裝不裝得進一顆 `<button>`?」——**那不是設計問題,那是 HTML 的限制。** user 逐字:「我要的是從設計面去定義這些，而不是導果為因，我他媽今天講了一百次了」(commit `c8821266` 訊息第 3 行;2026-09-27 補回先前被截掉的後半句)。把 markup 的限制寫成判準,等於用「能怎麼蓋」回答「這是什麼」。下面改成先問設計,實作是後果。

⚠️ **這句的範圍是「主導覽」,不是「側邊欄」** —— 跟 Primer 那句 "global sidebar navigation" 同一層級。它支持的是「樹不是導覽」這個分類,**不是「側邊欄不能有樹」**。2026-09-24 我先前就是把 Primer 同類的句子裸引而讀成禁令,user 逐字戳破;這裡同樣不得裸引 —— 判準住在 `ds-canonical/rules/meta-patterns.md` M22 的子規則「引用『不要拿 X 當 Y』必須帶 Y 的範圍」,`item-anatomy.spec.md`不重述。

(先前把上表第一、二列當設計判準的撤回紀錄 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

## 整列可點:user 原始提問與兩個元件走一遍(2026-09-24)

規則留在 `item-anatomy.spec.md`「這條程序涵蓋所有情況嗎(逐枝窮舉)」。

user 2026-09-24 原始提問:「所以所有可以被點擊且其中提供按鈕的 list item 都會有一樣問題？」
「就結果是一樣的，但為何設計方式是不一樣的？是否是合理的？
未來遇到這種有多action且自身可以點擊的list item元件都是要用類似的處理方式？」

| | `SidebarMenuButton` | `FileItem` | `TreeItem` |
|---|---|---|---|
| **第一層:去處還是東西?** | **一組去處** —— 每條通往不同頁面,使用者對它做的唯一的事是「去那裡」 | **一組東西**,但不是一個整體 —— 每個檔案是被操作的對象(有狀態、有動作),但使用者不會把它們當成一個東西一起處理 | **一組東西,而且是一個整體** —— 使用者會一次挑好幾個、在裡面搬移、項目多到需要快速跳 |
| **列裡有沒有必須被念出來的狀態 / 可聚焦子元素?**(實作後果) | **沒有** —— 只有圖示與文字,所以列可以是一顆按鈕 | **有** —— 進度條(自帶 `role="progressbar"`)、頭像、可聚焦的 hover 按鈕,所以列**不能**是按鈕 | 不適用 —— 第一層已經決定它是一個整體,列拿 `row`(樹狀表格;2026-09-25 前是 `treeitem`) |
| **誰承接鍵盤?**(實作後果) | **列本身**(它就是那顆 `<button>`)| **列內一顆覆蓋整列的透明控件**,焦點框畫在列上 | **列本身**(整棵樹同一時間只有一列 `tabIndex=0`;2026-09-25 前是容器 + `aria-activedescendant`,待辦總帳 B9) |
| **一串幾個 Tab 停靠點?**(不歸本節,住 `ds-canonical/references/keyboard-model-canonical.md`「列上有小按鈕的一串」) | 一串一站 + 方向鍵(B9) | 單獨成串:每列一站、每顆動作鈕各一站;在 FileUpload 內建清單(有 `onRemove`):一串一站 + 方向鍵(B9) | 一棵樹一站 + 方向鍵 |

**所以對原始問題的答案是:`SidebarMenuButton` 與 `FileItem` 設計上不一樣的只有「焦點停在哪個元素上」,而那不是選擇,是 HTML content model 逼出來的**:FileItem 的列裡有進度條與可聚焦按鈕,包進 `<button>` 會讓輔助科技讀不到(children-presentational),還直接踩 content model 明文禁止的 `tabindex` 那一句。與 `TreeItem` 的差別在第一層(樹是一個整體),不是「列裡裝了什麼」。

**一串有幾個 Tab 停靠點是另一件事,不由本節決定**:規則與適用範圍只住 `keyboard-model-canonical.md`「列上有小按鈕的一串」(待辦總帳 B9;2026-09-24 實測與 09-25 改路線的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

## 「前綴比兩行字高」改名的經過(BL-608)

規則留在 `item-anatomy.spec.md`「前綴比兩行字高:字對前綴置中」。

(2026-12-17 前本節叫「Card header 大 prefix 對齊」:名字照用途取、條件寫「prefix 遠大於 text block」量不到,「大 prefix」在`item-anatomy.spec.md`別處又是「> 24px」的意思,已有兩處照名字誤讀成「卡片的標頭」(HoverCard 範例註解、`overlay-chrome-sizing.spec.md` HoverCard 那一格)。BL-608 改成條件 + 行為,新名字是 AI 照待辦建議取的;出處:user 2026-12-16(逐字)「「card header 模式」反而是這個詞用得感覺不夠精確吧」。)

## TabsContent 與浮層內文疊兩層間距(2026-07-01)

規則留在 `item-anatomy.spec.md`「垂直 padding 歸屬:row 集合不加 py,由外層容器負責」。

**同源 invariant(不只 row 集合)**:「一軸單一 spacing owner」也適用元件的**單一 margin**跨 composition boundary。2026-07-01:`TabsContent` 內建 `mt-[var(--layout-space-tight)]`(tab bar 下方間距),`tabsSlot` 模式把 tab bar 抬進 chrome header 後 TabsContent 留在 `DialogBody`(自帶 `pt-tight`)內 → header→content gap 兩個 owner 疊加 = 雙重 tight(「專案名稱」上方 md 24 / lg 32)。解法同上:chrome body 已擁有 gap,TabsContent 加 `mt-0` 轉移 ownership。詳 `components/Tabs/tabs.spec.md`「出現在 Dialog」段 + hook `check_tabs_content_chrome_body_double_gap.sh`。

## 連續 item 貼邊:核心原則與卡片列三種分法的來歷

規則留在 `item-anatomy.spec.md`「連續 item 貼邊合法性(2026-04-22 canonical)」。

**核心原則**(user 明示):連續 item 之間是否需要 gap,取決於**該 item 的永久視覺層會不會在視覺上跟相鄰 item 相連**——不是所有 item 都需要 gap,也不是所有 item 都可以貼邊。**卡片列要不要有間距**(2026-11-17):user 問「卡片列的部分要看情況吧？卡片設計講求視覺對稱才有韻律，反而可能會很類似篩選條件那邊的條件排版」(問句),同日 r12 決策頁 AI 寫的卡片三種分法 user 回「都照你建議，你的理由合理」(對話紀錄 96d711a5-00d3-43ef-b37c-7309237e0e6c.jsonl:34266):各放一份獨立內容的卡片、元件裡的一串小卡(FileItem 見下方對照表)、同一題的選項卡(`packages/design-system/src/components/AgentPanel/agent-decision-card.spec.md`「選項卡」)三種**都有間距、沒有一種貼齊** → 下方公式 1 不變;間距值只住 `packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題區 → 內容」第 3 題與各元件規格,本段不重述。

## 連續 item 間距的六家觀察表(沒有逐家查證)

規則留在 `item-anatomy.spec.md`「連續 item 貼邊合法性(2026-04-22 canonical)」。

<!-- @benchmark-unverified: 2026-11-18 複查,per M22 (d) —— 下表 6 家 × 4 欄仍沒有逐家一手來源(本次沒有逐格開檔查證),補來源前只當未驗證的觀察 -->
| DS | menu item | file/card list | table row | settings row |
|----|-----------|---------------|-----------|-------------|
| Polaris | flush + border-b,0 gap | ResourceList flush rows border-b;MediaCard standalone 才 card | IndexTable flush border-b 0 gap | Card.Section Divider 0 gap |
| Material M3 | flush 0 gap | Card `variant="outlined"` stack `gap 8–16dp` | DataTable flush border-b 0 gap | Nav drawer 有 radius 但 **permanent 透明 → 0 gap** |
| Atlassian | Menu flush 0 gap | `<Stack space="space.100">` 8px standalone cards | DynamicTable flush border-b 0 gap | Nav rounded 透明 bg 0 gap |
| Ant Design | default flush 0 gap | Upload picture-card **gap 8px**;text/picture flush 0 gap | Table flush border-b 0 gap | List bordered flush + divider 0 gap |
| Carbon | flush + 1px border-b 0 gap | FileUploaderItem flush 0 gap border-b | DataTable flush border-b 0 gap | Side-nav flush 0 gap |
| Apple HIG | N/A | Inset Grouped:**group radius / row permanent 透明 → 0 gap**;group 之間 gap | N/A | Settings Inset Grouped 同左 |

**規則**:default list row = flush 0 gap + separator;升級成 permanent standalone card stack 才需 gap。**關鍵反例**(M12 counter-example avoidance):有 radius 但 permanent 透明(radius 只在 hover / selected / focus 才看得到)的 item 仍 0 gap。證明「radius ≠ 必 gap」,真 trigger 是 **permanent standalone container**。

## FileItem 上傳管理列 0 間距的出處(BL-269)

規則留在 `item-anatomy.spec.md`「對照表」。

| **FileItem `surface=upload-manager`**(rich + compact;Type A upload manager) | flush 透明列(compact 另有底部 progress bar 分隔線);可點的列滑過時整列鋪到面板邊 | **0 gap 合法** | 同 DataTable;progress bar 分隔線型 affordance(原記 user 2026-04-22 確認;同日最接近的是 user 問句「2.因為progress bar符合1所定位的分割線型視覺？」(history 2026-04-22 21:03:07;同則結尾「基本上你的修補方向沒錯，就看跟我上列有沒有出入，沒出入就可以開工」是有條件的同意,AI 方案原文查不到)與「真正的不合法是非背景元素卻跟其他元素相鄰,應該是這樣吧？」〔UD-D18〕,都不是確認 —— 2026-12-19 改標 AI 推導,BL-269);列間 ink 距由兩列各自上下 `tight/2` 相加(`components/FileItem/file-item.spec.md`「List wrapper canonical」,2026-09-25 B12) |

## `Control 跟 prefix` 寫反又改正的經過

規則留在 `item-anatomy.spec.md`「結構:四個獨立 slot」。

`control` 是「selection 的機制」(必有,它是點擊靶子);`prefix` 是「視覺輔助」(可選,跟 label 內容相關)。兩者是不同的 slot,但**上下對同一條線**(規則與公式 → 「SelectionItem:Control 跟 Prefix 同高度」;2026-12-09 前本句寫「各自獨立對齊,不互相同步」,與那一節及 `selection-item.tsx` 的實作相反,照實作改正)。

## 列尾也限 24 的舊寫法(BL-449)

規則留在 `item-anatomy.spec.md`「名字後面與行尾限 24px 高;列尾可以比 24 高」。

2026-12-12 前這段寫列尾也限 24(2026-12-09 AI 寫、5b220c4f3,未發布),與分享名單 28 的角色鈕衝突,BL-449 改成現在這樣。

## 頭像尺寸表的其餘原話與前一版(2026-12-10)

規則留在 `item-anatomy.spec.md`「Avatar 尺寸選擇」。

- **出處**:user 2026-12-10(逐字)「第三題，我總覺得好像要一律往小的選，因為字高加總不一定等於字的視覺總高？你認為呢」→「可以照你建議」;「此外上面頭像尺寸的規則我覺得視覺上看起來可以接受，但是否有意想不到的副作用或是不一致？因為目前感覺頭像的規則偏複雜，你研究一下」;「建議不要混著用吧？？文字左邊起點對不起來不就會變得亂七八糟？」;「所以頭像規則就會變成根據右側內容會有一翻兩瞪眼的尺寸建議的意思？消費者仍然可以調整？若是的話，確保規則乾淨整齊且SSOT且有邏輯且合理且符合我們一致的設計語言就照你建議」。① ② 兩條與「取 4 的倍數」是 AI 擬的【AI 推導 2026-12-10,user 照建議】。2026-12-10 前是「consumer 依視覺重量意圖」在兩組預設裡自選、MenuItem 逐列判斷;快速找那一列的值不變(32 / 32 / 40),閱讀那一列是新的。

## 硬寫頭像尺寸出過的兩種錯

規則留在 `item-anatomy.spec.md`「Avatar 尺寸選擇」。

硬寫會造成兩種漂移,兩種都是**真實發生過的 bug**:

1. **跨 size 漂移**:寫死 24 僅與 md 規格相符;sm 應為 20、lg 為 24,硬寫讓 sm 渲染出 24(比規格大 4px),Row size 變體 story 三欄並排時 sm 欄的 avatar 尺寸違反 canonical。
2. **跨 consumer 漂移**:每個 asChild consumer 各自硬寫,未來改 inline sm 從 20→18 就要全域搜改,漏一個就漂移。

**這條規則跟 `ICON_SIZE` 的程式化邏輯一致**——icon / avatar / inline action hover bg 都從 `item-layout` module 單一來源 import,row primitive 的任何尺寸常數永遠不在 consumer 側重新定義。

## `--item-px` 改成元件參數的經過(2026-11-15)

規則留在 `item-anatomy.spec.md`「Token: `--item-px`(2026-09-17 codify)」。

**客製方式**:在**清單容器**設一次,整棵子樹的 row 一起換 ——
List-as-region 用 `Command` 的 **`gutter="surface"`**(= 在 Command 根寫 `--item-px: var(--layout-space-loose)`,見 `packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`);
預設 / `gutter="field"` = `--field-px`。2026-11-15 起改走元件參數(決策頁 r9「照既有原則直接做」:清單列的左右內距改成元件參數 =
「要設定的值走元件參數」4甲;那一項 user 沒有逐字選,屬預選、user 未提出異議),之前 consumer 要自己寫 inline style。
這顆變數本身仍由 DS 內部寫(`token-registry.json` 的分類維持產品只讀 —— audit-r7 P13 建議的「加參數、分類表維持 read」那一條);
產品要換列的內距走 `gutter`,不直接寫變數。
**禁止寫在單列的 `className`**:`CommandItem` 等兩層結構會讓它落在外層 wrapper 與本層相加
(2026-09-17 實測 16+12=28px,標題 17px / 勾選框 29px)。機械閘 `scripts/gates/browser/overlay-list-as-region-invariant.mjs`。

## 閱讀模式現有用法回跑(2026-12-10)

規則留在 `item-anatomy.spec.md`「兩種閱讀模式」。

- **現有用法回跑**(2026-12-10):MenuItem / DropdownMenuItem(說明一行短資料)= 快速找 ✓;FileItem(檔名 + 大小 / 狀態)= 快速找 ✓;DataTable 格子裡的人(名字 + 信箱)= 快速找 ✓(`DataTableCellContent` 用 `ItemContent mode="scanning"` 畫;名字行高跟表格那一列、寬鬆尺寸的表說明維持 12px,兩處都寫在 `packages/design-system/src/components/DataTable/data-table.spec.md`「十一之一」,BL-409);Checkbox / Radio / Switch(選項的解釋)= 閱讀 ✓;勾選列挑人、說明是「職稱 · 團隊」(`SelectionControl`「前綴頭像」)= 快速找 → 指定 `readingMode="scanning"` ✓;分享名單的角色選單只列角色名(檢視者 / 編輯者),權限的解釋句不放進選單 ✓;Notice / Alert / Toast(通知句)= 閱讀 ✓。卡片與面板的標頭(ProfileCard 名片標頭、詳情面板的標題 + 編號)不是清單裡的列,字級照各自的規格(例 `packages/design-system/src/components/ProfileCard/profile-card.spec.md`),不套這一條。

## 名字粗細的採納經過與前幾版(BL-453)

規則留在 `item-anatomy.spec.md`「名字粗細」。

**一條:名單裡的名字 medium,其餘一般;同一份清單每一列一樣。** 名單名字 medium 是 user 2026-12-10 提的方向(逐字,問句)「選單之外的名字粗細感覺可以按照成員列表那樣？」;「其餘一般、同一份清單每一列一樣」與下表表格兩種格的切法是 AI 推導,user 2026-12-12 在決策頁第二份對 BL-453(表格兩種格,甲 = 維持)回「三題可以都照你建議」【AI 建議、user 採納;BL-453 的建議句把「名單名字 medium、設定列 / 選單 / 選項一般」與表格兩種格一起列出】。

- **出處**:user 2026-12-10(逐字,問句)「選單之外的名字粗細感覺可以按照成員列表那樣？」。協調者 2026-12-10 的解讀:選單以外的名單(人 / 檔案 / 專案這類「名字」)名字一律 medium,同一份清單不論那一列有沒有說明都一樣;選單選項、表單選項(勾選 / 圓圈 / 開關後面的選項文字)一律一般。協調者 2026-12-10(規格核對再驗)再定:設定列不論列尾是開關、箭頭還是點進下一頁,一律算「選項」、一般 —— 前一版把「設定項目」算名字(medium)、開關後面的字算選項(一般),同一份設定清單會一粗一細,已拿掉。「勾選列挑人算選項」是實作者照這條往下分的【AI 推導 2026-12-10】。表格的兩種格(一列就是一個人 / 一個檔案的那一格 medium;人只是這一列某個屬性的那一格一般)是 BL-409 實作者照第一列「這一列代表的人、檔案、專案」往下分的【AI 推導 2026-12-10;user 2026-12-12 對 BL-453 甲「三題可以都照你建議」採納】。2026-12-10 更早的版本用「有沒有說明」「清單裡有沒有混表單選項」決定粗細,同樣會一粗一細,已拿掉。

## ItemContent 消費表 2026-04-23 盤點原文

規則留在 `item-anatomy.spec.md`「ItemContent primitive 消費表(2026-04-23 盤點)」。

| Consumer | Primitive 消費 | Rationale |
|----------|--------------|-----------|
| **FileItem**(rich + compact) | ✅ ItemContent + ItemPrefix(hover action 為 Button xs iconOnly,非 ItemInlineActionButton——2026-04-23 user 統一,見 file-item.tsx)| 純 row-item layout,完美 fit |
| **Notice / Alert / Toast** | ✅ ItemContent + ItemPrefix + ItemSuffix | 乾淨 reading-md consumer（2026-06-15 收斂:原 root `leading-compact` off-grid 偏移已移除、suffix 改消費 ItemSuffix;詳 notice.spec.md Typography 段）|
| **ProfileCard** | ✅ ItemContent(+ `labelTruncate=false` + `labelClassName` escape hatch) | 偏離 rationale:card context 用 `text-body-lg font-medium`,非一般 body label |
| **MenuItem** | ✅ ItemContent(`mode="scanning"` + `size="md"\|"lg"` 正交)+ `itemPrefixAlignVariants` cva SSOT | Content 用 ItemContent 配合 size-aware scanning mode(sm/md = caption / lg = body-compact);label+desc clamp 透過 className escape hatch(MenuItem 特化 labelMaxLines / descMaxLines 語意) |
| **Sidebar / TreeView** | ✅ ItemPrefix(+ 其他 primitives) | Label-only(無 description),不需 ItemContent |
| **DataTable**(`DataTableCellContent` 的 `avatar` + `description`) | ✅ ItemContent(`mode="scanning"`)+ ItemAvatar(2026-12-10 BL-409;之前手寫第二份、名字與說明 0px) | 名字行高 = 表格那一列的第一行;寬鬆尺寸的表說明維持 12px(`packages/design-system/src/components/DataTable/data-table.spec.md`「十一之一」寫明理由) |
| **Empty** | ❌ token-direct only | **結構限制**:centered stack pattern(icon → title → desc → action 垂直居中),非 row-item 佈局。保持手刻 |
| **Dialog**(DialogTitle / DialogDescription) | ❌ token-direct only | **結構限制**:title 跟 desc 是獨立 Radix `<DialogTitle>` / `<DialogDescription>` component(aria-labelledby / aria-describedby 語義),非同層 span 配對 |
| **DescriptionList** | ❌ token-direct only | **語義限制**:用 `<dl>/<dt>/<dd>` HTML semantic elements,非 div+span |
| **SelectionItem** | ❌ token-direct only | **a11y 限制**:label 必為 `<label htmlFor={id}>` 表單 control 關聯(form association);ItemContent 渲染 `<span>` 會破壞 form a11y |
| **Switch**(standalone mode with label+desc) | ❌ token-direct only | **a11y 限制(同 SelectionItem)**:standalone mode 用 `<label htmlFor={inputId}>` 包 label+desc+switch,form control 關聯必要。Control-only mode(放 MenuItem suffix 等)不涉及 label+desc,不在 ItemContent scope |
| **Steps**(`StepDescription`) | ❌ token-direct only | **API 限制**:StepLabel 跟 StepDescription 是獨立 public forwardRef subcomponent,consumer 分開寫;遷 ItemContent(single-component API)= breaking API |

**共 6 consumer 消費 primitive(FileItem / Notice / ProfileCard / MenuItem / TreeView・Sidebar / DataTable),6 consumer 保 token-direct(Empty / Dialog / DescriptionList / SelectionItem / Switch / Steps)各有 a11y / semantic / API 結構限制**。Token 層 SSOT 100% 覆蓋(改 `--item-gap-label-desc-<mode>[-lg]` 4 變體 → 全 DS 同步);primitive 層覆蓋結構能 fit 的 consumer。

**Switch 跟 SelectionItem 同 blocker**(2026-04-23 user 糾正):兩者都是 `<label htmlFor>` 表單 control 關聯結構,ItemContent 用 `<span>` 渲染 label 會破壞 form a11y。這類結構**只能 token-level SSOT**(實際已做)。

## 列的上下留白其餘原話(2026-12-10)

規則留在 `item-anatomy.spec.md`「列的上下留白」。

- **出處**:user 2026-12-10(逐字)「為何不直接套用 select menu item 的高度邏輯？」「這樣反而又不一致了吧？而且select menu item不是有一個運算公式嗎？拿第一行行高來算的公式？你直接拿算好的padding 來套用反而很奇怪吧？」;「此外在設定頁面很常會有一條一條的 item 用分隔線分隔，這種情況我就覺得item上下可以直接用 tight 當內距，這是消費者可以自訂義的範疇，對吧？」;「1.我聽不懂你具體要幹麻，但反正如果是需要靠分隔線才能比較清楚明確劃分的，就會讓 item 上下變成tight間距，此外，感覺 item anatomy也要可以有被消費者客製化的能力，例如把上下左有內距都拿掉拿來作為 comment 的 header 之類的，然後每個 comment 之間可能是 loose的間距，這些都是有可能發生的吧」;「所以之後 item 大部分都會長得跟選單內的item的高度邏輯很類似?若是的話，這次會如何ssot?」;「1.規格可以寫但範例不一定要有，其他沒意見」(第二、三列只寫規格,範例不另加)。2026-12-10 前頁面列表寫死 `py-3`(12)。

## 列的左右借用欄位那一段的起因(BL-456)

規則留在 `item-anatomy.spec.md`「可以調的地方」。

- **左右不借欄位那一段**:裸的 `var(--field-px)` 是欄位控件的左右,不是列的;機械 = `scripts/gates/static/story-layer-drift-invariant.mjs` 的 (e),DS 範例裡列有頭像 / 名字零件又把左右寫成 `var(--field-px)` 就紅(選單的 `var(--item-px,var(--field-px))` 不算)。起因 = user 2026-12-12 看「Same-row consistency」兩則精簡列(逐字)「下面兩個可能是手刻的範例，有漂移吧？」(BL-456)。
