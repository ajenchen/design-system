#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 待辦正本相對 --base(預設 origin/main)沒有任何一項「預定版本往後移 / 從這一版拿掉」而沒有合格延後理由
 *         (user 原話逐字附出處 / 依賴另一項未完成 / human-only scope);判的是正本的差異,不是回覆文字
 *   紅:   --selftest 對合成正本與真實正本各造一次:無理由往後移、假原話、依賴已完成項、不在集合的 scope、沿用舊理由、
 *         走 merge-point applyDrafts 的整合路徑(草稿把真實項往後移 → 紅並指名)—— 每一種都必須紅;三種合格理由、往前移、沒動必須綠
 *   綠:   沒有往後移,或每一項都帶合格理由
 * 用法: node scripts/gates/static/schedule-deferral.mjs [--base=<rev>] [--status] | --selftest
 *   --status 只印(給 release:status 用的同一組行),不擋。結束碼 0 綠 / 1 紅 / 2 用法錯或讀不到。
 * 判定與規則 = scripts/lib/schedule-deferral.mjs(檔頭有業界出處)。合回點(merge-point.mjs applyDrafts)套草稿時也跑同一支判定。
 */
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { corpusTextsFrom, deferralProblems, deferralStatusLines, deferrals } from '../../lib/schedule-deferral.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const ITEMS = 'governance/backlog/items.json'

