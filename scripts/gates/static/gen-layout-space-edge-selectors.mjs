#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 2 「**最多穿過四層**沒有標記、也不是巢狀容器的包層」 sha:903a86c53bf7
 * @implements-reviewed 2026-12-09: 「規則 2」只在「適用範圍與量法三點」(3) 補一句「它是主體最後一塊時,下面那一段只由 Empty 給、主體的底內距歸 0」(上方還有別的內容的空狀態靠上;layoutSpace.css 另一條手寫規則,不在本產生器的七組裡);「最多穿過四層」一字未改,產生器不用改
 * @gate-contract
 *   保證: packages/design-system/src/tokens/layoutSpace/layoutSpace.css 裡「容器自己判上下內距」的八組 :has() 選擇器
 *         (底 bounded → loose、底 unbounded → 0、底 control-row → tight(BL-081 後面接 footer;BL-082 起不論接不接 footer)、頂 unbounded → 0、
 *         頂 bounded → loose(BL-082 C1,2026-12-04)、貼內容的容器沒有 footer 時最後是看得見框的控件 → 底 loose、沒有標頭時第一個是這種控件 → 頂 loose
 *         (BL-082 C2 / C3,2026-12-06;控件的標記 class framed-control 由外框的 cva 自己帶)、最後是撐滿剩下高度的欄位 → 底 loose、只管底
 *         (BL-775,2026-12-20;記號 data-field-fill 由 Field 根在控件登記撐滿時自己帶))逐字等於本產生器用 WRAPPER_DEPTH 算出來的內容;
 *         layoutSpace.spec.md 與 layoutSpace.css 註解裡每一句「最多穿過 N 層」的 N 都等於 WRAPPER_DEPTH(層數只住這裡一份,M17)。
 *   紅: 手改 / 手刪產生區段裡任一行、少了開頭或結尾標記、規格或 css 註解的層數跟產生器不同 → --check 印 DRIFT 並 exit 1;
 *       --selftest 在記憶體裡造八種漂移(拿掉最深那一層、層數改回兩層、規格句子寫兩層、少了結尾標記、少了頂 bounded / 底控件 / 頂控件 / 底撐滿欄位整組)各自必紅,
 *       一致的現況必綠;另以判定表驗控件兩組的容器限定(只認貼內容的容器、底排除後面接 footer、頂排除前面有標頭)與「加一筆」那一排不穿過,
 *       拿掉限定的對照組必被判定表認出。
 *   綠: 檔案與產生器一致時必綠;純讀檔比字串,不開瀏覽器、不量時間,重跑結果不變。
 *
 * 為什麼要產生(BL-037,2026-11-29;workspace 0.1.0-beta.154 回報 C4a):選擇器逐層列舉,原本手寫到兩層;
 * DS 自己的寫法(Dialog 標頭內含分頁:DialogBody > TabsContent)加上產品的分頁元件根與 section 就是三層,
 * 有框的表格在第四層 → 容器判不到、底給 48(應 loose)。層數提高到 WRAPPER_DEPTH 並改由本檔產生,不手抄。
 * 量過的另一案(DS 純包層宣告「透明」、選擇器把它算 0 層):CSS 沒有「零個以上」的寫法,透明層一樣要逐層列舉,
 * 而且產品自己的包層(分頁根、section)沒有標記 —— workspace 這一例仍差一層;所以取本案【AI 推導 2026-11-29】。
 *
 * 用法: node scripts/gates/static/gen-layout-space-edge-selectors.mjs            寫回 layoutSpace.css
 *       node scripts/gates/static/gen-layout-space-edge-selectors.mjs --check    不一致 → exit 1(CI verify-static)
 *       node scripts/gates/static/gen-layout-space-edge-selectors.mjs --selftest 對照組
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
export const CSS_PATH = 'packages/design-system/src/tokens/layoutSpace/layoutSpace.css'
export const SPEC_PATH = 'packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md'

/** 容器往下最多穿過幾層「沒有標記、也不是巢狀容器」的包層(BL-037:2 → 4;workspace 的 TabsContent → 分頁根 → section 是 3 層,留一層餘裕) */
export const WRAPPER_DEPTH = 4
const NUMERALS = ['零', '一', '兩', '三', '四', '五', '六', '七', '八', '九']

