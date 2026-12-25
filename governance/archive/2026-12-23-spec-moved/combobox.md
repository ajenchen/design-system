# combobox.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Combobox/combobox.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 「+N」量測的兩次修正(2026-10-13)

規則留在 `combobox.spec.md`「單行溢出」。

  - **每個候選數量用它自己會顯示的那個「+N」的寬**:放 c 顆時顯示的是「+(總數 − c)」,就量那個字串(把「+N」那個文字節點暫時改成該數字、量、改回來,只在邊界附近多量一兩個數字)。數字的字寬不一樣(本 repo 實測「+1」33.02、「+2」34.97、「+10」41.69px),
    拿任何一個數字的寬代表全部都會在邊界留下一段「明明放得下,卻顯示 +N」的寬度:2026-10-13 第一版用「全部收起時的 N」並且只增不減,填滿寬欄位「Electronics + Food」在容器 207.5–209.25px 顯示「+2」(其實「Electronics +1」放得下;收起數有兩位數時這段窗 6–8px,2026-10-13 獨立驗證)。
    決定只依這一次量到的寬,沒有「上一次」可以來回跳,所以不需要取大值。
  - **量「全部攤開」那一刻的版面**:先把 Tag 全部顯示、「+N」轉成量尺,再量 —— 量到的寬不受上一次決定影響。依內容寬(`width="hug"`)的欄位因此不會「收一顆 → 欄位變窄 → 再收一顆」一路縮到只剩「+N」(K6;與 PeoplePicker 頭像堆疊 2026-09-07 拆掉的棘輪同一類,原則相同:放幾顆只能由**不受這個決定本身影響**的寬決定)。攤開時欄位被父層(`max-w-full`)擋在哪裡,可用寬就是多少。填滿寬的欄位攤開與否寬度都一樣。
  - **空間回來就放回去**:依內容寬的欄位,Tag 區的寬是自己的內容決定的,父層變寬時 Tag 區、Tag、「+N」一個都不變、沒有任何通知。所以 ResizeObserver 另外看**欄位外框(`[data-field-mode]`)的父層**,它的寬變了就重算(與 PeoplePicker 頭像堆疊看的是同一層,`packages/design-system/src/components/PeoplePicker/person-display.tsx` `containingBlock`)。
    2026-10-13 第一版沒看這一層:窄容器 192 → 400px 仍是「Electronics +2」,縮到 120px(「+3」)再放大到 600px 也一直是「+3」(2026-10-13 獨立驗證)。
- **決定與「+N」的數字在同一次畫面更新前定案**:掛載與值變了的時候在 layout effect 裡量、收、改數字(layout effect 的 setState 在同一次畫面更新前同步重繪);之後的重算由 ResizeObserver 觸發(回呼在下一格畫面之前跑),以 `flushSync` 同步提交。任何一格畫面都不會是「Tag 收了、數字還沒變」或「數字對、Tag 還沒收」。
- **Tag 列的容器**一律掛 `packages/design-system/src/components/OverflowIndicator/overflow-tag-list.tsx` `TAG_ROW_CONTAINER_CLASS`(`relative isolate`;檢視態的 Tag 列、唯讀 / 停用欄位外框、編輯態的 Tag 區、AgentPanel 輸入盒附件列四個容器共用):`relative` 讓「+N」量尺待在被裁切的容器裡;`isolate` 讓每顆 Tag 的疊放值(= 項目數 − 索引,聚焦時 = 項目數 + 1,沒有上限)只在這一列裡比,不漏到外層去跟黏住的表頭、浮層比。2026-10-14 前只有編輯態那一列 `isolate`(層級表複驗抓到)。層級表 `packages/design-system/src/tokens/elevation/elevation.spec.md`「疊放順序」第 1 列;閘 `scripts/gates/browser/layer-order-invariant.mjs` D(真建置逐項量:每一顆用變數疊放的 Tag,所在那一列都自成疊放脈絡)
- **一次掛載只量一次(2026-09-10 的效能目標;2026-10-13 換掉錯的前提)**:掛載時量一趟即定案。ResizeObserver 送來的每一發先跟這次決定用過的輸入比 —— 容器內容寬、每顆看得見的 Tag 寬、搜尋框量尺寬、欄位外框父層的寬都一樣,「+N」的寬等於這次決定量到的那一個,就不重算;`observe()` 必送的初始觀測回報的就是剛定案的版面,所以填滿寬的儲存格掛載只跑一趟。依內容寬而且有東西收進「+N」時多一趟(收起之後欄位本來就會變窄)。
  由來:虛擬捲動時每個新進視窗的儲存格都掛一次 Combobox。2026-10-13 user 回報「在某些機器是正常的在某些卻是有問題的」(DataTable「專案排程全功能整合」標籤格(backend + spike)一點就變「+2」)。經過(修前 / 修後的量測趟數與幾何讀取、2026-09-10 版「各自吞掉初始觀測」的前提錯在哪、同一個 60px 在頭像堆疊的前例)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
