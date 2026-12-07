// 給 user 的檢視頁(決策頁 / 查證頁 / 研究頁 / 基準圖審核頁)的「頁面 ↔ 機器算出的給看集合」判定 —— 唯一實作。
//
// 規則正本:packages/design-system/ds-canonical/skills/propose-options/SKILL.md「給 user 的決策頁」(本檔只做判定,不重述)。
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「已定案、只知會、過程紀錄一律不放。」 sha:7d590f3b5120
//
// 兩個呼叫端讀同一支:
//   - scripts/user-review-page.mjs —— 產生頁面骨架(只放「給看」的項目)、寫 manifest、--verify-page 驗頁
//   - check_review_page_publish.sh(PreToolUse,發布當下)—— 頁面裡的項目 id ⊆ manifest 的給看集合、骨架沒被改、ai-note 區塊裡沒有圖或連結;
//     沒有機器標記卻像檢視頁的頁 → 擋(手寫的檢視頁就是 2026-12-07 那次放了 8 項不該放的來源)。給 user 看的頁一律要帶標記,
//     「像不像檢視頁」只是沒帶標記時的攔截網,所以寧寬勿窄(錯擋 = 改由產生器出頁,不會漏給)。
//   受保護的發布路:claude-artifacts publish_version / publish_files / edit_version、Claude Docs batch / update / create。
//   不受保護(hook 掛不上或判不到內容):聊天回覆裡的圖與連結、推播、上傳素材(upload_asset)、Netlify 預覽連結本身 —— 見 scripts/user-review-page.mjs 檔頭。
//
// 頁面格式(由 scripts/user-review-page.mjs 產生,AI 只准改 ai-note 區塊裡的字):
//   <meta name="ds-review-page" content="v1;repo=<絕對路徑>;head=<40 碼 sha>;digest=<sha256>">
//   每一項 <section data-review-item="<id>"> … <!--ai-note:<id>-->(AI 補的說明)<!--/ai-note:<id>--> … </section>
//   digest = 把每個 ai-note 區塊的內容清空之後整頁的 sha256;manifest(<git-common-dir>/governance-runtime/review-page/manifest.json)
//   由產生器寫,存同一個 digest、給看的 id 清單與 head。
// 本檔只准用 node 內建模組(hook 執行面不保證有 node_modules)。

import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const REVIEW_PAGE_MARKER = 'ds-review-page'
export const REVIEW_PAGE_FORMAT = 'v1'
export const REVIEW_ITEM_ATTR = 'data-review-item'
export const MANIFEST_RELATIVE = 'governance-runtime/review-page/manifest.json'
/**
 * 沒帶標記時「像給 user 看 / 拍板的頁」的字(propose-options「給 user 的決策頁」第 4、5 點列的那幾種,加上 SKILL:153 自己用的
 * 確認頁 / 總覽頁、0.1.0-beta.160 那一頁的標題「發版前檢視」)。寧寬勿窄:錯擋的代價是改由產生器出頁。
 * 不收單獨的「檢視」:DS 自己的詞「月檢視 / 週檢視」(Calendar)會被誤擋;收「檢視頁 / 發版前檢視 / 給你檢視 / 請你檢視 / 要你檢視」。
 */
