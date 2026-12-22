#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// InlineEdit 傳了 renderRead 時,空值照樣顯示 placeholder(BL-105,2026-12-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`components/InlineEdit/inline-edit.spec.md`「空值」—— value 為空時 view 態顯示 placeholder + text-fg-muted,不分路徑。
// 修前:委派路徑直接 renderRead(空值),委派控件畫自己的空樣子、placeholder 不出(workspace 2026-11-30 回報,下游只好「有值才傳 renderRead」繞過)。
// 量:test-only 範例「空值:委派讀取的欄位照樣顯示佔位字」——
//   空的那一欄:看得到的字 = placeholder、掛 data-empty、字色 = text-fg-muted(與同頁 --fg-muted 探針同色)、裡面沒有委派控件的 Tag;
//   有值的那一欄(對照):照常委派,畫出 Tag「審查中」、不掛 data-empty;
//   鎖定(editable=false)的兩欄(純值 / 委派):空值 = 「-」、字色 = --foreground,不顯示 placeholder(同節「鎖定」那一句)。
// 判定是純函式 judge;`--selftest` 跑判定表(修前形狀:空的那一欄畫的是委派控件的空樣子、沒有 placeholder → 必紅)。
// 對照組:修前程式 + 本範例的建置跑主判定必紅(實跑紀錄見回報)。
//
// Run: `node scripts/gates/browser/inline-edit-empty-delegated-invariant.mjs [--selftest]`(要 storybook-static)
//
// @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#空值 「`value` 為空字串 / null(或空陣列)時,view 態顯示 `placeholder`(若有)+ `text-fg-muted`;無 placeholder 則空白。**傳了 `renderRead` 也一樣**:空值不呼叫 `renderRead`,照這一條畫」
// @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#空值 「（可以改的時候不用唯讀展示語言的半形 `-` dash——空值 = 「還沒填、點來填」。）」
// @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#空值 「**鎖定(`editable={false}`)的空值是另一種**:點不進去、不能填,所以不顯示 placeholder,照 Field 家族「不可編輯」的空值畫 `-` + `text-foreground`(`../Field/field-controls.spec.md`「null / undefined 值」,同一支 `useFieldEmptyDisplay()`),傳了 `renderRead` 也一樣。」
// @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#禁止事項 「❌ 可以改的時候,空值顯示唯讀展示的半形 `-` dash——空值 = placeholder 或空白;鎖定(`editable={false}`)才是 `-`(見「空值」)」
// @gate-contract
//   保證: InlineEdit 傳了 renderRead 時,空值的 view 態照樣顯示 placeholder(看得到的字 = placeholder、掛 data-empty、字色 = --fg-muted、
//         不呼叫 renderRead);有值時照常委派(畫出 Tag、不掛 data-empty);鎖定(editable=false)的空值是「-」、--foreground,純值與委派都是。字色與同頁 --fg-muted 探針比,不寫死色值。
//   紅: 對照組 = 把 inline-edit.tsx 的空值判斷拿掉(回到「有 renderRead 就委派」)的建置:空的那一欄畫成委派控件的空樣子、沒有 placeholder → 紅並指名那一欄
//       (BL-105 commit a8dddfc7 訊息);--selftest 判定表的修前形狀必紅,meta-test scripts/tests/gates/browser/test-inline-edit-empty-delegated-invariant.mjs 兩面都跑。
//   綠: 修後建置必綠;量的是靜態 DOM(文字、屬性、computed color),先等範例的欄位出現再量,等不到 = 儀器失效;重跑結果相同,不依賴時序。

import { join } from 'node:path'

/** @returns {string[]} 不符的那幾條 */
export function judge(m) {
  const bad = []
  if (!m.empty || !m.filled) return ['量不到兩欄(範例改了?)']
  if (m.empty.text !== '設定優先級…') bad.push(`空的那一欄看得到的字「${m.empty.text}」≠ placeholder「設定優先級…」`)
  if (!m.empty.dataEmpty) bad.push('空的那一欄沒掛 data-empty')
  if (m.empty.color !== m.mutedColor) bad.push(`空的那一欄字色 ${m.empty.color} ≠ --fg-muted ${m.mutedColor}`)
  if (m.empty.hasTag) bad.push('空的那一欄畫了委派控件的 Tag(renderRead 被呼叫)')
  if (!m.filled.hasTag || !m.filled.text.includes('審查中')) bad.push(`有值的那一欄應照常委派畫出 Tag「審查中」,量到「${m.filled.text}」`)
  if (m.filled.dataEmpty) bad.push('有值的那一欄不該掛 data-empty')
  for (const [name, locked] of [['純值', m.lockedPlain], ['委派', m.lockedDelegated]]) {
    if (!locked) { bad.push(`量不到鎖定的${name}欄(範例改了?)`); continue }
    if (locked.text !== '-') bad.push(`鎖定(editable=false)的${name}欄空值顯示「${locked.text}」≠「-」`)
    if (locked.color !== m.foregroundColor) bad.push(`鎖定的${name}欄空值字色 ${locked.color} ≠ --foreground ${m.foregroundColor}`)
  }
  return bad
}

