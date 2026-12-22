#!/usr/bin/env node
/**
 * 使用者對任何一台說的每一則,都要對到待辦並追到收尾(BL-839)。
 * 多台同時工作時,使用者可能直接對某一台說話;那一台的對話紀錄不在合回的那台,合回工具原本只收一句「不在本機」的理由。
 *
 *   node scripts/lib/session-asks.mjs --out=<user-asks.json> [--session=<編號 8 碼>] [--transcript=<對話紀錄.jsonl>]
 *     在那一台跑:列出使用者親手送的每一則,寫成清點檔。重跑保留已補的 backlog / answered / caughtUp(舊的清點格式也讀得進來)。
 *     沒給 --session / --transcript:取這台最近有動靜的那一份。印出還沒對到待辦的是第幾則;人只補這幾則。
 *   node scripts/lib/session-asks.mjs --selftest
 *
 * @gate-contract
 *   保證: manifest.sessions 有兩台以上時,紀錄不在合回這台的每一台都附清點檔(sessions[].asks),檔裡每一則都對到正本真的有的待辦、
 *         或標了「問句已回答」;送出了卻沒進到對話的每一則都寫了怎麼補看到。紀錄就在這台的,直接從紀錄量漏接的訊息(有沒有登記由
 *         merge-point 的 sessionPromptProblems 逐則比,不重複判)。只有一台工作 → 整段略過。
 *   紅: 沒附檔、形狀不對、檔案是別台的、一則沒對到也沒標、寫的待辦不存在、送出了卻沒進到對話 → 各自紅;
 *       訊息只印台、第幾則、時間與待辦編號,**不印原話**(合回紀錄會進公開 repo)。
 *   綠: 全部對到,或只有一台。不到 8 字的短句與純確認詞(「繼續」「可以」)不用對。
 *   對照組: --selftest 每一種壞法各造一份必紅、正常的一份必綠;約 1 秒,不開瀏覽器。
 *   不涵蓋: 清點檔是不是真的從那一台的紀錄產出(合回這台讀不到別台的紀錄);待辦做完了沒(只印出還沒收尾的,紅不紅由待辦正本與發版檢查判)。
 *
 * 「誰說的」的判定只有一份:scripts/lib/user-prompt-quotes.mjs(排除通知、別台轉來的、代理、壓縮摘要)。這裡只多讀排隊紀錄
 *(queue-operation 的 enqueue):送出的時間,以及送出後有沒有進到對話。
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv2020 from 'ajv/dist/2020.js'
import { isDirectRun } from './direct-run.mjs'
import { QUOTE_MIN_CHARS, findSessionTranscripts, humanPromptsOfTranscript, isAcknowledgementOnly, quoteKey, transcriptRoots } from './user-prompt-quotes.mjs'
import { userVoiceOfPrompt } from './release-consent-language.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const ASKS_SCHEMA_PATH = 'scripts/schemas/user-asks.schema.json'

const textOf = (content) => (typeof content === 'string' ? content
  : Array.isArray(content) && !content.some((b) => b?.type === 'tool_result') ? content.filter((b) => b?.type === 'text').map((b) => b.text).join('\n') : '')

/**
 * 一份對話紀錄裡使用者親手送的每一則 → [{ sentAt, at, quote }](照送出時間;at null = 送出了卻沒進到對話)。純函式。
 * 進到對話 = 送出之後,有任何一則送進對話的訊息含這段字(幾則排隊的可能併成一則;開場派工以別的來源記進紀錄,也算進到了,但不算使用者說的)。
 */
