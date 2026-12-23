# SSOT 消費 canonical — 哪件事的正本在哪

AGENTS.md `# SSOT 消費 canonical` 與 meta-patterns M29 用的對照表。動版面、元件或 token 之前,先在這裡找到正本去讀;表上沒有 → grep `*.spec.md` 找,找到後加一列。大改一輪結束,逐列核對跟正本還一致,不一致以正本為準。

## 視覺決策 → 必查清單(完整)

一列只寫正本、一句話、誰在守;規則內容住正本。元件、pattern、token 的路徑都在 `packages/design-system/src/` 底下,`references/` 是 `packages/design-system/ds-canonical/references/`。「—」= 沒有機器在守,只能照讀。`scripts/` 開頭的檢查都是 DS repo 專用;使用端照正本做,靠 `npm run governance:check` 與隨套件附的 hook。

| 要決定的事 | 正本 | 記住這一句 | 誰在守 |
|------|------|------|------|
| **元件選擇**(這該用哪個既有元件?) | `references/build-ui-canonicals.md` 對照表 + 近親元件 spec | 先 `ls packages/design-system/src/{components,patterns}/` 看一次 | — |
| **用既有元件時的 variant / size / emphasis** | 該元件 `spec.md` 的 variant / size / emphasis 表 | 照原則明寫,不吃 cva 預設、不靠截圖事後補抓(例:`components/Button/button.spec.md` 的 CTA 必明寫 `variant="primary"`) | — |
| **Token / 值**(高度 / 顏色 / 字級…) | 對應的 `tokens/{name}/*.spec.md` + `tokens/README.md` | 依用途選語意色;禁 primitive 色名作 utility | 色名 utility:`check_opacity_token_usage.sh`;直接讀原料變數:`check_naming_and_abstraction.sh` D.3 |
| **Padding / 間距** | 該放在哪一層 → `references/ui-dev-rules.md`「Padding source 分層規則」;用哪一級 → `tokens/layoutSpace/layoutSpace.spec.md`;表單欄位之間 → `components/Field/field-group.spec.md` | 先分是區域還是元素、有沒有邊界;元素之間只看親疏三級 | 寫死的數字:`check_layout_space_magic_numbers.sh` |
| **列的結構**(prefix / content / suffix) | `patterns/element-anatomy/item-anatomy.spec.md`(Family 1+2);對齊哪條線 → `patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」;後面的東西放哪 → `patterns/element-anatomy/row-suffix.spec.md`「列後面的東西:三個位置」 | icon / avatar / checkbox 包在 `<ItemPrefix>`,尾端包在 `<ItemSuffix>`,不手刻格子 | `check_pattern_invariants.sh` C.4 |
| **連續 item list wrapper gap** | `patterns/element-anatomy/item-anatomy.spec.md`「連續 item 貼邊合法性」;元件自己的值 → 該元件 spec「List wrapper canonical」 | 一直是獨立卡片 / 膠囊 → 一定有間距;一直貼平 / 透明 → 0 | — |
| **視覺容器 breathing**(自建或 override 帶 bg / border / shadow 的 div) | `patterns/element-anatomy/element-anatomy.spec.md`「視覺容器 breathing invariant」 | 有視覺邊界的容器一定有內距,由父容器負責,子元件 `w-full` 不變 | — |
| **名字 ↔ 說明的間距**(2px) | `patterns/element-anatomy/item-anatomy.spec.md`「兩種閱讀模式」 | 用 `<ItemContent label description>`,或 `mt-[var(--item-gap-label-desc-<mode>[-lg])]`;兩種都不用要在 spec 寫理由 | — |
| **Inline action**(X 關閉 / 清除 / 更多) | `patterns/element-anatomy/inline-action.spec.md`「Dismiss canonical — X close only」「多個 Inline Action 並排」;用哪個 icon → `references/props-naming.md`「常用 icon canonical」 | 關閉用的 X 先看位置:浮層右上角是 `<Button iconOnly dismiss>`,欄位或 Tag 裡才是 Inline Action;並排的間距一律 `gap-2` | `check_pattern_invariants.sh` C.2 |
| **DataTable 格子裡的按鈕** | `patterns/element-anatomy/inline-action.spec.md`「Real case 表」裡「DataTable body cell internal」開頭的兩列(internal 在這裡指格子裡面,不是 internal 元件) | 編輯態欄位自帶的 → Inline Action(跟著欄位);檢視態滑過才出現的 → 無框的 24 圖示鈕,一格最多兩顆,第三顆起收進「⋯」選單 | — |
| **按鈕排列 / 群組 / 分隔** | `patterns/action-bar/action-bar.spec.md` | 工具類按鈕永遠在最右側;工具列用公開的 `<Toolbar>`、小尺寸,表單與對話框的按鈕用中尺寸 | — |
| **Header**(高度 / 選型 / 底線 / 內距 / tabs / X 尺寸) | `patterns/header-canonical/header-canonical.spec.md`「Chrome header 選型 canonical」「跨家族共同視覺契約」「tabsSlot 連動」 | 先走決策樹選固定高還是內距撐高;固定高用 `--chrome-header-height`(`tokens/uiSize/uiSize.spec.md`) | — |
| **浮層 header / body / footer** | `patterns/overlay-surface/overlay-surface.spec.md`;標題字級與 X 尺寸 → `patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Overlay title typography canonical」「Chrome dismiss size canonical」 | 標題:modal 16、非 modal 14 | — |
| **Icon 選擇 / 尺寸** | `references/props-naming.md`「常用 icon canonical」;`references/ui-dev-rules.md`「Icon size 來源分層規則」 | 尺寸從元件的 slot 來,不自己填 | — |
| **捲動** | 一般 → `components/ScrollArea/scroll-area.spec.md`;刻意藏捲軸 → `patterns/horizontal-overflow/horizontal-overflow.spec.md`;DataTable → `components/DataTable/data-table.spec.md`「捲軸(pinned header / column + scroll canonical)」 | DataTable 自己一個捲動盒,表頭與釘選都在盒裡,不需要同步捲動位置 | 元件裡的 raw `overflow-auto`:`packages/design-system/ds-canonical/hooks/lib/_token_hygiene.sh` Check 5 |
| **狀態視覺**(selected / disabled / hover / focus) | 列 → `patterns/element-anatomy/item-anatomy.spec.md`「選擇 / 狀態視覺規則」;欄位的框 → `components/Field/field.spec.md`「Field state machine SSOT」;按鈕開著浮層 → `patterns/element-anatomy/inline-action.spec.md`「Overlay trigger canonical」 | 欄位:除了錯誤,聚焦蓋過其他狀態;自己的浮層開著 = 維持聚焦的框;表格格子裡的欄位(`variant="naked"`)以格子當外框,不另寫一圈 | `check_field_family_invariants.sh` A.3 + `scripts/gates/browser/field-open-border-invariant.mjs`(DS repo 專用) |
| **欄位檢視 / 編輯的內容位置** | `components/Field/field-controls.spec.md`「Field 框架地圖」 | 表格格子裡:檢視與編輯的字在同一個位置;格子以外:檢視去掉外框與左內距,值齊標籤左緣 | `scripts/gates/browser/reading-context-invariant.mjs`(DS repo 專用) |
| **空值顯示** | `components/Field/field-controls.spec.md`「null / undefined 值」+ `useFieldEmptyDisplay()` | 半形 `-`(U+002D),停用一律畫它;可編輯的表格格子留空;可編輯的表單走 placeholder;一律經 hook,不直接引用 `EMPTY_DISPLAY` | `check_field_family_invariants.sh` A.6 |
| **拖曳** | `references/drag-canonical.md` + `lib/drag-visual.ts` | 落點線與拖曳影像只用共用模組,元件不另造 | 播報:`scripts/gates/browser/drag-announcement-invariant.mjs`(DS repo 專用) |
| **滑過時變不變、點得到的範圍多大** | `references/hit-area-canonical.md`「滑過原則」 | 滑鼠停在哪裡只要有變化,在那裡按下去就要打到它 | 各元件自己的瀏覽器檢查(例:`scripts/gates/browser/agent-fab-hit-area-invariant.mjs`,DS repo 專用) |
| **鍵盤游標:誰能移動、長什麼樣** | `references/focus-canonical.md` | 規則一管誰能移動,規則二管長什麼樣 | `scripts/gates/static/focus-geometry-invariant.mjs`(DS repo 專用)、`scripts/gates/browser/virtual-cursor-modality-invariant.mjs`(DS repo 專用) |
| **一串東西怎麼用鍵盤走、浮層的 Tab 與 Esc、刪掉一項之後焦點去哪** | `references/keyboard-model-canonical.md`(先看最上面的對照表) | 預設每個可操作的東西各一站;兩種理由符合一種才收成一站 | `scripts/gates/static/composite-role-keyboard-invariant.mjs`(DS repo 專用)、`scripts/gates/browser/escape-and-focus-contract-invariant.mjs`(DS repo 專用) |
| **要告訴使用者一件事,用哪一種**(Alert / Toast / Empty / 欄位錯誤文字 / Dialog) | `components/Alert/alert.spec.md`「與 Toast / Notice 的分界」 | 由上往下問,第一個「是」就用那一種 | — |
| **疊放順序(z-index)** | `tokens/elevation/elevation.spec.md`「疊放順序」 | 全 DS 唯一一張層級表 | `scripts/gates/browser/layer-order-invariant.mjs`(DS repo 專用) |
| **AppShell 四區版面**(Menu / Main / Right panel / AI agent:誰並排、誰浮層、誰暫藏、可拉上限) | `components/AppShell/app-shell.spec.md`「版面規則(Menu / Main / Right panel / AI agent)」+ 可執行版 `components/AppShell/layout-model.ts` | 依 Right panel → AI agent → Menu 安排已開啟的面板,每次只看最小寬,見同段「3. 誰並排 —— 放得下就並排,沒有任何固定門檻」;所有並排面板都拉到上限時 Main 剛好剩最小寬(依據是 user 2026-10-14 的版面規格,逐字稿 DS repo 專用:`governance/planning/2026-10-14-app-shell-layout-user-spec.md`) | DS repo 專用:`scripts/tests/test-app-shell-layout-model.mjs`、`scripts/gates/browser/app-shell-layout-invariant.mjs` |
| **內容最大寬**(主區 / 右側面板裡要最大寬的一整塊內容,不分種類) | `components/WidthContainer/width-container.spec.md`「版面規則」 | 內容寬 = min(maxWidth, W − 2 × loose);最大寬只由使用端給數字,不包 = 填滿 | `scripts/gates/browser/header-content-sides-invariant.mjs` 版心段(DS repo 專用) |
| **左右兩塊並排放不下時** | `components/Columns/columns.spec.md`「版面規則」 | 門檻 = 2 × 240 + loose;看放兩塊的那一區自己的寬,不看視窗 | 同上一支的並排段;產品端 `check_consumer_code_quality.sh` 擋寫死各占一半 |
| **Variant / prop / 尺寸參數命名** | variant 值 → 既有元件 `variant=` 值 grep + `references/naming-conventions.md`「三重 test(全過才採納)」;prop 名與寬高 → `references/props-naming.md`「怎麼替一個 prop 取名」「尺寸參數」 | 撐滿 / 跟內容只准 `width="fill"` / `width="hug"`;數字一律 px;是上限就叫 `max*`;`size` 只當檔位 | `scripts/gates/static/sizing-props-invariant.mjs`(DS repo 專用) |
| **包一層的元件怎麼收選項**(SelectOption / MenuItemProps 等) | `components/SelectMenu/select-menu-option.ts` 的 `SelectMenuOption` 與唯一轉換 `toSelectMenuOption`;Select、Combobox 的選項型別 extends 它,PeoplePicker 經 `personToSelectOption` 轉成 `SelectOption` | 外層型別必 `extends` 內層,內層收的欄位全部往下傳(M30) | `check_wrapper_primitive_schema_drift.sh` |

