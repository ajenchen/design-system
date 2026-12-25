---
name: bug-fix-rhythm
description: 同一個 session 有 ≥ 2 個修正,或 user 列了編號規則(「規則 1…N」「Q1…QN」、圖上標號)時用:逐條列成必做清單、能平行就平行、整批修完才驗一次,每條附實際驗證紀錄。不適用:單一小修、純重構、只改文件;修完找同類問題用 scan-similar-bugs。
---

<!-- _generated: canonical provider skill projection; source: skills/bug-fix-rhythm/SKILL.md; provider: claude; do not edit this adapter view. -->

<!-- provider-binding: profile=repository-legacy-surfaces-v1; provider=claude; strategy=generated-binding-header; assumptionCount=2; assumptionFingerprint=sha256:c5b5780cf03810b7c2802a0afb5060f924c54a02fa1601c246b885ed35f226ce; evidence=packages/governance/canonical/providers.json#claude -->

## Provider binding contract

This canonical workflow contains a committed inventory of legacy assumptions. Resolve them exactly as follows; an unavailable resolution or inventory drift is `ADAPTER-BLOCKED`:

- `provider-surface-path`: Resolve legacy repository paths through generated views while treating ds-canonical as the semantic owner.

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements AGENTS.md#稽核 canonical 「**Surgical scope**(batch fix + 最後一次 pixel-quantified verify,不開 audit report)」 -->
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md#M13 「**Corollary**:user 指定「所有 X 都要 Y」,同 session 全部做完 + 建 hook 防線」 -->

# /bug-fix-rhythm — 多 fix session 的 rhythm canonical

**目的**:一次要修 ≥ 2 個問題時,整批修完才驗一次,而且 user 列的每一條都做到、都有實際驗證紀錄(AGENTS.md mindset #6「大原則吸收瑣碎」)。

## When to invoke

**要跑**:
- 同一個 session 有 ≥ 2 個待修(畫面、行為、程式都算)
- `run the product-specific release:status check only when package.json defines it` 列出 `/scan-similar-bugs`(同一條分支 ≥ 2 個修正 commit、還沒掃)→ 先照本技能做完批次收尾驗證,再掃同類問題(DS repo 專用;使用端沒有這個指令,照上一條自己判斷)
- user 列 N 條規則(「規則 1…規則 N」「Q1…QN」、圖上標 1234)→ 每一條都必做
- user 說「批 fix」「一次做完」「跑完再驗」「列規則」

**多代理批次工作**(多包分給不同代理同時實作):流程照 `node_modules/@qijenchen/design-system/ds-canonical/rules/work-process.md`(DS repo 專用,裡面的待辦、合回與發版工具使用端沒有;使用端照下面這份原則,本機跑範本 CI 跑的那五項 `npm run governance:check`、`npm run typecheck`、`npm run lint:imports`、`npm run build`、`npm run audit:a11y`);多代理同時動工才會撞到的原則與對照組做法見 [references/multi-agent-orchestration.md](references/multi-agent-orchestration.md)。

**不跑**:單一小修(改完就驗)、純重構、錯字、import 整理、只改文件。

---

## Workflow(4 phases)

### Phase 0 — Intake & MUST-ALL checklist 化

user 列了多條(編號、條列、圖上標號)→ 每一條各列一項,**抄 user 原文,不改寫**:

```markdown
## MUST-ALL checklist
- [ ] 規則 1: <user 原文> — 要改: <檔或元件>
- [ ] 規則 N: <user 原文> — 要改: <檔或元件>
```

全部必做,不排優先順序(不准「先修 1–3,4 之後再說」),漏一條就不能說做完。發現寫成自己的話 → 停下,重抄原文。

**Sweep-first, edit-second**:任一 fix 屬「跨切面決策」
(改名 / 詞彙統一 / 規則性改動,可寫成 grep 謂詞者)→ **先跑謂詞產出「sweep manifest」**
(grep 指令 + 全庫命中清單,artifact 化),照清單做完、驗證清單歸零,才算該 fix 完成。
**禁**「先改直覺想到的檔、稽核抓漏再補」。

### Phase 1 — Parallel tool batch

工具呼叫之間沒有先後依賴(後一個不需要前一個的結果)→ 同一則訊息一起送,不一個一個等。

### Phase 2 — Batch fix

逐檔用局部編輯修(不整檔重寫)。不要每改一處就跑一次型別、稽核、截圖;全部改完在 Phase 3 驗一次。只有某一處要看前一處的型別結果才能往下寫時,先跑那一項。

### ⚠️ Checkpoint 1 — Substantive vs surgical 分流(Phase 2 每個 fix 落地前)

每一處落地前先分兩種(誰拍板照共同 bootstrap「# 自主執行 canonical」):
- **自己做完**:小修(AGENTS.md「Scope classifier — Surgical visual bug」那一類:像素、token、class,沒動規格、API、跨元件),以及工程改動(治理、重構、測試、搬遷、不改公開行為的跨元件不變式)。不准轉交 user 做工程選擇。
- **只提案,等 user**:會改 user 感受得到的產品意思(新的公開 prop 語意、流程、互動、畫面或文案的意思),而且既有規格推不出唯一答案。只接受 user 對這一題、這一個選項說可。

同一批兩種都有 → 前一種全部做完,後一種停在提案;不准把後一種混進去一起出。

### Phase 3 — Final batch-end verify

全部改完**一次**驗,只跑改到的,全套交 CI:

```bash
npm run build
npm run governance:check
```

- 要瀏覽器的(像素、幾何)交 CI 跑,讀它在同一個 commit 的結果;沒有 CI 可交時才在本機跑 `use the active browser/Storybook screenshot workflow and preserve visual evidence`。
- 上面是 DS repo 的指令;使用端跑範本 CI 的那五項(見「When to invoke」)。

**逐條寫驗證紀錄**(照 Phase 0 清單,缺一條就先補驗再回報):

```markdown
## MUST-ALL verify report
- [x] 規則 1: ✓ verified via <型別 | 稽核腳本 | 像素量測 | 瀏覽器實跑>
- [ ] 規則 K: 未驗證,只是推論,要 user 用真機看
```

- 讀程式推論不算驗證;沒有對應紀錄,不准寫「不會有問題」「沒有副作用」「都做完了」。DS repo 專用:這類宣稱由 the installed immutable governance checker 攔,畫面稽核腳本沒量像素由 the installed immutable governance checker 擋。
- 驗不了的那一條照上面第二行寫明,不假裝驗過。

驗完再跑 `/scan-similar-bugs` 掃同類。

## Self-improvement capture

抄錯的 user 原文、分錯邊的修正、漏標「未驗證」的條目 → 改本檔對應那一步的判法(使用端回報上游)。經過(DS repo 專用)→ `design-system-audit/references/historical-bugs.md`「M32 — Audit script 必 pixel-quantified verify」。
