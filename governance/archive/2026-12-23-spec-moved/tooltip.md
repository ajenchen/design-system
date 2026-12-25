# tooltip.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Tooltip/tooltip.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 時間參數的舊寫法

規則留在 `tooltip.spec.md`「出現時機」。

1. 使用者首次 hover 某個觸發器 → 等待初始延遲，確認是刻意停留而非滑鼠路過，避免游標掃過畫面時提示持續閃爍
2. Tooltip 出現後，使用者移到下一個觸發器 → 在掃描窗口期內，tooltip 即時切換，不再等待（toolbar 逐一掃描場景）
3. 使用者離開所有觸發器超過掃描窗口期 → 系統冷卻，下次 hover 重新等待初始延遲

這是一個行為的兩個階段,不是兩種不同的延遲。所有 tooltip(包括 Button icon-only 自動產生的)共享同一組參數——初始延遲由 DS shared constant `MOTION_DELAY_PLAIN_MS`(Tooltip Root wrapper 預設 `delayDuration`;Radix Root prop 優先於 Provider 同名設定)統一,warm-up 掃描窗口(`skipDelayDuration`)由全域 `TooltipProvider` 控制,預設值 = DS shared constant `MOTION_DELAY_SKIP_MS`(300,與 Radix 預設同值;和 `MOTION_DELAY_PLAIN_MS` 同住 `packages/design-system/src/tokens/motion/motion.ts`,2026-12-01 BL-148 起由 DS 給,產品的 `<TooltipProvider>` 不必帶任何數字)。

## 底色的世界級對照全文(2026-12-16 讀)

規則留在 `tooltip.spec.md`「底色:兩種主題都固定深色(Toast 為什麼反而反色)」。

