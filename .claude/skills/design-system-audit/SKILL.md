---
name: design-system-audit
description: Systematic audit of this design system for world-class quality. Runs the full audit dimension list(per `## The audit dimensions` section) covering spec hygiene / code correctness / a11y / naming / tokens / patterns / canonical governance consistency / Layout Family compliance / prop value collisions / shadcn alias leakage / home-name-vs-scope fit / spec hardcoded-values, and remediates actionable findings under the shared authority classifier. Invoke via /design-system-audit when asked to audit, re-audit, check quality, or verify design system health.
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md; provider: claude; do not edit this adapter view. -->

<!-- provider-binding: profile=repository-legacy-surfaces-v1; provider=claude; strategy=generated-binding-header; assumptionCount=66; assumptionFingerprint=sha256:8a0c346baca7fdca3687b049231c2bdf241b7faa045e2877f0a86771ef55f4a7; evidence=packages/governance/canonical/providers.json#claude -->

## Provider binding contract

This canonical workflow contains a committed inventory of legacy assumptions. Resolve them exactly as follows; an unavailable resolution or inventory drift is `ADAPTER-BLOCKED`:

- `provider-identity`: Treat historical provider names as provenance labels, never as the current runtime identity.
- `provider-surface-path`: Resolve legacy repository paths through generated views while treating ds-canonical as the semantic owner.
<!-- @implements AGENTS.md#稽核 canonical 「| 3 Periodic deep | user 說要發版或稽核 / token 大改 / 超過 90 天沒跑 | full DS | `/design-system-audit --deep` |」 -->
<!-- @implements AGENTS.md#稽核 canonical 「**Consistency 類稽核必 Phase 0 全掃再判**」 -->
<!-- @implements AGENTS.md#稽核 canonical 「先全 DS 掃完(NO-SAMPLE)→ 跨元件去重 → **最後一次**列決策清單給 user 拍板;**禁**途中逐元件問」 -->
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「AI 執行(`ai-mechanical`),**觸發必須是機械條件**:門檻 / 計數 / 事件 → session_start / UserPromptSubmit 注入、Stop 擋,或 release:status 提出;禁止靠 AI 記得」 -->

# Design System Audit (Groups A–Q + Future-proof preflight; dim count canonical per `dispatch-audit-dims.mjs` SSOT — 下游寫死的 dim 數由 `sync-governance-counters.mjs --check` 比對實數)

> **Budget note**:本檔 = N-dim **registry SSOT**(N 以 `node scripts/tools/dispatch-audit-dims.mjs` 輸出為準,禁 hardcode)。好幾支程式直接讀下面的維度表,所以表不拆檔;行數上限只寫在 `hooks/lib/_size_budget.sh`。

Purpose: catch every bug class this project has shipped historically PLUS structural gaps relative to Polaris / Material / Atlassian / Ant / Carbon / Apple HIG. Each audit has a clear rubric tied to `packages/design-system/ds-canonical/rules/`, canonical references, or an owning spec.

**分權(本檔只寫這一次,以下各 Phase / Gate / 表格都照這句)**:照 `AGENTS.md`「# 自主執行 canonical」—— 工程／治理 remediation(含大範圍 scope、補 dim／修 mapping、環境與建置修復)standing-delegated AUTO,不得把工程或 compute 策略選擇交給 user;只有會改產品／UI／UX SSOT、且 evidence 收斂後仍有真取捨(= P2H),或撞到共同 bootstrap `canonical-decision-authority` 區塊列的 human-only boundary,才停;independent review 只在 task／deliverable 明確要求時才加。

## Skill 生態位 + 6 維對齊

本 skill audit **DS 本身**(`packages/design-system/src/` 內部 spec / cva / SSOT / layout primitives)。Consumer 層 UI(`apps/<app>/src/**`,含比稿 `src/explorations/`)走 `/product-ui-audit`。兩 scope 正交。

6 維裡,本 skill 判 **D1 設計語言 + D2 程式語言**(下面的維度全表,Phase 1–3);D3 效能、D4 UX、D5 視覺、D6 原則自檢接哪支技能、什麼時候跑 → 「Phase 3.5」。

## When to run / preconditions

- User 說 audit / 檢查 / verify / world-class / release / token 大改
- 機械觸發:`npm run release:status`「防線健康」列出 /design-system-audit 到期(最後一次證據驗齊超過 90 天;沒有驗齊過標量不到。紀錄由 `verify-deep-audit-coverage.mjs` 驗到 `coverageStatus=complete` 時寫,開了頭沒做完的不算)。觸發層級與每一條確定性指令該在哪裡跑(多數已在 PR CI 必過;PR CI 已跑過的維度用 `run-deterministic-deep-audit.mjs --from-ci` 讀同一個 commit 的 CI 結果、不在本機重跑)見 `references/rule-placement.md`「觸發層級」與 `references/failure-class-registry.json` 的 `defenses`
- Working dir = project root；record current worktree fingerprint and preserve unrelated dirty changes。Dirty worktree 本身不是 user checkpoint；無法隔離 overlapping edits才 fail closed
- `AGENTS.md` shared bootstrap + `packages/design-system/ds-canonical/{rules,references}/` 的 applicable canonical 必先 fully read(規則隨時間變,不憑記憶；provider instruction/view 不得取代 canonical source)

---

## The audit dimensions(Groups A–Q,full list per below;count 以本表為準,下游寫死的數字由 `sync-governance-counters.mjs --check` 比對)

怎麼分給代理:先跑 `node scripts/tools/dispatch-audit-dims.mjs --summary`。它列為 heavy 的,一維一個代理(從批次裡抽出來);其餘照它印的批次併著跑。第 1、5、15 維要讀內容判的部分併在第 6、9 維一起讀(那兩列有寫),不另派代理。

每列寫抓什麼、誰判。程式或 hook 判得到的,讀同一個 commit 的 PR CI 結果,不另寫搜尋重做(讀法見 [audit-prompts.md](references/audit-prompts.md) 開頭);要讀內容判的,該檔有同編號那一段就照那一段,沒有就照這一列。

### Group A — Correctness (bug-class guards, P0 priority)

| # | Audit | What it catches |
|---|-------|-----------------|
| 1 | **cva defaultVariants 三方漂移** | `cva()` vs spec prop table vs tsx docblock vs anatomy prop table disagreement on default value。寫入當下 `check_canonical_propagation.sh` 只擋規格句子裡寫的預設值與程式不同;規格表格、檔頭註解、anatomy 表沒有程式比,由第 9 維逐檔讀元件時一起判 |
| 2 | **SSOT dead link** | `xxx.spec.md「HEADING」` pointers that don't resolve to a real heading |
| 3 | **SSOT reciprocal** | A → B pointer exists but B → A reverse pointer missing (`packages/design-system/ds-canonical/references/spec-rules.md`:reciprocal 必須存在)。由 `node scripts/gates/static/add-reciprocal-pointers.mjs --check` 判 |
| 4 | **Tailwind v4 / tailwind-merge grep** | `className="[--foo]"` (needs `var()`) / unused Swatch helper / registered group mismatch |
| 5 | **Token 消費紀律** | Hardcoded hex / rgb / px color values in `.tsx` when a semantic token exists。**確定性指令只驗孤兒 token(`audit-orphan-tokens.mjs`,同第 48 維),不看硬寫值**;硬寫值由第 9 維逐檔讀元件時一起判,本維的收據不得寫成「硬寫值已驗」 |

### Group B — Spec hygiene (world-class DS rubric, P1 priority)

| # | Audit | What it catches |
|---|-------|-----------------|
| 6 | **Spec Rule A 文字品質** | Visual descriptions / pixel leaks / physical metaphors in `.spec.md` (belong in stories)。同一次逐份讀規格時,一起判第 15 維的規格段內一致與跨規格整段重複 |
| 7 | **Spec Rule B 邊界案例** | Missing disabled/loading/empty/dark mode/density/icon-only coverage (apply scope defaults) |
| 8 | **7-維度 對標覆蓋** | 逐份規格對照 `rules/spec-rules.md`「核心原則」列的對標維度(清單只住那裡) |

### Group C — Code conformance (P1 priority)

| # | Audit | What it catches |
|---|-------|-----------------|
| 9 | **shadcn passthrough 完整度** | Missing `React.forwardRef` / `displayName` / `asChild` / `...props` spread / Radix `data-state` retention。同一次逐檔讀元件時,一起判第 1 維(預設值)、第 5 維(硬寫值)、第 15 維(檔頭註解)沒有程式判的部分 |
| 10 | **a11y 基本覆蓋** | icon-only without `aria-label`, interactive elements without ARIA role, missing keyboard handlers |

### Group D — Story layer (designer-facing, P1 priority)

| # | Audit | What it catches |
|---|-------|-----------------|
| 11 | **Story 層 coverage — category-aware** | 依 `src/story-governance/category-matrix.json` 的 `requiredStories` 核對各類別。由 `node scripts/gates/static/check-three-layer-stories.mjs --check` 與 `node scripts/gates/static/category-classification-invariant.mjs` 判。**Component → 三層**(展示/設計規格/設計原則)，內部元件只需提供組合參考。 |
| 12 | **Story 人話範例** | 檢查讀者能否看懂範例的任務，找出佔位文字、內部代號和不切實際的情境。 |
| 13 | **Anatomy Figma-inspect 完整度** | 依 `story-writing/references/anatomy-standard.md` 核對章節、顯示名、略過理由與檢閱器的實際結果。 |

### Group E — System-level consistency (P1 priority)

