---
name: story-writing
description: Guide for writing Storybook stories (.stories.tsx / .principles.stories.tsx / .anatomy.stories.tsx) with world-class example quality. Enforces real-product scenarios, 「人」+「舉一反三」tests, Rule-note 原則優先於結論, and anatomy 6-story structure(含 A11y,2026-04-24). Invoke when user says「寫 story」「新增範例」「補 anatomy」「principles story」or is about to create/edit any `.stories.tsx` file in design-system.
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/story-writing/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements packages/design-system/ds-canonical/rules/story-rules.md#範例最高準則 「**Earn-existence 2 test**:(a) 教別 story 沒教的原則?(b) 移除後 spec 理解 degrade?兩題皆 NO → retire」 sha:208d1cfe642d -->
<!-- @implements AGENTS.md#每次任務前的 6 條 mindset 「**範例必真實業務場景**——Jira / Stripe / Notion / Figma 可辨識情境」 sha:bf5d58ccf74c -->

# Story Writing

Purpose: Storybook 是公開文件,範例 = 設計系統品質。本 skill 把「怎麼挑範例 / 怎麼寫 anatomy / 三方連動怎麼不漂移」集中成 invoke-time playbook,shared governance 只留最高準則 + 禁止清單。

## When to run

- User 說「寫 story」「新增範例」「補 anatomy」「principles story」「審 story」
- AI 即將建立 / 編輯任一 `.stories.tsx` / `.principles.stories.tsx` / `.anatomy.stories.tsx`
- Review 其他 contributor 的 story PR

## Preconditions

- 讀過 `packages/design-system/ds-canonical/rules/story-rules.md`(三層定位 + title 命名 + 範例最高準則)
- 該元件的 `.spec.md` 已存在且本 session 已讀(stories 必須反映 spec,不發明新規則)
- 若寫 anatomy:元件 `.tsx` 的 cva 定義已看過(TOKEN_MAP / SIZE_SPECS 必須與 code 一致)

## Workflow

### Phase 0.0 — Registry-driven baseline grep(2026-05-20 升級 per independent review Layer B D4)

**MUST 在 Phase 0 / 0.5 / 1+ 之前先跑**:

1. **Load registry**:Read `packages/design-system/ds-canonical/references/story-baseline-registry.json`。檔內列每個 primitive(Sidebar / DataTable / ChromeHeader / etc.)的:
   - `baseline`:production-grade canonical story path#StoryName
   - `requiredHelpers`:必 import 的 helper list(WorkspaceBrand / MAIN_NAV / etc.)
   - `antiPatterns`:regex + severity(一律 block;2026-12-20 BL-760 起不收 warn,判到就擋)+ rationale
   - per-primitive 補充欄(欄名依 primitive):`toolbar.buttonCanonical`(DataTable — variant + size + prop combo canonical,eg. toolbar = text + sm + iconOnly + pressed)/ `requiredStructure`(ChromeHeader)
2. **Read baseline + helpers**:跑 grep + Read 取真實 production canonical 用法,Read 對應 helper source code
3. **Produce diff table**:`primitive → baseline path → copied structure → deviations(if any with rationale)`
4. **No registry entry?**:STOP,先 add registry entry 才能寫 story。不能憑直覺寫 simplified mock。
5. **Marker required**:story 檔頭標 `// @story-baseline: <path>#<StoryName>` cite。

### Phase 0 — Baseline grep(legacy,2026-05-20 由 Phase 0.0 registry 取代)

(per M23(d)(原 M35)升 registry-driven,Phase 0 內容由 Phase 0.0 自動 cover。保留段供 legacy reference。)

### Phase 0.5 — 展示層拆分原則 mapping(展示 stories 必走)

對 `{name}.stories.tsx`(展示)層,寫前必走 4 步(對齊 `packages/design-system/ds-canonical/references/ssot-consultation.md`「視覺決策 → 必查清單(完整)」+「強制 Checklist — 新 tsx 檔 top-of-file 註解」— 若寫 stories 時消費其他元件 tsx,該層也適用):

1. **對 category**(see `references/category-templates.md`)— 元件宣告哪些 traits(v2 trait-based,取代舊 A-G category),對應的 required core stories 是什麼?
2. **讀 spec.md** 列該元件 distinct rules(每 variant / prop / state 一條)+ 對照 category core list 補缺
3. **產 mapping table** rule → story(對齊 Polaris / Carbon / Storybook 官方,2026-04-26 verified):
   - 同 affordance 同 rule 的 prop variations → **1 story + Controls 切**(❌ `WithStartIcon`+`WithEndIcon` → ✓ `WithIcon` 對照 grid)
   - 不同 affordance → 必分(`IconOnly` / `FullWidth` / `Disclosure`)
   - AllVariants / AllSizes 對照各 1,放在設計規格層(`ColorMatrix` / `SizeMatrix`;狀態放 `StateBehavior`),展示層不放
   - Compound 有 new constraint(prop 名變 + 必某 affordance)→ 必分(`OverlayBadgeOnIconOnly`)
   - 真實業務情境 → 1 場景 1 故事
4. **authority classify + apply**:mapping 若只是把既有 spec/code mechanically 投影成 story，依 Standing Authorization AUTO 寫入；只有 mapping 會新增或改變產品／UI／UX SSOT，且證據收斂後仍有真實選擇／取捨，才將 exact target-bound decision batch 給 user。反 pattern 在 step 3 即可避免。

Hook `check_story_invariants.sh` R2 slot_split write-time block 同源反 pattern。Audit `/design-system-audit` Dim 28 後驗。

### Phase 1 — 定位(決定寫哪層 story)

問自己:這個 story 的受眾要做什麼?

