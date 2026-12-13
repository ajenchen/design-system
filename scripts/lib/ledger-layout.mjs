// 變更帳本(packages/design-system/ds-changes.json)的寫回排版 —— 唯一寫法(BL-321,0.1.0-beta.162)。
//
// 讀法住 packages/design-system/tools/changes/ledger.mjs(隨 npm 出貨);寫回只在 DS 作者端,所以住這裡。
// 排版:最上層($comment、releases)照原樣;每一節展開,節裡每一段一行一條(條目是單行 JSON.stringify),空段寫 []。
// 只重排「最後一節」(下一版):已發布的節逐位元不改(內容由 scripts/gates/static/public-surface-invariant.mjs 對上一個發布 tag 驗),
// 而且它們的舊排版不一定是這一套(例:0.1.0-beta.156 的 "changes": [ 換行 ])。
//
// 為什麼要一支共用的(2026-12-08,b162 合回點):協調者手動修帳本時用 JSON.stringify(…, null, 2) 整份重寫,
// 一條一行的排版被展開成約 12k 行的 diff;合回工具(scripts/gates/static/merge-point.mjs)與人工修補都改呼叫這裡:
//   - 程式改帳本:writeLedgerRelease(repoRoot, version, section)
//   - 手動改壞排版之後:node scripts/gates/static/merge-point.mjs --format-ledger(前面各節取回 HEAD 的原文,只重排最後一節)
// 排版有沒有照這一套:lastReleaseLayoutProblems(由 scripts/gates/static/public-surface-invariant.mjs 在 CI 驗)。
// 本檔只用 node 內建模組。

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

export const LEDGER_PATH = 'packages/design-system/ds-changes.json'
const TAIL = '\n  }\n}\n'

/** 一節的文字(不含前後的逗號與換行)。節裡各段的順序照 section 物件的鍵順序。純函式。 */
export function renderReleaseBlock(version, section) {
  const lines = Object.entries(section).map(([name, list]) => {
    if (!Array.isArray(list)) throw new Error(`releases["${version}"].${name} 不是陣列`)
    return `      ${JSON.stringify(name)}: ` + (list.length ? `[\n${list.map((entry) => `        ${JSON.stringify(entry)}`).join(',\n')}\n      ]` : '[]')
  })
  return `    ${JSON.stringify(version)}: {\n${lines.join(',\n')}\n    }`
}

/** 最後一節在文字裡的起點(換行符的位置);找不到回 -1。 */
function lastBlockStart(text, version) {
  return text.lastIndexOf(`\n    ${JSON.stringify(version)}: {`)
}

/**
 * 把 releases[version] 換成 section(或接在最後),回傳新的全文。version 已存在時必須是最後一節。
 * 前面的文字逐位元不動;寫完後解析結果必須等於「原本的帳本 + 這一節」,否則丟錯(排版程式有錯就不寫)。純函式。
 */
export function replaceLastRelease(text, version, section) {
  const doc = JSON.parse(text)
  const versions = Object.keys(doc.releases)
  const exists = Object.hasOwn(doc.releases, version)
  let prefix
  if (exists) {
    if (versions.at(-1) !== version) throw new Error(`帳本 releases["${version}"] 不是最後一節 —— 只能改最後一節(已發布的節不改)`)
    const at = lastBlockStart(text, version)
    if (at < 0) throw new Error(`帳本找不到 releases["${version}"] 那一節的開頭(排版不是每節展開)`)
    prefix = text.slice(0, at)
  } else {
    if (!text.endsWith(`\n    }${TAIL}`)) throw new Error('帳本結尾不是預期的排版(每節展開、最後一節後接兩層收尾)')
    prefix = `${text.slice(0, -TAIL.length)},`
  }
  const out = `${prefix}\n${renderReleaseBlock(version, section)}${TAIL}`
  const parsed = JSON.parse(out)
  const expected = { ...doc, releases: { ...doc.releases, [version]: section } }
  if (!isDeepStrictEqual(parsed, expected)) throw new Error('帳本重排後解析結果跟預期不同(排版程式有錯)')
  if (JSON.stringify(Object.keys(parsed.releases)) !== JSON.stringify(Object.keys(expected.releases))) throw new Error('帳本重排後節的順序變了')
  return out
}

/** 寫回 releases[version](只動最後一節)。程式改帳本一律走這支。 */
export function writeLedgerRelease(repoRoot, version, section) {
  const path = join(repoRoot, LEDGER_PATH)
  const out = replaceLastRelease(readFileSync(path, 'utf8'), version, section)
  writeFileSync(path, out)
  return out
}

/**
 * 最後一節的排版問題(空 = 符合)。只看最後一節:它的文字必須等於 renderReleaseBlock 的輸出,而且後面只接收尾。純函式。
 * 錨:整份 JSON.stringify(…, null, 2) 重寫 → 最後一節的條目被展開成多行 → 紅。
 */
export function lastReleaseLayoutProblems(text) {
  let doc
  try { doc = JSON.parse(text) } catch (error) { return [`${LEDGER_PATH} 不是合法 JSON:${error.message}`] }
  const version = Object.keys(doc.releases ?? {}).at(-1)
  if (!version) return []
  const at = lastBlockStart(text, version)
  const want = `\n${renderReleaseBlock(version, doc.releases[version])}${TAIL}`
  if (at < 0 || text.slice(at) !== want) {
    return [`${LEDGER_PATH} releases["${version}"] 的排版不是共用寫回函式的輸出(每段一行一條)—— 別用 JSON.stringify 整份重寫;改完跑 node scripts/gates/static/merge-point.mjs --format-ledger 重排(scripts/lib/ledger-layout.mjs)`]
  }
  return []
}

/**
 * 修排版:前面各節(最後一節以外)內容跟 baseText 一樣時,前段逐位元取回 baseText 的原文,最後一節照共用排版重寫。純函式。
 * baseText = 改壞之前的帳本(通常是 HEAD 的那一份)。前面的節內容不同 → 丟錯(不是排版問題,要先查是誰改了已發布的節)。
 */
export function formatLedgerText(text, baseText) {
  const doc = JSON.parse(text)
  const base = JSON.parse(baseText)
  const versions = Object.keys(doc.releases)
  const last = versions.at(-1)
  const earlier = versions.slice(0, -1)
  const baseVersions = Object.keys(base.releases)
  for (const v of earlier) {
    if (!isDeepStrictEqual(doc.releases[v], base.releases[v])) throw new Error(`releases["${v}"] 跟基準的內容不同 —— 只有最後一節可以改,前面的節要先還原`)
  }
  const { releases: _r, ...top } = doc
  const { releases: _b, ...baseTop } = base
  if (!isDeepStrictEqual(top, baseTop)) throw new Error('帳本最上層($comment 等)跟基準不同 —— 這支只重排最後一節')
  // 基準的節 = earlier,或 earlier + last(基準已有下一版那一節):兩種都由 replaceLastRelease 換掉 / 接上最後一節
  const extra = baseVersions.filter((v) => !earlier.includes(v))
  if (baseVersions.slice(0, earlier.length).join('\n') !== earlier.join('\n') || extra.length > 1 || (extra.length === 1 && extra[0] !== last)) {
    throw new Error(`基準的節(最後是 ${baseVersions.at(-1)})對不上現在的節(最後是 ${last})—— 兩份帳本不是同一條線`)
  }
  const out = replaceLastRelease(baseText, last, doc.releases[last])
  if (!isDeepStrictEqual(JSON.parse(out), doc)) throw new Error('重排後的解析結果跟現在的帳本不同(排版程式有錯)')
  return out
}
