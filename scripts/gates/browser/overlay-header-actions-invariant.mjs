#!/usr/bin/env node
/**
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceHeader 「SurfaceHeader 排成〔操作 …〕〔分隔線〕〔×〕,兩者都有時**自動**放分隔線、只有一方時不放」
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M23 「**禁以「callback 有無」當渲染閘**」
 * @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#分隔線幾何 「**線長 = 所在那一列「最高元件」的高度 − 內縮 8px,不短於地板 16px,垂直置中**」
 * @gate-contract
 *   保證: 浮層標題列(SurfaceHeader 家族:Dialog / Sheet / Popover / DataTable 狀態面板 …)的右側按鈕位照
 *         `patterns/overlay-surface/overlay-surface.spec.md`「SurfaceHeader」右側按鈕位:consumer 只傳按鈕(`actions`)與 ×(`dismiss`),
 *         由 SurfaceHeader 排 ——〔操作 …〕〔分隔線〕〔×〕,× 永遠最右、右緣貼齊標題列內距;操作之間 8;
 *         操作與 × 都有時**自動**放一條分隔線,兩側各 12(`action-bar.spec.md`「五、分隔線規則」第 3 條 + 「分隔線幾何」);
 *         只有操作或只有 × 時不放;分隔線長 = 同列最高按鈕原生高 − 8、不短於 16(「分隔線幾何」;sm 28 → 20、寬鬆 32 → 24);
 *         無外框的操作與 × 同一條中線;放有外框按鈕時按鈕中線 = 標題那一行的中線(有說明也一樣);× 恆渲染(M23(f),不以 onClose 有無當渲染閘)。
 *         標題前的返回鈕位(2026-11-30 BL-038,`DialogPaneHeader` 的 `onBack`):返回鈕左緣貼齊標題列內距左緣、與標題相距 8、中線 = 標題中線、
 *         標題列不因它長高(佔位縮回標題一行高);它不算右側操作(不參與分隔線與右緣的量)。
 *         標題列以外的操作列(Alert 角落操作、BulkActionBar、Toast)裡的分隔線也照「分隔線幾何」:每一條長 = 同列最高元件 − 8、不短於 16,
 *         寬 1,對最高元件垂直置中;三處都至少畫得出一條。DataTable 三個面板走標題列那一段,不另列。
 *         兩層:(1) 靜態 —— 原始碼裡任何 SurfaceHeader / DialogHeader / SheetHeader / PopoverHeader 的 children 不得自刻分隔線
 *         (`<ButtonDivider`)、在 `hideClose` 後自己塞 ×、或 `dismiss={onX ? … : …}` / `actions={onX && …}` 以 callback 當 × / 右側操作的渲染閘
 *         (後者 2026-11-11 補:修前排序面板「重置」`actions={onReset && sorting.length > 0 ? …}`);(2) 幾何 —— 量 getBoundingClientRect 的數字(M32),不讀 class,標準 / 寬鬆都量。
 *   紅: 任一處不符 → 指名「哪一格、哪一項、差多少」並 exit 1。例:2026-11-10 修前(main 8eb473c7)DataTable 欄位顯示面板
 *       「恢復預設 ←8→ │ ←8→ ×」(應 12 / 12);排序 / 篩選面板與 DialogHeader 的分隔線寫在 children 裡(靜態)。
 *       2026-11-10 第二段修前(b1-overlay d3c92e47):浮層標題列分隔線 16(應 20 / 寬鬆 24,n7 第七節 2);篩選 / 排序面板沒傳 onClose 就沒有 ×(n7 第七節 3)。
 *       標題列以外:2026-08-07 前同一種線在不同列算出 13 / 16 / 24 三種長度 —— class 看起來一樣,只有實際渲染量得到。
 *       該量到的東西少於下限、要先點的按鈕點不下去 = 儀器失效(INSTRUMENT-FAIL),exit 1,不讀成通過。
 *       `--selftest` 對照組:(a) 判定函式吃實測數字(修前 8 → 紅、12 → 綠;多一條 / 少一條 / × 不在最右 → 紅);
 *       (b) 靜態掃描吃假原始碼(children 裡的分隔線 → 紅、只出現在註解裡 → 綠、hideClose 後自塞 × → 紅);
 *       (c) 頁面上拿掉分隔線兩側 4px → 每條分隔線兩側必紅(= 8)、其他不受牽連;(d) 藏掉分隔線 → 每個「操作 + ×」格的條數必紅;
 *       (e) 標題不往下讓 → 每一個有外框按鈕的格標題中線必紅;
 *       (f) 操作區裡每顆無外框鈕各自縮位(修前寫法)→ 每個無外框格的分隔線長必紅、有外框那格照舊綠;
 *       (g) 標題列以外:線固定 13px → 三處線長全紅、寬與置中照綠;線偏上 4px、寬 2px → 三處置中與寬度全紅、線長照綠。
 *   綠: 全部在容許值內、每一格都量到、靜態掃描掃到下限以上的標題列。
 *
 * 出處:user 2026-10-30T05:31:55Z(逐字):「到底 header 的 ssot 右側有沒有置放按鈕的位置？ / 像 AI agent header 那樣，且其中按鈕和排列會遵循 action bar? /
 *       所以所有繼承此 ssot 的 header 都應該會有相同能力？ / 這些排列應該都有定義過？ / 我只是想要確認消費者是否能輕易在右側按照規則放按鈕」(問句;
 *       規則本身早已存在,本閘只驗機制,不新增規則)。
 * Run: `node scripts/gates/browser/overlay-header-actions-invariant.mjs [--static=dir] [--selftest] [--json=out]`
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { maskComments } from '../../lib/source-comments.mjs'
import {
  INSTRUMENT_FAIL_MARKER,
  openStory,
  StoryRenderInstrumentError,
  launchBrowserOrSkip,
  requireFreshStorybookBuild,
} from '../../lib/launch-browser.mjs'

const ROOT = process.cwd()
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const staticArg = arg('static')
const S = staticArg ? (staticArg.startsWith('/') ? staticArg : join(ROOT, staticArg)) : join(ROOT, 'storybook-static')
const SELFTEST = process.argv.includes('--selftest')
const DENSITIES = ['md', 'lg']
const JSON_OUT = arg('json')
const SRC = join(ROOT, 'packages/design-system/src')
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「實量 117 個標題列,下限 20 個」
const STATIC_MIN_BLOCKS = 20 // 2026-11-10 全樹 SurfaceHeader 家族標題列 76 個(含 story;註解不算);少於下限 = 掃描壞了

// ── (1) 靜態:children 不得自刻分隔線 / hideClose 後自塞 × ─────────────────────────
const HEADER_TAGS = ['SurfaceHeader', 'DialogHeader', 'DialogPaneHeader', 'SheetHeader', 'PopoverHeader']
// 註解換成等長空白(行號照原檔);單行樣板字串的內容也拿掉(範例碼不是真的標題列)
const codeOnly = (text, file) => maskComments(text, { path: file }).replace(/`[^`\n]*`/g, '``')

// 開頭標籤結尾:第一個不在 {…} / 字串裡的 `>`(屬性值可任意巢狀,如 actions={<Button onClick={() => f({ a: 1 })} />})
function openTagEnd(code, start) {
  let depth = 0
  let quote = null
  for (let i = start + 1; i < code.length; i++) {
    const ch = code[i]
    if (quote) { if (ch === quote && code[i - 1] !== '\\') quote = null; continue }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue }
    if (ch === '{') depth++
    else if (ch === '}') depth--
    else if (ch === '>' && depth === 0) { const text = code.slice(start, i + 1); return [text, code[i - 1] === '/' ? '/' : ''] }
  }
  return null
}

export function scanSource(text, file = '<memory>') {
  const found = []
  let blocks = 0
  if (!HEADER_TAGS.some((tag) => text.includes(`<${tag}`))) return { found, blocks }
  const code = codeOnly(text, file)
  for (const tag of HEADER_TAGS) {
    const open = new RegExp(`<${tag}\\b`, 'g')
    let m
    while ((m = open.exec(code))) {
      const start = m.index
      const head = openTagEnd(code, start)
      if (!head) { found.push({ file, line: code.slice(0, start).split('\n').length, tag, kind: 'unparsed', why: `<${tag}> 的開頭標籤讀不完(掃描器壞了,不是通過)` }); continue }
      blocks++
      if (head[1] === '/') continue
      let depth = 1
      const re = new RegExp(`<${tag}\\b|</${tag}>`, 'g')
      re.lastIndex = start + head[0].length
      let end = -1
      let t
      while ((t = re.exec(code))) {
        depth += t[0].startsWith('</') ? -1 : 1
        if (depth === 0) { end = t.index; break }
      }
      const body = end < 0 ? '' : code.slice(start + head[0].length, end)
      const line = code.slice(0, start).split('\n').length
      if (/<ButtonDivider\b/.test(body)) found.push({ file, line, tag, kind: 'hand-divider', why: `<${tag}> 的 children 裡自刻分隔線(應交給 SurfaceHeader 的 actions / dismiss 位)` })
      if (tag === 'PopoverHeader' && /\bhideClose\b/.test(head[0]) && /PopoverClose|\bdismiss\b/.test(body)) {
        found.push({ file, line, tag, kind: 'hand-close', why: '<PopoverHeader hideClose> 後在 children 自己塞 ×(應用 PopoverHeader 內建的 × + actions)' })
      }
      // × 以「callback 有沒有傳」當渲染閘(M23(f):規格列出的固定元素恆渲染;2026-11-10 修前篩選 / 排序面板 `dismiss={onClose ? … : undefined}`)
      if (/\bdismiss=\{\s*!?\s*on[A-Z]\w*\s*(\?|&&)/.test(head[0])) {
        found.push({ file, line, tag, kind: 'gated-dismiss', why: `<${tag}> 的 × 以 callback 有無當渲染閘(M23(f):× 恆渲染,callback 只做通知)` })
      }
      // 右側操作以「callback 有沒有傳」當渲染閘(M23(f);2026-11-11 修前排序面板 `actions={onReset && sorting.length > 0 ? … : undefined}`
      // —— 出不出現要看資料(值 ≠ 預設),不看 consumer 有沒有接 callback;data-table.spec.md L4「Header 恢復預設 / 清除全部」)
      if (/\bactions=\{\s*!?\s*on[A-Z]\w*\s*(\?|&&)/.test(head[0])) {
        found.push({ file, line, tag, kind: 'gated-actions', why: `<${tag}> 的右側操作以 callback 有無當渲染閘(M23(f):出現條件看資料,callback 只做動作)` })
      }
    }
  }
  return { found, blocks }
}

function walk(dir, acc = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, acc)
    else if (p.endsWith('.tsx')) acc.push(p)
  }
  return acc
}

function scanTree() {
  let blocks = 0
  const found = []
  for (const f of walk(SRC)) {
    if (f.endsWith('/patterns/overlay-surface/overlay-surface.tsx')) continue // 機制本身(分隔線就住這裡)
    const r = scanSource(readFileSync(f, 'utf8'), relative(ROOT, f))
    blocks += r.blocks
    found.push(...r.found)
  }
  return { blocks, found }
}

const STATIC_TABLE = [
  ['children 裡自刻分隔線(修前 data-table-sort-manager.tsx 的寫法)', '<SurfaceHeader className={X}>\n  <PopoverTitle>排序</PopoverTitle>\n  {r && <ButtonDivider />}\n  <PopoverClose asChild><Button dismiss /></PopoverClose>\n</SurfaceHeader>', 1],
  ['分隔線只出現在註解裡', '<SurfaceHeader>\n  {/* 含 ButtonDivider 對齊 */}\n  {/* <ButtonDivider /> */}\n  <PopoverTitle>排序</PopoverTitle>\n</SurfaceHeader>', 0],
  ['字串裡有註解記號(image/*),自刻分隔線寫在它後面', 'const accept = "image/*"\n<SurfaceHeader>\n  <PopoverTitle>排序</PopoverTitle>\n  <ButtonDivider />\n</SurfaceHeader>\n/* 說明 */', 1],
  ['hideClose 後自塞 ×(修前 data-table-column-visibility-panel.tsx 的寫法)', '<PopoverHeader hideClose>\n  <div><PopoverTitle>欄位顯示</PopoverTitle><PopoverClose asChild><Button dismiss /></PopoverClose></div>\n</PopoverHeader>', 1],
  ['走 actions / dismiss 位', '<SurfaceHeader actions={<Button />} dismiss={<PopoverClose asChild><Button dismiss /></PopoverClose>}>\n  <PopoverTitle>排序</PopoverTitle>\n</SurfaceHeader>', 0],
  ['屬性值三層巢狀照樣讀完', '<SurfaceHeader actions={<Button onClick={() => f({ a: 1 })} />}>\n  <ButtonDivider />\n</SurfaceHeader>', 1],
  ['巢狀同名標籤不提早結束', '<DialogHeader actions={a}>\n  <DialogHeader><DialogTitle /></DialogHeader>\n  <ButtonDivider />\n</DialogHeader>', 1],
  ['× 以 onClose 有無當渲染閘(修前 data-table-sort-manager.tsx 的寫法)', '<SurfaceHeader actions={r} dismiss={onClose ? <PopoverClose asChild><Button dismiss /></PopoverClose> : undefined}>\n  <PopoverTitle>排序</PopoverTitle>\n</SurfaceHeader>', 1],
  ['× 以 onClose && 當渲染閘', '<SurfaceHeader dismiss={onClose && <Button dismiss />}>\n  <PopoverTitle>排序</PopoverTitle>\n</SurfaceHeader>', 1],
  ['× 恆渲染、onClose 只做通知', '<SurfaceHeader dismiss={<PopoverClose asChild><Button dismiss onClick={onClose} /></PopoverClose>}>\n  <PopoverTitle>排序</PopoverTitle>\n</SurfaceHeader>', 0],
  ['右側操作以 onReset 有無當渲染閘(2026-11-11 修前 data-table-sort-manager.tsx 的寫法)', '<SurfaceHeader actions={onReset && sorting.length > 0 ? <Button aria-label="重置" onClick={onReset} /> : undefined} dismiss={<Button dismiss />}>\n  <PopoverTitle>排序</PopoverTitle>\n</SurfaceHeader>', 1],
  ['右側操作看資料(值 ≠ 預設)', '<SurfaceHeader actions={showReset ? <Button aria-label="恢復預設" onClick={reset} /> : undefined} dismiss={<Button dismiss />}>\n  <PopoverTitle>排序</PopoverTitle>\n</SurfaceHeader>', 0],
]

