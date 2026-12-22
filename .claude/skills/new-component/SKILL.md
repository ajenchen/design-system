---
name: new-component
description: Create-phase workflow for building a new design-system component from scratch. Walks through 6 phases (近親 spec → Family 判定 → 7-dim spec → tsx → Storybook → self quality-gate) with checkpoints; /component-quality-gate is its review-phase gate. Invoke when user says「我要做新元件 X」「新增 X 元件」「create new X component」or is about to `mkdir packages/design-system/src/components/Xyz`.
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/new-component/SKILL.md; provider: claude; do not edit this adapter view. -->

<!-- provider-binding: profile=repository-legacy-surfaces-v1; provider=claude; strategy=generated-binding-header; assumptionCount=9; assumptionFingerprint=sha256:9123cba04b9262f3c9be94a876689d29eb7547781d5e689bbfb3b8bc3804618d; evidence=packages/governance/canonical/providers.json#claude -->

## Provider binding contract

This canonical workflow contains a committed inventory of legacy assumptions. Resolve them exactly as follows; an unavailable resolution or inventory drift is `ADAPTER-BLOCKED`:

- `provider-surface-path`: Resolve legacy repository paths through generated views while treating ds-canonical as the semantic owner.
<!-- @implements AGENTS.md#任務導航表 「**新增元件** | canonical `rules/ui-development.md`「建立 UI 前必讀 / shadcn 元件規範」+ `rules/spec-rules.md` → `/component-quality-gate`」 -->
<!-- @implements AGENTS.md#4-Family Layout Model 「**每元件 spec 第一段必聲明 Layout Family**」 -->

# New Component 建立流程(create-phase workflow)

## 存在意義

`/component-quality-gate` 是 **review-phase** gate(元件做完後驗 35 項),但建 **create-phase** 沒 workflow guide → AI 每次從 AGENTS.md + canonical rules 零散規則自己湊,容易漏規則、誤套 pattern。

本 skill 填 create-phase 空缺:6 phase 帶著 AI 一步一步建元件,對齊 AGENTS.md + canonical rules 所有規則(Layout Family / Props 命名 / Spec 各段 / Stories 真實業務場景 / visual audit),最後自動 chain `/component-quality-gate` 做 exit check。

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
3. **查世界級對照**:Polaris / Material / Atlassian / Ant / Apple HIG 有沒對應元件?**至少 3 家** DS 的做法(少於 3 家就繼續查一手來源),記 3 行筆記(naming / API / 視覺模式)。
4. **查 baseline 狀況**:`ls packages/design-system/src/components/` 確認名字衝突;`grep` AGENTS.md「失敗記憶索引」看有沒同類別的歷史 bug。
5. **產出「primitive 覆蓋對照表」artifact**(2026-07-07 治理進化方向 3 洞 c,強制產物非心算):逐 anatomy 段列「這段 × 消費哪個既有 primitive」——row → item-anatomy、浮層 → overlay-surface、chrome 標題列 → ChromeHeader、橫向溢出 → horizontal-overflow、輸入 chrome → field-wrapper、pill → Button「Pill Layout」。**每段必有著落;對不上的段才准自建,且必附「自建 + 理由」**(進 spec 定位段)。寫 tsx 時此表轉錄為檔頭「── 消費的 SSOT ──」段(hook `check_ssot_header_declaration.sh` P0 驗新檔必有)。

### Checkpoint 1 — 定位 receipt / conditional P2H

記錄:
- 元件名稱(按 AGENTS.md `# 命名與語言一致性` 三重 test)
- 近親元件清單 + 跟本元件的異同一句話
- 世界級對照 ≥ 3 家(Ant Design 叫 X / Material 叫 Y / Polaris 叫 Z)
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

### Phase 3 — 寫 spec.md(先 spec 後 code,spec 是 judgment home)

對齊 `packages/design-system/ds-canonical/rules/spec-rules.md`。下面 7 段加上該檔的對照清單,缺一不可(除非元件本質無該面向,寫「本元件無 X 狀態」):

1. **定位**(positioning + 實作基礎 + Layout Family + 世界級對照)
2. **何時用**。用真實任務說明適用條件，條件相同的情境合併。
3. **何時不用**(用表:情境 / 改用 / 原因)
4. **禁止事項**(❌ 列表,對應常見誤用)
5. **相關 / SSOT pointer**(近親元件互相 link,ownership 明確)
6. **空值呈現 / 驗證時機**(Field 家族必寫 / 非 Field 可簡答)
7. **Loading / 無障礙**(async 場景的 state / a11y 預設)

**spec 檔頭(YAML frontmatter,放在 H1 之前)**:與 Phase 4 的 `*Meta` 成對,名稱必須一一對上;每一格都寫真實依據,不留 TODO。

```yaml
---
component: Xyz
family: 3                      # 1–4,或 composite(同「定位」段的 Layout Family)
variants:
  primary:
    when: "什麼情境用它"
    world-class: ["Ant …", "Material …", "Polaris …"]
sizes:
  md: { when: "什麼情境用它" }
traits: [hasVariants, hasSizes]  # 可用的值見 `story-writing/references/category-templates.md`
禁止事項:                        # 可省;寫了就三格都要有
  - rule: "…"
    reason: "…"
    反例: "…"
---
```

