#!/usr/bin/env node
// BL-209(2026-12-02 workspace 手動 157 → 159):跳版升級原本只拿到內部名詞的 BLOCKER
// 「immutableHeadSnapshot is not the exact previous authenticated currentSnapshot」,沒說要先升哪一版。
// 逐版是安全不變量(每一版綁前一版的 provider 快照),不放寬;這裡驗的是說明:
//   · skippedReleaseError(refresh-fork-launchers.mjs):目標綁的前一版 ≠ 現在裝的 → 人話 + 指名;相同 → null(照舊擋,可能是竄改)。
//   · 四個擋下點(provider 視圖 / 快照本體 / 前一版雜湊 / immutableHead)都先問它,源碼形狀斷言守住接線。
//   · 下一版用 DS 發版第 5 步同一支 nextConsumerVersion(release-orchestrator.mjs 只轉出口,不另算一份)。
//   · compareReleaseVersions 的 SemVer 先後(sync-all 把 GitHub 已發布清單排成由新到舊再交給 nextConsumerVersion)。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  SKIPPED_RELEASE_RULE,
  WITHDRAWN_RELEASES,
  compareReleaseVersions,
  nextConsumerVersion,
  skippedReleaseUpgradeMessage,
  withdrawnRelease,
} from '../lib/consumer-control-plane-policy.mjs'
import { skippedReleaseError } from '../refresh-fork-launchers.mjs'
import { nextConsumerVersion as orchestratorNextConsumerVersion, withdrawnInstalledRelease } from '../tools/release-orchestrator.mjs'

const lifecycle = (releaseVersion, boundPrevious) => ({ schemaVersion: 4, releaseVersion, immutableHead: { releaseVersion: boundPrevious } })

test('skip: target bound to a different predecessor → rule + target / installed / predecessor, never the internal snapshot wording', () => {
  const error = skippedReleaseError(lifecycle('0.1.0-beta.157', '0.1.0-beta.156'), lifecycle('0.1.0-beta.159', '0.1.0-beta.158'))
  assert.ok(error instanceof Error)
  assert.equal(error.code, SKIPPED_RELEASE_RULE)
  assert.deepEqual({ ...error.skippedRelease }, { target: '0.1.0-beta.159', installed: '0.1.0-beta.157', boundPrevious: '0.1.0-beta.158' })
  assert.match(error.message, new RegExp(`^${SKIPPED_RELEASE_RULE}:`))
  assert.match(error.message, /0\.1\.0-beta\.159 can only be applied on top of 0\.1\.0-beta\.158, but this repository is on 0\.1\.0-beta\.157/)
  assert.match(error.message, /one release at a time/)
  assert.doesNotMatch(error.message, /immutableHeadSnapshot|currentSnapshot/)
})

test('control: same predecessor (snapshot tampered, not skipped) and missing data → null, the caller keeps the original block', () => {
  assert.equal(skippedReleaseError(lifecycle('0.1.0-beta.158', '0.1.0-beta.157'), lifecycle('0.1.0-beta.159', '0.1.0-beta.158')), null)
  assert.equal(skippedReleaseError(lifecycle('0.1.0-beta.158', '0.1.0-beta.157'), { releaseVersion: '0.1.0-beta.159' }), null)
  assert.equal(skippedReleaseError(null, lifecycle('0.1.0-beta.159', '0.1.0-beta.158')), null)
})