// ── (2) 幾何 ──────────────────────────────────────────────────────────────
const TOL = 0.5
const TOL_TITLE = 1
const TARGETS = [
  { id: 'design-system-internal-patterns-overlay-surface--header-actions', cases: 14 }, // 2026-11-30 起含欄內標頭 5 格(不能關 / 能關 / 只有 × / 返回 / 返回 + 操作 + ×);2026-12-27 加「有外框按鈕 + 說明」(BL-1450)
  { id: 'design-system-components-datatable-展示--header-actions-fixture', cases: 4 }, // 排序 / 篩選面板(有 / 沒傳 onClose);欄位顯示面板 = PopoverHeader actions,由上一則 popover-header 那格量
]
// 標題列以外、同一個 ButtonDivider 的操作列(2026-12-23 自只在每週排程跑的一支併進來,PR 才看得到)。open = 先點這顆鈕,分隔線才出現
const ROW_TARGETS = [
  { id: 'design-system-components-alert-展示--corner-action-group', name: 'Alert 角落操作' },
  { id: 'design-system-components-bulkactionbar-展示--default', name: 'BulkActionBar' },
  { id: 'design-system-components-toast-展示--interactive', name: 'Toast', open: '匯入資料' },
]
const KIND_NAME = {
  'row-has-divider': '畫得出分隔線(至少一條)',
  'row-divider-length': '分隔線長(= 同列最高元件 − 8,不短於 16)',
  'row-divider-width': '分隔線寬(應 1)',
  'row-divider-center': '分隔線中線 − 最高元件中線(應 0)',
  'has-dismiss': '× 有 / 無',
  'has-actions': '操作有 / 無',
  'divider-count': '分隔線條數',
  'right-edge': '最右鈕右緣 → 標題列內距右緣(應 0)',
  'x-last': '× 在最右',
  'gap-actions': '操作之間(應 8)',
  'gap-action-divider': '最後一個操作 → 分隔線(應 12)',
  'gap-divider-x': '分隔線 → ×(應 12)',
  'divider-length': '分隔線長(= 同列最高按鈕 − 8,不短於 16)',
  'v-center': '無外框操作中線 − × 中線',
  'title-center': '有外框按鈕中線 − 標題中線',
  'has-back': '返回鈕有 / 無',
  'back-left-edge': '返回鈕左緣 − 標題列內距左緣(應 0)',
  'back-title-gap': '返回鈕 → 標題(應 8)',
  'back-v-center': '返回鈕中線 − 標題中線(應 0)',
  'back-no-grow': '標題列內容高 − 標題高(應 0:返回鈕不撐高)',
}

