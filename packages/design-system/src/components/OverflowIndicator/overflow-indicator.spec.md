---
component: OverflowIndicator
family: self-contained
variants: {}
sizes: {}
traits:
  - isInternal
benchmark:
  - Radix HoverCard primitive: github.com/radix-ui/primitives/tree/main/packages/react/hover-card
---

# OverflowIndicator 設計原則

## 定位

OverflowIndicator 是 **`+N` 溢出指示器 + HoverCard 顯示隱藏內容**——當 row / container 中的項目無法全部顯示時,剩餘項目以 `+N` 形式提示,hover 展開完整清單。

**實作基礎**:自建 internal primitive——消費 HoverCard + tagVariants,無直接 external primitive base。

**Layout Family**:非上述 family — self-contained Tag-like primitive(自帶 `+N` 計數、單一 trigger pill + hover 展開 popover,無 prefix / content / suffix 的 slot 結構;視覺尺寸對齊 Tag family 但不屬 Family 1-4 的任何 row 結構)。

---

## 何時用 / 何時不用

**OverflowIndicator 是 internal primitive**——不進 root barrel front-door、不裸用；由需要處理「溢出 +N」的元件消費；consumer 需要時可經 per-component subpath 包裝並自行確認後使用（`ds-canonical/rules/ui-development.md`「Root barrel front-door 排除」SSOT，internal ≠ 禁用）。

| 場景 | 正確做法 |
|------|---------|
| Combobox 多選 tag 溢出 | `Combobox` 單行模式內部消費 OverflowIndicator |
| 人員選擇器 +N（多人時是頭像堆疊）| `PeoplePicker`（`PersonDisplay`）內部消費 OverflowIndicator |
| AI 面板的附件列 +N | `AgentPanel` 內部消費 |
| Tabs / 水平 chip 列溢出 | 走 `horizontal-overflow` pattern 的 `OverflowMenuTriggerButton`（DropdownMenu affordance），**非** OverflowIndicator（規劃中：未來若需 hover 展開可改消費 OverflowIndicator）|
| 直接在 JSX 用 `<OverflowIndicator>` | 僅當消費者是自訂 list / custom overflow pattern 時 |

---

## 為什麼用 HoverCard 而非 Tooltip

溢出內容**可能需要互動**——而非純文字提示：

- **人員 +N**：hover 清單中每個人可能需要 tag dismiss 或 hover 該人再看 ProfileCard（nested HoverCard）
- **Tag +N**：hover 清單中每個 tag 可能需要個別 dismiss
- **一般 +N**：穩定顯示、使用者可把滑鼠移到浮層上閱讀

Tooltip 純文字、不可互動(停留行為見 `../HoverCard/hover-card.spec.md`「與 Tooltip 的分界」)——不適合承載這些需求。

**注意**:浮層內互動(tag dismiss / nested ProfileCard)為**滑鼠增強**——Radix HoverCard content 鍵盤不可達(見「A11y 預設」鍵盤限制),鍵盤等效操作由主列可見項承擔,勿把唯一操作入口放在浮層內。

### trigger 不用 Tag 元件

Tag 內建 truncation Tooltip 會跟 OverflowIndicator 的 HoverCard 衝突。改用 `tagVariants` 直接套樣式，保持視覺一致但不含 Tag 的額外行為。

---

## 尺寸

| Size | Trigger 高度(circle 恆為正圓,寬與高都讀 `overflow-indicator.tsx` `OVERFLOW_INDICATOR_CIRCLE_PX`;tag 照同尺寸 Tag)| 文字（circle shape）| 文字（tag shape）|
|------|------------|------|------|
| sm | 20px | `text-[10px]`（10px）| `text-caption`（12px）|
| md | 24px | `text-caption`（12px）| `text-body`（14px）|
| lg | 24px | `text-caption`（12px）| `text-body`（14px）|

sm / md 跟 Tag 同階（20/24px），lg 對齊 md（尺寸需求一致，不需要再大）。

**字級依 shape 分流**：`circle` shape 走元件內建的 `triggerText` map（sm 10px / md·lg 12px）；`tag` shape 直接套 `tagVariants({ size })`（sm 12px / md·lg 14px，見 `tag.spec.md`），刻意對齊 Tag 視覺一致（見上方「trigger 不用 Tag 元件」段）。下方「sm 用 `text-[10px]`」的理由僅適用於 circle shape。

