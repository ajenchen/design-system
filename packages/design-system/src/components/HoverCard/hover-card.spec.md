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

Hover 觸發的**可互動浮層**，基於 Radix HoverCard —— 純行為 primitive，只提供觸發邏輯、定位、動畫，不含視覺樣式。

**分類**：Internal primitive——不進 root barrel front-door;DS 內由 Avatar(`hoverCard`)/ OverflowIndicator / ProfileCard 場景組合消費。產品要做連結 / 文件預覽時從 subpath 取用,先包成自己的預覽卡再放進畫面(外殼用 `HOVER_CARD_SURFACE_CLASS`,範例「連結預覽卡」;`ds-canonical/rules/ui-development.md`「Internal primitive」,internal ≠ 禁用)(frontmatter `isInternal`:root barrel 排除,storybook `Design System/Internal/HoverCard`)。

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
| **內容可互動** | 是——限滑鼠（見「A11y 預設」） | 否（純文字） |
| 停留行為 | 滑鼠可移到浮層互動不消失 | 滑鼠可移到浮層而不消失（Radix grace area;WCAG 1.4.13 Hoverable 要求,見 F95），但內容**不可互動**——Tooltip 不放任何可點元素 |
| 視覺樣式 | 由 consumer 決定（亮色 card 或深色 tooltip 風格皆可） | 統一深色背景 |
| 典型用例 | ProfileCard、內容預覽、溢出清單 | icon 用途、shortcut、截斷文字補全 |

**怎麼選**：一句話純文字 → Tooltip；要放按鈕 / 連結、而且那些動作在別處也做得到（滑鼠增強）→ HoverCard；鍵盤一定要操作得到 → Popover。

**改成點開(Popover)時從哪裡點**:看觸發點的名字(人名、專案名)有沒有連結。沒有 → 點名字打開;有 → 名字留給連結,旁邊放一顆「更多」鈕打開【AI 推導】。

**本節是 HoverCard vs Tooltip 的 SSOT**，Tooltip spec 指回本節。

## 純行為 primitive

