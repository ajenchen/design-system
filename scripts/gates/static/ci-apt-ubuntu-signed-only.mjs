#!/usr/bin/env node
/**
 * CI 的 apt 只刷新、只讀 Ubuntu 套件庫金鑰簽章的來源(BL-587,0.1.0-beta.168)。CI 裡叫 apt 的地方只有這一支。
 *
 * 為什麼:GitHub 的 ubuntu-24.04 runner 映像另帶我們用不到的來源(actions/runner-images install-ms-repos.sh 留下的
 * packages.microsoft.com);v0.1.0-beta.167 發版後 main run 49742779283 它回 403,`apt-get update` 整步 exit 100,影片 job 紅、
 * Verify 與 Full suite 跟著紅。Playwright 的 noble 容器(utils/docker/Dockerfile.noble)同樣另帶 deb.nodesource.com。
 * 同族:Playwright 的 --with-deps / install-deps 自己叫 apt-get(playwright-core lib/server/registry/dependencies.js:
 * 「apt-get update&& apt-get install -y --no-install-recommends …」,非 root 走 `sudo -- sh -c`、root 直接 `sh -c`),
 * 收不到 -o,sudo 又清掉 APT_CONFIG。
 *
 * 選哪些來源:問 apt 自己(`apt-config shell`)系統的 Dir::Etc::sourceparts 在哪,只取裡面**每一段** Signed-By 都是 Ubuntu 套件庫金鑰
 * (/usr/share/keyrings/ubuntu-archive-keyring.gpg)的 .sources 檔,複製到 <--temp-dir>/apt-ubuntu-only —— 判的是「誰簽的」,不是網址
 * (runner 的 Ubuntu 來源網址是 mirror+file:)。一個都沒有 = 紅,不退回讀全部來源;映像的來源設定變了,重跑也一樣,所以不是 INSTRUMENT-FAIL。
 * apt 2.7.14 apt-pkg/sourcelist.cc ReadMainList:Dir::Etc::sourcelist 是一般檔才讀;Dir::Etc::sourceparts 讀資料夾裡的 *.list 與 *.sources。
 *
 * 兩種用法:
 *   install <套件…>    update 與 install 都帶 `-o Dir::Etc::sourcelist=/dev/null -o Dir::Etc::sourceparts=<選出的資料夾>`,系統設定不動。
 *   playwright-deps    把同樣兩個值寫進 apt.conf.d/99ds-ubuntu-signed-only(VM / 容器用完即丟),用 `apt-config shell` 讀回
 *                      Dir::Etc::sourcelist 與 Dir::Etc::sourceparts 兩個都是寫進去的值才放行(沒採用 = 紅,否則 Playwright 照樣讀全部來源),
 *                      再照 Playwright 自己的清單(node_modules/playwright/cli.js install-deps chromium)裝 Chromium 的系統函式庫;
 *                      這個 job 之後的 --with-deps 也只讀同一份。
 * 同一個 job 前面已寫過那份設定檔時(apt 的 sourceparts 已經是選出的資料夾),沿用那一份、逐檔重驗,不拿它自己覆寫自己。
 * root(容器)直接跑 apt-get、直接寫設定檔;其餘走 sudo(與 Playwright 同一個分法;用 `id -u` 問,測試才走得到 root 那條路)。
 *
 * apt-get / Playwright 本身失敗 = 這一輪工具沒裝上、還沒量 → 印 INSTRUMENT-FAIL。只有 ci.yml 的步驟交 CI instrument-fail rerun
 * 同一份 commit 自動重跑一次(.github/workflows/ci-instrument-rerun.yml 只收 ci.yml);其他 workflow 的步驟只標明是儀器失效、要人手重跑。
 * 套件名打錯這類每次都紅的,ci.yml 那兩步最多多花一次重跑(這幾步都在 job 開頭約 1–2 分處)。
 *
 * 誰跑:ci.yml verify-browser-film(ffmpeg / numpy / Pillow)、ci.yml container-closed-git 與 visual-regression.yml 補直譯器那一步(install);
 * 每個會讓 Playwright 叫 apt 的 job,在那之前先跑 playwright-deps。infra/governance/test/ci-workflow-scope.test.mjs「BL-587」釘:
 * workflow 不得自己叫 apt;帶 --with-deps / install-deps、或跑內部才帶 --with-deps 的腳本的步驟,同一個 job 前面都要有 playwright-deps;
 * 並把這一支的原文接在假的 403 來源上兩面實跑。visual-regression.yml 簽出 TARGET_REF 那棵樹再跑這一支:要拍的樹得是 0.1.0-beta.168 以後的。
 *
 * 用法:node scripts/gates/static/ci-apt-ubuntu-signed-only.mjs --temp-dir="$RUNNER_TEMP" install <套件…>
 *       node scripts/gates/static/ci-apt-ubuntu-signed-only.mjs --temp-dir="$RUNNER_TEMP" playwright-deps
 *
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「看不到 → 不得指控被測物,但也**不准默默放行**,可用樣本不足時要以**儀器失效**的名義紅」 sha:9b2e8a1a6b26
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「代替要保證的性質(identity substitution)」 sha:9b2e8a1a6b26
 * @gate-contract
 *   保證: CI 裡的 apt(包含 Playwright --with-deps 內部叫的)只讀 Ubuntu 套件庫金鑰簽章的來源 —— 我們用不到的來源壞掉(403 / 連不到)
 *         不會讓工具裝不上;apt 沒採用、沒有 Ubuntu 簽章來源,都不會被讀成「裝好了」。
 *   紅: 來源資料夾裡沒有每一段都由 Ubuntu 金鑰簽章的 .sources 檔、apt 讀回的 sourcelist / sourceparts 不是寫進去的值 → exit 1、不印 INSTRUMENT-FAIL、
 *         apt-get 一次都沒叫;apt-get update / install 或 Playwright install-deps 失敗 → exit 1 並印 INSTRUMENT-FAIL。
 *         ci-workflow-scope.test.mjs 在假 apt 上證明:拿掉 -o、拿掉寫設定檔各紅在該紅處;修前原文在同一個 403 環境紅。
 *   綠: 只讀選出的來源時 update 與 install 成功才結束碼 0;結論只取決於來源檔內容與 apt 的結束碼,不看時序,同一台機器重跑結論相同。
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const UBUNTU_KEY = '/usr/share/keyrings/ubuntu-archive-keyring.gpg'
const CONF_NAME = '99ds-ubuntu-signed-only'
const USAGE = 'usage: node scripts/gates/static/ci-apt-ubuntu-signed-only.mjs --temp-dir=<絕對路徑> (install <套件…> | playwright-deps)'

function fail(message) {
  console.error(`✗ ${message}`)
  process.exit(1)
}
const instrumentFail = (what) => fail(`INSTRUMENT-FAIL:${what} —— 工具沒裝上、這一輪還沒量,不是產品裁決`)

function run(command, args, options = {}) {
  const result = spawnSync(command, args, options)
  if (result.error) fail(`叫不到 ${command}(${result.error.code ?? result.error.message})—— 這支只在 Ubuntu 的 CI 機器上跑`)
  return result
}

/** `apt-config shell <變數> <鍵>…` → { 變數: 值 }(apt 的輸出格式:變數='值',值裡的 ' 寫成 '\'';沒設的鍵不印) */
function aptConfig(pairs) {
  const result = run('apt-config', ['shell', ...pairs.flat()], { encoding: 'utf8' })
  if (result.status !== 0) fail(`apt-config 讀不到 apt 的設定(exit ${result.status}):${result.stderr.trim()}`)
  const values = {}
  for (const line of result.stdout.split('\n')) {
    const m = /^(\w+)='(.*)'$/.exec(line)
    if (m) values[m[1]] = m[2].split("'\\''").join("'")
  }
  return values
}

