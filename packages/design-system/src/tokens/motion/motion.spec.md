---
component: motion
family: token
variants: {}
sizes: {}
traits: []
benchmark:
  - Material Design 3 motion tokens: m3.material.io/styles/motion/easing-and-duration
  - Carbon Design System duration tokens: carbondesignsystem.com/guidelines/motion/overview
  - Atlassian @atlaskit/tokens motion: atlassian.design/tokens/all-tokens#motion
  - Radix Tooltip delayDuration: radix-ui.com/primitives/docs/components/tooltip
  - MUI Tooltip enterDelay: mui.com/material-ui/api/tooltip
---

<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline; canonical source URLs in frontmatter benchmark list. -->

# Motion 設計原則

> **Foundational SSOT rationale**(2026-05-18 ship;commit `666d23e0` 記為 user 拍板 #3A、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導):跨 5+ overlay 消費者
> (Tooltip / HoverCard / ProfileCard / Avatar / OverflowIndicator)的 hover 開啟 / 關閉延遲統一。

## 定位

Hover delay token 是「hover 觸發 → 延遲 N ms → overlay 顯示」的延遲時間(對齊 token 名 `delay` 術語)。**目的不是動畫長度,是「user 真的想看」過濾器** — 短暫滑過不該觸發 expensive overlay(ProfileCard fetch 資料 / Tooltip 視覺擾動)。

**Scope**:motion token 統一在 `--motion-*` 前綴下,三個 sub-family:(A)**delay**(hover 開/關延遲,見下;2026-11-15 起值只住程式常數 `motion.ts`,CSS 名字退場,見下表後的註)(B)**進出場動畫**(overlay fade/zoom/slide 的 duration/easing/幾何,與原地展開收合的高度動畫,見「進出場動畫 token」段與「開合動畫:何時播、怎麼收尾」段)(C)**在畫面上變化**(開著的浮層換尺寸 2026-11-29 起;側欄收合、原地展開、輪播指示點 2026-12-01 起;見兩段「在畫面上變化」)。overlay 開啟後的 fetch loading 視覺(skeleton / 留空)屬各 consumer 元件 spec,不在 motion token scope。

## 三層 tier 系統

| 名字(程式常數,`tokens/motion/motion.ts`) | 值 | 用於 | 為何 |
|---|---|---|---|
| `MOTION_DELAY_PLAIN_MS` | `500ms` | Tooltip 純文字提示 | 被動 hint,需 user「真停留」才觸發,避免滑過列表時 N 次視覺擾動。對齊 Material 3 plain tooltip 500ms / Apple HIG ~500ms(Radix 預設 700ms、shadcn 預設 0ms,不算在內,見「世界級對照」) | <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL;2026-12-12 待辦 BL-378 L-08 改寫此句時對過同檔「世界級對照」表 -->
| `MOTION_DELAY_RICH_MS` | `700ms` | HoverCard / ProfileCard 內容預覽 | 含 avatar / fields / actions 的 rich content(可能含 fetch)。User 必須「真的想看」才停留 700ms,避免列表掃視時誤觸發 N 個 fetch waterfall |
| `MOTION_DELAY_CLOSE_MS` | `200ms` | 滑過打開的內容卡關閉(HoverCard、Avatar 名片、+N 溢出清單;Tooltip 與點擊打開的浮層沒有這段延遲) | Mouse leave 後給 200ms 緩衝(user 可能誤滑出再回來)。對齊 UX 共識「close delay ≤ open delay」+ 既有 Avatar `closeDelay={200}` 值 |
| `MOTION_DELAY_SKIP_MS` | `300ms` | Tooltip 掃描窗口(Provider `skipDelayDuration`) | 剛關掉一個提示後的這段時間內滑到下一個觸發點,下一個提示不再等 plain 的 500ms、立即出現(同一行為的第二階段,`../../components/Tooltip/tooltip.spec.md`「出現時機」)。值沿用 Radix Tooltip Provider 的預設 300ms([Radix Tooltip API Reference · Provider](https://www.radix-ui.com/primitives/docs/components/tooltip#provider)),畫面與行為不變;2026-12-01 BL-148 起由 DS 給,產品的 `<TooltipProvider>` 不帶數字 |

> **2026-11-15 起這三個值只住程式常數** `tokens/motion/motion.ts`(`MOTION_DELAY_PLAIN_MS` / `MOTION_DELAY_RICH_MS` / `MOTION_DELAY_CLOSE_MS`;2026-12-01 加的第四檔 `MOTION_DELAY_SKIP_MS` 同樣只住這裡,根出口公開)。上表第一欄就是這四個常數;2026-11-15 前另有同值的 CSS 名 `--motion-delay-plain` / `--motion-delay-rich` / `--motion-delay-close`,已退場(帳本 0.1.0-beta.149):執行期沒有任何 CSS 讀者(Radix 的延遲參數只吃數字,四個消費元件一直讀常數),產品又不讀 motion;舊的保留理由「CSS 留一份給設計稿看 + 未來可能有程式讀」與 `../token-system.spec.md` 第 0 題「禁止『之後可能有人用』就先開」矛盾(稽核 P09 與反查更正;`../orphan-tokens.spec.md` 原 §8 同日撤掉)。寫程式一律 import 常數,不寫 `var(--motion-delay-*)`(讀不到值)。【AI 推導 2026-11-15:照稽核 P09 做的工程收斂,值不變;依據是產品不讀 motion(分類表 `--motion-` 列 `product: no`),不是 user 的決定 —— 2026-11-11 決策頁上 AI 寫在「照既有原則直接做（不用你決定）」清單的那句是「沒人用的名字、值住在別處又沒鎖住的、佔位名字、開頭跟主人對不上的、規格放錯的，全部同值替換或刪除，畫面零差異。」—— 那是 AI 寫的句子,user「看過」不等於同意】

## 為何不用單一值 / 為何不沿用過去 200ms

- **過去 200/300ms 偏快**(2026-05-18 ship,2026-05-20 user 指出太快很容易干擾人,撤回 —— 轉述;那段對話紀錄已不存在、登記簿查無原話):200ms plain 滑過列表 N 次觸發 Tooltip 視覺擾動;300ms rich 在含 fetch 的 HoverCard 場景列表掃視會打 N 次 server request waterfall。
- **MUI/Ant 100ms 是 fast-tier 例外**:適合 form input help text 等「我就是要快」的 dense 場景,不適合通用 chrome tooltip。 <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->
- **單一值** 失去 plain / rich 語意區分:ProfileCard 含 fetch + image + actions 應比 Tooltip(純文字)delay 長,單一值會讓 ProfileCard 滑過列表時整列誤觸發 fetch waterfall。
- **過短**(< 100ms):每滑必觸發 → 視覺擾動 + 不必要 server request。
- **過長**(> 1s):user 已不期待 overlay,等出來變干擾。

## 何時用 / 何時不用

| 場景 | 用哪一檔(程式常數) | 為何 |
|---|---|---|
| Icon-only Button → 顯示文字提示 | plain(`MOTION_DELAY_PLAIN_MS`) | 純文字輔助 |
| Avatar / Username → 顯示完整人物卡 | rich(`MOTION_DELAY_RICH_MS`) | 含 fetch + multi-section content |
| OverflowIndicator → 顯示隱藏列表 | plain(`MOTION_DELAY_PLAIN_MS`) | 純列表展開,無 fetch |
| Tag / Chip → 顯示說明 | plain(`MOTION_DELAY_PLAIN_MS`) | 純文字 |
| 滑過打開的內容卡,滑出後關閉 | close(`MOTION_DELAY_CLOSE_MS`) | 見上表 |
| Click-triggered Popover / Dialog | — | N/A,click 不適用 hover delay |
| Tooltip 鍵盤 focus 觸發 | — | N/A,直接顯示(本 DS 決定:鍵盤使用者是逐一走過去才聚焦,不會像滑鼠那樣掃過誤觸,不需要延遲擋誤觸)([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/tooltip/tooltip-pattern.html#L27-L28)) |

## 命名 rationale(per `# 命名與語言一致性` 3 test)

1. **既有 DS 詞彙**:`plain` / `rich` 對齊 FileItem `compact / rich` mode tier idiom(world-class richness gradient)
2. **世界級 idiom**:Material 3 documentation 公開使用「plain tooltip」+「rich tooltip」術語(verified URL above) <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->
3. **跨元件無語意衝突**:`plain` 不撞 cva variant(無元件用 `variant="plain"`;Select / Combobox 另有 `display="plain"` prop value,屬不同 slot 且同「簡單呈現」語意方向,無認知衝突);`rich` 跟 FileItem mode 同義(content density gradient)

### Anti-pattern 避免命名

- ❌ `--motion-delay-tooltip` / `--motion-delay-hovercard` — 元件名綁定 → 新元件(Popover variant)用哪個?
- ❌ `--delay-200` / `--delay-300` — 用值不用語意 → 改值要 rename
- ❌ `--motion-hover-fast` / `--motion-hover-slow` — fast/slow 在 hover 語境語意模糊(對 user 來說「fast」應該是 instant?)
- ❌ `--hover-time` / `--mouseover-pause` — 自創縮寫,跨人不可讀

## 消費者

- `components/Avatar/avatar.tsx` — HoverCard openDelay / closeDelay 消費 `MOTION_DELAY_RICH_MS` / `MOTION_DELAY_CLOSE_MS`(原硬寫 300/200,migrate 到 token)
- `components/HoverCard/hover-card.tsx` — Root 預設 `openDelay`=`MOTION_DELAY_RICH_MS` / `closeDelay`=`MOTION_DELAY_CLOSE_MS`(Radix HoverCard 無 Provider;2026-06-11 落地,原宣稱與 code 脫鉤)
- `components/Tooltip/tooltip.tsx` — Radix Provider 預設 delayDuration override 為 `MOTION_DELAY_PLAIN_MS`
- `components/ProfileCard/profile-card.tsx`(consumer of HoverCard)— 繼承 rich(`MOTION_DELAY_RICH_MS`)
- `components/OverflowIndicator/overflow-indicator.tsx`(consumer)— 用 `MOTION_DELAY_PLAIN_MS`
- 任何 future overlay hover consumer 必 import `tokens/motion/motion.ts` 的常數(per M17 SSOT 必可傳播;值只住那裡)

## 世界級對照

| Framework | plain hint delay | rich preview delay |
|---|---|---|
| Radix Tooltip | 700ms(設保守避 mobile / touch 誤觸)| N/A(consumer 自定) |
| shadcn(包 Radix) | 0ms(`TooltipProvider` 預設 `delayDuration = 0`)| N/A([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/tooltip.tsx#L8)) |
| Atlassian Tooltip | 300ms(`delay`「Defaults to 300.」)| —([來源](https://unpkg.com/@atlaskit/tooltip@24.4.3/dist/types/types.d.ts)) |
| MUI Tooltip | 100ms(`enterDelay = 100`)| —([來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Tooltip/Tooltip.js#L247)) |
| **DS canonical(本 spec)** | **500ms** | **700ms** |

500ms 對齊 Material 3 / Apple HIG(兩家集中在 500ms;shadcn 包 Radix、預設 0ms,見上表,不算在內),避 MUI/Ant 100ms(form input fast-tier 不適通用 chrome)+ Radix 700(過保守)兩極端。Rich 700ms 比 plain 多 200ms 反映 fetch / multi-section content「真的想看」門檻。 <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL;2026-12-12 待辦 BL-378 L-08 改寫此句時對過同檔「世界級對照」表 -->

## 相關

- `../elevation/elevation.spec.md` — overlay 視覺層(z-index)
- `../../patterns/overlay-surface/overlay-surface.spec.md` — overlay 結構 SSOT
- `../../components/Tooltip/tooltip.spec.md`(consumer)
- `../../components/HoverCard/hover-card.spec.md`(consumer)
- `../../components/Avatar/avatar.spec.md`(consumer)
## 進出場動畫 token(2026-07-11 加;記為 user 拍板、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導)

Overlay(Tooltip/Popover/HoverCard/DropdownMenu/Dialog/Sheet/FileViewer)的 fade/zoom/slide 進出場動畫,值統一 token 化(原各元件硬寫 zoom-95/slide-2/duration-300 = M17 假 SSOT)。由 tw-animate-css(Tailwind v4,= shadcn 官方機制)的 `--tw-duration`/`--tw-ease` 變數綁定;共用 SSOT = `overlay-motion.ts`(overlayMotion/surfaceMotion)([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/app/globals.css#L1-L2))。

| Token | 值 | 用於 | 世界級對照 |
|---|---|---|---|
| `--motion-duration-overlay` | `150ms` | 輕量浮層(Tooltip/Popover/HoverCard/DropdownMenu) | Material short3 / Polaris 150 / tw-animate-css 預設 **三家一致**([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-tokens/src/themes/base/motion.ts#L53-L54)、[來源](https://github.com/Wombosvideo/tw-animate-css/blob/1fc30d2b5ad6ab18baf7897828e44ab20a0a62ed/src/tw-animate.css#L163)) |
| `--motion-duration-surface` | `250ms` | 模態面板(Dialog/Sheet/FileViewer,面積大位移遠→慢一階) | Material medium1 / Polaris 250([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-tokens/src/themes/base/motion.ts#L59-L60)) |
| `--motion-easing-enter` | `cubic-bezier(0,0,0,1)` | 進場(減速,快起平滑落定) | Material standard-decelerate(企業級中性沉穩)([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/versions/v0_192/_md-sys-motion.scss#L51-L52)) |
| `--motion-easing-exit` | `cubic-bezier(0.3,0,1,1)` | 出場(加速) | Material standard-accelerate([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/versions/v0_192/_md-sys-motion.scss#L49-L50)) |
| `--motion-easing-standard` | `cubic-bezier(0.2,0,0,1)` | 在畫面上變化(開始與結束都在畫面上,兩頭緩):開著的對話框換寬(2026-11-29)、側欄收合、原地展開的內容與箭頭、輪播指示點(2026-12-01,BL-083);見兩段「在畫面上變化」 | Material standard「Easing used for utility focused animations that begin and end on screen.」([來源](https://github.com/material-components/material-components-android/blob/66b0eeb53afeb6025ffbbd37734b08e5bce197ed/docs/theming/Motion.md#L122-L124)) |
| `--motion-duration-disclosure` | `200ms` | 原地展開收合的高度動畫(TreeView 子項 / Accordion 內容 / AgentPanel 思考塊;共用 SSOT `disclosure-motion.ts`) | 現況值,不是新選的:三個消費者 2026-07-14 起實際渲染的都是 tw-animate-css 1.4.0 collapsible / accordion 工具類的預設 `.2s`(`node_modules/tw-animate-css/dist/tw-animate.css`),也是 `components/AgentPanel/agent-panel.spec.md`「動畫總表」「思考塊開合」那一列(200ms)與舊 base.css accordion 的宣告。2026-10-07 收成 token(待辦總帳 T8,見「開合動畫」段) |

**滑入距離與縮放不開 token**(2026-11-15):原表的 `--motion-enter-distance`(0.5rem)與 `--motion-enter-scale`(0.95)從來沒有讀者 —— 7 個浮層的實際值由各自的 tw-animate-css 幾何 class(`slide-in-from-*-2` = 8px、`zoom-in-95`)帶,改 token 什麼都不會變(稽核 P08)。幾何本來就照下方原型各自帶(`overlay-motion.ts` 檔頭「幾何 per-prototype 各自帶」),所以兩顆退場、值不變;8px / 0.95 的出處(shadcn popover.tsx#L32 的 `slide-in-from-*-2` / `zoom-in-95`,[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/popover.tsx#L32))照舊。另一條路是把 7 個浮層改成讀 token(稽核建議的做法之一),會動到 7 個元件的動畫 class 組合,而靜態量測驗不到動畫中間格,這次不做。【AI 推導 2026-11-15:兩條路都在稽核 ACTION 裡,選了不動元件、畫面零差異的那一條】

**幾何原型分層(正當差異,不強行抹平)**:輕量 popup = fade+zoom+slide-side(8px,朝觸發點);模態置中 = **fade+zoom、不位移**(Dialog/FileViewer;2026-09-09 修正 —— 原「slide-center」是 shadcn v3 在 keyframe 內重寫置中位移的 hack,Tailwind v4 的 `translate` 屬性不再被 keyframe 蓋掉,留著會變成從左上角飛入;shadcn v4 已拿掉 <https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/dialog.tsx>,詳 `components/Dialog/dialog.spec.md`「動畫」段);邊緣抽屜 = slide-edge 100%、正當無 zoom(Sheet)。統一的是**何時播 / 時長 / 曲線 / 收尾 / 減少動態**(全 7 浮層 + 各自的遮罩,見下方「開合動畫」段),非幾何原型(對齊 Material standard-vs-emphasized 的曲線分層:standard「Easing used for utility focused animations that begin and end on screen.」、emphasized「Easing used for common, M3-styled animations that begin and end on screen.」,[Motion.md](https://github.com/material-components/material-components-android/blob/66b0eeb53afeb6025ffbbd37734b08e5bce197ed/docs/theming/Motion.md))。

**a11y**:`prefers-reduced-motion: reduce` 下全 7 浮層(含遮罩)與 3 個原地展開收合都**不播**開合動畫 —— 動畫本身只宣告在 `motion-safe:` 底下(見下方「開合動畫」段「何時播」)。

> 2026-10-07 更正(待辦總帳 T7:舊守衛 `motion-reduce:animate-none` 權重 (0,1,0) 輸給 `data-[state=…]:animate-*` 的 (0,2,0),減少動態從來沒生效)的原文與修前實測 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

## 開合動畫:何時播、怎麼收尾(2026-10-07,待辦總帳 T6 / T7 / T8)

由 Radix `data-state`(open / closed)驅動的開合動畫,只有三份 SSOT 可以宣告,元件**只寫幾何**(`data-[state=closed]:fade-out-0`、`slide-out-to-right` 這類只設定 `--tw-enter-*` / `--tw-exit-*` 變數的 class),不得自己寫 `data-[state=…]:animate-*`:

| SSOT | 檔案 | 時長 token | 消費者 |
|---|---|---|---|
| `overlayMotion` | `overlay-motion.ts` | `--motion-duration-overlay` | Tooltip / Popover / HoverCard / DropdownMenu(含子選單) |
| `surfaceMotion` | `overlay-motion.ts` | `--motion-duration-surface` | Dialog / Sheet / FileViewer,**各自的遮罩也吃同一份**(Sheet 遮罩 2026-10-07 收回的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段) |
| `disclosureMotion` | `disclosure-motion.ts` | `--motion-duration-disclosure` | TreeView 子項容器 / Accordion 內容 / AgentPanel 思考塊(Accordion.Content 內部就是 Collapsible.Content,同一節點也有 `--radix-collapsible-content-height`,共用 collapsible keyframe) |

**`disclosure` 命名**(三重 test):(1)DS 既有詞 —— `patterns/element-anatomy/item-anatomy.spec.md` 的「Tree disclosure」箭頭;(2)世界級 —— W3C APG「Disclosure (Show/Hide) Pattern」:「A disclosure is a widget that enables content to be either collapsed (hidden) or expanded (visible).」(<https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/>,2026-10-07 開頁核對)、Apple HIG「Disclosure controls」(<https://developer.apple.com/design/human-interface-guidelines/disclosure-controls>,同日核對頁名);(3)DS 內沒有別的 `disclosure` token / prop。tier 依「什麼在動」命名,與 `overlay` / `surface` 同一套(不綁元件名)。

不在此族:Sidebar 可收合群組(Collapsible 但沒有動畫,收起當下就隱藏)、Steps 內容與 DataTable 巢狀列(條件渲染)、AgentPanel 面板 / 訊息的進場(只有進場、沒有 data-state,`animate-overlay-enter … motion-reduce:animate-none` 權重相同、後寫者勝,減少動態有效;播的是下面「進出場只動不透明度與位移」那份)、Skeleton 脈動、CircularProgress 旋轉(各自規格另有減少動態規則)。

**何時播 —— 只在 `motion-safe:` 底下宣告動畫**。不再用「無條件宣告動畫 + `motion-reduce:animate-none` 守衛」:守衛與被守的東西分住兩處、還要靠權重比輸贏,而 `data-[state=…]` 變體天生多一級權重,守衛必輸(上方 2026-10-07 更正)。改成動畫只在使用者沒有要求減少動態時存在,就沒有輸贏可比;reduce 下 Radix Presence 讀到 `animation-name: none`,關閉當下就卸載,開與關照常完成。

**怎麼收尾 —— 關閉後的樣子由 CSS 保持**(`closed-end-state.ts` 的 `holdClosedEndState` = `data-[state=closed]:fill-mode-forwards`,三份 SSOT 都帶)。
Radix 關閉時先把 `data-state` 改成 `closed`、等收起動畫的 `animationend`,之後才由 React 重畫把內容卸載或加上 `hidden`;tw-animate-css 的動畫工具類填充模式是 `var(--tw-animation-fill-mode, none)`,動畫最後一格一結束元素就回到自然的樣子(收合內容回到原本高度、浮層回到不透明)。中間那一格不閃,原本**只**靠 Radix Presence 在 `animationend` 處理器裡臨時寫上 inline `animation-fill-mode: forwards`、再用 setTimeout 撤掉(`@radix-ui/react-presence` 1.1.5 `dist/index.mjs:76-91`,原始碼註解自己寫「creating a flash of visible content」)—— 補丁成立的前提是 JS 收尾跟得上 CSS 動畫時鐘;跟不上的環境就會整段長回來一格以上(待辦總帳 T6「收合時子項閃一下才消失」;那是總帳對 user 回報的描述,不是 user 原話)。關閉狀態宣告 forwards 之後,最後一格(高度 0 / 透明 / 滑出畫面)是 CSS 狀態,一直保持到卸載,與 JS 何時收尾無關。只掛在 closed:打開那一段若也 forwards,高度會被鎖在量到的像素,內容之後再變高就長不出來。
世界級沒有一家把收合終態只交給「動畫最後一格 + JS 補丁」:MUI Collapse 收完寫 inline `height: collapsedSize` 再加 `visibility: hidden`(<https://github.com/mui/material-ui/blob/d544fdd3e0995405751acba7cb4db574338c4427/packages/mui-material/src/Collapse/Collapse.js#L283>);Ant 收合目標值 `{ height: 0, opacity: 0 }` 寫在 inline style(<https://github.com/ant-design/ant-design/blob/bde03c864b2e9feb7f86f86d8a4b4451f8aefa6a/components/_util/motion.ts#L11-L14>);PatternFly TreeView 以 transition-delay 等淡出結束才切 `visibility: hidden`(<https://github.com/patternfly/patternfly/blob/b704123859d43181df66d6ca11b0bf339b5b3a6a/src/patternfly/components/TreeView/tree-view.scss#L383-L407>);Primer TreeView 收合當下卸載(<https://github.com/primer/react/blob/c4189aa896eaf53b7ce41a71150df10d757732f1/packages/react/src/TreeView/TreeView.tsx#L626-L628>)。

**修前實測**(2026-10-07,68d7860d 建置;`scripts/tools/open-close-motion-invariant.mjs` 讓 JS 收尾晚到 200ms):9 個有收起動畫的成員,動畫結束的當下全部看得見(TreeView 子項回到 224px 高、Accordion 58px、思考塊 54px、Dialog / Sheet / FileViewer / Tooltip / HoverCard / DropdownMenu 回到不透明),之後 12–13 格每一格都看得見;修後 0 格。本機 Chromium 在**不**延後收尾時 Radix 補丁撐得住,所以這個閃只在 JS 落後的環境出現 —— 量的是「終態是不是 CSS 狀態」這個性質,不是本機有沒有閃。

**時長 —— 綁 token,不吃外掛預設**。三份 SSOT 都以 `[--tw-duration:var(--motion-duration-*)]` 綁 motion.css。DS 自己的 CSS 不得重宣告 tw-animate-css 已有的同名 keyframe / `animate-*` 工具類(同名會與外掛工具類併成同一條規則、後寫者勝;2026-10-07 刪掉舊 `styles/base.css` 那份的經過(待辦總帳 T8)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

**進出場只動不透明度與位移,不動 filter(2026-12-13,BL-481)**。tw-animate-css 1.4.0 的 `animate-in` / `animate-out` 播的 `enter` / `exit` keyframe,除了 opacity、transform 還帶 `filter: blur(var(--tw-enter-blur,0))`([來源](https://github.com/Wombosvideo/tw-animate-css/blob/1fc30d2b5ad6ab18baf7897828e44ab20a0a62ed/src/tw-animate.css#L170-L188));keyframe 裡只要有 filter,Chromium 就不把動畫交給合成器(效能 trace 的 `compositeFailed` = 4096,原始碼 `kFilterRelatedPropertyMayMovePixels`,[來源](https://chromium.googlesource.com/chromium/src/+/refs/tags/147.0.7727.15/third_party/blink/renderer/core/animation/compositor_animations.h#100)),七個浮層與 AgentPanel 的進出場就都在主執行緒跑。所以 DS 播 `motion.css` 自己那份 `overlay-enter` / `overlay-exit`(工具類 `animate-overlay-enter` / `animate-overlay-exit`,在 `motion.css` 以 `@utility` 宣告、不開整頁的 `--animate-*` 變數):與外掛那份逐字相同、只少 filter 那一行,時長、曲線、延遲、填充讀的變數也與外掛相同,fade / zoom / slide 幾何 class 照舊,畫面不變;`overlayMotion` / `surfaceMotion` 與 AgentPanel 的進場都播這份。**外掛的 `enter` / `exit` 不動、不同名覆寫**:消費端自己寫的 `animate-in blur-in` 靠的就是那行 filter(2026-12-13 第一版同名覆寫了,規格核對抓到,同日改成現在的寫法)。閘 `scripts/tools/motion-ssot-invariant.mjs`:M3 不准重宣告外掛同名 keyframe(沒有例外);M3b 量 DS 那份不含 filter、與外掛去掉 filter 後逐字相同(外掛改了值就紅)、時長變數同外掛、對外彙總檔有匯入,且 DS 原始碼(story 除外)不再播外掛的 `animate-in` / `animate-out`。實測(2026-12-13,2000 列背景頁開 Dialog,同一建置兩面對照):修前 `compositeFailed` 四個動畫都是 4096,修後都是 0。量法與出處見 `governance/planning/2026-12-13-bl481-dialog-open-close-performance.md`。

**同族另見(2026-10-07 回報;2026-10-13 三項都已收掉)**:

(1)**Tooltip 打開從沒播過進場動畫 —— 已修(2026-10-13,待辦總帳 T10)**。原因:Radix Tooltip 打開時的 `data-state` 是 `delayed-open`(停留等待後打開)/ `instant-open`(焦點打開,或剛關掉一個 Tooltip 隨即移到下一個),從來不是 `open`(`@radix-ui/react-tooltip` `dist/index.mjs:103-104`);而 `overlayMotion` 與 Tooltip 的進場幾何都寫 `data-[state=open]`,兩種打開都對不上。本檔「進出場動畫 token」段第一句寫明 Tooltip 有進出場、機制是 tw-animate-css(= shadcn 官方機制),而 shadcn Tooltip 每次打開都播進場(進場無條件宣告,只有收起看 `data-[state=closed]`:<https://github.com/shadcn-ui/ui/blob/968d8cb9dc42ae5d52e8fd356cf84596ec832a26/apps/v4/registry/new-york-v4/ui/tooltip.tsx#L44>,2026-10-13 開檔核對、2026-11-18 釘版重核);規格沒有區分兩種打開,所以兩種都播。修在 SSOT:`overlay-motion.ts` 的「打開」判準改成「不是 closed」(`not-data-[state=closed]`,檔頭「打開的判準」),一個判準涵蓋 Radix 全部打開狀態;七個浮層元件的進場幾何(fade-in / zoom-in / slide-in-from)改用同一個判準 —— 除了 Tooltip,它們的打開狀態本來就是 `open`,畫面不變。Tooltip 現在打開時淡入 + 從 95% 放大 + 朝觸發點方向滑入 8px,150ms、進場曲線;減少動態下不播。閘:`scripts/tools/motion-ssot-invariant.mjs` M1c(`data-[state=open]:` 開頭的進場一律紅)、`scripts/tools/open-close-motion-invariant.mjs` N1(兩種打開狀態各量一次,1ef86547 的建置兩筆都紅)。

(2)**Popover 收起從沒播過動畫 —— 已修(2026-10-13,待辦總帳 T11)**。原因:`components/Popover/popover.tsx` 在 `PopoverPrimitive.Portal` 與 Content 之間包了 `PopoverTitleContext.Provider`(eff41482);Portal 外層那個 Presence(`@radix-ui/react-popover` `dist/index.mjs:110`)經 Slot 把 ref 交給 Portal 的直接子元素,落在 Provider 上拿不到節點、讀不到 animation-name,關閉當下整個卸載。修法:Provider 搬到 Portal 外面(React context 本來就穿得過 Portal,PopoverTitle 自動接 `aria-labelledby` 的行為不變)。結果:**Select / Combobox / DatePicker / 篩選面板等所有 Popover 消費者,關閉時都多一段 150ms 淡出 + 縮到 95%**(`--motion-duration-overlay`、出場曲線)—— 這是本檔第一句本來就寫的行為,不是新決定。閘:`open-close-motion-invariant.mjs` E0(關閉當下就卸載 = 紅,1ef86547 的建置 Popover 紅)與新成員 Select(Popover 消費者 + 觸發點箭頭)。關閉之後才量東西的瀏覽器閘,一律等真正的終態(`document.getAnimations()` 跑完、目標卸載),不得放寬門檻。

**同一條的鍵盤面(2026-10-21,r1b fields N1)**:收起動畫只改畫面,**不延後焦點歸還** —— 焦點在關閉的那一刻就還給觸發點、淡出中的浮層 `inert`(`../../lib/overlay-focus-return.ts` `useExitStartFocusReturn`,PopoverContent 與 DropdownMenuContent / ContextMenuContent 掛 —— 選單修前 Esc 後立刻按 Enter 會執行剛關掉的選單裡反白的那一項,BL-415;同樣有收起動畫的 Dialog / Sheet / FileViewer 走同一支的 `modal` 路徑 —— 收起那一刻同時撤掉這次開啟加上的 aria-hidden,原委見 `ds-canonical/references/keyboard-model-canonical.md`「既有偏差與修法」,待辦總帳 R1b-FN1b)。(2) 落地時沒有這一條:Radix 要等內容卸載才還焦點,Esc 後 150ms 內按 Tab 被吃掉(焦點停在原欄位;可搜尋 Select 掉到 body),當時把 (2) 記成「純畫面變化」不成立。

(3)**展開箭頭與內容的時長不同步 —— 已決定並落地(2026-10-13)**,見下一段「展開箭頭跟它打開的東西同步」。

**機械強制**:`scripts/tools/motion-ssot-invariant.mjs`(靜態:SSOT 以外不得宣告 data-state 開合動畫、提高權重的變體上的動畫一律 `motion-safe:`、打開判準 = 不是 closed(M1c)、SSOT 宣告關閉動畫就帶 `holdClosedEndState`、不重宣告外掛同名動畫、時長綁 token、規格寫的毫秒數與 token 同值、旋轉箭頭消費箭頭常數、用的是下一段消費者表替它登記的那一組,且常數與內容同一份時長與曲線(M6))+ `scripts/tools/open-close-motion-invariant.mjs`(瀏覽器:11 個成員 × 打開播看得見的進場(Tooltip 兩種打開狀態各一次)、關閉播收起動畫、收尾晚到 200ms 的每一格、減少動態下的開與關;有箭頭的 4 個成員再量箭頭與內容的時長 / 曲線、減少動態下箭頭不轉)。兩支都有 `--selftest` 對照組。

## 展開箭頭跟它打開的東西同步(2026-10-13;AI 建議、user 2026-10-07 採納)

**規則**:會跟著開合狀態旋轉的箭頭,旋轉的**時長與曲線**跟它打開的那個東西相同,兩者一起開始、一起停。一條規則、一個住所:箭頭常數住在它打開的那份開合動畫 SSOT 旁邊,與內容共用同一份時長與曲線,元件只寫旋轉角度。

**來源**:

- user 原話(2026-10-07,逐字):「第二題,確保符合我們一致的設計語言就照你建議」。
- 被採納的 AI 選項原文(逐字):「乙(建議):箭頭跟它打開的東西用同一個時長和曲線,兩者一起停。原地展開類一律 200ms:TreeView、AI 思考塊、側欄群組、表格展開列會從 150 變 200。打開浮層的類型(Select、Combobox)維持 150ms。」
- 「浮層類箭頭打開走進場曲線、收起走出場曲線」是 AI 依「同一個曲線」推導的落地方式,不是 user 原話:浮層本體就是這樣動的 —— `overlay-motion.ts` 的 `EASING` 以 data-state 切換進場減速(`--motion-easing-enter`)/ 出場加速(`--motion-easing-exit`);CSS 過渡用的是「變化之後」那一組曲線,箭頭在打開那一下換成進場曲線、收起那一下換成出場曲線,就與浮層本體逐格同步。

| 箭頭打開的是 | 箭頭常數 | 時長 | 曲線 | 消費者 |
|---|---|---|---|---|
| 原地展開(內容在原處長出來 / 收起來) | `disclosureIndicatorMotion`(`disclosure-motion.ts`;與 `disclosureMotion` 共用 `DISCLOSURE_TIMING`) | `--motion-duration-disclosure` 200ms | `--motion-easing-standard`(兩頭緩,= 內容高度動畫的曲線;2026-12-01 BL-083 起,改前 CSS 關鍵字 `ease-out`,見「在畫面上變化:側欄收合、原地展開、輪播指示點」段) | TreeView 子項(`components/TreeView/tree-view.tsx#TreeItem`)、Accordion 標題(`components/Accordion/accordion.tsx#AccordionTrigger`)、AgentPanel 思考塊(`components/AgentPanel/agent-panel.tsx#AgentThinking`)、Sidebar 可收合群組(`components/Sidebar/sidebar.tsx#SidebarGroupLabel`)、DataTable 展開列(`components/DataTable/data-table.tsx#DataTableInner`)、看板範例的泳道收合鈕(`components/AppShell/_board-view.tsx#LaneToggleChevron`;0.1.0-beta.160 照抄 workspace 看板,泳道內容原地收起) |
| 浮層(打開 Popover 的觸發點) | `overlayIndicatorMotion(open)`(`overlay-motion.ts`;常數 `OVERLAY_INDICATOR_OPEN` / `OVERLAY_INDICATOR_CLOSED`) | `--motion-duration-overlay` 150ms | 打開 `--motion-easing-enter`、收起 `--motion-easing-exit`(= `overlayMotion` 的進場 / 出場) | Select(`components/Select/select.tsx#Select`)、Combobox(`components/Combobox/combobox.tsx#CustomCombobox`)、AgentPanel 歷史(`components/AgentPanel/agent-panel.tsx#AgentPanelHeader`) |

- 這張表是閘的登記簿(`motion-ssot-invariant` M6e 直接讀它):每處會轉的箭頭以 **`檔案#它所在的頂層宣告`**(元件 / 函式名)對應到一列,必須用該列的箭頭常數;同一檔有兩種箭頭(AgentPanel 歷史 vs 思考塊)靠宣告名分開。新增會轉的箭頭要先在這裡登記 `檔案#宣告名` 與它打開的是哪一類 —— 未登記、用了另一組、登記了卻找不到箭頭、**用行號登記**,閘都紅。**不用行號當身分**:行號一改檔就過期(2026-10-20 前的實例,獨立驗證 OV-05 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。宣告改名會讓登記紅(未登記 + 登記過期),那是身分真的變了,改表即可。
- Select / Combobox 的箭頭有一種情形不轉(2026-12-09):字打在欄位裡的欄位(Select 可搜尋、PeoplePicker 單人、Combobox / PeoplePicker 多人 `searchIn='trigger'`)打開時,箭頭**換成搜尋圖示**、不轉、不做轉場,關上換回箭頭(換回的箭頭從朝下開始,沒有轉回來的那一段)。其餘情形照上表同步旋轉;登記身分不變(箭頭仍在同一個宣告裡)。規則住 `../../components/Field/field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」段。
- Sidebar 群組與 DataTable 展開列的內容沒有高度動畫(收起當下隱藏 / 條件渲染),箭頭照樣吃原地展開這一檔:它們同屬「原地展開」,一個 DS 裡原地展開的箭頭只有一種手感(選項原文「側欄群組、表格展開列會從 150 變 200」)。
- 旋轉角度(`rotate-90` / `rotate-180`)是幾何,由 `patterns/element-anatomy/item-anatomy.spec.md`「Chevron 方向慣例」決定,不在此。旋轉寫在**會轉的那個圖示本身**(Accordion 原本從標題用 `[&[data-state=open]>svg]:rotate-180` 去轉子元素,改成箭頭自己寫 `[[data-state=open]>&]:rotate-180`,畫面相同)。角度看**自己那顆觸發鈕**的狀態(直接父層 `>&`、命名 group 或 JS 狀態),不寫 `[[data-state=open]_&]`(任一層祖先):Sidebar 群組箭頭原本這樣寫,窄螢幕側欄住在 `SheetContent`(`data-state="open"`)裡,收合的群組箭頭也被轉成朝上 —— 2026-10-13 同族掃描時一併改成 `>&`(`components/Sidebar/sidebar.tsx` `SidebarGroupLabel`),寬螢幕畫面不變。
- 減少動態:箭頭的旋轉過渡只宣告在 `motion-safe:` 底下 —— 要求減少動態時箭頭直接換角度、不轉(與內容不播高度動畫、浮層不播進出場一致;原本是 `motion-reduce:duration-0`,看起來一樣)。
- 世界級:shadcn Accordion 的箭頭 `transition-transform duration-200` 與內容 `animate-accordion-down`(tw-animate-css 預設 .2s)同時長(<https://github.com/shadcn-ui/ui/blob/968d8cb9dc42ae5d52e8fd356cf84596ec832a26/apps/v4/registry/new-york-v4/ui/accordion.tsx#L43-L57>,2026-10-13 開檔核對、2026-11-18 釘版重核),但曲線各吃各的預設(箭頭是 Tailwind 預設、內容是 ease-out);本 DS 連曲線一起收成同一份。

**看得見的變化(2026-10-13)**:改前 / 改後對照表(原地展開箭頭的「改後」曲線 2026-12-01 起已再換成 `--motion-easing-standard`)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

**機械強制**:`scripts/tools/motion-ssot-invariant.mjs` M6(靜態:跟著開合狀態旋轉的箭頭必須消費箭頭常數、旁邊不得另寫字面的 transition / duration / ease、旋轉寫在會轉的元素本身、SSOT 裡箭頭常數與內容常數的時長 / 曲線逐項相等、每處箭頭用的是上表替它登記的那一組(M6e:原地展開的箭頭吃浮層常數會紅 —— 光看「有沒有消費箭頭常數」看不出來,瀏覽器那支的 C1 / C2 只量 4 個成員);1ef86547 的 8 處箭頭全紅)+ `scripts/tools/open-close-motion-invariant.mjs` C1 / C2 / R2(瀏覽器:收起 / 打開動畫開始的那一刻,箭頭的 `transition-duration` / `transition-timing-function` 與內容的 `animation-duration` / `animation-timing-function` 相等;減少動態下箭頭換角度但沒有任何旋轉過渡)。

## 在畫面上變化:開著的浮層換尺寸(2026-11-29,0.1.0-beta.155;BL-071)

**規則**:開著的對話框換寬(`width` 換檔,例:「新增」切「事件 / 任務」md ↔ lg),外框在 `--motion-duration-surface` 250ms 內從舊寬滑到新寬,曲線 `--motion-easing-standard`(兩頭緩:開始慢、中間快、結束慢),中心不動、左右同時長 / 收。只宣告在 `motion-safe:` 底下(本檔「何時播」):要求減少動態時直接換寬。Dialog 內建(`overlay-motion.ts` 的 `surfaceResizeMotion`),產品只改 `width`、不自己寫過渡。

| 什麼 | 怎麼動 | 依據 |
|---|---|---|
| 寬(Dialog `width` 換檔或換數字) | 250ms、`cubic-bezier(0.2, 0, 0, 1)`,中心不動 | 選項甲(user 採納) |
| 打開 / 關閉那一下 | 照「進出場動畫 token」,寬度不另外過渡(打開時不會從 0 寬長出來) | 【AI 推導】甲只說「切換時」 |
| 拉視窗 / 換所在區塊 | 不過渡(寬度上限算式保留百分比,只有換檔會動) | 【AI 推導】 |
| 高 | 不動畫:`fill`(預設)高度本來就固定在上限;`hug` 高度跟內容,這一版直接換 | 【AI 推導】CSS 過渡不了 `auto` 高度,要先量測再動(量測的做法見下表 Atlassian 那一列的 [use-resizing.js](https://unpkg.com/@atlaskit/motion@10.0.3/dist/es2019/resizing/use-resizing.js)) |

**來源**:

- user 原話(2026-11-29 晚,逐字):先問「「同一個開著的對話框換尺寸」要有過場動畫吧？否則會很突兀，臉書也都有做啊」;決定「動畫確保符合我們一致的設計語言且不違背世界級的設計就照你建議」。
- 被採納的 AI 選項原文(逐字):「甲(AI 建議):切換時對話框在 0.25 秒內從舊寬平滑變到新寬,中心不動、左右兩邊同時往外長 / 往內收;速度開始慢、中間快、結束慢。系統開「減少動態」時直接換。時長沿用 `--motion-duration-surface`(250ms);曲線新增一顆(暫稱 `--motion-easing-standard` = `cubic-bezier(0.2, 0, 0, 1)`,名字落地時過命名三重 test)。Dialog 內建,產品只換 `width`。」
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

**同一顆曲線的其他消費者**:側欄收合寬度、原地展開的內容與箭頭、輪播指示點 —— 2026-12-01 起改吃同一顆(原本是另一題),見下一段。

**機械強制**:`scripts/tools/open-close-motion-invariant.mjs` W1 / W1b / W2 / W3(瀏覽器,Dialog 展示「開著換寬度」兩個方向:計算後的過渡 = 250ms + 這顆曲線、途中真的在內插且中心 ≤ 1px 不動、減少動態下沒有過渡、打開那一下沒有寬度過渡);`--selftest` 各注入一個壞形狀必紅。

## 在畫面上變化:側欄收合、原地展開、輪播指示點(2026-12-01,0.1.0-beta.158;BL-083)

**規則**:在畫面上開始、也在畫面上結束的尺寸變化,一律吃上一段那一顆兩頭緩曲線 `--motion-easing-standard`(開始慢、中間快、結束慢),時長照各自原本的值不變;只宣告在 `motion-safe:` 底下(本檔「何時播」),要求減少動態時直接換。

| 什麼 | 時長(不變) | 曲線 | 住處 |
|---|---|---|---|
| 對話框開著換寬 | `--motion-duration-surface` 250ms | `--motion-easing-standard` | `overlay-motion.ts` 的 `surfaceResizeMotion`(上一段) |
| 側欄收合 / 展開的寬度與標頭內距(細列與 offcanvas 是同一個外框、同一條) | 200ms(元件值,只有側欄兩處讀,`../token-system.spec.md` 判斷流程第 0 題不開 token) | 同上;改前 `linear` 等速 | `components/Sidebar/sidebar.tsx` 的 `Sidebar` 外框、`SidebarHeader` |
| 原地展開的內容高度與箭頭(TreeView / Accordion / AgentPanel 思考塊 / Sidebar 群組箭頭 / DataTable 展開列箭頭) | `--motion-duration-disclosure` 200ms | 同上;改前 CSS 關鍵字 `ease-out` | `disclosure-motion.ts` 的 `DISCLOSURE_TIMING`(內容與箭頭同一份,「展開箭頭跟它打開的東西同步」照舊成立) |
| 輪播指示點寬度 | 150ms(改前沒寫、吃的是 Tailwind 預設時長;元件值) | 同上;改前 Tailwind 預設 `cubic-bezier(0.4, 0, 0.2, 1)` | `components/Carousel/carousel.tsx` 的 `CarouselDots` |

**來源**:

- 2026-12-01 決策頁 Q1,選項甲畫面欄原文(逐字):「側欄、手風琴、樹、AI 思考塊、表格展開列、側欄群組箭頭,全部「慢起、快中、慢停」,跟對話框換寬同一條」。user 沒有在這一題留言;依 user 原話「我把有意見的部分都留言在成品裡面了」照 AI 建議甲【AI 解讀,user 未逐題表態】。
- 時長不動:原地展開 200ms 是 user 2026-10-07 定過的(上方「展開箭頭跟它打開的東西同步」);側欄 200ms、輪播 150ms 照舊【AI 推導】。輪播指示點不在選項甲原文裡,是同族掃描一起判的(BL-083 的 miss158-9)【AI 推導】:它的寬度在畫面上變化,改前的 Tailwind 預設曲線本來就是兩頭緩,只是沒接 token。
- 減少動態的寫法由 `motion-reduce:duration-0` 統一成只在 `motion-safe:` 底下宣告過渡(工程,看起來一樣)。
- 世界級指引的原文見上一段「世界級」表(在畫面上開始也結束的變化用兩頭緩,等速只給轉圈圈這類機械動畫)。實作:MUI 收成細列的側欄寬度用兩頭緩的 `sharp` 曲線(<https://github.com/mui/material-ui/blob/5855b60ccd5c4f901de0203fe6bee5f53c4a902d/docs/data/material/components/drawers/demos/mini/MiniDrawer.tsx#L28-L38>、曲線值 <https://github.com/mui/material-ui/blob/5855b60ccd5c4f901de0203fe6bee5f53c4a902d/packages/mui-material/src/styles/createTransitions.js#L14-L31>);原地展開 Angular Material 展開面板 `cubic-bezier(0.4, 0, 0.2, 1)`(<https://github.com/angular/components/blob/196fd792c9812c370c531fc6562977bbf4a898fb/src/material/expansion/expansion-panel.scss#L73>)、Ant Design Collapse `motionEaseInOut`(<https://github.com/ant-design/ant-design/blob/3117ecc1aa1f4f91a378fba6ec2fefebdc3c50d2/components/style/motion/collapse.ts#L6-L13>)、Polaris Collapsible 預設 `--p-motion-ease-in-out`(<https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Collapsible/Collapsible.tsx#L32-L35>)。

**不在此段**:AgentPanel 入口鈕形態切換(`../../components/AgentPanel/agent-panel-fab.spec.md`「動作」2026-09-03 另定 150ms + 進場曲線);進度條填色寬度(`ProgressBar` 的 `transition-all duration-300`)這一題沒有判,維持現狀【AI 推導:不在選項甲範圍】;開關的圓(`Switch` 圓的 `transition-all duration-150`)寬高是尺寸檔位的固定值,切換時只有位移,不是尺寸變化【AI 推導:讀 `components/Switch/switch.tsx` 的 Thumb,寬高取自尺寸表、開關只改 translate】。

**機械強制**:`scripts/tools/motion-ssot-invariant.mjs` M7(靜態:原地展開 SSOT 內容與箭頭的曲線 = 這顆;DS 原始碼(story 除外)每一種會過渡寬 / 高 / 內距的寫法 —— `transition-[…]`、`[transition:…]`、`transition-all`、`[transition-property:…]`、inline style 的 transition、DS 的 CSS 檔 —— 同一行吃這顆、過渡寫在 `motion-safe:` 底下;上一句「不在此段」的三處各登記一筆例外,附理由並逐字引這一句當依據(一筆只涵蓋一處、找不到那一處、依據句被改掉都紅);`--selftest` 注入改前的側欄、輪播、`ease-out` 箭頭常數與每一種寫法必紅)。原地展開內容與箭頭逐格同步仍由 `scripts/tools/open-close-motion-invariant.mjs` C1 / C2 量。

## hover 回饋不做過渡(2026-09-10 user 原話「第三題改成全部瞬間，確保有SSOT不要有漂移」;2026-09-26 延伸到字色、外框與滑過淡入)

**規則**:凡是 hover 驅動的**顏色與顯隱**變化,一律**瞬間**切換 —— 包括:

| 變化 | 例 |
|---|---|
| 底色 | 列、選單項、按鈕、日期格的滑過底色(2026-09-10) |
| 字色 | 麵包屑 / 連結 / 表頭排序區 / 手風琴標題的滑過字色(2026-09-26) |
| 外框色(含畫成外框的 ring) | Chip、分段控制、輸入框、多行輸入框、滑桿把手的滑過外框(2026-09-26) |
| 滑過才出現的元素(opacity 0 → 1) | 列上的行內小按鈕(`ItemSuffix hoverReveal`)、檔案列的下載 / 重試換鈕、頭像移除鈕、表格連結格的編輯鈕(2026-09-26) |

不寫任何會把該屬性一起過渡的宣告:`transition-colors`、`transition-opacity`、`transition-all`、不帶後綴的 `transition`、列出該屬性的 `transition-[…]`;ring 另含 `transition-shadow`。同一組屬性若也被選中 / 聚焦 / 按壓改變(例:Chip 選中的外框與字色、輸入框聚焦外框),一併瞬間 —— CSS 過渡綁的是屬性,同一個屬性做不到「hover 改時瞬間、選中改時過渡」(滑鼠點選的當下指標就在元件上),留著過渡就等於 hover 也在過渡。

**user 原話**:

- 2026-09-10(底色):「第三題改成全部瞬間,確保有SSOT不要有漂移」。當時題目只問滑過的底色(A 全部維持 150 毫秒 / B′ 掃過的列面瞬間、浮層選單維持 / C 全部瞬間)。
- 2026-09-26(延伸,待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` 〇節 L9 / N4(3)):對「延伸到字色、外框、列上小按鈕淡入」回「確定這樣才是一致設計語言就做」;同意清單回覆「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」。延伸的判斷:底色已瞬間,同一次滑過字色與外框卻 0.15 秒 = 同一個 DS 兩套手感,就是 user 要避免的漂移。

**為什麼**:過渡的時長必須短於「指標停在一個項目上的時間」,否則底色永遠追不上指標。表格列高 36–52px,指標以 500–1000px/s 掃過時每 **40–90ms** 就換一列,150ms 的過渡在每一列都完成不了 —— 畫面上會同時有兩三列半亮的拖尾(2026-09-10 量到 hover 最終色延遲 p95 **109ms**,其中 **84ms** 是過渡本身)。浮層選單雖然是「移到目標就停」、停留時間夠,但一個 DS 裡兩種 hover 手感就是漂移的來源,所以統一瞬間;字色、外框與滑過淡入同理(2026-09-26)。

**一手來源**(底色,三家資料格 / 清單完全不做 hover 過渡):

| 來源 | 證據 |
|---|---|
| MUI X DataGrid | `packages/x-data-grid/src/components/containers/GridRootStyles.ts` 列 hover 只設 `backgroundColor`,整檔 `transition` 只有 icon opacity 與欄位分隔線([來源](https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L363-L531)) |
| (反例,不採用)Ant Design Table | `components/table/style/index.ts` td `transition: background-color ${motionDurationMid}` = 200ms([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/style/index.ts#L316)) |
| (反例,不採用)MUI ListItemButton | `ListItemButton.js` `getTransitionStyles(theme,'background-color',{duration: shortest})` = 150ms([來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/ListItemButton/ListItemButton.js#L71-L72)) |

**唯一的例外(已登記)**:Checkbox、Radio(RadioGroupItem)與 Switch 保留 `transition-colors` —— 那條過渡的主人是 **checked ↔ unchecked 的狀態切換**(勾選框打勾、單選圓轉主色、開關滑動 —— 值改變了,過渡讓使用者看見「剛剛變了」),不是 hover;它們是控件大小的點目標,不是指標掃過去的列面。滑過的外框升階與它共用同一條過渡,這是例外的已知代價。例外必須在該行上方寫 `// @hover-transition-allow: <理由>`(`checkbox-box.tsx`、`radio-group.tsx`、`switch-track.tsx` 各一處)。Radio 2026-09-26 補登:它與 Checkbox 同一份狀態規格(`components/Checkbox/checkbox.spec.md`「狀態 › Radio」),先前漏列。

**不在本規則(不是 hover 觸發,保留過渡)**:選中切換類動畫 —— 分頁底線淡出 / 淡入(`after:transition-colors`;每個分頁自己的底線,不會滑過去)、原地展開收合(手風琴 / 樹 / 思考塊,`disclosureMotion`)、展開箭頭旋轉(手風琴 / 樹 / 表格 / 側欄群組 / 思考塊 / 選單觸發點,`disclosureIndicatorMotion` / `overlayIndicatorMotion`,見「展開箭頭跟它打開的東西同步」)、輪播指示點寬度(`transition-[width]`)、側欄收合寬度、進度條數值、浮層進出場(本檔「進出場動畫 token」段)。

**不在本規則(2026-09-26 同意範圍未涵蓋,維持現況)**:hover 造成的**形變與高度** —— 微放大(`hover:scale-*`)與陰影升級(`hover:shadow-*` / `hover:[box-shadow:…]`)。目前用到的只有 AI 浮動按鈕(`components/AgentPanel/agent-panel-fab.tsx`,微放大 + 陰影 150ms)與滑桿把手的陰影(`components/Slider/slider.tsx`,外框已瞬間、陰影 150ms);看板卡範例的陰影是瞬間的,沒有過渡。要不要也改成瞬間是另一題,未經 user 決定前不動。

**機械強制**:`scripts/gates/static/hover-instant-invariant.mjs` —— 同一個 class 宣告單位(一個 `cn()` / `cva()` 呼叫、一個 `*className` 屬性、一個 class 值的 const 或物件屬性)裡,同時有「hover 驅動的底色 / 字色 / 外框 / ring / 顯隱」與「會過渡同一族屬性、作用在同一個目標(元素本身 vs `after:` 等偽元素 vs 子元素)的 transition」→ 紅。hover class 或 transition 寫在別的 const、經 import 或函式回傳再傳進來也算(例:Calendar 事件方塊的 `CAT_EVENT`、Textarea 的 `fieldDefaultChromeCompounds`)。`--selftest` 的正反例證明它該紅時會紅、該綠時不紅(個數不在此寫死;理由 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。**掃不到**:hover 由 JS 狀態驅動、class 裡看不到 hover 字樣的淡入(例 `opacity: visible ? 1 : 0`),這類由元件自己的規格負責,已知清單見待辦總帳。「底」的滑過疊層(`bg-interaction-hover`,background-image)本來就不會被 `transition-colors` 過渡,天然瞬間。

**落地範圍**:
- 2026-09-10(底色,一次改完):MenuItem / DropdownMenu 四種項目 / TreeView 列與展開箭頭 / DataTable 列 / Sidebar 選單鈕與兩個動作鈕 / 行內動作鈕與其底色層 / TimePicker 欄 / Calendar 格 / DateGrid 日期 / Button / ScrollArea 捲軸 / InlineEdit / FileItem 兩種列 / Carousel 指示點 / 欄寬把手。箭頭旋轉(`transition-transform`)與指示點寬度(`transition-[width]`)不是顏色,保留。
- 2026-09-26(字色 / 外框 / 滑過淡入):Accordion 標題字色 / Breadcrumb 連結 / Chip / SegmentedControl / Textarea / LinkInput 連結 / DataTable 表頭排序區字色與連結格編輯鈕 / Slider 把手外框 / ItemSuffix `hoverReveal`(三種列:選單項、樹、列)/ FileItem 狀態換鈕 / PeoplePicker 頭像移除鈕;Radio 補登例外。同規則的其餘宿主(Tabs 標籤字色、Field 外框、Sidebar 行內動作鈕、FileUpload 拖放區外框、FileViewer 縮圖外框(同一條 ring 也畫選中框,選中切換一併瞬間)、Carousel 箭頭、AgentPanel 訊息工具列)同日全部落地;閘 `hover-instant-invariant` 綠 = 全 DS 落地。

## 產品怎麼寫動效(2026-12-22)

產品可以自己做任何轉場和動畫。只有一條規則:時間用 DS 的值。user 2026-12-22 決定,原話:「第四題可以照你建議，但消費者要有足夠的客製化空間」。他同意的建議是:「動畫時間用 DS 定義的值」。

| 情境 | 時間 | 曲線(建議,不檢查) |
|---|---|---|
| 小東西出現、消失、換顏色:提示、標記、泡泡 | `--motion-duration-overlay`(150ms) | 出現 `--motion-easing-enter`,消失 `--motion-easing-exit` |
| 原地展開收合、箭頭轉向 | `--motion-duration-disclosure`(200ms) | `--motion-easing-standard` |
| 大面板進出 | `--motion-duration-surface`(250ms) | 進 `--motion-easing-enter`,出 `--motion-easing-exit` |
| 已經在畫面上的大塊換大小、換位置 | `--motion-duration-surface`(250ms) | `--motion-easing-standard` |
| 一直重複的:轉圈、閃爍(`infinite`) | 自己定 | 自己定 |
| 滑過時的底色、字色、外框 | 建議不加過渡,跟 DS 元件一樣瞬間切換(「hover 回饋不做過渡」);要加就用 150ms | — |
| 上面都不合用,例如定位到訊息後的底色提示要停久一點 | 自己定,在那一行、上一行,或整個元素的上一行寫 `@motion-allow: <為什麼要這個時間>`,檢查就放行 | 自己定 |

```tsx
// 淡入淡出
<div className="transition-opacity duration-[var(--motion-duration-overlay)] ease-[var(--motion-easing-enter)]" />
// 會移動或縮放:要求減少動態時不播
<div className="transition-transform duration-[var(--motion-duration-surface)] ease-[var(--motion-easing-standard)] motion-reduce:transition-none" />
```

```css
.hint { transition: opacity var(--motion-duration-overlay) var(--motion-easing-enter); }
```

- **值從哪來**:這些名字在 `@qijenchen/design-system/styles/tokens` 裡,產品本來就有載入。用 `data-state` 開合的,可以直接拿 `@qijenchen/design-system` 匯出的 `overlayMotion`、`surfaceMotion`、`disclosureMotion`。
- **程式要數字時**:讀 `getComputedStyle(document.documentElement).getPropertyValue('--motion-duration-overlay')`,再看單位換算。開發時是 `150ms`,建置後會被壓成 `.15s`。
- **寫 `duration-150` 也放行**:檢查比的是時間,不是寫法。寫名字比較好,DS 改值時會一起改。
- **延遲(`delay-*`)不管**。
- **減少動態**:會移動或縮放的,使用者在系統裡要求減少動態時不播。過渡加 `motion-reduce:transition-none`,關鍵影格動畫寫成 `motion-safe:animate-…`。不要只在 `transition-*` 前面加 `motion-safe:`:時長還在,瀏覽器會改成過渡全部屬性。只淡入淡出的可以照播。

世界級做法相同:Atlassian 的 [`use-tokens-motion`](https://atlassian.design/components/eslint-plugin-design-system/usage) 要求用時長與曲線 token,不寫死數字;Carbon 的 [motion](https://carbondesignsystem.com/elements/motion/overview/) 讓產品自己做動效,用它的時長與曲線。

閘:`../../../ds-canonical/hooks/check_consumer_app_invariants.sh` 的 C33。允許的時間從已安裝的 `motion.css` 現讀。看同一個檔裡寫死的時間,含這個檔有用到的常數與條件式。算出來的值、自訂的 CSS 變數、`el.animate()` 的參數不判。只匯出、這個檔沒用到的,旁邊有 `transition` 或 `animate` 類的 class 才判。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel-fab.spec.md`
- `agent-panel.spec.md`
- `data-table.spec.md`
- `dialog.spec.md`
- `file-upload.spec.md`
- `hover-card.spec.md`
- `scroll-area.spec.md`
- `sidebar.spec.md`
- `tree-view.spec.md`
