#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#E. 共享 SSOT 「互動:滑過 / 聚焦頭像只出名片,**不出移除 ×**」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#邊界案例 「**`people` 清單變動(async fetch 後更新)**:已選 value 顯示不依賴 `people` 查找 — display 路徑直接渲染 value 自帶資料;edit 路徑回查 `people` 與 `suggestions`(兩邊都有 `id` 比 `id`,否則比姓名),查不到就用值自己帶的資料(頭像加名字;沒有照片用姓名縮寫),不報錯(`people-picker-helpers.ts#indexPeople`)。在名單裡出現過的人照 `id` 記住:選了他之後,清單清空、換成別人或換成同名的另一位,欄位都是他本人的名字與頭像。同一位的名字在值與名單(或記住的)不同時,欄位、表單與移除播報照值,值沒寫的頭像等用名單的補;選單那一列照名單、照樣打勾,點它就換成名單那一筆。選單選項即時跟隨 props 重渲。」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#邊界案例 「**同名的人**:名單裡有兩位以上同名時,每一位都要給 `PersonData.id`,才選得到、也才標得出已選的是哪一位;沒給 `id` 的同名項目無法分辨(比姓名,取第一位)。只有同名的那幾位改用 `id` 當選項的識別值,`name` 表單送出的也是它;其他人照舊是姓名。」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#邊界案例 「**頭像堆疊放得下幾顆**:量的是頭像那一格分到的寬 —— 父層的內距、同排的標籤都已扣掉,`+N` 一定完整留在欄位裡。依內容寬(`width="hug"`)的欄位跟標題、按鈕或另一個多人欄位同一排時,欄位完整是前提(頭像不半顆、箭頭在框內),不夠的寬由標題讓:標題先讓到自己寫的 `min-width`,沒寫就讓到 160px(`../../patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」),剩下放得下幾顆就畫幾顆,其餘收進 `+N`;連 `+N` 與箭頭都放不下時標題再往下讓。要別的寬,在標題上寫 `min-width`(BL-1120;`avatar-stack-overflow.ts` `measureStackAvailablePx`)。一排包在另一排裡照同一條,每一層旁邊的標題都讓;填滿寬的欄位旁邊有長標題時,外框不比一個圓加圖示窄;跟標題、按鈕同排時,多用掉箭頭前的空隙就能多露一顆才用(BL-1297,細節同 `../Combobox/combobox.spec.md`「單行溢出」)。跟別的依內容寬欄位並排、兩邊都露不滿時,多出來的寬一次給一個、給目前多拿最少的那一個;剩的寬放不下一整個標籤時給人員欄(跟 0.1.0-beta.167 看得到的一樣)【AI 推導】。欄位開好之後裡面才多出或少掉東西(轉圈、停用的箭頭),這一格的寬變了就重算:少畫一顆讓出位置,東西不見了再放回來,跟一開始就那樣相同(BL-1312)。」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Count badge 實作 「**右邊那一項(頭像或 `+N`)同時挖同一個圓,底與字一起挖**,× 四周的縫一樣寬」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#頭像堆疊(疊在一起時) 「× 顯示時,右邊那一項(頭像或 `+N`)的底與字一起讓出 × 與 2px 的縫」
 * @implements packages/design-system/src/components/OverflowIndicator/overflow-indicator.spec.md#底色與 circle 形狀在頭像堆疊裡 「**底讓左邊那顆頭像的縫與它的移除 ×,字只讓移除 ×**」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#頭像堆疊(疊在一起時) 「**只讓 ×、不讓左邊那顆的縫**」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#D. 多人 length≥2 trigger SSOT(avatar stack 視覺) 「那顆的移除 × 現身,跟自己與右邊那一項之間都留縫」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#單行溢出 「標題預設先縮到 160px」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#寬度軸(width: fill / hug) 「外框最窄 = 內距 + 框 + 間距 + 縮不了的東西」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#單行溢出 「欄位不比「外框 + 『+N』 + 箭頭」窄」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#單行溢出 「還沒露標籤的那個先少留右邊的空隙」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#寬度軸(width: fill / hug) 「那一排不凸出,比箭頭留在框裡優先」
 * @gate-contract
 *   保證: PeoplePicker「多人只選 1 位」降階成單人樣子,**互動也跟單人一樣** —— 編輯態滑過頭像只出名片、沒有移除 ×
 *         (people-picker.spec.md §C「互動」列、§E「互動」列;BL-098。user 2026-11-30 逐字:「為何這個 people picker 明明只有顯示一個人，
 *         但是 hover 上去頭像會出現x? 不合理吧？root cause 是啥？何時改壞的？」「要確保 ssot」)。
 *         量 PeoplePicker 展示「單人與多人只選 1 位對照驗證」(test-only),三對:
 *           多人 1 位・浮層內搜尋 vs 單人欄位;多人 1 位・欄位內搜尋 vs 單人欄位;MultiPersonDisplay 剩 1 人(傳了 onRemove)vs PersonDisplay。
 *         每一格滑過頭像之後:(1) 那一格沒有任何移除鈕(`[data-collection-remove]`);(2) × 會出現的位置(頭像右緣 −2、上緣 +5,
 *         AvatarDismissOverlay 的中心)點下去不是按鈕;(3) 頭像在格子裡的位置與大小與基準相同,而且頭像那一塊(頭像盒 + × 會凸出的
 *         上 1px / 右 4px)與基準逐像素相同(pixelmatch,色差門檻 0.1,差異像素必須是 0)。
 *   紅: 任一格有移除鈕 / × 位置是按鈕 / 頭像位置或大小與基準不同 / 有像素不同 → 指名格子與量到的值,exit 1。
 *   綠: 全部成立,而且每次都跑的兩面對照也成立:
 *         (a) 儀器對照:同頁兩人的頭像堆疊滑過第一顆頭像,看得到它的 ×(不透明度 1、× 正中央點下去就是它)—— 證明滑過真的生效,
 *             否則「沒看到 ×」只是沒滑過(M32「儀器要先有對照組」、M37「沒觀察到 ≠ 沒發生」);
 *         (b) 對照組:另開一次頁面,從堆疊複製真的 ×(連同修前的 `relative inline-flex group/avatar` 外層)放回三個受測格 —— 這就是
 *             2026-08-02 ccf83b24 到 2026-12-01 的 DOM —— 三格都必須紅在 (1)(2)(3)。
 *       任一對照不成立 = 儀器失效(INSTRUMENT-FAIL,exit 1),不讀成通過。
 *   量法: 靜態站開 story(openStory:渲染完成、圖片就緒、版面靜止);每格量之前 parkPointer 並等上一格的名片卡(HoverCard 關閉延遲)
 *         真的不見了,免得蓋到下一格;page.mouse.move 到頭像正中央 → settleAfterInteraction → 讀 DOM / elementFromPoint →
 *         page.screenshot(clip) 用 pngjs 解碼、pixelmatch 比。每格包一層固定高的 `data-sole-person-case`(整數高),兩格頭像的小數位相同,
 *         光柵化結果才可比。沒有固定睡眠當「已滑過」「已就緒」的代理。
 *   --selftest: 判定表(純函式,不開瀏覽器):正確形狀必綠;修前形狀(有移除鈕 / × 位置是按鈕 / 像素不同 / 頭像位置不同)各自必紅;
 *         缺量測、儀器對照沒看到 × 必判儀器失效;對照組判定(controlRedEnough)缺任何一族必判沒紅。
 * 用法:node scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs [--static=<storybook-static dir>] [--selftest [--shard=<k>/<n>]]
 *   `--selftest` 已含一趟完整判定,不必再跑一次判定模式。`--shard=<k>/<n>`(CI matrix 用):第 0 片 = 判定表 + 整趟判定(原始碼段、storybook 那一段)+ 分到的突變,其他片只跑分到的突變(怎麼分:`scripts/lib/ds-source-rows.mjs` sourceMutantShards)。
 *   原始碼段(2026-12-22;DS 原始碼打包進空白頁,`scripts/lib/ds-source-rows.mjs`,不需要 storybook 建置;`--source` 只跑這段):
 *         同名、id 不同的人點到誰產品就收到誰、只有那一列打勾;已選的人不在名單時,欄位是頭像加名字、移除播報是名字(名單裡有同名的別人也一樣,不是編號);
 *         從搜尋結果選過的人,之後清單清空、換成別人、換成同名的另一位再清空,欄位都是他本人的名字與照片(單選、頭像堆疊、標籤);同一位的名字在值與名單(在用、清掉或換掉)不同時,欄位、表單與移除播報照值,沒帶的照片用名單的,選單那一列照名單並打勾;頭像堆疊的「+N」不超出欄位(容器有內距 / 同排有標籤 / 固定寬 / 依內容寬而且旁邊沒有別的東西)
 *         (people-picker.spec.md「邊界案例」);移除 × 出現時,× 跟右邊那顆頭像或「+N」之間也露出底(avatar.spec.md「編輯態人員標籤的移除 ×」);平常「+N」的字一個像素都不少(同檔「頭像堆疊」表「哪一層讓」)。
 *         標籤欄位(Combobox)依內容寬、跟標題或按鈕同一排:標題先讓到下限、「+N」與箭頭不被切,之後才改的跟一開始就那樣相同(BL-1270、BL-1277)。
 *         同上、整排很窄或並排兩個:箭頭與「+N」都在框裡、那一排不凸出,標題只讓到最少的放得下;怎麼走到這個寬結果都相同(BL-1356)。
 *         沒有標籤的欄位(下拉、日期、時間、人員、輸入框、空的標籤欄位)依內容寬、旁邊有長標題:箭頭、圖示、頭像不超出外框的內距(BL-1350);旁邊只有按鈕或整排很窄時,那一排不因為下限凸出(BL-1374)。
 *         標籤與多人欄位填滿寬、旁邊有長標題或按鈕:「+N」與箭頭完整,那一排不凸出,用得到箭頭前的空隙;依內容寬的包在另一排裡時,跟直接放在那一排相同;標籤與多人並排時不留放得下一個標籤的空(BL-1297)。
 *         並排兩個標籤欄位:剛好放得下就多露一個標籤(BL-1374);並排的多人欄位一個變了,另一個在畫出來的第一格就對(BL-1356)。
 *         移除 × 滑過換一階、按住再深一階(color.spec.md「現有配對一覽」反相底上的透明子元素)。
 *         依內容寬的頭像欄位旁邊有標題、按鈕或另一個這種欄位時,每一格完整看得到的頭像不比 0.1.0-beta.167 少、凸出不比它多,放著不會一直跳(BL-1120 重做前的底線)。
 *         旁邊沒有東西的欄位掛上時不逼瀏覽器一個一個排版(lib/row-floor.ts)。
 *         長標題旁邊的輸入框字比框長時,打字、旁邊的東西變寬變窄,游標都看得到(lib/layout-box.ts keepTyping)。
 *         依內容寬的標籤與多人欄位在欄位內搜尋打字、整排拖寬時,頁面收到 0 次「ResizeObserver loop」錯誤(lib/hug-room.ts watchTyped;BL-1375)。
 *         收在「+N」裡的標籤字型晚到,當下與之後改寬都跟直接這樣打開相同,那一排不凸出(BL-1292、BL-1356)。
 *         多人欄位在欄位內搜尋打字:那一排放得下時頭像都在、欄位跟著字變寬;固定寬打再長都是那個寬;還露著頭像時字沒被切掉(BL-1408)。
 *         --selftest 逐一把根因還原成修前,必須剛好紅該紅的列;對照列恆綠。
 */
import { InstrumentError, REACT19_STRICT, replaceOnce, shardFromArgs, wideTestFont } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'
import {
  INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, parkPointer, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError,
} from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = path.resolve(staticArg ? staticArg.slice('--static='.length) : path.join(REPO, 'storybook-static'))
const SETTLE_FRAMES = 10 // 與其他瀏覽器閘同值(named-constant-drift 閘:同名常數不得有第二個值)
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「容差 0.01 只吸收浮點誤差」
const GEOMETRY_TOL_PX = 0.01
/** 頭像那一塊往外多拍的範圍 = AvatarDismissOverlay 凸出頭像盒的部分(person-display.tsx:top −1 / right −4,AVATAR_DISMISS_OVERLAY_PX) */
const CROP_OUT = Object.freeze({ top: 1, right: 4 })

export const STORY = 'design-system-components-peoplepicker-展示--sole-person-parity-contract'
export const PAIRS = Object.freeze([
  { subject: 'multi-menu', reference: 'single', what: '多人只選 1 位(浮層內搜尋)vs 單人欄位' },
  { subject: 'multi-trigger', reference: 'single', what: '多人只選 1 位(欄位內搜尋)vs 單人欄位' },
  { subject: 'display-multi', reference: 'display-single', what: 'MultiPersonDisplay 剩 1 人(傳了 onRemove)vs PersonDisplay' },
])
export const INSTRUMENT_CASE = 'stack'
const MEASURED_CASES = [...new Set(PAIRS.flatMap((p) => [p.reference, p.subject]))]

// ── 判定(純函式;CLI 與 selftest 共用)─────────────────────────────────────────
/**
 * @param {{ cases: Record<string, { found: boolean, geom?: { dx: number, dy: number, w: number, h: number }, removes?: number, hitButton?: boolean, hit?: string }>,
 *           pairs: { subject: string, reference: string, diffPixels?: number, sizeMismatch?: boolean }[],
 *           instrument: { found: boolean, xVisible?: boolean, xHit?: boolean } }} m
 * @returns {{ failures: { case: string, kind: 'remove' | 'hit' | 'geometry' | 'pixel', message: string }[], instrument: string[] }}
 */
export function judge(m) {
  const failures = []
  const instrument = []
  if (!m?.instrument?.found) instrument.push(`儀器對照「${INSTRUMENT_CASE}」那一格找不到頭像`)
  else if (!m.instrument.xVisible || !m.instrument.xHit) {
    instrument.push(`儀器對照失效:兩人頭像堆疊滑過第一顆頭像,× ${m.instrument.xVisible ? '看得到' : '看不到'}、正中央${m.instrument.xHit ? '' : '不'}是它 —— 滑過沒生效,「沒看到 ×」不算證據`)
  }
  for (const id of MEASURED_CASES) {
    const c = m?.cases?.[id]
    if (!c?.found) { instrument.push(`「${id}」那一格找不到頭像`); continue }
    if (!Number.isInteger(c.removes) || typeof c.hitButton !== 'boolean') { instrument.push(`「${id}」沒量到移除鈕數或 × 位置`); continue }
    if (c.removes > 0) failures.push({ case: id, kind: 'remove', message: `「${id}」滑過頭像後那一格有 ${c.removes} 個移除鈕([data-collection-remove])—— 單人樣子不該有 ×(§C / §E「互動」列)` })
    if (c.hitButton) failures.push({ case: id, kind: 'hit', message: `「${id}」× 會出現的位置點下去是按鈕(${c.hit})` })
  }
  for (const p of PAIRS) {
    const s = m?.cases?.[p.subject]
    const r = m?.cases?.[p.reference]
    if (!s?.found || !r?.found || !s.geom || !r.geom) continue // 上面已判儀器失效
    const off = ['dx', 'dy', 'w', 'h'].filter((k) => Math.abs(s.geom[k] - r.geom[k]) > GEOMETRY_TOL_PX)
    if (off.length) {
      failures.push({ case: p.subject, kind: 'geometry', message: `${p.what}:頭像在格子裡的位置 / 大小不同(${off.map((k) => `${k} ${s.geom[k]} vs ${r.geom[k]}`).join('、')})—— §E 單人 ↔ 多人 1 位必對齊` })
      continue // 位置不同時逐像素比沒有意義
    }
    const pair = m.pairs?.find((x) => x.subject === p.subject && x.reference === p.reference)
    if (!pair || (!Number.isInteger(pair.diffPixels) && !pair.sizeMismatch)) { instrument.push(`${p.what}:沒量到像素差`); continue }
    if (pair.sizeMismatch) failures.push({ case: p.subject, kind: 'pixel', message: `${p.what}:頭像那一塊的截圖大小不同` })
    else if (pair.diffPixels > 0) failures.push({ case: p.subject, kind: 'pixel', message: `${p.what}:頭像那一塊有 ${pair.diffPixels} 個像素與基準不同` })
  }
  return { failures, instrument }
}

/** 對照組(放回修前的 ×)必須在每個受測格紅在 remove / hit / pixel 三族;回傳沒紅的清單(空 = 對照組成立)。 */
export function controlRedEnough(result) {
  const missing = []
  for (const p of PAIRS) for (const kind of ['remove', 'hit', 'pixel']) {
    if (!result.failures.some((f) => f.case === p.subject && f.kind === kind)) missing.push(`${p.subject}/${kind}`)
  }
  return missing
}

