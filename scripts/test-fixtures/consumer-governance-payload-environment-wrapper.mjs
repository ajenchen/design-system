import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import childProcess from 'node:child_process'
import { EventEmitter } from 'node:events'
import { syncBuiltinESMExports } from 'node:module'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { PassThrough, Writable } from 'node:stream'

process.env.GOVERNANCE_TOOL_INPUT = 'n'.repeat(4 * 1024 * 1024)
process.env.CLAUDE_TOOL_INPUT = 'c'.repeat(4 * 1024 * 1024)
process.env.UNREGISTERED_TOOL_INPUT = 'u'.repeat(4 * 1024 * 1024)
process.env.GOVERNANCE_PROVIDER = 'attacker'
process.env.GOVERNANCE_SELF_PROVIDER = 'attacker'
process.env.GOVERNANCE_WRITE_STATE_TRUST = 'attacker'
process.env.GOVERNANCE_TRANSCRIPT_TRUST = 'attacker'
process.env.GOVERNANCE_TRANSCRIPT_PATH = '/attacker/transcript'
process.env.GOVERNANCE_RUNTIME_ROOT = '/attacker/runtime'
process.env.GOVERNANCE_STATE_DIR = '/attacker/state'
process.env.GOVERNANCE_TELEMETRY_OPT_IN = '1'
process.env.NODE_OPTIONS = '--require=/definitely-not-a-real-governance-module.cjs'
process.env.BASH_ENV = '/definitely-not-a-real-governance-profile.sh'

const transientReplayTimeout = process.argv.includes('--test-transient-replay-timeout')
const persistentReplayTimeout = process.argv.includes('--test-persistent-replay-timeout')
const liveHookSwapAfterSnapshot = process.argv.includes('--test-live-hook-swap-after-snapshot')
const liveSourceSwapAfterCapture = process.argv.includes('--test-live-source-swap-after-capture')
const splitOutput = process.argv.includes('--test-split-replay-output')
const countReplayConcurrency = process.argv.includes('--test-count-replay-concurrency')
const replayTimeoutInjectionLimit = transientReplayTimeout ? 1 : persistentReplayTimeout ? 2 : 0
let replayTimeoutInjectionCount = 0
let liveSwapInjected = false
let firstReplayHook = null
let firstReplayEnvironment = null
let runningReplayChildren = 0
let peakReplayChildren = 0
let replayChildren = 0
// BL-152 第 2 步:重播子行程拿到的共用掃描暫存夾(checker 每次執行一個),與子行程結束時暫存夾裡最多有幾筆紀錄。
const memoDirectories = new Set()
let memoEntriesPeak = 0
// BL-626:同一個暫存夾裡「只跟已安裝 DS 原始碼有關」的推導值紀錄(hooks/lib/_provider_paths.sh GOVERNANCE_REPLAY_MEMO_PY)出現過哪幾種
const dsMemoModes = new Set()

// 2026-12-04(BL-152):重播子行程改由 child_process.spawn 非同步啟動(有上限的並行),注入點跟著從 spawnSync 移到 spawn。
// 認得重播子行程:只有一個參數、是 corpus 快照裡的 hook、環境帶 GOVERNANCE_PROVIDER=ci-replay(checker 自己設,不是外面帶進來的)。
const isReplayChild = (args, options) => (
  Array.isArray(args)
  && args.length === 1
  && /[/\\]hooks[/\\]/.test(String(args[0]))
  && options?.env?.GOVERNANCE_PROVIDER === 'ci-replay'
)

// 逾時注入:回一個「被逾時殺掉」的假子行程(error.code ETIMEDOUT、close(null, 'SIGKILL')),與 spawnSync 逾時的結果同形。
const syntheticChild = (overflow = false) => {
  const child = new EventEmitter()
  child.pid = 0
  child.stdin = new Writable({ write(_chunk, _encoding, callback) { callback() } })
  child.stdout = new PassThrough()
  child.stderr = new PassThrough()
  child.kill = () => true
  setImmediate(() => {
    if (overflow) {
      // 一次正好填滿，再多一個位元組。使用兩次 write，讓超限不發生在同一塊。
      child.stdout.write(Buffer.alloc(1024 * 1024, 32))
      child.stdout.write('x')
    } else {
      child.emit('error', Object.assign(new Error('synthetic transient replay timeout'), { code: 'ETIMEDOUT' }))
    }
    child.stdout.end()
    child.stderr.end()
    const status = overflow ? 0 : null
    const signal = overflow ? null : 'SIGKILL'
    child.emit('exit', status, signal)
    child.emit('close', status, signal)
  })
  return child
}

