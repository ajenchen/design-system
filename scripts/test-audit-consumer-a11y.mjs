#!/usr/bin/env node

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runConsumerA11yAudit, startStaticServer } from './audit-consumer-a11y.mjs'

const SELF = fileURLToPath(import.meta.url)
const CHILD_FLAG = '--fixture-child'
const VALID_PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Consumer accessibility fixture</title>
  </head>
  <body>
    <main>
      <h1>Workspace settings</h1>
      <button type="button">Save settings</button>
    </main>
  </body>
</html>
`
const BUTTON_NAME_VIOLATION = VALID_PAGE.replace('>Save settings</button>', '></button>')

// 真實 consumer app 的形狀(Vite + React build):index.html 只有空的 #root,內容全靠 bundle 掛上。
// 這是「bundle 404 / bundle 載入後什麼都沒掛 → 空白頁 → axe 0 違規 → 舊版印 ✅ All apps pass、exit 0」
// 那個錨例的最小重現(2026-09-25,M37:沒量到被讀成沒發生)。
const SPA_BUNDLE_PATH = '/assets/index-3f9a1c.js'
const SPA_SHELL = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Workspace settings</title>
    <script type="module" src="${SPA_BUNDLE_PATH}"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
`
const SPA_BUNDLE = `document.getElementById('root').innerHTML =
  '<main><h1>Workspace settings</h1><button type="button">Save settings</button></main>'
`
// bundle 載得到、也執行了,但什麼都沒掛上(例:路由沒對到、render 被條件擋掉)
const SPA_BUNDLE_MOUNTS_NOTHING = 'export {}\n'
// 網頁 app 的原始碼入口(Vite 的 app 根目錄 index.html);內容不影響判定,有這個檔 = 網頁 app
const SOURCE_ENTRY = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>source entry</title></head><body><div id="root"></div></body></html>\n'
// 只有程式庫的 app(workspace 的 agent / docs / drive…:build 只有 tsc -b,沒有 index.html、dist 裡只有 .js / .d.ts)
function writeLibraryOnlyApp(appsDir, name) {
  mkdirSync(join(appsDir, name, 'dist'), { recursive: true })
  writeFileSync(join(appsDir, name, 'package.json'), `{"name":"@product/${name}","private":true,"scripts":{"build":"tsc -b"}}\n`)
  writeFileSync(join(appsDir, name, 'dist', 'index.js'), 'export const ready = true\n')
  writeFileSync(join(appsDir, name, 'dist', 'index.d.ts'), 'export declare const ready: boolean\n')
}

function captureLogger() {
  const lines = []
  return {
    lines,
    text: () => lines.join('\n'),
    log: (...parts) => { lines.push(parts.join(' ')) },
    error: (...parts) => { lines.push(parts.join(' ')) },
  }
}

// 不起瀏覽器:伺服器與 axe 換成假的,只看「哪些 app 被量、哪些被略過、結束碼」
async function runDiscoveryProbe(appsDir) {
  const logger = captureLogger()
  const audited = []
  const status = await runConsumerA11yAudit({
    appsDir,
    logger,
    startServer: async () => ({ origin: 'http://127.0.0.1:49153', async stop() {} }),
    auditUrl: async ({ app }) => { audited.push(app); return [] },
  })
  return { status, audited, text: logger.text() }
}

