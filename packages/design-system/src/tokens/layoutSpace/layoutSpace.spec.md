<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline(M22(d) 顯式撤回;本檔 frontmatter 無 benchmark list,來源 URL 未補)。 -->

# LayoutSpace 設計原則

Layout Space 定義頁面與容器的巨觀間距 token,隨 density 自動縮放(透過 `data-density` 或 `data-layout-space`)。另 **co-locate 一組 item 級 micro token** `--item-gap-label-desc-*`(label ↔ description 2px gap,概念 owner = `patterns/element-anatomy`,見下「Co-located:item-gap tokens」)。

## Token 表

| Token | md | lg | 語意 |
|-------|----|----|------|
| `--layout-space-loose` | 16px | 24px | 主間距:容器水平 padding、parallel 元素 gap、bounded region 呼吸空間 |
| `--layout-space-tight` | 12px | 16px | 緊湊間距:Header → element、functional 交互的元素之間 |
| `--layout-space-bottom` | 48px | 48px | 結論留白:一塊 body 的最後一個 element(含按鈕)→ body 底(後面接 footer,或容器會擋住頁面、高度撐滿時;規則 4 第 1 列)|
| `--layout-space-viewport-inset` | 48px | 48px | 浮層外殼到視窗邊的安全距離(Dialog 的高度上限與最大寬度都吃它;AppShell 的 AI agent 浮層左側、Menu 浮層右側「至少留」也吃它 —— user 2026-10-14 規格「另一側至少保留 48px」,`../../components/AppShell/app-shell.spec.md`「版面規則」§9)|

**Co-located:item-gap tokens** — `layoutSpace.css` 另定義 `--item-gap-label-desc-{reading,reading-lg,scanning,scanning-lg}`(皆 2px):**非**巨觀 layout token,是 item 內 label ↔ description 的 typography-mode-aware micro gap;設計 SSOT 在 `item-anatomy.spec.md`「兩種閱讀模式」段,本檔只是 CSS 住所。修改值 / 加 mode → 走 item-anatomy spec。同一處另住 `--item-gap-eyebrow-title`(2px,浮層標題區小標 ↔ 標題):設計 SSOT 在 `patterns/overlay-surface/overlay-surface.spec.md`「SurfaceHeader」標題區,本檔同樣只是 CSS 住所。

**為什麼 viewport-inset 要跟 bottom 分開**(2026-09-11):兩者值都是 48px,但語意不同 ——
`bottom` 是「body 收尾的結論留白」,`viewport-inset` 是「浮層外殼 → 視窗邊」。
Dialog 原本借用 `bottom` 當 inset,後果可驗證:任何人依本表語意去調結論留白,會同時改掉全站 Dialog 的
**高度上限與最大寬度**(M17「同值不同義」)。它同樣不隨 density 變(理由同下)。
owner spec = `components/Dialog/dialog.spec.md`「高度」段。

**為什麼 bottom 不隨 density 變**:48px 是「結論留白」— body 收尾的視覺暫停。跟 density 無關(不論 compact 或 comfortable,使用者都需要這一拍)。

---

## 總原則:一段話 + 五條

> **2026-11-28 整併**:本節把下方「元件角色」「親疏 3 級」、規則 1–6 與 `../density/density.spec.md` 已寫的規則收成一段話與幾條 —— 只改寫法,不改任何值、定義與例外;每條的細則、例外與 user 原話全文住它指的那一段(這裡引的原話都是節錄)。分法與句子 = AI 統整(留白草案 2026-11-27 第 1 節,交接資料夾 `notes/decisions/layout-space-draft-2026-11-27/layout-space-draft.md`;草案第 ⑦ 條「線只畫在兩邊各自成區的地方」不收進通則)【AI 推導 2026-11-28】。**2026-11-30 再整併(BL-082)**:原 ③ 左右 / 有框、④ 頂、⑤ 底的三份說法合成 ③ 一張「貼邊的是什麼」表 + ④「收尾」一條不對稱,規則 2 / 4 的表改成指向這一張(六條 → 五條;除整頁尺度的表格帶分頁列外,值不變 —— 新舊對照在該次 commit 說明)【AI 推導 2026-11-30】。下方規則 1–6 的編號與規則 2 / 4 的列號不變(其他檔與閘以編號引用;列號對照寫在原表的位置)。

**一段話**:留白只回答兩個問題 ——「這兩個東西有多親?」和「這一塊到哪裡為止?」越親越近,用固定的幾級刻度表達(微距、`tight`、`loose`、`loose` × 2,值見上方 Token 表;`loose` × 2 不是公開 token、由 `loose` 推出,見規則 3「組 ↔ 組」);到容器的邊只看貼著邊的是什麼(③ 一張表);只有讀得完的內容在整頁尺度的容器或 footer 前面結束時,多留一拍 `bottom` 收尾(④)。同一段距離只由一層給;量的時候只量看得見的東西(規則 2「適用範圍與量法三點」(2))。

**① 距離只看關係**
- **一句話**:兩個東西之間的距離只看它們多親,不看它是哪一種元件 —— 元件規格寫成一組、定了彼此間距的(同範疇)→ 照元件規格;一個是為緊鄰的那一個存在的(替它命名、說明它、操作它、上下文依賴:標題 → 那個位置只可能放的一個東西、搜尋列 / 工具列 → 表格或清單)→ `tight`;並列、互不依賴(欄位 ↔ 欄位、卡片 ↔ 卡片)→ `loose`(同一種條目直排成一串 —— 每筆有框或帶移除鈕 —— 的縫另照 ③ 第 3 條);一組到另一組(區塊 ↔ 區塊、表單欄位 → 表單按鈕列)→ `loose` × 2,那是一條分隔線的位置,區塊感不夠時把線畫出來、間距不變。內容區的小標題 → 內容照規則 3「標題區 → 內容」三題;標題與它一對一標示的有框內容是一塊(字 → 框 8,規則 3「標題塊」;產品畫面的內容區;DS 文件頁照三題與數法);橫排並列的輸入框固定 8 / 16、不隨密度(規則 5)。
- **為什麼**:人會把靠得近的東西看成一起的(Gestalt proximity);原 v1「block-adjacent 一律 tight」過機械(規則 3「核心」)。
- **細則與出處**:「親疏 3 級」、規則 3、規則 5。只看親疏、不看角色是 2026-04-30 v6 起的寫法,本檔沒有記 user 原話【AI 推導】;各格的 user 原話住規則 3 各段,例:標題區 → 內容 = user 2026-11-11(逐字節錄,問句)「我覺得主要取決於那個標題和說明是否是完完全全在描述下方的東西？若是的話，那就是親近吧？」;組 ↔ 組 = user 2026-11-06(逐字節錄)「其實感覺就像是輸入框跟下方標題之間還有一條隱形的分隔線，然後線的上下間距依然都是loose的概念」。

**② 一段距離只有一個主人**
- **一句話**:同一段距離只由一層給 —— 容器給內距,元件不再加外距去推容器;東西自己帶內距時,容器那一側給 0(自帶上下內距的清單在主體頭尾 → 主體上下 0;每一列自帶左右內距的清單 → 內距寫在每一列、容器左右 0);TabsContent 放進自帶上內距的浮層主體時不再加自己的上距;標頭的分隔線被元件規格明文拿掉時(例:AgentDecisionCard),標頭與內容之間這一段只由標頭的下內距給、主體頂 0(這一點只管 chrome 標頭的線;內容區塊之間的線照 ①,畫不畫間距都不變)。
- **為什麼**:兩層都給會加倍(Tabs 疊成 md 24 / lg 32),兩層都不給會貼邊(清單漏了自帶內距 = 內容貼 chrome 邊)。
- **細則與出處**:規則 1 Pattern C、規則 2 表「unbounded → 0」與「適用範圍與量法三點」(2)、規則 4「核心」、「常見誤解」、Notes「List-as-region in overlay body」「Tabs-in-chrome-body 單一 gap owner」。這幾處本檔都沒有記 user 原話(規則 2 (2) 標【AI 推導 2026-11-13】)【AI 推導】。

**③ 貼邊的是什麼(只管上下;2026-12-05 改寫)**
- **一句話**:內容到容器的一條邊(chrome 標頭 —— ChromeHeader / SurfaceHeader / 頁面標頭 —— 的底、footer 的頂、容器自己的框)只看**直接貼著那條邊的那一層**:一整塊 → 跟左右一樣 `loose`;一串 → 預設、但不得比縫窄;其餘 → 預設。唯一不對稱的是底部的「收尾」(④)。
0. **只管上下**;左右照規則 1 = `loose`(每一列自帶左右內距的清單,容器左右給 0,規則 1 Pattern C)。只看直接貼著邊的那一層(表格裡的列、看板格子裡的卡片不看)。
1. **預設** = `tight`;頁面上的卡片 / 示範框裡 = `loose`(規則 4 Note),**但最上面是文字、內容靠上對齊時,上方預設建議 `tight`**(user 2026-12-22「文字在最上面時（靠上對齊），預設建議可以距離上方tight」;文字行高上方自帶約 4px 空白,用 `tight` 看起來才跟左右的 `loose` 一樣【AI 推導】)。控件列(有框區塊自己的工具列 / 分頁列,邊緣標記 `control-row`)、欄位、按鈕、Alert、文字、一個控件裡的一組選項都照預設。
2. **一整塊貼邊 → 上下跟左右一樣 `loose`**(眼睛會比一整塊的四邊)。一整塊 = (a) **格子**:同一種有框的格子橫著並排兩格以上,直著幾排不限、收合也算(看板兩種模式、卡片格);或 (b) **自己有完整外框的一塊**(表格 —— 有沒有垂直分隔線都一樣、卡片、面板、訊息氣泡)。欄位、按鈕、Alert 是控件,有框也不算一整塊。邊緣標記 `bounded`(格子標在格子那一層)。**撐滿剩下高度的欄位**是唯一一格只看底的:它是最後一個時,框(含框下的說明 / 錯誤 / 字數)本身就撐到底,底那一邊跟左右一樣 `loose`(④ 不收尾);頂與欄位間距照舊(它仍是控件,在最前面時頂照第 1 條)。怎麼認它 → 「元件角色」最後一段。
3. **一串** = 同一種條目直排:每筆有框、或每筆都帶移除 / 取消這類圖示鈕,縫等寬(「加一筆」那排算一筆,只剩一筆也算)。每筆有框也不算一整塊。一串照順序定三件事(2026-12-06 改寫,BL-260):**縫**:元件規格定了就照元件規格,規格附當時的視覺理由 —— 篩選面板群組之間 `tight`、群組框裡的條件 8(`../../components/DataTable/data-table.spec.md`「巢狀群組的間距」),決策卡的選項卡 8(`../../components/AgentPanel/agent-decision-card.spec.md`「選項卡」),表單裡的檔案卡 8、精簡檔案列 4(`../../components/FileItem/file-item.spec.md`「List wrapper canonical」),行事曆「+N」清單 4(`../../components/Calendar/calendar.spec.md`「列距 4」)。元件規格沒定的用預設:這一串單獨是一個貼著內容的面板的主內容(面板裡只有它和「加一筆」那排)→ `tight`,隨密度;其他(跟別的內容放在一起:表單、卡片、頁面裡)→ 8,固定不隨密度。新元件要偏離預設,寫進自己的規格並附理由;產品自己排的一串可以依情境調(例:直排的卡片用 `loose`),只要縫不比上下寬。 **上下**:照預設(第 1 條),但不得比縫窄(縫比預設寬,上下跟著放寬)。例:篩選 / 排序條件、上傳管理面板的檔案列 → 12 / 16;直排的卡片用 `loose` 時 → 上下 `loose`。元件自己的框裡(例:篩選的灰底群組框,四邊 8)照元件規格。 **左右**:`loose`(第 0 條)。 出處:user 原話(160 檢視頁(第二份)C 題引用,2026-12-06 user 在該題留言重貼,逐字)「基本上gap以8為主？但是當條目是overlay裡的主內容時，才特別把 gap 變成tight 吧？否則空間明明很大卻得鎖緊？同時也確保畫面中的韻律」;同一串 user「如果是卡片確實上下用loose比較好…」。三件事的寫法(元件優先、預設兩檔、直排卡片由元件或產品依情境選)是 AI 依此整理的【AI 推導 2026-12-06】;user 2026-12-06 在對話裡有條件同意,逐字「你確保目前原則乾淨整潔、各種情境都一翻兩瞪眼且通用且合理且有邏輯且根據此邏輯目前所有畫面都仍能如我預期的樣子且SSOT且沒有漂移且沒有衝突，那就沒問題」。同日撤回 AI 推的「拿掉一筆是少一部分、還是少一件獨立的東西」判法,user:「…是否獨立還是是否是一部分也無法一翻兩瞪眼吧？例如選項卡的選項到底算是一個獨立選項還是選項一部分？…」。條件的驗證(BL-260):全 DS 範例逐則掃描、`scripts/gates/browser/layout-body-edges-invariant.mjs` 全量,畫面 0 處改變。
4. **判的順序**:格子 → 一串 → 自己有外框的一塊 → 預設。**不算一串**:每一項各管一件事的一串(表單欄位、設定開關列、DescriptionList、主題各不相同的設定卡)、一個控件裡的選項(RadioGroup / CheckboxGroup)、疊起來的 Alert / 標籤(第 1 條:控件)、文件頁的示範框(規則 3「標題區 → 內容」第 3 題)【後兩項 AI 推導 2026-12-06:照既有兩條寫明,畫面不變】、兩種樣子交替的對話訊息(`../../components/AgentPanel/agent-panel.spec.md`「3. AgentConversation」)。
5. **例外(舊)**:貼內容的小容器(浮層、卡片、示範框:不擋頁面、高度貼內容)那一邊中間沒有標頭 / footer、碰到它自己的框的是看得見框的欄位或按鈕 → `loose`。看得見框 = 欄位外框的編輯 / 唯讀 / 停用三態、按鈕 primary / secondary / tertiary;純顯示的欄位、text / link 按鈕沒有框,照預設。容器自己判(0.1.0-beta.160 BL-082 C2 / C3;認控件的記號住「元件角色」最後一段)。
6. **不歸這段、照各自規則**:自帶上下內距的清單(選單、nav、Command 清單,邊緣標記 `unbounded`)→ 0(②);讀完一段內容的收尾 48(④);有框撐滿的容器裡垂直置中的狀態放正中、整頁狀態與靠上的空狀態照 Empty「垂直定位」(規則 2「適用範圍與量法三點」(3));結構分區與 AI 面板對話區(同 (1));貼邊的全寬橫條 0;行事曆貼邊擺法與事件詳情(`../../components/Calendar/calendar.spec.md`「外殼」);user 原話定的 Coachmark、AI 面板決策卡(規則 4「2026-11-27 改版」)。內容區裡用字打的小標題不是標頭,照 ①。

