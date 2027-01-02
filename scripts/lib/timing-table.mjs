/**
 * 表格反應快慢的對照表:列 = 使用者做得到的操作,欄 = 什麼時候(剛打開 / 捲動中 / 剛停下 / 靜止),一次排出整張,不讓實作的人挑格。
 * user 原話(2026-05-14):「想辦法自動驗證啊」;(2026-09-14):「hover 到 row 上的反應依然很慢很卡頓,**完全跟不上我的滑鼠游標**」。
 * 這裡只有操作清單、要量幾輪、怎麼判、怎麼印(純函式,`state-compare.mjs --selftest` 不開瀏覽器就驗得完);怎麼送輸入與看畫面在 timing-measure.mjs。
 *
 * 判法:起點與修後同一台、同一輪輪流量,只比同一輪兩邊的差(換機器、機器忙,兩邊一起慢)。
 *   1. 先篩:只量起點與修後,每個數字至少五對。一輪 = 一對;一對的差超過門檻的一半才算「那一對慢」。八成的對都慢(五對裡四對)、中位差超過門檻 = 可疑。
 *   2. 可疑的重新量一批八對(不沿用篩選那一批),起點那份在同一輪多量一次,兩次的差就是這台機器當下的抖動。
 *      八對裡至少七對慢、中位差超過門檻也大於抖動 → 「變慢」。
 *   3. 沒有變慢的,再問一次「那真的慢了看得出來嗎」:拿這個數字自己每一對的散開程度,照上面兩批的判法重抽,算出至少慢多少才有八成機會被抓到
 *      (表上寫「慢 X 以上才看得出來」)。X 在可接受範圍內、而且看到的差不到可接受範圍的一半,才准寫「沒變慢」,其餘是「看不出來」。看不出來的多量幾對(最多十對);
 *      散開到量再多對也不會夠的,當場停。
 *   4. 湊不到五對可用的(看不出是哪次輸入、畫面沒變、頁面沒收到、十下只看到一下)→ 「沒量到」或「可用的配對太少」,不當成沒變慢。
 *      起點量得到、修後量不到 → 「可疑」,單獨點名:慢到等不到,看起來就是量不到。
 *   5. 量得到數字、但有幾下沒看到的:剩下的那些不能代表沒看到的(多半就是最慢的)。哪一邊有沒看到的,那一格就印「修後看到 50/80 下、起點 80/80」,結尾與提醒也算幾格。
 *      修後看到的明顯比起點少 → 不寫「沒變慢」:先多量幾對(偶爾漏一下的會補回來),還是少就是「看不出來」。
 *
 * 看不到的慢法:一輪取的是中位,十下裡只有四下很慢、其餘照舊,中位不動,會寫「沒變慢」(那四下慢過 3 秒才會變成沒看到,由第 5 點接手)。要抓這種,得看每一輪最慢的幾下,現在沒有看。
 *
 * 門檻為什麼是 4 毫秒、不是一格畫面 16.7 毫秒:0.1.0-beta.168 起滑鼠進表格就掛著跟捲動走的動畫,滑過格的外框平均晚 10 毫秒左右,不到一格 —— 用一格當門檻會說沒變慢。
 * 慢的樣子是「2 到 20 毫秒平均散開」,不是每一下都慢同樣多,所以一輪連量十下取中位,而且每一下的送出時刻錯開(固定間隔會跟畫面更新對齊,看不到)。
 *
 * 可接受範圍(AI 推導):10 毫秒與起點中位的一成,取大的那個。10 毫秒 = 這次真的漏掉的那個退步有多大,比它鬆就會再漏一次;
 * 本來就要幾百毫秒的(按標題排序、剛停下的收尾)同一台機器自己比自己就差幾十毫秒,拿 10 毫秒要求它永遠看不出來,所以照比例放寬,放寬了多少直接印在那一格。
 */
/** 判法或量法變了就加一:舊版量的收據與執行紀錄不算數,要重量(merge-point.mjs 與 defense-health.mjs 都看它) */
export const TIMING_VERSION = 3
/** 中位差至少幾毫秒才算慢(再小就跟同一份建置自己比自己分不出) */
// @value-source: governance/planning/2027-01-01-work-process-evidence-v39.md 「中位差不到 4 毫秒的不算變慢。」
export const MIN_DIFF_MS = 4
/** 篩選至少幾對、可疑的重量幾對、幾成慢才算(五對裡四對、八對裡七對) */
export const PAIRS = [5, 8]
export const SHARE = 0.8
/** 看不出來的最多量到幾對;沒量到的輪最多補幾輪 */
const MORE_PAIRS = 10
const SPARE_ROUNDS = 3
/** 可接受範圍:至少幾毫秒、起點中位的幾成,取大的(檔頭「可接受範圍」) */
// @value-source: governance/planning/2027-01-01-work-process-evidence-v39.md 「可接受範圍是 10 毫秒與起點中位的 0.1 倍,取大的那個」
export const ACCEPT_MS = 10
export const ACCEPT_SHARE = 0.1
/** 真的慢那麼多時,至少幾成抓得到才算看得出來 */
const CAUGHT_SHARE = 0.8
const DRAWS = 400
/**
 * 修後沒看到的比起點多到這樣,就不寫「沒變慢」(AI 推導,兩條中一條就算):整輪沒有數字的多兩輪以上,或看到的比例不到起點的九成。
 * 同一版自己比自己也會漏看幾下,兩邊的比例多半差不到一成,所以一成以內不算;多一輪可能是剛好,多兩輪就不當成剛好。
 */
// @value-source: governance/planning/2027-01-01-work-process-evidence-v39.md 「整輪沒有數字的比起點多 2 輪以上」
export const BLIND_ROUNDS_MORE = 2
// @value-source: governance/planning/2027-01-01-work-process-evidence-v39.md 「看到的比例不到起點的 0.9 倍」
export const SEEN_SHARE = 0.9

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

const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

/** 這一批要整批再慢多少,才會被判成慢(已經夠慢 = 0 或負數)。「八成的對超過門檻的一半」與「中位差超過門檻」兩條都要過 */
const shortOf = (diffs, minDiff) => Math.max(minDiff / 2 - [...diffs].sort((x, y) => y - x)[Math.ceil(diffs.length * SHARE) - 1], minDiff - median(diffs))
export const looksSlow = (diffs, minDiff = MIN_DIFF_MS) => shortOf(diffs, minDiff) < 0

/** 起點中位 base 毫秒的數字,多慢以內可以接受 */
export const acceptFor = (base) => Math.max(ACCEPT_MS, ACCEPT_SHARE * (base ?? 0))

