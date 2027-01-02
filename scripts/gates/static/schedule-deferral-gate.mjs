#!/usr/bin/env node
/**
 * @implements AGENTS.md#自主執行 canonical 「**反 pattern**(禁):「省工」「下次再做」「下個 session」」
 * @gate-contract
 *   保證: (a) 待辦正本相對 --base(預設 origin/main)沒有任何一項「預定版本往後移 / 從這一版拿掉」而沒有合格延後理由
 *         (user 原話逐字附出處 / 依賴另一項未完成 / human-only scope / 外部依賴 / 發布後 / 分診不符(逐條寫 ①②③ 為什麼不符、這一項只記錄、
 *         不是 user 類,BL-782 (1)));判的是正本的差異,不是回覆文字;
 *         (b) 現在的正本(BL-720 (1)):未結、該做(價值閘 ①②③ 或 user 類)的項排在這一版(packages/design-system/package.json),
 *         例外只收 userHold 與延後理由 user 原話 / 外部依賴(依賴誰 + 讀回)/ 發布後(等的版 ≥ 這一版、本項排在它之後);任何未結項排在過去的版號 → 紅
 *         (判定 = schedule-deferral.mjs scheduleRequirements);(c) 現在的正本(BL-720 (2)):未結項逐句覆蓋表每一個未落地的單位都指名接手
 *         (判定 = coverageTakerProblems,全量;backlog.mjs quoteCoverageProblems 用同一支、分兩段生效:規則上線後登記的原話先擋、0.1.0-beta.169 起全擋)
 *   紅:   --selftest 對合成正本與真實正本各造一次:無理由往後移、假原話(含記憶檔裡 AI 寫的規則句、沒有原話標記那一行的引號)、依賴已完成項、不在集合的 scope、沿用舊理由、
 *         分診不符缺一條 / 價值閘不是 recordOnly / 用在 user 類、
 *         新的未結項沒排版(S2)、verifyQuote 判假 —— 每一種都必須紅;三種合格理由、往前移、沒動必須綠;
 *         (b) ② 版號空白、排 167、未落地列只寫「之後再找」各自紅;userHold、外部依賴、發布後、user 原話延後綠(BL-720 (3))
 *   綠:   沒有往後移,或每一項都帶合格理由
 * 用法: node scripts/gates/static/schedule-deferral-gate.mjs [--base=<rev>] [--status] | --selftest
 *   --status 只印(給 release:status 用的同一組行:往後移 + 該做沒排這一版 / 排在過去的版號 / 原話未落地列沒人接三類現況,BL-720 (4)),不擋。結束碼 0 綠 / 1 紅 / 2 用法錯或讀不到。
 * 判定與規則 = scripts/lib/schedule-deferral.mjs(檔頭有業界出處)。合回點由 quotes 包在 merge-point --check-draft / --apply 呼叫同一支 deferralProblems(本檔不改 merge-point.mjs)。
 */
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { GIT_OUTPUT_MAX_BYTES } from '../../lib/git-output-cap.mjs'
import { HUMAN_ONLY_SCOPES, bornLaterWithoutReason, corpusTextsFrom, coverageTakerProblems, deferralProblems, deferralStatusLines, deferrals, openCoverageProblems, openCoverageUnits, scheduleHealthLines, scheduleRequirementProblems, scheduleRequirements, scheduledVersion, scheduledVersionLabel, userVerbatimQuotes, withScheduledVersion } from '../../lib/schedule-deferral.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const ITEMS = 'governance/backlog/items.json'
const GOALS = 'governance/backlog/goal-coverage.json'
const PACKAGE_JSON = 'packages/design-system/package.json'

/** 這一版的版號(工作樹的套件 package.json);讀不到 → null(儀器失效,不當作沒有問題)。 */
export function currentVersion(root = ROOT) {
  try { return JSON.parse(readFileSync(join(root, PACKAGE_JSON), 'utf8')).version ?? null } catch { return null }
}

export function readPair({ root = ROOT, base = 'origin/main' } = {}) {
  // 待辦正本長得快(2026-12-02 → 12-17:0.58 → 3.47 MB):緩衝上限走共用的 GIT_OUTPUT_MAX_BYTES,不另寫固定數字
  const r = spawnSync('git', ['show', `${base}:${ITEMS}`], { cwd: root, encoding: 'utf8', maxBuffer: GIT_OUTPUT_MAX_BYTES })
  if (r.status !== 0) return { ok: false, reason: `讀不到 ${base}:${ITEMS}` }
  try {
    const coverage = JSON.parse(readFileSync(join(root, GOALS), 'utf8'))
    if (!Array.isArray(coverage?.goals)) return { ok: false, reason: `${GOALS} 缺 goals` }
    return { ok: true, coverage, before: JSON.parse(r.stdout), after: JSON.parse(readFileSync(join(root, ITEMS), 'utf8')) }
  } catch (e) { return { ok: false, reason: e.message } }
}
const texts = (root, after = null) => {
  const files = new Map()
  const ls = spawnSync('git', ['ls-files', '-z', 'governance/memory'], { cwd: root, encoding: 'utf8' })
  if (ls.status !== 0) throw new Error(`git 列不出 governance/memory 的檔(${ls.error?.message ?? String(ls.stderr).trim()})—— 原話查不到出處,不是沒有出處`)
  for (const p of splitNulPaths(ls.stdout)) files.set(p, () => { try { return readFileSync(join(root, p), 'utf8') } catch { return '' } })
  const extra = after ? after.items.flatMap((i) => (i.source ?? []).map((q) => q.quote)) : []
  // 套用後正本的 source 也算(這個 PR 才記進正本的 user 原話);新寫進來的 source 本身由 quotes 包的判準(verifyQuotesAgainstTranscripts)把關
  return [...corpusTextsFrom({ files, readFile: (f) => readFileSync(f, 'utf8') }), ...extra]
}

