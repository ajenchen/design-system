# SSOT Index — High-risk interface ownership map

**Purpose**:per codex round 5 (e) — 設計提案前必查本 index 找 owner,再 grep spec verify。
避免 round 1-4 反覆「沒查就提案 → 提錯 owner → user 糾 → 再來」的 loop。

**Usage**:
1. 動視覺 / 結構前 → grep 本 file 找該 interface 是否列管
2. 命中 → 跳 owner spec 查 canonical sentence + 看 conflicting code 嗎?
3. 沒命中 → grep `*.spec.md` 找 anchor,**找到後加進本 index**(防下次再漏)

## High-risk interfaces(active divergence / past trap)

| Interface | Owner spec | Canonical sentence | Drift status | Last divergence event |
|---|---|---|---|---|
| **DataTable body cell internal indicator**(view endAction / clear / edit indicator)| `data-table.spec.md`「Body cell internal」row + `inline-action.spec.md`「DataTable body cell internal」row | 「Body cell internal = Field family endAction(自動繼承)」「Field view 元件已對齊」 | ✅ aligned:2026-05-09 D-path retired — `getEditIndicator(colType)` parallel system 移除,indicator authority 移交 Field naked view `showDisplayEndIcon` opt-in(prop 名保留),cellEl 不再 render parallel indicator(見 data-table.tsx「D-path retired」註解);2026-07-08 A 案:cell-registry 預設不再傳(view 態零恆顯 icon,prop 留 opt-in 逃生門,見 field.spec L6 v16)| 2026-05-08 round 5 → 2026-05-09 resolved |
| **Field naked variant state ring**(hover / focus / 自己的浮層開著 / error)| `field-wrapper.tsx` cva compoundVariants(v13.3)+ `field.spec.md`「Field state machine SSOT」段(每一態的框色只寫在那張表,本列不重述)| 「SSOT 在 field-wrapper.tsx 三 compoundVariant — 改一處全 control + cell + variant 跟動」 | ✅ aligned(2026-05-08 D path canary 違反後 revert)| 2026-05-08 round 4(D path canary 違反 SSOT,已 revert `f0faab9`)|
| **Row prefix/suffix slot**(`<ItemPrefix>` / `<ItemSuffix>`)| `patterns/element-anatomy/item-anatomy.spec.md`「Prefix 垂直對齊:`items-start` + `h-[1lh]` wrapper」 | 「row prefix/suffix slot 必走 patterns/element-anatomy L1 primitive」「`h-[1lh] shrink-0 flex items-center` 普世正確」 | ✅ aligned(hook `check_pattern_invariants.sh` C.4 enforce)| — |
| **Inline action gap**(ItemInlineAction sibling spacing)| `patterns/element-anatomy/inline-action.spec.md`「多個 Inline Action 並排」段 | 「inline-action 跟 sibling gap 必 = `gap-2`(8px)」 | ✅ aligned(hook C.2 enforce)| — |
| **Drag visual**(drop indicator / drag overlay)| `lib/drag-visual.ts`(2026-05-06 v14.5)+ `tree-view.spec.md`「Drag and Drop」(**視覺** 那一條) | 「TreeView 是 DS 內最早 codified 的 drag canonical,DataTable row drag + column reorder 都 inherit via drag-visual.ts SSOT module」 | ✅ aligned | — |
| **Color tokens**(primitive vs semantic)| `tokens/color/color.spec.md`(架構流派定位)+ `tokens/color/semantic.css` | 「禁 primitive 色名作 utility,用 semantic alias」 | ✅ aligned(hook `check_naming_and_abstraction.sh` D.3 enforce)| — |
| **Layout space**(region/element + 親疏三級)| `tokens/layoutSpace/layoutSpace.spec.md` v6(原 memory `feedback_layout_v6_canonical.md` 已 retire)| 「region/element + bounded/unbounded + 親疏三級」 | ✅ aligned(2026-05-01 flush variant retire)| 2026-05-01 |
| **DataTable scroll**(3-region synced + cross-OS scrollbar)| `data-table.spec.md`「三、三區域架構（AG Grid 模式）」 | 「center body 用 native overflow-x-auto(非 ScrollArea),pinned column 三 region 同步」 | ✅ aligned(v15.13 interim CSS parity for Windows Bug H,deferred ScrollArea full migration)| 2026-04-30 / 2026-05-07 |
| **Cell view vs edit content position**(picker offset)| `field-controls.spec.md`「Field 框架地圖」段 + `data-table.spec.md`「Body cell internal」row | 「Field control view + edit 共用同 wrapper geometry(Model A:view×default = edit 幾何減 chrome,保留 px/py)」 | ✅ aligned:DataTable cell 場景走 Field naked(`showDisplayEndIcon` opt-in);standalone `mode="view"` 走 view×default = edit 幾何減 chrome(2026-07-16 Model A,原 bare-span deferral 已兌現;值內容層 4-mode 共享 renderer,見 select.tsx 檔頭 `@renderer-symmetry-allow`)| 2026-05-07~08 round 1-5 → 2026-07-16 Model A resolved |
| **Field state machine focus dominates + 欄位自己的浮層開著**(v13.3;開著那一條 2026-11-12)| `field.spec.md`「Field state machine SSOT」段(唯一出處)+ `field-wrapper.tsx` cva compoundVariants + 記號 `data-field-open` 的唯一寫入者 `lib/composite-field-focus.ts` + `check_field_family_invariants.sh` A.3 + 瀏覽器閘 `scripts/gates/browser/field-open-border-invariant.mjs` | 「focus dominates everything — 除 error」「欄位自己的浮層開著 = 維持聚焦的框」(只認欄位自己寫的記號,不認 Radix 通用的 `data-state`;按鈕類觸發不歸這裡,見 `inline-action.spec.md`「Overlay trigger canonical」);naked 不寫平行 outline ring | ✅ aligned;hook A.3 + 瀏覽器閘 enforce | 2026-05-06 v9-v13.3 5 round refinement;2026-11-12 開著由「滑過的灰框」改為「聚焦的框」(AI 建議、user 採納),2026-11-13 改認欄位自己寫的記號(AI 工程判斷)|
| **Protected solo workflow**(1 chat = 1 branch + 1 PR / required CI / standing engineering delegation)| `infra/governance/release-workflow.json` + `feedback_solo_dev_workflow.md` + AGENTS.md「# Git / release canonical」 + `packages/design-system/ds-canonical/skills/standard-release/SKILL.md` | 規則全文(五步、1.5 發版同意閘、禁止清單)只住 `packages/design-system/ds-canonical/skills/standard-release/SKILL.md`(AGENTS.md「# Git / release canonical」只留 1 chat = 1 branch + 1 PR 與一句指向;機器正本 `infra/governance/release-workflow.json`),本表不重述 | ✅ aligned(M28 + R1/R2 hook + GitHub ruleset;R1 第二 branch 以 session_id 擋,紀錄是功能狀態、不需開遙測;記不到也就擋不到的情況(例:`GOVERNANCE_READ_ONLY=1`、不經 adapter 直接跑)逐條列在 `check_solo_workflow.sh` 檔頭)| 2026-07-20 migration / 2026-08-02 five-step reconciliation |
| **Wrapper-vs-primitive schema unify**(SelectOption / MenuItemProps 等)| `SelectMenu/select-menu.tsx` SelectMenuOption + `Combobox/combobox.tsx` extends + `PeoplePicker/people-picker.tsx` extends | 「wrapper API schema 必 `extends primitive`,wrapper 內部 mapping 必 forward 全 primitive surface field(M30)」 | ✅ aligned(2026-05-10 Round 1 commit `561945b` Combobox extends + forward 全 field;PeoplePicker 對齊 + hook `check_wrapper_primitive_schema_drift.sh` BLOCKER)| 2026-05-10 M30 codify |
| **空值顯示符號 + 分流**(empty value display)| `field-context.ts` `useFieldEmptyDisplay()`(分流 hook)+ `field-wrapper.tsx` `EMPTY_DISPLAY = '-'`(半形常數)+ `field-controls.spec.md`「null / undefined 值」段 | 「符號 = 半形 hyphen `-`(U+002D),**非**全形 em dash;`surface==='table-cell' && isEditable ? '' : '-'`;可編輯 form edit 走 native placeholder。全 Field family 空值渲染必經 hook,consumer 禁直引 `EMPTY_DISPLAY`」 | ✅ aligned(2026-07-08 user 拍板半形;hook `check_field_family_invariants.sh` A.6 BLOCKER — 禁非 owner 直引常數 + 禁 hardcode 全形 em dash;DescriptionList / ProfileCard / FileViewer consumer 同步半形)| 2026-07-08 user directive |
| **AppShell 四區版面**(Menu / Main / Right panel / AI agent:誰並排、誰浮層、誰暫藏、可拉上限、寬度紀錄、水平捲動、細列、浮層 Esc)| `components/AppShell/app-shell.spec.md`「版面規則(Menu / Main / Right panel / AI agent)」+ 可執行版 `components/AppShell/layout-model.ts` | 「依 Right panel → AI agent → Menu 安排;每次只看最小寬,放得下就並排」「所有並排面板拉到上限時 Main 剛好剩最小寬」「沒有任何固定門檻」(user 2026-10-14 規格,逐字 `governance/planning/2026-10-14-app-shell-layout-user-spec.md`)| ✅ 對齊(2026-10-14 Q5 實作):`app-shell.tsx` 經模型排四區、`sidebar.tsx` / `agent-panel.tsx` 經 `app-shell-context.ts` 登記並照結果畫、單獨使用的 AgentPanel 經 `computeStandaloneAgentLayout`;判定表 `scripts/tests/test-app-shell-layout-model.mjs`(含呼叫端 C1 / C2)+ 真頁面閘 `scripts/gates/browser/app-shell-layout-invariant.mjs` | 2026-10-13 第一輪報告讀錯 user 規格(「960 門檻會浮動」等,historical-bugs M36 2026-10-14 條)→ 2026-10-14 規格落地 |
| **尺寸參數命名**(寬 / 高 / 上下限 / 檔位:`width` / `height` / `min*` / `max*` / `size`)| `ds-canonical/references/props-naming.md`「尺寸參數」(唯一住處)+ 欄位家族落地 `components/Field/field-controls.spec.md`「寬度軸(width: fill / hug)」 | 「撐滿 / 跟內容只准 `width="fill"` / `width="hug"`;數字一律 px;是上限就叫 `max*`;`size` 只當檔位」 | ✅ aligned(2026-11-15;閘 `scripts/gates/static/sizing-props-invariant.mjs`)| 2026-11-11 audit-r7:撐滿 3 名、跟內容 4 寫法、DataTable `height` 實為上限 → user「尺寸:甲」 |
| **內容最大寬**(主區 / 右側面板裡要最大寬的那一整塊內容 —— 不分種類,表單、設定頁、文件文章等 —— 要多寬、怎麼對齊)| `components/WidthContainer/width-container.spec.md`「版面規則」(AppShell / FieldGroup / layoutSpace 規則 1 只留指標)| 「內容寬 = min(maxWidth, W − 2 × loose)」;最大寬只由使用端給數字、不包 = 填滿;浮層裡的表單預設跟著浮層寬,浮層裡比浮層窄很多的一頁放進 body(body 已給兩側 loose,它不再加,BL-630) | ✅ aligned(`scripts/gates/browser/header-content-sides-invariant.mjs` 版心段)| 2026-12-16 BL-586:範例各寫各的 `max-w-*`、全部靠左 |
| **左右兩塊並排放不下時**(一個區塊裡並列的兩塊內容:那一區夠寬並排、不夠上下排)| `components/Columns/columns.spec.md`「版面規則」(WidthContainer「沒有下限」那一條與 AppShell 版面規則 §8 只留指標)| 「**門檻 = 2 × 240 + loose**(標準密度 496、寬鬆 504)」;判斷看放兩塊的那一區自己的寬、不看視窗;每塊下限 240 只住 `lib/content-block-width.ts`(與側欄 / 右側面板最小寬同一個值)| ✅ aligned(`scripts/gates/browser/header-content-sides-invariant.mjs` 並排段;產品端 `check_consumer_code_quality.sh` 擋寫死各占一半)| 2026-12-19 BL-724:下游通知規則卡片兩個 `w-1/2`,那一區窄了每塊被擠到 240 以下、沒有任何檢查 |
| **疊放順序(z-index)** | `tokens/elevation/elevation.spec.md`「疊放順序」 | 「全 DS **唯一一張**層級表」 | ✅ aligned(`scripts/gates/browser/layer-order-invariant.mjs`) | 2026-10-13 回報:Toast(sonner 內建 `999999999`)蓋過提示 —— 入口鈕的提示當時被蓋 69%(之後 Tooltip `z-[70]` > Toast `z-[60]`) |

## How to maintain

- 新 interface 第一次 surface → 加進本 index
- 新 divergence 發現 → 加 row + 標 ⚠ DRIFT
- Drift 解決 → 改 ✅ aligned
- 重大 round 結束 → 逐 row 反 grep owner spec/code 驗仍一致(目前沒有任何 Phase A 必讀清單列本檔,也無專屬 audit dim 機械化)

## 與 hook 關係

- `check_ds_anchor_preflight.sh`(live,P0 BLOCKER exit 2,2026-07-07 升級)— 偵測 production tsx / apps consumer 內 DS primitive wrap 而無 canonical read trace → block;bypass `GOVERNANCE_BYPASS_DS_ANCHOR=1`(audit-logged)
- `check_field_family_invariants.sh` A.3 — 機械化 enforce v13.3 SSOT
- `check_pattern_invariants.sh` C.4 — 機械化 enforce row slot SSOT
- `check_canonical_propagation.sh` E.2 — 機械化 enforce L3 primitive import
