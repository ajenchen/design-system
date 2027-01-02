// ═══════════════════════════════════════════════════════════════════════════
// 「這句話算不算發版同意」的**唯一**判準
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼有這個檔**(2026-09-20,對抗性稽核抓出來的 blocker):
// 判準原本有三份,彼此不一致:
//   1. `infra/governance/release-workflow.json` 的 consentPhrases / questionMarkers /
//      denialMarkers —— **沒有任何執行面讀它**,只有測試斷言其中一個字串(裝飾性 SSOT)
//   2. `record_release_consent.sh` 自己寫的三條 regex —— 與上面那份不同
//   3. `writeReleaseConsent()`(agent 手動落地那條路)—— **一條都沒有**
// 而磁碟上 14 筆收據裡 10 筆走第 3 條路,也就是 agent 自己寫的。canonical 白紙黑字寫
// 「問句／否定不算同意」,實際上那句話只在第 2 條路上被執行,第 3 條路完全繞過。
// 等於 agent 在自我認證 —— M36(a)「禁把自己的推論寫成 user 的決定」被機制本身破壞。
//
// 現在:判準只住在 release-workflow.json(SSOT),實作只有這一支,hook 與手動落地共同消費。
//
// ── 判定順序(順序本身就是規則)────────────────────────────────────────────
// 1. **主張自己早就同意過** → consent。這一類**贏過問號**:
//    「我他媽到底要講幾次發版?」「我不是老早就說滿足我的要求就發版了嗎?」
//    句子裡有問號,但沒有任何讀法是在問我要不要發 —— 它在陳述「我早就說過了」。
//    把它當問句丟掉,正是 user 連續兩天暴怒的直接原因。
// 2. **A-不-A 問句**(要不要／可不可以／能不能／該不該)+ 同意詞 → question。
//    中文的 A-不-A 問句**字面上內嵌否定詞**:「要不要發版」裡面就有「不要發版」。
//    不先攔下來,一句在問我的話會被當成撤回而把同意刪掉(2026-09-20 實測)。
// 3. **否定** → withdraw。否定詞一律**要帶發版受詞**:裸的「不要發」會命中
//    「不要發生問題」而把同意刪掉(實測),裸的「先不要」會命中「先不要管那個」。
//    2026-11-21(工作包 RC-LANG-FP)補「不發版 / 不能發版 / 延後發版」這一族(先前「先不發版」「這次不發版」
//    「延後發版」「還不能發版」都落到第 8 步被判成同意);同一句後面有問號或「嗎」就不算否定,交給第 6 步判問句、不撤回。
//    2026-12-18(0.1.0-beta.168 包 consentrel)補「否定詞與發版中間夾了字」這一族:「不要自己發版」「別再發版了」「不准擅自發版」
//    「沒叫你發版」先前都落到第 8 步判成同意(排程提示「…不要自己發版…」會被記成發版同意)。中間只准夾**列舉出來的**副詞或代名詞
//    (你 / 自己 / 擅自 / 急著 / 再 / 現在 / 直接 …,清單在 release-workflow.json denialMarkers 最後兩條),不是任意字 ——
//    「不要問我，自己發版」「不要再問了，發版」「不用急，發版」夾的字不在清單裡,照舊判同意。代價照實寫:否定加條件的
//    「不要自己發版，等我看完預覽」由第 4 步的 deferred 改判 withdraw(明確的否定要贏,同第 4 步那一句)。
//    `scripts/tests/test-release-consent.mjs` 5l 兩面鎖住;本機 22 份紀錄裡 user 本人打、含同意詞的 111 則(去重)判定改前改後全部不變。
// 4. **條件 / 延後**:命中 conditionalMarkers 的字面(等我／確認後／明天／如果…)+ 同意詞 → deferred。
//    分界只有「有沒有命中清單的字」,判準不懂條件在誰身上;兩個方向都有已知誤判。
//    例句、「…做完了就發版」為何不收、待辦,寫在函式內第 4 步;
//    `scripts/tests/test-release-consent.mjs` 5e、5f 鎖住現況(2026-11-18)。
// 5. 沒有同意詞 → none。
// 6. **問句**(可以嗎／是否／…嗎／?／多久、何時這類疑問詞)→ question。保守側:
//    不記錄、也不撤回,而且**必須印出來讓人知道它被擋了**(靜默丟棄才是真正的傷害)。
// 7. **只是提到**(2026-11-21,工作包 RC-LANG-FP)→ mention。每一處同意詞都不是在下指示:
//    前面緊接 mentionPrefixes(上次 / 已 / 沒 …),或後面接的不是 directiveEndings(句尾或標點,中間可夾語助詞、
//    收尾的引號 / 括號、刪節號、emoji;同意詞後面到訊息結尾只剩這些加 courtesyTails 的禮貌 / 附和詞 —— 謝謝 / OK / 好的 … —— 也算)。
//    例:「自上次發版後的異動」「還原已發布的 Button」。不記錄也不撤回,hook 要出聲。理由與邊界寫在函式內第 7 步。
//    頓號「、」不算句尾(2026-12-18):同意詞後面接「、」= 列舉還沒列完,例「需要我決定的事(BL-507、發版、視覺基準圖)」→ mention。
//    列舉的中間項不算指示(2026-12-18,包 consentlist 規格核對必修 1):同意詞前後都緊接 enumerationSeparators(、,，;；/／・ 冒號 開括號
//    換行 行首條列記號),而且後面還接著不只是禮貌詞的下一項 → 那一處不算,例「待決:BL-507,發版,視覺基準圖」→ mention。
// 8. 其餘 → consent。
//
// 9. **同一則裡單獨收回**(只收緊:只把 consent 改成 withdraw,別的判定不動)。「發版，但先不要」「不要(換行)發版」「發版。我說錯了」:
//    拿標點與換行切開,有一小段整段就是收回的話(retractionPhrases)→ withdraw。整段才算:「這題算了,發版」「不用等我,發版」照舊 consent。
//    之後的訊息同一份字詞(retractionIn),由 scripts/lib/user-prompt-quotes.mjs laterUserWithdrawal 用。
//
// AI 那一側(release-self-audit Mechanism 12:AI 是不是在請 user 說同意)用 `isReleaseRequestPhrase`,
// 它也只是套用上面這份判定,不另寫詞表;寫在本檔下方。
//
// 任何一邊的修改都要同時更新 SSOT 與兩面對照測試(`scripts/tests/test-release-consent.mjs`),
// 對照組必須用磁碟上真實出現過的原話當 fixture —— 不會紅的對照組是零證據。

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from './direct-run.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const WORKFLOW_PATH = resolve(ROOT, 'infra/governance/release-workflow.json')

