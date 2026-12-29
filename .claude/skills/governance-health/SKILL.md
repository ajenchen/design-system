---
name: governance-health
description: 月度(monthly)治理健康掃描(觸發 = `npm run release:status`「防線健康」:本機上次執行紀錄超過 30 天或沒有紀錄就列 🔔 到期)。讀指標找沒在用的 hook 與技能、反覆觸發的規則、待處理的糾正、外部新做法,提退場與升級候選;掃描時只讀不改。只問現在的狀態(governance status、產生的檔或各供應方檢視有沒有過期)→ 只跑本檔「快速版」。不適用:要動手瘦身(knowledge-prune)。
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/governance-health/SKILL.md; provider: claude; do not edit this adapter view. -->

<!-- provider-binding: profile=repository-legacy-surfaces-v1; provider=claude; strategy=generated-binding-header; assumptionCount=4; assumptionFingerprint=sha256:5080240df9ea2d810cef2a5c9acd4d05ade8d91d9684d1dccbb9e96e2563c068; evidence=packages/governance/canonical/providers.json#claude -->

## Provider binding contract

This canonical workflow contains a committed inventory of legacy assumptions. Resolve them exactly as follows; an unavailable resolution or inventory drift is `ADAPTER-BLOCKED`:

- `provider-identity`: Treat historical provider names as provenance labels, never as the current runtime identity.
- `provider-surface-path`: Resolve legacy repository paths through generated views while treating ds-canonical as the semantic owner.
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「AI 執行(`ai-mechanical`),**觸發必須是機械條件**:門檻 / 計數 / 事件 → session_start / UserPromptSubmit 注入、Stop 擋,或 release:status 提出;禁止靠 AI 記得」 -->
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「零捕獲的退場候選(交 /knowledge-prune)」 -->

# Governance Health — 持續 metric 監控 + auto-propose

**目的**:每月讀一次指標,把該退場、該升級、該處理的治理項目找出來,交給負責的技能做。

## When to run

- 每月一次,不靠記得:`npm run release:status` / release:auto 每輪印的「防線健康」段,本機上次執行紀錄 > 30 天(或從沒記過)就列 `🔔 /governance-health:到期`(判定 `scripts/lib/defense-health.mjs` 的 `dueAiSkills`;觸發層級 T5,`rule-placement.md`「觸發層級」)
- `/design-system-audit` Phase 4.5(Governance sprawl check)報告 sprawl 時(該 phase 只 chain `/knowledge-prune`,本 skill 由執行者接著跑)
- user 說「governance 健康嗎」/「有沒有 rule 該 retire」/「哪條 rule 該升級」
- user 只問現在的狀態(「governance status」、產生的檔有沒有跟上、各供應方檢視一不一致)→ 只跑下面「快速版」

## Non-goals

- 掃描時只讀:不改規則、不刪記憶檔、不動元件與 spec;報告出來才照 Phase 4 交給負責的技能做。
- 深度瘦身(找重複、死規則、矛盾)是 `/knowledge-prune`,它由 session_start 180 天或各檔門檻觸發,也不會自動叫本 skill。

## 快速版:只問現在的狀態

只讀:user 沒另外要求就不重產、不修、不裝、不發布。三條都跑,前面紅了後面照跑:

1. `npm run --silent governance:doctor`
2. `npm run --silent governance:check`(含各供應方檢視與出貨複本的比對)
3. `node --test infra/governance/test/provider-surface.test.mjs`

回一張表,每條寫 `PASS` / `FAIL` / `BLOCKED`,沒過的附第一句可以照著修的訊息;最後給一個總結:`HEALTHY`(全過)、`DRIFTED`(產生的檔跟正本不同,含過期的供應方檢視;重產就好)、`INVALID`(正本自己不合:契約、供應方的登記或清點)、`BLOCKED`(缺工具或檔)。同時有兩種以上,總結寫 `INVALID` > `BLOCKED` > `DRIFTED` 裡排前面的那一個,其他的照樣列在表裡【先後是 AI 推導 2026-12-23】。hook 有在跑不等於健康,以這三條與 CI 為準。

---

## Workflow

### Phase 0 — Log freshness check

```bash
for NAME in hook-fires.jsonl hook-fires-per-hook.jsonl skill-invokes.jsonl user-corrections.jsonl metric-snapshots.jsonl; do
  SAFE_FILE="$(node scripts/lib/governance-runtime-evidence.mjs --repo-root . --telemetry --path "$NAME")" || exit 2
  [ ! -e "$SAFE_FILE" ] || ls -la "$SAFE_FILE"
done
GOVERNANCE_TELEMETRY_DIR="$(dirname "$(node scripts/lib/governance-runtime-evidence.mjs --repo-root . --telemetry --path hook-fires.jsonl)")"
```

