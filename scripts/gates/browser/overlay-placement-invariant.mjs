#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「**2. Align 對齊(align 跟著觸發點在容器中的位置,不是自由選擇)**」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「同一組有 `PopoverAnchor`(`virtualRef` 或元素錨點,元素錨點寫在 `PopoverTrigger` 前面或後面都一樣)時,浮層貼 PopoverAnchor 定位、Trigger 只管開關」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「每一種錨定浮層、開在上下左右哪一側都照這一條」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「左右側用現在的寬 —— 左右側放不下時還有下方、上方可去」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「不換回左右側:要不要回去,拿這次打開以來最寬的一次判」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「同一格最多換 10 次擺法,剩的下一輪再判」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「**看得到的第一格就在停下來的那一側**(關掉再打開時)」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「上次剛打開(5 格畫面內)就換過擺法的,這次先不露出來,等那一次更新一起露出來」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「開著一陣子才換的(縮放視窗、內容晚到)不算,照舊直接露出來」
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「打字之後使用者還沒動手 → 反白第一個符合項,清單在最上面;遠端的結果晚一步到、分幾次到也一樣」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#A11y 預設 「`PageUp` / `PageDown` 不接,清單也不捲」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#搜尋關鍵字何時保留、何時清空 「整列看得到:選項全部回來時清單捲剛好缺的量,遠端搜尋的選項晚一步才回來也一樣」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「蓋回可見只限 DS 判的就是 Radix 定位用的那一個」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「Radix 寫在 popper 外殼上的錨點大小(`--radix-popper-anchor-width` / `--radix-popper-anchor-height`,<https://unpkg.com/@radix-ui/react-popper@1.5.1/dist/index.mjs> 186–193 行)寬高**都是** 0、DS 判的那一個卻有大小 → 兩者不是同一個(例:錨點停在已脫離的舊觸發鈕;浮層開著時 consumer 只改 `virtualRef.current`、沒有重畫,舊節點又已脫離 —— Radix 只在 PopoverAnchor 重畫時讀它),DS 不把 Radix 藏起的浮層蓋回可見,不畫在視窗左上角 `(0, sideOffset)`;寬或高只有一邊是 0 的游標錨點(文字裡 @ 提及的位置)照 ①② 判、不誤藏」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「元素 `<PopoverAnchor asChild>` 寫在 `<PopoverTrigger>` 前面時」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「同一組有 `PopoverAnchor virtualRef` 時,React 19 開發模式(StrictMode 掛載重放)與 `<Activity>` 由藏到顯之後也一樣貼 PopoverAnchor,不得停在已卸下的第一顆觸發鈕上(量成 0×0,浮層畫在視窗左上角 `(0, sideOffset)`)」
 * @implements packages/design-system/src/components/Tooltip/tooltip.spec.md#邊界狀態 「提示照樣能用、畫面不壞。`Tooltip` 在外層一份都沒有時就地補一份」
 * @implements packages/design-system/src/components/Tooltip/tooltip.spec.md#邊界狀態 「外層有就一律用外層的,不另包」
 * @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#行為 「視窗窄於 640px(`sm`)時時間欄改排到月曆下面、與月曆同寬」
 * @gate-contract
 *   保證: 錨定浮層的擺放照 `packages/design-system/src/tokens/elevation/elevation.spec.md`「擺放」(BL-352;user 2026-12-08「確保浮層彈出的位置有ssot,不要漂移」),
 *         在 DS 原始碼打包進空白頁的夾具上量畫面:
 *         F  欄位類選單(SelectMenu 經 Select / Combobox / PeoplePicker、DatePicker 與區間、TimePicker)比欄位寬、欄位在容器右三分之一 → 選單右緣 = 欄位右緣
 *            (第 2 條)。重現 BL-352 evidence[2] 的排法:1440×900、Dialog `width="xl"` 兩欄、右欄 w-72 貼右緣 —— 多選 PeoplePicker(Assignees)、
 *            單選 PeoplePicker(Reporter)、窄的 Select / Combobox / DatePicker / DatePicker.Range / TimePicker;同一批窄欄位放在左欄 → 左緣 = 欄位左緣。
 *            另一個 Dialog `width="md"`(置中、480 寬)右側的窄 Select:欄位中心在視窗中間三分之一、對話框右三分之一 → 右緣對齊(量「容器 = 對話框」)。
 *         W  選單不比欄位寬(右欄撐滿的 DatePicker:日曆 246 < 欄位寬)→ 左緣 = 欄位左緣(與改動前逐像素相同)。
 *         V / P  左右兩側都放不下(第 3 條):400×640 視窗、錨點在中間、浮層寬 300 —— Popover / DropdownMenu(side="right")/ DropdownMenu 子選單 /
 *            HoverCard / Tooltip / 右鍵選單(指標那一點往右)各一列:V = 整塊在視窗內、四邊離視窗 ≥ 8;P = 開在錨點下方、隔該家族的間距
 *            (右鍵選單 = 指標間距 2,其餘 8)、`data-side-fallback="bottom"`。
 *         E  碰撞邊距 = 8(第 3 條「離邊 collisionPadding」;elevation.spec.md「視窗邊緣碰撞」):HoverCard 貼視窗右緣 → 右緣離視窗 8(BL-352 前 12);
 *            子選單往下超出視窗被推回 → 下緣離視窗 8(BL-352 前 0)。
 *         D  手機寬度下帶時間的日期面板(date-picker.spec.md「行為」;2026-12-22):390×560 視窗,單日、帶秒(四欄)與區間三種 ——
 *            D-narrow-inside = 面板離視窗四邊 ≥ 8,月曆、每一欄時間、「確定」左右都在面板裡(修前右緣 494、「確定」按不到);
 *            D-narrow-reachable = 打開停在最上面看得到月曆,點一個時面板不跳(只捲時間那一欄,不得連外層一起捲),捲到底每一欄時間都看得到、「確定」不用捲就在畫面裡。
 *            對照列 C-wide-side-by-side:1280 寬時間欄照樣在月曆右邊、上下同高(一般寬度不變)。
 *         S  左右側的浮層捲到一半、視窗改大小(2026-12-26,BL-1339):S-scrolled-stays = 右側放得下 → 捲動位置不變;
 *            S-scrolled-stays-narrow = 左右都放不下、改開在上下側 → 捲動位置不變;
 *            S-shapes-like-fresh = 八種內容(內文、自己有上限、寫死高、倒著排、兩塊各自捲…)沒捲 / 捲到中間 / 捲到底,視窗變矮 → 停在跟重新打開一樣的地方;
 *            S-content-grows = 浮層蓋住錨點時,裡面的內容自己變長(浮層沒有重繪:圖片載入、裡面元件自己的狀態)→ 當格就擺好(中途沒有一格超出視窗)、停在跟重新打開一樣的地方;
 *            S-back-to-radix = 左右都放不下之後改成交給 Radix 擺(視窗變寬右側放得下了、使用端把 side 改成下方)→ 上限也交回,再變矮照樣整塊在視窗內;
 *            S-one-jump = 視窗變高時一次換到該在的地方、用上多出來的高(裡面自己吃可用高、內文裡有一小塊捲到底兩種),不一點一點爬;
 *            S-own-max-height = 使用端給了 maxHeight → 照那個高判,內文多長、捲到哪都一樣;
 *            S-inner-half = 裡面拿可用高的一半當上限(使用端沒給、有給 maxHeight 各一),捲到底時視窗變矮 → 一次到位,跟重新打開一樣;
 *            S-exact-fit = 下方空間剛好等於浮層的高 → 停在下方、不來回換;
 *            S-smooth-continues = 同一個情境,平滑捲到一半視窗變矮 → 照樣捲到底(BL-1361:不暫時放寬上限去量高);
 *            S-smooth-inner = 同上,捲的那一塊自己拿可用高當上限(ProfileCard 那種;使用端另外給了 maxHeight 也一樣)→ 照樣捲到底;
 *            S-inner-cap-changes = 裡面自己有上限的清單捲過之後放寬上限 → 下方放不下,改開到上方;收回去 → 停在上方(打開後不換邊);
 *            S-endless-scroll = 清單一直捲不停(程式每格捲)時放寬上限 → 照樣改開到上方(不等捲動停下);
 *         L  開在上方或下方的浮層打開後不換邊(BL-1450;「打開後不換邊」)。十三種:Popover 首選下方 / 首選上方 / 右側放不下改到上下、下拉選單、子選單改到上下、
 *            右鍵選單、HoverCard、Tooltip、Coachmark、單選(沒有搜尋列)、單選可搜尋、多選、選人。觸發點放在「首選那一側只放得下少的內容、另一側放得下多的」的地方:
 *            L-grow-once = 內容少時打開、開在首選側 → 變多放不下就換到另一側;之後再變少、再變多,每一格都在視窗內、總共只換一次;
 *            L-shrink-stays = 換過去之後內容變少 → 停在那一側,變回來 → 位置與高都跟變少之前一樣;
 *            L-moved-rejudges = 內容沒變,觸發點被推走、視窗變高 → 照當時的位置重判;
 *            L-shrunk-holds = 換過去、內容變少之後觸發點被推走 → 那一側還放得下就留著,放不下才換回首選側;
 *            L-reopen-rejudges = 內容多時開在另一側 → 關掉再打開、收到一半又打開,內容變少了 → 照現在的內容開在首選側;
 *            L-first-commit = 第一次提交比停下來高的清單(單選沒有搜尋列)→ 開在停下來之後放得下的那一側;
 *            L-visible-area = 手機鍵盤打開時,「放不放得下」照看得到的那一塊算;
 *            L-inner-scroll-kept = 上下都放不下、裡面捲到底,觸發點移幾 px → 裡面的捲動位置不變;
 *            L-late-options = 選項晚到 → 停在跟選項先到一樣的那一側、一樣高,中途畫出來的每一格都在視窗內;上下都放不下時也一樣;
 *            L-typing-stays = 打字篩到剩一筆、再刪光 → 每一步都在打開時那一側,字與焦點都在;
 *            L-cleared-shows-all = 刪光字之後 → 露出來的選項不比剛打開時少、清單一樣高;
 *            L-cleared-from-top = 刪光字之後 → 清單在最上面,反白的那一項整列看得到(command.spec.md「清單換了內容,反白與捲動跟著走」);
 *            L-typed-from-top = 清單捲在已選的最後一項,在欄位裡打字 → 回到最上面;L-wheel-stays = `virtualScroll` 的清單,打過字之後滾輪捲開再移滑鼠 → 停在捲到的地方;
 *            L-picked-in-view = 欄位內搜尋的多選打字篩過、挑一項(關鍵字自動清空、選項全部回來;遠端搜尋晚一步才回來、等的時候舊的列先收掉也一樣)→ 剛挑的那一項還反白、整列看得到(command.spec.md「清單換了內容,反白與捲動跟著走」);
 *            L-scrolled-away-stays = 使用者自己把反白的那一項捲走之後,選項又多一批 → 停在他捲到的地方,不拉回來;
 *            L-late-results-first = 遠端搜尋,打字篩過再刪一個字,新結果晚一步才到(搜尋框在欄位內、在浮層內)→ 反白第一個符合項、清單在最上面(command.spec.md「清單換了內容,反白與捲動跟著走」);
 *            L-late-list-from-top = 指令面板打字之後才放清單,往下捲再接著打字 → 清單在最上面、反白第一個符合項;
 *            L-page-keys-stay = 不可搜尋的單選開著按 PageDown、PageUp → 清單不動,反白的那一項整列看得到(select-menu.spec.md「A11y 預設」Keyboard);
 *            L-half-row-click-stays = 滑到露出半截的那一列、點它 → 勾起來,清單不動;
 *            L-wide-by-side = 開在左右側、內容的寬跟著開在哪一側變 → 換一次就停在下方,不來回閃、頁面不凍住;
 *            L-side-stays = 開在左右側的五種浮層與子選單:變寬換到對側之後,變窄、變寬、再變窄都留在那裡,每一格離觸發點 8、都在視窗內、總共只換一次、上緣不動;
 *            L-side-holds = 同上,變窄之後觸發點被推走、視窗縮小 → 這一側還放得下就留著,放不下才回首選側;
 *            L-side-rejudges = 同上,第一次打開、首選側放得下 → 開在首選側;內容沒變窄過 → 照當時的位置重判;關掉再打開 → 照現在的內容開;
 *            L-side-diagonal = 子選單留在左側時,滑鼠往左下斜著移進去 → 子選單一直開著;
 *            L-half-closed-holds = 改開在下方的收到一半又打開 → 照新的寬停好、記號在,之後推觸發點、縮視窗不換側;
 *            L-side-self-narrow = 內容第一次提交太寬、掛上後自己收窄到右側放得下 → 照新的寬重判,停在右側;
 *            L-side-own-width = 開在左右側、內容在左側寬右側窄:觸發點推到右側放得下的地方 → 換到右側就停,不被拉回左側;
 *            L-reopen-late-wide = 內容在 effect 裡才變寬、右側放不下改開在下方:點一下關掉再打開 → 看得到的第一格就在下方(只在 React 18 量:
 *            React 19 的這種更新跟擺位置同一輪做完,畫不出那一格,弄壞也不會紅);
 *            L-reopen-late-turn = 同一種小窗,開著一陣子之後內容才變寬而改開在下方:關掉再打開 → 一格都沒藏(同樣只在 React 18 量);
 *            L-reopen-switched-off = 同一種小窗,打開的同一刻產品把它改成不換側 → 看得見(同樣只在 React 18 量);
 *            L-chase-alive = 虛擬錨點跟著浮層走、判定永遠停不下來 → 頁面照樣有回應。
 *            對照列 C-list-below-fits:欄位在上半部 → 先到、晚到都開在下面。
 *            S-reopen-after-scroll = 剛捲完就關掉、馬上在別處打開 → 第一格就擺對(不等上一份的捲動停下)。
 *         期望值由本檔照規格算(間距 8、邊距 8、指標間距 2、三等分),不 import 元件常數。
 *         T  Tooltip 觸發點轉接收斂(2026-12-13 BL-481 第二輪規格核對必修 1、2):tooltip.tsx 的觸發點把 Radix 給的 props 轉接到自己畫的那一層,
 *            轉接必須收斂 —— 同一組 props 不得一直觸發重繪(否則 React「Maximum update depth exceeded」、整棵樹卸掉、觸發點消失)。
 *            另打包一支**React 開發版**的小 harness(StrictMode 的「掛載時 effect 多跑一次」只在開發版;depEnv = REACT_DEV_ENV,只在本閘),
 *            一般模式與 StrictMode 各掛一次:T-trigger-style = 傳 `style` 給 TooltipTrigger(Radix 外層 PopperAnchor 以 Slot 合併 props,
 *            每次重繪都產生新的 style 物件)→ 沒有例外、觸發點還在、滑過打開提示;T-suppressed-open = 從壓住(`open={false}`、沒有
 *            onOpenChange)直接變 `open={true}`(tooltip.spec.md「受控開關」的受控用法)→ 沒有例外、觸發點還在、提示打開。
 *            T 列在 DS 鎖檔的 React 與產品範本的 React 19 各跑一趟(後者 id 加 `-react19`;2026-12-22 BL-650)。
 *            突變也要在兩趟都紅;只在 React 18 發生的根因標 `react18Only`,React 19 那一列另有突變(tooltip-suppressed-open-not-live)證明會紅(2026-12-22 PR #201)。
 *            對照列 C-trigger-strict-dev:StrictMode 那一掛的掛載 layout effect 跑 2 次、一般模式 1 次 —— 證明 harness 真的是開發版、
 *            StrictMode 真的有重跑(否則 T-suppressed-open 的綠燈是零證據,M37)。
 *            2026-12-15(0.1.0-beta.165 合回點 CI 讀回:action-bar-toolbar F2 收成只剩圖示、鍵盤焦點在它身上時提示是空的):
 *            T-focus-on-mount = 觸發點掛上那一個 commit 裡收到焦點(同 hooks/use-overflow-items.ts 在新元素的 ref 掛上當下還焦點)→ 焦點在它身上、
 *            提示打開念原本的字;程式聚焦不是 :focus-visible = 儀器失效。修法讓「掛上時就活著」的觸發點照修前直接包、不走轉接,
 *            所以 T-trigger-style 另加「掛上時壓住、放開後才掛 Radix」那一型(轉接比 style 只在這一型跑得到),兩型 × 一般 / StrictMode。
 *            2026-12-22(BL-816;tooltip.spec.md「邊界狀態」「外層沒有 TooltipProvider」):T-provider-missing = 外層一份 Provider 都沒有時,
 *            放不下的唯讀 Input 照樣畫得出來、滑過看得到全文,可編輯 ↔ 唯讀 ↔ 停用來回切換輸入框是同一個元素、焦點還在;
 *            T-provider-shared = 外層有一份時一律用外層的:剛離開一個提示、滑到下一個立刻出現(instant-open)。每個提示各補一份
 *            (= 自包、劫持應用層設定)時掃描窗口不共用,第二個要重新等 0.5 秒(delayed-open)。
 *            2026-12-24(BL-NEW-1):T-held-outer = 產品自己控制開關的提示包著放不下的字:這次不開 → 讀得到全文;
 *            開了(當下或晚 200 毫秒)→ 只留外層那一個。
 *            2026-12-26(BL-1241):T-late-link-focused = 截斷的字掛上之後才由裡面的元件換成連結 / 輸入框,而且當場由程式放焦點
 *            (layout effect、effect、autoFocus)→ 主控台沒有錯誤;換好之後按 Tab 停上去,提示照樣出全文。
 *         A  Popover 同時有 `PopoverAnchor virtualRef` 與 `PopoverTrigger`(2026-12-18 BL-665,workspace 回報;popover.spec.md「邊界案例」
 *            「PopoverAnchor 與 PopoverTrigger 並存」):另打包一支 **React 19 開發版** harness(StrictMode 重放與 `<Activity>` 由藏到顯會重掛 ref 是 React 19 才有的;
 *            整棵樹是 React 18 時改用 apps/template 照範本裝的 React 19,REACT19_FROM),A-virtual-anchor-trigger = StrictMode 掛載、Activity 藏了再顯之後
 *            點觸發鈕 → 浮層左緣 = 虛擬錨點左緣、上緣 = 錨點下緣 + 8、看得到(修前 translate(0px, 8px),Radix 藏了外殼、DS 的 data-anchor-shown 又蓋回可見)。
 *            對照列 C-anchor-trigger-normal(一般模式 = 正式建置的路徑,修前修後都綠)、C-anchor-react19-replay(React ≥ 19、StrictMode 與 Activity 真的重掛 ref)。
 *            A-anchor-mismatch-hidden = Radix 定位用的錨點量不到(外殼上 --radix-popper-anchor-width / height 都是 0px)、DS 判的錨點看得到時,浮層藏著、
 *            不畫在別處(lib/overlay-anchor-visibility.ts「蓋回可見的前提」;popover.spec.md「錨點只露一小條」③):編輯器換節點只改 ref(浮層開著時
 *            virtualRef.current 改指新節點、沒有重畫,舊節點已脫離 —— 每個 popper 版本都不一致)+ 元素 PopoverAnchor 寫在 PopoverTrigger 前面(BL-667;
 *            popper 不把錨點交回自己時不一致)+ StrictMode / Activity 兩格(同上)看得到就要貼在錨點;對照列 C-anchor-mismatch-exists 證明
 *            換節點那一格真的不一致(Radix 0px × 0px、外殼被藏、DS 錨點有大小)—— 鎖檔與範圍內最新依賴兩棵樹上守門都不空轉。
 *            A-anchor-element-before-trigger(2026-12-19 BL-667;取代 C-anchor-order-by-radix)= 元素 PopoverAnchor 寫在 PopoverTrigger 前面,一般模式 /
 *            StrictMode 重放 / Activity 由藏到顯三格:Radix 外殼上的錨點 = 元素錨點的大小、看得到、貼在錨點下方隔 8。A-caret-anchor-shown = 游標錨點(寬 0、高 20)在裁切容器裡靠邊 4px、Radix 藏了外殼,
 *            DS 照「只露一小條」蓋回可見、貼在游標下方 —— 寬 0 不是「量不到」;對照列 C-caret-radix-hides 證明 Radix 真的藏了、量到 0 × 20。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上各造一個根因突變(MUTANTS),每個突變必須**剛好**紅它負責的那幾列,
 *       契約列每一條都要被某個突變弄紅過;對照列(C:撐滿右欄的 Select —— 選單與欄位等寬,start / end 都對齊;首選側放得下的 Popover 照 Radix
 *       開在右側隔 8)在現行原始碼與每個突變上都綠。
 *       兩面對照(2026-12-08,BL-352):`--root=` 指到改動前的樹(pkg/b162 c41bc9cd 的 git archive)→ F 列(PeoplePicker 多選 / 單選、窄欄位右欄)、
 *       F-md、V / P(DropdownMenu / 子選單 / HoverCard / Tooltip / 右鍵選單)、E 兩列紅;Popover 的 V / P、W、C 綠(Popover 本體 BL-351 已做)。
 *       T 列兩面對照(2026-12-13,BL-481):`--root=` 指到 pkg/b163-perf 7f4219c2 的樹(修這兩條之前)→ T-trigger-style、T-suppressed-open 紅
 *       (一般模式與 StrictMode 各自紅在哪一掛,印在實得);現行原始碼綠;e39736fe(BL-481 之前)的樹 T 列也綠(修前本來就正常)。
 *       T-focus-on-mount 兩面對照(2026-12-15):`--root=` 指到 pkg/b163 83af2bcb 的樹(修這一格之前)→ 紅;main 17543fe9 的樹與現行原始碼綠。
 *       A 列兩面對照(2026-12-18,BL-665):`--root=` 指到 1b557ff3 的樹(git archive,修前)→ A-virtual-anchor-trigger 紅(StrictMode 與 Activity 兩掛都在 (0, 8)、
 *       看得到),兩條對照綠;現行原始碼綠。
 *       可見判定的守門(同日):修前樹 A-anchor-mismatch-hidden 也紅(三格都看得到、在 (0, 8),Radix 外殼上錨點 0px × 0px、data-anchor-shown);
 *       突變 anchor-visibility-no-radix-size-guard(拿掉守門)只紅 A-anchor-mismatch-hidden;
 *       anchor-visibility-lost-either-axis(寬或高一邊 0 就判量不到)只紅 A-caret-anchor-shown。
 *       2026-12-24(BL-911):相依範圍下緣升到 popover 1.4.1(popper 1.5.1),錨點由 Radix 自己交回,DS 為舊版寫的兩段補救連同它們的突變拿掉;
 *       改由突變 popper-anchor-no-reassert(把 popper 那一段改回 1.5.0 的寫法)只紅 A-virtual-anchor-trigger 與 A-anchor-element-before-trigger,
 *       A-anchor-mismatch-hidden 照綠(浮層藏著、不畫在 (0, 8))。
 *   綠: 現行原始碼每列都量到且符合。harness 載不起來 / 浮層打不開 / 位置等不到靜止 / 前提不成立(例:該寬的選單不比欄位寬)= 儀器失效
 *       (INSTRUMENT-FAIL,exit 1),不得讀成通過。
 *   註: 不需要 storybook(DS 原始碼打包進空白頁,`scripts/lib/ds-source-harness.mjs`;樣式用同一棵樹編出來的 DS CSS)。認 `--root=`,
 *       在範圍內最新依賴的樹上也跑(scripts/gates/static/ds-range-latest-root.mjs RANGE_LATEST_LANE;擺放靠 @radix-ui/react-popper 與 @floating-ui/dom)。
 *       截圖:`--shots=<目錄>` 另把 F 場景(PeoplePicker 多選打開)拍成 PNG(修前修後對照用,不影響判定)。
 *
 * 用法:
 *   node scripts/gates/browser/overlay-placement-invariant.mjs                 判定(現行原始碼)
 *   node scripts/gates/browser/overlay-placement-invariant.mjs --selftest      對照組(全部單一根因突變;基準 = 一趟完整判定)
 *   node scripts/gates/browser/overlay-placement-invariant.mjs --selftest --shard=<k>/<n>  對照組只跑第 k 片(CI 用,見下方 SHARD)
 *   node scripts/gates/browser/overlay-placement-invariant.mjs --root=<dir>    改量另一棵原始碼(修改前的基準樹 / 範圍內最新依賴的樹)
 *   node scripts/gates/browser/overlay-placement-invariant.mjs --shots=<dir>   另拍 F 場景截圖
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_BROWSER_LANES, lanesFromArgs, pageLanes, runLanes } from '../../lib/browser-lanes.mjs'
import { holdExit, holdTimers, mustHaveHeld } from '../../lib/key-in-gap.mjs'
import { PageException, pageExceptionControl, productLine, watchPage } from '../../lib/page-exceptions.mjs'
import { INSTRUMENT_FAIL_MARKER, closeBrowserBetweenRounds, installPendingTimerLedger, launchBrowserOrSkip, untilSettled } from '../../lib/launch-browser.mjs'
import { InstrumentError, POPPER_NO_REASSERT_ENV, REACT19_TEMPLATE, REACT_DEV_ENV, REPO_ROOT, WAIT_CAP_MS, bundleDsHarness, compileDsCss, heardPage, mountHarness, mutantFor, radixOverlayVersions, replaceOnce, resolveSourceRoot, shardFromArgs } from '../../lib/ds-source-harness.mjs'

const SELFTEST = process.argv.includes('--selftest')
/**
 * `--shard=<k>/<n>`:對照組只跑第 k 片(ci.yml verify-browser-overlay-placement 的 matrix)。基準與每個突變都是一整趟、一樣重,所以排成一列照順序輪流分;
 * 基準排第一個 = 只在第 0 片跑。各片各自驗「剛好紅它的 expectRed」;「每一條契約列都有突變會讓它紅」由第 0 片照宣告驗(各片都證明了實得 = 宣告,合起來才完整)。
 */
const SHARD = shardFromArgs()
if (SHARD && !SELFTEST) { console.error('✗ --shard 只能跟 --selftest 一起用(判定只有一趟,不分片)'); process.exit(2) }
const SHOTS = process.argv.find((a) => a.startsWith('--shots='))?.slice('--shots='.length) ?? null
const SOURCE_ROOT = resolveSourceRoot()
/** 規格值(elevation.spec.md「浮層間距」8、「視窗邊緣碰撞」8、右鍵選單離指標 2;三等分)—— 刻意不 import 元件常數 */
const GAP = 8
const VIEWPORT_EDGE_GAP = 8
const POINTER_GAP = 2
const TOL = 1
const WIDE = { width: 1440, height: 900 }
const SMALL = { width: 400, height: 640 }
/** 正在收起的那一個浮層:要「收到一半」時先停住它的收起動畫(holdExit),不數格數 */
const CLOSING = '[data-radix-popper-content-wrapper] > [data-state="closed"]'
/** D 列:手機寬度;高度取放不下整個面板的值,才量得到面板裡面捲 */
const NARROW = { width: 390, height: 560 }
/** 右鍵選單那一列按下去的指標座標(左右置中:兩側都放不下) */
const CONTEXT_POINT = Object.freeze({ x: SMALL.width / 2, y: 220 })

/** F / W / C 列:場景、欄位、期望(end = 右緣對齊;start = 左緣對齊);wider = 前提「選單比欄位寬」/「不比欄位寬」 */
const FIELD_ROWS = [
  { id: 'F-xl-right-people-multi', dialog: 'xl', probe: 'pp-multi', want: 'end', wider: true, what: '右欄 PeoplePicker 多選(Assignees,BL-352 evidence[2] 重現)' },
  { id: 'F-xl-right-people-single', dialog: 'xl', probe: 'pp-single', want: 'end', wider: true, what: '右欄 PeoplePicker 單選(Reporter)' },
  { id: 'F-xl-right-select', dialog: 'xl', probe: 'select-narrow', want: 'end', wider: true, what: '右欄窄 Select(寬 120)' },
  { id: 'F-xl-right-combobox', dialog: 'xl', probe: 'combobox-narrow', want: 'end', wider: true, what: '右欄窄 Combobox(寬 120)' },
  { id: 'F-xl-right-date', dialog: 'xl', probe: 'date-narrow', want: 'end', wider: true, what: '右欄窄 DatePicker(寬 140)' },
  { id: 'F-xl-right-range', dialog: 'xl', probe: 'range-narrow', want: 'end', wider: true, what: '右欄窄 DatePicker.Range(寬 200)' },
  { id: 'F-xl-right-time', dialog: 'xl', probe: 'time-narrow', want: 'end', wider: true, what: '右欄窄 TimePicker(寬 110)' },
  { id: 'F-xl-left-select', dialog: 'xl', probe: 'left-select', want: 'start', wider: true, what: '左欄窄 Select' },
  { id: 'F-xl-left-date', dialog: 'xl', probe: 'left-date', want: 'start', wider: true, what: '左欄窄 DatePicker' },
  { id: 'F-xl-left-time', dialog: 'xl', probe: 'left-time', want: 'start', wider: true, what: '左欄窄 TimePicker' },
  { id: 'F-md-right-select', dialog: 'md', probe: 'md-select', want: 'end', wider: true, what: 'md 對話框右側窄 Select(視窗中間三分之一、對話框右三分之一)' },
  { id: 'W-xl-right-date-fill', dialog: 'xl', probe: 'date-fill', want: 'start', wider: false, what: '右欄撐滿的 DatePicker(日曆不比欄位寬)→ 左緣對齊,同改動前' },
  { id: 'C-xl-right-select-fill', dialog: 'xl', probe: 'select-fill', want: 'both', wider: false, control: true, what: '右欄撐滿的 Select(選單 = 欄位寬,左右緣都對齊)' },
]
/** V / P 列:左右兩側都放不下的各浮層家族 */
const SIDE_FAMILIES = ['popover', 'dropdown', 'submenu', 'hovercard', 'tooltip', 'context']

const FAMILY_NAMES = { popover: 'Popover', dropdown: 'DropdownMenu', submenu: 'DropdownMenu 子選單', hovercard: 'HoverCard', tooltip: 'Tooltip', context: '右鍵選單' }
const F_END_IDS = FIELD_ROWS.filter((r) => r.want === 'end').map((r) => r.id)