| # | Audit | What it catches |
|---|-------|-----------------|
| 14 | **命名一致性 + repository hygiene** | 機械核心:`node scripts/gates/static/naming-structure-invariant.mjs`(component PascalCase / file kebab / 主檔對應)+ `node scripts/gates/static/repository-hygiene-invariant.mjs --profile=authority --check`(全 Git worktree inventory、top-level home purpose、transient junk、declared symlink、排除 generated/fixture/baseline/archive 後的 exact duplicate)。判準 SSOT:`packages/design-system/ds-canonical/references/repository-hygiene.md` + policy JSON。其餘命名規則、每個檔屬哪一類、能不能刪 → `audit-prompts.md`「14.」。Deep mode 另枚舉 managed-repos，逐一稽核當前 runtime 可用 repo；不可用者標 unobserved，不冒充 PASS。 |
| 15 | **Cross-doc 一致性** | 確定性指令 `audit-content-quality.mjs` 只驗 story 的命名、章節、文字樣式與退役用字;其餘判準各由哪一維負責 → `audit-prompts.md`「15.」。其中要逐份讀的(規格段內不一致、跨規格整段重複、檔頭與行內註解過期)容易被略讀漏掉,正式稽核另做 `packages/design-system/ds-canonical/skills/deep-audit-cross-codex/references/phase-a-workflow.md`「5. Triage and verify」的 **adversarial source verification**;`check_audit_post_report_validator.sh` Validator F 只檢查關鍵字,範圍見 meta-patterns M32 |

### Group F — Architecture compliance (P1 priority, session-learned)

| # | Audit | What it catches |
|---|-------|-----------------|
| 16 | **Layout Family 宣告** | 每個 component spec 第一段必須宣告「Layout Family: 1/2/3/4」或明示「非 family（self-contained / composite）」; 缺漏代表元件遊離於系統 |
| 17 | **Prop value 跨元件認知衝突** | 同字 literal 在不同元件作 prop value 但語義衝突(`text` 是 Button `variant="text"` 文字樣式,若 FileItem `mode="text"` 變成「文字為主呈現」= 雙語義,consumer 混淆)——命名三 test 第 3 條強制檢查 |
| 18 | **shadcn compat alias 回流檢查** | 元件 code 用了 shadcn 別名(`bg-popover` / `text-muted-foreground` / `bg-accent` 等)而不是我們的 token;`npx shadcn add X` 新生成的 code 最容易帶進來。完整 deny-list SSOT:`tokens/utility-registry.json`(新增 alias 改 registry)。由 hook `lib/_token_hygiene.sh` 與 `check_opacity_token_usage.sh` 判,該換成哪個 token 印在 hook 訊息裡 |

### Group G — Home governance + spec hygiene (P1 priority)

| # | Audit | What it catches |
|---|-------|-----------------|
| 19 | **Home-name-vs-scope 一致性** | classification folder 名稱若與實際 scope 偏離(item-layout 裝 4-family taxonomy → rename item-anatomy 的學到的教訓);charter README 說的「這裡收 X」與實際內容是否一致 |
| 20 | **Spec 硬寫機械化值檢查** | spec.md 不該有 `5.5px` / 完整 Tailwind class lists / cva object literals — 這些屬 tsx;spec 只記錄「為什麼」的判斷性描述 |

### Group H — Consumer-layer consistency (P0 / P1,2026-04-22 新增)

| # | Audit | What it catches |
|---|-------|-----------------|
| 21 | **連續 item list wrapper gap**(consumer 層 Consistency)| consumer stories / app code 的 `.map()` list wrapper gap 是否對齊 item 元件的「List wrapper canonical」。FileItem 清單由 hook `check_item_list_gap.sh` 判;其他卡片列、hook 認不出外層的寫法 → `audit-prompts.md`「21.」 |
| 22 | **視覺容器 inner breathing**(consumer 層 Absolute)| consumer 自建的視覺邊界容器(permanent bg / border / shadow 三擇一)是否有 inner padding。沒有 hook(`check_container_breathing.sh` 已 retired),只有本維判 → `audit-prompts.md`「22.」 |

### Group I — Story auto-compile drift(2026-04-24 新增 C Phase 4)

| # | Audit | What it catches |
|---|-------|-----------------|
| 23 | **Story canonical-drift + Migration coverage**(spec/tsx vs stories) | 由 `node scripts/gates/static/compile-stories.mjs --all --check` 判(讀同一個 commit 的 PR CI,讀不到才本機跑),兩類 finding:(a) 已 migration 元件 key 不齊 = **P0 drift**(立即修);(b) 未 migration 元件(無 `componentMeta` export / 無 spec frontmatter)= **P2E migration pending**(照 `/new-component` Phase 3、4 的寫法補齊,不 silent skip、不等 milestone sign-off)。`--deep` 要做到全 DS 元件都 migrated + 0 drift 才算完成 |
| 24 | **Story 範例重複性** | 逐一比較同元件三層的讀者任務，再跨元件比同一條通用規則，找出操作、結果與判斷全部重複的例子。 |
| 25 | **Story 必要性 grounding** | 依 `rules/story-rules.md`「規格與範例雙向檢閱」驗證各例的規格依據、移除影響及新情境。 |

### Group J — Form & state integrity(2026-04-24 新增,補 24-checklist #3+#12 gap)

| # | Audit | What it catches |
|---|-------|-----------------|
| 26 | **Controlled / Uncontrolled dual-mode coherence**(Absolute)| form-like 與 overlay-like 元件的 dual-mode prop pair 完整性:缺一邊、沒有 callback、內部 state 蓋掉 prop。刻意單一模式須 spec.md rationale。元件清單、對照表與判法 → `audit-prompts.md`「26.」 |

### Group K — Code quality hygiene(2026-04-24 新增,補 clean code 缺口)

| # | Audit | What it catches |
|---|-------|-----------------|
| 27 | **Clean code 量化**(auto-chain `/code-quality-audit`)| `any` 使用(無 `// any-allow` escape) / dead export / tsx file-size budget 500(cap 800) / long function > 80 行 / circular dep / magic number。進階模式 `--deep` 讀 CI 在同一個 commit 的 scope=all 結果、不重跑(讀不到才本機跑);其他模式 scope=changed |

### Group L — Story splitting principle(2026-04-26 新增)

| # | Audit | What it catches |
|---|-------|-----------------|
| 28 | **Manual story 拆分原則 alignment** | 依 `rules/story-rules.md`「範例最高準則」檢查同一操作是否拆散，及樣式、尺寸和狀態對照是否放錯頁。 |
| 29 | **Trait-based展示 stories compliance** | 對照規格宣告的 `traits` 與 `story-writing/references/category-templates.md`，核實對應頁面和可操作的情境。 |
| 30 | **Principles canonical compliance** | 依 `story-writing/references/category-templates.md` 查使用指引、分篇與命名，再確認讀者能據此選用元件。 |

### Group M — Overlay body API discipline(2026-05-01 新增)

| # | Audit | What it catches |
|---|-------|-----------------|
| 31 | **Overlay body 無 stripped-padding boolean variant** | 浮層的 body 元件不得有 `flush / naked / bare / stripped / unpadded / noPadding / paddingless` 這類 boolean prop。body 裡放清單時,由 consumer 只撤左右內距(`!px-0`)+ 清單外層標 `data-layout-region="unbounded"`(上下由容器自己判,不寫 `!pt-0` / `!pb-0`);做法與理由住 `overlay-surface.spec.md`「List-as-region in overlay body」。Dialog / Sheet / Popover 由 hook `lib/_overlay_handcraft.sh` Check 6(`post_edit_dispatcher.sh` 消費)判;其他浮層元件(例 FileViewer body)逐檔判同一件事。例外 = 同一行或上一行 `// overlay-body-stripped-variant-allow: <理由>`(必含 ≥3 家世界級對照 + multi-row hold 保證)。multi-row hold = 清單上方再加一列搜尋或橫幅,留白仍然對;做法見同一份規格「When list 上方有 search / banner(multi-row)」|
| 32 | **Filter operator registry SSOT consumption**(M17)| consumer 的篩選運算子必取自 `OPERATOR_REGISTRY`(SSOT:`DataTable/filter-operators.ts`),不得自己列 op 字串,也不得自己從 op 推值的形狀。判法與豁免 → `audit-prompts.md`「32.」 |
| 33 | **Component classification + abstraction discipline**(M18(含原 M21)+ M22 + M23)| 六項:Internal / Components 歸類、過早抽象、子元件檔案過度、benchmark 沒有來源、外部參考蓋過 DS 既有的規則、benchmark 欠債必為零。逐項判準 → `audit-prompts.md`「33.」 |

### Group N — State precedence + chain invariants(2026-05-04 新增,M24/M25 codify)

| # | Audit | What it catches |
|---|-------|-----------------|
| 34 | **Disabled state 顯著性 precedence**(M24)| Field family disabled mode → 內 placeholder/value/icon 全切 `text-fg-disabled`(非 muted)。Hook `check_field_family_invariants.sh` A.4 只看 placeholder,而且同檔只要有一處寫了停用狀態的換色(例 `disabled:placeholder:text-fg-disabled`)就整檔放行;value、icon,以及同檔有多個 placeholder 的,逐元件判 |
| 35 | **Layered chain invariant — overlay scroll**(M25)| Overlay primitive → SurfaceBody 中間 wrapper 必 `flex flex-col h-full`,斷一層 = body 不 scroll。Hook `check_pattern_invariants.sh` C.1 只判寫了 `w-[…]` 固定寬的那一層 `<div>`;其他包層逐元件判 |
| 36 | **Naked variant cell-as-input row-mode propagation**(M19)| `variant="naked"` consumer 內 wrapper 必 import + apply `nakedCellRowModeAlign` SSOT。由 `scripts/gates/static/audit-data-table-row-mode-ssot.mjs` 與 hook `check_field_family_invariants.sh` A.1 判 |
| 37 | **Field state machine 「focus dominates everything — 除 error」**(M19 v13.3)| 禁 per-control `(open\|isOpen) && 'border-primary'`(Field default 處理)、naked variant 禁平行 outline ring;另禁在欄位外框上認 `data-[state=open]` 換框色(AI 工程判斷),欄位自己的浮層開著時的框只認 `data-field-open`。規則與邊界的唯一出處 `field.spec.md`「Field state machine SSOT」。由 hook `check_field_family_invariants.sh` A.3 判 |
| 38 | **Inline-action gap canonical** | `<ItemInlineAction>` sibling gap = `gap-2` (8px) per `inline-action.spec.md`「多個 Inline Action 並排」。Hook `check_pattern_invariants.sh` C.2 只判 inline action 的直接排版容器,其餘 → `audit-prompts.md`「38.」 |
| 39 | **Row-layout slot primitive consumption**(M1+M17)| 禁自刻 `<span h-[1lh] shrink-0 flex items-center>` 或 `<span line-slot shrink-0>` slot wrapper(item-anatomy / field-wrapper 外),必消費 `<ItemPrefix>` / `<ItemSuffix>`。`line-slot-[…]`(帶錨線的家族預設)與沒有 `shrink-0` 的撐寬格子不算(正本 `element-anatomy.spec.md` 第一行中線)。錨線 = 那一列第一行有多高;家族預設 = 某一類元件自己訂好的格子高(例:表格的 `line-slot-[var(--table-first-line)]`);撐寬格子例:Steps 水平連接線的 `line-slot flex-1`。由 hook `check_pattern_invariants.sh` C.4 擋 |

