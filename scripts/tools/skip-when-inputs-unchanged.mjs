#!/usr/bin/env node
// 「這支判定讀的東西,自上次完整跑完以來都沒變 → 這次不跑」(BL-520,2026-12-15)。
//
// 用法:node scripts/tools/skip-when-inputs-unchanged.mjs --state <紀錄檔> --key <名稱> -- <腳本.mjs> [參數…]
//   紀錄檔由呼叫端給(stop_repository_text_checks.sh 經 _log-fire.sh 的功能狀態目錄取得,路徑驗證在那裡);
//   一個紀錄檔可放多支腳本,各用 --key 分開。
//   沒變 → 不跑、不印、結束碼 0。變了(或沒有紀錄)→ 在本行程裡照原參數跑那支腳本,輸出與結束碼原樣,
//   跑完把「這次讀到的東西」寫回紀錄。
//
// 讀的東西從程式本身量出來,不手列清單:跑的時候記下它實際碰到的每一個輸入 ——
//   - 檔案系統:fs / fs.promises 的讀取類呼叫(readFile、readdir、stat、lstat、exists、access、realpath、opendir、
//     readlink、唯讀 open、createReadStream …)碰到的每一個路徑,含「不存在」;
//   - 模組:module.registerHooks 的 load 看到的每一個 file: 模組(腳本本身與它 import 的程式,含 node_modules);
//   - 環境變數:讀到的每一個名稱與值(process.env 換成代理);
//   - 本檔自己(判法改了,舊紀錄一律作廢)。
//   每個路徑的指紋 = 檔案:dev / inode / 大小 / mtime / ctime(奈秒);資料夾:項目名稱與型別;不存在:missing。
//   ctime 寫入一定會變、不能用 utimes 撥回去,所以「同大小同秒改寫」(rsync -a 那一型)也認得出來。
//
// 量不到的就不記紀錄(下次照跑),不猜:
//   - 跑到一半出例外(uncaughtExceptionMonitor;含 import 不到模組、頂層 throw)、或被訊號殺掉沒跑到 exit;
//   - 會讓輸入不只來自上面那幾類的動作:寫檔或改檔類的 fs 呼叫、可寫的 open、未列入的 fs 呼叫、child_process、
//     worker_threads、網路(fetch / net)、process.chdir、列舉整份 process.env;
//   - 讀 stdin(process.stdin、fd 0、/dev/stdin 這類路徑)與遞迴列目錄(readdir / opendir 帶 recursive):前者沒有可比的
//     指紋,後者的資料夾指紋只看第一層,子層新增會被當成沒變(BL-520 規格核對後補,M37「看不到就不准默默放行」);
//   - 沒有 module.registerHooks 的 Node(< 22.15 / 23.5)。
// 不追蹤時間:只給不讀時間的純靜態判定用(audit-content-quality.mjs 的 @gate-contract 寫明「純靜態、不讀時間」;
//   extract-canonical-rules.mjs 只讀檔)。
// 上次的結果不論是 0 或程式自己給的非 0(判定有發現),只要讀的東西都沒變就不再跑:同一棵樹重跑結果相同,
//   上次那一回合已經說過了;權威仍是 CI(test:content-quality)。

import fs from 'node:fs'
import childProcess from 'node:child_process'
import net from 'node:net'
import * as nodeModule from 'node:module'
import workerThreads from 'node:worker_threads'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// 下面會把 fs 換成記錄用的包裝;本檔自己的讀寫一律走這份原件(ESM 的具名 import 會跟著 syncBuiltinESMExports 換掉)。
const ORIGINAL = Object.freeze({
  statSync: fs.statSync,
  lstatSync: fs.lstatSync,
  readdirSync: fs.readdirSync,
  readFileSync: fs.readFileSync,
  writeFileSync: fs.writeFileSync,
  renameSync: fs.renameSync,
  rmSync: fs.rmSync,
})
const SELF = fileURLToPath(import.meta.url)
const RECORD_SCHEMA = 1
const USAGE = 'usage: skip-when-inputs-unchanged.mjs --state <file> --key <name> -- <script.mjs> [args...]'