test('all four refresh-fork-launchers block sites a skipped release can hit ask skippedReleaseError first', () => {
  const source = readFileSync(new URL('../refresh-fork-launchers.mjs', import.meta.url), 'utf8')
  assert.equal(source.match(/throw skippedReleaseError\(previousLifecycle, currentLifecycle\) \?\? new Error/g)?.length, 4)
  assert.match(source, /throw skippedReleaseError\(previousLifecycle, currentLifecycle\) \?\? new Error\(`\$\{currentLifecycle\.releaseVersion\}:immutableHeadSnapshot provider ids\/surfaces do not exactly match the prior active corpus`\)/)
  assert.match(source, /\) throw skippedReleaseError\(previousLifecycle, currentLifecycle\) \?\? new Error\(`\$\{currentLifecycle\.releaseVersion\}:immutable provider head does not bind previous release inventory`\)/)
  assert.match(source, /throw skippedReleaseError\(previousLifecycle, currentLifecycle\) \?\? new Error\(`\$\{currentLifecycle\.releaseVersion\}:immutableHeadSnapshot is not the exact previous authenticated currentSnapshot`\)/)
  assert.match(source, /throw skippedReleaseError\(previousLifecycle, currentLifecycle\) \?\? new Error\(`\$\{currentLifecycle\.releaseVersion\}:provider transition does not bind immediately previous release/)
  const sync = readFileSync(new URL('../sync-all.mjs', import.meta.url), 'utf8')
  assert.match(sync, /nextConsumerVersion\(skipped\.installed, await listPublishedDesignSystemVersions\(\), null\)/)
  assert.match(sync, /message: `transaction exception:\$\{await skippedReleaseFailureMessage\(error\) \?\? transactionFailureMessage\(error\)\}`/)
})

test('message names the exact next release when known, and never guesses when it is not', () => {
  const known = skippedReleaseUpgradeMessage({ target: '0.1.0-beta.160', installed: '0.1.0-beta.157', boundPrevious: '0.1.0-beta.159', next: '0.1.0-beta.158' })
  assert.match(known, /Upgrade to 0\.1\.0-beta\.158 first \(npm run sync-all -- --apply --to 0\.1\.0-beta\.158\)/)
  const unknown = skippedReleaseUpgradeMessage({ target: '0.1.0-beta.160', installed: '0.1.0-beta.157', boundPrevious: '0.1.0-beta.159', next: null })
  assert.match(unknown, /the release right after 0\.1\.0-beta\.157/)
  assert.doesNotMatch(unknown, /--to 0\.1\.0-beta\.15[89]/)
})

// 退出升級鏈的版本(0.1.0-beta.164:163 的升級程式讀不下 164 出貨的 hook 設定;兩版都已發布,永遠修不好):
// 下一版直接綁 163(帳本與檢查:test-sync-version-safety.mjs),「下一版」的計算跳過 164 —— 163 的 repo 直接升 165,
// 不再被叫去先升 164;手上正好是 164 的 repo 沒有一般升級可走,DS 發版第 5 步不派工,訊息照實說不能自動升級、兩條可能的路都沒有實證。
test('withdrawn release: a 163 repo goes straight to the release after 164; 164 is never offered as the next step', () => {
  const tags = ['v0.1.0-beta.165', 'v0.1.0-beta.164', 'v0.1.0-beta.163', 'v0.1.0-beta.162']
  assert.equal(nextConsumerVersion('0.1.0-beta.163', tags, null), '0.1.0-beta.165', '163 的下一版跳過退出的 164')
  assert.equal(nextConsumerVersion('0.1.0-beta.162', tags, null), '0.1.0-beta.163', '162 照常先到 163')
  assert.equal(nextConsumerVersion('0.1.0-beta.164', tags, null), '0.1.0-beta.165', '手上是 164 時仍定位得到(本身不被濾掉)')
  assert.equal(nextConsumerVersion('0.1.0-beta.163', ['v0.1.0-beta.164', 'v0.1.0-beta.163'], '0.1.0-beta.164'), '0.1.0-beta.164', '165 還沒發:鏈上沒有下一版 → 退回 currentVersion,不多猜')
  assert.equal(withdrawnRelease('v0.1.0-beta.164'), withdrawnRelease('0.1.0-beta.164'), 'tag 寫法同樣認得')
  assert.equal(withdrawnRelease('0.1.0-beta.163'), null)
  assert.equal(withdrawnRelease(null), null)
  // 163 的 repo 遇到綁 162 的目標(一般跳版):照舊叫它一版一版走,不提退出,也不提 164
  const ordinary = skippedReleaseUpgradeMessage({ target: '0.1.0-beta.165', installed: '0.1.0-beta.161', boundPrevious: '0.1.0-beta.163', next: '0.1.0-beta.162' })
  assert.match(ordinary, /Upgrade to 0\.1\.0-beta\.162 first \(npm run sync-all -- --apply --to 0\.1\.0-beta\.162\)/)
  assert.doesNotMatch(ordinary, /withdrawn|control-plane update/)
})

test('withdrawn release: a repository on 164 is told it cannot upgrade automatically and given both unverified routes, never told to retry', () => {
  const message = skippedReleaseUpgradeMessage({ target: '0.1.0-beta.165', installed: '0.1.0-beta.164', boundPrevious: '0.1.0-beta.163', next: '0.1.0-beta.165' })
  assert.match(message, /^0\.1\.0-beta\.165 can only be applied on top of 0\.1\.0-beta\.163, but this repository is on 0\.1\.0-beta\.164\./)
  assert.match(message, /0\.1\.0-beta\.164 was withdrawn from the upgrade chain/)
  assert.match(message, /this repository cannot be upgraded automatically/)
  assert.match(message, /two possible routes, neither verified yet/)
  assert.match(message, /reviewed control-plane update \(only for a repository that has never had one and whose profile is in the entry or established list; a legacy profile cannot take it\)/)
  assert.match(message, /create a new repository from 0\.1\.0-beta\.165 and move your product content into it/)
  assert.doesNotMatch(message, /moves forward only|prepares and signs/, '不宣稱只能走、走得通(沒有實證)')
  assert.match(message, /docs\/04-ds-upgrade\.md, "Withdrawn releases"/)
  assert.doesNotMatch(message, /Upgrade to .* first/, '不叫人先升哪一版(沒有那一版)')
  // 登記只收「已發布、卻沒有任何 repo 接得上」的版本:每筆要有它綁回的前一版、停在哪一句與理由,不得重複
  const versions = WITHDRAWN_RELEASES.map((item) => item.version)
  assert.equal(new Set(versions).size, versions.length)
  for (const item of WITHDRAWN_RELEASES) {
    assert.ok(compareReleaseVersions(item.previous, item.version) < 0, `${item.version} 綁回的 ${item.previous} 必須是較舊的版本`)
    assert.ok(item.stopsWith && item.reason, `${item.version} 要寫停在哪一句與理由`)
  }
})

test('release step 5: a consumer on a withdrawn release is not dispatched; the template mirror is (it overwrites, it does not upgrade)', () => {
  const entry = withdrawnRelease('0.1.0-beta.164')
  assert.equal(withdrawnInstalledRelease('0.1.0-beta.164', 'repository-dispatch-pr'), entry, 'workspace 這類跑升級交易的 consumer:手上是 164 → 不派')
  assert.equal(withdrawnInstalledRelease('0.1.0-beta.164', 'release-published-pr'), null, '範本鏡像:整份覆寫,手上是 164 也直接鏡像下一版')
  assert.equal(withdrawnInstalledRelease('0.1.0-beta.163', 'repository-dispatch-pr'), null, '163 照常派(派的是跳過 164 的下一版)')
  assert.equal(withdrawnInstalledRelease(null, 'repository-dispatch-pr'), null, '讀不到手上那一版:這裡不判,沿用讀不到的既有處理')
  // 兩個派工點都用這一支判定(不另寫一份):consumer-owned 的派工目標,與完成條件內 consumer 的鏈
  const source = readFileSync(new URL('../tools/release-orchestrator.mjs', import.meta.url), 'utf8')
  assert.equal(source.match(/withdrawnInstalledRelease\(installed, target\.delivery\)/g)?.length, 2, '兩個派工點都呼叫 withdrawnInstalledRelease')
  // 退出的版本本身不送到任何 consumer(第 5 步一開頭就停):否則 main 還在 164 時重跑 release:auto,會把退回 163 的範本再鏡像回 164
  assert.ok(withdrawnRelease('0.1.0-beta.164'), '164 是登記的退出版本')
  assert.match(source, /const withdrawnCurrent = withdrawnRelease\(observation\.version\)\n\s+invariant\(!withdrawnCurrent,[^\n]+\n\s+const desired = readJson\(GITHUB_DESIRED_PATH\)/, '第 5 步開頭先問這一版是不是退出的版本')
})

test('next version is the one the release step-5 dispatcher would send (same function)', () => {
  assert.equal(orchestratorNextConsumerVersion, nextConsumerVersion)
  const published = ['v0.1.0-beta.157', 'v0.1.0-beta.160', 'v0.1.0-beta.10', 'v0.1.0-beta.158', 'v0.1.0-beta.159', 'v0.1.0-beta.9']
  const descending = [...published].sort((left, right) => compareReleaseVersions(right, left))
  assert.deepEqual(descending, ['v0.1.0-beta.160', 'v0.1.0-beta.159', 'v0.1.0-beta.158', 'v0.1.0-beta.157', 'v0.1.0-beta.10', 'v0.1.0-beta.9'])
  assert.equal(nextConsumerVersion('0.1.0-beta.157', descending, null), '0.1.0-beta.158')
  assert.equal(nextConsumerVersion('0.1.0-beta.160', descending, null), null)
  assert.equal(nextConsumerVersion('0.1.0-beta.1', descending, null), null)
})

test('compareReleaseVersions follows SemVer 2.0.0 precedence', () => {
  const cases = [
    ['0.1.0-beta.9', '0.1.0-beta.10', -1],
    ['0.1.0-beta.10', '0.1.0-beta.9', 1],
    ['0.1.0-beta.159', '0.1.0', -1],
    ['0.1.0', '0.1.0-beta.159', 1],
    ['1.0.0-alpha', '1.0.0-alpha.1', -1],
    ['1.0.0-alpha.1', '1.0.0-alpha.beta', -1],
    ['1.0.0-beta.2', '1.0.0-beta.11', -1],
    ['1.0.0-rc.1', '1.0.0', -1],
    ['0.2.0', '0.10.0', -1],
    ['v0.1.0-beta.5', '0.1.0-beta.5', 0],
  ]
  for (const [left, right, expected] of cases) assert.equal(compareReleaseVersions(left, right), expected, `${left} vs ${right}`)
  assert.equal(compareReleaseVersions('not-a-version', '0.1.0'), 1)
})
