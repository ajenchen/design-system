// scripts/lib/fake-npm-mirror.mjs — 測試用的本機 npm 鏡像(BL-217 (5) / BL-220)
//
// 行為對齊常見的鏡像產品(Artifactory remote / Nexus proxy / Verdaccio uplink 都是這個形狀):
//   · 套件資料(packument)向上游 registry 取,把 dist.tarball 改寫成鏡像自己的網址再回;tarball 也經鏡像轉送。
//   · `localPackages` 列的套件只由鏡像自己供應(本 commit 用 release 同一打包方式打出的三個套件),不向上游問。
//     `upstreamVersions: true`(BL-197 升級 dry-run 用):同名套件的其他版本照樣向上游取 —— packument = 上游版本 + 本機版本
//    (同版號本機優先),本機沒有的版本 tarball 轉送上游。與 Artifactory virtual repo「local 先、remote 後」同一個解析順序;
//     升級 dry-run 的 base 專案要裝 npm 上的上一版,候選則是本機這一版。預設關(全新專案那一段只看得到本機版本,行為不變)。
//     這些套件沒有 npm 官方簽章;鏡像用自己的 ECDSA P-256 金鑰簽(簽的訊息與 npm 相同:`<name>@<version>:<integrity>`,
//     pacote lib/registry.js),並在 /-/npm/v1/keys 回「上游公鑰 + 鏡像公鑰」—— 與 Artifactory 文件描述的
//     「virtual repo 內 local repo 用自己的 ECDSA key 簽」同一個模型(https://docs.jfrog.com/artifactory/docs/npm-repositories)。
//   · /-/npm/v1/keys、/-/npm/v1/attestations/…、/-/npm/v1/security/advisories/bulk 預設轉送上游;各自可關掉(模擬沒轉送的鏡像)。
//     `advisorySnapshot: true`(升級回合用,BL-1508):弱點通報照樣向上游問,但同一個套件、同一組版本在這個鏡像的一生只問一次,之後回同一份答案。
//     升級比的是升級前後兩次稽核的差集;上游兩次答得不一樣,沒動過的套件會被當成這次升級新帶進來的弱點。上游回錯不記,照原樣轉回。
//   · `tamper` 列的套件,tarball 位元組被改一個 → 安裝端必須以 lock 的 SHA-512 擋下(EINTEGRITY)。
//   · `requireToken`:要求 Authorization: Bearer <token>,否則 401(模擬要認證的鏡像)。
//   · `publicOrigin`(0.1.0-beta.164,只准連官方那一格):對外的網址換成另一個 origin(例 https://registry.npmjs.org)——
//     鏡像實際聽在別的位址,呼叫端把那個名字在隔離環境裡指過來;packument 的 dist.tarball 與 registry 都寫這個 origin。
// 給測試、CI 與共用安裝驗證(scripts/verify-registry-install.mjs,0.1.0-beta.164 起隨它出貨給產品 repo)用;產品的正式安裝不會用到。
// 出貨的檔只能 import 也出貨的模組,所以「是不是被直接執行」照出貨檔的寫法自己判(兩邊 realpath 相等;同 verify-upgrade-evidence.mjs)。

import { createHash, createSign, generateKeyPairSync } from 'node:crypto'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { createServer as createHttpsServer } from 'node:https'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

const UPSTREAM_DEFAULT = 'https://registry.npmjs.org/'
const TLS_CONFIG_KEYS = ['certPath', 'keyPath']
const ADVISORIES_BULK = '/-/npm/v1/security/advisories/bulk'

/** npm tarball(gzip 的 tar)裡的 package/package.json。 */
export function readPackageJsonFromTarball(bytes) {
  const archive = gunzipSync(bytes)
  let offset = 0
  while (offset + 512 <= archive.length) {
    const header = archive.subarray(offset, offset + 512)
    offset += 512
    if (header.every((byte) => byte === 0)) break
    const name = header.subarray(0, 100).toString('utf8').replace(/\0[\s\S]*$/, '')
    const prefix = header.subarray(345, 500).toString('utf8').replace(/\0[\s\S]*$/, '')
    const size = Number.parseInt(header.subarray(124, 136).toString('utf8').replace(/\0[\s\S]*$/, '').trim() || '0', 8)
    const path = prefix ? `${prefix}/${name}` : name
    const body = archive.subarray(offset, offset + size)
    offset += Math.ceil(size / 512) * 512
    if (path === 'package/package.json') return JSON.parse(body.toString('utf8'))
  }
  throw new Error('fake npm mirror: tarball has no package/package.json')
}

