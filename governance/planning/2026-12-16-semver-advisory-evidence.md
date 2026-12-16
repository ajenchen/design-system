<!-- Authority/status: governance/planning/registry.json -->
# semver 通報 GHSA-rfgr-cjwv-66j6 逐則證據(2026-12-16,DS PR #199 / 0.1.0-beta.167)

本檔是 `scripts/lib/governance-dependency-bootstrap.mjs` 的 `SEMVER_ADVISORY_DISPOSITIONS` 那一列,以及 npm 那筆 metavulnerability 多一個 `semver` 根的證據住處。產生長範圍字串的程式與假 registry **不進 repo**;下面只寫方法、輸入特徵、指令、結果與腳本的 sha256(腳本留在本包 scratchpad)。

## 事件
- PR #199 的 CI(run 49678596793,head 2cdac9d0)19 個 job 全停在 `npm run setup:dependencies`:`npm audit npm metavulnerability differs from the verified tar overlay closure(severity=high range=* nodes=node_modules/npm effects=<none> via=@npmcli/arborist|@npmcli/config|@npmcli/map-workspaces|@npmcli/metavuln-calculator|@sigstore/tuf|glob)`。
- 上一輪 4d02350f(2026-12-15T21:19Z 開跑)同一步通過、鎖檔這一版只改版號 → 外部變化。
- 上游(GitHub advisory API `/advisories/GHSA-rfgr-cjwv-66j6`,2026-12-16 讀回):2026-12-15T21:16:58Z 發布,moderate,CVSS 3.1 `AV:L/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H`(6.2);受影響 `< 5.7.3`、`>= 6.0.0, < 6.3.2`、`>= 7.0.0, < 7.8.6`,各修在 5.7.3 / 6.3.2 / 7.8.6。通報原文:範圍字串含一長串 `v` 或 `=` 時解析時間隨長度平方成長,影響是 DoS;只有把不受信任的範圍字串、不設長度上限地交給 `new Range()` / `validRange()` / `satisfies()` / `maxSatisfying()` / `minSatisfying()` 的應用受影響。
- 打到的只有 npm 11.19.0 內建的 `node_modules/npm/node_modules/semver`(7.8.5)。專案自己樹上的 semver 是 7.8.6 與 6.3.2(`package-lock.json` 的 `node_modules/semver` 等 7 個節點),不在範圍。7.8.5 → 7.8.6 的程式差異只有一處:`classes/range.js` 的 `range.replace(re[t.COMPARATORTRIM], comparatorTrimReplace)` 換成逐字掃描的 `internal/trim-comparator-whitespace.js`(兩份 node_modules 逐檔 `diff -r` 讀回)。

## CI 形狀(為什麼不是 32 個名字)
派工單附的本機報告(48 筆、每一筆 range 都是空字串、npm 那筆 via 32 個名字)是**量具失效**的形狀,不是 CI 的形狀:

| 讀法(治理版 npm 11.19.0,`audit --audit-level=high --json --package-lock-only --registry=https://registry.npmjs.org/`,對 2cdac9d0 鎖檔) | 筆數 | range | npm 那筆 via | sha256(報告) |
|---|---|---|---|---|
| `--cache=<全新可寫目錄>` | 25(moderate 20 / high 5) | 照常(npm 那筆 `*`) | 14 + `semver` = 15 | `b17abbd8…9e` |
| `--cache=<一個一般檔案底下的路徑>`(快取寫不進去) | 48(moderate 31 / high 17) | 全部空字串 | 32 | `c415f42b…20` |
| 派工單附的報告 | 48 | 全部空字串 | 32 | `c415f42b…20`(與上一列逐位元組相同) |