const SKIP = '.sr-only, [hidden], script, style, template'
const LAST = `:nth-last-child(1 of :not(${SKIP}))`
// 頂部多略過兩種一定排在最前面、不佔版面的節點:cmdk 的讀屏標籤;DataTable 開拖曳時排在表格外框之前的浮層宿主
// (零尺寸、絕對定位,data-table.tsx wrapWithDnd;不略過 → 開拖曳的表格放在最前面時頂部判不到 bounded,BL-082 C1 新建置全掃抓到)
const FIRST = `:nth-child(1 of :not(${SKIP}, [cmdk-label], [data-dt-overlay-host]))`
const PASS_THROUGH = ':not([data-layout-body], [data-layout-region])'

// ── 看得見框的控件(BL-082 C2 / C3,2026-12-06;layoutSpace.spec.md 總原則 ③ 第 5 條)──
// 標記 = class framed-control,由外框的 cva 自己帶:欄位外框 = Field/field-wrapper.tsx fieldDefaultChromeCompounds 的 edit / readonly / disabled
// (單行外框、複合輸入盒、Textarea 三種宿主共用);按鈕 = Button/button.tsx buttonVariants 的 primary / secondary / tertiary(text / link 沒有框、不帶)。
// 標記跟著框走:有框就有標記,不靠每個呼叫處記得掛。控件不是 region(③ 第 2 條「欄位、按鈕、Alert 是控件,有框也不算一整塊」),所以不放進 data-layout-region。
export const FRAMED_CONTROL_CLASS = 'framed-control'
const FRAMED = `.${FRAMED_CONTROL_CLASS}`
// 只管貼內容的小容器(hug)那一邊「中間沒有標頭 / footer、直接碰到它自己的框」的時候(③ 第 5 條):
//   底 = 後面沒有同層的 footer(後面接 footer 的一般元素 = 48,由上一條 [data-layout-body="hug"]:has(~ footer) 給)
//   頂 = 前面沒有 chrome 標頭 —— 標頭 = <header> 或 SurfaceHeader(閘 layout-body-edges discoverContainers 的 HEAD 同一組);
//        容器、它的父、祖父三層(容器是那一層第一個佔版面的子元素才往上一層看)前面有標頭就不算,同閘 headerOf 的三層
const HEAD = ':is(header, [data-slot="surface-header"])'
const FIRST_KID = `:nth-child(1 of :not(${SKIP}))`
// 第二個 :not:SurfaceBody 的主體包在焦點框圖層裡(overlay-surface.tsx data-surface-body-frame,BL-510),跟 footer 同層的是那一層(layoutSpace.css「後面接 footer」同一組)
const HUG_NO_FOOTER = '[data-layout-body="hug"]:not(:has(~ [data-slot="surface-footer"])):not(:where([data-surface-body-frame]):has(~ [data-slot="surface-footer"]) > *)'
const HUG_NO_HEADER = `[data-layout-body="hug"]:not(${HEAD} ~ *, ${HEAD} ~ * > ${FIRST_KID}, ${HEAD} ~ * > ${FIRST_KID} > ${FIRST_KID})`
// 撐滿剩下高度的欄位(BL-775):Field 根在控件登記撐滿時帶 data-field-fill(field.tsx;登記入口 useFieldFillHeight,field-context.ts)
export const FILL_FIELD_ATTR = 'data-field-fill'
const FILL_FIELD = `[${FILL_FIELD_ATTR}]`
// 「一串」的「加一筆」那一排(data-panel-add-row)裡的有框按鈕不算(③ 第 3 條:那一排算一筆,底照一串;閘 pageKit framedControl 同一條):不穿過它
const PASS_THROUGH_CONTROL = ':not([data-layout-body], [data-layout-region], [data-panel-add-row])'

/** 各組:名字 → 看哪一端、找哪種邊緣、給什麼值;subject 省略 = 所有會給上下內距的容器;target 省略 = [data-layout-region="<region>"];
 *  passThrough 省略 = PASS_THROUGH(沒有標記、也不是巢狀容器的包層) */