/** 設定裡不認得的鍵一律停下:照收而不生效的話,用它的測試量到的不是它以為的那種鏡像。 */
function rejectUnknownKeys(unknown, where) {
  const names = Object.keys(unknown)
  if (names.length) throw new Error(`fake npm mirror: ${where}不認得這些鍵:${names.join('、')}`)
}

function npmKeyId(spkiDer) {
  return `SHA256:${createHash('sha256').update(spkiDer).digest('base64').replace(/=+$/, '')}`
}

export function encodePackageName(name) {
  return name.startsWith('@') ? `@${encodeURIComponent(name.slice(1))}` : encodeURIComponent(name)
}

function decodePackagePath(pathname) {
  // `/@scope%2fname`、`/@scope/name`、`/name` → 套件名;`/<name>/-/<file>.tgz` → { name, file }
  const decoded = decodeURIComponent(pathname)
  const tarball = /^\/((?:@[^/]+\/)?[^/@][^/]*)\/-\/(.+\.tgz)$/.exec(decoded)
  if (tarball) return { name: tarball[1], file: tarball[2] }
  const packument = /^\/((?:@[^/]+\/)?[^/@][^/]*)$/.exec(decoded)
  if (packument) return { name: packument[1] }
  return null
}

/**
 * 啟動鏡像。回傳 { origin, registry, requests, signingKey, close() }。
 * registry = `${origin}${pathPrefix}`(pathPrefix 預設 '/',可設成 '/artifactory/api/npm/npm-remote/' 之類的前綴)。
 */
