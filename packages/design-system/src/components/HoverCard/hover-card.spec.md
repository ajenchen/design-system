---
component: HoverCard
family: composite
variants: {}
sizes: {}
traits:
  - isOverlay
  - isInternal
benchmark:
  - Radix HoverCard primitive: github.com/radix-ui/primitives/tree/main/packages/react/hover-card
  - Ant Design Popover: github.com/ant-design/ant-design/tree/master/components/popover
---

# HoverCard 設計原則

## 定位

Hover 觸發的**可互動浮層**，基於 Radix HoverCard。

**實作基礎**：基於 Radix HoverCard——純行為 primitive，只提供觸發邏輯、定位、動畫，不含視覺樣式。

**分類**：Internal primitive——不進 root barrel front-door、不裸用;DS 內由 Avatar(`hoverCard`)/ OverflowIndicator / ProfileCard 場景組合消費;consumer 需要時可經 per-component subpath 包裝並自行確認後使用(`ds-canonical/rules/ui-development.md`「Root barrel front-door 排除」SSOT,internal ≠ 禁用)(frontmatter `isInternal`:root barrel 排除,storybook `Design System/Internal/HoverCard`)。

- **是**：hover 顯示可互動內容（按鈕、連結、可選取文字——**滑鼠互動**；鍵盤進不了卡片，見「A11y 預設」）的浮層容器，定位為滑鼠 / focus 使用者的補充閱讀 surface
- **不是**：Tooltip（純文字提示、**內容不可互動**；指標可短暫移到浮層屬 WCAG 1.4.13 hoverable grace，非「立即消失」）；也不是鍵盤可操作的互動浮層（那是 Popover）

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

---

## 何時用

- **人員資訊卡**：Avatar hover 顯示 ProfileCard（姓名、角色、聯絡按鈕）
- **溢出項目展開**：人員列表 `+N` hover 展示完整清單
- **內容預覽**：連結 / 文件 hover 顯示標題 / 縮圖 / 摘要預覽
- **不破壞當前畫面的補充資訊**：hover 可看細節，不 hover 也能使用主要介面

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 純文字提示（icon 用途、shortcut）| `Tooltip` | 見下「與 Tooltip 的分界」 |
| 點擊觸發（非 hover） | `Popover` | HoverCard 觸發是 hover，點擊用 Popover |
| 需要阻斷背景的流程 | `Dialog` | HoverCard 非阻斷、hover 離開自動消失 |
| 關鍵資訊（必須被看到）| 直接顯示在畫面上 | 要滑過停 0.7 秒才開、滑開就收,使用者不知道那裡藏著東西,關鍵資訊不可只靠 HoverCard〔UD-U1021-27〕 |

---

## 與 Tooltip 的分界

兩者都是 hover 觸發，判斷用**互動性**和**內容性質**：

| | HoverCard | Tooltip |
|---|---|---|
| 觸發 | hover | hover |
| **內容可互動** | 是——限滑鼠（Radix 設 content 內 tabbable node 為 `tabindex="-1"`，鍵盤不可達，見「A11y 預設」） | 否（純文字） |
| 停留行為 | 滑鼠可移到浮層互動不消失 | 滑鼠可移到浮層而不消失（Radix grace area;WCAG 1.4.13 Hoverable 要求,見 F95），但內容**不可互動**——Tooltip 不放任何可點元素，需要互動內容一律改用 HoverCard |
| 視覺樣式 | 由 consumer 決定（亮色 card 或深色 tooltip 風格皆可） | 統一深色背景 |
| 典型用例 | ProfileCard、內容預覽、溢出清單 | icon 用途、shortcut、截斷文字補全 |

**Fallback**：需要放按鈕 / 連結（滑鼠增強）→ HoverCard；鍵盤必須可操作的互動浮層 → Popover；一句話純文字 → Tooltip。

**本節是 HoverCard vs Tooltip 的 SSOT**，Tooltip spec 指回本節。

## 純行為 primitive

HoverCardContent 只提供：
- `z-50`（浮層層級;與 Popover 同一列、在 Toast 之下 —— HoverCard 不是 Tooltip,不跟 Tooltip 升到 Toast 之上。全 DS 層級表 → `../../tokens/elevation/elevation.spec.md`「疊放順序」）
- 進出場動畫（fade + zoom + slide，方向感知）
- `sideOffset`（與 trigger 的間距）

**不提供** `bg`、`border`、`shadow`、`padding`、`rounded`——consumer 根據場景自行決定。兩種常見外殼各有**一份常數**(`hover-card.tsx`),所有使用方消費它、不另抄:

| Consumer | 視覺風格 | 外殼常數(唯一住所) |
|---|---|---|
| ProfileCard(Avatar `hoverCard` 內建)/ 連結、儲存庫等內容預覽 | 亮色 card(`bg-surface-raised` + `text-foreground` + `border` + `rounded-lg` + `elevation-200`;跟隨頁面主題,不含內距) | `HOVER_CARD_SURFACE_CLASS` |
| OverflowIndicator 溢出清單 | 深色 tooltip 風格(`bg-tooltip` + `text-foreground` + `rounded-lg`,**與 `data-theme="dark"` 寫在同一個元素**) | `HOVER_CARD_TOOLTIP_SURFACE_CLASS` |

