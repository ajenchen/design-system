/**
 * 閘自己掛載的夾具頁(不是 story)的**唯一**實作:從原始碼打包一支 `fixture.tsx`、配「正在服務的那一份」storybook 建置的
 * preview CSS,在暫存目錄的本機靜態站開。
 *
 * 2026-11-13 自 lib/dialog-coexistence-fixture.mjs 抽出(內容照搬,只把「哪一支夾具」變成參數):第二個使用者是
 * field-open-border-invariant(欄位外面包一層浮層當觸發點的邊界場景 —— DS 沒有這種用法的 story;要不要列為禁止,規格目前沒有寫,寫成 story 等於拿它當範例示範)。
 * 兩支夾具各寫一份打包 / 掛載會是同一件事的兩個住所(M17),所以收成這一支;dialog-coexistence-fixture.mjs 改成呼叫這裡。
 *
 * 量到的是什麼(兩半各自的來源要分清楚):
 *   · 元件行為 = **這次 checkout 的元件原始碼**(每次跑閘都重新打包,esbuild 瀏覽器 IIFE);
 *   · 樣式 = **傳進來的那一份建置**的 preview CSS(頁面與樣式必須出自同一份建置,同 readServedStorybookIndex 的理由)。
 * 夾具檔不在 Tailwind 的 @source 範圍裡:夾具自己的版面用行內樣式,DS 元件的樣式來自元件本身。
 * 打包失敗 / 找不到 CSS → 丟 FixtureInstrumentError,由閘照「儀器失效」印出(不是產品裁決、也不是通過)。
 *
 * 原始碼突變(`mutate`,2026-12-18 第一個使用者 = overlay-density-follows-trigger 的「region-size-gone」對照組):
 *   selftest 要證明「把產品原始碼裡某一段拿掉 → 閘紅在那一列」時,傳 `mutate(absPath, src) => src`,打包時對 DS 原始碼(packages/design-system/src)逐檔套用;
 *   突變函式丟的錯與「打包完一次都沒套上」都是儀器失效(突變沒套上 = 對照組沒做,不是綠)。
 *   有 mutate 才走 esbuild 的 JS API(CLI 不能掛外掛);設定逐項對應下面 CLI 那一組旗標(同一份打包設定的兩種寫法,改一邊要改另一邊)。
 *   沒有 mutate 的呼叫(其餘所有閘)走原本的 CLI,不變。
 */
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { startA11yStaticServer } from './a11y-static-server.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const ESBUILD = path.join(ROOT, 'node_modules', '.bin', 'esbuild')
/** 夾具頁面的路徑(相對於夾具伺服器的根) */
export const FIXTURE_PAGE = 'index.html'
/** 夾具頁裡 React 掛載點的 id(fixture.tsx 用它找根節點) */
export const FIXTURE_ROOT_ID = 'fixture-root'

export class FixtureInstrumentError extends Error {}

/**
 * 找出建置裡 Storybook 預覽的全域 CSS(Tailwind + DS token;沒有 url() 相依)—— 正好一份,否則儀器失效。
 * 量的是「預覽頁真的載入的那一份」:Storybook 10.x 的 iframe.html 直接 `<link rel="stylesheet" href="./assets/iframe-<hash>.css">`;
 * 8.x 沒有 link、由 JS 載入 `assets/preview-<hash>.css`(2026-11-25 升 10.6.9 時檔名從 preview- 變成 iframe-,內容逐位元相同 ——
 * 原本用檔名前綴當「預覽的全域 CSS」是代理,換版就 0 份,M37)。iframe.html 有 link 時只認 link;沒有才退回 8.x 的檔名規則。
 */
export function previewCssOf(staticRoot, label = '夾具') {
  const assets = path.join(staticRoot, 'assets')
  if (!existsSync(assets)) throw new FixtureInstrumentError(`${label}:建置裡沒有 assets/(${staticRoot})`)
  const iframeHtml = path.join(staticRoot, 'iframe.html')
  const linked = existsSync(iframeHtml)
    ? [...readFileSync(iframeHtml, 'utf8').matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="\.\/assets\/([\w.-]+\.css)"[^>]*>/g)].map((m) => m[1])
    : []
  if (linked.length > 0) {
    if (linked.length !== 1) throw new FixtureInstrumentError(`${label}:iframe.html 連了 ${linked.length} 份 CSS(要正好 1 份):${linked.join(', ')}`)
    if (!existsSync(path.join(assets, linked[0]))) throw new FixtureInstrumentError(`${label}:iframe.html 連的 assets/${linked[0]} 不存在`)
    return path.join(assets, linked[0])
  }
  const css = readdirSync(assets).filter((f) => /^preview-[\w-]+\.css$/.test(f))
  if (css.length !== 1) throw new FixtureInstrumentError(`${label}:iframe.html 沒有連 CSS,建置裡的 preview-*.css(8.x 形狀)有 ${css.length} 份(要正好 1 份):${css.join(', ') || '無'}`)
  return path.join(assets, css[0])
}

