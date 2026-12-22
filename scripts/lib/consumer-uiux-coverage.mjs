/**
 * 出貨給產品的 UI/UX 檢查覆蓋表 —— 判定與產生的唯一實作(純函式 + 讀檔;BL-717)。
 *
 * 讀者:scripts/gates/static/consumer-uiux-coverage-invariant.mjs(PR CI 閘;`--table` / `--json` / `--gaps` 是同一份計算的產生器出口)。
 * 表(手寫的那一半)= scripts/data/consumer-uiux-coverage.json:一列 = 一條根不變式(同族收斂,不是一條規格一列),
 *   寫它的產品端防線(出貨 hook 規則、governance:check 規則、範本 verify:consumer 步驟、DS 開發提醒、元件本身、failure-class-registry 兜底)
 *   與沒防線的那一塊交給誰(待辦編號或理由)。算出來的那一半(每一族管哪些規格條文、哪些元件規格、在範例與範本出現幾次、缺口排序)
 *   每次由本檔從 repo 現算,不進版控(進版控 = 每改一句 spec 都要重生一次表)。
 *
 * 規格條文怎麼切(機械,不手挑):
 *   packages/design-system/src/**\/*.spec.md 的每個標題段(scripts/lib/implements-trace.mjs 的 ruleUnits,與「規則出處」反方向同一份單位)
 *   → 段內逐句(unitSentences = sentence-segments.mjs splitSentences)→ 有規範字眼(NORMATIVE)、句尾不是問號(QUESTION)的句子 = 一條規格條文。
 *   段名是出處 / 世界級對照 / 變更紀錄 / 範例說明這類(META_HEADING)整段不算條文 —— 它們不規定產品畫面。
 * 每條歸哪一族(機械,表裡的 claim 寫判準):族的 claim 有 files / headings / sentences 三種正規式,任一命中且沒命中 exclude 就歸它;
 *   可以同時歸好幾族。標 fallback 的族(元件自己做對、不影響產品畫面)只收「沒有任何非 fallback 族收」的條文。
 * 一條都沒有族收 → 紅並指名(新規格條文沒對應防線也沒標理由)。族收了 = 對到那一族的防線或那一族寫明的缺口理由。
 *
 * 防線怎麼判觸發與判法(由種類與實際接線算,不手寫):
 *   hook      出貨 hook(fork/manifest.json 的 hooks 有它 = 寫入當下;ciReplay 也有它、而且範本 PR CI 真的跑 verify:consumer → governance:check = PR CI 重播);判法 = 看文字。
 *             ref = 「檔名#規則標記」,標記要逐字出現在出貨的 hook 檔(規則被拿掉或改名 → 紅)
 *   gov       消費端 governance-check.mjs 自己的規則 id;PR CI;看文字
 *   step      範本 package.json verify:consumer 串到的 npm script(typecheck / audit:a11y …);PR CI(要範本 audit.yml 真的跑 npm run verify:consumer,TEMPLATE_AUDIT);判法寫在表(text / measure)
 *   devwarn   DS 開發提醒代號(packages/design-system/src/lib/dev-warnings.ts DS_DEV_WARNINGS;範本 audit:a11y 的開發模式建置收);PR CI;執行時判(只看入口頁)
 *   ds-api    元件本身(用元件就拿到);每次渲染 —— 產品只能經覆寫 / 手刻破壞,那一半歸 param-size-bypass、component-selection 兩族
 *   registry  failure-class-registry.json 的類別兜底(讀它的 classes 與 defenses[].catches 的 trigger);只當兜底紀錄讀,**不算**產品端自動防線
 *             (registry 的 hook 列是 DS 自己 CI 的那一份;產品端的 hook 要另以 hook 種類列出,才會驗到出貨清單)
 * 「自動」= 寫入當下 / PR CI / 每次渲染;只在 user 叫的不算自動(rule-placement.md「觸發層級」:user 叫才跑的服務是產出、不是防線)。
 * 防線管哪些規格(covers):表裡寫了照寫(["*"] = 全族);hook 沒寫就由出貨 hook 原文引用的 *.spec.md 檔名算(粗估);其他種類沒寫 = 全族。
 *   族裡沒有任何自動防線管的規格(undefended)列在表上;有這種規格的族必寫缺口。
 *
 *   兜底族的 claim 不收引用字眼(spec.md / 規格 / SSOT / 待辦編號 / commit / PR):產品規則常引別份規格,引用不等於「是 DS 自己的寫法」;
 *   ds-builtin 另 exclude 明寫給產品的句子(產品不要 / 產品自己 / 使用端 …),沒有主族收就紅,逼主族補句型(0.1.0-beta.168 規格核對必修 1)。
 * 錨點(anchors,anchorProblems):已判過的條文(file + 逐字片段)該歸 / 不得歸哪一族;正規式改動把它拉回錯的族、或規格改了找不到那一句 → 紅。
 * 每道防線三欄(defenseCost / defenseCatches / defenseEscapes,表與 --json 都印):花費只讀紀錄、不現場計時 —— 寫入當下的 hook = 表 costs.hooks 的單次耗時
 *   (沒記 → 紅),PR CI 那一半 = 合回點帳本(LEDGER)costs.prCi.job 那個 job 的分鐘中位(同一串 verify:consumer 各道共用;帳本沒有 → 印量不到),
 *   元件本身 = 渲染時、不另花;抓到真問題 / 漏擋讀 consumer-exemptions.mjs 的帳,沒收到印「沒收到」、不寫 0;收據壞、BL-711 結了還沒收到 → 紅。
 * 族的狀態:covered(有自動防線、沒有缺口)/ partial(有自動防線,也有缺口或沒防線管的規格)/ none(沒有自動防線,必有缺口)/ not-product(理由:不影響產品畫面)。
 * 缺口(gaps)每筆寫 what、item(未結待辦編號,可為陣列)或 reason、defended(none / partial);item 指到已結 / 不存在的項 → 紅(表沒跟上)。
 * 缺口排序(rankGaps)= 每一塊缺口的 screenProbe 在「產品畫面代理語料」出現的次數(曝露量:可能出這個錯的地方幾處,不是違規數;
 *   語料 = DS 範例 *.stories.tsx 扣 anatomy / principles / 探索稿 + apps 與範本 apps 的 tsx / css,產品 repo 不在本機)
 *   × 權重(GAP_WEIGHT:none 1、partial 0.5 —— 0.5 是本表的約定,AI 推導,只決定排序、不決定紅綠)。
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { load as loadYaml } from 'js-yaml'
import { npmRunChain } from './registry-install-verification.mjs'
import { UNDEFINED_UTILITY_CHECK, readConsumerLedger } from './consumer-exemptions.mjs'
import { discoverRuleFiles, ruleUnits, unitSentences } from './implements-trace.mjs'

export const DATA_PATH = 'scripts/data/consumer-uiux-coverage.json'
export const SPEC_ROOT = 'packages/design-system/src'
export const FORK_MANIFEST = 'packages/design-system/ds-canonical/fork/manifest.json'
export const FORK_HOOKS_DIR = 'packages/design-system/ds-canonical/fork'
export const CONSUMER_GOVERNANCE_CHECK = 'packages/design-system/ds-canonical/fork/consumer/governance-check.mjs'
export const TEMPLATE_PACKAGE = 'template/ds-product-template/package.json'
/** 範本的 PR CI:verify:consumer 串了某一步 ≠ PR CI 會跑它,要這份 workflow 真的跑 npm run verify:consumer 才算(meta-patterns M37)。 */
export const TEMPLATE_AUDIT = 'template/ds-product-template/.github/workflows/audit.yml'
export const DEV_WARNINGS = 'packages/design-system/src/lib/dev-warnings.ts'
export const REGISTRY = 'packages/design-system/ds-canonical/references/failure-class-registry.json'
export const BACKLOG = 'governance/backlog/items.json'
/** 合回點帳本:每個合回點 CI 各 job 的分鐘數(ciCost.after.jobs),PR CI 那幾種防線的花費從這裡取中位。 */
export const LEDGER = 'governance/merge-points/ledger.json'
/** 「抓到真問題」的讀數來源 = 產品回傳的收據(BL-711);一份都沒有印「沒收到」,那一項結了還沒收到 → 紅。 */
export const CATCH_SOURCE_ITEM = 'BL-711'
export const CATCH_PENDING = `沒收到(等 ${CATCH_SOURCE_ITEM} 的產品收據)`
export const RENDER_COST = '渲染時、不另花'

