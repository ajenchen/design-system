#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#錯誤說明 「**何時出現**:LinkInput 自己驗出不合法時(上方第 1、3 點:離開欄位 / Enter 結算出來的),框下一行」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#字數計數 「**位置**:畫在 Field **說明那一行的右端** —— 說明在左、計數靠右;說明換行時計數停在第一行的右端。**沒有說明時那一行只有計數**(一樣靠右)。」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#字數計數 「**上限** = 控件的原生 `maxLength`(不另開數字參數,命名照 HTML)。」
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#驗證時機 「**Focus 中不顯示錯誤**——即使輸入內容不合法,focus 狀態不驗證、不顯示 error」
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#驗證 「**紅框與說明等這一下按完才出現**」
 * @gate-contract
 *   保證: LinkInput 網址不合法時自帶一行錯誤說明(link-input.spec.md「驗證」段「錯誤說明」,2026-11-22,user 11-22 確認頁拍板丙)在真瀏覽器裡 ——
 *     E1 單獨用:打不是網址的字、Tab 離開 → 框下一行預設說明(FieldError:role="alert")、離框下緣 4px(欄位放在 gap 16 的 flex 直欄裡也是 4px,
 *        容器的 gap 不得疊進來);輸入框 aria-invalid,
 *        aria-describedby 連得到這一行(WCAG 3.3.1)、aria-errormessage 指到同一行;onInvalidChange 收到 true + 草稿
 *     E2 接著打字 → 說明消失、aria-describedby 不再指它;onInvalidChange 收到 false
 *     E3 不合法的字按 Enter → 說明出現、焦點留在輸入框(說明出現不讓輸入框重掛)
 *     E7 外部存進來、本身不是網址的值照 blur 驗證(form-validation.spec.md「驗證時機」規則 1–2):一掛上不紅、沒有說明;
 *        點進去 / Tab 進來、還沒離開也不驗
 *     E4 errorText 換字生效(上一格離開欄位之後)
 *     E5 包在 Field 裡(使用端的 FieldError 沒字)、離開之後 → 說明畫在 Field 的錯誤區:欄裡只有一行、在說明文字下面、間距 = Field 欄內 gap、
 *        id = 輸入框 aria-errormessage 且在 aria-describedby 裡
 *     E6 包在 Field 裡、使用端自己的 FieldError 有字、離開之後(LinkInput 自己也驗出不合法)→ 只有使用端那一行(不出兩行)
 *     E8 打不合法的字、直接用滑鼠按緊接在下方的按鈕(BL-1026;form-validation.spec.md 規則 2):按著時沒有紅框與說明、按鈕沒被推走,
 *        onInvalidChange 已經收到 true;放開 → 這一下落在按鈕上(次數 1),紅框與說明才出現;錯誤已經在畫面上再按一次 → 那一行不先消失,也按得到
 *     E9 按的是送出鈕,它看到這格不合法就擋下、把焦點放回欄位 → 紅框與說明照樣出現、回報還是 true(不能只看到「按了沒反應」)
 *     E10 按的是外部換值的按鈕(從鉛筆進來改到一半)→ 新的網址照收、切回連結,延後的錯誤不補報
 *   保證(2026-11-26 加,同一個機制「控件交給 Field 畫在欄裡的一行」的第二個用法):Input / Textarea 的字數計數
 *   (field-controls.spec.md「字數計數」;第五輪決策卡 C7 user 點選「A:放在說明那一行的右端(「12 / 100」);沒有說明時那一行只有計數」)——
 *     C1 有說明:計數跟說明同一行、在說明右邊、右緣 = 框右緣、那一行離框下緣 4px;字級 / 顏色 = 說明文字;看得見「字數 / 上限」
 *     C2 沒有說明:那一行只有計數、在右端、緊接框下 4px,字級 / 顏色同說明
 *     C3 打字後計數 = 輸入框目前的字數;打超過上限(原生 maxLength)擋住,停在上限
 *     C4 讀屏:aria-describedby 連得到計數那一格、念的是含字數與上限的整句(看得見的「n / max」隱藏);
 *        播報區 role="status" + polite、在那一格外面、打字前空白;停下來之後焦點還在 → 念一次目前的整句
 *     C5 單獨用(不在 Field 裡、夾具沒給 id):框下 4px 一行只有計數、右端、describedby 連得到;打字停下來之後焦點還在 → 念一次目前的整句
 *        (播報以 id 找輸入元素,單獨用又沒給 id 時控件自動給一個;2026-11-26 規格核對抓到單獨用永遠不念)
 *   保證(2026-12-01 加,BL-139 乙;user 2026-12-01「…然後決策頁其他的部分照你建議」= 研究建議乙「預設擋住,產品可開可以超打」):超過上限
 *   (field-controls.spec.md「字數計數」超過上限;那一行同 E 組經 registerControlError 畫在 Field 的錯誤區)——
 *     C6 擋住模式、外部給的值本來就超過:計數一掛上就是錯誤色(= 同頁 FieldError 的顏色)、還沒離開不報錯;
 *        allowOverLimit:打超過上限照樣進得來、計數當下變錯誤色、讀屏句念「超過上限 N 字」、還在欄位裡沒有紅框 / aria-invalid / 那一行
 *     C7 離開欄位 → 紅框 + aria-invalid + Field 錯誤區正好一行「超過上限 N 字」(role="alert",在說明那一行下面、id = aria-errormessage、在 describedby 裡);
 *        擋住模式的外部超過值離開後也一樣
 *     C8 開始編輯 → 紅框與那一行收掉、計數仍錯誤色;刪到上限 → 計數回說明色、讀屏句回「上限 N 字」;上限以內離開不報錯
 *     C9 單獨用:離開後計數那一行下面 4px 一行(role="alert"、describedby / errormessage 指到它);
 *        useFormValidation 表單:一開始就超過、沒離開過的欄位按送出也算錯(欄位下方一行、紅框、焦點移到它、onSubmit 沒被呼叫)
 *     C10 唯讀 / 停用的框外部值超過上限:超過上限只在可編輯的框 —— 計數不是錯誤色(唯讀 = 說明色)、讀屏照念「上限 N 字」(讀屏跟錯誤色同一個判斷)
 *   紅: --selftest 在送到瀏覽器的夾具程式裡造回錯的寫法,各組必紅(兩面對照);每一種只跑它點名的那幾段,全部都跑的是不帶參數的那一趟:
 *     M1 不畫說明(errorLineText 換成 null)→ E1 / E4 / E5 紅;M2 aria-describedby 不接說明 → E1 紅;
 *     M3 Field 不讓使用端的字優先 → E6 紅;M4 打字不清錯誤 → E2 紅;
 *     M5 外部存進來的值一掛上就驗(草稿跟外部值同步時,值非空白就當成錯;夾具裡外部給的值都不是網址,等同 2026-11-22 第 1 次修正撤掉的那版)→ E7 紅。
 *     M6 Field 不畫計數 → C1 / C2 / C4 紅;M7 計數掉到說明下面一行 → C1 紅;M8 計數不靠右 → C2 / C5 紅;M9 打字不更新 → C3 紅;
 *     M10 aria-describedby 不接計數 → C4 / C5 紅;M11 播報區不念 → C4 / C5 紅;M12 原生 maxLength 沒傳到輸入元素 → C3 紅;
 *     M13 單獨用又沒給 id 時不自動給輸入元素 id(修前的寫法:計數找不到輸入元素、永遠不念)→ C5 紅。
 *     M14 allowOverLimit 仍交給原生 maxLength → C6 紅;M15 計數不變色 → C6 紅;M16 打字當下就報錯 → C6 紅;
 *     M17 離開欄位不報錯 → C7 / C9 紅;M18 開始編輯不收掉 → C8 紅;M19 送出不算超過上限 → C9 紅;M20 讀屏句不念超過 → C6 紅;
 *     M21 讀屏句只看字數與上限、不跟錯誤色同一個判斷(43722393 的寫法)→ C10 紅。
 *     M22 按著指標時就畫錯誤(0.1.0-beta.167 的寫法)→ E8 紅;M25 已經在畫面上的錯誤也先收起來 → E8 紅;M23 焦點回到欄位就不畫、M26 焦點回到欄位就收回判定 → E9 紅;M24 打錯後外部換值不收 → E10 紅。
 *     改寫 0 處 = 儀器失效(不准當成「改了也沒紅」)
 *   綠: 現行原始碼全綠;夾具掛不起來 / 找不到要量的欄位 / 互動後版面不靜止 = 儀器失效(exit 2),不當通過
 * ─────
 * 為什麼:修前 LinkInput 自己驗出不合法時只有紅框、框下沒有字(form-validation.spec.md「A11y 預設」要紅框之外必有文字,WCAG 1.4.1 / 3.3.1),
 * 使用端也拿不到不合法的草稿(只在合法時呼叫 onChange)。夾具 scripts/test-fixtures/link-input-error-text/fixture.tsx(元件行為 = 這次 checkout 的原始碼,
 * 樣式 = 同一份 storybook 建置,lib/storybook-css-fixture.mjs);互動後等 settleAfterInteraction(不靠固定睡眠)。
 * 預設那句以 link-input.tsx 的 LINK_INPUT_DEFAULT_ERROR_TEXT 為準(讀原始碼,不在這裡另抄一份)。
 *
 *   node scripts/gates/browser/link-input-error-text-invariant.mjs              判定(exit 0 綠 / 1 紅 / 2 儀器失效)
 *   node scripts/gates/browser/link-input-error-text-invariant.mjs --selftest   對照組(每組都必須紅才 exit 0)
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction, INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'
import { FixtureInstrumentError, startStorybookCssFixture } from '../../lib/storybook-css-fixture.mjs'