/** 判準只有一個來源:release-workflow.json 的 releaseConsent 區塊。 */
export function loadConsentPolicy(path = WORKFLOW_PATH) {
  const policy = JSON.parse(readFileSync(path, 'utf8')).releaseConsent
  if (!policy) throw new Error('release-workflow.json 缺 releaseConsent 判準')
  if (!Number.isInteger(policy.holdRulingReasonMinCharacters) || policy.holdRulingReasonMinCharacters < 1) throw new Error('releaseConsent.holdRulingReasonMinCharacters 必須是正整數 —— 少了它,空理由也算寫過')
  for (const key of ['consentPhrases', 'questionMarkers', 'denialMarkers', 'priorConsentAssertions', 'aNotAQuestions', 'conditionalMarkers', 'mentionPrefixes', 'directiveEndings', 'enumerationSeparators', 'holdCues', 'releaseHoldCues', 'retractionPhrases', 'retractionLeads', 'retractionTails', 'courtesyTails', 'nonUserFrames', 'nonUserPreambles']) {
    if (!Array.isArray(policy[key]) || policy[key].length === 0) {
      throw new Error(`releaseConsent.${key} 必須是非空陣列 —— 判準缺一項就等於那一面沒有防線`)
    }
  }
  return policy
}

/**
 * 這則輸入裡「user 自己打的字」(BL-014,2026-12-03)。UserPromptSubmit 的 prompt 不一定是 user 打的:
 * 背景任務通知(`[SYSTEM NOTIFICATION …` + `<task-notification>`)、跨 session 訊息(`<cross-session-message from=…>`)、
 * 代理訊息(`<agent-message …>` / `<teammate-message …>`)都以 user turn 送進來,裡面常有「發版」字眼 ——
 * 實例(都在對話紀錄裡發生過,`scripts/tests/test-release-consent.mjs`「BL-014」段當 fixture):跨 session 訊息轉述
 * 「…讓他一併處理再一起發版」判成同意、子代理報告「…後說『發版』」判成同意、子代理報告「…讀回少一條就不發布」判成撤回。
 * 判同意 / 撤回只看 user 自己的字:
 *   - nonUserPreambles 任一個出現處起,到它後面第一個 nonUserFrames 框收尾為止整段拿掉(後面沒有框收尾 → 拿到結尾);
 *   - nonUserFrames 列的框(`<名稱 …>…</名稱>`)整段拿掉;沒收尾的框從開頭標籤拿到結尾(寧可少判,不可多判);
 *   - 剩下的(user 在通知前後自己打的字)照常判。
 * 清單住 release-workflow.json(與其他判準同一份);hook 與 agent 手動落地(writeReleaseConsent)都先過這一關。
 * check_propose_without_benchmark.sh 的問句 / 額度 / M26 提示也只看這一段(下方命令列 `--question` / `--user-voice`;
 * 2026-12-19 BL-497 (2) 拿掉那支 hook 自己的框判斷 PROMPT_HARNESS_FRAME_RE,改用這一份)。
 * 「Another Claude session sent a message:」2026-12-19 補進 nonUserPreambles:本機對話紀錄 1556 則跨 session 訊息以它開頭、後面接
 * <cross-session-message> / <agent-message> 框;舊 hook 另認的「[Subagent hand-back]」只出現在 <agent-message> 框裡(775 則,沒有一則在開頭),
 * 框已整段拿掉,不另列;「Another session sent a message:」(沒有 Claude)在對話紀錄裡沒有一則當 prompt 開頭出現過,不列。
 */
export function userVoiceOfPrompt(text, policy = loadConsentPolicy()) {
  let value = String(text ?? '')
  const names = policy.nonUserFrames.map(escapeFrameName).filter(Boolean)
  const closing = new RegExp(`</(?:${names.join('|')})\\s*>`, 'u')
  for (const prefix of policy.nonUserPreambles) {
    for (let index = value.indexOf(prefix); index !== -1; index = value.indexOf(prefix)) {
      const after = value.slice(index)
      const close = closing.exec(after)
      value = `${value.slice(0, index)} ${close ? after.slice(close.index + close[0].length) : ''}`
    }
  }
  for (const name of names) {
    value = value.replace(new RegExp(`<${name}(?:\\s[^>]*)?>[\\s\\S]*?</${name}\\s*>`, 'gu'), ' ')
  }
  const open = new RegExp(`<(?:${names.join('|')})(?:[\\s>]|$)`, 'u').exec(value)
  if (open) value = value.slice(0, open.index)
  return value.trim()
}