### Group O — Storybook content quality(2026-05-15 user-mandated,gap 補)

User 2026-05-15 verbatim 抓「DS 深度稽核漏 storybook content quality」+「title 是否夠有 title 的感覺」+「應該要全盤檢查並避免下次深層稽核又漏東漏西」。對應 `governance/planning/storybook-governance-gap-2026-05-15.md` 完整 enumeration。

| # | Audit | What it catches |
|---|-------|-----------------|
| 40 | **Title 命名 quality** | 依 `story-rules.md`「Title 命名」區分類別。第 40 至 42 項由 `node scripts/gates/static/audit-content-quality.mjs --check` 全量判(讀同一個 commit 的 PR CI,讀不到才本機跑),不抽樣。 |
| 41 | **Story name jargon** | 依 `story-rules.md`「Title 命名與顯示」檢查讀者看見的名稱，排除內部代號、參數及樣式類別。 |
| 42 | **範例佔位符 / 抽象代號** | 依 `story-writing/references/example-selection.md` 檢查示範資料和文案，確認能辨認任務。 |
| 43 | **Reader-facing guidance + technical-probe classification** | 逐頁核對 Autodocs 導讀與使用指引，再逐例確認 `test-only` 只保留測試用途。 |
| 44 | **Public vs Internal classification**(2026-05-23 user 拍板;**2026-06-06 refine intent-based**,SSOT in `packages/design-system/ds-canonical/rules/ui-development.md`「Public component vs Internal primitive canonical」段)| 元件或 pattern 的公開 / 內部歸類不合該段的判準,或標示(資料夾、frontmatter、storybook 標題、`@internal`)與歸類不一致。步驟與例外 → `audit-prompts.md`「44.」 |
| 45 | **Mechanical output structural validation** | 第 23 項的指令比對變體與尺寸的名稱。無障礙與三層互連由第 13 項看實際頁面。 |
| 46 | **Manual vs Mechanical boundary** | 查手寫範例有沒有重抄規格矩陣，逐項核實 `@story-trait-rationale:` 指向的操作。 |

### Group P — World-class tier(2026-05-17 加,codex 共識)

