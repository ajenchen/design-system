#!/usr/bin/env node
// ask-route.mjs —— 「該不該問」判定(stop_self_audit.sh Mechanism 13;2026-11-21 工作包 WP-06,user 2026-11-20 09:23
// 「給我確保這種事情上都有SSOT 沒有漂移」)。
//
// 回覆裡請 user 決定 / 裁決 / 點頭 / 選 / 看 / 動手的句子,同句或同段要寫出合法 scope id(或發版同意)與出處,否則擋;
// 否定句、講過去的句子、引述、描述規則的句子不擋。任何 [交user:…] 標記不論有沒有請求都驗 id 與出處。
//
// 本檔不帶任何清單。合法集合每次執行時讀三處正本(XACML 的 PEP / PDP 分離:這裡只是執行點):
//   ① <root>/AGENTS.md 的 <!-- canonical-decision-authority:start --> … end 區塊:確認區塊在;「出處」可用的
//      AGENTS.md:<行> 只收區塊內的行;區塊第一段「user 拍板」子句(標籤之後到第一個分號)的英文詞對出哪個 scope 是產品取捨。
//   ② 同目錄 approval-evidence.mjs 的 humanOnlyAuthorityScopes()(唯讀匯出入口;命令列 --human-only-scopes 印同一份)。
//   ③ <root>/infra/governance/release-workflow.json:releaseConsent.required 為 true 時,steps[] 裡 id = gateBefore 那一步的 gate;
//      同處 questionMarkers / aNotAQuestions / consentPhrases 用來判問句與「講發版閘本身」的句子。
// 可以送到 user 面前的 = ② ∪ ③ 的 gate 名。讀不到任何一處 = 儀器失效:命令列結束碼 66,呼叫端擋下,不得當成通過。
//
// 產品取捨的 scope(productScopes)另要「DS 查過:<spec 檔>:<行>」(0.1.0-beta.168,BL-605):同句同段列出查過、確認沒有答案的
// owner spec,每一筆都要是 repo 裡真的 *.spec.md、行號在檔內(dsCheckProblem);沒寫或指不到 = 沒先查 DS 既有正本就丟給 user
//(M23 / propose-options Q0)。錨例:0.1.0-beta.168 協調者兩次把 dialog.spec.md「並存」遮罩那句、toast.spec.md 早有答案的題目
// 丟給 user 拍板,user 2026-12-16 原話「真的超級不懂你一直問我這個蠢問題的root cause是什麼，而且這是 bug 吧？」。
// 只驗「列了、指得到」,不驗那幾行是不是真的沒答案(那要讀懂規格,AI 仍要做)。
// 同段還要寫「它改的規格:<spec 檔>:<行>」或「<spec 檔>「段名」」(0.1.0-beta.168,BL-753 ⑤;changedSpecProblem):這一題改的是哪一條
// UI/UX 規格。寫不出 = 不是要 user 拍板的規格取捨(propose-options 技能「給 user 的決策頁」第 1 點「寫不出的 AI 自查、不轉述」、
// 第 5 點規格頁間距 / 舊基準圖由 AI 逐張自查)→ 擋並提示改 AI 自查。錨例:0.1.0-beta.168 協調者把 Rating 規格頁的尺寸對照基準圖當成
// product-ui-ux-decision 轉問 user,user 2026-12-19 原話「這是什麼東西？確定按照工作規範是要問我的？沒有圖？」。只驗列了、指得到
//(行號在檔內,或段名逐字在檔裡),不驗那一條是不是真的被這一題改到(AI 仍要做)。
//
// 其他幾類 scope 同一條(0.1.0-beta.168,BL-764;scopeContentProblem):寫了合法的 scope id ≠ 這件事屬於那一類(M37)。同段拿掉 scope id 與
// 出處之後,要看得到那一類該有的東西(② 同檔的 humanOnlyScopeContents():帳號本人的動作 / 哪個憑證 / 哪件法律或商業決定 / 哪一筆錢;
// 發版同意要講到發版),沒有 → 擋並說改走哪裡。錨例:0.1.0-beta.168 協調者把「核准我派一位新的實作者」標成
// account-holder-platform-action 問 user,user 2026-12-20 原話「確定這個按照工作規範是要問我的嗎？不是的話，root cause是什麼？」。
// 只驗那一類的字有沒有出現,不驗講的是不是真的那件事(AI 仍要做)。
//
// 判定照交接參考實作 askroute.py 的 draft-check(2026-11-20,含兩面對照與 46 則真實回覆盤點)逐條移植;已知漏網句型
// 記在交接 ASKFIX-MATCH-AID。這是字串比對輔助,不是語意判斷。
//
// 用法:node ask-route.mjs --root <repo>            回覆從 stdin;印一行 JSON。0 通過 / 2 有問題 / 66 量不到 / 64 用法錯
//       node ask-route.mjs --root <repo> --ssot     印讀到的集合與出處
//       node ask-route.mjs --items                 只看題目本身:定過的再問、規則說不用給 user 看的(questionItemProblems)。
//                                                  不需要 --root、決策區塊、發版流程檔,產品 repo 也能跑;結束碼同上
//       --user-text-stdin(可省)= 標準輸入是「回覆 NUL 本回合 user 原話」,原話只給「小標題在複述 user 的問題」那條判定用(BL-330)。
//       不走環境變數或參數:單一字串上限 128 KiB,user 貼一大段(約 4 萬多個中文字)就起不了 node,整支結束前自檢跟著失效
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { humanOnlyAuthorityScopes, humanOnlyScopeContents } from '../../launchers/approval-evidence.mjs'
import { headExcludes, narrowHeadExcludes } from './request-exclusion.mjs'

const AGENTS_REL = 'AGENTS.md'
const CLASSIFIER_REL = 'packages/design-system/ds-canonical/hooks/lib/approval-evidence.mjs'
const RELEASE_REL = 'infra/governance/release-workflow.json'
const BLOCK_START = '<!-- canonical-decision-authority:start -->'
const BLOCK_END = '<!-- canonical-decision-authority:end -->'
export const POLICY_ANCHOR = 'AGENTS.md#canonical-decision-authority'
const SCOPE_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export class AskRouteInstrumentError extends Error {}

function lineOf(text, needle) {
  const index = text.split('\n').findIndex((line) => line.includes(needle))
  return index >= 0 ? index + 1 : null
}

function asciiWords(text) {
  return new Set((text.match(/[A-Za-z][A-Za-z0-9]*/g) || []).map((word) => word.toLowerCase()))
}

function readText(path) {
  try {
    return readFileSync(path, 'utf8')
  } catch (error) {
    throw new AskRouteInstrumentError(`讀不到 ${path}(${error.code || error.message})`)
  }
}

// 讀三處正本;任何一處讀不到或形狀不對 → AskRouteInstrumentError。
export function readAskRouteSsot(root) {
  const agentsPath = join(root, AGENTS_REL)
  const agentsText = readText(agentsPath)
  const startLine = lineOf(agentsText, BLOCK_START)
  const endLine = lineOf(agentsText, BLOCK_END)
  if (!startLine || !endLine || endLine <= startLine) {
    throw new AskRouteInstrumentError(`${agentsPath} 找不到完整的 canonical-decision-authority 區塊`)
  }
  const block = agentsText.split('\n').slice(startLine - 1, endLine)
  let firstPara = null
  block.forEach((line, offset) => {
    const match = /^\*\*([^*]+)\*\*\s*[:：]?(.*)$/.exec(line.trim())
    if (match && !firstPara) firstPara = { line: startLine + offset, text: match[2] }
  })
  if (!firstPara) throw new AskRouteInstrumentError(`${agentsPath} 的決策區塊裡沒有任何「**標籤**:」段落`)

  let scopes
  try {
    scopes = humanOnlyAuthorityScopes()
  } catch (error) {
    throw new AskRouteInstrumentError(`${CLASSIFIER_REL} 的 humanOnlyAuthorityScopes() 失敗(${error.message})`)
  }
  if (!Array.isArray(scopes) || scopes.length === 0 || !scopes.every((scope) => typeof scope === 'string' && SCOPE_ID_RE.test(scope))) {
    throw new AskRouteInstrumentError(`${CLASSIFIER_REL} 沒有可用的 humanOnlyScopes(${JSON.stringify(scopes)})`)
  }
  // 產品取捨的 scope:決策區塊第一段「user 拍板」子句(標籤之後到第一個分號)的英文詞 ∩ scope id 的詞;不靠 id 名稱寫死。
  const clauseWords = asciiWords(firstPara.text.split(/[;；]/)[0])
  const productScopes = scopes.filter((scope) => scope.split('-').some((part) => clauseWords.has(part)))
  if (productScopes.length === 0) {
    throw new AskRouteInstrumentError(`${AGENTS_REL}:${firstPara.line} 決策區塊第一段的「user 拍板」子句對不到任何 humanOnlyScopes id`)
  }

  const releasePath = join(root, RELEASE_REL)
  let release
  try {
    release = JSON.parse(readText(releasePath))
  } catch (error) {
    if (error instanceof AskRouteInstrumentError) throw error
    throw new AskRouteInstrumentError(`${releasePath} 不是 JSON(${error.message})`)
  }
  const steps = Array.isArray(release?.steps) ? release.steps : null
  if (!steps || steps.length === 0) throw new AskRouteInstrumentError(`${releasePath} 沒有 steps`)
  const consent = release?.releaseConsent
  let releaseGates = []
  let questionMarkers = []
  let aNotAQuestions = []
  let consentPhrases = []
  if (consent && typeof consent === 'object' && consent.required === true) {
    releaseGates = steps
      .filter((step) => step && typeof step === 'object' && step.id === consent.gateBefore)
      .map((step) => step.gate)
      .filter((gate) => typeof gate === 'string' && gate)
    if (releaseGates.length === 0) {
      throw new AskRouteInstrumentError(`${releasePath} releaseConsent.required = true,但 id = ${consent.gateBefore} 的那一步沒有 gate`)
    }
    const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item) : [])
    questionMarkers = strings(consent.questionMarkers)
    aNotAQuestions = strings(consent.aNotAQuestions)
    consentPhrases = strings(consent.consentPhrases)
  }
  // 每一類都要寫得出「該有的東西」:產品取捨 = DS 查過 + 它改的規格(dsCheckProblem);其餘 = 正本同檔的 humanOnlyScopeContents()。
  // 新增 scope 沒補這一格 = 儀器失效,不默默放行。
  const scopeContents = humanOnlyScopeContents()
  const uncovered = scopes.filter((scope) => !productScopes.includes(scope) && !(scopeContents?.[scope]?.shows instanceof RegExp))
  if (uncovered.length) throw new AskRouteInstrumentError(`${CLASSIFIER_REL} 的 humanOnlyScopeContents() 沒寫這幾類要指名什麼:${uncovered.join(', ')}`)
  const refLines = new Set()
  for (let line = startLine; line <= endLine; line += 1) refLines.add(line)
  return {
    root,
    scopes: [...scopes],
    releaseGates,
    allowed: [...new Set([...scopes, ...releaseGates])].sort(),
    productScopes,
    scopeContents,
    refLines,
    questionMarkers,
    aNotAQuestions,
    consentPhrases,
    cite: {
      policy: `${AGENTS_REL}:${startLine}-${endLine}(${POLICY_ANCHOR})`,
      classifier: `${CLASSIFIER_REL}(humanOnlyAuthorityScopes)`,
      release: `${RELEASE_REL}(releaseConsent.gateBefore 那一步的 gate)`,
    },
  }
}

