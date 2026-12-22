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
- **截斷文字 → 用 tooltip 顯示完整內容。** 但只有當文字實際被截斷時才顯示——tooltip 是補救機制，不是裝飾

## 出現時機

全產品統一一組時間參數，不因 tooltip 類型或位置而異——不一致的延遲會讓使用者無法建立穩定的操作預期。

**Warm-up pattern（暖機模式）：**

1. 使用者首次 hover 某個觸發器 → 等待初始延遲，確認是刻意停留而非滑鼠路過，避免游標掃過畫面時提示持續閃爍
2. Tooltip 出現後，使用者移到下一個觸發器 → 在掃描窗口期內，tooltip 即時切換，不再等待（toolbar 逐一掃描場景）
3. 使用者離開所有觸發器超過掃描窗口期 → 系統冷卻，下次 hover 重新等待初始延遲

**觸控(2026-12-04,BL-006;真機手感待 user 看預覽)**:手機 / 觸控走跟滑鼠同一條路、同一組時間參數,不另寫觸控規則(user 2026-09-26 原話「反而可能會考慮是否全面讓手機也有hover事件，然後整個行為都跟desktop web一樣，沒有任何客製。」,11-28「你把這題先記著列為待辦到時候再仔細通盤研究解決 root cause並達到預期目標就好」;實作 `../../lib/touch-hover.ts`)。手指按住觸發點超過初始延遲 = 停在上面 → 出現;點一下 = 桌機的「滑上去馬上按下去」→ 按下 / 點擊照樣收起,不出現。

這是一個行為的兩個階段,不是兩種不同的延遲。所有 tooltip(包括 Button icon-only 自動產生的)共享同一組參數——初始延遲由 DS shared constant `MOTION_DELAY_PLAIN_MS`(Tooltip Root wrapper 預設 `delayDuration`;Radix Root prop 優先於 Provider 同名設定)統一,warm-up 掃描窗口(`skipDelayDuration`)由全域 `TooltipProvider` 控制,預設值 = DS shared constant `MOTION_DELAY_SKIP_MS`(300,與 Radix 預設同值;和 `MOTION_DELAY_PLAIN_MS` 同住 `../../tokens/motion/motion.ts`,2026-12-01 BL-148 起由 DS 給,產品的 `<TooltipProvider>` 不必帶任何數字)。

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

只有在非 Button 元素需要 tooltip 時，才手動使用 Tooltip 元件。

## 內容完整性

Tooltip 是資訊的終點——內容只能是短篇、不可互動且能直接完整呈現的文字，不得再觸發 tooltip，也不應依賴截斷或省略。Tag、多標籤、卡片或其他 rich content 改用 HoverCard；需要操作的內容使用 Popover。

## 子元素色彩

Tooltip 底色是深色，子元素永遠套用 dark theme token（透過 `data-theme="dark"` wrapper）。元件放進 tooltip 自動適配深色背景，不需要特殊樣式。

## 底色:兩種主題都固定深色(Toast 為什麼反而反色)