| # | Audit | What it catches |
|---|-------|-----------------|
| 47 | **Tailwind utility registry compliance** | 繞過 SSOT 的 utility。`packages/design-system/src/tokens/utility-registry.json` 的 block 清單由 `check_opacity_token_usage.sh` 判;`gap-px` / `gap-0.5` / `gap-1.5` 與 `w-1/3` 這類分數寬 hook 不出聲,只由本維逐處判:規格有寫例外 → 合規,沒有 → 違規(判法見 `audit-prompts.md`「47.」末段) |
| 48 | **Unused / orphan token detector** | 由 `node scripts/gates/static/audit-orphan-tokens.mjs --check` 判(讀同一個 commit 的 PR CI,讀不到才本機跑);不要自己 raw grep `var()`(會把經過 Tailwind 轉接等合法用法誤報成沒人用)。哪個 token 屬哪一類保留,讀分類表 `packages/design-system/src/tokens/token-registry.json` 的 `retention` 與各列 `retain`;每一類為什麼保留,看同夾的 `orphan-tokens.spec.md`。產品可讀的名字不以設計系統看不到讀者為由退場(該 spec「退場流程」)。0 真孤兒 = PASS;有真孤兒 → 工程 evidence 能證明無 UI/UX effect 則自主 retire／補分類；若會改視覺 SSOT 且存在真取捨才 human-only。規格「消費者」段寫的是否屬實 → `audit-prompts.md`「48.」 |
| 49 | **a11y axe-core 自動跑 + contrast ratio** | 由 `npm run a11y:check` 判(讀同一個 commit 的 PR CI,讀不到才本機跑;`scripts/gates/browser/audit-a11y.mjs`:headless axe 對每 story 跑 wcag2a/wcag2aa 含 color-contrast AA + baseline-diff gate);WCAG AA contrast ≥ 4.5:1(text)/ 3:1(large text / UI) |
| 50 | **Bundle size budget per component** | Per component gzip size 上限(eg. Button ≤ 5KB / DataTable ≤ 50KB);CI fail if regress > 10%。已建成:兩種上限同住 budget SSOT `packages/design-system/bundle-budget.json`(原始 byte `totalKB`/`entriesKB` + 含相依 gzip 的 `sizeLimit` 段;根目錄 `.size-limit.mjs` 只由 `sizeLimit` 段推導,package.json 不得再有 `size-limit` 段)+ `node scripts/gates/static/check-bundle-size.mjs --check`(PR 閘,兼驗 size-limit 只讀得到推導那份)+ `--init` 一次重設兩段，並由 `deep-audit-deterministic-plan.json` Dim 50 與非 blocking drift monitor 執行；standard release 只依 protected required CI。|
| 51 | **Theme / density visual matrix** | Deep mode 每 core story 跑 `scripts/gates/browser/visual-audit.mjs --matrix=theme-density` 4-cell(light/dark × density-md/lg)截圖。只截圖,還沒有 baseline 可比,不得寫成「沒有差異」。HC 尚未建 baseline,只列缺口；RTL 依 `packages/design-system/README.md#compatibility-matrix` 明確不支援，不得宣稱覆蓋 |
| 52 | **Header canonical cross-family invariants**(W1-W6)| chrome / overlay header 的六條不變式:Tabs 怎麼接進 header、內距、高度、疊放、尺寸 → `audit-prompts.md`「52.」。W1、W3 與手刻 ChromeHeader 由 `chrome_header_dispatcher.sh` 判(`lib/_header_with_tabs_border.sh` / `lib/_tab_lg_chrome_header_equal.sh` / `lib/_chrome_header_handcraft.sh`),其餘四條逐份判 |
| 53 | **Code-to-spec reverse drift check**(2026-05-17 user 抓 Phase 1 漏抓 FileViewer h-14 spec drift,新加 dim)| 規格還寫「固定 h-NN」「寫死」,程式卻已改用 token = drift;與第 15、20 維(規格 → 程式)方向相反。Hook `check_spec_class_drift.sh` 判它認得的寫法(spec 檔頭 `@spec-class-drift-allow` 整檔豁免),其他說法 → `audit-prompts.md`「53.」 |
| 54 | **M23(d)(原 M35)Nearest same-purpose canonical compliance** | 對每 `*.stories.tsx` wrap 既有 primitive(Sidebar / DataTable / ChromeHeader / Dialog / Sheet / Popover)的 file 跑:(a) 檔頭含 `@story-baseline:` cite marker?(b) `packages/design-system/ds-canonical/references/story-baseline-registry.json` 內 primitive 的 `requiredHelpers` 全 import?(c) `antiPatterns` regex 任一 match → fail?(d) `buttonCanonical` button variant + size + iconOnly + pressed 全 satisfy?Hook `check_story_invariants.sh R8` write-time enforce(antiPattern 命中 = P0 BLOCKER,2026-06-02 升級;2026-12-20 BL-760 起 registry 只收 severity block,原本只出聲的 warn 兩條升擋),本 dim batch verify。|
| 55 | **Token cross-namespace mapping integrity**(2026-05-20 codify per user 抓 red→deep-orange bug 100+ audit 沒發現)| `tokens/color/semantic.css` 每 hue interaction token(`--blue-hover` / `--red-hover` / ...)必指向**同名** primitive,**禁**跨 hue 混;status semantic(`--error-hover` 等)直指 primitive。12 個 hue 的名單與判法 → `audit-prompts.md`「55.」 |
| 56 | **AppShell primary-header consistency** | 對每 consumer `.tsx`(stories / app code)裡的 `layout="primary-header"` verify 3 條:(V1) 同 file 含 `globalHeader=` prop;(V2) 不含裸 `<SidebarHeader>`,**例外**:正向「這一份畫在 Menu 浮層裡」條件(`useSidebarSurface() === 'overlay'`,或 const 初始值就是它)裡補品牌;只看整個 Menu 的 `display.menu === 'overlay'` 不算,不豁免;(V3) 不含 `<SidebarFooter>`,**無**浮層豁免。規則與理由住 `app-shell.spec.md`「WorkspaceBrand 放置 SSOT」+「帳號入口(Account entry)放置 SSOT」段。由 hook `lib/_app_shell_primary_header_consistency.sh`(via chrome_header_dispatcher)判,可 escape `// @app-shell-primary-header-allow:` |
| 57 | **M29 DS Anchor Preflight enforcement coverage**(2026-05-26 codify per user verbatim「該程式化的都沒程式化」)| 對每 `*.tsx`(production code,非 stories / test)grep wrap DS primitive(`<Sidebar>` / `<AppShell>` / `<DataTable>` 等)→ 檔頭含 `@story-baseline:` marker 或 inline 3-column owner table。「動手前有沒有讀過規格或 story」要看當時的對話,只有寫入當下的 hook 判得到;稽核時改驗 hook 還登記著、配對測試是綠的,不重判過去的對話。Hook `check_ds_anchor_preflight.sh` write-time P0 BLOCKER(escape `GOVERNANCE_BYPASS_DS_ANCHOR=1` audit-logged)。對應 meta-patterns.md M29 + self-verify.md Pre-edit phase |
| 58 | **Fork-user 治理鏈 enforcement**(主路徑 = committed-config + exact npm corpus，免 plugin)| 執行面在 consumer 端，兩道都由 template 出貨：(a) committed SessionStart launcher `governance/bin/inject_fork_governance_preamble.sh` 只做唯讀驗證並輸出短狀態 —— 已安裝套件或 fork manifest 缺 → `GOVERNANCE-COMMON-INSTRUCTION-UNAVAILABLE` 並指向公開入口 `npm run setup:all`，共用指令檔缺 → `GOVERNANCE-BOOTSTRAP-MISSING`；(b) 已安裝的 hard gate `packages/design-system/ds-canonical/fork/consumer/governance-check.mjs`（`npm run governance:check`；`setup:all` 與 template 的 consumer CI `verify:consumer` 都會跑）—— committed launcher 缺或與出貨版不同 → `GOV-ADAPTER-005`，fork manifest 缺 → `GOV-CORPUS-001`。launcher 缺的修法是 reviewed full-snapshot PR（`infra/governance/consumer-upgrade-protocol.json`），禁止 mutable self-bootstrap。共用 launcher 只 materialize 一次到 `governance/bin/`，各 provider 設定共同引用；`fork-governance-dispatcher.sh` 讀 exact npm manifest 跑官方 hooks(exit 2 轉發 BLOCK;manifest 缺時 native feedback 不 brick)。DS 端確定性證據 = `scripts/tests/test-fork-governance.mjs`：兩道各有兩面對照，並證刪除整個 `.claude` 後 Codex dispatcher 仍完整 |
| 59 | **Target-bound authority preflight scope coverage** | `check_substantive_edit_approval_preflight.sh` scope 涵蓋 `packages/design-system/src/**`、`apps/**.{tsx,ts,css}`、`node_modules/@qijenchen/design-system/**`，每個 MultiEdit target 都經同一 classifier；工程 remediation AUTO，產品／UI／UX真取捨需 exact decision，unknown fail closed。Audit verify 三 scope + allowlist `*.stories.tsx`/`*.test.*`/`scripts/*`。對應 `governance/memory/feedback_ship_then_revert_anti_pattern.md` |
| 60 | **M26 propose-without-benchmark enforcement** | UserPromptSubmit hook `check_propose_without_benchmark.sh` 偵測 user prompt 含 trigger keyword(propose me / give me options / 列 option / 建議…方案·做法 / 哪個比較 / 對齊哪家 / 比稿 / 要怎麼設計 / 該用哪個 / design tradeoff / recommend / world-class 對照;不收「看法」「design」這類籠統詞)+ 過去 20 turns transcript 中 `WebFetch`/`WebSearch` tool_use count < 2 → P0 措辭 directive context inject(exit 0 by design — UserPromptSubmit 不可 exit 2)「propose 前必跑 ≥3 source benchmark」。稽核時看不到別次對話,只驗 hook 還登記著、配對測試是綠的。對應 meta-patterns.md M26 + propose-options/SKILL.md。錨例:2026-05-05 user 反覆糾「為什麼每次都沒 webfetch 只憑印象」 |
| 61 | **Item-list gap(原 M16)+ M23(c) DataTable framework prop conflict enforcement** | PreToolUse hooks 兩 invariant:(a) `check_item_list_gap.sh` — FileItem 清單外層(TypeScript AST:FileItem 往上第一個 JSX 元素,`.map` 算多筆)的 gap 不合 `file-item.spec.md`「List wrapper canonical」(rich form gap-2 / compact form gap-1 / upload-manager gap-0)或外層加 border / rounded / overflow-hidden → 擋(原 M16);(b) `check_datatable_invariants.sh(r2 folded,2026-06-11)` — `ColumnDef` 上下文出現 `size: <number>` 但無 `meta: { width: ... }` → warn TanStack `size:px` vs DS `size:density` 框架 prop 衝突(M23(c))。對應 item-anatomy.spec.md「連續 item 貼邊合法性」(原 M16)+ meta-patterns.md M23(c) + data-table.spec.md |
| 62 | **Fork-user Netlify onboarding canonical**(SSOT `governance/memory/reference_deploy_targets.md`)| Audit product-workspace + fork repos:`netlify.toml` 的 noindex header 與 edge function 接線、`basic-auth.ts` 的三種回應、`package.json` 的 `setup:netlify`、產品說明的部署段;`scripts/setup-netlify-access.mjs` 必對 `netlify-cli@26.2.0` / 5 high(5 個 high 等級漏洞)輸出 `NETLIFY-CLI-AUTO-INSTALL-BLOCKED-001`,只給 Dashboard 指引,未驗證人工設定前 exit 2。逐項判準 → `audit-prompts.md`「62.」 |
| 63 | **Deploy URL auto-reply infra**(2026-05-26 codify per user verbatim「完成部署之後都應該自動回吐部署的連結,每次必定自動回,不論是現在這個 session 還是其他的」)| Audit product-workspace + fork repos:(a) `scripts/deploy-url.mjs` 存在 + executable + 輸出 production 或 preview URL JSON;(b) `package.json` 有 `deploy-url` script wired;(c) canonical hook `packages/design-system/ds-canonical/hooks/inject_deploy_url_after_push.sh` 已由 `registrations.json` 註冊，偵測 `git push origin <branch>` 後 auto inject deploy URL into AI context;(d) hook scope skip `push --delete`(branch cleanup 非 deploy);(e) hook silent skip if no `.netlify/state.json` 或 `scripts/deploy-url.mjs`(DS repo 自身 + 非 Netlify-wired repos 不誤觸發) |
| 64 | **Protected-release five-step SSOT propagation canonical** | 以 `infra/governance/release-workflow.json` 驗唯一 standard graph:`pr-checks → merge → publish → readback → consumer`。(a) one chat(session)= one branch + one PR，main ruleset 禁 direct push；(b) `pr-checks` 只以 required CI + conversation resolution 完成；(c) `release:auto` 依 Standing Authorization續跑 protected merge、npm publish、GitHub/npm exact-version readback與 template exact-version PR/readback，不等 chat trigger；**產品 canary `ajenchen/workspace` 每次自動收到升級 PR,合併由它自己決定**(user 原話見 `knowledge-prune/references/phase-z-cross-repo-ssot-propagation.md` 第 5 步;`release-workflow.json` 標 `upgrade: automatic`、`merge: consumer-owned`:只派工 / 開 PR / 讀回,不合併、不等合併、不算第五步完成條件)；(d) exact version / immutable publish / protected-main consumer readback fail closed；(e) SessionStart mutation、mutable dist-tag dependency、PAT/direct-main fallback 或 skill-specific propagation 副本皆禁止。CI evidence 的 standard 唯一路徑是 `npm run audit:ci-evidence-observe`：一次 live observer 綁 `active PR tree = squash-merge tree = tag tree`、required-check producer、repository_dispatch release/mirror、immutable Release/BOM、三包 npm SLSA provenance，並原子寫 dim 64/66 共用的 observation digest；consumer 證據只要求本次被選中升級的 consumer(選法與 `release:auto` 第五步同一支 `scripts/lib/release-consumer-selection.mjs`),產品 canary 記成 `consumerSelection.consumerOwned`,**禁止為了讓 dim 64/66 變綠而去合併它的 PR**；不經 staging/import/unsigned observation。Retired `release:preflight`、candidate freeze、offline attestation、preview/canary、model certification、soak、fleet promotion可作 optional assurance/history，但不得進 standard blocking graph。 |
| 65 | **Chrome header avatar canonical** | 每 production tsx + DS sidebar stories(showcase / anatomy / principles):`<SidebarHeader>` block 內有 `<ItemAvatar>` = 違反,正確 pattern = raw `<Avatar size={24}>`。依據 `header-canonical.spec.md`「4.5 Chrome header avatar SSOT」/ `sidebar.spec.md`「不隨 item size variant 變」「Chrome 內容的約束」/ `item-anatomy.spec.md`「Avatar 尺寸選擇」的「Scope 例外:Chrome header 不是 row context」。由 hook `check_sidebar_avatar_canonical.sh` r1 判;SidebarFooter / SidebarMenuButton 是 row context,不攔 |
| 66 | **Immutable publish + exact consumer readback** | **CI-ENFORCED / CI evidence**。Audit:(a) `infra/governance/release-workflow.json` 的 publish workflow 只從 protected-main release action發布三個 exact npm packages；(b)同一 release 的 GitHub Release + npm exact version均有 live readback；(c) template(每次)只透過 reviewed exact-version PR 更新，protected `main` lockfile readback 命中該版；產品 canary workspace(`merge: consumer-owned`)只被開出升級 PR,合併由它自己決定,記成 `consumerSelection.consumerOwned`,不要求也不得補造其「已合併」的升級證據；`upgrade: on-request` 的 consumer(目前沒有)未被要求時記成 `not-requested-this-release`；(d) mirror source 必是 `.github/workflows/mirror-to-published-template.yml` 的 `repository_dispatch` success，不得誤寫 `workflow_run`；(e) template/workspace audit SSOT 都是單一 required check `Verify consumer`，被選中 consumer 的 lockfile version/integrity/resolved 必逐包等於 npm live readback；(f) consumer propagation 由 `consumerctl` 的 `governance-release` exact-version PR 契約驗證，禁止 PAT 與 direct-main；(g) credentials 只可暫停當下 action，完成後 `release:auto` AUTO resume。dim 66 必與 dim 64 內嵌同一 observation digest，任一混版即 fail closed。只讀 workflow 原始碼、optional preview/canary／soak、模型判斷或手寫 JSON 不構成 five-step PASS；未掛載外部 surface = `UNOBSERVED`，不得冒充完成。|
| 67 | **SidebarMenuButton implicit-wrap canonical** | 每 production tsx:`<SidebarMenuButton>` 無 asChild 但 children 含 `<ItemAvatar>` 或 `<Avatar>` = 違反(沒 asChild 時 children 全塞進 ItemLabel 單 span → Avatar 與文字垂直堆疊)。由 hook `check_sidebar_avatar_canonical.sh` r2 判。正確 pattern:asChild + `<div role="group">` + `<span data-sidebar="menu-label" className="min-w-0 flex-1 truncate">` per `sidebar.stories.tsx#UserFooter` |
| 68 | **Stories-vs-spec canonical drift**(2026-05-27 codify per user「DS 自己 stories 教錯 = consumer 抄 stories 抄錯」root cause)| 每 component 的三種 stories 教了 spec 明文禁止的 pattern(例:`<SidebarHeader>` 內放 `<ItemAvatar>`)= 違反。**主防線 = R8 registry**(`packages/design-system/ds-canonical/references/story-baseline-registry.json` requiredHelpers / antiPatterns + canonical `check_story_invariants.sh` R8/R9 機械攔)+ canonical `check_sidebar_avatar_canonical.sh`(r1 chrome header avatar / r2 SidebarMenuButton implicit-wrap)具體錨例 hook;`// @canonical-pattern:` / `// @anti-pattern:` 文字 marker **降格為建議性輔助**(2026-06-12 R2 拍板 — 全庫僅 sidebar.stories 2 處採用且無機械強制 = 紙防線,不再「必加」;存在時 audit 順驗其與 spec 一致)。逐份判法 → `audit-prompts.md`「68.」 |
| 69 | **Consumer no-DS-catalog enforcement**(2026-05-27 M31 codex synthesis per user「眼不見為淨」+「做產品真的能使用跟 ds repo 一模一樣的元件做產品嗎?」)| 對 consumer `apps/**/*.stories.tsx` grep:basename 為 `EveryDsComponent` / `AllDsComponents` / catalog naming + `Object.keys(DS).map` iterate-render + mass hand-mock(≥5 distinct `<DS.X>` 單 file)→ 違反(DS catalog 是 DS Storybook 唯一 SSOT,consumer 重寫必 drift,2026-05-27 錨例 7 bug)。Hook `check_consumer_app_invariants.sh(r1,2026-06-11 merge)` PostToolUse Write/Edit BLOCKER,escape `// @consumer-catalog-allow:`。允許 portal proxy(iframe to DS Storybook)|
| 70 | **Consumer @story-baseline enforcement**(2026-05-27 M31 codex synthesis)| 對 consumer `apps/**/*.stories.tsx` grep:用高風險 DS primitive(DataTable / Dialog / Sheet / Popover / DropdownMenu / Tooltip / HoverCard / LinkInput / RadioGroup / CircularProgress / AppShell / Sidebar)但無 `// @story-baseline: <DS-story-path>#<exportName>` marker → 違反(consumer 必 reference DS canonical story 才 enable visual diff CI)。Hook `check_consumer_app_invariants.sh(r2,2026-06-11 merge)` PostToolUse BLOCKER,escape `// @story-baseline-allow:`。SSOT mapping → `ds-story-manifest.json`(DS package ship)|
| 71 | **Consumer DS primitive misuse anti-pattern**(2026-05-27 per user「做產品真的要能使用跟 ds repo 一模一樣的元件」)| 對 consumer `apps/**/*.{tsx,ts}` production + stories。**hook `check_consumer_app_invariants.sh` r3 擋的**(舉例,完整清單在程式裡):`<RadioGroupItem>` 沒寫 `label`(`<SelectionItem>` 只給 DS 內部組合用,產品不直接寫;`selection-item.spec.md`「何時用 / 何時不用」)/ `<LinkInput placeholder=...>` 無 `value`、也無 `defaultValue` / 浮層 story 沒有開著(怎麼寫、哪些浮層不算,見第 74 列)/ 硬寫色值、字級、shadow 繞 token(`bg-[#hex]` / `text-[14px]` / `shadow-md`)/ AppShell slot 餵 raw element(`sidebar={<div>}` 等,`app-shell.spec.md`「Consumer 紀律」)/ 手刻 raw primitive 取代 DS 元件(raw `<table>`+`<thead>`/`<th>`→`<DataTable>` / `<img rounded-full>`→`<Avatar>` / native `<select>`→`<Select>` / `<hr>`→`<Separator>`;❌→✅ 對照表 SSOT = `build-ui-canonicals.md`)。**不算誤用**:`DataTable` 單欄是合法 business schema,column count 不得作 misuse 訊號;`CircularProgress size={number}` 是公開 API 且 spec 明列 16/20/32/48,尺寸適不適合看 context,禁止用 literal-number regex;`Empty` 的 `description` 由型別強制,不另建 regex;rich-text 文件表格要同檔證據齊全才算(判準 owner=`build-ui-canonicals.md#native-table-語意分類app-data-grid-vs-rich-text-document`),缺任一證據仍 BLOCK。**要讀內容判的**(hook 零誤判原則不上 regex):(a) page-level entry 手拼 raw 殼而無 `<DS.AppShell>`(對照 app-shell.spec「何時用/不用」表;愈不用 DS 愈不觸 hook)(b) 手刻 right panel(`w-[Npx] border-l` div,該走 `aside={<AppShellAside>}`)(c) ChromeHeader/頁頂 tabs 沒走 `tabsSlot`(header-canonical.spec「tabsSlot 連動」段)(d) BulkActionBar 內 primary 鈕 / 浮層 shadow(bulk-action-bar.spec 禁止事項)(e) FileViewer toolbar 加鈕不走 `onCapabilitiesChange`(file-viewer.spec「Renderer Registry(延伸機制)」)(f) ChromeHeader 標題、SidebarFooter 名字下面多塞一行(規格規定只有一行:`header-canonical.spec.md`「禁止事項」、`sidebar.spec.md`「SidebarFooter user 區必單行」)。Per-violation cite spec.md file:line。Escape `// @ds-misuse-allow:` 要有理由 |
| 72 | **DS API surface tightening** | 第 71 維攔當前的誤用;本維讓 DS API 強到誤用就過不了型別檢查。真正必填的語意 prop 應在 type 層必填(例 `EmptyProps.description`);不得在無 owner contract 時把公開 numeric size 收成 enum,也不得用 column count 代理內容品質。判準 = `props-naming.md` + 各 spec API 段 → `audit-prompts.md`「72.」 |
| 73 | **Full-story visual+interaction sweep enforce** | Audit report JSON `storyResults.length === manifest.totalStories`(動態讀 `ds-story-manifest.json`,禁 hardcode 數字)。Sample < totalStories = reject(per user「不准抽樣」)。Hook `check_full_story_visual_interaction_sweep.sh` PostToolUse audit-report.json BLOCKER。報告寫了 `"_sampling_allowed": "<理由>"`,這支 hook 會放行:只給不拿來當稽核證據的報告用(例:煙霧測試);`--deep` 與任何宣稱稽核完成的報告不准寫【AI 推導 2026-12-23】 |
| 74 | **Overlay open/focus/Escape probe**(user 7-bug 錨點「overlay 沒彈出」)| Consumer story 用 Tooltip / Popover / DropdownMenu / HoverCard Trigger 必含 `defaultOpen` OR `open={true}` OR `play()` interaction click(Tooltip / Popover / DropdownMenu 只用 `play()` 會被第 71 列那支擋,直接寫前兩種之一)。Trigger-only catalog = reject(visual snapshot 看不到 content)。Dialog / Sheet(模態浮層)不在此列:讀者看的 story 按了才開,照 `rules/story-rules.md`「預設開啟的模態浮層 story」。Hook `check_overlay_open_focus_escape_probe.sh` BLOCKER。HoverCard 的 story 三種都沒寫(滑過才開、截圖看不到內容)時,寫 `@story-trait-allow: missing-opensnapshot — <理由>` |
| 75 | **Exact-version consumer setup** | Fork fresh/cached checkout 必顯式跑公開入口 `npm run setup:all`:先依 committed exact package/lock 安裝、驗簽並執行 role hard gate，再 provision canonical peer CLI；`setup:governance` 只是內部／舊 snapshot primitive。SessionStart 只經 template 出貨的 committed launcher `governance/bin/inject_fork_governance_preamble.sh` 唯讀驗證（同 dim 58），不得 mutation。版本漂移由已安裝的 hooks-off checker 擋（`GOV-VERSION-001/002`、`GOV-PACKAGE-LOCK-002`、`GOV-SUPPLY-001`、`GOV-DEPS-002`）—— 由 `npm run governance:check`、`setup:all` 與 template 的 consumer CI（`.github/workflows/audit.yml` 的 `verify:consumer`，同 dim 58）跑。治理升級只能由 reviewed exact-version PR 帶入完整 lock/adapters；merge 後再跑 setup。`sync-all` 僅能套 authenticated exact-version transition，不得導向任何 mutable dist-tag。DS 端確定性證據 = `npm run test:setup-governance`（`scripts/tests/test-setup-governance.mjs`）。|
| 76 | **Escape marker abuse cap**(2026-05-27 起;那句「不亂加 escape markers」引文出處未能查證,額度數字為 AI 訂,見 hook 檔頭)| 空理由在任何數量都擋;consumer 每檔 ≥3 種 / ≥5 個、每個 apps/<name> 10 個 = 超過額度 → 2026-11-27 起(user 同日 model2 留言「當消費者有合理的理由想要修正應該也要給予可以調整的空間吧？」)超過時每個標記理由 ≥10 字且同內容不重複就放行,否則擋。Hook `check_escape_marker_abuse.sh`;豁免清單 = governance-check `evidence.exemptions` |
| 77 | **Composition-fidelity:conformance-primary,pixel-identity opt-in** | Consumer 對 DS 用法正確性**主要由靜態 conformance 驗**(dim 71 的「硬寫色值、字級、shadow 繞 token」+ `check_layout_space_magic_numbers` + R7/R8),`scripts/gates/browser/composition-fidelity-visual-diff.mjs` 的 pixel/DOM identity diff 改**明確 opt-in**:只比標 `@composition-fidelity-mode` 的 mapping(忠實複製 replica / same-story 跨版本回歸,對齊 Chromatic/Storybook same-story baseline);單獨 `@story-baseline` = conformance 不做 identity diff;0 opt-in → exit 0。**禁** 拿產品範本(內容刻意不同)pixel 比 DS showcase。SSOT `composition-fidelity.md`。CI `.github/workflows/ci.yml`「Composition fidelity」(每個 PR 都跑,失敗時上傳兩邊的圖與差異圖) |
| 78 | **同儕審查的證據對得上** | 目前沒有可驗證的審查路線,報告宣稱做過獨立審查一律擋;有要求卻做不到標 `second opinion: REVIEW-BLOCKED`,沒有要求就明記 `second opinion: not required by task`。Hook `check_audit_post_report_validator.sh` 在寫報告當下驗。簡報內容(同一份清單、同一份判準、不抽樣)由 `deep-audit-cross-codex/references/phase-b-codex-brief.md` 規定,收據的 digest 驗 |
| 79 | **Tailwind v4 wildcard pattern in docs**| `check_tailwind_wildcard_in_docs.sh` P0 BLOCKER:.md/.spec.md/.sh 文件範例 `var(--X-*)` / `var(--X-A/B/C)` 寫法被 Tailwind v4 vite plugin scanner 當 literal class string 抓 → 產 invalid CSS(CSS 變數名禁 `*` `/`)→ Storybook build 死。改用 math notation `var(--X-N) N∈{a,b,c}`。Escape `// @tailwind-wildcard-allow:` |
| 80 | **Addon subdir ship completeness**| `check_storybook_addon_packaging.sh(r1,2026-06-11 merge)` P0 BLOCKER:addon 主檔(`.storybook/addons/*/` + `packages/storybook-config/addons/*/`)import `./utils/*` 等 relative subdir 但對應 dir 沒一起 ship → Rollup `Could not resolve` → CSF parse error cascade → build 死。Escape `// @addon-subdir-skip:` |
| 81 | **Storybook addon preset 必為合法 ESM**(Storybook 10 起;舊版要求的「必 `.cjs`」已翻轉)| `check_storybook_addon_packaging.sh(r2)` P0 BLOCKER:`addons/*/preset.cjs`(10.x 官方不支援 CJS preset)或 `addons/*/preset.{ts,js,mjs}` 用了沒定義的 CJS 全域(`require(` / `require.resolve` 沒有 `createRequire`、`__dirname` / `__filename` 沒宣告、`module.exports`)。官方寫法 `fileURLToPath(import.meta.resolve('./manager.js'))`;本 repo = `packages/storybook-config/addons/ds-devmode/preset.ts` → dist/…/preset.js。依據 Storybook 官方的 MIGRATION.md「The `.storybook/main.*` file and other presets must be valid ESM」。SSOT: `governance/memory/feedback_storybook_addon_preset_esm.md`(含 .cjs / ESM 兩面實測)。Escape `// @preset-cjs-skip:` |
| 82 | **Consumer app story title `Apps/<app-name>/...` namespace**| `check_consumer_app_invariants.sh(r4,2026-06-11 merge)` P0 BLOCKER:consumer apps `apps/<name>/**/*.stories.{tsx,ts,mdx}` 的 `title:` field 必開頭 `Apps/<app-kebab-name>/...`(per `packages/design-system/ds-canonical/rules/story-rules.md`「Title 命名」)。錯 prefix → Storybook glob 撈到 2 個同 id story → build duplicate warning + 只顯第一個 → 新 app 在 sidebar 不可見。Hook 從 file path 自動推 expected prefix。DS-internal stories(`packages/design-system/**`)走 `Design System/...` 另條 canonical,out of scope。Escape `// @app-story-title-skip:` |
| 83 | **Fork-context runtime + naming SSOT**(2026-05-29 codify per user「fork 後 fork user 在自己獨立環境下仍能如預期運行」)| 第 62、63、64 維沒驗的四件:**(a)** Hook fire integrity in fork cwd — verify canonical registrations + every provider adapter's event/environment mapping(`GOVERNANCE_*` core;legacy native env 只在 adapter edge)在 fork cwd 正確 fire;(b) 每份產品說明檔(template 的 `AGENTS.md`、`CLAUDE.md`)可 cross-load installed `ds-canonical/rules/meta-patterns.md`，並明定自己只是 delivery/discovery projection、not authority/do-not-edit;(c) Naming SSOT 3 層 — DS-internal source dir(`template/ds-product-template/`)≠ published GitHub Template Repository(`ajenchen/ds-product-template`)≠ fork user new repo 名(self-chosen)清楚 documented in `template/README.md`「命名 SSOT」段;(d) **跨 repo 交付 canary** — `node scripts/gates/browser/verify-published-deploy.mjs`:L1 mirror workflow 最近 run 必 success + L2 published `.storybook/main.ts` === 本地 template + L3 `--live` playwright render 非空白。只有 (d) 驗 source 真的送達 live。Skill chain:`/deep-audit-cross-codex` 跑此 dim(模式由執行者依證據判定:`packages/design-system/ds-canonical/skills/deep-audit-cross-codex/references/phase-a-workflow.md`「1. Detect repository mode」分 source / consumer repository;沒有依 cwd 自動切換的機制) |