// BL-074(2026-11-29 workspace 回報):不是網頁 app 的略過並列名、網頁 app 沒建出照舊紅、混合時只量網頁的、全部略過不得印成通過。
async function runNonWebAppDiscoveryProbe(fixtureRoot) {
  // (1) 混合:網頁 app(根目錄 index.html + dist/index.html)與兩個只有程式庫的 app → 只量網頁的、略過的逐一列名、綠
  const mixedDir = join(fixtureRoot, 'mixed-apps')
  mkdirSync(join(mixedDir, 'tasks', 'dist'), { recursive: true })
  writeFileSync(join(mixedDir, 'tasks', 'index.html'), SOURCE_ENTRY)
  writeFileSync(join(mixedDir, 'tasks', 'dist', 'index.html'), VALID_PAGE)
  writeLibraryOnlyApp(mixedDir, 'agent')
  writeLibraryOnlyApp(mixedDir, 'repo-health')
  // 舊版的錨例(修前):第一個只有程式庫的 app 就 throw,一個都沒量 —— 這裡要綠、而且真的量到網頁 app
  const mixed = await runDiscoveryProbe(mixedDir)
  assert.equal(mixed.status, 0, `library-only apps must be skipped, not stop the whole audit\n${mixed.text}`)
  assert.deepEqual(mixed.audited, ['tasks'], `only the web app may be audited\n${mixed.text}`)
  assert.match(mixed.text, /Skipped \(not web apps[^\n]*: agent, repo-health/, `skipped apps must be listed by name\n${mixed.text}`)
  assert.doesNotMatch(mixed.text, /invalid consumer build/, `a library-only app is not a broken build\n${mixed.text}`)

  // (2) 有入口卻沒建出來 = 建置壞了:照舊紅、點名,不得被當成「不是網頁 app」靜默略過(M37)
  const brokenDir = join(fixtureRoot, 'broken-apps')
  mkdirSync(join(brokenDir, 'tasks', 'dist'), { recursive: true })
  writeFileSync(join(brokenDir, 'tasks', 'index.html'), SOURCE_ENTRY)
  writeFileSync(join(brokenDir, 'tasks', 'dist', 'index.html'), VALID_PAGE)
  mkdirSync(join(brokenDir, 'calendar'), { recursive: true })
  writeFileSync(join(brokenDir, 'calendar', 'index.html'), SOURCE_ENTRY)
  writeLibraryOnlyApp(brokenDir, 'agent')
  const broken = await runDiscoveryProbe(brokenDir)
  assert.equal(broken.status, 1, `a web app (root index.html) without dist/index.html must stay red\n${broken.text}`)
  assert.match(broken.text, /invalid consumer build:calendar: dist\/index\.html/, `the unbuilt web app must be named\n${broken.text}`)
  assert.deepEqual(broken.audited, [], `a broken build blocks before anything is audited\n${broken.text}`)
  // 對照組:補上建置輸出 → 綠(證明上面紅的原因就是缺 dist/index.html)
  mkdirSync(join(brokenDir, 'calendar', 'dist'), { recursive: true })
  writeFileSync(join(brokenDir, 'calendar', 'dist', 'index.html'), VALID_PAGE)
  const repaired = await runDiscoveryProbe(brokenDir)
  assert.equal(repaired.status, 0, `once the web app is built the audit must pass\n${repaired.text}`)
  assert.deepEqual(repaired.audited, ['calendar', 'tasks'])

  // (3) 只有建置輸出、根目錄沒有 index.html(非 Vite 的建置)仍是網頁 app:有頁面就量,不得因為缺原始碼入口而略過
  const builtOnlyDir = join(fixtureRoot, 'built-only-apps')
  mkdirSync(join(builtOnlyDir, 'docs-site', 'dist'), { recursive: true })
  writeFileSync(join(builtOnlyDir, 'docs-site', 'dist', 'index.html'), VALID_PAGE)
  const builtOnly = await runDiscoveryProbe(builtOnlyDir)
  assert.equal(builtOnly.status, 0, builtOnly.text)
  assert.deepEqual(builtOnly.audited, ['docs-site'], `a built page must be audited even without a source entry\n${builtOnly.text}`)

  // (4) 全部都不是網頁 app:一個都沒量到 ≠ 0 個違規 —— 紅、明說,不得印「pass」
  const libraryOnlyDir = join(fixtureRoot, 'library-only-apps')
  writeLibraryOnlyApp(libraryOnlyDir, 'agent')
  writeLibraryOnlyApp(libraryOnlyDir, 'docs')
  const libraryOnly = await runDiscoveryProbe(libraryOnlyDir)
  assert.equal(libraryOnly.status, 1, `nothing measured must not pass\n${libraryOnly.text}`)
  assert.match(libraryOnly.text, /No web app to audit[^\n]*agent, docs[^\n]*Nothing was measured/, libraryOnly.text)
  assert.doesNotMatch(libraryOnly.text, /pass WCAG|0 WCAG violations/, `skipped-only must never read as a pass\n${libraryOnly.text}`)
  assert.deepEqual(libraryOnly.audited, [])
}

async function runFixtureChild(appsDir) {
  return runConsumerA11yAudit({ appsDir })
}

function runFixture(appsDir) {
  return spawnSync(process.execPath, ['--', SELF, CHILD_FLAG, appsDir], {
    encoding: 'utf8',
    env: process.env,
    // 上限,不是判據:儀器失效的案例要等滿「根節點出現內容」的上限(15s)才判,慢的 runner 上一次約 25–40s;
    // 被這個上限砍掉會變成 status=null 的誤紅(M32 第四問:機器慢的時候還會綠嗎)。
    timeout: 120_000,
    maxBuffer: 4 * 1024 * 1024,
  })
}

async function runMetaTest() {
  const fixtureRoot = mkdtempSync(join(tmpdir(), 'consumer-a11y-meta-'))
  const appsDir = join(fixtureRoot, 'apps')
  const pagePath = join(appsDir, 'workspace', 'dist', 'index.html')

  try {
    mkdirSync(join(appsDir, 'workspace', 'dist'), { recursive: true })
    writeFileSync(join(appsDir, 'workspace', 'index.html'), SOURCE_ENTRY)
    writeFileSync(pagePath, VALID_PAGE)
    // 真實 consumer 的形狀:旁邊有一個只有程式庫的 app —— 下面真起瀏覽器的基準 / 突變 / 還原三趟都帶著它跑
    writeLibraryOnlyApp(appsDir, 'agent')

    await runNonWebAppDiscoveryProbe(fixtureRoot)

    const quietLogger = { log() {}, error() {} }
    const startupFailure = await runConsumerA11yAudit({
      appsDir,
      logger: quietLogger,
      startServer: async () => { throw new Error('fixture startup failure') },
      auditUrl: async () => [],
    })
    assert.equal(startupFailure, 1, 'server startup failure must block instead of auditing another process')

    let stopped = false
    const auditFailure = await runConsumerA11yAudit({
      appsDir,
      logger: quietLogger,
      startServer: async () => ({
        origin: 'http://127.0.0.1:49151',
        async stop() {
          await new Promise(resolve => setTimeout(resolve, 10))
          stopped = true
        },
      }),
      auditUrl: async () => { throw new Error('fixture transport failure') },
    })
    assert.equal(auditFailure, 1, 'audit transport failure must block')
    assert.equal(stopped, true, 'owned server shutdown must be awaited after audit failure')

    for (const [label, malformedAxeResult] of [
      ['missing violations array', {}],
      ['malformed violation nodes', [{ id: 'color-contrast', description: 'fixture violation', nodes: 'not-an-array' }]],
      ['malformed node shape', [{ id: 'color-contrast', description: 'fixture violation', nodes: [{}] }]],
    ]) {
      let malformedStopped = false
      const malformedStatus = await runConsumerA11yAudit({
        appsDir,
        logger: quietLogger,
        startServer: async () => ({
          origin: 'http://127.0.0.1:49152',
          async stop() {
            await new Promise(resolve => setTimeout(resolve, 5))
            malformedStopped = true
          },
        }),
        auditUrl: async () => malformedAxeResult,
      })
      assert.equal(malformedStatus, 1, `${label} must fail closed instead of being interpreted as zero violations`)
      assert.equal(malformedStopped, true, `${label} path must await owned server shutdown`)
    }

    const firstDist = join(fixtureRoot, 'first-dist')
    const secondDist = join(fixtureRoot, 'second-dist')
    mkdirSync(firstDist)
    mkdirSync(secondDist)
    writeFileSync(join(firstDist, 'index.html'), '<!doctype html><title>first-owned-server</title>')
    writeFileSync(join(secondDist, 'index.html'), '<!doctype html><title>second-owned-server</title>')
    const [firstServer, secondServer] = await Promise.all([
      startStaticServer({ distPath: firstDist }),
      startStaticServer({ distPath: secondDist }),
    ])
    try {
      assert.match(firstServer.origin, /^http:\/\/127\.0\.0\.1:\d+$/)
      assert.match(secondServer.origin, /^http:\/\/127\.0\.0\.1:\d+$/)
      assert.notEqual(firstServer.origin, secondServer.origin, 'concurrent audits must own distinct ephemeral ports')
      assert.match(await (await fetch(firstServer.origin)).text(), /first-owned-server/)
      assert.match(await (await fetch(secondServer.origin)).text(), /second-owned-server/)
    } finally {
      await Promise.all([firstServer.stop(), secondServer.stop()])
    }

    const original = readFileSync(pagePath)
    rmSync(pagePath)
    try {
      assert.equal(
        await runConsumerA11yAudit({ appsDir, logger: quietLogger, auditUrl: async () => [] }),
        1,
        'an empty/missing dist index must block before a directory listing can be audited',
      )
    } finally {
      writeFileSync(pagePath, original)
    }

    const baseline = runFixture(appsDir)
    assert.ifError(baseline.error)
    assert.equal(
      baseline.status,
      0,
      `valid closed fixture must pass\nstdout:\n${baseline.stdout}\nstderr:\n${baseline.stderr}`,
    )
    assert.match(baseline.stdout, /Apps to audit: workspace\n/, `only the web app is audited\n${baseline.stdout}`)
    assert.match(baseline.stdout, /Skipped \(not web apps[^\n]*: agent/, `the library-only app is listed as skipped\n${baseline.stdout}`)

    const originalPage = readFileSync(pagePath)
    try {
      writeFileSync(pagePath, BUTTON_NAME_VIOLATION)
      const mutated = runFixture(appsDir)
      assert.ifError(mutated.error)
      assert.equal(mutated.status, 1, 'a real unnamed-button WCAG violation must exit nonzero')
      assert.match(
        `${mutated.stdout}\n${mutated.stderr}`,
        /button-name/,
        'the failure must come from the real axe button-name rule',
      )
      assert.doesNotMatch(
        `${mutated.stdout}\n${mutated.stderr}`,
        /INSTRUMENT-FAIL/,
        'a measured WCAG violation is a product verdict, not an instrument failure',
      )
    } finally {
      writeFileSync(pagePath, originalPage)
    }

    assert.deepEqual(readFileSync(pagePath), originalPage, 'fixture bytes must be restored before the final probe')
    const restored = runFixture(appsDir)
    assert.ifError(restored.error)
    assert.equal(
      restored.status,
      0,
      `restored fixture must pass\nstdout:\n${restored.stdout}\nstderr:\n${restored.stderr}`,
    )

    // ── 空白 app / bundle 缺檔:必須是「儀器失效」的紅,絕不是「0 個違規 → 通過」(兩面對照)──
    const spaAppsDir = join(fixtureRoot, 'spa-apps')
    const spaDist = join(spaAppsDir, 'billing', 'dist')
    const spaBundle = join(spaDist, ...SPA_BUNDLE_PATH.split('/').filter(Boolean))
    mkdirSync(join(spaDist, 'assets'), { recursive: true })
    writeFileSync(join(spaAppsDir, 'billing', 'index.html'), SOURCE_ENTRY)
    writeFileSync(join(spaDist, 'index.html'), SPA_SHELL)
    writeFileSync(spaBundle, SPA_BUNDLE)

    const spaIntact = runFixture(spaAppsDir)
    assert.ifError(spaIntact.error)
    assert.equal(
      spaIntact.status,
      0,
      `a bundle-rendered app must pass once its root has content\nstdout:\n${spaIntact.stdout}\nstderr:\n${spaIntact.stderr}`,
    )
    assert.match(spaIntact.stdout, /All apps pass WCAG 2 A \+ AA/)

    const assertInstrumentFailure = (run, label, reason) => {
      const text = `${run.stdout}\n${run.stderr}`
      assert.ifError(run.error)
      assert.equal(run.status, 1, `${label} must exit nonzero\n${text}`)
      assert.match(text, /\bINSTRUMENT-FAIL\b/, `${label} must be reported as an instrument failure (not measured), not as a product verdict\n${text}`)
      assert.match(text, /billing/, `${label} must name the app that was not measured\n${text}`)
      assert.match(text, reason, `${label} must say why the page was not measured\n${text}`)
      assert.doesNotMatch(text, /All apps pass|0 WCAG violations/, `${label} must never be read as zero violations\n${text}`)
      assert.doesNotMatch(text, /have a11y issues/, `${label} must not accuse the product of a11y issues it was never measured for\n${text}`)
    }

    rmSync(spaBundle)
    try {
      assertInstrumentFailure(
        runFixture(spaAppsDir),
        'a missing bundle (dist/assets 404, empty #root)',
        new RegExp(`404 ${SPA_BUNDLE_PATH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
      )
    } finally {
      writeFileSync(spaBundle, SPA_BUNDLE)
    }

    writeFileSync(spaBundle, SPA_BUNDLE_MOUNTS_NOTHING)
    try {
      assertInstrumentFailure(runFixture(spaAppsDir), 'a bundle that mounts nothing (blank app)', /empty document root/)
    } finally {
      writeFileSync(spaBundle, SPA_BUNDLE)
    }

    const spaRestored = runFixture(spaAppsDir)
    assert.ifError(spaRestored.error)
    assert.equal(
      spaRestored.status,
      0,
      `restored bundle-rendered app must pass\nstdout:\n${spaRestored.stdout}\nstderr:\n${spaRestored.stderr}`,
    )
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true })
  }

  console.log('✅ consumer a11y paired mutation: owned loopback server + build integrity + real axe violation fail closed + blank app / missing bundle = INSTRUMENT-FAIL + non-web apps skipped by name / unbuilt web app stays red / skipped-only never passes')
}

if (process.argv[2] === CHILD_FLAG) {
  process.exitCode = await runFixtureChild(process.argv[3])
} else {
  await runMetaTest()
}
