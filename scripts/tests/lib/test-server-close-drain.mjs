#!/usr/bin/env node
// scripts/tests/lib/test-server-close-drain.mjs — 測試用靜態伺服器收尾不等連線排空(BL-519;CI「Verify static」)
//
// http.Server#close() 只停收新連線、會等既有連線全斷。Node 19 起它會順手關「閒置」的 keep-alive 連線,但「還沒送完請求」的連線
// 不算閒置:瀏覽器預先開好、還沒送任何位元組的連線(preconnect),或請求送到一半的連線 —— 這兩種會讓 close() 永遠不回來,
// 整個 job 卡到時限被取消、零輸出(同族:select-all-footer 2026-09-18、出口閘 0.1.0-beta.164 PR #197)。
// 本機實測(Node 24.14):閒置 keep-alive → close() 自己會回來;preconnect / 送到一半 → 逾時。所以量具用後兩種。
// scripts/lib/sandboxed-verify-browser.mjs 的 serveStaticDir().close() 照 scripts/lib/a11y-static-server.mjs 的 stop()
// 先 closeAllConnections() 再 close()。
// @gate-contract
//   保證: serveStaticDir 起的伺服器在還有「沒送完請求」的連線(preconnect / 送到一半)時,close() 在時限(1.5 秒)內回來
//   紅: close() 改回只呼叫 server.close()(不先切斷連線)→ 逾時、本測試紅並指名
//   綠: 現行實作兩種連線都在時限內回來;對照組(只呼叫 server.close() 的同款伺服器、同樣的連線)逾時 —— 證明量具量得到「連線開著時收尾會等」
//       純本機 127.0.0.1 子連線、不寫 repo,重複跑結果相同
import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serveStaticDir } from '../../lib/sandboxed-verify-browser.mjs'

const LIMIT_MS = 1500
const within = (promise, ms) => Promise.race([promise.then(() => 'closed'), new Promise((done) => setTimeout(() => done('timeout'), ms).unref())])
const freePort = () => new Promise((done, fail) => {
  const probe = http.createServer()
  probe.once('error', fail)
  probe.listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => done(port)) })
})
const sockets = []
/** 開一條「沒送完請求」的連線並留著:preconnect = 連上不送任何位元組;partial = 請求標頭送到一半 */
const hold = async (port, shape) => {
  const socket = net.connect(port, '127.0.0.1'); sockets.push(socket); socket.on('error', () => {})
  await new Promise((done, fail) => { socket.once('connect', done); socket.once('error', fail) })
  if (shape === 'partial') socket.write('GET /index.html HTTP/1.1\r\nHost: 127.0.0.1\r\n')
  await new Promise((done) => setTimeout(done, 100))
}
const SHAPES = ['preconnect', 'partial']

const root = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'server-close-drain-'))
let failures = 0
const check = async (label, fn) => {
  try { await fn(); console.log(`✓ ${label}`) } catch (error) { failures += 1; console.error(`✗ ${label}\n  ${error.message}`) }
}
try {
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>probe</title>')

  for (const shape of SHAPES) {
    await check(`現行 serveStaticDir:還有一條 ${shape} 連線,close() 仍在時限內回來`, async () => {
      const port = await freePort()
      const served = await serveStaticDir(root, { port, log: () => {} })
      assert.equal(served.transport, 'http-server', `量具拿得到資料:這裡要真的起 http 伺服器(實際 ${served.transport})`)
      const ok = await fetch(`http://127.0.0.1:${port}/index.html`)
      assert.equal(ok.status, 200, '量具拿得到資料:伺服器真的在供檔')
      await hold(port, shape)
      assert.equal(await within(served.close(), LIMIT_MS), 'closed', `close() 超過 ${LIMIT_MS}ms 沒回來 —— 收尾在等連線排空(BL-519)`)
    })
    await check(`對照組(${shape}):只呼叫 server.close() 的同款伺服器 → 逾時(量具看得到「收尾會等」)`, async () => {
      const naive = http.createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html>') })
      await new Promise((done) => naive.listen(0, '127.0.0.1', done))
      await hold(naive.address().port, shape)
      const closing = new Promise((done) => naive.close(done))
      assert.equal(await within(closing, LIMIT_MS), 'timeout', '對照組沒卡住:這個測試量不到「連線開著時收尾會等」')
      naive.closeAllConnections()
      await closing
    })
  }
} finally {
  for (const socket of sockets) socket.destroy()
  rmSync(root, { recursive: true, force: true })
}
if (failures) { console.error(`✗ server-close-drain:${failures} 題紅`); process.exit(1) }
console.log(`✓ server-close-drain:${SHAPES.length * 2} 題全過(兩種沒送完請求的連線:現行實作時限內收尾 + 只等排空的對照組逾時)`)
