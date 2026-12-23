# agent-panel-fab.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/AgentPanel/agent-panel-fab.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 從家族規格抽出成獨立檔(2026-09-27)

規則留在 `agent-panel-fab.spec.md`「AgentFab / AgentFabDock 設計原則(AgentPanel 家族附屬資產;獨立 SSOT)」。

> **`agent-panel-fab.spec.md` 是 AgentPanel 家族入口鈕的獨立 SSOT**(2026-09-27 從 `agent-panel.spec.md`「AgentFab(浮動開關鈕;附屬資產)」節整段抽出,避免單一 spec 過長(674 行 > 500 硬上限,待辦總帳 N19);抽出當下內容零改動,只加`agent-panel-fab.spec.md`頭、檔尾指標,與 N23 / N36 兩處改寫(兩處的改寫經過與`agent-panel-fab.spec.md`其他修訂沿革逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段);之後的增修見各段日期 —— 2026-10-13 / 10-14 入口鈕與 Toast 的「Toast 不為入口鈕讓位」「層級」兩段)。家族定位 / Token / 何時用 / 動畫總表 / 關閉語意 / 禁止事項仍住 `packages/design-system/src/components/AgentPanel/agent-panel.spec.md`;程式碼對應 `agent-panel-fab.tsx`(`AgentFab` / `AgentFabDock`)與 `agent-panel.tsx`(`AgentPanelDock`)。

## 入口鈕的漸層外框與待機動畫的出處

規則留在 `agent-panel-fab.spec.md`「AgentFab(浮動開關鈕;附屬資產)」。

- 外框=AI 觸發鈕特調:錐形(環向)漸層描邊 2px(整數寬+環向漸層=正圓對稱);
  兩極=`AGENT_BRAND` 藍 258 / 紫 294(= `--color-blue-4` / `--color-purple-4`;品牌資產常數,agent-panel-logo.tsx 唯一數值來源;各落於兩緞帶
  色相家族內;2026-09-02 藍→紫改色)。
- 動畫:待機=靜止(=標誌 still 態;2026-09-02 user「我認為 ai agent logo的待機狀態的動畫一律改成靜止」(登記簿 UD-I09,對話紀錄 b1e3fe19 訊息 908de128),全家族照標誌同一條);
  有新訊=招喚態(標誌蓄勢;漣漪由邊框光圈代位:0–35% 貼邊聚亮至 .35(swell)→ 35% 呼氣起點
  自邊框射出 r 21→27(settle)→ 90% 散盡 → 靜止空拍;寬 2.5;與標誌同 dur/keyTimes/曲線、同一
  commit 掛載故同相;光圈漸層=環同兩極同方位);懸停=陰影升一級+微放大;點擊=開面板。

## 標誌狀態跟著代理走(2026-09-03 落地)

規則留在 `agent-panel-fab.spec.md`「AgentFab(浮動開關鈕;附屬資產)」。