export const GROUPS = {
  'bottom-bounded': { pos: LAST, region: 'bounded', decl: '--layout-body-end: var(--layout-space-loose);' },
  'bottom-unbounded': { pos: LAST, region: 'unbounded', decl: '--layout-body-end: 0px;' },
  // 有框區塊自己的控件列(DataTable 分頁列)是最後一塊 → 底 tight(與上方工具列對稱):BL-081(user 2026-11-29 定甲)先做後面接 footer 那一格;
  // BL-082(2026-12-03)起不論接不接 footer、撐滿或貼內容都一樣(整頁尺度沒有 footer:user 2026-11-29 晚選不開例外,layoutSpace.spec.md 規則 4 表第 1 列)
  'bottom-control-row': { pos: LAST, region: 'control-row', decl: '--layout-body-end: var(--layout-space-tight);' },
  'top-unbounded': { pos: FIRST, region: 'unbounded', decl: '--layout-body-start: 0px;' },
  // 有完整外框的一塊(表格 / 卡片)在最前面 → 頂 loose(layoutSpace.spec.md 總原則 ③ 第 2 條「一整塊 上下 loose」;BL-082 C1,2026-12-04:
  // 修前容器照舊給 tight、由 consumer 覆寫)。與 top-unbounded 互斥(第一個只會是其中一種)
  'top-bounded': { pos: FIRST, region: 'bounded', decl: '--layout-body-start: var(--layout-space-loose);' },
  // 貼內容的小容器沒有 footer、最後是看得見框的欄位 / 按鈕 → 底 loose;沒有標頭、第一個是這種控件 → 頂 loose(總原則 ③ 第 5 條;
  // user 2026-11-27 T4 甲,出處住 layoutSpace.spec.md 規則 4「2026-11-27 改版」(2))。BL-082 C2 / C3,2026-12-06:修前容器照舊給 tight、由 consumer 覆寫
  'bottom-framed-control': { pos: LAST, target: FRAMED, subject: HUG_NO_FOOTER, passThrough: PASS_THROUGH_CONTROL, decl: '--layout-body-end: var(--layout-space-loose);' },
  'top-framed-control': { pos: FIRST, target: FRAMED, subject: HUG_NO_HEADER, passThrough: PASS_THROUGH_CONTROL, decl: '--layout-body-start: var(--layout-space-loose);' },
  // 撐滿剩下高度的欄位是最後一個 → 底 loose、不收尾(總原則 ④ 不收尾清單「撐滿到底的欄位」;BL-775,2026-12-20【AI 推導,依規則 ④ 理由】):
  // 欄位是控件、不是 region(③ 第 2 條),所以記號不寫在 data-layout-region —— 同上面控件兩組的理由;只管底,沒有頂的那一組(撐滿欄位在最前面時頂照舊)。
  // 記號 = Field 根的 data-field-fill,控件經 useFieldFillHeight 登記撐滿時 Field 自己帶(Textarea height="fill" 與產品自訂控件同一份)
  'bottom-fill-field': { pos: LAST, target: FILL_FIELD, decl: '--layout-body-end: var(--layout-space-loose);' },
}

/** 一組的 :has() 規則全文(兩格縮排,放在 @layer base 裡);depth = 最多穿過幾層包層 */
export function edgeRule(name, depth = WRAPPER_DEPTH) {
  const g = GROUPS[name]
  if (!g) throw new Error(`unknown edge selector group: ${name}`)
  const target = `${g.target ?? `[data-layout-region="${g.region}"]`}${g.pos}`
  const alternatives = []
  for (let wrappers = 0; wrappers <= depth; wrappers += 1) {
    const steps = [...Array(wrappers).fill(`${g.pos}${g.passThrough ?? PASS_THROUGH}`), target]
    alternatives.push(steps.map((s, i) => `${i === 0 ? '    > ' : '      > '}${s}`).join('\n'))
  }
  return `  ${g.subject ?? '[data-layout-body]'}:has(\n${alternatives.join(',\n')}\n  ) {\n    ${g.decl}\n  }`
}

