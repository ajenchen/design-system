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

> 本節把下方「元件角色」「親疏 3 級」、規則 1–6 與 `../density/density.spec.md` 已寫的規則收成一段話與五條:只改寫法,不改任何值、定義與例外;每條的細則、例外與 user 原話全文住它指的那一段(這裡引的原話都是節錄)。分法與句子 = AI 統整【AI 推導 2026-11-28 / 2026-11-30】。下方規則 1–6 的編號與規則 2 / 4 的列號不變(其他檔與閘以編號引用;列號對照寫在原表的位置)。

**一段話**:留白只回答兩個問題 ——「這兩個東西有多親?」和「這一塊到哪裡為止?」越親越近,用固定的幾級刻度表達(微距、`tight`、`loose`、`loose` × 2,值見上方 Token 表;`loose` × 2 不是公開 token、由 `loose` 推出,見規則 3「組 ↔ 組」);到容器的邊只看貼著邊的是什麼(③);只有讀得完的內容在整頁尺度的容器或 footer 前面結束時,多留一拍 `bottom` 收尾(④)。同一段距離只由一層給;量的時候只量看得見的東西(規則 2「適用範圍與量法三點」(2))。

**五條怎麼一起用**(五條的定義在判準表後面):遇到任何一段距離,照順序問,問到有答案就停。
1. **這一段已經有人給了嗎?**(②)對方自己帶內距 → 給 0;兩個東西在元件規格裡寫成一組並定了間距(例:FileUpload + FileList、Pagination 內部、`button-group` + SurfaceFooter)→ 照元件規格,本檔一般規則跳過(「親疏 3 級」第一級)。
2. **是兩個東西之間,還是東西到容器的邊?** 查下面的判準表;其中一個是 chrome 標頭 → 那是標頭這條邊,照「到容器的邊」那幾列。
3. **這一面是哪一檔?**(⑤)值照那一檔解析。

**判準表**(三組;在那一組裡從上往下,照第一個符合的列):

| 這一段 | 它是 | 距離 | 為什麼 | 細則 |
|---|---|---|---|---|
| 兩個東西之間 | 橫排並列的輸入框 | 同一組值的起迄 8、不同組 16,不隨密度 | 由內容的關係決定,不是版面間距 | 規則 5 |
| | 內容區的標題 → 它一對一標示、自己有框的那一個東西 | 標題列都是字 8;標題列有有框的控件 `tight` | 字自己上下帶空白,8 看起來跟框到框一樣遠 | 規則 3「標題塊」 |
| | 一組 ↔ 另一組(不同主題的區塊、表單欄位 → 表單按鈕列;標題塊 ↔ 標題塊、標題塊 ↔ 單一欄位不算,照這一組最後一列) | `loose` × 2 | 那裡是一條分隔線的位置 | 規則 3「組 ↔ 組」 |
| | 同一種條目直排成一串(每筆有框或帶移除鈕) | 元件規格定的;沒定:單獨當一個面板的主內容 `tight`、其他 8 | 縫不能比上下寬 | ③ 第 3 條 |
| | 一個是為緊鄰的那一個存在的:操作它、說明它、替它命名(搜尋列 → 清單、工具列 → 表格、標題 → 一段文字、標題 → 那個位置只可能放的一個東西) | `tight` | 靠得近的東西看成一起的 | 「親疏 3 級」、規則 3「標題區 → 內容」 |
| | 其餘:並列、互不依賴(欄位 ↔ 欄位、並排的卡片、主題不同的卡、標題塊 ↔ 標題塊、標題 → 會有好幾個的內容) | `loose`(標題 → 會有好幾個的內容 = 跟那幾個之間一樣,至少 `loose`) | 各自獨立 | 同上 |
| 到容器的上緣、下緣(標頭的底、footer 的頂、容器自己的框) | 格子:同一種有框的東西橫著並排兩格以上 | `loose` | 四邊一樣才像放好了 | ③ 第 2 條 |
| | 一串 | 同這一組最後一列(預設);縫比預設寬,就跟縫一樣 | 順著排列讀,不拿上下比左右 | ③ 第 3 條 |
| | 自己有完整外框的一塊(表格、卡片、面板、訊息氣泡;有框的控件不算);底部還包括撐滿剩下高度的欄位 | `loose` | 四邊一樣才像放好了 | ③ 第 2 條 |
| | 自帶上下內距的清單(選單、nav、Command 清單) | 0 | 清單自己已經給了 | ③ 第 6 條 |
| | 有框的欄位 / 按鈕,直接碰到貼內容小容器自己的框(中間沒有標頭 / footer) | `loose` | 框對框 | ③ 第 5 條 |
| | 只有底部:讀得完的內容最後是欄位、文字、按鈕(控件列不算),而且容器是整頁尺度(會擋住頁面,或高度撐滿視窗 / 版面欄)、或後面接 footer | `bottom` 48 | 告訴人內容到這裡結束 | ④、規則 4 |
| | 其餘(欄位、按鈕、文字、控件列、一個控件裡的一組選項) | `tight`;頁面上的卡片、示範框裡 `loose`(最上面是靠上的文字時,上方仍 `tight`) | 標頭與控件是底下內容的名字或工具,所以近 | ③ 第 1 條 |
| 到容器的左右 | 每一列自帶左右內距的清單 | 容器給 0 | 每一列自己給 | 規則 1 C |
| | 其餘 | `loose`,同一側只給一次 | 內容對齊同一條線 | 規則 1、6 |

DS 說明頁自己的標題與文字不查這張表,照 `../typography/typography.spec.md`「文件樣式」。不在表裡的(貼邊的全寬橫條、垂直置中的狀態、結構分區、AI 面板對話區、行事曆貼邊、Coachmark、AI 面板決策卡)→ ③ 第 6 條。拿不準一個東西是不是一整塊時,才跑「元件角色」的判斷 3 題;自己有完整外框的直接照一整塊,不用跑。推導範例:「具體推導 walkthrough」。

**① 距離只看關係**
- **一句話**:兩個東西之間的距離只看它們多親,不看它是哪一種元件。越親越近:元件規格寫成一組、定了彼此間距的(同範疇)→ 照元件規格;一個是為緊鄰的那一個存在的 → `tight`;並列、互不依賴 → `loose`;一組到另一組 → `loose` × 2(一條分隔線的位置,區塊感不夠時把線畫出來、間距不變)。哪一種情況算哪一級、標題與一串的細分 → 判準表第一組。
- **為什麼**:人會把靠得近的東西看成一起的(Gestalt proximity);原 v1「block-adjacent 一律 tight」過機械(規則 3「核心」)。
- **細則與出處**:「親疏 3 級」、規則 3、規則 5。只看親疏、不看角色是 2026-04-30 v6 起的寫法,本檔沒有記 user 原話【AI 推導】;各格的 user 原話全文住規則 3(標題區 → 內容 = user 2026-11-11;組 ↔ 組 = user 2026-11-06)。

**② 一段距離只有一個主人**
- **一句話**:同一段距離只由一層給 —— 容器給內距,元件不再加外距去推容器;東西自己帶內距時,容器那一側給 0(自帶上下內距的清單在主體頭尾 → 主體上下 0;每一列自帶左右內距的清單 → 內距寫在每一列、容器左右 0);TabsContent 放進自帶上內距的浮層主體時不再加自己的上距;標頭的分隔線被元件規格明文拿掉時(例:AgentDecisionCard),標頭與內容之間這一段只由標頭的下內距給、主體頂 0(這一點只管 chrome 標頭的線;內容區塊之間的線照 ①,畫不畫間距都不變)。
- **為什麼**:兩層都給會加倍(Tabs 疊成 md 24 / lg 32),兩層都不給會貼邊(清單漏了自帶內距 = 內容貼 chrome 邊)。
- **細則與出處**:規則 1 Pattern C、規則 2 表「unbounded → 0」與「適用範圍與量法三點」(2)、規則 4「核心」、「常見誤解」、Notes「List-as-region in overlay body」「Tabs-in-chrome-body 單一 gap owner」。這幾處本檔都沒有記 user 原話(規則 2 (2) 標【AI 推導 2026-11-13】)【AI 推導】。