export function judgeProbe(p) {
  const near = (v, want, tol) => ({ ok: Math.abs(v - want) <= tol, why: `${v.toFixed(2)}px(應 ${want} ± ${tol})` })
  switch (p.kind) {
    case 'has-dismiss':
    case 'has-actions':
    case 'has-back':
    case 'divider-count':
      return { ok: p.expect === p.got, why: `應 ${p.expect},實得 ${p.got}` }
    case 'x-last':
      return { ok: p.ok === true, why: p.ok ? '× 最右' : '× 右邊還有其他按鈕' }
    case 'right-edge': return near(p.value, 0, TOL)
    case 'gap-actions': return near(p.value, 8, TOL)
    case 'gap-action-divider':
    case 'gap-divider-x': return near(p.value, 12, TOL)
    case 'row-divider-length':
    case 'divider-length': return near(p.value, p.want, TOL)
    case 'row-has-divider': return { ok: p.got >= 1, why: `應至少 1 條,實得 ${p.got}` }
    case 'row-divider-width': return near(p.value, 1, TOL)
    case 'row-divider-center': return near(p.value, 0, TOL)
    case 'v-center': return near(p.value, 0, TOL)
    case 'title-center': return near(p.value, 0, TOL_TITLE)
    case 'back-left-edge':
    case 'back-v-center':
    case 'back-no-grow': return near(p.value, 0, TOL)
    case 'back-title-gap': return near(p.value, 8, TOL)
    default: return { ok: false, why: `未知量測 ${p.kind}` }
  }
}

