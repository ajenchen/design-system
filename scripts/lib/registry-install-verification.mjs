// scripts/lib/registry-install-verification.mjs — 共用安裝驗證(scripts/verify-registry-install.mjs)的純判定與隔離指令組裝
//
// 0.1.0-beta.164(BL-514 第 1、2 點 + BL-516 第 7–9 點)。執行面在 scripts/verify-registry-install.mjs(檔頭有契約、模式、隔離做法與極限);
// 這裡只放「不連網、不碰系統就能判」的部分,讓 scripts/tests/lib/test-registry-install-verification.mjs 逐格兩面對照:
//   · 參數(parseVerifyArgs)與候選套件的角色(planCandidates:誰 init、誰更新、上一版從哪來)
//   · 模式表(INSTALL_MODES)與每個模式的對照組
//   · 從**被測的那個 repo 自己**的 CI workflow 讀出步驟(pickCiWorkflow → readCiWorkflowSteps)、對到本回合要跑的指令(planCiSteps)
//   · 鎖檔每一筆 resolved 與鏡像請求紀錄逐筆比(lockDownloadReport,不抽樣;實際下載網址照 npm replace-registry-host 換算 = registryDownloadPath)
//   · 候選套件在建出的 repo 裡怎麼判(candidateLockRole:鎖檔裡 / 產品 init 只複製檔案、建出的 repo 不依賴它 / 漏了)
//   · 網路命名空間的建立 / 拆除 / 在裡面以原使用者身分執行的指令(isolationPlan 等),與隔離對照組探針的判定(judgeIsolationProbes)
// 出貨給產品 repo(與 verify-registry-install.mjs 同批受管);只 import 也出貨給產品的模組。

import { CANONICAL_NPM_REGISTRY, replaceRegistryHost } from './npm-registry-mirror.mjs'
import { compareReleaseVersions, withdrawnRelease } from './consumer-control-plane-policy.mjs'

// BL-021(另一包)會在 scripts/lib/playwright-runtime.mjs 匯出同名常數;整合時改成 import,這裡不另定義第二份。
export const PLAYWRIGHT_BROWSER_NOTICE_CODE = 'GOV-PLAYWRIGHT-NOTICE'
export const DEFAULT_CI_WORKFLOW = '.github/workflows/audit.yml'
export const DESIGN_SYSTEM_PACKAGE = '@qijenchen/design-system'
export const REQUIRED_DESIGN_SYSTEM_PACKAGES = Object.freeze(['@qijenchen/design-system', '@qijenchen/storybook-config'])
export const ROUNDS = Object.freeze(['fresh', 'upgrade'])
const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/

/** 量不到 / 做不出對照組 / 環境不夠 —— 不是通過,也不是「產品壞了」(exit 2)。 */
export class InstrumentFailure extends Error {}
/** 參數寫錯(exit 2,訊息指名哪一個)。 */
export class UsageError extends InstrumentFailure {}
const instrument = (message) => { throw new InstrumentFailure(message) }

// ─────────────────────────────────────────────────────────────────────────────
// 模式表
// ─────────────────────────────────────────────────────────────────────────────

const ALL_ENDPOINTS = Object.freeze({ keys: true, attestations: true, advisories: true })
const NO_AUDIT_ENDPOINTS = Object.freeze({ keys: false, attestations: false, advisories: false })

/**
 * 四個模式(協調者 2026-12-14:四格,每格全新 + 升級;TT 確認三種形狀 —— 防火牆放行 / 公司代理 / 公司鏡像 —— 都是真的):
 *   鏡像形狀(scheme / 要不要登入 / 每一回合轉送哪些稽核端點)× 消費端網路(一般 / 命名空間隔離)× 設定檔(registry、closedNetwork)× 出口(egress)。
 * index = 命名空間用的子網(10.231.<index>.0/30)與憑證 SAN 的那一格,同一台機器上各模式不撞。
 * endpoints.<回合> = 鏡像在那一回合轉送哪些稽核端點:http-closed 的全新那一輪是「鏡像只有套件」(0.1.0-beta.163 封閉網路那一輪),
 *   升級那一輪是「公司鏡像照轉送公鑰與弱點端點、只連得到 npm」(BL-516 只開 npm 那一輪)—— 網路條件相同(協調者:同一個網路條件併成一格),
 *   鏡像能力各一種,兩種都留著驗。
 * controls.<回合> = 該回合必跑的對照組代號(定義在 registry-install-runner.mjs 檔頭「對照組」)。
 */
export const INSTALL_MODES = Object.freeze([
  Object.freeze({
    id: 'https-auth', index: 1, label: 'https 鏡像、要登入、一般網路(audit:a11y 照跑必過)', scheme: 'https', auth: true, closedNetwork: false,
    isolation: 'none', registry: 'mirror', egress: 'none', endpoints: Object.freeze({ fresh: ALL_ENDPOINTS, upgrade: ALL_ENDPOINTS }),
    controls: Object.freeze({ fresh: Object.freeze(['anonymous-401', 'h1', 'h2', 'h3', 'c', 'a', 'd']), upgrade: Object.freeze(['g']) }),
  }),
  Object.freeze({
    id: 'http-closed', index: 2, label: '明文 http 鏡像、要登入、真斷網(只連得到鏡像)、宣告 closedNetwork', scheme: 'http', auth: true, closedNetwork: true,
    isolation: 'namespace', registry: 'mirror', egress: 'none', endpoints: Object.freeze({ fresh: NO_AUDIT_ENDPOINTS, upgrade: ALL_ENDPOINTS }),
    controls: Object.freeze({ fresh: Object.freeze(['isolation', 'anonymous-401', 'h1', 'h2', 'h3', 'i', 'd']), upgrade: Object.freeze(['isolation', 'j']) }),
  }),
  Object.freeze({
    id: 'official-direct', index: 3, label: `只准連官方(防火牆直接放行):設定檔寫 ${CANONICAL_NPM_REGISTRY} + closedNetwork、命名空間只連得到 registry.npmjs.org:443`, scheme: 'https', auth: false, closedNetwork: true,
    isolation: 'namespace', registry: 'official', egress: 'direct', endpoints: Object.freeze({ fresh: ALL_ENDPOINTS, upgrade: ALL_ENDPOINTS }), published: true,
    controls: Object.freeze({ fresh: Object.freeze(['isolation', 'k', 'd']), upgrade: Object.freeze(['isolation']), published: Object.freeze(['isolation', 'k']) }),
  }),
  Object.freeze({
    id: 'official-proxy', index: 4, label: `只准連官方(公司攔截式代理:不帶帳密、以自己的 CA 重簽 TLS、只放行 registry.npmjs.org):設定檔寫 ${CANONICAL_NPM_REGISTRY} + closedNetwork、消費端設 HTTPS_PROXY`, scheme: 'https', auth: false, closedNetwork: true,
    isolation: 'namespace', registry: 'official', egress: 'proxy', endpoints: Object.freeze({ fresh: ALL_ENDPOINTS, upgrade: ALL_ENDPOINTS }), published: true,
    controls: Object.freeze({ fresh: Object.freeze(['isolation', 'k', 'd']), upgrade: Object.freeze(['isolation']), published: Object.freeze(['isolation', 'k']) }),
  }),
])
/** 發布後模式(--published)跑的模式:只有連官方的兩種形狀 —— 發版前那幾種的鏡像形狀,發布後沒有新東西可驗(候選就是已發布的位元組)。 */
export const PUBLISHED_MODE_IDS = Object.freeze(INSTALL_MODES.filter((mode) => mode.published).map((mode) => mode.id))
export const MODE_IDS = Object.freeze(INSTALL_MODES.map((mode) => mode.id))
export const modeById = (id) => INSTALL_MODES.find((mode) => mode.id === id) ?? null

