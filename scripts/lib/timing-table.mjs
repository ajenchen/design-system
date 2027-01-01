/**
 * 表格反應快慢的對照表:列 = 使用者做得到的操作,欄 = 什麼時候(剛打開 / 捲動中 / 剛停下 / 靜止),一次排出整張,不讓實作的人挑格。
 * 這裡只有操作清單、要量幾輪、怎麼判、怎麼印(純函式,`state-compare.mjs --selftest` 不開瀏覽器就驗得完);怎麼送輸入與看畫面在 timing-measure.mjs。
 *
 * 判法:起點與修後同一台、同一輪輪流量,只比同一輪兩邊的差(換機器、機器忙,兩邊一起慢)。
 *   1. 先篩:只量起點與修後。一輪 = 一對;一對的差超過門檻的一半才算「那一對慢」。五對裡四對慢、中位差超過門檻 = 可疑。
 *   2. 可疑的格重新量一批八對(不沿用篩選那一批),起點那份在同一輪多量一次,兩次的差就是這台機器當下的抖動。
 *      八對裡至少七對慢、中位差超過門檻也大於抖動 → 「變慢」。
 *   3. 兩批都一樣:已經有兩對不慢,後面怎麼量都湊不到八成,當場停(跟量滿的結果一樣,省的是時間)。
 *   4. 湊不到夠多可用的配對(看不出是哪次輸入、畫面沒變、頁面沒收到)→ 「沒量到」,不當成沒變慢。
 *
 * 門檻為什麼是 4 毫秒、不是一格畫面 16.7 毫秒:0.1.0-beta.168 起滑鼠進表格就掛著跟捲動走的動畫,滑過格的外框平均晚 10 毫秒左右,不到一格 —— 用一格當門檻會說沒變慢。
 * 慢的樣子是「2 到 20 毫秒平均散開」,不是每一下都慢同樣多,所以一輪連量十下取中位,而且每一下的送出時刻錯開(固定間隔會跟畫面更新對齊,看不到)。
 */
export const TIMING_VERSION = 1
/** 中位差至少幾毫秒才算慢(再小就跟同一份建置自己比自己分不出) */
// @value-source: governance/planning/2027-01-01-work-process-evidence-v39.md 「中位差不到 4 毫秒的不算變慢。」
export const MIN_DIFF_MS = 4
/** 篩選幾對、可疑的重量幾對、幾成慢才算(五對裡四對、八對裡七對) */
export const PAIRS = [5, 8]
export const SHARE = 0.8
/** 沒量到的輪最多補幾輪 */
const SPARE_ROUNDS = 3

export const STATES = [['open', '剛打開'], ['scrolling', '捲動中'], ['stopped', '剛停下'], ['idle', '靜止']]
export const METRICS = { enter: '進頁面', paint: '畫出來', gap: '最長停頓', tail: '收尾', block: '卡住' }

const SELF = { na: '這本身就是捲動' }
const BOTH = ['enter', 'paint']
/** 表身裡的操作:捲動中那一塊一直在變,看像素分不出是哪次輸入造成的,只量得到「進頁面」 */
const inBody = { open: BOTH, scrolling: ['enter'], stopped: BOTH, idle: BOTH }
const everywhere = { open: BOTH, scrolling: BOTH, stopped: BOTH, idle: BOTH }
const scrolls = (metrics) => ({ open: metrics, scrolling: SELF, stopped: metrics, idle: metrics })
const ONLY_STOPPED = { na: '只有剛停下才有' }
const NO_SCROLL = { scrolling: { na: '分頁表沒有內捲' }, stopped: { na: '分頁表沒有內捲' } }