**實作 —— 深色殼帶字色**:CSS 的 `color` 繼承的是外層**已解析**的值,`data-theme="dark"` 只換變數、不換 color —— 只寫 data-theme 的深色殼在淺色頁上是黑字配深底(低於下方 A11y「WCAG AA ≥ 4.5:1」)。同 `../Alert/alert.tsx` 檔頭「data-theme 必須搭配 text-foreground」與 M3;閘 `scripts/gates/browser/overlay-story-contract-invariant.mjs`(S1 換主題的元素都宣告字色、R1 深色清單在淺 / 深兩種頁面的實測對比)。

## sideOffset

預設 `8px`，與系統其他浮層（Tooltip、Popover）統一。

## align

**HoverCard 走「輕量浮層」例外**(見 `../../tokens/elevation/elevation.spec.md`「擺放 › 適用範圍」)—— hover 觸發、預設展示為主、寬度隨內容自適應,Radix 預設 `center` 即可涵蓋絕大多數情境。`align` 由 consumer 視視覺需求自選(ProfileCard hover 常用 `start` 對齊 avatar 左邊緣),**不強制對齊 structured overlay 的 trigger-position canonical**。

## 用途

- **ProfileCard**：人員 Avatar hover 顯示詳細資訊
- **Overflow person list**：溢出的人員列表 hover 展開
- **Preview card**：內容預覽（文件、連結）

## Avatar 整合

Avatar 元件的 `hoverCard` prop 接受 HoverCard content，自動將 Avatar 包在 HoverCardTrigger 內。人員類 Avatar 應統一使用此 pattern 提供 hover 資訊。

---

## 為何無 Inspector / ColorMatrix / SizeMatrix / StateBehavior

HoverCard 是**純行為 primitive**(只提供 hover 觸發邏輯 + 定位 + 動畫,不含視覺樣式),設計上刻意不擁有變體:

- **無 Inspector**:HoverCard 的互動 prop 只有 `sideOffset`(預設 8px,統一浮層間距)與 placement(side / align)(另有只能往更矮調的 `maxHeight`,見「邊界案例 / 空值」),再多就侵入 consumer 的職責。元件特有 `VisualVariants` story 展示「同一個 HoverCard primitive 如何被 ProfileCard / OverflowIndicator 兩個 consumer 包出完全不同的視覺」才是 HoverCard 的設計精神——互動 Inspector 無法呈現此點。
- **無 ColorMatrix**:HoverCardContent **不提供** `bg` / `border` / `shadow` / `rounded`(見本 spec「純行為 primitive」段),consumer 決定視覺(ProfileCard 亮色 card / OverflowIndicator 深色 tooltip 風格)。色彩不屬 HoverCard 職責。
- **無 SizeMatrix**:無 size prop,尺寸由 content 決定,寬高繼承 consumer。
- **無 StateBehavior**:passive open / close(hover 觸發),無 hover / selected / active / disabled——這些屬於 consumer 元件(ProfileCard 的 section, OverflowIndicator 的 item)。

對應 anatomy story:保留 `Overview` + 元件特有 `VisualVariants`(展示 primitive + consumer 視覺解耦的 hero story)。

---

## 禁止事項

- ❌ 把關鍵資訊放在 HoverCard — 要滑過停 0.7 秒才開、滑鼠路過就收,卡內按鈕鍵盤也進不去(見 A11y 預設),關鍵資訊會被錯過〔UD-U1021-27〕;關鍵 info 直接顯示或 Popover(click 觸發)
- ❌ HoverCard 內塞表單 / 多步流程 — hover 離開可能誤關閉,複雜互動用 Dialog / Sheet
- ❌ HoverCard 自帶 bg / border / shadow / padding 套在 HoverCardContent 上 — HoverCard 是純行為 primitive,視覺由 consumer ProfileCard / OverflowIndicator 各自決定(見「純行為 primitive」段)
- ❌ HoverCard delay 設 0(立即彈出)— 滑鼠掃過所有 trigger 都彈,視覺雜訊;delay tier SSOT 見 `tokens/motion/motion.spec.md`(rich 700ms open / close 200ms;2026-06-11 起 HoverCard Root 內建預設,裸用即得 canonical,consumer 可 per-instance override — 如 OverflowIndicator 傳 plain)
- ❌ 拿 HoverCard 當 Tooltip(純文字提示)— 用 Tooltip(統一深色背景 + ARIA `role="tooltip"`),HoverCard 是 interactive surface 角色不同

## 常見誤解