// ─────────────────────────────────────────────────────────────────────────────
// 參數
// ─────────────────────────────────────────────────────────────────────────────

const splitList = (value) => value.split(',').map((item) => item.trim()).filter(Boolean)

/**
 * 參數(全部 --鍵=值;寫法封閉,不認得的直接錯):
 *   --candidate=<a.tgz,b.tgz>  必填:要發的套件(npm pack 出來的檔),由測試鏡像自己供應
 *   --previous=<tgz>           上一版(升級回合從它建 base)。產品要升級回合時必給,或寫 --first-release;設計系統沒給 = 讀 npm 上的上一版
 *   --first-release            產品的第一版(沒有上一版):升級回合印 SKIPPED(不算通過)。產品兩個都沒給又要跑升級回合 = 儀器失效 exit 2
 *   --mode=<id[,id]>           選填,預設全部(MODE_IDS)
 *   --round=<fresh|upgrade>    選填,預設兩個都跑
 *   --init-bin=<名>            選填:建全新專案的 bin(預設:候選套件裡唯一一個名字以 -init 結尾的 bin)
 *   --update-bin=<名>          選填:產品的更新指令 bin(預設:候選套件裡唯一一個名字以 -update 結尾的 bin;設計系統不用)
 *   --ci-workflow=<路徑>       選填:建出來的 repo 裡「自己的 CI」(預設見 pickCiWorkflow:audit.yml,沒有就找唯一一支 pull_request 觸發的)
 *   --published=<套件>@<版號>  發布後模式:對真的 registry.npmjs.org 驗已發布的那一版(只跑連官方的兩種形狀、全新建立一輪、真簽章)
 *   --isolation-self-check     只做隔離自檢(建命名空間、跑對照組探針、拆掉),不裝任何東西
 *   --keep                     暫存資料夾不刪(預設失敗時也保留)
 */
export function parseVerifyArgs(argv) {
  const options = {
    candidates: [], previous: null, modes: [...MODE_IDS], rounds: [...ROUNDS], initBin: null, updateBin: null,
    ciWorkflow: null, keep: false, isolationSelfCheck: false, published: null, firstRelease: false,
  }
  const seen = new Set()
  for (const arg of argv) {
    const match = /^--([a-z-]+)(?:=(.*))?$/s.exec(arg)
    if (!match) throw new UsageError(`不認得的參數:${arg}(寫法 --鍵=值,見 scripts/verify-registry-install.mjs 檔頭)`)
    const [, key, value] = match
    if (seen.has(key)) throw new UsageError(`--${key} 給了兩次`)
    seen.add(key)
    const needValue = () => {
      if (value === undefined || value === '') throw new UsageError(`--${key} 要有值(--${key}=…)`)
      return value
    }
    if (key === 'candidate') options.candidates = splitList(needValue())
    else if (key === 'previous') options.previous = needValue()
    else if (key === 'mode') options.modes = splitList(needValue())
    else if (key === 'round') options.rounds = splitList(needValue())
    else if (key === 'init-bin') options.initBin = needValue()
    else if (key === 'update-bin') options.updateBin = needValue()
    else if (key === 'ci-workflow') options.ciWorkflow = needValue()
    else if (key === 'published') options.published = needValue()
    else if (key === 'keep' && value === undefined) options.keep = true
    else if (key === 'isolation-self-check' && value === undefined) options.isolationSelfCheck = true
    else if (key === 'first-release' && value === undefined) options.firstRelease = true
    else throw new UsageError(`不認得的參數:${arg}`)
  }
  for (const id of options.modes) if (!MODE_IDS.includes(id)) throw new UsageError(`--mode 不認得 ${id}(可用:${MODE_IDS.join(' / ')})`)
  for (const round of options.rounds) if (!ROUNDS.includes(round)) throw new UsageError(`--round 不認得 ${round}(可用:${ROUNDS.join(' / ')})`)
  if (!options.modes.length) throw new UsageError('--mode 是空的')
  if (!options.rounds.length) throw new UsageError('--round 是空的')
  if (options.isolationSelfCheck) {
    if (options.candidates.length || options.previous || options.published || options.firstRelease) throw new UsageError('--isolation-self-check 不裝東西,不收 --candidate / --previous / --first-release / --published')
    return Object.freeze(options)
  }
  if (options.published !== null) {
    if (options.candidates.length || options.previous || options.firstRelease) throw new UsageError('--published 驗 npm 上已發布的那一版,不收 --candidate / --previous / --first-release')
    const match = /^(@[a-z0-9._-]+\/[a-z0-9._-]+|[a-z0-9._-]+)@(.+)$/.exec(options.published)
    if (!match || !EXACT_VERSION.test(match[2])) throw new UsageError(`--published 要 <套件>@<exact 版號>(例 @qijenchen/design-system@0.1.0-beta.164),實際:${options.published}`)
    if (!seen.has('mode')) options.modes = [...PUBLISHED_MODE_IDS]
    for (const id of options.modes) if (!PUBLISHED_MODE_IDS.includes(id)) throw new UsageError(`--published 只跑連官方的模式(${PUBLISHED_MODE_IDS.join(' / ')}),不收 ${id}`)
    if (seen.has('round') && options.rounds.join() !== 'fresh') throw new UsageError('--published 只跑全新建立那一回合(--round=fresh)')
    options.rounds = ['fresh']
    options.published = Object.freeze({ package: match[1], version: match[2] })
    return Object.freeze(options)
  }
  if (!options.candidates.length) throw new UsageError('缺 --candidate=<要發的 .tgz,逗號分隔>')
  if (options.firstRelease && options.previous) throw new UsageError('--first-release 與 --previous 只能擇一(有上一版就不是第一版)')
  for (const path of [...options.candidates, ...(options.previous ? [options.previous] : [])]) {
    if (!path.endsWith('.tgz')) throw new UsageError(`${path} 不是 npm pack 出來的 .tgz`)
  }
  return Object.freeze(options)
}

/**
 * 候選套件的角色(manifests = 每個候選 tarball 裡的 package.json;previousManifest = --previous 那一份或 null)。
 *   設計系統(候選含 @qijenchen/design-system):init = 它的 -init bin;升級 = 本 commit 的升級交易(verify-upgrade-evidence.mjs);
 *     上一版沒給 = 讀 npm 上比候選舊的最新一版(由鏡像轉送)。
 *   產品:init = 唯一一個 -init bin(或 --init-bin);升級 = 唯一一個 -update bin(或 --update-bin),在上一版建的專案裡以 npm exec 跑;
 *     上一版只認 --previous 的 tarball(必須與 init 套件同名、版號比候選舊);要跑升級回合卻沒給 → 儀器失效,寫明兩種寫法
 *     (--previous=<上一版 .tgz>,或第一版寫 --first-release —— 升級回合印 SKIPPED)。user:「每次在 ds 和 workspace 發版都會檢查能否建置並運行」
 *     —— 升級回合不能因為少給一個參數就默默不跑。
 */
