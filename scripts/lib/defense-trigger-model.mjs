/**
 * 防線的觸發模型(BL-279)—— 判定表的唯一實作(純函式;讀檔與接線計算在 scripts/gates/static/gate-reachability-invariant.mjs)。
 *
 * 規則的唯一住處 = packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md
 * 「觸發層級:每一道防線什麼時候跑、誰叫它跑(T1–T6)」;清單 = ds-canonical/references/failure-class-registry.json 的 `defenses`。
 * 本檔只把那張表翻成機器判得出的幾條:
 *   1. 清單與實際一一對應(workflow / 技能 / deep audit 每條確定性指令 / knowledge-prune 每個維度 / 發版步驟):多一列、少一列都紅。
 *   2. 每列 `reason`(T1–T5 / service)與 `trigger` 相容;不相容只能帶 `deviation` 理由,且列在凍結名單(呼叫端棘輪)。
 *   3. 宣稱的觸發要算得到接線(M37:宣稱 ≠ 接線):
 *      workflow 的 trigger 要跟 `on:` 算出來的一致;技能說明寫了定期 / 自動,就要算得到機械觸發;
 *      說明寫「被 /X 串接」,/X 的 SKILL.md 要真的提到它;確定性檢查宣稱 PR CI,PR workflow 要真的跑得到它。
 */

/** 清單 `trigger` 的合法值(與 rule-placement.md 決策表括號裡的值同一組)。 */
export const TRIGGERS = ['human', 'release', 'scheduled', 'pr-ci', 'pr-note', 'ai-mechanical', 'on-demand']
/** 決策表每一題允許的觸發層級;T4 另可排程(PR 預算裝不下,必寫 postSubmitWhy)。service = user 主動叫的服務。 */
export const REASON_TRIGGERS = {
  T1: ['human'],
  T2: ['release'],
  T3: ['scheduled'],
  T4: ['pr-ci', 'scheduled', 'pr-note'],
  T5: ['ai-mechanical'],
  service: ['on-demand'],
}
export const REASONS = Object.keys(REASON_TRIGGERS)
/**
 * 清單 id 的種類前綴;種類決定機器去哪裡算接線。後五種是 2026-12-07 G6「所有 infra 逐項列」補的(rule-placement.md「觸發層級」範圍):
 * hook = 每一支已註冊的 hook(會擋、不會擋都列;共用檔不列,由呼叫端驗它被某支已註冊的 hook 用到)/ husky = .husky 底下的 git hook /
 * protection = infra/governance/desired/github.json 每個 profile 的 GitHub 端保護設定 / consumer = 消費端治理(managed-repos 的消費 repo
 * 與出貨給消費端的產生檢視)/ adapter = providers.json 會產生檢視的 provider。實際有哪些由呼叫端從 git ls-files 與那幾份宣告檔算。
 */
export const KINDS = ['workflow', 'skill', 'check', 'release-step', 'hook', 'husky', 'protection', 'consumer', 'adapter']
/** 用 implementedBy 驗接線的種類(宣稱 pr-ci / scheduled / release,implementedBy 的每一支都要在那一輪跑得到)。 */
const WIRED_BY_IMPLEMENTERS = new Set(['check', 'husky', 'protection', 'consumer', 'adapter'])

/**
 * 一支 workflow 的 `on:` 事件 → 清單可以宣告的觸發層級。
 * PR 事件 → pr-ci(T4 的 pr-ci = PR CI **必過**;只有必過的那支 —— release-workflow.json automation.ciWorkflow —— 才算);
 * 有 PR 事件、卻不是必過的那支:PR 上跑的那份不擋合併,有排程就只能宣告 scheduled(2026-12-07 規格核對:focus-deep-gates.yml
 * 被讀成 pr-ci),沒有排程 = 不在任何一格(紅,逼它答題);
 * workflow_run(跟著別的 workflow 跑)→ pr-ci 或 release;排程 → scheduled;
 * repository_dispatch / push(本 repo 的發版派工與 main 推送)→ release;只有手動 → human 或 on-demand。
 * pr-note = 只讀、只寫註記的 PR 流程(BL-1560):不擋合併、結論不是任何人的綠;三個條件見 annotationFlowProblems,任一條不符就不算數。
 * requiredOnPr:這支是不是 PR 必過的那支(呼叫端讀 release-workflow.json;不給 = 當成必過,舊呼叫端相容)。
 */
