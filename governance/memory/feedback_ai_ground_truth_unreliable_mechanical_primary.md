---
name: AI self-audit unreliable — mechanical ground-truth primary; AI judgement supplementary; new layer EXPAND never REPLACE
description: 2-in-1 consolidated 2026-05-28(AI-self-audit canonical + composition-fidelity pixel-vs-structural specific application)。AI 不可信自審 own output,pixel/DOM/tsc/lint/playwright runtime = primary;AI judgement = supplementary only;new audit layer 永遠 expand never replace
type: feedback
originSessionId: 41fa83c2-f951-431e-911e-ed3ceb185903
---
# AI Ground-Truth Canonical — Self-Audit Unreliable, Mechanical Primary

2-in-1 consolidated 2026-05-28 per Rule-of-3 absorb。原 2 file:
- `feedback_ai_self_audit_unreliable_mechanical_primary_2026_05_27.md`(general canonical)
- `feedback_composition_fidelity_pixel_vs_structural_2026_05_27.md`(specific application to composition fidelity)

## Core Rule

**AI cannot reliably self-audit own output**。All canonical defense layers must:

1. **Mechanical ground-truth = primary**:pixel diff / playwright DOM probe / pixelmatch / computed style / tsc / lint / playwright runtime — ground truth,**永遠不可被 AI judgement 取代**
2. **AI judgement = supplementary only**:sub-agent dim 12/24/25 等主觀判斷 only as supplementary,never primary
3. **New layer always EXPAND never REPLACE**(M17 SSOT 鐵律延伸):加 DOM diff 必 keep pixel diff,加 lint 必 keep tsc。**禁** AI judgement 取代 mechanical
4. **產品／UI／UX 規格的真取捨 → user + screenshot**:這類 perceptual 設計判斷 AI 自決 = fail mode,必附截圖交 user(AGENTS.md「自主執行 canonical」ASK 列);規格已寫明的機械落地、Storybook 說明文字這類,由 AI 照規格自查(`feedback_propose_discipline.md` Sub-rule 7)
5. **Audit infra design test**:propose 新 audit mechanism 前 inline 答「這 catch AI 自己看不到的 case 嗎?還是依靠 AI 看自己 code 判斷自己錯?」後者 = reject

## Specific application 1 — Composition fidelity(pixel vs structural)

**Architecture-level render fidelity 由架構保障,不靠 pixel diff**:
- Consumer(product-workspace)`@qijenchen/design-system` = workspace link `file:.../packages/design-system`(local)OR npm tag(deployed)
- 兩端 = 同一份 DS source,**code-level drift 不可能**
- "Drift" 只能來自:(a) consumer wraps DS w/ broken pattern → anti-pattern hooks 攔 (b) Netlify stale deploy → operational fix

**Pixel diff scope**:
- ✅ **適用**:同內容 story re-render 一致性(eg. button#Default 多次跑像素 ≤ 0.5%)
- ❌ **不適用**:template-vs-canonical 內容差異 by design(nav items / brand text / page widgets / chrome rightSlot 全 differ),pixel diff 1.4% = noise 而非 drift

**真機制**(supplementary to architecture,not replacement):
1. **Anti-pattern static hooks**(primary):
   - `check_sidebar_avatar_canonical.sh(r2,2026-11-18 merge)` — SidebarMenuButton wrap pattern
   - `check_sidebar_avatar_canonical.sh(r1,2026-11-18 merge)` — chrome header raw Avatar 24
   - `check_consumer_app_invariants.sh(r3,2026-06-11 merge)` — DS primitive misuse anti-pattern 家族(含 Pattern 8 硬寫色值/字級/shadow 繞 token;簽名清單 SSOT = hook 本體,持續擴充,禁在此 hardcode 數字)
   - `check_consumer_app_invariants.sh(r2,2026-06-11 merge)` — @story-baseline marker enforce
   - `check_consumer_app_invariants.sh(r1,2026-06-11 merge)` — 禁 PW 重寫 DS catalog
2. **架構保障**:npm workspace link / portal pattern(AllDsComponents iframe to DS Storybook)— consumer 不可能 fork DS source
3. **Visual diff = identity opt-in(2026-06-02 修正,原無條件 UNION dual-track 已廢)**:`scripts/gates/browser/composition-fidelity-visual-diff.mjs` 的 pixel/DOM identity 只比標 `@composition-fidelity-mode` 的 mapping(忠實複製 replica / same-story 跨版本回歸);單獨 `@story-baseline` = conformance 意圖,不做 identity diff(交上述靜態 hook 驗);shell-only 模式 skip DOM diff(DOM 仍含被遮內容會 false-positive,只比遮罩後 pixel)。對齊 Polaris/Atlassian/Carbon「consumer 用對 token 靠 static lint」模型(SSOT: `packages/design-system/ds-canonical/references/composition-fidelity.md`)

## Session-proven anchors

八則錨例(2026-05-27 → 2026-06-02)已被 M32 與 `typecheck:stories` 吸收,原文 → `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」。

## How to apply

**新 audit propose 必過 ground-truth test**:
- (a) catch 的 case 是「AI 看自己 code 判斷」還是「runtime / pixel / DOM / tsc / lint」ground truth?
- (b) AI judgement-based → 標 supplementary,不可作 primary defense
- (c) 取代 existing mechanical → reject(M17 SSOT 延伸)
- (d) 產品／UI／UX 規格真取捨的 visual / perceptual 判斷 → 必 escalate user + screenshot(其餘照規格自查)

## Anti-pattern(永久 ban)

- ❌ Propose「AI X-check 取代 mechanical Y」(無論 X 看似多 elegant)
- ❌ AI self-audit own output 為 primary verdict source
- ❌ 跳 ground-truth test 直接 ship propose
- ❌ 產品／UI／UX 規格真取捨的 visual perceptual decision AI 自決(必 user + screenshot)
- ❌ 把「兩 AI 比稿」當 ground truth(M31 codex collab 是 supplementary 2nd opinion,不是 mechanical truth)
- ❌ 把 template-vs-canonical pixel diff 當 SSOT drift verdict(false positive)
- ❌ 為通過 pixel diff 修 consumer 內容(違反 template demo 性質)

## 對齊原則

- M13 user 第 2 次問 = 必截圖 verify(本 rule 通用化)
- M17 SSOT 鐵律(新 layer always expand never replace)
- M20 self-improve(audit blind spot 是 M20 最大 catch 範圍)
- M22 benchmark 必 cite(AI 印象不可信延伸)
- M23 DS canonical 優先(anti-pattern hooks 攔 consumer 偏離)
- mindset #1 不取巧(AI 自審 = 取巧 shortcut)
- Toyota TPS Jidoka(機器自停 不靠 human / AI 自決)
- Linux kernel pre-submit checkpatch.pl(deterministic script,non-AI)

**規則正本**(2026-12-20 BL-488 E-03:Claude Code 2.1.348 起 `MEMORY.md` 不再被當成必須照做的指示,Codex 本來就不讀;固定規則住下列正本,本檔只留狀態、偏好、決策紀錄與經過):機械判斷先於 AI 判斷 = `packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md`「觸發層級」決策表依序問(T4 確定性 → PR CI 先於 T5 AI 判斷)與兩條補充;新加一層不是拿掉舊一層的理由,拿掉只走同檔「檢查的帳」(退場照 `/knowledge-prune`「只移除有證據的噪音」);新量具先證明會紅 = meta-patterns.md M32;產品／UI／UX 真取捨交 user = `AGENTS.md`「自主執行 canonical」。本檔留經過與錨例。