export function asksOfTranscript(text) {
  const arrived = []
  const queued = []
  for (const line of String(text).split('\n')) {
    if (!line.startsWith('{')) continue
    let entry
    try { entry = JSON.parse(line) } catch { continue }
    if (entry.isSidechain || entry.isCompactSummary) continue
    if (entry.type === 'queue-operation' && entry.operation === 'enqueue') {
      const said = userVoiceOfPrompt(textOf(entry.content))
      if (said) queued.push({ at: entry.timestamp ?? '', quote: said, key: quoteKey(said) })
    } else {
      const raw = entry.type === 'user' ? textOf(entry.message?.content) : entry.type === 'attachment' && entry.attachment?.type === 'queued_command' ? textOf(entry.attachment.prompt) : ''
      if (raw) arrived.push({ at: entry.timestamp ?? '', key: quoteKey(raw) })
    }
  }
  const rows = humanPromptsOfTranscript(text).filter((p) => p.kind === 'user').map((p) => {
    const key = quoteKey(p.text)
    const sent = queued.filter((q) => q.at <= p.at && key.includes(q.key)).at(-1)
    return { sentAt: sent?.at ?? p.at, at: p.at, quote: p.text }
  })
  for (const q of queued) if (!arrived.some((a) => a.at >= q.at && a.key.includes(q.key))) rows.push({ sentAt: q.at, at: null, quote: q.quote })
  return rows.sort((a, b) => a.sentAt.localeCompare(b.sentAt))
}

/** 已補過的欄位搬到新清點(同一則 = 同一段字 + 同一個時間;時間對不到才只看字)。old 可以是舊格式(backlog 字串、state: 'answered')。 */
export function carryOver(rows, old) {
  const olds = (Array.isArray(old) ? old : old?.asks ?? []).filter((o) => o && typeof o.quote === 'string')
  return rows.map((row) => {
    const same = olds.filter((o) => quoteKey(o.quote) === quoteKey(row.quote))
    const hit = same.find((o) => o.sentAt === row.sentAt || (o.at && o.at === row.at)) ?? (same.length === 1 ? same[0] : null)
    if (!hit) return row
    const ids = [hit.backlog ?? []].flat().filter((id) => /BL-/.test(id))
    return { ...row, ...(ids.length ? { backlog: ids } : {}), ...(hit.answered === true || hit.state === 'answered' ? { answered: true } : {}), ...(row.at === null && hit.caughtUp ? { caughtUp: hit.caughtUp } : {}) }
  })
}

/** 還沒對到的那幾則(從 1 起)。短句與純確認詞不用對 —— 跟待辦登記同一條(QUOTE_MIN_CHARS、isAcknowledgementOnly)。 */
const unmapped = (asks) => asks.map((a, i) => [a, i + 1]).filter(([a]) => !a.backlog?.length && a.answered !== true && quoteKey(a.quote).length >= QUOTE_MIN_CHARS && !isAcknowledgementOnly(a.quote)).map(([, n]) => n)

let validator
/**
 * 一份清點檔的問題(空 = 過)。訊息不含原話。
 * statusOf(id) → 那個待辦編號的狀態;不存在回 null(含這次合回剛取號的 <包名>:BL-NEW-<n>)。
 */
export function askFileProblems(raw, { session, statusOf }) {
  validator ??= new Ajv2020({ allErrors: true, strict: false }).compile(JSON.parse(readFileSync(join(ROOT, ASKS_SCHEMA_PATH), 'utf8')))
  if (!validator(raw)) return validator.errors.slice(0, 5).map((e) => `清點檔 ${e.instancePath || '(最上層)'} ${e.keyword === 'additionalProperties' ? `不認得的欄位「${e.params.additionalProperty}」` : e.message}—— 形狀見 ${ASKS_SCHEMA_PATH},重跑 scripts/lib/session-asks.mjs --out=<同一個檔> 會轉成現行格式`)
  const problems = []
  if (!raw.session.toLowerCase().startsWith(session)) problems.push(`附的清點檔是 ${raw.session.slice(0, 8)} 那一台的,不是這一台`)
  for (const n of unmapped(raw.asks)) problems.push(`使用者第 ${n} 則(${raw.asks[n - 1].sentAt})沒對到待辦、也沒標「問句已回答」—— 補 backlog 或 answered: true`)
  raw.asks.forEach((a, i) => {
    for (const id of a.backlog ?? []) if (!statusOf(id)) problems.push(`使用者第 ${i + 1} 則(${a.sentAt})寫的 ${id} 不在待辦正本、也不是這次合回的新項`)
    if (a.at === null && !a.caughtUp) problems.push(`使用者第 ${i + 1} 則(${a.sentAt})送出了卻沒進到那一台的對話 —— 那一台重跑清點;還是沒進到就照做,並寫 caughtUp(什麼時候、怎麼補看到)`)
  })
  return problems
}

