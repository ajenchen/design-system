---
name: ensure-canonical
description: user 要某件事永遠照規矩發生(「確保 X」「一定要」「不可繞過」「不准 silent」「永不漂移」「ensure / always / never bypass」),或要立新原則(「我想加一條設計原則 X」「新原則 Y」)時用:查世界級對照、找住處、至少落地 3 層防線(M19)。不適用:純資訊問題、只修一個 bug、規則已經有了只是要查有沒有照做(走稽核)。
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/ensure-canonical/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M19 「「確保 / 一定 / 永不漂移 / ensure / always」trigger → 自動 5-layer ≥ 3 層落地 + M8 + M17 + M10」 -->

# Ensure Canonical — User Trigger Phrase → Auto Defense-in-Depth

**目的**:user 說「某事 X 一定要照規矩發生」,就把它做成多層防線,不靠 AI 自律、不靠多次糾正、不留無聲的繞道。規則行 = `packages/design-system/ds-canonical/rules/meta-patterns.md` M19,五層清單 = 同檔 M14。新增設計原則走同一條:User mandate「我說一條原則 → 自動轉化產生正確 artifacts 放正確位置」(2026-04-26,原在 codify-principle)。

**誰拍板**:照共同 bootstrap「# 自主執行 canonical」。工程與治理的改動自己做完;只有會改產品／UI／UX SSOT、而且仍有真取捨的才問 user。

## When to run

**命中就走完整流程,不另問要不要啟動**:
- 「確保 X / 確保所有 / 一定要 / 一律 / 永不漂移 / 不可繞過 / 不准 silent」
- 「ensure X always / X must / X required / never bypass / no silent X」「自動 X / X must auto」
- 「規矩」+「發生 / 觸發 / enforce」
- 「我想加一條設計原則 X」「新原則 Y」(從零寫一條新原則)
- 沒講上面的字、意思一樣:「為什麼之前都漏這個」「下次怎麼確保不再發生」

**手動 invoke**:`/ensure-canonical` 後接規則描述。

## When NOT to run

- 純資訊請求(「告訴我 X 是什麼」)
- 只修一個 bug → 直接修,查同類與補檢查照 `rules/self-verify.md`「修元件的 bug:先看同類,再提交」;一批修完掃同類 → `/scan-similar-bugs`
- 規則已經有了,要查有沒有照做 → 稽核(`/design-system-audit`)
- 要一次處理累積的糾正紀錄 → `/codify-corrections`
- 要列選項給 user 選 → `/propose-options`

## Workflow

Phase 0 到 Phase 7 與 Phase F 依序全做。

### Phase 0 — Parse user rule

從 user prompt 抽出:
- **Subject**: 「什麼事」(e.g. story splitting principle)
- **Constraint**: 「必 X」「禁 Y」(e.g. start+end icon 必合 WithIcon,不准拆兩 story)
- **Scope**: 全 DS / 特定元件 / 特定情境
- **Existing state**: 已有相關 canonical 嗎?(grep `packages/design-system/ds-canonical/{rules,references,skills,hooks}` / spec.md)

Output:
- **user 原話逐字**(引出處:對話日期 / 待辦 `source`);規則以原話為準。原話已在待辦正本 → 直接用該項的逐句覆蓋表(`node scripts/generators/backlog.mjs --brief BL-xxx`);還沒進正本 → 先照 `governance/backlog/README.md` 第 11 條登記,再往下走。
- 1 句結構化 rule:**只是索引,不是基準**。它必須蓋到原話每一句;蓋不到的句子逐句列出並寫去處(另一條規則 / 另一個 BL 編號),不得默默縮窄。之後的 Phase、hook 的偵測範圍與核對,一律回頭對原話,不對這一句。
- 錨(2026-12-07,BL-314):收據的「Rule =」是 AI 改寫,下一輪核對拿它當基準就重演 BL-279 的縮窄(原話「同一項領域的檢查等內容是否都要確保有足夠SSOT?」被縮成「門檻數字讀 spec / token」)。

**新原則另判兩件事**:
- **類型**:一定成立(機器驗得出)/ 要對照才判得出(跨檔比對)/ 只能靠判斷。前兩種 Phase 4 才排 hook 或閘;第三種寫清楚判準,不硬做機械檢查。
- **解讀**:原則文字有多種合理解讀、而且會改產品／UI／UX SSOT,才請 user 釐清;範圍、類型、住處、要不要 hook 是工程判斷,自己定。

### Phase 1 — M8 World-class benchmark

≥ 3 家對照(Polaris / Material / Atlassian / Ant / Carbon / Apple HIG / VS Code / Figma / Storybook 官方 / Spotify Backstage;純治理規則沒有對應的設計系統,對照工程組織的做法)。每家寫具體實作名與網址或來源,看不到原始碼的標 closed,不寫沒查到的來源。跟對照做法不同的地方要寫理由。

不到 3 家 → 繼續查一手來源;仍不足就不立這條,Phase 5 收據的 `Benchmark:` 寫明缺哪幾家;user 親口定的原則照立,對照不足就在規則旁寫明缺口【AI 推導 2026-12-23】。只有「要不要採用沒有對照的原創產品／UI／UX 原則」才交 user。

### Phase 2 — M17 SSOT 識別

照 `packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md` 選住處,答三題:
- 這條規則的正本住哪一份檔?這次要寫的是正本,還是指向正本的一行?
- 能不能做成程式用得到的東西(token / 共用元件 / utility class)?
- 只能寫成文字 → 在 Phase 5 收據標明「只有文字」