改元件或版面結構時,`check_ds_anchor_preflight.sh` 會查這次對話有沒有讀過正本,沒有就擋。

## 強制 Checklist — 新 tsx 檔 top-of-file 註解

新元件 / 新 feature 的 tsx 開頭**必須**有註解段落;新建的 production tsx 少了「── 消費的 SSOT ──」段,`check_ssot_header_declaration.sh` 會擋:

```tsx
/**
 * {Component} — {定位一句話}
 *
 * ── 定位 ──
 * {...}
 *
 * ── 實作基礎 ──
 * 消費:{List components / primitives used}
 * 對應 pattern:{patterns/xxx}
 *
 * ── 消費的 SSOT ──
 * - components: [Button, Input, ItemInlineAction, ...]
 * - patterns: [item-anatomy, action-bar, overlay-surface]
 * - tokens: [--layout-space-loose, --chrome-header-height, --field-height-md]
 * - spec refs: {近親 spec 清單}
 */
```

## 禁止:隱性自創

下列行為等同自創(就算沒宣告新命名):
- 自寫 `h-14` / `h-12` 等 chrome 高度(應用 `--chrome-header-height` token)
- 自寫 `gap-3` 當 toolbar 按鈕群 gap(應查 `patterns/action-bar` canonical)
- 自寫 `<button aria-label="Close"><X /></button>` 作 dismiss(浮層右上角用 `<Button iconOnly dismiss>`,欄位或 Tag 裡用 `ItemInlineAction`)
- 自寫 Row `<div><Icon /><span>label</span><Button /></div>`(應用 `<MenuItem>` + slot)
- 自訂 Input `variant="custom-name"` 未先 grep 既有 variant 值
- 在 Toolbar 用 `<input className="bg-transparent border-0 ...">`(應用 `<Input size="sm" width="hug">`)
