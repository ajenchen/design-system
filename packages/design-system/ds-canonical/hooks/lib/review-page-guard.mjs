// 給 user 的檢視頁(決策頁 / 查證頁 / 研究頁 / 基準圖審核頁)的「頁面 ↔ 機器算出的給看集合」判定 —— 唯一實作。
//
// 規則正本:packages/design-system/ds-canonical/skills/propose-options/SKILL.md「給 user 的決策頁」(本檔只做判定,不重述)。
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#user 看過的頁要改就出新的成品(原 Sub-rule 10) 「例外:他正在看的那一頁,已定案的題在原頁拿掉(下面「給 user 的決策頁」),只准拿掉題目,留下的題目一字不改(標題裡的件數照改)。」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#user 看過的頁要改就出新的成品(原 Sub-rule 10) 「拿掉定案的題(DS repo 專用):重跑產生器時加 `--removes-from=<上一份頁檔> --same-url=<那一頁的網址>`,再帶同一個網址發布;多一題、改到內容,或題目以外的字多了(件數除外),產生器不出頁、發布時也擋。」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「內容只有兩類」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「只知會、過程紀錄一律不放」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「需要 user 用眼睛判斷的東西(前後圖、要說「可以改」的基準圖、預覽站)」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「這幾種頁與檢視頁同樣由 `node scripts/gates/static/user-review-page.mjs --page --out=<html>` 產生骨架、AI 只填說明區塊」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「批次收尾要 user 拍板 / 檢視時,做一份全新 artifact(新路徑 = 新網址),不在舊確認頁或總覽頁追加。」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「用傳檔工具送頁也擋(手機的檔案檢視只顯示原始碼,圖也帶不過去)」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「禁止只丟代號」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「整頁的字(產生器寫死的字與 AI 填的說明都算)」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「不用術語」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「頁面要有手機版面:在手機上照螢幕寬度排版,不是把桌面寬度縮小顯示,長字(路徑、網址、識別碼)要換行,不撐出橫向捲動。」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「字要夠大:內文至少 16px,圖說與出處等小字至少 14px。」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「重點要一眼看得到:決策題的「要你回」放進醒目的黃底區塊。」
// 接手(meta-patterns M7 子規則「接手不取代」):本檔是「只准 AI 填 ai-note 區」的守門,與產生器同一段規則;逐句標記見 scripts/gates/static/user-review-page.mjs 檔頭。
// @takes-over packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁
//
// 兩個呼叫端讀同一支:
//   - scripts/gates/static/user-review-page.mjs —— 產生頁面骨架(只放「給看」的項目,有量測差異的項目自己放前後圖)、寫 manifest、--verify-page 驗頁
//   - check_review_page_publish.sh(PreToolUse,發布當下)—— 頁面裡的項目 id ⊆ manifest 的給看集合、骨架沒被改、ai-note 區塊裡沒有圖或連結、
//     「要你看」有同機量測差異的項目頁上有它的前後圖(沒有圖的寫一行機器理由;同一張圖放在前面的項目、後面寫指向也算)、
//     同一張圖只放一次、頁面引用的圖檔(img/<內容 sha256>.png)跟頁面一起發且沒被換、樣式支援淺色 / 深色 / 未設、頁面大小與內嵌圖數在上限內;
//     沒有機器標記卻像檢視頁的頁 → 擋(手寫的檢視頁就是 2026-12-07 那次放了 8 項不該放的來源)。給 user 看的頁一律要帶標記,
//     「像不像檢視頁」只是沒帶標記時的攔截網,所以寧寬勿窄(錯擋 = 改由產生器出頁,不會漏給)。
//   受保護的發布路:claude-artifacts publish_version / publish_files / edit_version、Claude Docs batch / update / create、
//   傳檔工具 SendUserFile(BL-725:檢視頁 / 決策頁的 .html 用傳檔送 → 擋,不論是不是產生器出的)。
//   不受保護(hook 掛不上或判不到內容):聊天回覆裡的圖與連結、推播、上傳素材(upload_asset)、傳檔送的圖或文字檔(不是 .html)、Netlify 預覽連結本身 —— 見 scripts/gates/static/user-review-page.mjs 檔頭。
//
// 頁面格式(由 scripts/gates/static/user-review-page.mjs 產生,AI 只准改 ai-note 區塊裡的字):
//   <meta name="ds-review-page" content="v1;repo=<絕對路徑>;head=<40 碼 sha>;digest=<sha256>">
//   每一項 <section data-review-item="<id>"> … <!--ai-note:<id>-->(AI 補的說明)<!--/ai-note:<id>--> … </section>
//   digest = 把每個 ai-note 區塊的內容清空之後整頁的 sha256;manifest(<git-common-dir>/governance-runtime/review-page/manifest.json)
//   由產生器寫,存同一個 digest、給看的 id 清單與 head;拿掉定案的題時另存 previous(上一份的網址、每一題與題外說明的指紋)。
// 本檔只准用 node 內建模組(hook 執行面不保證有 node_modules)。

import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { isAbsolute, join, posix, resolve } from 'node:path'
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
/**
 * Claude Code 內建的發布工具(BL-725;參數形狀照工具說明;files / root / edits 不在同版 sdk-tools.d.ts 的 ArtifactInput 裡):
 * action(不寫 = publish)、file_path(整頁)、title / description、url(蓋掉那個舊網址)、edits(局部改)、
 * files(一起發的檔:發布路徑 → 來源檔;null = 拿掉、{ artifact } = 從別的 artifact 複製)、root(files 相對路徑的起點)。
 * 起因:發布的路逐支寫死在四個地方(這裡、hook 的 case、登記表 matcher、派工入口),內建這一支四處都沒有 ——
 * 同一頁用 SendUserFile 送 exit 2、用 Artifact 發 exit 0(2026-12-22 規格核對實測)。
 */