export function readPair({ root = ROOT, base = 'origin/main' } = {}) {
  const r = spawnSync('git', ['show', `${base}:${ITEMS}`], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (r.status !== 0) return { ok: false, reason: `讀不到 ${base}:${ITEMS}` }
  try {
    return { ok: true, before: JSON.parse(r.stdout), after: JSON.parse(readFileSync(join(root, ITEMS), 'utf8')) }
  } catch (e) { return { ok: false, reason: e.message } }
}
const texts = (root) => {
  const files = new Map()
  const ls = spawnSync('git', ['ls-files', 'governance/memory'], { cwd: root, encoding: 'utf8' })
  for (const p of ls.stdout.split('\n').filter(Boolean)) files.set(p, () => { try { return readFileSync(join(root, p), 'utf8') } catch { return '' } })
  return corpusTextsFrom({ files, readFile: (f) => readFileSync(f, 'utf8') })
}

/** release:status 用:不丟錯,讀不到 = 一行量不到。 */
export function scheduleDeferralStatus({ root = ROOT, base = 'origin/main' } = {}) {
  const pair = readPair({ root, base })
  if (!pair.ok) return [`   ⚠️ 排程往後移:量不到(${pair.reason})`]
  return deferralStatusLines({ before: pair.before, after: pair.after, corpusTexts: texts(root) })
}

function run({ base }) {
  const pair = readPair({ base })
  if (!pair.ok) { console.error(`排程往後移 儀器失效:${pair.reason}`); return 2 }
  const probs = deferralProblems({ before: pair.before, after: pair.after, corpusTexts: texts(ROOT) })
  if (probs.length) { for (const p of probs) console.error(`  ✗ ${p}`); console.error(`排程往後移 FAIL:${probs.length} 項`); return 1 }
  console.log('排程往後移 PASS(沒有無理由往後移的項)')
  return 0
}

async function selftest() {
  const fails = []
  const expect = (cond, label) => { console.log(`${cond ? '✓' : '✗'} ${label}`); if (!cond) fails.push(label) }
  // 合成編號寫成 BL~9xx、進正本前換成 BL-9xx(寫成 BL-9xx 會被 governance:check 當成「指向不存在的待辦」)
  const fx = (x) => String(x).replaceAll('BL~', 'BL-')
  const mk = (id, order, extra = {}) => ({ id: fx(id), title: `項 ${fx(id)}`, status: 'open', orderReason: fx(order), source: [], ...extra })
  const Q = '你不要一直把該做的東西往後面的版本排'
  const base = () => ({ items: [
    mk('BL~900', '排 0.1.0-beta.167(整包)'),
    mk('BL~901', '排 0.1.0-beta.167'),
    mk('BL~902', '排 0.1.0-beta.168', { source: [{ date: '2026-12-15', quote: Q, ref: 'x' }] }),
    mk('BL~903', '排 0.1.0-beta.168', { status: 'done' }),
    mk('BL~904', '未排'),
  ] })
  const move = (id, orderReason, status) => { const d = base(); const it = d.items.find((i) => i.id === fx(id)); it.orderReason = fx(orderReason); if (status) it.status = status; return d }
  const probs = (after, corpusTexts = []) => deferralProblems({ before: base(), after, version: '0.1.0-beta.167', corpusTexts })
  const red = (after, label, needle, texts) => { const p = probs(after, texts); expect(p.length === 1 && p[0].startsWith(fx('BL~9')) && (!needle || p[0].includes(needle)), `紅並指名:${label}(實得 ${p[0]?.slice(0, 90) ?? '無'})`) }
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
  green(move('BL~900', '排 0.1.0-beta.168。延後理由(human-only):human-billing'), 'human-only scope 在集合')
  green(move('BL~900', `排 0.1.0-beta.168。延後理由(user 原話):「${Q}」(出處:session x 第 56 則)`), '真原話(在套用前正本 source)')
  green(move('BL~900', '排 0.1.0-beta.168。延後理由(user 原話):「逐字稿裡才有的這一句話」(出處:session y)'), '真原話(在本 session 逐字稿)', ['他說:逐字稿裡才有的這一句話。'])
  green(move('BL~900', '排 0.1.0-beta.166'), '往前移不受限')
  green(move('BL~900', '排 0.1.0-beta.167(改字)'), '版本沒動')
  green(move('BL~900', '排 0.1.0-beta.168', 'done'), '做完(done)不算往後排')
  green(move('BL~904', '排 0.1.0-beta.170'), '原本未排的不算往後移')
  const added = base(); added.items.push(mk('BL~905', '排 0.1.0-beta.170')); green(added, '新項不算')
  // 真實正本:拿一項排在 N 的未結項往後移
  const pair = readPair({ base: 'HEAD' })
  if (pair.ok) {
    const it = pair.before.items.find((i) => i.status !== 'done' && i.status !== 'dropped' && /排\s*0\.1\.0-beta\.\d+/.test(i.orderReason ?? ''))
    const after = structuredClone(pair.before)
    const t = after.items.find((i) => i.id === it.id); t.orderReason = t.orderReason.replace(/(排\s*(?:在\s*)?(?:DS\s*)?0\.1\.0-beta\.)\d+/, '$1999')
    const p = deferralProblems({ before: pair.before, after })
    expect(p.length === 1 && p[0].startsWith(it.id), `紅:真實正本把 ${it.id} 往後移一格,點名該項`)
    expect(deferrals({ before: pair.before, after: pair.before }).length === 0, '綠:真實正本對自己 = 0 項')
    // 整合路徑:merge-point applyDrafts
    const { applyDrafts, repoInputs, dsVersion } = await import('./merge-point.mjs')
    const inputs = repoInputs(ROOT)
    const ver = dsVersion(ROOT)
    const target = inputs.itemsDoc.items.find((i) => i.status !== 'done' && i.status !== 'dropped' && /排\s*0\.1\.0-beta\.\d+/.test(i.orderReason ?? ''))
    const draft = (orderReason) => ({ backlog: [{ id: target.id, orderReason }] })
    const apply = (raw) => applyDrafts({ version: ver, ...inputs, verifiedAt: '0000000', drafts: [{ pkg: 'syn', raw }] })
    const moved = apply(draft(target.orderReason.replace(/(排\s*(?:在\s*)?(?:DS\s*)?0\.1\.0-beta\.)\d+/, '$1999')))
    expect(moved.problems.some((q) => q.includes('排程往後移') && q.includes(target.id)), `紅:merge-point 套草稿把 ${target.id} 往後移(整合路徑有接上)`)
    const okq = target.orderReason.replace(/(排\s*(?:在\s*)?(?:DS\s*)?0\.1\.0-beta\.)\d+/, '$1999') + '。延後理由(user 原話):「我不是說過了嗎但這句是假的」(出處:session 假的)'
    expect(apply(draft(okq)).problems.some((q) => q.includes('假原話')), '紅:merge-point 路徑上假原話也紅')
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