/** release:status 用:不丟錯,讀不到 = 一行量不到。 */
export function scheduleDeferralStatus({ root = ROOT, base = 'origin/main' } = {}) {
  const pair = readPair({ root, base })
  if (!pair.ok) return [`   ⚠️ 排程往後移:量不到(${pair.reason})`]
  const version = currentVersion(root)
  const corpusTexts = texts(root, pair.after)
  return [
    ...deferralStatusLines({ ...pair, corpusTexts, version }),
    ...scheduleHealthLines({ doc: pair.after, version, corpusTexts }),
  ]
}

/** 閘判的三組紅(純函式;run() 與 selftest 同一份):往後移(a)、該做沒排這一版 / 過去的版號(b)、原話未落地列沒人接(c)。 */
export function gateProblems({ before, after, version, coverage = null, corpusTexts = [] }) {
  return {
    probs: deferralProblems({ before, after, coverage, corpusTexts, version }),
    req: scheduleRequirementProblems({ doc: after, version, corpusTexts }),
    cov: openCoverageProblems({ doc: after, version }),
  }
}

function run({ base }) {
  const pair = readPair({ base })
  if (!pair.ok) { console.error(`排程往後移 儀器失效:${pair.reason}`); return 2 }
  const version = currentVersion(ROOT)
  if (!version) { console.error(`排程 儀器失效:讀不到 ${PACKAGE_JSON} 的版號`); return 2 }
  const { probs, req, cov } = gateProblems({ ...pair, version, corpusTexts: texts(ROOT, pair.after) })
  for (const p of [...probs, ...req, ...cov]) console.error(`  ✗ ${p}`)
  if (probs.length || req.length || cov.length) { console.error(`排程 FAIL:往後移 ${probs.length} 項、該做沒排這一版 / 排在過去的版號 ${req.length} 項、原話未落地列沒人接 ${cov.length} 列(這一版 ${version})`); return 1 }
  console.log(`排程 PASS(沒有無理由往後移的項;該做的未結項都排在 ${version} 或帶合格例外;原話未落地的列都有人接)`)
  return 0
}

