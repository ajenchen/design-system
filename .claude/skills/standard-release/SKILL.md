---
name: standard-release
description: 標準發版五步(pr-checks → merge → publish → readback → consumer)與合併前的發版同意(user 在對話說「發版」)。開 PR、推送、合併、發版、清分支前讀;user 說「發版」時用。
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/standard-release/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**user 主動叫的服務**(`on-demand`,理由寫 `service`):做原型、拍片、交付包、指定的獨立審查……是 user 要的產出,不是防線,可以 user 叫才跑;但說明不得宣稱定期 / 自動」 -->

# Standard release(五步 + 發版同意)

machine SSOT = `infra/governance/release-workflow.json`;合併前沒有發版同意收據,`npm run release:auto` 停在預覽、不合併不發布(`scripts/tools/release-orchestrator.mjs`)。每 session 都要的那一句(1 chat = 1 working branch + 1 PR;protected `main` + required CI 不可繞過)住共用 bootstrap 的「# Git / release canonical」,本檔不重述。

## When to run

開 PR、推送、合併、發版、清分支前;user 在對話說「發版」時。

## Workflow

<!-- 本段 2026-12-15 由共用 bootstrap「# Git / release canonical」逐字搬來(BL-496;含 user 原話,語意未改) -->

所有 agent(不分 provider)只跑同一條五步,**但合併前有一道人類閘**(2026-09-02 user 原話:「你要先把我們討論的東西部署到 netlify,等我確認後認為都沒問題,主動說要發版,你才會 push 到 GitHub main…」):

| 步驟 | AUTO 動作與完成條件 |
|---|---|
| 1 `pr-checks` | 編輯、生成、測試、commit、push、建立／更新唯一 PR(**draft**);自行修到 required CI green 且 conversations resolved;合併會停的防線健康在開整輪檢查之前就判:沒清完,`release:auto` 不開整輪,PR 已是正式時 pre-push 不送出(草稿不判這一項);讀不到也不放行;PR 開著(草稿也算)時 pre-push 先跑首輪紅過的那幾支(`scripts/data/first-red-lines.json`),有紅或沒量到就不送出;**回報 Netlify deploy preview 連結**(`deploy-preview-<PR>--<site>.netlify.app`)給 user 檢視。Tier 3 稽核照共同 bootstrap「稽核 canonical」,在請 user 說「發版」之前做完(沒有機器擋);user 說過暫緩就照暫緩,在請他說「發版」的訊息裡寫明這版沒做 |
| 1.5 **發版同意(ASK)** | 請 user 說「發版」之前先跑 `node scripts/tools/release-self-audit.mjs record`,未解 0 才開口;之後有新 commit 要重跑(`stop_self_audit.sh` Mechanism 12 會擋)。它只讀得到工作樹、預覽綁定與 PR 必過檢查:未解 0 不等於沒有遺漏,記在別處的待辦在回覆裡照實列。**user 看過預覽後在對話說「發版」** → hook `record_release_consent.sh` 落地 receipt(`.git/governance-runtime/release-consent/current.json`,schemaVersion 3);缺 receipt → `release:auto` **停在預覽階段**印 `AWAITING_USER_RELEASE_CONSENT`,不合併不發布;問句／否定不算同意。**同意綁「user 看過的產品內容」,不綁 commit、不綁分支**(commit 與分支是 agent 切工作的單位,不是 user 授權的單位):內容沒變 → 換幾個 commit、幾條分支都算數;**預覽看得見的內容變了 → 從同意那版起算的成品頁(含待決題)0 項才免重新確認**(細則見 bindingRationale);明確否定 → 撤回。可見集合 `PRODUCT_VISIBLE` 與判定 `consentReviewCoverage` 都在 `release-orchestrator.mjs`。**一份同意 = 一次 final release**(帳本在 receipt 的 `releases`;第二次需 incident 證據,否則 fail closed)。歷次修正與 user 原話見 `governance/memory/feedback_solo_dev_workflow.md`。**同意之後 user 又喊停**:合併前會再讀一次他後來說的話(詞表與門檻住 machine SSOT 的 `releaseConsent`)。講的是發版 → 那份同意不算,請他再說一次;判不出講哪件 → 先停並列出原文,協調者逐句判;判定不是講發版的那幾句,用 `node scripts/tools/release-orchestrator.mjs consent-rule --quote-stdin --reason "<為什麼講的不是發版>" --by "<誰判的>"`(標準輸入給那一句的整則原話)把理由留在收據。合併前最後一次讀不到對話紀錄也停。 |
| 1.6 **產品候選驗證(只在有產品在等的版本)** | 帳本 `packages/design-system/ds-changes.json` 這一版的節寫了 `productAwaiting`(誰在等、依據)→ 合併前把這個 head 的 PR CI 打包的候選(artifact `release-candidate`)給那個產品,產品照它發版要跑的檢查跑過、回報每一格結果,以 `npm run release:candidate` 記成收據(`.git/governance-runtime/product-candidate/`;綁候選 commit 的出貨內容指紋,sha512 照記不當綁定鍵);缺收據、有一格沒過、或驗過的不是要發的內容 → `release:auto` 停在 `AWAITING_PRODUCT_CANDIDATE_VERIFICATION`,不合併不發布。這一節登記了產品回報的待辦卻沒寫 `productAwaiting` → 停下要人寫明有在等或 `none` 加理由。擁有者明確要求的附加驗證,不是第六步:沒有產品在等的版本不擋任何事(分界、綁定理由與擁有者原話見 `infra/governance/release-workflow.json` 的 `productCandidateVerification`)。 |
| 2 `merge` | 有 receipt 後以 exact-head CAS squash merge 進 protected `main`,立即讀回 main;產品在等的版本另要 1.6 的候選驗證收據 |
| 3 `publish` | 從 protected main 自動發布 immutable exact version;禁 mutable dependency tag |
| 4 `readback` | 讀回 GitHub Release、npm 三包 exact 版及其全新專案建置;未過不算完成。發布後 session 專案資料夾以兩樹更新同步到發布的 commit(`session-project-folder-synced`);同步不了 `release:status` 紅,也不算完成 |
| 5 `consumer` | 自動建立、修復、合併 template exact-version PR,讀回 template protected main;workspace 只開 PR |

