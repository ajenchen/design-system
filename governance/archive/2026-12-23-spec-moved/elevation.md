# elevation.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/tokens/elevation/elevation.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 拖影與跳過連結曾用半透明底

規則留在 `elevation.spec.md`「與 Surface 的配對規則」。

2026-12-11 前 TreeView 拖影與 AppShell 跳過連結寫 `bg-surface`,深色主題下底下的字透出來(BL-380 H-03)。

## HoverCard 視窗邊距曾用 12、子選單曾沒傳邊距

規則留在 `elevation.spec.md`「浮層間距（sideOffset）」。

2026-12-08 BL-352 前 HoverCard 用 12(註解寫「Radix / browser rounding 讓 visual padding 少 1-2px」—— 實測不成立:修前貼邊的卡片離視窗邊就是 12、改回 8 後就是 8,沒有少,閘 `scripts/gates/browser/overlay-placement-invariant.mjs` E 列)、子選單沒傳(= Radix 預設 0,可以貼死視窗邊),都改回此 const。

## 欄位類選單 align 兩值規則的出處

規則留在 `elevation.spec.md`「擺放」。

- **由 DS 判的(欄位類選單,2026-12-08 BL-352)**:觸發點是欄位的選單 —— SelectMenu(與經它的 Select / Combobox / PeoplePicker)、DatePicker 與區間、TimePicker —— 不開 `align` 讓使用端選,由 DS 量了判(`fieldMenuAlign`),只在 `start` / `end` 兩值裡選、不置中(出處:c41bc9cd `packages/design-system/src/components/SelectMenu/select-menu.spec.md:86`(2026-04-20 精緻化)「寬度相等時 `start` / `end` 兩種 align 呈現視覺相同；popover 寬於 trigger 時，align 差異才會顯現，並嚴格遵守 structured overlay canonical(trigger 在左 → start / 右 → end)。(SelectMenu `align` prop 僅暴露 `'start' | 'end'`,不開放底層的 `center`。)」):浮層**不比欄位寬** → `start`(與改動前逐像素相同;等寬時 start / end 看不出差別 = 上句出處;**比欄位窄**也 `start`(例:右欄撐滿的 DatePicker,日曆 246 < 欄位 288)【AI 推導 2026-12-08,BL-352】:出處只講等寬與較寬,較窄維持改動前的 start、畫面不變);**比欄位寬** → 欄位中心在容器右三分之一 → `end`(浮層右緣 = 欄位右緣),其餘 `start`(兩值規則沒有置中,中間三分之一不算「右」)。開著時浮層變寬(搜尋結果變長)會重判。SelectMenu 的 `align` 參數仍收:傳了一律照傳的值;不傳 = DS 判,量不到版面(錨點沒有寬高)時 `start`;Select / Combobox / PeoplePicker / DatePicker / TimePicker 不開。

## 左右都放不下時改擺的推導經過

規則留在 `elevation.spec.md`「擺放」。

**3. 左右兩側都放不下**(2026-12-08 BL-351 定;BL-352 起每個錨定浮層都照這一條):開在錨點左 / 右側的浮層(`side="right"` / `"left"`)挑有空間的一側長 —— 首選側放得下 → 首選側;放不下 → 對側(碰撞翻面,同改前);**左右都放不下 → 下方,再不行 → 上方**,這時 `align` 照第 2 條跟著錨點在容器裡的位置(`anchorAlign`;容器 = 上一條「DS 自動判…量的範圍」)【AI 推導 2026-12-08,BL-352:改自 BL-351 的「跟著錨點在視窗裡的位置」;錨點不在對話框 / 側板 / 浮層面板裡時容器就是視窗、與 BL-351 相同,在裡面時改量那一層(例:行事曆從「+N」清單打開的事件詳情,錨點是清單浮層裡那一列)】;**四側都放不下 → 空間最大的一側,推回視窗內、離邊 `collisionPadding`**(會蓋住錨點一部分)。「放得下」= 錨點那一側(加 `sideOffset`)到視窗邊(扣 `collisionPadding`)的距離 ≥ 浮層那一軸的長度;上下用**內文全部攤開的高**判(不是被高度上限壓過的高)。間距、邊距照上一段「浮層間距」與下方「視窗邊緣碰撞」;高度上限照「浮層高度上限」(左右側 = 視窗高 − 上下各 8、上下側 = 那一側的可用高,內文捲)。**首選側或對側放得下時畫面與改前完全相同**(交給 Radix 的 `side` / `align` / `sideOffset` 原樣),只有改前會跑出視窗的情況才換。上下側的浮層不套本條:它們的高度上限 = 那一側的可用高,本來就不會跑出視窗。

