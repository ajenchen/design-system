---
name: Deploy targets + URL auto-detection + Netlify 密碼 + provider-neutral 雲端路徑(2026-07-23 transport consolidation)
description: Storybook Pages + Netlify per-branch preview canonical + deploy URL 3-strategy 自動推導 + per-user override;Netlify 免費密碼 = Edge Function Basic Auth(STORYBOOK_BASIC_AUTH);Git-connected certified sandbox + clone-on-demand
type: reference
originSessionId: a689a78e-f264-4c1f-b881-0859a7a12135
---
# Deploy targets + URL auto-detection

## ⚠️ 永久 runtime/transport self-awareness(2026-07-23 provider-neutral consolidation)

跨 provider independent review 何時啟動、peer 怎麼解析、缺 peer 怎麼標 → AGENTS.md「Independent second opinion」(本檔不重述)。本檔只補一條:current runtime 是地端還是雲端,不得從 provider 專屬環境變數、個人家目錄或工作區字串猜。
歷史 Codex CLI、GitHub mention 與 bypass 指令已移至 `governance/archive/memory-retired/`，只作 non-authority provenance，禁止當 current runbook。 **User 原話**(2026-05-15):「你應該每次在和 codex 協作前都會自己主動自動知道自己在地端還是雲端然後進而知道該以何種工作流程工作,對嗎」

## ⚠️ 永久 anti-pattern:檢查部署看 Netlify 不看 GitHub Pages

**User 訊息含「Netlify / deploy 沒更新 / 沒部署」**:❌ 絕禁 `gh api …/deployments`(GitHub Pages 只看 main)、❌ 絕禁結論「沒 merge main 所以沒 deploy」;✅ 必檢查 Netlify per-branch preview(任何 branch push 都自動 deploy)。
**歷史 user 原話（2026-05-15；只保留 Netlify-vs-Pages target 辨識教訓，git trigger 已由 2026-07-20 Standing Authorization supersede）**：「所有你做的編輯都會直接部署到 netlify,直到我驗證確認才會叫你 push 到 main(GitHub page)…你現在不應該去檢查 GitHub page 是否是最新,而是應該檢查 netlify 是否是最新才對吧?」現行 git authority 只讀 `feedback_solo_dev_workflow.md`、`AGENTS.md`「# Git / release canonical」與它指向的 `packages/design-system/ds-canonical/skills/standard-release/SKILL.md`。**2026-09-18 更正**:原文寫「不得從本引文恢復 user push／merge trigger」,該句已被 2026-09-02 裁示推翻 —— 合併前確實有一道發版同意閘(user 看過預覽後說「發版」才落 receipt),見 `packages/design-system/ds-canonical/skills/standard-release/SKILL.md` 1.5。此處只是不得從 2026-05-15 那段舊引文**額外**推出別的 trigger。 犯錯 anchor:2026-05-15 連 3 次查 Pages SHA 下錯結論。

## Deploy URL 自動推導(hook `inject_deploy_url_after_push.sh` v4,2026-05-27 user verbatim「不管 repo 都自動推導」)

**3-strategy(依序,first non-empty)**:
1. Netlify CLI-linked:`.netlify/state.json` siteSlug(`scripts/deploy-url.mjs`)
2. Netlify dashboard-link(`netlify.toml` 無 state.json):試 `<repo>.netlify.app` → `<owner>-<repo>.netlify.app`(Import 預設,~80% fork user)→ 讀 provider-neutral per-user override(`GOVERNANCE_DEPLOY_TARGETS_FILE` > `${XDG_CONFIG_HOME:-$HOME/.config}/qijenchen-governance/deploy-targets.json`,override 永遠 win);**必 curl HEAD 200(含 301/302)+ Storybook hallmark sniff**(sb-manager / sb-addons)**當排序、不當硬閘**:200 且是 Storybook 優先;200 但內容非 Storybook 降為 fallback 照樣回報並標注「內容非 Storybook — 可能 product app deploy」(`inject_deploy_url_after_push.sh` 2026-06-07 fix:apps/template 是真 product app,原本把活著的 200 當 squat 誤報全 404)。squat(anchor:design-system.netlify.app 200 但是別人的)因此**只被標注、不被擋**,user 仍要看註記(2026-07-10 hunt 判 STALE「防 squat」,2026-09-29 改正)。override 的網址回 401 = 站在、要帳密,503 = 站在、帳密沒設好(範本預設要帳密);猜的網址回 401 / 503 只標未確認;origin 不是 github.com 就不猜。`~/.claude/local/deploy-targets.json` 只保留 Claude adapter 的 legacy compatibility fallback，其他 provider 不得讀，且不是 SSOT。
3. GitHub Pages(workflow 含 deploy-pages / gh-pages):推 `<owner>.github.io/<repo>/`,只在 main push fire

