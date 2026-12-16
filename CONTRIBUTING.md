# Contributing

2026-05-22 Phase 4 team-distribution-roadmap ship.

## Daily workflow

1. **Working branch**:1 chat(session)= 1 working branch + 1 PR(per `governance/memory/feedback_solo_dev_workflow.md`;protected `main` 禁 direct push)
2. **Edit → commit → push branch**:每次 push 觸發 Netlify preview deploy(per-branch URL);建立/更新該 task 唯一 PR
3. **Required CI + conversations resolved** 後依 Standing Authorization 自動 squash merge 進 protected `main`(Netlify preview 是 optional 佐證,不是 merge gate)
4. **Cleanup**:merge 後刪 remote/local branch(`npm run release:status` 讀回安全後)

## Release(canonical five-step machine workflow)

Release 的 machine SSOT 是 `infra/governance/release-workflow.json`:`pr-checks → merge → publish → readback → consumer` 五步全 AUTO;公開入口只有 `npm run release:auto`(安全續跑)與 `npm run release:status`(唯讀)。changelog 由 GitHub Releases auto-notes 自動生成(`release.yml` 配 `generate_release_notes: true`)。無 changeset 流程(stale changesets 已於 2026-05-29 清除,per commit `0146e02f`)。

### Release flow

1. 內容 PR 走上方 workflow 合入 protected `main`
2. **Version bump PR**:`packages/design-system` 抬 `0.1.0-beta.<N>` 後跑 `npm run governance:generate`(release-version stage 同步全部 manifest/lock),PR + required CI + merge
3. `npm run release:auto` 接手其餘步驟:tag + protected release dispatch → `.github/workflows/release.yml` 跑 audit gates → build → publish npm(immutable exact version;dist-tag 規則只住 `scripts/tools/release-npm-lib.mjs`:`releaseNpmDistTag` 定發布時掛的標籤 —— 還沒有正式版之前每版試用版都掛 `latest`,有正式版之後試用版只掛 `beta`;`followReleaseChannelTags` 在版號與 `latest` 讀回之後另把試用版的 `beta` 移到同一版,沒跟上只報不擋)→ GitHub Release(auto-notes)→ **readback**(GitHub Release + npm 三包 exact version 讀回 + npm 上這一版從空資料夾建全新專案通過,`.github/workflows/verify-published-consumer.yml`)→ **consumer**(template exact-version PR 自動建立、CI、合併、讀回;**產品 canary workspace 只自動開升級 PR、合併由它決定**,見下方 Consumer install)

### Consumer install

受治理 consumer(template/workspace)一律釘 **exact version**(`0.1.0-beta.<N>`);禁 `@beta`/`latest`/range(per `governance/memory/feedback_solo_dev_workflow.md`)。template 由 consumer step 每次自動升版並合併。**產品 canary `ajenchen/workspace` 每次發版自動收到升級 PR,合併由它自己決定**(user 2026-11-25 原話:「此外，設計系統 repo 要把 canary 換成 ajenchen/workspace，換過來之後，設計系統出新版時，這個 repo 也會自動收到升級 PR。」):它在 `infra/governance/release-workflow.json` 標 `upgrade: automatic`、`merge: consumer-owned`,第五步只替它派工、開 PR、讀回連結與檢查狀態,不合併、不等合併,它的檢查紅也不讓發版失敗,不是第五步的完成條件(「只開 PR、不等合併」是 AI 的工程判斷;深度稽核 dim 64/66 的 `npm run audit:ci-evidence-observe` 把它記成 `consumerSelection.consumerOwned`,不要求它「已合併」的證據)。判定唯一實作:`scripts/lib/release-consumer-selection.mjs`。未治理的 ad-hoc 試用才可不指定版本安裝(`npm install -E @qijenchen/design-system`;還沒有正式版之前 `latest` 與 `beta` 都跟著每一版走;`beta` 沒跟上時 `npm run release:status` 印 `GOV-NPM-CHANNEL-LAG` 並附恢復方法)。

對齊 GitHub Releases auto-generated notes + Vercel `pkg.pr.new` pre-release model(instant publish,easy rollback)。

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

## Codemod for breaking change

Major version bump 必伴隨 codemod:

```
packages/design-system/codemods/
  v0-to-v1/
    transform.ts         # jscodeshift-based
    README.md            # migration doc
    test/
```

Consumer migrate:

```bash
npx @qijenchen/design-system codemod v0-to-v1 ./src
```

對齊 Material UI / Next.js / Storybook canonical(jscodeshift idiom)。

## Console deprecation warning(transition period)

Breaking API change 前 N 個 minor 版本:console.warn 提示 + docs migration ref。React `componentWillMount` deprecation idiom。

## World-class refs

- GitHub Releases auto-generated release notes(`softprops/action-gh-release`)
- Vercel pkg.pr.new pre-release
- Material UI semver discipline
- Storybook 8.0 codemod
- Anthropic Claude Code Plugin Marketplace docs(2025)
