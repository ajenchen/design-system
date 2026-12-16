# Prune Phase 1 D5-D10 dimension detail(2026-05-17 加;knowledge-prune SKILL.md Phase 1 extract)

#### D3 補充 — @watch 判法(2026-11-21 加)

`rules/meta-patterns.md` 分群表下方的 `@watch` 規則要判「觀察期內有沒有新 bug 被這條 M-rule 吸收」:先數有幾個 commit 訊息提到它,再逐筆讀。

```sh
git log --since=<起算日> -F --grep=<M-ID> --format='%h %s'
```

- **先跑對照**:同一條指令把 `<M-ID>` 換成 `M37` 先跑一次。對照拿得到資料,目標 M-ID 的 0 筆才可信;對照也是 0 筆 = 量具沒在量,不是「沒有新 bug」。
- **禁用 `-E` 加 `\b`**(例 `-E --grep='\bM25\b'`):本機 git(macOS)的 ERE 不認 `\b`,不報錯、直接回 0 筆 —— 2026-11-17 那一輪因此把 M25 誤數成 0 筆(同條件用 `-F` 是 5 筆)。
- 實測(2026-11-21,839029af,`--since=2026-06-01`):M37 61 筆;M25 用 `-F` 7 筆、用 `-E` 加 `\b` 0 筆。
- `-F` 是子字串比對:`M2` 也會命中 `M20`–`M29`;命中的 commit 要逐筆讀過,才判「升 sharp keep」或「降級」。

#### D5 — Canonical drift(spec vs code 語義漂移)— 2026-05-17 加
<!-- @implements AGENTS.md#每次任務前的 6 條 mindset 「**改一處必看三處**——code / spec / story 三方聯動」 sha:bf5d58ccf74c -->

Scan:`*.spec.md` 寫的 canonical vs `*.tsx` 實際 code 行為衝突 / spec 寫禁止但 code 仍用 / spec 升級但 code 沒跟。

Example:
- `radius.spec.md`「禁止事項」禁 `rounded-xs/xl/2xl/3xl/4xl` → grep `packages/design-system/src/**/*.tsx` 仍有用 → drift
- `field-controls.spec.md` v13 state machine 升級 → 但 Combobox.tsx 還是 v12 behavior → drift

**Output**:per (spec, code) drift entry + 對應 commit hash 追溯 last alignment 時點

#### D6 — Hook-fire health(log-driven)— 2026-05-17 加
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「零捕獲的退場候選(交 /knowledge-prune)」 sha:202847d1006e -->
<!-- @implements-reviewed 2026-12-15: 這段只改了「門檻出處」那一條的寫法(新增「行號可省」:待辦正本這類會長的檔必須省行號、錨點是檔加逐字那一句),其他段落與本處引文那一句字沒變、意思沒變,判定不用改 -->
<!-- @implements-reviewed 2026-12-07: 這段這版加了「凍結名單不是終點」一條(凍結名單要寫到期日與讀者,PR 由 gate-reachability-invariant 判、防線健康逐份印長度與到期日並在過期時停在合併前);到期日的 90 天上限說成與季檢同節奏是 AI 推導,清名單不靠本技能,本技能宣告的觸發那一層沒變,判定不用改 -->
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「看不到 → 不得指控被測物,但也**不准默默放行**,可用樣本不足時要以**儀器失效**的名義紅」 sha:9b2e8a1a6b26 -->
<!-- @implements-reviewed 2026-12-08: M37 這版加了「第十三種形狀」(結束前檢查拿回覆用字代替交付物;stopChecks 標記與誤擋帳由 BL-330 / BL-338 落地);本檔宣告實作的那一句沒變,判定不用改 -->

讀 `${GOVERNANCE_STATE_DIR}/hook-fires-per-hook.jsonl`,3 大病徵:
- **Dead**:6 月 0 fire(retire 候選,per `# Retire rules` Hook 規則)。**前提:`audit:hook-quality` 報告的 `summary.observation.blind` 必須是 false**;全盲時零筆不是證據,不得提名(SKILL.md D2),改用本檔末「遙測全盲時的靜態退場判準」
- **Hot**(過 fire):fire / day > 50 → 可能 false positive 多 / regex 太鬆
- **Toggle pattern**:同 fire 反覆 inject + retract → hook design 不穩

**Output**:dead retire list + hot tune list + toggle re-design list