**③ 貼邊的是什麼(只管上下;2026-12-05 改寫)**
- **一句話**:內容到容器的一條邊(chrome 標頭 —— ChromeHeader / SurfaceHeader / 頁面標頭 —— 的底、footer 的頂、容器自己的框)只看**直接貼著那條邊的那一層**:一整塊 → 跟左右一樣 `loose`;一串 → 預設、但不得比縫窄;其餘 → 預設。唯一不對稱的是底部的「收尾」(④)。
0. **只管上下**;左右照規則 1 = `loose`(每一列自帶左右內距的清單,容器左右給 0,規則 1 Pattern C)。只看直接貼著邊的那一層(表格裡的列、看板格子裡的卡片不看)。
1. **預設** = `tight`;頁面上的卡片 / 示範框裡 = `loose`(規則 4 Note),**但最上面是文字、內容靠上對齊時,上方預設建議 `tight`**(user 2026-12-22「文字在最上面時（靠上對齊），預設建議可以距離上方tight」;文字行高上方自帶約 4px 空白,用 `tight` 看起來才跟左右的 `loose` 一樣【AI 推導】)。控件列(有框區塊自己的工具列 / 分頁列,邊緣標記 `control-row`)、欄位、按鈕、Alert、文字、一個控件裡的一組選項都照預設。
2. **一整塊貼邊 → 上下跟左右一樣 `loose`**(眼睛會比一整塊的四邊)。一整塊 = (a) **格子**:同一種有框的格子橫著並排兩格以上,直著幾排不限、收合也算(看板兩種模式、卡片格);或 (b) **自己有完整外框的一塊**(表格 —— 有沒有垂直分隔線都一樣、卡片、面板、訊息氣泡)。欄位、按鈕、Alert 是控件,有框也不算一整塊。邊緣標記 `bounded`(格子標在格子那一層)。**撐滿剩下高度的欄位**是唯一一格只看底的:它是最後一個時,框(含框下的說明 / 錯誤 / 字數)本身就撐到底,底那一邊跟左右一樣 `loose`(④ 不收尾);頂與欄位間距照舊(它仍是控件,在最前面時頂照第 1 條)。怎麼認它 → 「元件角色」最後一段。
3. **一串** = 同一種條目直排:每筆有框、或每筆都帶移除 / 取消這類圖示鈕,縫等寬(「加一筆」那排算一筆,只剩一筆也算)。每筆有框也不算一整塊。一串照順序定三件事:
   - **縫**:元件規格定了就照元件規格(規格附當時的視覺理由)—— 篩選面板群組之間 `tight`、群組框裡的條件 8(`../../components/DataTable/data-table.spec.md`「巢狀群組的間距」)、決策卡的選項卡 8(`../../components/AgentPanel/agent-decision-card.spec.md`「選項卡」)、表單裡的檔案卡 8、精簡檔案列 4(`../../components/FileItem/file-item.spec.md`「List wrapper canonical」)、行事曆「+N」清單 4(`../../components/Calendar/calendar.spec.md`「列距 4」)。沒定的用預設:這一串單獨是一個貼著內容的面板的主內容(面板裡只有它和「加一筆」那排)→ `tight`,隨密度;其他(跟別的內容放在一起:表單、卡片、頁面裡)→ 8,固定不隨密度。新元件要偏離預設,寫進自己的規格並附理由;產品自己排的一串可以依情境調(例:直排的卡片用 `loose`),只要縫不比上下寬。量的是看得見的距離(規則 2「一串同樣的條目」):列自己帶上下內距、一列貼一列時,兩列自帶的留白相加就是縫,不再外加(例:上傳管理面板的檔案列);列沒帶內距才用 `gap` 給【AI 推導】。
   - **上下**:照預設(第 1 條),但不得比縫窄 —— 縫比預設寬,上下跟著放寬。例:篩選 / 排序條件、上傳管理面板的檔案列 → 12 / 16;直排的卡片用 `loose` 時 → 上下 `loose`。元件自己的框裡(例:篩選的灰底群組框,四邊 8)照元件規格。
   - **左右**:`loose`(第 0 條)。
   - **出處**:user(160 檢視頁(第二份)C 題引用,2026-12-06 user 在該題留言重貼,逐字)「基本上gap以8為主？但是當條目是overlay裡的主內容時，才特別把 gap 變成tight 吧？否則空間明明很大卻得鎖緊？同時也確保畫面中的韻律」;同一串「如果是卡片確實上下用loose比較好…」。三件事的寫法是 AI 依此整理的【AI 推導 2026-12-06】;user 同日有條件同意,逐字「你確保目前原則乾淨整潔、各種情境都一翻兩瞪眼且通用且合理且有邏輯且根據此邏輯目前所有畫面都仍能如我預期的樣子且SSOT且沒有漂移且沒有衝突，那就沒問題」。不用「拿掉一筆是少一部分、還是少一件獨立的東西」來分,user:「…是否獨立還是是否是一部分也無法一翻兩瞪眼吧？例如選項卡的選項到底算是一個獨立選項還是選項一部分？…」。
4. **判的順序**:格子 → 一串 → 自己有外框的一塊 → 預設。**不算一串**:每一項各管一件事的一串(表單欄位、設定開關列、DescriptionList、主題各不相同的設定卡)、一個控件裡的選項(RadioGroup / CheckboxGroup)、疊起來的 Alert / 標籤(第 1 條:控件)、說明頁的示範框(各示範一件事,是並列)【後兩項 AI 推導 2026-12-06:照既有兩條寫明,畫面不變】、兩種樣子交替的對話訊息(`../../components/AgentPanel/agent-panel.spec.md`「3. AgentConversation」)。
5. **例外(舊)**:貼內容的小容器(浮層、卡片、示範框:不擋頁面、高度貼內容)那一邊中間沒有標頭 / footer、碰到它自己的框的是看得見框的欄位或按鈕 → `loose`。看得見框 = 欄位外框的編輯 / 唯讀 / 停用三態、按鈕 primary / secondary / tertiary;純顯示的欄位、text / link 按鈕沒有框,照預設。容器自己判(0.1.0-beta.160 BL-082 C2 / C3;認控件的記號住「元件角色」最後一段)。
6. **不歸這段、照各自規則**:自帶上下內距的清單(選單、nav、Command 清單,邊緣標記 `unbounded`;直接放在頁面卡片裡的可點清單也算,留白由清單外層給一次,值照 `../../patterns/element-anatomy/item-anatomy.spec.md`「垂直 padding 歸屬:row 集合不加 py,由外層容器負責」)→ 0(②);讀完一段內容的收尾 48(④);有框撐滿的容器裡垂直置中的狀態放正中、整頁狀態與靠上的空狀態照 Empty「垂直定位」(規則 2「適用範圍與量法三點」(3));結構分區與 AI 面板對話區(同 (1));貼邊的全寬橫條 0;行事曆貼邊擺法與事件詳情(`../../components/Calendar/calendar.spec.md`「外殼」);user 原話定的 Coachmark、AI 面板決策卡(規則 4「2026-11-27 改版」)。內容區裡用字打的小標題不是標頭,照 ①。