function selftest() {
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest:${msg}`); ok = false } }
  const geom = { dx: 13, dy: 8, w: 24, h: 24 }
  const goodCase = () => ({ found: true, geom: { ...geom }, removes: 0, hitButton: false, hit: 'DIV' })
  const good = () => ({
    cases: Object.fromEntries(MEASURED_CASES.map((id) => [id, goodCase()])),
    pairs: PAIRS.map((p) => ({ subject: p.subject, reference: p.reference, diffPixels: 0 })),
    instrument: { found: true, xVisible: true, xHit: true },
  })
  const g = judge(good())
  expect(g.failures.length === 0 && g.instrument.length === 0, `正確形狀應綠,實得 ${JSON.stringify(g)}`)
  // 修前形狀:三個受測格都有 ×(ccf83b24 → 2026-12-01)
  const before = good()
  for (const p of PAIRS) { Object.assign(before.cases[p.subject], { removes: 1, hitButton: true, hit: 'BUTTON「移除 Alice Chen」' }); before.pairs.find((x) => x.subject === p.subject).diffPixels = 97 }
  const b = judge(before)
  expect(controlRedEnough(b).length === 0, `修前形狀應三格都紅在 remove / hit / pixel,缺 ${controlRedEnough(b).join(', ')}`)
  const one = (mut) => { const m = good(); mut(m); return judge(m) }
  expect(one((m) => { m.cases['multi-menu'].removes = 1 }).failures.some((f) => f.case === 'multi-menu' && f.kind === 'remove'), '只有移除鈕應紅在 remove')
  expect(one((m) => { m.cases['multi-trigger'].hitButton = true }).failures.some((f) => f.case === 'multi-trigger' && f.kind === 'hit'), '× 位置是按鈕應紅在 hit')
  expect(one((m) => { m.pairs[2].diffPixels = 3 }).failures.some((f) => f.case === 'display-multi' && f.kind === 'pixel'), '像素不同應紅在 pixel')
  expect(one((m) => { m.cases['multi-menu'].geom.dx = 17 }).failures.some((f) => f.kind === 'geometry'), '頭像位置不同應紅在 geometry')
  expect(one((m) => { m.cases.single.removes = 1 }).failures.some((f) => f.case === 'single'), '基準格(單人)有 × 也要紅')
  expect(one((m) => { delete m.cases['multi-trigger'] }).instrument.length > 0, '缺一格應判儀器失效')
  expect(one((m) => { m.pairs[0].diffPixels = undefined }).instrument.length > 0, '缺像素差應判儀器失效')
  expect(one((m) => { m.instrument.xVisible = false }).instrument.length > 0, '儀器對照看不到 × 應判儀器失效')
  expect(controlRedEnough(g).length === PAIRS.length * 3, '正確形狀當對照組結果時應判「沒紅」')
  console.log(ok ? '✅ people-picker-sole-person-parity selftest PASS' : '❌ people-picker-sole-person-parity selftest FAIL')
  return ok
}

// ── 量測 ─────────────────────────────────────────────────────────────────────
/** 頁面端:放回修前的 ×(從堆疊複製真的那一顆,連同 `relative inline-flex group/avatar` 外層)。**以 evaluate 序列化傳入,不得引用外部變數。** */
function restorePreFixRemove({ cases, source }) {
  const real = document.querySelector(`[data-sole-person-case="${source}"] [data-collection-remove]`)
  if (!real) return { ok: false, why: '堆疊那一格沒有 × 可以複製' }
  for (const id of cases) {
    const avatar = document.querySelector(`[data-sole-person-case="${id}"] [data-avatar-size]`)
    if (!avatar) return { ok: false, why: `「${id}」找不到頭像` }
    // 頭像在 ItemPrefix(一行高格子 line-slot)裡的那一個節點 = 修前包在 group/avatar 外層裡的那一個
    let node = avatar
    while (node.parentElement && !node.parentElement.classList.contains('line-slot')) node = node.parentElement
    if (!node.parentElement) return { ok: false, why: `「${id}」找不到頭像所在的 ItemPrefix` }
    const wrapper = document.createElement('span')
    wrapper.className = 'relative inline-flex group/avatar'
    node.replaceWith(wrapper)
    wrapper.append(node, real.cloneNode(true))
  }
  return { ok: true }
}

/** 頁面端:一格的量測(滑過之後讀)。 */
function readCase({ id, instrument }) {
  const root = document.querySelector(`[data-sole-person-case="${id}"]`)
  const avatar = root?.querySelector('[data-avatar-size]')
  if (!root || !avatar) return { found: false }
  const rr = root.getBoundingClientRect()
  const r = avatar.getBoundingClientRect()
  const describe = (el) => (el ? `${el.tagName}${el.getAttribute('aria-label') ? `「${el.getAttribute('aria-label')}」` : ''}` : 'null')
  const out = {
    found: true,
    abs: { left: r.left, top: r.top, width: r.width, height: r.height },
    geom: { dx: r.left - rr.left, dy: r.top - rr.top, w: r.width, h: r.height },
    removes: root.querySelectorAll('[data-collection-remove]').length,
  }
  const hit = document.elementFromPoint(r.right - 2, r.top + 5)
  const button = hit?.closest('button, [role="button"]')
  out.hitButton = !!button && root.contains(button)
  out.hit = describe(button ?? hit)
  if (instrument) {
    const x = avatar.closest('.group\\/avatar')?.querySelector('[data-collection-remove]')
    if (x) {
      const xr = x.getBoundingClientRect()
      const at = document.elementFromPoint(xr.left + xr.width / 2, xr.top + xr.height / 2)
      out.xVisible = Number(getComputedStyle(x).opacity) === 1 && xr.width > 0
      out.xHit = !!at && x.contains(at)
    } else { out.xVisible = false; out.xHit = false }
  }
  return out
}

async function hoverAndRead(page, id, instrument = false) {
  await parkPointer(page)
  // 上一格的名片卡(HoverCard,關閉延遲 MOTION_DELAY_CLOSE_MS)真的不見了才量下一格:卡片在頭像下方,會蓋到下面幾格
  await page.waitForFunction(() => ![...document.querySelectorAll('[data-radix-popper-content-wrapper]')].some((w) => w.getClientRects().length > 0), null, { timeout: 10_000 })
  const box = await page.evaluate((cid) => {
    const a = document.querySelector(`[data-sole-person-case="${cid}"] [data-avatar-size]`)
    if (!a) return null
    const r = a.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }, id)
  if (!box) return { found: false }
  await page.mouse.move(box.x, box.y)
  const settled = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
  if (!settled.ok) throw new StoryRenderInstrumentError(`滑過「${id}」的頭像之後版面等不到靜止`)
  const state = await page.evaluate(readCase, { id, instrument })
  if (state.found) {
    const clip = {
      x: Math.floor(state.abs.left), y: Math.floor(state.abs.top) - CROP_OUT.top,
      width: Math.ceil(state.abs.width) + CROP_OUT.right, height: Math.ceil(state.abs.height) + CROP_OUT.top,
    }
    state.png = PNG.sync.read(await page.screenshot({ clip }))
  }
  return state
}

async function measureOnce(page, origin, { control }) {
  const url = `${origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`
  await openStory(page, url, { waitFor: `[data-sole-person-case="${INSTRUMENT_CASE}"] [data-avatar-size]`, label: STORY, settleFrames: SETTLE_FRAMES })
  if (control) {
    const done = await page.evaluate(restorePreFixRemove, { cases: PAIRS.map((p) => p.subject), source: INSTRUMENT_CASE })
    if (!done.ok) throw new StoryRenderInstrumentError(`對照組放不回 ×:${done.why}`)
  }
  const cases = {}
  for (const id of MEASURED_CASES) cases[id] = await hoverAndRead(page, id)
  const instrument = await hoverAndRead(page, INSTRUMENT_CASE, true)
  await parkPointer(page)
  const pairs = PAIRS.map((p) => {
    const s = cases[p.subject]?.png
    const r = cases[p.reference]?.png
    if (!s || !r) return { subject: p.subject, reference: p.reference }
    if (s.width !== r.width || s.height !== r.height) return { subject: p.subject, reference: p.reference, sizeMismatch: true }
    return { subject: p.subject, reference: p.reference, diffPixels: pixelmatch(s.data, r.data, null, s.width, s.height, { threshold: 0.1 }) }
  })
  for (const c of Object.values(cases)) delete c.png
  delete instrument.png
  return { cases, pairs, instrument }
}

async function measure() {
  if (!staticArg) {
    requireFreshStorybookBuild(STATIC, [
      'packages/design-system/src/components/PeoplePicker/person-display.tsx',
      'packages/design-system/src/components/PeoplePicker/people-picker.tsx',
      'packages/design-system/src/components/PeoplePicker/people-picker.stories.tsx',
    ])
  }
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip()
  if (!browser) { await server.stop(); return null }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const clean = await measureOnce(page, server.origin, { control: false })
    const control = await measureOnce(page, server.origin, { control: true })
    return { clean, control }
  } finally { await browser.close(); await server.stop() }
}

// ── 原始碼段:同名的人選到誰就是誰、頭像堆疊放得下幾顆(people-picker.spec.md「邊界案例」)──────────────
const SOURCE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { DatePicker, DatePickerRange } from '@/design-system/components/DatePicker/date-picker'
import { Input } from '@/design-system/components/Input/input'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { Select } from '@/design-system/components/Select/select'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { MultiPersonDisplay } from '@/design-system/components/PeoplePicker/person-display'

const w = window as any
const person = (id: string, name: string) => ({ id, name })
const SAME = [person('p-01', 'Alice Chen'), person('p-02', 'Alice Chen'), person('p-03', 'Bob Lin')]
const TEAM = ['Alice Chen', 'Bob Lin', 'Charlie Wu', 'Diana Hsu', 'Evan Lee', 'Fiona Ho', 'George Su', 'Helen Yu'].map((n, i) => person('t-0' + i, n))
function Picker({ initial, people, keepIdOnly, ...rest }: any) {
  const [value, setValue] = React.useState(initial)
  w.__setValue = setValue
  return <PeoplePicker aria-label="負責人" people={people} value={value} onChange={(next: any) => { w.__emitted.push(next.map((p: any) => (typeof p === 'string' ? p : p.id))); w.__names = next.map((p: any) => (typeof p === 'string' ? p : p.name)); const kept = keepIdOnly ? next.map((p: any) => ({ id: p.id, name: p.name })) : next; setValue(rest.multiple ? kept : kept[0] ?? null) }} {...rest} />
}
// 遠端名錄:預設那一批有一位 Alice Chen,搜「legal」回來的是另一位
const LEGAL = person('p-09', 'Alice Chen')
function Remote() {
  const [people, setPeople] = React.useState<any[]>([SAME[0], SAME[2]])
  return <Picker people={people} initial={null} filterOption={false} onSearchChange={(q: string) => setPeople(q ? [LEGAL] : [SAME[0], SAME[2]])} />
}
// 搜尋回來兩位同名、照片不同的人;選完由量測的人用 __setPeople 換清單
const photo = (color: string) => "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Crect width='8' height='8' fill='" + color + "'/%3E%3C/svg%3E"
const TWINS = [{ ...person('p-21', 'Alice Chen'), avatarUrl: photo('red') }, { ...person('p-22', 'Alice Chen'), avatarUrl: photo('blue') }]
// 同一位(編號不變)改了名字;後一筆連照片也自己帶
w.__renamed = { name: person('p-21', 'Alice Wang'), photo: { ...person('p-21', 'Alice Wang'), avatarUrl: photo('blue') } }
w.__lists = { twins: TWINS, first: [TWINS[0]], second: [TWINS[1]], other: [SAME[2]], none: [],
  older: [SAME[2], TWINS[0]], newer: [SAME[2], { ...person('p-21', 'Alice Wu'), avatarUrl: photo('blue') }] }
function Changing({ start = 'none', ...rest }: any) {
  const [people, setPeople] = React.useState<any[]>(w.__lists[start])
  w.__setPeople = (key: string) => setPeople(w.__lists[key])
  return <Picker people={people} initial={rest.multiple ? [] : null} filterOption={false} {...rest} />
}
const box = (style: React.CSSProperties, node: React.ReactNode) => <div style={{ boxSizing: 'border-box', ...style }} data-t="box">{node}</div>
const stack = (props: any = {}) => <Picker multiple people={TEAM} initial={TEAM} {...props} />
const FACES = TEAM.map((p, i) => ({ ...p, avatarUrl: photo(['navy', 'black', 'green'][i % 3]) }))
const MANY = Array.from({ length: 14 }, (_, i) => ({ ...FACES[i % 8], id: 'm-' + i, name: FACES[i % 8].name + ' ' + i }))
const gaps = (width: number, many = false) => <div>{['sm', 'md', 'lg'].map((size) => <div key={size} data-size={size} style={{ width, marginBottom: 16 }}><Picker multiple size={size} people={many ? MANY : FACES} initial={many ? MANY : width > 200 ? FACES.slice(0, 3) : FACES} /></div>)}</div>
const CASES: Record<string, () => React.ReactNode> = {
  'gap-avatars': () => gaps(300),
  'gap-more': () => gaps(112),
  'gap-nine': () => gaps(112, true),
  'same-single': () => <Picker people={SAME} initial={null} />,
  'same-stack': () => <Picker multiple people={SAME} initial={[]} />,
  'same-pill': () => <Picker multiple multiDisplay="pill" people={SAME} initial={[]} />,
  'plain-names': () => <Picker multiple people={['Alice Chen', 'Bob Lin']} initial={[]} />,
  'gone-single': () => <Picker people={[SAME[0], SAME[2]]} initial={LEGAL} />,
  'gone-twins': () => <Picker people={SAME} initial={LEGAL} />,
  'gone-stack': () => <Picker multiple people={[SAME[0], SAME[2]]} initial={[SAME[2], LEGAL]} />,
  'gone-pill': () => <Picker multiple multiDisplay="pill" people={[SAME[0], SAME[2]]} initial={[SAME[2], LEGAL]} />,
  'gone-remote': () => <Remote />,
  'picked-single': () => <Changing start="twins" />,
  'picked-stack': () => <Changing start="twins" multiple keepIdOnly />,
  'picked-pill': () => <Changing start="twins" multiple multiDisplay="pill" keepIdOnly />,
  'picked-lone': () => <Changing start="first" keepIdOnly />,
  'renamed-single': () => <Changing start="first" initial={TWINS[0]} name="owner" />,
  'renamed-stack': () => <Changing start="first" multiple initial={[TWINS[0]]} />,
  'renamed-pill': () => <Changing start="first" multiple multiDisplay="pill" initial={[TWINS[0]]} />,
  'listed-single': () => <Changing start="older" initial={w.__renamed.name} name="owner" />,
  'listed-stack': () => <Changing start="older" multiple initial={[w.__renamed.name]} />,
  'listed-pill': () => <Changing start="older" multiple multiDisplay="pill" initial={[w.__renamed.name]} />,
  'same-name-photo': () => <Changing start="newer" initial={{ ...person('p-21', 'Alice Wu'), avatarUrl: photo('red') }} />,
  'own-photo': () => <Changing initial={TWINS[0]} />,
  'gone-unique': () => <Picker people={[SAME[2]]} initial={LEGAL} />,
  'gone-name-only': () => <Picker people={[SAME[2]]} initial="Alice Chen" />,
  'padded-edit': () => box({ width: 200, padding: 24 }, stack()),
  'padded-readonly': () => box({ width: 200, padding: 24 }, stack({ mode: 'readonly' })),
  'labelled-row': () => box({ width: 260, display: 'flex', gap: 8 }, <><span style={{ width: 100, flex: 'none' }}>負責人</span>{stack()}</>),
  'fixed-width': () => box({ width: 600 }, stack({ width: 160 })),
  'hug-padded': () => box({ width: 200, padding: 24 }, stack({ width: 'hug' })),
  'hug-roomy': () => box({ width: 600 }, stack({ width: 'hug' })),
  'fill-roomy': () => box({ width: 600 }, stack()),
}
// 依內容寬的多人欄位旁邊放各種東西(值與 HUG_BESIDE 對)
// 會縮的標題用固定寬的盒子、不靠文字撐寬:欄位分到多寬要看標題原本多寬,靠文字的話換一種字型數字就變
// 裡面放一塊一樣寬的內容:元件讀標題「原本多寬」時才讀得到(真的標題裡有字)
const cutBox = (minWidth: number, width = 560) => <span data-title className="min-w-0" style={{ width, minWidth, height: 20, overflow: 'hidden' }}><i key={width} style={{ display: 'block', width, height: 20 }} /></span>
const hug = (n: number, mode = 'edit') => stack({ width: 'hug', initial: TEAM.slice(0, n), mode })
const BESIDE: Record<string, () => React.ReactNode> = {
  none: () => null, long: () => cutBox(0), min120: () => cutBox(120), short: () => cutBox(0, 42),
  min64: () => cutBox(64), min240: () => cutBox(240),
  button: () => <button type="button" style={{ flex: 'none', width: 88 }} aria-label="建立議題" />, two: () => hug(5), titletwo: () => <>{cutBox(0)}{hug(5)}</>,
}
w.__beside = (beside: string, mode: string, n: number, width: number, fresh = true) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="hug-167">{box({ width, display: 'flex', alignItems: 'center', gap: 8 }, <>{BESIDE[beside]()}{hug(n, mode)}</>)}</div></TooltipProvider>)) }
// 欄位開好之後,裡面才多一個轉圈(或停用才出現的箭頭)。fresh = 整個重新掛上
const LATE: Record<string, (on: boolean) => any> = {
  'fill loading': (on) => ({ loading: on }), 'fixed loading': (on) => ({ loading: on, width: '100%' }), 'hug loading': (on) => ({ loading: on, width: 'hug' }),
  'pair loading': (on) => ({ loading: on, width: 'hug' }), 'pair disabled': (on) => ({ mode: on ? 'disabled' : 'readonly', width: 'hug' }), 'pair clearable': (on) => ({ clearable: on, width: 'hug' }), 'fill clearable': (on) => ({ clearable: on }), 'fill disabled': (on) => ({ mode: on ? 'disabled' : 'readonly' }), 'hug disabled': (on) => ({ mode: on ? 'disabled' : 'readonly', width: 'hug' }),
}
// 旁邊那個欄位只有 0 或 1 個人;先給 3 個人再變少,或一開始就這麼少
w.__few = (c: any, n: number, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="few">{box({ width: c.width, display: 'flex', alignItems: 'center', gap: 8 }, <>{c.title ? cutBox(0) : null}{(c.before ? [c.before, n] : [n]).map((count, i) => <PeoplePicker key={i} multiple width="hug" mode={c.mode} showDisplayEndIcon people={TEAM} value={TEAM.slice(0, count)} onChange={() => {}} aria-label="審核人" />)}{c.pair ? hug(3, c.mode) : null}{c.button ? BESIDE.button() : null}</>)}</div></TooltipProvider>)) }
// 使用端自己寫外框的最小、最大寬(class 或 style):單獨放、跟標題或按鈕同排
const OWN: Record<string, Record<string, any>> = { min: { style: { style: { minWidth: 180 } }, class: { className: 'min-w-[180px]' } }, max: { style: { style: { maxWidth: 90 } }, class: { className: 'max-w-[90px]' } } }
w.__own = (kind: string, how: string, field: string, mode: string, n: number, beside: string) => {
  w.__n = (w.__n ?? 0) + 1; const own = OWN[kind][how], picked = TEAM.slice(0, n)
  flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="own">{box({ width: 600, ...(beside === 'block' ? {} : { display: 'flex', alignItems: 'center', gap: 8 }) }, <>{beside === 'title' ? cutBox(0) : beside === 'button' ? BESIDE.button() : null}{field === 'people'
    ? <PeoplePicker multiple width="hug" mode={mode as any} showDisplayEndIcon people={TEAM} value={picked} onChange={() => {}} aria-label="審核人" {...own} />
    : <Combobox width="hug" mode={mode as any} options={TEAM.map((p) => ({ value: p.id, label: p.name }))} value={picked.map((p) => p.id)} onChange={() => {}} aria-label="標籤" {...own} />}</>)}</div></TooltipProvider>))
}
w.__late = (kind: string, widths: number[], on: boolean, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="late">{widths.map((width) => <div key={width}>{kind.startsWith('pair') ? box({ width, display: 'flex', alignItems: 'center', gap: 8 }, <>{stack(LATE[kind](on))}{hug(6)}</>) : box({ width }, stack(LATE[kind](on)))}</div>)}</div></TooltipProvider>)) }
// 標籤欄位(Combobox)依內容寬,跟標題、按鈕同一排;fresh = 整個重新掛上,不然就在原本那個上面改
const TAGS = [...TEAM, person('t-08', 'Ian Ma'), person('t-09', 'Jane Qi')].map((p) => ({ value: p.id, label: p.name }))
w.__tags = (c: any, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="tags">{box({ width: c.width ?? 400, display: 'flex', alignItems: 'center', gap: 8 }, <>{c.beside === 'long' ? <span data-title className="min-w-0 truncate">{'很長的標題'.repeat(c.words ?? 20)}</span> : null}{c.button ? <span data-button style={{ flex: 'none', width: 88, height: 20 }} /> : null}{(c.two ? [c.first ?? 2, c.n] : [c.n]).map((n: number, i: number) => <Combobox key={i} width="hug" mode={c.mode as any} wrap={c.wrap} loading={c.loading} options={TAGS} value={TAGS.slice(0, n).map((o) => o.value)} onChange={() => {}} aria-label="標籤" />)}</>)}</div></TooltipProvider>)) }
// 並排兩個停用的標籤欄位,幾排一起畫
w.__pairs = (rows: any[]) => flushSync(() => root.render(<TooltipProvider><div data-case="pairs">{rows.map((c, i) => <div key={i}>{box({ width: c.width, display: 'flex', alignItems: 'center', gap: 8 }, [c.first, 3].map((n: number, k: number) => <Combobox key={k} width="hug" mode="disabled" options={TAGS} value={TAGS.slice(0, n).map((o) => o.value)} onChange={() => {}} aria-label="標籤" />))}</div>)}</div></TooltipProvider>))
// 填滿寬、固定寬的標籤欄位,各種寬一次畫完
w.__fills = ['fill', 'fixed'].flatMap((fw) => [2, 3, 8].flatMap((n) => Array.from({ length: 24 }, (_, i) => ({ fw, n, width: 110 + i * 11 }))))
w.__fill = (mode: string, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="fill">{w.__fills.map((c: any, i: number) => <div key={i} data-fill style={{ width: c.width }}><Combobox width={c.fw === 'fill' ? 'fill' : c.width} mode={mode as any} options={TAGS} value={TAGS.slice(0, c.n).map((o) => o.value)} onChange={() => {}} aria-label="標籤" /></div>)}</div></TooltipProvider>)) }
// 沒有標籤的欄位依內容寬,跟長標題同一排;title = false 只有欄位自己(原本該有的樣子)
const FIELDS: Record<string, (p: any) => React.ReactNode> = {
  '標籤欄位(空)': (p) => <Combobox options={TAGS} value={[]} onChange={() => {}} {...p} />, '標籤欄位(不限)': (p) => <Combobox options={TAGS} unrestricted unrestrictedValue="*" value={['*']} onChange={() => {}} {...p} />,
  '下拉(空)': (p) => <Select options={TAGS} value={null} onChange={() => {}} {...p} />, '下拉(可清除)': (p) => <Select clearable options={TAGS} value="t-00" onChange={() => {}} {...p} />, '下拉(標籤)': (p) => <Select display="tag" options={TAGS} value="t-00" onChange={() => {}} {...p} />,
  '多人(空)': (p) => <PeoplePicker people={TEAM} value={[]} onChange={() => {}} {...p} />, '單人': (p) => <PeoplePicker multiple={false} people={TEAM} value={TEAM[0]} onChange={() => {}} {...p} />,
  '日期(空)': (p) => <DatePicker value={null} onChange={() => {}} {...p} />, '日期': (p) => <DatePicker value="2026-07-15" onChange={() => {}} {...p} />, '日期區間': (p) => <DatePickerRange value={['2026-07-15', '2026-08-09']} onChange={() => {}} {...p} />,
  '下拉(帶圖示、載入中)': (p) => <Select loading options={[{ ...TAGS[0], icon: ChevronDown }]} value="t-00" onChange={() => {}} {...p} />, '下拉(標籤,空)': (p) => <Select display="tag" options={TAGS} value={null} onChange={() => {}} {...p} />, '下拉(標籤,短字)': (p) => <Select display="tag" options={[{ value: 'x', label: '1' }]} value="x" onChange={() => {}} {...p} />, '標籤欄位(空、載入中)': (p) => <Combobox loading options={TAGS} value={[]} onChange={() => {}} {...p} />,
  '下拉(標籤,空、大尺寸、載入中)': (p) => <Select display="tag" size="lg" loading options={TAGS} value={null} onChange={() => {}} {...p} />, '標籤欄位(換行、載入中、可清除)': (p) => <Combobox wrap loading clearable options={TAGS} value={['t-00', 't-01']} onChange={() => {}} {...p} />,
  '下拉(自己畫,很窄)': (p) => <Select options={TAGS} value="t-00" selectedItemRenderer={() => <i style={{ width: 8, height: 8 }} />} onChange={() => {}} {...p} />,
  '日期區間(空)': (p) => <DatePickerRange value={[null, null]} onChange={() => {}} {...p} />, '時間': (p) => <TimePicker value="09:30" onChange={() => {}} {...p} />, '輸入框(可清除)': (p) => <Input clearable value="第三季" onChange={() => {}} {...p} />,
  // 尾端每一顆都要算(BL-1377);標籤樣式不畫起始圖示,就不能算
  '下拉(標籤,給了圖示)': (p) => <Select display="tag" startIcon={ChevronDown} options={[{ value: 'x', label: '1' }]} value="x" onChange={() => {}} {...p} />,
  '標籤欄位(換行,短字)': (p) => <Combobox wrap options={[{ value: 'x', label: '1' }]} value={['x']} onChange={() => {}} {...p} />, '輸入框(圖示、兩顆鈕)': (p) => <Input startIcon={ChevronDown} endAction={['上一筆', '下一筆'].map((label) => ({ icon: ChevronDown, label, onClick: () => {} }))} value="第三季" onChange={() => {}} {...p} />, '輸入框(圖示、載入中、字數)': (p) => <Input startIcon={ChevronDown} loading showCount maxLength={20} value="第三季" onChange={() => {}} {...p} />,
  // 檢視態帶箭頭:沒有框,一樣不超出自己的寬
  '下拉(檢視、箭頭)': (p) => <Select options={TAGS} value={null} onChange={() => {}} {...p} mode="view" showDisplayEndIcon />, '下拉(檢視、標籤)': (p) => <Select display="tag" options={[{ value: 'x', label: '1' }]} value="x" onChange={() => {}} {...p} mode="view" showDisplayEndIcon />, '時間(檢視、箭頭)': (p) => <TimePicker value={null} onChange={() => {}} {...p} mode="view" showDisplayEndIcon />,
  // 多選的填滿寬:標籤列與頭像堆疊收成「+N」之後的下限(BL-1297)
  '標籤(填滿寬)': (p) => <Combobox options={TAGS} value={TAGS.slice(0, 3).map((o) => o.value)} onChange={() => {}} {...p} width="fill" />, '標籤(填滿寬,可清除,一個)': (p) => <Combobox clearable options={TAGS} value={['t-00']} onChange={() => {}} {...p} width="fill" />,
  '多人(填滿寬,可清除)': (p) => <PeoplePicker multiple clearable people={TEAM} value={TEAM.slice(0, 3)} onChange={() => {}} {...p} width="fill" />, '多人(填滿寬,很多)': (p) => <PeoplePicker multiple people={MANY} value={MANY} onChange={() => {}} {...p} width="fill" />, '多人(填滿寬,一個)': (p) => <PeoplePicker multiple people={TEAM} value={TEAM.slice(0, 1)} onChange={() => {}} {...p} width="fill" />,
}
w.__fields = Object.keys(FIELDS)
// 只有填滿寬與固定寬的欄位
const MARK = { icon: ChevronDown, label: '動作', onClick: () => {} }
const FILL_FIELDS: Record<string, (p: any) => React.ReactNode> = {
  '輸入框(圖示、動作)': (p) => <Input startIcon={ChevronDown} endAction={MARK} value="第三季" onChange={() => {}} {...p} />, '數字(兩個動作)': (p) => <NumberInput endAction={[MARK, { ...MARK, label: '另一個' }]} value={1200} onChange={() => {}} {...p} />, '連結': (p) => <LinkInput value="https://example.com/order" onChange={() => {}} {...p} />,
  // 單獨用時,元件自己在外框外面多包一層直排(錯誤說明、字數)
  '連結(還沒填)': (p) => <LinkInput value="" onChange={() => {}} {...p} />, '輸入框(圖示、動作、字數)': (p) => <Input startIcon={ChevronDown} endAction={MARK} showCount maxLength={20} value="第三季" onChange={() => {}} {...p} />,
  // 沒有圖示:左右內距與框縮不了,那一排照樣要留給它
  '輸入框(沒有圖示)': (p) => <Input value="第三季" onChange={() => {}} {...p} />, '輸入框(沒有圖示、字數)': (p) => <Input showCount maxLength={20} value="第三季" onChange={() => {}} {...p} />,
}
w.__fillFields = Object.keys(FILL_FIELDS)
// 只畫一種
w.__one = (kind: string, mode: string, width: number, title: boolean, fresh = true, more: any = {}) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="field">{box({ width, display: 'flex', alignItems: 'center', gap: 8 }, <>{(title as any) === 'button' ? BESIDE.button() : title ? cutBox(0) : null}{(FIELDS[kind] ?? FILL_FIELDS[kind])({ 'aria-label': '欄位', width: 'hug', mode, ...more })}</>)}</div></TooltipProvider>)) }
// 一排包在另一排裡(裡面那一排沒有自己的寬,min-width: 0 是使用端自己寫的);nested = false 是直接放在那一排,拿來當標準。一次畫一整批
const inside = (node: React.ReactNode) => <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>{node}</div>
// 沒有標籤的欄位包在一排或兩排裡(rows)。每個欄位自己記著上一次的樣子:只換其中一個時,別的欄位不重畫
const Kept = React.memo(({ kind, more }: any) => <>{(FIELDS[kind] ?? FILL_FIELDS[kind])({ 'aria-label': '欄位', width: 'hug', ...more })}</>, (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b))
const stiff = (width?: number) => width ? <i data-stiff style={{ display: 'block', flexShrink: 0, width, height: 20 }} /> : null
w.__inRow = (c: any, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; const row = <div data-inner style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: c.own ?? 0 }}>{c.fields.map(([kind, more]: any, i: number) => kind ? <Kept key={i} kind={kind} more={more} /> : null)}{stiff(c.stiff)}</div>
  flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="inrow">{box({ width: c.width, display: c.hide ? 'none' : 'flex', alignItems: 'center', gap: 8 }, <>{cutBox(0)}{c.rows === 2 ? inside(<>{row}{stiff(c.outer)}</>) : row}</>)}</div></TooltipProvider>)) }
// 正在打字的輸入框:自己記著字,打一個字整排重畫一次
function Typing({ c }: any) {
  const [url, setUrl] = React.useState('https://example.com/reports/2026/q3/suppliers/reconciliation?view=all'), beside = { width: 'hug', 'aria-label': '旁邊' } as const
  const row = <><Input data-typing aria-label="網址" width={c.own} value={url} onChange={(e) => setUrl(e.target.value)} />{c.beside ? ({ '下拉': <Select {...beside} options={TAGS} value="t-00" onChange={() => {}} />, '標籤': <Combobox {...beside} options={TAGS} value={['t-00', 't-01']} onChange={() => {}} />, '多人': <PeoplePicker {...beside} multiple people={TEAM} value={TEAM.slice(0, 3)} onChange={() => {}} />, '一個人': <PeoplePicker {...beside} multiple people={TEAM} value={TEAM.slice(0, 1)} onChange={() => {}} /> } as any)[c.beside] : null}{stiff(c.stiff)}</>
  return box({ width: c.width, display: 'flex', alignItems: 'center', gap: 8 }, <>{cutBox(0)}{c.nested ? inside(row) : row}</>)
}
w.__typing = (c: any, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="typing"><Typing c={c} /></div></TooltipProvider>)) }
// 旁邊的東西自己冒出來、不見、換樣子;欄位沒有跟著重畫(靜)、跟著重畫各一份
const Along = ({ width, size, n }: any) => <Combobox aria-label="標籤" width={width} size={size} options={TAGS} value={TAGS.slice(0, n).map((o) => o.value)} onChange={() => {}} />, Quiet = React.memo(Along)
w.__arrive = (width: number, beside: number, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="arrive">{['fill', 'hug', 40, 160].flatMap((own) => ['sm', 'lg'].flatMap((size) => [1, 3].flatMap((n) => [Quiet, Along].map((Tags, i) => <div key={own + size + n + i} data-cell={own + ' ' + size + ' ' + n + ' 個' + (i ? '' : ' 靜')}>
  {box({ width, display: 'flex', gap: 8 }, <>{beside ? <span key="t" className={beside === 2 ? 'shrink-0' : 'min-w-0 truncate'}>{beside === 3 ? '短' : '華東區供應商對帳總表'}</span> : null}<Tags key="f" width={own} size={size} n={n} /></>)}</div>))))}</div></TooltipProvider>)) }
// 直接掛在 shadow root 底下:沒有 parentElement。丟例外 = 整個畫面不見
class Caught extends React.Component<any, any> { state = { e: '' }; static getDerivedStateFromError(e: any) { return { e: String(e.message) } } render() { return this.state.e ? <i data-dead="">{this.state.e}</i> : this.props.children } }
w.__shadow = async (kind: string, width: any) => {
  const host = document.body.appendChild(document.createElement('div')), inside = host.attachShadow({ mode: 'open' }), own = createRoot(inside), props = { width, 'aria-label': '欄位', onChange: () => {} }
  let error = ''
  for (const title of [false, true, false]) {
    try { flushSync(() => own.render(<Caught><TooltipProvider>{title ? <span>標題</span> : null}{kind === '標籤' ? <Combobox {...props} options={TAGS} value={['t-00', 't-01']} /> : <PeoplePicker {...props} multiple people={TEAM} value={TEAM.slice(0, 3)} />}</TooltipProvider></Caught>)) } catch (e: any) { error ||= e.message }
    for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(next))
  }
  error ||= inside.querySelector('[data-dead]')?.textContent || (inside.querySelector('[data-field-mode]') ? '' : '沒有畫出來')
  own.unmount(); host.remove()
  return error
}
// 在欄位內搜尋的多選欄位,跟長標題、按鈕同一排
w.__inline = (c: any) => { w.__n = (w.__n ?? 0) + 1; const field = { width: c.own ?? 'hug', searchIn: 'trigger', onChange: () => {} } as const
  flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="inline">{box({ width: c.width, display: 'flex', alignItems: 'center', gap: 8 }, <>{cutBox(0)}{c.tags === undefined ? null : <Combobox {...field} searchable clearable aria-label="標籤" options={TAGS} value={TAGS.slice(0, c.tags).map((o) => o.value)} />}{c.people === undefined ? null : <PeoplePicker {...field} multiple aria-label="審核人" people={TEAM} value={TEAM.slice(0, c.people)} />}<Button className="shrink-0">建立議題</Button></>)}</div></TooltipProvider>)) }
w.__nest = (cells: any[], fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="nest">{cells.map((c, i) => { const width = c.fill ? undefined : 'hug', field = c.kind === 'tags' ? <Combobox width={width as any} mode={c.mode} loading={c.loading} options={TAGS} value={TAGS.slice(0, c.n).map((o) => o.value)} onChange={() => {}} aria-label="標籤" /> : stack({ width, initial: TEAM.slice(0, c.n), mode: c.mode, loading: c.loading })
  return <React.Fragment key={i}>{box({ width: c.width, display: c.hide ? 'none' : 'flex', alignItems: 'center', gap: 8 }, <>{c.title ? <span data-title className="min-w-0 truncate">{'很長的標題'.repeat(c.words ?? 20)}</span> : null}{c.button ? <span style={{ flex: 'none', width: 88, height: 20 }} /> : null}{c.nested ? inside(c.twice ? inside(field) : field) : field}{c.pair ? inside(field) : null}{c.people ? hug(c.people, c.mode) : null}{c.rigid ? <span style={{ flex: 'none', width: c.rigid, height: 20 }} /> : null}</>)}</React.Fragment> })}</div></TooltipProvider>)) }
// 一排裡幾種欄位混著放:標籤、多人、下拉、空的、填滿寬的輸入框。標籤的字長短不一;v = 選了哪幾個
const MIXED = ['急', '文件', '需要後端', 'Alice Chen', '很長很長的一個標籤名字', 'QA', '行動版 Safari', '法'].map((label, i) => ({ value: 'o' + i, label }))
const Mixed = ([k, v, mode, loading, size, className]: any) => k === 'title' ? <span className="min-w-0 truncate px-4">供應商對帳與付款排程總表</span> : k === 'wrapped' ? <div className="min-w-0"><div className="truncate">第三季華東區供應商對帳與付款排程總表</div></div>
  : k === 'row' ? <div className={'flex min-w-0 items-center gap-2 ' + (size === '撐開' ? 'flex-1' : size ? 'max-w-[180px]' : '')}>{v.map((f: any, i: number) => <React.Fragment key={i}>{Mixed([f[0], f[1], f[2] ?? mode])}</React.Fragment>)}</div>
  : k === 'pinned' ? <div className="flex shrink-0 items-center gap-2" style={{ width: 300 }}>{v.map((f: any, i: number) => <React.Fragment key={i}>{Mixed([f[0], f[1], f[2] ?? mode])}</React.Fragment>)}</div>
  : k === 'stack' ? <div className="flex min-w-0 flex-1 flex-col gap-2">{v.map((row: any, i: number) => <React.Fragment key={i}>{Mixed(['row', row, mode])}</React.Fragment>)}</div>
  : k === 'label' ? <span style={{ whiteSpace: 'nowrap' }}>{v}</span>
  : k === 'contents' ? <div style={{ display: 'contents' }}>{v.map((f: any, i: number) => <React.Fragment key={i}>{Mixed([f[0], f[1], f[2] ?? mode])}</React.Fragment>)}</div>
  : k === 'button' ? <Button className="shrink-0">建立議題</Button> : k === 'input' ? <Input mode={mode} value="第三季" onChange={() => {}} aria-label="名稱" /> : k === 'select' ? <Select width="hug" size={size} mode={mode} options={MIXED} value={'o' + v} onChange={() => {}} aria-label="狀態" />
  : k === 'rigid' ? <span style={{ flex: 'none', width: v, height: 20 }} /> : k === 'fixed' ? (v === 'people' ? <PeoplePicker multiple clearable width={60} people={TEAM} value={TEAM.slice(0, 2)} onChange={() => {}} aria-label="負責人" /> : <Select clearable width={60} options={MIXED} value="o1" onChange={() => {}} aria-label="狀態" />)
  : k === 'people' ? <PeoplePicker multiple width="hug" mode={mode} loading={loading} className={className} people={TEAM} value={TEAM.slice(0, v)} onChange={() => {}} aria-label="審核人" /> : <Combobox width="hug" size={size} mode={mode} className={className} options={MIXED} value={v.map((n: number) => 'o' + n)} onChange={() => {}} aria-label="標籤" />
// 一次掛很多份人員欄位(0 或 1 位):直排,或每一份跟標題同一排
w.__many = (n: number, picked: number, titled: boolean, width = 600) => { w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}>{n ? <div data-case="many" style={{ width }}>{Array.from({ length: n }, (_, i) => <div key={i} style={titled ? { display: 'flex', alignItems: 'center', gap: 8 } : undefined}>{titled ? cutBox(0) : null}<PeoplePicker multiple people={TEAM} value={TEAM.slice(0, picked)} onChange={() => {}} aria-label="審核人" /></div>)}</div> : null}</TooltipProvider>)) }
w.__copies = (kind: 'pair' | 'loose' | 'narrow', n: number, width: number, picked = TEAM.length) => { w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="copies" style={{ width }}>{Array.from({ length: n }, (_, i) => kind === 'narrow' ? <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="min-w-0 truncate">春季官網改版</span><PeoplePicker multiple mode={(['readonly', 'disabled', 'readonly', 'disabled', 'readonly', 'edit'] as const)[i % 6]} width={[undefined, 160, 48][i % 3]} people={TEAM} value={TEAM.slice(0, picked)} onChange={() => {}} aria-label="審核人" />{i % 6 === 4 ? <Combobox multiple width="hug" options={TAGS} value={TAGS.slice(0, 3).map((tag) => tag.value)} onChange={() => {}} aria-label="標籤" /> : i % 6 === 3 ? null : <Button className="shrink-0">匯出</Button>}</div> : kind === 'pair' ? <React.Fragment key={i}><MultiPersonDisplay measured value={TEAM} /><MultiPersonDisplay measured value={TEAM.slice(0, 6)} /></React.Fragment> : <div key={i} style={{ display: 'flex' }}><div style={{ display: 'flex', minWidth: 0 }}><PeoplePicker multiple people={TEAM} value={TEAM} onChange={() => {}} aria-label="審核人" /></div></div>)}</div></TooltipProvider>)) }
w.__mix = (cells: any[], fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="mix">{cells.map((c, i) => <React.Fragment key={i}>{box({ width: c.width, minHeight: 40 /* 比最大的欄位高:欄位換尺寸時整排不變高,不會順便叫醒 */, display: c.hide ? 'none' : c.grid ? 'grid' : 'flex', gridTemplateColumns: c.grid, flexDirection: c.column ? 'column' : 'row', alignItems: c.column ? 'stretch' : 'center', gap: 8 }, <>{c.f.map(([k, v, mode = c.mode, ...more]: any, j: number) => <React.Fragment key={j}>{Mixed([k, v, mode, ...more])}</React.Fragment>)}</>)}</React.Fragment>)}</div></TooltipProvider>)) }
// 每一種各自一排、同一頁一起畫(一種一種畫要一分鐘)
// 縮不到 0 的東西:按鈕、包一層的按鈕、自己寫了下限的標題(class 與行內)、只寫 flex-1 而裡面不折行的標題
const STUCK: Record<string, () => React.ReactNode> = {
  button: () => <Button>建立議題</Button>, wrapped: () => <div><Button>建立議題</Button></div>,
  floor: () => <span className="min-w-20 flex-1 truncate">季度目標與進度</span>, floorInline: () => <span className="truncate" style={{ minWidth: 80 }}>季度目標與進度</span>, flex: () => <div className="flex-1"><i style={{ display: 'block', width: 80 }} /></div>,
}
w.__stuck = Object.keys(STUCK)
w.__field = (mode: string, width: number, title: boolean | keyof typeof STUCK | 'short' | 'three', fresh = true, more: any = {}) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="field">{w.__fields.map((kind: string) => <div key={kind} data-kind={kind}>{box({ width, display: 'flex', alignItems: 'center', gap: 8 }, <>{STUCK[title as string]?.() ?? (title === 'short' ? cutBox(0, 42) : title ? cutBox(0) : null)}{title === 'three' ? <Button>建立議題</Button> : null}<Kept key="field" kind={kind} more={{ mode, ...more }} /></>)}</div>)}</div></TooltipProvider>)) }
CASES['late-inside'] = () => box({ width: 200 }, stack())
CASES['fields-cells'] = () => box({ width: 500 }, Array.from({ length: 24 }, (_, i) => <div key={i} style={{ display: 'flex' }}><span style={{ flex: 'none', width: 200 }}>成員</span><div style={{ display: 'flex', flex: 'none', width: 240 }}><div style={{ display: 'flex', minWidth: 0, gap: 8 }}>
  <Select aria-label="角色" options={[{ value: 'a', label: '成員' }]} value="a" onChange={() => {}} /><Button size="xs">改</Button></div></div></div>))
CASES['fields-narrow'] = () => box({ width: 500 }, Array.from({ length: 24 }, (_, i) => <div key={i} style={{ display: 'flex' }}><span style={{ flex: 'none', width: 200 }}>成員</span><div style={{ display: 'flex', flex: 'none', width: 90 }}><div style={{ display: 'flex', minWidth: 0, gap: 8 }}>
  <Select aria-label="角色" options={[{ value: 'a', label: '成員' }]} value="a" onChange={() => {}} /><Button size="xs">改</Button></div></div></div>))
CASES['fields-shown'] = () => box({ width: 84, display: 'flex', gap: 8 }, <><span className="truncate min-w-0">華東區供應商對帳與付款排程總表第三季</span><div data-inner style={{ display: 'flex', minWidth: 0 }}><Button>改</Button><Combobox className="shrink-0" aria-label="標籤" options={['規劃中', '進行中', '待簽核'].map((label, i) => ({ value: 'v' + i, label }))} value={['v0', 'v1', 'v2']} onChange={() => {}} /></div></>)
CASES['fields-inner-rigid'] = () => box({ width: 120 }, <div style={{ display: 'flex', gap: 8 }}><span className="truncate min-w-0">華東區供應商對帳與付款排程總表</span><div data-inner style={{ display: 'flex', minWidth: 0 }}><Input width="hug" className="shrink-0" aria-label="單號" defaultValue="採購單 2026-118" /></div></div>)
const Pair = () => { const [more, set] = React.useState<any>(w.__pairStart); w.__pair = set; return <div style={{ display: 'flex', gap: 8 }}><span className="truncate min-w-0">華東區供應商對帳與付款排程總表</span><div data-inner style={{ display: 'flex', minWidth: 0, gap: 8 }}>
  {more === 'text' ? <span className="truncate min-w-0">成員,2026 年第三季,華東區供應商</span> : <><Select aria-label="角色" options={[{ value: 'a', label: '成員' }]} value="a" onChange={() => {}} /><Select aria-label="狀態" options={[{ value: 'a', label: '進行中' }]} value="a" onChange={() => {}} /></>}{more === true && <Button>匯出</Button>}</div></div> }
const AtOnce = () => { const row = React.useRef<HTMLDivElement>(null); const [, again] = React.useState(0); w.__again = () => flushSync(() => again((n) => n + 1)); React.useLayoutEffect(() => { w.__atOnce = [...row.current!.querySelectorAll('[data-field-mode]')].map((el) => el.getBoundingClientRect().width) })
  return <div ref={row}>{[0, 1].map((i) => <div key={i} style={{ display: 'flex', gap: 8 }}><span className="shrink-0" style={{ width: 160 }}>華東區供應商</span><Select aria-label="狀態" options={[{ value: 'a', label: '進行中' }]} value="a" onChange={() => {}} /></div>)}</div> }
// 小排裡的欄位在小排就停、外面那個欄位守到最外層:量的時候互相讀得到。右邊那個只有自己重畫
const Alone = () => { const [view, set] = React.useState(false); w.__alone = (on: boolean) => flushSync(() => set(on)); return <Select mode={view ? 'display' : undefined} width={40} aria-label="狀態" options={[{ value: 'a', label: '進行中' }]} value="a" onChange={() => {}} /> }
// 旁邊自己換,標籤欄位用 memo 包著、不跟著重畫
const StillTags = React.memo(({ width }: any) => <Combobox width={width} aria-label="標籤" options={MIXED} value={['o0', 'o1']} onChange={() => {}} />)
const Beside = ({ kinds }: any) => { const [kind, set] = React.useState(kinds); React.useEffect(() => { w.__memoSets.add(set); return () => { w.__memoSets.delete(set) } }, []); return kind ? <span className={kind === 2 ? 'shrink-0' : 'truncate min-w-0'}>{kind === 3 ? '短' : '華東區供應商對帳總表'}</span> : null }
w.__memoSets = new Set()
CASES['fields-memo'] = () => <>{[60, 120, 160, 220].flatMap((width) => ([40, 160, 'fill'] as any[]).map((own) => <div key={width + '' + own} data-memo style={{ width, display: 'flex', gap: 8 }}><Beside kinds={w.__first ?? 0} /><StillTags width={own} /></div>))}</>
CASES['fields-apart'] = () => <>{box({ width: 180, display: 'flex', gap: 8 }, <><span className="truncate min-w-0">華東區供應商對帳與付款排程總表</span><div className="flex min-w-0 flex-1 gap-2"><Select aria-label="角色" options={[{ value: 'a', label: '成員' }]} value="a" onChange={() => {}} />
  <div className="flex shrink-0 gap-2"><span>標籤</span><Combobox width={60} aria-label="標籤" options={[{ value: 'a', label: '規劃中' }]} value={['a']} onChange={() => {}} /></div></div></>)}
  {box({ width: 90, display: 'flex', gap: 8 }, <><span className="truncate min-w-0">華東區供應商對帳與付款排程總表</span><div data-inner className="flex min-w-0 flex-1 gap-2"><Input width="hug" aria-label="單號" defaultValue="PO" /><div className="flex min-w-0 gap-2 overflow-hidden"><Button>改</Button><Alone /></div></div></>)}</>
CASES['fields-at-once'] = () => box({ width: 200 }, <AtOnce />)
CASES['fields-pair'] = () => box({ width: 170 }, <Pair />)
CASES['fields-wrap'] = () => box({ width: 240 }, [<Select key="a" className="flex-1" aria-label="狀態" options={[{ value: 'a', label: '進行中' }]} value="a" onChange={() => {}} />, <Input key="b" className="flex-1" aria-label="單號" defaultValue="PO-118" />, <DatePicker key="c" className="flex-1" aria-label="日期" value="2026-12-26" onChange={() => {}} />]
  .map((field, k) => <div key={k} data-wrap style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}><span style={{ flex: 'none', width: 184 }}>華東區供應商對帳總表</span>{field}</div>))
CASES['fields-alone'] = () => box({ width: 400 }, Array.from({ length: 8 }, (_, i) => [<Input key="a" aria-label="單號" defaultValue="PO-118" />, <Select key="b" aria-label="狀態" options={[{ value: 'a', label: '進行中' }]} value="a" onChange={() => {}} />, <DatePicker key="c" aria-label="日期" value="2026-12-26" onChange={() => {}} />]
  .map((field, k) => <div key={i + '-' + k} style={{ display: 'flex' }}>{field}</div>)))
CASES['hug-pair-still'] = () => box({ width: 600, display: 'flex', gap: 8 }, <>{hug(5)}{hug(8)}</>)
CASES['hug-167'] = () => box({ width: 600 }, hug(8))
const root = createRoot(document.getElementById('root')!)
w.__show = (id: string) => { w.__n = (w.__n ?? 0) + 1; w.__emitted = []; root.render(<TooltipProvider key={w.__n}><div data-case={id} style={{ width: 600, padding: 20 }}>{CASES[id]()}</div></TooltipProvider>) }
root.render(<p data-harness-ready="">ready</p>)
`

/** 開選單、點第 n 個選項,回傳產品收到的 id 與打勾的列數 */
const pickNth = async (page, d, n) => {
  await page.locator('[data-case] [data-field-mode] [role="combobox"], [data-case] [role="combobox"]').first().click()
  await page.waitForSelector('[role="option"]', { timeout: 5000 }).catch(() => { throw new InstrumentError('人員選單沒有打開') })
  await d.settle()
  const options = page.locator('[role="option"]')
  await options.nth(n).click(); await d.settle()
  if (!await page.locator('[role="option"]').count()) { await page.locator('[data-case] [role="combobox"]').first().click(); await page.waitForSelector('[role="option"]'); await d.settle() }
  return page.evaluate(() => ({ emitted: window.__emitted.at(-1) ?? [], checked: [...document.querySelectorAll('[role="option"]')].map((o, i) => (o.getAttribute('aria-selected') === 'true' ? i : -1)).filter((i) => i >= 0) }))
}
const sameNameRow = (id, what) => ({ id, group: 'same-name', show: id, what, run: async ({ page, d }) => {
  const r = await pickNth(page, d, 1)
  return [r.emitted.length === 1 && r.emitted[0] === 'p-02' && r.checked.length === 1 && r.checked[0] === 1, `產品收到 ${JSON.stringify(r.emitted)}、打勾的列 ${JSON.stringify(r.checked)}`]
} })
/** 欄位裡看得到的字與頭像數、讀屏的移除播報 */
const fieldState = (page) => page.evaluate(() => ({ text: document.querySelector('[data-case] [data-field-mode]').innerText.replace(/\s+/g, ' ').trim(), avatars: document.querySelectorAll('[data-case] [data-field-mode] [data-avatar-size]').length,
  said: [...document.querySelectorAll('[data-case] [role="status"]')].map((e) => e.textContent.trim()).join('') }))
const goneSingleRow = (id, what, before = async () => {}) => ({ id, group: 'gone', show: id, what, run: async ({ page, d }) => {
  await before(page, d)
  const s = await fieldState(page)
  return [s.text.endsWith('Alice Chen') && !s.text.includes('p-09') && s.avatars === 1, `欄位寫「${s.text}」、頭像 ${s.avatars} 顆`]
} })
/** 選第一位(紅色照片)之後照 lists 逐次換清單,每換一次欄位都要是他本人:一顆頭像、紅色、名字 */
const pickedRow = (id, show, what, lists) => ({ id, group: 'gone', show, what, run: async ({ page, d }) => {
  await page.locator('[data-case] [role="combobox"]').first().click(); await page.waitForSelector('[role="option"]').catch(() => { throw new InstrumentError('人員選單沒有打開') })
  await page.locator('[role="option"]').first().click(); await d.settle()
  if (await page.locator('[role="option"]').count()) { await page.keyboard.press('Escape'); await d.settle() }
  const emitted = await page.evaluate(() => window.__emitted.at(-1)); if (JSON.stringify(emitted) !== '["p-21"]') throw new InstrumentError(`${id}:沒選到第一位(${JSON.stringify(emitted)})`)
  const seen = []
  for (const list of ['', ...lists]) {
    if (list) { await page.evaluate((key) => window.__setPeople(key), list); await d.settle() }
    const s = await fieldState(page)
    const colors = await page.evaluate(() => [...document.querySelectorAll('[data-case] [data-field-mode] img')].map((i) => /fill='(\w+)'/.exec(decodeURIComponent(i.src))?.[1] ?? '?'))
    if (!list && colors.join() !== 'red') throw new InstrumentError(`${id}:清單還沒換就看不到他的照片(${colors.join() || '沒有'})`)
    seen.push({ list: list || '剛選完', ok: s.avatars === 1 && colors.join() === 'red' && s.text.endsWith('Alice Chen') && !s.text.includes('p-2'), say: `${list || '剛選完'}:「${s.text}」${s.avatars} 顆 ${colors.join() || '沒有照片'}` })
  }
  return [seen.every((s) => s.ok), seen.map((s) => s.say).join(';')]
} })
/** 名單裡出現過「Alice Chen」(紅色照片)之後清掉或換掉,值換成同編號的「Alice Wang」:畫面與表單都是新名,值沒帶照片就用記住的,帶了就用值的 */
/** 欄位裡照片的底色 */
const photoColors = (page) => page.evaluate(() => [...document.querySelectorAll('[data-case] [data-field-mode] img')].map((i) => /fill='(\w+)'/.exec(decodeURIComponent(i.src))?.[1] ?? '?').join())
/** 名單第二列就是他、但名字跟值(Alice Wang)不同;名單比值舊、比值新各量一次,最後點那一列 / 移除 */
const listedRow = (id, what, multi) => ({ id, group: 'renamed', show: id, what, run: async ({ page, d }) => {
  const seen = []
  for (const [list, name, color] of [['older', 'Alice Chen', 'red'], ['newer', 'Alice Wu', 'blue']]) {
    await page.evaluate((key) => window.__setPeople(key), list); await d.settle()
    const s = await fieldState(page); const colors = await photoColors(page)
    const sent = await page.evaluate(() => [...document.querySelectorAll('[data-case] input[name="owner"]')].map((i) => i.value).join())
    await page.locator('[data-case] [role="combobox"]').first().click(); await page.waitForSelector('[role="option"]').catch(() => { throw new InstrumentError('人員選單沒有打開') }); await d.settle()
    const menu = await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].map((o) => `${o.getAttribute('aria-checked') === 'true' || (!o.hasAttribute('aria-checked') && o.getAttribute('aria-selected') === 'true') ? '勾 ' : ''}${o.innerText.replace(/\s+/g, ' ').trim().replace(/^. (?=\S+ \S+$)/, '')}`).join('、')) // 多選的勾是 aria-checked(aria-selected 只跟游標);沒照片的人前面多一個字首
    await page.keyboard.press('Escape'); await d.settle()
    seen.push({ ok: s.text.endsWith('Alice Wang') && s.avatars === 1 && colors === color && sent === (multi ? '' : 'Alice Wang') && menu === `Bob Lin、勾 ${name}`, say: `${list}:欄位寫「${s.text}」、照片 ${colors || '沒有'}(要 ${color})${multi ? '' : `、表單送「${sent}」`}、選單「${menu}」` })
  }
  await page.locator('[data-case] [role="combobox"]').first().click(); await page.waitForSelector('[role="option"]'); await d.settle()
  await page.locator('[role="option"]').nth(multi ? 0 : 1).click(); await d.settle()
  const names = await page.evaluate(() => window.__names?.join())
  seen.push({ ok: names === (multi ? 'Alice Wang,Bob Lin' : 'Alice Wu'), say: `${multi ? '再選 Bob' : '點他那一列'} → 產品收到 ${names}` })
  if (multi) {
    await page.keyboard.press('Escape'); await d.settle(); await page.locator('[data-case] [role="combobox"]').first().focus()
    for (let i = 0; i < 2; i++) { await page.keyboard.press('Backspace'); await d.settle() }
    const { said } = await fieldState(page); seen.push({ ok: said.includes('Alice Wang'), say: `移除時念「${said}」` })
  }
  return [seen.every((s) => s.ok), seen.map((s) => s.say).join(';')]
} })
// 多選不送原生表單(combobox.tsx 的 name 只掛在觸發欄位上),只有單選比表單送出的字
const renamedRow = (id, what, submits = false) => ({ id, group: 'renamed', show: id, what, run: async ({ page, d }) => {
  const read = async () => {
    const s = await fieldState(page)
    const more = await page.evaluate(() => ({ colors: [...document.querySelectorAll('[data-case] [data-field-mode] img')].map((i) => /fill='(\w+)'/.exec(decodeURIComponent(i.src))?.[1] ?? '?').join(), sent: [...document.querySelectorAll('[data-case] input[name="owner"]')].map((i) => i.value).join() }))
    return { ...s, ...more }
  }
  const before = await read()
  if (!before.text.endsWith('Alice Chen') || before.colors !== 'red' || before.sent !== (submits ? 'Alice Chen' : '')) throw new InstrumentError(`${id}:換值之前就不對(${JSON.stringify(before)})`)
  const seen = []
  for (const [list, value, color] of [['none', 'name', 'red'], ['other', 'name', 'red'], ['none', 'photo', 'blue']]) {
    await page.evaluate(([key, next]) => { const v = window.__renamed[next]; window.__setPeople(key); window.__setValue((now) => (Array.isArray(now) ? [v] : v)) }, [list, value]); await d.settle()
    const s = await read()
    seen.push({ ok: s.text.endsWith('Alice Wang') && !s.text.includes('Alice Chen') && s.sent === (submits ? 'Alice Wang' : '') && s.avatars === 1 && s.colors === color, say: `${list} / ${value}:欄位寫「${s.text}」${submits ? `、表單送「${s.sent}」` : ''}、照片 ${s.colors || '沒有'}(要 ${color})` })
  }
  return [seen.every((s) => s.ok), seen.map((s) => s.say).join(';')]
} })
const goneMultiRow = (id, what) => ({ id, group: 'gone', show: id, what, run: async ({ page, d }) => {
  const at = await fieldState(page)
  await page.locator('[data-case] [role="combobox"]').first().focus(); await page.keyboard.press('Backspace'); await d.settle()
  const s = await fieldState(page)
  const emitted = await page.evaluate(() => window.__emitted.at(-1))
  if (JSON.stringify(emitted) !== '["p-03"]') throw new InstrumentError(`${id}:Backspace 沒有移掉最後一位(產品收到 ${JSON.stringify(emitted)})`)
  return [at.avatars === 2 && !at.text.includes('p-09') && s.said.includes('Alice Chen') && !s.said.includes('p-09'), `欄位寫「${at.text}」、頭像 ${at.avatars} 顆;移除時念「${s.said}」`]
} })
/** 看得見的頭像數、「+N」、最右緣有沒有超出外框 */
const stackState = (page) => page.evaluate(() => {
  const wrapper = document.querySelector('[data-case] [data-field-mode]')
  const visible = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
  const avatars = [...wrapper.querySelectorAll('[data-avatar-size]')].filter(visible)
  const plus = [...wrapper.querySelectorAll('*')].find((e) => !e.children.length && /^\+\d+$/.test(e.textContent.trim()) && visible(e))
  const right = Math.max(...[...avatars, ...(plus ? [plus] : [])].map((e) => e.getBoundingClientRect().right))
  const cs = getComputedStyle(wrapper), wr = wrapper.getBoundingClientRect()
  const box = document.querySelector('[data-t="box"]'), bs = getComputedStyle(box)
  return { shown: avatars.length, plus: plus?.textContent.trim() ?? '', over: Math.round((right - (wr.right - parseFloat(cs.paddingRight))) * 10) / 10,
    wrapperOver: Math.round((wr.right - (box.getBoundingClientRect().right - parseFloat(bs.paddingRight))) * 10) / 10 }
})
const fitRow = (id, what, control = false) => ({ id, group: 'fit', show: id, what, control, run: async ({ page }) => {
  const s = await stackState(page)
  return [s.plus !== '' && s.shown >= 1 && s.shown + Number(s.plus.slice(1)) === 8 && s.over <= 0.5 && s.wrapperOver <= 0.5, `${s.shown} 顆 + 「${s.plus}」,右緣超出內容區 ${s.over}px、外框超出容器 ${s.wrapperOver}px`]
} })
const allRow = (id, what) => ({ id, group: 'fit', show: id, what, control: true, run: async ({ page }) => {
  const s = await stackState(page); return [s.shown === 8 && s.plus === '' && s.over <= 0.5, `${s.shown} 顆、「${s.plus}」`]
} })

