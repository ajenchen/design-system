#!/usr/bin/env node
// @font-independent: 標題用固定寬的盒子、不靠文字撐寬;標籤與名字的寬每一格都當場量,欄寬一段一段掃,判的是露幾個、有沒有凸出、離圖示多遠;字寬是小數那一列沒量到就報錯,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#E. 共享 SSOT 「互動:滑過 / 聚焦頭像只出名片,**不出移除 ×**」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#邊界案例 「**`people` 清單變動(async fetch 後更新)**:已選 value 顯示不依賴 `people` 查找 — display 路徑直接渲染 value 自帶資料;edit 路徑回查 `people` 與 `suggestions`(兩邊都有 `id` 比 `id`,否則比姓名),查不到就用值自己帶的資料(頭像加名字;沒有照片用姓名縮寫),不報錯(`people-picker-helpers.ts#indexPeople`)。在名單裡出現過的人照 `id` 記住:選了他之後,清單清空、換成別人或換成同名的另一位,欄位都是他本人的名字與頭像。同一位的名字在值與名單(或記住的)不同時,欄位、表單與移除播報照值,值沒寫的頭像等用名單的補;選單那一列照名單、照樣打勾,點它就換成名單那一筆。選單選項即時跟隨 props 重渲。」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#邊界案例 「**同名的人**:名單裡有兩位以上同名時,每一位都要給 `PersonData.id`,才選得到、也才標得出已選的是哪一位;沒給 `id` 的同名項目無法分辨(比姓名,取第一位)。只有同名的那幾位改用 `id` 當選項的識別值,`name` 表單送出的也是它;其他人照舊是姓名。」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#邊界案例 「欄位分到多寬就畫幾顆,其餘收進 `+N`;頭像與 `+N` 不切半,可以用掉箭頭前那段空隙,不壓到後面的圖示」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Count badge 實作 「**右邊那一項(頭像或 `+N`)同時挖同一個圓,底與字一起挖**,× 四周的縫一樣寬」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#頭像堆疊(疊在一起時) 「× 顯示時,右邊那一項(頭像或 `+N`)的底與字一起讓出 × 與 2px 的縫」
 * @implements packages/design-system/src/components/OverflowIndicator/overflow-indicator.spec.md#底色與 circle 形狀在頭像堆疊裡 「**底讓左邊那顆頭像的縫與它的移除 ×,字只讓移除 ×**」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#頭像堆疊(疊在一起時) 「**只讓 ×、不讓左邊那顆的縫**」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#D. 多人 length≥2 trigger SSOT(avatar stack 視覺) 「那顆的移除 × 現身,跟自己與右邊那一項之間都留縫」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#單行溢出 「照自己分到的寬收,不看旁邊放了什麼」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#寬度軸(width: fill / hug) 「一排怎麼分寬由使用端決定,欄位只保證給它多寬就完整顯示多少」
 * @implements packages/design-system/src/components/HoverCard/hover-card.spec.md#邊界案例 / 空值 「**沒打開過**:連卡片的元件都不建」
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
 *   --selftest: 先過判定表(純函式),再開瀏覽器跑一趟完整判定與突變(見下面「用法」)。判定表:正確形狀必綠;修前形狀(有移除鈕 / × 位置是按鈕 / 像素不同 / 頭像位置不同)各自必紅;
 *         缺量測、儀器對照沒看到 × 必判儀器失效;對照組判定(controlRedEnough)缺任何一族必判沒紅。
 * 用法:node scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs [--static=<storybook-static dir>] [--selftest [--shard=<k>/<n>]]
 *   `--lanes=<n>`:原始碼段各列與各突變分給幾個瀏覽器同時量(預設 = 共用值的兩倍;夜間指定 2)。
 *   `--selftest` 已含一趟完整判定,不必再跑一次判定模式。`--shard=<k>/<n>`(CI matrix 用):第 0 片 = 判定表 + 整趟判定(原始碼段、storybook 那一段)+ 分到的突變,其他片只跑分到的突變(怎麼分:`scripts/lib/ds-source-rows.mjs` sourceMutantShards)。
 *   原始碼段(2026-12-22;DS 原始碼打包進空白頁,`scripts/lib/ds-source-rows.mjs`,不需要 storybook 建置;`--source` 只跑這段):
 *         同名、id 不同的人點到誰產品就收到誰、只有那一列打勾;已選的人不在名單時,欄位是頭像加名字、移除播報是名字(名單裡有同名的別人也一樣,不是編號);
 *         從搜尋結果選過的人,之後清單清空、換成別人、換成同名的另一位再清空,欄位都是他本人的名字與照片(單選、頭像堆疊、標籤);同一位的名字在值與名單(在用、清掉或換掉)不同時,欄位、表單與移除播報照值,沒帶的照片用名單的,選單那一列照名單並打勾;頭像堆疊的「+N」不超出欄位(容器有內距 / 同排有標籤 / 固定寬)
 *         (people-picker.spec.md「邊界案例」);移除 × 出現時,× 跟右邊那顆頭像或「+N」之間也露出底(avatar.spec.md「編輯態人員標籤的移除 ×」);平常「+N」的字一個像素都不少(同檔「頭像堆疊」表「哪一層讓」)。
 *         標籤與多人欄位(填滿寬、寫死寬;不收依內容寬,BL-1297),旁邊有標題、按鈕或別的欄位(BL-1270、BL-1277、BL-1356):分到多少就完整露多少 —— 標籤、頭像、「+N」不切半、不壓到箭頭;
 *         「+N」右邊空不到再露一個;露幾個不回頭改寬,所以中途改內容、改寬、藏著掛上,都跟重新打開相同。
 *         欄位自己不設最窄寬(同 0.1.0-beta.167;要標題先縮,在標題上寫 `flex-1 min-w-40`):分到的比「+N」加箭頭還窄的格不算,格數印在那一列。
 *         多人欄位的外層比它寬(同排有別的東西、兩欄格線、外層有內距)時,用得到箭頭前的空隙(沒有箭頭 = 右內距,到外框內緣為止);剛好佔滿外層時不借,寫死寬、填滿寬都一樣,外層的捲軸不算;要收「+N」時只算自己那一格。都跟 0.1.0-beta.167 一樣(BL-1297)。
 *         寫死寬的多人欄位,只有外層變寬、變窄、藏起來再打開時,露幾位跟直接用那個寬打開相同(BL-1452)。
 *         多人欄位旁邊的標題會折行時,藏著掛上再打開也收到 0 次「ResizeObserver loop」錯誤:欄位收窄讓標題少折一行,外層只有高變(BL-1450)。
 *         選項清單、選單開著時外層變窄變寬(含過場動畫、晚一點才開始的過場、滑過才出現的按鈕):同一格跟著欄位、觸發鈕的寬,頁面收到 0 次「ResizeObserver loop」錯誤(BL-1450)。
 *         跟標題、按鈕、別的欄位同排:那一排不凸出;小排沒寫 min-w-0 時至少露一個再收「+N」;檢視的 3 位、檢視的一個標籤不被旁邊壓光;很窄、只剩「+N」時它整個看得到(BL-1297)。標題照規格寫最小寬、小排寫 min-w-0 時,下拉與多人、標籤的箭頭都在框裡(BL-1350、BL-1381)。
 *         只有一個標籤、欄位窄時,先用掉右邊的空隙才截字;檢視沒有外框也沒有箭頭,不超出自己那一格;標籤樣式下拉的檢視也是,寬由內容決定的外層裡照樣是整個字的寬(BL-1356)。
 *         表格格子裡、填滿寬單獨放、跟別的東西同排:多人與標籤露的個數逐格不比 0.1.0-beta.167 少(BL-1297)。
 *         剛打開的第一張畫面就是收好的樣子;使用端自己在外框寫的最小、最大寬照它(BL-1350)。
 *         移除 × 滑過換一階、按住再深一階(color.spec.md「現有配對一覽」反相底上的透明子元素)。
 *         標籤與多人欄位在欄位內搜尋打字、整排拖寬、一次變寬變窄很多,或藏著掛上之後才出現,頁面收到 0 次「ResizeObserver loop」錯誤(lib/hug-room.ts;BL-1375)。
 *         多人欄位在欄位內搜尋打字:放得下時頭像都在,打再長欄位都是那個寬;還露著頭像時字沒被切掉(BL-1408)。
 *         窄的時候,標籤樣式下拉的提示字與唯讀的時間只有一行(BL-1378)。
 *         標籤欄位原地換模式、換尺寸:每個零件的位置跟一開始就那樣相同,0 次「ResizeObserver loop」錯誤(BL-1431)。
 *         頭像的名片沒打開過時不掛內容,滑過去照樣打開、移開照樣收掉;多人欄位全部放得下時一起拖寬,一次樣式都不讀(BL-1479)。
 *         開著、或藏著掛上再打開之後,整頁換字距或使用者調瀏覽器字級讓標籤自己變寬變窄:跟一開始就那樣打開相同(BL-1428),頁面收到 0 次「ResizeObserver loop」錯誤(BL-1429)。
 *         --selftest 逐一把根因還原成修前,必須剛好紅該紅的列;對照列恆綠。
 */
import { InstrumentError, REACT19_STRICT, replaceOnce, shardFromArgs, WAIT_CAP_MS } from '../../lib/ds-source-harness.mjs'
import { DEFAULT_BROWSER_LANES, lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'
import {
  INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, parkPointer, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError,
} from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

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
import { Button } from '@/design-system/components/Button/button'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Select } from '@/design-system/components/Select/select'
import { DescriptionItem, DescriptionList } from '@/design-system/components/DescriptionList/description-list'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { MultiPersonDisplay } from '@/design-system/components/PeoplePicker/person-display'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'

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
  'fill-roomy': () => box({ width: 600 }, stack()),
}
// 會縮的標題用固定寬的盒子、不靠文字撐寬:欄位分到多寬要看標題原本多寬,靠文字的話換一種字型數字就變
// 裡面放一塊一樣寬的內容:元件讀標題「原本多寬」時才讀得到(真的標題裡有字)
const cutBox = (minWidth: number, width = 560) => <span data-title className="min-w-0" style={{ width, minWidth, height: 20, overflow: 'hidden' }}><i key={width} style={{ display: 'block', width, height: 20 }} /></span>
// 欄位開好之後,裡面才多一個轉圈(或停用才出現的箭頭)。fresh = 整個重新掛上
const LATE: Record<string, (on: boolean, width: number) => any> = {
  'fill loading': (on) => ({ loading: on }), 'fixed loading': (on, width) => ({ loading: on, width }),
  'fill clearable': (on) => ({ clearable: on }), 'fill disabled': (on) => ({ mode: on ? 'disabled' : 'readonly' }),
}
// 先給 3 個人再變少,或一開始就這麼少
w.__few = (c: any, n: number, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="few">{box({ width: c.width, display: 'flex', alignItems: 'center', gap: 8 }, <>{c.title ? cutBox(0) : null}<PeoplePicker multiple width={c.own} mode={c.mode} showDisplayEndIcon people={TEAM} value={TEAM.slice(0, n)} onChange={() => {}} aria-label="審核人" />{c.button ? <span style={{ flex: 'none', width: 88, height: 20 }} /> : null}</>)}</div></TooltipProvider>)) }
w.__late = (kind: string, widths: number[], on: boolean, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="late">{widths.map((width) => <div key={width}>{box({ width }, stack(LATE[kind](on, width)))}</div>)}</div></TooltipProvider>)) }
// 標籤欄位(Combobox)填滿寬(或 own = 固定寬),跟標題、按鈕同一排;fresh = 整個重新掛上,不然就在原本那個上面改
const TAGS = [...TEAM, person('t-08', 'Ian Ma'), person('t-09', 'Jane Qi')].map((p) => ({ value: p.id, label: p.name }))
w.__tags = (c: any, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="tags">{box({ width: c.width ?? 400, display: 'flex', alignItems: 'center', gap: 8 }, <>{c.beside === 'long' ? <span data-title className="min-w-0 truncate">{'很長的標題'.repeat(c.words ?? 20)}</span> : null}{c.button ? <span data-button style={{ flex: 'none', width: 88, height: 20 }} /> : null}{(c.two ? [c.first ?? 2, c.n] : [c.n]).map((n: number, i: number) => <Combobox key={i} width={c.own ?? 'fill'} mode={c.mode as any} wrap={c.wrap} loading={c.loading} options={TAGS} value={TAGS.slice(0, n).map((o) => o.value)} onChange={() => {}} aria-label="標籤" />)}</>)}</div></TooltipProvider>)) }
// 並排兩個停用的標籤欄位,幾排一起畫
// 填滿寬、固定寬的標籤欄位,各種寬一次畫完
w.__fills = ['fill', 'fixed'].flatMap((fw) => [2, 3, 8].flatMap((n) => Array.from({ length: 24 }, (_, i) => ({ fw, n, width: 110 + i * 11 }))))
w.__fill = (mode: string, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="fill">{w.__fills.map((c: any, i: number) => <div key={i} data-fill style={{ width: c.width }}><Combobox width={c.fw === 'fill' ? 'fill' : c.width} mode={mode as any} options={TAGS} value={TAGS.slice(0, c.n).map((o) => o.value)} onChange={() => {}} aria-label="標籤" /></div>)}</div></TooltipProvider>)) }
// 只畫一種
// 一排包在另一排裡(裡面那一排沒有自己的寬,min-width: 0 是使用端自己寫的);nested = false 是直接放在那一排,拿來當標準。一次畫一整批
const inside = (node: React.ReactNode) => <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>{node}</div>
// 沒有標籤的欄位包在一排或兩排裡(rows)。每個欄位自己記著上一次的樣子:只換其中一個時,別的欄位不重畫
const stiff = (width?: number) => width ? <i data-stiff style={{ display: 'block', flexShrink: 0, width, height: 20 }} /> : null
// 旁邊的東西自己冒出來、不見、換樣子;欄位沒有跟著重畫(靜)、跟著重畫各一份
const Along = ({ width, size, n }: any) => <Combobox aria-label="標籤" width={width} size={size} options={TAGS} value={TAGS.slice(0, n).map((o) => o.value)} onChange={() => {}} />, Quiet = React.memo(Along)
w.__arrive = (width: number, beside: number, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="arrive">{['fill', 40, 160].flatMap((own) => ['sm', 'lg'].flatMap((size) => [1, 3].flatMap((n) => [Quiet, Along].map((Tags, i) => <div key={own + size + n + i} data-cell={own + ' ' + size + ' ' + n + ' 個' + (i ? '' : ' 靜')}>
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
w.__inline = (c: any, keep?: boolean) => { if (!keep) w.__n = (w.__n ?? 0) + 1; const field = { width: c.own ?? 'fill', searchIn: c.search ?? 'trigger', onChange: () => {} } as const
  flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="inline">{box({ width: c.width, display: 'flex', alignItems: 'center', gap: 8 }, <>{c.bare ? null : cutBox(0)}{c.tags === undefined ? null : <Combobox {...field} searchable clearable aria-label="標籤" options={TAGS} value={TAGS.slice(0, c.tags).map((o) => o.value)} />}{c.people === undefined ? null : <PeoplePicker {...field} multiple aria-label="審核人" people={TEAM} value={TEAM.slice(0, c.people)} />}{c.bare ? null : <Button className="shrink-0">建立議題</Button>}</>)}</div></TooltipProvider>)) }
// 一排裡幾種欄位混著放:標籤、多人、下拉、空的、填滿寬的輸入框。標籤的字長短不一;v = 選了哪幾個
const MIXED = ['急', '文件', '需要後端', 'Alice Chen', '很長很長的一個標籤名字', 'QA', '行動版 Safari', '法'].map((label, i) => ({ value: 'o' + i, label }))
const CROWD = ['Alice Chen', 'Bob Lin', 'Carol Wu', 'Dan Ho', 'Eve Su', 'Fay Kuo', 'Gus Yu', 'Hal Ma', 'Ivy Hsu', 'Jon Pan', 'Kay Tsai', 'Leo Fang'].map((name, i) => ({ id: 'c' + i, name }))
let wide: any = 'fill' // 標籤與多人欄位多寬:填滿,或寫死(每一排自己的 wide)
const Mixed = ([k, v, mode, loading, size, className]: any) => k === 'title' ? <span className="min-w-0 truncate px-4">供應商對帳與付款排程總表</span> : k === 'wrapped' ? <div className="min-w-0"><div className="truncate">第三季華東區供應商對帳與付款排程總表</div></div>
  : k === 'row' ? <div className={'flex items-center gap-2 ' + (size === '撐開不讓' ? 'flex-1' : 'min-w-0 ' + (size === '撐開' ? 'flex-1' : size ? 'max-w-[180px]' : ''))}>{v.map((f: any, i: number) => <React.Fragment key={i}>{Mixed([f[0], f[1], f[2] ?? mode, ...f.slice(3)])}</React.Fragment>)}</div>
  : k === 'snug' ? <div className="flex items-center gap-2">{v.map((f: any, i: number) => <React.Fragment key={i}>{Mixed([f[0], f[1], f[2] ?? mode])}</React.Fragment>)}</div>
  : k === 'label' ? <span style={{ whiteSpace: 'nowrap' }}>{v}</span> : k === 'folding' ? <span>第三季供應商對帳與付款排程總表</span>
  : k === 'heading' ? <span className="min-w-40 flex-1 truncate">供應商對帳與付款排程總表</span> /* 標題照規格寫 */
  : k === 'deep' ? [1, 2, 3, 4, 5, 6].reduce((x: any) => <div className="w-full">{x}</div>, Mixed([v[0], v[1], mode])) /* 真的頁面裡欄位、觸發鈕包得比浮層的內容深;包得淺時不會丟錯,量不到 */
  : k === 'menu' ? <DropdownMenu><DropdownMenuTrigger asChild><Button className="w-full">建立議題</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>空白議題</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  : k === 'button' ? <Button className="shrink-0">建立議題</Button> : k === 'input' ? <Input mode={mode} value="第三季" onChange={() => {}} aria-label="名稱" /> : k === 'select' ? <Select width="hug" size={size} mode={mode} options={MIXED} value={'o' + v} onChange={() => {}} aria-label="狀態" />
  : k === 'sized' ? <PeoplePicker multiple width={size} size={className} mode={mode} clearable={loading === '清除鈕'} loading={loading === true} people={TEAM} value={TEAM.slice(0, v)} onChange={() => {}} aria-label="審核人" />
  : k === 'cell' ? <div data-column-id="x" style={{ display: 'flex', flex: 'none', width: size }}>{Mixed([v[0], v[1], mode])}</div> /* 表格的一格:寬 = 欄寬 */
  : k === 'crowd' ? <PeoplePicker multiple width={wide} mode={mode} people={CROWD} value={CROWD.slice(0, v)} onChange={() => {}} aria-label="審核人" />
  : k === 'rigid' ? <span style={{ flex: 'none', width: v, height: 20 }} />
  : k === 'people' ? <PeoplePicker multiple width={wide} mode={mode} loading={loading} className={className} people={TEAM} value={TEAM.slice(0, v)} onChange={() => {}} aria-label="審核人" /> : <Combobox width={wide} size={size} mode={mode} className={className} options={MIXED} value={v.map((n: number) => 'o' + n)} onChange={() => {}} aria-label="標籤" />
// 原地換模式、換尺寸的標籤欄位:單獨放(檢視也畫箭頭),或跟一個多人欄位包在一小排、旁邊有標題
w.__swap = (mode: any, size: any, fresh: boolean, widths: number[], beside: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="swap">{widths.map((width) => { const tags = <Combobox multiple searchable searchIn="trigger" clearable showDisplayEndIcon size={size} mode={mode} options={TAGS} value={TAGS.slice(0, 5).map((o) => o.value)} onChange={() => {}} aria-label="標籤" />
  return <div key={width} data-swap={width} className="flex items-center gap-2" style={{ width }}>{beside ? <><span className="min-w-0 truncate">供應商對帳與付款排程總表</span><div className="flex min-w-0 items-center gap-2">{tags}<PeoplePicker multiple clearable width={124} size={size} mode={mode} people={TEAM} value={TEAM.slice(0, 1)} onChange={() => {}} aria-label="審核人" /></div></> : tags}</div> })}</div></TooltipProvider>)) }
// 標籤樣式下拉的檢視:寬寫死的外層(每一種寬)與寬由內容決定的外層 × 三個長短不一的標籤(最長的超過 160px)。描述清單的值那一格(dd)是元件自己畫的,記號(空的 <i>)放在它裡面,量的時候往外找;不在掛上之後才搬記號 —— 嚴格模式同一段會跑兩次
const VIEW_TAG = ['文件', '供應商資料待補齊', '供應商資料待補齊請重新上傳三份文件'].map((label, i) => ({ value: 'v' + i, label }))
const HELD: any = { '一塊': {}, '靠左的直排': { display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }, '格線': { display: 'grid', gridTemplateColumns: 'minmax(0,1fr)' }, '表格的一格': { display: 'flex' } }
const OWN: any = { '依內容寬': { width: 'fit-content' }, '最大內容寬': { width: 'max-content' }, '行內塊': { display: 'inline-block' }, '浮著': { position: 'absolute' } }
w.__viewTag = (widths: number[]) => { w.__n = (w.__n ?? 0) + 1; const tag = (i: number) => <Select display="tag" mode="view" options={VIEW_TAG} value={'v' + i} aria-label="狀態" />
  flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="view-tag" style={{ width: 640 }}>{VIEW_TAG.map((_, i) => <React.Fragment key={i}><div data-vt="夠寬" data-i={i} style={{ width: 600 }}>{tag(i)}</div>
    {Object.keys(HELD).flatMap((k) => widths.map((width) => <div key={k + width} data-vt={k + ' ' + width + 'px'} data-i={i} data-held="" style={{ width, ...HELD[k] }}>{tag(i)}</div>))}
    {widths.map((width) => <div key={'d' + width} style={{ width }}>{(['vertical', 'horizontal'] as const).map((way) => <DescriptionList key={way} orientation={way}><DescriptionItem label="狀態">{tag(i)}<i data-vt={(way === 'vertical' ? '直' : '橫') + '式描述清單 ' + width + 'px'} data-i={i} data-held="" /></DescriptionItem></DescriptionList>)}</div>)}
    {Object.keys(OWN).map((k) => <div key={k} className="relative flex flex-col items-start" style={{ width: 600, height: 40 }}><div data-vt={k} data-i={i} data-own="" style={OWN[k]}>{tag(i)}</div></div>)}</React.Fragment>)}</div></TooltipProvider>)) }