const centred = (diffs) => { const mid = median(diffs); return diffs.map((d) => d - mid) }
/**
 * 至少慢多少毫秒,照現行判法(篩選 pairs 對 + 重量八對)有八成機會被抓到。noise = 每一對的差減掉中位(哪一邊先慢都可能,正負各算一次)。
 * 重抽用固定的亂數:同一份收據算幾次都一樣。
 */
export function smallestVisible(noise, pairs, { minDiff = MIN_DIFF_MS, jitter = 0 } = {}) {
  const both = noise.flatMap((e) => [e, -e]), random = seeded(pairs), draw = (n) => Array.from({ length: n }, () => both[Math.floor(random() * both.length)])
  const short = Array.from({ length: DRAWS }, () => { const again = draw(PAIRS[1]); return Math.max(shortOf(draw(pairs), minDiff), shortOf(again, minDiff), jitter - median(again)) })
  return short.sort((x, y) => x - y)[Math.ceil(DRAWS * CAUGHT_SHARE) - 1]
}
/** 量再多對也低不過這個數:每一對慢的機會至少要有八成,散開在慢那一側的兩成就是下限(正負各算一次 = 兩側各兩成) */
const floorFor = (noise, minDiff) => minDiff / 2 + at(noise.map(Math.abs), 1 - 2 * (1 - SHARE))

/** 准寫「沒變慢」:真的慢出可接受範圍時看得出來,而且現在看到的差不到可接受範圍的一半(過半又不夠判變慢 = 再量,量完還是這樣就是看不出來) */
const calm = (visible, diff, accept) => visible <= accept && diff * 2 <= accept

/** 修後沒看到的是不是明顯比對方多(檔頭第 5 點)。head / other = { seen: 看到幾下, asked: 送了幾下, blind: 幾輪沒有數字 } */
export const seenLess = (head, other) => head.blind - other.blind >= BLIND_ROUNDS_MORE || head.seen * other.asked < SEEN_SHARE * other.seen * head.asked

/** 篩選那一批 → open(還要再量)/ suspect / ok / unclear / few / missing。diffs = 可用的配對,tried = 已經跑了幾輪,base = 起點中位,less = 修後看到的明顯比較少 */
export function judgeScreen(diffs, tried, base, { minDiff = MIN_DIFF_MS, less = false } = {}) {
  const pairs = diffs.length, slow = diffs.filter((d) => d > minDiff / 2).length, said = (state, more = {}) => ({ state, slow, pairs, ...(pairs ? { diff: median(diffs) } : {}), ...more })
  if (pairs < PAIRS[0]) return said(tried < PAIRS[0] + SPARE_ROUNDS ? 'open' : pairs ? 'few' : 'missing')
  if (looksSlow(diffs, minDiff)) return said('suspect')
  const noise = centred(diffs), visible = smallestVisible(noise, pairs, { minDiff }), accept = acceptFor(base)
  if (calm(visible, median(diffs), accept) && !less) return said('ok', { visible, accept })
  return said(pairs >= MORE_PAIRS || tried >= MORE_PAIRS + SPARE_ROUNDS || floorFor(noise, minDiff) > accept ? 'unclear' : 'open', { visible, accept })
}

/** 重量那一批 → open / slow / ok / unclear / few / missing。first = 篩選那一批的差,repeats = 起點同一輪兩次的差 */
export function judgeAgain(diffs, tried, { base, first, repeats, minDiff = MIN_DIFF_MS }) {
  const pairs = diffs.length, slow = diffs.filter((d) => d > minDiff / 2).length
  if (pairs < PAIRS[1] || !repeats.length) return { state: tried < PAIRS[1] + SPARE_ROUNDS ? 'open' : pairs ? 'few' : 'missing', slow, pairs, ...(pairs ? { diff: median(diffs) } : {}) }
  const jitter = at(repeats.map(Math.abs), 0.75), diff = median(diffs)
  if (looksSlow(diffs, minDiff) && diff > jitter) return { state: 'slow', slow, pairs, diff, jitter }
  const visible = smallestVisible([...centred(first), ...centred(diffs), ...centred(repeats)], Math.max(PAIRS[0], first.length), { minDiff, jitter }), accept = acceptFor(base)
  return { state: calm(visible, diff, accept) ? 'ok' : 'unclear', slow, pairs, diff, jitter, visible, accept }
}
const UNMEASURED = new Set(['missing', 'few'])

/** 這一輪先量誰:每輪換次序 */
const orderFor = (sides, round) => { const turned = sides.map((_, i) => sides[(i + (round >> 1)) % sides.length]); return round % 2 ? turned.reverse() : turned }
const SIDE_LABEL = { base: '起點', again: '起點', head: '修後', ref: '更早那版' }

/**
 * 排出整張表。sides = { base, head, ref? }(標籤);measure(side, state, ops, round) → [{ op, values: { 量什麼: [毫秒…] }, asked: { 量什麼: 送了幾下 }, why }],
 * side 'again' = 起點那份再量一次。剛打開、第一次停下一頁只有一次,各開一頁;其他同一種時候的共用一頁。
 */
