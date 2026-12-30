#!/usr/bin/env node
// scripts/tests/test-close-browsers-at-exit.mjs — 瀏覽器閘收尾不等關不掉的瀏覽器(0.1.0-beta.167;CI「Verify static」)
// @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「任何量測／閘在拿它的**綠燈**當證據前,必須先證明它**在該紅的時候會紅**」
//
// Playwright 的 browser.close() 跟 30 秒賽跑才強制關(playwright-core lib/server/browserType.js closeOrKill),那個計時器沒有 unref:
// --single-process 的 Chromium 不理 Browser.close 時,每個瀏覽器讓行程多撐 30 秒。escape-and-focus 每格依序關 4 個,
// 印完最後一行到行程結束固定多等 60 / 90 秒。lib/launch-browser.mjs closeBrowsersAtExit:同時關、最多等 capMs,等不到就結束行程
//(Playwright 的 exit handler 會 SIGKILL 它起的瀏覽器並清暫存)。同檔的 closeBrowserBetweenRounds 給依序開很多次的檢查:每一輪最多等 capMs 就跑下一輪。本機沙箱起不了 Chromium,所以用「close() 撐著一個沒 unref 的計時器」
// 的假瀏覽器 —— 與 closeOrKill 讓行程撐著的方式相同 —— 在子行程裡量,時間從子行程自己量(開始關 → exit 事件),不受機器負載影響。
// @gate-contract
//   保證: closeBrowsersAtExit 在瀏覽器關不掉時於 capMs 附近結束行程,判定行與全部輸出都送達、exitCode 原樣;全部關得掉時不強制結束;
//         呼叫它的閘最外層 catch 不往外丟例外(否則 process.exit 吞掉例外 = exit 0 假綠);
//         closeBrowserBetweenRounds 每一輪最多等 capMs、不結束行程,還沒關掉的就強制結束它、行程不被撐住;關得掉時馬上往下、不留計時器;close() 的錯照樣往外丟
//         丟錯結束時印過的輸出也全部送達;
//         launchBrowser 開的瀏覽器,直接 await browser.close() 也最多等 capMs,而且等它真的結束才回來;自己開的接上 capBrowserClose 也一樣,scripts/ 裡沒有漏接的
//   紅: 拿掉 launchBrowser 的 capClose、不強制結束、不等它結束、吞掉 close() 的錯、計時器沒清掉 → 「直接 await browser.close()」那幾條;
//       拿掉 launch-browser.mjs 的 setBlocking → 丟錯結束時少行;改回依序 await close() → 收尾 ≈ 個數 × 卡住時間(對照組);結束前沒等 stdout 寫完 → 結束前一刻寫出的 20MB 少行、判定行不見;exit(0) 寫死 → exitCode 1 變 0;
//       閘的最外層 catch 又寫回 `throw error` → 靜態掃描指名該檔
//   綠: 現行實作在時限內結束、3000 行 + 判定行全到、exitCode 1 / 未設各自原樣;對照組(依序 close)≥ 3 × 卡住時間;
//       對照組(catch 往外丟 + 收尾結束行程)exit 0 —— 證明量具看得到「吞例外」
//       純子行程、不連網、不寫 repo(fixture 寫在暫存資料夾),重複跑結果相同
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const LIB = pathToFileURL(join(ROOT, 'scripts/lib/launch-browser.mjs')).href
const HANG_MS = 1500
const CAP_MS = 300
const LINES = 3000
const BURST = 20_000
const ROUNDS_FAST_CAP_MS = 20_000
const ROUNDS_KILL_HANG_MS = 6_000

