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

OverflowIndicator 是 **`+N` 溢出指示器 + HoverCard 顯示隱藏內容**:一排已經選好的值、名單、附件放不下時,剩下的寫成 `+N`,滑過或聚焦列出其餘。放不下時該用 `+N`、橫向捲動、換行還是收進「…」 → `../../patterns/horizontal-overflow/horizontal-overflow.spec.md`「一排東西放不下時怎麼辦」。

**實作基礎**:自建 internal primitive——消費 HoverCard + tagVariants,無直接 external primitive base。

**Layout Family**:非上述 family — self-contained Tag-like primitive(自帶 `+N` 計數、單一 trigger pill + hover 展開 popover,無 prefix / content / suffix 的 slot 結構;視覺尺寸對齊 Tag family 但不屬 Family 1-4 的任何 row 結構)。

搬走的經過原文 → `governance/archive/2026-12-23-spec-moved/overflow-indicator.md`。

---

## 何時用 / 何時不用

**OverflowIndicator 是 internal primitive**——不進 root barrel front-door；由需要「+N」的元件消費，產品自己做清單時從 subpath 取用、包在自己的清單元件裡（`ds-canonical/rules/ui-development.md`「Internal primitive」，internal ≠ 禁用）。

| 場景 | 正確做法 |
|------|---------|
| Combobox 多選 tag 溢出 | `Combobox` 單行模式內部消費 OverflowIndicator |
| 人員選擇器 +N（多人時是頭像堆疊）| `PeoplePicker`（`PersonDisplay`）內部消費 OverflowIndicator |
| AI 面板的附件列 +N | `AgentPanel` 內部消費 |
| Tabs / 水平 chip 列溢出 | 橫向捲動,不用 OverflowIndicator(判準與理由見上方連結) |
| 產品自訂的清單 / 溢出做法 | 從 subpath 取用 `<OverflowIndicator>`，包在自己的清單元件裡 |

---

## 為什麼用 HoverCard 而非 Tooltip

溢出內容**可能需要互動**:名單裡的 Tag 可以個別移除、滑到某個人再看他的 ProfileCard、把滑鼠移到浮層上慢慢讀。Tooltip 純文字、不可互動(停留行為見 `../HoverCard/hover-card.spec.md`「與 Tooltip 的分界」)。

**注意**:浮層內的互動只是**滑鼠增強**,鍵盤進不去(見「A11y 預設」),不要把唯一的操作入口放在浮層裡。名單裡的操作也要讓鍵盤做得到 → 那顆「+N」換成真的按鈕、點開 `Popover`:原生 `<button>`、`aria-haspopup="dialog"`、`aria-expanded`、讀屏名稱說出還有幾個(先例 = 月曆格的「+N」,`../Calendar/calendar.spec.md`「每格筆數與「+N」」);長相照舊(頭像列仍是正圓、最多寫「9+」),不換成月曆格那種文字按鈕【AI 推導】。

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

**字級依 shape 分流**：`circle` 走元件內建的 `triggerText` map；`tag` 直接套 `tagVariants({ size })`,刻意跟 Tag 一致（見上方「trigger 不用 Tag 元件」段）。

**sm 用 `text-[10px]` 的理由**（只有 circle）：20px 小圓裡 caption 12px 會擠,而這個數字是次要指示、不是主訊息;與 Badge 共享「micro-indicator typography」tier（10px 與 `--font-footnote-size` 同值,但那是法律文字與來源標注的字級,所以不消費它的 utility；行高跟著外層）。完整理由住 `badge.spec.md`「字體例外：`text-[10px]`」;第三個元件想用 10px 先照該檔「其他元件不得比照」討論,不要直接抄。

---

## 底色與 circle 形狀在頭像堆疊裡

**底色 `--secondary`**(兩種形狀同一顆,與 Tag 預設灰相同):`+N` 不能點,但可以 Tab 聚焦、滑過或聚焦會開名單卡 —— 是可互動元素,不能用 `--muted` 當靜止底(`../../tokens/color/color.spec.md`「能不能當可互動元素的靜止底」條 + 「Static Subtle Background」表 `bg-muted` 列)。

**circle 形狀 = 頭像堆疊的尾端**(畫法 SSOT = `../Avatar/avatar.spec.md`「頭像堆疊(疊在一起時)」):

