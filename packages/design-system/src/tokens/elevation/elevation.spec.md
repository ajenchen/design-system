<!-- @benchmark-cited: D5 retrofit backfill 2026-06-10 — body world-class claims marked per-claim inline;對齊 token spec 家族 7/9 既有 marker 慣例(deep-audit A.0 抓漏)。 -->

# Elevation 設計原則

Elevation 定義陰影層級，區分內容層（Card）和浮層（Modal/Popover）的視覺深度;浮層的間距、擺放、高度上限,以及全 DS 的疊放順序(z-index)也住在本檔。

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
| `--elevation-100-hover` | 頁面內容層，滑過 | 看板卡滑過(AppShell 看板範例) |
| `--elevation-200` | 浮層，靜止 | Modal、popover、dropdown、overlay drawer |
| `--elevation-200-hover` | 浮層，hover | AI 入口鈕滑過(`../../components/AgentPanel/agent-panel-fab.spec.md`) |
<!-- elevation-scale:end -->

elevation-100 < elevation-200，數字越大浮起越高。`*-hover` 兩枚是靜止 token 的「抬升一階」:元素被滑過時切換,幾何不變、只加深陰影。拖起來跟著指標走的那一份(拖影)不用這兩枚,帶 `--elevation-200`(下方「與 Surface 的配對規則」)。例外:Slider 把手靜止無陰影,滑過 100、按住 200。

陰影的值(唯一住處 `../color/primitives.css`,淺色 / 深色各一組,切主題時自動換;深色主題主要靠底色分出層次,陰影是輔助):

| Token | 幾何 | 淺色主題的黑 | 深色主題的黑 |
|---|---|---|---|
| `--elevation-100` | `0 8px 16px` | 2% | 9% |
| `--elevation-100-hover` | `0 8px 16px` | 4% | 15% |
| `--elevation-200` | `0 16px 32px` | 4% | 25% |
| `--elevation-200-hover` | `0 16px 32px` | 6% | 45% |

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

不只浮層外殼:帶 `--elevation-200` 的單一元素(拖影、圖表提示、跳過連結)同樣配 `bg-surface-raised`。只看淺色主題看不出錯:`bg-surface` 在淺色是純白,在深色是 8% 白,底下的字會透出來。拖影外殼只住 `../../lib/drag-visual.ts` 的 `dragGhostClass`(TreeView / DataTable / 看板範例共用);圓角照 `../radius/radius.spec.md`「四檔」的「其餘」4px,不是外殼的 8px。

## 浮層間距（sideOffset）

所有從觸發元件彈出的浮層（Tooltip、Popover、SelectMenu、DropdownMenu、HoverCard、Coachmark）與觸發元件**看得到的範圍**的間距統一 **8px**（`sideOffset={8}`）,不因浮層類型或位置而異——一致的間距讓使用者建立穩定的空間預期。user 2026-09-04:「按鈕的視覺=觸發事件的範圍=會觸發tooltip的範圍，而tooltip一定會跟觸發點距離8px,這就完完全全是我們icon only button的元件邏輯也是普世的設計吧？」

- **觸發元件靜止時,版面矩形必須等於看得到的範圍**:Radix 拿觸發元件自己的版面矩形當錨點,不扣祖先 `overflow` 裁掉的部分;版面比看得到的大,8px 就量在看不到的那一邊(實例:`../../components/Sidebar/sidebar.spec.md`「Collapsible」的細列)。
- 捲動造成的暫時裁切(清單捲到一半、表格最後一列被切)不在此列:捲一下就恢復,整個捲出視野時由 `hideWhenDetached` 不畫(`overlay-geometry.ts`)。

**SSOT** → `tokens/elevation/overlay-geometry.ts` 的 `OVERLAY_SIDE_OFFSET = 8` / `OVERLAY_COLLISION_PADDING = 8`。每個浮層元件的預設都 import 這兩個常數,不另寫數字(Radix `sideOffset` 只收數字、不收 CSS 變數,所以用 JS 常數共用)。

**視窗邊緣碰撞(邊界案例)**:浮層貼近 viewport 邊不足以容納時,Radix `avoidCollisions`(預設開)自動翻轉 / 平移,並與邊緣保持 `collisionPadding` = `OVERLAY_COLLISION_PADDING`(8px;Tooltip / Popover / DropdownMenu 與子選單 / HoverCard 皆接此 const);左右側浮層兩側都放不下時照下方「擺放」第 3 條。上下翻只在打開時、內容變多放不下時、位置變了時發生,見下方「擺放」的「打開後不換邊」。

| 8px 的例外 | sideOffset | 說明 |
|---------|-----------|------|
| Popover `coverAnchor`(蓋在錨點上) | 不適用 | 例外:浮層蓋在錨點上、中心 = 錨點中心,沒有「與觸發點的間距」;碰到視窗邊推回時仍離邊 `OVERLAY_COLLISION_PADDING`(8px)。規則 → `../../components/Popover/popover.spec.md`「蓋在錨點上(展開型)」 |
| ContextMenu 右鍵 / 長按(錨點 = 指標那一個點) | 2px | 例外:本節的 8px 量的是浮層與**觸發元件**之間,不外推到一個點;點的值照 Radix ContextMenu 預設,常數 `overlay-geometry.ts` 的 `OVERLAY_POINTER_OFFSET`(元件內部用,不進 barrel)。`Shift+F10` / 選單鍵打開時錨點是焦點元素,照本節 8px。規則與出處 → `../../components/ContextMenu/context-menu.spec.md`「開在哪裡」 |

## 擺放