const FIXTURE = `
import { spawn } from 'node:child_process'
const HANG = ${ROUNDS_KILL_HANG_MS}
import { capBrowserClose, closeBrowserBetweenRounds, closeBrowsersAtExit, launchBrowser } from ${JSON.stringify(LIB)}
const [mode, code] = process.argv.slice(2)
// 假瀏覽器:close() 撐著一個沒 unref 的計時器(同 Playwright closeOrKill 的 30 秒賽跑)
const fake = (ms) => ({ close: () => new Promise((done) => setTimeout(done, ms)) })
// 有真的行程的假瀏覽器,經 launchBrowser 開:行程結束 close() 才回來,不然撐到卡住時間(同 closeOrKill)。
// pid:'答' = 問編號會答;'不答' = 已經不回應,問了永遠不回;'沒開' = 不是 launchBrowser 開的(= 改前)
const withProcess = async (pid, injected = {}) => {
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
  const b = { child, asked: false, newContext() {}, newPage() {},
    newBrowserCDPSession: async () => ({ send: () => (pid === '答' || pid === '自己開' ? Promise.resolve({ processInfo: [{ type: 'renderer', id: -1 }, { type: 'browser', id: child.pid }] }) : new Promise(() => {})) }),
    close: () => { b.asked = true; return new Promise((done) => { const timer = setTimeout(() => child.kill('SIGKILL'), HANG); child.once('exit', () => { clearTimeout(timer); done() }) }) } }
  if (pid === '自己開') return capBrowserClose(b, injected.closeCapMs)
  return pid === '沒開' ? b : launchBrowser({ executablePath: 'fake' }, { browserType: { launch: async () => b }, ...injected })
}
const hanging = [fake(${HANG_MS}), fake(${HANG_MS}), fake(${HANG_MS})]
let t0
process.on('exit', (c) => process.stderr.write('ELAPSED ' + (Date.now() - t0) + ' CODE ' + c + '\\n'))
for (let i = 0; i < ${LINES}; i += 1) console.log('line ' + i + ' ' + 'x'.repeat(60))
console.log('VERDICT')
if (code !== 'unset') process.exitCode = Number(code)
t0 = Date.now()
if (mode === 'helper-hang') await closeBrowsersAtExit(hanging, { capMs: ${CAP_MS} })
else if (mode === 'sequential-hang') { for (const b of hanging) await b.close().catch(() => {}) }
else if (mode === 'helper-burst') {
  // 結束前一刻才大量寫出(20MB、時限 1ms):事件迴圈來不及在等待時把管線寫完,只有收尾自己等 stdout 寫完才送得到
  for (let i = 0; i < ${BURST}; i += 1) process.stdout.write('burst ' + i + ' ' + 'z'.repeat(1000) + '\\n')
  console.log('BURST-VERDICT')
  await closeBrowsersAtExit(hanging, { capMs: 1 })
} else if (mode === 'helper-fast') console.log('RESULT ' + await closeBrowsersAtExit([fake(20), fake(20)], { capMs: ${CAP_MS} }))
else if (mode === 'catch-print') {
  try { throw new Error('boom-unexpected') } catch (error) { console.error(error); process.exitCode = 1 } finally { await closeBrowsersAtExit(hanging, { capMs: ${CAP_MS} }) }
} else if (mode === 'catch-rethrow') {
  try { throw new Error('boom-unexpected') } catch (error) { throw error } finally { await closeBrowsersAtExit(hanging, { capMs: ${CAP_MS} }) }
} else if (mode === 'rounds-hang') {
  const seen = []
  for (const b of hanging) seen.push(await closeBrowserBetweenRounds(b, { capMs: ${CAP_MS} }))
  console.log('ROUNDS ' + seen.join(','))
  process.exit(process.exitCode)
} else if (mode === 'rounds-fast') {
  // 時限給得比判定的等待長很多:計時器沒清掉的話,行程會被它撐著
  const seen = []
  for (const b of [fake(20), null, fake(20)]) seen.push(await closeBrowserBetweenRounds(b, { capMs: ${ROUNDS_FAST_CAP_MS} }))
  console.log('ROUNDS ' + seen.join(','))
} else if (mode.startsWith('rounds-kill-')) {
  // 最後一輪:三個一起關都關不掉,之後什麼都不做,等行程自然結束
  const three = await Promise.all([0, 1, 2].map(() => withProcess(mode.slice('rounds-kill-'.length))))
  t0 = Date.now()
  console.log('ROUNDS ' + (await Promise.all(three.map((b) => closeBrowserBetweenRounds(b, { capMs: ${CAP_MS} })))).join(','))
  console.log('ASKED ' + three.map((b) => b.asked).join(','))
  process.on('exit', () => console.log('SIGNALS ' + three.map((b) => b.child.signalCode).join(',')))
} else if (mode.startsWith('bare-')) {
  // 檢查自己直接 await browser.close(),一輪接一輪
  const pid = mode.slice('bare-'.length)
  const gone = []
  for (let i = 0; i < 2; i += 1) {
    const b = await withProcess(pid, { closeCapMs: ${CAP_MS} })
    if (i === 0) t0 = Date.now()
    await b.close()
    gone.push(b.child.signalCode)
  }
  console.log('GONE ' + gone.join(','))
} else if (mode === 'bare_fast') {
  const b = await launchBrowser({ executablePath: 'fake' }, { browserType: { launch: async () => ({ ...fake(20), newContext() {}, newPage() {} }) }, closeCapMs: ${ROUNDS_FAST_CAP_MS} })
  t0 = Date.now()
  await b.close()
} else if (mode === 'bare_reject') {
  const b = await launchBrowser({ executablePath: 'fake' }, { browserType: { launch: async () => ({ close: () => Promise.reject(new Error('boom-close')), newContext() {}, newPage() {} }) }, closeCapMs: ${CAP_MS} })
  await b.close().then(() => console.log('SWALLOWED'), (e) => console.log('REJECTED ' + e.message))
} else if (mode === 'rounds-reject') {
  await closeBrowserBetweenRounds({ close: () => Promise.reject(new Error('boom-close')) }, { capMs: ${CAP_MS} }).then(() => console.log('SWALLOWED'), (e) => console.log('REJECTED ' + e.message))
} else throw new Error('unknown mode ' + mode)
`

