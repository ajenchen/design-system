---
component: Tooltip
family: composite
variants: {}
sizes: {}
traits:
  - isOverlay
benchmark:
  - Radix Tooltip primitive: github.com/radix-ui/primitives/tree/main/packages/react/tooltip
  - Ant Design Tooltip: github.com/ant-design/ant-design/tree/master/components/tooltip
  - MUI Tooltip: github.com/mui/material-ui/tree/master/packages/mui-material/src/Tooltip
  - Polaris Tooltip: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Tooltip
---

# Tooltip 設計原則

## 定位

Tooltip 是 hover 或 focus 時出現的短文字提示，用於補充畫面上未能清楚傳達的資訊。
基於 Radix Tooltip（shadcn 包裝,https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/tooltip.tsx#L5）+ 橋接 DS token。

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

## 何時用

Tooltip 的判斷標準是：**畫面上的資訊是否已經足夠讓使用者理解？**

- **畫面不夠清楚 → 用 tooltip 補充。** 例如：icon-only 按鈕沒有文字 label，使用者需要 tooltip 才能確認這個 icon 代表什麼操作
- **畫面已經清楚 → 不需要 tooltip。** 例如：按鈕已有完整的文字 label（「儲存」「刪除」），tooltip 重複同樣的文字沒有價值
- **截斷文字 → 用 tooltip 顯示完整內容。** 但只有當文字實際被截斷時才顯示——tooltip 是補救機制，不是裝飾(怎麼量截斷、用哪個零件 → `../../patterns/element-anatomy/truncated-text.spec.md`)。只管一行的截斷;兩行以上被截斷的(說明、卡片標題)不出提示,點進詳情看全文【AI 推導】

## 出現時機

全產品統一一組時間參數，不因 tooltip 類型或位置而異——不一致的延遲會讓使用者無法建立穩定的操作預期。

**Warm-up pattern（暖機模式）**(一個行為的兩個階段,不是兩種不同的延遲)：

1. 首次 hover 某個觸發器 → 等初始延遲(0.5 秒,`MOTION_DELAY_PLAIN_MS`),確認是刻意停留而非滑鼠路過,避免游標掃過畫面時提示持續閃爍
2. Tooltip 出現後移到下一個觸發器 → 在掃描窗口期(0.3 秒,`MOTION_DELAY_SKIP_MS`)內即時切換,不再等待(toolbar 逐一掃描場景)
3. 離開所有觸發器超過掃描窗口期 → 系統冷卻,下次 hover 重新等待初始延遲

鍵盤聚焦立刻顯示,不等初始延遲(見「A11y 預設」)。所有 tooltip(包括 Button icon-only 自動產生的)共用這一組;數值只住 `../../tokens/motion/motion.ts`(哪種浮層用哪一檔延遲 → `../../tokens/motion/motion.spec.md`):初始延遲由 `Tooltip` 自己帶(Radix Root 的 `delayDuration` 優先於 Provider 同名設定),掃描窗口(`skipDelayDuration`)由全域 `TooltipProvider` 給,產品的 `<TooltipProvider>` 不必帶任何數字。

**觸控**(滑過才出現的浮層都照這一條:Tooltip、InfoTooltip、截斷提示、HoverCard;2026-12-04,BL-006;真機手感待 user 看預覽):手機 / 觸控走跟滑鼠同一條路、同一組時間參數,不另寫觸控規則(user 2026-09-26 原話「反而可能會考慮是否全面讓手機也有hover事件，然後整個行為都跟desktop web一樣，沒有任何客製。」,11-28「你把這題先記著列為待辦到時候再仔細通盤研究解決 root cause並達到預期目標就好」;實作 `../../lib/touch-hover.ts`)。手指按住觸發點超過初始延遲 = 停在上面 → 出現;點一下 = 桌機的「滑上去馬上按下去」→ 按下 / 點擊照樣收起,不出現(HoverCard 點一下的差別住 `../HoverCard/hover-card.spec.md`「邊界案例 / 空值」)。這一段只管要等延遲的浮層:滑過才出現的樣式(CSS `hover:`,例:人名標籤上的移除 ×)點一下就套上,點到別處才退。

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 預覽內容（名片、連結摘要），卡內動作在別處也做得到 | `HoverCard` | Tooltip 不可點擊；HoverCard 的內容只有滑鼠進得去 |
| 要操作（按鈕、輸入框，或鍵盤一定要到得了的連結）| `Popover` | 鍵盤進得去 |
| 需要長篇說明（多段文字 / 圖片）| `HoverCard` / 側邊 help panel | Tooltip 是一句話補充 |
| 欄位驗證錯誤 | inline error message | Tooltip 需要 hover 才能看到，錯誤必須 persistent |
| 必要資訊的唯一載體 | 直接顯示在畫面上 | Tooltip 要滑過停 0.5 秒才出現、滑開就收,使用者不知道那裡藏著東西,關鍵資訊不能只靠 hover〔UD-U1021-27〕 |
| 按鈕已有完整文字 label | 不要加 tooltip | 重複同樣的文字沒有價值 |

