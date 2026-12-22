// 升版逐條交代(`qijenchen-ds-codemod account`)—— 帳本裡「使用端要做的事」(changes)每一條,產品都要有結果:
// 已改 / 不適用(寫理由)/ 待辦編號。錨例:0.1.0-beta.162 的 item-anatomy.list-row-rules 逐條寫了要怎麼改,
// 產品升到 0.1.0-beta.167 都沒做,也沒有任何紀錄。
//
// 只問人要看的:先把機器答得出來的自動判掉(每一條都印理由,可以回頭核對)——
//   clear    產品沒有用到:掃描 0 處、或這一條講的 DS 名稱產品都沒有匯入、或條目自己寫明不用改
//   checked  不合會被產品自己的檢查擋下(typecheck / governance:check / lint:imports / audit:a11y),綠了就是做了
//   其餘      = 要交代(預設 pending)。讀不出來的一律要交代,不猜成不適用。
// 「沒有用到」要看過整個產品才能說:給了 --source 而還有畫面、樣式或用到 DS 的檔沒看(unseen)→ 那幾條標成沒看完、
// 報告寫看了哪些與還剩哪些,紀錄不寫、結束碼 1(先前的紀錄原封不動)。不帶 --source 就是整個產品。
// 結果記在產品既有的待辦檔 governance/backlog/items.json 頂層 dsUpgrade(只留最近一次升級;舊的看 git),不另建登記簿。
// 擋:governance-check.mjs 的 GOV-DS-UPGRADE-001 / 002(只讀這份紀錄,不重算)。格式與流程的唯一住處:
// governance/consumer-governance.md「Accounting for an upgrade」。
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import ts from 'typescript'
import { compareUtf8Bytes, writeAtomicFile } from '../shared/safe-filesystem.mjs'
import { compareVersions } from '../changes/ledger.mjs'
import { CodemodInstrumentError, DS_PACKAGE_NAME, planCodemod, readInstalledLedger, scanSourceFiles } from './index.mjs'

export const ACCOUNT_PATH = 'governance/backlog/items.json'
export const ACCOUNT_OUTCOMES = Object.freeze(['changed', 'not-applicable', 'backlog', 'pending'])

function fail(message) {
  throw new Error(`design-system upgrade accounting blocked:${message}`)
}

// ── DS 有哪些名字、產品匯入了哪些 ─────────────────────────────────────────────────
const EXPORTED = /^export\s+(?:declare\s+)?(?:async\s+)?(?:function|const|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm
const EXPORT_LIST = /^export\s+(?:type\s+)?\{([^}]*)\}/gm