- 成因(讀 npm 內建 `@npmcli/metavuln-calculator/lib/advisory.js`):快取寫不進去時 packument 讀不到,`versions` 是空陣列;`[_testSpec]` 對空的版本清單直接回「受影響」(:293–306),所以每個相依 semver 的內建套件都被算成 metavulnerability(@npmcli/fs、cacache、make-fetch-happen…),`simplifyRange` 對空清單回空字串。
- CI 的 closed 安裝每次是全新可寫快取,形狀 = 第一列。三個獨立的佐證:(1) CI 那一句的前 6 個 via 名字依 npm 的排序規則接在 `@npmcli/arborist`、`@npmcli/config` 之後是 `@npmcli/map-workspaces`,32 個名字的那份第三個會是 `@npmcli/fs`;(2) npm audit 的 JSON 依名字排序、閘依序判,CI 停在 npm 那筆 = 排在 npm 前面的每一筆都過了,32 名字形狀裡排在前面的 `@npmcli/agent`、`@npmcli/fs`、`cacache`、`node-gyp` 會先被擋;(3) 把第一列的形狀(`scripts/tests/test-setup-governance.mjs` 的 `dec16` 夾具)餵給**修改前**的判定(把本包的 semver 根拿掉),印出的那一句與 CI 逐字相同(見「對照組」)。
- 所以 npm 那筆 (B) 的 via 是原本 14 個 + `semver`,不是 32 個;semver 那筆的 effects 只有 `npm`(npm 自己 bundle semver,registry 對 bundle 的相依只看範圍交集;其餘內建套件宣告的 semver 範圍都容得下 7.8.6,不算受影響)。派工單第 2 點「18 個新進封閉集合的內建套件」在 CI 形狀裡不存在,沒有加進封閉集合。空字串 range 照舊由 `metavulnerabilityRangeCovers` 擋(`npm audit range must be a non-empty string`),測試有一格證明。

## 逐則實跑
環境:本機 macOS、Node 24.14.0(與 `.node-version` 同)、治理版 npm 11.19.0(本 repo `node_modules/npm`,內建 semver 7.8.5;正式 setup 用的 verified runtime 是同一版的 tarball,semver 相同)。全部不連外網:假套件是本機 `file:` tarball,需要 registry 的一格用只聽 127.0.0.1 的假 registry。長字串 = `"^1.0.0 " + "v" × N`(相依範圍)與 `">=18 " + "v" × N`(engines.node);短字串 = `^1.0.0` / `>=18`。這種長字串在 loose 解析下仍是合法範圍(多出來的 `v…` 那段被丟掉),套件照常安裝。

腳本(scratchpad,不進 repo):`mk-fixture.sh`(造 root → dep-b / evil 兩個 file: tarball 的專案,sha256 `41ad3164…4bce`)、`timed.sh`(隔離 HOME / npmrc / 快取後計時,`6bdd0a84…516b`)、`mock-registry.cjs`(回一則假通報 dep-b `<2.0.0`,供應 dep-b / evil 的 packument,evil 對 dep-b 的範圍可長可短,`d272c4f6…ce3b`)。超過 1 分鐘的批次照 work-process.md「重檢查排隊」拿號排隊。

**E0 解析本身**(`node <semver>/bin/semver.js -r "<^1.0.0 + v×N>" 1.0.0`,同一字串兩個版本):

| N | 7.8.5(npm 內建) | 7.8.6(根樹 storybook 底下那份) |
|---|---|---|
| 1,000 | 0.07 s | 0.07 s |
| 16,000 | 0.91 s | 0.07 s |
| 32,000 | 3.27 s | 0.07 s |
| 64,000 | 12.89 s | 0.07 s |

**E1–E5 治理版 npm 的實際指令**(長 = N 40,000,範圍字串 40,007 字):

