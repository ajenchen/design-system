# Contributing

2026-05-22 Phase 4 team-distribution-roadmap ship.

## Daily workflow

1. **Working branch**:1 chat(session)= 1 working branch + 1 PR(per `governance/memory/feedback_solo_dev_workflow.md`;protected `main` 禁 direct push)
2. **Edit → commit → push branch**:每次 push 觸發 Netlify preview deploy(per-branch URL);建立/更新該 task 唯一 PR
3. **Required CI + conversations resolved** 後依 Standing Authorization 自動 squash merge 進 protected `main`(Netlify preview 是 optional 佐證,不是 merge gate)
4. **Cleanup**:merge 後刪 remote/local branch(`npm run release:status` 讀回安全後)

## Release(canonical five-step machine workflow)

Release 的 machine SSOT 是 `infra/governance/release-workflow.json`:`pr-checks → merge → publish → readback → consumer` 五步全 AUTO;公開入口與各自用途見 `packages/design-system/ds-canonical/skills/standard-release/SKILL.md`。發版說明的「新增 / 行為與畫面變更 / 破壞性變更」三段由 `scripts/tools/release-github-release.mjs` 從變更帳本 `packages/design-system/ds-changes.json` 產生,GitHub 自動產生的 PR 清單接在後面;帳本怎麼寫 → `packages/design-system/ds-canonical/references/props-naming.md`「相容政策」。無 changeset 流程(stale changesets 已於 2026-05-29 清除,per commit `0146e02f`)。

### Release flow

1. 內容 PR 走上方 workflow 合入 protected `main`
2. **Version bump PR**:`packages/design-system` 抬 `0.1.0-beta.<N>` 後跑 `npm run governance:generate`(release-version stage 同步全部 manifest/lock),PR + required CI + merge
3. `npm run release:auto` 接手其餘步驟:tag + protected release dispatch → `.github/workflows/release.yml` 跑 audit gates → build → publish npm(immutable exact version;dist-tag 規則只住 `scripts/tools/release-npm-lib.mjs`:`releaseNpmDistTag` 定發布時掛的標籤 —— 還沒有正式版之前每版試用版都掛 `latest`,有正式版之後試用版只掛 `beta`;`followReleaseChannelTags` 在版號與 `latest` 讀回之後另把試用版的 `beta` 移到同一版,沒跟上只報不擋)→ GitHub Release(說明見上)→ **readback**(GitHub Release + npm 三包 exact version 讀回 + npm 上這一版從空資料夾建全新專案通過,`.github/workflows/verify-published-consumer.yml`)→ **consumer**(template exact-version PR 自動建立、CI、合併、讀回;**產品 canary workspace 只自動開升級 PR、合併由它決定**,見下方 Consumer install)

### Consumer install

受治理 consumer(template/workspace)一律釘 **exact version**(`0.1.0-beta.<N>`);禁 `@beta`/`latest`/range(per `governance/memory/feedback_solo_dev_workflow.md`)。template 由 consumer step 每次自動升版並合併。**產品 canary `ajenchen/workspace` 每次發版自動收到升級 PR,合併由它自己決定**(user 2026-11-25 原話:「此外，設計系統 repo 要把 canary 換成 ajenchen/workspace，換過來之後，設計系統出新版時，這個 repo 也會自動收到升級 PR。」):它在 `infra/governance/release-workflow.json` 標 `upgrade: automatic`、`merge: consumer-owned`,第五步只替它派工、開 PR、讀回連結與檢查狀態,不合併、不等合併,它的檢查紅也不讓發版失敗,不是第五步的完成條件(「只開 PR、不等合併」是 AI 的工程判斷;深度稽核 dim 64/66 的 `npm run audit:ci-evidence-observe` 把它記成 `consumerSelection.consumerOwned`,不要求它「已合併」的證據)。判定唯一實作:`scripts/lib/release-consumer-selection.mjs`。未治理的 ad-hoc 試用才可不指定版本安裝(`npm install -E @qijenchen/design-system`;還沒有正式版之前 `latest` 與 `beta` 都跟著每一版走;`beta` 沒跟上時 `npm run release:status` 印 `GOV-NPM-CHANNEL-LAG` 並附恢復方法)。

對齊 GitHub Releases auto-generated notes + Vercel `pkg.pr.new` pre-release model(instant publish,easy rollback)。

## TypeScript 版本

- 這個 repo 用 6.0.x 建置、型別檢查與跑 eslint。範圍寫 `~6.0.3`:typescript-eslint 支援到 `<6.1.0`(<https://typescript-eslint.io/users/dependency-versions>)。
- 新產品範本寫 `~6.0.3`,裝出來只有一份。既有產品不必跟著升:升版指令不改產品自己的 TypeScript 宣告,發布的型別檔與 5.9 建出來的逐檔相同;設計系統套件自己帶一份 6.0.3 給升版指令用。
- 還不換 7:7.0 起沒有舊的程式介面(<https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/>),eslint、升版指令與用到編譯器的檢查都要它。什麼時候再看寫在待辦。

## Quality gates(merge blocker)

每個 PR / tag-push CI 跑 audit pipeline,任一 fail 阻擋 release:

| Check | Script |
|---|---|
| TypeScript strict(DS 原始碼與宣告檔) | `npm run build:lib`(CI `ci.yml`「Build publishable libraries and declarations」;另跑的 `npx tsc -b` 只看根目錄 `src/`、不檢查 DS 原始碼,只算冒煙,不當型別證明) |
| Story 型別 | `npm run typecheck:stories` |
| Orphan token | `node scripts/gates/static/audit-orphan-tokens.mjs --check` |
| Code quality | `node scripts/gates/static/code-quality-audit.mjs --scope=packages/design-system/src/components` |
| Content quality | `node scripts/gates/static/audit-content-quality.mjs --check` |
| Governance counters | `node scripts/tools/sync-governance-counters.mjs --check` |
| Vite build | `npm run build` |
| Storybook build | `npm run build-storybook` |
| Pack content | `npm pack --dry-run` per package |

## 改名 / 移除(破壞性變更)

0.x / 預發布版不留舊名、不做過渡警告:同一個 commit 把變更寫進 `packages/design-system/ds-changes.json`,消費端用 `npx qijenchen-ds-codemod upgrade` 升版。完整規則與 1.0 以後的做法 → `packages/design-system/ds-canonical/references/props-naming.md`「相容政策」。

## World-class refs

- GitHub Releases auto-generated release notes
- Vercel pkg.pr.new pre-release
- Material UI semver discipline
- Storybook 8.0 codemod
- Anthropic Claude Code Plugin Marketplace docs(2025)