- 底色與字是兩個同大的層(`overflow-indicator.tsx` `CircleFace`),都不是接焦點的觸發點:**底讓左邊那顆頭像的縫與它的移除 ×,字只讓移除 ×**。規則與理由只住 `../Avatar/avatar.spec.md`「頭像堆疊」表「哪一層讓」與「前一項的移除 ×」兩列。
- 挖不挖由結構決定:所在那一項前面有看得見的堆疊項目(`stacked` 頭像)才挖。Combobox 等消費者不必多傳 prop;單獨出現的 circle `+N` 不挖。
  - 出處:四家的「+N」自己都是完整的圓,讓位只由外面那一組給。[MUI `AvatarGroup.js`](https://unpkg.com/@mui/material@9.6.0/AvatarGroup/AvatarGroup.js)「+N」就是一顆 Avatar、白邊寫在群組上;[Ant Design `AvatarGroup.js`](https://unpkg.com/antd@6.7.5/es/avatar/AvatarGroup.js) 同樣放一顆 Avatar;[Atlassian `more-indicator.js`](https://unpkg.com/@atlaskit/avatar-group@14.4.20/dist/es2019/components/more-indicator.js) 圓角 50%、外面一圈陰影,不挖;[GitHub Primer `AvatarStack.module.css`](https://github.com/primer/react/blob/%40primer/react%4038.40.0/packages/react/src/AvatarStack/AvatarStack.module.css#L168-L194) 只挖那一組裡第 2 顆起。
- 堆疊契約是同尺寸:circle 的 `sm` / `md` / `lg`(20 / 24 / 24px)要配同直徑的頭像。

---

## 邊界案例

- **count ≤ 0**:元件自行不渲染(return `null`)——「無溢出」時 consumer 不需條件渲染
- **量尺 `OverflowIndicatorMeasure`**(2026-10-13,@internal):給「先量『+N』多寬、再決定收幾個」的呼叫端(單行 Tag 列 `./overflow-tag-list.tsx`)在沒有溢出時留在 DOM 裡量。外觀與觸發點同一支 class、寬度逐像素相同;看不見、不能互動、讀屏略過。數字的字寬不一樣,不能拿一個數字的寬代表另一個:要量別的數字就暫時改 `data-overflow-count` 那個文字節點、量、改回來。量法 → `../Combobox/combobox.spec.md`「單行溢出」
- **Loading**:沒有 loading prop;隱藏項目的資料由擁有它的那一排 / picker 管。
- **名單比可用高還長**:卡片停在可用高(`hover-card.spec.md`「邊界案例 / 空值」),名單在卡片裡捲;放得下時不捲、外觀不變。鍵盤見「A11y 預設」Focus。
- **大數值**:`circle` 恆為正圓(寬 = 高 = 頭像直徑),收起 1–9 個寫「+N」,10 個以上一律「9+」;讀屏照實念「+12」,名單照樣列出每一個。`tag` 不是圓的,`+N` 照實寫、隨位數加寬
  - **來源**:user 2026-12-23(逐字)「但現在我才知道原來他是客製化的溢出 tag 那就應該維持正圓啊\n且頂多就是到9+，不會再多了，這個我們不是有定義嗎？」。2026-06-11 起寫的「原樣顯示」是 AI 自己補的,沒有 user 原話;user 2026-10-30 定的「數字最多 9+」當時只寫進表頭的排序順位(`../DataTable/data-table.spec.md`「Multi-sort header」)。只套 `circle`:user 說的是頭像後面這顆,標籤列不受圓的寬度限制【AI 推導】
- **前面一定有東西**:`+N` 是「這一排放不下的還有幾個」,前面至少有一個頭像或標籤;範例與給 user 看的圖不單獨擺一顆(user 2026-12-23「因為你在沒有溢出的時候就用他，你確定這樣做是合理嗎？？？」)。例外只有真的放不下時,由元件自己只畫 `+N`:欄位窄到連一顆頭像都放不下,或欄位內搜尋要讓位給打的字(`../Combobox/combobox.spec.md`「欄位內搜尋框的寬度」)
- **極窄容器 / 貼 viewport 邊**:浮層定位與翻邊由 HoverCard(Radix collision)處理,見 `hover-card.spec.md`
- **已展開時項目變動**:children 變動觸發浮層寬度重新量測(shrink-wrap re-measure)
- **卡裡的項目帶自己的 Tooltip**(2026-11-24):可以,預設內容就是這樣 —— 卡裡的 `<Tag>` 名字被截斷時,滑過會在卡上再疊一個 Tooltip、卡不關;沒截斷就不出現。這也是滑鼠增強。浮層裡再開浮層的通則住 `../Popover/popover.spec.md`「禁止事項」;依據 user 2026-11-24 選的「建議少用，不寫死層數 (Recommended)」,套到這一種是【AI 推導】。

---

## 禁止事項

- ❌ 用 Tooltip 取代 HoverCard、trigger 用 Tag 元件——理由見「為什麼用 HoverCard 而非 Tooltip」
- ❌ 省略 `+N` 指示器（直接截斷隱藏）——使用者無法知道「還有多少被隱藏」

---

## 為何無 ColorMatrix / StateBehavior

- **無 ColorMatrix**:trigger 只有一種底色(見「底色與 circle 形狀在頭像堆疊裡」);要色相由消費者在外面包。
- **無 StateBehavior**:滑過 / 聚焦只觸發 HoverCard 開啟(見 `hover-card.spec.md`),本身沒有 hover / active / disabled / selected 變化。

規格頁留 `Overview`、`Inspector`、`SizeMatrix`、`Accessibility`;形狀(circle / tag)的對照是 `SizeMatrix` 的其中一段,取代 ColorMatrix。

---

## ref / props 轉發說明

API = `count`(數字)+ `children`(已 render 好的隱藏內容)+ `shape` / `size`。`forwardRef` 與 `...props` 都落在 **`+N` trigger pill span**(circle / tag 相同,標 `data-overflow-indicator`),不是浮層:消費者拿 ref 量測或定位的是觸發點。`displayName = 'OverflowIndicator'`。

浮出的清單在另一個 portal,DOM 上不在消費者裡面;消費者要認得它,用這兩支(不暴露 content ref):

- **`onContentMouseDown`**(2026-09-30):按在浮出清單上的 mousedown。用途 = 欄位握著焦點時,按卡裡的 × 焦點不離開欄位(判準 `../../lib/pointer-press.ts` `keepFocusOnPointerPress`;使用者 Combobox 搜尋框、AgentPanel 輸入盒)。卡裡再開的名片不受影響。
- **`contentId`**(2026-10-07):浮出清單的 id。用途 = 把這張卡算成**同一個欄位**的零件,按卡裡的 × 不算離開欄位、不觸發驗證(`../../lib/composite-field-focus.ts` `useCompositeFieldBlur` 的 `extra`;使用者 Combobox,`../Combobox/combobox.spec.md`「表單整合」)。

按在卡上的 **click** 照 React 元件樹冒泡回 +N 所在的容器,由消費者自己排除(`../SelectMenu/select-menu.spec.md`「觸發欄位的開關」)。要程式化控制浮層本身,改用 HoverCard + Tag 自組。

---

## 相關

- `../HoverCard/hover-card.spec.md` — 浮層容器（OverflowIndicator 消費）
- `../Tag/tag.spec.md` — trigger 的 `tagVariants` 樣式來源
- `../Combobox/combobox.spec.md` — 主要消費者（多選溢出）
- `../../patterns/horizontal-overflow/horizontal-overflow.spec.md` — 一排東西放不下時選哪一種做法(主人)
- `../Avatar/avatar.spec.md` — 頭像堆疊的「+N」(在 `PeoplePicker` 裡)

## A11y 預設

**互動行為**:trigger 是 `+N` 計數 span,**可用鍵盤聚焦**(`tabIndex=0`),滑過或聚焦時 HoverCard 自動展開 —— 沒有「按 Enter 開選單」的鍵盤指令,也沒有 click 切換,所以**不掛 `role="button"` / `aria-haspopup`**(宣告了按鈕、按 Enter 卻沒反應 = 對讀屏空承諾)。不可聚焦的話鍵盤使用者看不到被收起的內容(WCAG 2.1.1)。**鍵盤限制**:卡裡的東西(Tag 的移除、ProfileCard)只有滑鼠碰得到 —— Radix 把 content 內 tabbable node 設 `tabindex="-1"`(`hover-card.spec.md`「A11y 預設」),鍵盤等效操作由主列可見項承擔。

**Focus**:trigger 是 tab stop(keyboard 可達 + focus-visible ring,讓鍵盤使用者也能 focus 開啟 HoverCard 看溢出內容);HoverCard 內展開的內容**不接受鍵盤 focus**——Radix 強制 content 內 tabbable node 為 `tabindex="-1"`(見上方「互動行為」鍵盤限制 + `hover-card.spec.md`「A11y 預設」);名單要捲時焦點仍留在 trigger,由 trigger 接 `↑` `↓` / `PageUp` `PageDown` / `Home` `End` 捲名單(`../ScrollArea/scroll-area.spec.md`「鍵盤捲動」列的鍵),捲動區不當 Tab 停點,鍵盤等效操作由主列可見項承擔;需鍵盤可操作的互動浮層改用 Popover(click 觸發)。

**驗證**:HoverCard 內容透過 hover 或 focus 自動顯示(非鍵盤指令觸發)。
