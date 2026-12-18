/**
 * token 分類表的位置與查法(純常數 + 純函式,不讀檔):token-creation-invariant(閘本體)與只要「查一個名字落在哪一列」的
 * 腳本(token-twin-invariant、test-density-subtree-token-parity)共用這一份。
 *
 * 為什麼從閘本體搬出來(BL-340「閘的輸入縮到真的讀的」,0.1.0-beta.167):依改動選 job 把「腳本 import 到的每個檔」寫出的路徑都當成那支腳本讀的範圍。
 * 瀏覽器那兩支原本為了這三個常數 / 一個函式 import 整支 token-creation-invariant,連帶把它 C11 掃的
 * ds-canonical 整個資料夾算進 verify-browser-field-dialog-steps / verify-browser-layout 的範圍 —— 改任何治理文件都選到這兩個 job,
 * 但兩支腳本實際只讀 DS 原始碼與分類表。查法本身沒變,只換住處;閘本體照舊 re-export,既有 import 不必改。
 */

/** DS 原始碼根(相對 repo 根) */
export const DS_ROOT = 'packages/design-system/src'
/** 分類表(給機器讀的唯一一份;原則見 token-system.spec.md「三類 / 三題 / 三條規則」) */
export const REGISTRY_PATH = `${DS_ROOT}/tokens/token-registry.json`

/** 分類表的一列是不是「名字開頭」列(以 - 或 _ 結尾) */
export const isPrefixRow = (r) => r.match.endsWith('-') || r.match.endsWith('_')

/** 一個名字在分類表裡最長吻合的那幾列(同長度並列時全回,由呼叫端判衝突) */
export function lookup(rows, name) {
  let best = [], len = -1
  for (const r of rows) {
    if (!(isPrefixRow(r) ? name.startsWith(r.match) : name === r.match)) continue
    if (r.match.length > len) { best = [r]; len = r.match.length } else if (r.match.length === len) best.push(r)
  }
  return best
}