npm 入口只有四支(判喊停句用的 `consent-rule` 是另外一支,見上表 1.5):`npm run release:auto`(安全續跑;合併前必檢查發版同意 receipt,產品在等的版本另檢查候選驗證收據)、`npm run release:status`(唯讀)、`npm run release:consent -- --session-id <本 session 對話紀錄檔名> --quote "<user 原話>"`(hook 失效時的手動落地,仍需原話;session 編號 = user 說這句話那個 session 的對話紀錄檔名、不含副檔名(紀錄放在哪,沒帶時的拒收訊息 `RELEASE_CONSENT_NO_SESSION` 會寫);在那份紀錄裡依原話找 user 打的那一則,整則是發版同意、之後沒再撤回才記;讀得到那一則的 promptId 可再加 `--prompt-id <編號>` 精確比對)、`npm run release:candidate -- --run <PR CI run id> --sha512 <產品裝的 tgz> --result <格>=pass … --ref "<產品回報出處>"`(記產品對候選的驗證結果)。**ASK** 只限 `#canonical-decision-authority` 的集合與**發版同意**(後者是 user 的閘,不是可自解的鎖);human-only 動作做完即 AUTO resume。已退役的 ceremony(tag-preflight、preview/canary、attestation、candidate-freeze、soak、fleet promotion 等)不得回到 blocking graph。完成後才清 remote/local branch 並 `git switch main && git pull --ff-only`;本地分支用 `node scripts/tools/branch-cleanup.mjs <owner/repo> <repo 路徑> <分支…>`(只刪內容確定已在 main 的,其餘列出來不刪)。

**禁止**:direct push main / 同 chat 多 branch 或多 PR / required CI、conversation 或 live readback bypass / mutable dependency tag / 把 external write 或 legacy ceremony 當人類核准 gate / **未經 user 說「發版」就合併或發布**(2026-09-02 錨:beta.131 與 #122 在 user 還在看草稿時就被自動發出)。

## References

- [references/public-text-check.md](references/public-text-check.md)(推送、開 PR、寫 release 說明前的公開文字檢查)
- `infra/governance/release-workflow.json`(五步與完成條件的機器正本)
- `governance/memory/feedback_solo_dev_workflow.md`(發版同意歷次修正與 user 原話)
