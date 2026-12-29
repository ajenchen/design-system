#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#CI 環境與量具 「CI 替瀏覽器檢查裝的中文字型,只收固定版本、大小與雜湊都對得上的那一份;裝不上或裝完系統看不到就紅。」
// @font-independent: 這支是安裝中文字型的腳本本身(「中文字型」只出現在它印的訊息裡),不開瀏覽器、不量任何字(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * CI 的 Linux runner 補上固定版本的中文字型(BL-276,0.1.0-beta.161)。
 *
 * 為什麼:GitHub 的 ubuntu-24.04 runner 沒有任何中文字型,Chromium 把中文畫成每字約 8px 的缺字方塊(14px 字級在使用者 / 本機就是 14px)。
 * 量字幾何的瀏覽器閘因此一支一支在 CI 踩雷 —— steps-connector-geometry、overflow-reveal-selected、header-tabs-slot、searchable-menu-focus、
 * hover-reveal-no-reserve(第五次,2026-12-06 PR #187)。根治在環境:CI 跑瀏覽器閘的機器要有中文字型,跟使用者、跟視覺回歸的容器同一份。
 * 上面五支閘原本各自補洞(模擬 8px 字寬、撐寬 / 收窄、往格子裡插字、各自判儀器失效),2026-12-06 起收斂成同一份:量之前呼叫
 * scripts/lib/cjk-font-probe.mjs 的 probeCjkFont,確認這一頁的中文真的由中文字型畫、每字約 1em;不成立 = 儀器失效,閘裡不再自己補。
 * 那份確認是 M32「儀器要先有對照組」精神的延伸(前提沒成立時要紅、不是默默綠),不是 M32 第四問原文(第四問是「它在機器慢的時候還會綠嗎」)。
 *
 * 裝哪一個:fonts-wqy-zenhei 0.9.45-8(Ubuntu 24.04 noble universe)—— Playwright 1.59.1 為 ubuntu24.04 列的瀏覽器依賴
 * (node_modules/playwright-core/lib/server/registry/nativeDeps.js「ubuntu24.04-x64」的 tools)裡唯一的中文字型;
 * 視覺回歸用的容器 mcr.microsoft.com/playwright:v1.59.1-noble 就是照那張清單裝好的。CI 的瀏覽器 job 與它對齊,
 * 基準圖(infra/governance/baseline/visual/** 只在那個容器拍、比)不受影響。
 *
 * 怎麼裝(供應鏈):不跑 apt-get update、不從套件庫解析版本 —— 下載寫死版本的 .deb,大小與 sha256 逐位元比對
 * (值取自 Launchpad 該版本 binaryFileUrls 公布的 size / sha256,2026-12-06 讀;本機下載的同一檔案 shasum 相同),
 * 對上才 `sudo dpkg -i`(依賴只有 fontconfig,runner 已有;與容器裝進去的檔案、fontconfig 設定逐字相同)。
 * 換版本 = 改 PINNED 的版本、大小、雜湊三個值,不會被套件庫靜默換掉。
 * 裝完用 fc-list 確認 fontconfig 看得到「WenQuanYi Zen Hei」而且涵蓋 zh-tw;看不到 = 紅(不讀成裝好了)。
 *
 * 誰跑:ci.yml 每個裝 Chromium 的 job,緊接在 `npx --no-install playwright install chromium` 下一行
 * (infra/governance/test/ci-workflow-scope.test.mjs 釘:裝 Chromium 的 job 都要有、而且就在下一行;沒裝 Chromium 的 job 不准有)。
 * 唯一的例外是 scripts/gates/static/dogfood-prepublish-verify.mjs Step 6:pack-release-candidate job 在 ci.yml 不裝 Chromium(那會讓它變成依改動略過的瀏覽器 job),
 * Step 6 在腳本裡自己確保 Chromium,緊接著跑這一支(2026-12-11 cifix9;沒有它夾具的中文換行撐不高那一列)。
 * 本機(不是 Linux)印一行略過、結束碼 0 —— 本機字型由作業系統提供;在 GitHub Actions 上卻不是 Linux = 紅。
 * 每次印下載與安裝各花幾秒(job 時間的影響以 CI 讀回為準)。
 *
 * Netlify 建置(2026-12-24,`npm run storybook:ui-flow`):替流程畫布拍縮圖前也要中文字型,那台機器沒有 sudo → 帶 `--user`,
 * 同一份釘住的 .deb 用 dpkg-deb 解開,只把字型檔放進使用者字型資料夾;下載、比對、fc-list 確認都跟 CI 同一套。
 *
 * 用法:node scripts/gates/static/ci-install-cjk-font.mjs [--user]
 *
 * @gate-contract
 *   保證: CI 跑瀏覽器閘的 Linux runner 上,fontconfig 看得到寫死版本(大小與 sha256 逐位元對上)的「WenQuanYi Zen Hei」而且涵蓋 zh-tw ——
 *         中文用真字寬排版,與使用者、視覺回歸容器同一份字型;內容對不上、安裝失敗、裝完看不到,都不會被讀成「裝好了」。
 *   紅: 每個來源下載到的檔大小或 sha256 都對不上、sudo dpkg -i 出現鎖以外的錯誤(鎖最多等 6 次)、fc-list :lang=zh-tw 看不到該字族
 *         (等寬的 WenQuanYi Zen Hei Mono 不算)、在 GitHub Actions 上平台卻不是 Linux → exit 1 並指名卡在哪一關。
 *         infra/governance/test/ci-workflow-scope.test.mjs 用合成位元組、fc-list 輸出與平台組合逐格證明 verifyDeb / fcListHasFamily / decide
 *         該紅的紅、該綠的綠,另有突變(不比雜湊、等寬族也算、Actions 上非 Linux 也略過)各紅在該紅處;
 *         同一支測試用假來源證明 download:一個卡住就改用另一個、第一個夠快就不多問、都不對就紅並寫出每個來源的理由。
 *   綠: 寫死那一份下載、比對、安裝成功且 fc-list 看得到才印「✓ 中文字型 … 已裝」;已裝同一版只重驗 fontconfig。
 *         結論只取決於檔案雜湊與 fc-list 的輸出,不看時序或睡眠,同一台機器重跑結論相同(不是抽籤)。
 */
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { isDirectRun } from '../../lib/direct-run.mjs'

export const PINNED = Object.freeze({
  package: 'fonts-wqy-zenhei',
  version: '0.9.45-8',
  size: 7471624,
  sha256: '496969d65dc5664a3291e678d5cbef6815dc308ee5bf37b656c00af2cb490410',
  family: 'WenQuanYi Zen Hei',
  lang: 'zh-tw',
  fontFile: 'usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',
  // 先走 runner 自己 apt 設定的 Azure 鏡像(同一個資料中心),它卡住或失敗才問 Launchpad(download);來源只影響快慢,內容一律逐位元比對雜湊
  urls: Object.freeze([
    'http://azure.archive.ubuntu.com/ubuntu/pool/universe/f/fonts-wqy-zenhei/fonts-wqy-zenhei_0.9.45-8_all.deb',
    'https://launchpad.net/ubuntu/+archive/primary/+files/fonts-wqy-zenhei_0.9.45-8_all.deb',
  ]),
})

/** 下載到的位元組是不是寫死的那一份:大小、sha256 都要對上 */
export function verifyDeb(bytes, pinned = PINNED) {
  if (!bytes || typeof bytes.length !== 'number') return { ok: false, problem: '沒有拿到檔案內容' }
  if (bytes.length !== pinned.size) return { ok: false, problem: `大小 ${bytes.length} ≠ 寫死的 ${pinned.size}` }
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  if (sha256 !== pinned.sha256) return { ok: false, problem: `sha256 ${sha256} ≠ 寫死的 ${pinned.sha256}` }
  return { ok: true, problem: null }
}

/** `fc-list :lang=<lang> family` 的輸出裡有沒有這個字族(一行可能是「英文名,中文名」以逗號分隔) */
export function fcListHasFamily(output, family = PINNED.family) {
  return String(output ?? '').split('\n').some((line) => line.split(',').map((name) => name.trim()).includes(family))
}

/**
 * 這台機器要做什麼:
 *   - 不是 Linux、也不在 GitHub Actions → 'skip'(本機字型由作業系統提供)
 *   - 不是 Linux、卻在 GitHub Actions → 'fail'(CI 的瀏覽器 job 一律 ubuntu;換了平台就要重想這支)
 *   - Linux 而且已裝寫死的版本 → 'verify'(不重裝,只確認 fontconfig 看得到)
 *   - 其餘 → 'install'
 */
export function decide({ platform, githubActions, installedVersion }, pinned = PINNED) {
  if (platform !== 'linux') return githubActions ? 'fail' : 'skip'
  return installedVersion === pinned.version ? 'verify' : 'install'
}

const seconds = (since) => ((Date.now() - since) / 1000).toFixed(1)

/** 前一個來源這麼久還沒給完,就同時問下一個。平常 0.3–0.8 秒就下載完(CI run 52000244043),十秒已經是卡住 */
const HEAD_START_MS = 10_000

/** 一個來源最多試 3 次;`stop` = 別的來源已經給出對得上的內容 */
async function fromSource(url, pinned, { fetchImpl, retryMs, stop, problems }) {
  for (let attempt = 1; attempt <= 3 && !stop.aborted; attempt += 1) {
    try {
      const res = await fetchImpl(url, { redirect: 'follow', signal: AbortSignal.any([stop, AbortSignal.timeout(120_000)]) })
      if (!res.ok) { problems.push(`${url} 第 ${attempt} 次:HTTP ${res.status}`); continue }
      const bytes = Buffer.from(await res.arrayBuffer())
      const check = verifyDeb(bytes, pinned)
      // 內容不對不重試同一個來源(不是網路抖動),換下一個來源;全部不對 = 紅
      if (!check.ok) { problems.push(`${url}:${check.problem}`); break }
      return { bytes, url }
    } catch (error) {
      problems.push(`${url} 第 ${attempt} 次:${error.message}`)
    }
    await sleep(retryMs * attempt, null, { signal: stop }).catch(() => null)
  }
  throw new Error(url)
}

/**
 * 照順序問每個來源,誰先給出對得上的內容就用誰。前一個放棄了、或 HEAD_START_MS 還沒給完,就問下一個;卡住的那個照樣等著,後來好了也算數。
 * 為什麼不等前一個試完才換(2026-12-26 前):連線卡住時要等滿 120 秒才算失敗,一個來源試 3 次就是 6 分鐘;
 * run 52000244043 有一格光下載字型花了 224 秒,25 分的格子跑到 24.7 分。
 */
export async function download(pinned, { fetchImpl = fetch, headStartMs = HEAD_START_MS, retryMs = 2000 } = {}) {
  const problems = []
  const done = new AbortController()
  const running = []
  try {
    for (const url of pinned.urls) {
      running.push(fromSource(url, pinned, { fetchImpl, retryMs, stop: done.signal, problems }))
      const got = await Promise.race([Promise.any(running).catch(() => null), sleep(headStartMs, null, { signal: done.signal }).catch(() => null)])
      if (got) return got
    }
    return await Promise.any(running).catch(() => {
      throw new Error(`下載不到內容對得上的 ${pinned.package} ${pinned.version}:\n  ${problems.join('\n  ')}`)
    })
  } finally {
    done.abort()
  }
}

function dpkgInstall(file) {
  // runner 開機時偶爾有別的 dpkg / apt 握著鎖:只對「鎖」重試,其他錯誤直接紅
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    const r = spawnSync('sudo', ['dpkg', '-i', file], { encoding: 'utf8' })
    if (r.status === 0) return
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
    if (!/lock/i.test(out) || attempt === 6) throw new Error(`sudo dpkg -i 結束碼 ${r.status ?? r.signal}:\n${out.trim()}`)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000)
  }
}