- resolver 只允許真實 Git directory 下的 `governance-runtime/`，並逐檔拒絕 escape/symlink/hardlink；禁止自行改讀 `.claude`、`.codex` 或 workspace runtime。唯一例外是 `infra/governance/runtime/benchmarks/`:它是 `governance/benchmarks/fetch.sh` 寫的外部訊號快取,不是遙測(只讀 `last-fetch.txt`、`changelog-since-cursor.md`、`official-docs/`;保留規則在 `packages/design-system/ds-canonical/references/runtime-evidence-retention.md`「Workspace runtime」)。
- 任一 log > 1MB → 提議由寫遙測的那支加輪替,不自行搬檔。
- 沒有 log → 回報「instrumentation 未 opt-in 或尚未積累 1-2 個月 baseline」,只跳過靠遙測開關的:Phase 1 的 hook 觸發、技能叫用、檔案行數三列,與 2a / 2b;其餘照跑。糾正紀錄(第三列與 2c)不靠這個開關,檔案不在時照 `/codify-corrections`「When to run」分是哪一種;2d 讀的是 `/knowledge-prune` 自己寫的列,也不靠開關。

### Phase 1 — Metric harvest(parallel)

| Metric | Source | 判斷 |
|--------|--------|------|
| **Hook fire count**(每支,6 個月)| `hook-fires-per-hook.jsonl`(+ `.jsonl.YYYYMM` 輪替檔),或 `npm run audit:hook-quality`(產 hook-quality-report.json)。`hook-fires.jsonl` 記的是治理檔被誰編輯,沒有 hook 名 | 0 → 照 2b 的前提判,前提不成立就寫「量不到」;> 50 = 常觸發 |
| **Skill invoke count**(每支,3 個月)| `skill-invokes.jsonl`(若存在)| 0 → 照 2b 的前提判,前提不成立就寫「量不到」;< 3 = 很少用 |
| **User correction signals** | `user-corrections.jsonl` 筆數與樣本 | 超過門檻 → 2c |
| **File size trend**(每週)| `$GOVERNANCE_TELEMETRY_DIR/metric-snapshots.jsonl`(若存在)裡 `tag:"auto-daily"` 列的 `instruction_lines` | 每週多超過 5 行 = 警示 |
| **Benchmark freshness** | `infra/governance/runtime/benchmarks/last-fetch.txt` | > 30 天 → 先跑 `bash governance/benchmarks/fetch.sh` 再讀下一列 |
| **外部最佳實務**(BL-500)| `fetch.sh` 印的「新版本 N 個」、`infra/governance/runtime/benchmarks/changelog-since-cursor.md`(已讀游標 `governance/benchmarks/changelog-cursor.txt` 之後的版本)、`official-docs/*.html` | 逐條讀 → 2e;`fetch.sh` 抓不到的頁改用代理自己的網頁讀取工具讀同一批網址,仍讀不到才寫量不到(不當成沒有新東西) |
| **context 成本**(BL-500)| `npm run release:status`「防線健康」的 context 成本兩行、「hook 入口出錯 / 降級」、「主資料夾落後 origin/main」 | 量不到照實寫 → 2e |
| **Infra-ref integrity** | `node scripts/gates/static/check-dangling-infra-ref.mjs` + `node scripts/gates/static/check-skill-deadref.mjs` | 指到不存在的 hook、段落、行號,或產品 spec 引用供應方指令檔 → 提議改指 |
| **判準化佔比 trend** | `node scripts/tools/audit-coverage-matrix.mjs`(PURE-JUDGMENT / HOOK / DETERMINISTIC 三級)| PURE-JUDGMENT 佔比連 2 個月上升 → 列出。正本 `governance/planning/2026-07-07-governance-evolution-roadmap.md` |

### Phase 2 — Analysis(fire-driven auto-propose)

#### 2a. Hot rule → Meta-Pattern upgrade candidate

6 個月觸發 > 50 次 = 問題普遍 → 提議併進 `packages/design-system/ds-canonical/rules/meta-patterns.md` 裡管同一件事的那一條(寫出是哪一條、為什麼是同一件事;沒有就提新的一條)。

#### 2b. Dead rule → retire 候選

Hook 6 個月 0 次,或 skill 3 個月 0 次 → 退場候選(先全庫搜過確認沒有人指到)。**前提各看各的:判 hook → `audit:hook-quality` 報告的 `summary.observation.blind` 必須是 false(紀錄涵蓋滿 6 個月);判技能 → `skill-invokes.jsonl` 涵蓋滿 3 個月**;遙測預設關,全盲時零筆不是證據,不得提名(判法同 `/knowledge-prune` D2)。

#### 2c. Pending corrections → codify 候選