/** 表格全部的操作。有 id 的量得到(量法在 timing-measure.mjs `HOW`);沒有 id = 還沒有量法,照樣印一列,不默默不列 */
export const OPERATIONS = [
  { id: 'hovercell', name: '滑過格(可編輯格的外框)', states: inBody },
  { id: 'hoverrow', name: '滑過列(整列底色)', states: inBody },
  { id: 'edit', name: '點格進編輯', states: inBody },
  { id: 'check', name: '勾一列、取消勾', states: inBody },
  { id: 'sort', name: '按標題排序', states: everywhere },
  { id: 'menu', name: '⌄ 選單打開', states: everywhere },
  { id: 'arrow', name: '方向鍵 ↓', states: inBody },
  { id: 'pagedown', name: 'PageDown', states: inBody },
  { id: 'end', name: 'End(全部畫好)', states: inBody },
  { id: 'notch', name: '滾輪滾一格', states: scrolls(['paint']) },
  { id: 'fling', name: '快甩', states: scrolls(['gap', 'tail']) },
  { id: 'bar', name: '拖捲軸', states: scrolls(['gap', 'tail']) },
  { id: 'firststop', name: '第一次停下(補上下的列)', states: { open: ONLY_STOPPED, scrolling: ONLY_STOPPED, stopped: ['block'], idle: ONLY_STOPPED } },
  ...[
    '↑、←、→', 'PageUp、Home', 'Tab、Shift+Tab', '平滑捲到頂、到底、某一列', '橫向捲(觸控板、Shift + 滾輪、拖橫捲軸)', '手指捲動與點按',
    '滑過標頭(⌄ 出現、字色)', '滑過欄寬把手', '滑過行內動作鈕、網址格的鉛筆、清除鈕', '滑過頭像開人員名片、移開收掉', '滑過被截斷的字開全文提示', '滑過列尾 ⋯',
    '點列(不能編輯的格)', '點連結格、可開啟的標題', 'Enter 送出編輯、Esc 取消', '切換開關格、勾選框格', '打開選項、日期、人員、時間格的浮層並選值',
    '全選、全不選', 'Shift + 點選一段、Ctrl+A、Esc 清除選取、批次操作列出現與收起',
    '試算表:點格、方向鍵、翻頁、Tab、Enter、Esc', '試算表:Shift 選區間',
    '拉欄寬', '拖欄', '拖列', '拖到邊緣自動捲', '鍵盤拉欄寬、拖欄、標頭按 Enter 排序', '標頭分組:拉組寬、拖組名、組裡拖欄', '標題換行時拉欄寬',
    '⌄ 選單裡的項目(升降冪、篩選、隱藏欄位、自動調整寬度)', '列尾 ⋯ 選單打開與選「移動、刪除」',
    '欄位顯示:打開、按眼睛', '欄位顯示:拖順序、搜尋欄、顯示全部、恢復預設', '篩選面板:打開、加條件、改條件', '排序面板:打開、加一層、拖順序、清除',
    '套篩選、搜尋', '展開收合', '新增、插入、刪除列', '載入更多', '載入中到資料進來、篩到沒有再回來', '程式跳到某一格(搜尋後)',
    '換主題、換密度', '拉動視窗寬度、收合側欄', '切走頁籤再回來、頁籤重掛',
  ].map((name) => ({ name })),
  { name: '分頁:換頁、改每頁筆數', states: NO_SCROLL },
]
const MEASURED = OPERATIONS.filter((op) => op.id)
const metricsOf = (op, state) => (Array.isArray(op.states[state]) ? op.states[state] : [])

export const median = (list) => { const s = [...list].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : NaN }
const round1 = (v) => +v.toFixed(1)
const at = (list, share) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))]

/** 一批配對 → open(還要再量)/ ok / suspect / missing。diffs = 可用的配對,tried = 已經跑了幾輪 */
export function judgeBatch(diffs, tried, want, minDiff = MIN_DIFF_MS) {
  const need = Math.ceil(want * SHARE), used = diffs.slice(0, want), slow = used.filter((d) => d > minDiff / 2).length, calm = used.length - slow
  // 大半的輪都沒量到時,剩下幾對不能代表這一格:繼續量,湊不到就是沒量到
  if (calm > want - need && used.length * 2 >= tried) return { state: 'ok', slow, pairs: used.length }
  if (used.length >= want) return { state: median(used) > minDiff ? 'suspect' : 'ok', slow, pairs: used.length }
  return { state: tried >= want + SPARE_ROUNDS ? 'missing' : 'open', slow, pairs: used.length }
}

/** 這一輪先量誰:每輪換次序 */
const orderFor = (sides, round) => { const turned = sides.map((_, i) => sides[(i + (round >> 1)) % sides.length]); return round % 2 ? turned.reverse() : turned }

/**
 * 排出整張表。sides = { base, head, ref? }(標籤);measure(side, state, ops, round) → [{ op, values: { 量什麼: [毫秒…] }, why }],
 * side 'again' = 起點那份再量一次。剛打開、第一次停下一頁只有一次,各開一頁;其他同一種時候的共用一頁。
 */
