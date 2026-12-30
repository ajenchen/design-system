#!/usr/bin/env node
// BL-209(2026-12-02 workspace 手動 157 → 159):跳版升級原本只拿到內部名詞的 BLOCKER
// 「immutableHeadSnapshot is not the exact previous authenticated currentSnapshot」,沒說要先升哪一版。
// 逐版是安全不變量(每一版綁前一版的 provider 快照),不放寬;這裡驗的是說明:
//   · skippedReleaseError(refresh-fork-launchers.mjs):目標綁的前一版 ≠ 現在裝的 → 人話 + 指名;相同 → null(照舊擋,可能是竄改)。
//   · 四個擋下點(provider 視圖 / 快照本體 / 前一版雜湊 / immutableHead)都先問它,源碼形狀斷言守住接線。
//   · 下一版用 DS 發版第 5 步同一支 nextConsumerVersion(release-orchestrator.mjs 只轉出口,不另算一份)。
//   · compareReleaseVersions 的 SemVer 先後(sync-all 把 GitHub 已發布清單排成由新到舊再交給 nextConsumerVersion)。
import { CANONICAL_NPM_REGISTRY_POLICY, upgradeGuideCommand } from '../lib/npm-registry-mirror.mjs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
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
import { consumerOwnedUpgradeState, consumerOwnedUpgradeTarget, nextConsumerVersion as orchestratorNextConsumerVersion, withdrawnInstalledRelease } from '../tools/release-orchestrator.mjs'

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

