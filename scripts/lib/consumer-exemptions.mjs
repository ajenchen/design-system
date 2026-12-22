#!/usr/bin/env node
/**
 * 出貨給產品的檢查在產品端的帳(BL-711):每道檢查在產品 repo 擋了幾次、誤擋幾次(產品寫豁免)、漏了幾次 ——
 * 由產品回傳的 governance:check --json 收據與 consumer-feedback-triage Step 8 分流紀錄的 escapedDrift 欄現算。唯一實作(純函式 + 讀檔);
 * 讀者:release:status「防線健康」與 scripts/lib/consumer-uiux-coverage.mjs defenseCatches(接線在讀者那邊,本檔不改判紅綠)。
 *
 * 回傳的路(不需要 DS 拿憑證讀產品 repo;用 DS 的 GitHub 憑證讀產品 repo PR 那條路 2026-12-19 實測被代理分類器擋下,不走):
 *   產品在 CI 或本機跑 `npm run governance:check -- --json > governance-check-receipt.json`(範本 docs/04-ds-upgrade.md
 *   「Report the checks back to the design system」),隨升級 PR 的回報或下游回報附上原檔;DS 收件分流(consumer-feedback-triage Step 8)
 *   用 --pack 只留數字、包一層來源(RECEIPT_KIND)存成 RECEIPTS_DIR/<產品>/<DS 版號>.json(這個 repo 是公開的;原檔有產品的路徑、
 *   原始碼、理由原文,不進來),分流紀錄有 escapedDrift 的另存 RECEIPTS_DIR/<產品>/triage-<日期>.json。
 * 三種讀數各自的來源(都由收據原文現算,不手抄):
 *   擋了幾次 = report.evidence.contentDebt.blockedByCheck(這次重播每支檢查擋到幾格幾行,登記過的欠債也算 —— 登記 ≠ 合規);
 *              重播被跳過(evidence.staticReplay.skippedForPreexistingBlocker)或收據的 DS 版還沒有這一欄 → null + 理由(沒量到,不是 0)。
 *   誤擋幾次 = report.evidence.exemptions.byMarker,標記 → 檢查由出貨 hook 原文機械對(markerOwners:fork/hooks 裡逐字出現 `@<標記>:` 的那幾支);
 *              寫豁免 ≠ 誤擋,是「誤擋候選」—— 逐條判誤擋要讀理由(BL-711 第 3 點),本檔只給每道檢查被豁免幾處與對不到檢查的標記。
 *   漏了幾次 = 分流紀錄每筆的 escapedDrift.shouldHaveBlocked(本來該哪道檢查擋;'none' = 沒有任何一道管,算缺口)。
 *   耗時     = report.timing(總耗時、每支 hook 累計),對範本 audit.yml 那個 job 的 timeout-minutes(shippedCheckTimeout;BL-711 接手的
 *              defense-health/failure-class-gap/downstream-install-upgrade-broken/shipped-check-timeout 缺口)。
 * 一份收據都沒有 → ledger.status = 'not-received',formatLedger 印「沒收到」;任何讀數不印 0 代替沒量到(work-process「量不到 ≠ 通過」)。
 * 同一條回傳的路也帶產品自己的候選驗證執行紀錄(G-30 (2)):parseCandidateRecord 解析,release:candidate --record 用它記候選收據,
 *   沒附的收據 release:status 印「產品自己的執行紀錄:沒收到」(scripts/tools/release-orchestrator.mjs formatProductCandidateLines)。
 *
 * CLI:node scripts/lib/consumer-exemptions.mjs [--json] [--dir=<收據資料夾>] [--receipt=<檔>]… [--triage=<檔>]…
 *   收件:… --pack=<產品附的原檔> --product=<產品> --via=<哪一份回報> --received=<YYYY-MM-DD> [--candidate=<候選 commit>] [--dir=…]
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RESULT_MARKER } from './registry-install-runner.mjs'
import { MODE_IDS, RETIRED_MODE_IDS, ROUNDS } from './registry-install-verification.mjs'

export const RECEIPTS_DIR = 'governance/consumer-receipts'
export const RECEIPT_KIND = 'governance-check-receipt'
export const FORK_DIR = 'packages/design-system/ds-canonical/fork'
export const TEMPLATE_AUDIT = 'template/ds-product-template/.github/workflows/audit.yml'
/** 與 scripts/governance-check.mjs EXEMPTION_MARKER_PATTERN 同一個形狀(產品端怎麼數,DS 端就怎麼對)。 */
export const EXEMPTION_MARKER_SOURCE = String.raw`(?:@((?:[a-z][a-z0-9]*-)+(?:ok|allow|skip))|(?<![\w@-])(any-allow|code-quality-allow|overlay-handcraft-allow|menu-item-handcraft-allow)):`
const NOT_RECEIVED = '沒收到'
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const countOf = (value) => Number.isInteger(value) && value >= 0
/** governance:check 自己那道(規則 GOV-UNDEFINED-UTILITY-001)在 blockedByCheck 的鍵:「事件:hook」= UNDEFINED_UTILITY_DEBT_EVENT:UNDEFINED_UTILITY_DEBT_HOOK。 */
export const UNDEFINED_UTILITY_CHECK = 'governance:check:undefined-tailwind-utility'