export const ARTIFACT_TOOL = 'Artifact'
/**
 * 本 hook 判的發布工具 → 判定讀的參數(派工入口 scripts/run-provider-hook.mjs 照這張表轉交,不另抄欄位;少一欄 = 閘看不到)。
 * 其餘形狀照 claude-artifacts 的工具說明(publish_version.content / publish_files.files[].path / edit_version.edits[].new_text)。
 * 加一支發布工具:這張表、hook 的 case、registrations.json 的 matcher 與派工入口的前置判斷都要認得 —— 漏一處,
 * test_check_review_page_publish.sh「每一種發布工具都跑三面」會指名紅(它的工具清單就是這張表)。
 */
export const PUBLISH_TOOL_FIELDS = Object.freeze({
  'mcp__claude-artifacts__publish_version': Object.freeze(['title', 'content', 'slug']),
  'mcp__claude-artifacts__publish_files': Object.freeze(['title', 'files', 'slug']),
  'mcp__claude-artifacts__edit_version': Object.freeze(['title', 'edits', 'slug']),
  [ARTIFACT_TOOL]: Object.freeze(['action', 'title', 'description', 'file_path', 'file_paths', 'files', 'root', 'edits', 'url']),
})
export const PUBLISH_TOOLS = Object.freeze(Object.keys(PUBLISH_TOOL_FIELDS))
/** Claude Docs 的寫入工具:文件不能當檢視頁(檢視頁只准由產生器出、以 artifact 發布),像檢視頁 → 擋。 */
export const DOCS_TOOLS = Object.freeze(['mcp__claude_ai_Claude_Docs__batch', 'mcp__claude_ai_Claude_Docs__update', 'mcp__claude_ai_Claude_Docs__create'])
/**
 * BL-467:Claude Docs 的 connector 名每個環境不同(claude.ai 雲端 = claude_ai_Claude_Docs;桌面 app 這一台 = 1a59c906-04da-521d-bda7-7f71b9f9e01c),
 * 寫死上面三個全名的時候,桌面 app 的 mcp__1a59c906-…__update 根本派不到這支閘。改認形狀:任何 server、工具名剛好是 batch / update / create。
 * 代價(照實):別的 connector 若也有剛好叫 batch / update / create 的工具,也會被當 Docs 判 —— 只在內容寫著像檢視頁的字時才擋(寧寬勿窄,
 * 與 REVIEW_PAGE_WORDS 同一取捨);2026-12-20 本機 session 的工具清單裡只有 Docs 這三支符合。派工那一層(Claude 設定檔的 matcher)由
 * providers.json claude adapter.hookView.matcherAliases 的三個 `^mcp__.+__<名>$` 投影出去,入口 scripts/run-provider-hook.mjs 用同一份別名判。
 */
export const DOCS_TOOL_SHAPE = /^mcp__.+__(?:batch|update|create)$/
export function isDocsTool(toolName) {
  return typeof toolName === 'string' && (DOCS_TOOLS.includes(toolName) || DOCS_TOOL_SHAPE.test(toolName))
}

/**
 * 傳檔工具(BL-725;參數形狀照工具說明:{ files: [路徑字串], caption, status, display })。檢視頁 / 決策頁不准用它送:手機的檔案檢視
 * 只顯示 html 原始碼,頁面旁的圖檔也不會一起過去(2026-12-19 同一份決策頁這樣送了兩次,user 都看不到圖)。只判 .html / .htm。
 */
export const SEND_FILE_TOOL = 'SendUserFile'

/** 一頁 html 的上限:整份 ≤ 4 MiB、內嵌圖(data: URI)少於 50 個。產生器的圖是頁面旁的獨立檔(BL-446),這兩個數字只擋把圖塞回 html 的頁。 */
export const REVIEW_PAGE_MAX_BYTES = 4 * 1024 * 1024
export const REVIEW_PAGE_MAX_DATA_URIS = 49
/**
 * 深色支援(2026-12-07 user 原話「為什麼檢視頁不支援 dark mode？root cause?」—— 舊骨架寫死淺色):artifact 檢視器在根元素設
 * data-theme="dark" / "light" 或不設,三種都要讀得清楚。頁面 <style> 要帶齊下列四條,而且字色 / 底色 / 框線不准寫死色值(只准在 --變數 定義)。
 */