const escapeFrameName = (name) => String(name).replace(/[^a-z0-9-]/gu, '')

const hasAny = (text, list) => list.some((item) => new RegExp(item, 'iu').test(text))
const hasLiteral = (text, list) => list.some((item) => text.includes(item))
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')

/**
 * 發版同意與問句提醒「一題只答一次」共用的問句判準(2026-11-21 PROC-H):questionMarkers ∪ aNotAQuestions(兩份都在 release-workflow.json)。
 * 使用者:classifyConsentPrompt 第 6 步(走到第 6 步時 A-不-A + 同意詞已在第 2 步返回,所以結果跟改前只比 questionMarkers 相同),
 * 以及 check_propose_without_benchmark.sh 的問句提醒「一題只答一次」(經下方命令列 `--question`;2026-12-09 BL-331 前叫「先回一句,再開始查」)。
 * 不是 repo 裡唯一的問句判斷(照實列,尚未合併):packages/design-system/ds-canonical/hooks/lib/ask-route.mjs 的 isQuestion
 *(逐句看句尾 ?/嗎/呢)。兩份判的範圍不同,合併要另外對過各自的判定(原另有 stop_self_audit.sh Mechanism 9 的 ASK_TAIL_RE,2026-12-20 退場)。
 * 疑問詞(多久 / 什麼時候 / 何時 / 幾時 / 怎麼 / 為什麼)2026-12-12 起也在 questionMarkers(BL-455 第三例:user 問「還要多久才能發版」
 * 沒有問號、被記成同意),所以「大概還要多久」這類沒有問號的問句兩邊都認得到;代價照實寫:陳述句裡帶這些詞(「不管怎麼樣」)也算問句 ——
 * 發版同意那一側是保守側(不記錄也不撤回、hook 會出聲),問句提醒那一側是多提醒一次。仍認不到的:沒有問號也沒有這些詞的問句。
 */
export function isQuestionText(text, policy = loadConsentPolicy()) {
  const value = typeof text === 'string' ? text : ''
  return hasAny(value, policy.questionMarkers.map(escapeRegExp)) || hasLiteral(value, policy.aNotAQuestions)
}

/**
 * 第 7 步:逐處看句中的同意詞。
 *   directive  = 有一處是在「下指示」:前面沒有緊接 mentionPrefixes,而且後面緊接 directiveEndings
 *                (句尾或標點;中間可夾語助詞、收尾的引號 / 括號、刪節號、emoji)。
 *   unprefixed = 有一處前面沒有緊接 mentionPrefixes(不論後面接什麼)。
 * courtesyTails(謝謝 / OK / 好的 …,2026-11-22 工作包 N1-PREP):同意詞後面**整段到訊息結尾**拿掉這些詞之後,
 * 只剩空白 / 標點 / 語助詞 / 收尾符號 / emoji(反覆套 directiveEndings 吃得到訊息結尾)時,才拿掉它們再比對句尾,
 * 所以「發版 謝謝」「發版 OK 謝謝」「發版 謝謝！」與「發版」同判。比對不分大小寫(OK / ok / Thanks 同一條)。
 * 其餘一律照原文比對,與沒有詞表時同判:禮貌詞後面還接著別的字的 ——「發版 謝謝，但先不要」「發版 OK，開玩笑的」
 *(禮貌詞後面隔標點再接字)、「發版 謝謝你們之前的幫忙」「發版 好像有問題」「發布好的版本」(禮貌詞直接接字)——
 * 都照 RC-LANG-FP 判 mention。
 * enumerationSeparators(列舉分隔,2026-12-18 包 consentlist 規格核對必修 1):同意詞**前面**緊接一個分隔(、,，;；/／・ 冒號 開括號
 * 換行 行首條列記號,中間可夾空白)、**後面**也緊接一個分隔,而且那個分隔之後拿掉禮貌詞還剩不只句尾的字(= 列舉還有下一項)→ 這一處
 * 是列舉的中間項、不算指示(照樣算 unprefixed,AI 那一側照舊判在要)。只有一邊是分隔的不動:「可以改，發版」(前面不是分隔)、
 * 「可以改，發版，謝謝」(後面只剩禮貌詞)、「(BL-507、發版)」(列在最後一項,後面是收尾括號)都照舊判。
 * 五份清單都住在 release-workflow.json;本函式只負責逐處套用。
 */