const pick = (value, keys) => (isObject(value) ? Object.fromEntries(keys.filter((key) => value[key] !== undefined).map((key) => [key, value[key]])) : value)
/**
 * 收件時只留帳要用的數字與檢查名(純函式):逐欄白名單,產品的檔名、原始碼、豁免理由、登記人都不留;originalSha256 對得回原檔。
 * 白名單以外的欄位一律丟掉(不是逐一刪已知的敏感欄),產品的報告日後加新欄也不會漏進來。
 */
export function packReceipt(text, { product, receivedVia, receivedAt, candidateCommit } = {}) {
  const parsed = JSON.parse(text)
  const report = isObject(parsed?.output) ? parsed.output : parsed
  const evidence = isObject(report?.evidence) ? report.evidence : {}
  const blocked = evidence.contentDebt?.blockedByCheck
  return {
    schemaVersion: 1,
    kind: RECEIPT_KIND,
    product,
    dsVersion: evidence.release?.designSystem,
    ...(candidateCommit ? { candidateCommit } : {}),
    receivedVia,
    receivedAt,
    originalSha256: createHash('sha256').update(text).digest('hex'),
    report: {
      ...pick(report, ['schemaVersion', 'ok']),
      evidence: {
        release: pick(evidence.release, ['designSystem', 'storybookConfig']),
        staticReplay: pick(evidence.staticReplay, ['hookExecutions', 'skippedForPreexistingBlocker', 'hooks']),
        exemptions: pick(evidence.exemptions, ['total', 'files', 'byMarker']),
        contentDebt: {
          ...pick(evidence.contentDebt ?? {}, ['recordedFindings', 'unrecordedViolations', 'staleEntries']),
          ...(blocked === undefined ? {} : { blockedByCheck: isObject(blocked) ? Object.fromEntries(Object.entries(blocked).map(([name, row]) => [name, pick(row, ['cells', 'lines'])])) : blocked }),
        },
        ...(isObject(evidence.undefinedUtilities) ? { undefinedUtilities: pick(evidence.undefinedUtilities, ['files', 'findings', 'alreadyRecorded', 'unavailable']) } : {}),
      },
      diagnostics: Array.isArray(report?.diagnostics) ? report.diagnostics.map((item) => pick(item, ['ruleId', 'severity'])) : report?.diagnostics,
      ...(isObject(report?.timing) ? { timing: { ...pick(report.timing, ['schemaVersion', 'totalMs']), replay: { ...pick(report.timing.replay ?? {}, ['wallMs', 'concurrency']), hooks: report.timing.replay?.hooks?.map?.((item) => pick(item, ['hook', 'executions', 'totalMs', 'maxMs'])) } } } : {}),
    },
  }
}