- **標誌狀態跟著面板裡的代理走**(prop `logoState`,與 `AgentPanelHeader.logoState` 同名 —— 產品端同一個變數餵兩邊;
  2026-09-03 落地;依據是 user 在 artifact 的留言,原話未留存 —— 開啟的對話在思考中時,入口鈕的標誌也在思考中):入口鈕 = 那個對話**收起來的樣子**,
  不是另一個獨立的東西 —— 代理在回覆時即使面板關著,入口鈕標誌照樣轉(`think`);有新訊 = 招喚(`attract`,標誌蓄勢
  + 邊框光圈);閒置 = 靜止(`still`)。兩種形態(40 圓 / 28 貼邊)都跟,尺寸變、狀態不變。光圈只給招喚態:思考態的
  訊號是標誌自己在轉,再加光圈會變成兩個 loop 互相打架。對照:[Android Bubbles 收合後仍以圖示承載該對話的動態](https://developer.android.com/develop/ui/views/notifications/bubbles)。

## 放置、互斥與層級的出處(2026-09-02 / 09-03)

規則留在 `agent-panel-fab.spec.md`「AgentFab(浮動開關鈕;附屬資產)」。

- **放置與互斥**(2026-09-02 user 拍板;互斥原話(逐字)「agent panel 跟 fab 不會同時出現」(對話紀錄 b1e3fe19 第 55233 行),放置原話(逐字)「第十題，位置的定義我覺得可以」(第 55337 行)與 2026-09-03「然後我認為40px按鈕的位置目前就只會有一個，就是原本定義的右下角」(第 62345 行);2026-09-03 抽成元件):FAB 為 opt-in 浮動入口,固定於舞台右下、內距
  `--layout-space-loose`(16/24;Material FAB 最小邊距同值);**面板開 → FAB 隱藏、面板關 → FAB 回來**
  (兩者互斥,開面板的入口與關面板的 × 不並存)。互斥、位置記憶與標誌狀態的**唯一住所 = `AgentPanelDock`**
  (`<AgentPanelDock logoState={s}>{({ close, logoState }) => <AgentPanel>…</AgentPanel>}</AgentPanelDock>`,
  外層容器需 `relative`):開時只渲染面板(× 接 `close`)、關時只渲染入口鈕(點一下開回來);產品端與所有 story
  都用它,不各自寫一份 `open ? panel : fab`(「入口鈕三態」那個 story 例外:它展示的是獨立 `AgentFab` 的三種標誌狀態,沒有面板可互斥)。
  **一個舞台一個 Dock**:家的座標只有一組(右下角離邊 loose),同一個 relative 容器內放兩個 `AgentPanelDock` 會像素級重疊;
  要在同一頁擺兩個代理入口,請各自給不同的 relative 舞台(2026-09-03 稽核補上的不變式)。
  **Toast 不為入口鈕讓位**:入口鈕在家時 Toast 仍落在套件預設角落,可能蓋住入口鈕 —— 刻意如此,不是 bug
  (user 2026-10-13 決定〔UD-H31〕;規則、原話與理由只住 `packages/design-system/src/components/Toast/toast.spec.md`「落點」)。入口鈕不向 Toast 登記或提供任何幾何。
  **層級**:入口鈕的提示(「問我或推走我」/「開啟智慧代理」,DS Tooltip)與 Toast 重疊時提示在上 —— 全 DS 層級表 `packages/design-system/src/tokens/elevation/elevation.spec.md`「疊放順序」(Tooltip `z-[70]` > Toast `z-[60]`;入口鈕本身在常駐框架列 `z-20`,在所有浮層之下)。閘:`scripts/gates/browser/layer-order-invariant.mjs` 情境 A。

## 貼邊的演進與入口鈕不讓位的理由、對照

規則留在 `agent-panel-fab.spec.md`「AgentFab(浮動開關鈕;附屬資產)」。

- **遮擋與貼邊**(`AgentFabDock`;演進:2026-09-02 拖到邊 → hover 小鈕 → 拖曳自由座標 → 2026-09-03 user 拍板(下面引號裡是轉述;原話(逐字)「然後我認為40px按鈕的位置目前就只會有一個，就是原本定義的右下角,且在該位置點擊右鍵時,選單並不會出現回到右下角,我是認為只有貼邊時的y軸才能任意」,對話紀錄 b1e3fe19 第 62345 行)
  「只有家與貼邊兩種位置」→ 帶的幾何(寬 36、下半部)→ 帶的樣式(drop-target 底 + 三邊虛線框)。**用語統一**:
  位置叫「家 / 貼邊」、區域叫「帶」、動作文案叫「縮小按鈕 / 放大按鈕」,不再用「收到邊 / 收合 / 小鈕 / 藍框」):40 外徑 + loose 內距 = 佔右下 56×56(md)/ 64×64(lg),
  與表格分頁列「操作右」必撞 → 主鈕可拖到右緣貼邊:
  - **入口鈕永遠不自己移動**(user 2026-12-03,BL-207;原話「確保符合我們一致的設計語言且SSOT且設計合理有邏輯就可以」,回覆的是這一條提案):不為任何東西讓位 —— AppShell 右側面板底部區、主內容底部(產品自己貼的 footer / 送出鈕)、表格分頁列一律不讓。理由:DS 看不到主內容底部(AppShell 不提供主內容 footer 區,`packages/design-system/src/components/AppShell/app-shell.spec.md`「Footer」),只讓 DS 自己畫的區塊 = 同一種按鈕有的讓、有的不讓;與 Toast 不讓位(`packages/design-system/src/components/Toast/toast.spec.md`「落點」)同一條。被擋時一律同一套處理:使用者拖到右緣貼邊;**產品選起始位置** —— 版面右下角常有重要動作(右側面板底部按鈕列、主內容底部的送出鈕)→ `defaultPlacement={AGENT_FAB_DOCK_BOTTOM}`(貼邊、帶的最下方),其他維持家。DS 預設 = 家(user 同日選「各產品自己選,DS 預設仍在右下角」)。對照:[Atlassian Rovo「Don't reposition the Rovo floating button within your app」](https://atlassian.design/rovo-ui/button)、[Copilot DAB 由使用者自己 dock](https://support.microsoft.com/en-us/office/foundations-experiences/copilot-dab/the-copilot-dynamic-action-button-in-word-excel-and-powerpoint)、[Intercom 由宿主設起始位移 vertical_padding](https://developers.intercom.com/installing-intercom/web/attributes-objects);自動讓位只出現在框架擁有那條底部列時([Compose Scaffold `FabPosition.End`「above the NavigationBar」](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/Scaffold.kt)),本 DS 不擁有主內容底部,所以不採用。

## 命中區等於可視形狀:推導、實測與 2026-09-04 稽核登記的兩條

規則留在 `agent-panel-fab.spec.md`「AgentFab(浮動開關鈕;附屬資產)」。

- **命中區 = 可視形狀本身**(2026-09-04 user 拍板原話:「按鈕的視覺=觸發事件的範圍=會觸發tooltip的範圍」;
    「所以當我點擊按鈕的任何地方包括左側靠近邊邊的地方，只要還在按鈕範圍內就應該觸發事件」)。
    三者**恆等**,沒有例外可以解釋:看得到的每一點都點得到、點得到的每一點都看得到、會出 tooltip 的範圍就是這一塊。
    作法:語意 `<button>` 的尺寸與圓角**都等於可視形狀**(貼邊 28 + `rounded-l-full`、在家 40 + `rounded-full`);
    漸層環是這一層自己的 2px padding,內層 span 只負責面色,所以按鈕的 border box 邊緣就是使用者看到的邊緣。
    **DOM 盒 / 無障礙 target / 命中區 / Radix 錨點四者是同一個形狀。**
    - **不外推**:外推會生出隱形帶,搶走底下內容的點擊,
      並把 Radix 錨點推遠(tooltip 離可視形狀 20px 而不是 8px)。tooltip 與觸發點的距離恆為 8px(`OVERLAY_SIDE_OFFSET`),
      兩者不重疊 —— 所以「點 tooltip 觸發按鈕」不是需求,也不該發生。
    - **「會出 tooltip 的範圍」指的是觸發範圍,不是「tooltip 保持開著的範圍」**:Radix Tooltip
      未設 `disableHoverableContent` 時,游標離開鈕、穿過那 8px 空隙移向 tooltip 的期間 tooltip 不關
      ([Radix Tooltip `disableHoverableContent` / hoverable content](https://www.radix-ui.com/primitives/docs/components/tooltip)),
      這是**刻意保留**的 —— [WCAG 1.4.13 Content on Hover or Focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html)
      要求懸停內容可被指標到達(hoverable)。空隙上的點擊落到底下內容是正確的,tooltip 開著不代表那裡屬於鈕。
      定位殼改 `w-fit`(2026-09-04)拿掉的是殼比鈕寬 12px 的**結構鬆弛**(殼一直是 `pointer-events-none`,從未參與命中);
      它對「空隙上 tooltip 仍開著」沒有、也不可能有影響。
      命中區 ≡ 可視形狀仍是這顆鈕的唯一契約(它沒有另外的懸停回饋,所以 `ds-canonical/references/hit-area-canonical.md`「一-4 細則」的「懸停回饋形狀 ≡ 命中區」在它身上退化成可視形狀;那條通則只管控件,不延伸成全 DS「點得到的都要看得到」—— 整列、整張卡照該檔滑過原則一-2)。
    - **也不內縮**:先前寫成「按鈕保持矩形、圓角只畫內層,角落才點得到」,那是把**多**當成修正 ——
      使用者要的是相等。
    - **貼邊鈕壓在別人的捲軸上時,鈕贏**(2026-09-04 user 拍板原話:「按鈕可能已經蓋到了表格的捲軸,
      但點按鈕仍應該觸發按鈕的事件而不應該是捲動捲軸,因為按鈕是蓋在表格上,fab 通常也都是 z-index 最上面的東西」)。
      入口鈕是浮在內容之上的全域入口,不是內容的一部分;它蓋到什麼,那一塊就歸它。
      實測(真實滑鼠,非 `elementFromPoint`):貼邊鈕 x=1179–1207 與 DataTable 垂直捲軸 x≈1175–1190 重疊約 11px,
      在重疊區點擊 → 面板開啟、`scrollTop` 不變。
      **注意**:`document.elementFromPoint` **看不到原生捲軸**(它不是 DOM 元素),所以這一條只能用真實指標事件驗,
      不能用命中圖 —— 先前的「每一點都命中」驗證對這個場景是盲的。
    - **懸停微放大掛在按鈕上**(不是內層):命中盒與可視形狀一起放大,兩者永遠同步;掛在內層的話
      放大後可視會比命中盒大一圈。陰影升一級畫在內層(陰影屬於那個看得見的形狀)。值與獨立
      `AgentFab` 同一組(`scale-[1.04]` + `--elevation-200-hover`),沒有另訂。
    - **2026-09-04 對抗式稽核登記的兩條**:(a) **已修(2026-09-29,待辦總帳 N30)**:`AgentPanelDock` 開面板時整顆 `AgentFabDock` 被卸載,
      關回來是全新掛載 → 首格 `size` 為 0。現在靜止位置全由 CSS 對舞台錨定:
      貼邊 `top: clamp(50% − 14px, y, max(…, 100% − 2·loose − 68px))`、家 `top: calc(100% − loose − 40px)` + `right: var(--layout-space-loose)`,
      任何一格都不依賴量測;閘 `scripts/gates/browser/agent-panel-reopen-state.mjs` N30 段(殼重掛時 style 每一個被覆寫的舊值套到探針上量像素、
      rAF 逐格、回家過渡中途取樣)+ `scripts/tests/test-agent-fab-drag-zones.mjs`(表達式與 JS 公式同一組常數)。
      (b) `resizable` 把手改用 `patterns/resize-handle` 後 pointerdown 多了 `preventDefault()`,
      讓「拖欄寬時編輯中的 cell 自動結算」不再發生。**狀態的 owner 是 `packages/design-system/src/components/DataTable/data-table-known-defects.spec.md` 缺陷表 U 列**,這裡不另記狀態。
      經過((a) 改前的 `placementStyle` 與實測數字;(b) 本段先前的寫法與 U 列矛盾、2026-09-27 以缺陷表為 owner 對齊)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
    - **機械閘**:`scripts/gates/browser/agent-fab-hit-area-invariant.mjs` 掃 `elementFromPoint().closest('button')` 的
      **真實命中測試**(不是 class 或 rect 的字面值),逐點分類「在可視形狀內/外」(圓角半徑直接讀
      computed style,所以任何形態都適用),斷言 **H1 可視形狀內每一點都點得到(0 個死點)/
      H4 可視形狀外不得點得到(只容 1.5px 次像素,再多就是隱形帶)/ H5 定位殼不得大於鈕 /
      H2 不越舞台右下緣 / H3 舞台零溢出**;
      **注意此閘驗不到「鈕壓在原生捲軸上」那一條** —— `elementFromPoint` 看不到捲軸(它不是 DOM 元素),
      那條只能用真實指標事件驗;
      併在 `npm run test:agent-panel-invariants`。**最小點擊尺寸不拿觸控裝置的準則來規範**:本 DS 以滑鼠指標的精度為前提 ——
      要把可點範圍做大,做大的是**可視形狀**,不是加隱形邊;規則、user 2026-09-24 原話與看過但不採納的外部觸控尺寸準則只住 `ds-canonical/references/hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」。

## 兩種位置與拖曳判準(2026-09-16)

規則留在 `agent-panel-fab.spec.md`「AgentFab(浮動開關鈕;附屬資產)」。

- **只有兩種合法位置**:「家」= 圓鈕 40,位置唯一在右下角(離右、下各 loose;[Android FAB 官方範例
    `layout_margin` 16dp](https://developer.android.com/develop/ui/views/components/floating-action-button)、Teambition 16,
    lg 密度 24)/「貼邊」= 收合鈕固定 28(不隨密度)貼右緣半圓(只留內側圓角、環只畫露出三邊、內置 16 標誌;
    招喚態同款蓄勢、光圈省略),只有 y 可變、夾在右緣帶內。沒有第三種位置,使用者不可能把鈕拖到難用的地方。
    **兩種形態點一下都直接開面板**(一段);< 8px 位移視為點擊。
    **拖曳(≥ 8px)放開不得開面板,且不得依賴事件時序**(2026-09-16 user:「拖拉 agent panel 的 fab 很容易一不小心就開啟 panel,
    但我明明就只是要移動它而已」):瀏覽器對同一顆鈕補發的 click 由旗標吞掉,旗標只在**下一次 pointerdown** 才清、不用計時器
    (舊版 `setTimeout(0)` 在 click 晚一個 task 送達的環境 —— 遠端隔離 / 輸入代理 —— 會漏);鍵盤合成的 click(detail 0)不吞。
    **拖曳的判準不是「中途收到幾個 pointermove」**:放開時若尚未判成拖曳,再以放開點走一次同一套位置計算(門檻 / 磁吸帶 / 落點),
    pointermove 被代理丟掉 / 合併(只剩按下與放開)時仍判成拖曳、仍落到同一個磁吸位置(舊版只在 pointermove 裡設 moved,0 個 move 放開在 80px 外會被當成點擊);
    已判成拖曳的手勢維持原判、落點取最後一次移動。
    機械閘 `scripts/gates/browser/agent-fab-drag-click-invariant.mjs`(晚到 100ms 的 click 必被吞;0 個 move 放開在 80px 外不開面板;對照組先發 pointerdown 把旗標清掉必紅)。

## 右緣帶的幾何出處

規則留在 `agent-panel-fab.spec.md`「AgentFab(浮動開關鈕;附屬資產)」。

- **右緣帶**(磁吸區;2026-09-03 原記 user 留言拍板幾何,2026-12-19 改標 AI 推導(BL-269)。留言原文只有一句被 user 自己引回對話:「“小鈕中心 y 不能大於視窗中心”這句原話,我不確定我是不是寫錯,我的意思是小按鈕其圓心會從視窗中心開始,然後只能再以視窗中心往視窗下方拖動到規範的位置,換言之貼邊區會在下半部吧？」(對話紀錄 b1e3fe19 第 64005 行)—— 上緣在中線、只能往下拖是 user 說的意思,結尾是問句;寬 36、遲滯 16、下緣算式查無原話):寬固定 36(不隨密度;游標離右緣 ≤ 36 即進帶,已在帶內時
    再多 16px 才算離開,遲滯防抖);上緣 = 貼邊鈕圓心落在視窗中線(鈕頂 = 舞台高 ÷ 2 − 14);下緣 = 貼邊鈕底離家頂一個
    loose(鈕頂 = 舞台高 − 2·loose − 68)。貼邊鈕只能從中線往下拖到家上方,永不與家重疊、不壓分頁列;矮視窗放不下時整帶
    收成中線一點。帶(底色)= 這個矩形 = 貼邊鈕合法 y 範圍。判定用**指標**位置(意圖在指尖)。

## 帶的樣式、等價路徑與動作時長的出處

規則留在 `agent-panel-fab.spec.md`「AgentFab(浮動開關鈕;附屬資產)」。

- **帶的樣式**(2026-09-03 原記 user 拍板,核准查無、2026-12-19 改標 AI 推導(BL-269);最接近的是 user 問句「是否要把“放開後會被吸住成為小fab的地方”在 fab 被 drag 拖曳的時候用藍色框線框起來？樣式跟drag and drop upload 的藍色框線同一種ssot?」(對話紀錄 b1e3fe19 第 62345 行)與「此外你認為藍框區域是否要上底色？用帶有透明度的藍？」「然後仔細研究到底藍框的右邊要不要有邊框」(第 64005 行);SSOT = `color.spec.md`「Drop target」段):消費 DS「可放下的區域」配對 ——
    底 `bg-drop-target`(`--primary` @ 15% **兩模式都半透明**:覆蓋在頁面內容上就不能不透明,VS Code theme-color 鐵律;
    15% = DS alpha 階梯上的既有階,且落在世界級區間 Material dragged 0.16 / VS Code 0.18 / Atlassian ≈0.20)+ **三邊 2px dashed**
    `border-drop-target-border`(= `--primary-hover`;dashed = DS「可放下的暫時目標」語彙,與 FileUpload 拖入區同一組 token)。
    **貼右緣那側不畫線、不留圓角**(`border-r-0 rounded-l-md`;Sheet / Sidebar / AppShell 側欄 / 貼邊鈕「環只畫露出三邊」同語言)。
    與 FileUpload 常駐拖入區的分工:那邊靜止就看得見、進入合法區只換邊框不填色;這裡憑空出現、需要整區底色才讀得出範圍,
    落點回饋由鈕自己的所見即所得預覽承擔(對照表在 color.spec.md)。
  - **等價路徑**:鍵盤 家 → `→` 貼邊(停在帶底 = 家頂上方一個 loose);貼邊 `↑↓` 16px、`←` / Home 回家;右鍵 / Shift+F10
    DropdownMenu 依狀態只給一項(家:「縮小按鈕」`ArrowRightToLine` / 貼邊:「放大按鈕」`ArrowLeftFromLine` —— 線 = 右緣、
    箭頭方向 = 鍵盤 → / ← 等價路徑,[lucide 官方 tags collapse / expand 鏡像對](https://github.com/lucide-icons/lucide/blob/main/icons/arrow-right-to-line.json);
    Maximize2 家族在 DS = 全螢幕、Panel 家族 = 面板本身,故不用;2026-09-03 user 拍板「縮小按鈕與放大按鈕
    + 前綴 icon」——「按鈕」點名對象,與 FileViewer 內容縮放的「放大 / 縮小」不混淆;選單 = DS `ContextMenu`(`packages/design-system/src/components/ContextMenu/context-menu.spec.md`,`anchor="trigger"`:右鍵、長按、Shift+F10 / 選單鍵都對齊這顆鈕 —— 在家時下方放不下、開在鈕上方,右緣對齊鈕。0.1.0-beta.158 到 167 右鍵是開在指標旁,會蓋住鈕;user 2026-12-23 看圖後改);
    拖曳中 Esc 取消回原位。Tooltip 兩態不同:家「問我或推走我」(2026-09-03 user 文案,邀請拖曳)/ 貼邊
    「開啟智慧代理」(2026-09-03 user 留言:小鈕只寫開啟;= aria-label);拖曳中不顯示。
  - **動作**(依 motion.spec.md;2026-09-03 對照四家後定):形態切換 `--motion-duration-overlay` 150ms
    ([Carbon moderate-01 150ms「小型展開、短距離移動」](https://carbondesignsystem.com/elements/motion/overview/))/
    飛回家與落點修正 `--motion-duration-surface` 250ms + enter 曲線([Atlassian transitions 150–400ms「較長時長幫助
    追蹤空間變化」](https://atlassian.design/foundations/motion);拖曳中跟指標不過渡)/ 帶底色淡入淡出 150ms;
    prefers-reduced-motion 三者全部直接落定([Atlassian「全部停用仍可用」](https://atlassian.design/foundations/motion)、
    [Fluent「提供 no motion 設定」](https://fluent2.microsoft.design/motion)、WCAG 2.3.3)。

## 區域與落點表、外部對照

規則留在 `agent-panel-fab.spec.md`「AgentFab(浮動開關鈕;附屬資產)」。

- **區域 → 落點表(可擴充)**:磁吸邏輯 = 依序判定指標所在區域,命中即決定「預覽 = 落點」;沒命中 = 圓鈕跟游標、
    放開回家;要加磁吸點(鏡像左緣、四角)只在 `agent-panel-fab.tsx` `SNAP_ZONES` 加一列(區域矩形同時就是帶的底色範圍),流程不變。
    判準:以指標判定、一區一落點一形狀、邊界 16px 遲滯、區域不重疊且邊帶優先於角落、無命中不做「最近磁吸點」
    (會從放開處跳走)。上緣 / 下緣永不設區(標題列 / 分頁列)。**指標 x 夾在舞台內再判區(超出右緣讀作右緣;y 不夾)**:
    拖曳用 pointer capture,`clientX` 可以越過視窗右緣,夾回舞台後仍落在右緣帶內 → 拖過頭一樣算貼邊;y 不夾,越過上下緣就是沒命中。
  - 位置由 consumer 受控/非受控(`placement / defaultPlacement / onPlacementChange`,`{kind:'home'}` /
    `{kind:'dock',y}`;具名常數 `AGENT_FAB_HOME` / `AGENT_FAB_DOCK_BOTTOM`),DS 不寫 storage;要跨 session 記憶由 consumer 存。
  - 對照:[Copilot DAB 可拖到內容區側邊變小圖示、拖回畫布即展開](https://support.microsoft.com/en-us/office/foundations-experiences/copilot-dab/the-copilot-dynamic-action-button-in-word-excel-and-powerpoint)、
    [Windows Snap「拖到螢幕邊時 Snap 框當場顯示」= 拖曳中預告落點](https://support.microsoft.com/en-us/windows/snap-your-windows-885a9b1e-a983-a3b1-16cd-c531795e6241)、
    [Android Bubbles 任意拖、拖到底部才出現關閉區](https://developer.android.com/develop/ui/views/notifications/bubbles)、
    [Teambition 專案頁 hover「−」收到右緣、點圓弧先展開](https://www.teambition.com/)(2026-09-02 實測;本 DS 收合後
    一段即開、且形態在拖曳中就切換,比它少一步、回饋更早);Material 明文 FAB 不移動
    ([M3 FAB](https://m3.material.io/components/floating-action-button/guidelines))→ 可拖在 DS 為 opt-in。