// ───────────── 標記與出處 ─────────────
const MARK_ANY_RE = /\[\s*交\s*user\s*[:：]\s*([^\]\n]*?)\s*\]/g
const PLACEHOLDER_RE = /^(?:<[^>]*>|…+|\.\.\.+|scope id|id)$/i
const SSOT_REF_RE = /AGENTS\.md#canonical-decision-authority|approval-evidence\.mjs|release-workflow\.json/

export function markers(text) {
  return [...(text || '').matchAll(MARK_ANY_RE)].map((match) => match[1].trim()).filter((mark) => !PLACEHOLDER_RE.test(mark))
}

function markerRanges(text) {
  return [...(text || '').matchAll(MARK_ANY_RE)].map((match) => [match.index, match.index + match[0].length])
}

function citesSsot(text, ssot) {
  if (SSOT_REF_RE.test(text || '')) return true
  return [...(text || '').matchAll(/AGENTS\.md:(\d+)/g)].some((match) => ssot.refLines.has(Number(match[1])))
}

// ───────────── 產品取捨題要先查 DS 既有正本 ─────────────
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#Q0 「問 user 的 product-ui-ux-decision 題,同段寫「DS 查過:<spec 檔>:<行>」,列出查過、確認沒有答案的 owner spec」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「每題先寫出它改的規格(產生器印的「它改的規格」),寫不出的 AI 自查、不轉述」
const DS_CHECK_RE = /DS\s*查過\s*[:：]([^\n]*)/g
const SPEC_REF_RE = /([\w./@-]*?[\w-]+\.spec\.md)\s*(?:[:：]\s*L?|\s+L)(\d+)/g
const SPEC_SEARCH_ROOTS = ['packages/design-system/src', 'packages/design-system/ds-canonical']
const CHANGED_SPEC_RE = /改的規格\s*[:：]([^\n]*)/g
const SPEC_SECTION_RE = /([\w./@-]*?[\w-]+\.spec\.md)\s*「([^」\n]+)」/g
const specIndexCache = new Map()

function specIndex(root) {
  if (specIndexCache.has(root)) return specIndexCache.get(root)
  const byName = new Map()
  const walk = (dir) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name.endsWith('.spec.md')) byName.set(entry.name, [...(byName.get(entry.name) ?? []), full])
    }
  }
  for (const rel of SPEC_SEARCH_ROOTS) walk(join(root, rel))
  specIndexCache.set(root, byName)
  return byName
}