- 世界級:rc-overflow(Ant Design 單行多選 responsive 用的就是它)—— 「+N」一律渲染以量真寬(<https://github.com/react-component/overflow/blob/f1c801c98d76af8763448d3c55f88a7fc40ab5bc/src/Overflow.tsx#L133-L138>),不顯示時 `opacity: 0` + 絕對定位、仍量得到(<https://github.com/react-component/overflow/blob/f1c801c98d76af8763448d3c55f88a7fc40ab5bc/src/Item.tsx#L74-L83>);最後兩顆放得下就不留「+N」的位、在 layout effect 裡定案(<https://github.com/react-component/overflow/blob/f1c801c98d76af8763448d3c55f88a7fc40ab5bc/src/Overflow.tsx#L247-L316>);「+N」寬取前後兩次的較大值以免閃動(<https://github.com/react-component/overflow/blob/f1c801c98d76af8763448d3c55f88a7fc40ab5bc/src/Overflow.tsx#L125-L126>)—— 這一條本元件**不跟**(AI 推導):取大值是為了跨畫格的兩次量測不來回跳,本元件每次決定都在畫面更新前一次做完、逐個候選量自己的「+N」,沒有跨畫格的前一次;跟了反而留下上面那段「放得下卻 +N」的窗。
- 機械閘:`scripts/gates/browser/overflow-indicator-containment.mjs`(「+N」不出容器,只數畫出來的「+N」,看不見的量尺不算)、`scripts/gates/browser/tag-overflow-room-invariant.mjs`(**每一格畫面**都不能「還有空位卻顯示 +N」或數字對不上,「多放一顆」用那時真的會顯示的「+N」的寬判;一般時序與強制「點擊與 React 補畫之間沒有畫格」兩種都量,含 DataTable 標籤格 RDM-101 / RDM-105 點進編輯、填滿寬欄位每 0.25px 一步的寬度掃描、依內容寬欄位父層 192 → 400 → 120 → 400px;看哪些 story 由 import 圖走得到 OverflowTagList 的全部 story 決定,有 Tag 列卻沒列進清單就紅。修前 0fe34e2e 兩種時序都紅;2026-10-13 第一版修法在寬度掃描與父層來回兩段紅)。

## 移除 Tag 與 `Backspace` 的經過

規則留在 `combobox.spec.md`「個別移除」。

移除後焦點去哪照 `packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」;本元件的退路(owner):`searchable` + `searchIn='trigger'` 時是欄位內的搜尋框(它恆在,見「邊界案例」Empty),其餘是 combobox 觸發區。PeoplePicker 的自訂 avatar Tag 亦走相同 `data-collection-remove` contract。**「+N」浮出清單裡的 ×** 走同一條移除路徑:焦點在那顆 × 上(滑鼠按下、搜尋框沒握著焦點時)→ 移除後交回 owner(卡片裡的 × 不在欄位的接力序上),不掉到 `body`;consumer 自訂的隱藏項(`renderHiddenTag`)一律用它的第二個參數 `onRemove` 移除 —— 自己呼叫 `onChange` 會跳過焦點接力(PeoplePicker 2026-09-30 前就是這樣,焦點掉到 body,實測)。

**`Backspace`**(`searchIn='trigger'`,關鍵字空白時):等於按最後一個 Tag 的 ×,刪掉它;只選「不限」時刪掉「不限」、回到未選。焦點在欄位內搜尋框或觸發區本身都算,刪完焦點不動、清單開關不變;按住連發不連刪、組字中不刪;讀屏念「已移除『X』」。規則、三家依據與哪幾項是 AI 推導住 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard `Backspace` 列(2026-10-07 待辦總帳 K1)。浮層內搜尋框(`searchIn='menu'`,本元件與 PeoplePicker 多選的**預設**;不可搜尋的欄位同一路):**清單關著、焦點在觸發區本身**按 `Backspace` 一樣刪最後一個值(2026-10-13 待辦 K1b (a):與上面那一格同一個情境 —— 焦點在握著值的欄位上、沒有關鍵字;規則與播報、連發、組字同上);**焦點在浮層裡的搜尋框**按 `Backspace` 只刪字、不刪值(K1b (b) 不做:三家都沒有「浮層裡的搜尋框刪欄位上的值」這種做法,搜尋框在另一個 portal、跟 Tag 不相鄰)。

**搜尋框握著焦點時用滑鼠按 ×**(浮層開著、欄位內或浮層內的搜尋框都算):移除那一項,焦點與關鍵字都留在搜尋框、浮層不關 —— 觸發區 `onMouseDown` 擋預設、click 照常(判準共用 `packages/design-system/src/lib/pointer-press.ts` `keepFocusOnPointerPress`)。同一條也管一鍵清空 ×、Tag 本體、欄位空白處,以及「+N」浮出清單裡的 Tag ×(浮出清單在另一個 portal,本元件在那張卡上掛同一支判準:`packages/design-system/src/components/OverflowIndicator/overflow-indicator.tsx` `onContentMouseDown` ← `combobox.tsx` `keepSearchFocus`)。世界級同做法:rc-select 選取區按在輸入框以外就擋預設(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/SelectInput/index.tsx#L182-L209>)、MUI Autocomplete 根元素 `handleMouseDown` 同(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1316-L1329>)。四種搜尋框位置的完整焦點表住 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段「按清單以外的地方」。2026-09-30 前:浮層開著、打了關鍵字,按 Tag × 焦點被搬到下一顆 ×(Chrome 按鈕在 mousedown 就拿到焦點),之後打的字全部丟掉(實測)。

## 一鍵清空的經過

規則留在 `combobox.spec.md`「全部清除」。

`clearable` 在有值時顯示 clear all 按鈕，一次清除所有選項;`searchIn='trigger'` 時欄位裡只打了字(還沒有值)也顯示,按了清掉打的字(2026-12-09;何時出現、清什麼、讀屏名稱,全欄位家族一條,住 `packages/design-system/src/components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二)。位於最右側，ChevronDown 左邊。清單開著時按它,清單**不收**(多選)、反白回到第一列(同打開一個空欄位;開了「不限」時第一列就是「不限」本身 —— `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」一鍵清空之後反白那一條,2026-10-07 待辦總帳 K2)。

**清空後焦點**:按鈕隨清空卸載 —— 焦點在它身上(鍵盤 Tab 到它按 `Enter` / 空白、或 Chrome 滑鼠按下給了焦點)時先交給 owner:`searchable` + `searchIn='trigger'` 是欄位內的搜尋框,其餘是觸發區;不掉到 `body`(與上一段 Tag × 同一個 owner,交接只有一支 `packages/design-system/src/components/Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`,Select / TimePicker / DatePicker 同用)。搜尋框握著焦點、浮層開著時按它,焦點留在搜尋框(上一段)。打到一半的關鍵字一起清(兩種搜尋框位置都是;2026-09-30 起,規則與三家查證住 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」一鍵清空列)。世界級:rc-select 清空後聚焦容器(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L711-L721>)。2026-09-30 前:鍵盤按「清除全部」後焦點落在 `body`(實測,PeoplePicker 多選「一鍵清空」)。

## 欄位內搜尋框寬度的作法與實測

規則留在 `combobox.spec.md`「欄位內搜尋框的寬度」。

**規則**:欄位內搜尋框的最小寬 = **打的字的寬 + 插入點**,空的時候只剩插入點(欄位一個值都沒有時是提示字的寬 —— 依內容寬的欄位才放得下整句提示字,與下方「searchIn='trigger'」那條「字級、顏色、左緣與上一條的 span 逐像素相同」同一件事);它仍吃掉這一列剩下的空間(點那裡照樣是點輸入處),最寬到整列(字比整列還長時停在整列寬、在框裡捲動,同一般文字欄位)。「使用者永遠看得到自己打的字」這個理由不變,由下面兩條保證:

- `wrap`:打的字放不下這一列剩下的寬時,搜尋框整個換到下一列;空的時候不會自己佔一整列 —— **關著的欄位不會多出一列空白**。換到下一列時字從那一列的起點開始,與 Tag 盒的左緣同一條線(Tag 內距公式 `packages/design-system/src/components/Field/field-wrapper.tsx` `fieldTagInsetX` 那條邊;見下方「世界級」最後一條)。
- 單行(+N):搜尋框要的寬算進「看得見幾個 Tag」—— 放不下時把最後幾個 Tag 收進 +N,讓出打字的位置;關著也算進去,點開時欄位才不跳(這一格是 AI 2026-10-01 寫的;user 2026-10-27 對確認題 Q3 回覆照 AI 建議 = 維持)。Combobox 的 DOM 量測(`packages/design-system/src/components/OverflowIndicator/overflow-tag-list.tsx` `useOverflowCount`)與 PeoplePicker 頭像堆疊的公式(`packages/design-system/src/components/PeoplePicker/people-picker.tsx`)讀同一支量尺(`combobox.tsx` `findInlineSearchMirror`),打字變寬就重算。

**作法**:外層一格 grid,裡面一顆看不見的量尺(內容 = 打的字 + 一個空白;沒有值也還沒打字時 = 提示字)與輸入框疊在同一格;量尺撐出這一格要的寬、輸入框填滿這一格;外層 `flex: 1 1 auto` —— 基準寬 = 量尺寬(決定放不放得下這一列),再吃掉這一列剩下的空間。`wrap` 已有 Tag、還沒打字時這一格閒著:基準寬 0(`flex: 1 1 0%`)、負外距抵掉前一道 Tag 間距(插入點由輸入框的 `text-indent` 補回原位),Tag 換列判斷用這一列的寬當 Tag 上限 —— 只吃剩下的空間、不參與換列,所以每顆 Tag 都撐滿一列時也不多一列空白(2026-10-28 前照量尺寬參與換列,窄欄位多一列)。**那一格的欄寬上限是整列**(`grid-template-columns: minmax(0, 100%)`):字比整列還長時框停在整列寬、輸入框自己捲動。輸入框自己不帶寬(`width: 0`、`min-width: 100%`):原生輸入框就算 `size=1` 也有約 14px 的固有寬,會被算進 flex 基準寬 —— 三顆 Tag 排滿、這一列只剩 11px 時空的輸入框就自己擠到下一列(2026-10-01 實測);不帶寬之後基準寬只剩量尺,排版時再撐滿那一格(`combobox.tsx`)。不用 JS 量字寬、不訂任何 px 常數。2026-09-30 第三輪只寫了外層 `max-w-full`:它只管得到外框,管不到隱含的 auto 欄 —— 欄寬跟著量尺(不換行)長,輸入框就跟著字長出欄位、插入點被切在欄位外(2026-10-01 實測 67 字時超出欄位 135–218px、單行全選收進 +N 之後仍超出 110px;main 上沒有這個問題);`scripts/gates/browser/searchable-menu-focus-invariant.mjs` `[typed-visible]` 另量一串比整列還長的字(框的右緣不超出欄位、框真的捲過去)。輸入框其餘樣式消費 `packages/design-system/src/components/Field/field-wrapper.tsx` `bareInputStyles`(字級與行高繼承欄位:sm/md `text-body`、lg `text-body-lg`;placeholder `text-fg-muted`;截斷省略;停用色;焦點抑制宣告),與 Select 觸發欄位內的搜尋框同一份;本元件只另加文字游標(`FIELD_TEXT_ENTRY_CURSOR`)與一列 Tag 高(`TAG_HEIGHT_PX`:與 Tag 同列、或換到下一列時,那一列都照「列數 × Tag 高」公式,`packages/design-system/src/components/Field/field-controls.spec.md`「Tag 自己的 y」)。

## `loading` 拆成兩個參數的沿革

規則留在 `combobox.spec.md`「Loading」。

| `optionsLoading?: boolean` | **選項清單**在抓(2026-09-09 改名自 `loading`) | forward 給 SelectMenu,只在選單內;**觸發點與浮層搜尋列都不轉圈** | `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「Loading」 |
歷史:2026-05-15 audit B 補 → 2026-07-04 Q3「不清空 stale options」→ 2026-09-08 兩處轉圈 → **2026-09-09 拆成兩個 prop、選項載入指示只在選單內**。

## 分組、建立新選項與空值提示字的經過

規則留在 `combobox.spec.md`「邊界案例」。

- **分組(`groups`)與浮層最小寬度(`minWidth`),2026-11-26 產品 canary 回報 C1 / C24**:兩者都原樣轉給 SelectMenu。`groups` 與選項的 `group` 欄位配對(`ComboboxOption` 繼承 `SelectMenuOption`,之前有 `group` 卻沒有 `groups`,填了等於沒用);何時分組、標題與分隔線照 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「分組（group）」。`minWidth` 只能把下限往上拉(有效下限 = max(觸發欄位寬, 15rem, minWidth)),照 select-menu.spec.md「視覺 vs 語意」。範例:`combobox.stories.tsx`「分組與浮層寬度」。
- **Empty(no search results)**:dropdown body 內渲 `emptyText`(Combobox 暴露 `emptyText` prop 並 forward 給 SelectMenu;未傳時走 SelectMenu 預設「沒有選項」;渲成一列 `MenuItem message`,與 1 筆結果等高、無最小高度、不用 `Empty`,SSOT `select-menu.spec.md`「Empty state」)——只在真的沒有任何可選時;遠端搜尋還沒打字是建議群組或「輸入關鍵字搜尋」提示列(`select-menu.spec.md`「Suggestions」)。Combobox **暴露 `creatable` / `onCreate` / `createLabel` prop 並 forward 給 SelectMenu**(2026-07-18 原記 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;搜尋非空且無完全同名既有選項時,dropdown 顯 create row `Plus + createLabel`)——邏輯/顯示/互動 SSOT 住在 SelectMenu(`select-menu.tsx#showCreate` 顯隱 / render)。(2026-09-18 起不分裝置皆生效;原本只在桌機路徑生效的限制隨原生路徑一起移除。)對齊 Ant tags / react-select Creatable([來源](https://github.com/JedWatson/react-select/blob/4b6948078684bee394e09dd8e7cdc2d7f89e0fad/packages/react-select/src/useCreatable.ts#L82-L95)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/select/index.en-US.md#L94))。
- **Empty(no value selected)**:`value=[]` 時不渲 Tag 區,欄位內距退回標準 `--field-px`(同一個 `hasTags` 判斷式)。提示文字一律是 `placeholder`(未傳時「選擇…」;舊名 `emptyPlaceholder` 2026-11-15 移除,見 `packages/design-system/src/components/Field/field-controls.spec.md`「共享 contract」(b))。**由誰顯示它,看搜尋框在哪**:
  - `searchable` + `searchIn='trigger'`:**欄位內的搜尋框恆在**,不論有無已選、浮層開或關都渲染,永遠是 Tag 區的最後一格。空值時它佔滿 Tag 區,由自己的 `placeholder` 屬性顯示同一句字(字級、顏色、左緣與上一條的 span 逐像素相同,sm / md / lg 實測 0 差異);開啟後插入點就在這裡,打字即過濾,關著時打字也會把清單打開(焦點停在觸發區本身時打字同樣 —— 焦點交給這個搜尋框、字落進來,`packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard 段,2026-10-07)。有 Tag 時接在後面、不顯示提示字(`packages/design-system/src/components/PeoplePicker/people-picker.spec.md` §E「Avatar-presence → placeholder」)。**只選「不限」時**它佔滿 Tag 區,「不限」照單選欄位的讓位做法畫在同一格(關著黑字、打開還沒打字變灰色提示且讀屏略過、一打字就讓位、字刪光回來;`packages/design-system/src/components/SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」欄位內搜尋框那一條,2026-10-07 待辦總帳 K4)—— 2026-10-01 起這裡寫「(Tag 或只選「不限」)接在後面」,畫出來是「不限 fo」(值與關鍵字同字級同色、只隔 4px),查不到 user 看過或同意的紀錄,依 DS 自己那條規則(欄位上用文字畫的值一打字就讓位)更正。狀態轉換時不換輸入框:第一次選(空 → 有值)、在清單裡取消最後一項或按最後一個 Tag 的 ×(有值 → 空)都不卸載;焦點與關鍵字照 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段與「搜尋關鍵字何時保留、何時清空」走。它不是另一個 Tab 停靠點(`tabIndex=-1`,見「禁止事項」單一鍵盤聚焦點):開啟時由 `onOpenAutoFocus` 把焦點交給它,滑鼠點它也會聚焦。開著時點它 = 點欄位:框裡有打的字不關、沒字切換(2026-12-09;2026-12-09 前它自己標成欄位的零件、點它一律只開不關);打開時後綴箭頭換成搜尋圖示 —— 兩條都住 `packages/design-system/src/components/Field/field-controls.spec.md`(「點欄位開關浮層、清除 ×、打開時焦點去哪」一、「下拉箭頭」段)。
  - 經過(2026-09-30 之前輸入框只掛在「有 Tag」那一支的四個後果,實測)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段;規則見上一條與「禁止事項」。

## 接上 `useFormValidation` 的經過

規則留在 `combobox.spec.md`「表單整合」。

`<Combobox {...form.getInputProps('tags')} />` 真的接得上(`packages/design-system/src/components/Field/form-validation.spec.md` v1 邊界 (a);待辦總帳 N82 —— 2026-10-01 前規格宣稱支援、實作卻在解構時把 `name` / `onBlur` / `onKeyDown` / `data-*` 全丟掉,規則 2 / 4 / 8 一條都到不了)。接線照 Select 的 allowlist 做法(`combobox.tsx` ComboboxProps 檔頭):
- `onBlur`:**觸發區 + 它的清單浮層 + 「+N」浮出清單 = 同一個欄位**(`packages/design-system/src/lib/composite-field-focus.ts`,待辦總帳 N83)—— 開啟時焦點搬進浮層(浮層內搜尋框 / cmdk 殼)、或按「+N」卡裡的 Tag ×(卡在另一個 portal,以 `packages/design-system/src/components/OverflowIndicator/overflow-indicator.tsx` `contentId` 認得,2026-10-07 補)都不算離開,規則 2 的驗證只在真的離開時跑一次;修前一開清單必填錯誤就長出來。哪些情形算離開一次只住 `packages/design-system/src/components/Field/form-validation.spec.md`「可執行層:`useFormValidation`」v1 邊界 (a);判準由 SelectMenu 掛(`onFieldBlur` / `fieldParts`)
- `onKeyDown`:consumer 先跑、擋了預設就不走元件導覽;規則 4 的 Esc 回復只在那一下**歸欄位**時動作(`packages/design-system/src/lib/overlay-escape.ts`):清單開著按 Esc 只關清單、值不動;清單關著、值改過 → 回復值(放在 Dialog 裡第一下回復、第二下才關;規則與出處 `ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)

## 什麼時候不用 Combobox 的舊條文

規則留在 `combobox.spec.md`「禁止事項」。

- ❌ 「多選就一律用 Combobox」——2-5 個選項且全可見時 Checkbox stack 更有效（掃視快 + 支援描述文字），Combobox 從 6+ 選項才開始划算（見「與 Checkbox stack 的分界」）

## 開著時按 Tab、彈出型別、讀屏名稱與組字的經過

規則留在 `combobox.spec.md`「單一路徑（不分裝置）」。

**Focus**:欄位外框的焦點指示(含關閉時的觸發器、自己的浮層開著時、唯讀態)照 `packages/design-system/src/components/Field/field.spec.md`「A11y 預設」Focus 段,本元件不重述(owner = `ds-canonical/references/focus-canonical.md` 規則二「Field 家族控件本身」列 + 「唯讀的 Field 控件」列)。閘:`virtual-cursor-modality-invariant.mjs` G / H 段。 觸發區(`role="combobox"` 容器)不分裝置都吃同一條規則:邊框轉色(2026-09-18 起單一路徑,原本行動路徑那顆原生 `<select>` 的 OS 系統框已不存在)。
**開著時按 Tab + 觸發區宣告的彈出型別**(2026-09-25 待辦總帳 B11「多選下拉(有全選)行為不變、只改宣告」):
(開啟時焦點落點的全家族規則住 `packages/design-system/src/components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」三;下列是本元件的落地。)`searchIn='menu'`(預設,可搜尋與否皆同)時,開啟後 DOM 焦點進到浮層,Tab / Shift+Tab 在面板裡繞圈(浮層內搜尋框(有的話)→ 清單 → 全選鈕),
觸發區宣告 `aria-haspopup="dialog"`;`searchIn='trigger'` 時焦點留在觸發區(可搜尋時在欄位內的搜尋框;它恆在,空值也一樣)、清單靠該輸入框上的 `aria-activedescendant`(沒開搜尋 = 沒有輸入框,寫在觸發區本身),
宣告 `aria-haspopup="listbox"`;Tab 照 DOM 順序走 —— 頁面上觸發區後面還有可 Tab 的元素就走到那裡、浮層隨之收起,觸發區已是頁面最後一格時會走進掛在 body 最後的浮層(清單捲動區、全選鈕)並在裡面繞圈(2026-09-30 實測;完整說明與已登記的結構工作見 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard 多選 Tab 列)。宣告與 `onOpenAutoFocus` 用同一個條件(`combobox.tsx`)。
滑鼠點選與 `Enter` 選完,焦點都不離開開啟時的落點(兩種 `searchIn` 皆同)。
**欄位內搜尋框的名字 = 欄位的名字**(2026-10-21,r1b fields N2):有 Field label 時 `aria-labelledby` 指向它、consumer `aria-label` 優先,兩者都沒有才用 `searchAriaLabel`(預設「搜尋選項」)—— 與 Select 欄位內搜尋框同一條(`packages/design-system/src/components/Select/select.spec.md`「ARIA / Pattern」)。焦點在觸發區上打字會把焦點搬進這顆輸入框(K3),名字不同就聽不出還在哪個欄位(修前:「文章標籤」→「搜尋選項」;WCAG 2.4.6 / 4.1.2)。浮層內搜尋框(`searchIn='menu'`)在浮層那一層裡,仍用 `searchAriaLabel`。
輸入法組字中的 `Enter` / 空白 / 方向鍵 / `Esc` 是在選字:觸發區 `onKeyDown` 開頭先問 `packages/design-system/src/lib/ime-composition.ts` `isImeComposing`,不開關選單、不轉送給清單;`Esc` 另有 Radix 在 document 捕獲階段那一條(只看 `event.key`,<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/use-escape-keydown/src/use-escape-keydown.tsx#L14-L19>),由浮層 `PopoverContent` 的 `onEscapeKeyDown` 經 `packages/design-system/src/lib/overlay-escape.ts` `withOverlayEscape` 擋掉(組字判斷是它的第一步;2026-10-01 前組字中按 `Esc` 仍會把選單連同關鍵字一起關掉,實測)。

## 移除觸控分支的證據表

規則留在 `combobox.spec.md`「為什麼移除原本的觸控分支」。

在此之前 Combobox 依 `(pointer: coarse)` 分流到一個隱藏原生 `<select>` 的實作。移除的依據是證據:

| 證據 | 內容 |
|---|---|
| 技術前提不成立 | 原生 `<select multiple>` 在任何裝置上都**不是下拉** —— 加了 `multiple` 瀏覽器改渲染成常駐捲動清單、沒有展開收合。所以那條路徑只能用**單選** `<select>`「一次加一個」繞,先天做不到多選選單 |
| 靜默失效 | `ComboboxProps` 46 個 prop,**20 個**在觸控路徑完全沒被讀取(沒有 rest-spread、TypeScript 不報錯、零 warning),而 36 個呼叫點正在傳。搜尋 / 全選 / 分組 / 遠端搜尋 / 可建立 /「不限」在觸控上全部無效 |
| a11y 好處沒兌現 | 該 `<select>` 的 `value` 恆為空字串、也沒有 `multiple`,輔助科技從被命名的控件上讀不到已選了什麼;已選值只活在 `<select>` 之外的 Tag 區 |
| 世界級無人這樣做 | [Base UI](https://base-ui.com/) 明文「同一元件 + `multiple`,觸控只調定位與 modal 行為」/ [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/pop-up-buttons) pop-up button「iOS 無額外考量」。[W3C APG](https://www.w3.org/WAI/ARIA/apg/) 另把「需按住 modifier 才能多選」列為不推薦,而原生 multiple 正是該模型、觸控又沒有 Ctrl/Shift |

**刻意不為觸控加大尺寸**:390px 寬下浮層實測 356px、不溢出、高度放得下;列高 32px 高於 DS 自己的
24px 地板(owner = `tokens/uiSize/uiSize.spec.md`「元件高度地板」;`patterns/overlay-surface/overlay-surface.spec.md` 只是在括號裡順帶提到這個數字,不是它的 owner —— 2026-09-24 改指真正的 owner)。為手機另訂一套
尺寸會製造第二套規格,正是這次要消滅的東西。**依據不是觸控尺寸建議**:先前這裡寫的「過 WCAG 2.2 AA
(24×24)」已於 2026-09-24 撤回 —— 本 DS 以滑鼠指標的精度為前提,不拿觸控門檻當尺寸依據
(owner = `ds-canonical/references/hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」)。

**連帶影響**:`PeoplePicker` 多人選擇內部就是包 `<Combobox>`(自己沒有原生 picker),所以它的觸控選單一併
變成同一套浮層;`DataTable` 的多選儲存格靠 `defaultOpen` / `onOpenChange` 進出編輯,這兩個 prop
在舊的觸控路徑不被消費,現在恢復作用。`Select` 當時留著原生 picker,
2026-12-22 也收成同一條(`packages/design-system/src/components/Select/select.spec.md`「單一路徑（不分裝置）」)。

**閘**:`scripts/gates/browser/combobox-single-path-invariant.mjs` —— 在 `hasTouch + isMobile`(`(pointer: coarse)`
為真)的瀏覽器 context 下確認欄位裡沒有原生 `<select>`、點下去開的是 cmdk 浮層、且搜尋 / 全選 footer /
「不限」列 / 分組分隔線都在、浮層不溢出。對照組把浮層拔掉並塞回原生 `<select>`,必須紅。
**這是全 repo 第一支會開觸控模擬的斷言型閘**(在此之前唯一會帶 `--touch` 的腳本只截圖、不做斷言,
且其 workflow 自述非 required check)。

**為什麼這些 click target 不加 `role="button" tabIndex`**: 若每個點擊區都加 `tabIndex={0}` 會搶走真正聚焦目標（combobox 容器;不分裝置只有這一個,見「單一路徑（不分裝置）」）的 tab focus，反而破壞鍵盤體驗。所以混合型控制項一律「單一鍵盤聚焦點 + 多個滑鼠點擊區」。

**結論**: Combobox 多處 `onClick` 在非 button 元素上**是經過評估的 acceptable a11y 模式**,不是需要修復的 bug。