test('a stopped upgrade names the target release guide, only after the rollback succeeded', () => {
  const sync = readFileSync(new URL('../sync-all.mjs', import.meta.url), 'utf8')
  assert.match(sync, /rollbackTransaction\('unexpected transaction exception'\)\n\s+cleanupTransaction\(\)\n(?:\s+\/\/[^\n]*\n)*\s+report\.diagnostics\.push\(\{ ruleId: 'GOV-UPGRADE-005', severity: 'INFO', message: upgradeGuideHint\(dsTarget\) \}\)\n\s+\} catch \(rollbackError\)/)
  assert.match(sync, /try \{ policy = readNpmRegistryPolicy\(repoRoot\) \} catch \{[^\n]*\}\n\s+return `[^`]*\$\{upgradeGuideCommand\(policy, target\)\}`/)
  const tail = '--package=@qijenchen/design-system@9.9.9 -- qijenchen-ds-codemod guide'
  assert.equal(upgradeGuideCommand(null, '9.9.9'), `npm exec --yes ${tail}`)
  assert.equal(upgradeGuideCommand(CANONICAL_NPM_REGISTRY_POLICY, '9.9.9'), `npm exec --yes ${tail}`)
  // npm 不讀 governance/npm-registry.json:只有這個檔、沒有自己的 npm 設定的專案,少了網址就去連官方
  assert.equal(upgradeGuideCommand({ mirror: true, registry: 'https://npm.example.com/api/npm/' }, '9.9.9'), `npm exec --yes --registry=https://npm.example.com/api/npm/ ${tail}`)
  assert.equal(upgradeGuideCommand({ mirror: true, registry: "https://npm.example.com/a;b'c/" }, '9.9.9'), `npm exec --yes --registry='https://npm.example.com/a;b%27c/' ${tail}`)
  const { bin } = JSON.parse(readFileSync(new URL('../../packages/design-system/package.json', import.meta.url), 'utf8'))
  assert.equal(bin['qijenchen-ds-codemod'], './tools/codemods/cli.mjs', '訊息裡的指令名要真的存在')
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

test('BL-533 upcompat N1:consumer-owned 的派工目標(行為,不比原始碼字串)—— 手上是退出的版本帶 blocked,手上是前一版就跳過退出的那一版', () => {
  const tags = ['v0.1.0-beta.166', 'v0.1.0-beta.165', 'v0.1.0-beta.164', 'v0.1.0-beta.163']
  const asked = []
  const targetFor = (installed, delivery = 'repository-dispatch-pr') => consumerOwnedUpgradeTarget({ repository: 'o/product', delivery }, { repository: 'o/ds', version: '0.1.0-beta.166', releaseCommitSha: 'c166' }, {
    installedVersion: () => installed, releaseTags: () => tags, commitForTag: (repository, tag) => { asked.push(`${repository}@${tag}`); return `commit-of-${tag}` },
  })
  assert.deepEqual(targetFor('0.1.0-beta.163'), { version: '0.1.0-beta.165', commit: 'commit-of-v0.1.0-beta.165' }, '163 的下一版跳過退出的 164')
  assert.deepEqual(asked, ['o/ds@v0.1.0-beta.165'], '中間版本的 commit 從設計系統 repo 的 tag 讀')
  const blocked = targetFor('0.1.0-beta.164')
  assert.equal(blocked.blocked, withdrawnRelease('0.1.0-beta.164'), '手上是 164 → 帶那筆登記')
  assert.equal(consumerOwnedUpgradeState({ upgradeBlocked: blocked.blocked }), 'blocked', '帶了 blocked,現況就是接不上(不派工)')
  assert.equal('blocked' in targetFor('0.1.0-beta.164', 'release-published-pr'), false, '對照:範本鏡像整份覆寫 → 不帶 blocked')
  assert.deepEqual(targetFor('0.1.0-beta.165'), { version: '0.1.0-beta.166', commit: 'c166' }, '下一版就是這一版 → 用這一輪的發布 commit,不另讀 tag')
  assert.deepEqual(targetFor(null), { version: '0.1.0-beta.166', commit: 'c166' }, '讀不到手上那一版 → 退回目前這一版')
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

// ── BL-533 C S2:登記的 previous 對實際發布的 tag 清單 ──
// 純函式:entry = WITHDRAWN_RELEASES 一筆;versionsAsc = 已發布版本由舊到新;headAt(v) = v 那個 tag 的 provider lifecycle immutableHead
// 綁的版本(讀不到 → null)。回問題清單(空 = 過):退出版本真的發布過、previous 是緊接在它前面那一個已發布版本、
// 它之後第一個已發布版本(丟掉退出版本的快照之後)immutableHead 綁回 previous。之後還沒有發布 → 這裡不判
//(那一段由 sync-version-to-all-manifests.mjs --check 的「immutableHead 綁在退出升級鏈」守)。
export function withdrawnChainProblems(entry, versionsAsc, headAt) {
  const index = versionsAsc.indexOf(entry.version)
  if (index < 0) return [`${entry.version} 不在已發布的 tag 裡`]
  const problems = []
  const before = versionsAsc[index - 1] ?? null
  if (before !== entry.previous) problems.push(`${entry.version} 前一個已發布版本是 ${before ?? '(沒有)'},登記寫 ${entry.previous}`)
  const after = versionsAsc[index + 1]
  if (after) {
    const head = headAt(after)
    if (head === null) problems.push(`讀不到 ${after} 的 immutableHead —— 讀不到不是通過`)
    else if (head !== entry.previous) problems.push(`${after} 的 immutableHead 綁 ${head},不是 ${entry.previous}`)
  }
  return problems
}

const RELEASE_TAG = /^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?)$/
const LIFECYCLE_PATH = 'packages/governance/canonical/provider-lifecycle.json'
const gitIn = (args) => spawnSync('git', args, { cwd: new URL('../..', import.meta.url), encoding: 'utf8', maxBuffer: 64 << 20 })

test('BL-533 C S2: withdrawnChainProblems decision table', () => {
  const entry = { version: '1.0.5', previous: '1.0.4' }
  const heads = { '1.0.6': '1.0.4' }
  const headAt = (v) => heads[v] ?? null
  assert.deepEqual(withdrawnChainProblems(entry, ['1.0.3', '1.0.4', '1.0.5', '1.0.6'], headAt), [], '前一個是 previous、下一版綁回 previous → 過')
  assert.deepEqual(withdrawnChainProblems(entry, ['1.0.3', '1.0.4', '1.0.5'], headAt), [], '之後還沒發布 → 這裡不判')
  assert.match(withdrawnChainProblems(entry, ['1.0.3', '1.0.4', '1.0.4-hotfix.1', '1.0.5'], headAt).join(';'), /前一個已發布版本是 1\.0\.4-hotfix\.1/, '中間還有一個已發布版本 → 紅')
  assert.match(withdrawnChainProblems({ ...entry, previous: '1.0.3' }, ['1.0.3', '1.0.4', '1.0.5', '1.0.6'], (v) => (v === '1.0.6' ? '1.0.3' : null)).join(';'), /前一個已發布版本是 1\.0\.4/, 'previous 不是緊接的那一個 → 紅')
  assert.match(withdrawnChainProblems(entry, ['1.0.4', '1.0.5', '1.0.6'], () => '1.0.5').join(';'), /1\.0\.6 的 immutableHead 綁 1\.0\.5/, '下一版還綁在退出版本 → 紅')
  assert.match(withdrawnChainProblems(entry, ['1.0.4', '1.0.5', '1.0.6'], () => null).join(';'), /讀不到 1\.0\.6/, '讀不到 → 紅')
  assert.match(withdrawnChainProblems(entry, ['1.0.4', '1.0.6'], headAt).join(';'), /不在已發布的 tag 裡/, '登記的版本沒發布過 → 紅')
})

test('BL-533 C S2: every registered withdrawn release matches the published tags and the lifecycle of the release after it', () => {
  const listed = gitIn(['tag', '--list', 'v[0-9]*'])
  assert.equal(listed.status, 0, `git tag 跑不起來:${listed.stderr}`)
  const versionsAsc = listed.stdout.split('\n').map((tag) => RELEASE_TAG.exec(tag.trim())?.[1]).filter(Boolean).sort(compareReleaseVersions)
  // 讀不到 tag 不是通過(CI 的 checkout 要 fetch-depth: 0;夜間 meta-test 快照是 git clone --local,帶 tag)
  assert.ok(versionsAsc.length && WITHDRAWN_RELEASES.every((entry) => versionsAsc.includes(entry.previous)), `讀不到發布 tag(${versionsAsc.length} 個)—— 量不到不當成過`)
  const headAt = (version) => {
    const shown = gitIn(['show', `v${version}:${LIFECYCLE_PATH}`])
    if (shown.status !== 0) return null
    try { return JSON.parse(shown.stdout).immutableHead?.releaseVersion ?? null } catch { return null }
  }
  for (const entry of WITHDRAWN_RELEASES) assert.deepEqual(withdrawnChainProblems(entry, versionsAsc, headAt), [], `${entry.version}`)
})

// ── BL-533 C S3:範本鏡像不受退出版本擋,綁在「鏡像 PR 是整份覆寫」這個事實上(M37:不是綁在 delivery 名字上)──
// 純函式:鏡像 workflow 裡把 $MIRROR 複製到範本 checkout 的那一行是 rsync --delete,而且只排除 .git/ —— 範本手上是哪一版都會被整份蓋掉。
export function mirrorOverwritesWholeTree(workflowText) {
  const line = String(workflowText).split('\n').find((text) => /^\s*rsync\b.*"\$MIRROR\/"\s+"\$target\/"\s*$/.test(text))
  if (!line || !/\s--delete(\s|$)/.test(line)) return false
  const excludes = [...line.matchAll(/--exclude=(\S+)/g)].map((match) => match[1])
  return excludes.every((value) => value === '.git/')
}

test('BL-533 C S3: the template-mirror exemption holds only while the mirror overwrites the whole template (rsync --delete)', () => {
  const mirror = readFileSync(new URL('../../.github/workflows/mirror-to-published-template.yml', import.meta.url), 'utf8')
  assert.equal(mirrorOverwritesWholeTree(mirror), true, '現行鏡像 workflow:rsync --delete 整份覆寫')
  const line = mirror.split('\n').find((text) => /^\s*rsync\b/.test(text))
  // 兩面:拿掉 --delete / 多排除一個目錄 / 不是同一行 → 不成立
  assert.equal(mirrorOverwritesWholeTree(mirror.replace(line, line.replace(' --delete', ''))), false, '沒有 --delete:範本留著舊檔 → 不是整份覆寫')
  assert.equal(mirrorOverwritesWholeTree(mirror.replace(line, line.replace('--exclude=.git/', '--exclude=.git/ --exclude=scripts/'))), false, '多排除一個目錄 → 不是整份覆寫')
  assert.equal(mirrorOverwritesWholeTree(''), false, '讀不到那一行 → 不成立')
  // 放行的 delivery 就是那支 workflow 鏡像的 repository(release-workflow.json 的範本 consumer = workflow clone 的 repo)
  const workflow = JSON.parse(readFileSync(new URL('../../infra/governance/release-workflow.json', import.meta.url), 'utf8'))
  const mirrored = workflow.automation.consumers.filter((target) => target.delivery === 'release-published-pr').map((target) => target.repository)
  assert.equal(mirrored.length, 1, '只有一個範本鏡像 consumer')
  assert.ok(mirror.includes(`https://github.com/${mirrored[0]}.git`), `鏡像 workflow clone 的是 ${mirrored[0]}`)
  const source = readFileSync(new URL('../tools/release-orchestrator.mjs', import.meta.url), 'utf8')
  assert.match(source, /export function withdrawnInstalledRelease\(installed, delivery\) \{\n\s+return delivery === 'release-published-pr' \? null : withdrawnRelease\(installed\)\n\}/, '放行條件只有 release-published-pr')
  // C S6:這支函式上方只有一段說明(不再疊著「consumer-owned 該收哪一版」那段)
  const head = source.slice(0, source.indexOf('export function withdrawnInstalledRelease('))
  const doc = head.slice(head.lastIndexOf('/**'))
  assert.ok(!/\*\/\s*$/.test(head.slice(0, head.lastIndexOf('/**'))), 'withdrawnInstalledRelease 上方不得疊兩段說明(C S6)')
  assert.match(doc, /consumer 手上那一版擋不擋它的升級/)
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