function consentPhraseUses(text, policy) {
  const prefixes = policy.mentionPrefixes.map((item) => new RegExp(`(?:${item})$`, 'u'))
  const endings = policy.directiveEndings.map((item) => new RegExp(`^(?:${item})`, 'u'))
  // 長的先比:「好的」要整個拿掉,不能先拿掉「好」留下「的」
  const courtesy = [...policy.courtesyTails].sort((a, b) => b.length - a.length).map(escapeRegExp)
  const courtesyPattern = courtesy.length ? new RegExp(`(?:${courtesy.join('|')})`, 'giu') : null
  // 整段都只是句尾:從頭反覆吃 directiveEndings(空白 / 語助詞 / 收尾符號 / emoji,後接標點或訊息結尾),一路吃到訊息結尾才算。
  // 吃不動(剩下的開頭不是句尾)或某次只吃到空字串卻還沒到結尾 → 不算。
  const onlyEndingsToEnd = (rest) => {
    let left = rest
    while (left.length > 0) {
      const step = Math.max(0, ...endings.map((pattern) => pattern.exec(left)?.[0].length ?? 0))
      if (step === 0) return false
      left = left.slice(step)
    }
    return true
  }
  // 列舉的中間項:前後都緊接分隔、而且後面還有下一項(拿掉禮貌詞之後不只剩句尾)
  const separators = policy.enumerationSeparators.map((item) => `(?:${item})`).join('|')
  const separatorBefore = new RegExp(`(?:${separators})\\s*$`, 'u')
  const separatorAfter = new RegExp(`^\\s*(?:${separators})`, 'u')
  const listMiddle = (before, after) => {
    if (!separators || !separatorBefore.test(before)) return false
    const separator = separatorAfter.exec(after)
    if (!separator) return false
    const next = after.slice(separator[0].length)
    return !onlyEndingsToEnd(courtesyPattern ? next.replace(courtesyPattern, '') : next)
  }
  let unprefixed = false
  for (const phrase of policy.consentPhrases) {
    for (let at = text.indexOf(phrase); at >= 0; at = text.indexOf(phrase, at + 1)) {
      const before = text.slice(0, at)
      const after = text.slice(at + phrase.length)
      if (prefixes.some((pattern) => pattern.test(before))) continue
      unprefixed = true
      if (listMiddle(before, after)) continue
      // 禮貌詞只在「同意詞後面整段到訊息結尾,拿掉禮貌詞之後只剩句尾」時才拿掉;
      // 後面還接著別的字(「發版 謝謝，但先不要」)就照原文比對,跟沒有詞表時同判(RC-LANG-FP 的判定)。
      const stripped = courtesyPattern ? after.replace(courtesyPattern, '') : after
      const rest = stripped !== after && onlyEndingsToEnd(stripped) ? stripped : after
      if (endings.some((pattern) => pattern.test(rest))) return { directive: true, unprefixed }
    }
  }
  return { directive: false, unprefixed }
}

/** 貼上的字(不是 user 自己打的)。 */
export const PASTED_CONTENT = /<pasted_content\b[\s\S]*?<\/pasted_content[^>]*>/gu

/**
 * 這段話裡單獨的收回意思(先不要 / 算了 / 等一下 / 我說錯了 / 等我看完 …):回那一小段,沒有 → null。純函式。
 * 拿標點與換行切開,去掉前面的轉折詞(retractionLeads)與句尾的語助詞(retractionTails),整段等於 retractionPhrases 之一才算;
 * 講的是別件事的(「那條分支先不要刪」「等一下我要開會」)整段不相等,不算。貼上的字(<pasted_content>)不是 user 說的,不看。
 */
export function retractionIn(text, policy = loadConsentPolicy()) {
  const any = (list) => list.map((item) => `(?:${item})`).join('|')
  const whole = new RegExp(`^(?:${any(policy.retractionLeads)})?\\s*(?:${any(policy.retractionPhrases)})\\s*(?:${any(policy.retractionTails)})?$`, 'iu')
  const said = String(text ?? '').replace(PASTED_CONTENT, '\n').replace(/\p{Cf}/gu, '')
  return said.split(/[\n\r，,。．.！!？?；;、：:…~～]+/u).map((part) => part.trim()).find((part) => part && whole.test(part)) ?? null
}

/**
 * 暫停或猶豫的話分兩級(BL-1577)。清單列不完,合併前的逐則清單仍要讀。
 *   holdIn        = holdCues 或 releaseHoldCues 命中任一 → 回那一小段。只中 holdCues 的是「講別件事或判不出」:先停、列原文,
 *                   由協調者逐句寫明「講的不是發版」記進收據才放行(release-orchestrator consent-rule)。
 *   releaseHoldIn = 明確收回或暫停發版:releaseHoldCues 命中,或某一小段除了語助詞就只有那個停頓的詞(沒有別的對象)→ 要 user 再說一次。
 * 兩者都不刪既有同意以外的東西、不把任何判定改寬。
 */
export function holdIn(text, policy = loadConsentPolicy()) {
  return firstCue(said(text), [...policy.releaseHoldCues, ...policy.holdCues])
}
export function releaseHoldIn(text, policy = loadConsentPolicy()) {
  const value = said(text)
  const release = firstCue(value, policy.releaseHoldCues)
  if (release) return release
  // 一小段(標點、換行切開)除了語助詞整段就是停頓詞 = 沒有別的對象
  const bare = (part) => part.replace(/[\s\p{P}\p{Extended_Pictographic}啊喔哦啦了吧嘛耶呢欸嗯]+/gu, '')
  for (const part of value.split(/[\n\r，,。.！!？?；;、：:…~～]+/u)) {
    const hold = firstCue(part.trim(), policy.holdCues)
    if (hold && bare(part) === bare(hold)) return hold
  }
  return null
}
const said = (text) => String(text ?? '').replace(PASTED_CONTENT, '\n').replace(/\p{Cf}/gu, '')
function firstCue(value, cues) {
  for (const cue of cues) {
    const hit = new RegExp(cue, 'iu').exec(value)
    if (hit) return hit[0].replace(/^[\s，,。.！!？?；;、：:]+/u, '')
  }
  return null
}

/** 給人讀的原文:收成一行(命令列輸出一行一個判定)。 */
export const oneLine = (text) => String(text ?? '').trim().replace(/[\t\r]+/gu, ' ').replace(/\n+/gu, ' ⏎ ')

