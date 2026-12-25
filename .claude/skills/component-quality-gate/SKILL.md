---
name: component-quality-gate
description: Pre-merge gate for a new or heavily refactored design-system component — the 35-item Spec / Code / Stories / Ship checklist plus the 6-dimension audit. Invoke when user says「元件做完了」「這元件可以收工了嗎」「元件 ready 嗎」「check 這個 element」「要 merge 進 DS 了」or before closing a component PR. Not for small fixes or product UI (/product-ui-audit).
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/component-quality-gate/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements AGENTS.md#元件完成 + Exploration 「merge 前 invoke `/component-quality-gate`(35 項 + visual + clean-code 三層)」 -->
<!-- @implements AGENTS.md#稽核 canonical 「**Stakeholder-visible artifact**(prototype / 元件 merge / 產品 demo)**必過 code + visual 雙層 audit**(搭配 M6+M10)」 -->

# Component Quality Gate

元件進 `packages/design-system/src/components/` 前的最後一關:程式寫完了,規格、範例、token 有沒有跟上。

## When to run

- 新元件要合入,或既有元件的變體、尺寸、token、結構大改。
- `/design-system-audit` 查到某個元件不合清單,修完要驗。
- 送 code review 之前自己先審一次。

改錯字、修單一 bug 不跑這一關。

## Preconditions

- 元件資料夾裡 `.spec.md`、`.tsx` 與適用的 story 檔都有初稿。還沒有就先跑 `/new-component`。

## Workflow

35 項的內容只住 [references/checklist.md](references/checklist.md)。Phase 1 到 Phase 4 照它逐項勾,這裡只寫順序與沒過時怎麼辦。

### Phase 1 — Spec 審查(先於 code,spec 是 judgment home)

走 Spec 段 12 項。任一項不過就停下補規格,**不往下跑 Phase 2**:後面三段都拿規格當標準。

### Phase 2 — Code 審查

走 Code 段 13 項。

`cva` 的 `defaultVariants` 有改動時，逐檔核對元件註解、主規格與設計規格頁的預設值。

### Phase 3 — Stories 審查

走 Storybook 段 6 項。範例品質有問題 → 執行 `/story-writing`。

### Phase 4 — Ship 審查(最後驗證)

走 Ship 段 4 項,再看三個機器結果(不算在 35 項裡)。PR CI 都會跑(前兩個對全部元件,視覺稽核對這個 PR 改到的元件),讀同一個 commit 的結果;還沒開 PR 才在本機跑同一支:

| 看什麼 | 本機指令 | 沒過 |
|---|---|---|
| 元件中繼資料跟規格檔頭對得上 | `node scripts/gates/static/compile-stories.mjs {Name} --check` | 補 `*Meta` 匯出或規格檔頭(寫法見 `/new-component` Phase 3、Phase 4) |
| 程式整潔 | `node scripts/gates/static/code-quality-audit.mjs --scope=component:{Name} --check`(不含範例檔,跟 CI 一樣) | P0 必修;P1 列出來,不擋 |
| 第一層視覺稽核 | `npm run visual-audit -- --scope=component:{Name}` | 有違規就修到沒有 |

### Phase 4.5 — 進階稽核 6 維(強制 chain,對齊 shared governance `# 稽核 canonical` M6)

元件合入就是給人看的產出,6 維都要過;不能用「日常小修只看改到的部分」那種跑法代替。只改 `spec.md` 的文字、沒有動到 tsx、token、cva、樣式時,可以跳過這一段,而且只有這一段:Phase 1 到 Phase 4 照樣全跑。

其他技能說的「Ship phase」就是 Phase 4 加上這一段:`/code-quality-audit` 看的是 Phase 4「程式整潔」那一列,`/visual-audit` 由下表 D5 叫。

| 維度 | 怎麼做 |
|------|------|
| D1 設計語言、D2 程式語言 | Phase 1 到 Phase 4 已經看過 |
| D3 效能 | `/performance-audit --scope=component:{Name}` |
| D4 操作行為 | `/ux-audit --scope=component:{Name}` |
| D5 畫面 | 本機跑 Phase 4 那支第一層拿到截圖,再執行 `/visual-audit` 看圖 |
| D6 設計原則 | 照 `packages/design-system/ds-canonical/skills/design-system-audit/references/principle-audit-protocol.md` 的每一個子維,查這個元件與它規格指到的近親規格;先讀該檔「常見 false positive 記憶」 |

同一個問題幾支都看得到時,由哪一支報,照 `packages/design-system/ds-canonical/skills/product-ui-audit/SKILL.md`「同一個問題誰報」。

跑完後:

1. 發現逐條分嚴重度與「誰決定」(P2E 自己修、P2H 交使用者),都照 `packages/design-system/ds-canonical/skills/product-ui-audit/references/report-template.md`「Severity 分類」。P2H:題目備妥就先送(稽核還沒跑完也一樣),其餘照做不等(`propose-options`「給 user 的決策頁」);決定之前,那一項不改,也不簽結。
2. 寫下這次學到的:新的誤報、新的模式、使用者的糾正。格式見 `packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md`「Phase 4 — Final report + memory + Self-improvement(強制)」。

### Phase 5 — 簽結(receipt，不是 approval checkpoint)

回報使用者,格式照 `references/checklist.md`「簽結報告格式」:四段各幾項過、6 維各有什麼發現、第一層視覺稽核的違規數、規格寫明的例外。

任一項沒過都不放行,第一層視覺稽核有違規更不放行。工程與治理的失敗自己查清楚、修掉;照既定重試仍收不了,就回報卡在哪,不把工程選擇丟給使用者。

## 相關

- 從零做元件 → `/new-component`,做完由它叫這一關。
- 整個 DS 的稽核 → `/design-system-audit`。