/** 規範字眼:有這些字的句子才算「規定」(描述性的句子不算條文)。上下限寫法(最多 / 至少 / ≤ / ≥ …)也是規定 —— 「每個操作區最多一個」沒有「必 / 禁」也要切得出來。 */
export const NORMATIVE = /必|禁|一律|不得|不准|不可|不要|只能|只准|只用|永遠|恆|一定|固定|應該|改用|不用|最多|至少|上限|下限|不超過|不少於|≤|≥|must|never|always|MUST|NEVER|❌/
/** 整段不算條文的段名(出處、世界級對照、變更紀錄、範例 / story 的說明、被引用清單)。 */
export const META_HEADING = /^(?:相關|世界級|標竿|來源|來由|出處|變更紀錄|版本紀錄|歷史|沿革|機械強制|被引用|參考|References|Benchmark|為何無)|story|Story|stories|Stories/
/** 問句不是規定(決策紀錄裡引的 user 問句、「這裡要不要分隔線?」這類自問):句尾(去掉收尾引號 / 括號)是問號的句子不算條文。 */
export const QUESTION = /[？?][」』)）*\s]*$/

const ALLOWED_KINDS = new Set(['hook', 'gov', 'step', 'devwarn', 'ds-api', 'registry'])
const AUTOMATIC_TRIGGERS = new Set(['write-time', 'pr-ci', 'render'])
const OPEN_STATUSES = new Set(['open', 'in-progress', 'blocked'])
/** 缺口權重:這塊完全沒有自動防線 1、有一部分寫法擋得到 0.5(本表的約定,AI 推導;只決定排序,不決定紅綠)。 */
export const GAP_WEIGHT = { none: 1, partial: 0.5 }

const re = (source, where) => {
  try { return new RegExp(source, 'u') } catch (error) { throw new Error(`${where}:正規式寫錯(${source}):${error.message}`) }
}

/**
 * 規格條文(純函式):讀全部 spec.md 的標題段,切句,留有規範字眼的句子。
 * @param {(path: string) => string|null} read
 * @param {string[]} specFiles  repo 相對路徑
 * @returns {{ file: string, heading: string, sentence: string }[]}
 */
export function extractClauses(read, specFiles) {
  const { units } = ruleUnits(specFiles.map((file) => ({ file })), read, new Set(), new Set())
  const out = []
  for (const unit of units) {
    if (unit.kind !== 'heading') continue
    const heading = unit.ref.slice(unit.file.length + 1)
    if (META_HEADING.test(heading)) continue
    for (const sentence of unitSentences(unit.own)) if (NORMATIVE.test(sentence) && !QUESTION.test(sentence)) out.push({ file: unit.file, heading, sentence })
  }
  return out
}

/** spec.md 的清單(由目錄算,同 implements-trace discoverRuleFiles 的 *.spec.md 那一族)。 */
export function specFilesOf(root) {
  return discoverRuleFiles(root).filter((entry) => !entry.section).map((entry) => entry.file).filter((file) => file.startsWith(`${SPEC_ROOT}/`) && file.endsWith('.spec.md'))
}