沒有變體或尺寸就寫 `variants: {}` / `sizes: {}`;宣告了 `hasVariants` / `hasSizes` 就不能是空的。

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
4. **Token 消費**:Padding / icon size / hover bg / shadow 全走 token(見 `packages/design-system/ds-canonical/rules/ui-development.md` 三層分層;圖示尺寸照 `packages/design-system/ds-canonical/references/ui-dev-rules.md`「Icon size 來源分層規則」)
5. **禁止 shadcn compat alias**(`bg-popover` / `text-muted-foreground` 等)—— 用 direct token
6. **Field 家族元件**:default `size="md"` 對齊 field-height family(見 `tokens/uiSize/uiSize.spec.md`)
7. **cva defaultVariants 異動**:改之後必 grep 元件所有檔案同步三方(spec / docblock / anatomy story)
8. **元件中繼資料**:tsx 結尾 `export const <name>Meta = { … } as const`(近例 `Tag/tag.tsx` 的 `tagMeta`),欄位 `component` / `family` / `variants` / `sizes` / `defaultVariant` / `defaultSize` / `states` / `tokens`(`bg` / `fg` / `ring`)。從 cva 與實際用到的 token 抄,不憑空填。
   - `variants` 與 `sizes` 的名稱必須與 spec 檔頭一一對上。
   - 值只能是純字面值,或同檔單行的大寫字面常數(例:`TAG_HEIGHT_PX.sm`);引用別的檔會讀不懂。
   - 資料夾名與檔名不同(例:`Menu/menu-item`)時,寫在與 spec 同名的那支 tsx。
   - 自驗 `node scripts/gates/static/compile-stories.mjs <Name> --check`;PR CI 對全部元件跑同一支,缺中繼資料或讀不懂都會紅。
9. **型別證明**:`npm run build:lib` 過(根目錄 `tsc --noEmit` 一個檔都不檢查、`tsc -b` 不檢查 DS 原始碼,都不算)

### Phase 5 — 建立 Storybook 文件

1. 從元件行為與 `cva` 定義確認能力。依 `story-writing/references/category-templates.md` 在主規格檔頭宣告適用的 `traits`。只在適用範圍容易誤判時補充邊界。
2. 執行 `/story-writing`。公開元件按 `rules/story-rules.md`「三層定位」分工。內部元件依 `src/story-governance/category-matrix.json` 提供參考。
3. 用新問題驗證讀者能判斷何時用、完成操作、找到結果的依據。缺什麼就補回對應頁面，無須把每個條件各寫一例。

### Phase 6 — Self quality-gate(exit check)

**Mandatory**。chain `/component-quality-gate` 走 35 項 checklist + Phase 4.5 visual audit(Layer A + B)+ **Dim 27 code quality audit**(2026-04-24 新:`node scripts/gates/static/code-quality-audit.mjs --scope=component:{Name} --check`,P0 violation 必 block)。對齊 AGENTS.md `# 稽核 canonical` Tier 1 stakeholder-gate:元件要 merge 前 code + visual + clean-code 三層過關。

**如何 chain**:
1. Invoke `/component-quality-gate` skill,以本元件為 scope
2. 35 項全綠 + visual 過關才算 create-phase 完成
3. 若 quality-gate 發現問題 → 照下表回對應階段修,再跑 quality-gate
4. 通過 → 回報 user「元件 {Name} 建立完成,已過 create + review 雙 gate」

| quality-gate 的發現 | 回哪個 phase |
|---|---|
| 名字跟既有元件撞語義 | Phase 1(改名後重過 Checkpoint 1) |
| Layout Family 判錯 / 不消費 MenuItem | Phase 2 |
| spec 漏段 / 定位不明 | Phase 3 |
| cva 結構錯 / 硬色 / token 漏 / 中繼資料對不上 | Phase 4 |
| 範例用 Option A/B/C 或虛構情境 | Phase 5 |
| 視覺稽核對比不過 | Phase 4(改 token),重跑 Phase 6 |
| 視覺稽核幾何不過(等高 / 對稱內距 / 間距) | Phase 4(改 tsx,或寫明斷言的理由),重跑 Phase 6 |

## Non-goals

- 不自動進入 `packages/design-system/src/components/`(explorations/ 才是實驗場;prototype 階段跑 `/prototype` skill)
- 不替 user 決定真正產品／UI／UX positioning tradeoff；但既有 SSOT／明確 requirement
  已唯一決定的 positioning 必自主落地，不得重問。
- 不跳過 spec(`packages/design-system/ds-canonical/rules/spec-rules.md`:先 spec 後 code,spec 是 judgment home)
- 不省略 quality-gate(Phase 6 chain mandatory,merge 前必過)

## 相關 skill

- `/component-quality-gate` — review-phase gate,本 skill Phase 6 chain 進去(create/review 兩端互補)
- `/story-writing` — Phase 5 chain 進去寫 stories
- `/design-system-audit` — DS-wide audit(全 dim per design-system-audit SSOT,Phase 0 自建 baseline),不是 per-component
