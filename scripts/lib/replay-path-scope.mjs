// scripts/lib/replay-path-scope.mjs — 重播 hook 的「看哪些副檔名」宣告(BL-152 第 3 步:副檔名預篩 + 涵蓋不變式)
//
// 每支會被 CI 重播的 hook 在自己的原始碼裡寫一次宣告,緊接著下一行就是**照宣告產生的**提早結束條件:
//   bash:   # @replay-path-suffixes: .ts .tsx
//           case "$FILE_PATH" in *.ts|*.tsx) ;; *) exit 0 ;; esac
//   python: # @replay-path-suffixes: .ts .tsx
//           REPLAY_PATH_SUFFIXES = (".ts", ".tsx")   ← 判斷要不要看這個路徑的那一行用它(.endswith(REPLAY_PATH_SUFFIXES))
// build-fork-governance.mjs 用 parseReplayPathScope 讀出宣告寫進 fork manifest 的 ciReplay[].pathSuffixes;
// governance-check.mjs 只對副檔名相符的 (檔, hook) 啟動子行程。宣告與提早結束條件是同一份字(下一行必須逐字等於照宣告產生的那一行),
// 所以「宣告少一個副檔名」= hook 自己也不看那個副檔名;要讓 hook 多看一種檔,就得改這一行 —— 改了宣告就跟著變。
// 解析失敗一律丟錯(build 失敗 → governance:check 紅),不回傳「全部都看」之類的預設值。
//
// 內容預篩(BL-626,可省略):hook 的規則只在內容有某幾個字時才可能成立,就在讀到要判的內容之後再宣告一次,同一套「下一行逐字等於」的規矩:
//   bash:   # @replay-content-any: DialogBody SheetBody
//           case "$CONTENT" in *'DialogBody'*|*'SheetBody'*) ;; *) exit 0 ;; esac
//   python: # @replay-content-any: explorations/
//           REPLAY_CONTENT_ANY = ("explorations/",)   ← 判內容前恰好用一次 any(word in content for word in REPLAY_CONTENT_ANY)
// 宣告寫進 ciReplay[].contentAny(沒宣告 = null);整份檔一個字都沒有時 checker 不啟動子行程 —— hook 自己也在同一行 exit 0。