export function expectedWorkflowTriggers(events, { requiredOnPr = true, annotationOnly = false } = {}) {
  const on = new Set(events)
  if (['pull_request', 'pull_request_target', 'merge_group'].some((event) => on.has(event))) {
    if (requiredOnPr) return ['pr-ci']
    return [...(on.has('schedule') ? ['scheduled'] : []), ...(annotationOnly ? ['pr-note'] : [])]
  }
  if (on.has('schedule')) return ['scheduled']
  if (on.has('workflow_run')) return ['pr-ci', 'release']
  if (on.has('repository_dispatch') || on.has('push') || on.has('release') || on.has('workflow_call')) return ['release']
  if (on.has('workflow_dispatch')) return ['human', 'on-demand']
  return []
}

/**
 * 這支 PR 流程配不配 pr-note(只讀、只寫註記)。回違反的條件;空陣列 = 配。純函式。
 *   (1) 不在必過清單:不是 PR 必過那支、沒有一個 job 叫必過清單上的名字、也沒被必過那支 `uses:` 引進它的 needs 圖;
 *   (2) 權限只有讀:頂層有寫 permissions,頂層與每個 job 的每一項都是 read / none;
 *   (3) 結論沒有人拿來當綠:沒有 workflow_run 跟著它跑、沒有程式點它的檔名。
 * docs = { 檔名: 解析過的 workflow };code = { 路徑: 去掉註解的程式 }(不含測試與清單自己)。
 */
export function annotationFlowProblems(name, { docs = {}, requiredContexts = [], ciWorkflow = null, code = {} } = {}) {
  const doc = docs[name]
  if (!doc) return ['讀不到 workflow']
  const problems = []
  const jobs = Object.entries(doc.jobs ?? {})
  if (name === ciWorkflow || jobs.some(([id, job]) => requiredContexts.includes(job?.name ?? id))) problems.push('(1) 在必過清單上')
  if (JSON.stringify(docs[ciWorkflow]?.jobs ?? {}).includes(`./.github/workflows/${name}`) || Object.keys(doc.on ?? {}).includes('workflow_call')) problems.push('(1) 可被必過 job 的 needs 引到')
  const readOnly = (p) => p !== null && typeof p === 'object' && Object.values(p).every((v) => v === 'read' || v === 'none')
  if (!readOnly(doc.permissions) || jobs.some(([, job]) => job?.permissions !== undefined && !readOnly(job.permissions))) problems.push('(2) 權限不是只讀')
  const followers = Object.entries(docs).filter(([, other]) => (other?.on?.workflow_run?.workflows ?? []).includes(doc.name ?? name)).map(([file]) => file)
  const readers = Object.entries(code).filter(([, text]) => text.includes(name)).map(([file]) => file)
  if (followers.length || readers.length) problems.push(`(3) 結論有人在讀:${[...followers, ...readers].join('、')}`)
  return problems
}

// 「被 /X 串接」的寫法(auto-chained by / auto-invoked by / Auto-chain by)—— 先抽出來另外驗,剩下的字才判「定期 / 自動」
const CHAIN_CLAIM = /auto-?(?:chain(?:ed)?|invoked?)\s+by\s+([^.。;]*)/gi
// 「定期 / 自動」宣稱:週期詞、自動詞、與點名機械觸發點的詞(寫了就要算得到)
const PERIODIC_CLAIM = /quarterly|monthly|weekly|nightly|daily|periodic|季度|月度|每月|每季|每週|定期|auto-?invoke|auto-?recogni[sz]e|自動觸發|自動 invoke|session_?start|UserPromptSubmit|Stop hook|hard blocker/gi