export function planCandidates({ manifests, previousManifest = null, initBin = null, updateBin = null, firstRelease = false, rounds = ROUNDS }) {
  if (!Array.isArray(manifests) || manifests.length === 0) instrument('沒有候選套件')
  const names = manifests.map((manifest) => manifest?.name)
  for (const manifest of manifests) {
    if (typeof manifest?.name !== 'string' || !EXACT_VERSION.test(String(manifest?.version))) instrument(`候選套件的 package.json 沒有名字或 exact 版號:${JSON.stringify({ name: manifest?.name, version: manifest?.version })}`)
  }
  if (new Set(names).size !== names.length) instrument(`候選套件重複:${names.join(', ')}`)
  const bins = manifests.flatMap((manifest) => {
    const bin = manifest.bin
    if (typeof bin === 'string') return [{ name: manifest.name.split('/').at(-1), owner: manifest }]
    return bin && typeof bin === 'object' ? Object.keys(bin).map((name) => ({ name, owner: manifest })) : []
  })
  const pickBin = (wanted, suffix, label) => {
    const found = wanted ? bins.filter((bin) => bin.name === wanted) : bins.filter((bin) => bin.name.endsWith(suffix))
    if (found.length === 1) return found[0]
    if (wanted) instrument(`候選套件裡沒有 bin「${wanted}」(有:${bins.map((bin) => bin.name).join(', ') || '無'})`)
    instrument(`候選套件裡名字以 ${suffix} 結尾的 bin 有 ${found.length} 個(${found.map((bin) => bin.name).join(', ') || '無'}):用 --${label}=<名> 指定`)
  }
  const designSystem = manifests.find((manifest) => manifest.name === DESIGN_SYSTEM_PACKAGE) ?? null
  const init = pickBin(initBin, '-init', 'init-bin')
  if (designSystem) {
    if (updateBin) instrument('設計系統的升級走升級交易(sync-all 同一支),不收 --update-bin')
    for (const name of REQUIRED_DESIGN_SYSTEM_PACKAGES) if (!names.includes(name)) instrument(`設計系統候選少了 ${name}(release train 三個套件一起給)`)
    if (init.owner !== designSystem) instrument(`設計系統的 init bin 應在 ${DESIGN_SYSTEM_PACKAGE},實際在 ${init.owner.name}`)
  }
  if (designSystem && firstRelease) instrument('設計系統的升級回合自動取 npm 上的上一版,不收 --first-release')
  if (!designSystem && !previousManifest && !firstRelease && rounds.includes('upgrade')) {
    instrument(`產品的升級回合要有上一版,沒給就不知道升級能不能跑。擇一:--previous=<上一版的 .tgz>(與 ${init.owner.name} 同名、版號較舊);` +
      '或這是第一版、真的沒有上一版:--first-release(升級回合印 SKIPPED,不算通過)')
  }
  let update = null
  if (!designSystem && previousManifest) update = pickBin(updateBin, '-update', 'update-bin')
  if (previousManifest) {
    if (previousManifest.name !== init.owner.name) instrument(`--previous 是 ${previousManifest.name},不是 init 的套件 ${init.owner.name}`)
    if (!EXACT_VERSION.test(String(previousManifest.version)) || compareReleaseVersions(previousManifest.version, init.owner.version) >= 0) {
      instrument(`--previous 的版號 ${previousManifest.version} 不比候選 ${init.owner.version} 舊`)
    }
  }
  return Object.freeze({
    kind: designSystem ? 'design-system' : 'product',
    init: Object.freeze({ package: init.owner.name, version: init.owner.version, bin: init.name }),
    update: update ? Object.freeze({ package: update.owner.name, version: update.owner.version, bin: update.name }) : null,
    previous: previousManifest
      ? Object.freeze({ source: 'tarball', version: previousManifest.version })
      : designSystem ? Object.freeze({ source: 'npm', version: null }) : Object.freeze({ source: firstRelease ? 'first-release' : 'none', version: null }),
  })
}

/**
 * 發布後模式(--published=<套件>@<版號>)的 init:那一版 package.json(npm view 讀回)裡唯一一個 -init bin(或 --init-bin 指名)。
 * 回 { package, version, bin, kind }(kind = 設計系統或產品;設計系統另驗 storybook-config 的 integrity)。
 */
export function planPublished({ manifest, published, initBin = null }) {
  if (manifest?.name !== published?.package || manifest?.version !== published?.version) {
    instrument(`npm 讀回的是 ${manifest?.name}@${manifest?.version},不是要驗的 ${published?.package}@${published?.version}`)
  }
  const bins = typeof manifest.bin === 'string' ? [manifest.name.split('/').at(-1)] : Object.keys(manifest.bin && typeof manifest.bin === 'object' ? manifest.bin : {})
  const found = initBin ? bins.filter((name) => name === initBin) : bins.filter((name) => name.endsWith('-init'))
  if (found.length !== 1) instrument(`${manifest.name}@${manifest.version} 裡${initBin ? `沒有 bin「${initBin}」` : `名字以 -init 結尾的 bin 有 ${found.length} 個`}(有:${bins.join(', ') || '無'})`)
  return Object.freeze({ package: manifest.name, version: manifest.version, bin: found[0], kind: manifest.name === DESIGN_SYSTEM_PACKAGE ? 'design-system' : 'product' })
}

/**
 * 純函式:npm 上比候選舊的最新那一版(升級逐版);`versions` 是 `npm view <pkg> versions --json` 的輸出。沒有 = null。
 * 退出升級鏈的版本(consumer-control-plane-policy.mjs WITHDRAWN_RELEASES)跳過:候選綁的是它的前一版,拿它當 base 只會紅在跳版。
 */
export function previousPublishedVersion(versionsJson, candidate) {
  let versions
  try { versions = JSON.parse(versionsJson) } catch { return null }
  if (typeof versions === 'string') versions = [versions]
  if (!Array.isArray(versions) || !EXACT_VERSION.test(candidate)) return null
  return versions
    .filter((value) => typeof value === 'string' && EXACT_VERSION.test(value) && compareReleaseVersions(value, candidate) < 0)
    .filter((value) => !withdrawnRelease(value))
    .sort(compareReleaseVersions)
    .at(-1) ?? null
}

// ─────────────────────────────────────────────────────────────────────────────
// 產品 repo 自己的 CI:從 workflow 檔讀步驟(不在這裡抄一份會漂移的清單)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 這一回合建出(或升級後)的 repo 裡,哪一支 workflow 是「它自己的 CI」(協調者 2026-12-14:從被測的 repo 讀,不從設計系統範本讀)。
 * files = [{ path: '.github/workflows/<名>', text }](那個 repo 的 .github/workflows/ 全部)。explicit = --ci-workflow 的值或 null。
 *   有指定 → 就是那一支(不存在 = 丟錯);沒指定 → DEFAULT_CI_WORKFLOW(audit.yml,範本與現行產品的名字);
 *   也沒有 → 觸發條件含 pull_request 的那一支,恰好一支才算(零支或多支 = 丟錯,呼叫端判紅,不猜)。
 */
export function pickCiWorkflow(files, explicit = null) {
  const list = Array.isArray(files) ? files : []
  const byPath = (path) => list.find((file) => file.path === path) ?? null
  if (explicit) {
    const found = byPath(explicit)
    if (!found) throw new Error(`--ci-workflow 指定的 ${explicit} 不在這個 repo 裡(有:${list.map((file) => file.path).join(', ') || '無'})`)
    return found
  }
  const fallback = byPath(DEFAULT_CI_WORKFLOW)
  if (fallback) return fallback
  const pullRequest = list.filter((file) => /^on:\s*(?:\[[^\]]*\bpull_request\b[^\]]*\]|pull_request\b)/m.test(file.text) || /^on:\s*\n(?:[ \t]+.*\n|\s*\n)*?[ \t]+pull_request:/m.test(file.text))
  if (pullRequest.length === 1) return pullRequest[0]
  throw new Error(`這個 repo 沒有 ${DEFAULT_CI_WORKFLOW},pull_request 觸發的 workflow 有 ${pullRequest.length} 支(${pullRequest.map((file) => file.path).join(', ') || '無'}):用 --ci-workflow=<路徑> 指定`)
}

const ALLOWED_ACTIONS = [/^actions\/checkout@/, /^actions\/setup-node@/]
const STEP_KEYS = new Set(['name', 'run', 'uses', 'with', 'id', 'timeout-minutes', 'continue-on-error'])