- **為什麼**:一整塊東西,眼睛會比它離四邊的距離,四邊一樣才像放好了 —— user 2026-11-14 留言 ①(逐字節錄)「改成16之後其上左右才會在視覺上對稱」;一串東西,眼睛順著排列讀、不拿上下去比左右,上下用本來的預設就好,只是縫不能比上下寬(縫比邊寬,這一串看起來就散了);標頭與控件列是底下內容的名字或工具,是「關係」,所以近。**細則**:規則 1、規則 6(左右)、規則 2(頂:「一串同樣的條目」、「適用範圍與量法三點」)、規則 4(底)、「元件角色」bounded 與 InfoPanel 那一例。
- **出處**:2026-12-05 改寫,取代舊的「上 / 下 / 左右同一張表」(舊表讓一串的上下一律 = 縫)。user 當天的話都是問句或指示,逐字:「我覺得方向還是比較偏向這樣，因為我不覺得看板下面要動態變成12」;「…最像的可能是串們距離頂部的距離吧？串們之間的間距只是可以碰巧等同但不建議超過？」;「…塊就是loose,不是塊就是tight?」;「卡片感覺是看怎樣的 layout 如果是垂直排列的串那應該gap是tight, 如果是格狀排列的，那卡片們應該算是collection所以算是一整塊？上述是否合理？我不確定具體原因與原則是怎樣定好」;「…是上下邊距就不用跟左右一樣，因為視覺上不會去比較，所以就用本來預設的12px,然後縫隙不得超過上下邊距，但這些一樣是只套用在講求韻律的地方上？ 如果視作為一整塊，那就會在意其上下左右是否等距，所以如果一整塊的東西是直接緊鄰邊的那就要確保跟左右兩邊一樣是loose token？」;「…我覺得就算改成上下loose其實也合理然後gap 不小於loose就好，因為垂直的方向的韻律已經可以跟水平脫鉤了？」;「第二題如果是沒有垂直分割線的表格呢」。第 0–6 條的寫法、判的順序與「格子」的定義是 AI 依上列整理的【AI 推導 2026-12-05】;Fable 5.2 唯讀反方驗證五輪,全 DS 實測 986 列,畫面上的值 0 處改變(看板依 Task group 分泳道那一則的底 16 / 24 原本登記在 `scripts/data/layout-body-edges-exceptions.json` 的 pending,現在照第 2 條合規、那一筆已刪)。user 對整條的回覆是有條件的同意,逐字「你確認都沒問題且合理且沒有衝突且按照原則在各種情境都是一翻兩瞪眼且判斷出來的結果都如我預期，那就沒問題」。沿用的舊出處:標頭 → 有框的一塊 = user 2026-11-14 留言 ①(問句的部分 AI 評估同意);篩選條件一串、對話框標頭 → 第一個欄位 `tight` 的 user 原話住規則 2「一串同樣的條目」;第 5 條 = user 2026-11-27 T4「我覺得至少是loose以上」(沒有標頭時的頂 = AI 照同一個道理補進題目、user 選甲);頁面上的卡片 `loose` = user 2026-10-28「頁面上的卡片照你建議」(節錄,規則 4 Note);控件列 → `tight` = user 2026-11-29 定甲「可以照你建議，但我還是很好奇」(`../../components/DataTable/data-table.spec.md`「分頁列(bar)規則」);左右 `loose` 與「不算一串」清單本檔沒有記 user 原話(規則 6 的世界級對照標 `@benchmark-unverified`)【AI 推導】。

**④ 收尾:唯一不對稱的一條**
- **一句話**:**讀得完的內容**(表單、文字、混合段落)最後是一般元素(欄位、文字、按鈕),而且容器是**整頁尺度**(頁面、面板、對話框、側板:會擋住頁面或高度撐滿可用空間)**或後面接著 footer** → 底 = `bottom` 48(結論留白)。其餘的底照 ③ 不收尾:表格區(有框的表格與它的控件列 —— 整頁尺度、沒有 footer 也 `tight`)、清單、條目串、垂直置中的狀態、撐滿剩下高度的欄位(`loose`,③ 第 2 條),以及貼內容的小容器沒有 footer 的那一邊。值由容器看最後一個東西自己給,寫的人不挑值(仍手寫的幾處列在規則 4「容器自己判」)。
- **為什麼**:48 是「結論留白」,告訴人內容到這裡結束了 —— user 2026-11-14 留言 ②(逐字節錄,問句)「bottom 是創造一個空間用來表示內容已經結束了吧？」;內容自己就說明只有這些(撐滿的表格、垂直置中的狀態、撐滿到按鈕列上方的欄位)時不需要這一拍 —— 撐滿的欄位下面再留 48,看的人只會不明白為什麼留一塊空白。
- **細則與出處**:規則 4(列號對照、「容器自己判」、Note、「沒寫到的三種容器」;實作只住 `layoutSpace.css`)。後面接 footer → 48 = user 2026-11-27 T6「我覺得是乙」;沒有 footer 的對話框維持 48 = T7(逐字)「我覺得也是甲，但通常不會垂直 field 和水平 field 混用吧？」(後半問句);頁面與面板 48 = user 2026-10-28「這個沒問題」(節錄);整頁尺度的表格帶分頁列 → `tight`、不開例外 = user 2026-11-29 晚(逐字節錄)「我說不想改結果指的是我不想改變我預期的結果，目前的狀態應該不是我預期的結果吧？…」(協調者讀成 `tight`,交接資料夾 `notes/decisions/user-decisions-2026-11-29-evening.md` 第 3b 節;user 2026-12-04 確認(逐字節錄)「分頁列下方=緊沒有什麼問題」,160 決策題);「讀得完的內容 / 表格區」的分法與這一條的寫法【AI 推導 2026-11-30】;Sheet 那一格查無 user 原話。撐滿剩下高度的欄位不收尾(底 `loose`,修前 48)【AI 推導,依本條「為什麼」;0.1.0-beta.168 BL-775,起因是產品回報撐滿的名單框底下留 48】:不收尾清單原本漏列這一格,是落地缺口、不是新取捨;user 2026-12-20 的話是問句,逐字:「但其實就是用撐滿高度的表格去推敲吧？」「而且如果實際上是撐滿的邏輯但下方又留48px反而在視覺上會讓人不明白為何要留一塊空白吧」「好奇問一下，所以自定義撐滿的元件也是類似邏輯嗎」「所以其實就是如果知道元件是撐滿的，就會套用規則的意思」;要這一版修好(逐字節錄)「我想要這版修好，…我預期應該是小修即可達到吧？」。

**⑤ 鬆緊的檔位跟著這一面**
- **一句話**:版面間距的值隨密度換檔(標準 / 寬鬆);一面用哪一檔 —— 蓋住整頁的浮層(對話框、側板)跟整頁,小浮層跟觸發它的那一區,頁面裡的一塊可以局部設;只有有設計理由、元件真的用到的那一軸才鎖(Popover / Coachmark 把版面間距鎖回標準密度),控制項大小永遠不鎖。`bottom` 與 `viewport-inset` 不隨密度。
- **為什麼**:同一套刻度在兩種密度下都成立,換的只是那一檔的值;浮層經 Portal 掛到 body,不接回觸發點那一區就會拿到整頁的密度、對不上觸發點。
- **細則與出處**:owner = `../density/density.spec.md`「Canonical 情境 1」「浮層跟觸發點」「Canonical 情境 3 — 局部覆蓋」;本檔 Token 表與「模式切換」。浮層跟觸發點 = user 2026-11-11 決策頁「浮層密度」答「跟按鈕」(選項是 AI 寫的,該檔標【AI 建議、user 選】);Popover 鎖標準密度那一格查無 user 原話 = AI 推導(該檔 2026-11-27 R87 更正);`bottom` 不隨密度的理由本檔沒有記 user 原話【AI 推導】。

**五條怎麼一起用**(2026-11-28 由原「心智模型」三步併入,問法不變):遇到任何一段距離,照順序問,問到有答案就停。
1. **這一段已經有人給了嗎?**(②)對方自己帶內距 → 給 0;兩個東西在元件規格裡寫成一組並定了間距(例:FileUpload + FileList、Pagination 內部、`button-group` + SurfaceFooter)→ 照元件規格,本檔一般規則跳過(「親疏 3 級」第一級)。
2. **是兩個東西之間,還是東西到容器的邊?** 兩個東西之間 → 看關係(①):有直接的交互 / 依賴(操作驅動、替它命名、上下文依賴;例:search → list、toolbar → table、標題 → 它唯一描述的那一張表)→ `tight`(產品畫面內容區裡、內容自己有框 → 8,見「標題塊」);沒有(並列、獨立)→ `loose`;組 ↔ 組 → `loose` × 2。其中一個是 chrome 標頭 → 那是標頭這條邊,照 ③。到容器的邊(含 chrome 標頭的底、footer 的頂)→ 查 ③:照第 4 條的順序判貼著邊的那一層 —— 格子 / 一串 / 自己有完整外框的一塊(第一個是這種時直接照它,不先跑「元件角色」判斷 3 題,InfoPanel 那一例)/ 其餘照預設(自帶內距的清單照第 6 條);拿不準是不是 region 時才跑判斷 3 題(占主導? / 畫布 vs 控件? / 展示主角?)。貼內容的小容器自己的框那一邊照 ③ 第 5 條;底部再問 ④ 要不要收尾。
3. **這一面是哪一檔?**(⑤)值照那一檔解析。查值:下方「套規則決策表」;推導範例:「具體推導 walkthrough」。

**這些是預設;客製化**:調整原則的目的是找最大公約數,讓新建立的元件大概率直接符合需求與規範;客製化情境避免不了 —— 要客製的部分若很 niche,可評估不推回通則,改寫在該元件規格並附理由(@layout-space-magic-ok)。
- **出處**:這句是 AI 照 user 原意寫的(不加強語氣;撤回先前「一律不推回、不套回其他元件」的絕對寫法)【AI 推導 2026-11-28】。user 2026-11-28 原話(逐字,問句,⏎ = 原文換行;記錄在交接資料夾 `NEXT-SESSION.md`「更正最終版 C1 的客製化原則寫法」):「「客製化留在元件自己的規格，不推回主幹」這個要講精確吧？⏎⏎我們之所以一直要調整原則是希望找到最大公約數，讓每次新建立的元件都能大概率的符合需求與規範，但肯定避免不了某些客製化的情境,如果要客製化的部分是很niche的，其實可評估不推回主幹,應該是這樣吧？」。「這些是預設」同一個方向的 user 原話見規則 3「標題塊」(H26,model2 留言)。寫理由的寫法 = 在那一行(或上一行)寫 `@layout-space-magic-ok: <理由>`(寫入當下由 `check_escape_marker_abuse.sh` 驗理由)。

---

## 元件角色:`region` / `element`(scope-relative)

**沒有元件級固定分類** — 角色是元件在「該層 layout」裡扮演的,不是元件本質。CSS `display` 跟此分類**無關**(避免撞名,2026-04 從 v1 `block` / `inline` 改為 `region` / `element`)。

| 角色 | 定義 |
|------|------|
| **region** | 寬高占主要空間(寬度撐滿、高度通常 flex-1 撐剩餘)/ 視覺畫布 / 該層展示主角 |
| **element** | 局部塊 / 控件感 / 寬高自然 |

### region 子分類

| 子類 | 條件 | 視覺邏輯 |
|-----|------|---------|
| **bounded** | 一整塊:格子,或自己有完整外框(總原則 ③ 第 2 條;Card / 有框的 Table / Panel)。只有上下分隔線不算 | 邊界清楚,容器靠 outer padding 給 spacing |
| **unbounded** | 無視覺邊界:純 vertical collection,**靠 list 自帶 py + item 自帶高度**撐起視覺平衡(Cmd+K menu / Sidebar nav / unstyled list)| 邊界由 list 自帶 py 完成,outer padding = 0 才視覺對稱 |

### 判斷 3 題(scope-relative)

每進一層 layout container 重新判斷該層的子元件:

1. 該層占主要空間嗎?(寬+高占主導 → region;局部 → element)
2. 視覺重量是「畫布」還是「控件」?
3. 是該層展示主角,還是一塊區段?

任何元件(list / table / code block / image / form section / chart / sidebar)都套同邏輯。例:
- Page body 直接放 Table → Table = bounded region(該層展示主角 + 有 borders)
- Cmd+K menu list → list = unbounded region(主角 + 無 chrome,自帶 py)
- InfoPanel 內 DescriptionList → element(只是一塊,不主導)。**chrome 標頭底下第一個東西有完整的形狀邊界(底色 / 邊框)→ 照 bounded region 算,標頭 → 它 = `loose`,上與左右對稱**(規則 2 表第 1 列;表上明列 element 的欄位 / 按鈕 / Alert 有框也照 element;例:AgentPanel 對話區第一則是我方氣泡 —— 有底色、寬最多 85%,`../../components/AgentPanel/agent-panel.spec.md`「3. AgentConversation」)。出處:user 2026-11-14 在 A5 成品頁的留言 ①(貼在「標題列到第一則訊息,改之前」那張圖,逐字)「我覺得原本才是比較美觀的，且當初也是有特意把第一則訊息頂改成 16,主因為第一個元素是有完整的形狀邊界的，改成16之後其上左右才會在視覺上對稱，就像表格為第一個元素時上方也是 loose ，因為通常其左右也是 loose,其他密度也是依此類推吧？關於煮內容區的第一個元素與上方的距離，你看我說的是否有理」—— 「我覺得原本才是比較美觀的」是陳述;理由與「其他密度也是依此類推吧？」「你看我說的是否有理」是問句,AI 評估同意:跟本檔「region 子分類」表 bounded =「有視覺邊界:底色 / 邊框」、規則 2 表 bounded → `loose` 一致,兩種密度都是 `loose`(md 16 / lg 24)。這一段看的是第一個東西是不是**一塊有完整外框的內容**(卡片、表格、面板、訊息氣泡),是就照 bounded,不先用上面判斷 3 題把它判成 element 再查表(上方「總原則」「五條怎麼一起用」第 2 題拿不準時先判 region 再問邊界的順序,管的是一般的角色判斷);**控件與提示**(欄位 / 按鈕 / Alert,含一組輸入控件)雖然也有框,規則 2 表已明列為 element → `tight`,不算這一類 —— 留言 ① 照字面也會涵蓋有框的控件,這裡照表上既有的列把它們排除【AI 推導 2026-11-14】;決策卡的選項卡有框,但它們是一組輸入控件(RadioGroup / CheckboxGroup)= 上面括號裡「表上明列 element 的欄位 …… 有框也照 element」那一類 → `tight`(規則 2「適用範圍與量法三點」(2) 段末)。標頭底下是一串時,第一個東西是**整串**、不是第一筆 → ③ 第 3 條「一串」(一整塊看它跟容器四邊對稱,一串看縫不比上下寬)。2026-11-14 本段兩次更正(拿掉篩選群組框的例子、撤回「訊息一律 element」)的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
- Field 內 Textarea → 不獨立分類(Field 整體才是該層的 element)。**看得見框的控件的記號**(0.1.0-beta.160 BL-082 C2 / C3,2026-12-06)【AI 推導,工程落地】:欄位、按鈕是 element,有框也不算一整塊(上方 ③ 第 2 條),所以不寫 `data-layout-region`;③ 第 5 條要認它們,改由外框自己帶 class `framed-control` —— 欄位外框寫在 `../../components/Field/field-wrapper.tsx` `fieldDefaultChromeCompounds`(edit / readonly / disabled 三態,單行外框、複合輸入盒、Textarea 共用這一份;view 與表格格裡的 naked 不帶),按鈕寫在 `../../components/Button/button.tsx` `buttonVariants`(primary / secondary / tertiary;text / link 沒有框、不帶)。寫在畫框的那一組 class 裡 = 有框就有記號,不靠呼叫處記得掛;記號只是名字、沒有樣式,容器怎麼認住 `layoutSpace.css`。**撐滿剩下高度的欄位的記號**(0.1.0-beta.168 BL-775)【AI 推導,工程落地】:同一個理由(欄位是控件、不是 region)不寫 `data-layout-region`,改由 Field 的根在控件登記撐滿時自己帶 `data-field-fill`(`../../components/Field/field.tsx`;登記入口只有一個 —— 公開的 `useFieldFillHeight`,`../../components/Field/field-context.ts`),登記同時讓 Field 長高與帶記號,不會只做一半。三種情況一翻兩瞪眼:DS 的 Textarea `height="fill"` 在 `<Field>` 裡自己登記 → 底 `loose`(`<Field>` 外單獨用的沒有這個記號,照 ③ 判;同 `../../components/Field/field.spec.md`「產品自己寫的控件怎麼撐滿剩下的高度」);產品自己做的控件在 `<Field>` 裡呼叫 `useFieldFillHeight()` → 同一個結果(`../../components/Field/field.spec.md`「產品自己寫的控件怎麼撐滿剩下的高度」);沒登記的欄位(包括產品自己用 `grow` / `h-full` 撐高、沒呼叫的)→ 照一般欄位,整頁尺度的容器底 48。Field 以外自己撐滿的大區塊不在這一條,照 ③ 判。

