---
name: governance-health
description: Monthly provider-neutral governance health scan(月度觸發 = `npm run release:status`「防線健康」:本機上次執行紀錄超過 30 天或沒有紀錄就列 🔔 到期,讀不到列量不到;判定在 `scripts/lib/defense-health.mjs` 的 dueAiSkills,跑完照 Phase 5 記一筆). Reads opt-in Git-owned telemetry through the canonical runtime resolver, detects dead hooks/hot files/Meta-Pattern candidates/stale memories/pending corrections, and proposes retire or rule upgrades without mutating policy. Complement to /knowledge-prune.
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/governance-health/SKILL.md; provider: claude; do not edit this adapter view. -->

<!-- provider-binding: profile=repository-legacy-surfaces-v1; provider=claude; strategy=generated-binding-header; assumptionCount=4; assumptionFingerprint=sha256:5080240df9ea2d810cef2a5c9acd4d05ade8d91d9684d1dccbb9e96e2563c068; evidence=packages/governance/canonical/providers.json#claude -->

## Provider binding contract

This canonical workflow contains a committed inventory of legacy assumptions. Resolve them exactly as follows; an unavailable resolution or inventory drift is `ADAPTER-BLOCKED`:

- `provider-identity`: Treat historical provider names as provenance labels, never as the current runtime identity.
- `provider-surface-path`: Resolve legacy repository paths through generated views while treating ds-canonical as the semantic owner.
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「AI 執行(`ai-mechanical`),**觸發必須是機械條件**:門檻 / 計數 / 事件 → session_start / UserPromptSubmit 注入、Stop 擋,或 release:status 提出;禁止靠 AI 記得」 sha:a2e73f262aad -->
<!-- @implements-reviewed 2026-12-15: 這段只改了「門檻出處」那一條的寫法(新增「行號可省」:待辦正本這類會長的檔必須省行號、錨點是檔加逐字那一句),其他段落與本處引文那一句字沒變、意思沒變,判定不用改 -->
<!-- @implements-reviewed 2026-12-07: 這段這版加了「凍結名單不是終點」一條(凍結名單要寫到期日與讀者,PR 由 gate-reachability-invariant 判、防線健康逐份印長度與到期日並在過期時停在合併前);新的那條不靠這支技能執行,本技能宣告的觸發那一層沒變,判定不用改 -->
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「零捕獲的退場候選(交 /knowledge-prune)」 sha:a2e73f262aad -->
<!-- @implements-reviewed 2026-12-15: 這段只改了「門檻出處」那一條的寫法(新增「行號可省」:待辦正本這類會長的檔必須省行號、錨點是檔加逐字那一句),其他段落與本處引文那一句字沒變、意思沒變,判定不用改 -->

# Governance Health — 持續 metric 監控 + auto-propose

**目的**:從 aspirational「會有大腦」升級到 **operational 自我優化**。/knowledge-prune 是深度重構(session_start 180 天 / 各檔門檻觸發);本 skill 是**月度 metric scan + 自動提議 rule 升級 / retire 候選**。

## When to run

- 月度 check(預設 cadence)—— 不靠記得:`npm run release:status` / release:auto 每輪印的「防線健康」段,本機上次執行紀錄 > 30 天(或從沒記過)就列 `🔔 /governance-health:到期`(判定 `scripts/lib/defense-health.mjs` 的 `dueAiSkills`;觸發層級 T5,`rule-placement.md`「觸發層級」)
- repository instruction 行數突增(> 100 行/month)→ trigger
- Git-owned `hook-fires.jsonl` > 5MB → trigger
- `/design-system-audit` Phase 4.5(Governance sprawl check)報告 sprawl 時(該 phase 只 chain `/knowledge-prune`,本 skill 由執行者接著跑)
- user 說「governance 健康嗎」/「有沒有 rule 該 retire」/「哪條 rule 該升級」

## Non-goals

- 本次 health scan 保持 read-only；confirmed engineering remediation 交給 canonical owner skill 自動執行，不因 canonical substantive 而等 user sign-off
- 不做深度 prune(那是 `/knowledge-prune`)
- 不 retire 有 active consumer 的規則(只列候選,不執行)
- 不刪 memory 檔(只提議)
- 不動元件 / spec
- 不處理 git log / commits

