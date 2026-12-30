#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 1:水平 padding 「**左右內距由哪一層給，取決於哪一層要貼邊。** 讓內容對齊 `loose`，同一側只給一次。先看上表選擇元件、父層或每列。」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 4:底部 「同一段距離只由一層給:容器給內距,元件不再加外距去推容器。」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 1:水平 padding 「**內容要最大寬時**(表單、設定頁放在主區或右側面板等情境)，用 `WidthContainer` 置中，寬度公式和窄區塊的行為見 `../../components/WidthContainer/width-container.spec.md`「版面規則」。主區或右側面板原本由父層給左右內距時，改由 `WidthContainer` 給（BL-586，user 2026-12-16 採納甲 / A / 一，原話「表單內容確保符合我們一致的設計語言且不違背世界級的設計就照你建議」）。」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 1:水平 padding 「浮層中較窄的一頁若需限寬，`DialogBody`、`SheetBody` 或 `SurfaceBody` 已給左右內距，裡面的 `WidthContainer` 不再加一層（BL-630）。」
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceBody 「SurfaceBody 與 Dialog / Sheet 的 ScrollArea 內層(`DialogBody` / `SheetBody`)已給兩側 loose,一併把 `--width-container-px` 設成 0 —— 裡面的 `WidthContainer` 不再加自己的 loose,窄時兩側仍只有 body 那一個。」
 * @implements packages/design-system/src/components/WidthContainer/width-container.spec.md#版面規則 「**內容寬 = min(maxWidth, W − 2 × loose)**。」
 * @implements packages/design-system/src/components/WidthContainer/width-container.spec.md#版面規則 「W ≥ 門檻:內容停在 maxWidth、在區塊裡水平置中(左右留白相等,各 (W − maxWidth) / 2,一定 ≥ loose);W < 門檻:內容跟著縮,兩側固定 loose。」
 * @implements packages/design-system/src/components/WidthContainer/width-container.spec.md#版面規則 「WidthContainer 自己給兩側 `loose`,放進去的那一層(主區、側欄 body)**不再**寫 `px-[var(--layout-space-loose)]` —— 同一段距離只由一層給(規則 4 開頭那句的水平版)。」
 * @implements packages/design-system/src/components/WidthContainer/width-container.spec.md#版面規則 「公式不變:W = body 寬,內容寬 = min(maxWidth, W − 2 × loose)、門檻 = maxWidth + 2 × loose;窄於門檻兩側 = body 給的那一個 loose,寬於門檻在 body 裡置中。」
 * @implements packages/design-system/src/components/WidthContainer/width-container.spec.md#狀態疊加 「| 有 | 窄於門檻 | 內容 = W − 2 × loose,兩側固定 loose | 同左(面板常見寬度 320–560 多半落在這一格) | 同左;兩側只有 body 給的那一個 loose,WidthContainer 不再多加(視窗把對話框夾窄時落在這一格) |」
 * @implements packages/design-system/src/components/WidthContainer/width-container.spec.md#狀態疊加 「| 沒有(不包) | 不分寬窄 | 現況:填滿,左右由使用端那一層給 loose(規則 1) | 現況:填滿,左右由使用端那一層給 loose(`../AppShell/app-shell.spec.md`「Aside body padding」) | 現況(預設):填滿,左右由 body 給 loose |」
 * @implements packages/design-system/src/components/WidthContainer/width-container.spec.md#禁止事項 「❌ **放進自己寫了 `px-[var(--layout-space-loose)]` 的那一層** —— 窄的時候兩側變 2 × loose;WidthContainer 就是左右內距那一層。」
 * @implements packages/design-system/src/components/WidthContainer/width-container.spec.md#機械強制 「所在區塊 = 父層;放在浮層 body 裡(祖先宣告了 `--width-container-px`)= 往上第一個有左右內距的祖先,也就是 body 本身」
 * @implements packages/design-system/src/components/WidthContainer/width-container.spec.md#機械強制 「每次都跑對照組(把置中拿掉、把兩側內距拿掉(連所在區塊的一起)、所在區塊在現有內距上多一層 loose),沒紅 = 儀器失效」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#版面規則 「**放得下幾欄就排幾欄**:n 欄並排要 W ≥ n × 240 + (n − 1) × 左右間距。塊數比放得下的欄數少,就只排那幾欄、撐滿。」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#版面規則 「**放不下的換到下一列**:從左邊第一欄接著排,跟上一列一樣寬、對齊同一欄;落單的那塊不拉成整條寬(三塊:3 → 2 + 1 → 1)。」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#版面規則 「**門檻 = 2 × 240 + loose**(標準密度 496、寬鬆 504)。門檻由 token 算出來,不寫死 496。」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#版面規則 「**W ≥ 門檻:並排**,兩塊等寬 = (W − loose) / 2(一定 ≥ 240),中間左右空 loose。」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#版面規則 「**W < 門檻:上下排**,每塊 = W,中間上下空 loose —— 與並排時同一個值(決策頁留言「gap會維持對嗎？」的答案)。」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#版面規則 「**再窄也不水平溢出**:W 比 240 還窄時每塊 = W,不撐出捲動。」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#版面規則 「**左右間距換了,門檻跟著變**:同一條式子,不用另外設(左右 32 時兩欄門檻 = 512)。上下間距不影響門檻。」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#間距 「兩個方向各設各的,各自預設 `loose`:沒設的那個方向不受另一個影響。」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#間距 「| `loose-2x` | 32 / 48 | 會。由 `loose` 推出,不是另一個公開 token |」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#七個情境 「| — | 490 | 上下排,每塊 490(並排每塊只有 237) |」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#狀態疊加 「| 任一 | W < 240 | 上下排,每塊 = W,不溢出 | 同左 |」
 * @implements packages/design-system/src/components/Columns/columns.spec.md#機械強制 「每次都跑對照組(寫死兩欄、下限改小、間距拿掉、落單那塊拉滿、設的間距沒作用),沒紅 = 儀器失效」
 * @gate-contract
 *   保證: chrome 標頭底下那塊內容的左 / 右 / 底三邊照 layoutSpace.spec.md(頂邊 = 規則 2,由 header-first-gap-invariant.mjs 管;兩支合起來 = 四邊):
 *         左右(規則 1、6):容器內緣 → 內容外框 = loose(規則 1「任何內容左右 padding 最終 = loose」)。誰給這段內距從 DOM 判 pattern ——
 *           AB = 容器或包層給(有框元件自帶 / 純結構的父層管);C = 每一列自帶(列是一串同樣內距的兄弟),此時列本身必須貼齊容器(0),
 *           hover 底色才會貼邊(規則 1 C、「常見誤解」第 2 條)。
 *         底(規則 4):最後一個內容 → 容器底(有捲動 = 捲動終點)依最後一個東西的角色 —— bounded region = loose、unbounded region = 0、
 *           element:容器擋住頁面或高度撐滿 = bottom(48);容器不擋頁面、高度貼著內容 = 與頂部同值(同一處量到的頂,上下對稱;
 *           頂距本身對不對是規則 2 的事,由原閘判)。容器被 max-height 卡住而在捲動、高度寫死、被 min-height 撐住(規則 4 表沒逐字寫的三種)
 *           → 依規則 4「沒寫到的三種容器」(Note 的理由推導,【AI 推導】):不擋頁面、高度不是視窗 / 版面欄給的 = 與頂部同值。
 *           2026-11-11 前這三種一律紅「待規格」。
 *           原閘登記 centered 的格(內容在撐滿的容器裡垂直置中:AgentPanel 新對話空白頁、對話框主體只有空狀態):不套規則 4 的底 —— 垂直置中的狀態不是從上往下排到底的內容,
 *           不需要表示「內容結束了」的 bottom(user 2026-11-14 在 A5 成品頁的留言 ②);上下在不在可用範圍正中由原閘判。左右照舊 = loose。
 *           原閘登記 unframed 的格(無框容器裡的狀態:AppShell 整頁 404 / 403;2026-11-26 建時登記 centered,2026-11-28 改):底 = 2 × bottom
 *           (empty.spec.md「垂直定位」無框 → 頂部對齊 + 上下 2 × bottom;2026-11-28 user 選研究頁的甲)。左右照舊 = loose。
 *           【更正 2026-11-14】2026-11-13(A5)這一格期望底 = bottom 48(包層補了 pb-bottom),把空狀態往上推了 18 / 16px;留言 ② 問垂直置中的狀態為何還要 bottom(問句),AI 評估同意,改成不比底。
 *         盤點 = 原閘的 CASES(同一份,import;不在盤點裡的理由同原閘 NOT_COVERED),本檔只補每處的 SIDES 登記
 *         (最後一個東西的角色、容器種類、左右 pattern)。
 *   為何新增姊妹閘、不擴原閘(二擇一):原閘的名字與契約(規則 2 頂部)已被 ci.yml 註解、layoutSpace.spec.md、Sidebar / AppShell story 註解指名;
 *         左右與底的判準跟頂不同(規則 1 / 6 看誰給內距、規則 4 看最後一個東西 + 容器會不會擋頁 / 撐滿),拆開後紅燈直接指名是哪一條規則。
 *         盤點(CASES)、導航(openCase)、頁面端量具(pageKit)、角色判法(classifyFirst)全部從原閘 import —— 判法只有一個住所(M17),
 *         新增一處只改原閘 CASES + 本檔 SIDES(selftest 驗兩邊一一對應)。probeSides / classifyBox / bottomWant 另有一個使用者:
 *         data-table-filter-group-spacing-invariant.mjs 的 B(2026-11-14,巢狀篩選面板的收尾 = 與頂部同值)—— 改這三支時那支的 --selftest 也要跑。
 *   紅: 任一處任一邊與期望值差 > 0.5px → 指名 case / 密度 / 邊 / 數字 / 規則並 exit 1;
 *       DOM 判出的最後一個東西角色、容器種類、左右 pattern ≠ 登記 → 紅(範例換了內容或結構,照規則重推並更新 SIDES)。
 *   綠: 每一處左 / 右 / 底都等於規則值,md / lg 兩種密度。等元素本身出現、動畫跑完才量(openCase,不睡固定時間);重複跑恆等。
 *   量法(M32:量像素,不看 class):
 *     左右 = 結構內距:從內容外框一路往上到容器內緣,加總每層 padding + border + margin(auto margin 不算 —— 置中的版心寬不是規則 1 的內距);
 *            取看得見的東西裡最小的那個(= 內容欄的邊)。不量「字墨跑到哪」:一行短字、只有左邊有按鈕的列,右邊的空白不是內距。
 *            無框清單往裡找列裡的內容(清單本身看不見);只有字的包層量內容框(它自己的內距也是間距);分隔線不算內容;
 *            按鈕 / 連結裡的圖示或字量按鈕外框(元件邊緣是對齊線,透明按鈕的內距是元件自己的;頂邊沿用原閘的「看得見的圖示 / 字」)。
 *     底 = 收尾內距:最後一個東西(內容底最低的,按鈕同上量外框)往上加總每層 padding-bottom + border-bottom + margin-bottom(照 CSS 外距合併),
 *            同層後面看不見的佔位元素也算;撐滿高度的包層多出來的空白不算(那是容器比內容高,不是收尾內距)。
 *     容器種類(classifyBox):標頭所在的 role=dialog 是 modal(aria-modal、body 被鎖 pointer-events,或吃得到指標的一般 modal 遮罩蓋住對話框)= fill。其餘先直接量「高度是不是由內容決定」——
 *            內容那塊最後一個在流裡的子元素,下外距暫時 +20px,容器跟著長足 20 = hug(量完立即還原;同步排版、不等時間,
 *            挪的是外距不是字,與機器速度 / 字型無關)。沒跟著(版面給的高 / 寫死 / 被撐住 / 被上限卡住)才往下判:容器內緣底比收尾終點低
 *            (有多出來的空白)或內容在捲而高度不是被 max-height 卡住的 = fill;capped = 在捲且捲動容器到外殼之間有一層高度 = 它的 max-height;其餘 = hug。
 *            2026-11-11 前「多出來的空白 > 0.5」單獨就判 fill —— 那是代理(M37):PR #172 CI 上篩選面板 @md 容器貼著內容,卻因「加篩選」包層的行盒
 *            比按鈕低 1px 被判撐滿、期望 48 而假紅(按鈕基線落在圖示底 = 基線下 6px;包層 16px / 24px 那行的 strut 基線下,本機 6px、Arial / Helvetica 字距
 *            7px —— 本機換這兩個字型逐數重現 CI;【AI 推導】CI 的 Linux 主字型落到同一種字距)。--selftest 對照組把直接量拿掉,重現那筆假紅。
 *            pinned(2026-11-11 r3 審查拆出):不是 modal、但「多出來的空白」或「在捲」是因為內容那塊到外殼之間有一層高度寫死(computed height = px,
 *            且不等於視窗高)或被 min-height 撐住 —— 不再默默當撐滿套 48;期望值見 bottomWant(capped / pinned = 與頂部同值,規則 4「沒寫到的三種容器」)。
 *            【AI 推導】fill / hug / capped / pinned 這組分類是閘作者把規則 4 Note 落成量法的判準,規格沒逐字寫。
 *     期望值的 loose / tight / bottom 從容器(標頭之後那塊)computed `--layout-space-*` 讀(浮層鎖 md 照它讀到的算);頁面根 loose md = lg → 儀器失效。
 *     捲動位置(2026-11-13,與原閘同一步:pageKit.scrollBody / scrollOffset):量之前先把標頭之後那塊裡捲動過的容器捲回頂端,捲完讀回第一個內容所在各層的
 *            捲動位置,不是 0 → 儀器失效。本檔的「頂」(標頭底 → 第一個內容頂,規則 4「與頂部同值」拿它當期望值)跟原閘是同一個量、同一個前提:
 *            修前把視窗高換成 600,對話區「第一則是我方氣泡」那格的頂量到 −53 / −73(對話進頁自動捲到底)—— 那一格容器是 fill、期望值用 48 不用頂,所以沒有紅;
 *            換成不擋頁面、被上限卡住在捲的容器(capped),同一個數字就會變成「底應 −53」去指控產品。左右與底是結構內距(加總 padding / border / margin),不受捲動位置影響。
 *   --selftest:(a)判定表 —— 左 / 右 / 底各有該紅、該綠、儀器失效;沒捲在最上面 / 沒讀到捲動位置判儀器失效;容器種類(classifyBox)各形狀一列 + 對照組;
 *            置中的格不比底(底 0 / 48 都不在本閘紅、左右照舊紅;對照組拿掉 centered = A5 的判法,修後的底 0 必紅「應 48」);(b)SIDES 與 CASES 一一對應。
 *            真的造出溢出、在瀏覽器裡驗「不先捲 → 儀器失效 / 先捲到頂 → 綠」的對照住原閘的 --selftest (c)(同一組 pageKit 函式)。
 *   版心段(2026-12-16,BL-586;width-container.spec.md「版面規則」「狀態疊加」「機械強制」):
 *     保證: 有最大寬的內容(WidthContainer)內容寬 = min(maxWidth, 區塊寬 − 2 × loose);寬於門檻(maxWidth + 2 × loose)時在所在區塊水平置中;
 *           兩側一律 ≥ loose;窄於門檻兩側 = loose;拿掉上限 = 現況的填滿 body(兩側 = loose)。md / lg。
 *     盤點: 原始碼用到 `<WidthContainer` 的範例檔從 repo 掃(widthContainerStoryFiles,不手列)× 建置 index.json 裡它的每一則 story;
 *           每一則先開 md,畫出實例的再開 lg。檔在建置裡找不到、或一個實例都沒畫出來 → 儀器失效(不讀成通過)。
 *     量法: 每個實例四次 —— 現況 / 所在區塊壓到門檻 − 80 / 撐到門檻 + 160 / 拿掉上限;改 inline style 後同步排版再讀,量完逐一還原(不等時間,
 *           與機器速度無關)。區塊寬 = 所在區塊框線內緣、扣捲軸;左右 = 區塊內緣 → 內容框。所在區塊 = 父層;放在自帶 loose 的浮層 body 裡
           (祖先宣告了 --width-container-px,BL-630)= 往上第一個有左右內距的祖先(body 本身),中間沒有內距的包層跳過。
 *     紅: 任一格內容寬差 > 0.5 / 左右差 > 1 / 一側 < loose / 窄於門檻或拿掉上限時一側 ≠ loose → 指名 story、第幾個、密度、量法與數字。
 *     對照組(每次都跑,judgeWidthControls):撐寬時把置中拿掉、壓窄時把兩側內距拿掉(WidthContainer 與所在區塊都歸 0:浮層 body 裡 loose 是 body 給的)、
           壓窄時所在區塊在現有內距上多一層 loose —— 必須紅,沒紅 = 儀器失效。
     浮層 body(2026-12-19,BL-630;width-container.spec.md「狀態疊加」浮層 body 那一欄):WidthContainer 放進 DialogBody / SheetBody / SurfaceBody
           (彈出面板)時同一條判定(窄於門檻兩側 = loose = body 給的那一個)。浮層預設填滿、不包(理由見 spec「何時不用」第一列),
           沒有範例可靠,所以宣告 --width-container-px 的每一種 body 各開一則已經打開的範例(BODY_STORIES),把前面量過的 WidthContainer
           根節點放進 body 再量(plantWidthContainer)。對照組:body 拿掉宣告(= 兩側 2 × loose)必須紅,沒紅 = 儀器失效;
           原始碼宣告了、BODY_STORIES 沒寫由哪一則量,或寫了、原始碼卻沒宣告 → 紅。
 *     --selftest (c):判定表該綠 / 該紅 / 儀器失效各數列,對照組沒紅判儀器失效;突變(拿掉置中、內容寬、兩側 = loose 任一判定)selftest 必紅。
 *     花費(M32 第五題):多開「範例檔 story 數 × (1 + 有實例的那幾則)」次頁面,2026-12-16 為 7 個範例檔、41 則 story(md 41 次 + 有實例的 13 則再開 lg,約 54 次頁面載入);
 *           同一支已在 verify-browser-layout 跑,不另開 job。
 *   並排段(2026-12-19,BL-724;三塊以上與兩個方向的間距 2026-12-24;columns.spec.md「版面規則」「間距」「狀態疊加」「機械強制」):
 *     保證: 並排的幾塊(Columns)看那一區自己的寬(= Columns 這一層的內容框 W):放得下幾欄就排幾欄(n 欄 = n × 每塊下限 + (n − 1) × 左右間距,
 *           不超過塊數)、每欄等寬且 ≥ 下限(只剩一欄時 = W);放不下的換到下一列、對齊上一列同一欄;左右 / 上下間距 = 那個實例設的值,沒設 = loose;
 *           再窄也不水平溢出。md / lg。每塊下限從 packages/design-system/src/lib/content-block-width.ts 的 CONTENT_BLOCK_WIDTH_MIN 讀(讀不到 = 儀器失效),不在本檔寫 240。
 *     盤點: 原始碼用到 `<Columns` 的範例檔從 repo 掃(columnsStoryFiles,不手列)× 建置 index.json 裡它的每一則 story,同版心段的走法(forEachStoryUsing):
 *           每一則先開 md,畫出實例的再開 lg;檔在建置裡找不到、或一個實例都沒畫出來 → 儀器失效。
 *     量法: 每個實例 —— 現況 / 兩欄門檻的 + 4(標準密度 = 500)、剛好(每塊 = 下限)、− 1、− 6(標準密度 = 490)/ 三塊以上再加三欄門檻的 + 4、剛好、− 1(2 + 1)/ 200 寬;
 *           門檻用那個實例設的左右間距算。直接改 Columns 自己的 inline width 後同步排版再讀,量完逐一還原(不等時間,與機器速度無關)。
 *           上緣差 ≤ 0.5 = 同一列;左右間距 = 同一列後一塊左 − 前一塊右,上下間距 = 下一列最高的上緣 − 上一列最低的下緣;溢出 = 子元素框超出 Columns 內容框多少。
 *           設的值讀元件掛的 data-column-gap / data-row-gap:三個有名字的照那裡的 token 換成 px,數字 = px,CSS 長度放一把量尺讓瀏覽器換算;換不出來 = 儀器失效。
 *     紅: 排的欄數不對 / 並排的幾塊差 > 1 或一塊 < 下限 / 換列的沒對齊 / 左右或上下間距 ≠ 設的值 / 一欄時一塊 ≠ W / 溢出 > 0.5
 *         → 指名 story、第幾個、密度、量法與數字。現況那一格 W 離門檻 0.5 以內不判欄數(次像素,兩種都對),其餘照判。
 *     對照組(每次都跑,judgeColumnsControls):寫死兩欄(1fr 1fr)、下限改 200、左右間距拿掉、上下間距拿掉、落單那塊拉成整條寬、設的間距沒作用 —— 各綁在會現形的那一格,必須紅,沒紅 = 儀器失效。
 *     --selftest (d):判定表該綠 / 該紅 / 儀器失效各數列;對照組沒紅判儀器失效;每種弄壞法綁在會現形的那一格。
 *     為何擴這支、不另開閘(M32 第五題):走法(掃範例檔 × index.json × md / lg × openStory)與版心段同一份,
 *           兩段共用一次瀏覽器啟動與同一套開頁;另開一支要多一次建置新鮮度守衛、多一份 meta-test 與執行面登記,判法卻沒有任何不同。
 *     花費: 2026-12-19 為 3 個範例檔、9 則 story(md 9 次 + 有實例的 6 則再開 lg,約 15 次頁面載入);同一個 job,不另開。
 *   --static=<dir> 指定建置(對照組用);指定時不跑新鮮度守衛。
 */
