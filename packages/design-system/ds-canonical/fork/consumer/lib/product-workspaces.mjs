// scripts/lib/product-workspaces.mjs — 產品 repo 的 workspace 版圖(BL-153;2026-12-04 gov3 設計、2026-12-06 cgov 落地)—— 「哪些資料夾是 app、哪些是共用層、誰可以匯入誰」只在這裡判定。
//
// 版圖:
//   · app = apps/<名稱>(package.json workspaces 的 apps/*,照舊)。
//   · 共用層 = packages/<名稱>,必須登記在產品自有的 governance/shared-workspaces.json(形狀見 readSharedWorkspaceRegistry)。
//     登記了至少一個 → workspaces 必須正好是 ['apps/*', 'packages/*'],而且 packages/ 底下每個資料夾都要登記;
//     沒登記(或登記檔不存在)→ workspaces 照舊只能是 ['apps/*']。
//   · 組合殼(BL-422,2026-12-11)= 登記檔可省略的 hosts 列出的 apps/<名稱>:把各 app 組成一個平台的那個 app。殼仍是 app
//     (照舊 vite build、用 app 的豁免額度與 Apps/<名稱>/ story title、workspaces 寫法不受影響),只在匯入邊界多一個角色。
//   · 匯入邊界(判定只在 workspaceImportBlocked):目標是 app 或殼、而且不是自己 → 擋;唯一例外是「匯入端是殼、目標是 app」。
//     也就是:app 不得匯入別的 app 或殼;共用層不得匯入 app 或殼;殼可以匯入 app 與共用層、不得匯入別的殼(先只允許一層組合);
//     任何一方匯入共用層都可以。
//     對照:Turborepo 建議 apps/ 放應用、packages/ 放共用程式(https://turborepo.com/docs/crafting-your-repository/structuring-a-repository);
//     Nx 的 enforce-module-boundaries 以「應用不得被別的專案依賴」為預設邊界(https://nx.dev/features/enforce-module-boundaries),
//     唯一例外是 module federation 的 remote 可以被組合它的 host 載入(enforce-module-boundaries.ts 的 noImportsOfApps 與 appIsMFERemote,
//     https://raw.githubusercontent.com/nrwl/nx/master/packages/eslint-plugin/src/rules/enforce-module-boundaries.ts)—— 本檔的「殼」就是那個 host。
//
// 使用端(都 import 本檔,判定只有這一份):
//   - scripts/governance-check.mjs —— GOV-WORKSPACE-001(版圖)與 GOV-WORKSPACE-BOUNDARY-001(匯入邊界);
//     已安裝的 checker(consumer/governance-check.mjs)同樣 import ./lib/product-workspaces.mjs(scripts/generators/build-fork-governance.mjs 隨 corpus 出貨)。
//   - scripts/consumer-source-harness.mjs —— 受保護的建置 / 型別檢查要看到同一組 workspace。
//   出貨的重播 hook(shell / python)只讀同一份登記檔判斷「這個檔在不在登記過的共用層」(packages/design-system/ds-canonical/
//   hooks/lib/_provider_paths.sh 的 governance_shared_workspace_for_path、block_prototype_imports.py)。兩支各自照本檔的
//   鍵與條目寫法驗形狀(含可省略的 hosts —— 三處要一起改,否則產品一加 hosts,hook 會靜默當成沒有共用層),形狀不對
//   → hook 視同沒有共用層;登記檔壞了由本檔回報、checker 擋下。
//
// 匯入抽取的已知範圍(照實寫):只認寫死字串的 import / export … from / import() / require();以 tsconfig paths 別名、
// 或執行期才算出來的路徑匯入別的 app,本檔看不到。
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join, posix, relative, resolve, sep } from 'node:path'