export async function runTimingTable({ sides, measure, only = null, states = STATES.map(([id]) => id), minDiff = MIN_DIFF_MS, onRound = () => {} }) {
  const versus = sides.ref ? ['base', 'ref'] : ['base']
  const cells = MEASURED.filter((op) => !only || only.includes(op.id)).flatMap((op) => states.flatMap((state) => metricsOf(op, state).map((metric) => ({ op: op.id, state, metric, got: [new Map(), new Map()], tried: [0, 0], seen: {}, whys: new Map(), results: Object.fromEntries(versus.map((side) => [side, { state: 'open' }])) }))))
  const rounds = (cell, batch) => [...cell.got[batch].values()]
  const diffsOf = (cell, batch, from, to) => rounds(cell, batch).filter((v) => v[from] != null && v[to] != null).map((v) => v[to] - v[from])
  const midOf = (cell, side) => { const v = [0, 1].flatMap((batch) => rounds(cell, batch)).map((x) => x[side]).filter((x) => x != null); return v.length ? round1(median(v)) : null }
  const usable = (cell, side) => rounds(cell, 0).filter((v) => v[side] != null).length
  const sight = (cell, side) => { const [seen, asked] = cell.seen[side] ?? [0, 0]; return { seen, asked, blind: [0, 1].flatMap((batch) => rounds(cell, batch)).filter((v) => v[side] === null).length } }
  const less = (cell, side) => seenLess(sight(cell, 'head'), sight(cell, side))
  const snapshot = () => cells.map((cell) => {
    const { op, state, metric, got, tried, seen, whys, results } = cell
    const tidy = (r) => Object.fromEntries(Object.entries(r).map(([key, v]) => [key, typeof v === 'number' ? round1(v) : key === 'first' ? tidy(v) : v]))
    // 起點大半的輪都看得到、修後大半看不到:慢到等不到,看起來就是量不到
    const lost = UNMEASURED.has(results.base.state) && usable(cell, 'base') * 2 > tried[0] && usable(cell, 'head') * 2 <= tried[0]
    return { op, state, metric, base: midOf(cell, 'base'), head: midOf(cell, 'head'), ...(sides.ref ? { ref: midOf(cell, 'ref') } : {}), versus: Object.fromEntries(Object.entries(results).map(([side, r]) => [side, less(cell, side) ? { ...tidy(r), state: r.state === 'ok' ? 'unclear' : r.state, less: true } : tidy(r)])), ...(lost ? { lost } : {}), rounds: tried, seen, ...(whys.size ? { why: [...whys].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([why, times]) => `${why}(${times} 輪)`).join('、') } : {}), values: got.map((list) => Object.fromEntries(list)) }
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
          const row = rows.find((r) => r.op === cell.op), list = row?.values[cell.metric] ?? [], asked = Math.max(list.length, row?.asked?.[cell.metric] ?? 1), seen = (cell.seen[side] ??= [0, 0])
          // 量到一半壞掉的那一輪不知道送了幾下:至少一下,不能當成沒送
          seen[0] += list.length; seen[1] += asked
          // 送了十下只看到一下:剩下那一下不能代表這一輪(看不到的多半就是最慢的)
          const enough = list.length > 0 && list.length * 2 >= asked
          if (!cell.got[batch].has(round)) cell.got[batch].set(round, {})
          cell.got[batch].get(round)[side] = enough ? round1(median(list)) : null
          if (!enough) { const why = `${SIDE_LABEL[side]}:${list.length ? `送了 ${asked} 下只看到 ${list.length} 下` : row?.why?.[cell.metric] ?? row?.why?.all ?? '沒有數字'}`; cell.whys.set(why, (cell.whys.get(why) ?? 0) + 1) }
        }
      }
      for (const cell of now) {
        cell.tried[batch] = round + 1
        for (const side of versus) {
          const before = cell.results[side]
          if (before.state !== (batch ? 'again' : 'open')) continue
          const diffs = diffsOf(cell, batch, side, 'head'), base = midOf(cell, side)
          if (!batch) { cell.results[side] = judgeScreen(diffs, round + 1, base, { minDiff, less: less(cell, side) }); continue }
          const r = judgeAgain(diffs, round + 1, { base, first: diffsOf(cell, 0, side, 'head'), repeats: diffsOf(cell, batch, 'base', 'again'), minDiff })
          if (r.state !== 'open') cell.results[side] = { ...r, first: before.first }
        }
      }
      await onRound({ batch, round, cells: now.length, left: live().length, snapshot })
    }
  }
  return snapshot()
}

const n = (v) => (v == null ? '?' : v < 10 ? v.toFixed(1) : String(Math.round(v)))
/** 捲動中的表身看得到的只有「進頁面」:那一塊本來就一直在變 */
const halfBlind = (op, state) => state === 'scrolling' && OPERATIONS.find((o) => o.id === op)?.states === inBody
/** 這一邊有沒有送了卻沒看到的 */
const unseen = (cell, side) => { const [seen, asked] = cell.seen?.[side] ?? [0, 0]; return seen < asked }
/** 一格(操作 × 時候)屬於哪一類,由重到輕只算一類;side = 跟誰比 */
function classOf(cells, side = 'base') {
  const has = (...states) => cells.some((cell) => states.includes(cell.versus[side].state)), all = (...states) => cells.every((cell) => states.includes(cell.versus[side].state))
  if (has('slow')) return 'slow'
  if (side === 'base' && cells.some((cell) => cell.lost)) return 'lost'
  if (all('missing', 'few')) return has('few') ? 'few' : 'missing'
  if (has('missing', 'few') || halfBlind(cells[0].op, cells[0].state)) return 'partly'
  if (all('ok')) return 'ok'
  return has('unclear') ? 'unclear' : 'open'
}
const CLASS_LABEL = { slow: '**變慢**', lost: '**可疑,修後量不到**', few: '可用的配對太少', missing: '沒量到', partly: '只量到一部分', unclear: '看不出來', ok: '沒變慢', open: '還沒量完' }

