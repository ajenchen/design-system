#!/usr/bin/env node
// @implements AGENTS.md#本專案 AI 治理核心 「強制層 = provider-neutral governance verifier、受保護 CI 與外部 required check;只有這些控制實際啟用且證據綁定當次 commit 才可宣稱 compliant」
// 產品的內容欠債基準:舊違規登記後不擋,新增或變多照擋,修掉要縮。從 test-consumer-governance.mjs 拆出來(那一支一次跑完要 11 分以上,獨佔一台機器)。

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createConsumerCleanRoom } from '../lib/consumer-clean-room.mjs'
import { compareUtf8Bytes } from '../lib/provider-lifecycle.mjs'

const { root, mirror, dsDest, sha, runCheck, runCheckScript, runDebt, expectFailure, cleanup } = createConsumerCleanRoom()

try {
  // ── 2026-11-26 產品 canary 缺陷 2:內容欠債基準(只擋新增 / 增加,基準只准縮小)──
  const debtBaselinePath = join(mirror, 'governance/content-debt-baseline.json')
  const legacyInvoice = join(mirror, 'apps/template/src/LegacyInvoiceTable.tsx')
  const legacyRefund = join(mirror, 'apps/template/src/LegacyRefundBanner.tsx')
  writeFileSync(legacyInvoice, `export const LegacyInvoiceTable = () => <table style={{ padding: '13px', color: '#ff0000' }}><tbody><tr><td>INV-2041</td></tr></tbody></table>\n`)
  // 第二行的 px-4 讓這一檔另有一格 layout-space 欠債(BL-157:下面驗「已登記的格多一行 → 訊息只引那一行的原文與行號」)
  const legacyRefundContent = `export const LegacyRefundBanner = () => <div className="bg-popover text-popover-foreground">Refund pending</div>\nexport const LegacyRefundNote = () => <p className="px-4">Refund RF-2041 is on hold</p>\n`
  writeFileSync(legacyRefund, legacyRefundContent)
  const withoutBaseline = expectFailure('GOV-CONTENT-001')
  if (existsSync(debtBaselinePath) || withoutBaseline.report.evidence?.contentDebt?.baseline !== null) {
    throw new Error('a missing baseline must keep the previous all-blocking behavior')
  }
  // 2026-12-04(BL-152):有上限的並行重播。同一份帶違規(兩個檔違反 GOV-CONTENT-001)的 fixture,並行度 1(= 以前的串行)、4、
  // 與預設(依機器)三份報告整份逐位元相同;並行度真的生效:同時在跑的重播子行程 1 → 恰 1、4 → 2..4。印兩種牆鐘(量測)。
  {
    const serialStarted = Date.now()
    const serialRun = runCheck({ replayConcurrency: 1, countReplayConcurrency: true })
    const serialSeconds = ((Date.now() - serialStarted) / 1000).toFixed(1)
    const parallelStarted = Date.now()
    const parallelRun = runCheck({ replayConcurrency: 4, countReplayConcurrency: true })
    const parallelSeconds = ((Date.now() - parallelStarted) / 1000).toFixed(1)
    const violatingFiles = new Set(parallelRun.report.diagnostics
      .filter((d) => d.ruleId === 'GOV-CONTENT-001')
      .map((d) => d.message.split(' violates ')[0]))
    // report.timing(BL-626)每次執行都不同、不進 attestationDigest;其餘整份逐位元比。timing 本身:每支 hook 的次數加總 = 實際啟動的子行程數。
    const withoutTiming = (report) => JSON.stringify({ ...report, timing: null })
    const timingProblems = (run) => {
      const timing = run.report.timing
      const hooks = timing?.replay?.hooks || []
      const executions = hooks.reduce((total, item) => total + item.executions, 0)
      return timing?.schemaVersion !== 1
        || !(timing.totalMs >= 0) || !(timing.replay.wallMs >= 0) || timing.replay.wallMs > timing.totalMs
        || executions !== run.report.evidence.staticReplay.hookExecutions
        || hooks.some((item) => !run.report.evidence.staticReplay.hooks.includes(item.hook) || !(item.totalMs >= item.maxMs) || !(item.maxMs >= 0))
    }
    if (
      serialRun.status === 0
      || violatingFiles.size < 2
      || serialRun.status !== parallelRun.status
      || withoutTiming(serialRun.report) !== withoutTiming(parallelRun.report)
      || withoutTiming(withoutBaseline.report) !== withoutTiming(parallelRun.report)
      || serialRun.report.timing?.replay?.concurrency !== 1
      || parallelRun.report.timing?.replay?.concurrency !== 4
      || timingProblems(serialRun)
      || timingProblems(parallelRun)
      // BL-711:evidence.contentDebt.blockedByCheck 裡重播 hook 擋到的格數加總 = 這次 GOV-CONTENT-001 / 003 的筆數(沒有基準 = 每格一筆診斷;
      // governance:check 自己的未定義 utility 那一格另計)
      || Object.entries(parallelRun.report.evidence.contentDebt.blockedByCheck || {})
        .filter(([check]) => !check.startsWith('governance:check:'))
        .reduce((total, [, row]) => total + row.cells, 0)
        !== parallelRun.report.diagnostics.filter((d) => d.ruleId === 'GOV-CONTENT-001' || d.ruleId === 'GOV-CONTENT-003').length
      || !Object.values(parallelRun.report.evidence.contentDebt.blockedByCheck || {}).every((row) => row.lines >= row.cells)
    ) {
      throw new Error(`bounded parallel replay changed the report:${JSON.stringify({
        violatingFiles: [...violatingFiles],
        serial: serialRun.report.diagnostics,
        parallel: parallelRun.report.diagnostics,
        timing: [serialRun.report.timing, parallelRun.report.timing],
      })}`)
    }
    if (
      serialRun.concurrency?.peak !== 1
      || !(parallelRun.concurrency?.peak >= 2 && parallelRun.concurrency.peak <= 4)
      || serialRun.concurrency.children !== parallelRun.report.evidence.staticReplay.hookExecutions
      || parallelRun.concurrency.children !== serialRun.concurrency.children
    ) {
      throw new Error(`replay concurrency was not what was asked for:${JSON.stringify({ serial: serialRun.concurrency, parallel: parallelRun.concurrency })}`)
    }
    console.log(`✅ positive: bounded parallel replay keeps the whole report byte-identical(違規 ${violatingFiles.size} 檔;hook 執行 ${parallelRun.report.evidence.staticReplay.hookExecutions} 次;並行度 1:${serialSeconds} 秒、同時最多 ${serialRun.concurrency.peak};並行度 4:${parallelSeconds} 秒、同時最多 ${parallelRun.concurrency.peak})`)
  }
  {
    const badConcurrency = runCheckScript(['--json', '--replay-concurrency', '0'])
    if (badConcurrency.status !== 64 || !badConcurrency.stderr.includes('--replay-concurrency <1-64>')) {
      throw new Error(`--replay-concurrency 0 must be refused as usage:${badConcurrency.status} ${badConcurrency.stderr}`)
    }
  }
  // 2026-12-04(BL-152 第 2、3 步):副檔名預篩 + 同一個 app 的 escape 標記計數只掃一次。同一份帶違規的 fixture
  //(上面兩個 GOV-CONTENT-001 檔 + 這裡加的 11 個帶標記的檔,app 存量 > 每個 app 10 個的額度,其中一檔理由太短 → escape 計數擋),
  // 預設(兩件都做)與 --replay-reference(兩件都不做 = 2026-12-04 以前的重播)兩份報告:診斷逐筆相同、ok / status 相同,
  // evidence 只有 staticReplay 的計數與開關不同,且預設的 hookExecutions + prefilteredPairs = 參照的 hookExecutions。
  // 共用掃描真的生效:預設那次子行程都拿到同一個私有暫存夾、裡面只出現 1 筆紀錄(只有 apps/template 一個 app);參照那次沒有暫存夾。
  {
    const markerFiles = []
    for (let index = 1; index <= 11; index += 1) {
      const file = join(mirror, 'apps/template/src', `ReplayMemoSeed${index}.tsx`)
      writeFileSync(file, index === 11
        ? `// @ds-misuse-allow: 暫時\nexport const ReplayMemoSeed${index} = () => <div>Seed ${index}</div>\n`
        : `// @ds-misuse-allow: 這一列是唯讀摘要,刻意不用可互動的 MenuItem(第 ${index} 列)\nexport const ReplayMemoSeed${index} = () => <div>Seed ${index}</div>\n`)
      markerFiles.push(file)
    }
    const optimizedRun = runCheck({ countReplayConcurrency: true })
    const referenceRun = runCheck({ countReplayConcurrency: true, replayReference: true })
    for (const file of markerFiles) rmSync(file)
    const withoutReplayCounters = (report) => JSON.stringify({
      ...report,
      attestationDigest: null,
      timing: null,
      evidence: {
        ...report.evidence,
        staticReplay: { ...report.evidence.staticReplay, hookExecutions: null, prefilteredPairs: null, pathPrefilter: null, scanMemo: null },
      },
    })
    const optimized = optimizedRun.report.evidence.staticReplay
    const reference = referenceRun.report.evidence.staticReplay
    const ratchetBlocked = (run) => run.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-001'
      && d.message.includes('ReplayMemoSeed11.tsx')
      && d.message.includes('check_escape_marker_abuse.sh'))
    if (
      optimizedRun.status === 0
      || optimizedRun.status !== referenceRun.status
      || !ratchetBlocked(optimizedRun)
      || JSON.stringify(optimizedRun.report.diagnostics) !== JSON.stringify(referenceRun.report.diagnostics)
      || withoutReplayCounters(optimizedRun.report) !== withoutReplayCounters(referenceRun.report)
      || optimized.pathPrefilter !== true || optimized.scanMemo !== true
      || reference.pathPrefilter !== false || reference.scanMemo !== false
      || reference.prefilteredPairs !== 0
      || !(optimized.prefilteredPairs > 0)
      || optimized.hookExecutions + optimized.prefilteredPairs !== reference.hookExecutions
      || optimizedRun.concurrency?.children !== optimized.hookExecutions
      || referenceRun.concurrency?.children !== reference.hookExecutions
    ) {
      throw new Error(`replay path prefilter / scan memo changed the report:${JSON.stringify({
        status: [optimizedRun.status, referenceRun.status],
        ratchetBlocked: [ratchetBlocked(optimizedRun), ratchetBlocked(referenceRun)],
        optimized,
        reference,
        children: [optimizedRun.concurrency?.children, referenceRun.concurrency?.children],
        optimizedDiagnostics: optimizedRun.report.diagnostics,
        referenceDiagnostics: referenceRun.report.diagnostics,
      })}`)
    }
    if (
      optimizedRun.concurrency?.memoDirectories !== 1
      || optimizedRun.concurrency?.memoEntriesPeak !== 1
      || referenceRun.concurrency?.memoDirectories !== 0
      || referenceRun.concurrency?.memoEntriesPeak !== 0
      // BL-626:C24 標頭名單(每個產品 .tsx 都讀)在預設那次寫進同一個暫存夾、參照那次沒有暫存夾;兩份報告上面已比過逐筆相同
      || !optimizedRun.concurrency?.dsMemoModes?.includes('r3-header-names')
      || referenceRun.concurrency?.dsMemoModes?.length !== 0
    ) {
      throw new Error(`replay scan memo was not engaged as designed:${JSON.stringify({ optimized: optimizedRun.concurrency, reference: referenceRun.concurrency })}`)
    }
    console.log(`✅ positive: replay path prefilter + scan memo keep every diagnostic(hook 執行 ${optimized.hookExecutions} 次 + 預篩跳過 ${optimized.prefilteredPairs} 格 = 參照 ${reference.hookExecutions} 次;escape 計數紀錄 ${optimizedRun.concurrency.memoEntriesPeak} 筆;DS 推導值紀錄 ${optimizedRun.concurrency.dsMemoModes.join('、')})`)
  }
  const usage = runDebt('--record')
  if (usage.status !== 64 || existsSync(debtBaselinePath)) throw new Error(`--record without --by/--reason must be refused:${usage.stdout}${usage.stderr}`)
  // --list 在沒有基準時也要完整重播:它列的未登記集合 = 下一步 --record 登記的集合(轉換舊清單時靠它逐筆核對)。
  // 對照組:checker 只在有基準 / record / prune 時完整重播的話,沒有基準的 --list 每檔只剩第一支違規的 hook,下面的比對紅。
  const listed = runDebt('--list')
  const listedCount = /未登記\(會擋;--record 會登記的就是這些\):(\d+) 格 \/ (\d+) 筆/.exec(listed.stdout)
  if (listed.status !== 1 || !listedCount || existsSync(debtBaselinePath) || !listed.stdout.includes('LegacyInvoiceTable.tsx') || !listed.stdout.includes('LegacyRefundBanner.tsx')) {
    throw new Error(`content-debt --list must list every unrecorded finding without writing:${listed.stdout}\n${listed.stderr}`)
  }
  const recorded = runDebt('--record', '--by', 'Ada Chen (payments lead)', '--reason', 'Existing invoice and refund screens predate the 0.1.0-beta.151 upgrade; cleanup planned for Q1')
  if (recorded.status !== 0 || !existsSync(debtBaselinePath)) throw new Error(`content-debt record failed:${recorded.stdout}\n${recorded.stderr}`)
  const recordedBaseline = JSON.parse(readFileSync(debtBaselinePath, 'utf8'))
  const recordedCount = recordedBaseline.entries.length
  if (
    recordedCount < 2
    || !recordedBaseline.entries.some((entry) => entry.file === 'apps/template/src/LegacyInvoiceTable.tsx')
    || !recordedBaseline.entries.some((entry) => entry.file === 'apps/template/src/LegacyRefundBanner.tsx')
    || recordedBaseline.registrations.length !== 1
    || recordedBaseline.registrations[0].by !== 'Ada Chen (payments lead)'
    || !recorded.stdout.includes(`recordedContentDebt=${recordedCount}`)
    || !recorded.stdout.includes('Ada Chen (payments lead)')
    || JSON.stringify(recordedBaseline).includes(mirror)
  ) throw new Error(`content-debt record did not name its owner, count, or stay path-independent:${recorded.stdout}\n${JSON.stringify(recordedBaseline, null, 2)}`)
  const recordedFindings = recordedBaseline.entries.reduce((total, entry) => total + entry.items.length, 0)
  if (Number(listedCount[1]) !== recordedCount || Number(listedCount[2]) !== recordedFindings) {
    throw new Error(`--list showed ${listedCount[1]} cells / ${listedCount[2]} findings but --record registered ${recordedCount} / ${recordedFindings}:\n${listed.stdout}`)
  }
  console.log(`✅ positive: --list without a baseline shows exactly what --record registers (${recordedCount} cells / ${recordedFindings} findings)`)
  const baselined = runCheck()
  const debtInfo = baselined.report.diagnostics.find((d) => d.ruleId === 'GOV-CONTENT-DEBT-003')
  if (
    baselined.status !== 0
    || !baselined.report.ok
    || debtInfo?.severity !== 'INFO'
    || !debtInfo.message.includes(`recordedContentDebt=${recordedCount}`)
    || !debtInfo.message.includes('not content compliance')
    || baselined.report.evidence?.contentDebt?.recordedContentDebt !== recordedCount
  ) throw new Error(`recorded content debt still blocks or is not reported:${JSON.stringify(baselined.report.diagnostics)}`)
  console.log(`✅ positive: recorded content debt does not block and is reported as recordedContentDebt=${recordedCount}`)

  // 2026-11-27 r72:豁免清單 —— 每次 governance:check 都列出各標記被用幾次(只讀、不擋、不進 attestationDigest)。
  // 對照組:沒有這個檔時 cat-solid-ok 不在 byMarker 裡;加了之後計數與逐筆(檔:行 + 理由)都對得上。
  if (baselined.report.evidence?.exemptions?.byMarker?.['cat-solid-ok'] !== undefined) {
    throw new Error(`exemption census counted a marker that is not in the fixture:${JSON.stringify(baselined.report.evidence?.exemptions)}`)
  }
  const exemptionFixture = join(mirror, 'apps/template/src/CampaignBadges.tsx')
  writeFileSync(exemptionFixture, [
    '// @cat-solid-ok: 品牌活動色塊,白字對比已量過',
    'export const SpringBadge = 1 // @cat-solid-ok: 第二處活動色塊,同樣量過對比',
    'export const LiveClock = 2 /* @nondeterministic-ok: 只在使用者操作後產生,截圖不會出現 */',
    '',
  ].join('\n'))
  const census = runCheck()
  const exemptions = census.report.evidence?.exemptions
  if (
    census.status !== 0
    || exemptions?.byMarker?.['cat-solid-ok'] !== 2
    || exemptions?.byMarker?.['nondeterministic-ok'] !== 1
    || !exemptions.entries.some((entry) => entry.file === 'apps/template/src/CampaignBadges.tsx' && entry.line === 2
      && entry.marker === 'cat-solid-ok' && entry.reason === '第二處活動色塊,同樣量過對比')
    || !exemptions.entries.some((entry) => entry.marker === 'nondeterministic-ok' && entry.reason === '只在使用者操作後產生,截圖不會出現')
  ) throw new Error(`exemption census is missing or miscounted:${census.status}\n${JSON.stringify(exemptions, null, 2)}\n${JSON.stringify(census.report.diagnostics)}`)
  rmSync(exemptionFixture)
  console.log('✅ positive: governance:check lists every reasoned exemption and how often each marker is used')

  // 2026-12-01(BL-066):DS 待辦與暫時做法 —— 產品待辦 governance/backlog/items.json + `// @ds-workaround BL-###: <理由>`,
  // 對照已裝套件帳本 ds-changes.json 的 backlog。三條規則各一組「弄壞會紅」,共用一組「好的會綠」(同形狀、編號沒被解掉、有登記)。
  // 編號從真實帳本與待辦正本當場挑(帳本解掉的 / 還沒解的),不寫死 —— 之後的版本解掉它時本測試不會跟著失效。
  {
    const ledger = JSON.parse(readFileSync(join(dsDest, 'ds-changes.json'), 'utf8'))
    const resolvedIds = new Set()
    for (const section of Object.values(ledger.releases)) {
      for (const kind of ['changes', 'added', 'updated', 'errata', 'noVisibleChange']) for (const entry of section[kind] || []) for (const id of entry.backlog || []) resolvedIds.add(id)
    }
    const dsItems = JSON.parse(readFileSync(join(root, 'governance/backlog/items.json'), 'utf8')).items
    const [waitingId, strayId] = dsItems.filter((item) => item.status === 'open' && !resolvedIds.has(item.id)).map((item) => item.id)
    const resolvedId = [...resolvedIds].sort()[0]
    if (!waitingId || !strayId || !resolvedId) throw new Error(`ds-workaround fixture could not pick ids:${waitingId}/${strayId}/${resolvedId}`)
    const backlogPath = join(mirror, 'governance/backlog/items.json')
    const seededBacklog = existsSync(backlogPath) ? readFileSync(backlogPath) : null
    if (!seededBacklog || JSON.parse(seededBacklog).items.length !== 0) throw new Error('the template must ship an empty governance/backlog/items.json seed')
    const workaroundFile = join(mirror, 'apps/template/src/OrderListFooter.tsx')
    const writeBacklog = (items) => writeFileSync(backlogPath, JSON.stringify({ schemaVersion: 1, items }, null, 2) + '\n')
    const writeWorkaround = (lines) => writeFileSync(workaroundFile, [...lines, ''].join('\n'))
    const waitingRow = (id, ds) => ({ id, title: '訂單清單分頁列下方多一行空白', status: 'waiting-upstream', dsBacklog: ds, evidence: ['apps/template/src/OrderListFooter.tsx:1'] })
    const ruleMessages = (result, ruleId) => result.report.diagnostics.filter((d) => d.ruleId === ruleId).map((d) => d.message)

    // 好的會綠:等的編號帳本還沒解、標記有登記、一般暫停列不提上游
    writeBacklog([
      waitingRow('ORD-1', [waitingId]),
      { id: 'ORD-2', title: '匯出 CSV 等財務確認欄位', status: 'blocked', blockedReason: '財務還沒給欄位清單' },
    ])
    writeWorkaround([`export const footerPadding = 12 // @ds-workaround ${waitingId}: 分頁列下方多一行空白,先自己收掉`])
    const greenWorkaround = runCheck()
    if (
      greenWorkaround.status !== 0
      || greenWorkaround.report.diagnostics.some((d) => /^GOV-(?:DS-WORKAROUND|BACKLOG)-/.test(d.ruleId))
      || greenWorkaround.report.evidence?.dsWorkarounds?.markers?.length !== 1
      || greenWorkaround.report.evidence?.dsWorkarounds?.waitingOnDesignSystem !== 1
    ) throw new Error(`a registered workaround for an unresolved design-system id must pass:${greenWorkaround.status}\n${JSON.stringify(greenWorkaround.report.diagnostics)}\n${JSON.stringify(greenWorkaround.report.evidence?.dsWorkarounds)}`)
    console.log(`✅ positive: a workaround marked @ds-workaround ${waitingId} with its waiting-upstream row passes while the installed ledger has not resolved it`)

    // (BL-202)標記只認註解記號後面緊接的 @ds-workaround:註解說明文字提到標記名稱、工具腳本字串裡的字樣都不是標記
    // (以前三行都會被當成格式錯的標記 → GOV-DS-WORKAROUND-002);同檔真的標記照收,格式錯的真標記照擋見下面 (b)。
    writeWorkaround([
      '// 這裡不標 @ds-workaround:分頁列的高度是規格寫的,不是暫時做法',
      "export const markerName = '@ds-workaround'",
      'export const markerHint = "write // @ds-workaround BL-123: why"',
      `export const footerPadding = 12 // @ds-workaround ${waitingId}: 分頁列下方多一行空白,先自己收掉`,
    ])
    const mentionsOnly = runCheck()
    if (
      mentionsOnly.status !== 0
      || mentionsOnly.report.diagnostics.some((d) => /^GOV-(?:DS-WORKAROUND|BACKLOG)-/.test(d.ruleId))
      || mentionsOnly.report.evidence?.dsWorkarounds?.markers?.length !== 1
    ) throw new Error(`mentions of @ds-workaround in comment prose or strings must not count as markers:${mentionsOnly.status}\n${JSON.stringify(mentionsOnly.report.diagnostics)}\n${JSON.stringify(mentionsOnly.report.evidence?.dsWorkarounds)}`)
    console.log('✅ positive: comment prose and strings that mention @ds-workaround are not markers; the real marker on the same file still counts')

    // (a) 帳本已解掉的編號還留在標記與未結列上 → GOV-DS-WORKAROUND-001,指名 檔:行 與列
    writeBacklog([waitingRow('ORD-1', [resolvedId])])
    writeWorkaround([`export const footerPadding = 12 // @ds-workaround ${resolvedId}: 分頁列下方多一行空白,先自己收掉`])
    const resolvedBlocked = expectFailure('GOV-DS-WORKAROUND-001')
    const resolvedMessages = ruleMessages(resolvedBlocked, 'GOV-DS-WORKAROUND-001')
    if (
      !resolvedMessages.some((message) => message.includes('apps/template/src/OrderListFooter.tsx:1') && message.includes(resolvedId))
      || !resolvedMessages.some((message) => message.includes('ORD-1') && message.includes(resolvedId))
      || ruleMessages(resolvedBlocked, 'GOV-DS-WORKAROUND-002').length
    ) throw new Error(`a workaround the installed release resolved must block by file:line and row:${JSON.stringify(resolvedBlocked.report.diagnostics)}`)
    console.log(`✅ negative: @ds-workaround ${resolvedId} and the row waiting on it block once the installed ledger resolves ${resolvedId} (GOV-DS-WORKAROUND-001)`)

    // (b) 標記的編號不在任何未結列、標記缺編號 → GOV-DS-WORKAROUND-002
    writeBacklog([waitingRow('ORD-1', [waitingId])])
    writeWorkaround([
      `export const footerPadding = 12 // @ds-workaround ${strayId}: 沒登記進待辦的暫時做法`,
      'export const headerGap = 8 // @ds-workaround: 沒寫編號',
    ])
    const strayBlocked = expectFailure('GOV-DS-WORKAROUND-002')
    const strayMessages = ruleMessages(strayBlocked, 'GOV-DS-WORKAROUND-002')
    if (
      !strayMessages.some((message) => message.includes('OrderListFooter.tsx:1') && message.includes(strayId))
      || !strayMessages.some((message) => message.includes('OrderListFooter.tsx:2') && message.includes('malformed'))
    ) throw new Error(`an unregistered or malformed @ds-workaround must block:${JSON.stringify(strayBlocked.report.diagnostics)}`)
    console.log('✅ negative: a @ds-workaround whose id has no open row, or with no id, blocks (GOV-DS-WORKAROUND-002)')

    // 說自己已經不等的列不算在等(BL-1074):否定要緊接在前面;同一段字別處還在等(ORD-4)、否定的是別件事(ORD-5)照擋
    const notWaitingRows = ['這一列不再等上游', '不用再等設計系統,已改用新版', '已經不等 DS', 'No longer waiting on upstream', 'We are not waiting for the design system']
      .map((notes, index) => ({ id: `ORD-${index + 11}`, title: '訂單清單已換成新版的分頁列', status: 'open', notes }))
    // (c) 等上游的列沒有 DS 編號 → GOV-DS-WORKAROUND-003(waiting-upstream 沒有 dsBacklog;暫停列的字寫等上游)
    writeBacklog([
      { id: 'ORD-1', title: '訂單清單分頁列下方多一行空白', status: 'waiting-upstream' },
      { id: 'ORD-3', title: '表格空狀態只在中間區置中', status: 'blocked', blockedReason: '等上游修 DataTable 的空狀態' },
      { id: 'ORD-4', title: '匯出鈕改用新的按鈕', status: 'open', notes: '分頁列不再等上游;表格空狀態還在等上游' },
      { id: 'ORD-5', title: '篩選列改用新的欄位', status: 'open', notes: 'Not sure when it lands, waiting on upstream' },
      ...notWaitingRows,
    ])
    writeWorkaround(['export const footerPadding = 12'])
    const unnumbered = expectFailure('GOV-DS-WORKAROUND-003')
    const unnumberedMessages = ruleMessages(unnumbered, 'GOV-DS-WORKAROUND-003')
    if (['ORD-1', 'ORD-3', 'ORD-4', 'ORD-5'].some((id) => !unnumberedMessages.some((message) => message.includes(`${id} `)))
      || notWaitingRows.some(({ id }) => unnumberedMessages.some((message) => message.includes(`${id} `)))) {
      throw new Error(`rows waiting on the design system without dsBacklog must block, rows that say they no longer wait must not:${JSON.stringify(unnumbered.report.diagnostics)}`)
    }
    console.log('✅ negative: rows waiting on the design system without dsBacklog block (GOV-DS-WORKAROUND-003)')

    // 待辦檔本身:用了 DS 的 BL- 前綴當產品編號 → GOV-BACKLOG-001;governance/backlog/ 多放檔 → GOV-EXTENSION-001
    writeBacklog([{ id: waitingId, title: '把 DS 的編號當產品編號', status: 'open' }])
    const strayGovernanceFile = join(mirror, 'governance/backlog/README.md')
    writeFileSync(strayGovernanceFile, '# Backlog notes\n')
    const invalidBacklog = expectFailure('GOV-BACKLOG-001')
    if (!invalidBacklog.report.diagnostics.some((d) => d.ruleId === 'GOV-EXTENSION-001' && d.message.includes('governance/backlog'))) {
      throw new Error(`governance/backlog/ must hold only items.json:${JSON.stringify(invalidBacklog.report.diagnostics)}`)
    }
    rmSync(strayGovernanceFile)
    rmSync(workaroundFile)
    writeFileSync(backlogPath, seededBacklog)
    console.log('✅ negative: an invalid product backlog (GOV-BACKLOG-001) or an extra file in governance/backlog/ (GOV-EXTENSION-001) blocks')

    // 結束前畫面稽核的收據與報告(BL-714 (a)):hook 指定寫在 governance/product-ui-audit/,治理檢查要收得下;多放別種檔 → 照擋
    const auditDirectory = join(mirror, 'governance/product-ui-audit')
    mkdirSync(auditDirectory, { recursive: true })
    writeFileSync(join(auditDirectory, 'receipt.json'), JSON.stringify({ fingerprint: 'sample', report: 'governance/product-ui-audit/2026-12-22-orders.md' }))
    writeFileSync(join(auditDirectory, '2026-12-22-orders.md'), '# Orders page audit\n')
    const auditHome = runCheck()
    if (auditHome.status !== 0) throw new Error(`the stop-time audit receipt and its report must pass:${auditHome.status}\n${JSON.stringify(auditHome.report.diagnostics)}`)
    const strayAuditFile = join(auditDirectory, 'policy.mjs')
    writeFileSync(strayAuditFile, 'export default {}\n')
    const strayAudit = expectFailure('GOV-EXTENSION-001')
    if (!strayAudit.report.diagnostics.some((d) => d.ruleId === 'GOV-EXTENSION-001' && d.message.includes('policy.mjs'))) {
      throw new Error(`governance/product-ui-audit/ must hold only the receipt and .md reports:${JSON.stringify(strayAudit.report.diagnostics)}`)
    }
    rmSync(auditDirectory, { recursive: true })
    console.log('✅ positive: governance/product-ui-audit/ holds the stop-time audit receipt and its reports;negative: any other file there (GOV-EXTENSION-001) blocks')
  }


  const newPayout = join(mirror, 'apps/template/src/NewPayoutCard.tsx')
  writeFileSync(newPayout, `export const NewPayoutCard = () => <table style={{ padding: '13px', color: '#ff0000' }}><tbody><tr><td>PO-118</td></tr></tbody></table>\n`)
  const newBlocked = expectFailure('GOV-CONTENT-001')
  const newContentDiagnostics = newBlocked.report.diagnostics.filter((d) => d.ruleId === 'GOV-CONTENT-001')
  if (!newContentDiagnostics.some((d) => d.message.includes('NewPayoutCard.tsx')) || newContentDiagnostics.some((d) => d.message.includes('Legacy'))) {
    throw new Error(`a new finding must block by name while recorded debt stays quiet:${JSON.stringify(newContentDiagnostics)}`)
  }
  rmSync(newPayout)
  const originalInvoice = readFileSync(legacyInvoice)
  // 同一格多一種發現(hook 逐行列出的另一類違規)→ 擋。指紋的粒度 = hook 報出的發現行:hook 把同類的多處合成
  // 一行時(例:check_consumer_app_invariants.sh 對兩張手刻 <table> 只報一行),同類多一處看不出來 —— 量具的上限,寫在文件。
  writeFileSync(legacyInvoice, `export const LegacyInvoiceTable = () => <table style={{ padding: '13px', color: '#ff0000' }}><tbody><tr><td>INV-2041</td></tr></tbody></table>\nexport const LegacyInvoiceStatus = () => <div className="bg-popover text-popover-foreground">Overdue</div>\n`)
  const increasedBlocked = expectFailure('GOV-CONTENT-001')
  if (!increasedBlocked.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-001' && d.message.includes('LegacyInvoiceTable.tsx') && d.message.includes('not in governance/content-debt-baseline.json'))) {
    throw new Error(`more findings in a recorded cell must block:${JSON.stringify(increasedBlocked.report.diagnostics)}`)
  }
  writeFileSync(legacyInvoice, originalInvoice)
  console.log('✅ negative: a finding in a new file, or a new kind of finding in a recorded cell, blocks and names the file')

  // BL-157(2026-12-01,workspace 回報「擋 27 筆、沒列行號」):訊息引 hook 報告的原文(行號、數字照留、照報告順序)。
  // (a) 這一檔這支 hook 沒有任何登記 → 整份報告都是新的,訊息說明計數單位,並引出被擋那一行的行號與原文;
  // (b) 已登記的格多一行 → 只引那一行(hook 固定的說明文字已登記,不重複出現)。
  // 對照組:改回舊訊息(8 筆正規化指紋、數字換成 #、照雜湊排序)時,下面兩段的 `4:` / `3:` 都找不到 → 紅。
  const refundSummary = join(mirror, 'apps/template/src/RefundSummary.tsx')
  writeFileSync(refundSummary, 'export const RefundSummary = () => (\n  <div className="flex flex-col">\n    <p>Refund RF-2041</p>\n    <div className="p-4">Pending</div>\n  </div>\n)\n')
  const layoutNew = expectFailure('GOV-CONTENT-001').report.diagnostics.find((d) => d.ruleId === 'GOV-CONTENT-001'
    && d.message.startsWith('apps/template/src/RefundSummary.tsx violates check_layout_space_magic_numbers.sh'))
  if (
    !layoutNew
    || !layoutNew.message.includes('reported line(s) are not in governance/content-debt-baseline.json (this file has no recorded debt for this hook, so its whole report is new)')
    || !String(layoutNew.evidence).includes('4: <div className="p-4">Pending</div>')
    || String(layoutNew.evidence).indexOf('Detected Tailwind spacing magic numbers in apps/template/src/RefundSummary.tsx') > String(layoutNew.evidence).indexOf('4: <div className="p-4">Pending</div>')
  ) throw new Error(`a new file's layout-space report must be quoted with its source line numbers, in report order:${JSON.stringify(layoutNew)}`)
  rmSync(refundSummary)
  writeFileSync(legacyRefund, `${legacyRefundContent}export const LegacyRefundAmount = () => <span className="mt-2">NT$ 1,280</span>\n`)
  const layoutGrown = expectFailure('GOV-CONTENT-001').report.diagnostics.find((d) => d.ruleId === 'GOV-CONTENT-001'
    && d.message.startsWith('apps/template/src/LegacyRefundBanner.tsx violates check_layout_space_magic_numbers.sh'))
  if (
    !layoutGrown
    || !layoutGrown.message.endsWith('; 1 reported line(s) are not in governance/content-debt-baseline.json')
    || layoutGrown.evidence !== '3:export const LegacyRefundAmount = () => <span className="mt-2">NT$ 1,280</span>'
  ) throw new Error(`a recorded cell that grows by one line must quote exactly that line with its number:${JSON.stringify(layoutGrown)}`)
  writeFileSync(legacyRefund, legacyRefundContent)
  if (runCheck().status !== 0) throw new Error('BL-157 layout-space fixtures did not restore a passing snapshot')
  console.log('✅ negative: an unrecorded content finding is quoted as the hook printed it, with source line numbers (BL-157)')

  // BL-438:class 產生不出樣式(GOV-UNDEFINED-UTILITY-001)不能登記成內容欠債;唯一不重擋的 = 同一個檔的同一個 class 已由
  // token registry 檢查登記過。LegacyRefundBanner 的 bg-popover / text-popover-foreground(shadcn 相容別名)是那一種:--record 後
  // 只有 check_opacity_token_usage.sh 那一格,沒有這個規則的格,檢查照綠。
  // 對照組三個:(a) 同檔新寫 text-fg-link → 照擋、只指名那一個;(b) --record 收不進去、記完還是擋;(c) 已登記的 class 寫到另一個檔 → 照擋。
  // (d) 0.1.0-beta.162–167 登記過的舊條目讀得進來、算待移除,--prune 拿掉後檢查照綠(舊基準不會卡死)。
  {
    const isUndefined = (d) => d.ruleId === 'GOV-UNDEFINED-UTILITY-001'
    if (
      recordedBaseline.entries.some((entry) => entry.ruleId === 'GOV-UNDEFINED-UTILITY-001')
      || !recordedBaseline.entries.some((entry) => entry.file === 'apps/template/src/LegacyRefundBanner.tsx' && entry.hook === 'check_opacity_token_usage.sh'
        && entry.items.some((item) => item.text.includes('bg-popover text-popover-foreground')))
    ) throw new Error(`classes that produce no style must not become their own content-debt cell:${JSON.stringify(recordedBaseline.entries)}`)
    const clean = runCheck()
    if (clean.status !== 0 || clean.report.evidence.undefinedUtilities.alreadyRecorded !== 2) {
      throw new Error(`a class the token registry check already recorded in the same file must not block twice:${JSON.stringify(clean.report.diagnostics)}\n${JSON.stringify(clean.report.evidence.undefinedUtilities)}`)
    }
    writeFileSync(legacyRefund, `${legacyRefundContent}export const LegacyRefundTag = () => <span className="text-fg-link">RF-2041</span>\n`)
    const utilityGrown = expectFailure('GOV-UNDEFINED-UTILITY-001').report.diagnostics.filter(isUndefined)
    if (
      utilityGrown.length !== 1
      || !utilityGrown[0].message.startsWith('apps/template/src/LegacyRefundBanner.tsx:3:')
      || !utilityGrown[0].message.includes('"text-fg-link"')
      || !String(utilityGrown[0].evidence).includes('cannot be recorded as content debt')
    ) throw new Error(`a new class that produces no style must block on exactly that class:${JSON.stringify(utilityGrown)}`)
    const beforeRecord = readFileSync(debtBaselinePath)
    runDebt('--record', '--by', 'OG', '--reason', 'try to keep a class that produces no style')
    if (
      JSON.parse(readFileSync(debtBaselinePath, 'utf8')).entries.some((entry) => entry.ruleId === 'GOV-UNDEFINED-UTILITY-001')
      || expectFailure('GOV-UNDEFINED-UTILITY-001').report.diagnostics.filter(isUndefined).length !== 1
    ) throw new Error('--record must not register a class that produces no style')
    writeFileSync(debtBaselinePath, beforeRecord)
    writeFileSync(legacyRefund, legacyRefundContent)
    const otherFile = join(mirror, 'apps/template/src/RefundPopover.tsx')
    writeFileSync(otherFile, `export const RefundPopover = () => <div className="bg-popover">RF-2041</div>\n`)
    if (!expectFailure('GOV-UNDEFINED-UTILITY-001').report.diagnostics.some((d) => isUndefined(d) && d.message.startsWith('apps/template/src/RefundPopover.tsx:1:'))) {
      throw new Error('a class recorded in one file must still block in another file')
    }
    rmSync(otherFile)
    const legacyBaseline = JSON.parse(beforeRecord.toString('utf8'))
    const legacyText = '"bg-popover" at #:#'
    legacyBaseline.entries.push({
      ...legacyBaseline.entries.find((entry) => entry.file === 'apps/template/src/LegacyRefundBanner.tsx'),
      hook: 'undefined-tailwind-utility',
      event: 'governance:check',
      ruleId: 'GOV-UNDEFINED-UTILITY-001',
      items: [{ fingerprint: createHash('sha256').update(legacyText).digest('hex').slice(0, 16), text: legacyText, registration: legacyBaseline.registrations[0].id }],
    })
    const entryKey = (entry) => [entry.file, entry.hook, entry.event, entry.ruleId].join('\u0000')
    legacyBaseline.entries.sort((a, b) => Buffer.compare(Buffer.from(entryKey(a)), Buffer.from(entryKey(b))))
    legacyBaseline.entriesSha256 = createHash('sha256').update(JSON.stringify({ schemaVersion: 1, kind: legacyBaseline.kind, registrations: legacyBaseline.registrations, entries: legacyBaseline.entries })).digest('hex')
    writeFileSync(debtBaselinePath, JSON.stringify(legacyBaseline, null, 2) + '\n')
    const legacyStale = expectFailure('GOV-CONTENT-DEBT-002')
    if (legacyStale.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-DEBT-001')) throw new Error(`a baseline with entries of the retired rule must stay readable:${JSON.stringify(legacyStale.report.diagnostics)}`)
    if (runDebt('--prune').status !== 0 || !readFileSync(debtBaselinePath).equals(beforeRecord) || runCheck().status !== 0) {
      throw new Error('--prune must remove the entries an older release recorded for this rule and restore a passing snapshot')
    }
    console.log('✅ positive/negative: a class that produces no style cannot be recorded; only the same class in the same file already recorded by the token registry check is not blocked twice; entries from older releases are pruned')
  }
  {
    // 登記對的是「哪條規則 + 哪一行內容」,不是檢查印的字(BL-818、BL-837;錨例 = 規格路徑改了一次,產品 16 個登記過的檔升版會重新被擋)。
    // 上一版登記的樣子 = 把現在這份基準的幾行換成舊字;比得上 → 不擋,下一次 --prune 寫成現在的字(整份跟原本逐位元相同)。
    const current = readFileSync(debtBaselinePath)
    const invoiceCell = { file: 'LegacyInvoiceTable.tsx', hook: 'check_consumer_app_invariants.sh' }
    const refundCell = { file: 'LegacyRefundBanner.tsx', hook: 'check_layout_space_magic_numbers.sh' }
    const recordedAs = (edits) => {
      const baseline = JSON.parse(current.toString('utf8'))
      for (const [{ file, hook }, from, to] of edits) {
        const entry = baseline.entries.find((item) => item.file.endsWith(file) && item.hook === hook)
        const index = from === null ? entry?.items.length : entry?.items.findIndex((item) => from.test(item.text)) ?? -1
        if (!(index >= 0)) throw new Error(`the fixture needs a recorded ${hook} line matching ${from} in ${file}`)
        const line = to === null ? [] : [{ fingerprint: createHash('sha256').update(to).digest('hex').slice(0, 16), text: to, registration: entry.items[0].registration }]
        entry.items.splice(index, 1, ...line)
        entry.items.sort((a, b) => Buffer.compare(Buffer.from(a.fingerprint), Buffer.from(b.fingerprint)))
      }
      baseline.entriesSha256 = createHash('sha256').update(JSON.stringify({ schemaVersion: 1, kind: baseline.kind, registrations: baseline.registrations, entries: baseline.entries })).digest('hex')
      return JSON.stringify(baseline, null, 2) + '\n'
    }
    for (const [what, edits] of [
      ['說明裡的規格路徑改了', [[refundCell, /^完整 # 條規則 → /, '完整 # 條規則 → packages/design-system/src/tokens/spacing.md']]],
      ['說明整行拿掉了', [[invoiceCell, null, 'Per-bug fix paths → /tmp/codex-ssot-output.txt(M# codex synthesis #-#-#)']]],
      ['說明多了一行', [[refundCell, /^修法 # 選 #:$/, null]]],
      ['帶檔名的那一句改了', [[refundCell, /^Detected Tailwind spacing magic numbers in /, 'Found hard-coded spacing in apps/template/src/LegacyRefundBanner.tsx:']]],
      ['規則句的修法改了', [[invoiceCell, /^- 手刻 raw <table>/, '- 手刻 raw <table><thead>/<tbody> 資料表 → 改用 DataTable(data-table.spec.md:#)']]],
      ['規則句換了說法', [[invoiceCell, /^- 手刻 raw <table>/, '- 自己手刻 <table><thead>/<tbody> 資料表 → 改用 DataTable']]],
    ]) {
      const previousRelease = recordedAs(edits)
      writeFileSync(debtBaselinePath, previousRelease)
      const upgraded = runCheck()
      if (upgraded.status !== 0 || readFileSync(debtBaselinePath, 'utf8') !== previousRelease) {
        throw new Error(`${what}:debt recorded with the previous wording of a check must not block the upgrade:${upgraded.stdout}\n${upgraded.stderr}`)
      }
      const rewritten = runDebt('--prune')
      if (rewritten.status !== 0 || !readFileSync(debtBaselinePath).equals(current)) {
        throw new Error(`${what}:--prune must rewrite the previous wording to the current one:${rewritten.stdout}\n${rewritten.stderr}`)
      }
    }
    // 對照:發現不一樣就照擋 —— 登記的是另一行程式、是另一條規則、少登記一處、或規則一樣但位置不同
    for (const [what, edits, rules] of [
      ['登記的是另一行程式', [[refundCell, /^#: ?export const LegacyRefundNote/, '#:export const LegacyRefundTitle = () => <p className="px-#">Refund</p>']], ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['登記的是另一條規則', [[invoiceCell, /^- 手刻 raw <table>/, '- native <select> 手刻下拉 → 必用 <Select> / <DropdownMenu>(build-ui-canonicals.md:#)']], ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['這一處沒登記', [[invoiceCell, /^- 手刻 raw <table>/, null]], ['GOV-CONTENT-001']],
      ['登記過的那一處修好了', [[refundCell, null, '#:<p className="mt-#">Refund closed</p>']], ['GOV-CONTENT-DEBT-002']],
      ['同一支檢查、另一段的標題', [[refundCell, /^🚨 /, '🚨 COLOR-TOKEN BLOCKER(P#) — 這一格登記的是另一段']], ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['規則一樣、位置不同', [[invoiceCell, /^- 手刻 raw <table>/, '- 手刻 raw <table><thead>/<tbody> 資料表(第 # 行 <table>)→ 必用 <DataTable>']], ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
    ]) {
      writeFileSync(debtBaselinePath, recordedAs(edits))
      const blocked = runCheck()
      const found = [...new Set(blocked.report.diagnostics.filter((d) => d.severity === 'BLOCKER').map((d) => d.ruleId))].sort()
      if (blocked.status === 0 || JSON.stringify(found) !== JSON.stringify(rules)) throw new Error(`${what}:expected ${rules.join(' + ')}, got ${found.join(' + ') || 'a pass'}`)
    }
    writeFileSync(debtBaselinePath, current)
    console.log('✅ positive/negative: recorded debt is matched by rule and source line, so a check may reword its guidance; a different line, rule or place still blocks')
  }
  {
    // 真的改檔案再重播(2026-12-22 核對找到的四種漏擋):抓到的內容印在「→」後面、括號裡,或那一筆發現沒有記號,都要跟登記的比。
    // before = 登記時的檔;grown = 多一處或換一處;每個檔只准出現列出的那幾條規則。
    const header = (...buttons) => `import { ChromeHeader } from '@qijenchen/design-system/patterns/header-canonical'
import { Button } from '@qijenchen/design-system/components/Button'
// @story-baseline-allow: 只驗登記比對,不是產品頁首
export const OrderHeader = () => (
  <ChromeHeader>
    ${buttons.join('\n    ')}
  </ChromeHeader>
)
`
    const samples = [
      ['印在「→」後面的按鈕多一顆', 'OrderHeader.tsx', header('<Button size="md">存檔</Button>'), header('<Button size="md">存檔</Button>', '<Button size="lg">送出</Button>'), ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['登記的那一行自己有「→」,後面多一行', 'orderFormat.ts', 'export const parsed = (raw: string) => JSON.parse(raw) as any // 舊格式 → 新格式\n', 'export const parsed = (raw: string) => JSON.parse(raw) as any // 舊格式 → 新格式\nexport const total = (row: object) => row as any\n', ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['括號裡換成帶數字的另一段程式', 'orderQueue.ts', 'enqueue(order as any)\n', 'enqueue(orders[0] as any)\n', ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['登記兩筆、修好一筆', 'spacing-notes.md', '列距用 var(--layout-space-*),列高用 var(--field-height-*)\n', '列距用 var(--layout-space-*)\n', ['GOV-CONTENT-DEBT-002']],
    ]
    const current = readFileSync(debtBaselinePath)
    const pathOf = (file) => join(mirror, 'apps/template/src', file)
    for (const [, file, before] of samples) writeFileSync(pathOf(file), before)
    const registered = runDebt('--record', '--by', 'OG', '--reason', '登記後再改檔案,驗證新的那一處照擋')
    const unchanged = runCheck()
    if (registered.status !== 0 || unchanged.status !== 0) throw new Error(`the recorded samples must pass while the files are unchanged:${registered.stdout}\n${registered.stderr}\n${JSON.stringify(unchanged.report.diagnostics)}`)
    for (const [, file, , grown] of samples) writeFileSync(pathOf(file), grown)
    const changed = runCheck().report.diagnostics.filter((d) => d.severity === 'BLOCKER')
    for (const [what, file, , , rules] of samples) {
      const found = [...new Set(changed.filter((d) => `${d.message}\n${d.evidence ?? ''}`.includes(file)).map((d) => d.ruleId))].sort()
      if (JSON.stringify(found) !== JSON.stringify(rules)) throw new Error(`${what}:expected ${rules.join(' + ')} on ${file}, got ${found.join(' + ') || 'nothing'}:${JSON.stringify(changed, null, 2)}`)
    }
    for (const [, file] of samples) rmSync(pathOf(file))
    writeFileSync(debtBaselinePath, current)
    console.log('✅ positive/negative: what a check caught is compared wherever the check prints it (after an arrow, inside brackets), and a fixed finding asks for its record to be removed')
  }

  {
    // 登記檔每行只存前 240 字(實例 = 分隔線那一條尾巴的範例名改了,產品登記過的一筆在升版時重新被擋)。
    // 存下的那一段相同、後面只剩檢查寫死的字 → 同一筆;後面還有抓到的內容、多一處、換一個檔 → 照擋。
    // 上限從登記檔的 schema 讀,不另寫一份
    const RECORDED_TEXT_LIMIT = JSON.parse(readFileSync(fileURLToPath(new URL('../../infra/governance/schemas/content-debt-baseline.schema.json', import.meta.url)), 'utf8')).properties.entries.items.properties.items.items.properties.text.maxLength
    const separatorFile = 'OrderActions.tsx'
    const separator = `import { Button } from '@qijenchen/design-system/components/Button'
import { Separator } from '@qijenchen/design-system/components/Separator'
export const OrderActions = () => (
  <div className="flex items-center">
    <Button>核准</Button>
    <Separator orientation="vertical" />
    <Button>退回</Button>
  </div>
)
`
    const longFile = 'orderColumns.ts'
    const longLine = (tail) => `export const orderColumns = (row: object) => [row as any, ${Array.from({ length: 24 }, () => "'purchase-order'").join(', ')}, '${tail}']\n`
    const current = readFileSync(debtBaselinePath)
    const pathOf = (file) => join(mirror, 'apps/template/src', file)
    writeFileSync(pathOf(separatorFile), separator)
    writeFileSync(pathOf(longFile), longLine('supplier'))
    const registered = runDebt('--record', '--by', 'OG', '--reason', '超過 240 字的登記')
    if (registered.status !== 0 || runCheck().status !== 0) throw new Error(`long findings must pass right after they are recorded:${registered.stdout}\n${registered.stderr}`)
    const recorded = readFileSync(debtBaselinePath)
    // 登記檔看不出舊的後半是什麼:指紋換成另一句的,前 240 字照留(change 可再改那一段)
    const recordedWith = (change = (text) => text) => {
      const baseline = JSON.parse(recorded.toString('utf8'))
      const entry = baseline.entries.find((item) => item.file.endsWith(separatorFile) && item.hook === 'check_consumer_app_invariants.sh')
      const item = entry?.items.find(({ text }) => text.includes('<Separator>'))
      if (item?.text.length !== RECORDED_TEXT_LIMIT) throw new Error(`the fixture needs a recorded separator line cut at ${RECORDED_TEXT_LIMIT} characters:${JSON.stringify(entry)}`)
      item.text = change(item.text)
      item.fingerprint = sha(`${item.text}(Separator 範例「垂直」)`).slice(0, 16)
      entry.items.sort((a, b) => compareUtf8Bytes(a.fingerprint, b.fingerprint))
      baseline.entriesSha256 = sha(JSON.stringify({ schemaVersion: 1, kind: baseline.kind, registrations: baseline.registrations, entries: baseline.entries }))
      return JSON.stringify(baseline, null, 2) + '\n'
    }
    writeFileSync(debtBaselinePath, recordedWith())
    const upgraded = runCheck()
    if (upgraded.status !== 0) throw new Error(`a finding longer than ${RECORDED_TEXT_LIMIT} characters whose guidance changed after the recorded part must stay recorded:${JSON.stringify(upgraded.report.diagnostics)}`)
    if (runDebt('--prune').status !== 0 || !readFileSync(debtBaselinePath).equals(recorded)) throw new Error('--prune must rewrite a long recorded finding to the current wording')
    const blockersIn = (file) => [...new Set(runCheck().report.diagnostics
      .filter((d) => d.severity === 'BLOCKER' && `${d.message}\n${d.evidence ?? ''}`.includes(file)).map((d) => d.ruleId))].sort().join(' + ')
    const expectRules = (what, file, rules) => {
      const found = blockersIn(file)
      if (found !== rules) throw new Error(`${what}:expected ${rules} on ${file}, got ${found || 'nothing'}`)
    }
    writeFileSync(debtBaselinePath, recordedWith((text) => text.replace('旁邊是按鈕', '旁邊是欄位')))
    expectRules('存下的那一段不同', separatorFile, 'GOV-CONTENT-001 + GOV-CONTENT-DEBT-002')
    writeFileSync(debtBaselinePath, recorded)
    writeFileSync(pathOf(longFile), longLine('warehouse'))
    expectRules('前 240 字相同、後面是另一段程式', longFile, 'GOV-CONTENT-001 + GOV-CONTENT-DEBT-002')
    writeFileSync(pathOf(longFile), longLine('supplier') + longLine('supplier'))
    // 這支檢查把同一檔的幾處併成一行印,多一處 = 舊的那一行也不見了
    expectRules('同一檔多一處一樣的', longFile, 'GOV-CONTENT-001 + GOV-CONTENT-DEBT-002')
    writeFileSync(pathOf(longFile), longLine('supplier'))
    writeFileSync(debtBaselinePath, recordedWith())
    writeFileSync(pathOf(`New${separatorFile}`), separator)
    expectRules('同一句出現在另一個檔', `New${separatorFile}`, 'GOV-CONTENT-001')
    for (const file of [separatorFile, longFile, `New${separatorFile}`]) rmSync(pathOf(file))
    writeFileSync(debtBaselinePath, current)
    if (runCheck().status !== 0) throw new Error('long-finding fixtures did not restore a passing snapshot')
    console.log('✅ positive/negative: a recorded finding longer than 240 characters survives a wording change after the stored part; different code after it, one more occurrence, or another file still blocks')
  }

  rmSync(legacyRefund)
  const staleBlocked = expectFailure('GOV-CONTENT-DEBT-002')
  if (!staleBlocked.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-DEBT-002' && d.message.includes('LegacyRefundBanner.tsx') && d.message.includes('--prune'))) {
    throw new Error(`a fixed recorded finding must be removed from the baseline:${JSON.stringify(staleBlocked.report.diagnostics)}`)
  }
  const pruned = runDebt('--prune')
  const prunedBaseline = JSON.parse(readFileSync(debtBaselinePath, 'utf8'))
  if (
    pruned.status !== 0
    || prunedBaseline.entries.some((entry) => entry.file.includes('LegacyRefundBanner'))
    || prunedBaseline.entries.length >= recordedCount
    || runCheck().status !== 0
  ) throw new Error(`content-debt prune did not shrink the baseline to a passing state:${pruned.stdout}\n${pruned.stderr}`)
  const prunedAgain = runDebt('--prune')
  if (prunedAgain.status !== 0 || readFileSync(debtBaselinePath, 'utf8') !== JSON.stringify(prunedBaseline, null, 2) + '\n') {
    throw new Error('an unchanged prune must not rewrite the baseline')
  }
  console.log('✅ ratchet: a fixed finding blocks as GOV-CONTENT-DEBT-002 until --prune shrinks the baseline')

  // --amend(BL-434;workspace 2026-12-11:登記的說明寫錯或含擁有者禁用的字,手改會被 entriesSha256 擋,工具又沒有改法)。
  // 只換那一筆的說明、checker 重算雜湊 → governance:check 照舊綠;by / recordedAt / release / note / 條目逐欄不動,舊說明不留在檔裡。
  // 對照組:沒有 --amend 時唯一的改法是手改 → GOV-CONTENT-DEBT-001;登記不存在 / 新說明為空或超過上限 → 拒絕並指名、不寫檔。
  {
    const beforeAmendBytes = readFileSync(debtBaselinePath)
    const beforeAmend = JSON.parse(beforeAmendBytes.toString('utf8'))
    const oldReason = beforeAmend.registrations[0].reason
    const newReason = 'Invoice and refund screens predate the 0.1.0-beta.151 upgrade; cleanup planned for Q1 (wording corrected)'
    const amended = runDebt('--amend', String(beforeAmend.registrations[0].id), '--reason', newReason)
    const amendedBaseline = JSON.parse(readFileSync(debtBaselinePath, 'utf8'))
    if (
      amended.status !== 0
      || amendedBaseline.registrations[0].reason !== newReason
      || JSON.stringify({ ...amendedBaseline.registrations[0], reason: null }) !== JSON.stringify({ ...beforeAmend.registrations[0], reason: null })
      || JSON.stringify(amendedBaseline.entries) !== JSON.stringify(beforeAmend.entries)
      || amendedBaseline.note !== beforeAmend.note
      || amendedBaseline.entriesSha256 === beforeAmend.entriesSha256
      || JSON.stringify(amendedBaseline).includes(oldReason)
      || !amended.stdout.includes('entriesSha256 已重算')
      || runCheck().status !== 0
    ) throw new Error(`content-debt --amend must change only that reason and keep the check green:${amended.stdout}\n${amended.stderr}\n${JSON.stringify(amendedBaseline, null, 2)}`)
    const amendedBytes = readFileSync(debtBaselinePath)
    const refusals = [
      [['--amend', '9', '--reason', 'x'], 'registration #9 does not exist'],
      [['--amend', '1', '--reason', ''], 'the new reason is empty'],
      [['--amend', '1', '--reason', 'x'.repeat(2001)], 'the new reason is 2001 characters; the limit is 2000'],
    ]
    for (const [args, named] of refusals) {
      const refused = runDebt(...args)
      if (refused.status !== 1 || !refused.stderr.includes(named) || !readFileSync(debtBaselinePath).equals(amendedBytes)) {
        throw new Error(`content-debt ${args.slice(0, 2).join(' ')} must refuse, name it (${named}), and write nothing:${refused.stdout}\n${refused.stderr}`)
      }
    }
    const handAmended = JSON.parse(amendedBytes.toString('utf8'))
    handAmended.registrations[0].reason = 'Hand-corrected wording'
    writeFileSync(debtBaselinePath, JSON.stringify(handAmended, null, 2) + '\n')
    expectFailure('GOV-CONTENT-DEBT-001')
    writeFileSync(debtBaselinePath, beforeAmendBytes)
    if (runCheck().status !== 0) throw new Error('content-debt --amend fixture did not restore a passing snapshot')
    console.log('✅ positive/negative: --amend changes one registration reason and recomputes entriesSha256 (check stays green); a hand edit of the reason blocks as GOV-CONTENT-DEBT-001; an unknown id, an empty or an over-long reason is refused by name without writing')
  }

  // 2026-11-27(產品 canary 回報):workspace 的 checker --json 報告 182,001 bytes,governance:debt 經 spawnSync 的管線
  // 只收到 146,176 bytes —— checker 寫完立刻 process.exit(),還沒送出的部分被丟掉,JSON.parse 失敗,--list / --record 都做不了。
  // 這裡讓基準多出 1,000 筆已修好的發現,--list 的 checker 報告超過 200 KB,兩條讀法都要拿到完整 JSON:
  // checker 直接經 spawnSync 讀,以及 debt writer 逐筆列出。對照組:checker 結尾改回 `process.exit(ok ? 0 : 1)`,這一格紅。
  {
    const original = readFileSync(debtBaselinePath)
    const inflated = JSON.parse(original.toString('utf8'))
    const target = inflated.entries[0]
    const registration = target.items[0].registration
    const extraCount = 1000
    const extra = Array.from({ length: extraCount }, (_, index) => ({
      fingerprint: sha(`historical-finding-${index}`).slice(0, 16),
      text: '#: <td style={{ padding: "#px", color: "#ff#" }}>historical finding #, fixed in a later release; shaped like the source line a check quotes, and long enough that the whole report exceeds the pipe buffer</td>',
      registration,
    }))
    target.items = [...target.items, ...extra].sort((left, right) => compareUtf8Bytes(left.fingerprint, right.fingerprint)
      || compareUtf8Bytes(left.text, right.text)
      || (left.registration ?? 0) - (right.registration ?? 0))
    inflated.entriesSha256 = sha(JSON.stringify({ schemaVersion: 1, kind: inflated.kind, registrations: inflated.registrations, entries: inflated.entries }))
    writeFileSync(debtBaselinePath, JSON.stringify(inflated, null, 2) + '\n')
    const direct = runCheckScript(['--json', '--content-debt-proposal', 'list'], { cwd: mirror, maxBuffer: 256 * 1024 * 1024 })
    let directReport = null
    try { directReport = JSON.parse(direct.stdout) } catch { /* 下面帶著長度報錯 */ }
    if (Buffer.byteLength(direct.stdout) <= 200 * 1024 || !directReport?.evidence?.contentDebt?.proposal?.listing) {
      throw new Error(`a >200 KB checker report must reach a spawnSync reader intact (got ${Buffer.byteLength(direct.stdout)} bytes, parsed=${Boolean(directReport)}):${String(direct.stderr).slice(0, 2000)}`)
    }
    const bigList = runDebt('--list')
    if (
      bigList.status !== 1
      || !bigList.stdout.includes(`已修好、待從基準移除(會擋,跑 --prune):1 格 / ${extraCount} 筆`)
      || bigList.stderr.includes('did not return a JSON report')
    ) throw new Error(`content-debt --list must read a >200 KB checker report in full:${bigList.stdout.slice(0, 2000)}\n${bigList.stderr.slice(0, 2000)}`)
    writeFileSync(debtBaselinePath, original)
    console.log(`✅ positive: a ${Buffer.byteLength(direct.stdout)}-byte checker report reaches spawnSync readers intact (checker and governance:debt --list)`)
  }

  const prunedBytes = readFileSync(debtBaselinePath)
  const widened = JSON.parse(prunedBytes.toString('utf8'))
  widened.entries.push({ ...structuredClone(widened.entries.at(-1)), file: 'apps/template/src/ZzHiddenPayoutTable.tsx' })
  writeFileSync(debtBaselinePath, JSON.stringify(widened, null, 2) + '\n')
  const widenedBlocked = expectFailure('GOV-CONTENT-DEBT-001')
  if (!widenedBlocked.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-DEBT-001'
    && String(d.evidence).includes('npm run governance:debt')
    && d.message.includes('git checkout -- governance/content-debt-baseline.json')
    && d.message.includes('--record'))) {
    throw new Error(`a hand-widened baseline must block and name both ways out:${JSON.stringify(widenedBlocked.report.diagnostics)}`)
  }
  // GOV-CONTENT-DEBT-001 指的兩條路都要走得通。--prune 沒有有效的基準可縮小 → 拒絕、不動檔。
  const widenedBytes = readFileSync(debtBaselinePath)
  const pruneInvalid = runDebt('--prune')
  if (pruneInvalid.status !== 1 || !pruneInvalid.stderr.includes('is invalid') || !readFileSync(debtBaselinePath).equals(widenedBytes)) {
    throw new Error(`--prune on an invalid baseline must refuse without writing:${pruneInvalid.stdout}\n${pruneInvalid.stderr}`)
  }
  // 對照組:提案模式把 GOV-CONTENT-DEBT-001 算成結構性阻擋的話,這次 --record 會回 refused,訊息指的路走不通。
  const phantomFile = widened.entries.at(-1).file
  const rerecorded = runDebt('--record', '--by', 'Ada Chen (payments lead)', '--reason', 'Baseline was hand-edited in a merge; re-recorded from scratch')
  const rerecordedBaseline = existsSync(debtBaselinePath) ? JSON.parse(readFileSync(debtBaselinePath, 'utf8')) : null
  if (
    rerecorded.status !== 0
    || !rerecorded.stdout.includes('從頭重建')
    || rerecordedBaseline?.registrations.length !== 1
    || rerecordedBaseline.registrations[0].reason !== 'Baseline was hand-edited in a merge; re-recorded from scratch'
    || rerecordedBaseline.entries.some((entry) => entry.file === phantomFile)
    || runCheck().status !== 0
  ) throw new Error(`--record must rebuild an invalid baseline as GOV-CONTENT-DEBT-001 says:${rerecorded.stdout}\n${rerecorded.stderr}`)
  console.log('✅ recovery: an invalid baseline refuses --prune and is rebuilt from scratch by --record, as GOV-CONTENT-DEBT-001 says')
  writeFileSync(debtBaselinePath, prunedBytes)
  rmSync(legacyInvoice)
  rmSync(debtBaselinePath)
  if (runCheck().status !== 0) throw new Error('content-debt fixture did not restore a passing snapshot')
  console.log('✅ negative: a baseline grown outside npm run governance:debt blocks as GOV-CONTENT-DEBT-001')

  console.log('✅ CONSUMER CONTENT DEBT CLEAN-ROOM PASS')
} finally {
  cleanup()
}
