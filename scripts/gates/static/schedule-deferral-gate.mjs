#!/usr/bin/env node
/**
 * @implements AGENTS.md#自主執行 canonical 「**反 pattern**(禁):「省工」「下次再做」「下個 session」」 sha:ca7e5f2b251f
 * @gate-contract
 *   保證: 待辦正本相對 --base(預設 origin/main)沒有任何一項「預定版本往後移 / 從這一版拿掉」而沒有合格延後理由
 *         (user 原話逐字附出處 / 依賴另一項未完成 / human-only scope);判的是正本的差異,不是回覆文字
 *   紅:   --selftest 對合成正本與真實正本各造一次:無理由往後移、假原話(含記憶檔裡 AI 寫的規則句、沒有原話標記那一行的引號)、依賴已完成項、不在集合的 scope、沿用舊理由、
 *         新的未結項沒排版(S2)、verifyQuote 判假 —— 每一種都必須紅;三種合格理由、往前移、沒動必須綠
 *   綠:   沒有往後移,或每一項都帶合格理由
 * 用法: node scripts/gates/static/schedule-deferral-gate.mjs [--base=<rev>] [--status] | --selftest
 *   --status 只印(給 release:status 用的同一組行),不擋。結束碼 0 綠 / 1 紅 / 2 用法錯或讀不到。
 * 判定與規則 = scripts/lib/schedule-deferral.mjs(檔頭有業界出處)。合回點由 quotes 包在 merge-point --check-draft / --apply 呼叫同一支 deferralProblems(本檔不改 merge-point.mjs)。
 */
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { GIT_OUTPUT_MAX_BYTES } from '../../lib/git-output-cap.mjs'
import { HUMAN_ONLY_SCOPES, corpusTextsFrom, deferralProblems, deferralStatusLines, deferrals, scheduledVersion, scheduledVersionLabel, userVerbatimQuotes, withScheduledVersion } from '../../lib/schedule-deferral.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const ITEMS = 'governance/backlog/items.json'

export function readPair({ root = ROOT, base = 'origin/main' } = {}) {
  // 待辦正本長得快(2026-12-02 → 12-17:0.58 → 3.47 MB):緩衝上限走共用的 GIT_OUTPUT_MAX_BYTES,不另寫固定數字
  const r = spawnSync('git', ['show', `${base}:${ITEMS}`], { cwd: root, encoding: 'utf8', maxBuffer: GIT_OUTPUT_MAX_BYTES })
  if (r.status !== 0) return { ok: false, reason: `讀不到 ${base}:${ITEMS}` }
  try {
    return { ok: true, before: JSON.parse(r.stdout), after: JSON.parse(readFileSync(join(root, ITEMS), 'utf8')) }
  } catch (e) { return { ok: false, reason: e.message } }
}
const texts = (root, after = null) => {
  const files = new Map()
  const ls = spawnSync('git', ['ls-files', 'governance/memory'], { cwd: root, encoding: 'utf8' })
  for (const p of ls.stdout.split('\n').filter(Boolean)) files.set(p, () => { try { return readFileSync(join(root, p), 'utf8') } catch { return '' } })
  const extra = after ? after.items.flatMap((i) => (i.source ?? []).map((q) => q.quote)) : []
  // 套用後正本的 source 也算(這個 PR 才記進正本的 user 原話);新寫進來的 source 本身由 quotes 包的判準(verifyQuotesAgainstTranscripts)把關
  return [...corpusTextsFrom({ files, readFile: (f) => readFileSync(f, 'utf8') }), ...extra]
}

/** release:status 用:不丟錯,讀不到 = 一行量不到。 */
export function scheduleDeferralStatus({ root = ROOT, base = 'origin/main' } = {}) {
  const pair = readPair({ root, base })
  if (!pair.ok) return [`   ⚠️ 排程往後移:量不到(${pair.reason})`]
  return deferralStatusLines({ before: pair.before, after: pair.after, corpusTexts: texts(root, pair.after) })
}