HoverCardContent 只提供行為與定位：
- 疊放 `z-50`（與 Popover 同一列、在 Toast 之下 —— HoverCard 不是 Tooltip,不跟 Tooltip 升到 Toast 之上。全 DS 層級表 → `../../tokens/elevation/elevation.spec.md`「疊放順序」）
- 進出場動畫（fade + zoom + slide，方向感知）與開合延遲(停 0.7 秒開、離開 0.2 秒收;`../../tokens/motion/motion.spec.md` rich 檔)
- 定位：與 trigger 的間距(`sideOffset`)、離視窗邊的距離、放不下改擺、觸發點失去版面時藏起來、高度上限(見「邊界案例 / 空值」)
- 卡片裡沒寫 `size` 的控件與按鈕 = sm(`../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「沒寫 size 時由區域給」)

**不提供** `bg`、`border`、`shadow`、`padding`、`rounded`——consumer 根據場景自行決定。兩種常見外殼各有**一份常數**(`hover-card.tsx`),所有使用方消費它、不另抄:

| Consumer | 視覺風格 | 外殼常數(唯一住所) |
|---|---|---|
| ProfileCard(Avatar `hoverCard` 內建)/ 連結、儲存庫等內容預覽 | 亮色 card(`bg-surface-raised` + `text-foreground` + `border` + `rounded-lg` + `elevation-200`;跟隨頁面主題,不含內距) | `HOVER_CARD_SURFACE_CLASS` |
| OverflowIndicator 溢出清單 | 深色 tooltip 風格(`bg-tooltip` + `text-foreground` + `rounded-lg`,**與 `data-theme="dark"` 寫在同一個元素**) | `HOVER_CARD_TOOLTIP_SURFACE_CLASS` |

**實作 —— 深色殼帶字色**:CSS 的 `color` 繼承的是外層**已解析**的值,`data-theme="dark"` 只換變數、不換 color —— 只寫 data-theme 的深色殼在淺色頁上是黑字配深底(低於 4.5:1,`../../tokens/color/color.spec.md`「對比門檻(全 DS 一條,各元件規格不抄)」)。同 `../Alert/alert.tsx` 檔頭「data-theme 必須搭配 text-foreground」與 M3;閘 `scripts/gates/browser/overlay-story-contract-invariant.mjs`(S1 換主題的元素都宣告字色、R1 深色清單在淺 / 深兩種頁面的實測對比)。

## sideOffset

預設 `8px`，與系統其他浮層（Tooltip、Popover）統一。

## align

**HoverCard 走「輕量浮層」例外**(見 `../../tokens/elevation/elevation.spec.md`「擺放 › 適用範圍」)—— hover 觸發、預設展示為主、寬度隨內容自適應,Radix 預設 `center` 即可涵蓋絕大多數情境。`align` 由 consumer 視視覺需求自選(ProfileCard hover 常用 `start` 對齊 avatar 左邊緣),**不強制對齊 structured overlay 的 trigger-position canonical**。

## Avatar 整合

Avatar 元件的 `hoverCard` prop 接受 HoverCard content，自動將 Avatar 包在 HoverCardTrigger 內。人員類 Avatar 應統一使用此 pattern 提供 hover 資訊。

---

## 為何無 Inspector / ColorMatrix / SizeMatrix / StateBehavior

HoverCard 是**純行為 primitive**,刻意不擁有變體:

- **無 Inspector**:互動 prop 只有 `sideOffset`、placement(side / align)與只能往更矮調的 `maxHeight`,再多就侵入 consumer 的職責。
- **無 ColorMatrix / SizeMatrix**:顏色與寬高都由 consumer 決定(見「純行為 primitive」),無 size prop。
- **無 StateBehavior**:passive open / close(hover 觸發),無 hover / selected / active / disabled——這些屬於 consumer 元件。

對應 anatomy story:保留 `Overview` + 元件特有 `VisualVariants`(同一個 primitive 如何被 ProfileCard / OverflowIndicator 包出兩種外觀)。

---

## 禁止事項

- ❌ 把關鍵資訊放在 HoverCard — 直接顯示在畫面上(理由見「何時不用」〔UD-U1021-27〕)
- ❌ 動作只放在 HoverCard 裡 — 卡內按鈕鍵盤進不去;別處做不到的動作改用 Popover(點開),從哪裡點開見「與 Tooltip 的分界」
- ❌ HoverCard 內塞表單 / 多步流程 — hover 離開可能誤關閉,複雜互動照 `../Dialog/dialog.spec.md`「對話框、側板、浮層、引導:用哪一個」
- ❌ 自己手寫外殼(bg / border / shadow)— 只用「純行為 primitive」段的兩份常數,內距另加
- ❌ HoverCard delay 設 0(立即彈出)— 滑鼠掃過所有 trigger 都彈,視覺雜訊;delay tier SSOT 見 `tokens/motion/motion.spec.md`(rich 700ms open / close 200ms,Root 內建預設;consumer 可 per-instance override — 如 OverflowIndicator 傳 plain)
- ❌ 拿 HoverCard 當 Tooltip(純文字提示)— 用 Tooltip(統一深色背景 + ARIA `role="tooltip"`),HoverCard 是 interactive surface 角色不同

## 常見誤解

- 「HoverCard 內的按鈕鍵盤可達」——錯(見「A11y 預設」);需鍵盤可達的互動浮層用 Popover
- 「HoverCard = 大一點的 Tooltip」——錯。Tooltip 純文字不可互動;HoverCard 是 interactive surface(分界 SSOT 見上方)

## 邊界案例 / 空值

- **重複快速 hover**:open / close delay 自然 debounce——滑過不停留不開卡(open delay),短暫滑出再滑回不閃爍(close delay 緩衝)
- **點擊或按鍵之後,觸發點換到或露到滑鼠底下**:那一下之後才到滑鼠底下的(點人員欄進編輯換上來的頭像、選完一位清單收掉後露出來的下一列頭像、對話框打開時剛好在滑鼠底下的頭像),不算滑過,不開卡,手抖一下也一樣;滑鼠離開它再滑回來照開,從疊在頭像上的 × 移回來也照開。用滾輪或觸控板捲動,把觸發點帶到滑鼠底下照舊算滑過(用鍵盤捲的算按鍵,不開卡);觸控按住照開(下一條)。實作 `../../lib/radix-open-guard.ts` `appearedUnderPointer`。同樣只認滑鼠真的動過:Ariakit 的 hovercard(按下、放開、按鍵、捲動之後要再動才算;<https://github.com/ariakit/ariakit/blob/5d3fadf77ace2f26e01f639b211b2532f4aa2995/packages/ariakit-react-utils/src/hooks.ts#L595-L613>)、Headless UI 的選單與清單(比對前後座標;<https://github.com/tailwindlabs/headlessui/blob/eea57cf46fd6767ed1059012f7073b88eb159fba/packages/%40headlessui-react/src/hooks/use-tracked-pointer.ts#L13-L29>)、Radix Tooltip(聽 `pointermove`,`@radix-ui/react-tooltip` 1.5.1 dist/index.mjs:219-225)
- **觸控**:規則與出處住 `../Tooltip/tooltip.spec.md`「出現時機」的「觸控」(跟滑鼠同一條路、同一組延遲)。HoverCard 自己的部分:按住超過 open delay 才開,手指抬起 = 指標離開,照 close delay 收;點一下時觸發點拿到焦點的瀏覽器照「A11y 預設」的聚焦開卡;觸發點在欄位裡時(人員欄位的頭像),點一下就是點欄位:清單打開、焦點離開頭像,卡不出來(照程式讀的,沒在觸控上量過;`../PeoplePicker/people-picker.spec.md`「D. 多人 length≥2 trigger SSOT(avatar stack 視覺)」的「互動」列)
- **沒打開過**:連卡片的元件都不建(頭像每顆都帶名片,一頁可以有幾百顆);打開過一次之後元件留著,收起動畫才播得完。收著的時候頁面上沒有卡片,傳 `forceMount` 也一樣
- **Content 為空**:純行為 primitive 不驗證 content,傳空仍渲染空浮層;consumer(如 Avatar `hoverCard`)應在無資料時不掛 hoverCard prop
- **浮層超出 viewport**:開哪一側、打開後換不換邊照 `../../tokens/elevation/elevation.spec.md`「擺放」,離視窗邊 `collisionPadding` = 8(與其他浮層同一個常數,唯一住處同檔「視窗邊緣碰撞」);高度上限 = 觸發點那一側的可用高,`maxHeight`(數字 px 或字串)只能再往更矮調(公式與常數的唯一住處 `../../tokens/elevation/elevation.spec.md`「浮層高度上限」)+ flex chain 壓縮 scroll(M25)
- **Disabled / loading**:純行為 primitive 無此 state;fetch 中的內容(如 ProfileCard loading)由 consumer 自行渲 skeleton

---

## 相關

- `../Tooltip/tooltip.spec.md` — 純文字 hover 提示（HoverCard vs Tooltip 的分界 SSOT 在本 spec）
- `../ProfileCard/profile-card.spec.md` — 人員資訊卡（HoverCard 最常見 content）
- `../Avatar/avatar.spec.md` — 人員 Avatar 自動 hoverCard 整合
- `../Popover/popover.spec.md` — 點擊觸發、鍵盤可操作的替代
- 本檔修訂沿革(外殼常數收成前的手抄、深色殼漏字色的實測、2026-05-27 拿掉 focus trap)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/hover-card.md`

## A11y 預設

**ARIA / Pattern**:Radix `hover-card` 刻意**不**設 popup `role`、`aria-*` 或 trigger 關聯，定位為 sighted-mouse-user 增強；它不提供可由鍵盤操作的 popup 語意，並把 content 內可 Tab 的節點設 `tabindex="-1"`、移出循序 Tab order（鍵盤只能聚焦觸發點開卡、Esc 關卡，進不了卡片），但不代表已把渲染內容從 accessibility tree 隱藏。Radix 只提供:hover / focus 開、Esc 關 + `data-state`。Trigger 的可聚焦性需 consumer 自補:連結要有 `href`(沒有 `href` 的 `<a>` 不在 Tab 順序裡),不是連結或按鈕的才補 `tabIndex`(如 Avatar `hoverCard` 在 `avatar.tsx` 手動加 `tabIndex=0` + `aria-label`;**不掛 role/aria-haspopup**——2026-07-06 拆除,無 activation 行為的 role 宣告 = 對 AT 空承諾,對齊 Radix 官方零 role/aria 定位)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/hover-card#accessibility)。

**Keyboard 行為**:

- Tab — 進入 trigger
- Hover / focus — 開啟 card。focus 只認看得見的焦點(`:focus-visible`):滑鼠關掉對話框後由程式還回來的焦點、滑鼠點下去的焦點都不開卡;卡片已經開著時點觸發點,卡片留著(中間也不收;按右鍵、觸發點自己或包著它的欄位會打開選單、清單、對話框的照收,不讓兩個疊在一起【AI 推導 2026-12-28】);手指點一下拿到的焦點照開(同 `../Tooltip/tooltip.spec.md`「A11y 預設」「不帶鍵盤焦點框的焦點不顯示提示」)
- Esc — 關閉;收起之前排的「打開」不算數(滑進卡片、滑回 trigger 都會再排一次),0.7 秒內不自己再打開;正在淡出時滑進去也不算。移開再滑過、或鍵盤走開再回來,照樣打開【AI 推導:WCAG 1.4.13 要求滑過才出現的內容,不移開指標也收得起來(<https://www.w3.org/TR/WCAG22/#content-on-hover-or-focus>);0.7 秒後又打開等於收不起來】
- **打開之後才出現的東西也不是 Tab 停點**:量到放不下才補的捲動區、晚到的按鈕或連結,一出現就跟其他的一樣移出 Tab 順序(`hover-card.tsx` `useNoTabStops`)。Radix 只在卡片內容重畫時掃一次,不補的話同一張卡前後兩種結果:剛打開停得到、外面一重畫就停不到。同一份內容直接擺在頁上(不是滑過開的卡)時照各自的規格,放不下的捲動區仍是停點。【AI 判斷 2026-12-27:照本節第一句「進不了卡片」補齊,不是新的行為】

**Focus**:non-modal hover/focus surface — focus 開啟 surface,**不 trap**,focus 仍在 trigger,Esc 關閉。**用滑鼠按過卡片裡的按鈕,焦點會跟著進去**:卡片一收起(`Esc`、滑鼠移開)就還給 trigger,剛收起的卡片不因此再打開;從那顆按鈕開的對話框關掉後也還給 trigger(用鍵盤關的照上一節開卡)。trigger 停不住焦點(沒補 `tabIndex` 的字)→ 往外第一個停得住的(對話框裡 = 對話框本身),都沒有就不搬;其餘照 `ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」。trigger 自己不見了(名片裡按「移出」、別人刪掉那一列;卡片一起不見、正在收起,或從卡片開的對話框還開著;焦點在卡片裡或用鍵盤停在 trigger 上都算)→ 它原來位置的下一站,同那一節「開啟者停用了…、或不見了」那一列;虛擬列表把那一列捲走才拿掉的不搬【AI 推導】。Visible ring(`outline: 2px solid var(--ring)`,幾何 `ds-canonical/references/focus-canonical.md`「框怎麼畫」)。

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