const dir = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'close-browsers-at-exit-'))
const fixture = join(dir, 'fixture.mjs')
writeFileSync(fixture, FIXTURE)
// 大量印完馬上丟錯(瀏覽器閘沒有裁決時就是這樣結束)。第一個參數 = 有沒有 import launch-browser.mjs,第二個 = 印到哪裡
writeFileSync(join(dir, 'throws.mjs'), `const [lib, to] = process.argv.slice(2)
if (lib === 'kept') await import(${JSON.stringify(LIB)})
for (let i = 0; i < ${BURST}; i += 1) console[to]('line ' + i + ' ' + 'x'.repeat(60))
throw new Error('boom')
`)
/** 讀得慢的那一端(CI 的日誌也是):印的人先跑半秒才開始收。回收到幾行 */
const linesBeforeThrow = (lib, to) => new Promise((done, failed) => {
  const child = spawn(process.execPath, ['--', 'throws.mjs', lib, to], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] })
  const [read, other] = to === 'log' ? [child.stdout, child.stderr] : [child.stderr, child.stdout]
  let text = ''
  read.setEncoding('utf8').on('data', (chunk) => { text += chunk }).pause()
  other.resume()
  setTimeout(() => read.resume(), 500)
  const stuck = setTimeout(() => child.kill('SIGKILL'), 60_000)
  child.once('error', failed).once('close', () => { clearTimeout(stuck); done(text.split('\n').filter((l) => l.startsWith('line ')).length) })
})
const run = (mode, code = 'unset') => {
  const r = spawnSync(process.execPath, ['--', 'fixture.mjs', mode, code], { cwd: dir, encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024 })
  const elapsed = Number(/ELAPSED (\d+)/.exec(r.stderr)?.[1])
  const lines = r.stdout.split('\n')
  return { status: r.status, signal: r.signal, elapsed, stdout: r.stdout, stderr: r.stderr, lines: lines.filter((l) => l.startsWith('line ')).length, verdict: lines.includes('VERDICT') }
}

let failures = 0
const check = (label, fn) => {
  try { fn(); console.log(`✓ ${label}`) } catch (error) { failures += 1; console.error(`✗ ${label}\n  ${error.message}`) }
}