| 格 | 指令 | 短 | 長 | 換成 semver 7.8.6 的同一份 npm(長) |
|---|---|---|---|---|
| 新解析(升級交易 / 全新安裝的同一條路) | `install --package-lock-only --offline --ignore-scripts --legacy-peer-deps` | 0.30 s | 10.27 s(N 20,000:2.76 s) | 0.34 s |
| setup 第 1 步 | `ci --offline --ignore-scripts --legacy-peer-deps --no-audit --no-fund` | 0.25 s | 10.27 s(N 20,000:2.75 s) | 0.25 s |
| setup 第 2 步 | `audit signatures --registry=http://127.0.0.1:9/`(讀完樹才連線失敗,兩邊結束碼都是 1) | 0.30 s | 5.26 s | 0.25 s |
| setup 第 3 步,鎖檔那條 | `audit --audit-level=high --json`,假 registry 的 packument 短、鎖檔長 | 0.26 s | 0.26 s | — |
| setup 第 3 步,packument 那條 | 同上,假 registry 的 packument 長(鎖檔短 / 長都一樣) | 0.26 s | 5.32 s | 0.26 s |
| 打包 | `pack --dry-run`(專案已裝長範圍的 evil) | 0.25 s | 0.23 s | — |

- 「換成 7.8.6」= 把本 repo 的 `node_modules/npm` 複製到 scratchpad,只把它的 `node_modules/semver` 換成根樹 storybook 底下的 7.8.6(其餘位元組不動)。同一份輸入在 7.8.6 上回到短字串的時間 → 多出來的時間就是 7.8.5 的範圍解析。
- 平方成長:N 20,000 → 40,000,`ci` 從 2.75 s 到 10.27 s(3.7 倍)。一次解析約 5 s(40,000 字);夾具有兩個長字串(相依範圍與 engines),`ci` / `install` 兩個都解(約 10 s),`audit signatures` 與 `audit` 的 packument 那條各解一個(約 5 s)。
- 第 3 步鎖檔那條:metavuln-calculator 先用 packument 裡那一版的相依範圍判並記憶,鎖檔的範圍沒有再解(`advisory.js:210–222` 的 `testVersion` 與 `_versionVulnMemo`);packument 那條打得到。

## 我們的用法逐條
| 用法 | 攻擊者可控的範圍字串進得來嗎 | 實跑 |
|---|---|---|
| setup:dependencies `npm ci` | 鎖檔記的每個套件的 `dependencies` / `engines` 抄自套件作者的 package.json;第三方作者發一版帶長範圍、經升級進鎖檔就會被解 | 打得到(E1) |
| setup:dependencies `npm audit signatures` | 同上(讀樹時解) | 打得到(E1) |
| setup:dependencies `npm audit` | registry / 鏡像供應的 packument(受影響套件的相依者每一版的相依範圍) | 打得到(E1) |
| 共用安裝驗證 / 升級交易(全新專案從 registry 解析) | 同一條新解析路:相依者的 manifest 範圍與 engines | 打得到(E1 `install`) |
| pack / publish | 只讀我們自己的 package.json,不讀樹 | 打不到(E1 `pack`) |
| overrides、CLI 參數 | 我們自己 repo 的檔、閘寫死的 argv | 不是攻擊者可控 |
| 長度上限 | npm、npm-package-arg、arborist、npm-install-checks 都沒有對範圍字串設上限(80 KB 的 package.json 照常安裝,只多一則 EBADENGINE 警告) | 無上限 |