import path from 'node:path'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { CASES, DEFAULT_VIEWPORT, NOT_COVERED, classifyFirst, expectedGap, installPageKit, openCase, srcFile } from './header-first-gap-invariant.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = path.resolve(staticArg ? staticArg.slice('--static='.length) : path.join(REPO, 'storybook-static'))
const TOL = 0.5
const DENSITIES = ['md', 'lg']
const ROLES = ['bounded', 'unbounded', 'element']

/**
 * 每一處的左右 / 底登記(2026-11-11 盤點時照規則推的;DOM 判出的 ≠ 登記 → 紅)。
 * last = 最後一個東西的角色;box = fill(擋住頁面或高度撐滿)/ hug(不擋頁面、貼著內容)/ capped(被 max-height 卡住在捲)/ pinned(高度寫死或被 min-height 撐住);
 * pattern = AB(容器 / 包層給左右內距)/ C(每一列自帶)。目前登記的處所沒有 capped / pinned(2026-11-11 盤點)。
 */
export const SIDES = {
  // 完整佈局範例點專案 / 收藏 / 查看更多後,主區只有一張有完整外框的表格 = bounded → 底 = loose(layoutSpace.spec.md 規則 4 第 2 列;不是第 1 列的 bottom,主區撐滿也一樣)
  'sidebar-child-project': { last: 'bounded', box: 'fill', pattern: 'AB' },
  'sidebar-favorite-project': { last: 'bounded', box: 'fill', pattern: 'AB' },
  'sidebar-more-project': { last: 'bounded', box: 'fill', pattern: 'AB' },
  'sidebar-dashboard-table': { last: 'bounded', box: 'fill', pattern: 'AB' },
  'sidebar-project-table': { last: 'bounded', box: 'fill', pattern: 'AB' },
  'appshell-active-sprint': { last: 'bounded', box: 'fill', pattern: 'AB' },
  'appshell-aside-issue': { last: 'element', box: 'fill', pattern: 'AB' },
  'appshell-readout': { last: 'element', box: 'fill', pattern: 'AB' },
  'appshell-rule-aside': { last: 'element', box: 'fill', pattern: 'AB' },
  'appshell-inbox-toolbar': { last: 'bounded', box: 'fill', pattern: 'AB' },
  'appshell-inbox-tabs-toolbar': { last: 'bounded', box: 'fill', pattern: 'AB' },
  'appshell-issue-detail': { last: 'element', box: 'fill', pattern: 'AB' },
  'template-dashboard': { last: 'bounded', box: 'fill', pattern: 'AB' },
  // 範本第二種版面(2026-12-16 BL-584,PrimaryHeaderApp.tsx#DashboardPage):與 template-dashboard 同一份主區結構(data-layout-body="fill"、px / pt = loose、只有一張有框的 DataTable)
  'template-primary-header-dashboard': { last: 'bounded', box: 'fill', pattern: 'AB' },
  'agentpanel-task-list': { last: 'bounded', box: 'fill', pattern: 'AB' },
  'header-single-row': { last: 'element', box: 'hug', pattern: 'AB' },
  'header-with-tabs': { last: 'element', box: 'hug', pattern: 'AB' },
  'fileviewer-info-panel': { last: 'element', box: 'fill', pattern: 'AB' },
  'dialog-body': { last: 'element', box: 'fill', pattern: 'AB' },
  // 主體只有空狀態(2026-11-27 H10):空狀態在撐滿的主體裡正中 → 底不套規則 4(原閘 centered),左右照 DialogBody 給 loose
  'dialog-empty-centered': { last: 'element', box: 'fill', pattern: 'AB' },
  // 跟著內容高的對話框主體只有空狀態(2026-12-12;empty.spec.md「垂直定位」判準第 1 條):modal → 撐滿 → 底 = bottom(= 空狀態上下各 bottom 的下半;修前 tight 必紅),左右照 DialogBody 給 loose
  'dialog-hug-empty': { last: 'element', box: 'fill', pattern: 'AB' },
  // 兩種設定對話框的空狀態(2026-12-01 BL-151):同上,底不套規則 4(原閘 centered);左右照 DialogBody / 右欄撐滿層給 loose
  'dialog-tab-empty-centered': { last: 'element', box: 'fill', pattern: 'AB' },
  'dialog-column-empty-centered': { last: 'element', box: 'fill', pattern: 'AB' },
  'sheet-body': { last: 'element', box: 'fill', pattern: 'AB' },
  'surface-body': { last: 'element', box: 'hug', pattern: 'AB' },
  'header-anatomy-surface': { last: 'element', box: 'fill', pattern: 'AB' }, // 真的 Dialog,擋住頁面 → 收尾 48(同 dialog-body;最後是欄位、後面接頁尾)
  'popover-inspector': { last: 'unbounded', box: 'hug', pattern: 'C' }, // 2026-11-28 改 Command 勾選清單(同 popover-list-region)
  'datatable-filter-panel': { last: 'element', box: 'hug', pattern: 'AB' },
  'fileitem-upload-manager': { last: 'element', box: 'hug', pattern: 'C' },
  'popover-list-region': { last: 'unbounded', box: 'hug', pattern: 'C' },
  // AgentPanel 對話區(2026-11-13):登記值 = 修後建置實跑量到的(不是照計畫預期填的)—— 面板高度撐滿、最後一個是代理訊息的工具列鈕 / 代理文字 / 空狀態說明字,
  // 左右由對話區(或空白頁的包層)給。空白頁的內容在包層裡垂直置中:左右量的是包層的結構內距(= loose);底不套規則 4(原閘 centered,
  // user 2026-11-14 在 A5 成品頁的留言 ②),上下由原閘驗「在可用範圍正中」。
  'agentpanel-chat-user-first': { last: 'element', box: 'fill', pattern: 'AB' },
  'agentpanel-chat-agent-first': { last: 'element', box: 'fill', pattern: 'AB' },
  'agentpanel-new-conversation': { last: 'element', box: 'fill', pattern: 'AB' },
  // 整頁 404 / 403 / 載入失敗(2026-11-26 建、2026-12-24 加載入失敗;2026-11-28 改貼上方,empty.spec.md「整頁狀態」第 4 點):主內容區撐滿、沒有外框 → 底 = 2 × bottom(原閘 unframed;
  // empty.spec.md「垂直定位」無框那一列),左右由包層給 loose(規則 1);最後一個東西是動作鈕(控件 = element)。原閘用 CASES body 指名主內容區(全域標頭的下一塊是整列),本檔量同一塊。
  'appshell-full-page-404': { last: 'element', box: 'fill', pattern: 'AB' },
  'appshell-full-page-403': { last: 'element', box: 'fill', pattern: 'AB' },
  'appshell-full-page-500': { last: 'element', box: 'fill', pattern: 'AB' },
  // DS 自動擺(2026-12-12 BL-392):看板分頁內容、右側面板還沒選只有空狀態 = 無框 → 底 2 × bottom(原閘 unframed;右側面板 BL-392 第一版登記置中,同日改靠上)
  'appshell-board-tab-empty': { last: 'element', box: 'fill', pattern: 'AB' },
  'appshell-aside-empty-top': { last: 'element', box: 'fill', pattern: 'AB' },
  // 側滑面板主體只有空狀態(2026-12-12;empty.spec.md「垂直定位」判準第 2 條):沒有底部列 = 無框 → 底 2 × bottom(原閘 unframed);
  // 有底部列 = 有框 → 置中、底不套規則 4(原閘 centered)。左右照 SheetBody 給 loose
  'sheet-empty-no-footer': { last: 'element', box: 'fill', pattern: 'AB' },
  'sheet-empty-with-footer': { last: 'element', box: 'fill', pattern: 'AB' },
  // 2026-12-12 規格核對必修:右側面板有底部區、主體只有空狀態 = 上下都是畫出來的邊 → 置中(原閘 centered,同有底部列的側滑面板);
  // 新對話空白頁在 1280×300 的矮視窗(原閘 centered + viewport;同一處、只換視窗高,左右與 1280×900 那一格同一套)
  'appshell-aside-empty-with-footer': { last: 'element', box: 'fill', pattern: 'AB' },
  'agentpanel-new-conversation-short': { last: 'element', box: 'fill', pattern: 'AB' },
}

/**
 * 純函式:規則 4 的期望值。top = 同一處量到的「標頭底 → 第一個內容頂」(規則 4 第 4 列「與頂部同值(值由元件自己的內距給)」= 上下對稱;
 * 頂距本身對不對是規則 2 的事,由原閘判)。
 * box = 'capped'(被 max-height 卡住而在捲動)/ 'pinned'(高度寫死或被 min-height 撐住)—— 規則 4 表沒逐字寫,照 Note 寫下的理由判
 * (layoutSpace.spec.md 規則 4「沒寫到的三種容器」【AI 推導】):48 只給擋住頁面(modal,classifyBox 先判成 fill)或高度由視窗 / 版面欄決定的容器;
 * 這兩種的高度是元件上的固定值或上下限、不擋頁面 → 與 Popover 同一邊 = 第 4 列,與頂部同值。2026-11-11 前 want = NaN,由 judge 紅「待規格」。
 * centered(原閘 CASES 登記的置中格)→ want = null:不套規則 4 的底(user 2026-11-14 在 A5 成品頁的留言 ②;上下在不在可用範圍正中由原閘判),judge 不比底。
 * unframed(原閘 CASES 登記的無框狀態格,整頁 404 / 403)→ want = 2 × bottom:empty.spec.md「垂直定位」無框 → 頂部對齊 + 上下 2 × bottom
 * (2026-11-28 user 選研究頁的甲;頂距由原閘比,本檔比底)。
 */
export function bottomWant({ last, box, top, centered, unframed = false, footer = false, framedControl = false }, t) {
  if (centered) return { want: null, rule: '置中的格不套規則 4 的底(垂直置中的狀態不需要表示「內容結束了」的 bottom;上下由 header-first-gap 驗在可用範圍正中)' }
  if (unframed) return { want: 2 * t.bottom, rule: '無框容器裡的狀態:empty.spec.md「垂直定位」無框 → 頂部對齊 + 上下 2 × bottom(「整頁狀態」第 4 點)' }
  if (last === 'bounded') return { want: t.loose, rule: '規則 4:bounded region → 容器底 = loose' }
  if (last === 'unbounded') return { want: 0, rule: '規則 4:unbounded region → 容器底 = 0(清單自帶 py)' }
  // 有框區塊自己的控件列(DataTable 分頁列,邊緣標記 control-row)是最後一塊 → tight(與上方工具列對稱;layoutSpace.spec.md 規則 4 表第 1 列):
  // 2026-11-29 BL-081(user 定甲)先做後面接 footer;2026-12-03 BL-082 起整頁尺度沒有 footer 也一樣(user 2026-11-29 晚選不開例外),撐滿或貼內容都一樣
  if (last === 'control-row') return { want: t.tight, rule: `規則 4:有框區塊自己的控件列(control-row)→ 容器底 = tight(${footer ? '後面接 footer:user 2026-11-29 定甲' : '沒有 footer:BL-082,user 2026-11-29 晚不開例外'})` }
  // 撐滿剩下高度的欄位(Field 根 data-field-fill,只由 layout-body-edges 認)是最後一個 → loose、不收尾,撐滿、貼內容、接不接 footer 都一樣
  // (layoutSpace.spec.md 總原則 ④ 不收尾清單 + ③ 第 2 條;0.1.0-beta.168 BL-775【AI 推導,依規則 ④ 理由】,修前 48)
  if (last === 'fill-field') return { want: t.loose, rule: '總原則 ④ 不收尾:撐滿剩下高度的欄位(data-field-fill)→ 容器底 = loose(BL-775)' }
  if (box === 'fill') return { want: t.bottom, rule: '規則 4:element → 容器底,容器擋住頁面或撐滿 = bottom' }
  // 2026-11-27 user 定 T6 乙 / T4(layoutSpace.spec.md 規則 4 表):後面接 footer 的一般元素 = bottom;沒有 footer、直接碰到貼內容小容器自己的框時,
  // 看得見框的欄位 / 按鈕 = loose,文字 / 勾選列維持與頂部同值(下面幾列)
  if (footer) return { want: t.bottom, rule: '規則 4:element → 容器底,後面接 footer = bottom(user 2026-11-27 T6 乙)' }
  if (framedControl) return { want: t.loose, rule: '規則 4:element → 容器底,直接碰到貼內容小容器自己的框、最後是看得見框的欄位 / 按鈕 = loose(user 2026-11-27 T4)' }
  if (box === 'hug') return { want: top, rule: `規則 4:element → 容器底,容器不擋頁面、貼著內容 = 與頂部同值(頂 ${top})` }
  if (box === 'capped') return { want: top, rule: `規則 4「沒寫到的三種容器」:被 max-height 卡住在捲、不擋頁面、高度不是視窗 / 版面欄給的 = 與頂部同值(頂 ${top})` }
  if (box === 'pinned') return { want: top, rule: `規則 4「沒寫到的三種容器」:高度寫死或被 min-height 撐住、不擋頁面、高度不是視窗 / 版面欄給的 = 與頂部同值(頂 ${top})` }
  return { want: NaN, rule: `容器種類 ${box} 不在判定表裡` }
}