export const REPLAY_PATH_SCOPE_MARKER = '# @replay-path-suffixes:'
// 路徑結尾:副檔名(.tsx / .stories.tsx),或檔名結尾 + 副檔名(token-registry.json —— hook 只看某一個 .json 檔時,
// 只能寫 .json 就會把每個 .json 都拉進來;BL-506)。不收 / 與萬用字元:判定一律是「路徑以它結尾」(endsWith / bash *<suffix>)。
// scripts/governance-check.mjs(與它生成的 fork/consumer/governance-check.mjs)的 replayPathSuffixPattern 是同一條手抄:出貨的檢查器要獨立、
// 不 import repo 腳本;兩份字串與旗標相等由 scripts/tests/lib/test-replay-path-scope.mjs 對(不同 → 指名紅)。
export const SUFFIX_PATTERN = /^[A-Za-z0-9_-]*\.[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*$/
export const REPLAY_CONTENT_SCOPE_MARKER = '# @replay-content-any:'
// 內容字面:可列印 ASCII 加全形破折號(空值寫死的那個字面),不含空白(分隔用)與反斜線;單引號在 bash 那一行寫成 '\''。手抄規矩同上(replayContentWordPattern)。
export const CONTENT_WORD_PATTERN = /^(?:[!-[\]-~]|—)+$/
const BASH_VARIABLE = /^[A-Za-z_][A-Za-z0-9_]*$/

/** bash 提早結束條件的唯一寫法(宣告的下一行必須逐字等於它)。 */
export function bashReplayPathGate(variable, suffixes) {
  if (!BASH_VARIABLE.test(variable || '')) throw new Error(`replay path gate variable is invalid:${variable}`)
  return `case "$${variable}" in ${suffixes.map((suffix) => `*${suffix}`).join('|')}) ;; *) exit 0 ;; esac`
}

/** python 宣告常數的唯一寫法。 */
export function pythonReplayPathConstant(suffixes) {
  return `REPLAY_PATH_SUFFIXES = (${suffixes.map((suffix) => JSON.stringify(suffix)).join(', ')}${suffixes.length === 1 ? ',' : ''})`
}

/** bash 內容預篩的唯一寫法(宣告的下一行必須逐字等於它)。 */
export function bashReplayContentGate(variable, words) {
  if (!BASH_VARIABLE.test(variable || '')) throw new Error(`replay content gate variable is invalid:${variable}`)
  return `case "$${variable}" in ${words.map((word) => `*'${word.replaceAll("'", `'\\''`)}'*`).join('|')}) ;; *) exit 0 ;; esac`
}

/** python 內容預篩常數的唯一寫法。 */
export function pythonReplayContentConstant(words) {
  return `REPLAY_CONTENT_ANY = (${words.map((word) => JSON.stringify(word)).join(', ')}${words.length === 1 ? ',' : ''})`
}

/** 讀出一支重播 hook 的內容預篩宣告;沒有宣告 → null。宣告至多一行、在副檔名宣告之後、第 0 欄,下一行逐字等於照宣告產生的那一行。 */
function parseReplayContentScope(source, lines, pathScopeAt, { label, kind }) {
  const declarations = lines.flatMap((line, index) => line.trimStart().startsWith(REPLAY_CONTENT_SCOPE_MARKER) ? [index] : [])
  if (!declarations.length) return null
  if (declarations.length !== 1) throw new Error(`${label}: ${REPLAY_CONTENT_SCOPE_MARKER} 至多一行(實際 ${declarations.length} 行)`)
  const at = declarations[0]
  if (!lines[at].startsWith(REPLAY_CONTENT_SCOPE_MARKER)) throw new Error(`${label}:${at + 1} @replay-content-any 必須寫在第 0 欄(頂層)`)
  if (at < pathScopeAt) throw new Error(`${label}:${at + 1} @replay-content-any 必須寫在 @replay-path-suffixes 之後`)
  const words = lines[at].slice(REPLAY_CONTENT_SCOPE_MARKER.length).trim().split(/\s+/).filter(Boolean)
  if (!words.length) throw new Error(`${label}:${at + 1} @replay-content-any 沒有列任何字`)
  for (const word of words) {
    if (!CONTENT_WORD_PATTERN.test(word)) throw new Error(`${label}:${at + 1} @replay-content-any 的「${word}」不是可列印的字面(收 ASCII 與全形破折號,不收反斜線)`)
  }
  if (new Set(words).size !== words.length) throw new Error(`${label}:${at + 1} @replay-content-any 有重複的字`)
  const next = lines[at + 1] ?? ''
  if (kind === 'bash') {
    const match = next.match(/^case "\$([A-Za-z_][A-Za-z0-9_]*)" in /)
    const expected = match ? bashReplayContentGate(match[1], words) : null
    if (next !== expected) throw new Error(`${label}:${at + 2} 宣告的下一行必須是照宣告產生的內容預篩:${expected || 'case "$<內容變數>" in …) ;; *) exit 0 ;; esac'};實際「${next}」`)
    return words
  }
  const expected = pythonReplayContentConstant(words)
  if (next !== expected) throw new Error(`${label}:${at + 2} 宣告的下一行必須是「${expected}」;實際「${next}」`)
  const uses = source.split('any(word in content for word in REPLAY_CONTENT_ANY)').length - 1
  if (uses !== 1) throw new Error(`${label}: 判內容前必須恰好用一次 any(word in content for word in REPLAY_CONTENT_ANY)(實際 ${uses} 次)`)
  return words
}

function parseSuffixes(text, label) {
  const suffixes = text.trim().split(/\s+/).filter(Boolean)
  if (!suffixes.length) throw new Error(`${label}: @replay-path-suffixes 沒有列任何副檔名`)
  for (const suffix of suffixes) {
    if (!SUFFIX_PATTERN.test(suffix)) throw new Error(`${label}: @replay-path-suffixes 的「${suffix}」不是路徑結尾(要像 .tsx / .stories.tsx / token-registry.json)`)
  }
  if (new Set(suffixes).size !== suffixes.length) throw new Error(`${label}: @replay-path-suffixes 有重複的副檔名`)
  return suffixes
}

/**
 * 讀出一支重播 hook 的副檔名宣告。kind = 'bash' | 'python'(依 hook 的直譯器)。
 * 規則:恰好一行宣告、寫在第 0 欄(頂層,每次執行都會走到);下一行逐字等於照宣告產生的提早結束條件。
 * python 另外要有恰好一處 `.endswith(REPLAY_PATH_SUFFIXES)`(判斷要不要看路徑的那一行真的用這份宣告)。
 * contentAny = 內容預篩宣告的字(沒宣告 = null)。
 */
export function parseReplayPathScope(source, { file, kind }) {
  const label = file || '<hook>'
  if (kind !== 'bash' && kind !== 'python') throw new Error(`${label}: 不認得的 hook 種類 ${kind}`)
  const lines = String(source).split('\n')
  const declarations = []
  lines.forEach((line, index) => {
    if (line.trimStart().startsWith(REPLAY_PATH_SCOPE_MARKER)) declarations.push(index)
  })
  if (declarations.length !== 1) {
    throw new Error(`${label}: 重播 hook 必須恰好有一行 ${REPLAY_PATH_SCOPE_MARKER}(實際 ${declarations.length} 行)`)
  }
  const at = declarations[0]
  if (!lines[at].startsWith(REPLAY_PATH_SCOPE_MARKER)) throw new Error(`${label}:${at + 1} @replay-path-suffixes 必須寫在第 0 欄(頂層)`)
  const suffixes = parseSuffixes(lines[at].slice(REPLAY_PATH_SCOPE_MARKER.length), `${label}:${at + 1}`)
  const contentAny = parseReplayContentScope(String(source), lines, at, { label, kind })
  const next = lines[at + 1] ?? ''
  if (kind === 'bash') {
    const match = next.match(/^case "\$([A-Za-z_][A-Za-z0-9_]*)" in /)
    const expected = match ? bashReplayPathGate(match[1], suffixes) : null
    if (next !== expected) {
      throw new Error(`${label}:${at + 2} 宣告的下一行必須是照宣告產生的提早結束條件:${expected || 'case "$<路徑變數>" in …) ;; *) exit 0 ;; esac'};實際「${next}」`)
    }
    return { suffixes, variable: match[1], contentAny }
  }
  const expected = pythonReplayPathConstant(suffixes)
  if (next !== expected) throw new Error(`${label}:${at + 2} 宣告的下一行必須是「${expected}」;實際「${next}」`)
  const uses = String(source).split('.endswith(REPLAY_PATH_SUFFIXES)').length - 1
  if (uses !== 1) throw new Error(`${label}: 判斷要不要看路徑的那一行必須恰好用一次 .endswith(REPLAY_PATH_SUFFIXES)(實際 ${uses} 次)`)
  return { suffixes, variable: null, contentAny }
}

/** checker 的預篩判定(與 hook 提早結束條件同義:路徑以任一宣告副檔名結尾)。 */
export function replayPathInScope(path, suffixes) {
  return suffixes.some((suffix) => String(path).endsWith(suffix))
}

/** checker 的內容預篩判定(與 hook 那一行同義:內容含任一宣告字;沒宣告 = 一律看)。 */
export function replayContentInScope(body, contentAny) {
  return contentAny === null || contentAny.some((word) => body.includes(word))
}
