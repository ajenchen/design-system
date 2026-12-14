// scripts/lib/registry-egress-gateway.mjs — 共用安裝驗證(scripts/verify-registry-install.mjs)在主機端開的「出口」:
// 隔離的命名空間裡,消費端唯一連得到的東西。兩種形狀,各自模擬一種真實的「只准連官方 registry」環境(0.1.0-beta.164,協調者 2026-12-14):
//   · tcp-relay      防火牆直接放行 registry.npmjs.org、不經代理:命名空間的 hosts 把 registry.npmjs.org 指到主機端位址,443 轉到這支;
//                    這支只把位元組原樣接到一個固定目標(發版前 = 本機測試鏡像;發布後 = 真的 registry.npmjs.org:443),TLS 由兩端自己談。
//   · connect-proxy  公司代理只放行 registry.npmjs.org:只收 `CONNECT <host>:<port>`,名單內的(registry.npmjs.org:443)接到對應目標,
//                    其他一律 403;不是 CONNECT 的請求一律 405。消費端設 HTTPS_PROXY / npm proxy 經它出去。
//                    intercept = { keyPath, certPath }(TT 2026-12-14 回報的真實形狀:代理不帶帳密、以自己的 CA 終止 TLS 再轉送,CA 在系統憑證庫):
//                    回 200 之後**自己**跟消費端談 TLS(出示 intercept 的憑證,由測試 CA 簽、SAN 含 registry.npmjs.org),再另開一條 TLS 到目標
//                   (upstreamCaPath 給了就多信任那一張;servername = 名單上的主機),兩邊的明文互相轉送 —— 消費端不信任那張 CA 就連不上,
//                    這正是要量的(node 程式經代理的路徑與憑證信任都會被走到)。每條連線另記第一個明文請求行與 Host 標頭。
// 每一次連線(含被拒的)一行 JSON 寫進 log:{ kind, request, target, hostHeader, allowed, status, error }—— 誰想連哪裡、送了什麼 Host,
// 驗證端讀得到(例:程式經代理連 registry 時 Host 標頭帶錯埠,這裡記得到原文)。
// 另開行程跑(驗證端用 spawnSync 跑安裝,同一個行程裡的伺服器會被卡住):node scripts/lib/registry-egress-gateway.mjs --config <json>
// 出貨給產品 repo(與 verify-registry-install.mjs 同批受管);只用 Node 內建模組。「是不是被直接執行」照出貨檔的寫法自己判(realpath 相等)。

import { appendFileSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { maxHeaderSize } from 'node:http'
import { connect, createServer } from 'node:net'
import { TLSSocket, connect as tlsConnect, rootCertificates } from 'node:tls'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// 請求頭上限跟 Node 自己的 HTTP 伺服器同一個值(http.maxHeaderSize,可由 --max-http-header-size 調),不另訂門檻
const MAX_HEADER_BYTES = maxHeaderSize

/** 純函式:CONNECT 請求的第一段(到空行為止)→ { method, authority, hostHeader }。讀不懂 = null。 */
export function parseProxyRequestHead(text) {
  const [requestLine, ...headerLines] = String(text).split('\r\n')
  const match = /^([A-Z]+) (\S+) HTTP\/1\.[01]$/.exec(requestLine || '')
  if (!match) return null
  const host = headerLines.map((line) => /^host:\s*(.*)$/i.exec(line)?.[1]?.trim()).find((value) => value !== undefined) ?? null
  return { method: match[1], authority: match[2].toLowerCase(), hostHeader: host }
}

/** 純函式:代理放不放行(只看 CONNECT 的 authority 是不是在名單上;名單鍵 = 小寫 host:port)。 */
export function proxyDecision(head, allow) {
  if (!head) return { allowed: false, status: 400, reason: 'unreadable-request' }
  if (head.method !== 'CONNECT') return { allowed: false, status: 405, reason: 'not-connect' }
  const target = allow?.[head.authority]
  return target ? { allowed: true, status: 200, target } : { allowed: false, status: 403, reason: 'not-allowed' }
}

export async function startEgressGateway({ kind, host, port = 0, target = null, allow = null, log = null, intercept = null, upstreamCaPath = null }) {
  const interceptCredentials = intercept ? { key: readFileSync(intercept.keyPath), cert: readFileSync(intercept.certPath) } : null
  const upstreamCa = upstreamCaPath ? [...rootCertificates, readFileSync(upstreamCaPath, 'utf8')] : undefined
  if (kind !== 'tcp-relay' && kind !== 'connect-proxy') throw new Error(`egress gateway: unknown kind ${kind}`)
  const record = (entry) => { if (log) appendFileSync(log, `${JSON.stringify({ kind, at: new Date().toISOString(), ...entry })}\n`) }
  // 收尾不等連線自己結束:server.close() 只停收新連線、會等現有連線全斷;npm 保持連線(keep-alive)或上游不關,收尾就永遠卡住
  // (PR #197 CI 18c61a22 official-direct 格卡到 job 逾時)。所以每條連線都記下來,close() 先全部切斷再關。
  const sockets = new Set()
  const track = (socket) => { sockets.add(socket); socket.once('close', () => sockets.delete(socket)); return socket }
  const server = createServer((client) => {
    track(client)
    client.on('error', () => {})
    if (kind === 'tcp-relay') {
      const upstream = track(connect(target))
      upstream.on('error', (error) => { record({ target: `${target.host}:${target.port}`, allowed: true, error: String(error.code || error.message) }); client.destroy() })
      upstream.on('connect', () => record({ target: `${target.host}:${target.port}`, allowed: true, status: 'connected' }))
      client.pipe(upstream).pipe(client)
      return
    }
    let buffered = Buffer.alloc(0)
    const onData = (chunk) => {
      buffered = Buffer.concat([buffered, chunk])
      const end = buffered.indexOf('\r\n\r\n')
      if (end < 0) {
        if (buffered.length > MAX_HEADER_BYTES) { record({ allowed: false, status: 431 }); client.end('HTTP/1.1 431 Request Header Fields Too Large\r\n\r\n') }
        return
      }
      client.off('data', onData)
      const head = parseProxyRequestHead(buffered.subarray(0, end).toString('latin1'))
      const rest = buffered.subarray(end + 4)
      const decision = proxyDecision(head, allow)
      const base = { request: head ? `${head.method} ${head.authority}` : null, hostHeader: head?.hostHeader ?? null }
      if (!decision.allowed) {
        record({ ...base, allowed: false, status: decision.status, reason: decision.reason })
        client.end(`HTTP/1.1 ${decision.status} ${decision.status === 403 ? 'Forbidden' : decision.status === 405 ? 'Method Not Allowed' : 'Bad Request'}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`)
        return
      }
      if (interceptCredentials) {
        // 攔截式:先回 200,再以自己的憑證跟消費端談 TLS;另開 TLS 到目標;明文互轉
        record({ ...base, allowed: true, status: 200, intercepted: true, target: `${decision.target.host}:${decision.target.port}` })
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n')
        if (rest.length) client.unshift(rest)
        const inner = track(new TLSSocket(client, { isServer: true, ...interceptCredentials }))
        inner.on('error', (error) => record({ ...base, allowed: true, intercepted: true, error: `client-tls:${error.code || error.message}` }))
        const servername = head.authority.replace(/:\d+$/, '')
        const upstream = track(tlsConnect({ host: decision.target.host, port: decision.target.port, servername, ...(upstreamCa ? { ca: upstreamCa } : {}) }))
        upstream.on('error', (error) => { record({ ...base, allowed: true, intercepted: true, error: `upstream-tls:${error.code || error.message}` }); inner.destroy() })
        let sniffed = false
        inner.on('data', (chunk) => {
          if (sniffed) return
          sniffed = true
          const [line, ...headers] = chunk.toString('latin1').split('\r\n')
          const innerHost = headers.map((header) => /^host:\s*(.*)$/i.exec(header)?.[1]?.trim()).find((value) => value !== undefined) ?? null
          record({ ...base, allowed: true, intercepted: true, firstRequest: line.slice(0, 200), innerHost })
        })
        inner.pipe(upstream).pipe(inner)
        return
      }
      const upstream = track(connect(decision.target))
      upstream.on('error', (error) => {
        record({ ...base, allowed: true, status: 502, error: String(error.code || error.message) })
        client.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
      })
      upstream.on('connect', () => {
        record({ ...base, allowed: true, status: 200, target: `${decision.target.host}:${decision.target.port}` })
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n')
        if (rest.length) upstream.write(rest)
        client.pipe(upstream).pipe(client)
      })
    }
    client.on('data', onData)
  })
  await new Promise((done, failed) => { server.once('error', failed); server.listen(port, host, done) })
  return { host, port: server.address().port, close: () => new Promise((done) => { server.close(() => done()); for (const socket of sockets) socket.destroy() }) }
}

/** 子行程:config = { kind, host, port?, target?, allow?, intercept?, upstreamCaPath?, log, readyFile }。 */
async function serveFromConfig(configPath) {
  const config = JSON.parse(readFileSync(configPath, 'utf8'))
  const gateway = await startEgressGateway(config)
  writeFileSync(`${config.readyFile}.tmp`, JSON.stringify({ host: gateway.host, port: gateway.port }))
  renameSync(`${config.readyFile}.tmp`, config.readyFile)
  const stop = () => { gateway.close().then(() => process.exit(0)) }
  process.on('SIGTERM', stop)
  process.on('SIGINT', stop)
}

const invokedDirectly = (() => {
  try { return Boolean(process.argv[1]) && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (invokedDirectly) {
  const index = process.argv.indexOf('--config')
  if (index < 0 || !process.argv[index + 1]) {
    console.error('usage: node scripts/lib/registry-egress-gateway.mjs --config <json>')
    process.exit(2)
  }
  serveFromConfig(process.argv[index + 1]).catch((error) => {
    console.error(`egress gateway failed:${error?.stack || error}`)
    process.exit(1)
  })
}

/** 在子行程啟動,等 readyFile 出現;回 { host, port, log(), stop() }。 */
export async function spawnEgressGateway(config, { workDir, env = process.env, timeoutMs = 30_000 } = {}) {
  const { spawn } = await import('node:child_process')
  const { existsSync, mkdtempSync } = await import('node:fs')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(workDir, 'egress-gateway-'))
  const full = { ...config, log: join(dir, 'connections.jsonl'), readyFile: join(dir, 'ready.json') }
  writeFileSync(full.log, '')
  writeFileSync(join(dir, 'config.json'), JSON.stringify(full))
  const child = spawn(process.execPath, ['--', fileURLToPath(import.meta.url), '--config', join(dir, 'config.json')], { env, stdio: ['ignore', 'inherit', 'inherit'] })
  let exited = null
  child.once('exit', (code, signal) => { exited = { code, signal } })
  const deadline = Date.now() + timeoutMs
  while (!existsSync(full.readyFile)) {
    if (exited) throw new Error(`egress gateway exited before ready:${JSON.stringify(exited)}`)
    if (Date.now() > deadline) { child.kill('SIGTERM'); throw new Error('egress gateway did not become ready') }
    await new Promise((done) => setTimeout(done, 50))
  }
  const ready = JSON.parse(readFileSync(full.readyFile, 'utf8'))
  return {
    ...ready,
    log: () => readFileSync(full.log, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)),
    // 收尾有上限:SIGTERM 後 10 秒還沒退出就 SIGKILL 並印一行 —— 收尾卡住不准悶著吃掉整個 job 的時限(PR #197 CI 18c61a22 卡了 25 分鐘)
    stop: () => new Promise((done) => {
      if (exited) { done(); return }
      const force = setTimeout(() => { console.error(`egress gateway 收到 SIGTERM 10 秒沒退出,改送 SIGKILL(${dir})`); child.kill('SIGKILL') }, 10_000)
      child.once('exit', () => { clearTimeout(force); done() })
      child.kill('SIGTERM')
    }),
  }
}