/** 內容加高多少去量「容器跟不跟著長」(probeSides 的 followStep 由 measureCase 傳這個值,判定也用它 —— 同一個數字一個住所)。 */
export const FOLLOW_STEP = 20

/**
 * 純函式:容器種類。modal 先判(不變)。接著看直接量的性質:內容加高 FOLLOW_STEP,容器跟著長 grow = FOLLOW_STEP → 高度由內容決定 = hug。
 * 沒長足(版面給的高只讓出多出來的空白、寫死 / 被撐住 / 被上限卡住都長不足)→ 才看多出來的空白(fill / pinned)與捲動(capped / pinned / fill)。
 * grow 量不到 → null(judge 判儀器失效;沒量到不得默默退回「多出來的空白」那個代理)。
 * byFollow: false 只給 --selftest 對照組:拿掉直接量 = 2026-11-11 前的舊判法(多出來的空白 > 0.5 就撐滿),證明它重現 CI 的假紅。
 */
export function classifyBox({ modal, grow, free, scrolls, capped, pinned, viewportTall = false }, { byFollow = true } = {}) {
  if (modal) return 'fill'
  if (byFollow) {
    if (!Number.isFinite(grow)) return null
    if (Math.abs(grow - FOLLOW_STEP) <= TOL) return 'hug'
    // 看得見的那一塊高 = 視窗高、內容加高它不長 → 高度是視窗給的 = 撐滿(layoutSpace.spec.md 規則 4「沒寫到的三種容器」末句
    // 「高度寫死成視窗高 = 視窗給的高,仍算撐滿」)。內容剛好填滿(例:h-screen 的行事曆頁,月曆 h-full)時沒有多出來的空白、也不捲,
    // 下面那條會誤判成貼內容(2026-11-29 BL-073 實跑:行事曆範例外層宣告 fill 被判 hug)。viewportTall 只有 layout-body-edges 的量具會帶,本檔的 SIDES 不帶、判法不變
    if (viewportTall && Math.abs(grow) <= TOL) return 'fill'
  }
  return free > 0.5 ? (pinned ? 'pinned' : 'fill')
    : scrolls ? (capped ? 'capped' : pinned ? 'pinned' : 'fill')
      : 'hug'
}

/**
 * 純函式:[{ id, density, declared, last, first, box, pattern, left, right, bottom, rowLeft, rowRight, loose, tight, bottom token, rootLoose, err }]
 * → 不符合的訊息清單(呼叫端與 selftest 共用)。
 */
export function judge(rows) {
  const failures = []
  for (const r of rows) {
    const where = `${r.id} @${r.density}`
    if (r.err) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} ${r.err}`); continue }
    if (!(r.loose > 0) || !(r.tight > 0) || !(r.bottomToken > 0)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到 --layout-space-loose / tight / bottom`); continue }
    // 捲動位置(2026-11-13,同原閘):「頂」只在第一個內容所在的每一層捲動區都捲在最上面時才量得到。沒讀到 / 不是 0 → 儀器失效,這一格不再往下判
    if (!Number.isFinite(r.scrolled)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 沒讀到第一個內容所在捲動區的捲動位置(量的時候有沒有捲在最上面不知道)`); continue }
    if (r.scrolled > TOL) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 第一個內容所在的捲動區沒有捲在最上面(量的當下捲動位置 ${r.scrolled}px,這時量到的頂 ${r.top}px 不能用)—— 規則 4「與頂部同值」拿頂當期望值;這是量測沒對好,不是產品的問題`); continue }
    if (![r.left, r.right, r.bottom, r.top].every(Number.isFinite) || !ROLES.includes(r.last) || !r.box || !r.pattern) {
      failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 沒量到左 / 右 / 底 / 頂、角色或容器種類(左 ${r.left} / 右 ${r.right} / 底 ${r.bottom} / 頂 ${r.top} / 最後 ${r.last} / 容器 ${r.box}:內容加高 ${FOLLOW_STEP}px 容器長 ${r.grow})`)
      continue
    }
    const d = r.declared ?? {}
    if (r.last !== d.last) failures.push(`${where} 最後一個東西的角色 = ${r.last}(${r.lastDesc ?? '?'}),登記的是 ${d.last} —— 內容換了,照規則 4 重推底距並更新 SIDES`)
    if (r.box !== d.box) failures.push(`${where} 容器種類 = ${r.box}(內容加高 ${FOLLOW_STEP}px 容器長 ${r.grow ?? '?'}、多出來的空白 ${r.free ?? '?'}px、modal ${r.modal ?? '?'}、捲動 ${r.scrolls ?? '?'}),登記的是 ${d.box} —— 照規則 4 第 1 / 4 列重推`)
    if (r.pattern !== d.pattern) failures.push(`${where} 左右內距的 pattern = ${r.pattern}(給內距的是 ${r.owner ?? '?'}),登記的是 ${d.pattern} —— 照規則 1 重推`)
    const t = { loose: r.loose, tight: r.tight, bottom: r.bottomToken }
    if (Math.abs(r.left - t.loose) > TOL) failures.push(`${where} 左 = ${r.left}px,應 ${t.loose}(規則 1 / 6:內容左右 = loose;最左的內容 = ${r.leftDesc ?? '?'})`)
    if (Math.abs(r.right - t.loose) > TOL) failures.push(`${where} 右 = ${r.right}px,應 ${t.loose}(規則 1 / 6:內容左右 = loose;最右的內容 = ${r.rightDesc ?? '?'})`)
    if (r.pattern === 'C' && (Math.abs(r.rowLeft ?? NaN) > TOL || Math.abs(r.rowRight ?? NaN) > TOL)) failures.push(`${where} 每列自帶內距(pattern C),列本身離容器 左 ${r.rowLeft} / 右 ${r.rowRight}px,應 0(規則 1 C:列貼齊容器,hover 底色才貼邊)`)
    const { want, rule } = bottomWant(r, t)
    if (want === null) continue // 置中的格:不比底(bottomWant 的 centered;上下由原閘驗)
    if (!Number.isFinite(want)) failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 底的期望值算不出來(${rule})`)
    else if (Math.abs(r.bottom - want) > TOL) failures.push(`${where} 底 = ${r.bottom}px,應 ${want}(${rule};最後一個東西 = ${r.lastDesc ?? '?'}${r.pinned ? `;${r.pinned}` : ''})`)
  }
  // 密度有沒有套上看頁面根(同原閘):浮層刻意鎖 md 時兩密度同值是正確的
  for (const id of new Set(rows.map((r) => r.id))) {
    const looses = rows.filter((r) => r.id === id && (r.rootLoose ?? r.loose) > 0).map((r) => r.rootLoose ?? r.loose)
    if (looses.length === DENSITIES.length && new Set(looses).size === 1) failures.push(`${INSTRUMENT_FAIL_MARKER}:${id} 兩種密度在頁面根讀到同一個 loose(${looses[0]})—— 密度沒套上`)
  }
  return failures
}