**sm 用 `text-[10px]` 的理由**：micro-indicator 特殊例外（10px,與 `--font-footnote-size` 同值但不消費其 utility——lh 1.3 vs 需要的緊湊行高）,與 Badge 共享「micro-indicator typography」tier——trigger 數字是次要輔助 indicator（非主訊息）,在 20px 小容器內 caption 12px 會擠。完整理由與 pattern-family 說明詳見 `badge.spec.md`「字體例外：`text-[10px]`」。若未來 OverflowIndicator / Badge 以外的元件也需要這個 10px micro-indicator 尺寸,先依 `badge.spec.md`「其他元件不得比照」歸同一 family 討論,確立第三個消費者才升 typography token,而非直接抄 arbitrary value。

---

## 底色與 circle 形狀在頭像堆疊裡

**底色 `--secondary`**(兩種形狀同一顆,與 Tag 預設灰相同;2026-09-26 起 `circle` 由 `--muted` 改來,紀錄見待辦總帳 L3):`+N` 不能點,但可以 Tab 聚焦、滑過或聚焦會開名單卡 —— 是可互動元素;`--muted` 不可當可互動元素的靜止底(`../../tokens/color/color.spec.md`「能不能當可互動元素的靜止底」條 + 「Static Subtle Background」表 `bg-muted` 列「靜態非互動」)。

**circle 形狀 = 頭像堆疊的尾端**(畫法 SSOT = `../Avatar/avatar.spec.md`「頭像堆疊(疊在一起時)」):

- 底色畫在觸發點**內層的圓**上,不畫在觸發點本身。接在頭像後面時這個圓被左邊那顆蓋住的地方 + 2px 縫會挖空;遮罩若掛在觸發點上,會把全域 `:focus-visible` 外描邊整圈裁掉。
- 挖不挖由結構決定:所在那一項前面有看得見的堆疊項目(`stacked` 頭像)才挖。Combobox 等消費者不必多傳 prop;單獨出現的 circle `+N` 不挖。
- 堆疊契約是同尺寸:circle 的 `sm` / `md` / `lg`(20 / 24 / 24px)要配同直徑的頭像。

---

## 邊界案例

- **count ≤ 0**:元件自行不渲染(return `null`)——「無溢出」時 consumer 不需條件渲染
- **量尺 `OverflowIndicatorMeasure`**(2026-10-13,@internal):與觸發點同一套外觀(同一支 class,寬度逐像素相同)、不能互動(不可聚焦、沒有浮出清單、讀屏略過、不帶 `data-overflow-indicator`)。給「先量『+N』多寬再決定收幾個」的呼叫端在沒有溢出時留在 DOM 裡量:單行 Tag 列 `./overflow-tag-list.tsx`(Combobox 多選、AgentPanel 附件列)沒有東西要收時渲染它、數字是全部收起時的 N,由呼叫端藏起來(絕對定位、看不見)。數字放在**一個**帶 `data-overflow-count` 的文字節點裡(指示器與量尺同一支 `OverflowCount`):呼叫端要知道別的數字多寬時,暫時改這個節點的字、量、改回來 —— 數字的字寬不一樣,不能拿一個數字的寬代表另一個。修前沒溢出時「+N」不渲染,第一次決定只能猜它多寬(猜 60px、實際 33–35px;`../Combobox/combobox.spec.md`「單行溢出」)
- **Loading**:OverflowIndicator 是同步 count + children primitive，API 無 loading prop；隱藏項目的資料生命週期由擁有資料的 host row / picker own。
- **名單比可用高還長**:卡片停在可用高(`hover-card.spec.md`「邊界案例 / 空值」),名單在卡片裡捲;放得下時不捲、外觀不變。鍵盤見「A11y 預設」Focus。
- **大數值**:`circle` 恆為正圓(寬 = 高 = 頭像直徑),收起 1–9 個寫「+N」,10 個以上一律「9+」;讀屏照實念「+12」,名單照樣列出每一個。`tag` 不是圓的,`+N` 照實寫、隨位數加寬
  - **來源**:user 2026-12-23(逐字)「但現在我才知道原來他是客製化的溢出 tag 那就應該維持正圓啊\n且頂多就是到9+，不會再多了，這個我們不是有定義嗎？」。2026-06-11 起寫的「原樣顯示」是 AI 自己補的,沒有 user 原話;user 2026-10-30 定的「數字最多 9+」當時只寫進表頭的排序順位(`../DataTable/data-table.spec.md`「Multi-sort header」)。只套 `circle`:user 說的是頭像後面這顆,標籤列不受圓的寬度限制【AI 推導】