// 分隔線內縮 8px:規格值(action-bar.spec.md「分隔線幾何」;本檔頭「長 = 同列最高按鈕原生高 − 8、不短於 16」)。
// 2026-11-11 前從 uiSize.css 的兩顆分隔線 token 量;token「3全收」把它收回成 ButtonDivider 的元件內變數,
// 頁面上不再有全系統的名字可量 —— 這裡改用規格值,元件那一份由 scripts/tests/test-action-divider-placement.mjs 鎖住 = 0.5rem
// (CI verify-static 必跑,含 --selftest 對照組;2026-11-11 前它只在夜間 harness 跑,這句話當時沒有合併前的執行面)。
// @value-source: packages/design-system/src/patterns/action-bar/action-bar.spec.md 「線長 = 所在那一列「最高元件」的高度 − 內縮 8px」
const DIVIDER_INSET_PX = 8

function measurePage(insetPx) {
  const out = []
  const errors = []
  const r = (n) => Math.round(n * 100) / 100
  const mid = (el) => { const b = el.getBoundingClientRect(); return b.top + b.height / 2 }
  const tokenPx = (v) => { const e = document.createElement('div'); e.style.height = `var(${v})`; document.body.appendChild(e); const px = e.getBoundingClientRect().height; e.remove(); return px }
  const cases =[...document.querySelectorAll('[data-case][data-expect]')]
  for (const c of cases) {
    const name = c.getAttribute('data-case')
    const expect = new Set(c.getAttribute('data-expect').split(','))
    const h = c.querySelector('[data-slot="surface-header"]')
    if (!h) { errors.push(`${name}:找不到 SurfaceHeader`); continue }
    const visible = [...h.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0)
    const back = visible.find((b) => b.closest('[data-slot="surface-header-back"]'))
    const btns = visible.filter((b) => b !== back) // 返回鈕在標題前,不是右側按鈕位的一員(分隔線 / 右緣 / 線長只量右側)
    const x = btns.find((b) => b.hasAttribute('data-dismiss'))
    const acts = btns.filter((b) => b !== x)
    const divs = [...h.querySelectorAll('[data-action-divider]')].filter((d) => d.getBoundingClientRect().width > 0)
    const hr = h.getBoundingClientRect()
    const hcs = getComputedStyle(h)
    const contentRight = hr.right - parseFloat(hcs.borderRightWidth) - parseFloat(hcs.paddingRight)
    out.push({ kind: 'has-dismiss', case: name, expect: expect.has('dismiss'), got: Boolean(x) })
    out.push({ kind: 'has-actions', case: name, expect: expect.has('actions'), got: acts.length > 0 })
    out.push({ kind: 'divider-count', case: name, expect: expect.has('actions') && expect.has('dismiss') ? 1 : 0, got: divs.length })
    out.push({ kind: 'has-back', case: name, expect: expect.has('back'), got: Boolean(back) })
    if (back) {
      const title = h.querySelector('[data-header-part="title"]')
      if (!title) errors.push(`${name}:有返回鈕卻找不到標題(data-header-part="title")`)
      else {
        const b = back.getBoundingClientRect()
        const t = title.getBoundingClientRect()
        const contentLeft = hr.left + parseFloat(hcs.borderLeftWidth) + parseFloat(hcs.paddingLeft)
        const contentH = hr.height - parseFloat(hcs.borderTopWidth) - parseFloat(hcs.borderBottomWidth) - parseFloat(hcs.paddingTop) - parseFloat(hcs.paddingBottom)
        out.push({ kind: 'back-left-edge', case: name, value: r(b.left - contentLeft) })
        out.push({ kind: 'back-title-gap', case: name, value: r(t.left - b.right) })
        out.push({ kind: 'back-v-center', case: name, value: r(mid(back) - mid(title)) })
        if (!expect.has('bounded')) out.push({ kind: 'back-no-grow', case: name, value: r(contentH - t.height) })
      }
    }
    const last = x ?? acts.at(-1)
    if (last) {
      out.push({ kind: 'right-edge', case: name, value: r(contentRight - last.getBoundingClientRect().right) })
      if (x) out.push({ kind: 'x-last', case: name, ok: btns.at(-1) === x })
    }
    for (let i = 1; i < acts.length; i++) {
      out.push({ kind: 'gap-actions', case: name, value: r(acts[i].getBoundingClientRect().left - acts[i - 1].getBoundingClientRect().right) })
    }
    if (x && acts.length && divs.length === 1) {
      const d = divs[0].getBoundingClientRect()
      out.push({ kind: 'gap-action-divider', case: name, value: r(d.left - acts.at(-1).getBoundingClientRect().right) })
      out.push({ kind: 'gap-divider-x', case: name, value: r(x.getBoundingClientRect().left - d.right) })
    }
    if (divs.length === 1) {
      // 線長 = 同列最高按鈕(原生高,不是縮位後的佔位)− inset,不短於地板 = 最小控制項高 − inset(action-bar.spec.md「分隔線幾何」);
      // inset 是規格值(probeArg),最小控制項高從共用刻度 --field-height-xs 量
      const tallest = Math.max(...btns.map((b) => b.getBoundingClientRect().height))
      out.push({ kind: 'divider-length', case: name, value: r((divs[0].firstElementChild ?? divs[0]).getBoundingClientRect().height), // 畫出來的那條線 = 內層;外層 self-stretch 撐滿列高
        want: r(Math.max(tallest - insetPx, tokenPx('--field-height-xs') - insetPx)), bounded: acts.some((a) => !a.hasAttribute('data-unbounded')) })
    }
    if (x) for (const a of acts) if (a.hasAttribute('data-unbounded')) out.push({ kind: 'v-center', case: name, value: r(mid(a) - mid(x)) })
    if (expect.has('bounded')) {
      const b = acts.find((a) => !a.hasAttribute('data-unbounded'))
      const title = h.querySelector('[data-header-part="title"]')
      if (!b || !title) errors.push(`${name}:找不到有外框按鈕或標題`)
      else out.push({ kind: 'title-center', case: name, value: r(mid(b) - mid(title)) })
    }
  }
  return { out, errors, cases: cases.length }
}

