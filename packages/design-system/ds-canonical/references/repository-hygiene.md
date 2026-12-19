# Repository hygiene canonical

Repository hygiene is part of a full/deep audit. It is separate from
`/knowledge-prune`:knowledge-prune owns governance knowledge only, while this check owns the
repository's complete folder/file topology.

## Required inventory

For every repository in scope, enumerate the Git worktree with
`git ls-files --cached --others --exclude-standard`. Classify by declared home instead of judging
files from names alone:

1. active source/authority;
2. generated provider or release projection;
3. fixture/baseline;
4. archive/evidence;
5. future-reserved asset with a policy declaration that names all four required fields: owner,
   concrete purpose, activation condition, and review/expiry lifecycle;
6. transient junk.

Only class 6 is automatically removable. Classes 2-5 are not redundancy. A zero-reference grep
is evidence, not deletion authority:dynamic entrypoints, package exports, workflow paths,
fixtures, templates, compatibility projections, and explicitly future-planned consumers must be
checked first.

"Future use" by itself is not a classification. A class-5 exemption exists only when
`repository-hygiene-policy.json` binds the exact path prefix to:

1. an existing repository-relative canonical owner;
2. a concrete retained purpose (not "maybe useful", `TBD`, or a generic parking area);
3. a concrete activation condition that names the evidence/authority which would turn the asset
   into active work; and
4. a machine-checkable `review-by` or `expire-on` date plus the fail-closed lapse action
   `reclassify-or-remove`.

Missing any field means the asset cannot use the future-reserved exemption and must be classified
by its current role. Passing the four-field contract is necessary, not permission to keep unrelated
temporary/editor junk. On the lifecycle date the invariant fails until the declaration is reviewed,
renewed with evidence, activated, or removed.

## Mechanical core

`packages/design-system/ds-canonical/references/repository-hygiene-policy.json` is the topology
and exception SSOT. `node scripts/gates/static/repository-hygiene-invariant.mjs --profile=authority --check`(DS repo 專用:這支閘、本節點名的分類檔與發版狀態指令,使用端都沒有,政策檔寫的也是 DS repo 的版面;使用端照上面「Required inventory」的六類與四欄位契約,把 `git ls-files --cached --others --exclude-standard` 的輸出逐條對下面 R1–R4 手動判,結果與數量寫進稽核報告)
enforces (rule ids as reported by the script):

- R2: every top-level home has a declared purpose(authority profile 的頂層用途只住
  `infra/governance/protected-root-classification.json`(DS repo 專用;使用端在稽核報告逐一寫頂層資料夾的用途)的 `repositoryAreas`,政策檔不再寫第二份);
- R1: temporary/editor/OS artifacts are not repository content;
- R3: every tracked symlink and target is declared;
- R4: exact-content duplicates outside generated/fixture/baseline/archive homes are rejected unless
  a narrow path-set exception has a reason(authority:生成物由分類檔判,不再用寬的路徑前綴整片略過;
  每一組宣告都帶 `reviewBy`,日期一到就紅,已不再重複的宣告也紅).
- every future-reserved prefix satisfies the four-field contract, has a present canonical owner,
  and has not crossed its review/expiry date.

### Information architecture(BL-315,authority profile)

全 repo 的封閉分類與 charter 只住 `infra/governance/protected-root-classification.json`(DS repo 專用;本段 R5–R10 是 DS repo 的 authority profile,使用端照本節開頭的手動盤點即可)的
`repositoryAreas`(與 protected roots 同一份檔,不另開第二份分類)。charter 寫在那裡、不寫在各資料夾
README:第二層有一半是生成視圖 / provider 目錄,放不了手寫 README,而且閘要讀得到。同一支閘再加:

- R5:每個第一層(資料夾與檔)與第二層資料夾都有一筆 charter(收什麼 / 不收什麼 / 類別);未分類的路徑、
  對不到任何路徑的 charter 都紅並指名。
- R6:每個檔要嘛被別的正本 / 手寫檔引用(完整路徑、路徑尾段、全 repo 唯一的檔名、import —— 相對路徑與
  repo 內每份 `tsconfig*.json` 的 `paths` 別名,讀設定不寫死;Vite 別名必須與它一致型別檢查才過),要嘛是
  build graph 的生成物,要嘛被 `conventions` 或該區 charter 的 `purposeGlobs` 寫明用途;其餘是孤兒,
  必須登記在 `findings`(kind=orphan,附處理方式與 `expiresOn`)。不算引用的:證據紀錄 / 封存(non-authority)、
  分類檔自己、`repositoryAreas.ledgers` 列的登記帳(待辦正本 `governance/backlog/items.json` 與生成的
  `user-view.md`)—— 帳上寫到一條路徑是在記「要處理它」,不是在用它;否則把孤兒登記進待辦就讓它不再是孤兒。
  已不再是孤兒的登記也紅。
