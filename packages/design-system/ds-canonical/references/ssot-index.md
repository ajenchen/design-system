# SSOT Index — High-risk interface ownership map

**Purpose**:per codex round 5 (e) — 設計提案前必查本 index 找 owner,再 grep spec verify。
避免 round 1-4 反覆「沒查就提案 → 提錯 owner → user 糾 → 再來」的 loop。

**Usage**:
1. 動視覺 / 結構前 → grep 本 file 找該 interface 是否列管
2. 命中 → 跳 owner spec 查 canonical sentence + 看 conflicting code 嗎?
3. 沒命中 → grep `*.spec.md` 找 anchor,**找到後加進本 index**(防下次再漏)

## High-risk interfaces

| Interface | Owner spec | Canonical sentence | 誰在守 |
|---|---|---|---|
| **DataTable body cell internal indicator**(view endAction / clear / edit indicator) | `data-table.spec.md`「Body cell internal」row + `inline-action.spec.md`「DataTable body cell internal」row | 「Body cell internal = Field family endAction(自動繼承)」「Field view 元件已對齊」 | — |
| **Field naked variant state ring**(hover / focus / 自己的浮層開著 / error) | `field-wrapper.tsx` cva compoundVariants(v13.3)+ `field.spec.md`「Field state machine SSOT」段(每一態的框色只寫在那張表,本列不重述) | 「SSOT 在 field-wrapper.tsx 三 compoundVariant — 改一處全 control + cell + variant 跟動」 | — |
| **Row prefix/suffix slot**(`<ItemPrefix>` / `<ItemSuffix>`) | `patterns/element-anatomy/item-anatomy.spec.md`「Prefix 垂直對齊:`items-start` + `h-[1lh]` wrapper」 | 「prefix(icon / avatar / checkbox / indicator)包在 **`<ItemPrefix>`**(一行高格子 `line-slot shrink-0`,錨線 = label 一行)」(原則正本 = `element-anatomy.spec.md`「第一行中線」) | `check_pattern_invariants.sh` C.4 |
| **Inline action gap**(ItemInlineAction sibling spacing) | `patterns/element-anatomy/inline-action.spec.md`「多個 Inline Action 並排」段 | 「inline-action 跟 sibling gap 必 = `gap-2`(8px)」 | `check_pattern_invariants.sh` C.2 |
| **Drag visual**(drop indicator / drag overlay) | `lib/drag-visual.ts`(2026-05-06 v14.5)+ `tree-view.spec.md`「Drag and Drop」(**視覺** 那一條) | 「TreeView 是 DS 內最早 codified 的 drag canonical,DataTable row drag + column reorder 都 inherit via drag-visual.ts SSOT module」 | — |
| **Color tokens**(primitive vs semantic) | `tokens/color/color.spec.md`(架構流派定位)+ `tokens/color/semantic.css` | 「禁 primitive 色名作 utility,用 semantic alias」 | `check_naming_and_abstraction.sh` D.3 |
| **Layout space**(region/element + 親疏三級) | `tokens/layoutSpace/layoutSpace.spec.md` v6(原 memory `feedback_layout_v6_canonical.md` 已 retire) | 「region/element + bounded/unbounded + 親疏三級」 | — |
| **DataTable scroll**(捲動盒 + 表頭與左右釘選) | `data-table.spec.md`「捲軸(pinned header / column + scroll canonical)」+「三、三區域架構」 | 「scrollLeft 只有一個,不需要同步」 | — |
| **Cell view vs edit content position**(picker offset) | `field-controls.spec.md`「Field 框架地圖」段 + `data-table.spec.md`「Body cell internal」row | 「Field control view + edit 共用同 wrapper geometry(Model A:view×default = edit 幾何減 chrome,保留 px/py)」 | — |
| **Field state machine focus dominates + 欄位自己的浮層開著**(v13.3;開著那一條 2026-11-12) | `field.spec.md`「Field state machine SSOT」段(唯一出處)+ `field-wrapper.tsx` cva compoundVariants + 記號 `data-field-open` 的唯一寫入者 `lib/composite-field-focus.ts` + `check_field_family_invariants.sh` A.3 + 瀏覽器閘 `scripts/gates/browser/field-open-border-invariant.mjs` | 「focus dominates everything — 除 error」「欄位自己的浮層開著 = 維持聚焦的框」(只認欄位自己寫的記號,不認 Radix 通用的 `data-state`;按鈕類觸發不歸這裡,見 `inline-action.spec.md`「Overlay trigger canonical」);naked 不寫平行 outline ring | `check_field_family_invariants.sh` A.3 + `scripts/gates/browser/field-open-border-invariant.mjs` |
| **Protected solo workflow**(1 chat = 1 branch + 1 PR / required CI / standing engineering delegation) | `infra/governance/release-workflow.json` + `feedback_solo_dev_workflow.md` + AGENTS.md「# Git / release canonical」 + `packages/design-system/ds-canonical/skills/standard-release/SKILL.md` | 規則全文(五步、1.5 發版同意閘、禁止清單)只住 `packages/design-system/ds-canonical/skills/standard-release/SKILL.md`(AGENTS.md「# Git / release canonical」只留 1 chat = 1 branch + 1 PR 與一句指向;機器正本 `infra/governance/release-workflow.json`),本表不重述 | `check_solo_workflow.sh`(擋不到的情況列在檔頭)+ GitHub ruleset |
| **Wrapper-vs-primitive schema unify**(SelectOption / MenuItemProps 等) | `SelectMenu/select-menu.tsx` SelectMenuOption + `Combobox/combobox.tsx` extends + `PeoplePicker/people-picker.tsx` extends | 「wrapper API schema 必 `extends primitive`,wrapper 內部 mapping 必 forward 全 primitive surface field(M30)」 | `check_wrapper_primitive_schema_drift.sh` |
| **空值顯示符號 + 分流**(empty value display) | `field-context.ts` `useFieldEmptyDisplay()`(分流 hook)+ `field-wrapper.tsx` `EMPTY_DISPLAY = '-'`(半形常數)+ `field-controls.spec.md`「null / undefined 值」段 | 「符號 = 半形 hyphen `-`(U+002D),**非**全形 em dash;`surface==='table-cell' && isEditable ? '' : '-'`;可編輯 form edit 走 native placeholder。全 Field family 空值渲染必經 hook,consumer 禁直引 `EMPTY_DISPLAY`」 | `check_field_family_invariants.sh` A.6 |
| **AppShell 四區版面**(Menu / Main / Right panel / AI agent:誰並排、誰浮層、誰暫藏、可拉上限、寬度紀錄、水平捲動、細列、浮層 Esc) | `components/AppShell/app-shell.spec.md`「版面規則(Menu / Main / Right panel / AI agent)」+ 可執行版 `components/AppShell/layout-model.ts` | 「依 Right panel → AI agent → Menu 安排;每次只看最小寬,放得下就並排」「所有並排面板拉到上限時 Main 剛好剩最小寬」「沒有任何固定門檻」(user 2026-10-14 規格,逐字 `governance/planning/2026-10-14-app-shell-layout-user-spec.md`) | `scripts/tests/test-app-shell-layout-model.mjs` + `scripts/gates/browser/app-shell-layout-invariant.mjs` |
| **尺寸參數命名**(寬 / 高 / 上下限 / 檔位:`width` / `height` / `min*` / `max*` / `size`) | `ds-canonical/references/props-naming.md`「尺寸參數」(唯一住處)+ 欄位家族落地 `components/Field/field-controls.spec.md`「寬度軸(width: fill / hug)」 | 「撐滿 / 跟內容只准 `width="fill"` / `width="hug"`;數字一律 px;是上限就叫 `max*`;`size` 只當檔位」 | `scripts/gates/static/sizing-props-invariant.mjs` |
| **內容最大寬**(主區 / 右側面板裡要最大寬的那一整塊內容 —— 不分種類,表單、設定頁、文件文章等 —— 要多寬、怎麼對齊) | `components/WidthContainer/width-container.spec.md`「版面規則」(AppShell / FieldGroup / layoutSpace 規則 1 只留指標) | 「內容寬 = min(maxWidth, W − 2 × loose)」;最大寬只由使用端給數字、不包 = 填滿;浮層裡的表單預設跟著浮層寬,浮層裡比浮層窄很多的一頁放進 body(body 已給兩側 loose,它不再加,BL-630) | `scripts/gates/browser/header-content-sides-invariant.mjs` 版心段 |
| **左右兩塊並排放不下時**(一個區塊裡並列的兩塊內容:那一區夠寬並排、不夠上下排) | `components/Columns/columns.spec.md`「版面規則」(WidthContainer「沒有下限」那一條與 AppShell 版面規則 §8 只留指標) | 「**門檻 = 2 × 240 + loose**(標準密度 496、寬鬆 504)」;判斷看放兩塊的那一區自己的寬、不看視窗;每塊下限 240 只住 `lib/content-block-width.ts`(與側欄 / 右側面板最小寬同一個值) | 同上一支的並排段;產品端 `check_consumer_code_quality.sh` 擋寫死各占一半 |
| **疊放順序(z-index)** | `tokens/elevation/elevation.spec.md`「疊放順序」 | 「全 DS **唯一一張**層級表」 | `scripts/gates/browser/layer-order-invariant.mjs` |

## How to maintain

- 新 interface 第一次 surface → 加進本 index
- 一列只寫 owner、一句話、誰在守;規則內容與改版經過住 owner spec,不寫進本表
- 重大 round 結束 → 逐 row 反 grep owner spec/code 驗仍一致(目前沒有任何 Phase A 必讀清單列本檔,也無專屬 audit dim 機械化)

## 與 hook 關係

- `check_ds_anchor_preflight.sh`(live,P0 BLOCKER exit 2,2026-07-07 升級)— 偵測 production tsx / apps consumer 內 DS primitive wrap 而無 canonical read trace → block;bypass `GOVERNANCE_BYPASS_DS_ANCHOR=1`(audit-logged)
- `check_field_family_invariants.sh` A.3 — 機械化 enforce v13.3 SSOT
- `check_pattern_invariants.sh` C.4 — 機械化 enforce row slot SSOT
- `check_canonical_propagation.sh` E.2 — 機械化 enforce L3 primitive import
