#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#快滾時分批補列 「沒補到的地方看得到骨架底,不得全空」
 * @gate-contract
 *   保證: 用使用者那種開法(有視窗的瀏覽器、多程序)與視窗系統送的真滑鼠滾輪快滾表格,直接讀螢幕,一張全空的畫面都沒有
 *   紅: 任何一趟、任何一張畫面,表身有連續 40px 的橫帶什麼都沒畫(沒有字、也沒有骨架底)
 *   綠: 每一張畫面的每一帶都看得到列或骨架底。只看得到骨架底、沒有字不算紅(「已知限制」;最長多久只印)
 *   守的是: 使用者那種開法下不得露出什麼都沒畫的底色(骨架底漏鋪、被實底蓋掉、上畫面太晚)
 *   不守的是: 有沒有字、看得到幾列。關掉「快滾時分批補列」這支不會紅 —— 那時整片是骨架底,不是全空;那一面由
 *       data-table-fast-scroll.mjs「落後時一次換幾列」與它的對照組守。停手後的畫面對不對、水平捲動、直捲軸拖曳也不在這裡
 *
 * 為什麼另開一支(BL-905):別支捲動檢查的滾輪由檢查工具送(CDP)、瀏覽器帶 `--single-process`。2026-12-24 同一份建置四種組合各 4 趟,
 * 送法與開法各自都會改變露白的張數;使用者那一種(視窗系統 × 一般開法)只有這一支在量。別支的線照 `--single-process` 校,不跟著改。
 *
 * 量法:自己開一個虛擬螢幕(Xvfb);滾輪與讀螢幕同一支程序(scripts/lib/x11-wheel-recorder.py,XTest + XGetImage);瀏覽器只給兩核
 * (2026-12-24:兩核 25 趟有 12 趟重現得到舊版的露白,四核 10 趟只有 3 趟);每 16ms 送 6 格、共 40 次。
 * 每次 5 趟(一趟約一半機會漏掉,5 趟都漏掉約 3%)。
 *
 * 對照組(每次都跑,任一不成立 = 儀器失效 exit 2):
 *   (1) 弄壞會紅:把骨架底藏掉、同樣快滾 → 必須量到全空;
 *   (2) 該綠會綠:捲動前停著的畫面 0 帶全空;
 *   (3) 真的有捲、讀螢幕夠密:捲動距離 > 0,產品那幾趟滾動中讀到的不同畫面至少 MIN_SCROLL_SHOTS 張(藏掉骨架底時整片空白、每張都一樣,不看這條)。
 *   誰呼叫:.github/workflows/ci.yml「DataTable real wheel gate (browser)」。
 *   機器慢:慢只會露更多骨架底,不會變全空;讀螢幕太疏時由 (3) 擋下,不當成 0 張放行。
 *
 * 用法:node scripts/gates/browser/data-table-real-wheel.mjs [--static=storybook-static] [--runs=5] [--cores=0,1] [--json=<檔>]
 *   只能在 Linux 跑,要有 Xvfb、python3、libXtst;少了 → SKIPPED-ENV,必需瀏覽器的 lane(GOVERNANCE_BROWSER_REQUIRED=1)是紅。
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { INSTRUMENT_FAIL_MARKER, openStory } from '../../lib/launch-browser.mjs'
import { launchProvisionedChromium } from '../../lib/playwright-runtime.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const arg = (name, dflt) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? dflt
const STATIC = resolve(arg('static', 'storybook-static'))
const RUNS = Number(arg('runs', '5'))
const CORES = arg('cores', '0,1')
const STORY = 'design-system-components-datatable-展示--roadmap-all-in-one'
const RECORDER = fileURLToPath(new URL('../../lib/x11-wheel-recorder.py', import.meta.url))
const TICKS = 40, NOTCHES = 6, TICK_MS = 16, TAIL_MS = 700
const MIN_SCROLL_SHOTS = 15
const HIDE_SKELETON = '[data-row-shell-band],[data-row-shell]{display:none !important}'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const instrumentFail = (why) => { console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${why}`); process.exitCode = 2 }

/** 一趟的判讀(純函式):滾動中(第一次滾輪到停手後的尾巴)全空的張數、最長沒有字幾毫秒 */
export function judgeRun({ sent, t, bare, ink, end }) {
  const from = sent[0], to = sent.at(-1)
  let run = 0, noText = 0, frames = 0
  t.forEach((at, i) => {
    if (at < from) return
    if (at <= to) frames++
    const until = t[i + 1] ?? end
    run = ink[i] < 40 ? run + until - at : 0
    noText = Math.max(noText, run)
  })
  return { frames, bareFrames: bare.filter((b, i) => b > 0 && t[i] >= from).length, worstBands: Math.max(0, ...bare.filter((_, i) => t[i] >= from)), stillBare: bare[0], noTextMs: Math.round(noText) }
}

/** 開一個沒人用的虛擬螢幕;-displayfd 由 Xvfb 自己挑號碼並在就緒時寫回來 */
async function startScreen() {
  const child = spawn('Xvfb', ['-displayfd', '3', '-screen', '0', '1400x900x24', '-nolisten', 'tcp'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe'] })
  const number = await new Promise((ok, no) => { child.once('error', no); child.once('exit', (c) => no(new Error(`Xvfb 結束(${c})`))); child.stdio[3].once('data', (d) => ok(String(d).trim())) })
  return { display: `:${number}`, stop: () => child.kill() }
}

async function startRecorder(display) {
  const child = spawn('python3', ['-I', RECORDER], { env: { ...process.env, DISPLAY: display }, stdio: ['pipe', 'pipe', 'inherit'] })
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const read = async () => { const { value, done } = await lines.next(); if (done) throw new Error('讀螢幕的程序提早結束'); return value }
  await read()
  return { say: (line) => { child.stdin.write(`${line}\n`); return read() }, stop: () => child.kill() }
}

/** 這支開出來的瀏覽器的所有程序(只動自己的子孫,同一台別的瀏覽器不碰) */
function browserPids() {
  const table = spawnSync('ps', ['-eo', 'pid=,ppid=,args='], { encoding: 'utf8' }).stdout.split('\n').map((l) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l)).filter(Boolean)
  const mine = new Set([process.pid])
  for (let grew = true; grew;) { grew = false; for (const [, pid, ppid] of table) if (mine.has(+ppid) && !mine.has(+pid)) { mine.add(+pid); grew = true } }
  return table.filter(([, pid, , cmd]) => mine.has(+pid) && +pid !== process.pid && /chrom/i.test(cmd)).map(([, pid]) => +pid)
}

async function main() {
  const missing = process.platform !== 'linux' ? ['Linux'] : ['Xvfb', 'python3', 'taskset'].filter((c) => spawnSync('which', [c]).status !== 0)
  if (!missing.length && spawnSync('python3', ['-I', '-c', "import ctypes;ctypes.CDLL('libXtst.so.6')"]).status !== 0) missing.push('libXtst')
  if (missing.length) {
    const required = process.env.GOVERNANCE_BROWSER_REQUIRED === '1'
    console.log(`${required ? '✗ BROWSER-REQUIRED' : 'SKIPPED-ENV'}:這台沒有 ${missing.join('、')},真滾輪沒量到`)
    process.exitCode = required ? 1 : 0
    return
  }
  const screen = await startScreen()
  const recorder = await startRecorder(screen.display)
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const url = `${server.origin}/iframe.html?viewMode=story&id=${encodeURIComponent(STORY)}`
  const browser = await launchProvisionedChromium(chromium, { headless: false, env: { ...process.env, DISPLAY: screen.display }, args: ['--no-sandbox', '--ozone-platform=x11', '--window-position=0,0', '--window-size=1400,900'] })
  try {
    const page = await (await browser.newContext({ viewport: null })).newPage()
    await openStory(page, url, { waitFor: '[data-datatable-hscroll] [data-row-index]', settleFrames: 20, notFound: server.notFound })
    for (const pid of browserPids()) spawnSync('taskset', ['-acp', CORES, String(pid)], { stdio: 'ignore' })
    const box = await page.evaluate(() => {
      const r = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect()
      return { x: Math.round(screenX + (outerWidth - innerWidth) / 2 + r.x), y: Math.round(screenY + outerHeight - innerHeight + r.y), w: Math.round(r.width), h: Math.round(r.height) }
    })
    await recorder.say(`m ${box.x + (box.w >> 1)} ${box.y + (box.h >> 1)}`)
    const once = async () => {
      await page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 0 })
      await sleep(1000) // 固定等待:回到頂端後補滿,上一趟的捲動也算停了
      const raw = JSON.parse(await recorder.say(`r ${TICKS} ${NOTCHES} ${TICK_MS} ${TAIL_MS} ${box.x + 8} ${box.y + 50} ${box.w - 30} ${box.h - 70}`))
      return { ...judgeRun(raw), moved: await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop) }
    }
    const say = (name, r) => console.log(`   ${name}:捲 ${Math.round(r.moved)}px、滾動中 ${r.frames} 張不同畫面,全空 ${r.bareFrames} 張(最多 ${r.worstBands} 帶),最長沒有字 ${r.noTextMs}ms`)
    const runs = []
    for (let i = 1; i <= RUNS; i++) { runs.push(await once()); say(`第 ${i} 趟`, runs.at(-1)) }
    await page.addStyleTag({ content: HIDE_SKELETON })
    const broken = await once()
    say('對照組(骨架底藏掉)', broken)
    if (arg('json')) { mkdirSync(dirname(resolve(arg('json'))), { recursive: true }); writeFileSync(arg('json'), JSON.stringify({ broken, runs }, null, 1)) }
    const all = [broken, ...runs]
    if (all.some((r) => r.moved <= 0)) return instrumentFail('滾輪沒有捲動表格')
    if (runs.some((r) => r.frames < MIN_SCROLL_SHOTS)) return instrumentFail(`滾動中讀到的畫面不到 ${MIN_SCROLL_SHOTS} 張`)
    if (all.some((r) => r.stillBare > 0)) return instrumentFail('停著的畫面被判成有全空的帶')
    if (broken.bareFrames === 0) return instrumentFail('把骨架底藏掉卻量不到全空')
    const bad = runs.filter((r) => r.bareFrames > 0)
    console.log(bad.length ? `✗ 真滾輪快滾:${bad.length} / ${RUNS} 趟看得到全空的畫面` : `✓ 真滾輪快滾:${RUNS} 趟都是 0 張全空`)
    if (bad.length) process.exitCode = 1
  } finally { await browser.close(); recorder.stop(); await server.stop?.(); screen.stop() }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