function fail(message) {
  process.stderr.write(`skip-when-inputs-unchanged: ${message}\n${USAGE}\n`)
  process.exit(70)
}

/** 一個路徑現在的指紋(只用原件,不經記錄包裝)。 */
function fingerprint(path) {
  let st
  try {
    st = ORIGINAL.statSync(path, { bigint: true, throwIfNoEntry: false })
  } catch (error) {
    return `error:${error?.code || 'unknown'}`
  }
  if (!st) return 'missing'
  if (st.isFile()) return `file:${st.dev}:${st.ino}:${st.size}:${st.mtimeNs}:${st.ctimeNs}`
  if (st.isDirectory()) {
    let entries
    try {
      entries = ORIGINAL.readdirSync(path, { withFileTypes: true })
    } catch (error) {
      return `dir-error:${error?.code || 'unknown'}`
    }
    const kind = (entry) => (entry.isFile() ? 'f' : entry.isDirectory() ? 'd' : entry.isSymbolicLink() ? 'l' : 'o')
    const listing = entries.map((entry) => `${entry.name}\t${kind(entry)}`).sort().join('\n')
    return `dir:${createHash('sha256').update(listing).digest('hex')}`
  }
  return `other:${st.mode}`
}

/** 紀錄檔(不存在、不是一般檔、有 hard link、壞掉 → 空)。 */
function readRecords(statePath) {
  try {
    const info = ORIGINAL.lstatSync(statePath, { throwIfNoEntry: false })
    if (!info || !info.isFile() || info.nlink !== 1) return {}
    const parsed = JSON.parse(ORIGINAL.readFileSync(statePath, 'utf8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

/** 寫回一支腳本的紀錄(entry = null 表示刪掉這支的紀錄)。寫不成就算了:下次照跑。 */
function writeRecord(statePath, key, entry) {
  try {
    const records = readRecords(statePath)
    if (entry) records[key] = entry
    else if (Object.hasOwn(records, key)) delete records[key]
    else return
    const temporary = `${statePath}.tmp-${process.pid}`
    ORIGINAL.writeFileSync(temporary, `${JSON.stringify(records)}\n`, { flag: 'wx', mode: 0o600 })
    try {
      ORIGINAL.renameSync(temporary, statePath)
    } catch {
      ORIGINAL.rmSync(temporary, { force: true })
    }
  } catch {}
}

/** 紀錄還算數嗎:同一支腳本、同參數、同 cwd、同 Node,讀到的環境變數與每個路徑的指紋都相同。 */
function recordStillHolds(entry, identity) {
  if (!entry || entry.schema !== RECORD_SCHEMA) return false
  if (JSON.stringify(entry.identity) !== JSON.stringify(identity)) return false
  if (!entry.env || typeof entry.env !== 'object' || !Array.isArray(entry.inputs) || entry.inputs.length === 0) return false
  for (const [name, value] of Object.entries(entry.env)) {
    if ((process.env[name] ?? null) !== value) return false
  }
  for (const item of entry.inputs) {
    if (!Array.isArray(item) || typeof item[0] !== 'string' || fingerprint(item[0]) !== item[1]) return false
  }
  return true
}

// ── 參數 ──────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2)
const separator = argv.indexOf('--')
if (separator < 0 || separator === argv.length - 1) fail('missing -- <script>')
const options = argv.slice(0, separator)
const [scriptArg, ...scriptArgs] = argv.slice(separator + 1)
const optionValue = (name) => {
  const at = options.indexOf(name)
  return at >= 0 && at + 1 < options.length ? options[at + 1] : null
}
const statePath = optionValue('--state')
const key = optionValue('--key')
if (!statePath || !key) fail('--state and --key are required')
const script = resolve(scriptArg)
const identity = { node: process.version, cwd: process.cwd(), argv: [script, ...scriptArgs] }

if (recordStillHolds(readRecords(statePath)[key], identity)) process.exit(0)

// ── 記錄:跑那支腳本時它碰到的輸入 ────────────────────────────────────────────
const inputs = new Map()
const envRead = new Map()
const unmeasurable = []
let crashed = null
const envSnapshot = { ...process.env }

const toPath = (value) => {
  if (typeof value === 'string') return value
  if (value instanceof URL) return value.protocol === 'file:' ? fileURLToPath(value) : null
  if (Buffer.isBuffer(value)) return value.toString()
  return null
}
const noteInput = (value) => {
  const path = toPath(value)
  if (path === null) return
  const absolute = resolve(path)
  if (!inputs.has(absolute)) inputs.set(absolute, fingerprint(absolute))
}
const noteUnmeasurable = (reason) => {
  if (!unmeasurable.includes(reason)) unmeasurable.push(reason)
}
const readOnlyFlags = (flags) => {
  if (flags === undefined || flags === null) return true
  if (typeof flags === 'number') return (flags & (fs.constants.O_WRONLY | fs.constants.O_RDWR | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_APPEND)) === 0
  return /^(?:r|rs|sr)$/.test(String(flags))
}

// fs 名稱分三類:讀取(記路徑)、只對已開啟的 fd 動作(路徑在 open 時記過)、其餘一律「量不到」。
const READS = new Set(['readFile', 'readFileSync', 'readdir', 'readdirSync', 'stat', 'statSync', 'lstat', 'lstatSync',
  'exists', 'existsSync', 'access', 'accessSync', 'realpath', 'realpathSync', 'opendir', 'opendirSync',
  'readlink', 'readlinkSync', 'statfs', 'statfsSync', 'createReadStream'])
const OPENS = new Set(['open', 'openSync', 'openAsBlob'])
const FD_ONLY = new Set(['close', 'closeSync', 'read', 'readSync', 'readv', 'readvSync', 'write', 'writeSync',
  'writev', 'writevSync', 'fstat', 'fstatSync', 'fsync', 'fsyncSync', 'fdatasync', 'fdatasyncSync'])

// 量不到的兩種讀法:stdin 沒有可比的指紋;遞迴列目錄的資料夾指紋只看第一層(子層新增會被當成沒變)。
const STDIN_PATHS = new Set(['/dev/stdin', '/dev/fd/0', '/proc/self/fd/0'])
const FD_READS = new Set(['read', 'readSync', 'readv', 'readvSync'])
const readsStdin = (name, [target, options]) => {
  if (target === 0) return true
  const path = toPath(target)
  if (path !== null && STDIN_PATHS.has(resolve(path))) return true
  return name === 'createReadStream' && options !== null && typeof options === 'object' && options.fd === 0
}
const listsRecursively = (name, [, options]) => /^(?:readdir|opendir)/.test(name)
  && options !== null && typeof options === 'object' && Boolean(options.recursive)

function traced(name, original) {
  let wrapper
  if (READS.has(name) || OPENS.has(name)) {
    wrapper = function (...args) {
      if (readsStdin(name, args)) noteUnmeasurable(`fs.${name} on stdin`)
      else if (listsRecursively(name, args)) noteUnmeasurable(`fs.${name} recursive`)
      else if (READS.has(name) || name === 'openAsBlob' || readOnlyFlags(typeof args[1] === 'function' ? undefined : args[1])) noteInput(args[0])
      else noteUnmeasurable(`fs.${name} for writing`)
      return original.apply(this, args)
    }
  } else if (FD_ONLY.has(name)) {
    if (!FD_READS.has(name)) return original
    wrapper = function (...args) {
      if (args[0] === 0) noteUnmeasurable(`fs.${name} on stdin`)
      return original.apply(this, args)
    }
  } else {
    wrapper = function (...args) { noteUnmeasurable(`fs.${name}`); return original.apply(this, args) }
  }
  // realpath.native 與 promisify.custom 這類掛在函式上的版本:同一類,一起包
  for (const property of Reflect.ownKeys(original)) {
    if (['length', 'name', 'prototype', 'arguments', 'caller'].includes(property)) continue
    const value = original[property]
    try {
      Object.defineProperty(wrapper, property, {
        value: typeof value === 'function' ? traced(name, value) : value,
        writable: true,
        configurable: true,
        enumerable: Object.prototype.propertyIsEnumerable.call(original, property),
      })
    } catch {}
  }
  return wrapper
}
for (const target of [fs, fs.promises]) {
  for (const name of Object.keys(target)) {
    const value = target[name]
    if (typeof value !== 'function' || /^[A-Z]/.test(name)) continue
    target[name] = traced(name, value)
  }
}
for (const name of Object.keys(childProcess)) {
  const original = childProcess[name]
  if (typeof original !== 'function' || /^[A-Z]/.test(name)) continue
  childProcess[name] = function (...args) { noteUnmeasurable(`child_process.${name}`); return original.apply(this, args) }
}
const OriginalWorker = workerThreads.Worker
workerThreads.Worker = class extends OriginalWorker {
  constructor(...args) { noteUnmeasurable('worker_threads.Worker'); super(...args) }
}
const originalConnect = net.Socket.prototype.connect
net.Socket.prototype.connect = function (...args) { noteUnmeasurable('net connect'); return originalConnect.apply(this, args) }
if (typeof globalThis.fetch === 'function') {
  const originalFetch = globalThis.fetch
  globalThis.fetch = function (...args) { noteUnmeasurable('fetch'); return originalFetch.apply(this, args) }
}
const originalChdir = process.chdir
process.chdir = function (...args) { noteUnmeasurable('process.chdir'); return originalChdir.apply(this, args) }
const stdinDescriptor = Object.getOwnPropertyDescriptor(process, 'stdin')
if (stdinDescriptor?.get) {
  Object.defineProperty(process, 'stdin', {
    configurable: true,
    enumerable: stdinDescriptor.enumerable,
    get() { noteUnmeasurable('process.stdin'); return stdinDescriptor.get.call(process) },
  })
}
nodeModule.syncBuiltinESMExports()

const realEnv = process.env
process.env = new Proxy(realEnv, {
  get(target, name) {
    if (typeof name === 'string' && !envRead.has(name)) envRead.set(name, envSnapshot[name] ?? null)
    return Reflect.get(target, name)
  },
  has(target, name) {
    if (typeof name === 'string' && !envRead.has(name)) envRead.set(name, envSnapshot[name] ?? null)
    return Reflect.has(target, name)
  },
  ownKeys(target) {
    noteUnmeasurable('process.env enumerated')
    return Reflect.ownKeys(target)
  },
})

if (typeof nodeModule.registerHooks === 'function') {
  nodeModule.registerHooks({
    load(url, context, nextLoad) {
      if (url.startsWith('file:')) noteInput(new URL(url))
      return nextLoad(url, context)
    },
  })
} else {
  noteUnmeasurable('module.registerHooks unavailable')
}

process.on('uncaughtExceptionMonitor', (error, origin) => {
  crashed ??= `${origin}:${error?.code || error?.message || 'unknown'}`
})
process.on('exit', () => {
  const measured = crashed === null && unmeasurable.length === 0
  writeRecord(statePath, key, measured
    ? { schema: RECORD_SCHEMA, identity, env: Object.fromEntries(envRead), inputs: [...inputs] }
    : null)
})

inputs.set(SELF, fingerprint(SELF))
process.argv = [process.argv[0], script, ...scriptArgs]
await import(pathToFileURL(script).href)
