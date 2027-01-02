#!/usr/bin/env node
/**
 * @takes-over packages/design-system/ds-canonical/rules/work-process.md#每一包 「(到「紅」為止 DS repo 專用;使用端照「本機檢查」5 項)改到預覽看得見的元件原始碼(`scripts/tools/release-orchestrator.mjs` 的 `PRODUCT_VISIBLE`;範例檔、只改註解的與新元件不算)時,交件另附逐狀態對照收據(在本機拍,CI 沒有這一步;「要瀏覽器的交 CI」不含它):`scripts/tools/state-compare.mjs` 在起點與修後兩份建置上各拍一次(靜止 / 滑過 / 點擊或進編輯 / 鍵盤焦點 × 淺深色,逐像素 + 讀屏樹 + 焦點落點),每處差異寫原因,收據列進草稿 `stateCompare`;缺收據或有沒寫原因的差異,`merge-point.mjs --check-draft` 紅。」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「`scripts/tools/state-compare.mjs` 在起點與修後兩份建置上各拍一次(靜止 / 滑過 / 點擊或進編輯 / 鍵盤焦點 × 淺深色,逐像素 + 讀屏樹 + 焦點落點),每處差異寫原因」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「另用 `state-compare.mjs --timing` 排整張反應快慢的表(同樣不交 CI)」
 * @gate-contract
 *   保證: 同一套動作在「起點」與「修後」兩份 Storybook 建置上各做一次(靜止 / 逐格滑過 / 逐格點擊或進編輯後 Esc / 從頁首按 Tab 的焦點落點;
 *         淺色與深色),每一格記整頁截圖、讀屏樹(Playwright ariaSnapshot)與焦點落點;--diff 逐格比三種(逐像素 / 讀屏樹文字 / 焦點落點),
 *         每一處差異要嘛在 --explain 寫了原因、要嘛算「沒寫原因」;收據寫兩份建置的 commit(build-info.json)、格數與每一處差異。
 *         逐像素 = 任一色版差 ≥ 2 階就算不同,低對比的底色與 1px 的線都算得到(判法與理由見 pixelDelta)。
 *         收據只描述量到的事:拍不到的格、讀屏樹讀取失敗或焦點紀錄缺失都記在 missing,不算相同。
 *         --timing:表格的每一種操作在四個時候各快還是慢,起點與修後同一輪輪流量,整張表一次排出來(操作清單、判法、門檻的理由 → ../lib/timing-table.mjs);
 *         還沒有量法的操作也各印一列;真的慢了也看不出來的寫「看不出來」,量不到的寫「沒量到」,都跟「沒變慢」分開計、逐格點名。
 *         第一版只印表、寫收據,變慢不擋(exit 0);大半的格沒有數字 → exit 1,不算量過。整張量過的另存一份在 git 目錄,release:status「防線健康」讀它。
 *   紅: --selftest 兩面對照 —— (0) 反應快慢的排程與判定(假的量測,不開瀏覽器):同版對同版、兩邊一起忙、只慢前三輪 → 0 格變慢;真退步的樣子 → 變慢;
 *       真的慢 10 毫秒但機器太吵 → 只能是看不出來,寫成沒變慢的不到兩成;沒量到、只量到一部分、配對太少、十下只看到一下、修後看不到 → 各自點名;
 *       (1) 純函式:兩份輸出完全相同 → 0 差異;改一張圖的一個像素 / 讀屏樹一個字 / 焦點落點一個欄位 → 各報一處、
 *       沒寫原因;寫了原因 → 0 處沒寫原因;一邊少一格 → missing;整塊底色 245 → 255、1px 線 208 → 255 → 各自紅,差 1 階 → 0;
 *       (2) 有 --storybook 時:同一份建置拍兩次 → 0 差異(儀器穩定);視窗以下同樣那兩種低對比改動 → 靜止格紅;
 *       第二次注入「滑過時底色變」的 CSS → 只有滑過那幾格紅、靜止格不紅;注入改 aria-label → 讀屏樹紅;拿掉第一個停點 → 焦點落點紅;
 *       換掉提示的底色 → 滑過格紅(延後才開的提示真的有拍到);圖、檢視器的程式片段故意晚到 → 等到才拍、0 差異,拿掉那一步等待 → 點開那一格紅;
 *       (3) 有 --source 時(不用建置):產品寫法同一棵樹拍兩次 → 0 差異;元件佔掉產品自己的 `after:` → 只有那一種組法紅。
 *       一步一步變的組法:同一棵樹兩次 → 0 差異;多人欄不看外層 → 只有拖外框那幾步紅;小窗多丟錯誤(畫面一樣)→ 只有「頁面的錯」紅;頁面卡死 → 只有那一格沒量到、其他照拍。
 *       只守 0.1.0-beta.168 真的壞過的 14 種情況。沒列進去的情況抓不到(拿同一段時間另外 9 顆修正試,0 顆抓到),全綠不等於沒改壞。
 *   綠: 同一份建置拍兩次、或兩份建置真的看不出差,0 差異;每一處差異都寫了原因 → unexplained 0。
 */
// 逐狀態對照(BL-509 (2);0.1.0-beta.168):「改壞沒有」不只看靜止圖 —— 滑過、點進編輯、鍵盤焦點才出現的改動,靜止圖拍不到
// (同族:BL-329 檢視頁只拍靜止圖;BL-481 提示層減重宣稱看得見不變,鍵盤焦點那一格 Tooltip 不開)。
// 工具由協調者 2026-12-14 的暫存工具(fieldcheck/shoot.mjs、diff.mjs、probe-focus.mjs)收進 repo,範圍從 10 則格內欄位範例擴到任意範例。
//
// 用法:
//   node scripts/tools/state-compare.mjs --shoot --storybook=<storybook-static> --out=<輸出資料夾> [--filter=<story id 子字串,逗號分隔>]
//        [--themes=light,dark] [--cells=6] [--tabs=5] [--jobs=1](幾個瀏覽器一起拍)[--static-only](只拍靜止,全庫快掃用;收據要四種都有,這種不能當收據)
//        [--inject-css=<css>] [--inject-js=<js>](只給 --selftest 造對照組)
//   node scripts/tools/state-compare.mjs --shoot --source=<DS 工作樹> --out=<輸出資料夾> [--filter=<組法 id 子字串>] [--themes=…] [--jobs=3] [--dpr=1]
//        拍「產品會這樣寫」的組法(scripts/lib/product-compositions.mjs:會捲的容器 × 產品加的 class / style / 內容,公開範例沒有的寫法),
//        每種拍靜止、捲過、鍵盤聚焦捲動區三格;id 以 seq- 開頭的是一步一步變的(拖窄再放寬、資料晚到、停用、開著時長高、換到一半就操作…),每走一步拍一格,
//        另比頁面丟的錯(含 ResizeObserver loop)。改到元件時兩族都跑;只跑這一族 --filter=seq-。不用建 Storybook,改前改後各給一棵樹(都要先 `npm ci`,用自己鎖住的依賴)。這種輸出只給人比對用,不能當交件收據(沒有滑過、點擊格,receiptProblems 會擋)。
//   node scripts/tools/state-compare.mjs --diff --base=<起點的 --shoot 輸出> --head=<修後的 --shoot 輸出> --receipt=<收據.json>
//        [--explain=<說明.json>](`{ "<格的 key 或結尾 * 的前綴>": "原因" }`;key 形如 `<story>|<theme>|<state>|<kind>`)
//   node scripts/tools/state-compare.mjs --timing --base=<起點 storybook-static> --head=<修後 storybook-static> [--ref=<更早一版>] [--receipt=<收據.json>]
//        表格反應快慢的整張表(操作 × 剛打開 / 捲動中 / 剛停下 / 靜止)。量的時候別跑別的重工作:4 核、別的工作也在跑時,一張表實測 37 分,而且大半的格只能寫「看不出來」;機器閒著會快一些。--ref 另比「跟更早那一版比有沒有慢」。
//        查一格時才用:[--ops=<操作 id,逗號分隔>] [--states=open,scrolling,stopped,idle](這種收據記 whole: false,不算整張表)、[--cpu=4](處理器放慢幾倍)
//   node scripts/tools/state-compare.mjs --timing --merge=<收據.json,逗號分隔> [--receipt=<整張.json>]
//        整張要一小時上下;分四台各量一種時候(每台怎麼跑 → timing-shard.sh),再合成整張。少一個數字、多一個、重複、不同版、沒量完 → exit 1 並點名,不記執行紀錄。
//   node scripts/tools/state-compare.mjs --selftest [--storybook=<storybook-static>](沒給建置只跑純函式那一半,並印「瀏覽器那一半沒量到」)[--source](加跑產品寫法那一段)
//
// 格的命名:static / hover-c<欄> / click-c<欄> / tab-<第幾下>;有 `[role=row][data-row-index=0]` 的範例滑過 / 點擊第 0 列的格,
// 其他範例滑過 / 點擊根節點內前幾個看得見的可互動元素。截圖前把文字游標設成透明、指標停到左上角、等版面靜止而且沒有排隊中的短計時器
// (settleAfterInteraction 的 pendingTimers;滑過要等 500 毫秒才開的提示與名片也拍得到)、畫面裡的圖與路上的程式片段都到(waitForImages;等不到 = 這一格沒量到)、一直轉的動畫停在第 0 秒(prepareStableScreenshot)。
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const req = createRequire(join(ROOT, 'package.json'))
export const RECEIPT_TOOL = 'state-compare'
export const RECEIPT_VERSION = 3
export const STATE_KINDS = ['static', 'hover', 'click', 'tab']

