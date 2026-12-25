# AgentFab / AgentFabDock 設計原則(AgentPanel 家族附屬資產;獨立 SSOT)

> **本 spec 是 AgentPanel 家族入口鈕的獨立 SSOT**。家族定位 / 動畫的值 / 何時用 / 動畫總表 / 關閉語意 / 禁止事項住 `./agent-panel.spec.md`;程式碼在 `agent-panel-fab.tsx`(`AgentFab` / `AgentFabDock` / `AgentPanelDock`)。修訂沿革逐字住 `governance/archive/2026-12-23-spec-moved/agent-panel-fab.md`。
>
> **Layout Family**:同 `agent-panel.spec.md`(self-contained 容器家族);入口鈕是圓形 iconOnly 按鈕,本檔不另立 family。

## AgentFab(浮動開關鈕;附屬資產)

- **外觀**:40 圓 = `--field-height-lg` 於 lg 密度;圓形 iconOnly;面 = `bg-surface-raised` + `--elevation-200`(不寫死白色);內置 24 標誌(同一造型)。外框 = 2px 環向漸層描邊,兩極 = `AGENT_BRAND` 藍 258 / 紫 294(= `--color-blue-4` / `--color-purple-4`;品牌資產常數,數值只住 agent-panel-logo.tsx)。
- **只有 `AgentFabDock`:看得見的整塊(環、標誌、陰影)自己一層、不接指標,畫在透明的按鈕底下**(獨立的 `AgentFab` 照舊畫在按鈕本身;BL-949;2026-12-25)【AI 推導 2026-12-25,依同機實測】:陰影往外暈一大圈,跟鈕同一層時,滑鼠停在鈕旁邊開始捲要等主執行緒。沒有新訊時平常與滑過的樣子不變;光圈亮著時、1.5 倍螢幕的鍵盤焦點框,邊緣深淺會跟原本略有不同(分成兩層畫)。產品給入口鈕的 `hidden` 與 `style` 落在外框上,整顆一起變(藏起來、變淡、移位、間距、縮放…);只有接不接指標(`pointerEvents`、`touchAction`)、`outline`、`borderRadius` 也給按鈕自己。`border` 畫在按鈕上,那一圈也按得到。寬高由元件決定,`style` 的 `width`、`height` 不算。`style` 給了 `transform`、`scale`、`rotate` 時,看得見的那塊不自己一層(不然會糊),滑鼠停在鈕旁邊開始捲就會等。規則與做法 → `../../tokens/elevation/elevation.spec.md`「浮層共用樣式」。
- **動畫**:待機 = 靜止(標誌 still 態,全家族同一條,user 原話見 `./agent-panel-logo.spec.md`);懸停 = 陰影升一級 + 微放大;點擊 = 開面板。
  有新訊 = 招喚態:標誌蓄勢,漣漪由邊框光圈代位 —— 0–35% 貼邊聚亮至 .35(swell)→ 35% 呼氣起點自邊框射出 r 21→27(settle)→ 90% 散盡 → 靜止空拍;寬 2.5;與標誌同 dur / keyTimes / 曲線、同一 commit 掛載故同相;光圈漸層 = 環同兩極同方位。