| 目的 | 寫哪 | 職責 |
|------|------|------|
| 掃視 variant × size × state 渲染結果 | `{name}.stories.tsx`(展示) | 視覺目錄 |
| 查 token / 尺寸 / Inspect 面板取代 Figma | `{name}.anatomy.stories.tsx`(設計規格) | 技術查閱 |
| 學「何時用哪個 variant」的判斷 | `{name}.principles.stories.tsx`(設計原則) | 使用判斷 |

混層 = 污染(principles 放 anatomy 資料 / 展示塞 do/don't)。走錯層 → 重選。

### Phase 2 — 範例選擇(最高準則 + 驗收 test)

**參考 `references/example-selection.md`**——完整合法來源 / 禁止清單 / 2 個 test / 正確範例對照 / Rule note 品質 / 視覺品質。

核心三問:
1. 範例來源是真實 SaaS / 常見業務(Jira / Stripe / Notion / Figma 付款 / Slack 通知)?
2. 遮掉 title / label,5 秒看懂情境?(「人」test)
3. 讀者能推出自己產品怎麼用?(「舉一反三」test)

任一不過 → 改範例,不是補說明文字。

### Phase 3 — anatomy 6-story 結構(僅 anatomy 適用)

**參考 `references/anatomy-standard.md`**——每個元件 anatomy 必備 **6 件套**(`export const Overview / Inspector / ColorMatrix / SizeMatrix / StateBehavior / Accessibility`,一字不差;Accessibility 第 6 章 2026-04-24+ 對齊 Material / Polaris / Atlassian) + Inspect 面板規格 + token-first 原則 + 值溯源完整性。

**偏離 canonical 規則**(shared governance `# 稽核 canonical`「Consistency 類稽核必 Phase 0 全掃再判」;偏離需 rationale 由 design-system-audit Dim 13 enforce):
- 追加第 7+ 個元件特有 story → OK,免 rationale
- 取代 / 略過 6-canonical 中某個 → **必須在 anatomy 檔頭 `@anatomy-rationale:` 逐段寫理由**(`references/anatomy-standard.md`「`@anatomy-rationale:` 檔頭註解」)
- 同概念改名(如 `VisualTokens` 取代 `ColorMatrix`) → **禁止**

`/design-system-audit` Dimension 13 會強制 grep 比對偏離 + rationale 追溯。

Checkpoint: 寫完後必驗:
- TOKEN_MAP / SIZE_SPECS 每筆對得上元件 .tsx 的 cva 定義?
- 藍圖每層 padding/margin/gap 都畫?(含子元素 `px-1`)
- State 用開發術語(default 不是 rest)?
- 色塊用 `var()` inline style(dark mode 自動更新)?

### Phase 4 — 連動檢查(stop 點)

改 `.tsx` 或 `.spec.md` 後寫 story:
- **高風險漂移點:cva `defaultVariants`** → grep `star 預設 default` 該元件所有檔案,一次改完
- spec 新加 rule → principles stories 必有對應 do/don't 範例
- 元件改 variant/size → anatomy TOKEN_MAP / SIZE_SPECS 同步

**STOP 條件**:若三方(code / spec / story)任一有矛盾且原因不清楚 → 先以 canonical owner、repo evidence 與 tests 分類；只有 task／deliverable 明確要求時才加 independent review。可唯一推導的工程 drift 自主修復；只有涉及產品／UI／UX SSOT 真取捨才交 user；仍無法分類則 fail closed，不默默選邊。

### Phase 5 — 自我檢查 checklist

**參考 `references/self-check.md`**——checklist(撰寫 9 項 + 交付前 4 項)全部打勾才算完成,撰寫項包含:範例真實性 / 「人」test / 舉一反三 / 無極端案例 / 無代號 / Rule note 原則>結論 / 無中英夾雜。

若 meta 使用 `tags: ['autodocs']`，另確認 `parameters.docs.description.component` 已用人話說清
用途與何時用／近親分界；這是 Docs 首屏導讀，不是貼 component 名或 API 摘要。最後跑
`node scripts/gates/static/audit-content-quality.mjs --check`，缺導讀、stub、抽象名稱、可見符號圖或 raw Markdown
任一項都不得交付。

若 story 只供 automation probe(hover/focus/open snapshot、效能量測、import smoke)，在 story-level
標 `tags: ['test-only']`：shared runtime 只把它從 sidebar + Autodocs 隱藏，仍保留 direct URL、index
與 a11y/interaction runner。不得用 `!autodocs`，也不得搭配 `!dev` / `!test`；reader-facing scenario
不得為了縮短目錄而誤標 test-only。語意與 regression 由 `story-rules.md` +
`scripts/tests/test-storybook-test-only-semantics.mjs` 看守。

## References

- `references/category-templates.md` — 展示層 trait-based typology v2(traits → required core stories;取代舊 A-G 7 category)
- `references/example-selection.md` — 完整範例選擇原則(合法來源 / 禁止清單 / 2 test / 正確範例 / Rule note / 視覺品質)
- `references/anatomy-standard.md` — anatomy 6-story 結構 + Inspect 面板 + 品質規則
- `references/self-check.md` — 自我檢查 checklist(撰寫 9 項 + 交付前 4 項)

## 相關

- `packages/design-system/ds-canonical/rules/story-rules.md`:三層定位 + title 命名(high-level signal)
- `design-system-audit/references/historical-bugs.md`「Three-way drift — cva vs spec vs anatomy」→ 三方漂移:SegmentedControl cva defaultVariants bug
- shared governance mindset #3「改一處必看三處」:三方連動改靠 mindset(retired canonical `pre_edit_spec_check.sh`;`check_sync_update.sh` 亦 retired/未實作)