/** 不用 sudo:解開 .deb,把字型檔放進使用者字型資料夾(fontconfig 預設就讀 $XDG_DATA_HOME/fonts) */
export function userInstall(file, pinned = PINNED, { environment = process.env, run = spawnSync } = {}) {
  const out = mkdtempSync(join(tmpdir(), 'cjk-font-x-'))
  const r = run('dpkg-deb', ['-x', file, out], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`dpkg-deb -x 結束碼 ${r.status ?? r.signal ?? r.error?.message}:${(r.stderr ?? '').trim()}`)
  const dir = join(environment.XDG_DATA_HOME || join(environment.HOME || homedir(), '.local/share'), 'fonts')
  mkdirSync(dir, { recursive: true })
  const target = join(dir, basename(pinned.fontFile))
  copyFileSync(join(out, pinned.fontFile), target)
  return target
}

function installedVersion(pinned) {
  const r = spawnSync('dpkg-query', ['-W', '-f=${Status}|${Version}', pinned.package], { encoding: 'utf8' })
  if (r.status !== 0) return null
  const [status, version] = r.stdout.split('|')
  return /install ok installed/.test(status) ? version : null
}

function verifyFontconfig(pinned) {
  const r = spawnSync('fc-list', [`:lang=${pinned.lang}`, 'family'], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`fc-list 結束碼 ${r.status ?? r.signal}:${(r.stderr ?? '').trim()}`)
  if (!fcListHasFamily(r.stdout, pinned.family)) {
    throw new Error(`裝完 fontconfig 仍看不到涵蓋 ${pinned.lang} 的「${pinned.family}」(fc-list :lang=${pinned.lang} family 回:${r.stdout.trim() || '(空)'})`)
  }
}

