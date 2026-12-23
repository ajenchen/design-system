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
  + ' use its own one-time reviewed full-snapshot route instead, also in the DS authority checkout'
  + ' (the design-system repo; a product repo does not have this script): `node scripts/tools/consumer-fullsnapshot-upgrade.mjs`'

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

// ── 退出升級鏈的版本(已發布、卻沒有任何 repo 接得上;已發布兩邊都不可變,所以永遠修不好)────────────────────────
// 逐版升級的「下一版」是唯一的路。某一版若連它前一版的升級程式都讀不下它出貨的資料,那一版就退出升級鏈:
//   · 它的下一版直接綁它的前一版 —— provider lifecycle 帳本不留它的快照(sync-version-to-all-manifests.mjs bump 時自動丟掉),
//     版號檢查改以「最近一個沒退出的已發布 tag」為準(同檔 --check),所以手上是前一版的 repo 走一般升級就能直接升到下一版;
//   · 「下一版」的計算跳過它(本檔 nextConsumerVersion:DS 發版第 5 步派工與 sync-all 的跳版訊息同一支);
//   · 手上正好是那一版的 repo 沒有一般升級可走(下一版綁的不是它),DS 發版第 5 步不派工(release-orchestrator.mjs 讀 withdrawnRelease),
//     不能自動升級。可能的路有兩條,都沒有實證(AI 推導:沒有「從退出版本走這兩條」的測試或收據):
//     (a) 由 design-system owner 評估 reviewed control-plane update(入口 consumerctl plan-control-plane-update)。前提:這個 repo
//         第一次做 control-plane update(infra/governance/lib/consumer-bootstrap.mjs 只在 binding.priorControlPlaneUpdate === null 時
//         呼叫 validateFirstBaselineReceipt;做過的要接上前一筆被接受的 incoming 快照,接不上就 GOV-UPGRADE-LINEAGE-001),而且
//         profile 在 reviewedControlPlaneUpdate 的 entryProfiles 或 establishedProfiles(同檔 loadControlPlaneUpdateBindings);
//         legacy profile 走不到(本檔上方 REVIEWED_CONTROL_PLANE_UPDATE_ROUTE 的說明)。那支驗證本身不看版本。
//     (b) 用下一版重新安裝一個 repo,再把產品內容搬過去。
// 消費端文件:docs/04-ds-upgrade.md「Withdrawn releases」。判定表在 scripts/tests/test-skipped-release-upgrade.mjs(帳本與檢查:test-sync-version-safety.mjs)。
// 注意:已發布的舊版印的是它自己那份訊息(升級只執行 protected main 上的程式),這份登記改不了舊版印的字。
export const WITHDRAWN_RELEASES = Object.freeze([
  Object.freeze({
    version: '0.1.0-beta.164',
    previous: '0.1.0-beta.163',
    stopsWith: 'installed manifest.materializers.hookViews.claude-settings-json-v1 has an open or incomplete shape',
    reason: 'the 0.1.0-beta.163 upgrade scripts cannot read the hook settings that 0.1.0-beta.164 ships',
  }),
])

/** version(可帶 v)是登記的退出版本 → 回那筆登記,否則 null。純函式。 */
export function withdrawnRelease(version, withdrawn = WITHDRAWN_RELEASES) {
  if (typeof version !== 'string' || !version) return null
  const exact = version.replace(/^v/, '')
  return withdrawn.find(entry => entry.version === exact) ?? null
}

/** 手上正好是退出版本時的人話:不叫人重試、不叫人改受管的程式,指向真正能走的路。 */
export function withdrawnReleaseMessage(entry, target = null) {
  return `${entry.version} was withdrawn from the upgrade chain: ${entry.reason} (they stop with "${entry.stopsWith}"),`
    + ` and both releases are published, so it will not be fixed. The release after it is built directly on ${entry.previous},`
    + ` so no ordinary upgrade starts from ${entry.version}${target ? ` (including the one to ${target})` : ''}.`
    + ' Do not retry and do not edit the managed scripts: this repository cannot be upgraded automatically.'
    + ' There are two possible routes, neither verified yet: ask the design-system owner to assess a reviewed control-plane update'
    + ' (only for a repository that has never had one and whose profile is in the entry or established list; a legacy profile cannot take it),'
    + ` or create a new repository from ${target ?? 'a later release'} and move your product content into it.`
    + ' See docs/04-ds-upgrade.md, "Withdrawn releases".'
}

/**
 * installed 在 tag 順序上的下一個(releaseTagsDesc = 版號由新到舊),跳過退出升級鏈的版本(WITHDRAWN_RELEASES;installed 本身除外,
 * 它要用來定位)。installed 讀不到、不在鏈上、或已是清單最後一個 → 回 currentVersion(不多做假設)。
 */
export function nextConsumerVersion(installed, releaseTagsDesc, currentVersion, withdrawn = WITHDRAWN_RELEASES) {
  if (!installed || !Array.isArray(releaseTagsDesc)) return currentVersion
  const ascending = [...releaseTagsDesc].reverse().map((tag) => String(tag).replace(/^v/, ''))
    .filter((version) => version === installed || !withdrawnRelease(version, withdrawn))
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

/** 跳版時的訊息。next 不知道(讀不到 tag 清單)時只說「<installed> 之後的那一版」,不猜版號;手上是退出版本時改指 withdrawnReleaseMessage。 */
export function skippedReleaseUpgradeMessage({ target, installed, boundPrevious, next = null }) {
  const nextText = next && next !== target ? next : null
  const withdrawn = withdrawnRelease(installed)
  if (withdrawn) {
    return `${target} can only be applied on top of ${boundPrevious}, but this repository is on ${installed}. ${withdrawnReleaseMessage(withdrawn, target)}`
  }
  return `${target} can only be applied on top of ${boundPrevious}, but this repository is on ${installed}.`
    + ' Design-system upgrades go one release at a time: each release is verified against the provider snapshot of the release right before it.'
    + (nextText
      ? ` Upgrade to ${nextText} first (npm run sync-all -- --apply --to ${nextText}), merge it, then repeat until ${target}.`
      : ` Upgrade to the release right after ${installed} first (npm run sync-all -- --apply --to <that version>), merge it, then repeat until ${target}.`)
    + ' See docs/04-ds-upgrade.md, "One release at a time".'
}
