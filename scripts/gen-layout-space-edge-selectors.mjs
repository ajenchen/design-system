#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: packages/design-system/src/tokens/layoutSpace/layoutSpace.css 裡「容器自己判上下內距」的五組 :has() 選擇器
 *         (底 bounded → loose、底 unbounded → 0、底 control-row → tight(BL-081 後面接 footer;BL-082 起不論接不接 footer)、頂 unbounded → 0、
 *         頂 bounded → loose(BL-082 C1,2026-12-04))逐字等於本產生器用 WRAPPER_DEPTH 算出來的內容;
 *         layoutSpace.spec.md 與 layoutSpace.css 註解裡每一句「最多穿過 N 層」的 N 都等於 WRAPPER_DEPTH(層數只住這裡一份,M17)。
 *   紅: 手改 / 手刪產生區段裡任一行、少了開頭或結尾標記、規格或 css 註解的層數跟產生器不同 → --check 印 DRIFT 並 exit 1;
 *       --selftest 在記憶體裡造五種漂移(拿掉最深那一層、層數改回兩層、規格句子寫兩層、少了結尾標記、少了頂 bounded 整組)各自必紅,一致的現況必綠。
 *   綠: 檔案與產生器一致時必綠;純讀檔比字串,不開瀏覽器、不量時間,重跑結果不變。
 *
 * 為什麼要產生(BL-037,2026-11-29;workspace 0.1.0-beta.154 回報 C4a):選擇器逐層列舉,原本手寫到兩層;
 * DS 自己的寫法(Dialog 標頭內含分頁:DialogBody > TabsContent)加上產品的分頁元件根與 section 就是三層,
 * 有框的表格在第四層 → 容器判不到、底給 48(應 loose)。層數提高到 WRAPPER_DEPTH 並改由本檔產生,不手抄。
 * 量過的另一案(DS 純包層宣告「透明」、選擇器把它算 0 層):CSS 沒有「零個以上」的寫法,透明層一樣要逐層列舉,
 * 而且產品自己的包層(分頁根、section)沒有標記 —— workspace 這一例仍差一層;所以取本案【AI 推導 2026-11-29】。
 *
 * 用法: node scripts/gen-layout-space-edge-selectors.mjs            寫回 layoutSpace.css
 *       node scripts/gen-layout-space-edge-selectors.mjs --check    不一致 → exit 1(CI verify-static)
 *       node scripts/gen-layout-space-edge-selectors.mjs --selftest 對照組
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from './lib/direct-run.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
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

/** 各組:名字 → 看哪一端、找哪種邊緣、給什麼值;subject 省略 = 所有會給上下內距的容器 */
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
}

/** 一組的 :has() 規則全文(兩格縮排,放在 @layer base 裡);depth = 最多穿過幾層包層 */
export function edgeRule(name, depth = WRAPPER_DEPTH) {
  const g = GROUPS[name]
  if (!g) throw new Error(`unknown edge selector group: ${name}`)
  const target = `[data-layout-region="${g.region}"]${g.pos}`
  const alternatives = []
  for (let wrappers = 0; wrappers <= depth; wrappers += 1) {
    const steps = [...Array(wrappers).fill(`${g.pos}${PASS_THROUGH}`), target]
    alternatives.push(steps.map((s, i) => `${i === 0 ? '    > ' : '      > '}${s}`).join('\n'))
  }
  return `  ${g.subject ?? '[data-layout-body]'}:has(\n${alternatives.join(',\n')}\n  ) {\n    ${g.decl}\n  }`
}

const begin = (name) => `  /* @generated-begin edge-selectors:${name} —— node scripts/gen-layout-space-edge-selectors.mjs 產生,不要手改 */`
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
  // BL-082 C1:頂 bounded 整組(開頭標記 → 結尾標記)從 css 拿掉 = 修前 → 紅(容器又回到第一個有框也給 tight)
  const tb0 = css.indexOf(begin('top-bounded')), tb1 = css.indexOf(end('top-bounded'))
  if (tb0 < 0 || tb1 < tb0) problems.push('現況 css 找不到頂 bounded 那一組的產生區段標記 —— 對照組做不出來')
  else expectRed('少了頂 bounded 整組(修前)', css.slice(0, tb0) + css.slice(tb1 + end('top-bounded').length + 1), spec, 'edge-selectors:top-bounded')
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
      console.error('修法:改 scripts/gen-layout-space-edge-selectors.mjs 的 WRAPPER_DEPTH(或規格句子)後跑 node scripts/gen-layout-space-edge-selectors.mjs')
      process.exit(1)
    }
    console.log(`✓ layoutSpace.css 容器自判選擇器 = 產生器輸出(最多穿過 ${WRAPPER_DEPTH} 層包層)`)
  } else {
    const next = render(css)
    if (next !== css) writeFileSync(cssFile, next)
    console.log(next === css ? '= layoutSpace.css 已是最新' : `✎ 已寫回 ${CSS_PATH}(最多穿過 ${WRAPPER_DEPTH} 層包層)`)
  }
}