/**
 * × 與右邊那一項之間的縫(avatar.spec.md「編輯態人員標籤的移除 ×」):從截圖讀 × 外面那一環(半徑 6–8,取靠內側:8 以外是 × 聚焦時的焦點框)落在右邊那一項身上的像素 ——
 * × 沒出現時是那一項自己的顏色,出現時露出欄位的底。平常就是那一項底色的點少於 3 個 = 沒量到。
 * 「+N」的字平常落在縫裡的那幾點也要露出底(字與底一起挖);`label` = 這一列就是要看字,三種尺寸加起來沒有半點字 = 沒量到
 */
const gapRow = (id, show, what, nth, reveal, label = false) => ({ id, group: 'gap', show, what, run: async ({ page, d }) => {
  const shot = async () => PNG.sync.read(await page.screenshot())
  const seen = []
  for (const size of ['sm', 'md', 'lg']) {
    await page.mouse.move(1, 1); await page.evaluate(() => document.activeElement?.blur()); await d.settle()
    const at = await page.evaluate(([size, nth]) => {
      const field = document.querySelector(`[data-size="${size}"] [data-field-mode]`), shown = (e) => e.getClientRects().length > 0
      const items = [...field.querySelectorAll('[data-avatar-stack]')].map((e) => e.parentElement).filter(shown)
      const circle = (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2 } }
      const own = items.at(nth), next = items[items.indexOf(own) + 1], x = own?.querySelector(':scope > [data-collection-remove]')
      const f = field.getBoundingClientRect()
      return own && next && x && { own: circle(own.querySelector('[data-avatar-stack]')), next: circle(next.querySelector('[data-avatar-stack]')), x: circle(x), ground: [f.right - 40, f.y + f.height / 2], label: next.textContent.trim() }
    }, [size, nth])
    if (!at) throw new InstrumentError(`${id} ${size}:找不到有 × 的那一顆與它右邊那一項`)
    const px = (img, x, y) => [0, 1, 2].map((k) => img.data[(Math.floor(y) * img.width + Math.floor(x)) * 4 + k])
    const same = (a, b) => a.every((v, k) => Math.abs(v - b[k]) <= 6)
    const rest = await shot(), ground = px(rest, ...at.ground), fill = px(rest, at.next.x, at.next.y - at.next.r + 2)
    if (same(ground, fill)) throw new InstrumentError(`${id} ${size}:右邊那一項跟底同色,看不出縫`)
    const dist = (c, x, y) => Math.hypot(x - c.x, y - c.y), ring = [], text = []
    for (let y = Math.floor(at.x.y - 9); y < at.x.y + 9; y++) for (let x = Math.floor(at.x.x - 9); x < at.x.x + 9; x++) {
      const [cx, cy] = [x + 0.5, y + 0.5]
      const away = dist(at.x, cx, cy), dark = Math.max(...px(rest, x, y)) < Math.min(...ground, ...fill) - 20
      if (Math.abs(away - 6.8) <= 0.4 && dist(at.next, cx, cy) < at.next.r - 1 && dist(at.own, cx, cy) > at.own.r + 3 && same(px(rest, x, y), fill)) ring.push([x, y])
      if (away > 6.4 && away < 7.6 && dist(at.own, cx, cy) > at.own.r + 1 && dark) text.push([x, y])
    }
    if (ring.length < 3) throw new InstrumentError(`${id} ${size}:× 外圈落在右邊那一項身上的點只有 ${ring.length} 個`)
    await reveal(page, at, size, nth); await d.settle()
    const on = await shot(), openOf = (points) => points.filter(([x, y]) => same(px(on, x, y), ground)).length
    const watch = label ? text : ring, open = openOf(watch)
    seen.push({ ok: open === watch.length, text: text.length, say: `${size}(右邊是${at.label ? `「${at.label}」` : '頭像'})${label ? '字' : ''}${open}/${watch.length} 點露出底` })
  }
  if (label && !seen.some((s) => s.text)) throw new InstrumentError(`${id}:三種尺寸都沒有字落在縫裡,看不出字有沒有一起挖`)
  return [seen.every((s) => s.ok), seen.map((s) => s.say).join(';')]
} })
/**
 * 平常(沒滑過)「+N」的字一個像素都不少:左邊那顆頭像的縫只挖底、不挖字(avatar.spec.md「頭像堆疊」表)。
 * 同一個字量兩次 —— 照現況、把字與它外面幾層的遮罩都拿掉,兩張要一樣;數字換「+1」到「+9」與「9+」、三種尺寸、三種倍率,最寬的「9+」左緣剛好碰到縫。
 * 把底的遮罩也拿掉會連縫一起填滿,所以底那一層不動;字跟底合成一層時,拿掉遮罩縫就被填滿 = 一樣判紅。
 */
const LABELS = [...Array.from({ length: 9 }, (_, i) => `+${i + 1}`), '9+']
const labelRestRow = { id: 'label-whole', group: 'gap', show: 'gap-nine', what: '平常「+1」到「+9」「9+」的字沒被左邊頭像的縫切到(三種尺寸、1 / 1.25 / 2 倍)', run: async ({ page, d }) => {
  const cdp = await page.context().newCDPSession(page), bad = []; let measured = 0
  try {
    for (const scale of [1, 1.25, 2]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 0, height: 0, deviceScaleFactor: scale, mobile: false }); await page.mouse.move(1, 1); await d.settle()
      for (const label of LABELS) {
        const found = await page.evaluate((label) => {
          const counts = [...document.querySelectorAll('[data-overflow-indicator] [data-overflow-count]')].filter((e) => e.getClientRects().length > 0)
          counts.forEach((e) => { e.textContent = label }); return counts.length
        }, label)
        if (found !== 3) throw new InstrumentError(`label-whole:要三種尺寸各一顆「+N」,找到 ${found} 顆`)
        const masks = (off) => page.evaluate((off) => document.querySelectorAll('[data-overflow-indicator] [data-overflow-count]').forEach((e) => {
          for (let n = e; !n.hasAttribute('data-overflow-indicator'); n = n.parentElement) n.style.maskImage = off ? 'none' : ''
        }), off)
        await d.settle(); const now = PNG.sync.read(await page.screenshot({ scale: 'device' })); await masks(true); await d.settle()
        const whole = PNG.sync.read(await page.screenshot({ scale: 'device' })); await masks(false); measured++
        let lost = 0; for (let i = 0; i < now.data.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(now.data[i + k] - whole.data[i + k]) > 1)) lost++
        if (lost) bad.push(`${scale} 倍「${label}」少 ${lost} 點`)
      }
    }
  } finally { await cdp.send('Emulation.clearDeviceMetricsOverride'); await cdp.detach() }
  return [bad.length === 0, bad.length ? bad.slice(0, 6).join(';') : `${measured} 格(三種尺寸各一顆)都沒少`]
} }
/** 移除 × 的底:滑過、按住各換一階(color.spec.md「現有配對一覽」反相底上的透明子元素);三種尺寸 × 兩種主題。按住後移開才放,不會真的移除 */
const removePressRow = { id: 'remove-press', group: 'press', show: 'gap-avatars', what: '移除 × 滑過換一階、按住再深一階(三種尺寸、淺色深色)', run: async ({ page, d }) => {
  const bad = [], seen = new Set()
  try {
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
      for (const size of ['sm', 'md', 'lg']) {
        const x = page.locator(`[data-size="${size}"] [data-field-mode] [data-collection-remove]`).first()
        const read = () => x.evaluate((el) => {
          const probe = el.appendChild(document.createElement('i')), color = (v) => { probe.style.backgroundColor = v; return getComputedStyle(probe).backgroundColor }
          const want = { rest: color('transparent'), hover: color('var(--inverse-neutral-hover)'), press: color('var(--inverse-neutral-active)') }; probe.remove()
          return { now: getComputedStyle(el.firstElementChild).backgroundColor, want }
        })
        await page.mouse.move(1, 1); await d.settle(); const rest = await read()
        const box = await x.boundingBox()
        if (!box) throw new InstrumentError(`remove-press:${size} 找不到移除鈕`)
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await d.settle(); const hover = await read()
        await page.mouse.down(); await d.settle(); const press = await read()
        await page.mouse.move(1, 1); await page.mouse.up(); await d.settle()
        if (new Set(Object.values(rest.want)).size !== 3) throw new InstrumentError('remove-press:平常、滑過、按住三個顏色要不同')
        const got = { rest: rest.now, hover: hover.now, press: press.now }
        for (const k of ['rest', 'hover', 'press']) if (got[k] !== rest.want[k]) bad.push(`${theme} ${size} ${k}:${got[k]},要 ${rest.want[k]}`)
        seen.add(`${theme} ${got.rest} → ${got.hover} → ${got.press}`)
      }
    }
  } finally { await page.evaluate(() => document.documentElement.removeAttribute('data-theme')) }
  return [bad.length === 0, bad.length ? bad.join(';') : [...seen].join(';')]
} }
const hoverOwn = (page, at) => page.mouse.move(at.own.x - at.own.r / 2, at.own.y)
const focusRemove = async (page, at, size) => {
  await page.keyboard.press('Shift') // 上一個輸入是鍵盤:程式聚焦才算看得見的焦點
  await page.locator(`[data-size="${size}"] [data-field-mode] [data-collection-remove]`).first().focus()
}

/** 依內容寬的多人欄位 × 旁邊的東西 × 模式 × 人數 × 整排的寬(px) */
const HUG_BESIDE = ['none', 'long', 'min120', 'short', 'button', 'two', 'titletwo']
const HUG_WIDTHS = [120, 180, 240, 300, 360, 420, 600]
const HUG_KEYS = HUG_BESIDE.flatMap((beside) => ['edit', 'readonly', 'disabled'].flatMap((mode) => [3, 8].map((n) => `${beside} ${mode} ${n}`)))
/**
 * 0.1.0-beta.167 的原始碼用同一份量法量到的(2026-12-26;`--root=<167 的原始碼> --source` 這一列是綠的)。每一格 = 完整的頭像數 / 頭像或「+N」超過箭頭左緣(沒有箭頭 = 外框內緣)幾 px / 箭頭超出外框幾 px ~ 標題的寬(取整數)。
 * BL-1120 前只看有沒有超出外框:被箭頭壓住的那一顆也算完整,看不出 0.1.0-beta.167 靠壓住來多放一顆;
 * 有兩個欄位時兩個都寫,用 + 接。照 HUG_WIDTHS 的順序。
 * 跟字型無關:標題是固定寬的盒子、「+N」量那顆圓;預設、很寬、很窄三種字型量出來每一格相同(2026-12-26)。
 */
const HUG_167 = {
  'none edit 3': '3/0/0 3/0/0 3/0/0 3/0/0 3/0/0 3/0/0 3/0/0',
  'none edit 8': '2/0/0 4/0/0 8/0/0 8/0/0 8/0/0 8/0/0 8/0/0',
  'none readonly 3': '3/0/0 3/0/0 3/0/0 3/0/0 3/0/0 3/0/0 3/0/0',
  'none readonly 8': '3/0/0 5/0/0 8/0/0 8/0/0 8/0/0 8/0/0 8/0/0',
  'none disabled 3': '3/0/0 3/0/0 3/0/0 3/0/0 3/0/0 3/0/0 3/0/0',
  'none disabled 8': '2/0/0 4/0/0 8/0/0 8/0/0 8/0/0 8/0/0 8/0/0',
  'long edit 3': '1/28/23~74 1/19/14~125 1/16/6~177 1/16/0~228 2/10/7~280 2/8/5~332 2/4/0~486',
  'long edit 8': '1/28/15~74 2/60/41~110 2/111/114~151 3/95/98~195 4/80/83~240 5/64/67~284 7/16/19~416',
  'long readonly 3': '0/47/0~77 1/40/0~130 1/34/0~184 1/27/0~237 2/21/0~291 2/14/0~344 3/0/0~505',
  'long readonly 8': '1/66/0~74 1/94/0~118 2/116/0~156 3/102/0~202 4/87/0~247 4/73/0~293 6/29/0~429',
  'long disabled 3': '0/60/0~74 0/60/0~125 0/55/0~177 0/46/0~228 1/38/0~280 1/30/0~332 2/4/0~486',
  'long disabled 8': '0/60/0~74 0/99/0~117 1/139/0~151 2/123/0~195 3/108/0~240 3/92/0~284 6/44/0~416',
  'min120 edit 3': '0/40/35~120 1/19/14~125 1/16/6~177 1/16/0~228 2/10/7~280 2/8/5~332 2/4/0~486',
  'min120 edit 8': '0/54/35~120 2/70/51~120 2/111/114~151 3/95/98~195 4/80/83~240 5/64/67~284 7/16/19~416',
  'min120 readonly 3': '0/56/0~120 1/40/0~130 1/34/0~184 1/27/0~237 2/21/0~291 2/14/0~344 3/0/0~505',
  'min120 readonly 8': '0/78/0~120 1/96/0~120 2/116/0~156 3/102/0~202 4/87/0~247 4/73/0~293 6/29/0~429',
  'min120 disabled 3': '0/60/11~120 0/60/0~125 0/55/0~177 0/46/0~228 1/38/0~280 1/30/0~332 2/4/0~486',
  'min120 disabled 8': '0/82/11~120 0/102/0~120 1/139/0~151 2/123/0~195 3/108/0~240 3/92/0~284 6/44/0~416',
  'short edit 3': '2/8/0~27 3/0/0~42 3/0/0~42 3/0/0~42 3/0/0~42 3/0/0~42 3/0/0~42',
  'short edit 8': '1/25/0~27 4/16/0~34 7/8/0~35 8/0/0~42 8/0/0~42 8/0/0~42 8/0/0~42',
  'short readonly 3': '2/3/0~33 3/0/0~42 3/0/0~42 3/0/0~42 3/0/0~42 3/0/0~42 3/0/0~42',
  'short readonly 8': '3/19/0~27 5/11/0~35 8/0/0~39 8/0/0~42 8/0/0~42 8/0/0~42 8/0/0~42',
  'short disabled 3': '1/25/0~27 3/0/0~42 3/0/0~42 3/0/0~42 3/0/0~42 3/0/0~42 3/0/0~42',
  'short disabled 8': '1/25/0~27 4/16/0~34 6/23/0~35 8/0/0~42 8/0/0~42 8/0/0~42 8/0/0~42',
  'button edit 3': '0/40/35 2/8/1 3/0/0 3/0/0 3/0/0 3/0/0 3/0/0',
  'button edit 8': '0/54/35 3/42/23 5/48/51 7/8/0 8/0/0 8/0/0 8/0/0',
  'button readonly 3': '0/56/0 3/0/0 3/0/0 3/0/0 3/0/0 3/0/0 3/0/0',
  'button readonly 8': '0/78/0 3/64/0 5/48/0 8/0/0 8/0/0 8/0/0 8/0/0',
  'button disabled 3': '0/60/11 1/26/0 3/0/0 3/0/0 3/0/0 3/0/0 3/0/0',
  'button disabled 8': '0/82/11 1/70/0 4/76/0 7/16/0 8/0/0 8/0/0 8/0/0',
  'two edit 3': '1/30/2+1/16/8 3/28/31+2/8/11 4/8/0+2/11/0 5/0/0+3/0/0 5/0/0+3/0/0 5/0/0+3/0/0 5/0/0+3/0/0',
  'two edit 8': '1/30/2+1/28/0 3/40/43+3/40/21 3/28/31+5/58/61 4/8/6+7/23/26 4/7/0+7/8/0 5/0/0+8/0/0 5/0/0+8/0/0',
  'two readonly 3': '1/28/0+1/31/0 4/20/23+2/16/0 4/8/0+3/0/0 5/0/0+3/0/0 5/0/0+3/0/0 5/0/0+3/0/0 5/0/0+3/0/0',
  'two readonly 8': '1/28/0+1/48/0 3/40/43+3/62/0 4/22/25+5/64/0 4/8/0+6/30/0 5/0/0+8/0/0 5/0/0+8/0/0 5/0/0+8/0/0',
  'two disabled 3': '1/30/2+0/57/0 3/28/31+1/36/0 4/8/0+2/11/0 5/0/0+3/0/0 5/0/0+3/0/0 5/0/0+3/0/0 5/0/0+3/0/0',
  'two disabled 8': '1/30/2+0/57/0 3/40/43+1/68/0 3/28/31+4/86/0 4/8/6+5/51/0 4/7/0+7/15/0 5/0/0+8/0/0 5/0/0+8/0/0',
  'titletwo edit 3': '0/46/27+0/34/29~38 1/49/44+1/27/22~80 2/38/33+1/20/15~122 3/28/23+1/16/8~165 2/50/53+1/16/1~208 3/39/42+2/15/0~250 4/8/11+2/8/0~378',
  'titletwo edit 8': '0/46/27+0/46/27~37 1/51/46+1/73/54~72 2/42/37+2/71/66~107 2/33/28+2/114/117~145 2/41/40+3/100/103~182 2/47/50+4/87/90~220 4/19/22+5/46/49~332',
  'titletwo readonly 3': '0/46/27+0/51/0~39 1/48/43+0/46/0~82 2/37/32+1/41/0~126 2/32/28+1/35/0~170 2/48/51+1/30/0~214 3/37/40+1/25/0~258 4/8/8+2/9/0~390',
  'titletwo readonly 8': '0/46/27+0/72/0~38 1/50/45+1/104/0~76 2/41/36+2/131/0~110 2/32/27+2/119/0~149 2/44/45+3/107/0~187 2/45/48+3/94/0~226 4/17/20+5/58/0~341',
  'titletwo disabled 3': '0/46/27+0/60/5~38 1/49/44+0/60/0~80 2/38/33+0/60/0~122 3/28/23+0/57/0~165 2/50/53+0/50/0~208 3/39/42+1/43/0~250 4/8/11+2/22/0~378',
  'titletwo disabled 8': '0/46/27+0/60/5~38 1/50/45+0/126/0~73 2/42/37+0/155/0~107 2/33/28+1/142/0~145 2/41/40+2/128/0~182 2/47/50+2/115/0~220 4/19/22+4/74/0~332',
}
/**
 * `--react19-strict`(React 19 開發版 + StrictMode)時,0.1.0-beta.167 自己量出來就不一樣的格,整列換成它在那個模式下的值:strict 只跟 strict 比。
 * 錄法同上再加 `--react19-strict`(2026-12-26,294 格全倒出來、連錄 3 次相同);跟一般模式不同的只有 120px 的 3 格,1 格凸得多、2 格凸得少,沒列的都相同。
 */
const HUG_167_STRICT = {
  'long edit 8': '1/39/20~71 2/60/41~110 2/111/114~151 3/95/98~195 4/80/83~240 5/64/67~284 7/16/19~416',
  'two edit 3': '1/28/0+1/16/5 3/28/31+2/8/11 4/8/0+2/11/0 5/0/0+3/0/0 5/0/0+3/0/0 5/0/0+3/0/0 5/0/0+3/0/0',
  'two edit 8': '1/28/0+1/28/0 3/40/43+3/40/21 3/28/31+5/58/61 4/8/6+7/23/26 4/7/0+7/8/0 5/0/0+8/0/0 5/0/0+8/0/0',
}
const HUG_BASELINE = REACT19_STRICT ? { ...HUG_167, ...HUG_167_STRICT } : HUG_167
/** 兩邊都取整數再比,各差半個像素就會差 1 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「容許多 1px」
const HUG_OUT_TOL_PX = 1
/** 開好之後才變的 [從, 到]:每一格 = 旁邊的東西、模式、人數、整排的寬。*/
const HUG_LATER = ['long', 'two', 'titletwo'].flatMap((beside) => ['edit', 'readonly', 'disabled'].flatMap((mode) => [200, 300, 420].flatMap((w) => [
  [[beside, mode, 8, 640], [beside, mode, 8, w]], [[beside, mode, 8, 120], [beside, mode, 8, w]], [[beside, mode, 3, 640], [beside, mode, 3, w]],
  ...(beside === 'long' ? [[['short', mode, 8, w], [beside, mode, 8, w]], [[beside, mode, 8, w], ['short', mode, 8, w]]] : []),
])))
const measureHugBeside = (page) => page.evaluate(async ([keys, widths]) => {
  const frame = () => new Promise((next) => requestAnimationFrame(next)), rect = (e) => e.getBoundingClientRect()
  const visible = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
  const read = () => [...document.querySelectorAll('[data-t="box"] > [data-field-mode]')].map((f) => {
    const avatars = [...f.querySelectorAll('[data-avatar-size]')].filter(visible), plus = [...f.querySelectorAll('*')].filter((e) => !e.children.length && /^\+\d+$/.test(e.textContent.trim()) && visible(e))
    // 頭像只能畫到箭頭左緣;沒有箭頭 = 外框內緣。箭頭自己被推出外框時,看外框
    const arrow = [...f.querySelectorAll('svg')].filter(visible).map(rect).sort((m, n) => n.right - m.right)[0]
    const edge = Math.min(rect(f).right - 1, arrow && arrow.left > rect(f).left + 20 ? arrow.left : Infinity)
    const out = Math.max(0, ...[...avatars, ...plus.map((e) => e.closest('[data-overflow-indicator]') ?? e)].map((e) => rect(e).right - edge)) // 「+N」量那顆圓,不量字
    return { whole: avatars.filter((e) => rect(e).right <= edge + 0.6).length, out: Math.round(out), pushed: Math.round(Math.max(0, arrow ? arrow.right - rect(f).right : 0)), total: avatars.length + Number(plus[0]?.textContent.trim().slice(1) ?? 0) }
  })
  const cells = {}, moving = [], miscounted = []
  for (const key of keys) {
    const [beside, mode, n] = key.split(' ')
    cells[key] = []
    for (const width of widths) {
      window.__beside(beside, mode, Number(n), width); await frame(); await frame(); await frame()
      const first = JSON.stringify(read()); await frame(); const now = read()
      if (JSON.stringify(now) !== first) moving.push(`${key} ${width}px`)
      if (now.length === 0 || now.at(-1).total !== Number(n)) miscounted.push(`${key} ${width}px(${now.at(-1)?.total ?? '沒有欄位'})`)
      const title = document.querySelector('[data-t="box"] > [data-title]')
      cells[key].push(now.map((f) => `${f.whole}/${f.out}/${f.pushed}`).join('+') + (title ? `~${Math.round(rect(title).width)}` : ''))
    }
  }
  window.__show('hug-167'); await frame()
  return { cells, moving, miscounted }
}, [HUG_KEYS, HUG_WIDTHS])