### Region 數量 invariant(2026-04-30 codified)

**Container body(vertical stack)通常最多 1 個 region — 罕見會多**。理由:
- region 多為 `flex-1` 撐剩餘 → 兩個並存競爭 flex space
- Multi-functional-group 慣用 **list group 切分**(`item-anatomy.spec.md` group separator)或多個 element,不另增 region
- **Unbounded + bounded 並存違 scroll affordance**:unbounded 無邊界 vs 內部 scroll 必須 bounded chrome 讓 user 知道可捲

**多 region 慣用 horizontal layout**(left-right panes / grid columns,Sidebar + Main + InfoPanel)。Vertical 多 region 罕見場景 → 走規則 3 親疏判 + consumer compose。

---

## 親疏 3 級(替代 v1 簡單 block-adjacent)

判斷兩元素的 spacing 規則前,先確定它們屬哪一級:

| 級別 | 條件 | layout rule? |
|------|------|------------|
| **同範疇 / bundled component family** | 元件 spec 寫成 bundle 並定 inter-component spacing(FileUpload+FileList、Pagination 內部、Toolbar+ButtonGroup) | 元件 spec own,layout rule **跳過** |
| **跨範疇 + 直接 functional 交互 / 依賴** | search → filter list / toolbar → table / 標題(+ 說明)→ **那個位置只可能放的一個東西**(一張表 / 一張圖 / 一份清單 / 一個元件;規則 3「標題區 → 內容」第 2 題;產品畫面裡那個東西有框、外面沒有文字標籤 → 見規則 3「標題塊」(8))| 規則 3 = **tight** |
| **跨範疇 + parallel / independent** | form fields stack(parallel inputs)/ unrelated sections / 兩個獨立 functional groups / 標題(+ 說明)→ **會有好幾個的內容**(欄位 / 卡片 / 示範;同一種卡片直排成一串照 ③ 第 3 條;規則 3「標題區 → 內容」第 3 題:標題到第一個 = 東西之間,至少 loose)| 規則 3 = **loose** |

「**Bundled component family**」客觀判斷:**有沒有 spec 文件把這些 components 寫成 bundle 並定義它們之間 spacing**(不是「同種類 component instance 多個」)。

「**Functional 交互 / 依賴**」具體:操作後在畫面上有交互(value 驅動 display)/ labeling(替緊鄰的那一個東西命名:範例 ↔ 它的 ExampleCaption、圖例 ↔ 它的圖、標題(+ 說明)↔ 那個位置只可能放的那一個東西 —— 2026-11-11 起;2026-11-17 起看位置、不數現在幾塊,見規則 3「標題區 → 內容」第 2 題)/ context dependency。

---

## 6 條 Layout 規則

### 規則 1:水平 padding(3 patterns 並存)