export async function startFakeNpmMirror({
  tls = null,
  host = '127.0.0.1',
  port = 0,
  pathPrefix = '/',
  localPackages = [],
  upstream = UPSTREAM_DEFAULT,
  upstreamFetch = (...args) => globalThis.fetch(...args),
  tamper = [],
  requireToken = null,
  endpoints = {},
  rewriteTarballs = true,
  upstreamVersions = false,
  advisorySnapshot = false,
  omitAdvisoriesFile = null,
  onRequest = null,
  // 伺服器關閉閒置 keep-alive 連線的毫秒數(Node 預設 5000)。測試把它調短,用來重現「事件迴圈被 spawnSync 卡住時,
  // 用戶端拿到池裡已被伺服器關掉的連線」(scripts/tests/lib/test-verified-exact-npm-runtime.mjs)。
  keepAliveTimeoutMs = null,
  publicOrigin = null,
  ...unknownOptions
} = {}) {
  rejectUnknownKeys(unknownOptions, '設定')
  const { keys = true, attestations = true, advisories = true, ...unknownEndpoints } = endpoints
  rejectUnknownKeys(unknownEndpoints, 'endpoints ')
  const forward = { keys, attestations, advisories }
  for (const [name, value] of Object.entries({ rewriteTarballs, upstreamVersions, advisorySnapshot, 'endpoints.keys': keys, 'endpoints.attestations': attestations, 'endpoints.advisories': advisories })) {
    if (typeof value !== 'boolean') throw new Error(`fake npm mirror: ${name} 只收 true / false,拿到 ${JSON.stringify(value)}`)
  }
  if (!pathPrefix.startsWith('/') || !pathPrefix.endsWith('/')) throw new Error('fake npm mirror: pathPrefix must start and end with /')
  const tamperSet = new Set(tamper)
  const requests = []
  // 每個回應送出前要先寫的那筆紀錄(send 取用;見 handler 的 logRecord)
  const recordBeforeSend = new WeakMap()
  // 上游 tarball 不可變(同名同版同位元組),轉送過一次就留在記憶體,同一個鏡像行程重跑安裝時不再向上游拿。
  const upstreamTarballs = new Map()
  // advisorySnapshot:`<套件> <版本們>` → 上游第一次的答案
  const advisoryAnswers = new Map()
  // omitAdvisoriesFile:呼叫端寫進一串公告網址,弱點通報的回覆拿掉那幾則(每次讀;檔案還沒寫 = 全給;讀不懂就丟錯)
  const omitted = (answers) => {
    if (!omitAdvisoriesFile || !existsSync(omitAdvisoriesFile)) return answers
    const urls = new Set(JSON.parse(readFileSync(omitAdvisoriesFile, 'utf8')))
    return Object.fromEntries(Object.entries(answers).map(([name, list]) => [name, list.filter((item) => !urls.has(item.url))]).filter(([, list]) => list.length))
  }
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const spkiDer = publicKey.export({ type: 'spki', format: 'der' })
  const mirrorKey = Object.freeze({
    expires: null,
    keyid: npmKeyId(spkiDer),
    keytype: 'ecdsa-sha2-nistp256',
    scheme: 'ecdsa-sha2-nistp256',
    key: spkiDer.toString('base64'),
  })
  let registry = null
  const local = new Map()
  const publishedAt = new Date().toISOString()
  for (const item of localPackages) {
    const bytes = Buffer.from(item.bytes)
    const manifest = readPackageJsonFromTarball(bytes)
    const name = item.name ?? manifest.name
    const version = item.version ?? manifest.version
    if (manifest.name !== name || manifest.version !== version) throw new Error(`fake npm mirror: ${name}@${version} tarball says ${manifest.name}@${manifest.version}`)
    const integrity = `sha512-${createHash('sha512').update(bytes).digest('base64')}`
    const signer = createSign('SHA256')
    signer.update(`${name}@${version}:${integrity}`)
    signer.end()
    const sig = signer.sign(privateKey, 'base64')
    const entry = local.get(name) ?? { versions: new Map() }
    entry.versions.set(version, { bytes, manifest, integrity, shasum: createHash('sha1').update(bytes).digest('hex'), sig })
    local.set(name, entry)
  }

  const tarballUrl = (name, version) => `${registry}${name}/-/${name.split('/').at(-1)}-${version}.tgz`
  const localPackument = (name) => {
    const entry = local.get(name)
    const versions = {}
    const time = { created: publishedAt, modified: publishedAt }
    let latest = null
    for (const [version, item] of entry.versions) {
      versions[version] = {
        ...item.manifest,
        _id: `${name}@${version}`,
        dist: {
          tarball: tarballUrl(name, version),
          integrity: item.integrity,
          shasum: item.shasum,
          signatures: [{ keyid: mirrorKey.keyid, sig: item.sig }],
        },
      }
      time[version] = publishedAt
      latest = version
    }
    return { _id: name, name, 'dist-tags': { latest }, versions, time }
  }

  const send = (response, status, body, headers = {}) => {
    const payload = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))
    // 紀錄先寫、位元組後送:用戶端讀完回應時紀錄一定已在(onRequest 在子行程是同步 appendFileSync)
    recordBeforeSend.get(response)?.()
    response.writeHead(status, { 'content-length': payload.length, ...(Buffer.isBuffer(body) ? {} : { 'content-type': 'application/json' }), ...headers })
    response.end(payload)
  }
  const upstreamRequest = async (path, init = {}) => upstreamFetch(`${upstream}${path}`, { ...init, signal: AbortSignal.timeout(60_000) })

  const handler = async (request, response) => {
    const url = new URL(request.url, 'http://mirror.invalid')
    const record = { method: request.method, path: url.pathname, authorization: Boolean(request.headers.authorization) }
    requests.push(record)
    // 紀錄在回應送出「之前」寫(send 呼叫),不是等回應的 close —— 鏡像在子行程(spawnFakeNpmMirror)時,用戶端讀完回應
    // 就去讀紀錄檔,close 可能還沒輪到,紀錄就是空的(0.1.0-beta.164 main CI 的 http-closed/fresh 對照組 anonymous-401 因此判儀器失效;
    // 本機 300 次請求重現 3–6 次,經過在 BL-514 evidence)。沒走到 send 的(連線中途斷、回應被 destroy)由 close 補寫,每筆只寫一次。
    let logged = false
    const logRecord = () => { if (logged || !onRequest) return; logged = true; onRequest(record) }
    recordBeforeSend.set(response, logRecord)
    response.on('close', logRecord)
    try {
      if (requireToken && request.headers.authorization !== `Bearer ${requireToken}`) {
        record.status = 401
        send(response, 401, { error: 'authentication required' })
        return
      }
      if (!url.pathname.startsWith(pathPrefix)) {
        record.status = 404
        send(response, 404, { error: 'outside mirror prefix' })
        return
      }
      const inner = `/${url.pathname.slice(pathPrefix.length)}`
      if (inner === '/-/npm/v1/keys') {
        if (!forward.keys || !upstream) { record.status = 404; send(response, 404, { error: 'not found' }); return }
        const upstreamKeys = await (await upstreamRequest('-/npm/v1/keys', { headers: { accept: 'application/json' } })).json()
        record.status = 200
        send(response, 200, { keys: [...(upstreamKeys.keys || []), ...(local.size ? [mirrorKey] : [])] })
        return
      }
      if (inner.startsWith('/-/npm/v1/attestations/')) {
        if (!forward.attestations || !upstream) { record.status = 404; send(response, 404, { error: 'not found' }); return }
        const result = await upstreamRequest(inner.slice(1), { headers: { accept: 'application/json' } })
        record.status = result.status
        send(response, result.status, Buffer.from(await result.arrayBuffer()), { 'content-type': result.headers.get('content-type') || 'application/json' })
        return
      }
      if (inner.startsWith('/-/npm/v1/security/')) {
        if (!forward.advisories || !upstream || request.method !== 'POST') { record.status = 404; send(response, 404, { error: 'not found' }); return }
        const chunks = []
        for await (const chunk of request) chunks.push(chunk)
        if (advisorySnapshot && inner === ADVISORIES_BULK) {
          const body = Buffer.concat(chunks)
          const asked = Object.entries(JSON.parse(request.headers['content-encoding'] === 'gzip' ? gunzipSync(body) : body))
          const keyOf = ([name, versions]) => `${name} ${[...versions].sort().join(' ')}`
          const unknown = asked.filter((entry) => !advisoryAnswers.has(keyOf(entry)))
          if (unknown.length) {
            const result = await upstreamRequest(inner.slice(1), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries(unknown)) })
            if (!result.ok) { record.status = result.status; send(response, result.status, Buffer.from(await result.arrayBuffer())); return }
            const answers = await result.json()
            for (const entry of unknown) advisoryAnswers.set(keyOf(entry), answers[entry[0]] ?? null)
          }
          record.status = 200
          send(response, 200, omitted(Object.fromEntries(asked.map((entry) => [entry[0], advisoryAnswers.get(keyOf(entry))]).filter(([, answer]) => answer))))
          return
        }
        const result = await upstreamRequest(inner.slice(1), {
          method: 'POST',
          headers: { 'content-type': request.headers['content-type'] || 'application/json', ...(request.headers['content-encoding'] ? { 'content-encoding': request.headers['content-encoding'] } : {}) },
          body: Buffer.concat(chunks),
        })
        record.status = result.status
        // 上游回不出來就原樣轉回去(查不到照樣紅);只有查到了、而且有要拿掉的清單才改內容
        if (result.ok && inner === ADVISORIES_BULK && omitAdvisoriesFile && existsSync(omitAdvisoriesFile)) { send(response, result.status, omitted(await result.json())); return }
        send(response, result.status, Buffer.from(await result.arrayBuffer()), { 'content-type': result.headers.get('content-type') || 'application/json' })
        return
      }
      const target = decodePackagePath(inner)
      if (!target) { record.status = 404; send(response, 404, { error: 'not found' }); return }
      if (target.file) {
        let bytes = null
        const entry = local.get(target.name)
        if (entry) {
          for (const [version, item] of entry.versions) {
            const unscoped = target.name.split('/').at(-1)
            if (target.file === `${unscoped}-${version}.tgz` || target.file === `${target.name}-${version}.tgz`) bytes = item.bytes
          }
          if (!bytes && !upstreamVersions) { record.status = 404; send(response, 404, { error: 'no such local tarball' }); return }
          if (bytes) record.local = true
        }
        if (!bytes) {
          if (!upstream) { record.status = 404; send(response, 404, { error: 'offline mirror' }); return }
          const upstreamPath = `${target.name}/-/${target.file.split('/').at(-1)}`
          bytes = upstreamTarballs.get(upstreamPath) ?? null
          if (!bytes) {
            const result = await upstreamRequest(upstreamPath)
            if (!result.ok) { record.status = result.status; send(response, result.status, { error: `upstream ${result.status}` }); return }
            bytes = Buffer.from(await result.arrayBuffer())
            upstreamTarballs.set(upstreamPath, bytes)
          }
        }
        if (tamperSet.has(target.name)) {
          bytes = Buffer.from(bytes)
          bytes[bytes.length - 1] ^= 0xff
          record.tampered = true
        }
        record.status = 200
        send(response, 200, bytes, { 'content-type': 'application/octet-stream' })
        return
      }
      if (local.has(target.name)) {
        const own = localPackument(target.name)
        if (upstreamVersions && upstream) {
          const result = await upstreamRequest(encodePackageName(target.name), {
            headers: { accept: request.headers.accept || 'application/json' },
          })
          if (result.ok) {
            let text = await result.text()
            if (rewriteTarballs) text = text.split(upstream).join(registry)
            const remote = JSON.parse(text)
            record.status = 200
            send(response, 200, {
              ...remote,
              versions: { ...(remote.versions || {}), ...own.versions },
              ...(remote.time ? { time: { ...remote.time, ...own.time } } : {}),
            })
            return
          }
          if (result.status !== 404) { record.status = result.status; send(response, result.status, { error: `upstream ${result.status}` }); return }
        }
        record.status = 200
        send(response, 200, own)
        return
      }
      if (!upstream) { record.status = 404; send(response, 404, { error: 'offline mirror' }); return }
      const result = await upstreamRequest(encodePackageName(target.name), {
        headers: { accept: request.headers.accept || 'application/json' },
      })
      if (!result.ok) { record.status = result.status; send(response, result.status, { error: `upstream ${result.status}` }); return }
      let text = await result.text()
      if (rewriteTarballs) text = text.split(upstream).join(registry)
      record.status = 200
      send(response, 200, text, { 'content-type': result.headers.get('content-type') || 'application/json' })
    } catch (error) {
      record.status = 502
      record.error = String(error?.message || error)
      if (!response.headersSent) send(response, 502, { error: record.error })
      else response.destroy()
    }
  }

  const server = tls ? createHttpsServer({ key: tls.key, cert: tls.cert }, handler) : createHttpServer(handler)
  if (keepAliveTimeoutMs !== null) server.keepAliveTimeout = keepAliveTimeoutMs
  await new Promise((resolvePromise, rejectPromise) => {
    server.once('error', rejectPromise)
    server.listen(port, host, resolvePromise)
  })
  const address = server.address()
  const listening = `${tls ? 'https' : 'http'}://${host.includes(':') ? `[${host}]` : host}:${address.port}`
  if (publicOrigin !== null && !/^https?:\/\/[^/]+$/.test(publicOrigin)) throw new Error('fake npm mirror: publicOrigin must be scheme://host[:port]')
  const origin = publicOrigin ?? listening
  registry = `${origin}${pathPrefix}`
  return {
    origin,
    registry,
    port: address.port,
    requests,
    signingKey: mirrorKey,
    close: () => new Promise((resolvePromise) => {
      server.closeAllConnections?.()
      server.close(() => resolvePromise())
    }),
  }
}

