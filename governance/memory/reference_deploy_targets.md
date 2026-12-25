---
name: Deploy targets + URL auto-detection + Netlify 密碼 + provider-neutral 雲端路徑(2026-07-23 transport consolidation)
description: 部署看 Netlify 分支預覽不看 GitHub Pages;部署網址怎麼推導與 per-user override;Netlify 免費密碼 = Edge Function Basic Auth(STORYBOOK_BASIC_AUTH);雲端路徑與 clone-on-demand;/tmp 暫存約 4 天沒修改就被清;交預覽連結前先驗是不是這個 commit
type: reference
originSessionId: a689a78e-f264-4c1f-b881-0859a7a12135
---
# Deploy targets + URL auto-detection

## ⚠️ 永久 runtime/transport self-awareness(2026-07-23 provider-neutral consolidation)

current runtime 是地端還是雲端,不得從 provider 專屬環境變數、個人家目錄或工作區字串猜。**User 原話**(2026-05-15):「你應該每次在和 codex 協作前都會自己主動自動知道自己在地端還是雲端然後進而知道該以何種工作流程工作,對嗎」。跨 provider 獨立審查何時啟動、怎麼找對方、缺了怎麼標 → AGENTS.md「Independent second opinion」。

## ⚠️ 永久 anti-pattern:檢查部署看 Netlify 不看 GitHub Pages

- user 說「Netlify / deploy 沒更新 / 沒部署」→ 查 Netlify 的**分支預覽**(任何分支推送都自動部署)。不查 `gh api …/deployments`(GitHub Pages 只看 main),也不下「沒 merge main 所以沒 deploy」的結論(2026-05-15 連 3 次查 Pages 下錯結論)。
- **user 原話(2026-05-15)**:「所有你做的編輯都會直接部署到 netlify,直到我驗證確認才會叫你 push 到 main(GitHub page)…你現在不應該去檢查 GitHub page 是否是最新,而是應該檢查 netlify 是否是最新才對吧?」這段只用來決定「看哪一個站」,不從它推出什麼時候合併或發版 —— 那只照 `AGENTS.md`「# Git / release canonical」與它指向的 `packages/design-system/ds-canonical/skills/standard-release/SKILL.md`。

## Deploy URL 自動推導(hook `inject_deploy_url_after_push.sh` v4,2026-05-27 user verbatim「不管 repo 都自動推導」)

**依序試,第一個有結果的算數**:
1. Netlify CLI 連過的:`.netlify/state.json` 的 siteSlug(`scripts/deploy-url.mjs`)。
2. Netlify Dashboard 連的(有 `netlify.toml`、沒有 state.json):per-user override 永遠優先(`GOVERNANCE_DEPLOY_TARGETS_FILE` > `${XDG_CONFIG_HOME:-$HOME/.config}/qijenchen-governance/deploy-targets.json`,不進版控、每台機器各一份);沒設才猜 `<owner>-<package.json 的 name>.netlify.app` → `<owner>-<repo>.netlify.app` → `<repo>.netlify.app`。`origin` 不是 github.com 就不猜。
3. GitHub Pages(workflow 有 deploy-pages / gh-pages):`<owner>.github.io/<repo>/`,只在推 main 時報。

**怎麼讀結果**:
- 200 而且像 Storybook(有 sb-manager / sb-addons)排前面;200 但不像的照樣回報並加註「內容非 Storybook」。猜到別人的站(例:design-system.netlify.app)**只會被加註、不會被擋**,要看註記。
- override 的網址回 401 = 站在、要帳密;503 = 站在、帳密沒設好。猜的網址回 401 / 503 只算未確認。
- 站名由 user 自選、改 repo 名後子網域不跟著變,推導不出是正常的:要明說並請 user 給網址或設 override,不靜靜跳過,也不把站名寫死進 committed 檔。
- 給 user 的網址一律先 `curl` 驗過,不寫「應該是 X」。

**Known verified URLs(this user)**:
| Repo | Netlify | GH Pages |
|---|---|---|
| ajenchen/design-system | https://ajenchen-design-system.netlify.app ✅ | https://ajenchen.github.io/design-system/ ✅ |
| ajenchen/ds-product-template | https://ds-product-template.netlify.app ✅ | — |