// 窄的時候只有一行:標籤樣式的下拉還沒選值、唯讀的時間
w.__lines = (widths: any) => { w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="lines">{widths.select.map((width: number) => <div key={'s' + width} data-cell={'下拉 ' + width}><Select display="tag" width={width} options={TAGS} value="" placeholder="請選擇一個處理狀態" onChange={() => {}} aria-label="狀態" /></div>)}{widths.time.map((width: number) => <div key={'t' + width} data-cell={'時間 ' + width}><TimePicker mode="readonly" width={width} locale="zh-TW" value="10:30" onChange={() => {}} aria-label="時間" /></div>)}</div></TooltipProvider>)) }
// 拖窄再拖寬:並排的水平表單、標題旁邊的小排,裡面的標籤與多人欄位填滿寬
const DRAGGED = ['並排水平', '小排兩欄', '小排人加標籤'].flatMap((how) => ['edit', 'readonly', 'view'].flatMap((mode) => [3, 8].map((n) => ({ how, mode, n }))))
const dragPeople = (mode: any, n: number, label = '審核人') => <PeoplePicker multiple mode={mode} people={TEAM} value={TEAM.slice(0, n)} onChange={() => {}} aria-label={label} />
const dragTags = (mode: any, n: number) => <Combobox mode={mode} options={TAGS} value={TAGS.slice(0, n).map((o) => o.value)} onChange={() => {}} aria-label="標籤" />
const dragField = (label: string, mode: any, field: React.ReactNode) => <Field orientation="horizontal" mode={mode}><FieldLabel>{label}</FieldLabel>{field}</Field>
w.__drag = (width: number, fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="drag">{DRAGGED.map(({ how, mode, n }) => <div key={how + mode + n} data-cell={how + ' ' + mode + ' ' + n + ' 個'}>{how === '並排水平'
  ? <div className="flex gap-4" style={{ width }}>{dragField('審核人', mode, dragPeople(mode, n))}{dragField('標籤', mode, dragTags(mode, 4))}</div>
  : <div className="flex items-center gap-2" style={{ width }}><span className="min-w-0 truncate">第三季供應商對帳與付款排程</span><div className="flex items-center gap-2">{dragPeople(mode, n)}{how === '小排兩欄' ? dragPeople(mode, 2, '負責人') : dragTags(mode, 3)}</div></div>}</div>)}</div></TooltipProvider>)) }
// 一次掛很多份人員欄位(0 或 1 位):直排,或每一份跟標題同一排
w.__many = (n: number, picked: number, titled: boolean, width = 600) => { w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}>{n ? <div data-case="many" style={{ width }}>{Array.from({ length: n }, (_, i) => <div key={i} style={titled ? { display: 'flex', alignItems: 'center', gap: 8 } : undefined}>{titled ? cutBox(0) : null}<PeoplePicker multiple people={TEAM} value={TEAM.slice(0, picked)} onChange={() => {}} aria-label="審核人" /></div>)}</div> : null}</TooltipProvider>)) }
w.__copies = (kind: 'pair' | 'loose' | 'narrow', n: number, width: number, picked = TEAM.length) => { w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="copies" style={{ width }}>{Array.from({ length: n }, (_, i) => kind === 'narrow' ? <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="min-w-0 truncate">春季官網改版</span><PeoplePicker multiple mode={(['readonly', 'disabled', 'readonly', 'disabled', 'readonly', 'edit'] as const)[i % 6]} width={[undefined, 160, 48][i % 3]} people={TEAM} value={TEAM.slice(0, picked)} onChange={() => {}} aria-label="審核人" />{i % 6 === 4 ? <Combobox multiple options={TAGS} value={TAGS.slice(0, 3).map((tag) => tag.value)} onChange={() => {}} aria-label="標籤" /> : i % 6 === 3 ? null : <Button className="shrink-0">匯出</Button>}</div> : kind === 'pair' ? <React.Fragment key={i}><MultiPersonDisplay measured value={TEAM} /><MultiPersonDisplay measured value={TEAM.slice(0, 6)} /></React.Fragment> : <div key={i} style={{ display: 'flex' }}><div style={{ display: 'flex', minWidth: 0 }}><PeoplePicker multiple people={TEAM} value={TEAM} onChange={() => {}} aria-label="審核人" /></div></div>)}</div></TooltipProvider>)) }
w.__mix = (cells: any[], fresh: boolean) => { if (fresh) w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="mix">{cells.map((c, i) => <React.Fragment key={i}>{box({ width: c.width, minHeight: 40 /* 比最大的欄位高:欄位換尺寸時整排不變高,不會順便叫醒 */, display: c.hide ? 'none' : c.grid ? 'grid' : 'flex', gridTemplateColumns: c.grid, padding: c.pad, flexDirection: c.column ? 'column' : 'row', alignItems: c.column ? 'stretch' : 'center', gap: 8 }, <>{(wide = c.wide ?? 'fill', null)}{c.f.map(([k, v, mode = c.mode, ...more]: any, j: number) => <React.Fragment key={j}>{Mixed([k, v, mode, ...more])}</React.Fragment>)}</>)}</React.Fragment>)}</div></TooltipProvider>)) }
// 每一種各自一排、同一頁一起畫(一種一種畫要一分鐘)
// 使用端自己寫外框的最小寬 180、最大寬 90(class;多人欄位停用、唯讀也收 style):單獨放、跟標題同排
w.__own = (cells: any[]) => { w.__n = (w.__n ?? 0) + 1; flushSync(() => root.render(<TooltipProvider key={w.__n}><div data-case="own">{cells.map((c, i) => {
  const min = c.kind === 'min', own = c.how === 'style' ? { style: min ? { minWidth: 180 } : { maxWidth: 90 } } : { className: min ? 'min-w-[180px]' : 'max-w-[90px]' }, picked = TEAM.slice(0, c.n)
  return <React.Fragment key={i}>{box(c.titled ? { width: 600, display: 'flex', alignItems: 'center', gap: 8 } : { width: min ? 120 : 600 }, <>{c.titled ? cutBox(0) : null}{c.field === 'people'
    ? <PeoplePicker multiple mode={c.mode} showDisplayEndIcon people={TEAM} value={picked} onChange={() => {}} aria-label="審核人" {...own} />
    : <Combobox mode={c.mode} options={TEAM.map((p) => ({ value: p.id, label: p.name }))} value={picked.map((p) => p.id)} onChange={() => {}} aria-label="標籤" {...own} />}</>)}</React.Fragment>
})}</div></TooltipProvider>)) }
CASES['late-inside'] = () => box({ width: 200 }, stack())
// 小排裡的欄位在小排就停、外面那個欄位守到最外層:量的時候互相讀得到。右邊那個只有自己重畫
// 旁邊自己換,標籤欄位用 memo 包著、不跟著重畫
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
/** 名單裡出現過「Alice Chen」(紅色照片)之後清掉或換掉,值換成同編號的「Alice Wang」:畫面與表單都是新名,值沒帶照片就用記住的,帶了就用值的 */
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