export const REVIEW_PAGE_WORDS = /檢視頁|發版前檢視|給你檢視|請你檢視|要你檢視|審視|決策頁|審核|查證|核對頁|對照頁|研究頁|確認頁|總覽頁|發版前|拍板|要你決定|要你看|要你確認|給你看|給你確認|請你看|請你確認|請確認|基準圖|可以改|改前改後|前後對照/
/** ai-note 區塊裡不准出現的東西:圖、連結、內嵌框、媒體(圖與連結只能由產生器放進骨架:--images / --preview)。 */
export const AI_NOTE_MEDIA = /<\s*(?:img|a|iframe|video|audio|picture|source|svg|object|embed|link|image|use)\b|\b(?:href|src|srcset|poster|data)\s*=|url\s*\(|https?:\/\/|data:[a-z]+\//i
/** 本 hook 判的發布工具;參數形狀照 claude-artifacts 的工具說明(publish_version.content / publish_files.files[].path / edit_version.edits[].new_text)。 */
export const PUBLISH_TOOLS = Object.freeze(['mcp__claude-artifacts__publish_version', 'mcp__claude-artifacts__publish_files', 'mcp__claude-artifacts__edit_version'])
/** Claude Docs 的寫入工具:文件不能當檢視頁(檢視頁只准由產生器出、以 artifact 發布),像檢視頁 → 擋。 */
export const DOCS_TOOLS = Object.freeze(['mcp__claude_ai_Claude_Docs__batch', 'mcp__claude_ai_Claude_Docs__update', 'mcp__claude_ai_Claude_Docs__create'])

const NOTE_BLOCK = /<!--ai-note:([^>]+?)-->[\s\S]*?<!--\/ai-note:\1-->/g
const NOTE_BODY = /<!--ai-note:([^>]+?)-->([\s\S]*?)<!--\/ai-note:\1-->/g
const sha256 = (text) => createHash('sha256').update(text).digest('hex')

/** 把每個 ai-note 區塊的內容清空(保留開關兩個記號)。 */
export const emptyAiNotes = (html) => String(html).replace(NOTE_BLOCK, (_, id) => `<!--ai-note:${id}--><!--/ai-note:${id}-->`)

/** 骨架指紋:清空 ai-note 之後、標記裡的 digest 欄位換成固定字之後的 sha256(digest 不能算到自己)。 */
export function skeletonDigest(html) {
  const blanked = emptyAiNotes(html).replace(/(<meta name="ds-review-page" content="[^"]*?;digest=)[0-9a-f]*(")/, '$1$2')
  // 檔尾換行不算骨架(`$(cat page.html)` 會吃掉它)
  return sha256(blanked.replace(/\s+$/, ''))
}

/** 讀頁面標記:{ format, repo, head, digest } 或 null。 */
export function parseMarker(html) {
  const m = /<meta name="ds-review-page" content="([^"]*)"/.exec(String(html))
  if (!m) return null
  const [format, ...pairs] = m[1].split(';')
  const out = { format }
  for (const pair of pairs) {
    const k = pair.indexOf('=')
    if (k > 0) out[pair.slice(0, k)] = pair.slice(k + 1)
  }
  return out
}

export const pageItemIds = (html) => [...String(html).matchAll(/data-review-item="([^"]+)"/g)].map((m) => m[1])

/**
 * 純函式:頁面對 manifest 的問題(空陣列 = 通過)。
 * manifest = { head, skeletonDigest, ids: [...] }(產生器寫的);currentHead = 產生頁面的那個 repo 現在的 HEAD(null = 讀不到)。
 */
export function pageProblems(html, manifest, { currentHead = null } = {}) {
  const marker = parseMarker(html)
  if (!marker) return ['頁面沒有 ds-review-page 機器標記 —— 檢視頁要由 scripts/user-review-page.mjs 產生,不手寫']
  const problems = []
  if (marker.format !== REVIEW_PAGE_FORMAT) problems.push(`標記格式「${marker.format}」不認得(只認 ${REVIEW_PAGE_FORMAT})`)
  if (!manifest) return [...problems, `找不到產生器寫的 manifest(${marker.repo ?? '?'} 的 <git-common-dir>/${MANIFEST_RELATIVE})—— 先跑 node scripts/user-review-page.mjs --page`]
  if (marker.head !== manifest.head) problems.push(`頁面標記的 head ${marker.head} 不是 manifest 的 ${manifest.head} —— 頁面是舊的,重新產生`)
  if (currentHead === null) problems.push('讀不到產生頁面那個 repo 現在的 HEAD(量不到不當成相同)')
  else if (currentHead !== manifest.head) problems.push(`manifest 是 ${manifest.head} 算的,repo 現在是 ${currentHead} —— 之後又有 commit,給看集合可能變了,重新產生`)
  const digest = skeletonDigest(html)
  if (marker.digest !== manifest.skeletonDigest || digest !== manifest.skeletonDigest) problems.push('頁面骨架跟產生器產出的不同 —— AI 只准改 <!--ai-note:…--> 區塊裡的字;要加 / 拿掉項目請改帳本理由後重新產生')
  const allowed = new Set(manifest.ids ?? [])
  const extra = pageItemIds(html).filter((id) => !allowed.has(id))
  if (extra.length) problems.push(`頁面多放了機器沒算進「給看」的項目:${[...new Set(extra)].join('、')}`)
  for (const [, id, body] of String(html).matchAll(NOTE_BODY)) {
    const hit = AI_NOTE_MEDIA.exec(body)
    if (hit) problems.push(`ai-note:${id} 區塊裡有圖或連結(「${hit[0]}」)—— 說明區塊只准放字;圖與連結由產生器放進骨架(--images / --preview)`)
  }
  return problems
}