/**
 * @returns {{verdict: 'consent'|'withdraw'|'question'|'deferred'|'mention'|'none', reason: string}}
 *   consent  = 記錄同意
 *   withdraw = 撤回既有同意
 *   question = 偵測到同意詞但判為問句;**不記錄也不撤回**,呼叫端必須把這件事說出來
 *   deferred = 條件/延後的說法(等我看完再發版);同樣不記錄也不撤回,必須出聲
 *   mention  = 有同意詞,但只是提到(上次發版後 / 已發布的…),沒有一處在下指示;同樣不記錄也不撤回,必須出聲
 *   none     = 與發版無關
 */
export function classifyConsentPrompt(text, policy = loadConsentPolicy()) {
  const judged = classifyByPhrase(text, policy)
  const retraction = judged.verdict === 'consent' ? retractionIn(text, policy) : null
  if (retraction) return { verdict: 'withdraw', reason: `同一則裡有收回的意思「${retraction}」;真的要發版,請單獨再說一次「發版」` }
  // 同一則裡講別件事或判不出的停頓詞不在這裡擋:記下,合併前停下等協調者逐句寫明(consentHoldsToRule)
  const hold = judged.verdict === 'consent' ? releaseHoldIn(text, policy) : null
  return hold ? { verdict: 'deferred', reason: `同一則裡有收回或暫停發版的話「${hold}」。原文:「${oneLine(text)}」;真的要發版,請單獨再說一次「發版」` } : judged
}

