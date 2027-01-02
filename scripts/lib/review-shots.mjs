/**
 * scripts/lib/review-shots.mjs —— 給 user 看的圖從哪裡拍的:拍圖紀錄的格式,與出頁時拿紀錄對圖的判定(BL-889)。
 *
 * 為什麼(2026-12-24):選擇頁有一題的圖是手排的畫面,頁上卻寫成正式範例。產生器只查「填的範例名稱在不在建置裡」,沒查「圖是不是從那一則拍的」,
 * 填對名稱、放別的圖照樣過。同一頁另有一題的「現在」沒有真的操作過就寫,寫錯了。
 *
 * 誰寫紀錄:scripts/tools/shoot-review-pictures.mjs 拍的當下寫進圖旁邊的 shots.json,一張圖一筆:
 *   { name, file, sha256, story, storyFile, commit, dirty, args, theme, view, clip, steps, saw }   產品畫面把 story / storyFile 換成 screen
 *   forcedColors: true = 開著 Windows 高對比拍的(瀏覽器模擬;theme 是 dark 就是黑底那一組,否則白底)。
 *   file: null = 只操作、不拍(「現在」那一句的依據)。steps 是照順序做過的操作,saw 是操作之後真的看到的。
 * 誰讀:scripts/gates/static/user-review-page.mjs 出頁時逐張對 sha256;沒有紀錄、範例不同、版本不對、改過別的範例檔 → 不出頁。
 *
 * 操作只收下面這幾種(封閉清單),不收任意程式:能改畫面內容的步驟會讓「從正式範例拍的」變成一句空話。裁切也在拍的時候做,
 * 事後裁過的圖雜湊不同,對不上。
 * 查不到的(照實寫,不假裝有):有人手寫一筆紀錄;聊天裡直接附的圖(沒有掛得到的檢查點)——
 * 送出前照 propose-options/SKILL.md「給 user 的決策頁」第 3 點,由沒參與做圖的人用 --check-pictures 對。
 */
import { createHash } from 'node:crypto'

export const SHOTS_FORMAT = 'review-shots-v1'
/** 會改變畫面的操作。 */
export const OPERATION_KINDS = Object.freeze(['click', 'rightClick', 'hover', 'press', 'type', 'drag', 'wheel', 'fling'])
/** 操作之後看到什麼;沒看到就拍不成、不寫紀錄。 */
export const SEEN_KINDS = Object.freeze(['see', 'gone', 'value', 'focused', 'enabled', 'disabled', 'checked', 'unchecked'])
export const STEP_KINDS = Object.freeze([...OPERATION_KINDS, ...SEEN_KINDS, 'wait'])
const kindOf = (step) => STEP_KINDS.find((k) => Object.hasOwn(step ?? {}, k)) ?? null

export const sha256Of = (bytes) => createHash('sha256').update(bytes).digest('hex')

/** 一筆拍圖工作寫得對不對(純函式)。空陣列 = 對。 */
/** 拍給 user 看的畫面,視窗最窄 500:桌機瀏覽器的視窗大約最小就這麼寬。產品畫面同一條(產品用的就是這套元件)。
 * @implements packages/design-system/ds-canonical/rules/ui-development.md#以桌機為準,不為手機另做 「最窄做到視窗寬 500」
 * @value-source: packages/design-system/ds-canonical/rules/ui-development.md 「最窄做到視窗寬 500」 */
