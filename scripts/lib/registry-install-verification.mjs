// scripts/lib/registry-install-verification.mjs — 共用安裝驗證(scripts/verify-registry-install.mjs)的純判定與隔離指令組裝
//
// 0.1.0-beta.164(BL-514 第 1、2 點 + BL-516 第 7–9 點);0.1.0-beta.166 縮成兩種形狀、每種形狀只驗它該驗的(BL-541、BL-525)。
// 執行面在 scripts/lib/registry-install-runner.mjs(入口 scripts/verify-registry-install.mjs;檔頭有契約、模式、隔離做法與極限);
// 這裡只放「不連網、不碰系統就能判」的部分,讓 scripts/tests/lib/test-registry-install-verification.mjs 逐格兩面對照:
//   · 參數(parseVerifyArgs)與候選套件的角色(planCandidates:誰 init、誰更新、上一版從哪來)
//   · 模式表(INSTALL_MODES)與每個模式的對照組
//   · 從**被測的那個 repo 自己**的 CI workflow 讀出步驟(pickCiWorkflow → readCiWorkflowSteps)、對到本回合要跑的指令(planCiSteps,
//     依模式的 ciScope 決定哪幾步在這一格跑)
//   · governance:check 那一步要不要重跑(governanceCheckAlreadyVerified:setup:all 已用同一支 checker 驗過、之後工作樹沒變 → 不重跑)
//   · 鎖檔每一筆 resolved 與鏡像請求紀錄逐筆比(lockDownloadReport,不抽樣;實際下載網址照 npm replace-registry-host 換算 = registryDownloadPath)
//   · 候選套件在建出的 repo 裡怎麼判(candidateLockRole:鎖檔裡 / 產品 init 只複製檔案、建出的 repo 不依賴它 / 漏了)
//   · 前進:候選自帶的升級程式升到模擬的下一版(advanceRuns / simulatedNextVersion / simulateNextManifests / advanceProblems)
//   · 網路命名空間的建立 / 拆除 / 在裡面以原使用者身分執行的指令(isolationPlan 等),與隔離對照組探針的判定(judgeIsolationProbes)
// 出貨給產品 repo(與 verify-registry-install.mjs 同批受管);只 import 也出貨給產品的模組。

import { CANONICAL_NPM_REGISTRY, DECLARED_UNMEASURED_MARKER, replaceRegistryHost } from './npm-registry-mirror.mjs'
import { compareReleaseVersions, withdrawnRelease } from './consumer-control-plane-policy.mjs'
import { PLAYWRIGHT_BROWSER_NOTICE_CODE } from './playwright-runtime.mjs'
import { summarizeOutput } from './failure-lines.mjs'

export { PLAYWRIGHT_BROWSER_NOTICE_CODE }
export const DEFAULT_CI_WORKFLOW = '.github/workflows/audit.yml'
/** 地端 GitLab 的 CI 設定(BL-576 第 5 點;範本根目錄,只呼叫 npm run verify:consumer)。 */
export const GITLAB_CI_FILE = '.gitlab-ci.yml'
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
 * 兩個模式(0.1.0-beta.166,BL-541;repo 擁有者 2026-12-15 原話,TT 轉述:「我只需要測試一般沒有限制的環境，以及只能透過終端機 registry http
 * 網址安裝 npm package且此外完全沒有外網可連的環境 / 就這兩個環境，ds也只需要確保這兩個環境即可」)。0.1.0-beta.164 的 https-auth(要登入的 https
 * 鏡像)由 https-open 取代;official-direct / official-proxy(只准連官方的兩種斷網形狀)退場。
 *   鏡像形狀(scheme / 要不要登入 / 每一回合轉送哪些稽核端點)× 消費端網路(一般 / 命名空間隔離)× 設定檔(registry、closedNetwork)。
 * index = 命名空間用的子網(10.231.<index>.0/30)那一格,同一台機器上各模式不撞(https-open 的 (offline) 對照組也用自己的那一格)。
 * endpoints.<回合> = 鏡像在那一回合轉送哪些稽核端點:http-closed 的全新那一輪是「鏡像只有套件」(0.1.0-beta.163 封閉網路那一輪),
 *   升級那一輪是「公司鏡像照轉送公鑰與弱點端點、只連得到 npm」(BL-516 只開 npm 那一輪)—— 網路條件相同,鏡像能力各一種,兩種都留著驗。
 * ciScope = 這一格跑被測 repo 自己 CI 的哪幾步(BL-525 第 3 點:每種形狀只驗安裝 / 升級,建置類只在完全斷網那一格跑一次,a11y 在下載得到
 *   瀏覽器的那一格跑):'install-a11y' = 安裝 + governance:check + a11y(與 a11y 要量的 build);'all' = 全部(a11y 除外,見 planCiSteps)。
 * published = --published(發布後對真的 registry.npmjs.org)跑這一格。
 * advance = 發布前的全新回合最後跑「前進」:用候選建出的專案、候選自帶的升級程式升到模擬的下一版(advanceRuns;BL-525 suggestion 1 括號)。
 *   升級程式的行為與網路形狀無關,只在一般網路那一格跑一次;模擬版只有發布前的鏡像送得出來,發布後不跑。
 * controls.<回合> = 該回合必跑的對照組代號(定義在 registry-install-runner.mjs 檔頭「對照組」)。
 */
export const INSTALL_MODES = Object.freeze([
  Object.freeze({
    id: 'https-open', index: 1, label: `一般網路、https、不登入(發布前:本機 https 鏡像供應候選、其餘轉送官方;發布後:真的 ${CANONICAL_NPM_REGISTRY});audit:a11y 照跑必過`,
    scheme: 'https', auth: false, closedNetwork: false, isolation: 'none', ciScope: 'install-a11y', published: true, advance: true,
    endpoints: Object.freeze({ fresh: ALL_ENDPOINTS, upgrade: ALL_ENDPOINTS }),
    controls: Object.freeze({ fresh: Object.freeze(['offline', 'c', 'a', 'd']), upgrade: Object.freeze(['g']), published: Object.freeze(['offline', 'c', 'a', 'e']) }),
  }),
  Object.freeze({
    id: 'http-closed', index: 2, label: '明文 http 鏡像、要登入、真斷網(只連得到鏡像)、宣告 closedNetwork', scheme: 'http', auth: true, closedNetwork: true,
    isolation: 'namespace', ciScope: 'all', published: false, advance: false, endpoints: Object.freeze({ fresh: NO_AUDIT_ENDPOINTS, upgrade: ALL_ENDPOINTS }),
    controls: Object.freeze({ fresh: Object.freeze(['isolation', 'anonymous-401', 'h1', 'h2', 'h3', 'i', 'd']), upgrade: Object.freeze(['isolation', 'j']) }),
  }),
])
/** 發布後模式(--published)跑的模式:一般網路那一格對真的 registry.npmjs.org(BL-541)。http 鏡像那一格發布後沒有新東西可驗(候選就是已發布的位元組)。 */
export const PUBLISHED_MODE_IDS = Object.freeze(INSTALL_MODES.filter((mode) => mode.published).map((mode) => mode.id))
export const MODE_IDS = Object.freeze(INSTALL_MODES.map((mode) => mode.id))
/**
 * 退場的模式代號 → 改用哪一個(0.1.0-beta.166,BL-541):產品 workflow 還寫舊代號時,--mode 的錯誤訊息直接說要換成什麼。
 * 設計系統自己 release.yml 的退場分兩階段做完(免得受保護基底自鎖,同 verify-privileged-change.mjs 檔頭「retirement is two-phase
 * to avoid a bootstrap deadlock」):0.1.0-beta.167 matrix 維持上一版四種、帶 --retired-mode-alias 照接手模式跑;0.1.0-beta.168(BL-565)
 * 縮成 MODE_IDS,上一版模式表(PREVIOUS_MODE_IDS)與 --retired-mode-alias 一起拿掉 —— 帶它 = 不認得的參數。下一次退場照同樣兩階段
 *(audit-workflow-security.mjs 的 installModes.previous 是那一階段放上一版表的地方)。
 */
export const RETIRED_MODE_IDS = Object.freeze({
  'https-auth': 'https-open',
  'official-direct': 'https-open',
  'official-proxy': 'https-open',
})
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
 *   --published=<套件>@<版號>  發布後模式:對真的 registry.npmjs.org 驗已發布的那一版(一般網路那一格、全新建立一輪、真簽章)
 *   --isolation-self-check     只做隔離自檢(建命名空間、跑對照組探針、拆掉),不裝任何東西
 *   --keep                     暫存資料夾不刪(預設失敗時也保留)
 */