const begin = (name) => `  /* @generated-begin edge-selectors:${name} —— node scripts/gates/static/gen-layout-space-edge-selectors.mjs 產生,不要手改 */`
const end = (name) => `  /* @generated-end edge-selectors:${name} */`

/** 把 css 文字裡每一組(GROUPS)的產生區段換成 depth 算出來的內容;標記缺了丟錯 */
export function render(css, depth = WRAPPER_DEPTH) {
  let out = css
  for (const name of Object.keys(GROUPS)) {
    const b = out.indexOf(begin(name))
    const e = out.indexOf(end(name))
    if (b < 0 || e < 0 || e < b) throw new Error(`layoutSpace.css 少了產生區段標記 edge-selectors:${name}`)
    out = `${out.slice(0, b)}${begin(name)}\n${edgeRule(name, depth)}\n${out.slice(e)}`
  }
  return out
}

const DEPTH_SENTENCE = /最多穿過(\S)層/g

/** 規格 / css 註解裡每一句「最多穿過 N 層」的 N 必須等於 depth;回傳對不上的句子 */
export function depthMentions(text, depth = WRAPPER_DEPTH) {
  const want = NUMERALS[depth]
  return [...text.matchAll(DEPTH_SENTENCE)].filter((m) => m[1] !== want).map((m) => m[0])
}

/** 一份 css + 一份規格 → 漂移清單(空 = 一致) */
export function drift(css, spec, depth = WRAPPER_DEPTH) {
  const problems = []
  let want
  try { want = render(css, depth) } catch (e) { return [e.message] }
  if (want !== css) problems.push('layoutSpace.css 的產生區段與產生器不同(手改過、或 WRAPPER_DEPTH 改了沒重跑)')
  for (const [file, text] of [[CSS_PATH, css], [SPEC_PATH, spec]]) {
    const bad = depthMentions(text, depth)
    if (bad.length) problems.push(`${file} 寫的層數與產生器(${NUMERALS[depth]}層)不同:${bad.join(' / ')}`)
  }
  if (![...spec.matchAll(DEPTH_SENTENCE)].length) problems.push(`${SPEC_PATH} 沒有任何一句「最多穿過 N 層」—— 規格要寫出上限`)
  return problems
}