/**
 * 另開行程跑鏡像(鎖定安裝鏈用 spawnSync,同一個行程裡的伺服器會被卡死):
 *   node scripts/lib/fake-npm-mirror.mjs --config <json>
 * config:{ tls?: { keyPath, certPath }, host?, port?, localTarballs?: [路徑], upstream?, pathPrefix?, tamper?, requireToken?, endpoints?, keepAliveTimeoutMs?,
 *          publicOrigin?, rewriteTarballs?, upstreamVersions?, advisorySnapshot?, readyFile, requestLog? }。每個鍵都會生效;不認得的鍵直接停下。port 省略 = 由系統挑;同一個 port 重開(例:換成竄改模式)時鎖檔記的網址照樣指得到。啟動後把 { origin, registry, signingKey } 寫進 readyFile;每個請求一行 JSON 追加到 requestLog。
 * 上游請求在本行程用內建 fetch;要經代理就以 NODE_USE_ENV_PROXY=1 啟動本行程(CI 直連,不需要)。
 */
export async function serveFakeNpmMirrorFromConfig(configPath) {
  const { readFileSync, writeFileSync, appendFileSync, renameSync } = await import('node:fs')
  // 只有這幾個鍵由本函式換算;其餘原樣交給 startFakeNpmMirror,認不認得由它一處判,不在這裡另抄一份鍵表
  const { readyFile, requestLog, localTarballs = [], tls = null, ...options } = JSON.parse(readFileSync(configPath, 'utf8'))
  if (!readyFile) throw new Error('fake npm mirror: 設定檔要有 readyFile')
  // 這幾個是同一行程裡才給得了的(函式、位元組),寫在 JSON 裡不會是呼叫端要的東西
  rejectUnknownKeys(Object.fromEntries(['localPackages', 'upstreamFetch', 'onRequest'].filter((name) => name in options).map((name) => [name, true])), '設定檔')
  if (tls) rejectUnknownKeys(Object.fromEntries(Object.entries(tls).filter(([name]) => !TLS_CONFIG_KEYS.includes(name))), '設定檔的 tls ')
  const mirror = await startFakeNpmMirror({
    ...options,
    tls: tls ? { key: readFileSync(tls.keyPath), cert: readFileSync(tls.certPath) } : null,
    localPackages: localTarballs.map((path) => ({ bytes: readFileSync(path) })),
    onRequest: requestLog ? (record) => appendFileSync(requestLog, `${JSON.stringify(record)}\n`) : null,
  })
  writeFileSync(`${readyFile}.tmp`, JSON.stringify({ origin: mirror.origin, registry: mirror.registry, port: mirror.port, signingKey: mirror.signingKey }))
  renameSync(`${readyFile}.tmp`, readyFile)
  const stop = () => { mirror.close().then(() => process.exit(0)) }
  process.on('SIGTERM', stop)
  process.on('SIGINT', stop)
  return mirror
}

