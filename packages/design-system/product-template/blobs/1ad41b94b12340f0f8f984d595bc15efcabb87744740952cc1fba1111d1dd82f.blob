import { compareUtf8Bytes } from './provider-lifecycle.mjs'

const invariant = (condition, message) => {
  if (!condition) throw new Error(message)
}

export const PROTECTED_CONTROL_PLANE_EXACT_PATHS = Object.freeze([
  '.npmrc',
])

export const PROTECTED_CONTROL_PLANE_PATH_PREFIXES = Object.freeze([
  '.github/',
  'governance/bin/',
  'scripts/',
])

export const REVIEWED_CONTROL_PLANE_UPDATE_COMMAND =
  'node infra/governance/bin/consumerctl.mjs plan-control-plane-update'

// 兩條路都要講,只講前者會把 legacy-profile 的 consumer 導進死路:recurring lane 要求 profile 在
// consumer-upgrade-protocol.json 的 reviewedControlPlaneUpdate.entryProfiles 內,legacy profile 不在,
// 而要進去得先完成 promotion —— promotion 又要求一個「非作者」的獨立簽署,單人 fleet 無法滿足。
// legacy profile 自己的 entry mode(one-time reviewed full-snapshot PR)一直是通的,由第二條指令固化。
export const REVIEWED_CONTROL_PLANE_UPDATE_ROUTE =
  `use the recurring reviewed control-plane update protocol in the DS authority checkout; start with \`${REVIEWED_CONTROL_PLANE_UPDATE_COMMAND}\``
  + '. If the consumer is still on a legacy bootstrap profile (not in reviewedControlPlaneUpdate.entryProfiles),'
  + ' use its own one-time reviewed full-snapshot route instead: `node scripts/tools/consumer-fullsnapshot-upgrade.mjs`'

export function requiresReviewedControlPlaneUpdate(path) {
  invariant(typeof path === 'string' && path.length > 0, 'protected control-plane path must be a non-empty string')
  return PROTECTED_CONTROL_PLANE_EXACT_PATHS.includes(path)
    || PROTECTED_CONTROL_PLANE_PATH_PREFIXES.some(prefix => path.startsWith(prefix))
}

export function canonicalPackageScripts(value, label = 'package manifest') {
  invariant(value && typeof value === 'object' && !Array.isArray(value), `${label} is invalid`)
  const scripts = value.scripts ?? {}
  invariant(scripts && typeof scripts === 'object' && !Array.isArray(scripts), `${label} scripts are invalid`)
  const entries = Object.entries(scripts).sort(([left], [right]) => compareUtf8Bytes(left, right))
  for (const [name, command] of entries) {
    invariant(name.length > 0 && typeof command === 'string' && command.length > 0, `${label} script ${name || '<empty>'} is invalid`)
  }
  return Object.freeze(Object.fromEntries(entries))
}

export function packageScriptsAreIdentical(previous, incoming, {
  previousLabel = 'protected-base package manifest',
  incomingLabel = 'incoming package manifest',
} = {}) {
  const before = canonicalPackageScripts(previous, previousLabel)
  const after = canonicalPackageScripts(incoming, incomingLabel)
  return JSON.stringify(before) === JSON.stringify(after)
}

// ── 逐版升級(BL-209,2026-12-02 workspace 157 → 159 手動跳版)───────────────────────────────────────
// 每一版的 provider lifecycle 都綁「它的前一版」(refresh-fork-launchers.mjs:immutableHead / previousSnapshotSha256),
// 所以升級只能一版一版走 —— 這是安全不變量,不放寬。跳版時要說的是人話:這一版接在哪一版之上、你現在在哪一版、
// 下一步升哪一版。「下一版」與 DS 發版第 5 步派給 consumer 的版號是同一支純函式(release-orchestrator.mjs 匯入本檔的
// nextConsumerVersion),不另算一份;判定表在 infra/governance/test/release-workflow.test.mjs。
export const SKIPPED_RELEASE_RULE = 'GOV-UPGRADE-SKIPPED-RELEASE'

/**
 * installed 在 tag 順序上的下一個(releaseTagsDesc = 版號由新到舊)。installed 讀不到、不在鏈上、
 * 或已是清單最後一個 → 回 currentVersion(不多做假設)。
 */
export function nextConsumerVersion(installed, releaseTagsDesc, currentVersion) {
  if (!installed || !Array.isArray(releaseTagsDesc)) return currentVersion
  const ascending = [...releaseTagsDesc].reverse().map((tag) => String(tag).replace(/^v/, ''))
  const index = ascending.indexOf(installed)
  if (index < 0) return currentVersion
  return ascending[index + 1] || currentVersion
}