/** 欄位開好之後裡面才多出或少掉東西:看到的要跟一開始就那樣相同,而且「+N」不超出自己那一格、全部露時最後一顆不壓到後面的圖示、不壓到外框 */
const LATE_WIDTHS = [120, 140, 160, 180, 200, 220, 240]
const lateRow = (id, kinds, what) => ({ id, group: 'late', show: 'late-inside', what, run: async ({ page }) => {
  const { bad, changed, cells } = await page.evaluate(async ([kinds, widths]) => {
    const frame = () => new Promise((next) => requestAnimationFrame(next)), settle = async () => { for (let i = 0; i < 4; i++) await frame() }
    // 每一種寬各一排,一起畫
    const look = () => [...document.querySelectorAll('[data-case="late"] > *')].map((row) => {
      const field = row.querySelector('[data-field-mode]'), slot = [...field.children].find((e) => e.classList.contains('flex-1'))
      const visible = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
      const avatars = [...slot.querySelectorAll('[data-avatar-size]')].filter(visible), plus = [...slot.querySelectorAll('*')].filter((e) => !e.children.length && /^\+\d+$/.test(e.textContent.trim()) && visible(e)).map((e) => e.closest('[data-overflow-indicator]') ?? e)
      const right = Math.max(...[...avatars, ...plus].map((e) => e.getBoundingClientRect().right)), next = [...field.children].slice([...field.children].indexOf(slot) + 1).find(visible), edge = field.getBoundingClientRect().right - parseFloat(getComputedStyle(field).borderRightWidth)
      const over = right - (plus.length ? slot.getBoundingClientRect().right : next ? next.getBoundingClientRect().left : edge) // 收「+N」的不超出自己那一格;全部露的可以用掉後面圖示前的空隙,量到圖示的左邊;後面沒有圖示 = 可以伸進右內距,到外框內緣為止
      return { text: `${avatars.length} 顆${plus[0]?.textContent.trim() ?? ''}、欄位 ${Math.round(field.getBoundingClientRect().width)}`, over: Math.round(over * 10) / 10, past: over > (plus.length || next ? 0.5 : 0.01) }
    })
    const bad = []; let changed = 0, cells = 0
    for (const kind of kinds) {
      const fresh = {}
      for (const on of [true, false]) { window.__late(kind, widths, on, true); await settle(); fresh[on] = look().map((c) => c.text) }
      changed += widths.filter((_, i) => fresh[true][i] !== fresh[false][i]).length
      for (const on of [true, false]) { // 接著上一個(沒有的)那一次,不重新掛
        // 在動畫格裡改、這一格畫完就讀:先排的訊息在畫面更新之後、React 補畫之前輪到
        await new Promise((next) => requestAnimationFrame(() => { const { port1, port2 } = new MessageChannel(); port1.onmessage = next; port2.postMessage(0); window.__late(kind, widths, on, false) }))
        const first = look(); await settle()
        const frames = [first]
        for (let i = 0; i < 6; i++) { frames.push(look()); await frame() }
        widths.forEach((width, i) => {
          const seen = new Set(frames.map((now) => now[i].text)), now = frames.at(-1)[i]
          cells++
          if (seen.size !== 1 || now.text !== fresh[on][i] || now.past) bad.push(`${kind} ${width}px ${on ? '出現' : '不見'}:${[...seen].join(' ↔ ')}、超出 ${now.over}px,一開始就這樣是 ${fresh[on][i]}`)
        })
      }
    }
    window.__show('late-inside'); await frame()
    return { bad, changed, cells }
  }, [kinds, LATE_WIDTHS])
  if (changed < kinds.length) throw new InstrumentError(`${id}:多了東西也沒有少畫(${changed} 格不同),這幾種寬量不到`)
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 3).join(';')}` : `${cells} 格都跟一開始就那樣相同`]
} })

/** 標籤欄位開好之後才改:欄寬與標籤跟一開始就那樣相同。`steps` = [從, 到] */
const tagsLaterRow = (id, what, steps) => ({ id, group: 'tags', show: 'late-inside', what, run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async (steps) => {
    const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const look = () => { const f = document.querySelector('[data-case="tags"] [data-t="box"]').lastElementChild; return `${Math.round(f.getBoundingClientRect().width)}px「${f.innerText.replace(/\s+/g, ' ').trim()}」` }
    const say = (c) => [c.mode, c.own, c.beside, `${c.width ?? 400}`, `${c.n} 項`, c.button && '有按鈕', c.wrap && '換行', c.loading && '轉圈', c.words && `標題 ${c.words * 5} 字`].filter(Boolean).join(' ')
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
const TAG_PLACES = each([['mode', ['edit', 'readonly', 'disabled', 'view']], ['width', [120, 400]], ['own', ['fill', 160]]]).filter((c) => c.own === 'fill' || c.width === 400).concat(['edit', 'readonly', 'disabled'].map((mode) => ({ mode, width: 'max-content', own: 'fill' })))
const FEWER_STEPS = TAG_PLACES.flatMap((c) => [...[[3, 1], [8, 1], [8, 3], [5, 0], [1, 5]].map(([from, to]) => [{ ...c, n: from }, { ...c, n: to }]), [{ ...c, n: 8 }, { ...c, n: 8, wrap: true }]])

/** 標籤欄位旁邊有長標題:多寬由瀏覽器分,分到多少就完整露多少。欄位自己不設最窄寬(同 0.1.0-beta.167;要標題先縮,在標題上寫 `flex-1 min-w-40`),分到的比「+N」加箭頭還窄的不算 */
const tagsBesideRow = { id: 'tags-beside-title', group: 'tags', show: 'late-inside', what: '標籤欄位(Combobox)填滿寬、旁邊有長標題(一個或並排兩個),或寫死寬度:標籤與「+N」都沒壓到右邊的箭頭、箭頭沒被推出外框,看得到的加「+N」就是全部,「+N」右邊空不到再露一個(BL-1270、BL-1356、BL-1297)', run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, out = [], GAP = 4, BEFORE_ICON = 8
    const cases = [...[320, 420, 600, 800, 1000].flatMap((width) => [1, 3, 8].map((n) => ({ width, n }))), ...[420, 800].flatMap((width) => [[2, 1], [8, 3]].map(([first, n]) => ({ width, two: true, first, n }))), ...[90, 140, 200, 260, 320].flatMap((own) => [1, 3, 8].map((n) => ({ width: 600, own, n })))]
    const right = (e) => e.getBoundingClientRect().right, wide = (e) => e.getBoundingClientRect().width, shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const read = () => [...document.querySelectorAll('[data-case="tags"] [data-t="box"] > [data-field-mode]')].map((field) => {
      const tags = [...field.querySelectorAll('[data-tag-root]')].filter(shown), plus = [...field.querySelectorAll('[data-overflow-indicator]')].filter(shown), icons = [...field.querySelectorAll('svg')].filter((e) => shown(e) && !e.closest('[data-tag-root]')), { paddingLeft, paddingRight } = getComputedStyle(field)
      const icon = Math.min(...icons.map((e) => e.getBoundingClientRect().left))
      return { tags, plus, out: Math.max(0, ...icons.map((e) => right(e) - right(field))), wall: Math.min(right(field), icon), room: Math.min(right(field) - 1 - parseFloat(paddingRight), icon - BEFORE_ICON), left: 1 + parseFloat(paddingLeft), field }
    })
    for (const mode of ['edit', 'readonly', 'disabled']) {
      // 每個標籤全部露出來時多寬、一個標籤縮到底多寬、全部收起來的「+N」多寬
      window.__tags({ mode, width: 3000, n: 8 }, true); await settle(); const full = read()[0].tags.map(wide)
      window.__tags({ mode, width: 40, n: 1 }, true); await settle(); const least = wide(read()[0].tags[0])
      window.__tags({ mode, width: 40, n: 8 }, true); await settle(); const none = wide(read()[0].plus[0])
      for (const c of cases) {
        window.__tags({ mode, beside: c.own ? 'none' : 'long', ...c }, true); await settle()
        read().forEach(({ tags, plus, out: pushed, wall, room, left, field }, i) => {
          const n = c.two && i === 0 ? c.first : c.n, box = field.getBoundingClientRect()
          out.push({ at: `${mode} ${c.own ? `寫死 ${c.own}` : c.width}px ${c.two ? `${c.first} + ${c.n} 項的第 ${i + 1} 個` : `${c.n} 項`}`, tags: tags.length, n, hidden: Number(plus[0]?.textContent.trim().slice(1) ?? 0), over: Math.max(0, ...[...tags, ...plus].map((e) => right(e) - wall)), pushed,
            tight: room - box.left - left < (n === 1 ? least : none) - 0.5, spare: plus[0] ? room - right(plus[0]) - GAP - full[tags.length] : -1 })
        })
      }
    }
    window.__show('late-inside'); await settle()
    return out
  })
  const whole = seen.filter((c) => !c.tight)
  if (!whole.some((c) => c.hidden) || !whole.some((c) => c.tags > 1) || whole.length * 2 < seen.length) throw new InstrumentError('tags-beside-title:沒有一格收成「+N」、沒有一格露兩個以上,或太多格窄到放不下,量不到')
  const why = (c) => [c.tags + c.hidden !== c.n && `看到 ${c.tags} 個 +${c.hidden}`, !c.tight && c.over > 0.5 && `標籤或「+N」壓到右邊 ${c.over.toFixed(1)}px`, !c.tight && c.pushed > 0.5 && `箭頭被推出外框 ${c.pushed.toFixed(1)}px`, c.spare > 0.5 && `「+N」右邊再露一個還多 ${c.spare.toFixed(1)}px`].filter(Boolean)
  const bad = seen.filter((c) => why(c).length)
  return [bad.length === 0, bad.length ? `${bad.length}/${seen.length} 格:${bad.slice(0, 4).map((c) => `${c.at}:${why(c).join('、')}`).join(';')}` : `${seen.length} 格都對(其中 ${seen.length - whole.length} 格分到的比「+N」加箭頭還窄,只看數字)`]
} }

/** 同排有沒有標籤的欄位(下拉、空的、輸入框),之後才改其中一個的內容 */
const mixedLaterRow = { id: 'mixed-later', group: 'later', show: 'late-inside', what: '一排裡標籤、多人、下拉、空的、輸入框混著放,改其中一個的內容、藏起一個、縮窄或拉寬之後:每一個都跟一開始就那樣相同,欄位不超出自己那一小排、那一排不凸出(BL-1297)', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, rect = (e) => e.getBoundingClientRect(), shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const read = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => { const fields = [...box.children].filter(shown); return fields.map((f) => `${Math.round(rect(f).width)}px ${[...f.querySelectorAll('[data-tag-root], [data-avatar-size]')].filter(shown).length} 個`).join('、') })
    // 超出多少:欄位的右緣減自己那一小排的右緣、每個直屬孩子的右緣減整排的右緣,取最大
    const over = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => Math.max(0, ...[...box.querySelectorAll('[data-field-mode]')].filter(shown).map((f) => rect(f).right - rect(f.parentElement).right), ...[...box.children].filter(shown).map((f) => rect(f).right - rect(box).right)))
    // `past` = 最多可以超出幾 px,預設 1。左邊那一小排寫了 `min-w-0`,會被右邊壓到 0 寬,裡面的欄位縮到最小還是超出:
    // 只有多人 26 = 欄位最小寬;裝著標題 66 = 標題的內距 32 + 間距 8 + 26。0.1.0-beta.167 最多也是這兩個數,但這樣的寬度比較少;正確寫法是下面的「撐開不讓」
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
      ['三小排:輸入框、多人、輸入框,再加標題', ...Array(2).fill([['row', [['input']]], ['row', [['people', 8]]], ['row', [['input']]], ['title']]), { least: 140, room: 200 }], // 200 以下放不下,不判超出:0.1.0-beta.167 也超出,而且更多
      ['兩小排各一個,拉寬', ...Array(2).fill([['row', [['people', 5]]], ['row', [['tags', [1, 3, 5, 2, 6]]]]]), { was: 200 }],
      ['左邊一小排撐開、裝著標題與多人,右邊一小排標籤,拉寬', ...Array(2).fill([['row', [['title'], ['people', 8]], undefined, false, '撐開'], ['row', [['tags', [1, 3, 5, 2, 6]]]]]), { least: 280, was: 160, past: 66 }],
      ['左邊一小排撐開、不讓到比裡面窄,裝著標題與多人,右邊一小排標籤,拉寬', ...Array(2).fill([['row', [['title'], ['people', 8]], undefined, false, '撐開不讓'], ['row', [['tags', [1, 3, 5, 2, 6]]]]]), { least: 400, was: 240 }],
      ['直排變成橫排之後才拉寬,兩小排各一個', ...Array(2).fill([['title'], ['row', [['people', 8]]], ['row', [['tags', [1, 3, 5, 2, 6]]]]]), { least: 400, was: 240, turned: true }],
      ['左邊一小排撐開、只有多人 8→1,右邊一小排標籤', [['row', [['people', 8]], undefined, false, '撐開'], ['row', [['tags', [1, 3, 5, 2, 6]]]]], [['row', [['people', 1]], undefined, false, '撐開'], ['row', [['tags', [1, 3, 5, 2, 6]]]]], { least: 120, past: 26 }],
      ['左邊一小排撐開、不讓到比裡面窄,只有多人 8→1,右邊一小排標籤', [['row', [['people', 8]], undefined, false, '撐開不讓'], ['row', [['tags', [1, 3, 5, 2, 6]]]]], [['row', [['people', 1]], undefined, false, '撐開不讓'], ['row', [['tags', [1, 3, 5, 2, 6]]]]], { least: 200 }],
      ['空的 + 標籤 + 多人,縮窄', ...Array(2).fill([['tags', []], ['tags', [0, 5, 7, 1]], ['people', 5]]), { least: 160, was: 600 }],
      ['輸入框 + 多人 2→5 + 多人', [['input'], ['people', 2], ['people', 1]], [['input'], ['people', 5], ['people', 1]]],
      ['下拉換尺寸 + 標籤', [['select', 3, undefined, undefined, 'sm'], ['tags', [1, 2]]], [['select', 3, undefined, undefined, 'lg'], ['tags', [1, 2]]]],
      ['一個標籤換尺寸 + 標籤', [['tags', [4], undefined, undefined, 'sm'], ['tags', [1, 2]]], [['tags', [4], undefined, undefined, 'lg'], ['tags', [1, 2]]]],
      ['三個標籤欄位', [['tags', [7, 0, 1, 3, 2]], ['tags', [0, 1, 2, 3]], ['tags', [1, 4, 7, 3, 0]]], [['tags', [7, 0, 1, 3, 2]], ['tags', [0, 1, 2, 3]], ['tags', [0, 1, 2]]]],
    ]
    const list = changes.flatMap(([what, from, to, { least = 200, same = to, was, turned, past = 1, room = 0 } = {}]) => ['edit', 'disabled'].flatMap((mode, k) => Array.from({ length: 21 }, (_, i) => ({ what, from, to, same, was, turned, past, room, mode, wide: i % 3 === 2 ? 160 : 'fill', width: least + i * 16 + k * 8 })))), got = [], want = [], gotOver = [], wantOver = []
    // 剛打開的那幾格不該有「ResizeObserver 沒送完」的頁面錯誤(0.1.0-beta.167 沒有)
    let opening = false, unsent = 0; const count = (e) => { if (opening && /ResizeObserver loop/.test(e.message)) unsent++ }, open = async (f) => { opening = true; window.__mix(f, true); await settle(); opening = false }
    window.addEventListener('error', count)
    // 一批 60 排:一頁放太多排,每個欄位量寬都逼整頁重排
    for (let i = 0; i < list.length; i += 60) {
      const at = (key, column) => list.slice(i, i + 60).map((c) => ({ ...c, f: c[key], column: column && c.turned, width: key !== 'from' || !c.was ? c.width : c.was < 100 ? c.width + c.was : c.was })) // `was` = 原本多寬(小於 100 = 比現在寬多少)
      await open(at('from', true)); if (list.slice(i, i + 60).some((c) => c.turned)) { window.__mix(at('from'), false); await settle() } window.__mix(at('to'), false); await settle(); got.push(...read()); gotOver.push(...over())
      await open(at('same')); want.push(...read()); wantOver.push(...over())
    }
    const bad = list.flatMap((c, i) => (got[i] === want[i] ? [] : `${c.what} ${c.wide} ${c.mode} ${c.width}px:改過來 ${got[i]},一開始就這樣是 ${want[i]}`))
    for (const [how, all] of [['改過來', gotOver], ['一開始就這樣', wantOver]]) bad.push(...list.flatMap((c, i) => (c.width < c.room || all[i] <= (c.past > 1 ? c.past + 0.5 : 1) ? [] : `${c.what} ${c.wide} ${c.mode} ${c.width}px:${how}時超出自己那一小排 ${all[i].toFixed(1)}px(最多 ${c.past})`)))
    window.__show('late-inside'); await settle()
    window.removeEventListener('error', count)
    if (unsent) bad.push(`剛打開就有 ${unsent} 則「ResizeObserver 沒送完」的頁面錯誤`)
    return { bad, cells: list.length }
  })
  return [bad.length === 0, bad.length ? `${bad.length} 處(${cells} 格):${bad.slice(-1).concat(bad.slice(0, 3)).join(';')}` : `${cells} 格都相同,欄位都在自己那一小排裡`]
} }
/** 尺寸通知照觀察器建立的先後送:替欄位守最窄寬的排在標籤列前面時,標籤列接著改寬,前面看過的那一層就送不完 */
const jumpQuiet = async ({ page }) => {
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
  return [!loops.length, loops.length ? `一次變很多 ${loops.length} 次:${[...new Set(loops)].slice(0, 5).join('、')}` : `一次變很多 ${cells} 種 0 次`]
}
/** 打的字佔掉標籤的位,收成「+N」:等尺寸通知才重算,瀏覽器那一輪送不完,就往頁面丟一次錯誤 */
const typingQuiet = async ({ page }) => {
  const bad = [], still = [], cases = [[{ tags: 4 }, '四個標籤'], [{ tags: 1 }, '一個標籤'], [{ people: 1 }, '一個人'], [{ people: 0 }, '沒有人'], [{ tags: 4, people: 5 }, '標籤與多人'],
    // 外層的寬由內容決定:打的字讓整排變寬,等通知才重算就丟錯。幾個標籤配多寬是一格一格掃出來的,本機與 CI 的字型都會踩到
    ...[[1, 240], [2, 300], [2, 320], [3, 440]].map(([tags, width]) => [{ tags, width, bare: true, fit: true }, `${tags} 個標籤、外層照內容寬`])]
  for (const [{ fit, ...c }, name] of cases) {
    const width = c.width ?? 560
    await page.evaluate(async (c) => { window.__inline(c); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, { ...c, width })
    if (fit) await page.evaluate(async () => { const row = document.querySelector('[data-case="inline"] [data-field-mode]').parentElement; row.style.maxWidth = row.style.width; row.style.width = 'fit-content'; for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)) })
    await page.locator('[data-case="inline"] input').first().focus()
    await page.evaluate(() => { window.__loops = 0; window.__wide = new Set(); window.__hear = (e) => { if (/ResizeObserver loop/.test(e.message)) window.__loops++ }; window.addEventListener('error', window.__hear) })
    for (const key of [...'abcdefghijkl', ...Array(12).fill('Backspace')]) {
      await page.keyboard.press(key)
      await page.evaluate(async () => { for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(next)); window.__wide.add([...document.querySelectorAll('[data-case="inline"] :is([data-tag-root], [data-avatar-size])')].filter((el) => el.getBoundingClientRect().width > 1).length) })
    }
    const { loops, wide } = await page.evaluate(() => { window.removeEventListener('error', window.__hear); return { loops: window.__loops, wide: window.__wide.size } })
    if (wide < 2) still.push(name)
    if (loops) bad.push(`${name} ${width}px ${loops} 次`)
    await page.keyboard.press('Escape')
  }
  await page.evaluate(() => window.__show('late-inside'))
  if (still.length === cases.length) throw new InstrumentError('quiet:打字沒有讓任何一種收成「+N」,量不到')
  return [!bad.length, `打字 ${bad.join(';') || `${cases.length} 種 0 次`}`]
}

/** 瀏覽器輪到下一個觀察時才讀寬:標籤欄位在通知裡量完沒有當場排完版,同排的下一個就讀到量的時候撐開的寬 */
const dragQuiet = async ({ page }) => {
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
  if (wide < 3) throw new InstrumentError(`quiet:一路拖,第一個欄位只有 ${wide} 種寬`)
  return [!loops, `一路拖,兩種各 60 步 ${loops} 次`]
}

/** 打的字也佔欄位的寬:跟同排要寬時沒算它,旁邊明明有空位,頭像還是一顆一顆收掉。固定寬的每 2px 量一種:借了箭頭前的空隙而切到字的寬只有 3px 那麼一段,英文字在每台機器寬一點窄一點,隔得更開會整段跳過 */
const typingRoomRow = { id: 'typing-room', group: 'typing', show: 'late-inside', what: '多人欄位在欄位內搜尋,填滿寬、固定寬(標籤欄位也是):放得下時打再長頭像都在,放不下才收,那一排不凸出,打再長寬都不變。還露著頭像時,字沒被切掉', run: async ({ page }) => {
  const bad = [], looks = []
  for (const [c, roomy] of [[{ people: 5, width: 1100 }, true], [{ people: 5, width: 330 }, false], ...Array.from({ length: 16 }, (_, i) => 172 + i * 2).map((own) => [{ people: 5, width: 1100, own }, false]), [{ tags: 4, width: 1100, own: 200 }, false]]) {
    await page.evaluate(async (c) => { window.__inline(c); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, c)
    await page.locator('[data-case="inline"] input').first().focus()
    for (const text of ['', 'abcd', 'efgh', 'ijklmnop']) {
      if (text) await page.keyboard.type(text)
      looks.push({ roomy, own: c.own, ...await page.evaluate(async () => {
        for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(next))
        const field = document.querySelector('[data-case="inline"] [data-field-mode]'), row = field.parentElement
        const input = field.querySelector('input')
        return { text: input.value, wide: field.getBoundingClientRect().width, cut: input.scrollWidth - input.clientWidth, faces: [...field.querySelectorAll('[data-avatar-size]')].filter((el) => el.getBoundingClientRect().width > 1).length, out: row.scrollWidth - row.clientWidth }
      }) })
    }
    await page.keyboard.press('Escape')
  }
  await page.evaluate(() => window.__show('late-inside'))
  const wide = looks.filter((look) => look.roomy), tight = looks.filter((look) => !look.roomy)
  if (wide.at(-1).text.length !== 16 || !tight.some((look) => look.faces < 5)) throw new InstrumentError(`typing-room:字沒打進去,或窄的那一排全放得下(${looks.map((look) => look.text + ':' + look.faces).join('、')})`)
  for (const look of wide) if (look.faces !== 5 || Math.abs(look.wide - wide[0].wide) > 0.5) bad.push(`打「${look.text}」只剩 ${look.faces} 顆頭像、欄位 ${Math.round(look.wide)}px(沒打字時 ${Math.round(wide[0].wide)}px)`)
  for (const look of looks) if (look.own && look.wide > look.own + 0.5) bad.push(`固定 ${look.own}px 打「${look.text}」變成 ${Math.round(look.wide)}px`)
  for (const look of looks) if (look.faces && look.cut > 1) bad.push(`打「${look.text}」還露著 ${look.faces} 顆頭像,字被切掉 ${look.cut}px`)
  for (const look of tight) if (look.out > 1) bad.push(`窄的那一排打「${look.text}」凸出 ${look.out}px`)
  return [!bad.length, bad.join(';') || `${looks.length} 個樣子都對`]
} }

/** 欄位內搜尋打的字當場就算:聽的是掛上那時的搜尋框,換了位置要重掛 */
const searchMovedRow = { id: 'search-moved', group: 'typing', show: 'late-inside', what: '多人欄位開好之後才從清單裡搜尋換成欄位內搜尋,再打字:露幾個、字有沒有被切,跟一開始就是欄位內搜尋相同', run: async ({ page }) => {
  const at = { people: 6, width: 420 }, look = async (steps) => {
    for (const step of steps) await page.evaluate(async ([c, keep]) => { window.__inline(c, keep); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, step)
    await page.locator('[data-case="inline"] input').first().focus()
    await page.keyboard.type('abcdefghijklmnopqrst')
    const seen = await page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)); const field = document.querySelector('[data-case="inline"] [data-field-mode]'), input = field.querySelector('input'); return { faces: [...field.querySelectorAll('[data-avatar-size]')].filter((el) => el.getBoundingClientRect().width > 1).length, cut: input.scrollWidth - input.clientWidth, text: input.value.length } })
    await page.keyboard.press('Escape')
    return seen
  }
  const moved = await look([[{ ...at, search: 'menu' }, false], [at, true]]), fresh = await look([[at, false]])
  await page.evaluate(() => window.__show('late-inside'))
  if (fresh.text !== 20 || moved.text !== 20 || fresh.faces >= 6) throw new InstrumentError(`search-moved:字沒打進去,或打了字頭像還全放得下(${JSON.stringify({ moved, fresh })})`)
  const say = (c) => `${c.faces} 顆頭像、字切掉 ${c.cut}px`
  return [say(moved) === say(fresh), `換過來 ${say(moved)};一開始就是 ${say(fresh)}`]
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
  for (const kind of ['標籤', '多人']) for (const width of ['fill', 160]) { const error = await page.evaluate(([kind, width]) => window.__shadow(kind, width), [kind, width]); if (error) bad.push(`${kind} ${width}:${error}`) }
  return [!bad.length, bad.join(';') || '4 種都畫得出來']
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
const stackNoRoomRow = { id: 'stack-no-room', group: 'fill', show: 'late-inside', what: '唯讀、停用的多人欄位窄到頭像那一格完全沒有寬:同頁很多種混在一起、直接打開或拉窄,都全部收成「+N」,跟編輯中一樣,不把頭像畫到箭頭與按鈕上(BL-1297)', run: async ({ page }) => {
  const cases = [24, 60, 80, 110, 130].flatMap((width) => [2, 3, 8].flatMap((picked) => [width, 500].map((from) => ({ width, picked, from }))))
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
  const cdp = await page.context().newCDPSession(page), out = [], stuck = []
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
    if (folded >= all || again !== all) stuck.push(`${n} 份縮窄再放寬,畫出來的頭像 ${all} / ${folded} / ${again},沒有收成「+N」再放回來`)
    return { 寬敞掛上: wide, 很窄掛上: narrow, 收成一個加N: fold, 放寬回來: back }
  }
  for (const [titled, slim] of [[false, 130], [true, 260]]) {
    const few = await run(10, titled, slim), many = await run(50, titled, slim)
    for (const at of Object.keys(few)) out.push({ at: `${titled ? '旁邊有標題' : '直排'} ${at}`, few: few[at], many: many[at] })
  }
  await cdp.detach()
  await clear()
  await page.evaluate(async () => { window.__show('late-inside'); await new Promise((next) => requestAnimationFrame(next)) })
  if (stuck.length) return [false, stuck.join(';')]
  if (out.some((c) => c.few < 1)) throw new InstrumentError('many-stacks:排版次數讀到 0,量不到')
  // 使用端的開發模式(--react19-strict):React 把剛掛上的每一個各自收掉再跑一次 effect,掛上的次數一定隨份數變,改看每多一份多幾次。0.1.0-beta.167 是寬敞 1 次、很窄 7 次,這一版 1 次、2 次
  const extra = (c) => c.many - c.few, most = (c) => (REACT19_STRICT && c.at.endsWith('掛上') ? (c.at.includes('寬敞') ? 1 : 2) * 40 : 4), bad = out.filter((c) => extra(c) > most(c))
  return [bad.length === 0, (bad.length ? bad : out).map((c) => `${c.at}:10 份 ${c.few} 次、50 份 ${c.many} 次`).join(';')]
} }

/** 外層比它寬時,差箭頭前那幾 px 就能全露的全露,後面沒有圖示的可以伸進右內距、到外框內緣為止;剛好佔滿外層的不借,要收「+N」的只算自己那一格 */
const aloneRow = { id: 'people-fixed-alone', group: 'late', show: 'late-inside', what: '多人欄位的外層比它寬(寫死寬、跟別的東西同排、兩欄的格線、有左右內距):用掉後面圖示前的空隙(沒有圖示 = 右內距,到外框內緣為止)就露得完的全露;剛好佔滿外層(填滿寬單獨放、寫死寬跟外層同寬、只有一欄的格線):只用自己那一格。都跟 0.1.0-beta.167 一樣;不壓到圖示、不壓到外框,要收「+N」時不超出自己那一格、右邊空不到再露一位(BL-1297)', run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible', rect = (e) => e.getBoundingClientRect()
    const list = [['edit', false], ['edit', '清除鈕'], ['edit', true], ['disabled', false], ['readonly', false]].flatMap(([mode, more]) => [3, 5, 6, 7, 8].flatMap((n) => Array.from({ length: 31 }, (_, i) => ({ mode, more, n, w: 120 + i * 4 }))))
    const look = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => {
      const f = box.querySelector('[data-field-mode]'), slot = [...f.children].find((e) => e.classList.contains('flex-1')), faces = [...slot.querySelectorAll('[data-avatar-size]')].filter(shown), plus = [...slot.querySelectorAll('[data-overflow-indicator]')].filter(shown), last = Math.max(...[...faces, ...plus].map((e) => rect(e).right))
      const next = [...f.children].slice([...f.children].indexOf(slot) + 1).find(shown), edge = rect(f).right - parseFloat(getComputedStyle(f).borderRightWidth), end = next ? rect(next).left : edge
      return { faces: faces.length, plus: plus.length, own: last - rect(slot).right, pad: parseFloat(getComputedStyle(slot).paddingRight) || 0, next: !!next, over: last - end, room: end - rect(slot).left, inner: rect(slot).width - (parseFloat(getComputedStyle(slot).paddingRight) || 0), cut: getComputedStyle(slot).overflowX !== 'visible' ? last - rect(slot).right : 0, step: faces[1] ? rect(faces[1]).left - rect(faces[0]).left : 0, lead: Math.min(...[...faces, ...plus].map((e) => rect(e).left)) - rect(slot).left }
    })
    const out = []
    for (const [how, cell] of [['固定寬', (c) => ({ mode: c.mode, width: 600, f: [['sized', c.n, c.mode, c.more, c.w]] })], ['填滿寬', (c) => ({ mode: c.mode, width: c.w, f: [['sized', c.n, c.mode, c.more, 'fill']] })], ['同排填滿寬', (c) => ({ mode: c.mode, width: c.w + 48, f: [['rigid', 40], ['sized', c.n, c.mode, c.more, 'fill']] })], ['兩欄格線', (c) => ({ mode: c.mode, width: c.w + 48, grid: '40px minmax(0, 1fr)', f: [['rigid', 40], ['sized', c.n, c.mode, c.more, 'fill']] })], ['兩欄格線 那一列只有自己', (c) => ({ mode: c.mode, width: c.w + 48, grid: 'minmax(0, 1fr) 40px', f: [['rigid', 40], ['rigid', 40], ['sized', c.n, c.mode, c.more, 'fill']] })], ['一欄格線', (c) => ({ mode: c.mode, width: c.w, grid: 'minmax(0, 1fr)', f: [['rigid', 40], ['sized', c.n, c.mode, c.more, 'fill']] })], ['有內距的外層', (c) => ({ mode: c.mode, width: c.w + 24, pad: '0 12px', f: [['sized', c.n, c.mode, c.more, 'fill']] })], ['固定寬 外層同寬', (c) => ({ mode: c.mode, width: c.w, f: [['sized', c.n, c.mode, c.more, c.w]] })]]) {
      const some = how === '固定寬' || how === '填滿寬' ? list : list.filter((c) => !c.more && c.n % 2)
      window.__mix(some.map(cell), true); await settle(); look().forEach((x, i) => out.push({ how, ...some[i], ...x }))
    }
    window.__show('late-inside'); await settle()
    return out
  })
  if (new Set(seen.map((c) => c.faces)).size < 6) throw new InstrumentError('people-fixed-alone:寬窄不同,露的人數沒有跟著變,量不到')
  const step = Math.max(...seen.map((c) => c.step)), one = step + 0.5 // 多露一位要多寬
  // 從那一格的左緣算:全部露出來到哪裡、可以用到哪裡
  const alone = (c) => ['填滿寬', '一欄格線', '固定寬 外層同寬'].includes(c.how), all = (c) => c.lead + 24 + step * (c.n - 1), room = (c) => (alone(c) ? c.inner : c.room)
  const name = (c) => `${c.how} ${c.mode}${c.more === true ? ' 轉圈' : c.more ? ' 清除鈕' : ''} ${c.w}px ${c.n} 人`
  const bad = seen.flatMap((c) => [
    c.plus > 0 && c.own > 0.5 && `收了「+N」,超出自己那一格 ${c.own.toFixed(1)}px`, c.plus > 0 && -c.own - c.pad > one && `「+N」右邊空 ${(-c.own - c.pad).toFixed(1)}px,還放得下一位`, c.next ? c.over > 0.5 && `壓到後面的圖示 ${c.over.toFixed(1)}px` : c.over > 0.01 && `壓到外框 ${c.over.toFixed(1)}px`, c.cut > 0.5 && `最後一顆被裁掉 ${c.cut.toFixed(1)}px`,
    alone(c) && !c.plus && c.own + c.pad > 0.5 && `${c.how}卻借了 ${(c.own + c.pad).toFixed(1)}px 空隙(0.1.0-beta.167 不借)`,
    c.plus > 0 && all(c) <= room(c) + 0.01 && `全部放得下(要 ${all(c).toFixed(0)}px、有 ${room(c).toFixed(0)}px)卻收成 ${c.faces} 位`,
  ].filter(Boolean).map((why) => `${name(c)}:${why}`))
  // 外層比它寬的跟同一個寬的固定寬露一樣多;剛好佔滿外層的跟填滿寬單獨放一樣多
  for (const c of seen.filter((x) => x.how !== '固定寬' && x.how !== '填滿寬')) { const like = alone(c) ? '填滿寬' : '固定寬', same = seen.find((x) => x.how === like && x.mode === c.mode && x.more === c.more && x.w === c.w && x.n === c.n); if (c.faces !== same.faces) bad.push(`${name(c)} 露 ${c.faces} 位,同寬的${like}露 ${same.faces} 位`) }
  // 0.1.0-beta.167 量到的(固定寬)
  for (const [mode, more, w, n, faces] of [['edit', false, 160, 5, 5], ['disabled', false, 160, 5, 5], ['disabled', false, 200, 7, 7], ['readonly', false, 128, 5, 5], ['readonly', false, 152, 6, 6], ['edit', '清除鈕', 160, 6, 2]]) { const c = seen.find((x) => x.how === '固定寬' && x.mode === mode && x.more === more && x.w === w && x.n === n); if (c.faces !== faces) bad.push(`${name(c)} 露 ${c.faces} 位,0.1.0-beta.167 是 ${faces} 位`) }
  return [bad.length === 0, bad.length ? `${bad.length} 處(${seen.length} 格):${bad.slice(0, 4).join(';')}` : `${seen.length} 格都對`]
} }

/** 整排的寬看內容決定(自動寬的格線、兩欄並排、表格):量之前沒有先讓大家回到完整的寬,讀到的是收著時的寬,明明有空位卻收起來 */
const contentRowRow = { id: 'row-by-content', group: 'later', show: 'late-inside', what: '外層的寬看內容決定(兩欄並排、自動寬的格線),裡面是填滿寬的標籤或多人欄位:外面放得下時全部露出來,同頁有幾個都一樣,換過內容也一樣(BL-1297)', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, bad = [], all = [1, 3, 5, 2, 6, 7, 0, 4], tags = (n) => ['tags', all.slice(0, n)]
    const list = [...[1, 2, 3, 4, 8].map(tags), ...[2, 3, 5, 6, 7, 8].map((n) => ['people', n])].map((f) => [f]).flatMap((f) => ['edit', 'readonly', 'disabled'].map((mode) => ({ mode, width: 'auto', f })))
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
const fractionRow = { id: 'fraction-widths', group: 'typing', show: 'late-inside', what: '字寬是小數時(Mac),外層的寬由內容決定,分到的剛好放得下:多人欄位打每一個字頭像都在,標籤一個都不收', run: async ({ page }) => {
  const settle = () => page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) })
  const bad = [], wide = new Set()
  await page.evaluate(() => { document.documentElement.style.textRendering = 'geometricPrecision'; window.__inline({ people: 5, width: 'max-content', bare: true }) }); await settle()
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

/** 藏著掛上(沒打開的分頁、收起來的面板)、之後才出現,欄位沒有跟著重畫:那一刻量不到寬,出現之後要自己補 */
const hiddenRow = (id, name, kinds) => ({ id, group: 'hidden', show: 'late-inside', what: `${name}藏著掛上、之後才顯示,放在各種外層裡:多寬、露幾個都跟一開始就看得到相同`, run: async ({ page }) => {
  const { bad, cells, folded, whole } = await page.evaluate(async (kinds) => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const boxes = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')]
    const read = () => boxes().map((box) => [...box.querySelectorAll('[data-field-mode]')].map((f) => `${Math.round(f.getBoundingClientRect().width)}px ${[...f.querySelectorAll('[data-tag-root], [data-avatar-size]')].filter(shown).length} 個${[...f.querySelectorAll('[data-overflow-indicator]')].filter(shown).map((e) => ` ${e.textContent.trim()}`).join('')}`).join('、'))
    const outers = (f) => [['單獨', { f: [f] }], ['標題旁', { f: [['title'], f] }], ['標題旁再包一小排', { f: [['title'], ['row', [f]]] }], ['跟按鈕', { f: [f, ['button']] }], ['直排', { column: true, f: [f, ['button']] }], ['格線右邊', { grid: 'auto minmax(0, 1fr)', f: [['label', '供應商對帳'], f] }]]
    const list = kinds.flatMap((f) => outers(f).flatMap(([at, c]) => ['edit', 'readonly', 'disabled'].flatMap((mode) => [150, 260, 420, 900].flatMap((width) => ['fill', 160].map((wide) => ({ at, mode, width, wide, ...c })))))), bad = []
    let folded = 0, whole = 0
    for (let i = 0; i < list.length; i += 60) {
      const part = list.slice(i, i + 60)
      window.__mix(part, true); await settle(); const want = read()
      window.__mix(part.map((c) => ({ ...c, hide: true })), true); await settle()
      boxes().forEach((box, k) => { box.style.display = part[k].grid ? 'grid' : 'flex' }); await settle()
      read().forEach((got, k) => { const c = part[k]; if (want[k].includes('+')) folded++; else whole++; if (got !== want[k]) bad.push(`${c.at} ${c.wide} ${c.mode} ${c.width}px:${got},一開始就看得到是 ${want[k]}`) })
    }
    window.__show('late-inside'); await settle()
    return { bad, cells: list.length, folded, whole }
  }, kinds)
  if (!folded || !whole) throw new InstrumentError(`${id}:沒有一格收成「+N」,或沒有一格全部露出來,量不到`)
  return [!bad.length, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 3).join(';')}` : `${cells} 格都相同`]
} })