/** deb822 的 .sources:每一段(Types:)都有 Signed-By、而且都是 Ubuntu 套件庫金鑰;一段例外 = 整檔不收 */
function ubuntuSignedOnly(text) {
  let stanzas = 0
  let ubuntu = 0
  let other = 0
  for (const line of text.split('\n')) {
    if (line.startsWith('#')) continue
    const field = line.toLowerCase()
    if (field.startsWith('types:')) stanzas++
    else if (field.startsWith('signed-by:')) {
      if (line.slice(line.indexOf(':') + 1).trim() === UBUNTU_KEY) ubuntu++
      else other++
    }
  }
  return stanzas > 0 && ubuntu === stanzas && other === 0
}

const aptReadable = (dir) => readdirSync(dir).filter((name) => /\.(?:list|sources)$/.test(name)).sort()

/** 選出 Ubuntu 簽章的來源放進 only;回選出的檔名 */
function selectSources(parts, only) {
  if (parts === `${only}/`) {
    // 同一個 job 前面那一步已把 apt 指到這裡(apt.conf.d/99ds-ubuntu-signed-only):沿用,逐檔重驗
    const names = existsSync(only) ? aptReadable(only) : []
    const bad = names.filter((name) => !name.endsWith('.sources') || !ubuntuSignedOnly(readFileSync(join(only, name), 'utf8')))
    if (!names.length || bad.length) fail(`apt 已指到 ${only},但那裡${names.length ? `有不是每一段都由 Ubuntu 套件庫金鑰簽章的來源:${bad.join(' ')}` : '沒有來源'} —— 不放行`)
    console.log(`· apt 已經只讀這些來源(同一個 job 前面寫的 ${CONF_NAME};每一段都由 Ubuntu 套件庫金鑰簽章):${names.join(' ')}`)
    return names
  }
  rmSync(only, { recursive: true, force: true })
  mkdirSync(only, { recursive: true })
  const kept = []
  for (const name of existsSync(parts) ? aptReadable(parts) : []) {
    const path = join(parts, name)
    if (name.endsWith('.sources') && statSync(path).isFile() && ubuntuSignedOnly(readFileSync(path, 'utf8'))) {
      copyFileSync(path, join(only, name))
      kept.push(name)
    }
  }
  if (!kept.length) fail(`${parts} 裡沒有每一段都由 Ubuntu 套件庫金鑰簽章的 .sources 檔 —— 映像的來源設定變了;不退回讀全部來源`)
  console.log(`· apt 只讀這些來源(每一段都由 Ubuntu 套件庫金鑰簽章):${kept.join(' ')}`)
  return kept
}