- **為什麼**:一整塊東西,眼睛會比它離四邊的距離,四邊一樣才像放好了 —— user 2026-11-14 留言 ①(逐字節錄)「改成16之後其上左右才會在視覺上對稱」;一串東西,眼睛順著排列讀、不拿上下去比左右,上下用預設就好,只是縫不能比上下寬(縫比邊寬,這一串看起來就散了);標頭與控件列是底下內容的名字或工具,是「關係」,所以近。**細則**:規則 1、規則 6(左右)、規則 2(頂)、規則 4(底)、「元件角色」bounded 與 InfoPanel 那一例。
- **出處**:第 0–6 條的寫法、判的順序與「格子」的定義是 AI 依 user 2026-12-05 的話整理的【AI 推導 2026-12-05】。user 當天的話都是問句或指示,逐字,按它支撐的條分:
  - 一整塊 ↔ 其餘(第 1、2 條):「…塊就是loose,不是塊就是tight?」;「…是上下邊距就不用跟左右一樣，因為視覺上不會去比較，所以就用本來預設的12px,然後縫隙不得超過上下邊距，但這些一樣是只套用在講求韻律的地方上？ 如果視作為一整塊，那就會在意其上下左右是否等距，所以如果一整塊的東西是直接緊鄰邊的那就要確保跟左右兩邊一樣是loose token？」
  - 格子與直排的卡片(第 2 條 (a)、第 3 條):「我覺得方向還是比較偏向這樣，因為我不覺得看板下面要動態變成12」;「卡片感覺是看怎樣的 layout 如果是垂直排列的串那應該gap是tight, 如果是格狀排列的，那卡片們應該算是collection所以算是一整塊？上述是否合理？我不確定具體原因與原則是怎樣定好」
  - 沒有垂直分隔線的表格也算一整塊(第 2 條 (b)):「第二題如果是沒有垂直分割線的表格呢」
  - 一串的縫不比上下寬(第 3 條):「…最像的可能是串們距離頂部的距離吧？串們之間的間距只是可以碰巧等同但不建議超過？」;「…我覺得就算改成上下loose其實也合理然後gap 不小於loose就好，因為垂直的方向的韻律已經可以跟水平脫鉤了？」
  - user 對整條的回覆是有條件的同意,逐字「你確認都沒問題且合理且沒有衝突且按照原則在各種情境都是一翻兩瞪眼且判斷出來的結果都如我預期，那就沒問題」
  - 沿用的舊出處:標頭 → 有框的一塊 = user 2026-11-14 留言 ①(全文住「元件角色」InfoPanel 那一例);篩選條件一串、對話框標頭 → 第一個欄位 `tight` 的 user 原話住規則 2「一串同樣的條目」;第 5 條 = user 2026-11-27 T4「我覺得至少是loose以上」(沒有標頭時的頂 = AI 照同一個道理補進題目、user 選甲);頁面上的卡片 `loose` = user 2026-10-28「頁面上的卡片照你建議」(節錄);控件列 → `tight` = user 2026-11-29 定甲「可以照你建議，但我還是很好奇」(`../../components/DataTable/data-table.spec.md`「分頁列(bar)規則」);左右 `loose` 與「不算一串」清單本檔沒有記 user 原話【AI 推導】。

**④ 收尾:唯一不對稱的一條**
- **一句話**:**讀得完的內容**(表單、文字、混合段落)最後是一般元素(欄位、文字、按鈕),而且容器是**整頁尺度**(頁面、面板、對話框、側板:會擋住頁面或高度撐滿可用空間)**或後面接著 footer** → 底 = `bottom` 48(結論留白)。其餘的底照 ③ 不收尾:表格區(有框的表格與它的控件列 —— 整頁尺度、沒有 footer 也 `tight`)、清單、條目串、垂直置中的狀態、撐滿剩下高度的欄位(`loose`,③ 第 2 條),以及貼內容的小容器沒有 footer 的那一邊。值由容器看最後一個東西自己給,寫的人不挑值(仍手寫的幾處列在規則 4「容器自己判」)。
- **為什麼**:48 是「結論留白」,告訴人內容到這裡結束了 —— user 2026-11-14 留言 ②(逐字節錄,問句)「bottom 是創造一個空間用來表示內容已經結束了吧？」;內容自己就說明只有這些(撐滿的表格、垂直置中的狀態、撐滿到按鈕列上方的欄位)時不需要這一拍 —— 撐滿的欄位下面再留 48,看的人只會不明白為什麼留一塊空白。
- **細則與出處**:規則 4(列號對照、「容器自己判」、Note、「沒寫到的三種容器」;實作只住 `layoutSpace.css`)。後面接 footer → 48 = user 2026-11-27 T6「我覺得是乙」;沒有 footer 的對話框維持 48 = T7(逐字)「我覺得也是甲，但通常不會垂直 field 和水平 field 混用吧？」(後半問句);頁面與面板 48 = user 2026-10-28「這個沒問題」(節錄);整頁尺度的表格帶分頁列 → `tight`、不開例外 = user 2026-11-29 晚(逐字節錄)「我說不想改結果指的是我不想改變我預期的結果，目前的狀態應該不是我預期的結果吧？…」(當時讀成 `tight`;user 2026-12-04 確認(逐字節錄)「分頁列下方=緊沒有什麼問題」,160 決策題);「讀得完的內容 / 表格區」的分法與這一條的寫法【AI 推導 2026-11-30】;Sheet 那一格查無 user 原話。撐滿剩下高度的欄位不收尾(底 `loose`,修前 48)【AI 推導,依本條「為什麼」;0.1.0-beta.168 BL-775,起因是產品回報撐滿的名單框底下留 48】:不收尾清單原本漏列這一格,是落地缺口、不是新取捨;user 2026-12-20 的話是問句,逐字:「但其實就是用撐滿高度的表格去推敲吧？」「而且如果實際上是撐滿的邏輯但下方又留48px反而在視覺上會讓人不明白為何要留一塊空白吧」「好奇問一下，所以自定義撐滿的元件也是類似邏輯嗎」「所以其實就是如果知道元件是撐滿的，就會套用規則的意思」;要這一版修好(逐字節錄)「我想要這版修好，…我預期應該是小修即可達到吧？」。

**⑤ 鬆緊的檔位跟著這一面**
- **一句話**:版面間距的值隨密度換檔(標準 / 寬鬆);一面用哪一檔 —— 蓋住整頁的浮層(對話框、側板)跟整頁,小浮層跟觸發它的那一區,頁面裡的一塊可以局部設;只有有設計理由、元件真的用到的那一軸才鎖(Popover / Coachmark 把版面間距鎖回標準密度),控制項大小永遠不鎖。`bottom` 與 `viewport-inset` 不隨密度。
- **為什麼**:同一套刻度在兩種密度下都成立,換的只是那一檔的值;浮層經 Portal 掛到 body,不接回觸發點那一區就會拿到整頁的密度、對不上觸發點。
- **細則與出處**:owner = `../density/density.spec.md`「Canonical 情境 1」「浮層跟觸發點」「Canonical 情境 3 — 局部覆蓋」;本檔 Token 表與「模式切換」。浮層跟觸發點 = user 2026-11-11 決策頁「浮層密度」答「跟按鈕」(選項是 AI 寫的,該檔標【AI 建議、user 選】);Popover 鎖標準密度那一格查無 user 原話 = AI 推導(該檔情境 1 表 Popover 列);`bottom` 不隨密度的理由本檔沒有記 user 原話【AI 推導】。

**這些是預設;客製化**:調整原則的目的是找最大公約數,讓新建立的元件大概率直接符合需求與規範;客製化情境避免不了 —— 要客製的部分若很 niche,可評估不推回通則,改寫在該元件規格並附理由(@layout-space-magic-ok);不是「一律不推回」。
- **出處**:這句是 AI 照 user 原意寫的【AI 推導 2026-11-28】。user 2026-11-28 原話(逐字,問句,⏎ = 原文換行):「「客製化留在元件自己的規格，不推回主幹」這個要講精確吧？⏎⏎我們之所以一直要調整原則是希望找到最大公約數，讓每次新建立的元件都能大概率的符合需求與規範，但肯定避免不了某些客製化的情境,如果要客製化的部分是很niche的，其實可評估不推回主幹,應該是這樣吧？」。「這些是預設」同一個方向的 user 原話見規則 3「標題塊」(H26,model2 留言)。寫理由的寫法 = 在那一行(或上一行)寫 `@layout-space-magic-ok: <理由>`(寫入當下由 `check_escape_marker_abuse.sh` 驗理由)。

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
- InfoPanel 內 DescriptionList → element(只是一塊,不主導)
- **chrome 標頭底下第一個東西有完整的形狀邊界(底色 / 邊框)→ 照 bounded 算,標頭 → 它 = `loose`**,上與左右對稱;不先用上面 3 題把它判成 element。例:AgentPanel 對話區第一則是我方氣泡(有底色、寬最多 85%,`../../components/AgentPanel/agent-panel.spec.md`「3. AgentConversation」)。
  - 例外:**控件與提示**(欄位 / 按鈕 / Alert,含一組輸入控件,例:決策卡的選項卡)有框也照 element → `tight`【AI 推導 2026-11-14】。標頭底下是一串時,第一個東西是**整串**、不是第一筆 → ③ 第 3 條。
  - 出處:user 2026-11-14 在 A5 成品頁的留言 ①(貼在「標題列到第一則訊息,改之前」那張圖,逐字)「我覺得原本才是比較美觀的，且當初也是有特意把第一則訊息頂改成 16,主因為第一個元素是有完整的形狀邊界的，改成16之後其上左右才會在視覺上對稱，就像表格為第一個元素時上方也是 loose ，因為通常其左右也是 loose,其他密度也是依此類推吧？關於煮內容區的第一個元素與上方的距離，你看我說的是否有理」(後半是問句,AI 評估同意,兩種密度都是 `loose`)。2026-11-14 本段兩次更正的經過 → `governance/archive/2026-12-23-spec-moved/layoutSpace.md`。