const SELFTEST = process.argv.includes('--selftest')
const SOURCE = 'packages/design-system/src/components/LinkInput/link-input.tsx'
const DEFAULT_TEXT = readFileSync(join(process.cwd(), SOURCE), 'utf8').match(/const LINK_INPUT_DEFAULT_ERROR_TEXT = '([^']+)'/)?.[1]
if (!DEFAULT_TEXT) {
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${SOURCE} 裡找不到 LINK_INPUT_DEFAULT_ERROR_TEXT(儀器失效,不是產品裁決)`)
  process.exit(2)
}
// 夾具裡寫死的兩句(scripts/test-fixtures/link-input-error-text/fixture.tsx CUSTOM_TEXT / CONSUMER_TEXT)
const FIXTURE_CUSTOM = '請貼上會議邀請裡的連結'
const FIXTURE_CONSUMER = '這個網址已經登記在別的專案'
const TYPED_DRAFT = '結帳流程 需求文件'

const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const FIXTURE_SOURCE = 'scripts/test-fixtures/link-input-error-text/fixture.tsx'
let fixture
try {
  fixture = await startStorybookCssFixture(sv.servedRoot, { source: FIXTURE_SOURCE, label: 'LinkInput 錯誤說明夾具', title: 'LinkInput 錯誤說明夾具' })
} catch (error) {
  await sv.stop()
  if (!(error instanceof FixtureInstrumentError)) throw error
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${error.message}(${FIXTURE_SOURCE})—— 夾具掛不起來是儀器失效,不是產品裁決`)
  process.exit(2)
}
const stopServers = async () => { await fixture.stop(); await sv.stop() }
const br = await launchBrowserOrSkip({}, { cleanup: stopServers })