/** 族的 claim 編成判定函式(files / headings / sentences 任一命中、exclude 都沒命中)。 */
export function compileClaim(family) {
  const claim = family.claim ?? {}
  const where = `族 ${family.id} 的 claim`
  const files = (claim.files ?? []).map((s) => re(s, where))
  const headings = (claim.headings ?? []).map((s) => re(s, where))
  const sentences = (claim.sentences ?? []).map((s) => re(s, where))
  const exclude = (claim.exclude ?? []).map((s) => re(s, where))
  return (clause) => {
    if (exclude.some((r) => r.test(clause.sentence))) return false
    return files.some((r) => r.test(clause.file)) || headings.some((r) => r.test(clause.heading)) || sentences.some((r) => r.test(clause.sentence))
  }
}

/**
 * 每條條文歸哪幾族(純函式)。fallback 族只收沒有非 fallback 族收的條文。
 * @returns {{ assigned: Map<number, string[]>, unclaimed: number[] }}  key = 條文在 clauses 的索引
 */
export function classify(clauses, families) {
  const primary = families.filter((f) => !f.fallback).map((f) => ({ id: f.id, test: compileClaim(f) }))
  const fallback = families.filter((f) => f.fallback).map((f) => ({ id: f.id, test: compileClaim(f) }))
  const assigned = new Map()
  const unclaimed = []
  clauses.forEach((clause, index) => {
    let ids = primary.filter((f) => f.test(clause)).map((f) => f.id)
    if (!ids.length) ids = fallback.filter((f) => f.test(clause)).map((f) => f.id)
    if (ids.length) assigned.set(index, ids)
    else unclaimed.push(index)
  })
  return { assigned, unclaimed }
}