export async function runTimingTable({ sides, measure, only = null, states = STATES.map(([id]) => id), minDiff = MIN_DIFF_MS, onRound = () => {} }) {
  const versus = sides.ref ? ['base', 'ref'] : ['base']
  const cells = MEASURED.filter((op) => !only || only.includes(op.id)).flatMap((op) => states.flatMap((state) => metricsOf(op, state).map((metric) => ({ op: op.id, state, metric, got: [new Map(), new Map()], tried: [0, 0], why: null, results: Object.fromEntries(versus.map((side) => [side, { state: 'open' }])) }))))
  const diffsOf = (cell, batch, from, to) => [...cell.got[batch].values()].filter((v) => v[from] != null && v[to] != null).map((v) => v[to] - v[from])
  const snapshot = () => cells.map(({ got, tried, why, results, ...cell }) => {
    const all = got.flatMap((rounds) => [...rounds.values()]), mid = (side) => { const v = all.map((x) => x[side]).filter((x) => x != null); return v.length ? round1(median(v)) : null }
    const tidy = (r) => Object.fromEntries(Object.entries(r).map(([key, v]) => [key, typeof v === 'number' ? round1(v) : key === 'first' ? tidy(v) : v]))
    return { ...cell, base: mid('base'), head: mid('head'), ...(sides.ref ? { ref: mid('ref') } : {}), versus: tidy(results), rounds: tried, ...(why ? { why } : {}), values: got.map((rounds) => Object.fromEntries(rounds)) }
  })
  for (const batch of [0, 1]) {
    const live = () => cells.filter((cell) => versus.some((side) => cell.results[side].state === (batch ? 'again' : 'open')))
    if (batch) for (const cell of cells) for (const side of versus) if (cell.results[side].state === 'suspect') cell.results[side] = { state: 'again', first: cell.results[side] }
    for (let round = 0; live().length; round++) {
      const now = live(), groups = []
      for (const state of states) {
        const ops = [...new Set(now.filter((cell) => cell.state === state).map((cell) => cell.op))], alone = state === 'open' ? ops : ops.filter((op) => op === 'firststop'), shared = ops.filter((op) => !alone.includes(op))
        for (const op of alone) groups.push([state, [op]])
        if (shared.length) groups.push([state, shared])
      }
      const wanted = ['base', 'head', ...(sides.ref ? ['ref'] : []), ...(batch ? ['again'] : [])]
      for (const [state, ops] of groups) for (const side of orderFor(wanted, round)) {
        let rows
        try { rows = await measure(side, state, ops, batch * 100 + round) } catch (error) { rows = ops.map((op) => ({ op, values: {}, why: { all: String(error?.message ?? error).split('\n')[0] } })) }
        for (const cell of now.filter((cell) => cell.state === state && ops.includes(cell.op))) {
          const row = rows.find((r) => r.op === cell.op), list = row?.values[cell.metric] ?? []
          if (!cell.got[batch].has(round)) cell.got[batch].set(round, {})
          cell.got[batch].get(round)[side] = list.length ? round1(median(list)) : null
          if (!list.length) cell.why = `${side === 'head' ? '修後' : side === 'ref' ? '更早那版' : '起點'}:${row?.why?.[cell.metric] ?? row?.why?.all ?? '沒有數字'}`
        }
      }
      for (const cell of now) {
        cell.tried[batch] = round + 1
        for (const side of versus) {
          const before = cell.results[side]
          if (before.state !== (batch ? 'again' : 'open')) continue
          const diffs = diffsOf(cell, batch, side, 'head'), r = judgeBatch(diffs, round + 1, PAIRS[batch], minDiff)
          if (!batch) { cell.results[side] = { ...r, diff: median(diffs) }; continue }
          if (r.state === 'open') continue
          const jitter = at(diffsOf(cell, batch, 'base', 'again').map(Math.abs), 0.75), diff = median(diffs)
          cell.results[side] = { ...r, diff, jitter, first: before.first, state: r.state === 'suspect' ? (diff > jitter ? 'slow' : jitter >= 0 ? 'ok' : 'missing') : r.state }
        }
      }
      await onRound({ batch, round, cells: now.length, left: live().length, snapshot })
    }
  }
  return snapshot()
}