/**
 * 純函式:從發布工具的參數取出要判的文字。回 { texts: [{ label, text }], unknownShape: 原因或 null }。
 * readFile(path) 讀 publish_files 指到的本機檔(null = 讀不到)。
 */
export function publishedTexts(toolName, input, readFile) {
  const texts = []
  const add = (label, text) => { if (typeof text === 'string' && text) texts.push({ label, text }) }
  if (!input || typeof input !== 'object') return { texts, unknownShape: 'tool_input 不是物件' }
  add('title', input.title)
  if (toolName === 'mcp__claude-artifacts__publish_version') {
    if (typeof input.content !== 'string') return { texts, unknownShape: 'publish_version 沒有字串 content' }
    add('content', input.content)
  } else if (toolName === 'mcp__claude-artifacts__publish_files') {
    if (!Array.isArray(input.files)) return { texts, unknownShape: 'publish_files 沒有 files 陣列' }
    for (const f of input.files) {
      if (!f || typeof f !== 'object') return { texts, unknownShape: 'publish_files.files 有不是物件的項目' }
      if (!/\.html?$/i.test(String(f.as ?? f.path ?? ''))) continue
      if (typeof f.path !== 'string') return { texts, unknownShape: `publish_files 的 ${f.as} 沒有本機 path(用 uri 發的頁判不到)` }
      const text = readFile(f.path)
      if (text === null) return { texts, unknownShape: `讀不到 ${f.path}` }
      add(f.as ?? f.path, text)
    }
  } else if (toolName === 'mcp__claude-artifacts__edit_version') {
    if (!Array.isArray(input.edits)) return { texts, unknownShape: 'edit_version 沒有 edits 陣列' }
    for (const [i, e] of input.edits.entries()) {
      if (!e || typeof e !== 'object' || typeof e.new_text !== 'string') return { texts, unknownShape: `edit_version.edits[${i}] 沒有字串 new_text` }
      add(`edits[${i}].new_text`, e.new_text)
      add(`edits[${i}].old_text`, e.old_text)
    }
  } else {
    return { texts, unknownShape: `不認得的工具 ${toolName}` }
  }
  return { texts, unknownShape: null }
}

/**
 * 純函式:發布動作要不要擋。回 { block: bool, message }。
 * deps = { readFile(path), readManifest(repo) → manifest|null, headOf(repo) → sha|null }
 */
/** 取出 tool_input 裡所有字串(Claude Docs 的參數是巢狀的區塊 / markdown,形狀不固定 —— 全部字串都看)。 */
export function allStrings(value, out = []) {
  if (typeof value === 'string') out.push(value)
  else if (Array.isArray(value)) for (const v of value) allStrings(v, out)
  else if (value && typeof value === 'object') for (const v of Object.values(value)) allStrings(v, out)
  return out
}