## 判定:accepted-risk(打得到)
- 依 `TAR_ADVISORY_DISPOSITIONS` 上方的兩類:我們的用法有攻擊者可控、無長度上限的範圍字串進 7.8.5 的範圍解析 → 不是 exposure-0。
- 曝險:只吃 CPU(DoS),不寫檔、不執行程式、不改安裝結果;平方成長,約 40,000 字一次解析 5 s,要讓 setup 的單一步驟超過 15 分鐘逾時要數十萬字;逾時 = fail closed。攻擊者要先站上供應鏈位置(發一版會進我們鎖檔的套件,或控制 registry / 鏡像),而鎖檔差異裡會出現一行數十 KB 的範圍字串。
- 修正:治理版 npm 換成內建 semver ≥ 7.8.6 的版本(npm 11.21.3 / 12.2.3 內建 7.8.6,協調者 unpkg 讀回)。下游最早在 167 → 168 才換得到 npm(升級交易只對齊 overrides 與修補層釘版,不對齊 `devDependencies.npm`),所以 167 出貨的閘仍要接受 11.19.0 內建的 7.8.5。
- 到期日建議 2027-01-06:換 npm 排 0.1.0-beta.168;近幾版一般發版間隔 2–6 天(158 12-02、160 12-06、161 12-07、162 12-13、163 12-14、164 / 166 12-15),168 估 12-23 前發布,下游的 168 升級 PR 再留約兩週。刻意不與 tar 那幾列(2027-01-13)同一天:目標缺口 G-15「例外名單的到期日是同一天,到時會一起卡住發版」。
- user 原話:2026-12-16「同意」(DS 0.1.0-beta.167 session ad1ba21e,回覆協調者提案;提案全文逐字在 `SEMVER_ADVISORY_DISPOSITIONS` 那一列的 `quoteSource`)。回填前那一列的原話空著,閘照設計擋在 `awaiting-user-decision`(AI 不得代填)。
- 撤回條件:下游與 DS 都換成內建 semver ≥ 7.8.6 的 npm 後,報告不再有 semver 那筆,移除這一列;若上游把嚴重度調成 high、改範圍、或出現新的一則,閘照擋,重新逐則實跑。

## 共用安裝驗證對照組 (a) 不納入 semver
`registry-install-runner.mjs` 的對照組 (a) 前提是「每一列放行列在候選建出的全新專案上都會被報出」(拿掉就紅、逐列指名)。tar 的列對每一版範本 npm 都成立(修補層兩個節點都在);semver 這一列在 168 換 npm 之後,全新專案(新範本的 npm 內建 7.8.6)就不會再報出,但這一列要留給還在 11.19.0 的下游 —— 放進 (a) 會讓 168 的對照組在「拿掉也不紅」上儀器失效。這一列是否真的在承重,改由 `test-setup-governance.mjs` 的「拿掉 semver 那列必擋並指名」那一格證明。

## 對照組(閘)
`scripts/tests/test-setup-governance.mjs` 以 `dec16`(上面第一列的 25 筆形狀,semver 那筆與 npm 的 via 逐字取自報告)兩面對照(這一段 36 個斷言,其中 2 個驗夾具本身的筆數與名字數);另把閘逐處弄壞各跑一次,共 8 處、每處都紅(scratchpad 內暫改、跑完逐位元組還原):

| 弄壞的地方 | 結果 |
|---|---|
| npm 那筆不加 semver 根 | 紅,訊息與 CI 那一句逐字相同 |
| 拿掉 semver 分支 | 紅:`unremediated high/moderate finding:semver(severity=moderate range=7.0.0 - 7.8.5 …)` |
| semver 逐則判不擋 | 紅:「正式常數 user 原話空著必擋」那格(回填原話前的那一輪) |
| semver 節點放寬到含根樹 | 紅:「根樹 node_modules/semver 帶這則必擋」那格 |
| 不檢查 user 原話 | 紅:「accepted-risk 原話空白必擋」那格 |
| 不檢查到期(回填原話後) | 紅:「正式常數過期隔天必須擋下全部 14 則 accepted-risk」那格(tar 與 semver 共用同一支判定) |
| 正式列嚴重度改 high(回填原話後) | 紅:「正式常數(已填原話)到期前必須放行」那格,`drifted:…GHSA-rfgr-cjwv-66j6(source=1253088 severity=moderate)` |
| 拿掉通報範圍比對(judgeSemverAdvisory 的 range 逐字比;規格核對必修 1 補) | 紅:「semver 通報範圍改必擋並指名」那格 |