function selftest(css, spec) {
  const problems = []
  const expectRed = (label, c, s, needle) => {
    const got = drift(c, s)
    if (!got.some((p) => p.includes(needle))) problems.push(`${label}:應紅「${needle}」,實得 ${JSON.stringify(got)}`)
    else console.log(`  ✓ ${label} → 紅`)
  }
  const now = drift(css, spec)
  if (now.length) problems.push(`現況應綠,實得 ${JSON.stringify(now)}`)
  else console.log('  ✓ 現況一致 → 綠')
  const deepest = edgeRule('bottom-bounded').split(',\n').at(-1)
  expectRed('拿掉底 bounded 最深那一層', css.replace(`,\n${deepest}`, ''), spec, '產生區段')
  expectRed('層數改回兩層(修前)', render(css, 2), spec, '產生區段')
  expectRed('規格句子寫兩層', css, spec.replace(/最多穿過\S層/, '最多穿過兩層'), '寫的層數')
  expectRed('少了結尾標記', css.replace(end('top-unbounded'), ''), spec, '標記')
  // 整組(開頭標記 → 結尾標記)從 css 拿掉 = 修前 → 紅:BL-082 C1 頂 bounded(容器又回到第一個有框也給 tight);
  // C2 / C3 底 / 頂控件(容器又回到看得見框的控件也給 tight、要 consumer 覆寫)
  for (const name of ['top-bounded', 'bottom-framed-control', 'top-framed-control', 'bottom-fill-field']) {
    const b0 = css.indexOf(begin(name)), b1 = css.indexOf(end(name))
    if (b0 < 0 || b1 < b0) problems.push(`現況 css 找不到 ${name} 那一組的產生區段標記 —— 對照組做不出來`)
    else expectRed(`少了 ${name} 整組(修前)`, css.slice(0, b0) + css.slice(b1 + end(name).length + 1), spec, `edge-selectors:${name}`)
  }
  // 控件兩組的容器限定與穿過規則(判定表:產生出來的規則全文裡必須有 / 不得有的片段;拿掉限定 = 撐滿的容器、接 footer 的、有標頭的也會被給 loose)
  const head = (text) => text.split('\n')[0]
  const has = (label, text, needle, want) => {
    if (text.includes(needle) !== want) problems.push(`${label}:規則全文${want ? '應有' : '不得有'}「${needle}」`)
    else console.log(`  ✓ ${label}`)
  }
  has('底控件只認貼內容、後面沒有 footer 的容器', head(edgeRule('bottom-framed-control')), `${HUG_NO_FOOTER}:has(`, true)
  has('頂控件只認貼內容、前面(往上兩層)沒有標頭的容器', head(edgeRule('top-framed-control')), `${HUG_NO_HEADER}:has(`, true)
  has('控件兩組不穿過「加一筆」那一排', edgeRule('bottom-framed-control'), `${LAST}${PASS_THROUGH_CONTROL}`, true)
  has('控件兩組找的是 .framed-control、不是 data-layout-region', edgeRule('top-framed-control'), `> ${FRAMED}${FIRST}`, true)
  has('region 各組照舊穿過 PASS_THROUGH(不受控件那一組影響)', edgeRule('bottom-bounded'), PASS_THROUGH_CONTROL, false)
  has('撐滿欄位那一組找的是 data-field-fill、看最後一個', edgeRule('bottom-fill-field'), `> ${FILL_FIELD}${LAST}`, true)
  has('撐滿欄位只管底:頂的各組都不認 data-field-fill', Object.keys(GROUPS).filter((n) => GROUPS[n].pos === FIRST).map((n) => edgeRule(n)).join('\n'), FILL_FIELD_ATTR, false)
  // 對照組:把底控件那一組的容器限定拿掉(subject 退回所有容器)→ 判定表必認得出「限定不在了」(證明上面那一格量得到它要量的東西)
  const saved = GROUPS['bottom-framed-control']
  GROUPS['bottom-framed-control'] = { ...saved, subject: undefined }
  const stillLimited = head(edgeRule('bottom-framed-control')).includes(`${HUG_NO_FOOTER}:has(`)
  GROUPS['bottom-framed-control'] = saved
  if (stillLimited) problems.push('對照組:拿掉容器限定後判定表仍說「有限定」—— 判定表量不到它要量的東西')
  else console.log('  ✓ 對照組:拿掉底控件的容器限定 → 判定表認得出限定不在了')
  return problems
}

if (isDirectRun(import.meta.url)) {
  const cssFile = path.join(REPO, CSS_PATH)
  const css = readFileSync(cssFile, 'utf8')
  const spec = readFileSync(path.join(REPO, SPEC_PATH), 'utf8')
  if (process.argv.includes('--selftest')) {
    const problems = selftest(css, spec)
    if (problems.length) { for (const p of problems) console.error(`✗ ${p}`); process.exit(1) }
    console.log('✓ gen-layout-space-edge-selectors --selftest')
  } else if (process.argv.includes('--check')) {
    const problems = drift(css, spec)
    if (problems.length) {
      for (const p of problems) console.error(`DRIFT ${p}`)
      console.error('修法:改 scripts/gates/static/gen-layout-space-edge-selectors.mjs 的 WRAPPER_DEPTH(或規格句子)後跑 node scripts/gates/static/gen-layout-space-edge-selectors.mjs')
      process.exit(1)
    }
    console.log(`✓ layoutSpace.css 容器自判選擇器(${Object.keys(GROUPS).length} 組)= 產生器輸出(最多穿過 ${WRAPPER_DEPTH} 層包層)`)
  } else {
    const next = render(css)
    if (next !== css) writeFileSync(cssFile, next)
    console.log(next === css ? '= layoutSpace.css 已是最新' : `✎ 已寫回 ${CSS_PATH}(最多穿過 ${WRAPPER_DEPTH} 層包層)`)
  }
}
