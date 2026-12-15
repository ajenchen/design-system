// scripts/tests/lib/test-registry-install-verification.mjs — 共用安裝驗證的純函式與出口代理(0.1.0-beta.164,BL-514 / BL-516)
// @implements infra/governance/release-workflow.json#steps.id=readback 「npm-exact-version-fresh-consumer」 sha:df23858d45ae
// @implements-reviewed 2026-12-15: readback 的完成條件加了「session-project-folder-synced」(BL-542 第 1 點;執行面 release-orchestrator.mjs sessionFolderSyncPlan / syncSessionFolder);本檔實作的那一條沒變,判定不用改
//
// 不連網、不需要 sudo:參數、四種模式、候選角色、這個 repo 自己的 CI 步驟讀法(真的範本 audit.yml)、Node 版本檔、
// 封閉格補跑的建置、隔離探針的判定(三台必須連不到)、本機起一個攔截式代理(測試 CA 以 Node crypto 現做)兩面量。
// 真斷網的端到端在 CI 的 verify-fresh-consumer 八格(scripts/lib/registry-install-runner.mjs)。每一題都有綠面與弄壞必紅的那一面。
// ③ ④ 另以設計系統與產品兩種角色的鎖檔夾具直接跑執行面的 assertLockThroughRegistry(0.1.0-beta.166,BL-544):產品的 init 只複製檔案、
// 建出的 repo 不依賴 init 套件,鎖檔記 registry.npmjs.org —— DS 自己的八格只建設計系統範本,量不到這個角色。
import assert from 'node:assert/strict'
import { X509Certificate, createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createServer as createHttpsServer, request as httpsRequest } from 'node:https'
import * as net from 'node:net'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { connect as tlsConnect } from 'node:tls'
import { fileURLToPath } from 'node:url'
import {
  A11Y_NOT_RUN_LINE,
  BLOCKED_HOSTS,
  CLOSED_NETWORK_ITEMS,
  CONNECT_PROBE_SOURCE,
  connectProbe,
  INSTALL_MODES,
  InstrumentFailure,
  MODE_IDS,
  candidateLockRole,
  PLAYWRIGHT_BROWSER_NOTICE_CODE,
  PUBLISHED_MODE_IDS,
  ROUNDS,
  UsageError,
  extraBuildScripts,
  isolationProbeTargets,
  judgeIsolationProbes,
  leafCertificateExtensions,
  lockDownloadReport,
  modeById,
  nodeVersionMatches,
  npxInstalledEntry,
  parseVerifyArgs,
  pickCiWorkflow,
  planCandidates,
  planCiSteps,
  planPublished,
  readCiWorkflowSteps,
  registryDownloadPath,
  requiredNodeVersion,
} from '../../lib/registry-install-verification.mjs'
import { assertLockThroughRegistry } from '../../lib/registry-install-runner.mjs'
import { CANONICAL_NPM_REGISTRY } from '../../lib/npm-registry-mirror.mjs'
import { parseProxyRequestHead, proxyDecision, startEgressGateway } from '../../lib/registry-egress-gateway.mjs'
import { sha512sumsText } from '../../gates/static/verify-fresh-consumer-from-packed-release.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const TEMPLATE = join(ROOT, 'template/ds-product-template')

test('四格:https 一般網路 / http 封閉 / 官方直連 / 官方經代理;三個封閉格宣告 closedNetwork、發布後只跑連官方的兩格', () => {
  assert.deepEqual([...MODE_IDS], ['https-auth', 'http-closed', 'official-direct', 'official-proxy'])
  assert.deepEqual([...ROUNDS], ['fresh', 'upgrade'])
  assert.deepEqual(INSTALL_MODES.filter((mode) => mode.closedNetwork).map((mode) => mode.id), ['http-closed', 'official-direct', 'official-proxy'])
  assert.deepEqual(INSTALL_MODES.filter((mode) => mode.isolation === 'namespace').map((mode) => mode.id), ['http-closed', 'official-direct', 'official-proxy'], '封閉格都真斷網')
  assert.deepEqual([...PUBLISHED_MODE_IDS], ['official-direct', 'official-proxy'])
  assert.equal(modeById('https-auth').scheme, 'https')
  assert.equal(modeById('http-closed').scheme, 'http')
  assert.ok(modeById('https-auth').auth && modeById('http-closed').auth, '要登入的 https 與 http 各一格(TT ①②)')
  assert.equal(modeById('official-proxy').egress, 'proxy')
  assert.equal(modeById('official-direct').egress, 'direct')
  // http 封閉格:全新那一輪鏡像只有套件、升級那一輪照轉送(= 只開 npm 的公司鏡像),對照組 (i) 與 (j) 各在一輪
  assert.equal(modeById('http-closed').endpoints.fresh.keys, false)
  assert.equal(modeById('http-closed').endpoints.upgrade.keys, true)
  assert.ok(modeById('http-closed').controls.fresh.includes('i'))
  assert.ok(modeById('http-closed').controls.upgrade.includes('j'))
  assert.ok(modeById('http-closed').controls.fresh.includes('anonymous-401'))
  for (const mode of INSTALL_MODES.filter((item) => item.isolation === 'namespace')) {
    for (const round of ROUNDS) assert.ok(mode.controls[round].includes('isolation'), `${mode.id}/${round} 第一個對照組是隔離`)
  }
  assert.equal(new Set(INSTALL_MODES.map((mode) => mode.index)).size, INSTALL_MODES.length, '子網不撞')
  assert.deepEqual(Object.keys(CLOSED_NETWORK_ITEMS), ['1', '2', '3', '4', '5'])
  assert.match(CLOSED_NETWORK_ITEMS[5], new RegExp(PLAYWRIGHT_BROWSER_NOTICE_CODE))
  assert.equal(A11Y_NOT_RUN_LINE, '這一格沒跑 audit:a11y(原因:封閉網路下載不到 Playwright 瀏覽器)')
})

test('參數:產品一行呼叫、發布後、隔離自檢;寫錯一律 UsageError', () => {
  const one = parseVerifyArgs(['--candidate=app-examples-1.2.0.tgz', '--previous=app-examples-1.1.0.tgz'])
  assert.deepEqual(one.candidates, ['app-examples-1.2.0.tgz'])
  assert.equal(one.previous, 'app-examples-1.1.0.tgz')
  assert.deepEqual(one.modes, [...MODE_IDS])
  assert.deepEqual(one.rounds, [...ROUNDS])
  const cell = parseVerifyArgs(['--candidate=a.tgz,b.tgz,c.tgz', '--mode=official-proxy', '--round=upgrade'])
  assert.deepEqual([cell.candidates, cell.modes, cell.rounds], [['a.tgz', 'b.tgz', 'c.tgz'], ['official-proxy'], ['upgrade']])
  const published = parseVerifyArgs(['--published=@qijenchen/design-system@0.1.0-beta.164'])
  assert.deepEqual(published.published, { package: '@qijenchen/design-system', version: '0.1.0-beta.164' })
  assert.deepEqual([...published.modes], [...PUBLISHED_MODE_IDS])
  assert.deepEqual([...published.rounds], ['fresh'])
  assert.equal(parseVerifyArgs(['--isolation-self-check', '--mode=http-closed']).isolationSelfCheck, true)
  for (const [argv, pattern] of [
    [[], /缺 --candidate/],
    [['--candidate=a.zip'], /不是 npm pack/],
    [['--candidate=a.tgz', '--mode=closed'], /--mode 不認得 closed/],
    [['--candidate=a.tgz', '--round=both'], /--round 不認得/],
    [['--candidate=a.tgz', '--candidate=b.tgz'], /給了兩次/],
    [['--candidate=a.tgz', '--bogus'], /不認得的參數/],
    [['--published=@qijenchen/design-system@latest'], /exact 版號/],
    [['--published=@qijenchen/design-system@0.1.0', '--mode=https-auth'], /只跑連官方的模式/],
    [['--published=@qijenchen/design-system@0.1.0', '--round=upgrade'], /只跑全新建立那一回合/],
    [['--published=@qijenchen/design-system@0.1.0', '--candidate=a.tgz'], /不收 --candidate/],
    [['--isolation-self-check', '--candidate=a.tgz'], /不裝東西/],
  ]) assert.throws(() => parseVerifyArgs(argv), (error) => error instanceof UsageError && pattern.test(error.message), JSON.stringify(argv))
})