/** 判定順序第 1–8 點。 */
function classifyByPhrase(text, policy) {
  const value = typeof text === 'string' ? text : ''
  if (!value.trim()) return { verdict: 'none', reason: '空內容' }

  // 1. 主張早就同意過 —— 贏過問號
  if (hasAny(value, policy.priorConsentAssertions) && hasLiteral(value, policy.consentPhrases)) {
    return { verdict: 'consent', reason: 'user 明確表示自己早就同意過(問號只是語氣,不是在問我)' }
  }
  // 2. 中文 A-不-A 問句**字面上內嵌否定詞**:「要不要發版」裡面就有「不要發版」。
  //    不先攔下來的話,一句在問我的話會被當成撤回而刪掉同意(2026-09-20 實測)。
  //    必須排在否定之前,而且只在同時出現同意詞時才算 —— 「要不要吃飯」與發版無關。
  if (hasLiteral(value, policy.aNotAQuestions) && hasLiteral(value, policy.consentPhrases)) {
    return { verdict: 'question', reason: 'A-不-A 問句(在問我,不是在指示我)' }
  }
  // 3. 否定(一律要帶發版受詞)—— 明確說不要,勝過任何條件句
  if (hasAny(value, policy.denialMarkers)) {
    return { verdict: 'withdraw', reason: 'user 明確說不要發' }
  }
  // 4. **條件 / 延後**:「等我看完預覽再發版」「確認完再發版」—— 那是在描述條件,不是現在就發。
  //    2026-09-21 對抗稽核抓到:先前這類一律落到最後的 catch-all 判成 consent,
  //    **連 release-workflow.json 自己存的 userVerbatim(2026-09-02 user 定義這道閘的那句話)
  //    餵回判準都會被判成「現在就發版」並寫出有效收據** —— 那正是這道閘要防的事。
  //    **必須排在否定之後**:「先不要發版,我再看看」同時命中「先…再」與「不要發版」,
  //    明確的否定要贏(2026-09-21 當場被 hook 測試抓到)。
  //    與 question 同樣:不記錄、也不撤回,但一定要出聲。
  //
  //    **實際的分界是「有沒有命中 conditionalMarkers 的字面」**(2026-11-18 照實補記;判準沒有改):
  //    命中清單 + 有同意詞 → deferred;沒命中就往下走,有同意詞又不是問句 → consent。
  //    程式不分辨條件在誰身上(要等 user 看、等時間、還是等 AI 做完),也不分辨時態。
  //    455f1583(2026-09-21)加這份清單的理由是「條件句不是現在就發」,連機器那一側的
  //    「如果 CI 全綠就發版」判成 consent 也算 bug(5d 鎖住);清單是這個意圖的字面實作,沒列到的說法照舊判 consent。
  //
  //    **「…做完了就發版」這一類判 consent,原因只是清單裡沒有它的字**(例:「現在該做的任務都做完了就發版」)。
  //    2026-11-17 自查(交接 logs/self-audit-2026-11-17.json)提議把它加進清單,不採
  //    (該次工作交接 OPEN-ITEMS B1、規劃 ND1),5e 鎖住。查得到的依據只有一句 user 原話,
  //    governance/memory/feedback_solo_dev_workflow.md「Invariants」(同句在 scripts/tools/release-orchestrator.mjs#productContentDigest 的檔頭說明):
  //    「你他媽我從頭到尾就這樣要求,也沒有新增任何設計需求?你他媽到底是要我說發版說到何時?」
  //    —— 那句是 2026-09-20 針對「同意綁 commit／分支、切一次工作就要重講」說的;
  //    拿來套到這一類(改判 deferred 會逼 user 再講一次「發版」)是 AI 推導。
  //    以下也是 AI 推導:這類說法是 user 把「做完」交給 AI 判;保護不靠再問 user,而是同意綁產品指紋
  //    (scripts/tools/release-orchestrator.mjs `consentCoversHead`),預覽看得見的檔一動,從同意那一版起算的成品頁(含待決題)要 0 項才不必重新確認(BL-458),
  //    合併前 required CI 仍要全綠;AI 誤報「做完」是回報誠實的問題,改判準修不到它。
  //    照 455f1583 的意圖,這一類也算條件句;不收是 ND1 只對這一類的刻意例外,不是放過其他條件句的理由。
  //    (本檔判定順序第 1 點的例句「我不是老早就說滿足我的要求就發版了嗎?」沒標出處、對不到原始對話,
  //    不作依據;本段前一版曾把它寫成 user 原話,已撤回。)
  //
  //    **邊界(2026-11-21 收緊後的現況;5f 逐句鎖住,改清單就要一起改這段與 5f)**
  //    2026-11-21(工作包 E7,E1 驗證時登記的工程待辦)補了兩面:
  //      偏放行 → 改判 deferred:條件在 user 身上(給我看 / 讓我看 / 我說可以再 / 看完或看一下沒問題就 / 沒問題才)
  //      或在時間上(晚點 / 下午 / 過兩天 … 緊接發版)的說法:
  //      「改完給我看,我說可以再發版」「你部署好讓我看,沒問題就發版」「看完沒問題就發版」「我看一下沒問題就發版」
  //      「確認沒問題才發版」「晚點發版」「下午再發版」「過兩天發版」。
  //      偏保守 → 改判 consent:「我看過 / 我看完 / 我確認過 / 我確認完」後面緊接「了」= 已經看過,不是條件:「我看過了,發版」。
  //    每一條都刻意窄,不吃已經看過的同意:「預覽我看了沒問題就發版」(看了 ≠ 看完 / 看一下)、「你給我看的那版沒問題，發版」
  //    (給我看的)、「我下午看過了，發版」(時間詞後面不是緊接發版)都仍是 consent;5f 逐句鎖住。
  //    仍是已知分界、這次不動:「CI 綠了就發版」consent 而 5d「如果 CI 全綠就發版」deferred(機器那一側的條件,
  //    合併前 required CI 本來就要全綠,同 ND1 的保護理由 —— AI 推導);「先把剩下的做完再發版」「如果都做完了就發版」
  //    deferred(命中「先…再」「如果」,ND1 只管「…做完了就」那一類)。
  //    磁碟上 user 真的說過、含發版 / 發布字樣的話(2026-09-25 到 11-20 的 transcript 掃出 17 則)在收緊前後判定全部不變;
  //    其中與「要不要發版」同形狀的 10 句 5g 逐句鎖住 —— 補的詞只動到上面那些例句,沒有動到 user 實際講過的任何一句。
  //
  //    **2026-12-12 BL-455 再補兩類(5j 逐句鎖住)**:user 兩句原話被記成同意 ——
  //      (a) 發版是目的、不是指令:「準備(要)發版」「發版前 / 之前…」「為了發版…」(原話「…把該做或是現在可以做的待辦做一做準備發版」)。
  //          三條都帶前後字擋已看過的同意:「發版前的預覽我看過了，發版」(的 = 修飾語)、「上次發版前…」(講別次)、
  //          「因為發版失敗了，重新發版」(因為 / 認為 / 以為 / 作為… 的「為」不是「為了」)都仍是 consent。
  //      (b) 條件在 user 身上、以「沒有…(要 / 待 / 需要 / 得 / 讓 / 給)(我)(確認 / 看 / 決定 / 過目)…就…發版」說的
  //          (原話「沒有我要確認的圖就可以發版」;BL-458 協調者例句「沒有圖要確認就直接發版」—— 第一版只認「沒有」後面緊接「我要 / 要我…」,
  //          「沒有圖要確認」中間隔了「圖」就漏,2026-12-12 改成「沒有」與確認動詞之間最多 8 個字)。條件是「有沒有東西要 user 先確認」,
  //          不是現在就發;user 事先直接說「發版」才是事先同意(BL-458:同意之後的改動由發版閘照成品頁判,不靠這句條件句)。
  //          只收這個窄形狀,**不收一般的「…就(可以)發版」**:5e「現在該做的任務都做完了就發版」(ND1)、5g 兩句 user 真實同意
  //          (「…總之確保確認好之後就發版」「…還能發版完成的話就發版」)、5f「CI 綠了就發版」「預覽我看了沒問題就發版」、
  //          與「現在就可以發版了」都會被一起擋掉 —— 前三類是刻意判 consent 的已定邊界,最後一句是明確同意。
  if (hasAny(value, policy.conditionalMarkers) && hasLiteral(value, policy.consentPhrases)) {
    return { verdict: 'deferred', reason: '這是條件或延後的說法(等/確認後/才/如果…),不是現在就發' }
  }
  // 5. 沒有同意詞
  if (!hasLiteral(value, policy.consentPhrases)) {
    return { verdict: 'none', reason: '沒有同意詞' }
  }
  // 6. 問句 ≠ 同意(M36)
  if (isQuestionText(value, policy)) {
    return { verdict: 'question', reason: '有同意詞但判為問句(保守側:不記錄也不撤回)' }
  }
  // 7. **只是提到**(2026-11-21,工作包 RC-LANG-FP;E7 實作者回報、E7 審查實測)。
  //    先前走到這裡一律判 consent:句子裡只要有「發版 / 發布」、又不是問句 / 否定 / 條件,就寫出有效收據。
  //    user 2026-09-26 那句全面稽核指示(「確保所有包括自上次發版後的異動都是追根究柢的增刪改…」)與
  //    2026-10-27 那句 Q4 回覆(「…還原已發布的 Button tertiary xs…」)都會被判成「現在就發版」—— 這道閘要防的正是這件事。
  //    分界:同意詞要當指示用 —— 後面緊接句尾或標點(中間可夾 吧 / 了 / 囉 …),而且前面不是 上次 / 已 / 沒 … 這類
  //    「講的是別次或已發生的事」的字。只要有一處符合就照舊往下判 consent;「…發版完成的話就發版」靠最後那一處成立。
  //    只放在問句之後、consent 之前:只會把原本的 consent 改成 mention,不動其他判定(5g 鎖的 10 句判定不變)。
  //    刻意保守、已知會擋到的:「發版到 npm」「發布新版本」這類同意詞後面直接接受詞的說法 → mention(hook 會出聲,
  //    請 user 直接說「發版」);流程設計本來就是請 user 說「發版」兩個字(skills/standard-release/SKILL.md 1.5),真句表與 N1 回覆「可以改，發版」都在句尾。
  //    `scripts/tests/test-release-consent.mjs` 5h 兩面鎖住,並在記憶體裡拿掉兩份清單證明這幾格量得到。
  //    句尾也收收尾的引號 / 括號(」』”"’'）)]】〕〉》)、刪節號(…⋯)、emoji,以及只在訊息最後的冒號(RC-LANG-FP 規格核對必修 2):
  //    hook 對 mention 印「直接說「發版」即可」,user 照著連引號打出 「發版」 若仍判 mention,就永遠落不了地(繞圈);
  //    「發版🙏」「可以改，發版🙏」「（發版）」也是同一類。代價照實寫:轉述句「你說「發版」。」也判 consent
  //    (base f87872c8 本來就判 consent,不是新放寬)。引號 / 括號後面還接著字(「發版」流程、發版（beta.140）)仍是 mention。
  //    2026-11-22(工作包 N1-PREP,帳本 J-b989803a2d):同意詞後面只接空白 / 標點 + 禮貌或附和詞(courtesyTails:謝謝 / 感謝 /
  //    OK / 好的 …)一路到訊息結尾 → consent。RC-LANG-FP 之後「可以改，發版 謝謝」「發版 謝謝」「發版 OK」判 mention,hook 不落地、
  //    要 user 再說一次「發版」;user 明說過不要一再要他說(governance/memory/feedback_solo_dev_workflow.md「Invariants」)。
  //    詞表不分大小寫;👍 / 🙏 這類 emoji 不必列,directiveEndings 本來就把 emoji 當語助詞。只放寬這一類(N1-PREP 審查必修 1 收窄):
  //    禮貌詞後面還接著別的字的,不論中間有沒有標點 ——「發版 謝謝，但先不要」「發版 OK，開玩笑的」「發版 謝謝，算了」
  //    「發版 謝謝你們之前的幫忙,但先不要」—— 照原文比對,判定與沒有詞表時相同(mention);同意詞後面先接受詞(「發版到 npm 謝謝」)也是 mention。
  //    刻意保守的邊界:「發版 謝謝。另外那個也看一下」這種禮貌詞後面另起一句的也照原文判 mention(hook 會出聲)。
  //    沒有禮貌詞、標點直接接字的,走到這一步是 consent;其中「發版，但先不要」這種單獨收回的,由第 9 點(classifyConsentPrompt)改判 withdraw。
  //    **頓號「、」不算句尾(2026-12-18,包 consentlist)**:2026-12-18 02:42 協調者的排程提示「需要擁有者決定的事(BL-507 A/B、發版、
  //    BL-634 的 4 張視覺基準圖)只記進…清單」判成 consent、hook 記成待綁定同意(來源核對已另外擋下非 user 打的那一則);user 自己打同一種列舉
  //    (「需要我決定的事(BL-507 A/B、發版、4 張視覺基準圖)先列成清單」)也判 consent。根因:directiveEndings 的標點類含「、」,
  //    同意詞後面接「、」被當成「指示說完了」—— 但頓號只連接並列的項目,後面一定還接著同一串的下一項,句子沒有結束(M37:有標點 ≠ 說完一句)。
  //    拿掉「、」只是讓它跟「後面還接著字」同判:「發版、更新 Storybook」與既有的「立刻發版並更新 Storybook」「發版到 npm」一樣判 mention、
  //    hook 出聲請 user 直接說「發版」(skills/standard-release/SKILL.md 1.5「user 看過預覽後在對話說「發版」」)。
  //    逗號 / 分號 / 換行仍是句尾:它們真的會結束一句指示(本機紀錄裡 user 本人打的「同意詞+逗號+後文」有 2 則是同意,臨時拿掉逗號重掃即改判 mention;
  //    那 2 則的同意詞前面不是分隔號)。
  //    **列舉的中間項不算指示(2026-12-18 包 consentlist 規格核對必修 1)**:用逗號 / 分號 / 換行 / 條列(- / 1. / •)列的清單,同意詞夾在中間
  //    (「需要我決定的事(BL-507 A/B,發版,4 張視覺基準圖)先列成清單」「待決:BL-507,發版,視覺基準圖」「- 發版」後面還有下一行)先前判 consent ——
  //    同意詞前後都緊接列舉分隔(release-workflow.json enumerationSeparators),而且後面那個分隔之後拿掉禮貌詞還有字(= 還有下一項)→ 那一處不算指示
  //    (consentPhraseUses 的 listMiddle)。只有一邊是分隔的照舊:「可以改，發版」「可以發版，但…」(前面不是分隔)、「可以改，發版，謝謝」
  //    (後面只剩禮貌詞)、排程測試句「…預覽沒有要擁有者看的,發版」(後面沒有下一項)。會一起改判的真指示:「改好了，發版，然後通知 TT」這種
  //    同意詞夾在兩個逗號中間、後面另接動作的 → mention,與「發版、更新 Storybook」「發版到 npm」同一側(hook 出聲請 user 直接說「發版」)。
  //    仍是已知分界:列在最後一項的(「…、視覺基準圖、發版」「(BL-507、發版)」)後面是句尾 / 收尾括號,仍判 consent ——
  //    字面上與 N1 回覆「可以改，發版」同形,分不開,不另猜語意。5k 逐句鎖住;非 user 打的提示靠來源核對擋
  //    (scripts/lib/user-prompt-quotes.mjs consentPromptProvenance)。
  //    本機 27 份紀錄裡 user 本人打、含同意詞的 128 則判定改前改後全部不變(拿掉「、」與加列舉中間項兩步各自重掃)。
  //    否定 / 條件 / 問句在前面幾步就判定,不受詞表影響。`scripts/tests/test-release-consent.mjs` 5i 兩面鎖住:逐條拿掉詞證明量得到,
  //    並把每一句只接禮貌詞的同意句後面接上「，但先不要」這類尾巴,逐句核對判定與沒有詞表時相同。
  if (!consentPhraseUses(value, policy).directive) {
    return { verdict: 'mention', reason: '講的是別次或已發生的事,或把發版當名詞 / 修飾語用;沒有一處是在指示現在發版' }
  }
  return { verdict: 'consent', reason: '明確同意' }
}