function measureRow({ insetPx, name }) {
  const out = []
  const r = (n) => Math.round(n * 100) / 100
  const mid = (b) => b.top + b.height / 2
  const probe = document.createElement('div'); probe.style.height = 'var(--field-height-xs)'; document.body.appendChild(probe)
  const floor = probe.getBoundingClientRect().height - insetPx; probe.remove()
  // 只認 action region 的群組線;版面切分的線(欄界、Steps connector)不適用這條幾何。在頁面裡卻沒畫出來的也照量(線長 0 → 紅)
  const dividers = [...document.querySelectorAll('[data-action-divider]')]
  out.push({ kind: 'row-has-divider', case: name, got: dividers.filter((d) => d.getBoundingClientRect().width > 0).length })
  for (const d of dividers) {
    const line = (d.firstElementChild ?? d).getBoundingClientRect() // 畫出來的那條線 = 內層;外層 self-stretch 撐滿列高
    // 對它分隔的元件比,不對父層的盒比:父層可能上下內距不對稱(BulkActionBar),會把內距算成歪掉
    const tallest = [...d.parentElement.children].filter((c) => c !== d).map((c) => c.getBoundingClientRect()).reduce((a, b) => (b.height > a.height ? b : a), { top: 0, height: 0 })
    out.push({ kind: 'row-divider-length', case: name, value: r(line.height), want: r(Math.max(tallest.height - insetPx, floor)) })
    out.push({ kind: 'row-divider-width', case: name, value: r(line.width) })
    out.push({ kind: 'row-divider-center', case: name, value: r(mid(line) - mid(tallest)) })
  }
  return { out, errors: dividers.some((d) => d.parentElement.children.length < 2) ? [`${name}:分隔線旁邊沒有元件可比`] : [] }
}