export const PRODUCT_SHARED_WORKSPACES_PATH = 'governance/shared-workspaces.json'
export const APP_WORKSPACE_PATTERN = 'apps/*'
export const SHARED_WORKSPACE_PATTERN = 'packages/*'
export const SHARED_WORKSPACE_PATH = /^packages\/[a-z0-9][a-z0-9._-]*$/
export const HOST_WORKSPACE_PATH = /^apps\/[a-z0-9][a-z0-9._-]*$/
export const WORKSPACE_BOUNDARY_ESCAPE = '@workspace-boundary-allow:'
// 豁免標記只認註解記號(// /* {/*)後面緊接的 @workspace-boundary-allow: <理由>(與 GOV-DS-WORKAROUND 標記同一個判法,BL-202):
// 註解說明文字或字串裡提到標記名稱都不算豁免。
const WORKSPACE_BOUNDARY_ESCAPE_LINE = /(?:^|[\s{;,)>])(?:\/\/+|\/\*+)[ \t]*@workspace-boundary-allow:[ \t]*(?!\*\/|\}|$)\S/
export const MODULE_SOURCE_EXTENSIONS = Object.freeze(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'])

const safeLstat = (path) => {
  try {
    return lstatSync(path)
  } catch {
    return null
  }
}
const isRealDirectory = (path) => {
  const info = safeLstat(path)
  return Boolean(info && !info.isSymbolicLink() && info.isDirectory())
}
const isRegularFile = (path) => {
  const info = safeLstat(path)
  return Boolean(info && !info.isSymbolicLink() && info.isFile())
}

/**
 * 讀產品自有的共用層登記檔。檔案不存在 = 沒有共用層、沒有組合殼(合法)。
 * 形狀封閉:{ "schemaVersion": 1, "sharedWorkspaces": ["packages/<名稱>", …], "hosts"?: ["apps/<名稱>", …] },名稱小寫、不重複;
 * hosts 可省略(BL-422)。schemaVersion 照 1:登記檔與 hosts 都在同一個未發布的版本加入。
 * 有任何問題 → registered 與 hosts 都回空(呼叫端以 GOV-WORKSPACE-001 擋,不拿半壞的登記判邊界)。
 * @returns {{ present: boolean, registered: string[], hosts: string[], problems: string[] }}
 */
export function readSharedWorkspaceRegistry(repo) {
  const path = join(resolve(repo), PRODUCT_SHARED_WORKSPACES_PATH)
  const info = safeLstat(path)
  const broken = (problem) => ({ present: true, registered: [], hosts: [], problems: [problem] })
  if (!info) return { present: false, registered: [], hosts: [], problems: [] }
  if (info.isSymbolicLink() || !info.isFile()) return broken(`${PRODUCT_SHARED_WORKSPACES_PATH} must be one regular file`)
  if ((info.mode & 0o111) !== 0) return broken(`${PRODUCT_SHARED_WORKSPACES_PATH} must not be executable`)
  let value
  try {
    value = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    return broken(`${PRODUCT_SHARED_WORKSPACES_PATH} is not valid JSON:${error.message}`)
  }
  const problems = []
  if (!value || typeof value !== 'object' || Array.isArray(value)) return broken(`${PRODUCT_SHARED_WORKSPACES_PATH} must be a JSON object`)
  const keys = Object.keys(value).sort()
  if (JSON.stringify(keys) !== JSON.stringify(['schemaVersion', 'sharedWorkspaces'])
    && JSON.stringify(keys) !== JSON.stringify(['hosts', 'schemaVersion', 'sharedWorkspaces'])) {
    problems.push(`${PRODUCT_SHARED_WORKSPACES_PATH} must contain exactly schemaVersion and sharedWorkspaces, plus optional hosts`)
  }
  if (value.schemaVersion !== 1) problems.push(`${PRODUCT_SHARED_WORKSPACES_PATH} schemaVersion must be 1`)
  const readList = (key, pattern, shape) => {
    const list = value[key]
    if (!Array.isArray(list)) {
      problems.push(`${PRODUCT_SHARED_WORKSPACES_PATH} ${key} must be an array`)
      return []
    }
    const entries = []
    for (const [index, entry] of list.entries()) {
      if (typeof entry !== 'string' || !pattern.test(entry)) {
        problems.push(`${PRODUCT_SHARED_WORKSPACES_PATH} ${key}[${index}] must look like ${shape}`)
        continue
      }
      if (entries.includes(entry)) {
        problems.push(`${PRODUCT_SHARED_WORKSPACES_PATH} lists ${entry} twice`)
        continue
      }
      entries.push(entry)
    }
    return entries
  }
  const registered = readList('sharedWorkspaces', SHARED_WORKSPACE_PATH, 'packages/<lowercase-name>')
  const hosts = Object.hasOwn(value, 'hosts') ? readList('hosts', HOST_WORKSPACE_PATH, 'apps/<lowercase-name>') : []
  return problems.length
    ? { present: true, registered: [], hosts: [], problems }
    : { present: true, registered, hosts, problems }
}

/** 依登記結果應有的 package.json workspaces(唯一允許的兩種寫法) */
export function expectedWorkspacePatterns(registered) {
  return registered.length ? [APP_WORKSPACE_PATTERN, SHARED_WORKSPACE_PATTERN] : [APP_WORKSPACE_PATTERN]
}

/**
 * 共用層與組合殼這一半的版圖檢查(apps/* 那一半的既有檢查留在呼叫端,訊息不變)。
 * @returns {{ registered: string[], shared: string[], hosts: string[], expectedWorkspaces: string[], workspacesProblem: string | null, problems: string[] }}
 *   shared = 通過檢查、可以當 workspace 根的共用層(repo 相對路徑);
 *   hosts = 通過檢查的組合殼(存在的 apps/<名稱>、有 package.json;殼仍是 app,不影響 workspaces 寫法);
 *   workspacesProblem = package.json workspaces 不是 expectedWorkspaces 時的說明(呼叫端照舊以自己的 ruleId / 訊息擋);
 *   problems = 登記檔、共用層與殼資料夾本身的問題,非空時呼叫端要擋。
 */
export function sharedWorkspaceLayout(repo, rootWorkspaces) {
  const root = resolve(repo)
  const registry = readSharedWorkspaceRegistry(root)
  const problems = [...registry.problems]
  const registered = registry.registered
  const hosts = []
  for (const path of registry.hosts) {
    const directory = join(root, path)
    if (!isRealDirectory(directory)) {
      problems.push(`registered host app ${path} is missing or not a real directory; hosts lists existing apps/<name> folders`)
      continue
    }
    if (!isRegularFile(join(directory, 'package.json'))) {
      problems.push(`registered host app ${path} has no regular package.json`)
      continue
    }
    hosts.push(path)
  }
  const expectedWorkspaces = expectedWorkspacePatterns(registered)
  const workspacesProblem = JSON.stringify(rootWorkspaces) === JSON.stringify(expectedWorkspaces)
    ? null
    : registered.length
      ? `package.json workspaces must equal ${JSON.stringify(expectedWorkspaces)} because ${PRODUCT_SHARED_WORKSPACES_PATH} registers ${registered.join(', ')}`
      : `package.json workspaces must equal ${JSON.stringify(expectedWorkspaces)}; register shared layers in ${PRODUCT_SHARED_WORKSPACES_PATH} before adding ${SHARED_WORKSPACE_PATTERN}`
  const shared = []
  if (registered.length) {
    const packagesRoot = join(root, 'packages')
    if (!isRealDirectory(packagesRoot)) {
      problems.push('packages/ must be a real directory when shared layers are registered')
    } else {
      for (const name of readdirSync(packagesRoot).sort()) {
        const path = `packages/${name}`
        const info = safeLstat(join(packagesRoot, name))
        if (!info || info.isSymbolicLink() || (!info.isDirectory() && !info.isFile())) {
          problems.push(`packages/ contains an unsafe entry:${path}`)
          continue
        }
        if (info.isFile()) continue
        if (!registered.includes(path)) {
          problems.push(`${path} is a workspace under packages/* but is not registered in ${PRODUCT_SHARED_WORKSPACES_PATH}`)
        }
      }
    }
    for (const path of registered) {
      const directory = join(root, path)
      if (!isRealDirectory(directory)) {
        problems.push(`registered shared layer ${path} is missing or not a real directory`)
        continue
      }
      if (!isRegularFile(join(directory, 'package.json'))) {
        problems.push(`registered shared layer ${path} has no regular package.json`)
        continue
      }
      // app 與共用層的 workspace 名都是 @product/<資料夾名>(consumer-source-harness):同名兩個 workspace 會讓 npm 拒裝。
      const name = path.slice('packages/'.length)
      if (safeLstat(join(root, 'apps', name))) {
        problems.push(`registered shared layer ${path} has the same name as apps/${name}; both would be @product/${name}`)
        continue
      }
      shared.push(path)
    }
  }
  return { registered, shared, hosts, expectedWorkspaces, workspacesProblem, problems }
}

// ── 匯入抽取 ─────────────────────────────────────────────────────────────────────────────────────
// 逐字掃描成記號:跳過註解與樣板字串(樣板字串裡的 ${…} 照掃),字串保留值與行號;`/` 依前一個記號判斷是除號還是正規式。
const regexPrecedingKeywords = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'yield', 'await', 'instanceof'])
const identifierStart = /[A-Za-z_$]/
const identifierPart = /[A-Za-z0-9_$]/