export function parseVerifyArgs(argv) {
  const options = {
    candidates: [], previous: null, modes: [...MODE_IDS], rounds: [...ROUNDS], initBin: null, updateBin: null,
    ciWorkflow: null, keep: false, isolationSelfCheck: false, published: null, firstRelease: false, failOnUnreviewedAdvisory: false,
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
    else if (key === 'fail-on-unreviewed-advisory' && value === undefined) options.failOnUnreviewedAdvisory = true
    else throw new UsageError(`不認得的參數:${arg}`)
  }
  for (const id of options.modes) {
    if (Object.hasOwn(RETIRED_MODE_IDS, id)) throw new UsageError(`--mode=${id} 在 0.1.0-beta.166 退場(BL-541:只驗一般網路與只能經 http registry 網址安裝兩種環境):一般網路改用 --mode=${RETIRED_MODE_IDS[id]},http 斷網用 --mode=http-closed;不寫 --mode = 兩種都跑`)
    if (!MODE_IDS.includes(id)) throw new UsageError(`--mode 不認得 ${id}(可用:${MODE_IDS.join(' / ')})`)
  }
  for (const round of options.rounds) if (!ROUNDS.includes(round)) throw new UsageError(`--round 不認得 ${round}(可用:${ROUNDS.join(' / ')})`)
  if (!options.modes.length) throw new UsageError('--mode 是空的')
  if (options.failOnUnreviewedAdvisory && options.published === null) throw new UsageError('--fail-on-unreviewed-advisory 只給每日排程驗已發布的那一版(--published)用')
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
    for (const id of options.modes) if (!PUBLISHED_MODE_IDS.includes(id)) throw new UsageError(`--published 只跑對真的 registry.npmjs.org 的模式(${PUBLISHED_MODE_IDS.join(' / ')}),不收 ${id}`)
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
 * setup:all 的輸出有沒有「沒逐則認列的弱點通報」提醒(code = CONSUMER_RELEASE_ADVISORY_CODE)。沒有 → null。
 * 預設(候選版、發布後的讀回):只提醒、不擋發版,整段(逐則的等級與網址)抄進這一格的紀錄。每日排程明寫
 * --fail-on-unreviewed-advisory → 判失敗:靠它變紅、開 issue,提醒才有人接。
 */
export function judgeUnreviewedAdvisoryNotice(output, { code, failOnUnreviewedAdvisory = false }) {
  const lines = String(output ?? '').split('\n')
  const start = lines.findIndex((line) => line.includes(code))
  if (start < 0) return null
  const notice = [lines[start]]
  for (const line of lines.slice(start + 1)) { if (!line.startsWith('   ')) break; notice.push(line) }
  return Object.freeze({ fail: failOnUnreviewedAdvisory === true, notice: notice.join('\n') })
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
  // 前進(advanceRuns)用的升級程式:設計系統 = 建出的專案自己的升級交易;產品 = 唯一一個 -update bin(這裡不丟儀器失效 —— 沒有的話前進那一步指名紅,
  // 不跑前進的格與回合照常)
  const updateBins = updateBin ? bins.filter((bin) => bin.name === updateBin) : bins.filter((bin) => bin.name.endsWith('-update'))
  const advance = designSystem
    ? { kind: 'transaction', module: ADVANCE_MODULE }
    : updateBins.length === 1
      ? { kind: 'update-bin', package: updateBins[0].owner.name, bin: updateBins[0].name }
      : {
          kind: 'missing',
          reason: `${init.owner.name} 沒有可用的升級程式:候選裡${updateBin ? `沒有 bin「${updateBin}」` : `名字以 -update 結尾的 bin 有 ${updateBins.length} 個(${updateBins.map((bin) => bin.name).join(', ') || '無'})`},` +
            '新版自帶的升級程式升不到下一版(前進,0.1.0-beta.166 起)。補法:套件 package.json 的 bin 留唯一一個名字以 -update 結尾的指令' +
            '(在專案根目錄、不帶參數執行,把專案升到這個套件的版本;同 --previous 升級回合用的那一支),或以 --update-bin=<名> 指定 —— ' +
            'docs/04-ds-upgrade.md「What your package needs」',
        }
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
    advance: Object.freeze(advance),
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
 * 封閉格(http-closed)每一回合逐項各一個斷言(協調者 2026-12-14,TT);失敗訊息指名是哪一項。第 4 項只在升級回合。
 */
export const CLOSED_NETWORK_ITEMS = Object.freeze({
  1: 'setup:all 成功',
  2: 'governance:check 成功',
  3: 'provider CLI 安裝走封閉網路那條路',
  4: '升級成功(設計系統 = BL-516 npm 簽章車道;產品 = 它的更新指令)',
  5: `印出 Playwright 提醒 ${PLAYWRIGHT_BROWSER_NOTICE_CODE},而且 setup:all 沒有因此失敗`,
})

// 安裝格的成功只代表按該環境的契約跑完。另報實際量測範圍，不改消費端結束碼或新增發版門檻。
export function consumerA11yCoverage({ status, output }, starterMenus = []) {
  const text = String(output ?? '')
  if (status !== 0 || text.includes('INSTRUMENT-FAIL')) return 'unconfirmed'
  const browser = /^  瀏覽器:.+/m.test(text)
  const geometry = text.match(/^  UI 幾何量到:.+/gm)?.length ?? 0
  const staticOnly = /^✅ \d+ static a11y rules pass in /m.test(text)
  if (text.includes(`${DECLARED_UNMEASURED_MARKER}audit:a11y 的瀏覽器量測`)) {
    return staticOnly && !browser && !geometry ? 'static-only' : 'unconfirmed'
  }
  // 只核對這次驗收自己放進去的選單。入口頁成功或同一筆印兩次都不能補足缺項。
  if (starterMenus.length) {
    const lines = new Set(text.split(/\r?\n/))
    if (/^  提示 入口原視窗有 [1-9]\d* 個浮層觸發器未列為第一步/m.test(text)
      || starterMenus.some(({ id, role, name }) => !lines.has(`  狀態 ${id} (${role} ${name})：axe 與 UI 幾何已量測，0 條違規`))) return 'unconfirmed'
  }
  const apps = text.match(/^Apps to audit: (.+)$/m)?.[1].split(', ')
  const completed = /^⚠️ Browser checks complete, manual review pending(?: |$)/m.test(text)
    || /^✅ (?:All (?:apps|\d+ web app\(s\)) pass WCAG |No WCAG .*recordedA11yDebt=)/m.test(text)
  return browser && !staticOnly && completed && geometry === apps?.length ? 'browser' : 'unconfirmed'
}

/** 封閉格 a11y 沒開瀏覽器時(這台沒有 Chrome / Edge、audit:a11y 印了「沒量到」),結果摘要列的那一行(TT 六條第 ⑥ 條;一般網路那一格照跑)。 */
export const A11Y_NOT_RUN_LINE = '這一格的 audit:a11y 沒開瀏覽器(原因:宣告 closedNetwork、封閉網路下載不到 Playwright 瀏覽器;只量靜態規則,瀏覽器量測在一般網路那一格跑)'

/** 封閉格用這台裝好的 Chrome / Edge 量到時,結果摘要列的那一行(BL-738)。 */
export const a11ySystemBrowserLine = (label) => `這一格的 audit:a11y 用這台裝好的 ${label} 量(封閉網路下載不到鎖定版 Chromium;axe 與 DS UI 幾何都量了)`

/**
 * 封閉格 audit:a11y 那一步的判定(BL-738;2026-12-19)。摘要那一行照**輸出裡實際發生的**寫,不從「宣告了 closedNetwork」推斷(M37:
 * 794ff5b10 的 CI 摘要印「沒開瀏覽器」,同一份輸出卻是開了 Chrome、頁面空白的 INSTRUMENT-FAIL)。
 * hostSystemBrowser = 主機上 findSystemChromium 的回傳(消費端各步在同一台、同一個使用者、同一個檔案系統跑,看到的 Chrome / Edge 相同):
 *   有 → 這一格就是「鎖定版缺席、用這台的 Chrome / Edge 量」的真機器量測:要結束碼 0、印「瀏覽器:這台裝好的 <名>」與「UI 幾何量到」;
 *        印了「沒量到」(對照頁開不出來)也算紅 —— 產品端宣告受限時照 BL-576 不擋,但這裡是 DS 證明那一路在標準機器上真的量得到的地方;
 *   沒有 → 要結束碼 0、印「沒量到:audit:a11y 的瀏覽器量測」那一行(BL-576;缺量不得被靜默)。
 * 回 { ok, summary, why }:summary 只在 ok 時有(結果摘要列);why 是紅的原因(不含輸出尾巴,呼叫端自己附)。
 */
export function judgeClosedCellA11y({ status, output, hostSystemBrowser = null }) {
  const text = String(output ?? '')
  const unmeasured = text.includes(`${DECLARED_UNMEASURED_MARKER}audit:a11y 的瀏覽器量測`)
  if (hostSystemBrowser) {
    const label = hostSystemBrowser.label
    const used = text.includes(`瀏覽器:這台裝好的 ${label}`)
    const geometry = text.includes('UI 幾何量到')
    if (status === 0 && used && geometry && !unmeasured) return { ok: true, summary: a11ySystemBrowserLine(label), why: null }
    const control = text.split('\n').find((line) => line.startsWith(`對照頁:這台裝好的 ${label}`))
    const why = status !== 0
      ? `結束碼 ${status}(這台有 ${label},封閉格要用它量到;INSTRUMENT-FAIL 是儀器失效,不是天生受限)`
      : unmeasured
        ? `結束碼 0 但印了「沒量到」—— 這台有 ${label},封閉格要用它量到${control ? `(${control.trim()})` : ''}`
        : `結束碼 0 卻沒有印${used ? '' : `「瀏覽器:這台裝好的 ${label}」`}${!used && !geometry ? '與' : ''}${geometry ? '' : '「UI 幾何量到」'}(這台有 ${label},封閉格要用它量到)`
    return { ok: false, summary: null, why }
  }
  if (status === 0 && unmeasured) return { ok: true, summary: A11Y_NOT_RUN_LINE, why: null }
  return {
    ok: false,
    summary: null,
    why: status === 0
      ? '這台沒有 Chrome / Edge,結束碼 0 卻沒有印「沒量到」那一行(缺量被靜默)'
      : `這台沒有 Chrome / Edge,結束碼 ${status}(天生受限的環境不得因缺瀏覽器擋下)`,
  }
}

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

/** ciScope = 'install-a11y' 的格不跑的步驟,記在計畫裡的原因(BL-525 第 3 點)。 */
export const SCOPE_SKIP_REASON = '這一格只驗安裝與 audit:a11y(含 a11y 要量的 build);typecheck / build / Storybook 等其餘步驟在完全斷網那一格(http-closed)跑一次(BL-525)'
/** 封閉格不照 CI 那一步跑 audit:a11y 的原因:下載不到瀏覽器(BL-021 由 setup:all 印 GOV-PLAYWRIGHT-NOTICE),瀏覽器量測在一般網路那一格跑;建置之後另照宣告受限的跑法跑一次。 */
export const CLOSED_A11Y_SKIP_REASON = '封閉網路下載不到 Playwright 瀏覽器:用鎖定版量的 audit:a11y 在一般網路那一格(https-open)跑(BL-525);這一格在建置之後照宣告受限的跑法跑一次(這台有 Chrome / Edge 就要用它量到,沒有就只量靜態規則;BL-576 / BL-738)'

/**
 * package.json 的一個 script 是不是只由 `npm run <script>` 以 ` && ` 串起來(BL-576 第 9 點 (a):範本的 verify:consumer =
 * governance:check && typecheck && lint:imports && build && audit:a11y)。是 → 回那串 script 名(照順序);不是(含其他指令、
 * 管線、|| 等)→ null(呼叫端照原樣當一步跑,不猜它裡面做什麼)。只展開一層:被串的 script 自己不再展開。
 */
export function npmRunChain(packageScripts, name) {
  const body = packageScripts && typeof packageScripts === 'object' ? packageScripts[name] : undefined
  if (typeof body !== 'string' || !body.includes('&&')) return null
  const parts = body.split('&&').map((part) => part.trim())
  const names = []
  for (const part of parts) {
    const match = /^npm run (?:--silent )?([A-Za-z0-9:._-]+)$/.exec(part)
    if (!match || match[1] === name) return null
    names.push(match[1])
  }
  return Object.freeze(names)
}

/**
 * 地端 GitLab 的 .gitlab-ci.yml(BL-576 第 5 點)→ { job, image, steps }:只認範本那個形狀的子集,讀不懂一律丟錯(呼叫端判紅,不默默少跑):
 *   最上層恰好一個 job(GitLab 的保留鍵 default / include / stages / variables / workflow / image / services / cache / before_script /
 *   after_script 以外、不以 . 開頭的鍵);job 底下只有 image(一行)與 script(`- 指令` 一行一個);其他鍵(rules、before_script、
 *   variables、services 等會改變執行方式的)→ 丟錯。steps 與 readCiWorkflowSteps 同形狀([{ name, run }]),交給 planCiSteps。
 */
export function readGitlabCiJob(text) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n')
  const meaningful = (line) => line.trim() !== '' && !line.trimStart().startsWith('#')
  const RESERVED = new Set(['default', 'include', 'stages', 'variables', 'workflow', 'image', 'services', 'cache', 'before_script', 'after_script'])
  const top = lines.map((line, index) => ({ line, index })).filter(({ line }) => meaningful(line) && !/^\s/.test(line))
  for (const { line } of top) {
    const key = /^([A-Za-z0-9_.-]+):/.exec(line)?.[1]
    if (!key) throw new Error(`${GITLAB_CI_FILE} 讀不懂這一行:${line.trim()}`)
    if (RESERVED.has(key)) throw new Error(`${GITLAB_CI_FILE} 最上層有 ${key}:(這裡重現不了它改變的執行方式,不能說跑的是同一組步驟)`)
  }
  const jobs = top.filter(({ line }) => !line.startsWith('.'))
  if (jobs.length !== 1) throw new Error(`${GITLAB_CI_FILE} 的 job 要恰好一個(實際 ${jobs.length} 個)`)
  const job = /^([A-Za-z0-9_-]+):\s*$/.exec(jobs[0].line.trim())?.[1]
  if (!job) throw new Error(`讀不懂 job 標頭:${jobs[0].line.trim()}`)
  const next = top.find(({ index }) => index > jobs[0].index)
  const body = lines.slice(jobs[0].index + 1, next ? next.index : lines.length).filter(meaningful)
  let image = null
  const steps = []
  let inScript = false
  let keyIndent = null
  for (const raw of body) {
    const indent = raw.length - raw.trimStart().length
    const text = raw.trim().replace(/\s+#.*$/, '')
    if (keyIndent === null) keyIndent = indent
    if (indent === keyIndent) {
      const pair = /^([A-Za-z0-9_-]+):(?:\s+(.*))?$/.exec(text)
      if (!pair) throw new Error(`${GITLAB_CI_FILE} job ${job} 讀不懂這一行:${text}`)
      if (pair[1] === 'image') { image = String(pair[2] ?? '').replace(/^(['"])(.*)\1$/, '$2'); inScript = false; continue }
      if (pair[1] === 'script') { if (pair[2]) throw new Error('script: 要寫成縮排的 - 清單'); inScript = true; continue }
      throw new Error(`${GITLAB_CI_FILE} job ${job} 有 ${pair[1]}:(這裡重現不了它改變的執行方式,不能說跑的是同一組步驟)`)
    }
    if (!inScript || indent <= keyIndent || !text.startsWith('- ')) throw new Error(`${GITLAB_CI_FILE} job ${job} 讀不懂這一行:${text}`)
    steps.push(Object.freeze({ name: null, run: text.slice(2).trim().replace(/^(['"])(.*)\1$/, '$2') }))
  }
  if (!image) throw new Error(`${GITLAB_CI_FILE} job ${job} 沒有 image`)
  if (!steps.length) throw new Error(`${GITLAB_CI_FILE} job ${job} 的 script 是空的`)
  return Object.freeze({ job, image, steps: Object.freeze(steps) })
}

/**
 * .gitlab-ci.yml 的 image 用哪一版 Node(BL-576):範本寫 `node:${NODE_VERSION}`(GitLab CI/CD 變數 = scripts/.node-version 那一版,
 * 同範本 netlify.toml 的作法;前面可以接內部 registry 的路徑)→ 回 { source, version } 讀 scripts/.node-version;
 * image 寫死版號 → 丟錯(升級只更新 scripts/.node-version,寫死的那一份會漂;node-version-ssot-invariant.mjs 同一條)。
 */
export function gitlabNodeVersion(image, readFile) {
  if (!/(?:^|\/)node:\$(?:\{NODE_VERSION\}|NODE_VERSION)$/.test(String(image ?? ''))) {
    throw new Error(`${GITLAB_CI_FILE} 的 image 要是 node:\${NODE_VERSION}(CI/CD 變數 = scripts/.node-version),實際 ${image}`)
  }
  let content
  try { content = readFile('scripts/.node-version') } catch (error) { throw new Error(`讀不到 scripts/.node-version:${error.message}`) }
  const version = String(content).trim().replace(/^v/, '')
  if (!/^\d+(?:\.\d+){0,2}$/.test(version)) throw new Error(`scripts/.node-version 的內容不是版號:${String(content).trim().slice(0, 40)}`)
  return Object.freeze({ source: 'scripts/.node-version(.gitlab-ci.yml image node:${NODE_VERSION})', version })
}

/** 計畫裡的檢查(安裝與裝瀏覽器以外的 npm run,照順序)—— GitHub 與 GitLab 兩份設定要是同一串(BL-576 第 5 點「同一串指令」)。 */
export function verifyChecksOf(plan) {
  return plan.filter((step) => step.kind !== 'install' && step.kind !== 'browser-install').map((step) => step.label)
}

/**
 * workflow 步驟 → 本回合要跑的指令。每一行 run 只認這幾種(其他 → 丟錯,呼叫端判紅並指名那一行):
 *   `npm ci …`                              → `npm run setup:all`(install):產品 repo 在鏡像後面的安裝入口(init 印的「下一步」);
 *                                              它自己跑鎖定的 npm ci,另加簽章、弱點與治理檢查 —— 比 CI 那一行嚴,不是放寬
 *   `npm run <script>`                      → 照跑;script = audit:a11y 另標 a11y
 *   `npx --no-install playwright install …` → browser-install:一般網路照跑;宣告封閉網路的回合跳過(瀏覽器照 BL-021 由 setup:all 處理,
 *                                              裝不到時印 GOV-PLAYWRIGHT-NOTICE)
 * a11y:一般網路照跑、失敗就紅;宣告封閉網路的回合不照 CI 那一步跑(CLOSED_A11Y_SKIP_REASON;setup:all 印 GOV-PLAYWRIGHT-NOTICE 由封閉項目 5 斷言),
 *       由 registry-install-runner 在建置之後照宣告受限的跑法另跑一次,照 judgeClosedCellA11y 判(BL-576 / BL-738):
 *       主機有 Google Chrome / Microsoft Edge → 要用它量到(結束碼 0、印「瀏覽器:這台裝好的 …」與「UI 幾何量到」);
 *       沒有 → 要結束碼 0、印「沒量到」(只量靜態規則)。
 * scope(模式的 ciScope;BL-525 第 3 點,每種網路形狀只驗安裝 / 升級,建置類只在完全斷網那一格跑一次):
 *   'all'          = 上面全部照跑(封閉格);
 *   'install-a11y' = 只跑 install、governance:check、browser-install、a11y,以及 a11y 要量的 `npm run build`(範本 audit:a11y 量 apps/*\/dist;
 *                    CI 沒有 a11y 就連 build 也不跑);其餘步驟標 skip(SCOPE_SKIP_REASON)。
 * install 必須恰好一個、而且在所有 npm run 之前(順序照 workflow);CI 一定要有 npm run build(它在封閉格跑)。
 */
export function planCiSteps(steps, { closedNetwork, scope = 'all', packageScripts = null }) {
  if (!['all', 'install-a11y'].includes(scope)) throw new Error(`不認得的 CI 範圍 ${scope}`)
  const plan = []
  // BL-576 第 9 點 (a):`npm run verify:consumer` 這類只由 npm run 串成的 script,照那個 repo 自己 package.json 的定義逐項展開
  //(npmRunChain),讓 a11y 照模式跳過、governance:check 照收據不重跑;source 記成「CI 的那一行 → script 名」
  const expanded = []
  for (const step of steps) {
    if (step.uses !== undefined) { expanded.push(step); continue }
    const lines = String(step.run).split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
    for (const line of lines) {
      const chain = /^npm run (?:--silent )?([A-Za-z0-9:._-]+)$/.exec(line) ? npmRunChain(packageScripts, /([A-Za-z0-9:._-]+)$/.exec(line)[1]) : null
      if (chain) for (const name of chain) expanded.push({ run: `npm run ${name}`, via: line })
      else expanded.push({ run: line })
    }
  }
  steps = expanded
  for (const step of steps) {
    if (step.uses !== undefined) continue
    const commands = String(step.run).split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
    for (const command of commands) {
      const via = step.via ? `${step.via} → ` : ''
      let match
      if (/^npm ci(?:\s|$)/.test(command)) {
        plan.push(Object.freeze({ kind: 'install', label: 'npm run setup:all', source: via + command, args: ['run', 'setup:all'], mustPass: true }))
      } else if ((match = /^npm run (?:--silent )?([A-Za-z0-9:._-]+)$/.exec(command))) {
        const script = match[1]
        if (script === 'setup:all') {
          plan.push(Object.freeze({ kind: 'install', label: 'npm run setup:all', source: via + command, args: ['run', 'setup:all'], mustPass: true }))
        } else if (script === 'audit:a11y') {
          // 封閉網路:鎖定版瀏覽器下載不到 → CI 的這一步標 skip,建置之後另跑一次(registry-install-runner.mjs;判定 judgeClosedCellA11y,摘要照實際輸出寫);鎖定版量的 a11y 在一般網路那一格跑、失敗就紅
          plan.push(Object.freeze({ kind: 'a11y', label: `npm run ${script}`, source: via + command, args: ['run', script], mustPass: true, ...(closedNetwork ? { skip: CLOSED_A11Y_SKIP_REASON } : {}) }))
        } else {
          plan.push(Object.freeze({ kind: 'npm-run', label: `npm run ${script}`, source: via + command, args: ['run', script], mustPass: true }))
        }
      } else if (/^npx --no-install playwright install(?: --with-deps)?(?: chromium)?$/.test(command)) {
        plan.push(Object.freeze({ kind: 'browser-install', label: command, source: via + command, npx: true, mustPass: true, ...(closedNetwork ? { skip: '封閉網路:瀏覽器照 BL-021 由 setup:all 處理' } : {}) }))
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
  if (scope === 'all') return Object.freeze(plan)
  const runsA11y = plan.some((item) => item.kind === 'a11y' && !item.skip)
  const kept = (item) => item.kind === 'install' || item.kind === 'browser-install' || item.kind === 'a11y'
    || item.label === 'npm run governance:check' || (runsA11y && item.label === 'npm run build')
  return Object.freeze(plan.map((item) => (kept(item) || item.skip ? item : Object.freeze({ ...item, skip: SCOPE_SKIP_REASON }))))
}

// ─────────────────────────────────────────────────────────────────────────────
// governance:check 不重跑(BL-541 第 6 點)
// ─────────────────────────────────────────────────────────────────────────────

/** 消費端 package.json 的 governance:check(範本與產品同一行;已裝的那支 checker、--repo . --hooks-off)。 */
export const CONSUMER_GOVERNANCE_CHECK_SCRIPT = 'node node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs --repo . --hooks-off'
/** 消費端的角色 setup(scripts/setup-workspace.mjs ROLE_SETUPS 裡 hookSetup: false 那一支):它在 :587 以同一支已裝的 checker 跑 --repo <root> --hooks-off。 */
export const CONSUMER_GOVERNANCE_SETUP_SCRIPT = 'node scripts/setup-governance.mjs'
/**
 * setup-governance.mjs 完整 setup 印的收據(0.1.0-beta.166 起):完成行之後緊接兩行 ——
 *   steps=<逗號分隔>                       已跑完的步驟(installed-hooks-off-check = 已裝的 checker --repo <root> --hooks-off 結束碼 0);
 *   worktree=<sha256> index=<sha256>       checker 跑的那棵 git 看得到的樹(captureGitVisibleWorktree 的 digest 與 indexSha256;
 *                                          setup-governance 在 checker 跑完後斷言樹沒變,所以這就是 checker 驗過的那棵)。
 */
const SETUP_RECEIPT = /✅ provider-neutral governance setup verified:[^\n]*\nsteps=([a-z0-9,-]+)\nworktree=([0-9a-f]{64}) index=([0-9a-f]{64})/

/**
 * governance:check 那一步要不要再跑(BL-541 第 6 點;要保證的性質 =「同一支 checker、同樣參數、在同一棵 git 看得到的樹上已經過了」,不是角色名):
 *   setup:all 結束碼 0、印 scope=local-bootstrap、setup-governance 的收據 steps 含 installed-hooks-off-check,
 *   package.json 的 setup:governance 是消費端那一支、governance:check 是消費端那一行(兩邊跑的是 node_modules 裡同一支 checker、--hooks-off;
 *   setup-governance 從 node_modules 物化同一份 checker 再跑),而且收據印的那棵樹(checker 驗過的)= 現在 git 看得到的工作樹
 *   (worktree-fingerprint.mjs captureGitVisibleWorktree:檔案內容 + index)
 *   → verified: true(不再跑一次,第 2 項記「已由 setup:all 驗過」並附 evidence)。任一不成立 → verified: false 並列出原因(照跑)。
 * 設計系統 repo 自己不走這裡:它的 setup:all 跑 setup-authority-governance.mjs、governance:check 跑 governance-build-graph.mjs,
 * package.json 兩行都對不上上面兩個常數。共用驗證兩種角色(設計系統建出的範本專案、產品)建出來的 repo 都是消費端這兩行。
 */
export function governanceCheckAlreadyVerified({ setupStatus, setupOutput, packageJson, worktreeNow }) {
  const reasons = []
  const output = String(setupOutput ?? '')
  const receipt = SETUP_RECEIPT.exec(output)
  const steps = receipt ? receipt[1].split(',') : []
  if (setupStatus !== 0) reasons.push(`setup:all 結束碼 ${setupStatus}`)
  if (!output.includes('scope=local-bootstrap')) reasons.push('setup:all 沒有印 scope=local-bootstrap')
  if (!receipt) reasons.push('setup:all 輸出沒有 setup-governance 的收據(完成行之後的 steps= 與 worktree= 兩行;0.1.0-beta.166 以前的 setup-governance.mjs 不印)')
  else if (!steps.includes('installed-hooks-off-check')) reasons.push(`收據 steps 沒有 installed-hooks-off-check(實際:${steps.join(',')})`)
  if (packageJson?.scripts?.['setup:governance'] !== CONSUMER_GOVERNANCE_SETUP_SCRIPT) reasons.push(`package.json 的 setup:governance 不是 ${CONSUMER_GOVERNANCE_SETUP_SCRIPT}(不是同一支 checker)`)
  if (packageJson?.scripts?.['governance:check'] !== CONSUMER_GOVERNANCE_CHECK_SCRIPT) reasons.push(`package.json 的 governance:check 不是 ${CONSUMER_GOVERNANCE_CHECK_SCRIPT}(不是同一支 checker 或參數不同)`)
  if (receipt) {
    if (worktreeNow?.kind !== 'git-visible-worktree-fingerprint') reasons.push('量不到現在 git 看得到的工作樹')
    else if (receipt[2] !== worktreeNow.digest || receipt[3] !== worktreeNow.indexSha256) reasons.push('checker 驗過的那棵樹(收據的 worktree=)與現在 git 看得到的工作樹(或 index)不同')
  }
  const evidence = receipt ? receipt[0] : null
  return Object.freeze({ verified: reasons.length === 0, reasons: Object.freeze(reasons), evidence })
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
 * (0.1.0-beta.164 的 official 參數 —— hosts 把 registry.npmjs.org 指到主機端、nat 轉 443 —— 隨 official-direct 在 0.1.0-beta.166 退場。)
 */
export function isolationPlan({ index, tag }) {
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
    hostsFile: '127.0.0.1 localhost\n::1 localhost ip6-localhost\n',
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

/** 憑證 SAN:本機與每個模式的主機端位址(https 鏡像聽在其中一個)。0.1.0-beta.166 起不再含 registry.npmjs.org(鏡像假扮官方的 official 模式退場)。 */
export function leafCertificateExtensions(modes) {
  const ips = ['127.0.0.1', ...modes.map((mode) => `10.231.${mode.index}.1`)]
  const names = ['localhost']
  return [
    'basicConstraints=critical,CA:FALSE',
    'keyUsage=critical,digitalSignature,keyEncipherment',
    'extendedKeyUsage=serverAuth',
    `subjectAltName=${[...new Set(ips)].map((ip) => `IP:${ip}`).join(',')},${names.map((name) => `DNS:${name}`).join(',')}`,
    '',
  ].join('\n')
}

/**
 * 隔離探針(不吃 HTTPS_PROXY 的原始 net.connect):argv[1] = JSON 的 [{ label, host, port }],每個目標連一次、5 秒逾時,TCP 連上 = ok。
 * 回 [{ label, ok, error }]。這就是「不理 proxy 的程式」的代表 —— 命名空間裡它連得出去,就是隔離不成立。
 * 不 import 任何東西、不碰外層變數(net 由呼叫端傳入):CONNECT_PROBE_SOURCE 是它自己的原始碼,命名空間裡以 `node -e` 跑同一份;
 * 測試在本行程直接呼叫它,量的是同一段程式。(經代理送 CONNECT 的那一種隨 official-proxy 在 0.1.0-beta.166 退場。)
 */
export async function connectProbe(targets, net) {
  const one = (t) => new Promise((done) => {
    const socket = net.connect({ host: t.host, port: t.port })
    let settled = false
    const finish = (result) => { if (settled) return; settled = true; socket.destroy(); done({ label: t.label, error: null, ...result }) }
    socket.setTimeout(5000, () => finish({ ok: false, error: 'ETIMEDOUT' }))
    socket.once('error', (error) => finish({ ok: false, error: String(error.code || error.message) }))
    socket.once('connect', () => finish({ ok: true }))
  })
  return Promise.all(targets.map(one))
}

/** 子行程跑的探針:`node -e CONNECT_PROBE_SOURCE '<targets JSON>'`,印一行 JSON。內容 = connectProbe 的原始碼(同一份,不另寫)。 */
export const CONNECT_PROBE_SOURCE = `(${connectProbe.toString()})(JSON.parse(process.argv[1]), require('node:net')).then((results) => console.log(JSON.stringify(results)))`

/**
 * 封閉格必須證明連不到的三台(協調者 2026-12-14,TT):GitHub(Release BOM / 原始碼)、Sigstore 信任根(來源證明)、Playwright 瀏覽器 CDN。
 * 每台各量兩條路:主機先解析好的 IP:443、以名字連(命名空間的 DNS 必須失敗);另量 registry.npmjs.org:443 直連(只連得到鏡像)。
 */
export const BLOCKED_HOSTS = Object.freeze([
  Object.freeze({ id: 'github', host: 'github.com' }),
  Object.freeze({ id: 'sigstore', host: 'tuf-repo-cdn.sigstore.dev' }),
  Object.freeze({ id: 'playwright', host: 'cdn.playwright.dev' }),
])

/** addresses = { github: ip, sigstore: ip, playwright: ip }(主機端先解析)。inside = 命名空間裡量的目標;host = 主機端證明探針看得到網路的那一台。 */
export function isolationProbeTargets({ addresses }) {
  const missing = BLOCKED_HOSTS.filter((item) => !addresses?.[item.id])
  if (missing.length) instrument(`探針目標要主機先解析好的 ${missing.map((item) => item.host).join(' / ')} IP`)
  const inside = [
    ...BLOCKED_HOSTS.flatMap((item) => [
      { label: `${item.id}-ip`, host: addresses[item.id], port: 443 },
      { label: `${item.id}-name`, host: item.host, port: 443 },
    ]),
    { label: 'official-registry', host: 'registry.npmjs.org', port: 443 },
  ]
  return Object.freeze({ inside: Object.freeze(inside), host: Object.freeze([{ label: 'github-ip', host: addresses.github, port: 443 }]) })
}

/** 命名空間裡必須連不到的探針標籤:三台各以 IP 與以名字連,外加 registry.npmjs.org 直連(只連得到鏡像)。 */
export const MUST_FAIL_PROBE_LABELS = Object.freeze([...BLOCKED_HOSTS.flatMap((item) => [`${item.id}-ip`, `${item.id}-name`]), 'official-registry'])

/**
 * 隔離對照組的判定(BL-516 第 7、8 點):
 *   主機端:同一支探針連 github.com(先在主機解析好的 IP:443)必須連得上 —— 證明探針看得到網路,否則「命名空間裡連不上」不算證據;
 *   命名空間裡:MUST_FAIL_PROBE_LABELS 全部必須失敗(BLOCKED_HOSTS 三台的 IP:443 與名字、registry.npmjs.org 直連)。
 * inside / host = 探針輸出(陣列)。回 { ok, problems: [...] };量不到(輸出讀不懂、少一格)也算 problem。
 * (0.1.0-beta.164 的 egress direct / proxy 兩種判法隨 official-direct / official-proxy 在 0.1.0-beta.166 退場。)
 */
export function judgeIsolationProbes({ inside, host }) {
  const problems = []
  const pick = (list, label) => (Array.isArray(list) ? list.find((item) => item?.label === label) : null)
  const hostGithub = pick(host, 'github-ip')
  if (!hostGithub) problems.push('主機端探針沒有輸出(量不到)')
  else if (!hostGithub.ok) problems.push(`主機端連 github.com 連不上(${hostGithub.error}):探針看不到網路,命名空間裡連不上不能當證據`)
  for (const label of MUST_FAIL_PROBE_LABELS) {
    const result = pick(inside, label)
    if (!result) problems.push(`命名空間探針沒有 ${label} 的結果(量不到)`)
    else if (result.ok) problems.push(`命名空間裡不理 proxy 的連線連上了 ${label}:隔離不成立`)
  }
  return Object.freeze({ ok: problems.length === 0, problems: Object.freeze(problems) })
}

/**
 * 隔離對照組的反面(BL-541 第 5 點「讓命名空間連得到外網要紅」):把命名空間那一組目標改在主機端(連得到外網)跑,
 * 交給同一支 judgeIsolationProbes,必須判不成立、而且逐一指名每一個該連不到的標籤。回沒被指名的標籤(空陣列 = 反面成立);
 * 不是陣列 = 讀不到判定(呼叫端判儀器失效)。
 */
export function unnamedInReverseIsolation(verdict) {
  if (!verdict || !Array.isArray(verdict.problems)) return null
  return MUST_FAIL_PROBE_LABELS.filter((label) => !verdict.problems.some((problem) => problem.includes(`連上了 ${label}:`)))
}

/**
 * 主機端(連得到外網)那兩趟用:要證明的是「這條路連得到」,連上一次就成立;外面的站偶爾慢過探針的 5 秒
 *(CI run 51012103424:同一趟 playwright-ip 連上、playwright-name 逾時 → 整格判儀器失效),所以沒連上的再量,最多 attempts 次。
 * 每次都連不上 = 照樣沒連上。**命名空間那一面不准用**:那一面要證明的是連不到,只量一次。
 * probeOnce(targets) = 跑一次探針,回結果陣列;讀不懂回 null → 這裡也回 null(呼叫端判量不到)。
 */
export function probeReachable(probeOnce, targets, attempts = 3) {
  const best = new Map()
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const pending = targets.filter((target) => !best.get(target.label)?.ok)
    if (!pending.length) break
    const results = probeOnce(pending)
    if (!Array.isArray(results)) return null
    for (const result of results) best.set(result.label, result)
  }
  return targets.flatMap((target) => best.get(target.label) ?? [])
}

// ─────────────────────────────────────────────────────────────────────────────
// 一般網路那一格的對照組 (offline) 與各形狀裝出的內容
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 對照組 (offline)(BL-541 第 5 點「① 把網路關掉要紅」):同一個 init(npm exec,同一個 registry 網址)改在沒有任何外連的命名空間、全新 npm 快取裡跑,
 * 必須失敗,而且失敗的是連線(下列錯誤碼其一)—— 證明一般網路那一格的綠真的經過網路,不是快取或本機的東西撐起來的。
 */
export const OFFLINE_FAILURE = /\b(?:ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|ETIMEDOUT)\b/

/** 補完鎖檔後,原本已鎖的條目有沒有被動到(少了、版本或 integrity 變了);before / after = 鎖檔的 packages。回 [說明]。 */
export function movedLockEntries(before, after) {
  return Object.entries(before).filter(([path, entry]) => path && (!after[path] || after[path].version !== entry.version || after[path].integrity !== entry.integrity))
    .map(([path, entry]) => `${path} ${entry.version ?? '(連結)'} → ${after[path] ? after[path].version ?? '(連結)' : '沒了'}`)
}

/**
 * 各形狀裝出的套件內容一致(BL-525 第 3 點):建置類只在封閉格跑一次,另一格能沿用它的結論,前提是兩格裝進 node_modules 的被測套件是同一份位元組。
 * 共同基準 = 候選的位元組(發布前)/ npm 讀回的 integrity(發布後):每一格各自比 npm ci 實際裝的(node_modules/.package-lock.json)與基準,
 * 每格都等於同一個基準 = 各格彼此一致,不必把兩格的結果搬到同一個 job 比。
 * installed = 隱藏鎖檔的 packages;expected = [{ name, version, integrity, required }]。回 [問題字串]。
 * 沒裝的 required 照紅,唯一例外與 ③ 同一支判法(candidateLockRole 'init-only',BL-544):產品的 init 套件只複製檔案、建出的 repo
 * 沒宣告它,本來就不在 node_modules —— 它的位元組由 npm exec 那一次判(registry-install-runner.mjs assertLockThroughRegistry)。
 * kind / initPackage = planCandidates 的角色與 init 套件;lock = 建出 repo 的 package-lock.json;manifest = 它的 package.json。
 */
export function installedCandidateProblems({ installed, expected, kind = null, initPackage = null, lock = null, manifest = null }) {
  if (!installed || typeof installed !== 'object' || Array.isArray(installed)) instrument('讀不到 node_modules/.package-lock.json 的 packages(npm ci 實際裝了什麼)')
  const problems = []
  for (const item of expected || []) {
    const entry = installed[`node_modules/${item.name}`]
    if (!entry) {
      if (!item.required) continue
      if (candidateLockRole({ kind, initPackage, item, entry: lock?.packages?.[`node_modules/${item.name}`], manifest }) === 'init-only') continue
      problems.push(`npm ci 實際沒有裝 ${item.name}`)
      continue
    }
    if (entry.version !== item.version) problems.push(`npm ci 裝的 ${item.name} 是 ${entry.version},不是 ${item.version}`)
    else if (item.integrity && entry.integrity !== item.integrity) problems.push(`npm ci 裝的 ${item.name}@${item.version} integrity ≠ ${item.source ?? '基準'}(這一格裝進去的不是同一份位元組)`)
  }
  return problems
}

// ─────────────────────────────────────────────────────────────────────────────
// 依賴檢查對照組 (a):拿掉消費端副本裡現在放行的豁免列(與 --published 的 (f) 同一支選法)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 那一版消費端副本裡**現在放行**的豁免列 = exposure-0,以及有 user 原話、還沒到期的 accepted-risk(與 governance-dependency-bootstrap.mjs
 * judgeTarAdvisory 放行的兩種相同)。拿掉之後依賴檢查必須擋,而且指名的 not-in-allowlist 都在這些列裡。一列都沒有 = 做不出對照組(儀器失效)。
 * 沿革:0.1.0-beta.160 規格核對 N13(accepted-risk 全部到期那天副本一列都沒有 → 對照組做不出來、readback 永遠紅,所以 exposure-0 也算放行列)、
 * BL-194 第二步採「升版時把不再被報出的列移出清單」。原為發布後讀回自己跑的對照組 (f);0.1.0-beta.167 起只剩共用驗證的 (a)(BL-559)。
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

// 舊版少欄、封網略過(null)或不可能的數字都不是一般網路演練的證據。只讓已驗證的數字進摘要。
export function upgradeAuditSummary(result) {
  const { baseFindings, candidateFindings, candidateCritical } = result ?? {}
  if (![baseFindings, candidateFindings, candidateCritical].every((n) => Number.isSafeInteger(n) && n >= 0)
    || candidateCritical > candidateFindings) return null
  return `弱點套件 ${baseFindings} → ${candidateFindings}，候選 critical ${candidateCritical}`
}

/**
 * 設計系統升級 dry-run(一般網路那一格;出處驗證要已發布,發版前停在弱點差集)的結論:裝進去的必須是候選的位元組、差集跑完且候選沒有 critical。
 * result = reconstructExpectedUpgrade({ stopAfterDependencyAudit: true }) 的回傳;packed = 候選 [{ name, version, integrity }]。回 [問題字串]。
 */
export function upgradeDryRunProblems(result, { candidate, packed }) {
  if (!result || typeof result !== 'object') return ['升級 dry-run 沒有回傳結論']
  const problems = []
  const audit = upgradeAuditSummary(result)
  if (!audit) problems.push('升級 dry-run 缺少有效的雙邊弱點與候選 critical 計數')
  else if (result.candidateCritical) problems.push(`升級 dry-run ${audit}，無法通過安裝檢查`)
  if (result.dryRun !== 'dependency-audit') problems.push(`升級 dry-run 沒有停在差集那一步(dryRun=${JSON.stringify(result.dryRun)})`)
  if (result.version !== candidate) problems.push(`升級 dry-run 的目標版號 ${result.version} ≠ 候選 ${candidate}`)
  for (const name of REQUIRED_DESIGN_SYSTEM_PACKAGES) {
    const matches = Array.isArray(result.packages) ? result.packages.filter((item) => item?.name === name) : []
    const [installed] = matches
    if (matches.length > 1) problems.push(`升級 dry-run 的重建鎖檔重複列出 ${name}`)
    const expected = packed.find((item) => item.name === name)
    if (!installed) problems.push(`升級 dry-run 的重建鎖檔沒有 ${name}`)
    else if (!expected) problems.push(`打包結果沒有 ${name}`)
    else if (installed.version !== expected.version || installed.integrity !== expected.integrity) {
      problems.push(`升級 dry-run 裝進去的 ${name}@${installed.version}(${installed.integrity})不是本 commit 打包的位元組(${expected.integrity})`)
    }
  }
  return problems
}

/**
 * 宣告封閉網路的升級(只以 registry 簽章確認發布來源)寫下的出處,是不是這一份候選。
 * provenance = 升級交易回傳 / sync-all 報告裡的那一份;packed = 候選 [{ name, version, integrity }]。回 [問題字串]。
 */
export function closedUpgradeProvenanceProblems(provenance, { version, registry, keyid, packed }) {
  const problems = []
  if (provenance?.lane !== 'npm-registry-signature') problems.push(`升級出處不是 npm-registry-signature 車道:${JSON.stringify(provenance)}`)
  if (provenance?.registry !== registry) problems.push(`出處的 registry ${provenance?.registry} ≠ ${registry}`)
  if (JSON.stringify(provenance?.keyids) !== JSON.stringify([keyid])) problems.push(`出處的 keyids ${JSON.stringify(provenance?.keyids)} 不是鏡像替候選簽的那一把`)
  for (const name of REQUIRED_DESIGN_SYSTEM_PACKAGES) {
    const recorded = (provenance?.packages || []).find((item) => item?.name === name)
    const expected = packed.find((item) => item.name === name)
    if (recorded?.version !== version || !expected || recorded?.integrity !== expected.integrity) problems.push(`出處的 ${name} ${recorded?.version}(${recorded?.integrity})不是候選的位元組`)
  }
  return problems
}

/** 失敗的一步要印的:每一條失敗行與它底下的原因 + 最後 40 行。只印最後幾行時,標準錯誤裡的打包提醒會把真正的錯整段擠掉(產品 repo 發布後檢查,2026-12-31)。 */
/** 印出來的失敗行上限,不參與判定 @value-role: output-cap */
const EXCERPT_LINES = 240
export const failureExcerpt = (text) => summarizeOutput(text, { tailLines: 40, maxLines: EXCERPT_LINES }).lines.join('\n')

/**
 * 上一版建的產品跑它自己的 `npm run sync-all -- --apply --to <候選> --json`(BL-1508)的結論。
 * step = 那一步的 { status, stdout, output };紅的時候帶出 sync-all 自己指名的擋下原因。回 [問題字串]。
 */
export function productUpgradeProblems(step, { from, ...expected }) {
  const command = `${from} 建的產品自己的 npm run sync-all -- --apply --to ${expected.version}`
  let report = null
  try { report = JSON.parse(step.stdout) } catch { report = null }
  if (step.status !== 0 || report?.ready !== true) {
    const reasons = (report?.diagnostics ?? []).filter((item) => item?.severity === 'BLOCKER').map((item) => `${item.ruleId} ${item.message}`)
    return [`${command} 沒有升上去(結束碼 ${step.status}):${reasons.join(';') || failureExcerpt(step.output)}`]
  }
  return closedUpgradeProvenanceProblems(report.provenance, expected).map((problem) => `${command}:${problem}`)
}

/**
 * 鎖檔換成「經公司鏡像產生」的樣子:官方 registry 的下載網址改記鏡像的,版本與 integrity 不動。
 * 範本附的鎖檔記的是官方網址;公司裡重產過鎖檔、或經鏡像換過 npm 的產品,記的是鏡像網址 —— 只有這種鎖檔踩得到「某一份副本漏帶鏡像設定」(BL-217)。
 * 回 { lock, moved }(新物件、改了幾筆)。
 */
export function lockRecordedThroughMirror(lock, registry) {
  let moved = 0
  const packages = Object.fromEntries(Object.entries(lock.packages).map(([path, entry]) => {
    if (!entry.resolved?.startsWith(CANONICAL_NPM_REGISTRY)) return [path, entry]
    moved += 1
    return [path, { ...entry, resolved: `${registry}${entry.resolved.slice(CANONICAL_NPM_REGISTRY.length)}` }]
  }))
  return { lock: { ...lock, packages }, moved }
}

const PINNED_KEYS_ANCHOR = 'export const PINNED_NPM_REGISTRY_KEYS = Object.freeze([\n'
/** 測試產品的公鑰清單加上替未發布候選簽章的測試金鑰。官方那幾把照留;清單的寫法對不上 = 儀器失效(加不進去就不能說驗過)。 */
export function trustRegistryTestKey(source, key) {
  if (source.split(PINNED_KEYS_ANCHOR).length !== 2) instrument('上一版產品的 scripts/verify-upgrade-provenance.mjs 找不到唯一的 PINNED_NPM_REGISTRY_KEYS 清單,加不進測試金鑰')
  return source.replace(PINNED_KEYS_ANCHOR, () => `${PINNED_KEYS_ANCHOR}  Object.freeze(${JSON.stringify(key)}),\n`)
}

/** 升級回合的 base 不代修的直接相依:設計系統兩個套件跟著升級交易走;npm 是治理認證的執行版本,也只隨設計系統升級換。 */
export const UPGRADE_BASE_NOT_REMEDIATED = Object.freeze([...REQUIRED_DESIGN_SYSTEM_PACKAGES, 'npm'])

/**
 * 升級回合的 base 先做產品自己該做的相依修補(0.1.0-beta.168):上一版範本釘的相依事後公布 critical
 *(例:範本釘 vite 6.4.5,之後公布 https://github.com/advisories/GHSA-p4f5-76q4-ffq7),真的產品不升級設計系統也得自己升 ——
 * setup 的弱點稽核對產品自己的樹遇到 critical 照擋(governance-dependency-bootstrap.mjs「專案自己的樹(根節點)、critical」照舊紅),
 * 那一版的升級說明(ds-changes.json)也寫明要產品自己升。不先修,升級後的 CI 紅的是 base 的舊相依、不是候選。
 * report = base 的 `npm audit --json`(auditReportVersion 2);manifests = { <位置>: package.json },位置 '' = 根目錄、其餘 = workspace 路徑
 *(上一版範本是 workspace:根目錄與 apps/template 都直接釘 vite,只升一處會留下另一處的舊版,稽核照紅)。
 * 只修同時符合的:critical、產品自己的直接相依(isDirect、有宣告它的位置、節點只在 node_modules/<名字> 或 <宣告它的 workspace>/node_modules/<名字>、
 * 每個宣告處寫的都是一般版號範圍)、不在 UPGRADE_BASE_NOT_REMEDIATED 也不是這次驗的候選套件(candidates;修法若就是候選版,先升 = 升級回合空轉)、
 * npm 給得出不跨大版的修法。
 * 間接套件(BL-618;例:vite 底下的 esbuild)分三種:修法在宣告範圍內(fixAvailable true)、而且每個節點都是產品自己的相依帶進來的
 * (lock = base 的 package-lock.json,從根目錄與各 workspace 的直接相依往下走,不走候選、設計系統與 npm)→ 照產品自己會跑的 npm update <名字> 修;
 * 修法是升產品自己的某個直接相依 → 由那一個的修法一起修,left 點名是哪一個;只由設計系統或候選帶進來 → 不代修,升級後的版本要自己帶修好的。
 * 跨大版一律不代修、也不改判成「上一版的已知通報」:產品升級說明寫的就是交升級後的 CI 照舊判(範本 docs/04-ds-upgrade.md「What it verifies」),
 * setup 對 critical 的政策不放寬 —— 那一版要在升級說明教產品怎麼改。其餘列進 left 附原因,交升級後的 CI 照舊判(不放寬)。
 * 回 { fixes: [{ name, version(null = 修法在宣告範圍內,用 npm update), targets: [{ location, dev }] }], left: [{ name, reason }] }。
 */
function nodesCarriedByProduct(lock, manifests, skipped) {
  const packages = lock?.packages || {}
  const reached = new Set()
  const queue = []
  const resolveFrom = (location, name) => {
    for (let at = location; ; at = at.includes('/') ? at.slice(0, at.lastIndexOf('/')) : '') {
      const path = `${at ? `${at}/` : ''}node_modules/${name}`
      if (packages[path]) return packages[path].link ? packages[path].resolved : path
      if (!at) return null
    }
  }
  const visit = (location, names) => {
    for (const name of names) {
      const path = skipped.has(name) ? null : resolveFrom(location, name)
      if (path && !reached.has(path)) { reached.add(path); queue.push(path) }
    }
  }
  for (const [location, manifest] of Object.entries(manifests || {})) visit(location, Object.keys({ ...manifest?.dependencies, ...manifest?.devDependencies, ...manifest?.optionalDependencies }))
  while (queue.length) {
    const path = queue.pop()
    const entry = packages[path] || {}
    visit(path, Object.keys({ ...entry.dependencies, ...entry.optionalDependencies, ...entry.peerDependencies }))
  }
  return reached
}

export function ownCriticalRemediations(report, manifests, { candidates = [], lock = null } = {}) {
  if (report?.auditReportVersion !== 2 || !report.vulnerabilities || typeof report.vulnerabilities !== 'object') {
    instrument('升級回合的 base:npm audit 報告不是 auditReportVersion 2,判不了產品自己要先修的 critical')
  }
  const fixes = []
  const left = []
  const skipped = new Set([...UPGRADE_BASE_NOT_REMEDIATED, ...candidates])
  let carried = null
  for (const [name, finding] of Object.entries(report.vulnerabilities)) {
    if (finding?.severity !== 'critical') continue
    const targets = Object.entries(manifests || {}).flatMap(([location, manifest]) => {
      if (Object.hasOwn(manifest?.devDependencies || {}, name)) return [{ location, dev: true, spec: manifest.devDependencies[name] }]
      if (Object.hasOwn(manifest?.dependencies || {}, name)) return [{ location, dev: false, spec: manifest.dependencies[name] }]
      return []
    })
    const nodes = new Set([`node_modules/${name}`, ...targets.filter((target) => target.location).map((target) => `${target.location}/node_modules/${name}`)])
    const odd = targets.find((target) => typeof target.spec !== 'string' || !/^[\^~]?\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(target.spec))
    const fix = finding.fixAvailable
    let reason = null
    if (finding.isDirect !== true || !targets.length) {
      carried ??= nodesCarriedByProduct(lock, manifests, skipped)
      const own = Array.isArray(finding.nodes) && finding.nodes.length > 0 && finding.nodes.every((node) => carried.has(node))
      if (own && fix === true) { fixes.push({ name, version: null, targets: [{ location: '', dev: false }] }); continue }
      if (!own) reason = '不是產品自己的相依帶進來的(經由設計系統或候選套件;升級後的版本要自己帶修好的)'
      else if (fix && typeof fix === 'object' && fix.name !== name) reason = `間接相依,由產品自己的直接相依 ${fix.name} 的修法一起修(${fix.version}${fix.isSemVerMajor ? ',跨大版,產品得自己改程式' : ''})`
      else reason = `間接相依,npm 沒給在宣告範圍內的修法(fixAvailable ${JSON.stringify(fix)})`
    } else if (skipped.has(name)) reason = candidates.includes(name) && !UPGRADE_BASE_NOT_REMEDIATED.includes(name) ? '這次驗的候選套件,只隨升級換' : '設計系統的套件 / 治理認證的 npm 只隨升級交易換'
    else if (!Array.isArray(finding.nodes) || !finding.nodes.length || finding.nodes.some((node) => !nodes.has(node))) reason = `節點不只宣告它的位置(${JSON.stringify(finding.nodes)})`
    else if (odd) reason = `${odd.location || '根目錄'} 的 package.json 寫的不是一般版號範圍(${JSON.stringify(odd.spec)})`
    else if (fix === true) { fixes.push({ name, version: null, targets: targets.map(({ location, dev }) => ({ location, dev })) }); continue }
    else if (!fix || typeof fix !== 'object' || fix.name !== name || typeof fix.version !== 'string') reason = `npm 沒給這個套件自己的修法(fixAvailable ${JSON.stringify(fix)})`
    else if (fix.isSemVerMajor !== false) reason = `修法要跨大版(${targets[0].spec} → ${fix.version}),產品得自己改程式`
    else { fixes.push({ name, version: fix.version, targets: targets.map(({ location, dev }) => ({ location, dev })) }); continue }
    left.push({ name, reason })
  }
  return { fixes, left }
}

/**
 * ownCriticalRemediations 的 fixes → 要下的 npm 指令(argv;options 插在套件名前面)。同一個套件的所有宣告處放在同一條,
 * 宣告處不同的分開下(理由見 registry-install-runner.mjs remediateBaseOwnCritical)。升級回合照它執行,setup 擋下 critical 時照它印給產品。
 */
export function remediationCommands(fixes, { options = [] } = {}) {
  const groups = new Map()
  for (const fix of fixes) {
    for (const dev of [true, false]) {
      const locations = fix.targets.filter((target) => target.dev === dev).map((target) => target.location).sort()
      if (!locations.length) continue
      const key = JSON.stringify([locations, fix.version ? (dev ? 'dev' : 'prod') : 'update'])
      groups.set(key, [...(groups.get(key) || []), fix.version ? `${fix.name}@${fix.version}` : fix.name])
    }
  }
  return [...groups].map(([key, specs]) => {
    const [locations, kind] = JSON.parse(key)
    const workspaces = locations.filter(Boolean)
    const where = workspaces.length ? [...workspaces.map((location) => `--workspace=${location}`), ...(locations.includes('') ? ['--include-workspace-root'] : [])] : []
    return kind === 'update'
      ? ['npm', 'update', ...where, ...options, ...specs]
      : ['npm', 'install', '--save-exact', ...(kind === 'dev' ? ['--save-dev'] : []), ...where, ...options, ...specs]
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// 前進:新版自帶的升級程式能把專案升到下一版(BL-525 suggestion 1 括號「用候選版升到模擬的下一版驗」)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 相容政策規則 4(packages/design-system/ds-canonical/references/props-naming.md「相容政策」4. 升級路徑)只保證新出的這一版,
 * 其中一條是「新版自帶的升級程式之後能把專案升到下一版」。下一版還不存在,所以用模擬的:候選的位元組只改版號重新打包,由同一個鏡像送出;
 * 在一般網路那一格(advance: true)發布前的全新回合最後,用候選建出的全新專案跑**候選自帶的**升級程式升到它:
 *   設計系統 = 那個專案自己的 scripts/verify-upgrade-evidence.mjs(sync-all --apply 呼叫的同一支 reconstructExpectedUpgrade;
 *              一般網路沒宣告封閉網路,停在弱點差集,與升級回合的 dry-run 同一個停點),裝進去的兩個套件要是模擬版的位元組;
 *   產品     = 候選裡唯一一個 -update bin(或 --update-bin),經鏡像以 npm exec 跑模擬版那一份(位元組就是候選的升級程式,只差版號)。
 */
export const ADVANCE_MODULE = 'scripts/verify-upgrade-evidence.mjs'

/** 這一格這一回合跑不跑前進:模式宣告 advance、全新回合、發布前(發布後沒有鏡像送得出模擬版)。 */
export function advanceRuns(mode, { round, published }) {
  return mode?.advance === true && round === 'fresh' && !published
}

/** 模擬的下一版號 = 最後一段數字 +1(0.1.0-beta.166 → 0.1.0-beta.167;1.2.3 → 1.2.4);做不出比原版新的 = 儀器失效。 */
export function simulatedNextVersion(version) {
  const text = String(version)
  const match = EXACT_VERSION.test(text) ? /^(.*?)(\d+)$/.exec(text) : null
  if (!match) instrument(`模擬的下一版做不出來:${JSON.stringify(version)} 不是結尾為數字的 exact 版號`)
  const next = `${match[1]}${Number(match[2]) + 1}`
  if (compareReleaseVersions(next, text) <= 0) instrument(`模擬的下一版 ${next} 不比 ${text} 新(版號最後一段不是數字識別字)`)
  return next
}

/**
 * 候選的 package.json → 模擬的下一版:每個候選改成 simulatedNextVersion;候選彼此的 exact 相依一併改成對方的下一版(範圍寫法不動)。
 * 不改傳入的物件。回 [{ name, from, to, manifest }]。
 */
export function simulateNextManifests(manifests) {
  if (!Array.isArray(manifests) || !manifests.length) instrument('模擬的下一版:沒有候選套件')
  const next = new Map(manifests.map((manifest) => [manifest.name, { from: manifest.version, to: simulatedNextVersion(manifest.version) }]))
  return manifests.map((manifest) => {
    const copy = structuredClone(manifest)
    copy.version = next.get(manifest.name).to
    for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
      for (const [name, spec] of Object.entries(copy[field] || {})) {
        const sibling = next.get(name)
        if (sibling && spec === sibling.from) copy[field][name] = sibling.to
      }
    }
    return Object.freeze({ name: manifest.name, from: manifest.version, to: copy.version, manifest: copy })
  })
}

/**
 * npm 快取(cacache)裡有沒有這個 integrity 的內容(content-v2/sha512/<hex 前 2>/<次 2>/<其餘>)。
 * 前進要驗「升級程式向鏡像拿到下一版」:npm pack 會把打出來的位元組寫進它用的那份快取,若寫進受測專案的快取,
 * 升級時拿同一個 integrity 就直接讀快取、鏡像收不到 tarball(0.1.0-beta.167 候選 TT 實測 https-open 前進誤紅)。
 * exists = 判斷檔案存在的函式(呼叫端傳 existsSync;本檔不碰檔案系統)。integrity 不是 sha512-<base64> 或沒有快取目錄 → null(判不出)。
 */
export function npmCacheHoldsIntegrity(cacheDir, integrity, { exists }) {
  const match = /^sha512-([A-Za-z0-9+/]+={0,2})$/.exec(String(integrity ?? ''))
  if (!match || !cacheDir || typeof exists !== 'function') return null
  const hex = Buffer.from(match[1], 'base64').toString('hex')
  if (hex.length !== 128) return null
  return Boolean(exists(`${cacheDir}/_cacache/content-v2/sha512/${hex.slice(0, 2)}/${hex.slice(2, 4)}/${hex.slice(4)}`))
}

/**
 * 前進的結論。step = 升級程式那一步({ status });served = 鏡像有沒有送出模擬版那一份 tarball;
 * 設計系統另比 result(停在差集的 reconstructExpectedUpgrade 回傳)與模擬版的位元組 simulated [{ name, version, integrity }](upgradeDryRunProblems)。
 * 回 [問題字串],每一條指名升級程式、從哪一版、到哪一版。
 */
export function advanceProblems({ kind, from, to, program, step, served, result = null, simulated = [] }) {
  const problems = []
  if (step?.status !== 0) problems.push(`候選自帶的升級程式(${program})把 ${from} 建的專案升到模擬的下一版 ${to}:結束碼 ${step?.status ?? '(沒跑)'}`)
  if (!served) problems.push(`鏡像沒有送出模擬的下一版 ${to} 的 tarball —— 升級拿到的不是下一版`)
  if (kind === 'design-system' && step?.status === 0) {
    for (const problem of upgradeDryRunProblems(result, { candidate: to, packed: simulated })) problems.push(`升到模擬的下一版 ${to}:${problem}`)
  }
  return problems
}