test('候選角色:產品 = 唯一 -init / -update bin,第一版(--first-release)= 升級跳過;設計系統 = 三個套件、升級走交易', () => {
  const product = { name: 'app-examples', version: '1.2.0', bin: { 'app-examples-init': 'bin/init.mjs', 'app-examples-update': 'bin/update.mjs' } }
  const first = planCandidates({ manifests: [product], firstRelease: true })
  assert.deepEqual(first.init, { package: 'app-examples', version: '1.2.0', bin: 'app-examples-init' })
  assert.equal(first.update, null)
  assert.deepEqual(first.previous, { source: 'first-release', version: null }, '--first-release:升級回合印 SKIPPED,不是通過')
  const withPrevious = planCandidates({ manifests: [product], previousManifest: { name: 'app-examples', version: '1.1.0' } })
  assert.equal(withPrevious.update.bin, 'app-examples-update')
  assert.deepEqual(withPrevious.previous, { source: 'tarball', version: '1.1.0' })
  assert.throws(() => planCandidates({ manifests: [product], previousManifest: { name: 'app-examples', version: '1.2.0' } }), /不比候選 1\.2\.0 舊/)
  assert.throws(() => planCandidates({ manifests: [product], previousManifest: { name: 'other', version: '1.1.0' } }), /不是 init 的套件/)
  assert.throws(() => planCandidates({ manifests: [{ ...product, bin: { 'a-init': 'x', 'b-init': 'y' } }], firstRelease: true }), /-init 結尾的 bin 有 2 個/)
  assert.equal(planCandidates({ manifests: [{ ...product, bin: { 'a-init': 'x', 'b-init': 'y' } }], initBin: 'b-init', firstRelease: true }).init.bin, 'b-init')
  const ds = [
    { name: '@qijenchen/design-system', version: '0.1.0-beta.164', bin: { 'qijenchen-ds-init': 'cli-init.mjs' } },
    { name: '@qijenchen/storybook-config', version: '0.1.0-beta.164' },
    { name: '@qijenchen/governance', version: '0.1.0-beta.164' },
  ]
  const design = planCandidates({ manifests: ds })
  assert.equal(design.kind, 'design-system')
  assert.deepEqual(design.previous, { source: 'npm', version: null })
  assert.throws(() => planCandidates({ manifests: ds.slice(0, 1) }), /少了 @qijenchen\/storybook-config/)
  assert.throws(() => planCandidates({ manifests: ds, updateBin: 'x-update' }), /不收 --update-bin/)
  assert.deepEqual(planPublished({ manifest: ds[0], published: { package: ds[0].name, version: ds[0].version } }), { package: ds[0].name, version: ds[0].version, bin: 'qijenchen-ds-init', kind: 'design-system' })
  assert.throws(() => planPublished({ manifest: ds[0], published: { package: ds[0].name, version: '0.1.0-beta.163' } }), /不是要驗的/)
})

test('CI 步驟從被測 repo 自己的 workflow 讀(真的範本 audit.yml);Node 版本取它的版本檔;封閉格補跑 build-storybook', () => {
  const auditPath = '.github/workflows/audit.yml'
  const text = readFileSync(join(TEMPLATE, auditPath), 'utf8')
  assert.equal(pickCiWorkflow([{ path: auditPath, text }, { path: '.github/workflows/other.yml', text: 'on: push\n' }]).path, auditPath)
  assert.equal(pickCiWorkflow([{ path: '.github/workflows/ci.yml', text: 'on:\n  pull_request:\n' }]).path, '.github/workflows/ci.yml')
  assert.throws(() => pickCiWorkflow([]), /沒有 \.github\/workflows\/audit\.yml/)
  assert.throws(() => pickCiWorkflow([{ path: auditPath, text }], '.github/workflows/missing.yml'), /不在這個 repo 裡/)
  const { steps } = readCiWorkflowSteps(text)
  const open = planCiSteps(steps, { closedNetwork: false })
  const closed = planCiSteps(steps, { closedNetwork: true })
  assert.equal(open[0].label, 'npm run setup:all', 'CI 的 npm ci 由 setup:all 取代(鎖定安裝 + 簽章 + 弱點 + 治理)')
  for (const label of ['npm run governance:check', 'npm run typecheck', 'npm run lint:imports', 'npm run build', 'npm run audit:a11y']) {
    assert.ok(open.some((step) => step.label === label), `一般網路跑 ${label}`)
  }
  assert.equal(open.find((step) => step.kind === 'a11y').mustPass, true, '一般網路那一格 audit:a11y 照跑必過')
  assert.ok(closed.find((step) => step.kind === 'browser-install').skip, '封閉格不下載瀏覽器(BL-021 由 setup:all 處理)')
  // 範本原始碼樹沒有 scripts/.node-version:它是出貨時由 product-template/manifest.json 的受管檔帶進全新專案(內容 = 設計系統的 scripts/.node-version)
  const consumerFile = (relative) => readFileSync(relative === 'scripts/.node-version' ? join(ROOT, relative) : join(TEMPLATE, relative), 'utf8')
  assert.ok(readFileSync(join(ROOT, 'packages/design-system/product-template/manifest.json'), 'utf8').includes('"path": "scripts/.node-version"'), '全新專案帶得到 scripts/.node-version')
  const node = requiredNodeVersion(steps, consumerFile)
  assert.equal(node.source, 'scripts/.node-version')
  assert.equal(node.version, readFileSync(join(ROOT, 'scripts/.node-version'), 'utf8').trim().replace(/^v/, ''), '範本帶出去的版本檔 = 設計系統出貨的那一份')
  assert.ok(nodeVersionMatches('24.14.0', 'v24.14.0') && nodeVersionMatches('24', 'v24.9.1'))
  assert.ok(!nodeVersionMatches('24.14.0', 'v24.13.0') && !nodeVersionMatches('22', 'v24.14.0'))
  assert.throws(() => requiredNodeVersion(steps.filter((step) => !/setup-node/.test(step.uses ?? '')), () => ''), /setup-node 要恰好一步/)
  assert.throws(() => requiredNodeVersion(steps, () => { throw new Error('ENOENT') }), /讀不到 CI 指定的 Node 版本檔/)
  const packageJson = JSON.parse(readFileSync(join(TEMPLATE, 'package.json'), 'utf8'))
  assert.deepEqual(extraBuildScripts(packageJson, closed), ['build-storybook'], 'CI 已含 build,不重複;沒含 build-storybook,補跑')
  assert.deepEqual(extraBuildScripts({ scripts: { build: 'x' } }, []), ['build'])
  assert.deepEqual(extraBuildScripts({ scripts: {} }, closed), [])
  // 讀不懂就紅:多一步對不上的指令、少了 build、會改變執行方式的鍵
  assert.throws(() => planCiSteps([...steps, { name: 'x', run: 'curl https://example.com' }], { closedNetwork: true }), /對不上/)
  assert.throws(() => planCiSteps(steps.filter((step) => !/npm run build/.test(step.run ?? '')), { closedNetwork: true }), /沒有 npm run build/)
  assert.throws(() => readCiWorkflowSteps(text.replace('    steps:\n', '    steps:\n      - if: false\n        run: echo\n')), /./)
})