async function runPages(page, sv, sabotage) {
  const rows = []
  const instrument = []
  for (const density of DENSITIES) for (const t of [...(sabotage?.rowsOnly ? [] : TARGETS), ...(sabotage?.headersOnly ? [] : ROW_TARGETS)]) {
    const trigger = t.open ? `button:has-text("${t.open}")` : null
    let openError = null
    const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.id)}&viewMode=story&globals=${encodeURIComponent(`density:${density}`)}`
    let res
    try {
      res = await openStory(page, url, {
        settleFrames: 10,
        notFound: sv.notFound,
        waitFor: t.cases ? () => document.querySelectorAll('[data-case] [data-slot="surface-header"]').length > 0 : trigger,
        beforeSettle: async (p) => {
          if (sabotage?.css) await p.addStyleTag({ content: sabotage.css })
          if (!trigger) return
          try { await p.locator(trigger).first().click({ timeout: 10_000 }) } catch (error) { openError = String(error.message).split('\n')[0]; return }
          // 等不到不在這裡判,交給「畫得出分隔線」那一項判紅
          await p.waitForSelector('[data-action-divider]', { state: 'attached', timeout: 10_000 }).catch(() => {})
        },
        probe: t.cases ? measurePage : measureRow,
        probeArg: t.cases ? DIVIDER_INSET_PX : { insetPx: DIVIDER_INSET_PX, name: t.name },
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument.push(`${t.id}(${density}):${error.message}`)
      continue
    }
    if (openError) { instrument.push(`${t.id}(${density}):「${t.open}」點不下去:${openError}`); continue }
    const m = res.probe
    for (const e of m.errors) instrument.push(`${t.id}(${density}):${e}`)
    if (m.cases < t.cases) instrument.push(`${t.id}(${density}):只量到 ${m.cases} 格(下限 ${t.cases})`)
    for (const p of m.out) {
      const j = judgeProbe(p)
      rows.push({ ...p, story: t.id, density, ok: j.ok, why: j.why, label: `${p.case} / ${density} / ${KIND_NAME[p.kind]}` })
    }
  }
  return { rows, instrument }
}

const JUDGE_TABLE = [
  ['欄位顯示面板 恢復預設 → 分隔線(修前 main 8eb473c7 實測 8)', { kind: 'gap-action-divider', value: 8 }, false],
  ['欄位顯示面板 分隔線 → ×(修前實測 8)', { kind: 'gap-divider-x', value: 8 }, false],
  ['分隔線兩側 12(規格)', { kind: 'gap-divider-x', value: 12 }, true],
  ['操作 + × 卻沒有分隔線', { kind: 'divider-count', expect: 1, got: 0 }, false],
  ['兩條分隔線(自刻 + 自動疊加)', { kind: 'divider-count', expect: 1, got: 2 }, false],
  ['只有 × 卻有分隔線', { kind: 'divider-count', expect: 0, got: 1 }, false],
  ['× 不在最右', { kind: 'x-last', ok: false }, false],
  ['標題列整列靠上、有外框按鈕(n7 實測差 2)', { kind: 'title-center', value: 2 }, false],
  ['浮層標題列分隔線 標準(修前 main 8eb473c7 實測 16;sm 28 → 應 20)', { kind: 'divider-length', value: 16, want: 20 }, false],
  ['浮層標題列分隔線 寬鬆(修前 16;32 → 應 24)', { kind: 'divider-length', value: 16, want: 24 }, false],
  ['分隔線 20(規格)', { kind: 'divider-length', value: 20, want: 20 }, true],
  ['操作列的線 13(2026-08-07 三種長度之一;最高元件 24 → 應 16)', { kind: 'row-divider-length', value: 13, want: 16 }, false],
  ['操作列的線 24(2026-08-07 三種長度之一;最高元件 24 → 應 16)', { kind: 'row-divider-length', value: 24, want: 16 }, false],
  ['操作列沒有分隔線', { kind: 'row-has-divider', got: 0 }, false],
  ['操作列兩條分隔線(兩個群組邊界)', { kind: 'row-has-divider', got: 2 }, true],
  ['操作列的線寬 2', { kind: 'row-divider-width', value: 2 }, false],
  ['操作列的線偏上 0.7', { kind: 'row-divider-center', value: -0.7 }, false],
  ['該有返回鈕卻沒有', { kind: 'has-back', expect: true, got: false }, false],
  ['返回鈕把標題列撐高 4(縮位沒套上:sm 28 − 標題行高 24)', { kind: 'back-no-grow', value: 4 }, false],
  ['返回鈕與標題相距 8(規格)', { kind: 'back-title-gap', value: 8 }, true],
  ['返回鈕與標題相距 16', { kind: 'back-title-gap', value: 16 }, false],
  ['返回鈕左緣內縮 6(包了一層 padding)', { kind: 'back-left-edge', value: 6 }, false],
]

/** 標題列以外那三處的對照組:指定的每一項 = 三處 × 兩種密度全紅,其他項全綠 */
const onlyRowKindsRed = (...kinds) => (res) => kinds.every((kind) => res.rows.filter((r) => r.kind === kind).length >= ROW_TARGETS.length * DENSITIES.length)
  && res.rows.every((r) => r.ok !== kinds.includes(r.kind))
const PAGE_SABOTAGE = [
  ['標題列以外:線固定 13px(2026-08-07 的錯)', { rowsOnly: true, css: '[data-action-divider] > *{height:13px!important;min-height:0!important}' }, onlyRowKindsRed('row-divider-length')],
  ['標題列以外:線偏上 4px、寬 2px', { rowsOnly: true, css: '[data-action-divider] > *{transform:translateY(-4px)!important;min-width:2px!important}' }, onlyRowKindsRed('row-divider-center', 'row-divider-width')],
  ['拿掉分隔線兩側 4px', { headersOnly: true, css: '[data-action-divider]{margin-left:0!important;margin-right:0!important}' },
    (res) => {
      const g = res.rows.filter((r) => r.kind === 'gap-action-divider' || r.kind === 'gap-divider-x')
      return g.length > 0 && g.every((r) => !r.ok && Math.abs(r.value - 8) <= 0.25)
        && res.rows.filter((r) => !g.includes(r) && r.kind !== 'right-edge' && r.kind !== 'gap-actions').every((r) => r.ok)
    }],
  ['藏掉分隔線', { css: '[data-action-divider]{display:none!important}' },
    (res) => {
      const d = res.rows.filter((r) => r.kind === 'divider-count')
      const rows = res.rows.filter((r) => r.kind === 'row-has-divider')
      return d.some((r) => r.expect === 1) && d.every((r) => (r.expect === 1 ? !r.ok : r.ok)) && rows.length === ROW_TARGETS.length * DENSITIES.length && rows.every((r) => !r.ok)
    }],
  ['操作區裡每顆無外框鈕各自縮位(修前寫法)', { headersOnly: true, css: '[data-slot="surface-header-actions"] [data-unbounded]{margin-top:-2px!important;margin-bottom:-2px!important}' },
    (res) => {
      const d = res.rows.filter((r) => r.kind === 'divider-length')
      return d.some((r) => !r.bounded) && d.every((r) => (r.bounded ? r.ok : !r.ok))
    }],
  ['返回鈕不縮位(拿掉負 margin)', { headersOnly: true, css: '[data-slot="surface-header-back"] [data-unbounded]{margin-top:0!important;margin-bottom:0!important}' },
    (res) => {
      const g = res.rows.filter((r) => r.kind === 'back-no-grow')
      return g.length > 0 && g.every((r) => !r.ok) && res.rows.filter((r) => !r.kind.startsWith('back-')).every((r) => r.ok)
    }],
  ['標題不往下讓到有外框按鈕的中線(BL-1450 修前)', { headersOnly: true, css: '[data-slot="surface-header"] .surface-beside-bounded{align-self:flex-start!important;margin-top:0!important}' },
    (res) => {
      const t = res.rows.filter((r) => r.kind === 'title-center')
      return t.length >= 4 && t.every((r) => !r.ok) && res.rows.filter((r) => r.kind === 'v-center').every((r) => r.ok)
    }],
]

const problems = []

// 靜態(不需要 build;先跑)
const tree = scanTree()
if (SELFTEST) {
  for (const [name, src, want] of STATIC_TABLE) {
    const n = scanSource(src).found.length
    if (n === want) console.log(`✓ 對照組 (b):${name} → ${want ? '紅' : '綠'}`)
    else problems.push(`對照組 (b):${name} 應找到 ${want} 處,實得 ${n}`)
  }
  for (const [name, p, expectOk] of JUDGE_TABLE) {
    const j = judgeProbe(p)
    if (j.ok === expectOk) console.log(`✓ 對照組 (a):${name} → ${expectOk ? '綠' : '紅'}(${j.why})`)
    else problems.push(`對照組 (a):${name} 應${expectOk ? '綠' : '紅'},實得 ${j.ok ? '綠' : '紅'}(${j.why})`)
  }
}
// 現況的判定(靜態、幾何)兩種跑法都做:--selftest 的前提就是現況全綠,所以 CI 只跑 --selftest,不另開一輪現況
for (const f of tree.found) problems.push(`${f.file}:${f.line}:${f.why}`)
console.log(`${tree.found.length ? '✗' : '✓'} 靜態:掃 ${tree.blocks} 個標題列,自刻 ${tree.found.length} 處`)
if (tree.blocks < STATIC_MIN_BLOCKS) {
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:靜態只掃到 ${tree.blocks} 個標題列(下限 ${STATIC_MIN_BLOCKS})`)
  process.exit(1)
}
// 靜態紅了也繼續量幾何,最後一起 exit 1(修前紅要兩層都看得到)
if (problems.length) console.log(`\n✗ ${SELFTEST ? 'selftest' : '浮層標題列右側按鈕位'}(靜態):\n  ${problems.join('\n  ')}`)