/** 收據(外層來源 + 產品 governance:check --json 的數字)形狀不對的地方;空陣列 = 可讀。 */
export function receiptProblems(envelope) {
  const problems = []
  if (!isObject(envelope)) return ['收據不是 JSON 物件']
  if (envelope.schemaVersion !== 1) problems.push('schemaVersion 要是 1')
  if (envelope.kind !== RECEIPT_KIND) problems.push(`kind 要是 ${RECEIPT_KIND}`)
  for (const key of ['product', 'dsVersion', 'receivedVia', 'receivedAt']) {
    if (typeof envelope[key] !== 'string' || !envelope[key].trim()) problems.push(`缺 ${key}(來源要寫得出是誰、哪一版、從哪裡收到)`)
  }
  if (envelope.receivedAt && !/^\d{4}-\d{2}-\d{2}$/.test(envelope.receivedAt)) problems.push('receivedAt 要寫 YYYY-MM-DD')
  const report = envelope.report
  if (!isObject(report)) return [...problems, '缺 report(產品 governance:check --json 的原文)']
  if (report.schemaVersion !== 1 || typeof report.ok !== 'boolean' || !Array.isArray(report.diagnostics) || !isObject(report.evidence)) {
    problems.push('report 不是 governance:check --json 的形狀(schemaVersion / ok / evidence / diagnostics)')
    return problems
  }
  // 公開 repo 只收數字:產品的原文(路徑、原始碼、理由、登記人)沒拿掉 = 整份不收
  const raw = [['report.evidence.exemptions.entries', report.evidence.exemptions?.entries], ['report.evidence.contentDebt.registrations', report.evidence.contentDebt?.registrations], ['report.diagnostics', report.diagnostics.filter((item) => Object.keys(item ?? {}).some((key) => !['ruleId', 'severity'].includes(key)))]]
    .filter(([, value]) => Array.isArray(value) && value.length).map(([field]) => field)
  if (raw.length) problems.push(`${raw.join('、')} 還有產品的原文,這個 repo 是公開的;用 --pack 重存`)
  if (envelope.candidateCommit !== undefined && !/^[0-9a-f]{40}$/.test(envelope.candidateCommit)) problems.push('candidateCommit 要是 40 碼 commit')
  // 每一欄各自指名(JSON.stringify(undefined) = undefined,印成「沒有這一欄」)
  const needCount = (value, field) => { if (!countOf(value)) problems.push(`${field} 要是非負整數,實得 ${value === undefined ? '沒有這一欄' : JSON.stringify(value)}`) }
  const ranVersion = report.evidence.release?.designSystem
  if (typeof ranVersion !== 'string' || !ranVersion) problems.push('缺 report.evidence.release.designSystem(讀不到產品實際裝的 DS 版)')
  else if (envelope.dsVersion && envelope.dsVersion !== ranVersion) problems.push(`dsVersion 寫 ${envelope.dsVersion},report.evidence.release.designSystem 是 ${ranVersion}(版本不符)`)
  const replay = report.evidence.staticReplay
  if (!isObject(replay)) problems.push('缺 report.evidence.staticReplay')
  else {
    needCount(replay.hookExecutions, 'report.evidence.staticReplay.hookExecutions')
    if (typeof replay.skippedForPreexistingBlocker !== 'boolean') problems.push('report.evidence.staticReplay.skippedForPreexistingBlocker 要是 true / false')
    if (!Array.isArray(replay.hooks)) problems.push('缺 report.evidence.staticReplay.hooks')
  }
  const exemptions = report.evidence.exemptions
  if (!isObject(exemptions)) problems.push('缺 report.evidence.exemptions')
  else {
    needCount(exemptions.total, 'report.evidence.exemptions.total')
    if (!isObject(exemptions.byMarker)) problems.push('缺 report.evidence.exemptions.byMarker')
    else {
      const counts = Object.entries(exemptions.byMarker)
      for (const [marker, n] of counts) needCount(n, `report.evidence.exemptions.byMarker.${marker}`)
      const sum = counts.reduce((total, [, n]) => total + n, 0)
      if (countOf(exemptions.total) && counts.every(([, n]) => countOf(n)) && sum !== exemptions.total) problems.push(`report.evidence.exemptions.total 是 ${exemptions.total},byMarker 加起來是 ${sum}`)
    }
  }
  const blocked = report.evidence.contentDebt?.blockedByCheck
  if (blocked !== undefined && !isObject(blocked)) problems.push('report.evidence.contentDebt.blockedByCheck 要是物件')
  else for (const [name, row] of Object.entries(blocked ?? {})) for (const key of ['cells', 'lines']) needCount(row?.[key], `report.evidence.contentDebt.blockedByCheck["${name}"].${key}`)
  const timing = report.timing
  if (timing !== undefined && (!isObject(timing) || !isObject(timing.replay) || !Array.isArray(timing.replay.hooks))) problems.push('report.timing 缺 replay.hooks')
  else if (timing !== undefined) {
    needCount(timing.totalMs, 'report.timing.totalMs')
    timing.replay.hooks.forEach((item, index) => { for (const key of ['executions', 'totalMs']) needCount(item?.[key], `report.timing.replay.hooks[${index}].${key}`) })
  }
  return problems
}

/** 檢查名:重播標籤「事件:檔名」與 blockedByCheck 的鍵去掉事件,同一支 hook 的 Pre / Post 併成一道(產品看到的是同一支檔)。 */
export const checkName = (label) => String(label).replace(/^(?:PreToolUse|PostToolUse):/, '')

/**
 * 標記登記處:這支 hook 列出所有標記、只查「標記後面有沒有寫理由」,本身不被任何標記豁免 —— 不算標記的主人
 * (fork/hooks/check_escape_marker_abuse.sh 檔頭「(<hook> escape)」逐條寫明真正的主人)。
 */
