#!/usr/bin/env node
// @implements AGENTS.md#本專案 AI 治理核心 「強制層 = provider-neutral governance verifier、受保護 CI 與外部 required check;只有這些控制實際啟用且證據綁定當次 commit 才可宣稱 compliant」
// Provider-neutral consumer hard gate. Read-only by construction: no install, repair, refresh,
// registry lookup, or generated-file write. `--content-debt-proposal` only computes the next
// content-debt baseline (record / prune / amend) or the complete per-finding listing (list) into the JSON
// report; the separate governance-content-debt writer stores it. Native Claude/Codex hooks are optional accelerators;
// this check binds all provider views to the same immutable release BOM and npm payload.

import { createHash } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import {
  chmodSync,
  closeSync,
  constants as fsConstants,
  existsSync,
  fstatSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { availableParallelism } from 'node:os'
import { dirname, resolve, join, relative, isAbsolute, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { TextDecoder } from 'node:util'
import {
  assertClosedGitLocalConfiguration,
  materializeClosedHookToolProfile,
  runClosedGit,
} from './lib/closed-tool-execution.mjs'
// BL-217:下載來源唯一解析處(官方,或產品 repo 提交的 governance/npm-registry.json 鏡像);corpus 也出貨同一支
//(consumer/lib/npm-registry-mirror.mjs),已安裝的 checker 與 repo 內的這支讀同一份判定。
import {
  A11Y_NOT_MEASURED_RULE,
  CANONICAL_NPM_REGISTRY_POLICY,
  NPM_REGISTRY_CONFIG_PATH,
  a11yNotMeasuredNotice,
  isRegistryTarballForPolicy,
  readNpmRegistryPolicy,
} from './lib/npm-registry-mirror.mjs'
// BL-576:沒有 GitHub 時的推送前關卡(pre-push 跑 npm run verify:consumer);corpus 也出貨同一支(consumer/lib/verify-consumer-gate.mjs)
import { PRE_PUSH_RECEIPT_GIT_PATH, PRE_PUSH_RULE, prePushHookPath, unverifiedPushNotice } from './lib/verify-consumer-gate.mjs'
// BL-153:產品 workspace 版圖(apps/* 與登記過的共用層 packages/<名稱>)與跨 app 匯入邊界唯一判定處;corpus 也出貨同一支
//(consumer/lib/product-workspaces.mjs),consumer-source-harness 讀同一份判定。
import {
  PRODUCT_SHARED_WORKSPACES_PATH,
  WORKSPACE_BOUNDARY_ESCAPE,
  boundaryWorkspaceRoles,
  scanWorkspaceBoundaries,
  sharedWorkspaceLayout,
} from './lib/product-workspaces.mjs'
// BL-431:「寫在 class 裡、看起來是 utility 的字串,Tailwind 用消費者實際建置的同一套 DS 主題產生得出樣式」的唯一判定處;corpus 也出貨同一支
//(consumer/lib/tailwind-utility.cjs + 它的 worker),ESLint 規則 no-undefined-tailwind-utility 引用套件裡出貨的那一份。
import tailwindUtility from './lib/tailwind-utility.cjs'
// 註解的唯一判法(BL-817 同族);corpus 也出貨同一支(consumer/lib/source-comments.mjs)
import { maskComments } from './lib/source-comments.mjs'
// BL-1608:產品名單裡的套件帶來的 AI 技能(技能資料夾裡的指路檔)唯一判定處;corpus 也出貨同一支(consumer/lib/package-skills.mjs)
import { PACKAGE_SKILLS_PATH, PACKAGE_SKILLS_RULE, isSkillPointer, readPackageSkillList, skillPointerNotices } from './lib/package-skills.mjs'
// This checker is also shipped as the standalone `consumer/governance-check.mjs` corpus entry,
// where repository managed files have not necessarily been materialized yet. Keep the exact
// comparator dependency-free at this bootstrap boundary.
const compareUtf8Bytes = (left, right) => Buffer.compare(
  Buffer.from(String(left), 'utf8'),
  Buffer.from(String(right), 'utf8'),
)
const strictUtf8 = new TextDecoder('utf-8', { fatal: true })
const maxReplaySourceBytes = 16 * 1024 * 1024
const maxReplayChildOutputBytes = 1024 * 1024
const replayChildTimeoutMs = 30000
const replayChildMaxAttempts = 2

const args = process.argv.slice(2)
const valueOf = (flag) => {
  const i = args.indexOf(flag)
  return i >= 0 ? args[i + 1] : undefined
}
const repo = resolve(valueOf('--repo') || process.cwd())
const asJson = args.includes('--json')
// 整次檢查從這裡起算(report.timing.totalMs;BL-626 / BL-711 shipped-check-timeout:產品端一次 governance:check 實際花多久)
const checkStartedAt = process.hrtime.bigint()
// 產品自有的內容欠債基準(2026-11-26,產品 canary 缺陷 2):提案模式只算出「下一版基準」放進 JSON 報告,
// 寫檔由 governance-content-debt.mjs 做,本檔維持唯讀。
const CONTENT_DEBT_BASELINE_PATH = 'governance/content-debt-baseline.json'
const CONTENT_DEBT_SCHEMA_REFERENCE = './schemas/content-debt-baseline.schema.json'
const CONTENT_DEBT_KIND = 'consumer-content-debt-baseline'
const CONTENT_DEBT_COMMAND = 'npm run governance:debt'
// 產品自有的待辦正本(2026-12-01,BL-066):唯一住處,資料夾裡只准這一個檔;形狀與對 DS 帳本的檢查在下方「DS 待辦與暫時做法」。
const PRODUCT_BACKLOG_DIRECTORY = 'backlog'
const PRODUCT_BACKLOG_PATH = `governance/${PRODUCT_BACKLOG_DIRECTORY}/items.json`
const PRODUCT_AUDIT_DIRECTORY = 'product-ui-audit'
const PRODUCT_AUDIT_REPORT_NAME = /^[a-z0-9][a-z0-9._-]*\.md$/
const contentDebtProposalMode = args.includes('--content-debt-proposal') ? valueOf('--content-debt-proposal') : undefined
const contentDebtRegistrant = valueOf('--by')
const contentDebtReason = valueOf('--reason')
// amend(BL-434):改既有一筆登記的 reason。新說明的內容(空 / 超過上限 / 控制字元)不在這裡 exit 64,
// 由下方提案照實拒絕並指名(上限只住 validateContentDebtBaseline 用的同一個 contentDebtText)。
const contentDebtAmendRegistration = valueOf('--registration')
const contentDebtText = (value, max) => typeof value === 'string'
  && value.trim().length > 0
  && value.length <= max
  && value === value.normalize('NFC')
  && !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(value)
// 2026-12-04(BL-152):重播改成有上限的並行。下游量到產品 repo 一次 governance:check 約 5 分鐘,範本規模
// (1292 次 hook 執行)串行約 110 秒,時間幾乎都花在逐一等子行程。子行程最多同時 replayConcurrency 個
//(預設 min(8, 可用核心數)、至少 2 —— 主行程幾乎都在等子行程(CPU 剖析 17.2 秒裡 13.1 秒在等),不替它留一核(2026-12-22,BL-626);--replay-concurrency N 指定 1–64),**結果一律照 (檔, hook) 固定順序處理**,
// 所以診斷、hookExecutions、attestationDigest 與 N = 1(等於以前的串行)逐位元相同;並行度不進報告。
// 兩面:scripts/tests/test-consumer-content-debt.mjs 同一份帶違規的 fixture 以 N = 1 與 N = 4 各跑一次、比整份報告,並量同時在跑的子行程數。
const replayConcurrencyArgument = args.includes('--replay-concurrency') ? String(valueOf('--replay-concurrency')) : null
const replayConcurrency = replayConcurrencyArgument === null
  ? Math.max(2, Math.min(8, availableParallelism()))
  : /^[1-9][0-9]?$/.test(replayConcurrencyArgument) && Number(replayConcurrencyArgument) <= 64
    ? Number(replayConcurrencyArgument)
    : null
// 2026-12-04(BL-152 第 2、3 步)重播省工的兩件事,都不改判定:
// - 副檔名預篩(第 3 步):每支重播 hook 在自己的原始碼宣告看哪些副檔名(宣告的下一行就是照宣告產生的提早結束條件,
//   build-fork-governance.mjs 讀出來寫進 manifest ciReplay[].pathSuffixes),副檔名不符的 (檔, hook) 不啟動子行程 ——
//   那支 hook 對那個檔本來就是第一道就 exit 0、不出聲。hookExecutions 只算真的啟動的,跳過的另記 prefilteredPairs。
//   內容預篩(BL-626)同一套:hook 宣告「內容沒有這幾個字就不可能成立」(ciReplay[].contentAny),整份檔都沒有就不啟動。
// - 掃描結果共用(第 2 步):每次執行建一個私有暫存夾經 GOVERNANCE_REPLAY_MEMO_DIR 給子行程,escape 標記的整個 app 計數
//   同一個 app 只掃一次(hooks/lib/_micro_geometry.sh repo-markers)。
// --replay-reference = 兩件都不做(每個檔 × 每支 hook 都啟動、每次都重掃 = 2026-12-04 以前的重播;兩面對照與除錯用)。
// 兩面:scripts/tests/test-consumer-content-debt.mjs 同一份帶違規的 fixture 以預設與 --replay-reference 各跑一次,診斷逐筆相同、
// 預設的 hookExecutions + prefilteredPairs = 參照的 hookExecutions;宣告與提早結束條件的一致性由 scripts/lib/replay-path-scope.mjs
//(build 時)與 scripts/tests/lib/test-replay-path-scope.mjs 守。
const replayReference = args.includes('--replay-reference')
if (
  replayConcurrency === null
  || (contentDebtProposalMode !== undefined && !['list', 'record', 'prune', 'amend'].includes(contentDebtProposalMode))
  || (contentDebtProposalMode === 'record' && (!contentDebtText(contentDebtRegistrant, 200) || !contentDebtText(contentDebtReason, 2000)))
  || (contentDebtProposalMode === 'amend' && (!/^[1-9][0-9]{0,15}$/.test(contentDebtAmendRegistration || '') || typeof contentDebtReason !== 'string' || args.includes('--by')))
  || (contentDebtProposalMode !== 'record' && contentDebtProposalMode !== 'amend' && (args.includes('--by') || args.includes('--reason')))
  || (contentDebtProposalMode !== 'amend' && args.includes('--registration'))
  || (contentDebtProposalMode !== undefined && !asJson)
  || (args.includes('--npm-publish-verification') && contentDebtProposalMode !== undefined)
) {
  console.error('usage: governance-check.mjs [--repo <dir>] [--hooks-off] [--preview-changes] [--replay-concurrency <1-64>] [--replay-reference] [--json [--content-debt-proposal (list | prune | record --by <who> --reason <why> | amend --registration <id> --reason <new reason>)]]\n       governance-check.mjs [--repo <dir>] --npm-publish-verification [--json]   (only GOV-NPM-PUBLISH-001; exits before the full check)')
  process.exit(64)
}
// ── 發布到 npm 之前先跑共用安裝驗證(GOV-NPM-PUBLISH-001;BL-514,0.1.0-beta.164)──────────────────────────
// 規則:.github/workflows/*.yml 裡有發布到 npm 的步驟,同一個 workflow 在那一步之前沒有呼叫共用安裝驗證
// (`node scripts/verify-registry-install.mjs --candidate=<要發的 .tgz,逗號分隔>`)→ 擋,訊息寫出要加的那一行;
// 沒有任何發布步驟 → 不適用(不擋)。
// 「之前」= 同一個 job 較早的步驟、同一步裡失敗就會停下的較早一行(或 `驗證 && 發布`),或發布那個 job 經 needs 遞移依賴的 job。
// 呼叫要「失敗就擋得住發布」才算(M37:要保證的是「驗證沒過就不會發布」,不是「檔裡有那一行」):
//   不算 —— 該步或該 job continue-on-error、`|| true` 之類吃掉失敗(只認 `|| exit <非 0>`)、在 if / while / ! 條件裡、
//   在管線中間又沒有 pipefail(沒寫 shell: 時 GitHub 用 bash -e,沒有 pipefail;shell: bash 才有)、`set +e` 之後、前面接 `x &&`、背景執行、該步 if: false;
//   發布那一步(跨 job 時是發布那個 job,以及 needs 鏈上的中間 job)的 if 用了 always() / failure() / cancelled() → 前面的失敗擋不住它。
//   條件式本身(例 if: inputs.action == 'publish')不求值:兩步都當成會跑。
// 認得的發布寫法(--dry-run 不算):
//   指令 —— npm publish、npm stage publish、pnpm [-r] publish、yarn npm publish、yarn publish、yarn workspaces foreach … npm publish、
//     bun publish、changeset publish、lerna publish、semantic-release、release-it、nx release [publish];前面可以有 npx / npm exec /
//     corepack / env / sudo / xargs 之類的包裝;npm run / pnpm run / yarn run / bun run 會展開 package.json 的 script(npm 含 pre / post),
//     bash / sh 執行的 repo 內 shell 檔照同一套讀;
//   node 執行 repo 內的 .mjs / .js / .cjs —— 原始碼裡把 'publish' 當第一個引數陣列傳給函式(npmResult(npmCli, ['publish', …]) /
//     spawnSync('npm', ['publish', …]))、[npmCli, 'publish', …]、exec 系列字串裡的 npm publish、zx 的 $`npm publish`、或 libnpmpublish;
//     DS 自己的 release.yml 就是這一種(node scripts/tools/release-npm-publish.mjs);
//   action —— JS-DevTools/npm-publish、changesets/action(有 publish 輸入時)、cycjimmy/semantic-release-action、codfish/semantic-release-action。
// 每個 workflow 檔各自判:reusable workflow(on: workflow_call)裡的發布,驗證也要寫在同一個檔。
// 讀不懂的 workflow(本檔內建的 YAML 子集讀不了,或不是一般檔案)= 量不到,同樣擋(儀器失效),不當成不適用。
// DS 自己的 .github/workflows 也走這一段:scripts/gates/static/audit-workflow-security.mjs 以 --npm-publish-verification 呼叫本檔。
// 消費者說明只住範本 docs/04-ds-upgrade.md「Publishing an npm package from this repository」(README「CI and delivery」與
// ds-canonical/templates/consumer-governance.md「Publishing npm packages」只放指向)。對照組與突變:scripts/tests/test-workflow-security.mjs。
const NPM_PUBLISH_RULE = 'GOV-NPM-PUBLISH-001'
const REGISTRY_INSTALL_VERIFIER = 'scripts/verify-registry-install.mjs'
const REGISTRY_INSTALL_LINE = `node ${REGISTRY_INSTALL_VERIFIER} --candidate=<the .tgz file(s) it publishes, comma-separated>`
// 兩個讀取上限:超過的 workflow / 腳本不當成「沒有發布」,以儀器失效擋下(訊息寫出哪一個檔),所以放寬或收緊都不會把該紅的判成綠。
// @value-role: output-cap — 單檔讀取上限(1 MiB),超過 = 儀器失效擋下,不是通過與否的判準
const WORKFLOW_SOURCE_MAX_BYTES = 1024 * 1024
// @value-role: output-cap — 腳本一層呼叫一層的讀取深度上限,超過 = 儀器失效擋下,不是通過與否的判準
const WORKFLOW_SCRIPT_MAX_DEPTH = 6
const workflowLineKey = Symbol('workflowLine')

// GitHub Actions workflow 用到的 YAML 子集(區塊 mapping / sequence、引號與區塊字串、flow [ ] { }、錨點與別名)。
// 檢查器在受管語料的啟動邊界,不載入相依套件;讀不了的寫法一律丟錯 → 呼叫端判儀器失效。
// 讀法與 js-yaml 的一致性:scripts/tests/test-workflow-security.mjs 對 repo 內全部 workflow 逐檔比對。
function parseWorkflowYaml(source) {
  const lines = String(source).replace(/^\uFEFF/, '').split(/\r?\n/)
  const anchors = new Map()
  let at = 0
  const fail = (message) => { throw new Error(`line ${Math.min(at, lines.length - 1) + 1}: ${message}`) }
  const indentOf = (line) => line.length - line.replace(/^ +/, '').length
  const skip = () => {
    while (at < lines.length && (/^\s*(?:#.*)?$/.test(lines[at]) || /^(?:---|\.\.\.)\s*(?:#.*)?$/.test(lines[at]))) at += 1
    if (at < lines.length && /^ *\t/.test(lines[at])) fail('tab used for indentation')
  }
  const isSeqItem = (content) => /^-(?:[ \t]|$)/.test(content)
  const readQuoted = (text, start) => {
    const quote = text[start]
    let value = ''
    for (let i = start + 1; i < text.length; i += 1) {
      const c = text[i]
      if (quote === "'") {
        if (c !== "'") { value += c; continue }
        if (text[i + 1] === "'") { value += "'"; i += 1; continue }
        return { value, end: i + 1 }
      }
      if (c === '"') return { value, end: i + 1 }
      if (c !== '\\') { value += c; continue }
      const escape = text[i + 1]
      i += 1
      const simple = { n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\', '/': '/', 0: '\0', ' ': ' ', a: '\x07', b: '\b', e: '\x1b', f: '\f', v: '\v', N: '\x85', _: '\xa0', L: '\u2028', P: '\u2029', '\t': '\t' }
      if (Object.hasOwn(simple, escape)) { value += simple[escape]; continue }
      const width = { x: 2, u: 4, U: 8 }[escape]
      const hex = width ? text.slice(i + 1, i + 1 + width) : ''
      if (!width || hex.length !== width || !/^[0-9a-fA-F]+$/.test(hex)) fail(`unsupported escape \\${escape ?? ''}`)
      value += String.fromCodePoint(Number.parseInt(hex, 16))
      i += width
    }
    return null
  }
  const foldFlowLines = (raw, quote) => {
    let text = quote === '"' ? raw.replace(/\\\n[ \t]*/g, '') : raw
    text = text.replace(/[ \t]*\n((?:[ \t]*\n)*)[ \t]*/g, (_, blank) => (blank ? '\n'.repeat(blank.split('\n').length - 1) : ' '))
    return text
  }
  const splitKey = (content) => {
    if (content[0] === '"' || content[0] === "'") {
      const quoted = readQuoted(content, 0)
      if (!quoted) return null
      const after = /^[ \t]*:(?:[ \t]+(.*)|[ \t]*)$/.exec(content.slice(quoted.end))
      return after ? { key: quoted.value, rest: after[1] ?? '' } : null
    }
    const plain = /^([^\s#'"[\]{},&*!|>%@`][^#]*?|[^\s#'"[\]{},&*!|>%@`])[ \t]*:(?:[ \t]+(.*)|[ \t]*$)/.exec(content)
    return plain ? { key: plain[1], rest: plain[2] ?? '' } : null
  }
  const readBlockScalar = (style, chomp, explicit, ownerIndent) => {
    const body = []
    let contentIndent = explicit ? ownerIndent + explicit : 0
    while (at < lines.length) {
      const line = lines[at]
      if (/^ *$/.test(line)) { body.push(''); at += 1; continue }
      const lineIndent = indentOf(line)
      if (!contentIndent) {
        if (lineIndent <= ownerIndent) break
        contentIndent = lineIndent
      }
      if (lineIndent < contentIndent) break
      body.push(line.slice(contentIndent))
      at += 1
    }
    let end = body.length
    while (end > 0 && body[end - 1] === '') end -= 1
    const core = body.slice(0, end)
    const trailing = body.length - end
    let text = ''
    if (style === '|') text = core.join('\n')
    else {
      const moreIndented = (line) => /^[ \t]/.test(line)
      core.forEach((line, index) => {
        if (index === 0) { text = line; return }
        const previous = core[index - 1]
        if (line === '') { text += '\n'; return }
        if (previous === '') { text += line; return }
        text += moreIndented(line) || moreIndented(previous) ? `\n${line}` : ` ${line}`
      })
    }
    if (chomp === '-') return text
    if (!core.length) return chomp === '+' ? '\n'.repeat(trailing) : ''
    return text + (chomp === '+' ? '\n'.repeat(trailing + 1) : '\n')
  }
  const parseFlow = (source) => {
    let i = 0
    const space = () => {
      for (;;) {
        while (i < source.length && /\s/.test(source[i])) i += 1
        if (source[i] === '#' && (i === 0 || /\s/.test(source[i - 1]))) {
          while (i < source.length && source[i] !== '\n') i += 1
          continue
        }
        return
      }
    }
    const scalar = () => {
      space()
      const c = source[i]
      if (c === '[' || c === '{') return collection()
      if (c === '"' || c === "'") {
        const quoted = readQuoted(source, i)
        if (!quoted) fail('unterminated quoted flow scalar')
        i = quoted.end
        return quoted.value
      }
      const start = i
      while (i < source.length && !/[,\]}]/.test(source[i]) && !(source[i] === ':' && /[\s,\]}]/.test(source[i + 1] ?? ' ')) && !(source[i] === '#' && /\s/.test(source[i - 1] ?? ' '))) i += 1
      return source.slice(start, i).trim().replace(/\s+/g, ' ')
    }
    const collection = () => {
      const open = source[i]
      const close = open === '[' ? ']' : '}'
      i += 1
      const result = open === '[' ? [] : {}
      for (;;) {
        space()
        if (source[i] === close) { i += 1; return result }
        if (i >= source.length) fail('unterminated flow collection')
        const key = scalar()
        space()
        let value = key
        let pair = false
        if (source[i] === ':') { i += 1; pair = true; space(); value = /[,\]}]/.test(source[i] ?? '') ? null : scalar(); space() }
        if (open === '[') result.push(pair ? { [key]: value } : key)
        else result[key] = pair ? value : null
        if (source[i] === ',') { i += 1; continue }
        space()
        if (source[i] === close) { i += 1; return result }
        fail('bad flow collection')
      }
    }
    space()
    const value = collection()
    space()
    if (i < source.length) fail('unexpected content after a flow collection')
    return value
  }
  const flowBalanced = (text) => {
    let depth = 0
    let quote = null
    for (let i = 0; i < text.length; i += 1) {
      const c = text[i]
      if (quote) {
        if (quote === '"' && c === '\\') { i += 1; continue }
        if (c === quote) {
          if (quote === "'" && text[i + 1] === "'") { i += 1; continue }
          quote = null
        }
        continue
      }
      if ((c === '"' || c === "'") && (i === 0 || /[\s[{,:]/.test(text[i - 1]))) quote = c
      else if (c === '#' && (i === 0 || /\s/.test(text[i - 1]))) { while (i < text.length && text[i] !== '\n') i += 1 }
      else if (c === '[' || c === '{') depth += 1
      else if (c === ']' || c === '}') { depth -= 1; if (depth === 0) return i + 1 }
    }
    return -1
  }
  const parseValueAfterKey = (raw, ownerIndent, allowCompactSequence) => {
    let text = raw.trim()
    let anchor = null
    const anchored = /^&([^\s,[\]{}]+)(?:[ \t]+|$)/.exec(text)
    if (anchored) { anchor = anchored[1]; text = text.slice(anchored[0].length).trim() }
    let value
    if (text === '' || text[0] === '#') {
      at += 1
      skip()
      value = null
      if (at < lines.length) {
        const next = indentOf(lines[at])
        if (next > ownerIndent) value = parseBlock(next)
        else if (allowCompactSequence && next === ownerIndent && isSeqItem(lines[at].slice(next))) value = parseSequence(next)
      }
    } else if (text[0] === '*') {
      const alias = /^\*([^\s,[\]{}]+)[ \t]*(?:#.*)?$/.exec(text)
      if (!alias || !anchors.has(alias[1])) fail(`unknown alias ${text}`)
      value = anchors.get(alias[1])
      at += 1
    } else if (text[0] === '!') {
      fail('YAML tags are not supported')
    } else if (text[0] === '|' || text[0] === '>') {
      const header = /^([|>])([1-9]?)([+-]?)([1-9]?)[ \t]*(?:#.*)?$/.exec(text)
      if (!header) fail('bad block scalar header')
      at += 1
      value = readBlockScalar(header[1], header[3], Number(header[2] || header[4] || 0), ownerIndent)
    } else if (text[0] === '"' || text[0] === "'") {
      let rawText = text
      let last = at
      for (;;) {
        const quoted = readQuoted(foldFlowLines(rawText, text[0]), 0)
        if (quoted) {
          const folded = foldFlowLines(rawText, text[0])
          const remainder = folded.slice(quoted.end).trim()
          if (remainder && remainder[0] !== '#') fail('unexpected content after a quoted scalar')
          value = quoted.value
          break
        }
        last += 1
        if (last >= lines.length) fail('unterminated quoted scalar')
        rawText += `\n${lines[last]}`
      }
      at = last + 1
    } else if (text[0] === '[' || text[0] === '{') {
      let rawText = text
      let last = at
      let end = flowBalanced(rawText)
      while (end < 0) {
        last += 1
        if (last >= lines.length) fail('unterminated flow collection')
        rawText += `\n${lines[last]}`
        end = flowBalanced(rawText)
      }
      const remainder = rawText.slice(end).trim()
      if (remainder && remainder[0] !== '#') fail('unexpected content after a flow collection')
      value = parseFlow(rawText.slice(0, end))
      at = last + 1
    } else {
      const comment = /(?:^|[ \t])#/.exec(text)
      const parts = [(comment ? text.slice(0, comment.index) : text).trim()]
      at += 1
      let blank = 0
      for (let next = at; next < lines.length; next += 1) {
        const line = lines[next]
        if (/^\s*$/.test(line)) { blank += 1; continue }
        if (/^\s*#/.test(line) || indentOf(line) <= ownerIndent) break
        const piece = line.trim()
        const pieceComment = /(?:^|[ \t])#/.exec(piece)
        parts.push(blank ? '\n'.repeat(blank) : ' ', (pieceComment ? piece.slice(0, pieceComment.index) : piece).trim())
        blank = 0
        at = next + 1
      }
      value = parts.join('')
    }
    if (anchor !== null) anchors.set(anchor, value)
    return value
  }
  const parseMapping = (indent) => {
    const map = {}
    Object.defineProperty(map, workflowLineKey, { value: at + 1, enumerable: false })
    for (;;) {
      skip()
      if (at >= lines.length) return map
      const lineIndent = indentOf(lines[at])
      if (lineIndent < indent) return map
      if (lineIndent > indent) fail('unexpected indentation')
      const content = lines[at].slice(indent)
      if (isSeqItem(content)) return map
      const pair = splitKey(content)
      if (!pair) fail('expected "key: value"')
      if (pair.key === '<<') fail('YAML merge keys are not supported')
      if (Object.hasOwn(map, pair.key)) fail(`duplicate key ${pair.key}`)
      map[pair.key] = parseValueAfterKey(pair.rest, indent, true)
    }
  }
  const parseSequence = (indent) => {
    const list = []
    for (;;) {
      skip()
      if (at >= lines.length) return list
      const lineIndent = indentOf(lines[at])
      if (lineIndent < indent) return list
      if (lineIndent > indent) fail('unexpected indentation')
      const content = lines[at].slice(indent)
      if (!isSeqItem(content)) return list
      const after = content.slice(1)
      const body = after.trimStart()
      if (body === '' || body[0] === '#') {
        at += 1
        skip()
        list.push(at < lines.length && indentOf(lines[at]) > indent ? parseBlock(indentOf(lines[at])) : null)
        continue
      }
      const itemIndent = indent + 1 + (after.length - body.length)
      if (isSeqItem(body) || splitKey(body)) {
        lines[at] = ' '.repeat(itemIndent) + body
        list.push(parseBlock(itemIndent))
        continue
      }
      list.push(parseValueAfterKey(body, indent, false))
    }
  }
  const parseBlock = (indent) => {
    const content = lines[at].slice(indent)
    if (isSeqItem(content)) return parseSequence(indent)
    if (splitKey(content)) return parseMapping(indent)
    return parseValueAfterKey(content, indent - 1, false)
  }
  skip()
  if (at >= lines.length) return null
  const root = parseBlock(indentOf(lines[at]))
  skip()
  if (at < lines.length) fail('unexpected content')
  return root
}

// shell 指令列(GitHub run、npm script、repo 內 shell 檔)切成一個個簡單指令,並記下每個指令「失敗會不會讓後面停下」要用的位置:
// 巢狀深度(if / while / for / case / ( ) / { } / 函式)、是否在條件裡、前後的 && || |、背景、所在清單。
// 字面上的引號、跳脫、$( ) / ` ` 指令替換(內文另外讀)、${ }、heredoc 內文(資料,不讀)、重導向(丟掉)都照 POSIX shell 的切法。
function shellCommands(source) {
  const text = String(source)
  const tokens = []
  const pendingHeredocs = []
  let i = 0
  const n = text.length
  const readBalancedSubstitution = () => {
    let depth = 1
    let j = i + 2
    let quote = null
    for (; j < n; j += 1) {
      const c = text[j]
      if (quote) {
        if (quote === '"' && c === '\\') { j += 1; continue }
        if (c === quote) quote = null
        continue
      }
      if (c === "'" || c === '"') quote = c
      else if (c === '\\') j += 1
      else if (c === '(') depth += 1
      else if (c === ')') { depth -= 1; if (depth === 0) break }
    }
    if (j >= n) throw new Error('unterminated $( in a shell command')
    const inner = text.slice(i + 2, j)
    i = j + 1
    return inner
  }
  const readWord = () => {
    let value = ''
    let quoted = false
    const substitutions = []
    while (i < n) {
      const c = text[i]
      if (/[\s;&|()<>]/.test(c)) break
      if (c === '\\') {
        if (text[i + 1] === '\n') { i += 2; continue }
        value += text[i + 1] ?? ''
        i += 2
        continue
      }
      if (c === "'") {
        const end = text.indexOf("'", i + 1)
        if (end < 0) throw new Error('unterminated single quote in a shell command')
        value += text.slice(i + 1, end)
        i = end + 1
        quoted = true
        continue
      }
      if (c === '$' && text[i + 1] === "'") {
        let j = i + 2
        while (j < n && text[j] !== "'") j += text[j] === '\\' ? 2 : 1
        if (j >= n) throw new Error("unterminated $' in a shell command")
        value += text.slice(i + 2, j)
        i = j + 1
        quoted = true
        continue
      }
      if (c === '"') {
        i += 1
        while (i < n && text[i] !== '"') {
          if (text[i] === '\\' && /["\\$`\n]/.test(text[i + 1] ?? '')) {
            if (text[i + 1] !== '\n') value += text[i + 1]
            i += 2
            continue
          }
          if (text[i] === '$' && text[i + 1] === '(' && text[i + 2] !== '(') { substitutions.push(readBalancedSubstitution()); value += '$(…)'; continue }
          if (text[i] === '`') {
            const end = text.indexOf('`', i + 1)
            if (end < 0) throw new Error('unterminated backquote in a shell command')
            substitutions.push(text.slice(i + 1, end))
            value += '`…`'
            i = end + 1
            continue
          }
          value += text[i]
          i += 1
        }
        if (i >= n) throw new Error('unterminated double quote in a shell command')
        i += 1
        quoted = true
        continue
      }
      if (c === '$' && text[i + 1] === '(') {
        if (text[i + 2] === '(') {
          const end = text.indexOf('))', i + 3)
          if (end < 0) throw new Error('unterminated $(( in a shell command')
          value += text.slice(i, end + 2)
          i = end + 2
          continue
        }
        substitutions.push(readBalancedSubstitution())
        value += '$(…)'
        continue
      }
      if (c === '$' && text[i + 1] === '{') {
        let depth = 0
        let j = i + 1
        for (; j < n; j += 1) {
          if (text[j] === '{') depth += 1
          else if (text[j] === '}') { depth -= 1; if (depth === 0) break }
        }
        if (j >= n) throw new Error('unterminated ${ in a shell command')
        value += text.slice(i, j + 1)
        i = j + 1
        continue
      }
      if (c === '`') {
        const end = text.indexOf('`', i + 1)
        if (end < 0) throw new Error('unterminated backquote in a shell command')
        substitutions.push(text.slice(i + 1, end))
        value += '`…`'
        i = end + 1
        continue
      }
      value += c
      i += 1
    }
    return { word: value, quoted, substitutions }
  }
  const skipBlanks = () => { while (i < n && (text[i] === ' ' || text[i] === '\t' || text[i] === '\r')) i += 1 }
  while (i < n) {
    const c = text[i]
    if (c === '\n') {
      tokens.push({ op: '\n' })
      i += 1
      for (const heredoc of pendingHeredocs.splice(0)) {
        for (;;) {
          if (i >= n) break
          const end = text.indexOf('\n', i)
          const line = text.slice(i, end < 0 ? n : end)
          i = end < 0 ? n : end + 1
          if ((heredoc.dash ? line.replace(/^\t+/, '') : line) === heredoc.delimiter) break
        }
      }
      continue
    }
    if (c === ' ' || c === '\t' || c === '\r') { i += 1; continue }
    if (c === '\\' && text[i + 1] === '\n') { i += 2; continue }
    if (c === '#') { while (i < n && text[i] !== '\n') i += 1; continue }
    if (c === '&' && text[i + 1] === '&') { tokens.push({ op: '&&' }); i += 2; continue }
    if (c === '|' && text[i + 1] === '|') { tokens.push({ op: '||' }); i += 2; continue }
    if (c === '|') { tokens.push({ op: '|' }); i += text[i + 1] === '&' ? 2 : 1; continue }
    if (c === ';') {
      if (text[i + 1] === ';') { tokens.push({ op: ';;' }); i += text[i + 2] === '&' ? 3 : 2; continue }
      if (text[i + 1] === '&') { tokens.push({ op: ';;' }); i += 2; continue }
      tokens.push({ op: ';' })
      i += 1
      continue
    }
    // 重導向(含 fd 前綴 2>&1、&>):運算子與目標都丟掉;<< / <<- 記下 heredoc 的結束字,換行後整段內文跳過(資料,不讀)
    const redirection = /^(?:[0-9]+(?=[<>])|&(?=>))?(?:<<<|<<-|<<|<>|>>|>&|<&|>\||[<>])/.exec(text.slice(i, i + 12))
    if (redirection) {
      i += redirection[0].length
      skipBlanks()
      const target = readWord()
      if (/<<-?$/.test(redirection[0]) && !redirection[0].endsWith('<<<')) pendingHeredocs.push({ delimiter: target.word, dash: redirection[0].endsWith('-') })
      continue
    }
    if (c === '&') { tokens.push({ op: '&' }); i += 1; continue }
    if (c === '(' || c === ')') { tokens.push({ op: c }); i += 1; continue }
    tokens.push(readWord())
  }

  const commands = []
  const stack = []
  let words = []
  let group = 0
  let sepBefore = null
  let negated = false
  const top = () => stack[stack.length - 1]
  const inCondition = () => stack.some((frame) => frame.phase === 'cond')
  const flush = (sepAfter) => {
    let list = words
    words = []
    while (list.length) {
      const first = list[0].quoted ? null : list[0].word
      const frame = top()
      if (frame?.kind === 'case' && frame.phase === 'pattern') {
        if (first === 'esac') { stack.pop(); list = list.slice(1); continue }
        list = []
        break
      }
      if (first === 'if' || first === 'while' || first === 'until') { stack.push({ kind: first === 'if' ? 'if' : 'loop', phase: 'cond' }); list = list.slice(1); continue }
      if (first === 'elif') { if (frame) frame.phase = 'cond'; list = list.slice(1); continue }
      if (first === 'then' || first === 'else' || first === 'do') { if (frame) frame.phase = 'body'; list = list.slice(1); continue }
      if (first === 'fi' || first === 'done' || first === 'esac') { stack.pop(); list = list.slice(1); continue }
      if (first === 'for' || first === 'select') { stack.push({ kind: 'loop', phase: 'header' }); list = []; break }
      if (first === 'case') { stack.push({ kind: 'case', phase: 'pattern' }); list = []; break }
      if (first === '{') { stack.push({ kind: 'brace', phase: 'body' }); list = list.slice(1); continue }
      if (first === '}') { stack.pop(); list = list.slice(1); continue }
      if (first === '!') { negated = true; list = list.slice(1); continue }
      if (first === 'time') { list = list.slice(1); continue }
      if (first === 'function') { list = list.slice(2); continue }
      break
    }
    if (list.length) {
      commands.push({
        words: list.map((token) => token.word),
        substitutions: list.flatMap((token) => token.substitutions),
        depth: stack.length,
        condition: inCondition() || negated,
        group,
        sepBefore,
        sepAfter,
      })
    }
    if (sepAfter === '|' || sepAfter === '&&' || sepAfter === '||') sepBefore = sepAfter
    else {
      sepBefore = null
      negated = false
      group += 1
    }
    if (sepAfter === ';;' && top()?.kind === 'case') top().phase = 'pattern'
  }
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]
    if (!token.op) { words.push(token); continue }
    if (token.op === '(') {
      // name() { … } / function name() { … }:定義不是執行;本體的 { } 照常算一層(裡面的發布照樣讀到,驗證不算數)
      if (words.length && tokens[index + 1]?.op === ')') { words = []; index += 1; continue }
      if (words.length) flush(null)
      if (top()?.kind === 'case' && top().phase === 'pattern') continue
      stack.push({ kind: 'subshell', phase: 'body' })
      continue
    }
    if (token.op === ')') {
      const frame = top()
      if (frame?.kind === 'case' && frame.phase === 'pattern') { words = []; frame.phase = 'body'; continue }
      flush(null)
      if (frame?.kind === 'subshell') stack.pop()
      continue
    }
    flush(token.op)
  }
  flush(null)
  return commands
}

function workflowPathInside(repoRoot, baseDirectory, rawPath) {
  let path = String(rawPath)
    .replace(/^\$\{\{\s*github\.workspace\s*\}\}\//, '')
    .replace(/^\$\{?GITHUB_WORKSPACE\}?\//, '')
  if (!path || /[$`*?]/.test(path) || isAbsolute(path)) return null
  const joined = join(baseDirectory || '.', path).replaceAll('\\', '/')
  if (joined === '..' || joined.startsWith('../') || isAbsolute(joined)) return null
  return joined.replace(/^\.\//, '')
}

function readWorkflowRepositoryText(repoRoot, relativePath) {
  if (!relativePath || relativePath.split('/').some((segment) => !segment || segment === '..')) return null
  let cursor = repoRoot
  const segments = relativePath.split('/')
  for (const [index, segment] of segments.entries()) {
    cursor = join(cursor, segment)
    let info
    try { info = lstatSync(cursor) } catch { return null }
    if (info.isSymbolicLink()) throw new Error(`${relativePath} goes through a symbolic link`)
    if (index === segments.length - 1) {
      if (!info.isFile()) return null
      if (info.size > WORKFLOW_SOURCE_MAX_BYTES) throw new Error(`${relativePath} is larger than ${WORKFLOW_SOURCE_MAX_BYTES} bytes`)
    } else if (!info.isDirectory()) return null
  }
  return readFileSync(cursor, 'utf8')
}

// node 執行的 repo 內 JS 檔:原始碼裡有沒有呼叫 npm 發布。只認呼叫的形狀(引數陣列 / exec 系列字串 / zx / libnpmpublish),
// 訊息或註解裡的「npm publish」字樣、拒絕清單(!['publish', …].includes)都不算。
function javascriptPublishesToNpm(source, path) {
  let code = String(source)
  // 註解的判法只住 lib/source-comments.mjs(認得字串:'src/*' 不會把後面的程式一路當註解吃掉,BL-817 同族)。
  // 判讀收尾對不起來、產品又載不到 TypeScript 時不剝註解:寧可多擋一個寫在註解裡的發布,不漏掉真的發布。
  try { code = maskComments(code, { path }) } catch { /* 原文照判 */ }
  const publishCommand = String.raw`(?:npx\s+(?:-\S+\s+)*)?(?:(?:npm|pnpm|bun)\s+(?:stage\s+)?publish|yarn\s+(?:npm\s+)?publish)\b`
  return [
    /[\w$)\]]\s*\(\s*(?:[^()[\]{};]*?,\s*)?\[\s*(['"`])publish\1/,
    /[\w$)\]]\s*\(\s*(?:[^()[\]{};]*?,\s*)?\[\s*(['"`])stage\1\s*,\s*(['"`])publish\2/,
    /\[\s*['"`]?[\w$.@/-]*npm[\w$.@/-]*['"`]?\s*,\s*(['"`])publish\1/i,
    new RegExp(String.raw`\b(?:exec|execSync|execFile|execFileSync|spawn|spawnSync|execa|execaSync|execCommand|run|sh)\s*\(\s*(['"\`])\s*${publishCommand}`),
    new RegExp(String.raw`\$\`\s*${publishCommand}`),
    /\bfrom\s+['"]libnpmpublish['"]|\b(?:require|import)\(\s*['"]libnpmpublish['"]\s*\)/,
  ].some((pattern) => pattern.test(code))
}

const NPM_PUBLISH_ACTIONS = [
  { action: 'js-devtools/npm-publish', publishes: (inputs) => !/^\s*true\s*$/i.test(String(inputs['dry-run'] ?? '')) },
  { action: 'changesets/action', publishes: (inputs) => typeof inputs.publish === 'string' && inputs.publish.trim() !== '' },
  { action: 'cycjimmy/semantic-release-action', publishes: (inputs) => !/^\s*true\s*$/i.test(String(inputs.dry_run ?? '')) },
  { action: 'codfish/semantic-release-action', publishes: (inputs) => !/^\s*true\s*$/i.test(String(inputs['dry-run'] ?? '')) },
]

// 跑一段腳本的 shell,腳本前面那幾個選項看得懂、而且都不改變「整段照跑」才算會跑。`-n` / `-o noexec` 只查語法,
// `-c` / `-s` 跑的是別的東西;讀不出來 = 當成不會跑(驗證不算數,發布照樣算發布)。
const SHELL_RUN_LETTERS = /^-[abefhilmopuvxBCEHPT]+$/
const SHELL_RUN_LONG_OPTIONS = new Set(['--noprofile', '--norc', '--login', '--posix', '--verbose'])
const SHELL_RUN_NAMED_OPTIONS = new Set(['errexit', 'errtrace', 'nounset', 'pipefail', 'verbose', 'xtrace'])
function shellSettingRunsScript(setting) {
  // GitHub 內建的名字各有固定樣板,都會跑整段(python 也是,但它跑的不是 shell 指令,這裡讀到的驗證不會執行)
  if (['bash', 'sh', 'pwsh', 'powershell', 'cmd'].includes(setting)) return true
  const [name, ...options] = setting.split(/\s+/)
  if (!/^(?:\/\S+\/)?(?:ba|da|z)?sh$/.test(name) || options.pop() !== '{0}') return false
  for (let index = 0; index < options.length; index += 1) {
    if (SHELL_RUN_LONG_OPTIONS.has(options[index])) continue
    if (!SHELL_RUN_LETTERS.test(options[index])) return false
    if (options[index].includes('o') && !SHELL_RUN_NAMED_OPTIONS.has(options[index += 1])) return false
  }
  return true
}
// 指令列上的 `bash -n x.sh`、`bash -nc '…'`、腳本裡的 `set -n`:只查語法,後面的都不執行
const shellArgsSkipCommands = (args) => {
  for (let index = 0; index < args.length && /^-/.test(args[index]); index += 1) {
    if (args[index].startsWith('--')) continue
    if (args[index].includes('n') || (args[index].includes('o') && args[index += 1] === 'noexec')) return true
  }
  return false
}

// 一段 shell 文字(run / npm script / shell 檔)讀出的事件,照執行順序:
//   publish { form, protectedLocal }        —— protectedLocal = 同一段裡較早、失敗就會停下的驗證擋在它前面(或 `驗證 && 發布`)
//   verify  { stopsRest, failsScript }      —— 驗證失敗時:後面的指令還會不會跑 / 這一段會不會以非 0 結束
//   note    { reason }                      —— 有呼叫驗證但不算數的理由(放進訊息)
function analyzeShellForNpmPublish(source, context) {
  const { repoRoot, directory, depth, seen } = context
  let errexit = context.errexit
  let pipefail = context.pipefail
  let restSkipped = false // `set -n`(之後連 set +n 也不會執行)或 `exit` 之後的指令都不執行,驗證不算數
  const events = []
  if (depth > WORKFLOW_SCRIPT_MAX_DEPTH) throw new Error(`scripts call each other more than ${WORKFLOW_SCRIPT_MAX_DEPTH} levels deep, so the rest was not read`)
  const commands = shellCommands(source)
  const lastGroup = commands.length ? commands[commands.length - 1].group : -1
  let stopped = false
  const nested = (text, options) => analyzeShellForNpmPublish(text, { repoRoot, directory: options.directory ?? directory, depth: depth + 1, seen, errexit: options.errexit, pipefail: options.pipefail ?? false })
  // 沒有 package.json = 沒有 script;有卻讀不了(符號連結、過大、不是 JSON)= 丟出 → 該步以儀器失效擋下,不當成沒有 script
  const packageScripts = (dir) => {
    const path = dir ? `${dir}/package.json` : 'package.json'
    const text = readWorkflowRepositoryText(repoRoot, path)
    if (!text) return {}
    let scripts
    try { scripts = JSON.parse(text).scripts } catch (error) { throw new Error(`${path} is not valid JSON: ${error.message}`) }
    return scripts && typeof scripts === 'object' && !Array.isArray(scripts) ? scripts : {}
  }
  const runPackageScript = (name, dir, withPrePost) => {
    const key = `script:${dir}:${name}`
    if (seen.has(key)) return null
    seen.add(key)
    const scripts = packageScripts(dir)
    if (typeof scripts[name] !== 'string') { seen.delete(key); return null }
    const parts = (withPrePost ? [`pre${name}`, name, `post${name}`] : [name]).filter((part) => typeof scripts[part] === 'string')
    const combined = { events: [], failsScript: false }
    for (const part of parts) {
      const result = nested(scripts[part], { errexit: false, directory: dir })
      for (const event of result.events) {
        combined.events.push(event.kind === 'publish' && combined.failsScript ? { ...event, protectedLocal: true } : event)
      }
      if (result.failsScript) combined.failsScript = true
    }
    seen.delete(key)
    return combined
  }
  const runFile = (path, kind, options = {}) => {
    const key = `file:${path}`
    if (seen.has(key)) return null
    // 不存在 = 不是 repo 內的檔(照一般指令);存在卻讀不了(符號連結、過大)= 丟出,該步以儀器失效擋下
    const text = readWorkflowRepositoryText(repoRoot, path)
    if (text === null) return null
    if (kind === 'javascript') return { events: javascriptPublishesToNpm(text, path) ? [{ kind: 'publish', form: `node ${path} (calls npm publish)`, protectedLocal: false }] : [], failsScript: false }
    seen.add(key)
    const result = nested(text, { errexit: Boolean(options.errexit), directory })
    seen.delete(key)
    return result
  }
  const classify = (rawWords) => {
    let words = rawWords.slice()
    const isAssignment = (word) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(word)
    const base = (word) => String(word ?? '').split('/').pop().replace(/@[^@/]*$/, '')
    const dropFlags = (list, valueFlags) => {
      const rest = list.slice()
      while (rest.length && /^-/.test(rest[0]) && rest[0] !== '--') {
        const flag = rest.shift()
        if (valueFlags.test(flag) && !flag.includes('=')) rest.shift()
      }
      if (rest[0] === '--') rest.shift()
      return rest
    }
    while (words.length && isAssignment(words[0])) words.shift()
    for (let guard = 0; guard < 12 && words.length; guard += 1) {
      const tool = base(words[0])
      if (tool === 'env') {
        words = words.slice(1)
        while (words.length && (/^-/.test(words[0]) || isAssignment(words[0]))) {
          const flag = words.shift()
          if (/^(?:-u|--unset|-C|--chdir|-S|--split-string)$/.test(flag)) words.shift()
        }
        continue
      }
      if (tool === 'sudo') { words = dropFlags(words.slice(1), /^-[ugCDhprRT]$|^--(?:user|group|chdir|prompt|role|type)$/); while (words.length && isAssignment(words[0])) words.shift(); continue }
      if (['time', 'nice', 'nohup', 'command', 'exec', 'builtin', 'stdbuf', 'timeout'].includes(tool)) {
        words = dropFlags(words.slice(1), /^-[nkso]$|^--(?:adjustment|signal|kill-after)$/)
        if (tool === 'timeout' && words.length) words.shift()
        continue
      }
      if (tool === 'xargs') { words = dropFlags(words.slice(1), /^-[nIPLdEsa]$|^--(?:max-args|replace|max-procs|max-lines|delimiter|eof|max-chars|arg-file)$/); continue }
      if (['npx', 'pnpx', 'bunx'].includes(tool)) { words = dropFlags(words.slice(1), /^-[pc]$|^--(?:package|call)$/); continue }
      if (tool === 'corepack') { words = words.slice(1); continue }
      if (['npm', 'pnpm', 'yarn', 'bun'].includes(tool)) {
        const rest = dropFlags(words.slice(1), /^-[wCF]$|^--(?:workspace|prefix|userconfig|globalconfig|registry|cache|dir|filter|loglevel|cwd)$/)
        if (['exec', 'x', 'dlx'].includes(rest[0])) { words = dropFlags(rest.slice(1), /^-[pcwC]$|^--(?:package|call|workspace|prefix|registry|userconfig)$/); continue }
      }
      break
    }
    if (!words.length) return { kind: 'other' }
    const tool = base(words[0])
    const args = words.slice(1)
    const dryRun = args.some((arg) => arg === '--dry-run' || arg === '--dry-run=true')
    const publish = (form) => (dryRun ? { kind: 'other' } : { kind: 'publish', form })
    const workspaceDirectory = (list) => {
      const index = list.findIndex((arg) => /^(?:-w|--workspace|--prefix|-C|--dir)(?:=|$)/.test(arg))
      if (index < 0) return directory
      const value = list[index].includes('=') ? list[index].split('=').slice(1).join('=') : list[index + 1]
      return workflowPathInside(repoRoot, directory, value) ?? directory
    }
    if (tool === 'exit') return { kind: 'exit', code: args[0] }
    if (tool === 'set') return { kind: 'set', args }
    if (tool === 'npm') {
      const rest = dropFlags(args, /^-[wC]$|^--(?:workspace|prefix|userconfig|globalconfig|registry|cache|loglevel)$/)
      const sub = rest[0]
      if (sub === 'publish') return publish('npm publish')
      if (sub === 'stage' && rest[1] === 'publish') return publish('npm stage publish')
      const scriptName = ['run', 'run-script', 'rum', 'urn'].includes(sub)
        ? dropFlags(rest.slice(1), /^-[wC]$|^--(?:workspace|prefix)$/)[0]
        : ['test', 't', 'tst', 'start', 'restart'].includes(sub) ? ({ t: 'test', tst: 'test' }[sub] ?? sub) : null
      if (scriptName) return { kind: 'nested', run: () => runPackageScript(scriptName, workspaceDirectory(args), true), form: `npm run ${scriptName}` }
      return { kind: 'other' }
    }
    if (tool === 'pnpm' || tool === 'yarn' || tool === 'bun') {
      const rest = dropFlags(args, /^-[CF]$|^--(?:filter|dir|cwd|workspace|registry)$/)
      const sub = rest[0]
      if (sub === 'publish') return publish(`${tool} publish`)
      if (tool === 'pnpm' && ['recursive', 'm', 'multi'].includes(sub) && rest[1] === 'publish') return publish('pnpm publish')
      if (tool === 'yarn' && sub === 'npm' && rest[1] === 'publish') return publish('yarn npm publish')
      if (tool === 'yarn' && sub === 'workspaces' && rest.slice(1).some((arg, index, list) => arg === 'npm' && list[index + 1] === 'publish')) return publish('yarn workspaces foreach npm publish')
      if (tool === 'yarn' && sub === 'workspace' && rest.length > 2) return classify(rest.slice(2))
      if (sub === 'run' || sub === 'run-script') return { kind: 'nested', run: () => runPackageScript(rest[1], workspaceDirectory(args), false), form: `${tool} run ${rest[1]}` }
      const builtins = new Set(['install', 'i', 'add', 'remove', 'rm', 'ci', 'update', 'up', 'view', 'info', 'pack', 'link', 'unlink', 'audit', 'outdated', 'why', 'list', 'ls', 'config', 'init', 'create', 'login', 'logout', 'whoami', 'version', 'patch', 'store', 'cache', 'dedupe', 'prune', 'rebuild', 'setup', 'env', 'import', 'fetch', 'licenses', 'plugin', 'set', 'constraints', 'dlx', 'exec', 'x', 'node', 'help'])
      if (sub && !builtins.has(sub)) {
        if (typeof packageScripts(workspaceDirectory(args))[sub] === 'string') return { kind: 'nested', run: () => runPackageScript(sub, workspaceDirectory(args), false), form: `${tool} ${sub}` }
        return classify(rest)
      }
      return { kind: 'other' }
    }
    if ((tool === 'changeset' || tool === 'changesets') && args.includes('publish')) return publish('changeset publish')
    if (tool === 'lerna' && args[0] === 'publish') return publish('lerna publish')
    if (tool === 'semantic-release') return args.some((arg) => arg === '-d' || arg === '--dry-run') ? { kind: 'other' } : publish('semantic-release')
    if (tool === 'release-it') {
      if (args.some((arg) => arg === '-d' || arg === '--no-npm' || arg === '--no-npm.publish' || arg === '--npm.publish=false')) return { kind: 'other' }
      return publish('release-it')
    }
    if (tool === 'nx' && args[0] === 'release') {
      if (args[1] === 'publish') return publish('nx release publish')
      if ((args[1] === undefined || args[1].startsWith('-')) && !args.some((arg) => arg === '--skip-publish' || arg === '-d')) return publish('nx release')
      return { kind: 'other' }
    }
    if (tool === 'node' || tool === 'nodejs') {
      if (args.some((arg) => /^(?:-e|--eval|-p|--print|--test|-c|--check|-v|--version|-h|--help)$/.test(arg))) return { kind: 'other' }
      const rest = dropFlags(args, /^-r$|^--(?:require|import|loader|experimental-loader|conditions|input-type|env-file|stack-size)$|^-C$/)
      const path = workflowPathInside(repoRoot, directory, rest[0])
      if (!path) return { kind: 'other' }
      if (path === REGISTRY_INSTALL_VERIFIER) {
        const candidates = rest.slice(1)
        const index = candidates.findIndex((arg) => arg === '--candidate' || arg.startsWith('--candidate='))
        const value = index < 0 ? '' : candidates[index] === '--candidate' ? (candidates[index + 1] ?? '') : candidates[index].slice('--candidate='.length)
        return value && !value.startsWith('-') ? { kind: 'verify' } : { kind: 'note', reason: `${REGISTRY_INSTALL_VERIFIER} is called without --candidate=<the .tgz it checks>` }
      }
      if (/\.(?:mjs|cjs|js)$/.test(path)) return { kind: 'nested', run: () => runFile(path, 'javascript'), form: `node ${path}` }
      return { kind: 'other' }
    }
    if (['bash', 'sh', 'zsh', 'dash'].includes(tool)) {
      const errexitFlag = args.some((arg) => /^-[a-z]*e[a-z]*$/.test(arg))
      // 只查語法的那一段:裡面的發布照樣算發布,驗證不算數
      const syntaxOnly = shellArgsSkipCommands(args)
      const runNested = (run) => () => {
        const result = run()
        if (!result || !syntaxOnly) return result
        return { events: result.events.map((event) => (event.kind === 'verify' ? { kind: 'note', reason: `${tool} runs with -n, so it only checks the syntax and runs nothing` } : event)), failsScript: false }
      }
      const commandIndex = args.findIndex((arg) => /^-[a-z]*c[a-z]*$/.test(arg))
      if (commandIndex >= 0) {
        const text = args[commandIndex + 1] ?? ''
        return { kind: 'nested', run: runNested(() => nested(text, { errexit: errexitFlag })), form: `${tool} -c` }
      }
      const file = dropFlags(args, /^-o$/)[0]
      const path = workflowPathInside(repoRoot, directory, file)
      return path ? { kind: 'nested', run: runNested(() => runFile(path, 'shell', { errexit: errexitFlag })), form: `${tool} ${path}` } : { kind: 'other' }
    }
    if (/\//.test(words[0])) {
      const path = workflowPathInside(repoRoot, directory, words[0])
      if (!path) return { kind: 'other' }
      if (/\.(?:mjs|cjs|js)$/.test(path)) return { kind: 'nested', run: () => runFile(path, 'javascript'), form: path }
      let head = ''
      try { head = (readWorkflowRepositoryText(repoRoot, path) || '').split('\n', 1)[0] } catch {}
      if (/\.(?:sh|bash)$/.test(path) || /^#!.*\b(?:ba|z|da)?sh\b/.test(head)) return { kind: 'nested', run: () => runFile(path, 'shell', { errexit: /^#!.*\s-[a-z]*e/.test(head) }), form: path }
      if (/^#!.*\bnode\b/.test(head)) return { kind: 'nested', run: () => runFile(path, 'javascript'), form: path }
    }
    return { kind: 'other' }
  }
  const pipelineEnd = (index) => { let end = index; while (commands[end].sepAfter === '|' && end + 1 < commands.length) end += 1; return end }
  const pipelineStart = (index) => { let start = index; while (start > 0 && commands[start].sepBefore === '|') start -= 1; return start }
  const guardedBy = []
  for (let index = 0; index < commands.length; index += 1) {
    const command = commands[index]
    for (const substitution of command.substitutions) {
      for (const event of nested(substitution, { errexit: false }).events) {
        if (event.kind === 'publish') events.push(stopped ? { ...event, protectedLocal: true } : event)
      }
    }
    const result = classify(command.words)
    const start = pipelineStart(index)
    const end = pipelineEnd(index)
    const andOrBefore = commands[start].sepBefore === '&&' || commands[start].sepBefore === '||' ? commands[start].sepBefore : null
    const andOrAfter = commands[end].sepAfter === '&&' || commands[end].sepAfter === '||' ? commands[end].sepAfter : null
    // `驗證 && … && 發布`:同一清單裡、驗證之後只以 && 相連的指令都被它擋住
    const guarded = guardedBy.some((guard) => guard.group === command.group && guard.index < index && commands.slice(guard.end, index).every((between) => between.sepAfter === '&&' || between.sepAfter === '|'))
    if (result.kind === 'set' && command.depth === 0 && !command.condition) {
      if (shellArgsSkipCommands(result.args)) restSkipped = true
      for (let argIndex = 0; argIndex < result.args.length; argIndex += 1) {
        const arg = result.args[argIndex]
        if (/^[-+][a-zA-Z]+$/.test(arg)) {
          const on = arg[0] === '-'
          if (arg.includes('e')) errexit = on
          if (arg.includes('o')) {
            const option = result.args[argIndex + 1]
            if (option === 'errexit') errexit = on
            if (option === 'pipefail') pipefail = on
            argIndex += 1
          }
        }
      }
      continue
    }
    if (result.kind === 'exit' && command.depth === 0 && !command.condition && !andOrBefore && !andOrAfter && start === end) restSkipped = true
    let nestedResult = null
    if (result.kind === 'nested') nestedResult = result.run()
    if (result.kind === 'publish') events.push({ kind: 'publish', form: result.form, protectedLocal: stopped || guarded })
    if (nestedResult) {
      for (const event of nestedResult.events) {
        if (event.kind === 'publish') events.push(stopped || guarded ? { ...event, protectedLocal: true } : event)
        else if (event.kind === 'note') events.push(event)
      }
    }
    if (result.kind === 'note') events.push({ kind: 'note', reason: result.reason })
    const verifies = result.kind === 'verify' || Boolean(nestedResult?.failsScript)
    if (!verifies) continue
    const background = commands.slice(index).find((later) => later.group === command.group && !['&&', '||', '|'].includes(later.sepAfter))?.sepAfter === '&'
    const pipelineOk = end === index || pipefail
    const positioned = !restSkipped && command.depth === 0 && !command.condition && andOrBefore === null && pipelineOk && !background
    // `驗證 || exit 1`:失敗時整段以非 0 結束,等同擋住;`|| true` / `|| echo …` 之類吃掉失敗,不算
    const follower = commands[end + 1]
    const exitsOnFailure = andOrAfter === '||' && Boolean(follower) && follower.sepAfter !== '|' && !['&&', '||'].includes(follower.sepAfter) && (() => {
      const next = classify(follower.words)
      return next.kind === 'exit' && /^[1-9][0-9]*$/.test(String(next.code ?? ''))
    })()
    const stopsRest = positioned && ((andOrAfter === null && errexit) || exitsOnFailure)
    const failsScript = stopsRest || (positioned && andOrAfter !== '||' && command.group === lastGroup)
    if (positioned && andOrAfter === '&&') guardedBy.push({ group: command.group, index, end })
    let reason = null
    if (!stopsRest && !failsScript && andOrAfter !== '&&') {
      reason = restSkipped ? 'it comes after set -n or exit, so the shell never runs it'
        : command.depth > 0 || command.condition ? 'it runs inside an if / while / ! condition or a nested block'
        : andOrBefore ? `it runs only after another command (${andOrBefore})`
          : !pipelineOk ? 'it is piped into another command without pipefail'
            : background ? 'it runs in the background'
              : andOrAfter === '||' ? 'its failure is handled by || (only `|| exit 1` keeps it blocking)'
                : 'a failure does not stop the script (set +e, or the script does not stop on errors)'
    }
    events.push({ kind: 'verify', stopsRest, failsScript, ...(reason ? { reason } : {}) })
    if (stopsRest) stopped = true
  }
  return { events, failsScript: events.some((event) => event.kind === 'verify' && event.failsScript) }
}

function npmPublishVerificationOfRepository(repoRoot) {
  const result = { workflows: 0, publishSteps: 0, verifiedPublishSteps: 0, publishes: [], diagnostics: [] }
  const add = (message, evidenceText) => result.diagnostics.push({ ruleId: NPM_PUBLISH_RULE, severity: 'BLOCKER', message, ...(evidenceText ? { evidence: evidenceText } : {}) })
  const directory = join(repoRoot, '.github', 'workflows')
  let names
  try {
    for (const [index, segment] of ['.github', 'workflows'].entries()) {
      const info = lstatSync(join(repoRoot, ...['.github', 'workflows'].slice(0, index + 1)))
      if (info.isSymbolicLink() || !info.isDirectory()) throw new Error(`${segment} is not a real directory`)
    }
    names = readdirSync(directory).filter((name) => /\.ya?ml$/.test(name)).sort()
  } catch (error) {
    if (error?.code === 'ENOENT') return result
    add('.github/workflows cannot be read, so whether a workflow publishes to npm before the shared install verification cannot be checked (instrument failure)', error?.message || String(error))
    return result
  }
  const overridesFailure = (condition) => /\b(?:always|failure|cancelled)\s*\(\s*\)/.test(String(condition ?? ''))
  const neverRuns = (condition) => /^\s*(?:\$\{\{\s*)?false\s*(?:\}\})?\s*$/i.test(String(condition ?? 'x'))
  const continuesOnError = (value) => value !== undefined && value !== null && !/^\s*false\s*$/i.test(String(value))
  for (const name of names) {
    const file = `.github/workflows/${name}`
    result.workflows += 1
    let document
    try {
      const text = readWorkflowRepositoryText(repoRoot, file)
      if (text === null) throw new Error(`${file} is not a regular file`)
      document = parseWorkflowYaml(text)
    } catch (error) {
      add(`${file} cannot be read, so whether it publishes to npm before the shared install verification cannot be checked (instrument failure: fix the file, or report the YAML form to the design system)`, error?.message || String(error))
      continue
    }
    const jobs = document?.jobs
    if (jobs === undefined || jobs === null) continue
    if (typeof jobs !== 'object' || Array.isArray(jobs)) {
      add(`${file} has a jobs key that is not a mapping, so it cannot be checked (instrument failure)`)
      continue
    }
    const defaults = (owner) => (owner?.defaults && typeof owner.defaults === 'object' ? owner.defaults.run ?? {} : {})
    const workflowDefaults = defaults(document)
    const jobInfo = new Map()
    try {
      for (const [jobId, job] of Object.entries(jobs)) {
        if (!job || typeof job !== 'object' || Array.isArray(job)) continue
        const jobDefaults = defaults(job)
        const needs = typeof job.needs === 'string' ? [job.needs] : Array.isArray(job.needs) ? job.needs.map(String) : []
        const steps = Array.isArray(job.steps) ? job.steps : []
        const analyzed = steps.map((step, index) => {
          const label = step && typeof step === 'object' ? String(step.name ?? step.id ?? step.uses ?? `step ${index + 1}`) : `step ${index + 1}`
          const line = step?.[workflowLineKey] ?? job[workflowLineKey] ?? 1
          const empty = { label, line, events: [], verifies: false }
          if (!step || typeof step !== 'object' || neverRuns(step.if ?? 'true')) return empty
          if (typeof step.uses === 'string') {
            const action = step.uses.toLowerCase().split('@')[0]
            const inputs = step.with && typeof step.with === 'object' ? step.with : {}
            const known = NPM_PUBLISH_ACTIONS.find((entry) => action === entry.action || action.startsWith(`${entry.action}/`))
            return known && known.publishes(inputs) ? { ...empty, events: [{ kind: 'publish', form: `uses: ${step.uses.split('@')[0]}`, protectedLocal: false }] } : empty
          }
          if (typeof step.run !== 'string') return empty
          // GitHub 的 shell:沒寫 = bash -e {0}(沒有 pipefail);shell: bash = bash --noprofile --norc -eo pipefail {0};shell: sh = sh -e {0};
          // 自訂樣板照它自己的旗標;pwsh / python 等不當成「失敗就停」(只有最後一行的結束碼決定該步成敗)。
          const declaredShell = step.shell || jobDefaults.shell || workflowDefaults.shell // 空字串 = 沒寫,退回上一層
          const shell = declaredShell ? String(declaredShell).trim() : null
          const runsScript = shell === null || shellSettingRunsScript(shell)
          const posix = shell === null || /^(?:bash|sh)$/.test(shell) || /^(?:\/\S+\/)?(?:ba|da|z)?sh\b/.test(shell)
          const errexit = shell === null || shell === 'bash' || shell === 'sh' || (posix && /\s-[a-z]*e[a-z]*\b|-o\s+errexit/.test(shell))
          const pipefail = shell === 'bash' || (shell !== null && /pipefail/.test(shell))
          const workingDirectory = step['working-directory'] ?? jobDefaults['working-directory'] ?? workflowDefaults['working-directory']
          const directory = workingDirectory === undefined ? '' : workflowPathInside(repoRoot, '', String(workingDirectory)) ?? ''
          const analysis = analyzeShellForNpmPublish(step.run, { repoRoot, directory, depth: 0, seen: new Set(), errexit, pipefail })
          const countable = !continuesOnError(step['continue-on-error'])
          const events = analysis.events.map((event) => (event.kind !== 'verify' ? event
            : !runsScript ? { ...event, stopsRest: false, failsScript: false, reason: `the step's shell setting (${shell}) does not run the script, or is not one this check can read (use shell: bash for this step)` }
              : !countable ? { ...event, failsScript: false, reason: 'the step has continue-on-error' } : event))
          return { label, line, events, verifies: runsScript && countable && analysis.failsScript }
        })
        jobInfo.set(jobId, {
          job,
          needs,
          analyzed,
          verifies: !continuesOnError(job['continue-on-error']) && !neverRuns(job.if ?? 'true') && analyzed.some((step) => step.verifies),
        })
      }
    } catch (error) {
      add(`${file} has a run command that cannot be read, so whether it publishes to npm before the shared install verification cannot be checked (instrument failure)`, error?.message || String(error))
      continue
    }
    const guardedAncestors = (jobId) => {
      const seen = new Set()
      const queue = [...(jobInfo.get(jobId)?.needs ?? [])]
      while (queue.length) {
        const dependency = queue.shift()
        if (seen.has(dependency)) continue
        seen.add(dependency)
        const info = jobInfo.get(dependency)
        if (info && !overridesFailure(info.job.if)) queue.push(...info.needs)
      }
      return seen
    }
    const notes = []
    for (const [jobId, info] of jobInfo) {
      for (const step of info.analyzed) {
        for (const event of step.events) {
          if ((event.kind === 'note' || (event.kind === 'verify' && !event.failsScript && !event.stopsRest)) && event.reason) notes.push(`line ${step.line} (job "${jobId}"): ${event.reason}`)
        }
      }
    }
    for (const [jobId, info] of jobInfo) {
      info.analyzed.forEach((step, index) => {
        const publishes = step.events.filter((event) => event.kind === 'publish')
        if (!publishes.length) return
        result.publishSteps += 1
        const stepIf = info.job.steps[index]?.if
        const earlierStep = !overridesFailure(stepIf) && info.analyzed.slice(0, index).some((earlier) => earlier.verifies)
        const neededJob = !overridesFailure(info.job.if) && [...guardedAncestors(jobId)].some((dependency) => jobInfo.get(dependency)?.verifies)
        const unprotected = publishes.filter((event) => !event.protectedLocal && !earlierStep && !neededJob)
        result.publishes.push({ workflow: file, job: jobId, step: step.label, line: step.line, forms: [...new Set(publishes.map((event) => event.form))], verified: unprotected.length === 0 })
        if (!unprotected.length) { result.verifiedPublishSteps += 1; return }
        const forms = [...new Set(unprotected.map((event) => event.form))].join(', ')
        add(
          `${file}:${step.line} (job "${jobId}", step "${step.label}") publishes to npm (${forms}) without the shared install verification running before it. `
          + `Add this line before it, in an earlier step of the same job or in a job this job needs: ${REGISTRY_INSTALL_LINE}`,
          notes.length ? `calls that do not count: ${notes.join('; ')}` : undefined,
        )
      })
    }
  }
  return result
}

if (args.includes('--npm-publish-verification')) {
  const verification = npmPublishVerificationOfRepository(repo)
  const ok = verification.diagnostics.length === 0
  const applicable = verification.publishSteps > 0 || !ok
  const output = asJson
    ? `${JSON.stringify({ schemaVersion: 1, ok, applicable, ...verification }, null, 2)}\n`
    : [
        `${ok ? '✅' : '❌'} npm publish verification (${NPM_PUBLISH_RULE}): ${!applicable ? 'not applicable (no workflow publishes to npm)' : ok ? 'PASS' : 'FAIL'} (${verification.workflows} workflows, ${verification.publishSteps} publish steps)`,
        ...verification.publishes.map((publish) => `   ${publish.verified ? 'verified' : 'NOT VERIFIED'} ${publish.workflow}:${publish.line} ${publish.job} / ${publish.step}: ${publish.forms.join(', ')}`),
        ...verification.diagnostics.map((item) => `   ${item.severity} ${item.ruleId}: ${item.message}${item.evidence ? ` (${item.evidence})` : ''}`),
      ].join('\n') + '\n'
  // 管線上的 stdout 是非同步的:等寫完再結束,也擋住下面的完整檢查不往下跑(同檔末尾 2026-11-27 那段的理由)
  await new Promise((resolveWrite) => process.stdout.write(output, resolveWrite))
  process.exit(ok ? 0 : 1)
}
// A local preview is never a release receipt. Re-enter once with fresh state and
// the complete plan if the worktree changes under a preview. No shell or mutable
// child checker is launched to decide what counts as a complete check.
const localPreview = args.includes('--preview-changes') && !replayReference
  && contentDebtProposalMode === undefined && !process.env.CI && !process.env.GITHUB_ACTIONS && !process.env.GITLAB_CI
for (let tryPreview = localPreview; ; tryPreview = false) {
const canonicalOutputRoots = new Set()
const canonicalReplayExcludedRoots = new Set()
const canonicalReplayExcludedFiles = new Set()
const discoveryTraversalExcludedRoots = new Set()
const exactSemver = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?(?:\+[0-9A-Za-z][0-9A-Za-z.-]*)?$/
const stableVersionAtLeast = (value, minimum) => {
  const parse = version => typeof version === 'string'
    ? version.match(/^(\d+)\.(\d+)\.(\d+)(?:\+[0-9A-Za-z.-]+)?$/)?.slice(1, 4).map(Number)
    : null
  const observed = parse(value)
  const required = parse(minimum)
  if (!observed || !required) return false
  for (let index = 0; index < 3; index += 1) {
    if (observed[index] !== required[index]) return observed[index] > required[index]
  }
  return true
}
const pathsOverlap = (left, right) => left === right || left.startsWith(`${right}/`) || right.startsWith(`${left}/`)
const canonicalManagedRepositoryPath = (value) => (
  typeof value === 'string'
  && value.length > 0
  && value === value.normalize('NFC')
  && !value.includes('\\')
  && !value.includes('\0')
  && !isAbsolute(value)
  && value.split('/').every((segment) => segment && segment !== '.' && segment !== '..')
  && value.split('/')[0] !== '.git'
)
const portablePathKey = (value) => String(value).split('/')
  .map((segment) => segment.normalize('NFC').toLocaleLowerCase('en-US').normalize('NFC'))
  .join('/')
const diagnostics = []
const evidence = {}
const add = (ruleId, severity, message, detail = undefined) => diagnostics.push({ ruleId, severity, message, ...(detail ? { evidence: detail } : {}) })
// GOV-NPM-PUBLISH-001(BL-514):判定在檔頭「發布到 npm 之前先跑共用安裝驗證」那段,--npm-publish-verification 只跑它就結束;完整檢查照樣跑同一支。
const npmPublishVerification = npmPublishVerificationOfRepository(repo)
evidence.npmPublishVerification = {
  workflows: npmPublishVerification.workflows,
  publishSteps: npmPublishVerification.publishSteps,
  verifiedPublishSteps: npmPublishVerification.verifiedPublishSteps,
  applicable: npmPublishVerification.publishSteps > 0 || npmPublishVerification.diagnostics.length > 0,
}
for (const item of npmPublishVerification.diagnostics) add(item.ruleId, item.severity, item.message, item.evidence)
const sha256 = (content) => createHash('sha256').update(content).digest('hex')
const fileSha = (path) => sha256(readFileSync(path))
const sameStableFileIdentity = (left, right) => (
  left.dev === right.dev
  && left.ino === right.ino
  && left.mode === right.mode
  && left.nlink === right.nlink
  && left.size === right.size
  && left.mtimeNs === right.mtimeNs
  && left.ctimeNs === right.ctimeNs
)
const captureStableRegularFile = (path, maxBytes, label) => {
  let descriptor
  try {
    const beforePath = lstatSync(path, { bigint: true })
    if (
      !beforePath.isFile()
      || beforePath.isSymbolicLink()
      || beforePath.nlink !== 1n
      || beforePath.size > BigInt(maxBytes)
      || realpathSync(path) !== resolve(path)
    ) throw new Error(`${label} is not one bounded single-link regular file`)
    descriptor = openSync(
      path,
      fsConstants.O_RDONLY
        | (fsConstants.O_CLOEXEC ?? 0)
        | (fsConstants.O_NOFOLLOW ?? 0),
    )
    const before = fstatSync(descriptor, { bigint: true })
    if (!sameStableFileIdentity(beforePath, before)) throw new Error(`${label} changed before open`)
    const bytes = readFileSync(descriptor)
    const after = fstatSync(descriptor, { bigint: true })
    const afterPath = lstatSync(path, { bigint: true })
    if (
      !sameStableFileIdentity(before, after)
      || !sameStableFileIdentity(after, afterPath)
      || BigInt(bytes.length) !== before.size
    ) throw new Error(`${label} changed while captured`)
    return Object.freeze({ bytes, info: after, sha256: sha256(bytes) })
  } finally {
    if (descriptor !== undefined) closeSync(descriptor)
  }
}
const pathEntryExists = (path) => {
  try { lstatSync(path); return true }
  catch (error) {
    if (error?.code === 'ENOENT') return false
    throw error
  }
}
const permissionDenied = (error) => error?.code === 'EPERM' || error?.code === 'EACCES'
// Local provider sandboxes legitimately deny credential-class paths (for example ./.env.*) that
// the repository may track as inert templates (.env.example). A denied metadata/content read is
// evidence about the runtime, not about the repository: record it as a deterministic WARNING and
// a distinct inventory row so a degraded local attestation can never collide with the fully
// readable CI hard-gate attestation, instead of crashing the whole check.
const sandboxDeniedPaths = new Set()
const noteSandboxDenied = (path) => {
  const rel = relative(repo, resolve(path)).replaceAll('\\', '/')
  if (!sandboxDeniedPaths.has(rel)) {
    sandboxDeniedPaths.add(rel)
    add('GOV-SANDBOX-001', 'WARNING', `path is unreadable in this sandboxed runtime; full verification defers to the unsandboxed CI hard gate:${rel}`)
  }
  return rel
}
const lstatIfReadable = (path) => {
  try { return lstatSync(path) }
  catch (error) {
    if (!permissionDenied(error)) throw error
    noteSandboxDenied(path)
    return null
  }
}
const readdirIfReadable = (path, options) => {
  try { return readdirSync(path, options) }
  catch (error) {
    if (!permissionDenied(error)) throw error
    noteSandboxDenied(path)
    return null
  }
}
const unsafePathReports = new Set()
const repositoryRootSafe = pathEntryExists(repo) && !lstatSync(repo).isSymbolicLink() && lstatSync(repo).isDirectory()
if (pathEntryExists(join(repo, 'npm-shrinkwrap.json'))) {
  add(
    'GOV-LOCK-001',
    'BLOCKER',
    'root npm-shrinkwrap.json is forbidden; authenticated package-lock.json is the sole dependency lock authority',
  )
}
const repositoryPathIsSafe = (path) => {
  if (!repositoryRootSafe) return false
  const absolute = resolve(path)
  const rel = relative(repo, absolute)
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    if (!unsafePathReports.has(absolute)) add('GOV-SYMLINK-001', 'BLOCKER', `governance path escapes repository:${absolute}`)
    unsafePathReports.add(absolute)
    return false
  }
  let cursor = repo
  for (const part of rel.split(sep).filter(Boolean)) {
    cursor = join(cursor, part)
    if (!pathEntryExists(cursor)) return true
    if (lstatSync(cursor).isSymbolicLink()) {
      if (!unsafePathReports.has(cursor)) add('GOV-SYMLINK-001', 'BLOCKER', `governance path contains symlink component:${relative(repo, cursor)}`)
      unsafePathReports.add(cursor)
      return false
    }
  }
  return true
}
if (!repositoryRootSafe) {
  add('GOV-SYMLINK-001', 'BLOCKER', 'repository root must be a real non-symlink directory')
}
let closedToolProfile = null
if (repositoryRootSafe) {
  try {
    closedToolProfile = materializeClosedHookToolProfile({ repoRoot: repo })
    closedToolProfile.verify()
  } catch (error) {
    add('GOV-RUNTIME-001', 'BLOCKER', 'closed governance tool profile is unavailable', error.message)
  }
}
let closedRepositoryGitReady = false
if (repositoryRootSafe) {
  try {
    const topLevel = runClosedGit(['rev-parse', '--show-toplevel'], {
      cwd: repo,
      maxOutputBytes: 1024 * 1024,
      timeoutMs: 3000,
    })
    if (topLevel.status === 0 && typeof topLevel.stdout === 'string' && topLevel.stdout.trim()) {
      const observedTopLevel = realpathSync(resolve(topLevel.stdout.trim()))
      if (observedTopLevel !== repo) {
        add('GOV-INVENTORY-001', 'BLOCKER', 'consumer repository must be the exact closed Git top-level')
      } else {
        assertClosedGitLocalConfiguration(repo)
        closedRepositoryGitReady = true
      }
    }
  } catch (error) {
    add('GOV-INVENTORY-001', 'BLOCKER', 'consumer repository Git configuration is unsafe', error.message)
  }
}
let externalGovernanceRoot = null
const externalGovernancePathIsSafe = (path) => {
  if (!externalGovernanceRoot) return false
  const absolute = resolve(path)
  const rel = relative(externalGovernanceRoot, absolute)
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return false
  let cursor = externalGovernanceRoot
  for (const part of rel.split(sep).filter(Boolean)) {
    cursor = join(cursor, part)
    if (!pathEntryExists(cursor)) return true
    if (lstatSync(cursor).isSymbolicLink()) return false
  }
  return true
}
const governancePathIsSafe = path => {
  const absolute = resolve(path)
  const rel = relative(repo, absolute)
  const contained = rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
  return contained ? repositoryPathIsSafe(absolute) : externalGovernancePathIsSafe(absolute)
}
const isRegularFile = (path) => {
  if (!governancePathIsSafe(path) || !pathEntryExists(path)) return false
  const info = lstatSync(path)
  return info.isFile() && !info.isSymbolicLink() && info.nlink === 1
}
const readJson = (path, ruleId) => {
  if (!isRegularFile(path)) { add(ruleId, 'BLOCKER', `${relative(repo, path)} missing or not a regular non-symlink file`); return null }
  try { return JSON.parse(readFileSync(path, 'utf8')) }
  catch (error) { add(ruleId, 'BLOCKER', `${relative(repo, path)} invalid JSON`, error.message); return null }
}
const treeInventory = (root, { frozenCanonicalSnapshot = false } = {}) => {
  if (!existsSync(root)) return null
  const rows = []
  const visit = (absolute, rel = '') => {
    const stat = lstatSync(absolute)
    const observedMode = stat.mode & 0o777
    let projectedMode = observedMode
    if (frozenCanonicalSnapshot) {
      if (stat.isDirectory() && observedMode === 0o500) projectedMode = 0o755
      else if (stat.isFile() && observedMode === 0o400) projectedMode = 0o644
      else if (stat.isFile() && observedMode === 0o500) projectedMode = 0o755
      else projectedMode = -1
    }
    const mode = projectedMode < 0
      ? `invalid-frozen-${observedMode.toString(8).padStart(4, '0')}`
      : projectedMode.toString(8).padStart(4, '0')
    if (stat.isSymbolicLink()) { rows.push(`link:${rel}:${mode}:${readlinkSync(absolute)}`); return }
    if (stat.isDirectory()) {
      rows.push(`dir:${rel || '.'}:${mode}`)
      for (const name of readdirSync(absolute).sort()) visit(join(absolute, name), rel ? `${rel}/${name}` : name)
      return
    }
    if (stat.isFile()) rows.push(`file:${rel}:${mode}:links=${stat.nlink}:${fileSha(absolute)}`)
    else rows.push(`unsupported:${rel}:${mode}`)
  }
  visit(root)
  return rows
}
const assertTreeEqual = (ruleId, label, actual, canonical) => {
  if (!governancePathIsSafe(actual) || !governancePathIsSafe(canonical)) {
    add(ruleId, 'BLOCKER', `${label} contains an unsafe symlink path component`)
    return false
  }
  const isFrozenCanonicalPath = path => entrypointIsPrivateSnapshot
    && (path === forkRoot || path.startsWith(`${forkRoot}${sep}`))
  const actualRows = treeInventory(actual, {
    frozenCanonicalSnapshot: isFrozenCanonicalPath(actual),
  })
  const canonicalRows = treeInventory(canonical, {
    frozenCanonicalSnapshot: isFrozenCanonicalPath(canonical),
  })
  if (!actualRows || !canonicalRows || JSON.stringify(actualRows) !== JSON.stringify(canonicalRows)) {
    add(ruleId, 'BLOCKER', `${label} is not a recursive path/type/mode/hash match of the installed canonical projection`)
    return false
  }
  return true
}
const collectSourceFiles = (root) => {
  const files = []
  if (!repositoryRootSafe) return files
  // Provider/generated control surfaces contain rule examples and are hash-verified separately.
  // Everything else in the consumer repository is part of the exhaustive hooks-off replay.
  const ignoredFiles = new Set(['scripts/governance-check.mjs'])
  const visit = (dir) => {
    if (!pathEntryExists(dir)) return
    const entries = readdirIfReadable(dir, { withFileTypes: true })
    if (!entries) return
    for (const entry of entries) {
      const absolute = join(dir, entry.name)
      const rel = relative(root, absolute).replaceAll('\\', '/')
      const info = lstatIfReadable(absolute)
      if (!info) {
        // A denied replay-class source would silently skip hook replay: that stays fail-closed.
        if (/\.(?:[cm]?[jt]sx?|css|mdx?|html|json|sh|py)$/.test(entry.name)) {
          add('GOV-CONTENT-002', 'BLOCKER', `replay-class source is unreadable in this runtime and cannot be attested:${rel}`)
        }
        continue
      }
      if (info.isSymbolicLink()) {
        add('GOV-SYMLINK-001', 'BLOCKER', `repository symlink is outside the exhaustive replay contract: ${rel}`)
        continue
      }
      if (info.isDirectory() && canonicalReplayExcludedRoots.has(resolve(absolute))) continue
      if (info.isDirectory()) visit(absolute)
      else if (
        info.isFile()
        && !canonicalReplayExcludedFiles.has(resolve(absolute))
        && /\.(?:[cm]?[jt]sx?|css|mdx?|html|json|sh|py)$/.test(entry.name)
        && !ignoredFiles.has(rel)
      ) {
        if (info.nlink !== 1) add('GOV-ALIAS-001', 'BLOCKER', `repository source file has a hard-link alias:${rel}`)
        else files.push(absolute)
      } else if (!info.isFile()) add('GOV-SPECIAL-001', 'BLOCKER', `repository contains an unsupported filesystem entry:${rel}`)
    }
  }
  visit(root)
  return files.sort()
}
const repositoryInventory = (root) => {
  const rows = []
  if (!repositoryRootSafe) return { basis: 'unsafe-repository-root', rows }
  const tracked = closedRepositoryGitReady
    ? runClosedGit(['ls-files', '-z', '--cached'], {
        cwd: resolve(root),
        maxOutputBytes: 32 * 1024 * 1024,
        output: 'buffer',
        timeoutMs: 5000,
      })
    : null
  if (tracked?.status === 0) {
    for (const rel of tracked.stdout.toString('utf8').split('\0').filter(Boolean).sort()) {
      const absolute = join(root, rel)
      let info
      try { info = lstatSync(absolute) }
      catch (error) {
        if (error?.code === 'ENOENT') {
          add('GOV-INVENTORY-001', 'BLOCKER', `tracked repository path missing:${rel}`)
        } else if (permissionDenied(error)) {
          // Tracked but sandbox-denied (for example .env.example under the canonical ./.env.*
          // credential deny): present per the Git index, so this is never GOV-INVENTORY-001.
          noteSandboxDenied(absolute)
          rows.push(`${rel}:sandbox-unreadable`)
        } else throw error
        continue
      }
      if (info.isSymbolicLink()) {
        add('GOV-SYMLINK-001', 'BLOCKER', `tracked symlink cannot be governance-attested:${rel}`)
        rows.push(`${rel}:symlink:${readlinkSync(absolute)}`)
        continue
      }
      if (!info.isFile()) {
        add('GOV-SPECIAL-001', 'BLOCKER', `tracked repository path is not a regular file:${rel}`)
        continue
      }
      if (info.nlink !== 1) {
        add('GOV-ALIAS-001', 'BLOCKER', `tracked repository file has a hard-link alias:${rel}`)
        continue
      }
      try {
        rows.push(`${rel}:${(info.mode & 0o777).toString(8).padStart(4, '0')}:${fileSha(absolute)}`)
      } catch (error) {
        if (!permissionDenied(error)) throw error
        noteSandboxDenied(absolute)
        rows.push(`${rel}:sandbox-unreadable`)
      }
    }
    return { basis: 'git-index', rows }
  }
  const visit = (dir) => {
    const entries = readdirIfReadable(dir, { withFileTypes: true })
    if (!entries) return
    for (const entry of entries) {
      const absolute = join(dir, entry.name)
      const rel = relative(root, absolute).replaceAll('\\', '/')
      const info = lstatIfReadable(absolute)
      if (!info) {
        rows.push(`${rel}:sandbox-unreadable`)
        continue
      }
      if (info.isSymbolicLink()) {
        add('GOV-SYMLINK-001', 'BLOCKER', `filesystem symlink cannot be governance-attested:${rel}`)
        rows.push(`${rel}:symlink:${readlinkSync(absolute)}`)
        continue
      }
      if (info.isDirectory() && canonicalOutputRoots.has(resolve(absolute))) continue
      if (info.isDirectory()) visit(absolute)
      else if (info.isFile()) {
        if (info.nlink !== 1) {
          add('GOV-ALIAS-001', 'BLOCKER', `filesystem repository file has a hard-link alias:${rel}`)
          continue
        }
        try {
          rows.push(`${rel}:${(info.mode & 0o777).toString(8).padStart(4, '0')}:${fileSha(absolute)}`)
        } catch (error) {
          if (!permissionDenied(error)) throw error
          noteSandboxDenied(absolute)
          rows.push(`${rel}:sandbox-unreadable`)
        }
      } else add('GOV-SPECIAL-001', 'BLOCKER', `filesystem repository contains an unsupported entry:${rel}`)
    }
  }
  visit(root)
  rows.sort()
  return { basis: 'filesystem-clean-room', rows }
}
const commandAvailable = (command) => Boolean(closedToolProfile?.executables?.[command])

const pkgPath = join(repo, 'package.json')
const lockPath = join(repo, 'package-lock.json')
const bomPath = join(repo, 'governance/lock.json')
const pkg = readJson(pkgPath, 'GOV-PACKAGE-001')
const packageLock = readJson(lockPath, 'GOV-PACKAGE-LOCK-001')
const bom = readJson(bomPath, 'GOV-BOM-001')
// lock 的 resolved 可以是官方網址,或設定的鏡像底下同名同版的 tarball(npm 以設定的 registry 產生 lock 時會這樣寫);
// 完整性邊界不變 —— 下面照舊要求 sha512 integrity,而且它與 BOM / 發布紀錄比對。設定檔壞了一律 BLOCKER、改以官方判定。
let npmRegistryPolicy = CANONICAL_NPM_REGISTRY_POLICY
try {
  npmRegistryPolicy = readNpmRegistryPolicy(repo)
} catch (error) {
  add('GOV-NPM-REGISTRY-001', 'BLOCKER', `${NPM_REGISTRY_CONFIG_PATH} is invalid:${String(error?.message || error).replace(/^GOV-NPM-REGISTRY-001:/, '')}`)
}
// BL-576 第 6、9(d) 點。這裡只提示封閉網路的鏡像設定，能否實測由 audit:a11y 判斷。
const a11yCoverage = a11yNotMeasuredNotice(npmRegistryPolicy)
if (a11yCoverage) add(A11Y_NOT_MEASURED_RULE, 'WARNING', a11yCoverage)
const bomManagedFileNames = Object.keys(bom?.payload?.managedFiles || {}).sort()
const bomManagedPortableKeys = bomManagedFileNames.map(portablePathKey)
if (
  bomManagedFileNames.some((path) => !canonicalManagedRepositoryPath(path))
  || new Set(bomManagedPortableKeys).size !== bomManagedPortableKeys.length
) {
  add(
    'GOV-MANAGED-FILE-002',
    'BLOCKER',
    'immutable BOM managed-file paths must be canonical NFC repository paths and portable-case unique',
  )
}

// Scan exclusions are absolute, machine-derived canonical roots rather than basename matches.
// Otherwise source-controlled paths such as apps/template/src/build/evil.ts or a nested
// node_modules/.codex/config.toml could evade both replay and discovery merely by choosing a
// generated-looking directory name. The only workspace output roots trusted here are direct
// children of the protected apps/* workspaces and of the registered shared layers (BL-153) used by
// the base-owned consumer source harness.
// BL-153:共用層 = 產品自有 governance/shared-workspaces.json 登記過的 packages/<名稱>;沒登記 → workspaces 照舊只能是 apps/*。
// BL-422:同一份登記檔可省略的 hosts 列組合殼(存在的 apps/<名稱>);殼仍是 app,只在下方匯入邊界多一個角色。
const productWorkspaceLayout = sharedWorkspaceLayout(repo, pkg?.workspaces)
const canonicalWorkspacePatterns = productWorkspaceLayout.expectedWorkspaces
if (productWorkspaceLayout.workspacesProblem) {
  add('GOV-CONTENT-001', 'BLOCKER', `consumer workspaces must equal the protected roots:${canonicalWorkspacePatterns.join(',')}`, productWorkspaceLayout.workspacesProblem)
}
for (const problem of productWorkspaceLayout.problems) add('GOV-WORKSPACE-001', 'BLOCKER', problem)
const sharedWorkspaceRoots = productWorkspaceLayout.shared.map((path) => join(repo, path))
const canonicalScanRoots = [repo]
const appsRoot = join(repo, 'apps')
if (!repositoryPathIsSafe(appsRoot) || !pathEntryExists(appsRoot) || !lstatSync(appsRoot).isDirectory()) {
  add('GOV-CONTENT-001', 'BLOCKER', 'canonical apps/* workspace parent is missing or unsafe')
} else {
  for (const name of readdirSync(appsRoot).sort()) {
    const workspace = join(appsRoot, name)
    const info = lstatSync(workspace)
    if (info.isSymbolicLink() || (!info.isDirectory() && !info.isFile())) {
      add('GOV-CONTENT-001', 'BLOCKER', `canonical workspace parent contains an unsafe entry:apps/${name}`)
      continue
    }
    if (info.isFile()) continue
    if (!isRegularFile(join(workspace, 'package.json'))) {
      add('GOV-CONTENT-001', 'BLOCKER', `canonical workspace directory has no regular package.json:apps/${name}`)
      continue
    }
    canonicalScanRoots.push(workspace)
  }
}
canonicalScanRoots.push(...sharedWorkspaceRoots)
// 清單正本 scripts/lib/consumer-output-roots.mjs(本檔以單一檔出貨、不 import;逐字相同由 scripts/tests/test-setup-governance.mjs 守)
const generatedOutputNames = ['node_modules', 'dist', 'build', 'coverage', 'storybook-static', '.next', '.turbo', '.cache', '.vite']
canonicalOutputRoots.add(resolve(repo, '.git'))
discoveryTraversalExcludedRoots.add(resolve(repo, '.git'))
for (const scanRoot of canonicalScanRoots) {
  for (const name of generatedOutputNames) {
    const output = resolve(scanRoot, name)
    canonicalOutputRoots.add(output)
    if (name === 'node_modules') discoveryTraversalExcludedRoots.add(output)
  }
}
for (const path of canonicalOutputRoots) canonicalReplayExcludedRoots.add(path)
// BL-138(2026-12-03):巢狀子專案的建置輸出(apps/<app>/<名稱>/dist)。規範位置以外只在兩個條件都由機器證明時略過:
// 名字在 generatedOutputNames 裡,而且 git 把整個資料夾列為未追蹤且被忽略(判定與理由見 scripts/lib/consumer-output-roots.mjs
// untrackedIgnoredOutputDirectories;本檔以單一檔出貨,同一段判定寫在這裡,參數逐字相同由 scripts/tests/test-setup-governance.mjs 守)。
// 追蹤中的檔一律照掃,未追蹤但沒被忽略的新檔照掃,CI 乾淨 checkout 結果不變;git 不是本 repo 頂層 / 讀不到 → 不略過。
// 只影響原始碼重播:provider 控制面探索(discoveryTraversalExcludedRoots)照舊走進這些資料夾。
if (closedRepositoryGitReady) {
  const nestedOutputs = runClosedGit(['ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory'], {
    cwd: repo,
    maxOutputBytes: 32 * 1024 * 1024,
    output: 'buffer',
    timeoutMs: 5000,
  })
  if (nestedOutputs?.status === 0) {
    for (const entry of nestedOutputs.stdout.toString('utf8').split('\0')) {
      if (!entry.endsWith('/')) continue
      const parts = entry.slice(0, -1).split('/')
      if (parts.some((part) => part === '' || part === '.' || part === '..')) continue
      if (generatedOutputNames.includes(parts.at(-1))) canonicalReplayExcludedRoots.add(resolve(repo, ...parts))
    }
  }
}
// Provider control surfaces are excluded only after their signed manifest records have been
// closed-shape validated below.  Keeping a fixed provider-name list here would silently scan a
// future adapter as product source (or silently trust an unregistered adapter root).
canonicalReplayExcludedFiles.add(resolve(repo, 'governance/lock.json'))
canonicalReplayExcludedFiles.add(resolve(repo, 'governance/lock.schema.json'))
// The content-debt baseline quotes normalized findings and is validated as closed checker data
// below; replaying it as product source would turn every recorded finding into a new one.
canonicalReplayExcludedFiles.add(resolve(repo, CONTENT_DEBT_BASELINE_PATH))
// 產品自有的 a11y 欠債清單(2026-11-30,BL-101):讀它、驗它的是 Verify consumer 的 scripts/audit-consumer-a11y.mjs,
// 這裡只給它一個固定住處(下方 fixedGovernanceEntryNames),同理不當產品原始碼重播。
canonicalReplayExcludedFiles.add(resolve(repo, 'governance/a11y-debt-baseline.json'))
// 產品自有的 DS 開發提醒認領檔(2026-12-11,BL-429):讀它、驗它的同樣是 scripts/audit-consumer-a11y.mjs(一行一條「代號 | 哪一個 | 理由」),
// 同理只給固定住處、不當產品原始碼重播(理由欄是產品自己寫的字)。
canonicalReplayExcludedFiles.add(resolve(repo, 'governance/ds-dev-warning-claims.txt'))
// 產品待辦正本(2026-12-01,BL-066):是資料、由下方「DS 待辦與暫時做法」驗,同理不當產品原始碼重播。
canonicalReplayExcludedFiles.add(resolve(repo, PRODUCT_BACKLOG_PATH))
// 結束前畫面稽核的收據與報告(BL-714 (a)):報告會引用被判有問題的寫法,是資料不是產品原始碼;放得進什麼檔由下方 GOV-EXTENSION-001 驗。
canonicalReplayExcludedRoots.add(resolve(repo, `governance/${PRODUCT_AUDIT_DIRECTORY}`))
// 共用層登記檔(BL-153):是資料、由上方 GOV-WORKSPACE-001 驗,同理不當產品原始碼重播。
canonicalReplayExcludedFiles.add(resolve(repo, PRODUCT_SHARED_WORKSPACES_PATH))
canonicalReplayExcludedFiles.add(resolve(repo, PACKAGE_SKILLS_PATH))

if (bom) {
  if (bom.schemaVersion !== 1 || bom.role !== 'template-consumer' || bom.generatedBy !== 'scripts/generators/build-fork-governance.mjs') {
    add('GOV-BOM-002', 'BLOCKER', 'governance lock identity/schema is not canonical')
  }
  evidence.bomSha256 = fileSha(bomPath)
}

const deps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) }
for (const [name, lockKey] of [['@qijenchen/design-system', 'designSystem'], ['@qijenchen/storybook-config', 'storybookConfig']]) {
  const declared = deps[name]
  const expected = bom?.release?.[lockKey]
  if (!exactSemver.test(declared || '')) add('GOV-VERSION-001', 'BLOCKER', `${name} must be exact semver; got ${declared || 'missing'}`)
  if (expected && declared !== expected) add('GOV-VERSION-002', 'BLOCKER', `${name} declaration ${declared} != governance lock ${expected}`)
  const lockEntry = packageLock?.packages?.[`node_modules/${name}`]
  const locked = lockEntry?.version
  if (declared && locked !== declared) add('GOV-PACKAGE-LOCK-002', 'BLOCKER', `${name} package-lock version ${locked || 'missing'} != ${declared}`)
  if (declared && !isRegistryTarballForPolicy(npmRegistryPolicy, lockEntry?.resolved, name, declared)) add('GOV-SUPPLY-001', 'BLOCKER', `${name} resolved URL is not the canonical exact npm registry tarball (or the ${NPM_REGISTRY_CONFIG_PATH} mirror tarball)`)
  if (!/^sha512-[A-Za-z0-9+/]+={0,2}$/.test(lockEntry?.integrity || '')) add('GOV-SUPPLY-001', 'BLOCKER', `${name} package-lock entry lacks npm sha512 integrity`)
}

// 2026-11-26(產品 canary 升到 beta.150 回報缺陷 1):升級只改了根目錄,apps/*/package.json 仍鎖舊版,
// lockfile 因此替每個 app 各裝一份舊版巢狀副本 —— app 實際用的是舊版,根目錄的檢查卻全綠。
// 每個 workspace 宣告的受管套件必須等於根目錄宣告(上面已驗它等於 lock 解析到的版號),
// lock 裡也不得有任何巢狀的第二份(不論版號:兩份同版也是兩個模組實例)。
const governedWorkspacePackages = ['@qijenchen/design-system', '@qijenchen/storybook-config']
const workspaceDependencySections = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']
// BL-153:登記過的共用層(packages/<名稱>)同樣是 workspace,同一條規則。
const versionGovernedWorkspaces = []
if (repositoryPathIsSafe(appsRoot) && pathEntryExists(appsRoot) && lstatSync(appsRoot).isDirectory()) {
  for (const name of readdirSync(appsRoot).sort()) versionGovernedWorkspaces.push(`apps/${name}`)
}
versionGovernedWorkspaces.push(...productWorkspaceLayout.shared)
for (const workspacePath of versionGovernedWorkspaces) {
  const workspaceManifest = join(repo, workspacePath, 'package.json')
  if (!isRegularFile(workspaceManifest)) continue
  let workspacePackage
  try {
    workspacePackage = JSON.parse(readFileSync(workspaceManifest, 'utf8'))
  } catch (error) {
    add('GOV-WORKSPACE-VERSION-001', 'BLOCKER', `${workspacePath}/package.json is not valid JSON`, error.message)
    continue
  }
  for (const section of workspaceDependencySections) {
    for (const packageName of governedWorkspacePackages) {
      const declared = workspacePackage?.[section]?.[packageName]
      if (declared === undefined) continue
      const rootVersion = deps[packageName]
      if (declared !== rootVersion) {
        add(
          'GOV-WORKSPACE-VERSION-001',
          'BLOCKER',
          `${workspacePath}/package.json ${section}.${packageName}=${declared} differs from the root declaration ${rootVersion || 'missing'}; the ${workspacePath.startsWith('apps/') ? 'app' : 'shared layer'} would install its own copy. Run npm run sync:workspace-dependencies -- --set ${rootVersion || '<root version>'} and reinstall.`,
        )
      }
    }
  }
}
for (const [entryPath, entry] of Object.entries(packageLock?.packages || {})) {
  for (const packageName of governedWorkspacePackages) {
    const suffix = `/node_modules/${packageName}`
    if (!entryPath.endsWith(suffix)) continue
    add(
      'GOV-WORKSPACE-VERSION-002',
      'BLOCKER',
      `package-lock.json nests a second ${packageName}@${entry?.version || 'unknown'} at ${entryPath}; ${entryPath.slice(0, -suffix.length)} resolves that copy instead of the root ${deps[packageName] || 'missing'}`,
    )
  }
}
// 這三個 Radix 內部套件把「誰關住焦點、哪一層在最上面、焦點護欄」記在模組裡:裝成兩份就各記各的,對話框裡的選單、日期、選人會被搶走焦點。
// 產品自己直接裝 @radix-ui/* 又跟設計系統不同版時,npm 就這樣裝(2026-12-25,BL-911);型別與 lint 看不出來。
for (const name of ['@radix-ui/react-dismissable-layer', '@radix-ui/react-focus-guards', '@radix-ui/react-focus-scope']) {
  const copies = Object.entries(packageLock?.packages || {}).filter(([path]) => `/${path}`.endsWith(`/node_modules/${name}`))
  if (copies.length > 1) add('GOV-WORKSPACE-VERSION-002', 'BLOCKER', `package-lock.json installs ${copies.length} copies of ${name} (${copies.map(([path, entry]) => `${entry?.version || 'unknown'} at ${path}`).join(', ')}); overlays then take focus from each other. Set every @radix-ui/* you depend on directly to the version the design system uses. If another package brings the old copy in, pin ${name} to the design system's version in "overrides" of the root package.json. Then reinstall`)
}

// BL-153:跨 app 匯入邊界(判定正本 scripts/lib/product-workspaces.mjs 的 workspaceImportBlocked)。app 不得匯入別的 app、
// 共用層不得匯入任何 app;app → 共用層、共用層 → 共用層可以。BL-422:登記檔 hosts 列的 app 標成組合殼 —— 殼可以匯入 app 與
// 共用層,任何 app、共用層與別的殼都不得匯入殼。建置輸出與 node_modules 不掃(同上方重播排除);讀不到 / 太大的檔照擋(沒讀到 ≠ 沒越界)。
if (repositoryRootSafe) {
  const boundaryWorkspaces = boundaryWorkspaceRoles(
    canonicalScanRoots.filter((root) => root !== repo && !sharedWorkspaceRoots.includes(root))
      .map((root) => relative(repo, root).replaceAll('\\', '/')),
    productWorkspaceLayout,
  )
  const boundaryScan = scanWorkspaceBoundaries(repo, boundaryWorkspaces, {
    isExcludedDirectory: (absolute) => canonicalReplayExcludedRoots.has(resolve(absolute)),
    maxFileBytes: maxReplaySourceBytes,
  })
  for (const violation of boundaryScan.violations) {
    add(
      'GOV-WORKSPACE-BOUNDARY-001',
      'BLOCKER',
      `${violation.file}:${violation.line} imports '${violation.specifier}' across the workspace boundary (${violation.from} -> ${violation.to}): ${violation.reason}. A reasoned exemption is a comment on that line or the line above: // ${WORKSPACE_BOUNDARY_ESCAPE} <reason>`,
    )
  }
  for (const entry of boundaryScan.unreadable) {
    add('GOV-WORKSPACE-BOUNDARY-001', 'BLOCKER', `workspace source could not be read for the import boundary check:${entry}`)
  }
}

for (const [name, command] of Object.entries(bom?.payload?.requiredScripts || {})) {
  if (pkg?.scripts?.[name] !== command) add('GOV-SCRIPT-001', 'BLOCKER', `required package script ${name} drifted from immutable governance BOM`)
}
for (const [file, digest] of Object.entries(bom?.payload?.managedFiles || {})) {
  const absolute = join(repo, file)
  if (!isRegularFile(absolute) || fileSha(absolute) !== digest) add('GOV-MANAGED-FILE-001', 'BLOCKER', `${file} drifted from immutable governance BOM or is not a regular file`)
}

const dsRoot = join(repo, 'node_modules/@qijenchen/design-system')
const sbRoot = join(repo, 'node_modules/@qijenchen/storybook-config')
const utilityRegistryPath = join(dsRoot, 'src/tokens/utility-registry.json')
const dsPkg = readJson(join(dsRoot, 'package.json'), 'GOV-DEPS-001')
const sbPkg = readJson(join(sbRoot, 'package.json'), 'GOV-DEPS-001')
if (dsPkg?.version !== deps['@qijenchen/design-system']) add('GOV-DEPS-002', 'BLOCKER', `installed design-system ${dsPkg?.version || 'missing'} != declaration ${deps['@qijenchen/design-system'] || 'missing'}`)
if (sbPkg?.version !== deps['@qijenchen/storybook-config']) add('GOV-DEPS-002', 'BLOCKER', `installed storybook-config ${sbPkg?.version || 'missing'} != declaration ${deps['@qijenchen/storybook-config'] || 'missing'}`)

const installedForkRoot = join(dsRoot, 'ds-canonical/fork')
const entrypoint = realpathSync(fileURLToPath(import.meta.url))
const entrypointForkRoot = resolve(dirname(entrypoint), '..')
const entrypointForkRelative = relative(repo, entrypointForkRoot)
const entrypointIsPrivateSnapshot = (
  entrypoint === join(entrypointForkRoot, 'consumer/governance-check.mjs')
  && entrypointForkRelative !== ''
  && (entrypointForkRelative === '..' || entrypointForkRelative.startsWith(`..${sep}`))
  && pathEntryExists(entrypointForkRoot)
  && lstatSync(entrypointForkRoot).isDirectory()
  && !lstatSync(entrypointForkRoot).isSymbolicLink()
  && realpathSync(entrypointForkRoot) === entrypointForkRoot
)
const forkRoot = entrypointIsPrivateSnapshot ? entrypointForkRoot : installedForkRoot
if (entrypointIsPrivateSnapshot) externalGovernanceRoot = forkRoot
const corpusLockPath = join(forkRoot, 'governance.lock')
const corpusLock = readJson(corpusLockPath, 'GOV-CORPUS-001')
const manifest = readJson(join(forkRoot, 'manifest.json'), 'GOV-CORPUS-001')
const closedKeys = (value, keys) => Boolean(
  value
  && typeof value === 'object'
  && !Array.isArray(value)
  && JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...keys].sort())
)
// Structural/tamper mirror only. Canonical selection and certification semantics remain owned by
// packages/governance/src/provider-review-binding.mjs. This standalone shipped checker cannot
// import a repository-relative module before its corpus lock has been authenticated.
const stableProjectionValue = (value) => {
  if (Array.isArray(value)) return value.map(stableProjectionValue)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value).sort(compareUtf8Bytes).map((key) => [key, stableProjectionValue(value[key])]),
    )
  }
  return value
}
const validReviewInvocation = (value) => (
  (closedKeys(value, ['strategy']) && value.strategy === 'main-context')
  || (
    closedKeys(value, ['agent', 'context', 'strategy'])
    && value.strategy === 'native-context-fork'
    && value.context === 'fork'
    && /^[a-z][a-z0-9-]*$/.test(value.agent || '')
  )
)
const validIndependentReviewProjection = (value) => {
  if (
    !closedKeys(value, [
      'schemaVersion', 'kind', 'skill', 'repositoryRole', 'certificationContract',
      'bindings', 'providerCompatibility', 'certifications', 'projectionDigest',
    ])
    || value.schemaVersion !== 2
    || value.kind !== 'provider-neutral-independent-review-projection'
    || value.skill !== 'independent-review'
    || value.repositoryRole !== 'product-consumer'
    || value.certificationContract !== 'exact-provider-runtime-surface-role-target-v1'
    || !Array.isArray(value.bindings)
    || value.bindings.length === 0
    || !Array.isArray(value.providerCompatibility)
    || value.providerCompatibility.length === 0
    || !Array.isArray(value.certifications)
    || !/^[a-f0-9]{64}$/.test(value.projectionDigest || '')
  ) return false
  const bindingIds = []
  for (const binding of value.bindings) {
    if (
      !closedKeys(binding, [
        'selfProviderId', 'selectionPolicy', 'reviewClass', 'requiredAssuranceTier',
        'requiredReasoningTier', 'requiredComputeTier', 'transport', 'invocation',
        'certificationContract', 'bindingDigest',
      ])
      || !/^[a-z][a-z0-9-]*$/.test(binding.selfProviderId || '')
      || !/^[a-z][a-z0-9-]*-v[1-9][0-9]*$/.test(binding.selectionPolicy || '')
      || binding.reviewClass !== 'tier-0-governance'
      || binding.requiredAssuranceTier !== 'maximum'
      || binding.requiredReasoningTier !== 'maximum'
      || binding.requiredComputeTier !== 'maximum'
      || binding.transport !== 'content-addressed-model-broker-exchange-v1'
      || !validReviewInvocation(binding.invocation)
      || binding.certificationContract !== 'exact-provider-runtime-surface-role-target-v1'
      || !/^[a-f0-9]{64}$/.test(binding.bindingDigest || '')
    ) return false
    bindingIds.push(binding.selfProviderId)
  }
  const compatibilityProviderIds = []
  const compatibilityRuntimeIds = []
  for (const compatibility of value.providerCompatibility) {
    if (
      !closedKeys(compatibility, ['compatibilityProviderId', 'providerId'])
      || !/^[a-z][a-z0-9-]*$/.test(compatibility.providerId || '')
      || !/^[a-z][a-z0-9-]*$/.test(compatibility.compatibilityProviderId || '')
    ) return false
    compatibilityProviderIds.push(compatibility.providerId)
    compatibilityRuntimeIds.push(compatibility.compatibilityProviderId)
  }
  if (
    JSON.stringify(bindingIds) !== JSON.stringify([...new Set(bindingIds)].sort(compareUtf8Bytes))
    || JSON.stringify(compatibilityProviderIds) !== JSON.stringify([...new Set(compatibilityProviderIds)].sort(compareUtf8Bytes))
    || new Set(compatibilityRuntimeIds).size !== compatibilityRuntimeIds.length
    || bindingIds.some((providerId) => !compatibilityProviderIds.includes(providerId))
  ) return false
  const expectedDigest = sha256(JSON.stringify(stableProjectionValue({
    skill: value.skill,
    repositoryRole: value.repositoryRole,
    bindings: value.bindings,
    providerCompatibility: value.providerCompatibility,
    certifications: value.certifications,
  })))
  return value.projectionDigest === expectedDigest
}
const expectedManifestKeys = [
  '_generated', 'schemaVersion', 'kind', 'providerRegistrySchemaVersion', 'materializers', 'discoveryPolicy',
  'providerLifecycle', 'providerAdapters', 'authorityDecision', 'independentReview', 'launchers', 'hooks', 'ciReplay', 'skills', 'commands',
  'agents', 'providerSurfaces', 'codex', 'consumer',
]
if (
  !closedKeys(manifest, expectedManifestKeys)
  || manifest?.schemaVersion !== 2
  || manifest?.kind !== 'provider-neutral-fork-manifest'
  || manifest?.providerRegistrySchemaVersion !== 9
) add('GOV-CORPUS-001', 'BLOCKER', 'installed fork manifest is open-shaped, unknown-versioned, or has the wrong identity')
const authorityDecision = manifest?.authorityDecision
const authorityDecisionArtifactPaths = [
  authorityDecision?.classifierSource,
  authorityDecision?.receiptContractSource,
  authorityDecision?.runner,
]
if (
  !closedKeys(authorityDecision, [
    'schemaVersion', 'policySource', 'classifierSource', 'receiptContractSource', 'runner',
    'prepareArgv', 'verifyArgv', 'certificationClaim',
  ])
  || authorityDecision.schemaVersion !== 1
  || authorityDecision.policySource !== 'AGENTS.md#canonical-decision-authority'
  || authorityDecision.classifierSource !== 'launchers/approval-evidence.mjs'
  || authorityDecision.receiptContractSource !== 'launchers/authority-decision-evidence.mjs'
  || authorityDecision.runner !== 'launchers/product-hook-dispatch-runtime.mjs'
  || JSON.stringify(authorityDecision.prepareArgv) !== JSON.stringify(['--authority-decision', 'prepare'])
  || JSON.stringify(authorityDecision.verifyArgv) !== JSON.stringify(['--authority-decision', 'verify'])
  || authorityDecision.certificationClaim !== 'structural-only-not-runtime-certified'
) add('GOV-CORPUS-001', 'BLOCKER', 'installed authority-decision projection is open-shaped, incomplete, tampered, or has the wrong identity')
const independentReview = manifest?.independentReview
if (!validIndependentReviewProjection(independentReview)) {
  add('GOV-CORPUS-001', 'BLOCKER', 'installed independent-review projection is open-shaped, incomplete, tampered, or has the wrong identity')
}
const expectedConsumerKeys = [
  'claudeMd', 'commonInstruction', 'compatibilityCategories', 'executionRuntime', 'governanceCheck', 'governanceLock',
  'governanceLockSchema', 'launcherDestination', 'managedFiles', 'materialization',
]
if (!closedKeys(manifest?.consumer, expectedConsumerKeys)) {
  add('GOV-CORPUS-001', 'BLOCKER', 'installed fork manifest consumer record is open-shaped or incomplete')
}
if (manifest?.consumer?.claudeMd !== null && typeof manifest?.consumer?.claudeMd !== 'string') {
  add('GOV-CORPUS-001', 'BLOCKER', 'legacy Claude instruction compatibility alias must be a path or null')
}
const commonInstruction = manifest?.consumer?.commonInstruction
if (
  !closedKeys(commonInstruction, ['artifact', 'destination', 'materializerId', 'schemaVersion'])
  || commonInstruction.schemaVersion !== 1
  || commonInstruction.artifact !== 'common/instruction.md'
  || typeof commonInstruction.destination !== 'string'
  || !commonInstruction.destination
  || typeof commonInstruction.materializerId !== 'string'
  || !commonInstruction.materializerId
) add('GOV-ADAPTER-003', 'BLOCKER', 'installed common instruction record is not the closed consumer authority')
if (manifest?.codex !== null && (
  !closedKeys(manifest?.codex, [
    'agentsMd', 'agentsSkills', 'compatibilityOnly', 'hookArtifact', 'hookDestination', 'hooksJson',
    'instructionDestination', 'skillArtifactRoot', 'skillDestination',
  ])
  || manifest.codex.compatibilityOnly !== true
  || typeof manifest.codex.agentsMd !== 'string'
  || typeof manifest.codex.instructionDestination !== 'string'
  || !Array.isArray(manifest.codex.agentsSkills)
  || !Array.isArray(manifest.codex.hooksJson)
  || (manifest.codex.hookArtifact !== null && typeof manifest.codex.hookArtifact !== 'string')
  || (manifest.codex.hookDestination !== null && typeof manifest.codex.hookDestination !== 'string')
  || typeof manifest.codex.skillArtifactRoot !== 'string'
  || typeof manifest.codex.skillDestination !== 'string'
)) {
  add('GOV-CORPUS-001', 'BLOCKER', 'legacy Codex compatibility record must be a closed active-surface projection or null')
}
const providerMaterializers = manifest?.materializers
const materializerGroups = ['instructionViews', 'hookBaseTemplateContracts', 'hookViews', 'skillViews', 'treeViews']
let providerMaterializersValid = closedKeys(providerMaterializers, materializerGroups)
  && materializerGroups.every((group) => Object.keys(providerMaterializers?.[group] || {}).length > 0)
if (providerMaterializersValid) {
  for (const [id, materializer] of Object.entries(providerMaterializers.instructionViews)) {
    const expectedOwnership = materializer?.engine === 'shared-instruction-v1'
      ? 'common-authority-consumer'
      : materializer?.engine === 'markdown-relative-at-import-v1'
        ? 'provider-generated-projection'
        : null
    if (
      !/^[a-z][a-z0-9-]*-v[1-9][0-9]*$/.test(id)
      || !closedKeys(materializer, ['engine', 'ownershipPolicy', 'supplementPolicy'])
      || !expectedOwnership
      || materializer.ownershipPolicy !== expectedOwnership
      || !['forbidden', 'optional', 'required'].includes(materializer.supplementPolicy)
      || (materializer.engine === 'shared-instruction-v1' && materializer.supplementPolicy !== 'forbidden')
    ) providerMaterializersValid = false
  }
  for (const [id, contract] of Object.entries(providerMaterializers.hookBaseTemplateContracts)) {
    const valid = contract?.engine === 'claude-permission-policy-v1'
      ? closedKeys(contract, ['engine', 'schema', 'source']) && typeof contract.source === 'string' && typeof contract.schema === 'string'
      : contract?.engine === 'static-json-object-v1' && closedKeys(contract, ['engine'])
    if (!/^[a-z][a-z0-9-]*-v[1-9][0-9]*$/.test(id) || !valid) providerMaterializersValid = false
  }
  for (const [id, materializer] of Object.entries(providerMaterializers.hookViews)) {
    const idValid = /^[a-z][a-z0-9-]*-v[1-9][0-9]*$/.test(id)
    // asyncHandlerField(BL-498)可省略;有寫就要是非空字串或 null(providers.schema.json hookMapMaterializer)
    const hookMapKeys = ['baseTemplateContract', 'descriptionField', 'engine', 'hooksField', 'mergeStrategy']
    const shapeValid = materializer?.engine === 'json-hook-map-v1'
      ? (Object.hasOwn(materializer, 'asyncHandlerField')
        ? closedKeys(materializer, [...hookMapKeys, 'asyncHandlerField'])
          && (materializer.asyncHandlerField === null || (typeof materializer.asyncHandlerField === 'string' && materializer.asyncHandlerField.length > 0))
        : closedKeys(materializer, hookMapKeys))
        && typeof materializer.hooksField === 'string' && materializer.hooksField.length > 0
      : materializer?.engine === 'json-hook-event-list-v1'
        ? closedKeys(materializer, ['baseTemplateContract', 'descriptionField', 'engine', 'eventField', 'eventsField', 'groupsField', 'handlerArgvField', 'handlersField', 'matcherField', 'mergeStrategy'])
          && ['eventField', 'eventsField', 'groupsField', 'handlerArgvField', 'handlersField', 'matcherField'].every((field) => typeof materializer[field] === 'string' && materializer[field].length > 0)
        : false
    const descriptionValid = materializer?.engine === 'json-hook-event-list-v1'
      ? typeof materializer.descriptionField === 'string' && materializer.descriptionField.length > 0
      : materializer?.descriptionField === null || (typeof materializer?.descriptionField === 'string' && materializer.descriptionField.length > 0)
    const commonValid = descriptionValid
      && ['merge-hook-map-into-base-v1', 'replace-document-v1'].includes(materializer?.mergeStrategy)
      && (materializer.mergeStrategy === 'merge-hook-map-into-base-v1'
        ? typeof materializer.baseTemplateContract === 'string' && Boolean(providerMaterializers.hookBaseTemplateContracts[materializer.baseTemplateContract])
        : materializer.baseTemplateContract === null)
    if (!idValid || !shapeValid || !commonValid) providerMaterializersValid = false
  }
  for (const [id, materializer] of Object.entries(providerMaterializers.skillViews)) {
    if (
      !/^[a-z][a-z0-9-]*-v[1-9][0-9]*$/.test(id)
      || !closedKeys(materializer, ['engine', 'entryFile'])
      || materializer.engine !== 'skill-directory-v1'
      || typeof materializer.entryFile !== 'string'
      || !/^[A-Za-z0-9._-]+\.md$/.test(materializer.entryFile)
    ) providerMaterializersValid = false
  }
  for (const [id, materializer] of Object.entries(providerMaterializers.treeViews)) {
    if (
      !/^[a-z][a-z0-9-]*-v[1-9][0-9]*$/.test(id)
      || !closedKeys(materializer, ['engine', 'transformPolicies'])
      || materializer.engine !== 'closed-tree-copy-v1'
      || JSON.stringify(materializer.transformPolicies) !== JSON.stringify(['byte-exact'])
    ) providerMaterializersValid = false
  }
}
const commonAuthorityMaterializerIds = Object.entries(providerMaterializers?.instructionViews || {})
  .filter(([, materializer]) => (
    materializer?.engine === 'shared-instruction-v1'
    && materializer?.ownershipPolicy === 'common-authority-consumer'
  ))
  .map(([id]) => id)
if (commonAuthorityMaterializerIds.length !== 1) providerMaterializersValid = false
if (!providerMaterializersValid) add('GOV-PROVIDER-001', 'BLOCKER', 'installed provider materializer catalog is missing, open-shaped, or uses an unsupported engine')
const resolveSurfaceMaterializer = (group, id, label) => {
  const materializer = typeof id === 'string' ? providerMaterializers?.[group]?.[id] : null
  if (!materializer) add('GOV-PROVIDER-002', 'BLOCKER', `${label} references an unknown ${group} materializer:${id || '<missing>'}`)
  return materializer || null
}
const discoveryPolicy = manifest?.discoveryPolicy
const discoveryPolicyKeys = [
  'schemaVersion', 'providerRootNames', 'instructionNames', 'instructionOverrideNames', 'configPaths', 'pluginRootNames',
].sort()
const discoveryArrayKeys = discoveryPolicyKeys.filter((key) => key !== 'schemaVersion')
const discoveryPolicyShapeValid = Boolean(
  discoveryPolicy
  && typeof discoveryPolicy === 'object'
  && !Array.isArray(discoveryPolicy)
  && discoveryPolicy.schemaVersion === 1
  && JSON.stringify(Object.keys(discoveryPolicy).sort()) === JSON.stringify(discoveryPolicyKeys)
)
if (!discoveryPolicyShapeValid) {
  add('GOV-PROVIDER-001', 'BLOCKER', 'installed manifest discoveryPolicy is missing, unknown-versioned, or open-shaped')
}
const discoveryInventory = Object.fromEntries(discoveryArrayKeys.map((key) => {
  const values = discoveryPolicyShapeValid && Array.isArray(discoveryPolicy[key]) ? discoveryPolicy[key] : []
  const expected = [...new Set(values.filter((value) => typeof value === 'string'))].sort()
  if (!values.length || JSON.stringify(values) !== JSON.stringify(expected)) {
    add('GOV-PROVIDER-001', 'BLOCKER', `installed discoveryPolicy.${key} must be a nonempty sorted unique string array`)
  }
  return [key, expected]
}))
const discoveryRootPattern = /^\.(?!git(?:hub)?$)[A-Za-z0-9][A-Za-z0-9_-]*$/
const discoveryInstructionPattern = /^[A-Za-z0-9][A-Za-z0-9_.@-]*\.md$/
const discoveryConfigPattern = /^\.(?:[A-Za-z0-9][A-Za-z0-9_.@-]*|[A-Za-z0-9][A-Za-z0-9_-]*\/[A-Za-z0-9_.@/-]+)$/
for (const root of [...discoveryInventory.providerRootNames, ...discoveryInventory.pluginRootNames]) {
  if (!discoveryRootPattern.test(root)) add('GOV-PROVIDER-001', 'BLOCKER', `installed discovery policy has an unsafe provider/plugin root:${root}`)
}
for (const name of [...discoveryInventory.instructionNames, ...discoveryInventory.instructionOverrideNames]) {
  if (!discoveryInstructionPattern.test(name)) add('GOV-PROVIDER-001', 'BLOCKER', `installed discovery policy has an unsafe instruction name:${name}`)
}
for (const path of discoveryInventory.configPaths) {
  if (!discoveryConfigPattern.test(path) || path.split('/').some((segment) => !segment || segment === '.' || segment === '..')) {
    add('GOV-PROVIDER-001', 'BLOCKER', `installed discovery policy has an unsafe config path:${path}`)
  }
}
if (discoveryPolicyShapeValid && bom?.payload?.discoveryPolicySha256 !== sha256(JSON.stringify(discoveryPolicy))) {
  add('GOV-BOM-004', 'BLOCKER', 'installed discovery policy digest differs from the immutable governance BOM')
}
const providerLifecycle = manifest?.providerLifecycle
const lifecycleSha256 = /^[a-f0-9]{64}$/
const lifecycleProviderId = /^[a-z][a-z0-9-]*$/
const lifecyclePathKey = (value) => String(value).split('/')
  .map((segment) => segment.normalize('NFC').toLocaleLowerCase('en-US').normalize('NFC'))
  .join('/')
const lifecyclePathsOverlap = (left, right) => {
  const leftKey = lifecyclePathKey(left)
  const rightKey = lifecyclePathKey(right)
  return leftKey === rightKey || leftKey.startsWith(`${rightKey}/`) || rightKey.startsWith(`${leftKey}/`)
}
const lifecyclePathValid = (value) => (
  typeof value === 'string'
  && value.length > 0
  && !value.includes('\\')
  && !value.includes('\0')
  && !isAbsolute(value)
  && value.split('/').every((segment) => segment && segment !== '.' && segment !== '..')
  && !['.git', '.github'].includes(lifecyclePathKey(value.split('/')[0]))
)
/** 完整版號的先後(-1 / 0 / 1;SemVer 2.0.0 §11);任一個不是完整版號 = null。本檔單檔出貨,規則自己留一份,跟 scripts/lib/provider-lifecycle.mjs compareVersionParts 逐筆一樣(scripts/tests/lib/test-provider-lifecycle.mjs)。 */
const compareLifecycleSemver = (leftValue, rightValue) => {
  const [left, right] = [leftValue, rightValue].map((value) => {
    const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+(?:[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/.exec(String(value ?? ''))
    return match && { core: match.slice(1, 4), pre: match[4]?.split('.') ?? null }
  })
  if (!left || !right) return null
  const numeric = (a, b) => (BigInt(a) === BigInt(b) ? 0 : BigInt(a) < BigInt(b) ? -1 : 1)
  for (let index = 0; index < 3; index += 1) {
    const order = numeric(left.core[index], right.core[index])
    if (order) return order
  }
  if (!left.pre || !right.pre) return left.pre ? -1 : right.pre ? 1 : 0
  for (let index = 0; index < Math.max(left.pre.length, right.pre.length); index += 1) {
    const [a, b] = [left.pre[index], right.pre[index]]
    if (a === undefined || b === undefined) return a === undefined ? -1 : 1
    const [aNumeric, bNumeric] = [a, b].map((part) => /^\d+$/.test(part))
    if (aNumeric !== bNumeric) return aNumeric ? -1 : 1
    const order = aNumeric ? numeric(a, b) : compareUtf8Bytes(a, b)
    if (order) return order
  }
  return 0
}
const lifecycleProblem = (message) => add('GOV-LIFECYCLE-001', 'BLOCKER', message)
const lifecycleDiscoveryReservesPath = (discovery, value) => {
  const key = lifecyclePathKey(value)
  const roots = [...(discovery?.providerRootNames || []), ...(discovery?.pluginRootNames || [])]
    .map(lifecyclePathKey)
  if (roots.some((root) => key === root || key.startsWith(`${root}/`))) return true
  return [
    ...(discovery?.instructionNames || []),
    ...(discovery?.instructionOverrideNames || []),
    ...(discovery?.configPaths || []),
  ].some((entry) => lifecyclePathKey(entry) === key)
}
const validateLifecycleDiscovery = (value, label) => {
  let valid = closedKeys(value, discoveryArrayKeys)
  if (!valid) {
    lifecycleProblem(`${label} discovery is open-shaped`)
    return false
  }
  for (const key of discoveryArrayKeys) {
    const entries = value[key]
    const pattern = key === 'configPaths'
      ? discoveryConfigPattern
      : ['instructionNames', 'instructionOverrideNames'].includes(key)
        ? discoveryInstructionPattern
        : discoveryRootPattern
    const canonical = Array.isArray(entries)
      ? [...new Set(entries.filter((entry) => typeof entry === 'string'))].sort()
      : []
    const portableEntries = Array.isArray(entries) ? entries.map(lifecyclePathKey) : []
    if (
      !Array.isArray(entries)
      || JSON.stringify(entries) !== JSON.stringify(canonical)
      || portableEntries.length !== new Set(portableEntries).size
      || entries.some((entry) => !pattern.test(entry))
    ) {
      lifecycleProblem(`${label} discovery ${key} must be a safe sorted unique string array`)
      valid = false
      continue
    }
    if (entries.some((entry) => !discoveryInventory[key].includes(entry))) {
      lifecycleProblem(`${label} discovery ${key} exceeds the signed discovery policy`)
      valid = false
    }
  }
  return valid
}
const validateLifecycleSurface = (surface, label, retired = false) => {
  const keys = retired ? ['kind', 'path', 'sha256'] : ['kind', 'path']
  const valid = closedKeys(surface, keys)
    && ['file', 'tree'].includes(surface.kind)
    && lifecyclePathValid(surface.path)
    && (!retired || lifecycleSha256.test(surface.sha256 || ''))
  if (!valid) lifecycleProblem(`${label} is open-shaped or invalid`)
  return valid
}
const validateSnapshotRetirement = (retirement, label) => {
  const transfersPresent = Object.hasOwn(retirement || {}, 'transfers')
  const keys = [
    'discovery', 'id', 'reasonCode', 'replacementProviderId', 'retiredInVersion', 'surfaces',
    ...(transfersPresent ? ['transfers'] : []),
  ]
  let valid = closedKeys(retirement, keys)
    && lifecycleProviderId.test(retirement.id || '')
    && (retirement.replacementProviderId === null || lifecycleProviderId.test(retirement.replacementProviderId || ''))
    && retirement.replacementProviderId !== retirement.id
    && exactSemver.test(retirement.retiredInVersion || '')
    && /^[A-Z][A-Z0-9_]*$/.test(retirement.reasonCode || '')
    && Array.isArray(retirement.surfaces)
    && (!transfersPresent || (Array.isArray(retirement.transfers) && retirement.transfers.length > 0))
  if (!valid) {
    lifecycleProblem(`${label} is open-shaped or invalid`)
    return false
  }
  valid = validateLifecycleDiscovery(retirement.discovery, `${label}.${retirement.id}`) && valid
  const transfers = retirement.transfers || []
  for (const [index, surface] of retirement.surfaces.entries()) {
    valid = validateLifecycleSurface(surface, `${label}.surfaces[${index}]`, true) && valid
  }
  for (const [index, surface] of transfers.entries()) {
    valid = validateLifecycleSurface(surface, `${label}.transfers[${index}]`) && valid
  }
  if (!retirement.surfaces.length && !transfers.length) {
    lifecycleProblem(`${label} must delete or transfer at least one surface`)
    valid = false
  }
  if (retirement.replacementProviderId === null && transfers.length) {
    lifecycleProblem(`${label} cannot transfer surfaces without a replacement provider`)
    valid = false
  }
  const sortedRetired = [...retirement.surfaces].sort((left, right) => compareUtf8Bytes(left?.path, right?.path))
  const sortedTransfers = [...transfers].sort((left, right) => compareUtf8Bytes(left?.path, right?.path))
  if (JSON.stringify(retirement.surfaces) !== JSON.stringify(sortedRetired) || JSON.stringify(transfers) !== JSON.stringify(sortedTransfers)) {
    lifecycleProblem(`${label} deletion/transfer surfaces must be sorted by path`)
    valid = false
  }
  const partition = [...retirement.surfaces, ...transfers]
  if (partition.length !== new Set(partition.map((surface) => lifecyclePathKey(surface?.path))).size) {
    lifecycleProblem(`${label} deletion/transfer partition contains duplicate paths`)
    valid = false
  }
  return valid
}
const validateLifecycleSnapshot = (snapshot, label) => {
  let valid = closedKeys(snapshot, ['previousSnapshotSha256', 'providers', 'releaseVersion', 'retiredProviders'])
    && exactSemver.test(snapshot?.releaseVersion || '')
    && (snapshot?.previousSnapshotSha256 === null || lifecycleSha256.test(snapshot?.previousSnapshotSha256 || ''))
    && Array.isArray(snapshot?.providers)
    && Array.isArray(snapshot?.retiredProviders)
  if (!valid) {
    lifecycleProblem(`${label} is missing, open-shaped, or invalid`)
    return false
  }
  const providerIds = []
  const globalClaims = []
  for (const [providerIndex, provider] of snapshot.providers.entries()) {
    const providerLabel = `${label}.providers[${providerIndex}]`
    let providerValid = closedKeys(provider, ['discovery', 'id', 'surfaces'])
      && lifecycleProviderId.test(provider?.id || '')
      && Array.isArray(provider?.surfaces)
      && provider.surfaces.length > 0
    if (!providerValid) {
      lifecycleProblem(`${providerLabel} is open-shaped or invalid`)
      valid = false
      continue
    }
    providerValid = validateLifecycleDiscovery(provider.discovery, `${providerLabel}.${provider.id}`) && providerValid
    for (const [surfaceIndex, surface] of provider.surfaces.entries()) {
      providerValid = validateLifecycleSurface(surface, `${providerLabel}.surfaces[${surfaceIndex}]`) && providerValid
      if (surface?.path) globalClaims.push({ ...surface, providerId: provider.id })
    }
    const sortedSurfaces = [...provider.surfaces].sort((left, right) => compareUtf8Bytes(left?.path, right?.path))
    if (JSON.stringify(provider.surfaces) !== JSON.stringify(sortedSurfaces)) {
      lifecycleProblem(`${providerLabel}.surfaces must be sorted by path`)
      providerValid = false
    }
    for (let left = 0; left < provider.surfaces.length; left += 1) for (let right = left + 1; right < provider.surfaces.length; right += 1) {
      if (lifecyclePathsOverlap(provider.surfaces[left]?.path, provider.surfaces[right]?.path)) {
        lifecycleProblem(`${providerLabel} has overlapping managed surfaces`)
        providerValid = false
      }
    }
    providerIds.push(provider.id)
    valid = providerValid && valid
  }
  if (JSON.stringify(providerIds) !== JSON.stringify([...new Set(providerIds)].sort())) {
    lifecycleProblem(`${label} provider ids must be sorted and unique`)
    valid = false
  }
  for (let left = 0; left < globalClaims.length; left += 1) for (let right = left + 1; right < globalClaims.length; right += 1) {
    if (globalClaims[left].providerId !== globalClaims[right].providerId && lifecyclePathsOverlap(globalClaims[left].path, globalClaims[right].path)) {
      lifecycleProblem(`${label} has cross-provider managed surface overlap`)
      valid = false
    }
  }
  for (const [index, retirement] of snapshot.retiredProviders.entries()) {
    valid = validateSnapshotRetirement(retirement, `${label}.retiredProviders[${index}]`) && valid
  }
  const retiredIds = snapshot.retiredProviders.map((retirement) => retirement?.id)
  if (
    JSON.stringify(retiredIds) !== JSON.stringify([...new Set(retiredIds)].sort())
    || providerIds.some((providerId) => retiredIds.includes(providerId))
  ) {
    lifecycleProblem(`${label} retired provider ids must be sorted, unique, and inactive`)
    valid = false
  }
  return valid
}
const lifecycleShapeValid = Boolean(
  closedKeys(providerLifecycle, [
    'schemaVersion', 'releaseVersion', 'immutableHead', 'immutableHeadSnapshot', 'ledgerSha256', 'previousSnapshotSha256',
    'currentSnapshot', 'currentSnapshotSha256', 'currentProviderInventorySha256', 'retiredProviders',
  ])
  && providerLifecycle.schemaVersion === 4
  && providerLifecycle.releaseVersion === bom?.release?.designSystem
  && closedKeys(providerLifecycle.immutableHead, ['releaseVersion', 'snapshotSha256', 'providerInventorySha256'])
  && exactSemver.test(providerLifecycle.immutableHead.releaseVersion || '')
  && lifecycleSha256.test(providerLifecycle.immutableHead.snapshotSha256 || '')
  && lifecycleSha256.test(providerLifecycle.immutableHead.providerInventorySha256 || '')
  && lifecycleSha256.test(providerLifecycle.ledgerSha256 || '')
  && lifecycleSha256.test(providerLifecycle.currentSnapshotSha256 || '')
  && lifecycleSha256.test(providerLifecycle.currentProviderInventorySha256 || '')
  && (providerLifecycle.previousSnapshotSha256 === null || lifecycleSha256.test(providerLifecycle.previousSnapshotSha256 || ''))
  && Array.isArray(providerLifecycle.retiredProviders)
)
if (!lifecycleShapeValid) lifecycleProblem('installed provider lifecycle is missing, open-shaped, or unknown-versioned')
const currentSnapshotValid = validateLifecycleSnapshot(providerLifecycle?.currentSnapshot, 'installed current provider snapshot')
const immutableHeadSnapshotValid = validateLifecycleSnapshot(providerLifecycle?.immutableHeadSnapshot, 'installed immutable-head provider snapshot')
const currentSnapshot = currentSnapshotValid ? providerLifecycle.currentSnapshot : null
const immutableHeadSnapshot = immutableHeadSnapshotValid ? providerLifecycle.immutableHeadSnapshot : null
if (lifecycleShapeValid && currentSnapshot && immutableHeadSnapshot) {
  const currentSnapshotSha256 = sha256(JSON.stringify(currentSnapshot))
  const currentProviderInventorySha256 = sha256(JSON.stringify(currentSnapshot.providers))
  const immutableSnapshotSha256 = sha256(JSON.stringify(immutableHeadSnapshot))
  const immutableProviderInventorySha256 = sha256(JSON.stringify(immutableHeadSnapshot.providers))
  if (
    currentSnapshotSha256 !== providerLifecycle.currentSnapshotSha256
    || currentProviderInventorySha256 !== providerLifecycle.currentProviderInventorySha256
  ) lifecycleProblem('installed current provider snapshot body does not match its authenticated hashes')
  if (
    currentSnapshot.releaseVersion !== providerLifecycle.releaseVersion
    || currentSnapshot.previousSnapshotSha256 !== providerLifecycle.previousSnapshotSha256
  ) lifecycleProblem('installed current provider snapshot release/previous pointer differs from its lifecycle envelope')
  if (
    immutableSnapshotSha256 !== providerLifecycle.immutableHead.snapshotSha256
    || immutableProviderInventorySha256 !== providerLifecycle.immutableHead.providerInventorySha256
    || immutableHeadSnapshot.releaseVersion !== providerLifecycle.immutableHead.releaseVersion
  ) lifecycleProblem('installed immutable-head snapshot body does not match its authenticated head')

  const projectedRetirements = providerLifecycle.retiredProviders.map((retirement) => {
    if (!retirement || typeof retirement !== 'object' || Array.isArray(retirement)) return retirement
    const {
      priorProviderSha256: _priorProviderSha256,
      priorReleaseVersion: _priorReleaseVersion,
      priorSnapshotSha256: _priorSnapshotSha256,
      ...projection
    } = retirement
    return projection
  })
  if (JSON.stringify(projectedRetirements) !== JSON.stringify(currentSnapshot.retiredProviders)) {
    lifecycleProblem('installed authenticated retirement proofs do not exactly project the current snapshot retirement ledger')
  }

  if (currentSnapshot.previousSnapshotSha256 === null) {
    if (
      JSON.stringify(currentSnapshot) !== JSON.stringify(immutableHeadSnapshot)
      || currentSnapshotSha256 !== immutableSnapshotSha256
      || currentSnapshot.retiredProviders.length !== 0
    ) lifecycleProblem('provider lifecycle genesis must use one identical current/immutable snapshot without retirements')
  } else {
    if (currentSnapshot.previousSnapshotSha256 !== immutableSnapshotSha256) {
      lifecycleProblem('current provider snapshot does not bind the embedded immutable-head snapshot')
    }
    if ((compareLifecycleSemver(currentSnapshot.releaseVersion, immutableHeadSnapshot.releaseVersion) ?? 0) <= 0) {
      lifecycleProblem('current provider snapshot release must increase after the immutable-head release')
    }
    const priorRetirements = immutableHeadSnapshot.retiredProviders
    if (
      currentSnapshot.retiredProviders.length < priorRetirements.length
      || JSON.stringify(currentSnapshot.retiredProviders.slice(0, priorRetirements.length)) !== JSON.stringify(priorRetirements)
    ) lifecycleProblem('provider snapshot retirement history is not append-only')
    const previousById = new Map(immutableHeadSnapshot.providers.map((provider) => [provider.id, provider]))
    const currentById = new Map(currentSnapshot.providers.map((provider) => [provider.id, provider]))
    for (const [providerId, previousProvider] of previousById) {
      const nextProvider = currentById.get(providerId)
      if (!nextProvider) continue
      const nextSurfaceKinds = new Map(nextProvider.surfaces.map((surface) => [surface.path, surface.kind]))
      if (previousProvider.surfaces.some((surface) => nextSurfaceKinds.get(surface.path) !== surface.kind)) {
        lifecycleProblem(`${currentSnapshot.releaseVersion}:${providerId} removed or changed a managed surface without retirement`)
      }
      const previousSurfacePaths = new Set(previousProvider.surfaces.map((surface) => lifecyclePathKey(surface.path)))
      if (nextProvider.surfaces.some((surface) => (
        !previousSurfacePaths.has(lifecyclePathKey(surface.path))
        && !lifecycleDiscoveryReservesPath(previousProvider.discovery, surface.path)
      ))) lifecycleProblem(`${currentSnapshot.releaseVersion}:${providerId} added a managed surface outside its immutable discovery authority`)
      for (const key of discoveryArrayKeys) {
        const nextDiscovery = new Set(nextProvider.discovery[key].map(lifecyclePathKey))
        if (previousProvider.discovery[key].some((entry) => !nextDiscovery.has(lifecyclePathKey(entry)))) {
          lifecycleProblem(`${currentSnapshot.releaseVersion}:${providerId} removed immutable discovery authority ${key}`)
        }
        const previousDiscovery = new Set(previousProvider.discovery[key].map(lifecyclePathKey))
        if (nextProvider.discovery[key].some((entry) => (
          !previousDiscovery.has(lifecyclePathKey(entry))
          && !lifecycleDiscoveryReservesPath(previousProvider.discovery, entry)
        ))) lifecycleProblem(`${currentSnapshot.releaseVersion}:${providerId} added discovery authority outside its immutable namespace ${key}`)
      }
    }
    const removedProviderIds = [...previousById.keys()].filter((providerId) => !currentById.has(providerId)).sort()
    const appendedRetirements = currentSnapshot.retiredProviders.slice(priorRetirements.length)
    if (JSON.stringify(appendedRetirements.map((retirement) => retirement.id).sort()) !== JSON.stringify(removedProviderIds)) {
      lifecycleProblem('provider removals do not exactly match appended snapshot retirements')
    }
    const authenticatedById = new Map(providerLifecycle.retiredProviders.map((retirement) => [retirement?.id, retirement]))
    const currentActiveClaims = currentSnapshot.providers.flatMap((provider) => provider.surfaces.map((surface) => ({
      ...surface,
      providerId: provider.id,
    })))
    for (const retirement of appendedRetirements) {
      const priorProvider = previousById.get(retirement.id)
      const authenticated = authenticatedById.get(retirement.id)
      const partition = [
        ...retirement.surfaces.map(({ path, kind }) => ({ path, kind })),
        ...(retirement.transfers || []).map(({ path, kind }) => ({ path, kind })),
      ].sort((left, right) => compareUtf8Bytes(left.path, right.path))
      if (
        !priorProvider
        || JSON.stringify(retirement.discovery) !== JSON.stringify(priorProvider.discovery)
        || JSON.stringify(partition) !== JSON.stringify(priorProvider.surfaces)
        || retirement.retiredInVersion !== currentSnapshot.releaseVersion
      ) lifecycleProblem(`${retirement.id}:retirement does not exactly project its immutable prior provider`)
      if (
        !authenticated
        || authenticated.priorReleaseVersion !== immutableHeadSnapshot.releaseVersion
        || authenticated.priorSnapshotSha256 !== immutableSnapshotSha256
        || !priorProvider
        || authenticated.priorProviderSha256 !== sha256(JSON.stringify(priorProvider))
      ) lifecycleProblem(`${retirement.id}:authenticated retirement origin does not bind the embedded immutable head`)
      const replacement = retirement.replacementProviderId === null
        ? null
        : currentById.get(retirement.replacementProviderId)
      if (retirement.replacementProviderId !== null && (!replacement || replacement.id === retirement.id)) {
        lifecycleProblem(`${retirement.id}:replacement provider is not a distinct active current provider`)
      }
      for (const surface of retirement.surfaces) {
        if (currentActiveClaims.some((candidate) => lifecyclePathsOverlap(candidate.path, surface.path))) {
          lifecycleProblem(`${retirement.id}:deletion tombstone remains owned by an active provider`)
        }
      }
      for (const surface of retirement.transfers || []) {
        if (!replacement?.surfaces.some((candidate) => candidate.path === surface.path && candidate.kind === surface.kind)) {
          lifecycleProblem(`${retirement.id}:transferred surface is not exactly owned by its replacement provider`)
        }
        if (currentActiveClaims.some((candidate) => candidate.providerId !== replacement?.id && lifecyclePathsOverlap(candidate.path, surface.path))) {
          lifecycleProblem(`${retirement.id}:transferred surface is also owned by a non-replacement provider`)
        }
      }
    }
  }
}
if (lifecycleShapeValid && bom?.payload?.providerLifecycleSha256 !== sha256(JSON.stringify(providerLifecycle))) {
  add('GOV-BOM-004', 'BLOCKER', 'installed provider lifecycle digest differs from the immutable governance BOM')
}
const shippedManagedFiles = manifest?.consumer?.managedFiles || {}
const expectedManagedNames = bomManagedFileNames
if (JSON.stringify(Object.keys(shippedManagedFiles).sort()) !== JSON.stringify(expectedManagedNames)) {
  add('GOV-MANAGED-FILE-002', 'BLOCKER', 'installed managed-file body map does not exactly match the immutable BOM')
}
for (const [destination, digest] of Object.entries(bom?.payload?.managedFiles || {})) {
  const artifact = shippedManagedFiles[destination]
  const absolute = typeof artifact === 'string' ? resolve(forkRoot, artifact) : ''
  const artifactRelative = absolute ? relative(forkRoot, absolute).replaceAll('\\', '/') : ''
  if (
    !artifact
    || artifactRelative.startsWith('../')
    || !artifactRelative.startsWith('consumer/managed-files/')
    || !isRegularFile(absolute)
    || fileSha(absolute) !== digest
  ) add('GOV-MANAGED-FILE-002', 'BLOCKER', `installed managed body missing or unbound: ${destination}`)
}
const shippedBomPath = join(forkRoot, manifest?.consumer?.governanceLock || 'consumer/lock.json')
const shippedBomSchemaPath = join(forkRoot, manifest?.consumer?.governanceLockSchema || 'consumer/lock.schema.json')
const committedBomSchemaPath = join(repo, 'governance/lock.schema.json')
if (!existsSync(shippedBomPath) || !existsSync(bomPath) || fileSha(shippedBomPath) !== fileSha(bomPath)) {
  add('GOV-BOM-003', 'BLOCKER', 'committed governance lock is not byte-identical to the installed immutable release lock')
}
if (!existsSync(shippedBomSchemaPath) || !existsSync(committedBomSchemaPath) || fileSha(shippedBomSchemaPath) !== fileSha(committedBomSchemaPath)) {
  add('GOV-BOM-003', 'BLOCKER', 'committed governance lock schema is not byte-identical to the installed immutable schema')
}
const expectedBomKeys = ['$schema', 'authority', 'generatedBy', 'payload', 'providers', 'release', 'role', 'schemaVersion', 'upgradeProtocol', 'upgradeTrust']
const expectedPayloadKeys = [
  'commonInstructionSha256', 'mergeSurfaceDigests', 'providerArtifactDigests',
  'discoveryPolicySha256', 'providerLifecycleSha256', 'providerInventorySha256', 'providerMaterializersSha256',
  'executionRuntimeSha256',
  'forkCorpusLockSha256', 'governanceCheckSha256', 'managedFiles', 'requiredScripts',
  'sharedSkillCount', 'sharedSkillsSha256', 'utilityRegistrySha256',
].sort()
if (
  !bom || JSON.stringify(Object.keys(bom).sort()) !== JSON.stringify(expectedBomKeys.sort())
  || JSON.stringify(Object.keys(bom?.payload || {}).sort()) !== JSON.stringify(expectedPayloadKeys)
) add('GOV-BOM-004', 'BLOCKER', 'governance lock does not satisfy the closed canonical shape')
if (!isRegularFile(utilityRegistryPath) || bom?.payload?.utilityRegistrySha256 !== fileSha(utilityRegistryPath)) {
  add('GOV-UTILITY-REGISTRY-001', 'BLOCKER', 'installed canonical utility registry is missing, aliased, or differs from the immutable governance BOM')
}
const executionRuntime = manifest?.consumer?.executionRuntime
const expectedExecutionRuntimeKeys = [
  'engine', 'exactNpmVersion', 'minimumNodeVersion', 'nativeWindowsPolicy', 'requiredExecutables', 'requiredPathClasses', 'schemaVersion',
  'supportedHostPlatforms', 'windowsCompatibilityEnvironments',
].sort()
const executionRuntimeValid = Boolean(
  closedKeys(executionRuntime, expectedExecutionRuntimeKeys)
  && executionRuntime.schemaVersion === 2
  && executionRuntime.engine === 'node-posix-toolchain-v2'
  && /^\d+\.\d+\.\d+$/.test(executionRuntime.minimumNodeVersion || '')
  && /^\d+\.\d+\.\d+$/.test(executionRuntime.exactNpmVersion || '')
  && executionRuntime.nativeWindowsPolicy === 'unsupported-fail-closed'
  && JSON.stringify(executionRuntime.supportedHostPlatforms) === JSON.stringify(['darwin', 'linux'])
  && JSON.stringify(executionRuntime.windowsCompatibilityEnvironments) === JSON.stringify(['devcontainer-linux', 'wsl2-linux'])
  && JSON.stringify(executionRuntime.requiredExecutables) === JSON.stringify(['bash', 'git', 'jq', 'node', 'perl', 'python3'])
  && JSON.stringify(executionRuntime.requiredPathClasses) === JSON.stringify(['plain', 'space-containing'])
)
if (!executionRuntimeValid) add('GOV-RUNTIME-001', 'BLOCKER', 'installed consumer execution runtime contract is missing, open-shaped, or unsupported')
if (executionRuntimeValid && bom?.payload?.executionRuntimeSha256 !== sha256(JSON.stringify(executionRuntime))) {
  add('GOV-BOM-004', 'BLOCKER', 'installed execution runtime digest differs from the immutable governance BOM')
}
if (executionRuntimeValid && !executionRuntime.supportedHostPlatforms.includes(process.platform)) {
  const compatibility = process.platform === 'win32'
    ? `; use one of the declared Linux execution environments: ${executionRuntime.windowsCompatibilityEnvironments.join(', ')}`
    : ''
  add('GOV-RUNTIME-002', 'BLOCKER', `native host platform is unsupported:${process.platform}${compatibility}`)
}
if (executionRuntimeValid && !stableVersionAtLeast(process.versions.node, executionRuntime.minimumNodeVersion)) {
  add('GOV-RUNTIME-002', 'BLOCKER', `Node.js ${executionRuntime.minimumNodeVersion} or newer is required; received ${process.versions.node}`)
}
if (executionRuntimeValid) {
  const requiredNodeRange = `>=${executionRuntime.minimumNodeVersion}`
  const lockedRoot = packageLock?.packages?.['']
  const lockedNpm = packageLock?.packages?.['node_modules/npm']
  if (
    pkg?.engines?.node !== requiredNodeRange
    || pkg?.devDependencies?.npm !== executionRuntime.exactNpmVersion
    || packageLock?.lockfileVersion !== 3
    || lockedRoot?.engines?.node !== requiredNodeRange
    || lockedRoot?.devDependencies?.npm !== executionRuntime.exactNpmVersion
    || lockedNpm?.version !== executionRuntime.exactNpmVersion
    || !isRegistryTarballForPolicy(npmRegistryPolicy, lockedNpm?.resolved, 'npm', executionRuntime.exactNpmVersion)
    || !/^sha512-[A-Za-z0-9+/]+={0,2}$/.test(lockedNpm?.integrity || '')
  ) add('GOV-RUNTIME-001', 'BLOCKER', 'package engines and exact npm lock must equal the installed execution runtime contract')
}
const expectedUpgradeTrust = {
  schemaVersion: 1,
  repository: 'ajenchen/design-system',
  workflow: '.github/workflows/release.yml',
  workflowRef: 'refs/heads/main',
  provenancePredicate: 'https://slsa.dev/provenance/v1',
  builderId: 'https://github.com/actions/runner/github-hosted',
  immutableRelease: true,
  releaseBomAsset: 'release-bom.json',
  upgradePackages: ['@qijenchen/design-system', '@qijenchen/storybook-config'],
  releasePackages: ['@qijenchen/design-system', '@qijenchen/governance', '@qijenchen/storybook-config'],
}
if (JSON.stringify(bom?.upgradeTrust) !== JSON.stringify(expectedUpgradeTrust)) {
  add('GOV-BOM-004', 'BLOCKER', 'governance lock upgradeTrust is not the closed repository/workflow/release/package policy')
}
const expectedUpgradeProtocolKeys = [
  'bootstrapEvidenceContract', 'candidateCodeExecutionAllowed', 'controlPlaneUpdateEvidenceContract',
  'controlPlaneUpdateMode', 'controlPlaneUpdatePlanner', 'implementationSha256', 'legacyEntryMode',
  'ordinaryUpgradeMode', 'physicalPowerLossDurabilityClaimed', 'protectedBaseVerifier',
  'protocolId', 'schemaSha256', 'schemaVersion', 'specificationSha256',
]
const upgradeProtocolShapeValid = Boolean(
  closedKeys(bom?.upgradeProtocol, expectedUpgradeProtocolKeys)
  && bom.upgradeProtocol.schemaVersion === 2
  && bom.upgradeProtocol.protocolId === 'protected-base-reconstruction-v2'
  && bom.upgradeProtocol.legacyEntryMode === 'one-time-reviewed-full-snapshot-pr'
  && bom.upgradeProtocol.bootstrapEvidenceContract === 'consumer-governance-bootstrap-readback-v1'
  && bom.upgradeProtocol.controlPlaneUpdateMode === 'recurring-reviewed-full-snapshot-pr'
  && bom.upgradeProtocol.controlPlaneUpdateEvidenceContract === 'consumer-governance-control-plane-update-readback-v1'
  && bom.upgradeProtocol.controlPlaneUpdatePlanner === 'infra/governance/bin/consumerctl.mjs'
  && bom.upgradeProtocol.ordinaryUpgradeMode === 'protected-base-disposable-reconstruction'
  && bom.upgradeProtocol.protectedBaseVerifier === 'scripts/verify-upgrade-evidence.mjs'
  && bom.upgradeProtocol.candidateCodeExecutionAllowed === false
  && bom.upgradeProtocol.physicalPowerLossDurabilityClaimed === false
  && /^[a-f0-9]{64}$/.test(bom.upgradeProtocol.specificationSha256 || '')
  && /^[a-f0-9]{64}$/.test(bom.upgradeProtocol.schemaSha256 || '')
  && /^[a-f0-9]{64}$/.test(bom.upgradeProtocol.implementationSha256 || '')
)
if (!upgradeProtocolShapeValid) {
  add('GOV-BOM-004', 'BLOCKER', 'governance lock upgradeProtocol is not the closed protected-base reconstruction v2 specification/schema/implementation binding')
}
if (corpusLock && bom?.payload?.forkCorpusLockSha256 !== fileSha(corpusLockPath)) {
  add('GOV-CORPUS-002', 'BLOCKER', 'installed fork corpus lock digest does not match governance BOM')
}
const corpusLockShapeValid = Boolean(
  closedKeys(corpusLock, ['schemaVersion', 'kind', 'hashAlgorithm', '_purpose', 'entries'])
  && corpusLock.schemaVersion === 1
  && corpusLock.kind === 'fork-governance-corpus-lock'
  && corpusLock.hashAlgorithm === 'sha256'
  && Array.isArray(corpusLock.entries)
)
if (!corpusLockShapeValid) add('GOV-CORPUS-001', 'BLOCKER', 'installed fork corpus lock is open-shaped, unknown-versioned, or has the wrong identity')
const corpusEntryFiles = []
for (const entry of corpusLock?.entries || []) {
  if (
    !closedKeys(entry, ['schemaVersion', 'file', 'sha256', 'source', 'classification', 'destination'])
    || entry.schemaVersion !== 1
    || typeof entry.file !== 'string'
    || entry.file.includes('\\')
    || entry.file.split('/').some((segment) => !segment || segment === '.' || segment === '..')
    || !/^[a-f0-9]{64}$/.test(entry.sha256 || '')
    || ![null, 'SHIP_AS_IS', 'SHIP_REWRITTEN', 'REPLACE', 'HELPER'].includes(entry.classification)
    || (entry.source !== null && typeof entry.source !== 'string')
    || (entry.destination !== null && typeof entry.destination !== 'string')
  ) {
    add('GOV-CORPUS-001', 'BLOCKER', `installed corpus entry is open-shaped or invalid:${entry?.file || '<unknown>'}`)
    continue
  }
  corpusEntryFiles.push(entry.file)
  const file = join(forkRoot, entry.file)
  if (!isRegularFile(file)) add('GOV-CORPUS-003', 'BLOCKER', `corpus entry missing or not a regular file: ${entry.file}`)
  else if (fileSha(file) !== entry.sha256) add('GOV-CORPUS-003', 'BLOCKER', `corpus entry tampered: ${entry.file}`)
}
if (JSON.stringify(corpusEntryFiles) !== JSON.stringify([...new Set(corpusEntryFiles)].sort(compareUtf8Bytes))) {
  add('GOV-CORPUS-001', 'BLOCKER', 'installed corpus entries must be unique and sorted by file')
}
if (!corpusEntryFiles.includes('review/provider-review-binding.mjs')) {
  add('GOV-CORPUS-001', 'BLOCKER', 'installed corpus lacks the locked exact provider review resolver')
}
for (const artifactPath of authorityDecisionArtifactPaths) {
  const launcherName = typeof artifactPath === 'string' && artifactPath.startsWith('launchers/')
    ? artifactPath.slice('launchers/'.length)
    : null
  if (
    !launcherName
    || !Array.isArray(manifest?.launchers)
    || !manifest.launchers.includes(launcherName)
    || !corpusEntryFiles.includes(artifactPath)
  ) add('GOV-CORPUS-001', 'BLOCKER', `installed authority-decision artifact is absent from the authenticated launcher corpus:${artifactPath || '<missing>'}`)
}

// Required CI executes this checker from the exact installed payload. The committed copy remains a
// reviewed mirror, but can never become the authority by editing itself in the same pull request.
const runningChecker = fileURLToPath(import.meta.url)
const shippedChecker = join(forkRoot, manifest?.consumer?.governanceCheck || 'consumer/governance-check.mjs')
const committedChecker = join(repo, 'scripts/governance-check.mjs')
if (!isRegularFile(shippedChecker) || fileSha(runningChecker) !== fileSha(shippedChecker)) add('GOV-CHECKER-001', 'BLOCKER', 'executed checker is not the exact installed regular-file governance payload')
if (!isRegularFile(committedChecker) || !isRegularFile(shippedChecker) || fileSha(committedChecker) !== fileSha(shippedChecker)) add('GOV-CHECKER-001', 'BLOCKER', 'committed governance checker drifted from exact installed payload')
if (bom?.payload?.governanceCheckSha256 && isRegularFile(shippedChecker) && bom.payload.governanceCheckSha256 !== fileSha(shippedChecker)) add('GOV-CHECKER-001', 'BLOCKER', 'governance checker digest != immutable consumer BOM')

const providerSurfaces = manifest?.providerSurfaces
if (!providerSurfaces || typeof providerSurfaces !== 'object' || Array.isArray(providerSurfaces)) {
  add('GOV-PROVIDER-001', 'BLOCKER', 'installed manifest has no provider-neutral providerSurfaces inventory')
}
if (providerSurfaces && bom?.payload?.providerInventorySha256 !== sha256(JSON.stringify(providerSurfaces))) {
  add('GOV-BOM-004', 'BLOCKER', 'installed provider surface inventory digest differs from the immutable governance BOM')
}
if (providerMaterializersValid && bom?.payload?.providerMaterializersSha256 !== sha256(JSON.stringify(providerMaterializers))) {
  add('GOV-BOM-004', 'BLOCKER', 'installed provider materializer catalog digest differs from the immutable governance BOM')
}
const providerAdapters = manifest?.providerAdapters
if (!providerAdapters || typeof providerAdapters !== 'object' || Array.isArray(providerAdapters)) {
  add('GOV-PROVIDER-001', 'BLOCKER', 'installed manifest has no provider adapter inventory')
}
const expectedAdapterKeys = ['schemaVersion', 'capabilities', 'environmentMap', 'normalization', 'blockingExitCode', 'contextOutputTransport', 'stopDecisionTransport']
for (const [providerId, adapter] of Object.entries(providerAdapters || {})) {
  if (
    !closedKeys(adapter, expectedAdapterKeys)
    || adapter.schemaVersion !== 1
    || !Number.isInteger(adapter.blockingExitCode)
    || adapter.blockingExitCode < 1
    || adapter.blockingExitCode > 255
    || !closedKeys(adapter.capabilities, ['nativeHooks', 'hookEnforcement', 'hardGate'])
    || adapter.capabilities.hardGate !== 'provider-neutral-ci-required'
    || !['native-feedback-plus-ci', 'ci-only'].includes(adapter.capabilities.hookEnforcement)
  ) add('GOV-PROVIDER-001', 'BLOCKER', `${providerId} provider adapter record is open-shaped or unknown-versioned`)
}
const manifestPath = (root, value, label) => {
  if (typeof value !== 'string' || !value || value.includes('\0') || isAbsolute(value)) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${label} is not a repository-relative path`)
    return null
  }
  const absolute = resolve(root, value)
  const rel = relative(root, absolute)
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${label} escapes its declared root:${value}`)
    return null
  }
  return absolute
}
const commonInstructionMaterializer = resolveSurfaceMaterializer(
  'instructionViews',
  commonInstruction?.materializerId,
  'consumer.commonInstruction.materializerId',
)
if (
  commonInstructionMaterializer?.engine !== 'shared-instruction-v1'
  || commonInstructionMaterializer?.ownershipPolicy !== 'common-authority-consumer'
  || commonInstruction?.materializerId !== commonAuthorityMaterializerIds[0]
) add('GOV-ADAPTER-003', 'BLOCKER', 'common instruction materializer is not the registered common-authority consumer')
const commonInstructionArtifact = manifestPath(forkRoot, commonInstruction?.artifact, 'common instruction artifact')
const commonInstructionDestination = manifestPath(repo, commonInstruction?.destination, 'common instruction destination')
if (
  !commonInstructionArtifact
  || !commonInstructionDestination
  || !isRegularFile(commonInstructionArtifact)
  || !isRegularFile(commonInstructionDestination)
  || fileSha(commonInstructionArtifact) !== fileSha(commonInstructionDestination)
  || bom?.payload?.commonInstructionSha256 !== fileSha(commonInstructionArtifact)
) add('GOV-ADAPTER-003', 'BLOCKER', `common instruction is not the exact locked consumer projection:${commonInstruction?.destination} was edited or is missing. It is generated — restore the installed copy(node_modules/@qijenchen/design-system/ds-canonical/fork/${commonInstruction?.artifact})and put product rules in governance/overlay.md`)
// Provider-native discovery roots are closed surfaces. Exact hook files and recursively verified
// skill/launcher trees are the only leaves allowed below each generated dot-directory; otherwise a
// sibling settings.local.json/command/skill can become an unsigned executable policy source even
// when every canonical destination still matches its digest.
const providerRootPlans = new Map()
const generatedProviderDestinations = new Set()
if (commonInstructionDestination) {
  generatedProviderDestinations.add(resolve(commonInstructionDestination))
  canonicalReplayExcludedFiles.add(resolve(commonInstructionDestination))
}
const providerRootFor = (absolute) => {
  const rel = relative(repo, absolute)
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return null
  const first = rel.split(sep)[0]
  return first.startsWith('.') && first !== '.' && first !== '..' ? join(repo, first) : null
}
const registerProviderPath = (absolute, kind) => {
  if (!absolute) return
  const root = providerRootFor(absolute)
  if (!root) return
  const plan = providerRootPlans.get(root) || { files: new Set(), trees: new Set() }
  plan[kind === 'tree' ? 'trees' : 'files'].add(resolve(absolute))
  providerRootPlans.set(root, plan)
}
const registerProviderRootOnly = (absolute) => {
  const root = providerRootFor(absolute)
  if (root && !providerRootPlans.has(root)) providerRootPlans.set(root, { files: new Set(), trees: new Set() })
}
for (const root of [...discoveryInventory.providerRootNames, ...discoveryInventory.pluginRootNames]) {
  if (discoveryRootPattern.test(root)) registerProviderRootOnly(join(repo, root))
}
const surfaceHookConfigs = new Map()
const installedSurfaceHookConfigs = new Map()
const surfaceHookMaterializers = new Map()
const surfaceSkillMaterializers = new Map()
const surfaceNativeEventBindings = new Map()
const generatedSurfaces = []
const managedSurfacesByProvider = new Map()
const expectedSurfaceKeys = [
  'schemaVersion', 'generated', 'capabilities', 'instructionArtifact', 'instructionDestination',
  'instructionMaterializerId', 'hookArtifact', 'hookDestination', 'hookMaterializerId', 'skillArtifactRoot', 'skillDestination',
  'skillEntryFile', 'skillMaterializerId', 'skills', 'trees', 'managedSurfaces', 'nativeHookCoverage', 'environmentMap', 'exclusions',
]
for (const [providerId, surface] of Object.entries(providerSurfaces || {}).sort(([a], [b]) => compareUtf8Bytes(a, b))) {
  if (
    !closedKeys(surface, expectedSurfaceKeys)
    || surface.schemaVersion !== 3
    || !closedKeys(surface.capabilities, ['nativeHooks', 'hookEnforcement', 'hardGate'])
    || surface.capabilities.hardGate !== 'provider-neutral-ci-required'
    || !Array.isArray(surface.skills)
    || !Array.isArray(surface.trees)
    || !Array.isArray(surface.managedSurfaces)
    || !Array.isArray(surface.exclusions)
  ) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} provider surface record is open-shaped or unknown-versioned`)
    continue
  }
  if (!surface?.generated) {
    if (surface.managedSurfaces.length) add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} disabled surface claims managed destinations`)
    if (surface.trees.length) add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} disabled surface claims product managed trees`)
    if (!Array.isArray(surface?.exclusions) || !surface.exclusions.length) add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} disabled surface has no machine-readable exclusion`)
    if (surface.instructionMaterializerId !== null || surface.hookMaterializerId !== null || surface.skillMaterializerId !== null || surface.skillEntryFile !== null) {
      add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} disabled surface claims provider materializers`)
    }
    if (surface.nativeHookCoverage !== null) add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} disabled surface claims native hook coverage`)
    continue
  }
  const nativeHooks = surface.capabilities.nativeHooks === true
  const nativeHookCoverage = surface.nativeHookCoverage
  const coverageCanonicalEvents = nativeHookCoverage?.canonicalEvents
  const coverageProjectedEvents = nativeHookCoverage?.projectedEvents
  const coverageProjectedNativeEvents = nativeHookCoverage?.projectedNativeEvents
  const coverageExcludedEvents = nativeHookCoverage?.excludedEvents
  const sortedUniqueStrings = (values) => Array.isArray(values)
    && values.every((value) => typeof value === 'string' && value.length > 0)
    && JSON.stringify(values) === JSON.stringify([...new Set(values)].sort())
  const coverageExcludedValid = Array.isArray(coverageExcludedEvents)
    && coverageExcludedEvents.every((record) => (
      closedKeys(record, ['authoritativeFallback', 'event', 'reasonCode'])
      && typeof record.event === 'string'
      && /^[A-Z][A-Z0-9_]*$/.test(record.reasonCode || '')
      && record.authoritativeFallback === 'immutable-governance-check-and-protected-ci'
    ))
    && JSON.stringify(coverageExcludedEvents.map((record) => record.event))
      === JSON.stringify(coverageExcludedEvents.map((record) => record.event).sort())
  const excludedCoverageEvents = coverageExcludedValid ? coverageExcludedEvents.map((record) => record.event) : []
  const coverageProjectedNativeValid = Array.isArray(coverageProjectedNativeEvents)
    && coverageProjectedNativeEvents.every((record) => (
      closedKeys(record, ['canonicalEvent', 'nativeEvent'])
      && typeof record.canonicalEvent === 'string'
      && record.canonicalEvent.length > 0
      && typeof record.nativeEvent === 'string'
      && /^[A-Za-z][A-Za-z0-9_.:@/-]*$/.test(record.nativeEvent)
    ))
    && JSON.stringify(coverageProjectedNativeEvents.map((record) => record.canonicalEvent))
      === JSON.stringify(coverageProjectedNativeEvents.map((record) => record.canonicalEvent).sort())
  const projectedNativeCanonicalEvents = coverageProjectedNativeValid ? coverageProjectedNativeEvents.map((record) => record.canonicalEvent) : []
  const projectedNativeEvents = coverageProjectedNativeValid ? coverageProjectedNativeEvents.map((record) => record.nativeEvent) : []
  if (
    !closedKeys(nativeHookCoverage, ['canonicalEvents', 'excludedEvents', 'projectedEvents', 'projectedNativeEvents', 'schemaVersion'])
    || nativeHookCoverage.schemaVersion !== 2
    || !sortedUniqueStrings(coverageCanonicalEvents)
    || !coverageCanonicalEvents.length
    || !sortedUniqueStrings(coverageProjectedEvents)
    || !coverageExcludedValid
    || !coverageProjectedNativeValid
    || JSON.stringify(projectedNativeCanonicalEvents) !== JSON.stringify(coverageProjectedEvents)
    || new Set(projectedNativeEvents).size !== projectedNativeEvents.length
    || new Set(excludedCoverageEvents).size !== excludedCoverageEvents.length
    || coverageProjectedEvents.some((event) => excludedCoverageEvents.includes(event))
    || JSON.stringify([...coverageProjectedEvents, ...excludedCoverageEvents].sort()) !== JSON.stringify(coverageCanonicalEvents)
    || (!nativeHooks && (coverageProjectedEvents.length > 0 || coverageExcludedEvents.some((record) => record.reasonCode !== 'NATIVE_HOOK_API_UNAVAILABLE')))
    || (nativeHooks && coverageExcludedEvents.some((record) => record.reasonCode !== 'EVENT_NOT_SUPPORTED'))
  ) add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} native hook event coverage is open, incomplete, or lacks its authoritative fallback`)
  surfaceNativeEventBindings.set(providerId, coverageProjectedNativeValid ? coverageProjectedNativeEvents : [])
  const instructionMaterializer = resolveSurfaceMaterializer('instructionViews', surface.instructionMaterializerId, `${providerId}.instructionMaterializerId`)
  const hookMaterializer = nativeHooks
    ? resolveSurfaceMaterializer('hookViews', surface.hookMaterializerId, `${providerId}.hookMaterializerId`)
    : null
  const skillMaterializer = resolveSurfaceMaterializer('skillViews', surface.skillMaterializerId, `${providerId}.skillMaterializerId`)
  surfaceHookMaterializers.set(providerId, hookMaterializer)
  surfaceSkillMaterializers.set(providerId, skillMaterializer)
  if (skillMaterializer && surface.skillEntryFile !== skillMaterializer.entryFile) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} skill entry file differs from its registered materializer`)
  }
  const canonicalManagedSurfaces = [...surface.managedSurfaces].sort((left, right) => compareUtf8Bytes(left?.path, right?.path))
  if (!surface.managedSurfaces.length || JSON.stringify(surface.managedSurfaces) !== JSON.stringify(canonicalManagedSurfaces)) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} managed surfaces must be non-empty and sorted`)
  }
  const managedSurfaceKeys = new Set()
  const ownedManagedSurfaces = []
  for (const managed of surface.managedSurfaces) {
    const absolute = closedKeys(managed, ['path', 'kind']) && ['file', 'tree'].includes(managed.kind)
      ? manifestPath(repo, managed.path, `${providerId} managed surface`)
      : null
    if (!absolute || managedSurfaceKeys.has(managed.path)) {
      add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} managed surface is invalid or duplicated:${managed?.path || '<unknown>'}`)
      continue
    }
    managedSurfaceKeys.add(managed.path)
    ownedManagedSurfaces.push({ path: managed.path, kind: managed.kind })
    registerProviderPath(absolute, managed.kind)
    if (managed.kind === 'tree') canonicalReplayExcludedRoots.add(resolve(absolute))
    else canonicalReplayExcludedFiles.add(resolve(absolute))
  }
  managedSurfacesByProvider.set(providerId, ownedManagedSurfaces)
  generatedSurfaces.push([providerId, surface])
  if (instructionMaterializer?.engine === 'shared-instruction-v1') {
    if (
      surface.instructionArtifact !== commonInstruction?.artifact
      || surface.instructionDestination !== commonInstruction?.destination
      || surface.instructionMaterializerId !== commonInstruction?.materializerId
      || ownedManagedSurfaces.some((managed) => commonInstruction?.destination && pathsOverlap(managed.path, commonInstruction.destination))
    ) add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} shared instruction does not reference the common non-provider authority`)
  } else if (!ownedManagedSurfaces.some((managed) => managed.path === surface.instructionDestination && managed.kind === 'file')) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} provider instruction projection is absent from its managed surfaces`)
  }
  const instructionArtifact = manifestPath(forkRoot, surface.instructionArtifact, `${providerId} instruction artifact`)
  const instructionDestination = manifestPath(repo, surface.instructionDestination, `${providerId} instruction destination`)
  if (instructionDestination) {
    generatedProviderDestinations.add(resolve(instructionDestination))
    registerProviderPath(instructionDestination, 'file')
  }
  if (!instructionArtifact || !instructionDestination || !isRegularFile(instructionArtifact) || !isRegularFile(instructionDestination) || fileSha(instructionArtifact) !== fileSha(instructionDestination)) {
    // 訊息指名檔案與該改哪裡(2026-12-22,考題 q61:原本只說 instruction,看不出是哪個檔、產品規則要寫到哪)
    add('GOV-ADAPTER-002', 'BLOCKER', `${providerId} instruction is not the exact installed regular-file projection:${surface.instructionDestination} was edited or is missing. It is generated — put product rules in governance/overlay.md`)
  }

  if (surface.capabilities.hookEnforcement !== (nativeHooks ? 'native-feedback-plus-ci' : 'ci-only')) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} hook capability does not match its provider-neutral enforcement mode`)
  }
  const hookArtifact = nativeHooks ? manifestPath(forkRoot, surface.hookArtifact, `${providerId} hook artifact`) : null
  const hookDestination = nativeHooks ? manifestPath(repo, surface.hookDestination, `${providerId} hook destination`) : null
  if (nativeHooks && hookDestination) {
    generatedProviderDestinations.add(resolve(hookDestination))
    registerProviderPath(hookDestination, 'file')
  }
  if (!nativeHooks && (surface.hookArtifact !== null || surface.hookDestination !== null || surface.hookMaterializerId !== null)) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} ci-only provider declares a native hook surface`)
  }
  if (!nativeHooks && !surface.exclusions.some((item) => item?.scope === 'native-hooks')) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} ci-only provider has no explicit native-hooks exclusion`)
  }
  const canonicalHookConfig = nativeHooks && hookArtifact ? readJson(hookArtifact, 'GOV-ADAPTER-001') : null
  const installedHookConfig = nativeHooks && hookDestination ? readJson(hookDestination, 'GOV-ADAPTER-001') : null
  surfaceHookConfigs.set(providerId, canonicalHookConfig)
  installedSurfaceHookConfigs.set(providerId, installedHookConfig)
  if (nativeHooks && hookMaterializer?.mergeStrategy !== 'merge-hook-map-into-base-v1') {
    if (!hookArtifact || !hookDestination || !isRegularFile(hookArtifact) || !isRegularFile(hookDestination) || fileSha(hookArtifact) !== fileSha(hookDestination)) {
      add('GOV-ADAPTER-005', 'BLOCKER', `${providerId} hook config is not the exact installed canonical projection`)
    }
    const expectedConfigKeys = hookMaterializer?.engine === 'json-hook-map-v1'
      ? [hookMaterializer.hooksField, ...(hookMaterializer.descriptionField === null ? [] : [hookMaterializer.descriptionField])]
      : hookMaterializer?.engine === 'json-hook-event-list-v1'
        ? [hookMaterializer.eventsField, hookMaterializer.descriptionField]
        : []
    if (installedHookConfig && (!expectedConfigKeys.length || !closedKeys(installedHookConfig, expectedConfigKeys))) {
      add('GOV-ADAPTER-004', 'BLOCKER', `${providerId} hook config does not satisfy its registered closed materializer shape`)
    }
  }

  const skillDestinationRoot = manifestPath(repo, surface.skillDestination, `${providerId} skill destination`)
  if (skillDestinationRoot) {
    generatedProviderDestinations.add(resolve(skillDestinationRoot))
    registerProviderPath(skillDestinationRoot, 'tree')
  }
  for (const name of surface.skills || []) {
    const source = manifestPath(forkRoot, `${surface.skillArtifactRoot}/${name}`, `${providerId} skill artifact ${name}`)
    const destination = manifestPath(repo, `${surface.skillDestination}/${name}`, `${providerId} skill destination ${name}`)
    if (!source || !destination) continue
    if (!isRegularFile(join(source, surface.skillEntryFile || ''))) {
      add('GOV-SKILL-003', 'BLOCKER', `${providerId} managed skill ${name} lacks its registered entry file`)
    }
    assertTreeEqual('GOV-SKILL-003', `${providerId} managed skill ${name}`, destination, source)
  }
  const validTrees = []
  for (const [index, tree] of surface.trees.entries()) {
    const label = `${providerId} product managed tree[${index}]`
    if (
      !closedKeys(tree, ['artifactRoot', 'destination', 'materializerId', 'name', 'schemaVersion', 'transformPolicy'])
      || tree.schemaVersion !== 1
      || !/^[a-z][a-z0-9-]*$/.test(tree.name || '')
      || tree.artifactRoot !== `providers/${providerId}/trees/${tree.name}`
      || typeof tree.destination !== 'string'
      || !tree.destination
      || tree.destination.includes('\\')
      || tree.destination.includes('\0')
      || isAbsolute(tree.destination)
      || tree.destination.split('/').some((segment) => !segment || segment === '.' || segment === '..')
    ) {
      add('GOV-PROVIDER-002', 'BLOCKER', `${label} record is open-shaped or invalid`)
      continue
    }
    const materializer = resolveSurfaceMaterializer('treeViews', tree.materializerId, `${label}.materializerId`)
    if (
      materializer?.engine !== 'closed-tree-copy-v1'
      || tree.transformPolicy !== 'byte-exact'
      || !materializer?.transformPolicies?.includes(tree.transformPolicy)
    ) {
      add('GOV-PROVIDER-002', 'BLOCKER', `${label} has an unsupported deterministic materializer`)
      continue
    }
    const source = manifestPath(forkRoot, tree.artifactRoot, `${label} artifact`)
    const destination = manifestPath(repo, tree.destination, `${label} destination`)
    if (!source || !destination) continue
    generatedProviderDestinations.add(resolve(destination))
    registerProviderPath(destination, 'tree')
    const lockedFiles = (corpusLock?.entries || [])
      .map((entry) => entry?.file)
      .filter((file) => typeof file === 'string' && file.startsWith(`${tree.artifactRoot}/`))
      .sort()
    const actualFiles = []
    const visitArtifact = (directory) => {
      if (!governancePathIsSafe(directory) || !pathEntryExists(directory)) return
      for (const name of readdirSync(directory).sort()) {
        const absolute = join(directory, name)
        const info = lstatSync(absolute)
        if (info.isDirectory() && !info.isSymbolicLink()) visitArtifact(absolute)
        else if (info.isFile() && !info.isSymbolicLink() && info.nlink === 1) actualFiles.push(relative(forkRoot, absolute).replaceAll('\\', '/'))
        else add('GOV-ADAPTER-005', 'BLOCKER', `${label} artifact contains an unsafe filesystem entry`)
      }
    }
    if (!pathEntryExists(source) || !lstatSync(source).isDirectory() || lstatSync(source).isSymbolicLink()) {
      add('GOV-ADAPTER-005', 'BLOCKER', `${label} artifact is missing or not a real directory`)
    } else visitArtifact(source)
    // 比同一組檔,不比走訪順序:逐層走訪在「資料夾名是同層檔名前綴」時(`x/…` 對 `x.sh`)與整串排序的 lockedFiles 順序相反(BL-196 同族)。
    actualFiles.sort()
    if (!actualFiles.length || JSON.stringify(actualFiles) !== JSON.stringify(lockedFiles)) {
      add('GOV-CORPUS-003', 'BLOCKER', `${label} artifact does not exactly match its corpus-lock inventory`)
    }
    assertTreeEqual('GOV-ADAPTER-005', label, destination, source)
    validTrees.push(tree)
  }
  if (
    JSON.stringify(surface.trees) !== JSON.stringify([...surface.trees].sort((left, right) => compareUtf8Bytes(left?.name, right?.name)))
    || new Set(surface.trees.map((tree) => tree?.name)).size !== surface.trees.length
    || new Set(surface.trees.map((tree) => tree?.destination)).size !== surface.trees.length
  ) add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} product managed trees must be sorted and unique by name/destination`)
  const expectedManagedTrees = [surface.skillDestination, ...validTrees.map((tree) => tree.destination)].sort()
  const actualManagedTrees = ownedManagedSurfaces.filter((managed) => managed.kind === 'tree').map((managed) => managed.path).sort()
  if (JSON.stringify(actualManagedTrees) !== JSON.stringify(expectedManagedTrees)) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} managed tree ownership does not exactly match skill plus product-tree artifacts`)
  }
}
if (manifest?.codex != null) {
  const compatibility = manifest.codex
  const matches = generatedSurfaces.filter(([, surface]) => (
    surface.instructionArtifact === compatibility.agentsMd
    && surface.instructionDestination === compatibility.instructionDestination
    && surface.hookDestination === compatibility.hookDestination
    && surface.skillDestination === compatibility.skillDestination
    && JSON.stringify(surface.skills) === JSON.stringify(compatibility.agentsSkills)
  ))
  if (matches.length !== 1) {
    add('GOV-CORPUS-001', 'BLOCKER', 'legacy Codex compatibility metadata does not bind exactly one active provider surface')
  } else {
    const [, sourceSurface] = matches[0]
    const compatibilityHook = compatibility.hookArtifact
      ? manifestPath(forkRoot, compatibility.hookArtifact, 'legacy Codex hook alias')
      : null
    const sourceHook = sourceSurface.hookArtifact
      ? manifestPath(forkRoot, sourceSurface.hookArtifact, 'legacy Codex hook source')
      : null
    if ((compatibilityHook || sourceHook) && (
      !compatibilityHook
      || !sourceHook
      || !isRegularFile(compatibilityHook)
      || !isRegularFile(sourceHook)
      || fileSha(compatibilityHook) !== fileSha(sourceHook)
    )) add('GOV-CORPUS-003', 'BLOCKER', 'legacy Codex hook alias differs from its active provider artifact')
    for (const name of compatibility.agentsSkills) {
      const alias = manifestPath(forkRoot, `${compatibility.skillArtifactRoot}/${name}`, `legacy Codex skill alias ${name}`)
      const source = manifestPath(forkRoot, `${sourceSurface.skillArtifactRoot}/${name}`, `legacy Codex skill source ${name}`)
      if (alias && source) assertTreeEqual('GOV-CORPUS-003', `legacy Codex skill alias ${name}`, alias, source)
    }
  }
}
const surfaceProviderIds = Object.keys(providerSurfaces || {}).sort()
const bomProviderIds = Object.keys(bom?.providers || {}).sort()
if (JSON.stringify(surfaceProviderIds) !== JSON.stringify(bomProviderIds)) {
  add('GOV-PROVIDER-002', 'BLOCKER', 'providerSurfaces inventory does not exactly match the immutable BOM provider inventory')
}
if (JSON.stringify(surfaceProviderIds) !== JSON.stringify(Object.keys(providerAdapters || {}).sort())) {
  add('GOV-PROVIDER-002', 'BLOCKER', 'providerSurfaces inventory does not exactly match the provider adapter inventory')
}
const providerArtifactDigests = bom?.payload?.providerArtifactDigests
if (
  !providerArtifactDigests
  || typeof providerArtifactDigests !== 'object'
  || Array.isArray(providerArtifactDigests)
  || JSON.stringify(Object.keys(providerArtifactDigests).sort()) !== JSON.stringify(surfaceProviderIds)
) add('GOV-BOM-004', 'BLOCKER', 'provider artifact digest map does not exactly match the signed provider inventory')
const lockedTreeDigest = (prefix) => sha256((corpusLock?.entries || [])
  .filter((entry) => typeof entry?.file === 'string' && entry.file.startsWith(`${prefix}/`))
  .map((entry) => `${entry.file}:${entry.sha256}`)
  .join('\n') + '\n')
for (const [providerId, surface] of Object.entries(providerSurfaces || {})) {
  const binding = providerArtifactDigests?.[providerId]
  if (
    !closedKeys(binding, ['hookSha256', 'instructionSha256', 'skillsSha256', 'treeDigests'])
    || !closedKeys(binding?.treeDigests, (surface.trees || []).map((tree) => tree.name))
  ) {
    add('GOV-BOM-004', 'BLOCKER', `${providerId} provider artifact digest binding is open-shaped or missing`)
    continue
  }
  const expected = {
    instructionSha256: surface.instructionArtifact && isRegularFile(join(forkRoot, surface.instructionArtifact))
      ? fileSha(join(forkRoot, surface.instructionArtifact))
      : null,
    hookSha256: surface.hookArtifact && isRegularFile(join(forkRoot, surface.hookArtifact))
      ? fileSha(join(forkRoot, surface.hookArtifact))
      : null,
    skillsSha256: surface.skillArtifactRoot ? lockedTreeDigest(surface.skillArtifactRoot) : null,
    treeDigests: Object.fromEntries((surface.trees || []).map((tree) => [tree.name, lockedTreeDigest(tree.artifactRoot)])),
  }
  if (JSON.stringify(binding) !== JSON.stringify(expected)) {
    add('GOV-BOM-004', 'BLOCKER', `${providerId} provider artifact digests differ from the installed locked corpus`)
  }
}
const retiredProviderIds = []
const retiredSurfacePaths = []
const activeOwnedSurfaces = [...managedSurfacesByProvider].flatMap(([providerId, surfaces]) => (
  surfaces.map((surface) => ({ ...surface, providerId }))
))
for (const retired of providerLifecycle?.retiredProviders || []) {
  const discovery = retired?.discovery
  const surfaces = retired?.surfaces
  const transfers = retired?.transfers || []
  if (
    !closedKeys(retired, [
      'id', 'replacementProviderId', 'retiredInVersion', 'reasonCode', 'discovery', 'surfaces',
      'priorReleaseVersion', 'priorSnapshotSha256', 'priorProviderSha256',
      ...(Object.hasOwn(retired || {}, 'transfers') ? ['transfers'] : []),
    ])
    || !/^[a-z][a-z0-9-]*$/.test(retired.id || '')
    || !(retired.replacementProviderId === null || /^[a-z][a-z0-9-]*$/.test(retired.replacementProviderId || ''))
    || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?(?:\+[0-9A-Za-z][0-9A-Za-z.-]*)?$/.test(retired.retiredInVersion || '')
    || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?(?:\+[0-9A-Za-z][0-9A-Za-z.-]*)?$/.test(retired.priorReleaseVersion || '')
    || !/^[a-f0-9]{64}$/.test(retired.priorSnapshotSha256 || '')
    || !/^[a-f0-9]{64}$/.test(retired.priorProviderSha256 || '')
    || (compareLifecycleSemver(retired.retiredInVersion, retired.priorReleaseVersion) ?? 0) <= 0
    || (compareLifecycleSemver(retired.retiredInVersion, providerLifecycle?.releaseVersion) ?? 1) > 0
    || !/^[A-Z][A-Z0-9_]*$/.test(retired.reasonCode || '')
    || !closedKeys(discovery, discoveryArrayKeys)
    || !Array.isArray(surfaces)
    || (Object.hasOwn(retired || {}, 'transfers') && (!Array.isArray(transfers) || !transfers.length))
    || (!surfaces?.length && !transfers.length)
  ) {
    add('GOV-LIFECYCLE-001', 'BLOCKER', `retired provider record is open-shaped or invalid:${retired?.id || '<unknown>'}`)
    continue
  }
  retiredProviderIds.push(retired.id)
  const priorSurfaces = [
    ...retired.surfaces.map((surface) => ({ path: surface?.path, kind: surface?.kind })),
    ...transfers.map((surface) => ({ path: surface?.path, kind: surface?.kind })),
  ].sort((left, right) => compareUtf8Bytes(left.path, right.path))
  if (sha256(JSON.stringify({
    id: retired.id,
    discovery: retired.discovery,
    surfaces: priorSurfaces,
  })) !== retired.priorProviderSha256) {
    add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} retirement proof does not bind its previous managed provider inventory`)
  }
  if (surfaceProviderIds.includes(retired.id)) add('GOV-LIFECYCLE-001', 'BLOCKER', `retired provider remains active:${retired.id}`)
  const replacementSurfaces = retired.replacementProviderId === null
    ? null
    : managedSurfacesByProvider.get(retired.replacementProviderId)
  if (retired.replacementProviderId !== null && (!replacementSurfaces || retired.replacementProviderId === retired.id)) {
    add('GOV-LIFECYCLE-001', 'BLOCKER', `replacementProviderId must name a distinct active current provider:${retired.id}:${retired.replacementProviderId}`)
  }
  if (retired.replacementProviderId === null && transfers.length) {
    add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} null replacementProviderId cannot transfer surfaces`)
  }
  for (const key of discoveryArrayKeys) {
    const values = discovery[key]
    if (!Array.isArray(values) || JSON.stringify(values) !== JSON.stringify([...new Set(values || [])].sort())) {
      add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} retired discovery ${key} must be sorted and unique`)
      continue
    }
    if (values.some((value) => !discoveryInventory[key].includes(value))) {
      add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} retired discovery ${key} is not reserved by the signed discovery policy`)
    }
  }
  const canonicalSurfaces = [...surfaces].sort((left, right) => compareUtf8Bytes(left?.path, right?.path))
  if (JSON.stringify(surfaces) !== JSON.stringify(canonicalSurfaces)) {
    add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} retired surfaces must be sorted by path`)
  }
  const canonicalTransfers = [...transfers].sort((left, right) => compareUtf8Bytes(left?.path, right?.path))
  if (JSON.stringify(transfers) !== JSON.stringify(canonicalTransfers)) {
    add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} transferred surfaces must be sorted by path`)
  }
  const partitionPaths = [...surfaces, ...transfers].map((surface) => surface?.path)
  if (partitionPaths.length !== new Set(partitionPaths).size) {
    add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} deletion/transfer partition contains a duplicate surface path`)
  }
  for (const surface of surfaces) {
    if (!closedKeys(surface, ['path', 'kind', 'sha256']) || !['file', 'tree'].includes(surface.kind) || !/^[a-f0-9]{64}$/.test(surface.sha256 || '')) {
      add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} retired surface is open-shaped or invalid`)
      continue
    }
    const destination = manifestPath(repo, surface.path, `${retired.id} retired surface`)
    if (!destination) continue
    if (['README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md', 'CHANGELOG.md', 'LICENSE.md'].includes(surface.path)) {
      add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} tombstone targets a protected product document:${surface.path}`)
    }
    if (commonInstruction?.destination && pathsOverlap(surface.path, commonInstruction.destination)) {
      add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} provider tombstone targets the common instruction authority:${surface.path}`)
    }
    retiredSurfacePaths.push(surface.path)
    if (activeOwnedSurfaces.some((candidate) => pathsOverlap(candidate.path, surface.path))) {
      add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} deletion tombstone remains owned by an active provider:${surface.path}`)
    }
    if (pathEntryExists(destination)) add('GOV-LIFECYCLE-001', 'BLOCKER', `retired provider surface has not converged to absent:${surface.path}`)
  }
  for (const surface of transfers) {
    if (!closedKeys(surface, ['path', 'kind']) || !['file', 'tree'].includes(surface.kind)) {
      add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} transferred surface is open-shaped or invalid`)
      continue
    }
    const destination = manifestPath(repo, surface.path, `${retired.id} transferred surface`)
    if (!destination) continue
    if (['README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md', 'CHANGELOG.md', 'LICENSE.md'].includes(surface.path)) {
      add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} transfer targets a protected product document:${surface.path}`)
    }
    if (!replacementSurfaces?.some((candidate) => candidate.path === surface.path && candidate.kind === surface.kind)) {
      add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} transfer is not exactly owned by replacement ${retired.replacementProviderId}:${surface.path}`)
    }
    if (activeOwnedSurfaces.some((candidate) => candidate.providerId !== retired.replacementProviderId && pathsOverlap(candidate.path, surface.path))) {
      add('GOV-LIFECYCLE-001', 'BLOCKER', `${retired.id} transfer is also owned by a non-replacement provider:${surface.path}`)
    }
  }
}
if (
  JSON.stringify(retiredProviderIds) !== JSON.stringify([...new Set(retiredProviderIds)].sort())
  || retiredSurfacePaths.length !== new Set(retiredSurfacePaths).size
) add('GOV-LIFECYCLE-001', 'BLOCKER', 'retired provider ids and tombstone paths must be globally unique and sorted')
for (const [providerId, surface] of Object.entries(providerSurfaces || {})) {
  const declaration = bom?.providers?.[providerId]
  if (
    !closedKeys(declaration, ['schemaVersion', 'generated', 'instruction', 'hooks', 'skills', 'capabilities', 'exclusions'])
    || declaration.schemaVersion !== 1
    || !closedKeys(declaration.capabilities, ['nativeHooks', 'hookEnforcement', 'hardGate'])
  ) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} immutable BOM provider record is open-shaped or unknown-versioned`)
    continue
  }
  if (declaration.generated !== Boolean(surface?.generated)) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} generated/disabled state differs from the immutable BOM`)
    continue
  }
  if (JSON.stringify(declaration.capabilities) !== JSON.stringify(surface.capabilities)) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} provider capability differs from the immutable BOM`)
  }
  const instructionName = typeof declaration.instruction === 'string' ? declaration.instruction.replaceAll('\\', '/').split('/').at(-1) : null
  if (!instructionName || !discoveryInventory.instructionNames.includes(instructionName)) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} instruction is not reserved by the signed discovery policy`)
  }
  if (typeof declaration.hooks === 'string' && !discoveryInventory.configPaths.includes(declaration.hooks)) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} hook config is not reserved by the signed discovery policy`)
  }
  for (const [kind, value] of [['instruction', declaration.instruction], ['hooks', declaration.hooks], ['skills', declaration.skills]]) {
    if (typeof value !== 'string') continue
    const root = value.replaceAll('\\', '/').split('/')[0]
    if (root.startsWith('.') && !discoveryInventory.providerRootNames.includes(root)) {
      add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} ${kind} root ${root} is not reserved by the signed discovery policy`)
    }
  }
  if (surface.generated) {
    if (
      declaration.instruction !== surface.instructionDestination
      || declaration.hooks !== surface.hookDestination
      || declaration.skills !== surface.skillDestination
    ) add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} destination binding differs from the immutable BOM`)
    continue
  }
  if (JSON.stringify(declaration.exclusions || []) !== JSON.stringify(surface.exclusions || [])) {
    add('GOV-PROVIDER-002', 'BLOCKER', `${providerId} disabled-provider exclusions differ from the immutable BOM`)
  }
  for (const [kind, value] of [['instruction', declaration.instruction], ['hook', declaration.hooks], ['skill', declaration.skills]]) {
    if (typeof value !== 'string' || !value) continue
    const destination = manifestPath(repo, value, `${providerId} disabled ${kind} destination`)
    if (!destination || generatedProviderDestinations.has(resolve(destination))) continue
    registerProviderRootOnly(destination)
    if (pathEntryExists(destination)) {
      add('GOV-EXTENSION-001', 'BLOCKER', `${providerId} is disabled but its undeclared ${kind} surface exists at ${value}`)
    }
  }
}
if (!generatedSurfaces.length) add('GOV-PROVIDER-001', 'BLOCKER', 'providerSurfaces has no generated provider adapter')

const rawManagedLaunchers = manifest?.launchers || manifest?.codex?.hooksJson || []
const managedLaunchers = Array.isArray(rawManagedLaunchers)
  ? rawManagedLaunchers.filter((name) => typeof name === 'string' && /^[A-Za-z0-9._-]+\.(?:sh|mjs|py)$/.test(name))
  : []
if (
  JSON.stringify(rawManagedLaunchers) !== JSON.stringify([...new Set(managedLaunchers)].sort())
  || managedLaunchers.length === 0
) add('GOV-CORPUS-001', 'BLOCKER', 'installed manifest launcher inventory must be non-empty, safe, unique, and sorted')
// Claude commands and subagent definitions are package-owned discovery leaves too. Keep the
// directory closed even while today's classified sets are empty: a later release may add an exact
// file without requiring the checker to open the entire directory to consumer-owned content.
const materialization = manifest?.consumer?.materialization
const materializationExactPaths = materialization?.exactPaths
const materializationPathPrefixes = materialization?.pathPrefixes
if (
  !closedKeys(materialization, ['exactPaths', 'pathPrefixes'])
  || !Array.isArray(materializationExactPaths)
  || !Array.isArray(materializationPathPrefixes)
) add('GOV-CORPUS-001', 'BLOCKER', 'installed manifest has no closed consumer materialization inventory')
const canonicalMaterializationPath = (value, prefix) => {
  if (
    typeof value !== 'string'
    || !value
    || value.includes('\\')
    || value.includes('\0')
    || isAbsolute(value)
    || (prefix ? !value.endsWith('/') : value.endsWith('/'))
  ) return null
  const path = prefix ? value.slice(0, -1) : value
  const segments = path.split('/')
  if (segments.some((segment) => !segment || segment === '.' || segment === '..') || segments[0] === '.git') return null
  return value
}
const materializationInventory = (values, prefix, label) => {
  const valid = (values || []).map((value) => canonicalMaterializationPath(value, prefix)).filter(Boolean)
  const canonical = [...new Set(valid)].sort()
  if (JSON.stringify(values || []) !== JSON.stringify(canonical)) {
    add('GOV-CORPUS-001', 'BLOCKER', `consumer materialization ${label} must be safe, unique, and sorted`)
  }
  return canonical
}
const exactMaterializationPaths = materializationInventory(materializationExactPaths, false, 'exactPaths')
const prefixMaterializationPaths = materializationInventory(materializationPathPrefixes, true, 'pathPrefixes')
const exactMaterializationSet = new Set(exactMaterializationPaths)
const expectedProviderPrefixes = generatedSurfaces.flatMap(([, surface]) => [
  ...(surface.skills || []).map((name) => `${surface.skillDestination}/${name}/`),
  ...(surface.trees || []).map((tree) => `${tree.destination}/`),
]).sort()
if (JSON.stringify(prefixMaterializationPaths) !== JSON.stringify(expectedProviderPrefixes)) {
  add('GOV-CORPUS-001', 'BLOCKER', 'consumer path-prefix materialization inventory does not exactly match provider skill and product-tree surfaces')
}
if (
  !commonInstruction?.destination
  || exactMaterializationPaths.filter((path) => path === commonInstruction.destination).length !== 1
  || !(corpusLock?.entries || []).some((entry) => entry?.file === commonInstruction.artifact)
) add('GOV-CORPUS-001', 'BLOCKER', 'common instruction must have exactly one locked artifact and one consumer destination')
const materializationAllows = (relativePath, directory) => {
  if (exactMaterializationSet.has(relativePath) || prefixMaterializationPaths.some((prefix) => relativePath.startsWith(prefix))) return true
  if (!directory) return false
  const descendantPrefix = `${relativePath}/`
  return exactMaterializationPaths.some((path) => path.startsWith(descendantPrefix))
    || prefixMaterializationPaths.some((path) => path.startsWith(descendantPrefix))
}
const compatibilityCategories = manifest?.consumer?.compatibilityCategories
const compatibilityFileSurfacesByProvider = new Map()
if (!Array.isArray(compatibilityCategories)) {
  add('GOV-CORPUS-001', 'BLOCKER', 'installed compatibility category inventory must be an array')
} else {
  const categoryNames = compatibilityCategories.map((category) => category?.name)
  if (JSON.stringify(categoryNames) !== JSON.stringify([...new Set(categoryNames)].sort())) {
    add('GOV-CORPUS-001', 'BLOCKER', 'installed compatibility categories must be sorted and unique by name')
  }
  for (const category of compatibilityCategories) {
    if (
      !closedKeys(category, ['artifactRoot', 'destinationRoot', 'entries', 'name', 'providerId', 'schemaVersion'])
      || category.schemaVersion !== 1
      || !['agents', 'commands'].includes(category.name)
      || !/^[a-z][a-z0-9-]*$/.test(category.providerId || '')
      || !Array.isArray(category.entries)
    ) {
      add('GOV-CORPUS-001', 'BLOCKER', 'installed compatibility category record is open-shaped or invalid')
      continue
    }
    const artifactRoot = canonicalMaterializationPath(category.artifactRoot, false)
    const destinationRoot = canonicalMaterializationPath(category.destinationRoot, false)
    const entries = category.entries.filter((name) => /^[A-Za-z0-9][A-Za-z0-9_.@-]*\.md$/.test(name))
    if (
      !artifactRoot
      || !destinationRoot
      || JSON.stringify(category.entries) !== JSON.stringify([...new Set(entries)].sort())
      || JSON.stringify(manifest?.[category.name]) !== JSON.stringify(category.entries)
    ) {
      add('GOV-CORPUS-001', 'BLOCKER', `compatibility category ${category.name} has an unsafe or divergent inventory`)
      continue
    }
    const ownerSurfaces = managedSurfacesByProvider.get(category.providerId)
    if (!ownerSurfaces) add('GOV-PROVIDER-002', 'BLOCKER', `compatibility category ${category.name} has no active provider owner`)
    for (const name of entries) {
      const artifactPath = `${artifactRoot}/${name}`
      const destinationPath = `${destinationRoot}/${name}`
      const providerFiles = compatibilityFileSurfacesByProvider.get(category.providerId) || []
      providerFiles.push({ path: destinationPath, kind: 'file' })
      compatibilityFileSurfacesByProvider.set(category.providerId, providerFiles)
      if (!(corpusLock?.entries || []).some((entry) => entry?.file === artifactPath)) {
        add('GOV-CORPUS-003', 'BLOCKER', `compatibility category artifact is absent from corpus lock:${artifactPath}`)
      }
      if (!exactMaterializationSet.has(destinationPath)) {
        add('GOV-CORPUS-001', 'BLOCKER', `compatibility category destination is absent from exact materialization:${destinationPath}`)
      }
      if (!ownerSurfaces?.some((surface) => surface.path === destinationPath && surface.kind === 'file')) {
        add('GOV-PROVIDER-002', 'BLOCKER', `compatibility category destination is absent from provider lifecycle ownership:${destinationPath}`)
      }
      const artifact = manifestPath(forkRoot, artifactPath, `compatibility category ${category.name} artifact ${name}`)
      const destination = manifestPath(repo, destinationPath, `compatibility category ${category.name} destination ${name}`)
      if (!artifact || !destination) continue
      generatedProviderDestinations.add(resolve(destination))
      registerProviderPath(destination, 'file')
      assertTreeEqual('GOV-ADAPTER-005', `compatibility category ${category.name} ${name}`, destination, artifact)
    }
  }
  for (const name of ['agents', 'commands']) if (
    !compatibilityCategories.some((category) => category.name === name)
    && (manifest?.[name] || []).length
  ) add('GOV-CORPUS-001', 'BLOCKER', `legacy ${name} inventory has no active compatibility category owner`)
}
const activeLifecycleProviderIds = generatedSurfaces.map(([providerId]) => providerId).sort()
const currentSnapshotProviderIds = currentSnapshot?.providers?.map((provider) => provider.id) || []
if (currentSnapshot && JSON.stringify(currentSnapshotProviderIds) !== JSON.stringify(activeLifecycleProviderIds)) {
  lifecycleProblem('current provider snapshot ids do not exactly match active generated provider surfaces')
}
const currentSnapshotProvidersById = new Map((currentSnapshot?.providers || []).map((provider) => [provider.id, provider]))
for (const [providerId, surface] of generatedSurfaces) {
  const currentProvider = currentSnapshotProvidersById.get(providerId)
  const actualManagedSurfaces = managedSurfacesByProvider.get(providerId) || []
  if (!currentProvider || JSON.stringify(currentProvider.surfaces) !== JSON.stringify(actualManagedSurfaces)) {
    lifecycleProblem(`${providerId} current snapshot managed surfaces do not exactly match the installed provider surface inventory`)
  }

  const instructionEngine = providerMaterializers?.instructionViews?.[surface.instructionMaterializerId]?.engine
  const expectedManagedFiles = [
    ...(instructionEngine === 'shared-instruction-v1' ? [] : [{ path: surface.instructionDestination, kind: 'file' }]),
    ...(typeof surface.hookDestination === 'string' ? [{ path: surface.hookDestination, kind: 'file' }] : []),
    ...(compatibilityFileSurfacesByProvider.get(providerId) || []),
  ].sort((left, right) => compareUtf8Bytes(left.path, right.path))
  const actualManagedFiles = actualManagedSurfaces
    .filter((managed) => managed.kind === 'file')
    .sort((left, right) => compareUtf8Bytes(left.path, right.path))
  if (JSON.stringify(actualManagedFiles) !== JSON.stringify(expectedManagedFiles)) {
    add(
      'GOV-PROVIDER-002',
      'BLOCKER',
      `${providerId} managed file ownership must exactly equal its non-shared instruction, hook config, and compatibility-category leaves`,
    )
  }
}
const mergeSurfaces = generatedSurfaces.filter(([providerId]) => surfaceHookMaterializers.get(providerId)?.mergeStrategy === 'merge-hook-map-into-base-v1')
const mergePolicy = readJson(manifestPath(forkRoot, 'launchers/settings-hooks.json', 'provider hook merge policy'), 'GOV-ADAPTER-001')
const mergeProviderIds = mergeSurfaces.map(([providerId]) => providerId).sort()
const mergePolicyProviderIds = Object.keys(mergePolicy?.surfaces || {}).sort()
const mergeDigestProviderIds = Object.keys(bom?.payload?.mergeSurfaceDigests || {}).sort()
if (
  !closedKeys(mergePolicy, ['_generated', 'kind', 'schemaVersion', 'sourceDigest', 'surfaces'])
  || mergePolicy?._generated !== 'build-fork-governance.mjs'
  || mergePolicy?.kind !== 'provider-hook-merge-policies'
  || mergePolicy?.schemaVersion !== 1
  || !/^[a-f0-9]{64}$/.test(mergePolicy?.sourceDigest || '')
  || JSON.stringify(mergePolicyProviderIds) !== JSON.stringify(mergeProviderIds)
  || JSON.stringify(mergeDigestProviderIds) !== JSON.stringify(mergeProviderIds)
) add('GOV-ADAPTER-001', 'BLOCKER', 'provider hook merge policy/BOM inventory does not exactly match every merge-capable provider')
for (const [providerId, surface] of mergeSurfaces) {
  const materializer = surfaceHookMaterializers.get(providerId)
  const baseTemplate = providerMaterializers?.hookBaseTemplateContracts?.[materializer?.baseTemplateContract]
  const policy = mergePolicy?.surfaces?.[providerId]
  if (
    materializer?.engine !== 'json-hook-map-v1'
    || !closedKeys(policy, [
      'baseTemplateContract', 'hookArtifact', 'hookDestination', 'hookMaterializerId', 'mergeStrategy',
      'permissionPolicy', 'retiredHookRegistrations', 'schemaVersion',
    ])
    || policy.schemaVersion !== 1
    || policy.hookArtifact !== surface.hookArtifact
    || policy.hookDestination !== surface.hookDestination
    || policy.hookMaterializerId !== surface.hookMaterializerId
    || policy.mergeStrategy !== materializer.mergeStrategy
    || policy.baseTemplateContract !== materializer.baseTemplateContract
    || !baseTemplate
  ) {
    add('GOV-ADAPTER-004', 'BLOCKER', `${providerId} template-backed hook materializer is unsupported by the closed merge runtime`)
    continue
  }
  const settings = installedSurfaceHookConfigs.get(providerId)
  const canonicalConfig = surfaceHookConfigs.get(providerId)
  const hookArtifact = manifestPath(forkRoot, surface.hookArtifact, `${providerId} canonical hook artifact`)
  if (!hookArtifact || bom?.payload?.mergeSurfaceDigests?.[providerId] !== fileSha(hookArtifact)) {
    add('GOV-ADAPTER-003', 'BLOCKER', `${providerId} canonical merge surface digest != immutable governance BOM`)
  }
  if (JSON.stringify(settings?.[materializer.hooksField] || {}) !== JSON.stringify(canonicalConfig?.[materializer.hooksField] || {})) {
    add('GOV-EXTENSION-001', 'BLOCKER', `${providerId} native hook wiring contains an undeclared executable extension; product policy belongs in governance/overlay.md`)
  }
  if (!Array.isArray(policy.retiredHookRegistrations)) {
    add('GOV-ADAPTER-004', 'BLOCKER', `${providerId} retired hook registration policy is invalid`)
  } else {
    const ids = []
    const paths = []
    for (const record of policy.retiredHookRegistrations) {
      if (
        !closedKeys(record, ['id', 'path', 'provider', 'reasonCode'])
        || record.provider !== providerId
        || !/^[a-z][a-z0-9-]*$/.test(record.id || '')
        || !/^[A-Z][A-Z0-9_]*$/.test(record.reasonCode || '')
        || !canonicalMaterializationPath(record.path, false)
      ) add('GOV-ADAPTER-004', 'BLOCKER', `${providerId} retired hook registration policy is invalid`)
      ids.push(record.id)
      paths.push(record.path)
      if (JSON.stringify(settings || {}).includes(JSON.stringify(record.path).slice(1, -1))) {
        add('GOV-ADAPTER-005', 'BLOCKER', `${providerId} settings still reference retired hook registration ${record.id}`)
      }
    }
    if (JSON.stringify(ids) !== JSON.stringify([...ids].sort()) || new Set(paths).size !== paths.length) {
      add('GOV-ADAPTER-004', 'BLOCKER', `${providerId} retired hook registrations must be sorted and path-unique`)
    }
  }
  const specializedBaseFields = baseTemplate.engine === 'claude-permission-policy-v1'
    ? ['permissions']
    : []
  for (const [key, value] of Object.entries(canonicalConfig || {})) {
    if ([materializer.hooksField, ...specializedBaseFields].includes(key)) continue
    if (JSON.stringify(settings?.[key]) !== JSON.stringify(value)) {
      add('GOV-ADAPTER-005', 'BLOCKER', `${providerId} base-template field ${key} differs from its canonical projection`)
    }
  }
  if (baseTemplate.engine === 'claude-permission-policy-v1') {
    const permissionPolicy = policy.permissionPolicy
    const canonicalPermissions = canonicalConfig?.permissions
    const installedPermissions = settings?.permissions
    if (
      !closedKeys(permissionPolicy, ['retiredPermissionAllow', 'sha256', 'source'])
      || permissionPolicy.source !== baseTemplate.source
      || !/^[a-f0-9]{64}$/.test(permissionPolicy.sha256 || '')
      || !Array.isArray(permissionPolicy.retiredPermissionAllow)
      || !permissionPolicy.retiredPermissionAllow.length
      || permissionPolicy.retiredPermissionAllow.some((rule) => typeof rule !== 'string' || !/^Bash\(.+\)$/.test(rule))
      || !canonicalPermissions
      || !installedPermissions
      || Object.hasOwn(canonicalConfig, 'disableAutoMode')
      || Object.hasOwn(settings || {}, 'disableAutoMode')
      || canonicalPermissions.defaultMode !== installedPermissions.defaultMode
      || canonicalPermissions.disableBypassPermissionsMode !== installedPermissions.disableBypassPermissionsMode
      || !Array.isArray(installedPermissions.allow)
      || !Array.isArray(installedPermissions.ask)
      || !Array.isArray(installedPermissions.deny)
      || installedPermissions.allow.some((rule) => (
        typeof rule !== 'string'
        || installedPermissions.ask.includes(rule)
        || installedPermissions.deny.includes(rule)
      ))
      || installedPermissions.ask.some((rule) => typeof rule !== 'string')
      || installedPermissions.deny.some((rule) => typeof rule !== 'string')
      || (canonicalPermissions.allow || []).some((rule) => !installedPermissions.allow.includes(rule))
      || (canonicalPermissions.ask || []).some((rule) => !installedPermissions.ask.includes(rule))
      || (canonicalPermissions.deny || []).some((rule) => !installedPermissions.deny.includes(rule))
      || permissionPolicy.retiredPermissionAllow.some((rule) => installedPermissions.allow.includes(rule))
      || Object.hasOwn(installedPermissions, 'disableAutoMode')
      || Object.hasOwn(settings || {}, 'defaultMode')
    ) add('GOV-ADAPTER-005', 'BLOCKER', `${providerId} permission base was not safely materialized from its registered contract`)
  } else if (policy.permissionPolicy !== null) {
    add('GOV-ADAPTER-004', 'BLOCKER', `${providerId} non-permission base template claims a permission policy`)
  }
}

const canonicalEventSurfaces = generatedSurfaces
  .map(([providerId, surface]) => {
    const config = surfaceHookConfigs.get(providerId)
    const materializer = surfaceHookMaterializers.get(providerId)
    const rawNativeEvents = !surface.capabilities.nativeHooks
      ? []
      : materializer?.engine === 'json-hook-map-v1'
      ? Object.keys(config?.[materializer.hooksField] || {})
      : materializer?.engine === 'json-hook-event-list-v1'
        ? (config?.[materializer.eventsField] || []).map((record) => record?.[materializer.eventField]).filter((event) => typeof event === 'string')
        : []
    const bindings = surfaceNativeEventBindings.get(providerId) || []
    const canonicalEvents = bindings.map((record) => record.canonicalEvent)
    return [providerId, canonicalEvents, [...new Set(rawNativeEvents)].sort(), rawNativeEvents.length !== new Set(rawNativeEvents).size, surface.nativeHookCoverage]
  })
const canonicalEventsByProvider = new Map(canonicalEventSurfaces.map(([providerId, events]) => [providerId, events]))
const nativeEventsByProvider = new Map(canonicalEventSurfaces.map(([providerId, , nativeEvents]) => [providerId, nativeEvents]))
const productEventBaseline = canonicalEventSurfaces[0]?.[4]?.canonicalEvents || []
for (const [providerId, events, nativeEvents, duplicateNativeEvents, coverage] of canonicalEventSurfaces) {
  if (JSON.stringify(coverage?.canonicalEvents || []) !== JSON.stringify(productEventBaseline)) {
    add('GOV-PROVIDER-001', 'BLOCKER', `${providerId} product hook event authority differs from the signed provider baseline`)
  }
  if (JSON.stringify(events) !== JSON.stringify(coverage?.projectedEvents || [])) {
    add('GOV-PROVIDER-001', 'BLOCKER', `${providerId} projected native hook events differ from its machine-readable coverage record`)
  }
  if (duplicateNativeEvents || JSON.stringify(nativeEvents) !== JSON.stringify((coverage?.projectedNativeEvents || []).map((record) => record.nativeEvent).sort())) {
    add('GOV-PROVIDER-001', 'BLOCKER', `${providerId} native hook configuration event identifiers differ from its canonical-to-native bindings`)
  }
}

const launcherDestination = manifest?.consumer?.launcherDestination
const launcherRootName = typeof launcherDestination === 'string' ? launcherDestination.replaceAll('\\', '/').split('/')[0] : null
if (
  typeof launcherDestination !== 'string'
  || !launcherDestination
  || discoveryInventory.providerRootNames.includes(launcherRootName)
  || discoveryInventory.pluginRootNames.includes(launcherRootName)
) add('GOV-ADAPTER-005', 'BLOCKER', 'shared launcher destination must be provider-neutral and outside every provider discovery root')
const committedLauncherRoot = manifestPath(repo, launcherDestination, 'shared launcher destination')
if (committedLauncherRoot) canonicalReplayExcludedRoots.add(resolve(committedLauncherRoot))
const launcherLifecycleOwners = generatedSurfaces.filter(([, surface]) => (surface.managedSurfaces || []).some((managed) => (
  managed.path === launcherDestination
  || managed.path.startsWith(`${launcherDestination}/`)
  || launcherDestination?.startsWith(`${managed.path}/`)
)))
if (launcherLifecycleOwners.length) {
  add('GOV-ADAPTER-005', 'BLOCKER', `shared launcher substrate is incorrectly owned by provider lifecycle:${launcherLifecycleOwners.map(([id]) => id).join(',')}`)
}
const expectedLauncherDestinations = managedLaunchers.map((launcher) => `${launcherDestination}/${launcher}`).sort()
const actualLauncherDestinations = exactMaterializationPaths
  .filter((path) => managedLaunchers.some((launcher) => path.endsWith(`/${launcher}`)))
  .sort()
if (JSON.stringify(actualLauncherDestinations) !== JSON.stringify(expectedLauncherDestinations)) {
  add('GOV-CORPUS-001', 'BLOCKER', 'shared launchers must have exactly one provider-neutral materialization destination')
}
for (const launcher of managedLaunchers) {
  const committed = committedLauncherRoot ? join(committedLauncherRoot, launcher) : null
  const shipped = join(forkRoot, 'launchers', launcher)
  if (!committed || !isRegularFile(committed) || !isRegularFile(shipped) || fileSha(committed) !== fileSha(shipped)) add('GOV-ADAPTER-005', 'BLOCKER', `shared thin adapter drift: ${launcher}`)
  if (!exactMaterializationSet.has(`${launcherDestination}/${launcher}`)) {
    add('GOV-CORPUS-001', 'BLOCKER', `shared launcher is absent from consumer materialization inventory:${launcher}`)
  }
}
if (!committedLauncherRoot || !repositoryPathIsSafe(committedLauncherRoot) || !pathEntryExists(committedLauncherRoot) || !lstatSync(committedLauncherRoot).isDirectory()) {
  add('GOV-EXTENSION-001', 'BLOCKER', 'provider-neutral shared launcher directory is missing or unsafe')
} else {
  const actualLaunchers = readdirSync(committedLauncherRoot).sort()
  const expectedLaunchers = [...managedLaunchers].sort()
  if (JSON.stringify(actualLaunchers) !== JSON.stringify(expectedLaunchers)) {
    add('GOV-EXTENSION-001', 'BLOCKER', 'undeclared files are forbidden in the shared launcher directory; executable extensions must be promoted through the provider-neutral package SSOT')
  }
}

const managedSharedSkills = manifest?.skills || []
// 產品名單裡的套件帶來的技能:只放行 lib/package-skills.mjs 自己產生、內容對得上的指路檔(BL-1608);其他多出來的照擋
const skillPointerDirectories = new Set()
const packageSkillList = readPackageSkillList(repo)
for (const problem of packageSkillList.problems) add(PACKAGE_SKILLS_RULE, 'BLOCKER', problem)
for (const [providerId, surface] of generatedSurfaces) {
  const skillRoot = manifestPath(repo, surface.skillDestination, `${providerId} skill destination`)
  if (!skillRoot || !repositoryPathIsSafe(skillRoot) || !pathEntryExists(skillRoot) || !lstatSync(skillRoot).isDirectory()) {
    add('GOV-SKILL-004', 'BLOCKER', `${providerId} skill directory is missing or unsafe`)
    continue
  }
  const actualEntries = readdirSync(skillRoot).sort().filter((name) => {
    if ((surface.skills || []).includes(name) || !isSkillPointer(join(skillRoot, name))) return true
    skillPointerDirectories.add(resolve(skillRoot, name))
    return false
  })
  const expectedEntries = [...new Set(surface.skills || [])].sort()
  if (JSON.stringify(actualEntries) !== JSON.stringify(expectedEntries)) {
    add('GOV-SKILL-004', 'BLOCKER', `${providerId} skill directory contains undeclared executable content; extensions must be promoted through the provider-neutral package SSOT`)
  }
}
if (!packageSkillList.problems.length) {
  const notices = skillPointerNotices(repo, {
    destinations: [...new Set(generatedSurfaces.map(([, surface]) => surface.skillDestination))].sort(),
    reserved: [...new Set(generatedSurfaces.flatMap(([, surface]) => surface.skills || []))].sort(),
  })
  for (const notice of notices) add(PACKAGE_SKILLS_RULE, 'WARNING', notice)
}
if (bom?.payload?.sharedSkillCount !== managedSharedSkills.length) add('GOV-SKILL-003', 'BLOCKER', `managed shared skill count ${managedSharedSkills.length} != BOM ${bom?.payload?.sharedSkillCount}`)
const lockedSharedSkills = (corpusLock?.entries || []).filter((entry) => entry.file.startsWith('skills/')).map((entry) => `${entry.file}:${entry.sha256}`).sort()
if (bom?.payload?.sharedSkillsSha256 !== sha256(lockedSharedSkills.join('\n') + '\n')) add('GOV-SKILL-003', 'BLOCKER', 'shared skill aggregate digest != governance BOM')

// Provider runtimes create local, git-ignored state directly below their discovery root:
// Claude Code's .cc-writes write journal and the governance dispatcher's telemetry logs
// (template/ds-product-template/.gitignore already declares .claude/logs/ as runtime noise;
// both are empirically present in live consumer repos). They are not instruction/config/skill/
// command/agent/hook discovery surfaces, and every executable/discovery class above stays
// digest-closed, so skipping these exact direct children of the Claude root cannot open an
// unsigned policy or execution surface. Symlink and plain-file impostors still fail below.
const claudeRuntimeStateNames = new Set(['.cc-writes', 'logs'])
for (const [providerRoot, plan] of providerRootPlans) {
  if (!pathEntryExists(providerRoot)) continue
  if (!repositoryPathIsSafe(providerRoot) || lstatSync(providerRoot).isSymbolicLink() || !lstatSync(providerRoot).isDirectory()) {
    add('GOV-EXTENSION-001', 'BLOCKER', `provider-native root must be a real directory:${relative(repo, providerRoot)}`)
    continue
  }
  const providerRootIsClaude = relative(repo, providerRoot) === '.claude'
  const leaves = [...plan.files, ...plan.trees]
  const visit = (directory) => {
    for (const name of readdirSync(directory).sort()) {
      const absolute = resolve(directory, name)
      const info = lstatSync(absolute)
      const rel = relative(repo, absolute).replaceAll('\\', '/')
      if (info.isSymbolicLink()) {
        add('GOV-EXTENSION-001', 'BLOCKER', `provider-native surface contains an undeclared symlink:${rel}`)
        continue
      }
      if (providerRootIsClaude && directory === providerRoot && info.isDirectory() && claudeRuntimeStateNames.has(name)) continue
      if (skillPointerDirectories.has(absolute)) continue
      if (plan.files.has(absolute)) {
        if (!info.isFile()) add('GOV-EXTENSION-001', 'BLOCKER', `provider-native managed file has the wrong type:${rel}`)
        continue
      }
      if (plan.trees.has(absolute)) {
        if (!info.isDirectory()) add('GOV-EXTENSION-001', 'BLOCKER', `provider-native managed tree has the wrong type:${rel}`)
        else visit(absolute)
        continue
      }
      const isManagedAncestor = leaves.some((leaf) => leaf.startsWith(`${absolute}${sep}`))
      if (isManagedAncestor && info.isDirectory()) visit(absolute)
      else if (materializationAllows(rel, info.isDirectory())) {
        if (info.isDirectory()) visit(absolute)
        else if (!info.isFile() || info.nlink !== 1) add('GOV-EXTENSION-001', 'BLOCKER', `provider-native materialization is not one regular file:${rel}`)
      } else add('GOV-EXTENSION-001', 'BLOCKER', `undeclared provider-native executable/discovery surface:${rel}`)
    }
  }
  visit(providerRoot)
}

// Repository-level provider discovery is also closed. Codex and Claude can discover instruction,
// config and MCP files below the repository root, so hashing only the root projections would still
// leave a second policy/tool SSOT in an application subdirectory. Provider roots already verified
// above (including authenticated skill trees) are skipped; generated/build dependency trees are
// non-source and intentionally excluded from this discovery walk.
const managedProviderRoots = new Set([...providerRootPlans.keys()].map((path) => resolve(path)))
const reservedProviderRootNames = new Set([
  ...discoveryInventory.providerRootNames,
  ...discoveryInventory.pluginRootNames,
])
const canonicalInstructionDestinations = new Set(generatedSurfaces
  .map(([, surface]) => surface?.instructionDestination)
  .filter((path) => typeof path === 'string' && path)
  .map((path) => resolve(repo, path)))
const reservedInstructionNames = new Set(discoveryInventory.instructionNames)
const overrideInstructionNames = new Set(discoveryInventory.instructionOverrideNames)
const reservedConfigPaths = [...discoveryInventory.configPaths]
const canonicalConfigDestinations = new Set(generatedSurfaces
  .map(([, surface]) => surface?.hookDestination)
  .filter((path) => typeof path === 'string' && path)
  .map((path) => resolve(repo, path)))
const matchedDiscoveryConfig = (rel, name) => reservedConfigPaths.find((path) => path.includes('/')
  ? rel === path || rel.endsWith(`/${path}`)
  : name === path)
const reservedDiscoveryLeaf = (rel, name) => (
  reservedInstructionNames.has(name)
  || overrideInstructionNames.has(name)
  || Boolean(matchedDiscoveryConfig(rel, name))
)
const visitDiscoverySurfaces = (directory) => {
  const names = readdirIfReadable(directory)
  if (!names) return
  for (const name of names.sort()) {
    const absolute = resolve(directory, name)
    const rel = relative(repo, absolute).replaceAll('\\', '/')
    const info = lstatIfReadable(absolute)
    if (!info) {
      // Reserved provider discovery surfaces must stay verifiable; only non-reserved names degrade.
      if (reservedProviderRootNames.has(name) || reservedDiscoveryLeaf(rel, name)) {
        add('GOV-EXTENSION-001', 'BLOCKER', `provider discovery surface is unreadable and cannot be verified:${rel}`)
      }
      continue
    }
    if (info.isSymbolicLink()) {
      if (reservedProviderRootNames.has(name) || reservedDiscoveryLeaf(rel, name)) {
        add('GOV-SYMLINK-001', 'BLOCKER', `provider discovery surface is a symbolic-link alias:${rel}`)
      }
      continue
    }
    if (info.isDirectory()) {
      if (managedProviderRoots.has(absolute) || discoveryTraversalExcludedRoots.has(absolute)) continue
      if (reservedProviderRootNames.has(name)) {
        add('GOV-EXTENSION-001', 'BLOCKER', `nested provider-native discovery root is undeclared:${rel}`)
        continue
      }
      visitDiscoverySurfaces(absolute)
      continue
    }
    if (!info.isFile()) {
      if (reservedDiscoveryLeaf(rel, name)) add('GOV-SPECIAL-001', 'BLOCKER', `provider discovery surface is not a regular file:${rel}`)
      continue
    }
    if (info.nlink !== 1 && reservedDiscoveryLeaf(rel, name)) {
      add('GOV-ALIAS-001', 'BLOCKER', `provider discovery surface has a hard-link alias:${rel}`)
      continue
    }
    const matchedConfig = matchedDiscoveryConfig(rel, name)
    if (matchedConfig && !canonicalConfigDestinations.has(absolute)) {
      add('GOV-EXTENSION-001', 'BLOCKER', `provider config/MCP discovery surface is undeclared:${rel} (policy:${matchedConfig})`)
      continue
    }
    if (overrideInstructionNames.has(name)) {
      add('GOV-EXTENSION-001', 'BLOCKER', `provider instruction override/local file is undeclared:${rel}`)
      continue
    }
    if (reservedInstructionNames.has(name) && !canonicalInstructionDestinations.has(absolute)) {
      add('GOV-EXTENSION-001', 'BLOCKER', `nested provider instruction is undeclared:${rel}`)
    }
  }
}
if (repositoryRootSafe) visitDiscoverySurfaces(repo)

const governanceRoot = join(repo, 'governance')
if (!repositoryPathIsSafe(governanceRoot) || !pathEntryExists(governanceRoot) || lstatSync(governanceRoot).isSymbolicLink() || !lstatSync(governanceRoot).isDirectory()) {
  add('GOV-EXTENSION-001', 'BLOCKER', 'governance must be a real directory containing only immutable locks, authenticated managed data, the declared launcher substrate, optional overlay.md, and the optional content-debt-baseline.json / a11y-debt-baseline.json')
} else {
  // Governance data files are allowed only when the immutable consumer BOM declares their exact
  // repository path and digest. Deriving both files and parent directories from that authenticated
  // authority lets a release add non-executable data (for example trust registries and schemas)
  // without turning governance/ into an open local policy or executable extension home.
  // Filesystem execute bits are not a data/code boundary: `node file.mjs` and `bash file.sh`
  // execute mode-0644 files. Dynamic direct leaves therefore use a closed lowercase JSON data
  // class. Fixed Markdown/lock/overlay homes retain their separate authority below.
  const requiredManagedGuide = 'governance/consumer-governance.md'
  if (!expectedManagedNames.includes(requiredManagedGuide)) {
    add('GOV-MANAGED-FILE-002', 'BLOCKER', `${requiredManagedGuide} must remain bound to the immutable managed-file BOM`)
  }
  // content-debt-baseline.json:產品自有的內容欠債基準(2026-11-26),固定住處,形狀與 digest 由下方內容重播前驗證。
  // a11y-debt-baseline.json:產品自有的 a11y 欠債清單(2026-11-30,BL-101),形狀與 digest 由 audit-consumer-a11y.mjs 驗。
  // ds-dev-warning-claims.txt:產品自有、可省略的 DS 開發提醒認領檔(2026-12-11,BL-429),格式與四種判定由 audit-consumer-a11y.mjs 驗。
  // npm-registry.json:產品自有、可省略的下載來源設定(BL-217),形狀由 scripts/lib/npm-registry-mirror.mjs 驗(上方 GOV-NPM-REGISTRY-001)。
  // shared-workspaces.json:產品自有、可省略的共用層登記(BL-153;可省略的組合殼 hosts,BL-422),形狀由 scripts/lib/product-workspaces.mjs 驗(上方 GOV-WORKSPACE-001)。
  // package-skills.json:產品自有、可省略的名單,哪些套件帶來的 AI 技能要收(BL-1608),形狀由 scripts/lib/package-skills.mjs 驗(上方 GOV-SKILL-005)。
  const fixedGovernanceEntryNames = new Set([
    'a11y-debt-baseline.json', 'consumer-governance.md', 'content-debt-baseline.json', 'ds-dev-warning-claims.txt', 'lock.json', 'lock.schema.json',
    'npm-registry.json', 'overlay.md', 'package-skills.json', 'shared-workspaces.json',
  ])
  const directGovernanceDataName = /^[a-z0-9][a-z0-9._-]*\.json$/
  const authenticatedManagedGovernanceEntries = []
  const authenticatedNestedGovernanceFiles = new Set()
  const authenticatedNestedGovernanceDirectories = new Set()
  const governanceDirectoryName = /^[a-z0-9][a-z0-9._-]*$/
  for (const path of expectedManagedNames) {
    const segments = path.split('/')
    if (segments.length < 2 || segments[0] !== 'governance') continue
    const name = segments.at(-1)
    if (segments.length === 2 && name === 'consumer-governance.md') continue
    if (fixedGovernanceEntryNames.has(name) || !directGovernanceDataName.test(name)) {
      add(
        'GOV-EXTENSION-001',
        'BLOCKER',
        `BOM-managed governance data must use a non-reserved canonical lowercase .json name:${path}`,
      )
      continue
    }
    if (segments.length === 2) {
      authenticatedManagedGovernanceEntries.push(name)
      continue
    }
    const directorySegments = segments.slice(1, -1)
    if (directorySegments.some((segment) => !governanceDirectoryName.test(segment))) {
      add('GOV-EXTENSION-001', 'BLOCKER', `BOM-managed governance data has an unsafe directory path:${path}`)
      continue
    }
    authenticatedNestedGovernanceFiles.add(segments.slice(1).join('/'))
    for (let index = 1; index <= directorySegments.length; index += 1) {
      authenticatedNestedGovernanceDirectories.add(directorySegments.slice(0, index).join('/'))
    }
  }
  const allowedGovernanceEntries = new Set([
    ...fixedGovernanceEntryNames,
    ...authenticatedManagedGovernanceEntries,
    ...[...authenticatedNestedGovernanceDirectories].filter((path) => !path.includes('/')),
  ])
  const launcherSegments = typeof launcherDestination === 'string' ? launcherDestination.replaceAll('\\', '/').split('/') : []
  if (launcherSegments[0] === 'governance' && launcherSegments.length > 1) allowedGovernanceEntries.add(launcherSegments[1])
  // governance/backlog/:產品自有的待辦正本(2026-12-01,BL-066)。固定住處、只准一個非執行的 items.json,不是第二個政策 / 執行住處。
  const productBacklogDirectory = join(governanceRoot, PRODUCT_BACKLOG_DIRECTORY)
  if (!allowedGovernanceEntries.has(PRODUCT_BACKLOG_DIRECTORY) && pathEntryExists(productBacklogDirectory)) {
    allowedGovernanceEntries.add(PRODUCT_BACKLOG_DIRECTORY)
    const info = lstatSync(productBacklogDirectory)
    const children = !info.isSymbolicLink() && info.isDirectory() ? readdirSync(productBacklogDirectory).sort() : null
    const backlogFile = join(productBacklogDirectory, 'items.json')
    if (
      !children
      || JSON.stringify(children) !== JSON.stringify(['items.json'])
      || !isRegularFile(backlogFile)
      || (lstatSync(backlogFile).mode & 0o111) !== 0
    ) {
      add('GOV-EXTENSION-001', 'BLOCKER', `governance/${PRODUCT_BACKLOG_DIRECTORY} must be one real directory holding only the regular non-executable ${PRODUCT_BACKLOG_PATH}`)
    }
  }
  // governance/product-ui-audit/:結束前畫面稽核的收據與報告(BL-714 (a);收據位置由 check_fork_product_quality.sh 指定,寫法見
  // product-ui-audit 技能「判斷類逐類判」)。只准 receipt.json 與小寫檔名的 .md 報告,都是不可執行的一般檔;其他檔照擋。
  const productAuditDirectory = join(governanceRoot, PRODUCT_AUDIT_DIRECTORY)
  if (!allowedGovernanceEntries.has(PRODUCT_AUDIT_DIRECTORY) && pathEntryExists(productAuditDirectory)) {
    allowedGovernanceEntries.add(PRODUCT_AUDIT_DIRECTORY)
    const info = lstatSync(productAuditDirectory)
    const children = !info.isSymbolicLink() && info.isDirectory() ? readdirSync(productAuditDirectory).sort() : null
    const stray = children?.filter((name) => {
      const file = join(productAuditDirectory, name)
      return (name !== 'receipt.json' && !PRODUCT_AUDIT_REPORT_NAME.test(name)) || !isRegularFile(file) || (lstatSync(file).mode & 0o111) !== 0
    })
    if (!children || stray.length) {
      add('GOV-EXTENSION-001', 'BLOCKER', `governance/${PRODUCT_AUDIT_DIRECTORY} must be one real directory holding only non-executable receipt.json and lowercase .md reports${stray?.length ? `:${stray.join(',')}` : ''}`)
    }
  }
  const unexpected = readdirSync(governanceRoot).filter((name) => !allowedGovernanceEntries.has(name)).sort()
  if (unexpected.length) add('GOV-EXTENSION-001', 'BLOCKER', `governance contains undeclared executable/policy homes:${unexpected.join(',')}`)
  for (const name of authenticatedManagedGovernanceEntries) {
    const managedData = join(governanceRoot, name)
    if (!isRegularFile(managedData) || (lstatSync(managedData).mode & 0o111) !== 0) {
      add('GOV-EXTENSION-001', 'BLOCKER', `managed governance data must be one regular non-executable file:governance/${name}`)
    }
  }
  const nestedGovernanceFiles = [...authenticatedNestedGovernanceFiles].sort()
  const nestedGovernanceDirectories = [...authenticatedNestedGovernanceDirectories].sort()
  if (launcherSegments[0] === 'governance' && nestedGovernanceDirectories.some((path) => (
    path === launcherSegments[1] || path.startsWith(`${launcherSegments[1]}/`)
  ))) {
    add('GOV-EXTENSION-001', 'BLOCKER', 'BOM-managed governance data overlaps the declared executable launcher substrate')
  }
  for (const directory of nestedGovernanceDirectories) {
    const absolute = join(governanceRoot, directory)
    if (!repositoryPathIsSafe(absolute) || !pathEntryExists(absolute) || lstatSync(absolute).isSymbolicLink() || !lstatSync(absolute).isDirectory()) {
      add('GOV-EXTENSION-001', 'BLOCKER', `managed governance data directory must be one real directory:governance/${directory}`)
      continue
    }
    const expectedChildren = new Set()
    for (const childDirectory of nestedGovernanceDirectories) {
      const parts = childDirectory.split('/')
      if (parts.slice(0, -1).join('/') === directory) expectedChildren.add(parts.at(-1))
    }
    for (const childFile of nestedGovernanceFiles) {
      const parts = childFile.split('/')
      if (parts.slice(0, -1).join('/') === directory) expectedChildren.add(parts.at(-1))
    }
    const actualChildren = readdirSync(absolute).sort()
    const expected = [...expectedChildren].sort()
    if (JSON.stringify(actualChildren) !== JSON.stringify(expected)) {
      add('GOV-EXTENSION-001', 'BLOCKER', `managed governance data directory differs from its exact BOM-derived inventory:governance/${directory}`)
    }
  }
  for (const file of nestedGovernanceFiles) {
    const managedData = join(governanceRoot, file)
    if (!isRegularFile(managedData) || (lstatSync(managedData).mode & 0o111) !== 0) {
      add('GOV-EXTENSION-001', 'BLOCKER', `managed governance data must be one regular non-executable file:governance/${file}`)
    }
  }
  const overlay = join(governanceRoot, 'overlay.md')
  if (pathEntryExists(overlay) && (!isRegularFile(overlay) || (lstatSync(overlay).mode & 0o111) !== 0)) {
    add('GOV-EXTENSION-001', 'BLOCKER', 'governance/overlay.md must be one regular non-executable Markdown file')
  }
  const consumerGuide = join(governanceRoot, 'consumer-governance.md')
  if (!isRegularFile(consumerGuide) || (lstatSync(consumerGuide).mode & 0o111) !== 0) {
    add('GOV-EXTENSION-001', 'BLOCKER', 'governance/consumer-governance.md must be the managed regular non-executable Markdown guide')
  }
}

// Replay every enforceable shared hook directly over every consumer-controlled source/config/doc.
// Direct invocation avoids dispatcher event fan-out/timeouts and means hook crashes are blockers,
// while preserving one predicate implementation (the exact immutable npm corpus) as the SSOT.
const sourceFiles = collectSourceFiles(repo)
const replayHooks = Array.isArray(manifest?.ciReplay) ? manifest.ciReplay : []
let replayExecutionCount = 0
let replayPrefilteredPairs = 0
// 每支重播 hook 花多久(子行程啟動到結束)與整段重播的牆鐘(BL-626「先量每支重播 hook 的單次成本」)。只進 report.timing,
// 不進 evidence / attestationDigest:每次執行都不同,診斷與 digest 照舊跟並行度、機器快慢無關。
const replayHookTiming = new Map()
let replayWallMs = null
const replayHookKeys = [
  'event',
  'file',
  'sourceHook',
  'interpreter',
  'matcher',
  'outputMode',
  'inputContract',
  'transcriptRequirement',
  'pathSuffixes',
  'contentAny',
]
// 路徑結尾宣告的形狀(副檔名,或檔名結尾 + 副檔名如 token-registry.json)。本檔是獨立出貨的 corpus 入口,不 import repo 腳本。
// DS repo 專用:同一條規則的另一份在 scripts/lib/replay-path-scope.mjs,兩份相等由 scripts/tests/lib/test-replay-path-scope.mjs 對;
// 使用端沒有那兩支,以本行為準(npm run governance:check 用它驗 manifest 的 pathSuffixes)。
const replayPathSuffixPattern = /^[A-Za-z0-9_-]*\.[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*$/
const validReplayPathSuffixes = (value) => Array.isArray(value)
  && value.length > 0
  && value.every((suffix) => typeof suffix === 'string' && replayPathSuffixPattern.test(suffix))
  && new Set(value).size === value.length
// 內容預篩宣告(BL-626):null = 沒宣告;否則整份檔要含其中一個字才啟動那支 hook。字面規則與 lib 的 CONTENT_WORD_PATTERN 是同一條手抄(同上測試對)。
const replayContentWordPattern = /^(?:[!-[\]-~]|—)+$/
const validReplayContentAny = (value) => value === null || (Array.isArray(value)
  && value.length > 0
  && value.every((word) => typeof word === 'string' && replayContentWordPattern.test(word))
  && new Set(value).size === value.length)
const replayContentInScope = (body, contentAny) => contentAny === null || contentAny.some((word) => body.includes(word))
const replayPathInScope = (repositoryFile, suffixes) => suffixes.some((suffix) => repositoryFile.endsWith(suffix))
const nativeHookKeys = [
  'file',
  'sourceHook',
  'bucket',
  'matcher',
  'runtime',
  'outputMode',
  'inputContract',
  'transcriptRequirement',
]
const nativeHookEvents = new Set(['PreToolUse', 'PostToolUse', 'SessionStart', 'Stop', 'UserPromptSubmit'])
const replayEvents = new Set(['PreToolUse', 'PostToolUse'])
const replayInterpreters = new Set(['bash', 'node', 'python3'])
const replayOutputModes = new Set([
  'diagnostic',
  'blocking',
  'governance-context',
  'governance-decision',
  'governance-context-or-block',
])
const replayInputContracts = new Set(['event-v1', 'proposed-text-v1'])
const replayTranscriptRequirements = new Set(['none', 'optional', 'stable-required'])
const replayWriteTools = ['Write', 'Edit', 'MultiEdit']
const replayToolByHook = new Map()
const replayHookIdentities = new Set()
const nativeHookByIdentity = new Map()
const expectedReplayIdentities = new Set()
if (!manifest?.hooks || typeof manifest.hooks !== 'object' || Array.isArray(manifest.hooks)) {
  add('GOV-CONTENT-002', 'BLOCKER', 'installed native hook manifest is missing or invalid')
} else {
  for (const [event, hooks] of Object.entries(manifest.hooks)) {
    if (!nativeHookEvents.has(event) || !Array.isArray(hooks)) {
      add('GOV-CONTENT-002', 'BLOCKER', `installed native hook event contract is invalid:${event}`)
      continue
    }
    for (const [index, hook] of hooks.entries()) {
      const matcherTools = typeof hook?.matcher === 'string'
        ? hook.matcher.split('|').filter(Boolean)
        : []
      const identity = `${event}\0${hook?.file || ''}\0${hook?.sourceHook || ''}\0${hook?.matcher || ''}`
      const valid = (
        closedKeys(hook, nativeHookKeys)
        && canonicalManagedRepositoryPath(hook.file)
        && hook.file.startsWith('hooks/')
        && typeof hook.sourceHook === 'string'
        && hook.sourceHook.length > 0
        && ['SHIP_AS_IS', 'SHIP_REWRITTEN', 'REPLACE'].includes(hook.bucket)
        && typeof hook.matcher === 'string'
        // 工具名的字元跟 hooks/registrations.schema.json、product-provider-wiring.schema.json 的 matcher 同一條(Codex 的提問工具叫 functions.request_user_input)
        && matcherTools.every((tool) => /^[A-Za-z0-9_.:-]+$/.test(tool))
        && replayInterpreters.has(hook.runtime)
        && replayOutputModes.has(hook.outputMode)
        && replayInputContracts.has(hook.inputContract)
        && replayTranscriptRequirements.has(hook.transcriptRequirement)
        && (
          hook.inputContract !== 'proposed-text-v1'
          || (event === 'PreToolUse' && replayWriteTools.some((tool) => matcherTools.includes(tool)))
        )
        && !nativeHookByIdentity.has(identity)
      )
      if (!valid) {
        add('GOV-CONTENT-002', 'BLOCKER', `installed native hook contract is invalid or duplicated:${event}:${index}`)
        continue
      }
      nativeHookByIdentity.set(identity, hook)
      if (hook.bucket !== 'REPLACE' && hook.sourceHook !== 'inject_deploy_url_after_push.sh') {
        expectedReplayIdentities.add(identity)
      }
    }
  }
}
for (const [index, hook] of replayHooks.entries()) {
  const matcherTools = typeof hook?.matcher === 'string'
    ? hook.matcher.split('|').filter(Boolean)
    : []
  const replayTool = replayWriteTools.find((tool) => matcherTools.includes(tool))
  const identity = `${hook?.event || ''}\0${hook?.file || ''}\0${hook?.sourceHook || ''}\0${hook?.matcher || ''}`
  const nativeHook = nativeHookByIdentity.get(identity)
  const valid = (
    closedKeys(hook, replayHookKeys)
    && replayEvents.has(hook.event)
    && canonicalManagedRepositoryPath(hook.file)
    && hook.file.startsWith('hooks/')
    && typeof hook.sourceHook === 'string'
    && hook.sourceHook.length > 0
    && replayInterpreters.has(hook.interpreter)
    && matcherTools.length > 0
    && matcherTools.every((tool) => /^[A-Za-z][A-Za-z0-9]*$/.test(tool))
    && Boolean(replayTool)
    && replayOutputModes.has(hook.outputMode)
    && replayInputContracts.has(hook.inputContract)
    && replayTranscriptRequirements.has(hook.transcriptRequirement)
    && validReplayPathSuffixes(hook.pathSuffixes)
    && validReplayContentAny(hook.contentAny)
    && (hook.inputContract !== 'proposed-text-v1' || hook.event === 'PreToolUse')
    && nativeHook?.runtime === hook.interpreter
    && nativeHook?.outputMode === hook.outputMode
    && nativeHook?.inputContract === hook.inputContract
    && nativeHook?.transcriptRequirement === hook.transcriptRequirement
    && expectedReplayIdentities.has(identity)
    && !replayHookIdentities.has(identity)
  )
  if (!valid) {
    add('GOV-CONTENT-002', 'BLOCKER', `installed CI replay hook contract is invalid or duplicated at index ${index}`)
    continue
  }
  replayHookIdentities.add(identity)
  replayToolByHook.set(hook, replayTool)
}
if (
  JSON.stringify([...replayHookIdentities].sort())
  !== JSON.stringify([...expectedReplayIdentities].sort())
) {
  add('GOV-CONTENT-002', 'BLOCKER', 'installed CI replay inventory is not an exact projection of eligible native hook contracts')
}
const requiredTools = new Set(executionRuntimeValid ? executionRuntime.requiredExecutables : [])
for (const hook of replayHooks) {
  if (replayToolByHook.has(hook)) requiredTools.add(hook.interpreter)
}
const missingTools = [...requiredTools].filter((tool) => !commandAvailable(tool)).sort()
if (!replayHooks.length) add('GOV-CONTENT-001', 'BLOCKER', 'installed manifest has no fail-closed CI replay hooks')
if (missingTools.length) add('GOV-CONTENT-002', 'BLOCKER', `required governance replay tools missing: ${missingTools.join(', ')}`)
const replayBaseEnvironment = closedToolProfile
  ? Object.freeze({
      HOME: closedToolProfile.homeDirectory,
      LANG: 'C',
      LC_ALL: 'C',
      NO_COLOR: '1',
      PATH: closedToolProfile.executablePath,
      PYTHONDONTWRITEBYTECODE: '1',
      PYTHONNOUSERSITE: '1',
      TMPDIR: closedToolProfile.tempDirectory,
      XDG_CONFIG_HOME: closedToolProfile.homeDirectory,
    })
  : Object.freeze({})

const materializeVerifiedReplayCorpus = () => {
  if (!closedToolProfile) throw new Error('closed replay tool profile is unavailable')
  const snapshotRoot = realpathSync(mkdtempSync(join(closedToolProfile.tempDirectory, 'verified-replay-corpus-')))
  const snapshotForkRoot = join(snapshotRoot, 'fork')
  chmodSync(snapshotRoot, 0o700)
  mkdirSync(snapshotForkRoot, { mode: 0o700 })
  const captured = new Map()
  let totalBytes = 0
  const captureAndWrite = (path, expectedDigest = null) => {
    const source = join(forkRoot, ...path.split('/'))
    const record = captureStableRegularFile(source, maxReplaySourceBytes, `replay corpus ${path}`)
    if (expectedDigest !== null && record.sha256 !== expectedDigest) {
      throw new Error(`replay corpus digest differs from its authenticated lock:${path}`)
    }
    totalBytes += record.bytes.length
    if (totalBytes > 256 * 1024 * 1024) throw new Error('replay corpus exceeds the closed 256 MiB snapshot budget')
    const destination = join(snapshotForkRoot, ...path.split('/'))
    mkdirSync(dirname(destination), { recursive: true, mode: 0o700 })
    let descriptor
    try {
      descriptor = openSync(destination, 'wx', 0o400)
      writeFileSync(descriptor, record.bytes)
      fsyncSync(descriptor)
    } finally {
      if (descriptor !== undefined) closeSync(descriptor)
    }
    const written = captureStableRegularFile(destination, maxReplaySourceBytes, `private replay corpus ${path}`)
    if (written.sha256 !== record.sha256) throw new Error(`private replay corpus write changed authenticated bytes:${path}`)
    captured.set(path, record)
  }
  const thawAndRemove = () => {
    if (!existsSync(snapshotRoot)) return
    const thaw = directory => {
      chmodSync(directory, 0o700)
      for (const name of readdirSync(directory)) {
        const path = join(directory, name)
        const info = lstatSync(path)
        if (info.isDirectory() && !info.isSymbolicLink()) thaw(path)
      }
    }
    thaw(snapshotRoot)
    rmSync(snapshotRoot, { recursive: true, force: true })
  }
  try {
    for (const entry of corpusLock.entries) captureAndWrite(entry.file, entry.sha256)
    for (const special of ['governance.lock', 'consumer/lock.json', 'consumer/lock.schema.json']) {
      if (!captured.has(special)) captureAndWrite(special)
    }
    const directories = []
    const freeze = directory => {
      directories.push(directory)
      for (const name of readdirSync(directory)) {
        const path = join(directory, name)
        if (lstatSync(path).isDirectory()) freeze(path)
      }
    }
    freeze(snapshotRoot)
    for (const directory of directories.reverse()) chmodSync(directory, 0o500)
    return {
      forkRoot: snapshotForkRoot,
      outputTransport: join(snapshotForkRoot, 'launchers/provider-hook-output-transport.mjs'),
      has(path) {
        return captured.has(path)
      },
      verify() {
        for (const [path, expected] of captured) {
          const current = captureStableRegularFile(
            join(forkRoot, ...path.split('/')),
            maxReplaySourceBytes,
            `live replay corpus CAS ${path}`,
          )
          if (
            current.sha256 !== expected.sha256
            || !sameStableFileIdentity(current.info, expected.info)
          ) throw new Error(`live replay corpus changed after authenticated snapshot:${path}`)
        }
        return true
      },
      cleanup: thawAndRemove,
      corpusLockSha256: captured.get('governance.lock')?.sha256 || null,
    }
  } catch (error) {
    thawAndRemove()
    throw error
  }
}

let interpretProviderHookChildResult = null
const replayIntegrity = (detail) => ({ kind: 'integrity', detail })
const interpretReplayResult = ({ hook, status, stdout, stderr }) => {
  if (status === 70) {
    return replayIntegrity(
      stderr.trim() || stdout.trim() || 'child reported the reserved integrity exit code:70',
    )
  }
  if (!Number.isInteger(status) || ![0, 2].includes(status)) {
    return replayIntegrity(`unsupported child exit code:${status ?? '<missing>'}`)
  }
  if (stderr.includes('GOVERNANCE_INTEGRITY:')) {
    return replayIntegrity('child output contains the reserved governance integrity marker')
  }
  const hasStdout = stdout.length > 0
  const hasStderr = stderr.length > 0
  if (hasStdout && hasStderr) return replayIntegrity('child mixed stdout and stderr channels')

  if (hook.outputMode === 'diagnostic') {
    if (status !== 0) return replayIntegrity('diagnostic hook returned a blocking exit')
    if (hasStdout) return replayIntegrity('diagnostic hook wrote forbidden success stdout')
    return hasStderr
      ? { kind: 'content-violation', detail: stderr.trim() }
      : { kind: 'clean' }
  }
  try {
    const interpreted = interpretProviderHookChildResult({
      status,
      outputMode: hook.outputMode,
      event: hook.event,
      stdout,
      stderr,
    })
    if (interpreted.kind === 'clean') return interpreted
    if (interpreted.kind === 'policy-block') {
      return { kind: 'content-violation', detail: interpreted.reason }
    }
    if (interpreted.kind === 'governance-context') {
      return { kind: 'content-violation', detail: interpreted.message }
    }
    if (interpreted.kind === 'governance-decision') {
      return { kind: 'content-violation', detail: interpreted.reason }
    }
    return replayIntegrity(`strict child-result interpreter returned an unknown result:${interpreted.kind || '<missing>'}`)
  } catch (error) {
    return replayIntegrity(error?.message || 'strict child-result interpretation failed')
  }
}
// A repository that already failed a closed structural/authenticity rule cannot become compliant
// through content replay. Avoid executing the expensive hook matrix in that terminal state while
// preserving the complete replay for every otherwise-eligible repository and every content-only
// violation. The report remains a hard failure and records zero hook executions, so this is an
// explicit fail-closed short circuit rather than a hidden PASS-path optimization.
// ── 內容欠債基準(content-debt baseline)────────────────────────────────────────────────
// 同一套棘輪語言(DS 端 story-layer-drift / gate-reachability 基準):每格(規則 + 檔案 + hook + event)
// 記下違規的「定位指紋」—— hook 輸出逐行正規化(路徑去掉 repo / 暫存根、數字一律換成 #,不靠行號),
// 以多重集合比對。基準內的不擋;多出來的照擋;基準裡已經不存在的要求移除(只准縮小)。
// 基準檔只能經 `npm run governance:debt` 改:entriesSha256 對不上 = 手改 → 擋。沒有基準檔 = 行為同以前(全擋)。
const contentDebtFingerprint = (text) => sha256(text).slice(0, 16)
const contentDebtByFingerprint = (left, right) => compareUtf8Bytes(left.fingerprint, right.fingerprint)
  || compareUtf8Bytes(left.text, right.text)
  || (left.registration ?? 0) - (right.registration ?? 0)
// 內容欠債基準收的規則:hook 重播的兩條。未定義 utility 檢查(BL-431)的發現不可登記(BL-438);0.1.0-beta.162–167 登記過的
// 舊條目(hook / event = 下兩個名字)仍讀得進來,一律算待移除(--prune),不讓舊基準變成無法修的 GOV-CONTENT-DEBT-001。
const UNDEFINED_UTILITY_RULE = 'GOV-UNDEFINED-UTILITY-001'
const UNDEFINED_UTILITY_DEBT_HOOK = 'undefined-tailwind-utility'
const UNDEFINED_UTILITY_DEBT_EVENT = 'governance:check'
const CONTENT_DEBT_RULES = ['GOV-CONTENT-001', 'GOV-CONTENT-003', UNDEFINED_UTILITY_RULE]
const contentDebtEntryKey = (entry) => [entry.file, entry.hook, entry.event, entry.ruleId].join('\u0000')
const contentDebtPairKey = (file, hook, event) => [file, hook, event].join('\u0000')
const contentDebtDigest = ({ registrations, entries }) => sha256(JSON.stringify({
  schemaVersion: 1,
  kind: CONTENT_DEBT_KIND,
  registrations,
  entries,
}))
const contentDebtVolatileRoots = () => {
  const roots = new Set()
  const addRoot = (value) => {
    if (typeof value !== 'string' || !value) return
    roots.add(value)
    try { roots.add(realpathSync(value)) } catch { /* absent roots only normalize lexically */ }
  }
  addRoot(repo)
  addRoot(verifiedReplayCorpus?.forkRoot)
  addRoot(closedToolProfile?.tempDirectory)
  addRoot(closedToolProfile?.homeDirectory)
  return [...roots].sort((left, right) => right.length - left.length)
}
const normalizeContentDebtText = (line, roots) => {
  let text = String(line)
  for (const root of roots) text = text.split(`${root}/`).join('').split(root).join('<root>')
  return text.replace(/[0-9]+/g, '#').replace(/\s+/g, ' ').trim()
}
/** 一行報告寫進基準的樣子:指紋是整行的,字只存前面這麼多 */
// @value-source: infra/governance/schemas/content-debt-baseline.schema.json 「"text": {"type": "string", "maxLength": 240}」
const CONTENT_DEBT_TEXT_LIMIT = 240
const contentDebtItem = ({ fingerprint, text }) => ({ fingerprint, text: text.slice(0, CONTENT_DEBT_TEXT_LIMIT) })
// 一份報告逐行:指紋與 text 是正規化後的(比對、登記用),line 是原文(只進訊息:只去掉 repo / 暫存根、空白收成一格,行號與數字照留)。
const contentDebtReportLines = (detail) => {
  const roots = contentDebtVolatileRoots()
  const rows = String(detail || '').split(/\r?\n/).flatMap((raw) => {
    const text = normalizeContentDebtText(raw, roots)
    if (!text) return []
    let line = String(raw)
    for (const root of roots) line = line.split(`${root}/`).join('').split(root).join('<root>')
    return [{ fingerprint: contentDebtFingerprint(text), text, line: line.replace(/\s+/g, ' ').trim() }]
  })
  return rows.length ? rows : [{ fingerprint: contentDebtFingerprint('<no detail>'), text: '<no detail>', line: '<no detail>' }]
}
// 同一個檔已被其他內容規則登記的 class(BL-438):只讀 token registry 檢查那支 hook 的報告行 `[標籤] class class …`
//(utility-registry.json 的 hits,逐個就是被判的 class),而且那一行要在基準裡。引用原始碼的報告行不算 ——
// 那一行登記的是別的問題,剛好夾著的錯 class 不能跟著被放行。
const TOKEN_REGISTRY_HOOK = 'check_opacity_token_usage.sh'
const registeredClassesByFile = new Map()
const recordedRegistryClasses = (observed) => {
  if (observed.hook !== TOKEN_REGISTRY_HOOK || !contentDebtBaselineByKey.has(contentDebtEntryKey(observed))) return []
  const fresh = new Set(compareWithBaseline(observed).fresh)
  return observed.rows.filter((row) => !fresh.has(row)).flatMap((row) => /^\[[^\]]+\] (\S.*)$/.exec(row.line)?.[1].split(' ') || [])
}
const isRegisteredClass = (file, cls) => {
  const bare = cls.replace(/^!|!$/g, '')
  return [...(registeredClassesByFile.get(file) || [])].some((hit) => bare === hit || bare.endsWith(`:${hit}`))
}
const validateContentDebtBaseline = (document) => {
  const fail = (message) => { throw new Error(message) }
  const closed = (value, keys, label) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} must be an object`)
    const actual = Object.keys(value).sort(compareUtf8Bytes)
    const expected = [...keys].sort(compareUtf8Bytes)
    if (JSON.stringify(actual) !== JSON.stringify(expected)) fail(`${label} has an open or incomplete shape`)
  }
  closed(document, ['$schema', 'schemaVersion', 'kind', 'note', 'registrations', 'entries', 'entriesSha256'], 'baseline')
  if (document.$schema !== CONTENT_DEBT_SCHEMA_REFERENCE) fail(`baseline $schema must be ${CONTENT_DEBT_SCHEMA_REFERENCE}`)
  if (document.schemaVersion !== 1 || document.kind !== CONTENT_DEBT_KIND) fail('baseline schemaVersion/kind is not canonical')
  if (typeof document.note !== 'string') fail('baseline note must be a string')
  if (!Array.isArray(document.registrations) || !Array.isArray(document.entries)) fail('baseline registrations/entries must be arrays')
  const registrationIds = new Set()
  let previousId = 0
  for (const [index, registration] of document.registrations.entries()) {
    closed(registration, ['id', 'by', 'reason', 'recordedAt', 'release'], `registration[${index}]`)
    if (!Number.isSafeInteger(registration.id) || registration.id <= previousId) fail(`registration[${index}].id must be an ascending positive integer`)
    if (!contentDebtText(registration.by, 200) || !contentDebtText(registration.reason, 2000)) fail(`registration[${index}] must name who recorded it and why`)
    if (typeof registration.recordedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(registration.recordedAt)) fail(`registration[${index}].recordedAt must be an ISO-8601 UTC timestamp`)
    if (registration.release !== null && !exactSemver.test(registration.release)) fail(`registration[${index}].release must be an exact version or null`)
    previousId = registration.id
    registrationIds.add(registration.id)
  }
  const referenced = new Set()
  let previousKey = null
  for (const [index, entry] of document.entries.entries()) {
    closed(entry, ['ruleId', 'file', 'hook', 'event', 'items'], `entry[${index}]`)
    if (!CONTENT_DEBT_RULES.includes(entry.ruleId)) fail(`entry[${index}].ruleId is not a content rule`)
    if (!canonicalManagedRepositoryPath(entry.file)) fail(`entry[${index}].file is not a canonical repository path`)
    if (!contentDebtText(entry.hook, 512) || !contentDebtText(entry.event, 128)) fail(`entry[${index}] hook/event is invalid`)
    const key = contentDebtEntryKey(entry)
    if (previousKey !== null && compareUtf8Bytes(previousKey, key) >= 0) fail(`entry[${index}] is not sorted and unique`)
    previousKey = key
    if (!Array.isArray(entry.items) || entry.items.length === 0) fail(`entry[${index}].items must be a nonempty array`)
    for (const [itemIndex, item] of entry.items.entries()) {
      closed(item, ['fingerprint', 'text', 'registration'], `entry[${index}].items[${itemIndex}]`)
      if (!/^[a-f0-9]{16}$/.test(item.fingerprint) || typeof item.text !== 'string' || item.text.length > CONTENT_DEBT_TEXT_LIMIT) fail(`entry[${index}].items[${itemIndex}] fingerprint/text is invalid`)
      if (!registrationIds.has(item.registration)) fail(`entry[${index}].items[${itemIndex}] names an unknown registration`)
      referenced.add(item.registration)
    }
    if (JSON.stringify(entry.items) !== JSON.stringify([...entry.items].sort(contentDebtByFingerprint))) fail(`entry[${index}].items are not sorted`)
  }
  for (const id of registrationIds) if (!referenced.has(id)) fail(`registration ${id} no longer covers any entry; prune it with ${CONTENT_DEBT_COMMAND} -- --prune`)
  if (document.entriesSha256 !== contentDebtDigest(document)) {
    fail(`entriesSha256 does not match the entries: the baseline was edited outside ${CONTENT_DEBT_COMMAND}`)
  }
  return document
}
let contentDebtBaseline = null
let contentDebtBaselineError = null
const contentDebtBaselineFile = join(repo, CONTENT_DEBT_BASELINE_PATH)
if (pathEntryExists(contentDebtBaselineFile)) {
  try {
    if (
      !repositoryPathIsSafe(contentDebtBaselineFile)
      || !isRegularFile(contentDebtBaselineFile)
      || (lstatSync(contentDebtBaselineFile).mode & 0o111) !== 0
    ) throw new Error('baseline must be one regular non-executable repository file')
    contentDebtBaseline = validateContentDebtBaseline(JSON.parse(readFileSync(contentDebtBaselineFile, 'utf8')))
  } catch (error) {
    contentDebtBaselineError = error?.message || String(error)
  }
}
// ── 登記對的是「哪條規則 + 哪一行內容」,不是檢查印的字 ──────────────────────────────────
// 逐字相同的先配掉;剩下的行分兩種:
//   發現 = 引到原始碼的行(`12: <程式>`、`> <程式>`、`[標籤] class`)、規則那一句(`- …`、`• …`)、每一段的標題(`🚨` / `┄┄┄` / `╔═══` / `❌ R9`)、任何檢查自己沒寫死的字;
//   說明 = 檢查原始碼裡固定的一整行(怎麼改、規格在哪),只差這一檔的路徑也算;只有一個英文字串的行不算(那是抓到的 class、變數名)。
// 所以檢查印的每一筆發現都要帶上面那些記號之一;沒有記號的固定句子會被當成說明。
// 發現那一行裡檢查沒寫死的字(抓到的原始碼、class、名字)不管印在哪裡 —— 「→」後面、括號裡 —— 登記裡都要有,沒有就是新的。
// 沒有記號的發現還會漏另一邊:修好了也認不出是哪一筆消失,登記清不掉、之後寫回來就放行。
// 說明改字、增減都不算新發現,也不算登記過的消失;發現才會擋。沒有任何發現可以對的報告照舊逐字比。
// 以前每改一次說明就要手寫一列「舊字 → 新字」,漏寫就讓產品登記過的檔在升版時重新被擋(0.1.0-beta.168 候選版:16 個檔 18 筆)。
// 放寬只准放到這裡:同一支檢查的兩份不同報告,後一份有登記裡沒有的發現就要擋(拿 15 支檢查自己測試的輸出兩兩交叉比過)。
const contentDebtHookText = new Map()
const plainHookText = (text) => text.replace(/\\n/g, '\n').replace(/\\/g, '').replace(/[0-9]+/g, '#').replace(/[^\S\n]+/g, ' ')
/** 這支檢查的原始碼 + 共用程式庫,正規化成跟報告行同一種寫法(換行留著,才分得出一整行) */
const hookTextOf = (hookName) => {
  if (!contentDebtHookText.has(hookName)) {
    const hook = (manifest?.ciReplay || []).find((item) => (item.sourceHook || item.file) === hookName)
    const library = join(forkRoot, 'hooks/lib')
    const files = [hook && join(forkRoot, hook.file), ...(pathEntryExists(library) ? readdirSync(library).sort().map((name) => join(library, name)) : [])]
    contentDebtHookText.set(hookName, files.filter((file) => file && isRegularFile(file)).map((file) => plainHookText(readFileSync(file, 'utf8'))).join('\n'))
  }
  return contentDebtHookText.get(hookName)
}
/** 檢查裡有沒有寫死這一整句:前後要到行首尾、引號或變數為止。只是某一行裡的一小段(例如註解裡的例子)不算 —— 那可能是抓到的內容剛好同字 */
const isFixedHookText = (text, hookText) => {
  const wanted = plainHookText(text).trim()
  if (!wanted) return true
  for (let at = hookText.indexOf(wanted); at >= 0; at = hookText.indexOf(wanted, at + 1)) {
    if (/(?:^|[\n"'`}]|\$\w+) *$/.test(hookText.slice(Math.max(0, at - 48), at)) && /^ *(?:$|[\n"'`$%])/.test(hookText.slice(at + wanted.length, at + wanted.length + 48))) return true
  }
  return false
}
/** 檢查裡寫死的一段從哪裡開始(行首、引號、變數後面),按前四個字查得到;中間夾的變數就是印報告時才填進去的內容 */
const contentDebtHookStarts = new Map()
const hookStartsOf = (hookText) => {
  if (!contentDebtHookStarts.has(hookText)) {
    const starts = new Map()
    for (const match of hookText.matchAll(/(?:^|[\n"'`}]|\$\w+|\$\([^()\n]*\)|%[sd]) ?/g)) {
      const start = match.index + match[0].length
      const seed = hookText.slice(start, start + 4)
      starts.set(seed, [...(starts.get(seed) || []), start])
    }
    contentDebtHookStarts.set(hookText, starts)
  }
  return contentDebtHookStarts.get(hookText)
}
/**
 * 一行發現裡檢查自己沒寫死的那幾段 = 抓到的內容(原始碼、class、名字),不管印在句子的哪裡(「→」後面、括號裡都算)。
 * 只有一個英文字串的段不當成寫死的:`tertiary` 這種字檢查裡一定找得到,但它也可能就是抓到的值。只剩行號的段不算內容。
 * after = 只要結尾超過這個位置的段(跨過去的整段都算)。
 */
const contentDebtCaptured = (text, hookText, after = 0) => {
  const line = plainHookText(text)
  const starts = hookStartsOf(hookText)
  const pieces = ['']
  const ends = [0]
  for (let at = 0; at < line.length;) {
    let size = 0
    for (const start of starts.get(line.slice(at, at + 4)) || []) {
      let end = 4
      while (at + end < line.length && line[at + end] === hookText[start + end]) end += 1
      while (end > size && !/^ *(?:$|[\n"'`$%])/.test(hookText.slice(start + end, start + end + 8))) end -= 1
      if (end > size && !/^[!-~]*$/.test(line.slice(at, at + end).trim())) size = end
    }
    if (size) { at += size; pieces.push(''); ends.push(0) } else { pieces[pieces.length - 1] += line[at]; at += 1; ends[ends.length - 1] = at }
  }
  return pieces.filter((_, index) => ends[index] > after).map((piece) => piece.trim()).filter((piece) => /[^\s#第行L:：、,，;；~\-–()（）]/u.test(piece))
}
/** 這幾段是不是都在登記的那一行裡;同一段出現兩次就要登記過兩次 */
const recordedHolds = (recordedText, pieces) => {
  let rest = plainHookText(recordedText)
  return pieces.every((piece) => {
    const at = rest.indexOf(piece)
    if (at >= 0) rest = `${rest.slice(0, at)}\n${rest.slice(at + piece.length)}`
    return at >= 0
  })
}
/** 一行報告說的是哪條規則(rule;parts = 括號外的每一段)、哪裡(at);null = 看不出是發現的行 */
const contentDebtFinding = (text) => {
  const quoted = /^(L?#+ ?[:：]|>|\[[^\]]+\]) ?(\S.*)$/u.exec(text)
  if (quoted) return { rule: quoted[1].startsWith('[') ? quoted[1] : '', parts: [quoted[1]], at: quoted[2] }
  if (/^(?:🚨|⚠|┄|╔|❌ [A-Z]+\.?#)/u.test(text)) return { rule: text, parts: [text], at: '<section>' }
  if (text.startsWith('• ')) return { rule: text, parts: null, at: '' } // 缺哪一項寫在句子裡,只認逐字相同
  if (!/^(?:- |🔍|\[)/u.test(text)) return null
  // 規則句 = 括號外、第一個「→」之前(後面是怎麼改);括號裡帶數字的是位置(第 # 行 …),引規格(.md)或教豁免的不是
  const at = []
  const parts = ['']
  let group = ''
  let depth = 0
  for (const char of text.replace(/^- /, '')) {
    if ('(（'.includes(char) && depth++ === 0) group = ''
    if (depth) group += char
    else if (char === '→') break
    else parts[parts.length - 1] += char
    if (')）'.includes(char) && depth && --depth === 0) {
      parts.push('')
      if (!group.includes('.md') && group.includes('#')) at.push(group)
    }
  }
  return { rule: parts.join('').replace(/\s+/g, ' ').trim(), parts: parts.map((part) => part.trim()).filter(Boolean), at: at.join('') }
}
/**
 * 同一條規則換了說法:舊的那句檢查裡已經找不到、新的這句整句寫死在檢查裡,而且兩句有一半以上的字(相鄰兩字)相同。
 * 新的這句夾著抓到的內容(名字、class)就不算換說法 —— 分不出是改字還是抓到別的東西,照擋。
 */
const isRewordedRule = (from, to, hookText) => {
  if (from.rule === to.rule) return true
  if (!from.rule || !to.rule || !from.parts || !to.parts || from.parts.every((part) => hookText.includes(plainHookText(part))) || !to.parts.every((part) => hookText.includes(plainHookText(part)))) return false
  const pairs = (value) => new Set([...value].slice(0, -1).map((char, index) => char + [...value][index + 1]))
  const [left, right] = [pairs(from.rule), pairs(to.rule)]
  return 4 * [...left].filter((pair) => right.has(pair)).length > left.size + right.size
}
/**
 * 一格(同檔、同檢查)的報告行 vs 登記過的行。
 * fresh = 沒登記的發現;stale = 登記過、現在沒有的發現;kept = [登記過的, 現在的那一行](含只換了說法的);notes = 換過字的說明行。
 */
const compareContentDebt = ({ file, hook, rows }, recorded) => {
  const kept = []
  const available = [...recorded]
  const left = rows.filter((row) => {
    // 「• 」是後來才補的記號:登記時沒有它,還是同一筆
    const unmarked = row.text.startsWith('• ') ? contentDebtFingerprint(row.text.slice(2)) : row.fingerprint
    const at = available.findIndex((item) => item.fingerprint === row.fingerprint || item.fingerprint === unmarked)
    if (at >= 0) kept.push([available.splice(at, 1)[0], row])
    return at < 0
  })
  if (!recorded.length || !rows.length || !rows.some((row) => contentDebtFinding(row.text))) return { fresh: left, stale: available, kept, notes: [] }
  const hookText = hookTextOf(hook)
  const fileText = normalizeContentDebtText(file, [])
  const fixedText = (row) => !/^[!-~]+$/.test(row.text) && row.text.split(fileText).every((part) => isFixedHookText(part, hookText))
  const fresh = []
  const notes = []
  for (const row of left) {
    const finding = contentDebtFinding(row.text)
    if (!finding) { (fixedText(row) ? notes : fresh).push(row); continue }
    const captured = contentDebtCaptured(row.text, hookText)
    const at = available.findIndex((item) => {
      // 存滿上限的登記看不到後面的字:存下的那一段要逐字相同,而且這一行後面只剩檢查自己寫死的字(改的是說明)。
      // 後面還有抓到的內容(例:很長的一行程式)就分不出是不是同一筆,照擋
      if (item.text.length >= CONTENT_DEBT_TEXT_LIMIT) {
        return row.text.startsWith(item.text) && contentDebtCaptured(row.text, hookText, plainHookText(item.text).length).length === 0
      }
      const known = contentDebtFinding(item.text)
      // 登記時沒報位置(at 是空的)= 那時就是整檔算一筆;之後開始報位置,還是同一筆
      return known !== null && (known.at === finding.at || (known.rule !== '' && known.at === ''))
        && recordedHolds(item.text, captured) && isRewordedRule(known, finding, hookText)
    })
    if (at >= 0) kept.push([available.splice(at, 1)[0], row])
    else fresh.push(row)
  }
  return { fresh, stale: available.filter((item) => contentDebtFinding(item.text)), kept, notes }
}
const contentDebtBaselineByKey = new Map((contentDebtBaseline?.entries || []).map((entry) => [contentDebtEntryKey(entry), entry]))
const compareWithBaseline = (observed) => compareContentDebt(observed, contentDebtBaselineByKey.get(contentDebtEntryKey(observed))?.items || [])
// 有基準或要算提案 / 列清單(--list 也要完整,才會等於 --record 登記的集合)時,每個檔案的每支 hook 都要
// 重播完(不能停在第一個違規),比對才完整。
const completeContentReplay = Boolean(contentDebtBaseline) || contentDebtProposalMode !== undefined
const contentDebtObserved = new Map()
const contentDebtReplayedPairs = new Set()
const contentViolationDiagnostics = new Set()

const replaySkippedForPreexistingBlocker = diagnostics.some((diagnostic) => diagnostic.severity === 'BLOCKER')
let verifiedReplayCorpus = null
const UNDEFINED_UTILITY_SOURCE = /\.(?:[cm]?[jt]sx?)$/
// Git provides candidates, never the release inventory. Only ordinary edits under
// app source trees can narrow replay. Unknown paths, deletions, renames,
// hidden index entries, missing Git or a clean tree select the normal full run.
const previewScope = () => {
  if (!closedRepositoryGitReady || replaySkippedForPreexistingBlocker) return null
  const git = (...argv) => {
    const result = runClosedGit(argv, { cwd: repo, output: 'buffer' })
    if (result.status !== 0 || result.error) throw new Error('unavailable Git inventory')
    return strictUtf8.decode(result.stdout)
  }
  try {
    const head = git('rev-parse', '--verify', 'HEAD')
    const index = git('ls-files', '-v', '-z')
    const status = git('status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames', '--ignore-submodules=none')
    if (!head.trim() || !index.endsWith('\0') || !status.endsWith('\0')) return null
    const tracked = new Set()
    for (const row of index.slice(0, -1).split('\0')) {
      if (!row.startsWith('H ')) return null
      tracked.add(row.slice(2))
    }
    const changed = new Set()
    for (const row of status.slice(0, -1).split('\0')) {
      const path = row.slice(3)
      if (!/^(?: M|M |MM|A |AM|\?\?) /.test(row) || !canonicalManagedRepositoryPath(path)
        || !/^apps\/[^/]+\/src\//.test(path) || !(UNDEFINED_UTILITY_SOURCE.test(path) || path.endsWith('.css'))) return null
      changed.add(path)
    }
    const files = []
    for (const file of sourceFiles) {
      const path = relative(repo, file).replaceAll('\\', '/')
      if (changed.has(path)) files.push(file)
      else if (!tracked.has(path)) return null
    }
    if (!files.length || files.length !== changed.size || files.length === sourceFiles.length) return null
    return { files, key: sha256(JSON.stringify([head, index, status])) }
  } catch { return null }
}
const preview = tryPreview ? previewScope() : null
if (tryPreview && !preview) console.error('Preview scope unavailable or ambiguous. Running the complete governance check.')
const replayFiles = preview?.files ?? sourceFiles
const replaySourceCaptures = new Map()
const replaySourceChangeDiagnostics = new Set()
const addReplaySourceChange = (file, message, evidence = undefined) => {
  const repositoryFile = relative(repo, file).replaceAll('\\', '/')
  if (replaySourceChangeDiagnostics.has(repositoryFile)) return
  replaySourceChangeDiagnostics.add(repositoryFile)
  add('GOV-CONTENT-002', 'BLOCKER', `${repositoryFile} ${message}`, evidence)
}
const verifyReplaySourceCaptures = () => {
  for (const [file, replayed] of replaySourceCaptures) {
    const repositoryFile = relative(repo, file).replaceAll('\\', '/')
    try {
      const current = captureStableRegularFile(
        file,
        maxReplaySourceBytes,
        `final replay source CAS ${repositoryFile}`,
      )
      if (
        current.sha256 !== replayed.sha256
        || !sameStableFileIdentity(current.info, replayed.info)
      ) addReplaySourceChange(file, 'changed after its authenticated replay')
    } catch (error) {
      addReplaySourceChange(file, 'cannot be stably attested after replay', error.message)
    }
  }
}
if (replayHooks.length && !missingTools.length && !replaySkippedForPreexistingBlocker) {
  try {
    verifiedReplayCorpus = materializeVerifiedReplayCorpus()
    ;({ interpretProviderHookChildResult } = await import(pathToFileURL(verifiedReplayCorpus.outputTransport).href))
    if (typeof interpretProviderHookChildResult !== 'function') {
      throw new Error('strict child-result interpreter export is missing')
    }
  } catch (error) {
    verifiedReplayCorpus?.cleanup()
    verifiedReplayCorpus = null
    add('GOV-CONTENT-002', 'BLOCKER', 'verified immutable CI replay corpus cannot be materialized or loaded', error.message)
  }
}
// 重播子行程共用掃描結果的私有暫存夾(BL-152 第 2 步;每次執行一個、收尾刪掉;--replay-reference 不建)。
let replayMemoDirectory = null
if (verifiedReplayCorpus && !replayReference) {
  try {
    replayMemoDirectory = realpathSync(mkdtempSync(join(closedToolProfile.tempDirectory, 'replay-memo-')))
    chmodSync(replayMemoDirectory, 0o700)
  } catch (error) {
    verifiedReplayCorpus.cleanup()
    verifiedReplayCorpus = null
    add('GOV-CONTENT-002', 'BLOCKER', 'CI replay scan memo directory cannot be created', error.message)
  }
}
// spawnSync 同形的非同步子行程(error / status / signal / stdout / stderr),供有上限的並行重播用(BL-152):
// 逾時 → killSignal + error.code ETIMEDOUT;stdout 或 stderr 任一超過 maxBuffer → killSignal + ENOBUFS(截在 maxBuffer);
// 起不來 → error(例 ENOENT)、status / signal 皆 null。判定與以前串行時的 spawnSync 逐項相同。
// 被殺之後若孫行程還握著輸出管線,1 秒後照 exit 結果結算,不無限等。
const startReplayChild = (command, commandArgs, options) => {
  let child = null
  let error = null
  let settled = false
  let timer = null
  let resolveResult
  const result = new Promise((resolvePromise) => { resolveResult = resolvePromise })
  const output = { stdout: [], stderr: [] }
  const outputBytes = { stdout: 0, stderr: 0 }
  const settle = (status, signal) => {
    if (settled) return
    settled = true
    clearTimeout(timer)
    resolveResult({
      error,
      status,
      signal,
      stdout: Buffer.concat(output.stdout),
      stderr: Buffer.concat(output.stderr),
    })
  }
  const terminate = (code) => {
    if (!error) error = Object.assign(new Error(`${command} ${code}`), { code })
    try { child?.kill(options.killSignal) } catch {}
  }
  try {
    child = spawn(command, commandArgs, { cwd: options.cwd, env: options.env, stdio: ['pipe', 'pipe', 'pipe'] })
  } catch (spawnError) {
    error = spawnError
    settle(null, null)
    return { result, kill: () => {} }
  }
  timer = setTimeout(() => terminate('ETIMEDOUT'), options.timeout)
  for (const stream of ['stdout', 'stderr']) {
    child[stream].on('data', (chunk) => {
      const room = options.maxBuffer - outputBytes[stream]
      // 分兩塊送達也要驗總上限。前一塊剛好填滿時，下一個 byte 就超量。
      if (room === 0) {
        if (chunk.length && !error) terminate('ENOBUFS')
        return
      }
      if (chunk.length > room) {
        output[stream].push(chunk.subarray(0, room))
        outputBytes[stream] = options.maxBuffer
        terminate('ENOBUFS')
        return
      }
      output[stream].push(chunk)
      outputBytes[stream] += chunk.length
    })
  }
  child.on('error', (spawnError) => {
    if (!error) error = spawnError
    if (child.pid === undefined) settle(null, null)
  })
  child.on('exit', (status, signal) => {
    if (error) setTimeout(() => settle(status, signal), 1000)
  })
  child.on('close', (status, signal) => settle(status, signal))
  child.stdin.on('error', () => {})
  child.stdin.end(options.input)
  return {
    result,
    kill: () => {
      if (settled) return
      try { child.kill('SIGKILL') } catch {}
    },
  }
}
if (
  replayHooks.length
  && !missingTools.length
  && !replaySkippedForPreexistingBlocker
  && verifiedReplayCorpus
  && typeof interpretProviderHookChildResult === 'function'
) {
  // 子行程的輸入與環境:與串行時逐字相同(只是搬進函式,讓排程端可以提前啟動)。
  const replayInvocation = (file, body, hook, plan) => {
    // The shared hook corpus has a provider-neutral canonical payload contract. Native adapters
    // translate provider tool names to this contract; CI deliberately replays the canonical form.
    const absoluteFile = resolve(file)
    const repositoryFile = relative(repo, file).replaceAll('\\', '/')
    const proposedState = hook.inputContract === 'proposed-text-v1'
      ? { schemaVersion: 1, path: repositoryFile, kind: 'text', content: body }
      : null
    const materializedFile = {
      file_path: absoluteFile,
      path: absoluteFile,
      content: body,
      new_string: body,
      ...(proposedState ? { governance_write_state: proposedState } : {}),
    }
    const payload = JSON.stringify({
      hook_event_name: hook.event,
      event: hook.event,
      tool_name: plan.replayTool,
      tool: 'write_file',
      operation: 'write',
      tool_input: {
        ...materializedFile,
        edits: [materializedFile],
        changed_paths: [absoluteFile],
      },
      ...(proposedState ? { governance_write_state: proposedState } : {}),
      changed_paths: [absoluteFile],
    })
    return {
      command: plan.replayRuntime,
      args: [plan.hookPath],
      timingLabel: `${hook.event}:${hook.sourceHook || hook.file}`,
      options: {
        cwd: repo,
        input: Buffer.from(payload),
        timeout: replayChildTimeoutMs,
        maxBuffer: maxReplayChildOutputBytes,
        killSignal: 'SIGKILL',
        env: {
          ...replayBaseEnvironment,
          CLAUDE_PROJECT_DIR: repo,
          GOVERNANCE_PROJECT_DIR: repo,
          // Direct hooks-off CI replay must use the same already-verified immutable corpus as the
          // native product runner. Never inherit or rediscover a mutable project/package root.
          GOVERNANCE_CORPUS_ROOT: verifiedReplayCorpus.forkRoot,
          GOVERNANCE_PROVIDER: 'ci-replay',
          GOVERNANCE_SELF_PROVIDER: 'ci-replay',
          GOVERNANCE_READ_ONLY: '1',
          GOVERNANCE_TELEMETRY_OPT_IN: '0',
          GOVERNANCE_STRICT_REPLAY: '1',
          GOVERNANCE_STATIC_REPLAY: '1',
          GOVERNANCE_RUNTIME_ROOT: '',
          GOVERNANCE_STATE_DIR: '',
          GOVERNANCE_TRANSCRIPT_PATH: '',
          GOVERNANCE_TRANSCRIPT_TRUST: 'unavailable',
          GOVERNANCE_WRITE_STATE_TRUST: proposedState ? 'runner-v1' : 'unavailable',
          ...(replayMemoDirectory ? { GOVERNANCE_REPLAY_MEMO_DIR: replayMemoDirectory } : {}),
        },
      },
    }
  }
  // 每支 hook 與檔案無關的前提(寫入合約、corpus 快照、直譯器):順序與訊息同串行時逐 (檔, hook) 檢查的那三條。
  const replayHookPlans = replayHooks.map((hook) => {
    const replayTool = replayToolByHook.get(hook)
    if (!replayTool) return { failure: `CI replay hook has no validated write contract: ${hook.file || 'unnamed'}` }
    if (!verifiedReplayCorpus.has(hook.file || '')) return { failure: `CI replay hook missing or unsafe: ${hook.file || 'unnamed'}` }
    const replayRuntime = closedToolProfile?.executables?.[hook.interpreter]
    if (!replayRuntime) return { failure: `CI replay runtime is unavailable:${hook.interpreter}` }
    return { failure: null, replayTool, replayRuntime, hookPath: join(verifiedReplayCorpus.forkRoot, hook.file || '') }
  })
  const replayHookCount = replayHooks.length
  const firstReplayPlanFailure = replayHookPlans.findIndex((plan) => plan.failure)
  // 原始碼擷取:每個檔一次,排程端與處理端共用;寫進 replaySourceCaptures(收尾 CAS 比對的清單)只由處理端照順序做。
  const replaySourceRecords = new Map()
  const readReplaySource = (file) => {
    if (replaySourceRecords.has(file)) return replaySourceRecords.get(file)
    const record = { captured: null, body: null, error: null }
    try {
      record.captured = captureStableRegularFile(file, maxReplaySourceBytes, `replay source ${relative(repo, file)}`)
      record.body = strictUtf8.decode(record.captured.bytes)
    } catch (error) {
      record.error = error
    }
    replaySourceRecords.set(file, record)
    return record
  }
  const replayJobs = new Map()
  let nextReplayLaunch = 0
  let occupiedReplaySlots = 0
  const needsReplayRetry = (replay, attempt) => replay.error?.code === 'ETIMEDOUT' && attempt < replayChildMaxAttempts
  let replayLaunchesStopped = false
  let replayLaunchFailure = null
  const launchReplay = (invocation, attempt = 1) => {
    closedToolProfile.verify()
    if (attempt === 1) occupiedReplaySlots += 1
    const startedAt = process.hrtime.bigint()
    const child = startReplayChild(invocation.command, invocation.args, invocation.options)
    child.result.then((replay) => {
      const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6
      const timing = replayHookTiming.get(invocation.timingLabel) || { executions: 0, totalMs: 0, maxMs: 0 }
      timing.executions += 1
      timing.totalMs += elapsedMs
      timing.maxMs = Math.max(timing.maxMs, elapsedMs)
      replayHookTiming.set(invocation.timingLabel, timing)
      // 逾時若還要重試，沿用同一個名額。否則補位和重試會搶到同一個空位，超過並行上限。
      if (needsReplayRetry(replay, attempt)) return
      occupiedReplaySlots -= 1
      pumpReplayLaunches()
    })
    return { ...child, invocation }
  }
  // 副檔名預篩(BL-152 第 3 步)+ 內容預篩(BL-626):排程端與處理端共用同一支判定。
  const replayPairInScope = (file, body, hook) => replayReference
    || (replayPathInScope(file, hook.pathSuffixes) && replayContentInScope(body, hook.contentAny))
  // 排程:照 (檔, hook) 順序啟動;同時在跑的 ≤ replayConcurrency,已啟動未處理的 ≤ 2 × replayConcurrency(輸出暫存有上限)。
  // 已啟動未處理的以 replayJobs 的筆數算(預篩跳過的 (檔, hook) 不佔名額,否則一長串被跳過的會把並行度壓下來)。
  const pumpReplayLaunches = () => {
    try {
      while (
        !replayLaunchesStopped
        && replayLaunchFailure === null
        && nextReplayLaunch < replayFiles.length * replayHookCount
        && occupiedReplaySlots < replayConcurrency
        && replayJobs.size < replayConcurrency * 2
      ) {
        const index = nextReplayLaunch
        nextReplayLaunch += 1
        const hookIndex = index % replayHookCount
        // 處理端會在第一支前提不成立的 hook 停下,那支與之後的 hook 不啟動。
        if (firstReplayPlanFailure !== -1 && hookIndex >= firstReplayPlanFailure) continue
        const file = replayFiles[Math.floor(index / replayHookCount)]
        const record = readReplaySource(file)
        if (record.error) continue
        if (!replayPairInScope(file, record.body, replayHooks[hookIndex])) continue
        replayJobs.set(index, launchReplay(replayInvocation(file, record.body, replayHooks[hookIndex], replayHookPlans[hookIndex])))
      }
    } catch (error) {
      replayLaunchFailure = error
    }
  }
  const stopReplayLaunches = () => {
    replayLaunchesStopped = true
    for (const child of replayJobs.values()) child.kill()
    replayJobs.clear()
  }
  const replayStartedAt = process.hrtime.bigint()
  outer: for (let fileIndex = 0; fileIndex < replayFiles.length; fileIndex += 1) {
    const file = replayFiles[fileIndex]
    const repositoryFile = relative(repo, file).replaceAll('\\', '/')
    const record = readReplaySource(file)
    if (record.captured) replaySourceCaptures.set(file, record.captured)
    if (record.error) {
      add('GOV-CONTENT-002', 'BLOCKER', `${relative(repo, file)} cannot be replayed as bounded strict UTF-8`, record.error.message)
      continue
    }
    for (let hookIndex = 0; hookIndex < replayHookCount; hookIndex += 1) {
      const hook = replayHooks[hookIndex]
      const plan = replayHookPlans[hookIndex]
      if (plan.failure) {
        add('GOV-CONTENT-002', 'BLOCKER', plan.failure)
        break outer
      }
      const index = fileIndex * replayHookCount + hookIndex
      pumpReplayLaunches()
      if (replayLaunchFailure) throw replayLaunchFailure
      if (!replayPairInScope(file, record.body, hook)) {
        // 這支 hook 宣告不看這種副檔名、或這份內容沒有它要的字(它自己那一道就是 exit 0、不出聲):不啟動,當成已重播、沒有違規 ——
        // 內容欠債的「這一格有沒有重播過」照算,過期判定與不預篩時相同。
        contentDebtReplayedPairs.add(contentDebtPairKey(repositoryFile, hook.sourceHook || hook.file, hook.event))
        replayPrefilteredPairs += 1
        continue
      }
      const job = replayJobs.get(index)
      if (!job) throw new Error(`CI replay scheduler did not launch ${repositoryFile} × ${hook.sourceHook || hook.file}`)
      replayJobs.delete(index)
      let replay = await job.result
      closedToolProfile.verify()
      let replayAttempt = 1
      while (needsReplayRetry(replay, replayAttempt)) {
        replayAttempt += 1
        replay = await launchReplay(job.invocation, replayAttempt).result
        closedToolProfile.verify()
      }
      replayExecutionCount += 1
      if (replay.error || replay.status === null || replay.signal) {
        const cause = [
          `file=${repositoryFile}`,
          `interpreter=${hook.interpreter}`,
          `attempt=${replayAttempt}/${replayChildMaxAttempts}`,
          `timeoutMs=${replayChildTimeoutMs}`,
          `error=${replay.error?.code || 'none'}`,
          `signal=${replay.signal || 'none'}`,
          `executionIndex=${replayExecutionCount}`,
        ].join(';')
        add(
          'GOV-CONTENT-002',
          'BLOCKER',
          `CI replay child execution failed for ${hook.sourceHook || hook.file}`,
          cause,
        )
        break outer
      }
      let stdout
      let stderr
      try {
        stdout = strictUtf8.decode(replay.stdout || Buffer.alloc(0))
        stderr = strictUtf8.decode(replay.stderr || Buffer.alloc(0))
      } catch {
        add('GOV-CONTENT-002', 'BLOCKER', `CI replay child emitted invalid UTF-8 for ${hook.sourceHook || hook.file}`)
        break outer
      }
      const interpreted = interpretReplayResult({
        hook,
        status: replay.status,
        stdout,
        stderr,
      })
      const detail = String(interpreted.detail || '').split(/\r?\n/).slice(0, 8).join(' | ')
      if (interpreted.kind === 'integrity') {
        add(
          'GOV-CONTENT-002',
          'BLOCKER',
          `CI replay integrity failure from ${hook.sourceHook || hook.file} (${hook.event})`,
          detail,
        )
        break outer
      }
      const hookName = hook.sourceHook || hook.file
      contentDebtReplayedPairs.add(contentDebtPairKey(repositoryFile, hookName, hook.event))
      if (interpreted.kind === 'content-violation') {
        const ruleId = hook.outputMode === 'diagnostic' ? 'GOV-CONTENT-003' : 'GOV-CONTENT-001'
        const observed = { ruleId, file: repositoryFile, hook: hookName, event: hook.event, rows: contentDebtReportLines(interpreted.detail) }
        contentDebtObserved.set(contentDebtEntryKey(observed), observed)
        for (const cls of recordedRegistryClasses(observed)) {
          if (!registeredClassesByFile.has(repositoryFile)) registeredClassesByFile.set(repositoryFile, new Set())
          registeredClassesByFile.get(repositoryFile).add(cls)
        }
        // 給人看的是 hook 報告的原文(行號、數字都在、照報告順序、整份):2026-12-01(BL-157)以前只給前 8 行(沒有基準時)
        // 或 8 筆正規化後的指紋文字(數字全換成 #、照雜湊排序),產品看不出擋在哪一行。
        const reportLines = observed.rows
        if (!completeContentReplay) {
          add(ruleId, 'BLOCKER', `${relative(repo, file)} violates ${hookName} (${hook.event})`, reportLines.map((item) => item.line).join(' | '))
          contentViolationDiagnostics.add(diagnostics.at(-1))
          // 2026-11-27(上游判定 E15):同一個檔後面的 hook 照樣重播(以前 break → 第一條違規之後的 hook 都不跑,
          // 與「exhaustive hooks-off replay」不符,產品一次只看得到一條、修完才冒下一條)。每支違規的 hook 各記一筆,訊息格式不變。
          continue
        }
        const recorded = contentDebtBaselineByKey.get(contentDebtEntryKey(observed))?.items || []
        const unrecorded = compareWithBaseline(observed).fresh
        if (unrecorded.length) {
          // 計數單位 = hook 報告的一行(指紋的粒度),不是一處違規:這一格沒有任何登記時,整份報告(含 hook 固定的說明文字)
          // 都是新的,數字會遠大於被擋的程式行數 —— 訊息照實說。顯示的是基準外那幾行的原文、照報告順序;
          // 正規化後長得一樣的幾行只比數量、不比位置,多出來的顯示報告裡較後面的那幾行。
          add(
            ruleId,
            'BLOCKER',
            `${relative(repo, file)} violates ${hookName} (${hook.event})${contentDebtBaseline ? `; ${unrecorded.length} reported line(s) are not in ${CONTENT_DEBT_BASELINE_PATH}${recorded.length ? '' : ' (this file has no recorded debt for this hook, so its whole report is new)'}` : ''}`,
            (contentDebtBaseline ? unrecorded : reportLines).map((item) => item.line).join(' | '),
          )
          contentViolationDiagnostics.add(diagnostics.at(-1))
        }
      }
    }
  }
  stopReplayLaunches()
  replayWallMs = Number(process.hrtime.bigint() - replayStartedAt) / 1e6
}
if (verifiedReplayCorpus) {
  try {
    verifiedReplayCorpus.verify()
  } catch (error) {
    add('GOV-CONTENT-002', 'BLOCKER', 'live replay corpus failed final compare-and-swap verification', error.message)
  }
}

// ── class 裡寫了 DS 主題產生不出樣式的 utility(GOV-UNDEFINED-UTILITY-001;BL-431,workspace 0.1.0-beta.161 回報)──────────
// 錨例:workspace 寫 text-fg-placeholder / text-fg-success / text-fg-link / text-fg-danger(DS 沒有這四個顏色),Tailwind 不報錯、
// 不產生樣式,畫面靜默變成繼承色,governance:check 全綠。要保證的性質(逐字):「寫在 class 裡、看起來是 utility 的字串,
// Tailwind 用消費者實際建置的同一套 DS 主題產生得出樣式」。
// - 判定 = ./lib/tailwind-utility.cjs(ESLint 規則同一份):TypeScript 解析 → class 情境 → Tailwind 編譯器實測,不手抄清單。
// - 範圍 = 產品程式:apps/<名稱>/ 與登記過的共用層 packages/<名稱>/ 底下的 js / jsx / ts / tsx(含 m / c 前綴,不含 .d.ts)。
// - 主題 = 消費者實際建置用的入口:app 裡每個 `@import "tailwindcss"` 的 .css(產品自己加的 @theme / @utility / 一般 class 一併認得,
//   所以標了 @ds-workaround 的暫時做法只要真的有樣式就不紅 —— 靠判定本身,不看標記);app 沒有入口 → DS 寫給消費者的兩行入口;
//   有多個入口、或共用層(每個 app 的建置都吃它)→ 任一份入口產生得出就不算錯。
// - TypeScript 與 Tailwind 從產品 repo 解析(@qijenchen/design-system 依賴 typescript;Tailwind 是產品自己的建置工具),
//   不從 checker 所在處解析(setup:all 從私有快照執行 checker)。載不起來 = 儀器失效,照擋並寫原因,不默默放行。
// - 沒有豁免標記(不看 @ds-workaround 或任何標記),也不能登記成內容欠債(BL-438,同 ESLint 規則 no-undefined-tailwind-utility:
//   產生不出樣式的 class 沒有合法用途):登記沒有到期日,登記了就把寫錯的 class 永久凍住。
//   唯一不重擋的情況 = 同一個檔的同一個 class 已由 token registry 檢查登記過(例:shadcn 相容別名 bg-popover)——
//   那是同一處欠債,已經照報、只准縮小,不要求登記第二次(recordedRegistryClasses)。
// - 儀器失效不算完整掃描:--record / --list 照拒絕。
// 位置:必須在內容重播之後(要先知道哪些 class 已登記)、「內容欠債收尾」之前(舊條目算待移除)。
const TAILWIND_ENTRY_IMPORT = /@import\s+(?:url\(\s*)?['"]tailwindcss['"]/
const undefinedUtilityEvidence = { files: 0, findings: 0, alreadyRecorded: 0, themes: [], unavailable: [] }
let undefinedUtilityComplete = true
const undefinedUtilityBlocked = []
{
  const productRoots = [
    ...new Set(sourceFiles
      .map((file) => relative(repo, file).replaceAll('\\', '/'))
      .map((rel) => /^apps\/[^/]+\//.exec(rel)?.[0])
      .filter(Boolean)),
  ].sort(compareUtf8Bytes)
  const sharedRoots = productWorkspaceLayout.shared.map((path) => `${path.replace(/\/+$/, '')}/`)
  const filesByRoot = new Map([...productRoots, ...sharedRoots].map((root) => [root, { sources: [], entries: [] }]))
  for (const file of sourceFiles) {
    const rel = relative(repo, file).replaceAll('\\', '/')
    const root = [...filesByRoot.keys()].find((candidate) => rel.startsWith(candidate))
    if (!root) continue
    if (UNDEFINED_UTILITY_SOURCE.test(rel) && !/\.d\.[cm]?ts$/.test(rel)) filesByRoot.get(root).sources.push({ file, rel })
    else if (rel.endsWith('.css')) {
      let css = null
      try { css = readFileSync(file, 'utf8') } catch { /* 讀不到的 .css 由內容重播照擋(GOV-CONTENT-002) */ }
      if (css !== null && TAILWIND_ENTRY_IMPORT.test(css)) filesByRoot.get(root).entries.push(rel)
    }
  }
  const sourceCount = [...filesByRoot.values()].reduce((total, group) => total + group.sources.length, 0)
  if (sourceCount > 0) {
    let ts = null
    try {
      ts = createRequire(join(repo, 'package.json'))('typescript')
      if (typeof ts.createSourceFile !== 'function') throw new Error('typescript has no createSourceFile')
    } catch (error) {
      undefinedUtilityEvidence.unavailable.push('typescript')
      undefinedUtilityComplete = false
      add(UNDEFINED_UTILITY_RULE, 'BLOCKER', `class names in ${sourceCount} product source file(s) were not checked: typescript cannot be loaded from this repository (it ships as a dependency of @qijenchen/design-system; run the locked install first). This is an instrument failure, not a pass`, error?.message || String(error))
    }
    const oracles = new Map()
    const judgeFor = (entry) => {
      const key = entry || '<design-system default entry>'
      if (!oracles.has(key)) {
        const oracle = tailwindUtility.getOracle(repo, entry ? join(repo, entry) : undefined)
        const failure = oracle.judge([]) === null ? oracle.error : null
        oracles.set(key, { judge: oracle.judge, failure })
        if (failure) {
          undefinedUtilityEvidence.unavailable.push(key)
          undefinedUtilityComplete = false
          add(UNDEFINED_UTILITY_RULE, 'BLOCKER', `class names built from ${key} were not checked: the Tailwind v4 compiler could not load this theme. This is an instrument failure, not a pass (needs tailwindcss v4 with @tailwindcss/vite or @tailwindcss/postcss installed, and a CSS entry that builds)`, failure)
        } else undefinedUtilityEvidence.themes.push(key)
      }
      return oracles.get(key)
    }
    const allAppEntries = productRoots.flatMap((root) => filesByRoot.get(root).entries)
    for (const [root, group] of filesByRoot) {
      if (!ts || group.sources.length === 0) continue
      const entries = productRoots.includes(root) ? group.entries : allAppEntries
      const themes = (entries.length ? entries : [null]).map(judgeFor)
      if (themes.some((theme) => theme.failure)) continue
      const judge = tailwindUtility.combineJudges(themes.map((theme) => theme.judge))
      const themeLabel = entries.length ? entries.join(' / ') : 'the design-system default entry (@import "tailwindcss" + @import "@qijenchen/design-system/styles/tokens")'
      for (const { file, rel } of group.sources) {
        let text
        try { text = readFileSync(file, 'utf8') } catch { continue /* 讀不到的原始碼由內容重播照擋(GOV-CONTENT-002) */ }
        undefinedUtilityEvidence.files += 1
        const findings = tailwindUtility.scanSourceText({ ts, text, fileName: rel, judge })
        if (findings === null) {
          undefinedUtilityComplete = false
          add(UNDEFINED_UTILITY_RULE, 'BLOCKER', `${rel}: class names were not checked: the Tailwind compiler stopped answering. This is an instrument failure, not a pass`)
          continue
        }
        contentDebtReplayedPairs.add(contentDebtPairKey(rel, UNDEFINED_UTILITY_DEBT_HOOK, UNDEFINED_UTILITY_DEBT_EVENT))
        if (findings.length === 0) continue
        undefinedUtilityEvidence.findings += findings.length
        const blocked = findings.filter((finding) => !(completeContentReplay && isRegisteredClass(rel, finding.cls)))
        undefinedUtilityEvidence.alreadyRecorded += findings.length - blocked.length
        if (blocked.length) undefinedUtilityBlocked.push({ hook: UNDEFINED_UTILITY_DEBT_HOOK, event: UNDEFINED_UTILITY_DEBT_EVENT, items: blocked })
        for (const finding of blocked) {
          add(
            UNDEFINED_UTILITY_RULE,
            'BLOCKER',
            `${rel}:${finding.line}:${finding.column + 1} "${finding.cls}" looks like a Tailwind utility, but the theme this code is built with (${themeLabel}) produces no style for it; the page silently falls back to the inherited value (text color, border color, font size) and nothing else reports it`,
            `Use a token the design system defines: colors are listed in node_modules/@qijenchen/design-system/src/tokens/color/color.spec.md (semantic.css, "Tailwind utility 一覽"), type sizes in src/tokens/typography/typography.spec.md. A class you add yourself (@theme, @utility, or a plain class) must be defined in the CSS entry the app builds with. There is no exemption marker and it cannot be recorded as content debt: fix the class.`,
          )
          contentViolationDiagnostics.add(diagnostics.at(-1))
        }
      }
    }
  }
}
evidence.undefinedUtilities = undefinedUtilityEvidence

// 內容欠債收尾:基準裡已不存在的要求移除;已登記數量照實報出(登記 ≠ 合規)。
const contentReplayComplete = Boolean(verifiedReplayCorpus)
  && !replaySkippedForPreexistingBlocker
  && !diagnostics.some((diagnostic) => diagnostic.ruleId === 'GOV-CONTENT-002')
  && undefinedUtilityComplete
const sourceFileSet = new Set(sourceFiles.map((file) => relative(repo, file).replaceAll('\\', '/')))
const contentDebtStale = []
if (contentDebtBaseline && contentReplayComplete) {
  for (const entry of contentDebtBaseline.entries) {
    const pairKnown = !sourceFileSet.has(entry.file) || contentDebtReplayedPairs.has(contentDebtPairKey(entry.file, entry.hook, entry.event))
    if (!pairKnown) continue
    const observed = contentDebtObserved.get(contentDebtEntryKey(entry))
    const stale = observed ? compareWithBaseline(observed).stale : entry.items
    if (stale.length) contentDebtStale.push({ entry, stale })
  }
  for (const { entry, stale } of contentDebtStale) {
    add(
      'GOV-CONTENT-DEBT-002',
      'BLOCKER',
      `${entry.file} no longer has ${stale.length} recorded ${entry.hook} (${entry.event}) finding(s); the baseline may only shrink — run ${CONTENT_DEBT_COMMAND} -- --prune`,
      stale.map((item) => item.text).slice(0, 8).join(' | '),
    )
  }
}
if (contentDebtBaselineError) {
  // 兩條出路都要真的走得通:還原 = git 取回上一版;重新登記 = --record 從頭重建(提案模式在 record 時
  // 不把本條當結構性阻擋,見下方 structuralBlockers),舊檔的登記紀錄無法沿用。--prune 在這裡一律拒絕。
  add(
    'GOV-CONTENT-DEBT-001',
    'BLOCKER',
    `${CONTENT_DEBT_BASELINE_PATH} is invalid; every content finding blocks until it is restored (git checkout -- ${CONTENT_DEBT_BASELINE_PATH}) or re-recorded from scratch with ${CONTENT_DEBT_COMMAND} -- --record --by <who> --reason <why>, which replaces the invalid file and does not keep its registrations`,
    contentDebtBaselineError,
  )
}
const recordedContentDebt = contentDebtBaseline?.entries.length || 0
const recordedContentDebtItems = (contentDebtBaseline?.entries || []).reduce((total, entry) => total + entry.items.length, 0)
if (contentDebtBaseline) {
  const registrations = contentDebtBaseline.registrations
    .map((registration) => `#${registration.id} ${registration.by}(${registration.recordedAt.slice(0, 10)}):${registration.reason}`)
    .join(' | ')
  add(
    'GOV-CONTENT-DEBT-003',
    'INFO',
    `recordedContentDebt=${recordedContentDebt} (${recordedContentDebtItems} recorded findings in ${CONTENT_DEBT_BASELINE_PATH}; recorded debt is not content compliance)`,
    registrations,
  )
}
evidence.contentDebt = {
  baseline: contentDebtBaseline ? CONTENT_DEBT_BASELINE_PATH : null,
  baselineValid: contentDebtBaselineError === null,
  recordedContentDebt,
  recordedFindings: recordedContentDebtItems,
  unrecordedViolations: contentViolationDiagnostics.size,
  staleEntries: contentDebtStale.length,
  registrations: (contentDebtBaseline?.registrations || []).map((registration) => ({ ...registration })),
  // 這次重播每支檢查擋到幾格(檔 × hook)幾行(登記過的欠債也算:登記 ≠ 合規),BL-711 回傳給 DS 的「擋了幾次」;
  // 重播被跳過(staticReplay.skippedForPreexistingBlocker)時是空的 —— 讀的一方要當「沒量到」,不是 0。
  blockedByCheck: Object.fromEntries([...contentDebtObserved.values(), ...undefinedUtilityBlocked]
    .reduce((byCheck, observed) => {
      const key = `${observed.event}:${observed.hook}`
      const row = byCheck.get(key) || { cells: 0, lines: 0 }
      row.cells += 1
      row.lines += observed.rows?.length ?? observed.items.length
      return byCheck.set(key, row)
    }, new Map())
    .entries()
  ),
}
evidence.contentDebt.blockedByCheck = Object.fromEntries(Object.entries(evidence.contentDebt.blockedByCheck).sort(([a], [b]) => compareUtf8Bytes(a, b)))
// 豁免清單(2026-11-27 r72;user 同日 model2 留言「當消費者有合理的理由想要修正應該也要給予可以調整的空間吧？…
// 若所有特例都要經過 ds拍板決策同意 那ds的事情不是永遠做不完嗎？」,交接資料夾 notes/decisions/morning-151-answers.md)。
// 只讀、不擋、不進 attestationDigest:產品程式碼裡每個「標記: 理由」形狀的豁免,依標記名計數,讓 DS 定期回看哪些規則常被豁免、
// 回頭補規格沒想到的情境。evidence.exemptions 有逐筆清單(檔:行 + 理由);文字模式印一行各規則被豁免幾次。
// 只認註解記號後面緊接的標記(BL-289):正規式與 hook 的放行端逐字相同(ds-canonical/hooks/lib/_hook_integrity.sh GOVERNANCE_REAL_MARKER_RE),
// 說明文字、字串裡提到的標記兩邊都不算 —— 不會有「放行了卻沒計數」或反過來。
const REAL_MARKER = new RegExp(String.raw`(?:[^"\x27\x60\\]|\\.|"(?:[^"\\]|\\.)*"|(?!(?<=[A-Za-z])\x27[A-Za-z])\x27(?:[^\x27\\]|\\.)*\x27|\x60(?:[^\x60\\]|\\.)*\x60|(?<=[A-Za-z])\x27(?=[A-Za-z])|"(?![^"]*")|\x27(?![^\x27]*\x27)|\x60(?![^\x60]*\x60)|\\$)*?(?:(?:(?<![^\s{}\[\];,()>0-9])(?:/\*+|//+|<!--|#)|(?<![^\n])[ \t]*\**)[ \t]*((?:@[a-z][a-z0-9-]*[ \t]+)*@[a-z][a-z0-9-]*))`, 'y')
const realMarkerStarts = (line) => {
  const starts = new Set()
  REAL_MARKER.lastIndex = 0
  for (let match; (match = REAL_MARKER.exec(line)); ) {
    const at = match.index + match[0].length - match[1].length
    for (const mark of match[1].matchAll(/@/g)) starts.add(at + mark.index)
  }
  return starts
}
const EXEMPTION_MARKER_PATTERN = /(?:@((?:[a-z][a-z0-9]*-)+(?:ok|allow|skip))|(?<![\w@-])(any-allow|code-quality-allow|overlay-handcraft-allow|menu-item-handcraft-allow)):/g
const exemptionEntries = []
for (const file of sourceFiles) {
  const rel = relative(repo, file).replaceAll('\\', '/')
  if (!/\.(?:[cm]?[jt]sx?|css)$/.test(rel)) continue
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    continue
  }
  text.split(/\r?\n/).forEach((line, index) => {
    const real = realMarkerStarts(line)
    for (const match of line.matchAll(EXEMPTION_MARKER_PATTERN)) {
      if (match[1] && !real.has(match.index)) continue
      const reason = line.slice(match.index + match[0].length).split(/\*\/|-->/)[0].trim().replace(/\}+$/, '').trim()
      exemptionEntries.push({ file: rel, line: index + 1, marker: match[1] || match[2], reason })
    }
  })
}
const exemptionsByMarker = {}
for (const entry of exemptionEntries) exemptionsByMarker[entry.marker] = (exemptionsByMarker[entry.marker] || 0) + 1
evidence.exemptions = {
  total: exemptionEntries.length,
  files: new Set(exemptionEntries.map((entry) => entry.file)).size,
  byMarker: Object.fromEntries(Object.entries(exemptionsByMarker).sort(([a, x], [b, y]) => y - x || compareUtf8Bytes(a, b))),
  entries: exemptionEntries,
}

// ── DS 待辦與暫時做法(2026-12-01,BL-066;workspace 提案:DS 這一版修好的,要能機械對到產品的「等上游」列與暫時做法)──
// 產品待辦唯一住處 PRODUCT_BACKLOG_PATH(產品自有;沒有這個檔 = 空清單)。等 DS 修的列 status "waiting-upstream" + dsBacklog ["BL-###"];
// 程式裡的暫時做法標 `// @ds-workaround BL-###: <理由>`。對照已裝套件的變更帳本 ds-changes.json 的 backlog(讀法同套件 tools/changes/ledger.mjs
// 的 backlogMentions:條目 / noVisibleChange / 勘誤補登;這裡內嵌,檢查器不載入受管語料以外的程式):
//   GOV-DS-WORKAROUND-001 帳本已解掉的編號還留在標記或未結列上 → 擋,指名要拿掉的暫時做法與列(讀不到帳本 = 量不到,同樣擋)
//   GOV-DS-WORKAROUND-002 標記格式不對,或編號不在任何未結列的 dsBacklog(沒登記的暫時做法)→ 擋
//   GOV-DS-WORKAROUND-003 等上游的列沒有 DS 編號(waiting-upstream 沒有 dsBacklog,或其他未結列的字寫「等上游」卻沒有 dsBacklog)→ 擋
//   GOV-BACKLOG-001 產品待辦檔形狀不對 → 擋
//   GOV-DS-UPGRADE-001 / 002 升版逐條交代(同一個檔的 dsUpgrade)沒寫完 / 沒做 → 擋,見下方該段
// 規則與格式只住 governance/consumer-governance.md「Backlog and handoff」。對照組:scripts/tests/test-consumer-governance.mjs(升版交代)與 scripts/tests/test-consumer-content-debt.mjs(DS 待辦與暫時做法)。
const PRODUCT_BACKLOG_STATUSES = ['open', 'in-progress', 'blocked', 'waiting-upstream', 'done', 'dropped']
const PRODUCT_BACKLOG_UNRESOLVED = new Set(['open', 'in-progress', 'blocked', 'waiting-upstream'])
const PRODUCT_BACKLOG_ITEM_KEYS = new Set(['id', 'title', 'status', 'dsBacklog', 'blockedReason', 'doneRef', 'droppedReason', 'evidence', 'verifiedAt', 'notes'])
const DS_BACKLOG_ID = /^BL-\d{3,}$/
const DS_WORKAROUND_SOURCE = /\.(?:[cm]?[jt]sx?|mdx|css|html|sh|py)$/
// 標記只認註解記號後面緊接的 @ds-workaround(BL-202;判法 = 上面 REAL_MARKER,與豁免標記同一條)。註解說明文字提到標記名稱
// (「這裡不標 @ds-workaround」)、字串與正則裡的字樣都不是標記;寫成標記形狀但格式不對的照樣是 GOV-DS-WORKAROUND-002。
const dsWorkaroundMarkerRest = (line) => {
  for (const start of realMarkerStarts(line)) {
    if (/^@ds-workaround(?![\w-])/.test(line.slice(start))) return line.slice(start + '@ds-workaround'.length)
  }
  return null
}
const DS_WORKAROUND_FORM = /^\s+(BL-\d{3,}):\s*(\S.*)$/
const WAITING_ON_DS_TEXT = /等上游|等\s*DS|等設計系統|waiting (?:on|for) (?:the )?(?:upstream|design[ -]?system|DS)\b/gi
// 緊接在前面的否定(「不再等上游」「no longer waiting on upstream」)= 已經不等了(BL-1074)。逐處判:同一段字別處還說在等,照擋。
const NOT_WAITING_LEAD = /(?:不再|不用|已經?不(?:用|必|需要?)?)(?:再|繼續)?\s*$|(?:\bno longer|\bnot|n['’]t)\s+$/i
const saysWaitingOnDs = (value) => typeof value === 'string'
  && [...value.matchAll(WAITING_ON_DS_TEXT)].some((hit) => !NOT_WAITING_LEAD.test(value.slice(0, hit.index)))
const productBacklogFile = join(repo, PRODUCT_BACKLOG_PATH)
// 升版逐條交代的紀錄(寫的人 = 套件 tools/codemods/accounting.mjs `account`;格式的唯一住處 = consumer-governance.md「Accounting for an upgrade」)。
// 形狀不對 = 待辦檔形狀不對(GOV-BACKLOG-001);答案沒寫完由下面的 GOV-DS-UPGRADE-001 擋,不是形狀問題。
const DS_UPGRADE_OUTCOMES = ['changed', 'not-applicable', 'backlog', 'pending']
const dsUpgradeShapeProblems = (account) => {
  const text = (value) => typeof value === 'string' && value.trim().length > 0
  if (!account || typeof account !== 'object' || Array.isArray(account)) return ['dsUpgrade must be an object']
  const problems = Object.keys(account).filter((key) => !['from', 'to', 'entries', 'auto'].includes(key)).map((key) => `dsUpgrade has an unknown key ${key}`)
  if (!text(account.from) || !text(account.to)) problems.push('dsUpgrade.from and dsUpgrade.to must name the two versions')
  for (const state of ['clear', 'checked']) if (!Array.isArray(account.auto?.[state]) || account.auto[state].some((id) => !text(id))) problems.push(`dsUpgrade.auto.${state} must be a list of ledger ids`)
  if (!Array.isArray(account.entries)) return [...problems, 'dsUpgrade.entries must be an array']
  const seen = new Set()
  account.entries.forEach((row, index) => {
    const at = `dsUpgrade.entries[${index}]`
    if (!row || typeof row !== 'object' || Array.isArray(row)) { problems.push(`${at} must be an object`); return }
    for (const key of Object.keys(row)) if (!['id', 'outcome', 'note', 'item'].includes(key)) problems.push(`${at} has an unknown key ${key}`)
    if (!text(row.id)) problems.push(`${at}.id is empty`)
    else if (seen.has(row.id)) problems.push(`${at}.id ${row.id} is duplicated`)
    seen.add(row.id)
    if (!DS_UPGRADE_OUTCOMES.includes(row.outcome)) problems.push(`${at}.outcome must be one of ${DS_UPGRADE_OUTCOMES.join(' / ')}`)
  })
  return problems
}
const productBacklogProblems = (document) => {
  const problems = []
  const text = (value) => typeof value === 'string' && value.trim().length > 0
  if (!document || typeof document !== 'object' || Array.isArray(document)) return ['the top level must be an object { schemaVersion: 1, items: [...] }']
  for (const key of Object.keys(document)) if (!['$comment', 'schemaVersion', 'items', 'dsUpgrade'].includes(key)) problems.push(`unknown top-level key ${key}`)
  if (document.schemaVersion !== 1) problems.push('schemaVersion must be 1')
  if (!Array.isArray(document.items)) return [...problems, 'items must be an array']
  const ids = new Set()
  document.items.forEach((item, index) => {
    const at = `items[${index}]`
    if (!item || typeof item !== 'object' || Array.isArray(item)) { problems.push(`${at} must be an object`); return }
    for (const key of Object.keys(item)) if (!PRODUCT_BACKLOG_ITEM_KEYS.has(key)) problems.push(`${at} has an unknown key ${key}`)
    if (!text(item.id) || !/^[A-Z][A-Z0-9]*-\d+$/.test(item.id) || item.id.startsWith('BL-')) problems.push(`${at}.id must look like TASK-12 (the BL- prefix belongs to the design system)`)
    else if (ids.has(item.id)) problems.push(`${at}.id ${item.id} is duplicated`)
    else ids.add(item.id)
    if (!text(item.title)) problems.push(`${at}.title is empty`)
    if (!PRODUCT_BACKLOG_STATUSES.includes(item.status)) problems.push(`${at}.status must be one of ${PRODUCT_BACKLOG_STATUSES.join(' / ')}`)
    if (item.dsBacklog !== undefined && (
      !Array.isArray(item.dsBacklog) || item.dsBacklog.length === 0
      || item.dsBacklog.some((id) => typeof id !== 'string' || !DS_BACKLOG_ID.test(id))
      || new Set(item.dsBacklog).size !== item.dsBacklog.length
    )) problems.push(`${at}.dsBacklog must be a nonempty list of unique design-system backlog ids (BL-123)`)
    if (item.evidence !== undefined && (!Array.isArray(item.evidence) || item.evidence.some((entry) => !text(entry)))) problems.push(`${at}.evidence must be a list of nonempty strings`)
    for (const key of ['blockedReason', 'doneRef', 'droppedReason', 'verifiedAt', 'notes']) {
      if (item[key] !== undefined && !text(item[key])) problems.push(`${at}.${key} must be a nonempty string`)
    }
    if (item.status === 'blocked' && !text(item.blockedReason)) problems.push(`${at} is blocked without blockedReason`)
    if (item.status === 'done' && !text(item.doneRef)) problems.push(`${at} is done without doneRef (the commit or PR that finished it)`)
    if (item.status === 'dropped' && !text(item.droppedReason)) problems.push(`${at} is dropped without droppedReason`)
  })
  if (document.dsUpgrade !== undefined) problems.push(...dsUpgradeShapeProblems(document.dsUpgrade))
  return problems
}
let productBacklogItems = []
let dsUpgradeAccount = null
let productBacklogValid = true
if (pathEntryExists(productBacklogFile)) {
  let problems
  try {
    if (!repositoryPathIsSafe(productBacklogFile) || !isRegularFile(productBacklogFile)) throw new Error('it must be one regular repository file')
    const document = JSON.parse(readFileSync(productBacklogFile, 'utf8'))
    problems = productBacklogProblems(document)
    if (!problems.length) {
      productBacklogItems = document.items
      dsUpgradeAccount = document.dsUpgrade ?? null
    }
  } catch (error) {
    problems = [error?.message || String(error)]
  }
  if (problems.length) {
    productBacklogValid = false
    add('GOV-BACKLOG-001', 'BLOCKER', `${PRODUCT_BACKLOG_PATH} is invalid (format: governance/consumer-governance.md, Backlog and handoff)`, problems.slice(0, 8).join(' | '))
  }
}
/** 兩個發布版號的先後(-1 / 0 / 1);不是完整版號、或帶 `+build` → 丟錯。 */
const compareReleaseVersions = (left, right) => {
  const order = [left, right].some((value) => String(value).includes('+')) ? null : compareLifecycleSemver(left, right)
  if (order === null) throw new Error(`not a semver version:${left} / ${right}`)
  return order
}
// ── 升版逐條交代 ──
// 只讀紀錄,不重算哪些要交代(那要掃全部程式,由 `account` 做)。
//   GOV-DS-UPGRADE-001 紀錄裡還有沒交代的條目、答案缺理由、或待辦編號不在清單上 → 擋
//   GOV-DS-UPGRADE-002 已裝版本比紀錄新,或 git 裡看得到升過版卻沒有紀錄 → 擋
// 不擋:從沒升過版;退版(已裝版本比紀錄或前一版舊,沒有要交代的);程式檔全部跟已裝版本附的產品範本一字不差
// (範本倉庫每一版由發版整份換新、剛建好還沒寫東西的專案:沒有產品自己的程式要交代)。
// 還沒有紀錄時要從 git 讀升版前的版本。這份簽出看不到(淺層 clone,例:CI 只抓一個 commit;不是 git)→ 不擋,
// 但輸出要講「沒有查」,不默默過(evidence.dsUpgradeUnseen)。有了紀錄就不靠 git。
const accountDsUpgradeCommand = (from) => `npm run ds:migrate -- account --root .${from ? ` --from ${from}` : ''}`
/** before = 升版前的版本(沒升過 / 退版 = null);unseen = 這份簽出看不到升版前的版本。 */
const upgradedFromInGit = (installed) => {
  if (!installed) return { before: null }
  if (!closedRepositoryGitReady) return { before: null, unseen: '不是 git 簽出' }
  const git = (args) => {
    try {
      const result = runClosedGit(args, { cwd: repo, timeoutMs: 3000 })
      return result?.status === 0 ? String(result.stdout ?? '').trim() : null
    } catch { return null }
  }
  const declared = (revision) => {
    try {
      const manifest = JSON.parse(git(['show', `${revision}:package.json`]) || 'null')
      return manifest?.dependencies?.['@qijenchen/design-system'] ?? manifest?.devDependencies?.['@qijenchen/design-system'] ?? null
    } catch { return null }
  }
  const head = declared('HEAD')
  const older = (version) => { try { return Boolean(version) && compareReleaseVersions(version, installed) < 0 } catch { return false } }
  if (head && head !== installed) return { before: older(head) ? head : null }
  const commit = git(['log', '-1', '--format=%H', `-S"@qijenchen/design-system": "${installed}"`, '--', 'package.json'])
  const before = commit ? declared(`${commit}^`) : null
  if (before) return { before: older(before) ? before : null }
  return { before: null, ...(git(['rev-parse', '--is-shallow-repository']) === 'true' ? { unseen: '簽出的 git 歷史不夠深' } : {}) }
}
const onlyShippedTemplate = () => {
  try {
    const shipped = JSON.parse(readFileSync(join(dsRoot, 'product-template/manifest.json'), 'utf8'))
    if (shipped.designSystemVersion !== dsPkg.version) return false
    const digests = new Map(shipped.files.map((file) => [file.path, file.sha256]))
    const code = sourceFiles.filter((file) => /\.(?:[cm]?[jt]sx?|css|html)$/.test(file))
    return code.length > 0 && code.every((file) => digests.get(relative(repo, file).replaceAll('\\', '/')) === sha256(readFileSync(file)))
  } catch { return false }
}
evidence.dsUpgradeAccount = dsUpgradeAccount && {
  from: dsUpgradeAccount.from,
  to: dsUpgradeAccount.to,
  entries: dsUpgradeAccount.entries.length,
  unanswered: [],
}
if (productBacklogValid && dsPkg?.version) {
  // setup:all 停在這裡會移除剛裝的 node_modules,而交代用的指令就在裡面 → 訊息要先講怎麼把相依裝回來
  const how = '(if setup:all stopped here, it removed node_modules: run npm ci --legacy-peer-deps --ignore-scripts first; governance/consumer-governance.md, Accounting for an upgrade)'
  const recordIsAhead = () => { try { return compareReleaseVersions(dsUpgradeAccount.to, dsPkg.version) > 0 } catch { return false } }
  if (dsUpgradeAccount && recordIsAhead()) evidence.dsUpgradeAccount.aheadOfInstalled = true
  else if (dsUpgradeAccount) {
    const ids = new Set(productBacklogItems.map((item) => item.id))
    const answered = (row) => row.outcome === 'backlog' ? ids.has(row.item) : row.outcome !== 'pending' && typeof row.note === 'string' && row.note.trim().length > 0
    const unanswered = dsUpgradeAccount.entries.filter((row) => !answered(row)).map((row) => row.id)
    evidence.dsUpgradeAccount.unanswered = unanswered
    if (unanswered.length) add('GOV-DS-UPGRADE-001', 'BLOCKER', `the upgrade ${dsUpgradeAccount.from} → ${dsUpgradeAccount.to} is not finished: ${unanswered.length} of ${dsUpgradeAccount.entries.length} change-ledger entries in ${PRODUCT_BACKLOG_PATH} dsUpgrade have no answer; write changed or not-applicable with a note, or backlog with a row id ${how}`, `${unanswered.slice(0, 6).join('; ')}${unanswered.length > 6 ? `; and ${unanswered.length - 6} more` : ''}`)
    if (dsUpgradeAccount.to !== dsPkg.version) add('GOV-DS-UPGRADE-002', 'BLOCKER', `@qijenchen/design-system is ${dsPkg.version} but the upgrade record stops at ${dsUpgradeAccount.to}; run ${accountDsUpgradeCommand(null)} ${how}`)
  } else {
    const { before, unseen } = upgradedFromInGit(dsPkg.version)
    if (unseen) evidence.dsUpgradeUnseen = unseen
    if (before && onlyShippedTemplate()) evidence.dsUpgradeOnlyShippedTemplate = true
    else if (before) add('GOV-DS-UPGRADE-002', 'BLOCKER', `this repository upgraded @qijenchen/design-system ${before} → ${dsPkg.version} without recording what it did about each required change; run ${accountDsUpgradeCommand(before)} ${how}`)
  }
}
const dsWorkaroundMarkers = []
for (const file of sourceFiles) {
  const rel = relative(repo, file).replaceAll('\\', '/')
  if (!DS_WORKAROUND_SOURCE.test(rel)) continue
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    continue
  }
  if (!text.includes('@ds-workaround')) continue
  text.split(/\r?\n/).forEach((line, index) => {
    const marker = dsWorkaroundMarkerRest(line)
    if (marker === null) return
    const rest = marker.split(/\*\/|-->/)[0].replace(/[\s}]+$/, '')
    const form = DS_WORKAROUND_FORM.exec(rest)
    dsWorkaroundMarkers.push({ file: rel, line: index + 1, id: form ? form[1] : null, reason: form ? form[2].trim() : null })
  })
}
// 已裝版本的帳本解掉的編號:BL → [{ version, ref }]
const resolvedDsBacklog = new Map()
const productWaitsOnDs = productBacklogItems.some((item) => PRODUCT_BACKLOG_UNRESOLVED.has(item.status) && item.dsBacklog?.length)
if (dsWorkaroundMarkers.length || productWaitsOnDs) {
  const installedLedgerPath = join(dsRoot, 'ds-changes.json')
  try {
    if (!isRegularFile(installedLedgerPath)) throw new Error('node_modules/@qijenchen/design-system/ds-changes.json is missing')
    const ledger = JSON.parse(readFileSync(installedLedgerPath, 'utf8'))
    if (!ledger?.releases || typeof ledger.releases !== 'object' || Array.isArray(ledger.releases)) throw new Error('the ledger has no releases object')
    const sections = Object.entries(ledger.releases)
      .filter(([version]) => compareReleaseVersions(version, dsPkg?.version) <= 0)
      .sort(([left], [right]) => compareReleaseVersions(left, right))
    const entryVersion = new Map()
    for (const [version, section] of sections) {
      for (const kind of ['changes', 'added', 'updated']) for (const entry of section?.[kind] || []) if (typeof entry?.id === 'string') entryVersion.set(entry.id, version)
    }
    const record = (ids, version, ref) => {
      for (const id of Array.isArray(ids) ? ids : []) {
        if (typeof id !== 'string') continue
        if (!resolvedDsBacklog.has(id)) resolvedDsBacklog.set(id, [])
        resolvedDsBacklog.get(id).push({ version, ref })
      }
    }
    for (const [version, section] of sections) {
      for (const kind of ['changes', 'added', 'updated']) for (const entry of section?.[kind] || []) record(entry?.backlog, version, entry?.id)
      for (const entry of section?.errata || []) if (entry?.backlog) record(entry.backlog, entryVersion.get(entry.supersedes) || version, entry.supersedes)
      for (const entry of section?.noVisibleChange || []) record(entry?.backlog, version, 'noVisibleChange')
    }
  } catch (error) {
    add('GOV-DS-WORKAROUND-001', 'BLOCKER', `cannot read the installed design-system change ledger, so @ds-workaround markers and rows waiting on the design system cannot be checked`, error?.message || String(error))
  }
}
const resolvedNote = (id) => resolvedDsBacklog.get(id).map(({ version, ref }) => `${version} ${ref}`).join('; ')
const waitingRows = productBacklogItems.filter((item) => PRODUCT_BACKLOG_UNRESOLVED.has(item.status) && item.dsBacklog?.length)
for (const marker of dsWorkaroundMarkers) {
  const at = `${marker.file}:${marker.line}`
  if (!marker.id || !marker.reason) {
    add('GOV-DS-WORKAROUND-002', 'BLOCKER', `${at} has a malformed marker; write it as // @ds-workaround BL-123: <why this workaround exists>`)
    continue
  }
  if (resolvedDsBacklog.has(marker.id)) {
    add('GOV-DS-WORKAROUND-001', 'BLOCKER', `${at} still carries @ds-workaround ${marker.id}, but @qijenchen/design-system ${dsPkg?.version} resolved ${marker.id}; remove this workaround, use the design-system fix, and close its backlog row`, resolvedNote(marker.id))
    continue
  }
  if (productBacklogValid && !waitingRows.some((item) => item.dsBacklog.includes(marker.id))) {
    add('GOV-DS-WORKAROUND-002', 'BLOCKER', `${at} carries @ds-workaround ${marker.id}, but no open row in ${PRODUCT_BACKLOG_PATH} lists ${marker.id} in dsBacklog; record the workaround there (status waiting-upstream)`)
  }
}
for (const item of waitingRows) {
  for (const id of item.dsBacklog.filter((value) => resolvedDsBacklog.has(value))) {
    add('GOV-DS-WORKAROUND-001', 'BLOCKER', `${PRODUCT_BACKLOG_PATH} ${item.id} still waits on ${id}, but @qijenchen/design-system ${dsPkg?.version} resolved it; remove the workarounds marked ${id}, drop ${id} from dsBacklog, and mark the row done when nothing is left`, resolvedNote(id))
  }
}
for (const item of productBacklogItems) {
  if (!PRODUCT_BACKLOG_UNRESOLVED.has(item.status) || item.dsBacklog?.length) continue
  if (item.status === 'waiting-upstream') {
    add('GOV-DS-WORKAROUND-003', 'BLOCKER', `${PRODUCT_BACKLOG_PATH} ${item.id} is waiting-upstream without dsBacklog; name the design-system backlog ids it waits on (dsBacklog: ["BL-123"])`)
  } else if ([item.title, item.blockedReason, item.notes].some(saysWaitingOnDs)) {
    add('GOV-DS-WORKAROUND-003', 'BLOCKER', `${PRODUCT_BACKLOG_PATH} ${item.id} says it waits on the design system but has no dsBacklog; set status waiting-upstream and dsBacklog: ["BL-123"]`)
  }
}
evidence.dsWorkarounds = {
  productBacklog: pathEntryExists(productBacklogFile) ? PRODUCT_BACKLOG_PATH : null,
  productBacklogValid,
  items: productBacklogItems.length,
  waitingOnDesignSystem: waitingRows.length,
  installedDesignSystem: dsPkg?.version || null,
  resolvedInInstalledLedger: resolvedDsBacklog.size,
  markers: dsWorkaroundMarkers,
}

// 每一格「目前有、基準沒有」的發現:--list 印的、--record 登記的、GOV-CONTENT-001 / 003 擋的,都是這同一個集合。
const contentDebtUnrecorded = () => [...contentDebtObserved.keys()].sort(compareUtf8Bytes).flatMap((key) => {
  const observed = contentDebtObserved.get(key)
  const items = compareWithBaseline(observed).fresh.map(contentDebtItem).sort(contentDebtByFingerprint)
  return items.length ? [{ ruleId: observed.ruleId, file: observed.file, hook: observed.hook, event: observed.event, items }] : []
})
if (contentDebtProposalMode === 'list') {
  // 唯讀清單:不寫、不需登記人。重播沒跑完 = 清單不完整,照實拒絕,不印半份。
  const unrecorded = contentReplayComplete ? contentDebtUnrecorded() : []
  evidence.contentDebt.proposal = {
    mode: 'list',
    refused: contentReplayComplete ? null : 'content replay did not complete, so the listing would be partial; fix the structural blockers first',
    document: null,
    summary: null,
    listing: {
      baselineValid: contentDebtBaselineError === null,
      unrecorded,
      unrecordedFindings: unrecorded.reduce((total, entry) => total + entry.items.length, 0),
      stale: contentDebtStale.map(({ entry, stale }) => ({ ruleId: entry.ruleId, file: entry.file, hook: entry.hook, event: entry.event, items: stale })),
    },
  }
} else if (contentDebtProposalMode === 'amend') {
  // 改既有一筆登記的說明(BL-434;workspace 2026-12-11 回報:說明寫錯或含擁有者禁用的字,手改會被 entriesSha256 擋,
  // 工具外重算雜湊 = 繞過檢查)。只換那一筆的 reason;by / recordedAt / release、note、所有條目不動,entriesSha256 由這裡重算。
  // 不看重播結果:說明與發現無關,有效的基準就能改。不另記修改紀錄欄位(舊說明不寫回檔案;改了什麼看 PR diff)。
  const registrationId = Number(contentDebtAmendRegistration)
  const known = (contentDebtBaseline?.registrations || []).map((registration) => `#${registration.id}`).join(', ')
  let refused = null
  if (!contentDebtBaseline && !contentDebtBaselineError) refused = `${CONTENT_DEBT_BASELINE_PATH} does not exist, so there is no registration to amend`
  else if (contentDebtBaselineError) {
    refused = `${CONTENT_DEBT_BASELINE_PATH} is invalid (GOV-CONTENT-DEBT-001), so its registrations cannot be amended; restore it (git checkout -- ${CONTENT_DEBT_BASELINE_PATH}) first:${contentDebtBaselineError}`
  } else if (!contentDebtBaseline.registrations.some((registration) => registration.id === registrationId)) {
    refused = `registration #${contentDebtAmendRegistration} does not exist in ${CONTENT_DEBT_BASELINE_PATH} (registrations:${known || 'none'})`
  } else if (typeof contentDebtReason !== 'string' || contentDebtReason.trim().length === 0) {
    refused = 'the new reason is empty: every registration states why the debt is accepted'
  } else if (contentDebtReason.length > 2000) {
    refused = `the new reason is ${contentDebtReason.length} characters; the limit is 2000`
  } else if (!contentDebtText(contentDebtReason, 2000)) {
    refused = 'the new reason must be NFC-normalized text without control characters'
  }
  let proposal = { mode: 'amend', refused, document: null, summary: null }
  if (!refused) {
    const previous = contentDebtBaseline.registrations.find((registration) => registration.id === registrationId)
    const document = {
      $schema: contentDebtBaseline.$schema,
      schemaVersion: contentDebtBaseline.schemaVersion,
      kind: contentDebtBaseline.kind,
      note: contentDebtBaseline.note,
      registrations: contentDebtBaseline.registrations.map((registration) => (
        registration.id === registrationId ? { ...registration, reason: contentDebtReason } : { ...registration }
      )),
      entries: contentDebtBaseline.entries.map((entry) => ({ ...entry, items: entry.items.map((item) => ({ ...item })) })),
      entriesSha256: null,
    }
    document.entriesSha256 = contentDebtDigest(document)
    validateContentDebtBaseline(document)
    proposal = {
      mode: 'amend',
      refused: null,
      document,
      summary: {
        added: 0,
        removed: 0,
        entries: document.entries.length,
        findings: document.entries.reduce((total, entry) => total + entry.items.length, 0),
        registration: document.registrations.find((registration) => registration.id === registrationId),
        changed: previous.reason !== contentDebtReason,
        replacedInvalidBaseline: false,
      },
    }
  }
  evidence.contentDebt.proposal = proposal
} else if (contentDebtProposalMode !== undefined) {
  const structuralBlockers = diagnostics.filter((diagnostic) => (
    diagnostic.severity === 'BLOCKER'
    && !contentViolationDiagnostics.has(diagnostic)
    && diagnostic.ruleId !== 'GOV-CONTENT-DEBT-002'
    // 基準無效時 --record 從頭重新登記(GOV-CONTENT-DEBT-001 訊息指的就是這條路);--prune 沒有可縮小的基準,照擋。
    && !(contentDebtProposalMode === 'record' && diagnostic.ruleId === 'GOV-CONTENT-DEBT-001')
  ))
  let refused = null
  if (!contentReplayComplete) refused = 'content replay did not complete; fix the structural blockers first'
  else if (contentDebtProposalMode === 'prune' && contentDebtBaselineError) {
    refused = `${CONTENT_DEBT_BASELINE_PATH} is invalid, so there is nothing valid to shrink; restore it (git checkout -- ${CONTENT_DEBT_BASELINE_PATH}) or re-record it from scratch with ${CONTENT_DEBT_COMMAND} -- --record --by <who> --reason <why>`
  } else if (structuralBlockers.length) refused = `structural blockers must be fixed first:${[...new Set(structuralBlockers.map((diagnostic) => diagnostic.ruleId))].sort().join(',')}`
  let proposal = { mode: contentDebtProposalMode, refused, document: null, summary: null }
  if (!refused) {
    const previousRegistrations = contentDebtBaseline?.registrations || []
    const nextId = previousRegistrations.reduce((max, registration) => Math.max(max, registration.id), 0) + 1
    let added = 0
    let removed = 0
    let reworded = 0
    const entries = []
    const keys = new Set([...contentDebtBaselineByKey.keys(), ...(contentDebtProposalMode === 'record' ? contentDebtObserved.keys() : [])])
    for (const key of [...keys].sort(compareUtf8Bytes)) {
      const previous = contentDebtBaselineByKey.get(key)
      const observed = contentDebtObserved.get(key)
      const { fresh, stale, kept, notes } = observed
        ? compareContentDebt(observed, previous?.items || [])
        : { fresh: [], stale: previous.items, kept: [], notes: [] }
      // 留下仍存在的舊條目(保留原登記;檢查換過說法的寫成現在的字);prune 只會減少,record 另把新的登記在這次的名下。
      const remaining = [
        ...kept.map(([item, row]) => ({ ...contentDebtItem(row), registration: item.registration })),
        ...notes.map((row) => ({ ...contentDebtItem(row), registration: previous.items[0].registration })),
      ]
      removed += stale.length
      if (notes.length || kept.length + stale.length < (previous?.items.length ?? 0) || kept.some(([item, row]) => item.fingerprint !== row.fingerprint)) reworded += 1
      if (contentDebtProposalMode === 'record') {
        for (const row of fresh) {
          remaining.push({ ...contentDebtItem(row), registration: nextId })
          added += 1
        }
      }
      if (!remaining.length) continue
      const source = previous || observed
      entries.push({ ruleId: source.ruleId, file: source.file, hook: source.hook, event: source.event, items: remaining.sort(contentDebtByFingerprint) })
    }
    const referenced = new Set(entries.flatMap((entry) => entry.items.map((item) => item.registration)))
    const registrations = [
      ...previousRegistrations.filter((registration) => referenced.has(registration.id)).map((registration) => ({ ...registration })),
      ...(added ? [{
        id: nextId,
        by: contentDebtRegistrant,
        reason: contentDebtReason,
        recordedAt: new Date().toISOString(),
        release: exactSemver.test(bom?.release?.designSystem || '') ? bom.release.designSystem : null,
      }] : []),
    ]
    const document = {
      $schema: CONTENT_DEBT_SCHEMA_REFERENCE,
      schemaVersion: 1,
      kind: CONTENT_DEBT_KIND,
      note: `Recorded content debt for the installed provider-neutral governance check. Findings listed here do not block; findings not in the baseline still block; findings that disappear must be removed with ${CONTENT_DEBT_COMMAND} -- --prune. Edit only through ${CONTENT_DEBT_COMMAND}. Recorded debt is not content compliance.`,
      registrations,
      entries,
      entriesSha256: null,
    }
    document.entriesSha256 = contentDebtDigest(document)
    validateContentDebtBaseline(document)
    proposal = {
      mode: contentDebtProposalMode,
      refused: null,
      document,
      summary: {
        added,
        removed,
        reworded,
        entries: entries.length,
        findings: entries.reduce((total, entry) => total + entry.items.length, 0),
        registration: added ? registrations.at(-1) : null,
        replacedInvalidBaseline: contentDebtBaselineError !== null,
      },
    }
  }
  evidence.contentDebt.proposal = proposal
}

evidence.providers = Object.fromEntries(generatedSurfaces.map(([providerId, surface]) => [providerId, {
  events: canonicalEventsByProvider.get(providerId) || [],
  nativeEvents: nativeEventsByProvider.get(providerId) || [],
  skills: (surface.skills || []).length,
  instruction: surface.instructionDestination,
  hooks: surface.hookDestination,
  hookEnforcement: surface.capabilities.hookEnforcement,
}]))
evidence.release = bom?.release || null
evidence.checkerSha256 = isRegularFile(shippedChecker) ? fileSha(shippedChecker) : null
evidence.corpusLockSha256 = verifiedReplayCorpus?.corpusLockSha256
  || (existsSync(corpusLockPath) ? fileSha(corpusLockPath) : null)
const sourceInventoryRows = sourceFiles.map((file) => {
  const repositoryFile = relative(repo, file).replaceAll('\\', '/')
  try {
    const current = captureStableRegularFile(file, maxReplaySourceBytes, `source inventory ${repositoryFile}`)
    const replayed = replaySourceCaptures.get(file)
    if (
      replayed
      && (
        current.sha256 !== replayed.sha256
        || !sameStableFileIdentity(current.info, replayed.info)
      )
    ) {
      addReplaySourceChange(file, 'changed after its authenticated replay')
      return `${repositoryFile}:${replayed.sha256}`
    }
    return `${repositoryFile}:${current.sha256}`
  } catch (error) {
    addReplaySourceChange(file, 'cannot be stably attested after replay', error.message)
    return `${repositoryFile}:unavailable`
  }
})
evidence.sourceInventory = {
  files: sourceInventoryRows.length,
  sha256: sha256(sourceInventoryRows.join('\n') + '\n'),
}
const repositoryRows = repositoryInventory(repo)
evidence.repositoryInventory = {
  basis: repositoryRows.basis,
  files: repositoryRows.rows.length,
  sha256: sha256(repositoryRows.rows.join('\n') + '\n'),
}
const gitIdentity = closedRepositoryGitReady
  ? runClosedGit(['rev-parse', 'HEAD', 'HEAD^{tree}'], {
      cwd: repo,
      timeoutMs: 3000,
    })
  : null
const [gitHead = null, gitTree = null] = gitIdentity?.status === 0
  ? gitIdentity.stdout.trim().split(/\r?\n/)
  : []
evidence.git = {
  head: /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(gitHead || '') ? gitHead : null,
  tree: /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(gitTree || '') ? gitTree : null,
}
// BL-576 第 2 點:推到 GitHub 以外的遠端、卻沒經過 pre-push 的 npm run verify:consumer(--no-verify / 關卡沒裝)→ 列出來(WARNING,不擋)。
// 判定在 lib/verify-consumer-gate.mjs unverifiedPushNotice;這裡只讀 git 的值(讀不到一律給 null = 不列,不猜)。
if (closedRepositoryGitReady) {
  const gitValue = (args) => {
    try {
      const result = runClosedGit(args, { cwd: repo, timeoutMs: 3000 })
      return result?.status === 0 ? String(result.stdout ?? '').trim() || null : null
    } catch {
      return null
    }
  }
  const readOptional = (located) => {
    if (!located) return null
    try { return readFileSync(isAbsolute(located) ? located : join(repo, located), 'utf8') } catch { return null }
  }
  const branch = gitValue(['symbolic-ref', '--short', '-q', 'HEAD'])
  // upstream 是本機分支(remote = .)不是推送,不列
  const configuredRemote = branch ? gitValue(['config', '--get', `branch.${branch}.remote`]) : null
  const remote = configuredRemote && configuredRemote !== '.' ? configuredRemote : null
  const upstreamSha = remote ? gitValue(['rev-parse', '-q', '--verify', '@{u}']) : null
  const prePushNotice = unverifiedPushNotice({
    hookText: upstreamSha ? readOptional(prePushHookPath(repo, gitValue)) : null,
    upstreamSha,
    upstreamUrl: remote ? gitValue(['config', '--get', `remote.${remote}.url`]) : null,
    passedText: upstreamSha ? readOptional(gitValue(['rev-parse', '--git-path', PRE_PUSH_RECEIPT_GIT_PATH])) : null,
  })
  if (prePushNotice) add(PRE_PUSH_RULE, 'WARNING', prePushNotice)
}
evidence.staticReplay = {
  sourceFiles: sourceFiles.length,
  hookExecutions: replayExecutionCount,
  // BL-152 第 2、3 步:副檔名不符、沒啟動的 (檔, hook) 數;--replay-reference 時恆為 0,兩個開關也都是 false。
  prefilteredPairs: replayPrefilteredPairs,
  pathPrefilter: !replayReference,
  scanMemo: !replayReference,
  skippedForPreexistingBlocker: replaySkippedForPreexistingBlocker,
  hooks: replayHooks.map((hook) => `${hook.event}:${hook.sourceHook || hook.file}`),
  requiredTools: [...requiredTools].sort(),
  nativeHooks: false,
}
evidence.sandboxDeniedPaths = [...sandboxDeniedPaths].sort()
verifyReplaySourceCaptures()
if (verifiedReplayCorpus) {
  try {
    verifiedReplayCorpus.verify()
  } catch (error) {
    add('GOV-CONTENT-002', 'BLOCKER', 'live replay corpus changed before final attestation', error.message)
  } finally {
    verifiedReplayCorpus.cleanup()
  }
}
// 被殺的重播子行程(中途停下時)的孫行程可能還在寫這個資料夾;清不掉只留下私有暫存夾裡的殘檔,不影響判定,不讓收尾因此丟錯。
if (replayMemoDirectory) {
  try {
    rmSync(replayMemoDirectory, { recursive: true, force: true, maxRetries: 3 })
  } catch {}
}
// --list 的「其他會擋的(登記不了)」:收尾才算,才看得到所有檢查的結果。可登記的 = 內容發現(hook 重播與未定義 utility 逐處的那些);
// 同一條規則的儀器失效(例:typescript 載不起來)不是發現,登記不了,列在這裡。
if (evidence.contentDebt?.proposal?.listing) {
  evidence.contentDebt.proposal.listing.notRecordable = diagnostics
    .filter((diagnostic) => diagnostic.severity === 'BLOCKER' && !contentViolationDiagnostics.has(diagnostic) && !/^GOV-CONTENT-(00[13]|DEBT-00[12])$/.test(diagnostic.ruleId))
    .map(({ ruleId, message }) => ({ ruleId, message }))
}
const ok = !diagnostics.some((diagnostic) => diagnostic.severity === 'BLOCKER')
// Content-address the complete compliance input, not merely the package version. Two products at
// the same release therefore cannot share an attestation digest unless their source snapshot,
// checker/BOM/corpus, provider projections, and replay plan are all identical.
const attestationDigest = preview ? null : sha256(JSON.stringify({
  role: bom?.role || null,
  ok,
  bomSha256: evidence.bomSha256 || null,
  checkerSha256: evidence.checkerSha256,
  corpusLockSha256: evidence.corpusLockSha256,
  release: evidence.release,
  providers: evidence.providers,
  sourceInventory: evidence.sourceInventory,
  repositoryInventory: evidence.repositoryInventory,
  git: evidence.git,
  staticReplay: evidence.staticReplay,
  sandboxDeniedPaths: evidence.sandboxDeniedPaths,
  blockerRuleIds: diagnostics.filter((item) => item.severity === 'BLOCKER').map((item) => item.ruleId).sort(),
}))
// 耗時(BL-626 / BL-711):每次執行都不同,所以不在 evidence、不進 attestationDigest;比對兩份報告的測試要先拿掉這一欄。
// 產品回傳 governance:check --json 收據時 DS 由這裡讀「出貨的檢查在產品端實際花多久」(scripts/lib/consumer-exemptions.mjs)。
const roundMs = (value) => Math.round(value)
const timing = {
  schemaVersion: 1,
  totalMs: roundMs(Number(process.hrtime.bigint() - checkStartedAt) / 1e6),
  replay: {
    wallMs: replayWallMs === null ? null : roundMs(replayWallMs),
    concurrency: replayConcurrency,
    hooks: [...replayHookTiming.entries()]
      .map(([hook, value]) => ({ hook, executions: value.executions, totalMs: roundMs(value.totalMs), maxMs: roundMs(value.maxMs) }))
      .sort((a, b) => b.totalMs - a.totalMs || compareUtf8Bytes(a.hook, b.hook)),
  },
}
if (preview) {
  if (replaySourceChangeDiagnostics.size || previewScope()?.key !== preview.key) {
    console.error('Preview inputs changed. Restarting the complete governance check.')
    continue
  }
  const files = preview.files.map((file) => relative(repo, file).replaceAll('\\', '/'))
  const report = {
    schemaVersion: 1, kind: 'governance-preview', complete: false, ok: false, attestationDigest: null,
    previewClean: ok, files, sourceFiles: sourceFiles.length, hookExecutions: replayExecutionCount, diagnostics, timing,
  }
  if (asJson) process.stdout.write(JSON.stringify(report, null, 2) + '\n')
  else {
    console.log(`PREVIEW ONLY — ${files.length}/${sourceFiles.length} files, ${replayExecutionCount} hook runs. ${ok ? 'No blockers observed in this preview.' : 'Blockers found.'} Run npm run governance:check before delivery.`)
    for (const item of diagnostics) if (item.severity !== 'INFO') console.log(`   ${item.severity} ${item.ruleId}: ${item.message}${item.evidence ? ` (${item.evidence})` : ''}`)
  }
  process.exitCode = ok ? 3 : 1 // 0 remains reserved for a complete pass
  break
}
const report = { schemaVersion: 1, ok, role: bom?.role || null, hooksRequired: false, attestationDigest, evidence, diagnostics, timing }

if (asJson) process.stdout.write(JSON.stringify(report, null, 2) + '\n')
else {
  console.log(`${ok ? '✅' : '❌'} provider-neutral governance check: ${ok ? 'PASS' : 'FAIL'} (${diagnostics.length} diagnostics)`)
  console.log(`   attestationDigest: ${attestationDigest}`)
  const slowest = timing.replay.hooks.slice(0, 3).map((item) => `${item.hook.replace(/^[A-Za-z]+:/, '')} ${(item.totalMs / 1000).toFixed(1)}s`).join('、')
  console.log(`   timing: 總 ${(timing.totalMs / 1000).toFixed(1)} 秒${timing.replay.wallMs === null ? '(沒跑重播)' : `(hook 重播 ${(timing.replay.wallMs / 1000).toFixed(1)} 秒、同時 ${timing.replay.concurrency} 支${slowest ? `;累計最久:${slowest}` : ''})`};每支 hook 的次數與耗時在 --json 的 timing`)
  if (evidence.exemptions.total > 0) {
    const counts = Object.entries(evidence.exemptions.byMarker).map(([marker, count]) => `${marker} ×${count}`).join('、')
    console.log(`   exemptions: ${evidence.exemptions.total} 個豁免標記、${evidence.exemptions.files} 個檔(${counts});逐筆(檔:行 + 理由)在 --json 的 evidence.exemptions`)
  }
  if (evidence.dsUpgradeUnseen) console.log(`   upgrade record: 這次看不到舊版號,沒有查升版交代(${evidence.dsUpgradeUnseen};在完整的 clone 跑 npm run governance:check 才查得到)`)
  for (const item of diagnostics) console.log(`   ${item.severity} ${item.ruleId}: ${item.message}${item.evidence ? ` (${item.evidence})` : ''}`)
  // 前置問題會讓整段內容檢查不跑;不講的話,修完一條又冒出一批像是新壞的
  if (replaySkippedForPreexistingBlocker) console.log('   content checks NOT run: the blockers above stop them. Fix those first, then run npm run governance:check again — it may report more.')
}
// 2026-11-27(產品 canary 回報):stdout 是管線時 process.stdout.write 是非同步的,寫完立刻 process.exit() 會丟掉
// 還沒送出的部分 —— workspace 的 --json 報告 182,001 bytes,governance:debt 經 spawnSync 只收到 146,176 bytes,
// JSON.parse 失敗,--list / --record 都做不了。改成只設結束碼、讓程式自然結束:本檔到這裡已沒有計時器、子行程或
// 其他會讓程式掛住的東西(子行程全是同步呼叫),自然結束前 Node 會把 stdout 寫完。對照組在 scripts/tests/test-consumer-content-debt.mjs。
process.exitCode = ok ? 0 : 1
break
}