/** 欄位開好之後裡面才多出或少掉東西:看到的要跟一開始就那樣相同,而且最後一顆(或「+N」)不超出自己那一格 */
const LATE_WIDTHS = [120, 140, 160, 180, 200, 220, 240]
const lateRow = (id, kinds, what) => ({ id, group: 'late', show: 'late-inside', what, run: async ({ page }) => {
  const { bad, changed, cells } = await page.evaluate(async ([kinds, widths]) => {
    const frame = () => new Promise((next) => requestAnimationFrame(next)), settle = async () => { for (let i = 0; i < 4; i++) await frame() }
    // 每一種寬各一排,一起畫
    const look = () => [...document.querySelectorAll('[data-case="late"] > *')].map((row) => {
      const field = row.querySelector('[data-field-mode]'), slot = [...field.children].find((e) => e.classList.contains('flex-1'))
      const visible = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
      const avatars = [...slot.querySelectorAll('[data-avatar-size]')].filter(visible), plus = [...slot.querySelectorAll('*')].filter((e) => !e.children.length && /^\+\d+$/.test(e.textContent.trim()) && visible(e)).map((e) => e.closest('[data-overflow-indicator]') ?? e)
      const right = Math.max(...[...avatars, ...plus].map((e) => e.getBoundingClientRect().right)), over = right - slot.getBoundingClientRect().right
      return { text: `${avatars.length} 顆${plus[0]?.textContent.trim() ?? ''}、欄位 ${Math.round(field.getBoundingClientRect().width)}`, over: Math.round(over * 10) / 10 }
    })
    const bad = []; let changed = 0, cells = 0
    for (const kind of kinds) {
      const fresh = {}
      for (const on of [true, false]) { window.__late(kind, widths, on, true); await settle(); fresh[on] = look().map((c) => c.text) }
      changed += widths.filter((_, i) => fresh[true][i] !== fresh[false][i]).length
      for (const on of [true, false]) { // 接著上一個(沒有的)那一次,不重新掛;並排很擠時會用掉尾端前的空隙,壓不壓到箭頭由別的列看
        window.__late(kind, widths, on, false); await settle()
        const frames = []
        for (let i = 0; i < 6; i++) { frames.push(look()); await frame() }
        widths.forEach((width, i) => {
          const seen = new Set(frames.map((now) => now[i].text)), now = frames.at(-1)[i]
          cells++
          if (seen.size !== 1 || now.text !== fresh[on][i] || (!kind.startsWith('pair') && now.over > 0.5)) bad.push(`${kind} ${width}px ${on ? '出現' : '不見'}:${[...seen].join(' ↔ ')}、超出自己那格 ${now.over}px,一開始就這樣是 ${fresh[on][i]}`)
        })
      }
    }
    window.__show('late-inside'); await frame()
    return { bad, changed, cells }
  }, [kinds, LATE_WIDTHS])
  if (changed < kinds.length) throw new InstrumentError(`${id}:多了東西也沒有少畫(${changed} 格不同),這幾種寬量不到`)
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 3).join(';')}` : `${cells} 格都跟一開始就那樣相同`]
} })

/** 標籤欄位依內容寬,開好之後才改:欄寬與標籤跟一開始就那樣相同。`steps` = [從, 到] */
const tagsLaterRow = (id, what, steps) => ({ id, group: 'tags', show: 'late-inside', what, run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async (steps) => {
    const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const look = () => { const f = document.querySelector('[data-case="tags"] [data-t="box"]').lastElementChild; return `${Math.round(f.getBoundingClientRect().width)}px「${f.innerText.replace(/\s+/g, ' ').trim()}」` }
    const say = (c) => [c.mode, c.beside, `${c.width ?? 400}px`, `${c.n} 項`, c.button && '有按鈕', c.wrap && '換行', c.loading && '轉圈', c.words && `標題 ${c.words * 5} 字`].filter(Boolean).join(' ')
    const bad = []
    for (const [from, to] of steps) {
      window.__tags(to, true); await settle(); const want = look()
      window.__tags(from, true); await settle(); window.__tags(to, false); await settle(); const got = look()
      if (got !== want) bad.push(`${say(from)} → ${say(to)}:${got},一開始就這樣是 ${want}`)
    }
    window.__show('late-inside'); await settle()
    return { bad, cells: steps.length }
  }, steps)
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 4).join(';')}` : `${cells} 格都相同`]
} })
/** 填滿寬、固定寬:唯讀與停用互換時標籤沒變、外框的寬也沒變,只有右側多了或少了箭頭 */
const tagsFillRow = { id: 'tags-fill-later', group: 'tags', show: 'late-inside', what: '標籤欄位填滿寬、固定寬:唯讀與停用互換,多了或少了箭頭之後,看得到幾個、「+N」與一開始就那樣相同(BL-1356)', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const look = () => [...document.querySelectorAll('[data-fill]')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), bad = []
    for (const [from, to] of [['readonly', 'disabled'], ['disabled', 'readonly']]) {
      window.__fill(to, true); await settle(); const want = look()
      window.__fill(from, true); await settle(); const before = look(); window.__fill(to, false); await settle()
      if (!before.some((text, i) => text !== want[i])) throw new Error('tags-fill-later:兩種狀態看得到的都一樣,量不到')
      look().forEach((got, i) => { const c = window.__fills[i]; if (got !== want[i]) bad.push(`${c.fw === 'fill' ? '填滿' : '固定'} ${c.width}px ${c.n} 項 ${from} → ${to}:「${got}」,一開始就這樣是「${want[i]}」`) })
    }
    window.__show('late-inside'); await settle()
    return { bad, cells: window.__fills.length * 2 }
  })
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 3).join(';')}` : `${cells} 格都相同`]
} }
const each = (lists) => lists.reduce((all, [key, values]) => all.flatMap((c) => values.map((v) => ({ ...c, [key]: v }))), [{}])
const TAG_PLACES = each([['mode', ['edit', 'readonly', 'disabled', 'view']], ['beside', ['none', 'long']], ['width', [120, 400]]])
const FEWER_STEPS = TAG_PLACES.flatMap((c) => [...[[3, 1], [8, 1], [8, 3], [5, 0], [1, 5]].map(([from, to]) => [{ ...c, n: from }, { ...c, n: to }]), [{ ...c, n: 8 }, { ...c, n: 8, wrap: true }]])
const BESIDE_STEPS = each([['mode', ['edit', 'disabled']], ['width', [240, 480]], ['n', [1, 3, 8]]]).flatMap((c) => [
  [{ ...c, beside: 'long', button: true }, { ...c, beside: 'long' }], [{ ...c, beside: 'long' }, { ...c, beside: 'long', button: true }], [{ ...c, button: true }, c],
  [{ ...c, beside: 'long' }, { ...c, beside: 'long', words: 1 }], [{ ...c, beside: 'long', words: 1 }, { ...c, beside: 'long' }], [{ ...c, beside: 'long', width: 700 }, { ...c, beside: 'long' }], [{ ...c, beside: 'long', width: 120 }, { ...c, beside: 'long' }],
  // 外框裡多了或少了箭頭、轉圈(BL-1356)
  ...(c.mode === 'edit' ? [[{ ...c, beside: 'long' }, { ...c, beside: 'long', loading: true }], [{ ...c, beside: 'long', loading: true }, { ...c, beside: 'long' }]] : [[{ ...c, beside: 'long', mode: 'readonly' }, { ...c, beside: 'long' }], [{ ...c, beside: 'long' }, { ...c, beside: 'long', mode: 'readonly' }]]),
])

/** 標題留多寬:action-bar.spec.md「搜尋框 / 標題」 */
const TITLE_FLOOR = 160
/** 標籤欄位旁邊有長標題:標題先讓,標籤看得到、「+N」與箭頭完整留在框裡 */
const tagsBesideRow = { id: 'tags-beside-title', group: 'tags', show: 'late-inside', what: `標籤欄位(Combobox)依內容寬、旁邊有長標題:標題先讓到 ${TITLE_FLOOR}px,欄位放得下幾個就看得到幾個,「+N」與箭頭不被切(BL-1270)`, run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, out = []
    for (const mode of ['edit', 'readonly', 'disabled']) for (const width of [320, 420, 600, 800]) for (const n of [1, 3, 8]) {
      window.__tags({ mode, beside: 'long', width, n }, true); await settle()
      const box = document.querySelector('[data-case="tags"] [data-t="box"]'), field = box.lastElementChild, right = (e) => e.getBoundingClientRect().right
      const shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
      const tags = [...field.querySelectorAll('[data-tag-root]')].filter(shown), plus = [...field.querySelectorAll('[data-overflow-indicator]')].filter(shown), icons = [...field.querySelectorAll('svg')].filter((e) => shown(e) && !e.closest('[data-tag-root]'))
      const limit = Math.min(right(field), ...icons.map((e) => e.getBoundingClientRect().left)), text = tags[0]?.querySelector('[data-tag-text]')
      out.push({ at: `${mode} ${width}px ${n} 項`, room: width, title: box.querySelector('[data-title]').getBoundingClientRect().width, tags: tags.length, n, hidden: Number(plus[0]?.textContent.trim().slice(1) ?? 0),
        over: Math.max(0, ...[...tags, ...plus].map((e) => right(e) - limit)), out: Math.max(0, right(field) - right(box), ...icons.map((e) => right(e) - right(field))), cut: text ? text.scrollWidth - text.clientWidth : 0 })
    }
    window.__show('late-inside'); await settle()
    return out
  })
  const why = (c) => [c.tags + c.hidden !== c.n && `看到 ${c.tags} 個 +${c.hidden}`, c.over > 0.5 && `標籤或「+N」壓到右邊 ${c.over.toFixed(1)}px`, c.out > 0.5 && `箭頭或欄位凸出 ${c.out.toFixed(1)}px`, c.title < TITLE_FLOOR - 0.5 && `標題只剩 ${Math.round(c.title)}px`, c.room >= 420 && c.tags === 0 && '一個標籤都沒有', c.room >= 420 && c.cut > 0 && `標籤的字少 ${c.cut}px`].filter(Boolean)
  const bad = seen.filter((c) => why(c).length)
  return [bad.length === 0, bad.length ? `${bad.length}/${seen.length} 格:${bad.slice(0, 4).map((c) => `${c.at}:${why(c).join('、')}`).join(';')}` : `${seen.length} 格都對`]
} }

/**
 * 三句規則(BL-1356):那一排不凸出;標題讓到 160 以下只為了放下「+N」與箭頭(只有一個標籤 = 截短的那一個);
 * 結果只看當下的寬與內容 —— 拖窄再放寬、旁邊那個收走、清空再有,都跟一開始就那樣相同。
 */
const tagsTightRow = { id: 'tags-tight-row', group: 'tags', show: 'late-inside', what: '標籤欄位(Combobox)依內容寬、整排很窄或並排兩個:箭頭與「+N」都在框裡、那一排不凸出,標題只讓到最少的放得下;怎麼走到這個寬結果都相同,放著不動(BL-1356)', run: async ({ page }) => {
  const { bad, cells, arrows, tight } = await page.evaluate(async (floor) => {
    const settle = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((next) => requestAnimationFrame(next)) }, bad = []
    const rect = (e) => e.getBoundingClientRect(), shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const box = () => document.querySelector('[data-case="tags"] [data-t="box"]'), fields = () => [...box().querySelectorAll(':scope > [data-field-mode]')]
    const look = () => fields().map((f) => `${Math.round(rect(f).width)}px「${f.innerText.replace(/\s+/g, ' ').trim()}」`).join(' ')
    const name = (c) => [c.mode, `${c.width}px`, c.beside === 'long' && '長標題', c.two ? `${c.first} + ${c.n} 項` : `${c.n} 項`].filter(Boolean).join(' ')
    const fresh = async (c) => { window.__tags(c, true); await settle(); return look() }
    let cells = 0, arrows = 0, tight = 0
    for (const two of [false, true]) for (const beside of two ? ['long', 'none'] : ['long']) for (const mode of two ? ['edit', 'readonly'] : ['edit', 'readonly', 'disabled']) for (const [first, n] of two ? [[2, 1], [8, 3], [0, 3]] : [[0, 1], [0, 8]]) {
      const at = (width, more) => ({ mode, beside, two, first, n, width, ...more }), wants = {}
      for (const width of two ? [200, 260, 420] : [120, 200, 300]) {
        const c = at(width); wants[width] = await fresh(c); cells++
        await settle(); if (look() !== wants[width]) bad.push(`${name(c)}:放著還在動`)
        const right = rect(box()).right, title = box().querySelector('[data-title]')
        let least = true
        for (const f of fields()) {
          const tags = [...f.querySelectorAll('[data-tag-root]')].filter(shown), plus = [...f.querySelectorAll('[data-overflow-indicator]')].filter(shown), icons = [...f.querySelectorAll('svg')].filter((e) => shown(e) && !e.closest('[data-tag-root]'))
          const text = tags[0]?.querySelector('[data-tag-text]')
          if (tags.length > 1 || (tags.length === 1 && (plus.length > 0 || text.clientWidth > 40))) least = false
          arrows += icons.length
          const out = Math.max(0, rect(f).right - right, ...icons.map((e) => rect(e).right - rect(f).right)), over = Math.max(0, ...icons.flatMap((a) => [...tags, ...plus].map((e) => rect(e).right - rect(a).left)))
          if (out > 0.5) bad.push(`${name(c)}:欄位或箭頭凸出 ${out.toFixed(1)}px`)
          if (over > 0.5) bad.push(`${name(c)}:標籤或「+N」壓到箭頭 ${over.toFixed(1)}px`)
        }
        if (title && rect(title).width < floor - 1.5) { tight++; if (!least) bad.push(`${name(c)}:標題只剩 ${Math.round(rect(title).width)}px,欄位卻不是最少的樣子`) }
      }
      const same = (c, how) => { const got = look(); cells++; if (got !== wants[c.width]) bad.push(`${name(c)} ${how}:${got},一開始就這樣是 ${wants[c.width]}`) }
      const widths = Object.keys(wants).map(Number)
      window.__tags(at(700), true); await settle()
      for (const width of [...widths].reverse().concat(widths)) { window.__tags(at(width), false); await settle(); same(at(width), '拖過來') }
      if (two) for (const width of [420]) for (const [how, more] of [['清空再有', { n: 0 }], ['旁邊那個清空再有', { first: 0 }], ['旁邊那個收走再有', { two: false }]]) {
        await fresh(at(width)); window.__tags(at(width, more), false); await settle()
        const got = look(), want = await fresh(at(width, more)); cells++
        if (got !== want) bad.push(`${name(at(width, more))} 剛剛還是 ${first} + ${n} 項:${got},一開始就這樣是 ${want}`)
        window.__tags(at(width), false); await settle(); same(at(width), how)
      }
    }
    window.__show('late-inside'); await settle()
    return { bad, cells, arrows, tight }
  }, TITLE_FLOOR)
  if (!arrows || !tight) throw new InstrumentError('tags-tight-row:沒有量到箭頭,或沒有一格窄到標題要再讓')
  return [bad.length === 0, bad.length ? `${bad.length} 處(${cells} 格):${bad.slice(0, 5).join(';')}` : `${cells} 格都對`]
} }

/** 並排兩個標籤欄位:找出「剛好多露一個標籤」的那個寬,那時兩個欄位右邊都不能還空著 —— 空著 = 明明放得下卻少露一個 */
const tagsPairRow = { id: 'tags-pair-tight', group: 'tags', show: 'late-inside', what: '兩個標籤欄位(Combobox)並排:放得下就多露一個標籤,不因為「+N」照兩位數算、或另一個欄位的空隙沒借出來而少露;放得下就先讓每一欄都露得到一個(BL-1374、BL-1297)', run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const rows = [8, 10] /* 10:「+10」露出一個就變一位數 */.flatMap((first) => [1, 2, 4].map((want) => ({ first, want, low: 120, high: 900 }))).concat([3, 5, 8].map((first) => ({ first, low: 120, high: 900 }))) // 沒寫 want = 兩欄各至少露一個
    const at = async (width) => {
      window.__pairs(rows.map((c) => ({ ...c, width: width(c) }))); await settle()
      return [...document.querySelectorAll('[data-case="pairs"] [data-t="box"]')].map((row) => {
        const fields = [...row.querySelectorAll(':scope > [data-field-mode]')]
        // 停用的欄位裡東西靠左排,箭頭最後:箭頭右邊到內框就是沒用到的寬
        const tags = fields.map((f) => [...f.querySelectorAll('[data-tag-root]')].filter(shown).length)
        return { tags: tags.reduce((n, each) => n + each), least: Math.min(...tags), spare: fields.reduce((sum, f) => sum + f.getBoundingClientRect().right - 1 - Math.max(...[...f.querySelectorAll('svg')].filter(shown).map((e) => e.getBoundingClientRect().right)), 0) }
      })
    }
    while (rows.some((c) => c.high - c.low > 1)) {
      const mid = (c) => (c.low + c.high) >> 1, seen = await at(mid)
      rows.forEach((c, i) => { if (c.want ? seen[i].tags >= c.want : seen[i].least > 0) c.high = mid(c); else c.low = mid(c) })
    }
    const last = await at((c) => c.high), out = rows.map((c, i) => ({ at: `${c.first} + 3 項${c.want ? `露 ${c.want} 個` : '各露 1 個'}`, width: c.high, each: !c.want, ...last[i] }))
    window.__show('late-inside'); await settle()
    return out
  })
  if (seen.some((c) => c.width >= 900 || c.width <= 121)) throw new InstrumentError('tags-pair-tight:找不到剛好多露一個的寬')
  const bad = seen.filter((c) => c.spare > 4.5 || c.spare < -0.5) // 負的 = 箭頭出框。 同位數的「+1」與「+2」差約 2px(combobox.spec.md「單行溢出」),兩個欄位一共 4
  // 各露一個要多寬,跟後面還收著幾個無關;有的先多露幾個就要等到更寬
  const each = seen.filter((c) => c.each).map((c) => c.width), uneven = Math.max(...each) - Math.min(...each) > 4.5
  return [bad.length === 0 && !uneven, seen.map((c) => `${c.at} ${c.width}px 空 ${c.spare.toFixed(1)}`).join(';')]
} }

/** 沒有標籤的欄位依內容寬、多選的欄位填滿寬,旁邊有長標題:箭頭、圖示、頭像、標籤不超出外框的內距;很寬、放得下時外框不被下限撐寬 */
const fieldsBesideRow = { id: 'fields-beside-title', group: 'floor', show: 'late-inside', what: '各種欄位旁邊有長標題(沒有標籤的依內容寬,標籤與多人的填滿寬):箭頭、圖示、頭像與標籤都在外框裡,「+N」不壓到箭頭,字放不下就截斷、不折行;拖窄再放寬跟重新掛上一樣寬;很寬時不被下限撐寬、日期區間的下限剛好放得下、旁邊只有按鈕、自己寫了下限的標題、標題加按鈕,或整排很窄時不凸出那一排、使用端寫的 min-w-* 勝過它(BL-1350、BL-1297、BL-1374、BL-1377、BL-1378)', run: async ({ page }) => {
  const font = await probeCjkFont(page) // 字會不會折行,靠中文真的有一個字寬
  if (!font.ok) throw new InstrumentError(describeCjkFont(font))
  const seen = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)) }, out = []
    const read = (f) => { const rect = (e) => e.getBoundingClientRect(), r = rect(f), cs = getComputedStyle(f), shown = (what) => [...f.querySelectorAll(what)].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'), arrows = shown('svg').filter((e) => !e.closest('[data-tag-root], [data-overflow-list]')); const texts = [...f.querySelectorAll('*')].flatMap((e) => [...e.childNodes]).filter((n) => n.nodeType === 3 && n.textContent.trim()); return { width: r.width, lines: Math.max(1, ...texts.map((n) => { const range = document.createRange(); range.selectNodeContents(n); return new Set([...range.getClientRects()].map((x) => Math.round(x.top))).size })), past: r.right - rect(f.parentElement).right, edge: parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth), room: Math.min(...shown('svg, [data-avatar-size], [data-tag-root], [data-overflow-indicator]').map((e) => r.right - rect(e).right)), over: Math.max(0, rect(f).right - rect(f.parentElement).right, ...arrows.flatMap((a) => shown('[data-overflow-indicator]').map((e) => rect(e).right - rect(a).left))), letter: Math.min(99, ...shown('[data-tag-text]').map((e) => rect(e).width)) } }
    // 畫好之後讀每一種;回傳一種一筆,順序同 __fields
    const look = async (...args) => { window.__field(...args); await settle(); return [...document.querySelectorAll('[data-case="field"] [data-kind]')].map((box) => read(box.querySelector('[data-field-mode]'))) }
    for (const mode of ['edit', 'readonly', 'disabled']) {
      // 很寬的一排、旁邊只有短標題:下限不撐寬。自己一個時下限不作用,看不出來
      const alone = await look(mode, 700, 'short'), free = await look(mode, 700, 'short', true, { style: { '--field-min': '0px' } }), own = await look(mode, 700, 'short', true, { className: 'min-w-[260px]' })
      // 很窄的一排:標題讓完剩下多寬就多寬;旁邊只有縮不到 0 的東西時,不比沒有下限時多凸出那一排
      const bare = { style: { '--field-min': '0px' } }, tight = await look(mode, 90, true), stuck = []
      for (const beside of window.__stuck) { const now = await look(mode, 120, beside), free = await look(mode, 120, beside, true, bare); stuck.push(now.map((f, i) => f.past - free[i].past)) }
      // 標題加按鈕:標題讓完還不夠,欄位只拿剩下的寬。按鈕後來才出現(欄位沒有重畫)也一樣
      const three = await look(mode, 160, 'three'), threeBare = await look(mode, 160, 'three', true, bare); await look(mode, 160, true); const later = await look(mode, 160, 'three', false)
      const found = {}, rows = window.__fields.map((kind, i) => ({ kind, alone: { ...alone[i], free: free[i].width, own: own[i].width, past: tight[i].past, letter: alone[i].letter, stuck: Math.max(...stuck.map((f) => f[i]), three[i].past - threeBare[i].past), later: Math.abs(later[i].width - three[i].width) } }))
      for (const width of [120, 200, 300]) { const beside = await look(mode, width, true); found[width] = rows.map(({ kind, alone }, i) => ({ at: `${kind} ${mode} ${width}px`, alone, beside: beside[i], dragged: [] })); out.push(...found[width]) }
      // 日期區間被壓到下限時,再少 6px 圖示就會用到右內距;還用不到 = 下限留多了,標題多讓(BL-1356)
      const range = window.__fields.indexOf('日期區間'), lean = mode === 'readonly' ? [] : await look(mode, 120, true, true, { style: { '--field-min': `${found[120][range].beside.width - 6}px` } })
      if (lean.length) found[120][range].extra = lean[range].room > lean[range].edge - 3
      // 同一個不重新掛上,一路變窄再一路放寬:每一種寬都要跟剛剛重新掛上的一樣
      window.__field(mode, 700, true)
      for (const width of [420, 300, 260, 200, 160, 120, 160, 200, 260, 300]) { const now = await look(mode, width, true, false); found[width]?.forEach((c, i) => c.dragged.push(now[i].width)) }
    }
    window.__show('late-inside'); await settle()
    return out
  })
  if (!seen.some((c) => c.beside.width < c.alone.width - 20)) throw new InstrumentError('fields-beside-title:旁邊的標題沒有把任何欄位壓窄,量不到')
  const drift = (c) => Math.max(...c.dragged.map((w) => Math.abs(w - c.beside.width)))
  const why = (c) => [drift(c) > 1 && `拖過來 ${c.dragged.map(Math.round).join('/')}px,重新掛上 ${Math.round(c.beside.width)}px`, c.beside.over > 1 && `「+N」壓到箭頭,或那一排凸出 ${c.beside.over.toFixed(1)}px`, c.beside.room < -0.5 && `超出外框 ${(-c.beside.room).toFixed(1)}px`, c.beside.lines > 1 && `字折成 ${c.beside.lines} 行`, c.alone.width > c.alone.free + 0.5 && `很寬時被下限撐寬 ${Math.round(c.alone.free)} → ${Math.round(c.alone.width)}px`, c.extra && '下限比放得下的還多', /換行.* disabled/.test(c.at) && c.beside.letter < Math.min(c.alone.letter, 12) - 0.5 && `停用、換行的標籤一個字都看不到(連內距剩 ${c.beside.letter.toFixed(1)}px)`, c.alone.past > 0.5 && `整排 90px 時凸出那一排 ${c.alone.past.toFixed(1)}px`, c.alone.stuck > 0.5 && `旁邊只有縮不到 0 的東西(按鈕、自己寫了下限的標題),整排 120px 時多凸出 ${c.alone.stuck.toFixed(1)}px`, c.alone.later > 0.5 && `標題旁邊後來多一顆按鈕,寬跟一開始就有差 ${c.alone.later.toFixed(1)}px`, c.alone.own < 259.5 && `使用端自己寫的最窄寬沒有用(${Math.round(c.alone.own)}px)`].filter(Boolean)
  const bad = seen.filter((c) => why(c).length)
  return [bad.length === 0, bad.length ? `${bad.length}/${seen.length} 格:${bad.slice(0, 4).map((c) => `${c.at}:${why(c).join('、')}`).join(';')}` : `${seen.length} 格都對`]
} }
/** 多選的欄位填滿寬、跟別的東西同排:最窄寬不把那一排推出去,擠的時候用得到箭頭前的空隙 */
const fillBesideRow = { id: 'fill-beside', group: 'fill', show: 'late-inside', what: '填滿寬的標籤與多人欄位跟別的東西同排:旁邊是不讓寬的按鈕時那一排不多凸出;多人欄位收了「+N」就代表用掉箭頭前的空隙也放不下下一個,而且「+N」沒被裁掉、不壓到箭頭(BL-1297)', run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)) }, out = [], rect = (e) => e.getBoundingClientRect()
    const field = () => document.querySelector('[data-case="field"] [data-field-mode]'), past = () => Math.max(0, rect(field()).right - rect(field().parentElement).right)
    // 填滿寬、旁邊是不讓寬的按鈕:最窄寬不把那一排推得比沒有它時(使用端寫 min-w-0)更凸出
    for (const kind of window.__fields.filter((k) => k.includes('填滿寬'))) for (const mode of ['edit', 'readonly', 'disabled']) for (const width of [120, 160]) {
      window.__one(kind, mode, width, 'button', true, { className: 'min-w-0' }); await settle(); const free = past()
      window.__one(kind, mode, width, 'button'); await settle(); const now = past()
      out.push({ at: `${kind} ${mode} ${width}px 旁邊是按鈕`, bad: now > free + 0.5 && `那一排凸出 ${free.toFixed(1)} → ${now.toFixed(1)}px` })
    }
    // 填滿寬、跟標題同排:收了「+N」時,用掉空隙還放得下一個就不該收;多用的那一段不被那一格裁掉
    for (const mode of ['edit', 'readonly', 'disabled']) for (let width = 300; width <= 420; width += 6) {
      window.__one('多人(填滿寬,很多)', mode, width, true); await settle()
      const f = field(), shown = (what) => [...f.querySelectorAll(what)].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible')
      const plus = shown('[data-overflow-indicator]')[0], arrow = shown('svg').filter((e) => !e.closest('[data-avatar-stack], .group\\/avatar'))[0], faces = shown('[data-avatar-size]').map(rect)
      if (!plus || faces.length < 2) { out.push({ at: `多人填滿寬 ${mode} ${width}px`, bad: '沒有收成「+N」,量不到' }); continue }
      const end = arrow ? rect(arrow).left : rect(f).right - 2, left = end - rect(plus).right, step = faces[1].left - faces[0].left
      let clip = 0; for (let e = plus.parentElement; e !== f; e = e.parentElement) if (getComputedStyle(e).overflowX !== 'visible') clip = Math.max(clip, rect(plus).right - rect(e).right)
      out.push({ at: `多人填滿寬 ${mode} ${width}px`, bad: left >= step ? `後面還空 ${left.toFixed(1)}px,放得下一個` : left < -0.5 ? `壓到箭頭 ${(-left).toFixed(1)}px` : clip > 0.5 ? `「+N」被裁掉 ${clip.toFixed(1)}px` : false })
    }
    window.__show('late-inside'); await settle()
    return out
  })
  const bad = seen.filter((c) => c.bad)
  return [bad.length === 0, bad.length ? `${bad.length}/${seen.length} 格:${bad.slice(0, 4).map((c) => `${c.at}:${c.bad}`).join(';')}` : `${seen.length} 格都對`]
} }

/** 一排包在另一排裡:跟直接放在那一排相同,之後才改的也一樣 */
const nestedRow = { id: 'hug-nested', group: 'nest', show: 'late-inside', what: '一排包在另一排裡的標籤欄位與多人欄位,旁邊有沒有長標題都一樣:箭頭與「+N」完整,有標題時看得到幾個、欄位多寬都跟直接放在那一排相同,沒有標題時不比它少(剛打開、變寬、變窄、標題換短、少一顆按鈕、出現轉圈、填滿寬與依內容寬互換、藏起來再出現)(BL-1297)', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, rect = (e) => e.getBoundingClientRect()
    const read = () => [...document.querySelectorAll('[data-case="nest"] > [data-t="box"]')].map((box) => {
      const f = box.querySelector('[data-field-mode]'), v = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible', all = (what) => [...f.querySelectorAll(what)].filter(v)
      const items = [...all('[data-tag-root]'), ...all('[data-avatar-size]')], plus = all('[data-overflow-indicator]'), arrows = all('svg').filter((e) => !e.closest('[data-tag-root], [data-avatar-stack], .group\\/avatar')), r = rect(f)
      return { seen: items.length, look: `看得到 ${items.length} 個${plus[0]?.textContent.trim() ?? ''}、${Math.round(r.width)}px`, width: r.width,
        out: Math.max(0, r.right - rect(box).right, ...arrows.map((e) => rect(e).right - r.right), ...arrows.flatMap((a) => plus.map((e) => rect(e).right - rect(a).left))) }
    })
    const bad = []; let cells = 0
    const ways = [['剛打開', {}, null], ['由窄變寬', {}, { width: 60 }], ['由寬變窄', {}, { width: 700 }], ['少一顆按鈕', {}, { button: true }], ['標題換短', { words: 1 }, { words: 20 }], ['出現轉圈', { loading: true }, { loading: false }], ['由填滿寬改成依內容寬', {}, { fill: true }], ['由依內容寬改成填滿寬', { fill: true }, { fill: false }], ['藏起來再出現', {}, { hide: true }], ['填滿寬時出現轉圈', { fill: true, loading: true }, { fill: true, loading: false }]]
    for (const kind of ['tags', 'people']) for (const [what, to, from] of ways) {
      const list = []
      for (const mode of ['edit', 'readonly', 'disabled']) for (const width of [120, 200, 320, 480]) for (const n of [1, 3, 8]) for (const title of [true, false]) {
        if ((to.words && !title) || (to.loading && mode !== 'edit') || (kind === 'people' && n === 1)) continue
        list.push({ kind, mode, width, n, title, nested: !to.fill, twice: width > 200, ...to }) // 填滿寬的不包:裡面那一排的寬由內容決定,沒有「滿」可言
      }
      window.__nest(list.map((c) => ({ ...c, nested: false })), true); await settle(); const want = read()
      window.__nest(list.map((c) => ({ ...c, ...from })), true); await settle()
      if (from) { window.__nest(list, false); await settle() }
      const got = read()
      list.forEach((c, i) => {
        const why = [got[i].out > Math.max(1, want[i].out + 0.5) && `往右凸 ${got[i].out.toFixed(1)}px`, (c.title || to.fill ? got[i].look.split('、')[0] !== want[i].look.split('、')[0] || Math.abs(got[i].width - want[i].width) > 1 : got[i].seen < want[i].seen) && `${got[i].look},直接放在那一排是 ${want[i].look}`].filter(Boolean)
        cells++; if (why.length) bad.push(`${kind === 'tags' ? '標籤' : '多人'} ${c.mode} ${c.width}px ${c.n} 項${c.title ? ' 有標題' : ''} ${what}:${why.join('、')}`)
      })
    }
    // 兩組各包一小排、放在同一大排:一起分寬,放著不動
    window.__nest([200, 480].flatMap((width) => ['tags', 'people'].map((kind) => ({ kind, width, mode: 'edit', n: 8, title: true, nested: true, pair: true }))), true); await settle()
    const still = JSON.stringify(read()); await settle(); cells += 4; if (JSON.stringify(read()) !== still) bad.push('兩組各包一小排:放著還在動')
    window.__show('late-inside'); await settle()
    return { bad, cells }
  })
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 5).join(';')}` : `${cells} 格都相同`]
} }
/** 同排有沒有標籤的欄位(下拉、空的、輸入框),之後才改其中一個的內容 */
const mixedLaterRow = { id: 'mixed-later', group: 'later', show: 'late-inside', what: '一排裡標籤、多人、下拉、空的、輸入框混著放,改其中一個的內容、藏起一個、縮窄或拉寬之後:每一個都跟一開始就那樣相同,那一排不凸出、欄位不超出自己那一小排(BL-1297)', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, rect = (e) => e.getBoundingClientRect(), shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const read = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => { const fields = [...box.children].filter(shown); return { past: Math.max(...fields.map((f) => rect(f).right - rect(box).right), ...[...box.querySelectorAll('[data-field-mode]')].map((f) => rect(f).right - rect(f.parentElement).right)), look: fields.map((f) => `${Math.round(rect(f).width)}px ${[...f.querySelectorAll('[data-tag-root], [data-avatar-size]')].filter(shown).length} 個`).join('、') } })
    const changes = [
      ['空的 + 多人 4→6 + 標籤', [['tags', []], ['people', 4], ['tags', [1, 3, 5, 2, 6, 7]]], [['tags', []], ['people', 6], ['tags', [1, 3, 5, 2, 6, 7]]]],
      ['多人 + 標籤清空', [['people', 5], ['tags', [3]]], [['people', 5], ['tags', []]]],
      ['標籤 + 下拉換成長的字', [['tags', [1, 0, 6]], ['select', 1]], [['tags', [1, 0, 6]], ['select', 4]]],
      ['多人 + 標籤 + 空的', [['people', 6], ['tags', [1, 0, 7, 2]], ['tags', []]], [['people', 6], ['tags', [0, 4, 5, 1, 3]], ['tags', []]]],
      ['多人 + 多人出現轉圈', [['people', 6], ['people', 6]], [['people', 6], ['people', 6, undefined, true]], { least: 100 }],
      ['一個人換成檢視', [['people', 1, 'readonly'], ['button']], [['people', 1, 'view'], ['button']]],
      ['有內距的標題 + 標籤', [['title'], ['tags', [1, 3]]], [['title'], ['tags', [1, 3, 5]]], { least: 100 }],
      ['輸入框 + 標籤', [['input'], ['tags', [1, 3]]], [['input'], ['tags', [1, 3, 5]]], { least: 100 }],
      ['藏起其中一個', [['people', 1], ['people', 3], ['tags', [0, 4]]], [['people', 1], ['people', 3], ['tags', [0, 4], undefined, false, undefined, 'hidden']], { same: [['people', 1], ['people', 3]] }],
      ['包了一層的標題,拉寬', ...Array(2).fill([['wrapped'], ['tags', [1, 3, 5, 2, 6]], ['people', 6]]), { was: 120 }],
      ['多人 + 下拉,拉寬', ...Array(2).fill([['people', 4], ['select', 4]]), { was: 160 }],
      ['標籤 + 下拉,縮窄', ...Array(2).fill([['tags', [1, 3, 5, 2, 6]], ['select', 4]]), { was: 8 }],
      ['兩小排各一個,另一排的標籤變少', [['row', [['people', 8]]], ['row', [['tags', [1, 3, 5, 2, 6]]]]], [['row', [['people', 8]]], ['row', [['tags', [1]]]]]],
      ['兩個唯讀標籤,一次拉寬', ...Array(2).fill([['tags', [1, 3, 5, 2, 6], 'readonly'], ['tags', [0, 4, 7], 'readonly']]), { was: 100 }],
      ['兩小排各寫了最大寬,縮窄', ...Array(2).fill([['row', [['tags', [1, 3, 5, 2, 6]]], undefined, false, '最寬 180'], ['row', [['tags', [0, 4, 7]]], undefined, false, '最寬 180']]), { was: 8 }],
      ['一小排標籤、一小排下拉,縮窄', ...Array(2).fill([['row', [['tags', [1, 3, 5, 2, 6]]]], ['row', [['select', 4]]]]), { least: 100, was: 8 }],
      ['三小排:輸入框、多人、輸入框,再加標題', ...Array(2).fill([['row', [['input']]], ['row', [['people', 8]]], ['row', [['input']]], ['title']]), { least: 140 }],
      ['兩小排各一個,拉寬', ...Array(2).fill([['row', [['people', 5]]], ['row', [['tags', [1, 3, 5, 2, 6]]]]]), { was: 200 }],
      ['左邊一小排撐開、裝著標題與多人,右邊一小排標籤,拉寬', ...Array(2).fill([['row', [['title'], ['people', 8]], undefined, false, '撐開'], ['row', [['tags', [1, 3, 5, 2, 6]]]]]), { least: 280, was: 160 }],
      ['直排變成橫排之後才拉寬,兩小排各一個', ...Array(2).fill([['title'], ['row', [['people', 8]]], ['row', [['tags', [1, 3, 5, 2, 6]]]]]), { least: 400, was: 240, turned: true }],
      ['左邊一小排撐開、只有多人 8→1,右邊一小排標籤', [['row', [['people', 8]], undefined, false, '撐開'], ['row', [['tags', [1, 3, 5, 2, 6]]]]], [['row', [['people', 1]], undefined, false, '撐開'], ['row', [['tags', [1, 3, 5, 2, 6]]]]], { least: 120 }],
      ['空的 + 標籤 + 多人,縮窄', ...Array(2).fill([['tags', []], ['tags', [0, 5, 7, 1]], ['people', 5]]), { least: 160, was: 600 }],
      ['輸入框 + 多人 2→5 + 多人', [['input'], ['people', 2], ['people', 1]], [['input'], ['people', 5], ['people', 1]]],
      ['下拉換尺寸 + 標籤', [['select', 3, undefined, undefined, 'sm'], ['tags', [1, 2]]], [['select', 3, undefined, undefined, 'lg'], ['tags', [1, 2]]]],
      ['一個標籤換尺寸 + 標籤', [['tags', [4], undefined, undefined, 'sm'], ['tags', [1, 2]]], [['tags', [4], undefined, undefined, 'lg'], ['tags', [1, 2]]]],
      ['三個標籤欄位', [['tags', [7, 0, 1, 3, 2]], ['tags', [0, 1, 2, 3]], ['tags', [1, 4, 7, 3, 0]]], [['tags', [7, 0, 1, 3, 2]], ['tags', [0, 1, 2, 3]], ['tags', [0, 1, 2]]]],
    ]
    const list = changes.flatMap(([what, from, to, { least = 200, same = to, was, turned } = {}]) => ['edit', 'disabled'].flatMap((mode, k) => Array.from({ length: 21 }, (_, i) => ({ what, from, to, same, was, turned, mode, width: least + i * 16 + k * 8 })))), got = [], want = []
    // 剛打開的那幾格不該有「ResizeObserver 沒送完」的頁面錯誤(0.1.0-beta.167 沒有)
    let opening = false, unsent = 0; const count = (e) => { if (opening && /ResizeObserver loop/.test(e.message)) unsent++ }, open = async (f) => { opening = true; window.__mix(f, true); await settle(); opening = false }
    window.addEventListener('error', count)
    // 一批 60 排:一頁放太多排,每個欄位量寬都逼整頁重排
    for (let i = 0; i < list.length; i += 60) {
      const at = (key, column) => list.slice(i, i + 60).map((c) => ({ ...c, f: c[key], column: column && c.turned, width: key !== 'from' || !c.was ? c.width : c.was < 100 ? c.width + c.was : c.was })) // `was` = 原本多寬(小於 100 = 比現在寬多少)
      await open(at('from', true)); if (list.slice(i, i + 60).some((c) => c.turned)) { window.__mix(at('from'), false); await settle() } window.__mix(at('to'), false); await settle(); got.push(...read())
      await open(at('same')); want.push(...read())
    }
    const bad = list.flatMap((c, i) => [got[i].look !== want[i].look && `改過來 ${got[i].look},一開始就這樣是 ${want[i].look}`, Math.max(got[i].past, want[i].past) > 1 && `那一排凸出 ${Math.max(got[i].past, want[i].past).toFixed(1)}px`].filter(Boolean).map((why) => `${c.what} ${c.mode} ${c.width}px:${why}`))
    window.__show('late-inside'); await settle()
    window.removeEventListener('error', count)
    if (unsent) bad.push(`剛打開就有 ${unsent} 則「ResizeObserver 沒送完」的頁面錯誤`)
    return { bad, cells: list.length }
  })
  return [bad.length === 0, bad.length ? `${bad.length} 處(${cells} 格):${bad.slice(-1).concat(bad.slice(0, 3)).join(';')}` : `${cells} 格都相同`]
} }
/** 三個控件擠到連最少的樣子都不夠寬:還沒選人的只有提示字,先讓字;縮到只剩自己的內距與框就不再縮,少掉的由別的欄位補 */
const crushRow = { id: 'crush-order', group: 'people-tags', show: 'late-inside', what: '擠到連最少的樣子都不夠寬:只有一位的頭像不為了旁邊「請選擇人員」的字被切掉;有一欄已經縮不動時,那一排也不凸出(BL-1297)', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, rect = (e) => e.getBoundingClientRect(), bad = []
    const faces = Array.from({ length: 12 }, (_, i) => ({ mode: 'edit', width: 268 + i * 4, f: [['people', 0, 'edit', true], ['people', 1], ['button']] }))
    const stuck = [200, 204, 208].flatMap((width) => ['edit', 'disabled'].map((mode) => ({ mode, width, f: [['tags', [0, 1, 2, 3, 5]], ['people', 1], ['people', 0, 'readonly'], ['button']] })))
    const list = [...faces, ...stuck]
    window.__mix(list, true); await settle()
    document.querySelectorAll('[data-case="mix"] > [data-t="box"]').forEach((box, i) => {
      const c = list[i], at = `${i < faces.length ? '沒選人 + 一位' : '標籤 + 一位 + 沒選人'} ${c.mode} ${c.width}px`, past = Math.max(...[...box.children].map((e) => rect(e).right)) - rect(box).right
      if (past > 1) bad.push(`${at}:那一排凸出 ${past.toFixed(1)}px`)
      if (i < faces.length) { const face = box.children[1].querySelector('[data-avatar-size]'), cut = rect(face).right - rect(face.closest('.flex-1')).right; if (cut > 1) bad.push(`${at}:頭像被切掉 ${cut.toFixed(1)}px`) }
    })
    window.__show('late-inside'); await settle()
    return { bad, cells: list.length }
  })
  return [bad.length === 0, bad.length ? `${bad.length} 處(${cells} 格):${bad.slice(0, 5).join(';')}` : `${cells} 格都對`]
} }
/** 一個都還沒露的先給,只在都是標籤時:有頭像就給目前多拿最少的那一個(people-picker.spec.md「頭像堆疊放得下幾顆」) */
const peopleKeepRow = { id: 'people-beside-tags', group: 'people-tags', show: 'late-inside', what: '多人旁邊是標籤:頭像不為了讓標籤先露一個而收起來;兩個都是標籤時各露一個(BL-1374)', run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    window.__mix([{ f: [['tags', [1, 0, 5]], ['people', 6]], mode: 'edit', width: 268 }, { f: [['tags', [2, 3, 5]], ['tags', [2, 3, 5]]], mode: 'edit', width: 380 }], true); await settle()
    const out = [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => [...box.querySelectorAll('[data-field-mode]')].map((f) => [...f.querySelectorAll('[data-tag-root], [data-avatar-size]')].filter(shown).length))
    window.__show('late-inside'); await settle()
    return out
  })
  return [`${seen}` === '0,6,1,1', `標籤 + 多人 268px:${seen[0]};兩個標籤 380px:${seen[1]}(要 0,6 與 1,1)`]
} }
/** 箭頭與「+N」都在外框裡、互不壓到,那一排不凸出 */
const tidy = async (page, list) => page.evaluate(async (list) => {
  const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, rect = (e) => e.getBoundingClientRect(), shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
  const bad = []
  // 一批 60 排:一頁放太多排,每個欄位量寬都逼整頁重排
  for (let i = 0; i < list.length; i += 60) {
    const cells = list.slice(i, i + 60)
    window.__mix(cells, true); await settle()
    document.querySelectorAll('[data-case="mix"] > [data-t="box"]').forEach((box, k) => {
      const c = cells[k], at = `${c.f.map(([kind, v]) => `${kind}${Array.isArray(v) ? v.length : v ?? ''}`).join(' + ')} ${c.mode} ${c.width}px`, past = Math.max(...[...box.children].map((e) => rect(e).right)) - rect(box).right
      if (past > 1) bad.push(`${at}:那一排凸出 ${past.toFixed(1)}px`)
      for (const f of box.querySelectorAll('[data-field-mode]')) {
        const arrow = [...f.querySelectorAll('svg')].filter((e) => shown(e) && !e.closest('[data-tag-root], [data-avatar-size], [data-overflow-list]')).at(-1), plus = [...f.querySelectorAll('[data-overflow-indicator]')].filter(shown)[0]
        if (arrow && rect(arrow).right > rect(f).right + 0.5) bad.push(`${at}:箭頭出框 ${(rect(arrow).right - rect(f).right).toFixed(1)}px`)
        if (arrow && plus && rect(plus).right > rect(arrow).left + 1) bad.push(`${at}:「+N」壓到箭頭 ${(rect(plus).right - rect(arrow).left).toFixed(1)}px`)
      }
    })
  }
  window.__show('late-inside'); await settle()
  return bad
}, list)
const said = (bad, list) => [bad.length === 0, bad.length ? `${bad.length} 處(${list.length} 格):${bad.slice(0, 5).join(';')}` : `${list.length} 格都對`]
const upTo = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)
const squeezeRow = { id: 'squeeze-spare', group: 'later', show: 'late-inside', what: '依內容寬的欄位擠到連最少的樣子都不夠寬:先用掉箭頭前後的空隙,箭頭還在框裡、「+N」不壓到箭頭、那一排不凸出(BL-1297)', run: async ({ page }) => {
  const list = [...['edit', 'disabled'].flatMap((mode) => upTo(112, 200, 4).map((width) => ({ mode, width, f: [['select', 3], ['tags', [1, 2]]] }))), ...upTo(266, 290, 2).map((width) => ({ mode: 'disabled', width, f: [['tags', [0, 1, 2, 3]], ['people', 0, 'readonly'], ['tags', [0, 1, 2, 3, 5, 7]], ['button']] }))]
  return said(await tidy(page, list), list)
} }
/** 直排:旁邊的東西跟著整排一起變寬,剩多寬看起來永遠一樣 */
const columnRow = { id: 'column-wider', group: 'later', show: 'late-inside', what: '直排(flex-col)裡依內容寬的標籤欄位與多人欄位,旁邊有撐滿的按鈕:整排變寬之後,標籤與頭像放回來,跟一開始就那麼寬相同(BL-1297)', run: async ({ page }) => {
  const { bad, cells, grew } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const read = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => { const f = box.querySelector('[data-field-mode]'); return `${Math.round(f.getBoundingClientRect().width)}px ${[...f.querySelectorAll('[data-tag-root], [data-avatar-size]')].filter(shown).length} 個` })
    const list = [['tags', [1, 2, 3]], ['tags', [0, 1, 2, 4, 6]], ['people', 8]].flatMap((f) => ['edit', 'readonly', 'disabled'].flatMap((mode) => [240, 300, 360, 420, 480].map((width) => ({ column: true, mode, width, f: [f, ['button']] }))))
    window.__mix(list.map((c) => ({ ...c, width: 130 })), true); await settle(); const before = read(); window.__mix(list, false); await settle(); const got = read()
    window.__mix(list, true); await settle(); const want = read()
    window.__show('late-inside'); await settle()
    return { bad: list.flatMap((c, i) => (got[i] === want[i] ? [] : [`${c.f[0][0] === 'tags' ? '標籤' : '多人'} ${c.mode} 130 → ${c.width}px:${got[i]},一開始就這麼寬是 ${want[i]}`])), cells: list.length, grew: before.filter((x, i) => x !== want[i]).length }
  })
  if (grew < cells / 2) throw new InstrumentError(`column-wider:變寬之後幾乎沒有多露(${grew}/${cells} 格),量不到`)
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 4).join(';')}` : `${cells} 格都相同`]
} }
/** 隔著直排的不是同一排:左邊那一小排換人,右邊一大塊裡每一排的寬都沒變,不該跟著重量(欄位一多,換一次值就卡一下) */
const wakeOwnRow = { id: 'wake-own-row', group: 'apart', show: 'late-inside', what: '左邊固定寬的一小排換人數,右邊直排的一大塊裡那幾排標籤欄位不跟著重量(BL-1374)', run: async ({ page }) => {
  const { again, folded, left } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const at = (n) => [{ mode: 'edit', width: 860, f: [['pinned', [['people', n], ['tags', [1, 3, 5]]]], ['stack', Array.from({ length: 6 }, () => [['title'], ['tags', [1, 3, 5, 2, 6]]])]] }]
    window.__mix(at(8), true); await settle()
    const [pinned, stack] = document.querySelector('[data-case="mix"] > [data-t="box"]').children, faces = () => pinned.querySelectorAll('[data-avatar-size]').length, was = faces()
    let again = 0; const seen = new MutationObserver((records) => { again += records.length })
    seen.observe(stack, { subtree: true, attributeFilter: ['hidden'] })
    const folded = stack.querySelectorAll('[data-overflow-list] > [hidden]').length
    window.__mix(at(1), false); await settle()
    const left = faces() !== was
    seen.disconnect(); window.__show('late-inside'); await settle()
    return { again, folded, left }
  })
  if (!left || folded < 6) throw new InstrumentError(`wake-own-row:左邊沒有變(${left}),或右邊只有 ${folded} 個標籤收著,量不到`)
  return [again === 0, again ? `右邊的標籤被攤開、收起 ${again} 次` : `右邊 ${folded} 個收著的標籤都沒動`]
} }
/** 藏著掛上(沒打開的分頁)、之後才出現:還沒量過的不能被旁邊的叫醒搶先算,不然它自己那一次補算沒有跑,「+N」疊到箭頭 */
const shownLaterRow = { id: 'shown-later', group: 'apart', show: 'late-inside', what: '兩小排各一個多人欄位,藏著掛上之後才出現:「+N」跟箭頭的位置跟一開始就看得到相同(BL-1297)', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const read = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => [...box.querySelectorAll('[data-field-mode]')].map((f) => { const plus = [...f.querySelectorAll('[data-overflow-count]')].find(shown), arrow = [...f.querySelectorAll('svg')].filter((e) => shown(e) && !e.closest('[data-avatar-size]')).at(-1); return `寬 ${Math.round(f.getBoundingClientRect().width)}${plus ? ` ${plus.textContent}` : ''}${plus && arrow ? ` 離箭頭 ${Math.round(arrow.getBoundingClientRect().left - plus.getBoundingClientRect().right)}` : ''}` }).join('、'))
    const list = [2, 5, 8].flatMap((n) => ['edit', 'readonly', 'disabled'].flatMap((mode) => [120, 200, 320].map((width) => ({ mode, width, f: [['row', [['people', n]]], ['row', [['people', 3]]]] }))))
    window.__mix(list.map((c) => ({ ...c, hide: true })), true); await settle(); window.__mix(list, false); await settle(); const got = read()
    window.__mix(list, true); await settle(); const want = read()
    window.__show('late-inside'); await settle()
    return { bad: list.flatMap((c, i) => (got[i] === want[i] ? [] : [`${c.mode} ${c.width}px:${got[i]};一開始就看得到是 ${want[i]}`])), cells: list.length }
  })
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 3).join(' | ')}` : `${cells} 格都相同`]
} }
/** 只有一個標籤、欄位窄:先用掉離箭頭 4px 以外的空隙才截字,跟 0.1.0-beta.167 一樣露得完 */
const oneTagRoomRow = { id: 'one-tag-room', group: 'later', show: 'late-inside', what: '只有一個標籤的欄位,編輯寬 100–180px、唯讀 60–140px:截了字的,編輯離箭頭、唯讀離外框都不超過 4px,也不壓到(BL-1356)', run: async ({ page }) => {
  const { bad, cells, cut } = await page.evaluate(async () => {
    const list = ['edit', 'readonly'].flatMap((mode) => [0, 1, 2].flatMap((n) => Array.from({ length: 21 }, (_, i) => ({ mode, width: (mode === 'edit' ? 100 : 60) + i * 4, f: [['tags', [n], mode]] }))))
    window.__mix(list, true); for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next))
    const seen = [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box, i) => {
      const tag = box.querySelector('[data-tag-root]'), text = tag?.querySelector('[data-tag-text]')
      const arrow = [...box.querySelectorAll('svg')].filter((e) => !e.closest('[data-tag-root]') && e.getClientRects().length).map((e) => e.getBoundingClientRect().left)
      const end = arrow.length ? Math.min(...arrow) : box.querySelector('[data-field-mode]').getBoundingClientRect().right
      return text && { i, short: text.scrollWidth > text.clientWidth, gap: end - tag.getBoundingClientRect().right }
    })
    return { cells: seen.filter(Boolean).length, cut: seen.filter((x) => x?.short).length, bad: seen.filter((x) => x && (x.gap < 3.5 || (x.short && x.gap > 4.5))).map((x) => `${list[x.i].mode} ${list[x.i].width}px 第 ${list[x.i].f[0][1][0] + 1} 個標籤:${x.short ? '截了字' : '沒截'}、右邊還有 ${x.gap.toFixed(1)}px`) }
  })
  if (cells < 126 || !cut) throw new InstrumentError(`one-tag-room:只量到 ${cells}/126 格、截了字的 ${cut} 格`)
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 3).join(' | ')}` : `${cells} 格都對,其中 ${cut} 格截了字`]
} }

/** 藏著量不到,出現後在尺寸通知裡才第一次量,量完寬又變:那一輪瀏覽器送不出去 */
const shownQuietRow = { id: 'shown-quiet', group: 'later', show: 'late-inside', what: '標籤、多人欄位藏著掛上之後才出現:頁面收到 0 次「ResizeObserver loop」錯誤,看得到的跟一開始就出現相同,之後改寬也是(BL-1297)', run: async ({ page }) => {
  const { loops, bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }; let loops = 0, listening = false
    const hear = (e) => { if (listening && /ResizeObserver loop/.test(e.message)) loops++ }; window.addEventListener('error', hear)
    const mixes = [[['title'], ['row', [['tags', [0, 1, 2, 3, 4]]]]], [['title'], ['people', 6]], [['tags', [0, 1, 2, 3]], ['people', 5]], [['row', [['people', 6], ['tags', [1, 3, 5]]]], ['button']]]
    const list = mixes.flatMap((f) => ['edit', 'readonly', 'view'].flatMap((mode) => [240, 420, 640].map((width) => ({ mode, width, f }))))
    const read = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => [...box.querySelectorAll('[data-tag-root], [data-avatar-size], [data-overflow-indicator]')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.width].map(Math.round) }).join(' '))
    const slim = list.map((c) => ({ ...c, width: c.width - 60 }))
    window.__mix(slim, true); await settle(); const thin = read(); window.__mix(list, true); await settle(); const want = read(); listening = true
    for (const cell of list) { window.__mix([{ ...cell, hide: true }], true); await settle(); window.__mix([cell], false); await settle() }
    window.__mix(list.map((c) => ({ ...c, hide: true })), true); await settle(); window.__mix(list, false); await settle(); const got = read(); window.__mix(slim, false); await settle(); const later = read()
    window.removeEventListener('error', hear); window.__show('late-inside'); await settle()
    return { loops, cells: list.length, bad: [[got, want, '出現'], [later, thin, '出現後再縮 60px']].flatMap(([a, b, how]) => a.flatMap((x, i) => (x === b[i] ? [] : [`${how} ${list[i].width}px ${list[i].mode} ${JSON.stringify(list[i].f)}:${x};一開始就那樣是 ${b[i]}`]))) }
  })
  return [!loops && !bad.length, loops || bad.length ? `錯誤 ${loops} 次;不同 ${bad.length} 格 ${bad[0] ?? ''}` : `${cells} 格,一格一格出現、一次全部出現,都 0 次、都相同`]
} }
/** 一個標籤不收「+N」,沒有別人替它守最窄寬 */
const viewOneRow = { id: 'view-one-beside', group: 'later', show: 'late-inside', what: '檢視只有一個標籤、旁邊有別的欄位(直接放、包在小排裡):標籤看得到,不被壓到沒有寬,也不把那一排撐出去(BL-1297)', run: async ({ page }) => {
  const { bad, cells, tight } = await page.evaluate(async () => {
    const one = ['tags', [2], 'view'], beside = [['people', 3, 'disabled'], ['people', 5, 'readonly'], ['tags', [0, 1, 3], 'edit'], ['tags', [0, 1], 'view']]
    const list = beside.flatMap((other) => [[other, one], [['row', [other, one]]], [['row', [one, other]]]].flatMap((f) => [110, 180, 260, 380, 520, 680].map((width) => ({ mode: 'edit', width, f }))))
    window.__mix(list, true); for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next))
    // 只有一個標籤的那一層:不收「+N」,裡面沒有量尺
    const seen = [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => {
      const host = [...box.querySelectorAll('[data-overflow-host]')].find((e) => e.querySelectorAll('[data-tag-root]').length === 1), tag = host?.querySelector('[data-tag-root]').getBoundingClientRect(), own = host?.getBoundingClientRect()
      return tag && { out: Math.round(own.right - box.getBoundingClientRect().right), seen: Math.round(Math.min(tag.right, own.right) - Math.max(tag.left, own.left)) }
    })
    return { cells: seen.length, tight: seen.filter(Boolean).length, bad: seen.flatMap((x, i) => (x && (x.seen < 20 || x.out > 1) ? [`${list[i].width}px ${JSON.stringify(list[i].f)}:標籤看得到 ${x.seen}px、凸出 ${x.out}px`] : [])) }
  })
  if (tight < cells) throw new InstrumentError(`view-one-beside:${cells - tight} 格找不到那一個標籤,量不到`)
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 3).join(' | ')}` : `${cells} 格都看得到`]
} }
/** 兩欄的格線(標籤在左、欄位在右):左邊的字變短,右邊那一欄變寬,格線自己的寬沒變 */
const gridRow = { id: 'grid-label', group: 'later', show: 'late-inside', what: '依內容寬的標籤欄位、多人欄位放在兩欄格線的右邊,左邊的字變短變長之後,跟一開始就這樣相同;一列包一層 `display: contents` 也一樣(BL-1410)', run: async ({ page }) => {
  const { bad, cells, grew } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const read = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => { const f = box.querySelector('[data-field-mode]'); return `${Math.round(f.getBoundingClientRect().width)}px ${[...f.querySelectorAll('[data-tag-root], [data-avatar-size]')].filter(shown).length} 個` })
    const list = [['tags', [1, 3, 5, 2, 6]], ['people', 8]].flatMap((f) => ['edit', 'readonly', 'disabled'].flatMap((mode) => [340, 420, 500, 580].map((width) => ({ grid: 'auto minmax(0, 1fr)', mode, width, f: [['label', ''], f] })))), contents = list.filter((c) => c.f[1][0] === 'tags').map((c) => ({ ...c, wrap: true })), all = [...list, ...contents], at = (text) => all.map((c) => ({ ...c, f: c.wrap ? [['contents', [['label', text], [...c.f[1], c.mode]]]] : [['label', text], c.f[1]] })), long = '第三季華東區供應商對帳與付款', bad = []
    let cells = 0, grew = 0
    for (const [from, to] of [[long, '狀態'], ['狀態', long]]) {
      window.__mix(at(from), true); await settle(); const before = read(); window.__mix(at(to), false); await settle(); const got = read()
      window.__mix(at(to), true); await settle(); const want = read()
      want.forEach((look, i) => { cells++; if (look !== before[i]) grew++; if (got[i] !== look) bad.push(`${all[i].f[1][0] === 'tags' ? '標籤' : '多人'}${all[i].wrap ? ',包 contents' : ''} ${all[i].mode} ${all[i].width}px「${from}」→「${to}」:${got[i]},一開始就這樣是 ${look}`) })
    }
    window.__show('late-inside'); await settle()
    return { bad, cells, grew }
  })
  if (grew < cells / 3) throw new InstrumentError(`grid-label:換了字,欄位幾乎沒變(${grew}/${cells} 格),量不到`)
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 3).join(';')}` : `${cells} 格都相同`]
} }
/** 同排幾個欄位互相叫醒:一定要停得下來。監看換字的回呼數得完;停不下來時不再放行,頁面才不會真的卡死 */
// 自己一組:弄壞版會一直叫下去,同組別的列沒有次數上限,會跟著卡住
const settlesRow = { id: 'row-settles', group: 'settles', show: 'late-inside', what: '一排裡有不讓寬的按鈕與三個依內容寬的標籤欄位(其中一個可能是空的):互相叫醒停得下來,整頁不凍住(BL-1297)', run: async ({ page }) => {
  const { most, limit, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, Real = window.MutationObserver, limit = 4000
    let calls = 0, most = 0, cells = 0
    window.MutationObserver = class extends Real { constructor(run) { super((records, self) => { if (++calls <= limit) run(records, self) }) } }
    try {
      for (const f of [[['tags', [1, 2, 3], 'disabled'], ['tags', [1, 2], 'edit'], ['tags', [], 'edit']], [['tags', [1, 2, 3], 'edit'], ['tags', [1, 2], 'edit'], ['tags', [], 'edit']], [['tags', [1, 3, 5], 'readonly'], ['tags', [3, 5], 'edit'], ['tags', [], 'edit']]]) for (let from = 440; from < 740; from += 60) {
        calls = 0; window.__mix(Array.from({ length: 30 }, (_, i) => ({ width: from + i * 2, f: [...f, ['button']] })), true); await settle(); most = Math.max(most, calls); cells += 30
        if (most >= limit) break // 已經算停不下來,不必再走
      }
    } finally { window.MutationObserver = Real }
    window.__show('late-inside'); await settle()
    return { most, limit, cells }
  })
  return [most < limit, `${cells} 格,一批 30 排最多叫了 ${most} 次(${limit} 次就算停不下來)`]
} }
/**
 * 收在「+N」裡的標籤字型晚到:只換英文字母,看得見的中文與「+N」都沒變寬,欄位自己收不到尺寸通知。
 * 字型到的那一刻、之後改寬都要跟「字型本來就在、直接這樣打開」相同 —— 同排的一個先重算、另一個還拿舊的寬來分,兩個加起來就超過整排。
 */
const lateFontRow = { id: 'late-font', group: 'font', show: 'late-inside', what: '收在「+N」裡的英文標籤字型晚到:當下與之後改寬,標籤欄位、多人欄位都跟直接這樣打開相同,那一排不凸出(BL-1292、BL-1356)', run: async ({ page }) => {
  const font = readFileSync(path.join(REPO, 'node_modules/storybook/assets/browser/nunito-sans-regular.woff2')).toString('base64')
  const { bad, cells, moved } = await page.evaluate(async (data) => {
    const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((next) => requestAnimationFrame(next)) }, shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const long = [7, 0, 1, 2, 3, 5, 6], fields = [[['tags', long], ['tags', [0, 7, 3, 6]]], [['title'], ['tags', long], ['tags', [0, 7, 3, 6]]], [['tags', [0, 7, 3, 6]], ['tags', long], ['people', 5]], [['tags', [3]], ['tags', long]],
      [['row', [['title'], ['tags', long]], undefined, false, '撐開'], ['row', [['tags', [0, 7, 3, 6]]]]]]
    const list = ['edit', 'readonly', 'disabled'].flatMap((mode) => fields.map((f) => ({ mode, f })))
    const read = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => {
      const right = Math.max(...[...box.querySelectorAll(':scope > *, [data-field-mode]')].map((e) => e.getBoundingClientRect().right)) - box.getBoundingClientRect().right
      return { out: right > 1 ? right : 0, look: [...box.querySelectorAll('[data-field-mode]')].map((e) => `${Math.round(e.getBoundingClientRect().width)}px ${[...e.querySelectorAll('[data-tag-root], [data-avatar-size]')].filter(shown).length} 個`).join('+') }
    })
    const at = async (width, fresh) => { window.__mix(list.map((c) => ({ ...c, width })), fresh); await settle(); return read() }
    const bad = []; let cells = 0, moved = 0
    for (const sizeAdjust of ['50%', '150%']) for (const [from, to] of [[360, 440], [360, 560], [620, 500], [500, 620]]) {
      const plain = await at(to, true); await at(from, true)
      const face = new FontFace('Roboto', `url(data:font/woff2;base64,${data})`, { weight: '100 900', unicodeRange: 'U+41-5A, U+61-7A', sizeAdjust })
      document.fonts.add(face); await face.load(); await settle()
      const landed = read(), later = await at(to, false), wants = [await at(from, true), await at(to, true)]
      document.fonts.delete(face); await settle()
      ;[landed, later].forEach((seen, step) => seen.forEach(({ out, look }, i) => {
        const want = wants[step][i], where = `${list[i].mode} 第 ${fields.indexOf(list[i].f) + 1} 種 字 ${sizeAdjust} ${step ? `${from} → ${to}` : from}px`
        cells++; if (step && want.look !== plain[i].look) moved++
        if (out > want.out + 1) bad.push(`${where}:凸出 ${Math.round(out)}px`); else if (look !== want.look) bad.push(`${where}:${look},直接打開 ${want.look}`)
      }))
    }
    window.__show('late-inside'); await settle()
    return { bad, cells, moved }
  }, font)
  if (moved < 10) throw new InstrumentError(`late-font:換了字型,排法只有 ${moved} 格不同 —— 字型沒有生效`)
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 6).join(';')}` : `${cells} 格都對`]
} }