export const MARKER_REGISTRY_CHECKS = ['check_escape_marker_abuse.sh']

/**
 * 標記 → 擁有它的出貨檢查:出貨 hook(fork/hooks/*.sh|py)與 governance:check 本體及其 lib(fork/consumer/*.mjs、fork/consumer/lib/*.mjs)
 * 原文裡逐字出現 `@<標記>:`(或無 @ 的四個舊標記 `<標記>:`)的那幾支,扣掉 MARKER_REGISTRY_CHECKS;不手寫對照表。
 * 同一個標記被幾支檢查認(例:story-baseline-allow 同時豁免 consumer_app r2、ds_anchor、story_invariants),每支各記一次。
 */
export function markerOwners(forkDir = FORK_DIR) {
  const owners = new Map()
  const sources = [
    ...readdirSync(join(forkDir, 'hooks')).filter((name) => /\.(?:sh|py)$/.test(name)).map((name) => [name, join(forkDir, 'hooks', name)]),
    ...['consumer', join('consumer', 'lib')].flatMap((dir) => (existsSync(join(forkDir, dir))
      ? readdirSync(join(forkDir, dir)).filter((name) => name.endsWith('.mjs')).map((name) => [name, join(forkDir, dir, name)])
      : [])),
  ].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  for (const [name, path] of sources) {
    if (MARKER_REGISTRY_CHECKS.includes(name)) continue
    const text = readFileSync(path, 'utf8')
    for (const match of text.matchAll(new RegExp(EXEMPTION_MARKER_SOURCE, 'g'))) {
      const marker = match[1] || match[2]
      if (!owners.has(marker)) owners.set(marker, new Set())
      owners.get(marker).add(name)
    }
  }
  return new Map([...owners].map(([marker, set]) => [marker, [...set].sort()]))
}