`user-corrections.jsonl` 的筆數超過 `session_start_governance_check.sh` Check 3 的門檻(只看那裡的 `-gt`,本檔不寫數字)→ 候選:跑 `/codify-corrections`。

#### 2d. 退場率連續偏低 → 換 `/knowledge-prune` 掃描策略候選

`/knowledge-prune` Phase 5 每次跑完在 `metric-snapshots.jsonl` 寫一列 `tag:"knowledge-prune"`(含 `retire_rate` 與 `instruction_lines`)。每個日曆季取最後一列,看最近三季:

```bash
SNAP="$(node scripts/lib/governance-runtime-evidence.mjs --repo-root . --telemetry --path metric-snapshots.jsonl)" || exit 2
[ ! -f "$SNAP" ] || jq -Rsc --arg today "$(date -u +%Y-%m-%d)" '
def qi: (.[0:4] | tonumber) * 4 + (((.[5:7] | tonumber) - 1) / 3 | floor);
def qname: "\(. / 4 | floor)Q\(. % 4 + 1)";
(split("\n") | map(select(test("\\S")) | ((fromjson? // null) | if type == "object" then . else {bad: true} end))) as $all
| ($all | map(select(.tag == "knowledge-prune" and (.retire_rate | type) == "number"
    and ((.ts | type) == "string") and (.ts | test("^[0-9]{4}-[0-9]{2}")))
  | . + {qi: (.ts | qi)}) | group_by(.qi) | map(max_by(.ts)) | .[-3:]) as $r
| {
  quarters: ($r | map({quarter: (.qi | qname), ts, retire_rate, instruction_lines})),
  untagged_retire_rows: ($all | map(select(.tag != "knowledge-prune" and (.retire_rate | type) == "number")) | length),
  unreadable_lines: ($all | map(select(.bad)) | length),
  verdict: (
    if ($r | length) < 3 then "資料不足:knowledge-prune 列不到三季"
    elif $r[2].qi < ($today | qi) - 1 then "資料不足:最近一筆 knowledge-prune 列早於上一季"
    elif $r[2].qi - $r[0].qi != 2 then "資料不足:三季不相連"
    elif ($r | any((.instruction_lines | type) != "number")) then "資料不足:有列沒有 instruction_lines(舊欄位名口徑不同,不比)"
    elif ($r | all(.retire_rate < 0.05)) and $r[2].instruction_lines > $r[0].instruction_lines then "提議換 /knowledge-prune 掃描策略"
    else "不提議" end)
}' "$SNAP"
```

照 `verdict` 寫報告:
- `提議換 /knowledge-prune 掃描策略`:三季相連、每季 `retire_rate` < 0.05、第三季的 `instruction_lines` 大於第一季 = 可能有隱性冗贅沒抓到 → 列進報告「掃描策略候選」,附三季數字。
- `不提議`:三季資料齊全,條件不成立。
- `資料不足:…`:照實寫「量不到」和缺什麼,**不得寫成「沒問題」,也不得當成觸發**(沒觀察到 ≠ 沒發生,M37)。`untagged_retire_rows` > 0 代表有帶 `retire_rate`、卻不是 `tag:"knowledge-prune"` 的列(舊格式)被排除;`unreadable_lines` > 0 代表有壞列。兩者都要寫進報告。
- 檔案不存在 → 寫「量不到」(`/knowledge-prune` 還沒寫過任何一列),不當成觸發。

#### 2e. 外部最佳實務 / context 成本 → 候選(BL-500;不靠遙測)

- **新版本與官方頁**:每一條問「它有沒有給我們哪一道 harness 更便宜的做法(例:hook 的 `if` 過濾與 `async`、skill 的 `disable-model-invocation`、新的成本觀測指令),或說我們哪一種做法不再需要」。有 → 候選一列:來源(版本號 / 網址)、我們現況(檔:行)、省什麼。
- **context 成本**:讀 `governance/merge-points/ledger.json` 每個合回點的 `contextCost`。
  - 比法(用指令從帳本算):每項取**這一版所有合回點的中位數**,對**上一版所有合回點的中位數**(上一版不到 5 個就往前補到 5 個或補完)。不拿單點對單點:相鄰合回點本來就會擺動超過 10%。取中位數前先整理:`coordinator.since` 是空的那幾筆從對話開頭累計,同一個 `coordinator.session` 只留最後一筆(每一筆都算,等於最長的那段對話說了算);跟 hook 有關的兩項再拿掉沒載入 hook 的合回點(`scripts/lib/defense-health.mjs` `hookLoadOf` = `absent`)。每一項把該項的篩選全部做完才數筆數(hook 延遲含下面的樣本 20 筆以上),兩側各要 5 筆以上;任一側不到 5 筆 = 量不到,不觸發,報告附上剩下幾筆與它們的中位數。
  - 候選:固定載入 token 漲超過 10%,或其餘四項(超過 30 萬的 context 佔比 / 子代理佔比 / hook 注入字元 ÷ 工具呼叫次數 / hook 延遲 p90)漲超過 25%。漲幅一律算相對值(40% → 47% = 漲 17.5%),不算百分點。附兩版數字。門檻是 AI 推導,回放在 BL-500 證據。
  - hook 延遲 p90 只取樣本 20 筆以上的合回點(少於 20 筆是有偏樣本,BL-498);筆數門檻照比法那一條。上一版沒記 = 量不到,不觸發、也不寫成沒漲。
  - 主資料夾落後 origin/main > 0 天 → 列出(session 的 hook 跑舊程式)。