function selftest() {
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest:${msg}`); ok = false } }
  const T = { md: { loose: 16, tight: 12, bottomToken: 48, rootLoose: 16 }, lg: { loose: 24, tight: 16, bottomToken: 48, rootLoose: 24 } }
  const firstOf = (id) => CASES.find((c) => c.id === id)?.role ?? 'element'
  // 一格量測:預設 = 照登記、照該格自己讀到的 token 算出的期望值;over 蓋掉要測的欄位
  // 頂距預設 = 規則 2 對盤點登記的第一個東西的值(原閘綠的狀態)
  // centered 照 measureCase 的做法從原閘 CASES 帶進來;置中的格底不比(want = null),預設給修後實量的 0
  const row = (id, density, over = {}) => {
    const s = SIDES[id] ?? { last: 'element', box: 'hug', pattern: 'AB' }
    const r = { id, density, declared: s, last: s.last, box: s.box, pattern: s.pattern, ...T[density], rowLeft: 0, rowRight: 0, lastDesc: 'x', scrolled: 0, centered: CASES.find((c) => c.id === id)?.centered, unframed: CASES.find((c) => c.id === id)?.unframed, ...over }
    const t = { loose: r.loose, tight: r.tight, bottom: r.bottomToken }
    const top = 'top' in over ? over.top : expectedGap(firstOf(id), t)
    return { left: r.loose, right: r.loose, ...r, top, bottom: 'bottom' in over ? over.bottom : (bottomWant({ ...r, top }, t).want ?? 0) }
  }
  // (b) 登記 parity
  const caseIds = CASES.map((c) => c.id)
  expect(caseIds.every((id) => SIDES[id]), `CASES 裡沒有 SIDES 登記的:${caseIds.filter((id) => !SIDES[id]).join(', ')}`)
  expect(Object.keys(SIDES).every((id) => caseIds.includes(id)), `SIDES 裡多出 CASES 沒有的:${Object.keys(SIDES).filter((id) => !caseIds.includes(id)).join(', ')}`)
  expect(Object.values(SIDES).every((s) => ROLES.includes(s.last) && /^(fill|hug|capped|pinned)$/.test(s.box) && /^(AB|C)$/.test(s.pattern)), 'SIDES 欄位值只能是 last ∈ 角色、box ∈ fill / hug / capped / pinned、pattern ∈ AB / C')
  // (a) 判定表 —— 修後形狀(每處照登記、期望值)必綠
  const good = caseIds.flatMap((id) => DENSITIES.map((d) => row(id, d)))
  expect(judge(good).length === 0, `照規則的形狀應綠,實得 ${JSON.stringify(judge(good))}`)
  // 左:表格包層改 tight(md 12 / lg 16)必紅;右:內容貼右邊(0)必紅;左右沒量到 = 儀器失效
  const leftTight = judge(['md', 'lg'].map((d) => row('sidebar-child-project', d, { left: T[d].tight })))
  expect(leftTight.length === 2 && leftTight.every((s) => s.includes('左 =') && s.includes('規則 1 / 6')), `左改 tight 應兩密度都紅,實得 ${JSON.stringify(leftTight)}`)
  const rightFlush = judge([row('appshell-readout', 'md', { right: 0 })])
  expect(rightFlush.some((s) => s.includes('右 = 0px')), `右貼邊應紅,實得 ${JSON.stringify(rightFlush)}`)
  expect(judge([row('x', 'md', { left: NaN })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '左沒量到應判儀器失效')
  expect(judge([row('x', 'md', { right: undefined })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '右沒量到應判儀器失效')
  // pattern C:列本身沒貼齊容器(清單容器又加了內距 → hover 底色縮一圈)必紅;登記 C 卻判出 AB(內距寫在清單容器上)必紅
  expect(judge([row('popover-list-region', 'md', { rowLeft: 8, rowRight: 8 })]).some((s) => s.includes('規則 1 C')), '列沒貼齊容器應紅')
  expect(judge([row('fileitem-upload-manager', 'md', { pattern: 'AB' })]).some((s) => s.includes('pattern = AB')), 'pattern 與登記不符應紅')
  // 底:四種角色 / 容器各一格該紅
  expect(judge([row('sidebar-child-project', 'md', { bottom: 12 })]).some((s) => s.includes('bounded region → 容器底 = loose')), '表格 → 底用 tight 應紅(規則 4 第 2 列)')
  expect(judge([row('fileviewer-info-panel', 'lg', { bottom: 24 })]).some((s) => s.includes('撐滿 = bottom')), '撐滿的面板最後是欄位 → 底只有 loose 應紅(規則 4 第 1 列)')
  expect(judge([row('dialog-body', 'md', { bottom: 12 })]).some((s) => s.includes('撐滿 = bottom')), 'modal 最後是文字 → 底只有 tight 應紅(規則 4 第 1 列)')
  expect(judge([row('surface-body', 'md', { bottom: 48 })]).some((s) => s.includes('與頂部同值')), '貼內容的浮層收尾給 48 應紅(規則 4 第 4 列)')
  expect(judge([row('popover-list-region', 'md', { bottom: 8 })]).some((s) => s.includes('unbounded region → 容器底 = 0')), '清單收尾多了內距應紅(規則 4 第 3 列)')
  expect(judge([row('x', 'md', { bottom: NaN })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '底沒量到應判儀器失效')
  // 置中的格(原閘 centered;user 2026-11-14 在 A5 成品頁的留言 ②):底不套規則 4 —— 修後實量 0 綠;A5 建置的 48 也不在本閘紅(上下由原閘驗在可用範圍正中);
  // 左右照舊(改 tight 必紅);底沒量到照樣儀器失效。對照組:拿掉 centered(= A5 的判法:撐滿 → 第 1 列 48)→ 修後的底 0 必紅「應 48」,證明這一支真的在起作用
  const CENTERED = CASES.filter((c) => c.centered).map((c) => c.id)
  expect(JSON.stringify([...CENTERED].sort()) === JSON.stringify(['agentpanel-new-conversation', 'agentpanel-new-conversation-short', 'appshell-aside-empty-with-footer', 'dialog-column-empty-centered', 'dialog-empty-centered', 'dialog-tab-empty-centered', 'sheet-empty-with-footer']), `置中的格應是新對話空白頁(1280×900 與 1280×300 兩格)、對話框主體只有空狀態、兩種設定對話框的空狀態(BL-151)、有底部列的側滑面板、有底部區的右側面板(2026-12-12;與原閘同一份登記;整頁 404 / 403 2026-11-28 起、沒有底部區的右側面板 2026-12-12 起是 unframed),實得 ${CENTERED.join(', ')}`)
  for (const id of CENTERED.filter((x) => !x.startsWith('agentpanel-new-conversation'))) {
    expect(judge(DENSITIES.map((d) => row(id, d, { bottom: 0 }))).length === 0, `${id} 置中的格底 0 應綠`)
    expect(judge([row(id, 'md', { left: 12 })]).some((s) => s.includes('左 = 12px')), `${id} 左改 tight 應紅`)
  }
  // 整頁 404 / 403(2026-11-28 起原閘登記 unframed;empty.spec.md「垂直定位」無框 → 上下 2 × bottom):底 = 96 綠;改回置中的底 0、規則 4 第 1 列的 48 都紅「無框」;
  // 左改 tight 紅;對照組:拿掉 unframed(= 當一般撐滿容器)→ 修後的底 96 紅「應 48」,證明這一支真的在起作用
  const UNFRAMED = CASES.filter((c) => c.unframed).map((c) => c.id)
  expect(JSON.stringify([...UNFRAMED].sort()) === JSON.stringify(['appshell-aside-empty-top', 'appshell-board-tab-empty', 'appshell-full-page-403', 'appshell-full-page-404', 'appshell-full-page-500', 'sheet-empty-no-footer']), `無框的格應是整頁 404 / 403 / 載入失敗、看板分頁、右側面板、沒有底部列的側滑面板只有空狀態(BL-392 / 2026-12-12;與原閘同一份登記),實得 ${UNFRAMED.join(', ')}`)
  for (const id of UNFRAMED) {
    expect(judge(DENSITIES.map((d) => row(id, d, { bottom: 96 }))).length === 0, `${id} 無框的格底 96 應綠,實得 ${JSON.stringify(judge(DENSITIES.map((d) => row(id, d, { bottom: 96 }))))}`)
    for (const b of [0, 48]) expect(judge(DENSITIES.map((d) => row(id, d, { bottom: b }))).filter((s) => s.includes(`底 = ${b}px,應 96`) && s.includes('無框')).length === DENSITIES.length, `${id} 無框的格底 ${b} 應兩密度都紅「應 96 … 無框」`)
    expect(judge([row(id, 'md', { left: 12 })]).some((s) => s.includes('左 = 12px')), `${id} 左改 tight 應紅`)
    expect(judge([row(id, 'md', { unframed: false, bottom: 96 })]).some((s) => s.includes('底 = 96px,應 48')), `${id} 拿掉 unframed 時底 96 應紅「應 48」(證明 unframed 這一支在起作用)`)
  }
  expect(judge(DENSITIES.map((d) => row(CENTERED[0], d, { bottom: 0 }))).length === 0, `置中的格底 0 應綠,實得 ${JSON.stringify(judge(DENSITIES.map((d) => row(CENTERED[0], d, { bottom: 0 }))))}`)
  expect(judge(DENSITIES.map((d) => row(CENTERED[0], d, { bottom: 48 }))).length === 0, '置中的格底 48 不在本閘紅(上下由原閘驗在可用範圍正中)')
  expect(judge([row(CENTERED[0], 'md', { left: 12 })]).some((s) => s.includes('左 = 12px')), '置中的格左右仍照規則 1 / 6:左改 tight 應紅')
  expect(judge([row(CENTERED[0], 'md', { bottom: NaN })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '置中的格底沒量到仍判儀器失效')
  const asA5 = judge([row(CENTERED[0], 'md', { centered: false, bottom: 0 })])
  expect(asA5.some((s) => s.includes('底 = 0px,應 48')), `拿掉 centered(A5 的判法)時修後的底 0 應紅「應 48」,實得 ${JSON.stringify(asA5)}`)
  // 登記不符:最後一個東西換了角色 / 容器種類換了 → 紅(即使距離照新角色算是對的)
  expect(judge([row('sidebar-child-project', 'md', { last: 'element', bottom: 48 })]).some((s) => s.includes('登記的是 bounded')), '最後一個東西角色與登記不符應紅')
  expect(judge([row('surface-body', 'md', { box: 'fill', bottom: 48 })]).some((s) => s.includes('容器種類 = fill')), '容器種類與登記不符應紅')
  // 儀器失效:err / token 讀不到 / 密度沒套上
  expect(judge([{ id: 'x', density: 'md', err: '找不到標頭' }]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '找不到標頭應判儀器失效')
  expect(judge([row('x', 'md', { bottomToken: NaN })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '讀不到 --layout-space-bottom 應判儀器失效')
  expect(judge([row('appshell-readout', 'md'), row('appshell-readout', 'lg', { ...T.md, left: 16, right: 16 })]).some((s) => s.includes('密度沒套上')), '兩密度頁面根同 loose 應判儀器失效')
  // 浮層鎖 md:頁面根不同、浮層裡同值 → 期望照浮層讀到的值,綠
  const locked = [row('popover-inspector', 'md'), row('popover-inspector', 'lg', { ...T.md, rootLoose: 24 })]
  expect(judge(locked).length === 0, `浮層鎖 md 應綠,實得 ${JSON.stringify(judge(locked))}`)
  // 與頂部同值 = 閘的量法取同一處量到的頂(上下對稱;頂本身對不對由原閘的規則 2 判):頂 0 → 收尾 0 綠;頂 0 收尾 12 紅
  // (只驗判定函式的對稱性;不代表任何「頂 0」的元件走這支閘 —— 決策卡無分隔線標頭的量法不同(從標頭內容的底量,layoutSpace.spec.md 規則 2
  //  「適用範圍與量法三點」(2)),在原閘 NOT_COVERED、由 agent-decision-card-validation-invariant.mjs 的 G 系列守)
  expect(judge([row('surface-body', 'md', { top: 0, bottom: 0 })]).length === 0, '貼內容的容器頂 0 收尾 0 應綠(上下對稱)')
  expect(judge([row('surface-body', 'md', { top: 0, bottom: 12 })]).some((s) => s.includes('與頂部同值(頂 0)')), '貼內容的容器頂 0 收尾 12 應紅')
  expect(judge([row('x', 'md', { top: NaN })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '頂沒量到應判儀器失效(與頂部同值無從比)')
  // 捲動位置(2026-11-13):第一個內容所在的捲動區沒捲在最上面時量到的頂不能用 → 儀器失效,而且不得有任何一行拿那個頂去指控產品。
  // 形狀 = 不擋頁面、被上限卡住在捲的容器(capped),頂被捲成 −53(修前視窗高 600 時對話區量到的數字):沒有這條守衛會紅「底 = 12px,應 -53」
  const cappedShape = { declared: { last: 'element', box: 'capped', pattern: 'AB' }, box: 'capped' }
  const scrolledCapped = judge([row('surface-body', 'md', { ...cappedShape, top: -53, bottom: 12, scrolled: 65 })])
  expect(scrolledCapped.length === 1 && scrolledCapped[0].includes(INSTRUMENT_FAIL_MARKER) && scrolledCapped[0].includes('沒有捲在最上面'), `沒捲在最上面應只判儀器失效、不指控產品,實得 ${JSON.stringify(scrolledCapped)}`)
  expect(judge([row('surface-body', 'md', { ...cappedShape, top: 12, bottom: 12, scrolled: 0 })]).length === 0, '同一格捲回頂端(讀回 0、頂 12、底 12)應綠')
  const noScrollRead = judge([row('surface-body', 'md', { scrolled: undefined })])
  expect(noScrollRead.length === 1 && noScrollRead[0].includes(INSTRUMENT_FAIL_MARKER) && noScrollRead[0].includes('沒讀到'), `沒讀到捲動位置應判儀器失效(不准默默當成 0),實得 ${JSON.stringify(noScrollRead)}`)
  // 規則 4「沒寫到的三種容器」(layoutSpace.spec.md,2026-11-11【AI 推導】):被 max-height 卡住在捲 / 高度寫死 / 被 min-height 撐住,
  // 不擋頁面、高度不是視窗 / 版面欄給的 → 與頂部同值。兩面:收尾 = 頂 → 綠;收尾給 48(當成撐滿)→ 紅,訊息指名這一條。
  // 登記要寫成 capped / pinned 本身(不得登記成 hug 蒙混:容器種類與登記不符照樣紅)。2026-11-11 前這三種一律紅「待規格」。
  const asCapped = { declared: { last: 'element', box: 'capped', pattern: 'AB' }, box: 'capped' }
  const asPinned = { declared: { last: 'element', box: 'pinned', pattern: 'AB' }, box: 'pinned', pinned: '<div> height 280px' }
  const asMin = { declared: { last: 'element', box: 'pinned', pattern: 'AB' }, box: 'pinned', pinned: '<div> min-height 120px' }
  for (const [what, over] of [['被 max-height 卡住在捲', asCapped], ['高度寫死', asPinned], ['被 min-height 撐住', asMin]]) {
    const sym = judge(DENSITIES.map((d) => row('surface-body', d, { ...over, top: T[d].tight, bottom: T[d].tight })))
    expect(sym.length === 0, `${what}、收尾 = 頂應綠(與頂部同值),實得 ${JSON.stringify(sym)}`)
    const as48 = judge([row('surface-body', 'md', { ...over, top: 12, bottom: 48 })])
    expect(as48.some((s) => s.includes('底 = 48px,應 12') && s.includes('沒寫到的三種容器')) && !as48.some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), `${what}、收尾給 48 應紅並指名「沒寫到的三種容器」,實得 ${JSON.stringify(as48)}`)
    const asHug = judge([row('surface-body', 'md', { ...over, declared: { last: 'element', box: 'hug', pattern: 'AB' }, top: 12, bottom: 12 })])
    expect(asHug.some((s) => s.includes(`容器種類 = ${over.box}`) && s.includes('登記的是 hug')), `${what} 登記成 hug 應紅(登記不符),實得 ${JSON.stringify(asHug)}`)
  }
  // 判定表外的容器種類 → 儀器失效(不得默默放行)
  expect(judge([row('surface-body', 'md', { box: 'mystery', declared: { last: 'element', box: 'mystery', pattern: 'AB' } })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '判定表外的容器種類應判儀器失效')
  // 容器種類(classifyBox)= 直接量「容器跟不跟著內容」。ci = PR #172 CI(5db512f2)篩選面板 @md 量到的形狀:多出來的空白 1px、不 modal、不捲、頂 12 / 底 12
  const ci = { modal: false, free: 1, scrolls: false, capped: false, pinned: null }
  const panel = (sig, opt) => row('datatable-filter-panel', 'md', { box: classifyBox(sig, opt), top: 12, bottom: 12, ...sig })
  const B = (sig) => classifyBox({ ...ci, ...sig })
  // 多 1px 空白、但內容加高 20 容器跟著長足 20 → hug,整格綠(該綠)
  const follow = judge([panel({ ...ci, grow: 20 })])
  expect(B({ grow: 20 }) === 'hug' && follow.length === 0, `多 1px 空白但跟著內容長足 → hug 應綠,實得 ${B({ grow: 20 })} / ${JSON.stringify(follow)}`)
  // 撐滿外殼:版面給的高,內容加高也不動 → fill;登記 hug 的面板量到這種形狀必紅(該紅)
  const shell = judge([panel({ ...ci, free: 600, grow: 0 })])
  expect(B({ free: 600, grow: 0 }) === 'fill' && shell.some((s) => s.includes('容器種類 = fill')), `撐滿外殼應判 fill 並紅,實得 ${JSON.stringify(shell)}`)
  // 撐滿外殼只多 1px(版面給的高;flex 子項 min-height:auto —— 內容加高 20 外殼只讓出 19)→ fill:多出來的空白跟 CI 那格同樣 1px,差別只在跟不跟著內容
  expect(B({ grow: 19 }) === 'fill', `外殼只多 1px、長 19 應判 fill,實得 ${B({ grow: 19 })}`)
  // 被 min-height 撐住(多出來的空白先被吃掉才長)→ pinned;被上限卡住在捲 → capped;modal 不看跟隨 → fill
  expect(B({ grow: 19, pinned: '<div> min-height 120px' }) === 'pinned', '被 min-height 撐住、長不足應判 pinned')
  expect(B({ free: 0, scrolls: true, capped: true, grow: 0 }) === 'capped', '被上限卡住在捲應判 capped')
  expect(B({ modal: true, grow: 20 }) === 'fill', 'modal 即使跟著內容也判 fill(modal 判定不變)')
  // 跟隨量不到 → 儀器失效,不得默默退回「多出來的空白」代理
  const blind = judge([panel({ ...ci, grow: NaN })])
  expect(B({ grow: NaN }) === null && blind.some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), `跟隨量不到應判儀器失效,實得 ${JSON.stringify(blind)}`)
  // 對照組:拿掉直接量(byFollow: false = 舊判法「多出來的空白 > 0.5 就撐滿」),同一格量測必須重現 CI 那兩行假紅
  const legacy = judge([panel({ ...ci, grow: 20 }, { byFollow: false })])
  expect(legacy.some((s) => s.includes('容器種類 = fill') && s.includes('多出來的空白 1px') && s.includes('登記的是 hug')) && legacy.some((s) => s.includes('底 = 12px,應 48')),
    `對照組(舊判法)應重現 CI 假紅「容器種類 = fill … 登記的是 hug」+「底 = 12px,應 48」,實得 ${JSON.stringify(legacy)}`)
  // (c) 版心段(2026-12-16,BL-586):judgeWidthContainer 判定表 —— maxWidth 640;md loose 16 → 門檻 672、lg loose 24 → 門檻 688
  const W = (over) => ({ story: 'wc', index: 0, density: 'md', pass: 'as-is', maxWidth: 640, loose: 16, region: 832, content: 640, left: 96, right: 96, ...over })
  const wcGreen = [
    ['寬於門檻:停在 640、置中', W({ pass: 'wide' })],
    ['剛好等於門檻:兩側 = loose', W({ region: 672, content: 640, left: 16, right: 16 })],
    ['窄於門檻(面板 360):兩側 = loose、內容跟著縮', W({ region: 360, content: 328, left: 16, right: 16 })],
    ['窄於門檻 @lg:兩側 = 24', W({ density: 'lg', loose: 24, pass: 'narrow', region: 360, content: 312, left: 24, right: 24 })],
    ['拿掉上限 = 填滿、兩側 = loose', W({ pass: 'uncapped', region: 832, content: 800, left: 16, right: 16 })],
    ['左右差 1px 以內(奇數像素)算置中', W({ region: 833, content: 640, left: 96, right: 97 })],
  ]
  for (const [what, r] of wcGreen) { const f = judgeWidthContainer([r]); expect(f.length === 0, `版心「${what}」應綠,實得 ${JSON.stringify(f)}`) }
  const wcRed = [
    ['置中拿掉(靠左)', W({ pass: 'wide', left: 16, right: 176 }), '差'],
    ['兩側內距拿掉(窄)', W({ pass: 'narrow', region: 592, content: 592, left: 0, right: 0 }), '內容寬'],
    ['外層多一層 loose(窄,兩側 2 × loose)', W({ pass: 'narrow', region: 592, content: 528, left: 32, right: 32 }), '兩側應 = loose'],
    ['拿掉上限卻還停在 640', W({ pass: 'uncapped', region: 832, content: 640, left: 96, right: 96 }), '拿掉上限'],
    ['寬螢幕內容超過上限', W({ region: 832, content: 700, left: 66, right: 66 }), '內容寬'],
  ]
  for (const [what, r, needle] of wcRed) {
    const f = judgeWidthContainer([r])
    expect(f.some((s) => s.includes(needle) && !s.includes(INSTRUMENT_FAIL_MARKER)), `版心「${what}」應紅(含「${needle}」),實得 ${JSON.stringify(f)}`)
  }
  const wcBlind = [
    ['讀不到 loose', W({ loose: NaN })],
    ['讀不到內容框', W({ content: NaN })],
    ['壓窄那一格沒壓到門檻以下', W({ pass: 'narrow', region: 700, content: 640, left: 30, right: 30 })],
    ['撐寬那一格沒撐到門檻以上', W({ pass: 'wide', region: 672, content: 640, left: 16, right: 16 })],
    ['頁面端回報錯誤', W({ err: 'x' })],
  ]
  for (const [what, r] of wcBlind) { const f = judgeWidthContainer([r]); expect(f.length > 0 && f.every((s) => s.includes(INSTRUMENT_FAIL_MARKER)), `版心「${what}」應判儀器失效,實得 ${JSON.stringify(f)}`) }
  // 對照組判定:弄壞後紅了 = 綠;弄壞後沒紅(例:量具把置中的外距也當內距加總,左右永遠相等)= 儀器失效
  const ctlRed = judgeWidthControls([{ ...W({ pass: 'wide', left: 16, right: 176 }), control: 'off-center' }])
  expect(ctlRed.length === 0, `對照組弄壞後紅了應綠,實得 ${JSON.stringify(ctlRed)}`)
  const ctlBlind = judgeWidthControls([{ ...W({ pass: 'wide' }), control: 'off-center' }])
  expect(ctlBlind.length === 1 && ctlBlind[0].includes(INSTRUMENT_FAIL_MARKER) && ctlBlind[0].includes('沒有紅'), `對照組沒紅應判儀器失效,實得 ${JSON.stringify(ctlBlind)}`)
  // 每一種弄壞法都綁在會現形的那一格(置中只在撐寬時看得到;內距與雙層只在壓窄時看得到)
  expect(WIDTH_CONTROLS['off-center'] === 'wide' && WIDTH_CONTROLS['no-padding'] === 'narrow' && WIDTH_CONTROLS['double-loose'] === 'narrow', '對照組綁的量法不對')
  // (d) 並排段(2026-12-19,BL-724;三塊與兩個方向的間距 2026-12-24):judgeColumns 判定表 —— 下限 240;md loose 16 → 兩欄 496、三欄 752,lg loose 24 → 504、768
  expect(readBlockMin() === 240, `每塊下限應從 ${BLOCK_MIN_SOURCE} 讀到 240,實得 ${readBlockMin()}`)
  expect(readBlockMin('/nonexistent-root') !== readBlockMin('/nonexistent-root'), '讀不到下限的住處應回 NaN(不得退回寫死的值)')
  // 一格量測:n 塊、那一區 W、一列 per 塊(預設照規則算),幾何照 per 與間距推;over 蓋掉要測的欄位
  const C = (W, { n = 2, loose = 16, x = loose, y = loose, gotX = x, gotY = y, per = columnsFit(W, n, 240, x), ...over } = {}) => {
    const w = (W - (per - 1) * gotX) / per
    const rows = Array.from({ length: Math.ceil(n / per) }, (_, i) => Math.min(per, n - i * per))
    return {
      story: 'col', index: 0, density: 'md', pass: 'as-is', blockMin: 240, loose, wantX: x, wantY: y, declared: x === loose && y === loose ? '' : `columnGap=${x} rowGap=${y}`,
      region: W, count: n, rows, widths: Array(n).fill(w), lefts: Array.from({ length: n }, (_, i) => (i % per) * (w + gotX)),
      gapsX: rows.flatMap((k) => Array(k - 1).fill(gotX)), gapsY: Array(rows.length - 1).fill(gotY), overflow: 0, ...over,
    }
  }
  expect([[1200, 2, 16], [496, 2, 16], [495, 2, 16], [752, 3, 16], [751, 3, 16], [495, 3, 16], [520, 2, 40], [519, 2, 40], [200, 3, 16]].map(([W, n, x]) => columnsFit(W, n, 240, x)).join() === '2,2,1,3,2,1,2,1,1', '排得下幾欄算錯(n × 240 + (n − 1) × 左右間距)')
  const colGreen = [
    ['決策頁 1200:並排每塊 592', C(1200)],
    ['門檻 + 4(500):並排每塊 242', C(500, { pass: 'above' })],
    ['剛好門檻(496):並排每塊 240', C(496, { pass: 'at' })],
    ['門檻 − 1(495):上下排每塊 495、上下 16', C(495, { pass: 'below' })],
    ['決策頁 490:上下排、不溢出', C(490, { pass: 'narrow' })],
    ['手機 343:上下排', C(343)],
    ['200(比下限還窄):上下排每塊 200、不溢出', C(200, { pass: 'tiny' })],
    ['@lg 門檻 504 剛好並排每塊 240', C(504, { loose: 24, density: 'lg', pass: 'at' })],
    ['@lg 503:上下排、上下 24', C(503, { loose: 24, density: 'lg', pass: 'below' })],
    ['只放一塊:撐滿', C(400, { n: 1 })],
    ['現況離門檻 0.3(次像素):上下排也對', C(495.7)],
    ['現況離門檻 0.3(次像素):並排也對', C(495.7, { per: 2 })],
    ['並排兩塊差 1px 以內(奇數像素)', C(501, { widths: [242, 243] })],
    ['三塊:756 三欄', C(756, { n: 3, pass: 'above-3' })],
    ['三塊:剛好 752 三欄每塊 240', C(752, { n: 3, pass: 'at-3' })],
    ['三塊:751 換成 2 + 1、每塊 367.5', C(751, { n: 3, pass: 'below-3' })],
    ['三塊:495 一列一塊', C(495, { n: 3, pass: 'below' })],
    ['三塊 @lg:剛好 768 三欄', C(768, { n: 3, loose: 24, density: 'lg', pass: 'at-3' })],
    ['四塊:900 → 3 + 1', C(900, { n: 4 })],
    ['上下設 32:2 + 1,左右仍 16', C(751, { n: 3, y: 32, pass: 'below-3' })],
    ['左右設 40:門檻變 520,519 上下排', C(519, { x: 40, pass: 'below' })],
    ['左右設 40:剛好 520 並排每塊 240', C(520, { x: 40, pass: 'at' })],
  ]
  for (const [what, r] of colGreen) { const f = judgeColumns([r]); expect(f.length === 0, `並排「${what}」應綠,實得 ${JSON.stringify(f)}`) }
  const colRed = [
    ['寫死兩欄:門檻 − 1 仍並排(每塊 239.5)', C(495, { per: 2, pass: 'below' }), '應上下排'],
    ['寫死各占一半:決策頁改前圖 308 每塊 146', C(308, { per: 2 }), '應上下排'],
    ['門檻以上卻上下排', C(500, { per: 1, pass: 'above' }), '應並排'],
    ['並排間距拿掉', C(500, { gotX: 0, pass: 'above' }), '左右間距'],
    ['上下排間距變小(gap 只給左右)', C(490, { gotY: 0, pass: 'narrow' }), '上下兩列間距'],
    ['並排兩塊不等寬', C(800, { widths: [500, 284] }), '差 > 1'],
    ['上下排一塊沒撐滿', C(490, { widths: [490, 240], pass: 'narrow' }), '應 = 那一區'],
    ['200 寬溢出(下限沒有 min(…, 100%))', C(200, { widths: [240, 240], overflow: 40, pass: 'tiny' }), '超出'],
    ['只放一塊卻沒撐滿', C(400, { n: 1, widths: [240] }), '撐滿'],
    ['三塊:751 硬擠三欄', C(751, { n: 3, per: 3, pass: 'below-3' }), '應一列 2 塊、換列(2 + 1)'],
    ['三塊:751 直接疊成一欄', C(751, { n: 3, per: 1, pass: 'below-3' }), '應一列 2 塊、換列(2 + 1)'],
    ['三塊:756 只排兩欄', C(756, { n: 3, per: 2, pass: 'above-3' }), '應並排(一列 3 塊)'],
    ['三塊:落單那塊拉成整條寬', C(751, { n: 3, widths: [367.5, 367.5, 751], pass: 'below-3' }), '差 > 1'],
    ['三塊:落單那塊沒從第一欄接著排', C(751, { n: 3, lefts: [0, 383.5, 191.8], pass: 'below-3' }), '應對齊上一列同一欄'],
    ['上下設 32 沒作用', C(751, { n: 3, y: 32, gotY: 16, pass: 'below-3' }), '上下兩列間距 16,應 = 32'],
    ['只設上下,左右也跟著變', C(751, { n: 3, y: 32, gotX: 32, pass: 'below-3' }), '左右間距 32,應 = 16'],
    ['左右設 40 沒作用', C(524, { x: 40, gotX: 16, pass: 'above' }), '左右間距 16,應 = 40'],
    ['左右設 40,門檻沒跟著變', C(519, { x: 40, per: 2, pass: 'below' }), '應上下排'],
  ]
  for (const [what, r, needle] of colRed) {
    const f = judgeColumns([r])
    expect(f.some((s) => s.includes(needle) && !s.includes(INSTRUMENT_FAIL_MARKER)), `並排「${what}」應紅(含「${needle}」),實得 ${JSON.stringify(f)}`)
  }
  const colBlind = [
    ['讀不到下限', C(800, { blockMin: NaN })],
    ['讀不到 loose', C(800, { loose: 0, x: 16, y: 16 })],
    ['讀不到那一區寬', C(800, { region: NaN })],
    ['沒有子元素', C(800, { count: 0 })],
    ['讀不到第二塊的框', C(800, { widths: [392, NaN] })],
    ['設的間距換不成 px', C(800, { wantX: NaN })],
    ['門檻 + 4 那一格沒設到 500', C(520, { pass: 'above' })],
    ['剛好門檻那一格差 1', C(497, { pass: 'at' })],
    ['三欄門檻那一格沒設到 752', C(760, { n: 3, pass: 'at-3' })],
    ['200 那一格沒壓到下限以下', C(260, { pass: 'tiny' })],
    ['頁面端回報錯誤', C(800, { err: 'x' })],
  ]
  for (const [what, r] of colBlind) { const f = judgeColumns([r]); expect(f.length > 0 && f.every((s) => s.includes(INSTRUMENT_FAIL_MARKER)), `並排「${what}」應判儀器失效,實得 ${JSON.stringify(f)}`) }
  const colCtlRed = judgeColumnsControls([{ ...C(495, { per: 2, pass: 'below' }), control: 'fixed-two' }])
  expect(colCtlRed.length === 0, `並排對照組弄壞後紅了應綠,實得 ${JSON.stringify(colCtlRed)}`)
  const colCtlBlind = judgeColumnsControls([{ ...C(495, { pass: 'below' }), control: 'fixed-two' }])
  expect(colCtlBlind.length === 1 && colCtlBlind[0].includes(INSTRUMENT_FAIL_MARKER) && colCtlBlind[0].includes('沒有紅'), `並排對照組沒紅應判儀器失效,實得 ${JSON.stringify(colCtlBlind)}`)
  expect(JSON.stringify(COLUMNS_CONTROLS) === JSON.stringify({ 'fixed-two': 'below', 'min-200': 'below', 'no-column-gap': 'above', 'no-row-gap': 'narrow', 'stretch-last': 'below-3', 'gap-ignored': 'below-3' }), '並排對照組綁的量法不對(寫死兩欄 / 下限改小只在門檻以下現形,左右間距在並排時、上下間距在上下排時現形,落單那塊與設的間距在 2 + 1 時現形)')
  expect(['above', 'narrow'].map((n) => COLUMNS_PASSES.find((p) => p.pass === n).offset).join() === '4,-6', '並排量法要含決策頁的 500 / 490(標準密度門檻 496 的 +4 / −6)')
  // 掃描:`<Columns` 後面要接空白 / `>` / `/`,不吃同字首的別的元件名
  expect(/<Columns[\s>/]/.test('<Columns>') && /<Columns[\s>/]/.test('<Columns className="x">') && !/<Columns[\s>/]/.test('<ColumnsMenu />'), '並排掃描的元件名判法不對')
  // 掃描:實例畫在同資料夾的小工具檔(`_region.tsx`)裡也算那支範例檔用到 —— 兩個元件自己的三份範例都要在
  for (const [what, files, dir, stem] of [['並排', columnsStoryFiles(), 'Columns', 'columns'], ['版心', widthContainerStoryFiles(), 'WidthContainer', 'width-container']]) {
    const own = files.filter((f) => f.includes(`/components/${dir}/`)).map((f) => path.basename(f))
    const want = [`${stem}.anatomy.stories.tsx`, `${stem}.principles.stories.tsx`, `${stem}.stories.tsx`]
    expect(want.every((f) => own.includes(f)), `${what}掃描要收到 ${dir} 自己的三份範例(實例在 _region.tsx 裡也算),實得 ${JSON.stringify(own)}`)
  }
  // 浮層 body:宣告 --width-container-px 的檔跟 BODY_STORIES 一對一;少一種、多一種都要紅
  const declared = bodyDeclaringFiles()
  expect(declared.length > 0 && bodyCoverageNotes(declared).length === 0, `浮層 body 的宣告與 BODY_STORIES 要一對一,實得 ${JSON.stringify(bodyCoverageNotes(declared))}`)
  expect(bodyCoverageNotes([...declared, 'x/new-body.tsx']).length === 1, '多一種 body 宣告、沒寫由哪一則量 → 要紅')
  expect(bodyCoverageNotes(declared.slice(1)).length === 1, '有一種 body 不再宣告 → 要紅')
  console.log(ok ? '✅ header-content-sides selftest PASS' : '❌ header-content-sides selftest FAIL')
  return ok
}

/**
 * 頁面函式(依賴 window.__layoutKit = 原閘 pageKit):量標頭之後那塊的左 / 右 / 底結構內距、最後 / 第一個東西的特徵、容器種類、pattern。
 * scroll = 'top'(預設):先把那一塊裡捲動過的容器捲回頂端再找東西、量位置(同原閘 probeFirst);'keep' 只給對照用的腳本(不捲)。量完讀回 scrolled(judge 要求是 0)。
 */
export const probeSides = ({ header, headerText = null, nth = 0, followStep, scroll = 'top', body: bodySel = null }) => {
  const K = window.__layoutKit
  const h = K.findHeader(header, headerText, nth)
  if (!h) return { err: `找不到標頭 ${header}${headerText ? `(含「${headerText}」)` : ''}` }
  const body = K.bodyFor(h, bodySel) // 原閘 CASES 寫了 body 就量指名的那一塊(整頁狀態:主內容區),沒寫照 findBody
  if (!body) return { err: bodySel ? `找不到指名的那一塊 ${bodySel}` : '標頭之後沒有內容' }
  const scrolledBefore = scroll === 'keep' ? null : K.scrollBody(body, scroll)
  const things = K.collectThings(body)
  if (!things.length) return { err: '標頭之後找不到看得見的內容' }
  const round = (x) => Math.round(x * 10) / 10
  const num = (el, p) => parseFloat(getComputedStyle(el)[p]) || 0
  const cap = (s) => s[0].toUpperCase() + s.slice(1)
  const autoMargin = (el, side) => { try { return String(el.computedStyleMap().get(`margin-${side}`)) === 'auto' } catch { return false } }
  const mar = (el, side) => (autoMargin(el, side) ? 0 : num(el, `margin${cap(side)}`))
  const edge = (el, side) => num(el, `padding${cap(side)}`) + num(el, `border${cap(side)}Width`)
  const desc = (el) => {
    const f = K.feat(el)
    const cls = (el.getAttribute('class') ?? '').split(/\s+/).slice(0, 3).join(' ')
    return `<${f.tag}${f.role ? ` role=${f.role}` : ''}${cls ? ` class="${cls}…"` : ''}>「${(el.textContent ?? '').trim().slice(0, 12)}」`
  }
  // el(含)往上到 body(不含)的每一層(display: contents 沒有盒子,跳過)
  const chain = (el) => { const out = []; for (let n = el; n && n !== body; n = n.parentElement) if (getComputedStyle(n).display !== 'contents') out.push(n); return out }
  // 一個盒子(外框)到容器內緣的結構內距;owner = 貢獻最多的那一層
  const insetOfBox = (el, side, extra = 0) => {
    let sum = extra, owner = extra > 0 ? el : null, share = extra
    const add = (n, v) => { sum += v; if (v > share + 0.5) { share = v; owner = n } }
    for (const n of chain(el)) add(n, mar(n, side) + (n === el ? 0 : edge(n, side)))
    if (el !== body) add(body, num(body, `padding${cap(side)}`))
    return { v: sum, owner }
  }
  // 水平的東西:
  //   · 無框清單 / 無框群組裡有清單項目 → 往裡找(清單外框看不見);
  //   · 清單項目本身(選項 / 選單項 / 樹節點 / li)= pattern C 的「列」:反白底色鋪滿整列是設計(規則 1 C),量的是列裡的內容,列本身另記;
  //   · 按鈕 / 連結裡的圖示或字 → 量按鈕外框(對齊線是元件邊緣,透明按鈕的內距是元件自己的);分隔線不算內容。
  const ITEM = '[role=option], [role^=menuitem], [role=treeitem], [role=listitem], li'
  const hThings = []
  const seen = new Set()
  const push = (el, f, boxed) => { if (!seen.has(el)) { seen.add(el); hThings.push({ el, f, boxed }) } }
  const expand = (t) => {
    const listy = K.LIST_ROLE.test(t.f.role ?? '') || /^(ul|ol|nav)$/.test(t.f.tag) || (!t.f.text && !!t.el.querySelector(ITEM))
    const item = t.el.matches(ITEM) && t.el.children.length > 0
    if ((listy && !t.f.framed) || item) { const inner = K.collectThings(t.el, { skipSelf: true }); if (inner.length) { inner.forEach(expand); return } }
    if (t.f.tag === 'hr' || t.f.role === 'separator') return
    const ctl = t.el.parentElement?.closest('button, a[href], [role=button]')
    if (ctl && body.contains(ctl) && ctl !== body) { push(ctl, K.feat(ctl), true); return }
    push(t.el, t.f, K.boxedOf(t.f))
  }
  things.forEach(expand)
  if (!hThings.length) return { err: '標頭之後找不到水平方向看得見的內容' }
  // 內容欄的邊:候選 = 幾何上最靠那一邊的東西(行首 / 行尾;列中間的東西、接合欄位的 -1px 不算),值 = 候選的結構內距(取最小)
  const frameX = (t, s) => { const r = t.el.getBoundingClientRect(); return s === 'left' ? r.left + (t.boxed ? 0 : edge(t.el, 'left')) : r.right - (t.boxed ? 0 : edge(t.el, 'right')) }
  const side = (s) => {
    const xs = hThings.map((t) => frameX(t, s))
    const extreme = s === 'left' ? Math.min(...xs) : Math.max(...xs)
    let best = null
    hThings.forEach((t, i) => {
      if (Math.abs(xs[i] - extreme) > 0.5) return
      const r = insetOfBox(t.el, s, t.boxed ? 0 : edge(t.el, s))
      if (!best || r.v < best.v - 0.5) best = { ...r, t }
    })
    return best
  }
  const L = side('left'), R = side('right')
  // pattern C = 左內距由「列」給:列 = 最左內容所在的清單項目;沒有清單語意時,給內距最多的那層是一串同樣內距的兄弟之一(例:FileItem 列)。其餘 = AB。
  const sameRow = (o) => !!o && o !== body && !!o.parentElement
    && [...o.parentElement.children].some((s) => s !== o && s.tagName === o.tagName && num(s, 'paddingLeft') > 0.5 && Math.abs(num(s, 'paddingLeft') - num(o, 'paddingLeft')) < 0.5)
  // 可互動的列(有反白 / hover 底色):選項 / 選單項 / 樹節點;純文字清單的 li 不算(它的內距可以由清單容器給,pattern B)
  const itemRow = L.t.el.closest('[role=option], [role^=menuitem], [role=treeitem]')
  const row = itemRow && body.contains(itemRow) && itemRow !== body ? itemRow : sameRow(L.owner) ? L.owner : null
  const owner = row ?? L.owner
  const pattern = row ? 'C' : 'AB'
  const rowLeft = row ? insetOfBox(row, 'left').v : 0
  const rowRight = row ? insetOfBox(row, 'right').v : 0
  // 底:最後一個東西 = 內容底最低的(有框量外框,只有字量內容框;按鈕 / 連結裡的圖示或字 → 量按鈕外框,同左右)
  const asBox = (t) => {
    const ctl = t.el.parentElement?.closest('button, a[href], [role=button]')
    return ctl && body.contains(ctl) && ctl !== body ? { el: ctl, f: K.feat(ctl), boxed: true } : { ...t, boxed: K.boxedOf(t.f) }
  }
  const bThings = things.map(asBox)
  const bottomOf = (t) => { const r = t.el.getBoundingClientRect(); return t.boxed ? r.bottom : r.bottom - edge(t.el, 'bottom') }
  let last = bThings[0]
  for (const t of bThings) if (bottomOf(t) > bottomOf(last) + 0.5) last = t
  // 頂(規則 4 第 4 列「與頂部同值」用):同原閘,標頭底 → 頂邊最高的東西
  const first = things.reduce((a, t) => (t.top < a.top - 0.5 ? t : a))
  const top = first.top - h.getBoundingClientRect().bottom
  const flexy = (n) => !!n && /flex|grid/.test(getComputedStyle(n).display)
  const scrolling = (n) => /(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1
  let e, pend = 0, scrolls = false, scroller = null
  if (last.el === body) e = body.getBoundingClientRect().bottom - num(body, 'borderBottomWidth')
  else {
    e = last.el.getBoundingClientRect().bottom
    pend = mar(last.el, 'bottom')
    for (let cur = last.el, A = cur.parentElement; A; cur = A, A = A.parentElement) {
      // 同層後面還在流裡的兄弟(看不見的佔位、外距);撐開的 flex 佔位只算到它的頂
      for (let s = cur.nextElementSibling; s; s = s.nextElementSibling) {
        const cs = getComputedStyle(s)
        if (cs.display === 'none' || cs.display === 'contents' || cs.position === 'absolute' || cs.position === 'fixed') continue
        const r = s.getBoundingClientRect()
        const grow = flexy(A) && parseFloat(cs.flexGrow) > 0
        const end = grow ? r.top : r.bottom
        const m = grow ? 0 : mar(s, 'bottom')
        if (end + m > e + pend + 0.5) { e = end; pend = m }
      }
      if (!scroller && scrolling(A)) { scrolls = true; scroller = A }
      if (A === body) { e += pend + num(A, 'paddingBottom'); break }
      const cs = getComputedStyle(A)
      if (cs.display === 'contents') continue
      const collapse = cs.display === 'block' && cs.overflowX === 'visible' && cs.overflowY === 'visible' && cs.float === 'none'
        && !/(absolute|fixed)/.test(cs.position) && edge(A, 'bottom') === 0 && !flexy(A.parentElement)
      if (collapse) pend = Math.max(pend, mar(A, 'bottom'))
      else { e += pend + edge(A, 'bottom'); pend = mar(A, 'bottom') }
    }
  }
  const dlg = body.closest('[role=dialog], [role=alertdialog]')
  // 2026-12-16(BL-481;同族同修 layout-body-edges-invariant.mjs 那一支):一般 modal 擋外部指標的改成遮罩本身(data-modal-mask,lib/overlay-modal-mask.ts),
  // body 計算值保持可點、Radix Dialog 本來就不寫 aria-modal ——「body 不收指標」只剩遮罩不是 body 直屬時成立。另認蓋住對話框整個盒子、吃得到指標的一般 modal 遮罩。
  const dlgRect = dlg?.getBoundingClientRect()
  const modalMasked = !!dlg && !dlg.closest('[data-radix-popper-content-wrapper]') && [...document.querySelectorAll('[data-modal-mask]')].some((m) => {
    const r = m.getBoundingClientRect()
    return getComputedStyle(m).pointerEvents !== 'none' && r.width > 0 && r.height > 0 && r.left <= dlgRect.left + 1 && r.top <= dlgRect.top + 1 && r.right >= dlgRect.right - 1 && r.bottom >= dlgRect.bottom - 1
  })
  const modal = !!dlg && (dlg.getAttribute('aria-modal') === 'true' || getComputedStyle(document.body).pointerEvents === 'none' || modalMasked)
  const free = body.getBoundingClientRect().bottom - num(body, 'borderBottomWidth') - e
  // 捲動中的容器:高度被 max-height 卡住(捲動容器到標頭所在外殼之間任一層的高度 = 自己的 max-height)→ capped;否則高度由版面給 → 撐滿
  let capped = false
  if (scrolls) for (let n = scroller; n && n !== h.parentElement?.parentElement; n = n.parentElement) {
    const mh = getComputedStyle(n).maxHeight
    if (mh !== 'none' && Math.abs(n.getBoundingClientRect().height - parseFloat(mh)) < 1) { capped = true; break }
  }
  // 高度被寫死(computed height 是 px 長度,不是 auto / 百分比 —— flex / grid 撐開的是 auto)或被 min-height 撐住(高 = min-height 而內容比它矮):
  // 容器高度既不是「由視窗 / 版面欄決定」也不是「由內容決定」(規則 4 Note 的兩種),規則 4 沒寫 → pinned,判「待規格」。
  // 2026-11-11 r3 審查:原本這兩種都被歸成撐滿(期望 48)—— 例:overlay-surface「內文捲動」定高外殼 —— 等於閘先替規格做了決定。
  // 範圍 = 內容那塊(body)往上到第一個同時包住標頭的外殼(含);視窗高的 px(= innerHeight,100vh / 100svh 算出來的值)算版面給的,不算寫死
  // (第一版沒排除 min-height = 視窗高,Sidebar / AppShell 的 min-h-svh 外殼被誤判 pinned —— 2026-11-11 實跑 20 處 × 2 密度假紅後修正)。
  let pinned = null
  const viewportH = (v) => Math.abs(v - window.innerHeight) < 1
  for (let n = body; n; n = n.parentElement) {
    let hv = null
    try { hv = n.computedStyleMap().get('height') } catch { hv = null }
    const r = n.getBoundingClientRect()
    if (hv && hv.unit === 'px' && !viewportH(hv.value)) { pinned = `${desc(n)} height ${round(hv.value)}px`; break }
    const mh = parseFloat(getComputedStyle(n).minHeight)
    if (mh > 0.5 && !viewportH(mh) && Math.abs(r.height - mh) < 1 && free > 0.5) { pinned = `${desc(n)} min-height ${round(mh)}px`; break }
    if (n.contains(h)) break
  }
  // 容器跟不跟著內容(classifyBox 的直接量;上面的量值都已讀完才動頁面):內容那塊最後一個在流裡的子元素(穿過 display: contents),
  // 下外距暫時 +followStep,量容器高長了多少。改外距、不插新元素:插進去會多一段 flex / grid gap(不知道多少,「長了剛好 followStep」就無從比),
  // 而先插再比兩種高度的差,第一次插入本身就可能吃光撐滿外殼那 1px 的空白(min-height:auto 的 flex 子項),讓外殼看起來跟著長。
  // 過渡關掉再改(否則讀到過渡起點);先在過渡關閉下還原外距並排版,再還原 style 屬性,還原本身不起過渡。
  const tailOf = (el) => {
    for (let c = el.lastElementChild; c; c = c.previousElementSibling) {
      const cs = getComputedStyle(c)
      if (cs.display === 'none' || /(absolute|fixed)/.test(cs.position)) continue
      if (cs.display === 'contents') { const inner = tailOf(c); if (inner) return inner; continue }
      return c
    }
    return null
  }
  let grow = NaN
  const tail = tailOf(body)
  if (tail && followStep > 0) {
    const savedStyle = tail.getAttribute('style'), base = mar(tail, 'bottom')
    tail.style.setProperty('transition', 'none', 'important')
    const hAt = (d) => { tail.style.setProperty('margin-bottom', `${base + d}px`, 'important'); return body.getBoundingClientRect().height }
    const h0 = hAt(0)
    grow = hAt(followStep) - h0
    hAt(0)
    if (savedStyle === null) tail.removeAttribute('style'); else tail.setAttribute('style', savedStyle)
  }
  const v = (name) => parseFloat(getComputedStyle(body).getPropertyValue(name))
  return {
    // 捲完讀回:第一個內容往上到那一塊的每一層,量的當下捲在哪(top 是在這個狀態下量的)
    scrolled: round(K.scrollOffset(first.el, body).top), scrolledBefore: scrolledBefore === null ? null : round(scrolledBefore),
    left: round(L.v), right: round(R.v), bottom: round(e - bottomOf(last)), top: round(top),
    leftDesc: desc(L.t.el), rightDesc: desc(R.t.el), lastDesc: desc(last.el), owner: owner ? desc(owner) : null,
    // 角色由原閘 classifyFirst 判(有框就是 bounded,不看寬 ——【更正 2026-11-14】2026-11-13 這裡多帶的「撐不撐滿寬」隨原閘拿掉)
    lastF: last.f, firstF: first.f,
    // 規則 4 表 2026-11-27(user T6 乙 / T4):後面接 footer、最後是看得見框的欄位 / 按鈕 —— 判法住 pageKit(header-first-gap),兩支閘同一份
    footer: Boolean(K.footerAfter(body)), framedControl: K.framedControl(last.f, last.el),
    pattern, rowLeft: round(rowLeft), rowRight: round(rowRight),
    modal, scrolls, capped, free: round(free), pinned, grow: round(grow),
    loose: v('--layout-space-loose'), tight: v('--layout-space-tight'), bottomToken: v('--layout-space-bottom'),
    rootLoose: parseFloat(getComputedStyle(document.querySelector('#storybook-root') ?? document.documentElement).getPropertyValue('--layout-space-loose')),
  }
}

/** 開到盤點那一處再量(一格的完整量法;對照用的腳本可以換視窗高度後呼叫同一支,scroll: 'keep' = 不先捲回頂端)。 */
export async function measureCase(page, origin, c, density, { scroll = 'top' } = {}) {
  // 寫了 viewport 的格(原閘 CASES,例:矮視窗那一格)開之前換視窗、量完還原(同原閘 measureCase)
  if (c.viewport) await page.setViewportSize(c.viewport)
  try {
    const opened = await openCase(page, origin, c, density)
    if (opened) return opened
    await installPageKit(page)
    const r = await page.evaluate(probeSides, { header: c.header, headerText: c.headerText ?? null, nth: c.nth ?? 0, followStep: FOLLOW_STEP, scroll, body: c.body ?? null })
    if (r.err) return r
    const { lastF, firstF, ...rest } = r
    return { ...rest, box: classifyBox(rest), last: classifyFirst(lastF), first: classifyFirst(firstF), centered: c.centered, unframed: c.unframed }
  } finally {
    if (c.viewport) await page.setViewportSize(DEFAULT_VIEWPORT)
  }
}

// ── 版心段(2026-12-16,BL-586;width-container.spec.md「版面規則」「狀態疊加」「機械強制」)────────────────────────
// 盤點 = 原始碼用到 `<WidthContainer` 的範例檔(從 repo 掃,不手列)× 建置 index.json 裡它的每一則 story;每一則先開 md,畫出實例的再開 lg。
// 每一個實例在頁面上量四次(同一個 task、改 inline style 後同步排版再讀,量完逐一還原,不等時間):
//   as-is = 現況;narrow = 所在區塊(父層,或浮層 body 本身 —— 見下)壓到門檻 − 80;wide = 撐到門檻 + 160;uncapped = 拿掉上限(max-width: none,區塊照現況)。
// 區塊寬 = 所在區塊的 padding box(框線內緣,扣掉捲軸);左右 = 區塊內緣 → WidthContainer 內容框(扣它自己的框線與內距)。
// 所在區塊 = 父層;祖先宣告了 --width-container-px(自帶 loose 的浮層 body,BL-630)時 = 往上第一個有左右內距的祖先。
// 對照組每次都跑(WIDTH_CONTROLS):把置中拿掉(撐寬時)、把兩側內距拿掉(壓窄時;連所在區塊的一起)、區塊在現有內距上多一層 loose(壓窄時)—— 判定必須紅,沒紅 = 儀器失效。
export const WIDTH_PASSES = ['as-is', 'narrow', 'wide', 'uncapped']
export const WIDTH_CONTROLS = { 'off-center': 'wide', 'no-padding': 'narrow', 'double-loose': 'narrow' }
const WIDTH_CONTROL_DESC = { 'off-center': '置中拿掉(左外距 0)', 'no-padding': '兩側內距拿掉', 'double-loose': '所在區塊多一層 loose 內距' }
export const WIDTH_NARROW_BELOW = 80
export const WIDTH_WIDE_ABOVE = 160
const roundPx = (v) => Math.round(v * 100) / 100

/**
 * 純函式:[{ story, index, density, pass, control?, maxWidth, loose, region, content, left, right, err? }] → 不符合的訊息清單。
 * 規則(width-container.spec.md「版面規則」):內容寬 = min(maxWidth, 區塊寬 − 2 × loose);門檻 = maxWidth + 2 × loose;
 * 寬於門檻置中(左右差 ≤ 1px)、兩側一律 ≥ loose;窄於門檻兩側 = loose;拿掉上限(uncapped)= 填滿,兩側 = loose。
 */
export function judgeWidthContainer(rows) {
  const failures = []
  for (const r of rows) {
    const where = `版心 ${r.story} 第 ${r.index + 1} 個 @${r.density} ${r.pass}${r.control ? `(對照組:${WIDTH_CONTROL_DESC[r.control] ?? r.control})` : ''}`
    if (r.err) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} ${r.err}`); continue }
    if (!(r.loose > 0) || !(r.maxWidth > 0) || ![r.region, r.content, r.left, r.right].every(Number.isFinite)) {
      failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到 loose / maxWidth / 區塊寬 / 內容框(loose ${r.loose}、maxWidth ${r.maxWidth}、區塊 ${r.region}、內容 ${r.content}、左 ${r.left}、右 ${r.right})`)
      continue
    }
    const threshold = r.maxWidth + 2 * r.loose
    if (r.pass === 'narrow' && !(r.region < threshold - TOL)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 區塊壓不到門檻 ${threshold} 以下(量到 ${r.region})—— 這一格驗不到「窄了兩側 = loose」`); continue }
    if (r.pass === 'wide' && !(r.region > threshold + TOL)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 區塊撐不到門檻 ${threshold} 以上(量到 ${r.region})—— 這一格驗不到置中`); continue }
    const capped = r.pass !== 'uncapped'
    const want = roundPx(capped ? Math.min(r.maxWidth, r.region - 2 * r.loose) : r.region - 2 * r.loose)
    if (Math.abs(r.content - want) > TOL) failures.push(`${where} 內容寬 = ${r.content}px,應 ${want}(${capped ? `min(maxWidth ${r.maxWidth}, 區塊 ${r.region} − 2 × loose ${r.loose})` : `拿掉上限 = 區塊 ${r.region} − 2 × loose ${r.loose}`})`)
    if (Math.abs(r.left - r.right) > 1) failures.push(`${where} 左 ${r.left} / 右 ${r.right}px,差 ${roundPx(Math.abs(r.left - r.right))} > 1(有最大寬時在所在區塊水平置中)`)
    if (Math.min(r.left, r.right) < r.loose - TOL) failures.push(`${where} 左 ${r.left} / 右 ${r.right}px,兩側應 ≥ loose ${r.loose}`)
    if (!capped || r.region < threshold - TOL) {
      if (Math.abs(r.left - r.loose) > TOL || Math.abs(r.right - r.loose) > TOL) failures.push(`${where} 區塊 ${r.region} ${capped ? `窄於門檻 ${threshold}` : '拿掉上限'}:兩側應 = loose ${r.loose},量到 左 ${r.left} / 右 ${r.right}(同一段距離只由一層給)`)
    }
  }
  return failures
}

/** 對照組:每一列是「故意弄壞之後」的量測,judgeWidthContainer 必須判出非儀器失效的紅;沒紅 → 儀器失效。 */
export function judgeWidthControls(rows) {
  const failures = []
  for (const r of rows) {
    const where = `版心 ${r.story} 第 ${r.index + 1} 個 @${r.density} 對照組 ${WIDTH_CONTROL_DESC[r.control] ?? r.control}`
    if (r.err) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} ${r.err}`); continue }
    const red = judgeWidthContainer([{ ...r, control: undefined }])
    if (red.some((s) => s.includes(INSTRUMENT_FAIL_MARKER))) failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 弄壞之後量不到(${red.join(' / ')})`)
    else if (red.length === 0) failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 沒有紅 —— 量具看不到它要防的那種壞法(左 ${r.left} / 右 ${r.right} / 內容 ${r.content} / 區塊 ${r.region})`)
  }
  return failures
}