/** 技能說明裡的宣稱:{ chains: ['/x', …] 被誰串接, periodic: ['quarterly', …] 定期 / 自動字樣 }。純函式。 */
export function skillClaims(description) {
  const text = String(description ?? '')
  const chains = []
  const rest = text.replace(CHAIN_CLAIM, (_, tail) => {
    for (const match of tail.matchAll(/\/([a-z][a-z0-9-]+)/g)) chains.push(match[1])
    return ' '
  })
  // 否定句不是宣稱:「DO NOT auto-invoke」「禁 auto-invoke」「不要自動觸發」(前 12 字內有否定詞就跳過)
  const negated = (index) => /(?:\bnot|\bnever|\bno|禁|不要|不得|不會|勿)\s*\S{0,6}\s*$/i.test(rest.slice(Math.max(0, index - 12), index))
  const periodic = [...new Set([...rest.matchAll(PERIODIC_CLAIM)].filter((match) => !negated(match.index)).map((match) => match[0].toLowerCase()))]
  return { chains: [...new Set(chains)], periodic }
}

/**
 * frontmatter 的 description。單行照讀;YAML 區塊寫法(`description: >` / `|`,接著縮排的幾行)把縮排行接起來讀 ——
 * 2026-12-07 規格核對 gates N2:舊版只讀第一行,多行說明被讀成「>」= 沒有宣稱 → 假綠。讀不到回 null。
 */
export function skillDescription(skillMarkdown) {
  const front = /^---\n([\s\S]*?)\n---/.exec(String(skillMarkdown ?? ''))
  const rows = front?.[1].split('\n') ?? []
  const index = rows.findIndex((row) => row.startsWith('description:'))
  if (index < 0) return null
  const value = rows[index].slice('description:'.length).trim()
  if (!/^[>|][-+]?$/.test(value)) return value
  const block = []
  for (const row of rows.slice(index + 1)) { if (!/^\s+\S/.test(row)) break; block.push(row.trim()) }
  return block.length ? block.join(' ') : null
}

/**
 * 這段程式碼(已剔註解)有沒有「叫」這個技能:`/<skill>`(前面不是字、斜線、點、連字號 —— 排除 `skills/<skill>` 這種路徑),
 * 或指向它的 `skills/<skill>/SKILL.md`。
 */