export const NARROWEST_DESKTOP = 500
export function jobProblems(job) {
  const out = []
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(job?.name ?? '')) out.push(`名字「${job?.name ?? ''}」只能用英數、點、底線、連字號(拿來當檔名)`)
  const at = `「${job?.name ?? '?'}」`
  if (Boolean(job?.story) === Boolean(job?.screen)) out.push(`${at}要寫 story(範例 id)或 screen(哪個產品畫面)其中一個`)
  if (job?.forcedColors !== undefined && job.forcedColors !== true) out.push(`${at}的 forcedColors 只寫 true(開 Windows 高對比);不開就不寫`)
  if (job?.screen && !String(job.path ?? '').startsWith('/')) out.push(`${at}拍產品畫面要寫 path(從 / 開始)`)
  if (job?.view?.[0] < NARROWEST_DESKTOP) out.push(`${at}的視窗寬 ${job.view[0]} 是手機的寬度 —— DS 以桌機為準(ds-canonical/rules/ui-development.md「以桌機為準,不為手機另做」),最窄拍 ${NARROWEST_DESKTOP};只有更窄才看得到的,不拿給 user 看`)
  for (const [i, step] of (job?.steps ?? []).entries()) {
    const kinds = Object.keys(step ?? {}).filter((k) => STEP_KINDS.includes(k))
    if (kinds.length !== 1) out.push(`${at}第 ${i + 1} 步只收一種操作(${STEP_KINDS.join('、')}),實得 ${JSON.stringify(step)}`)
  }
  if (job?.picture === false && !(job.steps ?? []).some((s) => SEEN_KINDS.includes(kindOf(s)))) out.push(`${at}只操作不拍的,至少要有一步寫看到什麼(${SEEN_KINDS.join('、')})`)
  return out
}

/** 讀進來的紀錄檔(可以好幾份:別台拍的圖連同它的 shots.json 一起帶)→ 一份清單;格式不對就丟。 */
export function mergeRecords(files) {
  return files.flatMap(({ file, json }) => {
    if (json?.format !== SHOTS_FORMAT || !Array.isArray(json.shots)) throw new Error(`${file} 不是拍圖紀錄(要 ${SHOTS_FORMAT}) —— 由 scripts/tools/shoot-review-pictures.mjs 寫`)
    return json.shots
  })
}

const OPERATION_WORDS = Object.freeze([
  ['press', /Esc|Enter|Tab(?![a-z])|空白鍵|方向鍵|鍵盤|快捷鍵/],
  ['type', /打字|打到|剛打|輸入/],
  ['hover', /滑過|滑鼠移/],
  ['drag', /拖/],
  ['wheel', /捲(?!軸)/],
  ['click', /點[開下擊一了選到]|按[下一了不得]|左鍵|右鍵/],
])
const KEY_PRESS = /[再按][^,。;，；]{0,4}(?:Esc|Enter|Tab|空白鍵|方向鍵|快捷鍵)/g
/** 一句話講到哪幾種操作(「按一下 Esc」算鍵盤,不算滑鼠點)。 */
export function operationsIn(text) {
  const t = String(text ?? '')
  const withoutKeys = t.replace(KEY_PRESS, '')
  return OPERATION_WORDS.filter(([kind, re]) => re.test(kind === 'click' ? withoutKeys : t)).map(([kind]) => kind)
}
const OPERATION_LABEL = Object.freeze({ press: '按鍵盤', type: '打字', hover: '滑過', drag: '拖', wheel: '捲', click: '點' })
/** 同一種操作的另一種做法:右鍵也是點;甩到一半按下(fling)= 捲 + 點。 */
const ALSO = Object.freeze({ rightClick: ['click'], fling: ['wheel', 'click'] })
/** 這筆紀錄做過這種操作,而且做完有記看到什麼。 */
export function operated(record, kind) {
  const steps = record?.steps ?? []
  const last = steps.findLastIndex((s) => kindOf(s) === kind || ALSO[kindOf(s)]?.includes(kind))
  return last >= 0 && steps.slice(last + 1).some((s) => SEEN_KINDS.includes(kindOf(s)))
}

const UNCHANGED = /(?:不會|沒有?|不|未)(?:有)?(?:改)?變|看不出|一樣|相同|沒差/
const SCREEN_WORDS = /[^,。;，；、\s]{0,4}(?:頁|畫面|視窗|對話框|選單|清單|表格|欄|按鈕|圖示|圓形|卡|面板|工具列|標籤|檢視器|底色|框|字級|圓角|列)/
/** 題目點名了畫面,就不能拿「畫面不會變」當沒有圖的理由:user 看不到講的是哪裡(2026-12-24「平台和首頁的圓形和說明用的頁面,具體指的是什麼東西?」)。 */
export function noFigureProblem(text, reason) {
  if (!UNCHANGED.test(String(reason ?? ''))) return null
  const named = SCREEN_WORDS.exec(String(text ?? ''))
  return named ? `點名了畫面(「${named[0]}」)卻拿「${reason}」當沒有圖的理由 —— 放現在的樣子;正式範例拍不到,才寫拍不到的原因` : null
}