/** 整排 200px 起量:再窄是真的放不下(「+N」整個看得到,就會凸出)。
 *  一排裡的寬由瀏覽器分,元件只跟外層說「全部露出來多寬、最少要多寬」:說錯了,整排就凸出去,或明明有位卻只剩「+N」 */
const rowFitsRow = { id: 'row-fits', group: 'later', show: 'late-inside', what: '標籤、多人欄位(填滿寬)跟標題、不讓寬的按鈕、別的欄位放一排,直接放或包一小排:那一排不凸出、欄位不壓到旁邊的東西;小排沒寫 min-w-0 時,每個欄位至少露一個再收「+N」;標題照規格寫最小寬時,下拉與多人、標籤的箭頭都在框裡(BL-1297、BL-1350、BL-1381)', run: async ({ page }) => {
  const [bad, cells, folded] = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, rect = (e) => e.getBoundingClientRect(), shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const long = [1, 3, 5, 2, 6], many = [['標籤', ['tags', long]], ['多人', ['people', 8]]], small = (...f) => ['row', f], snug = (...f) => ['snug', f] // snug = 小排沒寫 min-w-0:瀏覽器照欄位說的「最少」留位
    const list = many.flatMap(([name, f]) => [['旁邊有標題', [['title'], f]], ['旁邊有按鈕', [f, ['button']]], ['標題加按鈕', [['title'], f, ['button']]], ['跟輸入框', [f, ['input']]], ['標題旁的小排', [['title'], small(f)]], ['標題旁的小排,兩個欄位', [['title'], small(f, ['people', 3])]], ['標題旁的小排(沒寫最窄)', [['title'], snug(f)]], ['標題旁的小排(沒寫最窄),兩個欄位', [['title'], snug(f, ['people', 3])]]].flatMap(([how, f]) => ['edit', 'readonly', 'disabled'].flatMap((mode) => (how.includes('沒寫最窄') ? [240, 300] : [200, 240, 300]).concat([360, 460, 600, 760]).map((width) => ({ at: `${name} ${how} ${mode} ${width}px`, small: how.includes('小排'), least: how.includes('沒寫最窄'), mode, width, f })))))
      // 照 field-controls.spec.md「寬度軸」寫:標題 flex-1 min-w-40、小排 min-w-0,箭頭都在框裡。小排放兩個欄位時整排從 320 起:280 時一個只分到 52,放不下內距加圖示,箭頭會出框 3–11px
      .concat([['下拉', [['select', 4]]], ['多人', [['people', 8]]], ['標籤', [['tags', long]]], ['下拉加多人', [['select', 4], ['people', 8]]], ['下拉加標籤', [['select', 0], ['tags', long]]], ['下拉加輸入框', [['select', 4], ['input']]]].flatMap(([name, f]) => ['edit', 'readonly', 'disabled'].flatMap((mode) => [280, 320, 360, 460, 600, 760].slice(f.length - 1).map((width) => ({ at: `標題照規格寫的小排,${name} ${mode} ${width}px`, small: true, arrow: true, mode, width, f: [['heading'], small(...f)] })))))
    window.__mix(list, true); await settle()
    let folded = 0
    const bad = [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].flatMap((box, i) => {
      const c = list[i], fields = [...box.querySelectorAll('[data-field-mode]')].filter(shown), title = ['title', 'heading'].includes(c.f[0][0]) ? box.firstElementChild : null, right = rect(box).right, why = []
      const out = Math.max(...[...box.querySelectorAll(':scope > *, [data-field-mode]')].map((e) => rect(e).right)) - right; if (out > 1 && (!c.least || c.width >= 360)) why.push(`那一排凸出 ${out.toFixed(0)}px`) // 小排沒寫 min-w-0 時,欄位最少留「最寬一個加『+N』」,360 以下放不下
      const each = [...box.querySelectorAll(':scope > *')].flatMap((e) => (e.matches('.flex:not([data-field-mode])') && c.small && e !== title ? [...e.children] : [e])); each.slice(1).forEach((e, k) => { const over = rect(each[k]).right - rect(e).left; if (over > 0.5) why.push(`壓到旁邊 ${over.toFixed(0)}px`) })
      for (const f of fields) {
        const arrow = [...f.querySelectorAll('svg')].filter((e) => shown(e) && !e.closest('[data-tag-root], [data-avatar-size]')).at(-1), out = arrow ? rect(arrow).right - rect(f).right + 1 : 0; if (c.arrow && out > 0.5) why.push(`箭頭出框 ${out.toFixed(0)}px`)
        const seen = [...f.querySelectorAll('[data-tag-root], [data-avatar-size]')].filter(shown).length, plus = [...f.querySelectorAll('[data-overflow-indicator]')].some(shown); if (plus) folded++
        if (c.least && plus && !seen) why.push('小排照欄位說的最少留位,卻一個都沒露、只剩「+N」')
      }
      return why.map((w) => `${c.at}:${w}`)
    })
    window.__show('late-inside'); await settle()
    return [bad, list.length, folded]
  })
  if (folded < 10) throw new InstrumentError(`row-fits:只有 ${folded} 格收成「+N」,量不到`)
  return [!bad.length, bad.length ? `${bad.length} 處(${cells} 格):${bad.slice(0, 4).join(';')}` : `${cells} 格都對`]
} }

/** 只剩「+N」時,放標籤的那一格換了模式也不變寬,尺寸通知叫不醒它。換尺寸一次只畫一排:同頁還有別排時,那一排的錯誤會被蓋掉 */
const swapRow = { id: 'swap-in-place', group: 'swap', show: 'late-inside', what: '標籤欄位原地換模式(唯讀、停用、檢視)、換尺寸:每個零件的位置跟一開始就那樣相同,頁面收到 0 次「ResizeObserver loop」錯誤(BL-1431)', run: async ({ page }) => {
  const { bad, cells, only } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)) }, seen = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible', boxes = () => [...document.querySelectorAll('[data-swap]')]
    const read = () => boxes().map((box) => [...box.querySelectorAll('[data-tag-root], [data-overflow-indicator], svg')].filter(seen).map((e) => { const r = e.getBoundingClientRect(), x = box.getBoundingClientRect().left; return `${e.matches('svg') ? '圖示' : e.matches('[data-tag-root]') ? '標籤' : e.textContent.trim()} ${Math.round(r.left - x)}–${Math.round(r.right - x)}` }).join('、'))
    const modes = ['readonly', 'disabled', 'view'], steps = (from, to, by) => Array.from({ length: (to - from) / by + 1 }, (_, i) => from + i * by), bad = []; let cells = 0, only = 0, loops = 0
    const hear = (e) => { if (/ResizeObserver loop/.test(e.message)) loops++ }; window.addEventListener('error', hear)
    const swap = async (from, to, widths, beside) => {
      window.__swap(...from, true, widths, beside); await settle(); loops = 0; window.__swap(...to, false, widths, beside); await settle(); const got = read(), late = loops, at = `${beside ? '一小排 ' : ''}${from.join(' ')} → ${to.join(' ')}`
      only += boxes().filter((box) => ![...box.querySelectorAll('[data-tag-root]')].some(seen)).length; cells += widths.length
      window.__swap(...to, true, widths, beside); await settle(); const want = read()
      if (late) bad.push(`${at} ${widths[0]}px 起:${late} 次「ResizeObserver loop」`)
      got.forEach((text, i) => { if (text !== want[i]) bad.push(`${at} ${widths[i]}px:換過來 ${text},一開始就這樣是 ${want[i]}`) })
    }
    for (const a of modes) for (const b of modes) if (a !== b) await swap([a, 'md'], [b, 'md'], steps(40, 400, 8), false)
    for (const width of steps(230, 390, 10)) { await swap(['edit', 'md'], ['edit', 'lg'], [width], true); await swap(['edit', 'lg'], ['edit', 'md'], [width], true) }
    window.removeEventListener('error', hear); window.__show('late-inside'); await settle()
    return { bad, cells, only }
  })
  if (only < 20) throw new InstrumentError(`swap-in-place:只有 ${only} 格只剩「+N」,量不到`)
  return [bad.length === 0, bad.length ? `${bad.length} 處(${cells} 格):${bad.slice(0, 4).join(';')}` : `${cells} 格都相同`]
} }

/**
 * 掛上之後標籤自己變寬變窄(整頁換字距、使用者調瀏覽器字級):元件沒有重畫,要靠標籤自己的尺寸通知。換密度不在這裡:標籤的寬不隨密度變。
 * 藏著掛上的(沒打開的分頁),那時量不到裡面有哪些標籤,打開之後要接著看
 */
const tagWidenRow = { id: 'tag-widen', group: 'widen', show: 'late-inside', what: '標籤欄位開著、或藏著掛上再打開之後,整頁換字距、調瀏覽器字級讓標籤自己變寬、再變窄(欄位沒有重畫):露幾個、「+N」與每個的位置都跟一開始就那樣打開相同(BL-1428)', run: async ({ page }) => {
  const { bad, cells, moved } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }, seen = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const boxes = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')]
    const read = () => boxes().map((box) => { const x = box.getBoundingClientRect().left; return [...box.querySelectorAll('[data-tag-root], [data-avatar-size], [data-overflow-indicator]')].filter(seen).map((e) => { const r = e.getBoundingClientRect(); return `${e.matches('[data-overflow-indicator]') ? e.textContent.trim() : e.matches('[data-tag-root]') ? '標籤' : '頭像'} ${Math.round(r.left - x)}–${Math.round(r.right - x)}` }).join('、') })
    const turns = { 字距: (on) => { document.body.style.letterSpacing = on ? '3px' : '' }, 字級: (on) => { document.documentElement.style.fontSize = on ? '20px' : '' } }
    const mixes = [[['tags', [1, 3, 5, 2, 6]]], [['title'], ['tags', [5, 0, 7, 1, 3]]], [['tags', [0, 7, 3, 6]], ['people', 5]], [['title'], ['row', [['tags', [1, 3, 5, 2, 6]]]]]]
    const list = mixes.flatMap((f) => ['edit', 'readonly', 'disabled', 'view'].flatMap((mode) => ['fill', 200].flatMap((wide) => Array.from({ length: 4 }, (_, i) => ({ mode, wide, width: 240 + i * 72, f }))))), bad = [], moved = {}
    for (const [kind, turn] of Object.entries(turns)) for (let i = 0; i < list.length; i += 64) {
      const part = list.slice(i, i + 64), to = async (on) => { turn(on); await settle(); return read() }, fresh = async (on) => { turn(on); window.__mix(part, true); await settle(); return read() }
      const same = (how, got, want) => got.forEach((x, k) => { const c = part[k]; if (x !== want[k]) bad.push(`${how} ${c.mode} ${c.wide} ${c.width}px ${JSON.stringify(c.f)}:${x},一開始就這樣是 ${want[k]}`) })
      const wide = await fresh(true), narrowed = await to(false), plain = await fresh(false), widened = await to(true)
      window.__mix(part.map((c) => ({ ...c, hide: true })), true); await settle(); boxes().forEach((box) => { box.style.display = 'flex' }); await settle() // 藏著掛上、變寬著打開
      const closedNarrowed = await to(false), closedWidened = await to(true)
      same(`${kind}變窄`, narrowed, plain); same(`${kind}變寬`, widened, wide); same(`藏著掛上再打開,${kind}變窄`, closedNarrowed, plain); same(`藏著掛上再打開,${kind}變寬`, closedWidened, wide)
      moved[kind] = (moved[kind] ?? 0) + wide.filter((x, k) => x !== plain[k]).length
    }
    turns.字距(false); turns.字級(false); window.__show('late-inside'); await settle()
    return { bad, cells: list.length, moved }
  })
  if (Object.values(moved).some((n) => n < cells / 2)) throw new InstrumentError(`tag-widen:${cells} 格裡,換了之後會變的太少(${JSON.stringify(moved)}),量不到`)
  return [!bad.length, bad.length ? `${bad.length} 處(${cells} 格):${bad.slice(0, 4).join(';')}` : `字距、字級各 ${cells} 格 × 開著、藏著再打開 × 變窄、變寬都相同`]
} }

/**
 * 只是變寬變窄、照樣全部放得下時,不重算也不重讀樣式(拖欄寬時每一步、每一列都讀,執行時間多一倍)。
 * 間隔、內外距真的會變的(換密度、主題、瀏覽器字級、欄位尺寸),就算跟變窄同一刻發生,也要跟一開始就那樣打開相同
 */
