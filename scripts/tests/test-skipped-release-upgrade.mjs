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
  compareReleaseVersions,
  nextConsumerVersion,
  skippedReleaseUpgradeMessage,
} from '../lib/consumer-control-plane-policy.mjs'
import { skippedReleaseError } from '../refresh-fork-launchers.mjs'
import { nextConsumerVersion as orchestratorNextConsumerVersion } from '../tools/release-orchestrator.mjs'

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