- Field 內 Textarea → 不獨立分類(Field 整體才是該層的 element)
- **看得見框的控件的記號**【AI 推導,工程落地】:欄位、按鈕是 element,有框也不算一整塊(③ 第 2 條),所以不寫 `data-layout-region`;③ 第 5 條要認它們,由外框自己帶 class `framed-control` —— 欄位外框寫在 `../../components/Field/field-wrapper.tsx` `fieldDefaultChromeCompounds`(edit / readonly / disabled 三態,單行外框、複合輸入盒、Textarea 共用這一份;view 與表格格裡的 naked 不帶),按鈕寫在 `../../components/Button/button.tsx` `buttonVariants`(primary / secondary / tertiary;text / link 沒有框、不帶)。寫在畫框的那一組 class 裡 = 有框就有記號,不靠呼叫處記得掛;記號只是名字、沒有樣式,容器怎麼認住 `layoutSpace.css`。
- **撐滿剩下高度的欄位的記號**(0.1.0-beta.168 BL-775)【AI 推導,工程落地】:同一個理由(欄位是控件、不是 region)不寫 `data-layout-region`,改由 Field 的根在控件登記撐滿時自己帶 `data-field-fill`(`../../components/Field/field.tsx`;登記入口只有一個 —— 公開的 `useFieldFillHeight`,`../../components/Field/field-context.ts`),登記同時讓 Field 長高與帶記號,不會只做一半。
  - 三種情況一翻兩瞪眼:DS 的 Textarea `height="fill"` 在 `<Field>` 裡自己登記 → 底 `loose`(`<Field>` 外單獨用的沒有這個記號,照 ③ 判;同 `../../components/Field/field.spec.md`「產品自己寫的控件怎麼撐滿剩下的高度」);產品自己做的控件在 `<Field>` 裡呼叫 `useFieldFillHeight()` → 同一個結果(`../../components/Field/field.spec.md`「產品自己寫的控件怎麼撐滿剩下的高度」);沒登記的欄位(包括產品自己用 `grow` / `h-full` 撐高、沒呼叫的)→ 照一般欄位,整頁尺度的容器底 48。Field 以外自己撐滿的大區塊不在這一條,照 ③ 判。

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
| **B. 父層管**(consumer 或 wrapper) | 父層 div | 自己不留左右內距的:DescriptionList / DataTable(預設有外框;外框到容器邊這一段由父層給)/ `Toolbar`|
| **C. Item 自帶**(每一列自帶左右內距,清單本身 0)| 每個 item | List with hover row,hover bg 需 flush 容器邊界:Command `gutter="surface"`(Cmd+K 這類浮層清單)/ SortableList / Calendar 日期導覽 / Sidebar nav —— 列吃 `--item-px`(預設 `--field-px` 12 = 裸選單,例 DropdownMenu),這幾個容器把它設成 `loose`(Sidebar 的列直接寫 `loose`);值與客製方式只住 `../../patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」 |

**左右內距由哪一層給，取決於哪一層要貼邊。** 讓內容對齊 `loose`，同一側只給一次。先看上表選擇元件、父層或每列。**內容要最大寬時**(表單、設定頁放在主區或右側面板等情境)，用 `WidthContainer` 置中，寬度公式和窄區塊的行為見 `../../components/WidthContainer/width-container.spec.md`「版面規則」。主區或右側面板原本由父層給左右內距時，改由 `WidthContainer` 給（BL-586，user 2026-12-16 採納甲 / A / 一，原話「表單內容確保符合我們一致的設計語言且不違背世界級的設計就照你建議」）。浮層中較窄的一頁若需限寬，`DialogBody`、`SheetBody` 或 `SurfaceBody` 已給左右內距，裡面的 `WidthContainer` 不再加一層（BL-630）。不在 FieldGroup 或外層 div 寫 `max-w-*`。

Pattern C 的視覺邏輯見 `overlay-surface.spec.md`「List-as-region in overlay body」的「3 條 invariant」(hover bg 0 gutter 貼邊 + content 由 item-px 推進)。

本規則(與規則 6)在 chrome 標頭底下由 `scripts/gates/browser/header-content-sides-invariant.mjs` 機械檢查:同一份盤點(規則 2 那支閘的 CASES),md / lg 量「容器內緣 → 內容外框」左右都 = loose;誰給內距從 DOM 判 —— 每一列自帶(pattern C,可互動列的清單)時另要求列本身貼齊容器(0)。

### 規則 2:頂部(Header → 第一個元素)

**這裡的 Header 指 chrome header**(ChromeHeader / SurfaceHeader / page header / app top bar,`header-canonical.spec.md`);內容區裡用 typography 打的小標題(`text-heading` 之類)不是 chrome header,它與下方被它標示的內容走規則 3「標題區 → 內容」。

**頂部也由容器自己判**【AI 推導 2026-11-27;`bounded` 一格 2026-12-04】:會給上下內距的容器(`data-layout-body`,見規則 4「容器自己判」)看第一個佔版面的東西 —— 略過不佔版面的(sr-only / hidden / cmdk 的讀屏標籤),**最多穿過四層**沒有標記、也不是巢狀容器的包層(例:Dialog 標頭內含分頁的 `TabsContent` + 產品的分頁根 + section 就是三層;層數只住產生器 `scripts/gates/static/gen-layout-space-edge-selectors.mjs`,CI 比對 css 與本句)—— 是 `data-layout-region="unbounded"`(自帶上下內距的清單)→ 頂 0,`bounded`(有完整外框的表格 / 卡片)→ `loose`,其餘 → `tight`;實作只住 `layoutSpace.css`(與底部同一套判法)。所以主體最前面放清單時不寫 `!pt-0`、放有框的表格時也不自己覆寫上內距,把清單外框標 `unbounded` 就好。

**沒有頁首的內容區本身就是 body**:它也宣告 `data-layout-body`(撐滿視窗或版面欄 → `"fill"`,判法同規則 4「容器自己判」)、不寫上下的值,頂照上一段 —— 第一個是一般元素(例:行事曆工具列的按鈕)→ `tight`。出處:user 2026-11-29 逐字「他就只是把header拿掉本身也還是body吧？那為何不直接按著layout space設計原則就好？有很難推斷嗎？哪裡有矛盾呢？」(問句)。機械只守行事曆範例這一批(`scripts/gates/browser/calendar-month-invariant.mjs` V12P);不做全 DS 通用的「沒宣告卻自己寫上內距」判定,因為沒有頁首的內容區多半是下游產品自己的版面 —— user 2026-11-30 逐字「‘新加的檢查「沒有頁首的內容區自己寫了上內距」’加這個檢查是合理的？這個情境是下游產品的客製化的結果，有需要特別檢查這種情況？」(問句)。

**值照總原則 ③「貼邊的是什麼」**(標頭的底是一條邊;本規則不另列一份,2026-11-30 BL-082)。**列號對照**(其他檔與閘以「規則 2 表第 N 列」引用):

- 第 1 列 = ③ 第 2 條「一整塊」(bounded region:格子,或自己有完整外框的 table / card / panel)
- 第 2 列 = ③ 第 6 條「自帶上下內距的清單」(unbounded region:自帶 py 的 list / nav stack → 0)與 ③ 第 3 條「一串」(標頭這一側的說明見下)
- 第 3 列 = ③ 第 1 條預設(element:控件列、input / button / alert、文字)

**「一串同樣的條目」**(列號對照第 2 列的後半 = ③ 第 3 條;值 = 預設、但不得比縫窄,判法只住 ③,本段只記標頭這一側):標頭底下是一串時,第一個東西是**整串**、不是第一筆,第一筆有沒有框都不看(例:DataTable 巢狀篩選的第一個灰底群組框照這一列、不照 bounded,`../../components/DataTable/data-table.spec.md`「巢狀群組的間距」);跟在後面的「加一筆」那一排算一筆;底與頂同值(一串不收尾,④);距離量看得見的東西(量法同下方(2))。行事曆「+N」清單(縫 4)也是一串,上下照預設 `tight`。
- 不算一串的(清單住 ③ 第 4 條)照各自的規則:Dialog / Sheet 標頭 → 第一個欄位照預設 = `tight` 12 / 16,不改成欄距 —— user 2026-11-17 回 AI 的問題,逐字「「對話框標頭到第一個欄位要不要也照這個韻律（12 改 16）。」不要」。列貼列、看得見的列距不是版面間距的選單 / nav → 自帶內距的清單(③ 第 6 條);上傳管理面板的列也貼著,但看得見的列距 = `tight`、每筆帶取消 / 移除鈕 → 算一串(`../../components/FileItem/file-item.spec.md` 上傳管理面板那一段)。兩種樣子交替的對話訊息 → `../../components/AgentPanel/agent-panel.spec.md`「3. AgentConversation」。
- 出處:user 2026-11-14 逐字「我認為篩選條件的部分反而第一個條件距離頂部距離應該對齊篩選條件與篩選條件之間的gap?我不確定是多少，你應該明白我的意思？因為這樣才會有韻律吧？才會覺得每個條件上下的空間都是對稱的？不管是巢狀和非巢狀都是類似的概念？但非巢狀你應該沒有改動到？所以應該是不變？」(問句,AI 評估同意;推廣到排序條件、上傳中的檔案與「不算」清單 =【AI 推導 2026-11-14】)。
- 機械:`scripts/gates/browser/data-table-filter-group-spacing-invariant.mjs` 的 K(篩選 / 排序面板每一段等長);上傳管理面板的列 ↔ 列沒有閘量。

本規則由 `scripts/gates/browser/header-first-gap-invariant.mjs` 機械檢查:全 DS 盤點出「chrome 標頭底下由範例自己給頂部內距」的每一處,從 DOM 判第一個東西的角色,md / lg 量「標頭底 → 第一個內容頂」比對上表。

**適用範圍與量法三點**((1)(2) =【AI 推導 2026-11-13】;(3) 依 user 2026-11-14 在 A5 成品頁的留言 ②):
1. **管哪一段**:標頭 → 標頭底下第一個內容。通常是 body 裡的第一個內容,由 body 的頂部內距給;consumer 放在 body 外、自帶左右內距的一列也算(例:`../../patterns/overlay-surface/overlay-surface.spec.md`「When list 上方有 search / banner」的 search 列,自帶 `pt-tight`)。這一段照上表,元件規格不另訂。
   - 容器只有一個上內距、第一個東西會換的(例:AgentPanel 對話區,第一則可能是有底色的我方氣泡,也可能是沒有框的代理文字)→ 照有框的那一種給 `loose`:容器不知道第一個是誰,只能給一個值【AI 推導 2026-11-14】;閘以 `topException` 登記這一格。
   - 跟 body 並列、貼齊外殼的**結構分區**不套上表:分區與分區直接相接(0)。結構分區 = 元件規格的 Anatomy 明列為跟 Header / Body 同層的一格(例:Coachmark 的 Media 區;FileViewer 工具列底下的 Viewport,`../../components/FileViewer/file-viewer.spec.md`「Anatomy」);consumer 自己把一塊內容貼齊外殼放在標頭下(例:滿版的有框表格)不會因此變成結構分區,仍照上表。
2. **標頭的分隔線被元件規格明文拿掉時**(例:AgentDecisionCard):標頭與內容之間沒有看得見的邊界,眼睛只看到一段距離 → 這一段只由標頭自己的下內距給、body 頂部歸零(body 再給一次就重複),量「標頭內容的底」→「第一個內容頂」= 上表的值。
   - 「標頭內容的底」= 標頭裡最低、**看得見**的那個內容的外框底(正常情況下 = 標頭外框底扣掉它自己的下內距)。看得見的 = 有自己的字的元素、圖示 / 圖片、有看得見的框線 / 跟外層不同的底色 / 陰影的塊;外框看不見的包層(含框線與底色都透明的圖示按鈕)不算它自己的外框,往裡找看得見的東西;只有字、沒有框的元素取內容框的底(它自己的下內距是空白,不是內容);絕對定位的裝飾不算;量的時候指標移開(滑過時按鈕有底色,外框就看得見了)。逐項判法住 `scripts/gates/browser/header-first-gap-invariant.mjs` 的頁面量具(決策卡那支閘用的是同一份)。
   - 例:沒有小標的 AgentDecisionCard,× 鈕的外框是透明的、比題目那一行低 3.5 / 5.5px(標準 / 寬鬆密度),看不到、不算 —— 最低的內容是題目那一行,量到 12 / 16;把 × 的外框算進去會量成 8.5 / 10.5(這幾個數字是量到的現況)。
   - 決策卡的題目 → 第一張選項卡 = `tight`:選項卡有框,但整組是一組輸入控件(RadioGroup / CheckboxGroup),照「元件角色」那段「控件與提示有框也照 element」【AI 推導 2026-11-14】。
   - 帶分頁的標頭不算這一點:標頭自己不畫線、改由分頁列畫(`../../patterns/header-canonical/header-canonical.spec.md`「tabsSlot 連動」Rule W1),線還看得見,照一般情況量。footer 那一側照規則 3「組 ↔ 組」的「不適用」。
3. **內容在有框、高度撐滿的容器裡垂直置中時**(例:對話框 / AI 面板 / FileViewer 舞台裡的空狀態、結果頁)不套上表、也不套規則 4 的底:內容放在可用範圍正中(標頭底 → 內容頂 = 內容底 → 下一塊頂),容器上下不給「結論留白」—— 要給上下內距就兩邊給一樣的(例:DataTable 空狀態包層上下各 48;AgentPanel 新對話空白頁包層上下都不給),左右照規則 1 = `loose`。空狀態哪些置中、哪些靠上(整頁主內容區、上方還有別的內容、下緣是視窗邊),只住 `../../components/Empty/empty.spec.md`「垂直定位」。
   - 出處:user 2026-11-14 在 A5 成品頁的留言 ②(貼在「新對話空白頁,改之前」那張圖,逐字)「這種 result 或是 empty 就不是撐滿高度的元素，且當初定位就是把它放在正中間，且一個這種容器空間內呈現狀態時，通常不會有其他元素，這種情況到底為何下面還要改成 bottom ，bottom 是創造一個空間用來表示內容已經結束了吧？但當內容區的元素很明顯的就表示該區只有這些元素，像是’撐滿容器’的 table ，或是此類’垂直置中’的狀態，到底為何還要下方有bottom?」(後半是問句,AI 評估同意:`bottom` 是「內容從上往下排到底、表示結束了」,垂直置中的狀態不是從上往下排的)。
   - 機械:`scripts/gates/browser/header-first-gap-invariant.mjs` 的置中格(量上下兩段相等)、`scripts/gates/browser/header-content-sides-invariant.mjs` 的置中格不比底、`scripts/gates/browser/layout-body-edges-invariant.mjs` 把置中的格登記在例外檔 `structural`(不比底)。2026-11-14 更正前的寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

### 規則 3:元素間 gap(**只看親疏,role 無關**)

值照「親疏 3 級」的表:同範疇 → 元件規格;有直接依賴 → `tight`;並列 → `loose`。下面是這張表沒細說的三種情況:內容區的標題、標題塊、組 ↔ 組。

**標題區 → 內容**(標題區 = 產品畫面內容區裡的小標題 + 它的說明,不是 chrome header,chrome 標頭照規則 2):**照順序問三題**,前一題答得出來就照它;底下是一段文字 / 清單(段落)→ `tight`。範例裡的產品畫面也照這一段。**DS 說明頁(設計原則頁、展示頁、設計規格頁、自動文件頁)自己的標題與說明不照這一段**,照 `../typography/typography.spec.md`「文件樣式」(user 2026-12-22「一律全部換成文件樣式，確保樣式SSOT」;被取代的判法、邊角表與原話 → `governance/archive/2026-12-23-spec-moved/layoutSpace.md`)。
1. **先看這是哪一種版型**:同一種版型,每一頁同一個距離 —— 下面兩題問的是「這種版型的這個位置」,不是這一頁剛好放了幾個。例:表單精靈的每一步同一個距離,某一步剛好只有一個欄位、或是一份核對清單,也照整個精靈(TreeView 展示「步驟引導」6 步都是 `loose`,核對資料那一步是一份 DescriptionList;Steps 的步驟標題區 → 內容寫在 `steps.tsx`,本來就寫死 `loose`、不照塊數分支)。表單只剩一個欄位仍是表單【AI 推導 2026-11-17】。
2. **那個位置只可能放一個東西**(表格、撐滿剩餘空間的區域、單一元件、一份清單;一張圖【AI 推導 2026-11-17】)→ `tight`:底下沒有「之間」可言,標題就是那個東西的名字。例:DescriptionList 的區段標題(`../../components/DescriptionList/description-list.spec.md`「Section heading 模式」);產品畫面的表自己有框 → 8,見「標題塊」。
3. **其他情況**(欄位、卡片這類會有好幾個的)→ **標題到第一個 = 東西之間的距離,至少 `loose`**(那幾個彼此只隔 tight 時,標題到第一個仍是 `loose`)。
   - 「東西之間的距離」各照自己的規則:一串(含直排的卡片)的縫照 ③ 第 3 條(卡片依情境用 `loose` 時,標題到第一張也是 `loose`);橫排成格子的卡片照 ③ 第 2 條;元件裡的一串小卡(例:rich 檔案卡之間 8,`../../patterns/element-anatomy/item-anatomy.spec.md`)、同一題的選項卡 → 元件自己定(決策卡維持 8 = user 2026-11-17 選甲,`../../components/AgentPanel/agent-decision-card.spec.md`「選項卡」;別的元件的選項卡沒有被問過)。
   - 東西是**好幾個有自己標題的區塊**時,「之間」= 下方「組 ↔ 組」的 loose × 2【AI 推導 2026-11-17,產品畫面目前 0 處,出現時再問 user】。區塊之間已經畫了線或卡邊時,線 → 段 = `loose`、不是 loose × 2(卡邊本身就是那條線;例:Separator 展示「在 DescriptionList 區塊之間」)【AI 推導 2026-11-17】。
- 出處(user 逐字;三題與例子是 AI 寫的,user 用下面的話採納,標【AI 推導】的細分除外):
  - 只描述一個東西 → 近、描述好幾個 → 遠(第 2、3 題):2026-11-11「我覺得主要取決於那個標題和說明是否是完完全全在描述下方的東西？若是的話，那就是親近吧？如果是描述下方的多個東西，那確實是用loose沒錯？應該是我上述說的這樣？？」
  - 至少 `loose`(第 3 題):2026-10-21 A4 甲「我認為標題+說明 -> 內容之間的距離應該 loose，畢竟他是所有內容的標題而非內容第一個的小標，所以內容之間是 loose的話，那內容到‘標題＋說明’也是loose吧」
  - 看版型、不看數量(第 1 題):2026-11-17 在成品頁 r11 的留言(⏎ = 原文換行)「你確定這邊是永遠底下只會有一個內容？⏎⏎如果標題下的內容是 table 之類下方不會再放東西的或是那種最大高度就是撐滿容器剩餘空間的，確實永遠只會有一個內容⏎⏎但你改的這個範例感覺是一種表單的 pattern⏎其他步驟可能也有類似的 pattern,有些欄位多有些欄位少⏎，剛好這邊只有一個欄位，結果這邊的間距可能跟其他地方不一樣，那是否就沒韻律了？⏎⏎你仔細研究我上述所說是否合理，以及到底怎樣才是一氣呵成有完整配套的ssot原則，且符合我們一致的設計語言不會造成衝突」;三題 = AI 在 r12 決策頁寫的選項「看版型，不看數量」,user 同日回「都照你建議，你的理由合理」。
- 「至少 loose」遇到好幾塊彼此只隔 tight 時也成立:user 2026-11-12 逐字「第四批成品的問題都照你建議，但清除全部的按鈕用TERTIARY」,第四批成品頁「多塊緊排」題標「建議」的選項 =「乙：有兩塊以上就維持遠的距離」(頁上寫的結果:「照你原話的字面：描述多個東西 → 遠。標題跟整組內容明顯分開；兩種密度結果一致。」)。
- 產品畫面:主區只有一塊內容時不在主區重複放標題與說明(SSOT 在 `../../components/AppShell/app-shell.spec.md`「主區只有一塊內容時」那段,含 user 原話);有區段標題的地方照上面三題寫。浮層(Dialog / Sheet)標頭 → 第一個欄位不歸本段:chrome 標頭照規則 2 element = `tight`(user 2026-11-17「不要」,見規則 2「一串同樣的條目」那一段)。
- 機械:三題問的是版型,沒有逐頁量的檢查;量得到的兩處 = Steps 的步驟標題區 → 內容(`scripts/gates/browser/steps-content-follows-current-invariant.mjs`)與下面「標題塊」(`scripts/gates/browser/section-gap-invariant.mjs`)。說明頁的標題由 `scripts/gates/browser/doc-heading-inventory-invariant.mjs` 逐則 story 量。

**標題塊(標題 + 它標示的有框內容)**(2026-11-27 立,H26;上面三題與「親疏 3 級」一字不改,只補一個沒定義過的情境。範圍:產品畫面的內容區,不含 chrome 標頭 / 浮層標頭(規則 2);DS 說明頁照「文件樣式」):
- **什麼是一塊**:一個標題,加上它一對一標示的那個東西 —— 那個東西自己有框(表格、一組選項卡、有框的清單或面板)、外面沒有自己的文字標籤。中間可以夾這個東西自己的搜尋列或工具列。
- **塊裡面**(上下相鄰的兩列,看上面那一列):上面是字 → **8**(固定,不隨密度【AI 推導 2026-11-27:寬鬆密度下字到框約 13–15、框到框 16】;寫成 `gap-2` / `mt-2` / `mb-2`,同規則 5 的固定微距);上面是有框的控件 → **`tight`**。這個 8 **不開名字**(不另做間距 token):`../token-system.spec.md`「第 0 題」的三種情況都不是(不是任何元件的值、不隨密度或明暗切換、產品寫的是既有刻度)【AI 判讀】;user 152 決策頁第 15 題條件核准「你確定符合ds token的建立原則就照你建議」。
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
- 出處(H26,user 原話逐字;標【AI 推導】的句子是 AI 寫在定案頁、user 用最後兩句採納的推論):
  - 原規則不改、補情境:「我覺得原本定義的東西在某些情境依然是適用的，只是排版方式就是很多種，目前我們遇到的是沒特別定義過的情境，我認為不是改原本的規格，而是把情境變得更包羅萬象吧」;「Ds不要包這個，這個真的要包也是消費者包」
  - 字到內容 8:「我自己是覺得就視覺上來說，文字到下方的內容 8px是可以接受的」(節錄,後半問加了按鈕之後怎麼定義);按鈕不撐高標題列 = 第四版 row 選「可以」
  - 搜尋列 → 表 `tight`:「目前工具列到表格 tight的距離我覺得很合理視覺上也很好」(節錄,後半是問句);標題底下是搜尋列 = 選「方案一:一樣 8,按鈕放搜尋列」並留言「但應該不能強制按鈕放搜尋列吧？只能建議？」(節錄,問句)
  - 這些是預設:model2 留言「…當消費者有合理的理由想要修正應該也要給予可以調整的空間吧？…」(節錄)
  - 有框按鈕的標題列 → `tight`、整段的寫法與粒度、預設尺寸三點(user 問「這樣是否合理」,AI 對過既有條文答合理):「我覺得基本上可以照你建議去定義」(節錄,同一則後面問尺寸)「我覺得可以照你目前建議的定義⏎確保一氣呵成通盤解決各種情境且原則也是有脈絡言簡意賅且清楚有邏輯」
- 機械:寫入當下 `check_layout_space_magic_numbers.sh` 認得 8 的三種寫法(清單只住 `src/tokens/utility-registry.json` `canonical_micro_geometry.title_block`):標題與緊接的有框內容同包一層 `flex flex-col gap-2`、標題上的 `mb-2`、有框內容上的 `mt-2`。標題列裡只能有標題、無框 / 連結樣式的按鈕、ⓘ 或連結(可再包一層不帶框的 div / span);其他元素(段落、清單、輸入控件、Chip、有框按鈕…)都讓那一列不算字。有框內容只看元素本身(DataTable、不貼邊的 Calendar、搜尋列 / 工具列、自帶 border、每一張都帶框的選項卡群組),只是包著有框東西的容器不算;開關外框的參數寫成運算式判不出 → 照擋。CI `scripts/gates/browser/section-gap-invariant.mjs` 的「標題塊」列(test-only 範例,量字列 → 有框內容 8、有框控件列 → `tight`、塊與塊 `loose`)。

**核心**:gap 只看親疏不看 role;不用「block-adjacent 一律 tight」,那樣過機械、違 Gestalt proximity([來源](https://www.nngroup.com/articles/gestalt-proximity/))。

**「組 ↔ 組」(區塊 ↔ 區塊)另有一級**:
- **何時**:一塊內容本身已經用 loose / tight 排好,產品畫面裡分屬不同主題的塊(例:FileViewer 資訊面板的「說明」欄位、「檔案資訊」標題 + 清單)—— 塊與塊之間要比塊內更開,才分得出標題屬於哪一塊。並列的元素(欄位 ↔ 欄位、卡片 ↔ 卡片)不是這一級,仍是 `loose`。說明頁的標題上方距離也不是,照 `../typography/typography.spec.md`「文件樣式」。
- **值**:**區塊之間 = 一條分隔線的位置,上下各 loose**(合計 **loose × 2**:md 32 / lg 48);區塊感夠時不畫線,不夠時畫 `Separator`,間距不變。這一級**不是公開 token**(值由 loose 推出),也**不借 `bottom`**(那是結論留白)。
- **也屬這一級**:表單欄位 → 跟在後面的表單按鈕列(送出 / 儲存 / 取消 / 下一步):按鈕列是整張表單的動作、不是再多一個欄位,所以離最後一個欄位要比欄位之間更開。**不適用**:浮層 chrome 的 footer(SurfaceFooter / DialogFooter / SheetFooter —— 按鈕在 footer 帶裡,上方是 body 的規則 4 收尾 + footer 自己的 chrome 內距)、單一欄位旁的行內按鈕、toolbar。
- **出處**:區塊 ↔ 區塊 = user 2026-11-06 #18 原話「#18 可以照你建議，其實感覺就像是輸入框跟下方標題之間還有一條隱形的分隔線，然後線的上下間距依然都是loose的概念，然後可能有時候若區塊感不夠的話，這個分隔線就不會是隱形的，但間距都一如往常？」(決策頁乙;句尾問號是確認理解,AI 回覆一致)。表單按鈕列 = user 2026-11-10 PR #172 決策頁留言,指 Field 展示「表單驗證」的送出鈕,逐字「我現在覺得這個按鈕距離上方雖然按照之前訂的規則是loose token，但我總覺得看起來好像有點太近，感覺應該也是要跟 file viewer 那個說明跟檔案資訊區塊之間假裝之間有一條隱形的分隔線，所以實際是距離兩倍loose」;世界級同樣讓按鈕列比欄位間距大 —— Atlassian `@atlaskit/form@18.3.2` 表單按鈕列 `margin-block-start:var(--ds-space-300,24px)`([來源](https://cdn.jsdelivr.net/npm/@atlaskit/form@18.3.2/dist/es2019/form-footer.compiled.css))對欄位 `margin-block-start:var(--ds-space-100,8px)`([來源](https://cdn.jsdelivr.net/npm/@atlaskit/form@18.3.2/dist/es2019/field.compiled.css));Carbon 表單 Form items margin-bottom 32 / Buttons margin-top 48([來源](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/components/form/style.mdx))。
- **閘**:`scripts/gates/browser/section-gap-invariant.mjs`(區塊與表單各列)、`scripts/gates/browser/steps-content-follows-current-invariant.mjs` (5)。舊寫法的經過 → `governance/archive/2026-12-23-spec-moved/layoutSpace.md`。

### 規則 4:底部 — 拆兩個 distinct 概念

**核心**:**「內容 → 按鈕」(規則 3;表單欄位 → 跟在後面的表單按鈕列 = 規則 3「組 ↔ 組」loose × 2)跟「最後一個東西 → 容器底邊」(本表)是兩個不同 spacing 概念**,不可混為一談;容器底邊這一段跟規則 2 的頂部一樣,同一段距離只由一層給:容器給內距,元件不再加外距去推容器。

**容器自己判,不由寫的人挑值**【AI 推導 2026-11-17,工程落地】:容器看最後一個佔版面的子孫,自己給 ③ / ④ 的值;元件與範例不再自己挑底距的值。實作只住 `layoutSpace.css`(`@layer base`,consumer 的 `pt-*` / `pb-*` / `!pb-0` 一律蓋得過);頂部(規則 2)同一套判法。
- **容器**宣告 `data-layout-body="fill"`(擋住頁面或撐滿 = 下方列號對照第 1 列那種)或 `"hug"`(不擋頁面、貼內容 = 第 4 列那種;同層後面接 footer 時一般元素照第 1 列)。DS 已宣告:`DialogBody` / `SheetBody`(fill)、`SurfaceBody` / `PopoverBody`(hug)、FileViewer 資訊面板(fill)。
- **元件根部**宣告自己的邊緣 `data-layout-region`:`"bounded"`(一整塊:格子,或有完整外框的表格 / 卡片 / 面板)、`"unbounded"`(無框、清單自帶上下內距)、`"control-row"`(控件列:有框區塊自己的工具列 / 分頁列,③ 第 1 條;是最後一塊 → `tight`、不收尾);沒標 = 一般元素。邊緣標記只描述元件的**邊緣**,不是元件級固定分類(「元件角色」:角色由該層判)。撐滿剩下高度的欄位由 Field 根自己帶 `data-field-fill`(不是邊緣標記,理由與三種情況見「元件角色」最後一段;BL-775)。DS 已宣告:DataTable 外框、看板格子(`../../components/AppShell/_board-view.tsx` 泳道那一層;主區沒有宣告容器,這個標記只給閘認)、不貼邊的 Calendar 格子區(bounded);DataTable 分頁列(control-row);CommandList / SidebarGroup / DataTable 欄位顯示面板的清單、貼邊的 Calendar 格子區(unbounded,【AI 推導】,`../../components/Calendar/calendar.spec.md`「外殼」)。
- **還要手寫的**:容器認不出一串 → 撐滿的容器最後是一串條目時,底照 ③ 第 3 條手寫(例:header-canonical.stories.tsx 與 app-shell.stories.tsx#IssueAttachmentList 的分頁面板);範例頁把表格的外距當底(例:app-shell.stories.tsx#IssuesView,是外距、不是容器內距);不是容器底的距離(Steps 步與步之間)與元件規格例外(AgentPanel)。

**值照總原則 ③「貼邊的是什麼」+ ④「收尾」**(容器的底是一條邊;本規則不另列一份,2026-11-30 BL-082)。**列號對照**(本檔下文、其他檔與閘以「規則 4 第 N 列」引用):

- 第 1 列(**結論留白**)= ④ 收尾 —— 讀得完的內容最後是一般元素、容器是整頁尺度或後面接 footer → `bottom`(控件列不收尾:後面接 footer = user 2026-11-29 定甲,整頁尺度沒有 footer = 2026-11-29 晚不開例外,出處與寫法住 `../../components/DataTable/data-table.spec.md`「分頁列(bar)規則」)
- 第 2 列(**Spatial 邊界**)= ③ 第 2 條「一整塊」(bounded region → 容器底)
- 第 3 列(**Spatial 邊界**)= ③ 第 6 條「自帶上下內距的清單」(unbounded region → 容器底)
- 第 4 列(**Spatial 邊界,上下對稱**)= ③ 第 1 條預設與第 5 條(貼內容的小容器後面沒有 footer、內容直接碰到它自己的框:看得見框的欄位 / 按鈕 `loose`,其餘與頂部同值;一串照 ③ 第 3 條,最後是「加一筆」那一排的有框按鈕也算一筆、不照第 5 條的 `loose`)

**「2026-11-27 改版」(列號對照第 1、4 列)**【把三題合成兩列的寫法 = AI 推導】:
1. **後面接 footer → `bottom`**,不看容器種類(T6 乙)。
2. **看得見框的欄位 / 按鈕直接碰到小容器自己的框 → `loose`**(T4 甲);沒有標頭、第一個是它們時頂也 `loose`,有標頭時照規則 2 仍 `tight`。
3. **沒有 footer 的對話框維持 48**(T7 甲)。

user 原話:(1)(3) 住 ④「細則與出處」,(2) 住 ③「出處」。**例外不動**(user 原話):Coachmark「「Coachmark 導覽提示」這個不要動，目前它的設計就是特化過也確認過的」(`../../components/Coachmark/coachmark.spec.md`;主體包在捲動區裡、footer 在捲動區外,維持 12);AI 面板決策卡「AI 面板的決策卡不要給我動，那就是已經定義好確認版型的東西了」(節錄,`../../components/AgentPanel/agent-decision-card.spec.md`)。容器怎麼認:後面接 footer 只認主體與 footer 同層(`[data-layout-body="hug"]` 之後同層有 `SurfaceFooter`);看得見框的控件認 `framed-control` 記號(「元件角色」),底看主體之後同層沒有 `SurfaceFooter`,頂看主體、它的父、祖父前面沒有 chrome 標頭;「加一筆」那一排不穿過(算一串的一筆)。

**Note:第 1 / 4 列怎麼分** —— 看容器自己,不列名單:會擋住頁面(modal)、或高度由視窗 / 版面欄決定(撐滿)→ 第 1 列;不擋頁面、高度由內容決定 → 第 4 列。例外:後面接 footer 的一般元素一律第 1 列(上面 1)。
- Dialog / Sheet body 的 48 是第 1 列的實作,**不是元件特例**;Popover 不擋頁面、內容預期短 → 第 4 列(`../../patterns/overlay-surface/overlay-surface.spec.md`「Popover 例外」)。
- 頁面上的卡片(不擋頁面、貼內容)四邊 `loose`(③ 第 1 條)。
- 表格 → 「**底部 chrome band**」(Alert / BulkActionBar / Status bar)= 第 2 列的 `loose`,band 裡有沒有 action 都一樣。
- **沒寫到的三種容器**(高度寫死、被 min-height 撐住、被 max-height 卡住而在捲動)【AI 推導 2026-11-11】:高度是元件自己寫的,不是視窗 / 版面欄給的 → 不擋頁面時照第 4 列(後面接 footer 的一般元素 = 48,例:OverlaySurface「內文捲動」);擋住頁面時照第 1 列;高度寫死成視窗高 = 視窗給的高,算撐滿。

本規則由 `scripts/gates/browser/layout-body-edges-invariant.mjs` 機械檢查(CI job `verify-browser-layout-edges`):**建置裡全部 story 逐則開、不靠清單**;開頁就看得到的容器直接量,另外點開三種入口打開的東西再量(`aria-haspopup="dialog"` 的觸發點、一般按鈕、`aria-haspopup="menu"` 選單裡的每個項目)。最後一個東西的角色與容器種類都從 DOM 判,md / lg 量「最後一個內容 → 容器底(捲動終點)」比對上表與「沒寫到的三種容器」;宣告的種類與量到的不符也紅。
- **量不到、要自己核對的**:滑過才打開的浮層(HoverCard / Tooltip)、右鍵選單、子選單、收起來的分頁 / 摺疊區裡的入口、浮層裡再點開的第二層、連結與非按鈕元素(整列可點的 `tr` / `div`)打開的浮層(完整清單在那支閘的檔頭)。
- 例外只住 `scripts/data/layout-body-edges-exceptions.json`(只准變少;新例外要帶 user 原話)。`scripts/gates/browser/header-content-sides-invariant.mjs` 另量登記的處所的左右與底。
- 第 4 列「與頂部同值」量成同一處量到的頂(上下對稱;頂本身對不對由 `scripts/gates/browser/header-first-gap-invariant.mjs` 依規則 2 判);標頭的分隔線被元件規格拿掉、容器之後沒有別的一塊時,頂照規則 2「適用範圍與量法三點」(2)從標頭內容的底量(例:`../../components/Calendar/calendar.spec.md`「「+N」清單浮層」);後面還有一塊也拿掉線的(例:決策卡的 footer)上下都量到那一塊的外框【AI 推導 2026-11-26】。

### 規則 5:橫排 Input Gap(固定不隨 density)

橫排並列的 input fields **固定 gap,不走 layout-space token**(其中的 8 不另開名字,判讀同規則 3「標題塊」那一句,user 152 決策頁第 15 題條件核准):

| 關聯性 | Gap | 範例 |
|---|---|---|
| 緊密相關(同一組值的起迄)| `gap-2`(8) | Sleep start ↔ Sleep end |
| 非緊密(不同組值並列)| `gap-4`(16) | Sleep 時段 ↔ Work 時段(互不相干、各有標籤的欄位各占一半 → `../../components/Columns/columns.spec.md`)|

**寫法**:帶間距的那一層用 `<fieldset>`,或寫 `role="group"` 並給 `aria-label`;裡面直接放輸入元件或 `Field` 都可以。一般 `<div>` 看不出是一組欄位,寫入檢查會擋。

**為什麼固定**:這是 field 級 micro-spacing,跟容器級 macro-spacing 是不同維度。Field gap 由**內容語意**決定(緊密 vs 獨立),不由 density 決定。

### 規則 6:Chrome 水平左右 padding(規則 1 specialization)

**所有 chrome 表面**(SurfaceHeader / SurfaceFooter / SurfaceBody / Sidebar header / FileViewer toolbar+filmstrip+InfoPanel header / app top bar / page header)**水平左右** padding 統一 `px-[var(--layout-space-loose)]`(md=16 / lg=24,density-aware)。

**為何 loose 而非 tight**:Chrome 是 surface 視覺邊界 + 內容呼吸區;`tight` 足夠 inline list item,chrome 需更穩定 anchor 讓 title / dismiss / actions 不貼邊(我們的做法;沒有附得出一手連結的世界級對照)。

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

**機械強制**:`check_layout_space_magic_numbers.sh` 只放行能用 JSX 結構證據證明的子集(只看帶這個間距的元素自己:開標籤、直屬子元素、子樹、祖先鏈;不看往下 / 往上幾行、不借同一行別的元素):inline item / control、semantic homogeneous list / list row、`role="toolbar"` control cluster、一排 Tag(`tag_row`,`../../components/Tag/tag.spec.md`「圓角與間距」)、一行字與它自己的圖示 / 色點(`inline_label`,`../../patterns/element-anatomy/item-anatomy.spec.md`「消費元件預設」prefix ↔ content)、一排 Button(`button-row`,`../../patterns/action-bar/action-bar.spec.md` 第五節)、直排骨架(`skeleton-lines`)、規則 5 的橫排欄位、標題塊的 8、③ 第 3 條「一串」的預設 8(縫寫 `gap-2`;單獨是貼著內容的面板主內容時不放行,那時縫是 `tight`)。各子集的結構證據只住 `utility-registry.json#/spacing/canonical_micro_geometry`。
- 其餘都 BLOCK:一般 `flex/grid/section gap-1/2`、同行還混有 `p-/m-/space-*` magic;不新增 CSS/UI token。
- `.css` 用同一份判定:同一塊宣告的 `display` / `align-items` / `gap` 先換成同義的 class 再判,同一個值不會在 `.tsx` 放行、在 `.css` 擋下。
- `check_escape_marker_abuse.sh` 共用同一 classifier,已被結構證明且不再繞 gate 的舊 micro marker 不消耗 ceiling。`check_tabs_content_chrome_body_double_gap.sh` Check 2 另抓「浮層 body 自身固定 macro gap」。
- 機器判不出的(這是並列還是 list?macro 還是 micro?)靠 **週期 LLM sweep**(`/design-system-audit` dim「layout-space macro 合規」)。