### Group Q — Fork-shipped packaging integrity(2026-05-30 加 per user「打包給 template/fork 的所有東西都應被稽核正確無誤且如預期可用」)

**ds-repo-mode-only** — 只在設計系統 repo 跑(fork 無 packaging pipeline;沒有依 cwd 自動略過的機制 —— 執行者依 `packages/design-system/ds-canonical/skills/deep-audit-cross-codex/references/phase-a-workflow.md`「1. Detect repository mode」判為 consumer repository 時略過本 group);各 dim = 既有 deterministic script 薄 pointer(零新邏輯)。Source→live 交付 canary 見 dim 83(d),本 group 不重複。

| # | Audit | What it catches |
|---|-------|-----------------|
| 84 | **Mirror-build integrity + 2-scenario E2E**(ds-repo-mode-only)| `node scripts/tests/test-2-scenario-architecture.mjs`(20 個 test case,PR CI 必過)+ Mirror M0-M7 — published-template mirror allowlist 正確(scaffold + apps/template + scripts subset 全送達；fork-relevant skills/commands/agents 僅以 manifest name-allowlist 產生 **generated delivery/discovery projection，not authority/do not edit**；非 fork 名 = 洩漏擋下；治理本體走 npm ds-canonical,2026-06-18 C-prime)+ package.json transform(`workspaces` + DS dep `*`→`^X.Y.Z`)+ Scenario A/B 結構一致 |
| 85 | **ds-canonical source → provider/package view freshness**(ds-repo-mode-only)| `node scripts/generators/sync-ds-canonical.mjs --check`:canonical `packages/design-system/ds-canonical/` 是唯一 semantic owner；npm package 與 provider skill/hook/reference/rule surfaces 都必是 deterministic generated delivery/discovery projections，byte/manifest provenance 不得 stale，也不得反向覆寫 canonical |
| 86 | **Provider plugin manifest + generated-view 一致**(ds-repo-mode-only)| `node scripts/gates/static/plugin-structure-validate.mjs`:provider plugin manifests valid + version 對齊 + generated skills/hooks/rules view 與 canonical source/provenance 一致(`hooks.json` 與 runtime validator 的逐位元組比對在 dim 85 的 `sync-ds-canonical --check`)；consumer fork 僅接收明列的 delivery subset。任何 provider view 都不是 SSOT 或 edit target。其餘 mirror allowlist 走 dim 84 |
| 87 | **Scaffold 可建性 dogfood prepublish gate**(ds-repo-mode-only)| `node scripts/gates/static/dogfood-prepublish-verify.mjs`:published scaffold 真能 `npm install` + `build-storybook`(consumer 視角,非僅 byte-mirror 比對),prepublish 攔「ship 出去裝不起來」|
| 88 | **Infra-self ref integrity**(ds-repo-mode-only)| `node scripts/gates/static/check-dangling-infra-ref.mjs --check`(governance docs 引用的 hook/script 必存在磁碟 OR 同行 annotate retired/未實作;認 `check_X.sh`→`_X.sh` lib-consolidation form)+ `node scripts/gates/static/check-skill-deadref.mjs --check`(禁 provider instruction 的 brittle line ref + 已移除 section deny-list + product `*.spec.md` 把 generated provider instruction adapter 當 authority)。**已知 P3 限制**:annotation-bypass — 同行含 retired/folded/未實作 字樣即 Bucket A,未驗該 hook 真曾存在(fabricated「(retired)」ref 可繞);需 git-history verify 才全閉,暫接受|
| 89 | **Composition-boundary 雙重 spacing(tabsSlot-in-chrome-body)**(2026-07-01,item-anatomy 雙重 padding invariant)| `<TabsContent>` 放進 `DialogBody`/`SheetBody`/`SurfaceBody`(自帶 `pt-/py-tight`)內必 `mt-0` — chrome body 已擁有 header→content gap(規則 2),TabsContent 預設 `mt-tight` 雙重疊加(md 24 / lg 32)。一軸單一 spacing owner(`item-anatomy.spec.md`「垂直 padding 歸屬」)。Hook `check_tabs_content_chrome_body_double_gap.sh` 在寫入後就擋(P0 BLOCKER),本 dim 是 DS-wide sweep。Escape `// @tabs-content-gap-ok:`。SSOT `components/Tabs/tabs.spec.md`「出現在 Dialog」段 |
| 90 | **Layout-space macro 合規 sweep(judgment 層,DS-src 盲區)**(2026-07-01,user「確保都遵循沒偏移」)| 並列區塊 / 卡片 / 表單欄位之間的 macro gap、chrome 水平內距、header→content、content→action button,該用 density-scaling **layout-space token** 卻硬寫固定 `gap-N` / `p-N` 等。規則與「刻意固定」的邊界住 `tokens/layoutSpace/layoutSpace.spec.md`。間距 hook 不看 DS-src → 本 dim 是唯一 DS-src layout-space judgment 防線，也覆核 consumer 無法機械證明的邊界案。判法與對抗覆核 → `audit-prompts.md`「90.」 |
| 91 | **Failure-class 治理覆蓋常設閘(每類病根必有防線)**(2026-07-10,user「建立治理的基本原則,稽核應確認」)| `node scripts/gates/static/audit-failure-class-coverage.mjs --check` — canonical registry(`packages/design-system/ds-canonical/references/failure-class-registry.json`,20 class 起)每 class 必 status ∈ {protected, remediating(必帶 plan), judgment(必帶 auditDim 兜底)};registry 缺失 = fail-closed。新 failure class(deep-audit / user / peer provider 抓)必加 row,否則紅燈。Coverage matrix 是 derived evidence，寫入 Git-owned `<git-dir>/governance-runtime/evidence/audit/failure-class-coverage-matrix.json`，不能反向成為 authority |