| Pattern | padding 寫哪 | 適用場景 |
|---------|------------|---------|
| **A. 元件自帶**(`px-loose` on root) | 元件 root | 有視覺邊界(border / bg / shadow / chrome):Sidebar / SurfaceHeader / Card / Panel |
| **B. 父層管**(consumer 或 wrapper) | 父層 div | 純 layout primitive 無邊界:Table / DescriptionList / DataTable(naked structure)/ `Toolbar`|
| **C. Item 自帶**(每一列自帶左右內距,清單本身 0)| 每個 item | List with hover row,hover bg 需 flush 容器邊界:Command `gutter="surface"`(Cmd+K 這類浮層清單)/ SortableList / Calendar 日期導覽 / Sidebar nav —— 列吃 `--item-px`(預設 `--field-px` 12 = 裸選單,例 DropdownMenu),這幾個容器把它設成 `loose`(Sidebar 的列直接寫 `loose`);值與客製方式只住 `../../patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」 |

**左右內距由哪一層給，取決於哪一層要貼邊。** 讓內容對齊 `loose`，同一側只給一次。先看上表選擇元件、父層或每列。**內容要最大寬時**(表單、設定頁放在主區或右側面板等情境)，用 `WidthContainer` 置中，寬度公式和窄區塊的行為見 `../../components/WidthContainer/width-container.spec.md`「版面規則」。主區或右側面板原本由父層給左右內距時，改由 `WidthContainer` 給（BL-586，user 2026-12-16 採納甲 / A / 一，原話「表單內容確保符合我們一致的設計語言且不違背世界級的設計就照你建議」）。浮層中較窄的一頁若需限寬，`DialogBody`、`SheetBody` 或 `SurfaceBody` 已給左右內距，裡面的 `WidthContainer` 不再加一層（BL-630）。不在 FieldGroup 或外層 div 寫 `max-w-*`。

Pattern C 的視覺邏輯見 `overlay-surface.spec.md`「List-as-region in overlay body」的「3 條 invariant」(hover bg 0 gutter 貼邊 + content 由 item-px 推進)。

本規則(與規則 6)在 chrome 標頭底下由 `scripts/gates/browser/header-content-sides-invariant.mjs` 機械檢查:同一份盤點(規則 2 那支閘的 CASES),md / lg 量「容器內緣 → 內容外框」左右都 = loose;誰給內距從 DOM 判 —— 每一列自帶(pattern C,可互動列的清單)時另要求列本身貼齊容器(0)。

### 規則 2:頂部(Header → 第一個元素)

**這裡的 Header 指 chrome header**(ChromeHeader / SurfaceHeader / page header / app top bar,`header-canonical.spec.md`);內容區裡用 typography 打的小標題(`text-heading` 之類)不是 chrome header,它與下方被它標示的內容走規則 3「標題區 → 內容」。**頂部也由容器自己判**(2026-11-27,產品 canary 回報 H4;工程落地,值不變):會給上下內距的容器(`data-layout-body`,見規則 4「容器自己判」)看第一個佔版面的東西 —— 略過不佔版面的(sr-only / hidden / cmdk 的讀屏標籤),**最多穿過四層**沒有標記、也不是巢狀容器的包層(2026-11-29 BL-037 由兩層提高:Dialog 標頭內含分頁的 `TabsContent` + 產品的分頁根 + section 就是三層;層數只住產生器 `scripts/gates/static/gen-layout-space-edge-selectors.mjs`,CI 比對 css 與本句)【AI 推導】—— 是 `data-layout-region="unbounded"`(自帶上下內距的清單)→ 頂 0,`bounded`(有完整外框的表格 / 卡片)→ `loose`,其餘 → `tight`;實作只住 `layoutSpace.css`(與底部同一套判法)。所以清單放在 Dialog / Sheet / Popover 主體最前面時不再寫 `!pt-0`,清單外框標 `unbounded` 就好。**行為變更**:第一個本來就是 `unbounded` 的既有畫面(例:主體第一個就是 `SidebarGroup` / `CommandList`,而沒寫 `!pt-0`)頂部上移一個 `tight`。下方列號對照第 1 列(③ 第 2 條一整塊 → `loose`)的頂部 2026-12-04 起也由容器自判(BL-082;修前容器照舊給 `tight`、由 consumer 覆寫 —— 沒覆寫的既有畫面頂部下移一個 `loose − tight`)。【AI 推導 2026-11-27;頂 bounded 一格 2026-12-04】**沒有頁首的內容區本身就是 body**(2026-11-29,BL-073;user 逐字「他就只是把header拿掉本身也還是body吧？那為何不直接按著layout space設計原則就好？有很難推斷嗎？哪裡有矛盾呢？」(問句),交接資料夾 `notes/decisions/user-decisions-2026-11-29-evening.md` 第 2 節):它也宣告 `data-layout-body`、不寫上下的值,頂照本段 —— 第一個是一般元素(例:行事曆工具列的按鈕)→ `tight`。機械只守行事曆範例這一批:`scripts/gates/browser/calendar-month-invariant.mjs` V12P(沒有頁首時容器宣告 `data-layout-body`、內緣 → 第一個控件 = `tight`);全 DS 通用的「沒宣告卻自己寫上內距」判定已拿掉(2026-12-03,BL-093;沒有頁首的內容區多半是下游產品自己的版面,依據 user 2026-11-30 逐字「‘新加的檢查「沒有頁首的內容區自己寫了上內距」’加這個檢查是合理的？這個情境是下游產品的客製化的結果，有需要特別檢查這種情況？」(問句))。

**值照總原則 ③「貼邊的是什麼」**(標頭的底是一條邊;本規則不另列一份,2026-11-30 BL-082)。**列號對照**(其他檔與閘以「規則 2 表第 N 列」引用):

- 第 1 列 = ③ 第 2 條「一整塊」(bounded region:格子,或自己有完整外框的 table / card / panel)
- 第 2 列 = ③ 第 6 條「自帶上下內距的清單」(unbounded region:自帶 py 的 list / nav stack → 0)與 ③ 第 3 條「一串」(標頭這一側的說明見下)
- 第 3 列 = ③ 第 1 條預設(element:控件列、input / button / alert、文字)

**「一串同樣的條目」**(上方列號對照第 2 列的後半 = ③ 第 3 條,2026-11-14;2026-12-05 起值 = 預設、但不得比縫窄,判法只住 ③,本段只記標頭這一側與來由):跟規則 3「標題區 → 內容」第 3 題「標題到第一個 = 東西之間的距離」同一個方向,只是把標題換成容器的邊(2026-11-17 r12 決策頁第 1 題乙,AI 寫的句子「一串同樣的東西單獨放在一個貼著內容的面板裡時，四周等距 —— 就是篩選條件那樣（A72）」,user 回「都照你建議，你的理由合理」,出處見規則 3 那一段)。條目的定義住 ③ 第 3 條。例:只放卡片、卡與卡用 `loose` 的面板(③ 第 3 條:直排的卡片依情境選 `loose`)—— 標頭 → 第一張 = `loose`(縫比預設寬,上下跟著放寬),畫面不變【AI 推導 2026-11-17】。標頭底下是這樣一串時,第一個東西是**整串**、不是第一筆,第一筆有沒有框都不看(例:DataTable 巢狀篩選的第一個灰底群組框照這一列、不照 bounded,`../../components/DataTable/data-table.spec.md`「巢狀群組的間距」);跟在後面的「加一筆」那一排算一筆;底與頂同值(③ 第 3 條;一串不收尾,④)。距離量看得見的東西(同本段「適用範圍與量法三點」(2))。不算一串的清單住 ③ 第 4 條,照預設(所以 Dialog / Sheet 標頭 → 第一個欄位 = `tight` 12 / 16,不照韻律改成欄距:2026-11-17 user 回 AI 的問題,逐字「「對話框標頭到第一個欄位要不要也照這個韻律（12 改 16）。」不要」—— 對話紀錄 96d711a5-00d3-43ef-b37c-7309237e0e6c.jsonl:33692;這個排除本身是 AI 2026-11-14 推廣時加的,user 這次只對浮層表單這一格說「不要」);列貼列、看得見的列距不是版面間距的選單 / nav → 自帶內距的清單(③ 第 6 條;上傳管理面板的列也貼著,但看得見的列距 = `tight`、每筆帶取消 / 移除鈕,算一串 —— `../../components/FileItem/file-item.spec.md` 上傳管理面板那一段);對話訊息(兩種樣子交替)→ `../../components/AgentPanel/agent-panel.spec.md`「3. AgentConversation」。Calendar 的「+N」清單浮層列距 4(user 原話決定,`../../components/Calendar/calendar.spec.md`「列距 4」)= 元件規格定的縫,也是一串,上下照預設 `tight`、不比縫窄(2026-12-05 前寫成本段的例外;2026-12-06 前寫「不是版面間距 → 不算一串」,上下同值)。出處:2026-11-14 下午 user 在對話裡(逐字)「我認為篩選條件的部分反而第一個條件距離頂部距離應該對齊篩選條件與篩選條件之間的gap?我不確定是多少，你應該明白我的意思？因為這樣才會有韻律吧？才會覺得每個條件上下的空間都是對稱的？不管是巢狀和非巢狀都是類似的概念？但非巢狀你應該沒有改動到？所以應該是不變？」—— user 的視覺意見(句尾問號,在問 AI 是否同意),AI 評估同意;推廣成這一列(排序條件、上傳中的檔案現況已是如此,畫面不變)、範圍與「不算」清單是【AI 推導 2026-11-14】。機械:`scripts/gates/browser/data-table-filter-group-spacing-invariant.mjs` 的 K(篩選 / 排序面板每一段等長);上傳管理面板的列 ↔ 列沒有閘量。 本規則由 `scripts/gates/browser/header-first-gap-invariant.mjs` 機械檢查:全 DS 盤點出「chrome 標頭底下由範例自己給頂部內距」的每一處,從 DOM 判第一個東西的角色,md / lg 量「標頭底 → 第一個內容頂」比對上表。 **適用範圍與量法三點**((1)(2) 的結論是 AI 依本檔與下面點名的規格的既有句子推的,user 沒有逐字講過 ——(2) 段末引的 user 2026-11-11 原話只當旁證;(3) 依 user 2026-11-14 在 A5 成品頁的留言 ②):(1)【AI 推導 2026-11-13】上表管的是**標頭 → 標頭底下第一個內容**這一段:通常是 body 裡的第一個內容,由 body 的頂部內距給;consumer 放在 body 外、自帶左右內距的一列也算(例:`../../patterns/overlay-surface/overlay-surface.spec.md`「When list 上方有 search / banner」的 search 列,自帶 `pt-tight` = 上表 element 那一列的值)—— 這一段照上表,元件規格不另訂(規則 4 Note 對 Dialog / Sheet body 底部 48 的說法是「第 1 列的實作,不是元件特例」,頂部同理)。容器只有一個上內距、標頭底下第一個東西隨內容換的(例:AgentPanel 對話區,第一則可能是有底色的我方氣泡,也可能是沒有框的代理文字 —— `../../components/AgentPanel/agent-panel.spec.md`「3. AgentConversation」)→ 照有框的那一種給 `loose`,第一個是沒有框的東西時也是同一個值(容器不知道第一個是誰,只能給一個值)【AI 推導 2026-11-14】;閘以 `topException` 登記這一格。跟 body 並列、貼齊外殼的**結構分區**不是標頭底下的內容,不套上表:分區與分區直接相接(0),誰接誰看元件規格的 Anatomy。結構分區 = 元件規格的 Anatomy 明列為跟 Header / Body 同層的一格(例:Coachmark 的 Media 區;FileViewer 的 Viewport —— `../../components/FileViewer/file-viewer.spec.md`「Anatomy」分區決策的叫法,工具列底下那一格);consumer 自己把一塊內容貼齊外殼放在標頭下(例:滿版的有框表格)不會因此變成結構分區,仍照上表。(2)【AI 推導 2026-11-13】**標頭的分隔線被元件規格明文拿掉時**(例:AgentDecisionCard),標頭與內容之間沒有看得見的邊界,眼睛只看到一段距離 → 這一段只由一層給(同規則 4「同一段距離只由一層給」;但這裡給的那一層是標頭,不是那一句後半寫的「容器給內距」—— 標頭的下內距本來就在,body 再給一次就重複),現行做法是標頭自己的下內距給、body 頂部歸零;量法改成從「標頭內容的底」量到「第一個內容頂」= 上表的值 ——「標頭內容的底」= 標頭裡最低的那個內容的外框底(正常情況下 = 標頭外框底扣掉它自己的下內距);「內容」只算畫面上看得見的東西【AI 推導 2026-11-13】—— 有自己的字的元素、圖示 / 圖片、有看得見的框線 / 跟外層不同的底色 / 陰影的塊;外框看不見的包層(含框線與底色都透明的圖示按鈕)不算它自己的外框,往裡找看得見的東西;只有字、沒有框的元素取內容框的底(它自己的下內距是空白,不是內容);絕對定位的裝飾不算;量的時候指標移開(滑過時按鈕有底色,外框就看得見了);逐項判法住 `scripts/gates/browser/header-first-gap-invariant.mjs` 的頁面量具(決策卡那支閘用的是同一份);例:沒有小標的 AgentDecisionCard,× 鈕的外框是透明的、比題目那一行低 3.5 / 5.5px(標準 / 寬鬆密度),看不到、不算 —— 最低的內容是題目那一行,量到 12 / 16;把 × 的外框算進去會量成 8.5 / 10.5(這幾個數字是量到的現況)。帶分頁的標頭不算這一點:標頭自己不畫線、改由分頁列畫(`../../patterns/header-canonical/header-canonical.spec.md`「tabsSlot 連動」Rule W1),線還看得見,照一般情況量。這一點只講標頭這一側;footer 那一側照規則 3 段末「不適用」那句。決策卡的題目 → 第一張選項卡維持 `tight`,不套本檔「元件角色」那段 user 2026-11-14 留言 ① 的原則(第一個東西有完整外框 → `loose`)【AI 推導 2026-11-14】:選項卡雖然有框,整組是一組輸入控件(RadioGroup / CheckboxGroup)= 上表 element 那一列(input),也就是「元件角色」那段寫明「表上明列 element 的欄位 / 按鈕 / Alert 有框也照 element」的那一類 → `tight`。旁證(不是依據):標題列沒有分隔線,題目描述的就是它正下方那一組選項,跟 user 2026-11-11「…完完全全在描述下方的東西？若是的話，那就是親近吧？…」(節錄;全句見規則 3「標題區 → 內容」的「出處」)同一個方向;但那一條住規則 3「標題區 → 內容」,管的是內容區裡的小標題、不是 chrome 標頭(本規則開頭;規則 3 那一條的範圍說明),決策卡的標題列是 SurfaceHeader,所以只當旁證。(3)**內容在有框、高度撐滿的容器裡垂直置中時**(例:對話框 / 側板 / AI 面板 / FileViewer 舞台裡的空狀態 / 結果頁 —— `../../components/Empty/empty.spec.md`「垂直定位」有框 → 垂直置中;放不下時從頂開始、可捲動,同一列。**整頁**的 AppShell 主內容區沒有框,不在這一點:照同表「無框」那一列頂部對齊、上下 2 × `bottom`,user 2026-11-28 選研究頁的甲,出處住 empty.spec.md「整頁狀態」第 4 點;上方還有別的內容的空狀態(例:對話框裡邀請欄下面的清單清空)也不在這一點,同一列靠上 —— 它是主體最後一塊時,下面那一段只由 Empty 給、主體的底內距歸 0(規則 4「同一段距離只由一層給」),2026-12-09,出處住 empty.spec.md「垂直定位」判準),不套上表、也不套規則 4 的底:內容放在可用範圍正中(標頭底 → 內容頂 = 內容底 → 下一塊頂),容器上下不給「結論留白」—— 要給上下內距就兩邊給一樣的(例:DataTable 空狀態包層上下各 48,`../../components/Empty/empty.spec.md`「現有消費者」;AgentPanel 新對話空白頁包層上下都不給),左右照規則 1 = `loose`。出處:user 2026-11-14 在 A5 成品頁的留言 ②(貼在「新對話空白頁,改之前」那張圖,逐字)「這種 result 或是 empty 就不是撐滿高度的元素，且當初定位就是把它放在正中間，且一個這種容器空間內呈現狀態時，通常不會有其他元素，這種情況到底為何下面還要改成 bottom ，bottom 是創造一個空間用來表示內容已經結束了吧？但當內容區的元素很明顯的就表示該區只有這些元素，像是’撐滿容器’的 table ，或是此類’垂直置中’的狀態，到底為何還要下方有bottom?」—— 前半(結果 / 空狀態不是撐滿高度的元素、當初就定位在正中間、這種狀態通常不會有其他元素)是陳述,後半是問句,AI 評估同意:規則 4 的 `bottom` 是「結論留白」(內容從上往下排到底、表示結束了),垂直置中的狀態不是從上往下排的內容。機械:`scripts/gates/browser/header-first-gap-invariant.mjs` 的置中格(量上下兩段相等)、`scripts/gates/browser/header-content-sides-invariant.mjs` 的置中格不比底、左右照舊;`scripts/gates/browser/layout-body-edges-invariant.mjs` 把置中的格登記在例外檔 `structural`(不比底)。2026-11-14 更正前的寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

### 規則 3:元素間 gap(**只看親疏,role 無關**)

| 親疏 | gap |
|------|-----|
| **同範疇 / bundled** | 元件 spec own(跳此 rule)|
| **跨範疇 + functional 交互** | `tight` |
| **跨範疇 + parallel** | `loose` |

**標題區 → 內容**(2026-11-11 立;2026-11-17 改判法 —— 不再數「標題底下現在剛好有幾塊」;標題區 = 內容區裡的小標題 + 它的說明,不是 chrome header,chrome 標頭照規則 2):**照順序問三題**,前一題答得出來就照它;底下是一段文字 / 清單(段落)→ `tight`(不變)。
1. **先看這是哪一種版型**:同一種版型,每一頁同一個距離 —— 下面兩題問的是「這種版型的這個位置」,不是這一頁剛好放了幾個。例:表單精靈的每一步同一個距離,某一步剛好只有一個欄位、或是一份核對清單,也照整個精靈(TreeView 展示「步驟引導」6 步都是 `loose`,核對資料那一步是一份 DescriptionList;Steps 的步驟標題區 → 內容寫在 `steps.tsx`,本來就寫死 `loose`、不照塊數分支)。表單只剩一個欄位仍是表單【AI 推導 2026-11-17:這句不在 r12 頁上,頁上第 1 句只有「同一種版型（例如精靈的每一步），每一頁同一個距離。」;文件頁的數法沒有照它改 ——「FieldGroup + 說明」「只剩一個欄位的 FieldGroup」維持一塊(tight),理由見下方邊角表最後一列】。
2. **那個位置只可能放一個東西**(表格、撐滿剩餘空間的區域、單一元件、一份清單;一張圖【AI 推導 2026-11-17】)→ `tight`:底下沒有「之間」可言,標題就是那個東西的名字。例:DescriptionList 的區段標題(`../../components/DescriptionList/description-list.spec.md`「Section heading 模式」)、文件頁裡只放一張表的區段(產品畫面的表自己有框 → 8,見「標題塊」)。
3. **其他情況**(欄位、卡片、示範這類會有好幾個的)→ **標題到第一個 = 東西之間的距離,至少 `loose`**(那幾個彼此只隔 tight 時,標題到第一個仍是 `loose` —— 下一點 2026-11-12「多塊緊排」= 乙)。一串東西單獨放在一個貼著內容的面板裡時,上下 = 預設、但不得比縫窄(左右照規則 1 = `loose`)= ③ 第 3 條(A72,篩選條件那樣;來由見規則 2「一串同樣的條目」)。卡片:直排的卡片是一串,縫照 ③ 第 3 條(依情境用 `loose` 時,標題到第一張也是 `loose`);橫排成格子的卡片照 ③ 第 2 條;元件裡的一串小卡(例:rich 檔案卡之間 8,`../../patterns/element-anatomy/item-anatomy.spec.md`)→ 元件自己定;同一題的選項卡 → 見 r12 決策頁第 2 題(頁上原文「同一題的選項卡 → 見第 2 題」;那一題問的是決策卡的選項卡之間要不要拉開,user 2026-11-17 選甲 = 維持 8,`../../components/AgentPanel/agent-decision-card.spec.md`「選項卡」;別的元件的選項卡沒有被問過)。東西是**好幾個有自己標題的區塊**時,「之間」= 下方「組 ↔ 組」的 loose × 2:教學頁 = user 2026-10-27「Q2照你建議」②;設計規格頁 / Patterns 文件頁 = A42【AI 推導 2026-11-17】(寫法是 `ExampleStack`,不靠下方數法 —— 數法只會給 tight / loose);產品畫面【AI 推導,產品畫面目前 0 處,出現時再問 user】。Separator 展示「在 DescriptionList 區塊之間」那張卡:卡邊 → 第一段維持 `loose`、不是 loose × 2 —— 卡邊本身就是那條線,照 user 2026-11-06「隱形的分隔線…線的上下間距依然都是loose」的比喻(全文見下方「組 ↔ 組」),線 → 段 = `loose`【AI 推導 2026-11-17】。
- 出處:user 2026-11-11 逐字「我覺得主要取決於那個標題和說明是否是完完全全在描述下方的東西？若是的話，那就是親近吧？如果是描述下方的多個東西，那確實是用loose沒錯？應該是我上述說的這樣？？」;同日決策頁「說明頁:甲」= 文件頁(設計原則頁、展示頁、設計規格頁)也照這條。「至少 loose」的值 = user 2026-10-21 A4 甲逐字「我認為標題+說明 -> 內容之間的距離應該 loose，畢竟他是所有內容的標題而非內容第一個的小標，所以內容之間是 loose的話，那內容到‘標題＋說明’也是loose吧」—— 2026-10-27 那版把本表 labeling 寫成只有「說明級的字」,只描述一個東西的標題因此落到 loose,2026-11-11 補上。2026-11-11 那版把「是否完完全全在描述下方的東西」寫成「數標題底下現在有幾塊」(一塊 tight / 兩塊以上 loose);2026-11-17 A67 照它把 TreeView「步驟引導」後 3 步改成 `tight`、同日退回 —— user 在成品頁 r11 對該改動的留言(逐字,⏎ = 原文換行;留言時間 2026-11-17T00:51,對話紀錄 96d711a5-00d3-43ef-b37c-7309237e0e6c.jsonl:33296)「你確定這邊是永遠底下只會有一個內容？⏎⏎如果標題下的內容是 table 之類下方不會再放東西的或是那種最大高度就是撐滿容器剩餘空間的，確實永遠只會有一個內容⏎⏎但你改的這個範例感覺是一種表單的 pattern⏎其他步驟可能也有類似的 pattern,有些欄位多有些欄位少⏎，剛好這邊只有一個欄位，結果這邊的間距可能跟其他地方不一樣，那是否就沒韻律了？⏎⏎你仔細研究我上述所說是否合理，以及到底怎樣才是一氣呵成有完整配套的ssot原則，且符合我們一致的設計語言不會造成衝突」(陳述加問句)。上面三題是 AI 在 r12 決策頁(PR #172 第十二批)第 1 題寫的選項乙「看版型，不看數量」的三句;user 2026-11-17 回「都照你建議，你的理由合理」(對話紀錄同檔 :34266)= 第 1 題選乙。三題括號裡的例子與卡片的三種分法是頁上 AI 寫的,user 用這句採納;各題的「例:」、第 1 題的「表單只剩一個欄位仍是表單」、第 2 題的「一張圖」是 AI 補的,第 3 題的「上下等距(…左右照規則 1)」是 AI 把頁上的「四周等距」改窄(頁上那句跟規則 1 的左右 `loose` 不合,原文留在規則 2「一串同樣的條目」)【AI 推導 2026-11-17】。
- 2026-11-12 兩個決定,user 逐字「第四批成品的問題都照你建議，但清除全部的按鈕用TERTIARY」(第四批成品頁上標「建議」的選項):「原則頁」題 = 「甲：維持，三種頁面同一條規則」—— 設計原則頁、展示頁、設計規格頁同一條,原則頁不是例外;「多塊緊排」題 = 「乙：有兩塊以上就維持遠的距離」—— 標題底下有好幾個示範塊時,即使那幾塊彼此只隔 tight,標題 → 內容仍是 loose(頁上寫的結果:「照你原話的字面：描述多個東西 → 遠。標題跟整組內容明顯分開；兩種密度結果一致。」)= 上面第 3 題的「至少 loose」。
- **幾塊怎麼數 —— 文件頁的自動判斷工具,不是定義**【AI 推導,機械可判;實作只有一份 = `stories-helpers/examples/tutorial-page.tsx` `headingContentOf`】:文件頁(設計原則頁、展示頁、設計規格頁)的內容寫死在範例裡,現在放幾個就是會放幾個,所以用數的近似上面三題(一塊 ≈ 第 2 題 → tight;兩塊以上 ≈ 第 3 題 → loose);數出來跟三題的答案不同時以三題為準、改數法(2026-11-17 定案 FieldGroup 維持一塊,見邊角表最後一列;當天加了又撤回的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。產品畫面不用數法,照三題寫。**什麼時候數**【AI 推導 2026-11-15】:每次畫出來之後,以及數的時候會看的節點 —— 標題區之後的內容節點,加上下面第 1 步往「只負責排版的容器」裡看的那幾層的子節點 —— 任一個從看不到(寬或高為 0)變成寬高都大於 0、或反過來時,再數一次(`useHeadingContent`:觀察的節點 = 內容節點本身加上同檔 `descentWatched`,涵蓋數的時候會量到的節點,另外也觀察 display:none / 絕對定位的節點與 ExampleSection 的標題區本身 —— 多觀察只會多重判幾次、不影響判定;已知沒涵蓋到的一個邊:設計規格頁小標之後夾著一個 display:none 的小標時,觀察在它那裡停、數法不停【AI 推導 2026-11-15,讀程式得出、未量】)。內容在收起來 / display:none 的容器裡時量起來全是 0、會數成一塊,(修前兩版的漏洞 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)幾塊的數法:
  1. 只有一個節點:有視覺邊界(邊框 / 底色 / 陰影,同上方「元件角色」bounded),或它是一個元件 / 有自己語意的標籤(一個 Field、一組 Tabs、`<p>`、`<table>`、`<dl>`、`<label>` …)= 一塊 —— 元件裡面怎麼排是元件自己的事;只負責排版的容器(沒有自己語意的標籤,而且只帶 class / style / 主題與密度的範圍宣告 / FieldGroup 標記)→ 往裡看它的子節點,回到這一步。沒有框的 `<form>` 算一塊(它不是只負責排版的標籤),全庫 0 處;判法同邊角表最後一列(標題描述的是底下那一則示範 → 一塊)【AI 推導 2026-11-17】。看到底沒有子節點(一張圖、一個空容器)= 一塊。已知的邊【AI 推導 2026-11-14】:根節點只帶 class 的元件(例:Empty —— 根是只帶 class 的 `div`)也會被當成只負責排版的容器往裡看;現況結果剛好對(Empty 設計原則「✅ 具體情境 + 下一步動作」往裡看到圖示 / 標題 / 說明三個節點、最小距離 2 → 一塊)。元件的根若之後也只帶 class、而裡面恰好排成彼此 ≥ 12 的幾塊,會被數成兩塊以上;那時要讓元件的根帶自己的標記(`data-*`),不是在數法加例外。
  2. 有兩個以上節點,先扣掉說明文字(沒有邊界的 `<p>`:它在說明旁邊那一塊,自己不算一塊),看剩幾塊:
     - 剩兩塊以上,彼此至少隔一格版面間距(刻度最小的一格 = md 的 `tight`)→ 兩塊以上;隔得更近 = 元件的微距(一列按鈕、一排 chip)→ 合起來算一塊。量的是扣掉說明文字之後那幾塊彼此的距離,說明文字離它們多近不算 —— 例:FileViewer 設計規格「互動預覽」底下是有底色的控制面板、一顆按鈕(彼此隔 12)與按鈕下方 8 的一段尾註 `<p>` → 兩塊以上(2026-11-14 補明;之前程式量的是沒扣掉的那一串,這一頁因此被判成一塊)【AI 推導】。
     - 只剩一塊(一則示範 + 說明它的文字)→ 一塊。
     - 全是說明文字:段落之間隔 ≥ `loose` → 並列的好幾段 = 兩塊以上;比 `loose` 近 → 同一段話 = 一塊。
  - 「一格版面間距」的門檻是固定值、不跟密度走:門檻跟密度走的話,用固定 `gap-3` / `gap-4` 排的示範在 md 與 lg 會數出不同塊數(2026-11-12 全庫實量:2026-11-11 那版數法下,1346 個標題裡有 39 個用 lg 的距離會數成跟 md 不同;固定門檻下 0 個);值只寫在 `tutorial-page.tsx`,跟 `layoutSpace.css` 對不上由 R14 抓。
- **邊角怎麼判**(三題的答案;文件頁由上面的數法自動得出,不另訂例外):
  | 小標底下 | 判 | 依哪一題(數法哪一步)|
  |---|---|---|
  | 一張表(含外面只包一層捲動容器)/ 一張示意圖 / 一份 DescriptionList / 一個元件(一組 Tabs …)| 一塊 → tight | 第 2 題;數法第 1 步 |
  | 說明文字 + 一張圖 / 一則範例 + 說明它的文字(ExampleCaption / 一段 `<p>`)| 一塊 → tight | 第 2 題:說明屬於標題區(標題 ↔ 說明 = `--item-gap-label-desc-*`)或屬於它說的那一則,不是另一個東西;數法第 2 步:說明文字不算一塊 |
  | 一列按鈕 / 一排 chip / 一串清單列(彼此是元件的微距)| 一塊 → tight | 第 2 題(一個元件 / 一份清單);數法第 2 步:隔得比一格版面間距近 |
  | 示範一個 Field 的用法(標題 → 一個 Field,外面可以多包排版容器、旁邊可以有說明它的文字)/ 一張有框的 `<form>` 卡 | 一塊 → tight | 【AI 推導 2026-11-17】第 2 題:這種示範的位置只可能放一個東西(單一元件 / 一塊有框的內容),不是一張會增減欄位的表單;數法第 1 步(有說明時第 2 步)。例(現況都是 tight):Calendar / InlineEdit / Input / Slider 設計原則頁與 Field 展示頁的單一 Field、Field 設計原則「✅ 合法情況 — 產生 value 的 Button」(排版容器包一個 Field + 說明)、Field 展示「表單驗證」的「更新:專案設定」「建立:新專案」兩張有框 form 卡。(2026-11-17 撤回的舊數字 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段) |
  | 兩則以上範例(範例組之間 loose)/ 一個容器裡用 ≥ loose 隔開的好幾段(例:DatePicker 設計規格「FieldMode 一覽」底下的各模式一覽 + 註腳兩段;2026-11-17 前的舊例 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)| 兩塊以上 → loose | 第 3 題;數法第 2 步 |
  | 好幾則示範塊但彼此只隔 tight(規則內容寫 `paragraph={false}` 的那種)| 兩塊以上 → loose | 第 3 題的「至少 loose」;數法第 2 步;user 2026-11-12「多塊緊排」= 乙(2026-11-11 那版的判法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)|
  | 用固定 `gap-3` / `gap-4`(12 / 16px)排開的好幾塊 | 兩塊以上 → loose(md、lg 相同)| 第 3 題;數法第 2 步:門檻是固定值(兩種密度一致)|
  | FieldGroup 裡的好幾個欄位(底下只有它)| 兩塊以上 → loose | 第 3 題;數法第 1 步:FieldGroup 是排版群組不是一個元件,往裡看;欄位 ↔ 欄位 = parallel。**維持一塊(tight)**【AI 推導 2026-11-17】:「FieldGroup + 說明它的文字」(含外面多包一層排版容器)與「只剩一個欄位的 FieldGroup」現在照上面「一則範例 + 說明」「一個 Field」兩列數成一塊 → tight;照第 1 題裡 AI 補的「表單只剩一個欄位仍是表單」則該 loose —— 兩種讀法都說得通;定案照 user 2026-11-11 原話「我覺得主要取決於那個標題和說明是否是完完全全在描述下方的東西？若是的話，那就是親近吧？如果是描述下方的多個東西，那確實是用loose沒錯？應該是我上述說的這樣？？」(後半是同一條判準的另一邊;本 DS 把文件頁『一則示範』算一個東西,所以取前半;user 不同意可改【AI 推導 2026-11-18】)—— 文件頁這種示範,標題描述的就是底下那一則示範 → 親近(tight);產品畫面的表單不靠數法,照第 1 題(版型)。只出現在文件頁、不影響使用元件的人 → 依 `governance/memory/feedback_propose_discipline.md` Sub-rule 7「要你看」的範圍由 AI 定,不另問。已知前者 8 處、現況都是 tight:DescriptionList 設計原則「❌ 需要編輯 → 用 Field 系統,不是 DescriptionList」、FileUpload 設計原則「✅ 表單內 inline field — 用 FileUpload variant="button"」、Field 設計原則 6 則(使用指引 3、方向 2、「Field 是資料輸入容器」1);後者 0 處。 |
- 產品畫面:主區只有一塊內容時不在主區重複放標題與說明(SSOT 在 `../../components/AppShell/app-shell.spec.md`「主區只有一塊內容時」那段,含 user 原話);有區段標題的地方照上面三題寫(不用數法)。表單步驟(精靈)= 第 1 題的例子(併進第 1 題前的舊寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。浮層(Dialog / Sheet)標頭 → 第一個欄位不歸本段:chrome 標頭照規則 2 element = `tight`(user 2026-11-17「不要」,見規則 2「一串同樣的條目」那一段)。
- 機械:`scripts/gates/browser/section-gap-invariant.mjs` 的「標題區 → 內容」各列(四種標題區 —— 設計規格頁單獨的 H3、H3 + Desc、ExampleSection、TutorialRule —— × 一塊 / 兩塊以上,上面「幾塊怎麼數」每一條路至少一列 —— 往排版容器裡數那一條,只帶 class 的 grid 與 FieldGroup 各一列(2026-11-17 補 FieldGroup 那列);各量 md / lg 像素;`--selftest` 在頁面上把標記翻面必紅、數字正好是另一個 token;`heading-reveal` 四列量「什麼時候數」:先把整則藏起來請產品數一次、再顯示,距離要回到兩塊以上的 loose、過程中不得出現 ResizeObserver loop 錯誤,`--selftest` 把 ResizeObserver 換成空殼必紅;那四列真頁分不出產品是「下一格才寫」還是「在觀察者回呼裡直接寫」,另有夾具列(直接打包原始碼):兩列巢狀(外層區段裡放一個藏起來會翻面的內層區段)守「不得出現 loop」、兩列「排版容器裡的內容晚顯示」(ExampleSection / H3 → 只帶 class 的容器 → 第二塊從 display:none 顯示)守上面「什麼時候數」的觀察範圍、一列兩段式顯示(`heading-reveal-staged-es`:ExampleSection → 只帶 class 的容器 → 藏著的排版容器先顯示、數法這下才往它裡面數 → 它裡面的第二塊再顯示)守「重判之後觀察範圍跟著數法換路」;夾具藏起來 / 顯示那一刻的判定是產品自己做的,判錯 = 產品紅、不是儀器失效。`--selftest` 原始碼突變:回呼裡直接寫 → 巢狀兩列必因 loop 紅;拿掉重判 → 五列必產品紅;只觀察直屬節點 → 容器三列(含兩段式)必紅;拿掉重判後那一次重新觀察(開頁時的觀察保留)→ 剛好兩段式那一列紅、正好停在 tight);`scripts/gates/browser/doc-heading-inventory-invariant.mjs`(建置裡全部 story 的每一個標題區:兩種密度判定相同(本段「門檻是固定值」那一條)、頁面第一次畫出來時的判定 = 版面穩定後產品自己再判一次的【AI 推導】、判定 → 距離 = 本段的值、A4 標題區之後是好幾個上下疊且有自帶標題的區塊時「標題區底 → 第一塊」= 塊與塊之間、至少 loose(第 3 題;產品判成一塊的、段落模式的不在這一格;2026-11-17 起));`scripts/gates/static/tutorial-page-invariant.mjs` R14(共用元件仍由 `headingContentOf` 判、值只寫在共用元件)。

**標題塊(標題 + 它標示的有框內容)**(2026-11-27 立,H26;上面三題與本表一字不改,只補一個沒定義過的情境。範圍:產品畫面的內容區,不含 chrome 標頭 / 浮層標頭(規則 2);DS 文件頁先不改,照上面三題與數法):
- **什麼是一塊**:一個標題,加上它一對一標示的那個東西 —— 那個東西自己有框(表格、一組選項卡、有框的清單或面板)、外面沒有自己的文字標籤。中間可以夾這個東西自己的搜尋列或工具列。
- **塊裡面**(上下相鄰的兩列,看上面那一列):上面是字 → **8**(固定,不隨密度【AI 推導 2026-11-27:寬鬆密度下字到框約 13–15、框到框 16】;寫成 `gap-2` / `mt-2` / `mb-2`,同規則 5 的固定微距;**這個 8 不開名字**(不另做間距 token):依據 user 152 決策頁第 15 題條件核准,原話「你確定符合ds token的建立原則就照你建議」(交接資料夾 `notes/decisions/decide152-db/answers/latest.json` `q16`);判讀 = AI:`../token-system.spec.md`「第 0 題」三種情況都不是 —— (a) 它不是任何元件的值,規格也沒要求它跟規則 5 一起變(兩處理由不同:這裡是字的行框留白、規則 5 是同一組值的起迄);(b) 固定,不跟密度或明暗切換;(c) 產品寫的是既有的間距刻度 `gap-2` / `mt-2` / `mb-2`、不讀新名字,寫入檢查直接認得(下方「機械」));上面是有框的控件 → **`tight`**。
- **塊外面**:這一整塊 ↔ 旁邊的東西 = **`loose`**。旁邊是「群組」(標題底下好幾個各有標籤的欄位)時,照下方「組 ↔ 組」的 loose × 2【AI 推導 2026-11-27】。
- **為什麼是兩個數字**【AI 推導 2026-11-27】:字自己上下帶空白(14px 字、行高 21,行框底到字的基線約 5),8 + 5 ≈ 13,跟框到框的 12 看起來一樣遠 —— 兩個數字是同一個目視距離。標題貼著自己的內容、離上一塊遠(16 對 8),才看得出標題屬於誰。
- **哪一列算「字」**:標題字、ⓘ(`InfoTooltip`)、連結樣式的文字、無框的按鈕(畫出來是 `text`:寫了 `variant="text"`,或沒寫 variant 的 `iconOnly` 鈕 —— Button 自己就解析成 text;不撐高這一列;預設 xs)。看的是這一列畫出來的東西,不是寫法:標題與 ⓘ 再包一層不帶框的分組(例:左群「標題 + ⓘ」、右群無框鈕)仍是同一列字【AI 推導 2026-11-29,BL-036】。**哪一列算「有框的控件」**:搜尋列、工具列、放了有框或有底色按鈕的標題列。
- **預設尺寸**:標題右邊的無框按鈕 xs;表格上方的搜尋列 / 工具列 sm(在對話框主體裡也是,見 `../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Size canonical」);其他照各元件預設 md。標題底下是搜尋列時,標題列的按鈕放進搜尋列是建議、不是強制。
- **這些是預設**:沒列到的組合照上面推;有理由要不一樣,產品自己決定並在該行寫理由(`@layout-space-magic-ok:`)。同一種新情況出現三次以上才補成例子。DS 不為標題塊另做元件,要包由產品包。

  | 例子 | 距離 |
  |---|---|
  | 標題 → 表;標題 → 一組選項卡 | 8 |
  | 標題(右邊有無框小圖示鈕)→ 表 | 8 |
  | 標題(右邊有有框按鈕)→ 表 | `tight` |
  | 標題 → 搜尋列 → 表 | 8,再 `tight` |
  | 這種塊 ↔ 這種塊;這種塊 ↔ 一個欄位 | `loose` |
  | 這種塊 ↔ 表單的欄位群組 | loose × 2(組 ↔ 組) |