/** DS 原始碼匯出的名字 → 所在資料夾(相對套件根)。只用來判斷「這個字是不是 DS 的名字」。 */
export function dsExportedNames(packageRoot) {
  const names = new Map()
  const add = (name, dir) => { if (!names.has(name)) names.set(name, new Set()); names.get(name).add(dir) }
  const walk = (dir) => {
    let entries
    try { entries = readdirSync(join(packageRoot, dir), { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      if (entry.isDirectory()) walk(`${dir}/${entry.name}`)
      else if (/\.tsx?$/.test(entry.name) && !/\.(?:stories|test|spec)\.tsx?$/.test(entry.name)) {
        const text = readFileSync(join(packageRoot, dir, entry.name), 'utf8')
        for (const m of text.matchAll(EXPORTED)) add(m[1], dir)
        for (const m of text.matchAll(EXPORT_LIST)) for (const part of m[1].split(',')) {
          const name = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop().trim()
          if (/^[A-Za-z_$][\w$]*$/.test(name) && name !== 'default') add(name, dir)
        }
      }
    }
  }
  walk('src')
  return names
}

/** 產品從 DS 匯入的名字 → [{ path, line }](具名匯入、轉出口、namespace 的屬性存取)。 */
export function consumerDsImports({ root, paths }) {
  const used = new Map()
  for (const path of paths) {
    if (!/\.[cm]?[jt]sx?$/.test(path)) continue
    const text = readFileSync(join(root, path), 'utf8')
    if (!text.includes(DS_PACKAGE_NAME)) continue
    const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, false, /x$/.test(path) ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const add = (name, position) => {
      if (!used.has(name)) used.set(name, [])
      used.get(name).push({ path, line: source.getLineAndCharacterOfPosition(position).line + 1 })
    }
    const namespaces = new Set()
    for (const statement of source.statements) {
      if (!(ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) || !statement.moduleSpecifier?.text?.startsWith(DS_PACKAGE_NAME)) continue
      const bindings = ts.isImportDeclaration(statement) ? statement.importClause?.namedBindings : statement.exportClause
      if (bindings && ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text)
      else for (const item of bindings?.elements ?? []) add((item.propertyName ?? item.name).text, item.pos + 1)
    }
    if (!namespaces.size) continue
    const visit = (node) => {
      if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && namespaces.has(node.expression.text)) add(node.name.text, node.name.end - node.name.text.length)
      else if (ts.isQualifiedName(node) && ts.isIdentifier(node.left) && namespaces.has(node.left.text)) add(node.right.text, node.right.end - node.right.text.length)
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return used
}

/** 這次沒看、但可能用到 DS 的檔(畫面、樣式,或內文提到 DS 套件名)。空的 = 看完整個產品了。 */
export function unseenProductFiles({ root, seen }) {
  const looked = new Set(seen)
  return scanSourceFiles(root, ['.'], { skipLinks: true }).filter((path) => !looked.has(path) && !/(?:^|\/)package\.json$/.test(path)
    && (/\.(?:[jt]sx|css)$/.test(path) || readFileSync(join(root, path), 'utf8').includes(DS_PACKAGE_NAME)))
}

// ── 一條怎麼判 ────────────────────────────────────────────────────────────────────
/** 條目自己寫明不用動手 */
const NO_ACTION = /^(?:[((][^))]*[))])?\s*(?:不用改|不用手改|不用做任何事)|,不用手改|產品端不用改程式/
/** 不合的寫法產品的檢查會擋:target 指名檢查,或做法寫明會擋(「不會擋」「不再被擋」是放寬,不算) */
const CHECK_TARGET = /check_\w+\.(?:sh|py)|governance:check|lint:imports|audit:a11y|verify-registry-install\.mjs|GOV-[A-Z]/
const CHECK_TEXT = /(?<!不|不再)(?:會|都會|才會|照|多|新)(?:被)?擋|擋下(?!時,訊息會指名)|governance:check 會以|治理重播|就放行|同一個判定/
const TYPE_CHANGES = new Set(['removed', 'renamed', 'required', 'narrowed'])
const TYPE_SURFACES = new Set(['export', 'prop', 'type', 'subpath'])
/** 掃描真的看得到使用處的條目(同 renderUpgradeReport 的 findable) */
const SCANNED_SURFACES = new Set(['export', 'subpath', 'token', 'class'])

// `CalendarProps.flush`、`CalendarLabels.toolbar` 講的是 Calendar:產品匯入的是元件,不是它的參數型別。
// 小寫開頭的名字(hook、toast)跟一般英文字分不開,帶大寫或寫成 `toast()` 才算。
const namesIn = (text, known) => [...new Set([...String(text).matchAll(/[A-Za-z_$][\w$]*(\(\))?/g)].flatMap(([raw, call]) => {
  const name = call ? raw.slice(0, -2) : raw
  return /[A-Z]/.test(name) || call ? [name, name.replace(/(?:OwnProps|Props|Labels)$/, '')] : []
}))].filter((name) => known.has(name))

/**
 * 這一條講的 DS 名稱:target 指名的就是它;target 沒指名 → 做法提到的,加上規格所在元件資料夾的全部出口
 * (做法可能只順口提到別的名字,所以兩邊都沒用到才算沒用到)。回 [] = 看不出來。
 */
export function entryNames(entry, known) {
  const fromTarget = namesIn(entry.target, known)
  if (fromTarget.length) return fromTarget
  const dir = /^(src\/(?:components|patterns)\/[^/]+)\//.exec(entry.spec ?? '')?.[1]
  if (!dir) return []
  return [...new Set([...namesIn(entry.do, known), ...[...known].filter(([, dirs]) => dirs.has(dir)).map(([name]) => name)])]
}

/**
 * 一條的處置:{ state: 'clear' | 'checked' | 'ask' | 'unseen', why, sites }。
 * scan = planCodemod 對這一條找到的東西:{ sites, edits, blockers, scanned }。partial = 產品還有沒看的檔:看過的地方沒有 ≠ 沒有用到。
 */
export function classifyEntry(entry, { scan, known, used, partial = false }) {
  const absent = partial ? 'unseen' : 'clear'
  const { sites, edits, blockers, scanned } = scan
  if (edits) return { state: 'ask', why: `還有 ${edits} 處可以自動改:先跑 upgrade`, sites }
  if (blockers.length) return { state: 'ask', why: '升版指令擋下沒改', sites: blockers }
  if (NO_ACTION.test(entry.do)) return { state: 'clear', why: '條目寫明不用改', sites: [] }
  if (scanned && !sites.length) return { state: absent, why: '掃描 0 處', sites: [] }
  const typed = TYPE_CHANGES.has(entry.change) && TYPE_SURFACES.has(entry.surface)
  // 展開帶進來的參數、JS 檔,typecheck 看不到 —— 照樣要人看
  if (typed && !sites.some((s) => s.note.includes('spread') || !/\.tsx?$/.test(s.path))) return { state: 'checked', why: 'typecheck', sites }
  if (['token', 'class'].includes(entry.surface) && TYPE_CHANGES.has(entry.change)) return { state: 'checked', why: 'governance:check(已移除的名字)', sites }
  if (sites.length) return { state: 'ask', why: '有使用處', sites }
  if (entry.surface === 'rule' || entry.surface === 'behavior') {
    if (CHECK_TARGET.test(entry.target) || CHECK_TEXT.test(entry.do)) return { state: 'checked', why: '不合會被產品的檢查擋下', sites: [] }
  }
  const names = entryNames(entry, known)
  if (!names.length) return { state: 'ask', why: '看不出跟哪個元件有關', sites: [] }
  const hit = names.filter((name) => used.has(name))
  if (!hit.length) return { state: absent, why: `沒有匯入 ${names.slice(0, 4).join('、')}${names.length > 4 ? ` 等 ${names.length} 個` : ''}`, sites: [] }
  return { state: 'ask', why: `用到 ${hit.slice(0, 4).join('、')}${hit.length > 4 ? ` 等 ${hit.length} 個` : ''}`, sites: hit.flatMap((name) => used.get(name)) }
}

/** 這次升級跨過的每一條 → 處置(跨多版一次列完)。唯讀。 */
export function planAccounting({ repoRoot = process.cwd(), sourceRoots = ['.'], from, installed = null, readGit } = {}) {
  const root = resolve(repoRoot)
  const pkg = installed ?? readInstalledLedger()
  const proposal = planCodemod({ repoRoot: root, sourceRoots, from, installed: pkg, readGit })
  const known = dsExportedNames(pkg.packageRoot)
  if (!known.size) throw new CodemodInstrumentError(`讀不到已裝 DS 的原始碼匯出(${pkg.packageRoot}/src)`)
  const seen = proposal.inventory.map((row) => row.path)
  const used = consumerDsImports({ root, paths: seen })
  const unseen = proposal.sourceRoots.includes('.') ? [] : unseenProductFiles({ root, seen })
  const mentions = (rule, id) => rule.split(/[:+]/).includes(id)
  const entries = proposal.entries.map((entry) => {
    const component = /^[A-Z][A-Za-z0-9]*\.[A-Za-z_$][\w$]*$/.test(entry.target) && ['prop', 'default'].includes(entry.surface)
    const scan = {
      sites: proposal.sites.filter((s) => s.id === entry.id),
      edits: proposal.files.reduce((n, f) => n + f.edits.filter((e) => mentions(e.rule, entry.id)).length, 0),
      blockers: proposal.blockers.filter((b) => mentions(b.rule, entry.id)).map((b) => ({ ...b, note: b.message })),
      scanned: Boolean(entry.fix) || SCANNED_SURFACES.has(entry.surface) || (component && !/Context(?:Value)?(?:Props)?\./.test(entry.target)),
    }
    return { ...entry, ...classifyEntry(entry, { scan, known, used, partial: unseen.length > 0 }) }
  })
  return { from: proposal.from, to: proposal.to, sourceRoots: proposal.sourceRoots, unseen, entries }
}

// ── 紀錄(governance/backlog/items.json 的 dsUpgrade)────────────────────────────────
const text = (value) => typeof value === 'string' && value.trim().length > 0

/** 一筆答案的問題(null = 合格)。backlogIds = 待辦檔裡的編號。 */
export function answerProblem(answer, backlogIds) {
  if (!ACCOUNT_OUTCOMES.includes(answer?.outcome)) return `outcome 要是 ${ACCOUNT_OUTCOMES.join(' / ')}`
  if (answer.outcome === 'pending') return '還沒交代'
  if (answer.outcome === 'backlog') return backlogIds.has(answer.item) ? null : `item「${answer.item ?? ''}」不在 ${ACCOUNT_PATH} 的 items`
  if (!text(answer.note)) return answer.outcome === 'changed' ? 'note 要寫改在哪(commit、PR 或檔案)' : 'note 要寫為什麼不適用'
  return null
}

/**
 * 這次的紀錄:已經寫過答案的照留(同一條、不論上一份紀錄的範圍),新的補 pending;機器判掉的只記編號。
 */
export function buildAccount(plan, previous) {
  const answers = new Map((previous?.entries ?? []).map((row) => [row.id, row]))
  const ids = (state) => plan.entries.filter((entry) => entry.state === state).map((entry) => entry.id).sort(compareUtf8Bytes)
  return {
    from: plan.from,
    to: plan.to,
    entries: plan.entries.filter((entry) => entry.state === 'ask').map((entry) => answers.get(entry.id) ?? { id: entry.id, outcome: 'pending' }),
    auto: { clear: ids('clear'), checked: ids('checked') },
  }
}

function readBacklog(root) {
  const path = join(root, ACCOUNT_PATH)
  if (!existsSync(path)) return { schemaVersion: 1, items: [] }
  try {
    const document = JSON.parse(readFileSync(path, 'utf8'))
    if (document?.schemaVersion !== 1 || !Array.isArray(document.items)) throw new Error('要是 { schemaVersion: 1, items: [...] }')
    return document
  } catch (error) { return fail(`${ACCOUNT_PATH} 讀不了:${error.message}`) }
}

/** 起點:明給的 --from;沒給就接上一份紀錄的終點。上一份還有沒交代的 → 往回接到那一次的起點,不因為又升一版就不見。 */
function accountFrom(from, previous, installed) {
  if (!previous) return from
  const open = previous.entries.some((row) => row.outcome === 'pending')
  const start = from ?? (previous.to === installed ? previous.from : previous.to)
  return open && compareVersions(previous.from, start) < 0 ? previous.from : start
}

function renderAccount(plan, account, problems) {
  const states = { unseen: '沒看完,還不能說不適用', clear: '自動:不適用', checked: '自動:檢查把關' }
  const unfinished = plan.entries.filter((entry) => entry.state === 'unseen').length
  const lines = [`# DS 升版交代:${plan.from} → ${plan.to}`, '', `共 ${plan.entries.length} 條:要交代 ${account.entries.length}、自動判不適用 ${account.auto.clear.length}、由檢查把關 ${account.auto.checked.length}${plan.unseen.length ? `、沒看完 ${unfinished}` : ''}。`, '']
  if (plan.unseen.length) {
    const areas = new Map()
    for (const path of plan.unseen) { const area = path.split('/').slice(0, -1).slice(0, 2).join('/') || path; areas.set(area, (areas.get(area) ?? 0) + 1) }
    lines.push(`**只看了 ${plan.sourceRoots.join('、')},其餘沒看**:${[...areas].map(([area, count]) => `${area}(${count} 個檔)`).join('、')}。沒看的地方可能用到,所以這次不寫紀錄;拿掉 --source 看整個產品再交代。`, '')
  }
  for (const [state, title] of Object.entries(states)) {
    if (state === 'unseen' && !unfinished) continue
    lines.push(`## ${title}`, '', ...plan.entries.filter((entry) => entry.state === state).map((entry) => `- \`${entry.id}\`:${entry.why}`), '')
  }
  lines.push('## 要交代', '')
  for (const entry of plan.entries.filter((row) => row.state === 'ask')) {
    const problem = problems.get(entry.id)
    lines.push(`### ${problem ? '✗' : '✓'} \`${entry.id}\` ${entry.target}`, '', entry.do, '', `規格:${entry.spec}`, `判斷:${entry.why}${problem ? `;${problem}` : ''}`)
    const files = new Map()
    for (const site of entry.sites) files.set(site.path, [...new Set([...(files.get(site.path) ?? []), site.line])])
    const rows = [...files].map(([path, at]) => `- \`${path}\`:${at.slice(0, 6).join(', ')}${at.length > 6 ? ' …' : ''}`)
    lines.push(...rows.slice(0, 12), ...(rows.length > 12 ? [`- 另外 ${rows.length - 12} 個檔`] : []), '')
  }
  lines.push(plan.unseen.length ? `產品還沒看完,升級還沒完成;${ACCOUNT_PATH} 沒有動。` : problems.size
    ? `還有 ${problems.size} 條沒交代,升級還沒完成。在 ${ACCOUNT_PATH} 的 dsUpgrade.entries 逐條寫 outcome:changed(note 寫改在哪)/ not-applicable(note 寫理由)/ backlog(item 寫待辦編號),再跑一次。`
    : '每一條都交代了。', '')
  return lines.join('\n')
}

/** 規劃 → 更新紀錄(dryRun、或產品沒看完都不寫檔)→ 報告。complete = 看過整個產品,而且每一條都有合格的答案。 */
export function accountUpgrade({ repoRoot = process.cwd(), sourceRoots = ['.'], from = null, installed = null, readGit, dryRun = false } = {}) {
  const root = resolve(repoRoot)
  const pkg = installed ?? readInstalledLedger()
  const document = readBacklog(root)
  const previous = document.dsUpgrade ?? null
  if (previous && (!Array.isArray(previous.entries) || !text(previous.from) || !text(previous.to))) fail(`${ACCOUNT_PATH} 的 dsUpgrade 形狀不對`)
  if (previous && compareVersions(previous.to, pkg.version) > 0) fail(`dsUpgrade 記的是 ${previous.to},比已裝的 ${pkg.version} 還新`)
  const plan = planAccounting({ repoRoot: root, sourceRoots, from: accountFrom(from, previous, pkg.version), installed: pkg, readGit })
  if (plan.from === plan.to) fail(`讀不出升版前的版本(package.json 已經宣告 ${plan.to})—— 請明給 --from <升版前的版本>`)
  const account = buildAccount(plan, previous)
  const backlogIds = new Set(document.items.map((item) => item?.id))
  const problems = new Map(account.entries.map((row) => [row.id, answerProblem(row, backlogIds)]).filter(([, problem]) => problem))
  if (!dryRun && !plan.unseen.length) {
    const path = join(root, ACCOUNT_PATH)
    writeAtomicFile(root, ACCOUNT_PATH, Buffer.from(`${JSON.stringify({ ...document, dsUpgrade: account }, null, 2)}\n`), 'upgrade account', fail, { mode: existsSync(path) ? statSync(path).mode & 0o777 : 0o644 })
  }
  return { plan, account, problems, complete: !plan.unseen.length && problems.size === 0, report: renderAccount(plan, account, problems) }
}
