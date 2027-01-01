---
name: knowledge-prune
description: Prune governance sprawl across provider-neutral instructions / specs / skills / hooks / memory / settings. Finds duplicate rules (Rule-of-3), dead hooks from the Git-owned provider telemetry state, stale memories, over-concrete bug case studies that should abstract to meta, and contradictions across homes. Enforces per-file budgets and quantifies quarterly retire rate without forcing deletion. Invoke when session_start says the last prune is > 180 days old or governance exceeds its documented budgets(both are session_start checks), when release:status lists zero-catch retirement candidates, or before the last push of a release whose rules, specs, examples or checks changed on user decisions(that part only). Auto-chained by /design-system-audit --deep Phase 4.5.
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md; provider: claude; do not edit this adapter view. -->

<!-- provider-binding: profile=repository-legacy-surfaces-v1; provider=claude; strategy=generated-binding-header; assumptionCount=20; assumptionFingerprint=sha256:696fd4f171cf786a4e7649120d96b758d9ec2cb940274ebd7c7024c193deac07; evidence=packages/governance/canonical/providers.json#claude -->

## Provider binding contract

This canonical workflow contains a committed inventory of legacy assumptions. Resolve them exactly as follows; an unavailable resolution or inventory drift is `ADAPTER-BLOCKED`:

- `provider-identity`: Treat historical provider names as provenance labels, never as the current runtime identity.
- `provider-surface-path`: Resolve legacy repository paths through generated views while treating ds-canonical as the semantic owner.
<!-- @implements AGENTS.md#治理 canonical 「**Anti-bloat** 三層(L1 檔案大小閘 / L2 fire log / L3 `/knowledge-prune`)」 -->
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M14 「**Governance auto-trigger**:`session_start_governance_check.sh` 檢查 hook / memory / AGENTS.md / 上次 prune 達標 → 自動 inject /knowledge-prune directive」 -->
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「零捕獲的退場候選(交 /knowledge-prune)」 -->

# Knowledge Prune — 治理反膨脹 skill

**目的**:讓下一個人或另一個 AI 讀最少的字就找到唯一正確的規則,遇到沒寫過的情境也推得出同一個答案。照 `design-system-audit/references/rule-placement.md` 的 Level 1–9 與 provider registry 枚舉規則的住處,找出重複、矛盾、過期、太長的,逐項處置;`.claude/**` / `.agents/**` 是產生的檢視,不參與判斷。