/**
 * manifest.sessions 一起判。sessions = ['<編號>' | { session, quotesUnverified?, asks? }];asks = 相對 manifestDir 的路徑。
 * 只有一台 → 整段略過。回 { problems, logs };訊息只有台、則數、時間與待辦編號。
 */
export function sessionAsksProblems(sessions, { manifestDir, statusOf, transcripts = [], roots = transcriptRoots() }) {
  if (sessions.length < 2) return { problems: [], logs: [] }
  const problems = []
  const logs = []
  for (const entry of sessions) {
    const id = (typeof entry === 'string' ? entry : entry.session).slice(0, 8).toLowerCase()
    const files = [...new Set([...findSessionTranscripts([id], roots), ...transcripts.filter((f) => basename(f).toLowerCase().startsWith(id))])]
    if (!entry.asks) {
      if (!files.length) {
        problems.push(`session ${id}:多台一起工作,這一台的對話紀錄不在這裡,要附它自己的清點檔 —— 在那一台跑 node scripts/lib/session-asks.mjs --out=user-asks.json,manifest.sessions 這一列寫 asks: "<路徑>"`)
        continue
      }
      const missing = files.flatMap((f) => asksOfTranscript(readFileSync(f, 'utf8'))).filter((a) => a.at === null)
      for (const a of missing) problems.push(`session ${id}:使用者 ${a.sentAt} 送出了一則,卻沒進到對話 —— 用 session-asks.mjs 產清點檔、照做並寫 caughtUp,再把檔案寫進這一列的 asks`)
      logs.push(`session ${id}:紀錄在這台,送出卻沒進到對話的 ${missing.length} 則`)
      continue
    }
    let raw
    try { raw = JSON.parse(readFileSync(resolve(manifestDir, entry.asks), 'utf8')) } catch { problems.push(`session ${id}:讀不到清點檔 ${basename(entry.asks)} —— 讀不到不是都對到了`); continue }
    const found = askFileProblems(raw, { session: id, statusOf })
    // 紀錄也在這台:檔案要跟紀錄一樣多,漏產的那幾則不能靠檔案蓋過去
    if (files.length && Array.isArray(raw.asks)) {
      const listed = new Set(raw.asks.map((a) => quoteKey(a?.quote)))
      for (const a of files.flatMap((f) => asksOfTranscript(readFileSync(f, 'utf8')))) if (!listed.has(quoteKey(a.quote))) found.push(`清點檔少了使用者 ${a.sentAt} 那一則 —— 重跑清點`)
    }
    problems.push(...found.map((p) => `session ${id}:${p}`))
    if (Array.isArray(raw.asks)) {
      const ids = [...new Set(raw.asks.flatMap((a) => a?.backlog ?? []))]
      const open = ids.filter((item) => !['done', 'dropped'].includes(statusOf(item)))
      logs.push(`session ${id}:使用者 ${raw.asks.length} 則,對到待辦 ${raw.asks.filter((a) => a?.backlog?.length).length} 則(${ids.join('、') || '無'};還沒收尾:${open.join('、') || '無'})、問句已回答 ${raw.asks.filter((a) => a?.answered).length} 則`)
    }
  }
  return { problems, logs }
}

function latestTranscript(roots) {
  const files = []
  for (const root of roots) {
    let projects = []
    try { projects = readdirSync(root) } catch { continue }
    for (const p of projects) {
      try { for (const n of readdirSync(join(root, p))) if (/^[0-9a-f]{8}-.*\.jsonl$/i.test(n)) files.push(join(root, p, n)) } catch { /* 不是資料夾 */ }
    }
  }
  return files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] ?? null
}