function tokenize(source) {
  const tokens = []
  const templateDepth = []
  let index = 0
  let line = 1
  const length = source.length
  const last = () => tokens.at(-1)
  const regexAllowed = () => {
    const previous = last()
    if (!previous) return true
    if (previous.type === 'punct') return !/^[)\]}]$/.test(previous.value)
    if (previous.type === 'word') return regexPrecedingKeywords.has(previous.value)
    return false
  }
  const skipTemplate = () => {
    // 進來時 index 指在 ` 之後(或 } 之後回到樣板);讀到結尾 ` 或 ${ 為止
    while (index < length) {
      const char = source[index]
      if (char === '\\') { index += 2; continue }
      if (char === '\n') line += 1
      if (char === '`') { index += 1; return }
      if (char === '$' && source[index + 1] === '{') {
        index += 2
        templateDepth.push(0)
        return
      }
      index += 1
    }
  }
  while (index < length) {
    const char = source[index]
    const next = source[index + 1]
    if (char === '\n') { line += 1; index += 1; continue }
    if (char === ' ' || char === '\t' || char === '\r' || char === '\f' || char === '\v') { index += 1; continue }
    if (char === '/' && next === '/') {
      while (index < length && source[index] !== '\n') index += 1
      continue
    }
    if (char === '/' && next === '*') {
      index += 2
      while (index < length && !(source[index] === '*' && source[index + 1] === '/')) {
        if (source[index] === '\n') line += 1
        index += 1
      }
      index += 2
      continue
    }
    if (char === '\'' || char === '"') {
      const startLine = line
      let value = ''
      index += 1
      while (index < length && source[index] !== char) {
        if (source[index] === '\\') { value += source[index + 1] ?? ''; index += 2; continue }
        if (source[index] === '\n') break // 未閉合的字串(例:JSX 文字裡的撇號)在行尾結束,不吃掉後面的程式
        value += source[index]
        index += 1
      }
      if (source[index] === char) index += 1
      tokens.push({ type: 'string', value, line: startLine })
      continue
    }
    if (char === '`') {
      index += 1
      skipTemplate()
      tokens.push({ type: 'template', value: '`', line })
      continue
    }
    if (char === '/' && regexAllowed()) {
      index += 1
      let inClass = false
      while (index < length && source[index] !== '\n') {
        const current = source[index]
        if (current === '\\') { index += 2; continue }
        if (current === '[') inClass = true
        else if (current === ']') inClass = false
        else if (current === '/' && !inClass) { index += 1; break }
        index += 1
      }
      while (index < length && identifierPart.test(source[index])) index += 1
      tokens.push({ type: 'regex', value: '/', line })
      continue
    }
    if (identifierStart.test(char)) {
      let end = index + 1
      while (end < length && identifierPart.test(source[end])) end += 1
      tokens.push({ type: 'word', value: source.slice(index, end), line })
      index = end
      continue
    }
    if (/[0-9]/.test(char)) {
      let end = index + 1
      while (end < length && /[0-9A-Za-z_.]/.test(source[end])) end += 1
      tokens.push({ type: 'number', value: source.slice(index, end), line })
      index = end
      continue
    }
    if (templateDepth.length) {
      if (char === '{') templateDepth[templateDepth.length - 1] += 1
      if (char === '}') {
        if (templateDepth.at(-1) === 0) {
          templateDepth.pop()
          index += 1
          skipTemplate()
          continue
        }
        templateDepth[templateDepth.length - 1] -= 1
      }
    }
    tokens.push({ type: 'punct', value: char, line })
    index += 1
  }
  return tokens
}