**Heavy dim(`--deep` 時每一維各用一個獨立 sub-agent,不跟別的維度併成一批;同一維分幾階段跑可以)**:12 / 24 / 25 / 40 / 41 / 42 / 43 / 45 / 49 / 50 / 51 / 52 / 53 / 90。Sub-agent prompt 嚴禁含「SKIP」keyword(per Phase 1 NO-SKIP invariant)。

---

## Workflow

### Phase 0 — Setup + Build Baseline

1. Read `AGENTS.md` shared bootstrap + applicable canonical `packages/design-system/ds-canonical/{rules,references}/` fully + `git status --short`；若 provider instruction/view 存在，只驗其 projection freshness，不把它當 authority
2. **Build + content 基線**:工作樹乾淨、同一個 commit 的 PR CI 是綠的 → 讀 CI 結果,不在本機重跑(讀法同 Phase 4.5);有還沒推的改動或沒有同 commit 的 CI → 本機跑(任一 fail → fail-closed engineering remediation；依既定 retry/evidence 仍重現才 technical blocker):
   - `npm run build:lib` — exit 0(型別證明;`tsc -b` 在設計系統本庫不檢查 DS 原始碼,不算)
   - `npx vite build` — `✓ built in`
   - `npm run build-storybook` — clean
   - `node scripts/gates/static/audit-content-quality.mjs --check` — `✅ No content drift`(category 集以 script `violations` 鍵為準,禁 hardcode 數);violation → 列 P0