/**
 * AI 那一側用(release-self-audit Mechanism 12):AI 請 user 說這段字(「說「X」」的 X),或把它當提問選項 label,
 * 算不算在向 user 要發版同意。判定照樣交給 classifyConsentPrompt,不另寫詞表:
 *   consent → 算。
 *   mention 且有一處同意詞前面不是 上次 / 已 / 沒 …(只是後面還接著字:「發版到 npm」「發版 beta.140」「立刻發版並更新 Storybook」)
 *     → 算。AI 仍是在請 user 授權發版;user 照打雖然不會落地(hook 會請他再說「發版」),但這正是 Mechanism 12 要先看紀錄的時刻。
 *     第 7 步加進來以前這些都判 consent、都算在要(base f87872c8),這裡維持原樣。
 *   mention 且每一處都緊接 上次 / 已 / 沒 …(「還原已發布的 Button tertiary xs」)→ 不算:講的是別次或已發生的發版。
 *     base 判 consent、算在要,是誤判(user 2026-10-27 回覆裡引的選項文字就是這句)。
 *   question / deferred / withdraw / none → 不算。「先不發版」這類 RC-LANG-FP 新判 withdraw 的,base 判 consent、算在要,現在不算。
 * 兩面在 scripts/tests/tools/test-release-self-audit.mjs「AI 端:同意詞後面還接著字」那一段鎖住(RC-LANG-FP 規格核對必修 1)。
 */