const peopleRestyledRow = { id: 'people-restyled', group: 'widen', show: 'late-inside', what: '多人欄位全部放得下時一起變窄:一次樣式都不讀;變窄的同一刻換密度、主題、瀏覽器字級、欄位尺寸:外框與每一顆的位置、高度都跟一開始就那樣打開相同', run: async ({ page }) => {
  const { bad, cells, moved, reads } = await page.evaluate(async () => {
    const root = document.documentElement, settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const boxes = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')]
    const read = () => boxes().map((box) => { const x = box.getBoundingClientRect().left; return [...box.querySelectorAll('[data-field-mode], [data-avatar-size], [data-overflow-indicator]')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').map((e) => { const r = e.getBoundingClientRect(); return `${e.matches('[data-field-mode]') ? '外框' : e.matches('[data-avatar-size]') ? '頭像' : '「+N」'} ${Math.round(r.left - x)}–${Math.round(r.right - x)} 高 ${Math.round(r.height)}` }).join('、') })
    const old = ['data-density', 'data-theme'].map((name) => [name, root.getAttribute(name)]), clear = () => { root.style.fontSize = ''; for (const [name, was] of old) was === null ? root.removeAttribute(name) : root.setAttribute(name, was) }
    const turns = { 密度: () => root.setAttribute('data-density', 'lg'), 主題: () => root.setAttribute('data-theme', 'dark'), 字級: () => { root.style.fontSize = '20px' }, 欄位尺寸: () => window.__mix(cells(640, 'sm'), false) }
    // 單獨填滿、跟標題同排、放在標題旁寬由內容決定的一小排(外框的寬 = 量到的寬)
    const cells = (width, size) => ['edit', 'readonly', 'disabled', 'view'].flatMap((mode) => [2, 4].flatMap((n) => { const one = ['sized', n, mode, false, 'fill', size]; return [[one], [['title'], one], [['title'], ['row', [one]]]].map((f) => ({ mode, width, f })) }))
    const list = cells(640)
    const narrow = (by) => boxes().forEach((box) => { box.style.width = `${640 - by}px` }), bad = [], moved = {}, plus = () => boxes().filter((box) => [...box.querySelectorAll('[data-overflow-indicator]')].some((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible')).length
    // 1. 只是變窄:一步一步拖,數讀了幾次樣式
    window.__mix(list, true); await settle()
    const real = window.getComputedStyle; let reads = 0
    window.getComputedStyle = function (...args) { reads++; return real.apply(window, args) }
    try { for (let by = 8; by <= 80; by += 8) { narrow(by); await settle() } } finally { window.getComputedStyle = real }
    if (plus()) bad.push(`${plus()} 格沒有全部放得下,量不到`)
    // 2. 變窄的同一刻換樣式
    const plain = read()
    for (const [kind, turn] of Object.entries(turns)) {
      window.__mix(list, true); await settle(); turn(); narrow(80); await settle(); const got = read()
      window.__mix(cells(560, kind === '欄位尺寸' ? 'sm' : undefined), true); await settle(); const want = read(); clear(); await settle()
      got.forEach((x, i) => { if (x !== want[i]) bad.push(`${kind} ${list[i].mode} ${JSON.stringify(list[i].f)}:${x},一開始就這樣是 ${want[i]}`) })
      moved[kind] = want.filter((x, i) => x !== plain[i]).length
    }
    window.__show('late-inside'); await settle()
    return { bad, cells: list.length, moved, reads }
  })
  if (moved.密度 < cells / 2 || moved.字級 < cells / 2 || moved.欄位尺寸 < cells / 2) throw new InstrumentError(`people-restyled:${cells} 格裡,換了之後會變的太少(${JSON.stringify(moved)}),量不到`)
  // 全部放得下就不必知道外層有沒有空隙、間隔與內外距多少:一次都不讀
  if (reads) bad.unshift(`${cells} 格一起拖 10 步,讀了 ${reads} 次樣式(該是 0 次)`)
  return [!bad.length, bad.length ? `${bad.length} 處:${bad.slice(0, 4).join(';')}` : `${cells} 格拖 10 步讀 ${reads} 次樣式;密度、主題、字級、欄位尺寸都相同(會變的 ${JSON.stringify(moved)})`]
} }

/** 沒打開過的名片不掛內容:一頁幾百顆頭像,每顆都掛一整套的話,打開那一頁要多花的時間比排版還多。開過一次之後照掛,收起動畫才播得完 */
const cardIdleRow = { id: 'card-idle', group: 'cards', show: 'late-inside', what: '頭像的名片沒打開過時一份內容都不掛;滑過去照樣打開,移開照樣收掉', run: async ({ page }) => {
  const held = () => page.evaluate(() => {
    const box = document.getElementById('root'), key = Object.keys(box).find((k) => k.startsWith('__reactContainer')); let held = 0
    const walk = (f) => { for (; f; f = f.sibling) { if (f.type?.displayName === 'MountedHoverCardContent') held++; walk(f.child) } }
    walk(box[key].stateNode.current.child); return { cards: box.querySelectorAll('[data-avatar-size]').length, held }
  })
  await page.evaluate(async () => { window.__mix([['sized', 2, 'edit', false, 'fill', 'md']].map((one) => ({ mode: 'edit', width: 640, f: [one] })), true); for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) })
  const idle = await held()
  if (!idle.cards) throw new InstrumentError('card-idle:找不到頭像')
  await page.mouse.move(1, 1); await page.hover('[data-case="mix"] [data-avatar-size]')
  const card = '[data-radix-popper-content-wrapper]', opened = await page.waitForSelector(card, { timeout: 5000 }).then(() => true, () => false), open = await held()
  await page.mouse.move(1, 1); const closed = await page.waitForSelector(card, { state: 'detached', timeout: 5000 }).then(() => true, () => false)
  await page.evaluate(() => window.__show('late-inside'))
  return [!idle.held && opened && open.held === 1 && closed, `${idle.cards} 顆頭像:沒打開過掛了 ${idle.held} 份;滑過去${opened ? `打開、掛 ${open.held} 份` : '沒有打開'};移開${closed ? '收掉' : '沒有收掉'}`]
} }

/** 開過任何浮層之後,React 也在 body 上聽;滑鼠從 body 的空白進到頭像,同一下進入會送兩次 */
const cardPassRow = { id: 'card-pass', group: 'cards', show: 'late-inside', what: '開過一張名片之後,滑鼠從頁面的空白(body)進到頭像又馬上離開:名片不打開;停著照樣打開,移開照樣收掉', run: async ({ page }) => {
  await page.evaluate(async () => { document.body.style.minHeight = '100vh'; window.__mix([['sized', 2, 'edit', false, 'fill', 'md']].map((one) => ({ mode: 'edit', width: 640, f: [one] })), true); for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) })
  const { width, height } = page.viewportSize(), blank = [width - 4, height - 4], card = '[data-radix-popper-content-wrapper]'
  if (!await page.evaluate(([x, y]) => document.elementFromPoint(x, y) === document.body, blank)) throw new InstrumentError('card-pass:右下角不是 body 的空白')
  const at = await page.locator('[data-case="mix"] [data-avatar-size]').first().boundingBox(), away = () => page.mouse.move(...blank), onto = () => page.mouse.move(at.x + 4, at.y + at.height / 2)
  const shown = () => page.waitForSelector(card, { timeout: 5000 }).then(() => true, () => false), gone = () => page.waitForSelector(card, { state: 'detached', timeout: 5000 }).then(() => true, () => false)
  await away(); await onto()
  if (!await shown()) throw new InstrumentError('card-pass:第一次滑過去沒有打開')
  await away(); await gone()
  await onto(); await away()
  // 打開的延遲 0.7 秒,等它兩倍多還沒出現就是不開
  const stray = await page.waitForSelector(card, { timeout: 1600 }).then(() => true, () => false)
  await onto(); const opened = await shown(); await away(); const closed = await gone()
  await page.evaluate(() => { document.body.style.minHeight = ''; window.__show('late-inside') })
  return [!stray && opened && closed, `進去就離開:${stray ? '名片自己打開' : '沒有打開'};停著${opened ? '打開' : '沒有打開'}、移開${closed ? '收掉' : '沒有收掉'}`]
} }

/** 收到的是裡面的標籤變寬,重算後收起、放回來的跟它一樣深:那一輪瀏覽器送不出去。最後一種把欄寬壓在「多 0.05px 就到頂」:這一格只變 0.05px,瀏覽器照樣通知(對照 widen-tolerant 看著) */
const widenQuietRow = { id: 'widen-quiet', group: 'widen', show: 'late-inside', what: '標籤、多人欄位打開之後字距變寬、再還原(字型晚到、使用者放大字距也是這條路):頁面收到 0 次「ResizeObserver loop」錯誤,看得到的跟一開始就那樣相同(BL-1429)', run: async ({ page }) => {
  const { loops, bad, cells } = await page.evaluate(async () => {
    const settle = async (n) => { for (let i = 0; i < n; i++) await new Promise((next) => requestAnimationFrame(next)) }; let loops = 0, listening = false
    const hear = (e) => { if (listening && /ResizeObserver loop/.test(e.message)) loops++ }; window.addEventListener('error', hear)
    const wide = (on) => { document.querySelector('[data-case="mix"]').style.letterSpacing = on ? '1.5px' : '' }
    const five = ['tags', [0, 1, 2, 3, 4]], four = ['tags', [0, 1, 2, 3]]
    const list = [...[260, 280, 300, 320, 340, 360, 380, 400, 420, 440].map((width) => [width, [five]]), ...[460, 500, 540, 580, 620].map((width) => [width, [four, ['tags', [4, 5, 6]]]]), ...[420, 500].map((width) => [width, [four, ['tags', [4]], ['tags', [5, 6]]]]), [420, [four, ['people', 5]]], [360, [['title'], five]]].map(([width, f]) => ({ mode: 'edit', width, f }))
    const read = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => [...box.querySelectorAll('[data-tag-root], [data-avatar-size], [data-overflow-indicator]')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').map((e) => { const r = e.getBoundingClientRect(); return [r.left - box.getBoundingClientRect().left, r.width].map(Math.round) }).join(' '))[0]
    const one = { mode: 'view', width: 900, f: [['row', [['tags', [0, 1, 2], 'view']]]] }
    window.__mix([one], true); await settle(2)
    list.push({ ...one, width: document.querySelector('[data-case="mix"] [data-overflow-host]').getBoundingClientRect().width + 0.05 })
    const bad = []
    for (const cell of list) {
      const name = `${cell.width.toFixed(0)}px ${JSON.stringify(cell.f)}`
      window.__mix([cell], true); await settle(2); const plain = read(); listening = true
      wide(true); await settle(3); const got = read()
      wide(false); await settle(3); const back = read(); listening = false
      wide(true); window.__mix([cell], true); wide(true); await settle(2); const want = read(); wide(false)
      if (got !== want) bad.push(`${name} 變寬:${got};一開始就那樣是 ${want}`); if (back !== plain) bad.push(`${name} 還原:${back};原本 ${plain}`)
    }
    window.removeEventListener('error', hear); window.__show('late-inside'); await settle(2)
    return { loops, bad, cells: list.length }
  })
  return [!loops && !bad.length, loops || bad.length ? `錯誤 ${loops} 次;不同 ${bad.length} 格 ${bad[0] ?? ''}` : `${cells} 格,變寬與還原都 0 次、都相同`]
} }

/** 很窄、只剩「+N」時它是唯一的資訊:那一格的最窄寬少算左右內距,就被裁一截 */
const plusWholeRow = { id: 'plus-whole', group: 'tags', show: 'late-inside', what: '標籤欄位很窄、只剩「+N」(唯讀、停用、檢視):外框放得下「+N」時整個看得到,不被裁一截、不跑到自己那一格外(BL-1297)', run: async ({ page }) => {
  const [bad, cells, only] = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible', rect = (e) => e.getBoundingClientRect()
    const tags = ['tags', [1, 3, 5]], list = [['readonly', [tags]], ['disabled', [tags]], ['view', [tags]], ['view', [['title'], tags]]].flatMap(([mode, f]) => Array.from({ length: 20 }, (_, i) => ({ mode, width: 36 + i * 4, f })))
    window.__mix(list, true); await settle(); let only = 0
    const bad = [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].flatMap((box, i) => {
      const plus = [...box.querySelectorAll('[data-overflow-indicator]')].find(shown), at = `${list[i].mode}${list[i].f.length > 1 ? ' 旁邊有標題' : ''} ${list[i].width}px`; if (!plus) return [`${at}:看不到「+N」`]
      if (list[i].width < rect(plus).width + 4) return [] // 外框(含左右框線)本來就放不下
      if (![...box.querySelectorAll('[data-tag-root]')].some(shown)) only++
      let cut = 0; for (let e = plus.parentElement; e !== box; e = e.parentElement) if (getComputedStyle(e).overflowX !== 'visible') cut = Math.max(cut, rect(plus).right - rect(e).right, rect(e).left - rect(plus).left)
      const own = plus.closest('[data-overflow-host]'), past = own ? rect(plus).right - rect(own).right : 0 // 檢視沒有外框:「+N」不跑到自己那一格外面,壓不到右邊的東西
      return cut > 0.5 ? [`${at}:「+N」被裁 ${cut.toFixed(1)}px`] : past > 0.5 ? [`${at}:「+N」跑到自己那一格外 ${past.toFixed(1)}px`] : []
    })
    window.__show('late-inside'); await settle()
    return [bad, list.length, only]
  })
  if (only < 20) throw new InstrumentError(`plus-whole:只有 ${only} 格只剩「+N」,量不到`)
  return [!bad.length, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 5).join(';')}` : `${cells} 格都整個看得到`]
} }

/** 使用端自己寫外框的最小、最大寬:收「+N」時不蓋掉(BL-1350) */
const ownLimitsRow = { id: 'own-limits', group: 'later', show: 'late-inside', what: '使用端自己寫外框的最小寬 180、最大寬 90(class;多人欄位停用、唯讀也量 style),單獨放、跟標題同排:照它的寬(BL-1350)', run: async ({ page }) => {
  const [bad, cells] = await page.evaluate(async () => {
    const cells = ['people', 'tags'].flatMap((field) => ['edit', 'readonly', 'disabled'].flatMap((mode) => ['class', 'style'].flatMap((how) => [false, true].flatMap((titled) => [['min', 0], ['min', 1], ['min', 2], ['max', 1], ['max', 5]].map(([kind, n]) => ({ field, mode, how, titled, kind, n }))))))
      .filter((c) => c.how === 'class' || (c.field === 'people' && c.mode !== 'edit')) // style 只有多人欄位的停用、唯讀收
    window.__own(cells); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next))
    const bad = [...document.querySelectorAll('[data-case="own"] > [data-t="box"]')].flatMap((box, i) => {
      const c = cells[i], width = box.querySelector('[data-field-mode]')?.getBoundingClientRect().width ?? NaN
      return (c.kind === 'min' ? width >= 179.5 : width > 20 && width <= 90.5) ? [] : [`${c.how} ${c.field} ${c.mode} ${c.titled ? '標題旁' : '單獨'} ${c.n} 個 ${c.kind === 'min' ? '最小 180' : '最大 90'} → ${Math.round(width)}px`]
    })
    window.__show('late-inside'); await new Promise((next) => requestAnimationFrame(next))
    return [bad, cells.length]
  })
  return [!bad.length, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 6).join(';')}` : `${cells} 格都照它`]
} }

/** 剛打開:第一張畫面就是收好的樣子,不先畫一格全部撐開或只有「+N」的 */
const firstPaintRow = { id: 'first-paint', group: 'later', show: 'late-inside', what: '標籤、多人欄位剛打開:畫出來的第一張就是最後的樣子(編輯、唯讀、停用、檢視,各種寬)', run: async ({ page }) => {
  const [bad, cells, folded] = await page.evaluate(async () => {
    const shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    const read = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => [...box.querySelectorAll('[data-tag-root], [data-avatar-size], [data-overflow-indicator]')].filter((e) => shown(e) && !e.closest('[data-overflow-measure]')).map((e) => (e.matches('[data-overflow-indicator]') ? e.textContent.trim() : Math.round(e.getBoundingClientRect().left))).join(' '))
    const list = [['tags', [1, 3, 5, 2, 6]], ['people', 8]].flatMap((f) => ['edit', 'readonly', 'disabled', 'view'].flatMap((mode) => [120, 200, 280, 700].map((width) => ({ mode, width, f: [f] }))))
    window.__show('late-inside'); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next))
    // 在動畫格裡掛上、這一格畫完就讀:先排的訊息在畫面更新之後才輪到
    await new Promise((next) => requestAnimationFrame(() => { const { port1, port2 } = new MessageChannel(); port1.onmessage = next; port2.postMessage(0); window.__mix(list, true) }))
    const first = read(); for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)); const last = read()
    window.__show('late-inside'); await new Promise((next) => requestAnimationFrame(next))
    return [first.flatMap((got, i) => (got === last[i] ? [] : `${list[i].f[0][0]} ${list[i].mode} ${list[i].width}px:先畫出 ${got},再變成 ${last[i]}`)), list.length, last.filter((look) => look.includes('+')).length]
  })
  if (folded < 8) throw new InstrumentError(`first-paint:只有 ${folded} 格收成「+N」,量不到`)
  return [!bad.length, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 3).join(';')}` : `${cells} 格的第一張就對`]
} }

/** 逐格比露幾個:寬從表格欄位來、填滿寬單獨放、跟別的東西同排。數字是 0.1.0-beta.167 量到的,一格一個(100 到 480px 每 20px;帶小數的 101.5 到 139.5px 每 2px);`-` 不比 = 它自己就壓到箭頭或凸出,或標籤換一種字型就會差一個 */
const AS_167 = {
  '多人 8 格子 view': '34568888888888888888',
  '多人 8 填滿寬 edit': '12334568888888888888',
  '多人 8 填滿寬 readonly': '23455688888888888888',
  '多人 8 填滿寬 disabled': '12334568888888888888',
  '多人 8 填滿寬 view': '34568888888888888888',
  '多人 8 同排 edit': '-------8888888888888',
  '多人 8 同排 readonly': '-----888888888888888',
  '多人 8 同排 disabled': '------88888888888888',
  '多人 8 同排 view': '34568888888888888888',
  '多人 8 帶小數 edit': '11111111222222222223',
  '多人 8 帶小數 readonly': '22222223333333333344',
  '多人 8 帶小數 disabled': '11111111222222222223',
  '多人 12 格子 view': '34567889accccccccccc',
  '多人 12 填滿寬 edit': '1233456789accccccccc',
  '多人 12 填滿寬 readonly': '234556789acccccccccc',
  '多人 12 填滿寬 disabled': '1233456789accccccccc',
  '多人 12 填滿寬 view': '34567889accccccccccc',
  '多人 12 同排 edit': '-----------ccccccccc',
  '多人 12 同排 readonly': '---------ccccccccccc',
  '多人 12 同排 disabled': '-----------ccccccccc',
  '多人 12 同排 view': '34567889accccccccccc',
  '標籤 8 格子 view': '1111-2-333-4444-5-6-',
  '標籤 8 填滿寬 edit': '00-11111-2-3333-4444',
  '標籤 8 填滿寬 readonly': '-1111-2-333-4444-5-6',
  '標籤 8 填滿寬 disabled': '0-1111-2-333-4444-5-',
  '標籤 8 填滿寬 view': '1111-2-333-4444-5-6-',
  '標籤 8 同排 edit': '00-11111-2-3333-4444',
  '標籤 8 同排 readonly': '-1111-2-333-4444-5-6',
  '標籤 8 同排 disabled': '0-1111-2-333-4444-5-',
  '標籤 8 同排 view': '1111-2-333-4444-5-6-',
}
const asManyRow = { id: 'as-many-as-167', group: 'as-167', show: 'late-inside', what: '多人 8、12 位與標籤 8 個,在表格格子裡、填滿寬單獨放、跟別的東西同排,100–480px,加上欄寬帶小數:露的個數不比 0.1.0-beta.167 少(BL-1297)', run: async ({ page }) => {
  const seen = await page.evaluate(async (keys) => {
    const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((next) => requestAnimationFrame(next)) }, shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible', out = {}
    const what = { '多人 8': ['crowd', 8], '多人 12': ['crowd', 12], '標籤 8': ['tags', [1, 3, 5, 2, 6, 0, 7, 4]] }
    const widthOf = (how, i) => (how === '帶小數' ? 101.5 + i * 2 : 100 + i * 20)
    const place = { 帶小數: (w, mode, f) => ({ mode, width: w, f: [f] }), 格子: (w, mode, f) => ({ mode, width: 900, f: [['cell', f, mode, undefined, w]] }), 填滿寬: (w, mode, f) => ({ mode, width: w, f: [f] }), 同排: (w, mode, f) => ({ mode, width: w + 48, f: [['rigid', 40], f] }) }
    for (let i = 0; i < keys.length; i += 5) {
      const part = keys.slice(i, i + 5), list = part.flatMap((key) => { const [kind, n, how, mode] = key.split(' '); return Array.from({ length: 20 }, (_, k) => place[how](widthOf(how, k), mode, what[`${kind} ${n}`])) })
      window.__mix(list, true); await settle()
      const counts = [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => [...box.querySelectorAll('[data-avatar-size], [data-tag-root]')].filter(shown).length)
      part.forEach((key, j) => { out[key] = counts.slice(j * 20, j * 20 + 20) })
    }
    window.__show('late-inside'); await settle()
    return out
  }, Object.keys(AS_167))
  const bad = [], compared = Object.entries(AS_167).reduce((n, [key, want]) => n + [...want].filter((digit, i) => {
    if (digit === '-') return false
    const need = parseInt(digit, 36), got = seen[key][i]; if (!(got >= need)) bad.push(`${key} ${key.includes('帶小數') ? 101.5 + i * 2 : 100 + i * 20}px 露 ${got} 個,0.1.0-beta.167 露 ${need} 個`)
    return true
  }).length, 0)
  if (new Set(Object.values(seen).flat()).size < 8) throw new InstrumentError('as-many-as-167:寬窄不同,露的個數沒有跟著變,量不到')
  return [!bad.length, bad.length ? `${bad.length}/${compared} 格:${bad.slice(0, 4).join(';')}` : `${compared} 格都不比它少`]
} }

/** 標籤樣式下拉的檢視沒有外框:放不下時跟著自己那一格縮、字變「…」,不超出;寬由內容決定的外層裡照樣是整個字的寬、最寬 160px */
const selectTagViewRow = { id: 'select-tag-view', group: 'later', show: 'late-inside', what: '標籤樣式下拉的檢視:那一格 20–200px、放不下時標籤用滿那一格並截字,不超出;寬由內容決定的外層照樣是整個字的寬、最寬 160px(BL-1356)', run: async ({ page }) => {
  const { bad, held, tight, own, full } = await page.evaluate(async () => {
    window.__viewTag(Array.from({ length: 19 }, (_, i) => 20 + i * 10)); for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next))
    const seen = [...document.querySelectorAll('[data-vt]')].map((el) => { const cell = el.closest('dd') ?? el, tag = cell.querySelector('[data-tag-root]'), text = tag.querySelector('[data-tag-text]'), box = cell.getBoundingClientRect(), t = tag.getBoundingClientRect()
      return { at: el.dataset.vt, i: +el.dataset.i, held: el.hasAttribute('data-held'), own: el.hasAttribute('data-own'), room: box.width, wide: t.width, past: Math.max(t.right - box.right, box.left - t.left), short: text.scrollWidth > text.clientWidth } })
    const full = seen.filter((x) => x.at === '夠寬').map((x) => x.wide), held = seen.filter((x) => x.held), own = seen.filter((x) => x.own)
    // 標籤自己的內距加框是 10px,再窄就縮不下去
    const wrong = (x) => x.own ? (Math.abs(x.room - full[x.i]) > 0.5 || Math.abs(x.wide - full[x.i]) > 0.5) && `外層 ${x.room.toFixed(1)}px、標籤 ${x.wide.toFixed(1)}px,應該都是 ${full[x.i].toFixed(1)}px`
      : x.room >= 10 && (x.past > 0.5 ? `超出 ${x.past.toFixed(1)}px` : Math.abs(x.wide - Math.min(full[x.i], x.room)) > 0.5 && `那一格 ${x.room.toFixed(1)}px,標籤 ${x.wide.toFixed(1)}px`) || (x.room < full[x.i] - 0.5 && !x.short && '放不下卻沒有截字')
    return { full, held: held.filter((x) => x.room >= 10).length, own: own.length, tight: held.filter((x) => x.room >= 10 && x.room < full[x.i] - 0.5).length, bad: [...(Math.abs(full[2] - 160) > 0.5 ? [`夠寬時第 3 個標籤 ${full[2].toFixed(1)}px,最寬應該是 160px`] : []), ...[...held, ...own].filter(wrong).map((x) => `${x.at} 第 ${x.i + 1} 個標籤:${wrong(x)}`)] }
  })
  if (held < 300 || own < 12 || tight < 50 || !(full[0] < full[1] && full[1] < 159 && full[2] > 159)) throw new InstrumentError(`select-tag-view:量到 ${held} 格、放不下的 ${tight} 格、依內容寬 ${own} 格,三個標籤夠寬時 ${full.map((x) => x.toFixed(1)).join('、')}px`)
  return [bad.length === 0, bad.length ? `${bad.length}/${held + own} 格:${bad.slice(0, 3).join(' | ')}` : `${held + own} 格都對,其中 ${tight} 格放不下`]
} }

/** 寫死寬的欄位自己不變、只有外層變寬變窄時,露幾位也要跟著變;只動外層的寬,不重畫欄位(拖拉面板、縮放視窗就是這樣) */
const outerOnlyRow = { id: 'people-outer-only', group: 'late', show: 'late-inside', what: '多人欄位寫死寬,只有外層變寬、變窄、藏起來再打開:露幾位跟直接用那個寬打開相同,頁面收到 0 次「ResizeObserver loop」錯誤(BL-1452)', run: async ({ page }) => {
  const { bad, cells, told, loops } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, list = ['edit', 'disabled', 'readonly'].flatMap((mode) => [3, 5].flatMap((n) => Array.from({ length: 24 }, (_, i) => ({ mode, n, w: 84 + i * 4 }))))
    const boxes = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')], read = () => boxes().map((box) => [...box.querySelectorAll('[data-avatar-size]')].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible').length)
    const draw = async (outer) => { window.__mix(list.map((c) => ({ mode: c.mode, width: outer ?? c.w, f: [['sized', c.n, c.mode, false, c.w]] })), true); await settle(); return read() }
    const drag = async (outer, hide) => { boxes().forEach((box, i) => { box.style.width = `${outer ?? list[i].w}px`; box.style.display = hide ? 'none' : 'flex' }); await settle() }
    let loops = 0; const onError = (e) => { if (/ResizeObserver/.test(e.message)) loops++ }; addEventListener('error', onError)
    const exact = await draw(), wide = await draw(600), bad = []
    const same = (how, want) => read().forEach((x, i) => { if (x !== want[i]) bad.push(`${how} ${list[i].mode} ${list[i].w}px ${list[i].n} 人:露 ${x} 位,直接打開 ${want[i]} 位`) })
    await drag(60); for (let w = 80; w <= 600; w += 20) await drag(w); same('拖窄再拖寬', wide)
    await drag(); same('從寬變剛好', exact); await drag(600); same('從剛好變寬', wide)
    await drag(); await drag(600, true); await drag(600); same('藏著時變寬再打開', wide)
    removeEventListener('error', onError); window.__show('late-inside'); await settle()
    return { bad, loops, cells: list.length * 4, told: ['edit', 'disabled', 'readonly'].map((mode) => list.filter((c, i) => c.mode === mode && exact[i] !== wide[i]).length) }
  })
  if (told.some((n) => n < 2)) return [false, `外層剛好佔滿與比較寬的時候露的一樣多:編輯、停用、唯讀各只有 ${told} 格不同,看不出有沒有跟著外層變`]
  return [bad.length === 0 && loops === 0, bad.length || loops ? `${bad.length}/${cells} 格:${bad.slice(0, 4).join(';')};迴圈錯誤 ${loops} 次` : `${cells} 格都相同,迴圈錯誤 0 次`]
} }

/** 只有一個標籤、欄位窄:先用掉離箭頭 4px 以外的空隙才截字,跟 0.1.0-beta.167 一樣露得完。檢視沒有外框也沒有箭頭,右邊沒有空隙可用:用滿自己那一格、不超出 */
const oneTagRoomRow = { id: 'one-tag-room', group: 'later', show: 'late-inside', what: '只有一個標籤的欄位,編輯寬 100–180px、唯讀與檢視 60–140px:截了字的,編輯離箭頭、唯讀離外框都不超過 4px,也不壓到;檢視用滿自己那一格、不超出(BL-1356)', run: async ({ page }) => {
  const { bad, cells, cut } = await page.evaluate(async () => {
    const list = ['edit', 'readonly', 'view'].flatMap((mode) => [0, 1, 2].flatMap((n) => Array.from({ length: 21 }, (_, i) => ({ mode, width: (mode === 'edit' ? 100 : 60) + i * 4, f: [['tags', [n], mode]] }))))
    window.__mix(list, true); for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next))
    const seen = [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box, i) => {
      const tag = box.querySelector('[data-tag-root]'), text = tag?.querySelector('[data-tag-text]')
      const arrow = [...box.querySelectorAll('svg')].filter((e) => !e.closest('[data-tag-root]') && e.getClientRects().length).map((e) => e.getBoundingClientRect().left)
      const bare = list[i].mode === 'view', end = bare ? box.getBoundingClientRect().right : arrow.length ? Math.min(...arrow) : box.querySelector('[data-field-mode]').getBoundingClientRect().right
      return text && { i, need: bare ? 0 : 4, short: text.scrollWidth > text.clientWidth, gap: end - tag.getBoundingClientRect().right }
    })
    return { cells: seen.filter(Boolean).length, cut: seen.filter((x) => x?.short).length, bad: seen.filter((x) => x && (x.gap < x.need - 0.5 || (x.short && x.gap > x.need + 0.5))).map((x) => `${list[x.i].mode} ${list[x.i].width}px 第 ${list[x.i].f[0][1][0] + 1} 個標籤:${x.short ? '截了字' : '沒截'}、右邊還有 ${x.gap.toFixed(1)}px`) }
  })
  if (cells < 189 || !cut) throw new InstrumentError(`one-tag-room:只量到 ${cells}/189 格、截了字的 ${cut} 格`)
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 3).join(' | ')}` : `${cells} 格都對,其中 ${cut} 格截了字`]
} }