**Per-user override 為何必要**:Netlify site name user 自選不可推導(user `qijenchen` ≠ GitHub owner `ajenchen`;repo rename 後 subdomain 不跟);無 token 不能 query API。override 檔 gitignored per-machine。

**Known verified URLs(this user)**:
| Repo | Netlify | GH Pages |
|---|---|---|
| ajenchen/design-system | https://ajenchen-design-system.netlify.app ✅ | https://ajenchen.github.io/design-system/ ✅ |
| ajenchen/ds-product-template | https://ds-product-template.netlify.app ✅ | — |

## 部署管道

- **Netlify deploy preview**(PR → `deploy-preview-<n>--ajenchen-design-system.netlify.app`;branch → `<branch-slug>--ajenchen-design-system.netlify.app`,2026-09-02 實測兩者皆自動建、回 200)= **發版前 user 驗證的必經站**(流程與發版同意 → `packages/design-system/ds-canonical/skills/standard-release/SKILL.md`,本檔不重述);**Netlify production** = main(storybook)
- **GitHub Pages production** = main push → ci.yml deploy-storybook job(2026-05-08 補;netlify.toml command = build-storybook,publish storybook-static)

## Anti-pattern(永久 ban,deploy URL)

- ❌ 提供 URL 不 curl verify(2026-05-27 v2 false-claim squat anchor)/ ❌ 只試 `<repo>.netlify.app` 不試 `<owner>-<repo>` / ❌ hardcode site name 進 committed file / ❌ 推導不出時 silent skip(必 explicit warn)/ ❌「應該是 X」不驗證(curl = mechanical ground-truth,per `feedback_ai_ground_truth_unreliable_mechanical_primary.md`)

# Netlify 密碼控管 + 雲端主路徑(2026-05-29 codify;2026-06-05 二修,官方 docs 多源 + 對抗稽核三證)

## Rule 1 — Netlify 免費密碼 = Edge Function Basic Auth(Dashboard / _headers 都是 Pro)

**正解(2026-06-05 親自 WebFetch 官方 docs + 對抗稽核 refute 三證,逐源 fetched_ok)**:

| 方法 | 方案 | 來源(已親驗) |
|---|---|---|
| **Edge Function 自做 Basic Auth** | **免費**(free-tier 含) | Netlify **官方** prompt-template 有記載:`docs.netlify.com/prompt-templates/netlify/password-protect-a-page/`(env var gate 範例,© 2026 Netlify,無方案限制) |
| Dashboard「Password protection」開關 | **Pro $20/mo** | `docs.netlify.com/manage/security/secure-access-to-sites/password-protection/`「available on all Pro plans」+ staff(answers.netlify.com/t/.../110487)「You'll need a Pro plan」 |
| `_headers` / netlify.toml `Basic-Auth` header | **Pro $20/mo,且不套用到 edge function** | `docs.netlify.com/.../basic-authentication-with-custom-http-headers/`「available on all Pro and Enterprise plans」+ `docs.netlify.com/build/edge-functions/limits/`「Custom Headers, including basic authentication headers, will not apply to edge functions」 |