**CI 檢查的成本(BL-526)**:`npm run release:status`「防線健康」的「CI 各檢查的成本」那一行(鍵 `defense-health/ci-cost`)列出貴又零捕獲的 job(「貴」與「零捕獲」的定義與門檻只住 SKILL.md「When to run」那兩條,本處不重述),依牆鐘影響排序:離最長路徑近的在前,再看排隊久的,機器分鐘只是輔助(repo 是公開的,雲端機器分鐘不收費,真正的成本是 user 與代理等 CI 的牆鐘)。逐個判三選一:退場、合併、或從每個 PR 改到每晚跑;改到每晚跑要寫明漏網代價:最晚隔天才知道。
- 判之前先問它這段時間有沒有機會抓到東西(meta-patterns M37 第八種形狀:沒觀察到 ≠ 沒發生):窗內有沒有改到它守的元件原始碼、它自己的閘腳本或共用量測庫。有改而零捕獲 = 這段時間沒有回歸漏進 CI,不是沒用;沒改 = 量不到,不據以退場。退場、合併或改觸發條件之前,先用它的突變組證明同一類問題另有檢查會紅(把被驗的東西弄壞一次、看哪一支紅並指名該處、再還原);證明不了就不拿掉,登記成加速候選。
- **判定為必要但貴的檢查:只准加速、不准降級**。不得移出合併前 exact head 全套(`rules/work-process.md`「合回點」),也不得改成每晚跑 —— 那等於允許有問題的版本先發出去,違治理核心「# 自主執行 canonical」的「品質是前提」。改每晚跑只給判定「不必擋合併」的檢查。
- 加速手段依序:(a) 拆成更多並行格,縮短最長單項 —— 只在一輪全套沒頂到同時 job 上限時有效;頂到上限時機器分鐘 ≈ 牆鐘,每多一格多付一份準備(簽出、裝依賴、裝瀏覽器,2026-12-15 實測每格約 55 秒)又多排一次隊,改先做 (b);(b) 去掉檢查內的空等(固定睡眠改等元素,meta-patterns M32 第四題)與重複準備;(c) 草稿推送只在它守的檔有改時才跑(CI scope 與 `ci-steps-for-changes.mjs` 已是這樣);(d) 不讓別的 job 等它(移出關鍵路徑)。
- 每一種加速都要附對照組:加速前後抓到的東西一樣 —— 用它自己的突變組,加速版同樣全紅。

#### D7 — Skill-invoke health(log-driven)— 2026-05-17 加
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「零捕獲的退場候選(交 /knowledge-prune)」 sha:202847d1006e -->
<!-- @implements-reviewed 2026-12-15: 這段只改了「門檻出處」那一條的寫法(新增「行號可省」:待辦正本這類會長的檔必須省行號、錨點是檔加逐字那一句),其他段落與本處引文那一句字沒變、意思沒變,判定不用改 -->
<!-- @implements-reviewed 2026-12-07: 這段這版加了「凍結名單不是終點」一條(凍結名單要寫到期日與讀者,PR 由 gate-reachability-invariant 判、防線健康逐份印長度與到期日並在過期時停在合併前);到期日的 90 天上限說成與季檢同節奏是 AI 推導,清名單不靠本技能,本技能宣告的觸發那一層沒變,判定不用改 -->
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「看不到 → 不得指控被測物,但也**不准默默放行**,可用樣本不足時要以**儀器失效**的名義紅」 sha:9b2e8a1a6b26 -->
<!-- @implements-reviewed 2026-12-08: M37 這版加了「第十三種形狀」(結束前檢查拿回覆用字代替交付物;stopChecks 標記與誤擋帳由 BL-330 / BL-338 落地);本檔宣告實作的那一句沒變,判定不用改 -->

讀 `${GOVERNANCE_STATE_DIR}/skill-invokes.jsonl`,2 大病徵:
- **Unused**:3 月 0 invoke(除 rare-event skill 如 delivery-handoff)。前提:`skill-invokes.jsonl` 要開遙測才寫、收不到 slash 呼叫;log 不存在或沒涵蓋 3 個月 = 全盲,不提名
- **Always co-invoked**:Skill A 永遠跟 Skill B 一起 invoke → 該合 1 skill 或 chain auto

**Output**:retire list + merge candidate list

#### D8 — Memory recency / orphan— 2026-05-17 加
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#Level 6 — Memory 「`governance/memory/MEMORY.md` 是 index authority」 sha:6ce779cded6a -->
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#Level 6 — Memory 「**判斷法**:這是「會變化的狀態」還是「固定的規則」? state → memory;rule → canonical rule/spec/skill」 sha:6ce779cded6a -->
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#搬動規則的雙向處理 「**規則有家、也有路標**,不可只搬走不留索引」 sha:9563670cb46e -->

