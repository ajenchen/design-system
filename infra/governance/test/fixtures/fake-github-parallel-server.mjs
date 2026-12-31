// 假 GitHub,給 release-workflow.test.mjs 驗 curlGitHub 與 curlGitHubParallel(scripts/tools/release-orchestrator.mjs)用。
//
// 必須是**另一個行程**:兩支都用 spawnSync 跑 curl,同一個行程的事件迴圈在那段時間整個停住,
// 伺服器若跟測試同一個行程就永遠回不了。測試端以字面路徑啟動本檔(harness 來源政策:node 的腳本運算元要可靜態審查)。
//
// 路由(每個回應都把「被問的路徑」與收到的 Authorization 原樣帶回,測試據此驗「第 i 個回應真的是第 i 個路徑的」):
//   /slow/<毫秒>/…   延遲這麼久才回 200 —— 讓完成順序與送出順序不同(curl 印 -w 的順序是完成順序)
//   /status/<碼>/…   回那個狀態碼
//   /drop/…          不回任何東西就把連線切掉(curl 記為 HTTP 000 = 連線層失敗)
//   /trickle/…       先回 200 和半份內容,之後就停住不送完(驗半份內容不當成讀到)
//   /cut/…           先回 200 和半份內容,就把連線切掉(每次都這樣)
//   /lost/…          收完請求才切掉連線、不回應(= 伺服器可能已經做完);同一個路徑第二次起回 200,帶回一共收到幾次(驗 curlGitHub 哪些不重送)
//   /flaky/<碼>/…    同一個路徑第一次回那個狀態碼(不帶限流標頭、內文不提限流)、之後回 200
//   /limited/<秒|none>/…  同一個路徑第一次回 403 次級限流(<秒> 是數字就帶 retry-after: <秒>;內文寫 secondary rate limit)、之後回 200
//   /primary/…       一直回 403 主要額度用完(x-ratelimit-remaining: 0、x-ratelimit-reset)
//   (後三種驗 curlGitHubParallel 照 GitHub 官方做法再讀:哪些再讀、等多久)
//   /received/…      收完請求本文才回 200,帶回方法、Content-Type、本文的位元組數與 sha256(驗 curlGitHub 送大本文)
//   其餘             立刻回 200
// 啟動後印一行 port;stdin 一關閉就結束(測試結束不留孤兒行程)。
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'

const seenFlaky = new Set()
const seenLost = new Map()
const server = createServer((request, response) => {
  const path = request.url || '/'
  const reply = (code, headers = {}, extra = {}) => {
    response.writeHead(code, { 'content-type': 'application/json', ...headers })
    response.end(JSON.stringify({ path, authorization: request.headers.authorization || null, ...extra }))
  }
  if (path.startsWith('/drop/')) {
    request.socket.destroy()
    return
  }
  if (path.startsWith('/trickle/')) {
    response.writeHead(200, { 'content-type': 'application/json', 'content-length': '5000' })
    response.write('{"path":"half')
    return
  }
  if (path.startsWith('/cut/')) {
    response.writeHead(200, { 'content-type': 'application/json', 'content-length': '5000' })
    response.write('{"path":"half', () => request.socket.destroy())
    return
  }
  if (path.startsWith('/lost/')) {
    request.resume()
    request.on('end', () => {
      const times = (seenLost.get(path) || 0) + 1
      seenLost.set(path, times)
      if (times === 1) request.socket.destroy()
      else reply(200, {}, { times })
    })
    return
  }
  if (path.startsWith('/received/')) {
    const chunks = []
    request.on('data', (chunk) => chunks.push(chunk))
    request.on('end', () => {
      const body = Buffer.concat(chunks)
      reply(200, {}, { method: request.method, contentType: request.headers['content-type'] || null, bytes: body.length, sha256: createHash('sha256').update(body).digest('hex') })
    })
    return
  }
  const slow = /^\/slow\/(\d+)\//.exec(path)
  if (slow) {
    setTimeout(() => reply(200), Number(slow[1]))
    return
  }
  const flaky = /^\/flaky\/(\d{3})\//.exec(path)
  if (flaky) {
    const first = !seenFlaky.has(path)
    seenFlaky.add(path)
    reply(first ? Number(flaky[1]) : 200)
    return
  }
  const limited = /^\/limited\/(\d+|none)\//.exec(path)
  if (limited) {
    const first = !seenFlaky.has(path)
    seenFlaky.add(path)
    if (!first) { reply(200); return }
    reply(403, /^\d+$/.test(limited[1]) ? { 'retry-after': limited[1] } : {}, { message: 'You have exceeded a secondary rate limit. Please wait a few minutes before you try again.' })
    return
  }
  if (path.startsWith('/primary/')) {
    reply(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 3600) }, { message: 'API rate limit exceeded' })
    return
  }
  const status = /^\/status\/(\d{3})\//.exec(path)
  reply(status ? Number(status[1]) : 200)
})

server.listen(0, '127.0.0.1', () => process.stdout.write(`${server.address().port}\n`))
process.stdin.on('end', () => {
  server.closeAllConnections?.()
  server.close(() => process.exit(0))
})
process.stdin.resume()