test('隔離探針:三台(github.com / Sigstore 信任根 / Playwright CDN)IP 與名字都要連不到;直連只放 registry.npmjs.org;代理拒絕那三台', () => {
  assert.deepEqual(BLOCKED_HOSTS.map((item) => item.host), ['github.com', 'tuf-repo-cdn.sigstore.dev', 'cdn.playwright.dev'])
  const addresses = { github: '140.82.112.3', sigstore: '151.101.1.1', playwright: '13.107.246.1' }
  const proxy = { host: '10.231.4.1', port: 3128 }
  const host = [{ label: 'github-ip', ok: true }]
  const greenInside = (egress) => isolationProbeTargets({ egress, addresses, proxy: egress === 'proxy' ? proxy : null }).inside.map((target) => {
    if (target.label === 'official-registry') return { label: target.label, ok: egress === 'direct', ...(egress === 'direct' ? {} : { error: 'ENETUNREACH' }) }
    if (target.label === 'proxy-registry') return { label: target.label, ok: true, status: 200 }
    if (target.label.startsWith('proxy-')) return { label: target.label, ok: false, status: 403 }
    return { label: target.label, ok: false, error: target.label.endsWith('-name') ? 'EAI_AGAIN' : 'ENETUNREACH' }
  })
  for (const egress of ['none', 'direct', 'proxy']) {
    const targets = isolationProbeTargets({ egress, addresses, proxy: egress === 'proxy' ? proxy : null })
    for (const item of BLOCKED_HOSTS) {
      assert.ok(targets.inside.some((target) => target.label === `${item.id}-ip` && target.host === addresses[item.id]))
      assert.ok(targets.inside.some((target) => target.label === `${item.id}-name` && target.host === item.host))
      if (egress === 'proxy') assert.ok(targets.inside.some((target) => target.label === `proxy-${item.id}` && target.connect === `${item.host}:443`))
    }
    assert.deepEqual(judgeIsolationProbes({ egress, inside: greenInside(egress), host }), { ok: true, problems: [] }, egress)
    // 弄壞:任一台的任一條路連得上 → 紅且指名
    for (const item of BLOCKED_HOSTS) {
      for (const suffix of ['ip', 'name']) {
        const inside = greenInside(egress).map((result) => (result.label === `${item.id}-${suffix}` ? { label: result.label, ok: true } : result))
        assert.match(judgeIsolationProbes({ egress, inside, host }).problems.join('\n'), new RegExp(`${item.id}-${suffix}`), `${egress} ${item.id}-${suffix}`)
      }
    }
    // 主機端也連不上 → 量不到(不能當證據)
    assert.match(judgeIsolationProbes({ egress, inside: greenInside(egress), host: [{ label: 'github-ip', ok: false, error: 'ENETUNREACH' }] }).problems.join(), /探針看不到網路/)
    assert.match(judgeIsolationProbes({ egress, inside: greenInside(egress).slice(1), host }).problems.join(), /量不到/)
  }
  assert.match(judgeIsolationProbes({ egress: 'none', inside: greenInside('none').map((result) => (result.label === 'official-registry' ? { ...result, ok: true } : result)), host }).problems.join(), /official-registry/, '鏡像格連得到官方 = 紅')
  assert.match(judgeIsolationProbes({ egress: 'direct', inside: greenInside('direct').map((result) => (result.label === 'official-registry' ? { ...result, ok: false, error: 'ECONNREFUSED' } : result)), host }).problems.join(), /直接放行/)
  for (const item of BLOCKED_HOSTS) {
    const leaked = greenInside('proxy').map((result) => (result.label === `proxy-${item.id}` ? { ...result, ok: true, status: 200 } : result))
    assert.match(judgeIsolationProbes({ egress: 'proxy', inside: leaked, host }).problems.join(), new RegExp(`CONNECT ${item.host.replace(/\./g, '\\.')}:443 → 200`))
  }
  assert.throws(() => isolationProbeTargets({ egress: 'none', addresses: { github: '1.1.1.1' } }), /cdn\.playwright\.dev/)
})

test('代理請求判定:只放行名單上的 CONNECT,其他主機 403、不是 CONNECT 405、讀不懂 400', () => {
  const allow = { 'registry.npmjs.org:443': { host: '127.0.0.1', port: 1 } }
  assert.equal(proxyDecision(parseProxyRequestHead('CONNECT registry.npmjs.org:443 HTTP/1.1\r\nHost: registry.npmjs.org:443\r\n\r\n'), allow).status, 200)
  for (const host of ['github.com:443', 'tuf-repo-cdn.sigstore.dev:443', 'cdn.playwright.dev:443', 'registry.npmjs.org:80']) {
    assert.equal(proxyDecision(parseProxyRequestHead(`CONNECT ${host} HTTP/1.1\r\nHost: ${host}\r\n\r\n`), allow).status, 403, host)
  }
  assert.equal(proxyDecision(parseProxyRequestHead('GET http://registry.npmjs.org/ HTTP/1.1\r\nHost: registry.npmjs.org\r\n\r\n'), allow).status, 405)
  assert.equal(proxyDecision(parseProxyRequestHead('garbage'), allow).status, 400)
})