try {
  const helper = run('helper-hang', '1')
  check(`現行:3 個關不掉的瀏覽器,收尾在時限內結束(實得 ${helper.elapsed}ms,卡住時間 ${HANG_MS}ms)`, () => {
    assert.ok(Number.isFinite(helper.elapsed), `量具拿得到資料:子行程要印 ELAPSED(stderr:${helper.stderr.slice(0, 300)})`)
    assert.ok(helper.elapsed < HANG_MS, `收尾 ${helper.elapsed}ms ≥ 一個瀏覽器的卡住時間 ${HANG_MS}ms —— 還在等關不掉的瀏覽器`)
    assert.match(helper.stdout, /收尾:3 個瀏覽器/, '等不到時要印一行說明(CI 日誌看得到這一步發生過)')
  })
  check('現行:結束前輸出全部送達、exitCode 1 原樣', () => {
    assert.equal(helper.lines, LINES, `stdout 只收到 ${helper.lines} / ${LINES} 行 —— 結束前沒等輸出寫完`)
    assert.ok(helper.verdict, '判定行沒送達')
    assert.equal(helper.status, 1, `exit ${helper.status},應為 1`)
  })
  const helperZero = run('helper-hang', 'unset')
  const burst = run('helper-burst', 'unset')
  check(`現行:結束前一刻寫出的 ${BURST} 行(約 20MB)與判定行全部送達(收尾先等 stdout 寫完)`, () => {
    const got = burst.stdout.split('\n').filter((l) => l.startsWith('burst ')).length
    assert.equal(got, BURST, `stdout 只收到 ${got} / ${BURST} 行 —— 結束前沒等輸出寫完(本機實測拿掉那一步只剩幾十到幾百行)`)
    assert.ok(burst.stdout.includes('\nBURST-VERDICT\n'), '判定行沒送達')
  })
  check('現行:exitCode 沒設 → exit 0(不把綠的判紅、也不寫死)', () => assert.equal(helperZero.status, 0, `exit ${helperZero.status}`))

  const sequential = run('sequential-hang', '1')
  check(`對照組(改前的依序 close):收尾 ≥ 3 × 卡住時間(實得 ${sequential.elapsed}ms)—— 量具看得到「每個瀏覽器各等一次」`, () => {
    assert.ok(sequential.elapsed >= 3 * HANG_MS * 0.9, `依序 close 只花 ${sequential.elapsed}ms,假瀏覽器沒有撐住行程 —— 量具失效`)
    assert.equal(sequential.status, 1)
  })

  for (const [to, name] of [['log', '標準輸出'], ['error', '標準錯誤']]) {
    const kept = await linesBeforeThrow('kept', to), lost = await linesBeforeThrow('none', to)
    check(`丟錯結束:印到${name}的 ${BURST} 行全部送達(實得 ${kept})`, () => assert.equal(kept, BURST))
    check(`對照組(沒有 import launch-browser.mjs):丟錯結束,${name}會少行(實得 ${lost} / ${BURST})—— 量具看得到`, () => assert.ok(lost < BURST))
  }

  const fast = run('helper-fast', 'unset')
  check('現行:全部在時限內關掉 → 回傳 closed、不印收尾說明、照常自然結束', () => {
    assert.match(fast.stdout, /RESULT closed/)
    assert.doesNotMatch(fast.stdout, /收尾:/)
    assert.equal(fast.status, 0)
  })

  const printed = run('catch-print', 'unset')
  check('閘的寫法(catch 印出例外、設 exitCode = 1):收尾結束行程後仍是 exit 1、例外有印出來', () => {
    assert.equal(printed.status, 1, `exit ${printed.status}`)
    assert.match(printed.stderr, /boom-unexpected/)
  })
  const rethrown = run('catch-rethrow', 'unset')
  check('對照組(catch 往外丟 + 收尾結束行程):例外被吞、exit 0 —— 所以呼叫端不得往外丟', () => {
    assert.equal(rethrown.status, 0, `exit ${rethrown.status}:若這裡不是 0,代表 exit 沒有吞例外,閘的 catch 規矩可放寬 —— 先查清楚再改`)
  })

  const rounds = run('rounds-hang', '1')
  check(`每一輪的收尾:3 輪都關不掉,每輪只等時限就往下、跑得到最後(實得 ${rounds.elapsed}ms,卡住時間 ${HANG_MS}ms)`, () => {
    assert.match(rounds.stdout, /ROUNDS cap,cap,cap/, `沒有跑完三輪(stderr:${rounds.stderr.slice(0, 300)})`)
    assert.ok(rounds.elapsed < 3 * HANG_MS * 0.9, `三輪花了 ${rounds.elapsed}ms —— 還在等關不掉的瀏覽器`)
    assert.equal((rounds.stdout.match(/收尾:這一輪的瀏覽器/g) ?? []).length, 3, '每一輪等不到都要印一行(CI 日誌看得到)')
    assert.equal(rounds.status, 1, `exit ${rounds.status},應為 1`)
  })
  const roundsFast = run('rounds-fast', 'unset')
  check(`每一輪的收尾:關得掉就馬上往下、不留計時器(實得 ${roundsFast.elapsed}ms,時限 ${ROUNDS_FAST_CAP_MS}ms)`, () => {
    assert.match(roundsFast.stdout, /ROUNDS closed,closed,closed/)
    assert.doesNotMatch(roundsFast.stdout, /收尾:/)
    assert.ok(roundsFast.elapsed < ROUNDS_FAST_CAP_MS / 2, `行程撐了 ${roundsFast.elapsed}ms —— 時限的計時器沒有清掉`)
    assert.equal(roundsFast.status, 0)
  })
  const roundsKill = run('rounds-kill-答', '1')
  check(`每一輪的收尾:時限到了強制結束關不掉的瀏覽器,最後一輪的行程不被撐住(實得 ${roundsKill.elapsed}ms,卡住時間 ${ROUNDS_KILL_HANG_MS}ms)`, () => {
    assert.match(roundsKill.stdout, /ROUNDS cap,cap,cap/, `三個都要等到時限(stderr:${roundsKill.stderr.slice(0, 300)})`)
    assert.match(roundsKill.stdout, /SIGNALS SIGKILL,SIGKILL,SIGKILL/)
    assert.ok(roundsKill.elapsed < ROUNDS_KILL_HANG_MS / 2, `行程撐了 ${roundsKill.elapsed}ms —— 還在等關不掉的瀏覽器`)
    assert.equal(roundsKill.status, 1, `exit ${roundsKill.status},應為 1`)
  })
  const roundsMute = run('rounds-kill-不答', '1')
  check(`每一輪的收尾:收尾前就不回應的瀏覽器(問編號永遠不回),關閉照樣送出、照舊由 Playwright 強制關(實得 ${roundsMute.elapsed}ms)`, () => {
    assert.match(roundsMute.stdout, /ROUNDS cap,cap,cap/, `三個都要等到時限(stderr:${roundsMute.stderr.slice(0, 300)})`)
    assert.match(roundsMute.stdout, /ASKED true,true,true/, 'close() 沒有被叫到 —— 在等編號,整支永遠不結束')
    assert.equal(roundsMute.status, 1, `exit ${roundsMute.status}${roundsMute.signal ? `(${roundsMute.signal})` : ''},應為 1`)
  })
  const roundsNoPid = run('rounds-kill-沒開', '1')
  check(`對照組(沒有行程編號 = 改前):最後一輪的行程被撐到卡住時間(實得 ${roundsNoPid.elapsed}ms)`, () => {
    assert.match(roundsNoPid.stdout, /ROUNDS cap,cap,cap/)
    assert.ok(roundsNoPid.elapsed >= ROUNDS_KILL_HANG_MS * 0.9, `只花 ${roundsNoPid.elapsed}ms,假瀏覽器沒有撐住行程 —— 量具失效`)
  })
  const roundsReject = run('rounds-reject', 'unset')
  check('每一輪的收尾:close() 丟的錯照樣往外丟,不吞', () => assert.match(roundsReject.stdout, /REJECTED boom-close/))

  const bare = run('bare-答', '1')
  check(`直接 await browser.close():兩輪都關不掉,各等到時限就強制結束,而且它真的結束了才往下(實得 ${bare.elapsed}ms,卡住時間 ${ROUNDS_KILL_HANG_MS}ms)`, () => {
    assert.match(bare.stdout, /GONE SIGKILL,SIGKILL/, `close() 回來時瀏覽器還在(stderr:${bare.stderr.slice(0, 300)})`)
    assert.ok(bare.elapsed < ROUNDS_KILL_HANG_MS / 2, `兩輪花了 ${bare.elapsed}ms —— 還在等關不掉的瀏覽器`)
    assert.equal(bare.status, 1, `exit ${bare.status},應為 1`)
  })
  const own = run('bare-自己開', 'unset')
  check(`不經 launchBrowser、自己開的接上 capBrowserClose:一樣各等到時限就強制結束(實得 ${own.elapsed}ms)`, () => {
    assert.match(own.stdout, /GONE SIGKILL,SIGKILL/, own.stderr.slice(0, 300))
    assert.ok(own.elapsed < ROUNDS_KILL_HANG_MS / 2, `兩輪花了 ${own.elapsed}ms —— 還在等關不掉的瀏覽器`)
  })
  const bareMute = run('bare-不答', 'unset')
  check(`對照組(問不到行程編號):兩輪各等滿卡住時間,照舊由 Playwright 強制關(實得 ${bareMute.elapsed}ms)`, () => {
    assert.match(bareMute.stdout, /GONE SIGKILL,SIGKILL/)
    assert.ok(bareMute.elapsed >= 2 * ROUNDS_KILL_HANG_MS * 0.9, `只花 ${bareMute.elapsed}ms,假瀏覽器沒有撐住行程 —— 量具失效`)
  })
  const bareFast = run('bare_fast', 'unset')
  check(`直接 await browser.close():關得掉就馬上往下、不留計時器(實得 ${bareFast.elapsed}ms,時限 ${ROUNDS_FAST_CAP_MS}ms)`, () => {
    assert.equal(bareFast.status, 0, bareFast.stderr.slice(0, 300))
    assert.ok(bareFast.elapsed < ROUNDS_FAST_CAP_MS / 2, `行程撐了 ${bareFast.elapsed}ms —— 時限的計時器沒有清掉`)
  })
  const bareReject = run('bare_reject', 'unset')
  check('直接 await browser.close():丟的錯照樣往外丟,不吞', () => assert.match(bareReject.stdout, /REJECTED boom-close/))

  // BL-1068 / BL-1259:一支裡依序開好幾輪瀏覽器的檢查與工具,同一支裡不得有直接等 close() 的地方(那一處照樣每次等 30 秒)。
  // 量時間的那幾支(快速捲動、捲動成本、感知、滑過延遲、多掛列數、釘選錯位)不列:上一輪沒關掉的瀏覽器會跟下一輪搶處理器,量出來的時間會變
  const ROUNDS_USERS = [
    'scripts/gates/browser/searchable-field-keys-invariant.mjs',
    'scripts/gates/browser/radius-usage-invariant.mjs',
    'scripts/tools/open-close-motion-invariant.mjs',
    'scripts/gates/browser/tag-overflow-room-invariant.mjs',
    'scripts/gates/browser/searchable-menu-focus-invariant.mjs',
    'scripts/gates/browser/agent-url-registry-demo-invariant.mjs',
    'scripts/gates/browser/header-first-gap-invariant.mjs',
    'scripts/gates/browser/dropdown-menu-keyboard-invariant.mjs',
    'scripts/gates/browser/action-bar-toolbar-invariant.mjs',
    'scripts/gates/browser/color-scheme-invariant.mjs',
    'scripts/gates/browser/data-table-filter-group-spacing-invariant.mjs',
    'scripts/gates/browser/data-table-scrollbar-color.mjs',
    'scripts/gates/browser/dialog-coexist-scroll-lock-invariant.mjs',
    'scripts/gates/browser/doc-heading-inventory-invariant.mjs',
    'scripts/gates/browser/drag-runtime-contract.mjs',
    'scripts/gates/browser/global-body-font-invariant.mjs',
    'scripts/gates/browser/overlay-story-contract-invariant.mjs',
    'scripts/gates/browser/section-gap-invariant.mjs',
    'scripts/gates/browser/select-all-footer-invariant.mjs',
    'scripts/gates/browser/select-tab-leave-invariant.mjs',
    'scripts/gates/browser/sidebar-label-matches-header-invariant.mjs',
    'scripts/gates/browser/steps-connector-geometry-invariant.mjs',
    'scripts/gates/browser/steps-content-follows-current-invariant.mjs',
    'scripts/gates/browser/story-demo-focus-invariant.mjs',
    'scripts/gates/browser/storybook-docs-race-invariant.mjs',
    'scripts/lib/browser-lanes.mjs',
    'scripts/tests/lib/test-visual-audit-interaction.mjs',
    'scripts/tests/test-devmode-geometry-invariant.mjs',
    'scripts/tests/test-devmode-visual.mjs',
    'scripts/tools/data-table-baseline-invariant.mjs',
    'scripts/tools/ds-harness-theme-vars-invariant.mjs',
    'scripts/tools/shoot-review-pictures.mjs',
    'scripts/tools/state-compare.mjs',
  ]
  const BARE_CLOSE = /(?<![\w.])(?:\w*[bB]rowser|b|br)\??\.close\(\)/
  check(`${ROUNDS_USERS.length} 支檢查與工具的瀏覽器都用每一輪的收尾關,沒有直接等 close()`, () => {
    assert.match('  await browser.close().catch(() => null)', BARE_CLOSE, '量具認得出直接等 close() 的寫法')
    for (const file of ROUNDS_USERS) {
      const src = readFileSync(join(ROOT, file), 'utf8')
      assert.match(src, /closeBrowserBetweenRounds\(/, `${file} 沒有用 closeBrowserBetweenRounds`)
      const code = src.split('\n').filter((line) => !/^\s*(?:\*|\/\/)/.test(line)).join('\n')
      assert.doesNotMatch(code, BARE_CLOSE, `${file} 還有直接等 close() 的地方`)
    }
  })

  // 呼叫 closeBrowsersAtExit 的每支閘:最外層(行首)catch 到 finally 之間不得有 `throw error`
  const callers = []
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, entry.name)
      if (entry.isDirectory()) { if (entry.name !== 'node_modules') walk(p) } else if (entry.name.endsWith('.mjs')) callers.push(p)
    }
  }
  walk(join(ROOT, 'scripts'))
  check('scripts/ 裡自己開瀏覽器的程式都接上關閉上限(capBrowserClose),不然每關一次空等 30 秒', () => {
    const own = callers.filter((p) => !/scripts\/(tests\/|lib\/(launch-browser|playwright-runtime)\.mjs)/u.test(p.replaceAll('\\', '/')))
      .flatMap((p) => readFileSync(p, 'utf8').split('\n').map((line, i) => ({ at: `${relative(ROOT, p)}:${i + 1}`, line })))
      .filter(({ line }) => !/^\s*(\/\/|\*)/u.test(line) && /\b(chromium|browserType)\.launch\(|\blaunchProvisionedChromium\(/u.test(line))
    assert.ok(own.length >= 4, `量具拿得到資料:至少要找到 audit-consumer-a11y 兩處、dogfood-prepublish-verify 兩處(實得 ${own.length})`)
    assert.deepEqual(own.filter(({ line }) => !line.includes('capBrowserClose(')).map(({ at }) => at), [])
  })
  const users = callers.filter((p) => !p.endsWith('launch-browser.mjs') && !p.endsWith('test-close-browsers-at-exit.mjs') && /closeBrowsersAtExit\(/.test(readFileSync(p, 'utf8')))
  check(`呼叫 closeBrowsersAtExit 的 ${users.length} 支閘:最外層 catch 不往外丟例外`, () => {
    assert.ok(users.length >= 3, `量具拿得到資料:至少要找到 escape-and-focus / form-validation / overlay-nested-dismiss 三支(實得 ${users.length})`)
    const bad = users.filter((p) => {
      const src = readFileSync(p, 'utf8')
      const start = src.lastIndexOf('\n} catch (')
      const end = src.indexOf('\n} finally {', start)
      return start < 0 || end < 0 || /\bthrow\b/.test(src.slice(start, end))
    }).map((p) => relative(ROOT, p))
    assert.deepEqual(bad, [], `這些檔的最外層 catch 往外丟(或找不到 catch / finally):${bad.join(', ')}`)
  })
} finally {
  rmSync(dir, { recursive: true, force: true })
}

if (failures) {
  console.error(`\n✗ close-browsers-at-exit:${failures} 項不符`)
  process.exit(1)
}
console.log('\n✓ close-browsers-at-exit:收尾不等關不掉的瀏覽器、輸出與 exitCode 原樣、閘不吞例外(含兩個對照組)')