---

## 5-Phase Workflow

### Phase 0 — Log freshness check

```bash
for NAME in hook-fires.jsonl hook-fires-per-hook.jsonl skill-invokes.jsonl user-corrections.jsonl metric-snapshots.jsonl; do
  SAFE_FILE="$(node scripts/lib/governance-runtime-evidence.mjs --repo-root . --telemetry --path "$NAME")" || exit 2
  [ ! -e "$SAFE_FILE" ] || ls -la "$SAFE_FILE"
done
GOVERNANCE_TELEMETRY_DIR="$(dirname "$(node scripts/lib/governance-runtime-evidence.mjs --repo-root . --telemetry --path hook-fires.jsonl)")"
```

resolver 只允許真實 Git directory 下的 `governance-runtime/`，並逐檔拒絕 escape/symlink/hardlink；禁止自行改讀 `.claude`、`.codex` 或 workspace runtime(唯一例外是 `infra/governance/runtime/benchmarks/`:Phase 1「Benchmark freshness」與「外部最佳實務」只讀其中的 `last-fetch.txt`、`changelog-since-cursor.md` 與 `official-docs/`,那是 `governance/benchmarks/fetch.sh` 寫的外部訊號快取、不是遙測;它的保留規則在 `packages/design-system/ds-canonical/references/runtime-evidence-retention.md`「Workspace runtime」)。若任一 log > 1MB → 提議由 canonical telemetry writer 實作受測 rotation，不能自行搬檔。無 log → Phase 0 回報「instrumentation 未 opt-in 或尚未積累 1-2 個月 baseline」,跳過靠遙測的列(Phase 1 前四列、2a / 2b / 2c / 2d),其餘照跑(外部最佳實務、context 成本、infra-ref、判準化佔比不靠遙測;BL-500)。

### Phase 1 — Metric harvest(parallel)

| Metric | Source | 判斷 |
|--------|--------|------|
| **Hook fire count**(per hook,6 月窗)| `hook-fires-per-hook.jsonl`(+ `.jsonl.YYYYMM` rotation 檔)或 `npm run audit:hook-quality`(產 hook-quality-report.json 含 fire_count_6mo/dead 分類);**`hook-fires.jsonl` 記的是 governance-file 編輯軌跡(hot files 分析用),無 hook 名欄** | 0 fire = retire 候選;>50 fire = hot rule |
| **Skill invoke count**(per skill,3 月窗)| `skill-invokes.jsonl`(若存在)| 0 = dead;< 3 = under-used |
| **User correction signals**(per session)| `user-corrections.jsonl` count + sample | 超過門檻 = 需 codify(門檻見下方「2c」:唯一 SSOT 是 `session_start_governance_check.sh` Check 3)|
| **File size trend**(weekly snapshot)| `$GOVERNANCE_TELEMETRY_DIR/metric-snapshots.jsonl`(若存在)裡 `tag:"auto-daily"` 列的 `instruction_lines` | repository instruction 增速 > 5 line/week = sprawl alert |
| **Benchmark freshness**(external)| `infra/governance/runtime/benchmarks/last-fetch.txt` | > 30 天 = 過期 → 先跑 `bash governance/benchmarks/fetch.sh` 再讀下一列 |
| **外部最佳實務**(external,BL-500)| `fetch.sh` 印的「新版本 N 個」與 `infra/governance/runtime/benchmarks/changelog-since-cursor.md`(工具 CHANGELOG 在已讀游標 `governance/benchmarks/changelog-cursor.txt` 之後的版本)、`official-docs/*.html`(官方文件頁,清單住 `fetch.sh`) | 逐條讀 → 2e;`fetch.sh` 抓不到的頁(被擋的網域照實寫)改用代理自己的網頁讀取工具讀同一批網址,讀到的寫進報告;仍讀不到才寫量不到(不當成沒有新東西) |
| **context 成本**(內部,BL-500)| `npm run release:status`「防線健康」的 context 成本兩行(固定載入 token、超過 30 萬的 context 佔比、子代理佔比、hook 注入字元、hook 延遲 p90;寫入者 `scripts/tools/agent-token-readback.mjs --record`、讀者 `scripts/lib/defense-health.mjs` contextCostTrend)、「hook 入口出錯 / 降級」一行、「主資料夾落後 origin/main」一行 | 量不到照實寫 → 2e |
| **Infra-ref integrity**(2026-05-30 加,根因防線)| `node scripts/gates/static/check-dangling-infra-ref.mjs` + `node scripts/gates/static/check-skill-deadref.mjs`(fail-open report)| bucket-B > 0(死 hook ref)OR removed-section/line-number ref > 0 OR product spec cite generated provider instruction adapter = infra-self drift → 提議 repoint。錨例:2026-05-30 抓 40 處死 hook ref + env-smoke set-e bug；2026-08-02 抓 33 specs / 41 refs authority drift |
| **判準化佔比 trend**(2026-07-07 加,治理進化方向 1 KPI)| `node scripts/tools/audit-coverage-matrix.mjs`(PURE-JUDGMENT / HOOK / DETERMINISTIC 三級計數)| PURE-JUDGMENT 佔比應逐月持平或降;連 2 月上升 = deep-audit C.0b 判準化 harvest 沒在跑 → flag。SSOT → `governance/planning/2026-07-07-governance-evolution-roadmap.md` |

