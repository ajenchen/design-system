<!-- @benchmark-cited: D5 retrofit backfill 2026-06-10 — body world-class claims marked per-claim inline;對齊 token spec 家族 7/9 既有 marker 慣例(deep-audit A.0 抓漏)。 -->

# Elevation 設計原則

Elevation 定義陰影層級，區分內容層（Card）和浮層（Modal/Popover）的視覺深度。

兩個層級對應兩種「浮起高度」，用 CSS 變數實現，light / dark mode 自動切換。

**不要用 Tailwind 的 `shadow-*`**(`shadow-sm` / `shadow-md` …),改用下表的 token,寫成 `shadow-[var(--elevation-N)]`(`../utility-registry.json` 的 `elevation.allow` 就是這四種寫法):

```tsx
<div className="shadow-[var(--elevation-100)]" />
<div className="shadow-[var(--elevation-200)]" />
```

## 層級

下表的 token 欄是允許清單的來源:閘 `scripts/gates/static/token-allowlist-invariant.mjs` 驗 `elevation.allow` 逐字等於「每一個 token 寫成 `shadow-[var(token)]`」,並驗 Tailwind 預設的 `shadow-*` 名字全部被擋。

<!-- elevation-scale:start -->
| Token | 用途 | 對應元件 |
|-------|------|----------|
| `--elevation-100` | 頁面內容層，靜止 | Card 類內容容器(DS 不提供 Card 元件,有框區塊由消費者自組,見 `patterns/header-canonical/header-canonical.spec.md`「何時不用」;現行唯一 DS consumer = Slider thumb hover 陰影,per `slider.spec.md` 互動 canonical) |
| `--elevation-100-hover` | 頁面內容層，hover / 拖拽 lift | 看板卡滑過(AppShell 看板範例) |
| `--elevation-200` | 浮層，靜止 | Modal、popover、dropdown、overlay drawer |
| `--elevation-200-hover` | 浮層，hover | AI 入口鈕滑過(`../../components/AgentPanel/agent-panel-fab.spec.md`) |
<!-- elevation-scale:end -->

elevation-100 < elevation-200，數字越大浮起越高。`*-hover` 兩枚為靜止 token 的「抬升一階」變體:元素被 hover / 拖起時切換,幾何(offset / blur)不變、只加深陰影 alpha(`tokens/color/primitives.css` 定義,light / dark 各一組)。例外:Slider 把手靜止無陰影,滑過 100、按住 200。

## 與 Surface 的配對規則

| Elevation | 必須搭配 | 原因 |
|-----------|----------|------|
| `--elevation-100` | `bg-surface` | 頁面內容層，半透明可接受 |
| `--elevation-200` | `bg-surface-raised` | 浮層必須不透明，否則底層內容透出 |

```tsx
// ✅ 正確
<div className="bg-surface rounded-md shadow-[var(--elevation-100)]" />
<div className="bg-surface-raised rounded-lg shadow-[var(--elevation-200)]" />

// ❌ 錯誤——浮層用了半透明 bg-surface
<div className="bg-surface rounded-lg shadow-[var(--elevation-200)]" />
```

不只浮層外殼:帶 `--elevation-200` 的單一元素(拖影、圖表提示、跳過連結)同樣配 `bg-surface-raised`。拖影外殼只住 `../../lib/drag-visual.ts` 的 `dragGhostClass`(TreeView / DataTable / 看板範例共用);圓角照 `../radius/radius.spec.md`「四檔」的「其餘」4px,不是外殼的 8px。2026-12-11 前 TreeView 拖影與 AppShell 跳過連結寫 `bg-surface`,深色主題下底下的字透出來(BL-380 H-03)。

## 浮層間距（sideOffset）

所有從觸發元件彈出的浮層（Tooltip、Popover、SelectMenu、DropdownMenu、HoverCard、Coachmark）與觸發元件**看得到的範圍**的間距統一 **8px**（`sideOffset={8}`）—— user 2026-09-04:「按鈕的視覺=觸發事件的範圍=會觸發tooltip的範圍，而tooltip一定會跟觸發點距離8px,這就完完全全是我們icon only button的元件邏輯也是普世的設計吧？」;觸發元件靜止時版面不得比看得到的範圍大(理由與唯一出過的實例見下段)。

不因浮層類型或位置而異——一致的間距讓使用者建立穩定的空間預期。這 8px 量的是使用者**看得到的**觸發元件:Radix Popper 拿觸發元件自己的版面矩形(`getBoundingClientRect()`)當錨點,不扣祖先 `overflow` 裁掉的部分(`@radix-ui/react-popper` 的 `elements.reference = context.anchor`;`TooltipTrigger` 本身就是 `PopperAnchor`),所以觸發元件**靜止時**版面矩形必須等於看得到的範圍,否則 8px 會量在看不到的那一邊(唯一出過的實例:Sidebar 細列,2026-10-27 修,見 `../../components/Sidebar/sidebar.spec.md`「Collapsible」)。捲動造成的暫時裁切(清單捲到一半、表格最後一列被切)不在此列:捲一下就恢復,整個捲出視野時由 `hideWhenDetached` 不畫(`overlay-geometry.ts`)。

**SSOT** → `tokens/elevation/overlay-geometry.ts` exports `OVERLAY_SIDE_OFFSET = 8` / `OVERLAY_COLLISION_PADDING = 8`。所有 primitive `default` 必 import 該 const(M17 SSOT 必可傳播);Radix `sideOffset` 接 number 不接 CSS var,因此用 JS const 共用,改值只動一處全部聯動。

**視窗邊緣碰撞(邊界案例)**:浮層貼近 viewport 邊不足以容納時,Radix `avoidCollisions`(預設開)自動翻轉 / 平移,並與邊緣保持 `collisionPadding` = `OVERLAY_COLLISION_PADDING`(8px;Tooltip / Popover / DropdownMenu 與子選單 / HoverCard 皆接此 const);左右側浮層兩側都放不下時照下方「擺放」第 3 條。2026-12-08 BL-352 前 HoverCard 用 12(註解寫「Radix / browser rounding 讓 visual padding 少 1-2px」—— 實測不成立:修前貼邊的卡片離視窗邊就是 12、改回 8 後就是 8,沒有少,閘 `scripts/gates/browser/overlay-placement-invariant.mjs` E 列)、子選單沒傳(= Radix 預設 0,可以貼死視窗邊),都改回此 const。

| 8px 的例外 | sideOffset | 說明 |
|---------|-----------|------|
| Popover `coverAnchor`(蓋在錨點上) | 不適用 | 例外:浮層蓋在錨點上、中心 = 錨點中心,沒有「與觸發點的間距」;碰到視窗邊推回時仍離邊 `OVERLAY_COLLISION_PADDING`(8px)。規則 → `../../components/Popover/popover.spec.md`「蓋在錨點上(展開型)」 |
| ContextMenu 右鍵 / 長按(錨點 = 指標那一個點) | 2px | 例外:本節的 8px 量的是浮層與**觸發元件**之間,不外推到一個點;點的值照 Radix ContextMenu 預設,常數 `overlay-geometry.ts` 的 `OVERLAY_POINTER_OFFSET`(元件內部用,不進 barrel)。`Shift+F10` / 選單鍵打開時錨點是焦點元素,照本節 8px。規則與出處 → `../../components/ContextMenu/context-menu.spec.md`「開在哪裡」 |

## 擺放

錨定浮層(從觸發點彈出的 Popover、DropdownMenu 與子選單、HoverCard、Tooltip;ContextMenu、SelectMenu 與經它的 Select / Combobox / PeoplePicker、DatePicker、TimePicker、Coachmark、行事曆事件詳情都經它們)開在觸發點哪一側、怎麼對齊、放不下時怎麼改擺,**只寫在本段**(2026-12-08 BL-352 從 `../../components/Popover/popover.spec.md` 搬來並推到每個錨定浮層;元件規格只寫自己選哪一側並指回本段)。**實作只有一份**:數字與算式住 `overlay-geometry.ts`(`OVERLAY_PREFERRED_PLACEMENT`、`anchorAlign`、`fieldMenuAlign`、`sideFallbackPlacement`、`lockedSideOffsets`,純函式),量測與掛法住 `../../lib/overlay-placement.ts` `useOverlayPlacement`(每個 Radix `*Content` 都經它)。
- **來源**:user 2026-12-08「確保浮層彈出的位置有ssot,不要漂移」(接在「兩邊都放不下為何不是放在事件下？ssot?」之後);workspace 同日轉述 owner「為何 task detail 的 general info 選單不是與觸發點置右對齊?SSOT 是怎樣?」(BL-352 evidence)。

**1. 首選擺法**:使用端沒傳 `side` / `align` 時各家族的值(= 改動前各自寫在元件裡或 Radix 的預設,畫面不變),`OVERLAY_PREFERRED_PLACEMENT`:

| 家族 | side | align | 說明 |
|---|---|---|---|
| Popover(Coachmark 經它) | bottom | center | 使用端照第 2 條傳 `align` |
| DropdownMenu | bottom | start | 使用端照第 2 條傳 `align` |
| DropdownMenu 子選單 | right | start | Radix 鎖死 side(`@radix-ui/react-menu` 2.2.2 `dist/index.mjs:777` 在使用端參數之後寫 `side: "right"`),右側放不下由碰撞翻到左側 |
| HoverCard | bottom | center | 輕量浮層,不套第 2 條(見下) |
| Tooltip | top | center | 同上 |
| 欄位類選單(SelectMenu、DatePicker 與區間、TimePicker) | bottom | start | 比欄位寬時 align 照第 2 條由 DS 判 |

**2. Align 對齊(align 跟著觸發點在容器中的位置,不是自由選擇)**:

| 觸發點在容器 | `align` | 對齊行為 |
|---------------|---------|----------|
| **左側 / 左上**(page header left、sidebar filter button) | `"start"` | 浮層與觸發點左邊緣對齊,向右展開 |
| **置中**(toolbar 中央、modal 內置中按鈕) | `"center"` | 浮層與觸發點中心對齊 |
| **右側 / 右上**(page header right、設定按鈕、overflow menu) | `"end"` | 浮層與觸發點右邊緣對齊,向左展開 |

- **為什麼**:浮層通常比觸發點寬。align 錯方向會 (1) 溢出容器邊緣 / 被視窗裁切、(2) 視覺上浮層「沒黏在觸發點那一側」產生 disconnect,使用者以為兩者無關。因此觸發點靠哪邊,浮層就跟著靠哪邊。
- **適用範圍**(2026-04-20):「結構化浮層」—— Popover / DropdownMenu / Coachmark / SelectMenu(寬度通常比觸發點寬、有結構化內容)。**輕量浮層例外**:Tooltip / HoverCard 不套 —— hover 觸發、純展示、寬度隨內容,置中即可;強套觸發點位置對齊會破壞 Tooltip 與觸發點置中的輕量感。**蓋在錨點上**(Popover `coverAnchor`)不套:水平、垂直都置中於錨點(`../../components/Popover/popover.spec.md`「蓋在錨點上(展開型)」)。
- **由 DS 判的(欄位類選單,2026-12-08 BL-352)**:觸發點是欄位的選單 —— SelectMenu(與經它的 Select / Combobox / PeoplePicker)、DatePicker 與區間、TimePicker —— 不開 `align` 讓使用端選,由 DS 量了判(`fieldMenuAlign`),只在 `start` / `end` 兩值裡選、不置中(出處:c41bc9cd `../../components/SelectMenu/select-menu.spec.md:86`(2026-04-20 精緻化)「寬度相等時 `start` / `end` 兩種 align 呈現視覺相同；popover 寬於 trigger 時，align 差異才會顯現，並嚴格遵守 structured overlay canonical(trigger 在左 → start / 右 → end)。(SelectMenu `align` prop 僅暴露 `'start' | 'end'`,不開放底層的 `center`。)」):浮層**不比欄位寬** → `start`(與改動前逐像素相同;等寬時 start / end 看不出差別 = 上句出處;**比欄位窄**也 `start`(例:右欄撐滿的 DatePicker,日曆 246 < 欄位 288)【AI 推導 2026-12-08,BL-352】:出處只講等寬與較寬,較窄維持改動前的 start、畫面不變);**比欄位寬** → 欄位中心在容器右三分之一 → `end`(浮層右緣 = 欄位右緣),其餘 `start`(兩值規則沒有置中,中間三分之一不算「右」)。開著時浮層變寬(搜尋結果變長)會重判。SelectMenu 的 `align` 參數仍收:傳了一律照傳的值;不傳 = DS 判,量不到版面(錨點沒有寬高)時 `start`;Select / Combobox / PeoplePicker / DatePicker / TimePicker 不開。
- **對齊觸發區的右鍵選單也用同一支判**(`ContextMenuTrigger` 的 `anchor="trigger"`,2026-12-23):觸發點由元件自己認得,不必請使用端傳 `align`;同樣只取 `start` / `end`。
- **容器(第 2 條)**:觸發點所在的那一區 —— 頁首、工具列、一列、對話框(照上表的例子:page header、toolbar、overflow menu 是觸發點所在那一條列,「modal 內」是對話框)。使用端照它判觸發點靠哪邊、傳 `align`;下方「寫死的值」表的理由也這樣量(列尾 / 欄頭的「更多」溢出鈕 → `end`)。
- **DS 自動判欄位類選單時量的範圍**【AI 推導 2026-12-08,BL-352】:最近一層對話框 / 側板 / 浮層面板(`role="dialog"` / `"alertdialog"`:Dialog、Sheet、PopoverContent;夾在視窗內),不在任何一層裡 = 視窗(`../../lib/overlay-placement.ts` `placementContainerOf`);第 3 條改擺時的 align 用同一個量法。依據:第 2 條本文把容器與視窗分開講(「溢出容器邊緣 / 被視窗裁切」),表例「modal 內置中按鈕」= 對話框是容器。**三等分**(中心在左三分之一 start、中間 center、右三分之一 end)是 BL-351 的 AI 推導,`anchorAlign` 一支給第 2、3 條共用;欄位類選單只取兩值(上一點),中間三分之一 → `start`。
- **其他浮層由使用端照上表傳 `align`**:Popover / DropdownMenu / Coachmark 的觸發點位置由版面決定,DS 內部每一處寫死的值登記在下方「寫死的值」表並寫理由。