const short = (sha) => String(sha ?? '').slice(0, 12)
/**
 * 拿紀錄對圖。builds 由呼叫端給(要讀 git):
 *   where(record) → 'last' 上一個發布版 | 'earlier' 這一版較早的提交 | 'head' 這一版 | 'trial' 試做的分支 | null 這個 repo 沒有那個提交
 *   edits(record) → { own: 這一則自己的範例檔改過, others: [這一則用到的別的範例檔], parts: [範例以外、進得了建置的檔] }(相對那個提交已在這一版的部分)
 */
export function shotJudge({ records, builds }) {
  const bySha = new Map((records ?? []).filter((r) => r.sha256).map((r) => [r.sha256, r]))
  const byName = new Map((records ?? []).map((r) => [r.name, r]))
  const find = (bytes) => bySha.get(sha256Of(bytes)) ?? null
  // 頁首寫「現在」和「改之前」是上一版:還沒改的樣子(左邊的圖、只操作不拍的紀錄)是這一版開發途中的,卡片要寫是哪一份,頁上照寫;寫的跟紀錄對不上也紅(BL-914)
  const againstProblems = (r, against, what) => {
    const at = builds.where(r)
    if (at === 'earlier' && !against) return [`${what}是這一版開發途中拍的(提交 ${short(r.commit)}),不是上一版 —— 卡片要寫 against:{ label, commit },或改用上一版的`]
    if (at === 'earlier' && !r.commit.startsWith(against.commit)) return [`${what}是提交 ${short(r.commit)} 拍的,不是卡片 against 寫的 ${short(against.commit)}`]
    return at === 'last' && against ? [`${what}就是上一版拍的,不用寫 against`] : []
  }
  /** 一張圖。side = 'before' | 'after';choices = 選擇題(左邊「現在」可以是還沒發布的這一版,右邊可以是試做的分支)。against = 卡片寫明左邊不是上一版、是這一版開發途中的哪一份({ label, commit })。said = 這張圖旁邊寫的字(圖說、標籤、改了什麼)。 */
  const picture = ({ bytes, story, screen, side, choices = false, adapted = '', against = null, said = '' }) => {
    if (!records) return ['清單檔沒寫 records(拍圖紀錄 shots.json 的路徑),查不出圖是從哪裡拍的']
    const r = find(bytes)
    if (!r) return ['沒有這張圖的拍圖紀錄 —— 圖只用 scripts/tools/shoot-review-pictures.mjs 拍,裁切也在拍的時候做;手排的畫面、事後裁過的圖都對不上']
    const out = []
    if ((r.screen ?? r.story) !== (screen ?? story)) out.push(`圖是從「${r.screen ?? r.story}」拍的,頁上寫「${screen ?? story}」`)
    // 高對比的樣子跟平常差很多:圖旁邊沒寫,看的人會以為平常就長這樣;寫了卻不是那樣拍的,看的人以為看過了
    if (r.forcedColors && !/高對比/.test(said)) out.push('圖是開著 Windows 高對比拍的,圖旁邊沒寫 —— 圖說寫明「高對比」')
    if (!r.forcedColors && /高對比/.test(said)) out.push('圖旁邊寫高對比,拍的時候沒有開 —— 拍圖工作寫 forcedColors: true 重拍')
    if (r.screen) {
      if (side === 'before' && (r.dirty ?? []).length) out.push(`「現在」那張拍的時候,產品程式有沒提交的改動:${r.dirty.slice(0, 3).join('、')}`)
      if (side === 'after' && (r.dirty ?? []).length && !adapted) out.push('拍的時候產品程式改過,頁上沒寫改了什麼(adapted)')
      return out
    }
    const at = builds.where(r)
    if (!at) return [...out, `圖是從提交 ${short(r.commit)} 的建置拍的,這個 repo 沒有那個提交 —— 先取拍圖那一台的分支`]
    const edits = builds.edits(r)
    if (edits.others.length) out.push(`拍的時候改過別的範例檔(${edits.others.slice(0, 3).join('、')})—— 只准改這一則自己的檔 ${r.storyFile}`)
    if ((edits.own || Object.keys(r.args ?? {}).length) && !adapted) out.push(`為了這張圖改過範例(${edits.own ? r.storyFile : `參數 ${Object.keys(r.args).join('、')}`}),頁上沒寫改了什麼 —— 補 adapted`)
    if (adapted && !edits.own && !Object.keys(r.args ?? {}).length && !(r.steps ?? []).length) out.push(`頁上寫範例「${adapted}」,紀錄上沒有改過、也沒有操作`)
    const last = choices ? '還沒改的那一版' : '上一版'
    if (side === 'before' && !choices) out.push(...againstProblems(r, against, '左邊那張'))
    if (side === 'before' && (at === 'trial' || (at === 'head' && !choices))) out.push(`左邊那張不是從${last}拍的(提交 ${short(r.commit)})`)
    if (side === 'before' && edits.parts.length) out.push(`左邊那張的建置裡元件改過(${edits.parts.slice(0, 3).join('、')}),不是${last}的樣子`)
    if (side === 'after' && !choices && (at !== 'head' || edits.parts.length)) out.push(`「改之後」那張不是這一版的樣子(提交 ${short(r.commit)}${edits.parts.length ? `,另有沒提交的改動 ${edits.parts.slice(0, 2).join('、')}` : ''})—— 用這一版的建置重拍`)
    return out
  }
  /** 左邊的圖由 picture 逐張對;這裡對只操作不拍的紀錄(nowFrom),還有寫了 against 卻兩樣都沒有、沒東西可核對的。hasBefore = 卡片有左邊的圖。 */
  const origin = ({ hasBefore, from = [], against = null }) => {
    const ops = from.map((n) => byName.get(n)).filter(Boolean)
    if (against && !hasBefore && !ops.length) return ['寫了 against,卻沒有左邊的圖、也沒有操作紀錄(nowFrom)可以核對 —— 拿掉 against,或補那一份的圖或紀錄']
    return ops.flatMap((r) => againstProblems(r, against, `操作紀錄「${r.name}」`))
  }
  /**
   * 「現在」寫的每一種操作,都要在還沒改的那一版真的做過、而且記了看到什麼。
   * texts = 講到現況的字(現在、圖說、左邊那張的標籤;選擇題再加題目);befores = 左邊那幾張圖;from = 只操作不拍的紀錄名字(nowFrom)。
   * 回 { problems, runs }:runs 給核對的人逐句對(做了什麼、看到什麼),由產生器印出來。
   */
  const now = ({ texts, befores = [], from = [], choices = false, screen = false }) => {
    const text = texts.filter(Boolean).join(' ')
    if (!text.trim() || !records) return { problems: [], runs: [] }
    const problems = from.filter((n) => !byName.has(n)).map((n) => `nowFrom 指到的「${n}」不在拍圖紀錄裡`)
    const runs = [...befores.map(find), ...from.map((n) => byName.get(n))].filter(Boolean)
      .filter((r) => screen || (['last', 'earlier', ...(choices ? ['head'] : [])].includes(builds.where(r)) && !builds.edits(r).parts.length))
    if (!runs.length) problems.push('「現在」沒有依據:沒有一筆從還沒改的那一版拍的圖或操作紀錄(左邊的圖,或 nowFrom 寫只操作不拍的那一筆)')
    else for (const kind of operationsIn(text)) if (!runs.some((r) => operated(r, kind))) problems.push(`「現在」講到${OPERATION_LABEL[kind]},還沒改的那一版卻沒有這樣操作過、或做完沒記看到什麼 —— 用拍圖工具照做一次`)
    return { problems, runs }
  }
  return { find, picture, origin, now }
}

/** 一筆紀錄印成一行(給送出前對圖的人、與產生器的核對清單)。 */
export function recordLine(r) {
  const did = (r.steps ?? []).map((s) => { const k = kindOf(s); const v = s[k]; return `${k} ${typeof v === 'string' || typeof v === 'number' ? v : JSON.stringify(v)}` })
  return `${r.name}:${r.screen ?? r.story} · 提交 ${short(r.commit)}${(r.dirty ?? []).length ? `(另有 ${r.dirty.length} 個檔沒提交)` : ''}${r.forcedColors ? ` · Windows 高對比(${r.theme === 'dark' ? '黑底' : '白底'},瀏覽器模擬)` : ''}${did.length ? ` · ${did.join(' → ')}` : ' · 沒有操作'}`
}