/** 藏著量不到,出現後在尺寸通知裡才第一次量,量完寬又變:那一輪瀏覽器送不出去 */
const shownQuietRow = { id: 'shown-quiet', group: 'later', show: 'late-inside', what: '標籤、多人欄位藏著掛上之後才出現:頁面收到 0 次「ResizeObserver loop」錯誤,看得到的跟一開始就出現相同,之後改寬也是(BL-1297)', run: async ({ page }) => {
  const { loops, bad, cells } = await page.evaluate(async () => {
    const settle = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((next) => requestAnimationFrame(next)) }; let loops = 0, listening = false
    const hear = (e) => { if (listening && /ResizeObserver loop/.test(e.message)) loops++ }; window.addEventListener('error', hear)
    const mixes = [[['title'], ['row', [['tags', [0, 1, 2, 3, 4]]]]], [['title'], ['people', 6]], [['tags', [0, 1, 2, 3]], ['people', 5]], [['row', [['people', 6], ['tags', [1, 3, 5]]]], ['button']]]
    const list = mixes.flatMap((f) => ['edit', 'readonly', 'view'].flatMap((mode) => [240, 420, 640].map((width) => ({ mode, width, f }))))
    const read = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => [...box.querySelectorAll('[data-tag-root], [data-avatar-size], [data-overflow-indicator]')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.width].map(Math.round) }).join(' '))
    const slim = list.map((c) => ({ ...c, width: c.width - 60 }))
    window.__mix(slim, true); await settle(); const thin = read(); window.__mix(list, true); await settle(); const want = read(); listening = true
    for (const cell of list) { window.__mix([{ ...cell, hide: true }], true); await settle(1); window.__mix([cell], false); await settle(3) }
    window.__mix(list.map((c) => ({ ...c, hide: true })), true); await settle(); window.__mix(list, false); await settle(); const got = read(); window.__mix(slim, false); await settle(); const later = read()
    window.removeEventListener('error', hear); window.__show('late-inside'); await settle()
    return { loops, cells: list.length, bad: [[got, want, '出現'], [later, thin, '出現後再縮 60px']].flatMap(([a, b, how]) => a.flatMap((x, i) => (x === b[i] ? [] : [`${how} ${list[i].width}px ${list[i].mode} ${JSON.stringify(list[i].f)}:${x};一開始就那樣是 ${b[i]}`]))) }
  })
  return [!loops && !bad.length, loops || bad.length ? `錯誤 ${loops} 次;不同 ${bad.length} 格 ${bad[0] ?? ''}` : `${cells} 格,一格一格出現、一次全部出現,都 0 次、都相同`]
} }

/** 收窄之後同一排的標題少折一行:外層的寬沒變、只有高變,瀏覽器照樣要通知 */
const shownFoldingRow = { id: 'shown-folding', group: 'folding', show: 'late-inside', what: '多人欄位旁邊的標題會折行,藏著掛上之後才出現:頁面收到 0 次「ResizeObserver loop」錯誤(BL-1450)', run: async ({ page }) => {
  const { loops, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }; let loops = 0, listening = false
    const hear = (e) => { if (listening && /ResizeObserver loop/.test(e.message)) loops++ }; window.addEventListener('error', hear)
    const list = ['edit', 'disabled', 'readonly'].flatMap((mode) => Array.from({ length: 81 }, (_, i) => ({ mode, width: 200 + i * 4, grid: 'auto auto', f: [['folding'], ['people', 6]] })))
    window.__mix(list.map((c) => ({ ...c, hide: true })), true); await settle(); listening = true
    for (const box of document.querySelectorAll('[data-case="mix"] > [data-t="box"]')) box.style.display = 'grid' // 不重畫:重畫的話當場就算完,量不到
    await settle(); window.removeEventListener('error', hear); window.__show('late-inside'); await settle()
    return { loops, cells: list.length }
  })
  return [loops === 0, `${cells} 格一次出現,錯誤 ${loops} 次`]
} }

/** 清單的下限是欄位的寬,最少 240px(select-menu.tsx);選單的下限是觸發鈕的寬(dropdown-menu.tsx) */
const listFollowsRow = { id: 'list-follows', group: 'open', show: 'late-inside', what: '標籤、多人欄位的清單與選單開著時外層變窄變寬 —— 直接改、有過場動畫、過場晚 0.3 秒才開始、分段的動畫、滑鼠從那一列移到清單或移出頁面:畫出來的每一格都跟欄位、觸發鈕一樣寬(清單最少 240px,也不比自己的內容窄),頁面收到 0 次「ResizeObserver loop」錯誤(BL-1450)', run: async ({ page }) => {
  const bad = [], tags = [1, 0, 6, 3, 2]; let cells = 0
  await page.addStyleTag({ content: '[data-hover-narrow]:hover { width: 420px !important } @keyframes list-follows { from { width: 600px } to { width: 320px } }' }) // 滑過那一列才出現按鈕,欄位被擠窄
  for (const [kind, value, grid, hover] of [['tags', tags], ['tags', tags, 'auto auto'], ['people', 6], ['people', 6, 'auto auto'], ['menu'], ['tags', tags, , '移到清單'], ['people', 6, , '移出頁面'], ['menu', , , '移到清單']]) {
    await page.evaluate(([f, grid]) => window.__mix([{ mode: 'edit', width: 600, grid, f }], true), [[...(grid ? [['folding']] : []), ['deep', [kind, value]]], grid])
    if (hover) await page.evaluate(() => document.querySelector('[data-case="mix"] > [data-t="box"]').setAttribute('data-hover-narrow', ''))
    await page.locator(`[data-case="mix"] ${kind === 'menu' ? 'button' : '[role="combobox"]'}`).first().click(); await page.waitForSelector('[role="option"], [role="menuitem"]')
    await page.evaluate(([hover, cap]) => {
      const painted = () => new Promise((next) => requestAnimationFrame(() => { const { port1, port2 } = new MessageChannel(); port1.onmessage = next; port2.postMessage(0) })), box = document.querySelector('[data-case="mix"] > [data-t="box"]'), list = document.querySelector('[data-radix-popper-content-wrapper]').firstElementChild
      const field = [...box.querySelectorAll('[aria-controls]')].find((e) => e.getAttribute('aria-controls') === list.id) ?? box.querySelector('[aria-expanded="true"]'); let loops = 0, cells = 0, own = 0, on = true, left = true; const off = [], widths = new Set(), hear = (e) => { if (/ResizeObserver loop/.test(e.message)) loops++ }; addEventListener('error', hear)
      const look = async (name, frames) => { for (let i = 0; i < frames; i++) { await painted(); cells++; const px = field.getBoundingClientRect().width, want = Math.max(list.matches('[role="menu"]') ? 0 : 240, own, px), wide = list.getBoundingClientRect().width; widths.add(Math.round(px)); if (Math.abs(wide - want) > 0.6) off.push(`${name} 第 ${i + 1} 格:清單 ${Math.round(wide)}、欄位 ${Math.round(px)}`) } }
      window.__looked = (async () => {
        for (let i = 0; i < 4; i++) await painted()
        const min = list.style.minWidth; list.style.minWidth = '0'; own = list.getBoundingClientRect().width; list.style.minWidth = min // 清單的內容自己要多寬,跟字型走
        if (hover) for (let i = 0; i < 30; i++) await painted() // 剛打開時還在逐格看;等它睡了再移,才量得到叫不叫得醒
        window.__looking = true
        if (hover) { // 滑鼠由外面移,到得早晚看機器忙不忙:每一格都看,看到它真的離開那一列,再多看 30 格(2026-12-30:只看固定 30 格,晚到就量不到)
          const until = performance.now() + cap; on = box.matches(':hover')
          while (box.matches(':hover') && performance.now() < until) await look(`滑鼠${hover}之前`, 1)
          left = !box.matches(':hover'); await look(`滑鼠${hover}`, 30)
        }
        else {
          for (const px of [480, 380, 300, 420, 600]) { box.style.width = `${px}px`; await look(`${px}px`, 3) }
          for (const [px, late, frames] of [[320, 0, 16], [560, 300, 40]]) { box.style.transition = `width 200ms linear ${late}ms`; box.style.width = `${px}px`; await look(`過場${late ? '晚 0.3 秒' : ''}到 ${px}px`, frames) }
          box.style.animation = 'list-follows 400ms steps(4) both'; await look('分四段變窄的動畫', 32) // 段與段之間沒有事件,要自己逐格看
        }
        removeEventListener('error', hear); window.__looking = false; return { loops, cells, off, moved: widths.size > 1, on, left }
      })()
    }, [hover, WAIT_CAP_MS])
    if (hover) { await page.waitForFunction(() => window.__looking); const at = await page.locator('[role="option"], [role="menuitem"]').first().boundingBox(); await (hover === '移出頁面' ? page.mouse.move(-30, -30) : page.mouse.move(at.x + at.width / 2, at.y + at.height / 2)) }
    const got = await page.evaluate(() => window.__looked), name = `${kind}${grid ? ' 兩欄格線' : ''}${hover ? ` 滑鼠${hover}` : ''}`
    if (!got.on || !got.left) throw new InstrumentError(`list-follows 前提沒成立:${name} 的滑鼠${got.on ? '沒有離開' : '一開始就不在'}那一列`)
    if (!got.moved && kind !== 'menu') throw new InstrumentError(`list-follows 前提沒成立:${name} 的欄位寬沒有變`)
    cells += got.cells; if (got.loops || got.off.length) bad.push(`${name}:錯誤 ${got.loops} 次 ${got.off[0] ?? ''}`)
    await page.keyboard.press('Escape'); await page.waitForSelector('[role="option"], [role="menuitem"]', { state: 'detached' })
  }
  return [!bad.length, bad.join(';') || `${cells} 格都一樣寬,錯誤 0 次`]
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

/** 檢視的多人欄位沒有外框:旁邊有填滿寬的欄位時,瀏覽器先壓它 */
const viewBesideRow = { id: 'view-beside', group: 'later', show: 'late-inside', what: '檢視的多人欄位(3 位)旁邊有填滿寬的輸入框,整排 600px:三位都露', run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }
    window.__mix([[['input', 0, 'edit'], ['people', 3, 'view']], [['people', 3, 'view'], ['input', 0, 'edit']]].map((f) => ({ mode: 'edit', width: 600, f })), true); await settle()
    const seen = [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')].map((box) => [...box.querySelectorAll('[data-avatar-size]')].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible').length)
    window.__show('late-inside'); await settle()
    return seen
  })
  return [seen.length === 2 && seen.every((n) => n === 3), `輸入框在前露 ${seen[0]} 位、在後露 ${seen[1]} 位`]
} }

const oneLineRow = { id: 'one-line', group: 'later', show: 'late-inside', what: '窄的時候提示字與時間只有一行:標籤樣式的下拉還沒選值、唯讀的時間(BL-1378)', run: async ({ page }) => {
  const [bad, all, tight] = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(next)) }
    /** 每一格看得到的字分成幾行、整串字有多寬、分到多寬 */
    const read = () => [...document.querySelectorAll('[data-case="lines"] [data-cell]')].map((cell) => {
      const texts = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT), tops = new Set(); let need = 0, got = 0
      for (let node = texts.nextNode(); node; node = texts.nextNode()) {
        const range = document.createRange(), host = node.parentElement; range.selectNodeContents(node)
        const rects = [...range.getClientRects()].filter((r) => r.width > 0)
        if (!node.data.trim() || !rects.length || getComputedStyle(host).visibility !== 'visible' || host.closest('.sr-only')) continue
        for (const r of rects) tops.add(Math.round(r.top - cell.getBoundingClientRect().top))
        need += rects.reduce((sum, r) => sum + r.width, 0); got += host.clientWidth || host.getBoundingClientRect().width
      }
      return { id: cell.dataset.cell, lines: tops.size, high: cell.querySelector('[data-field-mode]').getBoundingClientRect().height, need, got }
    })
    window.__lines({ select: [400], time: [400] }); await settle(); const [select, time] = read()
    window.__lines({ select: [60, 90, 120], time: [40, 60, 90] }); await settle(); const now = read()
    const bad = now.filter((c) => c.lines !== 1 || c.high !== (c.id.startsWith('下拉') ? select : time).high).map((c) => `${c.id}:${c.lines} 行、欄位高 ${c.high}`)
    return [bad, now.length, now.filter((c) => c.need > c.got + 1).map((c) => c.id.split(' ')[0])]
  })
  await backToCase(page)
  for (const kind of ['下拉', '時間']) if (!tight.includes(kind) && !bad.length) throw new InstrumentError(`one-line:${kind}沒有一格放不下整串字`)
  return [!bad.length, bad.join(';') || `${all} 格都是一行`]
} }
const dragBackRow = { id: 'drag-back', group: 'later', show: 'late-inside', what: '並排的水平表單、標題旁邊的小排:拖窄再拖寬,多寬、露幾個、「+N」是幾都跟直接用那個寬打開相同', run: async ({ page }) => {
  const [bad, all, looks, blind] = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const seen = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible' && !el.closest('[data-overflow-measure]')
    // 檢視的標籤沒有外框、也沒有名字:不找欄位,直接讀每一個看得到的外框、頭像、標籤、「+N」在哪裡
    const sign = (el) => el.hasAttribute('data-field-mode') ? `框${el.getBoundingClientRect().width.toFixed(1)}` : el.hasAttribute('data-avatar-size') ? '像' : el.hasAttribute('data-tag-text') ? `標籤${el.textContent.trim()}` : el.textContent.trim()
    const read = () => Object.fromEntries([...document.querySelectorAll('[data-case="drag"] [data-cell]')].map((cell) => { const left = cell.getBoundingClientRect().left; return [cell.dataset.cell, [...cell.querySelectorAll('[data-field-mode], [data-avatar-size], [data-tag-text], [data-overflow-count]')].filter(seen).map((el) => `${sign(el)}@${(el.getBoundingClientRect().left - left).toFixed(1)}`).join(' ')] }))
    const widths = [240, 360, 480, 640, 840], fresh = {}, bad = [], looks = new Set(); let all = 0
    for (const width of widths) { window.__drag(width, true); await settle(); fresh[width] = read() }
    window.__drag(1200, true); await settle()
    const blind = [], roomy = Object.entries(read())
    for (const [cell, look] of roomy.filter(([cell, look]) => !look.includes('像@') || (!cell.startsWith('小排兩欄') && !/標籤|\+/.test(look)))) look.includes('+') ? bad.push(`1200px ${cell}:一個都沒露、只剩「+N」(${look})`) : blind.push(cell)
    for (const width of [900, 600, 400, 160]) { window.__drag(width, false); await settle() }
    for (const width of widths) {
      window.__drag(width, false); await settle()
      for (const [cell, look] of Object.entries(read())) { all++; looks.add(look); if (look !== fresh[width][cell]) bad.push(`${width}px ${cell}:${look}(直接打開 ${fresh[width][cell]})`) }
    }
    return [bad, all, [...looks], blind]
  })
  await backToCase(page)
  if (blind.length) throw new InstrumentError(`drag-back:寬 1200 時讀不到頭像,或標籤與「+N」都讀不到:${blind.join('、')}`)
  if (!bad.length && (looks.length < 40 || !looks.some((look) => look.includes('+')) || !looks.some((look) => !look.includes('+')))) throw new InstrumentError(`drag-back:只出現過 ${looks.length} 種樣子,或沒有同時出現收成「+N」與全部露出來`)
  return [!bad.length, bad.length ? `${bad.length}/${all} 格不同:${bad.slice(0, 3).join(';')}` : `${all} 格都相同`]
} }