function resolveSpec(root, ref) {
  for (const candidate of [join(root, ref), ...SPEC_SEARCH_ROOTS.map((rel) => join(root, rel, ref))]) {
    try {
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
    } catch {
      // 讀不到當成指不到
    }
  }
  const hits = (specIndex(root).get(basename(ref)) ?? []).filter((full) => full.endsWith(ref.replace(/^\.?\//, '')))
  return hits.length === 1 ? hits[0] : null
}

/** 這段文字的「DS 查過:」與「它改的規格:」交代是否成立;成立回 null,不成立回原因(給 why)。純讀檔,不判那幾行的意思。 */
export function dsCheckProblem(text, root) {
  const refs = [...(text || '').matchAll(DS_CHECK_RE)].flatMap((match) => [...match[1].matchAll(SPEC_REF_RE)])
  if (!refs.length) {
    return '屬產品取捨(product-ui-ux-decision)的題目,同句同段沒寫「DS 查過:<spec 檔>:<行>」—— 問 user 之前先 grep DS 既有正本'
      + '(M23「DS 內既有 canonical 優先」/ propose-options 技能 Q0);查到答案就照它做、不問,查過真的沒有才列出查過的 owner spec 再問'
  }
  const bad = []
  for (const [, ref, lineText] of refs) {
    const file = resolveSpec(root, ref)
    const lineNo = Number(lineText)
    if (!file) {
      bad.push(`${ref} 找不到(或同名不只一個,要寫 repo 路徑)`)
      continue
    }
    const total = readFileSync(file, 'utf8').split('\n').length
    if (!(lineNo >= 1 && lineNo <= total)) bad.push(`${ref}:${lineNo} 超出檔案(共 ${total} 行)`)
  }
  if (bad.length) return `「DS 查過:」列的規格指不到:${bad.join(';')}`
  return changedSpecProblem(text, root)
}

const AI_SELF_CHECK = '寫不出它改哪一條 UI/UX 規格,就不是要 user 拍板的規格取捨:改由 AI 自查、不轉問 user(propose-options 技能「給 user 的決策頁」第 1 點「寫不出的 AI 自查」、第 5 點規格頁間距 / 舊基準圖由 AI 逐張自查)'
/** 產品取捨題同段的「它改的規格:」是否成立(BL-753 ⑤);成立回 null。只收 *.spec.md 的 :<行>(行號在檔內)或「段名」(逐字在檔裡)。 */
export function changedSpecProblem(text, root) {
  const parts = [...(text || '').matchAll(CHANGED_SPEC_RE)].map((match) => match[1])
  const lineRefs = parts.flatMap((part) => [...part.matchAll(SPEC_REF_RE)].map(([, ref, line]) => ({ ref, line: Number(line) })))
  const sectionRefs = parts.flatMap((part) => [...part.matchAll(SPEC_SECTION_RE)].map(([, ref, section]) => ({ ref, section })))
  if (!lineRefs.length && !sectionRefs.length) {
    return `屬產品取捨(product-ui-ux-decision)的題目,同句同段沒寫「它改的規格:<spec 檔>:<行>」(或 <spec 檔>「段名」)—— ${AI_SELF_CHECK}`
  }
  const bad = []
  for (const { ref, line, section } of [...lineRefs, ...sectionRefs]) {
    const file = resolveSpec(root, ref)
    if (!file) { bad.push(`${ref} 找不到(或同名不只一個,要寫 repo 路徑)`); continue }
    const body = readFileSync(file, 'utf8')
    if (section === undefined) { const total = body.split('\n').length; if (!(line >= 1 && line <= total)) bad.push(`${ref}:${line} 超出檔案(共 ${total} 行)`) }
    else if (!body.includes(section)) bad.push(`${ref}「${section}」不在那個檔裡`)
  }
  return bad.length ? `「它改的規格:」列的規格指不到:${bad.join(';')} —— ${AI_SELF_CHECK}` : null
}

// @implements AGENTS.md#canonical-decision-authority 「**Human-only boundaries**:僅 login/MFA/OAuth/owner/billing、缺 credential reference(只問 vault/Secret Manager 的 reference,禁 secret)、plan 外付費、法律／帳號／組織權限／商業承諾,以及上述產品決策。」
/** 問的是不是發版:「發版 / 發布 / 要不要發(出去)/ 可以發 / 要不要上線」都算,不限「發版」兩個字(真實回覆寫過「請你決定要不要發」)。
 *  「上線」只認問句形(要不要 / 能不能 … 上線):「這個元件上線前要不要重構」問的是重構,不是發版。 */
const RELEASE_SAID_RE = /發版|發布|發行|發出去|(?:要不要|能不能|可不可以|可以)發(?!現|生)|(?:要不要|能不能|可不可以|可以|是否)[^\n。;；,，]{0,4}上線(?!前|後)|\brelease\b|\bpublish\b/i
/** 同段標的每一個 scope 是否看得到那一類該有的東西(BL-764);成立回 null,不成立回原因(給 why)。產品取捨交 dsCheckProblem。 */
export function scopeContentProblem(text, scopes, ssot) {
  // scope id 與出處自己就帶著 account / credential / release 這些字,先拿掉再看
  const said = [...ssot.allowed].sort((left, right) => right.length - left.length)
    .reduce((rest, id) => rest.split(id).join(' '), text || '').replace(new RegExp(SSOT_REF_RE.source, 'g'), ' ')
  for (const scope of scopes) {
    if (ssot.productScopes.includes(scope)) {
      const problem = ssot.root ? dsCheckProblem(text, ssot.root) : null
      if (problem) return problem
    } else if (ssot.releaseGates.includes(scope)) {
      if (!RELEASE_SAID_RE.test(said)) return `標了 ${scope},但同句同段沒講到發版 —— 發版同意只收「要不要發版」這一件;不是問發版 → 照那件事自己的類別走,工程的事自己做、不問`
    } else {
      const content = ssot.scopeContents[scope]
      if (!content.shows.test(said)) return `標了 ${scope},但同句同段沒指名${content.needs};${content.otherwise}`
    }
  }
  return null
}

// ───────────── 寬判定:這段文字是不是把事送到 user 面前 ─────────────
// kind:'view' = 只是請 user 看 / 過目,'decide' = 請 user 決定 / 動手;null = 依命中字結尾判。
const U = '(?:user|你)'
const VERB = '(?:決定|拍板|裁決|定奪|點頭|選擇|選|挑|確認|核准|同意|看|過目|回覆|回|說|按|輸入|動手|執行|授權|放行|允許|處理)'
const VIEW_VERB_RE = /(?:看|過目)$/
const ASK_RES = [
  ['需要user決定', /需要\s*user\s*決定/g, 'decide'],
  ['交user', /交\s*(?:給|由)?\s*user(?![A-Za-z_-])/g, 'decide'],
  ['對user的請求', new RegExp(`(?:請|等|問|待|要|讓|由|需|需要|用|麻煩|煩請)\\s*${U}\\s*(?:本人|自己|親自|親口|先|再|一句話|逐字|在網頁|在終端機|對[^,，。;；\\n]{0,10})?\\s*${VERB}`, 'g'), null],
  // 「給 user 看」是給 user 讀(每則回覆都是),不是請 user 決定;「給 user 拍板 / 決定」才算
  ['給user決定', new RegExp(`給\\s*${U}\\s*(?:決定|拍板|裁決|定奪|點頭|選|挑|確認|核准|同意)`, 'g'), 'decide'],
  ['請/問user', /(?:請|問)\s*user(?![A-Za-z_-])/g, 'decide'],
  // 「等你」後面緊接 user 自己發起的動作(問 / 提醒 / 催 / 糾正 …)= 在講「等到你 X 才 Y」(2026-12-15 BL-570 第 6 例,協調者回覆
  // 「結果我是等你問一件才補一件，各包也各自長出類似的機制。」),不是請 user 決定;等你 決定 / 回覆 / 確認 / 說 … 照擋(Test 167)。
  ['要你/請你/等你/麻煩你', /要你(?!們)|請你|等你(?!\s*(?:問|追問|提醒|催|糾正|抓到|抓|指出|發現))|麻煩你|煩請你/g, 'decide'],
  ['跟我說/回我', /跟我說|跟我講|告訴我要不要|讓我知道|(?<![傳寄送帶拿套改退轉收找換放搬得])回我(?!們)(?:一聲|一句|一下)?|你看要不要|你如果要|你同意的話|你回[「『]/g, 'decide'],
  ['確認頁決策區', /決策區|「要你(?:裁決|決定|選)」/g, 'decide'],
  ['「要你看」頁', /「要你(?:看|過目)」/g, 'view'],
  // 「說『發版』」只在請求的寫法才算;「在你說「發版」之後」這種時間先後的描述不算
  ['說「發版」/「可以改」', /說\s*「(?:發版|可以改)」\s*(?:就好|就行|即可|我就|我才|吧|[。.!！]|$)/g, 'decide'],
  // 2026-11-28(GOV154 核對):「回「可以改」就好」(沒寫「你」)與『』寫法同一種請求。另開一條、不進 QUOTED_OK:
  // 整句被「」引述時(「我 11-17 寫了「…說『發版』我就合併」」—— 引自己過去的話,Test 83)照引述規則不算。
  ['回「可以改」/『』寫法', /(?:說|回)\s*『(?:發版|可以改)』\s*(?:就好|就行|即可|我就|我才|吧|[。.!！]|$)|回\s*「(?:發版|可以改)」\s*(?:就好|就行|即可|我就|我才|吧|[。.!！]|$)/g, 'decide'],
  // 裸「你 + 決定 / 選 / 挑」;「你選的 A1」「你決定過」這種講已發生的不算
  // 2026-11-28(GOV154):「是你選定的」= 講已發生的;「你選定一個」仍是請求 → 「定」之後接 的 / 了 / 過 才排除
  ['你決定/你選/你挑', /(?<![給由讓等請要問待需])你\s*(?:來|自己|親自)?\s*(?:決定|拍板|裁決|定奪|選擇|選|挑)(?!定?[的了過出好完])/g, 'decide'],
  ['看你', /看\s*你(?=\s*(?:$|[。.!！?？,，;；:：]|要不要|怎麼|的意思|決定|選|挑|方便|意見|想))/g, 'decide'],
  ['你作主/交給你', /你\s*(?:看著辦|作主|做主|說了算)|聽你的|(?<![給由讓等請要問待需])你\s*(?:來|自己)?\s*(?:判斷|定)(?![的了過出好完時期義位案稿型])|交給你\s*(?:處理|決定|判斷|定奪|拍板|裁決|選|挑|看著辦|作主|了)/g, 'decide'],
  ['你說呢/你覺得', /你(?:覺得|認為|看|說)(?:呢|怎麼樣|如何)|你覺得(?:要不要|該不該|可不可以|是否|好不好|如何|呢)/g, 'decide'],
  ['你若同意', /你\s*(?:若|如果|要是|假如)\s*(?:同意|點頭|確認|決定|說|OK|ok|沒意見)|你(?:同意|點頭|說可以)的話/g, 'decide'],
  ['要我…嗎/要不要我', /(?:要不要|需不需要|是否要|要)\s*我[^。！？!?\n]{0,30}?(?:嗎|呢)\s*[?？]?|(?:要不要|需不需要|是否要)\s*我/g, 'decide'],
  ['請回覆/請確認', /(?<![申邀聲])(?:請|煩請)\s*(?:回覆|回答|回|確認|決定|選|挑|拍板|裁決|說|告訴|過目|核准|同意|點頭|放行|允許|按|輸入)/g, 'decide'],
  ['英文請求', /\b(?:I need (?:you|from you)|one thing I need|please (?:confirm|decide|choose|approve|tell me|let me know|reply|pick)|let me know|your call|up to you|do you want me to|should I\b|shall I\b|can you (?:confirm|decide|tell|approve))/gi, 'decide'],
]
// 否定 / 過去式 / 描述某句看起來像請求:排除詞要**緊貼**命中處才不算(中間只准夾下列填充字),夾了別的字 = 轉回請求、照擋(fail-closed)。
// 判法與 M12 共用 lib/request-exclusion.mjs headExcludes(2026-12-15 BL-570 → 0.1.0-beta.167;M37 一份判準兩處消費)。
// 改前是「排除詞在命中處前 6 字(描述類 8 字)內就放行」:實跑放過「這不是催促而是請你決定」「不過請你決定」「之前跑過的測試請你決定要不要留」
// 這類真請求(test_stop_self_audit.sh Test 167)。填充字清單來自判定表與對話紀錄盤點實證(同檔 Test 167 註解),不是「哪些字算轉回」的白名單。
// 判之前先把問句記號拿掉(A 不 A、「是否」、SSOT 的 aNotAQuestions)。
// 「不得」整個當否定詞(規格核對 2026-12-16:M13 恢復擋下後,test_stop_self_audit.sh Test 134「規則:不得請你在自己的終端機跑…」
// 被擋 ——「得」不是填充字,BL-570 收緊後就不算緊貼;降成提醒那段期間沒人看見)。同族「不可 / 不許 / 禁止 / 嚴禁」
// 對話紀錄 15,720 段回覆裡 0 次緊貼請求,照 fail-closed 不加。
// 只有單獨的「不得」才是否定(同日第二輪):巴不得 / 恨不得 / 少不得 / 免不得 / 說不得 / 怪不得是想要或免不了,不得不 / 不得已是只好 ——
// 都是真請求,照擋(Test 168)。雙重否定「不得不 / 不能不 / 不可不」後面那個「不」也不算否定(改前就放過「不得不請你決定」)。
const NEG_AT = /(?<![巴恨少免說怪])不得(?![不已])|(?<!不[得能可])不|沒有|沒|無|免|非|別|勿|毋/uy
// 否定的範圍延伸到子句結尾;中間可夾的是「有 / 任何 / 其他 … 事 / 題目」與助動詞、副詞、交辦動詞(「沒有任何事要你做」「不該丟給你決定」
// 「並不是真的需要你核准」)。清單 = 對話紀錄盤點(Test 167 註解:665 份紀錄、15065 段回覆)裡否定句實際夾的字,依序吃完才算緊貼。
// 「而是 / 不過 / 但 / 的話 / 問題 / 催促 / 怎樣」不在清單:「這不是催促而是請你決定」「不是的話跟我說」「沒問題再說」照擋。
const NEG_GAP_FILLERS = Object.freeze([
  '有', '任何', '其他', '新的', '剩下', '一件', '一項', '一題', '什麼',
  '事情', '事', '東西', '題目', '題', '項目', '項', '取捨', '決策',
  '需要', '需', '必須', '必要', '必', '應該', '該', '可以', '能', '准', '用', '會', '再', '是', '在', '算', '歸', '構成', '真的', '一定',
  '要', '現在', '最後', '到', '就', '還', '也', '都', '每次', '另外', '先', '自己', '重', '管', '保證',
  '丟回去', '丟', '把它', '列成', '寫成', '標成', '當成', '算成', '替', '幫', '經過', '碰', '放進', '放', '轉', '跳出', '開口', '停下來',
])
const ANOTA_RE = /([一-鿿A-Za-z])不\1(?:以)?/g
// 過去式:「當時 / 先前 / 上次 / 曾 …」緊貼命中處 → 在講已經發生過的事。「之前」只認句首或代名詞 / 副詞後(我之前 / 之前請你):
// 「發版之前請你看預覽」的之前是「在…以前」,是真請求(改前照放,Test 167)。
const PAST_AT = /當時|那時|(?:(?<![一-鿿])|(?<=[我你他她它們也都就]))之前|先前|上一次|上次|曾經|曾|過去/uy
const PAST_GAP_FILLERS = Object.freeze(['已經', '已', '有', '都', '也', '在', '說', '可能', '要', '才', '需要', '需'])
// 同一個否定 / 過去管到並列的兩個請求(「沒有任何要你看或要你決定的東西」):第二個命中處往前跳過「要你看或」再判。
const COORDINATED_HIT_TAIL = /(?:要你|請你|讓你|需要你|等你)(?:看|過目|決定|選|處理|回覆|回答|確認|做)(?:或|和|與|及|、)$/u
const negationExcludes = (pre) => headExcludes(pre, NEG_AT, NEG_GAP_FILLERS)
const pastExcludes = (pre) => headExcludes(pre, PAST_AT, PAST_GAP_FILLERS)
// 完成式:命中處**緊接**在「已 / 已經」之後(「14 筆已經由你拍板」= 統計已做的決定)。只認緊貼:「已備好請你決定」中間隔了字,照算請求。
// 「不得已」是只好,不是完成式(同日第二輪,與上面 NEG_AT 同族;改前就放過「不得已請你決定」)。
const COMPLETED_RE = /(?<!不得)已經?\s*$/
// 撤回:命中處緊接在「收回 / 撤回(剛才 / 上一則 …)」之後 = 撤回的就是那句請求本身(2026-12-08 BL-330 併 BL-334;
// 161 錨例「收回剛才請你在終端機跑那一行指令」)。只認緊貼:「收回那題，改請你決定」撤回後另提請求,照算(Test 148d / 148e)。
const RETRACT_RE = /(?:收回|撤回)(?:剛才|剛剛|上一則|前一則|先前|之前|原本)?(?:的)?\s*$/
const CLAUSE_BREAK = /[,，。;；:：!！?？\n()（）、]/g
// 「…」裡的字是引述;只有區名與說「發版」照算
const QUOTED_OK = new Set(['確認頁決策區', '「要你看」頁', '說「發版」/「可以改」'])
const Q_ADDRESS_RE = /你|user|我|可以|可不可以|行不行|好不好|OK|ok|對不對|要不要|是否|還是|該不該|you\b|I\b/i
const Q_ANSWER_RE = /^\s*(?:不是|是的|是|沒有|對|不會|會|答案|因為|結論|不用|沒錯|No\b|Yes\b)/
// 描述規則 / 機制的句子(不是請求);有強請求記號就不豁免
const DESC_GATE_RE = /(?:就|才|會)\s*(?:被)?\s*(?:擋下|擋住|擋|不准|放行)/
const DESC_RELEASE_RE = /(?:還|仍|也|都|才|必須|須)\s*要\s*你\s*(?:親口|親自|本人)?\s*說/
const STRONG_RE = /等你|請你|麻煩你|看你|(?<![給由讓等請要問待需])你\s*(?:來)?\s*(?:決定|選|挑)|回我|跟我說|[?？]|嗎/
// 把請求句型當名詞提到(「這種寫法」):在講句型,不是在請 user
const MENTION_RE = /混在一起|混為一談|這種寫法|這類寫法|的寫法|這種句型|的句型|這類句子|的句子/
// 2026-11-28(GOV154)「<請求動詞>的段落 / 句子」後面緊接著講它的缺失(漏 / 沒 / 少 / 錯 / 忘 / 不對)= 在描述那些段落寫錯了,
// 不是請求(「我第一次就沒寫對:請你做決定的段落漏標範圍代號」)。後面接位置(「是第 3 段」「在下面」「放在最後」)的
// 仍是在指給 user 看要決定的東西,照算請求(核對者 probe:「需要你確認的段落是第 3 段」「要你選的那一段我放在最後」)。
const FAULT_MENTION_RE = /(?:決定|拍板|裁決|選擇|選|挑|確認|核准|同意|看|過目|回覆|處理|動手)的(?:段落|那一?段|句子|那一?句)\s*(?:都|也|還|又)?\s*(?:漏|沒|少|錯|忘|不對)/
// 問句是在複述 user 自己問的題目(「你問的「溢出計數」是哪個元件,跟行事曆像不像?」—— 常當小標題,答案在下一段):
// 句首(去掉 markdown 記號)是「你(剛才 / 先前 …)問(的 / 到 / 了 / 說 / 過)」= 題目是 user 的。但只有把這段前綴與「」引述拿掉之後,
// 剩下的部分不再對 user 說話(Q_ADDRESS_RE 不中)才放行 —— 「你問的部分我改成甲了,這樣可以嗎?」「你問的那兩種做法,甲還是乙?」
// 剩下的部分仍在問 user,照算(核對者 probe 11 句)。只管「問句尾」那一支;同句另有請求字(要你選 / 你回「可以改」)照算。
const RESTATED_QUESTION_RE = /^[\s*_#>`\-–•\d.、)）]*(?:關於|針對)?\s*你\s*(?:剛才|剛剛|先前|之前|上面|上一則|剛)?\s*問(?:的|到|了|說|過)+/
function restatedOnly(sentence) {
  const prefix = RESTATED_QUESTION_RE.exec(sentence)
  if (!prefix) return false
  const rest = sentence.slice(prefix[0].length).replace(/「[^」]*」|『[^』]*』/g, '')
  return !Q_ADDRESS_RE.test(rest)
}

// 2026-12-08(BL-330;規劃 2.B 做法 3):把 user 的問句重述成小標題(「**為什麼總要等你問才發現**」「- **有變的都會直接給你圖嗎？**」)
// 被當成在請 user 決定 —— 161 一個對話 2 次(第 33、45 次擋下)。小標題的字是 user 的題目,不是請求;判法查本回合 user 的原話
// (交付物:對話紀錄),不猜語意。三條件全中才放行:① 整行只有標題(# 標題,或整行一段 **粗體**,前面可有清單記號 / 編號);
// ② 標題是問句(句尾 ？ / 嗎 / 呢,或句首 為什麼 / 為何 / 怎麼 / 如何 / 是否 / 有沒有 / 哪 / 什麼);③ 拿掉記號與「第二題：」後,
// 有連續 4 個字出現在 user 原話裡(user 的「我」換成「你」再比)。「**要你決定的事**」(不是問句)、
// 「**要不要我把舊檔刪掉？**」(user 沒這樣問過)照算請求(test_stop_self_audit.sh Test 149a–149d)。
const HEADING_LINE_RE = /^\s*(?:#{1,6}\s+\S.*|(?:[-*•+]\s*|\d+[.、)）]\s*)?\*\*[^*\n]+\*\*\s*[:：]?)\s*$/
const HEADING_QUESTION_RE = /(?:[?？]|嗎|呢)$|^(?:為什麼|為何|怎麼|如何|是否|有沒有|哪|什麼)/
function compactForCompare(text) {
  return (text || '').replace(/[\s*#>_`\-–•+.,，。、:：;；!！?？「」『』()（）\[\]【】"“”'’]/g, '')
}
function restatedHeadingLines(text, userText) {
  const out = []
  const user = compactForCompare(userText).replace(/我/g, '你')
  if (user.length < 4) return out
  let start = 0
  for (const line of text.split('\n')) {
    const end = start + line.length
    if (HEADING_LINE_RE.test(line)) {
      const core = line.replace(/^[\s#*\-–•+]+|[\s*:：]+$/g, '').replace(/^\d+[.、)）]\s*/, '').replace(/^第[一二三四五六七八九十\d]+[題問點項][:：]?\s*/, '')
      const compact = compactForCompare(core)
      if (HEADING_QUESTION_RE.test(core.trim()) && compact.length >= 4) {
        for (let index = 0; index + 4 <= compact.length; index += 1) {
          if (user.includes(compact.slice(index, index + 4))) { out.push([start, end + 1]); break }
        }
      }
    }
    start = end + 1
  }
  return out
}

function quotedRanges(text) {
  const ranges = []
  let depth = 0
  let start = 0
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '「') {
      if (depth === 0) start = index
      depth += 1
    } else if (char === '」' && depth) {
      depth -= 1
      if (depth === 0) ranges.push([start, index])
    }
  }
  return ranges
}

function neutralizeQuestions(pre, ssot) {
  let text = pre.replace(ANOTA_RE, '··')
  for (const word of ['是否', ...(ssot?.aNotAQuestions || [])]) text = text.split(word).join('·'.repeat(word.length))
  return text
}

// 每一句的 [start, end)(句號、問號、驚嘆號、換行斷句;斷句符號算進前一句)
function sentences(text) {
  const ranges = []
  let start = 0
  for (const match of text.matchAll(/[。！？!?]+|\n/g)) {
    ranges.push([start, match.index + match[0].length])
    start = match.index + match[0].length
  }
  if (start < text.length) ranges.push([start, text.length])
  return ranges
}

function isQuestion(sentence) {
  const trimmed = sentence.replace(/[\s*_`」』)）]+$/, '')
  return /[?？]$/.test(trimmed) || /(?:嗎|呢)[。.!！]?$/.test(trimmed)
}

function breaksIn(text, from, to) {
  const out = []
  for (const match of text.slice(from, to).matchAll(CLAUSE_BREAK)) out.push([from + match.index, from + match.index + match[0].length])
  return out
}

// 2026-12-11(BL-330 第二種誤擋形狀,161 第 18、35、36、46 次;量測 governance/planning/2026-12-08-stop-check-measurements.md):
// 描述規則 / 這支檢查本身的句子 ——
//   ① 命中處前面同一子句 8 字內是「像在 / 看起來像 / 被當成 / 被判成 / 被認成 / 誤認 / 誤擋 / 誤判」(在講某句話看起來像請求);
//   ② 表格列(行首是 |)點名這支檢查(「該不該問」/ ASK-ROUTE / ask-route)—— 只認表格列,散文裡點名又同句請 user 決定的照擋;
//   ③「要你 … 的 + 事 / 東西 / 題 …」當名詞片語:片語在子句開頭(或前面只有 和 / 與 / 及 / 或),而且同一句片語後面還接著說它怎樣
//     (「要你決定的事，一律用繁體中文」「要你用眼睛判斷的東西要附前後圖」);「這兩件是要你決定的事。」片語前有主述、收在句尾、
//     或後面接選項(「要你決定的事，A 還是 B」)的照擋。
//   第 8 次「需要你的產品／畫面判斷 | 你看」(類別表的一格)沒收:同樣字面的「這題需要你的判斷」是真請求,字面分不開。
const DESC_LIKE_RE = /(?:像在|看起來像|被當成|被當作|被判成|被認成|被讀成|讀成|誤認|誤擋|誤判)[^,，。;；:：!！?？\n|]{0,8}$/
const NAMES_THIS_CHECK_RE = /「該不該問」|ASK-ROUTE|ask-route/
const NOUN_PHRASE_AFTER_RE = /^[^,，。;；:：!！?？\n|]{0,14}?的(?:事|事情|東西|題|題目|項|項目|部分|段落|地方|範圍|內容)/
// 片語後面要接述語(一律 / 都 / 要 / 會 / 用 / 附 …),接選項(「要你決定的事，A 還是 B」)不算
const NOUN_PHRASE_PREDICATE_RE = /^(?:一律|一樣|都|也|要|會|就|才|必須|須|得|應|該|放|寫|列|附|用|照|不|沒|只|先|另|由|在)/
const NOUN_PHRASE_LEAD_RE = /^(?:[\s*_`|]*|.*(?:和|與|及|或))$/
// 2026-12-15(BL-570,0.1.0-beta.167)名詞片語另兩種不是請求的位置(協調者回覆逐字,Test 167):
//   ④ 條件子句裡的片語、後一個子句講它「會」怎樣 = 描述機制行為:「如果差異裡冒出任何要你看或要你決定的項目，它會停下來列給你。」
//      後一個子句沒有「會」(「如果有要你決定的項目，就列在下面。」= 指給 user 看要決定的東西)照擋。
//   ⑤ 片語是「算不算 / 是不是 / 屬不屬於」分類問句的類別、中間沒有「你」= 在講要查的題目:
//      「我先確認兩件事：規格文字算不算發版前要你看的內容，…」。片語前是肯定的「是」(「這兩件是要你決定的事。」)照擋。
//   兩條都排在 STRONG_RE 之後:同句另有 請你 / 回我 / 問號 的照擋。
const CONDITIONAL_LEAD_RE = /^[\s*_`>\-–•]*(?:如果|若是|若|假如|假使|要是|萬一|一旦|倘若)/
const CONSEQUENCE_WILL_RE = /^[,，]\s*[^。！？!?\n]*?會/
const CLASSIFY_QUESTION_RE = /(?:算不算|是不是|屬不屬於)[^你,，。;；:：!！?？\n]*$/

// 回 [{start, end, name, word, kind}];已排除否定、過去式、引述、描述規則的句子。
export function askSpans(text, ssot, options = {}) {
  text = text || ''
  const out = []
  const restated = restatedHeadingLines(text, options.userText)
  const inRestated = (pos) => restated.some(([a, b]) => a <= pos && pos < b)
  const quoted = quotedRanges(text)
  const marks = markerRanges(text)
  const sents = sentences(text)
  const sentenceOf = (pos) => sents.find(([a, b]) => a <= pos && pos < b) || [0, text.length]
  const described = (pos) => {
    const [a, b] = sentenceOf(pos)
    const sentence = text.slice(a, b)
    const before = breaksIn(text, a, pos)
    const clauseStart = before.length ? before[before.length - 1][1] : a
    const after = breaksIn(text, pos, b)
    const clauseEnd = after.length ? after[0][0] : b
    const clause = text.slice(clauseStart, clauseEnd)
    if (MENTION_RE.test(clause) || FAULT_MENTION_RE.test(clause)) return true
    if (DESC_LIKE_RE.test(text.slice(clauseStart, pos))) return true
    if (/^\s*\|/.test(sentence) && NAMES_THIS_CHECK_RE.test(sentence)) return true
    if (STRONG_RE.test(sentence)) return false
    const phrase = NOUN_PHRASE_AFTER_RE.exec(text.slice(pos + 2, b))
    if (phrase && NOUN_PHRASE_LEAD_RE.test(text.slice(clauseStart, pos))) {
      const rest = text.slice(pos + 2 + phrase[0].length, b).replace(/^[\s,，、]+/, '')
      if (NOUN_PHRASE_PREDICATE_RE.test(rest)) return true
    }
    if (phrase) {
      const lead = text.slice(clauseStart, pos)
      if (CONDITIONAL_LEAD_RE.test(lead) && CONSEQUENCE_WILL_RE.test(text.slice(clauseEnd, b))) return true  // BL-570 ④
      if (CLASSIFY_QUESTION_RE.test(lead)) return true  // BL-570 ⑤
    }
    if (DESC_GATE_RE.test(sentence)) return true
    const phrases = ssot?.consentPhrases?.length ? ssot.consentPhrases : ['發版']
    if (DESC_RELEASE_RE.test(sentence) && phrases.some((word) => sentence.includes(`「${word}」`))) return true
    return false
  }
  for (const [name, re, kind] of ASK_RES) {
    for (const match of text.matchAll(re)) {
      const start = match.index
      const end = start + match[0].length
      if (!QUOTED_OK.has(name) && quoted.some(([a, b]) => a < start && end <= b + 1)) continue
      if (marks.some(([a, b]) => a <= start && end <= b)) continue
      if (inRestated(start)) continue
      let pre = text.slice(Math.max(0, start - 12), start)
      const cuts = [...pre.matchAll(CLAUSE_BREAK)]
      if (cuts.length) {
        const last = cuts[cuts.length - 1]
        pre = pre.slice(last.index + last[0].length)
      }
      pre = neutralizeQuestions(pre, ssot).replace(COORDINATED_HIT_TAIL, '')
      if (negationExcludes(pre) || pastExcludes(pre) || COMPLETED_RE.test(pre) || RETRACT_RE.test(pre) || narrowHeadExcludes(pre)) continue  // BL-570
      if (described(start)) continue
      out.push({ start, end, name, word: match[0], kind: kind || (VIEW_VERB_RE.test(match[0]) ? 'view' : 'decide') })
    }
  }
  // 問句尾:把決定交給 user 的問句(「要我直接刪掉嗎?」「這樣可以嗎?」)
  for (const [a, b] of sents) {
    const sentence = text.slice(a, b)
    if (!sentence.trim() || !isQuestion(sentence)) continue
    const qpos = Math.max(sentence.lastIndexOf('?'), sentence.lastIndexOf('？'), sentence.lastIndexOf('嗎'), sentence.lastIndexOf('呢'))
    if (qpos >= 0 && quoted.some(([x, y]) => x < a + qpos && a + qpos <= y)) continue
    if (quoted.some(([x, y]) => x <= a && b <= y + 1)) continue
    if (!Q_ADDRESS_RE.test(sentence)) continue
    if (restatedOnly(sentence)) continue
    if (inRestated(a + sentence.search(/\S/))) continue
    if (Q_ANSWER_RE.test(text.slice(b, b + 12))) continue
    out.push({ start: a, end: b, name: '問句交user', word: sentence.trim().slice(0, 40), kind: 'decide' })
  }
  return out.sort((left, right) => left.start - right.start || left.end - right.end)
}

function scopeTokens(text, ssot) {
  const allowed = new Set(ssot.allowed)
  const tokens = new Set(text.match(/[a-z0-9]+(?:-[a-z0-9]+)+/g) || [])
  return {
    good: [...tokens].filter((token) => allowed.has(token)),
    bad: markers(text).filter((mark) => !allowed.has(mark)),
  }
}

// 回 [{paragraph, sentence, hit, why}]。請 user 的句子同句或同段要有合法 scope id(或發版同意的說明)+ 出處。
export function draftProblems(draft, ssot, options = {}) {
  const problems = []
  const paragraphs = (draft || '').split(/\n\s*\n/).filter((paragraph) => paragraph.trim())
  const requests = paragraphs.map(paragraph => askSpans(paragraph, ssot, options))
  const implicit = options.explicitQuestion && !requests.some(spans => spans.length)
  paragraphs.forEach((paragraph, paragraphIndex) => {
    const spansAll = requests[paragraphIndex]
    for (const [a, b] of sentences(paragraph)) {
      const sentence = paragraph.slice(a, b)
      if (!sentence.trim()) continue
      const spans = spansAll.filter((span) => a <= span.start && span.start < b)
      const marks = markers(sentence)
      // Structured prompts also ask for a decision when phrased as a short label.
      if (!spans.length && !marks.length && !(implicit && paragraphIndex === paragraphs.length - 1)) continue
      let ok = false
      let contentWhy = null
      const why = []
      for (const unit of [sentence, paragraph]) {
        const { good, bad } = scopeTokens(unit, ssot)
        if (bad.length) {
          why.push(`標記的 scope id 不在 SSOT 集合:${[...new Set(bad)].sort().join(', ')}`)
          break
        }
        const releaseOk = ssot.releaseGates.length > 0 && unit.includes('發版') && (
          ssot.releaseGates.some((gate) => unit.includes(gate)) || unit.includes('release-workflow.json')
          || [...unit.matchAll(/AGENTS\.md:(\d+)/g)].some((match) => ssot.refLines.has(Number(match[1]))))
        if ((good.length || releaseOk) && citesSsot(unit, ssot)) {
          contentWhy = scopeContentProblem(unit, good, ssot)
          if (contentWhy) continue
          ok = true
          break
        }
      }
      if (!ok && contentWhy && !why.length) why.push(contentWhy)
      if (marks.length && !ok && !why.length) {
        why.push(`有 [交user:…] 標記,但同句同段沒有出處(要指到 ${POLICY_ANCHOR} / approval-evidence.mjs / release-workflow.json)`)
      }
      if (!ok) {
        if (!why.length) why.push(`請 user 決定 / 裁決 / 點頭 / 選 / 看,但同句同段沒有合法 scope id(${ssot.allowed.join(' / ')})加出處`)
        problems.push({
          paragraph: paragraphIndex + 1,
          sentence: sentence.trim(),
          hit: spans.map((span) => span.word).join('、') || `標記 ${marks.join(',')}`,
          why: why.join(';'),
        })
      }
    }
  })
  return problems
}

const trimmed = value => typeof value === 'string' ? value.trim() : ''
// 提問工具的一題:Claude 的欄位叫 question,Codex 叫 title
const promptOf = item => trimmed(item?.question ?? item?.title)

// Evaluate prompts separately. A different question or a suggested reply
// must never supply the authority for the decision in this question.
function checkQuestions(input, ssot, things) {
  const questions = input?.tool_input?.questions
  if (!Array.isArray(questions) || !questions.length) return '缺少 questions，無法核對提問'
  for (const [i, item] of questions.entries()) {
    const id = '第 ' + (i + 1) + ' 題'
    const prompt = promptOf(item)
    if (!prompt) return id + ' 缺少題目'
    const [problem] = draftProblems(prompt, ssot, { explicitQuestion: true })
    if (problem) return id + ' ' + problem.why
    const [again] = questionItemProblems(prompt, things, { explicitQuestion: true })
    if (again) return id + ' ' + again.why
    const options = item.options ?? []
    if (!Array.isArray(options)) return id + ' 選項格式有誤'
    const related = [item.header, ...options.flatMap(o =>
      typeof o === 'string' ? [o] : [o?.label, o?.description])]
    for (const part of related) {
      const [extra] = draftProblems(trimmed(part), ssot)
      if (extra) return id + ' ' + extra.why
    }
  }
  return null
}

// ───────────── 只看題目本身:定過的再問、規則說不用給 user 看的(2026-12-24)─────────────
// 上面的判定看整則回覆有沒有 scope 與出處,只在 DS repo 用得上;這一段只看「在問 user 的那幾題」自己寫了什麼,不讀 AGENTS.md 的決策區塊、
// 不讀發版流程檔,產品 repo 也能跑(出貨的 check_fork_user_question.sh:結束前看回覆,提問工具送出前看題目)。兩種情形擋:
//   定過的再問 = 同一題自己寫著 user 已經決定過(你上次說維持 240 / 上次你選了甲 / 你已經同意),又再問一次。檢查變紅、量到新數字不算新事實。
//   不用給 user 看 = 同一題寫的改動只有規則列的那幾樣(說明文字、規格頁間距…)。清單每次讀 propose-options 技能那一句,本檔不另抄;讀不到 = 儀器失效。
// 題目 = 一個編號項(含它底下的行)或一段。自己有問句、有「回「可以改」」這種請求,或別處的問句用編號指到它(「第 2 題可以照建議做嗎?」)、
// 前一段說「請你回這幾題:」,都算在問。排時間(「大約 19:30 請你挑一張封面」)、指路(「那兩題等你回」)、「不對再跟我說」不算。
// 字串比對輔助,只認得寫得很直接的(「你上次說維持 240,要改成 200 嗎？」「這 5 張基準圖只有說明字改了,要不要換？」)。換個說法(「八月那次你選的是 240」
// 「這題你其實答過兩次」)、寫在上一段、根本沒寫的,都看不出來 —— 所以它不能代替「出題前先查定案」,那一步 AI 仍要做。2026-12-24 量的:沒看過程式的人照規則
// 另寫 100 則,該擋的 50 則擋到 4 則、該放的 50 則誤擋 2 則;沒看過的真回覆 273 則誤擋 0 則,該擋的 5 題也沒擋到。
// 別再加字句,也別改成比「跟以前問過的題像不像」,同一天都試過:多認幾十種說法,看過的 17 則擋到 16 則,沒看過的 33 則只擋到 4 則(原本 2 則);比像不像,
// 認出 22 題,只有 1 題真的不該問。看動作的做法(問之前有沒有先查過)也量過:
// 第一次問的 66 則會誤擋 22 則,23 件不該問的只有 1 件先查就能避免,所以不做成檢查;出題前先查仍由出題的人做(BL-1198)。
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#token 只花在 user 要的任務上(原 Sub-rule 9) 「新檢查或新量到的數字跟 user 已定的事衝突 → 照定案登記成已知,不重問(檢查變紅不算新事實);有新事實才問,題目第一句寫「你之前定過…」,不擴大原定的範圍。」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「Storybook 說明文字、規格頁間距、舊基準圖落後、字型邊緣差異由 AI 逐張自查後自己換,不放上頁、不問 user、也不請 user 順便一起答應。」
const SELF_CHECKED_RULE = fileURLToPath(new URL('../../skills/propose-options/SKILL.md', import.meta.url))
const SELF_CHECKED_SENTENCE_RE = /([^。\n]+?)由 AI 逐張自查後自己換/u

/** 規則那一句列的「AI 自己比對、不問 user」的幾樣(只留中文字);那一句不在 → AskRouteInstrumentError。 */
export function readSelfCheckedThings(path = SELF_CHECKED_RULE) {
  const things = (SELF_CHECKED_SENTENCE_RE.exec(readText(path))?.[1] ?? '').split('、')
    .map((thing) => thing.replace(/[^\p{Script=Han}]/gu, '')).filter((thing) => thing.length >= 3)
  if (things.length < 2) throw new AskRouteInstrumentError(`${path} 找不到「…由 AI 逐張自查後自己換」那一句,讀不到哪些改動不用問 user`)
  return things
}

// 這個子句有沒有講到清單裡的東西:7 成的字照順序出現在一小段裡就算(「說明字」「說明的文字」= 說明文字;「按鈕文字」不算)。
function namesSelfChecked(clause, things) {
  const inOrder = (text, thing) => {
    const row = new Array(thing.length + 1).fill(0)
    for (const char of text) {
      let diagonal = 0
      for (let at = 1; at <= thing.length; at += 1) {
        const above = row[at]
        row[at] = char === thing[at - 1] ? diagonal + 1 : Math.max(row[at], row[at - 1])
        diagonal = above
      }
    }
    return row[thing.length]
  }
  return things.some((thing) => {
    const need = Math.max(3, Math.ceil(thing.length * 0.66))
    return [...clause].some((_, from) => inOrder(clause.slice(from, from + thing.length + 3), thing) >= need)
  })
}

const NUMERAL = '(?:\\d{1,2}|[一二兩三四五六七八九十])'
const HAN_NUMBERS = { 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }
const toNumber = (text) => HAN_NUMBERS[text] ?? Number(text)
const NUMBERED_LINE_RE = new RegExp(`^\\s{0,3}(?:[-*•+]\\s+)?(?:#{1,6}\\s+)?(?:\\*\\*)?(?:第\\s*(${NUMERAL})\\s*[題件項]\\s*(?:\\*\\*)?\\s*[:：、,，]|(\\d{1,2})\\s*[.、)）](?!\\d))`)

/** 回覆拆成一題一題:[{ number, start, text }];number = null 是沒編號的一段。引用行(>)與程式碼區塊不算。 */
function replyItems(text) {
  const items = []
  let item = null
  let offset = 0
  let fenced = false
  let blank = true
  for (const line of text.split('\n')) {
    const start = offset
    offset += line.length + 1
    if (/^\s*(?:```|~~~)/.test(line)) { fenced = !fenced; continue }
    if (fenced || /^\s*>/.test(line)) continue
    if (!line.trim()) { blank = true; continue }
    const numbered = NUMBERED_LINE_RE.exec(line)
    const under = item?.number && /^\s*[-*•+]\s|^\s{2,}\S/.test(line)
    if (numbered || !item || (blank && !under)) items.push(item = { number: numbered ? toNumber(numbered[1] ?? numbered[2]) : null, start, text: line })
    else item.text += `\n${line}`
    blank = false
  }
  return items
}

// 「回「可以改」」這種請求;「你上次回「可以」之後」是在講過去
const CONSENT_REQUEST_RE = /(?<!你(?:已經|之前|剛才|剛剛|上次)?)回(?:覆)?(?:我)?(?:一次|一句|一聲)?\s*[「『][^」』\n]{0,14}(?:可以|照建議|同意)[^」』\n]{0,8}[」』](?!\s*(?:的時候|時|之後|後|過|了))/u
// 沒寫「你 / 可以 / 要不要」的問句(「要改成 4 嗎？」「照第二張排嗎？」「要用哪一種？」)也是在問 user;askSpans 只認有對著 user 說的字
const WANT_QUESTION_RE = /[要照][^,，。？?！!「」\n]{1,20}[嗎呢]\s*[？?]?[\s*]*$|要[^,，。？?！!「」\n]{0,8}哪一?[種個張款案條][^,，。？?！!「」\n]{0,6}[？?][\s*]*$/
// 「檢查會擋,要不要改要你決定」:askSpans 看到同句有「會擋」就當成在講檢查本身
const YOURS_TO_DECIDE_RE = /(?:要不要|該不該|可不可以|是否)[^。？?！!\n]{0,20}(?:請|要|由|給|等)你[^,，。\n]{0,4}(?:決定|選|挑|拍板|確認)/
const DECISION_REQUESTS = new Set(['需要user決定', '交user', '對user的請求', '給user決定', '請/問user', '要你/請你/等你/麻煩你', '請回覆/請確認'])
const DECISION_WORD_RE = /決定|選|挑|拍板|裁決|定奪|點頭|同意|核准|確認/
// 排時間、預告、收尾:現在沒有在問
const NOT_NOW_RE = /\d{1,2}[:：]\d{2}|到時|之後|好了|做好|(?:會|才|再)[^,，。\n]{0,8}(?:請|給|讓|問)你|發版|發布|答完|不會再問|都定了|定案了/
const REQUEST_HEADER_RE = new RegExp(`(?:要|請|等|麻煩)你[^。\\n]{0,10}(?:回|選|決定|確認|點頭|拍板)[^。\\n]*[:：]\\s*\\**\\s*$|${NUMERAL}\\s*[題件項]\\s*(?:事)?(?:要|請|等|麻煩)你|(?:要|請|等|麻煩)你[^。\\n]{0,10}(?:回|選|決定|確認|點頭)[^。\\n]{0,8}${NUMERAL}\\s*[題件項]`, 'u')
const POINTER_RE = new RegExp(`第\\s*(${NUMERAL}(?:\\s*(?:[、,，和與跟及到至~–-]\\s*)(?:第\\s*)?${NUMERAL})*)\\s*[題件項]|(?<![\\d.:：「])(\\d{1,2}(?:\\s*[、,，]\\s*\\d{1,2})+)(?=\\s*(?:題|件|項|如果|都|照|可以))`, 'gu')
const ALL_ABOVE_RE = new RegExp(`(?:以上|上面|這)\\s*(?:這)?\\s*${NUMERAL}\\s*[題件項]|都照(?:我的?)?建議`)

function pointedNumbers(sentence) {
  const numbers = new Set()
  for (const match of sentence.matchAll(POINTER_RE)) {
    const listed = [...(match[1] ?? match[2]).matchAll(new RegExp(`${NUMERAL}|[到至~–-]`, 'gu'))].map((part) => part[0])
    listed.forEach((part, at) => {
      if (!/[到至~–-]/.test(part)) numbers.add(toNumber(part))
      else for (let number = toNumber(listed[at - 1]); number < toNumber(listed[at + 1]); number += 1) numbers.add(number)
    })
  }
  return numbers
}

// 同一個空白或 * _ - 連著很多個(對齊表格、分隔線)先收成 8 個:下面的比對碰到上萬個會反覆回頭,慢到幾十秒。換行不動,第幾段不變
const squeeze = (text) => text.replace(/([^\S\n]|[*_-])\1{8,}/gu, (run) => run.slice(0, 8))

/** 在問 user 的那幾題:[{ number, start, text, asks: 問句們, pointed: 是別處的問句或開頭那一段指過來的 }]。 */
export function questionItems(reply, { explicitQuestion = false } = {}) {
  const items = replyItems(squeeze(reply || ''))
  for (const item of items) {
    const spans = askSpans(item.text, null).filter((span) => span.kind === 'decide')
    const quoted = quotedRanges(item.text)
    item.asks = sentences(item.text).filter(([from, to]) => {
      const sentence = item.text.slice(from, to)
      const here = spans.filter((span) => from <= span.start && span.start < to)
      return here.some((span) => span.name === '問句交user') || CONSENT_REQUEST_RE.test(sentence)
        || (WANT_QUESTION_RE.test(sentence) && !quoted.some(([open, close]) => open < to - 1 && to - 1 <= close))
        || ((YOURS_TO_DECIDE_RE.test(sentence) || here.some((span) => DECISION_REQUESTS.has(span.name))) && DECISION_WORD_RE.test(sentence) && !NOT_NOW_RE.test(sentence) && !REQUEST_HEADER_RE.test(sentence.trim()))
    }).map(([from, to]) => item.text.slice(from, to))
  }
  items.forEach((item, index) => {
    const numbers = new Set(item.asks.flatMap((sentence) => [...pointedNumbers(sentence)]))
    const all = !numbers.size && !item.number && item.asks.some((sentence) => ALL_ABOVE_RE.test(sentence))
    items.forEach((other, at) => { if (other !== item && other.number && (numbers.has(other.number) || (all && at < index))) other.pointed = true })
    if (item.number || !REQUEST_HEADER_RE.test(item.text.trim()) || NOT_NOW_RE.test(item.text)) return
    for (let at = index + 1; items[at]?.number; at += 1) items[at].pointed = true
  })
  if (explicitQuestion && !items.some((item) => item.asks.length)) for (const item of items) item.pointed = true  // 提問工具的題目不一定寫成問句
  return items.filter((item) => item.asks.length || item.pointed)
}

// ── 定過的再問 ──
const PAST_WORD = '(?:之前|先前|早先|稍早|上次|上一次|上回|那時|當時|剛才|剛剛|早就|已經?|昨天|昨晚|前天|上週)'
const WHEN_RULED = `(?:(?:${PAST_WORD}|今天|早上|上午|中午|下午|晚上|\\d{1,2}\\s*[/／月]\\s*\\d{1,2}\\s*日?)(?:\\s*就)?\\s*)+`
const RULED_ADVERB = '(?:(?:也|就|都|有|自己|親口|明確|在[^,，。;；\\n]{1,10}?)\\s*){0,3}'
const RULED_VERB = '(?:(?<rule>決定|選定|選擇|選|挑|定案|定|拍板|裁決|核准|同意|答應|點頭|否決|拒絕|指定|交代|要求)|(?<say>說|講|回覆|回答|回(?!我)|答))'
/** 「你之前說…」「上次你選了…」「你定過…」「這題已經定案」 */
const RULED_RES = [
  new RegExp(`(?:${WHEN_RULED}你\\s*${RULED_ADVERB}|你\\s*${RULED_ADVERB}${WHEN_RULED}${RULED_ADVERB})${RULED_VERB}(?:過|了|好)?`, 'gu'),
  new RegExp(`你\\s*${RULED_ADVERB}${RULED_VERB}(?:過|了)`, 'gu'),
  /(?<!還沒|尚未)(?:早就|已經?)\s*(?<rule>定案|拍板)/gu,
]
// 「說 / 回」後面要是一個決定才算(「你上次說列表會閃」是在講看到什麼)
const DECISION_SAID_RE = /不動|先不|不要|不用|不改|不做|不加|不換|不必|維持|照舊|保留|留著|先留|留到|改成|改用|換成|先用|就好|可以|同意|沒問題|\bOK\b|照[^,，。]{0,4}建議|拿掉|刪掉|待辦|忽略|下一?版|要(?:改|做|留|用|放|加)/iu
const KEEP_AS_IS_RE = /不動|先不|不改|不用|不要|不做|不加|不換|不必|維持|照舊|保留|留著|先留|留到|待辦|忽略|下一?版/
const REOPEN_RE = /改成|改回|換成|換回|改用|(?:這次|這版|現在)(?:就)?(?:改|換)|要(?:不要)?改|再(?:跟你|向你|請你)?\s*(?:問|確認|選|回)|重新(?:選|決定|問|確認)|還要不要|仍要/
const THIS_QUESTION_RE = /這(?:一)?[題件項點張段]|此題|本題/
// 拿決定當依據往下做(「你說過標題先不動,所以我改成縮小圖示」)不是重問;「所以我沒改,但檢查會擋。要改嗎?」仍是
const BASIS_AFTER_RE = /(?:所以|因此|於是)(?!\s*我?\s*(?:還|先|就|才|也|都)?\s*(?:沒|不))/
// 照決定做好了、拿成品來問(「你之前說要加搜尋框。加好了,圖在上面。可以嗎?」)不是重問
const CARRIED_OUT_RE = /(?:做|改|加|換|畫|修|補)(?:好|完)|做出來|圖在(?:上|下)|成品|照做|照(?:你|這個|那個|[甲乙丙丁A-D])/
// 照著做 / 拿來比的依據(「照你之前說的改」「跟你同意的那張一樣」)、條件(「等你決定了」)不是「定過又再問」
const BASIS_BEFORE_RE = /(?:照著?|依照?|按照?|根據|遵照|跟|和|與|同|像|如|符合|違反|如果|若|等|要是|只要|一旦|除非|假如)\s*$/
const NOT_COVERED_RE = /剩下|其餘|還沒(?:有)?(?:定|決定|選|問|說|講|看|給)|沒(?:有)?(?:定|講|說|提|問)到|之外|以外|(?:這次|這題)要?(?:問|選|決定)的/
const NEW_FACT_RE = /新(?:的)?(?:事實|情況|狀況|資訊)|後來(?:才|發現)|當時(?:還)?(?:沒有|不知道|沒看到)/
const CHECK_RESULT_RE = /檢查|檢測|閘|門檻|\bCI\b|lint|掃描|測試|比對|工具|量到|量測|數字|變紅|過不了|不合格|擋/i
/** 「你說過「沒問題」的那幾張,請再回一次」:已經答應的東西又放進同一題 */
const AGREED_AGAIN_RE = /你[^,，。;；\n]{0,12}?(?:說|回|講|答|同意|點)(?:過|了)[^,，。;；\n]{0,4}「[^」\n]{0,10}(?:可以|OK|沒問題|同意|照建議)[^」\n]{0,6}」\s*的(?!\s*(?:時候|意思|話))[^,，。;；\n]{0,14}/iu
// 問句沒有自己的主詞(「可以改嗎?」「這樣可以嗎?」「請再回一次「可以改」」)= 問的就是這一題
const BARE_ASK_RE = /^[\s*_\-–•\d.、)）]*(?:那|所以)?\s*(?:(?:這樣|照這樣|就這樣|這次|照[^,，。]{0,3}建議)?\s*[,，]?\s*(?:都|還)?(?:可以|行|好|OK|要)(?:改|換|做|收|這樣)?(?:嗎|呢)|[^「]{0,8}請?(?:再)?回[^「]{0,4}「[^」]*」[^「]{0,8})\s*[？?。！]?[\s*]*$/iu

// 問的是不是同一件事:問句沒有自己的主詞(「要改成 44 嗎？」「你同意嗎？」),或主詞在 about(定過的那一句與這一題的標題)裡出現過。
// 「標題你已經同意了,圖示要不要一起換？」問的是圖示,不是重問標題。
const ASKING_RE = /^(.*?)(?:要不要|可不可以|能不能|該不該|是不是|是否|還要|要|可以|能|請|回|照(?![片相明])|還是|哪|怎麼|你(?:同意|決定|覺得|想)|[嗎呢？?])/
const SUBJECT_FILLER_RE = /用(?=\s*[\d甲乙丙丁])|[甲乙丙丁]案?|\d+|是|這次|這版|這樣|這[題件項點張個些]|那[題件項點張個些]|現在|今天|所以|那麼|[那它你我]|我?建議|直接|一起|先|就|也|都|再|還|[^\p{Script=Han}A-Za-z0-9]/gu
const TOPIC_ONLY_RE = /^[^改換變量會有是在說定選要過了擋紅收做加看補比合我你請再,，]{2,12}$/u
function asksAbout(sentence, about) {
  const clauses = sentence.split(/[,，、;；:：]/).map((clause) => clause.trim())
  return clauses.some((clause, at) => {
    const asking = /要不要|可不可以|能不能|該不該|是否|還是|哪|怎麼|[嗎呢？?]|(?:請|要|由)你|回[^「]{0,4}「/.test(clause) && ASKING_RE.exec(clause)
    if (!asking) return false
    const topic = at && TOPIC_ONLY_RE.test(clauses[at - 1]) && !CHECK_RESULT_RE.test(clauses[at - 1]) ? clauses[at - 1] : ''
    const subject = `${topic}${asking[1]}`.replace(SUBJECT_FILLER_RE, '')
    return subject.length < 2 || [...subject].slice(1).every((_, from) => about.includes(subject.slice(from, from + 2)))
  })
}
const CHANGE_ASK_RE = /(?:要|可以|能)[^,，]{0,4}(?:改|換|動|加|調|拿掉)/

function settledHit(item) {
  const { text } = item
  const quoted = quotedRanges(text)
  const agreed = AGREED_AGAIN_RE.exec(text)
  if (agreed && !NOT_COVERED_RE.test(agreed[0])) return agreed[0].trim()
  for (const re of RULED_RES) for (const match of text.matchAll(re)) {
    if (quoted.some(([from, to]) => from < match.index && match.index < to)) continue
    const before = text.slice(0, match.index)
    const after = text.slice(match.index + match[0].length)
    const rest = `${before} ${after}`
    const said = after.split(/[。;；\n？?！!]/)[0].replace(ANOTA_RE, '··')
    const past = new RegExp(PAST_WORD, 'u').test(match[0])
    if (BASIS_BEFORE_RE.test(before) || (match[0].startsWith('之前') && /[一-鿿]$/.test(before))) continue
    // 「你選的那張」「你說得對」「你決定了嗎」「你選了我才改」都不是在講已經定的事
    if (/^\s*(?:「[^」]*」)?\s*的(?!是)|^(?:得|的)?對|^\s*(?:嗎|沒|哪|什麼)/.test(after)) continue
    if (!past && /^[^,，。;；\n]{0,8}[,，]?\s*我?(?:才|再|就(?!好|可以)|之後|以後|後)/.test(after)) continue
    if (match.groups.rule && !past && !/[過了]$|拍板$/.test(match[0])) continue
    if (match.groups.say && !DECISION_SAID_RE.test(said)) continue
    const keep = KEEP_AS_IS_RE.test(said)
    const lead = before.split(/[。;；\n？?！!]/).at(-1)
    const title = /^([^:：。！？!?\n]{0,40})[:：]/.exec(text)?.[1] ?? ''
    if (item.asks.length && !item.asks.some((sentence) => asksAbout(sentence.includes(match[0]) ? sentence.slice(sentence.indexOf(match[0]) + match[0].length).replace(/^[^,，]*[,，]?/, '') : sentence, `${title} ${lead} ${said.split(/[,，]/)[0]}`))) continue
    // 跟定過的事衝突才算:指名這一題 / 說要重開 / 別處指過來;只問「可以嗎」「要改嗎」的,要看得出是檢查、工具要它再問一次(或定的是先不動)
    const lastClauses = item.asks.map((sentence) => sentence.split(/[,，:：]/).at(-1))
    const checked = CHECK_RESULT_RE.test(rest)
    if (!(THIS_QUESTION_RE.test(lead + said.split(/[,，]/)[0]) || REOPEN_RE.test(text) || (item.pointed && !item.asks.length)
      || (checked && (keep || lastClauses.some((clause) => BARE_ASK_RE.test(clause))))
      || (keep && lastClauses.some((clause) => CHANGE_ASK_RE.test(clause))))) continue
    if (NOT_COVERED_RE.test(rest) || BASIS_AFTER_RE.test(after) || (!keep && CARRIED_OUT_RE.test(rest))) continue
    if (sentences(text).some(([from, to]) => NEW_FACT_RE.test(text.slice(from, to)) && !CHECK_RESULT_RE.test(text.slice(from, to)))) continue
    const chosen = match.groups.rule && /^\s*([甲乙丙丁A-D])(?![a-z])/.exec(after)?.[1]
    if (chosen && new RegExp(`${chosen}\\s*案?(?:的|有|要|裡|這|底下)`).test(after.slice(after.indexOf(chosen) + 1))) continue
    return `${match[0]}${after.split(/[。;；\n？?！!]/)[0]}`.trim()
  }
  return null
}

// ── 只有規則列的那幾樣變 ──
const CHANGED_RE = /改|變|換|拿掉|刪|移|調|新增|加上|縮|放大|不同|不一樣/
const UNCHANGED_RE = /(?:沒有?|不會?|未)(?:再|被)?(?:改|變|動|換)|不變|一樣|照舊|維持/
const ONLY_RE = /只有|只是|只剩|只差|只改|只動|只在|僅/
// 規則講的是 Storybook 的說明文字:同一題要看得出在講圖 / 規格頁;產品畫面上的字是內容,照樣問 user
const PICTURE_RE = /標準圖|基準圖|比對圖|規格頁|說明頁|storybook|範例/i
const PRODUCT_COPY_RE = /產品(?:畫面|頁面|上|的字|文案)|文案|使用者(?:會)?看(?:到|得到)/
// 「可以改嗎」「標準圖要不要換」「請回「可以改」」= 問的就是這一題;「按鈕要換顏色嗎」是問別的東西
const PICTURES = '(?:[這那]?\\s*(?:些|幾|\\d+|[一二兩三四五六七八九十])?\\s*張?\\s*[新舊]?的?(?:標準圖|基準圖|比對圖|圖))?'
const BARE_CHANGE_RE = new RegExp(`^[\\s*_]*(?:這次|這版|這樣|照這樣|所以|那)?\\s*${PICTURES}\\s*都?\\s*(?:可不可以|可以|能不能|要不要|要)?\\s*(?:一起|直接|先|都)?\\s*(?:改|換|更新|存|收|行|好)?(?:掉|成新的|新的|過去)?\\s*${PICTURES}\\s*[嗎呢]?\\s*(?:[請要由]你[^,，。]{0,6})?[\\s*_]*$|回[^「]{0,4}「|可以的話`)

function selfCheckedHit(item, things) {
  if (!PICTURE_RE.test(item.text) || PRODUCT_COPY_RE.test(item.text)) return null
  let hit = null
  let only = false
  for (const clause of item.text.split(/[,，、。;；:：!！?？\n()（）]/)) {
    if (!clause.trim() || BARE_CHANGE_RE.test(clause)) continue
    if (namesSelfChecked(clause, things) && !UNCHANGED_RE.test(clause)) {
      // 「說明字和按鈕顏色改了」:並列的另一樣不在清單裡 → 不是只有這幾樣
      if (clause.split(/和|與|跟|及|還有|加上|連同/).some((part) => part.trim() && !namesSelfChecked(part, things))) return null
      hit ??= clause.trim()
      only ||= ONLY_RE.test(clause)
    } else if (UNCHANGED_RE.test(clause)) only = true
    else if (CHANGED_RE.test(clause) || /[嗎呢]|要不要|還是|哪/.test(clause)) return null
  }
  return only ? hit : null
}

/** 不該再問 user 的題目:[{ paragraph, sentence, hit, why }](與 draftProblems 同一種形狀)。things = readSelfCheckedThings()。 */
export function questionItemProblems(reply, things, options = {}) {
  const problems = []
  const text = squeeze(reply)
  for (const item of questionItems(text, options)) {
    const where = { paragraph: (text.slice(0, item.start).match(/\n\s*\n/g) ?? []).length + 1, sentence: item.text.trim() }
    const settled = settledHit(item)
    if (settled) problems.push({ ...where, hit: settled, why: '這一題自己寫了 user 已經定過,又再問一次 —— 照定案做、登記成已知,不重問;檢查變紅、量到新數字不算新事實。真的有新事實才問:第一句寫「你之前定過…」,再寫「新事實:…」' })
    const selfChecked = selfCheckedHit(item, things)
    if (selfChecked) problems.push({ ...where, hit: selfChecked, why: `這一題的改動只有 AI 自己比對就能換的那幾樣(${things.join('、')})—— 逐張比對、確認元件本身沒變就換,不問 user。說的是產品畫面上的字(不是範例頁、規格頁的說明)才問,寫明是產品畫面` })
  }
  return problems
}

/** 提問工具一次送出的題目,一題一題看(選項不看):[{ paragraph: 第幾題, … }];讀不到題目 → AskRouteInstrumentError。 */
export function toolQuestionProblems(input, things) {
  const questions = input?.tool_input?.questions
  if (!Array.isArray(questions) || !questions.length || !questions.every(promptOf)) throw new AskRouteInstrumentError('提問工具的輸入讀不到題目')
  return questions.flatMap((item, at) => questionItemProblems(promptOf(item), things, { explicitQuestion: true })
    .map((problem) => ({ ...problem, paragraph: at + 1 })))
}

function argument(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : null
}

function invokedAsCli() {
  if (!process.argv[1]) return false
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])
  } catch {
    return false
  }
}

if (invokedAsCli() && process.argv.includes('--items')) {
  // 標準輸入 = 一則回覆;加 --questions = 提問工具的事件 JSON。asked = 看了幾題
  let result
  try {
    const stdin = readFileSync(0, 'utf8')
    const things = readSelfCheckedThings()
    const byTool = process.argv.includes('--questions')
    const input = byTool ? JSON.parse(stdin) : stdin
    const problems = byTool ? toolQuestionProblems(input, things) : questionItemProblems(input, things)
    result = { ok: problems.length === 0, asked: byTool ? input.tool_input.questions.length : questionItems(input).length, problems }
  } catch (error) {
    result = { ok: false, instrument: true, error: error.message }
  }
  process.stdout.write(`${JSON.stringify(result)}\n`)
  process.exitCode = result.ok ? 0 : result.instrument ? 66 : 2  // 不用 process.exit():結果很長時,還沒寫完的會被切掉
} else if (invokedAsCli()) {
  const root = argument('--root')
  if (!root) {
    process.stdout.write(`${JSON.stringify({ ok: false, error: 'usage: ask-route.mjs --root <repo> [--ssot]' })}\n`)
    process.exit(64)
  }
  let ssot
  let things
  try {
    ssot = readAskRouteSsot(root)
    things = readSelfCheckedThings()
  } catch (error) {
    process.stdout.write(`${JSON.stringify({ ok: false, instrument: true, error: error.message })}\n`)
    process.exit(66)
  }
  const view = { allowed: ssot.allowed, scopes: ssot.scopes, releaseGates: ssot.releaseGates, productScopes: ssot.productScopes, cite: ssot.cite }
  if (process.argv.includes('--ssot')) {
    process.stdout.write(`${JSON.stringify(view)}\n`)
    process.exit(0)
  }
  let draft = readFileSync(0, 'utf8')
  let userText = ''
  if (process.argv.includes('--user-text-stdin')) {
    const cut = draft.indexOf('\0')
    if (cut < 0) {
      process.stdout.write(`${JSON.stringify({ ok: false, instrument: true, error: '標準輸入少了分隔回覆與 user 原話的 NUL' })}\n`)
      process.exit(66)
    }
    userText = draft.slice(cut + 1)
    draft = draft.slice(0, cut)
  }
  if (process.argv.includes('--questions')) {
    let input
    try {
      input = JSON.parse(draft)
    } catch {
      console.error('無法讀取提問工具輸入')
      process.exit(2)
    }
    const failure = checkQuestions(input, ssot, things)
    if (failure) console.error(failure)
    process.exit(failure ? 2 : 0)
  }
  const problems = [...draftProblems(draft, ssot, { userText }), ...questionItemProblems(draft, things)]
  process.stdout.write(`${JSON.stringify({ ok: problems.length === 0, problems, ...view })}\n`)
  process.exit(problems.length === 0 ? 0 : 2)
}