const n = (v) => (v == null ? '?' : v < 10 ? v.toFixed(1) : String(Math.round(v)))
/** 一格的字。cells = 這一格量的幾個數字;names = { base, head, ref? } */
function cellText(cells, state, names) {
  const part = (cell) => {
    const r = cell.versus.base, old = cell.versus.ref, head = `${METRICS[cell.metric]} ${n(cell.base)} → ${n(cell.head)}`
    const before = old ? `(${names.ref} ${n(cell.ref)}${old.state === 'slow' ? `,**比它慢 ${n(old.diff)}**` : ''})` : ''
    if (r.state === 'slow') return `**變慢** ${head}(多 ${n(r.diff)},${r.slow}/${r.pairs} 對,抖動 ${n(r.jitter)})${before}`
    if (r.state === 'missing') return `${METRICS[cell.metric]} 沒量到(${cell.why ?? '可用的配對不夠'})${before}`
    return `${head}${before}`
  }
  const said = cells.map(part).join(';')
  const calm = cells.every((cell) => cell.versus.base.state === 'ok')
  return `${calm ? '沒變慢:' : ''}${said}${state === 'scrolling' && cells.every((cell) => cell.metric === 'enter') ? ';畫出來沒量到(分不出是哪次輸入)' : ''}`
}

/** 整張表(Markdown)。沒有量法的格印「還沒有量法」,不適用的印「—」與原因 */
export function formatTimingTable(cells, names, { only = null, states = STATES.map(([id]) => id) } = {}) {
  const lines = [`| 操作 | ${STATES.map(([, label]) => label).join(' | ')} |`, `|---|${STATES.map(() => '---').join('|')}|`]
  for (const op of OPERATIONS) {
    const texts = STATES.map(([state]) => {
      const plan = op.states?.[state]
      if (plan?.na) return `—(${plan.na})`
      if (!op.id || !plan) return '還沒有量法'
      if (!states.includes(state) || (only && !only.includes(op.id))) return '這次沒跑'
      return cellText(cells.filter((cell) => cell.op === op.id && cell.state === state), state, names)
    })
    lines.push(`| ${op.name} | ${texts.join(' | ')} |`)
  }
  return lines
}

/** 一格 = 操作 × 時候;裡面任何一個數字變慢就算這一格變慢 */
export function countTiming(cells) {
  const by = new Map()
  for (const cell of cells) { const key = `${cell.op}|${cell.state}`; by.set(key, [...(by.get(key) ?? []), cell]) }
  const nameOf = (key) => { const [op, state] = key.split('|'); return `${OPERATIONS.find((o) => o.id === op).name}・${STATES.find(([id]) => id === state)[1]}` }
  const pick = (test) => [...by].filter(([, list]) => test(list)).map(([key]) => nameOf(key))
  return {
    cells: by.size,
    slow: pick((list) => list.some((cell) => cell.versus.base.state === 'slow')),
    slowerThanRef: pick((list) => list.some((cell) => cell.versus.ref?.state === 'slow')),
    missing: pick((list) => list.every((cell) => cell.versus.base.state === 'missing')),
    partly: pick((list) => list.some((cell) => cell.versus.base.state === 'missing') && !list.every((cell) => cell.versus.base.state === 'missing')),
    noMethod: OPERATIONS.flatMap((op) => STATES.filter(([state]) => !op.states?.[state]?.na && !(op.id && op.states?.[state]))).length,
  }
}

/**
 * 判定與排程的對照組(`state-compare.mjs --selftest` 呼叫,不開瀏覽器)。假的量測照實測到的兩種樣子造:
 * 沒有那種動畫 = 每一下都約 2 毫秒;有 = 2 到 19 毫秒平均散開(等下一格畫面)。跑的是真的排程與真的判定,只換掉「怎麼量」。
 */
