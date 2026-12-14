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
  BLOCKED_UPGRADE_EDGES,
  SKIPPED_RELEASE_RULE,
  blockedUpgradeEdge,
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

// 走不通的一般升級(163 → 164:163 的升級程式讀不下 164 出貨的 hook 設定;兩版都已發布,永遠修不好):
// 跳版訊息與 DS 發版第 5 步都不得再叫 163 的 repo 先升 164(否則 163 → 165 跳版 → 叫你升 164 → 164 紅,死循環)。
test('blocked edge: a 163 repo is never told to upgrade to 164 first; it is pointed at the reviewed control-plane update', () => {
  const tags = ['v0.1.0-beta.165', 'v0.1.0-beta.164', 'v0.1.0-beta.163', 'v0.1.0-beta.162']
  const next = nextConsumerVersion('0.1.0-beta.163', tags, null)
  assert.equal(next, '0.1.0-beta.164', '鏈上的下一版照舊是 164(nextConsumerVersion 不改語意)')
  const edge = blockedUpgradeEdge('0.1.0-beta.163', next)
  assert.ok(edge, '163 → 164 是登記的走不通那一步')
  assert.equal(blockedUpgradeEdge('v0.1.0-beta.163', 'v0.1.0-beta.164'), edge, 'tag 寫法同樣認得')
  assert.equal(blockedUpgradeEdge('0.1.0-beta.163', null), edge, '下一版讀不到時只看手上那一版')
  const message = skippedReleaseUpgradeMessage({ target: '0.1.0-beta.165', installed: '0.1.0-beta.163', boundPrevious: '0.1.0-beta.164', next })
  assert.doesNotMatch(message, /Upgrade to 0\.1\.0-beta\.164 first|--to 0\.1\.0-beta\.164|release right after/, '不再叫人先升 164')
  assert.match(message, /^0\.1\.0-beta\.165 can only be applied on top of 0\.1\.0-beta\.164, but this repository is on 0\.1\.0-beta\.163\./)
  assert.match(message, /ordinary upgrade from 0\.1\.0-beta\.163 to 0\.1\.0-beta\.164 cannot pass/)
  assert.match(message, /reviewed control-plane update that the design-system owner prepares and signs/)
  assert.match(message, /docs\/04-ds-upgrade\.md, "Releases you cannot upgrade through"/)
  const unknownNext = skippedReleaseUpgradeMessage({ target: '0.1.0-beta.165', installed: '0.1.0-beta.163', boundPrevious: '0.1.0-beta.164', next: null })
  assert.match(unknownNext, /reviewed control-plane update/, '讀不到 tag 清單時也不叫人升「下一版」')
})

test('blocked edge control: other repositories keep the one-release-at-a-time hint unchanged', () => {
  const tags = ['v0.1.0-beta.165', 'v0.1.0-beta.164', 'v0.1.0-beta.163', 'v0.1.0-beta.162']
  assert.equal(blockedUpgradeEdge('0.1.0-beta.162', nextConsumerVersion('0.1.0-beta.162', tags, null)), null, '162 → 163 照常')
  assert.equal(blockedUpgradeEdge('0.1.0-beta.164', '0.1.0-beta.165'), null, '164 → 165 照常')
  assert.equal(blockedUpgradeEdge('0.1.0-beta.163', '0.1.0-beta.165'), null, '只擋登記的那一步,不擋別的組合')
  assert.equal(blockedUpgradeEdge(null, '0.1.0-beta.164'), null)
  const message = skippedReleaseUpgradeMessage({ target: '0.1.0-beta.164', installed: '0.1.0-beta.162', boundPrevious: '0.1.0-beta.163', next: '0.1.0-beta.163' })
  assert.match(message, /Upgrade to 0\.1\.0-beta\.163 first \(npm run sync-all -- --apply --to 0\.1\.0-beta\.163\)/)
  assert.doesNotMatch(message, /control-plane update/)
  // 登記只收「兩邊都已發布、因此修不好」的那一步:每筆都要有原句與理由,不得有重複的 from → to
  const keys = BLOCKED_UPGRADE_EDGES.map((item) => `${item.from}->${item.to}`)
  assert.equal(new Set(keys).size, keys.length)
  for (const item of BLOCKED_UPGRADE_EDGES) {
    assert.ok(compareReleaseVersions(item.from, item.to) < 0, `${item.from} → ${item.to} 必須往新版`)
    assert.ok(item.stopsWith && item.reason, `${item.from} → ${item.to} 要寫停在哪一句與理由`)
  }
})

test('the release step-5 dispatcher consults the same blocked-edge registry before it dispatches (source shape)', () => {
  const source = readFileSync(new URL('../tools/release-orchestrator.mjs', import.meta.url), 'utf8')
  assert.match(source, /const blocked = blockedUpgradeEdge\(installed, next\)/, 'consumer-owned:算出下一版後先問登記')
  assert.match(source, /if \(target\.upgradeBlocked\) \{[\s\S]{0,200}return 'failed'/, 'consumer-owned:走不通就不派工、不開 PR')
  assert.match(source, /const blockedEdge = blockedUpgradeEdge\(installed, chainVersion\)\n\s+invariant\(!blockedEdge,/, '完成條件內的 consumer:走不通就停下說明,不派')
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
