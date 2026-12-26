# Audit Subagent Prompts(只收要 AI 讀內容判的維度)

> 每一維抓什麼、誰判,看 `SKILL.md`「The audit dimensions」同編號那一列。這裡沒有同編號段落的維度照那一列做:程式或 hook 判的讀結果,其餘自己讀(例:第 71 維的 (a) 到 (f))。PURE-JUDGMENT 維(分類住 `scripts/tools/audit-coverage-matrix.mjs`)一定有同編號的段落。

**程式判的部分只讀結果,不要另寫搜尋重做一次**:確定性指令讀同一個 commit 的 PR CI(`node scripts/tools/run-deterministic-deep-audit.mjs --from-ci --dims=<編號>`;讀不到才 `--execute`)。hook 判的維度,PR CI 已用同一支 hook 重播設計系統每個已追蹤的檔(`scripts/gates/static/hook-ci-replay-invariant.mjs`),既有違規列在 `scripts/data/hook-ci-replay-baseline.json`。讀不到同一個 commit 的 CI(例:改動還沒推)→ 本機跑同一支 `node scripts/gates/static/hook-ci-replay-invariant.mjs`(新檔要先 `git add` 才掃得到)。全部 hook 一起跑很久,可以加 `--hooks=<那一維寫的 hook 檔名>` 只跑一支;這樣只列命中、不比基準,既有違規自己對上面那份清單。一支 hook 常管好幾條,命中只算那一列寫的條號(例:第 39 維只算 C.4);完整訊息加 `--json-out=<檔>` 看。

**每份 prompt 都掃全設計系統,不抽樣**;派工時要附的覆蓋與三層覆核文字,用 `SKILL.md`「NO-SAMPLE」那一節的範本。

Each prompt is self-contained and can be dispatched through the current provider's registered isolated-worker mechanism with read-only repository access(派工計畫:`node scripts/tools/dispatch-audit-dims.mjs --summary`). If parallel workers are unavailable, execute the same prompts serially without reducing coverage. 收回結果後照 `SKILL.md`「Phase 2 — Triage + authority classification」分級與分權。

All prompts start with the repository root verified and injected by the
provider-neutral runner. Never copy a developer-specific absolute path into a
prompt or treat the model's current directory as authority:
```
Working directory: <verified-repository-root>
```

## ⚠️ 必先讀的 canonical(所有 sub-agent 跑前強制)

**sub-agent 最常見失誤:不讀 scope defaults + rationale 就判 violation,造成 ~60% false positive**。每個 prompt 執行前**強制**先讀:

1. `packages/design-system/ds-canonical/rules/meta-patterns.md`(全部 active M-rules,清單以該檔 cluster 表為準)
2. `packages/design-system/ds-canonical/references/ssot-consultation.md`(做 X 前必查 Y 對照表)
3. `AGENTS.md`「# 稽核 canonical」的 Audit-vs-execute 分權(落地照 `packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md`「Phase 2 — Triage + authority classification」:P0/P1/P2E 自主修,只有 P2H 才批次給 user)
4. `packages/design-system/ds-canonical/references/spec-rules.md` 的「邊界案例覆蓋(Scope 預設 — 減少重複)」節(Field 家族 / pure wrapper / semantic token 自動 scope 豁免)
5. 一致性檢查先讀完整主規格，再依各項指定的位置查明例外理由。涉及規格頁章節時，第 13 項另有必填的檔頭註解。
6. **Consistency 類 dim(含 D6b/D6c/D6e)必走 Phase 0 全掃再判**(`AGENTS.md`「# 稽核 canonical」的「Consistency 類稽核必 Phase 0 全掃再判」+ `principle-audit-protocol.md` D6 scan)— 單元件看無法檢出系統性 drift / 跨 item 矛盾 / predicate membership drift

### 常見 false positive(記憶)

一般維度的誤判記在這裡;D6 專屬的記在 `principle-audit-protocol.md`「常見 false positive 記憶」。

- **「缺 dark mode 覆蓋」** → 若 spec 寫「semantic token 自動處理(見 color.spec.md)」或元件用 `--primary` / `--foreground` 等 semantic token = **自動豁免**
- **「缺 empty state」** → 若 spec 寫「empty 由 consumer 用 `<Empty>`」= **豁免**
- **「7-dim 7 維度不足」** → scope defaults 豁免「Internal 類 / wrapper 類 / 互動極少類」;flag 前驗證 scope default 是否適用
- **「設計規格缺章節」** → 依第 13 項查規格頁檔頭。主規格可解釋適用範圍，不能替代逐章註解。
- **「ARIA / tabIndex 不對」** → Radix primitives 內建 roving-tabindex / focus management。flag 前驗證該元件是否 wrap Radix;wrap 就豁免
- **「story 裡的 `aria-label` / `cva` 字樣」** → 那是示範或展示用的字,不當成元件缺口
- **sub-agent 自己編的檔名或修法** → 收回結果後逐筆打開 file:line,對不到原文就不收

## Dimension Type Taxonomy (共同 bootstrap「# 稽核 canonical」「Consistency 類稽核」)

Every dimension below is tagged **Absolute** or **Consistency** so sub-agents apply the right formula:

| Type | Meaning | Audit formula |
|------|---------|---------------|
| **Absolute** | Violation = bug regardless of context. No rationale exempts. Fix required. | `actual == canonical` else VIOLATION |
| **Consistency** | Canonical behavior defined; deviation allowed IF documented rationale in designated home. | `actual == canonical OR (actual != canonical AND rationale present)` else VIOLATION |

**Sub-agent protocol**: Consistency 類 finding 必走 3 步 before 回報 VIOLATION:
1. 查元件主規格全文，並到各項指定的位置確認例外理由。
2. 檢查 scope defaults 是否適用(Field 家族 / semantic token / wrapper 類 / Radix 包)
3. 兩者皆不豁免 → VIOLATION;任一豁免 → `deviation ✓`(仍列出但不 block)

Most dimension headers below state three lines; when one is missing, use the document the text names:
- **Type**: Absolute / Consistency
- **Canonical source**: the document segment that defines correct behavior
- **Rationale home**: where to look for deviation justification (`N/A` for Absolute)

---

# Group A — Correctness (P0 priority)

## 1. cva defaultVariants 三方漂移

**Type**: Absolute
**Canonical source**: for mechanical size / variant values, component .tsx `cva(...)` is the source of truth (behaviour and meaning stay with spec.md); spec.md prop table + anatomy SIZE_SPECS must mirror exactly
**Rationale home**: N/A — three-way drift is always a bug (SegmentedControl precedent)

由第 9 維逐檔讀元件時一起跑(規格句子裡寫的預設值,hook 已判)。

```
Your job: audit cva `defaultVariants` three-way consistency (code vs spec.md vs anatomy story) across ALL variant keys.

For each component in packages/design-system/src/components/ with a `defaultVariants` block:
1. Grep its `cva(...)` — identify every `defaultVariants` key + value
2. Check `.spec.md` prop table / docblock — `★` / `預設` / `default` markers
3. Check `.tsx` top-of-file docblock (JSDoc)
4. Check `.anatomy.stories.tsx` SIZE_SPECS / prop table / default markers

Report ONLY mismatches. Format:
- `ComponentName: cva says X='A', spec.md:N says ★B, anatomy:M says C`

End: `N components checked, M mismatches.` Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

## 2. SSOT dead link

**Type**: Absolute
**Canonical source**: `packages/design-system/ds-canonical/references/spec-rules.md`「SSOT 結構規則」; every pointer must resolve to an actual `##`/`###` heading OR actual filesystem path
**Rationale home**: N/A — dead link is never acceptable
**另外兩種指標**:同一行裡反引號包住的檔名(`.ts` / `.tsx` / `.mjs`)緊接反引號包住的識別字 = 程式符號指標,那個符號必須真的定義在那支檔裡,只在註解提到不算(閘 `scripts/gates/static/code-pointer-liveness-invariant.mjs`)。規格提到的範例名稱必須在範例檔裡找得到,寫明是舊名或外部來源的不算(同一支閘)。治理文件提到的 hook 檔名必須真的存在於 canonical hook 樹,不在就要在同一行寫明已不存在 / 未實作,或直接改寫成現在的檔名(閘 `scripts/gates/static/check-dangling-infra-ref.mjs`)。兩支閘都是 DS repo 專用,消費端照下面 Part A 逐一查檔案在不在。

程式看不到、仍要判的兩件事:

```
Your job: judge the two pointer problems no script checks. Heading pointers (`X.spec.md「段名」`) are already judged by
scripts/gates/static/audit-spec-deadlinks.mjs; do not grep them again.

Part A — 裸檔路徑:只看設計系統自己的路徑(`packages/design-system/...`、`src/...` 指到 `.tsx` / `.ts` / `.md`),出現在規格或元件註解裡。
檔案不存在 → P0;改名或搬家 → 寫出現在的路徑。別家開源專案的路徑(引用來源)不是我們的檔,跳過。

Part B — 規格自稱的位置:開頭段落寫「放 / 住 / 位於」某處,但檔案實際在別處(對照 packages/design-system/src/README.md)→ self-placement drift。

End: `N files checked, K path-dead, L self-placement drift.` Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

## 4. Tailwind v4 / tailwind-merge grep

**Type**: Absolute
**Canonical source**: `packages/design-system/ds-canonical/rules/ui-development.md`「Tailwind 5 條核心」 → "Tailwind v4 任意值" + "tailwind-merge 自訂 utility 註冊" bug patterns
**Rationale home**: N/A — these are technical bugs (Sidebar `[--foo]` / `text-body` misclassification)

```
Your job: judge the two Tailwind bug patterns no hook sees. 任意值缺 `var()`(`w-[--foo]`)已由 `check_opacity_token_usage.sh` 判。

Check 1 — tailwind-merge 自訂 utility 未註冊:
- Find custom utilities that are not plain colors (font-size, background-image …) used in `className={cn(...)}`
- Cross-reference with `src/lib/utils.ts` tailwind-merge config
- Flag any custom non-color `text-*` / `bg-*` / `border-*` utility not explicitly registered (plain colors need no entry: tailwind-merge treats unknown names in these families as colors)

Check 2 — Unused Swatch / TokenCell helper after past edits:
- If a file has `const Swatch = ...` but no `<Swatch` usage, flag

Report: `file:line — violation type — suggested fix`

End: `N .tsx files checked, M violations.` Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

## 5. Token 消費紀律

**Type**: Absolute
**Canonical source**: `packages/design-system/ds-canonical/rules/ui-development.md`「Tailwind 5 條核心」 → 禁止清單 (hex / rgb / shadow-md/sm / raw px 等)
**Rationale home**: N/A — tokens bypass breaks dark mode / density / 互動色換色

由第 9 維逐檔讀元件時一起跑(確定性指令不看硬寫值,見 SKILL.md 第 5 列)。

```
Your job: grep packages/design-system/src/components/*.tsx for hardcoded color values, pixel values, or magic numbers that should use tokens.

Flag:
- Hex colors: `#[0-9a-fA-F]{3,8}` (except within SVG / storybook-only files)
- rgb/rgba literals: `rgb\(|rgba\(`
- Pixel values in className like `w-[48px]`, `h-[32px]` when a token exists (e.g., `--field-height-md` is 32px)
- Inline style with raw color: `style={{ color: '#...', backgroundColor: 'rgba(...)' }}`

Don't flag:
- Opacity values (0.45, 0.6 etc)
- Generic `w-full` / `h-auto` / Tailwind-native sizes
- Story/anatomy files (those are visualization)
- SVG stroke/fill (these may need raw values for currentColor tricks)

Report: `file:line — hardcoded value — likely token replacement`

End: `N component .tsx files checked, M violations.` Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

---

# Group B — Spec hygiene (P1 priority)

## 6. Spec Rule A 文字品質

**Type**: Absolute
**Canonical source**: `packages/design-system/ds-canonical/rules/spec-rules.md` → Spec 文字品質 (不描述視覺形狀 / 實作細節 / 術語一致)
**Rationale home**: N/A — visual metaphors / raw px / Tailwind class dumps in spec are always defects

```
Your job: audit all .spec.md under packages/design-system/src/ against Rule A in `packages/design-system/ds-canonical/rules/spec-rules.md`.

Rule A — no visual-form / implementation pollution. Flag:
- Visual: 「窄長形」/ 「圓圓的」/ 「凸起」/ 「扁平」/ 「跳動」/ 「崩潰」/ 「看不出 X 邊界」/「看起來像 Y」
- Implementation leak: raw pixel values in running text (`5.5px`, `21px`), Tailwind class lists (`bg-muted rounded-md px-3`), CSS literal (`display: flex; gap: 8px;`), pseudo-element selectors (`::after`, `bottom: -1px`)
- Physical metaphors: 「空心洞」「浮在上面的異物」(ok in stories, NOT spec)

Don't flag:
- Token names (`--field-height-md`, `var(--primary)`)
- cva variant string literals
- SSOT pointers referencing class names

同一次逐份讀規格時,一起判第 15 維的兩條:
- 規格段內不一致:Mode 表 / 字級 / 內距 / 間距在同一份規格的不同段寫成不同值
- 跨規格整段重複:同一條規則在 ≥ 2 份規格都寫完整(超過 5 行雷同,不是指標)→ 選一份當正本,其餘改指標

Report: `file:line — 違規句 — 替換方向`
End: `N specs checked, V violations, top offenders: [list]` Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

## 7. Spec Rule B 邊界案例

**Type**: Consistency
**Canonical source**: `packages/design-system/ds-canonical/references/spec-rules.md`「邊界案例覆蓋(Scope 預設 — 減少重複)」 (Field family delegates to field-controls, Separator/Skeleton/CircularProgress/ProgressBar claim 無互動狀態, etc.)
**Rationale home**: element .spec.md —「本元件無 X 狀態」/「由 {family} spec 繼承」 one-liner acceptable

```
Your job: audit all .spec.md against `packages/design-system/ds-canonical/references/spec-rules.md` → 邊界案例覆蓋 (apply Scope 預設).

For each spec check:
- disabled / loading / empty
- dark mode (flag only if custom palette beyond semantic tokens)
- density (flag only if not using field-height/layout-space tokens)
- icon-only (flag only if component supports icon-only)

Scope defaults (do NOT flag if):
- Field-family component delegating to field-controls.spec.md
- Pure wrappers (Separator/Skeleton/CircularProgress/ProgressBar) claiming "無互動狀態"
- Dark mode handled by semantic token

Report every GENUINE gap: `ComponentName — missing: X / Y` + why not N/A. Also list every accepted exception as `deviation ✓` with the location of its rationale.

End: `N specs checked, M genuine gaps, L scope-N/A accepted.` Report only this end line, every gap and every accepted exception in full; do not paste raw command output. Don't fix.
```

## 8. 7-維度 對標覆蓋

**Type**: Consistency
**Canonical source**: `packages/design-system/ds-canonical/rules/spec-rules.md` → 「核心原則」列的對標維度(清單只住那裡)
**Rationale home**: element .spec.md — 某維度 N/A 時須一行說明 (「本元件為純版面 primitive,無驗證時機」)

```
Your job: for each .spec.md, verify it covers every benchmark dimension listed in `packages/design-system/ds-canonical/rules/spec-rules.md`「核心原則」(read the list there; do not use a remembered one).

List which dimensions are missing that should be present (apply judgment — pure layout primitives may skip validation / loading, behavior primitives may skip empty state).

Report: `ComponentName — covered: [list] | missing: [list]`

End: `N specs checked. Specs needing most attention: [top 5]`. Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

---

# Group C — Code conformance (P1 priority)

## 9. shadcn passthrough 完整度

**Type**: Consistency
**Canonical source**: `packages/design-system/ds-canonical/rules/ui-development.md`「shadcn 元件規範」 — forwardRef / displayName / ...props / cva / Radix data-attrs / asChild
**Rationale home**: element .spec.md — internal helper / non-Slot primitives may skip asChild with documented reason

```
Your job: check every component .tsx in packages/design-system/src/components/ for shadcn structural completeness.

Each component's main exported component must have:
1. `React.forwardRef<...>` (ref forwarded to DOM)
2. `displayName` set
3. `...props` spread to DOM
4. cva() managing variants (if has variants)
5. Radix data-state / data-disabled / data-orientation preserved (if wraps Radix)
6. `asChild` support OR documented reason not to (if wraps Radix Slot-compatible primitive)

Flag components missing any of these. Report per component:
- `ComponentName — missing: forwardRef / displayName / ...props / asChild / radix data-attribute`

While each component file is open, also judge what no script judges (report under its own dimension number):
- 第 1 維:cva `defaultVariants` 對規格表格、檔頭註解、anatomy 表的預設值(步驟見「1.」)
- 第 5 維:硬寫的顏色與該用 token 的尺寸(步驟見「5.」)
- 第 15 維:檔頭註解對規格、註解對同檔程式、過期的升級標記(步驟見「15.」)

Exclude (shadcn completeness only):
- Internal-only helpers (SelectionItem, anatomy-utils)
- Simple function components that aren't the main export

Report: `N components checked, M with holes.` Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

## 10. a11y 基本覆蓋

**Type**: Consistency (mostly Absolute)
**Canonical source**: WCAG + `packages/design-system/ds-canonical/rules/ui-development.md` (keyboard handlers / aria-label on icon-only / form labels)
**Rationale home**: element .spec.md — decorative/internal primitives may document aria-hidden or omitted role with reason

```
Your job: audit packages/design-system/src/components/ for a11y basics.

Check each .tsx and its .stories/.anatomy/.principles:
1. icon-only interactive elements (Button iconOnly / IconButton) — must have `aria-label`
2. Interactive elements (onClick / onKeyDown) — must have keyboard handler or role
3. Form controls — must be properly labeled (Field / FieldLabel or aria-labelledby)
4. Role semantics — does button use <button>? Does listbox use role="listbox"?

DON'T flag:
- Radix primitives (they manage ARIA internally — Checkbox / Radio / Dialog etc.)
- Skeleton / CircularProgress (aria-hidden is common pattern)
- Decorative icons without interactive parent

Report: `file:line — missing: aria-label / role / keyboard`

End: `N files checked, M a11y gaps, top offenders: [list]`. Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

---

# Group D — Story layer (P1 priority)

## 12. Story 人話範例

**Type**: Absolute

逐一檢查公開範例的標題、導讀、說明與畫面，依 `story-writing/references/example-selection.md` 判斷能否看出使用者要完成的任務。留意佔位文字、內部代號、極端情境、圖案拼字及把樣式名當產品文案的情形。程式參數、輸入提示、可及名稱與真正的狀態名稱要按用途判斷。

逐筆列出檔案、行號、原文和更接近真實情境的替代寫法，回報檢查及違規數，不改檔。

## 13. 設計規格頁與檢閱器

**Type**: Consistency

依 `story-writing/references/anatomy-standard.md` 全查每一份 `*.anatomy.stories.tsx`。

1. 對照「章節與內容」表核對匯出名稱、順序、中文顯示名與可見性。必備章節、改名或隱藏造成的缺漏不能用註解免除。其餘省略只認該頁檔頭的 `@anatomy-rationale:`，逐章核實理由和替代位置。
2. 比對實作與畫面的預設、各種樣式和尺寸、狀態、鍵盤與焦點。核對色塊、token 和實測值，按「元件檢閱器」操作並還原。有相關頁面時確認連結能到達對應內容。
3. 回報全數檔案、各類缺漏與例外數。每項附元件、檔案位置、預期與實際結果，未量到的項目分列，不改檔。

---

# Group E — System-level (P1 priority)

## 14. 命名一致性與 repository hygiene

**Type**: Absolute
**Canonical source**: `packages/design-system/ds-canonical/references/naming-conventions.md`(命名)+ `references/repository-hygiene.md` 與 `repository-hygiene-policy.json`(topology;deterministic checker = `scripts/gates/static/repository-hygiene-invariant.mjs`)
**Rationale home**: N/A — naming rules are meta-rules with no legit exemption;hygiene 例外只認 policy json 內 path-bound 宣告

```
Your job: judge the naming rules in `packages/design-system/ds-canonical/references/naming-conventions.md` that no script checks. 元件資料夾 / 檔名 / 主檔與 repository 拓撲由 SKILL.md 第 14 列的兩支程式判。

Checks:
1. Pattern folder + file = kebab-case (e.g., `element-anatomy/item-anatomy.spec.md`)
2. Hook file = kebab-case (e.g., `use-is-touch-device.ts`)
3. Token folder: single word lowercase / multi camelCase (`color/` / `uiSize/`)
4. Spec H1 = `# {元件名} 設計原則` pattern
5. Storybook title 照 `packages/design-system/ds-canonical/rules/story-rules.md`「Title 命名與顯示」
6. 檔尾照 `packages/design-system/ds-canonical/references/naming-conventions.md`「禁止事項」最後一條(含例外)
7. Single-file comment language consistency (中 file → 中 comments, 英 file → 英 comments)

Repository hygiene(程式判完後的人工層):
8. six-class 歸類存疑檔(active/generated/
    fixture/archive/future-reserved/junk)、sub-folder 內容與其家 charter 是否相符;
    「zero-reference grep 是證據,不是刪除授權」— 判 retire 必附 owner + 影響面

Report: `path — violation — suggested correction`

End: `N files checked, M violations across C categories.` Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

## 15. Cross-doc 一致性(canonical governance + spec.md + tsx docblock 互相對得上)

**Type**: Absolute
**Canonical source**:`packages/design-system/ds-canonical/` + owning specs(per `references/rule-placement.md`)
**Rationale home**: N/A — duplicated / contradictory / drift 永遠是 bug

確定性指令 `audit-content-quality.mjs` 只驗 story 的命名、章節、文字樣式與退役用字,讀同一個 commit 的 CI 結果即可。其餘每條各有負責的地方,報告逐條寫結果,沒跑的寫沒跑:

| 判準 | 誰判 |
|---|---|
| 治理文件同一條規則寫兩份 | `/knowledge-prune` D1 |
| 治理文件互相矛盾(一段說一律做、另一段說不准做) | `/knowledge-prune` D4 |
| 治理文件指到的段落不存在 | 「檔名.md「段名」」寫法由 `audit-spec-deadlinks.mjs` 判(第 2 維);只寫「# 段名」、沒帶檔名的,由 `/knowledge-prune` D4 讀同一批文件時一起看 |
| 跨規格整段重複、規格段內不一致 | 第 6 維 |
| 檔頭註解與規格不符 | 第 9 維,步驟見下 |
| 註解與同檔程式不符 | 第 9 維,步驟見下 |
| 過期的升級標記 | 第 9 維,步驟見下 |

第 9 維逐檔讀元件時的步驟:

- **檔頭註解 vs 規格**:檔頭或行內註解宣稱某條規則(版本、日期、尺寸名)→ 對照它指的規格。例:註解寫「從 xs 規則」、規格寫 sm → 註解過期,P0。
- **註解 vs 同檔程式**:註解說的行為與下面的程式不同 → 過期。
- **過期的升級標記**:註解或規格寫「某日期升級成 X」→ 查程式是不是真的用 X;元件升級了、註解沒跟上也算。

Report: `file:line — issue — affected files — suggestion`

---

# Group F — Architecture compliance (session-learned)

## 16. Layout Family 宣告

**Type**: Consistency
**Canonical source**: `packages/design-system/src/patterns/element-anatomy/element-anatomy.spec.md`
**Rationale home**: element .spec.md — 聲明「本元件不屬於 4-Family Model」+ reason (self-contained / composite) is an acceptable rationale

程式(`audit-layout-family-frontmatter.mjs`)只看有沒有宣告;宣告的 Family 對不對,照上面 Canonical source 的 4-Family Model 逐份判。

## 17. Prop value 跨元件認知衝突

**Type**: Absolute
**Canonical source**: `packages/design-system/ds-canonical/references/naming-conventions.md` → 命名三重 test #3 (跨元件認知衝突)
**Rationale home**: N/A — same string with materially different semantic = cognitive dissonance bug (text/rich/picture precedent)

```
Your job: find cross-component prop value collisions that create cognitive dissonance (`packages/design-system/ds-canonical/references/naming-conventions.md` test #3).

Cover every cva variant value and type prop value in every component .tsx. Wherever two components share the same literal, judge whether it means the same thing in both.

Flag collisions where same string has materially different semantics:
- Example: `Button variant="text"` (text-style button, no chrome) vs hypothetical `FileItem mode="text"` (text-based presentation) — same `'text'`, different concept
- Non-collisions: `size="sm" / "md" / "lg"` across elements is NOT collision (same semantic scale)
- Non-collisions: same `'error'` for Alert variant and Badge variant IS OK (same semantic)

Report: `ComponentA.prop="value" = 語義A | ComponentB.prop="value" = 語義B — 建議改其中一個`

End: `N cva/prop definitions scanned, M genuine collisions found.` Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

# Group G — Home governance

## 19. Home-name-vs-scope 一致性

**Type**: Consistency
**Canonical source**: each folder's charter README (`patterns/*/README.md`, `components/README.md`, `tokens/README.md`, `packages/design-system/ds-canonical/skills/*/SKILL.md` description)
**Rationale home**: charter README —「這裡收 X / 不收 Y」明文即可,不符合就 rename folder 或修 charter

```
Your job: verify each classification home folder's NAME still accurately reflects the scope of content it contains. Precedent: `item-layout/` absorbed the 4-family taxonomy and was renamed `item-anatomy/`.

Targets (folders governed by charter READMEs):
- `packages/design-system/src/patterns/*/`
- `packages/design-system/src/components/*/`(PascalCase folders)
- `packages/design-system/src/tokens/*/`
- `packages/design-system/ds-canonical/skills/*/`

For each folder `F`:
1. Read `F/*.spec.md` or `F/SKILL.md` or the primary doc first paragraph (「定位」or frontmatter description)
2. Extract the declared scope in one sentence
3. Compare declared scope with folder name:
   - Is folder name a substring of or semantically aligned with the scope?
   - Does folder name UNDER-represent the scope (e.g., `item-layout/` containing 4-family taxonomy)?
   - Does folder name OVER-represent the scope (e.g., `item-anatomy/` containing only Menu item stuff)?

Flag mismatches: `folder/ declared scope = X, name implies Y, suggest rename to Z`.

Also flag "layout" word collisions:
- `patterns/*layout*/` at element-level scope MUST use「anatomy」not「layout」(`packages/design-system/src/patterns/README.md`「命名鐵律:element-level「anatomy」 vs page-level「layout」」;「layout」保留 page-level)
- Exception: primitive file name matching folder name (e.g., `item-anatomy/item-anatomy.tsx` exporting slot components `<ItemIcon>` / `<ItemAvatar>` / etc. following Material/Polaris/Radix compound-component idiom) — allowed and encouraged

Report: `F: scope "..." vs name "..." — rename candidate: Z`

End: `N folders audited, M rename candidates, top 3: [list]`. Report only this end line and every finding's file:line in full; do not paste raw command output. Don't rename.
```

## 20. Spec 硬寫機械化值檢查

**Type**: Consistency
**Canonical source**: `packages/design-system/ds-canonical/references/spec-rules.md`「spec.md 與 .tsx 職責分離」
**Rationale home**: element/pattern .spec.md — token spec 本身 / pattern rationale 節 / historical bug anchor 可合法保留具體數值,需有一行說明為何在此

```
Your job: grep spec.md files for mechanical values that should live in .tsx, not spec. Per canonical `references/spec-rules.md`「spec.md 與 .tsx 職責分離」.

Forbidden in spec.md(should migrate to tsx/cva):
- Hardcoded px values: `\d+px` outside of「藍圖」/「尺寸對照表」/ pattern explanation contexts
- Literal Tailwind utility classes: `className="..."` / `w-\d` / `h-\d` / `p-\d` / `gap-\d` blocks outside code fences showing WHY the value exists
- CVA variant object literals(those belong in tsx)

OK in spec(these are 判斷性 explanations):
- Token names: `--field-height-md`, `h-field-sm` (referring to the token, not instructing concrete code)
- Approximate size ranges in design reasoning: "roughly 16-20px"
- Code examples within ``` fences showing intended usage

Report per hit: `spec.md:line — hardcoded [value] — should live in [component-name].tsx`.

Don't flag:
- `tokens/*.spec.md` (token specs legitimately declare values)
- `patterns/element-anatomy/inline-action.spec.md`(documents why 16/20 size tiers — pattern rationale, belongs here)
- Historical bug anchors(「曾發生 padding 8px 錯位」is narrative, not instruction)

End: `N specs checked, M hardcoded violations, top 5: [list]`. Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

---

## L1. Stories / consumer code 手刻繞 DS canonical(視覺對齊盲點的可機械化前哨)(第 68 維逐份讀 story 時一起判)

**Type**: Absolute
**Canonical source**: 共同 bootstrap mindset #2「優先消費既有」+ `rules/meta-patterns.md` M23 + 元件 spec.md(提供的 API)
**Rationale home**: N/A — hand-craft 繞 DS canonical 是 absolute bug,不容 rationale 例外

**背景**:「stories 自刻 `absolute + translate-y-1/2` 繞過 DS 元件的 loading / overlay / search 等 pattern」是**強信號**——這類 hand-craft 在不同 size / density 下視覺對齊跑掉,是視覺 bug 的上游。本 dim 抓 hand-craft 反 canonical 路徑,預防視覺 bug 進 production。

```
Your job: grep stories (.stories.tsx / .anatomy.stories.tsx / .principles.stories.tsx) and non-DS consumer code for hand-crafted patterns that bypass existing DS component APIs. Per canonical mindset #2「優先消費既有」+ meta-patterns M23.

Hand-craft 反 canonical 的強信號 pattern(每個違反 → VIOLATION):

**A. 自刻 Input loading(繞過 `<Input loading/>` prop)**:
- grep: `<div className="[^"]*relative[^"]*">[\s\S]*?<input[\s\S]*?absolute[\s\S]*?translate-y-1/2[\s\S]*?</div>` (multiline)
- 或: 同檔案近距離出現 `<input` + `absolute.*(translate-y-1/2|top-1/2)` + (`CircularProgress` / `Loader2`)
- 正確做法: `<Input startIcon={Search} loading />`

**B. 自刻 Field endAction loading(繞過元件 `loading` prop)**:
- grep: NumberInput / Combobox / Select / DatePicker 鄰近 `CircularProgress` / `Loader2` 非 consumer 導出
- 正確做法: 元件 `loading` prop(若元件沒支援 → 回元件 spec 討論擴 API,不自刻)

**C. 自刻全頁 loading overlay(繞過 `<Skeleton>` / `role="status"` 包 `<CircularProgress>`)**:
- grep: `absolute\s+inset-0[\s\S]*?flex[\s\S]*?items-center[\s\S]*?justify-center[\s\S]*?(CircularProgress|Loader2)`
- 正確做法: `<Skeleton>`,或具 accessible name 的 `role="status"` wrapper 包 `<CircularProgress>`(`components/Empty/empty.spec.md`「禁止事項」:Empty 不當 spinner-only loading host)

**D. 自刻 search field(繞過 `<Input startIcon={Search}/>`)**:
- grep: `<input[\s\S]*?type=["']?(text\|search)` + `Search.*size=\{16\}` + 在同一個 JSX tree 非 DS 元件消費 context
- 正確做法: `<Input startIcon={Search} placeholder="..."/>`

**E. 自刻 table loading row/cell(繞過 DataTable 的 loading 處理分工)**:
- grep: `<table` 手刻 + CircularProgress / Loader2 在內
- 正確做法: 照 `data-table.spec.md`「十三、狀態處理職責邊界」—— 無資料 → `<DataTable loading>`(表頭照欄位、表身骨架;禁外層自畫表格骨架、塞假資料列);有資料 refresh → 容器疊 `<CircularProgress/>` + table `opacity-disabled`(禁 Empty 套 loading)

**Exemption(唯一合法自刻場景)**:
- `.principles.stories.tsx` 的 ❌ Don't 範例(示範錯誤 pattern 給 reader 看的反例)— 必須明確標 ❌ 或 `Don't` label
- 探索性 `/explorations/` prototype 暫時 code(但要標註「pattern 缺口,pending DS 擴 API」)

For each violation:
1. File:line + hand-craft 片段
2. 違反哪個 signal(A/B/C/D/E)
3. 建議 canonical 路徑(要用哪個元件的什麼 prop)

Report format:
- `path/to/story.stories.tsx:L42 [signal A] — 手刻 Input + absolute CircularProgress,改用 <Input loading/>`
- `path/to/explorations/x.tsx:L88 [signal C] — 手刻全頁 overlay,改用 <Skeleton> 或 role="status" 包 <CircularProgress>`

End: `N files checked, V violations by signal: A=?, B=?, C=?, D=?, E=?. Top 5 worst: [list]`. Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

---

## 21. 連續 item list wrapper gap(consumer 層)

**Type**: Consistency
**Canonical source**: `patterns/element-anatomy/item-anatomy.spec.md`「連續 item 貼邊合法性」公式 3 條 + 元件 spec「List wrapper canonical」(e.g. `components/FileItem/file-item.spec.md`)
**Rationale home**: consumer code 的 inline comment / 元件 spec「List wrapper canonical」

Scan consumer 層(`.tsx` / `.stories.tsx`,含比稿 `apps/<app>/src/explorations/`)對 item 元件的 list wrapper gap 是否正確:

1. 公式 1(同類 standalone card/pill list):每個 card/pill 永久視覺層(bg + radius + inset)相鄰必 gap。violation:`<div className="flex flex-col">`(無 gap)下多個 FileItem rich / Card / Chip standalone
2. 公式 2(同類 flush / transparent list):0 gap 合法,分隔靠 border-b / progress bar / connector。無需 gap → flag 是 FP
3. 公式 3(混合視覺語言 list):必取最保守 gap。violation:compact FileItem Type A + Type B 混用但無 gap

FileItem 清單的外框與 gap 由 hook `check_item_list_gap.sh` 判(只認得出 FileItem 往上第一個 JSX 元素當外層);本維判其餘的:FileItem 以外的卡片 / pill 清單,和外層寫在別的函式裡的。

對每個 list wrapper violation:
- file:line
- 元件類型 + 判斷屬哪條公式 violation
- 建議 gap 值(該元件 spec「List wrapper canonical」指定值)

Report format:
```
[P0 consumer list wrapper 違反 gap canonical] {file}:{line}
  wrapper: {className}
  children: {item type}
  公式: {1/2/3} → 必 gap {value}
  SSOT: {元件 spec「List wrapper canonical」}
```

End: `N wrappers scanned, M violations, top 3: [list]`. Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.

---

## 22. 視覺容器 inner breathing(consumer 層)

**Type**: Absolute
**Canonical source**: `patterns/element-anatomy/element-anatomy.spec.md`「視覺容器 breathing invariant」
**Rationale home**: N/A(absolute rule · breathing 必存在)

Scan consumer 自建的視覺邊界容器(非 chrome primitive 消費)是否有 inner padding:

`.tsx` 內 grep pattern `<(div|section|aside|header|footer|main|nav)` 帶以下任一:
- `bg-(surface|neutral|primary|error|warning|success|info|inverse|overlay)-*` 或 `bg-\[var(--...)\]`
- `border` 類(非 `border-0` / `border-transparent`)
- `shadow-\[var(--elevation-...\]` / `shadow-\[...\]`(非 `shadow-none`)

若同 className 無 `p-N` / `px-N` / `py-N` / `p-\[var(...)\]` / `pt-N` / `pb-N` → violation。

沒有寫入當下的檢查(原 `check_container_breathing.sh` retired),只有本維判;className 拆成多行的也要看。

**排除**:
- Chrome primitive(SurfaceHeader / SurfaceBody / SurfaceFooter / Field wrapper / Button / Input)= 自帶 canonical padding
- Specific justification in spec (例:浮層 body 放清單,body `!px-0`、清單外框 `py-2` 並標 `data-layout-region="unbounded"`;`overlay-surface.spec.md`「List-as-region in overlay body」)

對每個 violation 報:
- file:line
- container 類型(div/section/etc)
- 視覺邊界類(bg / border / shadow)
- 建議 padding token(`--layout-space-loose` 或 `--layout-space-tight`,照 `tokens/layoutSpace/layoutSpace.spec.md` 規則 1 選;不建議 `px-3` 這類寫死的值)

Report format:
```
[P0 視覺容器缺 inner breathing] {file}:{line}
  container: {tag className}
  視覺邊界: {bg / border / shadow}
  SSOT: `patterns/element-anatomy/element-anatomy.spec.md`「視覺容器 breathing invariant」
```

End: `N containers scanned, M violations, top 3: [list]`. Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.

---

# Group J — Form & State integrity

## 26. Controlled / Uncontrolled dual-mode coherence

**Type**: Absolute
**Canonical source**: React docs + `components/Field/field-controls.spec.md` + 每元件自己 spec 的「controlled / uncontrolled」節(若適用)
**Rationale home**: 該元件 spec.md(若刻意只支援單一模式須註明)

掃所有 form-like + overlay-like 元件的 dual-mode prop 配對,確認不會混用造成 undefined behaviour。

**Scan 對象**(`packages/design-system/src/components/**/*.tsx`;以實際資料夾為準,下面只是例):
1. Form controls:`Input / Textarea / Select / Combobox / Checkbox / Switch / DatePicker / Slider / RadioGroup / CheckboxGroup`
2. Overlay:`Dialog / Sheet / Popover / DropdownMenu / Tooltip / HoverCard / FileViewer`
3. Tab-like:`Tabs / Accordion`

**Pair 對照表**(每 pair 必同時支援 controlled + uncontrolled,且互斥):

| 元件類 | controlled prop | uncontrolled prop | onChange prop |
|---|---|---|---|
| text input | `value` | `defaultValue` | `onChange` |
| select / combobox | `value` | `defaultValue` | `onChange` |
| checkbox / switch | `checked` | `defaultChecked` | `onCheckedChange` |
| radio group | `value` | `defaultValue` | `onValueChange` |
| overlay open | `open` | `defaultOpen` | `onOpenChange` |
| tabs / accordion | `value` | `defaultValue` | `onValueChange` |

**Violation 定義**:
- **V1 — missing uncontrolled fallback**:只吃 `value` 不吃 `defaultValue`(forces consumer 必 controlled)
- **V2 — missing controlled**:只吃 `defaultValue` 不吃 `value`(forces uncontrolled)
- **V3 — no callback**:有 `value` 但無 `onChange` / `onValueChange`(controlled 模式下狀態無法同步)
- **V4 — internal state shadows prop**:元件內 `useState(value ?? defaultValue)` 然後忽略後續 `value` 更新(silent bug)

**排除 / 例外**(需 spec 明文 rationale):
- 刻意只支援單一模式:spec.md 該元件節有「Controlled-only rationale」 或「Uncontrolled-only rationale」段
- Readonly display component(非互動,僅讀 value prop):spec 第一段聲明「display only」

**Radix primitive 元件(DropdownMenu / Popover / Dialog 等)**:Radix 內建支援 dual-mode,我們 wrap 時必 forward `open / defaultOpen / onOpenChange` 3 個 prop — 漏任何一個 = V1/V2/V3。

**檢查法**(per file):內部 `useState` 有跟著 controlled prop 更新(`useControllableState` 或手動同步)就不算 V4。缺 pair 但 spec.md 寫了 rationale 的,不算違反。

Report format:
```
[P0 Controlled/Uncontrolled V{n}] {component}({file:line})
  missing: {prop pair}
  spec rationale: {有 / 無}
  fix: 加 {prop} + pair + `onXChange` 並 forward 到 Radix primitive / internal state
```

End: `N components scanned, M violations, by type: V1=X V2=Y V3=Z V4=W`. Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.

## 29. 規格宣告的能力

**Type**: Absolute

依 `src/story-governance/category-matrix.json` 篩出適用 `traitShape` 的元件。逐一對照主規格的 `traits`、實作與 `story-writing/references/category-templates.md`，檢查展示及設計規格兩頁。

- 每個展示頁都能找到公開代表情境。測試專用的開啟快照只驗證開啟狀態。
- 全量核對 `check_story_invariants.sh` 的 R3 要求。規格章節按第 13 項、替代操作按第 46 項核實。規格未宣告能力時先查實作，不自行推定豁免。
- 列出掃描數、缺漏數與檔案位置。缺少已宣告能力的對應內容列 P0，尚無 `traits` 的元件列 P2 待檢，不改檔。

## 30. 設計原則與選用條件

**Type**: Absolute

逐一讀取 `*.principles.stories.tsx`，依 `story-writing/references/category-templates.md` 核對整合或分篇的使用指引。比對 `check_canonical_propagation.sh` 的 E.1 與 `audit-content-quality.mjs` 對名稱和結構的檢查，再用內容確認每個判斷是否成立。

列出掃描數、缺少的判斷、過時名稱及檔案位置。缺少核心判斷列 P0。對額外篇章依第 24、25 項指出能合併的理由，不改檔。

---

# Compact prompts

## 24. 範例重複性

**Type**: Consistency

逐元件列出三層各例的任務、操作與結果，含會改變判斷的樣式、尺寸和狀態；再把同一條通用規則（例：停用、唯讀、載入）跨元件排在一起。對照 `rules/story-rules.md`「範例最高準則」，列出重複群組與適合保留的頁面。若共用情境分別用來操作、比較或說明選擇，先確認讀者得到的資訊是否相同。逐組附檔案位置與理由，不改檔。

## 25. 範例必要性

**Type**: AI-judgement

依 `rules/story-rules.md`「規格與範例雙向檢閱」全查各例。記下規格依據、移除後的具體損失與能否由其他頁面或控制項補足。換一個未示範的任務驗證能否推論結果，再改變判斷條件。回報保留、合併或待釐清的依據，另列測試依賴，不改檔。

## 28. 範例拆分

**Type**: Absolute

對照 `rules/story-rules.md`「範例最高準則」與 `check_story_invariants.sh` 的 R2，逐一檢閱元件展示頁。查找只換圖示位置、尺寸、狀態或樣式的公開範例。依 `story-writing/references/category-templates.md` 核實 `@story-split-rationale:`，說明哪個操作必須獨立示範。拆分理由不能改變規格矩陣的歸屬。

## 32. Filter operator registry SSOT consumption

**Type**: Absolute / **Canonical**: `DataTable/filter-operators.ts` SSOT / **Home**: 檔頭 `// filter-op-inline-allow:`

Per-consumer grep:反 pattern(a)hardcode op 字串 array 不 import `OPERATOR_REGISTRY`;(b)inline switch on op derive ValueShape(該走 `getValueShape`)。對齊 ClickUp/Airtable/Notion filter API + M17 SSOT。

## 33. Component classification + abstraction discipline(6 子維)

**Type**: Consistency / **Canonical**: M18(含原 M21)+ M22 + M23 / **Home**: spec.md「abstraction rationale」/「benchmark cite」

Per-component verify:
- (a) Internal vs Components 一致性(對齊 Dim 44)
- (b) Premature abstraction:`<Existing>+suffix` 需 3-test 過(prop variant 不行嗎 / ≥ 3 家 world-class 分離 / value 結構真不同),否則退 prop(M18 子規則,原 M21)
- (c) Sub-component 5-file 結構過度
- (d) Benchmark claim 缺 source(M22 inline cite);規格裡訂的 canonical(「X 一律 = Y」這類)附近沒有至少 3 家對照,記憶與 `meta-patterns.md` 也沒有理由 → P1(M8)
- (e) DS internal canonical 優先(M23):visual decision 未先 grep DS token / variant / pattern 命中 → flag
- (f) Component benchmark evidence debt 必為零:`rg '@benchmark-unverified|@benchmark-citation-allow' packages/design-system/src/components -g '*.spec.md'` 任一命中即 fail;不得用 frontmatter 清單或整份檔的標記代替每一句自己的出處

Sub-agent 對每 benchmark cite 反查 DS 內既有 codified canonical;有 → cite 應為輔證非主導。違反 = M23 自開新 tier。

## 38. Inline-action gap canonical

**Type**: Absolute / **Canonical**: `inline-action.spec.md`「多個 Inline Action 並排」 / **Home**: spec.md

`<ItemInlineAction>` 並排的間距 = `gap-2`(8px)。直接包住它們的排版容器由 hook `check_pattern_invariants.sh` C.2 判;隔著別的元件或函式才並排的,逐處判。

## 43. Reader-facing guidance + technical-probe classification

**Type**: AI-judgement。依 `rules/story-rules.md` 與 `story-writing/references/example-selection.md` 逐頁判斷。

1. 逐頁閱讀公開的 Autodocs 導讀 `parameters.docs.description.component`（設計規格頁除外）。讀者要能判斷用途、適用時機與何時改用相近元件。
2. 全讀 `.principles.stories.tsx` Rule notes：是否說明原則為何，而非只下結論。
3. 兩者都檢查不必要的中英夾雜(技術術語例外)。
4. 全讀 `tags:['test-only']` stories：是否真的只供 hover/focus/open snapshot、perf、import smoke 等
   automation；reader-facing scenario 被標 test-only = P0。Technical probe 用 `!autodocs` 或再搭
   `!dev` / `!test` 導致 direct/index/test surface 消失 = P0。

`audit-content-quality.mjs` 機械驗存在、非 stub、最低資訊量、visibility role、shared sidebar/Autodocs filter，
以及測試範例清單 `scripts/data/storybook-probe-inventory.json`（刪除或改名 test-only 範例要一起改清單）。
它 PASS 不得取代上述逐段語意與分類判讀。

## 44. Public vs Internal 分類(intent-based)

**Type**: Consistency / **Canonical**: `packages/design-system/ds-canonical/rules/ui-development.md`「Public component vs Internal primitive canonical」 / **Home**: spec.md「compound-component API」段(豁免 source)

逐個元件與 pattern 照上面 Canonical 那一段的「唯一判準」判,也不得用該段「不能拿來判」列的三個看法。標示(資料夾、frontmatter、storybook 標題、`@internal`)與歸類不一致就列出。**例外:compound-component public API**(`Dialog.Root/Trigger/Content` / `Field + FieldLabel + FieldError` 等):子元件跟著母元件算同一個公開 API,不逐個判歸類。Sub-agent 必先檢 component 是否 export ≥ 2 sub-component + spec.md 有「composition pattern / compound API」 cite;兩樣都有才算這個例外。

## 46. 手寫情境與規格對照

**Type**: AI-judgement

逐元件查展示頁匯出項目。若手寫對照重複規格頁已有的資訊，指出可移除的內容及原有出處。按 `story-writing/references/category-templates.md` 查每一則 `@story-trait-rationale:`，逐項操作所指的公開範例，確認改名、合併或刪除後仍可用。列出失效位置、宣告的能力及缺少的操作。

## 47. Tailwind utility registry compliance

**Type**: Absolute / **Canonical**: `packages/design-system/src/tokens/utility-registry.json` SSOT / **Home**: spec.md「禁止事項」(對應 registry block 列)

registry 的 block 清單(字級、圓角、透明度、陰影、shadcn 別名、原料色)由 hook `check_opacity_token_usage.sh` 判,替換對照印在 hook 訊息裡。

**人工判讀(registry `enforcement.warn`,只住本維)**:`spacing.warn.micro_gap`(`gap-px` / `gap-0.5` / `gap-1.5`)與 `sizing.warn.fraction`(`w-1/3` 等)registry 自己寫「Allow exception in spec.md … but flag for human review」。逐處判:該元件 spec 有沒有寫明這個例外(例:Skeleton bone、inline action、Field labelWidth 比例)—— 有 → 合規,報告寫 spec 檔:行;沒有 → 違規,改用間距 / 版面 token 或在 spec 補例外與理由。`check_opacity_token_usage.sh` 只驗這兩份清單的形狀,不掃、不出聲。

## 48. Unused / orphan token detector

**Type**: Absolute / **Canonical**: `tokens/**/*.spec.md`「消費者」段 / **Home**: 同一段

沒有人用的 token 由程式找(SKILL.md 第 48 列)。程式不看規格怎麼寫:token 規格「消費者」段列的消費者是不是真的在用,逐份對。

## 52. Header canonical cross-family invariants

**Type**: Absolute / **Canonical**: `patterns/header-canonical/header-canonical.spec.md` + `patterns/overlay-surface/*.spec.md` + tokens `--tab-height-lg` / `--chrome-header-height` / `--layout-space-loose` / **Home**: spec.md「header tabs invariant」段

W1、W3 與手刻 ChromeHeader 由 `chrome_header_dispatcher.sh` 判,列在這裡只為了讀懂編號;其餘四條沒有程式。

```
Your job: audit Header W1-W6 for every chrome / overlay header:`packages/design-system/src/components/*/<X>.tsx`、`packages/design-system/src/patterns/header-canonical/**` 與浮層的標頭。

- W1:Tabs 一律經 `tabsSlot` 進 header(下框線自動收掉);把 `<Tabs>` / `<TabsList>` 寫進 header children,或手寫 `border-b-0` / `border-b-transparent` = 違反
- W2:tabs 的左右內距必 = header 的內距 `var(--layout-space-loose)`;寫 `px-N` 或別的 token = 違反
- W3:`--tab-height-lg` 必 = `--chrome-header-height`(兩顆住處以 tokens/token-registry.json 為準)
- W4:header + tabs 疊在一起不得有負外距(`-mt-px` / `-mb-px` / `-mt-N`)
- W5:chrome header 裡的 tabs 用預設 `sm`;出現 `size="md"` = 違反
- W6:`tabs.tsx` 的 cva `defaultVariants.size` 必 = `sm`

Report ONLY violations。Format:
- `<Component>: W<N> violation — file:line — actual vs canonical`

End: `N header surfaces checked, M violations.` Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

## 53. Code-to-spec reverse drift check

**Type**: Absolute / **Canonical**: 整份 `<X>.spec.md` 對 `<X>.tsx` 真實 className / **Home**: 該 component spec.md(rationale 段)

抓「程式已經改用 token,規格還寫著已知落差」。hook `check_spec_class_drift.sh` 只認字在前面的「固定 h-NN / 寫死 h-NN / 硬寫 h-NN」,「h-NN 寫死」認不到,也不讀範例檔。

```
Your job: for each component in `packages/design-system/src/components/*/`:
1. 整份讀 `<X>.spec.md`,找「程式還沒用 token」這個意思的句子。常見說法:`known drift` / `hardcoded` / `寫死` / `不消費 token` / `w-NN 硬寫` / `未對齊 token` / `TODO migrate` / `interim hardcode`。這些只是舉例,不限這些字;hook 只認「寫死 h-NN」那幾種,其他說法逐份判【AI 推導 2026-12-23】
2. 找到 → 開 `<X>.tsx` 看對應的 className
3. 程式已經是 token(`h-[var(--chrome-header-height)]` / `px-loose` 等),規格卻還寫落差 = reverse drift。例:file-viewer 規格寫「h-14 硬寫不消費 token」,程式早已改用 `--chrome-header-height`

Report ONLY violations。Format:
- `<Component>: spec.md L<N> 寫「<規格那一句的原字>」 vs <X>.tsx L<M> 已 token-ified `<actual className>`(spec 漏改)`

End: `N components checked, M reverse drift gaps.` Report only this end line and every finding's file:line in full; do not paste raw command output. Don't fix.
```

## 55. Token cross-namespace mapping integrity(PURE-JUDGMENT)

**Type**: Absolute / **Canonical**: `packages/design-system/src/tokens/color/semantic.css` 12-hue interaction mapping / **Home**: color.spec.md

```
Your job:讀 semantic.css 的 12-hue interaction token mapping,逐 hue 驗 interaction token 指向**同名** primitive。
合格:`--red-hover: var(--color-red-N)`;違反:`--red-hover: var(--color-deep-orange-N)`。status semantic(`--error-hover` 等)直指 primitive,不經 hue layer。
12 hue 全要有對應的 interaction token:blue / red / deep-orange / orange / amber / yellow / lime / green / turquoise / indigo / purple / magenta。Report 任何 mapping 不一致 / 缺 hue / step 錯 with semantic.css:line。End:`12 hue checked, M mapping gaps`。Don't fix.
```

## 62. Fork Netlify onboarding canonical(PURE-JUDGMENT)

**Type**: Absolute / **Canonical**: `template/ds-product-template/{netlify.toml,.storybook/manager-head.html}` + 產品說明檔的正本 `scripts/fork-role-sources/{AGENTS,CLAUDE}.product.md` + `scripts/setup-netlify-access.mjs` + `build-published-template-mirror.mjs` / **Home**: `packages/design-system/ds-canonical/references/scenario-definition.md`

```
Your job(NO-SAMPLE):驗 fork user 從 published template 起手到首次部署的 onboarding 全鏈完整且正確。
Enumerate + Read(全部,非 sample):template/ds-product-template/ 全部檔案(動態列舉,不寫死數量)中的 netlify.toml / manager-head.html /
產品說明檔(`AGENTS.md`、`CLAUDE.md`,由上面的正本產生)/ package.json deploy scripts / setup-netlify-access.mjs。對每環節驗:
1. netlify.toml build/publish 正確(consumer 直接能 deploy)、含 X-Robots-Tag noindex header 與 `[[edge_functions]]` path="/*" function="basic-auth"；`package.json` 有 `setup:netlify`；`.storybook/manager-head.html` 不含 Identity widget
2. Edge Function Basic Auth / access-control 機制有 plain-Chinese 引導，且 request-level 證據證明：env（`STORYBOOK_BASIC_AUTH`）未設／格式錯誤回 503 fail closed、設定有效但帳密缺失／錯誤回 401 + WWW-Authenticate、只有正確帳密才放行
3. mirror build 真把這些 inject 到 published(跑 build-published-template-mirror.mjs --out 驗 0 leak + 檔齊)
4. 兩份產品說明檔對 fork user 的 setup 步驟無斷點 / 斷點有具體中文引導，且明定 not authority/do-not-edit；要明說 GitHub Dashboard 匯入、免費的 Edge Function Basic Auth、SEO headers、deploy 驗證、manual-required,以及各 cloud 環境走同一條路；不得寫「`_headers`/Dashboard Basic Password 免費」「Identity 已 deprecated」或「CLI 已安全／已自動安裝」
5. setup script 含 `NETLIFY-CLI-AUTO-INSTALL-BLOCKED-001` + `netlify-cli@26.2.0` + 5 high(5 個 high 等級漏洞)診斷，不含全域安裝、自動下載 runner、shell 串接或 Netlify CLI 呼叫；只印 Dashboard import repo / env var / branch deploy 指引，且在 live readback 證明匿名請求 401、有效帳密通過前保持 manual-required / exit 2
Report file:line gaps。End:`N onboarding 環節 checked, M gaps`。Don't fix.
```

## 66. Immutable publish + exact consumer readback(CI-ENFORCED)

整條鏈的條件看 SKILL.md 第 64、66 列。證據只認 `npm run audit:ci-evidence-observe` 的 live readback;讀 workflow 原始碼、模型判斷或手寫 JSON 都不是 PASS。讀結果時最容易判錯的是「哪個 consumer 要交已合併的證據」(唯一實作 `scripts/lib/release-consumer-selection.mjs`):

- template(`upgrade: automatic`,合併由 orchestrator 負責):每次都選,必須交「已合併、已讀回」的證據。
- 產品 canary `ajenchen/workspace`(`upgrade: automatic`、`merge: consumer-owned`):每次只開升級 PR,合併由它自己決定(user 原話見 `knowledge-prune/references/phase-z-cross-repo-ssot-propagation.md` 第 5 步),記成 `consumerSelection.consumerOwned`(`pull-request-only-not-a-completion-condition`),**不是 gap**;**禁止為了讓本 dim 變綠而去合併它的 PR**。
- `upgrade: on-request`:只在 user 要求、以 `RELEASE_REQUESTED_CONSUMERS=<owner>/<repo>` 帶進 `release:auto` 與 `audit:ci-evidence-observe` 時才選;沒被要求的必須記成 `consumerSelection.notRequested`(`not-requested-this-release`),不得默默消失。這個值是為 work-management 加的(user 2026-11-05 原話:「以後WM的升級都不要自動做除非我有特別要求」),該 repo 已於 2026-11-25 退場,目前沒有 consumer 使用。

## 68. Stories-vs-spec drift(PURE-JUDGMENT)

**Type**: Absolute / **Canonical**: `story-baseline-registry.json`(R8 主防線)+ 各 component spec.md 禁止事項;`@canonical-pattern` / `@anti-pattern` marker = 建議性輔助/ **Home**: 該 component spec.md

```
Your job(NO-SAMPLE 全 component):驗 stories 教的 pattern 與 spec.md「禁止事項」+ story-baseline-registry.json
antiPatterns 一致(marker 為建議性輔助,存在時順驗其與 spec 一致;缺 marker 非 finding),
且 anatomy/principles 教的 pattern 未與 spec「禁止事項」矛盾。同一次也照「L1.」的五種信號找手刻繞過 DS 元件的寫法。Enumerate 全部 component。Report file:line drift。
End:`N components, M drift`。Don't fix.
```

## 72. DS API surface tightening(PURE-JUDGMENT)

**Type**: Watch / **Canonical**: per-component API surface + `props-naming.md` + 各 spec API 段/ **Home**: 該 component spec.md API 段

```
Your job(NO-SAMPLE 全 component):per-component review 公開 API surface 是否過寬 / 漏緊(eg. 真正必填的語意 prop
沒在型別層必填、prop 命名違 props-naming canonical、escape-hatch prop 該收;規格明列合法的數值尺寸,如 `CircularProgress size`,不報)。Enumerate 全 component
export interface。Report over-broad / mis-named API with file:line + 建議 tighten 方向(propose only,不自動改 = SSOT-UI/UX)。
End:`N components, M API-surface concerns`。Don't fix。

【internal-vs-public】標成 internal 的元件不算 over-broad。internal 怎麼標、為什麼不進根入口
→ `packages/design-system/ds-canonical/rules/ui-development.md`「Root barrel front-door 排除」。
判定 PASS 條件:該 internal 不在 `packages/design-system/src/index.ts`(機械:CI 重新產生這份檔
再比對,`.github/workflows/ci.yml`「產生器產物必須與來源同步」)。**只在**「internal 卻仍出現在 root barrel」或「marking 不一致(frontmatter internal 但
storybook 非 Internal,反之亦然)」時才 flag。已 subpath-only = 合規,non-finding。
```

## 90. Layout-space macro 合規 sweep(PURE-JUDGMENT)

Your job(NO-SAMPLE,DS-src 全 component/pattern):LLM adversarial per-component 掃「並列區塊/卡片/表單欄位
之間的 macro 垂直/水平 gap、chrome 水平內距、header→content、content→action button」—— 該用 density-scaling
**layout-space token** 卻硬寫固定 `gap-N`/`space-y-N`/`p-N`/`px-N`(layoutSpace.spec.md 規則 1-6)。
**判準邊界**(必先讀):`tokens/layoutSpace/layoutSpace.spec.md`「該用 token(縮放)vs 刻意固定」段 —— **只抓 macro
結構違規,禁 flag 合法 magic number**(同質 list 列間距 / micro-icon / 刻意視覺平衡 / 元件內部不對外的微幾何)。
**每 finding 必對抗二次驗證殺假陽性**(2026-07-01 錨:sweep 35 raw → 8 confirmed;over-flag ProfileCard/
apps-scaffold/list-gap 均被覆核判非違規)。Consumer `check_layout_space_magic_numbers.sh` 只會放行
`utility-registry.json#/spacing/canonical_micro_geometry` 能用 JSX 結構證據(只看帶間距的元素自己:開標籤、直屬子元素、子樹、祖先鏈;不看往下/往上幾行、不借同一行別的元素)證明的 inline item/control、
semantic list、toolbar、rule-5 grouped fields、layoutSpace 總原則 ③ 第 3 條的一串(registry `chain`)與規格登記的寫法;一般 `flex/grid/section gap-1/2` 仍是 blocker。該 hook skip
DS-src → 本 dim 是唯一 DS-src layout-space judgment 防線，也覆核 consumer 機械 classifier 無法證明的邊界案。
End:`N files scanned, M macro violations(對抗覆核後)`。Don't fix。