**世界級對照**(一手原始碼,2026-12-16 讀):
- 同一種分法的先例:Fluent 2 的 `inverted` 外觀 —— Tooltip 用 `colorNeutralBackgroundStatic`(淺色 #333333、深色 #3d3d3d,兩種主題都深),Toast 用 `colorNeutralBackgroundInverted`(淺色 #292929、深色變白 #ffffff)([useTooltipStyles.styles.ts#L48-L50](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/react-components/react-tooltip/library/src/components/Tooltip/useTooltipStyles.styles.ts#L48-L50)、[useToastStyles.styles.ts#L27-L29](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/react-components/react-toast/library/src/components/Toast/useToastStyles.styles.ts#L27-L29)、[lightColor.ts#L93-L97](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/tokens/src/alias/lightColor.ts#L93-L97)、[darkColor.ts#L93-L97](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/tokens/src/alias/darkColor.ts#L93-L97));但這是兩個元件各自要另外選的外觀,預設 `normal` 跟著頁面([Tooltip.types.ts#L54-L60](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/react-components/react-tooltip/library/src/components/Tooltip/Tooltip.types.ts#L54-L60)、[useToastStyles.styles.ts#L23](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/react-components/react-toast/library/src/components/Toast/useToastStyles.styles.ts#L23))。
- 兩者都反色:Material 3 的 PlainTooltip 與 Snackbar 都用 `InverseSurface`,深色主題是淺色 Neutral90([PlainTooltipTokens.kt#L25-L26](https://github.com/androidx/androidx/blob/16cf24c096557e055154012c60c370ff6c218ce6/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/PlainTooltipTokens.kt#L25-L26)、[SnackbarTokens.kt#L40-L41](https://github.com/androidx/androidx/blob/16cf24c096557e055154012c60c370ff6c218ce6/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/SnackbarTokens.kt#L40-L41)、[ColorDarkTokens.kt#L37-L38](https://github.com/androidx/androidx/blob/16cf24c096557e055154012c60c370ff6c218ce6/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/ColorDarkTokens.kt#L37-L38));Carbon 的 Tooltip 預設 `highContrast` 用 `background-inverse`(g100 深色主題是 gray 10),Toast 也用 `background-inverse`([Tooltip.tsx#L131](https://github.com/carbon-design-system/carbon/blob/c7999bc3aef6181325a117f1c84b63fcdc239e69/packages/react/src/components/Tooltip/Tooltip.tsx#L131)、[_popover.scss#L106-L110](https://github.com/carbon-design-system/carbon/blob/c7999bc3aef6181325a117f1c84b63fcdc239e69/packages/styles/scss/components/popover/_popover.scss#L106-L110)、[g100/theme.tokens.json#L115-L117](https://github.com/carbon-design-system/carbon/blob/c7999bc3aef6181325a117f1c84b63fcdc239e69/packages/themes/tokens/themes/g100/theme.tokens.json#L115-L117)、[_toast-notification.scss#L70-L76](https://github.com/carbon-design-system/carbon/blob/c7999bc3aef6181325a117f1c84b63fcdc239e69/packages/styles/scss/components/notification/_toast-notification.scss#L70-L76))。
- 提示框固定深色:Ant Design 深色主題的提示底(tooltip 樣式的 `tooltipBg`)= 黑底加亮 26%(≈ #424242),通知底 `colorBgElevated` 跟著頁面變深、不反色([dark/colors.ts#L70-L73](https://github.com/ant-design/ant-design/blob/2e65ea2e21643f26f0c78c12a4a29c7a2b04b78b/components/theme/themes/dark/colors.ts#L70-L73)、[tooltip/style/index.ts#L221-L228](https://github.com/ant-design/ant-design/blob/2e65ea2e21643f26f0c78c12a4a29c7a2b04b78b/components/tooltip/style/index.ts#L221-L228)、[notification/style/index.ts#L145](https://github.com/ant-design/ant-design/blob/2e65ea2e21643f26f0c78c12a4a29c7a2b04b78b/components/notification/style/index.ts#L145));Primer 的提示底是 `bgColor.emphasis`「High-emphasis dark background」,深色主題換 neutral.7、仍是深色([tooltip.json5#L4](https://github.com/primer/primitives/blob/f7b4734ec70024f3b558f2757727ec84f761c8c7/src/tokens/component/tooltip.json5#L4)、[bgColor.json5#L87-L102](https://github.com/primer/primitives/blob/f7b4734ec70024f3b558f2757727ec84f761c8c7/src/tokens/functional/color/bgColor.json5#L87-L102))。
- 「分得開但不刺眼」的反差:Fluent 2 inverted 提示深色 #3d3d3d 對頁面底 `colorNeutralBackground1` #292929 約 1.3:1([darkColor.ts#L67](https://github.com/microsoft/fluentui/blob/41c47efe2b07199f9fad2851a73b3dc4d6e40c68/packages/tokens/src/alias/darkColor.ts#L67))、Ant Design #424242 對容器底 `colorBgContainer` #141414 約 1.8:1([dark/colors.ts#L71](https://github.com/ant-design/ant-design/blob/2e65ea2e21643f26f0c78c12a4a29c7a2b04b78b/components/theme/themes/dark/colors.ts#L71));本 DS 1.6–1.9:1 在同一區間。

## collisionPadding 與最大寬度的原句

規則留在 `tooltip.spec.md`「Edge collision(避免貼 viewport 邊)」。

**`collisionPadding` default = 8**(消費 `OVERLAY_COLLISION_PADDING` overlay 家族 canonical,與 Popover、HoverCard 一致;邊距的唯一住處 `packages/design-system/src/tokens/elevation/elevation.spec.md`「視窗邊緣碰撞」—— HoverCard 2026-12-08 BL-352 前用 12「補 Radix rounding」,實量修前貼邊就是 12、沒有少,舊理由不成立,已改回 8),Radix `avoidCollisions` 預設 true 會自動翻邊,但 padding 0 會讓 tooltip **貼齊 viewport 邊緣**(視覺上擠)。default 8 讓 tooltip 跟 viewport 邊保留最少 8px 呼吸距離。consumer 需自訂傳 prop 即可覆寫。

本 DS 選 8px 是為了與 overlay 家族共用 collision 常數，避免單一元件另立近似值。

**單一元件的 canonical 寬度屬於該元件自己的 design spec，不抽為跨元件 token**。Token 系統只管共享值（如 `--field-height-*`、`--layout-space-*`）；單一元件獨有的結構常數留在 component code + 本 spec。

## 邊界狀態:聚焦捲動、錨點失去版面、外層已有提示的經過

規則留在 `tooltip.spec.md`「邊界狀態」。

- **看不出藏著資訊**:tooltip 要滑過停 0.5 秒(plain 檔 `MOTION_DELAY_PLAIN_MS`,`tokens/motion/motion.spec.md`)才出現、滑開就收,使用者不知道那裡藏著東西——必要資訊不可只靠 tooltip 承載〔UD-U1021-27〕(見「何時不用」「禁止事項」)
- **空內容**:`TooltipContent` 的 `children` 為 `null` / `undefined` / `false` / 空字串時**不掛浮層**——不渲染帶 padding 的空 `role="tooltip"` 殼,trigger 原樣保留。Tooltip 是資訊補救機制(見「何時用」),沒有補充內容就不該出現。實作於 `tooltip.tsx` 的 `TooltipContent` 以空值 guard 提早 return null 落地
- **外層已經有提示時,裡面的截斷提示不出**(2026-12-22,BL-816):停用欄位照 `packages/design-system/src/components/Field/field-controls.spec.md`「disabled 的停用原因」用 Tooltip 包住整格時,欄位裡放不下的值也有自己的截斷提示;兩個同時開會互相蓋住,所以只出外層那一個(產品刻意寫的說明)。`tooltip.tsx` 統一判,欄位與產品都不必另寫。外層這一次不會開(沒有內容、壓著)、兩個出在不同側(選單項的停用原因出在行尾側,見下方)、或鍵盤焦點落在裡面那個元素時,裡面的照出。反過來也只出一個(2026-12-22,BL-846):放不下的值包住整個欄位、滑鼠直接落在裡面有自己提示的按鈕上(選單、日期、多選欄位的清除 ×)時,只出按鈕那一個
- **鍵盤聚焦帶來的捲動**(2026-11-05,AppShell 主標頭佈局 820 寬 Tab 到細列列鈕不開 Tooltip):觸發點在捲動容器裡、聚焦當下不在可視範圍時,瀏覽器會把容器捲到看得見它 —— 那一下 scroll 事件在「聚焦打開提示」之後才派送,而 Radix 對任何「包含觸發點」的祖先捲動一律關閉提示([radix-ui/primitives tooltip.tsx#L546-L552](https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/tooltip/src/tooltip.tsx#L546-L552)),結果是 Tab 到的那顆永遠看不到提示,違反上方「A11y 預設」的「Tab — focus trigger 時顯示」與 [WCAG 2.2 SC 1.4.13](https://www.w3.org/TR/WCAG22/#content-on-hover-or-focus)「Persistent:…remains visible until the hover or focus trigger is removed」(焦點還在觸發點上)。**規則**:聚焦之後緊接著的那一段捲動(焦點仍在觸發點、離聚焦或上一個被放過的捲動不到 150ms、總長不超過 1 秒)不關提示;之後使用者自己捲動、Esc、點擊、失焦、指標離開、別的提示打開,一律照 Radix 關閉。同一種「自己造成的捲動不算」的例外,React Aria 對 input / textarea 的捲動也不關浮層([useCloseOnScroll.ts#L52-L57](https://github.com/adobe/react-spectrum/blob/360e35170568dfc99a2baaa78e6b7bdd36458d91/packages/react-aria/src/overlays/useCloseOnScroll.ts#L52-L57));MUI Tooltip 則完全沒有捲動關閉([Tooltip.js](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Tooltip/Tooltip.js) 全檔無 scroll 處理)。實作:`tooltip.tsx`「聚焦帶來的捲動不關提示」(DS `TooltipTrigger` 記下聚焦的觸發點與時間,`Tooltip` 在 scroll 事件派送中收到關閉時判斷);機械閘 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` R3k(真按 Tab 走到細列列鈕,途中外層捲動容器捲過,600ms 後提示仍開著)
- **錨點失去版面**(2026-09-16 user 回報:關閉那顆按鈕的 tooltip 會先跑到視窗左上角閃一下):觸發點被藏起來(`display:none` 祖先 / keep-mounted 收起 / 隱藏的 docs 分頁 / 虛擬捲動回收)或卸載時,**浮層不得被畫出來**。內容 portal 到 body,不會跟著被藏;錨點量出來是 0×0,Radix 仍會拿它算位置 → `(0, sideOffset)` 視窗左上角,關閉動畫還會在那裡播完。DS 預設開 `hideWhenDetached`(SSOT:`tokens/elevation/overlay-geometry.ts` `OVERLAY_HIDE_WHEN_DETACHED`;Popover / HoverCard / DropdownMenu 同一顆常數),位置與 `visibility:hidden` 由同一次定位計算寫進同一個 style 物件,所以錯位的那一幀不可能被畫出來。機械閘:`scripts/gates/browser/overlay-detached-anchor-invariant.mjs`(修前的 build 跑它會紅在 `translate(0px, 8px)`)。

## 受控開關的原句

規則留在 `tooltip.spec.md`「受控開關(open / defaultOpen / onOpenChange)」。

Radix idiom passthrough:`open`(受控)/ `defaultOpen`(非受控初始開啟)/ `onOpenChange`(開關回報)三 prop 語意與 Radix Root 一致。實作上 DS `Tooltip` wrapper **恆以受控模式掛 Radix Root**——`open` 未傳時由 wrapper internal state 鏡射 Radix 的 hover/focus/delay 決策(`defaultOpen` seed internal state),開/關**時機**仍由 Radix 決定(見「為何無 StateBehavior」)。理由:`truncated-text.tsx` 截斷抑制 canonical `open={isTruncated ? undefined : false}` 若直通 Radix 會反覆 controlled ↔ uncontrolled 切換(dev warning 噪音,consumer 實證)。`open` 與 `defaultOpen` 同傳時 `open` 勝(Radix idiom)。

## 停用控件:選單項那一條的原話與出處

規則留在 `tooltip.spec.md`「觸發點是停用的控件(2026-11-26,只放指向)」。

- **選單項等其他元件**:停用時同樣要說明原因(與按鈕、欄位同一套設計語言;user 2026-11-28 原話「若是變成 disable 狀態按照我們ds的一致設計語言本來就建議要有說明吧？」,問句、協調者確認合理後定案);選單項用 Tooltip 說明、不把原因寫在項目裡(user 2026-11-28 原話「「有些設計是把原因直接寫在選項裡，不用 tooltip。」盡量不要這樣做？如果原因很長沒辦法完整顯示或是得壓縮其他選項的空間？」,問句、協調者同意);Tooltip 出在選項側邊、不蓋住其他選項(user 2026-11-28 原話「盡量不要蓋住其他選項」);配套(鍵盤停得到、讀屏固定念原因、時機、長原因)住 `packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md`「停用項的原因」(`disabledReason`,0.1.0-beta.154,BL-003);Command / SelectMenu 的選項同一套(`packages/design-system/src/components/Command/command.spec.md`「邊界案例」Disabled item);分段控制的項目同一套、Tooltip 出在上方(橫排,上下不蓋相鄰選項)→ `packages/design-system/src/components/SegmentedControl/segmented-control.spec.md`「狀態 › disabled」(0.1.0-beta.158,BL-096);觸控併 BL-006。滑鼠移過帶來的聚焦(Radix 選單把焦點搬到項目上)當成滑過,照初始延遲走(`tooltip.tsx` `markFocusAsHover`)。產品還沒做的動作(產品 canary 回報 C18 / C20)不改成停用,沒反應就先沒反應(user 2026-11-26 原話「我們應該不用特別處理吧？」)

## 疊放順序指標的原句

規則留在 `tooltip.spec.md`「相關」。

- `packages/design-system/src/tokens/elevation/elevation.spec.md`「浮層間距（sideOffset）」— Tooltip 離觸發點的間距見該節(唯一出過的實例:Sidebar 細列,已修);「疊放順序」— Tooltip `z-[70]`,蓋在 Toast(`z-[60]`)與所有 modal / 浮層之上;在它上面的只有拖曳影像(2026-12-20 起經 portal 掛到 `body`,拖曳元件放在 modal / 浮層裡也成立)(AI 建議、user 2026-10-13 採納,原話「確保符合世界級的設計且符合我們一致的設計語言與規範就照你建議做並自行驗證到完美無瑕」;理由、世界級對照與閘都在該節)

## 同字不掛描述、程式搬來的焦點:依據與實作全文

規則留在 `tooltip.spec.md`「A11y 預設」。

**說明跟觸發點的讀屏名稱同字時不掛描述**(2026-11-28;觸發點是輸入框時,跟它的值同字也不掛,2026-12-22):提示開著時,Radix 一律替觸發點掛 `aria-describedby` 指向提示(DS 的 `package.json` 是 `^1.4.4`;這一版把 consumer 傳的值與提示 id 串起來,蓋不掉 —— <https://unpkg.com/@radix-ui/react-tooltip@1.4.4/dist/index.mjs> 172 / 187 / 505–514 行,而且沒給 `aria-label` 時 `role="tooltip"` 掛在內容本身(351–352 行),所以 DS 在 Radix 的觸發點底下多包一層、最後才寫 `aria-describedby`;BL-233 依賴升版回歸);圖示鈕(`aria-label` = 提示字)、`InfoTooltip`(讀屏名稱 = 說明)這類觸發點,讀屏會念完名稱再把同一句當描述念一次。**規則**:提示給讀屏的那一份字與觸發點的讀屏名稱同字 → 觸發點不掛 `aria-describedby`;不同字(截斷字的全文 vs 欄位名稱、有補充的說明)照掛;consumer 自己傳的 `aria-describedby` 一律照留。「同字」= 兩邊都把連續空白(含換行、不換行空白、全形空白)併成一個半形空白、去掉頭尾後逐字相等(大小寫、標點不同算不同字);讀屏名稱照 accname 的先後取 `aria-labelledby` → `aria-label` → 按鈕 / 連結等「名稱取自內容」角色自己的文字(略過 `aria-hidden` 與沒畫出來的子孫)→ `title`,沒有角色的 `<span>` / `<div>` 不算有名稱。依據:APG 把提示定為觸發點的描述 ——「The element that triggers the tooltip references the tooltip element with aria-describedby.」(<https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/>);HTML 原生 `title` 用來當名稱就不再當描述 ——「Otherwise, use the flat string of the `title` attribute if it was not used as the accessible name for the element.」(HTML-AAM「Accessible Description Computation」,<https://www.w3.org/TR/html-aam-1.0/#accdesc-computation>);MUI Tooltip 同一句話只擔一個角色 ——「By default, the tooltip only labels its child element.」「If you want the tooltip to act as an accessible description, you can pass the `describeChild` prop.」(<https://mui.com/material-ui/react-tooltip/>)。實作:`tooltip.tsx`「說明跟觸發點的讀屏名稱同字時不掛描述」;機械閘:`scripts/gates/browser/overlay-story-contract-invariant.mjs` R26。

- **程式搬來的焦點不顯示**(2026-11-26):聚焦時只有焦點是 `:focus-visible`(鍵盤 Tab、鍵盤 Esc 關浮層後還回來的焦點)才顯示;用滑鼠關掉浮層後由程式還給觸發點的焦點(`lib/overlay-focus-return.ts`)不是使用者聚焦到它,不帶出只給使用者看的提示 —— 否則截斷的事件方塊、圖示鈕會在關浮層的那一下跳出提示。滑過照常顯示。Radix 只擋「指標按下造成的聚焦」(`isPointerDownRef`),程式 `.focus()` 一律開,所以由 DS `TooltipTrigger` 統一擋(`tooltip.tsx`「程式搬來的焦點不開提示」;擋在 Radix 開啟之前,不經 Provider —— 被擋的那一下不得動到上方「出現時機」的初始延遲),全 DS 的提示(含截斷提示,`packages/design-system/src/patterns/element-anatomy/truncated-text.spec.md`「A11y 預設」)同一條,元件不各自另寫。世界級:React Aria 聚焦時只在 `isFocusVisible()` 才顯示([useTooltipTrigger.ts#L118-L124](https://github.com/adobe/react-spectrum/blob/6dec77beccf0545a04318e6a01b8eb9cbe2dccc6/packages/react-aria/src/tooltip/useTooltipTrigger.ts#L118-L124))。機械閘:`scripts/gates/browser/calendar-month-invariant.mjs` DT-tip(用滑鼠開詳情、點外面關掉後,焦點回到截斷的事件方塊,提示不開)、DT-tip-delay(接著滑過工具列「下個月」,提示仍等初始延遲)。

**Focus**:non-modal hover/focus surface — focus 開啟 surface,**不 trap**,focus 仍 在 trigger,Esc 關閉。Visible focus ring 由 trigger 元件自身的 focus-visible 樣式提供(各 trigger 元件 canonical;Tooltip 本體不另加焦點框)。(2026-05-27 修正前的舊寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)