/**
 * 打包夾具、起本機靜態站。
 * @param {string} staticRoot 正在服務的 storybook 建置根目錄(閘的主伺服器的 servedRoot)
 * @param {{ source: string, label: string, title: string, mutate?: ((absPath: string, src: string) => string) & { assertApplied?: () => void } }} fixture
 *   source = 夾具原始碼(相對 repo 根);label = 錯誤訊息的開頭(例「並存夾具」);title = 頁面 <title>;
 *   mutate = 只給 selftest 對照組:對 DS 原始碼逐檔套用的突變(見檔頭「原始碼突變」);`assertApplied` 有就在打包後呼叫(丟錯 = 儀器失效)
 * @returns {Promise<{ url: string, notFound: string[], stop: () => Promise<void> }>}
 */
export async function startStorybookCssFixture(staticRoot, { source, label, title, mutate } = {}) {
  for (const [name, value] of [['source', source], ['label', label], ['title', title]]) {
    if (typeof value !== 'string' || !value) throw new TypeError(`startStorybookCssFixture:${name} 必須是非空字串`)
  }
  if (!existsSync(path.join(ROOT, source))) throw new FixtureInstrumentError(`${label}:找不到夾具原始碼 ${source}`)
  if (!existsSync(ESBUILD)) throw new FixtureInstrumentError(`${label}:找不到 esbuild(${ESBUILD};先 npm ci)`)
  const css = previewCssOf(staticRoot, label)
  const dir = mkdtempSync(path.join(tmpdir(), 'storybook-css-fixture-'))
  if (!dir || !existsSync(dir)) throw new FixtureInstrumentError(`${label}:暫存目錄建立失敗`)
  const cleanup = () => rmSync(dir, { recursive: true, force: true })
  try {
    if (mutate) await bundleMutated({ source, label, mutate, outfile: path.join(dir, 'fixture.js') })
    else {
      const bundled = spawnSync(ESBUILD, [
        path.join(ROOT, source), '--bundle', '--platform=browser', '--format=iife', '--jsx=automatic',
        `--tsconfig=${path.join(ROOT, 'tsconfig.app.json')}`, '--loader:.css=empty', '--log-level=warning',
        '--define:process.env.NODE_ENV="production"', `--outfile=${path.join(dir, 'fixture.js')}`,
      ], { cwd: ROOT, encoding: 'utf8' })
      if (bundled.status !== 0) throw new FixtureInstrumentError(`${label}:esbuild 打包失敗\n${bundled.stderr || bundled.error?.message || ''}`)
    }
    copyFileSync(css, path.join(dir, 'preview.css'))
    // 同 Storybook 預覽:主題 / 密度寫在 <html>(storybook-config preview 的 decorator 用 effect 寫上同兩個屬性)
    writeFileSync(path.join(dir, FIXTURE_PAGE), [
      '<!doctype html>',
      '<html lang="zh-Hant" data-theme="light" data-density="md">',
      `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>`,
      '<link rel="stylesheet" href="./preview.css"></head>',
      `<body><div id="${FIXTURE_ROOT_ID}"></div><script src="./fixture.js"></script></body>`,
      '</html>',
      '',
    ].join('\n'))
    const server = await startA11yStaticServer({ rootDirectory: dir, defaultFile: FIXTURE_PAGE, snapshot: false })
    let stopped = false
    return {
      url: `${server.origin}/${FIXTURE_PAGE}`,
      notFound: server.notFound,
      stop: async () => { if (stopped) return; stopped = true; await server.stop(); cleanup() },
    }
  } catch (error) {
    cleanup()
    throw error
  }
}

/** 有突變的打包:設定逐項對應 startStorybookCssFixture 裡的 CLI 旗標(檔頭「原始碼突變」),外加只對 DS 原始碼套用突變的外掛 */
async function bundleMutated({ source, label, mutate, outfile }) {
  const dsSrc = path.join(ROOT, 'packages', 'design-system', 'src') + path.sep
  let mutateError = null
  try {
    await build({
      entryPoints: [path.join(ROOT, source)], bundle: true, platform: 'browser', format: 'iife', jsx: 'automatic',
      tsconfig: path.join(ROOT, 'tsconfig.app.json'), loader: { '.css': 'empty' }, logLevel: 'warning',
      define: { 'process.env.NODE_ENV': '"production"' }, outfile, absWorkingDir: ROOT,
      plugins: [{
        name: 'fixture-source-mutation',
        setup(b) {
          b.onLoad({ filter: /\.(tsx|ts)$/ }, (args) => {
            if (!args.path.startsWith(dsSrc) || args.path.includes(`${path.sep}node_modules${path.sep}`)) return null
            const src = readFileSync(args.path, 'utf8')
            let contents
            try { contents = mutate(args.path, src) } catch (error) { mutateError ??= error; throw error }
            return { contents, loader: args.path.endsWith('.tsx') ? 'tsx' : 'ts', resolveDir: path.dirname(args.path) }
          })
        },
      }],
    })
  } catch (error) {
    const first = (e) => String(e?.message ?? e).split('\n')[0]
    if (mutateError) throw new FixtureInstrumentError(`${label}:突變套用時出錯:${first(mutateError)}`)
    throw new FixtureInstrumentError(`${label}:esbuild 打包失敗(有突變)\n${error?.errors?.[0]?.text ?? first(error)}`)
  }
  try { mutate.assertApplied?.() } catch (error) { throw new FixtureInstrumentError(`${label}:${String(error?.message ?? error).split('\n')[0]}`) }
}