/** 頁面函式:量頁面上每一個 [data-width-container](四種量法 + 對照組)。自足(以原始碼序列化傳入,不引用外部變數)。 */
export const probeWidthContainers = ({ passes, controls, narrowBelow, wideAbove }) => {
  const px = (v) => parseFloat(v) || 0
  const round = (v) => Math.round(v * 100) / 100
  const rootLoose = px(getComputedStyle(document.querySelector('#storybook-root') ?? document.documentElement).getPropertyValue('--layout-space-loose'))
  const out = []
  ;[...document.querySelectorAll('[data-width-container]')].forEach((wc, index) => {
    if (!wc.getClientRects().length) { out.push({ index, hidden: true }); return }
    // 所在區塊 = 給兩側 loose 的那一層。沒有祖先宣告 --width-container-px(主區、面板)→ 父層(同 2026-12-16 原量法);
    // 有(自帶 loose 的浮層 body 把它設成 0,BL-630)→ 往上第一個有左右內距的祖先 = body 本身,中間沒有內距的包層(TabsContent、form)跳過。
    // 用宣告而不是「自己內距是 0」當條件:主區裡內距被弄掉的 WidthContainer 仍量父層、照紅,不會往上找到 Storybook 畫布的內距而誤綠
    const padX = (el) => px(getComputedStyle(el).paddingLeft) + px(getComputedStyle(el).paddingRight)
    const inBody = getComputedStyle(wc).getPropertyValue('--width-container-px').trim() !== ''
    let region = wc.parentElement
    if (inBody) { let p = wc.parentElement; while (p && p !== document.body && padX(p) === 0) p = p.parentElement; if (p && p !== document.body) region = p }
    const maxWidth = Number(wc.getAttribute('data-max-width'))
    const loose = px(getComputedStyle(wc).getPropertyValue('--layout-space-loose'))
    const saved = [region, wc].map((el) => [el, el.getAttribute('style')])
    const restore = () => { for (const [el, style] of saved) { if (style === null) el.removeAttribute('style'); else el.setAttribute('style', style) } }
    const read = () => {
      const rs = getComputedStyle(region), rr = region.getBoundingClientRect()
      const bl = px(rs.borderLeftWidth), br = px(rs.borderRightWidth)
      const scrollbar = Math.max(0, region.offsetWidth - Math.round(bl + br) - region.clientWidth)
      const innerL = rr.left + bl, innerR = rr.right - br - scrollbar
      const ws = getComputedStyle(wc), wr = wc.getBoundingClientRect()
      const cL = wr.left + px(ws.borderLeftWidth) + px(ws.paddingLeft), cR = wr.right - px(ws.borderRightWidth) - px(ws.paddingRight)
      return { region: round(innerR - innerL), content: round(cR - cL), left: round(cL - innerL), right: round(innerR - cR) }
    }
    const threshold = maxWidth + 2 * loose
    const setWidth = (w) => { for (const [k, v] of [['width', `${w}px`], ['min-width', '0px'], ['max-width', `${w}px`], ['flex', 'none']]) region.style.setProperty(k, v, 'important') }
    const shape = {
      'as-is': () => {},
      narrow: () => setWidth(Math.max(threshold - narrowBelow, 2 * loose + 40)),
      wide: () => setWidth(threshold + wideAbove),
      uncapped: () => wc.style.setProperty('max-width', 'none', 'important'),
    }
    // 弄壞法以「給兩側 loose 的那一層」為準:兩側內距拿掉 = WidthContainer 與所在區塊的左右內距都歸 0(浮層 body 裡 loose 是 body 給的);
    // 多一層 loose = 所在區塊在現有內距上再加一個 loose(主區原本 0 → loose;浮層 body 原本 loose → 2 × loose)
    const regionPad = [px(getComputedStyle(region).paddingLeft), px(getComputedStyle(region).paddingRight)]
    const breakIt = {
      'off-center': () => { wc.style.setProperty('margin-left', '0px', 'important'); wc.style.setProperty('margin-right', 'auto', 'important') },
      'no-padding': () => { for (const el of [wc, region]) { el.style.setProperty('padding-left', '0px', 'important'); el.style.setProperty('padding-right', '0px', 'important') } },
      'double-loose': () => { region.style.setProperty('padding-left', `${regionPad[0] + loose}px`, 'important'); region.style.setProperty('padding-right', `${regionPad[1] + loose}px`, 'important') },
    }
    const rows = {}, controlRows = {}
    try {
      for (const pass of passes) { shape[pass](); rows[pass] = read(); restore() }
      for (const [control, pass] of Object.entries(controls)) { shape[pass](); breakIt[control](); controlRows[control] = { pass, ...read() }; restore() }
    } finally { restore() }
    out.push({ index, maxWidth, loose, rows, controlRows, shell: wc.cloneNode(false).outerHTML })
  })
  return { rootLoose, instances: out }
}