**本 template 已內建(免費機制)**:
- `template/ds-product-template/netlify/edge-functions/basic-auth.ts` — 讀 `Authorization` header → 比對 Netlify env var `STORYBOOK_BASIC_AUTH`(格式 `user:pass`,多組空格分隔；帳號／密碼皆不可空白或含空格)。未設／格式錯誤回 503 fail closed；設定有效但帳密缺失／錯誤回 401 + `WWW-Authenticate`(瀏覽器原生帳密彈窗)；只有正確帳密才 pass-through 到 Storybook。
- `netlify.toml` 已 wire `[[edge_functions]]` path="/*" function="basic-auth"。
- 舊 `scripts/inject-basic-auth.mjs`(build-time 寫 `_headers`)**已刪**(檔案已不存在)— 前提錯(`_headers` 是 Pro),且根本沒被打包進 fork repo。

**fork user 設定(最短安全路徑)**:`npm run setup:netlify` 只做唯讀診斷，以 `NETLIFY-CLI-AUTO-INSTALL-BLOCKED-001` 明示封鎖 CLI 安裝／執行，並列出 Dashboard 流程後 exit 2，不可被 automation 誤認為 setup 已完成。Fork user 在 Netlify Dashboard 選 **Add new project → Import an existing project → GitHub** 連目前 repo，再到 Project configuration → Environment variables 加 `STORYBOOK_BASIC_AUTH` = `user:password`，下次 deploy 即由 template 內建 Edge Function 跳帳密彈窗。帳密只存 Netlify，不進 Git。

**Netlify CLI 供應鏈 blocker(2026-07-22)**:已審查 `netlify-cli@26.2.0` lock audit 仍有 **5 high-severity findings**，因此禁止全域安裝、自動下載 runner、預裝 CLI 自動呼叫，也禁宣稱安全。只有新候選版同時滿足 exact version + immutable lock + canonical registry integrity + scripts disabled + signature verification + **0 high** + 直接 regression tests + reviewed propagation，才能經 PR 解除 blocker。在此之前 Dashboard/manual 是地端、Codespaces 與其他 cloud agent 的唯一受支援 setup 路徑。

**free-tier edge function 額度**:1,000,000 invocations/月(`netlify.com/blog/introducing-netlify-free-plan`),**硬上限非超額計費**——超了該月停站到下月、不會被扣錢。內部 Storybook 流量遠不到此。edge function 在 CDN edge 攔請求,`.netlify.app` 預設網址直接生效、無需自訂網域。

**Netlify Identity 真相(2026-06-05 更正前期錯誤)**:**未 deprecated**——2025-02 公告 deprecate,但 **2026-02-19 官方撤回**(`netlify.com/blog/auth0-extension-identity-changes`「will continue as a supported authentication option ... no required migrations」),free-tier 可用。但 Identity 是**完整 signup/login 系統**(要自己接 login UI widget),**不是「全站一鍵密碼」**——對「Storybook 上個簡單密碼」是 overkill,故我們不用它(用 edge function)。**禁** 再寫「Identity 已 deprecated」(錯)。

**其他免費選項(完整盤點,給 user 選擇)**:Cloudflare Access(免費 ≤50 user 真 SSO,但需自訂網域 DNS 走 Cloudflare proxy,**不保護裸 `.netlify.app`**)/ StatiCrypt(build 時加密 HTML,client 端解密,obscurity 級非伺服器強制)/ Netlify Functions DIY(同 edge 精神,functions 層)。

**Anti-pattern(永久禁,2026-06-05)**:寫 setup script / README / CLAUDE.md(provider-specific adapter) / audit dim **禁再寫**:「`_headers` Basic-Auth 免費」「Dashboard Basic Password 免費 / free-tier 唯一可用」「Basic Password Protection 是 free-tier 唯一可用」「Netlify Identity 已 deprecated」「`inject-basic-auth.mjs` / build-time 寫 `_headers`」(機制已刪)。免費正解只有一句:**Edge Function 自做 Basic Auth(`STORYBOOK_BASIC_AUTH` env var,template 內建)**。