class Instrument extends Error {}
const results = []
const bail = async (msg) => {
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${msg}(儀器失效,不是產品裁決)`)
  if (!SELFTEST) for (const r of results.filter((x) => !x.ok)) console.error(`✗ [${r.group}] ${r.name} | ${r.detail}`) // 停下之前判過的產品紅照印,不得讓「沒量到」蓋掉
  await br.close(); await stopServers(); process.exit(2)
}

// 整趟只開一個分頁(沙箱參數 --single-process 下關分頁 / 開第二個情境會整個斷線,同 link-input-clear-invariant)。
// 破法 = 改寫送到瀏覽器的夾具程式(esbuild 沒壓縮的輸出,識別字保留;撞名時 esbuild 會加數字尾碼,所以容許 \d*)。
// 視窗高 1800:夾具 11 個欄位一頁放得下,點擊座標不用先捲動(2026-12-01 加 C6–C9 的四個欄位前是 900)
const page = await (await br.newContext({ viewport: { width: 1280, height: 1800 } })).newPage()
const FIXTURE_JS = /\/fixture\.js(?:\?.*)?$/
let patches = []
let patched = 0
const patchRoute = async (route) => {
  const res = await route.fetch()
  let body = await res.text()
  // to = 字串(原樣換上)或函式(拿比對到的群組組出替換字;replace 的回呼不展開 $1)
  for (const [re, to] of patches) body = body.replace(re, (...m) => { patched++; return typeof to === 'function' ? to(...m) : to })
  await route.fulfill({ response: res, body })
}
async function setMode(nextPatches = []) {
  await page.unroute(FIXTURE_JS).catch(() => {})
  patches = nextPatches
  patched = 0
  if (patches.length) await page.route(FIXTURE_JS, patchRoute)
}
async function openFixture() {
  try {
    await openStory(page, fixture.url, { waitFor: '[data-eti="typed"] input', settleFrames: 10, notFound: fixture.notFound, label: '夾具 link-input-error-text' })
  } catch (e) {
    if (!(e instanceof StoryRenderInstrumentError)) throw e
    throw new Instrument(e.message)
  }
}
async function settle(what) {
  const r = await settleAfterInteraction(page, { frames: 10 })
  if (!r.ok) throw new Instrument(`${what}之後 ${r.framesWaited} 格內版面沒有靜止(變動 ${r.lateChanges} 次)`)
}
/** 某個欄位(data-eti)此刻的狀態 */
const probe = (key) => page.evaluate((key) => {
  const host = document.querySelector(`[data-eti="${key}"]`)
  if (!host) return null
  // 框 = 輸入框往上最近的 data-field-mode(包在 Field 裡時 Field 自己的根也帶 data-field-mode,不能從外往裡找)
  const input = host.querySelector('input')
  const frame = input?.closest('[data-field-mode="edit"]')
  if (!frame || !input) return null
  const lines = [...host.querySelectorAll('[data-field-slot="error"]')]
  const line = lines[0] ?? null
  const describedby = (input.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
  const desc = host.querySelector('[data-field-slot="description"]')
  const fieldCol = host.querySelector('[data-field-orientation]')
  const r = (el) => el.getBoundingClientRect()
  return {
    error: frame.hasAttribute('data-error'),
    ariaInvalid: input.getAttribute('aria-invalid'),
    focus: document.activeElement === input,
    lines: lines.map((l) => l.textContent),
    lineId: line?.id ?? null,
    lineRole: line?.getAttribute('role') ?? null,
    describedby,
    describedResolved: line ? describedby.includes(line.id) && document.getElementById(line.id) === line : false,
    errormessage: input.getAttribute('aria-errormessage'),
    gapBelowFrame: line ? Math.round((r(line).top - r(frame).bottom) * 100) / 100 : null,
    // Field 裡:說明行要是 Field 欄的直接子元素、排在說明文字後面,間距 = 欄的 row-gap
    inFieldColumn: line && fieldCol ? line.parentElement === fieldCol || line.parentElement?.parentElement === fieldCol && fieldCol.getAttribute('data-field-orientation') === 'horizontal' : null,
    afterDescription: line && desc ? !!(desc.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING) : null,
    gapBelowDescription: line && desc ? Math.round((r(line).top - r(desc).bottom) * 100) / 100 : null,
    fieldGap: fieldCol ? parseFloat(getComputedStyle(line?.parentElement ?? fieldCol).rowGap) : null,
  }
}, key)
async function field(key, what) {
  const s = await probe(key)
  if (!s) throw new Instrument(`${what}:找不到欄位 ${key}`)
  return s
}
const invalidLog = async () => {
  const raw = await page.evaluate(() => document.querySelector('[data-eti-log]')?.getAttribute('data-eti-log') ?? null)
  if (raw == null) throw new Instrument('夾具裡找不到 onInvalidChange 紀錄')
  return raw ? raw.split('|') : []
}
async function clickInput(key, what) {
  const b = await page.evaluate((key) => {
    const el = document.querySelector(`[data-eti="${key}"] input`)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null
  }, key)
  if (!b) throw new Instrument(`${what}:欄位 ${key} 找不到輸入框`)
  await page.mouse.click(b.x, b.y)
  await settle(what)
}
async function press(key, what) { await page.keyboard.press(key); await settle(what) }

// ── 字數計數(C 組;field-controls.spec.md「字數計數」)的量具 ──
/** 某個有計數的欄位(data-eti)此刻的狀態;輸入元素 = input 或 textarea */
const probeCount = (key) => page.evaluate((key) => {
  const host = document.querySelector(`[data-eti="${key}"]`)
  const control = host?.querySelector('input, textarea')
  if (!host || !control) return null
  const counts = [...host.querySelectorAll('[data-field-slot="count"]')]
  const count = counts[0] ?? null
  const row = count?.parentElement ?? null
  const desc = host.querySelector('[data-field-slot="description"]')
  // 框 = 輸入元素往上最近的 data-field-mode(Input 是外框 div,Textarea 是自己)
  const frame = control.closest('[data-field-mode="edit"]') ?? control
  const r = (el) => el.getBoundingClientRect()
  const round = (n) => Math.round(n * 100) / 100
  const describedby = (control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
  const status = host.querySelector('[data-field-count-status]')
  // 讀屏念的字 = 計數那一格裡沒有 aria-hidden 的字(看得見的「12 / 100」對讀屏隱藏)
  const spoken = count ? [...count.childNodes].filter((n) => !(n.nodeType === 1 && n.getAttribute('aria-hidden') === 'true')).map((n) => n.textContent).join('').trim() : null
  const cs = (el) => (el ? { size: getComputedStyle(el).fontSize, color: getComputedStyle(el).color } : null)
  // 超過上限那一行(Field 的錯誤區,或單獨用時計數那一行下面):跟 E 組同一個 slot
  const errorLines = [...host.querySelectorAll('[data-field-slot="error"]')]
  const errorLine = errorLines[0] ?? null
  const fieldCol = host.querySelector('[data-field-orientation]')
  return {
    errorLines: errorLines.map((l) => l.textContent),
    errorId: errorLine?.id ?? null,
    errorRole: errorLine?.getAttribute('role') ?? null,
    errorDescribed: errorLine ? describedby.includes(errorLine.id) && document.getElementById(errorLine.id) === errorLine : false,
    errormessage: control.getAttribute('aria-errormessage'),
    errorAfterRow: errorLine && row ? !!(row.compareDocumentPosition(errorLine) & Node.DOCUMENT_POSITION_FOLLOWING) : null,
    errorInFieldColumn: errorLine && fieldCol ? errorLine.parentElement === fieldCol : null,
    errorGapBelowRow: errorLine && row ? round(r(errorLine).top - r(row).bottom) : null,
    frameError: frame.hasAttribute('data-error'),
    ariaInvalid: control.getAttribute('aria-invalid'),
    counts: counts.length,
    visible: count?.querySelector('[aria-hidden="true"]')?.textContent ?? null,
    valueLength: control.value.length,
    focus: document.activeElement === control,
    countId: count?.id ?? null,
    describedby,
    describedResolved: count ? describedby.includes(count.id) && document.getElementById(count.id) === count : false,
    spoken,
    statusRole: status?.getAttribute('role') ?? null,
    statusLive: status?.getAttribute('aria-live') ?? null,
    statusText: status?.textContent ?? null,
    statusOutsideCount: status && count ? !count.contains(status) : null,
    // 說明那一行:計數跟說明同一行(上緣相同)、計數在說明右邊不重疊;計數右緣 = 欄右緣(框右緣)
    rowChildren: row ? [...row.children].filter((c) => getComputedStyle(c).position !== 'absolute').length : null,
    sameRowAsDesc: count && desc ? Math.abs(r(count).top - r(desc).top) < 0.5 : null,
    rightOfDesc: count && desc ? r(count).left >= r(desc).right - 0.5 : null,
    countRightGap: count ? round(r(frame).right - r(count).right) : null,
    gapBelowFrame: row ? round(r(row).top - r(frame).bottom) : null,
    countStyle: cs(count),
    descStyle: cs(desc),
  }
}, key)
async function countField(key, what) {
  const s = await probeCount(key)
  if (!s) throw new Instrument(`${what}:找不到欄位 ${key}`)
  return s
}
async function clickControl(key, what) {
  const b = await page.evaluate((key) => {
    const el = document.querySelector(`[data-eti="${key}"] input, [data-eti="${key}"] textarea`)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null
  }, key)
  if (!b) throw new Instrument(`${what}:欄位 ${key} 找不到輸入元素`)
  await page.mouse.click(b.x, b.y)
  await settle(what)
}
/** 等播報區出現字(等的是那個元素本身的內容,不是固定睡眠);等不到 = 回 null 交給斷言紅 */
async function waitStatusText(key, ms) {
  try {
    await page.waitForFunction((key) => !!document.querySelector(`[data-eti="${key}"] [data-field-count-status]`)?.textContent, key, { timeout: ms })
  } catch { return null }
  return (await countField(key, '等播報')).statusText
}
const countText = (n, max) => `${n} / ${max}`

const ck = (group, name, ok, detail) => results.push({ group, name, ok: !!ok, detail })
const J = (v) => JSON.stringify(v)
const near = (a, b) => a != null && b != null && Math.abs(a - b) < 0.5

// ── E1–E7:自己驗出不合法的那一行說明 ──
async function runDraftChecks() {
  // ── E7:外部存進來、本身不是網址的值 —— 一掛上不驗(blur 驗證,form-validation.spec.md 規則 1–2)──
  for (const key of ['custom', 'field']) {
    const s = await field(key, `E7 掛上 ${key}`)
    ck('E7', `${key}:一掛上沒有紅框、沒有說明、沒有 aria-invalid`, !s.error && s.ariaInvalid == null && s.lines.length === 0, J(s))
  }
  // ── E7 → E4:點進 custom(還沒離開不驗),Tab 離開才出現換過的字 ──
  await clickInput('custom', '點進 custom')
  const cf = await field('custom', 'E7 點進 custom')
  if (!cf.focus) throw new Instrument(`點進 custom 之後焦點不在輸入框:${J(cf)}`)
  ck('E7', 'custom:點進去、還沒離開也不驗', !cf.error && cf.lines.length === 0, J(cf))
  await press('Tab', 'custom Tab 離開')
  const custom = await field('custom', 'E4')
  ck('E4', 'errorText 換字生效(離開欄位之後)', custom.error && custom.lines.length === 1 && custom.lines[0] === FIXTURE_CUSTOM, J(custom))
  ck('E4', '換字那一行也接上 aria-describedby', custom.describedResolved, J(custom))
  // ── E7 → E5:Tab 進到 field(還沒離開不驗),再 Tab 離開 → 畫在 Field 的錯誤區 ──
  const ff = await field('field', 'E7 Tab 進 field')
  if (!ff.focus) throw new Instrument(`從 custom 按 Tab 沒進到 field 的輸入框:${J(ff)}`)
  ck('E7', 'field:Tab 進來、還沒離開也不驗', !ff.error && ff.lines.length === 0, J(ff))
  await press('Tab', 'field Tab 離開')
  const inField = await field('field', 'E5')
  ck('E5', 'Field 裡:欄裡只有一行、是預設說明', inField.error && inField.lines.length === 1 && inField.lines[0] === DEFAULT_TEXT, J(inField))
  ck('E5', 'Field 裡:畫在 Field 的錯誤區(Field 欄的子元素、說明文字下面、間距 = 欄內 gap)',
    inField.inFieldColumn === true && inField.afterDescription === true && near(inField.gapBelowDescription, inField.fieldGap), J(inField))
  ck('E5', 'Field 裡:id = aria-errormessage 且在 aria-describedby 裡', inField.lineId && inField.errormessage === inField.lineId && inField.describedResolved, J(inField))
  // ── E6:Tab 進到 consumer 再離開(LinkInput 自己也驗出不合法)→ 只有使用端那一行 ──
  const pf = await field('consumer', 'E6 Tab 進 consumer')
  if (!pf.focus) throw new Instrument(`從 field 按 Tab 沒進到 consumer 的輸入框:${J(pf)}`)
  await press('Tab', 'consumer Tab 離開')
  const consumer = await field('consumer', 'E6')
  ck('E6', 'Field 裡使用端的 FieldError 有字:只有使用端那一行', consumer.error && consumer.lines.length === 1 && consumer.lines[0] === FIXTURE_CONSUMER, J(consumer))
  // ── E1:打不是網址的字、Tab 離開 ──
  const before = await field('typed', 'E1 前置')
  if (before.lines.length || before.error) throw new Instrument(`E1 前置:空白欄位一開始就有錯誤:${J(before)}`)
  await clickInput('typed', '點空白欄位')
  await page.keyboard.type(TYPED_DRAFT); await settle('打字')
  await press('Tab', 'Tab 離開')
  const a = await field('typed', 'E1')
  const logA = await invalidLog()
  ck('E1', '框下一行預設說明(role="alert")、紅框、aria-invalid', a.error && a.ariaInvalid === 'true' && a.lines.length === 1 && a.lines[0] === DEFAULT_TEXT && a.lineRole === 'alert', J(a))
  ck('E1', '說明離框下緣 4px(= Field 欄內 gap-1)', near(a.gapBelowFrame, 4), J(a))
  ck('E1', 'aria-describedby 連得到這一行、aria-errormessage 指到同一行', a.describedResolved && a.errormessage === a.lineId, J(a))
  ck('E1', 'onInvalidChange 收到 true + 草稿', logA[logA.length - 1] === `true:${TYPED_DRAFT}`, J(logA))
  // ── E2:接著打字 → 說明消失 ──
  const goneId = a.lineId
  await clickInput('typed', '點回欄位')
  await page.keyboard.press('End'); await page.keyboard.type('x'); await settle('再打字')
  const b = await field('typed', 'E2')
  const logB = await invalidLog()
  ck('E2', '打字 → 說明與紅框一起消失', !b.error && b.lines.length === 0, J(b))
  ck('E2', '打字 → aria-describedby 不再指那一行', !goneId || !b.describedby.includes(goneId), J(b))
  ck('E2', 'onInvalidChange 收到 false', logB[logB.length - 1] === `false:${TYPED_DRAFT}x`, J(logB))
  // ── E3:Enter 結算不合法 → 說明出現、焦點留在輸入框 ──
  await press('Enter', 'Enter')
  const c = await field('typed', 'E3')
  ck('E3', 'Enter 結算不合法:說明出現、焦點留在輸入框', c.error && c.lines.length === 1 && c.lines[0] === DEFAULT_TEXT && c.focus, J(c))
}

// ── E8–E10:滑鼠按著別的東西而離開(form-validation.spec.md 規則 1 / 2;link-input.spec.md「驗證」1)──
/** press 那一組按鈕上緣往下 3px 的點(錯誤那一行約 25px 高:當場長出來的話,按鈕會整個被推到這一點下面) */
const pressSpot = async (which, what) => {
  const b = await page.evaluate((which) => {
    const el = document.querySelector(`[data-eti="press"] [data-eti-press="${which}"]`)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 6 ? { x: r.x + r.width / 2, y: r.y + 3, top: r.y } : null
  }, which)
  if (!b) throw new Instrument(`${what}:找不到按鈕 ${which}`)
  return b
}
const pressState = () => page.evaluate(() => {
  const host = document.querySelector('[data-eti="press"]')
  const link = host?.querySelector('a[href]')
  return {
    pressed: host?.getAttribute('data-eti-pressed') ?? null,
    log: (host?.getAttribute('data-eti-press-log') ?? '').split('|').filter(Boolean),
    link: link?.getAttribute('href') ?? null,
    errors: host?.querySelectorAll('[data-field-slot="error"], [data-error]').length ?? null,
  }
})
async function pressOn(which, what) {
  const at = await pressSpot(which, what)
  await page.mouse.move(at.x, at.y); await page.mouse.down(); await settle(`${what} 按下`)
  const held = { ...(await pressState()), top: (await pressSpot(which, what)).top }
  await page.mouse.up(); await settle(`${what} 放開`)
  return { at, held }
}
async function runPressChecks() {
  await clickInput('press', 'E8 點進欄位')
  await page.keyboard.type(TYPED_DRAFT); await settle('E8 打字')
  const next = await pressOn('next', 'E8')
  ck('E8', '按著時:沒有紅框與說明、按鈕沒被推走', next.held.errors === 0 && near(next.held.top, next.at.top), J(next))
  ck('E8', '按著時:onInvalidChange 已經收到 true', next.held.log.at(-1) === 'true', J(next.held))
  const after = await field('press', 'E8 放開')
  const afterState = await pressState()
  ck('E8', '這一下落在按鈕上(次數 1)', afterState.pressed === '1', J(afterState))
  ck('E8', '放開後紅框與說明出現', after.error && after.lines.length === 1 && after.lines[0] === DEFAULT_TEXT, J(after))
  // 錯誤已經在畫面上:點回欄位、不改字,再按同一顆 —— 那一行不能先收起來(按鈕會往上跳,一樣點空)
  await clickInput('press', 'E8 點回欄位')
  const again = await pressOn('next', 'E8 第二次')
  const againState = await pressState()
  ck('E8', '錯誤已經在畫面上再按:那一行不先消失、按鈕沒動、這一下也落在按鈕上(次數 2)',
    again.held.errors > 0 && near(again.held.top, again.at.top) && againState.pressed === '2', J({ again, againState }))
  // E9:再打字(錯誤收掉)、按「送出」→ 擋下、焦點放回欄位;錯誤要畫出來,再按一次也一樣
  await clickInput('press', 'E9 點回欄位')
  await page.keyboard.press('End'); await page.keyboard.type('x'); await settle('E9 打字')
  const send = await pressOn('send', 'E9')
  const back = await field('press', 'E9')
  const backState = await pressState()
  ck('E9', '送出擋下、把焦點放回欄位 → 按著時還沒畫,放開後紅框與說明出現、回報還是 true、沒有送出去',
    send.held.errors === 0 && back.focus && back.error && back.lines.length === 1 && backState.log.at(-1) === 'true' && backState.pressed === '2', J({ send, back, backState }))
  // E10:外部換值 —— 先換成網址(切回連結),再從鉛筆進來打錯、換成另一個網址
  await pressOn('company', 'E10 第一次換值')
  const first = await pressState()
  ck('E10', '按著時外部換值(空欄打錯後):新的網址照收、切回連結、沒有補報的錯', first.link === 'https://www.acme.com' && first.errors === 0, J(first))
  if (first.link == null) return // 沒有連結就沒有鉛筆,第二段走不到(上一條已經紅)
  const pencil = await page.evaluate(() => {
    const el = [...document.querySelectorAll('[data-eti="press"] button')].find((b) => !b.hasAttribute('data-eti-press'))
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })
  if (!pencil) throw new Instrument('E10:找不到編輯連結的鉛筆')
  await page.mouse.click(pencil.x, pencil.y); await settle('E10 按鉛筆')
  await page.keyboard.press('Control+A'); await page.keyboard.type(TYPED_DRAFT); await settle('E10 打字')
  await pressOn('company', 'E10 第二次換值')
  const swapped = await pressState()
  ck('E10', '按著時外部換值(從鉛筆進來改錯後):新的網址照收、切回連結、沒有補報的錯', swapped.link === 'https://www.acme.com/work' && swapped.errors === 0, J(swapped))
}

// ── C 組:字數計數(field-controls.spec.md「字數計數」;2026-11-26 C7 user 點選「A:放在說明那一行的右端(「12 / 100」);沒有說明時那一行只有計數」)──
// 期望值都從同一頁量出來(輸入元素的 value.length、說明文字的 computed style),不在這裡另抄數字;上限 100 / 10 / 30 = 夾具寫死的 maxLength。
async function runCountChecks() {
  // C1 計數在說明那一行的右端
  const d = await countField('count-desc', 'C1')
  ck('C1', '有說明:欄裡正好一個計數、跟說明同一行、在說明右邊不重疊', d.counts === 1 && d.sameRowAsDesc === true && d.rightOfDesc === true, J(d))
  ck('C1', '有說明:計數右緣 = 欄右緣(框右緣)、說明那一行離框下緣 4px(= Field 欄內 gap-1)', near(d.countRightGap, 0) && near(d.gapBelowFrame, 4), J(d))
  ck('C1', '字級 / 顏色 = 說明文字', d.countStyle && d.descStyle && d.countStyle.size === d.descStyle.size && d.countStyle.color === d.descStyle.color, J(d))
  ck('C1', `看得見的字 = 「字數 / 上限」`, d.visible === countText(d.valueLength, 100), J(d))
  // C2 沒有說明時那一行只有計數(右端)
  const o = await countField('count-only', 'C2')
  ck('C2', '沒有說明:那一行只有計數、在右端(右緣 = 框右緣)、緊接框下 4px', o.counts === 1 && o.rowChildren === 1 && near(o.countRightGap, 0) && near(o.gapBelowFrame, 4), J(o))
  ck('C2', '沒有說明:字級 / 顏色仍 = 說明文字(取同頁 count-desc 的說明)', o.countStyle && d.descStyle && o.countStyle.size === d.descStyle.size && o.countStyle.color === d.descStyle.color, J({ o: o.countStyle, desc: d.descStyle }))
  // C5 單獨用(不在 Field 裡):框下一行、右端
  const a = await countField('count-alone', 'C5')
  ck('C5', '單獨用:框下 4px 一行只有計數、右緣 = 框右緣、「0 / 30」', a.counts === 1 && a.rowChildren === 1 && near(a.countRightGap, 0) && near(a.gapBelowFrame, 4) && a.visible === countText(a.valueLength, 30), J(a))
  ck('C5', '單獨用:輸入框 aria-describedby 連得到計數', a.describedResolved, J(a))
  // C4 讀屏關聯(打字前):aria-describedby 連得到計數那一格;念的是整句(含字數與上限)、播報區在那一格外面、禮貌模式
  ck('C4', 'aria-describedby 連得到計數那一格', d.describedResolved, J(d))
  ck('C4', '計數那一格念的字含目前字數與上限(看得見的「n / max」對讀屏隱藏)', !!d.spoken && d.spoken.includes(String(d.valueLength)) && d.spoken.includes('100') && !d.spoken.includes(' / '), J(d))
  ck('C4', '播報區 role="status" + aria-live="polite"、在計數那一格外面(不會被描述念兩次)、打字前沒有字', d.statusRole === 'status' && d.statusLive === 'polite' && d.statusOutsideCount === true && !d.statusText, J(d))
  // C3 打字後計數更新
  await clickControl('count-desc', 'C3 點工單標題')
  await page.keyboard.press('End'); await page.keyboard.type('(iOS)'); await settle('C3 打字')
  const t = await countField('count-desc', 'C3')
  if (!t.focus) throw new Instrument(`C3:點進 count-desc 之後焦點不在輸入框:${J(t)}`)
  ck('C3', '打字後計數跟著變 = 輸入框目前的字數', t.valueLength === d.valueLength + 5 && t.visible === countText(t.valueLength, 100), J({ before: d.valueLength, after: t }))
  // C4 播報:停下來之後、焦點還在 → 念一次目前的整句(等的是播報區本身出現字,不是固定睡眠)
  const said = await waitStatusText('count-desc', 4000)
  const t2 = await countField('count-desc', 'C4 播報後')
  ck('C4', '停下來之後以禮貌模式念一次目前的整句(= 計數那一格念的字)', said != null && said === t2.spoken && t2.spoken.includes(String(t2.valueLength)), J({ said, spoken: t2.spoken }))
  // C3 打到上限擋住(原生 maxLength;上限 10)
  await clickControl('count-only', 'C3 點付款備註')
  await page.keyboard.press('End'); await page.keyboard.type('月結三十天匯款請附發票'); await settle('C3 打超過上限')
  const b = await countField('count-only', 'C3 上限')
  ck('C3', '打到上限擋住:字數停在 10、計數「10 / 10」', b.valueLength === 10 && b.visible === countText(10, 10), J(b))
  // C5 單獨用也要念:夾具的 count-alone 沒給 id、不在 Field 裡 —— 停下來之後、焦點還在 → 念一次目前的整句(等播報區本身出現字)
  await clickControl('count-alone', 'C5 點搜尋框')
  await page.keyboard.press('End'); await page.keyboard.type('退款'); await settle('C5 打字')
  const at = await countField('count-alone', 'C5 打字後')
  if (!at.focus) throw new Instrument(`C5:點進 count-alone 之後焦點不在輸入框:${J(at)}`)
  const saidAlone = await waitStatusText('count-alone', 4000)
  const at2 = await countField('count-alone', 'C5 播報後')
  ck('C5', '單獨用:停下來之後以禮貌模式念一次目前的整句(= 計數那一格念的字)',
    saidAlone != null && saidAlone === at2.spoken && at2.spoken.includes(String(at2.valueLength)) && at2.valueLength === a.valueLength + 2, J({ said: saidAlone, spoken: at2.spoken, before: a.valueLength }))
}

// ── C6–C9:超過上限(field-controls.spec.md「字數計數」超過上限;2026-12-01 BL-139 乙:預設擋住,產品可開 allowOverLimit 可以超打)──
// 錯誤色的期望值 = 同一頁 consumer 欄位的 FieldError 顏色(不在這裡另抄色值);說明色 = count-desc 的計數(C1 量過 = 說明文字色)。
// 上限 20 / 10 / 10 / 10 = 夾具寫死的 maxLength;count-ext 的外部值 15 字、count-submit 的初值 13 字也寫在夾具。
const OVER_DRAFT = '客戶表示收到的商品外盒破損,而且少了一條充電線與說明書' // 27 字:超過 count-over 的上限 20
const OVER_TAGLINE = 'Spring Sale 2026' // 16 字:超過 count-over-alone 的上限 10
const overText = (n) => `超過上限 ${n} 字`
async function runOverLimitChecks() {
  const normalColor = (await countField('count-desc', 'C6 說明色')).countStyle?.color ?? null
  const errColor = await page.evaluate(() => { const el = document.querySelector('[data-eti="consumer"] [data-field-slot="error"]'); return el ? getComputedStyle(el).color : null })
  if (!errColor) throw new Instrument('C6:取不到錯誤色(consumer 的 FieldError)')
  // 說明色取自 count-desc 的計數:Field 沒畫計數時(C1 已紅,M6 就是這樣)量不了「變色」,記成紅、不往下量
  if (!normalColor) { ck('C6', '說明色的對照(count-desc 的計數)存在', false, J({ errColor, normalColor })); return }
  if (errColor === normalColor) throw new Instrument(`C6:錯誤色與說明色相同(${errColor}),量不出「變色」`)
  // C10 唯讀 / 停用的框外部值超過上限:超過上限只在可編輯的框 —— 計數不變錯誤色、讀屏照念「上限 10 字」(讀屏跟錯誤色同一個判斷;停用優先 M24)
  for (const key of ['count-readonly', 'count-disabled']) {
    const v = await countField(key, `C10 ${key}`)
    ck('C10', `${key}:外部值 15 字超過上限 10 —— 計數「15 / 10」不是錯誤色${key === 'count-readonly' ? '(= 說明色)' : ''}、讀屏照念「已輸入 15 字，上限 10 字」`,
      v.visible === countText(15, 10) && v.countStyle?.color !== errColor && (key !== 'count-readonly' || v.countStyle?.color === normalColor) && v.spoken === '已輸入 15 字，上限 10 字', J(v))
  }
  // C6 擋住模式、外部給的值本來就超過:同一個狀態同一種樣子 —— 計數一掛上就是錯誤色,還沒離開不報錯
  const ext = await countField('count-ext', 'C6 外部超過')
  ck('C6', '擋住模式、外部給的值本來就超過:計數「15 / 10」一掛上就是錯誤色、沒有紅框也沒有那一行',
    ext.visible === countText(15, 10) && ext.countStyle?.color === errColor && !ext.frameError && ext.errorLines.length === 0, J(ext))
  // C6 可以超打:打超過上限照樣進得來、計數當下變色、讀屏句念超過多少;還在欄位裡不報錯
  await clickControl('count-over', 'C6 點退款原因')
  await page.keyboard.type(OVER_DRAFT); await settle('C6 打超過上限')
  const o = await countField('count-over', 'C6')
  if (!o.focus) throw new Instrument(`C6:點進 count-over 之後焦點不在輸入框:${J(o)}`)
  ck('C6', 'allowOverLimit:打超過上限照樣進得來、計數「n / 20」', o.valueLength === OVER_DRAFT.length && o.valueLength > 20 && o.visible === countText(o.valueLength, 20), J(o))
  ck('C6', '超過上限:計數當下就是錯誤色(= FieldError 的顏色)', o.countStyle?.color === errColor, J({ count: o.countStyle, errColor, normalColor }))
  ck('C6', '讀屏句念超過多少', o.spoken === `已輸入 ${o.valueLength} 字，超過上限 ${o.valueLength - 20} 字`, J(o))
  ck('C6', '還在欄位裡:沒有紅框、沒有 aria-invalid、沒有那一行(離開才驗,form-validation.spec.md 規則 1)', !o.frameError && o.ariaInvalid == null && o.errorLines.length === 0, J(o))
  // C7 離開欄位 → 紅框 + Field 錯誤區一行「超過上限 N 字」
  await press('Tab', 'C7 離開退款原因')
  const l = await countField('count-over', 'C7')
  ck('C7', '離開欄位:紅框 + aria-invalid + Field 錯誤區正好一行「超過上限 N 字」(role="alert")',
    l.frameError && l.ariaInvalid === 'true' && l.errorLines.length === 1 && l.errorLines[0] === overText(l.valueLength - 20) && l.errorRole === 'alert', J(l))
  ck('C7', '那一行是 Field 欄的子元素、在說明那一行下面;id = aria-errormessage 且在 aria-describedby 裡',
    l.errorInFieldColumn === true && l.errorAfterRow === true && !!l.errorId && l.errormessage === l.errorId && l.errorDescribed, J(l))
  // C8 開始編輯就收掉(計數照舊錯誤色);刪回上限以內計數恢復;上限以內離開不報錯
  await clickControl('count-over', 'C8 點回退款原因')
  await page.keyboard.press('End'); await page.keyboard.type('。'); await settle('C8 再打一字')
  const e1 = await countField('count-over', 'C8')
  ck('C8', '開始編輯:紅框與那一行一起收掉、計數仍是錯誤色(仍超過)', !e1.frameError && e1.ariaInvalid == null && e1.errorLines.length === 0 && e1.countStyle?.color === errColor, J(e1))
  for (let i = 0; i < e1.valueLength - 20; i++) await page.keyboard.press('Backspace')
  await settle('C8 刪回上限')
  const e2 = await countField('count-over', 'C8 刪回上限')
  ck('C8', '刪到上限:計數回到說明色、讀屏句回到「上限 20 字」', e2.valueLength === 20 && e2.countStyle?.color === normalColor && e2.spoken === '已輸入 20 字，上限 20 字', J(e2))
  await press('Tab', 'C8 離開(進到 count-ext)')
  const e3 = await countField('count-over', 'C8 離開')
  ck('C8', '上限以內離開:不報錯', !e3.frameError && e3.errorLines.length === 0, J(e3))
  // C9 單獨用:離開後那一行畫在計數那一行下面(同時把焦點帶離 count-ext:外部超過的值離開後也報錯)
  await clickControl('count-over-alone', 'C9 點商品標語')
  const ext2 = await countField('count-ext', 'C9 count-ext 離開後')
  ck('C7', '擋住模式、外部給的值本來就超過:離開欄位後一樣報錯(同一個狀態同一種樣子)', ext2.frameError && ext2.errorLines.length === 1 && ext2.errorLines[0] === overText(5), J(ext2))
  await page.keyboard.type(OVER_TAGLINE); await settle('C9 打超過上限')
  await press('Tab', 'C9 離開商品標語')
  const s = await countField('count-over-alone', 'C9 單獨用')
  ck('C9', '單獨用:離開後計數那一行下面 4px 一行「超過上限 6 字」(role="alert")、紅框、aria-describedby / aria-errormessage 指到它',
    s.valueLength === OVER_TAGLINE.length && s.frameError && s.errorLines.length === 1 && s.errorLines[0] === overText(OVER_TAGLINE.length - 10) && s.errorRole === 'alert'
      && near(s.errorGapBelowRow, 4) && s.errorDescribed && s.errormessage === s.errorId, J(s))
  // C9 送出(useFormValidation):一開始就超過上限、沒離開過的欄位,按送出也算錯
  const btn = await page.evaluate(() => {
    const el = document.querySelector('[data-eti="count-submit"] button')
    if (!el) return null
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null
  })
  if (!btn) throw new Instrument('C9:找不到「送出報價」鈕')
  const before = await countField('count-submit', 'C9 送出前')
  ck('C9', '送出前(一開始就超過、還沒離開過):沒有紅框、沒有那一行', !before.frameError && before.errorLines.length === 0, J(before))
  await page.mouse.click(btn.x, btn.y); await settle('C9 按送出報價')
  const sub = await countField('count-submit', 'C9 送出')
  const submitted = await page.evaluate(() => document.querySelector('[data-eti="count-submit"]')?.getAttribute('data-eti-submitted') ?? null)
  ck('C9', '送出:超過上限算錯 —— 欄位下方正好一行「超過上限 3 字」、紅框、焦點移到它、onSubmit 沒被呼叫',
    sub.errorLines.length === 1 && sub.errorLines[0] === overText(sub.valueLength - 10) && sub.frameError && sub.focus && submitted === '0', J({ sub, submitted }))
}

// 四段各只碰自己的欄位,彼此沒有先後相依:現況那一趟照這個順序全跑;對照組每一種重開一次頁面,只跑 mustRed 點名的那幾段
//(每一種都全跑的話,26 種約五分鐘,超過夜間的單支上限)。段或組漏寫不會變成假綠:沒跑到的組不會紅,missing 會點名它。
const SEGMENTS = [
  { groups: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7'], run: runDraftChecks },
  { groups: ['C1', 'C2', 'C3', 'C4', 'C5'], run: runCountChecks },
  { groups: ['C6', 'C7', 'C8', 'C9', 'C10'], run: runOverLimitChecks },
  { groups: ['E8', 'E9', 'E10'], run: runPressChecks },
]
async function runChecks(only = null) {
  await openFixture()
  for (const segment of SEGMENTS) if (!only || segment.groups.some((g) => only.includes(g))) await segment.run()
}

// 對照組:每組破法 → 指定的組必須至少一條紅
const MUTANTS = [
  { name: 'M1 不畫說明', patches: [[/const errorLineText(\d*) = /g, (_, n) => `const errorLineText${n} = null && `]], mustRed: ['E1', 'E4', 'E5'] },
  { name: 'M2 aria-describedby 不接說明', patches: [[/,\s*errorLineId\d*\s*\]\s*\.filter\(Boolean\)/g, '].filter(Boolean)']], mustRed: ['E1'] },
  { name: 'M3 Field 不讓使用端的字優先', patches: [[/!consumerErrorShown\d*/g, 'true']], mustRed: ['E6'] },
  { name: 'M4 打字不清錯誤', patches: [[/if \(localError\d*\) setLocalError\d*\(false\);?/g, '']], mustRed: ['E2'] },
  // 紅框的初值改成「值非空白就紅」:值的識別字取自緊鄰的上一行 useState(<值> ?? "")(esbuild 撞名會加數字尾碼,不寫死)
  {
    name: 'M5 外部存進來的值一掛上就驗',
    // use-link-draft-sync.ts 的同步 effect 一掛上就把錯誤歸零,所以改的是那一行(改 useState 的初值會被它蓋掉);同一段後面還會收掉「正在打字」(BL-1080)
    patches: [[/(setLocalValue\d*\((\w+) \?\? ""\);\s*setLocalError\d*\()false(\);\s*setEditing\d*\(false\);\s*(?:setTyping\d*\(false\);\s*)?\}, \[)/g,
      (_, head, v, tail) => `${head}!!${v} && ${v}.trim() !== ""${tail}`]],
    mustRed: ['E7'],
  },
  // ── 字數計數(C 組)的對照組:改的是送到瀏覽器的 field-count.tsx / field.tsx / input.tsx / textarea.tsx 打包結果 ──
  // M6 Field 不把說明那一行換成「說明 + 計數」(= 計數沒畫在 Field 裡):有說明 / 沒說明兩格都沒有計數,describedby 指到不存在的 id
  { name: 'M6 Field 不畫計數', patches: [[/const descriptionArea(\d*) = controlCount\d* \?/g, (_, n) => `const descriptionArea${n} = false ?`]], mustRed: ['C1', 'C2', 'C4'] },
  // M7 計數掉到說明下面一行(說明那一行改成上下疊)
  { name: 'M7 計數不在說明那一行', patches: [[/"flex items-start gap-x-3 min-w-0"/g, '"flex flex-col gap-x-3 min-w-0"']], mustRed: ['C1'] },
  // M8 計數不靠右端(沒有說明時就會落在左邊)
  { name: 'M8 計數不靠右', patches: [[/"ml-auto shrink-0 whitespace-nowrap tabular-nums"/g, '"shrink-0 whitespace-nowrap tabular-nums"']], mustRed: ['C2', 'C5'] },
  // M9 打字後計數不更新(字數恆為 0)
  { name: 'M9 打字不更新計數', patches: [[/String\((\w+) \?\? ""\)\.length/g, '0']], mustRed: ['C3'] },
  // M10 輸入元素的 aria-describedby 不接計數(2026-12-01 起計數後面還接「超過上限」那一行的 id,所以拿掉的是「, charCount.countId」本身)
  { name: 'M10 aria-describedby 不接計數', patches: [[/,\s*charCount\d*\.countId(?=\s*,)/g, '']], mustRed: ['C4', 'C5'] },
  // M11 停下來之後不念(播報區永遠空白)
  { name: 'M11 播報區不念', patches: [[/text: countSpeech\d*\(\{[^}]*\}\)/g, 'text: ""']], mustRed: ['C4', 'C5'] },
  // M12 控件不把原生 maxLength 交給輸入元素(擋住模式也不擋)→ 超過上限照打。2026-12-01 起 maxLength 是控件明寫的屬性(可以超打時才不交),
  // 改寫那一個屬性;修前是在展開 props 之後蓋成 undefined
  { name: 'M12 原生 maxLength 沒傳到輸入元素', patches: [[/maxLength: (allowOverLimit\d*) \? void 0 : maxLength\d*/g, 'maxLength: void 0']], mustRed: ['C3'] },
  // M13 單獨用又沒給 id 時不自動給輸入元素 id(= 修前的寫法:輸入元素的 id 只有使用端給的或 Field 的)→ 計數找不到輸入元素,停下來之後永遠不念
  { name: 'M13 單獨用不自動給 id', patches: [[/(const resolvedControlId\d* = )(\w+) \?\? \([^)]*\)/g, (_, head, id) => `${head}${id}`]], mustRed: ['C5'] },
  // ── 超過上限(C6–C9;2026-12-01 BL-139 乙)的對照組 ──
  // M14 可以超打卻照樣把 maxLength 交給原生(= 修前只有擋住一種)→ 打不超過
  { name: 'M14 allowOverLimit 仍交給原生 maxLength', patches: [[/maxLength: (allowOverLimit\d*) \? void 0 : (maxLength\d*)/g, (_, _flag, max) => `maxLength: ${max}`]], mustRed: ['C6'] },
  // M15 超過上限計數不變色(= 修前「計數不另做警告樣式」)
  { name: 'M15 計數不變色', patches: [[/showsOver\d* \? "text-error-text" : /g, '']], mustRed: ['C6'] },
  // M16 一打超過就報錯(不等離開欄位;form-validation.spec.md 規則 1 / 5 說不邊打邊報錯)
  { name: 'M16 打字當下就報錯', patches: [[/const errorText(\d*) = shown\d* && /g, (_, n) => `const errorText${n} = `]], mustRed: ['C6'] },
  // M17 離開欄位不報錯(只有計數變色)
  { name: 'M17 離開欄位不報錯', patches: [[/setShown(\d*)\(overRef\d*\.current > 0\)/g, (_, n) => `setShown${n}(false)`]], mustRed: ['C7', 'C9'] },
  // M18 開始編輯不收掉那一行(規則 5)
  { name: 'M18 開始編輯不收掉', patches: [[/(const onChange\d* = \w+\.useCallback\(\(\) => \{\s*dropPending\d*\(\);\s*)setShown\d*\(false\);/g, (_, head) => head]], mustRed: ['C8'] },
  // M19 送出不算超過上限(useFormValidation 不讀 data-over-limit)
  { name: 'M19 送出不算超過上限', patches: [[/Array\.from\(document\.querySelectorAll\(`\[\$\{OVER_LIMIT_ATTR\d*\}\]`\)\)/g, '[]']], mustRed: ['C9'] },
  // M20 讀屏句不念超過多少(超過時照舊念「上限 N 字」)。2026-12-01 起句子經 I18nProvider(field-count.tsx FIELD_COUNT_DEFAULT_LABELS,BL-087),
  // 比對「over > 0 ? <字表>.characterCountOverLimit(…) : 」的形狀(字表的變數名不寫死;esbuild 會把非 ASCII 字轉成 \u 跳脫,不比對字)
  { name: 'M20 讀屏句不念超過', patches: [[/over\d* > 0 \? \w+\.characterCountOverLimit\(\w+, \w+\) : /g, '']], mustRed: ['C6'] },
  // M21 讀屏句只看字數與上限、不看「可編輯而且沒停用」(2026-12-01 規格核對抓到的 43722393 寫法)→ 唯讀 / 停用的框也念超過
  // ── 按著指標離開(E8–E10;2026-12-24 BL-1026)的對照組 ──
  // M22 按著就畫錯誤:說明在按下與放開之間長出來、把按鈕推走
  { name: 'M22 按著指標時就畫錯誤', patches: [[/const errorShown(\d*) = localError(\d*) && !errorHeld\d*/g, (_, n, m) => `const errorShown${n} = localError${m}`]], mustRed: ['E8'] },
  // M25 已經在畫面上的那一行按著時先收起來:按鈕往上跳
  { name: 'M25 畫面上的錯誤先收起來', patches: [[/if \(localError\d* \|\| !isPointerPressed\(\)\) return;/g, 'if (!isPointerPressed()) return;']], mustRed: ['E8'] },
  // M23 焦點回到欄位就一直不畫 / M26 焦點回到欄位就把判定收回:送出擋下、把焦點放回來的那一種,使用者只看到「按了沒反應」
  { name: 'M23 焦點回到欄位就不畫', patches: [[/releaseErrorRef(\d*)\.current = null;\s*setErrorHeld(\d*)\(false\);/g, (_, a, b) => `releaseErrorRef${a}.current = null; if (document.activeElement?.tagName !== "INPUT") setErrorHeld${b}(false);`]], mustRed: ['E9'] },
  { name: 'M26 焦點回到欄位就收回判定', patches: [[/releaseErrorRef(\d*)\.current = null;\s*setErrorHeld(\d*)\(false\);/g, (_, a, b) => `releaseErrorRef${a}.current = null; if (document.activeElement?.tagName === "INPUT") setLocalError(false); setErrorHeld${b}(false);`]], mustRed: ['E9'] },
  // M24 打錯後離開、外部換值不收(= 把「已經打錯」也延後,同步那一支就以為還在編輯)
  { name: 'M24 打錯後外部換值不收', patches: [[/!\(changed\d* && localError\d* && !focused\d*\)/g, 'true']], mustRed: ['E10'] },
  { name: 'M21 讀屏句不跟錯誤色同一個判斷', patches: [[/(const over\d* = )countShowsOver\d*\(\w+\) \? (overLimitBy\d*\(\w+, \w+\)) : 0/g, (_, head, by) => `${head}${by}`]], mustRed: ['C10'] },
]

try {
  if (!SELFTEST) {
    await setMode()
    await runChecks()
    for (const r of results) console.log(`${r.ok ? '✓' : '✗'} [${r.group}] ${r.name}${r.ok ? '' : ` | ${r.detail}`}`)
    const red = results.filter((r) => !r.ok)
    if (!results.length) await bail('一條斷言都沒跑到')
    console.log(red.length ? `\n✗ ${red.length} / ${results.length} 條未通過` : `\n✓ LinkInput 錯誤說明 + 字數計數:${results.length} 條全部通過`)
    await br.close(); await stopServers(); process.exit(red.length ? 1 : 0)
  }
  let bad = 0
  for (const m of MUTANTS) {
    results.length = 0
    // 每組的改寫要對 replace 用的 RegExp 重設 lastIndex(g 旗標):每次 route 都用新的副本
    await setMode(m.patches.map(([re, to]) => [new RegExp(re.source, re.flags), to]))
    await runChecks(m.mustRed)
    if (patched === 0) await bail(`${m.name}:送到瀏覽器的夾具程式裡改寫 0 處(破法沒套上)`)
    const reds = new Set(results.filter((r) => !r.ok).map((r) => r.group))
    const missing = m.mustRed.filter((g) => !reds.has(g))
    if (missing.length) {
      bad++
      console.log(`✗ ${m.name}:${missing.join(' / ')} 沒有紅(破法沒被量到)`)
      for (const r of results) console.log(`    ${r.ok ? '✓' : '✗'} [${r.group}] ${r.name} | ${r.detail}`)
    } else {
      const named = results.filter((r) => !r.ok).map((r) => `[${r.group}] ${r.name}`)
      console.log(`✓ ${m.name}:紅 —— ${named.join(';')}(改寫 ${patched} 處)`)
    }
  }
  console.log(bad ? `\n✗ 對照組 ${bad} / ${MUTANTS.length} 組沒紅` : `\n✓ 對照組 ${MUTANTS.length} 組全部紅(量具會紅)`)
  await br.close(); await stopServers(); process.exit(bad ? 1 : 0)
} catch (e) {
  if (e instanceof Instrument) await bail(e.message)
  throw e
}