- **減動作**:光圈屬位移 loop → 全停(標誌內部自回靜止)。
- **標誌狀態跟著面板裡的代理走**(prop `logoState`,與 `AgentPanelHeader.logoState` 同名,產品端同一個變數餵兩邊):入口鈕 = 那個對話**收起來的樣子**。代理在回覆時即使面板關著,標誌照樣轉(`think`);有新訊 = 招喚(`attract`,標誌蓄勢 + 邊框光圈);閒置 = 靜止(`still`)。兩種形態(40 圓 / 28 貼邊)都跟,尺寸變、狀態不變。
  光圈只給招喚態:思考態的訊號是標誌自己在轉,再加光圈會變成兩個 loop 互相打架。(2026-09-03 落地,依據是 user 在 artifact 的留言,原話未留存;對照 [Android Bubbles 收合後仍以圖示承載該對話的動態](https://developer.android.com/develop/ui/views/notifications/bubbles))
- **不停用**【AI 推導】:`AgentFab` 與 `AgentFabDock` 型別上都不收 `disabled` —— 入口鈕沒有停用的樣子,傳了只會看起來能按、按了沒反應。代理暫時不能用 → 照樣打開面板,在面板裡說明原因;這個人根本不能用 → 不放入口鈕。同方向:Jetpack Compose 的 [FloatingActionButton](https://github.com/androidx/androidx/blob/81a15b38f0c76e5c8f3c242ba72e4bcda1daaa32/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/FloatingActionButton.kt#L130-L139) 沒有 `enabled` 參數。
- **放置與互斥**(user 2026-09-02 拍板,原話(逐字)「agent panel 跟 fab 不會同時出現」「第十題，位置的定義我覺得可以」):FAB 為 opt-in 浮動入口,固定於舞台右下、內距 `--layout-space-loose`(16/24;Material FAB 最小邊距同值);**面板開 → FAB 隱藏、面板關 → FAB 回來**,開面板的入口與關面板的 × 不並存。
  互斥、位置記憶與標誌狀態的**唯一住所 = `AgentPanelDock`**(`<AgentPanelDock logoState={s}>{({ close, logoState }) => <AgentPanel>…</AgentPanel>}</AgentPanelDock>`,外層容器需 `relative`):開時只渲染面板(× 接 `close`)、關時只渲染入口鈕。產品端與所有 story 都用它,不各自寫一份 `open ? panel : fab`(「入口鈕三態」那個 story 例外:它展示的是獨立 `AgentFab`,沒有面板可互斥)。
  **一個舞台一個 Dock**:家的座標只有一組,同一個 relative 容器內放兩個會完全重疊;同一頁要兩個代理入口,各自給不同的 relative 舞台。
  **Toast 不為入口鈕讓位**:入口鈕在家時 Toast 仍落在套件預設角落,可能蓋住入口鈕 —— 刻意如此,不是 bug(user 2026-10-13 決定〔UD-H31〕;規則、原話與理由只住 `../Toast/toast.spec.md`「落點」)。入口鈕不向 Toast 登記或提供任何幾何。
  **層級**:入口鈕的提示(DS Tooltip)與 Toast 重疊時提示在上,入口鈕本身在所有浮層之下 —— 全 DS 層級表 `../../tokens/elevation/elevation.spec.md`「疊放順序」(Tooltip `z-[70]` > Toast `z-[60]`;入口鈕在常駐框架列 `z-20`)。閘:`scripts/gates/browser/layer-order-invariant.mjs` 情境 A。
- **遮擋與貼邊**(`AgentFabDock`):40 圓加 loose 內距,佔掉右下 56×56(標準密度)/ 64×64(寬鬆密度),會壓到表格分頁列這類靠右的操作,所以使用者可以把它拖到右緣貼邊。**用語統一**:位置叫「家 / 貼邊」、區域叫「帶」、動作文案叫「縮小按鈕 / 放大按鈕」。
  - **只有兩種合法位置**(user 2026-09-03 原話(逐字)「然後我認為40px按鈕的位置目前就只會有一個，就是原本定義的右下角,且在該位置點擊右鍵時,選單並不會出現回到右下角,我是認為只有貼邊時的y軸才能任意」):
    「家」= 圓鈕 40,只在右下角(離右、下各 loose);「貼邊」= 固定 28(不隨密度)、貼右緣的半圓(只留內側圓角、環只畫露出三邊、內置 16 標誌;招喚態同款蓄勢、光圈省略),只有 y 可變、夾在右緣帶內。
  - **入口鈕永遠不自己移動**(user 2026-12-03 同意這條提案,原話「確保符合我們一致的設計語言且SSOT且設計合理有邏輯就可以」;BL-207):AppShell 右側面板底部區、主內容底部(產品自己貼的 footer / 送出鈕)、表格分頁列一律不讓。理由:DS 看不到產品自己貼的底部列,只讓 DS 自己畫的 = 同一種按鈕有的讓、有的不讓。
    被擋時只有兩個做法:使用者自己拖到貼邊;或**產品選起始位置** —— 版面右下角常有重要動作 → `defaultPlacement={AGENT_FAB_DOCK_BOTTOM}`(貼邊、帶的最下方),其他維持 DS 預設的家(user 同日選「各產品自己選,DS 預設仍在右下角」)。同 [Atlassian Rovo「Don't reposition the Rovo floating button within your app」](https://atlassian.design/rovo-ui/button)。
  - **命中區 = 可視形狀本身**(2026-09-04 user 拍板原話:「按鈕的視覺=觸發事件的範圍=會觸發tooltip的範圍」;「所以當我點擊按鈕的任何地方包括左側靠近邊邊的地方，只要還在按鈕範圍內就應該觸發事件」):看得到的每一點都點得到、點得到的每一點都看得到、會出 tooltip 的範圍就是這一塊。
    作法:語意 `<button>` 的尺寸與圓角**都等於可視形狀**(貼邊 28 + `rounded-l-full`、在家 40 + `rounded-full`),漸層環是它自己的 2px padding,懸停微放大(`scale-[1.04]` + `--elevation-200-hover`)也掛在它身上,所以命中區、tooltip 錨點與可視形狀永遠同步。
    - **不外推、也不內縮**:外推會生出隱形帶,搶走底下內容的點擊,還把 tooltip 推遠(與鈕的距離恆為 8px,`OVERLAY_SIDE_OFFSET`)。
    - **tooltip 打開後可以被指標移進去**:未設 `disableHoverableContent` 時,游標離開鈕、穿過那 8px 空隙移向 tooltip 的期間 tooltip 不關,這是**刻意保留**的([WCAG 1.4.13](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html))。空隙不屬於鈕,點在那裡落到底下內容是正確的。
    - **貼邊鈕壓在別人的捲軸上時,鈕贏**(2026-09-04 user 拍板原話:「按鈕可能已經蓋到了表格的捲軸,但點按鈕仍應該觸發按鈕的事件而不應該是捲動捲軸,因為按鈕是蓋在表格上,fab 通常也都是 z-index 最上面的東西」):入口鈕是浮在內容之上的全域入口,它蓋到什麼,那一塊就歸它。
    - **機械閘**:`scripts/gates/browser/agent-fab-hit-area-invariant.mjs`(H1 可視形狀內 0 個死點 / H4 形狀外不得點得到(只容 1.5px 次像素,再多就是隱形帶)/ H5 定位殼不大於鈕 / H2 不越舞台右下緣 / H3 舞台零溢出;併在 `npm run test:agent-panel-invariants`)。它用 `elementFromPoint`,看不到原生捲軸,捲軸那一條只能用真實指標事件驗。要把可點範圍做大,做大的是**可視形狀**,不是加隱形邊;觸控裝置的最小尺寸準則本 DS 不採納(`ds-canonical/references/hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」)。
  - **靜止位置全由 CSS 對舞台錨定,不依賴量測**(2026-09-04 對抗式稽核登記的兩條之 (a),已修;(b) 是表格調欄寬的事,狀態只記在 `../DataTable/data-table-known-defects.spec.md` 缺陷表 U 列):貼邊 `top: clamp(50% − 14px, y, max(…, 100% − 2·loose − 68px))`、家 `top: calc(100% − loose − 40px)` + `right: var(--layout-space-loose)`;關面板重新掛載的第一格就在對的位置。閘 `scripts/gates/browser/agent-panel-reopen-state.mjs` N30 段、`scripts/tests/test-agent-fab-drag-zones.mjs`。
  - **點與拖**:兩種形態點一下都直接開面板;位移 < 8px 視為點擊。
    **拖曳(≥ 8px)放開不得開面板,且不得依賴事件時序**(2026-09-16 user:「拖拉 agent panel 的 fab 很容易一不小心就開啟 panel,但我明明就只是要移動它而已」):瀏覽器對同一顆鈕補發的 click 由旗標吞掉,旗標只在**下一次 pointerdown** 才清、不用計時器(遠端隔離 / 輸入代理的環境,click 會晚到);鍵盤合成的 click(detail 0)不吞。
    放開時若尚未判成拖曳,再以放開點走一次同一套位置計算 —— 中途的 pointermove 被合併或丟掉,也不會被當成點擊;已判成拖曳的,落點取最後一次移動。閘 `scripts/gates/browser/agent-fab-drag-click-invariant.mjs`。
  - **右緣帶**(磁吸區):寬固定 36(不隨密度;游標離右緣 ≤ 36 即進帶,已在帶內時再多 16px 才算離開);上緣 = 貼邊鈕圓心落在視窗中線(鈕頂 = 舞台高 ÷ 2 − 14);下緣 = 貼邊鈕底離家頂一個 loose(鈕頂 = 舞台高 − 2·loose − 68)。所以貼邊鈕只能從中線往下拖到家上方,不與家重疊、不壓分頁列;矮視窗放不下時整帶收成中線一點。判定用**指標**位置,不用鈕的位置。
    上緣在中線、只能往下拖是 user 說的意思(2026-09-03 原話:「“小鈕中心 y 不能大於視窗中心”這句原話,我不確定我是不是寫錯,我的意思是小按鈕其圓心會從視窗中心開始,然後只能再以視窗中心往視窗下方拖動到規範的位置,換言之貼邊區會在下半部吧？」);寬 36、遲滯 16、下緣算式是 AI 推導(BL-269)。
  - **拖 40 圓鈕(所見即所得)**:鈕全程跟著游標,整段拖曳期間右緣帶以**底色 + 三邊虛線框**標出;游標一進帶內,預覽當場變成貼邊鈕**貼在右緣、停在放開會落的高度**;放開在帶內 → 落定;放開在帶外 → 飛回家。
  - **拖 28 貼邊鈕**:不顯示帶;帶內沿 y 移動維持貼邊鈕;一出帶外當場變回 40 圓鈕、放開飛回家。
  - **帶的樣式**(AI 推導,BL-269;SSOT = `color.spec.md`「Drop target」段,含跟 FileUpload 拖入區的分工):底 `bg-drop-target`(`--primary` @ 15%,**兩模式都半透明**,因為它蓋在頁面內容上)+ **三邊 2px dashed** `border-drop-target-border`(= `--primary-hover`)。**貼右緣那側不畫線、不留圓角**(`border-r-0 rounded-l-md`)。
  - **等價路徑**:鍵盤 家 → `→` 貼邊(停在帶底 = 家頂上方一個 loose);貼邊 `↑↓` 16px、`←` / Home 回家;拖曳中 Esc 取消回原位。
    選單(右鍵 / Shift+F10)依狀態只給一項:家 =「縮小按鈕」`ArrowRightToLine`,貼邊 =「放大按鈕」`ArrowLeftFromLine`(線 = 右緣,箭頭方向 = 鍵盤 → / ←;2026-09-03 user 拍板「縮小按鈕與放大按鈕 + 前綴 icon」)。圖示不用 Maximize2(在 DS = 全螢幕)與 Panel 家族(= 面板本身)。
    選單 = DS `ContextMenu`(`../ContextMenu/context-menu.spec.md`,`anchor="trigger"`:右鍵、長按、Shift+F10 / 選單鍵都對齊這顆鈕,不開在指標旁 —— 那樣會蓋住鈕;在家時下方放不下、開在鈕上方,右緣對齊鈕;user 2026-12-23 看圖後改)。
    Tooltip 兩態不同:家「問我或推走我」(2026-09-03 user 文案,邀請拖曳)/ 貼邊「開啟智慧代理」(= aria-label);拖曳中不顯示。
  - **動作**(依 motion.spec.md):形態切換與帶底色淡入淡出 `--motion-duration-overlay` 150ms;飛回家與落點修正 `--motion-duration-surface` 250ms + enter 曲線;拖曳中跟指標不過渡;prefers-reduced-motion 全部直接落定。
  - **區域 → 落點表(可擴充)**:依序判定指標所在區域,命中即決定「預覽 = 落點」;沒命中 = 圓鈕跟游標、放開回家(不做「最近磁吸點」,那會從放開處跳走)。要加磁吸點(鏡像左緣、四角)只在 `agent-panel-fab.tsx` `SNAP_ZONES` 加一列,流程不變。
    加的時候守:以指標判定、一區一落點一形狀、邊界 16px 遲滯、區域不重疊且邊帶優先於角落、上緣 / 下緣永不設區(標題列 / 分頁列)。**指標 x 夾在舞台內再判區(超出右緣讀作右緣;y 不夾)**:拖過視窗右緣一樣算貼邊,越過帶的上緣或下緣就是沒命中(帶的下緣在家的上方,所以從家水平往右拖不會貼邊,要往上拖進帶裡)。
  - 位置由 consumer 受控/非受控(`placement / defaultPlacement / onPlacementChange`,`{kind:'home'}` / `{kind:'dock',y}`;具名常數 `AGENT_FAB_HOME` / `AGENT_FAB_DOCK_BOTTOM`),DS 不寫 storage;要跨 session 記憶由 consumer 存。
  - 對照:拖到側邊變小圖示同 [Copilot DAB](https://support.microsoft.com/en-us/office/foundations-experiences/copilot-dab/the-copilot-dynamic-action-button-in-word-excel-and-powerpoint);拖曳中就預告落點同 [Windows Snap](https://support.microsoft.com/en-us/windows/snap-your-windows-885a9b1e-a983-a3b1-16cd-c531795e6241);[Material 明文 FAB 不移動](https://m3.material.io/components/floating-action-button/guidelines),所以可拖在 DS 是 opt-in。
- A11y:`aria-label="開啟智慧代理"`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `elevation.spec.md`
- `toast.spec.md`
