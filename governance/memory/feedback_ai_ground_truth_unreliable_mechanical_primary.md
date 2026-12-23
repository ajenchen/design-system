---
name: AI self-audit unreliable — mechanical ground-truth primary; AI judgement supplementary; new layer EXPAND never REPLACE
description: AI 不能拿自己的判斷驗自己的產出:像素 / DOM / tsc / lint / playwright 這類機械證據是主要依據,AI 判斷只當補充;new audit layer 永遠 expand never replace。規則正本在 rule-placement.md「觸發層級」「檢查的帳」,本檔只留像素比對的適用範圍與錨例的去處
type: feedback
originSessionId: 41fa83c2-f951-431e-911e-ed3ceb185903
---
# AI Ground-Truth Canonical — Self-Audit Unreliable, Mechanical Primary

**規則正本**:機械判斷先於 AI 判斷 = `packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md`「觸發層級」決策表依序問(T4 確定性 → PR CI 先於 T5 AI 判斷)與三條補充(第 3 條:AI 判斷只當補充,兩個 AI 得出同一個答案也不算機械證據);新 layer always expand never replace(新加一層不是拿掉舊一層的理由),拿掉只走同檔「檢查的帳」(退場照 `/knowledge-prune`「Retire rules(執行規則)」);新量具先證明會紅 = meta-patterns.md M32;產品／UI／UX 真取捨交 user = `AGENTS.md`「自主執行 canonical」,要 user 看的畫面附截圖 = `propose-options` SKILL「給 user 的決策頁」。

## Specific application 1 — Composition fidelity(pixel vs structural)

規則正本 = `packages/design-system/ds-canonical/references/composition-fidelity.md`;這裡只留像素比對的適用範圍與為什麼:
- ✅ **適用**:同內容 story re-render 一致性(eg. button#Default 多次跑像素 ≤ 0.5%)
- ❌ **不適用**:template-vs-canonical 內容差異 by design(nav items / brand text / page widgets / chrome rightSlot 全 differ),pixel diff 1.4% 是雜訊、不是漂移;不為了過像素比對去改使用端內容。
- 為什麼不靠它守使用端:使用端裝的是 `@qijenchen/design-system` 的 exact npm 版,同一版就是同一份 DS source。畫面不一樣只可能是使用端包壞了(靜態 hook 攔:`check_sidebar_avatar_canonical.sh`、`check_consumer_app_invariants.sh`)或部署落後(查部署)。

## Session-proven anchors

八則錨例(2026-05-27 → 2026-06-02)已被 M32 與 `typecheck:stories` 吸收,原文 → `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」。