## 部署管道

- **Netlify deploy preview**(PR → `deploy-preview-<n>--ajenchen-design-system.netlify.app`;branch → `<branch-slug>--ajenchen-design-system.netlify.app`)= **發版前 user 驗證的必經站**(流程與發版同意 → standard-release SKILL);**Netlify production** = main 的 Storybook。
- **GitHub Pages production** = main 的 CI 成功後由 `.github/workflows/deploy-storybook.yml` 部署。

# Netlify 密碼控管 + 雲端主路徑(2026-05-29 codify;2026-06-05 二修,官方 docs 多源 + 對抗稽核三證)

## Rule 1 — Netlify 免費密碼 = Edge Function Basic Auth(Dashboard / _headers 都是 Pro)

方案與價格是 2026-06-05 讀官方文件的結果;要改這一段、或要照它做付費決定之前先重查【AI 推導 2026-12-23】。

| 方法 | 方案 | 來源 |
|---|---|---|
| **Edge Function 自做 Basic Auth** | **免費** | `docs.netlify.com/prompt-templates/netlify/password-protect-a-page/` |
| Dashboard「Password protection」開關 | **Pro $20/mo** | `docs.netlify.com/manage/security/secure-access-to-sites/password-protection/`「available on all Pro plans」 |
| `_headers` / netlify.toml `Basic-Auth` header | **Pro $20/mo,且不套用到 edge function** | `docs.netlify.com/.../basic-authentication-with-custom-http-headers/`「available on all Pro and Enterprise plans」+ `docs.netlify.com/build/edge-functions/limits/` |

- **範本已內建**:`template/ds-product-template/netlify/edge-functions/basic-auth.ts` + `netlify.toml` 的 `[[edge_functions]]` path="/*"。讀 Netlify 環境變數 `STORYBOOK_BASIC_AUTH`(`user:pass`,多組用空格分隔;帳號密碼不可空白或含空格):沒設或格式錯 → 503,帳密沒帶或不對 → 401 跳瀏覽器帳密視窗,對了才放行。
- **使用端怎麼設**:Netlify Dashboard **Add new project → Import an existing project → GitHub** 連 repo,再到 Project configuration → Environment variables 加 `STORYBOOK_BASIC_AUTH` = `user:password`,下次部署生效。帳密只存 Netlify,不進 Git。`npm run setup:netlify` 只做唯讀診斷:印 `NETLIFY-CLI-AUTO-INSTALL-BLOCKED-001` 與 Dashboard 流程後 exit 2,不代表設好了。
- **Netlify CLI 不准裝(2026-07-22)**:已審查的 `netlify-cli@26.2.0` 還有 **5 high-severity findings**,禁止全域安裝、自動下載 runner、預裝後自動呼叫,也禁宣稱安全。新候選版同時滿足 exact version + immutable lock + canonical registry integrity + scripts disabled + signature verification + **0 high** + 直接 regression tests + reviewed propagation,才能經 PR 解除;在那之前 Dashboard 是地端、Codespaces 與雲端代理唯一受支援的設定路徑。
- **免費額度是硬上限**:edge function 每月 1,000,000 次,超了那個月停站、不會被扣錢;`.netlify.app` 預設網址直接生效。
- **不選的替代方案**:Netlify Identity(沒有被淘汰,2026-02-19 官方撤回淘汰公告;但它是完整註冊登入系統,只要一個密碼是殺雞用牛刀)、Cloudflare Access(免費 ≤50 人,但要自訂網域、不保護裸 `.netlify.app`)、StatiCrypt(前端解密,不是伺服器強制)。
- **永久禁寫**(setup script / README / provider adapter / 稽核維度都算):「`_headers` Basic-Auth 免費」「Dashboard Basic Password 免費 / free-tier 唯一可用」「Netlify Identity 已 deprecated」、build-time 寫 `_headers` 的做法(舊 `scripts/inject-basic-auth.mjs` 檔案已不存在)。2026-05-29 兩度講錯,2026-06-05 user「仔細查查研究」才查清。

## Rule 2 — 雲端主路徑 = Git-connected certified sandbox(不是綁死單一 provider)

