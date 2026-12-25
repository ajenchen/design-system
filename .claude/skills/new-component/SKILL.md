---
name: new-component
description: Build a new design-system component in 6 phases — sibling specs, Layout Family, spec, tsx, Storybook, then /component-quality-gate. Invoke when user says「我要做新元件 X」「新增 X 元件」「create new X component」or is about to `mkdir packages/design-system/src/components/Xyz`. Not for changing an existing component (/component-quality-gate) or exploration UI (/prototype).
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/new-component/SKILL.md; provider: claude; do not edit this adapter view. -->

<!-- provider-binding: profile=repository-legacy-surfaces-v1; provider=claude; strategy=generated-binding-header; assumptionCount=3; assumptionFingerprint=sha256:a127608badc6acdff88d8893b1a4c9588181b871fc685de7d67c1975eceeb8e3; evidence=packages/governance/canonical/providers.json#claude -->

## Provider binding contract

This canonical workflow contains a committed inventory of legacy assumptions. Resolve them exactly as follows; an unavailable resolution or inventory drift is `ADAPTER-BLOCKED`:

- `provider-surface-path`: Resolve legacy repository paths through generated views while treating ds-canonical as the semantic owner.
<!-- @implements AGENTS.md#任務導航表 「**新增元件** | canonical `rules/ui-development.md`「建立 UI 前必讀 / shadcn 元件規範」+ `rules/spec-rules.md` → `/component-quality-gate`」 -->
<!-- @implements AGENTS.md#4-Family Layout Model 「**每元件 spec 第一段必聲明 Layout Family**」 -->

# New Component 建立流程

## 存在意義

從零做一支元件時照這個順序走:先讀近親、再寫規格、最後寫程式。`/component-quality-gate` 是做完之後驗收,這支是還沒寫之前帶路。

## When to invoke

- 使用者說要做新元件,或即將建立 `packages/design-system/src/components/Xyz/`。
- 改既有元件(加變體、加尺寸、重構)→ 不走這支;會讓人看得出不同的,先照共同 bootstrap `canonical-decision-authority` 區塊分類,改完跑 `/component-quality-gate`。
- 還在比稿的探索畫面 → `/prototype`,不進 DS。

## Preconditions

- 知道元件名稱與大概用途。使用者沒講清楚就先問明白。
- `packages/design-system/src/components/` 裡沒有同名資料夾。

## Workflow

### Phase 1 — 近親 spec 掃讀(不憑直覺發明)

1. **找 2-3 個近親**:長得像、做的事像、資料形狀像都算。例:`StatusChip` 的近親是 `Tag`、`Badge`、`Chip`。
2. **至少完整讀 2 份近親規格**,記下它的 Layout Family、屬性命名與型別、禁止事項、指到哪些正本。
3. **查世界級做法**:Polaris、Material、Atlassian、Ant、Apple HIG 至少 3 家,每家記一行(叫什麼、屬性、樣子)並附官方連結。不到 3 家就繼續查一手來源。
4. **查撞名與舊坑**:看元件資料夾有沒有撞名;看 `AGENTS.md`「失敗記憶索引(技術沉默陷阱 only)」有沒有同類的坑。
5. **寫「primitive 覆蓋對照表」**:元件拆成一段一段,每段寫「用哪個現成的 primitive」。清單住 `packages/design-system/ds-canonical/references/build-ui-canonicals.md`「Layout primitive 特別子集」。對不上的段才准自己做,而且要寫理由(進規格的定位段)。寫 tsx 時把這張表抄成檔頭的「── 消費的 SSOT ──」段,格式見 `packages/design-system/ds-canonical/references/ssot-consultation.md`「強制 Checklist — 新 tsx 檔 top-of-file 註解」;新檔沒有這段會被 `check_ssot_header_declaration.sh` 擋。

### Checkpoint 1 — 定位 receipt / conditional P2H

