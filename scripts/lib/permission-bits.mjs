// 測試要「權限位元擋得住」的情境時,以 root 跑也要成立(0.1.0-beta.168,BL-055 夜間測試在雲端以 root 跑的那一輪查出)。
//
// 為什麼要這一支:雲端工作階段就是以 root 跑。root 帶著 CAP_DAC_OVERRIDE / CAP_DAC_READ_SEARCH,0444 的檔照寫、0555 的目錄照刪,
// 用 chmod 造「寫不進去」的測試在 root 底下情境根本沒造出來 —— 不是紅錯地方,就是只好略過。
//
// 做法:setpriv 把這兩項從 bounding set 拿掉再 exec。帳號不變(還是 root,讀得到自己擁有的 repo,哪怕上層是 0700),
// 但權限位元對它的約束跟一般使用者一樣。非 root 本來就受約束,原樣執行。
//
// 判斷的是「寫不寫得進唯讀檔」本身,不看帳號是不是 0(容器可以把 root 的這兩項拿掉;反過來,非 0 的帳號也可能帶著)。
// 造不出來(沒有 setpriv、沒有 CAP_SETPCAP)→ 丟錯,測試紅並寫是量不到;不略過、不當成通過。

import { spawnSync } from 'node:child_process'
import { chmodSync, closeSync, mkdtempSync, openSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DROP_DAC = Object.freeze(['--bounding-set', '-dac_override,-dac_read_search', '--'])

/** 給 callback 一個自己擁有、0444 的暫存檔。 */
function withReadOnlyFile(callback) {
  const dir = mkdtempSync(join(tmpdir(), 'permission-bits-'))
  try {
    const file = join(dir, 'read-only')
    writeFileSync(file, 'x')
    chmodSync(file, 0o444)
    return callback(file)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** 權限位元擋得住這個行程嗎(false = 帶著 CAP_DAC_OVERRIDE 之類的能力,一般就是 root)。 */
export function permissionBitsBind() {
  return withReadOnlyFile((file) => {
    try { closeSync(openSync(file, 'r+')); return false } catch (error) {
      if (error?.code === 'EACCES' || error?.code === 'EPERM') return true
      throw error
    }
  })
}

/** 前面要加的指令:一般使用者是空的;root 是 setpriv,而且先實際寫一次唯讀檔證明真的擋得住。 */
function bindingPrefix() {
  if (permissionBitsBind()) return []
  const proof = withReadOnlyFile((file) => spawnSync('setpriv', [...DROP_DAC, '/bin/sh', '-c', '{ printf y >> "$1"; } 2>/dev/null && echo wrote || echo denied', 'sh', file], { encoding: 'utf8' }))
  if (proof.status !== 0 || proof.stdout.trim() !== 'denied') {
    throw new Error(`量不到:這個行程略過權限位元(一般是 root),而 setpriv 拿不掉那項能力 —— ${proof.error?.message ?? (proof.stderr.trim() || proof.stdout.trim())}。裝 util-linux 的 setpriv,或改用一般使用者跑`)
  }
  return ['setpriv', ...DROP_DAC]
}

/**
 * 在「權限位元擋得住」的行程裡跑一支 Node 腳本,回傳同 spawnSync。
 *
 * 只跑 Node,而且腳本要寫明:測試檔啟動什麼程式由 infra/governance/lib/harness-source-inventory.mjs 逐檔審(執行檔寫死、Node 不准帶
 * --eval 這類動態程式碼),它審得到呼叫端寫的 { command: process.execPath, args },審不到這支匯入檔裡面。能跑任意指令的包裝
 * 會像 /usr/bin/env 一樣把真正跑的程式藏起來,所以同一個保證在這裡再擋一次:執行檔不是 Node、`--` 之前有測試選項以外的東西、
 * `--` 後面不是絕對路徑、要求走 shell → 丟錯,不跑。
 */
export function runNodeWherePermissionBitsBind({ command, args, ...options }) {
  const separator = args.indexOf('--')
  if (command !== process.execPath
    || options.shell
    || separator < 0
    || !args.slice(0, separator).every((option) => /^--test-(?:name-pattern|reporter)=/.test(option))
    || !isAbsolute(args[separator + 1] ?? '')) {
    throw new Error(`permission-bits 只跑 Node、而且要寫成 [測試選項…, '--', 腳本的絕對路徑, …]:${JSON.stringify([command, ...args])}`)
  }
  const [executable, ...argv] = [...bindingPrefix(), process.execPath, ...args]
  return spawnSync(executable, argv, { encoding: 'utf8', ...options })
}

/**
 * node:test 的一則整則靠權限位元造情境時用:擋得住(一般使用者)→ 回 false,呼叫端照常往下跑;
 * 擋不住(root)→ 同一則在擋得住的子行程裡跑完,回 true,呼叫端直接 return。子行程紅、或沒有真的跑到那一則 → 丟錯。
 */
export function ranWherePermissionBitsBind(testFileUrl, namePattern) {
  if (permissionBitsBind()) return false
  const { NODE_TEST_CONTEXT: _outerRunner, ...env } = process.env
  const child = runNodeWherePermissionBitsBind({
    command: process.execPath,
    args: ['--test-reporter=tap', `--test-name-pattern=${namePattern}`, '--', fileURLToPath(testFileUrl)],
    env,
  })
  if (child.status !== 0 || !/^# pass 1$/m.test(child.stdout)) {
    throw new Error(`子行程(權限位元擋得住)沒有通過或沒有跑到「${namePattern}」這一則(結束碼 ${child.status}):${child.stdout}${child.stderr}`)
  }
  return true
}
