---
name: new-component
description: Create-phase workflow for building a new design-system component from scratch. Walks through 6 phases (近親 spec → Family 判定 → 7-dim spec → tsx → 3 stories → self quality-gate) with checkpoints, ensuring world-class discipline is applied *while building*, not discovered in review. Complements /component-quality-gate (review-phase gate). Invoke when user says「我要做新元件 X」「新增 X 元件」「create new X component」or is about to `mkdir packages/design-system/src/components/Xyz`.
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/new-component/SKILL.md; provider: claude; do not edit this adapter view. -->

<!-- provider-binding: profile=repository-legacy-surfaces-v1; provider=claude; strategy=generated-binding-header; assumptionCount=13; assumptionFingerprint=sha256:7bfdbfda8e41087c243da76403a55d4e8da1db234205297bec94e49f9caa9eed; evidence=packages/governance/canonical/providers.json#claude -->

## Provider binding contract

This canonical workflow contains a committed inventory of legacy assumptions. Resolve them exactly as follows; an unavailable resolution or inventory drift is `ADAPTER-BLOCKED`:

- `provider-surface-path`: Resolve legacy repository paths through generated views while treating ds-canonical as the semantic owner.
<!-- @implements AGENTS.md#任務導航表 「**新增元件** | canonical `rules/ui-development.md`「建立 UI 前必讀 / shadcn 元件規範」+ `rules/spec-rules.md` → `/component-quality-gate`」 sha:da382abb6be4 -->
<!-- @implements AGENTS.md#4-Family Layout Model 「**每元件 spec 第一段必聲明 Layout Family**」 sha:71c327058bb5 -->

# New Component 建立流程(create-phase workflow)

## 存在意義

`/component-quality-gate` 是 **review-phase** gate(元件做完後驗 35 項),但建 **create-phase** 沒 workflow guide → AI 每次從 AGENTS.md + canonical rules 零散規則自己湊,容易漏規則、誤套 pattern。

本 skill 填 create-phase 空缺:6 phase 帶著 AI 一步一步建元件,對齊 AGENTS.md + canonical rules 所有規則(Layout Family / Props 命名 / Spec 7 維度 / Stories 真實業務場景 / visual audit),最後自動 chain `/component-quality-gate` 做 exit check。

**跟 /component-quality-gate 互補**:create(本 skill)在元件沒寫前先指引;quality-gate 在元件寫完後驗收。兩者不重疊。

## When to invoke

- User 明說建新元件(「做一個 X」「新增 X 元件」)
- AI 即將 `mkdir packages/design-system/src/components/Xyz/`
- 建元件前的「先 plan 再建」需求

**不 invoke 的情境**:
- 改既有元件(小 variant / size prop 增加)→ 走 sync hook + `/component-quality-gate`
- prototype 比稿階段的 exploration UI → 走 `/prototype`(exploration 不進 DS)
- 重構既有元件(not from scratch)→ 走 `/component-quality-gate` review

## Preconditions

- User 已給出新元件的 **名字 + 大致用途**(否則先對話釐清,再 invoke)
- 元件 folder 不存在於 `packages/design-system/src/components/`(真的是新的)
- 已讀 AGENTS.md(skill 會 re-ref 關鍵章節,但 session 整體已有 context 更好)

## Workflow(6 phase + 多 checkpoint)

### Phase 1 — 近親 spec 掃讀(不憑直覺發明)

對齊 AGENTS.md mindset #2 + `# 遇不確定時的協議` Step 2 + `packages/design-system/ds-canonical/references/ssot-consultation.md`「視覺決策 → 必查清單(完整)」+「強制 Checklist — 新 tsx 檔 top-of-file 註解」(寫 tsx 前必含 repository instruction SSOT 清單 + tsx 開頭「── 消費的 SSOT ──」段)。

1. **識別 2-3 個近親元件**(同 family、同 pattern、同職責):
   - 視覺相似?(例:新 `StatusChip` → 近親 `Tag` / `Badge` / `Chip`)
   - 功能相似?(例:新 `MultiSelect` → 近親 `Select` / `Combobox`)
   - 資料形態相似?(例:新 `TimeRangePicker` → 近親 `DatePicker.Range` / `TimePicker`)
2. **完整讀近親 spec.md**,至少 2 個,抓:
   - 它的 Layout Family 宣告
   - API surface(props 命名 / 型別)
   - 禁止事項(往往透露 gotcha)
   - SSOT anchor(往哪指)