requireFreshStorybookBuild(S, [
  'packages/design-system/src/patterns/overlay-surface/overlay-surface.tsx',
  'packages/design-system/src/patterns/overlay-surface/overlay-surface.stories.tsx',
  'packages/design-system/src/components/Dialog/dialog.tsx',
  'packages/design-system/src/components/Sheet/sheet.tsx',
  'packages/design-system/src/components/Popover/popover.tsx',
  'packages/design-system/src/components/Button/button-group.tsx',
  'packages/design-system/src/components/Notice/notice.tsx',
  'packages/design-system/src/components/Alert/alert.tsx',
  'packages/design-system/src/components/Alert/alert.stories.tsx',
  'packages/design-system/src/components/Toast/toast.tsx',
  'packages/design-system/src/components/Toast/toast.stories.tsx',
  'packages/design-system/src/components/BulkActionBar/bulk-action-bar.tsx',
  'packages/design-system/src/components/BulkActionBar/bulk-action-bar.stories.tsx',
  'packages/design-system/src/components/DataTable/data-table-column-visibility-panel.tsx',
  'packages/design-system/src/components/DataTable/data-table-sort-manager.tsx',
  'packages/design-system/src/components/DataTable/data-table-filter-panel.tsx',
  'packages/design-system/src/components/DataTable/lib/panel-bulk-action.tsx',
  'packages/design-system/src/components/DataTable/data-table.stories.tsx',
])
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && sv.notFound.length) console.error('同源 404:', [...new Set(sv.notFound)].join(', ')) })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const page = await br.newPage({ viewport: { width: 1280, height: 900 } })
const finish = async (code) => { await br.close(); await sv.stop(); process.exit(code) }