/** 一份收據 → 每道檢查的讀數;讀不到的寫 null 並附理由(不寫 0)。 */
export function summarizeReceipt(envelope, owners) {
  const report = envelope.report
  const replay = report.evidence.staticReplay || {}
  const blockedByCheck = report.evidence.contentDebt?.blockedByCheck
  const blockedWhy = replay.skippedForPreexistingBlocker
    ? '重播被既存 BLOCKER 跳過(staticReplay.skippedForPreexistingBlocker),擋了幾次沒量到'
    : !countOf(replay.hookExecutions) || replay.hookExecutions === 0
      ? '重播 0 次,擋了幾次沒量到'
      : blockedByCheck === undefined
        ? `收據的 DS 版(${envelope.dsVersion})還沒有 evidence.contentDebt.blockedByCheck,擋了幾次沒量到`
        : null
  // 這次真的跑過的檢查才有「擋 0」;只在豁免清單出現的(沒重播)= 沒量到
  const ran = new Set([...(replay.hooks || []), ...Object.keys(blockedByCheck || {})].map(checkName))
  if (report.evidence.undefinedUtilities?.files > 0 && report.evidence.undefinedUtilities.unavailable?.length === 0) ran.add(UNDEFINED_UTILITY_CHECK)
  const checks = new Map()
  const row = (name) => {
    if (!checks.has(name)) checks.set(name, { blocked: blockedWhy || !ran.has(name) ? null : { cells: 0, lines: 0 }, exempted: 0, timing: null })
    return checks.get(name)
  }
  for (const name of ran) row(name)
  if (!blockedWhy) {
    for (const [label, value] of Object.entries(blockedByCheck)) {
      const target = row(checkName(label)).blocked
      target.cells += value.cells
      target.lines += value.lines
    }
  }
  const unmapped = {}
  for (const [marker, count] of Object.entries(report.evidence.exemptions.byMarker)) {
    const owned = owners.get(marker) || []
    if (!owned.length) unmapped[marker] = count
    for (const name of owned) row(name).exempted += count
  }
  const timing = isObject(report.timing) ? report.timing : null
  if (timing) {
    for (const item of timing.replay.hooks) {
      const target = row(checkName(item.hook))
      target.timing = target.timing || { executions: 0, totalMs: 0 }
      target.timing.executions += item.executions
      target.timing.totalMs += item.totalMs
    }
  }
  return {
    product: envelope.product,
    dsVersion: envelope.dsVersion,
    ...(envelope.candidateCommit ? { candidateCommit: envelope.candidateCommit } : {}),
    receivedVia: envelope.receivedVia,
    receivedAt: envelope.receivedAt,
    ok: report.ok,
    blockedWhy,
    exemptionsTotal: report.evidence.exemptions.total,
    unmappedExemptions: unmapped,
    timing: timing ? { totalMs: timing.totalMs, replayWallMs: timing.replay.wallMs ?? null, concurrency: timing.replay.concurrency ?? null } : null,
    timingWhy: timing ? null : `收據的 DS 版(${envelope.dsVersion})還沒有 report.timing,耗時沒量到`,
    checks: Object.fromEntries([...checks].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
  }
}

/** 分流紀錄(Step 8;陣列或 {items: [...]})裡 escapedDrift 欄形狀不對的地方。 */
export function triageProblems(records) {
  const list = Array.isArray(records) ? records : records?.items
  if (!Array.isArray(list)) return ['分流紀錄要是陣列或 {items: [...]}']
  const problems = []
  for (const record of list) {
    const drift = record?.escapedDrift
    if (drift === undefined || drift === null) continue
    const id = record?.id ?? '(沒有 id)'
    if (!isObject(drift)) { problems.push(`${id}:escapedDrift 要是物件或 null`); continue }
    if (typeof drift.drift !== 'string' || !drift.drift.trim()) problems.push(`${id}:escapedDrift.drift 要寫事後找到的漂移(檔:行 + 一句)`)
    if (typeof drift.shouldHaveBlocked !== 'string' || !drift.shouldHaveBlocked.trim()) problems.push(`${id}:escapedDrift.shouldHaveBlocked 要寫本來該擋的檢查(出貨 hook 檔名 / governance:check 規則 id / none)`)
    if (typeof drift.why !== 'string' || !drift.why.trim()) problems.push(`${id}:escapedDrift.why 要寫為什麼沒擋`)
  }
  return problems
}

/**
 * 每道檢查漏了幾次(本來該它擋);'none' = 沒有任何一道檢查管的漂移(缺口)。
 * judged = 有 escapedDrift 欄的筆數(null = 判過、不是事後找到的漂移);0 筆判過 = 漏了幾次沒量到,不是 0(舊格式沒有這一欄)。
 */
export function escapedByCheck(recordSets) {
  const byCheck = {}
  let judged = 0
  for (const records of recordSets) {
    for (const record of (Array.isArray(records) ? records : records?.items) || []) {
      if (!isObject(record) || !Object.hasOwn(record, 'escapedDrift')) continue
      judged += 1
      const target = record.escapedDrift?.shouldHaveBlocked
      if (typeof target !== 'string' || !target.trim()) continue
      byCheck[target.trim()] = (byCheck[target.trim()] || 0) + 1
    }
  }
  return { judged, byCheck }
}

/** 收據與分流紀錄 → 帳。沒有任何收據 → status 'not-received'(讀者印「沒收到」,不印 0)。 */
export function defenseLedger({ receipts = [], triage = [], owners }) {
  const escaped = escapedByCheck(triage)
  if (!receipts.length) return { status: 'not-received', receipts: [], escaped, checks: {} }
  const summaries = receipts.map((envelope) => summarizeReceipt(envelope, owners))
  const checks = {}
  for (const summary of summaries) {
    for (const [name, value] of Object.entries(summary.checks)) {
      const row = checks[name] || (checks[name] = { blocked: null, blockedMeasuredIn: 0, exempted: 0, escaped: 0 })
      if (value.blocked) {
        row.blocked = row.blocked || { cells: 0, lines: 0 }
        row.blocked.cells += value.blocked.cells
        row.blocked.lines += value.blocked.lines
        row.blockedMeasuredIn += 1
      }
      row.exempted += value.exempted
    }
  }
  for (const [name, count] of Object.entries(escaped.byCheck)) {
    const row = checks[name] || (checks[name] = { blocked: null, blockedMeasuredIn: 0, exempted: 0, escaped: 0 })
    row.escaped += count
  }
  return { status: 'received', receipts: summaries, escaped, checks: Object.fromEntries(Object.entries(checks).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) }
}

/** 範本 audit.yml 跑 verify:consumer 那個 job 的 timeout-minutes(讀檔,不手抄;讀不到 → null)。 */
export function templateJobTimeoutMinutes(text) {
  const match = /\n\s+timeout-minutes:\s*(\d+)\s*\n[\s\S]*?npm run verify:consumer/.exec(String(text))
  return match ? Number(match[1]) : null
}

/** 出貨的檢查自己會不會擋住下游(shipped-check-timeout):governance:check 一次的耗時對 job 上限;DS 自己的 CI 在用到 80% 時處理(audit.yml 註解)。 */
export function shippedCheckTimeout(summaries, limitMinutes) {
  if (!summaries.length) return { status: 'not-received', why: `${NOT_RECEIVED}產品回傳的收據` }
  if (!limitMinutes) return { status: 'unmeasured', why: `讀不到 ${TEMPLATE_AUDIT} 的 timeout-minutes` }
  const measured = summaries.filter((summary) => summary.timing)
  if (!measured.length) return { status: 'unmeasured', why: summaries.map((summary) => summary.timingWhy).join(';') }
  const worst = measured.reduce((a, b) => (b.timing.totalMs > a.timing.totalMs ? b : a))
  const share = worst.timing.totalMs / (limitMinutes * 60_000)
  return { status: share > 0.8 ? 'over-80-percent' : 'within', product: worst.product, dsVersion: worst.dsVersion, totalMs: worst.timing.totalMs, limitMinutes, share: Math.round(share * 1000) / 1000 }
}

/** 給人看的表:沒收到印「沒收到」,讀不到的格印理由,不印 0 代替沒量到。 */
export function formatLedger(ledger, timeout) {
  const lines = []
  if (ledger.status === 'not-received') {
    lines.push(`出貨檢查在產品端的帳:${NOT_RECEIVED}產品回傳的 governance:check 收據(${RECEIPTS_DIR}/<產品>/<DS 版號>.json)—— 擋了幾次、誤擋幾次都量不到`)
  } else {
    for (const summary of ledger.receipts) {
      lines.push(`收據:${summary.product} @ ${summary.dsVersion}${summary.candidateCommit ? ` 候選 ${summary.candidateCommit.slice(0, 9)}(不是正式版)` : ''}(${summary.receivedAt},${summary.receivedVia});豁免 ${summary.exemptionsTotal} 處${summary.blockedWhy ? `;${summary.blockedWhy}` : ''}`)
      const unmapped = Object.entries(summary.unmappedExemptions)
      if (unmapped.length) lines.push(`  對不到出貨檢查的標記(產品自己的檢查,或沒有任何檢查認它):${unmapped.map(([marker, count]) => `${marker} ×${count}`).join('、')}`)
    }
    const escapedCell = (row) => (ledger.escaped.judged ? `漏 ${row.escaped} 次` : '漏了幾次沒量到(分流紀錄沒有 escapedDrift 欄)')
    for (const [name, row] of Object.entries(ledger.checks)) {
      const blocked = row.blocked ? `擋 ${row.blocked.cells} 格 ${row.blocked.lines} 行` : '擋了幾次沒量到'
      lines.push(`  ${name}:${blocked};豁免 ${row.exempted} 處;${escapedCell(row)}`)
    }
  }
  if (ledger.status === 'not-received') {
    const escapedOnly = Object.entries(ledger.escaped.byCheck)
    lines.push(ledger.escaped.judged
      ? `分流紀錄判過 ${ledger.escaped.judged} 筆,事後找到的漂移(本來該哪道檢查擋):${escapedOnly.length ? escapedOnly.map(([name, count]) => `${name} ×${count}`).join('、') : '沒有'}`
      : '分流紀錄的漏擋:沒量到(沒有任何一筆有 escapedDrift 欄)')
  }
  if (timeout) {
    lines.push(timeout.status === 'within' || timeout.status === 'over-80-percent'
      ? `governance:check 在產品端最久 ${(timeout.totalMs / 1000).toFixed(0)} 秒(${timeout.product} @ ${timeout.dsVersion}),job 上限 ${timeout.limitMinutes} 分的 ${(timeout.share * 100).toFixed(1)}%${timeout.status === 'over-80-percent' ? ' —— 超過 80%' : ''}`
      : `governance:check 在產品端的耗時:${timeout.why}`)
  }
  return lines
}

/** 讀 RECEIPTS_DIR(或指定的檔):收據、分流紀錄、形狀問題。資料夾不存在 = 一份都沒收到(不是錯)。 */
export function readConsumerReturns({ root = process.cwd(), dir = RECEIPTS_DIR, receiptFiles = [], triageFiles = [] } = {}) {
  const receipts = []
  const triage = []
  const problems = []
  const files = [...receiptFiles.map((file) => ({ file, kind: 'receipt' })), ...triageFiles.map((file) => ({ file, kind: 'triage' }))]
  const base = resolve(root, dir)
  if (!receiptFiles.length && !triageFiles.length && existsSync(base)) {
    for (const product of readdirSync(base).sort()) {
      const productDir = join(base, product)
      if (!statSync(productDir).isDirectory()) {
        if (product.endsWith('.json')) problems.push(`${dir}/${product}:放錯位置,收據要放 ${dir}/<產品>/<DS 版號>.json`)
        continue
      }
      for (const name of readdirSync(productDir).sort()) {
        if (!name.endsWith('.json')) continue
        files.push({ file: `${dir}/${product}/${name}`, kind: name.startsWith('triage-') ? 'triage' : 'receipt', place: { product, dsVersion: name.slice(0, -'.json'.length) } })
      }
    }
  }
  for (const { file, kind, place } of files) {
    let parsed
    try { parsed = JSON.parse(readFileSync(resolve(root, file), 'utf8')) } catch (error) { problems.push(`${file}:讀不懂(${error.message})`); continue }
    const found = kind === 'receipt' ? receiptProblems(parsed) : triageProblems(parsed)
    // 資料夾裡的收據:路徑與內容要是同一個產品、同一版
    if (kind === 'receipt' && place) for (const key of ['product', 'dsVersion']) if (parsed?.[key] && parsed[key] !== place[key]) found.push(`${key} 寫 ${parsed[key]},路徑是 ${place[key]}`)
    if (found.length) { problems.push(...found.map((problem) => `${file}:${problem}`)); continue }
    ;(kind === 'receipt' ? receipts : triage).push(parsed)
  }
  return { receipts, triage, problems }
}

/** release:status「防線健康」用:讀收據資料夾、對出貨 hook、讀範本 job 上限,一次給齊(讀不到的照實寫,不丟例外)。 */
export function readConsumerLedger(root = process.cwd()) {
  const read = readConsumerReturns({ root })
  const ledger = defenseLedger({ receipts: read.receipts, triage: read.triage, owners: markerOwners(join(root, FORK_DIR)) })
  const auditPath = join(root, TEMPLATE_AUDIT)
  const limit = existsSync(auditPath) ? templateJobTimeoutMinutes(readFileSync(auditPath, 'utf8')) : null
  return { ledger, timeout: shippedCheckTimeout(ledger.receipts, limit), problems: read.problems }
}

/** 防線健康的那幾行(縮排與符號照 formatDefenseHealthLines);讀不到 = 一行理由。 */
export function formatConsumerLedgerLines(reading) {
  if (reading === undefined) return []
  if (!reading || reading.error) return [`   ⚠️ 出貨檢查在產品端的帳:量不到(${reading?.error || '沒有讀數'};${RECEIPTS_DIR})`]
  return [
    ...formatLedger(reading.ledger, reading.timeout).map((line, index) => `   ${index ? '   ' : 'ⓘ '}${line}`),
    ...reading.problems.map((problem) => `      ⚠️ ${problem}`),
  ]
}

/**
 * 產品自己的候選驗證執行紀錄(G-30 (2)):產品跑 `node scripts/verify-registry-install.mjs --candidate=<候選 tgz>` 的輸出原樣附回
 * (範本 docs/04-ds-upgrade.md「Report the checks back to the design system」),DS 記候選收據時用
 * `npm run release:candidate -- … --record <那份輸出檔>` 讀它,不再只照回報手打 --result。
 * 讀的是 runner 印的機器格式那一行(RESULT_MARKER + JSON 陣列,scripts/lib/registry-install-runner.mjs summarize / runCli);
 * 前面帶時間戳或縮排(CI log)照認。每一格 { cell: '<模式>/<回合>', result: green | red | skipped },儀器失效 = [{ cell: 'all', result: 'instrument' }]。
 * 每個模式的結論:任何一格 red → fail;每個回合都 green → pass;skipped / instrument / 缺回合 → 沒量到(missing,寫為什麼),不算 pass 也不算 fail。
 * 形狀不對(沒有那一行、JSON 壞、不認得的格 / 模式 / 回合 / 結果、同一格出現兩次)→ problems 逐條指名,收據不收。純函式。
 */
export function parseCandidateRecord(texts, { modeIds = MODE_IDS, rounds = ROUNDS } = {}) {
  const list = (Array.isArray(texts) ? texts : [texts]).map((text) => String(text ?? ''))
  const problems = []
  const rows = []
  list.forEach((text, fileIndex) => {
    const where = list.length > 1 ? `第 ${fileIndex + 1} 份紀錄` : '紀錄'
    const lines = text.split('\n').filter((line) => line.includes(RESULT_MARKER))
    if (!lines.length) problems.push(`${where}沒有 ${RESULT_MARKER.trim()} 那一行(要附 verify-registry-install 的完整輸出,不是摘要)`)
    for (const line of lines) {
      let parsed
      try { parsed = JSON.parse(line.slice(line.indexOf(RESULT_MARKER) + RESULT_MARKER.length).trim()) } catch { parsed = null }
      if (!Array.isArray(parsed) || !parsed.length) { problems.push(`${where}的 ${RESULT_MARKER.trim()} 那一行不是 JSON 陣列`); continue }
      rows.push(...parsed)
    }
  })
  const seen = new Set()
  const byMode = new Map(modeIds.map((mode) => [mode, new Map()]))
  let instrument = null
  for (const row of rows) {
    const cell = isObject(row) && typeof row.cell === 'string' ? row.cell : null
    const result = isObject(row) ? row.result : null
    if (!cell) { problems.push(`有一格沒有 cell:${JSON.stringify(row)}`); continue }
    if (seen.has(cell)) { problems.push(`${cell} 出現兩次(同一格只能有一個結果)`); continue }
    seen.add(cell)
    if (cell === 'all') {
      if (result !== 'instrument') problems.push(`all 那一格只會是 instrument,實得 ${result}`)
      else instrument = typeof row.why === 'string' && row.why ? row.why : '儀器失效'
      continue
    }
    const [mode, round, extra] = cell.split('/')
    const replacement = RETIRED_MODE_IDS[mode]
    if (extra !== undefined || !byMode.has(mode)) problems.push(replacement ? `${cell}:${mode} 是退場的驗證格(現在是 ${replacement})` : `${cell}:不是現行的驗證格(${modeIds.join(' / ')})`)
    else if (!rounds.includes(round)) problems.push(`${cell}:不認得的回合 ${round}(${rounds.join(' / ')})`)
    else if (!['green', 'red', 'skipped'].includes(result)) problems.push(`${cell}:不認得的結果 ${result}(green / red / skipped)`)
    else byMode.get(mode).set(round, { result, why: typeof row.why === 'string' ? row.why : null })
  }
  const results = {}
  const missing = []
  for (const [mode, cells] of byMode) {
    if ([...cells.values()].some((cell) => cell.result === 'red')) { results[mode] = 'fail'; continue }
    const gaps = rounds.flatMap((round) => {
      const cell = cells.get(round)
      if (!cell) return [`${mode}/${round} ${instrument ? `儀器失效(${instrument})` : '紀錄裡沒有'}`]
      return cell.result === 'skipped' ? [`${mode}/${round} skipped${cell.why ? `(${cell.why})` : ''}`] : []
    })
    if (gaps.length) missing.push({ mode, why: gaps.join(';') })
    else results[mode] = 'pass'
  }
  return { problems, rows, results, missing, sha256: list.map((text) => createHash('sha256').update(text).digest('hex')) }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const values = (name) => args.filter((arg) => arg.startsWith(`--${name}=`)).map((arg) => arg.slice(name.length + 3))
  const root = process.cwd()
  const dir = values('dir')[0] || RECEIPTS_DIR
  if (values('pack')[0]) {
    const packed = packReceipt(readFileSync(resolve(root, values('pack')[0]), 'utf8'), { product: values('product')[0], receivedVia: values('via')[0], receivedAt: values('received')[0], candidateCommit: values('candidate')[0] })
    const problems = receiptProblems(packed)
    if (!/^[A-Za-z0-9._-]+$/.test(packed.product ?? '') || !/^[A-Za-z0-9.-]+$/.test(packed.dsVersion ?? '')) problems.push('product 與 DS 版號會當成資料夾與檔名,只收英數、點、底線、連字號')
    if (problems.length) { for (const problem of problems) console.error(`❌ ${problem}`); process.exit(1) }
    const target = resolve(root, dir, packed.product, `${packed.dsVersion}.json`)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, `${JSON.stringify(packed, null, 2)}\n`)
    console.log(`✓ 收據存進 ${dir}/${packed.product}/${packed.dsVersion}.json(只留數字)`)
  }
  const read = readConsumerReturns({ root, dir, receiptFiles: values('receipt'), triageFiles: values('triage') })
  const ledger = defenseLedger({ receipts: read.receipts, triage: read.triage, owners: markerOwners(join(root, FORK_DIR)) })
  const auditPath = join(root, TEMPLATE_AUDIT)
  const limit = existsSync(auditPath) ? templateJobTimeoutMinutes(readFileSync(auditPath, 'utf8')) : null
  const timeout = shippedCheckTimeout(ledger.receipts, limit)
  if (args.includes('--json')) process.stdout.write(`${JSON.stringify({ ...ledger, timeout, problems: read.problems }, null, 2)}\n`)
  else {
    for (const line of formatLedger(ledger, timeout)) console.log(line)
    for (const problem of read.problems) console.log(`❌ ${problem}`)
  }
  process.exitCode = read.problems.length ? 1 : 0
}