export function guardDecision(toolName, input, deps) {
  if (DOCS_TOOLS.includes(toolName)) {
    if (!input || typeof input !== 'object') return { block: true, message: `檢視頁發布檢查判不到 ${toolName} 的內容(tool_input 不是物件)—— 改 review-page-guard.mjs 的 guardDecision` }
    const all = allStrings(input).join('\n')
    const hit = all.match(REVIEW_PAGE_WORDS) ?? (all.includes(REVIEW_ITEM_ATTR) || all.includes('<!--ai-note:') ? [REVIEW_ITEM_ATTR] : null)
    if (!hit) return { block: false, message: '' }
    return { block: true, message: `Claude Docs 文件寫著「${hit[0]}」—— 給 user 看 / 拍板的內容不放 Docs:一律由 node scripts/user-review-page.mjs --page 產生、以 artifact 整頁發布(項目由機器從 PR 差異算,排除理由要驗得過)。規則正本 propose-options SKILL「給 user 的決策頁」。` }
  }
  if (!PUBLISH_TOOLS.includes(toolName)) return { block: false, message: '' }
  const { texts, unknownShape } = publishedTexts(toolName, input, deps.readFile)
  // 參數形狀不認得 = 判不到這一頁是不是檢視頁;量不到不當成沒有(M37 第八種形狀)→ 擋並指名要改的地方
  if (unknownShape) return { block: true, message: `檢視頁發布檢查判不到這次發布的內容(${unknownShape})。工具參數形狀變了 → 改 packages/design-system/ds-canonical/hooks/lib/review-page-guard.mjs 的 publishedTexts。` }
  const isEdit = toolName === 'mcp__claude-artifacts__edit_version'
  const all = texts.map((t) => t.text).join('\n')
  const hasMarker = all.includes(`name="${REVIEW_PAGE_MARKER}"`) || all.includes(REVIEW_ITEM_ATTR) || all.includes('<!--ai-note:')
  if (isEdit) {
    if (!hasMarker && !REVIEW_PAGE_WORDS.test(all)) return { block: false, message: '' }
    return { block: true, message: '檢視頁不用 edit_version 局部改:改帳本理由或 ai-note 說明後,重跑 node scripts/user-review-page.mjs --page 再用 publish_version / publish_files 整頁發布(局部改判不到整頁的項目集合)。' }
  }
  const pages = texts.filter((t) => t.label !== 'title')
  const marked = pages.filter((t) => parseMarker(t.text))
  if (!marked.length) {
    if (!REVIEW_PAGE_WORDS.test(all)) return { block: false, message: '' }
    const word = all.match(REVIEW_PAGE_WORDS)[0]
    return { block: true, message: `這頁寫著「${word}」卻不是機器產生的檢視頁。給 user 看 / 拍板的頁一律由 node scripts/user-review-page.mjs --page 產生(候選由 PR 差異算、排除理由要機器驗得過),AI 只補 ai-note 區塊的說明;規則正本 propose-options SKILL「給 user 的決策頁」。` }
  }
  const problems = []
  for (const page of marked) {
    const marker = parseMarker(page.text)
    const repo = marker.repo && isAbsolute(marker.repo) ? marker.repo : null
    if (!repo) { problems.push(`${page.label}:標記沒有絕對路徑 repo`); continue }
    const manifest = deps.readManifest(repo)
    for (const p of pageProblems(page.text, manifest, { currentHead: deps.headOf(repo) })) problems.push(`${page.label}:${p}`)
  }
  return problems.length
    ? { block: true, message: `檢視頁發布檢查沒過:\n- ${problems.join('\n- ')}` }
    : { block: false, message: '' }
}

// ── 執行面(hook)───────────────────────────────────────────────────────────────
const git = (repo, args) => {
  const r = spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8' })
  return r.status === 0 ? r.stdout.trim() : null
}
export function manifestPath(repo) {
  const common = git(repo, ['rev-parse', '--path-format=absolute', '--git-common-dir'])
  return common ? join(common, MANIFEST_RELATIVE) : null
}
const defaultDeps = {
  readFile: (p) => { try { return readFileSync(p, 'utf8') } catch { return null } },
  readManifest: (repo) => {
    const p = manifestPath(repo)
    if (!p || !existsSync(p)) return null
    try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return null }
  },
  headOf: (repo) => git(repo, ['rev-parse', 'HEAD']),
}

// 比 realpath 不比字面路徑:經 symlink(macOS /tmp → /private/tmp)呼叫時字面不等,main 會靜默不跑、結束碼 0 —— 那是假綠
const isMain = (() => { try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false } })()
// digest <html>:印出骨架指紋(hook 測試用它組夾具頁,不另抄一份算法)
if (isMain && process.argv[2] === 'digest') {
  process.stdout.write(`${skeletonDigest(readFileSync(process.argv[3], 'utf8'))}\n`)
  process.exit(0)
}
if (isMain && process.argv[2] === 'hook') {
  let payload
  try { payload = JSON.parse(readFileSync(0, 'utf8')) } catch (e) {
    process.stderr.write(`檢視頁發布檢查讀不到 hook 輸入(${e.message})—— 量不到不當成通過\n`)
    process.exit(2)
  }
  const { block, message } = guardDecision(payload?.tool_name ?? '', payload?.tool_input, defaultDeps)
  if (block) { process.stderr.write(`${message}\n`); process.exit(2) }
  process.exit(0)
}