/**
 * 純函式:原始碼裡寫死字串的模組匯入。
 * @returns {{ specifier: string, line: number }[]}
 */
export function moduleSpecifiers(source) {
  const tokens = tokenize(String(source ?? ''))
  const found = []
  let importExportStatement = false
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]
    const next = tokens[index + 1]
    const afterNext = tokens[index + 2]
    const previous = tokens[index - 1]
    const memberAccess = previous?.type === 'punct' && previous.value === '.'
    if (token.type === 'punct' && token.value === ';') { importExportStatement = false; continue }
    if (token.type !== 'word' || memberAccess) continue
    if (token.value === 'import' || token.value === 'export') {
      if (token.value === 'import' && next?.type === 'string') {
        found.push({ specifier: next.value, line: next.line })
        continue
      }
      if (token.value === 'import' && next?.type === 'punct' && next.value === '(' && afterNext?.type === 'string') {
        found.push({ specifier: afterNext.value, line: afterNext.line })
        continue
      }
      if (!(next?.type === 'punct' && next.value === '.')) importExportStatement = true
      continue
    }
    if (token.value === 'from' && importExportStatement && next?.type === 'string') {
      found.push({ specifier: next.value, line: next.line })
      importExportStatement = false
      continue
    }
    if (token.value === 'require' && next?.type === 'punct' && next.value === '(' && afterNext?.type === 'string') {
      found.push({ specifier: afterNext.value, line: afterNext.line })
    }
  }
  return found
}