3. **查世界級對照**:Polaris / Material / Atlassian / Ant / Apple HIG 有沒對應元件?**至少 2 個** DS 的做法,記 3 行筆記(naming / API / 視覺模式)。
4. **查 baseline 狀況**:`ls packages/design-system/src/components/` 確認名字衝突;`grep` AGENTS.md「失敗記憶索引」看有沒同類別的歷史 bug。
5. **產出「primitive 覆蓋對照表」artifact**(2026-07-07 治理進化方向 3 洞 c,強制產物非心算):逐 anatomy 段列「這段 × 消費哪個既有 primitive」——row → item-anatomy、浮層 → overlay-surface、chrome 標題列 → ChromeHeader、橫向溢出 → horizontal-overflow、輸入 chrome → field-wrapper、pill → Button「Pill Layout」。**每段必有著落;對不上的段才准自建,且必附「自建 + 理由」**(進 spec 定位段)。寫 tsx 時此表轉錄為檔頭「── 消費的 SSOT ──」段(hook `check_ssot_header_declaration.sh` P0 驗新檔必有)。

### Checkpoint 1 — 定位 receipt / conditional P2H

記錄:
- 元件名稱(按 AGENTS.md `# 命名與語言一致性` 三重 test)
- 近親元件清單 + 跟本元件的異同一句話
- 世界級對照 2 個(Ant Design 叫 X / Material 叫 Y)
- **primitive 覆蓋對照表**(Phase 1 step 5 artifact;自建段落 + 理由醒目標出)

若名稱、scope 或 public component semantics 仍有多個可行選擇，且會導向不同產品／
UI／UX outcomes，才把唯一剩餘取捨整理成 exact target-bound P2H decision。若 user
requirement、近親 SSOT 與 benchmark 已唯一決定 positioning，直接記錄 selection receipt
並進 Phase 2；不得把 checkpoint 本身當成 user approval gate。

### Phase 2 — Layout Family 判定

對齊 AGENTS.md `# 4-Family Layout Model`。

**判斷流程**(照 AGENTS.md 既有):
1. 垂直列表裡? → Family 1(menu)/ Family 2(reading)
2. 單行可點擊 pill? → Family 3(action trigger / data indicator sub-profile)
3. 單行可編輯? → Family 4(Field control,視覺對齊 Family 1)
4. 都不是? → Non-family(self-contained primitive OR composite multi-section,**必寫 rationale**)

**輸出**:
- Family 宣告一句話(「Family 4 — Field control」OR「Non-family,composite multi-section (toolbar + grid + tile)」)
- 若 non-family → 寫 3-5 行 rationale:為什麼不是 1-4
- 若 Family 1/2 → **必消費** `patterns/element-anatomy/item-anatomy` 的 `<MenuItem>` + slot components,不重寫 row 結構
- 若 Family 3 → follow Button Pill Layout canonical
- 若 Family 4 → follow field-controls.spec.md

### Phase 3 — 寫 spec.md 7 維度(先 spec 後 code,spec 是 judgment home)

對齊 `packages/design-system/ds-canonical/rules/spec-rules.md`。7 維度缺一不可(除非元件本質無該面向,寫「本元件無 X 狀態」):

1. **定位**(positioning + 實作基礎 + Layout Family + 世界級對照)
2. **何時用**(3-5 個情境,真實業務,不 generic)
3. **何時不用**(用表:情境 / 改用 / 原因)
4. **禁止事項**(❌ 列表,對應常見誤用)
5. **相關 / SSOT pointer**(近親元件互相 link,ownership 明確)
6. **空值呈現 / 驗證時機**(Field 家族必寫 / 非 Field 可簡答)
7. **Loading / 無障礙**(async 場景的 state / a11y 預設)

**Positioning receipt / conditional P2H checkpoint**:spec 寫完先以近親 SSOT、benchmark
與 user 已明示 requirement 驗證 positioning。若答案唯一或 user 已 exact 指定，記錄 receipt
後直接進 Phase 4；只有仍有多個可行 public component semantics／UI outcomes 時，才請 user
做 exact target-bound P2H decision。不得把 spec milestone 本身當 approval gate。

### Phase 4 — 寫 tsx(shadcn 結構 + cva + 對齊 spec)

對齊 `packages/design-system/ds-canonical/rules/ui-development.md`「shadcn 元件規範」 + `packages/design-system/ds-canonical/references/cva-patterns.md`。

1. **結構**:`forwardRef + cva + VariantProps + cn() + { Component, componentVariants } export`
2. **cva 適用法**:className variant 用 cva;style prop variant 用 object map;結構 variant 用 conditional rendering(見 cva-patterns.md)
3. **Props 命名**:按 `packages/design-system/ds-canonical/rules/ui-development.md`「元件 Props 命名」:
   - 行為 → `onDismiss` / `onClose` / `onClear` / `onRemove`(語意分層,見 `packages/design-system/ds-canonical/references/props-naming.md`)
   - Slot icon → `startIcon` / `endIcon`(type `LucideIcon`)
   - Slot media → `avatar`(type `ReactNode`)
4. **Token 消費**:Padding / icon size / hover bg / shadow 全走 token(見 `packages/design-system/ds-canonical/rules/ui-development.md` 三層分層)
5. **禁止 shadcn compat alias**(`bg-popover` / `text-muted-foreground` 等)—— 用 direct token
6. **Field 家族元件**:default `size="md"` 對齊 field-height family(見 `tokens/uiSize/uiSize.spec.md`)
7. **cva defaultVariants 異動**:改之後必 grep 元件所有檔案同步三方(spec / docblock / anatomy story)