async function selftest() {
  // validateBacklog、unusedBacklogId(→ ajv)只在 selftest 動態 import:release-orchestrator 靜態 import 本檔,hooks 測試把 import 鏈照抄進沒有 node_modules 的夾具(靜態拉進 ajv 會 ERR_MODULE_NOT_FOUND)
  const { unusedBacklogId, validateBacklog } = await import('../../generators/backlog.mjs')
  const fails = []
  const expect = (cond, label) => { console.log(`${cond ? '✓' : '✗'} ${label}`); if (!cond) fails.push(label) }
  // 合成編號寫成 BL~9xx、進正本前換成 BL-9xx(寫成 BL-9xx 會被 governance:check 當成「指向不存在的待辦」)
  const fx = (x) => String(x).replaceAll('BL~', 'BL-')
  // BL-1551:git 列不出檔 → 丟錯,不當成沒有出處
  let listing = ''
  try { texts('/no-such-root') } catch (error) { listing = error.message }
  expect(listing.includes('git 列不出 governance/memory'), 'git 列不出記憶檔 → 紅並寫明')
  // scope id 從正本讀(HUMAN_ONLY_SCOPES = approval-evidence.mjs humanOnlyAuthorityScopes()),對照組不寫死
  const [SCOPE_A, SCOPE_B] = HUMAN_ONLY_SCOPES
  const mk = (id, order, extra = {}) => ({ id: fx(id), title: `項 ${fx(id)}`, status: 'open', orderReason: fx(order), source: [], ...extra })
  const Q = '你不要一直把該做的東西往後面的版本排'
  const base = () => ({ items: [
    mk('BL~900', '排 0.1.0-beta.167(整包)'),
    mk('BL~901', '排 0.1.0-beta.167'),
    mk('BL~902', '排 0.1.0-beta.168', { source: [{ date: '2026-12-15', quote: Q, ref: 'x' }] }),
    mk('BL~903', '排 0.1.0-beta.168', { status: 'done' }),
    mk('BL~904', '未排'),
  ] })
  const move = (id, orderReason, status, extra = {}) => { const d = base(); const it = d.items.find((i) => i.id === fx(id)); it.orderReason = fx(orderReason); if (status) it.status = status; Object.assign(it, extra); return d }
  const probs = (after, corpusTexts = []) => deferralProblems({ before: base(), after, version: '0.1.0-beta.167', corpusTexts })
  const red = (after, label, needle, texts) => { const p = probs(after, texts); return expect(p.length === 1 && p[0].startsWith(fx('BL~9')) && (!needle || p[0].includes(needle)), `紅並指名:${label}(實得 ${p[0]?.slice(0, 90) ?? '無'})`) }
  const green = (after, label, texts) => { const p = probs(after, texts); expect(p.length === 0, `綠:${label}(實得 ${p[0]?.slice(0, 90) ?? '無'})`) }

  red(move('BL~900', '排 0.1.0-beta.168(之後再做)'), '無理由往後移一版', '沒有「延後理由')
  red(move('BL~900', '未排'), '從這一版拿掉、改未排', '從這一版拿掉')
  red(move('BL~900', '排 0.1.0-beta.168。延後理由(user 原話):「某句不存在的話」(出處:session x)'), '假原話', '假原話')
  red(move('BL~900', '排 0.1.0-beta.168。延後理由(user 原話):「你不要一直把該做的東西往後面的版本排」'), '原話沒附出處', '出處')
  red(move('BL~900', '排 0.1.0-beta.168。延後理由(依賴):BL~903'), '依賴已完成的項', '已經是 done')
  red(move('BL~900', '排 0.1.0-beta.168。延後理由(依賴):BL~900'), '依賴自己', '自己')
  red(move('BL~900', '排 0.1.0-beta.168。延後理由(依賴):BL~999'), '依賴不存在', '不存在')
  red(move('BL~900', '排 0.1.0-beta.168。延後理由(human-only):我覺得之後再做'), 'scope 不在集合', '不在 human-only 集合')
  red(move('BL~900', '排 0.1.0-beta.168。延後理由(AI 判斷):時間不夠'), '不認得的理由種類', '不認得')
  // 舊理由逐字不變、只改版號 → 紅
  const oldR = structuredClone(base()); oldR.items[0].orderReason = fx('排 0.1.0-beta.167;延後理由(依賴):BL~901')
  const newR = structuredClone(oldR); newR.items[0].orderReason = fx('排 0.1.0-beta.168;延後理由(依賴):BL~901')
  expect(deferralProblems({ before: oldR, after: newR }).length === 1, '紅:沿用舊理由一字不差、只把版號往後改')
  green(move('BL~900', '排 0.1.0-beta.168。延後理由(依賴):BL~901'), '依賴未完成的另一項')
  red(move('BL~900', `排 0.1.0-beta.168。延後理由(human-only):${SCOPE_A}`), 'scope 在集合但這一項自己不是 human-only 類', '自己不是 human-only')
  green(move('BL~900', `排 0.1.0-beta.168。延後理由(human-only):${SCOPE_A}`, null, { askUser: true }), 'human-only scope 在集合、這一項 askUser')
  green(move('BL~900', `排 0.1.0-beta.168。延後理由(human-only):${SCOPE_B}`, null, { kind: 'user-decision', scope: SCOPE_B }), 'human-only:user-decision 且 scope 相同')
  // 分診不符(BL-782 (1)):照 AGENTS.md「分診與預算」判這一版不做 —— 逐條寫 ①②③、只記錄、不是 user 類才綠
  const TRIAGE = '排 0.1.0-beta.168。延後理由(分診不符):① 沒有 user 或產品看得到的錯;② CI 沒紅、沒弄壞既有;③ user 沒有針對這一項說過話'
  green(move('BL~900', TRIAGE, null, { valueGate: 'recordOnly' }), '分診不符逐條寫 ①②③、這一項只記錄')
  red(move('BL~900', '排 0.1.0-beta.168。延後理由(分診不符):① 沒有看得到的錯;② CI 沒紅', null, { valueGate: 'recordOnly' }), '分診不符沒寫 ③ 為什麼不符', '缺 ③')
  red(move('BL~900', TRIAGE, null, { valueGate: '③' }), '分診不符移出、價值閘還是 ③', 'recordOnly')
  red(move('BL~900', TRIAGE, null, { kind: 'user-directed' }), '分診不符用在 user 交代的項', 'userHold')
  const triaged = move('BL~900', TRIAGE, null, { kind: 'engineering', valueGate: 'recordOnly' })
  const holder = triaged.items.find(i => i.id === fx('BL~902'))
  const request = '請補上選單關閉後的鍵盤焦點檢查'
  holder.source[0].quote = request
  holder.quoteCoverage = [{ source: 0, sentence: request, state: 'out-of-scope', to: fx('BL~900'), reason: fx('相關項 BL~901') }]
  red(triaged, '改成只記錄仍須保留別項明確交辦的工作', '不能判分診不符')
  holder.quoteCoverage[0].to = fx('BL~901')
  holder.quoteCoverage[0].reason = fx('相關項 BL~900')
  green(triaged, '只在理由提到、真正交給別項')
  delete holder.quoteCoverage
  green(triaged, '沒有原話也沒有指派')
  const direct = move('BL~900', TRIAGE, null, { kind: 'consumer-report', valueGate: 'recordOnly', source: [{ quote: request }] })
  red(direct, '產品回報帶自己的原話', '不能判分診不符')
  direct.items[0].source[0].quote = Q
  const coverage = { goals: [{ text: Q, from: fx('BL~902 source[0]') }] }
  expect(!gateProblems({ before: base(), after: direct, coverage }).probs.length, '綠:抄寫別項長期目標不算本項原話')
  direct.items[0].source[0].quote = Q.slice(0, 7)
  expect(gateProblems({ before: base(), after: direct, coverage }).probs.some((p) => p.includes('不能判分診不符')), '紅:不到 8 個字的原話不拿去比長期目標句,照樣算本項原話')
  // 短句原話要附原題與編號;使用者暫緩要有合格 userHold
  const ASK = '視窗很矮時,要不要整張一起捲?'
  const OTHER = '年檢視要不要畫外框?'
  const idOf = (n) => `0000000${n}-0000-4000-8000-000000000000`
  const refOf = (question, n) => `選題頁留言;原題:「${question}」;留言串 ${idOf(n)}`
  const answered = { source: [{ date: '2026-12-24', quote: '先照舊', ref: refOf(ASK, 1) }] }
  const short = (ref) => `排 0.1.0-beta.168。延後理由(user 原話):「先照舊」(出處:${ref})`
  green(move('BL~900', short(refOf(ASK, 1)), null, answered), '短句附原題與編號,跟本項登記的同一則')
  red(move('BL~900', short('選題頁留言'), null, answered), '短句沒附原題', '看不出在答哪一題')
  red(move('BL~900', short(`選題頁;原題:「${ASK}」`), null, answered), '短句附了原題、沒附編號', '看不出在答哪一題')
  red(move('BL~900', short(refOf(OTHER, 2)), null, answered), '拿別題的短句(原題與編號都是別題的)', '拿別題的短句')
  red(move('BL~900', short(refOf(OTHER, 1)), null, answered), '編號對、原題換成別題', '拿別題的短句')
  red(move('BL~900', short(refOf(ASK, 2)), null, answered), '原題對、編號是別則', '拿別題的短句')
  red(move('BL~900', short(refOf(ASK, 1))), '短句只登記在別項、本項沒有', '拿別題的短句', ['先照舊'])
  const HELD = '延後理由(使用者暫緩):沒有新事實'
  const heldBy = (quote, extra = {}) => ({ source: [{ date: '2026-12-20', quote, ref: 'x' }], userHold: { date: '2026-12-20', quote, ref: 'x' }, ...extra })
  const real = '這題標示暫緩'
  green(move('BL~900', HELD, null, heldBy(real)), '使用者暫緩:userHold 在本項 source、不排版', [real])
  green(move('BL~900', `排 0.1.0-beta.168。${HELD}`, null, heldBy(real)), '使用者暫緩:排下一版也收', [real])
  green(move('BL~900', HELD, null, { ...answered, userHold: answered.source[0] }), '使用者暫緩:短句的 userHold 附原題與編號')
  red(move('BL~900', HELD), '沒有 userHold 卻寫使用者暫緩', '沒有 userHold')
  red(move('BL~900', HELD, null, heldBy(real)), '使用者暫緩:userHold 是假原話', '假原話')
  red(move('BL~900', HELD, null, heldBy(real, { source: [] })), '使用者暫緩:原話不在本項 source', '不在本項自己的 source', [real])
  red(move('BL~900', HELD, null, heldBy('先照舊')), '使用者暫緩:短句的 userHold 沒附原題', '看不出在答哪一題')
  red(move('BL~900', HELD, null, { ...answered, userHold: { ...answered.source[0], ref: refOf(OTHER, 2) } }), '使用者暫緩:userHold 是別題的短句', '拿別題的短句')
  red(move('BL~900', HELD, null, heldBy(real, { source: [{ date: '2026-12-20', quote: real, ref: 'x' }, { date: '2026-12-25', quote: '這題現在可以開始做了', ref: 'y' }] })), '使用者暫緩:之後他又說過話', '更新的 user 原話', [real])
  red(move('BL~900', HELD, null, { source: [{ date: '2026-12-20', quote: real, ref: 'x' }, { date: '2026-12-25', quote: '這題現在可以開始做了', ref: 'y' }], userHold: { date: '2099-01-01', quote: real, ref: 'x' } }), '使用者暫緩:userHold 的日期填得比後來那句晚', '照 source 的寫', [real])
  red(move('BL~900', '延後理由(使用者暫緩):之後再做', null, heldBy(real)), '使用者暫緩寫了別的理由', '只收', [real])
  const holdOld = base(); Object.assign(holdOld.items[0], heldBy(real), { orderReason: `排 0.1.0-beta.167。${HELD}` })
  const holdNew = structuredClone(holdOld); holdNew.items[0].orderReason = `排 0.1.0-beta.168。${HELD}`
  expect(deferralProblems({ before: holdOld, after: holdNew }).length === 0, '綠:使用者暫緩每一版不必換字')
  // 預定版本讀法:「原排」不算、「改排」才算(讀法錨點)
  expect(scheduledVersion({ orderReason: '原排 0.1.0-beta.166,改排 0.1.0-beta.168' }) === 168, '讀法:「原排 166,改排 168」讀 168')
  expect(scheduledVersion({ orderReason: '排 0.1.0-beta.166(表格版改為 167)' }) === 166, '讀法:「排 166(表格版改為 167)」讀 166')
  expect(scheduledVersionLabel({ orderReason: '排 0.1.0-beta.167' }) === '0.1.0-beta.167' && scheduledVersionLabel({ orderReason: '未排' }) === null, '版號字串:「排 0.1.0-beta.167」→ 0.1.0-beta.167;沒排 → null')
  expect(scheduledVersionLabel({ title: '某題(目標 0.1.0-beta.166)', orderReason: '排 0.1.0-beta.167' }) === '0.1.0-beta.167' && scheduledVersionLabel({ title: '某題(目標 0.1.0-beta.166)' }) === null, '版號字串只讀排程欄:標題寫「目標 版號」不算')
  // 改預定版本(selftest 造「往後移」用):只改讀到的那一處。對照組:不看「原」字的舊寫法改到「原排」那一處,預定版本沒動
  const moved = withScheduledVersion('原排 0.1.0-beta.166,改排 0.1.0-beta.168', 999)
  expect(moved === '原排 0.1.0-beta.166,改排 0.1.0-beta.999' && scheduledVersion({ orderReason: moved }) === 999, '改預定版本:「原排 166,改排 168」改成 999 → 讀到 999、「原排」那一處不動')
  const naive = '原排 0.1.0-beta.166,改排 0.1.0-beta.168'.replace(/(排\s*(?:在\s*)?(?:DS\s*)?0\.1\.0-beta\.)\d+/, '$1999')
  expect(scheduledVersion({ orderReason: naive }) === 168, '對照組:舊寫法(不看「原」字)改到「原排」那一處 → 預定版本還是 168(這就是改前真實正本那一格可能假紅的原因)')
  green(move('BL~900', `排 0.1.0-beta.168。延後理由(user 原話):「${Q}」(出處:session x 第 56 則)`), '真原話(在套用前正本 source)')
  green(move('BL~900', '排 0.1.0-beta.168。延後理由(user 原話):「逐字稿裡才有的這一句話」(出處:session y)'), '真原話(在本 session 逐字稿)', ['他說:逐字稿裡才有的這一句話。'])
  // 記憶檔只收標明是 user 原話那一行的引號片段(0.1.0-beta.168 包 consentrel ⑥):改前整份記憶檔都算 → 抄一句 AI 寫的規則句當「user 原話」也綠
  const MEMORY = [
    '---', 'name: feedback-fixture', '---',
    '派工前一律先寫預算(代理數、花費、牆鐘),用滿就交棒不是停工。',
    '**Why:** 2026-12-18 user 原話:「排程巡檢不要自己把我說過的話當成你的規則」(出處:夾具)。',
    '- 交給 user 決定的項目先逐項對照「不在清單裡的一律自主處理」。',
  ].join('\n')
  const memoryTexts = corpusTextsFrom({ files: new Map([['governance/memory/feedback_fixture.md', () => MEMORY]]), env: {} })
  red(move('BL~900', '排 0.1.0-beta.168。延後理由(user 原話):「派工前一律先寫預算(代理數、花費、牆鐘)」(出處:feedback_fixture.md)'),
    '記憶檔裡 AI 寫的規則句(沒有原話標記、不在引號裡)冒充 user 原話', '假原話', memoryTexts)
  red(move('BL~900', '排 0.1.0-beta.168。延後理由(user 原話):「不在清單裡的一律自主處理」(出處:feedback_fixture.md)'),
    '記憶檔裡有引號、但那一行沒有原話標記(「交給 user 決定」不算標記)', '假原話', memoryTexts)
  green(move('BL~900', '排 0.1.0-beta.168。延後理由(user 原話):「排程巡檢不要自己把我說過的話當成你的規則」(出處:feedback_fixture.md)'),
    '記憶檔裡標明 user 原話那一行的「…」', memoryTexts)
  expect(deferralProblems({ before: base(), after: move('BL~900', '排 0.1.0-beta.168。延後理由(user 原話):「派工前一律先寫預算(代理數、花費、牆鐘)」(出處:feedback_fixture.md)'), corpusTexts: [MEMORY] }).length === 0,
    '對照組:整份記憶檔當語料(改前的讀法)→ AI 規則句判成真原話(這就是改前的缺陷)')
  expect(userVerbatimQuotes('「前一段的尾巴」\nuser 說:「甲乙丙丁戊己」「庚辛壬癸子丑」').includes('「甲乙丙丁戊己」\n「庚辛壬癸子丑」'), '片段各自包回「…」(不會拼出跨片段的假句子)')
  green(move('BL~900', '排 0.1.0-beta.166'), '往前移不受限')
  green(move('BL~900', '排 0.1.0-beta.167(改字)'), '版本沒動')
  green(move('BL~900', '排 0.1.0-beta.168', 'done'), '做完(done)不算往後排')
  green(move('BL~904', '排 0.1.0-beta.170'), '原本未排的不算往後移')
  const added = (order, extra) => { const d = base(); d.items.push(mk('BL~905', order, extra)); return d }
  green(added('排 0.1.0-beta.170'), '新的未結項有「排 版號」')
  green(added('不排', { status: 'done' }), '新項已做完不用排')
  red(added('發現,不排版'), '新的未結項沒排版也沒理由(S2)', '新的未結項')
  green(added('不排。延後理由(依賴):BL~901'), '新的未結項沒排版但帶合格依賴')
  green(added(`不排。延後理由(human-only):${SCOPE_B}`, { kind: 'user-decision', scope: SCOPE_B }), '新的未結項沒排版但帶 human-only scope')
  // CI 路徑:這個 PR 才記進正本的 user 原話(在套用後的 source、不在套用前)算真的;沒記進任何 source 的仍是假的
  const newQuote = '這一版才新記進正本的一句使用者原話'
  const withSrc = move('BL~900', `排 0.1.0-beta.168。延後理由(user 原話):「${newQuote}」(出處:session z)`)
  withSrc.items.find((i) => i.id === fx('BL~902')).source.push({ date: '2026-12-15', quote: newQuote, ref: 'z' })
  expect(deferralProblems({ before: base(), after: withSrc }).length === 1, '紅:沒把套用後 source 算進比對 → 這一版新記的真原話判假(對照組:讀者看到的缺陷)')
  expect(deferralProblems({ before: base(), after: withSrc, corpusTexts: withSrc.items.flatMap((i) => (i.source ?? []).map((q) => q.quote)) }).length === 0, '綠:把套用後 source 算進比對(gate 的 texts(root, after))→ 真原話判真')
  // verifyQuote 可由 quotes 包接進來(P6):它說不是真的 → 即使子字串比對會過也紅
  const realQuote = move('BL~900', `排 0.1.0-beta.168。延後理由(user 原話):「${Q}」(出處:session x)`)
  expect(deferralProblems({ before: base(), after: realQuote, verifyQuote: () => false }).length === 1, '紅:verifyQuote 判不是真的(quotes 包的判準優先)')
  expect(deferralProblems({ before: base(), after: realQuote, verifyQuote: () => true }).length === 0, '綠:verifyQuote 判是真的')
  // ── BL-720 (1)(3):該做的項要排這一版(現在的正本本身,不看差異)──
  const V = '0.1.0-beta.168'
  const reqDoc = (extra) => ({ items: [
    mk('BL~910', '排 0.1.0-beta.168', { valueGate: '②' }),
    mk('BL~911', '排 0.1.0-beta.169', { valueGate: 'recordOnly' }),
    mk('BL~912', '排 0.1.0-beta.160', { status: 'done', valueGate: '②' }),
    ...extra,
  ] })
  const reqP = (extra, corpusTexts = []) => scheduleRequirementProblems({ doc: reqDoc(extra), version: V, corpusTexts })
  const reqRed = (extra, label, needle) => { const p = reqP(extra); expect(p.length === 1 && p[0].startsWith(fx('BL~920')) && (!needle || p[0].includes(needle)), `紅並指名:${label}(實得 ${p[0]?.slice(0, 100) ?? '無'})`) }
  const reqGreen = (extra, label, corpusTexts) => { const p = reqP(extra, corpusTexts); expect(p.length === 0, `綠:${label}(實得 ${p[0]?.slice(0, 100) ?? '無'})`) }
  const hold = { date: '2026-12-01', quote: '這個先不用做,等我說再做', ref: 'session 93f21afb 夾具' }
  reqGreen([], '對照組:該做的排這一版、只記的排下一版、已結的排過去 → 0 條')
  reqRed([mk('BL~920', '未排', { valueGate: '②' })], '② 版號空白', '沒排版本')
  reqRed([mk('BL~920', '排 0.1.0-beta.167', { valueGate: '①' })], '排 167(已經過去的版號)', '已經過去')
  reqRed([mk('BL~920', '排 0.1.0-beta.167', { valueGate: 'recordOnly' })], '只記的項排在過去的版號也紅(一律)', '已經過去')
  reqRed([mk('BL~920', '排 0.1.0-beta.167', { kind: 'user-directed', userHold: hold })], '排在過去的版號,userHold 也不收', '已經過去')
  reqRed([mk('BL~920', '排 0.1.0-beta.169', { kind: 'user-directed' })], 'user 類排下一版、沒有例外', '排在 0.1.0-beta.169')
  reqRed([mk('BL~920', '排 0.1.0-beta.169。延後理由(依賴):BL~910', { valueGate: '③' })], '依賴另一項不是這一題的例外(那一項自己排這一版)', '不是這一題收的例外')
  reqRed([mk('BL~920', '排 0.1.0-beta.169。延後理由(外部依賴):workspace PR #162 合併', { valueGate: '②' })], '外部依賴沒寫讀回方式', '讀回方式')
  reqRed([mk('BL~920', '排 0.1.0-beta.169。延後理由(外部依賴):;讀回:gh pr view 162', { valueGate: '②' })], '外部依賴沒寫依賴誰', '依賴誰')
  reqRed([mk('BL~920', '排 0.1.0-beta.169。延後理由(發布後):要等 0.1.0-beta.167 發布後才裝得到', { valueGate: '②' })], '發布後:等的版已經發布', '已經過去')
  reqRed([mk('BL~920', '未排。延後理由(發布後):要等 0.1.0-beta.168 發布後才裝得到', { valueGate: '②' })], '發布後:本項沒排在那一版之後', '排在它之後')
  reqRed([mk('BL~920', '排 0.1.0-beta.169。延後理由(user 原話):「某句沒有人說過的話」(出處:session x)', { valueGate: '②' })], 'user 原話延後但原話是假的(往後移那一份判法)', '假原話')
  reqRed([mk('BL~920', '排 0.1.0-beta.169。延後理由(AI 判斷):時間不夠', { valueGate: '②' })], '不認得的理由種類', '不是這一題收的例外')
  reqRed([mk('BL~920', '排 0.1.0-beta.169。延後理由(使用者暫緩):沒有新事實', { valueGate: '②' })], '該做的項沒有 userHold、只寫使用者暫緩', '不是這一題收的例外')
  reqGreen([mk('BL~920', '未排', { kind: 'user-directed', userHold: hold })], 'user 逐字原話叫暫緩(userHold)')
  reqGreen([mk('BL~920', '排 0.1.0-beta.169。延後理由(外部依賴):workspace PR #162 合併;讀回:gh pr view 162 --json state', { valueGate: '②' })], '外部依賴:寫依賴誰與讀回方式')
  reqGreen([mk('BL~920', '排 0.1.0-beta.169。延後理由(發布後):要等 0.1.0-beta.168 發布後才裝得到新版', { valueGate: '②' })], '發布後:等這一版發布、本項排下一版')
  reqGreen([mk('BL~920', `排 0.1.0-beta.169。延後理由(user 原話):「${Q}」(出處:session x)`, { valueGate: '②' })], 'user 原話延後(既有判法,原話在語料)', [Q])
  reqGreen([mk('BL~920', '未排', { valueGate: 'recordOnly' })], '只記的項不用排這一版')
  // BL-942:新開就排到之後的版本、沒寫理由 → 列出來(只提醒);寫了三條理由、排這一版、舊項、該做的項(由 (b) 擋)→ 不列
  const born = (order, extra = {}) => bornLaterWithoutReason({ before: base(), after: { items: [...base().items, mk('BL~930', order, { valueGate: 'recordOnly', ...extra })] }, version: '0.1.0-beta.167' }).join()
  expect(born('排 0.1.0-beta.168') === fx('BL~930'), '列:新開就排下一版、沒寫延後理由')
  expect(born('排 0.1.0-beta.168。延後理由(分診不符):① 看不到;② 沒有紅;③ 沒人要求') === '' && born('排 0.1.0-beta.167') === '' && born('排 0.1.0-beta.168', { valueGate: '②' }) === '', '不列:寫了理由、排這一版、該做的項')
  expect(deferralStatusLines({ before: base(), after: { items: [...base().items, mk('BL~930', '排 0.1.0-beta.168', { valueGate: 'recordOnly' })] }, version: '0.1.0-beta.167' }).some((l) => l.includes('🔔') && l.includes(fx('BL~930'))), '列:release:status 那一行點名是哪一項')
  const listed = scheduleRequirements({ doc: reqDoc([mk('BL~920', '未排', { kind: 'user-directed', userHold: hold })]), version: V })
  expect(listed.length === 1 && listed[0].exempt === 'userHold' && listed[0].problems.length === 0, '現況列出合格例外(exempt = userHold,給 release:status 計數)')
  expect(scheduleRequirementProblems({ doc: reqDoc([mk('BL~920', '未排', { valueGate: '②' })]), version: null }).length === 0, '讀不到這一版 → 不判(run 另以儀器失效結束碼 2 擋,不當作通過)')
  // 往後移也收兩種新例外(同一支 reasonProblems):從這一版移到下一版、理由是外部依賴 / 發布後 → 綠
  green(move('BL~900', '排 0.1.0-beta.168。延後理由(外部依賴):workspace PR #162 合併;讀回:gh pr view 162 --json state'), '往後移:外部依賴(依賴誰 + 讀回)')
  // ── BL-720 (2)(3):原話未落地列要指名接手 ──
  const covDoc = (reason, extra = {}) => ({ items: [
    mk('BL~930', '排 0.1.0-beta.168', { kind: 'engineering', valueGate: '③', source: [{ date: '2026-12-19', quote: '這一句要有人做', ref: 'session 93f21afb 夾具' }], quoteCoverage: [{ source: 0, sentence: '這一句要有人做', state: 'open', reason: fx(reason) }], ...extra }),
    mk('BL~931', '排 0.1.0-beta.168', { valueGate: '②' }),
    mk('BL~932', '排 0.1.0-beta.168', { status: 'done', valueGate: '②' }),
    mk('BL~933', '未排', { valueGate: 'recordOnly' }),
  ] })
  const takerP = (doc) => openCoverageUnits(doc, { version: V }).filter((u) => u.problems.length)
  const takerRed = (reason, label, needle) => { const p = takerP(covDoc(reason)); expect(p.length === 1 && p[0].id === fx('BL~930') && (!needle || p[0].problems[0].includes(needle)), `紅並指名:未落地列${label}(實得 ${p[0]?.problems[0] ?? '無'})`) }
  const takerGreen = (reason, label, extra) => { const p = takerP(covDoc(reason, extra)); expect(p.length === 0, `綠:未落地列${label}(實得 ${p[0]?.problems[0] ?? '無'})`) }
  takerRed('「這一句要有人做」:核對時再找', '只寫「核對時再找」', '沒有指名接手')
  takerRed('「這一句要有人做」:之後再找、之後開項', '只寫「之後再找 / 之後開項」', '沒有指名接手')
  takerRed('「這一句要有人做」:接手 BL~932', '接手的項已結', '已 done')
  takerRed('「這一句要有人做」:接手 BL~933', '接手的項只記、沒排這一版', '只記、沒排這一版')
  takerRed('「這一句要有人做」:pkg/b167-quote 接', '接手的包是過去那一版的', '不是這一版的包')
  // N1(BL-720 evidence[4]):提到編號 ≠ 指名接手(實例:「排在 BL-011 / BL-481 之後」「核對時再找,見 BL-###」)
  takerRed('「這一句要有人做」:核對時再找,見 BL~931', '只提到編號、沒說它接手', '沒有指名接手')
  takerRed('「這一句要有人做」:排在 BL~931 之後', '寫排在某項之後', '沒有指名接手')
  takerRed('「這一句要有人做」:排在 BL~931 之後,接手 BL~932', '提到的那項接得住、指名的那項已結', '已 done')
  takerGreen('「這一句要有人做」由 BL~931 接手', '寫「由 … 接手」')
  takerGreen('「這一句要有人做」:一併接手:BL~932、BL~931', '並列好幾項,有一項接得住')
  takerGreen('「這一句要有人做」:接手 BL~931', '指名另一項(該做、排這一版)')
  takerGreen('「這一句要有人做」:接手 BL~930(本項;本項結案前這一列要落地)', '指名本項(本項排這一版;結案時 coverageRequirement closed 擋未落地)')
  takerGreen('「這一句要有人做」:pkg/b168-quote 接', '指名這一版的包')
  takerGreen('「這一句要有人做」:核對時再找', 'user 叫暫緩的項不判', { userHold: hold })
  // run() 用的那一份(openCoverageProblems):全量、每一列一條紅並指名第幾列;讀不到這一版 → 不判(run 先以儀器失效擋)
  const covLines = openCoverageProblems({ doc: covDoc('「這一句要有人做」:核對時再找'), version: V })
  expect(covLines.length === 1 && covLines[0].startsWith(`${fx('BL~930')} 原話未落地列沒人接:第 1 列`), `閘的紅行指名項與列(實得 ${covLines[0]?.slice(0, 60) ?? '無'})`)
  expect(openCoverageProblems({ doc: covDoc('「這一句要有人做」:接手 BL~931'), version: V }).length === 0, '閘的紅行:有人接 → 0 條')
  expect(openCoverageProblems({ doc: covDoc('「這一句要有人做」:核對時再找'), version: null }).length === 0, '閘的紅行:讀不到這一版 → 不判(run 另以結束碼 2 擋)')
  // run() 用 gateProblems 組三組紅:沒人接的列要在裡面(拿掉那一組 → 這題紅)
  const gp = gateProblems({ before: covDoc('「這一句要有人做」:核對時再找'), after: covDoc('「這一句要有人做」:核對時再找'), version: V })
  expect(gp.cov.length === 1 && gp.probs.length === 0, `run() 的三組紅含「原話未落地列沒人接」(實得 cov ${gp.cov.length}、往後移 ${gp.probs.length})`)
  expect(coverageTakerProblems({ state: 'open', reason: fx('接手 BL~933') }, { id: fx('BL~930') }, { byId: new Map(covDoc('').items.map((i) => [i.id, i])), current: null }).problems.length === 0, '讀不到這一版 → 只看接手的項還開著(版號那一題不判)')
  // 真實正本:拿一項排在 N 的未結項往後移
  const pair = readPair({ base: 'HEAD' })
  if (pair.ok) {
    // N2(BL-720 evidence[17]):要的那種項(未結的工程項、價值閘 ②、排這一版)自己設在真實正本的複本上,不拿「正本裡現在剛好有一項」當前提 ——
    // 換版或收尾時這類項會全部轉走,自測的顏色不得跟著資料狀態變(M37 第九種形狀)
    const cur = currentVersion(ROOT)
    pair.before = structuredClone(pair.before)
    const it = pair.before.items.find((i) => i.kind === 'engineering')
    Object.assign(it, { status: 'open', valueGate: '②', orderReason: `排 ${cur}` })
    delete it.userHold
    delete it.doneRef
    const after = structuredClone(pair.before)
    const t = after.items.find((i) => i.id === it.id); t.orderReason = withScheduledVersion(t.orderReason, 999)
    const p = deferralProblems({ before: pair.before, after })
    expect(p.length === 1 && p[0].startsWith(it.id), `紅:真實正本把 ${it.id} 往後移一格,點名該項`)
    expect(deferrals({ before: pair.before, after: pair.before }).length === 0, '綠:真實正本對自己 = 0 項')
    // 真實正本加一個新的未結項(S2):沒排版 → 紅並點名;有「排 版號」→ 綠。合回點接線由 quotes 包做(本檔不改 merge-point.mjs)
    const newId = unusedBacklogId(pair.before.items)
    const withNew = (orderReason) => { const d = structuredClone(pair.before); d.items.push({ id: newId, title: '合成新項', status: 'open', orderReason }); return d }
    const pn = deferralProblems({ before: pair.before, after: withNew('發現,不排版') })
    expect(pn.length === 1 && pn[0].startsWith(newId), '紅:真實正本加一個沒排版的新項,點名該項')
    expect(deferralProblems({ before: pair.before, after: withNew('排 0.1.0-beta.168') }).length === 0, '綠:真實正本加一個有排版的新項')
    // BL-720 真實正本兩面:拿一項排這一版的該做項改成未排 → 紅並點名;改回 → 原本的紅不變
    const baseRed = scheduleRequirementProblems({ doc: pair.before, version: cur }).length
    const unset = structuredClone(pair.before); unset.items.find((i) => i.id === it.id).orderReason = '未排'
    const ur = scheduleRequirementProblems({ doc: unset, version: cur })
    expect(ur.length === baseRed + 1 && ur.some((p) => p.startsWith(it.id)), `紅:真實正本把 ${it.id}(② 排這一版)改成未排,點名該項`)
    // schema 兩面(engineering 項要能寫排程:infra/governance/schemas/backlog.schema.json allOf[3])
    const schema = JSON.parse(readFileSync(join(ROOT, 'infra/governance/schemas/backlog.schema.json'), 'utf8'))
    const baseErrors = validateBacklog(pair.before, schema).length
    const extraErrors = (patch) => {
      const d = structuredClone(pair.before)
      Object.assign(d.items.find((i) => i.id === it.id), patch)
      return validateBacklog(d, schema).length - baseErrors
    }
    expect(extraErrors({ orderReason: '排 0.1.0-beta.167' }) === 0, '綠:engineering 項帶「排 0.1.0-beta.N」(schema 收)')
    expect(extraErrors({ orderReason: '延後理由(依賴):' + it.id }) === 0, '綠:engineering 項帶「延後理由(種類):…」(schema 收)')
    expect(extraErrors({ orderReason: 'AI 覺得之後再做(原排 0.1.0-beta.166)' }) > 0, '紅:「AI 覺得之後再做(原排 0.1.0-beta.166)」沒錨定開頭也不准(schema pattern 錨定開頭)')
    expect(extraErrors({ orderReason: '發現,不排版' }) > 0, '紅:engineering 項 orderReason 寫別的說法(schema 擋)')
    expect(extraErrors({ orderReason: '排 0.1.0-beta.167', order: 5 }) > 0, '紅:engineering 項帶 order(仍不准,免得冒充 user 視圖)')
  } else expect(false, `真實正本讀不到:${pair.reason}`)
  if (fails.length) { console.error(`selftest FAIL:${fails.length} 項`); return 1 }
  console.log('selftest PASS')
  return 0
}

if (isDirectRun(import.meta.url)) {
  const args = process.argv.slice(2)
  const base = (args.find((a) => a.startsWith('--base=')) ?? '--base=origin/main').slice(7)
  if (args.includes('--selftest')) process.exit(await selftest())
  else if (args.includes('--status')) { for (const l of scheduleDeferralStatus({ base })) console.log(l) }
  else process.exit(run({ base }))
}