/** 把「固定的可用高 → offsetHeight」換成別的量法(一段接在 get height() 裡的程式) */
const measureBy = (src, body) => replaceOnce(src, /ownCap = true\n\s+node\.style\.setProperty\([^\n]*\n\s+return node\.offsetHeight/, body)
/** 修前的量法:暫時拿掉高度上限量一次再放回(restore = 把被夾回 0 的捲動位置也放回去) */
const liftCap = (src, restore) => measureBy(src, `const scrolled = [node, ...node.querySelectorAll('*')].filter((el) => el.scrollTop).map((el) => [el, el.scrollTop] as const)
            const previous = node.style.maxHeight
            node.style.maxHeight = 'none'
            const height = node.offsetHeight
            node.style.maxHeight = previous
            ${restore ? 'for (const [el, top] of scrolled) el.scrollTop = top' : ''}
            return height`)

const MUTANTS = [
  {
    id: 'height-lifts-cap',
    what: '修前(BL-1361):量高時暫時拿掉高度上限、量完把捲動位置放回去 —— 平滑捲動停在半路',
    file: 'lib/overlay-placement.ts',
    expectRed: ['S-smooth-continues', 'S-smooth-inner', 'S-scrolled-stays-narrow', 'S-own-max-height', 'S-one-jump', 'S-content-grows'],
    apply: (src) => liftCap(src, true),
  },
  {
    id: 'height-lifts-cap-loses-scroll',
    // 平滑捲動不紅:夾回 0 之後瀏覽器照樣捲到底,弄斷它的是「放回去」那一下
    what: '修前(BL-1339):暫時拿掉高度上限量一次,量完不把捲動位置放回去',
    file: 'lib/overlay-placement.ts',
    expectRed: ['S-scrolled-stays-narrow', 'S-own-max-height', 'S-one-jump', 'S-content-grows'],
    apply: (src) => liftCap(src, false),
  },
  {
    id: 'height-always-lifted',
    what: '修前(BL-1339):用不到高的時候也照量',
    file: 'lib/overlay-placement.ts',
    expectRed: ['S-scrolled-stays', 'S-scrolled-stays-narrow', 'S-own-max-height', 'S-one-jump', 'S-content-grows', 'L-inner-scroll-kept'],
    apply: (src) => replaceOnce(liftCap(src, false), /const align = o\.fieldAlign/, 'void size.height\n  const align = o.fieldAlign'),
  },
  {
    id: 'judge-waits-for-scroll',
    what: '捲動中先不判、停 0.1 秒再判,沒有上限、重新打開也不清(BL-1361 的上一版少了兩道補救)',
    file: 'lib/overlay-placement.ts',
    expectRed: ['S-endless-scroll', 'S-reopen-after-scroll'],
    apply: (src) => replaceOnce(replaceOnce(src, /const evaluate = React\.useCallback\(\(\) => \{/, 'const scrolledAt = React.useRef(0), retry = React.useRef(0)\n  const evaluate = React.useCallback(() => {\n    clearTimeout(retry.current)\n    if (Date.now() - scrolledAt.current < 100) { retry.current = window.setTimeout(evaluate, 100); return }'),
      /const stop = watchPopper\(node, resized\)/, 'node.addEventListener("scroll", () => { scrolledAt.current = Date.now() }, true)\n    const stop = watchPopper(node, resized)'),
  },
  {
    id: 'cap-follows-side',
    what: '可用高照 Radix 按「現在擺在哪」算的 —— 浮層貼到邊時長不大,內容變長沒有東西通知重判;裡面自己吃可用高時,擺法與高互相追',
    file: 'lib/overlay-placement.ts',
    expectRed: ['S-one-jump', 'S-content-grows', 'S-inner-cap-changes', 'S-endless-scroll', 'L-late-options', 'L-grow-once'],
    apply: (src) => replaceOnce(src, /\n\s+node\.style\.setProperty\(OVERLAY_AVAILABLE_HEIGHT_VAR, [^\n]*/, ''),
  },
  {
    id: 'cap-on-frame',
    what: '不改可用高,直接在外框寫死 max-height —— 蓋掉使用端自己給的,交回 Radix 擺時也還留著',
    file: 'lib/overlay-placement.ts',
    expectRed: ['S-own-max-height', 'S-back-to-radix', 'S-one-jump', 'D-narrow-inside', 'L-inner-scroll-kept'],
    apply: (src) => replaceOnce(src, /node\.style\.setProperty\(OVERLAY_AVAILABLE_HEIGHT_VAR, /, "node.style.setProperty('max-height', "),
  },
  {
    id: 'judge-next-frame',
    what: '浮層變大小時晚一格才換位置 —— 內容變長的那一格超出視窗',
    file: 'lib/overlay-placement.ts',
    // L-side-*:晚一格時 Radix 已經翻回首選側,判定讀到的就是首選側,不會再拉回對側
    // L-wide-by-side:Radix 擺好的那一刻沒有馬上判,內容已經變窄 → 打開時離開下方一次
    expectRed: ['S-content-grows', 'L-side-stays', 'L-side-holds', 'L-side-diagonal', 'L-wide-by-side', 'L-half-closed-holds'],
    // 固定晚一格,不寫成交給 React 自己排:那樣打開的頭幾格會跟 Radix 的擺放搶先後,紅哪幾列不固定
    apply: (src) => replaceOnce(src, /\(\) => flushSync\(evaluate\)/, '() => { requestAnimationFrame(() => flushSync(evaluate)) }'),
  },
  {
    id: 'cap-never-handed-back',
    what: '改成 Radix 擺之後上限不交回 —— 視窗再變矮就超出去',
    file: 'lib/overlay-placement.ts',
    expectRed: ['S-back-to-radix', 'D-narrow-inside', 'L-inner-scroll-kept', 'L-late-options'],
    apply: (src) => replaceOnce(src, /\n {4}if \(!ownCap\) [^\n]*/, ''),
  },
  {
    id: 'height-adds-unscrolled',
    what: '不固定可用高,把捲動區還沒捲到的量加上去當作高 —— 捲到底時加 0,壓住了還說放得下',
    file: 'lib/overlay-placement.ts',
    expectRed: ['S-shapes-like-fresh', 'S-inner-half', 'S-content-grows', 'S-own-max-height', 'S-inner-cap-changes', 'L-grow-once', 'S-endless-scroll'],
    apply: (src) => measureBy(src, `return node.offsetHeight + Math.max(0, ...[...node.querySelectorAll('*')].map((el) => (/auto|scroll/.test(getComputedStyle(el).overflowY) ? el.scrollHeight - el.clientHeight - Math.abs(el.scrollTop) : 0)))`),
  },
  {
    id: 'height-probes-one-pixel',
    what: '不固定可用高,放寬 1px 看有沒有長高來判「壓住了沒」—— 裡面拿可用高的一半時只長 0.5px,看不出來',
    file: 'lib/overlay-placement.ts',
    expectRed: ['S-inner-half', 'S-content-grows'],
    apply: (src) => measureBy(src, `const before = node.offsetHeight
            node.style.setProperty(OVERLAY_AVAILABLE_HEIGHT_VAR, \`calc(\${getComputedStyle(node).getPropertyValue(OVERLAY_AVAILABLE_HEIGHT_VAR) || '100vh'} + 1px)\`)
            const height = node.offsetHeight
            node.style.removeProperty(OVERLAY_AVAILABLE_HEIGHT_VAR)
            return height === before ? height : 1e6`),
  },
  {
    id: 'exact-fit-does-not-fit',
    what: '空間剛好等於浮層的高也算放不下',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['S-exact-fit'],
    apply: (src) => replaceOnce(src, /space\[s\] >= \(horizontal/, 'space[s] > (horizontal'),
  },
  {
    id: 'height-remembered',
    what: '量過一次就一直用那個高 —— 內容變了還是舊的',
    file: 'lib/overlay-placement.ts',
    expectRed: ['S-inner-cap-changes', 'S-endless-scroll', 'S-content-grows', 'S-one-jump', 'L-grow-once', 'L-shrink-stays', 'L-shrunk-holds'],
    apply: (src) => replaceOnce(src, /return node\.offsetHeight/, 'return ((node as any).__height ??= node.offsetHeight)'),
  },
  {
    id: 'field-align-off',
    what: '欄位類選單不判 align(PopoverContent 不讀 FieldMenuAlignScope)= 修前:一律左緣對齊',
    file: 'components/Popover/popover.tsx',
    expectRed: F_END_IDS,
    apply: (src) => replaceOnce(src, /const fieldAlign = React\.useContext\(FieldMenuAlignContext\)/, 'const fieldAlign = false && React.useContext(FieldMenuAlignContext)'),
  },
  {
    id: 'field-align-ignores-width',
    what: '欄位類選單不比欄位寬也照位置判(拿掉「不比欄位寬 → start」)—— 右欄撐滿的日曆改成右緣對齊,與改動前不同',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['W-xl-right-date-fill'],
    apply: (src) => replaceOnce(src, /\n\s*if \(width <= anchor\.width\) return 'start'/, ''),
  },
  {
    id: 'field-align-always-end',
    what: '欄位類選單比欄位寬就一律右緣對齊(不看欄位在容器的哪裡)—— 左欄的選單改成往左長、跑出對話框',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['F-xl-left-select', 'F-xl-left-date', 'F-xl-left-time'],
    apply: (src) => replaceOnce(src, /return anchorAlign\(anchor, container\) === 'end' \? 'end' : 'start'/, "return 'end'"),
  },
  {
    id: 'container-is-viewport',
    what: '容器一律當成視窗(不找觸發點所在的對話框)—— md 對話框右側的欄位落在視窗中間三分之一,判成左緣對齊',
    file: 'lib/overlay-placement.ts',
    expectRed: ['F-md-right-select'],
    apply: (src) => replaceOnce(src, /const box = element\?\.closest\(PLACEMENT_CONTAINER_SELECTOR\)\?\.getBoundingClientRect\(\)/, 'const box = null as DOMRect | null | undefined'),
  },
  // *-no-placement 五道都紅 L-side-stays、L-side-holds:沒有人判「留下」,變窄就被 Radix 翻回首選側;子選單再加 L-side-diagonal(那一列要它先留在左側)
  {
    id: 'popover-no-placement',
    what: 'PopoverContent 不經共用擺放(左右都放不下只翻對側、欄位類選單不判 align)',
    file: 'components/Popover/popover.tsx',
    expectRed: ['V-popover', 'P-popover', 'L-side-stays', 'L-side-holds', ...F_END_IDS, 'S-own-max-height', 'S-exact-fit', 'S-inner-cap-changes', 'S-endless-scroll', 'S-reopen-after-scroll', 'L-late-options', 'L-typing-stays', 'L-cleared-shows-all', 'L-grow-once', 'L-visible-area', 'L-shrunk-holds', 'L-wide-by-side', 'L-half-closed-holds', 'L-reopen-late-wide', 'L-reopen-late-turn'],
    apply: (src) => replaceOnce(src, /enabled: !coverAnchor, side, align, sideOffset, avoidCollisions, collisionPadding, fieldAlign,/, 'enabled: false, side, align, sideOffset, avoidCollisions, collisionPadding, fieldAlign,'),
  },
  {
    id: 'dropdown-no-placement',
    what: 'DropdownMenuContent 不經共用擺放(BL-352 前:左右都放不下只翻對側)—— 右鍵選單同一支',
    file: 'components/DropdownMenu/dropdown-menu.tsx',
    expectRed: ['V-dropdown', 'P-dropdown', 'V-context', 'P-context', 'L-grow-once', 'L-side-stays', 'L-side-holds'],
    apply: (src) => replaceOnce(src, /enabled: true, side, align, sideOffset, avoidCollisions, collisionPadding, fieldAlign,\n(\s*)reference: \(\) => placementReferenceOf\(anchorRegistry, "dropdown-menu"\)/, (m, sp) => `enabled: false, side, align, sideOffset, avoidCollisions, collisionPadding, fieldAlign,\n${sp}reference: () => placementReferenceOf(anchorRegistry, "dropdown-menu")`),
  },
  {
    id: 'context-anchor-off-pointer',
    what: '右鍵選單的透明錨點沒放在指標上(高了 40;選單跟著錨點走,拿 DS 自己的錨點比就看不到)',
    file: 'components/ContextMenu/context-menu.tsx',
    expectRed: ['P-context', 'L-grow-once'],
    apply: (src) => replaceOnce(src, /top: place\.top, width: place\.width \?\? 0,/, 'top: place.top - 40, width: place.width ?? 0,'),
  },
  {
    id: 'submenu-no-placement',
    what: 'DropdownMenuSubContent 不經共用擺放(BL-352 前)',
    file: 'components/DropdownMenu/dropdown-menu.tsx',
    expectRed: ['V-submenu', 'P-submenu', 'L-grow-once', 'L-shrunk-holds', 'L-side-stays', 'L-side-holds', 'L-side-diagonal'],
    apply: (src) => replaceOnce(src, /enabled: true, side: OVERLAY_PREFERRED_PLACEMENT\.subMenu\.side,/, 'enabled: false, side: OVERLAY_PREFERRED_PLACEMENT.subMenu.side,'),
  },
  {
    id: 'submenu-locked-no-align-offset',
    what: '子選單改擺時只換 sideOffset、不換 alignOffset(side 被 Radix 鎖死,開在下方要靠 alignOffset 往下移)',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['P-submenu', 'L-grow-once', 'L-shrunk-holds'],
    apply: (src) => replaceOnce(src, /alignOffset: y == null \? 0 : Math\.round\(y - anchor\.top\),/, 'alignOffset: 0,'),
  },
  {
    id: 'submenu-sticky-partial',
    what: '子選單改擺時留著 Radix 預設 sticky="partial"(limitShift 把位移夾在 SubTrigger 上下緣之間 → 開在下方時貼死 SubTrigger、少了 8 的間距)',
    file: 'components/DropdownMenu/dropdown-menu.tsx',
    expectRed: ['P-submenu'],
    apply: (src) => replaceOnce(src, /sticky=\{placement\?\.fallbackSide \? "always" : undefined\}/, 'sticky={undefined}'),
  },
  {
    id: 'hovercard-no-placement',
    what: 'HoverCardContent 不經共用擺放(BL-352 前)',
    file: 'components/HoverCard/hover-card.tsx',
    expectRed: ['V-hovercard', 'P-hovercard', 'L-grow-once', 'L-wide-by-side', 'L-side-stays', 'L-side-holds', 'L-half-closed-holds'],
    apply: (src) => replaceOnce(src, /enabled: true, side, align, sideOffset, avoidCollisions, collisionPadding,\n(\s*)reference: \(\) => placementReferenceOf\(anchorRegistry, "hover-card"\)/, (m, sp) => `enabled: false, side, align, sideOffset, avoidCollisions, collisionPadding,\n${sp}reference: () => placementReferenceOf(anchorRegistry, "hover-card")`),
  },
  {
    id: 'tooltip-no-placement',
    what: 'TooltipContent 不經共用擺放(BL-352 前)',
    file: 'components/Tooltip/tooltip.tsx',
    expectRed: ['V-tooltip', 'P-tooltip', 'L-grow-once', 'L-shrink-stays', 'L-shrunk-holds', 'L-side-stays', 'L-side-holds'],
    apply: (src) => replaceOnce(src, /enabled: true, side, align, sideOffset, avoidCollisions, collisionPadding,\n(\s*)reference: \(\) => placementReferenceOf\(registry, "tooltip"\)/, (m, sp) => `enabled: false, side, align, sideOffset, avoidCollisions, collisionPadding,\n${sp}reference: () => placementReferenceOf(registry, "tooltip")`),
  },
  {
    id: 'tooltip-relay-style-identity',
    what: 'Tooltip 觸發點轉接比 style 只比身分(BL-481 7f4219c2):Slot 每次重繪產生新的 style 物件 → 永遠判成變了、一直重繪',
    file: 'components/Tooltip/tooltip.tsx',
    expectRed: ['T-trigger-style'],
    apply: (src) => replaceOnce(src, /Object\.is\(a, b\) \|\| \(isPlainObject\(a\) && isPlainObject\(b\) && sameEntries\(a, b, Object\.is\)\)/, 'Object.is(a, b)'),
  },
  {
    id: 'tooltip-relay-updater-replay',
    what: 'Tooltip 觸發點轉接改回 updater 函式比 prev(BL-481 7f4219c2):StrictMode 重跑的 layout effect 在 passive 階段送出、優先序較低,'
      + '之後的更新每次重繪都從舊 base 重放、updater 每次回傳新物件 → 停不下來',
    file: 'components/Tooltip/tooltip.tsx',
    // 只有 React 18:低優先序的更新在同步重繪時被跳過、之後重放,才會停不下來。React 19 一次重繪就把 Sync / InputContinuous / Default 三級一起做完
    //(react-dom 19.3.1 getHighestPriorityLanes 的 `lanes & 42`;18.3.1 同名函式三級各自回傳),沒有「跳過再重放」這一步 —— 2026-12-22 CI 實測照綠。
    // React 19 那一列由 tooltip-suppressed-open-not-live 證明會紅
    react18Only: true,
    // T-late-link-focused:截斷的字也是先壓住、焦點進來才活過來,走同一段轉接 → 同樣停不下來、整棵樹卸掉
    expectRed: ['T-late-link-focused', 'T-suppressed-open'],
    apply: (src) => replaceOnce(src, /      const prev = lastRelayed\.current\n      if \(prev && sameRelayed\(prev, attrs, handlerKeys\)\) return\n      const changed = \{ attrs, handlerKeys \}\n      lastRelayed\.current = changed\n      setRelayed\(changed\)\n/,
      '      setRelayed((prev) => (prev && sameRelayed(prev, attrs, handlerKeys) ? prev : { attrs, handlerKeys }))\n'),
  },
  {
    id: 'tooltip-suppressed-open-not-live',
    what: '壓住過的提示只有改回不受控(open 不傳)才接上 Radix,漏接「直接變 open={true}」:觸發點與內容都沒掛上 → 提示不打開(不分 React 版本)',
    file: 'components/Tooltip/tooltip.tsx',
    expectRed: ['T-suppressed-open'],
    apply: (src) => replaceOnce(replaceOnce(src, /  if \(!suppressed && !everLive\) setEverLive\(true\)\n/, '  if (openProp === undefined && !everLive) setEverLive(true)\n'),
      /value=\{everLive \|\| !suppressed\}/, 'value={everLive}'),
  },
  {
    id: 'tooltip-live-at-mount-relayed',
    what: 'Tooltip 掛上時就活著的觸發點也走轉接(0.1.0-beta.165 合回點 83af2bcb 的寫法)、接上之後又不補開:span 掛上那一個 commit 身上沒有 Radix 的 handler,'
      + '那一刻收到的焦點開不了提示',
    file: 'components/Tooltip/tooltip.tsx',
    // 現在有兩道:掛上時就活著的直接包、走轉接的接上之後補開(2027-01-02 BL-1617)。只弄壞第一道,第二道會補開,提示照樣出得來 → 兩道一起弄壞才重現。
    // 只弄壞第二道由 escape-and-focus-contract-invariant.mjs 的 truncated-host-measured-late 證明會紅
    expectRed: ['T-focus-on-mount'],
    apply: (src) => replaceOnce(replaceOnce(src, /  const \[mountedLive\] = React\.useState\(live\)\n/, '  const [mountedLive] = React.useState(false)\n'),
      /        if \(opensOnFocus\(event\)\) queueMicrotask\(.*\n/, ''),
  },
  {
    id: 'tooltip-no-fallback-provider',
    what: '外層沒有 TooltipProvider 時不補(BL-816 修前):Radix 丟錯,整棵樹卸掉、欄位不見',
    file: 'components/Tooltip/tooltip.tsx',
    expectRed: ['T-provider-missing'],
    apply: (src) => replaceOnce(src, /return insideProvider \? tooltip : <TooltipProvider>\{tooltip\}<\/TooltipProvider>/, 'return tooltip'),
  },
  {
    id: 'tooltip-always-own-provider',
    what: '每個提示一律自包一份 Provider(劫持應用層的設定):外層的掃描窗口用不到,滑到下一個又要等 0.5 秒',
    file: 'components/Tooltip/tooltip.tsx',
    expectRed: ['T-provider-shared'],
    apply: (src) => replaceOnce(src, /return insideProvider \? tooltip : <TooltipProvider>/, 'return <TooltipProvider>'),
  },
  {
    id: 'tooltip-no-scan-window',
    what: '掃描窗口沒了(`skipDelayDuration` 是 0):滑到相鄰那顆又要等 0.5 秒 —— 這時一個計時都扣不到,要報產品不對,不是「沒量到」',
    file: 'components/Tooltip/tooltip.tsx',
    expectRed: ['T-provider-shared'],
    apply: (src) => replaceOnce(src, /skipDelayDuration = MOTION_DELAY_SKIP_MS/, 'skipDelayDuration = 0'),
  },
  {
    id: 'tooltip-yields-to-held-outer',
    what: '產品控制、這次不開的外層也讓位(修前):全文與說明兩個都不出',
    file: 'components/Tooltip/tooltip.tsx',
    expectRed: ['T-held-outer'],
    apply: (src) => replaceOnce(src, /    if \(layer\.heldClosed\) \{\n      if \(trigger\.contains\(el\)\) layer\.waiting\.add\(self\)\n      continue\n    \}\n/, ''),
  },
  {
    id: 'tooltip-held-outer-keeps-inner',
    what: '外層晚一點才開時不收裡面的:兩個提示互蓋(BL-816)',
    file: 'components/Tooltip/tooltip.tsx',
    expectRed: ['T-held-outer'],
    apply: (src) => replaceOnce(src, /for \(const inner of layer\.waiting\) inner\.dismiss\(\)/, 'void 0'),
  },
  {
    id: 'truncated-focus-flushes-in-effect',
    what: '焦點進到截斷的字裡就強制同步重畫(BL-1241 第一版):程式放的焦點還在 React 的 effect 裡,開發模式報錯',
    file: 'patterns/element-anatomy/truncated-text.tsx',
    expectRed: ['T-late-link-focused'],
    apply: (src) => replaceOnce(src, /onFocusCapture=\{engaged \? undefined : engage\}/, 'onFocusCapture={engaged ? undefined : () => flushSync(engage)}'),
  },
  {
    id: 'popper-anchor-no-reassert',
    what: 'Radix 不把錨點交回自己(react-popper 1.5.0 以前的寫法;BL-911):React 19 StrictMode 重放 / Activity 由藏到顯、元素錨點寫在 Trigger 前面時,'
      + '錨點停在已脫離的第一顆按鈕(BL-665、BL-667 回報的樣子)',
    depEnv: POPPER_NO_REASSERT_ENV,
    expectRed: ['A-anchor-element-before-trigger', 'A-virtual-anchor-trigger'],
  },
  {
    id: 'anchor-visibility-no-radix-size-guard',
    what: '錨點可見判定拿掉「Radix 的錨點量不到就不蓋回」(BL-665 修前的判定):DS 判登記處的錨點看得到,就把 Radix 對 0×0 錨點藏起的浮層蓋回可見 → 畫在 (0, 8)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['A-anchor-mismatch-hidden'],
    apply: (src) => replaceOnce(src, /node\.toggleAttribute\(SHOWN, !\(hidden \|\| lost\) && /, 'node.toggleAttribute(SHOWN, !hidden && '),
  },
  {
    id: 'anchor-visibility-lost-either-axis',
    what: '「Radix 的錨點量不到」改成寬或高任一邊是 0:游標類的虛擬錨點(寬 0)被誤判成量不到,只露一小條時不再蓋回可見',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['A-caret-anchor-shown'],
    apply: (src) => replaceOnce(src, /radix\("width"\) === 0 && radix\("height"\) === 0/, '(radix("width") === 0 || radix("height") === 0)'),
  },
  {
    id: 'hovercard-padding-12',
    what: 'HoverCard 碰撞邊距改回 12(BL-352 前的值)',
    file: 'components/HoverCard/hover-card.tsx',
    expectRed: ['E-hovercard-edge'],
    apply: (src) => replaceOnce(src, /avoidCollisions = true, collisionPadding = OVERLAY_COLLISION_PADDING, hideWhenDetached/, 'avoidCollisions = true, collisionPadding = 12, hideWhenDetached'),
  },
  {
    id: 'submenu-padding-zero',
    what: '子選單不傳碰撞邊距(BL-352 前 = Radix 預設 0,貼死視窗邊)',
    file: 'components/DropdownMenu/dropdown-menu.tsx',
    expectRed: ['E-submenu-bottom'],
    apply: (src) => replaceOnce(src, /alignOffset = 0, collisionPadding = OVERLAY_COLLISION_PADDING, avoidCollisions = true, style, \.\.\.props \}, ref\) => \{/, 'alignOffset = 0, collisionPadding = 0, avoidCollisions = true, style, ...props }, ref) => {'),
  },
  {
    id: 'side-by-popper',
    what: '修前(BL-1450):上下側交給套件,拿現在畫出來的高判 —— 內容變少就換邊、變多時被壓著不換',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-shrink-stays', 'L-grow-once', 'L-visible-area', 'L-late-options', 'L-typing-stays', 'L-cleared-shows-all', 'L-shrunk-holds'],
    apply: (src) => replaceOnce(src, /(const opensVertically = [^\n]*=>\n  )/, '$1false && '),
  },
  {
    id: 'first-commit-counts',
    what: '還沒擺過就記高 —— 記到第一次提交時多出來的那一列,放得下也開到另一側',
    file: 'lib/overlay-placement.ts',
    // L-side-self-narrow:第一次提交的寬也跟著算數
    expectRed: ['L-first-commit', 'L-grow-once', 'L-side-self-narrow'],
    apply: (src) => replaceOnce(src, /const placed = cap > -Infinity/, 'const placed = true'),
  },
  {
    id: 'tallest-under-cap',
    what: '被可用高壓住時不放寬就記 —— 記到的是壓過的高,永遠以為放得下',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-grow-once', 'L-late-options'],
    apply: (src) => replaceOnce(src, /remember\(pressed && [^\n]* \? spread\(\) : node\.offsetHeight\)/, 'remember(node.offsetHeight)'),
  },
  {
    id: 'tallest-is-current',
    what: '每次都拿現在的高判,不記最高的一次 —— 內容變少就換邊',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-shrink-stays', 'L-shrunk-holds', 'L-grow-once', 'L-visible-area', 'L-typing-stays', 'S-inner-cap-changes'],
    apply: (src) => replaceOnce(src, /Math\.max\(open\.tallest, height\)/, 'height'),
  },
  {
    id: 'widest-is-current',
    what: '改到上下側之後,拿現在的寬判要不要回左右側 —— 內容的寬跟著開在哪一側變時一直來回閃',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['L-wide-by-side', 'L-half-closed-holds'],
    apply: (src) => replaceOnce(src, /horizontal\(size\.now\) \? size\.width : size\.widest/, 'size.width'),
  },
  {
    id: 'first-turn-forgotten',
    what: 'Radix 還沒擺過就掛 data-side-fallback,內容跟著變窄 —— 判回右側,晚算完的那一次把已經擺好的下方蓋掉',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-wide-by-side'],
    // 「帶著記號又還沒記過寬 = 當成沒擺過」那半也要拿掉:留著的話,太早掛上的記號會讓寬永遠記不到,別的列一起紅
    apply: (src) => replaceOnce(replaceOnce(src, /\n +else if \(next\) \{ delete next\.fallbackSide[^\n]*/, ''), / && !\(node\.dataset\.sideFallback && !open\.widest\)/, ''),
  },
  {
    id: 'reopen-shows-first-side',
    what: '上次打開後換過擺法,這次打開也直接露出來 —— React 18 先照窄的寬在右側畫一格,再跳到下方',
    file: 'lib/overlay-placement.ts',
    // 只有 React 18:effect 裡的更新(Default)比擺位置的同步重繪晚一輪;React 19 兩種一起做完
    react18Only: true,
    expectRed: ['L-reopen-late-wide'],
    apply: (src) => replaceOnce(src, /\n    hold\(pace\.turned \|\| 0\)/, ''),
  },
  {
    id: 'reopen-hides-after-late-turn',
    what: '開著一陣子才換的擺法(縮放視窗、內容晚到)也記成剛打開就換 —— 下次打開白白先藏一格(0.1.0-beta.170 做到一半時的寫法)',
    file: 'lib/overlay-placement.ts',
    react18Only: true,
    expectRed: ['L-reopen-late-turn'],
    apply: (src) => replaceOnce(src, /pace\.seen = seen/, 'pace.turned = pace.seen = seen'),
  },
  {
    id: 'switched-off-stays-hidden',
    what: '藏著的時候被停用,外殼的透明沒放回來 —— 小窗開著卻一直看不見(BL-1574 第一版)',
    file: 'lib/overlay-placement.ts',
    react18Only: true,
    expectRed: ['L-reopen-switched-off'],
    apply: (src) => replaceOnce(src, /node\?\.parentElement\?\.style\.setProperty\("opacity", active && held/, 'if (active) node?.parentElement?.style.setProperty(\"opacity\", held'),
  },
  {
    id: 'half-closed-width-lost',
    what: '關掉或關到一半又打開時,拿跟著 data-side-fallback 變窄的寬重新記 —— 判回左右側,又多換一次側',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-wide-by-side'],
    apply: (src) => replaceOnce(src, / && !\(node\.dataset\.sideFallback && !open\.widest\)/, ''),
  },
  {
    id: 'half-closed-not-rejudged',
    what: '關到一半又打開,拿掉上次的記號之後不再判一次 —— 停在沒有記號、寬也沒記到的半套狀態,觸發點或視窗一動才跳',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-half-closed-holds'],
    apply: (src) => replaceOnce(src, /judgedBy, placement\?\.stale, held, attach/, 'judgedBy, held, attach'),
  },
  {
    id: 'first-commit-width-kept',
    what: '第一次提交的寬也記成最寬的一次 —— 內容掛上後自己收窄、右側放得下了,還停在下方;關掉再打開也又多換一次側',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-side-self-narrow', 'L-wide-by-side', 'L-half-closed-holds', 'L-reopen-late-turn'],
    apply: (src) => replaceOnce(src, /if \(placed\) (open\.widest = [^\n]*)([^]*?)if \(placed\) open\.side = ([^\n]*)[^]*?else if \(next\) [^\n]*/, '$1$2open.side = next?.fallbackSide ?? (placed ? $3 : undefined)'),
  },
  {
    id: 'sideways-flips-back',
    what: '修前(BL-1460):開在左右側的交給套件重判 —— 換到對側之後,內容一變窄就跳回首選側',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['L-side-stays', 'L-side-holds', 'L-side-diagonal'],
    apply: (src) => replaceOnce(src, /\n {2}if \(size\.now === opposite && [^\n]*/, ''),
  },
  {
    id: 'sideways-never-leaves',
    what: '換到對側、變窄之後,那一側放不下了也不走',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['L-side-holds'],
    apply: (src) => replaceOnce(src, /staysOn\(space\[opposite\], size\.width, size\.widest\)/, 'size.width < size.widest'),
  },
  {
    id: 'sideways-holds-unshrunk',
    what: '內容沒變窄過也留在對側 —— 觸發點推到首選側放得下的地方,跟重新打開不同側',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['L-side-rejudges'],
    apply: (src) => replaceOnce(src, /staysOn\(space\[opposite\], size\.width, size\.widest\)/, 'fits(opposite)'),
  },
  {
    id: 'sideways-now-stale',
    what: '「現在在哪一側」記著上一次判的時候的 —— 內容的寬跟著側別變時被拉回去,來回換個不停',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-side-own-width'],
    apply: (src) => replaceOnce(src, /\(opensVertically\(o\) \? o\.side : undefined\)/, '(opensVertically(o) ? o.side : node.dataset.side as OverlaySide)'),
  },
  {
    id: 'submenu-not-held',
    what: '子選單漏了:側邊被 Radix 鎖在右側,判了留在左側卻沒有交給它',
    file: 'components/DropdownMenu/dropdown-menu.tsx',
    expectRed: ['L-side-stays', 'L-side-holds', 'L-side-diagonal'],
    apply: (src) => replaceOnce(src, /placement\?\.collisionPadding \?\? collisionPadding/, 'collisionPadding'),
  },
  {
    id: 'submenu-held-for-good',
    what: '子選單留在左側時右邊給一個很大的邊距 —— 整個選單被推到左邊,子選單的位移沒變、沒有東西通知重判,卡在視窗外',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['L-side-holds'],
    apply: (src) => replaceOnce(src, /right: viewport\.width - anchor\.left \}/, 'right: 1e4 }'),
  },
  {
    id: 'submenu-held-drops',
    what: '子選單留在左側時當成改擺(沿對齊軸不受觸發列限制)—— 使用端給了 alignOffset 的,變窄那一格往下跳',
    file: 'components/DropdownMenu/dropdown-menu.tsx',
    expectRed: ['L-side-stays'],
    apply: (src) => replaceOnce(src, /sticky=\{placement\?\.fallbackSide \?/, 'sticky={placement ?'),
  },
  {
    id: 'submenu-held-mislabelled',
    what: '子選單留在左側、寫在內容上的 data-side 還是右 —— Radix 拿它判滑鼠是不是正往子選單移,斜著移過去經過下一列就關掉',
    file: 'components/DropdownMenu/dropdown-menu.tsx',
    expectRed: ['L-side-diagonal'],
    apply: (src) => replaceOnce(src, /\n( +)(data-side-fallback=\{placement\?\.fallbackSide\}\n)/, "\n$1{...(placement?.collisionPadding && { 'data-side': 'right' })}\n$1$2"),
  },
  {
    id: 'turns-uncapped',
    what: '同一格換幾次擺法都不停 —— 判定停不下來時整頁凍住',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-chase-alive'],
    apply: (src) => replaceOnce(src, /\n {4}if \(\+\+pace\.turns > [^\n]*/, ''),
  },
  {
    id: 'shrunk-moves',
    what: '內容變少之後位置一變就拿最高那次的高重判 —— 篩短的清單,捲一下頁面就跳到另一側',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['L-shrunk-holds'],
    apply: (src) => replaceOnce(src, /\n {2}if \(staysOn\(space\[now [^\n]*/, ''),
  },
  {
    id: 'fallback-uses-current',
    what: '左右側改到上下側的那一支只拿現在的高判 —— 四側都放不下、蓋著錨點的,內容變少就跳到旁邊',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['L-shrink-stays'],
    apply: (src) => replaceOnce(src, /size\.widest : size\.tallest\)/, 'size.widest : size.height)'),
  },
  {
    id: 'fallback-shrunk-moves',
    what: '同 shrunk-moves,左右側改到上下側的那一支漏了',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['L-shrunk-holds'],
    apply: (src) => replaceOnce(src, /\n {2}if \(!horizontal\(size\.now\) && [^\n]*/, ''),
  },
  {
    id: 'spread-every-time',
    what: '一直被壓著也每次放寬去量 —— 裡面捲到底的被推回去',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-inner-scroll-kept'],
    apply: (src) => replaceOnce(src, /pressed && !open\.pressed && open\.tallest <= cap \?/, 'pressed ?'),
  },
  {
    id: 'reopen-keeps-side',
    what: '不看開關狀態 —— 收到一半又打開,還是上一次的那一側',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-reopen-rejudges', 'L-half-closed-holds'],
    apply: (src) => replaceOnce(src, /const closing = node\.dataset\.state === "closed"/, 'const closing = false'),
  },
  {
    id: 'layout-viewport',
    what: '拿整個版面視窗算放不放得下,不看手機鍵盤 —— 以為下面放得下,交回套件後內容變少就換邊',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-visible-area'],
    apply: (src) => replaceOnce(src, /const visual = node\.ownerDocument\.defaultView\?\.visualViewport/, 'const visual = null as VisualViewport | null'),
  },
  {
    id: 'side-from-first-spot',
    what: '一直拿打開當下的觸發點位置與視窗範圍判 —— 觸發點被推走、視窗變高也不重判',
    file: 'lib/overlay-placement.ts',
    expectRed: ['L-moved-rejudges'],
    apply: (src) => replaceOnce(replaceOnce(src, /edges: visibleEdgesOf\(node, viewport\),/, 'edges: ((open as any).spot ??= { ...visibleEdgesOf(node, viewport), rect: reference.rect }),'),
      /verticalSide\(\{ \.\.\.at,/, 'verticalSide({ ...at, anchor: (size.edges as any).rect,'),
  },
  {
    id: 'list-keeps-stale-scroll',
    what: '搜尋字變了之後不回到最上面 —— 套件去捲的是換之前的那一項,打字再刪光後第一列被捲掉',
    file: 'components/Command/command.tsx',
    expectRed: ['L-cleared-from-top', 'L-typed-from-top', 'L-late-list-from-top'],
    apply: (src) => replaceOnce(src, /\n {6}port\?\.scrollTo\?\.\([^\n]*/, ''),
  },
  {
    id: 'trigger-typing-not-told',
    what: '搜尋字在觸發欄位時,打字沒有告訴清單 —— 反白留在舊的那一項、清單不回最上面',
    file: 'components/SelectMenu/select-menu-keyboard.ts',
    expectRed: ['L-cleared-shows-all', 'L-cleared-from-top', 'L-typed-from-top', 'L-late-results-first'],
    apply: (src) => replaceOnce(src, /\n {4}else root\.dataset\.typed = [^\n]*/, ''),
  },
  {
    id: 'list-rescrolls-on-any-row',
    what: '滾輪、滑過不算使用者動手 —— 打過字、只畫看得到的列的清單,滾輪一捲就自己跳回最上面',
    file: 'components/Command/command.tsx',
    expectRed: ['L-wheel-stays'],
    apply: (src) => replaceOnce(src, /, 'pointermove', 'click', 'wheel'\] as const/, ", 'click'] as const"),
  },
  {
    id: 'list-late-results-ignored',
    what: '只在搜尋字變的那一下回第一項 —— 遠端的結果晚一步才到,反白停在舊的那一項、落在畫面外',
    file: 'components/Command/command.tsx',
    expectRed: ['L-late-results-first'],
    apply: (src) => replaceOnce(src, /if \(active !== first\) moveCursorToFirstOption\(root\)/, 'if (active !== first) moveCursorToFirstOption(root)\n        actedAt = text'),
  },
  {
    id: 'list-picked-off-screen',
    what: '欄位內搜尋挑一項、關鍵字自動清空之後不捲 —— 剛挑的那一項還反白,卻在畫面外',
    file: 'components/Command/command.tsx',
    expectRed: ['L-picked-in-view'],
    apply: (src) => replaceOnce(src, /active\.scrollIntoView\(\{ block: 'nearest' \}\)/, 'void 0'),
  },
  {
    id: 'list-drags-back',
    what: '不管使用者有沒有自己捲過 —— 多載入一批選項,清單被拉回反白的那一項',
    file: 'components/Command/command.tsx',
    expectRed: ['L-wheel-stays', 'L-scrolled-away-stays'],
    apply: (src) => replaceOnce(src, /else if \(active && last\?\.seen\)/, 'else if (active && last)'),
  },
  {
    id: 'list-found-only-once',
    what: '清單的捲動區只在掛上時找一次 —— 打字之後才放清單的指令面板,接著打字不回最上面',
    file: 'components/Command/command.tsx',
    expectRed: ['L-late-list-from-top'],
    apply: (src) => replaceOnce(src, /(const follow = \(\) => \{)\n {4}watchPort\(\)/, '$1'),
  },
  {
    id: 'list-page-keys-scroll',
    what: 'PageDown 放給瀏覽器捲 —— 清單捲走、反白留在畫面外',
    file: 'components/Command/command.tsx',
    expectRed: ['L-page-keys-stay'],
    apply: (src) => replaceOnce(src, /if \(\/\^Page\(Up\|Down\)\$\/[^\n]*/, ''),
  },
  {
    id: 'list-moves-under-pointer',
    what: '反白在露出半截的那一列就把它捲成整列 —— 滑過去、點它,清單在滑鼠底下自己動',
    file: 'components/Command/command.tsx',
    expectRed: ['L-half-row-click-stays'],
    apply: (src) => replaceOnce(src, /if \(now\.seen && isSame\(now\.top, last\.top\) && isSame\(now\.room, last\.room\)\) return/, ''),
  },
  {
    id: 'date-time-always-beside',
    what: '手機寬度下時間欄照樣排在月曆右邊(2026-12-22 前的寫法:佔位與絕對定位都不看視窗寬)',
    file: 'components/DatePicker/date-picker.tsx',
    expectRed: ['D-narrow-inside'],
    apply: (src) => replaceOnce(replaceOnce(src, /border-l border-divider max-sm:hidden'/, "border-l border-divider'"), / max-sm:static max-sm:w-full max-sm:border-t max-sm:border-divider'/, "'"),
  },
  {
    id: 'time-column-scrolls-ancestors',
    what: '時間欄用 scrollIntoView 對到選中的時(連外層的面板一起捲,點一個時整個面板就跳到底)',
    file: 'components/TimePicker/time-columns.tsx',
    expectRed: ['D-narrow-reachable'],
    apply: (src) => replaceOnce(src, /viewport\.scrollTo\?\.\(\{ top, behavior: /, "item.scrollIntoView({ block: 'center', behavior: "),
  },
]

/** L 列:哪幾種選項清單 */
const LISTS = ['Select', 'Combobox', 'PeoplePicker']
/** L 列:每一種會開在上方或下方的浮層;值 = 首選側(左右側的寫改到上下時先試的那一側) */
const VERTICAL = { popover: 'bottom', 'popover-top': 'top', 'popover-side': 'bottom', dropdown: 'bottom', submenu: 'bottom', context: 'bottom', hovercard: 'bottom', tooltip: 'top', coachmark: 'bottom', plain: 'bottom', Select: 'bottom', Combobox: 'bottom', PeoplePicker: 'bottom' }

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { Popover, PopoverAnchor, PopoverBody, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/design-system/components/HoverCard/hover-card'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from '@/design-system/components/ContextMenu/context-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody } from '@/design-system/components/Dialog/dialog'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { Command, CommandInput, CommandItem, CommandList } from '@/design-system/components/Command/command'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { Coachmark } from '@/design-system/components/Coachmark/coachmark'
import { Button } from '@/design-system/components/Button/button'

const STATUS = [{ value: 'todo', label: '待處理' }, { value: 'doing', label: '進行中' }, { value: 'done', label: '已完成' }]
const REGIONS = [{ value: 'tw', label: '台灣' }, { value: 'jp', label: '日本' }, { value: 'us', label: '美國' }]
// 名字 + 信箱(兩行列):選單跟內容長寬,比欄位寬(BL-352 evidence[2] 的 378 / 354)
const PEOPLE = [
  { name: '王小明', description: 'xiaoming.wang@product-design-team.example.com' },
  { name: '陳怡君', description: 'yijun.chen@product-design-team.example.com' },
  { name: '林志豪', description: 'zhihao.lin@product-design-team.example.com' },
]
// 不包 <Field>:Field 的根也掛 data-field-mode,量的要是欄位外框(= 選單的錨點)本身
const field = (label, node, probe, style) => (
  <div data-probe={probe} style={{ display: 'flex', flexDirection: 'column', gap: 4, ...style }}>
    <span>{label}</span>{node}
  </div>
)
const right = { alignItems: 'flex-end' }
function FieldsDialog({ width }) {
  if (width === 'md') return (
    <Dialog open>
      <DialogContent width="md" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>篩選</DialogTitle></DialogHeader>
        <DialogBody>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            {field('狀態', <Select options={STATUS} value={null} width={120} />, 'md-select')}
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
  return (
    <Dialog open>
      <DialogContent width="xl" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>任務詳情</DialogTitle></DialogHeader>
        <DialogBody>
          <div style={{ display: 'flex', gap: 24 }}>
            <div data-col="left" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {field('狀態', <Select options={STATUS} value={null} width={120} />, 'left-select')}
              {field('截止日', <DatePicker value={null} width={140} />, 'left-date')}
              {field('開會時間', <TimePicker value={null} width={110} />, 'left-time')}
            </div>
            <div data-col="right" className="w-72" style={{ display: 'flex', flexDirection: 'column', gap: 12, flexShrink: 0 }}>
              {field('Assignees', <PeoplePicker people={PEOPLE} value={[]} />, 'pp-multi')}
              {field('Reporter', <PeoplePicker people={PEOPLE} value={null} />, 'pp-single')}
              {field('狀態', <Select options={STATUS} value={null} />, 'select-fill')}
              {field('截止日', <DatePicker value={null} />, 'date-fill')}
              {field('優先', <Select options={STATUS} value={null} width={120} />, 'select-narrow', right)}
              {field('地區', <Combobox options={REGIONS} value={[]} width={120} />, 'combobox-narrow', right)}
              {field('到期', <DatePicker value={null} width={140} />, 'date-narrow', right)}
              {field('期間', <DatePicker.Range value={[null, null]} width={200} />, 'range-narrow', right)}
              {field('時間', <TimePicker value={null} width={110} />, 'time-narrow', right)}
            </div>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
// 錨點用 data-anchor 標(不給 id:子選單的 SubTrigger 給了 id 會蓋掉 Radix 配的 id,SubContent 的 aria-labelledby 就指不到它)
function DateTimeScene({ which }) {
  return (
    <div style={{ padding: 16 }} data-probe="date-time">
      {which === 'range'
        ? <DatePicker.Range showTime value={['2026-04-02T09:00:00', '2026-04-03T14:30:00']} onChange={() => {}} />
        : <DatePicker showTime showSeconds={which === 'seconds'} value="2026-04-02T14:30:00" onChange={() => {}} />}
    </div>
  )
}
const anchorStyle = (vw, y = 200) => ({ position: 'fixed', left: vw / 2 - 40, top: y, width: 80, height: 32 })
const rows = (n) => Array.from({ length: n }, (_, i) => <div key={i} style={{ padding: '4px 12px' }}>第 {i + 1} 列說明文字</div>)
/** S-shapes-like-fresh 量的幾種內容(捲的那一塊掛 data-area):內文;捲動區「自己最多長到哪」的各種寫法;沒有捲動區 */
const SHAPES = {
  '內文': <PopoverBody data-area="">{rows(20)}</PopoverBody>,
  '自己寫上限的清單': <div data-area="" style={{ maxHeight: 180, overflowY: 'auto' }}>{rows(60)}</div>,
  '寫死高的清單': <div data-area="" style={{ height: 180, overflowY: 'auto' }}>{rows(60)}</div>,
  '寫死高的 ScrollArea': <ScrollArea style={{ height: 180 }}>{rows(60)}</ScrollArea>,
  '寫死比例的清單': <div data-area="" style={{ aspectRatio: '5 / 3', overflowY: 'auto' }}>{rows(60)}</div>,
  '倒著排的清單': <div data-area="" style={{ display: 'flex', flexDirection: 'column-reverse', minHeight: 0, overflowY: 'auto' }}>{rows(20)}</div>,
  '左右兩塊各自捲': <div style={{ display: 'flex', minHeight: 0 }}>{[20, 8].map((n) => <div key={n} data-area={n === 20 ? '' : undefined} style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>{rows(n)}</div>)}</div>,
  '沒有捲動區': <div>{rows(12)}</div>,
}
window.__shapes = Object.keys(SHAPES)
/** S-one-jump 量的兩種內容;S-smooth-inner、S-inner-half 各一種(外面多一層會捲的內文:外框壓不到裡面那一塊) */
const JUMPS = {
  '裡面自己吃可用高': <div data-area="" style={{ maxHeight: 'var(--radix-popper-available-height)', overflowY: 'auto' }}>{rows(60)}</div>,
  '內文裡的一塊自己吃可用高': <PopoverBody><div data-area="" style={{ maxHeight: 'var(--radix-popper-available-height)', overflowY: 'auto' }}>{rows(60)}</div></PopoverBody>,
  '內文裡的一塊拿可用高的一半': <PopoverBody><div data-area="" style={{ maxHeight: 'calc(var(--radix-popper-available-height) * 0.5)', overflowY: 'auto' }}>{rows(60)}</div></PopoverBody>,
  '內文裡有一小塊捲到底': <PopoverBody><div data-area="" style={{ height: 60, overflowY: 'auto' }}><div style={{ height: 63 }}>備註</div></div>{rows(18)}</PopoverBody>,
}
function SideScene({ family, vw }) {
  if (family === 'popover') return (
    <Popover open>
      <PopoverTrigger asChild><button data-anchor="" style={anchorStyle(vw)}>開</button></PopoverTrigger>
      <PopoverContent side="right" width={300} data-probe="content" onOpenAutoFocus={(e) => e.preventDefault()}>{rows(3)}</PopoverContent>
    </Popover>
  )
  if (family === 'dropdown') return (
    <DropdownMenu open modal={false}>
      <DropdownMenuTrigger asChild><button data-anchor="" style={anchorStyle(vw)}>選單</button></DropdownMenuTrigger>
      <DropdownMenuContent side="right" minWidth={300} data-probe="content"><DropdownMenuItem>重新命名</DropdownMenuItem><DropdownMenuItem>移動</DropdownMenuItem></DropdownMenuContent>
    </DropdownMenu>
  )
  if (family === 'submenu') return (
    <DropdownMenu open modal={false}>
      <DropdownMenuTrigger asChild><button style={{ ...anchorStyle(vw, 60) }}>選單</button></DropdownMenuTrigger>
      <DropdownMenuContent align="center" minWidth={200}>
        <DropdownMenuItem>重新命名</DropdownMenuItem>
        <DropdownMenuSub open>
          <DropdownMenuSubTrigger data-anchor="">移動到</DropdownMenuSubTrigger>
          <DropdownMenuSubContent data-probe="content" style={{ minWidth: 300 }}><DropdownMenuItem>專案 A</DropdownMenuItem><DropdownMenuItem>專案 B</DropdownMenuItem></DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  )
  if (family === 'hovercard') return (
    <HoverCard open>
      <HoverCardTrigger asChild><button data-anchor="" style={anchorStyle(vw)}>王小明</button></HoverCardTrigger>
      <HoverCardContent side="right" data-probe="content" style={{ width: 300 }}>{rows(3)}</HoverCardContent>
    </HoverCard>
  )
  if (family === 'tooltip') return (
    <Tooltip open>
      <TooltipTrigger asChild><button data-anchor="" style={anchorStyle(vw)}>說明</button></TooltipTrigger>
      <TooltipContent side="right" data-probe="content" style={{ width: 300, maxWidth: 'none' }}>這一段提示很長,寬 300,左右兩側都放不下時要改開在下方</TooltipContent>
    </Tooltip>
  )
  if (family === 'context') return (
    <ContextMenu>
      <ContextMenuTrigger asChild><div id="region" style={{ position: 'fixed', left: 40, top: 120, width: vw - 80, height: 200, outline: '1px solid' }}>檔案清單</div></ContextMenuTrigger>
      <ContextMenuContent minWidth={300} data-probe="content"><DropdownMenuItem>開啟</DropdownMenuItem><DropdownMenuItem>重新命名</DropdownMenuItem></ContextMenuContent>
    </ContextMenu>
  )
  return null
}
function EdgeScene({ which, vw, vh }) {
  if (which === 'hovercard') return (
    <HoverCard open>
      <HoverCardTrigger asChild><button data-anchor="" style={{ position: 'fixed', left: vw - 60, top: 100, width: 50, height: 32 }}>王</button></HoverCardTrigger>
      <HoverCardContent data-probe="content" style={{ width: 300 }}>{rows(3)}</HoverCardContent>
    </HoverCard>
  )
  return (
    <DropdownMenu open modal={false}>
      <DropdownMenuTrigger asChild><button style={{ position: 'fixed', left: 40, top: 40, width: 80, height: 32 }}>選單</button></DropdownMenuTrigger>
      <DropdownMenuContent align="start" minWidth={200}>
        {['一', '二', '三', '四', '五'].map((n) => <DropdownMenuItem key={n}>項目{n}</DropdownMenuItem>)}
        <DropdownMenuSub open>
          <DropdownMenuSubTrigger data-anchor="">更多</DropdownMenuSubTrigger>
          <DropdownMenuSubContent data-probe="content">{Array.from({ length: 12 }, (_, i) => <DropdownMenuItem key={i}>子項目 {i + 1}</DropdownMenuItem>)}</DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
const PRODUCTS = Array.from({ length: 20 }, (_, i) => ({ value: 'p' + i, label: '產品 ' + i }))
const STAFF = PRODUCTS.map(({ value, label }) => ({ id: value, name: label.replace('產品', '同事') }))
const MANY = Array.from({ length: 200 }, (_, i) => ({ value: 'n' + i, label: '料號 ' + i }))
/** 指令面板:產品自己抓料號,打字之後才放清單,結果晚一步到 */
const CODES = Array.from({ length: 200 }, (_, i) => '料號 ' + (1000 + i))
function LatePanel() {
  const [q, setQ] = React.useState(''), [rows, setRows] = React.useState([])
  React.useEffect(() => { const t = setTimeout(() => setRows(q === '' ? [] : CODES.filter((c) => c.includes(q))), 60); return () => clearTimeout(t) }, [q])
  return (
    <Popover defaultOpen>
      <PopoverTrigger asChild><Button>找料號</Button></PopoverTrigger>
      <PopoverContent align="start"><Command shouldFilter={false}><CommandInput placeholder="找料號" value={q} onValueChange={setQ} />{rows.length > 0 && <CommandList>{rows.map((c) => <CommandItem key={c} value={c}>{c}</CommandItem>)}</CommandList>}</Command></PopoverContent>
    </Popover>
  )
}
/** 打開就在抓選項(ready = 到了) */
function ListScene({ which, top, ready, more, remote }) {
  const [picked, setPicked] = React.useState([])
  const shared = { width: 200, defaultOpen: true, optionsLoading: !ready }
  return (
    <div data-anchor="" style={{ position: 'fixed', left: 200, top }}>
      {which === 'Select' && <Select aria-label="產品" searchable value={null} options={ready ? PRODUCTS : []} {...shared} />}
      {which === 'Select-plain' && <Select aria-label="產品" value={null} options={PRODUCTS} {...shared} />}
      {which === 'Select-last' && <Select aria-label="產品" searchable value={PRODUCTS.at(-1).value} options={PRODUCTS} {...shared} />}
      {which === 'Select-virtual' && <Select aria-label="產品" searchable virtualScroll value={null} options={MANY} {...shared} />}
      {which === 'Combobox' && <Combobox aria-label="產品" searchable searchIn="trigger" value={[]} options={ready ? PRODUCTS : []} {...shared} />}
      {which.startsWith('多選') && <Combobox aria-label="產品" searchable searchIn={which === '多選' ? 'trigger' : 'menu'} value={picked} onChange={setPicked} filterOption={remote ? false : undefined} options={remote === 'found' ? PRODUCTS.slice(19) : remote === 'ones' ? PRODUCTS.filter((p) => p.label.includes('1')) : remote === 'wait' ? [] : more ? [...PRODUCTS, { value: 'more', label: '後來才到的' }] : PRODUCTS} {...shared} />}
      {which === '打字才有清單' && <LatePanel />}
      {which === 'PeoplePicker' && <PeoplePicker aria-label="負責人" multiple value={[]} people={ready ? STAFF : []} {...shared} />}
    </div>
  )
}
/** 開在左右側、內容可寬可窄(w)、可換位置(left)、可關(closed);hover = 子選單由滑鼠打開 */
function SidewaysScene({ family, left, w, closed, hover, id }) {
  const at = { position: 'fixed', left, top: 200, width: 80, height: 32 }, open = !closed, stay = (e) => e.preventDefault()
  const block = <div style={{ height: 60 }}>說明</div>
  if (family.startsWith('popover')) return (
    <Popover open={open}>
      <PopoverTrigger asChild><button data-anchor="" style={at}>開</button></PopoverTrigger>
      <PopoverContent side={family === 'popover-left' ? 'left' : 'right'} width={w} onOpenAutoFocus={stay}>{block}</PopoverContent>
    </Popover>
  )
  if (family === 'hovercard') return <HoverCard open={open}><HoverCardTrigger asChild><button data-anchor="" style={at}>王小明</button></HoverCardTrigger><HoverCardContent side="right" style={{ width: w }}>{block}</HoverCardContent></HoverCard>
  if (family === 'tooltip') return <Tooltip open={open}><TooltipTrigger asChild><button data-anchor="" style={at}>說明</button></TooltipTrigger><TooltipContent side="right" style={{ width: w, maxWidth: 'none' }}>{block}</TooltipContent></Tooltip>
  const items = PRODUCTS.slice(0, 6).map((p) => <DropdownMenuItem key={p.value}>{p.label}</DropdownMenuItem>)
  if (family === 'dropdown') return <DropdownMenu open={open} modal={false}><DropdownMenuTrigger asChild><button data-anchor="" style={at}>選單</button></DropdownMenuTrigger><DropdownMenuContent side="right" style={{ minWidth: 0, width: w }}>{items}</DropdownMenuContent></DropdownMenu>
  return (
    <DropdownMenu open={open} modal={false} key={id}>
      <DropdownMenuTrigger asChild><button style={{ ...at, top: 152 }}>選單</button></DropdownMenuTrigger>
      <DropdownMenuContent minWidth={200}>
        <DropdownMenuSub open={hover ? undefined : open}>
          <DropdownMenuSubTrigger data-anchor="">移動到</DropdownMenuSubTrigger>
          <DropdownMenuSubContent alignOffset={hover ? 0 : 60} style={{ minWidth: 0, width: w }}>{items}</DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem>複製</DropdownMenuItem>
        <DropdownMenuItem>刪除</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
/** 內容的寬跟著開在哪一側變(左右側 360、上下側 120;by = 看哪個屬性、inner = 寬寫在內容裡面而不是外框上);chase = 虛擬錨點跟著浮層走:開在上面就跑到最上面、開在下面就跑到最下面,判定永遠停不下來 */
function RestlessScene({ card, side, by, inner, chase, widths, again }) {
  // again = 開過、關掉,再打開的那一次才量(量之前由 read 先開過一次)
  const [open, setOpen] = React.useState(true)
  if (again) window.__restlessOpen = (next) => flushSync(() => setOpen(next))
  const content = '[data-radix-popper-content-wrapper] > *'
  // widths = 左側、右側各多寬;先開在左側(右側剩 54),擺在左側之後再幾格,觸發點推到右側放得下寬的(剩 244)、左側只放得下窄的(剩 124)的地方
  const [left, setLeft] = React.useState(widths ? 330 : 200)
  React.useEffect(() => { if (!widths) return; let n = 0, id; const tick = () => { if (n || document.querySelector(content)?.dataset.side === 'left') n += 1; if (n === 10) setLeft(140); else id = requestAnimationFrame(tick) }; id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id) }, [])
  const anchor = React.useRef({ getBoundingClientRect: () => new DOMRect(160, document.querySelector(content)?.dataset.side === 'top' ? 40 : 560, 80, 32) })
  const sideways = by === 'data-side' ? ':is([data-side="left"], [data-side="right"])' : ':not([data-side-fallback])'
  const [Root, Trigger, Content] = card ? [HoverCard, HoverCardTrigger, HoverCardContent] : [Popover, PopoverTrigger, PopoverContent]
  return (
    <>
      {widths && <style>{['left', 'right'].map((at, i) => content + '[data-side="' + at + '"] { width: ' + widths[i] + 'px !important }').join(' ')}</style>}
      {!chase && !widths && <style>{content + ' [data-wide], ' + content + ':not(:has([data-wide])) { width: 120px !important } ' + content + sideways + ' [data-wide], ' + content + sideways + ':not(:has([data-wide])) { width: 360px !important }'}</style>}
      <Root open={open}>
        {chase && <PopoverAnchor virtualRef={anchor} />}
        <Trigger asChild><button data-anchor="" style={{ position: 'fixed', left, top: 200, width: 80, height: 32 }}>開</button></Trigger>
        <Content side={side}><div data-wide={inner ? '' : undefined} style={{ height: 120 }}>內容</div></Content>
      </Root>
    </>
  )
}
/** 收到一半又打開:內容寬 360 左右都放不下 → 開在下方;narrows = 打開 120ms 後自己收成 120(照規則留在下方) */
function HalfClosedScene({ card, narrows }) {
  const [open, setOpen] = React.useState(true), [left, setLeft] = React.useState(200), [wide, setWide] = React.useState(true)
  React.useEffect(() => { if (!narrows) return; const t = setTimeout(() => flushSync(() => setWide(false)), 120); return () => clearTimeout(t) }, [])
  window.__halfClosed = { open: (next) => flushSync(() => setOpen(next)), move: () => flushSync(() => setLeft((x) => x + 8)) }
  const [Root, Trigger, Content] = card ? [HoverCard, HoverCardTrigger, HoverCardContent] : [Popover, PopoverTrigger, PopoverContent]
  return (
    <>
      <style>{'[data-radix-popper-content-wrapper] > :has([data-half]) { width: max-content !important; min-width: 0 !important; max-width: none !important }'}</style>
      <Root open={open}>
        <Trigger asChild><button data-anchor="" style={{ position: 'fixed', left, top: 200, width: 80, height: 32 }}>開</button></Trigger>
        <Content side="right"><div data-half="" style={{ width: wide ? 360 : 120, height: 60 }}>內容</div></Content>
      </Root>
    </>
  )
}
/** 使用者點開、按 Esc 關:內容第一次提交寬 120(右側放得下),effect 裡變成 360(左右都放不下);wait:掛上時不變,等 window.__lateWiden() 才變 */
function LateWide({ onWide, wait }) {
  const [wide, setWide] = React.useState(false)
  React.useEffect(() => { if (wait) window.__lateWiden = () => setWide(true); else { setWide(true); onWide() } }, [])
  return <div data-late="" style={{ width: wide ? 360 : 120, height: 60 }}>內容</div>
}
/** off:第二次打開起,內容變寬的同一個 effect 裡產品把小窗改成  avoidCollisions={false} (不再換側),關掉後改回來 */
function LateWideScene({ off, wait }) {
  const opened = React.useRef(0), [free, setFree] = React.useState(false)
  return (
    <>
      <style>{'[data-radix-popper-content-wrapper] > :has([data-late]) { width: max-content !important; min-width: 0 !important; max-width: none !important }'}</style>
      <Popover onOpenChange={(open) => { if (!open) setFree(false) }}>
        <PopoverTrigger asChild><button data-anchor="" style={{ position: 'fixed', left: 200, top: 200, width: 80, height: 32 }}>開</button></PopoverTrigger>
        <PopoverContent side="right" avoidCollisions={!free}><LateWide wait={wait} onWide={() => { if (off && opened.current++) setFree(true) }} /></PopoverContent>
      </Popover>
    </>
  )
}
/** 內容第一次提交寬 360(左右都放不下),掛上後自己收成 120(右側放得下);when = 在哪個時機收 */
function SelfNarrow({ when }) {
  const [wide, setWide] = React.useState(true), narrow = () => setWide(false)
  React.useLayoutEffect(() => { if (when === 'layout') narrow(); if (when === 'microtask') queueMicrotask(() => flushSync(narrow)) }, [])
  React.useEffect(() => { if (when === 'effect') narrow() }, [])
  return <div data-self="" style={{ width: wide ? 360 : 120, height: 60 }}>內容</div>
}
function SelfNarrowScene({ family, when }) {
  const at = { position: 'fixed', left: family === 'submenu' ? 100 : 200, top: 200, width: 80, height: 32 }, body = <SelfNarrow when={when} />
  // 子選單等母選單擺好再打開:入口還沒有位置時量不到放不放得下
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => { const t = setTimeout(() => flushSync(() => setReady(true)), 100); return () => clearTimeout(t) }, [])
  const [Root, Trigger, Content] = { popover: [Popover, PopoverTrigger, PopoverContent], hovercard: [HoverCard, HoverCardTrigger, HoverCardContent], tooltip: [Tooltip, TooltipTrigger, TooltipContent] }[family] ?? []
  return (
    <>
      <style>{'[data-radix-popper-content-wrapper] > :has([data-self]) { width: max-content !important; min-width: 0 !important; max-width: none !important }'}</style>
      {Root ? <Root open><Trigger asChild><button data-anchor="" style={at}>開</button></Trigger><Content side="right">{body}</Content></Root> : (
        <DropdownMenu open modal={false}>
          <DropdownMenuTrigger asChild><button style={at}>選單</button></DropdownMenuTrigger>
          <DropdownMenuContent align="start" minWidth={200}>
            <DropdownMenuSub open={ready}><DropdownMenuSubTrigger data-anchor="">移動到</DropdownMenuSubTrigger><DropdownMenuSubContent>{body}</DropdownMenuSubContent></DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  )
}
/** 同一個浮層,內容可多可少(big)、可換位置(top)、可關(closed);tall = 內容的高 */
function VerticalScene({ family, big, top, closed, tall = big ? 220 : 16, count = big ? 8 : 2 }) {
  const at = { position: 'fixed', left: 160, top, width: 80, height: 32 }, open = !closed
  const block = <div style={{ width: 160, height: tall }} />
  const items = PRODUCTS.slice(0, count).map((p) => <DropdownMenuItem key={p.value}>{p.label}</DropdownMenuItem>)
  const list = { width: 200, defaultOpen: true }, stay = (e) => e.preventDefault()
  if (family.startsWith('popover')) return (
    <Popover open={open}>
      <PopoverTrigger asChild><button data-anchor="" style={at}>開</button></PopoverTrigger>
      <PopoverContent side={{ popover: 'bottom', 'popover-top': 'top', 'popover-side': 'right' }[family]} width={300} onOpenAutoFocus={stay}><PopoverBody>{block}</PopoverBody></PopoverContent>
    </Popover>
  )
  if (family === 'dropdown') return (
    <DropdownMenu open modal={false}>
      <DropdownMenuTrigger asChild><button data-anchor="" style={at}>選單</button></DropdownMenuTrigger>
      <DropdownMenuContent>{items}</DropdownMenuContent>
    </DropdownMenu>
  )
  if (family === 'submenu') return (
    <DropdownMenu open modal={false}>
      <DropdownMenuTrigger asChild><button style={{ ...at, top: top - 48 }}>選單</button></DropdownMenuTrigger>
      <DropdownMenuContent align="center" minWidth={200}>
        <DropdownMenuSub open>
          <DropdownMenuSubTrigger data-anchor="">移動到</DropdownMenuSubTrigger>
          <DropdownMenuSubContent style={{ minWidth: 300 }}>{items}</DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  )
  if (family === 'context') return (
    <ContextMenu>
      <ContextMenuTrigger asChild anchor="trigger"><button data-anchor="" style={at}>檔案</button></ContextMenuTrigger>
      <ContextMenuContent>{items}</ContextMenuContent>
    </ContextMenu>
  )
  if (family === 'hovercard') return (
    <HoverCard open>
      <HoverCardTrigger asChild><button data-anchor="" style={at}>王小明</button></HoverCardTrigger>
      <HoverCardContent>{block}</HoverCardContent>
    </HoverCard>
  )
  if (family === 'tooltip') return <Tooltip open><TooltipTrigger asChild><button data-anchor="" style={at}>說明</button></TooltipTrigger><TooltipContent>{block}</TooltipContent></Tooltip>
  if (family === 'coachmark') return <div style={at}><Coachmark open title="新功能" description={block} onNext={() => {}}><Button data-anchor="">目標</Button></Coachmark></div>
  return (
    <div data-anchor="" style={{ position: 'fixed', left: 100, top }}>
      {family === 'plain' && <Select aria-label="產品" value={null} options={PRODUCTS.slice(0, count)} {...list} />}
      {family === 'Select' && <Select aria-label="產品" searchable value={null} options={PRODUCTS.slice(0, count)} {...list} />}
      {family === 'Combobox' && <Combobox aria-label="產品" searchable value={[]} options={PRODUCTS.slice(0, count)} {...list} />}
      {family === 'PeoplePicker' && <PeoplePicker aria-label="負責人" multiple value={[]} people={STAFF.slice(0, count)} {...list} />}
    </div>
  )
}
function Scene() {
  const [s, setS] = React.useState(null)
  // self-narrow 同步掛上(同使用者點開):不然 useEffect 在擺好之前還是之後才跑,要看 React 版本與機器快慢
  window.__scene = (next) => (next?.kind === 'self-narrow' ? flushSync(() => setS(next)) : setS(next))
  if (!s) return <p id="idle">待命</p>
  if (s.kind === 'dialog') return <FieldsDialog width={s.width} />
  if (s.kind === 'list') return <ListScene key={s.which} which={s.which} top={s.top} ready={s.ready} more={s.more} remote={s.remote} />
  if (s.kind === 'vertical') return <VerticalScene {...s} />
  if (s.kind === 'sideways') return <SidewaysScene key={s.family} {...s} />
  if (s.kind === 'self-narrow') return <SelfNarrowScene key={JSON.stringify(s)} {...s} />
  if (s.kind === 'half-closed') return <HalfClosedScene key={JSON.stringify(s)} {...s} />
  if (s.kind === 'late-wide') return <LateWideScene key={JSON.stringify(s)} off={s.off} wait={s.wait} />
  if (s.kind === 'restless') return <RestlessScene key={JSON.stringify(s)} {...s} />
  if (s.kind === 'date-time') return <DateTimeScene key={s.which} which={s.which} />
  if (s.kind === 'side') return <SideScene family={s.family} vw={s.vw} />
  if (s.kind === 'edge') return <EdgeScene which={s.which} vw={s.vw} vh={s.vh} />
  if (s.kind === 'fits') return (
    <Popover open>
      <PopoverTrigger asChild><button data-anchor="" style={{ position: 'fixed', left: 200, top: 200, width: 80, height: 32 }}>開</button></PopoverTrigger>
      <PopoverContent side="right" width={300} data-probe="content" onOpenAutoFocus={(e) => e.preventDefault()}>{rows(3)}</PopoverContent>
    </Popover>
  )
  if (s.kind === 'scrolled') return (
    <Popover open={!s.closed}>
      <PopoverTrigger asChild><button data-anchor="" style={{ position: 'fixed', left: s.left, top: s.top ?? 200, width: 40, height: 32 }}>開</button></PopoverTrigger>
      <PopoverContent side={s.side ?? 'right'} width={300} maxHeight={s.own} data-probe="content" onOpenAutoFocus={(e) => e.preventDefault()}>
        {s.shape ? (SHAPES[s.shape] ?? JUMPS[s.shape]) : s.cap ? <div data-list="" style={{ maxHeight: s.cap, overflowY: 'auto' }}>{rows(60)}</div> : <PopoverBody>{s.eats ? <div data-area="" style={{ maxHeight: 'var(--radix-popper-available-height)', overflowY: 'auto' }}>{rows(s.lines)}<div style={{ height: s.more }} /></div> : <>{rows(s.lines ?? 60)}<div style={{ height: s.more }} /></>}</PopoverBody>}
      </PopoverContent>
    </Popover>
  )
  return null
}
createRoot(document.getElementById('root')).render(<TooltipProvider><main id="ready"><Scene /></main></TooltipProvider>)
`

/**
 * A 列的 React(2026-12-18,BL-665):要 **React 19**。StrictMode 掛載重放「拔掉再掛回 ref」與 `<Activity>` 由藏到顯重掛 ref 是 React 19 才有的,
 * React 18 的重放只重跑 effect —— Trigger 外層的 ref 不會再掛一次、不會蓋掉錨點,量了也是綠。
 * 這棵樹從 DS 原始碼解析到的 react 已經 ≥ 19(範圍內最新依賴的樹)→ 照用;否則(React 18 的抽驗樹)改用 `apps/template` 照範本裝的 React 19
 * (根目錄 `npm ci` 一起裝,版本照鎖檔)。有沒有真的是 React 19、StrictMode 有沒有真的重掛 ref,由對照列 C-anchor-react19-replay 在頁面上量。
 */
const RADIX_TREE = radixOverlayVersions(SOURCE_ROOT)
const treeReactMajor = Number.parseInt(RADIX_TREE.react ?? '0', 10)
const REACT19_FROM = treeReactMajor >= 19 ? null : REACT19_TEMPLATE
/** 只在 React 18 的樹上量的列(19 畫不出那一格):19 的樹沒有這一列,別的突變也不必紅它 */
const REACT18_ROWS = ['L-reopen-late-wide', 'L-reopen-late-turn', 'L-reopen-switched-off']
/** 突變該紅的列:T 列在 React 18 的樹上另有 `-react19` 那一趟,同一個突變兩趟都要紅;`react18Only` 的突變只紅 React 18 那一趟 */
const wantedRed = (m) => m.expectRed.filter((id) => treeReactMajor < 19 || !REACT18_ROWS.includes(id)).flatMap((id) => (id.startsWith('T-') && REACT19_FROM && !m.react18Only ? [id, `${id}-react19`] : [id])).sort()

/**
 * A 列的 harness:Popover 同時有 `PopoverAnchor virtualRef` 與 `PopoverTrigger`(workspace 回報的寫法),一般模式 / StrictMode / Activity 由藏到顯
 * 各掛一個獨立的 root。真實情境:文件編輯器裡選一段字、按工具列的「連結」鈕 —— 插入連結的表單貼在選取的字下方(虛擬錨點 = 選取範圍),觸發點是工具列那顆鈕。
 */
const ANCHOR_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Popover, PopoverAnchor, PopoverBody, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'

window.__aReact = React.version
window.__aErrors = []
window.addEventListener('error', (e) => window.__aErrors.push(String(e.message || e.error)))
window.__aRefAttach = {}
window.__aActivity = {}
window.__aRetarget = {}
window.__aRoots = {}
function LinkForm({ id }) {
  const selection = React.useRef(null)
  const anchor = React.useMemo(() => ({ current: { getBoundingClientRect: () => selection.current.getBoundingClientRect() } }), [])
  // 對照用:這一掛 ref 掛上幾次(StrictMode 重放 / Activity 由藏到顯會再掛一次 = React 19 的行為)
  const probe = React.useCallback((el) => { if (el) window.__aRefAttach[id] = (window.__aRefAttach[id] ?? 0) + 1 }, [id])
  return (
    <div ref={probe}>
      <span ref={selection} data-a-selection="" style={{ position: 'fixed', left: 480, top: 260, width: 160, height: 20 }}>第三季營收報告</span>
      <Popover>
        <PopoverAnchor virtualRef={anchor} />
        <PopoverTrigger asChild><button data-a-trigger="" style={{ position: 'fixed', left: 120, top: 80 }}>連結</button></PopoverTrigger>
        <PopoverContent side="bottom" align="start" data-a-content="" onOpenAutoFocus={(e) => e.preventDefault()}>
          <PopoverBody>貼上網址,連到選取的文字</PopoverBody>
        </PopoverContent>
      </Popover>
    </div>
  )
}
// 元素錨點寫在 Trigger 前面(BL-667 的寫法):子樹的 ref 依序接上,Trigger 外層最後接上、把 Radix 的錨點換成觸發鈕,
// 接著 Trigger 拿掉外層、按鈕重掛 → Radix 的錨點停在已脫離的舊按鈕(0×0),DS 登記處的錨點是選取範圍 —— 兩者不一致(lib/overlay-anchor-visibility.ts「蓋回可見的前提」)。
// 1.5.1 起 PopperAnchor 的 effect 每次重畫都把錨點交回元素錨點 → 貼錨點(A-anchor-element-before-trigger);舊行為由突變 popper-anchor-no-reassert 重現
function OrderForm({ id }) {
  const probe = React.useCallback((el) => { if (el) window.__aRefAttach[id] = (window.__aRefAttach[id] ?? 0) + 1 }, [id])
  return (
    <div ref={probe}>
      <Popover>
        <PopoverAnchor asChild><span data-a-selection="" style={{ position: 'fixed', left: 480, top: 260, width: 160, height: 20 }}>第三季營收報告</span></PopoverAnchor>
        <PopoverTrigger asChild><button data-a-trigger="" style={{ position: 'fixed', left: 120, top: 80 }}>連結</button></PopoverTrigger>
        <PopoverContent side="bottom" align="start" data-a-content="" onOpenAutoFocus={(e) => e.preventDefault()}>
          <PopoverBody>貼上網址,連到選取的文字</PopoverBody>
        </PopoverContent>
      </Popover>
    </div>
  )
}
// 游標錨點(寬 0、高一行字):留言輸入框裡打「@」,提及名單貼在游標下方;游標在輸入框右緣往內 4px —— Radix(1.4 起對裁切祖先扣 collisionPadding 8)
// 判錨點被裁、藏起外殼,DS 判只露一小條照畫(popover.spec.md「錨點只露一小條」②)而蓋回可見;寬 0 不是「量不到」,不得因此被藏
function MentionForm({ id }) {
  const caret = React.useRef(null)
  const anchor = React.useMemo(() => ({ current: { getBoundingClientRect: () => caret.current.getBoundingClientRect(), get contextElement() { return caret.current } } }), [])
  const probe = React.useCallback((el) => { if (el) window.__aRefAttach[id] = (window.__aRefAttach[id] ?? 0) + 1 }, [id])
  return (
    <div ref={probe}>
      <div data-a-field="" style={{ position: 'fixed', left: 400, top: 200, width: 300, height: 120, overflow: 'hidden' }}>
        <span>請 @</span>
        <span ref={caret} data-a-selection="" style={{ position: 'absolute', left: 296, top: 40, width: 0, height: 20, display: 'block' }} />
      </div>
      <Popover>
        <PopoverAnchor virtualRef={anchor} />
        <PopoverTrigger asChild><button data-a-trigger="" style={{ position: 'fixed', left: 120, top: 80 }}>提及</button></PopoverTrigger>
        <PopoverContent side="bottom" align="start" data-a-content="" onOpenAutoFocus={(e) => e.preventDefault()}>
          <PopoverBody>林怡君、陳建宏、王雅婷</PopoverBody>
        </PopoverContent>
      </Popover>
    </div>
  )
}
// 每個 popper 版本都不一致的寫法(2026-12-18):文件的內容由編輯器自己畫(不經 React),留言浮層貼在選取的那段字(virtualRef 直接指那個節點)。
// 浮層開著時協作者改了這一段,編輯器把那段字換成新的節點、只改 ref、不重畫 React —— Radix 只在 PopperAnchor 重畫時讀 virtualRef,
// 錨點停在已脫離的舊節點(floating-ui 觀察舊節點的尺寸,脫離後重算成 0×0、藏外殼);DS 登記處讀 ref 當下指到的新節點,有大小 —— 兩者不一致,直到下一次重畫
function EditorForm({ id }) {
  const anchor = React.useRef(null)
  const doc = React.useRef(null)
  const probe = React.useCallback((el) => { if (el) window.__aRefAttach[id] = (window.__aRefAttach[id] ?? 0) + 1 }, [id])
  React.useLayoutEffect(() => {
    const paragraph = () => {
      const el = document.createElement('span')
      el.textContent = '第三季營收報告'
      Object.assign(el.style, { position: 'fixed', left: '480px', top: '260px', width: '160px', height: '20px' })
      return el
    }
    const first = paragraph()
    doc.current.appendChild(first)
    anchor.current = first
    window.__aRetarget[id] = () => {
      const next = paragraph()
      next.setAttribute('data-a-selection', '')
      anchor.current.replaceWith(next)
      anchor.current = next
    }
  }, [id])
  return (
    <div ref={probe}>
      <div ref={doc} data-a-editor="" />
      <Popover>
        <PopoverAnchor virtualRef={anchor} />
        <PopoverTrigger asChild><button data-a-trigger="" style={{ position: 'fixed', left: 120, top: 80 }}>留言</button></PopoverTrigger>
        <PopoverContent side="bottom" align="start" data-a-content="" onOpenAutoFocus={(e) => e.preventDefault()}>
          <PopoverBody>這段數字請財務再確認一次</PopoverBody>
        </PopoverContent>
      </Popover>
    </div>
  )
}
function ActivityCase({ id, Form = LinkForm }) {
  const [mode, setMode] = React.useState('visible')
  window.__aActivity[id] = setMode
  return <React.Activity mode={mode}><Form id={id} /></React.Activity>
}
window.__aMount = (mode) => {
  const id = 'anchor-' + mode
  const host = document.createElement('div')
  host.setAttribute('data-a-host', id)
  document.body.appendChild(host)
  const root = createRoot(host)
  // order-strict / order-activity(BL-667):元素錨點寫在 Trigger 前面那一格,在 StrictMode 重放與 Activity 由藏到顯之後也量
  const el = mode === 'activity' ? <ActivityCase id={id} /> : mode === 'order-activity' ? <ActivityCase id={id} Form={OrderForm} /> : mode === 'order' || mode === 'order-strict' ? <OrderForm id={id} /> : mode === 'caret' ? <MentionForm id={id} /> : mode === 'retarget' ? <EditorForm id={id} /> : <LinkForm id={id} />
  root.render(mode === 'strict' || mode === 'order-strict' ? <React.StrictMode>{el}</React.StrictMode> : el)
  window.__aRoots[id] = { root, host }
  return id
}
window.__aUnmount = (id) => {
  const r = window.__aRoots[id]
  if (!r) return
  r.root.unmount()
  r.host.remove()
  delete window.__aRoots[id]
}
const ready = document.createElement('div')
ready.id = 'anchor-ready'
ready.textContent = '就緒'
document.body.appendChild(ready)
`
async function runAnchorChecks(page, code) {
  const checks = []
  const check = (id, kind, title, pass, detail) => checks.push({ id, kind, title, pass: !!pass, detail })
  const { dispose } = await mountHarness(page, code, '#anchor-ready')
  try {
    await page.addStyleTag({ content: STYLE })
    const frames = (n) => page.evaluate((k) => new Promise((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f) }), n)
    const react = await page.evaluate(() => window.__aReact)
    const runCase = async (mode) => {
      const errorsBefore = await page.evaluate(() => window.__aErrors.length)
      const id = await page.evaluate((m) => window.__aMount(m), mode)
      await frames(6)
      if (mode === 'activity' || mode === 'order-activity') {
        await page.evaluate((h) => window.__aActivity[h]('hidden'), id)
        await frames(6)
        await page.evaluate((h) => window.__aActivity[h]('visible'), id)
        await frames(6)
      }
      const trigger = `[data-a-host="${id}"] [data-a-trigger]`
      await page.waitForSelector(trigger, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:觸發點沒有出現`) })
      await page.click(trigger)
      // 內容可能被藏起來(錨點量成 0×0 時 Radix 藏外殼)—— 等它掛上就好,看不看得到記進實得
      await page.waitForSelector('[data-a-content]', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:點觸發點之後浮層沒有掛上`) })
      const settle = async (when) => {
        const settled = await page.waitForFunction(() => new Promise((res) => {
          const el = document.querySelector('[data-a-content]'); if (!el) return res(false)
          let last = '', same = 0
          const tick = () => {
            const r = el.getBoundingClientRect()
            const moving = el.getAnimations({ subtree: true }).some((a) => a.playState === 'running')
            const k = [r.left, r.top, r.width, r.height].join()
            same = k === last && !moving ? same + 1 : 0; last = k
            same >= 3 ? res(true) : requestAnimationFrame(tick)
          }
          tick()
        }), null, { timeout: WAIT_CAP_MS }).then((h) => h.jsonValue(), () => false)
        if (!settled) throw new InstrumentError(`${id}:浮層位置${when} ${WAIT_CAP_MS}ms 內等不到靜止`)
      }
      await settle('')
      if (mode === 'retarget') {
        // 浮層開著時編輯器換掉那段字的節點、只改 ref(不重畫 React);等 floating-ui 對脫離的舊節點重算、DS 重判之後再量(量的是重算後的靜止狀態)
        await page.evaluate((h) => window.__aRetarget[h](), id)
        await frames(6)
        await settle('(換節點之後)')
      }
      const m = await page.evaluate(([h, n]) => {
        const c = document.querySelector('[data-a-content]')
        const s = document.querySelector(`[data-a-host="${h}"] [data-a-selection]`)
        const wrapper = c.parentElement
        const r = c.getBoundingClientRect(), a = s.getBoundingClientRect()
        return {
          content: { l: +r.left.toFixed(2), t: +r.top.toFixed(2) }, anchor: { l: +a.left.toFixed(2), b: +a.bottom.toFixed(2), w: +a.width.toFixed(2), h: +a.height.toFixed(2) },
          // Radix 量到的錨點大小(react-popper size 中介層寫在外殼上的值)= 它定位用的那一個;已脫離的元素是 0px × 0px
          radixAnchor: { w: wrapper?.style.getPropertyValue('--radix-popper-anchor-width') || null, h: wrapper?.style.getPropertyValue('--radix-popper-anchor-height') || null },
          visible: getComputedStyle(c).visibility !== 'hidden', transform: wrapper?.style.transform ?? null,
          // 診斷:Radix 藏了外殼(hideWhenDetached)、DS 判錨點看得到而蓋回可見(lib/overlay-anchor-visibility.ts data-anchor-shown)
          wrapperVisibility: wrapper?.style.visibility || null, anchorShown: c.hasAttribute('data-anchor-shown'),
          refAttach: window.__aRefAttach[h] ?? 0, errors: window.__aErrors.slice(n).map((e) => e.slice(0, 120)),
        }
      }, [id, errorsBefore])
      await page.evaluate((h) => window.__aUnmount(h), id)
      if (await page.$('[data-a-content]')) throw new InstrumentError(`${id}:卸掉這一掛之後浮層還在,下一掛會讀到舊的`)
      // 規格值:貼在錨點下方、隔 GAP;align="start" → 左緣 = 錨點左緣
      const atAnchor = Math.abs(m.content.l - m.anchor.l) <= TOL && Math.abs(m.content.t - (m.anchor.b + GAP)) <= TOL
      return { id, mode, ...m, atAnchor, ok: atAnchor && m.visible && m.errors.length === 0 }
    }
    const normal = await runCase('normal')
    const strict = await runCase('strict')
    const activity = await runCase('activity')
    const order = await runCase('order')
    const orderStrict = await runCase('order-strict')
    const orderActivity = await runCase('order-activity')
    const retarget = await runCase('retarget')
    const caret = await runCase('caret')
    const brief = ({ id, content, anchor, radixAnchor, visible, transform, wrapperVisibility, anchorShown, errors }) => ({ id, content, anchor, radixAnchor, visible, transform, wrapperVisibility, anchorShown, errors })
    const px = (v) => (v == null ? NaN : Number.parseFloat(v))
    check('A-virtual-anchor-trigger', 'contract', `PopoverAnchor virtualRef + PopoverTrigger(React 19 開發版 StrictMode 掛載 / Activity 由藏到顯):浮層貼在虛擬錨點下方隔 ${GAP}、左緣對齊、看得到(BL-665;修前 translate(0px, 8px))`,
      strict.ok && activity.ok, [strict, activity].map(brief))
    check('C-anchor-trigger-normal', 'control', `同一組在一般模式(= 正式建置的路徑,沒有重放):浮層貼在虛擬錨點下方隔 ${GAP}、左緣對齊 —— 修法不改這條路`, normal.ok, brief(normal))
    // 錨點不一致時不畫在別處(lib/overlay-anchor-visibility.ts「蓋回可見的前提」):看得到就要貼在錨點,不然就藏著 —— 不得看得到又不在錨點(畫在 (0, 8))。
    // 四格:編輯器換節點只改 ref(每個 popper 版本都不一致)、元素錨點寫在 Trigger 前面、
    // StrictMode / Activity 的 virtualRef(popper 不把錨點交回自己時不一致;突變 popper-anchor-no-reassert 下這條要照綠)
    const mismatchCells = [retarget, order, strict, activity]
    check('A-anchor-mismatch-hidden', 'contract', 'Radix 定位用的錨點量不到(0×0)、DS 判的錨點看得到時,浮層藏著、不畫在別處:四格(編輯器換節點只改 ref / 元素 PopoverAnchor 寫在 PopoverTrigger 前面 / StrictMode / Activity)看得到就貼在錨點(2026-12-18;修前 translate(0px, 8px)、看得到)',
      mismatchCells.every((c) => (!c.visible || c.atAnchor) && c.errors.length === 0), mismatchCells.map(brief))
    const isMismatch = (c) => px(c.radixAnchor.w) === 0 && px(c.radixAnchor.h) === 0 && c.wrapperVisibility === 'hidden' && c.anchor.w > 0 && c.anchor.h > 0
    check('C-anchor-mismatch-exists', 'control', '編輯器換節點只改 ref 那一格真的不一致(每個 popper 版本都是):Radix 外殼上的錨點 0px × 0px、Radix 藏了外殼,DS 的錨點(新節點)有大小 —— 上一條不是空轉',
      isMismatch(retarget), brief(retarget))
    // 元素錨點寫在 Trigger 前面(BL-667):Radix 每次重畫把錨點交回自己 → Radix 的錨點 = 元素錨點
    // (popover.spec.md「PopoverAnchor 與 PopoverTrigger 並存」;popper 版本與發行檔性質只記進實得,不分兩種期望)
    // 三格:一般模式(= 正式建置的路徑)、StrictMode 重放、Activity 由藏到顯
    const orderCells = [order, orderStrict, orderActivity]
    const anchored = (c) => px(c.radixAnchor.w) === c.anchor.w && px(c.radixAnchor.h) === c.anchor.h && c.visible && c.atAnchor && c.errors.length === 0
    check('A-anchor-element-before-trigger', 'contract', `元素 PopoverAnchor 寫在 PopoverTrigger 前面(BL-667;這棵樹 popper ${RADIX_TREE.popper};一般模式 / StrictMode / Activity 由藏到顯三格):Radix 的錨點 = 選取範圍的大小、看得到、貼在錨點下方隔 ${GAP}、左緣對齊(修前在 popper 1.4.3 / 1.5.0 上 Radix 錨點 0px × 0px、外殼被藏)`,
      orderCells.every(anchored), { popper: RADIX_TREE.popper, anchorReasserts: RADIX_TREE.anchorReasserts, cells: orderCells.map(brief) })
    check('A-caret-anchor-shown', 'contract', `游標錨點(寬 0、高一行字)在裁切容器裡靠邊 4px、Radix 藏了外殼:DS 照判只露一小條 → 照畫,浮層貼在游標下方隔 ${GAP}、看得到 —— 寬 0 不是「量不到」(popover.spec.md「錨點只露一小條」②)`,
      caret.ok, brief(caret))
    check('C-caret-radix-hides', 'control', '游標那一格 Radix 真的藏了外殼、量到的錨點寬 0 高 20:上一條量的是 DS 蓋回可見的那條路,不是 Radix 本來就沒藏',
      caret.wrapperVisibility === 'hidden' && px(caret.radixAnchor.w) === 0 && px(caret.radixAnchor.h) === 20, brief(caret))
    const attach = { normal: normal.refAttach, strict: strict.refAttach, activity: activity.refAttach }
    check('C-anchor-react19-replay', 'control', 'harness 是 React 19 開發版、真的會重掛 ref:一般模式 ref 掛 1 次、StrictMode 2 次、Activity 藏了再顯 2 次(React 18 只重跑 effect,A 列量不到)',
      Number.parseInt(react, 10) >= 19 && attach.normal === 1 && attach.strict === 2 && attach.activity === 2, { react, attach })
    heardPage(page)
    return checks
  } finally {
    dispose()
  }
}

/** T 列的 harness:兩種觸發點 × 一般 / StrictMode,各掛一個獨立的 root(真實業務字:附件上限說明、複製連結的「已複製」) */
const TRIGGER_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { Input } from '@/design-system/components/Input/input'

window.__tErrors = []
window.__tMode = {}
window.__tReact = React.version
window.addEventListener('error', (e) => window.__tErrors.push(String(e.message || e.error)))
window.__tEffects = {}
window.__tOpen = {}
window.__tRelease = {}
window.__tCollapse = {}
function EffectProbe({ id }) {
  React.useLayoutEffect(() => { window.__tEffects[id] = (window.__tEffects[id] ?? 0) + 1 }, [])
  return null
}
function StyleCase() {
  return (
    <Tooltip>
      <TooltipTrigger data-t="" style={{ display: 'inline-block', padding: 4 }}>附件</TooltipTrigger>
      <TooltipContent>單檔上限 25 MB</TooltipContent>
    </Tooltip>
  )
}
/** 同上,但走轉接:掛上時壓住(截斷提示那一型)、放開後才掛 Radix 觸發點 —— 轉接比 style 的那一段只在這一型跑得到 */
function StyleLateCase({ id }) {
  const [live, setLive] = React.useState(false)
  window.__tRelease[id] = () => setLive(true)
  return (
    <Tooltip open={live ? undefined : false}>
      <TooltipTrigger data-t="" style={{ display: 'inline-block', padding: 4 }}>合約附件</TooltipTrigger>
      <TooltipContent>合約附件上限 50 MB</TooltipContent>
    </Tooltip>
  )
}
/**
 * 掛上那一個 commit 裡就收到焦點(2026-12-15):工具列收成只剩圖示時 Button 換成包 Tooltip 的新元素,
 * hooks/use-overflow-items.ts 在舊元素卸下時記下握著焦點、新元素的 ref 掛上當下把焦點還給它 —— 這裡照同一個時點做
 */
function FocusOnMountCase({ id }) {
  const [iconOnly, setIconOnly] = React.useState(false)
  window.__tCollapse[id] = () => setIconOnly(true)
  const node = React.useRef(null)
  const moveFocus = React.useRef(false)
  const ref = React.useCallback((el) => {
    if (el) {
      node.current = el
      if (moveFocus.current) { moveFocus.current = false; el.focus({ preventScroll: true }) }
    } else if (node.current) {
      if (node.current.contains(document.activeElement)) moveFocus.current = true
      node.current = null
    }
  }, [])
  return iconOnly ? (
    <Tooltip>
      <TooltipTrigger asChild><button ref={ref} data-t="" aria-label="匯出">⤓</button></TooltipTrigger>
      <TooltipContent>匯出</TooltipContent>
    </Tooltip>
  ) : <button ref={ref} data-t="">匯出</button>
}
function SuppressedThenOpen({ id }) {
  const [open, setOpen] = React.useState(false)
  window.__tOpen[id] = () => setOpen(true)
  return (
    <Tooltip open={open}>
      <TooltipTrigger asChild><button data-t="">複製連結</button></TooltipTrigger>
      <TooltipContent>已複製</TooltipContent>
    </Tooltip>
  )
}
/** 外層一份 Provider 都沒有:唯讀 Input 的值放不下(寬 120),模式由測試切換 */
function BareInputCase({ id }) {
  const [mode, setMode] = React.useState('readonly')
  window.__tMode[id] = setMode
  return <div style={{ width: 120 }}><Input data-t="" mode={mode} aria-label="合約名稱" defaultValue="北區門市三年期設備維護合約" style={{ width: 100, minWidth: 0 }} /></div>
}
/** 產品控制的外層提示包著放不下的字:'closed' 這次不開、'open' 要就開、'late' 要了之後 200 毫秒才開 */
function HeldOuterCase({ mode }) {
  const [open, setOpen] = React.useState(false)
  const onOpenChange = (next) => { if (mode === 'late') setTimeout(() => setOpen(next), 200); else if (mode === 'open') setOpen(next) }
  // 這一支 harness 不載 DS 樣式,截斷那三條自己補(量的是誰出、誰讓,不是樣式)
  return (
    <Tooltip open={open} onOpenChange={onOpenChange}>
      <style>{'[data-t] .truncate { display: block; overflow: hidden; white-space: nowrap }'}</style>
      <TooltipTrigger asChild><div data-t="" style={{ width: 96 }}><TruncatedText>北區門市三年期設備維護合約</TruncatedText></div></TooltipTrigger>
      <TooltipContent>合約已結案,不能修改</TooltipContent>
    </Tooltip>
  )
}
/** 截斷的字掛上之後才換成連結 / 輸入框,換好當場由程式放焦點;'tab' 不放焦點,等使用者按 Tab */
window.__tLate = {}
function LateFocused({ how, id }) {
  const [ready, setReady] = React.useState(false)
  const link = React.useRef(null)
  window.__tLate[id] = () => setReady(true)
  React.useLayoutEffect(() => { if (ready && how === 'layout') link.current.focus() }, [ready, how])
  React.useEffect(() => { if (ready && how === 'effect') link.current.focus() }, [ready, how])
  if (!ready) return '北區門市三年期設備維護合約'
  return how === 'auto' ? <input autoFocus aria-label="合約名稱" data-t="" defaultValue="北區門市三年期設備維護合約" /> : <a ref={link} href="#contract" data-t="">北區門市三年期設備維護合約</a>
}
const lateCase = (how) => ({ id }) => (
  <div style={{ width: 96 }}><style>{'.truncate { display: block; overflow: hidden; white-space: nowrap }'}</style><button>前一格</button><TruncatedText display="block"><LateFocused how={how} id={id} /></TruncatedText></div>
)
const LATE = { 'late-tab': lateCase('tab'), 'late-layout': lateCase('layout'), 'late-effect': lateCase('effect'), 'late-auto': lateCase('auto') }
/** 外層一份 Provider、兩顆相鄰的圖示鈕(工具列逐一掃描) */
function ScanCase() {
  return (
    <div style={{ display: 'flex', gap: 40 }}>
      {['匯出', '列印'].map((name) => (
        <Tooltip key={name}>
          <TooltipTrigger asChild><button data-t={name} style={{ width: 40, height: 28 }} aria-label={name} /></TooltipTrigger>
          <TooltipContent>{name + '這份報表'}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}
window.__tMount = (which, strict) => {
  const id = which + (strict ? '-strict' : '-normal')
  const host = document.createElement('div')
  host.setAttribute('data-t-host', id)
  host.style.cssText = 'position:fixed;left:200px;top:' + (40 + Object.keys(window.__tEffects).length * 60) + 'px'
  document.body.appendChild(host)
  const Case = { ...LATE, style: StyleCase, 'style-late': StyleLateCase, focus: FocusOnMountCase, supp: SuppressedThenOpen, bare: BareInputCase, scan: ScanCase, 'held-closed': () => <HeldOuterCase mode="closed" />, 'held-open': () => <HeldOuterCase mode="open" />, 'held-late': () => <HeldOuterCase mode="late" /> }[which]
  const parts = <><EffectProbe id={id} /><Case id={id} /></>
  const el = which === 'bare' ? parts : <TooltipProvider>{parts}</TooltipProvider>
  const root = createRoot(host)
  root.render(strict ? <React.StrictMode>{el}</React.StrictMode> : el)
  window.__tRoots[id] = { root, host }
  return id
}
window.__tRoots = {}
window.__tUnmount = (id) => {
  const r = window.__tRoots[id]
  if (!r) return
  r.root.unmount() // React 的 root.unmount() 是同步的:回來時樹與 portal 都已拿掉
  r.host.remove()
  delete window.__tRoots[id]
}
const ready = document.createElement('div')
ready.id = 'trigger-ready'
ready.textContent = '就緒'
document.body.appendChild(ready)
`
/** `react19` = 同一支 harness 改用產品範本的 React 19 打包的那一趟:每一列的 id 加 `-react19`(BL-650;React 19 重掛 ref 的時點跟 18 不同) */
async function runTriggerChecks(page, code, { react19 = false } = {}) {
  const checks = []
  const check = (id, kind, title, pass, detail) => checks.push({ id: react19 ? `${id}-react19` : id, kind, title: react19 ? `[React 19] ${title}` : title, pass: !!pass, detail })
  const { dispose } = await mountHarness(page, code, '#trigger-ready')
  try {
    const frames = (n) => page.evaluate((k) => new Promise((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f) }), n)
    const runCase = async (which, strict) => {
      const errorsBefore = await page.evaluate(() => window.__tErrors.length)
      const id = await page.evaluate(([w, s]) => window.__tMount(w, s), [which, strict])
      await frames(6)
      const want = { style: '單檔上限 25 MB', 'style-late': '合約附件上限 50 MB', focus: '匯出', supp: '已複製' }[which]
      let focusVisible = null
      if (which === 'style' || which === 'style-late') {
        if (which === 'style-late') {
          await page.evaluate((h) => window.__tRelease[h]?.(), id)
          await frames(6)
        }
        const trigger = await page.$(`[data-t-host="${id}"] [data-t]`)
        if (trigger) await trigger.hover().catch(() => {})
      } else if (which === 'focus') {
        // 有字時握著焦點(同 action-bar-toolbar F2 的程式聚焦)→ 收成只剩圖示;先確認這一下是 :focus-visible(DS 只在看得見的焦點開提示)
        focusVisible = await page.evaluate((h) => { const b = document.querySelector(`[data-t-host="${h}"] [data-t]`); b?.focus(); return !!b && b.matches(':focus-visible') }, id)
        if (!focusVisible) throw new InstrumentError(`${id}:程式聚焦不是 :focus-visible,量不到「鍵盤焦點出提示」`)
        await page.evaluate((h) => window.__tCollapse[h]?.(), id)
      } else {
        await page.evaluate((h) => window.__tOpen[h]?.(), id)
      }
      // 等上限照全閘的 WAIT_CAP_MS;轉接停不下來時樹已卸掉,等不到 = 這一掛不通過(記進實得),不是儀器失效
      const shown = await page.waitForFunction((t) => [...document.querySelectorAll('[role="tooltip"]')].some((n) => n.textContent.includes(t)), want, { timeout: WAIT_CAP_MS })
        .then(() => true, () => false)
      await frames(6)
      const m = await page.evaluate(([h, n]) => ({
        triggerPresent: !!document.querySelector(`[data-t-host="${h}"] [data-t]`),
        focusOnTrigger: document.activeElement === document.querySelector(`[data-t-host="${h}"] [data-t]`),
        errors: window.__tErrors.slice(n).map((e) => e.slice(0, 120)),
        effects: window.__tEffects[h] ?? 0,
      }), [id, errorsBefore])
      // 收掉:把這一掛的 React 樹整棵卸掉(提示內容走 portal 掛在 body,一起拿掉),下一掛從乾淨的狀態開始。
      // 不等「提示自己關」(2026-12-15):滑過打開的提示指標移開後不一定關、受控 open={true} 本來就不會關,
      // 等它關會每掛空等 WAIT_CAP_MS(CI 49437876685 第 1/3 片因此一趟 68 秒、整片超過時限被取消),
      // 而且等不到時留下的提示會被下一掛同字的「出現了」讀到 = 假綠。卸掉之後還讀得到 = 儀器失效。
      await page.mouse.move(5, 5)
      await page.evaluate((h) => window.__tUnmount(h), id)
      const leftover = await page.evaluate((t) => [...document.querySelectorAll('[role="tooltip"]')].some((n) => n.textContent.includes(t)), want)
      if (leftover) throw new InstrumentError(`${id}:卸掉這一掛之後提示「${want}」還在,下一掛會讀到舊的`)
      return { id, shown, ...m, ok: shown && m.triggerPresent && m.errors.length === 0 && (which !== 'focus' || m.focusOnTrigger) }
    }
    const styleRuns = [await runCase('style', false), await runCase('style', true), await runCase('style-late', false), await runCase('style-late', true)]
    check('T-trigger-style', 'contract', 'TooltipTrigger 傳 style(掛上時就活著 / 掛上時壓住後放開 × 一般模式與 StrictMode):沒有例外、觸發點還在、滑過打開提示(BL-481 必修 1)',
      styleRuns.every((r) => r.ok), styleRuns.map(({ id, shown, triggerPresent, errors }) => ({ id, shown, triggerPresent, errors })))
    const suppRuns = [await runCase('supp', false), await runCase('supp', true)]
    check('T-suppressed-open', 'contract', '從壓住(open={false}、沒有 onOpenChange)直接變 open={true}(一般模式與 StrictMode):沒有例外、觸發點還在、提示打開(BL-481 必修 2)',
      suppRuns.every((r) => r.ok), suppRuns.map(({ id, shown, triggerPresent, errors }) => ({ id, shown, triggerPresent, errors })))
    const focusRuns = [await runCase('focus', false), await runCase('focus', true)]
    check('T-focus-on-mount', 'contract', '觸發點掛上那一個 commit 裡收到鍵盤焦點(工具列收成只剩圖示、焦點還給新元素;一般模式與 StrictMode):焦點在它身上、提示打開念原本的字(0.1.0-beta.165 action-bar-toolbar F2)',
      focusRuns.every((r) => r.ok), focusRuns.map(({ id, shown, triggerPresent, focusOnTrigger, errors }) => ({ id, shown, triggerPresent, focusOnTrigger, errors })))
    // 外層有沒有 TooltipProvider(BL-816):沒有 = 就地補、有 = 一律用外層的
    const unmount = async (id) => { await page.mouse.move(5, 5); await page.evaluate((h) => window.__tUnmount(h), id) }
    const runBare = async (strict) => {
      const errorsBefore = await page.evaluate(() => window.__tErrors.length)
      const id = await page.evaluate((s) => window.__tMount('bare', s), strict)
      await frames(6)
      const at = `[data-t-host="${id}"] [data-t]`
      const full = '北區門市三年期設備維護合約'
      const present = await page.$(at) != null
      if (present && !await page.$eval(at, (el) => el.scrollWidth > el.clientWidth)) throw new InstrumentError(`${id}:唯讀的值放得下,量不到全文提示`)
      if (present) await page.hover(at)
      const shown = present && await page.waitForFunction((t) => [...document.querySelectorAll('[role="tooltip"]')].some((n) => n.textContent.includes(t)), full, { timeout: WAIT_CAP_MS }).then(() => true, () => false)
      // 切換模式:輸入框是同一個元素,可編輯 ↔ 唯讀時焦點還在
      if (present) await page.$eval(at, (el) => { window.__tNode = el; el.focus() })
      const steps = []
      for (const mode of present ? ['edit', 'readonly', 'edit', 'disabled', 'edit'] : []) {
        await page.evaluate(([h, m]) => window.__tMode[h](m), [id, mode])
        await frames(4)
        steps.push(await page.evaluate(([s, m]) => ({ mode: m, same: document.querySelector(s) === window.__tNode, focused: document.activeElement === window.__tNode }), [at, mode]))
      }
      const errors = await page.evaluate((n) => window.__tErrors.slice(n).map((e) => e.slice(0, 120)), errorsBefore)
      await unmount(id)
      return { id, present, shown, steps, errors, ok: present && shown && errors.length === 0 && steps.length === 5 && steps.every((s) => s.same) && steps.slice(0, 3).every((s) => s.focused) }
    }
    const bareRuns = [await runBare(false), await runBare(true)]
    check('T-provider-missing', 'contract', '外層沒有 TooltipProvider:放不下的唯讀 Input 畫得出來、滑過看得到全文;切換可編輯 / 唯讀 / 停用時輸入框是同一個元素、焦點還在(一般模式與 StrictMode;BL-816)',
      bareRuns.every((r) => r.ok), bareRuns.map(({ id, present, shown, steps, errors }) => ({ id, present, shown, steps, errors })))
    // 掃描窗口 = 第一顆關掉後 300 毫秒(Tooltip 的 `skipDelayDuration`)。機器慢時指標還沒走到第二顆,窗口就過了,量不到「共用」:
    // 先扣住那個計時,第二顆開了才放(2026-12-31、2027-01-01 誤紅:重來三次也會三次都太慢)
    // @value-source: packages/design-system/src/tokens/motion/motion.spec.md 「| `MOTION_DELAY_SKIP_MS` | `300ms` |」
    const SCAN_WINDOW_MS = 300
    const runScan = async (strict) => {
      const id = await page.evaluate((s) => window.__tMount('scan', s), strict)
      await frames(6)
      const stateOf = (name) => page.evaluate(([h, n]) => document.querySelector(`[data-t-host="${h}"] [data-t="${n}"]`)?.getAttribute('data-state') ?? null, [id, name])
      const waitOpen = (name) => page.waitForFunction(([h, n]) => /open$/.test(document.querySelector(`[data-t-host="${h}"] [data-t="${n}"]`)?.getAttribute('data-state') ?? ''), [id, name], { timeout: WAIT_CAP_MS }).then(() => true, () => false)
      const at = (name) => `[data-t-host="${id}"] [data-t="${name}"]`
      await page.hover(at('匯出'))
      if (!await waitOpen('匯出')) throw new InstrumentError(`${id}:第一顆的提示沒打開,量不到掃描窗口`)
      const first = await stateOf('匯出')
      const scanWindow = await holdTimers(page, SCAN_WINDOW_MS)
      // 連續移動(跟真的滑鼠一樣):瞬移只送一次 pointermove,那一次還在 Radix「正往提示內容移動」的保護期內、不算進觸發點
      const box = await (await page.$(at('列印'))).boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 })
      await page.mouse.move(box.x + box.width / 2 + 3, box.y + box.height / 2, { steps: 3 })
      const opened = await waitOpen('列印')
      const second = await stateOf('列印')
      const effects = await page.evaluate((h) => window.__tEffects[h] ?? 0, id)
      const held = await scanWindow.release()
      await unmount(id)
      if (second === 'instant-open') mustHaveHeld(held, `${id}:第一顆關掉後的掃描窗口`) // 第二顆不對 = 產品紅,不管有沒有扣到
      return { id, first, second, opened, effects, ok: first === 'delayed-open' && second === 'instant-open' }
    }
    const scanRuns = [await runScan(false), await runScan(true)]
    check('T-provider-shared', 'contract', '外層有一份 TooltipProvider:第一顆等 0.5 秒才出、滑到相鄰那顆立刻出(掃描窗口共用外層那一份,沒有自包;一般模式與 StrictMode;BL-816)',
      scanRuns.every((r) => r.ok), scanRuns.map(({ id, first, second, opened }) => ({ id, first, second, opened })))
    // 產品控制的外層提示:這次不開 → 裡面放不下的字照出全文;開了(當下或晚一點)→ 只留外層那一個
    const runHeld = async (mode) => {
      const id = await page.evaluate((k) => window.__tMount(k, false), `held-${mode}`)
      await frames(6)
      const at = `[data-t-host="${id}"] [data-t]`
      if (!await page.$eval(`${at} .truncate`, (el) => el.scrollWidth > el.clientWidth)) throw new InstrumentError(`${id}:字放得下,量不到全文提示`)
      await page.hover(at)
      const want = mode === 'closed' ? '北區門市三年期設備維護合約' : '合約已結案,不能修改'
      const tips = () => page.evaluate(() => [...document.querySelectorAll('[data-radix-popper-content-wrapper]')].map((n) => n.textContent))
      await page.waitForFunction((t) => [...document.querySelectorAll('[data-radix-popper-content-wrapper]')].some((n) => n.textContent.includes(t)), want, { timeout: WAIT_CAP_MS }).catch(() => {})
      // 兩個計時器差不多同時到期,晚到的那個會關掉先開的:等排著的計時器跑完、畫面停下來才讀,看留下來的是誰
      await untilSettled(page, '滑過產品控制的提示')
      const shown = await tips()
      await unmount(id)
      return { id, shown, ok: shown.length === 1 && shown[0].includes(want) }
    }
    const heldRuns = []
    for (const mode of ['closed', 'open', 'late']) heldRuns.push(await runHeld(mode))
    check('T-held-outer', 'contract', '產品控制開關的提示包著放不下的字:這次不開 → 讀得到全文;開了(當下或晚 200 毫秒)→ 只留外層那一個(BL-NEW-1)',
      heldRuns.every((r) => r.ok), heldRuns)
    const consoleErrors = []
    const onConsole = (message) => { if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 100)) }
    page.on('console', onConsole)
    const lateRuns = []
    for (const strict of [false, true]) for (const how of ['tab', 'layout', 'effect', 'auto']) {
      const id = await page.evaluate(([w, s]) => window.__tMount(w, s), [`late-${how}`, strict])
      await page.waitForFunction((h) => window.__tLate[h], id, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:harness 沒有渲染出來`) })
      await frames(6)
      consoleErrors.length = 0
      const errorsBefore = await page.evaluate(() => window.__tErrors.length)
      // 等到條件成立,或 React 丟了例外(整棵樹已卸掉,等不到了)
      const until = (check, arg) => page.waitForFunction(([src, a, n]) => window.__tErrors.length > n || new Function('a', `return ${src}`)(a), [check, arg, errorsBefore], { timeout: WAIT_CAP_MS }).then(() => true, () => false)
      const at = `[data-t-host="${id}"]`
      await page.evaluate((h) => window.__tLate[h](), id)
      await until('document.querySelector(a + " [data-t]") !== null', at)
      let tip = null
      if (how === 'tab') {
        await page.evaluate((h) => document.querySelector(`${h} button`)?.focus(), at)
        await page.keyboard.press('Tab')
        tip = await until('[...document.querySelectorAll("[role=tooltip]")].some((n) => n.textContent.includes(a))', '北區門市三年期設備維護合約')
      } else await until('document.activeElement === document.querySelector(a + " [data-t]")', at)
      await frames(6)
      const end = await page.evaluate(([h, n]) => {
        const target = document.querySelector(`${h} [data-t]`)
        return { crashed: window.__tErrors.slice(n).map((e) => e.slice(0, 120)), present: target !== null, focused: target !== null && document.activeElement === target }
      }, [at, errorsBefore])
      // 樹被卸掉 = 產品壞了(這一掛判紅);東西還在、焦點卻不在它身上 = 這一趟沒量到
      if (end.present && !end.crashed.length && !end.focused) throw new InstrumentError(`${id}:焦點沒有停到換出來的那一個`)
      await unmount(id)
      lateRuns.push({ id, tip, ...end, errors: [...consoleErrors], ok: end.present && !end.crashed.length && consoleErrors.length === 0 && tip !== false })
    }
    page.off('console', onConsole)
    check('T-late-link-focused', 'contract', '截斷的字掛上之後才換成連結 / 輸入框:換好當場由程式放焦點(layout effect、effect、autoFocus)→ 主控台沒有錯誤;按 Tab 停上去 → 提示出全文(一般模式與 StrictMode;BL-1241)',
      lateRuns.every((r) => r.ok), lateRuns)
    const react = await page.evaluate(() => window.__tReact)
    if (react19 && !(Number.parseInt(react, 10) >= 19)) throw new InstrumentError(`React 19 那一趟打包到的是 React ${react}`)
    // 沒包 Provider 那兩掛不列入:修前整棵樹在掛上時就被卸掉、effect 一次都不跑,那是契約紅,不是 harness 壞了
    const effects = Object.fromEntries([...styleRuns, ...suppRuns, ...focusRuns, ...scanRuns].map((r) => [r.id, r.effects]))
    check('C-trigger-strict-dev', 'control', 'harness 是 React 開發版、StrictMode 真的重跑:StrictMode 那幾掛的掛載 layout effect 跑 2 次、一般模式 1 次',
      Object.entries(effects).every(([id, n]) => n === (id.endsWith('-strict') ? 2 : 1)), { react, ...effects })
    // pageerror 與頁內 error 事件是同一批(轉接停不下來時 React 丟的錯),已記在 T 列的實得;這裡不另判儀器失效
    heardPage(page)
    return checks
  } finally {
    dispose()
  }
}

async function runChecks(page, { shotsDir = null, label = '' } = {}) {
  const checks = []
  const check = (id, kind, title, pass, detail) => checks.push({ id, kind, title, pass: !!pass, detail })
  /** 等某個元素位置連續 3 個影格不動、沒有在播動畫 */
  const settle = async (selector) => {
    const ok = await page.waitForFunction((sel) => new Promise((res) => {
      const el = document.querySelector(sel); if (!el) return res(false)
      let last = '', same = 0
      const tick = () => {
        const r = el.getBoundingClientRect()
        const moving = el.getAnimations({ subtree: true }).some((a) => a.playState === 'running')
        const k = [r.left, r.top, r.width, r.height, el.getAttribute('data-align'), el.getAttribute('data-side')].join()
        same = k === last && !moving ? same + 1 : 0; last = k
        same >= 3 ? res(true) : requestAnimationFrame(tick)
      }
      tick()
    }), selector, { timeout: WAIT_CAP_MS }).then((h) => h.jsonValue(), () => false)
    if (!ok) throw new InstrumentError(`${selector} ${WAIT_CAP_MS}ms 內等不到靜止`)
  }
  const scene = async (s, viewport) => {
    await page.setViewportSize(viewport)
    await page.evaluate(() => window.__scene(null))
    await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
    await page.evaluate((x) => window.__scene(x), s)
  }
  const rect = (r) => ({ l: +r.left.toFixed(2), t: +r.top.toFixed(2), r: +r.right.toFixed(2), b: +r.bottom.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) })

  // ── F / W / C:欄位類選單 ──
  for (const row of FIELD_ROWS) {
    await scene({ kind: 'dialog', width: row.dialog }, WIDE)
    const probe = `[data-probe="${row.probe}"] > [data-field-mode]`
    await page.waitForSelector(probe, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${row.id}:欄位 ${row.probe} 沒有出現`) })
    await settle('[role="dialog"]')
    const box = await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + Math.min(24, r.width / 3), y: r.top + r.height / 2 } }, probe)
    await page.mouse.click(box.x, box.y)
    const menuSel = '[data-radix-popper-content-wrapper] > *'
    await page.waitForSelector(menuSel, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${row.id}:點 ${row.probe} 之後選單沒有打開`) })
    await settle(menuSel)
    const m = await page.evaluate(({ sel, probe }) => {
      const menu = document.querySelector(sel)
      const field = document.querySelector(probe)
      const dialog = field.closest('[role="dialog"]')
      return { menu: menu.getBoundingClientRect().toJSON(), field: field.getBoundingClientRect().toJSON(), dialog: dialog.getBoundingClientRect().toJSON(), align: menu.getAttribute('data-align'), side: menu.getAttribute('data-side') }
    }, { sel: menuSel, probe })
    const menu = rect(m.menu), fieldR = rect(m.field), dialog = rect(m.dialog)
    // 前提:這一列要量的「比欄位寬 / 不比欄位寬」真的成立(不然量的不是這件事)
    if (row.wider && !(menu.w > fieldR.w + TOL)) throw new InstrumentError(`${row.id} 前提沒成立:選單(${menu.w})要比欄位(${fieldR.w})寬`)
    if (!row.wider && !(menu.w <= fieldR.w + 0.5)) throw new InstrumentError(`${row.id} 前提沒成立:選單(${menu.w})不能比欄位(${fieldR.w})寬`)
    const endOk = Math.abs(menu.r - fieldR.r) <= TOL
    const startOk = Math.abs(menu.l - fieldR.l) <= TOL
    const pass = row.want === 'end' ? endOk : row.want === 'start' ? startOk : endOk && startOk
    check(row.id, row.control ? 'control' : 'contract',
      `${row.what}:${row.want === 'end' ? '選單右緣 = 欄位右緣' : row.want === 'start' ? '選單左緣 = 欄位左緣' : '選單左右緣都 = 欄位'}`,
      pass, { menu, field: fieldR, dialog, align: m.align, protrudes: +(menu.r - dialog.r).toFixed(2) })
    if (shotsDir && row.id === 'F-xl-right-people-multi') {
      mkdirSync(shotsDir, { recursive: true })
      const clip = { x: Math.max(0, dialog.l - 16), y: Math.max(0, dialog.t - 16), width: Math.min(WIDE.width, dialog.r + 140) - Math.max(0, dialog.l - 16), height: Math.min(WIDE.height, Math.max(dialog.b, menu.b) + 16) - Math.max(0, dialog.t - 16) }
      await page.screenshot({ path: join(shotsDir, `${label}-people-multi-dialog.png`), clip })
      const tight = { x: Math.max(0, fieldR.l - menu.w - 24), y: Math.max(0, fieldR.t - 40), width: Math.min(WIDE.width - Math.max(0, fieldR.l - menu.w - 24), menu.w * 2 + 160), height: Math.min(WIDE.height - Math.max(0, fieldR.t - 40), menu.b - fieldR.t + 64) }
      await page.screenshot({ path: join(shotsDir, `${label}-people-multi-closeup.png`), clip: tight })
    }
  }

  // ── V / P:左右兩側都放不下 ──
  for (const family of SIDE_FAMILIES) {
    await scene({ kind: 'side', family, vw: SMALL.width }, SMALL)
    if (family === 'context') {
      await page.waitForSelector('#region', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('右鍵選單的觸發區沒有掛上') })
      await page.mouse.click(CONTEXT_POINT.x, CONTEXT_POINT.y, { button: 'right' })
    }
    await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${family}:浮層沒有打開`) })
    await settle('[data-probe="content"]')
    const m = await page.evaluate(() => {
      const c = document.querySelector('[data-probe="content"]')
      const a = document.querySelector('[data-anchor]')
      return { c: c.getBoundingClientRect().toJSON(), a: a ? a.getBoundingClientRect().toJSON() : null, fallback: c.getAttribute('data-side-fallback'), visible: getComputedStyle(c).visibility !== 'hidden' }
    })
    // 右鍵選單沒有錨點元素:拿實際按下去的指標座標比,不讀 DS 自己算的透明錨點(拿它比 = 錨點放錯了也跟著綠;BL-650)
    const anchorRect = family === 'context' ? { left: CONTEXT_POINT.x, right: CONTEXT_POINT.x, top: CONTEXT_POINT.y, bottom: CONTEXT_POINT.y, width: 0, height: 0 } : m.a
    if (!anchorRect) throw new InstrumentError(`${family}:找不到錨點`)
    const c = rect(m.c), a = rect(anchorRect)
    const gap = family === 'context' ? POINTER_GAP : GAP
    // 前提:左右兩側真的都放不下(錨點那一側加間距到視窗邊扣邊距 < 浮層寬)
    const spaceR = SMALL.width - VIEWPORT_EDGE_GAP - (a.r + gap), spaceL = a.l - gap - VIEWPORT_EDGE_GAP
    if (!(spaceR < c.w && spaceL < c.w)) throw new InstrumentError(`${family} 前提沒成立:左右要都放不下(右 ${spaceR} / 左 ${spaceL} / 寬 ${c.w})`)
    if (!(SMALL.height - VIEWPORT_EDGE_GAP - (a.b + gap) >= c.h)) throw new InstrumentError(`${family} 前提沒成立:下方要放得下(高 ${c.h})`)
    const inside = m.visible && c.l >= VIEWPORT_EDGE_GAP - TOL && c.t >= VIEWPORT_EDGE_GAP - TOL && c.r <= SMALL.width - VIEWPORT_EDGE_GAP + TOL && c.b <= SMALL.height - VIEWPORT_EDGE_GAP + TOL
    check(`V-${family}`, 'contract', `${FAMILY_NAMES[family]}:左右兩側都放不下 → 整塊在視窗內、離邊 ≥ ${VIEWPORT_EDGE_GAP}`, inside, { content: c, anchor: a, viewport: SMALL })
    check(`P-${family}`, 'contract', `${FAMILY_NAMES[family]}:左右兩側都放不下、下方放得下 → 開在錨點下方、隔 ${gap}`,
      Math.abs(c.t - (a.b + gap)) <= TOL && m.fallback === 'bottom', { content: c, anchor: a, fallback: m.fallback })
  }

  // ── E:碰撞邊距 8 ──
  {
    await scene({ kind: 'edge', which: 'hovercard', vw: 1280, vh: 720 }, { width: 1280, height: 720 })
    await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('HoverCard 沒有打開') })
    await settle('[data-probe="content"]')
    const c = rect(await page.evaluate(() => document.querySelector('[data-probe="content"]').getBoundingClientRect().toJSON()))
    const gapRight = +(1280 - c.r).toFixed(2)
    check('E-hovercard-edge', 'contract', `HoverCard 貼視窗右緣 → 被推回、右緣離視窗 ${VIEWPORT_EDGE_GAP}(±0.5;BL-352 前 12)`, Math.abs(gapRight - VIEWPORT_EDGE_GAP) <= 0.5, { content: c, gapRight })
  }
  {
    await scene({ kind: 'edge', which: 'submenu', vw: 1280, vh: 400 }, { width: 1280, height: 400 })
    await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('子選單沒有打開') })
    await settle('[data-probe="content"]')
    const m = await page.evaluate(() => ({ c: document.querySelector('[data-probe="content"]').getBoundingClientRect().toJSON(), a: document.querySelector('[data-anchor]').getBoundingClientRect().toJSON() }))
    const c = rect(m.c), a = rect(m.a)
    if (!(a.t + c.h > 400)) throw new InstrumentError(`E-submenu-bottom 前提沒成立:子選單從 SubTrigger 上緣往下要超出視窗(上緣 ${a.t} + 高 ${c.h})`)
    const gapBottom = +(400 - c.b).toFixed(2)
    check('E-submenu-bottom', 'contract', `子選單往下超出視窗 → 被推回、下緣離視窗 ${VIEWPORT_EDGE_GAP}(±0.5;BL-352 前 0)`, Math.abs(gapBottom - VIEWPORT_EDGE_GAP) <= 0.5, { content: c, anchor: a, gapBottom })
  }

  // ── D:手機寬度下帶時間的日期面板 ──
  {
    const readPanel = () => page.evaluate(() => {
      const panel = document.querySelector('[data-radix-popper-content-wrapper] > *')
      const outer = panel.querySelector('[data-radix-scroll-area-viewport]')
      const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } }
      const lists = [...panel.querySelectorAll('[role="listbox"]')].map((el) => el.closest('[data-radix-scroll-area-viewport]'))
      return { panel: box(panel), outer: box(outer), scrollTop: outer.scrollTop, scrollable: outer.scrollHeight - outer.clientHeight, grid: box(panel.querySelector('[role="grid"]')), columns: lists.map(box), confirm: box([...panel.querySelectorAll('button')].at(-1)) }
    })
    const openPanel = async (which, viewport) => {
      await scene({ kind: 'date-time', which }, viewport)
      const field = '[data-probe="date-time"] [data-field-mode]'
      await page.waitForSelector(field, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${which}:日期欄位沒有出現`) })
      const box = await page.locator(field).first().boundingBox()
      await page.mouse.click(box.x + 24, box.y + box.height / 2)
      await page.waitForSelector('[data-radix-popper-content-wrapper] > *', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${which}:日期面板沒有打開`) })
      await settle('[data-radix-popper-content-wrapper] > *')
      const m = await readPanel()
      if (m.columns.length !== (which === 'seconds' ? 4 : 3)) throw new InstrumentError(`${which}:時間欄數不對(${m.columns.length};zh-TW = 時 / 分(/ 秒)/ 上下午)`)
      return m
    }
    const inside = (a, b) => a.left >= b.left - TOL && a.right <= b.right + TOL
    const seen = (a, b) => a.top >= b.top - TOL && a.bottom <= b.bottom + TOL
    const insideRows = {}, reachRows = {}
    for (const which of ['single', 'seconds', 'range']) {
      const m = await openPanel(which, NARROW)
      const p = m.panel
      insideRows[which] = { ok: p.left >= VIEWPORT_EDGE_GAP - TOL && p.right <= NARROW.width - VIEWPORT_EDGE_GAP + TOL && p.top >= VIEWPORT_EDGE_GAP - TOL && p.bottom <= NARROW.height - VIEWPORT_EDGE_GAP + TOL && [m.grid, m.confirm, ...m.columns].every((r) => inside(r, p)), panel: rect(p), columnsRight: m.columns.map((c) => Math.round(c.right)), confirmRight: Math.round(m.confirm.right) }
      // 點一個看得到、還沒選的時:面板的捲動位置不變(harness 的 reducedMotion = 捲動立刻到位,不用等動畫)
      const pick = await page.evaluate(() => {
        const list = document.querySelector('[data-radix-popper-content-wrapper] [role="listbox"]'), outer = document.querySelector('[data-radix-popper-content-wrapper] [data-radix-scroll-area-viewport]').getBoundingClientRect(), column = list.closest('[data-radix-scroll-area-viewport]').getBoundingClientRect()
        const option = [...list.querySelectorAll('[role="option"]')].find((el) => { const r = el.getBoundingClientRect(); return el.getAttribute('aria-selected') !== 'true' && r.top >= column.top && r.bottom <= Math.min(column.bottom, outer.bottom) })
        const r = option?.getBoundingClientRect(); return r ? { text: option.textContent, x: r.left + r.width / 2, y: r.top + r.height / 2 } : null
      })
      if (!pick) throw new InstrumentError(`${which}:打開時沒有一個看得到、還沒選的時可以點`)
      await page.mouse.click(pick.x, pick.y)
      await page.waitForFunction((text) => document.querySelector('[data-radix-popper-content-wrapper] [role="listbox"] [aria-selected="true"]')?.textContent === text, pick.text, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${which}:點了 ${pick.text} 卻沒有選到`) })
      await settle('[data-radix-popper-content-wrapper] > *')
      const picked = await readPanel()
      await page.evaluate(() => { const v = document.querySelector('[data-radix-popper-content-wrapper] [data-radix-scroll-area-viewport]'); v.scrollTop = v.scrollHeight })
      const end = await readPanel()
      reachRows[which] = { ok: m.scrollable > TOL && m.scrollTop <= TOL && Math.abs(picked.scrollTop - m.scrollTop) <= TOL && m.grid.top >= m.outer.top && seen(m.confirm, m.panel) && end.columns.every((c) => seen(c, end.outer)), openedAt: m.scrollTop, afterPick: picked.scrollTop, scrollable: m.scrollable, columnsAtEnd: end.columns.map((c) => [Math.round(c.top), Math.round(c.bottom)]), outer: rect(end.outer) }
    }
    check('D-narrow-inside', 'contract', `手機寬度 ${NARROW.width}:帶時間的日期面板離視窗四邊 ≥ ${VIEWPORT_EDGE_GAP},月曆、每一欄時間、「確定」都沒有被切掉`, Object.values(insideRows).every((r) => r.ok), insideRows)
    check('D-narrow-reachable', 'contract', '手機寬度:打開先看到月曆,點一個時面板不跳,捲到底每一欄時間都看得到,「確定」一直在畫面裡', Object.values(reachRows).every((r) => r.ok), reachRows)
    const wide = await openPanel('single', { width: 1280, height: 720 })
    check('C-wide-side-by-side', 'control', '一般寬度:時間欄在月曆右邊、與月曆同高(不變)', wide.columns.every((c) => c.left >= wide.grid.right - TOL) && Math.abs(wide.columns[0].bottom - wide.outer.bottom) <= TOL, { grid: rect(wide.grid), columns: wide.columns.map(rect), outer: rect(wide.outer) })
  }

  // ── C:首選側放得下 → 照 Radix(右側、隔 8)──
  {
    await scene({ kind: 'fits' }, { width: 1280, height: 720 })
    await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Popover 沒有打開') })
    await settle('[data-probe="content"]')
    const m = await page.evaluate(() => ({ c: document.querySelector('[data-probe="content"]').getBoundingClientRect().toJSON(), a: document.querySelector('[data-anchor]').getBoundingClientRect().toJSON(), fallback: document.querySelector('[data-probe="content"]').getAttribute('data-side-fallback') }))
    const c = rect(m.c), a = rect(m.a)
    check('C-popover-fits', 'control', '首選側放得下 → 照 Radix:開在右側、左緣 = 錨點右緣 + 8,沒有 data-side-fallback', Math.abs(c.l - (a.r + GAP)) <= TOL && m.fallback == null, { content: c, anchor: a, fallback: m.fallback })
  }

  // ── S:左右側的浮層捲到一半,視窗改大小 → 留在原本讀到的地方(BL-1339)──
  for (const [id, width, left, title] of [
    ['S-scrolled-stays', 1280, 200, '右側放得下的浮層捲到一半、視窗變矮再變高 → 捲動位置不變,中途也沒捲過(修前彈回最上面)'],
    ['S-scrolled-stays-narrow', SMALL.width, 180, '左右都放不下、改開在上下側的浮層:同上,捲動位置不變(要用到不設上限時的高)'],
  ]) {
    await scene({ kind: 'scrolled', left }, { width, height: 420 })
    await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Popover 沒有打開') })
    await settle('[data-probe="content"]')
    const start = await page.evaluate(() => {
      const area = document.querySelector('[data-probe="content"] [data-slot="surface-body"]')
      area.scrollTop = 90
      area.style.scrollBehavior = 'smooth' // 產品寫了平滑捲動:放回去也不能變成一段動畫
      window.__moved = 0
      requestAnimationFrame(() => requestAnimationFrame(() => area.addEventListener('scroll', () => { window.__moved += 1 })))
      return area.scrollTop
    })
    if (start !== 90) throw new InstrumentError(`${id}:內文捲不到 90(${start})—— 情境沒造出來`)
    await settle('[data-probe="content"]')
    const at = []
    for (const height of [360, 460]) {
      await page.setViewportSize({ width, height })
      await settle('[data-probe="content"]')
      at.push(await page.evaluate(() => document.querySelector('[data-probe="content"] [data-slot="surface-body"]').scrollTop))
    }
    const m = await page.evaluate(() => ({ moved: window.__moved, fallback: document.querySelector('[data-probe="content"]').getAttribute('data-side-fallback') }))
    check(id, 'contract', title, at.every((top) => top === 90) && m.moved === 0, { at, ...m }) // 有沒有改開到上下側由別的列判
  }
  const openScrolled = async (props, height, width = SMALL.width) => {
    await scene({ kind: 'scrolled', left: 180, ...props }, { width, height })
    await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Popover 沒有打開') })
    await settle('[data-probe="content"]')
  }
  /** 改到哪一側、上緣、高 */
  const placedAt = () => page.evaluate(() => { const c = document.querySelector('[data-probe="content"]'), r = c.getBoundingClientRect(); return [c.getAttribute('data-side-fallback'), Math.round(r.top), Math.round(r.height)].join() })
  /** 裡面那一塊先捲到 top(不給 = 不捲),再開始記每一格真的畫出來的浮層上緣與高,存在 window.__painted(新的觀察在那一格排完版面、尺寸通知也跑完才由瀏覽器量;自己等畫完再去量,會量到中間插進來、還沒畫的改動);回傳現在的高 */
  const recordPainted = (top) => page.evaluate((to) => {
    const c = document.querySelector('[data-probe="content"]')
    if (to != null) document.querySelector('[data-area]').scrollTop = to
    window.__painted = []
    const note = (entries) => { if (c.isConnected) for (const { boundingClientRect: r } of entries) { const at = Math.round(r.top) + '+' + Math.round(r.height); if (window.__painted.at(-1) !== at) window.__painted.push(at) } }
    const drawn = new IntersectionObserver(note)
    // 先收下上一格量好、還沒送到的:機器慢時 unobserve 會連它一起丟掉,只錯一格的就看不到
    const next = () => { note(drawn.takeRecords()); drawn.unobserve(c); if (!c.isConnected) return; drawn.observe(c); requestAnimationFrame(next) }
    requestAnimationFrame(next)
    return c.offsetHeight
  }, top)
  /** 數浮層換了幾次擺法(寫進 DOM 的次數:同一格裡來回翻、畫出來只看到一種也算;機器忙、少畫幾格也不會少數)。在視窗改大小之前開始數 */
  const countTurns = () => page.evaluate(() => {
    const c = document.querySelector('[data-probe="content"]')
    window.__turns = []
    window.__stillFrames = 0
    const wrap = c.parentElement, side = () => wrap.style.transform + '/' + c.getAttribute('data-side-fallback')
    new MutationObserver((records) => { for (const r of records) window.__turns.push((r.oldValue ?? '').match(/transform: ([^;]*)/)?.[1] ?? r.attributeName); window.__stillFrames = 0 }).observe(wrap, { attributes: true, attributeOldValue: true, attributeFilter: ['style'] })
    let last = side()
    const next = () => { if (!c.isConnected) return; const at = side(); window.__stillFrames = at === last ? window.__stillFrames + 1 : 0; last = at; requestAnimationFrame(next) }
    requestAnimationFrame(next)
  })
  /** 視窗真的變成 height 之後,換超過 `most` 次(已經可以判了),或連續 30 格都沒再換(數格數,不數毫秒)才算完;都等不到 = 量具失效 */
  const turnsSettled = async (most, height) => {
    await page.waitForFunction((h) => innerHeight === h && ((window.__stillFrames = 0), true), height, { timeout: WAIT_CAP_MS })
    await page.waitForFunction((n) => window.__turns.length > n || window.__stillFrames >= 30, most, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('浮層的擺法一直沒有定下來,換的次數也沒有超過要判的') })
    return page.evaluate(() => window.__turns.slice())
  }
  // ── S:內容怎麼寫、捲到哪裡,都停在跟重新打開一樣的地方(BL-1361)──
  {
    const off = []
    for (const shape of await page.evaluate(() => window.__shapes)) {
      await openScrolled({ shape }, 300)
      const fresh = await placedAt()
      for (const top of [0, 40, 1e6]) {
        await openScrolled({ shape }, 420)
        const from = await page.evaluate((to) => { const area = document.querySelector('[data-probe="content"] :is([data-area], [data-radix-scroll-area-viewport])'); if (!area) return null; area.scrollTop = to; if (to && !area.scrollTop) area.scrollTop = -to; return Math.abs(area.scrollTop) }, top)
        if (shape !== '沒有捲動區' && top && !from) throw new InstrumentError(`S-shapes-like-fresh:「${shape}」捲不動 —— 情境沒造出來`)
        await page.setViewportSize({ width: SMALL.width, height: 300 })
        await untilSettled(page, '視窗變矮') // 量「停在哪」:延後重判的計時器還在排隊時不算停(只等幾格沒動的話,機器慢時會搶在它前面讀)
        const end = await placedAt()
        if (end !== fresh) off.push({ shape, from, end, fresh })
      }
    }
    check('S-shapes-like-fresh', 'contract', '左右都放不下的浮層,八種內容各沒捲 / 捲到中間 / 捲到底,視窗變矮 → 停在跟重新打開一樣的地方', !off.length, off)

    // 浮層蓋住錨點、剛好貼到視窗邊的時候,內容自己變長:不經 React(浮層沒有重繪),直接在捲動區裡加一塊
    const grown = []
    for (const props of [{ lines: 6 }, { lines: 6, own: 220 }, { lines: 6, eats: true }]) { // 第三種:裡面那一塊自己吃可用高
      await openScrolled(props, 420)
      const before = await placedAt()
      await recordPainted()
      await page.evaluate(() => { const more = document.createElement('div'); more.style.height = '120px'; (document.querySelector('[data-area]') ?? document.querySelector('[data-probe="content"] [data-slot="surface-body"]')).append(more) })
      await settle('[data-probe="content"]')
      const end = await placedAt(), painted = await page.evaluate(() => window.__painted.slice())
      await openScrolled({ ...props, more: 120 }, 420)
      grown.push({ ...props, before, painted, end, fresh: await placedAt() })
    }
    if (grown.some((m) => m.before === m.fresh)) throw new InstrumentError(`S-content-grows:變長前後擺在同一個地方(${JSON.stringify(grown)})—— 情境沒造出來`)
    check('S-content-grows', 'contract', '左右都放不下、蓋住錨點的浮層,裡面的內容自己變長(浮層沒有重繪)→ 停在跟重新打開一樣的地方,中途沒有一格超出視窗', grown.every((m) => m.end === m.fresh && m.painted.every((at) => { const [top, height] = at.split('+').map(Number); return top >= 0 && top + height <= 420 })), grown)

    // 交回 Radix 擺:上限也要交回
    const back = []
    for (const [how, change] of [['視窗變寬、右側放得下', () => page.setViewportSize({ width: 1280, height: 640 })], ['使用端把 side 改成下方', () => page.evaluate(() => window.__scene({ kind: 'scrolled', left: 180, side: 'bottom' }))]]) {
      await openScrolled({}, 640)
      await change()
      await settle('[data-probe="content"]')
      await page.setViewportSize({ width: page.viewportSize().width, height: 400 })
      await settle('[data-probe="content"]')
      back.push(await page.evaluate((x) => { const c = document.querySelector('[data-probe="content"]'), r = c.getBoundingClientRect(); return { how: x, fallback: c.getAttribute('data-side-fallback'), top: Math.round(r.top), bottom: Math.round(r.bottom) } }, how))
    }
    if (back.some((m) => m.fallback)) throw new InstrumentError(`S-back-to-radix:還是 DS 在擺(${JSON.stringify(back)})—— 情境沒造出來`)
    check('S-back-to-radix', 'contract', '左右都放不下之後改成交給 Radix 擺 → 上限也交回:視窗再變矮,整塊照樣在視窗內、離邊 8', back.every((m) => m.top >= VIEWPORT_EDGE_GAP - TOL && m.bottom <= 400 - VIEWPORT_EDGE_GAP + TOL), back)

    // 下方空間剛好等於浮層的高:差一格就會在兩側之間一直重判(整頁卡死)
    await scene({ kind: 'scrolled', left: 180, shape: '寫死高的清單' }, { width: SMALL.width, height: 640 })
    await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Popover 沒有打開') })
    await settle('[data-probe="content"]')
    const own = await page.evaluate(() => { document.querySelector('[data-area]').scrollTop = 1e6; return document.querySelector('[data-probe="content"]').offsetHeight })
    await page.setViewportSize({ width: SMALL.width, height: 200 + 32 + GAP + own + VIEWPORT_EDGE_GAP })
    const stays = await page.waitForFunction(() => new Promise((done) => {
      const read = () => { const c = document.querySelector('[data-probe="content"]'), r = c.getBoundingClientRect(); return [c.getAttribute('data-side-fallback'), Math.round(r.top), Math.round(r.height)].join() }
      const seen = []
      const step = () => { seen.push(read()); if (seen.length < 20) requestAnimationFrame(step); else done([...new Set(seen.slice(5))]) }
      requestAnimationFrame(step)
    }), null, { timeout: 5000 }).then((h) => h.jsonValue(), () => { throw new InstrumentError('S-exact-fit:頁面沒有回應(兩側之間一直重判?)') })
    check('S-exact-fit', 'contract', '下方空間剛好等於浮層的高 → 停在下方、照正常的 8px 間距,不來回換', stays.length === 1 && stays[0] === `bottom,${200 + 32 + GAP},${own}`, { own, stays })
  }
  // ── S:視窗變高 → 一次換到該在的地方,不一點一點爬、不一直重判(BL-1361)。裡面自己吃可用高時,量到的高若跟著擺在哪裡變,兩者互相追,快的時候整頁卡死 ──
  {
    const brief = (painted) => (painted.length > 8 ? [...painted.slice(0, 6), `…共 ${painted.length} 種`] : painted)
    const off = []
    for (const [shape, from, to, top] of [['裡面自己吃可用高', 560, 700, 0], ['內文裡有一小塊捲到底', 440, 760, 1e6]]) {
      await scene({ kind: 'scrolled', left: 180, shape }, { width: SMALL.width, height: from })
      await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Popover 沒有打開') })
      await settle('[data-probe="content"]')
      const before = await recordPainted(top)
      if (before !== from - 2 * VIEWPORT_EDGE_GAP) throw new InstrumentError(`S-one-jump:「${shape}」沒有被壓到(${before})—— 情境沒造出來`)
      await page.setViewportSize({ width: SMALL.width, height: to })
      await page.waitForTimeout(400) // 固定等待:被驗的就是「這段時間裡畫了幾種」;等到靜止才讀,一直爬的那一種永遠等不到
      const m = await page.evaluate(() => { const c = document.querySelector('[data-probe="content"]'), was = c.style.maxHeight, painted = window.__painted.slice(); c.style.maxHeight = 'none'; c.style.setProperty('--radix-popper-available-height', '1e6px'); const real = c.offsetHeight; c.style.maxHeight = was; c.style.removeProperty('--radix-popper-available-height'); return { painted, real, height: c.offsetHeight } })
      if (m.painted.length > 3 || m.height !== Math.min(m.real, to - 2 * VIEWPORT_EDGE_GAP)) off.push({ shape, ...m, painted: brief(m.painted) })
    }
    check('S-one-jump', 'contract', '左右都放不下的浮層,視窗變高 → 一次換到該在的地方、用上多出來的高,不一點一點爬', !off.length, off)

    // 裡面拿可用高的一半:捲到底時只能放寬 1px,它只長 0.5px —— 看「有沒有長高」會誤以為量到了
    const MOST_TURNS = 5, seen = []
    for (const [own, from, to] of [[undefined, 402, 401], [220, 401, 355]]) { // 第一種只縮 1px:縮多了捲動區就不算捲到底,放寬的量不只 1px
      const open = async (height) => {
        await scene({ kind: 'scrolled', left: 180, top: 39, own, shape: '內文裡的一塊拿可用高的一半' }, { width: SMALL.width, height })
        await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Popover 沒有打開') })
        await settle('[data-probe="content"]')
      }
      const now = () => page.evaluate(() => { const r = document.querySelector('[data-probe="content"]').getBoundingClientRect(); return Math.round(r.top) + '+' + Math.round(r.height) })
      await open(from)
      await recordPainted(1e6)
      await countTurns()
      await page.setViewportSize({ width: SMALL.width, height: to })
      const turns = await turnsSettled(MOST_TURNS, to)
      const painted = await page.evaluate(() => window.__painted.slice()), end = await now()
      await open(to)
      seen.push({ own, turns: turns.length, wrote: turns.slice(0, 6), painted: painted.length, first: painted.slice(0, 6), end, fresh: await now() })
    }
    check('S-inner-half', 'contract', '左右都放不下的浮層,裡面那一塊拿可用高的一半當上限(使用端沒給、有給 maxHeight 各一)、捲到底時視窗變矮 → 一次到位,跟重新打開一樣', seen.every((m) => m.turns <= MOST_TURNS && m.painted <= 3 && m.end === m.fresh), seen)
  }
  // ── S:使用端自己給 maxHeight → 照那個高判:內文再長、捲到哪都一樣,下方放得下就在下方、間距 8 ──
  {
    const seen = []
    await scene({ kind: 'scrolled', left: 180, own: 120 }, { width: SMALL.width, height: 640 })
    await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Popover 沒有打開') })
    for (const [top, height] of [[0, 640], [40, 620], [1e6, 600]]) {
      const from = await page.evaluate((t) => { const area = document.querySelector('[data-probe="content"] [data-slot="surface-body"]'); area.scrollTop = t; return area.scrollTop }, top)
      if (top && !from) throw new InstrumentError('S-own-max-height:內文捲不動 —— 情境沒造出來')
      await page.setViewportSize({ width: SMALL.width, height })
      await untilSettled(page, '捲過、再改視窗高') // 同上:延後重判的計時器還在排隊時不算停
      seen.push(await page.evaluate(() => { const c = document.querySelector('[data-probe="content"]'), r = c.getBoundingClientRect(); return [c.getAttribute('data-side-fallback'), Math.round(r.top), Math.round(r.height)].join() }))
    }
    check('S-own-max-height', 'contract', '左右都放不下、使用端給了 maxHeight 的浮層:下方放得下那個高 → 開在下方、間距 8,內文多長、捲到哪都一樣', seen.every((x) => x === `bottom,${200 + 32 + GAP},120`), seen)
  }
  // ── S:平滑捲到一半視窗變矮 → 照樣捲到底;清單正在捲的時候放寬上限 → 照現在的高改判(BL-1361)──
  {
    const goal = 600
    for (const [id, title, contents] of [
      ['S-smooth-continues', '左右都放不下的浮層平滑捲到一半、視窗變矮 → 照樣捲到要去的地方', [{}]],
      ['S-smooth-inner', '同上,捲的那一塊自己拿可用高當上限(使用端沒給、有給 maxHeight 各一)→ 照樣捲到要去的地方', [{ shape: '內文裡的一塊自己吃可用高' }, { shape: '內文裡的一塊自己吃可用高', own: 160 }]],
    ]) {
      const seen = []
      for (const content of contents) {
        const at = `[data-probe="content"] ${content.shape ? '[data-area]' : '[data-slot="surface-body"]'}`, area = page.locator(at)
        // 瀏覽器的平滑捲約半秒就播完、停不住:機器頓一下,視窗變矮時已經捲完,要驗的情境不存在。整個關掉重開、再造到成立為止;判定只判成立的那一次,紅了不重來
        let startedAt, resizedAt
        for (const until = Date.now() + WAIT_CAP_MS; ;) {
          await scene({ kind: 'scrolled', left: 180, ...content }, { width: SMALL.width, height: 420 })
          await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Popover 沒有打開') })
          await settle('[data-probe="content"]')
          startedAt = await area.evaluate((el, top) => new Promise((moving) => {
            el.addEventListener('scroll', () => moving(el.scrollTop), { once: true })
            el.scrollTo({ top, behavior: 'smooth' })
          }), goal)
          await page.setViewportSize({ width: SMALL.width, height: 380 })
          resizedAt = await area.evaluate((el) => el.scrollTop)
          // 變矮之後讀到 0 = 位置被夾掉了,那正是要抓的;「真的在捲」看變矮之前
          if (startedAt > 0 && resizedAt < goal) break
          if (Date.now() > until) throw new InstrumentError(`${id}:視窗變矮時不在捲動途中(${startedAt} → ${resizedAt})—— 情境沒造出來`)
        }
        await page.waitForFunction(([selector, top]) => document.querySelector(selector).scrollTop === top, [at, goal], { timeout: 3000 }).catch(() => {})
        seen.push({ ...content, startedAt, resizedAt, end: await area.evaluate((el) => el.scrollTop) })
      }
      check(id, 'contract', title, seen.every((m) => m.end === goal), { goal, seen })
    }

    await scene({ kind: 'scrolled', left: 180, cap: 60 }, { width: SMALL.width, height: 420 })
    await page.waitForSelector('[data-list]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Popover 沒有打開') })
    const seen = []
    for (const [cap, side] of [[60, 'bottom'], [180, 'top'], [60, 'top']]) {
      await page.evaluate(([x, top]) => { document.querySelector('[data-list]').scrollTop = top; window.__scene(x) }, [{ kind: 'scrolled', left: 180, cap }, 30 + seen.length])
      await page.waitForFunction((want) => document.querySelector('[data-probe="content"]').getAttribute('data-side-fallback') === want, side, { timeout: 3000 }).catch(() => {})
      await settle('[data-probe="content"]') // 停在同一側也要等這一步畫完
      seen.push(await page.evaluate(() => { const c = document.querySelector('[data-probe="content"]'); return { side: c.getAttribute('data-side-fallback'), height: c.offsetHeight, scrolled: document.querySelector('[data-list]').scrollTop } }))
    }
    if (!seen.every((m) => m.scrolled > 0) || !(seen[2].height < seen[1].height)) throw new InstrumentError(`S-inner-cap-changes:清單沒有捲過、或上限沒有收回去(${JSON.stringify(seen)})—— 情境沒造出來`)
    check('S-inner-cap-changes', 'contract', '左右都放不下的浮層,裡面的清單捲著的時候放寬上限 → 改開到上方,收回去 → 停在上方', seen.map((m) => m.side).join() === 'bottom,top,top', seen)

    // 上一步停在上方,接著量會一開始就成立:重新打開,從下方開始
    await scene({ kind: 'scrolled', left: 180, cap: 60 }, { width: SMALL.width, height: 420 })
    await page.waitForSelector('[data-list]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Popover 沒有打開') })
    await settle('[data-probe="content"]')
    const startsAt = await page.evaluate(() => document.querySelector('[data-probe="content"]').getAttribute('data-side-fallback'))
    // 頁面的時鐘定在開始捲的那一刻 = 機器卡多久都不算「捲動停了」(中途卡超過 0.1 秒,judge-waits-for-scroll 會趁空判掉,這一格就不紅);清單真的捲了才放寬上限
    await page.evaluate(() => {
      const list = document.querySelector('[data-list]'), at = Date.now()
      window.__clock = Date.now
      Date.now = () => at
      window.__steps = window.__scrolls = 0
      list.addEventListener('scroll', () => { window.__scrolls++ })
      const step = () => { if (!list.isConnected) return; list.scrollTop = 30 + (window.__steps++ % 2) * 5; requestAnimationFrame(step) }
      step()
    })
    await page.waitForFunction(() => window.__scrolls > 0, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('S-endless-scroll:清單沒有捲起來 —— 情境沒造出來') })
    await page.evaluate((x) => window.__scene(x), { kind: 'scrolled', left: 180, cap: 180 })
    const judged = await page.waitForFunction(() => document.querySelector('[data-probe="content"]').getAttribute('data-side-fallback') === 'top', null, { timeout: 3000 }).then(() => true, () => false)
    const steps = await page.evaluate(() => new Promise((res) => { Date.now = window.__clock; const from = window.__steps; requestAnimationFrame(() => requestAnimationFrame(() => res([from, window.__steps]))) }))
    if (steps[1] <= steps[0]) throw new InstrumentError(`S-endless-scroll:清單沒有一直在捲(${steps})—— 情境沒造出來`)
    check('S-endless-scroll', 'contract', '左右都放不下的浮層,清單一直捲不停的時候放寬上限 → 照樣從下方改開到上方', startsAt === 'bottom' && judged, { startsAt, judged, steps })

    // 剛捲完就關掉,在比較上面的地方打開(下方空間較大):重新掛上的那一份,第一格就要開在下方。時鐘同上一格,定在捲動那一刻
    await scene({ kind: 'scrolled', left: 180 }, { width: SMALL.width, height: 420 })
    await page.waitForSelector('[data-probe="content"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Popover 沒有打開') })
    await settle('[data-probe="content"]')
    const reopened = await page.evaluate(async (x) => {
      const frame = () => new Promise(requestAnimationFrame), content = () => document.querySelector('[data-probe="content"]')
      const old = content()
      old.querySelector('[data-slot="surface-body"]').scrollTop = 90
      const clock = Date.now, at = clock(), was = old.getAttribute('data-side-fallback')
      Date.now = () => at
      try {
        await frame(); await frame()
        window.__scene({ ...x, closed: true })
        while (content()) await frame()
        window.__scene({ ...x, top: 100 })
        while (!content()) await frame()
        // 等這一格真的畫出來才讀:掛上之後的第一個 rAF 還沒跑尺寸通知,讀到的是沒畫過的半成品,而且看掛上的早晚會不同
        await new Promise((drawn) => { const o = new IntersectionObserver(() => { o.disconnect(); drawn() }); o.observe(content()) })
        return { fresh: content() !== old, was, side: content().getAttribute('data-side-fallback') }
      } finally { Date.now = clock }
    }, { kind: 'scrolled', left: 180 })
    if (!reopened.fresh) throw new InstrumentError('S-reopen-after-scroll:打開的還是同一份 —— 情境沒造出來')
    check('S-reopen-after-scroll', 'contract', '左右都放不下的浮層,剛捲完就關掉、馬上在別處打開 → 第一格就開在那裡放得下的那一側', reopened.was === 'top' && reopened.side === 'bottom', reopened)
  }
  // ── L:打開後不換邊,每一種上下開的浮層(BL-1450)──
  {
    const TALL = 640, other = { top: 'bottom', bottom: 'top' }
    /** 最後打開的那一個浮層在錨點的哪一側(看畫面上的位置,不看屬性)、上緣與高 */
    const besideAnchor = () => page.evaluate(() => {
      const c = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > *')].at(-1), a = document.querySelector('[data-anchor]')?.getBoundingClientRect()
      if (!c || !a) return null
      const r = c.getBoundingClientRect()
      return { side: r.bottom <= a.top + 1 ? 'top' : r.top >= a.bottom - 1 ? 'bottom' : 'over', top: Math.round(r.top), height: Math.round(r.height) }
    })
    const PANEL = '[data-probe="content"]'
    const show = async (s) => { await page.evaluate((x) => window.__scene(x), { kind: 'vertical', ...s }); await settle(PANEL); return besideAnchor() }
    const openVertical = async (s, height = TALL) => {
      await scene({ kind: 'vertical', ...s }, { width: SMALL.width, height })
      if (s.family === 'context') await page.click('[data-anchor]', { button: 'right' })
      await page.waitForFunction(() => { const c = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > *')].at(-1); c?.setAttribute('data-probe', 'content'); return c && document.querySelector('[data-anchor]') }, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${s.family} 沒有打開`) })
      await settle(PANEL)
      return besideAnchor()
    }
    // 觸發點上緣:首選側剩 192、另一側剩 384;左右側的子選單錨點是選單裡那一列,也落在這裡
    const topFor = (prefer) => (prefer === 'bottom' ? TALL - VIEWPORT_EDGE_GAP - 192 - GAP - 32 : VIEWPORT_EDGE_GAP + 192 + GAP)
    // 一趟走完:少 → 多 → 少 → 多,四個停下來的畫面給兩列用
    const walks = []
    for (const [family, prefer] of Object.entries(VERTICAL)) {
      const s = { family, top: topFor(prefer) }, small = await openVertical({ ...s, big: false })
      const anchorTop = await page.evaluate(() => document.querySelector('[data-anchor]').getBoundingClientRect().top)
      await recordPainted()
      const grown = await show({ ...s, big: true }), less = await show({ ...s, big: false }), again = await show({ ...s, big: true })
      const painted = (await page.evaluate(() => window.__painted.slice())).map((at) => at.split('+').map(Number))
      // 內容變少之後把觸發點往另一側推:先推到兩側都放得下現在的內容(那一側剩 194),再推到那一側少 20
      const pushed = (by) => ({ ...s, big: false, top: s.top + (prefer === 'bottom' ? -by : by) })
      await show(pushed(0))
      const held = await show(pushed(190)), out = await show(pushed(384 - less.height + 20))
      if (!(less.height < grown.height)) throw new InstrumentError(`L-grow-once:${family} 的內容沒有變多變少(${JSON.stringify({ small, grown, less })})—— 情境沒造出來`)
      walks.push({
        family, small, grown, less, again, painted,
        turned: small.side === prefer && grown.side === other[prefer] && painted.every(([top, height]) => top >= VIEWPORT_EDGE_GAP - TOL && top + height <= TALL - VIEWPORT_EDGE_GAP + TOL) && painted.map(([top]) => top < anchorTop).filter((above, i, all) => i && above !== all[i - 1]).length <= 1,
        held: held.side === grown.side && out.side === prefer, moved: { held, out },
        stayed: less.side === grown.side && again.side === grown.side && again.top === grown.top && again.height === grown.height,
      })
    }
    check('L-grow-once', 'contract', `每一種上下開的浮層(${walks.length} 種):內容少時開在首選側,變多放不下 → 換到放得下的那一側;之後再變少、再變多,每一格都在視窗內、總共只換一次`, walks.every((m) => m.turned), walks.filter((m) => !m.turned))
    // 四側都放不下(上下各剩 118、左右各剩 144、浮層寬 300)→ 蓋著錨點;內容變少後上下都放得下,也不換過去
    const COVER = { family: 'popover-side', top: 134 }, covering = [await openVertical({ ...COVER, big: true }, 300), await show({ ...COVER, big: false }), await show({ ...COVER, big: true })].map((m) => m.side)
    if (covering[0] !== 'over') throw new InstrumentError(`L-shrink-stays:沒有蓋著錨點(${covering})—— 情境沒造出來`)
    check('L-shrink-stays', 'contract', `每一種上下開的浮層(${walks.length} 種,加四側都放不下、蓋著錨點的):內容變少 → 停在原來那一側,變回來 → 位置與高跟變少之前一樣`, walks.every((m) => m.stayed) && covering.every((x) => x === 'over'), { off: walks.filter((m) => !m.stayed), covering })
    check('L-shrunk-holds', 'contract', `每一種上下開的浮層(${walks.length} 種):內容變少之後觸發點被推走 → 現在這一側還放得下就不換,放不下才換回首選側`, walks.every((m) => m.held), walks.filter((m) => !m.held))

    // 內容沒變:位置變了照樣重判
    const LOW = { family: 'popover', big: true, top: topFor('bottom') }, seen = [await openVertical(LOW)]
    seen.push(await show({ ...LOW, top: 60 }), await show(LOW))
    await page.setViewportSize({ width: SMALL.width, height: 900 })
    await settle(PANEL)
    seen.push(await besideAnchor())
    check('L-moved-rejudges', 'contract', '內容沒變:觸發點往上推 → 開到下方,推回來 → 開到上方,視窗變高 → 開到下方', seen.map((m) => m.side).join() === 'top,bottom,top,bottom', seen)

    // 重新打開 = 重新判
    const reopened = [], node = () => page.evaluate(() => document.querySelector('[data-probe="content"]')?.isConnected ?? false)
    await openVertical(LOW)
    await page.evaluate((x) => window.__scene(x), { kind: 'vertical', ...LOW, closed: true })
    await page.waitForFunction(() => !document.querySelector('[data-radix-popper-content-wrapper]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('L-reopen-rejudges:Popover 沒有關掉') })
    reopened.push({ how: '關掉再打開', at: await openVertical({ ...LOW, big: false }) })
    await page.emulateMedia({ reducedMotion: 'no-preference' }) // 要有收合動畫才停得到一半
    try {
      await openVertical(LOW)
      const exit = await holdExit(page, CLOSING)
      await page.evaluate((x) => new Promise((done) => { window.__scene({ ...x, closed: true }); requestAnimationFrame(() => requestAnimationFrame(done)) }), { kind: 'vertical', ...LOW, big: false })
      if (!(await page.evaluate(() => document.querySelector('[data-probe="content"]')?.dataset.state === 'closed'))) throw new InstrumentError('L-reopen-rejudges:沒有停在收到一半 —— 情境沒造出來')
      const at = await show({ ...LOW, big: false })
      await exit.go()
      if (!(await node())) throw new InstrumentError('L-reopen-rejudges:收到一半又打開,換了一個節點 —— 情境沒造出來')
      reopened.push({ how: '收到一半又打開', at })
    } finally { await page.emulateMedia({ reducedMotion: 'reduce' }) }
    check('L-reopen-rejudges', 'contract', '內容多時開在上方 → 關掉再打開、收到一半又打開,內容少了 → 開在下方', reopened.every((m) => m.at.side === 'bottom'), reopened)

    // 第一次提交比停下來高的清單:停下來放得下首選側,就開在首選側
    const probe = await openVertical({ family: 'plain', top: 60, count: 8 }), room = TALL - VIEWPORT_EDGE_GAP - GAP - 32 - probe.height
    const tight = await openVertical({ family: 'plain', top: room - 1, count: 8 }), over = await openVertical({ family: 'plain', top: room + 40, count: 8 })
    check('L-first-commit', 'contract', '單選清單下方剛好放得下(停下來之後的高)→ 開在下方;差 40 放不下 → 開在上方', tight.side === 'bottom' && over.side === 'top', { probe, room, tight, over })

    // 手機鍵盤打開:看得到的只剩上面一塊(版面視窗不變)
    const KEYBOARD = { family: 'popover', top: 200 }, SEEN = 340
    await page.evaluate((height) => Object.defineProperty(window, 'visualViewport', { configurable: true, value: Object.assign(new EventTarget(), { height, width: innerWidth, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 }) }), SEEN)
    try {
      const opened = await openVertical({ ...KEYBOARD, tall: 120 }), less = await show({ ...KEYBOARD, tall: 16 })
      const below = SEEN - VIEWPORT_EDGE_GAP - GAP - (KEYBOARD.top + 32)
      if (!(opened.height > below && less.height < below)) throw new InstrumentError(`L-visible-area:高不在要量的範圍(${JSON.stringify({ opened, less, below })})—— 情境沒造出來`)
      check('L-visible-area', 'contract', '手機鍵盤打開:鍵盤以上的下方放不下 → 開在上方;內容變少 → 停在上方', opened.side === 'top' && less.side === 'top', { opened, less, below })
    } finally { await page.evaluate(() => { delete window.visualViewport }) }

    // 上下都放不下、裡面捲到底
    const LONG = { family: 'popover', tall: 500, top: 440 } // 全部攤開的高介於「那一側的可用高」與「視窗高」之間:放寬上限的那一刻不用捲,捲動位置會歸零
    await openVertical(LONG)
    const inner = () => page.evaluate((toEnd) => { const area = [...document.querySelectorAll('[data-probe="content"] *')].find((el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight); if (!area) return null; if (toEnd) area.scrollTop = area.scrollHeight; return area.scrollTop }, true)
    const end = await inner()
    await show({ ...LONG, top: 436 })
    const kept = await page.evaluate(() => [...document.querySelectorAll('[data-probe="content"] *')].find((el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight)?.scrollTop ?? null)
    check('L-inner-scroll-kept', 'contract', '上下都放不下、裡面捲到底,觸發點移 4px → 裡面的捲動位置不變', end > 0 && kept !== null && Math.abs(kept - end) <= TOL, { end, kept })
  }
  // ── L:選項清單 —— 選項晚到、打字、刪光(BL-1450)──
  {
    const LIST = '[data-radix-popper-content-wrapper] > *'
    const listAt = () => page.evaluate((sel) => {
      /** 反白的那一項整列看得到嗎、清單捲了多少 */
      const activeAt = (el) => { const row = el.querySelector('[cmdk-item][data-selected="true"]'), port = row?.closest('[data-radix-scroll-area-viewport]'); if (!port) return { active: null }; const r = row.getBoundingClientRect(), v = port.getBoundingClientRect(); return { active: r.top >= v.top - 0.5 && r.bottom <= v.bottom + 0.5, scrolled: Math.round(port.scrollTop), on: row.textContent.trim() } }
      const c = document.querySelector(sel), box = c.getBoundingClientRect(), typed = document.activeElement; return { side: c.dataset.side, top: Math.round(box.top), height: Math.round(box.height), shown: [...c.querySelectorAll('[role="option"]')].filter((o) => { const r = o.getBoundingClientRect(); return r.height > 0 && r.top >= box.top && r.bottom <= box.bottom }).length, typed: typed?.tagName === 'INPUT' ? typed.value : null, ...activeAt(c) } }, LIST)
    const openList = async (which, at, ready, more) => {
      await scene({ kind: 'list', which, top: at.top, ready, ...more }, { width: 900, height: at.height })
      await page.waitForSelector(LIST, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${which} 的清單沒有打開`) })
      await untilSettled(page, `打開 ${which}`) // 不用 settle:「載入中」那一列的轉圈不會停
      return listAt()
    }
    const same = (a, b) => a.side === b.side && a.top === b.top && a.height === b.height
    /** 先到、晚到各開一次;晚到那次把畫出來的每一格記下來 */
    const both = async (which, at) => {
      const early = await openList(which, at, true), loading = await openList(which, at, false)
      await page.evaluate((sel) => document.querySelector(sel).setAttribute('data-probe', 'content'), LIST)
      await recordPainted()
      await page.evaluate((x) => window.__scene(x), { kind: 'list', which, top: at.top, ready: true })
      await untilSettled(page, `${which} 的選項到了`)
      return { which, at, early, loading, late: await listAt(), painted: await page.evaluate(() => window.__painted.slice()) }
    }
    const inside = (m) => m.painted.every((at) => { const [top, height] = at.split('+').map(Number); return top >= 0 && top + height <= m.at.height })
    const LOW = { top: 440, height: 640 }, TIGHT = { top: 190, height: 360 } // TIGHT:上下都放不下,上面空間較大
    const late = [], typed = [], fits = []
    for (const [which, at] of [...LISTS.map((which) => [which, LOW]), ['Select', TIGHT]]) late.push(await both(which, at))
    if (late.some((m) => m.loading.side !== 'bottom')) throw new InstrumentError(`L-late-options:載入中那一列不是開在下面(${JSON.stringify(late)})—— 情境沒造出來`)
    check('L-late-options', 'contract', '選項清單在下半部、選項晚到 → 停在跟選項先到一樣的那一側、一樣高,中途沒有一格超出視窗', late.every((m) => m.early.side === 'top' && same(m.early, m.late) && inside(m)), late)
    for (const which of LISTS) {
      const before = await openList(which, LOW, true), steps = []
      for (const keys of [['1', '9'], ['Backspace', 'Backspace']]) { for (const key of keys) await page.keyboard.press(key); await untilSettled(page, `按 ${keys}`); steps.push(await listAt()) }
      typed.push({ which, before, steps })
    }
    if (typed.some((m) => m.steps[0].typed !== '19' || m.steps[0].height > 120)) throw new InstrumentError(`L-typing-stays:沒有篩到剩一筆(${JSON.stringify(typed)})—— 情境沒造出來`)
    if (typed.some((m) => m.before.shown < 5)) throw new InstrumentError(`L-cleared-shows-all:剛打開就露不出幾個(${JSON.stringify(typed)})—— 情境沒造出來`)
    check('L-typing-stays', 'contract', '選項清單開在上面,打字篩到剩一筆、再刪光 → 每一步都在上面,焦點還在輸入框', typed.every((m) => m.steps.every((at) => at.side === 'top') && m.steps[1].typed === ''), typed)
    check('L-cleared-shows-all', 'contract', '選項清單開在上面,打字篩到剩一筆、再把字刪光 → 露出來的選項不比剛打開時少、清單一樣高', typed.every((m) => m.steps[1].shown >= m.before.shown && m.steps[1].height === m.before.height), typed.map((m) => ({ which: m.which, 剛打開: m.before, 刪光字: m.steps[1] })))
    check('L-cleared-from-top', 'contract', '選項清單打字篩到剩一筆、再把字刪光 → 清單在最上面,反白的那一項整列看得到', typed.every((m) => m.steps[1].active === true && m.steps[1].scrolled === 0), typed.map((m) => ({ which: m.which, 刪光字: m.steps[1] })))
    const last = await openList('Select-last', LOW, true)
    if (!(last.scrolled > 100)) throw new InstrumentError(`L-typed-from-top:打開時沒有捲到已選的最後一項(${JSON.stringify(last)})—— 情境沒造出來`)
    await page.keyboard.press('1')
    await untilSettled(page, '打 1')
    const typedLast = await listAt()
    if (typedLast.typed !== '1') throw new InstrumentError(`L-typed-from-top:字沒有打進去(${JSON.stringify(typedLast)})`)
    check('L-typed-from-top', 'contract', '清單捲在已選的最後一項,在欄位裡打字 → 清單回到最上面,反白的那一項整列看得到', typedLast.active === true && typedLast.scrolled === 0, { 剛打開: last, 打字後: typedLast })
    await openList('Select-virtual', LOW, true)
    await page.keyboard.press('0'); await untilSettled(page, '打 0')
    await page.keyboard.press('Backspace'); await untilSettled(page, '刪掉') // 打過字、又是全部 200 筆:「打字之後」與「使用者動手了」要分得出來
    const rows = await page.locator('[cmdk-list]').boundingBox(), wheeled = []
    await page.mouse.move(rows.x + 40, rows.y + 60)
    for (const by of [1500, 700, -900]) {
      const from = (await listAt()).scrolled ?? 0
      await page.mouse.wheel(0, by)
      await untilSettled(page, `滾輪 ${by}`)
      await page.mouse.move(rows.x + 40 + (by > 0 ? 4 : 0), rows.y + 64) // 滑鼠動一下:反白換到指標底下那一列
      await untilSettled(page, `滾輪 ${by} 之後動滑鼠`)
      wheeled.push({ by, moved: (await listAt()).scrolled - from })
    }
    await page.mouse.move(1, 1)
    check('L-wheel-stays', 'contract', '只畫看得到的列的清單(200 筆),打過字之後滾輪捲開再移滑鼠 → 停在滾輪捲到的地方,清單不自己跳走', wheeled.every((w) => w.moved === w.by), wheeled)
    // 挑一項、關鍵字自動清空:反白沒有換,選項全部回來。再捲到最底,多一批選項:反白的那一項是使用者自己捲走的
    const PLACES = [{ top: 40, height: 640 }, LOW], picks = [], away = []
    for (const at of PLACES) {
      await openList('多選', at, true)
      for (const key of ['1', '9']) await page.keyboard.press(key)
      await untilSettled(page, '打 19'); const typedAt = await listAt()
      await page.keyboard.press('Enter'); await untilSettled(page, '挑一項'); picks.push({ at, typedAt, ...(await listAt()) })
      const scrollEnd = await page.evaluate((sel) => { const port = document.querySelector(sel).querySelector('[data-radix-scroll-area-viewport]'); port.scrollTop = 0; return port.scrollHeight - port.clientHeight }, LIST)
      await untilSettled(page, '捲走'); const before = await listAt()
      await page.evaluate((x) => window.__scene(x), { kind: 'list', which: '多選', top: at.top, ready: true, more: true }); await untilSettled(page, '多一批選項')
      away.push({ at, scrollEnd, before, after: await listAt() })
    }
    for (const at of PLACES) { // 遠端:伺服器只回一筆,挑完之後那一筆還在,選項晚一步才全部回來
      await openList('多選', at, true, { remote: 'found' })
      for (const key of ['1', '9']) await page.keyboard.press(key)
      await untilSettled(page, '遠端打 19'); const typedAt = await listAt()
      await page.keyboard.press('Enter'); await untilSettled(page, '遠端挑一項')
      await page.evaluate((x) => window.__scene(x), { kind: 'list', which: '多選', top: at.top, ready: true, remote: 'all' }); await untilSettled(page, '遠端的選項到了')
      picks.push({ at, remote: true, typedAt, ...(await listAt()) })
    }
    const wiped = []
    for (const at of PLACES) { // 遠端、有傳 optionsLoading:等的時候舊的列整批收掉,回來的是新的元素,反白的還是同一項
      await openList('多選', at, true, { remote: 'ones' })
      await page.keyboard.press('1'); await untilSettled(page, '遠端打 1')
      for (let i = 0; i < 9; i += 1) await page.keyboard.press('ArrowDown')
      await untilSettled(page, '往下走'); const typedAt = await listAt()
      await page.keyboard.press('Enter'); await untilSettled(page, '遠端挑一項')
      const waiting = await page.evaluate(([x, sel]) => { window.__scene(x); return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(document.querySelector(sel)?.querySelectorAll('[cmdk-item]').length ?? 0)))) }, [{ kind: 'list', which: '多選', top: at.top, ready: false, remote: 'wait' }, LIST])
      await page.evaluate((x) => window.__scene(x), { kind: 'list', which: '多選', top: at.top, ready: true, remote: 'all' }); await untilSettled(page, '遠端的選項到了')
      wiped.push({ at, waiting, typedAt, ...(await listAt()) })
    }
    if (wiped.some((m) => m.waiting !== 0 || m.typedAt.on !== '產品 18' || m.typed !== '' || m.shown < 2)) throw new InstrumentError(`L-picked-in-view:等結果時舊的列沒有收掉、或反白沒有停在要挑的那一項(${JSON.stringify(wiped)})—— 情境沒造出來`)
    if (picks.some((m) => m.typedAt.typed !== '19' || m.typedAt.shown !== 1 || m.typed !== '' || m.shown < 2)) throw new InstrumentError(`L-picked-in-view:沒有篩到剩一筆、或挑完關鍵字沒有清空(${JSON.stringify(picks)})—— 情境沒造出來`)
    if (away.some((m) => m.scrollEnd < 100 || m.before.active !== false)) throw new InstrumentError(`L-scrolled-away-stays:反白的那一項沒有捲走(${JSON.stringify(away)})—— 情境沒造出來`)
    check('L-picked-in-view', 'contract', '欄位內搜尋的多選打字篩到剩一筆、按 Enter 挑它(關鍵字清空、選項全部回來,遠端的晚一步才回來)→ 剛挑的那一項還反白、整列看得到', picks.every((m) => m.active === true && m.on === '產品 19') && wiped.every((m) => m.active === true && m.on === '產品 18'), { picks, wiped })
    check('L-scrolled-away-stays', 'contract', '反白的那一項被使用者自己捲走之後,選項多一批 → 停在他捲到的地方', away.every((m) => m.after.active === false && m.after.scrolled === m.before.scrolled), away)
    const answered = []
    for (const which of ['多選', '多選 浮層內']) for (const at of PLACES) { // 遠端:舊的結果留著,新結果晚一步才到;剛才反白的那一項新結果裡也有,排在最後
      const answer = async (remote, what) => { await page.evaluate((x) => window.__scene(x), { kind: 'list', which, top: at.top, ready: true, remote }); await untilSettled(page, what) }
      await openList(which, at, true, { remote: 'all' })
      for (const key of ['1', '9']) await page.keyboard.press(key)
      await answer('found', '19 的結果到了'); const found = await listAt()
      await page.keyboard.press('Backspace'); await untilSettled(page, '刪一個字')
      await answer('ones', '1 的結果到了'); answered.push({ which, at, found, ...(await listAt()) })
    }
    if (answered.some((m) => m.found.on !== '產品 19' || m.typed !== '1' || m.shown < 2)) throw new InstrumentError(`L-late-results-first:沒有先篩到剩一筆、或刪字後的結果沒有到(${JSON.stringify(answered)})—— 情境沒造出來`)
    check('L-late-results-first', 'contract', '遠端搜尋打 19、結果到了再刪成 1,新結果晚一步才到 → 反白第一個符合項,清單在最上面', answered.every((m) => m.active === true && m.on === '產品 1' && m.scrolled === 0), answered)
    await openList('打字才有清單', { top: 40, height: 640 }, true)
    await page.locator('[cmdk-input]').focus(); await page.keyboard.press('1'); await untilSettled(page, '打 1,清單才出現')
    for (let i = 0; i < 20; i += 1) await page.keyboard.press('ArrowDown')
    await untilSettled(page, '往下 20 項'); const deep = await listAt()
    await page.keyboard.press('0'); await untilSettled(page, '接著打 0'); const onward = await listAt()
    if (!(deep.scrolled > 100) || onward.typed !== '10') throw new InstrumentError(`L-late-list-from-top:清單沒有捲下去、或字沒有打進去(${JSON.stringify({ deep, onward })})—— 情境沒造出來`)
    check('L-late-list-from-top', 'contract', '指令面板打字之後才放清單:往下 20 項再接著打字 → 清單回到最上面,反白第一個符合項', onward.active === true && onward.scrolled === 0 && onward.on === '料號 1000', { deep, onward })
    const paged = [await openList('Select-plain', { top: 40, height: 640 }, true)]
    if (!(await page.evaluate((sel) => { const p = document.querySelector(sel).querySelector('[data-radix-scroll-area-viewport]'); return p.scrollHeight - p.clientHeight > 100 && !!document.activeElement.closest(sel) }, LIST))) throw new InstrumentError('L-page-keys-stay:清單捲不動、或焦點不在清單上 —— 情境沒造出來')
    for (const key of ['PageDown', 'PageDown', 'PageUp']) { await page.keyboard.press(key); await untilSettled(page, `按 ${key}`); paged.push(await listAt()) }
    check('L-page-keys-stay', 'contract', '不可搜尋的單選開著按 PageDown、PageUp → 清單不動,反白的那一項整列看得到', paged.every((m) => m.active === true && m.scrolled === paged[0].scrolled && m.on === paged[0].on), paged)
    await openList('多選 浮層內', { top: 40, height: 640 }, true)
    const half = await page.evaluate((sel) => { const v = document.querySelector(sel).querySelector('[data-radix-scroll-area-viewport]').getBoundingClientRect(), r = [...document.querySelectorAll('[role="option"]')].map((o) => o.getBoundingClientRect()).find((o) => o.top < v.bottom - 6 && o.bottom > v.bottom + 6); return r ? { x: r.left + 40, y: (r.top + v.bottom) / 2 } : null }, LIST), still = await listAt()
    if (!half) throw new InstrumentError('L-half-row-click-stays:清單沒有露出半截的那一列 —— 情境沒造出來')
    await page.mouse.move(half.x, half.y); await page.mouse.move(half.x + 2, half.y); await untilSettled(page, '滑到半截的那一列')
    await page.mouse.down(); await page.mouse.up(); await untilSettled(page, '點它'); const clicked = { ...(await listAt()), checked: await page.locator('[role="option"][aria-selected="true"], [role="option"][aria-checked="true"]').count() }
    await page.mouse.move(1, 1)
    if (clicked.on === still.on || clicked.checked < 1) throw new InstrumentError(`L-half-row-click-stays:反白沒有換到半截的那一列、或沒有勾起來(${JSON.stringify({ still, clicked })})—— 情境沒造出來`)
    check('L-half-row-click-stays', 'contract', '滑到清單最下面露出半截的那一列、點它 → 勾起來,清單不在滑鼠底下自己動', clicked.scrolled === still.scrolled, { still, clicked })
    fits.push(await both('Select', { top: 40, height: 640 }))
    check('C-list-below-fits', 'control', '欄位在上半部、下面放得下整份清單 → 先到、晚到都開在下面、一樣高', fits.every((m) => m.early.side === 'bottom' && same(m.early, m.late)), fits)
  }
  checks.push(...await runSidewaysChecks(page, settle))
  return checks
}

/** L-side 列:開在左側或右側的浮層,內容變寬換到對側之後又變窄(BL-1460)。首選那一側只放得下窄的(剩 210)、對側放得下寬的 */
async function runSidewaysChecks(page, settle) {
  const checks = [], check = (id, title, pass, detail) => checks.push({ id, kind: 'contract', title, pass, detail })
  const NARROW = 200, BROAD = 330, WIDTH = 900, PANEL = '[data-probe="content"]'
  let s, room
  const show = async (next, width) => {
    // 視窗縮小時先搬觸發點再縮:先縮的話,離右緣算的那種有一格在視窗外
    const narrower = width < room, resize = () => page.setViewportSize({ width, height: SMALL.height })
    if (width) { room = width; if (!narrower) await resize() }
    s = { ...s, ...next }
    const aw = s.family === 'submenu' ? 200 : 80 // 子選單的錨點是選單裡那一列,選單寬 200
    // far = 觸發點離對側那一邊的視窗邊多遠;首選左側的左右對調
    await page.evaluate((x) => window.__scene(x), { kind: 'sideways', ...s, left: s.family === 'popover-left' ? room - s.far - aw : s.far })
    if (narrower) await resize()
    if (s.closed) { // 等真的拿掉才算關:減少動態時也會多留一格(BL-1473),馬上再打開就成了「收到一半又打開」,那是 L-reopen-rejudges 量的
      await page.waitForFunction((sel) => !document.querySelector(sel), PANEL, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`L-side-rejudges:${s.family} 沒有關掉`) })
      return null
    }
    await page.waitForFunction((n) => { const c = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > *')]; if (c.length !== n) return false; c.forEach((x, i) => { if (i === n - 1) x.setAttribute('data-probe', 'content'); else x.removeAttribute('data-probe') }); return true }, s.family === 'submenu' ? 2 : 1, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${s.family} 沒有打開`) })
    await settle(PANEL)
    return page.evaluate(() => window.__beside())
  }
  /** 在觸發點的哪一側(看畫面上的位置,不看屬性)、離它多遠、上緣、整塊在不在視窗內離邊 8 */
  await page.evaluate((edge) => {
    window.__beside = (c = document.querySelector('[data-probe="content"]'), r = c.getBoundingClientRect()) => {
      const a = document.querySelector('[data-anchor]').getBoundingClientRect()
      const side = r.right <= a.left ? 'left' : r.left >= a.right ? 'right' : 'over'
      return { side, gap: Math.round(side === 'left' ? a.left - r.right : r.left - a.right), top: Math.round(r.top), width: Math.round(r.width), inside: r.left >= edge - 1 && r.right <= innerWidth - edge + 1, fallback: c.getAttribute('data-side-fallback') }
    }
  }, VIEWPORT_EDGE_GAP)
  /** 記每一格真的畫出來的(瀏覽器在那一格排完版面、尺寸通知也跑完才量);停下前先收還沒送到的。記到第一格才回來 */
  const recordSides = () => page.evaluate(() => new Promise((ready) => {
    const c = document.querySelector('[data-probe="content"]'), seen = window.__sides = []
    const note = (entries) => { if (c.isConnected && document.querySelector('[data-anchor]')) for (const e of entries) { const at = JSON.stringify(window.__beside(c, e.boundingClientRect)); if (seen.at(-1) !== at) seen.push(at) } if (seen.length) ready() }
    const drawn = new IntersectionObserver(note)
    const next = () => { note(drawn.takeRecords()); drawn.unobserve(c); if (!c.isConnected) return; drawn.observe(c); requestAnimationFrame(next) }
    requestAnimationFrame(next)
  }))
  const other = { left: 'right', right: 'left' }, stays = [], holds = [], rejudged = []
  for (const family of ['popover', 'popover-left', 'hovercard', 'tooltip', 'dropdown', 'submenu']) {
    const prefer = family === 'popover-left' ? 'left' : 'right', aw = family === 'submenu' ? 200 : 80, home = WIDTH - 226 - aw
    s = { family }
    const small = await show({ far: home, w: NARROW, closed: false }, WIDTH)
    if (small.width !== NARROW) throw new InstrumentError(`L-side-stays:${family} 的內容不是 ${NARROW} 寬(${JSON.stringify(small)})—— 情境沒造出來`)
    if (small.side !== prefer) { rejudged.push({ family, small, ok: false }); continue } // 首選側放得下卻沒開在那裡 = 產品錯,後面的步驟不成立
    await recordSides()
    const seen = [await show({ w: BROAD }), await show({ w: NARROW }), await show({ w: BROAD }), await show({ w: NARROW })]
    if (seen[0].width !== BROAD || seen[0].side !== other[prefer]) throw new InstrumentError(`L-side-stays:${family} 變寬沒有換到對側(${JSON.stringify(seen[0])})—— 情境沒造出來`)
    const painted = (await page.evaluate(() => window.__sides.slice())).map((x) => JSON.parse(x)), all = [...painted, ...seen]
    const turned = painted.filter((m, i) => i && m.side !== painted[i - 1].side).length
    stays.push({ family, painted, seen, ok: seen.every((m) => m.side === other[prefer] && m.top === seen[0].top && !m.fallback) && all.every((m) => m.gap === GAP && m.inside) && turned === 1 })
    // 變窄之後把觸發點往對側推:先推到那一側還剩 210,再把視窗縮到首選側只放得下窄的,最後推到那一側放不下窄的
    const held = [await show({ far: 226 }), await show({}, 226 + aw + 266)], out = await show({ far: 186 })
    holds.push({ family, held, out, ok: held.every((m) => m.side === other[prefer] && m.inside) && out.side === prefer && out.inside && !out.fallback })
    // 內容沒變窄過(重新打開,寬的):位置變了照當時的重判,跟重新打開同一側
    await show({ closed: true }, WIDTH)
    const moved = [await show({ closed: false, far: home, w: BROAD }), await show({ far: 100 }), await show({ far: home })]
    await show({ w: NARROW }); await show({ closed: true })
    const again = await show({ closed: false })
    rejudged.push({ family, moved, again, ok: moved.map((m) => m.side).join() === [other[prefer], prefer, other[prefer]].join() && again.side === prefer })
  }
  const bad = (rows) => rows.filter((m) => !m.ok)
  check('L-side-stays', '開在左右側的浮層(小窗左右各一、名片、提示、下拉選單、子選單):變寬換到對側之後,變窄、變寬、再變窄都留在那裡,每一格離觸發點 8、都在視窗內、總共只換一次、上緣不動', !bad(stays).length, bad(stays))
  check('L-side-holds', '同上,變窄之後觸發點被推走、視窗縮小 → 這一側還放得下就留著;放不下才回首選側(最寬的那次放不放得下不管)', !bad(holds).length, bad(holds))
  check('L-side-rejudges', '同上,第一次打開、首選側放得下 → 開在首選側;內容沒變窄過 → 觸發點推到首選側放得下的地方就回首選側,推回來又到對側;關掉再打開 → 照現在的內容開', !bad(rejudged).length, bad(rejudged))
  // 子選單留在左側時,滑鼠從它的入口往左下斜著移、經過下一列,進到子選單
  s = { family: 'submenu', hover: true, id: 'hover' }
  await page.mouse.move(1, 1)
  await page.evaluate((x) => window.__scene(x), { kind: 'sideways', ...s, left: WIDTH - 426, w: BROAD })
  await page.waitForSelector('[data-anchor]', { timeout: WAIT_CAP_MS })
  const row = await page.locator('[data-anchor]').boundingBox()
  const from = { x: row.x + 60, y: row.y + row.height / 2 }
  await page.mouse.move(from.x + 5, from.y); await page.mouse.move(from.x, from.y)
  await page.waitForFunction(() => document.querySelectorAll('[role="menu"]').length === 2, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('L-side-diagonal:滑到入口,子選單沒有打開') })
  await show({ far: WIDTH - 426, w: BROAD }, WIDTH)
  const kept = await show({ w: NARROW }), box = await page.locator(PANEL).boundingBox()
  const to = { x: box.x + box.width - 20, y: box.y + 150 }, STEPS = 10
  // Radix 的斜移保護只有 300 毫秒(離開入口起算),滑鼠要在那之前走過下一列。這一段先扣住那個計時、進到子選單才放:慢機走得再久都還在保護時間內(2026-12-30 CI:走過下一列時已經超過 300 毫秒)
  const grace = await holdTimers(page, 300)
  for (let i = 1; i <= STEPS; i += 1) { await page.mouse.move(from.x + (to.x - from.x) * i / STEPS, from.y + (to.y - from.y) * i / STEPS); await page.evaluate(() => new Promise((done) => requestAnimationFrame(done))) }
  const held = await grace.release()
  await settle('[role="menu"]') // 保護時間過了,被驗的就是「過了也沒關」
  const open = await page.locator('[role="menu"][data-state="open"]').count() // 正在收的不算開著
  if (kept.side === 'left' && open === 2) mustHaveHeld(held, 'L-side-diagonal:離開入口時的斜移保護')
  check('L-side-diagonal', '子選單留在左側時,滑鼠從入口往左下斜著移、經過下一列,進到子選單 → 子選單一直開著', kept.side === 'left' && open === 2, { kept, open })
  await page.mouse.move(1, 1)
  return checks
}

/** 凍住的頁面會拖住後面每一列(沙箱裡整個瀏覽器是同一個行程),所以自己開一個瀏覽器,凍住就關掉重開;凍住 = 等多久都沒有回應,照共用的等待上限等 */
async function runRestlessChecks(code) {
  let watch = null
  return restlessChecks(code, (one) => { watch = one }).catch(async (error) => { throw watch ? await watch.blame(error) : error })
}
async function restlessChecks(code, watching) {
  let browser = null, page = null, watch = null
  const close = async () => { watch?.dispose(); await closeBrowserBetweenRounds(browser); browser = null }
  const ready = async () => {
    if (!browser) {
      browser = await launch()
      page = await openPage(browser)
      await page.setViewportSize({ width: 480, height: 640 })
      watching(watch = watchPage(page, (await mountHarness(page, code, '#ready')).pageErrors))
      await page.addStyleTag({ content: STYLE })
    }
  }
  /** 收到一半又打開,停下後再推一下觸發點、把視窗縮窄 8:每一步停下時在哪一側、有沒有 data-side-fallback;turns = 那一步裡一格一格看,換了幾次側 */
  const readHalfClosed = async (scene) => {
    await ready()
    await page.emulateMedia({ reducedMotion: 'no-preference' }) // 要有收起動畫才停得到一半
    const run = (step) => page.evaluate(async (at) => {
      const box = () => document.querySelector('[data-radix-popper-content-wrapper] > *'), frame = () => new Promise((next) => requestAnimationFrame(next)), sides = []
      if (at === 'reopen') { window.__halfClosed.open(false); await frame(); await frame(); if (box()?.dataset.state !== 'closed') return { broken: '收起動畫沒播、已經拆掉了' }; window.__halfClosed.open(true) }
      if (at === 'move') window.__halfClosed.move()
      for (let i = 0; i < 24; i++) { await frame(); sides.push(box()?.dataset.side) }
      return { side: sides.at(-1), mark: box()?.dataset.sideFallback ?? null, turns: sides.filter((side, i) => i && side !== sides[i - 1]).length }
    }, step)
    await page.evaluate((s) => window.__scene(s), { kind: 'half-closed', ...scene })
    await page.waitForFunction((width) => document.querySelector('[data-half]')?.offsetWidth === width, scene.narrows ? 120 : 360)
    const seen = { ...scene, opened: await run('open') }, exit = await holdExit(page, CLOSING)
    seen.reopened = await run('reopen')
    await exit.go()
    seen.moved = await run('move')
    await page.setViewportSize({ width: 472, height: 640 })
    seen.shrunk = await run('shrink')
    await page.setViewportSize({ width: 480, height: 640 })
    watch.check()
    return seen
  }
  /** 點開 → 看得到的每一種樣子(還沒擺、外殼透明的不算)與擺好了卻藏著的格數,再按 Esc 關掉;第一次打開不算,之後 `times` 次才記。
   * wait:內容等 10 格過後才變寬(換到下方),看下一次打開有沒有白白先藏 */
  const readLateWide = async (times, { off = false, wait = false } = {}) => {
    await ready()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.evaluate((s) => window.__scene(s), { kind: 'late-wide', off, wait })
    const seen = []
    for (let i = 0; i <= times; i++) {
      await page.evaluate(() => {
        const shown = window.__lateWide = []
        shown.hidden = 0
        const look = () => {
          // 尺寸通知在版面算完、畫出來之前叫:這時看到的就是這一格會畫的
          const paint = new ResizeObserver(() => {
            paint.disconnect()
            const box = document.querySelector('[data-radix-popper-content-wrapper]'), at = box?.getBoundingClientRect()
            if (at?.bottom > 0 && getComputedStyle(box).opacity === '0') shown.hidden++
            else if (at && at.bottom > 0 && shown.at(-1) !== box.firstElementChild.dataset.side) shown.push(box.firstElementChild.dataset.side)
          })
          paint.observe(document.body)
          if (window.__lateWide === shown) requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      })
      await page.mouse.click(240, 216)
      if (wait) await page.evaluate(async () => {
        for (let n = 0, all = 0; n < 10 && all < 600; all++, n += Number(window.__lateWide.length > 0)) await new Promise((next) => requestAnimationFrame(next))
        window.__lateWiden()
      })
      await page.waitForFunction((end) => document.querySelector('[data-late]')?.offsetWidth === 360 && window.__lateWide.at(-1) === end, off && i ? 'right' : 'bottom', { timeout: WAIT_CAP_MS }).catch(() => {})
      const shown = await page.evaluate(() => { const list = window.__lateWide; window.__lateWide = null; return { sides: list.join(' → '), hidden: list.hidden } })
      if (i) seen.push(wait ? shown : shown.sides)
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !document.querySelector('[data-radix-popper-content-wrapper]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('L-reopen-late-wide:Popover 沒有關掉') })
    }
    watch.check()
    return seen
  }
  const read = async (scene) => {
    await ready()
    await page.emulateMedia({ reducedMotion: scene.again === 'closing' ? 'no-preference' : 'reduce' }) // 要有收起動畫才停得到一半
    const exit = scene.again === 'closing' ? await holdExit(page, CLOSING) : null
    // 打開之後一格一格看:每一格在哪一側
    let timer
    const seen = await Promise.race([
      page.evaluate((s) => new Promise((done) => {
        const shown = () => document.querySelector('[data-radix-popper-content-wrapper]')
        const frames = async (n, until = () => false) => { for (let i = 0; i < n && !until(); i++) await new Promise((next) => requestAnimationFrame(next)) }
        window.__scene(s)
        // again:開 20 格、關掉;'closed' = 等它拆掉再打開,'closing' = 收起動畫播到一半(還沒拆)就再打開。再打開的那一次才開始記
        const ready = !s.again ? Promise.resolve() : (async () => { await frames(20); window.__restlessOpen(false); await (s.again === 'closed' ? frames(90, () => !shown()) : frames(2)); if (s.again === 'closing' && !shown()) throw new Error('收起動畫沒播、已經拆掉了') })()
        ready.then(() => {
        if (s.again) window.__restlessOpen(true)
        // late = 停下來之後的 10 格裡側別還改了幾次:一格之內換過去又換回來的,每格看一次看不到。
        // back = 從下方、上方離開了幾次:每次換側都算,不看有沒有撞上畫面那一格(一格之內換過去又換回來的,量到幾次要看機器快慢)。
        // widths:等它擺在左側才開始記(還沒擺好的那一格寫的是首選側),看到換到右側再過 2 格算停下來;其他的看滿 20 格
        const sides = []; let late = 0, back = 0, after = 0, waited = 0
        const changed = new MutationObserver((list) => { if (after > 2) late += list.length; back += list.filter((m) => ['top', 'bottom'].includes(m.oldValue)).length })
        changed.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-side'], attributeOldValue: true })
        const step = () => {
          const at = document.querySelector('[data-radix-popper-content-wrapper] > *')?.dataset.side
          if (s.widths && !sides.length && at !== 'left' && (waited += 1) < 90) return requestAnimationFrame(step)
          if (at && (s.kind !== 'self-narrow' || document.querySelector('[data-self]'))) sides.push(at) // 子選單晚一點才開,開了才數
          if (s.widths ? sides.includes('right') : sides.length >= 20) after += 1
          if (after < 13 && sides.length < 90) return requestAnimationFrame(step)
          changed.disconnect(); 
          const self = document.querySelector('[data-self]')
          done({ sides, late, back, self: self && { width: self.offsetWidth, beside: self.getBoundingClientRect().left >= document.querySelector('[data-anchor]').getBoundingClientRect().right, turned: !!document.querySelector('[data-side-fallback]') } })
        }
        requestAnimationFrame(step)
        }, (error) => done({ sides: [], broken: String(error) }))
      }), { kind: 'restless', ...scene }).catch(() => null),
      new Promise((done) => { timer = setTimeout(() => done(null), WAIT_CAP_MS) }),
    ])
    clearTimeout(timer)
    if (seen) await exit?.go()
    else await close()
    watch.check()
    const sides = seen?.sides
    return { ...scene, frozen: !seen, turns: sides?.filter((side, i) => i && side !== sides[i - 1]).length, late: seen?.late, back: seen?.back, self: seen?.self ?? undefined, broken: seen?.broken, end: sides?.at(-1) }
  }
  const wide = []
  for (const scene of [{ side: 'right', by: 'data-side' }, { side: 'left', by: 'data-side' }, { side: 'right', by: 'data-side-fallback' }, { side: 'right', by: 'data-side', card: true }, { side: 'right', by: 'data-side', inner: true }, { side: 'right', by: 'data-side', inner: true, card: true }, ...['closed', 'closing'].flatMap((again) => [{ side: 'right', by: 'data-side-fallback', again }, { side: 'right', by: 'data-side-fallback', again, card: true }])]) wide.push(await read(scene))
  const half = []
  for (const narrows of [false, true]) for (const card of [false, true]) half.push(await readHalfClosed({ narrows, card }))
  const own = []
  for (const scene of [{ side: 'right', widths: [220, 100] }, { side: 'right', widths: [220, 100], card: true }]) own.push(await read(scene))
  const narrowed = []
  // React 18 的 useEffect 在擺好之後才跑:那時已經改到下方,照「左右側改到上下之後,內容變窄 → 不換回左右側」留著,不是這一列要量的 → 只在 19 量
  for (const family of ['popover', 'hovercard', 'tooltip', 'submenu']) for (const when of ['layout', 'microtask', ...(treeReactMajor >= 19 ? ['effect'] : [])]) narrowed.push(await read({ kind: 'self-narrow', family, when }))
  // React 19 畫不出那一格:弄壞也不會紅,綠燈是零證據 → 只在 18 量
  const late = treeReactMajor < 19 ? await readLateWide(20) : null, turned = late && await readLateWide(5, { wait: true }), off = late && await readLateWide(3, { off: true })
  const chase = await read({ side: 'bottom', chase: true })
  await close()
  return [
    { id: 'L-wide-by-side', kind: 'contract', title: '開在左右側、內容的寬跟著開在哪一側變(小窗左右各一、看改擺記號的、名片;寬寫在外框上、寫在內容裡;第一次打開、關掉再打開、關到一半再打開)→ 換一次就停在下方,不來回閃、頁面不凍住', pass: wide.every((m) => !m.frozen && m.turns <= 1 && m.back === 0 && m.end === 'bottom'), detail: wide },
    { id: 'L-half-closed-holds', kind: 'contract', title: '開在右側、寬 360 放不下改開在下方,收到一半又打開(小窗、名片;寬固定、打開後自己收成 120)→ 照新的寬停好:寬的在下方且帶著 data-side-fallback、窄的回右側;再推一下觸發點、縮窄視窗都不換側', pass: half.every((m) => m.opened.side === 'bottom' && m.opened.mark === 'bottom' && [m.reopened, m.moved, m.shrunk].every((at) => at.turns === 0 && at.side === (m.narrows ? 'right' : 'bottom') && at.mark === (m.narrows ? null : 'bottom'))), detail: half },
    { id: 'L-side-self-narrow', kind: 'contract', title: '開在右側、內容第一次提交寬 360 左右都放不下,掛上後自己收成 120(小窗、名片、提示、子選單 × 在哪個時機收)→ 照新的寬重判,停在右側', pass: narrowed.every((m) => !m.frozen && m.self?.width === 120 && m.self.beside && !m.self.turned), detail: narrowed },
    { id: 'L-side-own-width', kind: 'contract', title: '開在左右側、內容在左側寬右側窄(小窗、名片):觸發點推到右側放得下的地方 → 換到右側就停,不被拉回左側', pass: own.every((m) => !m.frozen && m.turns === 1 && m.late === 0 && m.end === 'right'), detail: own },
    ...(late ? [{ id: 'L-reopen-late-wide', kind: 'contract', title: '開在右側、內容在 effect 裡變寬而改開在下方,關掉再點開 20 次 → 每次看得到的第一格就在下方', pass: late.every((m) => m === 'bottom'), detail: late }, { id: 'L-reopen-late-turn', kind: 'contract', title: '同一種小窗,開著 10 格之後內容才變寬而改開在下方,關掉再點開 5 次 → 每次擺好就露出來,一格都沒藏', pass: turned.every((m) => m.sides === 'right → bottom' && !m.hidden), detail: turned }, { id: 'L-reopen-switched-off', kind: 'contract', title: '同一種小窗,第二次起打開的同一刻產品把它改成 `avoidCollisions={false}` → 每次都看得見、停在右側,不會一直透明', pass: off.every((m) => m.split(' → ').at(-1) === 'right'), detail: off }] : []),
    { id: 'L-chase-alive', kind: 'contract', title: '虛擬錨點跟著浮層走、判定永遠停不下來 → 頁面照樣有回應', pass: !chase.frozen, detail: chase },
  ]
}

async function runVariant(page, label, mutate, opts, anchorDepEnv, steps = runChecks) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: HARNESS, harnessName: 'overlay-placement-harness.tsx', mutate })
  // T、A 兩支 harness 自己掛一般 / StrictMode(/ Activity)對照:ownsReactMode,--react19-strict 那一趟不再包一層(ds-source-harness.mjs REACT19_STRICT)
  const triggerCode = await bundleDsHarness({ root: SOURCE_ROOT, harness: TRIGGER_HARNESS, harnessName: 'tooltip-trigger-relay-harness.tsx', ownsReactMode: true, mutate, depEnv: REACT_DEV_ENV })
  // 整棵樹是 React 18 時,T 列再用產品範本的 React 19 跑一趟;整棵樹已是 React 19 → 上面那一趟就是
  const triggerCode19 = REACT19_FROM ? await bundleDsHarness({ root: SOURCE_ROOT, harness: TRIGGER_HARNESS, harnessName: 'tooltip-trigger-relay-harness.tsx', ownsReactMode: true, mutate, depEnv: REACT_DEV_ENV, resolveFrom: REACT19_FROM }) : null
  const anchorCode = await bundleDsHarness({ root: SOURCE_ROOT, harness: ANCHOR_HARNESS, harnessName: 'popover-virtual-anchor-harness.tsx', ownsReactMode: true, mutate, depEnv: anchorDepEnv ? [REACT_DEV_ENV, anchorDepEnv] : REACT_DEV_ENV, resolveFrom: REACT19_FROM ?? undefined })
  mutate?.assertApplied?.()
  const { pageErrors, dispose } = await mountHarness(page, code, '#ready'), watch = watchPage(page, pageErrors)
  let checks
  try {
    await page.addStyleTag({ content: STYLE })
    checks = await watch.judge(() => steps(page, opts))
  } finally {
    watch.dispose()
    dispose()
  }
  const restlessChecks = await runRestlessChecks(code)
  // T 列:另一支 harness(React 開發版),掛在同一個分頁的空白頁上
  await page.setViewportSize(WIDE)
  const triggerChecks = await runTriggerChecks(page, triggerCode)
  if (triggerCode19) triggerChecks.push(...await runTriggerChecks(page, triggerCode19, { react19: true }))
  // A 列:另一支 harness(React 19 開發版),同一個分頁的空白頁
  const anchorChecks = await runAnchorChecks(page, anchorCode)
  return { label, checks: [...checks, ...restlessChecks, ...triggerChecks, ...anchorChecks] }
}

function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  for (const c of checks) {
    console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(26)} ${c.kind === 'control' ? '[對照] ' : ''}${c.title}`)
    if (!c.pass) console.log(`      實得:${JSON.stringify(c.detail)}`)
  }
}
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
const verdictRedLine = (red) => `\n✗ 浮層擺放:${red.length} 條不符(${red.join(' / ')})—— SSOT elevation.spec.md「擺放」${red.some((id) => id.startsWith('T-')) ? ';T 列 = tooltip.spec.md「受控開關」「邊界狀態」/ tooltip.tsx 觸發點轉接、就地補 Provider' : ''}${red.some((id) => id.startsWith('A-')) ? ';A 列 = popover.spec.md「PopoverAnchor 與 PopoverTrigger 並存」/ popover.tsx「重新接上 = 也換一個包裝」「元素錨點交回自己」' : ''}`

const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS, ANCHOR_HARNESS] })
/** 突變分幾個瀏覽器同時跑(`--lanes=<n>`);每個突變自己重新打包、重新載入頁面,彼此不相干。
 * 幾乎都在等畫面靜止(七條同時跑時整台 4 核只用 31%,2026-12-30 本機),所以條數照核心數的三倍開、最多 12 */
const LANES = lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES * 3)
// 截圖用 2 倍像素(手機上看得清楚);版面以 CSS px 量,倍率不影響判定
const openPage = async (b) => {
  const page = await (await b.newContext({ viewport: WIDE, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 })).newPage()
  await installPendingTimerLedger(page) // untilSettled 要看排隊中的計時器
  return page
}
const launch = () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
const mutantLanes = pageLanes({ launch, openPage })
let browser
try {
  const rootLabel = SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT
  if (!SELFTEST) {
    browser = await launch()
    const page = await openPage(browser)
    const result = await runVariant(page, `原始碼 = ${rootLabel}`, null, { shotsDir: SHOTS, label: SOURCE_ROOT === REPO_ROOT ? 'after' : 'before' })
    report(result)
    const red = redIds(result.checks)
    if (red.length) {
      console.log(verdictRedLine(red))
      process.exitCode = 1
    } else {
      console.log(`\n✓ 浮層擺放:${result.checks.length} 條全綠(含 ${result.checks.filter((c) => c.kind === 'control').length} 條對照)`)
    }
  } else {
    const problems = []
    // 頁面丟例外判產品紅、當掉與等不到判沒量到:走這支自己的那一趟驗(跟基準同一片)
    if (!SHARD || SHARD.k === 0) problems.push(...await pageExceptionControl({ open: async () => { const b = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }); return { page: await (await b.newContext({ viewport: WIDE })).newPage(), close: () => b.close() } }, go: (p, steps) => runVariant(p, '對照', null, undefined, undefined, steps) }))
    const covered = new Set()
    const skipped = (m) => m.react18Only && !REACT19_FROM
    // null = 基準;排第一個,所以只在第 0 片(或不分片)
    const items = [null, ...MUTANTS].filter((_, i) => !SHARD || i % SHARD.n === SHARD.k)
    const RUN = items.filter((m) => m && !skipped(m))
    if (!RUN.length) throw new InstrumentError(`第 ${SHARD.k}/${SHARD.n} 片沒有分到任何突變(片數比突變多)—— 不得讀成通過`)
    if (SHARD) console.log(`· 分片 ${SHARD.k}/${SHARD.n}:${RUN.length} / ${MUTANTS.length} 個突變${items[0] === null ? ',加基準一趟' : ';基準只在第 0 片跑'}`)
    let contractIds = null
    await runLanes({
      items, lanes: LANES, ...mutantLanes,
      run: (m, { page: lanePage }) => {
        if (!m) return runVariant(lanePage, '現行原始碼(selftest 基準 = 一趟完整判定,必須全綠)', null)
        return skipped(m) ? null : runVariant(lanePage, `突變 ${m.id}:${m.what}`, m.depEnv ? null : mutantFor(SOURCE_ROOT, m.file, m.apply), undefined, m.depEnv)
      },
      onResult: (result, m) => {
        if (!m) {
          report(result)
          contractIds = result.checks.filter((c) => c.kind === 'contract').map((c) => c.id)
          const baseRed = redIds(result.checks)
          if (baseRed.length) {
            console.log(verdictRedLine(baseRed))
            problems.push(`現行原始碼本身就紅(${baseRed.join(' / ')}),突變的紅燈無法歸因`)
          }
          return
        }
        if (skipped(m)) {
          console.log(`\n── 突變 ${m.id}:不跑 —— 這棵樹是 React ${RADIX_TREE.react},這個根因只在 React 18 發生 ──`)
          return
        }
        report(result)
        const red = redIds(result.checks)
        const want = wantedRed(m)
        const controlRed = result.checks.filter((c) => c.kind === 'control' && !c.pass).map((c) => c.id)
        if (controlRed.length) problems.push(`${m.id}:對照列 ${controlRed.join(' / ')} 紅了 —— 突變弄壞的是量具,不是契約`)
        if (!red.length) problems.push(`${m.id}:一條都沒紅 —— 量具看不到這個根因`)
        if (JSON.stringify(red) !== JSON.stringify(want)) problems.push(`${m.id}:紅的是 [${red.join(', ')}],應剛好是 [${want.join(', ')}]`)
        for (const id of red) covered.add(id)
      },
    })
    // 分片時一片只看得到自己那幾個突變實際紅了什麼:改看全部突變宣告會紅的列
    const reddens = SHARD ? new Set(MUTANTS.filter((m) => !skipped(m)).flatMap(wantedRed)) : covered
    const uncovered = (contractIds ?? []).filter((id) => !reddens.has(id))
    if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(`\n✓ selftest${SHARD ? ` 第 ${SHARD.k}/${SHARD.n} 片` : ''}:${RUN.length} 個根因突變各自剛好紅了該紅的列(${contractIds ? `契約 ${contractIds.length} 條全被覆蓋` : '基準與契約覆蓋在第 0 片'}),對照列全程綠 —— 量具會紅`)
    }
  }
} catch (error) {
  if (error instanceof PageException) {
    console.error(productLine(error))
    process.exitCode = 1
  } else if (error instanceof InstrumentError) {
    console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
    process.exitCode = 1
  } else {
    throw error
  }
} finally {
  await browser?.close()
}