### Phase 5 — 寫 3 stories(真實業務場景,對齊 /story-writing skill 規格)

chain `/story-writing` skill(如果 user 沒自己啟,本 skill 自動走其規則):

**Phase 5.0 — Trait 宣告**(2026-04-26 M19 ensure-canonical pipeline):

寫 stories 前,在 spec.md frontmatter 宣告元件 traits(對齊 `category-templates.md` v2):

```yaml
---
component: {Name}
family: {1|2|3|4|self-contained}
traits:
  - hasVariants       # 若 cva 有 ≥ 2 visual variants
  - hasSizes          # 若 cva 有 ≥ 2 sizes
  - hasInteractiveStates  # 若有 hover/focus/disabled/loading
  - isOverlay         # 若是 portal-rendered overlay
  - isInputLike       # 若是 text/number field
  - isSelectionMulti  # 若是 Checkbox/Radio 多選
  - isSelectionSingle # 若是 Switch 單一 toggle
  - isMatrixHeavy     # 若 token × size 正交視覺軸(Avatar/Skeleton)
  - isStructural      # 若結構主導(DataTable/Steps/Tabs)
  - isInternal        # 若 L3 building block
---
```

**判斷法**:讀本元件 cva variants / 行為 → 對照 traits 表 → 列適用的。**scope-N/A 的 trait 在 spec.md「邊界案例 scope」段明寫 rationale**(例:「Toast `hasSizes=false`,單尺寸對齊 Sonner idiom」)。

**Phase 5.1-5.3 — 三層 stories**:

1. **`{name}.stories.tsx` 展示**:per Phase 5.0 declared traits → 對照 `category-templates.md` 衍生 required core stories(`hasVariants` → AllVariants / `hasSizes` → AllSizes / `isOverlay` → OpenSnapshot 等)。再加 1-2 真實業務 scenario(Jira / Stripe / Notion 過 earn-existence)。Hook `check_story_invariants.sh` R3 category(原 check_story_category.sh folded 折入)write-time 攔不符 trait core。
2. **`{name}.anatomy.stories.tsx` 設計規格**:6-canonical(Overview + Inspector + ColorMatrix + SizeMatrix + StateBehavior + Accessibility;`rules/story-rules.md`「三層定位」)或合理 subset + 檔頭 `@anatomy-rationale:` 理由。
3. **`{name}.principles.stories.tsx` 設計原則**:預設單一完整 `UsageGuidance`(何時用 + 何時不用 + sibling boundary)即 sufficient。只有 distinct topic 通過 earn-existence 才加第二篇；若採 split style，至少涵蓋 2 個不同 decision dimensions(`WhenToUse` / `WhenNotToUse` / `Vs{Sibling}Rule` / `ContentGuidelines`)。Hook `check_canonical_propagation.sh` E.1 write-time 同規則。

**兩個 test**:
- 「人」test — 遮標題 5 秒讀者看懂情境?
- 「舉一反三」test — 讀者推得出自己產品怎麼用?

### Phase 6 — Self quality-gate(exit check)

**Mandatory**。chain `/component-quality-gate` 走 35 項 checklist + Phase 4.5 visual audit(Layer A + B)+ **Dim 27 code quality audit**(2026-04-24 新:`node scripts/gates/static/code-quality-audit.mjs --scope=component:{Name} --check`,P0 violation 必 block)。對齊 AGENTS.md `# 稽核 canonical` Tier 1 stakeholder-gate:元件要 merge 前 code + visual + clean-code 三層過關。

**如何 chain**:
1. Invoke `/component-quality-gate` skill,以本元件為 scope
2. 35 項全綠 + visual 過關才算 create-phase 完成
3. 若 quality-gate 發現問題 → 回 Phase 3 / 4 / 5 對應階段修,再跑 quality-gate
4. 通過 → 回報 user「元件 {Name} 建立完成,已過 create + review 雙 gate」

## Non-goals

- 不自動進入 `packages/design-system/src/components/`(explorations/ 才是實驗場;prototype 階段跑 `/prototype` skill)
- 不替 user 決定真正產品／UI／UX positioning tradeoff；但既有 SSOT／明確 requirement
  已唯一決定的 positioning 必自主落地，不得重問。
- 不跳過 spec(`packages/design-system/ds-canonical/rules/spec-rules.md`:先 spec 後 code,spec 是 judgment home)
- 不省略 quality-gate(Phase 6 chain mandatory,merge 前必過)

## References

- `references/new-component-checklist.md` — 完整 6 phase checklist + 各項 AGENTS.md pointer

## 相關 skill

- `/component-quality-gate` — review-phase gate,本 skill Phase 6 chain 進去(create/review 兩端互補)
- `/story-writing` — Phase 5 chain 進去寫 stories
- `/design-system-audit` — DS-wide audit(全 dim per design-system-audit SSOT,Phase 0 自建 baseline),不是 per-component