/** 標籤欄位旁邊是多人欄位:頭像全部露出來時,標籤露的不比「旁邊換成一塊同樣寬、不會變的東西」少(那時整排剩的寬全歸標籤) */
const mixedRow = { id: 'mixed-leftover', group: 'nest', show: 'late-inside', what: '標籤欄位與多人欄位並排:剩下的寬放得下下一個標籤時不收進「+N」(跟旁邊換成一塊同樣寬的東西比),那一排不凸出(BL-1297)', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, rect = (e) => e.getBoundingClientRect(), shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const boxes = () => [...document.querySelectorAll('[data-case="nest"] > [data-t="box"]')], fields = (box) => box.querySelectorAll(':scope > [data-field-mode]'), tags = (box) => [...fields(box)[0].querySelectorAll('[data-tag-root]')].filter(shown).length
    const bad = []; let cells = 0
    for (const mode of ['edit', 'readonly', 'disabled']) for (const people of [1, 3]) {
      const list = Array.from({ length: 161 }, (_, i) => ({ kind: 'tags', mode, n: 5, width: 320 + i * 2, people }))
      window.__nest([{ ...list[0], width: 1600 }], true); await settle()
      const rigid = rect(fields(boxes()[0])[1]).width - (people > 1 ? (mode === 'readonly' ? 11 : 8) : 0) // 擠的時候多人欄位讓得出箭頭前 8px(沒有箭頭 11px)
      window.__nest(list.map((c) => ({ ...c, people: 0, rigid })), true); await settle(); const want = boxes().map(tags)
      window.__nest(list, true); await settle()
      boxes().forEach((box, i) => {
        const faces = fields(box)[1], at = `${mode} ${list[i].width}px 旁邊 ${people} 人`, past = rect(faces).right - rect(box).right
        if (past > 0.5) bad.push(`${at}:那一排凸出 ${past.toFixed(1)}px`)
        if (faces.querySelectorAll('[data-avatar-size]').length < people) return
        cells++; if (tags(box) < want[i]) bad.push(`${at}:標籤看得到 ${tags(box)} 個,放得下 ${want[i]} 個`)
      })
    }
    window.__show('late-inside'); await settle()
    return { bad, cells }
  })
  if (cells < 300) throw new InstrumentError(`mixed-leftover:只有 ${cells} 格的頭像全部露出來,量不夠`)
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 5).join(';')}` : `${cells} 格都對`]
} }

/** 填滿寬、固定寬的欄位(沒有標籤)旁邊有長標題:同一個最窄寬;那一排不凸出;旁邊沒有東西時、固定寬本來就很窄時,寬不變 */
const fieldsFillRow = { id: 'fields-fill-beside-title', group: 'floor', show: 'late-inside', what: '各種沒有標籤的欄位用填滿寬或固定寬、旁邊有長標題:箭頭與圖示都在外框裡、不凸出那一排;自己一個時寬不變(BL-1381)', run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(next)) }, out = []
    const look = () => { const f = document.querySelector('[data-case="field"] [data-field-mode]'), r = f.getBoundingClientRect()
      return { width: r.width, title: document.querySelector('[data-title]')?.getBoundingClientRect().width, past: r.right - document.querySelector('[data-case="field"] [data-t="box"]').getBoundingClientRect().right, room: Math.min(...[...f.querySelectorAll('svg, [data-avatar-size]')].filter((e) => e.getClientRects().length > 0).map((e) => r.right - e.getBoundingClientRect().right)) } }
    for (const kind of [...window.__fields, ...window.__fillFields]) for (const mode of ['edit', 'readonly', 'disabled']) for (const own of ['fill', 160]) {
      for (const width of [120, 240]) { window.__one(kind, mode, width, true, true, { width: own }); await settle(); out.push({ at: `${kind} ${mode} ${own} ${width}px`, ...look() }) }
    }
    // 零件最多的放在更窄的一排:標題已經是 0,外框讓出跟標題的間隔;固定寬 40 照 40
    for (const own of ['fill', 160]) { window.__one('下拉(帶圖示、載入中)', 'edit', 90, true, true, { width: own }); await settle(); out.push({ at: `最多零件 ${own} 90px`, ...look(), room: 0 }) }
    for (const [own, want] of [['fill', 300], [160, 160], [40, 40]]) { window.__one('日期', 'edit', 300, own === 40 /* 旁邊有標題下限才作用 */, true, { width: own }); await settle(); out.push({ at: `自己一個 ${own}`, want, ...look(), room: 0, past: 0 }) }
    window.__show('late-inside'); await settle()
    return out
  })
  if (!seen.some((c) => c.title > 1 && c.title < 200)) throw new InstrumentError('fields-fill-beside-title:標題沒有被壓窄,量不到')
  const why = (c) => [c.room < -0.5 && `超出外框 ${(-c.room).toFixed(1)}px`, c.past > 0.5 && `凸出那一排 ${c.past.toFixed(1)}px`, c.want && Math.abs(c.width - c.want) > 0.5 && `寬 ${c.width.toFixed(1)}px,該是 ${c.want}`].filter(Boolean)
  const bad = seen.filter((c) => why(c).length)
  return [bad.length === 0, bad.length ? `${bad.length}/${seen.length} 格:${bad.slice(0, 4).map((c) => `${c.at}:${why(c).join('、')}`).join(';')}` : `${seen.length} 格都對`]
} }

/** 沒有標籤的欄位包在使用端寫了 `min-width: 0` 的一排(或兩排)裡、外面有長標題:標題先讓,箭頭與圖示都在外框裡、不凸出那一排。有標籤的由 takeHugRoom 分寬,不在這一列 */
const IN_ROW_STEPS = [160, 260].flatMap((width) => {
  const one = { width, rows: 1, fields: [['下拉(空)', {}]] }, two = { ...one, fields: [['下拉(空)', {}], ['日期', {}]] }, deep = { ...one, rows: 2 }
  return [[two, { ...two, fields: [['下拉(空)', {}], ['日期', { clearable: true }]] }, '另一個欄位多清除鈕'], [{ ...two, fields: [['下拉(空)', {}], [null]] }, two, '後來才有另一個欄位'], [{ ...two, fields: [[null], ['日期', {}]] }, two, '前面後來才有欄位'], [two, { ...two, fields: [[null], ['日期', {}]] }, '前面的欄位走掉'],
    [{ ...one, stiff: 30 }, { ...one, stiff: 70 }, '按鈕變寬'], [one, { ...one, stiff: 50 }, '後來才有按鈕'], [{ ...deep, outer: 20 }, { ...deep, outer: 60 }, '外面那一排的按鈕變寬'], [deep, { ...deep, outer: 40 }, '外面那一排後來才有按鈕'],
    [{ ...two, hide: true }, two, '先藏著'], [one, { ...one, own: 120 }, '使用端改寫自己的下限']]
})
/** 最窄寬碰不到的欄位(旁邊沒有東西的;表格的儲存格)不必壓扁那幾排來量:量一次就逼瀏覽器排版幾次,欄位或列數一多打開就慢 */
const fieldsOnceRow = (id, what, most = 6) => ({ id, group: 'floor', show: 'late-inside', what: `${what}:一起掛上時瀏覽器只排版幾次,不隨欄位數增加`, run: async ({ page, d }) => {
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable')
  const layouts = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'LayoutCount').value
  const before = await layouts(), count = await page.evaluate(async (show) => { window.__show(show); for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)); return document.querySelectorAll('[data-field-mode]').length }, id), used = await layouts() - before
  await cdp.detach(); await page.evaluate(() => window.__show('late-inside')); await d.settle()
  if (count !== 24 || !used) throw new InstrumentError(`${id}:掛上 ${count} 個欄位、排版 ${used} 次,量不到`)
  return [used <= most, `${count} 個欄位排版 ${used} 次`]
} })
const fieldsAloneRow = fieldsOnceRow('fields-alone', '一頁 24 個欄位各自單獨一排')
// 窄到非量不可的一起量:每一輪「壓扁、讀、放回」是固定幾次。24 個各量各的最少 72 次
const fieldsNarrowRow = fieldsOnceRow('fields-narrow', '同上,欄寬 90、每一格都窄到非量不可', 36)
const fieldsCellsRow = fieldsOnceRow('fields-cells', '24 列各有一個儲存格、裡面一小排放欄位加按鈕')
/** 欄位自己不縮、包它的那一小排寫了 min-width: 0:欄位一直很寬,那一小排卻會被標題壓窄,照樣要守 */
const fieldsInnerRigidRow = { id: 'fields-inner-rigid', group: 'floor', show: 'fields-inner-rigid', what: '包在寫了 min-width: 0 的一小排裡、欄位自己不縮,外面有長標題:標題先讓,那一小排裝得下欄位(整排不夠時用滿整排),拖過來也一樣', run: async ({ page, d }) => {
  const seen = await page.evaluate(async () => {
    const frame = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const at = () => { const el = document.querySelector('[data-inner]'); return Math.round(el.getBoundingClientRect().width * 10) / 10 }
    const out = []
    for (const width of [220, 160, 120]) for (const from of [null, 500]) {
      window.__show('late-inside'); window.__show('fields-inner-rigid'); await frame()
      const el = document.querySelector('[data-inner]').parentElement.parentElement
      if (from) { el.style.width = `${from}px`; await frame() }
      el.style.width = `${width}px`; await frame(); out.push([width, from, at(), Math.round(document.querySelector('[data-inner] [data-field-mode]').getBoundingClientRect().width * 10) / 10])
    }
    window.__show('late-inside'); return out
  })
  await d.settle()
  return [seen.every(([w, , inner, field]) => inner >= Math.min(field, w - 8) - 0.5), // 8 = 標題讓到 0 時還在的間隔
    seen.map(([w, from, inner, field]) => `${w}${from ? '(拖)' : ''}:小排 ${inner}、欄位 ${field}`).join(';')]
} }
/** 同一小排的欄位輪流替那一小排寫下限:後寫的要先還給使用端,不然把前一個寫的當成使用端的,之後就再也不改 */
const fieldsPairRow = { id: 'fields-pair', group: 'floor', show: 'fields-pair', what: '一小排放兩個欄位,旁邊的按鈕拿掉又放回、欄位都換成文字:那一小排多寬跟直接打開一樣', run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const frame = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, out = []
    for (const [start, ...steps] of [[true], [true, false, true], [false], [true, false, true, false], ['text'], [true, 'text']]) {
      window.__show('late-inside'); await frame(); window.__pairStart = start; window.__show('fields-pair'); await frame()
      for (const step of steps) { window.__pair(step); await frame() }
      const el = document.querySelector('[data-inner]'); out.push([el, ...el.children].map((one) => Math.round(one.getBoundingClientRect().width * 10) / 10).join('/'))
    }
    return out
  })
  return [seen[0] === seen[1] && seen[2] === seen[3] && seen[4] === seen[5] && parseFloat(seen[0]) > parseFloat(seen[2]), `有按鈕 ${seen[0]},拿掉又放回 ${seen[1]};沒有 ${seen[2]},再拿掉 ${seen[3]};一開始就是文字 ${seen[4]},欄位換成文字 ${seen[5]}`]
} }
/** 欄位在自己那一小排就停,外面那一排是別的欄位守的:量的時候不同時壓扁,只還自己寫的 */
const fieldsApartRow = { id: 'fields-apart', group: 'floor', show: 'fields-apart', what: '一排裡有欄位、旁邊不縮或裁切的小排裡也有欄位:標題先讓、那一排不凸出;只有小排裡那個換成純顯示時,外面那一排跟直接打開一樣寬', run: async ({ page }) => {
  const [past, inner, lone] = await page.evaluate(async () => {
    const frame = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, wide = () => document.querySelector('[data-inner]').getBoundingClientRect().width
    window.__show('late-inside'); await frame(); window.__show('fields-apart'); await frame()
    const row = document.querySelector('[data-inner]').parentElement.previousElementSibling, past = row.lastElementChild.lastElementChild.getBoundingClientRect().right - row.getBoundingClientRect().right, inner = wide()
    window.__alone(true); await frame(); return [past, inner, wide()]
  })
  return [past < 0.5 && inner > 20 && Math.abs(inner - lone) < 0.5, `凸出 ${past.toFixed(1)};外面那一排 ${inner.toFixed(1)},小排裡的換成純顯示後 ${lone.toFixed(1)}`]
} }
/** 標籤欄位的最窄寬由標籤列晚一步寫:只換了最窄寬、大小沒變,要通知那一排 */
const fieldsShownRow = { id: 'fields-shown', group: 'floor', show: 'fields-shown', what: '一小排裡按鈕加標籤欄位,藏起來再顯示:那一小排跟藏之前一樣寬', run: async ({ page }) => {
  const [fresh, later] = await page.evaluate(async () => {
    const frame = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, row = () => document.querySelector('[data-inner]'), wide = () => Math.round(row().getBoundingClientRect().width * 10) / 10
    window.__show('late-inside'); await frame(); window.__show('fields-shown'); await frame()
    const fresh = wide(), { style } = row().parentElement; style.display = 'none'; await frame(); style.display = 'flex'; await frame(); return [fresh, wide()]
  })
  return [fresh > 40 && Math.abs(later - fresh) < 0.5, `直接打開 ${fresh},藏了再顯示 ${later}`]
} }
/** 標籤欄位一開始自己一排,最窄寬等旁邊多了東西才寫:從那時起要看旁邊的大小,旁邊之後變寬變窄才聽得到 */
const fieldsMemoRow = { id: 'fields-memo', group: 'floor', show: 'fields-memo', what: '標籤欄位沒有跟著重畫,旁邊的東西自己中途多出來、換了幾次:欄位跟一開始就那樣一樣寬', run: async ({ page }) => {
  const bad = await page.evaluate(async () => {
    const frame = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, read = () => [...document.querySelectorAll('[data-memo]')].map((row) => [...row.children].map((el) => Math.round(el.getBoundingClientRect().width * 10) / 10).join('+'))
    const open = async (kind) => { window.__first = kind; window.__show('late-inside'); await frame(); window.__show('fields-memo'); await frame() }, bad = [], fresh = {}
    for (const kind of [1, 2, 3]) { await open(kind); fresh[kind] = read() }
    await open(0)
    for (const kind of [1, 3, 2, 1, 2, 3, 1]) { window.__memoSets.forEach((set) => set(kind)); await frame(); read().forEach((got, i) => { if (got !== fresh[kind][i]) bad.push(`第 ${i + 1} 排換成 ${kind}:${got},一開始就這樣 ${fresh[kind][i]}`) }) }
    window.__first = 0; return bad
  })
  return [!bad.length, bad.length ? `${bad.length} 格:${bad.slice(0, 3).join(';')}` : '84 格都相同']
} }
/** 尺寸通知照觀察器建立的先後送:替欄位守最窄寬的排在標籤列前面時,標籤列接著改寬,前面看過的那一層就送不完 */
const jumpQuietRow = { id: 'jump-quiet', group: 'floor', show: 'late-inside', what: '一排裡有空的標籤欄位與別的標籤、多人欄位,整排一次變窄或變寬很多:頁面收到 0 次「ResizeObserver loop」錯誤', run: async ({ page }) => {
  const [loops, cells] = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, bad = []; let now = '', cells = 0
    const hear = (e) => { if (/ResizeObserver loop/.test(e.message)) bad.push(now) }; window.addEventListener('error', hear)
    const mixes = { '一人 + 空的': [['people', 1], ['tags', []]], '標籤 + 空的': [['tags', [1, 0, 6]], ['tags', []]], '空的 + 標籤 + 多人': [['tags', []], ['tags', [1, 3, 5]], ['people', 4]], '標籤 + 空的 + 按鈕': [['tags', [1, 3, 5, 2, 6]], ['tags', []], ['button']] }
    for (const [name, f] of Object.entries(mixes)) for (const [from, to] of [[250, 540], [520, 270], [720, 330], [320, 580]]) {
      window.__mix([{ mode: 'edit', width: from, f: [['wrapped'], ...f] }], true); await settle(); now = `${name} ${from}→${to}`; cells++
      window.__mix([{ mode: 'edit', width: to, f: [['wrapped'], ...f] }], false); await settle(); now = '(打開時)'
    }
    window.removeEventListener('error', hear); return [bad.filter((at) => at !== '(打開時)'), cells]
  })
  await page.evaluate(() => window.__show('late-inside'))
  return [!loops.length, loops.length ? `${loops.length} 次:${[...new Set(loops)].slice(0, 5).join('、')}` : `${cells} 種都 0 次`]
} }
/** 外層元件在自己的 layout effect 裡量欄位(算欄數、對齊):讀到的要是定案的寬 */
const fieldsAtOnceRow = { id: 'fields-at-once', group: 'floor', show: 'fields-at-once', what: '外層元件在 layout effect 當場讀欄位的寬:掛上與重畫時都跟停下來之後一樣', run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const frame = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }
    window.__show('late-inside'); await frame(); window.__show('fields-at-once'); const first = window.__atOnce; await frame()
    const still = [...document.querySelectorAll('[data-field-mode]')].map((el) => el.getBoundingClientRect().width); window.__again()
    return [first, window.__atOnce, still].map((all) => all.map((px) => Math.round(px * 10) / 10).join('/'))
  })
  return [seen[0] === seen[2] && seen[1] === seen[2], `掛上 ${seen[0]}、重畫 ${seen[1]}、停下 ${seen[2]}`]
} }
/** 可以換行的一排,換不換行看的是最窄寬、不是現在多寬:欄位換到下一行就變寬,不能因為它現在寬就不量 */
const fieldsWrapRow = { id: 'fields-wrap', group: 'floor', show: 'late-inside', what: '可以換行的一排裡旁邊有標題:剩下的寬放得下圖示時欄位留在標題那一行,剛好補滿;拖過來跟直接打開都一樣', run: async ({ page, d }) => {
  const seen = await page.evaluate(async () => {
    const frame = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const read = () => [...document.querySelectorAll('[data-wrap]')].map((row) => { const f = row.querySelector('[data-field-mode]').getBoundingClientRect(); return `${Math.round(f.width)}@${Math.round(f.top - row.getBoundingClientRect().top)}` })
    const widths = [600, 260, 250, 240, 230, 220, 210], out = []
    for (const width of widths) for (const from of [null, 600, 200]) {
      window.__show('late-inside'); window.__show('fields-wrap'); await frame()
      const el = document.querySelector('[data-wrap]').parentElement
      if (from) { el.style.width = `${from}px`; await frame() } else el.style.width = `${width}px`
      el.style.width = `${width}px`; await frame()
      out.push([width, from, read()])
    }
    window.__show('late-inside'); return out
  })
  await d.settle()
  const fresh = Object.fromEntries(seen.filter(([, from]) => !from).map(([width, , at]) => [width, at]))
  const bad = seen.flatMap(([width, from, at]) => at.map((x, i) => (from && x !== fresh[width][i] ? `${width} 第 ${i + 1} 排從 ${from} 拖過來 ${x},直接打開 ${fresh[width][i]}` : '')).filter(Boolean))
  // 標題 184、間隔 8:剩 28 以上(左右內距與框)的寬都要留在標題那一行
  for (const [width, from, at] of seen) at.forEach((x, i) => { if (width - 192 >= 28 && x !== `${width - 192}@0`) bad.push(`${width} 第 ${i + 1} 排${from ? `從 ${from} 拖過來` : '直接打開'} ${x},應該是 ${width - 192}@0`) })
  const lines = new Set(Object.values(fresh).flat().map((x) => !x.endsWith('@0')))
  if (lines.size < 2) throw new InstrumentError(`fields-wrap:沒有同時看到同一行與換到下一行(${JSON.stringify(fresh)}),量不到`)
  return [bad.length === 0, bad.length ? `${bad.length} 格:${bad.slice(0, 4).join(';')}` : `${seen.length * 3} 格都相同`]
} }
const fieldsInRowRow = { id: 'fields-in-row', group: 'floor', show: 'late-inside', what: '各種沒有標籤的欄位包在寫了 min-width: 0 的一排或兩排裡、旁邊有長標題:箭頭與圖示都在外框裡、不凸出那一排;旁邊的東西後來變了、先藏著再顯示、拖過來都跟重新掛上一樣,使用端自己後來寫的下限留著(BL-1372、BL-1384)', run: async ({ page }) => {
  const seen = await page.evaluate(async (steps) => {
    const settle = async () => { for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(next)) }, out = []
    const at = (e) => e.getBoundingClientRect(), all = (s) => [...document.querySelectorAll(`[data-case="inrow"] ${s}`)]
    const look = () => { const right = at(all('[data-t="box"]')[0]).right, frames = all('[data-field-mode]')
      return { widths: frames.map((f) => at(f).width), title: at(all('[data-title]')[0]).width, own: all('[data-inner]')[0].style.minWidth, past: Math.max(...[...frames, ...all('[data-stiff]')].map((e) => at(e).right - right)),
        room: Math.min(...frames.flatMap((f) => [...f.querySelectorAll('svg, [data-avatar-size]')].filter((e) => e.getClientRects().length > 0).map((e) => at(f).right - at(e).right))) } }
    const show = async (c, fresh) => { window.__inRow(c, fresh); await settle(); return look() }
    for (const kind of [...window.__fields.filter((name) => !name.startsWith('標籤(')), ...window.__fillFields]) for (const mode of ['edit', 'disabled']) for (const own of window.__fillFields.includes(kind) ? ['fill'] : ['hug', 'fill']) for (const rows of [1, 2]) {
      const c = (width) => ({ width, rows, fields: [[kind, { mode, width: own }]] }), fresh = await show(c(120), true)
      out.push({ at: `${kind} ${mode} ${own} 包 ${rows} 排 120px`, ...fresh })
      if (mode === 'edit') { await show(c(640), true); out.push({ at: `${kind} ${own} 包 ${rows} 排 640 → 120px`, want: fresh, ...await show(c(120), false) }) }
    }
    // 同一排兩個欄位、最窄寬不一樣:那一排已經撐到裝得下,裡面照樣各守各的(field.css 不能當成「旁邊沒有東西能讓」)
    for (const own of ['hug', 'fill']) for (const width of [180, 260]) out.push({ at: `最窄寬不同的兩個 ${own} ${width}px`, ...await show({ width, rows: 1, fields: [['下拉(帶圖示、載入中)', { width: own }], ['下拉(空)', { width: own }]] }, true) })
    for (const [from, to, name] of steps) { const want = await show(to, true); await show(from, true); out.push({ at: `${name} ${to.width}px`, want, ...await show(to, false) }) }
    window.__show('late-inside'); await settle()
    return out
  }, IN_ROW_STEPS)
  if (!seen.some((c) => c.title > 1 && c.title < 200)) throw new InstrumentError('fields-in-row:標題沒有被壓窄,量不到')
  const same = (a, b) => a.own === b.own && a.widths.length === b.widths.length && a.widths.every((width, i) => Math.abs(width - b.widths[i]) <= 1)
  const why = (c) => [c.room < -0.5 && `超出外框 ${(-c.room).toFixed(1)}px`, c.past > 0.5 && `凸出那一排 ${c.past.toFixed(1)}px`, c.want && !same(c, c.want) && `${c.widths.map(Math.round).join('/')}px、那一排的下限 ${c.own},重新掛上 ${c.want.widths.map(Math.round).join('/')}px、${c.want.own}`].filter(Boolean)
  const bad = seen.filter((c) => why(c).length)
  return [bad.length === 0, bad.length ? `${bad.length}/${seen.length} 格:${bad.slice(0, 4).map((c) => `${c.at}:${why(c).join('、')}`).join(';')}` : `${seen.length} 格都對`]
} }

/** 打字會讓整排重算寬度,重算時那一排先撐開再收回來。0.1.0-beta.167 沒有這套重算,這些排法游標都看得到 */
const typingRow = { id: 'typing-keeps-caret', group: 'typing', show: 'late-inside', what: '長標題旁邊的輸入框,字比框長:在尾端繼續打字,游標一直看得到;沒打字、旁邊的按鈕變寬再變回來,也停在原處', run: async ({ page }) => {
  const frames = () => page.evaluate(async () => { for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(next)) })
  const look = () => page.evaluate(() => { const e = document.querySelector('[data-case="typing"] input'); return { at: e.scrollLeft, end: e.scrollWidth - e.clientWidth, room: e.clientWidth } })
  const seen = []
  for (const width of [180, 260]) for (const own of ['hug', 'fill']) for (const nested of [true, false]) for (const beside of [null, '下拉', '標籤', '多人', '一個人']) {
    const c = { width, own, nested, beside, stiff: 12 }, at = `${width}px ${own === 'hug' ? '依內容寬' : '填滿寬'}${nested ? '、包在一排裡' : ''}${beside ? `、旁邊是${beside}` : ''}`
    await page.evaluate((c) => window.__typing(c, true), c); await frames()
    await page.focus('[data-case="typing"] input'); await page.keyboard.press('End'); await page.keyboard.type('&a=12'); await frames()
    const typed = await look()
    // 框被壓到放不下幾個字時,游標本來就看不清楚,不算
    if (typed.room < 20 || typed.end < 20) continue
    seen.push({ at: `${at}:打完字`, off: typed.end - typed.at })
    for (const stiff of [28, 12]) { await page.evaluate((c) => window.__typing(c, false), { ...c, stiff }); await frames() }
    seen.push({ at: `${at}:旁邊變寬再變回來`, off: Math.abs((await look()).at - typed.at) })
  }
  await page.evaluate(() => window.__show('late-inside')); await frames()
  if (seen.length < 30) throw new InstrumentError(`typing-keeps-caret:只量到 ${seen.length} 格,字沒有比框長`)
  const bad = seen.filter((c) => c.off > 4)
  return [bad.length === 0, bad.length ? `${bad.length}/${seen.length} 格游標不在原處:${bad.slice(0, 4).map((c) => `${c.at} 差 ${Math.round(c.off)}px`).join(';')}` : `${seen.length} 格都看得到`]
} }

/** 打的字讓欄位變寬、旁邊的標題變窄,這兩個都比量字寬的那一格淺:等尺寸通知才重算,瀏覽器那一輪送不完,每打一個字往頁面丟一次錯誤 */
const typingQuietRow = { id: 'typing-quiet', group: 'typing', show: 'late-inside', what: '欄位內搜尋打字、刪字時欄位跟著變寬變窄,頁面收到 0 次「ResizeObserver loop」錯誤', run: async ({ page }) => {
  const bad = [], still = [], cases = [[{ tags: 4 }, '四個標籤'], [{ tags: 1 }, '一個標籤'], [{ people: 1 }, '一個人'], [{ people: 0 }, '沒有人'], [{ tags: 4, people: 5 }, '標籤與多人']]
  for (const width of [900, 560]) for (const [c, name] of cases) {
    await page.evaluate(async (c) => { window.__inline(c); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, { ...c, width })
    await page.locator('[data-case="inline"] input').first().focus()
    await page.evaluate(() => { window.__loops = 0; window.__wide = new Set(); window.__hear = (e) => { if (/ResizeObserver loop/.test(e.message)) window.__loops++ }; window.addEventListener('error', window.__hear) })
    for (const key of [...'abcdefghijkl', ...Array(12).fill('Backspace')]) {
      await page.keyboard.press(key)
      await page.evaluate(async () => { for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(next)); window.__wide.add(Math.round(document.querySelector('[data-case="inline"] [data-field-mode]').getBoundingClientRect().width)) })
    }
    const { loops, wide } = await page.evaluate(() => { window.removeEventListener('error', window.__hear); return { loops: window.__loops, wide: window.__wide.size } })
    if (wide < 3) still.push(`${name} ${width}px 只有 ${wide} 種寬`)
    if (loops) bad.push(`${name} ${width}px ${loops} 次`)
    await page.keyboard.press('Escape')
  }
  await page.evaluate(() => window.__show('late-inside'))
  if (still.length) throw new InstrumentError(`typing-quiet:打字沒有讓欄位變寬(${still.join(';')})`)
  return [!bad.length, bad.join(';') || `${cases.length * 2} 種都是 0 次`]
} }

/** 瀏覽器輪到下一個觀察時才讀寬:標籤欄位在通知裡量完沒有當場排完版,同排的下一個就讀到量的時候撐開的寬 */
const dragQuietRow = { id: 'drag-quiet', group: 'typing', show: 'late-inside', what: '標籤與多人欄位同一排、多人欄位與下拉同一排,整排一路變窄再變寬,頁面收到 0 次「ResizeObserver loop」錯誤', run: async ({ page }) => {
  const [loops, wide] = await page.evaluate(async () => {
    const frame = () => new Promise((next) => requestAnimationFrame(next)), steps = []
    let loops = 0
    const hear = (e) => { if (/ResizeObserver loop/.test(e.message)) loops++ }
    for (const [show, from] of [[() => window.__inline({ tags: 4, people: 5, width: 900 }), 900], [() => window.__mix([{ mode: 'edit', width: 460, f: [['people', 8], ['select', 4]] }], true), 460]]) {
      show(); for (let i = 0; i < 4; i++) await frame()
      const field = document.querySelector('[data-case] [data-field-mode]'), row = field.parentElement, wide = new Set()
      window.addEventListener('error', hear)
      for (let i = 1; i <= 60; i++) { row.style.width = (from - (i <= 30 ? i : 60 - i) * 10) + 'px'; await frame(); await frame(); wide.add(Math.round(field.getBoundingClientRect().width)) }
      window.removeEventListener('error', hear)
      steps.push(wide.size)
    }
    return [loops, Math.min(...steps)]
  })
  await page.evaluate(() => window.__show('late-inside'))
  if (wide < 3) throw new InstrumentError(`drag-quiet:一路拖,第一個欄位只有 ${wide} 種寬`)
  return [!loops, `兩種各 60 步 ${loops} 次`]
} }

/** 打的字也佔欄位的寬:跟同排要寬時沒算它,旁邊明明有空位,頭像還是一顆一顆收掉。固定寬的量六種、各差 6px:箭頭前的空隙 8px,只有剛好差這幾 px 才看得出有沒有借給頭像,英文字在每台機器寬一點窄一點,只量一種會錯過 */
const typingRoomRow = { id: 'typing-room', group: 'typing', show: 'late-inside', what: '多人欄位依內容寬、欄位內搜尋:那一排放得下時,打再長頭像都在、欄位跟著字變寬;放不下才收,那一排不凸出。固定寬(標籤欄位也是)打再長都是那個寬。還露著頭像時,字沒被切掉', run: async ({ page }) => {
  const bad = [], looks = []
  for (const [c, roomy] of [[{ people: 5, width: 1100 }, true], [{ people: 5, width: 330 }, false], ...[172, 178, 184, 190, 196, 202].map((own) => [{ people: 5, width: 1100, own }, false]), [{ tags: 4, width: 1100, own: 200 }, false]]) {
    await page.evaluate(async (c) => { window.__inline(c); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, c)
    await page.locator('[data-case="inline"] input').first().focus()
    for (const text of ['', 'abcd', 'efgh', 'ijklmnop']) {
      if (text) await page.keyboard.type(text)
      looks.push({ roomy, own: c.own, ...await page.evaluate(async () => {
        for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(next))
        const field = document.querySelector('[data-case="inline"] [data-field-mode]'), row = field.parentElement
        const typed = field.querySelector('[data-inline-search-mirror]').getBoundingClientRect().width, input = field.querySelector('input')
        return { text: input.value, wide: field.getBoundingClientRect().width, cut: input.scrollWidth - input.clientWidth, faces: [...field.querySelectorAll('[data-avatar-size]')].filter((el) => el.getBoundingClientRect().width > 1).length, rest: field.getBoundingClientRect().width - typed, out: row.scrollWidth - row.clientWidth }
      }) })
    }
    await page.keyboard.press('Escape')
  }
  await page.evaluate(() => window.__show('late-inside'))
  const wide = looks.filter((look) => look.roomy), tight = looks.filter((look) => !look.roomy)
  if (wide.at(-1).text.length !== 16 || !tight.some((look) => look.faces < 5)) throw new InstrumentError(`typing-room:字沒打進去,或窄的那一排全放得下(${looks.map((look) => look.text + ':' + look.faces).join('、')})`)
  for (const look of wide) if (look.faces !== 5 || Math.abs(look.rest - wide[0].rest) > 1) bad.push(`打「${look.text}」只剩 ${look.faces} 顆頭像、欄位扣掉字寬 ${Math.round(look.rest)}px(沒打字時 ${Math.round(wide[0].rest)}px)`)
  for (const look of looks) if (look.own && look.wide > look.own + 0.5) bad.push(`固定 ${look.own}px 打「${look.text}」變成 ${Math.round(look.wide)}px`)
  for (const look of looks) if (look.faces && look.cut > 1) bad.push(`打「${look.text}」還露著 ${look.faces} 顆頭像,字被切掉 ${look.cut}px`)
  for (const look of tight) if (look.out > 1) bad.push(`窄的那一排打「${look.text}」凸出 ${look.out}px`)
  return [!bad.length, bad.join(';') || `${looks.length} 個樣子都對`]
} }

/** 最窄多寬只在旁邊有東西時才寫;旁邊後來才有、後來不見、或只換了 class 時,欄位自己的寬可能沒變,沒有尺寸通知 */
const arriveRow = { id: 'beside-arrives', group: 'later', show: 'late-inside', what: '標籤欄位旁邊的東西中途多出來、拿掉、換樣子(欄位沒有跟著重畫、跟著重畫都要):寬與位置跟那個樣子重新打開相同', run: async ({ page }) => {
  const [bad, all, looks] = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const read = () => Object.fromEntries([...document.querySelectorAll('[data-case="arrive"] [data-cell]')].map((cell) => { const at = cell.getBoundingClientRect(), field = cell.querySelector('[data-field-mode]').getBoundingClientRect(); return [cell.dataset.cell, [field.x - at.x, field.width].map((px) => px.toFixed(1)).join('、')] }))
    const bad = [], looks = new Set(); let all = 0
    for (const width of [600, 220, 160, 90]) {
      const fresh = []
      for (const beside of [0, 1, 2, 3]) { window.__arrive(width, beside, true); await settle(); fresh.push(read()) }
      window.__arrive(width, 0, true); await settle()
      let from = 0
      for (const beside of [1, 0, 2, 1, 3, 2, 0, 3]) {
        window.__arrive(width, beside, false); await settle()
        for (const [cell, look] of Object.entries(read())) { all++; looks.add(look); if (look !== fresh[beside][cell]) bad.push(`${width}px ${cell} ${from}→${beside}:${look}(重新打開 ${fresh[beside][cell]})`) }
        from = beside
      }
    }
    return [bad, all, looks.size]
  })
  await page.evaluate(() => window.__show('late-inside'))
  if (looks < 20) throw new InstrumentError(`beside-arrives:只出現過 ${looks} 種寬與位置`)
  return [!bad.length, bad.length ? `${bad.length}/${all} 格不同:${bad.slice(0, 4).join(';')}` : `${all} 格都相同`]
} }

const shadowRow = { id: 'shadow-root', group: 'later', show: 'late-inside', what: '標籤、多人欄位直接掛在 shadow root 底下:畫得出來,旁邊多一個、少一個都不丟例外', run: async ({ page }) => {
  const bad = []
  for (const kind of ['標籤', '多人']) for (const width of ['fill', 'hug', 160]) { const error = await page.evaluate(([kind, width]) => window.__shadow(kind, width), [kind, width]); if (error) bad.push(`${kind} ${width}:${error}`) }
  return [!bad.length, bad.join(';') || '6 種都畫得出來']
} }

/** 掛上時先寫再讀的,每一份都逼瀏覽器重排一次。數瀏覽器自己報的排版次數,不看毫秒 */
const manyRow = { id: 'many-mounts', group: 'fill', show: 'late-inside', what: '一次掛很多份填滿寬的人員欄位(0 或 1 位,直排或旁邊有標題):排版次數不隨份數變(BL-1297)', run: async ({ page }) => {
  const cdp = await page.context().newCDPSession(page), out = []
  await cdp.send('Performance.enable')
  const layouts = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'LayoutCount').value
  const mount = async (n, picked, titled) => {
    await page.evaluate(async () => { window.__many(0, 0, false); for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)) })
    const before = await layouts()
    await page.evaluate(async ([n, picked, titled]) => { window.__many(n, picked, titled); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, [n, picked, titled])
    return await layouts() - before
  }
  for (const picked of [0, 1]) for (const titled of [false, true]) out.push({ at: `${picked} 位${titled ? ' 旁邊有標題' : ''}`, few: await mount(10, picked, titled), many: await mount(50, picked, titled) })
  await cdp.detach()
  await page.evaluate(async () => { window.__show('late-inside'); await new Promise((next) => requestAnimationFrame(next)) })
  if (out.some((c) => c.few < 1)) throw new InstrumentError('many-mounts:排版次數讀到 0,量不到')
  const bad = out.filter((c) => c.many - c.few > 4) // 40 份裡多 4 次以內 = 不是每份一次
  return [bad.length === 0, (bad.length ? bad : out).map((c) => `${c.at}:10 份 ${c.few} 次、50 份 ${c.many} 次`).join(';')]
} }
const STACK_WIDTHS = [60, 90, 120, 150, 180, 220, 260, 400]
/** 這種擺法現在露幾個頭像、「+N」是幾(逐份);`from` = 先掛在這個寬,再改到 `width` */
const readCopies = (page, kind, n, width, from = width) => page.evaluate(async ([kind, n, width, from]) => {
  const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }
  window.__copies(kind, n, from)
  await settle()
  const box = document.querySelector('[data-case="copies"]')
  if (from !== width) { box.style.width = `${width}px`; await settle() }
  const seen = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible'
  const spots = [...box.querySelectorAll('[data-avatar-size], [data-overflow-count]')].filter(seen).map((el) => `${el.textContent.trim()}@${Math.round(el.getBoundingClientRect().left - box.getBoundingClientRect().left)}`)
  return kind === 'pair' ? [spots.join(' ')] : [...box.children].map((copy) => spots.splice(0, [...copy.querySelectorAll('[data-avatar-size], [data-overflow-count]')].filter(seen).length).join(' '))
}, [kind, n, width, from])
const backToCase = (page) => page.evaluate(async () => { window.__show('late-inside'); await new Promise((next) => requestAnimationFrame(next)) })
const stackPairRow = { id: 'stack-pair', group: 'fill', show: 'late-inside', what: '同一個父層放兩疊頭像:改寬之後兩疊都重算,跟重新打開相同(BL-1297)', run: async ({ page }) => {
  const bad = []
  let folded = 0
  for (const width of STACK_WIDTHS) {
    const [fresh] = await readCopies(page, 'pair', 1, width)
    if (fresh.includes('+')) folded++
    for (const from of [60, 400]) if (from !== width) {
      const [now] = await readCopies(page, 'pair', 1, width, from)
      if (now !== fresh) bad.push(`${from}→${width}:${now};重新打開 ${fresh}`)
    }
  }
  await backToCase(page)
  if (!folded) throw new InstrumentError('stack-pair:每個寬都沒有收成「+N」')
  return [bad.length === 0, bad.length ? `${bad.length} 種不同:${bad.slice(0, 3).join(' | ')}` : `${STACK_WIDTHS.length} 個寬,各從 60、400 改過來,都跟重新打開相同`]
} }
const stackAloneRow = { id: 'stack-alone', group: 'fill', show: 'late-inside', what: '外層的寬由內容決定時,填滿寬的多人欄位單獨一個跟同頁有很多個,畫得一樣(BL-1297)', run: async ({ page }) => {
  const bad = []
  for (const width of STACK_WIDTHS) {
    const [one] = await readCopies(page, 'loose', 1, width), many = await readCopies(page, 'loose', 12, width)
    if (!one) throw new InstrumentError(`stack-alone:${width}px 沒有畫出頭像或「+N」`)
    const odd = many.filter((each) => each !== one)
    if (odd.length) bad.push(`${width}px 單獨 ${one};12 個裡有 ${odd.length} 個 ${odd[0]}`)
  }
  await backToCase(page)
  return [bad.length === 0, bad.length ? bad.slice(0, 3).join(' | ') : `${STACK_WIDTHS.length} 個寬都一樣`]
} }
const stackNoRoomRow = { id: 'stack-no-room', group: 'fill', show: 'late-inside', what: '唯讀、停用的多人欄位窄到頭像那一格完全沒有寬:同頁很多種混在一起、直接打開或拉窄,都全部收成「+N」,跟編輯中一樣,不把頭像畫到箭頭與按鈕上(BL-1297)', run: async ({ page }) => {
  const cases = [60, 80, 110, 130].flatMap((width) => [2, 3, 8].flatMap((picked) => [width, 500].map((from) => ({ width, picked, from }))))
  const { bad, none } = await page.evaluate(async (cases) => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const seen = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible', bad = []
    let none = 0
    for (const { width, picked, from } of cases) {
      window.__copies('narrow', 12, from, picked); await settle()
      if (from !== width) { document.querySelector('[data-case="copies"]').style.width = `${width}px`; await settle() }
      for (const field of document.querySelectorAll('[data-case="copies"] [data-field-mode][aria-label="審核人"]')) {
        const people = [...field.querySelectorAll('[data-avatar-size]')].filter(seen).length, plus = [...field.querySelectorAll('[data-overflow-count]')].filter(seen).length
        if (field.firstElementChild.clientWidth > 0) continue
        none++
        if (people || plus !== 1) bad.push(`${from === width ? '直接打開' : `${from}→`}${width}px ${field.dataset.fieldMode} ${picked} 人:畫了 ${people} 個頭像、${plus} 個「+N」`)
      }
    }
    return { bad, none }
  }, cases)
  await backToCase(page)
  if (none < 20) throw new InstrumentError(`stack-no-room:只有 ${none} 格窄到完全沒有寬,量不到`)
  return [bad.length === 0, bad.length ? `${none} 格裡 ${bad.length} 格:${bad.slice(0, 4).join(';')}` : `${none} 格都收成「+N」`]
} }

/** 一次掛很多份、一次改很多份的寬:先全部讀完再一起寫、一起重畫;各做各的,每一份都逼瀏覽器重排一次(表單 100 份收成「+N」那一下 11 → 3,804 毫秒) */
const manyStacksRow = { id: 'many-stacks', group: 'fill', show: 'late-inside', what: '很多份填滿寬的多人欄位(直排,或旁邊有標題)一起掛上(寬敞、很窄)、一起縮窄收成「+N」、一起放寬回來:排版次數不隨份數變(BL-1297)', run: async ({ page }) => {
  const cdp = await page.context().newCDPSession(page), out = []
  await cdp.send('Performance.enable')
  const layouts = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'LayoutCount').value
  const count = async (act, args) => { const before = await layouts(); await page.evaluate(act, args); await page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }); return await layouts() - before }
  const clear = () => page.evaluate(async () => { window.__many(0, 0, false); for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)) })
  const shown = () => page.evaluate(() => [...document.querySelectorAll('[data-case="many"] [data-avatar-size]')].filter((el) => el.getClientRects().length > 0).length)
  const resize = (width) => { document.querySelector('[data-case="many"]').style.width = `${width}px` }
  const run = async (n, titled, slim) => {
    const mount = ([n, titled, width]) => { window.__many(n, 6, titled, width) }
    await clear()
    const wide = await count(mount, [n, titled, 600]), all = await shown(), fold = await count(resize, slim), folded = await shown(), back = await count(resize, 600), again = await shown()
    await clear()
    const narrow = await count(mount, [n, titled, slim])
    if (folded >= all || again !== all) throw new InstrumentError(`many-stacks:${n} 份縮窄再放寬,畫出來的頭像 ${all} / ${folded} / ${again},沒有收成「+N」再放回來`)
    return { 寬敞掛上: wide, 很窄掛上: narrow, 收成一個加N: fold, 放寬回來: back }
  }
  for (const [titled, slim] of [[false, 130], [true, 260]]) {
    const few = await run(10, titled, slim), many = await run(50, titled, slim)
    for (const at of Object.keys(few)) out.push({ at: `${titled ? '旁邊有標題' : '直排'} ${at}`, few: few[at], many: many[at] })
  }
  await cdp.detach()
  await clear()
  await page.evaluate(async () => { window.__show('late-inside'); await new Promise((next) => requestAnimationFrame(next)) })
  if (out.some((c) => c.few < 1)) throw new InstrumentError('many-stacks:排版次數讀到 0,量不到')
  const bad = out.filter((c) => c.many - c.few > 4)
  return [bad.length === 0, (bad.length ? bad : out).map((c) => `${c.at}:10 份 ${c.few} 次、50 份 ${c.many} 次`).join(';')]
} }

/** 固定寬 60 的欄位最少就是 60,不是它的零件加起來的寬 */
const fixedBesideRow = { id: 'fixed-beside', group: 'fill', show: 'late-inside', what: '固定寬比自己的零件還窄的欄位(寬 60、有清除鈕)旁邊是依內容寬的多人、標籤或下拉欄位:露幾個、多寬都跟旁邊換成一塊 60 寬的東西一樣,不替它多留(BL-1297)', run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, widths = Array.from({ length: 37 }, (_, i) => 152 + i * 8) /* 更窄時固定寬的自己也要讓,不能這樣比 */, out = []
    const look = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => { const f = [...box.querySelectorAll('[data-field-mode]')].at(-1), shown = [...f.querySelectorAll('[data-avatar-size], [data-tag-root]')].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible').length; return `${shown} 個 ${Math.round(f.getBoundingClientRect().width)}px` })
    for (const kind of ['people', 'select']) for (const [name, ...next] of [['多人', ['people', 12]], ['標籤', ['tags', [0, 1, 2, 3, 4, 5]]], ['標題與下拉', ['title'], ['select', 4]]]) {
      const cells = (f) => widths.map((width) => ({ width, mode: 'edit', f: [f, ...next] }))
      window.__mix(cells(['rigid', 60]), true); await settle(); const want = look()
      window.__mix(cells(['fixed', kind]), true); await settle(); look().forEach((got, i) => out.push({ at: `${kind === 'people' ? '多人' : '下拉'} 60 旁邊 ${name},整排 ${widths[i]}px`, got, want: want[i] }))
    }
    window.__show('late-inside'); await settle()
    return out
  })
  if (new Set(seen.map((c) => c.want)).size < 8) throw new InstrumentError('fixed-beside:整排變寬變窄,旁邊的欄位沒有跟著變,量不到')
  const bad = seen.filter((c) => c.got !== c.want)
  return [bad.length === 0, bad.length ? `${bad.length}/${seen.length} 格:${bad.slice(0, 4).map((c) => `${c.at}:${c.got},應該是 ${c.want}`).join(';')}` : `${seen.length} 格都相同`]
} }

/** 整排的寬看內容決定(自動寬的格線、兩欄並排、表格):量之前沒有先讓大家回到完整的寬,讀到的是收著時的寬,明明有空位卻收起來 */
const contentRowRow = { id: 'row-by-content', group: 'later', show: 'late-inside', what: '整排的寬看內容決定(兩欄並排、自動寬的格線):外面放得下時,每個欄位跟單獨一排時看得見的一樣多,換過內容也一樣(BL-1297)', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, bad = [], all = [1, 3, 5, 2, 6, 7, 0, 4], tags = (n) => ['tags', all.slice(0, n)]
    const list = [[tags(8), tags(4)], [tags(4), tags(3)], [['people', 3], tags(8)], [['people', 8], ['people', 6]], ...[1, 2, 3, 4].flatMap((n) => [5, 6, 7, 8].map((m) => [tags(n), ['people', m]]))].flatMap((f) => ['edit', 'readonly', 'disabled'].map((mode) => ({ mode, width: 'auto', f })))
    const css = document.head.appendChild(document.createElement('style')), read = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((row) => [...row.querySelectorAll('[data-field-mode]')].map((el) => `${[...el.querySelectorAll('[data-tag-root], [data-avatar-size]')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').length} 個`).join(' + '))
    window.__mix(list.map((c) => ({ ...c, width: 2400 })), true); await settle(); const want = read()
    for (const [name, outer] of [['格線', 'display: grid; grid-template-columns: auto 1fr; justify-items: start'], ['兩欄並排', 'display: flex; flex-wrap: wrap']]) {
      css.textContent = `[data-case="mix"] { width: 2400px; ${outer} }`
      const look = (at) => read().forEach((got, i) => { if (got !== want[i]) bad.push(`${name} ${at} ${list[i].mode}:${got},單獨一排是 ${want[i]}`) })
      window.__mix(list, true); await settle(); look('剛打開')
      window.__mix(list.map((c) => ({ ...c, f: c.f.map(([k, v]) => [k, k === 'tags' ? v.slice(0, 2) : 2]) })), false); await settle(); window.__mix(list, false); await settle(); look('變少再變多')
    }
    css.remove(); window.__show('late-inside'); await settle()
    return { bad, cells: list.length * 4 }
  })
  return [!bad.length, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 4).join(';')}` : `${cells} 格都相同`]
} }

/** CI 的 Linux 字寬多半是整數,Mac 是小數:剛好放得下時差 1/64px 或加減的誤差,就無故少一顆頭像、標籤收成「+N」。用 `geometricPrecision` 讓字寬變小數來量 */
const fractionRow = { id: 'fraction-widths', group: 'typing', show: 'late-inside', what: '字寬是小數時(Mac),旁邊空著一大片:多人欄位打每一個字頭像都在;標籤欄位放在依內容寬的一排裡,一個都不收', run: async ({ page }) => {
  const settle = () => page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) })
  const bad = [], wide = new Set()
  await page.evaluate(() => { document.documentElement.style.textRendering = 'geometricPrecision'; window.__inline({ people: 5, width: 1100 }) }); await settle()
  await page.locator('[data-case="inline"] input').first().focus()
  for (const ch of 'The quick brown fox: Alice') {
    await page.keyboard.insertText(ch); await settle()
    const look = await page.evaluate(() => { const field = document.querySelector('[data-case="inline"] [data-field-mode]'); return { text: field.querySelector('input').value, typed: field.querySelector('[data-inline-search-mirror]').getBoundingClientRect().width, faces: [...field.querySelectorAll('[data-avatar-size]')].filter((el) => el.getBoundingClientRect().width > 1).length } })
    wide.add(look.typed % 1)
    if (look.faces !== 5) bad.push(`打「${look.text}」只剩 ${look.faces} 顆頭像`)
  }
  await page.keyboard.press('Escape')
  const picks = [0, 1, 2, 3, 5, 6, 7].flatMap((a, i, all) => all.slice(i + 1).map((b) => [a, b, 4])).concat([[0, 1, 2], [1, 3, 5, 6], [2, 6, 7]])
  await page.evaluate((picks) => window.__mix(picks.flatMap((v) => ['edit', 'readonly'].map((mode) => ({ mode, width: 'max-content', f: [['tags', v], ['button']] }))), true), picks); await settle()
  const folded = await page.evaluate(() => [...document.querySelectorAll('[data-case="mix"] [data-overflow-indicator]')].filter((el) => !el.closest('[data-overflow-measure]') && el.getBoundingClientRect().width > 0).length)
  if (folded) bad.push(`${picks.length * 2} 個標籤欄位有 ${folded} 個收成「+N」`)
  await page.evaluate(() => { document.documentElement.style.textRendering = ''; window.__show('late-inside') }); await settle()
  if (wide.size < 5) throw new InstrumentError('fraction-widths:字寬不是小數,這台量不到')
  return [!bad.length, bad.slice(0, 4).join(';') || `26 個字、${picks.length * 2} 個標籤欄位都對`]
} }

const SOURCE_ROWS = [
  manyRow,
  fixedBesideRow,
  manyStacksRow,
  stackPairRow,
  stackAloneRow,
  stackNoRoomRow,
  shadowRow,
  arriveRow,
  typingRow,
  fractionRow,
  contentRowRow,
  typingQuietRow,
  dragQuietRow,
  typingRoomRow,
  fillBesideRow,
  nestedRow,
  mixedRow,
  mixedLaterRow,
  settlesRow,
  wakeOwnRow,
  shownLaterRow,
  oneTagRoomRow,
  viewOneRow,
  shownQuietRow,
  lateFontRow,
  columnRow,
  gridRow,
  squeezeRow, peopleKeepRow, crushRow,
  tagsBesideRow,
  tagsTightRow,
  tagsPairRow,
  tagsFillRow,
  fieldsBesideRow,
  fieldsFillRow,
  fieldsInRowRow,
  fieldsAloneRow,
  fieldsCellsRow,
  fieldsNarrowRow,
  fieldsInnerRigidRow,
  fieldsPairRow,
  fieldsAtOnceRow,
  fieldsApartRow,
  jumpQuietRow,
  fieldsMemoRow,
  fieldsShownRow,
  fieldsWrapRow,
  tagsLaterRow('tags-fewer', '標籤欄位依內容寬:項目變少、清空、換成換行之後,欄寬與標籤跟一開始就那樣相同(BL-1277)', FEWER_STEPS),
  tagsLaterRow('tags-beside-later', '標籤欄位依內容寬:旁邊多一顆或少一顆按鈕、標題換長短、整排變寬變窄、換唯讀或停用、多一個轉圈之後,同上(BL-1270)', BESIDE_STEPS),
  lateRow('late-fill', ['fill loading', 'fixed loading', 'fill disabled', 'fill clearable'], '填滿寬與固定寬:欄位裡後來多一個轉圈(或停用的箭頭、清除鈕)→ 少畫一顆、不壓到它;不見了 → 放回來(BL-1312)'),
  lateRow('late-hug', ['hug loading', 'hug disabled', 'pair loading', 'pair clearable', 'pair disabled'], '依內容寬:同上;旁邊還有一個人員欄位時,兩個都重新分寬(BL-1312、BL-1356)'),
  { id: 'hug-pair-still', group: 'hug', show: 'hug-pair-still', what: '兩個依內容寬的多人欄位並排,放不下全部時放著不動:連看 30 格都是同一個樣子', run: async ({ page }) => {
    // 這一格自己換上擠的那一組、看完換回放得下的:跳不停的畫面等不到靜止,由量具來開會判成儀器失效而不是紅
    const looks = await page.evaluate(async () => {
      const seen = [], frame = () => new Promise((next) => requestAnimationFrame(next))
      window.__beside('two', 'edit', 8, 300); await frame(); await frame()
      for (let i = 0; i < 30; i++) {
        await frame()
        seen.push([...document.querySelectorAll('[data-case] [data-field-mode]')].map((f) => `${[...f.querySelectorAll('[data-avatar-size]')].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible').length} 顆 ${Math.round(f.getBoundingClientRect().width)}px`).join('、'))
      }
      window.__show('hug-pair-still'); await frame()
      return [...new Set(seen)]
    })
    return [looks.length === 1 && looks[0].includes('、'), `30 格看到 ${looks.length} 種:${looks.join(' | ')}`]
  } },
  { id: 'hug-not-worse-than-167', group: 'hug', show: 'hug-167', what: `依內容寬的多人欄位旁邊放各種東西(${HUG_KEYS.length * HUG_WIDTHS.length} 格):每一格完整看得到的頭像不比 0.1.0-beta.167 少、凸出欄位外不比它多,而且「+N」對得上、放著不動`, run: async ({ page }) => {
    const { cells, moving, miscounted } = await measureHugBeside(page)
    const missing = HUG_KEYS.filter((key) => HUG_BASELINE[key]?.split(' ').length !== HUG_WIDTHS.length)
    if (missing.length) throw new InstrumentError(`hug-not-worse-than-167:沒有基準(${missing.slice(0, 3).join('、')})`)
    const parse = (cell) => { const [fields, title] = cell.split('~'); return { fields: fields.split('+').map((f) => f.split('/').map(Number)), title: title ? Number(title) : null } }
    const worse = HUG_KEYS.flatMap((key) => HUG_BASELINE[key].split(' ').flatMap((was, i) => {
      const before = parse(was), now = parse(cells[key][i]), tol = HUG_OUT_TOL_PX
      const clean = (cell) => cell.fields.every(([, out, pushed]) => out <= tol && pushed <= tol)
      const floor = key.startsWith('min120') ? 120 : TITLE_FLOOR // 自己寫了下限的照它
      const why = []
      if (now.fields.length !== before.fields.length) return [`${key} ${HUG_WIDTHS[i]}px 欄位數不同`]
      now.fields.forEach(([whole, out, pushed], k) => {
        // 原本就被切或壓到箭頭的那一排,換成放得下的顆數不算少
        // 標題從被截短變成寫全、換掉幾顆頭像的,也不算
        if (clean(before) && whole < before.fields[k][0] && !(now.title > before.title + tol)) why.push('頭像變少')
        if (out > before.fields[k][1] + tol) why.push('被切或壓到箭頭')
        if (pushed > before.fields[k][2] + tol) why.push('箭頭被推出外框')
      })
      // 標題的下限沒寫 = 160,原本更窄的照原本
      // 欄位完整是前提:留住下限就連「+N」與箭頭都放不下時(= 每個欄位都只剩「+N」),標題才再往下讓
      if (now.title !== null && now.title < Math.min(floor, before.title) - tol && now.fields.some(([whole]) => whole > 0)) why.push('標題窄於下限')
      return why.length ? [`${key} ${HUG_WIDTHS[i]}px ${[...new Set(why)].join('、')}:原本 ${was}、現在 ${cells[key][i]}`] : []
    }))
    const say = (list, what) => (list.length ? `${what} ${list.length} 格:${list.slice(0, 4).join(';')}` : '')
    return [!worse.length && !moving.length && !miscounted.length, [say(worse, '比 167 差'), say(moving, '在跳'), say(miscounted, '「+N」對不上')].filter(Boolean).join('。') || '沒有一格比 167 差']
  } },
  { id: 'hug-title-floor', group: 'hug', show: 'hug-167', what: '標題要留多寬由使用端決定:標題自己寫 min-width 就照它的(寫小一點,頭像多露幾顆;寫大一點,早一點收),沒寫(或寫 0)= 160;160 放不下「+N」與箭頭時再往下讓,自己寫的不越過', run: async ({ page }) => {
    const seen = await page.evaluate(async () => {
      const look = async (...cell) => {
        window.__beside(...cell); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next))
        const box = document.querySelector('[data-t="box"]'), f = box.querySelector('[data-field-mode]'), icons = [...f.querySelectorAll('svg')].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible')
        return { title: Math.round(box.querySelector('[data-title]').getBoundingClientRect().width), whole: [...f.querySelectorAll('[data-avatar-size]')].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible').length, out: Math.round(Math.max(0, ...icons.map((e) => e.getBoundingClientRect().right - f.getBoundingClientRect().right), f.getBoundingClientRect().right - box.getBoundingClientRect().right)) }
      }
      const seen = { small: await look('min64', 'edit', 8, 360), none: await look('long', 'edit', 8, 360), large: await look('min240', 'edit', 8, 360), narrow: await look('long', 'edit', 2, 200), kept: await look('min120', 'edit', 2, 200) }
      window.__show('hug-167')
      return seen
    })
    const { small, none, large, narrow, kept } = seen
    return [small.whole > none.whole && none.whole > large.whole && small.title >= 64 && none.title >= TITLE_FLOOR && large.title >= 240 && narrow.title < TITLE_FLOOR && kept.title >= 120 && Object.values(seen).every((c) => c.out === 0),
      Object.entries(seen).map(([k, c]) => `${k}:標題 ${c.title}px、${c.whole} 顆、凸出 ${c.out}px`).join(';')]
  } },
  { id: 'hug-few', group: 'hug', show: 'hug-167', what: '欄位只有 0 或 1 個人(自己跟標題排,或旁邊還有另一個多人欄位):箭頭在框內、欄位不凸出整排,整排放得下時頭像不被切、還有空位時字不截短;旁邊有按鈕、按鈕不讓寬時也算,從 3 人變少跟一開始就這麼少相同(BL-1329)', run: async ({ page }) => {
    const { bad, cells } = await page.evaluate(async () => {
      const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((next) => requestAnimationFrame(next)) }, bad = []
      let cells = 0
      const look = () => {
        const box = document.querySelector('[data-t="box"]'), right = box.getBoundingClientRect().right
        return [...box.children].map((e) => {
          const r = e.getBoundingClientRect(), icons = e.matches('[data-field-mode]') ? [...e.querySelectorAll('svg')].filter((x) => x.getClientRects().length > 0 && getComputedStyle(x).visibility === 'visible').map((x) => x.getBoundingClientRect().right - r.right) : []
          // 唯一那個人的頭像有沒有被裡面那一格切掉
          const face = e.querySelector('[data-avatar-size]')?.getBoundingClientRect(), cell = e.querySelector(':scope > .flex-1')?.getBoundingClientRect()
          return { w: Math.round(r.width), out: Math.round(Math.max(0, r.right - right, ...icons)), cut: face && cell ? Math.round(Math.max(0, face.right - cell.right)) : 0, short: [...e.querySelectorAll('.truncate')].some((x) => x.scrollWidth > x.clientWidth), left: Math.round(right - r.right) }
        })
      }
      for (const mode of ['edit', 'readonly', 'disabled']) for (const n of [0, 1]) for (const c of [{ title: true, width: 160 }, { title: true, width: 260 }, { title: true, pair: true, width: 200 }, { title: true, pair: true, width: 240 }, { pair: true, width: 200 }, { pair: true, width: 240 }, { pair: true, width: 260 }, { button: true, width: 120 }, { button: true, width: 200 }, { button: true, pair: true, width: 200 }]) {
        const at = `${mode} ${n} 人${c.title ? ' 有標題' : ''}${c.pair ? ' 兩個並排' : ''}${c.button ? ' 旁邊有按鈕' : ''} ${c.width}px`
        cells++
        window.__few({ ...c, mode }, n, true); await settle(); const fresh = look()
        window.__few({ ...c, mode }, 3, true); await settle(); window.__few({ ...c, mode }, n, false); await settle(); const later = look()
        if (!c.button && fresh.some((e) => e.out > 0)) bad.push(`${at} 凸出 ${fresh.map((e) => e.out).join('/')}px`)
        if (fresh[0].short && fresh.at(-1).left > 0) bad.push(`${at} 字被截短,那一排還空著 ${fresh.at(-1).left}px`)
        if (c.width > 200 && fresh.some((e) => e.cut > 0)) bad.push(`${at} 頭像被切 ${fresh.map((e) => e.cut).join('/')}px`)
        if (JSON.stringify(fresh) !== JSON.stringify(later)) bad.push(`${at} 從 3 人變少是寬 ${later.map((e) => e.w).join('/')}、凸出 ${later.map((e) => e.out).join('/')}px,一開始就這麼少是寬 ${fresh.map((e) => e.w).join('/')}、凸出 ${fresh.map((e) => e.out).join('/')}px`)
      }
      window.__show('hug-167')
      return { bad, cells }
    })
    return [bad.length === 0, bad.length ? `${bad.length} 筆:${bad.slice(0, 6).join(';')}` : `${cells} 格都對`]
  } },
  { id: 'hug-beside-first-frame', group: 'hug', show: 'hug-167', what: '兩個多人欄位並排,後面那個的人數變了:畫出來的第一格,前面那個就已經是最後的樣子,不先畫一格頭像被切的(BL-1356)', run: async ({ page }) => {
    const { bad, cells, changed } = await page.evaluate(async () => {
      const frame = () => new Promise((next) => requestAnimationFrame(next)), settle = async () => { for (let i = 0; i < 5; i++) await frame() }
      // 在動畫格裡改、這一格畫完就讀:先排的訊息在畫面更新之後、React 補畫之前輪到
      const painted = (change) => new Promise((next) => requestAnimationFrame(() => { const { port1, port2 } = new MessageChannel(); port1.onmessage = next; port2.postMessage(0); change?.() }))
      const look = () => { const f = document.querySelector('[data-t="box"]').firstElementChild, shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'; return `${Math.round(f.getBoundingClientRect().width)}px 看得到 ${[...f.querySelectorAll('[data-avatar-size]')].filter(shown).length} 位` }
      const bad = []; let cells = 0, changed = 0
      for (const width of [220, 260, 300, 320]) for (const [from, to] of [[3, 0], [0, 3], [1, 5], [12, 2]]) {
        const c = { mode: 'disabled', before: 8, width } // 沒變的那個排在前面、跟著重畫(每次給新的陣列):它先照舊的登記算過一次,光靠觀察會晚一格才對
        window.__few(c, from, true); await settle(); const before = look()
        await painted(() => window.__few(c, to, false)); const first = look(); await settle(); const last = look()
        cells++; if (before !== last) changed++
        if (first !== last) bad.push(`${width}px ${from} → ${to} 人:先畫出 ${first},再變成 ${last}`)
      }
      // 兩個都編輯、其中一個有轉圈:寬第一格就對,頭像個數也要(各種寬一起畫)
      const looks = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => [...box.children].map((f) => `${Math.round(f.getBoundingClientRect().width)}px 看得到 ${[...f.querySelectorAll('[data-avatar-size]')].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible').length} 位`).join('、'))
      const rows = (f) => Array.from({ length: 41 }, (_, i) => ({ mode: 'edit', width: 200 + i * 8, f }))
      for (const [what, from, to] of [['8 → 2 人', [['people', 7, 'edit', true], ['people', 8]], [['people', 7, 'edit', true], ['people', 2]]], ['剛打開', null, [['people', 4], ['people', 4, 'readonly', true]]]]) {
        if (from) { window.__mix(rows(from), true); await settle() }
        await painted(() => window.__mix(rows(to), !from)); const first = looks(); await settle(); const last = looks()
        last.forEach((want, i) => { cells++; if (first[i] !== want) bad.push(`${200 + i * 8}px ${what}:先畫出 ${first[i]},再變成 ${want}`) })
      }
      window.__show('hug-167')
      return { bad, cells, changed }
    })
    if (changed < 4) throw new InstrumentError(`hug-beside-first-frame:另一個幾乎沒有變(${changed} 格),量不到`)
    return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 4).join(';')}` : `${cells} 格的第一格就對`]
  } },
  { id: 'hug-own-limits', group: 'hug', show: 'hug-167', what: '使用端自己寫外框的最小寬 180、最大寬 90(class;多人欄位停用、唯讀也量 style;單獨放、跟標題或按鈕同排):照它的寬(BL-1350)', run: async ({ page }) => {
    const { bad, cells } = await page.evaluate(async () => {
      const bad = []; let cells = 0
      for (const how of ['style', 'class']) for (const field of ['people', 'tags']) for (const mode of ['edit', 'readonly', 'disabled', 'view']) for (const beside of ['block', 'alone', 'title', 'button']) for (const [kind, n] of [['min', 0], ['min', 1], ['min', 2], ['max', 1], ['max', 5]]) {
        // `style` 只有多人欄位的停用、唯讀、檢視收;標籤欄位唯讀 2 個放在 180 裡是 176(一直如此)
        if ((how === 'style' && (field === 'tags' || mode === 'edit')) || (field === 'tags' && mode === 'readonly' && n === 2)) continue
        window.__own(kind, how, field, mode, n, beside); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next))
        const f = document.querySelector('[data-t="box"] [data-field-mode]'); if (!f) continue // 檢視態有的沒有外框
        cells++
        const width = f.getBoundingClientRect().width
        if (kind === 'min' ? width < 179.5 : width > 90.5) bad.push(`${how} ${field} ${mode} ${beside} ${n} 個 ${kind === 'min' ? '最小 180' : '最大 90'} → ${Math.round(width)}px`)
      }
      window.__show('hug-167')
      return { bad, cells }
    })
    return [bad.length === 0 && cells > 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 6).join(';')}` : `${cells} 格都照它`]
  } },
  { id: 'hug-last-whole', group: 'hug', show: 'hug-167', what: '同上,擠的時候用掉箭頭前的空隙:最後那顆圓(頭像或「+N」)沒有被欄位裡那一格裁掉一邊', run: async ({ page }) => {
    const seen = await page.evaluate(async (cells) => {
      const out = []
      for (const cell of cells) {
        window.__beside(...cell); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next))
        for (const f of document.querySelectorAll('[data-t="box"] > [data-field-mode]')) {
          const last = [...f.querySelectorAll('[data-avatar-size],[data-overflow-indicator]')].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible').at(-1), right = last.getBoundingClientRect().right
          let lost = 0
          for (let e = last.parentElement; e && e !== f; e = e.parentElement) if (getComputedStyle(e).overflowX !== 'visible') lost = Math.max(lost, right - e.getBoundingClientRect().right)
          out.push([cell.join(' '), Math.round(lost * 10) / 10])
        }
      }
      window.__show('hug-167')
      return out
    }, [['long', 'edit', 5, 200], ['long', 'edit', 8, 180], ['short', 'edit', 8, 220], ['two', 'edit', 8, 320]])
    const bad = seen.filter(([, lost]) => lost > 0.6)
    return [seen.length === 5 && bad.length === 0, bad.length ? bad.map(([at, lost]) => `${at} 被裁掉 ${lost}px`).join(';') : `${seen.length} 個欄位都完整`]
  } },
  { id: 'hug-later', group: 'hug', show: 'hug-167', what: '同上,開好之後才變(整排變寬、變窄,標題變長、變短):跟一開始就那樣相同(BL-1120)', run: async ({ page }) => {
    const { bad, cells } = await page.evaluate(async (steps) => {
      const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }
      const look = () => [...document.querySelectorAll('[data-t="box"] > *')].map((e) => `${Math.round(e.getBoundingClientRect().width)}px${e.matches('[data-field-mode]') ? `「${[...e.querySelectorAll('[data-avatar-size]')].filter((a) => a.getClientRects().length > 0 && getComputedStyle(a).visibility === 'visible').length} 顆 ${e.innerText.replace(/\s+/g, ' ').trim()}」` : ''}`).join(' ')
      const bad = []
      for (const [from, to] of steps) {
        window.__beside(...to); await settle(); const want = look()
        window.__beside(...from); await settle(); window.__beside(...to, false); await settle(); const got = look()
        if (got !== want) bad.push(`${from.join(' ')} → ${to.join(' ')}:${got},一開始就這樣是 ${want}`)
      }
      window.__show('hug-167'); await settle()
      return { bad, cells: steps.length }
    }, HUG_LATER)
    return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 4).join(';')}` : `${cells} 格都相同`]
  } },
  gapRow('gap-avatars', 'gap-avatars', '滑過第一顆:× 跟右邊那顆頭像之間也有縫(三種尺寸)', 0, hoverOwn),
  gapRow('gap-focus', 'gap-avatars', '鍵盤焦點停在第一顆的 ×:同上', 0, focusRemove),
  removePressRow,
  gapRow('gap-more', 'gap-more', '滑過最後一顆看得見的(中間隔著收起來的人):× 跟「+N」之間也有縫', -2, hoverOwn),
  gapRow('gap-label', 'gap-more', '同上:「+N」的字伸進縫裡的那一截也一起挖', -2, hoverOwn, true),
  gapRow('gap-nine', 'gap-nine', '同上,收起 10 位以上寫「9+」', -2, hoverOwn),
  labelRestRow,
  sameNameRow('same-single', '單選:點第二位同名的人 → 產品收到第二位、只有那一列打勾'),
  sameNameRow('same-stack', '多選(頭像堆疊):同上'),
  sameNameRow('same-pill', '多選(標籤):同上'),
  { id: 'plain-names', group: 'same-name', show: 'plain-names', control: true, what: '對照:名單是純字串時照名字選', run: async ({ page, d }) => {
    const r = await pickNth(page, d, 1); return [r.emitted.length === 1 && r.emitted[0] === 'Bob Lin' && r.checked.length === 1, `產品收到 ${JSON.stringify(r.emitted)}`]
  } },
  goneSingleRow('gone-single', '單選:已選的人不在名單、名單裡有同名的別人 → 欄位是頭像加名字,不是編號'),
  goneSingleRow('gone-remote', '單選:遠端搜尋選到的人,清單換回預設那一批(有同名的別人)→ 同上', async (page, d) => {
    await page.locator('[data-case] [role="combobox"]').first().click(); await page.waitForSelector('[role="option"]').catch(() => { throw new InstrumentError('人員選單沒有打開') })
    await page.keyboard.type('legal'); await d.settle(); await page.locator('[role="option"]').first().click(); await d.settle()
    const emitted = await page.evaluate(() => window.__emitted.at(-1)); if (JSON.stringify(emitted) !== '["p-09"]') throw new InstrumentError(`gone-remote:沒選到搜尋回來的那一位(${JSON.stringify(emitted)})`)
  }),
  goneSingleRow('gone-twins', '單選:名單裡有兩位同名的別人(那兩位的識別值是編號,姓名空出來)→ 同上'),
  goneMultiRow('gone-stack', '多選(頭像堆疊):同上,移除時念名字'),
  goneMultiRow('gone-pill', '多選(標籤):同上'),
  pickedRow('picked-empty', 'picked-single', '單選:搜到兩位同名的,選第一位後清單清空 → 還是他本人的照片與名字', ['none']),
  pickedRow('picked-other', 'picked-single', '單選:同上,清單換成別人', ['other']),
  pickedRow('picked-namesake', 'picked-lone', '單選:產品只存編號與名字,選完清單換成同名的另一位、再清空 → 還是他本人的照片', ['second', 'none']),
  pickedRow('picked-stack', 'picked-stack', '多選(頭像堆疊):產品只存編號與名字,選第一位後清空、換成另一位、再清空 → 同上', ['none', 'second', 'none']),
  pickedRow('picked-pill', 'picked-pill', '多選(標籤):同上', ['none', 'second', 'none']),
  renamedRow('renamed-single', '單選:名單裡看過的人,名單清掉或換掉後值換成同編號的新名 → 畫面與表單都是新名,照片只在值沒帶時用記住的', true),
  renamedRow('renamed-stack', '多選(頭像堆疊):同上,只比畫面'),
  renamedRow('renamed-pill', '多選(標籤):同上,只比畫面'),
  listedRow('listed-single', '單選:名單裡就有他、名字跟值不同(名單較舊、較新)→ 畫面與表單照值、照片用名單的補;選單那一列照名單並打勾,點它就換成名單那一筆', false),
  listedRow('listed-stack', '多選(頭像堆疊):同上;再選一位時他的名字不被改回,移除時念值的名字', true),
  listedRow('listed-pill', '多選(標籤):同上', true),
  { id: 'same-name-photo', group: 'renamed', show: 'same-name-photo', control: true, what: '對照:名字相同、照片不同 → 名單在或清掉都用名單那張,不跳來跳去', run: async ({ page, d }) => {
    const before = await photoColors(page); await page.evaluate(() => window.__setPeople('none')); await d.settle(); const after = await photoColors(page)
    return [before === 'blue' && after === 'blue', `名單在 ${before};清掉後 ${after}`]
  } },
  { id: 'own-photo', group: 'gone', show: 'own-photo', what: '從沒在清單出現過、值自己帶照片的單選 → 頭像加名字', run: async ({ page }) => {
    const s = await fieldState(page); return [s.text.endsWith('Alice Chen') && s.avatars === 1, `欄位寫「${s.text}」、頭像 ${s.avatars} 顆`]
  } },
  goneSingleRow('gone-unique', '單選:不在名單、也沒有同名的人 → 頭像加名字'),
  goneSingleRow('gone-name-only', '單選:值只有姓名、不在名單 → 頭像(姓名縮寫)加名字'),
  fitRow('padded-edit', '填滿寬、容器有 24 內距(編輯):「+N」在欄位內'),
  fitRow('padded-readonly', '填滿寬、容器有 24 內距(唯讀):同上'),
  fitRow('labelled-row', '同排有 100 寬的標籤:同上'),
  fitRow('fixed-width', '固定寬 160、容器 600:同上'),
  fitRow('hug-padded', '依內容寬、容器有 24 內距:外框不超出容器'),
  allRow('hug-roomy', '對照:依內容寬、容器夠寬 → 8 顆全出'),
  allRow('fill-roomy', '對照:填滿寬、容器夠寬 → 8 顆全出'),
]
const HELPERS = 'components/PeoplePicker/people-picker-helpers.ts'
const PICKER = 'components/PeoplePicker/people-picker.tsx'
const OVERFLOW = 'components/PeoplePicker/avatar-stack-overflow.ts'
const TAG_LIST = 'components/OverflowIndicator/overflow-tag-list.tsx'
const HUG_ROOM = 'lib/hug-room.ts'
const ROW_FLOOR = 'lib/row-floor.ts'
const byContainerWidth = (s) => replaceOnce(s, /layoutContentInlineSize\(container\) - chromePx/, 'container.clientWidth - chromePx')
const LAYOUT_BOX = 'lib/layout-box.ts'
const SOURCE_MUTANTS = [
  { id: 'typing-waits-for-notice', group: 'typing', what: '修前:打的字變寬了,等尺寸通知才重算', file: HUG_ROOM, red: ['typing-quiet'],
    apply: (s) => replaceOnce(s, /if \(mirror\) typed\.observe\(.*\n/, '\n') },
  { id: 'typing-room-unclaimed', group: 'typing', what: '修前:跟同排要寬時沒算打的字', file: OVERFLOW, red: ['typing-room', 'fraction-widths'],
    apply: (s) => replaceOnce(replaceOnce(s, /chromePx\(wrapper, slot\) \+ typed/, 'chromePx(wrapper, slot)'), /circlesPx\(avatarPx, circles\) \+ typed/, 'circlesPx(avatarPx, circles)') },
  { id: 'typing-room-borrowed', group: 'typing', what: '修前:打了字還把箭頭前的空隙借給頭像', file: OVERFLOW, red: ['typing-room'],
    apply: (s) => replaceOnce(s, /mirror\?\.textContent\?\.trim\(\) \? 0 : /, '') },
  { id: 'typing-room-fixed-grows', group: 'typing', what: '修前:最窄寬沒有拿固定寬封頂', file: HUG_ROOM, red: ['typing-room'],
    apply: (s) => replaceOnce(s, /width\.endsWith\('px'\) \? Math\.min\(px, parseFloat\(width\)\) : px/, 'px') },
  { id: 'one-tag-short', group: 'later', what: '只有一個標籤時不伸進右邊的留位(修前)', file: 'components/Combobox/combobox.tsx', red: ['one-tag-room'],
    apply: (s) => replaceOnce(s, /items\.length === 1 && !inlineSearch \? soleTagRoomClass : undefined/, 'undefined') },
  { id: 'one-tag-short-readonly', group: 'later', what: '唯讀只有一個標籤時右內距不借(修前)', file: 'components/Combobox/combobox.tsx', red: ['one-tag-room'],
    apply: (s) => replaceOnce(s, /mode === 'readonly' \? soleTagReadonlyRoomClass : soleTagRoomClass/, 'undefined') },
  { id: 'shown-looked-at-once', group: 'later', what: '第一次量完寬又變的照樣當場看著(修前)', file: HUG_ROOM, red: ['shown-quiet'],
    apply: (s) => replaceOnce(s, /  for \(const slot of moved\) observer!\.unobserve\(slot\)\n/, '') },
  { id: 'shown-never-again', group: 'later', what: '先不看之後沒有接著看:之後改寬不重算', file: HUG_ROOM, red: ['shown-quiet'],
    apply: (s) => replaceOnce(s, /if \(watchers\.has\(slot\)\) observer!\.observe\(slot\)/, ';') },
  { id: 'view-one-crushed', group: 'later', what: '檢視只有一個標籤時外層也可以縮到沒有寬(修前)', file: 'components/Combobox/combobox.tsx', red: ['view-one-beside'],
    apply: (s) => replaceOnce(s, /value\.length > 1 \? 'flex-1' : 'w-full max-w-max me-auto'/, "'flex-1'") },
  { id: 'view-one-rigid', group: 'later', what: '檢視只有一個標籤時外層縮不了:整排很窄就凸出去', file: 'components/Combobox/combobox.tsx', red: ['view-one-beside'],
    apply: (s) => replaceOnce(s, /'flex min-w-0', value\.length > 1 \? 'flex-1' : 'w-full max-w-max me-auto'/, "'flex flex-1', value.length > 1 ? 'min-w-0' : 'min-w-min'") },
  { id: 'arrives-unheard', group: 'later', what: '修前:寬不照內容的,旁邊多一個、少一個沒有聽', file: HUG_ROOM, red: ['beside-arrives'],
    apply: (s) => replaceOnce(s, /if \(frame\) kids\.observe\(.*\n/, '\n') },
  { id: 'arrives-class-unheard', group: 'later', what: '修前:旁邊只換了 class 沒有聽', file: HUG_ROOM, red: ['beside-arrives'],
    apply: (s) => replaceOnce(s, /, attributeFilter: \['class'\]/, '') },
  { id: 'shadow-block', group: 'later', what: '修前:量可以換行的一塊時,當作一定有 parentElement', file: HUG_ROOM, red: ['shadow-root'],
    apply: (s) => replaceOnce(s, /  if \(!box\) return ''.*\n/, '  void box!.parentElement\n') },
  { id: 'shadow-row', group: 'later', what: '修前:找不到那一排還去看它', file: HUG_ROOM, red: ['shadow-root'],
    apply: (s) => replaceOnce(s, /row \?\? frame\.parentNode/, 'row') },
  { id: 'shadow-stack', group: 'later', what: '修前:頭像堆疊當作一定有那一排', file: OVERFLOW, red: ['shadow-root'],
    apply: (s) => replaceOnce(s, /\(rowsAround\(wrapper\)\[0\] \?\? container\)/, 'rowsAround(wrapper)[0]') },
  { id: 'drag-leaves-measured-width', group: 'typing', what: '修前:標籤欄位在通知裡量完,沒有當場排完版', file: TAG_LIST, red: ['drag-quiet'],
    apply: (s) => replaceOnce(s, /    rows\[0\]\[1\]\.getBoundingClientRect\(\).*\n/, '') },
  { id: 'fraction-faces', group: 'typing', what: '算放得下幾顆頭像時沒有容差(修前)', file: OVERFLOW, red: ['fraction-widths'],
    apply: (s) => replaceOnce(s, /availablePx - avatarPx \+ FIT_EPSILON_PX/, 'availablePx - avatarPx') },
  { id: 'fraction-tags', group: 'typing', what: '容差比瀏覽器的一格(1/64px)還小(修前 0.01)', file: LAYOUT_BOX, red: ['fraction-widths'],
    apply: (s) => replaceOnce(s, /FIT_EPSILON_PX = 0\.1/, 'FIT_EPSILON_PX = 0.01') },
  { id: 'typing-scroll-lost', group: 'typing', what: '重算寬度時不還原打字中的輸入框捲到哪裡(修前)', file: LAYOUT_BOX, red: ['typing-keeps-caret'],
    apply: (s) => replaceOnce(s, /  if \(at\) typing!\.scrollLeft = .*\n/, '') },
  { id: 'typing-lost-in-row', group: 'typing', what: '包著欄位的那一排重算時沒包 keepTyping', file: ROW_FLOOR, red: ['typing-keeps-caret'],
    apply: (s) => replaceOnce(s, /keepTyping\(\(\) => \{/, '((run: () => void) => run())(() => {') },
  { id: 'typing-lost-beside-tags', group: 'typing', what: '標籤欄位分寬時沒包 keepTyping', file: HUG_ROOM, red: ['typing-keeps-caret'],
    apply: (s) => replaceOnce(s, /=> keepTyping\(\(\) => takeRoom\(\.\.\.args\)\)/, '=> takeRoom(...args)') },
  { id: 'typing-lost-beside-people', group: 'typing', what: '頭像堆疊分寬時沒包 keepTyping', file: OVERFLOW, red: ['typing-keeps-caret'],
    apply: (s) => replaceOnce(s, /=> keepTyping\(\(\) => stackPx\(\.\.\.args\)\)/, '=> stackPx(...args)') },
  { id: 'typing-lost-beside-one', group: 'typing', what: '只有一個人的多人欄位分寬時沒包 keepTyping', file: OVERFLOW, red: ['typing-keeps-caret'],
    apply: (s) => replaceOnce(s, /const hold = \(\) => keepTyping\(\(\) => \{/, 'const hold = () => ((run: () => void) => run())(() => {') },
  { id: 'next-avatar-not-cut', group: 'gap', what: '右邊那顆頭像不讓(2026-12-26 前:× 貼著右邊那顆)', file: 'components/Avatar/avatar.tsx', red: ['gap-avatars', 'gap-focus'],
    apply: (s) => replaceOnce(s, /isStackItem && AVATAR_STACK_PREV_DISMISS_CLASS,/, '') },
  { id: 'more-not-cut', group: 'gap', what: '「+N」不讓', file: 'components/OverflowIndicator/overflow-indicator.tsx', red: ['gap-more', 'gap-label', 'gap-nine'],
    apply: (s) => replaceOnce(s, /AVATAR_STACK_CUTOUT_CLASS, AVATAR_STACK_PREV_DISMISS_CLASS\)/, 'AVATAR_STACK_CUTOUT_CLASS)') },
  { id: 'more-label-not-cut', group: 'gap', what: '「+N」的字沒跟著底一起讓開 ×(字伸進縫裡)', file: 'components/OverflowIndicator/overflow-indicator.tsx', red: ['gap-label'],
    apply: (s) => replaceOnce(s, /AVATAR_STACK_LABEL_CUTOUT_CLASS, AVATAR_STACK_PREV_DISMISS_CLASS\)/, 'AVATAR_STACK_LABEL_CUTOUT_CLASS)') },
  { id: 'label-cut-by-avatar', group: 'gap', what: '字也讓左邊那顆頭像的縫(平常「9+」就缺一欄)', file: 'components/OverflowIndicator/overflow-indicator.tsx', red: ['label-whole'],
    apply: (s) => replaceOnce(s, /AVATAR_STACK_LABEL_CUTOUT_CLASS, AVATAR_STACK_PREV_DISMISS_CLASS\)\} style=\{AVATAR_STACK_LABEL_CUTOUT_STYLE\}/, 'AVATAR_STACK_CUTOUT_CLASS, AVATAR_STACK_PREV_DISMISS_CLASS)} style={avatarStackCutoutStyle(OVERFLOW_INDICATOR_CIRCLE_PX[size])}') },
  { id: 'hole-without-gap', group: 'gap', what: '只挖 × 自己的圓、沒留縫', file: 'components/Avatar/avatar.tsx', red: ['gap-avatars', 'gap-focus', 'gap-more', 'gap-label', 'gap-nine'],
    apply: (s) => replaceOnce(s, /AVATAR_DISMISS_OVERLAY_PX\.size \/ 2 \+ STACK_GAP_PX/, 'AVATAR_DISMISS_OVERLAY_PX.size / 2') },
  { id: 'remove-press-missing', group: 'press', what: '移除 × 按住沒有再深一階(2026-12-26 前)', file: 'components/PeoplePicker/person-display.tsx', red: ['remove-press'],
    apply: (s) => replaceOnce(s, / group-active\/dismiss:bg-inverse-neutral-active/, '') },
  { id: 'key-is-name', group: 'same-name', what: '識別值一律用姓名', file: HELPERS, red: ['same-single', 'same-stack', 'same-pill'],
    apply: (s) => replaceOnce(s, /return id && \(idsByName\.get\(name\)\?\.size \?\? 0\) > 1 \? id : name/, 'return name') },
  { id: 'unlisted-not-forwarded', group: 'gone', what: '不在名單的人沒把名字與頭像帶給欄位', file: HELPERS, red: ['gone-single', 'gone-remote', 'gone-twins', 'gone-stack', 'gone-pill', 'gone-unique', 'gone-name-only', 'own-photo', 'picked-empty', 'picked-other', 'picked-namesake'],
    apply: (s) => replaceOnce(s, /\.\.\.unlisted\.map\(\(person, i\)/, '...([] as PersonValue[]).map((person, i)') },
  { id: 'name-only-dropped', group: 'gone', what: '值只有姓名的人沒帶給欄位(改動前:只有名字、沒有頭像)', file: PICKER, red: ['gone-name-only'],
    apply: (s) => replaceOnce(s, /mergeSamePerson\(v, known\) : v\n      \}\)/, 'mergeSamePerson(v, known) : resolvePerson(v).id ? v : undefined\n      }).filter((p): p is PersonValue => !!p)') },
  { id: 'remembered-by-name', group: 'gone', what: '看過的人只照名字記(同名的另一位出現過,就找不回他本人)', file: PICKER, red: ['picked-namesake', 'picked-stack', 'picked-pill'],
    apply: (s) => replaceOnce(s, /const findKnownById = useKnownOptions\(\[people, suggestions\], [^\n]*/, 'const findKnownById = (_id: string | null) => undefined as PersonValue | undefined') },
  { id: 'remembered-wins', group: 'renamed', what: '名字不同時也整筆照名單或記住的(改了名字的人,畫面與表單還是舊名)', file: HELPERS, red: ['renamed-single', 'renamed-stack', 'renamed-pill', 'listed-single', 'listed-stack', 'listed-pill'],
    apply: (s) => replaceOnce(s, /return \{ \.\.\.resolvePerson\(listed\), \.\.\.written \}/, 'return listed') },
  { id: 'missing-not-filled', group: 'renamed', what: '名字不同時值沒帶的欄位沒用名單的補(產品只存編號與名字,照片就不見)', file: HELPERS, red: ['renamed-single', 'renamed-stack', 'renamed-pill', 'listed-single', 'listed-stack', 'listed-pill'],
    apply: (s) => replaceOnce(s, /return \{ \.\.\.resolvePerson\(listed\), \.\.\.written \}/, 'return value') },
  { id: 'listed-name-wins', group: 'renamed', what: '名單裡就有他時整筆照名單(值的新名字不見)', file: PICKER, red: ['listed-single', 'listed-stack', 'listed-pill'],
    apply: (s) => replaceOnce(s, /indexPeople\(base, missing, selected\)/, 'indexPeople(base, missing)') },
  { id: 'removal-says-listed-name', group: 'renamed', what: '移除時念選單那一列的名字', file: 'components/Combobox/combobox.tsx', red: ['listed-stack', 'listed-pill'],
    apply: (s) => replaceOnce(s, /selectedOptions\?\.find\(o => o\.value === v\) \?\? options\.find\(o => o\.value === v\)/, 'options.find(o => o.value === v) ?? selectedOptions?.find(o => o.value === v)') },
  { id: 'pick-keeps-own', group: 'renamed', what: '點名單那一列,產品收到的還是值原本那一筆', file: PICKER, red: ['listed-single'],
    apply: (s) => replaceOnce(s, /key \? \[directory\.listedOf\(key\)\]/, 'key ? [directory.personOf(key)]') },
  { id: 'same-name-uses-value', group: 'renamed', what: '名字相同時也照值(名單在用名單的照片、清掉就換成值的)', file: HELPERS, red: ['same-name-photo'],
    apply: (s) => replaceOnce(s, / \|\| value\.name === resolvePerson\(listed\)\.name/, '') },
  { id: 'measure-container', group: 'fit', what: '每種寬都拿容器(含內距)減外框開銷', file: OVERFLOW, red: ['padded-edit', 'padded-readonly', 'labelled-row', 'fixed-width', 'hug-padded'],
    apply: (s) => byContainerWidth(replaceOnce(replaceOnce(s, /return wrapper\?\.classList\.contains\('w-fit'\) \? wrapper : null/, 'return wrapper'), /total > 1 && canShare\(wrapper, 1\)/, 'false')) },
  { id: 'hug-ignores-padding', group: 'fit', what: '依內容寬時容器內距沒扣', file: OVERFLOW, red: ['hug-padded'], apply: byContainerWidth },
  { id: 'tags-floor-kept-empty', group: 'tags', what: '清空之後,替「+N」留的寬下限還在(修前)', file: TAG_LIST, red: ['tags-tight-row'],
    apply: (s) => replaceOnce(s, /React\.useLayoutEffect\(\(\) => \(\) => dropSizes\(sizedRef\.current\), \[\]\)/, '') },
  { id: 'tags-floor-kept-sole', group: 'tags', what: '剩一個或換成換行之後,寬下限還在(修前)', file: TAG_LIST, red: ['tags-fewer', 'tags-tight-row'],
    apply: (s) => replaceOnce(s, /\n      dropSizes\(sizedRef\.current\)\n/, '\n') },
  { id: 'fields-no-floor', group: 'floor', what: '欄位可以被壓到比內距加箭頭還窄(修前)', file: 'components/Field/field-wrapper.tsx', red: ['fields-beside-title', 'fields-fill-beside-title', 'fields-in-row', 'fields-inner-rigid', 'fields-apart'],
    apply: (s) => replaceOnce(s, /if \(parts === undefined\) return/, 'if (parts !== -1) return') },
  { id: 'fields-fill-no-floor', group: 'floor', what: '最窄寬只給依內容寬的(修前)', file: 'components/Field/field-wrapper.tsx', red: ['fields-beside-title', 'fields-fill-beside-title', 'fields-in-row', 'fields-apart'],
    apply: (s) => replaceOnce(s, /if \(parts === undefined\) return/, "if (parts === undefined || width !== 'hug') return") },
  { id: 'fields-fill-no-gap', group: 'floor', what: '填滿寬沒有讓出跟標題的間隔', file: 'components/Field/field-wrapper.tsx', red: ['fields-beside-title', 'fields-fill-beside-title', 'fields-wrap'],
    apply: (s) => replaceOnce(s, /min\(var\(--field-room\)/, "min(${width === 'hug' ? 'var(--field-room)' : '100%'}") },
  { id: 'fields-fixed-widened', group: 'floor', what: '固定寬比最窄寬還小時被撐寬', file: 'components/Field/field-wrapper.tsx', red: ['fields-fill-beside-title'],
    apply: (s) => replaceOnce(s, /fixed \? `min\(\$\{floor\}, \$\{width\}px\)` : floor/, 'floor') },
  { id: 'fixed-overflow-counted', group: 'fill', what: '旁邊的欄位寫了固定寬,還照它裝不下的內容多寬來留(修前)', file: HUG_ROOM, red: ['fixed-beside'],
    apply: (s) => replaceOnce(s, /\|\| withinWidth\(el, /, '|| ((_: HTMLElement, px: number) => px)(el, ') },
  { id: 'fixed-floor-flat', group: 'fill', what: '固定寬跟最窄寬並排寫成三個值:替旁邊留寬的只讀第二個,拿到的是零件加起來的寬(修前)', file: 'components/Field/field-wrapper.tsx', red: ['fixed-beside'],
    apply: (s) => replaceOnce(s, /`min\(\$\{floor\}, \$\{width\}px\)`/, '`${floor}, ${width}px`') },
  { id: 'fields-row-no-floor', group: 'floor', what: '外面那一排寫了 min-width: 0 就照它縮(修前)', file: ROW_FLOOR, red: ['fields-in-row', 'fields-inner-rigid', 'fields-apart', 'fields-shown'],
    apply: (s) => replaceOnce(s, /if \(row === top \|\| /, 'if (row || row === top || ') },
  { id: 'fields-before', group: 'floor', what: '碰不到最窄寬也照量,而且各量各的(修前)', file: ROW_FLOOR, red: ['fields-alone', 'fields-cells', 'fields-narrow'],
    apply: (s) => replaceOnce(replaceOnce(s, /if \(roomy\) return/, ''), /inStep\(runs\)/, 'runs.forEach((run) => inStep([run]))') },
  { id: 'fields-roomy-measured', group: 'floor', what: '碰不到最窄寬也照量(一起量)', file: ROW_FLOOR, red: ['fields-cells'],
    apply: (s) => replaceOnce(s, /if \(roomy\) return/, '') },
  { id: 'fields-cells-measured', group: 'floor', what: '外面還有別排就一律照量,表格每一列都逼一次排版', file: ROW_FLOOR, red: ['fields-cells'],
    apply: (s) => replaceOnce(s, />= floor \+ 8/, '>= floor + 8 && !all[1]') },
  { id: 'fields-one-by-one', group: 'floor', what: '非量不可的各量各的,沒有一起走', file: ROW_FLOOR, red: ['fields-narrow'],
    apply: (s) => replaceOnce(s, /inStep\(runs\)/, 'runs.forEach((run) => inStep([run]))') },
  { id: 'fields-room-kept', group: 'floor', what: '標籤欄位晚一步才寫最窄寬,沒有通知那一排:留著上一次量的', file: HUG_ROOM, red: ['fields-shown', 'fields-memo'],
    apply: (s) => replaceOnce(s, /frame\.dispatchEvent\(new Event\('field-min'\)\)/, '') },
  { id: 'fields-round-kept', group: 'floor', what: '同一小排的第二個欄位量之前沒把第一個寫的還給使用端', file: ROW_FLOOR, red: ['fields-pair', 'fields-in-row'],
    apply: (s) => replaceOnce(s, /rows\.forEach\(\(row\) => swap\(row, 0\)\)/, '') },
  { id: 'fields-read-late', group: 'floor', what: '等到繪製前才一起量:外層的 layout effect 當場讀到還沒算的寬', file: ROW_FLOOR, red: ['fields-at-once'],
    apply: (s) => replaceOnce(s, /if \(fresh\) \{/, 'if (fresh && !el) {') },
  { id: 'fields-view-kept', group: 'floor', what: '欄位拿掉之後,替那一排寫的最窄寬沒有還', file: ROW_FLOOR, red: ['fields-pair'],
    apply: (s) => replaceOnce(s, /if \(giveBack\(row, el\)\) busy\.add\(row\)\.add\(row\.parentNode\)/, '') },
  { id: 'late-floor-unwatched', group: 'floor', what: '標籤欄位晚一步才有最窄寬時,沒有開始看旁邊的大小', file: ROW_FLOOR, red: ['fields-memo'],
    apply: (s) => replaceOnce(s, /queueMicrotask\(\(\) => \{ watch\(target as HTMLElement\); flush\(\) \}\)/, 'queueMicrotask(flush)') },
  { id: 'sizes-before-tags', group: 'floor', what: '同排有標籤列時也用整頁共用的那個看大小(修前):排在標籤列前面,送不完', file: ROW_FLOOR, red: ['jump-quiet'],
    apply: (s) => replaceOnce(s, /if \(top\.querySelector\('\.w-fit\[data-field-mode\]'\) && /, "if (!top && ") },
  { id: 'fields-both-squeezed', group: 'floor', what: '只跟停在同一排的欄位輪流:小排裡的正壓扁時,外面那個照樣讀', file: ROW_FLOOR, red: ['fields-apart'],
    apply: (s) => s.replace(/busy\.(has|add|delete)\(top\)/g, 'busy.$1(last)') },
  { id: 'fields-hug-unread', group: 'later', what: '碰不到最窄寬就不寫:同排的標籤欄位分寬時讀不到旁邊那一小排的最窄寬,兩邊來回跳', file: ROW_FLOOR, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /if \(rows\[1\] && last\.querySelector\('\.w-fit\[data-field-mode\]'\)\) roomy = false/, '') },
  { id: 'fields-inner-unread', group: 'floor', what: '不看內層那一小排裝不裝得下', file: ROW_FLOOR, red: ['fields-inner-rigid'],
    apply: (s) => replaceOnce(s, / <= layoutContentInlineSize\(row\) \+ 0\.05/, ' >= 0') },
  { id: 'fields-alone-wrap', group: 'floor', what: '可以換行的一排也照「碰不到最窄寬」跳過', file: ROW_FLOOR, red: ['fields-wrap'],
    apply: (s) => replaceOnce(s, /roomy &&= flexWrap === 'nowrap'/, '') },
  { id: 'fields-alone-never', group: 'floor', what: '外面沒有別排就一律不量,很窄時旁邊的按鈕把那一排推出去', file: ROW_FLOOR, red: ['fields-beside-title', 'fields-wrap'],
    apply: (s) => replaceOnce(s, /if \(roomy\) return/, 'if (roomy || !all[1]) return') },
  { id: 'fields-row-unwatched', group: 'floor', what: '旁邊的東西後來變了、藏著掛上後來才顯示時沒有重算', file: ROW_FLOOR, red: ['fields-beside-title', 'fields-in-row', 'fields-memo'],
    apply: (s) => replaceOnce(replaceOnce(s, /if \(!top \|\| !floorPx\(el\)\) return/, 'if (top || !top) return'), /for \(const row of all\) kids\.observe\(row, \{ childList: true \}\)/, '') },
  { id: 'fields-row-input-unwired', group: 'floor', what: '輸入框的外框沒有接上(修前)', file: 'components/Input/input.tsx', red: ['fields-in-row', 'fields-inner-rigid'],
    apply: (s) => replaceOnce(s, /const frameRef = useRowFloor\(\)/, 'const frameRef = undefined') },
  { id: 'fields-room-unmeasured', group: 'floor', what: '標題加按鈕時沒扣掉按鈕的寬,欄位照最窄寬把那一排推出去(修前)', file: ROW_FLOOR, red: ['fields-beside-title', 'fields-wrap'],
    apply: (s) => replaceOnce(s, /setProperty\('--field-room', room\)/, "setProperty('--field-room', '100% - 8px')") },
  { id: 'fields-row-inner-dropped', group: 'floor', what: '那一排已經撐到裝得下,裡面的欄位卻當成旁邊沒有東西能讓、不守最窄寬', file: ROW_FLOOR, red: ['fields-in-row'],
    apply: (s) => replaceOnce(s, /setProperty\('--field-room', room\)/, "setProperty('--field-room', row !== last ? '1%' : room)") },
  { id: 'fields-input-bare', group: 'floor', what: '沒有圖示的輸入框不留內距與框,那一排凸出(修前)', file: 'components/Input/input.tsx', red: ['fields-fill-beside-title', 'fields-in-row', 'fields-inner-rigid', 'fields-apart'],
    apply: (s) => replaceOnce(s, /isView \? undefined : 0\)/, 'undefined)') },
  { id: 'fields-row-own-lost', group: 'floor', what: '還原時把使用端後來自己寫的下限蓋掉', file: ROW_FLOOR, red: ['fields-in-row'],
    apply: (s) => replaceOnce(s, /if \(pair && row\.style\.minWidth === pair\[1 - to\]\)/, 'if (pair)') },
  { id: 'fields-floor-inline', group: 'floor', what: '下限寫成行內 min-width,蓋過使用端的 class', file: 'components/Field/field-wrapper.tsx', red: ['fields-beside-title', 'fields-at-once'],
    apply: (s) => replaceOnce(s, /'--field-min': `/, 'minWidth: `') },
  { id: 'fields-range-extra', group: 'floor', what: '日期區間多算一個圖示的寬(修前)', file: 'components/DatePicker/date-picker.tsx', red: ['fields-beside-title'],
    apply: (s) => replaceOnce(s, /7 \/ 3 /, '3 ') },
  { id: 'fields-drawn-counted', group: 'floor', what: '自己畫的內容照一個圖示算,寬敞處也被撐寬(修前)', file: 'components/Select/select.tsx', red: ['fields-beside-title'],
    apply: (s) => replaceOnce(s, /Number\(!!selectedOptions\)/, '1') },
  { id: 'fields-button-floor', group: 'floor', what: '旁邊只有不讓寬的按鈕時照樣用下限,凸出那一排(修前)', file: 'components/Field/field-wrapper.tsx', red: ['fields-beside-title', 'fields-wrap'],
    apply: (s) => replaceOnce(s, /min\(var\(--field-room\),/, 'min(100% - 8px,') },
  { id: 'fields-gap-kept', group: 'floor', what: '標題讓完、間隔還在,下限沒扣掉它(修前)', file: 'components/Field/field-wrapper.tsx', red: ['fields-beside-title', 'fields-fill-beside-title', 'fields-in-row', 'fields-wrap'],
    apply: (s) => replaceOnce(s, /min\(var\(--field-room\),/, 'min((var(--field-room)) + 8px,') },
  { id: 'fields-large-icon', group: 'floor', what: '大尺寸的圖示照 16 算(修前)', file: 'components/Field/field-wrapper.tsx', red: ['fields-beside-title', 'fields-fill-beside-title', 'fields-in-row'],
    apply: (s) => replaceOnce(s, /\(2em - 4px\)/, '24px') },
  { id: 'fields-loading-uncounted', group: 'floor', what: '轉圈沒算進最窄寬(修前)', file: 'components/Select/select.tsx', red: ['fields-beside-title', 'fields-fill-beside-title', 'fields-in-row'],
    apply: (s) => replaceOnce(s, / \+ Number\(!!loading\)/, '') },
  { id: 'fields-hint-folds', group: 'floor', what: '標籤樣式沒有值時,提示字折行(修前)', file: 'components/Select/select.tsx', red: ['fields-beside-title', 'fields-fill-beside-title', 'fields-in-row'],
    apply: (s) => replaceOnce(s, /min-w-0 truncate text-fg-muted/, 'text-fg-muted') },
  { id: 'fields-undrawn-counted', group: 'floor', what: '標籤樣式沒畫出來的起始圖示也算,寬敞處被撐寬(修前)', file: 'components/Select/select.tsx', red: ['fields-beside-title'],
    apply: (s) => replaceOnce(s, /: value \? 0\.9 : 0 /, ': Number(!!StartIcon) + (value ? 0.9 : 0) ') },
  { id: 'fields-input-no-floor', group: 'floor', what: '輸入框的圖示與尾端鈕沒算進最窄寬(修前)', file: 'components/Input/input.tsx', red: ['fields-beside-title', 'fields-fill-beside-title', 'fields-in-row'],
    apply: (s) => replaceOnce(s, /ends \? ends \+ Number\(!!startSlot\)/, 'ends ? 0') },
  { id: 'fields-view-no-floor', group: 'floor', what: '檢視態帶箭頭時沒有最窄寬(修前)', file: 'components/Select/select.tsx', red: ['fields-beside-title', 'fields-fill-beside-title', 'fields-in-row'],
    apply: (s) => replaceOnce(s, /value && !isTextDisplay \? 1\.4 : 0\.5 \+ Number\(!!valuePrefix\)/, '0') },
  { id: 'fields-time-folds', group: 'floor', what: '唯讀的時間折行(修前)', file: 'components/TimePicker/time-picker.tsx', red: ['fields-beside-title'],
    apply: (s) => replaceOnce(s, /cn\('flex-1 tabular-nums'/, "cn('flex-1 whitespace-normal tabular-nums'") },
  { id: 'fields-wrap-disabled', group: 'floor', what: '停用、換行的標籤欄位沒有下限(修前):標籤一個字都看不到,包在一排裡時箭頭出框', file: 'components/Combobox/combobox.tsx', red: ['fields-beside-title', 'fields-in-row'],
    apply: (s) => replaceOnce(s, /hasTags && !wrap \? undefined : Number\(resolvedMode === 'disabled'\)/, "hasTags ? undefined : Number(resolvedMode === 'disabled')") },
  { id: 'fields-wrap-no-floor', group: 'floor', what: '換行的多選沒有下限(修前)', file: 'components/Combobox/combobox.tsx', red: ['fields-beside-title', 'fields-fill-beside-title', 'fields-in-row'],
    apply: (s) => replaceOnce(s, /hasTags && !wrap && __stackAvatarPx/, 'hasTags && __stackAvatarPx') },
  { id: 'tags-mode-unmeasured', group: 'tags', what: '唯讀換成停用、多了箭頭時沒有重算(修前)', file: 'components/Combobox/combobox.tsx', red: ['tags-beside-later', 'tags-fill-later'],
    apply: (s) => replaceOnce(s, /refit=\{width \+ resolvedMode\}/, 'refit="view"') },
  { id: 'tags-fill-unmeasured', group: 'tags', what: '只有依內容寬的才重算,填滿寬、固定寬沒有(修前)', file: 'components/Combobox/combobox.tsx', red: ['tags-fill-later'],
    apply: (s) => replaceOnce(s, /refit=\{width \+ resolvedMode\}/, "refit={width === 'hug' ? resolvedMode : 'view'}") },
  { id: 'fill-no-floor', group: 'floor', what: '填滿寬的標籤欄位被標題壓到比「+N」加箭頭還窄(修前)', file: HUG_ROOM, red: ['fields-beside-title', 'fields-fill-beside-title', 'fields-shown'],
    apply: (s) => replaceOnce(s, /frame\.style\.setProperty\('--field-min', .*/, 'undefined') },
  { id: 'stacks-join-alone', group: 'fill', what: '一次掛上的多人欄位各量各的、各寫各的(修前)', file: OVERFLOW, red: ['many-stacks'],
    apply: (s) => replaceOnce(s, /\n  joining\.set\(id, of\)/, '') },
  { id: 'stacks-watch-alone', group: 'fill', what: '每個多人欄位各自看大小、各自重畫一次(修前)', file: OVERFLOW, red: ['many-stacks'],
    apply: (s) => replaceOnce(s, /alone \? watchFill\(read, els\) : /, '') },
  { id: 'stacks-fold-read', group: 'fill', what: '收起頭像之後馬上又讀寬:一起寫的那一步裡,每一份都逼瀏覽器重排一次', file: PICKER, red: ['many-stacks'],
    apply: (s) => replaceOnce(s, /if \(list\) showTags\(list, visible, stackCount\)/, 'if (list) { showTags(list, visible, stackCount); void root.offsetWidth }') },
  { id: 'stack-no-room-kept', group: 'fill', what: '頭像那一格沒有寬就當版面還沒好,頭像全部留著(修前)', file: OVERFLOW, red: ['stack-no-room'],
    apply: (s) => replaceOnce(s, /slot\.getClientRects\(\)\[0\] \? Math\.max\(1, layoutContentInlineSize\(slot\)\) : 0/, 'Math.max(0, layoutContentInlineSize(slot))') },
  { id: 'stack-key-shared', group: 'fill', what: '看同一個父層的兩疊頭像,後掛的蓋掉先掛的,只剩一疊會動(修前)', file: OVERFLOW, red: ['stack-pair'],
    apply: (s) => replaceOnce(s, /\(fills\.get\(el\) \?\? new Set\(\)\)\.add\(read\)/, 'new Set([read])') },
  { id: 'stack-read-unfolded', group: 'fill', what: '那一列的「+N」還沒收好就替它量:同頁有別人時畫得不一樣(修前)', file: OVERFLOW, red: ['stack-alone'],
    apply: (s) => replaceOnce(s, /stack = !isUnfolded\([^\n]*?\)\) && /, 'stack = ') },
  { id: 'sole-floor-written', group: 'fill', what: '填滿寬的人員欄位掛上之後才量、才寫最窄寬:每一份都重排一次(修前)', file: OVERFLOW, red: ['many-mounts'],
    apply: (s) => replaceOnce(s, / \|\| !hugWrapperOf\(slot\)\) return undefined[^\n]*/, ") return undefined\n  if (!hugWrapperOf(slot)) { wrapper.style.setProperty('--field-min', `min(var(--field-room), ${chromePx(wrapper, slot) + 24.5}px)`); return undefined }") }, // 差半 px:跟畫的時候給的一模一樣時瀏覽器不重排,看不出有沒有寫
  { id: 'fill-pushes-button', group: 'fill', what: '填滿寬的最窄寬沒扣掉旁邊不讓寬的按鈕,把那一排撐出去(修前)', file: HUG_ROOM, red: ['fill-beside'],
    apply: (s) => replaceOnce(s, /min\(var\(--field-room\)/, 'min(100% - 8px') },
  { id: 'fill-gap-unused', group: 'fill', what: '填滿寬、跟標題同排的多人欄位不用箭頭前的空隙,少露一兩個(修前)', file: OVERFLOW, red: ['fill-beside'],
    apply: (s) => replaceOnce(s, /canShare\(frame\) && shown\(squeezed\) > shown\(width\)/, 'false') },
  { id: 'fill-gap-clipped', group: 'fill', what: '用掉空隙的那一段被頭像那一格裁掉', file: OVERFLOW, red: ['fill-beside'],
    apply: (s) => replaceOnce(s, /squeeze \? 'visible' : ''/, "''") },
  { id: 'own-paint-heard', group: 'settles', what: '欄位自己畫出來的變動也當成外面變了,又叫大家重算,整頁凍住(修前)', file: HUG_ROOM, red: ['row-settles'],
    apply: (s) => replaceOnce(s, /target\.isConnected && !refits\.has\([^\n]* as Element\)/, 'target.isConnected') },
  // 只拿掉 `isConnected`、或只還原另外兩件都不凍;三件一起才凍,`isConnected` 留著就不凍(一批 366 次)
  { id: 'gone-node-heard', group: 'settles', what: '自己換掉、已經離開頁面的節點當成外面變了,又叫大家重算;加上旁邊讀到被壓窄的寬、先給差最少的,寬來回跳,整頁凍住(修前)', file: HUG_ROOM, red: ['row-settles'],
    apply: (s) => replaceOnce(replaceOnce(replaceOnce(s, /target\.isConnected && /, ''), /style\.cssText \+= `;flex:0 1 auto;.*?`; /, ''), /\(!even && px\[2\] && widths\[i\] === px\[0\] \? 0 : 1e4\) \+ /, '') },
  { id: 'beside-read-squeezed', group: 'later', what: '旁邊沒有標籤的欄位拿它現在(被壓窄)的寬當下限,答案跟著上一次變(修前)', file: HUG_ROOM, red: ['mixed-later', 'row-by-content'],
    apply: (s) => replaceOnce(s, /style\.cssText \+= `;flex:0 1 auto;.*?`; /, '') },
  { id: 'squeeze-by-ratio', group: 'later', what: '連最少的都放不下就直接照比例縮(修前),箭頭被擠出框', file: HUG_ROOM, red: ['squeeze-spare'],
    apply: (s) => replaceOnce(s, /squeeze = Math\.min\(1, /, 'squeeze = 0 * Math.min(1, ') },
  { id: 'squeeze-past-own', group: 'later', what: '擠空隙時不看欄位自己的內距與框(修前):只有「-」的欄位分到比它縮得到的還窄', file: HUG_ROOM, red: ['squeeze-spare'],
    apply: (s) => replaceOnce(s, /Math\.min\(px\[0\] - own, /, 'Math.min(Infinity, ') },
  { id: 'outer-unheard', group: 'later', what: '最外面那一排自己變寬,剩多寬看起來沒變就不重算(修前)', file: HUG_ROOM, red: ['mixed-later', 'column-wider'],
    apply: (s) => replaceOnce(s, /\[layoutBorderBox\(outer\)\.width, .*? : gridTemplateColumns\]/, '[layoutBorderBox(outer).width - needPx(outer)]') },
  { id: 'size-unheard', group: 'later', what: '旁邊的下拉換了尺寸,剩多寬讀到的是它被壓窄的寬,看不出來(修前)', file: HUG_ROOM, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /, needPx\(outer, 0\)\] :/, '] :') },
  { id: 'sole-size-unheard', group: 'later', what: '只有一個標籤的欄位換了尺寸,自己沒有重算(修前)', file: TAG_LIST, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, / \+ refit \+ size\n/, ' + refit\n') },
  { id: 'beside-field-unheard', group: 'later', what: '旁邊的下拉換了字,沒有人知道(修前)', file: HUG_ROOM, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /!refits\.has\((.*?)\?\.closest\('\[data-field-mode\]'\) as Element\)/, "!$1?.closest('.w-fit[data-field-mode]')") },
  { id: 'view-keeps-width', group: 'later', what: '唯讀換成檢視(沒有外框),寫死的寬沒拿掉(修前)', file: OVERFLOW, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /releaseStackClaim\(slot, frame\)/, "releaseStackClaim(slot, slot.closest('[data-field-mode]'))") },
  { id: 'beside-padding-ignored', group: 'later', what: '旁邊的東西當成縮得到 0,沒留它自己的內距與框:那一排凸出(修前)', file: HUG_ROOM, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /Math\.max\(ownPx\(el\), parseFloat/, 'Math.max(0, parseFloat') },
  { id: 'inner-rows-not-woken', group: 'later', what: '只叫醒同一小排的,另一小排裡的不知道(修前)', file: HUG_ROOM, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /of hugsIn\(top\)\) if/, 'of ([...(frame.parentElement?.children ?? [])] as HTMLElement[])) if') },
  { id: 'hidden-counted', group: 'later', what: '藏起來的欄位還替它留寬', file: HUG_ROOM, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, / && inFlow\(el\.parentElement!\)\.includes\(el\)/, '') },
  { id: 'want-clamped', group: 'later', what: '要多寬被當時那一排夾住:拉寬時旁邊拿到舊的數字,那一排凸出(修前)', file: HUG_ROOM, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /=== '100%' \? ';max-inline-size:none' : ''/, "=== '100%' ? '' : ''") },
  { id: 'open-not-redone', group: 'later', what: '剛打開時旁邊那一小排的最窄寬還沒寫就算完,畫之前沒有再算:多一則「沒送完」的頁面錯誤(修前)', file: HUG_ROOM, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /wakeRow\(frame, !was && .*\)\n/, 'wakeRow(frame)\n') },
  { id: 'row-max-ignored', group: 'later', what: '使用端在小排上寫的最大寬沒有先算,欄位撐出那一小排(修前)', file: HUG_ROOM, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /\[\.\.\.rows\.reverse\(\), top\]\n/, '[top]\n') },
  { id: 'row-width-while-folded', group: 'later', what: '旁邊都不會縮、或只是一行截短的字時,沒有先讓大家回到完整的寬就讀:整排的寬看內容時,讀到的是收著時的寬', file: HUG_ROOM, red: ['row-by-content'],
    apply: (s) => replaceOnce(s, /const held = fields\.map/, "const held = (rows[0] || inFlow(top).some((el) => !claims.has(el) && getComputedStyle(el).flexShrink !== '0' && (el.scrollWidth <= el.clientWidth || getComputedStyle(el).textOverflow !== 'ellipsis')) ? fields : []).map") },
  { id: 'layout-unread', group: 'typing', what: '通知一到就重算,最後一次算完沒有排版:瀏覽器拿舊的寬通知下一個,拖寬時多出「沒送完」的頁面錯誤(修前)', file: HUG_ROOM, red: ['drag-quiet', 'typing-quiet'],
    apply: (s) => replaceOnce(s, /if \(look\(\) !== seen\) fit\(\) \}\)/, 'fit(); refit() })') },
  { id: 'empty-keeps-face', group: 'people-tags', what: '還沒選人的照一個頭像留寬(修前):旁邊那一位的頭像被切掉', file: OVERFLOW, red: ['crush-order'],
    apply: (s) => replaceOnce(replaceOnce(s, /face \? AVATAR_STACK_AVATAR_PX\.md : parseFloat\(getComputedStyle\(slot\)\.fontSize\)/, 'AVATAR_STACK_AVATAR_PX.md'), /face \|\| 'text'/, 'face || true') },
  { id: 'crush-past-own', group: 'people-tags', what: '最後照比例縮時不看自己的內距與框(修前):縮不動的那一欄把整排撐出去', file: HUG_ROOM, red: ['crush-order'],
    apply: (s) => replaceOnce(s, /got\[i\] <= own\)/, 'got[i] < 0 * own)') },
  { id: 'people-wait-tags', group: 'people-tags', what: '有頭像時也先讓每一欄露一個:多人收到剩兩位', file: HUG_ROOM, red: ['people-beside-tags'],
    apply: (s) => replaceOnce(s, /\(!even && px\[2\]/, '(px[2]') },
  { id: 'turned-unheard', group: 'later', what: '掛上時外面還是直排,變成橫排之後沒有改看外面那一排:拉寬放不回來(修前)', file: HUG_ROOM, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /if \(row === top && deep === across\) return/, 'if (top) return') },
  { id: 'apart-not-woken', group: 'later', what: '自己分寬的那一小排登記了,外面那一排的欄位不知道(修前)', file: HUG_ROOM, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /while \(top && inRow\(top\.parentElement\)\)/, 'while (!frame)') },
  { id: 'apart-as-drawn', group: 'later', what: '旁邊那一小排自己分寬,讀它現在畫成多寬當下限:拖寬後跟重新打開不同(修前)', file: HUG_ROOM, red: ['mixed-later'],
    apply: (s) => replaceOnce(s, /inRow\(el\) && fieldsIn\(el\)\[0\]/, 'fieldsIn()[0]') },
  { id: 'leftover-lost', group: 'hug', what: '並排時放不下整步就把剩的寬丟掉,名字截短、旁邊空著', file: HUG_ROOM, red: ['hug-few'],
    apply: (s) => replaceOnce(s, /\n  give\(next, rest\)\n/, '\n') },
  { id: 'spare-not-counted', group: 'nest', what: '算放得下幾個時,沒算進擠的時候用得掉的空隙:明明放得下卻少露一個', file: HUG_ROOM, red: ['mixed-leftover'],
    apply: (s) => replaceOnce(s, /\(c \? width - spare : width\)/, 'width') },
  { id: 'nested-own-width', group: 'nest', what: '一排包在另一排裡:拿裡面那一排現在的寬當可用寬(修前),很空也收', file: HUG_ROOM, red: ['hug-nested'],
    apply: (s) => replaceOnce(s, /row = isNestedRow\(row\) \? row\.parentElement : null/, 'row = null') },
  { id: 'nested-row-crushed', group: 'nest', what: '一排包在另一排裡:裡面那一排照樣先被外面的標題壓窄(修前)', file: HUG_ROOM, red: ['hug-nested'],
    apply: (s) => replaceOnce(s, /\n    row\.style\.flexShrink = '0'\n/, '\n') },
  { id: 'nested-outer-unwatched', group: 'nest', what: '一排包在另一排裡:不看外面那幾排,空出來也不重算(修前)', file: HUG_ROOM, red: ['hug-nested'],
    apply: (s) => replaceOnce(s, /rowsAround\(hug\)\.flatMap/, 'rowsAround(hug).slice(-1).flatMap') },
  { id: 'sole-inside-unwatched', group: 'nest', what: '填滿寬、只有一個標籤:欄位裡後來多一個轉圈,最窄寬沒有重算(修前)', file: TAG_LIST, red: ['hug-nested'],
    apply: (s) => replaceOnce(s, / \+ refit \+ size\n/, ' + size\n') },
  { id: 'tags-room-not-taken', group: 'tags', what: '欄位跟標題照比例一起壓窄(修前)', file: HUG_ROOM, red: ['tags-beside-title', 'tags-tight-row', 'tags-pair-tight'],
    apply: (s) => replaceOnce(s, /\n  const share = takeShare\(frame, measure, spare\)/, '\n  if (frame) return false\n  const share = takeShare(frame, measure, spare)') },
  { id: 'tags-arrow-not-counted', group: 'tags', what: '最少的寬沒算箭頭(唯讀 / 停用,修前)', file: TAG_LIST, red: ['tags-tight-row', 'tags-pair-tight'],
    apply: (s) => replaceOnce(s, / \+ besideTagsWidth\(container, list, gap, reserveEl\) \+ reserve/, ' + reserve') },
  { id: 'tags-sole-rigid', group: 'tags', what: '只有一個標籤時它不縮,把箭頭推出去(修前)', file: TAG_LIST, red: ['tags-tight-row'],
    apply: (s) => replaceOnce(s, /items\.length === 1 && !getReserveEl \? 'min-w-0' : 'shrink-0'/, "'shrink-0'") },
  { id: 'tags-sole-whole', group: 'tags', what: '只有一個標籤時要整個標籤的寬,標題讓過頭', file: HUG_ROOM, red: ['tags-tight-row'],
    apply: (s) => replaceOnce(s, /\[full - Math\.max\(0, text/, '[full - 0 * Math.max(0, text') },
  { id: 'tags-claim-kept', group: 'tags', what: '清空之後登記沒清掉,旁邊的還替它留寬', file: HUG_ROOM, red: ['tags-tight-row'],
    apply: (s) => replaceOnce(s, /if \(!claims\.delete\(frame\)\)/, 'if (!claims.has(frame))') },
  { id: 'wake-everyone', group: 'apart', what: '最外面那一排底下的欄位全部叫醒,隔著直排、不相干的也重量(修前)', file: HUG_ROOM, red: ['wake-own-row'],
    apply: (s) => replaceOnce(s, / && outerRow\(el\) === top/, '') },
  { id: 'unmeasured-woken', group: 'apart', what: '還沒量過的欄位也被旁邊叫醒(修前):藏著掛上之後才出現,「+N」疊到箭頭', file: HUG_ROOM, red: ['shown-later'],
    apply: (s) => replaceOnce(s, /claims\.has\(el\) && el\.getClientRects/, 'el.getClientRects') },
  { id: 'grid-columns-unread', group: 'later', what: '直排不量兄弟之後,格線的欄寬變了也不知道:左邊的字變短,標籤放不回來', file: HUG_ROOM, red: ['grid-label'],
    apply: (s) => replaceOnce(s, /: gridTemplateColumns\]/, ": '']") },
  { id: 'grid-unwatched', group: 'later', what: '格線裡旁邊的字變短,沒有看著它:欄寬變了也沒人叫醒(修前)', file: HUG_ROOM, red: ['grid-label'],
    apply: (s) => replaceOnce(s, /inRow\(row\) \|\| \/grid\|contents\/\.test\(getComputedStyle\(row\)\.display\) \?/, 'inRow(row) ?') },
  { id: 'contents-unmeasured', group: 'later', what: '直排不量兄弟,連格線裡包 `display: contents` 的一列也不量:那一層讀不到欄寬,左邊的字變短,標籤放不回來', file: HUG_ROOM, red: ['grid-label'],
    apply: (s) => replaceOnce(s, / \|\| display === 'contents'/, '') },
  { id: 'row-not-woken', group: 'hug', what: '旁邊那個要的寬變了,沒有叫醒這一個重算:兩個的寬對不起來', file: HUG_ROOM, red: ['hug-few'],
    apply: (s) => replaceOnce(s, / && outerRow\(el\) === top\) refits/, ' && !el) refits') },
  { id: 'font-unheard', group: 'font', what: '字型載完沒有重算(修前):收著的標籤變寬變窄沒有人知道', file: HUG_ROOM, red: ['late-font'],
    apply: (s) => replaceOnce(s, /onFontsLoaded\(fit\)/, '() => {}') },
  { id: 'woken-want-missed', group: 'font', what: '叫醒的那一輪裡有人要的寬也變了,沒有再走一輪(修前):先算的那個照舊的寬分,兩個加起來超過整排', file: HUG_ROOM, red: ['late-font'],
    apply: (s) => replaceOnce(s, /if \(missed && !last\)/, 'if (false)') },
  { id: 'tags-one-each', group: 'tags', what: '一欄多露幾個、另一欄整個空著(修前):先給差最少的,不管誰還沒露', file: HUG_ROOM, red: ['tags-pair-tight'],
    apply: (s) => replaceOnce(s, /\(!even && px\[2\] && widths\[i\] === px\[0\] \? 0 : 1e4\) \+ /, '') },
  { id: 'tags-pair-not-lent', group: 'tags', what: '還沒露標籤的欄位,空隙不借給旁邊那個(修前)', file: HUG_ROOM, red: ['tags-pair-tight'],
    apply: (s) => replaceOnce(s, /wants\[k\]\.even \|\| widths\[k\] > wants\[k\]\.px\[0\]/, 'true') },
  { id: 'tags-digit-total', group: 'tags', what: '「+N」一律照「+總數」的寬算(修前)', file: TAG_LIST, red: ['tags-pair-tight'],
    apply: (s) => replaceOnce(s, /\(c && gap\) \+ plusWidth\(n\)/, '(c && gap) + plusWidth(totalCount)') },
  { id: 'tags-title-no-floor', group: 'tags', what: '標題沒有下限,一路讓到 0', file: HUG_ROOM, red: ['tags-beside-title', 'tags-tight-row'],
    apply: (s) => replaceOnce(s, /TITLE_FLOOR_PX = 160/, 'TITLE_FLOOR_PX = 0') },
  { id: 'tags-beside-unwatched', group: 'tags', what: '同排多一個或少一個東西時沒有重算', file: HUG_ROOM, red: ['tags-beside-later'],
    apply: (s) => replaceOnce(s, /observer\.observe\(row \?\? .*\)/, '') },
  { id: 'late-slot-unwatched', group: 'late', what: '只看整個欄位的寬、不看頭像那一格,多了轉圈也不重算(修前)', file: 'components/PeoplePicker/people-picker.tsx', red: ['late-fill', 'late-hug'],
    apply: (s) => replaceOnce(replaceOnce(s, /watchStackRoom\(slot,/, 'watchStackRoom(root,'), / \$\{loading\} \$\{clearable\}`/, '`') },
  { id: 'late-loading-unmeasured', group: 'late', what: '多了轉圈或清除鈕沒有重新分寬(修前):同排的兩個人員欄位停在換之前的寬', file: 'components/PeoplePicker/people-picker.tsx', red: ['late-hug'],
    apply: (s) => replaceOnce(s, / \$\{loading\} \$\{clearable\}`/, '`') },
  { id: 'late-chrome-once', group: 'late', what: '依內容寬時不算欄位裡同排的東西(後來多了轉圈也不讓)', file: OVERFLOW, red: ['late-hug'],
    apply: (s) => replaceOnce(s, /layoutContentInlineSize\(container\) - chromePx\(wrapper, slot\)\)/, 'layoutContentInlineSize(container) - chromePx(wrapper, slot) + besideSlotPx(wrapper, slot))') },
  { id: 'count-ignores-room', group: 'hug', what: '畫幾顆只看整排、不看欄位分到多寬(修前):頭像被切', file: OVERFLOW, red: ['hug-not-worse-than-167', 'hug-title-floor', 'hug-few'],
    apply: (s) => replaceOnce(s, /return \[circlesPx\(avatarPx, circles\)/, 'return [layoutContentInlineSize(container) - chrome') },
  { id: 'room-over-arrow', group: 'hug', what: '可以多畫 24px,壓在箭頭上', file: OVERFLOW, red: ['hug-not-worse-than-167'],
    apply: (s) => replaceOnce(s, /length > 1 \? 8 : 11/, 'length * 0 + 24') },
  { id: 'avatars-late', group: 'hug', what: '分到的寬變了,頭像個數等 React 下一次才畫(修前)', file: OVERFLOW, red: ['hug-beside-first-frame'],
    apply: (s) => replaceOnce(s, /\(\) => flushSync\(\(\) => goAll\(\[read\]\)\)/, '() => goAll([read])') },
  { id: 'slot-still-clips', group: 'hug', what: '編輯態那一格照舊裁切:最後那顆圓少一邊', file: OVERFLOW, red: ['hug-last-whole'],
    apply: (s) => replaceOnce(s, /slot\.style\.overflow = 'visible'/, '') },
  { id: 'title-no-floor', group: 'hug', what: '標題沒有下限,一路讓給頭像', file: HUG_ROOM, red: ['hug-not-worse-than-167', 'hug-title-floor'],
    apply: (s) => replaceOnce(s, /TITLE_FLOOR_PX = 160/, 'TITLE_FLOOR_PX = 0') },
  { id: 'title-never-past-floor', group: 'hug', what: '標題停在 160,箭頭被推出外框', file: HUG_ROOM, red: ['hug-not-worse-than-167', 'hug-title-floor', 'hug-few'],
    apply: (s) => replaceOnce(s, /if \(least > left\) \{\n[\s\S]*?\n  \}\n/, 'if (least > left) return wants.map(() => left / wants.length)\n') },
  { id: 'fold-one-short', group: 'hug', what: '該收的少收一顆', file: OVERFLOW, red: ['hug-not-worse-than-167'],
    apply: (s) => replaceOnce(s, /return Math\.max\(0, slots - 1\)/, 'return slots') },
  // `hug-later` 不會紅:整排的寬一變就一定重算(hug-room.ts `watchBeside` 三個寬分開比),分錯也是每次都錯成同一個樣子;那一段改回「只比剩多寬」再加上這一道,它就紅 28/99 格
  { id: 'beside-current-width', group: 'hug', what: '旁邊的下限拿它現在的寬,不是它最多能縮到多窄', file: HUG_ROOM, red: ['hug-not-worse-than-167', 'hug-title-floor', 'hug-few'],
    apply: (s) => replaceOnce(s, /return cs\.flexShrink === '0' \? layoutBorderBox\(el\)\.width : .*/, 'return layoutBorderBox(el).width') },
  { id: 'share-from-own-width', group: 'hug', what: '分寬時拿欄位自己現在的寬當起點:每重算一次就再窄一點', file: OVERFLOW, red: ['hug-not-worse-than-167', 'hug-title-floor', 'hug-few', 'hug-later'],
    apply: (s) => replaceOnce(s, /holdWidth\(wrapper\)\n    const share = (takeShare\(wrapper, .*\))\n/, 'const own = layoutBorderBox(wrapper).width\n    holdWidth(wrapper)\n    const share = Math.min(own, $1) - 1\n') },
  { id: 'share-never-settles', group: 'hug', what: '同樣的內容每次分到的寬不同,又把自己帶來的變動當成別人改的:放著也一直在變', file: HUG_ROOM, red: ['hug-pair-still', 'hug-not-worse-than-167', 'hug-title-floor', 'hug-few', 'hug-later', 'hug-beside-first-frame'],
    apply: (s) => `let flip = 0\n${replaceOnce(replaceOnce(s, /if \(look\(\) !== seen\) fit\(\)/, 'fit()'), /\n  return got\(frame\)\n/, '\n  return got(frame) - 15 * (flip = (flip + 1) % 3)\n')}` },
  { id: 'own-limits-wiped', group: 'hug', what: '固定的寬寫在 min-width / max-width 上:蓋掉、清掉使用端寫在同一個 style 上的(修前)', file: OVERFLOW, red: ['hug-own-limits'],
    apply: (s) => replaceOnce(s, /const holdWidth = [\s\S]*?\n\}\n/, 'const holdWidth = (wrapper: HTMLElement, width?: number) => { wrapper.style.minWidth = wrapper.style.maxWidth = width === undefined ? "" : width + "px" }\n') },
  { id: 'own-max-lifted', group: 'hug', what: '標籤欄位量自己要多寬時解除使用端的最大寬,分到的寬把它蓋掉(修前)', file: HUG_ROOM, red: ['hug-own-limits'],
    apply: (s) => replaceOnce(s, /`;flex:none;width:max-content\$\{.*?\}`/, "';flex:none;max-width:none;min-width:0;width:max-content'") },
  { id: 'few-keeps-floor', group: 'hug', what: '從 2 人以上變成 1 人,替「+N」留的寬下限還在(修前)', file: TAG_LIST, red: ['hug-few'],
    apply: (s) => replaceOnce(s, /visibleCountOverride !== undefined && totalCount > 1/, 'visibleCountOverride !== undefined') },
  { id: 'few-not-split', group: 'hug', what: '0 或 1 個人的欄位不跟同排的一起分寬(修前)', file: PICKER, red: ['hug-few'],
    apply: (s) => replaceOnce(s, /return soleStack\(root\)/, 'return undefined') },
]
/** 4 秒以上的列在 CI 要幾秒(job 160699017404 各趟的中位數,2026-12-26),只給分片排時間用;加了慢的列就補一筆 */
const SOURCE_ROW_SECS = {
  'fields-beside-title': 44, 'mixed-later': 30, 'tags-tight-row': 25, 'hug-not-worse-than-167': 20, 'hug-later': 20, 'tags-beside-later': 16,
  'label-whole': 15, 'tags-fewer': 15, 'hug-own-limits': 15, 'hug-few': 12, 'remove-press': 4,
}
const runSource = (selftestMode, shard) => runSourceRows({ name: 'people-picker', harness: SOURCE_HARNESS, rows: SOURCE_ROWS, mutants: SOURCE_MUTANTS, selftest: selftestMode, shard, secs: SOURCE_ROW_SECS })

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  const selftestMode = process.argv.includes('--selftest')
  const sourceOnly = process.argv.includes('--source') // 只跑原始碼段(不需要 storybook 建置)
  const shard = shardFromArgs()
  if (shard && !selftestMode) { console.error('✗ --shard 只能跟 --selftest 一起用(判定只有一趟,不分片)'); process.exit(2) }
  const once = !shard || shard.k === 0 // 只做一次的都在第 0 片
  const tableOk = !selftestMode || sourceOnly || !once || selftest()
  const sourceExit = await runSource(selftestMode, shard)
  // --selftest 含一趟完整判定:原始碼段的基準在 runSource 裡跑過了,接著跑 storybook 那一段
  if (sourceOnly || sourceExit || !tableOk || !once) process.exit(tableOk && !sourceExit ? 0 : 1)
  try {
    const m = await measure()
    if (m === null) process.exit(0) // launchBrowserOrSkip 已印 SKIPPED-ENV / INSTRUMENT-FAIL 判定
    for (const id of MEASURED_CASES) {
      const c = m.clean.cases[id]
      console.log(`  ${id.padEnd(15)} 頭像 ${c.found ? `${c.geom.dx}, ${c.geom.dy} / ${c.geom.w}×${c.geom.h}` : '-'}  移除鈕 ${c.removes ?? '-'}  × 位置 ${c.hit ?? '-'}`)
    }
    for (const p of m.clean.pairs) console.log(`  ${p.subject} vs ${p.reference}:差異像素 ${p.diffPixels ?? (p.sizeMismatch ? '截圖大小不同' : '-')}`)
    const clean = judge(m.clean)
    const control = judge(m.control)
    const missing = controlRedEnough(control)
    const instrument = [...clean.instrument, ...control.instrument.map((s) => `(對照組)${s}`)]
    if (missing.length) instrument.push(`對照組(放回修前的 ×)沒紅在:${missing.join(', ')} —— 這支閘的綠燈是零證據`)
    if (instrument.length) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:\n  ${instrument.join('\n  ')}`); process.exit(1) }
    if (clean.failures.length) { console.error('❌ people-picker-sole-person-parity FAIL:\n  ' + clean.failures.map((f) => f.message).join('\n  ')); process.exit(1) }
    console.log(`✅ people-picker-sole-person-parity PASS(三對都沒有 ×、與基準逐像素相同;儀器對照看得到堆疊的 ×;對照組放回 × 三格都紅在 ${control.failures.length} 條)`)
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); process.exit(1) }
    throw error
  }
}