- R7:一區裡同時有生成物與正本 / 手寫檔 = 混住,必須登記(kind=mixed)。
- R8:charter 的 `review`、findings 的 `expiresOn`、重複群組的 `reviewBy` 日期一到就紅 —— 留下的每一筆都有
  讀者,不是凍結名單。`--now=YYYY-MM-DD` 釘住今天(配對測試證明過期判定只看日期);`--list` 逐筆列出。
- R9:一個資料夾直接放的非生成檔超過 200 個就紅,除非它的 charter 帶 `review` 到期日(分子資料夾排定中的
  暫時豁免;0.1.0-beta.161 定這條時唯一靠它的是 `scripts/`,0.1.0-beta.162 分完子資料夾後拿掉,現在沒有資料夾
  靠這個豁免)。200 的依據:定這條時除 `scripts/`(749)外最大的是 145 張視覺基線,留成長空間又遠低於 `scripts/`。
- R10(BL-412):追蹤 / 未忽略的文字檔不准有本機家目錄絕對路徑(`/Users/<帳號>/`、`/home/<帳號>/`、
  `C:\Users\<帳號>\`;公開 repo,路徑帶帳號名與雲端硬碟資料夾名)—— 換 repo 相對路徑或 `<佔位>`。佔位帳號名
  登記在政策檔 `developerHomePaths.placeholderUsers`;共用檔要等合回點套草稿才清的,登記 `pendingRemovals`
  (附到期日;到期、或檔裡已沒有字面都紅)。字面與 `check-provider-neutral-ssot-residue.mjs` 同一個(配對測試逐字比)。
- 引用索引只讀 4 MiB 以下的文字檔(更大的是資料或產物,不當引用來源)。
- 到期前 30 天起在 release:status 列為快到期(只印、不紅;同 exemption-expiry 的提醒窗)。
- 數量(未分類 / 孤兒 / 混住 / 擠成一層 / 重複 / 工作樹未追蹤 / 到期)印在 `npm run release:status`(DS repo 專用;使用端寫進稽核報告)防線健康,
  發現鍵 `defense-health/repository-ia/<規則>:<對象>`。

「容易查找、看懂」現在靠什麼(照實寫,不說成已有檢查):

- 機械面只有三個:R5 逼每一區都有 charter(`accepts` 就是「找什麼來這裡」那一句,必填)、R6 逼每個檔
  被引用或寫明用途、R9 擋「全部平放在一層」(`scripts/` 已在 0.1.0-beta.162 分子資料夾,不再豁免)。
  `scripts/` 另有第四個:住戶符合子資料夾 charter 由 `scripts/gates/static/script-placement-invariant.mjs`(DS repo 專用;使用端沒有這套子資料夾分類,略過)逐檔判
  (閘 / 測試 / 工具 / 產生器 / 資料從檔案本身與執行面推出,判定 `scripts/lib/script-placement.mjs`,DS repo 專用;寫入當下
  `enforce_home_charter.sh` 用同一支擋第一層放檔與放錯子資料夾)。
- 沒有機械面、只靠 charter 文字與人讀的:`scripts/` 以外的住戶是否真的符合 charter 的收 / 不收(`rejects` 只驗有寫)、
  檔名看不看得懂、同一種用途是否分住兩處(內容不同所以 R4 抓不到)。0.1.0-beta.162(BL-315)看過的兩對:
  `.claude/benchmarks` 是退役的 provider 快取舊版,刪掉、只留 `governance/benchmarks`(DS repo 專用;使用端沒有這兩對資料夾,略過);
  `generated/governance`(DS repo 專用;build graph 步驟的計數 / 矩陣,也是 Claude plugin 執行期根目錄)與 `governance/generated`(DS repo 專用;治理編譯器的輸出,
  由 lock 整包封存、多一個檔就紅)用途不同、各有外部契約,留兩處,兩邊 charter 的收 / 不收互相指名對方。
- 評估過但不做:另加必填「找什麼來這裡」欄 —— 與 `accepts` 同一句話,加了是第二份;
  「住戶符合 charter」要逐檔判語意,沒有便宜的判法。

Exceptions must be path-bound and explain the retained role. Blanket filename or directory
exceptions are forbidden. Future-reserved declarations are narrow classification exemptions, not
an alternate archive or backlog; an undeclared or incomplete "future use" claim fails closed.

## Judgment layer

After the mechanical gate, inspect ambiguous files and homes against package exports, npm scripts,
workflow references, story globs, test discovery, ownership manifests, and `rg` references. Prefer
moving a valid file into its owning home over deleting it. Remove only high-confidence junk;
preserve future-use material only when the four-field declaration is complete and current.

Ignored local caches/builds (`node_modules`, `dist`, `storybook-static`, reference media) are not
Git repository content. Report their size separately when local disk hygiene is in scope, but do
not make a portable deep-audit receipt depend on machine-specific ignored state. OS junk such as
`.DS_Store` may be removed locally with a recoverable operation.

### Local worktree lifecycle

A full/deep audit also enumerates `git worktree list --porcelain` for every observed repository.
This is machine-local hygiene, not a portable source gate. Classify each linked worktree before
cleanup:

- preserve the current worktree, every dirty worktree, and every branch whose remote work is open
  or unmerged;
- a clean worktree whose exact commit is already merged may be moved out recoverably, after which
  `git worktree prune` may remove only the now-missing registration;
- preserve untracked release/debug artifacts together with the recoverable worktree move unless
  their owning retention policy independently proves them disposable;
- never delete a branch merely to make the worktree list shorter.

Report active and reclaimed worktrees separately. Missing GitHub/network readback makes merge
status **unobserved** and therefore preserves the worktree.

Git-local audit/review state below `<absolute-git-dir>/governance-runtime/evidence/` is also outside
the Git inventory, but a full/deep audit must classify it under
[runtime evidence retention canonical](runtime-evidence-retention.md). Preserve current active,
live-referenced, genuine-review, and unexpired-receipt closure; reclaim only complete unreferenced
blocked/failed/stale runs. Never use repository duplicate rules to delete part of an evidence CAS.

Run the same classification for every locally available registered repository. A repository that
is unavailable in the current runtime is **unobserved**, never PASS; its repo-local audit/release
gate remains the authority.

## World-class benchmark(M8/M22;2026-08-04 backfill — canonical 制定時漏做,本節補齊)

| System | Convention(verbatim/paraphrase) | Source | Status |
|---|---|---|---|
| Turborepo | `apps/` for applications and services、`packages/` for libraries and tooling;「Turborepo does not support nested packages like `apps/**` or `packages/**`」(flat nesting only);每 package 自帶 `package.json` 成獨立小專案;「If you ever find yourself writing `../` to get from one package to another, you likely have an opportunity to re-think your approach」 | github.com/vercel/turborepo `apps/docs/content/docs/crafting-your-repository/structuring-a-repository.mdx` | VERIFIED(raw 實取) |
| Carbon | monorepo(Yarn workspaces + Lerna);元件住 `packages/react/src/components` 每元件一資料夾、樣式住 `packages/styles/scss/components`;快取產物不入 repo(「You do not need to commit any `.yarn/cache` tarballs」,non-committed cache strategy) | github.com/carbon-design-system/carbon `docs/developer-handbook.md` | VERIFIED(raw 實取) |
| Nx | 「common convention … separating applications from packages(shared libraries)」;`libs/`/`packages/` 皆可,分組依 scope(所屬 app 或 app 內區塊);structure 可自訂但「good to have a plan in place」 | nx.dev/docs/concepts/decisions/folder-structure | search-only confidence(nx.dev 不在網域白名單,依官方頁搜尋摘要;maintainer 於 nrwl/nx discussion #16184 未表態單一命名) |

**對照結論**:本 repo 的 R1-R4(見「Mechanical core」)+ future-reserved 契約與三家一致或更嚴——`apps/`+`packages/` 頂層分家(Turborepo/Nx 同構)、每 package 自為 project(Turborepo 同構)、生成/快取產物不入 tracked tree 或以 generated 家分類(Carbon non-committed cache 同構,本 repo 更進一步:generated 家有 drift check)。三家皆**無**「未來保留檔案」的機械契約——本 repo 的四欄位 future-reserved 契約(owner/用途/啟用條件/複審期限,逾期 fail-closed)為超出業界基線的自有強化,屬 justified 差異而非 drift。