const args = process.argv.slice(2)
const flag = (n) => args.includes(`--${n}`)
const arg = (n, d = '') => { const hit = args.find((a) => a.startsWith(`--${n}=`)); return hit ? hit.slice(n.length + 3) : d }

/** 格的 key → 狀態種類(static / hover / click / tab;`--source` 另有 scroll)。 */
export const stateKindOf = (state) => (state === 'static' ? 'static' : state.split('-')[0])

function measurementProblem(state) {
  if (!state) return '沒有這一格'
  if (state.error) return `拍不到:${state.error}`
  if (typeof state.shot !== 'string' || !state.shot.trim()) return '缺少截圖檔名'
  // 成功讀到的空樹也是有效結果。舊版把讀取錯誤存進 aria，重播時也要攔下。
  if (typeof state.aria !== 'string' || state.aria.startsWith('(讀不到:')) return '讀屏樹讀取失敗或未記錄'
  if (typeof state.focus !== 'string' || !state.focus.trim()) return '缺少焦點落點'
  return null
}

/** 讀屏樹裡的連結網址帶本機靜態站的連接埠,每次 --shoot 都換一個 —— 那是拍的人不同、不是畫面不同,比之前拿掉(只拿掉連接埠,路徑照比)。 */
const withoutLocalPort = (aria) => aria.replace(/(http:\/\/127\.0\.0\.1):\d+/g, '$1')

/** 兩份 --shoot 輸出的 states.json(加上圖的像素差函式)比成收據內容。純函式:pixelDiff(base 檔, head 檔) → 不同的像素數。 */
export function compareShoots(baseStates, headStates, { pixelDiff, explain = {} }) {
  const reasonOf = (key) => {
    if (explain[key]) return explain[key]
    const hit = Object.keys(explain).filter((k) => k.endsWith('*') && key.startsWith(k.slice(0, -1))).sort((a, b) => b.length - a.length)[0]
    return hit ? explain[hit] : null
  }
  const diffs = []
  const missing = []
  const counts = { shots: 0, same: 0, differ: 0, aria: { same: 0, differ: 0 }, focus: { same: 0, differ: 0 }, byKind: Object.fromEntries(STATE_KINDS.map((k) => [k, 0])) }
  const keys = new Set([...Object.keys(baseStates), ...Object.keys(headStates)])
  for (const key of [...keys].sort()) {
    const a = baseStates[key]
    const b = headStates[key]
    const before = measurementProblem(a)
    const after = measurementProblem(b)
    if (before || after) {
      missing.push({ key, why: [before && `起點${before}`, after && `修後${after}`].filter(Boolean).join('、') })
      continue
    }
    counts.shots++
    counts.byKind[stateKindOf(key.split('|')[2])] = (counts.byKind[stateKindOf(key.split('|')[2])] ?? 0) + 1
    const { px, max, box } = pixelDiff(a.shot, b.shot)
    if (px === 0) counts.same++
    else { counts.differ++; diffs.push({ key: `${key}|pixel`, detail: px < 0 ? '尺寸不同' : `${px} 像素不同(最大差 ${max} 階,範圍 x ${box[0]}–${box[2]}、y ${box[1]}–${box[3]})`, reason: reasonOf(`${key}|pixel`) }) }
    const [ariaA, ariaB] = [withoutLocalPort(a.aria), withoutLocalPort(b.aria)]
    if (ariaA === ariaB) counts.aria.same++
    else { counts.aria.differ++; diffs.push({ key: `${key}|aria`, detail: firstLineDiff(ariaA, ariaB), reason: reasonOf(`${key}|aria`) }) }
    if (a.focus === b.focus) counts.focus.same++
    else { counts.focus.differ++; diffs.push({ key: `${key}|focus`, detail: `${a.focus} → ${b.focus}`, reason: reasonOf(`${key}|focus`) }) }
    // 頁面丟的錯(只有一步一步變的組法有收;畫面一樣、主控台卻多了錯也是改壞)
    const [errorsA, errorsB] = [a, b].map((x) => (x.errors ?? []).join(' / '))
    if (errorsA !== errorsB) diffs.push({ key: `${key}|errors`, detail: `頁面的錯:${errorsA || '沒有'} → ${errorsB || '沒有'}`, reason: reasonOf(`${key}|errors`) })
  }
  return { counts, diffs, missing, unexplained: diffs.filter((d) => !d.reason).length }
}

function firstLineDiff(a = '', b = '') {
  const la = a.split('\n')
  const lb = b.split('\n')
  for (let i = 0; i < Math.max(la.length, lb.length); i++) if (la[i] !== lb[i]) return `第 ${i + 1} 行:${(la[i] ?? '(無)').trim().slice(0, 80)} → ${(lb[i] ?? '(無)').trim().slice(0, 80)}`
  return '相同'
}

/** v2 的像素比法看不出灰階差 26 以內的底色與 1px 的線。只有這一版還收(交件時已經拍好),由這一版的全部範例重看補判(結果與沒量到的狀態寫在 BL-509 evidence);下一版起不收。 */
export const V2_LAST_RELEASE = '0.1.0-beta.168'
const currentRelease = () => JSON.parse(readFileSync(join(ROOT, 'packages/design-system/package.json'), 'utf8')).version
const acceptedV2 = (receipt, release) => receipt?.tool === RECEIPT_TOOL && receipt.version === 2 && release === V2_LAST_RELEASE

/** 收據可以收、但讀的人要知道的事(merge-point.mjs --check-draft 印出來)。 */
export function receiptNotes(receipt, { release = currentRelease() } = {}) {
  return acceptedV2(receipt, release) ? ['v2 收據是舊量法(低對比的底色與 1px 的線看不出來),由全範例重看補判,結果見 BL-509'] : []
}

/** 收據的形狀與內容判定(merge-point.mjs --check-draft 也呼叫這一支;純函式,release 不傳才讀這個 repo 的版本)。 */
export function receiptProblems(receipt, { release = currentRelease() } = {}) {
  const problems = []
  if (receipt?.tool === RECEIPT_TOOL && receipt.version < RECEIPT_VERSION && !acceptedV2(receipt, release)) {
    return [`state-compare v${receipt.version} 的「相同」不能用:v1 可能把缺測算成相同,v2 看不出灰階差 26 以內的底色與 1px 的線。兩側的 states.json 和 PNG 還在就用目前的 --diff 重算收據,不在就補拍。`]
  }
  if (!receipt || receipt.tool !== RECEIPT_TOOL || (receipt.version !== RECEIPT_VERSION && !acceptedV2(receipt, release))) return [`不是 ${RECEIPT_TOOL} v${RECEIPT_VERSION} 的收據`]
  for (const side of ['base', 'head']) {
    if (!/^[0-9a-f]{40}$/.test(receipt[side]?.commit ?? '')) problems.push(`${side === 'base' ? '起點' : '修後'}建置沒有 commit(build-info.json 讀不到)`)
    if (receipt[side]?.dirty?.length) problems.push(`${side === 'base' ? '起點' : '修後'}建置時工作樹有未提交的改動(${receipt[side].dirty.slice(0, 3).join('、')})—— 拍的不是任何一個 commit`)
  }
  for (const t of ['light', 'dark']) if (!(receipt.themes ?? []).includes(t)) problems.push(`沒拍${t === 'light' ? '淺色' : '深色'}`)
  const stories = receipt.stories ?? []
  if (!stories.length) problems.push('收據沒有任何範例')
  else if (stories.some((id) => !receipt.storyFiles?.[id])) problems.push('收據沒記每則範例出自哪一支 story 檔(storyFiles;舊版工具拍的 —— 重拍)')
  for (const k of STATE_KINDS) if (!(receipt.counts?.byKind?.[k] > 0)) problems.push(`沒有任何「${k}」格(靜止 / 滑過 / 點擊 / 鍵盤焦點四種都要)`)
  if (receipt.unexplained) problems.push(`${receipt.unexplained} 處差異沒寫原因(--explain;例:${receipt.diffs.filter((d) => !d.reason).slice(0, 3).map((d) => `${d.key} ${d.detail}`).join(';')})`)
  if (receipt.missing?.length) problems.push(`${receipt.missing.length} 格兩邊沒有都拍到(例:${receipt.missing.slice(0, 3).map((m) => `${m.key} ${m.why}`).join(';')})—— 拍不到不是相同`)
  return problems
}

// ── 拍 ─────────────────────────────────────────────────────────────────────
const VIEW = { width: 1280, height: 800 }
const SHOT_CSS = '*,*::before,*::after{caret-color:transparent!important}'