// ── 匯入邊界 ─────────────────────────────────────────────────────────────────────────────────────
const toRepositoryPath = (repo, absolute) => relative(repo, absolute).split(sep).join('/')

/** repo 相對路徑屬於哪一個 workspace(最長前綴);不屬於任何 workspace → null */
export function owningWorkspace(repositoryPath, workspaces) {
  let owner = null
  for (const workspace of workspaces) {
    if (repositoryPath === workspace.path || repositoryPath.startsWith(`${workspace.path}/`)) {
      if (!owner || workspace.path.length > owner.path.length) owner = workspace
    }
  }
  return owner
}

const barePackageName = (specifier) => {
  const parts = specifier.split('/')
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
}

export const WORKSPACE_KINDS = Object.freeze(['app', 'host', 'shared'])

/**
 * 純函式:匯入端角色 → 目標角色(兩個不同的 workspace)要不要擋。整個匯入邊界只在這裡判定(BL-153;殼 BL-422)。
 * 目標是 app 或殼 → 擋;唯一例外是「匯入端是殼、目標是 app」。目標是共用層 → 一律放行。
 * @param {'app' | 'host' | 'shared'} importerKind
 * @param {'app' | 'host' | 'shared'} targetKind
 */
export function workspaceImportBlocked(importerKind, targetKind) {
  for (const kind of [importerKind, targetKind]) {
    if (!WORKSPACE_KINDS.includes(kind)) throw new Error(`unknown workspace kind ${JSON.stringify(kind)}; expected one of ${WORKSPACE_KINDS.join(', ')}`)
  }
  if (targetKind !== 'app' && targetKind !== 'host') return false
  if (importerKind === 'host' && targetKind === 'app') return false
  return true
}

/**
 * 純函式:匯入邊界要掃的 workspace 與角色。appPaths = 呼叫端驗過的 apps/<名稱>(repo 相對路徑);
 * layout = sharedWorkspaceLayout 的結果 —— 其中 hosts 列的 app 標成殼,shared 標成共用層。
 * @returns {{ path: string, kind: 'app' | 'host' | 'shared' }[]}
 */
export function boundaryWorkspaceRoles(appPaths, layout) {
  return [
    ...appPaths.map((path) => ({ path, kind: layout.hosts.includes(path) ? 'host' : 'app' })),
    ...layout.shared.map((path) => ({ path, kind: 'shared' })),
  ]
}

const boundaryReason = (importer, target) => {
  const sharedLayerHint = `move the shared code into a registered shared layer (packages/<name> in ${PRODUCT_SHARED_WORKSPACES_PATH})`
  if (importer.kind === 'host') {
    return `host app ${importer.path} imports another host app ${target.path}; a host app may import apps and shared layers, not another host app`
  }
  if (importer.kind === 'app') {
    return target.kind === 'host'
      ? `app ${importer.path} imports the host app ${target.path}; the host app composes the apps, so no app may import it; ${sharedLayerHint}`
      : `app ${importer.path} imports another app ${target.path}; ${sharedLayerHint}, or, if ${importer.path} is the host app that puts the other apps together, list it under hosts in ${PRODUCT_SHARED_WORKSPACES_PATH}`
  }
  return target.kind === 'host'
    ? `shared layer ${importer.path} imports the host app ${target.path}; shared layers may only depend on other shared layers`
    : `shared layer ${importer.path} imports app ${target.path}; shared layers may only depend on other shared layers`
}