const base = await runPages(page, sv, null)
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(base.rows, null, 1))
for (const r of base.rows) console.log(`${r.ok ? '✓' : '✗'} ${r.label}:${r.why}`)
const baseBad = base.rows.filter((r) => !r.ok)
if (baseBad.length) problems.push(`${SELFTEST ? '前提不成立(未破壞的頁面就紅):' : ''}${baseBad.length} 處右側按鈕位不符:\n    ${baseBad.map((r) => `${r.label}:${r.why}`).join('\n    ')}`)
if (base.instrument.length) {
  console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(沒量到 ≠ 沒有錯):\n  ${base.instrument.join('\n  ')}`)
  if (problems.length) console.log(`\n✗ 浮層標題列右側按鈕位:\n  ${problems.join('\n  ')}`)
  await finish(1)
}
// 前面已經紅就不跑破壞的那幾輪(跟原本「現況 && 對照組」兩支接著跑一樣:現況紅就停,先修現況)
if (SELFTEST && !problems.length) {
  for (const [name, sabotage, isRed] of PAGE_SABOTAGE) {
    const run = await runPages(page, sv, sabotage)
    if (run.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組「${name}」):\n  ${run.instrument.join('\n  ')}`); await finish(1) }
    const red = run.rows.filter((r) => !r.ok)
    if (isRed(run)) console.log(`✓ 對照組「${name}」→ ${red.length} / ${run.rows.length} 處紅${red[0] ? `(例:${red[0].label}:${red[0].why})` : ''}`)
    else problems.push(`對照組「${name}」沒有讓指定的量測紅(紅 ${red.length} / ${run.rows.length})—— 量具無效;`
      + `${run.rows.filter((r) => !r.ok).slice(0, 8).map((r) => `${r.label}:${r.why}`).join(' / ')}`)
  }
}
if (problems.length) {
  console.log(`\n✗ ${SELFTEST ? 'selftest' : '浮層標題列右側按鈕位'}:\n  ${problems.join('\n  ')}`)
  await finish(1)
}
console.log(SELFTEST
  ? `\n✓ selftest:判定表、靜態假原始碼、${PAGE_SABOTAGE.map(([name]) => name).join('、')} 各自讓閘紅 —— 量具會紅`
  : `\n✅ 浮層標題列右側按鈕位 + 其他操作列的分隔線:靜態 ${tree.blocks} 個標題列 0 自刻;${TARGETS.length + ROW_TARGETS.length} 則 story × ${DENSITIES.length} 種密度共 ${base.rows.length} 項全部在容許值內`)
await finish(0)