/** 一格的字。cells = 這一格量的幾個數字;names = { base, head, ref? } */
function cellText(cells, state, names) {
  const visible = (r) => `慢 ${n(r.visible)} 以上才看得出來`
  /** 為什麼看不出來 */
  const unsure = (r) => (r.visible > r.accept ? `${visible(r)},可接受 ${n(r.accept)}` : r.less && r.diff * 2 <= r.accept ? '修後沒看到的比較多,不算沒變慢' : `中間差 ${n(r.diff)},不夠判變慢,也不算沒變慢`)
  const sight = (cell, side) => `${(cell.seen?.[side] ?? [0, 0]).join('/')}`
  const say = (cell) => {
    const r = cell.versus.base, what = METRICS[cell.metric], moved = `${n(cell.base)} → ${n(cell.head)}`
    if (r.state === 'slow') return `${what} **慢 ${n(r.diff)}** ${moved}(${r.slow}/${r.pairs} 對,抖動 ${n(r.jitter)})`
    if (UNMEASURED.has(r.state)) return `${what} ${cell.lost ? '起點看得到、修後看不到' : r.state === 'few' ? `只有 ${r.pairs} 對可用` : '沒量到'}(${cell.why ?? '沒有數字'})`
    if (r.state === 'ok') return `${what} 沒變慢 ${moved}(${visible(r)})`
    return `${what} ${r.state === 'unclear' ? '看不出來' : '還沒量完'} ${moved}${r.visible == null ? '' : `(${unsure(r)})`}`
  }
  /** 有沒看到的就把幾下看到幾下寫出來:數字只代表看到的那些 */
  const sayUnseen = (cell) => (unseen(cell, 'base') || unseen(cell, 'head') ? `,修後看到 ${sight(cell, 'head')} 下、起點 ${sight(cell, 'base')}` : '')
  const sayOld = (cell) => {
    const r = cell.versus.ref
    if (!r) return ''
    return `〔${names.ref} ${n(cell.ref)}${r.state === 'slow' ? `,**比它慢 ${n(r.diff)}**` : r.state === 'unclear' ? `,比它看不出來(${unsure(r)})` : UNMEASURED.has(r.state) ? ',比它沒量到' : ''}${unseen(cell, 'ref') ? `,看到 ${sight(cell, 'ref')} 下` : ''}〕`
  }
  const blind = halfBlind(cells[0].op, state) ? [`${METRICS.paint} 沒量到(那一塊本來就一直在變,分不出是哪次輸入)`] : []
  return `${CLASS_LABEL[classOf(cells)]}:${[...cells.map((cell) => say(cell) + sayUnseen(cell) + sayOld(cell)), ...blind].join(';')}`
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

/** 一格 = 操作 × 時候,每一格只進一類(加起來 = cells);lessSeen、someUnseen、fewSeen、partlyUnclear 與比更早那版的幾類是另外點名,會重複 */
export function countTiming(cells) {
  const by = new Map()
  for (const cell of cells) { const key = `${cell.op}|${cell.state}`; by.set(key, [...(by.get(key) ?? []), cell]) }
  const nameOf = (key) => { const [op, state] = key.split('|'); return `${OPERATIONS.find((o) => o.id === op).name}・${STATES.find(([id]) => id === state)[1]}` }
  const pick = (test) => [...by].filter(([, list]) => test(list)).map(([key]) => nameOf(key))
  const against = (...classes) => pick((list) => list[0].versus.ref && classes.includes(classOf(list, 'ref')))
  return {
    cells: by.size,
    ...Object.fromEntries(Object.keys(CLASS_LABEL).map((name) => [name, pick((list) => classOf(list) === name)])),
    partlyUnclear: pick((list) => classOf(list) === 'partly' && list.some((cell) => cell.versus.base.state === 'unclear')),
    lessSeen: pick((list) => list.some((cell) => cell.versus.base.less)),
    someUnseen: pick((list) => list.some((cell) => Object.keys(cell.seen ?? {}).some((side) => unseen(cell, side)))),
    fewSeen: pick((list) => list.some((cell) => Object.values(cell.seen ?? {}).some(([seen, asked]) => asked && seen * 2 < asked))),
    slowerThanRef: against('slow'), refUnclear: pick((list) => list[0].versus.ref && classOf(list, 'ref') !== 'slow' && list.some((cell) => cell.versus.ref.state === 'unclear')), refMissing: against('missing', 'few'),
    noMethod: OPERATIONS.flatMap((op) => STATES.filter(([state]) => !op.states?.[state]?.na && !(op.id && op.states?.[state]))).length,
  }
}
const listed = ([label, items, more = ''], names = Infinity) => `${label} ${items.length} 格${more}${items.length ? `:${items.slice(0, names).join('、')}${items.length > names ? ' …' : ''}` : ''}`
/** 「沒變慢」以外的每一類,各有哪幾格 */
const concernsOf = (count, ref) => [
  ['變慢', count.slow], ['可疑,起點看得到、修後看不到', count.lost], ['看不出來', count.unclear],
  ['只量到一部分', count.partly, count.partlyUnclear.length ? `(其中量得到的那個數字也看不出來 ${count.partlyUnclear.length} 格)` : ''],
  ['沒量到', count.missing], ['可用的配對太少', count.few], ['還沒量完', count.open],
  ['修後沒看到的比起點多', count.lessSeen], ['送出的輸入有的沒看到', count.someUnseen, count.fewSeen.length ? `(其中看到不到一半 ${count.fewSeen.length} 格)` : ''],
  ...(ref ? [[`比 ${ref} 慢`, count.slowerThanRef], [`比 ${ref} 看不出來`, count.refUnclear], [`比 ${ref} 沒量到`, count.refMissing]] : []),
]
/** 表印完之後的結尾:每一類幾格、哪幾格。「沒變慢」只報數,其餘都點名,0 格也寫 */
export const timingSummary = (count, { ref = null } = {}) => [`量了 ${count.cells} 格:沒變慢 ${count.ok.length} 格`, ...concernsOf(count, ref).map((row) => listed(row)), `還沒有量法 ${count.noMethod} 格`]
/** 交件提醒與防線健康用的短版:只留有格的那幾類,每類點名前 names 格 */
export const timingConcerns = (count, { ref = null, names = 3 } = {}) => concernsOf(count, ref).filter(([, items]) => items.length).map((row) => listed(row, names))
/** 整張表算不算量過:計畫的格全跑完,而且大半的格真的有數字(整張沒量到的收據不能當成看過) */
export const wholeTable = (count, { done, all }) => Boolean(done && all && count.cells && (count.missing.length + count.few.length + count.lost.length + count.open.length) * 2 < count.cells)
/** 量的兩份建置有什麼不對勁(比同一份、說不出是哪一版、有沒提交的改動)。side = { storybook, commit, version, dirty } */
export function timingDoubts(builds) {
  const label = { base: '起點', head: '修後', ref: '更早那版' }, said = []
  // 整張收據也會直接傳進來(merge-point),只看兩三份建置那幾欄
  for (const side of Object.keys(label)) {
    const b = builds[side]
    if (!b) continue
    if (!b.commit) said.push(`${label[side]}的建置沒有 build-info.json,說不出是哪一版(${b.storybook})`)
    else if (b.dirty?.length) said.push(`${label[side]}的建置有 ${b.dirty.length} 個沒提交的改動(${b.dirty.slice(0, 3).join('、')}),不是 ${b.commit.slice(0, 9)} 那一版`)
  }
  const { base = {}, head = {} } = builds
  if ((base.storybook && base.storybook === head.storybook) || (base.commit && base.commit === head.commit)) said.push('起點與修後是同一份建置:只量得出這台機器有多吵,看不出變快變慢')
  return said
}
/**
 * 改到這些就要看這張表:表格自己、開在表格上面的浮層(選單、提示、名片、面板、選值的欄位)、表格每一格都用到的版面與量位置的小工具。
 * 範例、測試、說明不算。交件提醒(merge-point.mjs)與「防線健康」(defense-health.mjs)讀同一份。
 */
const WATCHED_RE = /^packages\/design-system\/src\/(?:components\/(?:DataTable|Popover|HoverCard|Tooltip|InfoTooltip|DropdownMenu|ContextMenu|Menu|SelectMenu|ScrollArea|Select|Combobox|DatePicker|TimePicker|PeoplePicker|ProfileCard|Dialog|Input|Checkbox)\/|patterns\/(?:overlay-surface|element-anatomy)\/|lib\/(?:overlay-|layout-box|fixed-layer-origin|watch-shift|when-laid-out|listen)|tokens\/(?:elevation|motion)\/overlay-)/
export const timingWatched = (path) => WATCHED_RE.test(path) && !/\.(?:stories|test|spec)\.[a-z]+$|\.mdx?$/.test(path)

/** 整張表該有的每一個數字(操作 × 時候 × 量什麼),照清單算,不數份數 */
const plannedKeys = () => MEASURED.flatMap((op) => STATES.flatMap(([state]) => metricsOf(op, state).map((metric) => `${op.id}|${state}|${metric}`)))
const SAME_SETTINGS = ['tool', 'mode', 'version', 'story', 'cpu', 'minDiffMs', 'accept']
/**
 * 分幾台各量一份(`--states`)的收據合成整張。只准照「時候」切:同一種時候的操作共用一頁,拆開量就不是同一種量法。
 * 不重判、不動門檻:每個數字的判定照各份原來的。少一個、多一個、重複一個,設定或版本不同,沒量完,有沒提交的改動 → 丟錯,點名是哪一個。
 * sources = 每一份從哪來(檔名與 sha256),跟時間、秒數、負載一起記進 parts,看得出是合的。
 */
export function mergeTiming(receipts, sources = []) {
  const problems = [], from = (i) => sources[i]?.file ?? `第 ${i + 1} 份`, [first] = receipts, side = (r, name) => `${r[name]?.commit ?? '沒有'}`
  if (receipts.length < 2) throw new Error('合成整張:至少要兩份收據')
  if (first.version !== TIMING_VERSION) problems.push(`${from(0)} 的量法是第 ${first.version} 版,現在是第 ${TIMING_VERSION} 版`)
  const seen = new Map()
  receipts.forEach((r, i) => {
    for (const key of SAME_SETTINGS) if (JSON.stringify(r[key]) !== JSON.stringify(first[key])) problems.push(`${from(i)} 的 ${key} 跟 ${from(0)} 不同:${JSON.stringify(r[key])} / ${JSON.stringify(first[key])}`)
    for (const name of ['base', 'head', 'ref']) if (side(r, name) !== side(first, name)) problems.push(`${from(i)} 的 ${name} 跟 ${from(0)} 不是同一版:${side(r, name)} / ${side(first, name)}`)
    for (const doubt of timingDoubts(r)) problems.push(`${from(i)}:${doubt}`)
    for (const cell of r.cells ?? []) {
      const key = `${cell.op}|${cell.state}|${cell.metric}`
      if (seen.has(key)) problems.push(`${key} 重複:${from(seen.get(key).i)} 與 ${from(i)} 都有`)
      else seen.set(key, { i, cell })
      if (Object.values(cell.versus ?? {}).some((v) => v.state === 'open' || v.state === 'again')) problems.push(`${from(i)} 的 ${key} 還沒量完`)
    }
  })
  const planned = plannedKeys()
  for (const key of planned) if (!seen.has(key)) problems.push(`少了 ${key}`)
  for (const key of seen.keys()) if (!planned.includes(key)) problems.push(`多了 ${key}(不在清單上)`)
  for (const [state, label] of STATES) { const parts = new Set([...seen].filter(([, v]) => v.cell.state === state).map(([, v]) => v.i)); if (parts.size > 1) problems.push(`「${label}」拆在 ${[...parts].map(from).join('、')}:同一種時候要在同一份量`) }
  if (problems.length) throw new Error(`合不成整張(${problems.length} 項):\n${problems.map((line) => `  ✗ ${line}`).join('\n')}`)
  const cells = planned.map((key) => seen.get(key).cell), count = countTiming(cells), { whole, doubts, parts, ...settings } = first
  return {
    ...settings, at: receipts.map((r) => r.at).sort().at(-1), whole: wholeTable(count, { done: true, all: true }),
    seconds: receipts.reduce((sum, r) => sum + r.seconds, 0), load: receipts.flatMap((r) => r.load),
    parts: receipts.map((r, i) => ({ ...sources[i], states: [...new Set(r.cells.map((c) => c.state))], at: r.at, seconds: r.seconds, load: [Math.min(...r.load), Math.max(...r.load)] })), count, cells,
  }
}
/** 整張表的執行紀錄放哪(governance-runtime/evidence 底下):一對建置一份,同一對重量就蓋掉舊的 */
export const TIMING_RECORD_DIR = 'timing-table'
export const timingRecordFile = ({ base, head }) => `${TIMING_RECORD_DIR}/${[base, head].map((side) => (/^[0-9a-f]{40}$/.test(side.commit ?? '') ? side.commit.slice(0, 12) : 'unknown')).join('-')}.json`

/** 一張假的整張表:每個數字都有,判定有快有慢有看不出來(真的排程與判定,只換掉怎麼量) */
async function wholeForSelftest() {
  const random = seeded(11), sides = { base: 'a', head: 'b', ref: 'c' }, slowOps = ['menu', 'bar']
  const cells = await runTimingTable({ sides, measure: async (side, state, ops) => ops.map((op) => {
    const values = Object.fromEntries(Object.keys(METRICS).map((metric) => [metric, [20 + random() + (op === 'sort' ? random() * 200 : 0) + (side === 'head' && slowOps.includes(op) ? 40 : 0)]]))
    return { op, values, asked: {}, why: {} }
  }) })
  const build = (letter) => ({ storybook: `/${letter}`, commit: letter.repeat(40), version: letter, dirty: [] }), count = countTiming(cells)
  return { tool: 't', mode: 'timing', version: TIMING_VERSION, at: '2027-01-02T00:00:00.000Z', story: 's', base: build('a'), head: build('b'), ref: build('c'), whole: wholeTable(count, { done: true, all: true }), cpu: 1, minDiffMs: MIN_DIFF_MS, accept: [ACCEPT_MS, ACCEPT_SHARE], seconds: 40, load: [1, 2], count, cells }
}
/** 分份合成整張的對照組:四份齊 → 跟沒切之前逐格相同;弄壞任一種 → 丟錯而且點名 */
function mergeSelftest(expect, entire) {
  const shards = () => JSON.parse(JSON.stringify(STATES.map(([state], i) => { const cells = entire.cells.filter((c) => c.state === state); return { ...entire, whole: false, at: `2027-01-02T00:0${i}:00.000Z`, seconds: 10, count: countTiming(cells), cells } })))
  const merged = mergeTiming(shards().reverse(), [{ file: 'd.json', sha256: 'f' }])
  expect(entire.whole && entire.count.slow.length && entire.count.ok.length && entire.count.unclear.length && merged.whole && JSON.stringify(merged.cells) === JSON.stringify(entire.cells) && JSON.stringify(merged.count) === JSON.stringify(entire.count) && merged.seconds === 40 && merged.parts.length === 4 && merged.parts[0].sha256 === 'f' && timingRecordFile(merged) === timingRecordFile(entire),
    `反應快慢:照時候切四份再合 → ${merged.cells.length} 個數字與每一類的格跟沒切之前完全相同(變慢 ${merged.count.slow.length}、沒變慢 ${merged.count.ok.length}、看不出來 ${merged.count.unclear.length})`)
  const refuses = (what, names, damage) => { const parts = shards(); let said = '(沒擋)'; try { mergeTiming(damage(parts) ?? parts) } catch (error) { said = error.message } expect(names.every((name) => said.includes(name)), `反應快慢:合成整張,${what} → 擋下並點名${names.every((name) => said.includes(name)) ? '' : `;實際:${said.slice(0, 300)}`}`) }
  refuses('缺一份', ['少了 sort|scrolling|paint', '少了 menu|scrolling|enter'], (p) => p.filter((_, i) => i !== 1))
  refuses('同一份給兩次', ['hovercell|open|enter 重複'], (p) => [...p, p[0]])
  refuses('某一份少一個數字', ['(1 項)', '少了 firststop|stopped|block'], (p) => { p[2].cells = p[2].cells.filter((c) => c.op !== 'firststop') })
  refuses('多出清單上沒有的數字', ['(1 項)', '多了 hovercell|open|tail'], (p) => { p[0].cells.push({ ...p[0].cells[0], metric: 'tail' }) })
  refuses('同一種時候拆成兩份', ['(1 項)', '「靜止」拆在'], (p) => { const moved = p[3].cells.pop(); p[2].cells.push(moved) })
  refuses('某一份的新版不是同一個提交', ['(1 項)', '第 4 份 的 head'], (p) => { p[3].head.commit = 'd'.repeat(40) })
  refuses('某一份沒比更早那版', ['第 2 份 的 ref'], (p) => { delete p[1].ref })
  refuses('某一份有沒提交的改動', ['(1 項)', 'x.tsx'], (p) => { p[1].head.dirty = ['x.tsx'] })
  refuses('某一份還沒量完', ['(1 項)', 'hovercell|idle|enter 還沒量完'], (p) => { p[3].cells[0].versus.base.state = 'again' })
  refuses('某一份放慢了處理器', ['(1 項)', '第 3 份 的 cpu'], (p) => { p[2].cpu = 4 })
  refuses('某一份是舊的量法', ['第 2 份 的 version'], (p) => { p[1].version = TIMING_VERSION - 1 })
  refuses('四份都是舊的量法', ['(1 項)', `現在是第 ${TIMING_VERSION} 版`], (p) => { for (const part of p) part.version = TIMING_VERSION - 1 })
  refuses('只給一份', ['至少要兩份'], (p) => [p[0]])
  const empty = shards(); for (const part of empty) for (const cell of part.cells) cell.versus.base.state = 'missing'
  expect(!mergeTiming(empty).whole, '反應快慢:四份都齊、但大半沒有數字 → 照原來的門檻,不算量過整張')
}

/**
 * 判定與排程的對照組(`state-compare.mjs --selftest` 呼叫,不開瀏覽器)。假的量測照實測到的兩種樣子造:
 * 沒有那種動畫 = 每一下都約 2 毫秒;有 = 2 到 19 毫秒平均散開(等下一格畫面)。跑的是真的排程與真的判定,只換掉「怎麼量」。
 */
export async function timingSelftest(expect) {
  mergeSelftest(expect, await wholeForSelftest())
  const quick = (random) => 2 + random(), spread = (random) => 2 + random() * 16.7, later = (one, by) => (random, round) => one(random, round) + by
  const only = ['hovercell'], states = ['idle'], names = { base: 'a', head: 'b' }
  /** shape[side](random, round) → 一下幾毫秒;null = 這一下沒看到 */
  const run = async (shape, seed = 1, sides = names, when = states, taps = 10) => {
    const random = seeded(seed), turns = []
    const cells = await runTimingTable({ sides, only, states: when, measure: async (side, state, ops, round) => {
      turns.push(`${round}:${side}`)
      const list = Array.from({ length: taps }, () => (shape[side] ?? shape.base)(random, round)).filter((v) => v != null)
      return ops.map((op) => ({ op, values: list.length ? { enter: list, paint: list.map((v) => v + 16) } : {}, asked: { enter: taps, paint: taps }, why: list.length ? {} : { all: '3 秒內沒看到' } }))
    } })
    return { cells, turns, count: countTiming(cells), text: formatTimingTable(cells, sides, { only, states: when }).join('\n') }
  }
  /** 排 60 次,各判成哪一類 */
  const many = async (shape, times = 60) => { const got = { slow: 0, ok: 0, unclear: 0 }; for (let seed = 1; seed <= times; seed++) { const { count } = await run(shape, seed); for (const name of Object.keys(got)) got[name] += count[name].length } return got }
  const said = ({ slow, ok, unclear }) => `變慢 ${slow}、沒變慢 ${ok}、看不出來 ${unclear}`
  const busy = (one) => (random, round) => one(random) * (1 + (round % 3))
  const jumpy = () => { let taken = 0, times = 1; return (random) => { if (taken++ % 10 === 0) times = 1 + random() * 4; return spread(random) * times } }
  let got = await many({ base: quick, head: quick })
  expect(got.slow === 0 && got.ok === 60, `反應快慢:同一版對同一版、幾乎不抖 → 60 次:${said(got)}`)
  got = await many({ base: spread, head: spread })
  expect(got.slow === 0 && got.ok >= 48, `反應快慢:同一版對同一版、每一下散開 17 毫秒 → 60 次:${said(got)}`)
  got = await many({ base: busy(spread), head: busy(spread) })
  expect(got.slow === 0, `反應快慢:機器忙、兩邊同一輪一起慢到三倍 → 60 次:${said(got)}`)
  got = await many({ base: jumpy(), head: jumpy() })
  expect(got.slow <= 1 && got.unclear >= 48, `反應快慢:別的程式一直插進來、兩邊每一輪各自慢一到五倍 → 不誤報,也不准寫沒變慢;60 次:${said(got)}`)
  got = await many({ base: quick, head: spread })
  expect(got.slow >= 58, `反應快慢:真退步的樣子(約 2 毫秒 → 2 到 19 毫秒散開,中位差不到一格畫面)→ 60 次:${said(got)}`)
  // 真的慢 10 毫秒:不管機器多吵,寫成「沒變慢」的不准超過兩成;吵到抓不到的只能是「看不出來」
  for (const [what, base, head, catches] of [['幾乎不抖', quick, later(quick, 10), true], ['每一下散開 17 毫秒', spread, later(spread, 10), true], ['機器忙、兩邊一起慢到三倍', busy(spread), later(busy(spread), 10), false], ['別的程式一直插進來', jumpy(), later(jumpy(), 10), false]]) {
    got = await many({ base, head })
    expect(got.ok <= 12 && (!catches || got.slow >= 48), `反應快慢:真的每一下慢 10 毫秒,${what} → 60 次:${said(got)}`)
  }
  let r = await run({ base: quick, head: quick }, 3)
  const quiet = r.cells[0].versus.base
  r = await run({ base: jumpy(), head: jumpy() }, 3)
  const noisy = r.cells[0].versus.base
  expect(quiet.visible <= 5 && quiet.accept === ACCEPT_MS && noisy.visible > ACCEPT_MS && r.cells[0].rounds[0] <= MORE_PAIRS && /^\| 滑過格.*看不出來:.*慢 \d+ 以上才看得出來,可接受/m.test(r.text), `反應快慢:每個數字印出慢多少以上才看得出來(幾乎不抖 ${quiet.visible} 毫秒;很吵 ${noisy.visible} 毫秒,量了 ${r.cells[0].rounds[0]} 對就停)`)
  expect(acceptFor(40) === 10 && acceptFor(400) === 40, '反應快慢:可接受範圍 = 10 毫秒與起點的一成取大的(40 → 10、400 → 40)')
  // 吵得不上不下:多量幾對可能就看得出來 → 自動加量,有上限
  const mild = (wide) => (random) => 20 + (random() - 0.5) * wide
  const pairs = []
  for (let seed = 1; seed <= 30; seed++) { let held = 0; const wobble = (wide) => { let taken = 0; return (random) => { if (taken++ % 10 === 0) held = (random() - 0.5) * wide; return mild(0)(random) + held } }; pairs.push((await run({ base: wobble(14), head: wobble(14) }, seed)).cells[0].rounds[0]) }
  expect(pairs.some((p) => p > PAIRS[0]) && pairs.every((p) => p >= PAIRS[0] && p <= MORE_PAIRS), `反應快慢:看不出來、但多量幾對可能夠的,自動加量(30 次各量 ${Math.min(...pairs)}–${Math.max(...pairs)} 對,上限 ${MORE_PAIRS})`)
  got = (await run({ base: quick, head: (random, round) => (round % 100 < 3 ? 40 : quick(random)) })).count
  expect(got.slow.length === 0 && got.missing.length === 0, '反應快慢:只有前三輪慢(卡了一下)→ 不算變慢')
  got = (await run({ base: quick, head: (random, round) => quick(random) + (round % 5 < 3 ? 30 : 0) })).count
  expect(got.slow.length === 0 && got.ok.length === 0, '反應快慢:五輪裡三輪慢 30 毫秒 → 不到八成不算變慢,也不准寫沒變慢')
  got = (await run({ base: quick, head: later(quick, 3) })).count
  expect(got.slow.length === 0, '反應快慢:每一輪都慢、但只慢 3 毫秒(不到門檻)→ 不算變慢')
  // 抖動比差大:起點自己兩次就差很多 → 不寫變慢,也不寫沒變慢
  got = (await run({ base: quick, again: later(quick, 30), head: later(quick, 8) })).count
  expect(got.slow.length === 0 && got.unclear.length === 1, '反應快慢:起點自己量兩次就差 30 毫秒、修後差 8 → 看不出來')
  r = await run({ base: quick, head: (random, round) => quick(random) + (round % 5 < 3 ? 7 : 1) })
  expect(r.count.unclear.length === 1 && /中間差 \d(?:\.\d)?,不夠判變慢,也不算沒變慢/.test(r.text), '反應快慢:看到的差過了可接受範圍的一半、又不夠判變慢 → 看不出來,不寫沒變慢')
  // 沒量到的幾種,各自點名,都不算沒變慢
  const blank = () => null, tenth = (one) => { let taken = 0; return (random, round) => (taken++ % 10 ? null : one(random, round)) }
  r = await run({ base: quick, head: blank })
  expect(r.count.lost.length === 1 && r.count.ok.length === 0 && /可疑,修後量不到.*起點看得到、修後看不到\(修後:3 秒內沒看到/.test(r.text), '反應快慢:起點每一輪都量得到、修後每一輪都量不到 → 單獨點名可疑')
  r = await run({ base: blank, head: blank })
  expect(r.count.missing.length === 1 && r.count.ok.length === 0 && !wholeTable(r.count, { done: true, all: true }) && /沒量到:/.test(r.text), '反應快慢:兩邊都量不到 → 沒量到,整張沒有數字的表不算量過')
  r = await run({ base: quick, head: (random, round) => (round % 4 ? null : quick(random)), }, 1)
  expect(r.count.ok.length === 0 && r.count.lost.length + r.count.few.length === 1, '反應快慢:四輪只量到一輪 → 剩下那幾對不能代表這一格')
  const gappy = (off) => (random, round) => (round % 2 === off ? null : quick(random))
  r = await run({ base: gappy(1), head: (random, round) => (round % 8 > 5 ? null : quick(random)) })
  expect(r.count.few.length === 1 && /只有 \d 對可用/.test(r.text), `反應快慢:可用的配對不到 ${PAIRS[0]} 對 → 「可用的配對太少」`)
  r = await run({ base: tenth(quick), head: tenth(quick) })
  expect(r.count.missing.length === 1 && r.count.fewSeen.length === 1 && /送了 10 下只看到 1 下/.test(r.text), '反應快慢:送了十下只看到一下 → 那一輪不算數,另外點名')
  // 量得到數字、但有的沒看到:剩下的不能代表沒看到的。表印幾下看到幾下,結尾與提醒都點名;修後少得明顯就不准寫沒變慢
  const half = (one) => { let taken = 0; return (random, round) => (taken++ % 2 ? null : one(random, round)) }
  const told = ({ count }) => [timingSummary(count), timingConcerns(count)].every((lines) => ['修後沒看到的比起點多 1 格:滑過格', '送出的輸入有的沒看到 1 格:滑過格'].every((text) => lines.some((line) => line.startsWith(text))))
  for (const [what, head, seen] of [['三輪裡有一輪整輪 3 秒內沒看到', (random, round) => (round % 3 === 1 ? null : quick(random)), '90/130'], ['每輪十下有五下 3 秒內沒看到', half(quick), '50/100']]) {
    r = await run({ base: quick, head })
    expect(r.count.ok.length === 0 && r.count.unclear.length === 1 && told(r) && new RegExp(`進頁面 看不出來 [^;]*修後沒看到的比較多,不算沒變慢\\),修後看到 ${seen} 下、起點 `).test(r.text), `反應快慢:起點每一下都看到、修後${what} → 不寫沒變慢,表、結尾、提醒都點名(實得 ${r.text.split('\n')[2]})`)
  }
  // 每一下都看到的那幾輪不少,少的是整輪壞掉的(不知道送了幾下):照輪數也要抓到
  r = await run({ base: quick, head: (random, round) => { if (round < 2) throw new Error('頁面掛了'); return quick(random) } })
  expect(r.count.ok.length === 0 && told(r), '反應快慢:修後有兩輪整輪壞掉、其餘每一下都看到 → 不寫沒變慢')
  // 先可疑、重量那批數字不慢了,但重量時有的輪沒看到
  r = await run({ base: quick, head: (random, round) => (round < 100 ? 40 : round % 4 ? quick(random) : null) })
  expect(r.cells[0].rounds[1] > 0 && r.count.ok.length === 0 && r.count.unclear.length === 1 && told(r), '反應快慢:重量那一批有三輪沒看到 → 一樣不寫沒變慢')
  // 一輪只有一下的操作偶爾漏一下:多量幾對補得回來,寫沒變慢,但照樣點名
  r = await run({ base: quick, head: (random, round) => (round ? quick(random) : null) }, 1, names, states, 1)
  expect(r.count.ok.length === 1 && r.count.lessSeen.length === 0 && r.count.someUnseen.length === 1 && r.cells[0].rounds[0] > PAIRS[0] + 1 && /沒變慢 [^;]*,修後看到 9\/10 下、起點 10\/10/.test(r.text), `反應快慢:只漏一下 → 多量幾對再判(量了 ${r.cells[0].rounds[0]} 輪),沒看到的那一下仍印出來`)
  const everySeen = await run({ base: quick, head: quick })
  expect(everySeen.count.ok.length === 1 && !/看到/.test(everySeen.text) && !timingConcerns(everySeen.count).length, '反應快慢:每一下都看到 → 不多印')
  r = await run({ base: quick, head: quick }, 1, names, ['scrolling'])
  expect(r.count.partly.length === 1 && r.count.ok.length === 0 && /\| 只量到一部分:進頁面 沒變慢.*畫出來 沒量到/.test(r.text), '反應快慢:捲動中只看得到「進頁面」→ 只量到一部分,不以「沒變慢」開頭')
  r = await run({ base: quick, head: spread }, 1)
  const firstOf = (batch) => [...new Set(r.turns.map((turn) => turn.split(':')[0]))].filter((round) => Math.floor(round / 100) === batch).map((round) => r.turns.find((turn) => turn.startsWith(`${round}:`)).split(':')[1])
  expect(new Set(firstOf(0)).size === 2 && new Set(firstOf(1)).size === 3, `反應快慢:每一輪先量誰會換(第一批 ${firstOf(0).join(' ')},重量那批 ${firstOf(1).join(' ')})`)
  expect(r.cells[0].versus.base.jitter != null && r.cells[0].rounds[1] >= PAIRS[1], '反應快慢:可疑的格重新量一批,同一輪多量一次起點當抖動')
  const three = { base: 'b', head: 'c', ref: 'a' }
  r = await run({ base: spread, head: spread, ref: quick }, 1, three)
  expect(r.count.slow.length === 0 && r.count.slowerThanRef.length === 1, '反應快慢:跟起點一樣、比更早那一版慢 → 兩件事分開寫')
  // 起點與修後一樣常沒看到:兩邊比得起來,照判;更早那版每一下都看到,就不能說沒比它慢
  r = await run({ base: half(quick), head: half(quick), ref: quick }, 1, three)
  expect(r.count.ok.length === 1 && r.count.lessSeen.length === 0 && r.count.someUnseen.length === 1 && r.count.refUnclear.length === 1 && /比它看不出來\(修後沒看到的比較多,不算沒變慢\)/.test(r.text), `反應快慢:起點與修後一樣常沒看到 → 照判、點名;比更早那版多 → 比它看不出來(實得 ${r.text.split('\n')[2]})`)
  const refLost = await run({ base: quick, head: quick, ref: blank }, 1, three), summary = timingSummary(refLost.count, { ref: 'a' }).join('\n')
  expect(refLost.count.refMissing.length === 1 && /比 a 沒量到 1 格:滑過格/.test(summary) && /比它沒量到/.test(refLost.text), '反應快慢:更早那版每一輪都量不到 → 結尾點名「比 a 沒量到」,不當成沒比它慢')
  const classes = ['slow', 'ok', 'lost', 'unclear', 'partly', 'missing', 'few', 'open']
  expect([r, refLost].every(({ count }) => classes.reduce((sum, name) => sum + count[name].length, 0) === count.cells), '反應快慢:每一格只進一類,加起來等於量的格數')
  const same = { storybook: '/x', commit: 'c'.repeat(40), dirty: [] }
  expect(timingDoubts({ base: same, head: { ...same, storybook: '/y' } })[0]?.startsWith('起點與修後是同一份建置') && timingDoubts({ base: same, head: { storybook: '/y', commit: null } })[0]?.includes('沒有 build-info.json') && timingDoubts({ base: same, head: { storybook: '/y', commit: 'd'.repeat(40), dirty: ['a.tsx'] } })[0]?.includes('1 個沒提交的改動') && !timingDoubts({ tool: 'x', count: {}, cells: [], base: same, head: { storybook: '/y', commit: 'd'.repeat(40), dirty: [] } }).length, '反應快慢:同一份建置、說不出是哪一版、有沒提交的改動 → 各自出聲;兩份乾淨的不同版不吵')
  const rows = formatTimingTable(r.cells, three, { only, states }).slice(2)
  expect(rows.length === OPERATIONS.length && rows.every((line) => line.split(' | ').length === STATES.length + 1) && OPERATIONS.filter((op) => !op.id).every((op) => rows.some((line) => line.startsWith(`| ${op.name} |`) && line.includes('還沒有量法'))), `反應快慢:清單上 ${OPERATIONS.length} 種操作每一種都印一列,沒有量法的寫「還沒有量法」`)
}
