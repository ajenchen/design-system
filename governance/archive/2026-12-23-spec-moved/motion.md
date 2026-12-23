# motion.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/tokens/motion/motion.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 檔頭與定位的舊說法

規則留在 `motion.spec.md`「定位」。

> **Foundational SSOT rationale**(2026-05-18 ship;commit `666d23e0` 記為 user 拍板 #3A、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導):跨 5+ overlay 消費者
> (Tooltip / HoverCard / ProfileCard / Avatar / OverflowIndicator)的 hover 開啟 / 關閉延遲統一。

Hover delay token 是「hover 觸發 → 延遲 N ms → overlay 顯示」的延遲時間(對齊 token 名 `delay` 術語)。**目的不是動畫長度,是「user 真的想看」過濾器** — 短暫滑過不該觸發 expensive overlay(ProfileCard fetch 資料 / Tooltip 視覺擾動)。

## 等待時間從 CSS 名改成只住程式常數(2026-11-15)

規則留在 `motion.spec.md`「三層 tier 系統」。

> **2026-11-15 起這三個值只住程式常數** `tokens/motion/motion.ts`(`MOTION_DELAY_PLAIN_MS` / `MOTION_DELAY_RICH_MS` / `MOTION_DELAY_CLOSE_MS`;2026-12-01 加的第四檔 `MOTION_DELAY_SKIP_MS` 同樣只住這裡,根出口公開)。上表第一欄就是這四個常數;2026-11-15 前另有同值的 CSS 名 `--motion-delay-plain` / `--motion-delay-rich` / `--motion-delay-close`,已退場(帳本 0.1.0-beta.149):執行期沒有任何 CSS 讀者(Radix 的延遲參數只吃數字,四個消費元件一直讀常數),產品又不讀 motion;舊的保留理由「CSS 留一份給設計稿看 + 未來可能有程式讀」與 `packages/design-system/src/tokens/token-system.spec.md` 第 0 題「禁止『之後可能有人用』就先開」矛盾(稽核 P09 與反查更正;`packages/design-system/src/tokens/orphan-tokens.spec.md` 原 §8 同日撤掉)。寫程式一律 import 常數,不寫 `var(--motion-delay-*)`(讀不到值)。【AI 推導 2026-11-15:照稽核 P09 做的工程收斂,值不變;依據是產品不讀 motion(分類表 `--motion-` 列 `product: no`),不是 user 的決定 —— 2026-11-11 決策頁上 AI 寫在「照既有原則直接做（不用你決定）」清單的那句是「沒人用的名字、值住在別處又沒鎖住的、佔位名字、開頭跟主人對不上的、規格放錯的，全部同值替換或刪除，畫面零差異。」—— 那是 AI 寫的句子,user「看過」不等於同意】

| `MOTION_DELAY_PLAIN_MS` | `500ms` | Tooltip 純文字提示 | 被動 hint,需 user「真停留」才觸發,避免滑過列表時 N 次視覺擾動。對齊 Material 3 plain tooltip 500ms / Apple HIG ~500ms(Radix 預設 700ms、shadcn 預設 0ms,不算在內,見「世界級對照」) |

| `MOTION_DELAY_CLOSE_MS` | `200ms` | 滑過打開的內容卡關閉(HoverCard、Avatar 名片、+N 溢出清單;Tooltip 與點擊打開的浮層沒有這段延遲) | Mouse leave 後給 200ms 緩衝(user 可能誤滑出再回來)。對齊 UX 共識「close delay ≤ open delay」+ 既有 Avatar `closeDelay={200}` 值 |

## plain / rich 的命名三重 test 與避免的名字

規則留在 `motion.spec.md`「命名 rationale(per `# 命名與語言一致性` 3 test)」。

1. **既有 DS 詞彙**:`plain` / `rich` 對齊 FileItem `compact / rich` mode tier idiom(world-class richness gradient)
2. **世界級 idiom**:Material 3 documentation 公開使用「plain tooltip」+「rich tooltip」術語(verified URL above)
3. **跨元件無語意衝突**:`plain` 不撞 cva variant(無元件用 `variant="plain"`;Select / Combobox 另有 `display="plain"` prop value,屬不同 slot 且同「簡單呈現」語意方向,無認知衝突);`rich` 跟 FileItem mode 同義(content density gradient)

- ❌ `--motion-delay-tooltip` / `--motion-delay-hovercard` — 元件名綁定 → 新元件(Popover variant)用哪個?
- ❌ `--delay-200` / `--delay-300` — 用值不用語意 → 改值要 rename
- ❌ `--motion-hover-fast` / `--motion-hover-slow` — fast/slow 在 hover 語境語意模糊(對 user 來說「fast」應該是 instant?)
- ❌ `--hover-time` / `--mouseover-pause` — 自創縮寫,跨人不可讀

## disclosure 的命名三重 test

規則留在 `motion.spec.md`「開合動畫:何時播、怎麼收尾(2026-10-07,待辦總帳 T6 / T7 / T8)」。

**`disclosure` 命名**(三重 test):(1)DS 既有詞 —— `patterns/element-anatomy/item-anatomy.spec.md` 的「Tree disclosure」箭頭;(2)世界級 —— W3C APG「Disclosure (Show/Hide) Pattern」:「A disclosure is a widget that enables content to be either collapsed (hidden) or expanded (visible).」(<https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/>,2026-10-07 開頁核對)、Apple HIG「Disclosure controls」(<https://developer.apple.com/design/human-interface-guidelines/disclosure-controls>,同日核對頁名);(3)DS 內沒有別的 `disclosure` token / prop。tier 依「什麼在動」命名,與 `overlay` / `surface` 同一套(不綁元件名)。

## 收起動畫播完閃一下:原因與修前實測(2026-10-07)

規則留在 `motion.spec.md`「開合動畫:何時播、怎麼收尾(2026-10-07,待辦總帳 T6 / T7 / T8)」。

Radix 關閉時先把 `data-state` 改成 `closed`、等收起動畫的 `animationend`,之後才由 React 重畫把內容卸載或加上 `hidden`;tw-animate-css 的動畫工具類填充模式是 `var(--tw-animation-fill-mode, none)`,動畫最後一格一結束元素就回到自然的樣子(收合內容回到原本高度、浮層回到不透明)。中間那一格不閃,原本**只**靠 Radix Presence 在 `animationend` 處理器裡臨時寫上 inline `animation-fill-mode: forwards`、再用 setTimeout 撤掉(`@radix-ui/react-presence` 1.1.5 `dist/index.mjs:76-91`,原始碼註解自己寫「creating a flash of visible content」)—— 補丁成立的前提是 JS 收尾跟得上 CSS 動畫時鐘;跟不上的環境就會整段長回來一格以上(待辦總帳 T6「收合時子項閃一下才消失」;那是總帳對 user 回報的描述,不是 user 原話)。關閉狀態宣告 forwards 之後,最後一格(高度 0 / 透明 / 滑出畫面)是 CSS 狀態,一直保持到卸載,與 JS 何時收尾無關。只掛在 closed:打開那一段若也 forwards,高度會被鎖在量到的像素,內容之後再變高就長不出來。

**修前實測**(2026-10-07,68d7860d 建置;`scripts/tools/open-close-motion-invariant.mjs` 讓 JS 收尾晚到 200ms):9 個有收起動畫的成員,動畫結束的當下全部看得見(TreeView 子項回到 224px 高、Accordion 58px、思考塊 54px、Dialog / Sheet / FileViewer / Tooltip / HoverCard / DropdownMenu 回到不透明),之後 12–13 格每一格都看得見;修後 0 格。本機 Chromium 在**不**延後收尾時 Radix 補丁撐得住,所以這個閃只在 JS 落後的環境出現 —— 量的是「終態是不是 CSS 狀態」這個性質,不是本機有沒有閃。

## 進出場動畫拿掉 filter(2026-12-13,BL-481)

規則留在 `motion.spec.md`「開合動畫:何時播、怎麼收尾(2026-10-07,待辦總帳 T6 / T7 / T8)」。

**進出場只動不透明度與位移,不動 filter(2026-12-13,BL-481)**。tw-animate-css 1.4.0 的 `animate-in` / `animate-out` 播的 `enter` / `exit` keyframe,除了 opacity、transform 還帶 `filter: blur(var(--tw-enter-blur,0))`([來源](https://github.com/Wombosvideo/tw-animate-css/blob/1fc30d2b5ad6ab18baf7897828e44ab20a0a62ed/src/tw-animate.css#L170-L188));keyframe 裡只要有 filter,Chromium 就不把動畫交給合成器(效能 trace 的 `compositeFailed` = 4096,原始碼 `kFilterRelatedPropertyMayMovePixels`,[來源](https://chromium.googlesource.com/chromium/src/+/refs/tags/147.0.7727.15/third_party/blink/renderer/core/animation/compositor_animations.h#100)),七個浮層與 AgentPanel 的進出場就都在主執行緒跑。所以 DS 播 `motion.css` 自己那份 `overlay-enter` / `overlay-exit`(工具類 `animate-overlay-enter` / `animate-overlay-exit`,在 `motion.css` 以 `@utility` 宣告、不開整頁的 `--animate-*` 變數):與外掛那份逐字相同、只少 filter 那一行,時長、曲線、延遲、填充讀的變數也與外掛相同,fade / zoom / slide 幾何 class 照舊,畫面不變;`overlayMotion` / `surfaceMotion` 與 AgentPanel 的進場都播這份。**外掛的 `enter` / `exit` 不動、不同名覆寫**:消費端自己寫的 `animate-in blur-in` 靠的就是那行 filter(2026-12-13 第一版同名覆寫了,規格核對抓到,同日改成現在的寫法)。閘 `scripts/tools/motion-ssot-invariant.mjs`:M3 不准重宣告外掛同名 keyframe(沒有例外);M3b 量 DS 那份不含 filter、與外掛去掉 filter 後逐字相同(外掛改了值就紅)、時長變數同外掛、對外彙總檔有匯入,且 DS 原始碼(story 除外)不再播外掛的 `animate-in` / `animate-out`。實測(2026-12-13,2000 列背景頁開 Dialog,同一建置兩面對照):修前 `compositeFailed` 四個動畫都是 4096,修後都是 0。量法與出處見 `governance/planning/2026-12-13-bl481-dialog-open-close-performance.md`。

## Tooltip 打開、Popover 收起補上動畫(2026-10-13)

規則留在 `motion.spec.md`「開合動畫:何時播、怎麼收尾(2026-10-07,待辦總帳 T6 / T7 / T8)」。

(1)**Tooltip 打開從沒播過進場動畫 —— 已修(2026-10-13,待辦總帳 T10)**。原因:Radix Tooltip 打開時的 `data-state` 是 `delayed-open`(停留等待後打開)/ `instant-open`(焦點打開,或剛關掉一個 Tooltip 隨即移到下一個),從來不是 `open`(`@radix-ui/react-tooltip` `dist/index.mjs:103-104`);而 `overlayMotion` 與 Tooltip 的進場幾何都寫 `data-[state=open]`,兩種打開都對不上。motion.spec.md「進出場動畫 token」段第一句寫明 Tooltip 有進出場、機制是 tw-animate-css(= shadcn 官方機制),而 shadcn Tooltip 每次打開都播進場(進場無條件宣告,只有收起看 `data-[state=closed]`:<https://github.com/shadcn-ui/ui/blob/968d8cb9dc42ae5d52e8fd356cf84596ec832a26/apps/v4/registry/new-york-v4/ui/tooltip.tsx#L44>,2026-10-13 開檔核對、2026-11-18 釘版重核);規格沒有區分兩種打開,所以兩種都播。修在 SSOT:`overlay-motion.ts` 的「打開」判準改成「不是 closed」(`not-data-[state=closed]`,檔頭「打開的判準」),一個判準涵蓋 Radix 全部打開狀態;七個浮層元件的進場幾何(fade-in / zoom-in / slide-in-from)改用同一個判準 —— 除了 Tooltip,它們的打開狀態本來就是 `open`,畫面不變。Tooltip 現在打開時淡入 + 從 95% 放大 + 朝觸發點方向滑入 8px,150ms、進場曲線;減少動態下不播。閘:`scripts/tools/motion-ssot-invariant.mjs` M1c(`data-[state=open]:` 開頭的進場一律紅)、`scripts/tools/open-close-motion-invariant.mjs` N1(兩種打開狀態各量一次,1ef86547 的建置兩筆都紅)。

(2)**Popover 收起從沒播過動畫 —— 已修(2026-10-13,待辦總帳 T11)**。原因:`components/Popover/popover.tsx` 在 `PopoverPrimitive.Portal` 與 Content 之間包了 `PopoverTitleContext.Provider`(eff41482);Portal 外層那個 Presence(`@radix-ui/react-popover` `dist/index.mjs:110`)經 Slot 把 ref 交給 Portal 的直接子元素,落在 Provider 上拿不到節點、讀不到 animation-name,關閉當下整個卸載。修法:Provider 搬到 Portal 外面(React context 本來就穿得過 Portal,PopoverTitle 自動接 `aria-labelledby` 的行為不變)。結果:**Select / Combobox / DatePicker / 篩選面板等所有 Popover 消費者,關閉時都多一段 150ms 淡出 + 縮到 95%**(`--motion-duration-overlay`、出場曲線)—— 這是motion.spec.md第一句本來就寫的行為,不是新決定。閘:`open-close-motion-invariant.mjs` E0(關閉當下就卸載 = 紅,1ef86547 的建置 Popover 紅)與新成員 Select(Popover 消費者 + 觸發點箭頭)。關閉之後才量東西的瀏覽器閘,一律等真正的終態(`document.getAnimations()` 跑完、目標卸載),不得放寬門檻。

## 側欄群組箭頭誤轉與改前寫法

規則留在 `motion.spec.md`「展開箭頭跟它打開的東西同步(2026-10-13;AI 建議、user 2026-10-07 採納)」。

- 旋轉角度(`rotate-90` / `rotate-180`)是幾何,由 `patterns/element-anatomy/item-anatomy.spec.md`「Chevron 方向慣例」決定,不在此。旋轉寫在**會轉的那個圖示本身**(Accordion 原本從標題用 `[&[data-state=open]>svg]:rotate-180` 去轉子元素,改成箭頭自己寫 `[[data-state=open]>&]:rotate-180`,畫面相同)。角度看**自己那顆觸發鈕**的狀態(直接父層 `>&`、命名 group 或 JS 狀態),不寫 `[[data-state=open]_&]`(任一層祖先):Sidebar 群組箭頭原本這樣寫,窄螢幕側欄住在 `SheetContent`(`data-state="open"`)裡,收合的群組箭頭也被轉成朝上 —— 2026-10-13 同族掃描時一併改成 `>&`(`components/Sidebar/sidebar.tsx` `SidebarGroupLabel`),寬螢幕畫面不變。

## 對話框換寬:命名、世界級對照表與量測(2026-11-29,BL-071)

規則留在 `motion.spec.md`「在畫面上變化:開著的浮層換尺寸(2026-11-29,0.1.0-beta.155;BL-071)」。

- 名字 `standard`【AI 推導,三重 test】:(1)DS 既有 `--motion-easing-enter / exit` 是同一組曲線,只差用途;(2)Material 叫 standard / standard-decelerate / standard-accelerate([Motion.md#L122-L124](https://github.com/material-components/material-components-android/blob/66b0eeb53afeb6025ffbbd37734b08e5bce197ed/docs/theming/Motion.md#L122-L124)),Carbon 叫 standard / entrance / exit([overview.mdx#L245-L247](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/elements/motion/overview.mdx#L245-L247));(3)DS 沒有別的 `standard` token / prop 值。出口 `surfaceResizeMotion`【AI 推導,三重 test】:(1)同檔既有 `overlayMotion` / `surfaceMotion` / `disclosureMotion` 的「範圍 + Motion」構詞,surface = Dialog / Sheet / FileViewer 那一級;(2)Atlassian 換尺寸的 hook 叫 `useResizing`「animates dimension changes」(<https://unpkg.com/@atlaskit/motion@10.0.3/dist/types/resizing/use-legacy-resizing.d.ts>);(3)DS 裡 resize 一律指尺寸改變(`ResizeHandle` 拖拉改尺寸),沒有同字不同義。

**世界級**(曲線五家一致:在畫面上開始也結束的變化用兩頭緩曲線;「時長跟變化量走」只有 Material([Motion.md#L166-L167](https://github.com/material-components/material-components-android/blob/66b0eeb53afeb6025ffbbd37734b08e5bce197ed/docs/theming/Motion.md#L166-L167))與 Carbon「the larger the change in distance (traveled) or size (scaling) of the element, the longer the animation takes.」([overview.mdx#L262-L264](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/elements/motion/overview.mdx#L262-L264))明寫):

| 家 | 原文 | 來源 |
|---|---|---|
| Material | 「Easing used for utility focused animations that begin and end on screen.」;「In general, duration should increase as the area/traversal of an animation increases.」 | [Motion.md#L122-L124](https://github.com/material-components/material-components-android/blob/66b0eeb53afeb6025ffbbd37734b08e5bce197ed/docs/theming/Motion.md#L122-L124)、[#L166-L167](https://github.com/material-components/material-components-android/blob/66b0eeb53afeb6025ffbbd37734b08e5bce197ed/docs/theming/Motion.md#L166-L167) |
| Carbon | 「Use `standard-easing` when an element is visible from the beginning to the end of a motion. Expanding tiles and the sorting of table rows are good examples.」 | [overview.mdx#L147-L150](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/elements/motion/overview.mdx#L147-L150) |
| Atlassian | 「`useResizing` animates dimension changes (width, height, or both) over state changes.」「__WARNING__: Potentially janky.」;「The first observation establishes the initial size without motion.」、減少動態時 `shouldAnimate: !isReducedMotion()`;曲線 `motion.easing.inout.bold`「It controls both the start and end of the motion.」 | [use-legacy-resizing.d.ts](https://unpkg.com/@atlaskit/motion@10.0.3/dist/types/resizing/use-legacy-resizing.d.ts)、[use-resizing.js](https://unpkg.com/@atlaskit/motion@10.0.3/dist/es2019/resizing/use-resizing.js)、[atlassian-motion.js](https://unpkg.com/@atlaskit/tokens@20.15.0/dist/es2019/artifacts/tokens-raw/atlassian-motion.js) |
| Polaris | `motion-ease`「Responds quickly and finishes with control. A great default for any user interaction.」;`motion-linear`「Use for continuous and mechanical animations, such as rotating spinners.」 | [motion.ts#L80-L102](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-tokens/src/themes/base/motion.ts#L80-L102) |
| Fluent UI | 開著的抽屜換層:`const duration = motionTokens.durationNormal; const easing = motionTokens.curveEasyEase;`(`curveEasyEase` = `cubic-bezier(0.33,0,0.67,1)`) | [DrawerMultipleLevels.stories.tsx#L57-L69](https://github.com/microsoft/fluentui/blob/2040560d6b6805333e5d4d512e916ed49b208f72/packages/react-components/react-drawer/stories/src/Drawer/DrawerMultipleLevels.stories.tsx#L57-L69)、[curves.ts#L11](https://github.com/microsoft/fluentui/blob/2040560d6b6805333e5d4d512e916ed49b208f72/packages/tokens/src/global/curves.ts#L11) |

反面(元件庫預設瞬間換寬,user 選甲即不採):MUI DialogPaper 各寬度檔只設 `maxWidth`([Dialog.js#L102-L215](https://github.com/mui/material-ui/blob/a26374c0ffa5e7e574ca2bea93fe6770d414bfe3/packages/mui-material/src/Dialog/Dialog.js#L102-L215))、shadcn 只有 animate-in / out([dialog.tsx#L64](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/dialog.tsx#L64))。

**效能**:換寬每一格都會重排框內內容(警告原文見上表 Atlassian 那一列,[use-legacy-resizing.d.ts](https://unpkg.com/@atlaskit/motion@10.0.3/dist/types/resizing/use-legacy-resizing.d.ts))。實測(2026-11-29,本機 headless Chromium 147、視窗 1280,Dialog 展示「開著換寬度」md ↔ lg,任務那邊帶 3 列子任務表;CDP `Performance.getMetrics` 換檔前後的累計差,headless 的影格時間不當證據):過渡那 250ms 約 19 次版面計算、合計 3–4ms(每次約 0.2ms);CPU 降速 4× / 6× 時平均每次 0.7–1.0ms、合計 13–19ms。超過 50ms 的長影格(Long Animation Frame)過渡時 0–1 個(60 / 73ms,只在切到任務那一下),「減少動態、瞬間換」同一下也有(65ms;6× 時 201ms)—— 那是掛上表格本身的成本,不是過渡造成的。結論:可接受【AI 推導】。

## 側欄、原地展開、輪播指示點改曲線之前(2026-12-01,BL-083)

規則留在 `motion.spec.md`「在畫面上變化:側欄收合、原地展開、輪播指示點(2026-12-01,0.1.0-beta.158;BL-083)」。

| 什麼 | 時長(不變) | 曲線 | 住處 |
|---|---|---|---|
| 對話框開著換寬 | `--motion-duration-surface` 250ms | `--motion-easing-standard` | `overlay-motion.ts` 的 `surfaceResizeMotion`(上一段) |
| 側欄收合 / 展開的寬度與標頭內距(細列與 offcanvas 是同一個外框、同一條) | 200ms(元件值,只有側欄兩處讀,`packages/design-system/src/tokens/token-system.spec.md` 判斷流程第 0 題不開 token) | 同上;改前 `linear` 等速 | `components/Sidebar/sidebar.tsx` 的 `Sidebar` 外框、`SidebarHeader` |
| 原地展開的內容高度與箭頭(TreeView / Accordion / AgentPanel 思考塊 / Sidebar 群組箭頭 / DataTable 展開列箭頭) | `--motion-duration-disclosure` 200ms | 同上;改前 CSS 關鍵字 `ease-out` | `disclosure-motion.ts` 的 `DISCLOSURE_TIMING`(內容與箭頭同一份,「展開箭頭跟它打開的東西同步」照舊成立) |
| 輪播指示點寬度 | 150ms(改前沒寫、吃的是 Tailwind 預設時長;元件值) | 同上;改前 Tailwind 預設 `cubic-bezier(0.4, 0, 0.2, 1)` | `components/Carousel/carousel.tsx` 的 `CarouselDots` |

- 時長不動:原地展開 200ms 是 user 2026-10-07 定過的(上方「展開箭頭跟它打開的東西同步」);側欄 200ms、輪播 150ms 照舊【AI 推導】。輪播指示點不在選項甲原文裡,是同族掃描一起判的(BL-083 的 miss158-9)【AI 推導】:它的寬度在畫面上變化,改前的 Tailwind 預設曲線本來就是兩頭緩,只是沒接 token。

## hover 改瞬間:量測、延伸的判斷與落地過的元件

規則留在 `motion.spec.md`「hover 回饋不做過渡(2026-09-10 user 原話「第三題改成全部瞬間，確保有SSOT不要有漂移」;2026-09-26 延伸到字色、外框與滑過淡入)」。

- 2026-09-26(延伸,待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` 〇節 L9 / N4(3)):對「延伸到字色、外框、列上小按鈕淡入」回「確定這樣才是一致設計語言就做」;同意清單回覆「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」。延伸的判斷:底色已瞬間,同一次滑過字色與外框卻 0.15 秒 = 同一個 DS 兩套手感,就是 user 要避免的漂移。

**為什麼**:過渡的時長必須短於「指標停在一個項目上的時間」,否則底色永遠追不上指標。表格列高 36–52px,指標以 500–1000px/s 掃過時每 **40–90ms** 就換一列,150ms 的過渡在每一列都完成不了 —— 畫面上會同時有兩三列半亮的拖尾(2026-09-10 量到 hover 最終色延遲 p95 **109ms**,其中 **84ms** 是過渡本身)。浮層選單雖然是「移到目標就停」、停留時間夠,但一個 DS 裡兩種 hover 手感就是漂移的來源,所以統一瞬間;字色、外框與滑過淡入同理(2026-09-26)。

**落地範圍**:
- 2026-09-10(底色,一次改完):MenuItem / DropdownMenu 四種項目 / TreeView 列與展開箭頭 / DataTable 列 / Sidebar 選單鈕與兩個動作鈕 / 行內動作鈕與其底色層 / TimePicker 欄 / Calendar 格 / DateGrid 日期 / Button / ScrollArea 捲軸 / InlineEdit / FileItem 兩種列 / Carousel 指示點 / 欄寬把手。箭頭旋轉(`transition-transform`)與指示點寬度(`transition-[width]`)不是顏色,保留。
- 2026-09-26(字色 / 外框 / 滑過淡入):Accordion 標題字色 / Breadcrumb 連結 / Chip / SegmentedControl / Textarea / LinkInput 連結 / DataTable 表頭排序區字色與連結格編輯鈕 / Slider 把手外框 / ItemSuffix `hoverReveal`(三種列:選單項、樹、列)/ FileItem 狀態換鈕 / PeoplePicker 頭像移除鈕;Radio 補登例外。同規則的其餘宿主(Tabs 標籤字色、Field 外框、Sidebar 行內動作鈕、FileUpload 拖放區外框、FileViewer 縮圖外框(同一條 ring 也畫選中框,選中切換一併瞬間)、Carousel 箭頭、AgentPanel 訊息工具列)同日全部落地;閘 `hover-instant-invariant` 綠 = 全 DS 落地。