3. Build fail → 不跑依賴 build 的 dims；agent 先定位並在 frozen scope 內修復後重跑;依重試規則仍重現才記 technical blocker(停止條件照檔頭分權句)
4. TaskList entries 建好

### Phase 0.5 — Preflight 全面盤查(2026-05-15 user-mandated P0,NO-SAMPLE 前置)

User verbatim:「你完整稽核之前應該會先全面盤查全部檔案和所有設計原則對吧?我記得之前我有命令你要在 infra 定義這件事」+「確保現在和未來都會自動涵蓋,當有新的準則就務必更新設計系統進階稽核的內容」。

**強制 chain**:`/design-system-audit --deep` 跑時 Phase 1 前自動跑 `node scripts/tools/audit-preflight.mjs`(user 原話與錨例 → `governance/memory/feedback_audit_discipline_full_sweep_deterministic_preflight.md`)

**輸出 3 件**:
1. **檔案 enumeration**:全 `packages/design-system/src/**/*.{tsx,ts,css,md}` 計數 + per type bucket(component tsx / showcase stories / anatomy stories / principles stories / spec.md / tokens)
2. **設計原則 enumeration**:M-rule(meta-patterns.md)+ spec trait(frontmatter)+ hook invariant + rules
3. **Coverage matrix**:每原則 → audit dim 對應(N 對應 / NO COVER gap)— derived JSON 寫 Git-owned `<git-dir>/governance-runtime/evidence/audit/preflight/audit-preflight-{date}.json`；完整每原則→dim 對應 SSOT = `packages/design-system/ds-canonical/references/principle-dim-map.json`(`--verbose` 才 dump coverageMap 進 evidence)

**Gap 處理**:有 gap → Phase 1 前由 agent 依 canonical、failure-class coverage、tests 與 hard gates 補 dim／修 mapping，不得接受 scope 內 coverage gap;要撤換原則時照檔頭分權句分類。

**Phase 1 sub-agent 必引 preflight log**:Coverage matrix 對應 dim → sub-agent 跑該 dim 時掃 file enumeration list(DS-wide ALL,不 sample,per NO-SAMPLE invariant)。

### Phase 1 — Parallel audit execution

Launch audits through the current provider's registered parallel-worker mechanism while preserving identical prompts and isolated result artifacts. Use prompts in [references/audit-prompts.md](references/audit-prompts.md). If no such mechanism exists, run serially without reducing coverage.

Absolute 與 Consistency 兩種判法、例外理由去哪裡查 → [references/audit-prompts.md](references/audit-prompts.md)「Dimension Type Taxonomy」。

Each audit reports:
- Violations only (skip confirmations); for Consistency dims, also list `deviation ✓` items with rationale location as evidence the framework caught-and-cleared them
- file:line for every finding
- Suggested fix direction
- Count + top offenders

#### ⚠️ `--deep` mode NO-SKIP + NO-SAMPLE invariant(2026-05-15 user-mandated P0)

User verbatim 2026-05-15:
> 「請確保之前所有列過的關於 design system 深度稽核要做的事情在稽核時都肯定會做到」
> 「都已經叫深度稽核到底怎麼還能疏漏?」
> 「**稽核並非既往不咎,稽核要全盤稽核,不能只抽樣,要全盤**」

**`/design-system-audit --deep` 跑時兩條 mechanical**:

### NO-SKIP(原 2026-05-15)
- Sub-agent prompt 禁含「SKIP / too heavy / DEFERRED per instruction / 跳過 dim」keyword
- 每 dim 必跑,heavy dim(清單見上方 Group Q 表後的「Heavy dim」段)獨立 sub-agent,不擠 batch
- Context 不夠 → 拆 2-stage(per-component scan → cross-component synthesis)

### NO-SAMPLE(2026-05-15 補強 + 2026-05-17 P0 升級嚴格 no escape clause)
- Sub-agent prompt **禁含「sample top N / subset / pick top X / top hot / sampled components / sample evidence allowed / heavy agent needed / full sweep deferred」**等任何縮 scope keyword
  - 禁的是拿這些字縮小範圍,不是禁止說「不准抽樣」。hook 只認緊貼在字前面的否定(例:禁止 heavy agent needed);中間隔了別的字或引號、或寫成問句,照擋。下面的範本照這個寫法,照貼不會被擋
- 每 dim 必 **DS-wide ALL components**(60+ 元件全掃),不 sample subset
- Context 不夠 → 拆 N stages(每 stage 10-15 元件 batch),**不 sample**
- user 原話與錨例 → `governance/memory/feedback_audit_discipline_full_sweep_deterministic_preflight.md`
- **2026-05-17 強化(user verbatim 抓教訓)**:「每次抓出的問題你他媽要給我基於我們所有的檔案包括設計原則去再三確認到底是不是問題」+「沒有取樣這種東西」+「重新深度完整稽核」

**Sub-agent dispatch prompt template MUST 含(2026-05-17 升級)**:
```
**Coverage requirement (NO-SAMPLE STRICT, NO ESCAPE)**:
DS-wide ALL components(grep / glob 全 packages/design-system/src/components/*/),不挑樣本。
若 context 不夠 → 拆 stage 分批(每 stage 10-15 元件),**所有 stages 必跑完才能寫 verdict**。
不准抽樣,不准只看前幾個;也不准用延後的說法:禁止 heavy agent needed、禁止 full sweep deferred。
若 dim 依既定 staged/batched compute 仍真不可能全掃，標 `REVIEW-BLOCKED` + exact evidence；不得寫 sample escape clause。

**Triple-verify finding rule (2026-05-17 user-mandated)**:
每抓 1 個 violation,sub-agent 必 verify 3 layer 才能列進 report:
(a) grep cite 真實 file:line(不只列名,要 quote 引文)
(b) Cross-check 對應 spec.md「禁止事項」/「何時用」/「何時不用」段 — 該違反真的違 spec 嗎?
(c) Cross-check `packages/design-system/ds-canonical/rules/` + `packages/design-system/src/tokens/orphan-tokens.spec.md`(每一類為什麼保留;哪個 token 屬哪一類,讀同夾的 `token-registry.json`)+ tokens/{name}.spec.md — 屬產品層預留 / 色階完整 / 深色配對等保留類別 → 不算 violation;產品可讀(分類表 `product` 不是 no)的名字,設計系統裡看不到讀者也不算 violation
任一 layer 顯示「不是 violation」→ retract from report,不送 user 拍板。
違 triple-verify = 浪費 user 時間 false-positive,違 verbatim 2026-05-17 directive。
```

**Mechanical strength**:
- `check_audit_sample_escape.sh`:派工當下讀 prompt,有拿來縮小範圍的字就擋(exit 2;哪種寫法不算,看本節第一點)
- Phase 1 派完,稽核報告必寫「NO-SKIP + NO-SAMPLE invariant verified, triple-verify 內建,全 dim 已 dispatch」;這輪有修正要提交時,commit 訊息也寫【AI 推導 2026-12-23】

### Phase 2 — Triage + authority classification

Consolidate into priority matrix:

| Priority | Category | Examples |
|---|---|---|
| **P0 (auto-fix OK)** | Three-way drift / dead links / Tailwind v4 grep violations / hardcoded colors | 明確 bug，surgical 修復，無 scope 爭議 |
| **P1 (batch-fix + review)** | Rule A / 人話 / shadcn passthrough holes / a11y missing aria-label / anatomy missing section | 每組一個 commit，改完立刻 review |
| **P2E (AUTO)** | engineering rule / audit coverage / governance ownership / cross-cutting refactor(helper extraction 41 files) | agent 依 frozen scope、evidence、tests、rollback自行收斂 |
| **P2H (HUMAN-ONLY)** | Rule B scope / new UI rule / public-vs-internal semantic classification 等(檔頭分權句的停止類)| batch-at-end 給 user 決策，不混入工程選項 |