- 出處(user 原話逐字,記錄在交接資料夾 `notes/decisions/morning-151-answers.md`「H26」):「我覺得原本定義的東西在某些情境依然是適用的，只是排版方式就是很多種，目前我們遇到的是沒特別定義過的情境，我認為不是改原本的規格，而是把情境變得更包羅萬象吧」(原規則不改、補情境);「Ds不要包這個，這個真的要包也是消費者包」;字到內容 8 =「我自己是覺得就視覺上來說，文字到下方的內容 8px是可以接受的」(節錄,後半問加了按鈕之後怎麼定義);按鈕不撐高標題列 = 第四版 row 選「可以」;搜尋列 → 表 `tight` =「目前工具列到表格 tight的距離我覺得很合理視覺上也很好」(節錄,後半是問句);標題底下是搜尋列 = 選「方案一:一樣 8,按鈕放搜尋列」並留言「但應該不能強制按鈕放搜尋列吧？只能建議？」(節錄,問句);DS 文件頁 = 選「先不改」;「這些是預設」= model2 留言「…當消費者有合理的理由想要修正應該也要給予可以調整的空間吧？…」(節錄);有框按鈕的標題列 → `tight`、整段的寫法與粒度、預設尺寸三點(user 問「這樣是否合理」,AI 對過既有條文答合理)=「我覺得基本上可以照你建議去定義」(節錄,同一則後面問尺寸)「我覺得可以照你目前建議的定義⏎確保一氣呵成通盤解決各種情境且原則也是有脈絡言簡意賅且清楚有邏輯」。標【AI 推導】的句子是 AI 寫在定案頁、user 用這兩句採納的推論。
- 機械:寫入當下 `check_layout_space_magic_numbers.sh` 認得 8 的三種寫法(`src/tokens/utility-registry.json` `canonical_micro_geometry.title_block`:標題與緊接的有框內容同包一層 `flex flex-col gap-2`、標題上的 `mb-2`、有框內容上的 `mt-2`;標題列只認白名單 —— 一個標題,加上無框 / 連結樣式的按鈕(照 Button 自己的解析規則判:`dismiss` → text、寫了 variant 照寫的、沒寫 variant 時 `iconOnly` → text、其餘 = 預設 tertiary 有框;寫成運算式判不出 → 照擋)、ⓘ(`InfoTooltip`,或 Tooltip 包無框鈕)或連結,可以再有一層不帶框的 div / span 分組(只攤一層),標題列自己的 `gap-1` / `gap-2`(橫排 + 對齊)是列內微距,其他任何元素(段落、清單、輸入控件、Chip、有框按鈕…)都讓那一列不算字;有框內容只看元素本身(DataTable(`bordered={false}` 除外)、不貼邊的 Calendar(`flush` 除外)、搜尋列 / 工具列、自帶 border、每一張都帶框的選項卡群組;開關外框的參數寫成運算式 → 判不出,照擋),只是包著有框東西的容器不算;缺標題、標題列不在白名單、底下不是有框內容、`mb-2` 與 `mt-2` 疊用、數值不是 8,照擋);CI `scripts/gates/browser/section-gap-invariant.mjs` 的「標題塊」列(test-only 範例,量字列 → 有框內容 8、有框控件列 → `tight`、塊與塊 `loose`)。

