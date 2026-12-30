/**
 * 判定程式寫得出、判定表卻沒有一列走到的理由(BL-1506):程式裡(註解不算)的每一段中文,都要在 said(判定表各列真的得到的理由)裡出現過。
 * 新加一條判定而沒有補列 → 它的理由沒人說過 → 回傳非空。只讀文字,不執行、不改那支程式;不寫中文理由的分支看不到,那些靠各測試的 GUARDS。
 * allow = 本來就不會變成理由的那幾段(呼叫端逐段寫明為什麼);allow 裡有已經不在程式裡的 → 也回傳,免得留著擋住以後的。
 */
import { readFileSync } from 'node:fs'
import { maskComments } from './source-comments.mjs'

export function unsaidReasons(path, said, allow = []) {
  const runs = [...new Set(maskComments(readFileSync(path, 'utf8'), { path }).match(/[\u4e00-\u9fff]+/g) ?? [])]
  return [...runs.filter((text) => !allow.includes(text) && !said.some((why) => why.includes(text))), ...allow.filter((text) => !runs.includes(text)).map((text) => `(不在程式裡了)${text}`)]
}