Scan repository authority `governance/memory/*.md`(禁止以 `~/.claude/**` 或 provider cache 當 authority):
- 6 月無 git log 變動 + **現況已不符** + 不在 `governance/memory/MEMORY.md` index head = stale candidate(per SKILL.md `# Retire rules` Memory file 列)
- file 存在但 MEMORY.md 沒 entry = orphan(可能 retire 漏刪)
- entry 存在但 file 不在 = broken pointer
- **Planning 狀態**(2026-11-17 改判法):以 `node scripts/tools/validate-planning-registry.mjs` 為準 —— 每份 planning 都要登記在 `governance/planning/registry.json` 並有 status;只檢查 `status: active` 的計畫有沒有入口指標(MEMORY.md「Project (active work)」或 AGENTS 導航)。舊判法(逐檔拿檔名去 memory 搜)會把已登記的 reference / completed 文件誤報成孤兒(2026-11-17 實測 48 份裡 44 份誤報)。

**Output**:stale / orphan / broken pointer 3-class list

#### D9 — Benchmark / citation debt(2026-05-17 加,對應 M22)
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M22 「寫 spec / tsx 含「Ant / Material / Polaris / Atlassian / Carbon / shadcn / Radix」等 world-class DS claim,必同段附」 sha:0648b2699f77 -->
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M22 「**Component specs 是 zero evidence-debt scope**」 sha:0648b2699f77 -->
<!-- @implements-reviewed 2026-12-14: BL-494 甲只把 meta-patterns.md 裡寫明由哪支 hook / 閘擋的句子逐字搬到 meta-patterns-enforcement.md,原處換成「機械面 → meta-patterns-enforcement.md」指向,條文的要求一字未改;本檔引的那一句沒動,判定不用改 -->

Scan 全 repo:
- `@benchmark-unverified-blanket` marker(per file retraction;codify 後該 backfill cite 變 verified)
- spec.md / tsx 含 world-class DS keyword(Material / Polaris / Carbon / Ant / Atlassian / Apple)但無 inline URL / GitHub path / screenshot ref
- 過期 benchmark(cite URL 是 v3 但 framework 已 v5)
- 固定量具(2026-11-17 加):`node scripts/gates/static/benchmark-citation-invariant.mjs --list`(CI 看得到的段)/ `node scripts/tools/exemption-expiry-invariant.mjs --report`(豁免到期)/ 拿掉 `@benchmark-unverified-blanket` 後用同一支 `packages/design-system/ds-canonical/hooks/lib/benchmark-citation.mjs` 再判一次(看標記底下藏了幾段)。tsx 的債只列清單,補來源走 `/design-system-audit`(本 skill 不動 code)

**Output**:per (file, claim) cite debt entry + 建議 WebFetch 補 source

#### D10 — Verification artifact rot(2026-05-17 加,對應 M32)
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「Audit 必驗 `rect.top / .left / .height` numeric pixel,**不**可只驗 `getAttribute('data-state')` / `class.includes(...)` = false-positive trap(DOM-pass ≠ visual-pass)」 sha:22d15cc2b50a -->
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「任何量測／閘在拿它的**綠燈**當證據前,必須先證明它**在該紅的時候會紅**」 sha:22d15cc2b50a -->
<!-- @implements-reviewed 2026-12-08: M32 機械化問法這版由四題改五題,加「它划算嗎」(新閘出生時先寫花費與預期抓到真問題的頻率;上線後的帳由 BL-338 落地);本檔宣告實作的那一句沒變,判定不用改 -->
<!-- @implements-reviewed 2026-12-14: BL-494 甲只把 meta-patterns.md 裡寫明由哪支 hook / 閘擋的句子逐字搬到 meta-patterns-enforcement.md,原處換成「機械面 → meta-patterns-enforcement.md」指向,條文的要求一字未改;本檔引的那一句沒動,判定不用改 -->