export function isReleaseRequestPhrase(text, policy = loadConsentPolicy()) {
  // 停頓用詞只用來少收同意;這裡問的是「AI 是不是在要同意」,套上去反而少擋(BL-1577:只收緊),所以照沒有那份清單的判定
  const { verdict } = classifyConsentPrompt(text, { ...policy, holdCues: [], releaseHoldCues: [] })
  if (verdict === 'consent') return true
  return verdict === 'mention' && consentPhraseUses(String(text), policy).unprefixed
}

// 直接執行時當成小 CLI:從 stdin 讀整段原話,印出判定。
// hook(bash)靠它消費同一份判準 —— 不讓 bash 再自己寫一套 regex(那正是三方漂移的來源)。
//   (無參數)   → `<verdict>\t<reason>`(record_release_consent.sh;只判 user 自己打的字,整則不是 → `not-user\t<全文判定>`)
//   --question   → `question` 或 `statement`(check_propose_without_benchmark.sh 的問句提醒「一題只答一次」);
//                  只判 user 自己打的字(userVoiceOfPrompt):整則只剩框 → statement(BL-497 (2))
//   --user-voice → user 自己打的字原文(同一支 hook 的額度 / M26 提示只看這一段;整則只剩框 → 空)
if (isDirectRun(import.meta.url)) {
  const chunks = []
  process.stdin.on('data', (c) => chunks.push(c))
  process.stdin.on('end', () => {
    const text = Buffer.concat(chunks).toString('utf8')
    if (process.argv.includes('--question')) {
      process.stdout.write(`${isQuestionText(userVoiceOfPrompt(text)) ? 'question' : 'statement'}\n`)
      return
    }
    if (process.argv.includes('--user-voice')) {
      process.stdout.write(userVoiceOfPrompt(text))
      return
    }
    // BL-014:先取 user 自己打的字。整則都是代理 / 背景通知 → `not-user\t<全文的判定>`(hook 不落地、不撤回;
    // 全文判成同意或撤回時說一聲「這則不是你打的,未記錄」,其餘安靜)。
    const voice = userVoiceOfPrompt(text)
    if (!voice && text.trim()) {
      process.stdout.write(`not-user\t${classifyConsentPrompt(text).verdict}\n`)
      return
    }
    const { verdict, reason } = classifyConsentPrompt(voice)
    process.stdout.write(`${verdict}\t${reason}\n`)
  })
}