**🔒 核心前提(每次必遵,不需 user 提醒 — mindset #6「tell me once」)**:prune 唯一目的是**移除噪音以銳化 signal、提升遵循正確率**,**絕不以犧牲品質換行數 / 條目下降**。每次跑同時必滿足:(a) 品質不可因 prune 打折;(b) 以**提升品質**(清晰度↑ / drift 風險↓ / recall 精度↑)為目標。故:① 只 retire 真冗餘 / stale / 已被上游完整吸收的條目(這類本身是噪音,清掉反提升正確率);② consolidate 重複(同概念多 home → 選 SSOT + pointer);③ **每條真實 invariant / 機械防線必完整保留 — retire 前必 grep 確認保護已被別處覆蓋,否則不動**;④ distinct 條目強合成大條目會降 recall 精度 = 反 pattern,不做;⑤ **使用者原話不刪、不改寫**,搬家時跟著走;⑥ 不得靠放寬檢查、調高上限或更新基準來變少;⑦ 會改到 user 已核准的畫面或行為就從本輪拆出去,記明是規格誤記、實作缺陷還是未決的取捨【AI 推導 2026-12-23】。②③⑤⑥ 的做法住 references/scope-and-proof.md。**retire rate 是結果指標非目標**:湊 % 傷品質 = 違本前提;寧可 retire rate < 5% + report 明寫「成熟無冗餘」rationale,也不強刪真保護。本前提 override 下方所有 Phase 的數值 target。

**對齊 `AGENTS.md` `# 治理 canonical`**:本 skill 是 L3(Periodic deep);L1 是寫入前 hook,L2 是觸發紀錄(預設關,見 D2「遙測前提」)。

**分權(本檔只寫這一次,以下各 Phase / Gate 都照這句)**:照 `AGENTS.md`「# 自主執行 canonical」—— canonical substantive 本身不是 human gate;只有 resolution 會改變產品／UI／UX SSOT、且 evidence 收斂後仍有真實取捨才 **STOP**(= P2H),其餘(L3 的 retire／consolidate、治理 ownership、hook/skill lifecycle、架構與表達／duplicate／pointer)依 evidence 與最高可用工程能力 **AUTO**、不得用 user sign-off 代替工程判斷(源自 user 原話的規則要退場除外:先問 user);independent review 只在 task／deliverable 明確要求時才加,明確 waiver 必記錄且不得冒充已做。

## When to run

範圍照觸發的原因決定,不是每次十維全跑。局部輪怎麼收尾、沒有原生 hook 或讀不到 GitHub 時怎麼做:references/scope-and-proof.md。

- **全盤(D1–D10,寫 Phase 5 報告)**:使用者要求全盤、`/design-system-audit --deep` Phase 4.5 收尾、上次 prune 超過 180 天(`session_start_governance_check.sh` Check 2 出 BLOCKER)。
- **超標的那一類檔(D1–D4;memory 再加 D8)**:Bootstrap instructions(`AGENTS.md` + provider import shell)超過 `session_start_governance_check.sh` Check 1 的上限、hook 數比上次多(Check 7)、memory 條數到上限減 2 而且比上次多(上次沒記下條數時當成變多;Check 8)、memory 索引條數超過 `governance/memory/contract.json` 的 `maxIndexEntries`(`scripts/tools/validate-memory-contract.mjs`,CI 會紅)、單檔超過 `check_file_size_budget.sh` 的上限表(寫入當下判:超過預算只警告;寫完超過過渡上限而且這次變長才擋)。
- **只判列出來的那幾支(D1「檢查版」與 D6)**:`npm run release:status`「防線健康」(DS repo 專用,使用端不裝這支技能)有下面任一種時:
  - 列出零捕獲退場候選時:CI 步驟在最近 3 個 PR 的 CI 裡一次都沒擋過、而且在失敗或被取代的 run 裡至少跑完 3 次。跑完不到 3 次的是「量不到」、不列候選(沒觀察到 ≠ 沒擋過)。3 個 PR 與 3 次是 AI 推導的初值(BL-482);`scripts/lib/defense-health.mjs` 這兩個常數的 `@value-source` 是本句,數字只住這裡。
  - 列出檢查重疊候選時(鍵 `defense-health/overlap/<步驟>`):兩道檢查在驗同一件事。
  - 檢查的總量比上一個發布點多時(鍵 `defense-health/check-total/<對象>/<現在的數>`):scripts 下 `.mjs` 支數、`ci.yml` 頂層 job 數、規則檔的段數,多 1 個就列;判新加的有沒有既有的可併或該退場。
  - 列出 CI 貴又零捕獲的 job 時(鍵 `defense-health/ci-cost`):機器分鐘在所有 job 的中位數以上、而且零捕獲;依牆鐘影響排序(BL-526)。
  - 列出這個 PR 的 CI 比 main 慢時(鍵 `defense-health/ci-cost-pr`;這個 PR 最慢的一輪到 main 的 1.5 倍就列,AI 推導,依據寫在 `scripts/lib/defense-health.mjs` 的 `CI_COST_PR_RATIO`):只判那一行列出來的 job,先加速(拆格、去掉空等、草稿輪少跑),再判合併或退場。
  - 判完每一支記一列:`node scripts/lib/defense-health.mjs --record-verdict=<zero-catch|overlap|ci-cost> --key=<鍵> --verdict=<keep|merge|retire|move|remind> --reason=<理由> --prs=<窗的 PR 數> --runs=<窗的 run 數>`(寫進 `governance/defense-verdicts/verdicts.json`,commit 與指令指紋由程式算;BL-490 (1));判 keep 而指令沒變的,下次不再列。
- **D1、D4,只回報不處置**:`/design-system-audit` 沒帶 `--deep` 時 Phase 4.5 串來的。
- **只跑對到的那一維**:這次動了 Meta-Pattern → D3;hook 六個月 0 fire → D2(先過「遙測前提」);這次新增稽核項、或 `audit-prompts.md` 沒涵蓋全部維度 → D1;待處理的糾正超過 10 筆 → 先跑 `/codify-corrections`(這是 prune 進行中的門檻;平常開場的門檻見 `codify-corrections` SKILL「When to run」)【觸發條件原本就有,對到哪一維是 AI 推導 2026-12-23】。
  - **這一版有 user 拍板而改過的規格、規則、範例或檢查** → 推最後一輪前跑 D1、D4,只看那些改動(清單 = 待辦正本裡這一版做完、有 user 原話的項,加 `ds-changes.json` 這一版的條目)。每一處問四件:舊說法有沒有留在別處(規格、範例、註解、檢查訊息、對照表、登記簿;用那件事的詞搜,例:「關閉」「載入失敗」,不用整句舊話搜,別處常換了說法);同一條規則有沒有寫兩份;答不答得出 references/scope-and-proof.md「合併後的規則要答得出四件事」;新加的檢查或範例有沒有既有的可以併。會動到程式行為或範例長相的只列出來,不在這一輪改。做完在收尾 commit 加一行 `Prune-Release: <版號>`:沒有這一行,或之後又有帶原話的項做完,防線健康就列 `defense-health/skill-due/knowledge-prune/release-<版號>`,合併前停。【user 2026-12-24 問「所有要我決策包括此次發版前的所有要我決策的部分且又有異動的部分看是否一律也要再針對該部分做 prune knowledge?看你建議」;要做、時間點與這四件是 AI 推導】
- **只做「整理 goals」**:防線健康列出 `defense-health/skill-due/knowledge-prune/goals-<句數>`(`governance/backlog/goal-coverage.json` 現行目標句超過 `goalLimit`),照 references/prune-dimensions-d5-d10.md「整理 goals」。

## Non-goals

- 不動產品 code(`.tsx` / `.css` / `.ts`)— 只動 governance 文件、hook 與檢查腳本
- 不 retire 被 hook / skill 仍引用的 rule(先改 consumer,再 retire)
- 不刪歷史 commit / git log
- 不 rewrite spec.md 內容(只刪 duplicate / 提議合併,實質改寫走 `/design-system-audit`)

## Workflow

### Phase 0 — Baseline scan(AUTO)

先跑 `node scripts/gates/static/validate-knowledge-prune-run.mjs --inventory <起點 commit>`(純讀 git,任何 AI、有沒有 GitHub 都是同一份):每次固定載入(DS 端與產品端)、改一個元件要讀多少、常讀與最大的塊、同一句寫在兩處以上、斷掉的段名指標、沒有別的檔提到的檔。其餘的量:

```
Home              Size           Over-budget?
─────────────────────────────────────────────
Bootstrap         N lines        總行數上限 = session_start Check 1;單檔 = 上限表
MEMORY.md         N entries      `validate-memory-contract.mjs --index-budget` 同時印條數與上限
rules / spec / SKILL / memory    各檔的量與上限:hooks/lib/_size_budget.sh(rules 算字數,其餘算行數)
hooks             N scripts      數法 = hooks/lib/_hook_count.sh
檢查總量          job / .mjs / hook   防線健康的 check-total 與 Check 7 同一數法
機器時間          分鐘 / 牆鐘    一輪 PR CI,讀防線健康「CI 各檢查的成本」;讀不到 = 量不到
機器讀的帳本      前 10 大 bytes 待辦正本另列已結 / 未結與每次任務實際會讀進多少
<absolute-git-dir>/governance-runtime/evidence/ parse existing evidence(feed Phase 3)
```

**Output**:`phase0-baseline.md`(session-local,不 commit)

### Phase 0.5 — 讀 external signal(AUTO)

讀 Git-owned provider-neutral evidence `<absolute-git-dir>/governance-runtime/evidence/` + provider telemetry `${GOVERNANCE_STATE_DIR}` + benchmark 產物 `infra/governance/runtime/benchmarks/`(由 `governance/benchmarks/fetch.sh` 手動抓;policy 見同目錄 README):

- `hook-fires.jsonl` — governance-file edits(tool/path per event);用於 hot governance files 分析
- `hook-fires-per-hook.jsonl` — per-hook fire count(2026-04-25 起);via canonical shared helper `packages/design-system/ds-canonical/hooks/_log-fire.sh`;啟用 D2 dead-hook detection
- `skill-invokes.jsonl`(若存在)— 過去 3 月每 skill invoke 次數
- `user-corrections.jsonl`(若存在)— pending codification 清單
- `infra/governance/runtime/benchmarks/changelog-since-cursor.md`(CHANGELOG 已讀游標之後的版本;全文 `claude-code-features.md`)與 `official-docs/*.html` — 新 CC feature 採用提議(`/governance-health` §2e 交來的候選同此判)
- `infra/governance/runtime/benchmarks/external-ds-snapshots/*.html` — Polaris / Material / Atlassian 近期更動

**Output**:外部 signal 摘要(送 Phase 3 judging)

### Phase 1 — 10 維 scan(D1–D10)

候選由 Phase 0 的 `--inventory` 與各維指名的指令列,AI 只判候選;各維共用那一份,不各自重讀。**先判「常讀的大塊」與「叫到才讀的大塊」**,逐段問「少了這一段,做這類任務的人會做錯什麼」,答不出就是候選;再判其餘【AI 推導 2026-12-23】。只有彼此獨立、又各要讀大量檔案的維度才分 sub-agent,其餘依序做(D5–D10 細節在 references/prune-dimensions-d5-d10.md);全盤輪**每一維都要回報「有候選 / 無候選 / 儀器全盲」三選一**,不得因本節只展開 D1–D4 就略過 D5–D10:

#### D1 — Duplicate across homes(Rule-of-3)
<!-- @implements AGENTS.md#治理 canonical 「(2) **Rule-of-3**:同概念 ≥ 3 處 → 選 SSOT 其他 pointer」 -->

Scan:同概念(同 keyword / 同 canonical)出現在 ≥ 3 個不同 home 寫完整 rule?一字不差的由 `--inventory` 列;換句話說的照概念找。

**檢查版(同一件事由兩道檢查守 = 檢查的 Rule-of-3)**:規則文字以外,CI 檢查也會重複。讀 `npm run release:status`「防線健康」的檢查重疊候選(判法 `scripts/lib/defense-overlap.mjs`):與零捕獲同一窗的 PR CI(含被取代的 run)與排程裡,A 新抓到東西時 B 也新抓到,**一起新紅至少 2 次、A 從沒單獨紅過**(B 有跑完而且綠的那幾次 = A 單獨紅)→ A 是被 B 涵蓋的候選。候選不是判決:先看同一行的突變確認(A 的突變組套上後 B 全紅才算涵蓋;沒有突變組 = 量不到,不判重疊),再逐項判合併、退場或留著(寫理由);判退場照下面「Retire rules(執行規則)」,不自動刪。

**Output**:duplicate cluster 清單 + 建議 SSOT home。

#### D2 — Dead & stale(fire / edit recency)
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「零捕獲的退場候選(交 /knowledge-prune)」 -->
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「看不到 → 不得指控被測物,但也**不准默默放行**,可用樣本不足時要以**儀器失效**的名義紅」 -->

- **遙測前提**(本技能其他地方都只指到這裡):要 `GOVERNANCE_TELEMETRY_OPT_IN=1` 讓 hook 開始記錄,累積滿一個分類窗(6 個月)之後再跑;預設是關的,技能那份還收不到 user 打 `/name` 的呼叫。沒開、沒涵蓋整個窗、或報告的 `summary.observation.blind` 是 `true` 時,零筆不是證據:記「儀器全盲」、不提名,只准用 references/prune-dimensions-d5-d10.md「遙測全盲時的靜態退場判準」。判準與兩面對照組:`scripts/lib/hook-fire-observability.mjs` + `scripts/tests/tools/test-audit-hook-quality.mjs`。錨:2026-09-24 這一維把全部 60 支 hook 標成 `dead`,而同一天 Stop hook 才剛擋過我好幾次(M37:沒觀察到 ≠ 沒發生)。
- **Dead hooks**:`npm run audit:hook-quality`(讀 `${GOVERNANCE_STATE_DIR}/hook-fires-per-hook.jsonl`,report 在 `<absolute-git-dir>/governance-runtime/evidence/audit/hook-quality-report.json`,每支有 `classification` 與 `retireCandidate`)。6 月 0 fire → retire 提名。
  - **寫入前 hook 先讀 `release:status` 防線健康「寫入前 hook 擋下帳」那一行**(DS repo 專用;從合回點紀錄算,不靠遙測):全都只回文字的 → 判改判或降成提醒;過半是同一件事再送的 → 逐次讀是修好重送還是誤擋;沒有擋下紀錄的不等於沒擋過,其中沒有 CI 那一份的動作守門不得據以退場
- **Stale memories**:只枚舉 repository SSOT `governance/memory/*.md`；以 `git log -- governance/memory/<file>`、`governance/memory/MEMORY.md` index 與 `governance/memory/contract.json` 判斷。不得讀取或回寫任何 provider home/cache 來決定 authority。
- **Unused skills**:`skill-invokes.jsonl` 3 月 0 invoke(除非是 rare-event skill,例 `delivery-handoff`)。
- **Commands / context-fork agents**(2026-07-10 hunt 補,原零掃描):先讀 `packages/governance/canonical/providers.json` 的 `canonical.roots.commands` 與 `canonical.roots.contextForkAgents`,再對這兩個 canonical tree 做 enumeration。Commands 對照 `skill-invokes.jsonl`(命令同走 registered skill invocation log);context-fork agents 無 invoke log → 用 canonical file 的 git log recency + 讀者清單判 dead(對話紀錄每家 agent 格式不同、換機器就沒有,不當證據)。Provider views 只驗 generated projection,不參與 dead/retire 決策。
- **References orphan**:候選是 `--inventory`「沒有別的檔提到」那一段,照 references/scope-and-proof.md「列完整的讀者清單」查整個 repo,扣掉檔案自己與 README 索引。執行與指引的讀者都是 0 才是候選。不自己挑資料夾:2026-11-17 只搜 skills / AGENTS / spec / hooks,把 drag-canonical、tailwind-gotchas 誤報成孤兒。Provider views 只驗交付完整性,不能反向證明 canonical 在使用。
- **斷掉的段名指標**:`--inventory`「段名指標斷掉」逐個判:段落改名了 → 改指標;內容已不在 → 找到現在的住處改指,找不到就連那句指引一起判。
- **Stale marker 兌現**(2026-07-10 hunt 補):`marker='stale''-pending-prune'; git grep -lF -e "$marker" -- packages/design-system/ds-canonical governance AGENTS.md` → 命中即列 update/retire 候選；命令與教學文字不得直接含 marker literal 造成自命中；generated provider view 的同源命中不重複計數。

**Output**:retire 候選 + rationale(`fire=0 / last_edit=2025-10 / 被 M14 吸收`)

#### D3 — Over-concrete case studies
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#判斷 meta-principle 是否漏寫的 test 「**先評估 meta-merge 既有 M-rule(velocity ≤ 3/quarter,單 M-rule 必吸收 ≥ 3 prior bugs)**」 -->
<!-- @implements AGENTS.md#每次任務前的 6 條 mindset 「同類 bug 反覆糾正 = meta 層沒抓住」 -->

Scan:Meta-Pattern / spec / memory 條目是「單次 bug 敘述」而非「meta 抽象」?

**Output**:候選 abstract proposal + 被吸收後可刪的下游條目

帶 `@watch` 的 M-rule 去留(升 sharp keep / 降級)用 references/prune-dimensions-d5-d10.md「D3 補充 — @watch 判法」數證據。

#### D4 — Cross-home contradiction
<!-- @implements packages/design-system/ds-canonical/rules/spec-rules.md#核心原則 「編輯 spec 必交叉比對相關 spec + Storybook,確認無矛盾 / 術語一致 / 無重複」 -->
<!-- @implements packages/design-system/ds-canonical/rules/spec-rules.md#核心原則 「與既有 spec 有邏輯衝突 / 概念混淆 → 不默默改 / 不迴避:先用 owner、證據與測試收斂,唯一工程解自己做並寫明;產品／UI／UX 真取捨才停下問(分法同 `rules/self-verify.md` Mid-edit)」 -->

Scan:`AGENTS.md` canonical vs spec.md vs skill reference 描述同概念時**語義衝突**(非表達差異)?

誰讓步:使用者原話跟規格或規則相反,照 `propose-options/SKILL.md`「引原話或規格行當依據前,先比原題與所在段落」最後一段判;有出處的規格或規則 > 現行畫面與程式;同一層的取日期較新、適用範圍較窄的那一句。現行畫面只是證據,偶然的實作細節與已知缺陷不得升格成規則。這樣還判不出來才是未決的取捨(P2H)。

**Output**:matrix of 衝突點 + 誰該讓步與依據

#### D5-D10 — 2026-05-17 加維度(各維 scan + Example + Output 詳 references/prune-dimensions-d5-d10.md)

D5 Canonical drift(spec vs code)/ D6 Hook-fire health / D7 Skill-invoke health / D8 Memory recency-orphan / D9 Benchmark-citation debt(M22)/ D10 Verification artifact rot(M32)。

### Phase 2 — Triage + authority classification

```
Priority:
- P0 (AUTO): 對齊 SSOT / 補 pointer / 刪 confirmed dead hook / retire unused skill — 表達層調整,不動 canonical 意思
- P1 (AUTO with brief report): 合併 duplicate(保 semantic)/ 刪內容已不符的 memory(條件見「Retire rules」)/ 編號 renumber
- P2E (AUTO):抽工程治理 meta / 解 governance contradiction / 撤工程 Meta-Pattern / 改治理 SSOT ownership
- P2H (HUMAN-ONLY):resolution 會改變產品／UI／UX SSOT，且 evidence 收斂後仍有真實選擇或取捨

每個候選寫一個處置(先問它擋的是什麼、拿掉後誰擋):
- 保留:有獨有風險,含很少發生但損害大的;沒有數據 ≠ 沒有價值
- 合併:兩處在守同一件事 → 先重播真錯與誤擋(Phase 3 四個案例),再留一處
- 移動:有用但放錯時機或放錯家(例:每次都載入、只有某類任務要用)→ 移到用得到時才讀或才跑
- 降成提醒:只有建議價值 → 不再擋(已上線的檢查與 hook 只走 `rule-placement.md`「檢查的帳」被點名後的三選一,要有誤擋讀數)
- 退場:證明拿掉後保障沒變低才做

Execution receipt:P0/P1/P2E 的分組、evidence、review binding、rollback；P2H 若有,題目備妥就先送、其餘照做不等(`propose-options`「給 user 的決策頁」);整庫稽核串來的那一輪,併進它最後一次列的清單。
「要 user 決定」只准出現在 P2H。遙測開關、要讀主資料夾(user 本機、代理不准讀)才能判的東西,寫進「量不到 / 外部前提」,不寫成要 user 決定。
```

**Do NOT skip authority classification**:每一項都要分進 P0 / P1 / P2E / P2H;分權照檔頭「分權」那句。

### Phase 3 — Apply P0 + P1 fixes(分組 commit)

- 每個 cluster 一個 commit(`prune: duplicate X → SSOT owner Y / pointers elsewhere`)
- 每個 prune commit(含 Phase 4 的 P2 commit)訊息末尾都要帶 `Prune-Items: <Phase 1 ID>` 與 `Phase0-After: <bootstrap 行數>/<hook 數>/<meta-patterns 字數>/<memory 索引條數>`;P2 項再加 `Prune-Priority: P2E|P2H` 且只准 1 個 ID;全盤輪的收尾 commit 再加 `Prune-Scope: full`(「超過 180 天」只認它)。四格怎麼量、哪一格是哪個 Check 的基準:references/phase5-report-template.md「prune commit 訊息」,`validate-knowledge-prune-run.mjs --commits-only` 會驗;歷史不改寫,漏了事後補不回來。分給多個代理做時派工單要寫明這兩行;漏帶的由收尾那個 prune commit 列出全部 ID 與各自的 commit,並在報告寫明是補記
- 每個 commit:跑跟這個 commit 改到的檔有關的檢查,並重量 Phase 0(確認 size 有下降)
- 合併或改寫規則、檢查之後,用四個案例驗行為沒變:舊錯例仍會紅、合法例外仍放行、無關案例不變、規則沒列出的近似情境推得出同一個答案。少一個就不算做完;規則還要答得出 references/scope-and-proof.md 的「四件事」
- **近似情境要盲讀**:剛讀過舊版的人自己作答驗不出東西。先寫下預期答案,再請沒讀過舊版的人(子代理、另一個對話、另一個 AI)只讀新規則作答,問原題、再換一個關鍵條件問一次,並請他指出哪裡是猜的。答錯或要猜 = 規則少了條件:補條件再找沒讀過的人重問,不加示範、不改預期答案【AI 推導 2026-12-23】
- 全套(`npm run governance:generate` 後 `npm run governance:check` + `node scripts/tools/validate-memory-contract.mjs` + `npm run test:reciprocal-pointers`)在最終狀態跑一次,再推 CI(要防的是治理檔與指標斷鏈);本機 / CI 各跑什麼照 `rules/work-process.md`

### Phase 4 — P2 resolution + apply

- 每 P2 item 一個獨立 commit(animation trail 可回溯);P2H 只在取得產品／UI／UX 決策後執行
- 新 meta-pattern 加進 `packages/design-system/ds-canonical/rules/meta-patterns.md`「# Meta-Pattern 預警」(AGENTS.md 沒有這一章,只有指標)→ 同時**必檢討哪些下游條目冗餘**(上游加 = 下游減)

### Phase Z reference — Cross-repo SSOT propagation

詳 references/phase-z-cross-repo-ssot-propagation.md。跨 repo 傳播由 protected PR merge 後的 immutable release workflow + GitHub App upgrade PR 統一觸發；skill 不自行 dispatch、直寫 main 或解析 mutable tag。

### Phase 5 — Final report + **quantified retire rate** + baseline update

**Retire rate 計算公式**:

```
total_governance_items_before =
  count(AGENTS.md 章節)
  + count(Meta-Pattern 條目)
  + count(packages/design-system/ds-canonical/skills/)
  + count(packages/design-system/ds-canonical/hooks/)
  + count(MEMORY.md entries)
  + count(memory files)
  + count(spec.md SSOT anchors)

retired_this_quarter = items 本次 /knowledge-prune 刪 / 合併 / 撤

retire_rate = retired_this_quarter / total_governance_items_before
```

**Target**:≥ 5% / quarter。< 5% 時依 evidence 判是成熟無冗餘還是判得太保守,在 report 明寫 rationale,不可空白;不得為達數字強刪。它數的是項目,不是要讀的字:真的變輕了沒有,看 Metric delta 的固定載入與「改一個元件要讀」。

**報告格式**:照 references/phase5-report-template.md(範本只有那一個住所,validator 讀同一份)。

**完成條件**:全盤輪完成 = `node scripts/gates/static/validate-knowledge-prune-run.mjs …`(參數見範本檔「怎麼跑」)exit 0,它同時驗原話還在、刪掉的檔沒有讀者、改名的段沒有斷掉的指標、常讀的大塊每塊都有處置(各項與看不到的範圍:references/scope-and-proof.md「做完怎麼證明」);局部輪完成 = 範圍內每個候選都有處置、references/scope-and-proof.md 的手動版兩項查過、`--commits-only <起點>..HEAD` exit 0。push、CI 綠都**不是**完成條件。

Update `${GOVERNANCE_STATE_DIR}/metric-snapshots.jsonl`(provider-neutral Git telemetry state;`tag` 寫 `knowledge-prune`、`base` 寫這輪起點 commit,validator 比對的是最後一筆這個 tag 的行,認 base 不認日期;計數欄位名照 `stop_passive_logging.sh` R3 的 v4):

```json
{"ts":"2026-04-24","tag":"knowledge-prune","base":"ac52e21e","retire_rate":0.07,"retired":5,"total_before":71,"instruction_lines":238,"hooks_total":18,"skills_total":13,"memory_entries":29}
```

**讀取端**:`/governance-health`「2d. 退場率連續偏低 → 換 `/knowledge-prune` 掃描策略候選」讀這些列(三季判準與「資料不足」怎麼報都在那一段,本檔不重述)。

## Authority gates(禁止把 milestone 變成人類工程核准)

- **動 Meta-Pattern(P2)**:撤／合併／改寫依全 repo evidence、tests 與 rollback 決定;分 P2E / P2H 照檔頭「分權」那句。
- **抽新 canonical**:D3 發現 ≥ 3 條下游條目可被新 meta 吸收(門檻同 `rules/meta-patterns.md`「單 M-rule 必吸收 ≥ 3 prior bugs」)→ 建立新 Meta-Pattern 前走命名三 test + world-class benchmark(對齊 meta-patterns M8 / M12),工程 governance 直接落地。

## Retire rules(執行規則)

**先看會不會出貨**:產品拿得到的東西(含隨套件出貨的工具、檢查、技能),下表的次數只能當線索,不能當退場理由(`packages/design-system/ds-canonical/references/props-naming.md`「看不到誰在用不能當多餘的理由」)。

| 項目 | Retire criteria |
|------|-----------------|
| Hook | 6 月 0 fire + 無 future-planned consumer(先過 D2「遙測前提」)。改名 / 合併過的 hook:fire log 以 hook 名當鍵,舊名的紀錄不算到新名,改名後未滿 6 個月的零筆也不是證據 |
| Hook 判定收窄 | 加豁免、縮小比對範圍 = 放掉一部分保護,照退場審:(1) commit 寫出「收窄後哪一種真違規會被放行」;(2) 附一格「同樣寫法、放在違規情境」的測試(預期判違規),這格在收窄後的版本要紅 —— hook 照樣擋或警告;收窄後這格若放行,代表拿寫法當情境的代理(M37),不准合。錨例:8671e55c 收窄 `check_story_determinism` 只測誤報那幾行,連初次渲染資料的 id 一起放行;7c95b095 撤回並補上這種格(拿到 8671e55c 版會失敗) |
| Skill | 3 月 0 invoke + 非 rare-event skill(很少用到是正常的技能,例 `delivery-handoff`,不算;先過 D2「遙測前提」) |
| Meta-Pattern 條目 | 被新上游 meta 完全吸收 + grep 無引用 |
| Memory file | 現況已不符,或已被規則完整吸收;檔與 `MEMORY.md` 那一列同一個 commit 拿掉(索引契約要求每檔恰好一列)。久沒更新只是線索,不是理由 |
| Spec 段落 | 被 SSOT pointer 取代 + grep 無外部引用 |

**Hard rule**:retire 前必照 references/scope-and-proof.md 列完整讀者清單,執行與指引的讀者都改完才動;`git grep` 查整個 repo、不截斷。

---

## 世界級對照

跟 Python PEP 387(哪些能立刻刪、哪些要過渡期)、Linux kernel 文件的棄用時程、Elasticsearch ILM(冷資料自動降級)同一種分法:先分級、有期限、最後才刪。

## 與其他 skill 的分工

| Skill | Scope | 不重疊點 |
|-------|-------|---------|
| `/design-system-audit` | **full-dim DS code + spec audit**(Phase 0 自建 baseline) | 不管治理文件冗贅 — 找 bug / drift,不 prune governance 大小 |
| `/knowledge-prune` | **治理文件冗贅 + 行數 + 矛盾** | 不 audit DS code 本體 — 管 governance 不管 DS |