## 與 Button icon-only 的關係

Button 的 `iconOnly` 模式已內建自動 tooltip（以 `aria-label` 驅動），開發者不需要額外包 `<Tooltip>`。

**例外——`iconOnly` + `asChild`**：當 `iconOnly` 同時搭配 `asChild` 時，內建 tooltip wrapper **不啟動**（Radix Slot 只接受單一 child，Button 主動補 tooltip 會破壞單 child 規則）。此時 consumer 必須**自行傳入 child 的 `aria-label`** 給螢幕閱讀器，並視需要自行包 `<Tooltip>`（見 `../Button/button.spec.md` 與 `button.tsx` 的 asChild 警告）。

只有在非 Button 元素需要 tooltip 時，才手動使用 Tooltip 元件。圖示鈕的提示就是 `aria-label` 那一句,沒有另外的參數;要多說一點(例:檔案大小)就寫進 `aria-label`【AI 推導】。

## 內容完整性

Tooltip 是資訊的終點——內容只能是短篇、不可互動且能直接完整呈現的文字，不得再觸發 tooltip，也不應依賴截斷或省略。Tag、多標籤、卡片或其他 rich content 改用 HoverCard；需要操作的內容使用 Popover。

## 子元素色彩

Tooltip 底色是深色，子元素永遠套用 dark theme token（透過 `data-theme="dark"` wrapper）。元件放進 tooltip 自動適配深色背景，不需要特殊樣式。

## 底色:兩種主題都固定深色(Toast 為什麼反而反色)