/** 打字、一路拖、一次變很多:三種都不能往頁面丟錯誤 */
const quietRow = { id: 'quiet', group: 'typing', show: 'late-inside', what: '標籤與多人欄位(填滿寬):在欄位內打字刪字、整排一路拖寬拖窄、一次變寬變窄很多,頁面都收到 0 次「ResizeObserver loop」錯誤(BL-1375)', run: async (at) => {
  const all = []
  for (const run of [typingQuiet, dragQuiet, jumpQuiet]) all.push(await run(at))
  return [all.every(([ok]) => ok), all.map(([, said]) => said).join(';')]
} }

const SOURCE_ROWS = [
  hiddenRow('hidden-tags', '標籤欄位', [['tags', [1, 3, 5, 2, 6]], ['tags', [4, 0]]]),
  hiddenRow('hidden-people', '多人欄位', [['people', 8], ['people', 3]]),
  aloneRow,
  outerOnlyRow,
  asManyRow,
  manyStacksRow,
  stackPairRow,
  stackNoRoomRow,
  shadowRow,
  arriveRow,
  fractionRow,
  contentRowRow,
  quietRow,
  dragBackRow,
  oneLineRow,
  rowFitsRow,
  viewBesideRow,
  firstPaintRow,
  ownLimitsRow,
  plusWholeRow,
  swapRow,
  tagWidenRow, peopleRestyledRow, cardIdleRow, cardPassRow,
  widenQuietRow,
  viewOneRow,
  oneTagRoomRow,
  selectTagViewRow,
  shownQuietRow,
  shownFoldingRow,
  listFollowsRow,
  typingRoomRow,
  searchMovedRow,
  mixedLaterRow,
  tagsBesideRow,
  tagsFillRow,
  tagsLaterRow('tags-fewer', '標籤欄位填滿寬、固定寬:項目變少、清空、換成換行之後,欄寬與標籤跟一開始就那樣相同(BL-1277)', FEWER_STEPS),
  lateRow('late-fill', ['fill loading', 'fixed loading', 'fill disabled', 'fill clearable'], '填滿寬與固定寬:欄位裡後來多一個轉圈(或停用的箭頭、清除鈕)→ 少畫一顆、不壓到它;不見了 → 放回來。畫出來的第一格就對(BL-1312、BL-1356)'),
  { id: 'people-fewer', group: 'late', show: 'late-inside', what: '多人欄位填滿寬(單獨、旁邊有標題或按鈕)、固定寬:從 3 人變成 0 或 1 人,跟一開始就這麼少相同;那一位的頭像不被切、還有空位時名字不截短(BL-1329)', run: async ({ page }) => {
    const { bad, cells } = await page.evaluate(async () => {
      const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((next) => requestAnimationFrame(next)) }, bad = []
      let cells = 0
      const right = (e) => e.getBoundingClientRect().right
      // 唯一那個人的頭像有沒有被裡面那一格切掉(那一格放得下一個圓才算);還有空位,名字卻被截短
      const whole = () => {
        const field = document.querySelector('[data-case="few"] [data-field-mode]'), slot = field.querySelector(':scope > .flex-1'), face = field.querySelector('[data-avatar-size]'), name = [...field.querySelectorAll('.truncate')].find((x) => x.scrollWidth > x.clientWidth + 1)
        const pad = slot ? parseFloat(getComputedStyle(slot).paddingRight) || 0 : 0
        return [face && slot && slot.getBoundingClientRect().width >= 28 && right(face) > right(slot) + 0.6 && `頭像被切 ${(right(face) - right(slot)).toFixed(1)}px`, name && slot && right(slot) - pad - right(name) > 2 && `名字截短了,右邊還空 ${(right(slot) - pad - right(name)).toFixed(0)}px`].filter(Boolean)
      }
      const look = () => {
        const box = document.querySelector('[data-t="box"]'), right = box.getBoundingClientRect().right
        return [...box.children].map((e) => {
          const r = e.getBoundingClientRect(), icons = e.matches('[data-field-mode]') ? [...e.querySelectorAll('svg')].filter((x) => x.getClientRects().length > 0 && getComputedStyle(x).visibility === 'visible').map((x) => x.getBoundingClientRect().right - r.right) : []
          return { w: Math.round(r.width), out: Math.round(Math.max(0, r.right - right, ...icons)), short: [...e.querySelectorAll('.truncate')].some((x) => x.scrollWidth > x.clientWidth), left: Math.round(right - r.right) }
        })
      }
      for (const mode of ['edit', 'readonly', 'disabled']) for (const n of [0, 1]) for (const c of [{ width: 120 }, { width: 260 }, { title: true, width: 260 }, { title: true, width: 420 }, { button: true, width: 200 }, { own: 60, width: 400 }, { own: 160, width: 400 }, { width: 'max-content' }]) {
        const at = `${mode} ${n} 人${c.own ? ` 寫死 ${c.own}` : ''}${c.title ? ' 有標題' : ''}${c.button ? ' 旁邊有按鈕' : ''} ${c.width}`
        cells++
        window.__few({ ...c, mode }, n, true); await settle(); const fresh = look()
        if (n) for (const why of whole()) bad.push(`${at} ${why}`)
        window.__few({ ...c, mode }, 3, true); await settle(); window.__few({ ...c, mode }, n, false); await settle(); const later = look()
        if (JSON.stringify(fresh) !== JSON.stringify(later)) bad.push(`${at} 從 3 人變少是寬 ${later.map((e) => e.w).join('/')}、凸出 ${later.map((e) => e.out).join('/')}px,一開始就這麼少是寬 ${fresh.map((e) => e.w).join('/')}、凸出 ${fresh.map((e) => e.out).join('/')}px`)
      }
      window.__show('late-inside')
      return { bad, cells }
    })
    return [bad.length === 0, bad.length ? `${bad.length} 筆:${bad.slice(0, 6).join(';')}` : `${cells} 格都對`]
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
  allRow('fill-roomy', '對照:填滿寬、容器夠寬 → 8 顆全出'),
]
const HELPERS = 'components/PeoplePicker/people-picker-helpers.ts'
const PICKER = 'components/PeoplePicker/people-picker.tsx'
const OVERFLOW = 'components/PeoplePicker/avatar-stack-overflow.ts'
const TAG_LIST = 'components/OverflowIndicator/overflow-tag-list.tsx'
const HUG_ROOM = 'lib/hug-room.ts'
const ANCHOR_WATCH = 'lib/overlay-anchor-visibility.ts'
const LAYOUT_BOX = 'lib/layout-box.ts'
const SOURCE_MUTANTS = [
  { id: 'mode-unheard', group: 'swap', what: '唯讀、停用、檢視互換時沒有重算:只剩「+N」時箭頭多讓或少讓 8px', file: 'components/Combobox/combobox.tsx', red: ['swap-in-place'],
    apply: (s) => replaceOnce(s, / refit=\{width \+ resolvedMode\}/, '') },
  { id: 'opened-unwatched', group: 'widen', what: '藏著掛上的打開之後,沒有接著看裡面的標籤:標籤再變寬沒人知道', file: HUG_ROOM, red: ['tag-widen'],
    apply: (s) => replaceOnce(s, /  stale\.forEach\(watch\).*\n/, '') },
  { id: 'drag-rereads', group: 'widen', what: '照樣全部放得下,每一步還是重讀一次間隔與內外距(修前):拖寬時執行時間多一倍', file: HUG_ROOM, red: ['people-restyled'],
    apply: (s) => replaceOnce(s, /if \(own && entry\.room\?\.keeps\?\.\(width\)\) return/, 'if (own && entry.room?.keeps?.(width) && spacingOf(entry).own === entry.own) return') },
  { id: 'outer-always-asked', group: 'widen', what: '照樣全部放得下,外層每動一步還是重量有沒有空隙(修前)', file: OVERFLOW, red: ['people-restyled'],
    apply: (s) => replaceOnce(s, /!full && isRoomy\(edge!\)/, 'isRoomy(edge!)') },
  { id: 'card-always-mounted', group: 'cards', what: '沒打開過的名片也掛一整套內容(修前):多人欄很多的頁面打開慢約一成', file: 'components/HoverCard/hover-card.tsx', red: ['card-idle'],
    apply: (s) => replaceOnce(s, /value=\{opened\}/, 'value') },
  { id: 'card-enter-twice', group: 'cards', what: '同一下進入送來兩次時兩次都算(修前):滑鼠走了,名片自己打開不收', file: 'components/HoverCard/hover-card.tsx', red: ['card-pass'],
    apply: (s) => replaceOnce(s, /enteredAt\.current === \(enteredAt\.current = event\.timeStamp\) \|\| /, '') },
  { id: 'filler-once', group: 'widen', what: '墊片多寬只寫第一次、重新掛上也不還:換了字級、欄位尺寸,外框還照舊的寬', file: HUG_ROOM, red: ['tag-widen', 'people-restyled'],
    apply: (s) => replaceOnce(replaceOnce(s, /  put\(host, 'grid-template-columns', /, "  if (!host.style.gridTemplateColumns) put(host, 'grid-template-columns', "), /  host\.style\.removeProperty\('grid-template-columns'\)\n/, '') },
  { id: 'inside-unread', group: 'widen', what: '標籤自己變寬了,還照舊的寬算', file: HUG_ROOM, red: ['tag-widen'],
    apply: (s) => replaceOnce(s, /    if \(!own\) entry\.room = undefined.*\n/, '') },
  { id: 'widen-slots-only', group: 'widen', what: '收到的是裡面的標籤變寬時,只比各自那一格的寬,不比裡面的(修前,BL-1429)', file: HUG_ROOM, red: ['widen-quiet'],
    apply: (s) => replaceOnce(s, /inner \? \[\.\.\.watchers\.keys\(\)\] : /, '') },
  { id: 'widen-tolerant', group: 'widen', what: '收完寬又變的用 0.1px 容差比:只變 0.05px 的漏掉', file: HUG_ROOM, red: ['widen-quiet'],
    apply: (s) => replaceOnce(s, /sizeOf\(el\) !== size/, 'Math.abs(parseFloat(sizeOf(el)) - parseFloat(size)) > FIT_EPSILON_PX') },
  { id: 'typing-room-unclaimed', group: 'typing', what: '全部露出來要多寬,沒算打的字', file: OVERFLOW, red: ['fraction-widths'],
    apply: (s) => replaceOnce(s, /whole: \(\) => needs\(total\)/, 'whole: () => needs(total) - typed') },
  { id: 'shadow-parent', group: 'later', what: '修前:當作外框外面一定有 parentElement', file: HUG_ROOM, red: ['shadow-root'],
    apply: (s) => replaceOnce(s, /  if \(slot\.closest\('\[data-column-id\]'\)\) return null\n/, "$&  void (slot.closest('[data-field-mode]') ?? slot).parentElement!.clientWidth\n") },
  { id: 'measure-container', group: 'fit', what: '拿外框外面那一層(含內距)當放得下的寬', file: HUG_ROOM, red: ['padded-edit', 'padded-readonly', 'labelled-row', 'fixed-width'],
    apply: (s) => replaceOnce(s, /row\.px = layoutContentInlineSize\(row\.entry\.slot\)/, "row.px = layoutContentInlineSize(row.entry.slot.closest('[data-field-mode]')?.parentElement ?? row.entry.slot)") },
  { id: 'no-room-kept', group: 'fill', what: '沒有位就當版面還沒好,全部留著(修前)', file: HUG_ROOM, red: ['stack-no-room'],
    apply: (s) => replaceOnce(s, /row\.room\.pick\(Math\.max\(1, row\.px\)\)/, 'row.room.pick(row.px || 1e4)') },
  { id: 'filler-empty', group: 'later', what: '墊片沒有寬:欄位縮成只剩「+N」', file: HUG_ROOM, red: ['row-by-content', 'drag-back', 'row-fits', 'view-beside', 'mixed-later'],
    apply: (s) => replaceOnce(s, /`minmax\(\$\{min\}px, \$\{px\}px\)`/, "'minmax(0px, 0px)'") },
  { id: 'filler-soft', group: 'later', what: '替自己留位時不留「最寬的一個加『+N』」:跟別的東西同排,小排裡被壓到只剩「+N」', file: HUG_ROOM, red: ['row-fits'],
    apply: (s) => replaceOnce(s, /`minmax\(\$\{min\}px, \$\{px\}px\)`/, '`minmax(0px, ${px}px)`') },
  { id: 'filler-stiff', group: 'later', what: '留的位不讓寬:外面變窄,還是要全部露出來那麼寬,那一排凸出去', file: HUG_ROOM, red: ['row-fits', 'mixed-later'],
    apply: (s) => replaceOnce(s, /`minmax\(\$\{min\}px, \$\{px\}px\)`/, '`${px}px`') },
  { id: 'field-least-some', group: 'later', what: '欄位自己也不能壓得比「最寬的一個加『+N』」窄:小排寫了 `min-w-0` 時,超出自己那一小排的比欄位最小寬還多', file: HUG_ROOM, red: ['row-fits', 'own-limits', 'view-one-beside', 'mixed-later'],
    apply: (s) => replaceOnce(s, /    if \(parts\?\.\[1\] === entry\.slot\) put\(entry\.slot, 'min-inline-size'/, "    if (parts) put(parts[0], 'min-inline-size', `${own + room.some()}px`)\n$&") },
  { id: 'view-grows', group: 'later', what: '檢視的多人欄位只拿剩下的寬:旁邊有填滿寬的欄位就被壓光(修前)', file: PICKER, red: ['view-beside'],
    apply: (s) => replaceOnce(s, /'flex w-full max-w-max me-auto min-w-0 in-data-column-id:max-w-none'/, "'flex grow min-w-0'") },
  { id: 'cell-capped', group: 'as-167', what: '表格格子裡最寬照樣設成內容寬:那裡沒有墊片,永遠停在先畫的那 3 位(修前)', file: PICKER, red: ['as-many-as-167'],
    apply: (s) => replaceOnce(s, / in-data-column-id:max-w-none/, '') },
  { id: 'no-round', group: 'as-167', what: '欄寬帶小數時照實際的寬算:差不到半 px 就多收一顆(修前)', file: OVERFLOW, red: ['as-many-as-167'],
    apply: (s) => replaceOnce(s, /fits = shown\(nearest\(px\)\)/, 'fits = shown(px)') },
  { id: 'no-filler', group: 'as-167', what: '哪裡都沒有墊片:檢視的多人欄永遠停在先畫的那幾位', file: HUG_ROOM, red: ['as-many-as-167'],
    apply: (s) => replaceOnce(s, /  if \(slot\.closest\('\[data-column-id\]'\)\) return null\n/, '  return null\n') },
  { id: 'tags-one-short', group: 'as-167', what: '標籤放得下的少露一個', file: TAG_LIST, red: ['as-many-as-167'],
    apply: (s) => replaceOnce(s, /      const allCollapsedW = plusWidth\(totalCount\)\n/, '$&      if (count < totalCount && count > 1) count -= 1\n') },
  { id: 'one-tag-short', group: 'later', what: '只有一個標籤時不伸進右邊的留位(修前)', file: 'components/Combobox/combobox.tsx', red: ['one-tag-room'],
    apply: (s) => replaceOnce(s, /items\.length === 1 && !inlineSearch \? soleTagRoomClass : undefined/, 'undefined') },
  { id: 'one-tag-short-readonly', group: 'later', what: '唯讀只有一個標籤時右內距不借(修前)', file: 'components/Combobox/combobox.tsx', red: ['one-tag-room'],
    apply: (s) => replaceOnce(s, /mode === 'readonly' \? soleTagReadonlyRoomClass : soleTagRoomClass/, 'undefined') },
  { id: 'one-tag-view-past', group: 'later', what: '檢視只有一個標籤,也伸進右邊的留位:沒有外框也沒有箭頭,超出自己那一格 4px(修前)', file: 'components/Combobox/combobox.tsx', red: ['one-tag-room'],
    apply: (s) => replaceOnce(s, /items\.length > 1 \|\| disabled \|\| alone \?/, 'items.length > 1 || disabled ?') },
  { id: 'select-tag-view-stiff', group: 'later', what: '標籤樣式下拉的檢視放不下時標籤不縮,整個超出那一格(修前)', file: 'components/Select/select.tsx', red: ['select-tag-view'],
    apply: (s) => replaceOnce(s, /<Tag size=\{sz\} unbounded /, '<Tag size={sz} ') },
  { id: 'select-tag-view-uncapped', group: 'later', what: '標籤樣式下拉的檢視,字拿掉自己的上限:標籤超過 160px', file: 'components/Select/select.tsx', red: ['select-tag-view'],
    apply: (s) => replaceOnce(s, /cn\(viewTagTextMaxClass, /, 'cn(') },
  { id: 'select-tag-view-percent', group: 'later', what: '標籤樣式下拉的檢視,兩條上限一起寫在標籤上(`min(100%, 10rem)`):寬由內容決定的外層比標籤寬', file: 'components/Select/select.tsx', red: ['select-tag-view'],
    apply: (s) => replaceOnce(s, /unbounded color=\{optionTagColor\(selectedOpt\)\} className=\{cn\(viewTagTextMaxClass, /, "style={{ maxWidth: 'min(100%, 10rem)' }} color={optionTagColor(selectedOpt)} className={cn(") },
  { id: 'shown-looked-at-once', group: 'later', what: '第一次量完寬又變的照樣當場看著(修前)', file: HUG_ROOM, red: ['shown-quiet'],
    apply: (s) => replaceOnce(s, /  for \(const el of moved\) observer!\.unobserve\(el\)\n/, '') },
  { id: 'shown-width-only', group: 'folding', what: '收完只比寬、不比高(修前):外層只有高變時漏掉', file: HUG_ROOM, red: ['shown-folding'],
    apply: (s) => replaceOnce(s, /import \{ sizeOf \} from [^\n]*\n/, 'const sizeOf = (el: Element) => `${layoutContentInlineSize(el)}`\n') },
  { id: 'list-follows-late', group: 'open', what: '清單、選單等尺寸通知才跟欄位、觸發鈕的寬(修前)', file: ANCHOR_WATCH, red: ['list-follows'],
    apply: (s) => replaceOnce(s, /  changed\.observe\([^\n]*\n/, '') },
  { id: 'menu-follows-late', group: 'open', what: '只有清單先寫寬、選單沒有(修前)', file: 'components/DropdownMenu/dropdown-menu.tsx', red: ['list-follows'],
    apply: (s) => replaceOnce(s, /collisionPadding, followAnchorSize, guardUnseenKeys/, 'collisionPadding, undefined, guardUnseenKeys') },
  { id: 'list-follows-once', group: 'open', what: '外層動的那一下寫一次就睡:動畫後面幾段照樣等尺寸通知', file: ANCHOR_WATCH, red: ['list-follows'],
    apply: (s) => replaceOnce(s, /still < STILL_FRAMES \? requestAnimationFrame\(writeSize\) : 0/, '0') },
  { id: 'list-follows-moves', group: 'open', what: '只看頁面內容有沒有改:滑過的樣式、晚一點才開始的過場叫不醒它', file: ANCHOR_WATCH, red: ['list-follows'],
    apply: (s) => replaceOnce(s, /of MOVES\) node\.ownerDocument\.addEventListener/, 'of []) node.ownerDocument.addEventListener') },
  { id: 'list-follows-out', group: 'open', what: '只看滑鼠移到誰身上:直接移出頁面時沒有這個事件', file: ANCHOR_WATCH, red: ['list-follows'],
    apply: (s) => replaceOnce(s, /"pointerout", /, '') },
  { id: 'shown-never-again', group: 'later', what: '先不看之後沒有接著看:之後改寬不重算', file: HUG_ROOM, red: ['shown-quiet'],
    apply: (s) => replaceOnce(s, /if \(watchers\.has\(el\)\) observer!\.observe\(el\)/, ';') },
  { id: 'view-one-crushed', group: 'later', what: '檢視只有一個標籤時外層也可以縮到沒有寬(修前)', file: 'components/Combobox/combobox.tsx', red: ['view-one-beside'],
    apply: (s) => replaceOnce(s, /value\.length > 1 \? 'flex-1' : 'w-full max-w-max me-auto'/, "'flex-1'") },
  { id: 'view-one-rigid', group: 'later', what: '檢視只有一個標籤時外層縮不了:整排很窄就凸出去', file: 'components/Combobox/combobox.tsx', red: ['view-one-beside', 'one-tag-room'],
    apply: (s) => replaceOnce(s, /'flex min-w-0', value\.length > 1 \? 'flex-1' : 'w-full max-w-max me-auto'/, "'flex flex-1', value.length > 1 ? 'min-w-0' : 'min-w-min'") },
  { id: 'own-max-lifted', group: 'later', what: '收「+N」時解除使用端自己寫的最大寬(修前,BL-1350)', file: HUG_ROOM, red: ['own-limits'],
    apply: (s) => replaceOnce(s, /  put\(held, 'contain', 'inline-size'\)\n/, "$&  put(host, 'max-width', 'none')\n") },
  { id: 'first-late', group: 'later', what: '掛上時不當場收,尺寸通知也等下一格:第一張畫面是全部撐開的', file: HUG_ROOM, red: ['first-paint'],
    apply: (s) => replaceOnce(replaceOnce(s, /\n    fit\(now\)\n/, '\n    requestAnimationFrame(() => fit(now))\n'), /\n  run\(stale\)\n/, '\n  requestAnimationFrame(() => run(stale))\n') },
  { id: 'restless', group: 'typing', what: '收到尺寸通知就把自己那一格改寬 1px:兩個欄位互相叫醒,停不下來', file: HUG_ROOM, red: ['quiet'],
    apply: (s) => replaceOnce(s, /\n  if \(!stale\.size\) return\n/, "$&  stale.forEach(({ slot }) => { slot.style.marginInlineEnd = slot.style.marginInlineEnd === '1px' ? '2px' : '1px' })\n") },
  { id: 'slot-unwatched', group: 'hidden', what: '掛上之後不看自己那一格多寬', file: HUG_ROOM, red: ['hidden-tags', 'hidden-people'],
    apply: (s) => replaceOnce(s, /for \(const each of \[entry\.slot, \.\.\./, 'for (const each of [...') },
  { id: 'join-alone', group: 'fill', what: '一次掛上的各量各的、各寫各的(修前)', file: HUG_ROOM, red: ['many-stacks'],
    apply: (s) => replaceOnce(s, /=> \{\n  joining\.set\(id, of\)\n  return/, '=> {\n  return') },
  { id: 'fold-read', group: 'fill', what: '收起來之後馬上又讀寬:一起寫的那一步裡,每一份都逼瀏覽器重排一次', file: HUG_ROOM, red: ['many-stacks'],
    apply: (s) => replaceOnce(s, /    entry\.px = px\n/, '$&    void entry.slot.offsetWidth\n') },
  { id: 'watch-key-shared', group: 'fill', what: '看同一個元素的兩疊頭像,後掛的蓋掉先掛的,只剩一疊會動(修前)', file: HUG_ROOM, red: ['stack-pair'],
    apply: (s) => replaceOnce(s, /\(watchers\.get\(each\) \?\? new Set\(\)\)\.add\(entry\)/, 'new Set([entry])') },
  { id: 'typing-waits-for-notice', group: 'typing', what: '修前:打的字變寬了,等尺寸通知才重算', file: HUG_ROOM, red: ['quiet'],
    apply: (s) => replaceOnce(s, /  if \(mirror\) typed\.observe\(.*\n/, '\n') },
  { id: 'hold-width', group: 'later', what: '收完把外框的最大寬寫死成那時的寬:旁邊的東西拿掉之後放不回來', file: HUG_ROOM, red: ['beside-arrives', 'row-by-content', 'drag-back', 'row-fits', 'shown-quiet', 'mixed-later'],
    apply: (s) => replaceOnce(s, /    entry\.px = px\n/, "$&    if (parts && px > 0) put(parts[0], 'max-width', `${parts[0].getBoundingClientRect().width}px`)\n").replace('for (const { entry, room, count, px } of rows) {', 'for (const { entry, room, count, px, parts } of rows) {') },
  { id: 'slot-still-clips', group: 'late', what: '用掉箭頭前的空隙時,那一格照舊裁切:最後那顆圓少一邊', file: OVERFLOW, red: ['people-fixed-alone'],
    apply: (s) => replaceOnce(s, /\? 'visible' : ''\)/, "? '' : '')") },
  { id: 'tags-fold-one-less', group: 'tags', what: '放得下的少露一個:「+N」右邊空一大塊', file: TAG_LIST, red: ['tags-beside-title', 'tags-fill-later'],
    apply: (s) => replaceOnce(s, /      const allCollapsedW = plusWidth\(totalCount\)\n/, '$&      if (count < totalCount && count > 1) count -= 1\n') },
  { id: 'people-one-less', group: 'late', what: '放得下的少露一位', file: OVERFLOW, red: ['people-fixed-alone'],
    apply: (s) => replaceOnce(s, /return Math\.max\(0, slots - 1\)/, 'return Math.max(0, slots - 2)') },
  { id: 'fold-one-short', group: 'late', what: '該收的少收一位', file: OVERFLOW, red: ['people-fixed-alone', 'late-fill'],
    apply: (s) => replaceOnce(s, /return Math\.max\(0, slots - 1\)/, 'return slots') },
  { id: 'search-unheard', group: 'typing', what: '搜尋框換了位置,沒有改聽新的那一個', file: PICKER, red: ['search-moved'],
    apply: (s) => replaceOnce(s, /(const redo = `\$\{resolvedMode\} )\$\{searchIn\} /, '$1') },
  { id: 'typing-room-borrowed', group: 'typing', what: '修前:打了字還把箭頭前的空隙借給頭像', file: OVERFLOW, red: ['typing-room'],
    apply: (s) => replaceOnce(s, /mirror\?\.textContent\?\.trim\(\) \? 0 : /, '') },
  { id: 'fraction-faces', group: 'typing', what: '算放得下幾顆頭像時沒有容差(修前)', file: OVERFLOW, red: ['fraction-widths'],
    apply: (s) => replaceOnce(s, /availablePx - avatarPx \+ FIT_EPSILON_PX/, 'availablePx - avatarPx') },
  { id: 'fraction-tags', group: 'typing', what: '容差比瀏覽器的一格(1/64px)還小(修前 0.01)', file: LAYOUT_BOX, red: ['fraction-widths'],
    apply: (s) => replaceOnce(s, /FIT_EPSILON_PX = 0\.1/, 'FIT_EPSILON_PX = 0.01') },
  { id: 'gap-for-plus', group: 'late', what: '要收「+N」時也用掉那段空隙:「+N」貼著清除鈕,跟 0.1.0-beta.167 不同', file: OVERFLOW, red: ['people-fixed-alone'],
    apply: (s) => replaceOnce(s, /return squeeze \? total : fits/, 'return squeeze ? total : shown(px + spare)') },
  { id: 'gap-to-edge', group: 'late', what: '有箭頭時也當作沒有:用掉 12px,壓到箭頭', file: OVERFLOW, red: ['people-fixed-alone'],
    apply: (s) => replaceOnce(s, /inFlow\(frame\) > 1 \? columnGap : paddingRight/, 'paddingRight') },
  { id: 'hidden-measured-2', group: 'hidden', what: '藏著的時候也量、記下來,出現之後照那時的', file: HUG_ROOM, red: ['hidden-tags'],
    apply: (s) => replaceOnce(replaceOnce(s, /    if \(!entry\.slot\.getClientRects\(\)\[0\]\) return \[\]\n/, ''), /\.\.\.\(entry\.inside\?\.keys\(\) \?\? \[\]\), /, '') },
  { id: 'next-frame', group: 'late', what: '分到的寬變了,等下一格才算', file: HUG_ROOM, red: ['late-fill'],
    apply: (s) => replaceOnce(s, /\n  run\(stale\)\n/, '\n  requestAnimationFrame(() => run(stale))\n') },
  { id: 'width-kept', group: 'late', what: '收成 1 個、換成換行之後,寫過的寬沒有還(修前)', file: HUG_ROOM, red: ['people-fewer'],
    apply: (s) => replaceOnce(s, /    if \(parts\) dropWhole\(parts\)\n/, '') },
  { id: 'shown-unmarked', group: 'tags', what: '沒記下已經收過:減到剩一個時照剛掛上算,那一個還藏著(修前)', file: TAG_LIST, red: ['tags-fewer'],
    apply: (s) => replaceOnce(s, /first = !shownRef\.current\n/, 'first = !shownRef.current || true\n') },
  { id: 'gap-fixed-alone', group: 'late', what: '寫死寬的不看外層就借箭頭前的空隙:剛好佔滿外層時比 0.1.0-beta.167 多露(修前)', file: OVERFLOW, red: ['people-fixed-alone', 'people-outer-only'],
    apply: (s) => replaceOnce(s, /return !!row &&/, 'return !!(frame as HTMLElement).style.width || !!row &&') },
  { id: 'gap-row-refused', what: '跟標題、按鈕同排的填滿寬不借箭頭前的空隙:差幾 px 就少露一兩位', group: 'late', file: OVERFLOW, red: ['people-fixed-alone', 'people-outer-only'],
    apply: (s) => replaceOnce(s, /row\.clientWidth - layoutInlineSize\(frame\) > 1/, 'false') },
  { id: 'plus-over-padding', what: '唯讀、停用的標籤欄位量「+N」時沒有扣掉左右內距:「+N」被裁一截', group: 'tags', file: TAG_LIST, red: ['plus-whole'],
    apply: (s) => replaceOnce(s, /\(parseFloat\(paddingLeft\) \|\| 0\) \+ \(parseFloat\(paddingRight\) \|\| 0\) : 0/, '0 : 0') },
  { id: 'gap-grid-refused', group: 'late', what: '只認 flex 同排有別的東西:兩欄的格線裡、外層有內距時差幾 px 就少露(修前)', file: OVERFLOW, red: ['people-fixed-alone', 'people-outer-only'],
    apply: (s) => replaceOnce(s, /row\.clientWidth - layoutInlineSize\(frame\) > 1/, '/flex/.test(getComputedStyle(row).display) && inFlow(row) > 1') },
  { id: 'gap-padding-refused', group: 'late', what: '外層的寬扣掉內距才比:單獨放在有內距的容器裡差幾 px 就少露', file: OVERFLOW, red: ['people-fixed-alone'],
    apply: (s) => replaceOnce(s, /row\.clientWidth - layoutInlineSize/, 'row.clientWidth - 2 * parseFloat(getComputedStyle(row).paddingLeft) - layoutInlineSize') },
  { id: 'gap-grid-stacked', group: 'late', what: '只有一欄、往下排的格線也當成同排:佔滿了還借空隙', file: OVERFLOW, red: ['people-fixed-alone'],
    apply: (s) => replaceOnce(s, /row\.clientWidth - layoutInlineSize\(frame\) > 1/, "(/grid/.test(getComputedStyle(row).display) || $&)") },
  { id: 'gap-fill-alone', group: 'late', what: '填滿寬單獨放也借箭頭前的空隙:跟 0.1.0-beta.167 不同', file: OVERFLOW, red: ['people-fixed-alone', 'people-outer-only'],
    apply: (s) => replaceOnce(s, /row\.clientWidth - layoutInlineSize\(frame\) > 1/, 'true') },
  { id: 'outer-unwatched', group: 'late', what: '不看外層:寫死寬的欄位,外層拖窄再拖寬,頭像收著回不來(修前)', file: HUG_ROOM, red: ['people-outer-only'],
    apply: (s) => replaceOnce(s, /, \.\.\.\(entry\.outer \? \[entry\.outer\] : \[\]\)\]/, ']') },
  { id: 'width-once', group: 'later', what: '那一格多寬只量第一次,之後照舊的', file: HUG_ROOM, red: ['drag-back', 'shown-quiet', 'mixed-later'],
    apply: (s) => replaceOnce(s, /row\.px = layoutContentInlineSize\(row\.entry\.slot\)/, 'row.px = ((row.entry.slot as any).__px ??= layoutContentInlineSize(row.entry.slot))') },
  { id: 'width-once-tags', group: 'tags', what: '標籤那一組:那一格多寬只量第一次,之後照舊的', file: HUG_ROOM, red: ['tags-fill-later'],
    apply: (s) => replaceOnce(s, /row\.px = layoutContentInlineSize\(row\.entry\.slot\)/, 'row.px = ((row.entry.slot as any).__px ??= layoutContentInlineSize(row.entry.slot))') },
  { id: 'late-over-arrow', group: 'late', what: '頭像往右推到壓住後面的圖示 1px(證明量得到真的壓到)', file: OVERFLOW, red: ['people-fixed-alone', 'late-fill'],
    apply: (s) => replaceOnce(s, /        put\(slot, 'overflow', .*\n/, `$&        requestAnimationFrame(() => { const faces = [...slot.querySelectorAll<HTMLElement>('[data-avatar-size], [data-overflow-indicator]')].filter((el) => el.getClientRects()[0] && getComputedStyle(el).visibility === 'visible' && !el.parentElement!.closest('[data-avatar-size], [data-overflow-indicator]')); for (const el of faces) el.style.translate = ''; const next = [...slot.parentElement!.children].slice([...slot.parentElement!.children].indexOf(slot) + 1).find((el) => el.getClientRects()[0]); if (next && faces.length) for (const el of faces) el.style.translate = next.getBoundingClientRect().left + 1 - Math.max(...faces.map((each) => each.getBoundingClientRect().right)) + 'px' })\n`) },
  { id: 'late-over-edge', group: 'late', what: '後面沒有圖示時把最後一顆推到壓住外框 1px', file: OVERFLOW, red: ['people-fixed-alone', 'late-fill'],
    apply: (s) => replaceOnce(s, /        put\(slot, 'overflow', .*\n/, `$&        requestAnimationFrame(() => { const frame = slot.parentElement!, seen = (el: Element) => !!el.getClientRects()[0] && getComputedStyle(el).visibility === 'visible', faces = [...slot.querySelectorAll<HTMLElement>('[data-avatar-size]')].filter((el) => seen(el) && !el.parentElement!.closest('[data-avatar-size], [data-overflow-indicator]')); for (const el of faces) el.style.translate = ''; if (!faces.length || [...slot.querySelectorAll('[data-overflow-indicator]')].some(seen) || [...frame.children].slice([...frame.children].indexOf(slot) + 1).some(seen)) return; const push = frame.getBoundingClientRect().right - parseFloat(getComputedStyle(frame).borderRightWidth) + 1 - Math.max(...faces.map((el) => el.getBoundingClientRect().right)); for (const el of faces) el.style.translate = push + 'px' })\n`) },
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
  { id: 'pick-judged-by-key', group: 'renamed', what: '點名單那一列只比是不是同一位:名字不同也當成重選,產品收不到名單那一筆', file: PICKER, red: ['listed-single'],
    apply: (s) => replaceOnce(s, /directory\.personOf\(soleKey\) === directory\.listedOf\(soleKey\) \? soleKey : `\$\{soleKey\}\\n`/, 'soleKey') },
  { id: 'same-name-uses-value', group: 'renamed', what: '名字相同時也照值(名單在用名單的照片、清掉就換成值的)', file: HELPERS, red: ['same-name-photo'],
    apply: (s) => replaceOnce(s, / \|\| value\.name === resolvePerson\(listed\)\.name/, '') },
  { id: 'placeholder-wraps', group: 'later', what: '標籤樣式的下拉還沒選值,提示字折行(修前)', file: 'components/Select/select.tsx', red: ['one-line'],
    apply: (s) => replaceOnce(s, /min-w-0 truncate text-fg-muted/, 'text-fg-muted') },
  { id: 'time-wraps', group: 'later', what: '唯讀的時間折行', file: 'components/TimePicker/time-picker.tsx', red: ['one-line'],
    apply: (s) => replaceOnce(s, /cn\('flex-1 tabular-nums'/, "cn('flex-1 whitespace-normal tabular-nums'") },
]
/** 4 秒以上的列在 CI 要幾秒(2026-12-27 本機單獨跑的秒數 × 2.4;舊的幾列照 job 160699017404 的中位數),只給分片排時間用;加了慢的列就補一筆 */
const SOURCE_ROW_SECS = {
  'label-whole': 37, 'mixed-later': 37, 'tags-fewer': 33, 'people-fewer': 29, 'quiet': 26, 'tags-beside-title': 18, 'people-fixed-alone': 14, 'typing-room': 13,
  'swap-in-place': 16, 'tag-widen': 12, 'people-restyled': 4, 'widen-quiet': 8, 'remove-press': 11, 'shown-quiet': 8, 'stack-no-room': 8, 'beside-arrives': 8, 'hidden-people': 7, 'stack-pair': 6, 'many-stacks': 6, 'listed-stack': 6, 'listed-pill': 6, 'late-fill': 6, 'hidden-tags': 6,
  'fraction-widths': 5, 'tags-fill-later': 4, 'listed-single': 4, 'gap-nine': 4, 'gap-more': 4, 'gap-label': 4, 'gap-focus': 4, 'gap-avatars': 4, 'picked-stack': 3, 'picked-pill': 3,
}
/** 要看得見、佔寬的捲軸:headless 預設把捲軸藏起來,量不到,所以這一列自己開瀏覽器 */
const SCROLL_ROWS = [{ id: 'people-scrollbar', group: 'scrollbar', show: 'late-inside', what: '多人欄位剛好佔滿自己有捲軸的外層:捲軸不算空隙,露幾位跟沒有捲軸、同樣寬時一樣(BL-1297)', run: async ({ page }) => {
  const { bar, bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(next)) }, list = ['edit', 'disabled', 'readonly'].flatMap((mode) => [3, 5, 8].flatMap((n) => Array.from({ length: 31 }, (_, i) => ({ mode, n, w: 100 + i * 4 }))))
    const css = document.head.appendChild(document.createElement('style')), boxes = () => [...document.querySelectorAll('[data-case="mix"] > [data-t="box"]')], read = () => boxes().map((box) => [...box.querySelectorAll('[data-avatar-size]')].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible').length)
    const draw = async (extra) => { window.__mix(list.map((c) => ({ mode: c.mode, width: c.w + extra, grid: 'minmax(0, 1fr)', f: [['sized', c.n, c.mode, false, 'fill']] })), true); await settle(); return read() }
    const want = await draw(0)
    css.textContent = '[data-case="mix"] > [data-t="box"] { overflow-y: scroll }'
    const bar = boxes()[0].offsetWidth - boxes()[0].clientWidth, got = await draw(bar)
    css.remove(); window.__show('late-inside'); await settle()
    return { bar, cells: list.length, bad: got.flatMap((x, i) => (x === want[i] ? [] : [`${list[i].mode} ${list[i].w}px ${list[i].n} 人:露 ${x} 位,沒有捲軸時 ${want[i]} 位`])) }
  })
  if (bar < 5) throw new InstrumentError(`people-scrollbar:捲軸只有 ${bar}px,量不到`)
  return [bad.length === 0, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 4).join(';')}` : `${cells} 格都相同(捲軸 ${bar}px)`]
} }]
const SCROLL_MUTANTS = [{ id: 'gap-scrollbar-counted', group: 'scrollbar', what: '捲軸也算空隙:剛好佔滿卻多露,頭像貼到外框', file: OVERFLOW, red: ['people-scrollbar'],
  apply: (s) => replaceOnce(s, /row\.clientWidth - layoutInlineSize/, 'row.offsetWidth - layoutInlineSize') }]
/** 判定時把紅的列連同量到的值再印在最後:CI 只留每一支的最後 40 行,紅的常常在前面被截掉 */
const runSource = async (selftestMode, shard) => {
  const red = [], rows = selftestMode ? SOURCE_ROWS : SOURCE_ROWS.map((row) => ({ ...row, run: async (at) => { const [ok, detail] = await row.run(at); if (!ok) red.push(`  ✗ ${row.id} | ${detail}`); return [ok, detail] } }))
  const code = await runSourceRows({ name: 'people-picker', harness: SOURCE_HARNESS, rows, mutants: SOURCE_MUTANTS, selftest: selftestMode, shard, secs: SOURCE_ROW_SECS, lanes: lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES * 2) })
  if (red.length) console.log(`紅的列:\n${red.join('\n')}`)
  if (code || (shard && shard.k)) return code
  return runSourceRows({ name: 'people-picker 捲軸', harness: SOURCE_HARNESS, rows: SCROLL_ROWS, mutants: SCROLL_MUTANTS, selftest: selftestMode, launch: () => launchBrowserOrSkip({ ignoreDefaultArgs: ['--hide-scrollbars'] }, { hint: '原始碼段不需要 storybook 建置。' }) })
}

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
    if (instrument.length) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:\n  ${instrument.join('\n  ')}`); if (clean.failures.length) console.error('❌ 同時有產品紅:\n  ' + clean.failures.map((f) => f.message).join('\n  ')); process.exit(1) }
    if (clean.failures.length) { console.error('❌ people-picker-sole-person-parity FAIL:\n  ' + clean.failures.map((f) => f.message).join('\n  ')); process.exit(1) }
    console.log(`✅ people-picker-sole-person-parity PASS(三對都沒有 ×、與基準逐像素相同;儀器對照看得到堆疊的 ×;對照組放回 × 三格都紅在 ${control.failures.length} 條)`)
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); process.exit(1) }
    throw error
  }
}