const MUTED = 'oklch(0.5 0 0)'
const FOREGROUND = 'oklch(0.2 0 0)'
const LOCKED = { text: '-', dataEmpty: true, color: FOREGROUND, hasTag: false }
const GOOD = { mutedColor: MUTED, foregroundColor: FOREGROUND, lockedPlain: LOCKED, lockedDelegated: LOCKED, empty: { text: '設定優先級…', dataEmpty: true, color: MUTED, hasTag: false }, filled: { text: '審查中', dataEmpty: false, color: 'x', hasTag: true } }
const TABLE = [
  ['正確形狀', GOOD, true],
  ['修前形狀:空的那一欄是委派控件的空樣子、沒有 placeholder', { ...GOOD, empty: { text: '-', dataEmpty: false, color: 'oklch(0.2 0 0)', hasTag: false } }, false],
  ['空的那一欄畫了 Tag', { ...GOOD, empty: { ...GOOD.empty, hasTag: true } }, false],
  ['有值的那一欄沒有委派', { ...GOOD, filled: { text: 'in-review', dataEmpty: false, color: 'x', hasTag: false } }, false],
  ['修前形狀:鎖定的純值欄顯示叫人填的 placeholder', { ...GOOD, lockedPlain: { ...LOCKED, text: '新增備註…', color: MUTED } }, false],
  ['修前形狀:鎖定的委派欄顯示叫人填的 placeholder', { ...GOOD, lockedDelegated: { ...LOCKED, text: '設定狀態…', color: MUTED } }, false],
  ['量不到', { mutedColor: MUTED, empty: null, filled: null }, false],
]
function selftest() {
  let f = 0
  for (const [name, m, want] of TABLE) { const pass = judge(m).length === 0; if (pass !== want) f++; console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`) }
  return f
}
if (process.argv.includes('--selftest')) { const f = selftest(); process.exit(f ? 1 : 0) }

const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild } = await import('../../lib/launch-browser.mjs')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符'); process.exit(2) }
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: 1280, height: 800 } })
const ID = 'design-system-components-inlineedit-展示--empty-delegated-read-contract'
try { await openStory(pg, `${sv.origin}/iframe.html?id=${ID}&viewMode=story`, { waitFor: '[data-probe="filled"] [data-editing="false"]', settleFrames: 10, notFound: sv.notFound }) }
catch (e) { if (!(e instanceof StoryRenderInstrumentError)) throw e; console.error(`✗ INSTRUMENT-FAIL ${e.message}`); await br.close(); await sv.stop(); process.exit(1) }
const m = await pg.evaluate(() => {
  const probe = document.createElement('span'); probe.style.color = 'var(--fg-muted)'; document.body.appendChild(probe)
  const mutedColor = getComputedStyle(probe).color
  probe.style.color = 'var(--foreground)'
  const foregroundColor = getComputedStyle(probe).color; probe.remove()
  const read = (sel) => {
    const host = document.querySelector(`${sel} [data-editing="false"]`)
    if (!host) return null
    const emptyEl = host.querySelector('[data-empty]')
    const textEl = emptyEl ?? host
    return {
      text: (host.innerText ?? '').trim(),
      dataEmpty: emptyEl?.getAttribute('data-empty') === 'true',
      color: getComputedStyle(emptyEl ?? host).color,
      hasTag: !!host.querySelector('[data-tag-root]'),
      _t: textEl.tagName,
    }
  }
  return { mutedColor, foregroundColor, empty: read('[data-probe="empty"]'), filled: read('[data-probe="filled"]'), lockedPlain: read('[data-probe="locked-plain"]'), lockedDelegated: read('[data-probe="locked-delegated"]') }
})
await br.close(); await sv.stop()
const bad = judge(m)
console.log(JSON.stringify(m))
for (const b of bad) console.log(`✗ ${b}`)
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : '\n✓ 全部通過(空值委派欄位顯示 placeholder;有值照常委派;鎖定的空值是「-」)')
process.exit(bad.length ? 1 : 0)