// 兩份盤點只共用來源解析。寫入觸發、實際重播和 PR 判定仍分別計算。
export function shippedHooks(manifest) {
  const hooks = new Map()
  // 以出貨的檔名認(entry.file;下一行也照它讀出貨檔)。REPLACE 類的 sourceHook 是被取代的 DS hook 名,與出貨檔名不同
  // (check_fork_product_quality.sh 取代 check_substantive_edit_approval_preflight.sh)—— 用 sourceHook 當鍵會認不到出貨檔、也讀不到它(0.1.0-beta.168 hook 包核對必修 2)
  const note = (entry, key) => {
    const name = String(entry?.file ?? entry?.sourceHook ?? '').replace(/^hooks\//, '')
    if (!name) return
    const row = hooks.get(name) ?? { native: false, replay: false, text: null }
    row[key] = true
    hooks.set(name, row)
  }
  for (const list of Object.values(manifest?.hooks ?? {})) for (const entry of list ?? []) note(entry, 'native')
  for (const entry of manifest?.ciReplay ?? []) note(entry, 'replay')
  return hooks
}

// 只承認直接串接的步驟。註解、echo 或失敗後仍繼續的指令不證明有驗到。
export function verifyStepsOf(pkg) {
  const scripts = pkg?.scripts
  const name = 'verify:consumer'
  const body = scripts?.[name]
  if (typeof body !== 'string') return []
  const single = /^npm run (?:--silent )?([A-Za-z0-9:._-]+)$/.exec(body.trim())?.[1]
  const steps = single && single !== name ? [single] : npmRunChain(scripts, name) ?? []
  return [...new Set(steps)]
}

// 範本 PR 必跑的直接入口。只認無條件或靜態可知會跑的條件，不能從指令字樣推定實際執行。
function prRunsVerify(source) {
  const workflow = loadYaml(source ?? '')
  const on = workflow?.on
  const pr = Array.isArray(on) ? on.includes('pull_request') : on === 'pull_request' || Object.hasOwn(on ?? {}, 'pull_request')
  if (!pr) return false
  const event = on.pull_request
  if (event != null) {
    if (typeof event !== 'object' || Array.isArray(event) || Object.keys(event).some(key => key !== 'branches')) return false
    const branches = event.branches
    if (branches !== undefined && (!Array.isArray(branches) || branches.some(b => String(b).startsWith('!')) ||
        !branches.some(b => ['main', '*', '**'].includes(b)))) return false
  }
  function enabled(item) {
    if (!item || ![undefined, false].includes(item['continue-on-error'])) return false
    if (item.if === undefined) return true
    const condition = String(item.if).trim().replace(/^\${\{\s*(.*?)\s*\}\}$/, '$1')
    return /^(?:true|always\(\)|success\(\))$/i.test(condition)
  }
  return Object.values(workflow.jobs ?? {}).some((job) =>
    enabled(job) && job.needs === undefined && Array.isArray(job.steps) && job.steps.some((step) =>
      enabled(step) && typeof step?.run === 'string' && /^npm[ \t]+run[ \t]+verify:consumer(?:[ \t]+#.*)?$/.test(step.run.trim())))
}

/**
 * 產品端防線的環境(讀檔;純函式的輸入)。
 * @returns {{ hooks: Map<string, { native: boolean, replay: boolean, text: string|null }>, govText: string, verifySteps: Set<string>, stepScripts: Record<string,string>, devWarnings: Set<string>, registry: object, backlog: Map<string, string>, consumer?: object }}  root 有給才讀產品收據
 */
export function readEnvironment(read, root) {
  const manifest = JSON.parse(read(FORK_MANIFEST) ?? '{}')
  const hooks = shippedHooks(manifest)
  for (const [name, row] of hooks) row.text = read(`${FORK_HOOKS_DIR}/hooks/${name}`)
  const pkg = JSON.parse(read(TEMPLATE_PACKAGE) ?? '{}')
  const stepScripts = pkg.scripts ?? {}
  const verifySteps = new Set(verifyStepsOf(pkg))
  const ciRunsVerify = prRunsVerify(read(TEMPLATE_AUDIT))
  const devText = read(DEV_WARNINGS) ?? ''
  const devWarnings = new Set([...devText.matchAll(/^\s*'([a-z0-9-]+\/[a-z0-9-]+)':\s*\{\s*kind:/gm)].map((m) => m[1]))
  const registry = JSON.parse(read(REGISTRY) ?? '{}')
  const items = JSON.parse(read(BACKLOG) ?? '{"items":[]}')
  const backlog = new Map((items.items ?? items).map((item) => [item.id, item.status]))
  return { hooks, govText: read(CONSUMER_GOVERNANCE_CHECK) ?? '', verifySteps, ciRunsVerify, stepScripts, devWarnings, registry, backlog, ciJobs: ciJobMinutes(read(LEDGER)), consumer: root ? readConsumerLedger(root) : undefined }
}

/** 合回點帳本各 CI job 的分鐘數中位(純函式):Map<job, { median, n }>;帳本讀不到或不是 JSON → 空(花費欄印量不到,不是 0)。 */
export function ciJobMinutes(ledgerText) {
  let ledger
  try { ledger = JSON.parse(ledgerText ?? '') } catch { return new Map() }
  const samples = new Map()
  for (const merge of ledger?.merges ?? []) {
    for (const [job, minutes] of Object.entries(merge?.ciCost?.after?.jobs ?? {})) {
      if (typeof minutes !== 'number' || !Number.isFinite(minutes)) continue
      if (!samples.has(job)) samples.set(job, [])
      samples.get(job).push(minutes)
    }
  }
  const out = new Map()
  for (const [job, list] of samples) {
    const sorted = [...list].sort((a, b) => a - b)
    const mid = sorted.length >> 1
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
    out.set(job, { median: Math.round(median * 100) / 100, n: sorted.length })
  }
  return out
}

/**
 * 一道防線的花費(純函式;只讀紀錄,不現場計時 —— 結果與機器快慢無關):
 *   ds-api = 渲染時、不另花;registry = 不算防線;寫入當下的 hook = 表 costs.hooks 記的單次耗時(沒記 → null,judgeTable 紅);
 *   PR CI 那一半(hook 重播 / gov / step / devwarn)= 帳本 costs.prCi.job 那個 job 的分鐘中位(同一串 verify:consumer 跑一次、各道共用;帳本沒有 → 印量不到)。
 */
export function defenseCost(defense, triggers, env, costs = {}) {
  if (defense.kind === 'ds-api') return RENDER_COST
  if (defense.kind === 'registry') return '不算防線(兜底紀錄)'
  const parts = []
  if (triggers.includes('write-time')) {
    const record = costs.hooks?.[splitHookRef(defense.writeHook ?? defense.ref).file]
    if (!record || typeof record.ms !== 'number') return null
    parts.push(`寫入當下每次約 ${record.ms} 毫秒`)
  }
  if (triggers.includes('pr-ci')) {
    const job = costs.prCi?.job
    const stat = job ? env.ciJobs?.get(job) : null
    parts.push(stat ? `PR CI 併在同一次 verify:consumer(約 ${stat.median} 分,DS CI ${job} 中位、${stat.n} 個合回點,含安裝)` : `PR CI:量不到(${LEDGER} 沒有 ${job ?? '(表沒寫 costs.prCi.job)'} 的紀錄)`)
  }
  return parts.length ? parts.join(';') : '沒有自動觸發,不計'
}

/** 一道防線在產品帳上的名字:hook = 檔名(帳只到整支,分不到規則標記);gov = 規則 id 與它在 blockedByCheck 的鍵;其他 = ref。 */
export function ledgerNames(defense) {
  if (defense.kind === 'hook') return [splitHookRef(defense.ref).file]
  if (defense.kind === 'gov') return [defense.ref, ...(defense.ref === 'GOV-UNDEFINED-UTILITY-001' ? [UNDEFINED_UTILITY_CHECK] : [])]
  return [defense.ref, ...(defense.writeHook ? [splitHookRef(defense.writeHook).file] : [])]
}

/** 一道防線抓到真問題的紀錄(consumer = readConsumerLedger 的結果):沒收據印「沒收到」、收據量不到印量不到,都不寫 0(work-process「量不到 ≠ 通過」)。 */
export function defenseCatches(defense, consumer) {
  if (defense.kind === 'registry') return '不算防線(兜底紀錄)'
  const ledger = consumer?.ledger
  if (ledger?.status !== 'received') return CATCH_PENDING
  const rows = ledgerNames(defense).map((name) => ledger.checks[name]).filter(Boolean)
  const row = rows.find((r) => r.blocked) ?? rows[0]
  if (!row) return '量不到(收據沒有這一道的讀數)'
  const blocked = row.blocked ? `擋 ${row.blocked.cells} 格 ${row.blocked.lines} 行(${row.blockedMeasuredIn} 份收據)` : '擋了幾次沒量到'
  return `${blocked};豁免 ${row.exempted} 處(誤擋候選)`
}

/** 一道防線漏擋幾次:事後找到、本來該它擋的漂移(來源只有分流紀錄的 escapedDrift);沒有判過的紀錄印「沒收到」。 */
export function defenseEscapes(defense, consumer) {
  if (defense.kind === 'registry') return '不算防線(兜底紀錄)'
  const escaped = consumer?.ledger?.escaped
  if (!escaped?.judged) return ESCAPE_PENDING
  return `漏 ${ledgerNames(defense).reduce((n, name) => n + (escaped.byCheck[name] ?? 0), 0)} 次`
}
export const ESCAPE_PENDING = '沒收到(沒有判過 escapedDrift 的分流紀錄)'

/** 一道防線管哪些規格(covers):寫了就照寫的('*' = 全族);hook 沒寫 → 由出貨 hook 原文引用的 *.spec.md 檔名算;其他種類沒寫 = 全族。 */
export function defenseCovers(defense, env) {
  if (Array.isArray(defense.covers) && defense.covers.length) return defense.covers
  if (defense.kind === 'hook') {
    const row = env.hooks.get(splitHookRef(defense.ref).file)
    return [...new Set([...String(row?.text ?? '').matchAll(/([A-Za-z0-9_-]+)\.spec\.md/g)].map((m) => m[1]))]
  }
  return ['*']
}
/** hook 的 ref = 「檔名#規則標記」;標記本身可以含 #(例 `# C24`),只切第一個 #。 */
export function splitHookRef(ref) {
  const text = String(ref ?? '')
  const at = text.indexOf('#')
  return at < 0 ? { file: text, marker: '' } : { file: text.slice(0, at), marker: text.slice(at + 1) }
}
const specName = (file) => file.split('/').pop().replace(/\.spec\.md$/, '')

/**
 * 一道防線的觸發與判法(由種類與實際接線算;純函式)。回 { triggers, judge, problem|null }。
 * triggers ⊆ write-time / pr-ci / render / on-demand / ai-mechanical / scheduled / release。
 */
export function resolveDefense(defense, env) {
  const kind = defense.kind
  if (!ALLOWED_KINDS.has(kind)) return { triggers: [], judge: null, problem: `種類 ${kind} 不認得(只收 ${[...ALLOWED_KINDS].join(' / ')})` }
  if (kind === 'ds-api') return { triggers: ['render'], judge: 'built-in', problem: String(defense.ref ?? '').trim() ? null : 'ds-api 要在 ref 寫元件怎麼自己做對' }
  if (kind === 'hook') {
    const { file, marker } = splitHookRef(defense.ref)
    const row = env.hooks.get(file)
    if (!row) return { triggers: [], judge: 'text', problem: `hook ${file} 不在出貨清單(${FORK_MANIFEST} hooks / ciReplay)` }
    if (row.text === null) return { triggers: [], judge: 'text', problem: `hook ${file} 出貨檔讀不到(${FORK_HOOKS_DIR}/hooks/${file})` }
    if (marker && !row.text.includes(marker)) return { triggers: [], judge: 'text', problem: `出貨 hook ${file} 裡找不到規則標記「${marker}」(規則被拿掉或改名,表沒跟上)` }
    const replayed = row.replay && env.ciRunsVerify && env.verifySteps.has('governance:check')
    return { triggers: [...(row.native ? ['write-time'] : []), ...(replayed ? ['pr-ci'] : [])], judge: 'text', problem: null }
  }
  const noCi = `${TEMPLATE_AUDIT} 無法確認 PR CI 必跑 npm run verify:consumer，請核對觸發事件、job 與步驟的條件及指令`
  if (kind === 'gov') {
    if (!env.govText.includes(`'${defense.ref}'`) && !env.govText.includes(`"${defense.ref}"`)) return { triggers: [], judge: 'text', problem: `規則 ${defense.ref} 不在 ${CONSUMER_GOVERNANCE_CHECK}` }
    if (!env.verifySteps.has('governance:check')) return { triggers: [], judge: 'text', problem: `${TEMPLATE_PACKAGE} 的 verify:consumer 沒有串 governance:check` }
    if (!env.ciRunsVerify) return { triggers: [], judge: 'text', problem: noCi }
    return { triggers: ['pr-ci'], judge: 'text', problem: null }
  }
  if (kind === 'step') {
    // One rule can share a batch CLI and a native single-file check. A CI
    // replay of the shell wrapper never substitutes for the actual batch step.
    const triggers = []
    const judge = defense.judge ?? null
    if (defense.writeHook !== undefined) {
      const native = resolveDefense({ kind: 'hook', ref: defense.writeHook }, env)
      if (!native.triggers.includes('write-time')) {
        return { triggers, judge, problem: native.problem ?? `hook ${defense.writeHook} 未接到寫入事件` }
      }
      triggers.push('write-time')
    }
    if (!env.verifySteps.has(defense.ref)) return { triggers, judge, problem: `${TEMPLATE_PACKAGE} 的 verify:consumer 沒有串 npm run ${defense.ref}` }
    if (!['text', 'measure'].includes(judge)) return { triggers, judge: null, problem: `step ${defense.ref} 要寫 judge(text / measure)` }
    if (!env.ciRunsVerify) return { triggers, judge, problem: noCi }
    return { triggers: [...triggers, 'pr-ci'], judge, problem: null }
  }
  if (kind === 'devwarn') {
    if (!env.devWarnings.has(defense.ref)) return { triggers: [], judge: 'runtime', problem: `開發提醒代號 ${defense.ref} 不在 ${DEV_WARNINGS} DS_DEV_WARNINGS` }
    if (!env.verifySteps.has('audit:a11y')) return { triggers: [], judge: 'runtime', problem: `${TEMPLATE_PACKAGE} 的 verify:consumer 沒有串 audit:a11y(開發提醒由它收)` }
    if (!env.ciRunsVerify) return { triggers: [], judge: 'runtime', problem: noCi }
    return { triggers: ['pr-ci'], judge: 'runtime', problem: null }
  }
  // registry:類別在才算;觸發 = registry 記的抓它的防線(defenses[].catches)的 trigger。只當「兜底紀錄」讀,不算產品端的自動防線
  // (registry 的 hook 列是 DS 自己 CI 的那一份;產品端的 hook 要另以 kind: hook 列出,才會驗到出貨清單)
  const cls = (env.registry.classes ?? []).find((c) => c.id === defense.ref)
  if (!cls) return { triggers: [], judge: 'judgment', problem: `${REGISTRY} classes 沒有 ${defense.ref}` }
  const catching = (env.registry.defenses ?? []).filter((d) => (d.catches ?? []).includes(defense.ref))
  const triggers = [...new Set(catching.map((d) => (d.trigger === 'human' ? 'on-demand' : d.trigger)))]
  return { triggers, judge: cls.status === 'judgment' ? 'judgment' : 'text', problem: null, registryStatus: cls.status, catchers: catching.map((d) => `${d.id}(${d.trigger})`) }
}

/**
 * 整張表的判定(純函式)。
 * @returns {{ problems: string[], families: object[], unclaimed: number, clauses: number }}
 */
export function judgeTable({ table, clauses, env }) {
  const problems = []
  const families = table.families ?? []
  const ids = new Set()
  for (const family of families) {
    if (!family.id || ids.has(family.id)) problems.push(`族 id 缺或重複:${family.id}`)
    ids.add(family.id)
    for (const key of ['dimension', 'invariant']) if (!String(family[key] ?? '').trim()) problems.push(`族 ${family.id} 缺 ${key}`)
    for (const probe of [family.screenProbe, family.probeFiles, ...(family.gaps ?? []).flatMap((g) => [g.screenProbe, g.probeFiles])].filter(Boolean)) {
      try { new RegExp(probe, 'gu') } catch (error) { problems.push(`族 ${family.id} 的 screenProbe 寫錯(${probe}):${error.message}`) }
    }
  }
  let classified
  try { classified = classify(clauses, families) } catch (error) { return { problems: [...problems, error.message], families: [], unclaimed: 0, clauses: clauses.length } }
  const byFamily = new Map(families.map((f) => [f.id, []]))
  for (const [index, list] of classified.assigned) for (const id of list) byFamily.get(id).push(clauses[index])
  for (const index of classified.unclaimed) {
    const c = clauses[index]
    problems.push(`規格條文沒有族收(沒對應防線也沒標理由):${c.file}#${c.heading} 「${clip(c.sentence, 80)}」—— 在 ${DATA_PATH} 擴一族的 claim,或新開一族寫防線 / 缺口`)
  }
  problems.push(...anchorProblems(table.anchors ?? [], clauses, classified.assigned, ids))
  const catchStatus = env.backlog.get(CATCH_SOURCE_ITEM)
  if (catchStatus && !OPEN_STATUSES.has(catchStatus) && env.consumer?.ledger?.status !== 'received') problems.push(`${CATCH_SOURCE_ITEM} 已結(${catchStatus}),「抓到真問題」這一欄還標「${CATCH_PENDING}」—— 收到產品收據才能結`)
  for (const problem of env.consumer?.problems ?? []) problems.push(`產品回傳的紀錄讀不進來:${problem}`)
  if (!String(table.costs?.prCi?.job ?? '').trim()) problems.push(`${DATA_PATH} 沒寫 costs.prCi.job(PR CI 那幾種防線的花費取帳本哪一個 job)`)
  const out = []
  for (const family of families) {
    const resolved = (family.defenses ?? []).map((defense) => {
      const r = resolveDefense(defense, env)
      return { ...defense, ...r, covers: defenseCovers(defense, env), cost: defenseCost(defense, r.triggers, env, table.costs), catches: defenseCatches(defense, env.consumer), escapes: defenseEscapes(defense, env.consumer) }
    })
    for (const d of resolved) if (d.problem) problems.push(`族 ${family.id} 的防線 ${d.kind}:${d.ref ?? ''}:${d.problem}`)
    for (const d of resolved) if (d.cost === null) problems.push(`族 ${family.id} 的防線 ${d.kind}:${d.ref ?? ''}:沒有花費紀錄(${DATA_PATH} costs.hooks 缺 ${splitHookRef(d.ref).file} 的單次耗時)`)
    const automatic = resolved.filter((d) => d.kind !== 'registry' && !d.problem && d.triggers.some((t) => AUTOMATIC_TRIGGERS.has(t)))
    const gaps = family.gaps ?? []
    for (const gap of gaps) {
      const label = `族 ${family.id} 的缺口「${clip(gap.what ?? '', 30)}」`
      if (!String(gap.what ?? '').trim()) problems.push(`族 ${family.id} 有一筆缺口沒寫 what`)
      if (!['none', 'partial'].includes(gap.defended)) problems.push(`${label} 的 defended 要寫 none(這塊完全沒有自動防線)或 partial(有一部分寫法擋得到)`)
      const items = [gap.item].flat().filter(Boolean)
      if (!items.length && !String(gap.reason ?? '').trim()) problems.push(`${label} 沒寫 item(待辦編號)也沒寫 reason`)
      for (const item of items) {
        const status = env.backlog.get(item)
        if (!status) problems.push(`${label} 指到 ${item},待辦正本沒有這一項`)
        else if (!OPEN_STATUSES.has(status)) problems.push(`${label} 指到 ${item}(${status}):那一項已結,表沒跟上 —— 把它補上的防線寫進 defenses、拿掉這筆缺口(或改指仍未結的項)`)
      }
    }
    const members = [...new Set(byFamily.get(family.id).map((c) => c.file))].sort()
    const coveredNames = new Set(automatic.flatMap((d) => d.covers))
    const undefended = family.notProduct !== undefined || coveredNames.has('*') ? [] : members.filter((m) => !coveredNames.has(specName(m)))
    let status
    if (family.notProduct !== undefined) {
      status = 'not-product'
      if (!String(family.notProduct).trim()) problems.push(`族 ${family.id} 的 notProduct 要寫理由`)
    } else if (!automatic.length) {
      status = 'none'
      if (!gaps.length) problems.push(`族 ${family.id} 沒有任何自動的產品端防線(寫入當下 / PR CI / 元件本身),也沒寫缺口 —— 寫缺口交給誰(待辦編號)或理由`)
    } else {
      status = gaps.length || undefended.length ? 'partial' : 'covered'
      if (undefended.length && !gaps.length) problems.push(`族 ${family.id} 有 ${undefended.length} 份規格沒有任何自動防線管(${undefended.map(specName).slice(0, 8).join(', ')}${undefended.length > 8 ? ' …' : ''}),也沒寫缺口`)
    }
    out.push({ ...family, status, defensesResolved: resolved, clauseCount: byFamily.get(family.id).length, members, undefended })
  }
  // 漏擋指到表上沒有的檢查('none' = 沒有任何一道管)也要看得到,不默默丟掉
  const known = new Set(families.flatMap((f) => (f.defenses ?? []).filter((d) => d.kind !== 'registry').flatMap(ledgerNames)))
  const escapedElsewhere = Object.entries(env.consumer?.ledger?.escaped?.byCheck ?? {}).filter(([name]) => !known.has(name))
  return { problems, families: out, unclaimed: classified.unclaimed.length, clauses: clauses.length, escapedElsewhere }
}

/**
 * 錨點(純函式):表 anchors[] 每筆 = 一條已知的規格句(file + includes 逐字片段)該歸哪一族(in)、不得歸哪幾族(notIn)。
 * 擋的是「正規式改寬 / 改窄把已判過的條文拉回錯的族」(錨例:引用別份規格的產品規則被 not-product 的引用字眼吸走、"invariant" 標題吸進 variant 族)。
 * 找不到那一句 → 紅(規格改了要跟著換錨點,不默默失效)。
 */
export function anchorProblems(anchors, clauses, assigned, familyIds) {
  const problems = []
  for (const anchor of anchors) {
    const label = `錨點「${clip(anchor.includes, 30)}」(${String(anchor.file ?? '').split('/').pop()})`
    for (const id of [anchor.in, ...(anchor.notIn ?? [])].filter(Boolean)) if (!familyIds.has(id)) problems.push(`${label} 寫的族 ${id} 不在表上`)
    const hits = []
    clauses.forEach((c, i) => { if (c.file === anchor.file && c.sentence.includes(anchor.includes)) hits.push(i) })
    if (!hits.length) { problems.push(`${label} 在規格條文裡找不到 —— 規格改了就換一句錨點(${DATA_PATH} anchors)`); continue }
    for (const i of hits) {
      const got = assigned.get(i) ?? []
      if (anchor.in && !got.includes(anchor.in)) problems.push(`${label} 要歸 ${anchor.in},現在歸 ${got.join(', ') || '(沒有族)'} —— ${anchor.why ?? ''}`)
      for (const id of anchor.notIn ?? []) if (got.includes(id)) problems.push(`${label} 不得歸 ${id}(現在歸 ${got.join(', ')})—— ${anchor.why ?? ''}`)
    }
  }
  return problems
}

/** 產品畫面代理語料:DS 範例(扣 anatomy / principles / 探索稿)+ 範本與 apps 的 tsx / css(產品 repo 不在本機)。 */
export function screenCorpus(root) {
  const files = []
  const walk = (dir) => {
    let entries
    try { entries = readdirSync(join(root, dir), { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) continue
      const rel = `${dir}/${entry.name}`
      if (entry.isDirectory()) walk(rel)
      else files.push(rel)
    }
  }
  walk(SPEC_ROOT)
  walk('apps')
  walk('template/ds-product-template/apps')
  return files.filter((f) => {
    if (f.startsWith('apps/_probe')) return false
    if (f.startsWith(`${SPEC_ROOT}/`)) return /\.stories\.tsx$/.test(f) && !/\.(?:anatomy|principles|v\d+)\.stories\.tsx$/.test(f) && !f.includes('/explorations/')
    return /\.(?:tsx|css)$/.test(f)
  }).sort()
}

/**
 * 缺口排序(純函式):每一塊缺口 = 它的 screenProbe(沒寫用族的)在語料出現的次數 × 權重(none 1 / partial 0.5),大的先。
 * probe 數的是「可能出這個錯的地方有幾處」(曝露量),不是違規數;probeFiles(檔名正規式,沒寫 = 全部語料)限定只數哪種檔(例 .css 那幾塊只數 .css)。
 * @param {object[]} judged  judgeTable 的 families
 * @param {{ file: string, text: string }[]} corpus
 */
export function rankGaps(judged, corpus) {
  const rows = []
  for (const family of judged) {
    if (family.status === 'not-product') continue
    for (const gap of family.gaps ?? []) {
      const probe = gap.screenProbe ?? family.screenProbe
      const occurrences = probe ? countMatches(probe, corpus, gap.probeFiles ?? family.probeFiles) : 0
      const weight = GAP_WEIGHT[gap.defended] ?? 0
      rows.push({ family: family.id, invariant: family.invariant, dimension: family.dimension, gap, items: [gap.item].flat().filter(Boolean), occurrences, weight, score: occurrences * weight })
    }
  }
  return rows.sort((a, b) => b.score - a.score || a.family.localeCompare(b.family))
}
/** probe 在語料出現的次數;files = 檔名正規式(沒給 = 全部)。 */
export function countMatches(probe, corpus, files) {
  const re = new RegExp(probe, 'gu')
  const only = files ? new RegExp(files, 'u') : null
  let n = 0
  for (const { file, text } of corpus) if (!only || only.test(file)) n += (String(text).match(re) ?? []).length
  return n
}

const TRIGGER_LABEL = { 'write-time': '寫入當下', 'pr-ci': 'PR CI', render: '元件本身', 'on-demand': '只在 user 叫', 'ai-mechanical': 'AI(機械觸發)', scheduled: '排程', release: '發版' }
const JUDGE_LABEL = { text: '看文字', measure: '量數字', runtime: '執行時判(只看入口頁)', judgment: '要判斷', 'built-in': '元件給' }
const STATUS_LABEL = { covered: '有自動防線', partial: '部分(有缺口)', none: '沒有自動防線', 'not-product': '不影響產品畫面' }
export const clip = (text, n) => { const s = String(text ?? '').replace(/\s+/g, ' '); return s.length > n ? `${s.slice(0, n)}…` : s }
export const triggerLabel = (t) => TRIGGER_LABEL[t] ?? t
export const judgeLabel = (j) => JUDGE_LABEL[j] ?? j ?? '?'
export const statusLabel = (s) => STATUS_LABEL[s] ?? s
const cell = (text) => String(text ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')

/** 覆蓋表(markdown;產生器輸出)。occurrences = Map<族 id, 次數>。 */
export function formatTable(result, occurrences) {
  const lines = [
    '# 出貨給產品的 UI/UX 檢查覆蓋表',
    '',
    `產生:\`node scripts/gates/static/consumer-uiux-coverage-invariant.mjs --table\`(手寫的那一半 = ${DATA_PATH})。`,
    `規格條文 ${result.clauses} 條(${SPEC_ROOT}/**/*.spec.md 標題段裡有規範字眼的句子),沒有族收 ${result.unclaimed} 條;根不變式 ${result.families.length} 族。`,
    '觸發:寫入當下 = 出貨 hook 原生事件;PR CI = 範本 verify:consumer(governance:check 重播 / typecheck / audit:a11y …);元件本身 = 用元件就拿到;只在 user 叫 = 不算自動。',
    '',
    `花費、抓到真問題、漏擋逐道對齊「產品端防線」那一格(同一順序,以 <br> 分行):花費只讀紀錄(hook = 表 costs.hooks 的單次耗時;PR CI = ${LEDGER} 的 job 分鐘中位;元件本身 = ${RENDER_COST});抓到真問題讀產品回傳的收據(hook 的數字是整支、不分規則),漏擋讀分流紀錄的 escapedDrift;沒收到印「沒收到」、不印 0。`,
    ...((result.escapedElsewhere ?? []).length ? [`漏擋但表上沒有那一道(none = 沒有任何檢查管):${result.escapedElsewhere.map(([name, n]) => `${name} ×${n}`).join('、')}`] : []),
    '',
    '| 族 | 面向 | 根不變式 | 狀態 | 產品端防線(觸發 / 判法) | 花費(逐道) | 抓到真問題(逐道) | 漏擋(逐道) | 兜底紀錄(failure-class-registry) | 缺口交給 | 條文數 | 管的規格數 | 沒有自動防線管的規格 | 畫面代理次數 |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ]
  for (const f of result.families) {
    const own = f.defensesResolved.filter((d) => d.kind !== 'registry')
    const none = f.notProduct !== undefined ? '沒有產品端防線(不影響產品畫面)' : '沒有產品端防線'
    const defenses = own.map((d) => `${d.kind}:${d.ref ?? '-'}(${d.triggers.map(triggerLabel).join('+') || '無'} / ${judgeLabel(d.judge)})`).join('<br>') || '—'
    const costs = own.map((d) => d.cost ?? '沒有花費紀錄').join('<br>') || none
    const catches = own.map((d) => d.catches).join('<br>') || none
    const escapes = own.map((d) => d.escapes).join('<br>') || none
    const registry = f.defensesResolved.filter((d) => d.kind === 'registry').map((d) => `${d.ref}:${d.registryStatus ?? '?'}(${(d.catchers ?? []).join(', ')})`).join('<br>') || '—'
    const gaps = f.notProduct !== undefined ? clip(f.notProduct, 80) : ((f.gaps ?? []).map((g) => `${[g.item].flat().filter(Boolean).join('+') || '理由'}:${clip(g.what, 60)}`).join('<br>') || '—')
    const undefended = f.undefended.map((m) => m.split('/').pop().replace(/\.spec\.md$/, '')).join(', ')
    lines.push(`| ${f.id} | ${f.dimension} | ${cell(f.invariant)} | ${statusLabel(f.status)} | ${cell(defenses)} | ${cell(costs)} | ${cell(catches)} | ${cell(escapes)} | ${cell(registry)} | ${cell(gaps)} | ${f.clauseCount} | ${f.members.length} | ${cell(clip(undefended, 300)) || '—'} | ${occurrences.get(f.id) ?? 0} |`)
  }
  return lines.join('\n')
}

/** 缺口排序(markdown)。 */
export function formatGaps(ranked, limit, inProgress = new Set()) {
  const lines = ['| 名次 | 族 | 缺口 | 交給 | 防線現況 | 畫面代理次數 | 權重 | 分數 |', '|---|---|---|---|---|---|---|---|']
  ranked.slice(0, limit).forEach((row, i) => {
    const owner = row.items.length ? row.items.map((id) => (inProgress.has(id) ? `${id}(進行中)` : id)).join(', ') : `未開項:${clip(row.gap.reason ?? '', 40)}`
    lines.push(`| ${i + 1} | ${row.family} | ${cell(clip(row.gap.what, 90))} | ${cell(owner)} | ${row.gap.defended === 'none' ? '完全沒有' : '部分擋得到'} | ${row.occurrences} | ${row.weight} | ${row.score} |`)
  })
  return lines.join('\n')
}

/** repo 讀檔器(相對路徑;讀不到回 null)。 */
export const repoReader = (root) => (path) => {
  const full = join(root, path)
  return existsSync(full) ? readFileSync(full, 'utf8') : null
}