async function main() {
  const started = Date.now()
  const pinned = PINNED
  const action = decide({ platform: process.platform, githubActions: process.env.GITHUB_ACTIONS === 'true', installedVersion: process.platform === 'linux' ? installedVersion(pinned) : null }, pinned)
  if (action === 'skip') {
    console.log(`· 中文字型:這台是 ${process.platform},不是 CI 的 Linux runner —— 略過(本機字型由作業系統提供)`)
    return
  }
  if (action === 'fail') throw new Error(`在 GitHub Actions 上、平台卻是 ${process.platform}:這支只為 ubuntu runner 補中文字型,換平台要重想`)
  if (action === 'verify') {
    verifyFontconfig(pinned)
    console.log(`✓ 中文字型 ${pinned.package} ${pinned.version} 已在這台機器上,fontconfig 看得到「${pinned.family}」(${seconds(started)} 秒)`)
    return
  }
  const { bytes, url } = await download(pinned)
  const downloaded = Date.now()
  const file = join(mkdtempSync(join(tmpdir(), 'cjk-font-')), `${pinned.package}_${pinned.version}_all.deb`)
  writeFileSync(file, bytes)
  if (process.argv.includes('--user')) userInstall(file, pinned)
  else dpkgInstall(file)
  verifyFontconfig(pinned)
  console.log(`✓ 中文字型 ${pinned.package} ${pinned.version} 已裝(sha256 ${pinned.sha256.slice(0, 12)}… 對上;來源 ${new URL(url).host};下載 ${((downloaded - started) / 1000).toFixed(1)} 秒、安裝與確認 ${seconds(downloaded)} 秒)`)
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(`✗ 中文字型沒裝成:${error.message}`)
    process.exit(1)
  })
}