const RELEASE_VERSION = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/
// SemVer 2.0.0 §11 的先後(https://semver.org/#spec-item-11):主次修補數字比大小;有 prerelease 的排在同號正式版之前;
// prerelease 逐段比,純數字段以數值比、數字段排在文字段之前、段數少的在前。不認得的字串排到最後。
export function compareReleaseVersions(left, right) {
  const a = RELEASE_VERSION.exec(String(left))
  const b = RELEASE_VERSION.exec(String(right))
  if (!a || !b) return a ? -1 : b ? 1 : 0
  for (let index = 1; index <= 3; index += 1) {
    const delta = Number(a[index]) - Number(b[index])
    if (delta) return Math.sign(delta)
  }
  if (!a[4] || !b[4]) return a[4] ? -1 : b[4] ? 1 : 0
  const left4 = a[4].split('.')
  const right4 = b[4].split('.')
  for (let index = 0; index < Math.max(left4.length, right4.length); index += 1) {
    if (left4[index] === undefined) return -1
    if (right4[index] === undefined) return 1
    const leftNumeric = /^\d+$/.test(left4[index])
    const rightNumeric = /^\d+$/.test(right4[index])
    if (leftNumeric && rightNumeric) {
      const delta = Number(left4[index]) - Number(right4[index])
      if (delta) return Math.sign(delta)
    } else if (leftNumeric !== rightNumeric) {
      return leftNumeric ? -1 : 1
    } else if (left4[index] !== right4[index]) {
      return left4[index] < right4[index] ? -1 : 1
    }
  }
  return 0
}

// ── 走不通的一般升級(已發布兩邊都不可變,所以永遠走不通)──────────────────────────────────────────────
// 逐版升級的「下一版」是唯一的路;那一步本身壞了(上一版的升級程式讀不下下一版出貨的資料),再叫人升那一版就是死循環。
// 這裡只登記「兩邊都已發布、因此無法再修」的那一步。登記後:跳版訊息不再叫人先升那一版(本檔 skippedReleaseUpgradeMessage),
// DS 發版第 5 步不再派那一版的升級 PR(release-orchestrator.mjs 讀 blockedUpgradeEdge);能走的只有 reviewed control-plane update,
// 第一次要 owner 的簽署(infra/governance/lib/consumer-bootstrap.mjs validateFirstBaselineReceipt)。消費端文件:docs/04-ds-upgrade.md
// 「Releases you cannot upgrade through」。判定表在 infra/governance/test/release-workflow.test.mjs。
// 注意:已發布的舊版印的是它自己那份訊息(升級只執行 protected main 上的程式),這份登記改不了舊版印的字,只改 DS 端派工與往後版本的訊息。
export const BLOCKED_UPGRADE_EDGES = Object.freeze([
  Object.freeze({
    from: '0.1.0-beta.163',
    to: '0.1.0-beta.164',
    stopsWith: 'installed manifest.materializers.hookViews.claude-settings-json-v1 has an open or incomplete shape',
    reason: 'the 0.1.0-beta.163 upgrade scripts cannot read the hook settings that 0.1.0-beta.164 ships',
  }),
])

/** installed 的下一步(next;不知道時傳 null = 只看 installed)是登記的走不通那一步 → 回那筆登記,否則 null。純函式。 */
export function blockedUpgradeEdge(installed, next = null, edges = BLOCKED_UPGRADE_EDGES) {
  if (typeof installed !== 'string' || !installed) return null
  const from = installed.replace(/^v/, '')
  const to = typeof next === 'string' && next ? next.replace(/^v/, '') : null
  return edges.find(edge => edge.from === from && (to === null || edge.to === to)) ?? null
}

/** 走不通那一步的人話:不叫人重試、不叫人改受管的程式,指向真正能走的路。 */
export function blockedUpgradeMessage(edge, target = null) {
  return `The ordinary upgrade from ${edge.from} to ${edge.to} cannot pass: ${edge.reason} (it stops with "${edge.stopsWith}"),`
    + ` and both releases are published, so it will not be fixed.${target && target !== edge.to ? ` ${target} is built on a release after ${edge.from}, so it cannot be applied directly either.` : ''}`
    + ' Do not retry and do not edit the managed scripts. This repository moves forward only through a reviewed control-plane update'
    + ' that the design-system owner prepares and signs. See docs/04-ds-upgrade.md, "Releases you cannot upgrade through".'
}

/** 跳版時的訊息。next 不知道(讀不到 tag 清單)時只說「<installed> 之後的那一版」,不猜版號;下一步是登記的走不通那一步時改指 blockedUpgradeMessage。 */
export function skippedReleaseUpgradeMessage({ target, installed, boundPrevious, next = null }) {
  const nextText = next && next !== target ? next : null
  const blocked = blockedUpgradeEdge(installed, nextText)
  if (blocked) {
    return `${target} can only be applied on top of ${boundPrevious}, but this repository is on ${installed}. ${blockedUpgradeMessage(blocked, target)}`
  }
  return `${target} can only be applied on top of ${boundPrevious}, but this repository is on ${installed}.`
    + ' Design-system upgrades go one release at a time: each release is verified against the provider snapshot of the release right before it.'
    + (nextText
      ? ` Upgrade to ${nextText} first (npm run sync-all -- --apply --to ${nextText}), merge it, then repeat until ${target}.`
      : ` Upgrade to the release right after ${installed} first (npm run sync-all -- --apply --to <that version>), merge it, then repeat until ${target}.`)
    + ' See docs/04-ds-upgrade.md, "One release at a time".'
}
