// user-prompt-quotes.mjs —— 登記進待辦正本的 user 原話,拿本機對話紀錄逐字對(BL-314 (1)「原話進正本」;governance/backlog/README.md 第 11 條)。
//
// 為什麼:user 說的話要逐字進 `source`,之前只靠登記的人(README 第 11 條「靠人」那一句)。AI 會把原話整理成摘要再登記
//(BL-314 source[0]「接著AI把他整理進去了待辦」),2026-12-15 又在 BL-540 把原話改寫成相反的意思(BL-540 source[2])。
// user 2026-12-15:「此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話」—— 原話先要逐字進正本,任務的目標才涵括得到。
//
// 判什麼(M37 三問):要保證的性質 = 「這段字是 user 自己打的、一字不差」。拿來判的值 = 本機對話紀錄裡 **user 本人送出的訊息**
// 有沒有逐字含這段字。兩者分開的情形與處理:
//   - 對話紀錄不在本機(雲端 session、別台電腦、下游 session 轉述)→ 量不到(unmeasured),不當成對過、也不當成錯;
//     呼叫端(merge-point --apply)要協調者寫理由才放行,照印出來(M37 第八種形狀:沒看到 ≠ 沒發生)。
//   - 對話紀錄裡有這段字、但出現在 AI 的回覆、工具輸出、子代理派工單、hook 回饋或背景通知 → 不算(那些不是 user 打的字);
//     出現在別的 session / 代理轉進來的訊息 → 「轉述」(relayed):跟轉述一字不差,但不證明 user 這樣說過,登記時 ref 要寫明是轉述。
//     user 訊息只認:type user、不是 isMeta、不是 isSidechain(子代理紀錄裡的「user」是協調者的派工單)、內容是文字(不是 tool_result)、
//     有 origin 時 origin.kind = human;再經 release-consent-language.mjs 的 userVoiceOfPrompt 剝掉通知 / 跨 session 訊息框
//    (框的清單住 infra/governance/release-workflow.json nonUserFrames / nonUserPreambles,與發版同意同一份)。
//   - 逐字 = 拿掉空白之後子字串相同(⏎ 是正本寫換行的記號,也當空白)。標點、全半形、語氣詞都要一樣;刪節號不當萬用字元
//    (原話不准刪節,刪節過的就不是逐字)。
//
// 找對話紀錄:呼叫端給的檔(--transcript=),加上 ref 裡寫的 session 編號(8 碼十六進位起頭)在本機對話紀錄資料夾找得到的那一份
//(Claude Code:~/.claude/projects/<專案>/<session>.jsonl,只看最上層、不看 subagents/)。其他 provider 的紀錄格式不同,
// 要接就在 humanPromptsOfTranscript 加它的讀法、在 transcriptRoots 加它的資料夾;沒接之前它的原話一律是「量不到」。
// 只讀本機、不上傳、不在 CI 跑(CI 沒有對話紀錄)。

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { loadConsentPolicy, userVoiceOfPrompt } from './release-consent-language.mjs'

/** 比對用:⏎ 與所有空白拿掉。 */
export const quoteKey = (text) => String(text ?? '').replace(/⏎/g, '').replace(/\s+/gu, '')

/** ref 裡的 session 編號(8 碼十六進位起頭,後面可接完整 UUID)。commit 短碼也長這樣 —— 只有本機真的找得到那份紀錄才算數。 */
export function sessionIdsOfRef(ref) {
  return [...new Set([...String(ref ?? '').matchAll(/(?<![0-9a-f])([0-9a-f]{8})(?:-[0-9a-f]{4}){0,3}(?:-[0-9a-f]{12})?(?![0-9a-f])/giu)].map((m) => m[1].toLowerCase()))]
}

/** 本機對話紀錄的資料夾(Claude Code)。GOVERNANCE_TRANSCRIPT_ROOTS(冒號分隔)可換成別的資料夾(selftest 用)。 */
export function transcriptRoots(env = process.env) {
  if (env.GOVERNANCE_TRANSCRIPT_ROOTS) return env.GOVERNANCE_TRANSCRIPT_ROOTS.split(':').filter(Boolean)
  return [join(homedir(), '.claude', 'projects')]
}

/** ref 寫的 session 在本機找得到的紀錄檔(每個專案資料夾最上層的 <session>.jsonl;子代理紀錄不收)。 */
export function findSessionTranscripts(sessionIds, roots = transcriptRoots()) {
  const found = []
  if (!sessionIds.length) return found
  for (const root of roots) {
    let projects = []
    try { projects = readdirSync(root) } catch { continue }
    for (const project of projects) {
      const dir = join(root, project)
      let names = []
      try { if (!statSync(dir).isDirectory()) continue; names = readdirSync(dir) } catch { continue }
      for (const name of names) {
        if (!name.endsWith('.jsonl')) continue
        if (sessionIds.some((id) => name.toLowerCase().startsWith(id))) found.push(join(dir, name))
      }
    }
  }
  return found
}