// 測試 CA 與 leaf 以 Node 內建 crypto 現做(EC P-256;不 spawn openssl:harness 只准審過的執行檔)。DER 只寫這裡用到的幾種型別。
const der = (tag, content) => {
  const length = content.length < 128 ? Buffer.from([content.length]) : (() => { const bytes = []; for (let n = content.length; n > 0; n >>= 8) bytes.unshift(n & 0xff); return Buffer.from([0x80 | bytes.length, ...bytes]) })()
  return Buffer.concat([Buffer.from([tag]), length, content])
}
const derSeq = (...parts) => der(0x30, Buffer.concat(parts))
const derOid = (text) => {
  const [first, second, ...rest] = text.split('.').map(Number)
  const bytes = [40 * first + second]
  for (const value of rest) { const chunk = [value & 0x7f]; for (let n = value >> 7; n > 0; n >>= 7) chunk.unshift(0x80 | (n & 0x7f)); bytes.push(...chunk) }
  return der(0x06, Buffer.from(bytes))
}
const derName = (cn) => derSeq(der(0x31, derSeq(derOid('2.5.4.3'), der(0x0c, Buffer.from(cn)))))
const derTime = (date) => der(0x17, Buffer.from(`${date.toISOString().slice(2, 19).replace(/[-:T]/g, '')}Z`))
const derExtension = (oid, critical, value) => derSeq(derOid(oid), ...(critical ? [der(0x01, Buffer.from([0xff]))] : []), der(0x04, value))
const ECDSA_SHA256 = () => derSeq(derOid('1.2.840.10045.4.3.2'))
function issueCertificate({ subject, issuer, publicKey, signingKey, extensions }) {
  const now = Date.now()
  const serial = randomBytes(8); serial[0] = (serial[0] & 0x7f) | 0x01
  const tbs = derSeq(
    der(0xa0, der(0x02, Buffer.from([2]))), der(0x02, serial), ECDSA_SHA256(), derName(issuer),
    derSeq(derTime(new Date(now - 60 * 60 * 1000)), derTime(new Date(now + 24 * 60 * 60 * 1000))), // 時間窗相對於現在(M37 第九種形狀)
    derName(subject), publicKey.export({ type: 'spki', format: 'der' }), der(0xa3, derSeq(...extensions)),
  )
  const certificate = derSeq(tbs, ECDSA_SHA256(), der(0x03, Buffer.concat([Buffer.from([0]), sign('sha256', tbs, signingKey)])))
  return `-----BEGIN CERTIFICATE-----\n${certificate.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----\n`
}
/** 測試 CA(CA:TRUE、keyCertSign + cRLSign)簽一張 leaf(SAN = registry.npmjs.org、127.0.0.1)。CA 私鑰不出這個函式。 */
function makeTestCertificates() {
  const ca = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const leaf = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const caPem = issueCertificate({
    subject: 'egress test CA', issuer: 'egress test CA', publicKey: ca.publicKey, signingKey: ca.privateKey,
    extensions: [derExtension('2.5.29.19', true, derSeq(der(0x01, Buffer.from([0xff])))), derExtension('2.5.29.15', true, der(0x03, Buffer.from([0x01, 0x06])))],
  })
  const leafPem = issueCertificate({
    subject: 'registry.npmjs.org', issuer: 'egress test CA', publicKey: leaf.publicKey, signingKey: ca.privateKey,
    extensions: [derExtension('2.5.29.17', false, derSeq(der(0x82, Buffer.from('registry.npmjs.org')), der(0x87, Buffer.from([127, 0, 0, 1]))))],
  })
  return { caPem, leafPem, leafKeyPem: leaf.privateKey.export({ type: 'pkcs8', format: 'pem' }) }
}

test('攔截式代理(本機實跑):信任測試 CA 的用戶端經代理拿得到 registry 的回應;不信任 → TLS 失敗;其他主機 403;紀錄有 Host', async (t) => {
  const dir = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'egress-intercept-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const at = (name) => join(dir, name)
  // runner 交給 openssl 的 leaf 擴充欄(CI 的 Linux 上真的簽那一張)至少要含 registry.npmjs.org
  assert.match(leafCertificateExtensions(INSTALL_MODES), /DNS:registry\.npmjs\.org/)
  const certificates = makeTestCertificates()
  for (const [name, content] of [['ca.pem', certificates.caPem], ['leaf.pem', certificates.leafPem], ['leaf.key', certificates.leafKeyPem]]) writeFileSync(at(name), content)
  const caCertificate = new X509Certificate(certificates.caPem)
  const leafCertificate = new X509Certificate(certificates.leafPem)
  assert.ok(caCertificate.ca && leafCertificate.checkIssued(caCertificate) && leafCertificate.verify(caCertificate.publicKey), '現做的 leaf 由測試 CA 簽、CA 是 CA')
  assert.equal(leafCertificate.checkHost('registry.npmjs.org'), 'registry.npmjs.org')
  const target = createHttpsServer({ key: readFileSync(at('leaf.key')), cert: readFileSync(at('leaf.pem')) }, (req, res) => res.end(`target ${req.method} ${req.url}`))
  await new Promise((done) => target.listen(0, '127.0.0.1', done))
  t.after(() => target.close())
  const log = at('gateway.jsonl')
  const gateway = await startEgressGateway({
    kind: 'connect-proxy', host: '127.0.0.1', log,
    allow: { 'registry.npmjs.org:443': { host: '127.0.0.1', port: target.address().port } },
    intercept: { keyPath: at('leaf.key'), certPath: at('leaf.pem') }, upstreamCaPath: at('ca.pem'),
  })
  t.after(() => gateway.close())
  const throughProxy = (connectTo, trust) => new Promise((done) => {
    const socket = connect(gateway.port, '127.0.0.1', () => socket.write(`CONNECT ${connectTo} HTTP/1.1\r\nHost: ${connectTo}\r\n\r\n`))
    socket.once('error', (error) => done(`socket ${error.code}`))
    socket.once('data', (chunk) => {
      const status = Number(/^HTTP\/1\.[01] (\d{3})/.exec(chunk.toString('latin1'))?.[1])
      if (status !== 200) { socket.destroy(); done(`connect ${status}`); return }
      const req = httpsRequest({
        // Host 明寫:Node 在自帶 createConnection、沒有 agent 時 defaultPort 是空的,Host 會變成「registry.npmjs.org:443」(不給 port 則 :80)
        host: 'registry.npmjs.org', port: 443, path: '/@qijenchen%2fdesign-system', headers: { host: 'registry.npmjs.org' },
        createConnection: () => tlsConnect({ socket, servername: 'registry.npmjs.org', ...(trust ? { ca: readFileSync(at('ca.pem')) } : {}) }),
      }, (res) => { let body = ''; res.on('data', (part) => { body += part }); res.on('end', () => done(`${res.statusCode} ${body}`)) })
      req.on('error', (error) => done(`tls ${error.code}`))
      req.end()
    })
  })
  assert.equal(await throughProxy('registry.npmjs.org:443', true), '200 target GET /@qijenchen%2fdesign-system')
  assert.equal(await throughProxy('registry.npmjs.org:443', false), 'tls UNABLE_TO_VERIFY_LEAF_SIGNATURE', '不信任代理的 CA = 連不上(要量的就是這一條)')
  for (const host of BLOCKED_HOSTS) assert.equal(await throughProxy(`${host.host}:443`, true), 'connect 403', host.host)
  const entries = readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line))
  assert.ok(entries.some((entry) => entry.intercepted && entry.firstRequest === 'GET /@qijenchen%2fdesign-system HTTP/1.1' && entry.innerHost === 'registry.npmjs.org'), 'TLS 裡第一個請求與 Host 有記下來')
  assert.equal(entries.filter((entry) => entry.allowed === false && entry.status === 403).length, BLOCKED_HOSTS.length)
})

test('探針:CONNECT 目標讀回狀態碼、連不上回錯誤碼(本機兩面)', async (t) => {
  const listener = (await import('node:net')).createServer((socket) => socket.once('data', () => socket.end('HTTP/1.1 403 Forbidden\r\n\r\n')))
  await new Promise((done) => listener.listen(0, '127.0.0.1', done))
  t.after(() => listener.close())
  const { port } = listener.address()
  const dead = (await import('node:net')).createServer()
  await new Promise((done) => dead.listen(0, '127.0.0.1', done))
  const deadPort = dead.address().port
  await new Promise((done) => dead.close(done))
  const targets = [{ label: 'denied', host: '127.0.0.1', port, connect: 'github.com:443' }, { label: 'dead', host: '127.0.0.1', port: deadPort }]
  // 在本行程直接呼叫(CONNECT_PROBE_SOURCE 就是這個函式的原始碼,下一行釘住)
  assert.ok(CONNECT_PROBE_SOURCE.includes(connectProbe.toString()), '子行程跑的探針 = connectProbe 的原始碼')
  const parsed = await connectProbe(targets, net)
  assert.deepEqual(parsed.find((item) => item.label === 'denied'), { label: 'denied', error: null, ok: false, status: 403 })
  assert.equal(parsed.find((item) => item.label === 'dead').ok, false)
  assert.equal(parsed.find((item) => item.label === 'dead').error, 'ECONNREFUSED')
})