Scan 全 audit / test infra:
- audit script 只驗 `getAttribute(...)` / `class.includes(...)` 不驗 `getBoundingClientRect()` numeric(pixel-quantified 缺)
- `*.spec.md` 寫 visual canonical 但無對應 playwright snapshot 或 visual-audit 覆蓋
- stale screenshot ref(`infra/governance/baseline/visual/**` 內 committed baseline 6 月未更新;provider compatibility mirror 不另行計數)
- 依 [runtime evidence retention canonical](../../../references/runtime-evidence-retention.md) 枚舉每個 observed worktree 的 `<absolute-git-dir>/governance-runtime/evidence/`:保留 current active/live referenced/genuine review/unexpired receipt closure；將 unreferenced blocked/failed/stale run 列為 whole-run 自主回收候選，禁止 partial CAS pruning;+ 工作區 `infra/governance/runtime/`(同檔「Deep-audit and prune procedure」第 6 步:照「Workspace runtime」段逐檔分類,只整份刪該段標為可刪的檔,其餘列 unclassified)

**Output**:per audit script 升 pixel-quantified 提名 + 缺 visual coverage列表 + runtime evidence bytes/保留根/whole-run 回收結果 + 工作區 `infra/governance/runtime/` bytes(與 Git-owned evidence 分開報)/已刪檔/unclassified 清單

#### 遙測全盲時的靜態退場判準(Hook / Skill;2026-11-17 加)

遙測預設關,而且就算開了,`hook-fires-per-hook.jsonl` 記的是「被叫到」不是「抓到違規」—— D2 / D6 / D7 的觸發數判準多半全盲。全盲時只准用下面四條靜態證據提名退場,**每一條都要寫「它擋的是什麼 / 退場後誰擋(閘名 + 檔名:行號)」**,寫不出來就不提名:

1. **在每一種部署情境都一定提早結束,或根本沒被出貨**(DS repo 內早退 + fork 分類 DROP + plugin 在非 DS-author target 不跑)。
2. **輸出到不了模型,CI 也沒有重跑它**(diagnostic 只寫 stderr 再 exit 0,且 consumer CI 不把它當 BLOCKER)。
3. **規則已被某一道必過的 CI 閘完整涵蓋**(寫出閘名、在 `.github/workflows/` 的呼叫行號)。
4. **事件、matcher、fork 分類、outputMode 與 SSOT 全部相同,可以合併**(合併後兩條規則與兩面測試都要保留)。

#### 整理 goals(2026-12-15 加)

觸發:`release:status`「防線健康」列出 `defense-health/skill-due/knowledge-prune/goals-<句數>`(`governance/backlog/goal-coverage.json` 現行目標句超過 `goalLimit`)。目標句是 user 的長期目標原話,**不刪**;整理只有三種動作(前兩種由 `scripts/generators/backlog.mjs` goalRowProblems 把關):

1. **重複 → 併成一列**:兩列意思相同(一列的逐字片段包含另一列,或只差語氣詞)→ 留一列,另一列的出處掛進 `alsoFrom`(`same` 寫兩句為什麼是同一件事)。
2. **推翻或收窄 → 取代**:新的一句推翻或收窄舊的一句 → 舊的那一列加 `supersededBy: { goal, date, how: 推翻 | 收窄 }`(date = 新那一句的原話日期),出處留著;還有塊引它就紅。
3. **兩兩相容**:現行句逐對問「這兩句能同時為真嗎」,結果寫進 `review.answers.D`(不相容的一對 = 用第 2 條取代,或判部分合理寫 `scope`)。

整理完仍超過上限才調高 `goalLimit`;調高與拿掉任何一列都會被防線健康點名(`goal-limit-raised` / `goal-removed`),要有未結項寫理由。

#### 新模型上線:同任務對照(2026-12-14 加,BL-500)

觸發:`/governance-health` §2e 讀到新模型上線(models overview / CHANGELOG)。目的:新模型遵循度變好時,某類 harness(例:結束前檢查、寫入當下的 hook、常駐規則全文)是否仍有抓到東西 —— 給上面的退場判準多一種證據,不是新工具。

1. 由 `governance/backlog/goal-coverage.json` 的 `reviewerModel` 抽 2 包已合回的包(規格與起點 commit 照舊),同一個新模型各跑兩次:一次照現行設定、一次拿掉要驗的那一類 harness。
2. 比必修數(規格核對照 `rules/work-process.md` 第 2 點)與 CI 第一次讀回;花費用 `scripts/tools/agent-token-readback.mjs` 讀(含 context 成本)。
3. 拿掉的那一組必修數或 CI 第一次讀回變差 → 那一類留;沒變差 → 只是候選,照上面四條寫「退場後誰擋」才提名。源自 user 原話的規則一律問 user。
4. 實測記進 `governance/planning/` 新檔並登記 registry;不自動刪任何東西。