**規則**:底色 `--tooltip` 在兩種頁面主題都是深色 —— 淺色頁 `--color-neutral-9-opaque`(黑 85% 疊白 ≈ #262626)、深色頁 `--color-neutral-5-opaque`(白 25% 疊黑 ≈ #404040)(`../../tokens/color/semantic.css` 第 201、490 行),內容固定深色主題(上一段)。不跟著頁面反色;Toast 的 neutral / success 則反色(`../Toast/toast.spec.md`「Variant × Theme 策略」)。兩者分工如下,畫面維持現狀。

**理由**(AI 建議、user 採納:2026-12-15 user 問「所以門檻就是可以跟背後內容區分？」「確保視覺容易分辨但又不刺眼？」,協調者確認合理並建議維持現狀、把理由寫進規格,user 原話「照你建議」;BL-577):

1. **「注意到、知道在說明誰」由位置負責**:提示框是使用者自己滑過或聚焦才叫出來,出現在觸發點旁邊、使用者正在看的地方,顏色不必再搶注意。
2. **顏色只負責「跟背後內容分得開、不刺眼」**,背後也包含浮起來的面板:淺色頁的面板全白 → 深色底(#262626 對白 15.1:1);深色頁的面板近黑 → 比所有面板亮一階的 #404040(對 canvas #0A0A0A 1.9:1、對 `--surface-raised` #1F1F1F 1.6:1;白字對它 10.4:1,過 WCAG AA 的 4.5:1)。深色頁若也反色成白底,掃過工具列時(「出現時機」的掃描窗口,一個接一個連續出現)會是一連串刺眼的白塊。
3. **Toast 相反**:由系統從視窗角落冒出(預設右下,`../Toast/toast.spec.md`「落點」),不在使用者正在看的地方,位置解決不了「注意到」,只能靠顏色 → 跟頁面反差最大 = 反色。

**世界級對照**(一手原始碼,2026-12-16 讀):
- 同一種分法的先例:Fluent 2 的 `inverted` 外觀 —— Tooltip 用 `colorNeutralBackgroundStatic`(淺色 #333333、深色 #3d3d3d,兩種主題都深),Toast 用 `colorNeutralBackgroundInverted`(淺色 #292929、深色變白 #ffffff)([useTooltipStyles.styles.ts#L48-L50](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/react-components/react-tooltip/library/src/components/Tooltip/useTooltipStyles.styles.ts#L48-L50)、[useToastStyles.styles.ts#L27-L29](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/react-components/react-toast/library/src/components/Toast/useToastStyles.styles.ts#L27-L29)、[lightColor.ts#L93-L97](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/tokens/src/alias/lightColor.ts#L93-L97)、[darkColor.ts#L93-L97](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/tokens/src/alias/darkColor.ts#L93-L97));但這是兩個元件各自要另外選的外觀,預設 `normal` 跟著頁面([Tooltip.types.ts#L54-L60](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/react-components/react-tooltip/library/src/components/Tooltip/Tooltip.types.ts#L54-L60)、[useToastStyles.styles.ts#L23](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/react-components/react-toast/library/src/components/Toast/useToastStyles.styles.ts#L23))。
- 兩者都反色:Material 3 的 PlainTooltip 與 Snackbar 都用 `InverseSurface`,深色主題是淺色 Neutral90([PlainTooltipTokens.kt#L25-L26](https://github.com/androidx/androidx/blob/16cf24c096557e055154012c60c370ff6c218ce6/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/PlainTooltipTokens.kt#L25-L26)、[SnackbarTokens.kt#L40-L41](https://github.com/androidx/androidx/blob/16cf24c096557e055154012c60c370ff6c218ce6/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/SnackbarTokens.kt#L40-L41)、[ColorDarkTokens.kt#L37-L38](https://github.com/androidx/androidx/blob/16cf24c096557e055154012c60c370ff6c218ce6/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/ColorDarkTokens.kt#L37-L38));Carbon 的 Tooltip 預設 `highContrast` 用 `background-inverse`(g100 深色主題是 gray 10),Toast 也用 `background-inverse`([Tooltip.tsx#L131](https://github.com/carbon-design-system/carbon/blob/c7999bc3aef6181325a117f1c84b63fcdc239e69/packages/react/src/components/Tooltip/Tooltip.tsx#L131)、[_popover.scss#L106-L110](https://github.com/carbon-design-system/carbon/blob/c7999bc3aef6181325a117f1c84b63fcdc239e69/packages/styles/scss/components/popover/_popover.scss#L106-L110)、[g100/theme.tokens.json#L115-L117](https://github.com/carbon-design-system/carbon/blob/c7999bc3aef6181325a117f1c84b63fcdc239e69/packages/themes/tokens/themes/g100/theme.tokens.json#L115-L117)、[_toast-notification.scss#L70-L76](https://github.com/carbon-design-system/carbon/blob/c7999bc3aef6181325a117f1c84b63fcdc239e69/packages/styles/scss/components/notification/_toast-notification.scss#L70-L76))。
- 提示框固定深色:Ant Design 深色主題的提示底(tooltip 樣式的 `tooltipBg`)= 黑底加亮 26%(≈ #424242),通知底 `colorBgElevated` 跟著頁面變深、不反色([dark/colors.ts#L70-L73](https://github.com/ant-design/ant-design/blob/2e65ea2e21643f26f0c78c12a4a29c7a2b04b78b/components/theme/themes/dark/colors.ts#L70-L73)、[tooltip/style/index.ts#L221-L228](https://github.com/ant-design/ant-design/blob/2e65ea2e21643f26f0c78c12a4a29c7a2b04b78b/components/tooltip/style/index.ts#L221-L228)、[notification/style/index.ts#L145](https://github.com/ant-design/ant-design/blob/2e65ea2e21643f26f0c78c12a4a29c7a2b04b78b/components/notification/style/index.ts#L145));Primer 的提示底是 `bgColor.emphasis`「High-emphasis dark background」,深色主題換 neutral.7、仍是深色([tooltip.json5#L4](https://github.com/primer/primitives/blob/f7b4734ec70024f3b558f2757727ec84f761c8c7/src/tokens/component/tooltip.json5#L4)、[bgColor.json5#L87-L102](https://github.com/primer/primitives/blob/f7b4734ec70024f3b558f2757727ec84f761c8c7/src/tokens/functional/color/bgColor.json5#L87-L102))。
- 「分得開但不刺眼」的反差:Fluent 2 inverted 提示深色 #3d3d3d 對頁面底 `colorNeutralBackground1` #292929 約 1.3:1([darkColor.ts#L67](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/tokens/src/alias/darkColor.ts#L67))、Ant Design #424242 對容器底 `colorBgContainer` #141414 約 1.8:1([dark/colors.ts#L71](https://github.com/ant-design/ant-design/blob/2e65ea2e21643f26f0c78c12a4a29c7a2b04b78b/components/theme/themes/dark/colors.ts#L71));本 DS 1.6–1.9:1 在同一區間。

## Align 對齊

**Tooltip 走「輕量浮層」例外**(見 `../../tokens/elevation/elevation.spec.md`「擺放 › 適用範圍」)—— hover 觸發、純文字展示、寬度極窄(max 280px),底層定位採預設 `center` 與觸發點置中即可。不強制對齊 structured overlay 的 trigger-position canonical。

## Edge collision(避免貼 viewport 邊)

**`collisionPadding` default = 8**(消費 `OVERLAY_COLLISION_PADDING` overlay 家族 canonical,與 Popover、HoverCard 一致;邊距的唯一住處 `../../tokens/elevation/elevation.spec.md`「視窗邊緣碰撞」—— HoverCard 2026-12-08 BL-352 前用 12「補 Radix rounding」,實量修前貼邊就是 12、沒有少,舊理由不成立,已改回 8),Radix `avoidCollisions` 預設 true 會自動翻邊,但 padding 0 會讓 tooltip **貼齊 viewport 邊緣**(視覺上擠)。default 8 讓 tooltip 跟 viewport 邊保留最少 8px 呼吸距離。consumer 需自訂傳 prop 即可覆寫。

本 DS 選 8px 是為了與 overlay 家族共用 collision 常數，避免單一元件另立近似值。

## 最大寬度（元件級常數）

Tooltip 最大寬度 **280px**（見 `.tsx` 的 `max-w-[280px]`）——超過換行。避免單條 tooltip 占據過大空間遮蔽內容，同時保證文字可完整呈現（見「內容完整性」節，tooltip 是資訊終點，不截斷）。內距左右 12、上下 8,不隨密度變。

**單一元件的 canonical 寬度屬於該元件自己的 design spec，不抽為跨元件 token**。Token 系統只管共享值（如 `--field-height-*`、`--layout-space-*`）；單一元件獨有的結構常數留在 component code + 本 spec。

## 邊界狀態

- **看不出藏著資訊**:tooltip 要滑過停 0.5 秒(plain 檔 `MOTION_DELAY_PLAIN_MS`,`tokens/motion/motion.spec.md`)才出現、滑開就收,使用者不知道那裡藏著東西——必要資訊不可只靠 tooltip 承載〔UD-U1021-27〕(見「何時不用」「禁止事項」)
- **長文字**:超過 max-width 280px 自動換行、完整呈現不截斷(見「最大寬度」「內容完整性」)
- **貼近 viewport 邊**:Radix 自動翻邊 + `collisionPadding` 8px 呼吸距離(見「Edge collision」)
- **空內容**:`TooltipContent` 的 `children` 為 `null` / `undefined` / `false` / 空字串時**不掛浮層**——不渲染帶 padding 的空 `role="tooltip"` 殼,trigger 原樣保留。Tooltip 是資訊補救機制(見「何時用」),沒有補充內容就不該出現。實作於 `tooltip.tsx` 的 `TooltipContent` 以空值 guard 提早 return null 落地
- **外層已經有提示時,裡面的截斷提示不出**(2026-12-22,BL-816):停用欄位照 `../Field/field-controls.spec.md`「disabled 的停用原因」用 Tooltip 包住整格時,欄位裡放不下的值也有自己的截斷提示;兩個同時開會互相蓋住,所以只出外層那一個(產品刻意寫的說明)。`tooltip.tsx` 統一判,欄位與產品都不必另寫。外層這一次不會開(沒有內容、壓著)、兩個出在不同側(選單項的停用原因出在行尾側,見下方)、或鍵盤焦點落在裡面那個元素時,裡面的照出。反過來也只出一個(2026-12-22,BL-846):放不下的值包住整個欄位、滑鼠直接落在裡面有自己提示的按鈕上(選單、日期、多選欄位的清除 ×)時,只出按鈕那一個
- **外層沒有 `TooltipProvider`**(2026-12-22,BL-816):提示照樣能用、畫面不壞。`Tooltip` 在外層一份都沒有時就地補一份,時間參數跟 DS 預設相同;外層有就一律用外層的,不另包(自包會蓋掉應用層的設定,`../../../ds-canonical/rules/ui-development.md`「元件不得自包全域 Provider」)。補的那一份只管那一個提示,掃描窗口不共用:逐一滑過一排圖示鈕時每一顆都重新等初始延遲,所以應用層最外層仍要包一次(`README.md`「App-level Provider」)。只認 DS 匯出的 `TooltipProvider`,直接用 Radix 原生的不算有包
- **Loading**:Tooltip API 無 loading prop 或內建 async state；content 的資料生命週期由 consumer own。
- **鍵盤聚焦帶來的捲動**(2026-11-05,AppShell 主標頭佈局 820 寬 Tab 到細列列鈕不開 Tooltip):觸發點在捲動容器裡、聚焦當下不在可視範圍時,瀏覽器會把容器捲到看得見它 —— 那一下 scroll 事件在「聚焦打開提示」之後才派送,而 Radix 對任何「包含觸發點」的祖先捲動一律關閉提示([radix-ui/primitives tooltip.tsx#L546-L552](https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/tooltip/src/tooltip.tsx#L546-L552)),結果是 Tab 到的那顆永遠看不到提示,違反上方「A11y 預設」的「Tab — focus trigger 時顯示」與 [WCAG 2.2 SC 1.4.13](https://www.w3.org/TR/WCAG22/#content-on-hover-or-focus)「Persistent:…remains visible until the hover or focus trigger is removed」(焦點還在觸發點上)。**規則**:聚焦之後緊接著的那一段捲動(焦點仍在觸發點、離聚焦或上一個被放過的捲動不到 150ms、總長不超過 1 秒)不關提示;之後使用者自己捲動、Esc、點擊、失焦、指標離開、別的提示打開,一律照 Radix 關閉。同一種「自己造成的捲動不算」的例外,React Aria 對 input / textarea 的捲動也不關浮層([useCloseOnScroll.ts#L52-L57](https://github.com/adobe/react-spectrum/blob/360e35170568dfc99a2baaa78e6b7bdd36458d91/packages/react-aria/src/overlays/useCloseOnScroll.ts#L52-L57));MUI Tooltip 則完全沒有捲動關閉([Tooltip.js](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Tooltip/Tooltip.js) 全檔無 scroll 處理)。實作:`tooltip.tsx`「聚焦帶來的捲動不關提示」(DS `TooltipTrigger` 記下聚焦的觸發點與時間,`Tooltip` 在 scroll 事件派送中收到關閉時判斷);機械閘 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` R3k(真按 Tab 走到細列列鈕,途中外層捲動容器捲過,600ms 後提示仍開著)
- **錨點失去版面**(2026-09-16 user 回報:關閉那顆按鈕的 tooltip 會先跑到視窗左上角閃一下):觸發點被藏起來(`display:none` 祖先 / keep-mounted 收起 / 隱藏的 docs 分頁 / 虛擬捲動回收)或卸載時,**浮層不得被畫出來**。內容 portal 到 body,不會跟著被藏;錨點量出來是 0×0,Radix 仍會拿它算位置 → `(0, sideOffset)` 視窗左上角,關閉動畫還會在那裡播完。DS 預設開 `hideWhenDetached`(SSOT:`tokens/elevation/overlay-geometry.ts` `OVERLAY_HIDE_WHEN_DETACHED`;Popover / HoverCard / DropdownMenu 同一顆常數),位置與 `visibility:hidden` 由同一次定位計算寫進同一個 style 物件,所以錯位的那一幀不可能被畫出來。機械閘:`scripts/gates/browser/overlay-detached-anchor-invariant.mjs`(修前的 build 跑它會紅在 `translate(0px, 8px)`)。

## 受控開關(open / defaultOpen / onOpenChange)

Radix idiom passthrough:`open`(受控)/ `defaultOpen`(非受控初始開啟)/ `onOpenChange`(開關回報)三 prop 語意與 Radix Root 一致。實作上 DS `Tooltip` wrapper **恆以受控模式掛 Radix Root**——`open` 未傳時由 wrapper internal state 鏡射 Radix 的 hover/focus/delay 決策(`defaultOpen` seed internal state),開/關**時機**仍由 Radix 決定(見「為何無 StateBehavior」)。理由:`truncated-text.tsx` 截斷抑制 canonical `open={isTruncated ? undefined : false}` 若直通 Radix 會反覆 controlled ↔ uncontrolled 切換(dev warning 噪音,consumer 實證)。`open` 與 `defaultOpen` 同傳時 `open` 勝(Radix idiom)。

## 觸發點是停用的控件(2026-11-26,只放指向)

Tooltip 靠觸發點收到指標事件才出現;原生 `disabled` 的元素靠不住 —— Tab 停不到、聚焦不了,鍵盤與讀屏使用者拿不到說明;Button 的 `aria-disabled` 與原生 `disabled` 的差別在「Tab 停得到、聚焦也出 Tooltip、讀屏念原因」(`../Button/button.spec.md`「狀態疊加」表)。要說明「為什麼停用」時,做法住在各元件自己的規格:

- **按鈕**:改用 `aria-disabled`(Button 的 `disabledReason`),Tab 停得到、滑過或聚焦都出 Tooltip → `../Button/button.spec.md`「狀態疊加」表的 `aria-disabled` 列
- **欄位**:Tooltip 包住整個 Field(外層 `<div>` 不是停用元素)→ `../Field/field-controls.spec.md`「disabled 的停用原因」
- **選單項等其他元件**:停用時同樣要說明原因(與按鈕、欄位同一套設計語言;user 2026-11-28 原話「若是變成 disable 狀態按照我們ds的一致設計語言本來就建議要有說明吧？」,問句、協調者確認合理後定案);選單項用 Tooltip 說明、不把原因寫在項目裡(user 2026-11-28 原話「「有些設計是把原因直接寫在選項裡，不用 tooltip。」盡量不要這樣做？如果原因很長沒辦法完整顯示或是得壓縮其他選項的空間？」,問句、協調者同意);Tooltip 出在選項側邊、不蓋住其他選項(user 2026-11-28 原話「盡量不要蓋住其他選項」);配套(鍵盤停得到、讀屏固定念原因、時機、長原因)住 `../DropdownMenu/dropdown-menu.spec.md`「停用項的原因」(`disabledReason`,0.1.0-beta.154,BL-003);Command / SelectMenu 的選項同一套(`../Command/command.spec.md`「邊界案例」Disabled item);分段控制的項目同一套、Tooltip 出在上方(橫排,上下不蓋相鄰選項)→ `../SegmentedControl/segmented-control.spec.md`「狀態 › disabled」(0.1.0-beta.158,BL-096);觸控併 BL-006。滑鼠移過帶來的聚焦(Radix 選單把焦點搬到項目上)當成滑過,照初始延遲走(`tooltip.tsx` `markFocusAsHover`)。產品還沒做的動作(產品 canary 回報 C18 / C20)不改成停用,沒反應就先沒反應(user 2026-11-26 原話「我們應該不用特別處理吧？」)

## 禁止事項

- ❌ 不要把 Tooltip 直接掛在原生 `disabled` 的元素上——鍵盤與讀屏使用者拿不到說明;照上一段「觸發點是停用的控件」的做法
- ❌ 不要在已有完整 label 的按鈕上加 tooltip 重複同樣的文字
- ❌ 不要在 tooltip 裡放互動元素——改用哪個見「何時不用」
- ❌ 不要把 tooltip 當作必要資訊的唯一載體——tooltip 要滑過停 0.5 秒才出現、滑開就收,使用者不知道那裡藏著東西〔UD-U1021-27〕
- ❌ 不要為個別 tooltip 設定不同的延遲時間——全產品統一一組參數
- ❌ 不要在 tooltip 內截斷資訊——tooltip 是資訊終點，內容必須完整
- ❌ 不要對 `TooltipContent` 傳空內容——空 tooltip 是無意義的視覺雜訊(空值時元件不掛浮層,見「邊界狀態」)

---

## 為何無 ColorMatrix / SizeMatrix / StateBehavior

Tooltip 是**單一職責 hover 提示 primitive**(一句話補充),刻意無變體:

- **無 ColorMatrix**:Tooltip 固定一種視覺(`--tooltip` bg + white text,內部 wrapper 強制 `data-theme="dark"`——不隨頁面主題反轉,dark mode 下 `--tooltip` 有自己的深色值;理由見「底色:兩種主題都固定深色」),無 variant / severity / hue。若需要有色 hint,那是 Popover / HoverCard 的職責。故無 color matrix。
- **無 SizeMatrix**:Tooltip 無 size prop,尺寸由內容 + max-width 常數決定(本 spec「最大寬度」段)。不提供 sm/md/lg tier——短文字 hint 不需要尺寸變體。
- **無 StateBehavior**:Tooltip 是 passive 出現 / 消失(hover / focus 觸發,見「出現時機」段),無 hover / selected / active / disabled 這類互動元件 state。開 / 關行為由 Radix primitive 處理,寫在 `Overview` 的 usage 說明已足夠。

對應 anatomy story:保留 `Overview` + `Inspector`(side 切換 + token 對照) + 元件特有 `PlacementReference`(4 種 side 方向對照 + side-aware 動畫表;Tooltip 走 `align="center"` 輕量浮層例外,見「Align 對齊」段,無 align 軸矩陣)。

---

## 相關

- `../HoverCard/hover-card.spec.md` — hover 觸發的可互動浮層（**Tooltip vs HoverCard 的分界 SSOT 在 HoverCard spec**「與 Tooltip 的分界」段落）
- `../Button/button.spec.md` — `iconOnly` 模式自動產生 tooltip（由 aria-label 驅動）
- `../../tokens/elevation/elevation.spec.md`「浮層間距（sideOffset）」— Tooltip 離觸發點的間距見該節(唯一出過的實例:Sidebar 細列,已修);「疊放順序」— Tooltip `z-[70]`,蓋在 Toast(`z-[60]`)與所有 modal / 浮層之上;在它上面的只有拖曳影像(2026-12-20 起經 portal 掛到 `body`,拖曳元件放在 modal / 浮層裡也成立)(AI 建議、user 2026-10-13 採納,原話「確保符合世界級的設計且符合我們一致的設計語言與規範就照你建議做並自行驗證到完美無瑕」;理由、世界級對照與閘都在該節)

## A11y 預設

**ARIA / Pattern**:繼承 Radix `tooltip` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/tooltip#accessibility)。

**說明跟觸發點的讀屏名稱同字時不掛描述**(2026-11-28;觸發點是輸入框時,跟它的值同字也不掛,2026-12-22):提示開著時,Radix 一律替觸發點掛 `aria-describedby` 指向提示(範圍下緣 1.2.8:<https://unpkg.com/@radix-ui/react-tooltip@1.2.8/dist/index.mjs> `TooltipTrigger`;2026-12-07 鎖的 1.4.2 改成把 consumer 傳的值與提示 id 串起來,蓋不掉 —— <https://unpkg.com/@radix-ui/react-tooltip@1.4.2/dist/index.mjs> 172 / 187 / 505–514 行,而且沒給 `aria-label` 時 `role="tooltip"` 掛在內容本身(351–352 行),所以 DS 在 Radix 的觸發點底下多包一層、最後才寫 `aria-describedby`;BL-233 依賴升版回歸);圖示鈕(`aria-label` = 提示字)、`InfoTooltip`(讀屏名稱 = 說明)這類觸發點,讀屏會念完名稱再把同一句當描述念一次。**規則**:提示給讀屏的那一份字與觸發點的讀屏名稱同字 → 觸發點不掛 `aria-describedby`;不同字(截斷字的全文 vs 欄位名稱、有補充的說明)照掛;consumer 自己傳的 `aria-describedby` 一律照留。「同字」= 兩邊都把連續空白(含換行、不換行空白、全形空白)併成一個半形空白、去掉頭尾後逐字相等(大小寫、標點不同算不同字);讀屏名稱照 accname 的先後取 `aria-labelledby` → `aria-label` → 按鈕 / 連結等「名稱取自內容」角色自己的文字(略過 `aria-hidden` 與沒畫出來的子孫)→ `title`,沒有角色的 `<span>` / `<div>` 不算有名稱。依據:APG 把提示定為觸發點的描述 ——「The element that triggers the tooltip references the tooltip element with aria-describedby.」(<https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/>);HTML 原生 `title` 用來當名稱就不再當描述 ——「Otherwise, use the flat string of the `title` attribute if it was not used as the accessible name for the element.」(HTML-AAM「Accessible Description Computation」,<https://www.w3.org/TR/html-aam-1.0/#accdesc-computation>);MUI Tooltip 同一句話只擔一個角色 ——「By default, the tooltip only labels its child element.」「If you want the tooltip to act as an accessible description, you can pass the `describeChild` prop.」(<https://mui.com/material-ui/react-tooltip/>)。實作:`tooltip.tsx`「說明跟觸發點的讀屏名稱同字時不掛描述」;機械閘:`scripts/gates/browser/overlay-story-contract-invariant.mjs` R26。

**Keyboard 行為**:

- Tab — focus trigger 時顯示(立刻,不等初始延遲;選單項因滑過而得到的焦點照滑過的延遲)
- Esc — 關閉
- **程式搬來的焦點不顯示**(2026-11-26):聚焦時只有焦點是 `:focus-visible`(鍵盤 Tab、鍵盤 Esc 關浮層後還回來的焦點)才顯示;用滑鼠關掉浮層後由程式還給觸發點的焦點(`lib/overlay-focus-return.ts`)不是使用者聚焦到它,不帶出只給使用者看的提示 —— 否則截斷的事件方塊、圖示鈕會在關浮層的那一下跳出提示。滑過照常顯示。Radix 只擋「指標按下造成的聚焦」(`isPointerDownRef`),程式 `.focus()` 一律開,所以由 DS `TooltipTrigger` 統一擋(`tooltip.tsx`「程式搬來的焦點不開提示」;擋在 Radix 開啟之前,不經 Provider —— 被擋的那一下不得動到上方「出現時機」的初始延遲),全 DS 的提示(含截斷提示,`../../patterns/element-anatomy/truncated-text.spec.md`「A11y 預設」)同一條,元件不各自另寫。世界級:React Aria 聚焦時只在 `isFocusVisible()` 才顯示([useTooltipTrigger.ts#L118-L124](https://github.com/adobe/react-spectrum/blob/6dec77beccf0545a04318e6a01b8eb9cbe2dccc6/packages/react-aria/src/tooltip/useTooltipTrigger.ts#L118-L124))。機械閘:`scripts/gates/browser/calendar-month-invariant.mjs` DT-tip(用滑鼠開詳情、點外面關掉後,焦點回到截斷的事件方塊,提示不開)、DT-tip-delay(接著滑過工具列「下個月」,提示仍等初始延遲)。

**Focus**:non-modal hover/focus surface — focus 開啟 surface,**不 trap**,focus 仍 在 trigger,Esc 關閉。Visible focus ring 由 trigger 元件自身的 focus-visible 樣式提供(各 trigger 元件 canonical;Tooltip 本體不另加焦點框)。(2026-05-27 修正前的舊寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `app-shell.spec.md`
- `calendar.spec.md`
- `chip.spec.md`
- `coachmark.spec.md`
- `date-picker.spec.md`
- `dialog.spec.md`
- `hover-card.spec.md`
- `info-tooltip.spec.md`
- `inline-edit.spec.md`
- `input.spec.md`
- `item-anatomy.spec.md`
- `link-input.spec.md`
- `motion.spec.md`
- `overlay-surface.spec.md`
- `popover.spec.md`
- `profile-card.spec.md`
- `steps.spec.md`
- `truncated-text.spec.md`