- **新模型上線**(models overview / CHANGELOG 出現新模型):照 `/knowledge-prune` 的 `references/prune-dimensions-d5-d10.md`「新模型上線:同任務對照」排一次。
- 候選一律交 `/knowledge-prune` 判,**不自動刪**;源自 user 原話的規則要退場先問 user(保護到哪裡照 `/knowledge-prune` 的 `references/scope-and-proof.md`「使用者原話與已拍板的規則」)。

### Phase 3 — Health report(produce report to user)

給 user 的報告照 `propose-options`「中文人話」寫,每一節沒有就寫「無」:

```markdown
# Governance Health Report — {YYYY-MM-DD}
- 指標(本月 / 前月 / 趨勢):共用指令檔行數、hook 觸發總數、技能叫用總數、待處理糾正、外部訊號幾天前抓的
- 退場候選:{hook 或技能} — {N} 個月 0 次 — 理由
- 規則升級候選:{規則} — 6 個月 {N} 次 — 併進 M{N}
- 待落地的糾正:{題目} — {N} 筆 — 住處(AGENTS.md / meta-patterns / 哪一份 spec)
- 掃描策略候選(2d):近三季 retire_rate / instruction_lines ×3 → {verdict};排除的舊格式列 {untagged_retire_rows}、壞列 {unreadable_lines}
- 外部訊號:CHANGELOG 游標 {cursor} → 最新 {latest},新版本 {N} 個;官方頁抓到 {n}/{total}(被擋的網域:…)
- 外部最佳實務 / context 成本候選(2e):{來源} — 我們現況 {檔:行} — 省什麼;{讀數} 上一版 {a} → 這一版 {b}
```

### Phase 4 — Authority routing(no blanket checkpoint)

報告出來就接著做,不等 user 核准(源自 user 原話的規則除外:要退場先問 user)。誰拍板照 AGENTS.md「# 自主執行 canonical」;只有會改產品／UI／UX SSOT 的真取捨才問,題目備妥就先送(`propose-options`「給 user 的決策頁」):
- 退場候選(確認沒人用、沒人指到)、2d、2e → 接著跑 `/knowledge-prune` 判與執行
- 待落地的糾正 → 接著跑 `/codify-corrections`
- 規則升級 → 改 owner 規則
- 外部訊號過期 → 跑 `fetch.sh`

### Phase 5 — Self-improvement capture + snapshot

1. **自省**:報告尾寫新發現的模式、新的監控規則、修掉的矛盾或 user 糾正(沒有就寫「無」)。
2. **已讀游標**:讀完 `changelog-since-cursor.md` 後跑 `bash governance/benchmarks/fetch.sh --mark-read`(只改追蹤檔 `governance/benchmarks/changelog-cursor.txt` 那一行),隨本次變更 commit;沒讀完不移。
3. **執行紀錄(月度觸發的另一半)**:跑 `node scripts/lib/defense-health.mjs --record-run=governance-health`,寫 `<git dir>/governance-runtime/evidence/skill-runs/governance-health.json`。沒記 = 下一輪 release:status 仍列到期。

**讀 `metric-snapshots.jsonl` 先用 `tag` 篩**(三個寫入者欄位不同;`$GOVERNANCE_STATE_DIR` 與 `$GOVERNANCE_TELEMETRY_DIR` 底下是同一份檔):

| `tag` | 誰寫 | 欄位 |
|---|---|---|
| `auto-daily` | `stop_passive_logging.sh` R3(遙測有開才寫;距檔案最後一列不到 24 小時不寫,不看那列是誰寫的)| schema v4:`instruction_lines`、`memory_entries`、`hooks_total`、`skills_total`、`corrections_pending` |
| `knowledge-prune` | `/knowledge-prune` Phase 5 | `retire_rate`、`instruction_lines`;2d 讀 |
| `codify-corrections-run` | `/codify-corrections` Phase 4 | `processed` / `p0` / `p1` / `p2`;本 skill 不讀 |