### Phase 3 — Rule-of-3 + M10 下游檢查

- 搜 `packages/design-system/ds-canonical/`、各 spec、`governance/memory/` 有沒有同一個概念;已有 ≥ 3 處 → 選一處當正本,其他改一行指標
- 新規則落地後,哪些既有 spec / memory / 案例變多餘?明寫「可刪 X」或「無下游」

### Phase 4 — 5-Layer enforcement plan

五層照 M14 那一份,**至少 3 層真落地**。下面的「落地後驗證」不算層數,不能湊數:

| Layer | 用途 | 範例 |
|------|------|------|
| **1 Spec** | 元件、token、pattern 的規則正本 | owning `spec.md` 加段、加 row,寫規則與理由 |
| **2 Code** | 讓錯的寫法寫不出來 | 型別、cva variant、共用元件 |
| **3 Hook** | 寫檔當下擋 | exit 2 + 訊息 + allowlist |
| **4 共用指令檔與 rules、skills** | 跨元件的規則與流程 | `packages/design-system/ds-canonical/rules/` 加 row;`/story-writing`「決定怎麼改」 |
| **5 Memory** | user 原話與跨對話的紀錄 | `governance/memory/feedback_*.md` |

**落地後驗證**(每一次都做):動到 hook → 測試至少一放一擋;既有元件也要符合 → 加稽核維度(`/design-system-audit`);動到 code → build 與視覺驗證。

**選擇邏輯**:
- 機械可判斷 + 高頻寫 → 必加 Hook
- 多步驟,或含平台上只有人能做的動作 → 必加 Skill(人只做那個動作,不替工程做決定)
- 規則本身 → 必加 canonical rule / owning spec.md,寫四樣:規則、為什麼、怎麼套用、世界級依據;像能力宣告的(例:可不可以多選)寫進 spec 檔頭的 `traits`
- 上面三條沒要求的層:它能擋的那種錯 user 從沒反映過 → 不做;跳過後不到 3 層就補一層

### Phase 5 — Authority classification + plan receipt(不是 blanket stop)

產出並回報:
```
原話(逐字,為準): <Phase 0 原話 + 出處;或 BL 編號 + 逐句覆蓋表>
Rule(索引,不是基準): <Phase 0 結構化;沒蓋到的句子 → 去處>
Benchmark: <Phase 1 對照 3 家;不足寫缺哪幾家>
SSOT: <Phase 2 home + 是否 SSOT 本身>
下游影響: <Phase 3 retire 候選>
落地 plan(M14 五層,至少 3 落地):
  1. Spec: ✓ / ✗ <哪一份 spec.md>
  2. Code: ✓ / ✗ <型別 / variant / 共用元件>
  3. Hook: ✓ / ✗ <檔名 + 抓什麼 pattern>
  4. 共用指令檔與 rules、skills: ✓ / ✗ <哪一份>
  5. Memory: ✓ / ✗ <哪一份>
落地後驗證(不算層數): <hook 測試 case 數 / 稽核維度 / build / 視覺>
Authority: <ENGINEERING-AUTO | PRODUCT-UIUX-DECISION | HUMAN-PLATFORM-ACTION>
Substantive 動議: <工程 → evidence/review/rollback；產品 UI/UX 真取捨 → 題目備妥就先送(`propose-options`「給 user 的決策頁」)>
```

`ENGINEERING-AUTO`(含改規則、刪規則、換正本位置、補指標)直接進 Phase 6，不等 user 確認;源自 user 原話的規則除外:要退場先問 user。`PRODUCT-UIUX-DECISION`,或共同 bootstrap `canonical-decision-authority` 區塊列的只有人能做的事才停;平台動作前先把唯一的工程方案與能做的預檢做完。

### Phase 6 — Execute(每層 commit / verify)

每層分批 commit:
1. 規則或 spec 先改
2. Hook:寫好、測試至少一放一擋【AI 推導 2026-12-23】、登記進 `packages/design-system/ds-canonical/hooks/registrations.json`
3. Skill:流程加一步。新元件或範例的判準有變時,確認照 `/new-component` Phase 5 做的人讀得到新判準(那一步會執行 `/story-writing`,判準寫在那裡就讀得到);操作步驟也變了才同步修改流程。
4. 稽核維度:加到 `packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md`
5. 既有違規:全庫搜出來一次修完,看前後畫面
6. Commit `feat(scope): <rule> + N-layer enforcement(M19)`
7. 推送、PR、合併與發版照 `/standard-release`

### Phase 7 — Verify

- `npm run build:lib` → exit 0(型別證明;`tsc -b` 在設計系統本庫不檢查 DS 原始碼,不算)
- 有檢查要讀 storybook 才建:`npm run build-storybook` → exit 0(不接 `| tail`,會蓋掉結束碼)
- `npm run hooks:test -- <改到的 test_*.sh>` → 全過(全套由 CI 跑)
- 動到 rules / spec 文字:`node scripts/gates/static/audit-content-quality.mjs --check` → exit 0
- `git status --short` → clean

任一 fail → 回 Phase 6 修。

### Phase F — Self-improvement capture

最後回報新發現的觸發字、新確立的做法、這次的 user 糾正(沒有就寫「無」),並回填:
- 新觸發字 → 本檔「When to run」
- user 糾正 → `governance/memory/feedback_*.md`,或 `packages/design-system/ds-canonical/rules/meta-patterns.md` 裡管同一件事的那一條