export function mentionsSkill(code, skill) {
  const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![\\w/.-])/${escaped}(?![\\w-])|skills/${escaped}/SKILL\\.md`).test(String(code ?? ''))
}

/** shell / js 原始碼剔整行註解(`#` 或 `//` 開頭),留下會執行或會印出來的行。 */
export function stripCommentOnlyLines(text) {
  return String(text ?? '').split('\n').filter((line) => !/^\s*(?:#|\/\/|\*|\/\*)/.test(line)).join('\n')
}

const idKind = (id) => String(id).split(':')[0]
const hasText = (value, min) => typeof value === 'string' && value.trim().length >= min

/** reason 與 trigger 相容嗎:在 REASON_TRIGGERS 裡,而且 T4 改排程必須寫得出 PR 預算為什麼裝不下(postSubmitWhy)。 */
export function isCompatible(row) {
  if (!REASON_TRIGGERS[row?.reason]?.includes(row?.trigger)) return false
  return !(row.reason === 'T4' && row.trigger === 'scheduled' && !hasText(row.postSubmitWhy, 10))
}

/** 單列的格式(不看接線):audit-failure-class-coverage.mjs 與本檔判定共用。回傳錯誤字串陣列。 */
export function validateDefenseRow(row) {
  const errors = []
  if (!row || typeof row !== 'object' || Array.isArray(row)) return ['(壞列):每一列必須是 object']
  const tag = typeof row.id === 'string' && row.id ? row.id : '(沒有 id)'
  if (typeof row.id !== 'string' || !KINDS.includes(idKind(row.id)) || !row.id.includes(':')) {
    errors.push(`${tag}:id 必須是 <${KINDS.join('|')}>:<名稱>`)
  }
  if (!TRIGGERS.includes(row.trigger)) errors.push(`${tag}:trigger「${row.trigger}」不在 ${TRIGGERS.join(' / ')}`)
  if (!REASONS.includes(row.reason)) errors.push(`${tag}:reason「${row.reason}」不在 ${REASONS.join(' / ')}(決策表 T1–T5,或 user 主動叫的 service)`)
  if (!(typeof row.retire === 'string' && row.retire.trim().length >= 10)) errors.push(`${tag}:retire(退場條件)必須是一段寫得出條件的文字(≥ 10 字)`)
  if (row.costSeconds !== undefined && !(typeof row.costSeconds === 'number' && row.costSeconds >= 0)) {
    errors.push(`${tag}:costSeconds 必須是 ≥ 0 的數字`)
  }
  if (['skill', 'release-step'].includes(idKind(row.id)) || /^check:knowledge-prune\//.test(String(row.id))) {
    if (typeof row.costSeconds !== 'number') errors.push(`${tag}:costSeconds 必填(這一類機器讀不出成本)`)
  }
  if (REASONS.includes(row.reason) && TRIGGERS.includes(row.trigger)) {
    const compatible = isCompatible(row)
    if (!compatible && !(typeof row.deviation === 'string' && row.deviation.trim().length >= 20)) {
      errors.push(row.reason === 'T4' && row.trigger === 'scheduled'
        ? `${tag}:T4 改排程跑必須寫 postSubmitWhy(PR 預算為什麼裝不下);不是預算理由就是暫時偏離,寫 deviation 並進凍結名單`
        : `${tag}:reason ${row.reason} 與 trigger ${row.trigger} 不相容(${row.reason} 只能是 ${REASON_TRIGGERS[row.reason].join(' / ')});真的暫時偏離要寫 deviation(≥ 20 字,含何時歸位),並進凍結名單`)
    }
    // 相容卻帶 deviation:只在「宣稱的觸發算不到接線」時合法(例:確定性指令的參數在任何執行面都沒人跑)—— 那由 judgeDefenses 判
  }
  if (row.implementedBy !== undefined && !(Array.isArray(row.implementedBy) && row.implementedBy.every((item) => typeof item === 'string' && item))) {
    errors.push(`${tag}:implementedBy 必須是路徑字串陣列`)
  }
  // 這道防線抓哪幾類失效(G8;classes[].id)。類別存不存在、每一類有沒有會紅的防線由 lib/failure-class-coverage.mjs 判
  if (row.catches !== undefined && !(Array.isArray(row.catches) && row.catches.length > 0 && row.catches.every((item) => typeof item === 'string' && item.trim()))) {
    errors.push(`${tag}:catches 必須是非空的失效類別 id 陣列`)
  }
  // 人為觸發的到期條件(T1「需要人看由機器偵測提出」;判定 = scripts/lib/defense-health.mjs dueHumanReviews)。
  // 三種寫法(rule-placement.md「觸發層級」落地「人為觸發的到期條件」):
  //   added / changed —— 自己的路徑條件;chained —— 跟著 parent 那一列(parent 是人為觸發就沿用它的路徑條件,是機械觸發就跟著它跑);
  //   requested —— 只給 user 主動叫的服務(on-demand / service):觸發是對話裡的要求,沒有檔案改動可偵測,出處要是它自己檔裡寫著「何時叫」的那一句。
  // 路徑存在、出處那一句真的在那個檔裡、parent 存在、出處是自己的檔,由呼叫端(gate-reachability)讀檔驗。
  if (row.humanDue !== undefined) {
    const due = row.humanDue
    const strings = (value) => Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && item.trim() && !item.includes('..'))
    if (!['human', 'on-demand'].includes(row.trigger)) errors.push(`${tag}:humanDue 只給人為觸發(human)/ user 主動叫(on-demand)的列`)
    if (!due || typeof due !== 'object' || Array.isArray(due)) errors.push(`${tag}:humanDue 必須是 object`)
    else {
      if (!HUMAN_DUE_WHEN.includes(due.when)) errors.push(`${tag}:humanDue.when 必須是 added(只算新增的檔)/ changed / chained(跟著 parent)/ requested(只在 user 要求時)`)
      if (['added', 'changed'].includes(due.when)) {
        if (!strings(due.paths)) errors.push(`${tag}:humanDue.paths 必須是非空的路徑前綴陣列`)
        if (due.endsWith !== undefined && !strings(due.endsWith)) errors.push(`${tag}:humanDue.endsWith 必須是非空的副檔名陣列`)
      } else if (due.paths !== undefined || due.endsWith !== undefined) {
        errors.push(`${tag}:humanDue.when = ${due.when} 不得另寫 paths / endsWith(條件不是自己的路徑;要路徑條件就寫 added / changed)`)
      }
      // newFolder: true —— 新增的檔要落在 origin/main 還沒有的資料夾才算(例:新元件;把既有規格拆成兩檔不算,BL-460)
      if (due.newFolder !== undefined && (due.newFolder !== true || due.when !== 'added')) errors.push(`${tag}:humanDue.newFolder 只能是 true,而且只給 when = added(新增的檔所在資料夾在 origin/main 還沒有才算)`)
      if (due.when === 'chained' && !hasText(due.parent, 3)) errors.push(`${tag}:humanDue.when = chained 要寫 parent(清單裡那一列的 id,例 skill:component-quality-gate)`)
      if (due.when !== 'chained' && due.parent !== undefined) errors.push(`${tag}:humanDue.parent 只給 when = chained`)
      // runBy: 'ai' —— 路徑條件成立時由 AI 跑(例:改治理 canonical 檔之後的唯讀審查),防線健康印「該跑」、不印「該由人看」
      //(user 2026-12-07「確保不需要我看的就不要給我看」;0.1.0-beta.161 trig2c,canonical-reviewer)。只給 added / changed,
      // 出處要是自己檔裡寫著「何時跑」的那一句(呼叫端驗)
      if (due.runBy !== undefined && (due.runBy !== 'ai' || !['added', 'changed'].includes(due.when))) {
        errors.push(`${tag}:humanDue.runBy 只能是 'ai',而且只給 when = added / changed(chained 本來就是 AI 跑、requested 不列到期)`)
      }
      if (due.when === 'requested' && !(row.trigger === 'on-demand' && row.reason === 'service')) {
        errors.push(`${tag}:humanDue.when = requested 只給 user 主動叫的服務(trigger on-demand + reason service)—— 人為觸發(T1)的列是防線,到期要由機器偵測(rule-placement.md「觸發層級」T1)`)
      }
      if (!hasText(due.source?.file, 3) || !hasText(due.source?.quote, 8)) errors.push(`${tag}:humanDue.source 要寫 { file, quote } —— 寫著「什麼時候該跑」的那一句(逐字)`)
    }
  }
  return errors
}

/** humanDue.when 的四種值(見 validateRow 註解)。 */
export const HUMAN_DUE_WHEN = ['added', 'changed', 'chained', 'requested']
/** humanDue.when = chained 時 parent 可以是哪些觸發:人為觸發(沿用它的路徑條件)或機械觸發(跟著它跑)。on-demand 的 parent 自己就只在被叫時跑,不算到期條件。 */
export const HUMAN_DUE_CHAIN_PARENT_TRIGGERS = ['human', 'ai-mechanical', 'pr-ci', 'scheduled', 'release']

/** 清單列自己的檔(技能 → canonical SKILL.md、workflow → .github/workflows/<檔>);其他種類 = null。 */
export function defenseRowOwnFile(id) {
  const skill = /^skill:([a-z0-9-]+)$/.exec(String(id))
  if (skill) return `packages/design-system/ds-canonical/skills/${skill[1]}/SKILL.md`
  const workflow = /^workflow:([A-Za-z0-9._-]+\.ya?ml)$/.exec(String(id))
  if (workflow) return `.github/workflows/${workflow[1]}`
  return null
}

const TRIGGER_LANE = { 'pr-ci': 'pr', scheduled: 'scheduled', release: 'release' }

/**
 * 整份清單對實際的判定(純函式;接線由呼叫端算好注入)。
 *
 * @param {object} input
 * @param {object[]} input.rows                    failure-class-registry.json 的 defenses
 * @param {string[]} input.inventory               實際存在的防線 id(呼叫端從 workflows / 技能 / 計畫 / 維度 / 發版步驟列出)
 * @param {Record<string,string[]>} input.workflowEvents   workflow 檔名 → on: 事件
 * @param {Record<string,{claims:{chains:string[],periodic:string[]}, triggers:string[], chainParents:Record<string,boolean>}>} input.skills
 *        技能名 → 說明宣稱 / 算得到的機械觸發點 / 被點名的上層是否真的提到它
 * @param {Record<string,{probe:string, lanes:{pr:boolean,scheduled:boolean,release:boolean}}>} input.checks
 *        check id → 這條指令實際被哪幾條執行面跑到(knowledge-prune 維度沒有指令,不在這裡)
 * @param {(path:string)=>{pr:boolean,scheduled:boolean,release:boolean}|null} input.reachOf
 *        implementedBy 路徑 → 被哪幾條執行面跑到;null = 不認得這個路徑
 * @param {boolean} input.knowledgePruneTriggered knowledge-prune 自己有沒有算得到機械觸發(它的維度宣告 ai-mechanical 時要成立)
 * @param {string[]|null} input.requiredPrWorkflows PR 必過的 workflow 檔名(release-workflow.json automation.ciWorkflow);null = 全部當必過
 * @returns {{ errors: string[], deviations: string[] }}
 *
 * deviation 兩種:(1) reason 與 trigger 不相容(暫時偏離決策表);(2) 相容、但宣稱的觸發算不到接線(例:計畫指令的參數在任何執行面都沒人跑)。
 * 兩種都進凍結名單。(2) 的列一旦算得到接線 → 紅「已歸位,拿掉 deviation」,名單跟著縮。
 */
export function judgeDefenses({ rows = [], inventory = [], workflowEvents = {}, skills = {}, checks = {}, reachOf = () => null, knowledgePruneTriggered = false, requiredPrWorkflows = null, hooks = {}, annotationFlows = {} } = {}) {
  const errors = []
  const deviations = []
  const seen = new Set()
  const actual = new Set(inventory)
  for (const row of rows) {
    const rowErrors = validateDefenseRow(row)
    errors.push(...rowErrors)
    const id = row?.id
    if (typeof id !== 'string') continue
    if (seen.has(id)) { errors.push(`${id}:清單裡重複`); continue }
    seen.add(id)
    if (!actual.has(id)) { errors.push(`${id}:清單有、實際沒有(刪除 / 改名沒同步清單)`); continue }
    if (typeof row.deviation === 'string' && !isCompatible(row)) deviations.push(id)
    if (rowErrors.length) continue
    // 相容的列帶 deviation:接線錯誤先收在這一列自己的清單,最後才決定是「偏離(收進凍結名單)」還是「已歸位(紅)」
    const wiredDeviation = typeof row.deviation === 'string' && isCompatible(row)
    if (wiredDeviation && row.deviation.trim().length < 20) errors.push(`${id}:deviation 必須寫得出原因與何時歸位(≥ 20 字)`)
    const before = errors.length
    // 「性質變了、該換層」(G8 第 3 點)不是接線偏離:帶 deviation 的列也照樣紅,不收進凍結名單(2026-12-07 規格核對必修 2:
    // 原本跟接線錯誤一起被下面的 wiredDeviation 收成「仍偏離」,protection:* 的指令搬進 PR 也不紅)
    const changed = []
    const [kind, name] = [idKind(id), id.slice(id.indexOf(':') + 1)]
    if (kind === 'workflow') {
      const requiredOnPr = !Array.isArray(requiredPrWorkflows) || requiredPrWorkflows.includes(name)
      const note = annotationFlows[name]
      const expected = expectedWorkflowTriggers(workflowEvents[name] || [], { requiredOnPr, annotationOnly: Array.isArray(note) && !note.length })
      if (row.trigger === 'pr-note' && note?.length) errors.push(`${id}:不配 pr-note:${note.join(';')}`)
      if (!expected.includes(row.trigger)) {
        errors.push(`${id}:清單寫 ${row.trigger},workflow 的 on:(${(workflowEvents[name] || []).join(', ') || '讀不到'}${requiredOnPr || !(workflowEvents[name] || []).some((event) => /^pull_request|^merge_group$/.test(event)) ? '' : ';有 PR 事件、但不是 PR 必過的那支'})算出來只能是 ${expected.join(' / ') || '(無)'} —— 改了觸發沒同步清單`)
      }
    } else if (kind === 'skill') {
      const skill = skills[name] || { claims: { chains: [], periodic: [] }, triggers: [], chainParents: {} }
      if (!['human', 'ai-mechanical', 'on-demand'].includes(row.trigger)) {
        errors.push(`${id}:技能本身只能是 human / ai-mechanical / on-demand;它裡面的確定性檢查各自一列(check:…)`)
      }
      if (row.trigger === 'ai-mechanical' && !skill.triggers.length) {
        errors.push(`${id}:宣稱 ai-mechanical,但算不到任何機械觸發(已註冊 hook 或 release:status 的程式碼沒有叫 /${name})—— 靠 AI 記得不算`)
      }
      if (skill.claims.periodic.length && row.trigger !== 'ai-mechanical') {
        errors.push(`${id}:說明宣稱定期 / 自動(${skill.claims.periodic.join('、')}),清單卻是 ${row.trigger} —— 補機械觸發,或把說明改成實話`)
      }
      for (const parent of skill.claims.chains) {
        if (!skill.chainParents[parent]) errors.push(`${id}:說明寫被 /${parent} 串接,但 ${parent} 的 SKILL.md 沒有提到 ${name}(串接不存在,或上層技能不存在)`)
      }
      // 反方向(清單說 user 叫才跑、hook 卻提到它)不判:技能的「觸發」只算得到「程式碼裡提到 /<技能>」,2026-12-07 實測 4 筆
      //(_code_quality.sh、inject_pending_self_audit.sh、_story_compile_drift.sh、check_story_invariants.sh)全是訊息裡的指向文字、不是叫它跑 ——
      // 拿「提到」當「呼叫」去指控是 M37;要判得先有「叫它跑」的機器可讀寫法。
    } else if (WIRED_BY_IMPLEMENTERS.has(kind)) {
      const lane = TRIGGER_LANE[row.trigger]
      const command = checks[id]
      if (kind !== 'check' && !lane) errors.push(`${id}:${kind} 只能宣告 pr-ci / scheduled / release(由 implementedBy 驗接線),實得 ${row.trigger}`)
      if (command && !lane) {
        errors.push(`${id}:確定性指令不得只住在技能裡(${row.trigger})—— 進 PR CI / 發版步驟 / 排程(rule-placement.md 觸發層級補充 1)`)
      }
      if (lane) {
        const targets = row.implementedBy?.length ? row.implementedBy.map((path) => ({ path, reach: reachOf(path) })) : (command ? [{ path: command.probe, reach: command.lanes }] : [])
        if (!targets.length) errors.push(`${id}:宣稱 ${row.trigger},但沒有指令可驗 —— 寫 implementedBy(哪幾支腳本守這一項)`)
        for (const { path, reach } of targets) {
          if (!reach) errors.push(`${id}:implementedBy 的 ${path} 不存在或認不得`)
          else if (!reach[lane]) errors.push(`${id}:宣稱 ${row.trigger},但 ${lane === 'pr' ? 'PR workflow(不含 hook)' : lane === 'scheduled' ? '排程 workflow / 夜間 harness' : '發版 workflow / release-orchestrator'} 跑不到 ${path}`)
        }
        // 反方向(G8 第 3 點「性質變了、該換層沒人判」):宣稱排程 / 發版,PR 必過的那支卻已經每個 PR 都跑**同一條指令(連參數)** ——
        // 搬進 PR 之後清單沒跟著改(postSubmitWhy「PR 裝不下」不再成立)。只認帶參數的整條指令:只寫腳本路徑時,PR 可達常常是它的測試
        // spawn / import 它(2026-12-07 實測 release-orchestrator.mjs),不代表這一項檢查在 PR 上跑,拿來指控是 M37。
        const exact = targets.filter(({ path }) => /\s/.test(path) || (command && path === command.probe && command.exact))
        if (lane !== 'pr' && exact.length && exact.length === targets.length && exact.every(({ reach }) => reach?.pr)) {
          changed.push(`${id}:宣稱 ${row.trigger},但 PR 必過的 workflow 已經每個 PR 都跑 ${targets.map(({ path }) => path).join('、')} —— 性質變了:改 pr-ci(T4),拿掉 postSubmitWhy${typeof row.deviation === 'string' ? ' 與 deviation' : ''}`)
        }
      }
      if (!command && row.trigger === 'ai-mechanical' && !knowledgePruneTriggered) {
        errors.push(`${id}:宣稱 ai-mechanical,但 knowledge-prune 本身算不到機械觸發`)
      }
    } else if (kind === 'release-step' && row.trigger !== 'release') {
      errors.push(`${id}:發版步驟只能是 release`)
    } else if (kind === 'hook') {
      // 宣告 vs 實際(registrations.json 的 outputMode / 掛的事件 + 清單的 hookCiCopies / hookActionGuards),G8 第 3 點:
      // 會擋又有 CI 那一份 → 它是那份 PR 檢查的寫入當下加速器(T4,rule-placement.md 觸發層級補充 2),只能宣告 pr-ci;
      // 會擋、宣告成動作守門 → 沒有 CI 那一份,不得宣告 pr-ci;不會擋 → 宣告 pr-ci 要寫 implementedBy 且 PR workflow 跑得到。
      const fact = hooks[name]
      if (!fact) errors.push(`${id}:不是已註冊的 hook(registrations.json 沒有它)`)
      else if (fact.ciCopy && row.trigger !== 'pr-ci') changed.push(`${id}:會擋且有 CI 那一份(hookCiCopies),只能宣告 pr-ci(T4 的寫入當下加速器),實得 ${row.trigger} —— 性質變了沒同步`)
      else if (fact.guard && row.trigger === 'pr-ci') errors.push(`${id}:宣告成動作 / 寫入當下守門(hookActionGuards),沒有 CI 那一份,不得宣告 pr-ci`)
      else if (!fact.blocking && row.trigger === 'pr-ci') {
        const targets = (row.implementedBy || []).map((path) => ({ path, reach: reachOf(path) }))
        if (!targets.length) errors.push(`${id}:不會擋的 hook 宣告 pr-ci 要寫 implementedBy(PR 上守同一件事的那一支)`)
        for (const { path, reach } of targets) if (!reach?.pr) errors.push(`${id}:implementedBy 的 ${path} PR workflow(不含 hook)跑不到`)
      } else if (fact.blocking && !fact.ciCopy && !fact.guard) errors.push(`${id}:會擋卻既沒有 CI 那一份也沒宣告動作守門`)
    }
    if (wiredDeviation) {
      if (errors.length === before) errors.push(`${id}:宣稱的觸發已算得到接線,不該再帶 deviation —— 已歸位,拿掉它,凍結名單會跟著縮`)
      else { errors.length = before; deviations.push(id) }
    }
    errors.push(...changed)
  }
  for (const id of inventory) if (!seen.has(id)) errors.push(`${id}:實際有、清單沒有(新增沒有照決策表登記)`)
  return { errors, deviations: deviations.sort() }
}

/** 名單棘輪(與 gate-reachability 其他三份清單同一套):現況比凍結名單多 = 紅;少了 = 提醒重記。 */
export function ratchet(current, frozen) {
  const recorded = Array.isArray(frozen) ? frozen : []
  return { added: current.filter((item) => !recorded.includes(item)), fixed: recorded.filter((item) => !current.includes(item)) }
}