**3. 左右兩側都放不下**(2026-12-08 BL-351 定;BL-352 起每個錨定浮層都照這一條):開在錨點左 / 右側的浮層(`side="right"` / `"left"`)挑有空間的一側長 —— 首選側放得下 → 首選側;放不下 → 對側(碰撞翻面,同改前);**左右都放不下 → 下方,再不行 → 上方**,這時 `align` 照第 2 條跟著錨點在容器裡的位置(`anchorAlign`;容器 = 上一條「DS 自動判…量的範圍」)【AI 推導 2026-12-08,BL-352:改自 BL-351 的「跟著錨點在視窗裡的位置」;錨點不在對話框 / 側板 / 浮層面板裡時容器就是視窗、與 BL-351 相同,在裡面時改量那一層(例:行事曆從「+N」清單打開的事件詳情,錨點是清單浮層裡那一列)】;**四側都放不下 → 空間最大的一側,推回視窗內、離邊 `collisionPadding`**(會蓋住錨點一部分)。「放得下」= 錨點那一側(加 `sideOffset`)到視窗邊(扣 `collisionPadding`)的距離 ≥ 浮層那一軸的長度;上下用**內文全部攤開的高**判(不是被高度上限壓過的高)。間距、邊距照上一段「浮層間距」與下方「視窗邊緣碰撞」;高度上限照「浮層高度上限」(左右側 = 視窗高 − 上下各 8、上下側 = 那一側的可用高,內文捲)。**首選側或對側放得下時畫面與改前完全相同**(交給 Radix 的 `side` / `align` / `sideOffset` 原樣),只有改前會跑出視窗的情況才換。上下側的浮層不套本條:它們的高度上限 = 那一側的可用高,本來就不會跑出視窗。
- **為什麼要 DS 自己判**:Radix 的碰撞只翻到對側、只沿對齊軸推回 —— `@radix-ui/react-popper` 1.4.1 `dist/index.mjs:149-157` 給 floating-ui 的是 `shift({ mainAxis: true, crossAxis: false, limiter: limitShift() })` 與不帶 `fallbackPlacements` 的 `flip()`(`@floating-ui/core` 1.8.0 `shift` 的 crossAxis = 擺放那一軸,不推;`flip` 的候選 = 同一軸的對側與對齊翻轉),中介層不外露。寬又不能像高那樣壓(例:行事曆事件詳情),左右都放不下時改前整塊跑出視窗(日檢視整欄寬的時段方塊左緣 −347;2026-12-08 實測,BL-351 evidence)。
- **實作**:每個錨定浮層的內容量「錨點矩形 + 浮層寬與自然高 + 視窗 + 容器」(`useOverlayPlacement`),要換一側或推回時改交給 Radix 的 `side` / `align` / `sideOffset`(推回 = 負的 `sideOffset`),其餘(上下側的高度上限、對齊軸推回)照 Radix;改擺時內容掛 `data-side-fallback="<那一側>"`。子選單的 side 被 Radix 鎖死,改交 `sideOffset` / `alignOffset`(`lockedSideOffsets`:先算出那一側在畫面上的位置、夾回視窗內,再換成鎖死那一側的位移)。開啟的那一刻(畫出來之前)判一次,之後 Radix 每次重算位置與浮層變大小時重判;判定只看錨點、寬、自然高、視窗與容器,與改到哪一側無關,不會來回跳。`coverAnchor`、`avoidCollisions={false}`、`collisionPadding` 給逐邊物件時不改擺。
- **世界級**:同一個順序是 floating-ui `flip` 的 `fallbackAxisSideDirection: 'end'`(對側放不下再試垂直那一軸,右 / 左側先下後上)與 `fallbackStrategy: 'bestFit'`(都放不下取最合適的一側),再配 `shift({ crossAxis: true })` 推回視窗(<https://floating-ui.com/docs/flip>、<https://floating-ui.com/docs/shift>)。
- **來源**:user 2026-12-08「螢幕小的時候，事件popover感覺很容易溢出」、「行事曆事件點開的詳情好像很容易溢出視窗外面…這應該本來就是popover的SSOT?」(BL-351 evidence[0]);同日問「兩邊都放不下為何不是放在事件下？ssot?」(BL-351 evidence[3])—— 左右都放不下先開**下方**照這一句;「再不行 → 上方」與「四側都放不下 → 空間最大的一側再推回」是協調者回覆這一問時補的順序(同一條 evidence 記了回覆)【AI 推導】,「空間最大」= 那一側的距離(px)最大【AI 推導】。同日「確保浮層彈出的位置有ssot,不要漂移」→ 子選單 / HoverCard / Tooltip / DropdownMenu 也照這一條(BL-352;之前只有 Popover 本體做,其餘只翻對側)。

**4. 寫死的值**:DS 元件裡(範例 `*.stories.tsx` 與 `stories-helpers/` 除外)每個錨定浮層的 `sideOffset` / `alignOffset` / `collisionPadding` 只准讀 `overlay-geometry.ts` 的常數或函式;`side` / `align` 寫死字面值的,每一處登記在下表並寫理由(理由 = 第 2 條的哪一列,或元件規格的哪一句)。新寫死一處沒登記 → 靜態閘紅。

<!-- overlay-placement-literals:start -->
| 檔 | 元件 | 寫死的值 | 理由 |
|---|---|---|---|
| `components/AccountMenu/account-menu.tsx` | `DropdownMenuContent` | `align="end"` | 參數 `align` 的預設:帳號入口在頁首右上 → 第 2 條「右側 / 右上」;放在側欄左下的用法由使用端傳 `start` |
| `components/AgentPanel/agent-panel-fab.tsx` | `TooltipContent` | `side="top"` | `SHAPES.home`:浮動鈕在視窗右下角,下方沒有空間 → 提示開上方(= Tooltip 首選) |
| `components/AgentPanel/agent-panel-fab.tsx` | `TooltipContent` | `side="left"` | `SHAPES.dock`:收成貼在視窗右緣的把手,右側沒有空間 → 提示開左側 |
| `components/AgentPanel/agent-panel.tsx` | `PopoverContent` | `align="start"` | 對話紀錄的觸發點是面板頁首左側的標題 → 第 2 條「左側 / 左上」 |
| `components/AppShell/_board-toolbar.tsx` | `PopoverContent` | `align="end"` ×2 | 篩選、排序在看板工具列右側 → 第 2 條「右側 / 右上」 |
| `components/AppShell/_demo-helpers.tsx` | `DropdownMenuContent` | `align="start"` | 帳號選單的觸發點在側欄底部(畫面左側)→ 第 2 條「左側 / 左上」 |
| `components/Breadcrumb/breadcrumb.tsx` | `DropdownMenuContent` | `align="start"` ×2 | 收合的 … 在頁首左側的麵包屑裡 → 第 2 條「左側 / 左上」 |
| `components/Calendar/_calendar-demo.tsx` | `DropdownMenuContent` | `align="end"` | 事件詳情頁首右側的更多動作 → 第 2 條「右側 / 右上」 |
| `components/Calendar/calendar-event-detail.tsx` | `PopoverContent` | `side="right"` `align="start"` | `../../components/Calendar/calendar.spec.md`「事件詳情浮層」位置【DT-DIRECTION(定)】:開在被點那一項右側、上緣對齊(子選單擺法);放不下照第 3 條 |
| `components/Calendar/calendar-toolbar-overflow.tsx` | `DropdownMenuContent` | `align="end"` | 收合的工具列按鈕在工具列最右 → 第 2 條「右側 / 右上」 |
| `components/Calendar/calendar-toolbar.tsx` | `DropdownMenuContent` | `align="end"` | 檢視切換在行事曆工具列右側 → 第 2 條「右側 / 右上」 |
| `components/Chip/chip.tsx` | `DropdownMenuContent` | `align="end"` | 收合的 +N 在一排標籤的尾端 → 第 2 條「右側」(相對於那一排) |
| `components/Command/command-disabled-reason.tsx` | `TooltipContent` | `side="right"` | 停用原因開在選項右側,不蓋住清單裡的其他選項(輕量浮層,第 2 條不套) |
| `components/ContextMenu/context-menu.tsx` | `DropdownMenuContent` | `side="right"` `side="bottom"` `align="start"` | 指標打開:左上角貼在指標右邊(`right` + `start`,Radix ContextMenu 預設);鍵盤打開:同 DropdownMenu 首選(`bottom` + `start`);`anchor="trigger"` 時左右由 DS 量了判(第 2 條,`FieldMenuAlignScope`)——`../../components/ContextMenu/context-menu.spec.md`「開在哪裡」 |
| `components/DataTable/data-table-row-move-dialog.tsx` | `DropdownMenuContent` | `align="end"` | 列尾的更多動作 → 第 2 條「右側」(相對於那一列) |
| `components/DataTable/data-table.tsx` | `DropdownMenuContent` | `align="end"` | 欄位選單鈕在欄頭右緣 → 第 2 條「右側」(相對於那一格) |
| `components/DropdownMenu/dropdown-menu-disabled-reason.tsx` | `TooltipContent` | `side="right"` | 停用原因開在選項右側,不蓋住選單裡的其他選項(同 Command;輕量浮層,第 2 條不套) |
| `components/FileViewer/file-viewer.tsx` | `DropdownMenuContent` | `align="end"` | 更多動作在檢視器頂列右側 → 第 2 條「右側 / 右上」 |
| `components/Sidebar/sidebar.tsx` | `TooltipContent` | `side="right"` `align="center"` | 收成圖示欄的側欄貼在畫面左緣,名稱開在右側、與圖示置中(`center` = Tooltip 首選,寫出來是為了與 `side` 成對) |
| `components/Tabs/tabs-trailing.tsx` | `PopoverContent` | `align="end"` | 收合的分頁在分頁列尾端 → 第 2 條「右側」 |
| `components/Tabs/tabs-trailing.tsx` | `DropdownMenuContent` | `align="end"` | 同上(清單形式) |
| `components/TreeView/tree-view.tsx` | `DropdownMenuContent` | `align="end"` | 列尾的更多動作 → 第 2 條「右側」(相對於那一列) |
| `patterns/action-bar/toolbar.tsx` | `DropdownMenuContent` | `align="start"` | 群組溢出的收合鈕接在那一群末端,群組溢出用在沒有標題、按鈕靠左的編輯器工具列(`../../patterns/action-bar/action-bar.spec.md`「對齊方向的決定」)→ 第 2 條「左側 / 左上」;BL-633 之前的範例手排時同值 |
| `patterns/action-bar/toolbar.tsx` | `DropdownMenuContent` | `align="end"` | 末端 ⋯ 在操作列絕對末端(`../../patterns/action-bar/action-bar.spec.md`「末端溢出」)→ 第 2 條「右側 / 右上」;看板工具列的更多動作經這一處,BL-633 之前登記在 `components/AppShell/_board-toolbar.tsx` |
<!-- overlay-placement-literals:end -->

**機械檢查**:`scripts/gates/browser/overlay-placement-ssot-invariant.mjs`(靜態:每個 Radix `*Content` 的 side / align / sideOffset / collisionPadding 只從 `overlay-geometry.ts` 來、都經 `useOverlayPlacement`;DS 元件寫死的 side / align 都在上表)、`scripts/gates/browser/overlay-placement-invariant.mjs`(瀏覽器:各浮層家族在小視窗左右都放不下時整塊留在視窗內、欄位類選單在容器右側時右緣 = 欄位右緣、不比欄位寬時與改動前相同、HoverCard 貼邊離視窗 8)、`scripts/gates/browser/calendar-detail-viewport-invariant.mjs`(行事曆事件詳情 × 六種視窗)。

## 浮層開著時底下照常捲動

**錨定浮層的定位外殼一律自己一層合成圖層(`will-change: transform`),每一種螢幕解析度都一樣** —— Popover、DropdownMenu 與子選單、HoverCard、Tooltip 共用同一個外殼,寫在 `../../styles/base.css` 一處。

理由:floating-ui 只在 `devicePixelRatio >= 1.5` 時替外殼寫這個值(<https://github.com/floating-ui/floating-ui/blob/%40floating-ui/react-dom%402.1.9/packages/react-dom/src/useFloating.ts#L182>)。1 倍螢幕上外殼沒有自己的圖層,有圓角的浮層開著時,Chrome 156(macOS)實機量到底下的捲動區完全捲不動,指標離浮層很遠也一樣;外殼自己一層就恢復。外殼本來就有 `transform`,定位基準與疊放不變。代價:自己一層的內容,瀏覽器改用灰階平滑文字(<https://chromium.googlesource.com/chromium/src/+/refs/tags/156.0.8078.159/cc/layers/picture_layer_impl.cc#710>),1 倍的 Windows 螢幕上浮層裡的字邊緣會跟以前略有不同;1.5 倍以上本來就是這樣。

**機械檢查**:`scripts/gates/browser/overlay-height-cap-invariant.mjs` 每一格同時量定位外殼(1 倍螢幕)。

## 在浮層上捲動

**指標停在浮層上捲動、浮層自己沒得捲時,捲的是錨點所在的捲動區** —— 滾輪、觸控板與手指同一條;Popover(含 Select / DatePicker 等欄位浮層)、DropdownMenu 與子選單、HoverCard、Tooltip 都適用,對話框內外一樣。理由:浮層貼著錨點,在使用者眼中屬於那一塊內容;最容易遇到的是跟著選取文字走的小浮層,捲著捲著它移到指標底下,不接手畫面就停住。

- 浮層自己有東西可捲 → 先捲浮層自己,那個方向到底了就接著捲錨點所在的捲動區(同瀏覽器對巢狀捲動區的預設)。理由:視窗矮時浮層被可用高壓矮,自己常只剩一小截可捲,到底就停等於整個畫面捲不動。捲動區宣告 `overscroll-behavior: contain` 就不外流。只算指標停在那個捲動區(含它的捲軸)上;停在浮層的標題列、底列、搜尋框上,捲的是錨點所在的捲動區。
- 從錨點所在的捲動區開始的那次捲動,浮層中途移到指標底下 → 繼續捲原本那個,不改捲浮層。
- 指標停在浮層的圓角上 → 一樣捲得動。
- 指標停在浮層左緣、上緣外側不到 1px → 最多少第一下,之後捲底下的內容。理由:瀏覽器送事件與決定捲誰是兩套判定,在這條線上事件給了底下的內容、捲動卻找上浮層,不接手就永遠捲不動。除此之外指標不在浮層上時照瀏覽器的,DS 不補捲。
- **不拖慢別處的捲動**:會擋的滾輪監聽只掛在浮層自己身上,整份文件只掛不擋的;正在接手的那一次手勢(停手就拿掉)與指標停在上一條那條線上(指標一動就拿掉)例外。理由:瀏覽器遇到會擋的監聽,每一下都要先等程式跑完才捲;提示與名片跟著指標開關,掛在整份文件上等於滑到哪裡卡到哪裡(2026-12-23 Windows 實機回報)。
- 從浮層上開始的那次捲動,浮層跟著內容離開指標、底下變成捲動區以外的東西 → 照樣捲完這一次。
- 那次捲動的第一下沒得捲(偏左右、位移是 0)→ 也先接下來,後面才接得了手。整頁自己捲得動時不接,留給整頁捲。
- 使用者本來就捲不了的背景(模態浮層擋住的、`inert` 的)→ 不替他捲。
- 右鍵選單 → DS 不接手,照瀏覽器原本的:它的錨點是視窗上的一點(`../../components/ContextMenu/context-menu.spec.md`「怎麼收起」)。
- 手指落在自己管手勢的零件上(滑桿、拖曳把手)→ 歸那個零件。
- 按著 Shift 滾是橫捲,同瀏覽器。接手的捲動沒有動畫,手指放開後不再滑行。

**為什麼要 DS 自己接**:浮層畫在 `document.body` 底下,瀏覽器的捲動只沿祖先往外接,接不到錨點所在的捲動區;錨點在 Dialog / Sheet 裡時,對話框的捲動鎖還會把鎖外的捲動整個擋掉(`react-remove-scroll`,<https://github.com/theKashey/react-remove-scroll>)。實作 `../../lib/overlay-scroll-handoff.ts`,接在浮層登記處(`overlay-nesting.ts`),新的浮層登記了就有。

**機械檢查**:`scripts/gates/browser/overlay-scroll-handoff-invariant.mjs`(瀏覽器:真滾輪在四種浮層 × 對話框內與頁面內部的捲動區、浮層裡再開的浮層、圓角與邊緣、底列、清單到底之後;手指在 Popover 與 DropdownMenu 上;加上不該捲的。捲動的是整頁時照瀏覽器原本的接續,只量 DS 沒有把它擋掉)。

## 浮層高度上限

**SSOT** → `tokens/elevation/overlay-geometry.ts`(2026-11-24 收成一份;收成前的狀況 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。
全 DS 只有一條公式 `capHeight(可用高, maxHeight)`:有 `maxHeight` 取兩者小的、沒有就是可用高 —— 使用端**只能往更矮調**,傳再大也不超出可用高
(數字 = px,字串照原樣;名字與型別照 `../../../ds-canonical/references/props-naming.md`「尺寸參數」)。可用高有三種:

| 可用高 | 常數 | 誰在讀 |
|---|---|---|
| 錨定浮層:觸發點那一側到碰撞邊界的剩餘高度(Radix popper 算,已扣間距與 collisionPadding) | `OVERLAY_AVAILABLE_HEIGHT` | `PopoverContent`、`HoverCardContent`、`DropdownMenuContent`(三者都收 `maxHeight`)、`DropdownMenuSubContent`(只用可用高)、`ProfileCard`(放進 HoverCard / Popover 時) |
| Modal:所在區塊高扣上下 inset | `MODAL_AVAILABLE_HEIGHT` | `DialogContent`(收 `maxHeight`;規則與兩種高度模式的 owner → `../../components/Dialog/dialog.spec.md`「最大高度(上限)」) |
| 蓋在錨點上的浮層:視窗高扣上下各 collisionPadding(它不在錨點的哪一側,Radix 的「觸發點那一側剩多少」不適用;2026-11-24) | `OVERLAY_COVER_AVAILABLE_HEIGHT` | `PopoverContent coverAnchor`(規則 → `../../components/Popover/popover.spec.md`「蓋在錨點上(展開型)」;位置函式 `coverAnchorPosition` 同住 `overlay-geometry.ts`) |

清單型浮層的捲動區另有一個閱讀上限:半列原則 —— 最後一列切在半列(`halfRowCap`;預設值 `OVERLAY_LIST_MAX_HEIGHT`,依列的長相與尺寸;理由與 N 住 `../../components/Command/command.spec.md`「清單捲動上限(半列原則)」),
它夾的是清單捲動區,外殼照上表。清單一樣收 `maxHeight`(`CommandList` / `SelectMenu` / `Select` / `Combobox` / `PeoplePicker`;2026-11-24 起):取代半列預設,實際上限 = `capHeight(可用高, maxHeight)`,傳再大也不超出可用高。
超過上限時標題列 / 頁尾留在畫面內、只有內容區捲動 —— 中間 wrapper 的 flex 鏈規則住 `../../patterns/overlay-surface/overlay-surface.spec.md`「Viewport-aware scroll chain invariant」。

- **寫法**:消費端一律寫 inline `style.maxHeight`(Tailwind class 讀不到 TS 常數);浮層元件裡不另寫 `max-h-*`、不直接讀 `--radix-*-available-height`。
- **機械檢查**:`scripts/gates/browser/overlay-height-ssot-invariant.mjs`(靜態:浮層元件的高度上限只准從 `overlay-geometry.ts` 來)、`scripts/gates/browser/overlay-height-cap-invariant.mjs`(執行期:量夾具裡渲染出來的各種錨定浮層 —— Popover / HoverCard / DropdownMenu 與其子選單、放在 Popover 裡的 ProfileCard 的 computed `max-height` = `capHeight` 的結果,CommandList 捲動區 = 半列預設(最後一列切在半列,單行列與帶說明的兩行列各一格)或 `maxHeight`;不是全 DS 每個浮層)、`scripts/gates/browser/overlay-cover-anchor-invariant.mjs`(執行期:蓋在錨點上的浮層高 = 視窗高 − 16、標題列固定、內文自己捲)。

## 浮層共用樣式

錨定在觸發元件上的淺色浮層(Popover、選單、名片)共用。提示框類是深色(`--tooltip`);Sheet、全螢幕檢視與拖影不照這張表,圓角一律看 `../radius/radius.spec.md`「四檔」。

| 屬性 | Token | 值 |
|------|-------|-----|
| 背景 | `bg-surface-raised` | 不透明，避免底層透出 |
| 陰影 | `--elevation-200` | 浮層陰影;提示泡泡、名片與 AI 決策卡的陰影自己一層(見下) |
| 圓角 | `rounded-lg` | 8px(**Tooltip 例外 = `rounded-md` 4px**,圓角的唯一住處 `../radius/radius.spec.md`「四檔」;閘 `scripts/gates/browser/radius-usage-invariant.mjs` 照那張表量)|
| 邊框 | `border border-border` | 1px |

**蓋在捲動內容旁邊的浮層,陰影自己一層**(2026-12-23)【AI 推導 2026-12-23,依同機實測】:提示泡泡、名片、AI 決策卡用 `elevation-200-apart`,不用 `shadow-[var(--elevation-200)]`;樣子一樣。
陰影往外暈 32–48px,滑鼠停在旁邊的內容上常常就落在陰影底下;陰影跟接指標的本體同一層時,瀏覽器判不出要捲誰,每次開始捲都要等主執行緒。
上一層要是定位框才會拆開:Radix 浮層本來就有;自己寫的在外面包一層標 `data-shadow-apart` 的定位框。直接套在一般元素上,陰影照舊畫在本體上。
做法與理由 → `../../styles/base.css`「浮層陰影自己一層」;數字 → `../../components/DataTable/data-table-scroll-performance.spec.md`「捲動開始不回主執行緒」。

## 疊放順序(z-index 層級表)

全 DS **唯一一張**層級表(SSOT):`packages/design-system/src/` 裡每一處 `z-*` utility、`zIndex`、`z-index` 都登記在這裡;元件 spec 只寫自己在哪一層並指回本節(`../../components/Dialog/dialog.spec.md`「並存」段的層級句 = 本表第 3–7 列那一段)。

由來:Toast 與 Tooltip 原本不在任何層級規則裡(唯一的層級句只排到一般 modal `z-50`),sonner 內建的 `z-index: 999999999` 讓 Toast 蓋過一切,提示也不例外 —— 回報的是代理入口鈕的提示「問我或推走我」被 Toast 蓋住 69%(當時 Toast 疊在入口鈕上方,那個落點已撤回,見 `../../components/Toast/toast.spec.md`「落點」);Toast 回到視窗預設角落之後,三則 Toast 疊起來時同一個提示仍被蓋住 23%,Dialog 右上角「關閉」的提示與 Toast 重疊時整塊被蓋。AI 2026-10-13 建議「所有提示都蓋在 Toast 上面,並把 Toast 和提示補進 DS 的層級表」,user 同日採納,原話:「確保符合世界級的設計且符合我們一致的設計語言與規範就照你建議做並自行驗證到完美無瑕」(待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` Q4 第 2 題)。

**怎麼讀**:由下而上。「全域」列在整頁同一個疊放脈絡裡比大小,值逐列遞增 —— 前提是那個成員真的畫在整頁那一層:Radix 的浮層(Dialog、Sheet、FileViewer、Popover、DropdownMenu、HoverCard、Tooltip)經 portal 掛到 `body`;Toast(sonner 不經 portal,清單就地渲染在 `<Toaster>` 掛的地方)靠 `../../components/Toast/toast.spec.md`「app root 掛一次」的合約。**沒有掛到 `body`** 的成員 —— 就地渲染的 AI agent 浮層與它的遮罩(第 6、5 列;`agent-panel.tsx` 浮層註解:產品裡它的祖先(AppShell 根節點)不形成疊放脈絡)、AppShell「跳到主要內容」(第 7 列)、開發量具(第 11 列),以及 portal 到表格父元素的 DataTable 列拖曳把手(第 2 列;`data-table.tsx` `RowDragHandle`,仍在表格的祖先底下)—— 只有祖先都不形成疊放脈絡時才跟整頁比;放進自成疊放脈絡的容器(Dialog、Sheet、FileViewer、Popover、AI agent 浮層、帶 `transform` / `isolation` 的祖先)就被那一層封頂,值再大也只在那一層裡比。「局部」= 元件內的兄弟(第 1 列),或低於最低全域列的常駐框架(第 2 列;它們跟整頁比,刻意壓在所有浮層之下)。局部列的**數字**值一律 ≤ 20 —— 低於最低的全域列(30),就算漏到整頁脈絡也蓋不過任何浮層;第 1 列的**變數**值(頭像與 Tag 堆疊的 `--avatar-stack-z` / `--overflow-tag-stack-z`:= 項目數 − 索引,聚焦時 = 項目數 + 1)**沒有上限**,不受這條保護 —— 它們靠所在那一列自成疊放脈絡圈住(頭像堆疊列 `AVATAR_STACK_CLASS`、四個 Tag 列容器 `TAG_ROW_CONTAINER_CLASS`,都是 `isolate`),閘 D 在真建置逐項量。同值時後掛上的在上(DOM 順序)。成員欄寫到 `/` 結尾 = 整個資料夾;寫到檔名 = 只有那個檔(同一個檔用到兩層時各列都登記)。

| 序 | 範圍 | 層 | 值 | 成員(`packages/design-system/src/` 之下) | 說明 |
|---|---|---|---|---|---|
| 1 | 局部 | 元件內局部疊放 | `-1` `z-0` `z-1` `z-2` `z-[1]` `z-[2]` `z-[3]` `z-[4]` `z-[5]` `z-10` `z-20` `z-[var(--avatar-stack-z)]` `z-[var(--avatar-stack-z-focus)]` `z-[var(--overflow-tag-stack-z)]` `z-[var(--overflow-tag-stack-z-focus)]` `ring.zIndex` | `components/AgentPanel/agent-panel.tsx` `components/AppShell/_board-card.tsx` `components/AppShell/_board-view.tsx` `components/AppShell/app-shell.tsx` `components/Avatar/avatar.tsx` `components/Calendar/` `components/Carousel/` `components/Combobox/` `components/DataTable/data-table.tsx` `components/DataTable/data-table-interaction-layer.tsx` `components/DataTable/data-table.css` `components/DateGrid/` `components/FieldControlGroup/` `components/FileViewer/file-viewer.tsx` `components/OverflowIndicator/overflow-tag-list.tsx` `components/PeoplePicker/person-display.tsx` `components/ScrollArea/scroll-area.tsx` `components/SegmentedControl/` `components/Select/` `components/Sidebar/sidebar.tsx` `components/SplitButton/split-button.tsx` `components/Tabs/` `lib/drag-visual.ts` `patterns/horizontal-overflow/` `patterns/overlay-surface/overlay-surface.tsx` `patterns/resize-handle/` `styles/base.css` | 相鄰框線接合(FieldControlGroup、SegmentedControl 滑過 / 選中 / 聚焦各升一階;SplitButton 滑過 / 選單開著的那一半,整組 `isolate`);頭像與標籤堆疊(變數值、沒有上限,一律由那一列圈住:頭像堆疊列 `avatar.tsx` `AVATAR_STACK_CLASS`;Tag 堆疊由 `OverflowTagList` 畫,它的四個容器 —— Combobox 檢視態的 Tag 列、唯讀 / 停用欄位外框、編輯態的 Tag 區、AgentPanel 附件列 —— 都掛 `overflow-tag-list.tsx` `TAG_ROW_CONTAINER_CLASS`;兩者都是 `isolate`);欄位裡的箭頭、清除鈕、標籤;輪播與檔案檢視器的翻頁鈕;表格格線、游標環、就地編輯格;拖曳插入線;捲動提示;調整寬度把手(側欄直捲軸 `z-[2]` 疊在把手 `z-[1]` 之上,重疊那段由捲軸收);代理面板內的把手與底部抽屜;行事曆週 / 日時間格的事件方塊與「+N」方塊(`z-1`,後面的時段格不蓋住從前面畫下來的方塊)與現在時間線(`z-2`,疊在方塊上、不擋點擊;`../../components/Calendar/calendar-views.spec.md`,2026-11-29);看板範例(0.1.0-beta.160 照抄 workspace 看板)卡片的負責人頭像疊在整張卡的點擊範圍(標題鈕的 `::after`)上、黏頂的欄頭列疊在捲過去的卡片上(都是 `z-[1]`);DataTable 樹狀表第一欄的展開箭頭疊在同一格開詳情的延伸點擊範圍(連結 / 按鈕的 `::before`)上(`z-[1]`,0.1.0-beta.160 BL-258;`../../components/DataTable/data-table.spec.md`「Nested rows」的「Click 分權」);捲動區的焦點框圖層(ScrollArea 外層、AppShell 主欄與 SurfaceBody 外層的 `::after`,`z-[1]`,不接指標):疊在各自 `isolate` 的捲動內容上面,框四邊都畫得出來;ScrollArea 外層自己不圈住,捲軸的 z 值照舊跟外面的鄰居比(0.1.0-beta.168 BL-510;`../../../ds-canonical/references/focus-canonical.md`「框怎麼畫」捲動區列);浮層陰影自己那一層(`styles/base.css` `elevation-200-apart` 的 `::before`,`-1`:畫在浮層本體底下、不接指標)—— 只在上一層是定位框時才拆開,而那個框自成疊放脈絡(Radix 的框 `position: fixed` 加 transform、AI 決策卡的框 `z-10`),所以不會沉到頁面底下(0.1.0-beta.168;「浮層共用樣式」) |
| 2 | 局部 | 舞台常駐框架 | `z-10` `z-20` | `components/AgentPanel/agent-panel-fab.tsx` `components/DataTable/data-table.tsx` | 代理入口鈕(`z-20`)與拖曳時的磁吸區(`z-10`);DataTable 列拖曳把手(`z-20`,`position: fixed`,portal 到表格旁的浮層宿主;2026-12-01 BL-099 由當時第 6 列(現第 7 列)的 `z-50` 移來 —— 在 50 時表格在頁面裡、並存對話框打開,把手畫在並存遮罩與並存本體上面;在這一列時它在表格內容(第 1 列)之上、在並存遮罩之下,表格在 Dialog / Sheet / AgentPanel 浮層裡時跟著那一層;閘 `scripts/gates/browser/data-table-handle-layer-invariant.mjs`)。浮在頁面內容上,在所有浮層之下(2026-10-14 前還有 `fixed` 的側欄 `z-10`;Menu 改回正常排版、殼可以水平捲,不再需要疊放值 —— `../../components/AppShell/app-shell.spec.md`「版面規則」§8) |
| 3 | 全域 | 並存遮罩 | `z-30` | `lib/overlay-coexistence.ts` | `CoexistenceMask` 的預設層級:並存 Dialog、並存 FileViewer。AI agent 浮層的遮罩用同一支元件、層級在第 5 列(2026-12-03 前也在這一列,BL-218) |
| 4 | 全域 | 並存 modal | `z-40` | `components/Dialog/dialog.tsx` `components/FileViewer/file-viewer.tsx` `components/AppShell/app-shell-coexistence.tsx` | Dialog 與 FileViewer 傳 `persistentElements` 時的本體;AppShell 的並存定位框(`useAppShell().coexistence.portalContainer`,2026-11-28)也在這一列 —— 框帶 transform 自成疊放脈絡,傳進去的本體在這一層;並存遮罩分兩段、都是第 3 列 —— 框裡那段跟本體同一個疊放脈絡(在本體之下),框外的宿主由 `maskContainer` 那一層的另一段蓋(2026-11-29;一張遮罩傳到宿主時,宿主與框之間只要有帶 transform 的容器就疊到本體上,`../../components/Dialog/dialog.spec.md`「並存」`maskContainer`)(`../../components/AppShell/app-shell.spec.md`「Dialog / Sheet / Popover 互動」)(FileViewer 並存時 2026-10-14 前的不一致與對齊經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段) |
| 5 | 全域 | AI agent 浮層遮罩 | `z-[42]` | `components/AgentPanel/agent-panel.tsx` | AI agent 為浮層時面板底下的遮罩(同一支 `CoexistenceMask`,由 `agent-panel.tsx` 傳 z 值,舞台那段與宿主那段同一層):蓋住面板以外的一切 —— 含並存 modal(第 4 列)與 AppShell 外的 App Bar;點它只關面板、並存 modal 留著(2026-09-17 a 案)。夾在第 4、6 列之間(2026-12-03,BL-218):user 2026-09-16「且此時該agent panel底下會有滿版的遮罩」;2026-12-03 對「AI agent 變成浮層時,它的遮罩要不要連並存 modal 也一起蓋住?」(建議案 = 蓋住,點遮罩仍只關面板、並排不變)答「照你建議，目前應該只有螢幕太小的情況會收到影響，對嗎？」(「照你建議」= 採納;後半是範圍問句,答案:只在 AI agent 放不下、變浮層而且開著並存 modal 時畫面不同)。2026-12-03 前它在第 3 列(與並存遮罩同值),並存 modal 亮著疊在它上面、露在浮層左側卻不能用;那一格是 2026-09-16 依層級表提的「z-30 才不會壓過並存 modal z-40」(`governance/planning/2026-09-06-agent-principles-v14.md` 來源總帳),被 2026-12-03 的決定取代。就地渲染(同第 6 列):舞台那段是面板的兄弟、以 AppShell 根節點定位,只有祖先都不形成疊放脈絡時才跟整頁比 |
| 6 | 全域 | AI agent 浮層 | `z-[45]` | `components/AgentPanel/agent-panel.tsx` | AI agent 為浮層時的代理面板(何時變浮層:`../../components/AppShell/app-shell.spec.md`「版面規則」§3;2026-10-14 前層名「代理蓋板」) |
| 7 | 全域 | 一般 modal 與錨定浮層 | `z-50` | `components/Dialog/dialog.tsx` `components/Sheet/` `components/FileViewer/file-viewer.tsx` `components/Popover/` `components/DropdownMenu/` `components/HoverCard/` `components/AppShell/app-shell-skip-link.tsx` | Dialog(一般)、Sheet(含 AppShell 的 Menu 浮層 —— Sidebar 經 Sheet 承載,「版面規則」§9)、FileViewer(一般)的遮罩與本體;Popover(SelectMenu、Coachmark、日期與時間選擇都經它)、DropdownMenu、HoverCard;AppShell「跳到主要內容」聚焦時。同值依掛上順序:從 Dialog 裡開的選單蓋在 Dialog 上 |
| 8 | 全域 | Toast | `z-[60]` | `components/Toast/toast.tsx` | `<Toaster>` 以 `!z-[60]` 蓋掉 sonner 內建的 `999999999`(sonner 的樣式不在 cascade layer 裡,Tailwind utility 要 important 才蓋得過) |
| 9 | 全域 | Tooltip | `z-[70]` | `components/Tooltip/tooltip.tsx` `components/Tooltip/tooltip.anatomy.stories.tsx` | 所有頁面浮層之上(anatomy story 的層級欄寫給人看,也登記 —— 值必須跟元件同一個) |
| 10 | 全域 | 拖曳影像 | `999` | `lib/drag-overlay-portal.tsx` | dnd-kit `DragOverlay`(`position: fixed`,跟著指標走的那份複製品):TreeView、DataTable 與看板範例(`_board-view.tsx` 跟著指標走的那張卡,0.1.0-beta.160 照抄 workspace 看板)都經 `lib/drag-overlay-portal.tsx` `DragOverlayPortal` 畫拖影,`zIndex={999}`(= dnd-kit 預設值;沒寫的 `<DragOverlay>` 閘照已安裝的 `@dnd-kit/core` 預設值登記檢查)只寫在那一支,元件不直接寫 `<DragOverlay>`(閘 S6)。**經 portal 掛到 `body`**(2026-12-20,BL-023;`@dnd-kit/core` `core.esm.js` 的 `const DragOverlay` 本身沒有 `createPortal`,由那一支包):拖曳元件放在 Dialog / Sheet / FileViewer / Popover / AI agent 浮層裡也跟整頁比、在 Tooltip 與 Toast 之上,不被那一層裁切;外層帶原物那一區的 `data-theme` 與密度兩軸(`data-ui-size` / `data-layout-space`),拖影長相與修前就地渲染時相同(`../../../ds-canonical/references/drag-canonical.md`「共同 invariant」第 1 條)。修前就地渲染:祖先加 `isolation: isolate` 時 TreeView 影像 476/476 → 0/476、DataTable 拖欄位 240/240 → 0/240 點在影像上(2026-10-14 探針,被 `z-[60]` 的 Toast 清單蓋住);對話框裡拖一列,拖影 27 個取樣點只看得到 15 個(2026-12-20 本機,超出對話框的右半邊被裁掉) |
| 11 | 全域 | 開發量具(非產品層) | `99999` | `components/DataTable/perf-debug-overlay.tsx` | 只在 story 裡開的效能除錯面板 |

**逐對裁示**(要保證的關係;閘逐條量):

| 上 | 下 | 依據 | 怎麼驗 |
|---|---|---|---|
| Tooltip | Toast | 上段 user 採納;WCAG 2.2 SC 1.4.13 Persistent | 閘 A 入口鈕提示、閘 B Dialog 裡的提示:提示內多點 `elementFromPoint` 全命中提示 |
| AI agent 浮層遮罩 | 並存 modal | 2026-12-03 user 對「AI agent 變成浮層時,它的遮罩要不要連並存 modal 也一起蓋住?」答「照你建議…」(第 5 列說明;BL-218)。**改動前相反**(遮罩 `z-30` < 並存 modal `z-40`) | `scripts/gates/browser/dialog-coexistence-invariant.mjs` AS3 層級 30 < 40 < 42 < 45、AS3 / AS5 像素(並存對話框取樣點被 AI agent 遮罩蓋暗;對照組把遮罩改回 `z-30` 必紅)、關掉浮層後對話框恢復亮;`scripts/gates/browser/layer-order-invariant.mjs` S5 靜態序 |
| Toast | 第 1–7 列(局部、常駐框架、並存遮罩、並存 modal、AI agent 浮層遮罩、AI agent 浮層、一般 modal 與錨定浮層) | 沿用改動前(sonner 的值本來就在全部之上):Toast 是非阻斷通知,modal 開著時操作結果仍要看得到 | 閘 C:Toast 蓋在一般 Dialog 的遮罩與本體(`z-50`)、AI agent 浮層(`z-[45]`)之上;閘 E:並存 modal 本體(Dialog、FileViewer)是 `z-40`;閘 D:第 1 列的變數值都被那一列圈住;其餘由靜態序保證 |
| Tooltip | 第 1–7 列 | 改動前與第 7 列(當時第 6 列)同值 `z-50`、依掛上順序;現在嚴格在上 | 靜態序;第 1 列的變數值由閘 D(同上) |
| 拖曳影像 | Tooltip | 沿用改動前(Tooltip `z-50` < dnd-kit 預設 `999`)。拖曳影像與 Tooltip 都經 portal 掛到 `body`,拖曳元件放在哪個容器裡都成立(2026-12-20 起,BL-023;修前拖曳影像就地渲染,放在 Dialog / Sheet / FileViewer / Popover / AI agent 浮層裡時被那一層封頂、Tooltip 畫在它上面) | 靜態序(表上的值);閘 S6(元件不直接寫 `<DragOverlay>`)、F(對話框裡拖一列) |
| 拖曳影像 | Toast | **改動前相反**(拖曳影像 `999` < sonner `999999999`)。改動前三者是 Tooltip(50)< 拖曳影像(999)< Toast(999999999);「Tooltip > Toast」之後兩對不可能都沿用,必須翻一對 —— 翻的是「拖曳影像 vs Toast」:拖曳影像是使用者手上正在拖的東西,與瀏覽器原生拖曳影像同一個位置 —— 原生的不畫在頁面的疊放裡,頁面上任何一層都蓋不到它(Atlassian Pragmatic drag and drop [Drag previews](https://atlassian.design/components/pragmatic-drag-and-drop/core-package/adapters/element/drag-previews):「We recommend using native drag previews where possible as they have great performance characteristics (they are not rendered on the main thread) and they can be dragged between applications」;反之自己畫的「you cannot drag the non-native drag preview outside of a browser window」)。被 Toast 蓋住 = 看不到自己正要放到哪;Toast 被它蓋住只有拖曳那幾秒,放開即恢復。拖曳影像經 portal 掛到 `body`(第 10 列),拖曳元件放在哪個容器裡都成立(2026-12-20 起,BL-023,即待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` Q4a;修前就地渲染,放在 Dialog / Sheet / FileViewer / Popover / AI agent 浮層裡時被那一層封頂(例如 `z-50`)、Toast(`z-[60]`)畫在它上面)。DataTable 的影像是來源列 / 欄的 outerHTML 複製品:修前它就畫在表格根元素外(讀不到根元素上的變數,列高由外殼的 `data-table-size` 與 `--table-standard-row` 自己帶,`data-table.tsx` 拖影外殼註解),搬到 `body` 只少了表格以外那幾層祖先的主題與密度,由外層補上(第 10 列) | 靜態序(表上的值);閘 F:對話框裡拖一列,`body` 底下放一層 Toast 列的值(`z-[60]`)蓋住拖影,拖影每個取樣點都看得到(含超出對話框的部分);對照組把拖影搬回對話框裡必紅。修前頁面層的探針(不是閘):TreeView 476/476、DataTable 拖欄位 240/240 點在影像上,祖先加 `isolation: isolate` 時兩者 0 |
| 開發量具 | Tooltip、拖曳影像、Toast | 改動前是 Tooltip(50)< 拖曳影像(999)< 量具(99999)< Toast(999999999);「Tooltip > Toast」之後必須翻一對,翻的是「量具 vs Toast」:除錯面板只在 story 開,不能被它要量的畫面蓋住。量具 vs Tooltip、量具 vs 拖曳影像沿用 | 靜態序 |

**畫在遮罩上面的就能操作,遮罩底下的不能**(2026-12-16 修正,BL-481):modal(Dialog、Sheet、FileViewer 的一般 modal)開著時,擋外部指標的是遮罩本身 —— 遮罩底下的(頁面內容、第 1–6 列)點不到、滑過沒有反應;畫在遮罩上面的 DS 元素(Toast、Tooltip、從 modal 裡開的浮層)照常可點、可滑過(Toast 滑過暫停倒數),按它們也不算「點外面」、不關 modal。使用端疊在遮罩上的元素同樣照常可點、按了不關 —— 不是新外推,DS 既有正本早有:`../../components/Dialog/dialog.spec.md`「並存」遮罩那一條「洞裡沒有遮罩像素也沒有命中區,常駐區域照常可見可點」(遮罩只擋它畫到的地方);Toast 另有 `../../components/Toast/toast.spec.md`「落點」〔UD-H31〕user 原話「而且又不是關不掉toast」(前提是 Toast 隨處可關)。世界級兩派對照:MUI 只靠遮罩擋,疊在遮罩上的一律可點([useModal.ts#L146-L155](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Modal/useModal.ts#L146-L155)),React Aria 只豁免標了 top layer 的元素(`[data-live-announcer], [data-react-aria-top-layer]`,[ariaHideOutside.ts#L95-L100](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/ariaHideOutside.ts#L95-L100)),其餘設 inert([useModalOverlay.ts#L71-L75](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/useModalOverlay.ts#L71-L75) `shouldUseInert: true`);DS 屬 MUI 那派,理由就是上面兩句正本(BL-481 source[4]:user 問這個原則 DS 是不是早有講過 —— 有,就是這兩句)。使用端自選 modal 的 DropdownMenu / ContextMenu / Popover(`modal={true}`,`../../components/Popover/popover.spec.md`)沒有遮罩,不在本條範圍。出處 = user 2026-12-16 原話「對話框開著的時候又再出現 toast,那 toast 不是應該算是疊在對話框上面嗎？那 toast 不是應該要可以正常被點擊嗎？？到底你問我這個問題是哪裡有毛病？？？我們ds有漂移還是我有誤會你的意思？？？？」(BL-481 source[3]):上表「Toast 在第 1–7 列之上」就是畫在最上層、看得到也操作得到。**改動前不一致(漂移)**:Radix modal 開著時把 body 設成 `pointer-events: none`,這個屬性會繼承,Toast 畫在遮罩上面卻點不到、滑過也不暫停,點它反而穿到遮罩、把 modal 關掉;層級閘當時只量誰畫在上面、沒量能不能點。世界級:React Aria 把 Toast 區標成 top layer,「doesn’t dismiss overlays when clicking on it, even though it is outside」([useToastRegion.ts#L208-L214](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/toast/useToastRegion.ts#L208-L214)),點外面的判定跳過它([useInteractOutside.ts#L131-L134](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/interactions/useInteractOutside.ts#L131-L134));MUI 只靠遮罩擋,點在遮罩本身才關([useModal.ts#L146-L155](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Modal/useModal.ts#L146-L155) `event.target !== event.currentTarget` 就不關),snackbar 1400 在 modal 1300 之上([zIndex.js#L3-L11](https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/styles/zIndex.js#L3-L11))。實作 `../../lib/overlay-modal-mask.ts`:遮罩帶 `data-modal-mask`,`../../styles/base.css` 在遮罩直接掛在 body 底下時讓 body 保持可點;按下那一點遮罩在目標底下 = 目標畫在遮罩上面,不算點外面(不以「是不是 Toast」代替)。遮罩傳到 `portalContainer` 舞台時只蓋舞台,舞台外既不在遮罩上、也不在遮罩下,照舊整頁點不到(含 Toast)【AI 推導:沒有規格說舞台外該不該可操作,不擴大】。閘:`scripts/gates/browser/layer-order-invariant.mjs` C3(Toast 正中央打到 Toast、真指標滑過暫停倒數、點了 modal 還開著、遮罩底下的觸發鈕打到遮罩;`--selftest` 拿掉遮罩標記、遮罩不吃指標各自必紅)。

**什麼算 Tooltip**:只有 `Tooltip` 元件(`components/Tooltip/`;Button icon-only 自動包的也是它)。HoverCard **不是** Tooltip(`../../components/HoverCard/hover-card.spec.md`「與 Tooltip 的分界」—— HoverCard vs Tooltip 的 SSOT:內容可互動、滑鼠可移進去操作;深色外觀也一樣是 HoverCard)→ 留在第 7 列、Toast 之下。Chart 的提示是 Recharts 畫在圖表盒子裡的讀數(`../../components/Chart/chart.spec.md` frontmatter `isStructural`、「canvas + tooltip + legend 多區塊組合」),不是浮層,屬頁面內容。

**世界級對照**(一手原始碼,2026-10-13 取):

| 家 | Toast 類 | Tooltip | 順序 | 來源 |
|---|---|---|---|---|
| MUI | `snackbar: 1400` | `tooltip: 1500` | Tooltip 在上 | [`zIndex.js`](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/styles/zIndex.js) 檔頭:「We need to centralize the zIndex definitions as they work like global values in the browser.」;[文件](https://mui.com/material-ui/customization/z-index/):「a default z-index scale that has been designed to properly layer drawers, modals, snackbars, tooltips, and more」 |
| Atlassian | `flag: () => 600` | `tooltip: () => 9999`(`@atlaskit/theme@12.0.0` 是 800) | Tooltip 在上 | [`@atlaskit/theme@28.2.4` `dist/es2019/constants.js`](https://unpkg.com/@atlaskit/theme@28.2.4/dist/es2019/constants.js) `layers`;消費端 `@atlaskit/tooltip@24.4.0` `const tooltipZIndex = layers.tooltip()`、`@atlaskit/flag@19.0.1` flag-group `zIndex: layers.flag()` |
| Ant Design | message `zIndexPopupBase + CONTAINER_MAX_OFFSET + 10`(2010)、notification `+ 50`(2050) | `zIndexPopupBase + 70`(1070) | **Toast 在上**(反例) | [`antd@6.6.6` `es/message/style/index.js`](https://unpkg.com/antd@6.6.6/es/message/style/index.js)、[`es/notification/style/index.js`](https://unpkg.com/antd@6.6.6/es/notification/style/index.js)、[`es/tooltip/style/index.js`](https://unpkg.com/antd@6.6.6/es/tooltip/style/index.js)、[`es/_util/hooks/useZIndex.js`](https://unpkg.com/antd@6.6.6/es/_util/hooks/useZIndex.js)(`CONTAINER_MAX_OFFSET` = 100 × 10);`zIndexPopupBase: 1000`([`es/theme/themes/seed.js`](https://unpkg.com/antd@6.6.6/es/theme/themes/seed.js)) |
| Polaris | `.Polaris-Frame-ToastManager` `--p-z-index-12`(520) | `.Polaris-PositionedOverlay` `--p-z-index-2`(400) | **Toast 在上**(反例) | [`@shopify/polaris@13.9.5` `build/esm/styles.css`](https://unpkg.com/@shopify/polaris@13.9.5/build/esm/styles.css) |
| Carbon | toast 不設 z-index(consumer 自放) | `floating: 6000`(< `modal: 9000`) | 未定義 | [`@carbon/styles@1.117.0` `scss/utilities/_z-index.scss`](https://unpkg.com/@carbon/styles@1.117.0/scss/utilities/_z-index.scss) |

**為什麼選 Tooltip 在上**(兩家對兩家,不是投票):Tooltip 只在使用者**此刻指著 / 聚焦**某個東西時出現、移開就收;Toast 是系統主動丟出、自己會消失。[WCAG 2.2 SC 1.4.13](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html) 要求滑過 / 聚焦出現的內容「remains visible until the hover or focus trigger is removed, the user dismisses it, or its information is no longer valid」—— 被 Toast 蓋住就不是 visible;反過來,Toast 被提示蓋住只有使用者自己指著的那一下,移開即恢復。對齊 MUI([`zIndex.js`](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/styles/zIndex.js))、Atlassian([`@atlaskit/theme` `layers`](https://unpkg.com/@atlaskit/theme@28.2.4/dist/es2019/constants.js));Ant([`tooltip/style`](https://unpkg.com/antd@6.6.6/es/tooltip/style/index.js))、Polaris([`styles.css`](https://unpkg.com/@shopify/polaris@13.9.5/build/esm/styles.css))的反例記在上表。

**規則**:

- 新增任何 z-index 先查本表:有同用途的列 → 用那列的值、把檔案登記成那列的成員;沒有 → 先在本表加列(全域列要說得出它夾在哪兩列之間、為什麼),再寫程式。不在元件裡發明新值。
- 局部列的**數字**值 ≤ 20(變數值見下兩條);全域列逐列遞增、每列一個值。
- 第三方元件內建的全域值一律登記在對應列:要嘛由 DS 以本表的值蓋掉(sonner `999999999` → Toast 列 `!z-[60]`),要嘛本表直接採用、在呼叫處寫明(dnd-kit `DragOverlay` 預設 `999` → 拖曳影像列)。沒寫 `zIndex` 的 `<DragOverlay>` 閘照 dnd-kit 預設值登記檢查。
- 局部列用**變數**(值由項目數決定、沒有上限)時,那一列必須自成疊放脈絡(`isolate`)把它圈住,並把容器的 class 收成一個常數讓每個容器都消費(`AVATAR_STACK_CLASS`、`TAG_ROW_CONTAINER_CLASS`);新的變數值先加進閘 D 的清單(`scripts/gates/browser/layer-order-invariant.mjs` `CONTAINED_LOCAL`),否則 S4 紅。
- 全域列的成員若**就地渲染**(不經 portal),它的值只在祖先都不形成疊放脈絡時才跟整頁比 —— 在說明欄寫出這個條件與放進容器時的結果(第 5、6 列)。

閘:`scripts/gates/browser/layer-order-invariant.mjs` —— S 靜態:全 DS 每一處 z 值(utility、`zIndex` 物件鍵 / 簡寫 / JSX 屬性、`style.zIndex =`、`setProperty('z-index', …)`、字串與樣板裡的 CSS `z-index:`、沒寫 `zIndex` 的 `<DragOverlay>`)都登記在本表、成員與值都還在用(不過期)、全域列遞增、局部數字 ≤ 20、局部的非數字值只能是閘 D 量過的變數或已知有界的運算式(`CONTAINED_LOCAL`)、拖曳影像 > Tooltip > Toast > 第 3–7 列(表上的值;AI agent 浮層遮罩夾在並存 modal 與 AI agent 浮層之間)、`<DragOverlay>` 只寫在 `lib/drag-overlay-portal.tsx`(S6);R 真建置:A 入口鈕提示、B Dialog 裡的提示蓋在 Toast 上,C Toast 蓋在一般 Dialog 與 AI agent 浮層上,D 每一顆用變數疊放的頭像 / Tag(Combobox 檢視 / 唯讀 / 停用 / 編輯、AgentPanel 附件列、PeoplePicker 頭像堆疊、DataTable 標籤格),所在那一列都自成疊放脈絡,E 並存 modal 的本體(Dialog 與 FileViewer 傳 `persistentElements`)是 `z-40`、一般 FileViewer 是 `z-50`,F 對話框裡拖一列:拖影掛在 `body` 底下,蓋在 Toast 那一層上,也沒被對話框裁掉;`--selftest` 注入未登記的值、未登記的檔、打亂的表(含拖曳影像壓到 Tooltip 之下)、局部列塞沒量過的變數、同一個未登記值換六種非 utility 寫法、未登記的檔放沒寫 `zIndex` 的 `<DragOverlay>`、元件裡直接寫 `<DragOverlay>`(S6)、把 Toast 釘回 sonner 的 `999999999`、把 Toast 壓到 `44`、在頁面上拿掉 Tag / 頭像列的 `isolate`、把並存 FileViewer 的本體改回 `z-50`、把拖影搬回對話框裡(F),各自必紅。

## 產品怎麼寫疊放(2026-12-22)

上面那張表管 DS 自己的程式。這一段給產品用。user 2026-12-22 決定,原話:「第四題可以照你建議，但消費者要有足夠的客製化空間」。他同意的建議是:「同一塊內容裡的小疊放可以自己寫；蓋住整頁的只能用 DS 浮層元件」。

| 你要做的 | 怎麼寫 |
|---|---|
| 同一塊內容裡疊幾層:角標、固定表頭、插入線、卡片上的遮罩 | 外層容器加 `isolate`,裡面幾層、多大的數字都行。沒有 `isolate` 就用 20 以內 |
| 浮在頁面上、在所有浮層底下:自己的懸浮按鈕、固定工具列 | `fixed` 或 `sticky`,配 20 以內的值 |
| 蓋住整頁:選單、面板、對話框、教學 | 放進 `Popover`、`Dialog`、`Sheet`、`DropdownMenu`、`HoverCard`、`Coachmark`。裡面的內容和疊放完全自由,只有它在整頁排第幾層由 DS 管 |
| 拖曳時跟著指標的影像 | dnd-kit 的 `<DragOverlay>`,用它的預設值 `999`(上表第 10 列) |
| 上面都不合用,真的要自己蓋整頁,例如全頁編輯器 | 照上表挑一個值,在那一行、上一行,或整個元素的上一行寫 `@layer-allow: <蓋住什麼、為什麼 DS 浮層不合用>`,檢查就放行 |

```tsx
// 同一塊裡自由疊:外面有 isolate,99 只在這張卡裡比大小
<div className="relative isolate">
  <img … />
  <span className="absolute right-0 top-0 z-[99]">新</span>
</div>

// 例外:寫理由就放行
{/* @layer-allow: 全頁編輯器要蓋過 AI agent 浮層,又要讓 DS 的選單開在上面 */}
<div className="fixed inset-0 z-[46] bg-canvas">…</div>
```

- **`isolate` 為什麼夠用**:它讓裡面的數字只在裡面比大小,再大也蓋不到外面的選單。外層已經是 `fixed`、`sticky` 或有自己的 z 值時,效果相同,不用再加。
- **經 portal 掛出去的不算在容器裡**:`createPortal` 的內容會離開外層,照「蓋住整頁」那一列。
- **別改 DS 浮層自己的層級**:`<PopoverContent className="z-[70]">` 會打亂整頁的順序。只有從自己寫的更高一層打開、不改會被蓋住時才改,並寫 `@layer-allow:` 理由。
- **拆到別的檔的元件**:檢查一次只看一個檔,看不到外層的 `isolate`。在那個元件自己的最外層加 `isolate`。最外層是浮層零件(`DialogBody`、`SheetHeader`、`DropdownMenuItem` 這類)就不用加。
- **CSS 檔看選擇器的上下層**:`.card .badge`、`.card > .badge`、`.card__badge`、`.card::after` 都算在 `.card` 裡。`.card-badge` 看不出在誰裡面,改寫成前面幾種,或用 20 以內。

世界級做法相近:Atlassian 的 [`no-global-z-index`](https://atlassian.design/components/eslint-plugin-design-system/usage) 不准寫 10 以上,全頁的順序交給浮層元件;MUI 的 [z-index 表](https://mui.com/material-ui/customization/z-index/) 也把整頁的層級集中在一處。本 DS 比 Atlassian 寬:有 `isolate` 就不限數字,寫了理由也放行。

閘:`../../../ds-canonical/hooks/check_consumer_app_invariants.sh` 的 C32(寫入當下與 `npm run governance:check` 同一支)。看同一個檔裡寫死的數字,含這個檔有用到的常數與條件式。算出來的值、另一支函式回傳的 class、`el.style.zIndex = …` 不判。只匯出、這個檔沒用到的,同時寫了 `fixed` 才判。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `app-shell.spec.md`
- `calendar.spec.md`
- `coachmark.spec.md`
- `command.spec.md`
- `data-table.spec.md`
- `dialog.spec.md`
- `hover-card.spec.md`
- `motion.spec.md`
- `overlay-surface.spec.md`
- `popover.spec.md`
- `radius.spec.md`
- `slider.spec.md`
- `toast.spec.md`
- `tooltip.spec.md`