- 「HoverCard 內的按鈕鍵盤可達」——錯。Radix 把 content 內 tabbable node 設 `tabindex="-1"`,鍵盤使用者進不了卡片(見 A11y 預設);需鍵盤可達的互動浮層用 Popover
- 「HoverCard = 大一點的 Tooltip」——錯。Tooltip 純文字不可互動;HoverCard 是 interactive surface(分界 SSOT 見上方)
- 「滑過一定看得到卡」——要滑過停 0.7 秒(`tokens/motion/motion.spec.md` rich)才開、滑開就收;關鍵資訊不可只放 HoverCard〔UD-U1021-27〕(見禁止事項)

## 邊界案例 / 空值

- **重複快速 hover**:open / close delay 自然 debounce——滑過不停留不開卡(open delay),短暫滑出再滑回不閃爍(close delay 緩衝)
- **觸控**(2026-12-04,BL-006;真機手感待 user 看預覽):手指進出觸發點與卡片走跟滑鼠同一條路、同一組延遲(`../../lib/touch-hover.ts`;user 2026-09-26 原話「反而可能會考慮是否全面讓手機也有hover事件，然後整個行為都跟desktop web一樣，沒有任何客製。」,11-28 列待辦通盤解決)—— 按住超過 open delay 才開,手指抬起 = 指標離開,照 close delay 收;點一下時觸發點拿到焦點的瀏覽器照「A11y 預設」的聚焦開卡
- **Content 為空**:純行為 primitive 不驗證 content,傳空仍渲染空浮層;consumer(如 Avatar `hoverCard`)應在無資料時不掛 hoverCard prop
- **浮層超出 viewport**:Radix collision 自動 flip / shift,離視窗邊 `collisionPadding` = 8(與其他浮層同一個常數,唯一住處 `../../tokens/elevation/elevation.spec.md`「視窗邊緣碰撞」;2026-12-08 BL-352 前是 12,理由「補 Radix rounding、保證視覺 ≥ 8」實量不成立 —— 修前貼邊就是 12、沒有少,已改回 8);高度上限 = 觸發點那一側的可用高,`maxHeight`(數字 px 或字串,2026-11-24 起)只能再往更矮調(公式與常數的唯一住處 `../../tokens/elevation/elevation.spec.md`「浮層高度上限」)+ flex chain 壓縮 scroll(M25)
- **Disabled / loading**:純行為 primitive 無此 state;fetch 中的內容(如 ProfileCard loading)由 consumer 自行渲 skeleton

---

## 相關

- `../Tooltip/tooltip.spec.md` — 純文字 hover 提示（HoverCard vs Tooltip 的分界 SSOT 在本 spec）
- `../ProfileCard/profile-card.spec.md` — 人員資訊卡（HoverCard 最常見 content）
- `../Avatar/avatar.spec.md` — 人員 Avatar 自動 hoverCard 整合
- `../Popover/popover.spec.md` — 點擊觸發的浮層(align canonical SSOT,本 spec「align」段引用)
- 本檔修訂沿革(外殼常數收成前的手抄、深色殼漏字色的實測、2026-05-27 拿掉 focus trap)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段

## A11y 預設

**ARIA / Pattern**:Radix `hover-card` 刻意**不**設 popup `role`、`aria-*` 或 trigger 關聯，定位為 sighted-mouse-user 增強；它不提供可由鍵盤操作的 popup 語意，並把 content 內可 Tab 的節點移出循序 Tab order，但不代表已把渲染內容從 accessibility tree 隱藏。Radix 只提供:hover / focus 開、Esc 關 + `data-state`。Trigger 的可聚焦性需 consumer 自補(如 Avatar `hoverCard` 在 `avatar.tsx` 手動加 `tabIndex=0` + `aria-label`;**不掛 role/aria-haspopup**——2026-07-06 拆除,無 activation 行為的 role 宣告 = 對 AT 空承諾,對齊 Radix 官方零 role/aria 定位)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/hover-card#accessibility)。

**Keyboard 行為**:

- Tab — 進入 trigger
- Hover / focus — 開啟 card
- Esc — 關閉

**Focus**:non-modal hover/focus surface — focus 開啟 surface,**不 trap**,focus 仍在 trigger,Esc 關閉。Visible ring(`outline: 2px solid var(--ring)`,幾何 `ds-canonical/references/focus-canonical.md`「框怎麼畫」)。

**驗證**:Storybook a11y addon panel 應 0 critical violation;WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。**注意鍵盤限制**:Radix HoverCard 會把 content 內所有 tabbable node 強制設 `tabindex="-1"`,故卡片**內部**的按鈕 / 連結鍵盤 Tab 到不了 — 鍵盤使用者僅能 focus trigger 開卡 + Esc 關卡,無法進入卡片操作互動內容。關鍵互動勿放 HoverCard 內(見「禁止事項」),需鍵盤可達的互動浮層用 Popover(click 觸發)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `avatar.spec.md`
- `carousel.spec.md`
- `coachmark.spec.md`
- `elevation.spec.md`
- `motion.spec.md`
- `overflow-indicator.spec.md`
- `popover.spec.md`
- `profile-card.spec.md`
- `tooltip.spec.md`