## Rule 2 — 雲端主路徑 = Git-connected certified sandbox(不是綁死單一 provider)

**User 工作流 verbatim 2026-05-29**:「我們的工作流程就是用 claude code 直接連去 repo 進行各種增刪改,然後要可以部署出來讓人驗證,驗證完成之後再推去 main」

**現行雲端路徑**:任何已在 compatibility matrix 對該 target 取得 target-bound certification 的 provider，透過使用者授權的 GitHub integration 連 fork repo，clone 到 ephemeral sandbox，執行同一份 canonical Harness/consumer hard gate，再把變更送回 GitHub。native hooks/skills 只提供早期回饋，不可取代 protected GitHub gate、immutable evidence 與 readback。**不需 Codespaces 也不需本地 IDE**；Codespaces 是 portable fallback(`template/ds-product-template/.devcontainer/`)。未認證的新 provider 先走 registry/profile/schema/fixture/certification onboarding，不能沿用另一 provider 的認證。

## Rule 3 — Model 工作負載必 bounded、content-addressed、fail closed

何時啟動、waiver、缺 peer 怎麼標 → AGENTS.md「Independent second opinion」(本檔不重述)。啟動後:canonical deep-audit/independent-review workflow 將完整 inventory 切成 content-addressed bounded shards，保留 author/peer/model/version/coverage/evidence，最後交給 closed reducer。provider adapter 只能依 registry 綁定 transport/model profile(`infra/governance/providers/model-invocation-profiles.json`)，不得把個人 CLI config、dangerous bypass flag 或退役 wrapper 當 SSOT。任一 shard 缺失、超時、quota/auth/error、模型身分不符或 reducer 證據不完整，都必須讓 required-review claim fail closed，禁止把空輸出當 0 findings。

## Rule 4 — 兩個 repo 都全雲端可操作 = clone-on-demand

**User directive(2026-05-29 verbatim)**:「這兩個 repo 也都要能夠支援全雲端操作」。任何環境都可在授權範圍內 clone-on-demand；各 repo 自帶 `netlify.toml` + workflows，對正確 remote 的已授權變更會觸發各自部署。不得把「當下沒 checkout」誤當能力邊界，也不得把某台機器的帳號/token/scope 寫成跨環境 authority。

## How to apply(密碼 / 雲端)+ 錨例

被問 Netlify 密碼 / fork user 設密碼 → 免費只有 Edge Function Basic Auth(`STORYBOOK_BASIC_AUTH`);Dashboard 與 `_headers` 都是 Pro,Identity 未 deprecated 但不適合 simple gate。寫 fork-template setup / README / provider adapter / audit dim 62 一律套 Rule 1 的 canonical 與禁用詞。
被問「能操作 X repo 嗎」→ 先確認該 target/provider 的 certification 與授權,再走 clone-on-demand(首選已認證的 Git-connected sandbox,Codespaces 是 fallback)。
**錨例**:2026-05-29 我兩度搞錯免費密碼(先說 `_headers` 免費、又說 Dashboard Basic Password 是 free-tier 唯一可用 —— 兩者都是 Pro),還誤信 Identity deprecated;2026-06-05 user「仔細查查研究」→ 7 路官方 docs + 4 路對抗 refute 三證,同一輪抓到「修沒貫徹到 memory SSOT + audit dim 62」= M10 漏 governance 層。

## ⚠️ /tmp scratchpad 的壽命:3 天沒存取就被系統清掉(2026-10-06 錨)