function main(argv) {
  const temp = /^--temp-dir=(.*)$/.exec(argv[0] ?? '')?.[1]
  const [mode, ...packages] = argv.slice(1)
  if (!temp || !isAbsolute(temp)) fail(`要給 --temp-dir=<絕對路徑>(CI 的 $RUNNER_TEMP)。${USAGE}`)
  if (!((mode === 'install' && packages.length && packages.every((p) => /^[a-z0-9][a-z0-9.+-]*$/.test(p))) || (mode === 'playwright-deps' && !packages.length))) fail(USAGE)
  const only = join(temp, 'apt-ubuntu-only')
  const dirs = aptConfig([['parts', 'Dir::Etc::sourceparts/d'], ['confd', 'Dir::Etc::parts/d']])
  if (!dirs.parts || !dirs.confd) fail(`apt-config 沒答出 Dir::Etc::sourceparts / Dir::Etc::parts(讀到 ${JSON.stringify(dirs)})`)
  selectSources(dirs.parts, only)
  const asRoot = run('id', ['-u'], { encoding: 'utf8' }).stdout.trim() === '0'

  if (mode === 'install') {
    const restrict = ['-o', 'Dir::Etc::sourcelist=/dev/null', '-o', `Dir::Etc::sourceparts=${only}`]
    const aptGet = (args, frontend) => asRoot
      ? run('apt-get', args, { stdio: 'inherit', env: frontend ? { ...process.env, DEBIAN_FRONTEND: 'noninteractive' } : process.env })
      : run('sudo', [...(frontend ? ['DEBIAN_FRONTEND=noninteractive'] : []), 'apt-get', ...args], { stdio: 'inherit' })
    if (aptGet([...restrict, 'update', '-qq'], false).status !== 0) instrumentFail('apt-get update 讀不到 Ubuntu 套件庫')
    if (aptGet([...restrict, 'install', '-y', '-qq', '--no-install-recommends', ...packages], true).status !== 0) instrumentFail('apt-get install 沒從 Ubuntu 套件庫裝上')
    return
  }

  const conf = join(dirs.confd, CONF_NAME)
  const body = `Dir::Etc::sourcelist "/dev/null";\nDir::Etc::sourceparts "${only}";\n`
  if (asRoot) writeFileSync(conf, body)
  else if (run('sudo', ['tee', conf], { input: body, stdio: ['pipe', 'ignore', 'inherit'] }).status !== 0) fail(`寫不進 ${conf}`)
  const seen = aptConfig([['list', 'Dir::Etc::sourcelist/f'], ['parts', 'Dir::Etc::sourceparts/d']])
  if (seen.list !== '/dev/null' || seen.parts !== `${only}/`) {
    fail(`apt 沒採用 ${conf}(Dir::Etc::sourcelist = ${seen.list ?? '空'}、Dir::Etc::sourceparts = ${seen.parts ?? '空'});不放行,否則 Playwright 的 apt-get 照樣讀全部來源`)
  }
  const cli = join(ROOT, 'node_modules/playwright/cli.js')
  if (!existsSync(cli)) fail(`找不到 ${cli} —— 這一步要排在 npm run setup:dependencies 之後`)
  const installed = run(process.execPath, [cli, 'install-deps', 'chromium'], { stdio: 'inherit' })
  if (installed.status !== 0) instrumentFail('Playwright 沒能從 Ubuntu 套件庫裝上 Chromium 的系統函式庫')
}

main(process.argv.slice(2))