---

## 套規則決策表(具體查詢)

查值用「總原則」的**判準表**(「五條怎麼一起用」第 2 題下方);每一列的「細則」欄就是要看的規則。推導範例見下一節。

---

## 具體推導 walkthrough(6 範例)

### 範例 1:Dialog 內 form fields stack(Field A ↔ Field B)

- **走規則**:規則 3(兩元素之間 gap)
- **判親疏**:
  - bundled?(在元件 spec 裡寫成 bundle 嗎?) → **否**(consumer-composed)→ 跨範疇
  - functional 交互?A 不驅動 B,parallel siblings → **不相關**
- **答**:`loose`(16/24)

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

- ❌ **元素間 gap 硬寫 `gap-4`**:容器級 gap 走規則 3 token(`tight` / `loose`);固定 `gap-2` / `gap-4` 只限:規則 5 橫排 input、bundled family 自帶 canonical、標題塊的「上面是字 → 8」、總原則 ③ 第 3 條「一串」的預設 8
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

- `agent-panel.spec.md`
- `app-shell.spec.md`
- `calendar.spec.md`
- `coachmark.spec.md`
- `columns.spec.md`
- `data-table.spec.md`
- `description-list.spec.md`
- `dialog.spec.md`
- `empty.spec.md`
- `file-item.spec.md`
- `overlay-chrome-sizing.spec.md`
- `overlay-surface.spec.md`
- `pagination.spec.md`
- `popover.spec.md`
- `sheet.spec.md`
- `textarea.spec.md`
- `uiSize.spec.md`
- `width-container.spec.md`