function selftest() {
  let bad = 0
  const expect = (ok, name) => { if (!ok) bad += 1; console.log(`${ok ? '✓' : '✗'} ${name}`) }
  const dir = mkdtempSync(join(tmpdir(), 'session-asks-'))
  const line = (o) => JSON.stringify(o)
  const queue = (timestamp, content) => line({ type: 'queue-operation', operation: 'enqueue', timestamp, content })
  const user = (timestamp, content, kind = 'human') => line({ type: 'user', timestamp, origin: { kind }, message: { role: 'user', content } })
  const SAID = '表格往下捲的時候標題列不見了'
  const ASKED = '現在還剩哪幾件事沒做完?'
  const LOST = '匯出的檔名要帶日期'
  const ABSENT = `BL-${'9'.repeat(3)}` // 拼出來:寫成字面會被待辦引用檢查當成指向不存在的項
  const log = [
    queue('2026-01-01T01:00:00Z', '你負責修這三條,先讀交接說明'), user('2026-01-01T01:00:01Z', '你負責修這三條,先讀交接說明', 'task-notification'),
    queue('2026-01-01T02:00:00Z', SAID), user('2026-01-01T03:30:00Z', SAID),
    queue('2026-01-01T04:00:00Z', '<task-notification>背景工作做完</task-notification>'),
    user('2026-01-01T05:00:00Z', ASKED), user('2026-01-01T05:10:00Z', '繼續'),
    line({ type: 'user', timestamp: '2026-01-01T05:20:00Z', message: { role: 'user', content: [{ type: 'tool_result', content: LOST }] } }),
    queue('2026-01-01T06:00:00Z', LOST),
  ].join('\n')
  const rows = asksOfTranscript(log)
  expect(rows.length === 4 && rows[0].quote === SAID && rows[0].sentAt === '2026-01-01T02:00:00Z' && rows[0].at === '2026-01-01T03:30:00Z', '清點:送出與進到對話的時間分開記;開場派工與背景通知不列')
  expect(rows.filter((r) => r.at === null).map((r) => r.quote).join() === LOST, '清點:送出了卻沒進到對話的那一則列得出來(只出現在工具結果裡不算進到)')
  expect(asksOfTranscript(`${log}\n${user('2026-01-01T06:30:00Z', `${LOST}\n還有一件事`)}`).every((r) => r.at), '清點:幾則併成一則送進去 → 算進到')
  expect(asksOfTranscript(`${log}\n${user('2026-01-01T06:30:00Z', LOST)}\n${queue('2026-01-01T07:00:00Z', LOST)}`).filter((r) => r.at === null).length === 1, '清點:同一句再送一次而第二次沒進到 → 第二次照列')
  const carried = carryOver(rows, [{ quote: SAID, sentAt: rows[0].sentAt, backlog: 'BL-101' }, { quote: ASKED, state: 'answered', backlog: 'none' }])
  expect(carried[0].backlog?.[0] === 'BL-101' && carried[1].answered && !carried[1].backlog, '清點:重跑保留已補的;舊格式轉得進來')

  const good = { version: 1, session: 'aaaaaaaa', asks: carried.map((r) => (r.at === null ? { ...r, backlog: ['ui:BL-NEW-1'], caughtUp: '2026-01-01 07:00 重跑清點時看到' } : r)) }
  const statusOf = (id) => ({ 'BL-101': 'done', 'ui:BL-NEW-1': 'open' })[id] ?? null
  const judge = (file, sessions = null) => {
    if (file) writeFileSync(join(dir, 'a.json'), JSON.stringify(file))
    return sessionAsksProblems(sessions ?? [{ session: 'aaaaaaaa', quotesUnverified: '紀錄在另一台', asks: 'a.json' }, { session: 'bbbbbbbb', quotesUnverified: '紀錄在另一台', asks: 'b.json' }], { manifestDir: dir, statusOf, roots: [join(dir, 'roots')] })
  }
  writeFileSync(join(dir, 'b.json'), JSON.stringify({ version: 1, session: 'bbbbbbbb-0000', asks: [] }))
  const alter = (n, change) => ({ ...good, asks: good.asks.map((a, i) => (i === n ? change({ ...a }) : a)) })
  const without = (key) => (a) => { delete a[key]; return a }
  const ok = judge(good)
  expect(ok.problems.length === 0 && ok.logs.some((l) => l.includes('BL-101') && l.includes('還沒收尾:ui:BL-NEW-1')), `正常的一份 → 綠,並列出還沒收尾的(實得 ${ok.problems.join(';') || '0 項'})`)
  const reds = [
    ['一則沒對到也沒標', judge(alter(0, without('backlog'))), '第 1 則'],
    ['問句沒標已回答', judge(alter(1, without('answered'))), '第 2 則'],
    ['寫的待辦不存在', judge(alter(0, (a) => ({ ...a, backlog: [ABSENT] }))), ABSENT],
    ['送出了卻沒進到對話', judge(alter(3, without('caughtUp'))), '沒進到'],
    ['檔案是別台的', judge({ ...good, session: 'cccccccc' }), 'cccccccc'],
    ['不認得的欄位', judge({ ...good, note: 'x' }), 'note'],
    ['讀不到檔', judge(null, [{ session: 'aaaaaaaa', asks: 'none.json' }, { session: 'bbbbbbbb', asks: 'b.json' }]), '讀不到'],
    ['兩台、一台沒附檔', judge(good, [{ session: 'aaaaaaaa', asks: 'a.json' }, { session: 'bbbbbbbb', quotesUnverified: '紀錄在另一台' }]), 'bbbbbbbb'],
  ]
  for (const [name, r, word] of reds) expect(r.problems.length === 1 && r.problems[0].includes(word), `${name} → 只紅那一項(實得 ${r.problems.length} 項)`)
  expect(![ok, ...reds.map(([, r]) => r)].some((r) => [SAID, ASKED, LOST].some((q) => [...r.problems, ...r.logs].join('\n').includes(q))), '訊息裡沒有任何一句原話')
  expect(judge(null, [{ session: 'bbbbbbbb', quotesUnverified: '紀錄在另一台' }]).problems.length === 0, '只有一台 → 整段略過')
  // 紀錄就在這台
  const local = join(dir, 'aaaaaaaa-0000.jsonl'); writeFileSync(local, log)
  const here = (first) => sessionAsksProblems([first, { session: 'bbbbbbbb', asks: 'b.json' }], { manifestDir: dir, statusOf, roots: [], transcripts: [local] }).problems
  expect(here('aaaaaaaa').length === 1 && here('aaaaaaaa')[0].includes('沒進到'), '紀錄在這台、有一則漏接 → 不用附檔也紅')
  writeFileSync(join(dir, 'a.json'), JSON.stringify(good))
  expect(here({ session: 'aaaaaaaa', asks: 'a.json' }).length === 0, '紀錄在這台、附了補好的檔 → 綠')
  writeFileSync(join(dir, 'a.json'), JSON.stringify({ ...good, asks: good.asks.slice(1) }))
  expect(here({ session: 'aaaaaaaa', asks: 'a.json' }).some((p) => p.includes('少了')), '紀錄在這台、檔案少一則 → 紅')
  console.log(bad ? `\n✗ session-asks selftest:${bad} 項不符` : '\n✅ session-asks selftest PASS')
  return bad ? 1 : 0
}