- **為什麼要 DS 自己判**:Radix 的碰撞只翻到對側、只沿對齊軸推回 —— `@radix-ui/react-popper` 1.4.1 `dist/index.mjs:149-157` 給 floating-ui 的是 `shift({ mainAxis: true, crossAxis: false, limiter: limitShift() })` 與不帶 `fallbackPlacements` 的 `flip()`(`@floating-ui/core` 1.8.0 `shift` 的 crossAxis = 擺放那一軸,不推;`flip` 的候選 = 同一軸的對側與對齊翻轉),中介層不外露。寬又不能像高那樣壓(例:行事曆事件詳情),左右都放不下時改前整塊跑出視窗(日檢視整欄寬的時段方塊左緣 −347;2026-12-08 實測,BL-351 evidence)。

- **實作**:每個錨定浮層的內容量「錨點矩形 + 浮層寬與自然高 + 視窗 + 容器」(`useOverlayPlacement`),要換一側或推回時改交給 Radix 的 `side` / `align` / `sideOffset`(推回 = 負的 `sideOffset`),其餘(上下側的高度上限、對齊軸推回)照 Radix;改擺時內容掛 `data-side-fallback="<那一側>"`。子選單的 side 被 Radix 鎖死,改交 `sideOffset` / `alignOffset`(`lockedSideOffsets`:先算出那一側在畫面上的位置、夾回視窗內,再換成鎖死那一側的位移)。開啟的那一刻(畫出來之前)判一次,之後 Radix 每次重算位置與浮層變大小時重判;判定只看錨點、寬、自然高、視窗與容器,與改到哪一側無關,不會來回跳。`coverAnchor`、`avoidCollisions={false}`、`collisionPadding` 給逐邊物件時不改擺。

- **來源**:user 2026-12-08「螢幕小的時候，事件popover感覺很容易溢出」、「行事曆事件點開的詳情好像很容易溢出視窗外面…這應該本來就是popover的SSOT?」(BL-351 evidence[0]);同日問「兩邊都放不下為何不是放在事件下？ssot?」(BL-351 evidence[3])—— 左右都放不下先開**下方**照這一句;「再不行 → 上方」與「四側都放不下 → 空間最大的一側再推回」是協調者回覆這一問時補的順序(同一條 evidence 記了回覆)【AI 推導】,「空間最大」= 那一側的距離(px)最大【AI 推導】。同日「確保浮層彈出的位置有ssot,不要漂移」→ 子選單 / HoverCard / Tooltip / DropdownMenu 也照這一條(BL-352;之前只有 Popover 本體做,其餘只翻對側)。

## Toast 與 Tooltip 進層級表的由來

規則留在 `elevation.spec.md`「疊放順序(z-index 層級表)」。