/**
 * 自帶兩側 loose 的浮層 body(原始碼宣告 --width-container-px 的檔)→ 由哪一則已經打開、body 有左右內距的範例量。
 * 小容器不設上限、沒有範例可量,所以把 WidthContainer 的根節點放進去量,不為了量測另做範例。
 */
export const BODY_STORIES = {
  'packages/design-system/src/components/Dialog/dialog.tsx': 'design-system-components-dialog-展示--open-snapshot',
  'packages/design-system/src/components/Sheet/sheet.tsx': 'design-system-components-sheet-展示--open-snapshot',
  'packages/design-system/src/patterns/overlay-surface/overlay-surface.tsx': 'design-system-components-popover-設計規格--editable-title-header-probe',
}

/** 原始碼把 --width-container-px 設成 0 的元件檔(從 repo 掃,不手列)。 */
export function bodyDeclaringFiles(root = REPO) {
  const base = 'packages/design-system/src'
  return readdirSync(path.join(root, base), { recursive: true }).map(String)
    .filter((f) => f.endsWith('.tsx') && !f.endsWith('.stories.tsx') && !f.includes('node_modules'))
    .map((f) => `${base}/${f.split(path.sep).join('/')}`)
    .filter((f) => /['"][^'"\n]*\[--width-container-px:0px\]/.test(readFileSync(path.join(root, f), 'utf8'))) // 只認寫在 class 字串裡的,註解提到的不算
    .sort()
}

/** 純函式:宣告的檔與 BODY_STORIES 兩邊對不上 → 訊息(少一種 = 那一種 body 沒人量;多一種 = body 不再宣告,或清單過期)。 */
export function bodyCoverageNotes(declared, stories = BODY_STORIES) {
  return [
    ...declared.filter((f) => !stories[f]).map((f) => `版心:${f} 宣告了 --width-container-px,BODY_STORIES 沒寫由哪一則打開的範例量`),
    ...Object.keys(stories).filter((f) => !declared.includes(f)).map((f) => `版心:${f} 不再宣告 --width-container-px —— body 裡的 WidthContainer 兩側會變 2 × loose;真的不需要就從 BODY_STORIES 拿掉`),
  ]
}

/** 頁面函式:把 WidthContainer 根節點放進每一個打開的浮層 body(有左右內距的 data-layout-body)當第一個子元素;undeclared = 同時拿掉 body 的宣告(對照組)。回放了幾個。 */
export const plantWidthContainer = ({ shell, undeclared }) => {
  document.querySelectorAll('[data-width-container]').forEach((el) => el.remove())
  const bodies = [...document.querySelectorAll('[role="dialog"] [data-layout-body]')].filter((el) => el.getClientRects().length && parseFloat(getComputedStyle(el).paddingLeft) > 0)
  for (const el of bodies) {
    if (undeclared) el.style.setProperty('--width-container-px', 'initial', 'important')
    el.insertAdjacentHTML('afterbegin', shell)
  }
  return bodies.length
}

/** 原始碼用到某個元件的範例檔(repo 相對路徑;從 packages/design-system/src 掃,不手列)。uses = 判斷一份原始碼有沒有用到它。 */
export function storyFilesUsing(uses, root = REPO) {
  const base = 'packages/design-system/src'
  return readdirSync(path.join(root, base), { recursive: true }).map(String)
    .filter((f) => f.endsWith('.stories.tsx') && !f.includes('node_modules'))
    .map((f) => `${base}/${f.split(path.sep).join('/')}`)
    .filter((f) => uses(storySourceWithLocalHelpers(f, root)))
    .sort()
}

/**
 * 範例檔的原始碼 + 它 import 的同資料夾小工具檔(`./_region` 這種底線開頭的):實例畫在小工具檔裡、展示與設計規格共用一份時,
 * 範例檔自己沒有元件標籤。2026-12-24 前只讀範例檔,WidthContainer 的設計規格頁從小工具檔抽出來那天起就沒再量到。
 */
export function storySourceWithLocalHelpers(file, root = REPO) {
  const src = readFileSync(path.join(root, file), 'utf8')
  const helpers = [...src.matchAll(/from\s+['"]\.\/(_[\w-]+)['"]/g)].map((m) => path.join(root, path.dirname(file), `${m[1]}.tsx`)).filter((p) => existsSync(p))
  return [src, ...helpers.map((p) => readFileSync(p, 'utf8'))].join('\n')
}

/** 原始碼(含同資料夾小工具檔)用到 `<WidthContainer` 的範例檔。 */
export function widthContainerStoryFiles(root = REPO) {
  return storyFilesUsing((src) => src.includes('<WidthContainer'), root)
}

/** 原始碼(含同資料夾小工具檔)用到 `<Columns` 的範例檔(`<Columns` 後面接空白、`>` 或 `/`,不吃同字首的別的元件名)。 */
export function columnsStoryFiles(root = REPO) {
  return storyFilesUsing((src) => /<Columns[\s>/]/.test(src), root)
}

/**
 * 兩段共用的走法:每個範例檔 × 建置 index.json 裡它的每一則 story,先 md、畫出實例的再 lg;每開一次呼叫 probe(page 端,回 { rootLoose, instances })。
 * onShown(story, density, shownInstances) 收畫出來的實例;回 notes(儀器失效的檔層級訊息:檔不在建置、一個實例都沒畫出來、密度沒套上)。
 */
async function forEachStoryUsing(page, origin, indexDir, { files, label, component, probe, arg, onShown }) {
  const index = JSON.parse(readFileSync(path.join(indexDir, 'index.json'), 'utf8'))
  const entries = Object.values(index.entries ?? {}).filter((e) => e.type === 'story')
  const notes = [], perStory = []
  if (!files.length) notes.push(`${INSTRUMENT_FAIL_MARKER}:${label} 原始碼找不到任何用到 <${component} 的範例檔(至少有 ${component} 自己的三份)—— 掃描壞了`)
  for (const file of files) {
    const stories = entries.filter((e) => String(e.importPath ?? '').replace(/^\.\//, '') === file)
    if (!stories.length) { notes.push(`${INSTRUMENT_FAIL_MARKER}:${label} ${file} 原始碼用到 ${component},建置的 index.json 卻沒有它的 story(建置過期或沒被收進 Storybook)`); continue }
    let seen = 0
    for (const s of stories) {
      for (const density of DENSITIES) {
        const url = `${origin}/iframe.html?id=${encodeURIComponent(s.id)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
        await openStory(page, url, { label: s.id })
        const result = await page.evaluate(probe, arg)
        const shown = result.instances.filter((i) => !i.hidden)
        if (!shown.length) break // 這則 story 沒畫出實例:不開 lg
        seen += shown.length
        perStory.push({ story: s.id, density, rootLoose: result.rootLoose })
        onShown(s.id, density, shown)
      }
    }
    if (!seen) notes.push(`${INSTRUMENT_FAIL_MARKER}:${label} ${file} 原始碼用到 ${component},它的 ${stories.length} 則 story 卻一個實例都沒畫出來`)
  }
  // 密度有沒有套上(同 judge 的頁面根判法):同一則 story 兩種密度讀到同一個 loose = 沒套上
  for (const story of new Set(perStory.map((p) => p.story))) {
    const looses = perStory.filter((p) => p.story === story).map((p) => p.rootLoose)
    if (looses.length === DENSITIES.length && new Set(looses).size === 1) notes.push(`${INSTRUMENT_FAIL_MARKER}:${label} ${story} 兩種密度在頁面根讀到同一個 loose(${looses[0]})—— 密度沒套上`)
  }
  return notes
}

/** 版心段:每個範例檔 × 每一則 story,先 md、畫出實例的再 lg;回 { files, rows, controls, notes }。 */
async function measureWidthContainers(page, origin, indexDir) {
  const files = widthContainerStoryFiles()
  const rows = [], controls = []
  let shell = null // 第一個真的實例的根節點:下面放進浮層 body 量
  const notes = await forEachStoryUsing(page, origin, indexDir, {
    files, label: '版心', component: 'WidthContainer', probe: probeWidthContainers,
    arg: { passes: WIDTH_PASSES, controls: WIDTH_CONTROLS, narrowBelow: WIDTH_NARROW_BELOW, wideAbove: WIDTH_WIDE_ABOVE },
    onShown: (story, density, shown) => {
      for (const inst of shown) {
        const base = { story, index: inst.index, density, maxWidth: inst.maxWidth, loose: inst.loose }
        for (const pass of WIDTH_PASSES) rows.push({ ...base, pass, ...inst.rows[pass] })
        for (const [control, r] of Object.entries(inst.controlRows)) controls.push({ ...base, control, ...r })
        shell ??= inst.shell
      }
    },
  })
  notes.push(...bodyCoverageNotes(bodyDeclaringFiles()))
  if (shell) await measureOverlayBodies(page, origin, { shell, rows, controls, notes })
  return { files, rows, controls, notes }
}

/** 三種浮層 body 各自:放進一個 WidthContainer 照同一套量法量;再拿掉 body 的宣告量一次,沒紅 = 儀器失效。 */
async function measureOverlayBodies(page, origin, { shell, rows, controls, notes }) {
  const arg = { passes: WIDTH_PASSES, controls: WIDTH_CONTROLS, narrowBelow: WIDTH_NARROW_BELOW, wideAbove: WIDTH_WIDE_ABOVE }
  for (const [file, story] of Object.entries(BODY_STORIES)) {
    for (const density of DENSITIES) {
      await openStory(page, `${origin}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`, { label: story })
      const take = async (undeclared) => {
        const planted = await page.evaluate(plantWidthContainer, { shell, undeclared })
        return planted ? (await page.evaluate(probeWidthContainers, arg)).instances.filter((i) => !i.hidden) : []
      }
      const asRows = (list) => list.flatMap((inst) => WIDTH_PASSES.map((pass) => ({ story: `${story}(body)`, index: inst.index, density, maxWidth: inst.maxWidth, loose: inst.loose, pass, ...inst.rows[pass] })))
      const real = await take(false)
      if (!real.length) { notes.push(`${INSTRUMENT_FAIL_MARKER}:版心 ${story} 找不到打開的浮層 body(${path.basename(file)};要有左右內距的 data-layout-body)`); continue }
      rows.push(...asRows(real))
      for (const inst of real) for (const [control, r] of Object.entries(inst.controlRows)) controls.push({ story: `${story}(body)`, index: inst.index, density, maxWidth: inst.maxWidth, loose: inst.loose, control, ...r })
      if (!judgeWidthContainer(asRows(await take(true))).some((m) => !m.includes(INSTRUMENT_FAIL_MARKER))) notes.push(`${INSTRUMENT_FAIL_MARKER}:版心 ${story} ${density} body 拿掉宣告(兩側應變 2 × loose)卻沒紅 —— 量不到這種壞法`)
    }
  }
}

// ── 並排段(2026-12-19,BL-724;columns.spec.md「版面規則」)────────────────────────────────────────
// 每塊下限的唯一住處是 lib/content-block-width.ts(元件與 AppShell 都 import 它);閘從那份原始碼讀,不寫第二個 240。
export const BLOCK_MIN_SOURCE = 'packages/design-system/src/lib/content-block-width.ts'
export function readBlockMin(root = REPO) {
  try {
    const m = readFileSync(path.join(root, BLOCK_MIN_SOURCE), 'utf8').match(/export const CONTENT_BLOCK_WIDTH_MIN = (\d+)\b/)
    return m ? Number(m[1]) : NaN
  } catch { return NaN }
}
// 量法:as-is = 現況;其餘把 Columns 自己的寬設成「排得下 cols 欄的門檻 + offset」(cols 比塊數多的那幾格不量;門檻用這個實例設的左右間距算);
// tiny = 固定 200,比每欄下限還窄。
export const COLUMNS_PASSES = [
  { pass: 'as-is' },
  { pass: 'above', cols: 2, offset: 4 }, { pass: 'at', cols: 2, offset: 0 }, { pass: 'below', cols: 2, offset: -1 }, { pass: 'narrow', cols: 2, offset: -6 },
  { pass: 'above-3', cols: 3, offset: 4 }, { pass: 'at-3', cols: 3, offset: 0 }, { pass: 'below-3', cols: 3, offset: -1 },
  { pass: 'tiny', width: 200 },
]
// 對照組綁在會現形的那一格:寫死兩欄 / 下限改小只在門檻以下現形(該上下排卻並排);左右間距拿掉在並排時、上下間距拿掉在上下排時現形;
// 三塊以上:落單那塊拉成整條寬、設的間距沒作用(行內樣式拿掉)都在「2 + 1」那一格現形(那一格兩個方向都量得到)
export const COLUMNS_CONTROLS = { 'fixed-two': 'below', 'min-200': 'below', 'no-column-gap': 'above', 'no-row-gap': 'narrow', 'stretch-last': 'below-3', 'gap-ignored': 'below-3' }
const COLUMNS_CONTROL_DESC = { 'fixed-two': '寫死兩欄(1fr 1fr)', 'min-200': '每欄下限改 200', 'no-column-gap': '左右間距拿掉', 'no-row-gap': '上下間距拿掉', 'stretch-last': '落單那塊拉成整條寬', 'gap-ignored': '設的間距沒作用' }

const sum = (a) => a.reduce((x, y) => x + y, 0)
/** 排得下 n 欄的寬 = n × 下限 + (n − 1) × 左右間距(columns.spec.md「版面規則」)。 */
export const columnsThreshold = (n, blockMin, wantX) => n * blockMin + (n - 1) * wantX
/** 寬 W 排得下幾欄(不超過塊數,至少 1);−0.01 = 次像素。 */
export const columnsFit = (W, count, blockMin, wantX) => {
  let n = 1
  while (n < count && W >= columnsThreshold(n + 1, blockMin, wantX) - 0.01) n++
  return n
}

/**
 * 純函式:[{ story, index, density, pass, control?, blockMin, loose, wantX, wantY, declared, region, count, rows, widths, lefts, gapsX, gapsY, overflow, err? }] → 不符合的訊息清單。
 * rows = 每一列有幾塊;widths / lefts = 每一塊的寬與左緣(從那一區的左邊算);gapsX = 同一列相鄰兩塊的左右間距;gapsY = 相鄰兩列的上下間距;
 * wantX / wantY = 這個實例設的間距換成 px(沒設 = loose)。
 * 規則(columns.spec.md「版面規則」「間距」):放得下幾欄就排幾欄(不超過塊數)、每欄等寬且 ≥ blockMin(只剩一欄時 = W);
 * 放不下的從左邊第一欄接著排、寬跟上一列一樣;左右 = wantX、上下 = wantY;任何寬度溢出 ≤ 0.5。
 */
export function judgeColumns(rows) {
  const failures = []
  for (const r of rows) {
    const where = `並排 ${r.story} 第 ${r.index + 1} 個 @${r.density} ${r.pass}${r.control ? `(對照組:${COLUMNS_CONTROL_DESC[r.control] ?? r.control})` : ''}`
    if (r.err) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} ${r.err}`); continue }
    if (!(r.blockMin > 0) || !(r.loose > 0) || !Number.isFinite(r.region) || !Number.isInteger(r.count) || !Number.isFinite(r.overflow)) {
      failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到每欄下限 / loose / 那一區寬 / 子元素(下限 ${r.blockMin}、loose ${r.loose}、那一區 ${r.region}、子元素 ${r.count})`)
      continue
    }
    if (!(r.wantX >= 0) || !(r.wantY >= 0)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 設的間距換不成 px(${r.declared ?? '?'} → 左右 ${r.wantX} / 上下 ${r.wantY})`); continue }
    const spec = COLUMNS_PASSES.find((p) => p.pass === r.pass)
    if (spec?.cols) {
      const at = columnsThreshold(spec.cols, r.blockMin, r.wantX)
      if (Math.abs(r.region - (at + spec.offset)) > TOL) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 那一區設不到 ${spec.cols} 欄的門檻 ${at} ${spec.offset >= 0 ? '+' : '−'} ${Math.abs(spec.offset)}(量到 ${r.region})—— 這一格驗不到門檻兩側`); continue }
    }
    if (r.pass === 'tiny' && !(r.region < r.blockMin - TOL)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 那一區壓不到每欄下限 ${r.blockMin} 以下(量到 ${r.region})—— 這一格驗不到「再窄也不溢出」`); continue }
    if (r.count === 0) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} Columns 裡沒有任何看得見的子元素,量不到`); continue }
    const lists = [r.rows, r.widths, r.lefts, r.gapsX, r.gapsY]
    if (!lists.every((a) => Array.isArray(a) && a.every(Number.isFinite)) || sum(r.rows) !== r.count || r.widths.length !== r.count || r.lefts.length !== r.count) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到每一塊的框(列 ${r.rows} / 寬 ${r.widths} / 左緣 ${r.lefts} / 左右 ${r.gapsX} / 上下 ${r.gapsY})`); continue }
    if (r.overflow > TOL) failures.push(`${where} 那一區 ${r.region}:子元素超出 ${r.overflow}px(再窄也不水平溢出)`)
    if (r.count === 1) {
      if (Math.abs(r.widths[0] - r.region) > TOL) failures.push(`${where} 只放一塊:寬 ${r.widths[0]},應撐滿那一區 ${r.region}`)
      continue
    }
    // 現況那一格離門檻 0.5 以內:次像素,多一欄與少一欄都對,只比該排法自己的幾何
    const fits = r.pass === 'as-is' ? [-TOL, 0, TOL].map((d) => columnsFit(r.region + d, r.count, r.blockMin, r.wantX)) : [columnsFit(r.region, r.count, r.blockMin, r.wantX)]
    const per = fits.includes(r.rows[0]) ? r.rows[0] : fits.at(-1)
    const wantRows = Array.from({ length: Math.ceil(r.count / per) }, (_, i) => Math.min(per, r.count - i * per))
    if (r.rows.join() !== wantRows.join()) {
      const shape = (a) => (a[0] === 1 ? '上下排(一列一塊)' : a.length === 1 ? `並排(一列 ${a[0]} 塊)` : `一列 ${a[0]} 塊、換列(${a.join(' + ')})`)
      failures.push(`${where} 那一區 ${r.region}(${r.count} 塊;2 欄門檻 ${columnsThreshold(2, r.blockMin, r.wantX)}${r.count > 2 ? `、3 欄 ${columnsThreshold(3, r.blockMin, r.wantX)}` : ''})應${shape(wantRows)},量到${shape(r.rows)}(每塊 ${r.widths.join(' / ')})`)
      continue
    }
    const each = (r.region - (per - 1) * r.wantX) / per
    if (per === 1) {
      if (r.widths.some((w) => Math.abs(w - r.region) > TOL)) failures.push(`${where} 上下排每塊 ${r.widths.join(' / ')},應 = 那一區 ${r.region}`)
    } else {
      if (Math.max(...r.widths) - Math.min(...r.widths) > 1) failures.push(`${where} 並排的幾塊 ${r.widths.join(' / ')},差 > 1(應等寬 ${Math.round(each * 100) / 100},換到下一列的也一樣寬)`)
      if (Math.min(...r.widths) < r.blockMin - TOL) failures.push(`${where} 並排一塊只有 ${Math.min(...r.widths)},應 ≥ 每欄下限 ${r.blockMin}`)
      const off = r.lefts.findIndex((x, i) => Math.abs(x - r.lefts[i % per]) > 1)
      if (off >= 0) failures.push(`${where} 換到下一列的第 ${off + 1} 塊左緣 ${r.lefts[off]},應對齊上一列同一欄 ${r.lefts[off % per]}(從左邊第一欄接著排)`)
      const badX = r.gapsX.find((g) => Math.abs(g - r.wantX) > TOL)
      if (badX !== undefined) failures.push(`${where} 並排左右間距 ${badX},應 = ${r.declared ? `${r.wantX}(${r.declared})` : `loose ${r.wantX}`}`)
    }
    const badY = r.gapsY.find((g) => Math.abs(g - r.wantY) > TOL)
    if (badY !== undefined) failures.push(`${where} 上下兩列間距 ${badY},應 = ${r.declared ? `${r.wantY}(${r.declared})` : `loose ${r.wantY}(與並排時同一個值)`}`)
  }
  return failures
}

/** 對照組:每一列是「故意弄壞之後」的量測,judgeColumns 必須判出非儀器失效的紅;沒紅 → 儀器失效。 */
export function judgeColumnsControls(rows) {
  const failures = []
  for (const r of rows) {
    const where = `並排 ${r.story} 第 ${r.index + 1} 個 @${r.density} 對照組 ${COLUMNS_CONTROL_DESC[r.control] ?? r.control}`
    if (r.err) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} ${r.err}`); continue }
    const red = judgeColumns([{ ...r, control: undefined }])
    if (red.some((s) => s.includes(INSTRUMENT_FAIL_MARKER))) failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 弄壞之後量不到(${red.join(' / ')})`)
    else if (red.length === 0) failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 沒有紅 —— 量具看不到它要防的那種壞法(那一區 ${r.region} / 列 ${r.rows?.join(' + ')} / 每塊 ${r.widths?.join('、')} / 左右 ${r.gapsX?.join('、')} / 上下 ${r.gapsY?.join('、')})`)
  }
  return failures
}

/** 頁面函式:量頁面上每一個 [data-columns](每種量法 + 對照組)。自足(以原始碼序列化傳入,不引用外部變數)。 */
export const probeColumns = ({ passes, controls, blockMin }) => {
  const px = (v) => parseFloat(v) || 0
  const round = (v) => Math.round(v * 100) / 100
  const rootLoose = px(getComputedStyle(document.querySelector('#storybook-root') ?? document.documentElement).getPropertyValue('--layout-space-loose'))
  const out = []
  ;[...document.querySelectorAll('[data-columns]')].forEach((col, index) => {
    if (!col.getClientRects().length) { out.push({ index, hidden: true }); return }
    const token = (name) => px(getComputedStyle(col).getPropertyValue(`--layout-space-${name}`))
    const loose = token('loose'), named = { tight: token('tight'), loose, 'loose-2x': 2 * loose }
    // 設的間距換成 px:三個有名字的照 token 算、數字 = px、其他 = CSS 長度(放一把同樣寬的量尺讓瀏覽器自己換算;百分比要看格子自己的寬,這把量尺量不準 → 當成換不出來)
    const toPx = (gap) => {
      if (gap === undefined) return loose
      if (Object.hasOwn(named, gap)) return named[gap] > 0 ? named[gap] : NaN
      if (gap !== '' && Number.isFinite(Number(gap))) return Number(gap)
      if (gap.includes('%')) return NaN
      const ruler = document.createElement('div')
      ruler.style.cssText = `position:absolute;visibility:hidden;width:${gap}`
      if (!ruler.style.width) return NaN
      col.parentElement.append(ruler)
      const w = ruler.getBoundingClientRect().width
      ruler.remove()
      return round(w)
    }
    const { columnGap, rowGap } = col.dataset
    const wantX = toPx(columnGap), wantY = toPx(rowGap)
    const declared = [columnGap !== undefined && `columnGap=${columnGap}`, rowGap !== undefined && `rowGap=${rowGap}`].filter(Boolean).join(' ')
    const count = [...col.children].filter((el) => el.getClientRects().length).length
    const saved = col.getAttribute('style')
    const last = col.lastElementChild, savedLast = last?.getAttribute('style') ?? null
    const put = (el, v) => { if (v === null) el?.removeAttribute('style'); else el.setAttribute('style', v) }
    const restore = () => { put(col, saved); put(last, savedLast) }
    const read = () => {
      const cs = getComputedStyle(col), cr = col.getBoundingClientRect()
      const left = cr.left + px(cs.borderLeftWidth) + px(cs.paddingLeft), right = cr.right - px(cs.borderRightWidth) - px(cs.paddingRight)
      const kids = [...col.children].filter((el) => el.getClientRects().length).map((el) => el.getBoundingClientRect())
      const lines = []
      for (const k of kids) { const line = lines.at(-1); if (line && Math.abs(line[0].top - k.top) <= 0.5) line.push(k); else lines.push([k]) }
      return {
        region: round(right - left), count: kids.length,
        overflow: round(kids.length ? Math.max(0, ...kids.map((k) => k.right - right), ...kids.map((k) => left - k.left)) : 0),
        rows: lines.map((l) => l.length), widths: kids.map((k) => round(k.width)), lefts: kids.map((k) => round(k.left - left)),
        gapsX: lines.flatMap((l) => l.slice(1).map((k, i) => round(k.left - l[i].right))),
        gapsY: lines.slice(1).map((l, i) => round(Math.min(...l.map((k) => k.top)) - Math.max(...lines[i].map((k) => k.bottom)))),
      }
    }
    const setWidth = (w) => { for (const [k, v] of [['width', `${w}px`], ['min-width', '0px'], ['max-width', `${w}px`], ['flex', 'none']]) col.style.setProperty(k, v, 'important') }
    const shape = ({ width, cols, offset }) => { if (width) setWidth(width); else if (cols) setWidth(cols * blockMin + (cols - 1) * wantX + offset) }
    // 欄數比塊數多的那幾格不量(只放一塊照舊用兩欄的那幾格,驗它撐滿)
    const applies = ({ cols }) => !cols || cols <= Math.max(count, 2)
    const breakIt = {
      'fixed-two': () => col.style.setProperty('grid-template-columns', '1fr 1fr', 'important'),
      'min-200': () => col.style.setProperty('grid-template-columns', 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', 'important'),
      'no-column-gap': () => col.style.setProperty('column-gap', '0px', 'important'),
      'no-row-gap': () => col.style.setProperty('row-gap', '0px', 'important'),
      'stretch-last': () => last.style.setProperty('grid-column', '1 / -1', 'important'),
      'gap-ignored': () => { col.style.removeProperty('column-gap'); col.style.removeProperty('row-gap') },
    }
    const rows = {}, controlRows = {}
    try {
      for (const p of passes) if (applies(p)) { shape(p); rows[p.pass] = read(); restore() }
      for (const [control, name] of Object.entries(controls)) {
        const p = passes.find((x) => x.pass === name)
        if (count < 2 || !applies(p) || (control === 'gap-ignored' && wantX === loose && wantY === loose)) continue
        shape(p); breakIt[control](); controlRows[control] = { pass: name, ...read() }; restore()
      }
    } finally { restore() }
    out.push({ index, loose, wantX, wantY, declared, rows, controlRows })
  })
  return { rootLoose, instances: out }
}

/** 並排段:每個範例檔 × 每一則 story,先 md、畫出實例的再 lg;回 { files, rows, controls, notes }。 */
async function measureColumns(page, origin, indexDir) {
  const files = columnsStoryFiles()
  const blockMin = readBlockMin()
  const rows = [], controls = []
  const notes = Number.isFinite(blockMin) ? [] : [`${INSTRUMENT_FAIL_MARKER}:並排 讀不到 ${BLOCK_MIN_SOURCE} 的 CONTENT_BLOCK_WIDTH_MIN —— 每塊下限沒有住處可讀`]
  if (!notes.length) {
    notes.push(...await forEachStoryUsing(page, origin, indexDir, {
      files, label: '並排', component: 'Columns', probe: probeColumns,
      arg: { passes: COLUMNS_PASSES, controls: COLUMNS_CONTROLS, blockMin },
      onShown: (story, density, shown) => {
        for (const inst of shown) {
          const base = { story, index: inst.index, density, blockMin, loose: inst.loose, wantX: inst.wantX, wantY: inst.wantY, declared: inst.declared }
          for (const [pass, r] of Object.entries(inst.rows)) rows.push({ ...base, pass, ...r })
          for (const [control, r] of Object.entries(inst.controlRows)) controls.push({ ...base, control, ...r })
        }
      },
    }))
  }
  return { files, rows, controls, notes }
}

async function measure() {
  if (!staticArg) requireFreshStorybookBuild(STATIC, [...new Set(CASES.map(srcFile))].concat(['packages/design-system/src/tokens/layoutSpace/layoutSpace.css', 'packages/design-system/src/components/DataTable/data-table.tsx', 'packages/design-system/src/patterns/header-canonical/chrome-header.tsx', 'packages/design-system/src/components/WidthContainer/width-container.tsx', 'packages/design-system/src/components/Columns/columns.tsx', BLOCK_MIN_SOURCE], widthContainerStoryFiles(), columnsStoryFiles()))
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip()
  if (!browser) { await server.stop(); return null }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const rows = []
    for (const c of CASES) for (const density of DENSITIES) rows.push({ id: c.id, density, declared: SIDES[c.id], ...(await measureCase(page, server.origin, c, density)) })
    await page.setViewportSize(DEFAULT_VIEWPORT)
    const wc = await measureWidthContainers(page, server.origin, server.snapshot?.dir ?? STATIC)
    const cols = await measureColumns(page, server.origin, server.snapshot?.dir ?? STATIC)
    return { rows, wc, cols }
  } finally { await browser.close(); await server.stop() }
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  if (process.argv.includes('--selftest')) process.exit(selftest() ? 0 : 1)
  try {
    const measured = await measure()
    if (measured === null) process.exit(0) // launchBrowserOrSkip 已印 SKIPPED-ENV / INSTRUMENT-FAIL 判定
    const { rows, wc, cols } = measured
    for (const r of rows) console.log(`  ${r.id.padEnd(28)} ${r.density}  左 ${String(r.left ?? '-').padEnd(4)} 右 ${String(r.right ?? '-').padEnd(4)} 底 ${String(r.bottom ?? '-').padEnd(4)} 最後 ${(r.last ?? '-').padEnd(9)} ${(r.box ?? '-').padEnd(4)} 長 ${String(r.grow ?? '-').padEnd(3)} ${(r.pattern ?? '-').padEnd(2)} (loose ${r.loose ?? '-'} / tight ${r.tight ?? '-'} / bottom ${r.bottomToken ?? '-'})  ${r.lastDesc ?? r.err ?? ''}${r.centered ? '  〔置中的格:底不比(上下由 header-first-gap 驗在可用範圍正中)〕' : ''}`)
    for (const r of wc.rows) console.log(`  版心 ${r.story.padEnd(60)} #${r.index + 1} ${r.density} ${r.pass.padEnd(8)} 區塊 ${String(r.region).padEnd(7)} 內容 ${String(r.content).padEnd(7)} 左 ${String(r.left).padEnd(6)} 右 ${String(r.right).padEnd(6)} maxWidth ${r.maxWidth} loose ${r.loose}`)
    for (const r of cols.rows) console.log(`  並排 ${r.story.padEnd(60)} #${r.index + 1} ${r.density} ${r.pass.padEnd(7)} 那一區 ${String(r.region).padEnd(7)} 列 ${r.rows.join(' + ').padEnd(9)} 每塊 ${r.widths.join(' / ').padEnd(24)} 左右 ${r.gapsX.join('、') || '-'} 上下 ${r.gapsY.join('、') || '-'} 溢出 ${r.overflow} 應左右 ${r.wantX} 上下 ${r.wantY}${r.declared ? `(${r.declared})` : ''}`)
    const failures = [...judge(rows), ...wc.notes, ...judgeWidthContainer(wc.rows), ...judgeWidthControls(wc.controls), ...cols.notes, ...judgeColumns(cols.rows), ...judgeColumnsControls(cols.controls)]
    if (failures.length) { console.error('❌ header-content-sides FAIL:\n  ' + failures.join('\n  ')); process.exit(1) }
    console.log(`✅ header-content-sides PASS(${CASES.length} 處 × md / lg:左右 = loose(規則 1 / 6)、底依最後一個東西與容器(規則 4);頂見 header-first-gap;不在盤點的 ${NOT_COVERED.length} 類理由見原閘 NOT_COVERED;版心 ${wc.files.length} 個範例檔、${new Set(wc.rows.map((r) => `${r.story}#${r.index}`)).size} 個實例 × 量到的密度 × 4 種量法 + ${wc.controls.length} 格對照組全紅;並排 ${cols.files.length} 個範例檔、${new Set(cols.rows.map((r) => `${r.story}#${r.index}`)).size} 個實例 × 量到的密度,共 ${cols.rows.length} 格 + ${cols.controls.length} 格對照組全紅)`)
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); process.exit(1) }
    throw error
  }
}