**核心**:gap 只看親疏不看 role(原 v1「block-adjacent 一律 tight」過機械,違 Gestalt proximity)。 **「組 ↔ 組」(區塊 ↔ 區塊)另有一級(2026-10-14 先定在教學頁,2026-11-06 擴到產品畫面;後來加的範圍見本段後文)**:一塊內容本身已經用 loose / tight 排好 —— 教學頁的每則規則、每個段落;產品畫面裡分屬不同主題的一塊(例:FileViewer 資訊面板的「說明」欄位、「檔案資訊」標題 + 清單)—— 塊與塊之間要比塊內更開,才分得出標題屬於哪一塊。**區塊之間 = 一條分隔線的位置,上下各 loose**(合計 **loose × 2**:md 32 / lg 48);區塊感夠時不畫線,不夠時畫 `Separator`,間距不變。出處:教學頁的規則 ↔ 規則 = 段落 ↔ 段落 = user 2026-10-07「第一題照你建議」= 建議 ②;產品畫面 = user 2026-11-06 #18 原話「#18 可以照你建議，其實感覺就像是輸入框跟下方標題之間還有一條隱形的分隔線，然後線的上下間距依然都是loose的概念，然後可能有時候若區塊感不夠的話，這個分隔線就不會是隱形的，但間距都一如往常？」(「照你建議」= 決策頁乙:產品畫面的「區塊 ↔ 區塊」也用 loose 的兩倍;分隔線那段是 user 用自己的話確認理解,句尾問號是向 AI 確認,AI 回覆一致)。並列的元素(欄位 ↔ 欄位、卡片 ↔ 卡片)仍是本表 parallel = loose。這一級**不是公開 token**(值由 loose 推出),也**不借 `bottom`**(本表 `bottom` 列的結論留白)。閘 `scripts/gates/browser/section-gap-invariant.mjs`。教學頁的值與元件唯一住所 `stories-helpers/examples/tutorial-page.tsx`,規範 `ds-canonical/skills/story-writing/references/category-templates.md`「教學框的間距與標題」,閘 `scripts/gates/static/tutorial-page-invariant.mjs`。**Tokens / Patterns 文件頁的段落同屬這一級**(2026-10-20 user「你提的問題可以都照你建議」核准 T7 甲:各 token 頁原本段落之間只剩 loose,與段落內同一個量級,段落分不開;改由同一個 `TutorialPage` / `TutorialSection` 給 loose × 2,閘 R12)。**展示頁 / 設計規格頁「一則一個標題」的範例堆疊,範例 ↔ 範例也屬這一級**(2026-10-27 user 回「Q2照你建議」—— 採 AI 建議 ①:原本範例之間只有 loose,與標題 → 自己的內容同一個量級,看不出標題屬於哪一則)([來源](https://www.nngroup.com/articles/gestalt-proximity/))。**設計規格頁 / Patterns 文件頁的「段落標題 → 底下第一個有標題的區段」也屬這一級**(2026-11-17【AI 推導】:同一個理由推出 —— 不是 user 對這一題逐字同意;教學頁那一格是 Q2 ②;落地 3 處:AppShell 設計規格「兩種布局模式對照圖」、Item Anatomy「對齊容器」「閱讀模式比較」;2026-11-17 重拍前確認再補 36 處 —— 15 支設計規格頁「ExampleSection 直接包一層 `flex-col gap-8` / `gap-10`、裡面是好幾個有小標的區塊」,標題 → 第一塊 16、塊與塊之間 32 / 40,改成 `ExampleStack`;寫法住 `tutorial-page.tsx` 檔頭)。**表單欄位 → 跟在後面的表單按鈕列(送出 / 儲存 / 取消 / 下一步)也屬這一級**(2026-11-10;修前寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段):欄位與欄位之間是並列 = loose,按鈕列是整張表單的動作、不是再多一個欄位,所以離最後一個欄位要比欄位之間更開。出處:user 2026-11-10 PR #172 決策頁留言,指 Field 展示「表單驗證」的送出鈕,逐字「我現在覺得這個按鈕距離上方雖然按照之前訂的規則是loose token，但我總覺得看起來好像有點太近，感覺應該也是要跟 file viewer 那個說明跟檔案資訊區塊之間假裝之間有一條隱形的分隔線，所以實際是距離兩倍loose」;世界級同樣讓按鈕列比欄位間距大 —— Atlassian `@atlaskit/form@18.3.2` 表單按鈕列 `margin-block-start:var(--ds-space-300,24px)`([來源](https://cdn.jsdelivr.net/npm/@atlaskit/form@18.3.2/dist/es2019/form-footer.compiled.css))對欄位 `margin-block-start:var(--ds-space-100,8px)`([來源](https://cdn.jsdelivr.net/npm/@atlaskit/form@18.3.2/dist/es2019/field.compiled.css));Carbon 表單 Form items margin-bottom 32 / Buttons margin-top 48([來源](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/components/form/style.mdx))。**不適用**:浮層 chrome 的 footer(SurfaceFooter / DialogFooter / SheetFooter —— 按鈕在 footer 帶裡,上方是 body 的規則 4 收尾 + footer 自己的 chrome 內距)、單一欄位旁的行內按鈕、toolbar。閘:`scripts/gates/browser/section-gap-invariant.mjs` 的表單各列、`scripts/gates/browser/steps-content-follows-current-invariant.mjs` (5)。

世界級對齊:Material 3 / Polaris / Apple HIG / Atlassian 都按「relationship not type」決定 spacing。 <!-- @benchmark-unverified -->

### 規則 4:底部 — 拆兩個 distinct 概念

**核心**:**「內容 → 按鈕」(規則 3;表單欄位 → 跟在後面的表單按鈕列 = 規則 3「組 ↔ 組」loose × 2)跟「最後一個東西 → 容器底邊」(本表)是兩個不同 spacing 概念**,不可混為一談;容器底邊這一段跟規則 2 的頂部一樣,同一段距離只由一層給:容器給內距,元件不再加外距去推容器。