export const REVIEW_PAGE_THEME = Object.freeze([
  [/color-scheme\s*:\s*light\s+dark/, 'color-scheme: light dark(未設 data-theme 時跟系統)'],
  [/prefers-color-scheme\s*:\s*dark/, '@media (prefers-color-scheme: dark) 的深色變數'],
  [/:root\[data-theme=["']?dark["']?\]/, ':root[data-theme=dark] 的深色變數'],
  [/:root\[data-theme=["']?light["']?\]/, ':root[data-theme=light] 的淺色變數(系統深色、檢視器指定淺色時)'],
])
// 手機版面(propose-options SKILL「給 user 的決策頁」第 6 點;BL-328):有 viewport(照螢幕寬度排,不是把桌面寬度縮小)、長字會換行
export const REVIEW_PAGE_LAYOUT = Object.freeze([
  ['head', /<meta\s+name=["']viewport["'][^>]*content=["'][^"']*width\s*=\s*device-width/i, '<meta name="viewport" content="width=device-width,…">(沒有它,手機用桌面寬度縮小顯示)'],
  ['css', /(?:overflow-wrap|word-wrap)\s*:\s*(?:anywhere|break-word)|word-break\s*:\s*break-(?:all|word)/i, 'overflow-wrap: anywhere(長路徑、網址、識別碼不換行會撐出橫向捲動)'],
])
// 白話(propose-options SKILL「給 user 的決策頁」第 3、6 點;BL-328):檔名、編號、指令、工程術語只准出現在每項最後的「出處」摺疊段
// (<details data-review-source>);user 原話(<span data-user-quote>,產生器放的)照錄不判。AI 填的說明區塊一樣要白話,照判。
export const REVIEW_PAGE_JARGON = Object.freeze([
  [/[\w.-]+\/[\w.-]+\/[\w./-]+|\b[\w-]+\.(?:tsx?|jsx?|mjs|cjs|json|mdx?|png|css|html|sh|ya?ml)\b/, '檔案路徑'],
  [/(?<![\w-])--[a-z][\w-]*/, '指令參數'],
  [/\bBL-\d+/, '待辦編號'],
  [/\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/, 'commit 編號'],
  [/\b[A-Za-z_]\w*\[\d+\]/, '清單編號(像 noVisibleChange[19])'],
  [/\b(?:reviewPage|pixelmatch|manifest|askUser|ai-note|test-only|curated|visual-assertions|noVisibleChange|Radix|frontmatter|sha256)\b/i, '工程術語'],
])
const HARDCODED_COLOR = /(?<![-\w])(?:color|background(?:-color)?|border(?:-[a-z]+)?|outline(?:-color)?|fill|stroke)\s*:[^;}]*(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i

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
 * readImage(src) → Buffer | null:讀頁面旁的圖檔(img/<sha256>.png,相對頁面);沒給 → 頁上有圖檔就紅(驗不到圖不當成有圖)。
 */
/** 產生器在還沒填的說明區塊裡放的提示,都用這幾個字開頭;留著就是沒填(user 會原樣看到)。 */
export const AI_NOTE_PLACEHOLDER = '請寫:'
/** 純函式:說明區塊沒填(空的,或還留著產生器的提示)。 */
export function unfilledNoteProblems(html) {
  return [...String(html).matchAll(NOTE_BODY)].flatMap(([, id, body]) => {
    const text = textOf(body).trim()
    return !text || text.startsWith(AI_NOTE_PLACEHOLDER) ? [`「${id}」的說明還沒填(${text ? `還留著「${text.slice(0, 12)}…」` : '空的'})—— user 會原樣看到,填好再發`] : []
  })
}
export function pageProblems(html, manifest, { currentHead = null, readImage = null } = {}) {
  const marker = parseMarker(html)
  if (!marker) return ['頁面沒有 ds-review-page 機器標記 —— 檢視頁要由 scripts/gates/static/user-review-page.mjs 產生,不手寫']
  const problems = []
  if (marker.format !== REVIEW_PAGE_FORMAT) problems.push(`標記格式「${marker.format}」不認得(只認 ${REVIEW_PAGE_FORMAT})`)
  if (!manifest) return [...problems, `找不到產生器寫的 manifest(${marker.repo ?? '?'} 的 <git-common-dir>/${MANIFEST_RELATIVE})—— 先跑 node scripts/gates/static/user-review-page.mjs --page`]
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
  problems.push(...unfilledNoteProblems(html), ...themeProblems(html), ...layoutProblems(html), ...decisionAskProblems(html), ...jargonProblems(html), ...figureProblems(html, manifest), ...imageProblems(html, readImage), ...sizeProblems(html))
  return problems
}

// ── 同一個網址重發:只准「題目只少不多」(SKILL「給 user 的決策頁」:他正在看的那一頁,題目定案當下就拿掉)──────────────────
// 上一份長什麼樣由產生器寫進 manifest 的 previous(--removes-from / --same-url);這裡只比,不猜。
// 機器看不出來的:--removes-from 給成更早的一份(不是現在線上那一份)—— 靠做頁的人給對。
const SECTION = /<section\b[^>]*\bdata-review-item="([^"]+)"[^>]*>[\s\S]*?<\/section>/g
/** 每一題(整個 <section>,含說明區塊)的內容指紋 { id: sha256 };有題目不在 section 裡或編號重複 = null(量不到,不當成沒變)。 */
export function sectionDigests(html) {
  const pairs = [...String(html).matchAll(SECTION)].map(([text, id]) => [id, sha256(text)])
  const out = Object.fromEntries(pairs)
  return pairs.length === pageItemIds(html).length && Object.keys(out).length === pairs.length ? out : null
}
/** 題目以外的說明區塊 { 區塊編號: sha256 }(頁首「和上一份比改了什麼」那種):題目沒多,問題也不能從這裡多出來。 */
const looseNoteDigests = (html) => Object.fromEntries([...String(html).replace(SECTION, '').matchAll(NOTE_BODY)].map(([, id, body]) => [id, sha256(body)]))
/** 題目拿光時產生器自己換上的句子(renderPage / renderCards;user-review-page.mjs 自我測試「全部拿掉」守同步)。 */
const EMPTY_SENTENCES = new Set(['沒有。', '這次沒有要你決定的。', '這一版沒有要你看或決定的項目;看過預覽站沒問題,說「發版」即可。'])
/**
 * 題目以外的字(標題、頁首、怎麼回、要操作的清單、已定案、頁尾、出處)與連結,一段一個 { 原字, 指紋 };只准少、不准多或改。
 * 拿掉題目必然跟著變的不算:件數(3 題 → 2 題)、「例：「…」」裡的題號、出處的程式版本、「有幾張卡片跟別的畫面比」那個括號、題目拿光的句子。
 */
function outsideLines(html) {
  const text = String(html)
  const kept = `${/<title>[\s\S]*?<\/title>/i.exec(text)?.[0] ?? ''}${text.slice(Math.max(0, text.search(/<body\b/i)))}`.replace(SECTION, '\n').replace(NOTE_BODY, '\n')
  const links = [...kept.matchAll(/\b(?:href|src)="([^"]*)"/g)].map((m) => `連結 ${m[1]}`)
  const lines = textOf(kept.replace(/<\/?(?:title|body|h[1-6]|p|div|ul|ol|li|dl|dt|dd|details|summary|footer|header|main|br|table|tr|td|th)\b[^>]*>/gi, '\n')).split('\n')
  return [...lines, ...links].map((line) => line.replace(/\s+/g, ' ').trim()).filter((line) => line && !EMPTY_SENTENCES.has(line)).map((line) => ({
    line,
    digest: sha256(line.replace('（有幾張卡片跟別的畫面比，那張卡片上會寫明）', '').replace(/例：「[^」]*」/g, (example) => example.replace(/\d+/g, '#')).replace(/(?:\d+|[一二兩三四五六七八九十]+)(?=\s*(?:題|件|組|張|項))/g, '#').replace(/\b[0-9a-f]{12}\b/g, '#')),
  }))
}
/** 產生器寫進 manifest 的上一份;上一份沒有標記、骨架被改過、題目讀不出 → 丟錯(不產生)。 */
export function previousPage(html, url) {
  const marker = parseMarker(html)
  if (!marker?.digest || marker.digest !== skeletonDigest(html)) throw new Error('上一份頁檔沒有機器標記,或骨架跟標記的指紋不同 —— 要給產生器寫出來、發布過的那一個檔')
  const items = sectionDigests(html)
  if (!items) throw new Error('上一份頁檔的題目讀不出(不在 section 裡,或編號重複)')
  if (!addressKey(url)) throw new Error('沒有上一份的網址(--same-url)')
  return { url, items, notes: looseNoteDigests(html), outside: [...new Set(outsideLines(html).map((entry) => entry.digest))] }
}
/** 網址或編號的最後一段(publish_files 給編號、內建 Artifact 給整條網址)。 */
const addressKey = (address) => String(address ?? '').split(/[?#]/)[0].split('/').filter(Boolean).at(-1) ?? ''
/** 純函式:這一頁能不能蓋掉 address 那一份(空陣列 = 可以)。 */
export function removalProblems(html, previous, address) {
  if (!previous?.items || !previous.notes || !Array.isArray(previous.outside) || !previous.url) return ['manifest 沒記上一份長什麼樣(沒帶 --removes-from、或讀不到)—— 不能證明題目只少不多']
  if (addressKey(previous.url) !== addressKey(address)) return [`manifest 記的上一份是 ${previous.url},這次要蓋掉的是 ${address} —— 對不上`]
  const now = sectionDigests(html)
  if (!now) return ['這一頁的題目讀不出(不在 section 裡,或編號重複)']
  const ids = Object.keys(now)
  const added = ids.filter((id) => !Object.hasOwn(previous.items, id))
  const changed = ids.filter((id) => Object.hasOwn(previous.items, id) && previous.items[id] !== now[id])
  const notes = Object.entries(looseNoteDigests(html)).filter(([id, digest]) => previous.notes[id] !== digest).map(([id]) => id)
  const outside = outsideLines(html).filter((entry) => !previous.outside.includes(entry.digest)).map((entry) => `「${entry.line.slice(0, 40)}」`)
  return [
    ...(added.length ? [`多了上一份沒有的題目:${added.join('、')}`] : []),
    ...(changed.length ? [`留下的題目內容變了:${changed.join('、')}`] : []),
    ...(notes.length ? [`題目以外的說明變了:${notes.join('、')}`] : []),
    ...(outside.length ? [`題目以外的字多了或改了:${outside.join('、')}`] : []),
    ...(!added.length && ids.length >= Object.keys(previous.items).length ? ['一題都沒少 —— 同一個網址只准拿掉題目'] : []),
  ]
}
/** 還留著產生器提示的說明區塊,拿上一份同一塊的字填回去(留下的題目要一字不差);已經有字的不動。 */
export function carryNotes(html, previousHtml) {
  const before = new Map([...String(previousHtml).matchAll(NOTE_BODY)].map(([, id, body]) => [id, body]))
  return String(html).replace(NOTE_BODY, (whole, id, body) => (before.has(id) && textOf(body).trim().startsWith(AI_NOTE_PLACEHOLDER) ? `<!--ai-note:${id}-->${before.get(id)}<!--/ai-note:${id}-->` : whole))
}

const textOf = (fragment) => String(fragment)
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
/** 頁面上 user 讀得到、要白話的字:body 去掉出處摺疊段;骨架部分去掉 user 原話;AI 說明區塊照算。 */
export function plainText(html) {
  const body = (/<body[^>]*>([\s\S]*)<\/body>/i.exec(String(html))?.[1] ?? String(html))
    .replace(/<details\b[^>]*\bdata-review-source\b[^>]*>[\s\S]*?<\/details>/gi, ' ')
  const notes = [...body.matchAll(NOTE_BLOCK)].map((m) => m[0])
  const skeleton = emptyAiNotes(body).replace(/<span\b[^>]*\bdata-user-quote\b[^>]*>[\s\S]*?<\/span>/gi, ' ')
  return `${textOf(skeleton)}\n${notes.map(textOf).join('\n')}`.replace(/[ \t]+/g, ' ')
}
/** 純函式:出處段以外的字有沒有檔名、編號、指令、工程術語(REVIEW_PAGE_JARGON)。 */
export function jargonProblems(html) {
  const text = plainText(html)
  return REVIEW_PAGE_JARGON.flatMap(([re, what]) => {
    const m = re.exec(text)
    if (!m) return []
    const around = text.slice(Math.max(0, m.index - 12), m.index + m[0].length + 12).replace(/\s+/g, ' ').trim()
    return [`出處段以外有${what}「${m[0]}」(…${around}…)—— 給 user 的字要白話;檔名、編號、指令收進每項最後的「出處」摺疊段(產生器寫死的字改 renderPage,AI 填的說明改 ai-note 區塊)`]
  })
}

// 字級(propose-options SKILL「給 user 的決策頁」第 6 點「字要夠大」;BL-725,2026-12-19 user「字太小了」):內文 ≥ 16px、任何寫死的字級 ≥ 14px。
// 只判樣式裡寫死的 px;圖裡的字由 AI 照手機寬度畫(failure-class-registry textOnlyRules)。
export const REVIEW_PAGE_MIN_BODY_PX = 16
export const REVIEW_PAGE_MIN_TEXT_PX = 14
/** 純函式:字級 —— body 的字 ≥ REVIEW_PAGE_MIN_BODY_PX、任何 font / font-size 的 px ≥ REVIEW_PAGE_MIN_TEXT_PX。 */
export function fontSizeProblems(css) {
  const out = []
  const body = /(?:^|[}\s])body\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
  const bodyPx = /font(?:-size)?\s*:\s*(?:[a-z-]+\s+)*?(\d+(?:\.\d+)?)px/i.exec(body)?.[1]
  if (!bodyPx || Number(bodyPx) < REVIEW_PAGE_MIN_BODY_PX) out.push(`頁面字太小:內文要至少 ${REVIEW_PAGE_MIN_BODY_PX}px,現在 ${bodyPx ? bodyPx + 'px' : '沒寫(瀏覽器預設不一定夠大)'} —— 產生器 PAGE_STYLE 的 body`)
  for (const m of css.matchAll(/font(?:-size)?\s*:\s*(?:[a-z-]+\s+)*?(\d+(?:\.\d+)?)px/gi)) {
    if (Number(m[1]) < REVIEW_PAGE_MIN_TEXT_PX) { out.push(`頁面字太小:「${m[0]}」小於 ${REVIEW_PAGE_MIN_TEXT_PX}px —— 圖說、出處等小字也要在手機上看得清楚(產生器 PAGE_STYLE)`); break }
  }
  return out
}

/** 純函式:決策題(有 data-decision-version 的那一項)的說明裡要有「要你回」的醒目區塊(class="ask"),不是整段同一種純文字。 */
export function decisionAskProblems(html) {
  const page = String(html)
  const out = []
  for (const m of page.matchAll(/<section data-review-item="([^"]+)">([\s\S]*?)<\/section>/g)) {
    if (!m[2].includes('data-decision-version')) continue
    const id = m[1]
    const note = new RegExp(`<!--ai-note:${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-->([\\s\\S]*?)<!--/ai-note:`).exec(m[2])?.[1] ?? ''
    if (!/<[a-z]+[^>]*\sclass="[^"]*\bask\b[^"]*"[^>]*>[\s\S]*?\S[\s\S]*?<\//i.test(note)) out.push(`決策題「${id}」的說明沒有「要你回」的醒目區塊 —— 要你回什麼寫在 class="ask" 的區塊裡(黃底),不跟其他字混成同一種純文字`)
  }
  return out
}

/** 純函式:手機版面 —— 有沒有 viewport、長字會不會換行(REVIEW_PAGE_LAYOUT)、字夠不夠大(fontSizeProblems)。 */
export function layoutProblems(html) {
  const page = String(html)
  const head = /<head[^>]*>([\s\S]*?)<\/head>/i.exec(page)?.[1] ?? ''
  const css = [...page.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n')
  return [...REVIEW_PAGE_LAYOUT.filter(([where, re]) => !re.test(where === 'head' ? head : css)).map(([, , what]) => `頁面沒有手機版面:缺 ${what} —— 產生器的骨架(scripts/gates/static/user-review-page.mjs renderPage / PAGE_STYLE)`), ...fontSizeProblems(css)]
}

/** 純函式:頁面樣式有沒有支援淺色 / 深色 / 未設三種(REVIEW_PAGE_THEME),有沒有寫死色值。 */
export function themeProblems(html) {
  const css = [...String(html).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n')
  const out = REVIEW_PAGE_THEME.filter(([re]) => !re.test(css)).map(([, what]) => `頁面樣式不支援深色:缺 ${what} —— artifact 檢視器在根元素設 data-theme=dark / light 或不設,三種都要讀得清楚(產生器 PAGE_STYLE)`)
  const hard = HARDCODED_COLOR.exec(css)
  if (hard) out.push(`頁面樣式寫死色值(「${hard[0].slice(0, 60)}」)—— 深色下讀不清楚;色值只准定義在 --變數,規則用 var()`)
  if (/\sstyle="[^"]*(?:#[0-9a-f]{3,8}\b|rgba?\()/i.test(emptyAiNotes(html))) out.push('頁面元素的 style 屬性寫死色值 —— 深色下讀不清楚')
  return out
}

const escAttr = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** 頁面裡某一項的 <section>(ai-note 先清空,說明區塊的字不算)。 */
function sectionOf(html, id) {
  const page = emptyAiNotes(html)
  const start = page.indexOf(`<section ${REVIEW_ITEM_ATTR}="${escAttr(id)}"`)
  if (start < 0) return null
  const end = page.indexOf('</section>', start)
  return page.slice(start, end < 0 ? page.length : end)
}
/** 頁面旁的圖檔:img/<內容 sha256>.png(產生器寫,檔名就是內容雜湊)。 */
export const REVIEW_IMAGE_SRC = /^img\/([0-9a-f]{64})\.png$/
const SHOT_IMG = /<img\b[^>]*\bsrc="(?:data:image\/png;base64,[A-Za-z0-9+/=]{16,}|img\/[0-9a-f]{64}\.png)"/g
/**
 * 一段 html 裡帶前後兩張圖的量測圖(<figure data-review-shot="檔名"> 裡至少兩個圖:頁面旁的 img/<sha256>.png,或舊頁的 data:image/png 內嵌)。
 * 回 Map(檔名 → 幾個這種 figure)。
 */
export function shotsOnPage(section) {
  const out = new Map()
  for (const m of String(section ?? '').matchAll(/<figure\b[^>]*\bdata-review-shot="([^"]+)"[^>]*>([\s\S]*?)<\/figure>/g)) {
    if ((m[2].match(SHOT_IMG) ?? []).length >= 2) out.set(m[1], (out.get(m[1]) ?? 0) + 1)
  }
  return out
}
/** 一項 section 裡「同一張圖放在別項」的指向(<p data-review-shot-ref="檔名">)。 */
export const shotRefsOnPage = (section) => new Set([...String(section ?? '').matchAll(/<[^>]+\bdata-review-shot-ref="([^"]+)"/g)].map((m) => m[1]))

/**
 * 純函式:頁面引用的圖檔(img/<sha256>.png)都在、內容雜湊 = 檔名。readImage(src) → Buffer | null。
 * 紅:沒給讀圖的方法卻有圖檔 / 圖檔不在 / 內容被換掉(雜湊 ≠ 檔名)/ src 不是 img/<sha256>.png 形狀卻指向本機檔。
 */
export function imageProblems(html, readImage) {
  const srcs = [...new Set([...emptyAiNotes(html).matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]).filter((src) => !/^(?:data:|https?:)/.test(src)))]
  if (!srcs.length) return []
  const out = []
  const bad = srcs.filter((src) => !REVIEW_IMAGE_SRC.test(src))
  if (bad.length) out.push(`頁面引用的本機圖不是產生器寫的 img/<內容 sha256>.png:${bad.slice(0, 3).join('、')}`)
  const files = srcs.filter((src) => REVIEW_IMAGE_SRC.test(src))
  if (!files.length) return out
  if (typeof readImage !== 'function') return [...out, `頁面引用 ${files.length} 個圖檔,驗頁時讀不到圖檔(沒給讀圖的方法)—— 驗不到圖不當成有圖`]
  for (const src of files) {
    const buf = readImage(src)
    if (!buf) { out.push(`圖檔 ${src} 不在頁面旁(發布時要跟頁面一起)—— 量不到不當成有圖`); continue }
    if (sha256(buf) !== REVIEW_IMAGE_SRC.exec(src)[1]) out.push(`圖檔 ${src} 的內容雜湊 ≠ 檔名 —— 圖被換過`)
  }
  return out
}

/**
 * 純函式:「要你看」的圖(SKILL「給 user 的決策頁」:需要 user 用眼睛判斷的東西放前後圖)。manifest 由產生器寫:
 *   look = 「要你看」的 id;figures[id] = { measured: 同機量測超過門檻的場景檔, shown: 產生器放上的, none: 沒有圖的機器理由 };
 *   sameMachine = { base, head } | { problem } | null。
 * 紅:manifest 沒有這幾欄(舊產生器)/ 有「要你看」卻沒有可用的同機量測(量不到不當成沒有)/ 有量測差異的項目頁上沒有它的前後圖 /
 *     產生器放上的圖被拿掉 / 沒有圖卻沒寫「沒有圖:<理由>」/ 頁面少了某一項。
 */
export function figureProblems(html, manifest) {
  if (!manifest) return []
  if (!Array.isArray(manifest.look) || !manifest.figures || typeof manifest.figures !== 'object') return ['manifest 沒有「要你看」的圖清單(look / figures)—— 舊版產生器寫的,重新產生(node scripts/gates/static/user-review-page.mjs --page --same-machine=<目錄>)']
  const out = []
  if (manifest.look.length && !manifest.sameMachine?.base) {
    out.push(`有 ${manifest.look.length} 項「要你看」卻沒有可用的同機量測(${manifest.sameMachine?.problem ?? '產生頁面時沒帶 --same-machine'})—— 量不到哪幾項要放前後圖,不當成沒有;--measure 拍上一個發布 tag 與 head 後帶 --same-machine 重新產生`)
  }
  // 同一張圖只放一次(SKILL「同一件事第二次出現的一律不放」;BL-446):整頁同一個場景圖只准一個前後圖
  const pageShots = shotsOnPage(emptyAiNotes(html))
  for (const [file, n] of pageShots) if (n > 1) out.push(`同一張圖「${file}」在頁上放了 ${n} 次 —— 第二次起只寫指向`)
  for (const id of manifest.look) {
    const f = manifest.figures[id]
    const section = sectionOf(html, id)
    if (!section) { out.push(`頁面少了「要你看」的「${id}」`); continue }
    if (!f || !Array.isArray(f.measured)) { out.push(`manifest 沒記「${id}」的圖 —— 重新產生`); continue }
    const onPage = shotsOnPage(section)
    // 指向別項的圖:那張圖要真的在頁上(放在別的項目裡)
    const refs = new Set([...shotRefsOnPage(section)].filter((file) => pageShots.has(file)))
    if (f.measured.length) {
      const hit = f.measured.filter((file) => onPage.has(file) || refs.has(file))
      if (!hit.length) out.push(`「${id}」同機量測有 ${f.measured.length} 張場景超過門檻(${f.measured.slice(0, 3).join('、')}${f.measured.length > 3 ? ' …' : ''}),頁上沒有它的前後圖`)
      const lost = [...(f.shown ?? []).filter((file) => !onPage.has(file)), ...(f.refs ?? []).filter((file) => !refs.has(file))]
      if (hit.length && lost.length) out.push(`「${id}」產生器放的前後圖被拿掉:${lost.join('、')}`)
    } else if (!/<[^>]+\bdata-no-figure\b[^>]*>\s*沒有圖[:：][^<]+/.test(section) || typeof f.none !== 'string' || !f.none.startsWith('沒有圖:')) {
      out.push(`「${id}」沒有前後圖,也沒寫機器理由「沒有圖:…」`)
    }
  }
  return out
}

/** 純函式:頁面大小與內嵌圖數(REVIEW_PAGE_MAX_BYTES / REVIEW_PAGE_MAX_DATA_URIS)。 */
export function sizeProblems(html) {
  const out = []
  const bytes = Buffer.byteLength(String(html))
  if (bytes > REVIEW_PAGE_MAX_BYTES) out.push(`頁面 ${bytes} bytes > 上限 ${REVIEW_PAGE_MAX_BYTES}`)
  const uris = (String(html).match(/\bsrc="data:/g) ?? []).length
  if (uris > REVIEW_PAGE_MAX_DATA_URIS) out.push(`頁面內嵌圖 ${uris} 個 > 上限 ${REVIEW_PAGE_MAX_DATA_URIS}`)
  return out
}

/**
 * 純函式:從發布工具的參數取出要判的文字。回 { texts: [{ label, text }], unknownShape: 原因或 null }。
 * readFile(path) 讀 publish_files 指到的本機檔(null = 讀不到)。
 */
export function publishedTexts(toolName, input, readFile) {
  const texts = []
  const published = new Map() // publish_files 一起發的檔:served 路徑 → 本機路徑(驗頁面旁的圖檔)
  const add = (label, text) => { if (typeof text === 'string' && text) texts.push({ label, text }) }
  if (!input || typeof input !== 'object') return { texts, unknownShape: 'tool_input 不是物件' }
  add('title', input.title)
  if (toolName === 'mcp__claude-artifacts__publish_version') {
    if (typeof input.content !== 'string') return { texts, unknownShape: 'publish_version 沒有字串 content' }
    add('content', input.content)
  } else if (toolName === 'mcp__claude-artifacts__publish_files') {
    if (!Array.isArray(input.files)) return { texts, unknownShape: 'publish_files 沒有 files 陣列' }
    for (const f of input.files) if (f && typeof f === 'object' && typeof f.as === 'string' && typeof f.path === 'string') published.set(posix.normalize(f.as), f.path)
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
  } else if (toolName === ARTIFACT_TOOL) {
    const unknownShape = artifactToolTexts(input, readFile, add, published)
    if (unknownShape) return { texts, unknownShape }
  } else {
    return { texts, unknownShape: `不認得的工具 ${toolName}` }
  }
  return { texts, unknownShape: null, published }
}

const HTML_FILE_RE = /\.html?$/i
/** 純函式:內建 Artifact 這一次呼叫會不會送出頁面。讀 / 列清單 / 釘選 / 傳素材 → 不會;不認得的動作帶著 .html → 當成會(寧寬勿窄)。 */
export function artifactPublishes(input) {
  if (!input || typeof input !== 'object') return true
  if (input.action === undefined || input.action === null || input.action === 'publish') return true
  return [input.file_path, ...(Array.isArray(input.file_paths) ? input.file_paths : [])].some((p) => typeof p === 'string' && HTML_FILE_RE.test(p))
}
/** 內建 Artifact:把要判的文字加進 add、一起發的檔加進 published。回形狀不認得的原因(null = 認得)。 */
function artifactToolTexts(input, readFile, add, published) {
  if (!artifactPublishes(input)) return null
  add('title', input.description)
  if (input.root !== undefined && typeof input.root !== 'string') return 'Artifact.root 不是字串'
  const pages = [] // [發布路徑, 本機路徑]
  if (input.file_path !== undefined) {
    if (typeof input.file_path !== 'string' || !input.file_path) return 'Artifact.file_path 不是路徑字串'
    pages.push(['index.html', input.file_path]) // 整頁:不看副檔名(.md 也會被畫成頁面)
  }
  for (const p of Array.isArray(input.file_paths) ? input.file_paths : []) if (typeof p === 'string' && HTML_FILE_RE.test(p)) pages.push([p, p])
  if (input.files !== undefined && input.files !== null) {
    if (typeof input.files !== 'object') return 'Artifact.files 不是「發布路徑 → 來源檔」的對照'
    const local = (p) => (input.root && !isAbsolute(p) ? join(input.root, p) : p)
    const entries = Array.isArray(input.files) ? input.files.map((f) => [typeof f === 'string' ? f : f?.as ?? f?.path, f]) : Object.entries(input.files)
    for (const [served, source] of entries) {
      if (source === null || (typeof source === 'object' && source.artifact !== undefined)) continue // 拿掉 / 從別的 artifact 複製(html 不能這樣複製)
      const path = typeof source === 'string' ? source : (source?.from ?? source?.path)
      if (typeof served !== 'string' || typeof path !== 'string' || !path) return `Artifact.files 的「${String(served)}」沒有本機來源路徑`
      published.set(posix.normalize(served), local(path))
      if (HTML_FILE_RE.test(served) || HTML_FILE_RE.test(path)) pages.push([served, local(path)])
    }
  }
  // 整頁一定來自 file_path / files(工具說明);都沒有 = 只改名或工具自己會退回,只看標題
  for (const [label, path] of pages) {
    const text = readFile(path)
    if (text === null) return `讀不到 ${path}`
    add(label, text)
  }
  if (input.edits !== undefined) {
    if (!Array.isArray(input.edits)) return 'Artifact.edits 不是陣列'
    allStrings(input.edits).forEach((s, i) => add(`edits#${i}`, s))
  }
  return null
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
  if (isDocsTool(toolName)) {
    if (!input || typeof input !== 'object') return { block: true, message: `檢視頁發布檢查判不到 ${toolName} 的內容(tool_input 不是物件)—— 改 review-page-guard.mjs 的 guardDecision` }
    const all = allStrings(input).join('\n')
    const hit = all.match(REVIEW_PAGE_WORDS) ?? (all.includes(REVIEW_ITEM_ATTR) || all.includes('<!--ai-note:') ? [REVIEW_ITEM_ATTR] : null)
    if (!hit) return { block: false, message: '' }
    return { block: true, message: `Claude Docs 文件寫著「${hit[0]}」—— 給 user 看 / 拍板的內容不放 Docs:一律由 node scripts/gates/static/user-review-page.mjs --page 產生、以 artifact 整頁發布(項目由機器從 PR 差異算,排除理由要驗得過)。規則正本 propose-options SKILL「給 user 的決策頁」。` }
  }
  if (toolName === SEND_FILE_TOOL) {
    if (!input || typeof input !== 'object' || !Array.isArray(input.files)) return { block: true, message: '檢視頁發布檢查判不到這次傳檔的內容(SendUserFile 沒有 files 陣列)。工具參數形狀變了 → 改 packages/design-system/ds-canonical/hooks/lib/review-page-guard.mjs 的 guardDecision。' }
    for (const file of input.files) {
      if (typeof file !== 'string') return { block: true, message: '檢視頁發布檢查判不到這次傳檔的內容(SendUserFile.files 有不是路徑字串的項目)—— 改 review-page-guard.mjs 的 guardDecision。' }
      if (!/\.html?$/i.test(file)) continue
      const text = deps.readFile(file)
      if (text === null) return { block: true, message: `檢視頁發布檢查讀不到要傳的 ${file} —— 判不到是不是檢視頁,不當成不是。` }
      const all = `${input.caption ?? ''}\n${text}`
      const hit = parseMarker(text) ? [REVIEW_PAGE_MARKER] : all.match(REVIEW_PAGE_WORDS)
      if (hit) return { block: true, message: `要傳的 ${file} 是給 user 看 / 拍板的頁(「${hit[0]}」)—— 不用傳檔送:手機的檔案檢視只顯示原始碼,頁面旁的圖也不會一起過去。改由 node scripts/gates/static/user-review-page.mjs --page(只有決策題加 --decisions-only)產生、--verify-page 驗過、以新的 artifact 發布,再到 artifact 網址用手機寬度看一次。規則正本 propose-options SKILL「給 user 的決策頁」。` }
    }
    return { block: false, message: '' }
  }
  if (!PUBLISH_TOOLS.includes(toolName)) return { block: false, message: '' }
  const { texts, unknownShape, published } = publishedTexts(toolName, input, deps.readFile)
  // 參數形狀不認得 = 判不到這一頁是不是檢視頁;量不到不當成沒有(M37 第八種形狀)→ 擋並指名要改的地方
  if (unknownShape) return { block: true, message: `檢視頁發布檢查判不到這次發布的內容(${unknownShape})。工具參數形狀變了 → 改 packages/design-system/ds-canonical/hooks/lib/review-page-guard.mjs 的 publishedTexts。` }
  const isEdit = toolName === 'mcp__claude-artifacts__edit_version' || (toolName === ARTIFACT_TOOL && Array.isArray(input.edits) && input.edits.length > 0)
  const all = texts.map((t) => t.text).join('\n')
  const hasMarker = all.includes(`name="${REVIEW_PAGE_MARKER}"`) || all.includes(REVIEW_ITEM_ATTR) || all.includes('<!--ai-note:')
  if (isEdit) {
    if (!hasMarker && !REVIEW_PAGE_WORDS.test(all)) return { block: false, message: '' }
    return { block: true, message: '檢視頁不用 edit_version(或 Artifact 的 edits)局部改:改帳本理由或 ai-note 說明後,重跑 node scripts/gates/static/user-review-page.mjs --page 再整頁發布(局部改判不到整頁的項目集合)。' }
  }
  const pages = texts.filter((t) => t.label !== 'title')
  const marked = pages.filter((t) => parseMarker(t.text))
  if (!marked.length) {
    if (!REVIEW_PAGE_WORDS.test(all)) return { block: false, message: '' }
    const word = all.match(REVIEW_PAGE_WORDS)[0]
    return { block: true, message: `這頁寫著「${word}」卻不是機器產生的檢視頁。給 user 看 / 拍板的頁一律由 node scripts/gates/static/user-review-page.mjs --page 產生(候選由 PR 差異算、排除理由要機器驗得過),AI 只補 ai-note 區塊的說明;規則正本 propose-options SKILL「給 user 的決策頁」。` }
  }
  const problems = []
  // 新頁 = 新網址(SKILL「給 user 的決策頁」規則那一句;feedback_propose_discipline.md Sub-rule 10):帶 slug(內建 Artifact 是 url)= 蓋掉舊網址那一份
  // 唯一的例外:題目只少不多、留下的一字不差(removalProblems)
  const reused = ['slug', 'url'].filter((field) => typeof input[field] === 'string' && input[field])
  const htmlPages = pages.filter((t) => parseMarker(t.text) || /<(?:!doctype|html|body|section|h[1-6]|p)\b/i.test(t.text))
  if (reused.length && htmlPages.length !== 1) problems.push(`帶了 ${reused.join('、')},一次又發好幾頁 —— 同一個網址只准發那一頁,新的內容不能夾在旁邊的頁`)
  for (const page of marked) {
    const marker = parseMarker(page.text)
    const repo = marker.repo && isAbsolute(marker.repo) ? marker.repo : null
    if (!repo) { problems.push(`${page.label}:標記沒有絕對路徑 repo`); continue }
    const manifest = deps.readManifest(repo)
    // 圖檔要跟頁面一起發(publish_files 的同一批,相對頁面的路徑);publish_version 只有一頁 → 頁上有圖檔就讀不到 = 紅
    const dir = posix.dirname(posix.normalize(String(page.label)))
    const readImage = (src) => { const local = published?.get(posix.normalize(posix.join(dir, src))); return local ? (deps.readBinary ?? defaultDeps.readBinary)(local) : null }
    for (const p of pageProblems(page.text, manifest, { currentHead: deps.headOf(repo), readImage })) problems.push(`${page.label}:${p}`)
    for (const field of reused) for (const p of removalProblems(page.text, manifest?.previous, input[field])) {
      problems.push(`帶了 ${field}(蓋掉舊網址那一份):${p}。只是把定案的題拿掉:重新產生時加 --removes-from=<上一份頁檔> --same-url=<那一頁的網址>;其他改動一律發成新的 artifact(不帶 slug、base_version、url),頁首用 --follows=<舊網址> 寫接續哪一份`)
    }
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
  readBinary: (p) => { try { return readFileSync(p) } catch { return null } },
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
// previous <上一份頁檔> <網址>:印產生器會寫進 manifest 的上一份(hook 測試組夾具用,同一支算法);不是產生器的頁 → 結束碼 1
if (isMain && process.argv[2] === 'previous') {
  try { process.stdout.write(`${JSON.stringify(previousPage(readFileSync(process.argv[3], 'utf8'), process.argv[4]))}\n`) } catch (error) { process.stderr.write(`${error.message}\n`); process.exit(1) }
  process.exit(0)
}
// publish-tools:逐行印本 hook 判的 artifact 發布工具名(hook 測試照它逐支跑三面,不另抄一份工具清單)
if (isMain && process.argv[2] === 'publish-tools') {
  process.stdout.write(`${PUBLISH_TOOLS.join('\n')}\n`)
  process.exit(0)
}
if (isMain && process.argv[2] === 'hook') {
  let payload
  try { payload = JSON.parse(readFileSync(0, 'utf8')) } catch (e) {
    process.stderr.write(`檢視頁發布檢查讀不到 hook 輸入(${e.message})—— 量不到不當成通過\n`)
    process.exit(2)
  }
  // 傳檔與內建 Artifact 的路徑可以是相對的(相對 session 的工作目錄,不是這支 hook 的)
  const readFile = (p) => defaultDeps.readFile(typeof payload?.cwd === 'string' && payload.cwd ? resolve(payload.cwd, p) : p)
  const readBinary = (p) => defaultDeps.readBinary(typeof payload?.cwd === 'string' && payload.cwd ? resolve(payload.cwd, p) : p)
  const { block, message } = guardDecision(payload?.tool_name ?? '', payload?.tool_input, { ...defaultDeps, readFile, readBinary })
  if (block) { process.stderr.write(`${message}\n`); process.exit(2) }
  process.exit(0)
}