export async function shoot({ storybook, out, filter = [], themes = ['light', 'dark'], staticOnly = false, jobs = 1, cells = 6, tabs = 5, injectCss = '', injectJs = '', late = null, waitForLoads = true, log = console.log }) {
  const { closeBrowserBetweenRounds, launchBrowser, openStory, settleAfterInteraction, parkPointer, prepareStableScreenshot, trackImageRequests, waitForImages } = await import('../lib/launch-browser.mjs')
  const { startA11yStaticServer } = await import('../lib/a11y-static-server.mjs')
  mkdirSync(out, { recursive: true })
  const idx = JSON.parse(readFileSync(join(storybook, 'index.json'), 'utf8')).entries
  const picked = Object.values(idx).filter((e) => e.type === 'story' && (!filter.length || filter.some((f) => e.id.includes(f))))
  const stories = picked.map((e) => e.id).sort()
  // 每則範例出自哪一支 story 檔(merge-point --check-draft 用它判收據有沒有涵蓋改到的元件資料夾)
  const storyFiles = Object.fromEntries(picked.map((e) => [e.id, String(e.importPath ?? '').replace(/^\.\//, '')]))
  let info = {}
  try { info = JSON.parse(readFileSync(join(storybook, 'build-info.json'), 'utf8')) } catch {}
  const server = await startA11yStaticServer({ rootDirectory: storybook, defaultFile: 'iframe.html' })
  const states = {}
  let n = 0
  const queue = [...stories]
  // 一個工人 = 自己的瀏覽器(焦點、指標各自獨立),從同一條佇列拿範例
  const worker = async () => {
    const browser = await launchBrowser({})
    try {
      const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, reducedMotion: 'reduce' })
      const page = await ctx.newPage()
      // pendingTimers:提示、名片滑過後要等 500 毫秒才開,只等幾個影格永遠拍不到。等不到靜止 = 這一格沒量到(記進 states 的 error),不當成拍到
      let unsettled = null
      // 圖與程式片段也要載好:第一次打開檔案檢視器要先下載片段、再等圖,那段時間畫面不動,也還沒有 <img> 可以等,只等靜止會拍到空的(2026-12-26 同一份建置拍兩次差一格)
      let images = null
      const settle = async (frames = 6) => {
        if (waitForLoads) {
          unsettled = await waitForImages(page, { ledger: images, settleFrames: frames, pendingTimers: true }).then(() => null, (e) => `沒有載好或沒有靜止:${String(e.message).slice(0, 160)}`)
          return
        }
        const r = await settleAfterInteraction(page, { frames, pendingTimers: true, code: false })
        unsettled = r.ok ? null : `版面沒有靜止${r.pendingTimers?.length ? `(還有 ${r.pendingTimers.join(' / ')} 毫秒的計時器在排隊)` : ''}`
      }
      // 整頁都要比到:把視窗拉到內容那麼高再拍。不用 fullPage —— 它在截圖那一刻臨時改視窗大小,浮層會當成觸發鈕離開畫面而先藏起來,焦點掉到 body,焦點框拍不拍得到看運氣
      const fitPage = async () => {
        for (let i = 0; i < 4; i++) {
          const height = await page.evaluate(() => document.documentElement.scrollHeight)
          if (height <= page.viewportSize().height) return
          await page.setViewportSize({ ...VIEW, height })
          await settle()
        }
      }
      const focusSpot = () => page.evaluate(() => {
        const a = document.activeElement
        if (!a || a === document.body) return 'body'
        const r = a.getBoundingClientRect()
        const name = a.getAttribute('aria-label') ?? a.getAttribute('data-cell-id') ?? a.id ?? ''
        return `${a.tagName.toLowerCase()}[${a.getAttribute('role') ?? ''}]${name ? `"${name.slice(0, 40)}"` : ''}@${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}x${Math.round(r.height)}`
      })
      const record = async (key, file) => {
        if (!unsettled) await fitPage()
        if (unsettled) { states[key] = { error: unsettled }; return }
        // 一直轉的動畫(轉圈、骨架)停在第 0 秒、清掉光柵快取再拍:同一份建置拍兩次才會逐像素相同,比對就不用替雜訊放寬容差
        try { await prepareStableScreenshot(page, { label: key, code: waitForLoads }) } catch (e) { states[key] = { error: `畫面沒有穩定:${String(e.message).slice(0, 80)}` }; return }
        const focus = await focusSpot()
        await page.screenshot({ path: join(out, file) })
        let aria
        try {
          aria = await page.locator('body').ariaSnapshot({ timeout: 5000 })
        } catch (e) {
          states[key] = { shot: file, error: `讀屏樹讀取失敗:${String(e.message).slice(0, 60)}` }
          return
        }
        const after = await focusSpot()
        if (after !== focus) { states[key] = { shot: file, error: `拍圖時焦點自己跑掉(${focus} → ${after}):這一格沒量到` }; return }
        states[key] = { shot: file, aria, focus }
      }
      if (late) await page.route(late.url, async (route) => { await new Promise((done) => setTimeout(done, late.ms)); await route.fallback() }) // 固定等待:自測故意讓檔案晚到的時間,不是在等畫面
      const open = async (id, theme) => {
        await page.setViewportSize(VIEW)
        // 每次開頁換一本圖的帳:上一則載不到的圖不算到這一則頭上
        images?.dispose()
        images = trackImageRequests(page)
        await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=theme:${theme}`, { timeout: 20000, notFound: server.notFound, settleFrames: 10, pendingTimers: true })
        await page.evaluate((t) => { document.documentElement.dataset.theme = t }, theme)
        await page.addStyleTag({ content: SHOT_CSS + injectCss })
        if (injectJs) await page.evaluate(injectJs)
        await settle(10)
        await fitPage()
        await parkPointer(page)
      }
      const targets = () => page.evaluate((cells) => {
        const row = document.querySelector('[role="row"][data-row-index="0"]')
        const els = row
          ? [...row.querySelectorAll(':is([role="cell"], [role="gridcell"])')]
          : [...document.querySelectorAll('#storybook-root :is(button, a[href], input, textarea, select, [role="button"], [role="checkbox"], [role="switch"], [role="tab"], [role="combobox"], [tabindex="0"])')]
        return els.map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0 && r.top >= 0 && r.top < innerHeight - 4 && r.left < innerWidth - 4)
          .slice(0, cells).map((r) => ({ x: Math.min(r.left + r.width / 2, innerWidth - 2), y: r.top + Math.min(20, r.height / 2) }))
      }, cells)
      for (let id = queue.shift(); id; id = queue.shift()) {
        for (const theme of themes) {
          const k = (s) => `${id}|${theme}|${s}`
          const f = (s) => `${id}__${theme}__${s}.png`
          try { await open(id, theme) } catch (e) { states[k('static')] = { error: `開不了:${String(e.message).slice(0, 80)}` }; continue }
          await record(k('static'), f('static'))
          if (staticOnly) { n++; continue }
          const pts = await targets()
          for (let c = 0; c < pts.length; c++) {
            try {
              await page.mouse.move(pts[c].x, pts[c].y); await settle()
              await record(k(`hover-c${c}`), f(`hover-c${c}`))
              await page.mouse.click(pts[c].x, pts[c].y); await settle(10)
              await record(k(`click-c${c}`), f(`click-c${c}`))
            } catch (e) { states[k(`click-c${c}`)] = { error: String(e.message).slice(0, 80) } }
            await page.keyboard.press('Escape'); await settle(); await page.keyboard.press('Escape'); await settle()
            await parkPointer(page)
            // 點擊可能換頁或改了狀態:每格點完重開,下一格從同一個起點量
            if (c < pts.length - 1) { try { await open(id, theme) } catch {} }
          }
          try { await open(id, theme) } catch {}
          await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0) })
          for (let t = 1; t <= tabs; t++) {
            await page.keyboard.press('Tab'); await settle()
            await record(k(`tab-${t}`), f(`tab-${t}`))
          }
          n++
        }
        log(`  ${id}(${themes.join('/')})`)
      }
    } finally { await closeBrowserBetweenRounds(browser) }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, stories.length)) }, worker))
  writeFileSync(join(out, 'states.json'), JSON.stringify({ storybook: resolve(storybook), commit: info.commit ?? null, dirty: info.dirty ?? [], themes, stories, storyFiles, states }, null, 1))
  await server.stop?.()
  return { stories: stories.length, shots: Object.keys(states).length }
}

/** 這棵樹現在的 commit 與未提交的檔(組法直接從原始碼打包,沒有 build-info.json 可讀) */
function sourceInfo(source) {
  const git = (...a) => execFileSync('git', ['-C', source, ...a], { encoding: 'utf8' }).trim()
  return { commit: git('rev-parse', 'HEAD'), dirty: git('status', '--porcelain').split('\n').filter(Boolean).map((l) => l.trim().replace(/^\S+\s+/, '')) }
}

/** 頁面裡第一個真的捲得動的東西;找不到 = null(這種組法沒有可捲的區塊) */
const FIND_SCROLLER = `[...document.querySelectorAll('[data-t], [data-t] *, [role=dialog] *')].find((e) => e.scrollHeight > e.clientHeight + 8 && /auto|scroll/.test(getComputedStyle(e).overflowY)) ?? null`

/** 一格最多等多久(毫秒):超過 = 頁面卡死。卡死的那一版這一格是 missing,會紅;不等的話整支工具跟著卡住 */
const STEP_CAP_MS = 20_000

export async function shootSource({ source, out, filter = [], themes = ['light', 'dark'], jobs = 3, dpr = 1, injectCss = '', mutate, stepCapMs = STEP_CAP_MS, log = console.log }) {
  const { closeBrowserBetweenRounds, launchBrowser, installPendingTimerLedger, settleAfterInteraction, parkPointer, prepareStableScreenshot } = await import('../lib/launch-browser.mjs')
  const { bundleDsHarness, compileDsCss } = await import('../lib/ds-source-harness.mjs')
  const { compositions, sequences, COMPOSITION_HARNESS, COMPOSITION_CSS, COMPOSITION_CSS_SOURCES, COMPOSITION_HTML, SEQUENCE_HARNESS, SEQUENCE_HTML } = await import('../lib/product-compositions.mjs')
  mkdirSync(out, { recursive: true })
  const [still, moving] = [compositions(filter), sequences(filter)]
  const bundle = (picked, harness, harnessName) => (picked.length ? bundleDsHarness({ root: source, harness, harnessName, mutate }) : null)
  const [stillCode, movingCode, css] = await Promise.all([
    bundle(still, COMPOSITION_HARNESS, 'product-compositions.tsx'),
    bundle(moving, SEQUENCE_HARNESS, 'product-sequences.tsx'),
    compileDsCss({ root: source, extraSources: [...COMPOSITION_CSS_SOURCES, SEQUENCE_HARNESS] }),
  ])
  const states = {}
  // 一步一步變的比較久,排前面:不會剩最後一種讓別的工人空等
  const queue = [...moving, ...still].flatMap((c) => themes.map((theme) => ({ ...c, theme })))
  const worker = async () => {
    const launch = () => launchBrowser({ args: dpr === 1 ? [] : [`--force-device-scale-factor=${dpr}`] })
    let browser = await launch()
    let pages = {}
    const closing = []
    /** 換一個新的瀏覽器;舊的(可能卡死、關不掉)不等它,收工時一起等 */
    const restart = async () => { closing.push(closeBrowserBetweenRounds(browser).catch(() => {})); pages = {}; browser = await launch() }
    try {
      let thrown = null
      const openPage = async (sequence) => {
        const page = await (await browser.newContext({ viewport: sequence ? { width: 1280, height: 1000 } : { width: 620, height: 420 }, deviceScaleFactor: dpr, reducedMotion: 'reduce' })).newPage()
        page.on('pageerror', (e) => { thrown ??= e.message.slice(0, 100) })
        await page.setContent(sequence ? SEQUENCE_HTML : COMPOSITION_HTML)
        await installPendingTimerLedger(page, { currentDocument: true })
        await page.addStyleTag({ content: css + COMPOSITION_CSS + injectCss })
        await page.addScriptTag({ content: sequence ? movingCode : stillCode })
        await page.waitForSelector('[data-harness-ready]')
        return page
      }
      for (let c = queue.shift(); c; c = queue.shift()) {
        const kind = c.steps ? 'sequence' : 'still'
        // 一步一步變的每一種都從全新的瀏覽器開始:焦點、滑鼠停的位置、「上一下是不是鍵盤」都會帶到下一種,同一版換個順序拍就不一樣
        // 瀏覽器只有一個行程,開不了第二個獨立的視窗,所以整個換掉
        // 換到另一族也一樣:已經開過任何一頁就換
        if (c.steps ? Object.keys(pages).length : pages.sequence) await restart()
        const page = pages[kind] ??= await openPage(Boolean(c.steps))
        const record = async (state) => {
          const key = `${c.id}|${c.theme}|${state}`
          const file = `${c.id}__${c.theme}__${state}.png`
          const quiet = await settleAfterInteraction(page, { frames: 6, pendingTimers: true })
          // 元件畫到一半丟錯時頁面改畫「ERR …」:兩邊丟同一個錯會長得一模一樣,要算沒拍到
          thrown ??= await page.evaluate(() => /^ERR /.test(document.querySelector('#root [data-t]')?.textContent ?? '') ? document.querySelector('#root [data-t]').textContent.slice(4, 104) : null)
          if (thrown || !quiet.ok) { states[key] = { error: thrown ? `頁面丟錯:${thrown}` : '版面沒有靜止' }; return }
          try { await prepareStableScreenshot(page, { label: key }) } catch (e) { states[key] = { error: `畫面沒有穩定:${String(e.message).slice(0, 80)}` }; return }
          await page.screenshot({ path: join(out, file) })
          const focus = await page.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return 'body'; const r = a.getBoundingClientRect(); return `${a.tagName.toLowerCase()}[${a.getAttribute('role') ?? ''}]@${[r.x, r.y, r.width, r.height].map(Math.round).join()}` })
          const errors = await page.evaluate(() => [...new Set((window.__errors ?? []).splice(0))].sort())
          states[key] = { shot: file, aria: await page.locator('body').ariaSnapshot({ timeout: 5000 }), focus, ...(errors.length ? { errors } : {}) }
        }
        /** 在上限內做完;頁面卡死就記下來、換一頁,後面的組法照拍 */
        const capped = async (state, run) => {
          let timer
          const stuck = new Promise((done) => { timer = setTimeout(() => done('stuck'), stepCapMs) })
          const work = run().then(() => null, (e) => `做不到這一步:${String(e.message).split('\n')[0].slice(0, 120)}`)
          const outcome = await Promise.race([work, stuck])
          clearTimeout(timer)
          if (outcome === null) return true
          states[`${c.id}|${c.theme}|${state}`] = { error: outcome === 'stuck' ? `頁面 ${stepCapMs / 1000} 秒沒有反應` : outcome }
          if (outcome === 'stuck') await restart()
          return false
        }
        thrown = null
        if (c.steps) {
          if (!await capped('static', async () => {
            await parkPointer(page)
            await page.evaluate(([theme, id]) => { document.documentElement.dataset.theme = theme; window.__scene(id) }, [c.theme, c.scene])
            await record('static')
          })) continue
          for (const step of c.steps) if (!await capped(step.name, async () => { await takeStep(page, step); await record(step.name) })) break
          continue
        }
        await page.evaluate(([theme, composition]) => { document.documentElement.dataset.theme = theme; window.__show(...composition) }, [c.theme, c.args])
        await record('static')
        if (!await page.evaluate(`!!(${FIND_SCROLLER})`)) continue
        await page.evaluate(`(${FIND_SCROLLER}).scrollTop = 137`)
        await record('scroll-1')
        // 鍵盤聚焦的樣子(框只在鍵盤焦點才畫):先按一個鍵,瀏覽器才把接下來的焦點當成鍵盤給的
        await page.keyboard.press('Shift')
        if (!await page.evaluate(`(() => { const e = ${FIND_SCROLLER}; e.scrollTop = 0; e.focus({ preventScroll: true }); return document.activeElement === e })()`)) continue
        await record('tab-1')
      }
    } finally { await Promise.all([closeBrowserBetweenRounds(browser), ...closing]) }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, queue.length)) }, worker))
  const picked = [...still, ...moving]
  writeFileSync(join(out, 'states.json'), JSON.stringify({ source: resolve(source), ...sourceInfo(source), themes, stories: picked.map((c) => c.id), storyFiles: {}, states }, null, 1))
  log(`  ${picked.length} 種組法(${themes.join('/')})`)
  return { stories: picked.length, shots: Object.keys(states).length }
}

/** 一步一步變的組法走一步(步驟的寫法見 lib/product-compositions.mjs SEQUENCES)。找不到元素會丟錯 → 那一格記成沒量到 */
async function takeStep(page, { set, later, drag, scroll, focus, hover, click, press }) {
  const find = { timeout: 5000 }
  if (set) await page.evaluate(([next, wait]) => window.__set(next, wait), [set, later])
  if (drag !== undefined) await page.evaluate((px) => window.__drag(px), drag)
  if (scroll) await page.evaluate(`(() => { const e = ${FIND_SCROLLER}; e.scrollTop = e.scrollHeight })()`)
  if (focus) await page.locator(focus).first().focus(find)
  // force:停用的那一項不接指標,一般的 hover 會一直等它
  if (hover) await page.locator(hover).first().hover({ ...find, force: true })
  if (click) await page.locator(click).first().click(find)
  if (press) await page.keyboard.press(press)
}

/**
 * 兩張圖差幾個像素:任一色版差 ≥ 2 階就算不同(1 階是顏色換算的進位,不算)。尺寸不同 → px -1。
 * 不用 pixelmatch:它的容差 0.1 要灰階差 27 以上才算不同(245 → 255 的底色看不見),還會把 1px 的線當成抗鋸齒跳過(208 → 255 整條不見也是 0)。
 * 抗鋸齒不另外放過:同一份建置拍兩次逐像素相同(唯一的雜訊是一直轉的動畫,拍之前停在第 0 秒),所以字與弧線邊緣不同就是真的不同。
 */
export function pixelDelta(A, B) {
  if (A.width !== B.width || A.height !== B.height) return { px: -1 }
  let px = 0
  let max = 0
  const box = [A.width, A.height, -1, -1]
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]), Math.abs(A.data[i + 3] - B.data[i + 3]))
    if (d < 2) continue
    px++
    if (d > max) max = d
    const x = (i / 4) % A.width
    const y = Math.floor(i / 4 / A.width)
    if (x < box[0]) box[0] = x
    if (y < box[1]) box[1] = y
    if (x > box[2]) box[2] = x
    if (y > box[3]) box[3] = y
  }
  return { px, max, box }
}

function pngPixelDiff(dirA, dirB) {
  const { PNG } = req('pngjs')
  return (fa, fb) => {
    const [a, b] = [readFileSync(join(dirA, fa)), readFileSync(join(dirB, fb))]
    return a.equals(b) ? { px: 0 } : pixelDelta(PNG.sync.read(a), PNG.sync.read(b))
  }
}

export function diffDirs({ base, head, explain = {} }) {
  const a = JSON.parse(readFileSync(join(base, 'states.json'), 'utf8'))
  const b = JSON.parse(readFileSync(join(head, 'states.json'), 'utf8'))
  const res = compareShoots(a.states, b.states, { pixelDiff: pngPixelDiff(base, head), explain })
  const themes = a.themes.filter((t) => b.themes.includes(t))
  const stories = a.stories.filter((s) => b.stories.includes(s))
  return {
    tool: RECEIPT_TOOL, version: RECEIPT_VERSION,
    base: { shoot: resolve(base), storybook: a.storybook, source: a.source, commit: a.commit, dirty: a.dirty },
    head: { shoot: resolve(head), storybook: b.storybook, source: b.source, commit: b.commit, dirty: b.dirty },
    themes, stories, storyFiles: Object.fromEntries(stories.map((s) => [s, b.storyFiles?.[s] ?? a.storyFiles?.[s] ?? ''])), ...res,
  }
}

// ── selftest ──────────────────────────────────────────────────────────────
/** 對照組用:把瀏覽器 Tab 順序裡的第一個停點改成 tabindex=-1(只在頁面裡跑;回被拿掉的那一個的描述,找不到回 null)。 */
export const FIRST_TAB_STOP_REMOVER = `(() => {
  const sel = 'a[href], area[href], button, input, select, textarea, summary, iframe, [contenteditable=""], [contenteditable="true"], [tabindex]'
  const visible = (el) => { if (!el.getClientRects().length) return false; for (let n = el; n; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.visibility === 'hidden' || cs.display === 'none') return false; if (n.inert) return false } return true }
  const stops = [...document.querySelectorAll(sel)].filter((el) => el.tabIndex >= 0 && !el.disabled && !(el.tagName === 'INPUT' && el.type === 'hidden') && visible(el))
  const positive = stops.filter((el) => el.tabIndex > 0).sort((a, b) => a.tabIndex - b.tabIndex)
  const first = positive[0] ?? stops.find((el) => el.tabIndex === 0)
  if (!first) return null
  first.setAttribute('tabindex', '-1')
  return first.tagName + (first.getAttribute('aria-label') ? ' ' + first.getAttribute('aria-label') : '')
})()`
async function selftest() {
  let fails = 0
  const expect = (ok, what) => { console.log(`  ${ok ? '✓' : '✗'} ${what}`); if (!ok) fails++ }
  // (1) 純函式
  const st = (over = {}) => ({ 's|light|static': { shot: 'a', aria: '- button "存檔"', focus: 'body' }, 's|light|hover-c0': { shot: 'b', aria: 'x', focus: 'body' }, 's|light|click-c0': { shot: 'c', aria: 'x', focus: 'button[]@1,1,2x2' }, 's|light|tab-1': { shot: 'd', aria: 'x', focus: 'a[link]@0,0,1x1' }, ...over })
  const same = () => ({ px: 0 })
  let r = compareShoots(st(), st(), { pixelDiff: same })
  expect(r.diffs.length === 0 && r.counts.shots === 4 && r.unexplained === 0, '兩份相同 → 0 差異、4 格都算到')
  r = compareShoots(st(), st(), { pixelDiff: (a) => (a === 'b' ? { px: 1, max: 9, box: [3, 4, 3, 4] } : { px: 0 }) })
  expect(r.diffs.length === 1 && r.diffs[0].key === 's|light|hover-c0|pixel' && r.unexplained === 1, '滑過那張差 1 像素 → 報那一格、沒寫原因')
  r = compareShoots(st(), st({ 's|light|static': { shot: 'a', aria: '- button "儲存"', focus: 'body' } }), { pixelDiff: same })
  expect(r.diffs.length === 1 && /aria$/.test(r.diffs[0].key) && /存檔.*儲存/.test(r.diffs[0].detail), '讀屏樹改一個字 → 報讀屏樹、指出那一行')
  const linkTo = (port, path) => ({ 's|light|static': { shot: 'a', aria: `- /url: http://127.0.0.1:${port}/${path}`, focus: 'body' } })
  r = compareShoots(st(linkTo(39143, 'a')), st(linkTo(41591, 'a')), { pixelDiff: same })
  expect(r.diffs.length === 0, '連結只差本機連接埠 → 0 差異')
  r = compareShoots(st(linkTo(39143, 'a')), st(linkTo(41591, 'b')), { pixelDiff: same })
  expect(r.diffs.length === 1 && /aria$/.test(r.diffs[0].key), '連結的路徑不同 → 照樣報讀屏樹')
  r = compareShoots(st(), st({ 's|light|tab-1': { shot: 'd', aria: 'x', focus: 'body' } }), { pixelDiff: same })
  expect(r.diffs.length === 1 && /focus$/.test(r.diffs[0].key), '焦點落點不同 → 報焦點')
  r = compareShoots(st(), st({ 's|light|tab-1': { shot: 'd', aria: 'x', focus: 'body' } }), { pixelDiff: same, explain: { 's|light|tab*': '預期:停點順序改了(合成說明)' } })
  expect(r.unexplained === 0 && r.diffs[0].reason, '前綴說明涵蓋 → 0 處沒寫原因')
  const noisy = { 's|light|static': { shot: 'a', aria: '- button "存檔"', focus: 'body', errors: ['ResizeObserver loop'] } }
  r = compareShoots(st(), st(noisy), { pixelDiff: same })
  expect(r.unexplained === 1 && r.diffs[0].key === 's|light|static|errors' && r.diffs[0].detail.includes('沒有 → ResizeObserver loop'), '畫面一樣、頁面多丟一個錯 → 報頁面的錯')
  expect(compareShoots(st(noisy), st(noisy), { pixelDiff: same }).diffs.length === 0, '兩邊丟同一個錯 → 0 差異')
  const lack = st(); delete lack['s|light|tab-1']
  r = compareShoots(st(), lack, { pixelDiff: same })
  expect(r.missing.length === 1 && r.counts.shots === 3, '修後少一格 → missing,不算相同')
  const rc = (over = {}) => ({ tool: RECEIPT_TOOL, version: RECEIPT_VERSION, base: { commit: 'a'.repeat(40), dirty: [] }, head: { commit: 'b'.repeat(40), dirty: [] }, themes: ['light', 'dark'], stories: ['s'], storyFiles: { s: 'packages/design-system/src/components/S/s.stories.tsx' }, counts: { byKind: { static: 1, hover: 1, click: 1, tab: 1 } }, diffs: [], missing: [], unexplained: 0, ...over })
  expect(receiptProblems(rc()).length === 0, '合格收據 → 0 問題')
  for (const [version, release] of [[1, V2_LAST_RELEASE], [2, '0.1.0-beta.169']]) expect(receiptProblems(rc({ version }), { release }).some((p) => p.includes('--diff')) && !receiptNotes(rc({ version }), { release }).length, `v${version} 的收據(${release})→ 紅、說要用原始量測重算`)
  const v2 = { release: V2_LAST_RELEASE }
  expect(receiptProblems(rc({ version: 2 }), v2).length === 0 && receiptNotes(rc({ version: 2 }), v2).length === 1, `v2 的收據(${V2_LAST_RELEASE})→ 照收、印一行舊量法`)
  expect(receiptProblems(rc({ version: 2, unexplained: 1, diffs: [{ key: 'k', detail: 'd', reason: null }] }), v2).length === 1 && receiptNotes(rc(), v2).length === 0, 'v2 照收時其餘判定照舊;v3 不印舊量法')
  const key = 's|light|static'
  const sample = (fields) => st({ [key]: { ...st()[key], ...fields } })
  for (const [label, fields] of [
    ['讀屏樹失敗', { error: '讀屏樹讀取失敗' }], ['舊版讀取錯誤', { aria: '(讀不到:timeout)' }],
    ['讀屏樹', { aria: undefined }], ['焦點', { focus: undefined }], ['截圖', { shot: '' }],
  ]) {
    const bad = sample(fields)
    const blocked = [[bad, bad], [bad, st()], [st(), bad]].every(([base, head]) => {
      const result = compareShoots(base, head, { pixelDiff: same, explain: { '*': '已說明差異' } })
      return result.missing.length === 1 && result.missing[0].key === key && result.counts.shots === 3 &&
        result.counts.aria.same === 3 && result.counts.focus.same === 3 && receiptProblems(rc({ missing: result.missing })).length > 0
    })
    expect(blocked, `${label} 單邊或雙邊缺測，寫了差異說明仍要攔下`)
  }
  r = compareShoots(sample({ aria: '' }), sample({ aria: '' }), { pixelDiff: same })
  expect(r.missing.length === 0 && r.counts.aria.same === 4, '成功讀到相同的空樹仍可比較')
  expect(receiptProblems(rc({ themes: ['light'] })).some((p) => p.includes('深色')), '只拍淺色 → 紅')
  expect(receiptProblems(rc({ counts: { byKind: { static: 1, hover: 0, click: 1, tab: 1 } } })).some((p) => p.includes('hover')), '沒有滑過格 → 紅')
  expect(receiptProblems(rc({ unexplained: 1, diffs: [{ key: 'k', detail: 'd', reason: null }] })).some((p) => p.includes('沒寫原因')), '有沒寫原因的差異 → 紅')
  expect(receiptProblems(rc({ head: { commit: 'b'.repeat(40), dirty: ['x.tsx'] } })).some((p) => p.includes('未提交')), '修後建置 dirty → 紅')
  expect(receiptProblems(rc({ storyFiles: {} })).some((p) => p.includes('storyFiles')), '沒記範例出自哪一支 story 檔 → 紅')
  // 像素比法:整塊底色 245 → 255、1px 線 208 → 255 都要算到;差 1 階與完全相同是 0;尺寸不同是 -1
  const image = (paint, width = 40, height = 30) => { const data = new Uint8ClampedArray(width * height * 4).fill(255); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([paint(x, y), paint(x, y), paint(x, y)], (y * width + x) * 4); return { data, width, height } }
  const white = image(() => 255)
  const [block, line, step] = [image(() => 245), image((x) => (x === 20 ? 208 : 255)), image(() => 254)].map((img) => pixelDelta(img, white))
  expect(block.px === 1200 && block.max === 10, `整塊底色 245 → 255 → ${block.px} 像素不同`)
  expect(line.px === 30 && line.box.join() === '20,0,20,29', `1px 直線 208 → 255 → ${line.px} 像素不同`)
  expect(step.px === 0 && pixelDelta(white, white).px === 0 && pixelDelta(white, image(() => 255, 41)).px === -1, '差 1 階、完全相同 → 0;尺寸不同 → -1')
  await (await import('../lib/timing-table.mjs')).timingSelftest(expect)
  // (2) 瀏覽器:同一份建置拍兩次 + 注入三種改動
  const sb = arg('storybook', '')
  if (!sb) { console.log('  ⚠ 沒給 --storybook:瀏覽器那一半沒量到(不是通過)') }
  else {
    const filter = (arg('filter', 'design-system-components-datatable-展示--inline-edit')).split(',')
    const tmp = mkdtempSync(join(tmpdir(), 'state-compare-'))
    if (!existsSync(tmp)) throw new Error('mktemp 失敗')
    const opt = { storybook: sb, filter, themes: ['light'], cells: 2, tabs: 2, log: () => {} }
    await shoot({ ...opt, out: join(tmp, 'a') })
    await shoot({ ...opt, out: join(tmp, 'b') })
    let d = diffDirs({ base: join(tmp, 'a'), head: join(tmp, 'b') })
    expect(d.counts.shots > 0 && d.diffs.length === 0 && d.missing.length === 0, `同一份建置拍兩次 → 0 差異(${d.counts.shots} 格;儀器穩定)`)
    // 低對比的底色與 1px 線,放在視窗以下(整頁都要比到):200×40 的方塊與它左邊一條線,底 245 → 255、線 208 → 255,各要紅
    const patch = (bg, rule) => `document.body.insertAdjacentHTML('beforeend', '<div style="position:absolute;left:0;top:1500px;width:200px;height:40px;background:rgb(${bg},${bg},${bg});border-left:1px solid rgb(${rule},${rule},${rule})"></div>')`
    const low = { ...opt, staticOnly: true }
    for (const [name, bg, rule] of [['p0', 245, 208], ['p1', 255, 208], ['p2', 245, 255]]) await shoot({ ...low, out: join(tmp, name), injectJs: patch(bg, rule) })
    for (const [name, what, px] of [['p1', '底色 245 → 255', 199 * 40], ['p2', '1px 線 208 → 255', 40]]) {
      d = diffDirs({ base: join(tmp, 'p0'), head: join(tmp, name) })
      expect(d.counts.shots > 0 && d.diffs.length === d.counts.shots && d.diffs.every((x) => x.detail.startsWith(`${px} 像素不同`)), `視窗以下的${what} → 紅(${d.diffs[0]?.detail ?? '0 差異'})`)
    }
    // 拍圖那一刻不能動到焦點:開著日曆、焦點在日期格上的一頁比視窗高(拍的時候改視窗大小 → 浮層先藏起來、焦點掉到 body)
    const tall = { ...low, filter: ['design-system-components-datepicker-設計規格--calendar-tokens'] }
    for (const name of ['t0', 't1', 't2']) await shoot({ ...tall, out: join(tmp, name) })
    const kept = ['t0', 't1', 't2'].flatMap((name) => Object.values(JSON.parse(readFileSync(join(tmp, name, 'states.json'), 'utf8')).states))
    expect(kept.length === 3 && kept.every((x) => !x.error && x.focus.startsWith('button[]')), `拍比視窗高的一頁 3 次 → 焦點都留在日期格(${kept.map((x) => x.error ?? x.focus).join(' / ')})`)
    await shoot({ ...opt, out: join(tmp, 'c'), injectCss: ':is([role="cell"],[role="gridcell"],button):hover{background:rgb(255,0,255)!important}' })
    d = diffDirs({ base: join(tmp, 'a'), head: join(tmp, 'c') })
    const px = d.diffs.filter((x) => x.key.endsWith('|pixel'))
    expect(px.length > 0 && px.every((x) => /\|(hover|click)-c\d\|pixel$/.test(x.key)), `滑過時底色變 → 只有滑過 / 點擊格紅(${px.map((x) => x.key.split('|')[2]).join(',')}),靜止格不紅`)
    await shoot({ ...opt, out: join(tmp, 'e'), injectJs: 'document.querySelector("#storybook-root button, #storybook-root [role=checkbox]")?.setAttribute("aria-label", "selftest-改名")' })
    d = diffDirs({ base: join(tmp, 'a'), head: join(tmp, 'e') })
    expect(d.diffs.some((x) => x.key.endsWith('|static|aria')), '改一個 aria-label → 靜止格讀屏樹紅')
    // 拿掉「真正的」第一個停點:照瀏覽器的 Tab 順序算(看得見、沒停用、tabindex ≥ 0;正數 tabindex 先、其餘照文件順序)——
    // 只取選擇器的第一個命中會取到看不見的元素(Storybook 的錯誤畫面按鈕),第 1 下 Tab 照舊落在同一處,對照組就假綠
    await shoot({ ...opt, out: join(tmp, 'f'), injectJs: FIRST_TAB_STOP_REMOVER })
    d = diffDirs({ base: join(tmp, 'a'), head: join(tmp, 'f') })
    expect(d.diffs.some((x) => /\|tab-1\|focus$/.test(x.key)), '拿掉第一個停點 → 第 1 下 Tab 的焦點落點紅')
  }
  // (3) 滑過要等 500 毫秒才開的提示:換掉提示的底色 → 滑過格紅(只等幾個影格的寫法拍不到提示,這一格會是 0 差異)
  if (sb) {
    const tmp = mkdtempSync(join(tmpdir(), 'state-compare-tip-'))
    if (!existsSync(tmp)) throw new Error('mktemp 失敗')
    const opt = { storybook: sb, filter: ['design-system-components-infotooltip-展示--metric-label'], themes: ['light'], cells: 1, tabs: 1, log: () => {} }
    await shoot({ ...opt, out: join(tmp, 'a') })
    await shoot({ ...opt, out: join(tmp, 'g'), injectCss: '[role=tooltip][data-side]{background:rgb(255,0,0)!important}' })
    const d = diffDirs({ base: join(tmp, 'a'), head: join(tmp, 'g') })
    expect(d.diffs.some((x) => /\|hover-c0\|pixel$/.test(x.key)) && !d.diffs.some((x) => x.key.includes('|static|')), '換掉提示的底色 → 滑過格紅、靜止格不紅')
  }
  // (3b) 圖與程式片段故意晚到 1.5 秒:等 → 跟準時到的那一次 0 差異;拿掉那一步等待 → 點開那一格紅(證明真的晚到、也證明是那一步在擋)
  if (sb) {
    const tmp = mkdtempSync(join(tmpdir(), 'state-compare-late-'))
    if (!existsSync(tmp)) throw new Error('mktemp 失敗')
    const opt = { storybook: sb, filter: ['design-system-components-fileviewer-展示--gmail-attachment-preview'], themes: ['light'], cells: 1, tabs: 1, log: () => {} }
    // 點下去才掛上的同站圖片(示範圖在請求送出前就換成本機的,攔不到、晚不了)
    const addImage = "document.addEventListener('click', () => { const i = new Image(); i.src = 'favicon.svg?late'; i.style.cssText = 'position:fixed;left:0;bottom:0;width:80px;height:80px;z-index:99999'; document.body.append(i) }, { once: true, capture: true })"
    for (const [name, what, extra, url] of [['chunk', '檢視器的程式片段', {}, '**/assets/image-renderer-*.js'], ['image', '圖', { injectJs: addImage }, /favicon\.svg\?late/]]) {
      const late = { url, ms: 1500 }
      await shoot({ ...opt, ...extra, out: join(tmp, name) })
      await shoot({ ...opt, ...extra, late, out: join(tmp, `${name}-late`) })
      await shoot({ ...opt, ...extra, late, waitForLoads: false, out: join(tmp, `${name}-early`) })
      const [waited, early] = ['late', 'early'].map((how) => diffDirs({ base: join(tmp, name), head: join(tmp, `${name}-${how}`) }))
      expect(waited.counts.shots === 4 && !waited.diffs.length && !waited.missing.length, `${what}晚到 → 等到才拍,0 差異(${waited.diffs[0]?.key ?? waited.missing[0]?.why ?? `${waited.counts.shots} 格`})`)
      expect(early.diffs.some((x) => x.key.endsWith('|click-c0|pixel')) && early.diffs.every((x) => x.key.includes('|click-c0|')), `${what}晚到、拿掉等待 → 只有點開那一格紅(${early.diffs.map((x) => x.key.split('|').slice(2).join(' ')).join('、') || '0 差異'})`)
    }
  }
  // (4) 產品寫法:同一棵樹拍兩次 → 0 差異;元件的框圖層佔掉產品自己的 `after:`(0.1.0-beta.168 真的壞過,公開範例一張都不變)→ 只有自己寫 `after:` 的那一種靜止格紅
  if (flag('source')) {
    const { mutantFor, replaceOnce } = await import('../lib/ds-source-harness.mjs')
    const tmp = mkdtempSync(join(tmpdir(), 'state-compare-source-'))
    if (!existsSync(tmp)) throw new Error('mktemp 失敗')
    const opt = { source: ROOT, filter: ['sa_plain', 'sa_afterBar'], themes: ['light'], jobs: 1, log: () => {} }
    await shootSource({ ...opt, out: join(tmp, 'a') })
    await shootSource({ ...opt, out: join(tmp, 'b') })
    let d = diffDirs({ base: join(tmp, 'a'), head: join(tmp, 'b') })
    expect(d.counts.shots === 6 && !d.diffs.length && !d.missing.length, `同一棵樹拍兩次 → 0 差異(${d.counts.shots} 格)`)
    expect(receiptProblems(d).length > 0, '產品寫法的輸出拿去當交件收據 → 紅')
    const broken = mutantFor(ROOT, 'components/ScrollArea/scroll-area.tsx', (src) => replaceOnce(src, /const \[viewport, setViewport\] = /, "if (String(className).includes('after:')) throw new Error('selftest-丟錯')\n  const [viewport, setViewport] = "))
    await shootSource({ ...opt, out: join(tmp, 'x'), mutate: broken })
    broken.assertApplied()
    d = diffDirs({ base: join(tmp, 'x'), head: join(tmp, 'x') })
    expect(d.missing.length === 1 && d.missing[0].key.startsWith('sa_afterBar|') && d.missing[0].why.includes('selftest-丟錯'), `兩邊丟同一個錯 → 算沒拍到,不算相同(${d.missing.map((m) => m.key).join('、') || '0 格'})`)
    const taken = mutantFor(ROOT, 'components/ScrollArea/scroll-area.tsx', (src) => replaceOnce(src, /className=\{cn\('relative flex flex-col overflow-hidden', className\)\}/, "className={cn('relative flex flex-col overflow-hidden after:pointer-events-none after:absolute after:inset-0', className)}"))
    await shootSource({ ...opt, out: join(tmp, 'c'), mutate: taken })
    taken.assertApplied()
    d = diffDirs({ base: join(tmp, 'a'), head: join(tmp, 'c') })
    const red = [...new Set(d.diffs.filter((x) => x.key.endsWith('|static|pixel')).map((x) => x.key.split('|')[0]))]
    expect(red.join() === 'sa_afterBar', `框圖層佔掉產品的 after: → 只有自己寫 after: 的那一種紅(${red.join('、') || '0 種'})`)
    // 一步一步變的組法:同一棵樹兩次 0 差異;三種 0.1.0-beta.168 真的壞過的寫法各自紅在對的那一步,別種不紅
    const steps = { source: ROOT, filter: ['seq-peopleFixed-block', 'seq-popGrow', 'seq-popSide'], themes: ['light'], jobs: 1, log: () => {} }
    await shootSource({ ...steps, out: join(tmp, 's0') })
    await shootSource({ ...steps, out: join(tmp, 's1') })
    d = diffDirs({ base: join(tmp, 's0'), head: join(tmp, 's1') })
    expect(d.counts.shots === 12 && !d.diffs.length && !d.missing.length, `一步一步變,同一棵樹兩次 → 0 差異(${d.counts.shots} 格${d.missing[0] ? `;${d.missing[0].key} ${d.missing[0].why}` : ''})`)
    await shootSource({ ...steps, filter: ['seq-popGrow', 'sa_plain'], out: join(tmp, 'both') })
    const both = JSON.parse(readFileSync(join(tmp, 'both', 'states.json'), 'utf8')).states
    expect(Object.keys(both).length === 6 && Object.values(both).every((x) => !x.error), `兩族一起拍、只用一個瀏覽器的工人 → 都拍到(${Object.keys(both).length} 格)`)
    const broke = async (name, file, apply, extra = {}) => {
      const mutant = mutantFor(ROOT, file, apply)
      await shootSource({ ...steps, ...extra, out: join(tmp, name), mutate: mutant })
      mutant.assertApplied()
      return diffDirs({ base: join(tmp, 's0'), head: join(tmp, name) })
    }
    const scenesOf = (list) => [...new Set(list.map((x) => x.key.split('|')[0]))].join('、')
    d = await broke('unwatched', 'lib/hug-room.ts', (src) => replaceOnce(src, /, \.\.\.\(entry\.outer \? \[entry\.outer\] : \[\]\)\]/, ']'))
    expect(scenesOf(d.diffs) === 'seq-peopleFixed-block' && d.diffs.every((x) => /narrow|back/.test(x.key)) && !d.missing.length, `寫死寬的多人欄不看外層 → 只有拖外框的那幾步紅(${d.diffs.map((x) => x.key.split('|').slice(2).join(' ')).join('、') || '0 處'})`)
    // 深色也要看得見:同一個弄壞,深色那幾步的畫面也要不同(底色寫死白的時候,深色的淺色字全看不見,只有讀屏不同)
    const dark = { ...steps, filter: ['seq-peopleFixed-block'], themes: ['dark'] }
    await shootSource({ ...dark, out: join(tmp, 'd0') })
    await broke('unwatched-dark', 'lib/hug-room.ts', (src) => replaceOnce(src, /, \.\.\.\(entry\.outer \? \[entry\.outer\] : \[\]\)\]/, ']'), dark)
    d = diffDirs({ base: join(tmp, 'd0'), head: join(tmp, 'unwatched-dark') })
    expect(d.diffs.some((x) => x.key.endsWith('|pixel')), `深色:同一個弄壞,畫面也紅(${d.diffs.map((x) => x.key.split('|').slice(2).join(' ')).join('、') || '0 處'})`)
    d = await broke('loud', 'lib/watch-scrollable.ts', (src) => replaceOnce(src, /\n {2}changed\.observe\(region\.closest\([^\n]*/, ''))
    expect(scenesOf(d.diffs) === 'seq-popGrow' && d.diffs.every((x) => x.key.endsWith('|errors')), `小窗開著、觸發鈕變高時多丟錯誤(畫面一樣)→ 只有頁面的錯紅(${d.diffs.map((x) => x.key).join('、') || '0 處'})`)
    d = await broke('stuck', 'components/Popover/popover.tsx', (src) => replaceOnce(src, /(avoidCollisions = true, collisionPadding = OVERLAY_COLLISION_PADDING, hideWhenDetached[^\n]*=> \{\n)/, "$1  if (className === 'by-side') for (;;);\n"), { stepCapMs: 5000 })
    expect(d.missing.length === 1 && d.missing[0].key.startsWith('seq-popSide|') && d.missing[0].why.includes('沒有反應') && d.counts.shots === 11 && !d.diffs.length, `頁面卡死 → 只有那一格沒量到,其他照拍(${d.missing.map((m) => `${m.key} ${m.why}`).join('、') || '0 格'};拍到 ${d.counts.shots} 格)`)
  }
  console.log(fails ? `✗ selftest FAIL ${fails}` : '✓ selftest PASS')
  return fails ? 1 : 0
}

/** 組法對照的結果:同一種差異併成一行(同一個根因常常讓上百種組法一起不同);有沒寫原因的差異或有一邊沒拍到 = 1 */
function printSourceDiff(r, receipt) {
  const c = r.counts
  console.log(`產品寫法對照(只給人比對,不當交件收據):${r.stories.length} 種組法 × ${r.themes.join('/')},${c.shots} 格(靜止 ${c.byKind.static}、捲過 ${c.byKind.scroll ?? 0}、鍵盤聚焦 ${c.byKind.tab})`)
  console.log(`  像素相同 ${c.same}、不同 ${c.differ};讀屏樹不同 ${c.aria.differ};焦點落點不同 ${c.focus.differ};兩邊沒都拍到 ${r.missing.length}`)
  const groups = new Map()
  for (const d of [...r.diffs, ...r.missing.map((m) => ({ key: m.key, detail: m.why, reason: null }))]) {
    const [id, ...rest] = d.key.split('|')
    const group = `${d.reason ? '·' : '✗'} ${id.split('_')[0]} ${rest.join('|')} ${d.detail}${d.reason ? ` —— ${d.reason}` : ''}`
    groups.set(group, [...(groups.get(group) ?? []), id])
  }
  for (const [group, ids] of [...groups].sort((a, b) => b[1].length - a[1].length)) console.log(`  ${group}(${ids.length} 種:${ids.slice(0, 6).join('、')}${ids.length > 6 ? ' …' : ''})`)
  console.log(`  完整清單 ${receipt}`)
  return r.unexplained || r.missing.length ? 1 : 0
}

const TIMING_MODE = 'timing'
/** 整張量過的另存一份在 git 目錄(跟技能執行紀錄同一個根),release:status「防線健康」拿它判這一版的表格量過沒有 */
async function saveTiming(receipt, timingRecordFile) {
  const { ensureRuntimeEvidenceRoot, prepareRuntimeEvidenceFile } = await import('../lib/governance-runtime-evidence.mjs')
  ensureRuntimeEvidenceRoot({ repoRoot: ROOT })
  const file = prepareRuntimeEvidenceFile({ repoRoot: ROOT, relativePath: timingRecordFile(receipt) })
  writeFileSync(file, `${JSON.stringify(receipt)}\n`, { mode: 0o600 }); console.log(`執行紀錄 ${file}`)
}
/** 分幾台各量一份的收據合成整張(規則 → ../lib/timing-table.mjs mergeTiming)。不開瀏覽器;合不成或大半沒有數字 = 1,不寫紀錄 */
async function timingMerge() {
  const [{ mergeTiming, formatTimingTable, timingSummary, timingRecordFile }, { createHash }] = await Promise.all([import('../lib/timing-table.mjs'), import('node:crypto')])
  const files = arg('merge').split(',').filter(Boolean), texts = files.map((file) => readFileSync(file)), named = (b) => b.version ?? b.commit.slice(0, 9)
  let receipt
  try { receipt = mergeTiming(texts.map((text) => JSON.parse(text)), files.map((file, i) => ({ file, sha256: createHash('sha256').update(texts[i]).digest('hex') }))) } catch (error) { console.error(error.message); return 1 }
  const sides = Object.fromEntries(['base', 'head', 'ref'].filter((side) => receipt[side]).map((side) => [side, named(receipt[side])]))
  for (const line of [...formatTimingTable(receipt.cells, sides), '', ...timingSummary(receipt.count, { ref: sides.ref ?? null })]) console.log(line)
  for (const part of receipt.parts) console.log(`合自 ${part.file}(${part.states.join('、')};${part.seconds} 秒,負載 ${part.load.join('–')};sha256 ${part.sha256})`)
  if (arg('receipt')) { writeFileSync(arg('receipt'), JSON.stringify(receipt, null, 1)); console.log(`收據 ${arg('receipt')}`) }
  if (!receipt.whole) { console.log('⚠ 大半的格沒有數字,不算量過整張表:不記執行紀錄'); return 1 }
  await saveTiming(receipt, timingRecordFile)
  return 0
}
/** 表格反應快慢的整張表(操作與判法 → ../lib/timing-table.mjs;怎麼量 → ../lib/timing-measure.mjs)。第一版只印表、寫收據,變慢也回 0;大半的格沒有數字 = 1 */
async function timing() {
  const dirs = Object.fromEntries(['base', 'head', 'ref'].map((side) => [side, arg(side)]).filter(([, dir]) => dir).map(([side, dir]) => [side, resolve(dir)]))
  const bad = Object.values(dirs).filter((dir) => !existsSync(join(dir, 'index.json')))
  if (!dirs.base || !dirs.head || bad.length) { console.error(`用法:--timing --base=<起點 storybook-static> --head=<修後 storybook-static> [--ref=<更早一版>] [--receipt=<收據.json>]${bad.length ? `;不是 Storybook 建置:${bad.join('、')}` : ''}`); return 2 }
  const [{ runTimingTable, formatTimingTable, countTiming, timingSummary, timingDoubts, wholeTable, timingRecordFile, TIMING_VERSION, MIN_DIFF_MS, ACCEPT_MS, ACCEPT_SHARE, STATES }, { prepareBuild, measureOnce, STORY }, { startA11yStaticServer }, { loadavg, cpus }] = await Promise.all([import('../lib/timing-table.mjs'), import('../lib/timing-measure.mjs'), import('../lib/a11y-static-server.mjs'), import('node:os')])
  const cpu = Number(arg('cpu', '1')), only = arg('ops') ? arg('ops').split(',') : null, states = arg('states') ? arg('states').split(',') : STATES.map(([id]) => id)
  const load = () => +loadavg()[0].toFixed(1), loads = [load()], from = Date.now()
  if (loads[0] > cpus().length / 2) console.log(`⚠ 機器正在忙(負載 ${loads[0]}、${cpus().length} 核):兩邊會一起慢,抖動變大,小的差會看不出來`)
  const builds = {}, spent = {}
  try {
    for (const [side, dir] of Object.entries(dirs)) {
      let info = {}
      try { info = JSON.parse(readFileSync(join(dir, 'build-info.json'), 'utf8')) } catch {}
      const build = { label: side, dir, commit: info.commit ?? null, version: info.version ?? null, dirty: info.dirty ?? [], server: await startA11yStaticServer({ rootDirectory: dir, defaultFile: 'iframe.html' }) }
      builds[side] = build
    }
    // 比的是不是兩份不一樣、說得出是哪一版的建置:開跑前先講,不要等半小時
    const sideOf = (b) => b && { storybook: b.dir, commit: b.commit, version: b.version, dirty: b.dirty }
    const doubts = timingDoubts(Object.fromEntries(Object.entries(builds).map(([side, b]) => [side, sideOf(b)])))
    for (const doubt of doubts) console.log(`⚠ ${doubt}`)
    for (const build of Object.values(builds)) build.geometry = await prepareBuild(build)
    const sides = Object.fromEntries(Object.entries(builds).map(([side, b]) => [side, b.version ?? side]))
    const all = !only && states.length === STATES.length
    // 每一輪都寫一次:一張表要半小時上下,中途停掉還有已經量到的(whole: false = 不是整張量過的表)
    const receiptOf = (cells, done) => { const count = countTiming(cells); return { tool: RECEIPT_TOOL, mode: TIMING_MODE, version: TIMING_VERSION, at: new Date().toISOString(), story: STORY, base: sideOf(builds.base), head: sideOf(builds.head), ...(builds.ref ? { ref: sideOf(builds.ref) } : {}), ...(doubts.length ? { doubts } : {}), whole: wholeTable(count, { done, all }), cpu, minDiffMs: MIN_DIFF_MS, accept: [ACCEPT_MS, ACCEPT_SHARE], seconds: Math.round((Date.now() - from) / 1000), load: loads, count, cells } }
    const write = (receipt) => writeFileSync(arg('receipt'), JSON.stringify(receipt, null, 1))
    const cells = await runTimingTable({
      sides, only, states,
      measure: async (side, state, ops, round) => {
        const began = Date.now()
        try { return await measureOnce({ build: builds[side === 'again' ? 'base' : side], state, ops, round, cpu }) } finally { spent[state] = (spent[state] ?? 0) + (Date.now() - began) / 1000 }
      },
      onRound: ({ batch, round, cells: ran, left, snapshot }) => { loads.push(load()); if (arg('receipt')) write(receiptOf(snapshot(), false)); console.log(`  ${batch ? '可疑的重量' : '篩選'} 第 ${round + 1} 輪:量了 ${ran} 個數字,還沒定的 ${left} 個(${Math.round((Date.now() - from) / 1000)} 秒,負載 ${loads.at(-1)})`) },
    })
    const receipt = receiptOf(cells, true), { count, seconds } = receipt, nameOf = (side) => `${sides[side]}${builds[side].commit ? `(${builds[side].commit.slice(0, 9)})` : ''}`
    console.log(`\n表格反應快慢:${nameOf('base')} → ${nameOf('head')}${builds.ref ? `,另比 ${nameOf('ref')}` : ''};毫秒,中位${cpu > 1 ? `;處理器放慢 ${cpu} 倍` : ''};範例 ${STORY}\n`)
    for (const line of formatTimingTable(cells, sides, { only, states })) console.log(line)
    console.log('')
    for (const line of timingSummary(count, { ref: builds.ref ? sides.ref : null })) console.log(line)
    console.log(`花了 ${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒(負載 ${Math.min(...loads)}–${Math.max(...loads)};${STATES.filter(([id]) => spent[id]).map(([id, label]) => `${label} ${Math.round(spent[id])} 秒`).join('、')})`)
    console.log(`差不到 ${MIN_DIFF_MS} 毫秒的不算變慢;慢 ${ACCEPT_MS} 毫秒或起點的 ${ACCEPT_SHARE * 100}%(取大的)以內就看得出來,才寫「沒變慢」。這次只印表、不擋`)
    for (const doubt of doubts) console.log(`⚠ ${doubt}`)
    if (arg('receipt')) { write(receipt); console.log(`收據 ${arg('receipt')}`) }
    if (receipt.whole) await saveTiming(receipt, timingRecordFile)
    else if (all) console.log('⚠ 大半的格沒有數字,不算量過整張表:不記執行紀錄')
    return count.cells && (!all || receipt.whole) && count.missing.length + count.few.length < count.cells ? 0 : 1
  } finally { for (const build of Object.values(builds)) await build.server.stop() }
}

async function main() {
  if (flag('selftest')) return selftest()
  if (flag('timing')) return arg('merge') ? timingMerge() : timing()
  if (flag('shoot')) {
    const sb = arg('storybook'); const out = arg('out'); const source = arg('source')
    if (source && out) {
      const r = await shootSource({ source: resolve(source), out, filter: arg('filter', '').split(',').filter(Boolean), themes: arg('themes', 'light,dark').split(','), jobs: Number(arg('jobs', '3')), dpr: Number(arg('dpr', '1')) })
      console.log(`✓ 拍完 ${r.stories} 種組法、${r.shots} 格 → ${out}/states.json`)
      return 0
    }
    if (!sb || !out || !existsSync(join(sb, 'index.json'))) { console.error('用法:--shoot --storybook=<storybook-static> --out=<資料夾>'); return 2 }
    const r = await shoot({ storybook: sb, out, filter: arg('filter', '').split(',').filter(Boolean), themes: arg('themes', 'light,dark').split(','), staticOnly: flag('static-only'), jobs: Number(arg('jobs', '1')), cells: Number(arg('cells', '6')), tabs: Number(arg('tabs', '5')), injectCss: arg('inject-css', ''), injectJs: arg('inject-js', '') })
    console.log(`✓ 拍完 ${r.stories} 則範例、${r.shots} 格 → ${out}/states.json`)
    return 0
  }
  if (flag('diff')) {
    const base = arg('base'); const head = arg('head'); const receipt = arg('receipt')
    if (!base || !head || !receipt) { console.error('用法:--diff --base=<起點輸出> --head=<修後輸出> --receipt=<收據.json> [--explain=<說明.json>]'); return 2 }
    const explain = arg('explain') ? JSON.parse(readFileSync(arg('explain'), 'utf8')) : {}
    const r = diffDirs({ base, head, explain })
    writeFileSync(receipt, JSON.stringify(r, null, 1))
    const c = r.counts
    if (r.base.source || r.head.source) return printSourceDiff(r, receipt)
    console.log(`逐狀態對照:${r.stories.length} 則 × ${r.themes.join('/')},${c.shots} 格(靜止 ${c.byKind.static}、滑過 ${c.byKind.hover}、點擊 ${c.byKind.click}、Tab ${c.byKind.tab})`)
    console.log(`  像素相同 ${c.same}、不同 ${c.differ};讀屏樹相同 ${c.aria.same}、不同 ${c.aria.differ};焦點落點相同 ${c.focus.same}、不同 ${c.focus.differ};兩邊沒都拍到 ${r.missing.length}`)
    for (const d of r.diffs) console.log(`  ${d.reason ? '·' : '✗'} ${d.key} ${d.detail}${d.reason ? ` —— ${d.reason}` : ''}`)
    const problems = receiptProblems(r)
    for (const p of problems) console.log(`  ✗ ${p}`)
    console.log(problems.length ? `收據 ${receipt}(${problems.length} 項要處理)` : `✓ 收據 ${receipt}`)
    return problems.length ? 1 : 0
  }
  console.error('用法見檔頭(--shoot / --diff / --selftest)')
  return 2
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main()
