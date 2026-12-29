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

Chip 有兩個分支(Material 3 的分類,https://m3.material.io/components/chips/guidelines):

- **filter(預設)**:從多個選項裡**選取任意數量(多選)或單一選項(單選)**,一排獨立的 pill。基於 Radix ToggleGroup,必須在 ChipGroup 內。
- **assist(`variant="assist"`)**:**按鈕語意** —— 點擊觸發動作,沒有 toggle、沒有選中態;渲染 plain button,**可獨立使用**。外觀與 filter 同款(差異在結構,不在外觀)。2026-09-02 為 AgentPanel 附件加入,user「我就是要用chip在此」(登記簿 UD-I08)。

**Layout Family**:`components/Button/button.spec.md`「Pill Layout」的 **Family 3 action trigger sub-profile** 消費者。內部結構繼承 Button;Chip 特有的外觀(`rounded-full`、單一固定 `h-field-sm`、hover / 選中色)寫在本檔。

---

## 何時用

- **Filter panel 的 tag 選取**：語言、狀態、類別、標籤
- **Toolbar 上的多選過濾**：列表頁、搜尋結果頁

## 何時不用
跟勾選框、單選、開關怎麼選 → `../Checkbox/checkbox.spec.md`「該用哪一個」(唯一住所)。

| 場景 | 改用 | 原因 |
|------|------|------|
| 2–5 個互斥單選且視覺要 compact 連體 | `SegmentedControl` | Chip 各自獨立，SegmentedControl 連體表達互斥更強 |
| 單一按鈕 on/off | `Button pressed` | 單個 toggle 不需要 Chip 的 group 語意 |
| 純顯示不可互動 | `Tag` | Chip 是 control，Tag 是 label |
| 計數 / 狀態指示器（不可互動）| `Badge`(`../Badge/badge.spec.md`) | Badge 是純視覺 indicator(count / status dot),Chip 是 selectable control |
| 輸入框裡已選的值（收件人）| `Combobox`（一般選項）/ `PeoplePicker`（人）| 那些是 input 內的 token，不是獨立選擇器 |
| 只列出已套用的篩選條件、可以逐個移除 | `Tag` + `onRemove` | 條件在別處選，這裡只顯示和移除（見「為什麼不支援 dismiss X」）|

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

- Slot 間 `gap-1`(4px)、標籤 `px-1`,與 Button 一致;圖示固定 16(Chip 只有一個 size)
- Suffix wrapper `<span className="inline-flex items-center gap-1">`，與 Button 一致

**支援的 slot**：
| Slot | 說明 |
|---|---|
| `startIcon` | `LucideIcon`，最多一個 |
| `badge` | 通常是計數指示器（「React 24」「進行中 3」）|
| `endIcon` | 點下去會展開更多的少見情境(例:`ChevronDown` 開 popover 選子分類),**只用在 `assist`**(它是按鈕、沒有選中外觀)。篩選列上「點開挑一個值、挑了要看得出來」的不用 Chip,用 `Select` / `Combobox`。箭頭 10px、線粗同 16px 主圖示、跟字同色(`../Button/button.spec.md`「下拉箭頭的尺寸」) |

**不支援**：`danger` / `loading` / `pressed` / `asChild` / `iconOnly` / `dismiss` — 這些是其他元件的職責，混進 Chip 會模糊邊界。

### 為什麼不支援 dismiss X

Filter chip 的「移除這個 filter」已由「再點一次 deselect」承擔;再加 X,同一個動作就有兩個入口。(Material 3 的 filter chip 有可選的 `removable` 尾端移除鈕 <https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/docs/components/chip.md#L252-L255>,本 DS 不採。)

**需要 dismiss 的情境** = active filter token / 使用者輸入 token，那是 Input chip 的語意（可編輯的走 `Combobox` / `PeoplePicker`，只列出已套用條件的走 `Tag` + `onRemove`），不是 Filter chip。

### 為什麼不需要 checkmark-on-selected

Material 3 的 filter chip 選中時會把 startIcon 換成 `Check`([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/chips/internal/filter-chip.ts#L72-L79))。我們不做:**primary border + text(底色維持 surface 不變)**已經表達選中,再加圖示是冗餘信號。

---

## Size — 只有一種

Chip **只有一個 size** = `h-field-sm`(md density 28px / lg density 32px),不暴露 size prop:使用場景(filter bar、tag panel)密度都相同,多 size 只會擴張 API 與組合分歧。

用 `--field-height-sm` 而不另立 token,是為了跟 Button / Input 的 density 節奏一致;將來要跟 form 高度解耦再新增 `--chip-height`。

## 長標籤(2026-12-01,BL-146)

標籤**單行**,chip 最寬 = 所在容器(`max-w-full`);放不下時標籤截斷(尾端省略號),**截斷了才**用 Tooltip 補全完整標籤(`../Tooltip/tooltip.spec.md`「何時用」的「截斷文字」那一條)。沒截斷時畫面與行為不變。

- **觸發與量測**:觸發點 = 整顆 chip(滑過與鍵盤聚焦都出),量測點 = 標籤 —— 同 Tag(`../../patterns/element-anatomy/truncated-text.tsx` 檔頭)。
- **最寬為什麼是容器寬**【AI 推導】:要的就是「不撐破」,沒有既有的 chip 最寬值,不另訂數字。起因 = AgentMessage 附件的長檔名撐破使用者泡泡。閘 `scripts/gates/browser/agent-message-overflow-invariant.mjs`。
- **恆包的 Tooltip 不得改到選中樣式**:filter chip 選中那顆仍是 `data-state="on"`、框與字 = primary。Tooltip 觸發點經 Slot 合併進來的 `data-state` 由 `../../lib/toggle-under-tooltip.tsx` 丟掉(Radix Toggle 把 props 展開在自己的記號之後,不丟會被蓋成 `closed`,選中與未選同色;同閘 E 格)。

---

## State

每種狀態的樣式:

| State | 樣式 |
|---|---|
| **Default** | `bg-surface border-border text-fg-secondary`(未選文字用 neutral-8,同 SegmentedControl / Tabs 未選;hover 才轉 `text-foreground`)|
| **Hover**(未選)| `hover:border-border-hover hover:text-foreground`(border 加深一階,同 Input / SegmentedControl)|
| **Selected** | `border-primary text-primary`,底色維持 `bg-surface`(同 SegmentedControl)|
| **Hover(選中之上)** | `border-primary-hover text-primary-hover` —— 同色相升 hover 階,**不用** neutral 灰底([Ant 同派](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/style/index.ts#L99-L104))【AI 推導,BL-269】 |
| **Disabled** | `cursor-not-allowed text-fg-disabled`,border 維持 `border-border`。正停在上面的那一個被停用:焦點留著(`../../../ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」) |
| **Disabled × Selected** | disabled 全滅:`border-border text-fg-disabled`(M24 state > emphasis,同 Checkbox 已勾 + 停用)|
| **Disabled + 原因**(assist,`disabledReason`)| 長相同 Disabled;不轉原生 `disabled`:Tab 停得到、按了不做事、滑過或聚焦出 Tooltip 說原因(標籤截斷時完整標籤一行、原因一行)、讀屏念原因。規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「單獨的按鈕與 assist chip」;filter 分支不適用 |

選中色 = 系統選中 canonical(semantic.css「選中狀態」段 SSOT),跟 SegmentedControl / Tabs underline 同一套 **primary base** token:持續選中站 base,hover 階專屬瞬時態(2026-07-06 自 primary-hover 改 base;原記 user 拍板〔UD-J25〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)。**❌ 選中態不得用 primary-hover**。

---

## ChipGroup — filter 分支必須在群組內

filter Chip **不可單獨使用**,必須放在 `<ChipGroup>` 裡(結構同 SegmentedControl / RadioGroup)。assist 分支是按鈕語意,獨立使用、不進 ChipGroup。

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

Chip 的 overflow 處理有三種模式(細節見「Overflow 三種模式」;該換行、橫捲還是別的做法 → `../../patterns/horizontal-overflow/horizontal-overflow.spec.md`「一排東西放不下時怎麼辦」):

| Layout | 行為 | 何時用 |
|---|---|---|
| `wrap` ★default | 塞不下時換到下一排 | 大多數情況（filter panel / tag cloud） |
| `scroll` | 單行、水平滾動，邊緣 fade mask 指示還有內容 | Toolbar / header filter 必須單行 |
| `menu` | 單行水平捲動;dropdown(`ChevronDown` trigger)永遠列出全部 chip(show-all navigator)| 單行且需要完整選項可見（ListView toolbar）|

**跟別的東西排在一起**(跟標題同一排、靠右、置中、直排靠一側):三種 layout 與單獨的 assist chip 都一樣,分到多寬就在那個寬裡換行、捲動、收進選單或截斷,不凸出外層。同一排誰先讓照 `../../patterns/action-bar/action-bar.spec.md`「七、空間不足時的降級」的「自己會收的一排」那一列,單獨一顆也是【AI 推導 2026-12-27】。閘 `scripts/gates/browser/overflow-reveal-selected-invariant.mjs`(`beside` 組)。

**`scroll` / `menu` 放進有內距的容器**:容器左右那一份內距改由 ChipGroup 的 `className` 帶 —— `className` 加在被捲的內容上(`chip.tsx` ScrollChipGroup / MenuChipGroup);`menu` 右邊接 ⌄,只搬左邊。容器怎麼讓出那一份、為什麼 → `../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界(留白放進捲動內容)」。

---

## Overflow 三種模式

### wrap — 預設

塞不下時換到下一排;filter panel 裡 chip 數量不定時用這個。

### scroll — 滾動 + fade mask + scroll arrows

- 外層 `overflow-x-auto`、藏捲軸(`[scrollbar-width:none] [&::-webkit-scrollbar]:hidden`);邊緣用 `mask-image: linear-gradient(...)` 漸變透明:哪一側還有內容就在哪一側淡出,不可滾動時沒有 mask。
- **左右 scroll arrow buttons**:哪一側還有內容就顯示哪一顆,點一下捲 80% 容器寬(smooth)。為什麼一定要有 → `../../patterns/horizontal-overflow/horizontal-overflow.spec.md`「`scroll` 與 `menu` 共用的做法」。
- **選到就露出來**:點一下 chip(含半露的那一顆)、鍵盤方向鍵移動焦點、容器尺寸改變 → 剛動到的那一顆**置中**,兩端到底時夾住(對齊 B;契約與 user 原話見 `horizontal-overflow.spec.md`「選到就露出來」,這裡不重述)。
- **淡出用遮罩、不用漸層色塊**:理由見 `../../patterns/horizontal-overflow/horizontal-overflow.spec.md`「`scroll` 與 `menu` 共用的做法」。

### menu — 水平捲動 + show-all navigator dropdown

採 **show-all navigator** pattern:不算哪些 chip 溢出,永遠把全部 chip 列在 dropdown 裡。所有 chip 都正常渲染在水平捲動容器裡(不套 `invisible` / `visibility:hidden`,Radix ToggleGroup 的 a11y 照常),邊緣淡出。

- **捲動區撐到 ⌄**:⌄ 緊接捲動區,捲動中的 chip 一路捲到 ⌄ 左緣才被切;最後一顆 chip 到 ⌄ 的距離 = chip 之間的 `gap-2`(8px),放在捲動內容尾端(通用規則 `../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界(留白放進捲動內容)」)。
- 容器可捲動時(`canScroll`),右側畫 `<OverflowMenuTriggerButton />`(Tabs menu 同一個零件,見 `horizontal-overflow.spec.md`)。
- 點開是 DropdownMenu,列**全部 chip**(只列文字,不帶 chip 的圖示與數字):多選(`type="multiple"`)是 `DropdownMenuCheckboxItem`,checked 跟 ChipGroup 當前 value 同步;單選(`type="single"`)是 `DropdownMenuItem` + `selected`(選中底色、選了就關,同 Tabs 溢出選單)—— 依 `../../patterns/element-anatomy/item-anatomy.spec.md` 規則 B「選擇語意必須對應指示器視覺」。
- 點 menu item = 呼叫 ChipGroup 的 `onValueChange`,可見的 chip 與選單的勾選一起更新。
- **整排停用**(ChipGroup `disabled`):選單項跟可見的 chip 一起停用,不能從選單改選取;⌄ 照常打得開,看得到全部選項【AI 推導】。
- 用 Fragment 包起來或條件渲染的 chip 逐一列進選單,跟可見的那一排相同(`lib/flatten-children.ts`)
- **選到就露出來**:同 scroll 模式,多一個觸發 —— 從選單選取。

**鍵盤有兩條路,同時可用**:Tab 進 ChipGroup 後用方向鍵在所有 chip 之間移動(焦點移到的 chip 由 `useRevealSelected` 置中);或 Tab 到 ⌄ 用選單。

**讀屏名稱(`labels`,2026-11-29)**:⌄ 與左右箭頭可換字,I18nProvider key = `chip.*`,⌄ 預設「選項選單（共 N 個）」;形狀、取值順序、箭頭預設字見 `../../patterns/horizontal-overflow/horizontal-overflow.spec.md`「元件」的「讀屏名稱換字」。

**menu 模式需要 controlled ChipGroup**:選單項透過 `onValueChange` 改選取,所以要傳 `value` + `onValueChange`;只給 `defaultValue` 時選單跟 chip 無法同步(dev 模式警告)。

**RTL**：不支援；全域 LTR-only compatibility contract 見 `packages/design-system/README.md#compatibility-matrix`。本元件的 `scrollLeft` / fade / arrow physical-direction 限制不在此重複建立第二決策。

---

## 一排 assist chip(訊息附件以外)

**決策**:user 2026-11-26 第七輪決策卡 E2 選「A:照附件列同一套寫進 chip 規格,閘放行」。

一次給好幾個可點的動作、又不是訊息附件時(例:文件頁上方給智慧代理的快捷建議「摘要這份報告 / 列出待辦事項 / 草擬回覆 / 翻成英文」),一排 assist chip 照附件列同一套寫:

- **會換行的一排**:寬度不夠就換到下一排(`flex flex-wrap`),同附件列;最長的一顆也不凸出外層(`ul` 帶 `min-w-0 max-w-full`、`li` 帶 `max-w-full`,放不下時照上面「長標籤」截斷);不水平捲動、不收進選單(`wrap` / `scroll` / `menu` 是 ChipGroup 的 layout,assist 不進 ChipGroup)。
- **間距 4(`gap-1`),上下左右同值**:與 AgentMessage 附件列同一個值,主人是 `../AgentPanel/agent-panel.spec.md`「4. AgentMessage(訊息)」附件列那一句(2026-09-02 user 拍板,原話見該句);不是 ChipGroup filter 的 `gap-2`。
- **語意清單**:`<ul role="list">`,每顆 chip 一個 `<li>`,讀屏先念出這是幾個項目的清單【AI 推導:依 E2 判定建議的做法(乙)】。`role="list"` 要明寫:Tailwind Preflight 拿掉清單符號後,VoiceOver 不把它當清單念(Tailwind 文件「Unstyled lists are not announced as lists by VoiceOver.」[來源](https://tailwindcss.com/docs/preflight#lists-are-unstyled))。
- **不新增容器元件**:直接寫 `ul` / `li` 包 `<Chip variant="assist">`。AgentMessage 附件列本身的結構不在這次範圍,不改。

```tsx
<ul role="list" className="flex min-w-0 max-w-full flex-wrap gap-1">
  {suggestions.map((suggestion) => (
    <li key={suggestion.id} className="max-w-full">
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
- ❌ 一排 assist chip 用 `div` 手刻、或自訂間距 —— 照「一排 assist chip(訊息附件以外)」寫 `ul role="list"` + `li`、`gap-1`
- ❌ 用 `danger` / `loading` / `pressed` / `asChild` / `iconOnly`、加 dismiss X —— 不支援;要移除的 token 用 Tag / Input chip(「為什麼不支援 dismiss X」)
- ❌ 手動改 `data-state` 或 `aria-pressed` / `aria-checked` —— 由 Radix 管理
- ❌ 把 Chip 塞進 Field 當 form control —— 規模語意不對,用 SegmentedControl
- ❌ Menu 模式搭配 uncontrolled(只給 `defaultValue`)—— TS 不擋,但選單的勾選會失效

## 設計規格 story 結構

Chip 的決策維度 = selection type(`single` / `multiple`)× layout(`wrap` / `scroll` / `menu`)× overflow,由 `Inspector` 與設計原則 `LayoutRule`(換行 / 捲動 / 選單)覆蓋;`ColorMatrix` 展示 default / hover / selected / disabled 的 bg / border / text / icon token(值照「State」表)。

---

## 相關

- Button (`button.spec.md`) — Chip 內部結構對標的來源
- SegmentedControl (`segmented-control.spec.md`) — compact 連體單選變體
- Tag — 純顯示 / dismissible tag
- `horizontal-overflow` pattern (`patterns/horizontal-overflow/horizontal-overflow.spec.md`) — scroll / menu 模式的共用零件與「選到就露出來」,Tabs 也用同一套
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/chip.md`

## A11y 預設

**ARIA / Pattern**:繼承 Radix `toggle-group` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/toggle-group#accessibility)。

**名稱**:ChipGroup 若放在 `<Field>` 裡(一般不放,見「禁止事項」),群組名稱自動接 `FieldLabel`(`aria-labelledby` = `fieldCtx.labelId`,同 RadioGroup;`../Field/field-controls.spec.md`「Focus 行為」:選項群組靠 `aria-labelledby` 命名);自己給了 `aria-label` / `aria-labelledby` 就用自己的。不在 Field 裡時由使用端給 `aria-label`。

**Keyboard 行為**:

- Tab — 進入整組 chip（整組只有一個 Tab 停留點）
- ←/→、↑/↓ — 在組內 chip 之間移動焦點
- 怎麼排只看 `layout`:收到 `orientation` 當沒收到,排法與方向鍵都不變【AI 推導 2026-12-28】
- Tab（再按一次）— 離開整組
- Enter / Space — 切換選取

**Focus**:整組 chip 採 roving tabindex——Tab 進入整組、方向鍵在組內移動焦點、再按 Tab 離開整組(**非** focus trap)。focus-visible 時顯示全域 `:focus-visible` 外描邊(往外,幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」;元件不寫任何 class)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `badge.spec.md`
- `pagination.spec.md`
- `tag.spec.md`