if (isDirectRun(import.meta.url)) {
  const args = process.argv.slice(2)
  const value = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null
  if (args.includes('--selftest')) process.exit(selftest())
  const out = value('out')
  if (!out) { console.error('用法:session-asks.mjs --out=<user-asks.json> [--session=<編號>] [--transcript=<對話紀錄.jsonl>] | --selftest'); process.exit(2) }
  const session = value('session')?.toLowerCase()
  const file = value('transcript') ?? (session ? findSessionTranscripts([session])[0] : latestTranscript(transcriptRoots()))
  if (!file || !existsSync(file)) { console.error('✗ 找不到對話紀錄 —— 沒清點過不是沒說過'); process.exit(1) }
  const old = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null
  const asks = carryOver(asksOfTranscript(readFileSync(file, 'utf8')), old)
  writeFileSync(out, `${JSON.stringify({ version: 1, session: basename(file, '.jsonl'), asks }, null, 2)}\n`)
  const todo = unmapped(asks)
  const lost = asks.map((a, i) => (a.at === null && !a.caughtUp ? i + 1 : 0)).filter(Boolean)
  console.log(`使用者 ${asks.length} 則 → ${out}(含原話,只放私人交接資料夾)`)
  console.log(todo.length ? `還要補 backlog 或 answered: true:第 ${todo.join('、')} 則` : '每一則都對到了')
  if (lost.length) console.log(`送出了卻沒進到對話、要補做並寫 caughtUp:第 ${lost.join('、')} 則`)
}
