/**
 * 豁免標記只認註解記號後面緊接的那一個(BL-289)—— CI 閘這一側的讀法。
 * 正規式不另寫:讀寫入檢查用的那一條(ds-canonical/hooks/lib/_hook_integrity.sh GOVERNANCE_REAL_MARKER_RE),兩邊答案永遠相同。
 * 算標記:// /* {/* <!-- # 後面緊接的,或註解續行行首(可有 *)的;說明文字、字串、正則裡提到的不算。
 *
 * realMarkers(text):原樣印回,只把不算的標記第一個字換成空白(行號、欄位不變)→ 各閘原本的比對式照用。
 * 沒有 @ 的家族(`any-allow: …`)同一個判法。
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HOOK_LIB = resolve(dirname(fileURLToPath(import.meta.url)), '../../packages/design-system/ds-canonical/hooks/lib/_hook_integrity.sh')
const source = readFileSync(HOOK_LIB, 'utf8').match(/^GOVERNANCE_REAL_MARKER_RE='(.*)'$/m)?.[1]
if (!source) throw new Error(`讀不到豁免標記的正規式(${HOOK_LIB} GOVERNANCE_REAL_MARKER_RE)`)
const REAL = new RegExp(source, 'y')
const MENTION = /@?(?<![\w-])(?:[a-z][a-z0-9]*-)+(?:allow|ok|skip|rationale|exempt(?:-next)?|pair)(?![\w-])/g

function starts(line) {
  const at = new Set()
  REAL.lastIndex = 0
  for (let match; (match = REAL.exec(line)); ) {
    const from = match.index + match[0].length - match[1].length
    for (const mark of match[1].matchAll(/@/g)) at.add(from + mark.index)
  }
  return at
}

export function realMarkers(text) {
  return text.split('\n').map((line) => line.replace(MENTION, (name, index) => {
    const real = name[0] === '@' ? starts(line) : starts(`${line.slice(0, index)}@${line.slice(index)}`)
    return real.has(index) ? name : ` ${name.slice(1)}`
  })).join('\n')
}