記下四件事:元件名稱(過 `AGENTS.md`「命名與語言一致性」的檢查)、近親清單與一句差別、世界級對照、primitive 覆蓋對照表(自己做的段標出來)。

使用者的需求、近親規格與世界級做法已經指向同一個答案 → 記下選了什麼,直接進 Phase 2。還有兩個以上可行的名稱、範圍或公開行為,而且使用者會看到不同結果 → 只把那一個取捨列成 P2H,附建議,交使用者決定。這一步不是等批准。

### Phase 2 — Layout Family 判定

照 `AGENTS.md`「4-Family Layout Model」判,寫一句宣告(例:「Family 4 — Field control」)。

- Family 1、2:列的結構照 `packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`,用 `<MenuItem>` 與插槽元件,不重寫。
- Family 3:照 `packages/design-system/src/components/Button/button.spec.md` 的 Pill Layout。
- Family 4:照 `packages/design-system/src/components/Field/field-controls.spec.md`。
- 都不是:照 `packages/design-system/src/patterns/element-anatomy/element-anatomy.spec.md`「新元件判斷流程」判,在規格的「定位」段寫 3-5 行理由。規格檔頭的 `family`:自己一種結構的填 `self-contained`(例:Switch、Slider);由好幾個區塊組成的填 `composite`(例:Dialog、DataTable)。

### Phase 3 — 寫 spec.md(先 spec 後 code,spec 是 judgment home)

照 `packages/design-system/ds-canonical/rules/spec-rules.md`。下面 7 段加上該檔的對照清單都要有;元件本來就沒有那一面時,寫「本元件無 X 狀態」:

1. **定位**(是什麼、實作基礎、Layout Family、世界級對照)
2. **何時用**。用真實任務說明適用條件，條件相同的情境合併。
3. **何時不用**(用表:情境 / 改用 / 原因)
4. **禁止事項**(❌ 列表,對應常見誤用)
5. **相關 / SSOT pointer**(近親元件互相連結)
6. **空值呈現 / 驗證時機**(Field 家族必寫 / 非 Field 可簡答)
7. **Loading / 無障礙**(非同步狀態、無障礙預設)

**spec 檔頭(YAML frontmatter,放在 H1 之前)**:與 Phase 4 的 `*Meta` 成對,名稱必須一一對上;每一格都寫真實依據,不留 TODO。

```yaml
---
component: Xyz
family: 3                      # 1–4、self-contained 或 composite(判法見 Phase 2)
variants:
  primary:
    when: "什麼情境用它"
    world-class: ["Ant …", "Material …", "Polaris …"]
sizes:
  md: { when: "什麼情境用它" }
traits: [hasVariants, hasSizes]  # 可用的值見 `packages/design-system/ds-canonical/skills/story-writing/references/category-templates.md`
禁止事項:                        # 可省;寫了就三格都要有
  - rule: "…"
    reason: "…"
    反例: "…"
---
```

沒有變體或尺寸就寫 `variants: {}` / `sizes: {}`;宣告了 `hasVariants` / `hasSizes` 就不能是空的。

寫完回頭看 Checkpoint 1:規格讓定位多出新的取捨 → 照 Checkpoint 1 再判一次;沒有就直接進 Phase 4。

### Phase 4 — 寫 tsx(shadcn 結構 + cva + 對齊 spec)

照 `packages/design-system/ds-canonical/rules/ui-development.md`「shadcn 元件規範」「元件 Props 命名」「Tailwind 5 條核心」。下面是最常漏的:

1. **變體寫法**:照 `packages/design-system/ds-canonical/references/cva-patterns.md`「變體 × 實作模式對照」。
2. **關閉類的命名**:`onDismiss`、`onClose`、`onCancel`、`onRemove` 意思不同;清空欄位的值用 `clearable`,沒有自己的 callback(`packages/design-system/ds-canonical/references/props-naming.md`)。
3. **內距與圖示尺寸**:照 `packages/design-system/ds-canonical/references/ui-dev-rules.md`「Padding source 分層規則(三層各自 canonical)」「Icon size 來源分層規則」。
4. **Field 家族**:預設 `size="md"`(`packages/design-system/src/tokens/uiSize/uiSize.spec.md`「Field Height」)。
5. **改了 `defaultVariants`**:規格、檔頭註解、設計規格頁一起改。
6. **元件中繼資料**:tsx 結尾 `export const <name>Meta = { … } as const`(近例 `Tag/tag.tsx` 的 `tagMeta`),欄位 `component` / `family` / `variants` / `sizes` / `defaultVariant` / `defaultSize` / `states` / `tokens`(`bg` / `fg` / `ring`)。從 cva 與實際用到的 token 抄,不憑空填。
   - `variants` 與 `sizes` 的名稱必須與 spec 檔頭一一對上。
   - 值只能是純字面值,或同檔單行的大寫字面常數(例:`TAG_HEIGHT_PX.sm`);引用別的檔會讀不懂。
   - 資料夾名與檔名不同(例:`Menu/menu-item`)時,寫在與 spec 同名的那支 tsx。
   - 自驗 `node scripts/gates/static/compile-stories.mjs <Name> --check`;PR CI 對全部元件跑同一支,缺中繼資料或讀不懂都會紅。
   - 公開元件還要在 `scripts/data/visual-assertions.json` 有至少一個視覺場景(寫法見該檔 `$schema-note`)。這時還沒有範例,自驗印出「沒有視覺場景」先不管,Phase 5 第 4 步補;沒補,PR CI 會紅。
7. **型別證明**:`npm run build:lib` 過(根目錄 `tsc --noEmit` 一個檔都不檢查、`tsc -b` 不檢查 DS 原始碼,都不算)

### Phase 5 — 建立 Storybook 文件

1. 看元件的行為與 `cva`,列出它有哪些特性(有變體、可以關閉、會載入……)。照 `packages/design-system/ds-canonical/skills/story-writing/references/category-templates.md`,把對應的 `traits` 寫進規格檔頭。哪一項適不適用容易看錯時,才在規格補一句說明。
2. 執行 `/story-writing` 寫頁面。公開元件寫三種頁面,分工照 `packages/design-system/ds-canonical/rules/story-rules.md`「三層定位」。內部元件依 `src/story-governance/category-matrix.json` 提供參考。那個檔在 `packages/design-system/` 底下,內部元件看 `internal` 那一類要哪些頁面。
3. 拿頁面沒有直接示範過的新問題,只看寫好的頁面回答:該不該用它、怎麼操作、為什麼是這個結果。答不出來,就補在該回答的那一頁;不用每個條件各寫一例。
4. 公開元件在 `scripts/data/visual-assertions.json` 補至少一個視覺場景,再跑一次 `node scripts/gates/static/compile-stories.mjs <Name> --check`。沒有紅才進 Phase 6。

### Phase 6 — Self quality-gate(exit check)

執行 `/component-quality-gate`,範圍是這支元件。它包含 35 項、畫面與程式整潔,全部過才算做完。沒過就照下表回到那一步,修完再跑:

| quality-gate 的發現 | 回哪個 phase |
|---|---|
| 名字跟既有元件撞語義 | Phase 1(改名後重過 Checkpoint 1) |
| Layout Family 判錯 / 不消費 MenuItem | Phase 2 |
| spec 漏段 / 定位不明 | Phase 3 |
| cva 結構錯 / 硬色 / token 漏 / 中繼資料對不上 | Phase 4 |
| 範例用 Option A/B/C 或虛構情境 | Phase 5 |
| 視覺稽核對比不過 | Phase 4(改 token),重跑 Phase 6 |
| 視覺稽核幾何不過(等高 / 對稱內距 / 間距) | Phase 4(改 tsx,或寫明斷言的理由),重跑 Phase 6 |

過了就回報使用者:「元件 {Name} 建立完成」,附 `/component-quality-gate` 的簽結報告。