/**
 * 一份對話紀錄裡送進這個 session 的訊息(Claude Code 格式;每一行一筆 JSON),分兩種:
 *   kind 'user'    = user 本人送出的(剝掉通知 / 跨 session 訊息框之後的字);
 *   kind 'relayed' = 別的 session / 代理轉進來的(origin.kind = peer 的訊息,或 user 訊息裡被剝掉的框)—— 裡面的「原話」是轉述,
 *                    逐字對得到也只證明「跟轉述一字不差」,不證明 user 這樣說過(BL-541:repo 擁有者在產品 session 說的話經跨 session 訊息轉來)。
 * 回傳 [{ at, kind, text }]。
 */
export function humanPromptsOfTranscript(text, policy = loadConsentPolicy()) {
  const prompts = []
  for (const line of String(text).split('\n')) {
    if (!line.startsWith('{')) continue
    let entry
    try { entry = JSON.parse(line) } catch { continue }
    if (entry.type !== 'user' || entry.isSidechain) continue
    const content = entry.message?.content
    const raw = typeof content === 'string' ? content
      : Array.isArray(content) && content.every((block) => block?.type === 'text') ? content.map((block) => block.text).join('\n') : null
    if (raw === null) continue
    const at = entry.timestamp ?? ''
    if (entry.origin?.kind === 'peer') { prompts.push({ at, kind: 'relayed', text: raw }); continue }
    if (entry.isMeta || (entry.origin && entry.origin.kind !== 'human')) continue
    const voice = userVoiceOfPrompt(raw, policy)
    if (voice) prompts.push({ at, kind: 'user', text: voice })
    if (voice !== raw.trim()) prompts.push({ at, kind: 'relayed', text: raw })
  }
  return prompts
}

/**
 * 一批要登記的原話,逐則對對話紀錄。
 * quotes:[{ label, quote, ref }];transcripts:呼叫端給的紀錄檔;roots:找 ref 裡 session 的資料夾。
 * 回傳 { verified: [{ label, file, at }], relayed: [{ label, file, at }], missing: [{ label, files }], unmeasured: [{ label, why }], read: [檔], unreadable: [{ file, error }] }:
 *   verified   = 某一則 user 本人送出的訊息逐字含這段字;
 *   relayed    = user 本人的訊息裡沒有,轉進來的訊息(跨 session / 代理)逐字含這段字 → 跟轉述一字不差,登記時 ref 要寫明是轉述;
 *   missing    = ref 指名的 session 紀錄讀得到、裡面沒有任何一則訊息逐字含這段字 → 不是逐字(或不是 user 說的);
 *   unmeasured = 給的紀錄裡都沒有,ref 也沒有指到本機找得到的紀錄 → 量不到(不是通過)。
 */
export function verifyQuotesAgainstTranscripts(quotes, { transcripts = [], roots = transcriptRoots(), policy = loadConsentPolicy() } = {}) {
  const cache = new Map()
  const unreadable = []
  const promptsOf = (file) => {
    if (!cache.has(file)) {
      try { cache.set(file, humanPromptsOfTranscript(readFileSync(file, 'utf8'), policy).map((p) => ({ ...p, key: quoteKey(p.text) }))) } catch (error) {
        cache.set(file, null)
        unreadable.push({ file, error: error.message })
      }
    }
    return cache.get(file)
  }
  const result = { verified: [], relayed: [], missing: [], unmeasured: [], read: [], unreadable }
  for (const { label, quote, ref } of quotes) {
    const key = quoteKey(quote)
    const named = findSessionTranscripts(sessionIdsOfRef(ref), roots)
    const files = [...new Set([...named, ...transcripts])].filter((file) => existsSync(file))
    const hitOf = (kind) => {
      for (const file of files) {
        const prompt = key && promptsOf(file)?.find((p) => p.kind === kind && p.key.includes(key))
        if (prompt) return { file, at: prompt.at }
      }
      return null
    }
    const own = hitOf('user')
    const relay = own ? null : hitOf('relayed')
    const readable = files.filter((file) => promptsOf(file))
    for (const file of readable) if (!result.read.includes(file)) result.read.push(file)
    if (own) result.verified.push({ label, ...own })
    else if (relay) result.relayed.push({ label, ...relay })
    else if (named.some((file) => promptsOf(file))) result.missing.push({ label, files: named.filter((file) => promptsOf(file)) })
    else result.unmeasured.push({ label, why: readable.length ? `給的對話紀錄(${readable.length} 份)裡沒有,ref 也沒寫本機找得到的 session 編號` : 'ref 沒寫本機找得到的 session 編號,也沒給 --transcript' })
  }
  return result
}