macOS 會刪掉 `/private/tmp` 底下 **3 天沒被存取的檔案**(目錄殼留著,所以 `ls` 看起來還在)。2026-10-01 → 10-06 因額度暫停 5 天,scratchpad 裡所有 scratch clone(ds-steps / ds-forms / ds-sweep / ds-rating)、它們的 throwaway git、patch 檔、研究原始檔與前後截圖**全部消失**;只有已 push 到 PR 分支的 Combobox / Rating / 供應鏈改動倖存。Steps 退役、表單與對話框、範例層漂移三批已驗證的工作必須重做。 **規則**:(1) 任一批次驗證通過 → **當天**整合進唯一工作分支並 push,不得把已驗證成果只放在 /tmp 等其他批次;(2) 研究結論必落在 repo ledger(SSOT)或 provider 的持久 workflow 紀錄(不在 /tmp;Claude adapter 的位置是 `~/.claude/projects`,屬可重建的 provider 紀錄、非 SSOT),/tmp 的來源快取與截圖視為可拋,交付用的對照圖要立刻 SendUserFile 或放進 repo 可寫區;(3) 預期停工超過 1 天(額度、等 user)前,先把每份 scratch 副本的 diff 存成 patch 推到分支。 **第二錨(2026-10-07 → 10-13)**:規則 (1) 沒照做 —— 10-07 在 scratch clone 裡**已 commit、還沒 push** 的 TreeView 合入(`d9b4e5ca`)、治理第三輪與 inert 修正,因額度停擺六天被清掉,10-13 依 /tmp 以外存的補丁重建(`f0dbaf5a` / `1ef86547` / `0fe34e2e`)。補兩條:(4) scratch clone 裡的 commit 不算保存 —— 每段完成**當下**推上 PR 分支,補丁另存 /tmp 以外的持久位置(repo 工作目錄下不進版控的 `tmp/work-*`);(5) 平行工作線最多 2–3 條,不一次開十幾條把額度燒光(停擺會讓所有線同時停在 /tmp)。 **第三錨(2026-12-13 00:09–00:21,沒停工也會發作)**:工作簽出本身就放在 `/private/tmp/claude-501/ds162`(換帳號時 user 把 session 搬過去),12-08 裝的 `node_modules` 與 12-08 checkout 後沒再改過的 2103 個受版控檔被刪,連 `.git/HEAD` 也被刪(`git` 報 not a git repository);門檻實測 ≈ 修改時間滿 4 天(12-08 10:03 被刪、12-09 20:32 的 `.git/config` 留著)。修法:(a) 寫回 `.git/HEAD` 一行 `ref: refs/heads/<分支>`;(b) `git ls-files -d -z | git checkout-index -z --stdin`(只補缺、不覆蓋);(c) `npm ci --cache "$TMPDIR/npm-cache"`;(d) 預防 = 對修改時間超過 1 天的檔 `touch -c`(重設時鐘)。沙箱鎖住的 `.git/config`、`.git/worktrees/*`、`.claude/{skills,agents,settings.json}` 碰不到也補不回 —— 只影響之後直接在這個資料夾開的新 session(本 session 的 hook 從原專案資料夾載入),`.git/config` 被刪時推送改帶完整遠端網址。

## 交預覽連結給 user 之前必驗它是不是這個 commit(2026-09-11)

**規則正本** → `packages/design-system/ds-canonical/hooks/inject_deploy_url_after_push.sh` 推送後注入的提醒(repo 有 `scripts/tools/verify-preview-head.mjs` 就要 AI 叫 user 去看之前先跑 `--wait=600`,不是這個 commit 就照實說還在建置)(2026-12-20 BL-488 E-03:Claude Code 2.1.348 起 `MEMORY.md` 不再被當成必須照做的指示,Codex 本來就不讀;固定規則住下列正本,本檔只留狀態、偏好、決策紀錄與經過)。機制:`build-storybook` 寫 `storybook-static/build-info.json`(`gen-build-info.mjs`),`verify-preview-head.mjs` 讀線上那份比 HEAD。
**錨**:user 依我給的連結回報「還是非常卡頓」,那份預覽**落後兩個 commit** —— 他測的不是我修過的東西,而我當下無法確認;chunk 檔名 hash 不能當身分(同原始碼、不同環境 build 出來就不同)。