## BL-582:換 npm 11.21.3 後的實跑形狀
0.1.0-beta.167(user 2026-12-16「那直接做一做好了」)。DS 自己的治理版 npm 換成 11.21.3;消費端契約(`product-provider-wiring.json` 的 `executionRuntime.exactNpmVersion`、範本 `package.json` 的 `devDependencies.npm`、升級收據 schema 的 toolchain npm)本版仍是 11.19.0,下一版才換。上面「撤回條件」的這一列照舊留著。

**選 11.21.3 不選 12.2.3**(registry `https://registry.npmjs.org/npm/<版號>` 2026-12-16 讀回):12.2.3 的 `engines.node` 是 `^22.22.2 || ^24.15.0 || >=26.0.0`,不含 `.node-version` 的 24.14.0,也不含消費端契約最低 22.13.0(`product-provider-wiring.json:8`);11.21.3 是 `^20.17.0 || >=22.9.0`,兩者都在內,`dependencies.semver` 為 `^7.8.6`(內建 7.8.6)。

**為什麼消費端契約本版不換**:下游 166 → 167 由 166 的程式執行。166 的 `alignTemplateSecurityPins` 只對齊 `npm-runtime-*-patch`(`v0.1.0-beta.166:scripts/verify-upgrade-evidence.mjs:193`),不動 `devDependencies.npm`;交易後段的 `validateInstalledForkCorpus`(呼叫處 `:990`、`sync-all.mjs:2497`)逐字比 `package.json` / 鎖檔的 npm = 目標版 `executionRuntime.exactNpmVersion`(`v0.1.0-beta.166:scripts/refresh-fork-launchers.mjs:1246–1252`)。167 若把契約換成 11.21.3,下游這一次升級必擋在那一步。167 的程式起,`devDependencies.npm` 照修補層同一條規則跟範本(`scripts/verify-upgrade-evidence.mjs:157–165`、`:200`),目標 npm 必須在執行中程式的認證清單內;所以最早 167 → 168 換。跳版升級(例 165 → 168)仍由舊程式執行而會擋,升級政策本來就要求逐版。

**兩版都認證**:`scripts/lib/verified-exact-npm-runtime.mjs:79–90` 的 `NPM_RUNTIME_CURRENT_NPM_VERSION`(11.21.3)+ `NPM_RUNTIME_HISTORICAL_NPM_VERSIONS`(11.19.0),各自的內建原裝版本(修補層前像)查表:11.21.3 → brace-expansion 5.0.12 / tar 7.5.22;11.19.0 → 5.0.7 / 7.5.19(兩份 tarball 解開讀 `node_modules/{brace-expansion,tar}/package.json`)。不在表上的 npm → `npm security overlay is not certified for this exact npm version`。

**實跑**:治理版 npm `audit --audit-level=high --json --package-lock-only --registry=https://registry.npmjs.org/ --cache=<全新可寫目錄>`(與上面「CI 形狀」第一列同一讀法),本機 macOS、Node 24.14.0。

| 讀法 | 筆數 | npm 那筆 range | npm 那筆 via | sha256(報告) |
|---|---|---|---|---|
| npm 11.21.3 對本包鎖檔 | 20(moderate 18 / high 2) | `7.21.0 - 8.5.4 \|\| 8.19.0 - 8.19.2 \|\| >=9.0.0-pre.0` | 14(不含 `semver`) | `de24a9e2…9cca` |
| npm 11.19.0 對基底 7d512f1e 鎖檔 | 25(moderate 20 / high 5) | `*` | 14 + `semver` = 15 | `03300b9f…74cf` |