export async function timingSelftest(expect) {
  const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const quick = (random) => 2 + random(), spread = (random) => 2 + random() * 16.7
  const only = ['hovercell'], states = ['idle']
  /** shape[side](random, round) → 一下幾毫秒;null = 這一輪沒量到 */
  const run = async (shape, seed = 1, sides = { base: 'a', head: 'b' }) => {
    const random = seeded(seed), turns = []
    const cells = await runTimingTable({ sides, only, states, measure: async (side, state, ops, round) => {
      turns.push(`${round}:${side}`)
      const one = (shape[side] ?? shape.base), list = Array.from({ length: 10 }, () => one(random, round)).filter((v) => v != null)
      return ops.map((op) => ({ op, values: list.length ? { enter: list, paint: list.map((v) => v + 16) } : {}, why: list.length ? {} : { all: '那一塊沒有變' } }))
    } })
    return { cells, turns, count: countTiming(cells) }
  }
  const many = async (shape, times = 60) => { let slow = 0; for (let seed = 1; seed <= times; seed++) slow += (await run(shape, seed)).count.slow.length; return slow }
  const same = [await many({ base: quick, head: quick }), await many({ base: spread, head: spread })]
  expect(same[0] === 0 && same[1] === 0, `反應快慢:同一版對同一版,各排 60 次 → 變慢 ${same.join('、')} 格`)
  let got = await many({ base: quick, head: spread })
  expect(got >= 58, `反應快慢:真退步的樣子(約 2 毫秒 → 2 到 19 毫秒散開,中位差不到一格畫面)→ 60 次抓到 ${got} 次`)
  got = await many({ base: spread, head: (random) => spread(random) + 10 })
  expect(got >= 55, `反應快慢:起點本來就散開、修後每下再多 10 毫秒 → 60 次抓到 ${got} 次`)
  const busy = (one) => (random, round) => one(random) * (1 + (round % 3))
  got = await many({ base: busy(spread), head: busy(spread) })
  expect(got === 0, `反應快慢:機器忙、兩邊同一輪一起慢到三倍 → 變慢 ${got} 格`)
  const jumpy = () => { let taken = 0, times = 1; return (random) => { if (taken++ % 10 === 0) times = 1 + random() * 4; return spread(random) * times } }
  got = await many({ base: jumpy(), head: jumpy() })
  expect(got <= 1, `反應快慢:別的程式一直插進來、兩邊每一輪各自慢一到五倍 → 60 次只誤報 ${got} 次`)
  got = (await run({ base: quick, head: (random, round) => (round % 100 < 3 ? 40 : quick(random)) })).count
  expect(got.slow.length === 0 && got.missing.length === 0, '反應快慢:只有前三輪慢(卡了一下)→ 不算變慢')
  got = (await run({ base: quick, head: (random, round) => quick(random) + (round % 5 < 3 ? 30 : 0) })).count.slow.length
  expect(got === 0, '反應快慢:五輪裡只有三輪慢(不到八成)→ 中位差再大也不算變慢')
  got = (await run({ base: quick, head: (random) => quick(random) + 3 })).count.slow.length
  expect(got === 0, '反應快慢:每一輪都慢、但只慢 3 毫秒(不到門檻)→ 不算變慢')
  let r = await run({ base: quick, head: () => null })
  expect(r.count.missing.length === 1 && r.count.slow.length === 0 && /沒量到\(修後:那一塊沒有變\)/.test(formatTimingTable(r.cells, { base: 'a', head: 'b' }, { only, states }).join('\n')), '反應快慢:修後每一輪都量不到 → 寫「沒量到」與原因,不當成沒變慢')
  r = await run({ base: quick, head: (random, round) => (round % 4 ? null : quick(random)) })
  expect(r.count.missing.length === 1, '反應快慢:四輪只量到一輪 → 沒量到(剩下那幾對不能代表這一格)')
  r = await run({ base: quick, head: spread }, 1)
  const firstOf = (batch) => [...new Set(r.turns.map((turn) => turn.split(':')[0]))].filter((round) => Math.floor(round / 100) === batch).map((round) => r.turns.find((turn) => turn.startsWith(`${round}:`)).split(':')[1])
  expect(new Set(firstOf(0)).size === 2 && new Set(firstOf(1)).size === 3, `反應快慢:每一輪先量誰會換(第一批 ${firstOf(0).join('')},重量那批 ${firstOf(1).join(' ')})`)
  expect(r.cells[0].versus.base.jitter != null && r.cells[0].rounds[1] >= PAIRS[1], '反應快慢:可疑的格重新量一批,同一輪多量一次起點當抖動')
  // 抖動比差大:起點自己兩次就差很多 → 不寫變慢
  r = await run({ base: quick, again: (random) => quick(random) + 30, head: (random) => quick(random) + 8 })
  expect(r.count.slow.length === 0, '反應快慢:起點自己量兩次就差 30 毫秒、修後只差 8 → 不算變慢')
  r = await run({ base: spread, head: spread, ref: quick }, 1, { base: 'b', head: 'c', ref: 'a' })
  expect(r.count.slow.length === 0 && r.count.slowerThanRef.length === 1, '反應快慢:跟起點一樣、比更早那一版慢 → 兩件事分開寫')
  const table = formatTimingTable(r.cells, { base: 'b', head: 'c', ref: 'a' }, { only, states })
  const rows = table.slice(2).map((line) => line.split(' | ').length)
  expect(rows.length === OPERATIONS.length && rows.every((n) => n === STATES.length + 1) && OPERATIONS.filter((op) => !op.id).every((op) => table.some((line) => line.startsWith(`| ${op.name} |`) && line.includes('還沒有量法'))), `反應快慢:清單上 ${OPERATIONS.length} 種操作每一種都印一列,沒有量法的寫「還沒有量法」`)
}