由來:Toast 與 Tooltip 原本不在任何層級規則裡(唯一的層級句只排到一般 modal `z-50`),sonner 內建的 `z-index: 999999999` 讓 Toast 蓋過一切,提示也不例外 —— 回報的是代理入口鈕的提示「問我或推走我」被 Toast 蓋住 69%(當時 Toast 疊在入口鈕上方,那個落點已撤回,見 `packages/design-system/src/components/Toast/toast.spec.md`「落點」);Toast 回到視窗預設角落之後,三則 Toast 疊起來時同一個提示仍被蓋住 23%,Dialog 右上角「關閉」的提示與 Toast 重疊時整塊被蓋。AI 2026-10-13 建議「所有提示都蓋在 Toast 上面,並把 Toast 和提示補進 DS 的層級表」,user 同日採納,原話:「確保符合世界級的設計且符合我們一致的設計語言與規範就照你建議做並自行驗證到完美無瑕」(待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` Q4 第 2 題)。

## 層級表各列與逐對裁示的變動經過

規則留在 `elevation.spec.md`「疊放順序(z-index 層級表)」。

2026-12-01 BL-099 由當時第 6 列(現第 7 列)的 `z-50` 移來 —— 在 50 時表格在頁面裡、並存對話框打開,把手畫在並存遮罩與並存本體上面;在這一列時它在表格內容(第 1 列)之上、在並存遮罩之下,表格在 Dialog / Sheet / AgentPanel 浮層裡時跟著那一層;

(2026-10-14 前還有 `fixed` 的側欄 `z-10`;Menu 改回正常排版、殼可以水平捲,不再需要疊放值 —— `packages/design-system/src/components/AppShell/app-shell.spec.md`「版面規則」§8)

(FileViewer 並存時 2026-10-14 前的不一致與對齊經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

2026-12-03 前它在第 3 列(與並存遮罩同值),並存 modal 亮著疊在它上面、露在浮層左側卻不能用;那一格是 2026-09-16 依層級表提的「z-30 才不會壓過並存 modal z-40」(`governance/planning/2026-09-06-agent-principles-v14.md` 來源總帳),被 2026-12-03 的決定取代。

(何時變浮層:`packages/design-system/src/components/AppShell/app-shell.spec.md`「版面規則」§3;2026-10-14 前層名「代理蓋板」)

修前就地渲染:祖先加 `isolation: isolate` 時 TreeView 影像 476/476 → 0/476、DataTable 拖欄位 240/240 → 0/240 點在影像上(2026-10-14 探針,被 `z-[60]` 的 Toast 清單蓋住);對話框裡拖一列,拖影 27 個取樣點只看得到 15 個(2026-12-20 本機,超出對話框的右半邊被裁掉)

| AI agent 浮層遮罩 | 並存 modal | 2026-12-03 user 對「AI agent 變成浮層時,它的遮罩要不要連並存 modal 也一起蓋住?」答「照你建議…」(第 5 列說明;BL-218)。**改動前相反**(遮罩 `z-30` < 並存 modal `z-40`) | `scripts/gates/browser/dialog-coexistence-invariant.mjs` AS3 層級 30 < 40 < 42 < 45、AS3 / AS5 像素(並存對話框取樣點被 AI agent 遮罩蓋暗;對照組把遮罩改回 `z-30` 必紅)、關掉浮層後對話框恢復亮;`scripts/gates/browser/layer-order-invariant.mjs` S5 靜態序 |

| Tooltip | 第 1–7 列 | 改動前與第 7 列(當時第 6 列)同值 `z-50`、依掛上順序;現在嚴格在上 | 靜態序;第 1 列的變數值由閘 D(同上) |

| 拖曳影像 | Tooltip | 沿用改動前(Tooltip `z-50` < dnd-kit 預設 `999`)。拖曳影像與 Tooltip 都經 portal 掛到 `body`,拖曳元件放在哪個容器裡都成立(2026-12-20 起,BL-023;修前拖曳影像就地渲染,放在 Dialog / Sheet / FileViewer / Popover / AI agent 浮層裡時被那一層封頂、Tooltip 畫在它上面) | 靜態序(表上的值);閘 S6(元件不直接寫 `<DragOverlay>`)、F(對話框裡拖一列) |

| 拖曳影像 | Toast | **改動前相反**(拖曳影像 `999` < sonner `999999999`)。改動前三者是 Tooltip(50)< 拖曳影像(999)< Toast(999999999);「Tooltip > Toast」之後兩對不可能都沿用,必須翻一對 —— 翻的是「拖曳影像 vs Toast」:拖曳影像是使用者手上正在拖的東西,與瀏覽器原生拖曳影像同一個位置 —— 原生的不畫在頁面的疊放裡,頁面上任何一層都蓋不到它(Atlassian Pragmatic drag and drop [Drag previews](https://atlassian.design/components/pragmatic-drag-and-drop/core-package/adapters/element/drag-previews):「We recommend using native drag previews where possible as they have great performance characteristics (they are not rendered on the main thread) and they can be dragged between applications」;反之自己畫的「you cannot drag the non-native drag preview outside of a browser window」)。被 Toast 蓋住 = 看不到自己正要放到哪;Toast 被它蓋住只有拖曳那幾秒,放開即恢復。拖曳影像經 portal 掛到 `body`(第 10 列),拖曳元件放在哪個容器裡都成立(2026-12-20 起,BL-023,即待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` Q4a;修前就地渲染,放在 Dialog / Sheet / FileViewer / Popover / AI agent 浮層裡時被那一層封頂(例如 `z-50`)、Toast(`z-[60]`)畫在它上面)。DataTable 的影像是來源列 / 欄的 outerHTML 複製品:修前它就畫在表格根元素外(讀不到根元素上的變數,列高由外殼的 `data-table-size` 與 `--table-standard-row` 自己帶,`data-table.tsx` 拖影外殼註解),搬到 `body` 只少了表格以外那幾層祖先的主題與密度,由外層補上(第 10 列) | 靜態序(表上的值);閘 F:對話框裡拖一列,`body` 底下放一層 Toast 列的值(`z-[60]`)蓋住拖影,拖影每個取樣點都看得到(含超出對話框的部分);對照組把拖影搬回對話框裡必紅。修前頁面層的探針(不是閘):TreeView 476/476、DataTable 拖欄位 240/240 點在影像上,祖先加 `isolation: isolate` 時兩者 0 |

