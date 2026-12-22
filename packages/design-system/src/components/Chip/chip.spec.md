---
component: Chip
family: 3
variants: {}
sizes:
  sm: { when: "單一尺寸(h-field-sm 28/32 依 density、icon 16、text-body)— 對齊 chip.tsx componentMeta" }
traits:
  - hasInteractiveStates
benchmark:
  - MUI Chip: github.com/mui/material-ui/tree/master/packages/mui-material/src/Chip
  - Ant Design Tag: github.com/ant-design/ant-design/tree/master/components/tag
  - Carbon Tag: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Tag
---


# Chip 設計原則

## 定位

Chip 是 **Material Design Chips** 的實作(M3 taxonomy:https://m3.material.io/components/chips/guidelines),涵蓋兩個分支:

- **filter(預設)**:從多個選項裡**選取任意數量(多選)或單一選項(單選)**,視覺上是一排
  獨立的 pill。基於 Radix ToggleGroup,必須在 ChipGroup 內。
- **assist(`variant="assist"`,2026-09-02 加;AgentPanel 附件消費,user「我就是要用chip在此」(登記簿 UD-I08,對話紀錄 b1e3fe19 訊息 0d77450b))**:**按鈕語意**——
  點擊觸發動作,無 toggle、無 selected 態(M3「Assist chips」同上 URL);渲染 plain button,
  **可獨立使用**。視覺與 filter 同款(單一 cva;差異是結構分支非視覺 variant)。

兩分支都橋接設計系統 token。

**Layout Family**：本元件是 `components/Button/button.spec.md`「Pill Layout」所擁有的 **Family 3（Pill Layout）action trigger sub-profile** 消費者。內部結構 `[startIcon?] [<span px-1>label</span>] [suffix badge? + endIcon?]` 繼承 Button canonical（code docblock 明寫「鏡射 Button」）。Chip 特有視覺（`rounded-full`、單一固定 `h-field-sm` size、hover/selected 色彩規則）寫在本 spec 下方章節。

---

## 何時用

- **Filter panel 的 tag 選取**：語言、狀態、類別、標籤
- **Toolbar 上的多選過濾**：列表頁、搜尋結果頁
- **標籤選取**：為內容選擇適合的 tags

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 2–5 個互斥單選且視覺要 compact 連體 | `SegmentedControl` | Chip 各自獨立，SegmentedControl 連體表達互斥更強 |
| 單一按鈕 on/off | `Button pressed` | 單個 toggle 不需要 Chip 的 group 語意 |
| 純顯示不可互動 | `Tag` | Chip 是 control，Tag 是 label |
| 計數 / 狀態指示器（不可互動）| `Badge`(`../Badge/badge.spec.md`) | Badge 是純視覺 indicator(count / status dot),Chip 是 selectable control |
| 使用者已輸入的 token（收件人、filter summary）| `Combobox`（一般選項）/ `PeoplePicker`（人）| 那些是 input 內的 token，不是獨立選擇器 |

---

## 與 SegmentedControl 的差異

| | Chip | SegmentedControl |
|---|---|---|
| 選擇語意 | 多選為主，可選單選 | 固定單選（radio） |
| 視覺連接 | 各自獨立 pill，`gap-2` | Items 連體，`-ml-px` border 重疊 |
| 圓角 | `rounded-full`（M3 身份特徵）| `rounded-md` |
| 規模 | 可能幾十個，必須處理 overflow | 2–5 個，規模固定 |
| Field 整合 | 不塞進 Field（規模不對） | 塞得進 Field（`useFieldContext()` 讀 size）|
| Overflow | `wrap` / `scroll` / `menu` 三模式 | 不支援 |

---

## 內部結構（鏡射 Button）

```
[startIcon?]  [<span px-1>label</span>]  [<span gap-1>badge? + endIcon?</span>]
  ↑              ↑                          ↑
  16px           text-body leading-compact   badge / LucideIcon
  │─── gap-1 ─│─── gap-1 ──────────────────│
```

- Slot 間 `gap-1`（4px），與 Button 一致
- Label 包 `<span className="px-1">`，與 Button 一致
- Suffix wrapper `<span className="inline-flex items-center gap-1">`，與 Button 一致
- Icon size：`16`（固定，因為 Chip 只有一個 size）

**支援的 slot**：
| Slot | 說明 |
|---|---|
| `startIcon` | `LucideIcon`，最多一個 |
| `badge` | 通常是計數指示器（「React 24」「進行中 3」）|
| `endIcon` | 用於 chip 點下去會展開更多的少見情境（如 `ChevronDown` 開 popover 選子分類,只用在 `assist`:它是按鈕、沒有選中外觀;篩選列上「點開挑一個值、挑了要看得出來」的不用 Chip,用 `Select` / `Combobox`）;箭頭 10px、線粗同 16px 主圖示、跟字同色(`../Button/button.spec.md`「下拉箭頭的尺寸」,BL-043) |

**不支援**：`danger` / `loading` / `pressed` / `asChild` / `iconOnly` / `dismiss` — 這些是其他元件的職責，混進 Chip 會模糊邊界。

### 為什麼不支援 dismiss X

Filter chip 的「移除這個 filter」動作已由「再點一次 deselect」承擔。加 dismiss X 等於同一動作有兩個 affordance，違反 Hicks's Law。(Material 3 的 filter chip 有可選的 `removable` 尾端移除鈕 <https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/docs/components/chip.md#L252-L255>,本 DS 不採。)

**需要 dismiss 的情境** = active filter token / 使用者輸入 token，那是 Input chip 的語意（可編輯的走 `Combobox` / `PeoplePicker`，只列出已套用條件的走 `Tag` + `onRemove`），不是 Filter chip。

### 為什麼不需要 checkmark-on-selected

Material 3 filter chip 在 selected 時會把 startIcon 換成 `Check`。我們不做，因為視覺層已經用 **primary border + text（底色維持 surface 不變）**明確表達 selected 狀態，再加 icon 是冗餘信號([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/chips/internal/filter-chip.ts#L72-L79))。

---

## Size — 只有一種

Chip **只有一個 size**，對應 `h-field-sm`（md density 28px / lg density 32px）。

Chip 使用單一高度，不暴露 size prop。既有使用場景（filter bar、tag panel）共享同一密度，多 size 不增加語意表達力，只會擴張 API 與組合分歧。

**為什麼用 `--field-height-sm` 不用獨立 token**：chip 高度仍需 density 感知，沿用 `field-height-sm` 保證跟 Button / Input 的 density 節奏一致。若未來需要跟 form 高度解耦再新增 `--chip-height`。

## 長標籤(2026-12-01,BL-146)

標籤**單行**,chip 最寬 = 所在容器(`max-w-full`);放不下時標籤截斷(尾端省略號),**截斷了才**用 Tooltip 補全完整標籤(`../Tooltip/tooltip.spec.md`「截斷文字 → 用 tooltip 顯示完整內容。但只有當文字實際被截斷時才顯示」)。觸發點 = 整顆 chip(滑過與鍵盤聚焦都出)、量測點 = 標籤 —— 同 Tag(觸發 ≠ 量測元素,直接消費 `useTruncated`,`../../patterns/element-anatomy/truncated-text.tsx` 檔頭)。沒截斷時畫面與行為不變。最寬取「所在容器」不另訂數字【AI 推導 2026-12-01:沒有既有的 chip 最寬值;容器寬是「不撐破」這件事本身,不發明新尺寸】。由來:AgentMessage 附件的長檔名撐破使用者泡泡(下游 workspace 回報)。閘 `scripts/gates/browser/agent-message-overflow-invariant.mjs`。**恆包的 Tooltip 不得改到選中樣式**:filter chip 選中那顆仍是 `data-state="on"`、框與字 = primary(2026-07-06 原記 user 定的選中配色〔UD-J25〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)—— Tooltip 觸發點經 Slot 合併進來的 `data-state` 由 `../../lib/toggle-under-tooltip.tsx` 丟掉(Radix Toggle 把 props 展開在自己的記號之後,不丟會被蓋成 `closed`,選中與未選同色;同閘 E 格)。

---

## State

對應你設計中的四狀態：

| State | 樣式 |
|---|---|
| **Default** | `bg-surface border-border text-fg-secondary`（未選文字用 neutral-8，對齊 SegmentedControl / Tabs 未選狀態；hover 才轉 `text-foreground`）|
| **Hover**（未選）| `hover:border-border-hover`（對齊 Input / SegmentedControl hover 的 border 加深一階）|
| **Selected** | `border-primary text-primary`，底色維持 `bg-surface` 不變（primary base 同時染 border + text，不染底色，跟 SegmentedControl 一致）|
| **Hover（選中之上）** | `border-primary-hover text-primary-hover`——選中元素的 hover = 同色相升 hover 階（2026-07-06 原記拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269；Button pressed hover 家族 + Ant active hover 同派），**不用** neutral 灰底([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/style/index.ts#L99-L104)) |
| **Disabled** | `cursor-not-allowed text-fg-disabled`，border 維持 `border-border` 不變色 |
| **Disabled × Selected** | disabled 全滅（primary 描邊/染字一併退場 → `border-border text-fg-disabled`）——M24 state > emphasis，Checkbox checked+disabled 全滅同族（2026-07-07 補明文，原 code 只滅字不滅框 = 半滅已修） |
| **Disabled + 原因**(assist,`disabledReason`;2026-12-04,BL-185) | 長相同 Disabled(`data-disabled-focusable`,`styles/base.css` 的 `disabled:` 變體);不轉原生 `disabled`:Tab 停得到、按了不做事、滑過或聚焦出 Tooltip 說原因(標籤截斷時完整標籤一行、原因一行)、讀屏念原因。規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「單獨的按鈕與 assist chip」;filter 分支不適用 |

選中色對齊系統選中 canonical（semantic.css「選中狀態」段 SSOT），跟 SegmentedControl / Tabs underline 使用同一套 **primary base** token——2026-07-06 自 primary-hover 改 base(原記 user 拍板〔UD-J25〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)(hover 階專屬瞬時態,持續選中站 base)。**❌ 選中態不得用 primary-hover**（那是瞬時 hover 專用階）([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/style/index.ts#L99-L104))。

---

## ChipGroup — filter 分支必須在群組內

filter Chip **不可單獨使用**,必須放在 `<ChipGroup>` 裡。跟 SegmentedControl / RadioGroup
的結構對齊。(assist 分支=按鈕語意,獨立使用,不進 ChipGroup。)

```tsx
<ChipGroup type="multiple" value={tags} onValueChange={setTags}>
  <Chip value="react">React</Chip>
  <Chip value="vue">Vue</Chip>
  <Chip value="svelte">Svelte</Chip>
</ChipGroup>
```

### Type

| Type | 語意 | 備註 |
|---|---|---|
| `multiple` | 可勾選任意數量（checkbox 語意）| filter 最常見 |
| `single` | 最多選一個；**再點一次已選的 = 取消**，`onValueChange` 收到空字串（⌄ 選單裡再點一次不會取消）| 從 tag 群裡選唯一主要 tag。一定要有一個選中 → 用 `SegmentedControl`（點已選的不取消），或使用端忽略空字串 |

`type` 必填——Radix ToggleGroup discriminated union,無 API default(anatomy「Props 速查」同)。

### Layout

Chip 的 overflow 處理有三種模式：

| Layout | 行為 | 何時用 |
|---|---|---|
| `wrap` ★default | 塞不下時換到下一排 | 大多數情況（filter panel / tag cloud） |
| `scroll` | 單行、水平滾動，邊緣 fade mask 指示還有內容 | Toolbar / header filter 必須單行 |
| `menu` | 單行水平捲動;dropdown(`ChevronDown` trigger)永遠列出全部 chip(show-all navigator)| 單行且需要完整選項可見（ListView toolbar）|

**詳見 overflow 段落。**

**`scroll` / `menu` 放進有內距的容器**:容器左右那一份內距改由 ChipGroup 的 `className` 帶 —— `className` 加在被捲的內容上(`chip.tsx` ScrollChipGroup / MenuChipGroup);`menu` 右邊接 ⌄,只搬左邊。容器怎麼讓出那一份、為什麼 → `../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界(留白放進捲動內容)」。

---

## Overflow 三種模式

### wrap — 預設

塞不下時 chip 換到下一排。最簡單、最常見——filter panel 裡 chip 數量不定時用這個。實作細節（flex-wrap / gap token）見 `.tsx`。

### scroll — 滾動 + fade mask + scroll arrows

- 外層 `overflow-x-auto scrollbar-none`
- 邊緣用 `mask-image: linear-gradient(...)` 做漸變透明，指示還有內容在視窗外
- Mask 依滾動位置動態調整：
  - 不可滾動 → 無 mask
  - 可往右滾（atEnd = false）→ 右邊 fade
  - 可往左滾（atStart = false）→ 左邊 fade
  - 雙向可滾 → 兩側 fade
- **左右 scroll arrow buttons**：`atStart === false` 顯示左 arrow、`atEnd === false` 顯示右 arrow，點擊捲動 80% 容器寬度（smooth）
- 使用 `useScrollEdges()` hook 追蹤 scroll state
- **選到就露出來**:點一下 chip(含半露的那一顆)、鍵盤方向鍵移動焦點、容器尺寸改變 → 剛動到的那一顆**置中**,兩端到底時夾住(對齊 B;契約與 user 原話見 `horizontal-overflow.spec.md`「選到就露出來」,這裡不重述)

**為什麼用 mask 不用 gradient overlay**：mask 淡化的是 chips 本身的 alpha，會自動融合任何背景色（dark mode / card / surface 都自動正確）。Gradient overlay 需要寫死 `from-surface` 等具體色，遇到不同背景就漂移。

**為什麼要 scroll arrow buttons**（與 Tabs scroll 同規則）：鍵盤用方向鍵、trackpad 用兩指滑、滑鼠滾輪使用者只能靠 arrows（`Shift+wheel` 太隱晦）。

### menu — 水平捲動 + show-all navigator dropdown

採 **show-all navigator** pattern——menu 不做動態 overflow 計算,永遠把全部 chip 列在 dropdown 裡:

- 所有 Chip 永遠渲染在水平 `overflow-x-auto` 容器（保留 Radix ToggleGroup 的 a11y），靠 scroll 顯示而非 hide/show；邊緣用 fade mask 軟化硬邊
- 不偵測哪些 chip 溢出、不套 `invisible` / `visibility:hidden`——所有 chip 都正常可見可點
- **捲動區撐到 ⌄**:⌄ 緊接捲動區,捲動中的 chip 一路捲到 ⌄ 左緣才被切;最後一顆 chip 到 ⌄ 的距離 = chip 之間的 `gap-2`(8px),放在捲動內容尾端(通用規則 `../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界(留白放進捲動內容)」)。
- 容器可捲動時（`canScroll`），右側渲染 canonical `<OverflowMenuTriggerButton />`（= `<Button variant="text" size="sm" iconOnly startIcon={ChevronDown} />`，跟 Tabs menu trigger 共用同一 primitive，見 `horizontal-overflow.spec.md`）
- 點擊開 DropdownMenu，內容是**全部 chip**(只列文字,不帶 chip 的圖示與數字):多選(`type="multiple"`)是 `DropdownMenuCheckboxItem` 陣列、checked 跟 ChipGroup 當前 value 同步;單選(`type="single"`,預設)是 `DropdownMenuItem` + `selected`(選中底色、選了就關,同 Tabs 溢出選單)—— 依 `../../patterns/element-anatomy/item-anatomy.spec.md` 規則 B「選擇語意必須對應指示器視覺」(單選 in dropdown 禁方塊勾);2026-11-27 前單選也畫勾選框
- 點 menu item 時呼叫 ChipGroup 的 `onValueChange` toggle 選取；更新的值同時反映到可見 chips 和 menu checked state
- 用 Fragment 包起來或條件渲染的 chip 逐一列進選單,跟可見的那一排相同(`lib/flatten-children.ts`)
- **選到就露出來**(與 scroll 模式同一條):選單選取、直接點 chip、鍵盤方向鍵、容器尺寸改變 → 剛動到的那一顆**置中**,兩端到底時夾住。2026-11-11 前捲動只寫在選單的處理程式裡,直接點同一顆半露的 chip 不會捲 —— user 回報(逐字)「點擊選單的項目會直接調整chip的捲軸，使其更好被閱讀 然而直接在同樣的情況在非選單的地方點擊相同的項目卻不會有任何捲動」;根修與對齊 B 的出處見 `horizontal-overflow.spec.md`「選到就露出來」

**a11y 保留機制**：所有 chip 都在 DOM 且視覺可見，Radix ToggleGroup 的 roving tabindex 可以 focus 全部 chip。鍵盤使用者可以透過 Tab 進入 ChipGroup，用方向鍵在所有 chips 之間導覽（焦點移到的 chip 由 `useRevealSelected` 置中;2026-11-11 前這裡寫「焦點移動時 chip 隨 scroll 進入視圖」,實測不成立:Chromium 對水平部分可見的 chip 不捲，焦點可停在淡出區裡），或用 Tab 到 dropdown 觸發按鈕用 menu 介面。兩條互動路徑同時可用。

**讀屏名稱(`labels`,2026-11-29)**:⌄ 與左右箭頭可換字,I18nProvider key = `chip.*`,⌄ 預設「選項選單(共 N 個)」;形狀、取值順序、箭頭預設字見 `../../patterns/horizontal-overflow/horizontal-overflow.spec.md`「元件」的「讀屏名稱換字」。

**menu 模式需要 controlled ChipGroup**：菜單 items 透過 `onValueChange` 觸發選擇變化，因此 ChipGroup 必須傳 `value` + `onValueChange`（controlled）。uncontrolled mode（`defaultValue`）的 menu 模式無法讓 menu items 與 chips 同步狀態。

**RTL**：不支援；全域 LTR-only compatibility contract 見 `packages/design-system/README.md#compatibility-matrix`。本元件的 `scrollLeft` / fade / arrow physical-direction 限制不在此重複建立第二決策。

---

## 一排 assist chip(訊息附件以外)

**決策**:user 2026-11-26 第七輪決策卡 E2 選「A:照附件列同一套寫進 chip 規格,閘放行」。

一次給好幾個可點的動作、又不是訊息附件時(例:文件頁上方給智慧代理的快捷建議「摘要這份報告 / 列出待辦事項 / 草擬回覆 / 翻成英文」),一排 assist chip 照附件列同一套寫:

- **會換行的一排**:寬度不夠就換到下一排(`flex flex-wrap`),同附件列;不水平捲動、不收進選單 —— `wrap` / `scroll` / `menu` 是 ChipGroup(filter)的 layout,assist 不進 ChipGroup。
- **間距 4(`gap-1`),上下左右同值**:與 AgentMessage 附件列同一個值,主人是 `../AgentPanel/agent-panel.spec.md`「4. AgentMessage(訊息)」附件列那一句(2026-09-02 user 拍板,原話見該句),本檔引用、不重述理由;不是 ChipGroup filter 的 `gap-2`。
- **語意清單**:`<ul role="list">`,每顆 chip 一個 `<li>`,讀屏先念出這是幾個項目的清單【AI 推導:依 E2 判定建議的做法(乙)】。`role="list"` 要明寫:Tailwind Preflight 拿掉清單符號後,VoiceOver 不把它當清單念(Tailwind 文件「Unstyled lists are not announced as lists by VoiceOver.」[來源](https://tailwindcss.com/docs/preflight#lists-are-unstyled))。
- **不新增容器元件**:直接寫 `ul` / `li` 包 `<Chip variant="assist">`。
- **附件列維持現狀**:AgentMessage 附件列的結構不在這次範圍,不改。

```tsx
<ul role="list" className="flex flex-wrap gap-1">
  {suggestions.map((suggestion) => (
    <li key={suggestion.id}>
      <Chip variant="assist" onClick={() => askAgent(suggestion.prompt)}>{suggestion.label}</Chip>
    </li>
  ))}
</ul>
```

**閘**:產品程式寫入當下由 `check_layout_space_magic_numbers.sh` 認得這一個結構(`src/tokens/utility-registry.json` 的 `canonical_micro_geometry.assist_chip_row`),`gap-1` 不必加豁免註解;手刻 `div`、`ul` 沒寫 `role="list"`、間距不是 `gap-1`、清單裡有不是 assist 的 Chip,照擋。範例:不另開一則 —— 換行與間距的畫面同 `chip.stories.tsx`「按鈕語意附件」的附件列,結構照上方程式碼(user 2026-11-27 確認頁留言,逐字:「Chip當初不是說不會有新範例？因為目前chips裡面就有類似範例了？」;第六輪同題留言「chips不是已經就有這種範例了嗎？？？？」)。

---

## 禁止事項

- ❌ filter Chip 單獨使用——必須在 ChipGroup 內(assist 分支才可獨立)
- ❌ assist Chip 放進 ChipGroup 當可選項——按鈕語意無 toggle,混用會誤導選取心智模型
- ❌ 一排 assist chip 用 `div` 手刻、或自訂間距——照「一排 assist chip(訊息附件以外)」寫 `ul role="list"` + `li`、`gap-1`
- ❌ 用 `danger` / `loading` / `pressed` / `asChild` / `iconOnly`——不支援
- ❌ 加 dismiss X——用 Input chip / Tag 代替(assist 分支同樣不支援 dismiss)
- ❌ 手動改 `data-state` 或 `aria-pressed` / `aria-checked`——由 Radix 管理
- ❌ 把 Chip 塞進 Field 當 form control——規模語意不對，用 SegmentedControl
- ❌ Menu 模式搭配 uncontrolled（只給 `defaultValue`）——menu items 無法同步狀態，TS 不擋但 runtime 會看到 menu 勾選失效

## 設計規格 story 結構

Chip 決策維度是「selection type(`single` / `multiple`)」×「layout(`wrap` / `scroll` / `menu`)」× overflow——由 `Inspector`(互動切換 type / selected / disabled / startIcon / layout)、`SelectionMatrix`、`LayoutMatrix` 三者覆蓋。

ColorMatrix:展示 default / hover / selected / disabled 四狀態的 bg / border / text / icon token 對照,採 pill-設計準則:selected 時 `--primary` 同時染 border + text(selected × hover 深化為 `--primary-hover`),底色維持 `--surface` 不染色,對齊 SegmentedControl / Tabs。

---

## 相關

- Button (`button.spec.md`) — Chip 內部結構對標的來源
- SegmentedControl (`segmented-control.spec.md`) — compact 連體單選變體
- Tag — 純顯示 / dismissible tag
- `horizontal-overflow` pattern (`patterns/horizontal-overflow/horizontal-overflow.spec.md`) — Chip 的 scroll / menu 模式實際 import 來源(`useScrollEdges` / `useScrollByPage` / `useRevealSelected` / `buildFadeMask` / `OverflowScrollArrow` / `OverflowMenuTriggerButton`),Tabs 也共用同一套。底層 scroll-edge 追蹤 hook 是 `useScrollEdges`(`hooks/use-overflow-items.ts`)

## A11y 預設

**ARIA / Pattern**:繼承 Radix `toggle-group` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/toggle-group#accessibility)。

**名稱**:ChipGroup 若放在 `<Field>` 裡(一般不放,見「禁止事項」),群組名稱自動接 `FieldLabel`(`aria-labelledby` = `fieldCtx.labelId`,同 RadioGroup;`../Field/field-controls.spec.md`「Focus 行為」:選項群組靠 `aria-labelledby` 命名);自己給了 `aria-label` / `aria-labelledby` 就用自己的。不在 Field 裡時由使用端給 `aria-label`。

**Keyboard 行為**:

- Tab — 進入整組 chip（整組只有一個 Tab 停留點）
- ←/→、↑/↓ — 在組內 chip 之間移動焦點
- Tab（再按一次）— 離開整組
- Enter / Space — 切換選取

**Focus**:整組 chip 採 roving tabindex——Tab 進入整組、方向鍵在組內移動焦點、再按 Tab 離開整組（不是 Dialog 那種把焦點鎖在裡面、Tab 無法離開的 focus trap）。focus-visible 時顯示全域 `:focus-visible` 外描邊（往外,幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」;元件不寫任何 class）。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `badge.spec.md`
- `pagination.spec.md`
- `tag.spec.md`