- **前面一定有東西**:`+N` 是「這一排放不下的還有幾個」,前面至少有一個頭像或標籤;範例與給 user 看的圖不單獨擺一顆(user 2026-12-23「因為你在沒有溢出的時候就用他，你確定這樣做是合理嗎？？？」)。例外只有欄位窄到連一顆頭像都放不下時,由元件自己只畫 `+N`
- **極窄容器 / 貼 viewport 邊**:浮層定位與翻邊由 HoverCard(Radix collision)處理,見 `hover-card.spec.md`
- **已展開時項目變動**:children 變動觸發浮層寬度重新量測(shrink-wrap re-measure)
- **卡裡的項目帶自己的 Tooltip**(2026-11-24):可以,預設內容就是這樣 —— `./overflow-tag-list.tsx` 沒給 `renderHiddenTag` 時卡裡放 `<Tag>`,Tag 永遠包著自己的 Tooltip、名字被截斷才打開(`../Tag/tag.tsx`);2026-11-24 本機實測:卡裡的 Tag 名字截斷後滑過,Tooltip 疊在卡上、卡不關,沒截斷時不出現。跟卡裡其他互動一樣是滑鼠增強(上方「為什麼用 HoverCard 而非 Tooltip」的「注意」段)。浮層裡再開浮層的通則(少用、不寫死層數、內容多改用 `Dialog` / `Sheet`)住 `../Popover/popover.spec.md`「禁止事項」,本檔不重述。世界級對照:Carbon「Tooltips can be used on interactive elements within a popover, but consider their placement carefully.」(<https://carbondesignsystem.com/components/popover/usage/>);Floating UI 把「dialog 裡的 tooltip」當成預設情境,按 Esc 關 tooltip 時「you likely don’t want the dialog to dismiss as well until a second key press, which is the default behavior」(<https://floating-ui.com/docs/useDismiss>)。
  - **來源**:2026-11-24 撤下舊「禁止事項」那條「在 HoverCard 內再嵌 Tooltip」禁令(AI 補寫、無 user 原話也無出處,且方向弄反)的經過逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。與 user 2026-11-24 選的「建議少用，不寫死層數 (Recommended)」同方向【AI 推導 2026-11-24:把這個決定套到「Tooltip 疊在 HoverCard 上」是 AI 的判定,user 沒有逐字講過這一種】。

---

## 禁止事項

- ❌ 用 Tooltip 取代 HoverCard——溢出內容可能需要互動
- ❌ trigger 用 Tag 元件——Tag 內建 Tooltip 會跟 HoverCard 衝突
- ❌ 省略 `+N` 指示器（直接截斷隱藏）——使用者無法知道「還有多少被隱藏」

---

## 為何無 ColorMatrix / StateBehavior

OverflowIndicator 是**承載 count + HoverCard 的 trigger primitive**,無獨立色彩與互動狀態變體:

- **無 ColorMatrix**:trigger 只有 neutral 一種色彩(`circle` 與 `tag` 同一顆 `--secondary`:`circle` 畫在內層的圓上、`tag` 走 `tagVariants` 的 neutral,見上方「底色」段),無 variant 色彩選項——OverflowIndicator 是結構 primitive,色彩屬於 consumer 決策(若需要色相,trigger 的外框 / 內容由 consumer 包)。
- **無 StateBehavior**:trigger 為 HoverCard 觸發點(keyboard-focusable,有 focus-visible ring),hover / focus 只觸發 HoverCard 開啟,本身無 hover / active / disabled / selected 變化——互動狀態屬於 HoverCard trigger 行為(見 `hover-card.spec.md`),不屬 OverflowIndicator 層級。

對應 anatomy story:保留 `Overview` / `Inspector` / `SizeMatrix`,額外追加元件特有的 `ShapeMatrix`(取代 ColorMatrix 展示 circle vs tag 兩種形狀變體)。

---

## ref / props 轉發說明

OverflowIndicator 是 **composite**(HoverCard trigger + tag-styled `+N` span + HoverCard content + rendered children list),API 為 `count`(數字)+ `children`(已 render 好的隱藏內容)+ `shape` / `size`。**套 `forwardRef` / `...props` spread**——目標皆為 **`+N` trigger pill span**(circle 或 tag 分支皆 `ref={ref}` + `{...props}`,並標 `data-overflow-indicator`):

- **identity root = trigger pill span**:ref 指向 hover 前即顯示的 `+N` 計數 pill(非 portal 內的 HoverCard content);consumer 取得 ref 可量測 / 定位 trigger
- **`...props` spread 到 trigger pill**:`Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'>` 的 DOM attribute(如 `aria-*` / `data-*` / event handler)落在 trigger span 上
- **HoverCard content 不暴露 ref**:浮層內容在 portal(DOM 離散),由底層 HoverCard 管理,不透過 OverflowIndicator 控制
- **內容層 prop 兩支:`onContentMouseDown`**(2026-09-30):按在浮出清單上的 mousedown。消費者用它把「按在自己的零件上焦點不動」的判準延伸到這張卡 —— 卡在另一個 portal,消費者容器上的 mousedown 判準以 DOM 包含判斷、看不到它。兩個使用者、同一支判準(`../../lib/pointer-press.ts` `keepFocusOnPointerPress`):Combobox 搜尋框握著焦點時,按卡裡的 Tag × 焦點不離開搜尋框(規則 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段);AgentPanel 輸入盒 textarea 握著焦點時,按附件 +N 卡裡的 × 焦點與打到一半的字都留在輸入盒(2026-10-01,待辦總帳 OE30;`../AgentPanel/agent-panel.spec.md`「AgentPromptInput」)。卡裡的名片(Avatar hoverCard,另一個 portal、另一個控件)不受影響。按在卡上的 **click** 照 React 元件樹冒泡回 +N 所在的容器;Combobox 觸發欄位的開關只認 target 在觸發欄位 DOM 裡的 click、不理它(`../SelectMenu/select-menu.spec.md`「觸發欄位的開關」),本元件不另寫(2026-10-01)
- **`contentId`**(2026-10-07):浮出清單的 id。消費者用它把這張卡算成**同一個欄位**的零件(卡在另一個 portal、不是觸發點的 DOM 子孫):唯一使用者 Combobox 的欄位 blur 判準(`../../lib/composite-field-focus.ts` `useCompositeFieldBlur` 的 `extra`,經 SelectMenu `fieldParts`)—— 按卡裡的 Tag × 時焦點搬進卡,不算離開欄位,接 `useFormValidation` 的驗證不會在這一下跑(`../Combobox/combobox.spec.md`「表單整合」)

若 consumer 需要程式化控制 HoverCard content(custom Portal / content ref),應改用 HoverCard + Tag 自組。`displayName = 'OverflowIndicator'` 保留。

---

## 相關

- `../HoverCard/hover-card.spec.md` — 浮層容器（OverflowIndicator 消費）
- `../Tag/tag.spec.md` — trigger 的 `tagVariants` 樣式來源
- `../Combobox/combobox.spec.md` — 主要消費者（多選溢出）
- `../../patterns/horizontal-overflow/horizontal-overflow.spec.md` — 水平溢出 pattern（其 menu 模式 trigger 為 `OverflowMenuTriggerButton`，DropdownMenu affordance；與 OverflowIndicator 目前無直接消費關係，兩者語義不同：前者 click 開選單、後者 hover 展開）
- `../Avatar/avatar.spec.md` — 頭像堆疊的「+N」(在 `PeoplePicker` 裡)

## A11y 預設

**ARIA / Pattern**:對齊 [W3C ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/patterns/) 對應 pattern。

**互動行為**:trigger 為 `+N` 計數 span,**keyboard-focusable**(`tabIndex=0`;**不掛 `role="button"` / `aria-haspopup`**——2026-07-14 對齊 Avatar hoverCard canonical 2026-07-06 拆除:trigger 無 activation 行為,宣告 button/haspopup 卻按 Enter 無反應 = 對 AT 空承諾),HoverCard 在 hover 或 trigger 取得 focus 時自動展開——無「按 Enter 開選單」的鍵盤指令,也沒有 click 切換。(2026-06-01 #13:原設計純 passive 不可聚焦 → 鍵盤使用者無法開啟 HoverCard 看溢出內容,違 WCAG 2.1.1;改 focusable)。**鍵盤限制**:HoverCard 內容(tag dismiss / nested ProfileCard)僅滑鼠可互動——Radix 把 content 內 tabbable node 設 `tabindex="-1"`(hover-card.spec.md「A11y 預設」),鍵盤等效操作由主列可見項承擔。

**Focus**:trigger 是 tab stop(keyboard 可達 + focus-visible ring,讓鍵盤使用者也能 focus 開啟 HoverCard 看溢出內容);HoverCard 內展開的內容**不接受鍵盤 focus**——Radix 強制 content 內 tabbable node 為 `tabindex="-1"`(見上方「互動行為」鍵盤限制 + `hover-card.spec.md`「A11y 預設」);名單要捲時焦點仍留在 trigger,由 trigger 接 `↑` `↓` / `PageUp` `PageDown` / `Home` `End` 捲名單(`../ScrollArea/scroll-area.spec.md`「鍵盤捲動」列的鍵),捲動區不當 Tab 停點,鍵盤等效操作由主列可見項承擔;需鍵盤可操作的互動浮層改用 Popover(click 觸發)。

**驗證**:Storybook a11y addon panel 應 0 critical violation;HoverCard 內容透過 hover 或 focus 自動顯示(非鍵盤指令觸發)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。