| 開發量具 | Tooltip、拖曳影像、Toast | 改動前是 Tooltip(50)< 拖曳影像(999)< 量具(99999)< Toast(999999999);「Tooltip > Toast」之後必須翻一對,翻的是「量具 vs Toast」:除錯面板只在 story 開,不能被它要量的畫面蓋住。量具 vs Tooltip、量具 vs 拖曳影像沿用 | 靜態序 |

## modal 開著時 Toast 點不到的修正(BL-481)

規則留在 `elevation.spec.md`「疊放順序(z-index 層級表)」。

DS 屬 MUI 那派,理由就是上面兩句正本(BL-481 source[4]:user 問這個原則 DS 是不是早有講過 —— 有,就是這兩句)。

**改動前不一致(漂移)**:Radix modal 開著時把 body 設成 `pointer-events: none`,這個屬性會繼承,Toast 畫在遮罩上面卻點不到、滑過也不暫停,點它反而穿到遮罩、把 modal 關掉;層級閘當時只量誰畫在上面、沒量能不能點。

世界級:React Aria 把 Toast 區標成 top layer,「doesn’t dismiss overlays when clicking on it, even though it is outside」([useToastRegion.ts#L208-L214](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/toast/useToastRegion.ts#L208-L214)),點外面的判定跳過它([useInteractOutside.ts#L131-L134](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/interactions/useInteractOutside.ts#L131-L134));MUI 只靠遮罩擋,點在遮罩本身才關([useModal.ts#L146-L155](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Modal/useModal.ts#L146-L155) `event.target !== event.currentTarget` 就不關),snackbar 1400 在 modal 1300 之上([zIndex.js#L3-L11](https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/styles/zIndex.js#L3-L11))。