錨定浮層(從觸發點彈出的 Popover、DropdownMenu 與子選單、HoverCard、Tooltip;ContextMenu、SelectMenu 與經它的 Select / Combobox / PeoplePicker、DatePicker、TimePicker、Coachmark、行事曆事件詳情都經它們)開在觸發點哪一側、怎麼對齊、放不下時怎麼改擺,**只寫在本段**;元件規格只寫自己選哪一側並指回本段。**實作只有一份**:數字與算式住 `overlay-geometry.ts`(`OVERLAY_PREFERRED_PLACEMENT`、`anchorAlign`、`fieldMenuAlign`、`sideFallbackPlacement`、`verticalSide`、`lockedSideOffsets`,純函式),量測與掛法住 `../../lib/overlay-placement.ts` `useOverlayPlacement`(每個 Radix `*Content` 都經它)。
- **來源**:user 2026-12-08「確保浮層彈出的位置有ssot,不要漂移」;workspace 同日轉述 owner「為何 task detail 的 general info 選單不是與觸發點置右對齊?SSOT 是怎樣?」 → 欄位類選單改由 DS 量了判(第 2 條)。
- **開著時觸發元素被推走,浮層跟著它**(2026-12-26,BL-1359)【AI 推導】:上方多了一行、旁邊的面板打開、觸發元素在捲動區裡只露出一部分,都算。Radix 預設的跟法靠瀏覽器通知,觸發元素只露一部分、整塊被推時收不到,浮層留在原地 → DS 另外看它露出來的那一塊(`../../lib/watch-shift.ts` `followShift`):被推時才逐格重算,停了就不讀;只叫到這一個浮層,產品自己聽的 `resize` 不會被叫。例外:右鍵選單自己跟(`../../components/ContextMenu/context-menu.spec.md`「開在哪裡」)。
  - 別家怎麼做(原始碼,2026-12-26 取):四家裡只有 Floating UI 做了「被內容推走也跟」:預設靠瀏覽器通知(`layoutShift`,[autoUpdate.ts#L33-L38](https://github.com/floating-ui/floating-ui/blob/799dfa3c01a50f6e777ea5bf543e5d9865f4cc9c/packages/dom/src/autoUpdate.ts#L33-L38))、另給每個影格看(`animationFrame`,[#L39-L44](https://github.com/floating-ui/floating-ui/blob/799dfa3c01a50f6e777ea5bf543e5d9865f4cc9c/packages/dom/src/autoUpdate.ts#L39-L44)),本 DS 用前者、自己補它收不到的那一種。另外三家都不跟:Ant Design 在捲動、視窗縮放與觸發元素變大小時重算([useWatch.ts#L15-L35](https://github.com/react-component/trigger/blob/347c1df6d3261e136a5669dd153156bcb59740fd/src/hooks/useWatch.ts#L15-L35)、[index.tsx#L799](https://github.com/react-component/trigger/blob/347c1df6d3261e136a5669dd153156bcb59740fd/src/index.tsx#L799));MUI 用 Popper.js([BasePopper.tsx](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Popper/BasePopper.tsx#L193)),只聽捲動與視窗縮放([eventListeners.js#L17-L31](https://github.com/floating-ui/floating-ui/blob/92195083958c9496988ed4526b82b75b7256b5a4/src/modifiers/eventListeners.js#L17-L31));React Aria 在視窗縮放、浮層或觸發元素變大小時重算,外層捲動區一捲就收起,因為不收「its position would be incorrect」([useOverlayPosition.ts#L328-L341](https://github.com/adobe/react-spectrum/blob/5b5b089cd856dbf76a2b893fb75a588fb381838c/packages/react-aria/src/overlays/useOverlayPosition.ts#L328-L341)、[#L388-L394](https://github.com/adobe/react-spectrum/blob/5b5b089cd856dbf76a2b893fb75a588fb381838c/packages/react-aria/src/overlays/useOverlayPosition.ts#L388-L394))。

**1. 首選擺法**(`OVERLAY_PREFERRED_PLACEMENT`):使用端沒傳 `side` / `align` 時各家族的值:

| 家族 | side | align | 說明 |
|---|---|---|---|
| Popover(Coachmark 經它) | bottom | center | 使用端照第 2 條傳 `align` |
| DropdownMenu | bottom | start | 使用端照第 2 條傳 `align` |
| DropdownMenu 子選單 | right | start | Radix 鎖死 side,傳了也無效(`@radix-ui/react-menu` 2.3.1 `dist/index.mjs:797`),右側放不下由碰撞翻到左側 |
| HoverCard | bottom | center | 輕量浮層,不套第 2 條(見下) |
| Tooltip | top | center | 同上 |
| 欄位類選單(SelectMenu、DatePicker 與區間、TimePicker) | bottom | start | 比欄位寬時 align 照第 2 條由 DS 判 |

- **複選欄位裡的標籤**(Tag 放不下時的全文;單選由整個欄位出,清單開著時不出):清單正開在欄位上方 → 提示首選改成下方,不蓋清單。兩種情況照舊、會蓋到清單靠近欄位的一小段(一到兩行字):欄位內打字的地方在這顆標籤下面(換行、不是最後一列)→ 留在上方,不蓋正在打的字;貼近視窗上緣或下緣,只剩清單那一側放得下【AI 判斷 2026-12-27】。

**2. Align 對齊(align 跟著觸發點在容器中的位置,不是自由選擇)**:

| 觸發點在容器 | `align` | 對齊行為 |
|---------------|---------|----------|
| **左側 / 左上**(page header left、sidebar filter button) | `"start"` | 浮層與觸發點左邊緣對齊,向右展開 |
| **置中**(toolbar 中央、modal 內置中按鈕) | `"center"` | 浮層與觸發點中心對齊 |
| **右側 / 右上**(page header right、設定按鈕、overflow menu) | `"end"` | 浮層與觸發點右邊緣對齊,向左展開 |

- **為什麼**:浮層通常比觸發點寬。align 錯方向會溢出容器邊緣 / 被視窗裁切,而且浮層看起來沒黏在觸發點那一側,使用者以為兩者無關;所以觸發點靠哪邊,浮層就跟著靠哪邊。
- **適用範圍**:「結構化浮層」—— Popover / DropdownMenu / Coachmark / SelectMenu(寬度通常比觸發點寬、有結構化內容)。**輕量浮層例外**:Tooltip / HoverCard 不套 —— hover 觸發、純展示、寬度隨內容,置中即可;強套觸發點位置對齊會破壞 Tooltip 與觸發點置中的輕量感。**蓋在錨點上**(Popover `coverAnchor`)不套:水平、垂直都置中於錨點(`../../components/Popover/popover.spec.md`「蓋在錨點上(展開型)」)。
- **由 DS 判的(欄位類選單)**:觸發點是欄位的選單 —— SelectMenu(與經它的 Select / Combobox / PeoplePicker)、DatePicker 與區間、TimePicker —— 不開 `align` 讓使用端選,由 DS 量了判(`fieldMenuAlign`),只在 `start` / `end` 兩值裡選、不置中(兩值規則的出處:2026-04-20 的 SelectMenu 規格「popover 寬於 trigger 時，align 差異才會顯現」、trigger 在左 → start / 右 → end):
  - 浮層**不比欄位寬** → `start`。等寬時 start / end 看不出差別;比欄位窄也 `start`(例:右欄撐滿的 DatePicker,日曆 246 < 欄位 288)【AI 推導 2026-12-08,BL-352】。
  - 浮層**比欄位寬** → 欄位中心在容器右三分之一 → `end`(浮層右緣 = 欄位右緣),其餘 `start`(中間三分之一不算「右」)。開著時浮層變寬(搜尋結果變長)會重判。
  - SelectMenu 的 `align` 參數仍收:傳了一律照傳的值;不傳 = DS 判,量不到版面(錨點沒有寬高)時 `start`。Select / Combobox / PeoplePicker / DatePicker / TimePicker 不開這個參數。
- **對齊觸發區的右鍵選單也用同一支判**(`ContextMenuTrigger` 的 `anchor="trigger"`):觸發點由元件自己認得,不必請使用端傳 `align`;同樣只取 `start` / `end`。
- **容器(第 2 條)**:觸發點所在的那一區 —— 頁首、工具列、一列、對話框(照上表的例子:page header、toolbar、overflow menu 是觸發點所在那一條列,「modal 內」是對話框)。使用端照它判觸發點靠哪邊、傳 `align`;下方「寫死的值」表的理由也這樣量(列尾 / 欄頭的「更多」溢出鈕 → `end`)。
- **DS 自動判欄位類選單時量的範圍**【AI 推導 2026-12-08,BL-352】:最近一層對話框 / 側板 / 浮層面板(`role="dialog"` / `"alertdialog"`:Dialog、Sheet、PopoverContent;夾在視窗內),不在任何一層裡 = 視窗(`placementContainerOf`);第 3 條改擺時的 align 用同一個量法。依據:第 2 條把容器與視窗分開講(「溢出容器邊緣 / 被視窗裁切」),表例「modal 內置中按鈕」= 對話框是容器。**三等分**(中心在左三分之一 start、中間 center、右三分之一 end)是 AI 推導,`anchorAlign` 一支給第 2、3 條共用;欄位類選單只取兩值,中間三分之一 → `start`。
- **其他浮層由使用端照上表傳 `align`**:Popover / DropdownMenu / Coachmark 的觸發點位置由版面決定,DS 內部每一處寫死的值登記在下方「寫死的值」表並寫理由。

**3. 左右兩側都放不下**(每個錨定浮層都照這一條):開在錨點左 / 右側的浮層(`side="right"` / `"left"`)照下面的順序,挑第一個放得下的位置:

1. 首選側。
2. 對側(左右翻面)。
3. 下方,再不行上方。這時 `align` 照第 2 條跟著錨點在容器裡的位置(`anchorAlign`;容器 = 上一條「DS 自動判…量的範圍」,例:行事曆從「+N」清單打開的事件詳情,容器是那一層清單浮層)【AI 推導】。
4. 四側都放不下 → 空間最大(那一側的距離 px 最大)的一側,整塊推回視窗內、離邊 `collisionPadding`(會蓋住錨點一部分);那一側是上方或下方也一樣,不會為了不蓋錨點把內文壓矮【AI 推導】。另一軸:推回上方或下方時 `align` 同第 3 步,推回左右側時照原本的 `align`。

- 「放得下」= 錨點那一側(加 `sideOffset`)到視窗邊(扣 `collisionPadding`)的距離 ≥ 浮層那一軸的長度;上下用**內文全部攤開的高**判,不是被可用高壓過的高;使用端自己給了更矮的 `maxHeight` 就照它(換到哪一側都一樣矮)【AI 推導】。
- 間距、邊距照上一段「浮層間距」與「視窗邊緣碰撞」;高度上限照「浮層高度上限」,從擺好之後的位置量:左右側與第 4 步都是視窗高 − 上下各 8,內文比這還高才壓矮、內文捲;第 3 步的上下側本來就放得下全部內文,不會壓。
- 第 1、2 步放得下時交給 Radix 的 `side` / `align` / `sideOffset` 原樣,畫面與只用 Radix 時完全相同;只有會跑出視窗的情況才換。
- 首選就是上下側的浮層(`side="bottom"` / `"top"`)不套本條:它們的高度上限 = 那一側的可用高、內文捲,本來就不會跑出視窗。打開後換不換邊照下面「打開後不換邊」。
- **為什麼要 DS 自己判**:Radix 的碰撞只翻到對側、只沿對齊軸推回(`@radix-ui/react-popper` 1.5.1 `dist/index.mjs:174-183`:`flip()` 不帶 `fallbackPlacements`;`shift` 要 `collisionStrategy` 設成 `shift` 才推另一軸,那時又不翻面),其餘中介層不外露;寬又不能像高那樣壓,左右都放不下時整塊會跑出視窗(例:行事曆日檢視整欄寬的時段方塊,詳情左緣 −347)。
- **實作**(`useOverlayPlacement`,何時量、怎麼換算寫在檔頭):改擺時內容掛 `data-side-fallback="<那一側>"`。`coverAnchor`、`avoidCollisions={false}`、`collisionPadding` 給逐邊物件時不改擺。
- **世界級**:同一個順序是 floating-ui `flip` 的 `fallbackAxisSideDirection: 'end'`(對側放不下再試垂直那一軸,右 / 左側先下後上)與 `fallbackStrategy: 'bestFit'`(都放不下取最合適的一側),再配 `shift({ crossAxis: true })` 推回視窗(<https://floating-ui.com/docs/flip>、<https://floating-ui.com/docs/shift>)。
- **來源**:user 2026-12-08「螢幕小的時候，事件popover感覺很容易溢出」、「行事曆事件點開的詳情好像很容易溢出視窗外面…這應該本來就是popover的SSOT?」、「兩邊都放不下為何不是放在事件下？ssot?」 → 左右都放不下先開**下方**照最後一句;「再不行 → 上方」與第 4 步是協調者回覆這一問時補的順序【AI 推導】。

**打開後不換邊**【左右側也照這一條:user 2026-12-28「第六件可以一起改」(第六件 = 左右側的浮層內容變窄會跳回原來那一側),BL-1460;其餘寫法與細節 AI 推導 2026-12-28,BL-1450、BL-1460】:每一種錨定浮層、開在上下左右哪一側都照這一條。上下側看高,左右側看寬。打開時怎麼選邊不變:上下側是首選側放得下就開首選側,放不下開空間大的那一側;左右側照第 3 條。打開之後:

- 內容**變小**(打字篩選、收合、載入完比較矮或比較窄)→ 現在這一側還放得下就不換。
- 內容**變大** → 現在這一側放不下、另一側又比較大,才換一次;之後再變小也不換回來。
- **捲動頁面、改視窗大小、觸發點被推走** → 內容沒變過:用當時的位置重判,跟在那個位置重新打開同一側。內容已經變小:現在這一側還放得下就不換,連變小後的內容都放不下才重判。
- **重判用多大的內容**:上下側用這次打開以來最高的一次;左右側用現在的寬 —— 左右側放不下時還有下方、上方可去(第 3 條),拿最寬的一次判,首選側明明放得下也會跑到下方。
- **寬到四側都放不下、蓋著觸發點打開的**(第 3 條第 4 步)→ 內容變少後留在同一側,不換到別側。在左右側的不換到已經放得下的上方或下方,照樣可能蓋住部分觸發點;在上方或下方的,放得下之後貼回觸發點旁邊、不再蓋著。
- **左右側改到上下之後,內容變窄** → 不換回左右側:要不要回去,拿這次打開以來最寬的一次判;視窗變寬、觸發點移開到最寬的那次也放得下,才回去。內容的寬跟著開在哪一側變時(左右側寬、上下側窄),拿現在的寬判會來回換個不停。
- **判定停不下來也不凍住頁面**(例:產品的虛擬錨點跟著浮層走):同一格最多換 10 次擺法,剩的下一輪再判。
- **關掉再打開**(收到一半又打開也算)、換了錨點 → 重新判。
- **看得到的第一格就在停下來的那一側**(關掉再打開時)【AI 推導】:內容掛上後才在 effect 裡變大的,React 18 會先照小的內容畫一格、再跳過去(React 19 同一輪做完,不會)。上次剛打開(5 格畫面內)就換過擺法的,這次先不露出來,等那一次更新一起露出來;開著一陣子才換的(縮放視窗、內容晚到)不算,照舊直接露出來:藏了只會晚一格,看到的沒有比較好。第一次打開還不知道會不會變,也照舊直接露出來。
- 「這次打開以來」從浮層第一次擺好算起:之前內容還沒排完(例:選項清單的搜尋列要下一輪才收掉),記下那時的高會開錯邊。
- **為什麼**:現在畫出來的高會變,拿它判,打幾個字清單就跳到另一側,正在看的那一列要重新找;把字刪光又被那一側壓住,9 個人只露 2 個,而原來那一側放得下。
- **別家**:套到每一種浮層的只有 Ant(下拉、小窗、提示、日期都走 `@rc-component/trigger` 3.10.1,<https://unpkg.com/@rc-component/trigger@3.10.1/es/hooks/useAlign.js>:`:83-90` 記住翻過的那一側、關掉才忘,`:308-332` 記著就再試那一側)。Base UI 只鎖會打字篩選的清單與選單(`@base-ui/react` 1.10.0,<https://unpkg.com/@base-ui/react@1.10.0/internals/useAnchorPositioning.js>:`:413-419`、`combobox/positioner/ComboboxPositioner.js:48`、`menu/positioner/MenuPositioner.js:96`);react-select 打開時判一次(<https://unpkg.com/react-select@5.10.2/dist/index-42b266b1.cjs.dev.js>:`:531-550`)。Radix(floating-ui 的 `flip`,<https://floating-ui.com/docs/flip>)與 MUI(<https://unpkg.com/@mui/material@9.6.0/Popper/BasePopper.js>:`:97-101`)每次重判,變矮會跳回去。本 DS 套到全部:選項清單、選單、篩選面板常在同一個畫面,只有其中一種不跳,看起來就是另一種壞了。
- **不套**:`coverAnchor`、`avoidCollisions={false}` 本來就不換邊;`collisionPadding` 給逐邊物件時照 Radix。

**4. 寫死的值**:DS 元件裡(範例 `*.stories.tsx` 與 `stories-helpers/` 除外)每個錨定浮層的 `sideOffset` / `alignOffset` / `collisionPadding` 只准讀 `overlay-geometry.ts` 的常數或函式;`side` / `align` 寫死字面值的,每一處登記在下表並寫理由(理由 = 第 2 條的哪一列,或元件規格的哪一句)。新寫死一處沒登記 → 靜態閘紅。

<!-- overlay-placement-literals:start -->
| 檔 | 元件 | 寫死的值 | 理由 |
|---|---|---|---|
| `components/AccountMenu/account-menu.tsx` | `DropdownMenuContent` | `align="end"` | 參數 `align` 的預設:帳號入口在頁首右上 → 第 2 條「右側 / 右上」;放在側欄左下的用法由使用端傳 `start` |
| `components/AgentPanel/agent-panel-fab.tsx` | `TooltipContent` | `side="top"` | `SHAPES.home`:浮動鈕在視窗右下角,下方沒有空間 → 提示開上方(= Tooltip 首選) |
| `components/AgentPanel/agent-panel-fab.tsx` | `TooltipContent` | `side="left"` | `SHAPES.dock`:收成貼在視窗右緣的把手,右側沒有空間 → 提示開左側 |
| `components/AgentPanel/agent-panel.tsx` | `PopoverContent` | `align="start"` | 對話紀錄的觸發點是面板頁首左側的標題 → 第 2 條「左側 / 左上」 |
| `components/AppShell/_demo-helpers.tsx` | `DropdownMenuContent` | `align="start"` | 帳號選單的觸發點在側欄底部(畫面左側)→ 第 2 條「左側 / 左上」 |
| `components/Breadcrumb/breadcrumb.tsx` | `DropdownMenuContent` | `align="start"` | 收合的 … 在頁首左側的麵包屑裡 → 第 2 條「左側 / 左上」 |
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
| `components/Tag/tag.tsx` | `TooltipContent` | `side="bottom"` | 只在所在的下拉欄位清單正開在上方時:全文改開下方,不蓋清單(第 1 條);其餘照 Tooltip 首選 |
| `components/TreeView/tree-view.tsx` | `DropdownMenuContent` | `align="end"` | 列尾的更多動作 → 第 2 條「右側」(相對於那一列) |
| `patterns/action-bar/_plain-actions.tsx` | `DropdownMenuContent` | `align="end"` | 收合用的「⋯」在批次操作列、檔案卡列尾的最右邊 → 第 2 條「右側 / 右上」 |
| `patterns/action-bar/toolbar.tsx` | `DropdownMenuContent` | `align="start"` | 群組溢出的收合鈕接在那一群末端,群組溢出用在沒有標題、按鈕靠左的編輯器工具列(`../../patterns/action-bar/action-bar.spec.md`「對齊方向的決定」)→ 第 2 條「左側 / 左上」;BL-633 之前的範例手排時同值 |
| `patterns/action-bar/toolbar.tsx` | `DropdownMenuContent` | `align="end"` | 末端 ⋯ 在操作列絕對末端(`../../patterns/action-bar/action-bar.spec.md`「末端溢出」)→ 第 2 條「右側 / 右上」;看板工具列的更多動作經這一處,BL-633 之前登記在 `components/AppShell/_board-toolbar.tsx` |
<!-- overlay-placement-literals:end -->

**機械檢查**:`scripts/gates/browser/overlay-placement-ssot-invariant.mjs`(靜態:擺放的值只從 `overlay-geometry.ts` 來、每個 `*Content` 都經 `useOverlayPlacement`、寫死的 side / align 都在上表)、`scripts/gates/browser/overlay-placement-invariant.mjs`(瀏覽器:小視窗左右都放不下時整塊留在視窗內、欄位類選單靠右時右緣對齊、貼邊離視窗 8)、`scripts/gates/browser/calendar-detail-viewport-invariant.mjs`(行事曆事件詳情 × 六種視窗)。

## 浮層開著時底下照常捲動

**錨定浮層的定位外殼一律自己一層合成圖層(`will-change: transform`),每一種螢幕解析度都一樣** —— Popover、DropdownMenu 與子選單、HoverCard、Tooltip 共用同一個外殼,寫在 `../../styles/base.css` 一處。

理由:floating-ui 只在 1.5 倍以上的螢幕替外殼寫這個值(<https://github.com/floating-ui/floating-ui/blob/%40floating-ui/react-dom%402.1.9/packages/react-dom/src/useFloating.ts#L182>)。螢幕倍率不到 1.5 時外殼沒有自己的圖層,有圓角的浮層開著時,Chrome 156(macOS)實機量到底下的捲動區完全捲不動,指標離浮層很遠也一樣;外殼自己一層就恢復(外殼本來就有 `transform`,定位基準與疊放不變)。代價:自己一層的內容改用灰階平滑文字(<https://chromium.googlesource.com/chromium/src/+/refs/tags/156.0.8078.159/cc/layers/picture_layer_impl.cc#710>),倍率不到 1.5 的 Windows 螢幕上浮層裡的字邊緣會略有不同;1.5 倍以上本來就是這樣。

**機械檢查**:`scripts/gates/browser/overlay-height-cap-invariant.mjs` 每一格同時量定位外殼(1 倍螢幕)。

## 在浮層上捲動

**指標停在浮層上捲動、浮層自己沒得捲時,捲的是錨點所在的捲動區** —— 滾輪、觸控板與手指同一條;Popover(含 Select / DatePicker 等欄位浮層)、DropdownMenu 與子選單、HoverCard、Tooltip 都適用,對話框內外一樣。理由:浮層貼著錨點,在使用者眼中屬於那一塊內容;最容易遇到的是跟著選取文字走的小浮層,捲著捲著它移到指標底下,不接手畫面就停住。

- **指標停在浮層自己的清單上 → 只捲清單,到頂、到底就停住,外面不動**(滾輪、手指同一條)。清單 = 內容放不下、直向真的有東西可捲的捲動區,含它的捲軸;內容放得下就不算,照上面那句捲外面。停在標題列、底列、搜尋框上,或只有橫向捲得動的一列上,直的照樣捲外面。捲動的是整頁(文件本身)時照瀏覽器原本的接續,DS 不管。
  - 理由:捲選項的人要的是停在最後一項,不是背景跟著跑;滑鼠一格約 100px,常比清單剩下的長,接出去就是同一格清單和背景一起動。
  - 先例:react-select 預設就停(`captureMenuScroll`:「When the user reaches the top/bottom of the menu, prevent scroll on the scroll-parent」,<https://unpkg.com/react-select@5.10.2/dist/declarations/src/Select.d.ts>);Base UI 的下拉範例在清單寫 `overscroll-contain`(<https://unpkg.com/@base-ui/react@1.10.0/docs/react/components/combobox.md>);Polaris 做成選用(`Popover.Pane` 的 `captureOverscroll`,<https://unpkg.com/@shopify/polaris@13.9.5/build/ts/src/components/Popover/components/Pane/Pane.d.ts>)。相反的也有:Ant Design 的虛擬清單到底停 50 毫秒後接給外面(<https://unpkg.com/rc-virtual-list@3.19.2/es/hooks/useOriginScroll.js>),不採。
- 從錨點所在的捲動區開始的那次捲動,浮層中途移到指標底下 → 繼續捲原本那個,不改捲浮層。
- 指標停在浮層的圓角上 → 一樣捲得動。
- 指標停在浮層左緣、上緣外側不到 1px → 最多少第一下,之後捲底下的內容。理由:瀏覽器送事件與決定捲誰是兩套判定,在這條線上事件給了底下的內容、捲動卻找上浮層,不接手就永遠捲不動。除此之外指標不在浮層上時照瀏覽器的,DS 不補捲。
- **不拖慢別處的捲動**:會擋的滾輪監聽只掛在浮層自己身上,整份文件只掛不擋的;正在接手的那一次手勢(停手就拿掉)與指標停在上一條那條線上(指標一動就拿掉)例外。理由:瀏覽器遇到會擋的監聽,每一下都要先等程式跑完才捲;提示與名片跟著指標開關,掛在整份文件上等於滑到哪裡卡到哪裡(2026-12-23 Windows 實機回報)。
  - 浮層身上的那支,停在浮層自己的清單上、或錨點外面沒有捲得動的捲動區時也拿掉:那時不會交出去,開始捲不用等。
- 從浮層上開始的那次捲動,浮層跟著內容離開指標、底下變成捲動區以外的東西 → 照樣捲完這一次。
- 那次捲動的第一下沒得捲(偏左右、位移是 0)→ 也先接下來,後面才接得了手。整頁自己捲得動時不接,留給整頁捲。
- 使用者本來就捲不了的背景(模態浮層擋住的、`inert` 的)→ 不替他捲。
- 右鍵選單 → DS 不接手,照瀏覽器原本的:它的錨點是視窗上的一點(`../../components/ContextMenu/context-menu.spec.md`「怎麼收起」)。
- 手指落在自己管手勢的零件上(滑桿、拖曳把手)→ 歸那個零件。
- 按著 Shift 滾是橫捲,同瀏覽器。接手的捲動沒有動畫,手指放開後不再滑行。

**為什麼要 DS 自己接**:浮層畫在 `document.body` 底下,瀏覽器的捲動只沿祖先往外接,接不到錨點所在的捲動區;錨點在 Dialog / Sheet 裡時,對話框的捲動鎖還會把鎖外的捲動整個擋掉(`react-remove-scroll`,<https://github.com/theKashey/react-remove-scroll>)。實作 `../../lib/overlay-scroll-handoff.ts`,接在浮層登記處(`overlay-nesting.ts`),新的浮層登記了就有。

**機械檢查**:`scripts/gates/browser/overlay-scroll-handoff-invariant.mjs`(瀏覽器:真滾輪在四種浮層 × 對話框內與頁面內部的捲動區、浮層裡再開的浮層、圓角與邊緣、底列、清單到頂與到底時外面不動;手指在 Popover、DropdownMenu 與清單上;加上不該捲的。捲動的是整頁時照瀏覽器原本的接續,只量 DS 沒有把它擋掉)。

## 浮層高度上限

**SSOT** → `tokens/elevation/overlay-geometry.ts`。
全 DS 只有一條公式 `capHeight(可用高, maxHeight)`:有 `maxHeight` 取兩者小的、沒有就是可用高 —— 使用端**只能往更矮調**,傳再大也不超出可用高
(數字 = px,字串照原樣;名字與型別照 `../../../ds-canonical/references/props-naming.md`「尺寸參數」)。可用高有三種:

| 可用高 | 常數 | 誰在讀 |
|---|---|---|
| 錨定浮層:觸發點那一側到碰撞邊界的剩餘高度(Radix popper 算,已扣間距與 collisionPadding;左右側與「擺放」第 4 步 = 視窗高 − 上下各 8) | `OVERLAY_AVAILABLE_HEIGHT` | `PopoverContent`、`HoverCardContent`、`DropdownMenuContent`(三者都收 `maxHeight`)、`DropdownMenuSubContent`(只用可用高)、`ProfileCard`(放進 HoverCard / Popover 時) |
| Modal:所在區塊高扣上下 inset | `MODAL_AVAILABLE_HEIGHT` | `DialogContent`(收 `maxHeight`;規則與兩種高度模式的 owner → `../../components/Dialog/dialog.spec.md`「最大高度(上限)」) |
| 蓋在錨點上的浮層:視窗高扣上下各 collisionPadding(它不在錨點的哪一側,Radix 的「觸發點那一側剩多少」不適用) | `OVERLAY_COVER_AVAILABLE_HEIGHT` | `PopoverContent coverAnchor`(規則 → `../../components/Popover/popover.spec.md`「蓋在錨點上(展開型)」;位置函式 `coverAnchorPosition` 同住 `overlay-geometry.ts`) |

清單型浮層的捲動區另有一個閱讀上限:半列原則 —— 最後一列切在半列(`halfRowCap`;預設值 `OVERLAY_LIST_MAX_HEIGHT`,依列的長相與尺寸;理由與 N 住 `../../components/Command/command.spec.md`「清單捲動上限(半列原則)」),
它夾的是清單捲動區,外殼照上表。清單一樣收 `maxHeight`(`CommandList` / `SelectMenu` / `Select` / `Combobox` / `PeoplePicker`;2026-11-24 起):取代半列預設,實際上限 = `capHeight(可用高, maxHeight)`,傳再大也不超出可用高。
超過上限時標題列 / 頁尾留在畫面內、只有內容區捲動 —— 中間 wrapper 的 flex 鏈規則住 `../../patterns/overlay-surface/overlay-surface.spec.md`「Viewport-aware scroll chain invariant」。

- **寫法**:消費端一律寫 inline `style.maxHeight`(Tailwind class 讀不到 TS 常數);浮層元件裡不另寫 `max-h-*`、不直接讀 `--radix-*-available-height`。
- **機械檢查**:`scripts/gates/browser/overlay-height-ssot-invariant.mjs`(靜態:浮層元件的高度上限只准從 `overlay-geometry.ts` 來)、`scripts/gates/browser/overlay-height-cap-invariant.mjs`(執行期:夾具裡各種錨定浮層的 `max-height` = `capHeight` 的結果、清單捲動區 = 半列預設或 `maxHeight`;不是全 DS 每個浮層)、`scripts/gates/browser/overlay-cover-anchor-invariant.mjs`(執行期:蓋在錨點上的浮層高 = 視窗高 − 16、標題列固定、內文自己捲)。

## 浮層共用樣式

錨定在觸發元件上的淺色浮層(Popover、選單、名片)共用。提示框類是深色(`--tooltip`);Sheet、全螢幕檢視與拖影不照這張表,圓角一律看 `../radius/radius.spec.md`「四檔」。

| 屬性 | Token | 值 |
|------|-------|-----|
| 背景 | `bg-surface-raised` | 不透明，避免底層透出 |
| 陰影 | `--elevation-200` | 浮層陰影 |
| 圓角 | `rounded-lg` | 8px(**Tooltip 例外 = `rounded-md` 4px**,圓角的唯一住處 `../radius/radius.spec.md`「四檔」;閘 `scripts/gates/browser/radius-usage-invariant.mjs` 照那張表量)|
| 邊框 | `border border-border` | 1px |

## 疊放順序(z-index 層級表)

全 DS **唯一一張**層級表(SSOT):`packages/design-system/src/` 裡每一處 `z-*` utility、`zIndex`、`z-index` 都登記在這裡;元件 spec 只寫自己在哪一層並指回本節(`../../components/Dialog/dialog.spec.md`「並存」段的層級句 = 本表第 3–7 列那一段)。

**怎麼讀**(由下而上):

- 「全域」列在整頁同一個疊放脈絡裡比大小,值逐列遞增;同值時後打開的在上(`../../lib/overlay-order.ts`)。
- 「局部」列 = 元件內的兄弟(第 1 列),或低於最低全域列的常駐框架(第 2 列,刻意壓在所有浮層之下)。局部列的**數字**值低於最低的全域列(30),就算漏到整頁也蓋不過任何浮層;**變數**值沒有上限,靠所在那一列圈住(下方「規則」)。
- 全域的成員要真的畫在整頁那一層才算數:
  - Radix 的浮層(Dialog、Sheet、FileViewer、Popover、DropdownMenu、HoverCard、Tooltip)經 portal 掛到 `body`;Toast(sonner 不經 portal,清單就地渲染在 `<Toaster>` 掛的地方)靠 `../../components/Toast/toast.spec.md`「app root 掛一次」的合約。
  - **沒有掛到 `body`** 的 —— 就地渲染的 AI agent 浮層與它的遮罩(第 6、5 列)、AppShell「跳到主要內容」(第 7 列)、開發量具(第 11 列)、portal 到表格父元素的 DataTable 列拖曳把手(第 2 列)—— 只有祖先都不形成疊放脈絡時才跟整頁比;放進自成疊放脈絡的容器(Dialog、Sheet、FileViewer、Popover、AI agent 浮層、帶 `transform` / `isolation` 的祖先)就被那一層封頂,值再大也只在那一層裡比。
- 成員欄寫到 `/` 結尾 = 整個資料夾;寫到檔名 = 只有那個檔(同一個檔用到兩層時各列都登記)。

| 序 | 範圍 | 層 | 值 | 成員(`packages/design-system/src/` 之下) | 說明 |
|---|---|---|---|---|---|
| 1 | 局部 | 元件內局部疊放 | `z-0` `z-1` `z-2` `z-[2]` `z-[3]` `z-[4]` `z-[5]` `z-10` `z-20` `z-[var(--avatar-stack-z)]` `z-[var(--avatar-stack-z-focus)]` `z-[var(--overflow-tag-stack-z)]` `z-[var(--overflow-tag-stack-z-focus)]` `ring.zIndex` | `components/AgentPanel/agent-panel-fab.tsx` `components/AgentPanel/agent-panel.tsx` `components/AppShell/_board-card.tsx` `components/AppShell/_board-view.tsx` `components/AppShell/app-shell.tsx` `components/Avatar/avatar.tsx` `components/Calendar/` `components/Carousel/` `components/Combobox/` `components/DataTable/data-table.tsx` `components/DataTable/data-table-interaction-layer.tsx` `components/DataTable/data-table.css` `components/DateGrid/` `components/FieldControlGroup/` `components/FileViewer/file-viewer.tsx` `components/LinkInput/link-input.tsx` `components/OverflowIndicator/overflow-tag-list.tsx` `components/PeoplePicker/person-display.tsx` `components/ScrollArea/scroll-area.tsx` `components/SegmentedControl/` `components/Select/` `components/Sidebar/sidebar.tsx` `components/SplitButton/split-button.tsx` `components/Tabs/` `lib/drag-visual.ts` `patterns/horizontal-overflow/` `patterns/overlay-surface/overlay-surface.tsx` `patterns/resize-handle/` `styles/base.css` | 元件內的兄弟,只在自己那一塊裡比;各處在疊什麼、變數值由哪一列圈住 → 表下「第 1 列在疊什麼」 |
| 2 | 局部 | 舞台常駐框架 | `z-10` `z-20` | `components/AgentPanel/agent-panel-fab.tsx` `components/DataTable/data-table.tsx` | 浮在頁面內容上、在所有浮層之下。代理入口鈕(`z-20`)與拖曳時的磁吸區(`z-10`);DataTable 列拖曳把手(`z-20`,`position: fixed`,portal 到表格旁的浮層宿主):在表格內容(第 1 列)之上、在並存遮罩之下,表格在 Dialog / Sheet / AgentPanel 浮層裡時跟著那一層(閘 `scripts/gates/browser/data-table-handle-layer-invariant.mjs`) |
| 3 | 全域 | 並存遮罩 | `z-30` | `lib/overlay-coexistence.ts` | `CoexistenceMask` 的預設層級:並存 Dialog、並存 FileViewer。AI agent 浮層的遮罩用同一支元件、層級在第 5 列 |
| 4 | 全域 | 並存 modal | `z-40` | `components/Dialog/dialog.tsx` `components/FileViewer/file-viewer.tsx` `components/AppShell/app-shell-coexistence.tsx` `lib/overlay-coexistence.ts` | Dialog 與 FileViewer 傳 `persistentElements` 時的本體(疊兩個時,上面那個的遮罩也在這一列、排在下面那個本體之後,蓋得住它【AI 推導 2026-12-29】,`../../components/Dialog/dialog.spec.md`「並存」);AppShell 的並存定位框(`useAppShell().coexistence.portalContainer`)也在這一列 —— 框帶 transform 自成疊放脈絡,傳進去的本體在這一層。並存遮罩分兩段、平常都是第 3 列:框裡那段在本體之下,框外的宿主由 `maskContainer` 那一層的另一段蓋(一張遮罩傳到宿主時,宿主與框之間只要有帶 transform 的容器就會疊到本體上,`../../components/Dialog/dialog.spec.md`「並存」`maskContainer`、`../../components/AppShell/app-shell.spec.md`「Dialog / Sheet / Popover 互動」) |
| 5 | 全域 | AI agent 浮層遮罩 | `z-[42]` | `components/AgentPanel/agent-panel.tsx` | AI agent 為浮層時面板底下的遮罩(同一支 `CoexistenceMask`,由 `agent-panel.tsx` 傳 z 值,舞台那段與宿主那段同一層):蓋住面板以外的一切 —— 含並存 modal(第 4 列)與 AppShell 外的 App Bar;點它只關面板、並存 modal 留著。user 2026-09-16「且此時該agent panel底下會有滿版的遮罩」;2026-12-03 對「AI agent 變成浮層時,它的遮罩要不要連並存 modal 也一起蓋住?」(建議案 = 蓋住,點遮罩仍只關面板、並排不變)答「照你建議，目前應該只有螢幕太小的情況會收到影響，對嗎？」(採納;畫面只在 AI agent 放不下、變浮層而且開著並存 modal 時不同)。就地渲染(同第 6 列):舞台那段是面板的兄弟、以 AppShell 根節點定位,只有祖先都不形成疊放脈絡時才跟整頁比 |
| 6 | 全域 | AI agent 浮層 | `z-[45]` | `components/AgentPanel/agent-panel.tsx` | AI agent 為浮層時的代理面板(何時變浮層:`../../components/AppShell/app-shell.spec.md`「版面規則」§3) |
| 7 | 全域 | 一般 modal 與錨定浮層 | `z-50` | `components/Dialog/dialog.tsx` `components/Sheet/` `lib/modal-parts.tsx` `components/FileViewer/file-viewer.tsx` `components/Popover/` `components/DropdownMenu/` `components/HoverCard/` `components/AppShell/app-shell-skip-link.tsx` `lib/overlay-coexistence.ts` | Dialog(一般)、Sheet(含 AppShell 的 Menu 浮層 —— Sidebar 經 Sheet 承載,「版面規則」§9)、FileViewer(一般)的遮罩與本體;Popover(SelectMenu、Coachmark、日期與時間選擇都經它)、DropdownMenu、HoverCard;AppShell「跳到主要內容」聚焦時。同值依打開的先後:從 Dialog 裡開的選單蓋在 Dialog 上。打開時底下已經有這一列的對話框、側板、檢視器 → 並存 modal 也照這一列開;寫在小面板裡的也在這一列,但不要這樣寫(`../../components/Dialog/dialog.spec.md`「並存」) |
| 8 | 全域 | Toast | `z-[60]` | `components/Toast/toast.tsx` | `<Toaster>` 以 `!z-[60]` 蓋掉 sonner 內建的 `999999999`(sonner 的樣式不在 cascade layer 裡,Tailwind utility 要 important 才蓋得過) |
| 9 | 全域 | Tooltip | `z-[70]` | `components/Tooltip/tooltip.tsx` `components/Tooltip/tooltip.anatomy.stories.tsx` | 所有頁面浮層之上(anatomy story 的層級欄寫給人看,也登記 —— 值必須跟元件同一個) |
| 10 | 全域 | 拖曳影像 | `999` | `lib/drag-overlay-portal.tsx` | dnd-kit `DragOverlay`(`position: fixed`,跟著指標走的那份複製品):TreeView、DataTable 與看板範例都經 `lib/drag-overlay-portal.tsx` `DragOverlayPortal` 畫拖影,`zIndex={999}`(= dnd-kit 預設值)只寫在那一支,元件不直接寫 `<DragOverlay>`(閘 S6)。**經 portal 掛到 `body`**:拖曳元件放在 Dialog / Sheet / FileViewer / Popover / AI agent 浮層裡也跟整頁比、在 Tooltip 與 Toast 之上,不被那一層裁切;外層帶原物那一區的 `data-theme` 與密度兩軸(`data-ui-size` / `data-layout-space`),拖影的主題與密度跟原物相同(`../../../ds-canonical/references/drag-canonical.md`「共同 invariant」第 1 條) |
| 11 | 全域 | 開發量具(非產品層) | `99999` | `components/DataTable/perf-debug-overlay.tsx` | 只在 story 裡開的效能除錯面板 |

**第 1 列在疊什麼**:

- 相鄰框線接合:FieldControlGroup、SegmentedControl 滑過 / 選中 / 聚焦各升一階;SplitButton 滑過 / 選單開著的那一半(整組 `isolate`)。
- 頭像與標籤堆疊(變數值 = 項目數 − 索引,聚焦時 = 項目數 + 1;由那一列 `isolate` 圈住):頭像堆疊列 `avatar.tsx` `AVATAR_STACK_CLASS`;Tag 堆疊由 `OverflowTagList` 畫,它的四個容器 —— Combobox 檢視態的 Tag 列、唯讀 / 停用欄位外框、編輯態的 Tag 區、AgentPanel 附件列 —— 都掛 `overflow-tag-list.tsx` `TAG_ROW_CONTAINER_CLASS`。
- 欄位裡的箭頭、清除鈕、標籤;輪播與檔案檢視器的翻頁鈕;拖曳插入線;捲動提示;代理面板內的把手與底部抽屜。
- 表格:格線、游標環、就地編輯格;樹狀表第一欄的展開箭頭疊在同一格開詳情的延伸點擊範圍(連結 / 按鈕的 `::before`)上(`z-1`,`../../components/DataTable/data-table.spec.md`「Nested rows」的「Click 分權」)。
- 就地編輯的網址:連結疊在整格編輯鈕上(`z-1`,`../../components/LinkInput/link-input.spec.md`「就地編輯裡的連結」)—— 編輯鈕在樹上排後面,不墊高點到的就是它。
- 調整寬度把手:側欄直捲軸(`z-[2]`)疊在把手(`z-1`)之上,重疊那段由捲軸收。
- 行事曆週 / 日時間格:事件方塊與「+N」方塊(`z-1`,後面的時段格不蓋住從前面畫下來的方塊)、現在時間線(`z-2`,疊在方塊上、不擋點擊;`../../components/Calendar/calendar-views.spec.md`)。
- 看板範例:卡片的負責人頭像疊在整張卡的點擊範圍(標題鈕的 `::after`)上、黏頂的欄頭列疊在捲過去的卡片上(都是 `z-1`)。
- 捲動區的焦點框圖層(AppShell 主欄的 `::after` = `z-20`,它不會放進另一個會捲的頁面;ScrollArea 外層的 = `z-1`,跟捲軸同層;浮層內文 `SurfaceBody` 的那一圈 = `z-1`,同一種圖層,捲到外層頁面的黏頂列底下時不穿出來,內容自己寫 2 以上的 z 值時蓋得住框;都不接指標):疊在捲動內容上面。ScrollArea 與 AppShell 主內容區**不圈住**捲動內容:放在裡面的全螢幕層(`fixed`)要蓋得過右側面板與 AI 入口鈕;ScrollArea 外層也不圈住,捲軸的 z 值照舊跟外面的鄰居比。(`../../../ds-canonical/references/focus-canonical.md`「框怎麼畫」捲動區列)。

**逐對裁示**(要保證的關係;閘逐條量):

| 上 | 下 | 依據 | 怎麼驗 |
|---|---|---|---|
| Tooltip | Toast | user 2026-10-13 採納建議「所有提示都蓋在 Toast 上面,並把 Toast 和提示補進 DS 的層級表」,原話「確保符合世界級的設計且符合我們一致的設計語言與規範就照你建議做並自行驗證到完美無瑕」;WCAG 2.2 SC 1.4.13(下方「為什麼選 Tooltip 在上」) | 閘 A 入口鈕提示、閘 B Dialog 裡的提示:提示內多點 `elementFromPoint` 全命中提示 |
| AI agent 浮層遮罩 | 並存 modal | 第 5 列說明(含 user 2026-12-03 的原話) | `scripts/gates/browser/dialog-coexistence-invariant.mjs` AS3 / AS5(層級與像素)、`scripts/gates/browser/layer-order-invariant.mjs` S5 靜態序 |
| Toast | 第 1–7 列(局部、常駐框架、並存遮罩、並存 modal、AI agent 浮層遮罩、AI agent 浮層、一般 modal 與錨定浮層) | Toast 是非阻斷通知,modal 開著時操作結果仍要看得到 | 閘 C:Toast 蓋在一般 Dialog 的遮罩與本體(`z-50`)、AI agent 浮層(`z-[45]`)之上;閘 E:並存 modal 本體(Dialog、FileViewer)是 `z-40`;閘 D:第 1 列的變數值都被那一列圈住;其餘由靜態序保證 |
| Tooltip | 第 1–7 列 | 嚴格在上,不靠打開的先後 | 靜態序;第 1 列的變數值由閘 D(同上) |
| 拖曳影像 | Tooltip | 理由同下一列;兩者都經 portal 掛到 `body`,拖曳元件放在哪個容器裡都成立 | 靜態序(表上的值);閘 S6(元件不直接寫 `<DragOverlay>`)、F(對話框裡拖一列) |
| 拖曳影像 | Toast | 拖曳影像是使用者手上正在拖的東西,與瀏覽器原生拖曳影像同一個位置 —— 原生的不畫在頁面的疊放裡,頁面上任何一層都蓋不到它(Atlassian Pragmatic drag and drop [Drag previews](https://atlassian.design/components/pragmatic-drag-and-drop/core-package/adapters/element/drag-previews):「We recommend using native drag previews where possible as they have great performance characteristics (they are not rendered on the main thread) and they can be dragged between applications」)。被 Toast 蓋住 = 看不到自己正要放到哪;Toast 被它蓋住只有拖曳那幾秒,放開即恢復 | 靜態序(表上的值);閘 F:對話框裡拖一列,`body` 底下放一層 Toast 列的值(`z-[60]`)蓋住拖影,拖影每個取樣點都看得到(含超出對話框的部分) |
| 開發量具 | Tooltip、拖曳影像、Toast | 除錯面板只在 story 開,不能被它要量的畫面蓋住 | 靜態序 |

**畫在遮罩上面的就能操作,遮罩底下的不能**(2026-12-16 修正,BL-481):modal(Dialog、Sheet、FileViewer 的一般 modal)開著時,擋外部指標的是遮罩本身 —— 遮罩底下的(頁面內容、第 1–6 列)點不到、滑過沒有反應;畫在遮罩上面的 DS 元素(Toast、Tooltip、從 modal 裡開的浮層)照常可點、可滑過(Toast 滑過暫停倒數),按它們也不算「點外面」、不關 modal。

- **使用端自己疊在遮罩上的元素也一樣**(照常可點、按了不關)—— 不是新外推,DS 既有正本早有:`../../components/Dialog/dialog.spec.md`「並存」遮罩那一條「洞裡沒有遮罩像素也沒有命中區,常駐區域照常可見可點」—— 遮罩只擋它畫到的地方;Toast 另有 `../../components/Toast/toast.spec.md`「落點」〔UD-H31〕user 原話「而且又不是關不掉toast」(前提是 Toast 隨處可關)。
- **鍵盤另外算**:焦點照舊鎖在 modal 裡,`Tab` 走不到使用端疊在遮罩上的元素;只有 Toast 走得到(⌥T / Alt+T,`../../components/Toast/toast.spec.md`「A11y 預設」);整塊區域要跟對話框並存(例:代理面板)走 `../../components/Dialog/dialog.spec.md`「並存(`persistentElements`)」。【AI 推導:照程式現在的行為寫下】
- **不套用**:(1) 使用端自選 modal 的 DropdownMenu / ContextMenu / Popover(`modal={true}`)沒有遮罩。(2) 遮罩傳到 `portalContainer` 舞台時只蓋舞台;舞台外既不在遮罩上、也不在遮罩下,照舊整頁點不到(含 Toast)【AI 推導:沒有規格說舞台外該不該可操作,不擴大】。
- **出處** = user 2026-12-16 原話「對話框開著的時候又再出現 toast,那 toast 不是應該算是疊在對話框上面嗎？那 toast 不是應該要可以正常被點擊嗎？？到底你問我這個問題是哪裡有毛病？？？我們ds有漂移還是我有誤會你的意思？？？？」(BL-481 source[3]):上表「Toast 在第 1–7 列之上」就是畫在最上層、看得到也操作得到。改動前不一致(漂移):Radix 讓 body `pointer-events: none`(會繼承),Toast 看得到卻點不到、點它反而把 modal 關掉;層級閘當時只量誰畫在上面、沒量能不能點。
- **對照**:MUI 只靠遮罩擋,疊在遮罩上的一律可點([useModal.ts#L146-L155](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Modal/useModal.ts#L146-L155));React Aria 只豁免標了 top layer 的元素([ariaHideOutside.ts#L95-L100](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/ariaHideOutside.ts#L95-L100)),其餘設 inert。DS 跟 MUI 一樣,理由就是第一點那兩句正本。
- **實作** `../../lib/overlay-modal-mask.ts`(檔頭有完整機制)與 `../../styles/base.css`:遮罩帶 `data-modal-mask`、(連同自己的殼)掛在 body 底下時 body 保持可點;按下那一點遮罩在目標底下 = 目標畫在遮罩上面,不算點外面(不以「是不是 Toast」代替)。閘 `scripts/gates/browser/layer-order-invariant.mjs` C3。

**什麼算 Tooltip**:只有 `Tooltip` 元件(`components/Tooltip/`;Button icon-only 自動包的也是它)。HoverCard **不是** Tooltip(`../../components/HoverCard/hover-card.spec.md`「與 Tooltip 的分界」—— HoverCard vs Tooltip 的 SSOT:內容可互動、滑鼠可移進去操作;深色外觀也一樣是 HoverCard)→ 留在第 7 列、Toast 之下。Chart 的提示是 Recharts 畫在圖表盒子裡的讀數(`../../components/Chart/chart.spec.md` frontmatter `isStructural`、「canvas + tooltip + legend 多區塊組合」),不是浮層,屬頁面內容。

**世界級對照**(一手原始碼,2026-10-13 取):

| 家 | Toast 類 | Tooltip | 順序 | 來源 |
|---|---|---|---|---|
| MUI | `snackbar: 1400` | `tooltip: 1500` | Tooltip 在上 | [`zIndex.js`](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/styles/zIndex.js) 檔頭:「We need to centralize the zIndex definitions as they work like global values in the browser.」;[文件](https://mui.com/material-ui/customization/z-index/):「a default z-index scale that has been designed to properly layer drawers, modals, snackbars, tooltips, and more」 |
| Atlassian | `flag: () => 600` | `tooltip: () => 9999`(`@atlaskit/theme@12.0.0` 是 800) | Tooltip 在上 | [`@atlaskit/theme@28.2.4` `dist/es2019/constants.js`](https://unpkg.com/@atlaskit/theme@28.2.4/dist/es2019/constants.js) `layers`;消費端 `@atlaskit/tooltip@24.4.0` `const tooltipZIndex = layers.tooltip()`、`@atlaskit/flag@19.0.1` flag-group `zIndex: layers.flag()` |
| Ant Design | message `zIndexPopupBase + CONTAINER_MAX_OFFSET + 10`(2010)、notification `+ 50`(2050) | `zIndexPopupBase + 70`(1070) | **Toast 在上**(反例) | [`antd@6.6.6` `es/message/style/index.js`](https://unpkg.com/antd@6.6.6/es/message/style/index.js)、[`es/notification/style/index.js`](https://unpkg.com/antd@6.6.6/es/notification/style/index.js)、[`es/tooltip/style/index.js`](https://unpkg.com/antd@6.6.6/es/tooltip/style/index.js)、[`es/_util/hooks/useZIndex.js`](https://unpkg.com/antd@6.6.6/es/_util/hooks/useZIndex.js)(`CONTAINER_MAX_OFFSET` = 100 × 10);`zIndexPopupBase: 1000`([`es/theme/themes/seed.js`](https://unpkg.com/antd@6.6.6/es/theme/themes/seed.js)) |
| Polaris | `.Polaris-Frame-ToastManager` `--p-z-index-12`(520) | `.Polaris-PositionedOverlay` `--p-z-index-2`(400) | **Toast 在上**(反例) | [`@shopify/polaris@13.9.5` `build/esm/styles.css`](https://unpkg.com/@shopify/polaris@13.9.5/build/esm/styles.css) |
| Carbon | toast 不設 z-index(consumer 自放) | `floating: 6000`(< `modal: 9000`) | 未定義 | [`@carbon/styles@1.117.0` `scss/utilities/_z-index.scss`](https://unpkg.com/@carbon/styles@1.117.0/scss/utilities/_z-index.scss) |

**為什麼選 Tooltip 在上**(兩家對兩家,不是投票):Tooltip 只在使用者**此刻指著 / 聚焦**某個東西時出現、移開就收;Toast 是系統主動丟出、自己會消失。[WCAG 2.2 SC 1.4.13](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html) 要求滑過 / 聚焦出現的內容「remains visible until the hover or focus trigger is removed, the user dismisses it, or its information is no longer valid」—— 被 Toast 蓋住就不是 visible;反過來,Toast 被提示蓋住只有使用者自己指著的那一下,移開即恢復。對齊上表前兩家;另外兩家的反例也記在上表。

**規則**:

- 新增任何 z-index 先查本表:有同用途的列 → 用那列的值、把檔案登記成那列的成員;沒有 → 先在本表加列(全域列要說得出它夾在哪兩列之間、為什麼),再寫程式。不在元件裡發明新值。一般 modal 與選單、Popover 同在第 7 列,所以放在對話框之上的東西也會蓋住選單,沒有「高過對話框、低於選單」這一格。
- 局部列的**數字**值 ≤ 20(變數值見下兩條);全域列逐列遞增、每列一個值。
- 第三方元件內建的全域值一律登記在對應列:要嘛由 DS 以本表的值蓋掉(sonner `999999999` → Toast 列 `!z-[60]`),要嘛本表直接採用、在呼叫處寫明(dnd-kit `DragOverlay` 預設 `999` → 拖曳影像列)。沒寫 `zIndex` 的 `<DragOverlay>` 閘照 dnd-kit 預設值登記檢查。
- 局部列用**變數**(值由項目數決定、沒有上限)時,那一列必須自成疊放脈絡(`isolate`)把它圈住,並把容器的 class 收成一個常數讓每個容器都消費(`AVATAR_STACK_CLASS`、`TAG_ROW_CONTAINER_CLASS`);新的變數值先加進閘 D 的清單(`scripts/gates/browser/layer-order-invariant.mjs` `CONTAINED_LOCAL`),否則 S4 紅。
- 全域列的成員若**就地渲染**(不經 portal),它的值只在祖先都不形成疊放脈絡時才跟整頁比 —— 在說明欄寫出這個條件與放進容器時的結果(第 5、6 列)。

閘:`scripts/gates/browser/layer-order-invariant.mjs`(檔頭逐條寫量什麼、`--selftest` 注入哪些錯必紅)。靜態 S1–S6:每一處 z 值都登記在本表、表不過期、全域列遞增、局部數字 ≤ 20、局部的非數字值只能是閘 D 量過的變數或已知有界的運算式(`CONTAINED_LOCAL`)、`<DragOverlay>` 只寫在 `lib/drag-overlay-portal.tsx`;真建置 A–F:上面的逐對裁示與「畫在遮罩上面的就能操作」。

## 產品怎麼寫疊放(2026-12-22)

上面那張表管 DS 自己的程式。這一段給產品用。user 2026-12-22 決定,原話:「第四題可以照你建議，但消費者要有足夠的客製化空間」。他同意的建議是:「同一塊內容裡的小疊放可以自己寫；蓋住整頁的只能用 DS 浮層元件」。

| 你要做的 | 怎麼寫 |
|---|---|
| 同一塊內容裡疊幾層:角標、固定表頭、插入線、卡片上的遮罩 | 外層容器加 `isolate`,裡面幾層、多大的數字都行。沒有 `isolate` 就用 20 以內 |
| 浮在頁面上、在所有浮層底下:自己的懸浮按鈕、固定工具列 | `fixed` 或 `sticky`,配 2 到 20 的值(剛好 1 時,捲到它底下的捲動區,捲軸與焦點框會畫到它上面【AI 推導 2026-12-27】) |
| 蓋住整頁:選單、面板、對話框、教學 | 放進 `Popover`、`Dialog`、`Sheet`、`DropdownMenu`、`HoverCard`、`Coachmark`。裡面的內容和疊放完全自由,只有它在整頁排第幾層由 DS 管 |
| 拖曳時跟著指標的影像 | dnd-kit 的 `<DragOverlay>`,用它的預設值 `999`(上表第 10 列) |
| 上面都不合用,真的要自己蓋整頁,例如全頁編輯器 | 照上表挑一個值;要夾在兩列之間就用中間的數(下面的 `z-[46]` 夾在第 6 列 45 與第 7 列 50 之間)。在那一行、上一行,或整個元素的上一行寫 `@layer-allow: <蓋住什麼、為什麼 DS 浮層不合用>`,檢查就放行 |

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

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/elevation.md`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `app-shell.spec.md`
- `coachmark.spec.md`
- `command.spec.md`
- `data-table.spec.md`
- `hover-card.spec.md`
- `motion.spec.md`
- `overlay-surface.spec.md`
- `radius.spec.md`
- `slider.spec.md`
- `toast.spec.md`
- `tooltip.spec.md`
