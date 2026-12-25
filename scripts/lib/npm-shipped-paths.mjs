// npm `files` 的出貨判定(純函式;不讀 git、不讀檔、不碰網路)。
// 原本住在 scripts/tools/release-orchestrator.mjs(發版內容指紋 releaseContentDigest 用),0.1.0-beta.168 起搬到這裡:
// scripts/lib/shipped-token-files.mjs(fork / consumer 夾具放哪些 DS 原始碼)也要同一支判定,直接 import 發版主程式會把
// 整支會讀 git 歷史的程式拉進每個跑安裝準備的 job(setup-authority-governance → harness-registry → test-fork-governance →
// shipped-token-files),淺簽出的 job 因此被 infra/governance/test/ci-workflow-scope.test.mjs「簽出深度」判成讀歷史。
// 判定只住這裡;release-orchestrator.mjs 從這裡 import 並原名轉出(既有呼叫端不變)。

// npm 不管 `files` 寫什麼都會放進去的檔(npm 11.19.0 內建 npm-packlist 10.0.4 lib/index.js:288-293 的 strict 規則:
// package.json 在套件根;readme / copying / license / licence(`{,.*[^~$]}`)在每一個走得到的資料夾 —— 2026-12-05 與
// `npm pack --dry-run` 逐檔對照,src/**/README.md 六份也在 tarball 裡)。巢狀的一律當出貨(寧可多算,不漏算)。
export const NPM_ALWAYS_SHIPPED_ROOT = /^package\.json$/
export const NPM_ALWAYS_SHIPPED_ANY_DEPTH = /(?:^|\/)(?:readme|copying|license|licence)(?:\.[^/]*[^~$/])?$/i

/**
 * `files` 的一項 → 錨在套件根的 RegExp(npm-packlist 的判讀:點檔也算、比到資料夾 = 底下全部)。
 * 只認 `**` / `*` / `?` / `{a,b}`(這個 repo 的 `files` 用到的全部寫法);其他寫法(`[...]`、大括號裡再放萬用字元)回 null。
 */
export function npmFilesPatternRegExp(pattern) {
  const literal = (text) => text.replace(/[.+^$|()\\]/g, '\\$&')
  let source = ''
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index]
    if (char === '*') {
      if (pattern[index + 1] === '*') {
        if (pattern[index + 2] === '/') { source += '(?:.*/)?'; index += 2 } else { source += '.*'; index += 1 }
      } else source += '[^/]*'
    } else if (char === '?') {
      source += '[^/]'
    } else if (char === '{') {
      const end = pattern.indexOf('}', index)
      const inner = end < 0 ? '' : pattern.slice(index + 1, end)
      if (!inner || /[*?{[\]]/.test(inner)) return null
      source += `(?:${inner.split(',').map(literal).join('|')})`
      index = end
    } else if (char === '[' || char === ']' || char === '}') {
      return null
    } else {
      source += literal(char)
    }
  }
  return new RegExp(`^${source}(?:/.*)?$`)
}

/**
 * 某包的出貨判定(純函式):`files` 依序判,後面的覆蓋前面的(`!` 開頭 = 排除);沒有 `files` = 整包都出貨。
 * 回 (packageRelativePath) => boolean;`files` 有判讀不了的項目 → null。
 */
export function npmShippedPathMatcher(files) {
  if (files === undefined) return () => true
  if (!Array.isArray(files) || !files.every((item) => typeof item === 'string' && item.trim())) return null
  const rules = []
  for (const item of files) {
    const negated = item.startsWith('!')
    const body = (negated ? item.slice(1) : item).trim().replace(/^\.?\//, '').replace(/\/+$/, '')
    const pattern = body ? npmFilesPatternRegExp(body) : null
    if (!pattern) return null
    rules.push({ negated, pattern })
  }
  return (path) => {
    if (NPM_ALWAYS_SHIPPED_ROOT.test(path) || NPM_ALWAYS_SHIPPED_ANY_DEPTH.test(path)) return true
    let shipped = false
    for (const { negated, pattern } of rules) if (pattern.test(path)) shipped = !negated
    return shipped
  }
}

/**
 * 資料夾底下會不會有出貨的檔(純函式,只看 `files` 怎麼寫;不讀資料夾,呼叫端先確定它是資料夾)。
 * 整個資料夾出貨,或某一項(不含 `!`)點名更裡面的檔(`addons/ui-flow/flow.css` 之於 `addons`、`src/**` 底下的副檔名之於 `src/tokens`)。回傳規則同 npmShippedPathMatcher。
 */
export function npmShippedDirectoryMatcher(files) {
  const ships = npmShippedPathMatcher(files)
  if (!ships || files === undefined) return ships
  const reaching = files.filter((item) => !item.startsWith('!')).map((item) => item.trim().replace(/^\.?\//, '').split('/'))
  return (path) => ships(path) || reaching.some((pattern) => {
    for (const [index, segment] of path.split('/').entries()) {
      if (pattern[index] === '**') return true
      if (pattern[index] === undefined || !npmFilesPatternRegExp(pattern[index])?.test(segment)) return false
    }
    return true
  })
}