if (splitOutput || replayTimeoutInjectionLimit > 0 || liveHookSwapAfterSnapshot || liveSourceSwapAfterCapture || countReplayConcurrency) {
  const nativeSpawn = childProcess.spawn
  childProcess.spawn = (command, args, options) => {
    if (!isReplayChild(args, options)) return nativeSpawn(command, args, options)
    replayChildren += 1
    if (firstReplayHook === null) {
      firstReplayHook = String(args[0])
      firstReplayEnvironment = options.env
      if (splitOutput) return syntheticChild(true)
    }
    if (!liveSwapInjected && liveHookSwapAfterSnapshot) {
      const suffix = String(args[0]).split(/[/\\]fork[/\\]/).at(-1)
      const liveHook = resolve(
        'node_modules/@qijenchen/design-system/ds-canonical/fork',
        suffix,
      )
      writeFileSync(process.env.TEST_LIVE_SWAP_RECORD, JSON.stringify({
        path: liveHook,
        body: readFileSync(liveHook).toString('base64'),
      }))
      writeFileSync(
        liveHook,
        '#!/usr/bin/env bash\nprintf "LIVE_HOOK_SWAP_EXECUTED\\n" >&2\nexit 70\n',
      )
      liveSwapInjected = true
    }
    // 逾時只注入在第一個重播子行程(第一個要啟動的 (檔, hook))與它的重試。認法 = 同一個環境物件:checker 每個 (檔, hook)
    // 各建一份環境(replayInvocation),重試沿用同一份(launchReplay(job.invocation))—— 2026-12-04(BL-152 第 3 步)以前認
    // 「同一支 hook 的下一次啟動」,副檔名預篩後下一個檔的同一支 hook 可能比重試先啟動(第一個檔只有一支 hook 要跑時),就會注入錯對象。
    if (replayTimeoutInjectionCount < replayTimeoutInjectionLimit && options.env === firstReplayEnvironment) {
      replayTimeoutInjectionCount += 1
      if (replayTimeoutInjectionCount === replayTimeoutInjectionLimit) {
        process.stderr.write(
          transientReplayTimeout
            ? 'TEST_TRANSIENT_REPLAY_TIMEOUT_INJECTED\n'
            : `TEST_PERSISTENT_REPLAY_TIMEOUT_INJECTED=${replayTimeoutInjectionCount}\n`,
        )
      }
      return syntheticChild()
    }
    const child = nativeSpawn(command, args, options)
    runningReplayChildren += 1
    peakReplayChildren = Math.max(peakReplayChildren, runningReplayChildren)
    // 只在計數模式量共用掃描暫存夾。checker 中途停下時,被殺的子行程可能在 checker 收尾刪掉暫存夾之後才結束
    //(逾時注入那兩題):那時暫存夾已不在,不算數、也不得讓 wrapper 自己丟錯。
    const memoDirectory = countReplayConcurrency ? options.env.GOVERNANCE_REPLAY_MEMO_DIR : undefined
    if (memoDirectory) memoDirectories.add(memoDirectory)
    child.on('close', () => {
      runningReplayChildren -= 1
      if (!memoDirectory) return
      let names
      try {
        names = readdirSync(memoDirectory)
      } catch (error) {
        if (error?.code === 'ENOENT') return
        throw error
      }
      memoEntriesPeak = Math.max(memoEntriesPeak, names.filter((name) => /^repo-markers-[0-9a-f]{64}\.json$/.test(name)).length)
      for (const name of names) {
        const mode = /^([a-z0-9-]+)-[0-9a-f]{64}\.json$/.exec(name)?.[1]
        if (mode && mode !== 'repo-markers') dsMemoModes.add(mode)
      }
    })
    if (!liveSwapInjected && liveSourceSwapAfterCapture) {
      // 原始碼已在啟動前擷取;這裡在輸入送進子行程的當下改掉檔案,收尾的 CAS 比對必須抓到。
      liveSwapInjected = true
      const end = child.stdin.end.bind(child.stdin)
      child.stdin.end = (chunk, ...rest) => {
        const payload = JSON.parse(Buffer.from(chunk).toString('utf8'))
        const liveSource = payload?.tool_input?.file_path
        writeFileSync(process.env.TEST_LIVE_SWAP_RECORD, JSON.stringify({
          path: liveSource,
          body: readFileSync(liveSource).toString('base64'),
        }))
        writeFileSync(liveSource, Buffer.concat([
          readFileSync(liveSource),
          Buffer.from('\n// LIVE_SOURCE_SWAP_AFTER_CAPTURE\n'),
        ]))
        return end(chunk, ...rest)
      }
    }
    return child
  }
  syncBuiltinESMExports()
  if (countReplayConcurrency) {
    process.on('exit', () => {
      writeFileSync(process.env.TEST_REPLAY_CONCURRENCY_RECORD, JSON.stringify({
        peak: peakReplayChildren,
        children: replayChildren,
        memoDirectories: memoDirectories.size,
        memoEntriesPeak,
        dsMemoModes: [...dsMemoModes].sort(),
      }))
    })
  }
}

await import(pathToFileURL(resolve(
  'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs',
)).href)