function run({ base }) {
  const pair = readPair({ base })
  if (!pair.ok) { console.error(`排程往後移 儀器失效:${pair.reason}`); return 2 }
  const probs = deferralProblems({ before: pair.before, after: pair.after, corpusTexts: texts(ROOT, pair.after) })
  if (probs.length) { for (const p of probs) console.error(`  ✗ ${p}`); console.error(`排程往後移 FAIL:${probs.length} 項`); return 1 }
  console.log('排程往後移 PASS(沒有無理由往後移的項)')
  return 0
}

async function selftest() {
  // validateBacklog(→ ajv)只在 selftest 動態 import:release-orchestrator 靜態 import 本檔,hooks 測試把 import 鏈照抄進沒有 node_modules 的夾具(靜態拉進 ajv 會 ERR_MODULE_NOT_FOUND)
  const { validateBacklog } = await import('../../generators/backlog.mjs')
  const fails = []
  const expect = (cond, label) => { console.log(`${cond ? '✓' : '✗'} ${label}`); if (!cond) fails.push(label) }
  // 合成編號寫成 BL~9xx、進正本前換成 BL-9xx(寫成 BL-9xx 會被 governance:check 當成「指向不存在的待辦」)
  const fx = (x) => String(x).replaceAll('BL~', 'BL-')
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
  // 真實正本:拿一項排在 N 的未結項往後移
  const pair = readPair({ base: 'HEAD' })
  if (pair.ok) {
    const it = pair.before.items.find((i) => i.status !== 'done' && i.status !== 'dropped' && scheduledVersion(i) !== null)
    const after = structuredClone(pair.before)
    const t = after.items.find((i) => i.id === it.id); t.orderReason = withScheduledVersion(t.orderReason, 999)
    const p = deferralProblems({ before: pair.before, after })
    expect(p.length === 1 && p[0].startsWith(it.id), `紅:真實正本把 ${it.id} 往後移一格,點名該項`)
    expect(deferrals({ before: pair.before, after: pair.before }).length === 0, '綠:真實正本對自己 = 0 項')
    // 真實正本加一個新的未結項(S2):沒排版 → 紅並點名;有「排 版號」→ 綠。合回點接線由 quotes 包做(本檔不改 merge-point.mjs)
    const withNew = (orderReason) => { const d = structuredClone(pair.before); d.items.push({ id: ['BL', '998'].join('-'), title: '合成新項', status: 'open', orderReason }); return d }
    const pn = deferralProblems({ before: pair.before, after: withNew('發現,不排版') })
    expect(pn.length === 1 && pn[0].startsWith(['BL', '998'].join('-')), '紅:真實正本加一個沒排版的新項,點名該項')
    expect(deferralProblems({ before: pair.before, after: withNew('排 0.1.0-beta.168') }).length === 0, '綠:真實正本加一個有排版的新項')
    // schema 兩面(engineering 項要能寫排程:infra/governance/schemas/backlog.schema.json allOf[3])
    const schema = JSON.parse(readFileSync(join(ROOT, 'infra/governance/schemas/backlog.schema.json'), 'utf8'))
    const eng = pair.before.items.find((i) => i.kind === 'engineering' && i.status === 'open')
    const baseErrors = validateBacklog(pair.before, schema).length
    const extraErrors = (patch) => {
      const d = structuredClone(pair.before)
      Object.assign(d.items.find((i) => i.id === eng.id), patch)
      return validateBacklog(d, schema).length - baseErrors
    }
    expect(extraErrors({ orderReason: '排 0.1.0-beta.167' }) === 0, '綠:engineering 項帶「排 0.1.0-beta.N」(schema 收)')
    expect(extraErrors({ orderReason: '延後理由(依賴):' + eng.id }) === 0, '綠:engineering 項帶「延後理由(種類):…」(schema 收)')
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