**User 工作流 verbatim 2026-05-29**:「我們的工作流程就是用 claude code 直接連去 repo 進行各種增刪改,然後要可以部署出來讓人驗證,驗證完成之後再推去 main」

在 compatibility matrix 對該 target 取得 target-bound certification 的 provider,透過使用者授權的 GitHub integration 把 repo clone 到 ephemeral sandbox,跑同一份 hard gate,再把變更送回 GitHub。native hooks / skills 只是早期回饋,不能取代 protected GitHub gate。不需 Codespaces 也不需本地 IDE;Codespaces 是備援(`template/ds-product-template/.devcontainer/`)。沒認證的新 provider 先走認證流程,不能沿用別家的認證。

## 兩個 repo 都全雲端可操作 = clone-on-demand

**User directive(2026-05-29 verbatim)**:「這兩個 repo 也都要能夠支援全雲端操作」。被問「能操作 X repo 嗎」→ 先確認該 target / provider 的認證與授權,再 clone 下來做;各 repo 自帶 `netlify.toml` + workflows,推送會觸發各自部署。「現在沒 checkout」不是能力邊界,也不把某台機器的帳號 / token / scope 寫成跨環境的授權。

## ⚠️ /tmp scratchpad 的壽命:約 4 天沒修改就被系統清掉(2026-10-06 錨)

macOS 會刪掉 `/private/tmp` 底下約 4 天沒修改的檔(2026-12-13 實測;一直在讀的 `.git/HEAD` 也被刪,只讀不改救不了),目錄殼留著,所以 `ls` 看起來還在。只要東西放在那裡就會發生,不限停工:2026-10-01 → 10-06、10-07 → 10-13 兩次停擺各丟一批已驗證的工作(第二次丟的是已 commit、沒 push 的);2026-12-13 沒停工,工作簽出連 `.git/HEAD` 與 2103 個受版控檔都被刪。

**規則**:
1. 每段工作完成**當下**推上 PR 分支;多包一起跑時照 `packages/design-system/ds-canonical/rules/work-process.md`「合回點」的時機推,等的時候先照第 2 點另存。驗證通過的批次**當天**整合進唯一工作分支。scratch clone 裡的 commit 不算保存。
2. 補丁另存一份在 /tmp 以外的持久位置(repo 工作目錄下不進版控的 `tmp/work-*`);預期停工超過 1 天(額度、等 user)前,先把每份副本的 diff 存成補丁推到分支。
3. 研究結論必落在 repo 的正本,或 provider 的持久 workflow 紀錄(可重建、不是正本;不在 /tmp);/tmp 的來源快取與截圖視為可拋,交付用的對照圖立刻 SendUserFile 或放進 repo 可寫區。
4. 同時派幾條照 `feedback_orchestration_verify_before_scale.md` 的上限與負載門檻;那裡沒有條數時,平行工作線最多 2–3 條,不把額度燒到所有線同時停在 /tmp。

**已經被清掉時的救法**:(a) `.git/HEAD` 不見就寫回一行 `ref: refs/heads/<分支>`;(b) `git ls-files -d -z | git checkout-index -z --stdin`(只補缺、不覆蓋);(c) `npm ci --cache "$TMPDIR/npm-cache"`;(d) 預防再被清 = 對修改時間超過 1 天的檔 `touch -c`。`.git/config` 被刪時推送改帶完整遠端網址;沙箱鎖住的 `.git/config`、`.git/worktrees/*` 與 generated adapter(`.claude/{skills,agents,settings.json}`)補不回,只影響之後直接在這個資料夾開的新 session。

## 交預覽連結給 user 之前必驗它是不是這個 commit(2026-09-11)

**規則正本** = `packages/design-system/ds-canonical/references/engineering-check-rules.md`「畫面基準與預覽」;檢查 = `scripts/tools/verify-preview-head.mjs --wait=600`(拿線上的 `storybook-static/build-info.json` 比 HEAD),推送後 `inject_deploy_url_after_push.sh` 會提醒。

**為什麼**:user 依我給的連結回報「還是非常卡頓」,那份預覽落後兩個 commit,測的不是修過的東西;chunk 檔名 hash 不能當身分(同原始碼、不同環境 build 出來就不同)。