test('④ 鎖檔逐筆:optional 而且 npm ci 實際沒裝 → 跳過;非 optional 沒下載、optional 裝了卻沒下載 → 照紅(PR #197 CI 讀回)', () => {
  const registry = 'http://10.231.2.1:4873/'
  const lock = { packages: {
    '': { name: 'demo' },
    'node_modules/react': { version: '19.0.0', resolved: `${registry}react/-/react-19.0.0.tgz` },
    // 只被 wasm32 binding 依賴、本身沒標平台:平台判定是「裝」,npm ci 實際不裝
    'node_modules/@emnapi/core': { version: '1.9.2', resolved: `${registry}@emnapi/core/-/core-1.9.2.tgz`, optional: true },
    'node_modules/@napi-rs/wasm-runtime': { version: '1.0.7', resolved: `${registry}@napi-rs/wasm-runtime/-/wasm-runtime-1.0.7.tgz`, optional: true },
    'node_modules/bundled/inner': { version: '1.0.0', resolved: `${registry}inner/-/inner-1.0.0.tgz`, inBundle: true },
  } }
  const served = (paths) => paths.map((path) => ({ method: 'GET', status: 200, path }))
  const installed = { 'node_modules/react': {} }
  const green = lockDownloadReport({ lock, registry, requests: served(['/react/-/react-19.0.0.tgz']), installed })
  assert.deepEqual([green.checked, green.downloaded, green.missing, green.outside], [3, 1, [], []])
  assert.deepEqual(green.optionalSkipped, ['node_modules/@emnapi/core', 'node_modules/@napi-rs/wasm-runtime'])
  // 弄壞:非 optional 沒下載 → 紅、指名它
  const notServed = lockDownloadReport({ lock, registry, requests: [], installed })
  assert.deepEqual(notServed.missing, ['node_modules/react(/react/-/react-19.0.0.tgz)'])
  // 弄壞:optional 卻真的裝了、鏡像沒送過 → 紅(裝進來的東西沒經這個 registry)
  const installedButNotServed = lockDownloadReport({ lock, registry, requests: served(['/react/-/react-19.0.0.tgz']), installed: { ...installed, 'node_modules/@emnapi/core': {} } })
  assert.deepEqual(installedButNotServed.missing, ['node_modules/@emnapi/core(/@emnapi/core/-/core-1.9.2.tgz)'])
  // 實際下載網址不在這個 registry 底下(別家 registry,npm 不會改向)→ outside。官方網址不算 outside(npm 改向這個 registry,見 BL-544 那一題)
  const outside = lockDownloadReport({ lock: { packages: { 'node_modules/x': { resolved: 'https://npm.pkg.github.com/x/-/x-1.0.0.tgz' } } }, registry, requests: [], installed })
  assert.deepEqual(outside.outside, ['node_modules/x → https://npm.pkg.github.com/x/-/x-1.0.0.tgz'])
  // 讀不到實際裝了什麼 = 儀器失效(不是當成全都沒裝)
  for (const bad of [undefined, null, [], 'x']) assert.throws(() => lockDownloadReport({ lock, registry, requests: [], installed: bad }), InstrumentFailure)
})

test('升級回合要保證會跑:產品沒給 --previous 也沒給 --first-release → 儀器失效、寫出兩種寫法;--first-release 才跳過', () => {
  const product = [{ name: 'acme-workspace', version: '2.0.0', bin: { 'acme-init': 'init.mjs', 'acme-update': 'update.mjs' } }]
  assert.throws(() => planCandidates({ manifests: product }), (error) => error instanceof InstrumentFailure && /--previous=/.test(error.message) && /--first-release/.test(error.message))
  assert.equal(planCandidates({ manifests: product, rounds: ['fresh'] }).previous.source, 'none', '只跑全新那一格不需要上一版')
  assert.equal(planCandidates({ manifests: product, firstRelease: true }).previous.source, 'first-release')
  assert.equal(planCandidates({ manifests: product, previousManifest: { name: 'acme-workspace', version: '1.9.0' } }).update.bin, 'acme-update')
  const designSystem = ['@qijenchen/design-system', '@qijenchen/storybook-config', '@qijenchen/design-system-template-react19'].map((name) => ({
    name, version: '0.1.0-beta.164', ...(name === '@qijenchen/design-system' ? { bin: { 'ds-init': 'x.mjs' } } : {}),
  }))
  assert.equal(planCandidates({ manifests: designSystem }).previous.source, 'npm', '設計系統照舊自動取上一版')
  assert.throws(() => planCandidates({ manifests: designSystem, firstRelease: true }), InstrumentFailure)
  // 參數兩面
  assert.equal(parseVerifyArgs(['--candidate=a.tgz', '--first-release']).firstRelease, true)
  assert.equal(parseVerifyArgs(['--candidate=a.tgz']).firstRelease, false)
  for (const [argv, pattern] of [
    [['--candidate=a.tgz', '--first-release', '--previous=b.tgz'], /擇一/],
    [['--candidate=a.tgz', '--first-release=yes'], /不認得/],
    [['--published=@qijenchen/design-system@0.1.0-beta.164', '--first-release'], /--first-release/],
    [['--isolation-self-check', '--first-release'], /--first-release/],
  ]) assert.throws(() => parseVerifyArgs(argv), (error) => error instanceof UsageError && pattern.test(error.message), argv.join(' '))
})

test('SHA512SUMS:sha512sum 的格式、照檔名排序、內容一動就不同', () => {
  const files = [{ name: 'b.tgz', bytes: Buffer.from('b') }, { name: 'a.tgz', bytes: Buffer.from('a') }]
  const text = sha512sumsText(files)
  assert.equal(text, `${createHash('sha512').update('a').digest('hex')}  a.tgz\n${createHash('sha512').update('b').digest('hex')}  b.tgz\n`)
  assert.notEqual(sha512sumsText([{ name: 'a.tgz', bytes: Buffer.from('A') }, files[0]]), text)
})