### Authority gates — reports are receipts, not approval milestones

| # | When | Action |
|---|------|--------|
| 1 | Triage 完 | P0/P1/P2E 連續執行；P2H 若有，全部 audit 完後一次彙整 |
| 2 | Audit surfaces pattern 未在 canonical rules/spec | 工程 guard自動 draft+review+落地；分類照 Phase 2 表 |
| 3 | Classification ambiguous(Internal/Components / SSOT home / primitive vs semantic)| home/architecture 由 agent 判；分類照 Phase 2 表 |
| 4 | Cross-cutting refactor > 10 檔 | agent 選最小可逆分組、逐組 verify;機械取代先預覽,先備好回復方法 |
| 5 | 環境 / 建置 issue | 先證明原因再修,不做破壞性重裝、不順便改無關的檔；重試後仍重現才記 technical blocker |
| 6 | spec 與 code 衝突 | 改之前先讀 git history(可能是刻意改的)、consumer evidence 與 tests 收斂；收斂不了的照 Phase 2 表分類 |
| 7 | 「先不管」vs「之後再處理」 | 照下方語意表,絕不混淆 |

**「先不管」語意表**(user 對「現在不做」的不同說法,處理方式不同):

| User phrasing | 語意 | 處理 |
|---|---|---|
| 「先不管」/「這個先跳過」/「不要追蹤」/「算了」 | **完全忽略** | 不寫 memory、不列成要做的待辦、下次稽核不再提;只在 `governance/backlog/` 記成 `dropped` + `userHold`(原話逐字,照 `governance/backlog/README.md` 第 8 條),免得換個編號又冒出來 |
| 「之後再處理」/「先記下來」/「下次做」 | **記成待辦** | 寫進 `governance/backlog/`(待辦唯一住處) |
| 「做完」/「繼續」/「執行」/「馬不停蹄」 | **立刻處理** | 進 TaskList,做完標 completed |

依據:2026-04-18 user 說「先不管」的項目差點被寫進 memory,user 再次提醒「先不管就是完全不用理他」。

**Naming proposal**:Authority Gate 2 前必過 `packages/design-system/ds-canonical/references/naming-conventions.md` 的命名三重 test(不 re-spec)。

### Phase 3 — Apply fixes (grouped commits)

每 fix group:Edit(非 Write)→ `npm run build:lib` pass(設計系統本庫的 `tsc -b` 只看根目錄 `src/`,不算型別證明)→ commit 描述性 message。Typical groups:cva drift / Spec Rule A / a11y / Anatomy / canonical governance contradiction。

### Phase 3.5 — 進階 6 維稽核 D3-D6(對齊 canonical audit taxonomy)

Phase 1-3 覆蓋 D1+D2;D3-D6 chain 專門 skill。**模式**:高效(default)scope=changed 只跑 D5;進階 scope=all 跑全 D3-D6(trigger:`--deep` / 動 tokens|patterns/ / user 要求「完整 audit」)。

| Sub | 維度 | Skill | 規則 |
|-----|------|-------|------|
| 3.5a | D5 視覺 | `npm run visual-audit` Layer A → `/visual-audit` Layer B | violation 開新 commit 修回圈 |
| 3.5b | D3 效能 | `/performance-audit` | 修實作與工程 canonical;分權照檔頭 |
| 3.5c | D4 UX | `/ux-audit` | P0 a11y 必修 / P1 triage |
| 3.5d | D6 原則自檢 | 跑 D6,子維與範圍見 `references/principle-audit-protocol.md` | 分類照該檔「核心公式」;scan 前必讀「常見 FP 記憶」節 |

**跳過**:spec.md 純文字改 / 高效模式只跑 3.5a。

### Phase 4.5 — Governance sprawl check(2026-05-17 升:default 也 chain light)

**Default mode**:chain `/knowledge-prune` Phase 0(baseline)+ Phase 1 D1(duplicate)+ D4(contradiction)輕量 **report-only**(不修)。矛盾比重複更會破 SSOT,所以 default 不只跑 D1。要不要改跑全盤,照 `/knowledge-prune`「When to run」。

**Deep mode**(`--deep`):在**同一 run、final report 前**直接執行 `/knowledge-prune` full Phase 0–5(P0/P1/P2E auto-fix,分權照檔頭)。不得只排到 next turn、只寫 trigger、或以 report-only 冒充已跑。接著逐 row 讀 `packages/design-system/ds-canonical/references/governance-audit-coverage.md`，把每個 registered governance home／artifact 類型對到本次 deterministic 或 judgment evidence；未掛載外部 repo／缺 telemetry 必標 `UNOBSERVED`，不可寫 PASS。

Deep final report 的收斂回執使用固定、可機械驗證的字串:`knowledge-prune: same-run complete`、`governance-coverage: same-run reconciled`（並列出各 `UNOBSERVED`），以及 `second opinion: waived by user`／`second opinion: not required by task`／`second opinion: REVIEW-BLOCKED` 其一。回執缺席時 final report 必須 fail closed，缺回執就當場擋下。
若 user 明確只豁免本次 second opinion(`scripts/tools/prepare-deep-audit-run.mjs`),formal run 準備必顯式帶 `--second-opinion-waiver user`，把 exact one-run authority 固定進 immutable manifest；報告文字不能反向替未授權 run 補造 waiver，也不得和任何 peer selection 參數並用。

Formal deterministic coverage **先讀同一個 commit 的 PR CI 結果,不重跑**(BL-279;規則 = `references/rule-placement.md`「觸發層級」三條補充第 1 條):`node scripts/tools/run-deterministic-deep-audit.mjs`(不帶 `--dims` = 印出全部確定性維度的計畫,不執行)先看哪幾維標 `(PR CI runs it: --from-ci)`,那幾維跑 `node scripts/tools/run-deterministic-deep-audit.mjs --from-ci --dims=<那幾維>`(工作樹必須乾淨、該 commit 的 `ci.yml` 執行必須 success、跑那條指令的每個 job / step 都 success;接受規則住 `scripts/lib/deep-audit-ci-attestation.mjs` 檔頭),其餘維才 `--execute`。`--from-ci` 被擋(沒有同 commit 的 CI、或某一步 skipped)就改 `--execute`,不得當成已驗。
Formal deterministic coverage 的 credential-gated dim 83 若兩個 accepted credential references（`NETLIFY_LIVE_BASIC_AUTH`、`NETLIFY_PREVIEW_PASSWORD`）都缺席，必執行 canonical recorder `node scripts/tools/run-deterministic-deep-audit.mjs --record-unobserved=NETLIFY_LIVE_CREDENTIAL_REFERENCE_ABSENT --dims=83`，產出 typed `UNOBSERVED` receipt。該 receipt 只能封閉「是否逐 dim 枚舉」的 coverage gap；不得含 command execution / sandbox receipt、不得標 PASS，且必產生 trust downgrade、維持 `promotionEligible=false`。任一 reference 存在但失效時應 fail closed，不可冒充「缺席」。

`node scripts/tools/verify-deep-audit-coverage.mjs` 預設仍以 promotion eligibility 為 exit gate。只有任務明確接受 single-provider／self-attested coverage closure 時，才使用 `--require coverage`；此模式只在所有 expected evidence 存在、通過 closed-schema 與 frozen-run 驗證、`coverageStatus=complete` 時 exit 0，並仍完整回報 findings、`UNOBSERVED` 與 trust downgrades，不把 coverage completeness 等同 clean compliance 或 release approval。

Deep mode 的 full D10 同時依 [runtime evidence retention canonical](../../references/runtime-evidence-retention.md) 枚舉各 observed worktree 的 runtime evidence、保留 live/genuine/unexpired closure，並自主回收可安全判定的 unreferenced blocked/failed/stale whole run；禁止 partial CAS pruning 或新增 user approval ceremony。

**缺回執時**:驗證器(`check_audit_post_report_validator.sh`)在寫報告當下直接擋下,並列出缺的回執;沒有「下一回合」的補救訊號。補跑缺的 phase 後再寫報告,不得讓缺 receipt 的 deep-audit final verdict 通過。

**Findings → prune feed**(M14 mandate):Phase 1 finding 含「新 rule 提議」keyword → auto-queue `/knowledge-prune` Phase 1 D3 candidate(判 abstract 或 duplicate)。

### Phase 4 — Final report + memory + Self-improvement(強制)

產出 short report(date / coverage / findings / deferred P2 / commits / next trigger);需跨 session 持久化的 audit 計畫寫 `governance/planning/` audit doc、待辦寫 `governance/backlog/`(memory 只留短 index pointer,per rule-placement Level 9)。

**Self-improvement capture(強制)**:每 audit 寫 3 行(無發現也寫「無」,不省略):
- 新 FP pattern + 回填位置(一般維度 → `audit-prompts.md`「常見 false positive(記憶)」;D6 → `principle-audit-protocol.md`「常見 false positive 記憶」)OR「無」
- 新 meta-pattern + authority(P2E auto / P2H product-UIUX decision)OR「無」
- 修完矛盾 / user 糾正 + 回填 home(governance memory / canonical rule / spec)OR「無」

---

## Non-goals + common failure modes

**Non-goals**:不擴張 frozen scope重寫 spec/story或加 feature；不 skip evidence/authority gate；不 collapse output(user 要 file:line)。Scope 內工程 remediation 不因「不修 env」或 milestone而停。

**常見誤判**:一般維度看 `references/audit-prompts.md`「常見 false positive(記憶)」,D6 看 `references/principle-audit-protocol.md`「常見 false positive 記憶」。

## References

- [references/audit-prompts.md](references/audit-prompts.md) — 要讀內容判的維度怎麼判;哪些維度必有段落由 `audit-coverage-matrix.mjs` 決定,不靠本檔的群組區間推
- [references/historical-bugs.md](references/historical-bugs.md) — 事故與搬出規則的經過,**不整份讀**:規則或規格指到哪一段就讀那一段;沒有指標時先搜元件名、M 編號或日期,再讀搜到的那一段