**規則**:底色 `--tooltip` 在兩種頁面主題都是深色 —— 淺色頁 `--color-neutral-9-opaque`(黑 85% 疊白 ≈ #262626)、深色頁 `--color-neutral-5-opaque`(白 25% 疊黑 ≈ #404040)(值住 `../../tokens/color/semantic.css`),內容固定深色主題(上一段)。不跟著頁面反色;Toast 的 neutral / success 則反色(`../Toast/toast.spec.md`「Variant × Theme 策略」)。兩者分工如下,畫面維持現狀。

**理由**(AI 建議、user 採納:2026-12-15 user 問「所以門檻就是可以跟背後內容區分？」「確保視覺容易分辨但又不刺眼？」,協調者確認合理並建議維持現狀、把理由寫進規格,user 原話「照你建議」;BL-577):

1. **「注意到、知道在說明誰」由位置負責**:提示框是使用者自己滑過或聚焦才叫出來,出現在觸發點旁邊、使用者正在看的地方,顏色不必再搶注意。
2. **顏色只負責「跟背後內容分得開、不刺眼」**,背後也包含浮起來的面板:淺色頁的面板全白 → 深色底(#262626 對白 15.1:1);深色頁的面板近黑 → 比所有面板亮一階的 #404040(對 canvas #0A0A0A 1.9:1、對 `--surface-raised` #1F1F1F 1.6:1;白字對它 10.4:1,過 WCAG AA 的 4.5:1)。深色頁若也反色成白底,掃過工具列時(「出現時機」的掃描窗口,一個接一個連續出現)會是一連串刺眼的白塊。
3. **Toast 相反**:由系統從視窗角落冒出(預設右下,`../Toast/toast.spec.md`「落點」),不在使用者正在看的地方,位置解決不了「注意到」,只能靠顏色 → 跟頁面反差最大 = 反色。

**世界級對照**(一手原始碼,2026-12-16 讀;三種做法都有人用,我們照上面的理由選第一種):
- 同一種分法的先例:Fluent 2 的 `inverted` 外觀 —— Tooltip 兩種主題都深、Toast 深色主題變白([useTooltipStyles.styles.ts#L48-L50](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/react-components/react-tooltip/library/src/components/Tooltip/useTooltipStyles.styles.ts#L48-L50)、[useToastStyles.styles.ts#L27-L29](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/react-components/react-toast/library/src/components/Toast/useToastStyles.styles.ts#L27-L29));但這是兩個元件各自要另外選的外觀,預設 `normal` 跟著頁面。
- 兩者都反色:Material 3([PlainTooltipTokens.kt#L25-L26](https://github.com/androidx/androidx/blob/16cf24c096557e055154012c60c370ff6c218ce6/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/PlainTooltipTokens.kt#L25-L26))、Carbon 的預設([Tooltip.tsx#L131](https://github.com/carbon-design-system/carbon/blob/c7999bc3aef6181325a117f1c84b63fcdc239e69/packages/react/src/components/Tooltip/Tooltip.tsx#L131))。
- 提示框固定深色:Ant Design([tooltip/style/index.ts#L221-L228](https://github.com/ant-design/ant-design/blob/2e65ea2e21643f26f0c78c12a4a29c7a2b04b78b/components/tooltip/style/index.ts#L221-L228))、Primer([tooltip.json5#L4](https://github.com/primer/primitives/blob/f7b4734ec70024f3b558f2757727ec84f761c8c7/src/tokens/component/tooltip.json5#L4))。
- 「分得開但不刺眼」的反差:Fluent 2 inverted 提示深色 #3d3d3d 對頁面底 #292929 約 1.3:1([darkColor.ts#L67](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/tokens/src/alias/darkColor.ts#L67))、Ant Design #424242 對容器底 #141414 約 1.8:1([dark/colors.ts#L71](https://github.com/ant-design/ant-design/blob/2e65ea2e21643f26f0c78c12a4a29c7a2b04b78b/components/theme/themes/dark/colors.ts#L71));本 DS 1.6–1.9:1 在同一區間。

## Align 對齊

**Tooltip 走「輕量浮層」例外**(見 `../../tokens/elevation/elevation.spec.md`「擺放 › 適用範圍」)—— hover 觸發、純文字展示、寬度極窄(max 280px),底層定位採預設 `center` 與觸發點置中即可。不強制對齊 structured overlay 的 trigger-position canonical。

## Edge collision(避免貼 viewport 邊)

**`collisionPadding` default = 8**(`OVERLAY_COLLISION_PADDING`,與 Popover、HoverCard 同一個常數;邊距的唯一住處 `../../tokens/elevation/elevation.spec.md`「視窗邊緣碰撞」):Radix 會自動翻邊,但 padding 0 會讓 tooltip 貼齊 viewport 邊緣。consumer 需自訂傳 prop 即可覆寫。

## 最大寬度（元件級常數）

Tooltip 最大寬度 **280px**（見 `.tsx` 的 `max-w-[280px]`）——超過換行。避免單條 tooltip 占據過大空間遮蔽內容，同時保證文字可完整呈現（見「內容完整性」節，tooltip 是資訊終點，不截斷）。內距左右 12、上下 8,不隨密度變。

這個寬度是 Tooltip 自己的值,不開 token(判準 → `../../tokens/token-system.spec.md`「判斷流程(新增或檢查一個值時,照順序問三題)」)。

## 邊界狀態

- **空內容**:`TooltipContent` 的 `children` 為 `null` / `undefined` / `false` / 空字串時**不掛浮層**,trigger 原樣保留 —— 沒有補充內容就不該出現(見「何時用」)
- **外層已經有提示時,裡面的截斷提示不出**(2026-12-22,BL-816):兩個同時開會互相蓋住,所以只出外層那一個(例:停用欄位照 `../Field/field-controls.spec.md`「disabled 的停用原因」用 Tooltip 包住整格,欄位裡放不下的值也有自己的截斷提示)。`tooltip.tsx` 統一判,欄位與產品都不必另寫
  - **外層由產品控制開關時**(傳了 `open` 與 `onOpenChange`):開不開要等產品決定,裡面的先照出;外層真的開了,裡面的就收掉,一樣只留外層那一個
  - **裡面的照出**的情形:外層這一次不會開(沒有內容、壓著、產品控制而這次沒開)、兩個出在不同側(選單項的停用原因出在行尾側,見下方)、鍵盤焦點落在裡面那個元素
  - **反過來也只出一個**(BL-846):放不下的值包住整個欄位、滑鼠直接落在裡面有自己提示的按鈕上(選單、日期、多選欄位的清除 ×)時,只出按鈕那一個
- **外層沒有 `TooltipProvider`**(2026-12-22,BL-816):提示照樣能用、畫面不壞。`Tooltip` 在外層一份都沒有時就地補一份,時間參數跟 DS 預設相同;外層有就一律用外層的,不另包(自包會蓋掉應用層的設定,`../../../ds-canonical/rules/ui-development.md`「元件不得自包全域 Provider」)。補的那一份只管那一個提示,掃描窗口不共用:逐一滑過一排圖示鈕時每一顆都重新等初始延遲,所以應用層最外層仍要包一次(`README.md`「App-level Provider」)。只認 DS 匯出的 `TooltipProvider`,直接用 Radix 原生的不算有包
- **Loading**:Tooltip API 無 loading prop 或內建 async state；content 的資料生命週期由 consumer own。
- **鍵盤聚焦帶來的捲動**:聚焦之後緊接著的那一段捲動(焦點仍在觸發點或它裡面的同一個元素【AI 推導 2026-12-27:焦點在欄位裡的連結上,跟焦點在欄位自己上是同一件事】、離聚焦或上一個被放過的捲動不到 150ms、總長不超過 1 秒)不關提示;之後使用者自己捲動、Esc、點擊、失焦、指標離開、別的提示打開,一律照 Radix 關閉
  - 為什麼:Tab 到捲動容器裡看不見的觸發點時,瀏覽器會捲到看得見它,而 Radix 對任何「包含觸發點」的祖先捲動一律關閉([radix-ui/primitives tooltip.tsx#L546-L552](https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/tooltip/src/tooltip.tsx#L546-L552))→ Tab 到的那顆永遠看不到提示,違反 [WCAG 2.2 SC 1.4.13](https://www.w3.org/TR/WCAG22/#content-on-hover-or-focus)「Persistent」。React Aria 對 input / textarea 的捲動也有同類例外([useCloseOnScroll.ts#L52-L57](https://github.com/adobe/react-spectrum/blob/360e35170568dfc99a2baaa78e6b7bdd36458d91/packages/react-aria/src/overlays/useCloseOnScroll.ts#L52-L57))
  - 實作 `tooltip.tsx`「聚焦帶來的捲動不關提示」;閘 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` R3k、`escape-and-focus-contract-invariant.mjs` `T-truncated-gap`(焦點在欄位裡面的)
- **錨點失去版面**:觸發點被藏起來(`display:none` 祖先 / keep-mounted 收起 / 隱藏的 docs 分頁 / 虛擬捲動回收)或卸載時,**浮層不得被畫出來**。內容 portal 到 body,不會跟著被藏,而錨點量出來是 0×0 → Radix 會把它畫到視窗左上角(2026-09-16 user 回報)。DS 預設開 `hideWhenDetached`(SSOT:`tokens/elevation/overlay-geometry.ts` `OVERLAY_HIDE_WHEN_DETACHED`;Popover / HoverCard / DropdownMenu 同一顆常數),錯位的那一幀不可能被畫出來。整列連浮層一起卸下的(虛擬捲動),捲回來是重新掛上的:自己記開關的浮層是關著的,要留著就把 `open` 放在列外面受控【AI 推導】。機械閘:`scripts/gates/browser/overlay-detached-anchor-invariant.mjs`

## 受控開關(open / defaultOpen / onOpenChange)

Radix idiom passthrough:`open`(受控)/ `defaultOpen`(非受控初始開啟)/ `onOpenChange`(開關回報)三 prop 語意與 Radix Root 一致;`open` 與 `defaultOpen` 同傳時 `open` 勝。DS `Tooltip` wrapper **恆以受控模式掛 Radix Root** —— `open` 未傳時由內部 state 鏡射 Radix 的 hover/focus/delay 決策,開/關**時機**仍由 Radix 決定;這樣截斷提示的 `open={isTruncated ? undefined : false}` 才不會反覆 controlled ↔ uncontrolled 切換(dev warning)。

## 觸發點是停用的控件(2026-11-26,只放指向)

Tooltip 靠觸發點收到指標事件才出現;原生 `disabled` 的元素靠不住 —— Tab 停不到、聚焦不了,鍵盤與讀屏使用者拿不到說明;Button 的 `aria-disabled` 與原生 `disabled` 的差別在「Tab 停得到、聚焦也出 Tooltip、讀屏念原因」(`../Button/button.spec.md`「狀態疊加」表)。要說明「為什麼停用」時,做法住在各元件自己的規格:

- **按鈕**:改用 `aria-disabled`(Button 的 `disabledReason`),Tab 停得到、滑過或聚焦都出 Tooltip → `../Button/button.spec.md`「狀態疊加」表的 `aria-disabled` 列
- **欄位**:Tooltip 包住整個 Field(外層 `<div>` 不是停用元素)→ `../Field/field-controls.spec.md`「disabled 的停用原因」
- **選單項等其他元件**:停用時同樣要說明原因(與按鈕、欄位同一套設計語言),用 Tooltip 說明、出在選項側邊不蓋住其他選項、不把原因寫在項目裡;原話與配套(鍵盤停得到、讀屏固定念原因、時機、長原因)住 `../DropdownMenu/dropdown-menu.spec.md`「停用項的原因」(`disabledReason`,BL-003)。Command / SelectMenu 的選項同一套(`../Command/command.spec.md`「邊界案例」Disabled item);分段控制的項目同一套、Tooltip 出在上方(橫排,上下不蓋相鄰選項)→ `../SegmentedControl/segmented-control.spec.md`「狀態 › disabled」。滑鼠移過帶來的聚焦(Radix 選單把焦點搬到項目上)當成滑過,照初始延遲走(`tooltip.tsx` `markFocusAsHover`)
- **產品還沒做的動作**(產品 canary 回報 C18 / C20):不改成停用,沒反應就先沒反應(user 2026-11-26 原話「我們應該不用特別處理吧？」)

## 禁止事項

- ❌ 不要把 Tooltip 直接掛在原生 `disabled` 的元素上——鍵盤與讀屏使用者拿不到說明;照上一段「觸發點是停用的控件」的做法
- ❌ 不要在已有完整 label 的按鈕上加 tooltip 重複同樣的文字
- ❌ 不要在 tooltip 裡放互動元素——改用哪個見「何時不用」
- ❌ 不要把 tooltip 當作必要資訊的唯一載體——理由見「何時不用」〔UD-U1021-27〕
- ❌ 不要為個別 tooltip 設定不同的延遲時間——全產品統一一組參數
- ❌ 不要在 tooltip 內截斷資訊——tooltip 是資訊終點，內容必須完整
- ❌ 不要對 `TooltipContent` 傳空內容——空 tooltip 是無意義的視覺雜訊(空值時元件不掛浮層,見「邊界狀態」)

---

## 為何無 ColorMatrix / SizeMatrix / StateBehavior

Tooltip 是**單一職責 hover 提示 primitive**(一句話補充),刻意無變體:

- **無 ColorMatrix**:Tooltip 固定一種視覺(`--tooltip` bg + white text,內部 wrapper 強制 `data-theme="dark"`——不隨頁面主題反轉,dark mode 下 `--tooltip` 有自己的深色值;理由見「底色:兩種主題都固定深色」),無 variant / severity / hue。若需要有色 hint,那是 Popover / HoverCard 的職責。故無 color matrix。
- **無 SizeMatrix**:Tooltip 無 size prop,尺寸由內容 + max-width 常數決定(本 spec「最大寬度」段)。不提供 sm/md/lg tier——短文字 hint 不需要尺寸變體。
- **無 StateBehavior**:Tooltip 是 passive 出現 / 消失(hover / focus 觸發,見「出現時機」段),無 hover / selected / active / disabled 這類互動元件 state。開 / 關行為由 Radix primitive 處理,寫在 `Overview` 的 usage 說明已足夠。

對應 anatomy story:保留 `Overview` + `Inspector`(side 切換 + token 對照 + 換邊與動畫;Tooltip 走 `align="center"` 輕量浮層例外,見「Align 對齊」段,無 align 軸矩陣)。

---

## 相關

- `../HoverCard/hover-card.spec.md` — hover 觸發的可互動浮層（**Tooltip vs HoverCard 的分界 SSOT 在 HoverCard spec**「與 Tooltip 的分界」段落）
- `../Button/button.spec.md` — `iconOnly` 模式自動產生 tooltip（由 aria-label 驅動）
- `../../tokens/elevation/elevation.spec.md`「浮層間距（sideOffset）」— Tooltip 離觸發點的間距;「疊放順序」— Tooltip `z-[70]`,蓋在 Toast(`z-[60]`)與所有 modal / 浮層之上,在它上面的只有拖曳影像(2026-12-20 起經 portal 掛到 `body`)(原話、理由、世界級對照與閘都在該節)
- 本檔搬出的經過(舊寫法、更正、完整的世界級引文)逐字住 `governance/archive/2026-12-23-spec-moved/tooltip.md`

## A11y 預設

**ARIA / Pattern**:繼承 Radix `tooltip` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/tooltip#accessibility)。

**說明跟觸發點的讀屏名稱同字時不掛描述**(2026-11-28;觸發點是輸入框時,跟它的值同字也不掛,2026-12-22;角色是輸入框、下拉欄位的那一格,值 = 裡面的字,提示就是全部、或就是其中截斷的那一段時不掛,例:人員欄位的頭像 + 名字,2026-12-26):圖示鈕(`aria-label` = 提示字)、`InfoTooltip`(讀屏名稱 = 說明)這類觸發點,讀屏念完名稱會再把同一句當描述念一次。

- **規則**【AI 推導】:讀屏停在觸發點上,本來就會念出提示的整句(在名稱、值、或觸發點自己常駐的描述裡)→ 觸發點不掛 `aria-describedby`;念不到的(截斷字的全文 vs 欄位名稱、有補充的說明)照掛;consumer 自己傳的 `aria-describedby` 一律照留。例:截斷的 Tag(名稱「全文 移除 全文」)、新分頁的連結(「標題 （在新分頁開啟）」)、行事曆事件(「標題，時間」)、停用原因(常駐的描述就是原因)。
- **「同字」** = 兩邊都把連續空白(含換行、不換行空白、全形空白)併成一個半形空白、去掉頭尾後,提示整句一字不差(大小寫、標點不同算不同字),前後沒有還接著的字或數字(值「12」、提示「2」是兩回事,「1,200」裡也沒有「200」)。
- **讀屏名稱**照 accname 的先後取 `aria-labelledby` → `aria-label` → 按鈕 / 連結等「名稱取自內容」角色自己的文字(略過 `aria-hidden` 與沒畫出來的子孫)→ `title`。沒有角色的 `<span>` / `<div>`:停得到焦點的(Tag)也取自己的文字,鍵盤停上去時瀏覽器就是這樣給名稱;停不到的不算有名稱。`<article>`、`<figure>` 等有自己角色的元素,加了 `tabindex` 瀏覽器也不給名稱,同樣不算;`<li>` 給不給要看外層清單的角色,也不算(判不準時寧可多念,不能沒人念)。
- **依據**:APG 把提示定為觸發點的描述(<https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/>);HTML 原生 `title` 用來當名稱就不再當描述(HTML-AAM「Accessible Description Computation」,<https://www.w3.org/TR/html-aam-1.0/#accdesc-computation>);MUI Tooltip 同一句話只擔一個角色(<https://mui.com/material-ui/react-tooltip/>);Atlassian Tooltip 提示字跟觸發點一樣時關掉給讀屏的那一份,免得念兩次(`isScreenReaderAnnouncementDisabled`,<https://cdn.jsdelivr.net/npm/@atlaskit/tooltip@24.4.11/dist/types/types.d.ts>);Fluent Tooltip 提示字別處已經念得到時不掛(`relationship="inaccessible"`,<https://cdn.jsdelivr.net/npm/@fluentui/react-tooltip@9.10.9/dist/index.d.ts>)。
- **實作**:Radix 一律替觸發點掛 `aria-describedby`、傳值蓋不掉,所以 DS 在 Radix 的觸發點底下多包一層、最後才寫(`tooltip.tsx`「說明跟觸發點的讀屏名稱同字時不掛描述」);機械閘:`scripts/gates/browser/overlay-story-contract-invariant.mjs` R26。

**Keyboard 行為**:

- Tab — focus trigger 時顯示(立刻,不等初始延遲;選單項因滑過而得到的焦點照滑過的延遲)
- Esc — 關閉
- **浮層打開時的第一個焦點不顯示**(Dialog、Sheet、Popover 的開啟落點,`../Dialog/dialog.spec.md`「A11y 預設」)【AI 推導 2026-12-27,BL-1450】:用鍵盤打開、停在圖示鈕上時提示會蓋住剛打開的內容,還要多按一次 Esc 才關得掉。使用者按 Tab 離開再回來照常顯示。實作 `tooltip.tsx` `focusWithoutTooltip`;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-open-landing-quiet。
- **AI 面板用鍵盤收起、底下還有對話框時,入口鈕拿到焦點不顯示**【AI 推導 2026-12-29】:同一個理由,提示會多吃一下 Esc;這一下照 `../AgentPanel/agent-panel.spec.md`「Esc 與關閉語意」要交給對話框。
- **不帶鍵盤焦點框的焦點不顯示提示**(2026-11-26):聚焦時只有焦點是 `:focus-visible`(鍵盤 Tab、鍵盤 Esc 關浮層後還回來的焦點)才顯示;用滑鼠關掉浮層後由程式還給觸發點的焦點(`lib/overlay-focus-return.ts`)、指標給的焦點(點欄位標籤,`data-pointer-focus`;2026-12-23)都不帶出提示 —— 不是使用者聚焦到它。滑過照常顯示。由 DS `TooltipTrigger` 統一擋(`tooltip.tsx`「程式搬來的焦點不開提示」;被擋的那一下不動到「出現時機」的初始延遲),全 DS 的提示(含截斷提示)同一條,元件不各自另寫。世界級:React Aria 聚焦時只在 `isFocusVisible()` 才顯示([useTooltipTrigger.ts#L118-L124](https://github.com/adobe/react-spectrum/blob/6dec77beccf0545a04318e6a01b8eb9cbe2dccc6/packages/react-aria/src/tooltip/useTooltipTrigger.ts#L118-L124))。機械閘:`scripts/gates/browser/calendar-month-invariant.mjs` DT-tip、DT-tip-delay。
  - 截斷提示另有一條:程式把焦點放到剛出現的字上,帶著焦點框第一次也不出 → `../../patterns/element-anatomy/truncated-text.spec.md`「A11y 預設」。

**Focus**:non-modal hover/focus surface — focus 開啟 surface,**不 trap**,focus 仍在 trigger,Esc 關閉。Visible focus ring 由 trigger 元件自身的 focus-visible 樣式提供(Tooltip 本體不另加焦點框)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `calendar.spec.md`
- `coachmark.spec.md`
- `date-picker.spec.md`
- `dialog.spec.md`
- `dropdown-menu.spec.md`
- `hover-card.spec.md`
- `info-tooltip.spec.md`
- `inline-edit.spec.md`
- `input.spec.md`
- `link-input.spec.md`
- `motion.spec.md`
- `overlay-surface.spec.md`
- `popover.spec.md`
- `profile-card.spec.md`
- `steps.spec.md`
