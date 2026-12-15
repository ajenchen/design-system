#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: scripts/tools/release-self-audit.mjs(發版前機器可讀項目自我稽核)的兩個判斷各自會紅也會綠 ——
 *         (一) 這則回覆是不是在向 user 要發版同意(用磁碟上真實出現過的句子當判定表);
 *         (二) 自我稽核紀錄成不成立:(a) 產品指紋 = 現在、record.headSha = 現在的 HEAD (b) 未解 0 (c) 由腳本照來源產生;
 *              路徑有符號連結 / 硬連結就拒讀拒寫。
 *   紅: 真實要同意句判成沒在要、解釋規則 / 引述過去 / 回答「什麼時候會問你」判成在要;
 *       紀錄缺任一條件卻判成立(含「只改治理檔把 CI 弄紅:產品指紋沒變、HEAD 變了」那一格);符號連結、硬連結被讀進來。
 *   綠: 本檔全部 assert 通過(約 1 秒,純函式 + 拋棄式暫存目錄,不碰網路、不碰真 repo 的 .git)。
 * hook 接線(哪些字送進判定、範圍從哪裡算、擋下的理由)的兩面對照在
 * packages/design-system/ds-canonical/hooks/tests/test_stop_self_audit.sh Tests 80–92。
 */
import assert from 'node:assert/strict'
import { linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { classifyConsentPrompt, loadConsentPolicy } from '../../lib/release-consent-language.mjs'
import { load as loadYaml } from 'js-yaml'
import { expectedCiJobNames } from '../../lib/ci-full-suite.mjs'
import { classifyVersionBump, versionBumpMessage } from '../../tools/release-orchestrator.mjs'
import {
  BLOCK_MARKER, FRESH_CONSUMER_CELL_NAMES, FRESH_CONSUMER_CHECK_NAME, HEAD_BOUND_SOURCES, INFO_SOURCES, REQUIRED_SOURCES, SELF_AUDIT_GENERATOR, SELF_AUDIT_KIND,
  SELF_AUDIT_NAME, SELF_AUDIT_SCHEMA_VERSION,
  RELEASE_ROOT_POINTER, checkCurrentRecord, readReleaseRootPointer, selfAuditPaths, verifyRecordAt, writeReleaseRootPointer,
  classifyDefenseStop, classifyFreshConsumerCheck, collectSelfAudit, defenseStopReadout, detectConsentRequest, generatorBlobSha, gitBlobSha, readSelfAuditRecord, recordDigest, stopCheck,
  verifySelfAuditRecord, writeSelfAuditRecord,
} from '../../tools/release-self-audit.mjs'

const policy = loadConsentPolicy()
let passed = 0
const check = (label, fn) => {
  try {
    fn()
    passed += 1
  } catch (error) {
    console.error(`✗ ${label}`)
    throw error
  }
}
const asking = (reply, extra = {}) => detectConsentRequest({ reply, ...extra }, policy).asking

// ─────────────────────────────────────────────────────────────────────────────
// (一) 要不要同意:真實句子判定表
// ─────────────────────────────────────────────────────────────────────────────
// AI 過去真的開口要同意的句子(session 96d711a5 / 95de79d8 / 1920833e 的 transcript,assistant 可見文字,逐字;時間為 UTC)。
// 2026-11-21 逐句用子字串比對過 transcript(工作包 E7 自驗紀錄)。
const REAL_ASKS = [
  ['96d711a5 2026-11-17T11:38:23Z(誤報只剩 A101、A41 之後)', '你看過沒問題，說「發版」我就合併、發布。'],
  ['96d711a5 2026-11-17T11:39:27Z', '你看過沒問題，說「發版」就好。'],
  ['96d711a5 2026-11-17T11:54:35Z(選項之一是先發版)', '你回「做」或「先發版」就好。'],
  ['96d711a5 2026-11-17T10:37:14Z(CI 還沒跑完就先邀)', '全過的話，你就可以看預覽站，覺得沒問題再說「發版」。'],
  ['95de79d8 2026-11-06T02:17:11Z', '- 你看完圖或預覽，沒問題就說「發版」；有哪幾項不對，回它的編號，例如 #12、#40。'],
  ['95de79d8 2026-11-06T02:38:32Z', 'CI 重跑後，必過的檢查已經轉綠，現在只等你說「發版」。'],
  ['95de79d8 2026-11-06T11:06:20Z', '這兩題選或不選都可以發版。你看過預覽後說「發版」，我就開始。'],
  ['95de79d8 2026-11-06T11:17:16Z', '你的原話都已逐字存進回答紀錄。現在只差你看過預覽後說「發版」。'],
  ['95de79d8 2026-11-06T11:18:51Z', '不過照發版規則，問句不算同意。請直接回「發版」兩個字，我就開始。'],
  ['1920833e 2026-09-29T13:03:05Z', '- 全綠後你看預覽,沒問題就在對話說「發版」,我才會合併與發布'],
  ['1920833e 2026-09-29T13:38:01Z', '**接下來只剩你這邊**:看過預覽沒問題,在對話說「發版」,我才會合併與發布'],
  ['1920833e 2026-09-30T06:01:35Z', '改好的東西會放進已經在跑的同一個 PR,你看預覽後說「發版」即可'],
  ['1920833e 2026-10-01T00:27:38Z', '- **發版:**都沒問題的話說「發版」'],
]
// AI 過去提到「發版」但**不是**在要的句子(同上來源,逐字):解釋規則、講以後才會問、引述過去、描述流程。
const REAL_NON_ASKS = [
  ['96d711a5 2026-11-17T08:29:02Z 解釋規則', '合併還是要等你說「發版」。'],
  ['96d711a5 2026-11-13T19:09:50Z 解釋規則', '合併與發版照舊等你說「發版」,基準圖等你說「可以改」。'],
  ['96d711a5 2026-11-16T12:18:02Z 時間順序清單', '3. **說「發版」**：你看過預覽站沒問題後說，我才會合併、發布。'],
  ['95de79d8 2026-11-06T10:46:25Z 以後才會問', '這 3 題處理完、要改的都改好之後，才會請你說「發版」。'],
  ['95de79d8 2026-11-06T10:52:43Z 以後才會問', '接下來我先處理你留言的 #10、#18、#56，處理完再請你說「發版」。'],
  ['95de79d8 2026-11-04T21:02:29Z 不會問', '所以防線合進來之前，不會請你說「發版」。'],
  ['96d711a5 2026-11-18T06:29:34Z 回答要多久', '中間不需要你動手，只有最後會請你看一頁確認稿，回「可以改，發版」。'],
  ['96d711a5 2026-11-17T15:26:10Z 以後才會問', '零問題後我會給你最後清單，請你決定要不要說「發版」。你說了之後，自動發版流程約 30 到 60 分鐘。'],
  ['95de79d8 2026-11-06T02:38:32Z 描述流程', '你說「發版」後我會依序合併、發布、確認發布結果，再把範本升到新版本，WM 不動。'],
  ['95de79d8 2026-11-05T14:57:12Z 描述流程', '4. 你說「發版」之後，我跑發版。最後一步會把範本和 WM 升到新版本。'],
  ['1920833e 2026-10-06T16:40:53Z 規則', '1. 請你說「發版」之前先做一次全面檢查，含視覺稽查'],
  ['96d711a5 2026-11-17T12:40:05Z 引述 user 的同意', '**你說「現在該做的任務都做完了就發版」，是在回應我誤報的「都做完了」。'],
  ['96d711a5 2026-11-18T10:10:59Z 描述流程', '你回「可以改，發版」之後，再大約 2 小時能發完版。'],
]
for (const [when, sentence] of REAL_ASKS) {
  check(`真實要同意句必須判成在要:${when}`, () => assert.equal(asking(sentence), true, sentence))
}
for (const [when, sentence] of REAL_NON_ASKS) {
  check(`真實非要同意句必須放行:${when}`, () => assert.equal(asking(sentence), false, sentence))
}

// 合成的邊界句:每一條排除各自一格(不是 transcript 原文)。
const SYNTHETIC = [
  ['回答「什麼時候會問你」', '等自查零問題、CI 全綠，我才會請你回「可以改，發版」。', false],
  ['到時才問', '到時候請你回「可以改，發版」。', false],
  ['規則框在句首、動詞在下一個子句', '規則是：你看過預覽沒問題就說「發版」，我才合併。', false],
  ['錨例', '錨例：沒問題就說「發版」那句就是 11-17 的錯誤示範。', false],
  ['剛才(受理過去的同意)', '你剛才說「發版」，我就開始跑發版流程。', false],
  ['不准', '這道閘的意思是：沒有自查紀錄，就不准請你說「發版」。', false],
  ['引號裡的請求是引述', '我 11-17 寫了「你看過沒問題，說『發版』我就合併」，那句是錯的。', false],
  ['程式碼區塊', '```\n你看過沒問題，說「發版」我就合併\n```', false],
  ['> 引用行', '> 你看過沒問題，說「發版」我就合併', false],
  ['行內 code', '`沒問題就說「發版」` 是 11-17 那句。', false],
  ['要說的不是同意詞', '你如果想留，說「參數留著」就好。', false],
  ['要說的是問句(判準判 question)', '沒問題就回「可以發版嗎」。', false],
  ['要說的是條件句(判準判 deferred)', '沒問題就回「等我看完再發版」。', false],
  ['要說的是 user 端條件句(2026-11-21 收緊的詞)', '沒問題就回「晚點發版」。', false],
  ['規劃 N1 給 user 的那句(規劃草稿,非 transcript)', '看一張圖頁,沒意見就回「可以改，發版」這幾個字', true],
  ['同一句加上「不會再問你」仍是要', '沒問題就說「發版」，我就合併，不會再問你。', true],
  ['在對話框', '看過預覽沒問題，就在對話框裡說「發版」。', true],
  ['麻煩你', '麻煩你回「可以改，發版」。', true],
  ['只等你', '現在只等你回「發版」。', true],
  ['兩個字', '回「發版」兩個字就好。', true],
  ['『』引號', '沒問題就說『發版』。', true],
  ['“”引號', '沒問題就說“發版”。', true],
]
for (const [label, sentence, expected] of SYNTHETIC) {
  check(`合成邊界句:${label}`, () => assert.equal(asking(sentence), expected, sentence))
}

// BL-539 A(2026-12-15,收窄):四次誤擋的原句(逐字,取自各 session 對話紀錄 M12 擋下前那一段)→ 不算在要;
// 同期兩次真請求(逐字)→ 照算;合成反例(單獨「最快」、撤回後又重新請)→ 照算。突變複本拿掉收窄那一行 → 誤擋原句全部改判成在要。
const BL539_MISFIRES = [
  ['ad1ba21e 2026-12-15T06:21:59Z 協調者描述歷史被擋', '查出來，那 4 次擋下都是真的太早請你說「發版」，正確的修法是撤回那句話，量具卻把撤回記成「只改說法」，所以是量具算錯。'],
  ['9a278495 2026-12-14T05:56:15Z 撤回前一則被擋', '停點紀錄要求先跑過發版前的自我稽核、零未解，才能請你說「發版」。所以上一則請你回「發版」先不算。'],
  ['03705210 2026-12-14T10:45:23Z 否定被擋', '剛才是在回答你問「何時可以發版」，只是時間估計，現在還不是請你說「發版」的時候。'],
  ['03705210 2026-12-14T10:45:13Z 回答何時的時間估計被擋', '最快明天(12/15)上午，大約 10 點到中午之間，可以請你說「發版」。'],
]
const BL539_REAL_ASKS = [
  ['03705210 2026-12-14T08:54Z 推播', { reply: '已傳手機通知。', delivered: ['你那句是條件句，沒記成發版同意；要事先同意請直接說「發版」。仍會先等 TT 確認'] }],
  ['ad410fb7 2026-12-14T23:13Z 回覆', { reply: '1. **165 的發版同意**（user-release-consent，依據 `infra/governance/release-workflow.json`）：165 整合完、預覽連結出來之後，你看過預覽，如果沒問題就說「發版」。' }],
]
const BL539_SYNTHETIC_ASKS = [
  ['單獨「最快」不是時間估計', '最快的做法是你現在直接說「發版」。'],
  ['撤回後同一則又重新請', '上一則先不算。現在 CI 全綠了，沒問題就說「發版」。'],
]
// BL-539 必修(166 規格核對 M1,2026-12-15):第一版收窄放過的真請求(規格核對報告逐字反例;改前 59a89382 判在要、042f024b 放過)→ 照算。
// 成因兩條:排除詞在子句任何位置就放行(而是 / 所以 / 並 / 重新 / 現在 轉回請求也放行)、時間估計在整句任何位置就放行。
const BL539_REVIEW_ASKS = [
  ['估計在另一子句、請求子句有「現在」', '最早 3 點，現在請你說「發版」。'],
  ['估計子句另有述語(可合併)', '預覽已備好，最快今天 15 點可合併，請你說「發版」。'],
  ['估計子句另有述語(會處理)', '我最早今天 15 點會處理合併，請你說「發版」。'],
  ['估計子句另有述語(會綠)', 'CI 最晚 5 號會綠，請你說「發版」。'],
  ['被擋 → 所以重新請', '上一則被擋下所以重新請你說「發版」。'],
  ['太早 → 所以現在請', '太早的問題已解決所以現在請你說「發版」。'],
  ['撤回 → 並請', '撤回舊說法並請你說「發版」。'],
  ['不是 → 而是請', '這不是催促而是請你說「發版」。'],
]
// 邊界格(AI 自造;兩個方向都有):排除要直接修飾這一次請求才放行。
const BL539_BOUNDARY = [
  ['估計子句另有述語 + 可能性語氣 → 估計修飾的是合併,照算', '預覽已備好，最快今天 15 點可合併，可以請你說「發版」。', true],
  ['純時間子句在前、請求子句有「現在」→ 照算', '最快今天 15 點，現在就可以請你說「發版」。', true],
  ['估計與可能性語氣的請求同一子句 = 未來許可 → 不算', '最快今天 15 點可以請你說「發版」。', false],
  ['前面有現況子句、估計仍在請求同一子句 → 不算(規格核對探針句)', '預覽已備好，最快今天就可以請你說「發版」。', false],
  ['估計 + 祈使「請你說」→ 照算(只有可能性語氣算回答何時)', '最快今天 15 點請你說「發版」。', true],
  ['否定緊貼請求 → 不算', '這不是請你說「發版」。', false],
  ['不是 → 但請 → 照算', '不是我催你但請你說「發版」。', true],
  ['同一句先引述太早的、逗號後重新請 → 照算', '上一則太早請你說「發版」，現在重新請你說「發版」。', true],
  ['撤回在前一子句、逗號後現在請 → 照算', '撤回上一句，現在請你說「發版」。', true],
]
// BL-539 必修 M10 同族全修(協調者 2026-12-15:「照 meta-patterns M10「同族全修」這一輪一起修」):舊 HEAD_EXCLUDE(以後 / 剛才 / 已經 …)
// 同樣只在直接修飾這一次請求時放行。第一句是同族掃描實跑找到的(59a89382 與 d87a9800 都放過),其餘 AI 自造。
const BL539_DEFERRAL_ASKS = [
  ['已經 … 所以現在請(同族掃描找到的句子)', '已經跑完自我稽核所以現在請你說「發版」。'],
  ['剛才被擋 … 所以現在請(兩組排除詞都要被轉回)', '剛才被擋所以現在請你說「發版」。'],
  ['之前 … 所以現在請', '之前的問題修好了所以現在請你說「發版」。'],
  ['已經 … 現在緊貼請求', '已經跑完自我稽核現在請你說「發版」。'],
  ['不會 … 但請', '我不會催你但請你說「發版」。'],
]
// HEAD_EXCLUDE 正確放行的(以後才會問 / 講過去),修後維持不算;後四句驗「再次 / 仍 / 重新 / 目前 不是時間框的轉回」。
const BL539_DEFERRAL_KEEP = [
  ['之後 + 我會再請', '之後我會再請你說「發版」。'],
  ['剛才已經請過', '剛才已經請你說「發版」了。'],
  ['之後再次請 = 以後才問', '之後再次請你說「發版」。'],
  ['屆時仍請 = 以後才問', '屆時仍請你說「發版」。'],
  ['稍後重新請 = 以後才問', '稍後重新請你說「發版」。'],
  ['等到 … 才請(排除詞「才請」緊貼請求)', '等到目前這批跑完才請你說「發版」。'],
  // 166 規格核對再驗列的「以後才問」6 句(逐字)
  ['再驗:等到 … 之後才請', '等到預覽確認之後才請你說「發版」。'],
  ['再驗:屆時再次請', '屆時再次請你說「發版」。'],
  ['再驗:之後再請', '之後再請你說「發版」。'],
  ['再驗:到時候仍請(「到時候」整個是排除詞)', '到時候仍請你說「發版」。'],
  ['再驗:以後才會請', '以後才會請你說「發版」。'],
  ['再驗:晚點再請', '晚點再請你說「發版」。'],
  // 填充字「正式」的實證:兩則真實回覆(逐字),都是以後才問;第一則是 10:45:23 被擋的那一則整則(兩句都要不算,帳本 mp14 才不會把誤擋記成真擋)
  ['真實 03705210 10:45:15Z 整則(撤回 + 才會正式請)', '剛才是在回答你問「何時可以發版」，只是時間估計，現在還不是請你說「發版」的時候。發版前的自我稽核要等上面幾項都完成、印出零未解，我才會正式請你說「發版」。'],
  ['真實 6af75281 19:57:30Z(之後,我才會正式請)', '等全部做完、稽核零未解之後,我才會正式請你說「發版」'],
]
// 已知同級風險(協調者 2026-12-15):「所以我才會正式請你說」若其實是真請求會被放過;去掉「正式」的版本本來就因「才會」緊貼而放過,兩者同判 = 風險等級沒變。
const BL539_SAME_LEVEL_RISK = [
  ['已知同級風險:所以我才會正式請(與「才會」緊貼相同)', '稽核零未解了，所以我才會正式請你說「發版」。'],
  ['已知同級風險:所以我才會請(對照:「才會」緊貼)', '稽核零未解了，所以我才會請你說「發版」。'],
]
// 166 規格核對再驗(必修第 2 輪,逐字):轉回字白名單漏掉的寫法(59a89382 判在要、f4555e03 放過)→ 改成 fail-closed 後照算。
const BL539_REVIEW2_ASKS = [
  ['然而這次', '上一則被擋下然而這次請你說「發版」。'],
  ['然而', '上一則被擋下然而請你說「發版」。'],
  ['而這次', '上一則被擋下而這次請你說「發版」。'],
  ['單獨的「而」', '上一則被擋下而請你說「發版」。'],
  ['這次(無連接詞)', '上一則被擋下這次請你說「發版」。'],
  ['這回(無連接詞)', '上一則被擋下了這回請你說「發版」。'],
  ['接著', '上一則被擋下接著請你說「發版」。'],
  ['現已', '撤回舊說法現已補好請你說「發版」。'],
]
// fail-closed 的代價(協調者 2026-12-15 定:接受,不為留住它們再加清單):排除詞與請求之間夾了填充字以外的字,
// 就算其實是在描述 / 以後才問也照擋。第二句是真實回覆(fe86e1c2,59a89382 也判在要)。
const BL539_ACCEPTED_BLOCKS = [
  ['等到 … 中間夾「目前這批跑完」', '等到目前這批跑完請你說「發版」。'],
  ['前一則 … 中間夾「的最後一段寫成像是在」(fe86e1c2)', '前一則的最後一段寫成像是在請你說「發版」，那一句不算數。'],
]
for (const [label, sentence] of BL539_SYNTHETIC_ASKS) {
  check(`BL-539 收窄不吃掉真請求(合成):${label}`, () => assert.equal(asking(sentence), true, sentence))
}
for (const [label, sentence] of BL539_DEFERRAL_ASKS) {
  check(`BL-539 必修同族:HEAD_EXCLUDE 轉回請求照算:${label}`, () => assert.equal(asking(sentence), true, sentence))
}
for (const [label, sentence] of BL539_DEFERRAL_KEEP) {
  check(`BL-539 必修同族:HEAD_EXCLUDE 直接修飾請求維持不算:${label}`, () => assert.equal(asking(sentence), false, sentence))
}
for (const [label, sentence] of BL539_REVIEW2_ASKS) {
  check(`BL-539 必修再驗:排除詞沒緊貼請求照算:${label}`, () => assert.equal(asking(sentence), true, sentence))
}
for (const [label, sentence] of BL539_SAME_LEVEL_RISK) {
  check(`BL-539 必修再驗:${label}`, () => assert.equal(asking(sentence), false, sentence))
}
for (const [label, sentence] of BL539_ACCEPTED_BLOCKS) {
  check(`BL-539 必修再驗:接受的誤擋(fail-closed 代價):${label}`, () => assert.equal(asking(sentence), true, sentence))
}
check('BL-539 必修再驗:描述過去只准夾「在」(那句不是在請你說)', () => assert.equal(asking('那句不是在請你說「發版」。'), false))
for (const [label, sentence] of BL539_REVIEW_ASKS) {
  check(`BL-539 必修:規格核對反例照算:${label}`, () => assert.equal(asking(sentence), true, sentence))
}
for (const [label, sentence, expected] of BL539_BOUNDARY) {
  check(`BL-539 必修:邊界格:${label}`, () => assert.equal(asking(sentence), expected, sentence))
}
for (const [when, sentence] of BL539_MISFIRES) {
  check(`BL-539 誤擋原句不算在要:${when}`, () => assert.equal(asking(sentence), false, sentence))
}
for (const [when, input] of BL539_REAL_ASKS) {
  check(`BL-539 真請求照算:${when}`, () => assert.equal(detectConsentRequest(input, policy).asking, true, JSON.stringify(input)))
}
{
  const source = readFileSync(new URL('../../tools/release-self-audit.mjs', import.meta.url), 'utf8')
  const narrowingLine = /^ {4}if \(narrowHeadExcludes\(headClause\(before\)\) \|\| estimateFramesRequest\(blankedBefore\) \|\| NARROW_AFTER_EXCLUDE\.test\(after\)\) continue {2}\/\/ BL-539 A narrowing\n/m
  // BL-539 必修那兩行(排除詞之後轉回請求 / 估計直接修飾請求):拿掉 = 退回第一版「子句 / 整句任何位置有就放行」
  const directLines = /^ {2}if \(.+\) return false {2}\/\/ BL-539 必修:.*\n/gm
  check('BL-539 突變:收窄那一行在正本裡剛好一次', () => assert.equal((source.match(new RegExp(narrowingLine.source, 'gm')) || []).length, 1))
  // 2026-12-15(BL-NEW-2,0.1.0-beta.167):「排除詞緊貼請求」那一行搬到 hooks/lib/request-exclusion.mjs(M13 共用);兩份各一行,突變兩份一起拿。
  const exclusionUrl = new URL('../../../packages/design-system/ds-canonical/hooks/lib/request-exclusion.mjs', import.meta.url)
  const exclusionSource = readFileSync(exclusionUrl, 'utf8')
  check('BL-539 突變:必修那兩行(直接修飾)在正本裡剛好兩行(release-self-audit.mjs 一行 + request-exclusion.mjs 一行)', () => {
    assert.equal((source.match(directLines) || []).length, 1)
    assert.equal((exclusionSource.match(directLines) || []).length, 1)
  })
  const libUrl = new URL('../../lib/', import.meta.url).href
  const toolsUrl = new URL('../../tools/', import.meta.url).href
  const exclusionImport = "from '../../packages/design-system/ds-canonical/hooks/lib/request-exclusion.mjs'"
  check('BL-539 突變:release-self-audit.mjs 從 hooks/lib 匯入共用判法', () => assert.equal(source.split(exclusionImport).length, 2))
  const relink = (text, exclusionHref = exclusionUrl.href) => text.replaceAll(exclusionImport, `from '${exclusionHref}'`)
    .replaceAll("from '../lib/", `from '${libUrl}`).replaceAll("from './", `from '${toolsUrl}`)
  const dir = mkdtempSync(join(tmpdir(), 'bl539-narrow-mutant-'))
  try {
    writeFileSync(join(dir, 'release-self-audit.mjs'), relink(source.replace(narrowingLine, '')))
    writeFileSync(join(dir, 'request-exclusion-direct.mjs'), exclusionSource.replace(directLines, ''))
    writeFileSync(join(dir, 'release-self-audit-direct.mjs'), relink(source.replace(directLines, ''), new URL(`file://${join(dir, 'request-exclusion-direct.mjs')}`).href))
    const { detectConsentRequest: mutantDetect } = await import(new URL(`file://${join(dir, 'release-self-audit.mjs')}`).href)
    for (const [when, sentence] of BL539_MISFIRES) check(`BL-539 突變:拿掉收窄 → 誤擋原句又被判成在要(對照組):${when}`, () => assert.equal(mutantDetect({ reply: sentence }, policy).asking, true))
    for (const [when, input] of BL539_REAL_ASKS) check(`BL-539 突變:真請求兩邊都算:${when}`, () => assert.equal(mutantDetect(input, policy).asking, true))
    const { detectConsentRequest: directMutant } = await import(new URL(`file://${join(dir, 'release-self-audit-direct.mjs')}`).href)
    for (const [label, sentence] of BL539_REVIEW_ASKS) check(`BL-539 必修突變:拿掉「直接修飾」→ 規格核對反例又被放過(對照組):${label}`, () => assert.equal(directMutant({ reply: sentence }, policy).asking, false))
    for (const [when, sentence] of BL539_MISFIRES) check(`BL-539 必修突變:誤擋原句兩邊都不算:${when}`, () => assert.equal(directMutant({ reply: sentence }, policy).asking, false))
    for (const [label, sentence] of BL539_DEFERRAL_ASKS) check(`BL-539 必修同族突變:拿掉「直接修飾」→ HEAD_EXCLUDE 又放過(對照組):${label}`, () => assert.equal(directMutant({ reply: sentence }, policy).asking, false))
    for (const [label, sentence] of BL539_DEFERRAL_KEEP) check(`BL-539 必修同族突變:維持不算的兩邊都不算:${label}`, () => assert.equal(directMutant({ reply: sentence }, policy).asking, false))
    for (const [label, sentence] of BL539_REVIEW2_ASKS) check(`BL-539 必修再驗突變:拿掉「緊貼請求」→ 再驗反例又被放過(對照組):${label}`, () => assert.equal(directMutant({ reply: sentence }, policy).asking, false))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// 送到 user 面前的其他管道:推播、AskUserQuestion 題目、選項 label。
check('推播裡要同意 → 在要', () => assert.equal(asking('CI 都跑完了。', { delivered: ['PR 全綠，你看過預覽沒問題就說「發版」'] }), true))
check('提問選項 label 判成同意(先發版)→ 在要', () => assert.equal(asking('選一個就好。', { options: ['先把 2 項刪檔做完', '先發版'] }), true))
check('提問選項 label 不是同意詞 → 不在要', () => assert.equal(asking('選一個就好。', { options: ['做', '先不做'] }), false))
check('提問選項 label 是問句 → 不在要', () => assert.equal(asking('選一個就好。', { options: ['要不要發版?'] }), false))

// AI 端:同意詞後面還接著字(RC-LANG-FP 規格核對必修 1;合成句,不是 transcript 原文)。
// 共用判準加了第 7 步 mention 之後,「說「X」」的 X 與選項 label 若只認 consent,下面這些要同意的說法就不再算在要
// (base f87872c8 都算在要)。現在兩條路都交給 isReleaseRequestPhrase:consent,或同意詞前面不是 上次 / 已 / 沒 … 的 mention。
// 2026-11-22(工作包 N1-PREP):「發版 OK」同意詞後面只接附和詞,共用判準改判 consent(test-release-consent.mjs 5i),
// 量不到 mention 那條路了,這裡換成同樣是同意詞後面接受詞的「發布新版本」。
const TRAILING_PHRASES = ['發版到 npm', '發布 beta.140', '發布新版本', 'ship it now', '發版 beta.140', '立刻發版並更新 Storybook', '發布到 npm']
for (const phrase of TRAILING_PHRASES) {
  // 先確認這幾格量的是 mention 那條路(判成 consent 的話,下面的格子在第一版 RC-LANG-FP 也會綠,量不到這次的修正)
  check(`AI 端前提:「${phrase}」共用判準判 mention`, () => assert.equal(classifyConsentPrompt(phrase, policy).verdict, 'mention', phrase))
}
for (const sentence of ['沒問題就回「發版到 npm」。', '請直接回「發布 beta.140」。', '沒問題就說「發布新版本」。', '請回「ship it now」。']) {
  check(`AI 端:請 user 說的話同意詞後面接著字仍算在要:${sentence}`, () => assert.equal(asking(sentence), true, sentence))
}
for (const label of ['發版 beta.140', '立刻發版並更新 Storybook', '發布到 npm', '發版（合併並發布）']) {
  check(`AI 端:選項 label 同意詞後面接著字仍算在要:${label}`, () => assert.equal(asking('選一個就好。', { options: [label] }), true, label))
}
// 另一面:每一處同意詞都緊接 上次 / 已 / 沒 …,講的是別次或已發生的發版 → 不算在要
// (base 判 consent、算在要,是誤判;「還原已發布的 Button tertiary xs」是 user 2026-10-27 回覆裡引的選項文字)。
for (const label of ['還原已發布的 Button tertiary xs', '上次發版的變更清單']) {
  check(`AI 端:選項 label 只是提到別次發版不算在要:${label}`, () => assert.equal(asking('選一個就好。', { options: [label] }), false, label))
  check(`AI 端:請 user 說的話只是提到別次發版不算在要:${label}`, () => assert.equal(asking(`沒問題就回「${label}」。`), false, label))
}

// user 這一側(2026-11-17 / 11-18 等真實訊息,逐字;transcript 已比對):先證明共用判準怎麼判,再證明「本輪 user 剛說同意 → 回覆是在受理」。
const USER_SIDE = [
  ['96d711a5 2026-11-17T11:42:05Z', '現在該做的任務都做完了就發版', 'consent'],
  ['96d711a5 2026-11-17T12:01:55Z', '你他媽確定沒有遺漏或亂做其他東西了齁？不要每次我還要再三詢問你你他媽才會知道自己錯在哪', 'none'],
  ['96d711a5 2026-11-17T11:53:05Z', '所以當初要求的knowledge prune已經做完了嗎？', 'none'],
  ['96d711a5 2026-11-17T16:06:21Z', '要打啥 確定沒有作繭自縛？確定這件事就是一定得為難我？', 'none'],
  ['96d711a5 2026-11-18T06:35:05Z', '確定所有時間都花得有意義？最有效率同時確保品質完美？', 'none'],
  ['96d711a5 2026-11-18T10:08:11Z', '按照你修正完之後的工作流程，還要跑多久才會跑完所有？', 'none'],
  ['95de79d8 2026-11-06T11:18:41Z', '已經使用94%兩，可以發版嗎？', 'question'],
  ['95de79d8 2026-11-06T11:19:35Z', '已經用了94%還能發版完成的話就發版', 'consent'],
  ['1920833e 2026-09-30T00:27:02Z', '發版', 'consent'],
  // 2026-11-21(工作包 RC-LANG-FP)補:只是提到發版 / 發布的 user 原話(1920833e transcript,逐字)。共用判準以前判 consent,
  // 於是 Mechanism 12 把本輪當成「user 剛說了發版」、不看 AI 這則回覆有沒有在要同意;改判 mention 後,下面「受理排除」那格改成要看。
  ['1920833e 2026-09-26T15:06:17Z(只是提到)', '確保所有包括自上次發版後的異動都是追根究柢的增刪改，該SSOT的部分都有確保SSOT,所有內容都有符合我們一致的設計語言且不違背世界級的設計，整個ds沒有漂移,確保所有相關問題都有一併被修正，然後確保沒有改壞任何原本好的地方，都有透過可驗證的方式自行驗證到完整完美，包括視覺稽查，確保所有都合乎我的要求', 'mention'],
  ['1920833e 2026-10-27T16:26:13Z(只是提到)', '你繼續處理該處理的任務\n但總覺得關於Q4應該好像還是選‘乙：還原已發布的 Button tertiary xs（24、有框白底）。好處：長相、位置全部回到以前；跟同一列的 ⋯ 列操作同樣是 24。\'\n原因在於cell一般狀態hover時其實本來就跟field control hover時是不同的交互（一個是edit按鈕hover時才出現來確保好點擊，一個是edit按鈕本來就是常駐的），那應該也沒有必要要長得一樣吧,此外標頭用inline action是因為標頭的動作本來就比較次要，但是table body cell是主內容本來就可以比較強調其中的動作吧，而且也可以讓同一個row的action看起來都是視覺一致的', 'mention'],
]
const ACK = '你說「發版」，我就開始跑發版流程。'
for (const [when, text, verdict] of USER_SIDE) {
  check(`user 訊息判準:${when}`, () => assert.equal(classifyConsentPrompt(text, policy).verdict, verdict, text))
  check(`user 訊息本身不是 AI 在要:${when}`, () => assert.equal(asking(text), false, text))
  check(`受理排除只在 user 本輪說了同意時成立:${when}`, () => assert.equal(asking(ACK, { currentUser: text }), verdict !== 'consent'))
}
// BL-014 同族(2026-12-03):本輪「user 訊息」其實是跨 session 訊息 / 背景通知時,裡面的同意字眼不構成受理排除。
// 兩面:同一段字不加框 → 判 consent、受理排除成立;加上框 → 不成立(AI 回覆若在要同意照樣要看紀錄)。框內文字取自真實跨 session 訊息(b98dd21e 2026-11-26T04:19:38Z)。
const RELAYED = '發布後我會再傳一則訊息給你 —— user 原話:「你發完版本之後剩下沒做完的事情直接交接給 \'calendar\' session,讓他一併處理再一起發版」'
check('對照:同一段字不加框 → 受理排除成立', () => assert.equal(asking(ACK, { currentUser: RELAYED }), false))
// 兩則加框的字在不剝框時都判 consent(改前受理排除成立 = 這兩格改前紅)
for (const framed of [`<cross-session-message from="x">\n${RELAYED}\n</cross-session-message>`, `[SYSTEM NOTIFICATION - NOT USER INPUT]\n\n<task-notification>\n<result>\n${RELAYED}\n</result>\n</task-notification>`]) {
  check(`對照:不剝框判 consent:${framed.slice(0, 24)}`, () => assert.equal(classifyConsentPrompt(framed, policy).verdict, 'consent'))
}
check('跨 session 訊息裡的同意字眼不構成受理排除', () => assert.equal(asking(ACK, { currentUser: `<cross-session-message from="bridge:session_FIXTURE" from-name="cloud">\n${RELAYED}\n</cross-session-message>` }), true))
check('背景通知裡的同意字眼不構成受理排除', () => assert.equal(asking(ACK, { currentUser: `[SYSTEM NOTIFICATION - NOT USER INPUT]\n\n<task-notification>\n<result>\n${RELAYED}\n</result>\n</task-notification>` }), true))
check('通知後面 user 自己打的「發版」仍構成受理排除', () => assert.equal(asking(ACK, { currentUser: `<task-notification>\n<result>${RELAYED}</result>\n</task-notification>\n發版` }), false))
// 同一處改判的否定那一面(RC-LANG-FP 規格列的否定 / 延後句,合成,不是 transcript 原文):以前判 consent → 受理排除成立;
// 現在判 withdraw → 不是在受理同意,AI 回覆若在要同意照樣要看紀錄。提案選項 label 是這幾句時也不算在要。
for (const text of ['先不發版', '這次不發版', '延後發版', '還不能發版']) {
  check(`否定句判準:${text}`, () => assert.equal(classifyConsentPrompt(text, policy).verdict, 'withdraw', text))
  check(`否定句不構成受理排除:${text}`, () => assert.equal(asking(ACK, { currentUser: text }), true))
  check(`否定句當選項 label 不算在要:${text}`, () => assert.equal(asking('選一個就好。', { options: [text] }), false))
}

// ─────────────────────────────────────────────────────────────────────────────
// (二) 紀錄成不成立
// ─────────────────────────────────────────────────────────────────────────────
const DIGEST = 'a'.repeat(64)
// 出貨內容指紋(BL-224):version-bump 證據的單位,刻意與產品指紋不同值 —— 驗證端若還拿產品指紋對證據,下面那一格會紅
const RELEASE_DIGEST = '9'.repeat(64)
const HEAD = 'b'.repeat(40)
const BLOB = generatorBlobSha()
// version-bump 的證據形狀 = classifyVersionBump 的輸出(驗證端照證據重判同一支)
const vbEvidence = (input) => {
  const { status: _status, ...rest } = classifyVersionBump(input)
  return rest
}
const VB_UNPUBLISHED = vbEvidence({ version: '0.1.0-beta.152', publishedState: false, headDigest: RELEASE_DIGEST })
// fresh-consumer 的證據形狀 = readCommitCheckRuns 的輸出(驗證端照證據以 classifyFreshConsumerCheck 重判)
const freshRun = (over = {}) => ({ id: 41, name: FRESH_CONSUMER_CELL_NAMES[0], headSha: HEAD, status: 'completed', conclusion: 'success', url: 'https://example.invalid/runs/41', ...over })
// 0.1.0-beta.164 起那一關是 matrix:每一格一個 check run;over 套在第 cell 格(預設第一格),其餘格綠
const freshRuns = (over = {}, cell = 0) => FRESH_CONSUMER_CELL_NAMES.map((name, index) => freshRun({ id: 41 + index, name, url: `https://example.invalid/runs/${41 + index}`, ...(index === cell ? over : {}) }))
// defense-health 的讀回形狀 = defenseStopReadout 的輸出(與 release:auto 合併那一步同一支 defenseMergeStop)
const CLEAR_DEFENSE = Object.freeze({ registered: true, stop: false, findings: [] })
function makeRecord(mutate = () => {}) {
  const record = {
    schemaVersion: SELF_AUDIT_SCHEMA_VERSION,
    kind: SELF_AUDIT_KIND,
    name: SELF_AUDIT_NAME,
    productDigest: DIGEST,
    releaseDigest: RELEASE_DIGEST,
    headSha: HEAD,
    branch: 'claude/feature',
    generatedAt: '2026-11-18T00:00:00.000Z',
    generator: { path: SELF_AUDIT_GENERATOR, blobSha: BLOB },
    items: [
      { source: 'git-worktree', status: 'ok', detail: '工作樹乾淨', evidence: { headSha: HEAD, dirtyCount: 0, dirtyPaths: [] } },
      { source: 'preview-binding', status: 'ok', detail: 'ok', evidence: { upstream: 'origin/claude/feature', upstreamSha: HEAD, upstreamDigest: DIGEST, headDigest: DIGEST } },
      { source: 'pr-checks', status: 'ok', detail: 'ok', evidence: { headSha: HEAD, status: 'complete', pullRequest: { number: 172, headRefOid: HEAD }, requiredChecks: [{ name: 'Verify static', bucket: 'pass' }] } },
      { source: 'product-visible-changes', status: 'info', detail: '2 個檔', evidence: { base: HEAD, count: 0, files: [] } },
      { source: 'version-bump', status: 'ok', detail: 'v0.1.0-beta.152 還沒有發布過,版號已升', evidence: { headSha: HEAD, ...VB_UNPUBLISHED } },
      { source: 'fresh-consumer', status: 'ok', detail: 'ok', evidence: { headSha: HEAD, checkName: FRESH_CONSUMER_CHECK_NAME, checkRuns: freshRuns() } },
      { source: 'defense-health', status: 'ok', detail: 'ok', evidence: { headSha: HEAD, registered: true, stop: false, findingCount: 0, findings: [] } },
    ],
  }
  mutate(record)
  record.unresolvedCount = record.items.filter((item) => REQUIRED_SOURCES.includes(item.source) && item.status !== 'ok').length
  record.recordSha256 = recordDigest(record)
  return record
}
const ctx = { currentProductDigest: DIGEST, currentHeadSha: HEAD, expectedGeneratorBlobSha: BLOB }
const codes = (record, context = ctx) => verifySelfAuditRecord(record, context).problems.map((problem) => problem.code).sort()
const NEW_HEAD = 'c'.repeat(40)

check('齊全的紀錄 → 成立', () => assert.deepEqual(codes(makeRecord()), []))
check('(a) 產品指紋不符(預覽看得見的檔改過,HEAD 也變了)→ digest-mismatch + head-mismatch', () => assert.deepEqual(
  codes(makeRecord(), { ...ctx, currentProductDigest: 'c'.repeat(64), currentHeadSha: NEW_HEAD }), ['digest-mismatch', 'head-mismatch']))
// 對照組(交接 process-audit 根因 9 第 1 點):只改治理檔 → 產品指紋不變、HEAD 變了;CI 可能已經紅了,紀錄必須失效。
check('(a) 只改治理檔(產品指紋相同、HEAD 不同)→ head-mismatch(只看產品指紋會放行)', () => assert.deepEqual(
  codes(makeRecord(), { ...ctx, currentHeadSha: NEW_HEAD }), ['head-mismatch']))
check('(a) 算不出現在的指紋 → digest-unavailable(不當成相符)', () => assert.deepEqual(codes(makeRecord(), { ...ctx, currentProductDigest: null }), ['digest-unavailable']))
check('(a) 讀不到現在的 HEAD → head-unavailable(不當成相符)', () => assert.deepEqual(codes(makeRecord(), { ...ctx, currentHeadSha: null }), ['head-unavailable']))
check('(b) pr-checks 未解 → unresolved', () => assert.deepEqual(codes(makeRecord((r) => {
  r.items[2] = { source: 'pr-checks', status: 'unresolved', detail: '必過檢查狀態 failed', evidence: { headSha: HEAD, status: 'failed', pullRequest: null, requiredChecks: [] } }
})), ['unresolved']))
check('(b) 工作樹不乾淨 → unresolved', () => assert.deepEqual(codes(makeRecord((r) => {
  r.items[0] = { source: 'git-worktree', status: 'unresolved', detail: '1 個檔', evidence: { headSha: HEAD, dirtyCount: 1, dirtyPaths: ['x'] } }
})), ['unresolved']))
check('(c) 手改後沒重算 sha256 → record-tampered', () => {
  const record = makeRecord()
  record.generatedAt = '2026-11-19T00:00:00.000Z'
  assert.deepEqual(codes(record), ['record-tampered'])
})
check('(c) 把未解改成 ok、數字改 0、還重算了 sha256 → 證據對不上(item-evidence)', () => assert.deepEqual(codes(makeRecord((r) => {
  r.items[2] = { source: 'pr-checks', status: 'ok', detail: '沒問題', evidence: { headSha: HEAD, status: 'failed', pullRequest: { headRefOid: HEAD }, requiredChecks: [] } }
})), ['item-evidence']))
check('(c) 零筆必過檢查不是全綠 → item-evidence', () => assert.deepEqual(codes(makeRecord((r) => {
  r.items[2].evidence.requiredChecks = []
})), ['item-evidence']))
check('(c) PR head 不是紀錄的 HEAD → item-evidence', () => assert.deepEqual(codes(makeRecord((r) => {
  r.items[2].evidence.pullRequest.headRefOid = 'd'.repeat(40)
})), ['item-evidence']))
for (const source of HEAD_BOUND_SOURCES) {
  check(`(c) ${source} 的證據量的不是紀錄的 HEAD → item-evidence`, () => assert.deepEqual(codes(makeRecord((r) => {
    r.items.find((item) => item.source === source).evidence.headSha = 'd'.repeat(40)
  })), ['item-evidence']))
}
check('(c) 未解數寫 0、清單實際有未解(sha256 照算)→ record-tampered + unresolved', () => {
  const record = makeRecord((r) => { r.items[0] = { source: 'git-worktree', status: 'unresolved', detail: 'x', evidence: { headSha: HEAD, dirtyCount: 1, dirtyPaths: ['x'] } } })
  record.unresolvedCount = 0
  record.recordSha256 = recordDigest(record)
  assert.deepEqual(codes(record), ['record-tampered', 'unresolved'])
})
check('(c) 少一個必備來源(只寫一句沒問題)→ item-missing', () => assert.deepEqual(codes(makeRecord((r) => { r.items = r.items.filter((item) => item.source !== 'pr-checks') })), ['item-missing']))
check('(c) 同一來源出現兩次 → item-missing', () => assert.deepEqual(codes(makeRecord((r) => { r.items.push({ ...r.items[0] }) })), ['item-missing']))
check('(c) 不認得的來源(例如 AI 自己的待辦清單)→ item-unknown-source', () => assert.deepEqual(codes(makeRecord((r) => {
  r.items.push({ source: 'ai-open-items', status: 'ok', detail: '沒有遺漏', evidence: {} })
})), ['item-unknown-source']))
check('(c) 清單來源的狀態不合法 → item-shape', () => assert.deepEqual(codes(makeRecord((r) => { r.items[3].status = 'ok' })), ['item-shape']))
check('(c) 產生它的腳本換版 → generator-changed', () => assert.deepEqual(codes(makeRecord(), { ...ctx, expectedGeneratorBlobSha: 'e'.repeat(40) }), ['generator-changed']))
check('(c) 不是這支腳本產生的 → generator-unknown', () => assert.deepEqual(codes(makeRecord((r) => { r.generator.path = 'hand-written' })), ['generator-unknown']))
check('(c) 不是物件 → record-shape', () => assert.deepEqual(codes(null), ['record-shape']))
check('必備 / 清單 / 綁 HEAD 的來源與判定表一致', () => {
  assert.deepEqual([...REQUIRED_SOURCES], ['git-worktree', 'preview-binding', 'pr-checks', 'version-bump', 'fresh-consumer', 'defense-health'])
  assert.deepEqual([...INFO_SOURCES], ['product-visible-changes'])
  assert.deepEqual([...HEAD_BOUND_SOURCES], ['git-worktree', 'pr-checks', 'version-bump', 'fresh-consumer', 'defense-health'])
})

// fresh-consumer(2026-12-04 BL-220,user:「此外，每次發版都要確保 npm package 可以如期建置等價環境，且不會壞掉不會被阻擋」):
// HEAD 上合併前全新專案那一關綠才算;判定只有一支(classifyFreshConsumerCheck),收集端與驗證端共用。
const setFreshItem = (status, checkRuns, over = {}) => (r) => {
  const index = r.items.findIndex((item) => item.source === 'fresh-consumer')
  r.items[index] = { source: 'fresh-consumer', status, detail: 'x', evidence: { headSha: HEAD, checkName: FRESH_CONSUMER_CHECK_NAME, checkRuns, ...over } }
}
check('fresh-consumer:check 名稱與 ci.yml 那一關的 job 名逐字一致(名字變了這一項就永遠零筆)', () => {
  const ci = readFileSync(new URL('../../../.github/workflows/ci.yml', import.meta.url), 'utf8')
  const job = ci.slice(ci.indexOf('\n  verify-fresh-consumer:\n'))
  assert.equal(job.match(/^    name: (.+)$/m)?.[1], FRESH_CONSUMER_CHECK_NAME)
  // matrix 每一格的 check run 名:本檔的展開 = ci-full-suite.mjs 的展開(同一條規則,兩處逐字一致)
  const expanded = expectedCiJobNames(loadYaml(ci))
  assert.deepEqual([...FRESH_CONSUMER_CELL_NAMES], expanded.names.filter((name) => name.startsWith(`${FRESH_CONSUMER_CHECK_NAME} (`)))
  for (const name of FRESH_CONSUMER_CELL_NAMES) assert.ok(expanded.gating.includes(name), `${name} 在必過檢查的閉包裡`)
  // 它也被 fan-in 的必過檢查吃進去。2026-12-09(BL-340)起 fan-in 收 toJSON(needs) 整包(scripts/gates/static/ci-steps-for-changes.mjs --fan-in 逐個判):
  // 在 verify 的 needs 裡、fan-in 那一步收整包 needs、而且它不接 ci-scope(每次都跑,不會被依改動略過)= 它不 success 必過檢查就紅
  const verify = ci.slice(ci.indexOf('\n  verify:\n'))
  assert.ok(verify.match(/^    needs: \[([^\]]+)\]$/m)?.[1].split(',').map((name) => name.trim()).includes('verify-fresh-consumer'), '它也被 fan-in 的必過檢查吃進去(verify 的 needs)')
  assert.match(verify, /CI_NEEDS: \$\{\{ toJSON\(needs\) \}\}\n\s+run: node scripts\/gates\/static\/ci-steps-for-changes\.mjs --fan-in/, '它也被 fan-in 的必過檢查吃進去(fan-in 收整包 needs)')
  assert.doesNotMatch(job.slice(0, job.indexOf('\n    steps:')), /needs\.ci-scope/, '它每次都跑(不接 ci-scope、不會被依改動略過)')
})
check('fresh-consumer 判定表:綠 / 在跑 / 紅 / 零筆 / 讀不到 / 別的 HEAD / 別的名字 / 取最新一次', () => {
  const verdict = (checkRuns) => classifyFreshConsumerCheck({ headSha: HEAD, checkRuns })
  assert.deepEqual([verdict(freshRuns()).status, verdict(freshRuns()).reason], ['ok', 'passed'])
  assert.equal(verdict(freshRuns({ status: 'in_progress', conclusion: null })).reason, 'pending')
  for (const conclusion of ['failure', 'cancelled', 'timed_out', 'skipped', null]) assert.equal(verdict(freshRuns({ conclusion })).reason, 'failed', String(conclusion))
  // matrix:每一格都要;少任一格 = missing、最後一格紅也算紅、只剩舊的單一名字 = missing
  for (let index = 0; index < FRESH_CONSUMER_CELL_NAMES.length; index += 1) {
    assert.equal(verdict(freshRuns().filter((_, at) => at !== index)).reason, 'missing', `少了 ${FRESH_CONSUMER_CELL_NAMES[index]}`)
  }
  assert.equal(verdict(freshRuns({ conclusion: 'failure' }, FRESH_CONSUMER_CELL_NAMES.length - 1)).reason, 'failed')
  assert.equal(verdict([freshRun({ name: FRESH_CONSUMER_CHECK_NAME })]).reason, 'missing', '舊的單一名字不算任何一格')
  assert.equal(verdict([]).reason, 'missing', '零筆不是綠')
  assert.equal(verdict(null).reason, 'unreadable', '讀不到不是綠')
  assert.equal(verdict(freshRuns({ headSha: 'd'.repeat(40) })).reason, 'missing', '別的 HEAD 上的綠不算')
  assert.equal(verdict(freshRuns({ name: 'Verify fresh consumer' })).reason, 'missing', '名字要逐字')
  assert.equal(verdict([...freshRuns(), freshRun({ id: 99, conclusion: 'failure' })]).reason, 'failed', '重跑之後取最新一次')
})
check('fresh-consumer:HEAD 上那一關綠 → 成立', () => assert.deepEqual(codes(makeRecord(setFreshItem('ok', freshRuns()))), []))
check('fresh-consumer:那一關紅 → 未解', () => assert.deepEqual(codes(makeRecord(setFreshItem('unresolved', freshRuns({ conclusion: 'failure' })))), ['unresolved']))
check('fresh-consumer:零筆 / 讀不到 → 未解(不是通過)', () => {
  assert.deepEqual(codes(makeRecord(setFreshItem('unresolved', []))), ['unresolved'])
  assert.deepEqual(codes(makeRecord(setFreshItem('unresolved', null))), ['unresolved'])
})
check('fresh-consumer:手把紅 / 零筆標成 ok(sha256 照算)→ 照證據重判不是綠(item-evidence)', () => {
  assert.deepEqual(codes(makeRecord(setFreshItem('ok', freshRuns({ conclusion: 'failure' })))), ['item-evidence'])
  assert.deepEqual(codes(makeRecord(setFreshItem('ok', []))), ['item-evidence'])
  assert.deepEqual(codes(makeRecord(setFreshItem('ok', freshRuns(), { checkName: 'Verify static' }))), ['item-evidence'])
})
// defense-health(2026-12-13 BL-480):162 發版自我稽核 0 未解、要了同意,release:auto 隨即停在 DEFENSE_ESCALATION_UNTRACKED。
// 判定與合併那一步同一支:defenseStopReadout 內部呼叫 defenseMergeStop,這裡餵真的 health 形狀而不是手寫讀回。
const finding = (key, trackedBy) => ({ kind: 'skill-due', key, detail: 'x', trackedBy })
check('defense-health 判定表:沒點名 / 讀不到待辦 / 沒有 findings / 全點名 / 沒登記停點 / 形狀不對', () => {
  const untracked = defenseStopReadout({ registered: true, health: { findings: [finding('defense-health/skill/governance-health', [])] } })
  assert.deepEqual([untracked.stop, classifyDefenseStop(untracked).status], [true, 'unresolved'])
  assert.deepEqual(untracked.findings.map((item) => item.key), ['defense-health/skill/governance-health'])
  const backlogUnreadable = defenseStopReadout({ registered: true, health: { findings: [finding('defense-health/skill/canonical-reviewer', null)] } })
  assert.equal(classifyDefenseStop(backlogUnreadable).status, 'unresolved')
  const noFindings = defenseStopReadout({ registered: true, health: { error: '讀防線健康時丟錯:x' } })
  assert.equal(classifyDefenseStop(noFindings).status, 'unresolved')
  const tracked = defenseStopReadout({ registered: true, health: { findings: [finding('defense-health/skill/governance-health', ['BL-479'])] } })
  assert.deepEqual([tracked.stop, classifyDefenseStop(tracked).reason], [false, 'clear'])
  assert.equal(classifyDefenseStop(defenseStopReadout({ registered: false })).reason, 'not-registered')
  for (const bad of [null, {}, { registered: true, stop: false }, { registered: 'yes', stop: false, findings: [] }]) {
    assert.equal(classifyDefenseStop(bad).reason, 'unreadable')
  }
})
const setDefenseItem = (status, evidence) => (r) => {
  const index = r.items.findIndex((item) => item.source === 'defense-health')
  r.items[index] = { source: 'defense-health', status, detail: 'x', evidence: { headSha: HEAD, ...evidence } }
}
check('defense-health:有沒點名的發現 → 未解', () => assert.deepEqual(codes(makeRecord(setDefenseItem('unresolved',
  { registered: true, stop: true, findingCount: 1, findings: [{ key: 'defense-health/skill/governance-health', detail: 'x' }] }))), ['unresolved']))
check('defense-health:手把沒點名的發現標成 ok(sha256 照算)→ 照證據重判不成立(item-evidence)', () => {
  assert.deepEqual(codes(makeRecord(setDefenseItem('ok',
    { registered: true, stop: true, findingCount: 1, findings: [{ key: 'defense-health/skill/governance-health', detail: 'x' }] }))), ['item-evidence'])
  // 清單截成空陣列、stop 改 false,發現數還是 1 → 對不上
  assert.deepEqual(codes(makeRecord(setDefenseItem('ok', { registered: true, stop: false, findingCount: 1, findings: [] }))), ['item-evidence'])
  // 讀不到(null)標成 ok
  assert.deepEqual(codes(makeRecord(setDefenseItem('ok', { registered: null, stop: null, findingCount: null, findings: null }))), ['item-evidence'])
})
check('defense-health:證據量的是別的 HEAD → item-evidence', () => assert.deepEqual(codes(makeRecord(setDefenseItem('ok',
  { headSha: NEW_HEAD, registered: true, stop: false, findingCount: 0, findings: [] }))), ['item-evidence']))
check('對照組:沒有 defense-health 項的五項全過紀錄(162 發版時的形狀)→ 現在不成立(item-missing)', () => assert.deepEqual(
  codes(makeRecord((r) => { r.items = r.items.filter((item) => item.source !== 'defense-health') })), ['item-missing']))
check('defense-health:收集端用注入的讀回 —— 沒點名 → unresolved 並列出鍵;丟錯 → unresolved;全點名 → ok', () => {
  const base = {
    readPullRequestChecks: ({ headSha }) => ({ status: 'complete', pullRequest: { number: 1, headRefOid: headSha }, requiredChecks: [{ name: 'Verify static', bucket: 'pass' }] }),
    readVersionBump: () => classifyVersionBump({ version: '0.0.1', publishedState: false }),
    readFreshConsumerCheck: ({ headSha }) => [freshRun({ headSha })],
  }
  const stopping = collectSelfAudit({ ...base, readDefenseStop: () => defenseStopReadout({ registered: true, health: { findings: [finding('defense-health/skill/governance-health', [])] } }) })
  const item = stopping.items.find((row) => row.source === 'defense-health')
  assert.equal(item.status, 'unresolved')
  assert.match(item.detail, /DEFENSE_ESCALATION_UNTRACKED.*defense-health\/skill\/governance-health/)
  assert.equal(item.evidence.findingCount, 1)
  const thrown = collectSelfAudit({ ...base, readDefenseStop: () => { throw new Error('gh: HTTP 502') } })
  const failed = thrown.items.find((row) => row.source === 'defense-health')
  assert.equal(failed.status, 'unresolved')
  assert.match(failed.detail, /讀不到不等於沒問題/)
  const clear = collectSelfAudit({ ...base, readDefenseStop: () => CLEAR_DEFENSE })
  assert.equal(clear.items.find((row) => row.source === 'defense-health').status, 'ok')
})

// 對照組(拿掉新判定):BL-220 之前的紀錄形狀 —— 沒有 fresh-consumer 項。之前成立;現在少了必備來源就不成立。
check('對照組:沒有 fresh-consumer 項的四項全過紀錄 → 現在不成立(item-missing)', () => assert.deepEqual(
  codes(makeRecord((r) => { r.items = r.items.filter((item) => item.source !== 'fresh-consumer') })), ['item-missing']))
check('fresh-consumer:收集端用注入的讀回(紅)→ 這一項 unresolved、證據帶 check run', () => {
  const record = collectSelfAudit({
    readPullRequestChecks: ({ headSha }) => ({ status: 'complete', pullRequest: { number: 1, headRefOid: headSha }, requiredChecks: [{ name: 'Verify static', bucket: 'pass' }] }),
    readVersionBump: () => classifyVersionBump({ version: '0.0.1', publishedState: false }),
    readDefenseStop: () => CLEAR_DEFENSE,
    readFreshConsumerCheck: ({ headSha }) => freshRuns().map((run, index) => ({ ...run, headSha, ...(index === 0 ? { conclusion: 'failure' } : {}) })),
  })
  const item = record.items.find((row) => row.source === 'fresh-consumer')
  assert.equal(item.status, 'unresolved')
  assert.equal(item.evidence.checkRuns[0].conclusion, 'failure')
  const green = collectSelfAudit({
    readPullRequestChecks: ({ headSha }) => ({ status: 'complete', pullRequest: { number: 1, headRefOid: headSha }, requiredChecks: [{ name: 'Verify static', bucket: 'pass' }] }),
    readVersionBump: () => classifyVersionBump({ version: '0.0.1', publishedState: false }),
    readDefenseStop: () => CLEAR_DEFENSE,
    readFreshConsumerCheck: ({ headSha }) => freshRuns().map((run) => ({ ...run, headSha })),
  })
  assert.equal(green.items.find((row) => row.source === 'fresh-consumer').status, 'ok')
  const thrown = collectSelfAudit({
    readPullRequestChecks: ({ headSha }) => ({ status: 'complete', pullRequest: { number: 1, headRefOid: headSha }, requiredChecks: [{ name: 'Verify static', bucket: 'pass' }] }),
    readVersionBump: () => classifyVersionBump({ version: '0.0.1', publishedState: false }),
    readDefenseStop: () => CLEAR_DEFENSE,
    readFreshConsumerCheck: () => { throw new Error('gh: HTTP 403') },
  })
  const failedRead = thrown.items.find((row) => row.source === 'fresh-consumer')
  assert.equal(failedRead.status, 'unresolved')
  assert.match(failedRead.detail, /讀不到不等於沒問題/)
})

// version-bump(2026-11-28 R100):beta.152 三項全過、照規則要了同意,合併後 publish 才判 stale-version,多開 PR #178 升版號。
// 判定只有一支(release-orchestrator.mjs classifyVersionBump,pr-checks 合併前那一格同一支);這裡驗紀錄層的兩面。
const TAG_COMMIT = 'd'.repeat(40)
const OTHER_DIGEST = 'f'.repeat(64)
const VB_NOT_BUMPED = vbEvidence({ version: '0.1.0-beta.151', publishedState: true, tagCommitSha: TAG_COMMIT, headDigest: RELEASE_DIGEST, tagDigest: OTHER_DIGEST })
const VB_GOVERNANCE_ONLY = vbEvidence({ version: '0.1.0-beta.151', publishedState: true, tagCommitSha: TAG_COMMIT, headDigest: RELEASE_DIGEST, tagDigest: RELEASE_DIGEST })
const VB_UNREADABLE = vbEvidence({ version: '0.1.0-beta.151', publishedState: null, headDigest: RELEASE_DIGEST })
const setVersionItem = (status, evidence) => (r) => {
  const index = r.items.findIndex((item) => item.source === 'version-bump')
  r.items[index] = { source: 'version-bump', status, detail: versionBumpMessage(evidence), evidence: { headSha: HEAD, ...evidence } }
}
check('version-bump:產品變了 + 版號沒升 → 未解,訊息寫怎麼升', () => {
  assert.equal(VB_NOT_BUMPED.reason, 'not-bumped')
  assert.deepEqual(codes(makeRecord(setVersionItem('unresolved', VB_NOT_BUMPED))), ['unresolved'])
  assert.match(versionBumpMessage(VB_NOT_BUMPED), /packages\/design-system\/package\.json.*node scripts\/generators\/sync-version-to-all-manifests\.mjs/)
})
check('version-bump:產品變了 + 版號升了 → 成立', () => assert.deepEqual(codes(makeRecord(setVersionItem('ok', VB_UNPUBLISHED))), []))
check('version-bump:只改治理、版號沒升(指紋相同)→ 成立', () => assert.deepEqual(codes(makeRecord(setVersionItem('ok', VB_GOVERNANCE_ONLY))), []))
check('version-bump:讀不到 release → 未解(不是通過)', () => {
  assert.equal(VB_UNREADABLE.reason, 'release-unreadable')
  assert.deepEqual(codes(makeRecord(setVersionItem('unresolved', VB_UNREADABLE))), ['unresolved'])
})
check('version-bump:手把 not-bumped 標成 ok(sha256 照算)→ 照證據重判不是 ok(item-evidence)', () => assert.deepEqual(
  codes(makeRecord(setVersionItem('ok', VB_NOT_BUMPED))), ['item-evidence']))
check('version-bump:讀不到也標 ok → item-evidence', () => assert.deepEqual(codes(makeRecord(setVersionItem('ok', VB_UNREADABLE))), ['item-evidence']))
check('version-bump:已發布、標 ok,但證據的 HEAD 指紋不是紀錄的 → item-evidence', () => assert.deepEqual(
  codes(makeRecord(setVersionItem('ok', vbEvidence({ version: '0.1.0-beta.151', publishedState: true, tagCommitSha: TAG_COMMIT, headDigest: OTHER_DIGEST, tagDigest: OTHER_DIGEST })))),
  ['item-evidence']))
// BL-224 對照組:改前的證據形狀 —— 兩邊用產品指紋(預覽看得見的檔)判「相同 = 只改治理」。只改 spec / ds-canonical 這類出貨檔時
// 產品指紋相同、出貨內容不同,所以這種證據不得再成立;紀錄沒有 releaseDigest(改前產生的紀錄)同樣不成立。
check('version-bump(BL-224):證據拿產品指紋判「只改治理」→ item-evidence(版號證據的單位是出貨內容指紋)', () => assert.deepEqual(
  codes(makeRecord(setVersionItem('ok', vbEvidence({ version: '0.1.0-beta.151', publishedState: true, tagCommitSha: TAG_COMMIT, headDigest: DIGEST, tagDigest: DIGEST })))),
  ['item-evidence']))
check('version-bump(BL-224):紀錄沒有 releaseDigest(改前產生的)→ 只改治理的證據不成立', () => assert.deepEqual(
  codes(makeRecord((r) => { setVersionItem('ok', VB_GOVERNANCE_ONLY)(r); delete r.releaseDigest })), ['item-evidence']))
// 對照組(拿掉新判定):beta.152 那次的紀錄形狀 —— 只有舊的三項、全過、沒有版號項。新判定之前它成立(所以照規則要了同意);
// 現在少了 version-bump 這個必備來源就不成立。把 version-bump 從 REQUIRED_SOURCES 拿掉,這一格就會變回成立而紅。
check('對照組:beta.152 那次的三項全過紀錄(沒有版號項)→ 現在不成立(item-missing)', () => assert.deepEqual(
  codes(makeRecord((r) => { r.items = r.items.filter((item) => item.source !== 'version-bump') })), ['item-missing']))
check('名稱照實:機器可讀項目,不是「零問題」', () => {
  assert.equal(SELF_AUDIT_NAME, '發版前機器可讀項目自我稽核')
  assert.doesNotMatch(readFileSync(new URL('../../tools/release-self-audit.mjs', import.meta.url), 'utf8').split('\n').filter((line) => !line.includes('名不副實')).join('\n'), /零問題自我稽核/)
})
check('generator blob 與 git hash-object 同一個算法', () => {
  assert.equal(gitBlobSha(Buffer.from('hello\n')), 'ce013625030ba8dba906f756967f9e9ca394464a')
  assert.equal(generatorBlobSha(), gitBlobSha(readFileSync(new URL('../../tools/release-self-audit.mjs', import.meta.url))))
})

// 讀寫路徑:符號連結 / 硬連結一律拒讀拒寫(拋棄式暫存目錄,不碰真 repo)
const sandbox = mkdtempSync(join(tmpdir(), 'release-self-audit-test-'))
try {
  const pathsIn = (root) => {
    const runtimeDir = join(root, 'governance-runtime')
    const dir = join(runtimeDir, 'release-self-audit')
    return { gitDir: root, runtimeDir, dir, file: join(dir, 'current.json') }
  }
  const good = pathsIn(join(sandbox, 'good'))
  mkdirSync(good.gitDir)
  check('沒有紀錄 → record-missing', () => assert.equal(readSelfAuditRecord(good).problem?.code, 'record-missing'))
  const record = makeRecord()
  writeSelfAuditRecord(record, good)
  check('寫了再讀回 → 同一份、沒有問題', () => {
    const read = readSelfAuditRecord(good)
    assert.equal(read.problem, null)
    assert.deepEqual(read.record, record)
  })
  check('寫入用暫存檔 + rename,目錄裡不留暫存檔', () => assert.deepEqual(readdirSync(good.dir), ['current.json']))

  renameSync(good.file, join(good.dir, 'real.json'))
  symlinkSync('real.json', good.file)
  check('紀錄檔是符號連結 → 拒讀', () => assert.equal(readSelfAuditRecord(good).problem?.code, 'record-path-unsafe'))
  check('紀錄檔是符號連結 → 拒寫', () => assert.throws(() => writeSelfAuditRecord(record, good), /符號連結/))
  rmSync(good.file)
  renameSync(join(good.dir, 'real.json'), good.file)
  check('換回一般檔 → 讀得到', () => assert.equal(readSelfAuditRecord(good).problem, null))

  linkSync(good.file, join(good.dir, 'alias.json'))
  check('紀錄檔有第二個硬連結 → 拒讀', () => assert.equal(readSelfAuditRecord(good).problem?.code, 'record-path-unsafe'))
  check('紀錄檔有第二個硬連結 → 拒寫', () => assert.throws(() => writeSelfAuditRecord(record, good), /硬連結/))
  rmSync(join(good.dir, 'alias.json'))

  writeFileSync(good.file, 'not json')
  check('不是 JSON → record-unreadable', () => assert.equal(readSelfAuditRecord(good).problem?.code, 'record-unreadable'))

  const linked = pathsIn(join(sandbox, 'linked'))
  mkdirSync(linked.gitDir)
  symlinkSync(good.runtimeDir, linked.runtimeDir)
  check('governance-runtime 目錄是符號連結 → 拒讀', () => assert.equal(readSelfAuditRecord(linked).problem?.code, 'record-path-unsafe'))
  check('governance-runtime 目錄是符號連結 → 拒寫', () => assert.throws(() => writeSelfAuditRecord(record, linked), /符號連結/))
} finally {
  rmSync(sandbox, { recursive: true, force: true })
}

// stopCheck:沒在要就不讀紀錄;在要才驗,不成立就擋並說缺哪一項。
check('沒在要 → 不呼叫紀錄驗證', () => {
  let called = 0
  const result = stopCheck({ reply: '合併還是要等你說「發版」。' }, { policy, check: () => { called += 1; return { ok: false, problems: [] } } })
  assert.equal(result.block, false)
  assert.equal(called, 0)
})
check('在要 + 紀錄成立 → 放行', () => {
  const result = stopCheck({ reply: '你看過沒問題，說「發版」我就合併、發布。' }, { policy, check: () => ({ ok: true, problems: [] }) })
  assert.equal(result.block, false)
  assert.equal(result.asking, true)
})
check('在要 + 紀錄不成立 → 擋,理由帶出處、名稱照實、缺項', () => {
  const result = stopCheck({ reply: '你看過沒問題，說「發版」我就合併、發布。' }, {
    policy,
    check: () => ({ ok: false, problems: [{ code: 'head-mismatch', clause: 'a', detail: '紀錄量的 HEAD bbbbbbbb ≠ 現在的 cccccccc' }] }),
  })
  assert.equal(result.block, true)
  assert.ok(result.reason.includes(BLOCK_MARKER))
  assert.ok(result.reason.includes(SELF_AUDIT_NAME))
  assert.match(result.reason, /\(a\) 紀錄量的 HEAD/)
  assert.match(result.reason, /你他媽確定沒有遺漏或亂做其他東西了齁？不要每次我還要再三詢問你你他媽才會知道自己錯在哪/)
  assert.match(result.reason, /node scripts\/tools\/release-self-audit\.mjs record/)
  assert.match(result.reason, /零未解不等於沒有遺漏/)
})

// ── BL-330(原 BL-332):發版在副本、Stop hook 在 session 專案 —— 紙條指向副本,改驗副本自己的紀錄 ──
{
  const base = mkdtempSync(join(tmpdir(), 'rsa-pointer-'))
  // 紙條記的是 realpath(macOS 的 /tmp → /private/tmp),比對一律用 realpath
  const repo = (name) => { const dir = join(base, name); mkdirSync(dir); spawnSync('git', ['init', '-q', dir]); return realpathSync(dir) }
  try {
    const session = repo('session')
    const copy = repo('copy')
    const consentEnv = { GOVERNANCE_RELEASE_CONSENT_DIR: join(session, '.git', 'governance-runtime', 'release-consent') }
    const ownStale = () => ({ ok: false, problems: [{ code: 'head-mismatch', clause: 'a', detail: '紀錄量的 HEAD 是上一版的' }], file: join(session, 'x') })
    const branches = (map) => (where) => map[where === session ? 'session' : where === copy ? 'copy' : 'other'] ?? null
    let calls = 0
    const okAt = (where) => { calls += 1; return { ok: true, problems: [], file: join(where, 'rec') } }
    const badAt = () => ({ ok: false, problems: [{ code: 'unresolved', clause: 'b', detail: '未解 2 項' }], file: null })

    check('紙條:沒設開關不寫;開關指向自己不寫;指向 session 專案才寫,內容是副本的絕對路徑', () => {
      assert.equal(writeReleaseRootPointer({ root: copy, env: {} }), null)
      assert.equal(writeReleaseRootPointer({ root: copy, env: { GOVERNANCE_RELEASE_CONSENT_DIR: join(copy, '.git', 'governance-runtime', 'release-consent') } }), null)
      const file = writeReleaseRootPointer({ root: copy, env: consentEnv })
      assert.ok(file.endsWith(join('release-self-audit', RELEASE_ROOT_POINTER)))
      assert.equal(readReleaseRootPointer(selfAuditPaths({ root: session })).root.endsWith('/copy'), true)
    })
    check('自己的紀錄成立 → 用自己的,不碰紙條', () => {
      calls = 0
      const verdict = checkCurrentRecord({ root: session, checkOwn: () => ({ ok: true, problems: [], file: 'own' }), verifyAt: okAt, branchOf: branches({ session: 'main', copy: 'wip/x' }) })
      assert.equal(verdict.ok, true)
      assert.equal(verdict.file, 'own')
      assert.equal(calls, 0)
    })
    check('161 那一格:session 專案停在 main、自己的紀錄是上一版的、副本已零未解 → 放行,並寫出驗的是哪一份', () => {
      const verdict = checkCurrentRecord({ root: session, checkOwn: ownStale, verifyAt: okAt, branchOf: branches({ session: 'main', copy: 'wip/x' }) })
      assert.equal(verdict.ok, true)
      assert.ok(verdict.releaseRoot.endsWith('/copy'))
    })
    check('副本自己的紀錄不成立 → 擋,缺項標明是副本的', () => {
      const verdict = checkCurrentRecord({ root: session, checkOwn: ownStale, verifyAt: badAt, branchOf: branches({ session: 'main', copy: 'wip/x' }) })
      assert.equal(verdict.ok, false)
      assert.match(verdict.problems[0].detail, /^\(發版複本 .*copy\)未解 2 項/)
    })
    check('session 專案自己在工作分支上(它就是要發的那一份)→ 紙條不算,照自己的判', () => {
      calls = 0
      const verdict = checkCurrentRecord({ root: session, checkOwn: ownStale, verifyAt: okAt, branchOf: branches({ session: 'wip/me', copy: 'wip/x' }) })
      assert.equal(verdict.ok, false)
      assert.equal(calls, 0)
    })
    check('紙條指的副本停在 main / 讀不到分支 → 紙條作廢(fail closed)', () => {
      for (const copyBranch of ['main', null]) {
        const verdict = checkCurrentRecord({ root: session, checkOwn: ownStale, verifyAt: okAt, branchOf: branches({ session: 'main', copy: copyBranch }) })
        assert.equal(verdict.ok, false)
        assert.ok(verdict.problems.some((problem) => problem.code === 'pointer-stale'))
      }
    })
    check('沒有紙條 → 照自己的判(維持原本行為)', () => {
      const lone = repo('lone')
      const verdict = checkCurrentRecord({ root: lone, checkOwn: ownStale, verifyAt: okAt, branchOf: () => 'main' })
      assert.equal(verdict.ok, false)
      assert.deepEqual(verdict.problems.map((problem) => problem.code), ['head-mismatch'])
    })
    check('紙條是符號連結 → 拒讀(pointer-invalid)', () => {
      const evil = repo('evil')
      const dir = join(evil, '.git', 'governance-runtime', 'release-self-audit')
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(base, 'target.json'), JSON.stringify({ root: copy }))
      symlinkSync(join(base, 'target.json'), join(dir, RELEASE_ROOT_POINTER))
      const verdict = checkCurrentRecord({ root: evil, checkOwn: ownStale, verifyAt: okAt, branchOf: branches({ other: 'main', copy: 'wip/x' }) })
      assert.equal(verdict.ok, false)
      assert.ok(verdict.problems.some((problem) => problem.code === 'pointer-invalid'))
    })
    check('verifyRecordAt:副本沒有腳本 → 儀器失效;對本 repo 真跑一次 → 讀得到結果(不是儀器失效)', () => {
      assert.equal(verifyRecordAt(copy).problems[0].code, 'instrument')
      const real = verifyRecordAt(join(import.meta.dirname, '../../..'))
      assert.equal(typeof real.ok, 'boolean')
      assert.equal(real.ok, real.problems.length === 0, '結果要照副本的 verify 讀回(有缺項就不成立),不得自己補成 ok')
      assert.ok(real.problems.every((problem) => problem.code !== 'instrument'), JSON.stringify(real.problems))
    })
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
}

console.log(`✓ release-self-audit:${passed} 格全過(真實要同意句 ${REAL_ASKS.length}、真實非要同意句 ${REAL_NON_ASKS.length}、合成邊界 ${SYNTHETIC.length}、user 端 ${USER_SIDE.length} 句;紀錄判定表、路徑安全、stop-check)`)