**容器自己判,不由寫的人挑值**【AI 推導 2026-11-17,工程落地;值與定義不變】:會給上下內距的容器宣告 `data-layout-body="fill"`(擋住頁面或撐滿 = 下方列號對照第 1 列那種容器)或 `"hug"`(不擋頁面、貼內容 = 第 4 列那種;同層後面接 footer 時一般元素照第 1 列,2026-11-27),元件根部宣告自己的邊緣 `data-layout-region="bounded"`(一整塊:格子,或有完整外框的表格 / 卡片 / 面板)、`"unbounded"`(無框、清單自帶上下內距)或 `"control-row"`(控件列:有框區塊自己的工具列 / 分頁列,總原則 ③ 第 1 條;是最後一塊 → `tight`、不收尾,下方列號對照第 1 列)。**`control-row` 的命名**【AI 推導;2026-12-11 BL-090 補依據】:沒有找到兩家世界級逐字用過這個值(命名三重 test 第 (2) 題不足),依據是 DS 內部詞 —— 就是 ③ 第 1 條「控件列」的直譯:`control` = 控件(同 `framed-control` 記號、Layout Family 4「Field control」的字),`row` = 列;DS 內沒有同字不同義(第 (3) 題)。撐滿剩下高度的欄位由 Field 根自己帶 `data-field-fill`(不是邊緣標記,理由與三種情況見「元件角色」最後一段;BL-775)。容器看最後一個佔版面的子孫,自己給 ③ / ④ 的值 —— 實作只住 `layoutSpace.css`(`@layer base`,consumer 的 `pt-*` / `pb-*` / `!pb-0` 一律蓋得過),元件與範例不再自己挑底距的值;自帶內距清單把 body 歸 0 的 `!pb-0` 已無(Dialog 展示三則 2026-11-27、Popover 篩選浮層 `stories-helpers/scene/status-filter-popover.tsx` 2026-11-29 起改由容器自判);目前仍手寫的只有:整頁示範把表格外距當底的 `mb-[var(--layout-space-loose)]`(app-shell.stories.tsx:185、agent-panel.stories.tsx#TaskListView、data-table.stories.tsx#WithBulkActions / #RoadmapAllInOne / #RoadmapPerfBudget;是外距、不是容器內距)、示範面板分頁內容的 `pb-[var(--layout-space-tight)]`(header-canonical.stories.tsx:179 / :186 / :194 / :253;右側面板分頁範例的附件清單 app-shell.stories.tsx:368 同理 —— 撐滿的容器最後是一串條目,容器認不出一串,底照 ③ 第 3 條手寫,2026-12-11 BL-427)、Steps 步與步之間(steps.tsx:465,不是容器底)、AgentPanel 規格例外(agent-panel.tsx:1112)。貼內容的小容器最後是看得見框的欄位 / 按鈕 → 底 `loose`、沒有標頭時第一個是這種控件 → 頂 `loose`,這兩格 0.1.0-beta.160 起也由容器自判(BL-082 C2 / C3;修前容器照舊給 `tight`、要寫的人覆寫;見下方「2026-11-27 改版」的「容器自判」)。邊緣標記只描述元件的**邊緣**,不是元件級固定分類(本檔「元件角色」:角色由該層判 —— 容器只問「最後一個東西的下緣是一條框、一串自帶內距的清單,還是一般元素」)。DS 已宣告的容器:`DialogBody` / `SheetBody`(fill)、`SurfaceBody` / `PopoverBody`(hug)、FileViewer 資訊面板(fill);已宣告的邊緣:DataTable 外框(bounded)、DataTable 分頁列(control-row,2026-11-29 BL-081)、看板格子(bounded,`../../components/AppShell/_board-view.tsx` 泳道那一層;主區沒有宣告容器,只給閘認,2026-12-05)、CommandList / SidebarGroup / DataTable 欄位顯示面板的清單(unbounded;後者 2026-11-27 補,後面接 footer 那一列上線後才需要)、Calendar 格子區(不貼邊有框 bounded;貼邊沒有框、格子自帶內距 unbounded,2026-11-29【AI 推導】,`../../components/Calendar/calendar.spec.md`「外殼」)。起因(2026-11-17 Dialog「大檔位:對話框裡放表格」底部寫死 48)與 user 同日原話 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。頂部(規則 2)2026-11-27 起也由容器自己判(第一個是 unbounded → 0、bounded → loose(2026-12-04 BL-082;修前那一格照舊 tight、由 consumer 覆寫)、其餘 tight;同一套判法、最多穿過四層包層,見規則 2 開頭)。

**值照總原則 ③「貼邊的是什麼」+ ④「收尾」**(容器的底是一條邊;本規則不另列一份,2026-11-30 BL-082)。**列號對照**(本檔下文、其他檔與閘以「規則 4 第 N 列」引用):

- 第 1 列(**結論留白**)= ④ 收尾 —— 讀得完的內容最後是一般元素、容器是整頁尺度或後面接 footer → `bottom`(控件列不收尾:後面接 footer = user 2026-11-29 定甲,整頁尺度沒有 footer = 2026-11-29 晚不開例外,出處與寫法住 `../../components/DataTable/data-table.spec.md`「分頁列(bar)規則」)
- 第 2 列(**Spatial 邊界**)= ③ 第 2 條「一整塊」(bounded region → 容器底)
- 第 3 列(**Spatial 邊界**)= ③ 第 6 條「自帶上下內距的清單」(unbounded region → 容器底)
- 第 4 列(**Spatial 邊界,上下對稱**)= ③ 第 1 條預設與第 5 條(貼內容的小容器後面沒有 footer、內容直接碰到它自己的框:看得見框的欄位 / 按鈕 `loose`,其餘與頂部同值;一串照 ③ 第 3 條,最後是「加一筆」那一排的有框按鈕也算一筆、不照第 5 條的 `loose`)

**2026-11-27 改版(列號對照第 1、4 列;出處逐字,2026-11-27 留白草案頁的留言與之後幾輪對話)**:修前表頭寫「後面有沒有 footer 都一樣」、第 4 列一律「與頂部同值」。(1)**後面接 footer → `bottom`**(T6 乙):user 在留白草案頁 T6「乙 bottom 48」圖留言「我覺得是乙」,第 3 輪再說(逐字節錄)「我就問按照我們新的定義，目前T6這種body的內容在哪裡會是 loose?如果都沒有的話，那不就表示其不會因為容器而有不同的底部邊距嗎？…t6這種我覺得就是bottom token」(前兩句問句)。(2)**看得見框的欄位 / 按鈕 → `loose`**(T4 甲):user 在「甲 loose」圖留言「我覺得至少是loose以上」;同一題括號裡的上半(**沒有標頭、第一個是看得見框的欄位 / 按鈕 → 頂也 `loose`**,有標頭時照規則 2 仍 `tight`)是 AI 照同一個道理補進題目的,user 選甲。(3)**沒有 footer 的對話框維持 48**(T7 甲):user 留言「我覺得也是甲，但通常不會垂直 field 和水平 field 混用吧？」(後半問句,欄位方向的建議見 `../../components/Field/field-group.spec.md`)。把三題合成上表兩列的寫法(「一般元素 → 48,只有直接碰到小容器自己的框時 = 邊距」)是 AI 統整【AI 推導 2026-11-27】。**例外不動**(user 原話):Coachmark「「Coachmark 導覽提示」這個不要動，目前它的設計就是特化過也確認過的」(`../../components/Coachmark/coachmark.spec.md`;主體包在捲動區裡、footer 在捲動區外,維持 12);AI 面板決策卡「AI 面板的決策卡不要給我動，那就是已經定義好確認版型的東西了」(節錄,`../../components/AgentPanel/agent-decision-card.spec.md`);「+N」清單與自帶內距的清單(欄位顯示面板 = 0)本來就不在一般元素那兩列。**容器自判**:後面接 footer 只認主體與 footer 同層(`[data-layout-body="hug"]` 之後同層有 `SurfaceFooter`);看得見框的欄位 / 按鈕那一格(頂、底)2026-11-27 起先由 consumer 覆寫(當時沒有記號認得出「看得見框的控件」,容器照舊給 `tight`),0.1.0-beta.160 起由容器自判(BL-082 C2 / C3,2026-12-06):外框的 cva 帶記號 class `framed-control`(「元件角色」最後一段),`layoutSpace.css` 的 bottom- / top-framed-control 兩段認它 —— 底:主體之後同層沒有 `SurfaceFooter`;頂:主體、它的父、祖父前面沒有 chrome 標頭(容器是那一層第一個佔版面的子元素才往上一層看);「加一筆」那一排不穿過(③ 第 3 條算一串的一筆)。上方規則 2「有框的表格 / 卡片在最前面」那一格同一個做法,2026-12-04 BL-082 C1 起容器自判。DS 範例在改前改後畫面上的值 0 處改變(全 DS 0 處碰到這兩格,2026-11-27 起閘從 DOM 直接量;2026-12-06 起閘也認記號,而且記號要真的看得見框,`scripts/gates/browser/layout-body-edges-invariant.mjs` 檔頭 T4)【AI 推導 2026-11-27 / 2026-12-06,工程落地】。受影響的現有畫面(2026-11-27 實量,2026-11-28 更正):OverlaySurface「三段式結構」「內文捲動」(文字 / 勾選列 + footer)底 12(寬鬆密度 16)→ 48;Popover 展示的狀態篩選(自帶內距的清單 + consumer `!pb-0`)維持 0。2026-11-27 列在這裡的另外三則 —— Popover 設計規格「元件總覽」「元件檢閱器」的「依類型篩選」、設計原則「進階篩選」「欄位顯示」—— 是手寫勾選群組被當成一般元素(浮層的主體是一份可選清單,照 `../../patterns/overlay-surface/overlay-surface.spec.md`「預設:浮層的 body 是一份可選清單 → 走選單列」應是清單;「進階篩選」是 DS 進階篩選面板),2026-11-28 改用 DS 元件:「進階篩選」頂 / 底 12 / 12(一串同樣的條目,= 改前的值)、「欄位顯示」(Popover 版與 Dialog 版)與「依類型篩選」主體 0 / 0,清單外層自帶上下 8(`../../patterns/overlay-surface/overlay-surface.spec.md`「List-as-region」),畫面上是 8 / 8。 **Note**:Dialog / Sheet body 最後是一般元素時的 48 是第 1 列的實作,**不是元件特例** —— 它們是「擋住頁面」的容器(`data-layout-body="fill"`),最後換成有框的表格就給 `loose`、換成自帶內距的清單就給 0,由 `layoutSpace.css` 同一組規則給(2026-11-17 前的寫死做法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。表格 → 「**底部 chrome band**」(Alert / BulkActionBar / Status bar)= 第 2 列的 `loose`,band 裡有沒有 action 都一樣。**第 1 / 4 列怎麼分**:看容器自己,不列名單 —— 會不會擋住頁面(modal)、高度由視窗 / 版面欄決定(撐滿)還是由內容決定。這兩個條件是 DS 給 / 不給 48 時原本就寫下的理由:`../../patterns/overlay-surface/overlay-surface.spec.md` 2026-11-17 前(2108fdc8)第 85 行原文『`pb-bottom` 保留 Dialog / Sheet「大容器底部多一拍」的 canonical』—— 同日改寫成不寫值,同一段現在在「Body overflow canonical」上下內距條『Dialog / Sheet 擋住頁面 = `fill`(「大容器底部多一拍」= 規則 4 第 1 列)』;Popover 不給是因為同檔「Popover 例外」『Popover 無 viewport-fill、內容預期短』。2026-11-27 起另有一條不看容器的:後面接 footer 的一般元素照第 1 列給 48(上表第 1 列、上方「2026-11-27 改版」(1)),所以 Popover 這類不擋頁面的容器,最後是一般元素、後面又接 footer 時也是 48。出處:user 2026-10-28 看過 AppShell 右欄 IssueDetail、右欄訂單詳情、整頁 Main、Insights 頁、FileViewer 資訊面板依此改成 48 的前後圖,回「這個沒問題」(逐字節錄:原句先貼回 AI 的題目「“還沒回答的 Q1：依規則會從現況改成 48 的 5 處，…FileViewer 資訊面板。”」(中間省略)再接這五個字;原始對話 2026-10-28T00:27:17Z);同日對頁面卡片(不擋頁面、貼內容 → 四邊 16)回「頁面上的卡片照你建議」(逐字節錄:同一則後面另問 Dialog;原始對話 2026-10-28T00:10:46Z)。**【出處更正 2026-11-27,R87】**上面兩則原話講的是五處頁面與面板、頁面卡片,**不含對話框**;「同一則後面另問 Dialog」問了什麼、user 怎麼答,查無 —— 所以 2026-11-27 前「Dialog / Sheet 主體最後是一般元素 = 48」這一格查不到 user 定過的紀錄(= AI 推導,本句修前把它寫成同一則原話的範圍)。2026-11-27 user 對 T7(沒有 footer、高度貼內容的對話框)選甲「維持 48」(原話見上表後「2026-11-27 改版」(3)),此後對話框這一格才有 user 決定;Sheet 那一格仍查無 user 原話。第 2 列(bounded region → 容器底 = `loose`,例:撐滿容器的有框表格)不給 48:user 2026-11-14 在 A5 成品頁的留言 ②(全文見規則 2「適用範圍與量法三點」(3))問「bottom 是創造一個空間用來表示內容已經結束了吧？但當內容區的元素很明顯的就表示該區只有這些元素，像是’撐滿容器’的 table ，或是此類’垂直置中’的狀態，到底為何還要下方有bottom?」(問句,AI 評估同意)—— 這一列的值本來就是 `loose`(上表概念欄寫的是「Spatial 邊界」,不是第 1 列的「結論留白」),不改。

**沒寫到的三種容器**(高度寫死、被 min-height 撐住、被 max-height 卡住而在捲動;上表與 Note 沒逐字寫)【AI 推導,2026-11-11 列在第三批審查頁「直接做」】:照 Note 自己寫下的理由判,不另立一列 —— Note 原句「**第 1 / 4 列怎麼分**:看容器自己,不列名單 —— 會不會擋住頁面(modal)、高度由視窗 / 版面欄決定(撐滿)還是由內容決定。」,以及「Popover 不給是因為『Popover 無 viewport-fill、內容預期短』」。48 的結論留白看容器時只給「會擋住頁面」或「高度由視窗 / 版面欄給」的容器(另有不看容器的一條:後面接 footer 的一般元素 = 48,上表第 1 列、2026-11-27);這三種的高度是元件自己寫的固定值或上下限,不是視窗 / 版面欄給的 → **不擋頁面時照 Popover 那一邊判**:後面接 footer 的一般元素 = 第 1 列 48(例:OverlaySurface「內文捲動」被上限卡住在捲、主體後面接 footer,主體底 48);沒有 footer、直接碰到小容器自己的框 = 第 4 列(看得見框的欄位 / 按鈕 `loose`,其餘與頂部同值)。(2026-11-28 更正前的舊句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。)**擋住頁面(modal)時照第 1 列**(Dialog / Sheet body 本來就是撐滿或在捲,仍 48);高度寫死成視窗高 = 視窗給的高,仍算撐滿。2026-11-11 盤點:chrome 標頭底下登記的處所都沒有這三種(閘量到的容器種類全是撐滿或貼內容)。

本規則由 `scripts/gates/browser/layout-body-edges-invariant.mjs` 機械檢查(2026-11-17 起;CI job `verify-browser-layout-edges`):**建置裡全部 story 逐則開、不靠清單**;開頁就看得到的容器直接量,另外點開再量三種會打開東西的入口 —— story 根節點裡每個 `aria-haspopup="dialog"` 的觸發點(點了沒開 role=dialog 又沒登記 = 儀器失效)、每個一般按鈕(button / role=button,同一則裡字一樣的只點第一個;hover 才顯示的也點)、每個 `aria-haspopup="menu"` 選單裡的每個項目(子選單不展開),點了出現新的 role=dialog 或新容器就量。**量不到的範圍(照實寫)**:滑過才打開的浮層(HoverCard / Tooltip)、右鍵選單、子選單、收起來的分頁 / 摺疊區裡(DOM 不在)的入口、浮層裡再點開的第二層、連結(`a[href]`)與非按鈕元素(整列可點的 `tr` / `div`)打開的浮層、`aria-haspopup="menu"` 觸發點本身左鍵打開的東西;同一則裡打開的東西容器長得一樣(宣告與最後一個子元素相同)只量第一個;容器 = 所有 `data-layout-body`、DS 的 body(SurfaceBody / DialogBody / SheetBody / 對話區)與 chrome 標頭的下一塊;最後一個東西的角色(邊緣標記優先,閘另驗標記與 DOM 一致)與容器種類(擋住頁面 / 撐滿 / 貼著內容 / 被上限卡住 / 高度寫死或被撐住)都從 DOM 判,md / lg 量「最後一個內容 → 容器底(捲動終點)」比對上表與上一段;容器宣告的種類與量到的不符也紅。例外只住 `scripts/data/layout-body-edges-exceptions.json`(只准變少;新例外要帶 user 原話)。`scripts/gates/browser/header-content-sides-invariant.mjs` 量登記的 28 處左右與底(清單制,保留到新閘綠兩輪)。【AI 推導,閘的量法、不是本表的另一種定義】第 4 列「與頂部同值」量成同一處量到的頂(上下對稱;頂本身對不對由 `scripts/gates/browser/header-first-gap-invariant.mjs` 依規則 2 判);標頭的分隔線被元件規格拿掉、容器之後沒有別的一塊時,頂照規則 2「適用範圍與量法三點」(2)從標頭內容的底量(例:`../../components/Calendar/calendar.spec.md`「「+N」清單浮層」),後面還有一塊也拿掉線的(例:決策卡的 footer)上下都量到那一塊的外框【AI 推導 2026-11-26】。2026-11-11 前三種沒寫到的容器閘一律判「待規格」不套任一列。

### 規則 5:橫排 Input Gap(固定不隨 density)

橫排並列的 input fields **固定 gap,不走 layout-space token**(其中的 8 不另開名字,判讀同規則 3「標題塊」那一句,user 152 決策頁第 15 題條件核准):

| 關聯性 | Gap | 範例 |
|---|---|---|
| 緊密相關(同一組值的起迄)| `gap-2`(8) | Sleep start ↔ Sleep end |
| 非緊密(不同組值並列)| `gap-4`(16) | Sleep 時段 ↔ Work 時段(互不相干、各有標籤的欄位各占一半 → `../../components/Columns/columns.spec.md`)|

**為什麼固定**:這是 field 級 micro-spacing,跟容器級 macro-spacing 是不同維度。Field gap 由**內容語意**決定(緊密 vs 獨立),不由 density 決定。

### 規則 6:Chrome 水平左右 padding(規則 1 specialization)

**所有 chrome 表面**(SurfaceHeader / SurfaceFooter / SurfaceBody / Sidebar header / FileViewer toolbar+filmstrip+InfoPanel header / app top bar / page header)**水平左右** padding 統一 `px-[var(--layout-space-loose)]`(md=16 / lg=24,density-aware)。

**為何 loose 而非 tight**:Chrome 是 surface 視覺邊界 + 內容呼吸區;`tight` 足夠 inline list item,chrome 需更穩定 anchor 讓 title / dismiss / actions 不貼邊。

**M8 8 家世界級對照**(default density 共識 16px):Material 3 Top App Bar 16dp / Carbon UI Shell 16px / Polaris Page Header 16px / Atlassian Page Header 16px / Apple HIG macOS Toolbar 16-20pt / Linear / Notion / GitHub Primer / Figma 全 16px。 <!-- @benchmark-unverified -->

**禁止**:硬寫 `px-4` / 自創值(`px-5`)/ 用 tight 當 chrome inline / 同 surface header/body/footer inline padding 不一致(三層左邊界必對齊)。

**RTL**:DS 只支援由左到右(`packages/design-system/README.md` 相容矩陣)。

---

## 該用 token(縮放)vs 刻意固定(magic number 合法)的邊界(2026-07-01 codify)

**核心**:layout-space token(density-scaling)只管 **macro 結構間距**;**不是所有 px 都該 token 化**。硬把刻意固定值 token 化 = over-tokenize(反 pattern,跟「硬寫該縮放的 gap」同樣是 bug 的反面)。

| 該用 layout-space token(density-scaling) | 刻意固定值 OK(magic number 合法) |
|---|---|
| 並列獨立 **卡片 / 表單欄位** 之間(規則 3 parallel = loose;同一種卡片直排成一串照 ③ 第 3 條)、**區塊 ↔ 區塊**與**表單欄位 → 表單按鈕列**(規則 3「組 ↔ 組」= loose × 2)| **同質 list 的列間距**(一串同類 rows,**且有規格定了列距**,規則 3「同範疇 spec-own」;判準見上方「親疏 3 級」的 Bundled component family 客觀判斷)|
| **Header → 內容**(規則 2 / ③:一般元素 tight、有完整外框 loose、自帶內距的清單 0)| **micro / icon / 控件內部** 間距(gap-1/2、icon padding)|
| **Chrome 水平內距**(規則 6 = loose)| **為視覺平衡 / 對稱 刻意調的值**(設計裁量)|
| **body 收尾**(規則 4,容器依最後一個東西自判:element 48 / bounded loose / unbounded 0)| **元件自身刻意固定**(元件內部不對外的微幾何)|

> 表單欄位之間不是刻意固定值(FieldGroup 消費 `--layout-space-loose`,`../../components/Field/field-group.spec.md`);2026-09-12 撤除右欄舊例子的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

**判準一句話**:是「並列/區塊/chrome/header→content/content→action 的 macro 結構間距、規則說該縮放」→ 用 token;是「list 列間距 / micro / 刻意固定 / 元件內部決定」→ magic number 合法,**不要 token 化**。

**機械強制**:`check_layout_space_magic_numbers.sh` 只自動放行 `utility-registry.json#/spacing/canonical_micro_geometry` 能用 JSX 結構證據證明的子集(只看帶這個間距的元素自己:開標籤、直屬子元素、子樹、祖先鏈;不看往下 / 往上幾行、不借同一行別的元素,屬性多長、開標籤拆幾行都一樣;2026-12-01 起):inline item/control、semantic homogeneous list/list row、`role="toolbar"` control cluster、一排 Tag(`tag_row`,`../../components/Tag/tag.spec.md`「圓角與間距」)、一行字與它自己的圖示 / 色點(`inline_label`,`../../patterns/element-anatomy/item-anatomy.spec.md`「消費元件預設」prefix ↔ content)、一排 Button(`button-row`,`../../patterns/action-bar/action-bar.spec.md` 第五節)、直排骨架(`skeleton-lines`)、以及規則 5 橫排 fields(`gap-2` / `gap-4` 同一個判法:帶這個間距的元素本身是 `fieldset` 或 `role="group"`、橫排 `flex`(`flex-wrap` 也算、`flex-col` 不算),直屬子元素裡至少兩個是欄位或包著欄位,群組關掉以後才出現的欄位不算);「總原則:一段話 + 五條」③ 第 3 條的「一串」(2026-12-06,BL-278):縫的預設 8 寫 `gap-2` —— 帶間距的元素本身直排(`flex flex-col`)、直屬子元素全是同一個 `.map(` 的回傳(最後可多一排「加一筆」,或外面一層只包 [一串, 加一筆那排]),每一筆拿得出「有框或帶移除鈕」的證據;單獨是貼著內容的面板主內容時不放行(那時縫是 `tight`);每一筆自己那一列的列內 `gap-1` / `gap-2` 同清單的一列。結構證據的清單住 `utility-registry.json` 的 `chain`,判準只住 ③ 第 3、4 條。只看到一般 `flex/grid/section gap-1/2`、或同行還混有 `p-/m-/space-*` magic 都仍 BLOCK；不新增 CSS/UI token。`.css` 用同一份判定:同一塊宣告的 `display` / `align-items` / `gap` 先換成同義的 class 再判,同一個值不會在 `.tsx` 放行、在 `.css` 擋下。`check_escape_marker_abuse.sh` 共用同一 classifier,已被結構證明且不再繞 gate 的舊 micro marker 不消耗 ceiling。`check_tabs_content_chrome_body_double_gap.sh` Check 2 另抓「浮層 body 自身固定 macro gap」。其餘判斷題(這是並列還是 list?macro 還是 micro?)仍靠 **週期 LLM sweep**(`/design-system-audit` dim「layout-space macro 合規」)—— 不將無語意證據的 regex 擴張成全放行(否則會 over-flag 或漏掉真 macro)。

---

## 套規則決策表(具體查詢)

「我要決定什麼?」找對應規則:

| 想決定的 | 走哪條規則 | 看哪些變數 | 答案分支 |
|---------|----------|----------|---------|
| 容器水平左右 padding | **規則 1** | 它是容器的外殼,還是放在容器裡的內容? | 外殼(標頭、側欄、卡片、面板)→ A 元件自帶 `px-loose` / 內容(含有框的表格)→ B 父層管 / list-with-hover-row → C item 自帶 |
| Header → 第一個元素 gap | **規則 2** → 總原則 ③ | 貼著標頭底的那一層 | 一整塊(格子 / 有完整外框)→ `loose` / 自帶內距的清單 → **0** / 一串 → 預設、不得比縫窄 / 其餘 → `tight` |
| 兩元素之間 gap | **規則 3** | 親疏 | 同範疇 → 元件 spec own(跳)/ 跨範疇相關 → `tight` / 跨範疇 parallel → `loose` |
| 內容區小標題(+ 說明)→ 內容 | **規則 3「標題區 → 內容」** | 照順序三題:哪一種版型 → 那個位置是不是只可能放一個東西 | 只可能放一個 → `tight`(產品畫面、內容自己有框 → 8,見「標題塊」)/ 其他 → 標題到第一個 = 東西之間、至少 `loose` / 段落 → `tight`(文件頁由「幾塊怎麼數」自動判)|
| 最後內容 → 容器底 | **規則 4** → 總原則 ③ + ④ | 貼著底的那一層;讀得完的內容再看 footer 與容器尺度 | 讀得完的內容最後是一般元素 + 整頁尺度或後面接 footer → `bottom`(48,④)/ 其餘照 ③:一整塊 → `loose`、清單 → **0**、一串 → 預設、不得比縫窄、控件列 → `tight`、直接碰到貼內容小容器自己的框 → 看得見框的欄位 / 按鈕 `loose`、文字 / 勾選列與頂部同值 |
| 橫排並列 input 之間 gap | **規則 5** | 內容語意緊密度 | 同組值起迄 → `gap-2`(8) / 不同組並列 → `gap-4`(16) |
| Chrome 表面水平 padding | **規則 6** | (永遠) | `loose` |

---

## 具體推導 walkthrough(6 範例)

### 範例 1:Dialog 內 form fields stack(Field A ↔ Field B)

- **走規則**:規則 3(兩元素之間 gap)
- **判親疏**:
  - bundled?(在元件 spec 裡寫成 bundle 嗎?) → **否**(consumer-composed)→ 跨範疇
  - functional 交互?A 不驅動 B,parallel siblings → **不相關**
- **答**:`loose`(16/24)— 對齊 Material / Polaris / Apple HIG / Atlassian 共識 <!-- @benchmark-unverified -->

### 範例 2:Cmd+K menu 中 search input ↔ result list

- **走規則**:規則 3
- **判親疏**:
  - bundled?Input + list 不在同 spec bundle → 跨範疇
  - functional 交互?search value 驅動 list filter → **相關**
- **答**:`tight`(12/16)

### 範例 3:Header chrome → InfoPanel 內第一個 Field(說明)

- **走規則**:規則 2(Header → 第一個元素)
- **判 role**:Field = element(局部塊 / 控件感)
- **答**:`tight`(12/16)

### 範例 4:Cmd+K menu list 最後 row → menu 容器底

- **走規則**:規則 4
- **判**:看 role:menu list = unbounded region(主導 + 自帶 py 撐)
- **答**:**0**(spatial 邊界,list 自帶 py 撐)

### 範例 5:Dialog body 最後 field → body 底

- **走規則**:規則 4
- **判**:最後一個是 element(欄位)→ 套 `bottom 48`
- **答**:48(結論留白)。DialogBody 是「擋住頁面」的容器(`data-layout-body="fill"`),最後是一般元素時容器自己給 48 —— 是此規則的實作,非 Dialog 例外;最後換成有框的表格時同一個容器給 `loose`(第 2 列);最後的欄位撐滿剩下高度時(Textarea `height="fill"`、產品控件呼叫 `useFieldFillHeight`)也給 `loose`(總原則 ④ 不收尾,BL-775)

### 範例 6:SurfaceFooter 內 [Cancel] ↔ [Save] gap

- **走範疇判**(在規則 3 之前):
  - bundled?**是**(`action-bar.spec.md`「五、分隔線規則」的水平間距與 `overlay-surface.spec` 都自帶 button arrangement canonical = `gap-2`/8px)
  - → 同範疇 / bundled 第一級,**layoutSpace 一般規則跳過**
- **答**:`gap-2`(8)— 由 `button-group.tsx:52` / `overlay-surface.tsx` SurfaceFooter 自帶 canonical own

**注意**:規則 5「橫排並列」**只**適用 input fields,不套 button group(button spacing 屬 bundled-family canonical own,不走 layoutSpace 一般 rule)。

---

## 典型容器範例

### Form 情境(Field stack 在 Dialog 內)

```
┌────────────────────────────────────┐
│  Title                        [X]  │  ← SurfaceHeader (chrome, py-tight)
├────────────────────────────────────┤
│← tight ─────────────────────────→ │  ← Header → element (規則 2)
│  ← loose → [Name input]   ← loose →│
│← loose gap ─────────────────────→ │  ← 跨範疇 parallel form fields (規則 3 不相關)
│  ← loose → [Description]  ← loose →│
│← loose ─────────────────────────→ │
│  ← loose → [Other field]  ← loose →│
│← bottom 48 ────────────────────→  │  ← 最後 element → body 底 (規則 4 第 1 列)
├────────────────────────────────────┤  ← SurfaceFooter border-t
│  ← loose → [Cancel] [Save] ← loose →│  ← Footer (chrome, py-tight)
└────────────────────────────────────┘
```

### Page 情境(全頁 list / dashboard)

```
┌────────────────────────────────────┐
│ ← loose → [Toolbar items] ← loose →│  ← 工具列那一列(外層 div 給 px-loose / py-tight;`Toolbar` 元件本身不帶內距;跨範疇 functional → table 規則 3 tight)
│╔══════════════════════════════════╗│
│║← loose → DataTable       ← loose →║│  ← bounded region(規則 1 內 px = loose)
│╚══════════════════════════════════╝│
│← loose ─────────────────────────→  │  ← bounded region → 底部 chrome band(規則 4)
│ ← loose → [Alert hint]    ← loose →│  ← 底部 chrome band
│ ← loose → [BulkActionBar] ← loose →│
└────────────────────────────────────┘
```

---

## 常見誤解

- ❌ **元素間 gap 硬寫 `gap-4`**:容器級 gap 走規則 3 token(`tight` / `loose`);固定 `gap-2` / `gap-4` 只限規則 5 橫排 input 與 bundled family 自帶 canonical
- ❌ **Pattern C 場景把 padding 寫在 list 容器**:hover bg 需 flush 貼邊,padding 必須 item 自帶(規則 1C);寫在容器 = hover bg 縮一圈
- ❌ **unbounded list 漏自帶 py**:規則 2 / 4 的「0」前提是 list 自帶 py 撐 spacing;漏 py = 內容貼 chrome 邊

---

## 模式切換

```ts
// 全域 density(含 layout space)
document.documentElement.setAttribute('data-density', 'lg')
// 單獨控制版面間距而不影響元件尺寸
document.documentElement.setAttribute('data-layout-space', 'lg')
```

---

## Notes

- **不抽 universal LayoutBody / FormLayout primitive**:每元件 own variant + 共享 token 就夠 —— 規則 1-6 universal,但「誰是 body、誰是 header」是 scope-relative 的角色,抽成一個 primitive 容易封錯。獨特 chrome 已在 `overlay-surface.spec.md` + `action-bar.spec.md`。**2026-11-17 的 `data-layout-body` / `data-layout-region` 不是這種 primitive**【AI 推導 2026-11-17】:不做元件、不封裝 header / body,誰是 body 仍由寫的人宣告(屬性),屬性只讓容器照規則 4 自己算底距(見規則 4「容器自己判」)。**2026-12-16 的 `WidthContainer`(BL-586)也不是這種 primitive**【AI 推導 2026-12-16】:它不決定誰是 body / header,只管一塊內容的最大寬、置中與左右 `loose`(規則 1 的 B 那一層);上下照舊由 `data-layout-body` 給
- **List-as-region in overlay body**(2026-05-01 canonical):Dialog / Sheet / Popover body 內容是一份清單時的寫法(`!px-0` + `data-layout-region="unbounded"` 外層 `py-2` + item 自帶 `px-loose`)、判定條件(hover 底色不是條件)與不做 `flush` body variant 的理由,owner = `overlay-surface.spec.md`「List-as-region in overlay body」;上下由容器自己判(本檔規則 2 開頭 / 規則 4「容器自己判」),不再寫 `!pt-0` / `!pb-0`。另見 `dialog.tsx#DialogBody` JSDoc
- **Tabs-in-chrome-body 單一 gap owner**(2026-07-01 canonical):`tabsSlot` 模式下 `TabsContent` 放進 `DialogBody`/`SheetBody`/`SurfaceBody`(自帶 `pt-/py-tight`)時**必 `className="mt-0"`**,理由見 `components/Tabs/tabs.spec.md`「TabsContent 與 TabsList 間距」。
- **v1 → v6**(2026-04-30):block-adjacent 機械 → 親疏判 + bundled-family 分權 + region 二分(bounded/unbounded)+ 多 region 限制。詳 git 歷史(原 memory `feedback_layout_v6_canonical.md` 已 prune)

---

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `action-bar.spec.md`
- `agent-decision-card.spec.md`
- `agent-panel.spec.md`
- `app-shell.spec.md`
- `calendar.spec.md`
- `coachmark.spec.md`
- `columns.spec.md`
- `data-table.spec.md`
- `description-list.spec.md`
- `dialog.spec.md`
- `empty.spec.md`
- `field-group.spec.md`
- `field.spec.md`
- `file-item.spec.md`
- `item-anatomy.spec.md`
- `overlay-chrome-sizing.spec.md`
- `overlay-surface.spec.md`
- `pagination.spec.md`
- `popover.spec.md`
- `sheet.spec.md`
- `textarea.spec.md`
- `uiSize.spec.md`
- `width-container.spec.md`