test('出口閘收尾:還有連線開著(上游不關、消費端 keep-alive)也要在時限內關掉;對照組 = 只呼叫 server.close() 的伺服器會一直等', async () => {
  const within = (promise, ms) => Promise.race([promise.then(() => 'closed'), new Promise((done) => setTimeout(() => done('timeout'), ms))])
  const held = new Set()
  const upstream = net.createServer((socket) => { held.add(socket); socket.on('error', () => {}) })
  await new Promise((done) => upstream.listen(0, '127.0.0.1', done))
  try {
    // 對照組:一般 net 伺服器,連線不斷、只呼叫 close() → 在時限內關不掉(PR #197 CI 18c61a22 official-direct 格卡到逾時就是這個形狀)
    const naive = net.createServer((socket) => { socket.on('error', () => {}); socket.pipe(connect({ host: '127.0.0.1', port: upstream.address().port })).on('error', () => {}) })
    await new Promise((done) => naive.listen(0, '127.0.0.1', done))
    const naiveClient = connect({ host: '127.0.0.1', port: naive.address().port })
    await new Promise((done) => naiveClient.once('connect', done))
    naiveClient.write('keep-alive\r\n')
    assert.equal(await within(new Promise((done) => naive.close(done)), 1500), 'timeout', '對照組沒卡住:這個測試量不到「連線開著時收尾會等」')
    naiveClient.destroy()
    // 現行:同樣的連線(tcp-relay 與 connect-proxy 兩種),close() 要在時限內回來
    for (const kind of ['tcp-relay', 'connect-proxy']) {
      const target = { host: '127.0.0.1', port: upstream.address().port }
      const gateway = await startEgressGateway(kind === 'tcp-relay' ? { kind, host: '127.0.0.1', target } : { kind, host: '127.0.0.1', allow: { [`127.0.0.1:${target.port}`]: target } })
      const client = connect({ host: gateway.host, port: gateway.port })
      client.on('error', () => {})
      await new Promise((done) => client.once('connect', done))
      client.write(kind === 'tcp-relay' ? 'keep-alive\r\n' : `CONNECT 127.0.0.1:${target.port} HTTP/1.1\r\nHost: 127.0.0.1:${target.port}\r\n\r\n`)
      await new Promise((done) => setTimeout(done, 200))
      assert.equal(await within(gateway.close(), 3000), 'closed', `${kind}:還有連線開著時 close() 沒在時限內回來`)
      client.destroy()
    }
  } finally {
    for (const socket of held) socket.destroy()
    await new Promise((done) => upstream.close(done))
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// ③ ④ 對產品角色(0.1.0-beta.166,BL-544):workspace 發 @qijenchen/app-examples 0.3.3(run 49469803608)兩格實質步驟全過、只紅在 ③ ④ ——
//   ③ 要求 init 套件在建出 repo 的鎖檔(產品的 init 只複製檔案,建出的 repo 不依賴它);
//   ④ 只比字面網址(產品鎖檔記 registry.npmjs.org,npm 預設 replace-registry-host 改向設定的 registry 下載)。
// 改前(0.1.0-beta.165 的判定)這幾題的產品角色必紅;改後綠,而且該紅的照紅。
// ─────────────────────────────────────────────────────────────────────────────

test('④ 實際下載網址照 npm replace-registry-host 預設換算:官方網址接到設定的 registry 同一段路徑;別家 registry 不換;registry 是官方就不換', () => {
  const mirror = 'http://10.231.2.1:4873/'
  const prefixed = 'https://mirror.example/artifactory/api/npm/npm-remote/'
  const official = CANONICAL_NPM_REGISTRY
  const table = [
    // [resolved, registry, url, path]
    [`${official}react/-/react-19.0.0.tgz`, mirror, `${mirror}react/-/react-19.0.0.tgz`, '/react/-/react-19.0.0.tgz'],
    [`${mirror}react/-/react-19.0.0.tgz`, mirror, `${mirror}react/-/react-19.0.0.tgz`, '/react/-/react-19.0.0.tgz'],
    [`${official}@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz`, mirror, `${mirror}@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz`, '/@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz'],
    // 鏡像帶路徑前綴(Artifactory):npm 把官方那段路徑接在前綴後面(arborist #registryResolved「prepend registry path」)
    [`${official}react/-/react-19.0.0.tgz`, prefixed, `${prefixed}react/-/react-19.0.0.tgz`, '/react/-/react-19.0.0.tgz'],
    // 別家 registry:npm 不換(replace-registry-host 只認 registry.npmjs.org)→ 不在這個 registry 底下
    ['https://npm.pkg.github.com/x/-/x-1.0.0.tgz', mirror, 'https://npm.pkg.github.com/x/-/x-1.0.0.tgz', null],
    // 只准連官方那兩格:registry 就是官方,不換
    [`${official}react/-/react-19.0.0.tgz`, official, `${official}react/-/react-19.0.0.tgz`, '/react/-/react-19.0.0.tgz'],
    [`${mirror}react/-/react-19.0.0.tgz`, official, `${mirror}react/-/react-19.0.0.tgz`, null],
  ]
  for (const [resolved, registry, url, path] of table) assert.deepEqual({ ...registryDownloadPath(resolved, registry) }, { url, path }, `${resolved} @ ${registry}`)
})

test('④ 鎖檔記 registry.npmjs.org(產品 init 附的鎖檔):逐筆照樣要本格鏡像 200 GET;沒下載的照紅、計數分開列', () => {
  const registry = 'http://10.231.2.1:4873/'
  const lock = { packages: {
    '': { name: 'made-by-init' },
    'node_modules/react': { version: '19.0.0', resolved: `${CANONICAL_NPM_REGISTRY}react/-/react-19.0.0.tgz` },
    'node_modules/@qijenchen/design-system': { version: '0.1.0-beta.165', resolved: `${CANONICAL_NPM_REGISTRY}@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz` },
    'node_modules/@emnapi/core': { version: '1.9.2', resolved: `${CANONICAL_NPM_REGISTRY}@emnapi/core/-/core-1.9.2.tgz`, optional: true },
  } }
  const installed = { 'node_modules/react': {}, 'node_modules/@qijenchen/design-system': {} }
  const served = ['/react/-/react-19.0.0.tgz', '/@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz'].map((path) => ({ method: 'GET', status: 200, path }))
  const green = lockDownloadReport({ lock, registry, requests: served, installed })
  assert.deepEqual([green.checked, green.downloaded, green.replaced, green.outside, green.missing, green.optionalSkipped], [3, 2, 3, [], [], ['node_modules/@emnapi/core']])
  // 弄壞:改向之後鏡像沒有那個 200 GET → 照紅、指名(不是因為網址改向就放行)
  const notServed = lockDownloadReport({ lock, registry, requests: served.slice(1), installed })
  assert.deepEqual(notServed.missing, ['node_modules/react(/react/-/react-19.0.0.tgz)'])
  // 弄壞:只有 401 / 404 的請求不算下載
  const rejected = lockDownloadReport({ lock, registry, requests: served.map((record) => ({ ...record, status: 401 })), installed })
  assert.equal(rejected.missing.length, 2)
})

test('③ 候選在建出 repo 的判法:只放寬「產品、init 套件、建出的 repo 沒宣告它」一種;其餘不在鎖檔照紅', () => {
  const app = { name: '@qijenchen/app-examples', version: '0.3.3', required: true }
  const product = { kind: 'product', initPackage: app.name }
  const entry = { version: '0.3.3', integrity: 'sha512-x' }
  const table = [
    // [說明, 參數, 預期]
    ['產品 init 套件在鎖檔', { ...product, item: app, entry, manifest: {} }, 'locked'],
    ['產品 init 只複製檔案、建出的 repo 沒宣告它', { ...product, item: app, entry: undefined, manifest: { dependencies: { '@qijenchen/design-system': '0.1.0-beta.165' } } }, 'init-only'],
    ['產品宣告在 dependencies 卻不在鎖檔', { ...product, item: app, entry: undefined, manifest: { dependencies: { [app.name]: '0.3.3' } } }, 'missing'],
    ['產品宣告在 devDependencies 卻不在鎖檔', { ...product, item: app, entry: undefined, manifest: { devDependencies: { [app.name]: '0.3.3' } } }, 'missing'],
    ['產品宣告在 optionalDependencies 卻不在鎖檔', { ...product, item: app, entry: undefined, manifest: { optionalDependencies: { [app.name]: '0.3.3' } } }, 'missing'],
    ['產品宣告在 peerDependencies 卻不在鎖檔', { ...product, item: app, entry: undefined, manifest: { peerDependencies: { [app.name]: '0.3.3' } } }, 'missing'],
    ['產品裡 required 卻不是 init 套件', { ...product, item: { ...app, name: '@qijenchen/other' }, entry: undefined, manifest: {} }, 'missing'],
    ['設計系統的套件不在鎖檔(範本一定依賴它)', { kind: 'design-system', initPackage: '@qijenchen/design-system', item: { name: '@qijenchen/design-system', version: '0.1.0-beta.166', required: true }, entry: undefined, manifest: {} }, 'missing'],
    ['設計系統的 storybook-config 不在鎖檔', { kind: 'design-system', initPackage: '@qijenchen/design-system', item: { name: '@qijenchen/storybook-config', version: '0.1.0-beta.166', required: true }, entry: undefined, manifest: {} }, 'missing'],
    ['不是 required 也不在鎖檔', { ...product, item: { name: 'extra', version: '1.0.0', required: false }, entry: undefined, manifest: {} }, 'absent'],
  ]
  for (const [label, input, expected] of table) assert.equal(candidateLockRole(input), expected, label)
  // 讀不到 package.json 又要靠它判 → 儀器失效(不知道有沒有宣告,就不能說它本來就不依賴);在鎖檔裡的不需要它
  for (const bad of [null, undefined, [], 'x']) assert.throws(() => candidateLockRole({ ...product, item: app, entry: undefined, manifest: bad }), InstrumentFailure)
  assert.equal(candidateLockRole({ ...product, item: app, entry, manifest: null }), 'locked')
})

test('③ 發布後的 init-only 證據:npm exec 裝進 _npx 的那一份(版號相同才算)', () => {
  const lock = (version) => ({ packages: { '': {}, 'node_modules/@qijenchen/app-examples': { version, integrity: `sha512-${version}` } } })
  assert.deepEqual(npxInstalledEntry([lock('0.3.2'), lock('0.3.3')], { name: '@qijenchen/app-examples', version: '0.3.3' }), { version: '0.3.3', integrity: 'sha512-0.3.3' })
  assert.equal(npxInstalledEntry([lock('0.3.2')], { name: '@qijenchen/app-examples', version: '0.3.3' }), null)
  assert.equal(npxInstalledEntry([], { name: '@qijenchen/app-examples', version: '0.3.3' }), null)
  assert.equal(npxInstalledEntry(undefined, { name: '@qijenchen/app-examples', version: '0.3.3' }), null)
})

// 執行面 assertLockThroughRegistry 的夾具:建出的 repo(package.json、鎖檔、npm ci 寫的隱藏鎖檔)+ 假的一格(收 fail / note)+ 假鏡像紀錄
function lockFixture(t, { manifest, packages, installed = null, npx = [] }) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'ri-lock-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const repo = join(dir, 'repo')
  mkdirSync(join(repo, 'node_modules'), { recursive: true })
  writeFileSync(join(repo, 'package.json'), JSON.stringify(manifest))
  writeFileSync(join(repo, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages }))
  const hidden = Object.fromEntries(Object.entries(packages).filter(([key, entry]) => key && !(entry.optional && !(installed ?? []).includes(key))))
  writeFileSync(join(repo, 'node_modules', '.package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages: hidden }))
  const npmCache = join(dir, 'npm-cache')
  npx.forEach((lock, index) => {
    mkdirSync(join(npmCache, '_npx', `hash${index}`), { recursive: true })
    writeFileSync(join(npmCache, '_npx', `hash${index}`, 'package-lock.json'), JSON.stringify(lock))
  })
  return { repo, npmCache }
}
const fakeCell = () => ({ label: 'fixture/fresh', failures: [], notes: [], fail(message) { this.failures.push(message) }, note(message) { this.notes.push(message) } })
const fakeMirror = (records) => ({ requests: () => records })
const get200 = (path, local = false) => ({ method: 'GET', status: 200, path, ...(local ? { local: true } : {}) })
const DEPENDENCIES = Array.from({ length: 60 }, (_, index) => `dep-${index}`)

/** 產品(app-examples 0.3.3 的形狀):init 只複製檔案,建出的 repo 依賴設計系統、不依賴 app-examples;鎖檔記 registry.npmjs.org。 */
function productShape(registry, { lockBase = CANONICAL_NPM_REGISTRY } = {}) {
  const ds = { version: '0.1.0-beta.165', resolved: `${lockBase}@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz`, integrity: 'sha512-ds165' }
  const packages = {
    '': { name: 'made-by-app-examples', dependencies: { '@qijenchen/design-system': '0.1.0-beta.165' } },
    'node_modules/@qijenchen/design-system': ds,
    ...Object.fromEntries(DEPENDENCIES.map((name) => [`node_modules/${name}`, { version: '1.0.0', resolved: `${lockBase}${name}/-/${name}-1.0.0.tgz`, integrity: `sha512-${name}` }])),
    'node_modules/@emnapi/core': { version: '1.9.2', resolved: `${lockBase}@emnapi/core/-/core-1.9.2.tgz`, optional: true },
  }
  const candidate = { name: '@qijenchen/app-examples', version: '0.3.3', integrity: 'sha512-app033', source: '候選的位元組', local: true, required: true }
  const records = [
    get200('/@qijenchen/app-examples/-/app-examples-0.3.3.tgz', true),
    get200('/@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz'),
    ...DEPENDENCIES.map((name) => get200(`/${name}/-/${name}-1.0.0.tgz`)),
  ]
  return {
    manifest: { name: 'made-by-app-examples', private: true, dependencies: { '@qijenchen/design-system': '0.1.0-beta.165' } },
    packages,
    records,
    ctx: { plan: { kind: 'product', init: { package: candidate.name } }, expected: [candidate] },
    options: { registry, label: 'fresh' },
  }
}

test('③ ④ 產品角色(init 只複製檔案、鎖檔記 registry.npmjs.org)經鏡像:綠;弄壞任一證據照紅、指名', (t) => {
  const registry = 'http://10.231.2.1:4873/'
  const run = (shape, { manifest = shape.manifest, packages = shape.packages, records = shape.records } = {}) => {
    const { repo } = lockFixture(t, { manifest, packages })
    const cell = fakeCell()
    assertLockThroughRegistry(cell, shape.ctx, repo, { ...shape.options, mirror: fakeMirror(records) })
    return cell
  }
  const shape = productShape(registry)
  const green = run(shape)
  assert.deepEqual(green.failures, [], '產品角色(app-examples 0.3.3 的形狀)應該綠')
  assert.ok(green.notes.some((note) => note.includes('只用來建 repo(npm exec)') && note.includes('候選由鏡像從本機送出 /@qijenchen/app-examples/-/app-examples-0.3.3.tgz')), green.notes.join('\n'))
  assert.ok(green.notes.some((note) => note.includes('61 筆經這個 registry 下載') && note.includes(`其中 62 筆鎖檔記 ${CANONICAL_NPM_REGISTRY}`)), green.notes.join('\n'))
  assert.ok(green.notes.some((note) => note.includes('候選與設計系統(0.1.0-beta.165)的 tarball 都經這個 registry')))
  // 弄壞 ④:一筆相依鏡像沒送過 → 紅、指名那一筆
  const missingDep = run(shape, { records: shape.records.filter((record) => record.path !== '/dep-7/-/dep-7-1.0.0.tgz') })
  assert.ok(missingDep.failures.some((failure) => failure.startsWith('④(fresh)鎖檔有 1 筆在本格鏡像紀錄裡沒有 200 下載') && failure.includes('node_modules/dep-7')), missingDep.failures.join('\n'))
  // 弄壞 ④:一筆來自別家 registry(npm 不會改向)→ 紅、指名
  const foreign = run(shape, { packages: { ...shape.packages, 'node_modules/dep-3': { version: '1.0.0', resolved: 'https://npm.pkg.github.com/dep-3/-/dep-3-1.0.0.tgz' } } })
  assert.ok(foreign.failures.some((failure) => failure.includes('實際下載網址不在') && failure.includes('npm.pkg.github.com/dep-3')), foreign.failures.join('\n'))
  // 弄壞 ③:鏡像沒有從本機送出候選(只從上游轉送、或根本沒送)→ 紅
  const notLocal = run(shape, { records: shape.records.map((record) => (record.local ? { ...record, local: undefined } : record)) })
  assert.ok(notLocal.failures.some((failure) => failure.includes('鏡像紀錄卻沒有從本機送出 /@qijenchen/app-examples/-/app-examples-0.3.3.tgz')), notLocal.failures.join('\n'))
  // 弄壞 ③:建出的 repo 宣告了 init 套件卻不在鎖檔 → 照紅(只放寬「沒宣告」那一種)
  const declared = run(shape, { manifest: { ...shape.manifest, devDependencies: { '@qijenchen/app-examples': '0.3.3' } } })
  assert.ok(declared.failures.includes('③(fresh)鎖檔沒有 node_modules/@qijenchen/app-examples'), declared.failures.join('\n'))
  // 弄壞 ③:設計系統的 tarball 沒經這個 registry → 紅
  const noDs = run(shape, { records: shape.records.filter((record) => !record.path.startsWith('/@qijenchen/design-system/')) })
  assert.ok(noDs.failures.some((failure) => failure.includes('鏡像紀錄沒有設計系統的 tarball /@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz')), noDs.failures.join('\n'))
  // 同一份產品鎖檔改成在鏡像後面新建(記鏡像網址):一樣綠 —— 兩種鎖檔都是經這個 registry
  const mirrorLock = productShape(registry, { lockBase: registry })
  const mirrorGreen = run(mirrorLock)
  assert.deepEqual(mirrorGreen.failures, [])
  assert.ok(mirrorGreen.notes.some((note) => note.includes('61 筆經這個 registry 下載') && !note.includes('鎖檔記')), mirrorGreen.notes.join('\n'))
})

test('③ 產品角色發布後(沒有鏡像紀錄):init 套件看 npm exec 裝進 _npx 的那一份;integrity 不符照紅、找不到 = 儀器失效', (t) => {
  const registry = CANONICAL_NPM_REGISTRY
  const shape = productShape(registry)
  shape.ctx.expected = [{ name: '@qijenchen/app-examples', version: '0.3.3', integrity: 'sha512-app033', source: 'npm 讀回的 integrity', required: true }]
  const npxLock = (integrity, resolved = `${CANONICAL_NPM_REGISTRY}@qijenchen/app-examples/-/app-examples-0.3.3.tgz`) => ({ packages: { '': {}, 'node_modules/@qijenchen/app-examples': { version: '0.3.3', resolved, integrity } } })
  const run = (npx) => {
    const { repo, npmCache } = lockFixture(t, { manifest: shape.manifest, packages: shape.packages, npx })
    const cell = fakeCell()
    assertLockThroughRegistry(cell, shape.ctx, repo, { ...shape.options, mirror: null, npmCache })
    return cell
  }
  const green = run([npxLock('sha512-app033')])
  assert.deepEqual(green.failures, [])
  assert.ok(green.notes.some((note) => note.includes('npm exec 裝進 _npx 的 @qijenchen/app-examples@0.3.3') && note.includes('integrity = npm 讀回的 integrity')), green.notes.join('\n'))
  const tampered = run([npxLock('sha512-other')])
  assert.ok(tampered.failures.some((failure) => failure.includes('integrity ≠ npm 讀回的 integrity')), tampered.failures.join('\n'))
  const elsewhere = run([npxLock('sha512-app033', 'https://npm.pkg.github.com/@qijenchen/app-examples/-/app-examples-0.3.3.tgz')])
  assert.ok(elsewhere.failures.some((failure) => failure.includes('不在 https://registry.npmjs.org/ 底下')), elsewhere.failures.join('\n'))
  assert.throws(() => run([]), (error) => error instanceof InstrumentFailure && error.message.includes('找不到 @qijenchen/app-examples@0.3.3'))
})

test('③ 設計系統角色(範本依賴 init 套件、鎖檔記鏡像網址):綠;設計系統套件不在鎖檔照紅,不因為沒宣告就放行', (t) => {
  const registry = 'http://10.231.2.1:4873/'
  const candidates = ['@qijenchen/design-system', '@qijenchen/storybook-config'].map((name) => ({ name, version: '0.1.0-beta.166', integrity: `sha512-${name}`, source: '候選的位元組', local: true, required: true }))
  const fileOf = (name) => `/${name}/-/${name.split('/').at(-1)}-0.1.0-beta.166.tgz`
  const packages = {
    '': { name: 'made-by-ds-init' },
    ...Object.fromEntries(candidates.map((item) => [`node_modules/${item.name}`, { version: item.version, resolved: `${registry}${fileOf(item.name).slice(1)}`, integrity: item.integrity }])),
    ...Object.fromEntries(DEPENDENCIES.map((name) => [`node_modules/${name}`, { version: '1.0.0', resolved: `${registry}${name}/-/${name}-1.0.0.tgz` }])),
  }
  const records = [...candidates.map((item) => get200(fileOf(item.name), true)), ...DEPENDENCIES.map((name) => get200(`/${name}/-/${name}-1.0.0.tgz`))]
  const ctx = { plan: { kind: 'design-system', init: { package: '@qijenchen/design-system' } }, expected: candidates }
  const run = (lockPackages, manifest = { name: 'made-by-ds-init', dependencies: { '@qijenchen/design-system': '0.1.0-beta.166' } }) => {
    const { repo } = lockFixture(t, { manifest, packages: lockPackages })
    const cell = fakeCell()
    assertLockThroughRegistry(cell, ctx, repo, { registry, label: 'fresh', mirror: fakeMirror(records) })
    return cell
  }
  const green = run(packages)
  assert.deepEqual(green.failures, [])
  const withoutDs = Object.fromEntries(Object.entries(packages).filter(([key]) => key !== 'node_modules/@qijenchen/design-system'))
  const red = run(withoutDs, { name: 'made-by-ds-init' })
  assert.ok(red.failures.includes('③(fresh)鎖檔沒有 node_modules/@qijenchen/design-system'), red.failures.join('\n'))
})