const invokedDirectly = (() => {
  try { return Boolean(process.argv[1]) && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (invokedDirectly) {
  const args = process.argv.slice(2)
  if (args.length !== 2 || args[0] !== '--config') {
    console.error('usage: node scripts/lib/fake-npm-mirror.mjs --config <json>')
    process.exit(2)
  }
  serveFakeNpmMirrorFromConfig(args[1]).catch((error) => {
    console.error(`fake npm mirror failed:${error?.stack || error}`)
    process.exit(1)
  })
}

/**
 * 在子行程啟動鏡像,等 readyFile 出現後回傳 { origin, registry, signingKey, requests(), stop() }。
 * requests() 每次重讀 requestLog。workDir 由呼叫端給(會寫 config / ready / log 三個檔)。
 */
export async function spawnFakeNpmMirror(options, { workDir, env = process.env, timeoutMs = 30_000 } = {}) {
  const { spawn } = await import('node:child_process')
  const { existsSync, readFileSync, writeFileSync, mkdtempSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { fileURLToPath } = await import('node:url')
  const dir = mkdtempSync(join(workDir, 'fake-npm-mirror-'))
  // JSON 會默默丟掉函式:給不了子行程的,在這裡就停
  const unsendable = Object.keys(options).filter((name) => typeof options[name] === 'function')
  if (unsendable.length) throw new Error(`fake npm mirror: 子行程收不到函式:${unsendable.join('、')}`)
  const config = { ...options, readyFile: join(dir, 'ready.json'), requestLog: join(dir, 'requests.jsonl') }
  writeFileSync(config.requestLog, '')
  writeFileSync(join(dir, 'config.json'), JSON.stringify(config))
  const child = spawn(process.execPath, ['--', fileURLToPath(import.meta.url), '--config', join(dir, 'config.json')], {
    env,
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  let exited = null
  child.once('exit', (code, signal) => { exited = { code, signal } })
  const deadline = Date.now() + timeoutMs
  while (!existsSync(config.readyFile)) {
    if (exited) throw new Error(`fake npm mirror exited before ready:${JSON.stringify(exited)}`)
    if (Date.now() > deadline) { child.kill('SIGTERM'); throw new Error('fake npm mirror did not become ready') }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 50))
  }
  const ready = JSON.parse(readFileSync(config.readyFile, 'utf8'))
  return {
    ...ready,
    requests: () => readFileSync(config.requestLog, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)),
    stop: () => new Promise((resolvePromise) => {
      if (exited) { resolvePromise(); return }
      child.once('exit', () => resolvePromise())
      child.kill('SIGTERM')
    }),
  }
}