- 換版後消失的 5 筆:`brace-expansion`、`ip-address`、`postcss-selector-parser`、`semver`、`undici`(11.21.3 內建版本已是修正版:brace-expansion 5.0.12、ip-address 10.7.5、postcss-selector-parser 7.1.6、semver 7.8.6、undici 6.29.1)。`tar` 那筆少了 GHSA-r292-9mhp-454m(範圍 `<=7.5.20`,內建 7.5.22 已不在內);其餘各筆只差 `fixAvailable`。
- 以正式常數判定(scratchpad `eval213.mjs`,sha256 `dbc86e93…47c5`,不進 repo;收據 npmVersion 照報告那一版):11.21.3 報告 PASS、remediated 20 筆、不含 semver;11.19.0 報告 PASS、25 筆、含 semver(這一列仍承重)。
- 這兩種形狀進 `scripts/tests/test-setup-governance.mjs` 的 BL-582 段(`npm213` 夾具),另有兩面:收據 npm 為未認證的 11.20.0 或缺 → 擋;npm 那筆範圍 `7.21.0 - 11.19.0` 對收據 11.19.0 放行、對 11.21.3 擋。

**對照組**(逐處弄壞、跑對應那一格、逐位元組還原):

| 弄壞的地方 | 結果 |
|---|---|
| npm 那筆的判定改回用常數版號(不看收據實際裝的 npm) | 紅:`overlay-aware audit excludes…` 那格 |
| tar 原裝版本固定 7.5.19(不依 npm 查表) | 紅:「內建 7.5.22(npm 11.21.3):修補層已修 → 放行」 |
| 升級交易不對齊 `devDependencies.npm` | 紅:BL-582 對齊判定表那格 |
| 已裝樹的 npm 與 verified runtime 不同就擋(改前行為) | 紅:`the installed tree pins a different npm than the verified runtime` |

**範本鎖檔的產生器(BL-582 規格核對必修 1,2026-12-16)**:`product-template-scaffold.lock.json` 的產生器字串第一版取 DS 的治理版 npm(11.21.3)。166 的程式在出處驗證裡逐字比 `npm@11.19.0 …`(`v0.1.0-beta.166:scripts/product-template-scaffold-lock.mjs:169`,呼叫鏈 `verify-upgrade-provenance.mjs:593` ← `verify-upgrade-evidence.mjs:976`),下游 166 → 167 在一般網路會停在 SCAFFOLD-LOCK-003;發布後的 mirror 也會停,因為 DS 的 11.21.3 替宣告 11.19.0 的範本產鎖檔,`run-verified-npm.mjs` 跑完的比對不相等。改成:產生器字串 = 消費端契約那一版(`NPM_RUNTIME_CONSUMER_CONTRACT_NPM_VERSION`),產鎖檔時把同一個值交給 `run-verified-npm.mjs`(根鎖檔以外的認證版,tarball SHA-512 寫在 `verified-exact-npm-runtime.mjs`,值與 registry `npm/11.19.0` 的 `dist.integrity` 相同),runtime 實測版本不同即失敗;驗證收每一版認證 npm 的產生器字串,留給 168 換。

| 對照 | 結果 |
|---|---|
| `previous-release-upgrade-compat.mjs --candidate-ref=ae0b53ae6`(第一版) | 紅,exit 1:停在 `validateProductTemplateScaffoldLock(release asset)`,SCAFFOLD-LOCK-003 |
| 同一支,候選 = 修正後工作樹 | 綠:8 步全過 |
| `--selftest` 第二個對照組(166 的程式 × 166 範本產的鎖檔、產生器改成 `npm@11.21.3 …`) | 照預期紅在同一步 |
| `run-verified-npm` 不指定 npm 替宣告 11.19.0 的樹產鎖檔(第一版做法) | 紅:`package-lock-only install produced a stale or substituted npm security overlay contract` |
| 同上、指定 11.19.0 | 綠,回報 npm 11.19.0 |

真的連 registry 產一次範本鎖檔在本機做不到:鎖定安裝鏈不轉送帶帳密的代理(`GOV-PROXY-FORWARD`),下載停在 `getaddrinfo ENOTFOUND registry.npmjs.org`。