### Phase 2 — Analysis(fire-driven auto-propose)

五類 auto-propose(2a–2d 靠遙測 / prune 列,2e 不靠):

#### 2a. Hot rule → Meta-Pattern upgrade candidate

規則 fire > 50 次 / 6 月 = 該 rule 反覆觸發 = 問題普遍 = 值得上升 Meta-Pattern layer 收斂(對齊 mindset #6「大原則吸收瑣碎」)。

Output: 「`check_item_list_gap.sh` 6 月 fired 78 次 → 提議擴充到 `packages/design-system/ds-canonical/rules/meta-patterns.md` M18?」

#### 2b. Dead rule → retire 候選

Hook 0 fire / 6 月 OR skill 0 invoke / 3 月 = 無 consumer = retire 候選。**前提:`audit:hook-quality` 報告的 `summary.observation.blind` 必須是 false,且 skill log 涵蓋 3 個月**;遙測預設關,全盲時零筆不是證據,不得提名(判法同 `/knowledge-prune` D2)。

Output: 「`check_sideoffset_canonical.sh`(retired;已移入 hooks/retired/,此為 dead-rule 偵測示例)6 月 0 fire → retire 候選(先 grep 全 repo 確認無 reference 才執行)」

#### 2c. Pending corrections → codify 候選

`user-corrections.jsonl` 未 codify 數超過門檻 = user 反覆糾正類似錯誤,該升級到 canonical。
**門檻不在本檔硬寫**(同檔 Phase 2 表格曾寫 20、此處曾寫 10,兩個都會漂):唯一 SSOT 是
`session_start_governance_check.sh` Check 3 的 `-gt` 判斷(現行只有 hard 40 一條)。

Output: 「過去 4 週 user 糾正 15 條,sample: ..., 提議:升級 M19「XX pattern」或擴充 `# Meta-Pattern 預警`」

#### 2d. 退場率連續偏低 → 換 `/knowledge-prune` 掃描策略候選

`/knowledge-prune` Phase 5 每次跑完在同一份 `metric-snapshots.jsonl` 寫一列 `tag:"knowledge-prune"`(含 `retire_rate`,行數欄位用 v3 的 `instruction_lines`)。每個日曆季取最後一列,看最近三季:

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
- 檔案不存在 → 同 Phase 0「instrumentation 未 opt-in」。

#### 2e. 外部最佳實務 / context 成本 → 候選(BL-500;不靠遙測)

- **新版本與官方頁**:每一條問「它有沒有給我們哪一道 harness 更便宜的做法(例:hook 的 `if` 過濾與 `async`、skill 的 `disable-model-invocation`、新的成本觀測指令),或說我們哪一種做法不再需要」。有 → 候選一列:來源(版本號 / 網址)、我們現況(檔:行)、省什麼。
- **context 成本**:讀合回點帳本 `governance/merge-points/ledger.json` 每個合回點的 `contextCost`(release:status 只印這一版最後一個對上一版最後一個)。每項讀數取**這一版所有合回點的中位數**,對**上一版所有合回點的中位數**(上一版不到 5 個合回點就往前一版補,補到 5 個或補完)。固定載入 token 漲超過 10%、其餘四項(超過 30 萬的 context 佔比 / 子代理佔比 / hook 注入字元 ÷ 工具呼叫次數 / hook 延遲 p90)漲超過 25% → 候選;hook 延遲 p90 只取樣本 20 筆以上的合回點(少於 20 筆是有偏樣本,無偏重播見 BL-498),一筆都沒有 = 量不到。不比單點:一版之內相鄰合回點就擺動超過 10%(0.1.0-beta.168 的 47 對相鄰合回點裡,超過 30 萬佔比 10 對、子代理佔比 21 對、hook 注入字元 ÷ 呼叫 17 對),單點對單點量到的是窗口大小;中位數照樣抓得到真跳動(0.1.0-beta.167 子代理佔比 52.7% → 71.6%,第一個合回點 89.1% 就判得出)。附兩版數字;主資料夾落後 origin/main > 0 天 → 列出(session 的 hook 跑舊程式)。門檻是 AI 推導:初值 10% 出自 `governance/planning/2026-12-13-bl488-repo-and-harness-slimming-research.md` 第 5 節第 3 點,2026-12-19 依 0.1.0-beta.165–168 共 53 筆合回點讀數回放重定(/knowledge-prune D4-01;回放表在 BL-500 證據);上一版沒記 = 量不到,不觸發、也不寫成沒漲。
- **新模型上線**(models overview / CHANGELOG 出現新模型):照 `/knowledge-prune` 的 `references/prune-dimensions-d5-d10.md`「新模型上線:同任務對照」排一次。
- 候選一律交 `/knowledge-prune` 判,**不自動刪**;源自 user 原話的規則 → 問 user(rule-placement 退場程序)。

### Phase 3 — Health report(produce report to user)

```markdown
# Governance Health Report — {YYYY-MM-DD}

## Metrics
| | 本月 | 前月 | Trend |
|--|------|------|-------|
| repository instruction 行數 | N | M | ↑/↓/→ |
| Hook fire total | N | M | ↑/↓/→ |
| Skill invoke total | N | M | ↑/↓/→ |
| Pending corrections | N | — | — |
| Benchmark freshness | X days | — | — |

## Retire 候選(auto-propose → engineering remediation queue)
- {hook/skill name} — 0 fire / N mo — rationale
- ...

## Meta-Pattern upgrade 候選(auto-propose)
- {rule name} — {fire count}/6mo — propose: 升級 M{N} 「...」
- ...

## Codify 候選(pending corrections)
- {topic} — {count} user corrections — propose: 擴充 AGENTS.md / `packages/design-system/ds-canonical/rules/meta-patterns.md` {section}
- ...

## 掃描策略候選(§2d)
- 近三季:{quarter} retire_rate {r} / instruction_lines {n} ×3 → {verdict}
- 排除的舊格式列 {untagged_retire_rows} / 壞列 {unreadable_lines}

## 外部 benchmark
- Last fetch: {date} ({days} days ago)
- 若過期 → 提議 run `bash governance/benchmarks/fetch.sh`
- CHANGELOG:游標 {cursor} → 最新 {latest},新版本 {N} 個;官方頁抓到 {n}/{total}(被擋的網域:{…})

## 外部最佳實務 / context 成本候選(§2e,交 /knowledge-prune)
- {來源版本號或網址} — 我們現況 {檔:行} — 省什麼
- context 成本:{讀數} 上一版 {a} → 這一版 {b}({±x%})/ 主資料夾落後 {d} 天
```

### Phase 4 — Authority routing(no blanket checkpoint)

report 是 receipt，不是 approval milestone；完成後直接 routing:
- P0 retire(confirmed dead + 無 reference):AUTO chain `/knowledge-prune`
- P1 Meta-Pattern upgrade / codify / 掃描策略候選(§2d):若純工程治理，AUTO chain canonical remediation；task／deliverable 明確要求時才加 maximum-assurance independent review。只有會改產品／UI／UX SSOT 的真取捨才 batch 到 human-only boundary
- P2 外部 benchmark 過期:AUTO run fetcher
- §2e 候選:AUTO chain `/knowledge-prune` 判(不自動刪)

### Phase 5 — Self-improvement capture + snapshot

報告尾加:

```markdown
## Self-improvement capture
- 新發現 governance pattern: {...} OR "無"
- 新確立 monitoring rule: {...} OR "無"
- 修完的矛盾 / user 糾正: {list}
```

**已讀游標**:讀完 `changelog-since-cursor.md` 後跑 `bash governance/benchmarks/fetch.sh --mark-read`(只改追蹤檔 `governance/benchmarks/changelog-cursor.txt` 那一行),隨本次變更 commit;沒讀完不移。

**執行紀錄(月度觸發的另一半)**:報告產出後跑 `node scripts/lib/defense-health.mjs --record-run=governance-health`,寫 `<git dir>/governance-runtime/evidence/skill-runs/governance-health.json`(只有 `skill` 與 `at`;經 `scripts/lib/governance-runtime-evidence.mjs` 的安全解析)。沒記 = 下一輪 release:status 仍列到期。這是本次執行的收據,不是 telemetry、不改任何 policy。

本 skill 保持 read-only，不直接 append telemetry。`$GOVERNANCE_TELEMETRY_DIR/metric-snapshots.jsonl` 有三個寫入者(另外兩個 skill 寫的 `$GOVERNANCE_STATE_DIR/metric-snapshots.jsonl` 是同一份檔:`scripts/lib/governance-runtime-evidence.mjs` 的 `resolveProviderTelemetryStateRoot` 與 hook 的 `governance_runtime_state_dir` 都解析到 `GOVERNANCE_STATE_DIR`,沒設就是 `<real-git-dir>/governance-runtime/`),各寫各的 `tag`、欄位不一樣。本 skill 讀欄位的兩處(Phase 1、§2d)一律先用 `tag` 篩選;不分 `tag` 的讀取只有一處,是下面 R3 的 24 小時去重:
- canonical `stop_passive_logging.sh` R3:trusted adapter 已明示 `GOVERNANCE_TELEMETRY_OPT_IN=1` 時寫 `tag:"auto-daily"` 列,欄位是 schema v3(距檔案最後一列不到 24 小時就不寫;它只讀最後一列的 `ts`,不看那列是哪個寫入者寫的):
```json
{"ts":"<UTC ISO 8601>","schema_version":"v3","tag":"auto-daily","instruction_lines":N,"memory_entries":N,"hooks_total":N,"skills_total":N,"untested_hooks":N,"last_prune_days_ago":N,"corrections_pending":N}
```
- `/knowledge-prune` Phase 5:寫 `tag:"knowledge-prune"` 列(含 `retire_rate`,行數欄位用 v3 的 `instruction_lines`),由 §2d 讀。
- `/codify-corrections` Phase 4:寫 `tag:"codify-corrections-run"` 列(`processed`/`p0`/`p1`/`p2`,沒有行數欄位),Phase 1 與 §2d 都不讀。

下次 Phase 1 對比 trend。

---

## 與 `/knowledge-prune` 分工

| Skill | Cadence | Focus | Scope |
|-------|---------|-------|-------|
| `/governance-health` | 月度(`release:status` 防線健康 30 天到期提醒)| **Metric-driven 自動提議**(retire / upgrade / codify) | canonical governance files + Git-owned opt-in telemetry |
| `/knowledge-prune` | session_start 180 天 / 各檔門檻;deep audit 收尾自動串 | **深度結構重構**(duplicate / dead / contradiction / over-concrete abstraction) | 同上 |

**Chain 關係**:`/knowledge-prune` 沒有 `--deep` 旗標,也不 auto-chain 本 skill;本 skill「2d」讀 `/knowledge-prune` 寫進 `metric-snapshots.jsonl` 的退場率列(該 SKILL「讀取端」);health 不自動 chain prune。

## References

- `<real-git-dir>/governance-runtime/` — metric source；只能透過 canonical resolver 解析
- `governance/benchmarks/` — provider-neutral fetch policy(來源清單在 `fetch.sh`、CHANGELOG 已讀游標 `changelog-cursor.txt`);`infra/governance/runtime/benchmarks/` — disposable external signal cache
- AGENTS.md `# 治理 canonical` — provider-neutral governance rules (本 skill 執行)
