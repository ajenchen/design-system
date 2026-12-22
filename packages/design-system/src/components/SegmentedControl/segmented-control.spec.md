---
component: SegmentedControl
family: 3
variants: {}
sizes:
  xs:
    px: 24
    when: "row-embedded inline action(DataTable row inline action / Toolbar 內的純圖示切換);text-caption"
    world-class: ["Ant Segmented size=small(24)"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/segmented/style/index.ts#L91-L94)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/theme/themes/shared/genControlHeight.ts#L7)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/theme/themes/seed.ts#L69)、[來源](https://unpkg.com/@atlaskit/toggle@17.3.5/dist/types/types.d.ts))
  sm:
    px: 28
    when: "form field-height 28 / compact chrome bar(Filter bar / dense Toolbar)"
    world-class: ["Ant Segmented size=small", "Material ToggleButtonGroup size=small"]
  md:
    px: 32
    when: "預設 — 跟 Button / Input / 所有 field-height 系列一致;通用 form 內 toggle"
    world-class: ["Ant Segmented default", "Material ToggleButtonGroup default", "Carbon ContentSwitcher default"]
  lg:
    px: 36
    when: "prominent 切換(landing 主視覺切 chart 維度、marketing form);text-body-lg;不以觸控當理由(hit-area-canonical「本 DS 不採納觸控尺寸建議」)"
    world-class: ["Ant Segmented size=large", "Material ToggleButtonGroup size=large"]
traits:
  - hasSizes
  - hasInteractiveStates
benchmark:
  - Radix ToggleGroup primitive: github.com/radix-ui/primitives/tree/main/packages/react/toggle-group
  - Ant Design Segmented: github.com/ant-design/ant-design/tree/master/components/segmented
  - MUI ToggleButtonGroup: github.com/mui/material-ui/tree/master/packages/mui-material/src/ToggleButtonGroup
  - Carbon ContentSwitcher: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/ContentSwitcher
---

# SegmentedControl 設計原則

## 定位

SegmentedControl 是**互斥多選一的 compact control**——從 2–5 個選項裡挑恰好一個，視覺上是一排連體的分段按鈕。基於 Radix ToggleGroup（`type="single"`），橋接設計系統 token。

**SegmentedControl 的選值可以驅動下方內容變化**——這是正當用法，不要誤以為它只能當表單輸入（「切 value 不能切 view」是錯的二分法）。

**Layout Family**：每個 SegmentedControlItem 是 `components/Button/button.spec.md`「Pill Layout」所擁有的 **Family 3（Pill Layout）action trigger sub-profile** 消費者——內部結構 `[startIcon?] [<span px-1>label</span>] [suffix]` 繼承 Button canonical。SegmentedControl 外層容器的「分段連體」（`-ml-px` border 重疊、首尾 `rounded-l-md/rounded-r-md`）是本元件特有視覺規格，非 Family 3 共用。

---

## 何時用

- **表單內的互斥選項**：對齊（左 / 中 / 右）
- **Filter / toolbar 的分段切換**：全部 / 進行中 / 已完成、日 / 週 / 月、檢視模式（清單 / 看板 / 行事曆）—— 限工具列尺度（跟其他控件並排）；頁面層級、使用者自建的檢視分頁（尾端「+」新增一個檢視）用 `Tabs`，見下「與 Tabs 的分界」
- **Chart 的資料維度切換**：本週 / 本月 / 本季
- **「選了之後下方欄位跟著變」的 form section**：只有名稱的付款方式、配送方式（要讀描述 / 價格才能選 → `RadioGroup`，分界見 `../RadioGroup/radio-group.spec.md`「何時不用」）

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 選項太多(上限見「規模限制與邊界案例」) | `Select` | 視覺會過窄、label 被截斷 |
| 只有 1 個 | `Button pressed` | 沒有選擇語意 |
| 切換的是 container 結構（整塊 view 有自己的 header / toolbar / filters）| `Tabs` | 見下「與 Tabs 的分界」 |
| 選項需要描述文字 / 複雜排版 | `RadioGroup` | compact control 不支援多行內容 |
| 頁碼導覽（大量資料翻頁） | `Pagination` | 位置導覽非互斥選值——頁數動態、可摺疊、數字無語意（見 `../Pagination/pagination.spec.md` 近親分界） |
| 工具列變窄、分段放不下(寬的時候仍是分段) | 寫著目前值的選單鈕:`Button tertiary` + `ChevronDown`,點開 `DropdownMenu` 單選(RadioItem);寬回來變回分段 | 分段不捲動、不收進「…」(下方「規模限制」);即時生效的設定用 DropdownMenu 單選、不用表單的 `Select`(`../DropdownMenu/dropdown-menu.spec.md` RadioItem)。工具列裡怎麼量、第幾階換 → `../../patterns/action-bar/action-bar.spec.md` 第七節「列裡有單選分段時」(2026-12-04 D14,現行使用者 Calendar 工具列) |

---

## 與 Tabs 的分界

**完整判斷 SSOT 在 `../Tabs/tabs.spec.md` 的「Tabs 與 SegmentedControl 的分界」段落**（三角度判斷：規模 / 角色 / 值生命週期 + 灰色地帶對照表）——以該段為 single source of truth，此處不重複列舉、也不平行維護，避免漂移。

本元件視角的一句話界線：切「局部內容的變體」（單一 chart / list / form section，可跟 Button / Input 並排）用 SegmentedControl；切「整塊 container」（有自己的 header / toolbar / 多個 section、必須佔一整行當 section header）改用 Tabs。

---

## 與 Button 的血緣

SegmentedControl item 的**內部結構、padding、字體、icon size 全部鏡射 Button**，這是刻意的一致性——使用者對 Button 的視覺肌肉記憶可以直接套用到 SegmentedControl。

**但兩者是獨立元件，不共用 `buttonVariants`**：
- Button 的 variant 語意（primary / secondary / tertiary / text / link）在 SegmentedControl 不適用——SegmentedControl 只有「選中 / 未選」兩種狀態，沒有強調層級
- Button 的 `danger` / `pressed` / `loading` 在 SegmentedControl 全部不適用——SegmentedControl 是 value 選擇器，不是 action button

---

## 內部結構

```
SegmentedControl (root, role="radiogroup";繼承 Radix 預設,依賴版本見「A11y 預設」)
  ├─ Item  [startIcon?] [label?] [suffix: badge?]
  ├─ Item  ...
  └─ Item  ...
```

**單個 Item 內部**（與 Button 完全對齊）：

```
[startIcon?]  [<span px-1>label</span>]  [<span gap-1>suffix?</span>]
  ↑             ↑                           ↑
  16/20px       text                        badge (未來可能: endIcon)
  │─── gap-1 ─│─── gap-1 ─────────────────│
```

- Slot 間留 Button 同等 gap（與 Button size sm/md/lg 一致）
- Label 帶水平 breathing（與 Button label 一致 — 多語言 / 大寫字距更穩）
- Suffix 是 inline 視覺群容器，**即使目前只有 badge，wrapper 也要從第一天存在**——未來若開放 endIcon，群距已烤在 wrapper 上，零漂移風險

### Slot 支援與不支援

| Slot | 狀態 | 說明 |
|------|------|------|
| `startIcon` | ✅ 支援 | `LucideIcon`，最多一個，放 label 左側 |
| `label` | ✅ 支援 | `iconOnly` 為 true 時可省略 |
| `badge` | ✅ 支援 | 通常是計數指示器（「全部 12」「進行中 3」）|
| `endIcon` | ❌ 不支援 | Button 的 endIcon 是「會展開下一層」的訊號（chevron），SegmentedControl 既不下拉也不跳出，加了會誤導 |
| `danger` | ❌ 不支援 | SegmentedControl 是選值，不是動作，沒有破壞性語意 |
| `loading` | ❌ 不支援 | 載入的應是 SegmentedControl 背後的資料區，不是 item 本身 |

---

## Size — 直接複用 `--field-height-*`

SegmentedControl 必須能塞進 `Field` 容器（就像 `Input` / `Button` / `Select`），因此 **size 完全對齊 Button / Field**：

| Size | md density | lg density | token | padding | 字體 |
|------|-----------|-----------|-------|---------|------|
| `xs` | 24 | 24（固定）| `h-field-xs` | `px-2` | `text-caption` (12) |
| `sm` | 28 | 32 | `h-field-sm` | `px-3` | `text-body` (14) |
| `md` ★default | 32 | 36 | `h-field-md` | `px-3` | `text-body` (14) |
| `lg` | 36 | 40 | `h-field-lg` | `px-3` | `text-body-lg` (16) |

**為什麼 default 是 md 不是 sm**：跟 Button / Input / Select / Checkbox 等所有 field-height 系列元件的 default size 一致——consumer 在表單場景裡一組並排的 control 才能自動對齊而不用手動傳 size。違反這個一致性會讓「放著不管就對齊」的 consumer 體驗破功。

**在 Field 內自動讀 size**：透過 `useFieldContext()`，SegmentedControl 在 Field 內時 size 跟著 Field 的 size 走，不需 consumer 重複指定——機制與 Button 完全相同。Field 內明確傳 `size` prop 時以 prop 為準（解析順序 prop > Field context > `md`，經 `useResolvedFieldSize` SSOT hook）。

**名稱**:放在 `<Field>` 裡時,群組名稱自動接 `FieldLabel`(`aria-labelledby` = `fieldCtx.labelId`,同 RadioGroup;`../Field/field-controls.spec.md`「Focus 行為」:選項群組靠 `aria-labelledby` 命名);自己給了 `aria-label` / `aria-labelledby` 就用自己的。不在 Field 裡時由使用端給 `aria-label`。

**Icon size**:xs/sm/md = 16、lg = 20(對齊 `uiSize.spec.md`「Icon 尺寸 Tier」統一規則,2026-05-18 retire 過去 xs=14 例外:16 是全 DS icon 的基準尺寸,小號控件只縮外框與內距、不縮 icon,icon 才看得清)。

### xs 的專屬用途：icon-only toolbar utility

跟 Button xs 相同約束——`xs` size 主要用在 **toolbar 的 icon-only compact** 場景（text editor / design canvas / 極密集空間）：
- **24px 固定**，不隨 density 縮放
- **主要 iconOnly 模式**（無 label 或 極短 label）
- **不配對 Field**（Field 家族用 sm/md/lg）
- 有 label 的 compact SegmentedControl 建議直接用 `sm`（28px）

詳見 `button.spec.md`「xs 的用途：icon-only 的工具列與列內操作」（兩者共用 Family 3 action trigger 規格）。

---

## 寬度模式(width)

`width` prop（`'hug' | 'fill'`，預設 `'hug'`；2026-11-15 前是布林 `fullWidth`,已移除）：

- **`'hug'`（跟內容）★default**：SegmentedControl 寬度由 item 總寬決定，items 各自照內容寬度排列
- **`'fill'`（撐滿）**：SegmentedControl 撐滿父容器，所有 item 等分該寬度。寬度模式與 size 正交——只影響寬度分配，高度仍由 `size` 決定（xs 撐滿仍是 24px 固定）

**命名出處**:user 2026-11-11 回覆「尺寸:甲」(甲 = 決策頁選項原文,AI 擬、user 選);`fullWidth` 已移除、不留舊名(0.x 相容政策 = `ds-canonical/references/props-naming.md`「相容政策」)。改名紀錄原文(新舊對照與兩段 user 原話)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
撐滿時 items **等分**是本元件 fill 的一部分(不是另一個參數)。全 DS 命名規則住 `ds-canonical/references/props-naming.md`「尺寸參數」。

> **不論寬度模式為何，items 之間永遠等寬或全由內容決定，不存在「撐滿但各自不同寬」的混血模式**。這是 SegmentedControl 的身份特徵：同一選擇組的 segments 應共享一種寬度邏輯，否則視覺重量會被 label 長度誤導。

### 撐滿的判準：**跟著容器尺度走，跟 label 長度無關**

- ✅ **小容器 / 狹窄上下文** → `width = 'fill'`
  - Mobile viewport
  - 窄 Sidebar 面板
  - Dialog / Sheet 內
  - Field 表單 row（搭配 Field 容器寬度）
  - 原因：在小容器內，SegmentedControl 通常是該區塊的主要寬度元件，留白反而浪費
- ✅ **寬容器 / toolbar / 跟其他 control 並排** → `width = 'hug'`（預設）
  - Desktop 一般頁面 toolbar
  - Filter bar 跟其他 Button / Select 並排
  - Chart 上方 density 切換
  - 原因：若撐滿，它會搶走同行其他元素的空間；hug 保持 compact 尺寸才能融入 toolbar

### 常見誤解

**誤解**：「label 長度差異大時不該撐滿，會視覺失衡」。
**事實**：撐滿永遠等分空間，各 item 視覺上等寬，不存在「短 label 周圍空白失衡」的問題。唯一需要留意的是：若 label 太長導致在狹小容器內被截斷，那是 **content overflow**（應該換 Select / 減少選項），不是撐不撐滿的問題。工具列裡「寬的時候放得下、變窄才放不下」不是選錯元件 —— 窄時換成寫著目前值的選單鈕(上方「何時不用」工具列變窄那列)。

---

## iconOnly 是 group-level，不是 item-level

與 Button 不同：Button 的 `iconOnly` 是 **per-instance** prop，SegmentedControl 的 `iconOnly` 是 **group-level** prop。

**理由**：SegmentedControl 作為整體，要嘛全都是 icon-only（純視覺 toolbar，如對齊左中右），要嘛全都帶 label。混搭會讓使用者無法預測哪個 item 有 tooltip、哪個沒有，也破壞 segmented 的對稱感。

```tsx
// ✅ 全部 icon-only
<SegmentedControl iconOnly value={align} onValueChange={setAlign}>
  <SegmentedControlItem value="left" startIcon={AlignLeft} aria-label="靠左" />
  <SegmentedControlItem value="center" startIcon={AlignCenter} aria-label="置中" />
  <SegmentedControlItem value="right" startIcon={AlignRight} aria-label="靠右" />
</SegmentedControl>
```

混搭（部分 item 帶 label、部分 icon-only）禁止——見「禁止事項」。

`iconOnly` 為 true 時：
- 寬度跟著內容時每個 item 是正方形（`aspect-square p-0`）；`width="fill"` 時照等分變成長條，純圖示建議不撐滿
- 每個 item 必須設定 `aria-label`（語意契約；TS 層做不到 conditional 強制，改以 dev-mode runtime `console.warn` 提醒）
- 每個 item 自動以 `aria-label` 渲染 tooltip（與 Button icon-only 一致）
- 包了 tooltip,選中樣式仍照「狀態」:選中那顆 `data-state="on"`、字與框 = primary。Tooltip 觸發點經 Slot 合併進來的 `data-state`(closed / delayed-open)由 `../../lib/toggle-under-tooltip.tsx` 丟掉,選中記號只認 Toggle 自己那一份(2026-12-01;修前選中那顆是 `closed`、字色同未選 —— 0.1.0-beta.157 實測如此,寫法自 0.1.0-beta.1 就在;閘 `scripts/gates/browser/agent-message-overflow-invariant.mjs` F)

---

## 狀態

### 選中 / 未選

- **選中**：文字與邊框都用 `--primary`（底色維持 surface 不變）——pill 風格元件（Chip / SegmentedControl）共用的選中規則（semantic.css「選中狀態」段 SSOT；2026-07-06 自 primary-hover 改 base(原記拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)，hover 階專屬瞬時態）；selected item 提升 z-index 讓邊框浮在相鄰 item 之上，避免被重疊的 border 切掉（class 實作見 `segmented-control.tsx` `data-[state=on]` cva）。**❌ 選中態不得用 primary-hover**
- **選中之上的 hover**:`--primary-hover` 同時染文字與邊框——選中元素的 hover = 同色相升 hover 階(2026-07-06 原記拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;跟 Button pressed hover、Chip 同一條規則:已經是主色的東西,滑過就往同色相深一階,不跳回灰色),不用 neutral 灰底
- **disabled × 選中疊加**：disabled 全滅（primary 描邊/染字退場 → `border-border` + `fg-disabled`）——M24 state > emphasis，跟 Chip 一致（2026-07-07 補明文）
- **未選**：surface 底 + `--fg-secondary` 文字 + `--border` 邊框
  - hover：文字轉 `--foreground` + 邊框加深一階（`--border-hover`）+ 微提升 z-index；不改 bg，避免 hover 狀態與 selected 搶戲

### Item 連體手法

Items 之間 `-ml-px`（除了第一個）讓相鄰 border 重疊、視覺上只有一條線。第一個 item `rounded-l-md`，最後一個 `rounded-r-md`，中間 `rounded-none`。

**共用的那條線只畫一次**,由疊在上面的那一項畫(選中 > 滑過 > 右邊那一項;鍵盤聚焦只多一圈外描邊、框色不變;深色不換人畫,焦點停在選中項旁邊時選中項的框照樣完整,淺色那條線由聚焦的那一項蓋住、選中項少那一邊),兩個主題都跟畫線那一項的外框同色,外框顏色跟單獨的欄位相同。淺色的底不透明,上面那項本來就蓋住下面那條;深色的框與底都是半透明,兩項各畫一條疊在一起會比外框亮(2026-12-22 前實量:外框 85、接縫 138;灰階 0–255),所以深色把被蓋住那一項的那 1px 整欄裁掉(`--seam-yield`,`../../tokens/color/semantic.css`)。原則同 `../SplitButton/split-button.spec.md`「四型的組成」。不改用 `--border-opaque`:它在深色是 64,整組會比旁邊單獨的欄位(85)暗一截;也不把底整圈收到框內(`bg-clip-padding`),同樣會變暗(71)。

### disabled

- **整個 SegmentedControl disabled**：所有 item 變灰，不可互動
- **個別 item disabled**：該 item 灰化，其他仍可選
- Disabled item 不得是當前 value——consumer 必須確保 value 永遠落在可選 item 上
- **停用、但說明原因(`disabledReason`,0.1.0-beta.158,BL-096)**:「看得到但還不能用」的選項(例:方案沒有的報表期間、還沒做好的檢視)傳 `disabled` + `disabledReason="…"`(參數名沿用 DropdownMenu `../DropdownMenu/dropdown-menu.spec.md`「停用項的原因」)。有原因的停用項:**方向鍵停得到、Enter / 空白 / 點擊不切換、值不變**;**滑過與聚焦出 Tooltip 說原因**(DS Tooltip 預設上方 —— 分段是橫排,上下不蓋到相鄰的選項;選單直排所以改側邊,同一條「不蓋其他選項」推出相反的邊【AI 推導】),時機沿用 DS Tooltip(滑過 0.5 秒、鍵盤停到立刻出、`Esc` 收提示);**讀屏固定念原因**(`aria-disabled` + 常駐 `aria-describedby` 指向項目裡的隱藏原因,不靠 Tooltip 開著);原因不寫進項目裡(`../Tooltip/tooltip.spec.md`「觸發點是停用的控件」)。長相照停用(`fg-disabled`、滑過不變色、禁止符號游標),不加 ⓘ。**只有圖示時**同一顆 Tooltip 先寫名稱、下一行寫原因(兩件都不能少)。**沒有原因的停用項照上一條**(方向鍵跳過)。整組 `disabled` 時原因不生效(全組跳過)。觸控上「點一下看原因」併 BL-006。consumer 自己傳的 `onClick` / `aria-describedby` 照留(接在前面 / 合併 id)。世界級:W3C APG 工具列「in circumstances where discoverability of a function is crucial, it may be helpful if disabled controls are focusable」(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/>);Primer SegmentedControl 停用「Applies `aria-disabled` to the button. This will disable certain functionality, such as `onClick` events.」(<https://github.com/primer/react/blob/main/packages/react/src/SegmentedControl/SegmentedControlButton.tsx>)。範例:展示「切換任務檢視」;Calendar 的檢視切換同一套(`../Calendar/calendar-parts.spec.md`「檢視先開一種」);機械 `scripts/gates/browser/disabled-reason-invariant.mjs`(SC-*:停得到 / 跳過、不改值、聚焦與滑過出原因、Tooltip 在上方、Esc、無障礙樹裡 disabled + 描述;`--selftest` 6 個對照組)。

### 唯讀與純顯示(僅 Field cascade)

放進 `<Field mode="readonly">` 或 `<Field mode="view">` 時不畫分段,只顯示選中那一項的文字(只有圖示時用它的 `aria-label`);唯讀多一圈灰底框、按 Tab 停得到,純顯示只有文字。跟 RadioGroup 同一條,規則住 `../Field/field-controls.spec.md`「Mode」(user 2026-12-22 對 02-003 的回覆,原話見 `../Slider/slider.spec.md`「Readonly 與 View」)。

### focus-visible

由底層 ToggleGroup 處理——左右箭頭在 items 間移動 focus，空白/Enter 選取。焦點框對齊 Button：全域 `:focus-visible` 外描邊（`styles/base.css`，往外；item 不寫任何 ring / outline class，只加 `focus-visible:z-20` 把聚焦 item 提到相鄰 item 之上，讓外描邊浮在 `-ml-px` 重疊的鄰居 border 之上——與選中態 `z-10` 同一種手法；幾何 SSOT `ds-canonical/references/focus-canonical.md`「框怎麼畫」）。

---

## 規模限制與邊界案例

- **最少 2 個 item**——只有 1 個沒有選擇語意，應直接用 `Button pressed`
- **最多 5 個 item**——超過 5 個視覺會過窄、label 被截斷，改用 `Select`（`RadioGroup` 自己的上限也是 5 個）
- **不支援 overflow / scroll**——若選項可能超出容器寬度，代表選錯元件了(工具列變窄才放不下的不算:窄時換成選單鈕,見「何時不用」工具列變窄那列)
- **未傳 `value` / `defaultValue`**：初始無選中 item——違反 radio 語意（見禁止事項），consumer 必提供 default value
- **點擊已選中 item**：不取消選取——wrapper 忽略 Radix single ToggleGroup 的 deselect（空字串），維持「恆有一值」的 radio 語意
- **個別 item disabled**：沒給原因 → Radix roving focus 跳過該 item（`focusable: !disabled`），方向鍵不停留;給了 `disabledReason` → 方向鍵停得到、不切換(見「狀態 › disabled」);disabled item 不得是當前 value（contract，見「狀態 › disabled」）
- **所有 item disabled**：整組無可聚焦 item，Radix roving focus 將 group 的 tab 停留點設為 `tabIndex=-1`，Tab 直接跳過
- **disabled × 撐滿(width="fill")並存**：兩者正交——寬度模式只控寬度等分，disabled 只控互動與色彩，無交互規則
- **表單驗證 / invalid**：SegmentedControl **恆有一值**（radio 語意），故「必填未選」的 required 驗證天然不適用；元件**無 `invalid` / `error` prop**，不渲染 error 邊框或 `aria-invalid`（它讀 Field context 的 `disabled` / `size`，但**不讀 `invalid`**，與 Input / Select 等可空控件不同;唯讀灰框例外:走 Field 共用的顯示,Field 有錯時帶 `aria-invalid`、不畫紅框）。值的業務合法性（是否落在允許選項）由 consumer 保證，需要 invalid 視覺提示時由外層 Field / consumer 承擔——屬 consumer-owned，非本元件狀態

---

## 禁止事項

- ❌ 只有 1 個 item——用 Button pressed
- ❌ 超過上限的 item 數——見「規模限制與邊界案例」
- ❌ `iconOnly` 與帶 label 的 item 混搭——必須全組一致
- ❌ 使用 `endIcon` 或 `danger` / `loading` prop——不在支援範圍
- ❌ 用 SegmentedControl 切換含自身 header、toolbar 或多個 section 的整塊 container——應用 Tabs；單一 chart、list 或 form section 的局部內容變體仍可使用 SegmentedControl
- ❌ 用 SegmentedControl 做表單多選（multi-select）——應用 CheckboxGroup
- ❌ 未傳 `value` 時預設「全都未選」——SegmentedControl 必須有 default value，這是 radio 語意
- ❌ `iconOnly` 時省略 item 的 `aria-label`——tooltip 由元件自動產生，但 label 是必要輸入
- ❌ 直接暴露 Radix `ToggleGroup` 的 `type="multiple"`——SegmentedControl wrapper 固定 single，不開放切換

---

## 為何無 ColorMatrix

- **無 ColorMatrix**:SegmentedControl 沒有 Button 那種強調層級 variant(primary / secondary / tertiary / text)——只有「選中 / 未選」兩種 **state**,色彩變化純由 state 驅動(底色恆為 `bg-surface` 不變;選中 = `text-primary` + `border-primary`;未選 hover = `text-foreground`,詳「狀態」段)。這是 pill 風格元件(Chip / SegmentedControl)共用的選中規則,非 Button variant。因此 ColorMatrix(逐 variant 列色)不適用,狀態色已在 `StateBehavior` 完整覆蓋。

對應 anatomy story:`Overview` + `Inspector` + `SizeMatrix` + `StateBehavior` + 元件特有 `FullWidthMatrix` + `IconOnlyMatrix` + `Accessibility`。Inspector 用 Storybook Controls 即時切 `size` × `width` × `iconOnly`(在 Storybook 裡直接看各組合);三張矩陣 story(`SizeMatrix` / `FullWidthMatrix` / `IconOnlyMatrix`)則提供結構性並排對照,兩者互補。

---

## 相關

- `../Button/button.spec.md` — item 內部結構與 size 系統的來源
- `../Tabs/tabs.spec.md` — container 切換 vs control 切換的判斷（完整分界 SSOT 在 Tabs spec「Tabs 與 SegmentedControl 的分界」段落）
- `../Field/field-controls.spec.md` — SegmentedControl 作為 Field control 時的 `size` / `disabled` 繼承機制（透過 `useResolvedFieldSize` / `useResolvedFieldDisabled`）；**不**繼承 `invalid` 驗證軸——表單驗證契約見上「規模限制與邊界案例 › 表單驗證 / invalid」（恆有一值，required / invalid 為 N/A 或 consumer-owned）
- `../RadioGroup/radio-group.spec.md` — 需要描述文字才能選時的替代

## A11y 預設

**ARIA / Pattern**:繼承 Radix `toggle-group` primitive a11y 預設(role / aria-* / 鍵盤導覽)。單選根 = `radiogroup`、子項 = `radio`(`aria-checked` 標選中)—— `@radix-ui/react-toggle-group` 1.2.2 起如此(`dist/index.mjs:28` / `:155`);依賴範圍 `^1.1.11` 內的 1.1.x 根是 `group`(實測 1.1.11 `dist/index.mjs:107`),子項同為 `radio`。根的 role 隨 Radix 版本變,是本句「繼承 Radix 預設」的直接結果(0.1.0-beta.160 起本句已是這條原則),不另裁示。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/toggle-group#accessibility)。

**Keyboard 行為**:

- Tab — 進入 group(focus 落在選中項;無選中時落在上次 focus 過的 item——Radix roving focus 記住停留點,初次進入才是第一項)
- ←/→ — 在 item 間移動 roving focus(只移焦點,不切換選取)。對應 WAI-ARIA APG toolbar pattern 的水平導覽鍵(radio group pattern 的方向鍵會連同選取,本元件不採)([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/toolbar/toolbar-pattern.html#L33-L34))
- ↑/↓ — 同 ←/→,也會在 item 間移動 roving focus。Radix `toggle-group` 未鎖 `orientation`(沿用 default 雙軸 roving),APG toolbar pattern 允許上下鍵重複左右鍵的作用([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/toolbar/toolbar-pattern.html#L33-L34))
- Enter / Space — 選取目前 focus 的 item(停在有原因的停用項上時不選、值不變;見「狀態 › disabled」)
- **放在工具列裡**(`role="toolbar"` 的 `Toolbar`、行事曆工具列;2026-12-19 BL-633):上面四條換成工具列的 —— 每一項是工具列的控件,整條工具列只有一個 Tab 停點;`←` `→` / `Home` / `End` 照工具列走(最後一項按 `→` 到組外下一顆)、`↑` `↓` 在本組裡移、到頭繞回(只移焦點)、`Enter` / `Space` 照舊選取。照 W3C APG 工具列範例裡的 radio group:「because Left Arrow and Right Arrow are needed by the parent toolbar, they are not captured by the radio group.」(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/examples/toolbar/>)。實作:工具列宿主給 `ToolbarRadiosContext` = true,本元件關掉 Radix roving(`rovingFocus={false}`)、根標 `data-toolbar-radios`、每一項先 `tabIndex=-1`,停點由工具列挑(跨元件規則 `../../../ds-canonical/references/keyboard-model-canonical.md`「工具列:整條一站 + ← →」)【AI 推導】

**Focus**:Radix primitive 採 roving tabindex（整組共用單一 tab 停留點，方向鍵在 item 間移動焦點，不切換選取），非 Dialog 式 focus trap / restoration。焦點框見「focus-visible」段。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `action-bar.spec.md`
- `button.spec.md`
- `calendar.spec.md`
- `chip.spec.md`
- `field-control-group.spec.md`
- `horizontal-overflow.spec.md`
- `pagination.spec.md`
- `radio-group.spec.md`
- `select.spec.md`
- `slider.spec.md`
- `tabs.spec.md`