/**
 * 純函式:一個檔的匯入哪些越過邊界。
 * @param {object} input
 * @param {string} input.repositoryFile 匯入端檔案(repo 相對路徑)
 * @param {string} input.source 檔案內容
 * @param {{ path: string, kind: 'app' | 'host' | 'shared', packageName: string | null }[]} input.workspaces
 *   host = 登記檔 hosts 列出的組合殼(仍是 apps/<名稱>);判定見 workspaceImportBlocked
 * @returns {{ file: string, line: number, specifier: string, from: string, to: string, reason: string }[]}
 */
export function workspaceBoundaryViolations({ repositoryFile, source, workspaces }) {
  const importer = owningWorkspace(repositoryFile, workspaces)
  if (!importer) return []
  const lines = String(source ?? '').split('\n')
  const byPackageName = new Map(workspaces.filter((workspace) => workspace.packageName).map((workspace) => [workspace.packageName, workspace]))
  const violations = []
  for (const { specifier, line } of moduleSpecifiers(source)) {
    let target = null
    if (specifier.startsWith('.')) {
      // repo 相對路徑一律用 posix 解析(Windows 上 resolve('/') 會帶磁碟代號)
      const resolved = posix.resolve('/', posix.dirname(repositoryFile), specifier).slice(1)
      target = owningWorkspace(resolved, workspaces)
    } else if (!specifier.startsWith('/') && !/^[a-z][a-z0-9+.-]*:/i.test(specifier)) {
      target = byPackageName.get(barePackageName(specifier)) ?? null
    }
    if (!target || target.path === importer.path || !workspaceImportBlocked(importer.kind, target.kind)) continue
    const escapeLines = [lines[line - 1] ?? '', lines[line - 2] ?? '']
    const escaped = escapeLines.some((text) => WORKSPACE_BOUNDARY_ESCAPE_LINE.test(text))
    if (escaped) continue
    violations.push({
      file: repositoryFile,
      line,
      specifier,
      from: importer.path,
      to: target.path,
      reason: boundaryReason(importer, target),
    })
  }
  return violations
}

/**
 * 掃每個 workspace 底下的 JS / TS 原始碼,回傳越界的匯入。
 * @param {string} repo
 * @param {{ path: string, kind: 'app' | 'host' | 'shared' }[]} workspaceRoots
 * @param {{ isExcludedDirectory?: (absolute: string) => boolean, maxFileBytes?: number }} [options]
 *   isExcludedDirectory:呼叫端的建置輸出判定(規範位置的輸出 / 被 git 忽略的巢狀輸出),本檔另外一律略過 node_modules 與符號連結。
 */
export function scanWorkspaceBoundaries(repo, workspaceRoots, { isExcludedDirectory = () => false, maxFileBytes = 4 * 1024 * 1024 } = {}) {
  const root = resolve(repo)
  const workspaces = workspaceRoots.map((workspace) => {
    let packageName = null
    try {
      const manifest = JSON.parse(readFileSync(join(root, workspace.path, 'package.json'), 'utf8'))
      if (typeof manifest?.name === 'string' && manifest.name) packageName = manifest.name
    } catch {}
    return { ...workspace, packageName }
  })
  const violations = []
  const unreadable = []
  const visit = (directory) => {
    let entries
    try {
      entries = readdirSync(directory, { withFileTypes: true }).sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0))
    } catch (error) {
      unreadable.push(`${toRepositoryPath(root, directory)}:${error.message}`)
      return
    }
    for (const entry of entries) {
      const path = join(directory, entry.name)
      if (entry.isSymbolicLink()) continue
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || isExcludedDirectory(resolve(path))) continue
        visit(path)
        continue
      }
      if (!entry.isFile() || !MODULE_SOURCE_EXTENSIONS.some((extension) => entry.name.endsWith(extension))) continue
      let source
      try {
        const info = lstatSync(path)
        // 讀不到 / 太大都列進 unreadable,由呼叫端擋 —— 沒讀到 ≠ 沒越界(M37)
        if (info.size > maxFileBytes) {
          unreadable.push(`${toRepositoryPath(root, path)}:larger than ${maxFileBytes} bytes`)
          continue
        }
        source = readFileSync(path, 'utf8')
      } catch (error) {
        unreadable.push(`${toRepositoryPath(root, path)}:${error.message}`)
        continue
      }
      violations.push(...workspaceBoundaryViolations({ repositoryFile: toRepositoryPath(root, path), source, workspaces }))
    }
  }
  for (const workspace of workspaces) visit(join(root, workspace.path))
  return { violations, unreadable }
}