/**
 * 讀 GitHub Actions workflow 裡唯一那個 job 的 steps(只認這個形狀的子集,讀不懂一律丟錯 —— 呼叫端判紅,不默默少跑):
 *   jobs: 底下恰好一個 job;steps 每一項是 `- 鍵: 值`,值是一行或 `|` 區塊;能讀的鍵 = STEP_KEYS。
 *   `if:` / `env:` / `shell:` / `working-directory:` 等會改變執行方式的鍵 → 丟錯(這裡重現不了它們,就不能說跑的是同一組步驟)。
 *   `uses:` 只收 actions/checkout 與 actions/setup-node(簽出與裝 Node = 本回合由 init 與這台機器的 Node 取代);其他 action → 丟錯。
 * 回 { job, steps: [{ name, run | uses }] }。
 */
export function readCiWorkflowSteps(text) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n')
  const indentOf = (line) => line.length - line.trimStart().length
  const meaningful = (line) => line.trim() !== '' && !line.trimStart().startsWith('#')
  const jobsAt = lines.findIndex((line) => /^jobs:\s*(?:#.*)?$/.test(line))
  if (jobsAt < 0) throw new Error('workflow 沒有 jobs:')
  let end = lines.findIndex((line, index) => index > jobsAt && meaningful(line) && indentOf(line) === 0)
  if (end < 0) end = lines.length
  const jobLines = lines.slice(jobsAt + 1, end)
  const jobIndent = Math.min(...jobLines.filter(meaningful).map(indentOf))
  const jobHeaders = jobLines.map((line, index) => ({ line, index })).filter(({ line }) => meaningful(line) && indentOf(line) === jobIndent)
  if (jobHeaders.length !== 1) throw new Error(`workflow 的 jobs 要恰好一個(實際 ${jobHeaders.length} 個:${jobHeaders.map(({ line }) => line.trim()).join(' ')});多個 job 的順序與相依這裡重現不了`)
  const job = /^([A-Za-z0-9_-]+):\s*$/.exec(jobHeaders[0].line.trim())?.[1]
  if (!job) throw new Error(`讀不懂 job 標頭:${jobHeaders[0].line.trim()}`)
  const body = jobLines.slice(jobHeaders[0].index + 1)
  const stepsAt = body.findIndex((line) => meaningful(line) && /^steps:\s*$/.test(line.trim()))
  if (stepsAt < 0) throw new Error(`job ${job} 沒有 steps:`)
  const stepsIndent = indentOf(body[stepsAt])
  let stepsEnd = body.findIndex((line, index) => index > stepsAt && meaningful(line) && indentOf(line) <= stepsIndent)
  if (stepsEnd < 0) stepsEnd = body.length
  const stepLines = body.slice(stepsAt + 1, stepsEnd)
  const steps = []
  let current = null
  let keyIndent = null
  let block = null
  for (const raw of stepLines) {
    if (block) {
      if (raw.trim() === '' || indentOf(raw) > keyIndent) { block.lines.push(raw); continue }
      current[block.key] = finishBlock(block.lines)
      block = null
    }
    if (!meaningful(raw)) continue
    const indent = indentOf(raw)
    let text = raw.trim()
    if (text.startsWith('- ')) {
      current = {}
      steps.push(current)
      keyIndent = indent + 2
      text = text.slice(2).trim()
    } else if (!current) {
      throw new Error(`steps 底下第一行不是「- 」開頭:${text}`)
    } else if (indent > keyIndent) {
      // with: 底下的子鍵(setup-node 的 node-version-file、checkout 的 persist-credentials 等):一行 `鍵: 值`
      const sub = current.__nested ? /^([A-Za-z0-9_-]+):\s*(.*?)\s*(?:#.*)?$/.exec(text) : null
      if (!sub) throw new Error(`steps 裡有讀不懂的縮排:${text}`)
      current.with[sub[1]] = sub[2].replace(/^(['"])(.*)\1$/, '$2')
      continue
    } else if (indent !== keyIndent) {
      throw new Error(`steps 裡有讀不懂的縮排:${text}`)
    }
    const pair = /^([A-Za-z0-9_-]+):(?:\s+(.*))?$/.exec(text)
    if (!pair) throw new Error(`steps 裡讀不懂這一行:${text}`)
    const [, key, rest = ''] = pair
    if (!STEP_KEYS.has(key)) throw new Error(`步驟有 ${key}:(這裡重現不了它改變的執行方式,不能說跑的是同一組步驟)`)
    current.__nested = key === 'with'
    if (key === 'with') { if (rest.trim()) throw new Error('with: 要寫成縮排的子鍵'); current.with = {}; continue }
    const value = rest.replace(/\s+#.*$/, '').trim()
    if (value === '|' || value === '|-') { block = { key, lines: [] }; continue }
    if (/^[>|]/.test(value)) throw new Error(`步驟 ${key}: 用了這裡讀不懂的區塊寫法 ${value}`)
    current[key] = value.replace(/^(['"])(.*)\1$/, '$2')
  }
  if (block) current[block.key] = finishBlock(block.lines)
  if (!steps.length) throw new Error(`job ${job} 的 steps 是空的`)
  const result = steps.map((step, index) => {
    if (step.run !== undefined && step.uses !== undefined) throw new Error(`第 ${index + 1} 步同時有 run 與 uses`)
    if (step.run === undefined && step.uses === undefined) throw new Error(`第 ${index + 1} 步沒有 run 也沒有 uses`)
    if (step['continue-on-error'] !== undefined) throw new Error(`第 ${index + 1} 步有 continue-on-error(失敗也算過的步驟,這裡不能照判)`)
    if (step.uses !== undefined && !ALLOWED_ACTIONS.some((pattern) => pattern.test(step.uses))) throw new Error(`第 ${index + 1} 步用了 ${step.uses}(只認 actions/checkout 與 actions/setup-node)`)
    return Object.freeze({ name: step.name ?? null, ...(step.run !== undefined ? { run: step.run } : { uses: step.uses, with: Object.freeze({ ...(step.with ?? {}) }) }) })
  })
  return Object.freeze({ job, steps: Object.freeze(result) })
}

/**
 * 三個封閉格(official-direct (a) / official-proxy (b) / http-closed (c))每一回合逐項各一個斷言(協調者 2026-12-14,TT);
 * 失敗訊息指名是哪一項。第 4 項只在升級回合。
 */
export const CLOSED_NETWORK_ITEMS = Object.freeze({
  1: 'setup:all 成功',
  2: 'governance:check 成功',
  3: 'provider CLI 安裝走封閉網路那條路',
  4: '升級成功(設計系統 = BL-516 npm 簽章車道;產品 = 它的更新指令)',
  5: `印出 Playwright 提醒 ${PLAYWRIGHT_BROWSER_NOTICE_CODE},而且 setup:all 沒有因此失敗`,
})

/** 封閉格 a11y 沒跑時,結果摘要列的那一行(TT 六條第 ⑥ 條;一般網路那一格照跑)。 */
export const A11Y_NOT_RUN_LINE = '這一格沒跑 audit:a11y(原因:封閉網路下載不到 Playwright 瀏覽器)'

/** 封閉格除了 CI 步驟,還要確定跑過的建置 script(package.json 有才跑;CI 步驟已含就不重複)。回要補跑的 script 名。 */
export function extraBuildScripts(packageJson, plan) {
  const scripts = packageJson?.scripts ?? {}
  const ran = new Set(plan.filter((step) => !step.skip && Array.isArray(step.args) && step.args[0] === 'run').map((step) => step.args[1]))
  return ['build', 'build-storybook'].filter((name) => typeof scripts[name] === 'string' && !ran.has(name))
}

/**
 * 這個 repo 的 CI 用哪一版 Node(協調者 2026-12-14:取被測 repo 自己的版本檔,不固定用設計系統的):setup-node 那一步的
 * node-version-file(由 readFile 讀那個 repo 裡的檔)或 node-version。回 { source, version }(version 去掉開頭的 v)。
 * 沒有 setup-node、兩個都沒寫、或讀不到檔 → 丟錯(呼叫端判儀器失效:不知道要對哪一版就不能說跑的是同一個環境)。
 */
export function requiredNodeVersion(steps, readFile) {
  const setups = steps.filter((step) => /^actions\/setup-node@/.test(step.uses ?? ''))
  if (setups.length !== 1) throw new Error(`CI 的 actions/setup-node 要恰好一步,實際 ${setups.length} 步`)
  const config = setups[0].with ?? {}
  if (config['node-version-file']) {
    let content
    try { content = readFile(config['node-version-file']) } catch (error) { throw new Error(`讀不到 CI 指定的 Node 版本檔 ${config['node-version-file']}:${error.message}`) }
    const version = String(content).trim().replace(/^v/, '')
    if (!/^\d+(?:\.\d+){0,2}$/.test(version)) throw new Error(`${config['node-version-file']} 的內容不是版號:${String(content).trim().slice(0, 40)}`)
    return Object.freeze({ source: config['node-version-file'], version })
  }
  if (config['node-version']) return Object.freeze({ source: 'node-version', version: String(config['node-version']).replace(/^v/, '') })
  throw new Error('CI 的 setup-node 沒有 node-version-file 也沒有 node-version')
}

/** 執行中的 Node(process.version)是不是那個 repo 要的那一版:寫了幾段就比幾段(24 / 24.14 / 24.14.0)。 */
export function nodeVersionMatches(required, running) {
  const want = String(required).replace(/^v/, '').split('.')
  const have = String(running).replace(/^v/, '').split('.')
  return want.every((part, index) => part === have[index])
}

function finishBlock(lines) {
  const content = lines.filter((line) => line.trim() !== '')
  const indent = Math.min(...content.map((line) => line.length - line.trimStart().length))
  return content.map((line) => line.slice(indent)).join('\n')
}

/**
 * workflow 步驟 → 本回合要跑的指令。每一行 run 只認這幾種(其他 → 丟錯,呼叫端判紅並指名那一行):
 *   `npm ci …`                              → `npm run setup:all`(install):產品 repo 在鏡像後面的安裝入口(init 印的「下一步」);
 *                                              它自己跑鎖定的 npm ci,另加簽章、弱點與治理檢查 —— 比 CI 那一行嚴,不是放寬
 *   `npm run <script>`                      → 照跑;script = audit:a11y 另標 a11y
 *   `npx --no-install playwright install …` → browser-install:一般網路照跑;宣告封閉網路的回合跳過(瀏覽器照 BL-021 由 setup:all 處理,
 *                                              裝不到時印 GOV-PLAYWRIGHT-NOTICE)
 * a11y:一般網路照跑、失敗就紅;宣告封閉網路的回合照跑但不讓整輪失敗,改斷言 setup:all 印了 GOV-PLAYWRIGHT-NOTICE(BL-021 的規則)。
 * install 必須恰好一個、而且在所有 npm run 之前(順序照 workflow)。
 */
export function planCiSteps(steps, { closedNetwork }) {
  const plan = []
  for (const step of steps) {
    if (step.uses !== undefined) continue
    const commands = String(step.run).split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
    for (const command of commands) {
      let match
      if (/^npm ci(?:\s|$)/.test(command)) {
        plan.push(Object.freeze({ kind: 'install', label: 'npm run setup:all', source: command, args: ['run', 'setup:all'], mustPass: true }))
      } else if ((match = /^npm run (?:--silent )?([A-Za-z0-9:._-]+)$/.exec(command))) {
        const script = match[1]
        if (script === 'setup:all') {
          plan.push(Object.freeze({ kind: 'install', label: 'npm run setup:all', source: command, args: ['run', 'setup:all'], mustPass: true }))
        } else if (script === 'audit:a11y') {
          // 封閉網路:瀏覽器下載不到 → 這一格「沒跑」a11y(結果摘要列 A11Y_NOT_RUN_LINE),不是失敗;其他原因的失敗照紅(registry-install-runner.mjs)
          plan.push(Object.freeze({ kind: 'a11y', label: `npm run ${script}`, source: command, args: ['run', script], mustPass: !closedNetwork }))
        } else {
          plan.push(Object.freeze({ kind: 'npm-run', label: `npm run ${script}`, source: command, args: ['run', script], mustPass: true }))
        }
      } else if (/^npx --no-install playwright install(?: --with-deps)?(?: chromium)?$/.test(command)) {
        plan.push(Object.freeze({ kind: 'browser-install', label: command, source: command, npx: true, mustPass: true, ...(closedNetwork ? { skip: '封閉網路:瀏覽器照 BL-021 由 setup:all 處理' } : {}) }))
      } else {
        throw new Error(`CI 有一步這裡對不上:「${command}」(只認 npm ci / npm run <script> / npx --no-install playwright install)`)
      }
    }
  }
  const installs = plan.filter((item) => item.kind === 'install')
  if (installs.length !== 1) throw new Error(`CI 的安裝步驟(npm ci 或 npm run setup:all)要恰好一個,實際 ${installs.length} 個`)
  const firstRun = plan.findIndex((item) => item.kind !== 'install' && item.kind !== 'browser-install')
  if (firstRun >= 0 && plan.findIndex((item) => item.kind === 'install') > firstRun) throw new Error('CI 的安裝步驟不在其他 npm run 之前')
  if (!plan.some((item) => item.label === 'npm run build')) throw new Error('CI 沒有 npm run build(建不建得起來量不到)')
  return Object.freeze(plan)
}

// ─────────────────────────────────────────────────────────────────────────────
// 鎖檔 ↔ 鏡像請求紀錄(逐筆,不抽樣)
// ─────────────────────────────────────────────────────────────────────────────

const decodePath = (value) => { try { return decodeURIComponent(value) } catch { return value } }

/**
 * 鎖檔一筆 resolved,npm 實際向哪裡下載(④ 與 ③ 的設計系統 tarball 共用這一支,不各自比字面網址)。
 * npm 預設 replace-registry-host = npmjs:鎖檔記官方 https://registry.npmjs.org/ 底下的網址、設定的 registry 在別處時,npm 把同一段路徑
 * 接到設定的 registry 底下下載,鎖檔不改寫(npm 11 @npmcli/arborist lib/arborist/reify.js #registryResolved、pacote lib/remote.js;
 * 2026-12-15 以 npm 11.9.0 對本機假鏡像實跑:鎖檔記官方網址、`npm ci --registry=<鏡像>` → 鏡像收到同一段路徑的 GET 200,鎖檔照舊)。
 * 兩種鎖檔都是「經這個 registry 下載」:設計系統範本在鏡像後面新建鎖檔、記鏡像網址;產品的 init 附自己的鎖檔、記官方網址
 * (在連得到官方的機器建,npm-registry-mirror.mjs 檔頭「限制 (2)」建議的作法;@qijenchen/app-examples 0.3.3,workspace run 49469803608)。
 * 換算用安裝鏈下載 npm 本身的同一支 replaceRegistryHost(npm-registry-mirror.mjs),不另寫第二份;registry 是官方 = 不換。
 * 回 { url, path }:url = 實際下載網址;path = 相對 registry 的 tarball 路徑(/ 開頭,與鏡像紀錄的 path 同寫法);不在 registry 底下 → path null。
 */
export function registryDownloadPath(resolved, registry) {
  const url = replaceRegistryHost({ mirror: registry !== CANONICAL_NPM_REGISTRY, registry }, resolved)
  if (!url.startsWith(registry)) return Object.freeze({ url, path: null })
  return Object.freeze({ url, path: decodePath(`/${new URL(url).pathname.slice(new URL(registry).pathname.length)}`) })
}

/**
 * 鎖檔每一筆有 resolved 的套件 → (1) 實際下載網址(registryDownloadPath)必須在 registry 底下;(2) 這一回合的鏡像紀錄必須有那個 tarball 的 200 GET。
 * 「經這個 registry 下載」量的是鏡像紀錄,不是鎖檔字面網址:鎖檔記官方網址、npm 改向這個 registry 下載的照樣逐筆要 200 GET(replaced 計數)。
 * 唯一的例外:鎖檔標 optional、而且 npm ci 實際沒裝(installed = npm 寫出的 node_modules/.package-lock.json 的 packages,
 * 只列真的放進 node_modules 的)→ 列在 optionalSkipped,不算漏。不從 os / cpu / libc 自己推:只被 wasm32 binding 依賴、
 * 本身沒標平台的 optional 子套件(@emnapi/core、@napi-rs/wasm-runtime …)平台判定是「裝」,實際上 npm 不裝(PR #197 CI 讀回 6 格誤紅)。
 * 非 optional 卻沒下載、或 optional 卻裝了沒下載 → 照紅。inBundle(包在上層 tarball 裡的)與 link(workspace)不是獨立下載,不比。
 * installed 讀不到(不是物件)= 儀器失效(不知道裝了什麼就不能判「沒裝」)。回 { checked, downloaded, replaced, outside, missing, optionalSkipped }。
 */
export function lockDownloadReport({ lock, registry, requests, installed }) {
  if (!installed || typeof installed !== 'object' || Array.isArray(installed)) instrument('讀不到 node_modules/.package-lock.json 的 packages(npm ci 實際裝了什麼)')
  const served = new Set((requests || []).filter((record) => record?.method === 'GET' && record?.status === 200).map((record) => decodePath(String(record.path))))
  const report = { checked: 0, downloaded: 0, replaced: 0, outside: [], missing: [], optionalSkipped: [] }
  for (const [key, entry] of Object.entries(lock?.packages || {})) {
    if (!key || entry?.link === true || entry?.inBundle === true || typeof entry?.resolved !== 'string') continue
    report.checked += 1
    const { url, path } = registryDownloadPath(entry.resolved, registry)
    if (path === null) { report.outside.push(`${key} → ${entry.resolved}`); continue }
    if (url !== entry.resolved) report.replaced += 1
    if (served.has(path)) { report.downloaded += 1; continue }
    if (entry.optional === true && !Object.hasOwn(installed, key)) { report.optionalSkipped.push(key); continue }
    report.missing.push(`${key}(${path})`)
  }
  return report
}

const DEPENDENCY_FIELDS = Object.freeze(['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'])

/**
 * ③ 候選套件(ctx.expected 一項)在建出的 repo 裡怎麼判。entry = 建出 repo 鎖檔的 node_modules/<name>(沒有 = undefined);
 * manifest = 建出 repo 的 package.json;kind / initPackage = planCandidates 的角色與 init 套件。
 *   'locked'    鎖檔有它:照比版號、integrity、鏡像從本機送出。
 *   'init-only' 產品角色、它就是 init 套件、鎖檔沒有、package.json 四個相依欄位(DEPENDENCY_FIELDS)都沒宣告它 —— 產品的 init 只把檔案
 *               複製出來(像模具,做完就收走),建出的 repo 本來就不依賴它(@qijenchen/app-examples 0.3.3,workspace run 49469803608)。
 *               改看 npm exec 那一次:發布前 = 鏡像紀錄有候選的本機 200 GET;發布後 = npm exec 裝進 _npx 的那一份(npxInstalledEntry)。
 *   'missing'   其餘 required 卻不在鎖檔 → 紅:設計系統的兩個套件、產品宣告了 init 套件卻沒進鎖檔,都在這裡(只放寬上面那一種)。
 *   'absent'    不是 required、也不在鎖檔:不判。
 * manifest 讀不到而又要靠它判(產品的 init 套件不在鎖檔)= 儀器失效:不知道有沒有宣告,就不能說它本來就不依賴。
 */
export function candidateLockRole({ kind, initPackage, item, entry, manifest }) {
  if (entry) return 'locked'
  if (!item?.required) return 'absent'
  if (kind !== 'product' || item.name !== initPackage) return 'missing'
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) instrument(`讀不到建出 repo 的 package.json:判不了它有沒有宣告 init 套件 ${item.name}`)
  return DEPENDENCY_FIELDS.some((field) => Object.hasOwn(Object(manifest[field]), item.name)) ? 'missing' : 'init-only'
}

/**
 * 發布後模式(沒有鏡像紀錄)'init-only' 的證據:npm exec 把 init 套件裝在 npm 快取的 _npx/<雜湊>/,並寫出那裡的 package-lock.json
 * (npm 11 libnpmexec lib/index.js:reify({ save: true }),npxCache = <npm 快取>/_npx;2026-12-15 以 npm 11.9.0 對本機假鏡像實跑:
 * 那份鎖檔有 node_modules/<套件> 的 version / resolved / integrity,建出的 repo 裡沒有它)。
 * locks = 各個 _npx/<雜湊>/package-lock.json 的內容;回版號相同的那一筆,沒有 = null(呼叫端判儀器失效:沒量到不等於沒裝)。
 */
export function npxInstalledEntry(locks, { name, version }) {
  for (const lock of Array.isArray(locks) ? locks : []) {
    const entry = lock?.packages?.[`node_modules/${name}`]
    if (entry && entry.version === version) return entry
  }
  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// 真的斷網:Linux network namespace(BL-516 第 7、8 點)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 一個模式的命名空間:名字與兩端介面(≤ 15 字)、子網 10.231.<index>.0/30(主機端 .1 = 鏡像聽的位址,命名空間端 .2)。
 * 命名空間裡只有 lo 與這條 veth、沒有預設路由 → 除了主機端那個位址,任何 IP 都是 ENETUNREACH;DNS 指向命名空間裡沒人聽的 127.0.0.1。
 * official = 只准連官方、防火牆直接放行那一種(egress direct):命名空間的 hosts 把 registry.npmjs.org 指到主機端位址,443 由命名空間自己的
 *   nat 表轉到主機端那支 tcp-relay(scripts/lib/registry-egress-gateway.mjs);經代理那一種(egress proxy)不改 hosts —— 名字在命名空間裡解析不到,
 *   只有 HTTPS_PROXY 指的代理連得到。
 */
export function isolationPlan({ index, tag, official = false }) {
  if (!Number.isInteger(index) || index < 1 || index > 250) instrument(`命名空間子網編號要 1–250,實際 ${index}`)
  if (!/^[a-z0-9]{1,6}$/.test(String(tag))) instrument(`命名空間標籤要 1–6 個小寫英數字,實際 ${tag}`)
  const name = `rgv${tag}${index}`
  return Object.freeze({
    name,
    hostInterface: `${name}h`,
    namespaceInterface: `${name}n`,
    hostAddress: `10.231.${index}.1`,
    namespaceAddress: `10.231.${index}.2`,
    prefix: 30,
    official,
    hostsFile: `127.0.0.1 localhost\n::1 localhost ip6-localhost\n${official ? `10.231.${index}.1 registry.npmjs.org\n` : ''}`,
    resolvConf: 'nameserver 127.0.0.1\noptions timeout:1 attempts:1\n',
  })
}

/** 以 root(sudo -n)依序跑的建立指令;/etc/netns/<名>/{hosts,resolv.conf} 由呼叫端用 install -D 寫入(ip netns exec 只在該命名空間掛上)。 */
export function isolationSetupCommands(plan) {
  const inside = (...args) => ['ip', 'netns', 'exec', plan.name, ...args]
  return Object.freeze([
    ['ip', 'netns', 'add', plan.name],
    ['ip', 'link', 'add', plan.hostInterface, 'type', 'veth', 'peer', 'name', plan.namespaceInterface],
    ['ip', 'link', 'set', plan.namespaceInterface, 'netns', plan.name],
    ['ip', 'addr', 'add', `${plan.hostAddress}/${plan.prefix}`, 'dev', plan.hostInterface],
    ['ip', 'link', 'set', plan.hostInterface, 'up'],
    inside('ip', 'addr', 'add', `${plan.namespaceAddress}/${plan.prefix}`, 'dev', plan.namespaceInterface),
    inside('ip', 'link', 'set', plan.namespaceInterface, 'up'),
    inside('ip', 'link', 'set', 'lo', 'up'),
  ])
}

/** 只准連官方:命名空間內往主機端位址 443 的連線轉到鏡像實際聽的埠(nat 表在命名空間裡,拆命名空間就一起消失)。 */
export function officialRedirectCommand(plan, port) {
  if (!plan.official) instrument('只有只准連官方的命名空間要轉 443')
  if (!Number.isInteger(port) || port < 1 || port > 65535) instrument(`鏡像的埠不對:${port}`)
  return Object.freeze(['ip', 'netns', 'exec', plan.name, 'iptables', '-t', 'nat', '-A', 'OUTPUT', '-p', 'tcp', '-d', plan.hostAddress, '--dport', '443', '-j', 'DNAT', '--to-destination', `${plan.hostAddress}:${port}`])
}

/** 拆除(每一條都可以失敗 —— 建到一半也要拆得乾淨)。 */
export function isolationTeardownCommands(plan) {
  return Object.freeze([
    ['ip', 'netns', 'del', plan.name],
    ['ip', 'link', 'del', plan.hostInterface],
    ['rm', '-rf', `/etc/netns/${plan.name}`],
  ])
}

/**
 * 在命名空間裡以原使用者身分跑一個指令:sudo -n ip netns exec <名> setpriv(降回原 uid / gid / 附加群組)env -i(只帶呼叫端給的環境)。
 * 不經 shell;環境變數名只收一般變數名(防止一個值把後面的參數吃掉)。
 */
export function inNamespaceArgv(plan, { uid, gid, env, command, args = [] }) {
  if (!Number.isInteger(uid) || !Number.isInteger(gid)) instrument('在命名空間裡執行要原使用者的 uid / gid')
  const pairs = Object.entries(env || {}).filter(([, value]) => value !== undefined && value !== null).map(([key, value]) => {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) instrument(`環境變數名不合法:${key}`)
    if (String(value).includes('\0')) instrument(`環境變數 ${key} 的值有 NUL`)
    return `${key}=${value}`
  })
  return Object.freeze(['sudo', '-n', 'ip', 'netns', 'exec', plan.name, 'setpriv', `--reuid=${uid}`, `--regid=${gid}`, '--init-groups', '--', '/usr/bin/env', '-i', ...pairs, command, ...args])
}

/** 憑證 SAN:本機、每個模式的主機端位址、registry.npmjs.org(只准連官方那一格,鏡像假扮官方)。 */
export function leafCertificateExtensions(modes) {
  const ips = ['127.0.0.1', ...modes.map((mode) => `10.231.${mode.index}.1`)]
  const names = ['localhost', 'registry.npmjs.org']
  return [
    'basicConstraints=critical,CA:FALSE',
    'keyUsage=critical,digitalSignature,keyEncipherment',
    'extendedKeyUsage=serverAuth',
    `subjectAltName=${[...new Set(ips)].map((ip) => `IP:${ip}`).join(',')},${names.map((name) => `DNS:${name}`).join(',')}`,
    '',
  ].join('\n')
}

/**
 * 連線探針(node -e 的原始碼;不吃 HTTPS_PROXY,直接開 socket):argv[1] = JSON 的 [{ label, host, port, connect? }],5 秒逾時。
 * 一般目標:TCP 連上 = ok。connect = 'host:port' 的目標:連上的是代理,送 `CONNECT host:port`,讀狀態行;200 = ok,其他回 status。
 * 印一行 JSON:[{ label, ok, status?, error }]。這就是「不理 proxy 的程式」的代表 —— 命名空間裡它連得出去,就是隔離不成立。
 */
/**
 * 隔離探針(不吃代理的原始 net.connect):每個目標連一次;有 connect 欄就送 CONNECT 讀狀態行。回 [{ label, ok, error, status? }]。
 * 不 import 任何東西、不碰外層變數(net 由呼叫端傳入):CONNECT_PROBE_SOURCE 是它自己的原始碼,命名空間裡以 `node -e` 跑同一份;
 * 測試在本行程直接呼叫它,量的是同一段程式。
 */
export async function connectProbe(targets, net) {
  const one = (t) => new Promise((done) => {
    const socket = net.connect({ host: t.host, port: t.port })
    let settled = false
    const finish = (result) => { if (settled) return; settled = true; socket.destroy(); done({ label: t.label, error: null, ...result }) }
    socket.setTimeout(5000, () => finish({ ok: false, error: 'ETIMEDOUT' }))
    socket.once('error', (error) => finish({ ok: false, error: String(error.code || error.message) }))
    socket.once('connect', () => {
      if (!t.connect) { finish({ ok: true }); return }
      socket.write('CONNECT ' + t.connect + ' HTTP/1.1\r\nHost: ' + t.connect + '\r\n\r\n')
      let head = ''
      socket.on('data', (chunk) => { head += chunk.toString('latin1'); const m = /^HTTP\/1\.[01] (\d{3})/.exec(head); if (m) finish({ ok: m[1] === '200', status: Number(m[1]) }) })
      socket.once('end', () => finish({ ok: false, error: 'closed-before-status' }))
    })
  })
  return Promise.all(targets.map(one))
}

/** 子行程跑的探針:`node -e CONNECT_PROBE_SOURCE '<targets JSON>'`,印一行 JSON。內容 = connectProbe 的原始碼(同一份,不另寫)。 */
export const CONNECT_PROBE_SOURCE = `(${connectProbe.toString()})(JSON.parse(process.argv[1]), require('node:net')).then((results) => console.log(JSON.stringify(results)))`

/**
 * 封閉格必須證明連不到的三台(協調者 2026-12-14,TT):GitHub(Release BOM / 原始碼)、Sigstore 信任根(來源證明)、Playwright 瀏覽器 CDN。
 * 每台各量三條路:主機先解析好的 IP:443、以名字連(命名空間的 DNS 必須失敗)、經代理 CONNECT(official-proxy 那一格,代理必須回 403)。
 */
export const BLOCKED_HOSTS = Object.freeze([
  Object.freeze({ id: 'github', host: 'github.com' }),
  Object.freeze({ id: 'sigstore', host: 'tuf-repo-cdn.sigstore.dev' }),
  Object.freeze({ id: 'playwright', host: 'cdn.playwright.dev' }),
])

/** addresses = { github: ip, sigstore: ip, playwright: ip }(主機端先解析)。 */
export function isolationProbeTargets({ egress, addresses, proxy = null }) {
  const missing = BLOCKED_HOSTS.filter((item) => !addresses?.[item.id])
  if (missing.length) instrument(`探針目標要主機先解析好的 ${missing.map((item) => item.host).join(' / ')} IP`)
  const inside = [
    ...BLOCKED_HOSTS.flatMap((item) => [
      { label: `${item.id}-ip`, host: addresses[item.id], port: 443 },
      { label: `${item.id}-name`, host: item.host, port: 443 },
    ]),
    { label: 'official-registry', host: 'registry.npmjs.org', port: 443 },
  ]
  if (egress === 'proxy') {
    if (!proxy?.host || !proxy?.port) instrument('經代理那一種要代理的位址')
    inside.push({ label: 'proxy-registry', host: proxy.host, port: proxy.port, connect: 'registry.npmjs.org:443' })
    for (const item of BLOCKED_HOSTS) inside.push({ label: `proxy-${item.id}`, host: proxy.host, port: proxy.port, connect: `${item.host}:443` })
  }
  return Object.freeze({ inside: Object.freeze(inside), host: Object.freeze([{ label: 'github-ip', host: addresses.github, port: 443 }]) })
}

/**
 * 隔離對照組的判定(BL-516 第 7、8 點;協調者 2026-12-14 兩種連官方的形狀):
 *   主機端:同一支探針連 github.com(先在主機解析好的 IP:443)必須連得上 —— 證明探針看得到網路,否則「命名空間裡連不上」不算證據;
 *   命名空間裡:BLOCKED_HOSTS 三台(github.com、tuf-repo-cdn.sigstore.dev、cdn.playwright.dev)以 IP:443 與以名字連,全部必須失敗;
 *   egress none(鏡像模式):registry.npmjs.org 直連也必須失敗(只連得到鏡像);
 *   egress direct(防火牆直接放行):registry.npmjs.org:443 必須連得上(= 唯一放行的那一台);
 *   egress proxy(公司代理):registry.npmjs.org 直連必須失敗;經代理 CONNECT registry.npmjs.org:443 = 200;CONNECT 那三台必須被代理拒絕(403)。
 * inside / host = 探針輸出(陣列)。回 { ok, problems: [...] };量不到(輸出讀不懂、少一格)也算 problem。
 */
export function judgeIsolationProbes({ egress = 'none', inside, host }) {
  const problems = []
  const pick = (list, label) => (Array.isArray(list) ? list.find((item) => item?.label === label) : null)
  const hostGithub = pick(host, 'github-ip')
  if (!hostGithub) problems.push('主機端探針沒有輸出(量不到)')
  else if (!hostGithub.ok) problems.push(`主機端連 github.com 連不上(${hostGithub.error}):探針看不到網路,命名空間裡連不上不能當證據`)
  const mustFail = [...BLOCKED_HOSTS.flatMap((item) => [`${item.id}-ip`, `${item.id}-name`]), ...(egress === 'direct' ? [] : ['official-registry'])]
  for (const label of mustFail) {
    const result = pick(inside, label)
    if (!result) problems.push(`命名空間探針沒有 ${label} 的結果(量不到)`)
    else if (result.ok) problems.push(`命名空間裡不理 proxy 的連線連上了 ${label}:隔離不成立`)
  }
  if (egress === 'direct') {
    const registry = pick(inside, 'official-registry')
    if (!registry) problems.push('命名空間探針沒有 registry.npmjs.org 的結果(量不到)')
    else if (!registry.ok) problems.push(`只准連官方(直接放行):命名空間裡 registry.npmjs.org:443 連不上(${registry.error})`)
  }
  if (egress === 'proxy') {
    const viaProxy = pick(inside, 'proxy-registry')
    if (!viaProxy) problems.push('命名空間探針沒有經代理連 registry.npmjs.org 的結果(量不到)')
    else if (!viaProxy.ok) problems.push(`經代理 CONNECT registry.npmjs.org:443 沒有 200(${viaProxy.status ?? viaProxy.error})`)
    for (const item of BLOCKED_HOSTS) {
      const denied = pick(inside, `proxy-${item.id}`)
      if (!denied) problems.push(`命名空間探針沒有經代理連 ${item.host} 的結果(量不到)`)
      else if (denied.status !== 403) problems.push(`代理沒有拒絕 registry.npmjs.org 以外的主機:CONNECT ${item.host}:443 → ${denied.status ?? denied.error}(應為 403)`)
    }
  }
  if (!['none', 'direct', 'proxy'].includes(egress)) problems.push(`不認得的 egress ${egress}`)
  return Object.freeze({ ok: problems.length === 0, problems: Object.freeze(problems) })
}

// ─────────────────────────────────────────────────────────────────────────────
// 依賴檢查對照組 (a):拿掉消費端副本裡現在放行的豁免列(與 --published 的 (f) 同一支選法)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 那一版消費端副本裡**現在放行**的豁免列 = exposure-0,以及有 user 原話、還沒到期的 accepted-risk(與 governance-dependency-bootstrap.mjs
 * judgeTarAdvisory 放行的兩種相同)。拿掉之後依賴檢查必須擋,而且指名的 not-in-allowlist 都在這些列裡。一列都沒有 = 做不出對照組(儀器失效)。
 * 沿革(0.1.0-beta.160 N13、BL-194)見 scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs 的 --published 段。
 */
export function selectAdvisoryControlRows(rows, today) {
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => typeof row?.url === 'string' && Number.isInteger(row.source) && (
      row.disposition === 'exposure-0'
      || (
        row.disposition === 'accepted-risk'
        && typeof row.userQuote === 'string' && row.userQuote.trim() !== ''
        && /^\d{4}-\d{2}-\d{2}$/.test(row.expiresOn || '') && row.expiresOn >= today
      )
    ))
}

/** 從消費端 TAR_ADVISORY_DISPOSITIONS 的原始碼拿掉指定的列(只拿掉、不加);找不到那一列的寫法 = 儀器失效。 */
export function withoutDispositionRows(text, rows, control = '(f)') {
  let next = text
  for (const row of rows) {
    const pattern = new RegExp(`\\n  Object\\.freeze\\(\\{ source: ${row.source}, url: '${row.url.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}'[\\s\\S]*?\\}\\),(?=\\n)`)
    if (!pattern.test(next)) instrument(`對照組 ${control} 要拿掉的 source ${row.source}(${row.url})在消費端 scripts/lib/governance-dependency-bootstrap.mjs 找不到那一列的寫法`)
    next = next.replace(pattern, '')
  }
  return next
}

/**
 * 設計系統升級 dry-run(一般網路那一格;出處驗證要已發布,發版前停在弱點差集)的結論:裝進去的必須是候選的位元組、差集跑完。
 * result = reconstructExpectedUpgrade({ stopAfterDependencyAudit: true }) 的回傳;packed = 候選 [{ name, version, integrity }]。回 [問題字串]。
 */
export function upgradeDryRunProblems(result, { candidate, packed }) {
  if (!result || typeof result !== 'object') return ['升級 dry-run 沒有回傳結論']
  const problems = []
  if (result.dryRun !== 'dependency-audit') problems.push(`升級 dry-run 沒有停在差集那一步(dryRun=${JSON.stringify(result.dryRun)})`)
  if (result.version !== candidate) problems.push(`升級 dry-run 的目標版號 ${result.version} ≠ 候選 ${candidate}`)
  for (const name of REQUIRED_DESIGN_SYSTEM_PACKAGES) {
    const installed = (result.packages || []).find((item) => item?.name === name)
    const expected = packed.find((item) => item.name === name)
    if (!installed) problems.push(`升級 dry-run 的重建鎖檔沒有 ${name}`)
    else if (!expected) problems.push(`打包結果沒有 ${name}`)
    else if (installed.version !== expected.version || installed.integrity !== expected.integrity) {
      problems.push(`升級 dry-run 裝進去的 ${name}@${installed.version}(${installed.integrity})不是本 commit 打包的位元組(${expected.integrity})`)
    }
  }
  return problems
}
