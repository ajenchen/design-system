#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「**讀屏播報念名稱 + 位置;沒有名稱只念種類 + 位置;永不念內部 id**」 sha:b1a09cc5f017
 * @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「呼叫端傳種類(`'row' | 'column' | 'sort' | 'item' | 'tab'`,產品自己的種類傳 `{ text }`),不傳寫死的字。」 sha:b1a09cc5f017
 * @implements-reviewed 2026-12-20: 共同 invariant 段只在第 1 條後面加一段「overlay 一律經 `lib/drag-overlay-portal.tsx` `DragOverlayPortal` 掛到 `body`」(BL-023,拖影掛在哪);本閘量的播報句與它無關,判定不變
 * @gate-contract
 *   保證: (靜態)DS 原始碼每個 `<DndContext` 都把 `useDragAccessibility` 的 `accessibility` 整份交給 dnd-kit、渲染 `{<x>.liveRegion}`、
 *         設了 `sensors`,而且有傳 `describe`(念名稱與位置),拖曳結果的名字不拿 dnd-kit 的 id 充數;
 *         (執行)`lib/drag-announcements.ts` 的 `useDragAccessibility` 真的照 BL-085 / 研究 158 D2 甲說話 —— 用 esbuild 把 DS 原始碼打包,
 *         react-dom/server 渲染探針元件、在渲染中觸發四個播報鈎子,讀 polite 區域的字:
 *         EN-sentences:包 I18nProvider `drag-announcements` 英文字表 → 提起 / 移過 / 放下 / 取消四句都是那份英文、沒有中文,種類字也換;
 *         EN-instructions:同一份字表 → 交給 dnd-kit 的操作說明換成英文;
 *         NAME-POS:不包 provider、`describe` 給名字 → 四句念名字,放下句帶「第 n 項,共 m 項」,不念 id;
 *         NO-NAME:`describe` 只給位置 → 只念種類與位置,不念 id;
 *         HONEST:沒有真的重排(outcome = null)→「未變更順序」;移到不能放的地方 →「目前不在可放置的位置」;
 *         PENDING:寫回要等結果(getOutcome 回 'pending',2026-12-06 BL-257)→ 放下那一刻不念,結果出來 announceUnchanged / announceMoved 才念;
 *         KEYBOARD:`keyboard` 三種 —— 'tab-list'(分頁列)與 'none'(只有指標,例:看板卡片;2026-12-05)的提起句只念放開放下、Esc 取消,
         操作說明各念自己那一段('none' 不教任何鍵);'grab'(預設)明寫與不傳同一套、加新值後舊值不變;
         DESTINATION:放下結果帶目的地容器(`DragOutcome.destination` 字串,看板的欄;BL-184。樹狀換了上層用 `{ parent }`,2026-12-06 BL-250 起 TreeView 也是)→ 放下句念「到『X』」,
 *         繁中預設、測試字表、DS 出貨的英文字表(`EN_US_LABELS`)三份都念。
 *   紅: 任一 DndContext 少接線、少 describe、或拿 `String(active.id)` 當名字 → 指名檔:行 exit 1;任一執行格不符 → 逐格點名 exit 1。
 *       `--selftest`:靜態合成違規逐一必須被抓到;執行面每個根因突變(修前寫法:提起 / 取消念 active.id、移過念 over.id、不讀 I18nProvider、
 *       操作說明不讀字表、放下句丟掉位置、放下句丟掉目的地容器、沒重排也說已移動、種類字寫死)必須**剛好**紅它負責的格,而且每一格都被某個突變弄紅過。
 *   綠: 現行原始碼靜態掃描 0 筆、五格全符合。打包 / 執行失敗、探針沒有輸出、突變錨點對不到 = 儀器失效(INSTRUMENT-FAIL,exit 2),不讀成通過。
 *   註: 不需要瀏覽器也不需要 storybook(CI verify-static 的「Focus and drag invariants (static)」那一步就跑得動)。
 *       `--root=<樹>`:執行面改量另一份原始碼樹(修前樹實跑用;靜態掃描照舊掃本 repo)。
 */
// ═══════════════════════════════════════════════════════════════════════════
// Drag announcement invariant — 防「DndContext 沒接播報」回流 + 播報念名稱 + 位置、可換語言
// ═══════════════════════════════════════════════════════════════════════════
//
// 2026-09-07:全 DS 4 個 DndContext 先前沒有任何一個傳 `accessibility`,於是吃
// dnd-kit 的英文預設播報,而且它從自己的生命週期發 —— 我們的守衛 return 掉、
// 根本沒重排時,螢幕閱讀器仍會聽到「已放到 X」(對輔助科技宣稱假結果)。
// 修完之後這支閘防止未來新增 DndContext 時漏接。
//
// 2026-12-01(BL-085):播報寫死繁中、念內部 id(「已提起列『row_8f3a』」)。改成字經 I18nProvider、念名稱 + 位置之後,
// 只有靜態掃描量不到「說出來的字」—— 加執行面五格與對照組(待辦原文:「閘 drag-announcement-invariant 擴英文 + 名稱兩格與對照組」)。
//
// 形狀照 `scripts/gates/static/agent-panel-fixed-anatomy-invariant.mjs`:純靜態掃描 + selftest;執行面照 `scripts/tools/i18n-labels-override-invariant.mjs` 的 SSR 那一半。

import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path, { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'
import { InstrumentError, REPO_ROOT, bundleDsHarness, mutantFor, replaceOnce, resolveSourceRoot } from '../../lib/ds-source-harness.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

// 路徑含中文 → 必須用 fileURLToPath 解碼,不能用 .pathname(會留下 %E6 這種百分號編碼)
const ROOT = fileURLToPath(new URL('../../../packages/design-system/src', import.meta.url))

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (name.endsWith('.tsx') && !name.includes('.stories.')) out.push(p)
  }
  return out
}

/**
 * 回傳 [{file, line, missing}] —— 有 `<DndContext` 卻少了必要 prop 的位置。
 *
 * 兩個必要 prop,少任何一個都是**靜默**壞掉:
 *   `accessibility={{ announcements`  少了 → 吃 dnd-kit 英文預設,且它從自己的生命週期發,
 *                                      守衛 return 掉時仍會播假的成功訊息
 *   `sensors`                          少了 → 吃預設 PointerSensor(**零距離即啟動**),
 *                                      使用者只想點一下,零位移就觸發拖曳 + 兩則 assertive 播報
 *                                      (2026-09-07 C4:欄位顯示面板與排序面板都中)
 */
// 2026-09-27(待辦總帳 OE10):播報改走 `useDragAccessibility` 的 **polite** 區域 —— dnd-kit 自己的 live region
// 寫死 assertive(`@dnd-kit/accessibility` LiveRegion),每到一個落點就打斷螢幕閱讀器。所以判準從
// 「有沒有 accessibility={{ announcements }}」換成三件事:(1) 檔案有呼叫 `useDragAccessibility(`;
// (2) `<DndContext … accessibility={<x>.accessibility}` 把 hook 的物件整份交給 dnd-kit(不准再直傳 announcements ——
// 那條路的文字會落在 assertive 區域);(3) 檔案有渲染 `{<x>.liveRegion}`(沒渲染 = 整趟拖曳無聲,靜默)。
// 2026-12-01(BL-085)再加兩件:(4) `useDragAccessibility({ … describe … })` 有傳 —— 沒傳 = 提起 / 移過 / 取消只念種類,
// 產品明明有名字卻沒念(靜默);(5) 名字不得是 `String(active.id)` / `String(over.id)`(修前念內部 id 的寫法)。
export function findUnannouncedDndContexts(files) {
  const bad = []
  for (const f of files) {
    const src = readFileSync(f, 'utf8')
    if (!src.includes('<DndContext')) continue
    const usesHook = /\buseDragAccessibility\(/.test(src)
    const passesDescribe = /\buseDragAccessibility\(\{[\s\S]{0,600}?\bdescribe\b/.test(src)
    const namesFromId = /\bname:\s*String\(\s*(?:active|over|item)\.id\s*\)/.test(src)
    const rendersLiveRegion = /\{\s*[A-Za-z_$][\w$]*\.liveRegion\s*\}/.test(src)
    const lines = src.split('\n')
    lines.forEach((l, i) => {
      if (!l.includes('<DndContext')) return
      // 看這個 JSX 開標籤到 `>` 為止的區塊內有沒有 accessibility。區塊的終點是下面那三種收尾;上限只防失控掃描。
      // 2026-12-04(BL-084):DataTable 的開標籤帶多段註解,多一個 onDragMove 後 accessibility 落在第 31 行 —— 舊上限 30 把
      // 「有接線、只是標籤長」誤判成缺線(假紅);上限放寬到 80,判準(到收尾為止有沒有那個 prop)不變。
      let block = ''
      for (let j = i; j < Math.min(i + 80, lines.length); j++) {
        block += lines[j] + '\n'
        if (/^\s*>\s*$/.test(lines[j]) || /accessibility=\{[^}]*\}\s*>/.test(lines[j]) || lines[j].includes('announcements }}>')) break
      }
      const missing = []
      if (/accessibility=\{\{\s*announcements/.test(block)) missing.push('accessibility={{ announcements }} 直傳給 dnd-kit(文字會落在它寫死的 assertive 區域)')
      else if (!/accessibility=\{[A-Za-z_$][\w$]*\.accessibility\}/.test(block)) missing.push('accessibility={<hook>.accessibility}')
      if (!usesHook) missing.push('useDragAccessibility(…)(lib/drag-announcements.ts)')
      else if (!passesDescribe) missing.push('useDragAccessibility({ describe })(念名稱與位置,BL-085)')
      if (namesFromId) missing.push('名字拿 dnd-kit 的 id 充數(name: String(active.id);D2:永不念內部 id)')
      if (!rendersLiveRegion) missing.push('{<hook>.liveRegion} 沒渲染(polite 區域不在 DOM = 整趟拖曳無聲)')
      if (!/\bsensors=\{/.test(block)) missing.push('sensors(啟動門檻)')
      if (missing.length) bad.push({ file: f.replace(ROOT, 'src'), line: i + 1, missing: missing.join(' + ') })
    })
  }
  return bad
}

function staticSelftest() {
  const good = 'const drag = useDragAccessibility({ getOutcome, kind: "row", describe: (item) => describeItem(item) })\n'
  const cases = [
    { src: '<DndContext\n  onDragEnd={x}\n>', shouldFail: true },
    { src: good + '<DndContext\n  onDragEnd={x}\n  accessibility={drag.accessibility}\n>\n{drag.liveRegion}', shouldFail: true },  // 缺 sensors
    { src: good + '<DndContext\n  sensors={s}\n  onDragEnd={x}\n>\n{drag.liveRegion}', shouldFail: true },  // 缺播報
    { src: '<DndContext sensors={s} onDragEnd={x} accessibility={{ announcements }}>', shouldFail: true },  // 舊寫法:直傳 → assertive
    { src: good + '<DndContext sensors={s} onDragEnd={x} accessibility={drag.accessibility}>', shouldFail: true },  // 沒渲染 liveRegion
    { src: '<DndContext sensors={s} onDragEnd={x} accessibility={drag.accessibility}>\n{drag.liveRegion}', shouldFail: true },  // 沒呼叫 hook
    // BL-085:沒傳 describe(名稱與位置)
    { src: 'const drag = useDragAccessibility({ getOutcome, kind: "row" })\n<DndContext sensors={s} onDragEnd={x} accessibility={drag.accessibility}>\n  {drag.liveRegion}\n</DndContext>', shouldFail: true },
    // BL-085:名字拿 id 充數(修前寫法)
    { src: good + 'outcomeRef.current = { kind: "row", name: String(active.id) }\n<DndContext sensors={s} onDragEnd={x} accessibility={drag.accessibility}>\n  {drag.liveRegion}\n</DndContext>', shouldFail: true },
    { src: good + '<DndContext sensors={s} onDragEnd={x} accessibility={drag.accessibility}>\n  {drag.liveRegion}\n</DndContext>', shouldFail: false },
    { src: good + '<DndContext\n  sensors={s}\n  onDragEnd={x}\n  accessibility={drag.accessibility}\n>\n  {node}\n  {drag.liveRegion}', shouldFail: false },
    // describe 跨行、寫在 getOutcome 之後幾行
    { src: 'const drag = useDragAccessibility({\n  getOutcome: () => ref.current,\n  kind: "sort",\n  describe: (item) => ({ name: nameOf(item.id) }),\n})\n<DndContext sensors={s} onDragEnd={x} accessibility={drag.accessibility}>\n  {drag.liveRegion}\n</DndContext>', shouldFail: false },
    // 2026-12-04:開標籤帶一長串註解(40 行),accessibility 在收尾前 → 通過;同一個長標籤少了 accessibility → 照樣紅
    { src: good + '<DndContext\n  sensors={s}\n' + '  // 註解\n'.repeat(40) + '  onDragEnd={x}\n  accessibility={drag.accessibility}\n>\n  {drag.liveRegion}', shouldFail: false },
    { src: good + '<DndContext\n  sensors={s}\n' + '  // 註解\n'.repeat(40) + '  onDragEnd={x}\n>\n  {drag.liveRegion}', shouldFail: true },
    { src: 'no dnd here', shouldFail: false },
  ]
  let ok = true
  cases.forEach((c, i) => {
    const tmp = join(process.env.TMPDIR || '/tmp', `dai-selftest-${i}.tsx`)
    writeFileSync(tmp, c.src)
    const got = findUnannouncedDndContexts([tmp]).length > 0
    if (got !== c.shouldFail) { console.error(`靜態 selftest ${i} FAIL: 預期 ${c.shouldFail} 實得 ${got}`); ok = false }
  })
  console.log(ok ? `✓ 靜態 selftest ${cases.length}/${cases.length} 通過` : '✗ 靜態 selftest 失敗')
  return ok
}

// ── 執行面:打包 DS 原始碼、SSR 渲染探針、讀 polite 區域的字 ──────────────────────────────────

const SOURCE_ROOT = resolveSourceRoot()
const DRAG = 'lib/drag-announcements.ts'
/** 不得被念出來的內部 id(被拖的列 / 拖到的列) */
const ACTIVE_ID = 'row_8f3a'
const OVER_ID = 'row_77c1'
/** 被拖的列前面那一列(可排序清單往前移過它 = 「之前」;BL-171) */
const BEFORE_ID = 'row_12aa'
const NAMES = { [ACTIVE_ID]: 'Acme Corp', [OVER_ID]: 'Globex', [BEFORE_ID]: 'Initech' }
/** 此刻的位置(over 那一列在第 3 項、前一列在第 1 項)與放下後的位置 / 總數 */
const POSITIONS = { [ACTIVE_ID]: 2, [OVER_ID]: 3, [BEFORE_ID]: 1 }
const LANDED = { position: 3, count: 10 }
/** 測試自己寫的一份英文字表(研究 158 第 4 節「拖曳播報」那四句的結構;不是 DS 出貨的英文) */
const EN_SRC = `{
  kindRow: 'row', kindColumn: 'column', kindSort: 'sort', kindItem: 'item',
  pickedUp: ({ kind, name }: { kind: string; name?: string }) => 'Picked up ' + kind + (name ? ' ' + name : '') + '. Use the arrow keys to move, press Space or Enter to drop, or press Escape to cancel.',
  movedOver: ({ name, position }: { name?: string; position?: number }) => name ? 'Moved over ' + name : position ? 'Moved over position ' + position : 'Moved over a drop target',
  notOverTarget: 'Not over a drop target',
  unchanged: 'Order unchanged',
  moved: ({ kind, name, destination, position, count }: { kind: string; name?: string; destination?: string; position?: number; count?: number }) => 'Moved ' + kind + (name ? ' ' + name : '') + (destination ? ' to ' + destination : '') + (position && count ? (destination ? ', position ' : ' to position ') + position + ' of ' + count : ''),
  canceled: ({ kind, name }: { kind: string; name?: string }) => 'Move canceled. ' + kind + (name ? ' ' + name : '') + ' returned to its original position.',
  instructions: 'Press Space or Enter to pick up. Use the arrow keys to move, then press Space or Enter again to drop. Press Escape to cancel.',
  tabListInstructions: 'Press Ctrl+Shift+Page Up to move the tab left, or Ctrl+Shift+Page Down to move it right.',
  pickedUpPointer: ({ kind, name }: { kind: string; name?: string }) => 'Picked up ' + kind + (name ? ' ' + name : '') + '. Release to drop, or press Escape to cancel.',
  pointerInstructions: 'Drag to where you want it, then release to drop.',
}`
/** 分頁列的操作說明(keyboard: 'tab-list'):英文 = 上面這份字表、繁中 = DS 預設 */
const TAB_LIST_EXPECT = {
  en: 'Press Ctrl+Shift+Page Up to move the tab left, or Ctrl+Shift+Page Down to move it right.',
  zh: '按 Ctrl+Shift+Page Up 把分頁往左移,按 Ctrl+Shift+Page Down 往右移。',
}
/** 分頁列(keyboard: 'tab-list')的提起句:只有指標拖曳,不教抓取模式的鍵(2026-12-01 規格核對:修前念「用方向鍵移動,按空白鍵或 Enter 放下」) */
const TAB_LIST_PICKUP_EXPECT = {
  en: 'Picked up row Acme Corp. Release to drop, or press Escape to cancel.',
  zh: '已提起列『Acme Corp』,拖到要放的位置後放開,按 Esc 取消',
}
/** 只有指標拖曳(keyboard: 'none',例:看板卡片;2026-12-05 下游回報)的操作說明:英文 = 上面這份字表、繁中 = DS 預設;不教任何鍵 */
const POINTER_EXPECT = {
  en: 'Drag to where you want it, then release to drop.',
  zh: '按住拖到要放的位置後放開。',
}
/** 抓取模式(keyboard: 'grab',預設)的繁中操作說明 —— 加了 'none' 之後舊值不得變(DS 預設) */
const GRAB_INSTRUCTIONS_ZH = '按空白鍵或 Enter 提起,用方向鍵移動,再按空白鍵或 Enter 放下;按 Esc 取消。'
const EN_EXPECT = {
  start: 'Picked up row Acme Corp. Use the arrow keys to move, press Space or Enter to drop, or press Escape to cancel.',
  over: 'Moved over Globex',
  end: 'Moved row Acme Corp to position 3 of 10',
  cancel: 'Move canceled. row Acme Corp returned to its original position.',
  instructions: 'Press Space or Enter to pick up. Use the arrow keys to move, then press Space or Enter again to drop. Press Escape to cancel.',
}
/** DS 預設(繁中)的期望字:名稱 + 位置 / 只有位置(lib/drag-announcements.ts DRAG_ANNOUNCEMENT_DEFAULT_LABELS) */
const ZH_NAMED = {
  start: '已提起列『Acme Corp』,用方向鍵移動,按空白鍵或 Enter 放下,按 Esc 取消',
  over: '移到『Globex』的位置',
  end: '已移動列『Acme Corp』,第 3 項,共 10 項',
  cancel: '已取消移動列『Acme Corp』,回到原位',
}
/** 放下到另一個容器(BL-184;consumer 原例「Moved P9-4 to In progress」):繁中預設 / 測試字表 / DS 出貨的英文字表 */
const DESTINATION = 'In progress'
const DEST_EXPECT = {
  zh: '已移動列『Acme Corp』到『In progress』,第 3 項,共 10 項',
  en: 'Moved row Acme Corp to In progress, position 3 of 10',
  enUs: 'Moved row Acme Corp to In progress, position 3 of 10',
}
const ZH_UNNAMED = {
  start: '已提起列,用方向鍵移動,按空白鍵或 Enter 放下,按 Esc 取消',
  over: '移到第 3 項的位置',
  end: '已移動列,第 3 項,共 10 項',
  cancel: '已取消移動列,回到原位',
}

const PROBE = `
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { useDragAccessibility, type DragOutcome, type DragItemRef } from '@/design-system/lib/drag-announcements'
import { EN_US_LABELS } from '@/design-system/lib/i18n/en-us'

const NAMES: Record<string, string> = ${JSON.stringify(NAMES)}
const POSITIONS: Record<string, number> = ${JSON.stringify(POSITIONS)}
const ACTIVE = { id: '${ACTIVE_ID}', data: { current: { type: 'row' } } }
const OVER = { id: '${OVER_ID}', data: { current: { type: 'row' } } }
const BEFORE = { id: '${BEFORE_ID}', data: { current: { type: 'row' } } }
const EN = { 'drag-announcements': ${EN_SRC} }
type Step = 'start' | 'over' | 'over-before' | 'start-self' | 'end' | 'cancel' | 'unchanged' | 'not-over' | 'pending' | 'pending-unchanged' | 'pending-moved'

// 每個場景只在第一次渲染時觸發一次鈎子(鈎子在渲染中 setState = render-phase update,React 立刻用新狀態重畫這個元件)
const fired = new Set<string>()
function Probe({ id, step, named, sortable, keyboard, destination }: { id: string; step: Step; named: boolean; sortable?: boolean; keyboard?: 'grab' | 'tab-list' | 'none'; destination?: string }) {
  const outcome: DragOutcome | null = step === 'unchanged' ? null : { kind: 'row', name: named ? NAMES['${ACTIVE_ID}'] : undefined, destination, ...${JSON.stringify(LANDED)} }
  const drag = useDragAccessibility({
    // 寫回要等結果(BL-257 (b)):pending 系列場景放下時回 'pending'
    getOutcome: () => (step.startsWith('pending') ? 'pending' : outcome),
    kind: (active) => (active.data?.current?.type === 'column' ? 'column' : 'row'),
    describe: (item: DragItemRef) => ({ name: named ? NAMES[String(item.id)] : undefined, position: POSITIONS[String(item.id)] }),
    sortable,
    keyboard,
  })
  if (!fired.has(id)) {
    fired.add(id)
    const a = drag.accessibility.announcements
    if (step === 'start' || step === 'start-self') a.onDragStart({ active: ACTIVE })
    // 可排序清單一提起,dnd-kit 第一則 onDragOver 的落點就是被拖的那一項自己(BL-171 (a))
    if (step === 'start-self') a.onDragOver({ active: ACTIVE, over: ACTIVE })
    if (step === 'over') a.onDragOver({ active: ACTIVE, over: OVER })
    if (step === 'over-before') a.onDragOver({ active: ACTIVE, over: BEFORE })
    if (step === 'not-over') a.onDragOver({ active: ACTIVE, over: null })
    if (step === 'end' || step === 'unchanged') a.onDragEnd()
    if (step === 'cancel') a.onDragCancel({ active: ACTIVE })
    // 寫回要等結果:提起 → 放下(pending,不念)→ 結果出來由呼叫端念(BL-257 (b);DataTable onRowMove / onRowReorder 回 Promise)
    if (step.startsWith('pending')) { a.onDragStart({ active: ACTIVE }); a.onDragEnd() }
    if (step === 'pending-unchanged') drag.announceUnchanged()
    if (step === 'pending-moved' && outcome) drag.announceMoved(outcome)
  }
  return <section>{drag.liveRegion}<i data-instructions="">{drag.accessibility.screenReaderInstructions.draggable}</i></section>
}

const out: Record<string, { live: string; instructions: string }> = {}
const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const scene = (id: string, el: React.ReactElement) => {
  const html = renderToStaticMarkup(el)
  const live = html.match(/data-drag-live-region="">([^<]*)</)
  const instructions = html.match(/data-instructions="">([^<]*)</)
  out[id] = { live: live ? decode(live[1]) : '<NO-LIVE-REGION>', instructions: instructions ? decode(instructions[1]) : '<NO-INSTRUCTIONS>' }
}
for (const step of ['start', 'over', 'end', 'cancel'] as Step[]) {
  scene('en-' + step, <I18nProvider labels={EN}><Probe id={'en-' + step} step={step} named /></I18nProvider>)
  scene('zh-named-' + step, <Probe id={'zh-named-' + step} step={step} named />)
  scene('zh-unnamed-' + step, <Probe id={'zh-unnamed-' + step} step={step} named={false} />)
}
scene('zh-unchanged', <Probe id="zh-unchanged" step="unchanged" named />)
scene('zh-not-over', <Probe id="zh-not-over" step="not-over" named />)
scene('zh-pending', <Probe id="zh-pending" step="pending" named />)
scene('zh-pending-unchanged', <Probe id="zh-pending-unchanged" step="pending-unchanged" named />)
scene('zh-pending-moved', <Probe id="zh-pending-moved" step="pending-moved" named />)
scene('zh-self', <Probe id="zh-self" step="start-self" named sortable />)
scene('zh-sortable-after', <Probe id="zh-sortable-after" step="over" named sortable />)
scene('zh-sortable-before', <Probe id="zh-sortable-before" step="over-before" named sortable />)
scene('en-tab-list', <I18nProvider labels={EN}><Probe id="en-tab-list" step="start" named keyboard="tab-list" /></I18nProvider>)
scene('zh-tab-list', <Probe id="zh-tab-list" step="start" named keyboard="tab-list" />)
scene('en-none', <I18nProvider labels={EN}><Probe id="en-none" step="start" named keyboard="none" /></I18nProvider>)
scene('zh-none', <Probe id="zh-none" step="start" named keyboard="none" />)
scene('zh-grab', <Probe id="zh-grab" step="start" named keyboard="grab" />)
scene('zh-dest-end', <Probe id="zh-dest-end" step="end" named destination="${DESTINATION}" />)
scene('en-dest-end', <I18nProvider labels={EN}><Probe id="en-dest-end" step="end" named destination="${DESTINATION}" /></I18nProvider>)
scene('enus-dest-end', <I18nProvider labels={EN_US_LABELS}><Probe id="enus-dest-end" step="end" named destination="${DESTINATION}" /></I18nProvider>)
process.stdout.write(JSON.stringify(out))
`

async function measure(mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: PROBE, harnessName: 'drag-announcement-probe.tsx', mutate, platform: 'node', format: 'cjs' })
  const dir = mkdtempSync(path.join(tmpdir(), 'drag-announcement-'))
  if (!dir || !existsSync(dir)) throw new InstrumentError('mkdtemp 失敗(回空)')
  const file = path.join(dir, 'probe.cjs')
  writeFileSync(file, code)
  const run = spawnSync(process.execPath, [file], { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, env: { ...process.env, NODE_PATH: path.join(REPO_ROOT, 'node_modules') } })
  if (run.status !== 0) throw new InstrumentError(`探針執行失敗:${String(run.stderr).split('\n').find((l) => l.trim()) ?? '(沒有輸出)'}`)
  let out
  try { out = JSON.parse(run.stdout.trim()) } catch { throw new InstrumentError('探針沒有輸出 JSON(儀器失效)') }
  // 每一格都要真的說了話:空字串 = 鈎子沒觸發或 polite 區域沒更新(量具沒在看),不是「沒念 id」的證據
  for (const [name, v] of Object.entries(out)) {
    if (!v.live || v.live.startsWith('<NO-')) throw new InstrumentError(`場景 ${name} 的 polite 區域是空的 —— 量具沒在看`)
    if (!v.instructions || v.instructions.startsWith('<NO-')) throw new InstrumentError(`場景 ${name} 讀不到操作說明`)
  }
  return out
}

const CJK = /[㐀-鿿豈-﫿]/
const steps = ['start', 'over', 'end', 'cancel']
const noId = (o) => Object.values(o).every((v) => !v.live.includes(ACTIVE_ID) && !v.live.includes(OVER_ID))

/** 契約格:id → 場景輸出 → 通過與否。判定只有這一份(基準與每個突變共用,M37) */
const ROWS = [
  ['EN-sentences', 'I18nProvider drag-announcements 英文字表 → 提起 / 移過 / 放下 / 取消四句都是那份英文(種類字也換),沒有中文',
    (o) => steps.every((s) => o['en-' + s].live === EN_EXPECT[s] && !CJK.test(o['en-' + s].live))],
  ['EN-instructions', 'I18nProvider drag-announcements.instructions → 交給 dnd-kit 的操作說明換成英文',
    (o) => steps.every((s) => o['en-' + s].instructions === EN_EXPECT.instructions)],
  ['NAME-POS', 'describe 給名字(不包 provider)→ 四句念名字,放下句「第 3 項,共 10 項」,全部不念內部 id',
    (o) => steps.every((s) => o['zh-named-' + s].live === ZH_NAMED[s]) && noId(o)],
  ['NO-NAME', 'describe 只給位置 → 只念種類與位置(「已移動列,第 3 項,共 10 項」「移到第 3 項的位置」),不念內部 id',
    (o) => steps.every((s) => o['zh-unnamed-' + s].live === ZH_UNNAMED[s]) && noId(o)],
  ['HONEST', '沒有真的重排 →「未變更順序」;移到不能放的地方 →「目前不在可放置的位置」',
    (o) => o['zh-unchanged'].live === '未變更順序' && o['zh-not-over'].live === '目前不在可放置的位置'],
  // 比對同一支程式念出的句子(提起句、放下句),不寫死字 —— 改提起 / 放下措辭的突變不會連帶弄紅這一格(每個突變只紅它負責的格)
  ['PENDING', "寫回要等結果(getOutcome 回 'pending')→ 放下那一刻不念(polite 區域留著提起句);結果出來呼叫端 announceUnchanged →「未變更順序」、announceMoved → 與同步放下同一句(2026-12-06 BL-257 (b))",
    (o) => o['zh-pending'].live === o['zh-named-start'].live && o['zh-pending-unchanged'].live === '未變更順序' && o['zh-pending-moved'].live === o['zh-named-end'].live],
  ['SELF-SILENT', '提起後第一則 onDragOver 的落點是被拖的那一項自己 → 不念,polite 區域留著提起句(BL-171 (a);修前念「移到『Acme Corp』上方」蓋掉提起句)',
    (o) => o['zh-self'].live === ZH_NAMED.start],
  ['SORTABLE-PLACEMENT', '可排序清單(sortable)移過後一項念「之後」、前一項念「之前」(與方向無關;BL-171 (b),修前一律「上方」)',
    (o) => o['zh-sortable-after'].live === '移到『Globex』之後' && o['zh-sortable-before'].live === '移到『Initech』之前'],
  ['DESTINATION', '放下結果帶目的地容器(看板的欄;BL-184)→ 放下句念「到『In progress』」:繁中預設、測試英文字表、DS 出貨的英文字表都念,位置照念',
    (o) => o['zh-dest-end'].live === DEST_EXPECT.zh && o['en-dest-end'].live === DEST_EXPECT.en && o['enus-dest-end'].live === DEST_EXPECT.enUs],
  ['TAB-LIST-INSTRUCTIONS', "keyboard: 'tab-list' → 操作說明念分頁列的鍵(Ctrl+Shift+Page Up / Page Down),經 I18nProvider 換英文",
    (o) => o['en-tab-list'].instructions === TAB_LIST_EXPECT.en && o['zh-tab-list'].instructions === TAB_LIST_EXPECT.zh],
  ['TAB-LIST-PICKUP', "keyboard: 'tab-list' → 提起句只念放開放下、Esc 取消(不教抓取模式的方向鍵 / 空白鍵 / Enter;分頁列只有指標拖曳),經 I18nProvider 換英文",
    (o) => o['zh-tab-list'].live === TAB_LIST_PICKUP_EXPECT.zh && o['en-tab-list'].live === TAB_LIST_PICKUP_EXPECT.en],
  ['POINTER-ONLY-INSTRUCTIONS', "keyboard: 'none'(只有指標拖曳,鍵盤走別的路)→ 操作說明只說指標怎麼拖、不教任何鍵,經 I18nProvider 換英文",
    (o) => o['en-none'].instructions === POINTER_EXPECT.en && o['zh-none'].instructions === POINTER_EXPECT.zh],
  ['POINTER-ONLY-PICKUP', "keyboard: 'none' → 提起句只念放開放下、Esc 取消(與分頁列同一句),經 I18nProvider 換英文",
    (o) => o['zh-none'].live === TAB_LIST_PICKUP_EXPECT.zh && o['en-none'].live === TAB_LIST_PICKUP_EXPECT.en],
  ['GRAB-UNCHANGED', "keyboard: 'grab' 明寫與不傳同一套(加了 'none' 之後舊值不變):提起句教方向鍵 / 空白鍵 / Enter、操作說明是抓取模式那一段",
    (o) => o['zh-grab'].live === ZH_NAMED.start && o['zh-grab'].instructions === GRAB_INSTRUCTIONS_ZH && o['zh-named-start'].instructions === GRAB_INSTRUCTIONS_ZH],
]
const ROW_IDS = ROWS.map(([id]) => id)

/** 根因突變(錨點命中必須剛好一次,否則儀器失效) */
const MUTANTS = [
  { id: 'start-cancel-read-active-id', what: '提起 / 取消念 dnd-kit 的 active.id(= 2026-12-01 前)', file: DRAG,
    expectRed: ['EN-sentences', 'NAME-POS', 'NO-NAME', 'SELF-SILENT', 'TAB-LIST-PICKUP', 'POINTER-ONLY-PICKUP', 'GRAB-UNCHANGED'],
    apply: (src) => replaceOnce(replaceOnce(src,
      / pickedUp\(\{ kind: kindOf\(active\), name: nameOf\(info\(active\)\) \}\)/, ' pickedUp({ kind: kindOf(active), name: String(active.id) })'),
      /labels\.canceled\(\{ kind: kindOf\(active\), name: nameOf\(info\(active\)\) \}\)/, 'labels.canceled({ kind: kindOf(active), name: String(active.id) })') },
  { id: 'over-reads-over-id', what: '移過念 dnd-kit 的 over.id(= 2026-12-01 前)', file: DRAG,
    expectRed: ['EN-sentences', 'NAME-POS', 'NO-NAME', 'SORTABLE-PLACEMENT'],
    apply: (src) => replaceOnce(src, /labels\.movedOver\(\{ name: nameOf\(target\), position: there, placement \}\)/, 'labels.movedOver({ name: String(over.id), position: undefined })') },
  { id: 'over-self-speaks', what: '落點是被拖的那一項自己也念(= 2026-12-01 前:「移到『自己』上方」蓋掉提起句)', file: DRAG,
    expectRed: ['SELF-SILENT'],
    apply: (src) => replaceOnce(src, /if \(String\(over\.id\) === String\(active\.id\)\) return undefined/, '') },
  { id: 'sortable-no-placement', what: '可排序清單不分之前 / 之後(= 2026-12-01 前:一律同一個方向詞)', file: DRAG,
    expectRed: ['SORTABLE-PLACEMENT'],
    apply: (src) => replaceOnce(src, /const here = sortable \? ordinal\(info\(active\)\?\.position\) : undefined/, 'const here = undefined as number | undefined') },
  { id: 'tab-list-pickup-keyboard-sentence', what: "分頁列(keyboard: 'tab-list')提起時照念抓取模式的鍵(= 61b5989c:「用方向鍵移動,按空白鍵或 Enter 放下」)", file: DRAG,
    expectRed: ['TAB-LIST-PICKUP', 'POINTER-ONLY-PICKUP'],
    apply: (src) => replaceOnce(src, /const pickedUp = labels\[KEYBOARD_WORDING\[keyboard\]\.pickedUp\]/, 'const pickedUp = labels.pickedUp') },
  { id: 'instructions-ignore-keyboard', what: "操作說明不看 keyboard(分頁列 / 只有指標都念抓取模式的空白鍵 / Enter)", file: DRAG,
    expectRed: ['TAB-LIST-INSTRUCTIONS', 'POINTER-ONLY-INSTRUCTIONS'],
    apply: (src) => replaceOnce(src, /labels\[KEYBOARD_WORDING\[args\.keyboard \?\? 'grab'\]\.instructions\]/, 'labels.instructions') },
  { id: 'pointer-only-pickup-keyboard-sentence', what: "只有指標(keyboard: 'none')提起時照念抓取模式的鍵(= 2026-12-05 前:看板只能傳 'grab',念「用方向鍵移動,按空白鍵或 Enter 放下」)", file: DRAG,
    expectRed: ['POINTER-ONLY-PICKUP'],
    apply: (src) => replaceOnce(src, /none: \{ pickedUp: 'pickedUpPointer'/, "none: { pickedUp: 'pickedUp'") },
  { id: 'pointer-only-instructions-teach-grab', what: "只有指標(keyboard: 'none')的操作說明照念抓取模式的空白鍵 / Enter / 方向鍵(= 2026-12-05 前下游只能覆寫成空字串的那一段)", file: DRAG,
    expectRed: ['POINTER-ONLY-INSTRUCTIONS'],
    apply: (src) => replaceOnce(src, /instructions: 'pointerInstructions'/, "instructions: 'instructions'") },
  { id: 'grab-pickup-pointer-sentence', what: "加 'none' 時把抓取模式(keyboard: 'grab' / 不傳)的提起句也改成只有指標那一句(舊值被改壞)", file: DRAG,
    expectRed: ['EN-sentences', 'NAME-POS', 'NO-NAME', 'SELF-SILENT', 'GRAB-UNCHANGED'],
    apply: (src) => replaceOnce(src, /grab: \{ pickedUp: 'pickedUp'/, "grab: { pickedUp: 'pickedUpPointer'") },
  { id: 'grab-instructions-pointer', what: "加 'none' 時把抓取模式(keyboard: 'grab' / 不傳)的操作說明也改成只有指標那一段(舊值被改壞)", file: DRAG,
    expectRed: ['EN-instructions', 'GRAB-UNCHANGED'],
    apply: (src) => replaceOnce(src, /instructions: 'instructions' \}/, "instructions: 'pointerInstructions' }") },
  { id: 'hook-ignores-i18n', what: 'useDragAccessibility 不讀 I18nProvider(= 2026-12-01 前:寫死繁中)', file: DRAG,
    expectRed: ['EN-sentences', 'EN-instructions', 'TAB-LIST-INSTRUCTIONS', 'TAB-LIST-PICKUP', 'POINTER-ONLY-INSTRUCTIONS', 'POINTER-ONLY-PICKUP', 'DESTINATION'],
    apply: (src) => replaceOnce(src, /useI18nLabels\('drag-announcements', DRAG_ANNOUNCEMENT_DEFAULT_LABELS\)/, 'DRAG_ANNOUNCEMENT_DEFAULT_LABELS') },
  { id: 'instructions-default-only', what: '交給 dnd-kit 的操作說明不讀字表(永遠是預設繁中)', file: DRAG,
    expectRed: ['EN-instructions', 'TAB-LIST-INSTRUCTIONS', 'POINTER-ONLY-INSTRUCTIONS'],
    apply: (src) => replaceOnce(src, /screenReaderInstructions: \{ draggable: instructions \}/, 'screenReaderInstructions: { draggable: DRAG_SCREEN_READER_INSTRUCTIONS.draggable }') },
  { id: 'end-drops-position', what: '放下句丟掉位置與總數(= 2026-12-01 前:只念名字)', file: DRAG,
    expectRed: ['EN-sentences', 'NAME-POS', 'NO-NAME', 'DESTINATION'],
    apply: (src) => replaceOnce(src, /position: placed \? position : undefined, count: placed \? count : undefined/, 'position: undefined, count: undefined') },
  { id: 'end-drops-destination', what: '放下句不念目的地容器(= 0.1.0-beta.159 以前:DragOutcome 沒有目的地,看板跨欄只念名稱與位置;BL-184)', file: DRAG,
    expectRed: ['DESTINATION'],
    apply: (src) => replaceOnce(src, /destination: textOf\(outcome\.destination\)/, 'destination: undefined') },
  { id: 'end-claims-moved', what: '沒有真的重排也說已移動(= 2026-09-07 前 dnd-kit 預設的假成功)', file: DRAG,
    expectRed: ['HONEST'],
    apply: (src) => replaceOnce(src, /if \(!outcome\) return labels\.unchanged/, "if (!outcome) return labels.moved({ kind: '' })") },
  { id: 'end-pending-speaks', what: "寫回還沒有結果('pending')也在放下那一刻念(= 2026-12-06 前:寫回回呼的結果不看,BL-257 (b))", file: DRAG,
    expectRed: ['PENDING'],
    apply: (src) => replaceOnce(src, /if \(outcome === 'pending'\) return undefined/, "if (outcome === 'pending') return labels.moved({ kind: '' })") },
  { id: 'kind-word-hardcoded', what: '種類字寫死中文、不經字表', file: DRAG,
    expectRed: ['EN-sentences', 'TAB-LIST-PICKUP', 'POINTER-ONLY-PICKUP', 'DESTINATION'],
    apply: (src) => replaceOnce(src, /case 'row': return labels\.kindRow/, "case 'row': return '列'") },
]

function judge(out) {
  return ROWS.map(([id, title, fn]) => ({ id, title, pass: !!fn(out) }))
}

async function runOnce(mutant) {
  const mutate = mutant ? mutantFor(SOURCE_ROOT, mutant.file, mutant.apply) : undefined
  const out = await measure(mutate)
  mutate?.assertApplied?.()
  return judge(out)
}

async function main() {
  const SELFTEST = process.argv.includes('--selftest')
  if (SELFTEST) {
    const staticOk = staticSelftest()
    const problems = []
    const baseline = await runOnce(null)
    const baseRed = baseline.filter((r) => !r.pass)
    if (baseRed.length) problems.push(`基準(現行原始碼)就紅:${baseRed.map((r) => r.id).join(' / ')}`)
    const covered = new Set()
    for (const m of MUTANTS) {
      const red = (await runOnce(m)).filter((r) => !r.pass).map((r) => r.id).sort()
      const want = [...m.expectRed].sort()
      red.forEach((id) => covered.add(id))
      const ok = JSON.stringify(red) === JSON.stringify(want)
      console.log(`${ok ? '✅' : '❌'} 突變 ${m.id}(${m.what}):紅 ${red.join(' / ') || '(無)'}`)
      if (!ok) problems.push(`突變 ${m.id} 應剛好紅 ${want.join(' / ')},實際紅 ${red.join(' / ') || '(無)'}`)
    }
    const phantom = [...new Set(MUTANTS.flatMap((m) => m.expectRed))].filter((id) => !ROW_IDS.includes(id))
    if (phantom.length) problems.push(`突變的 expectRed 寫了不是契約格的 ${phantom.join(' / ')}`)
    const uncovered = ROW_IDS.filter((id) => !covered.has(id))
    if (uncovered.length) problems.push(`契約格 ${uncovered.join(' / ')} 沒被任何突變弄紅過 —— 它的綠燈是零證據`)
    if (problems.length || !staticOk) {
      if (problems.length) console.error(`\n✗ 執行面 selftest:\n  ${problems.join('\n  ')}`)
      process.exit(1)
    }
    console.log(`✓ 執行面 selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的格(契約 ${ROW_IDS.length} 格全被覆蓋)—— 量具會紅`)
    return
  }

  let fail = 0
  const bad = findUnannouncedDndContexts(walk(ROOT))
  if (bad.length) {
    console.error('✗ 下列 DndContext 少了必要接線(每一項都是靜默壞掉):')
    console.error('  · const drag = useDragAccessibility({ getOutcome, kind, describe })(`lib/drag-announcements.ts`)→ accessibility={drag.accessibility} + 渲染 {drag.liveRegion}')
    console.error('  · sensors → PointerSensor 帶 `lib/drag-visual.ts` 的 DRAG_ACTIVATION_DISTANCE_PX')
    bad.forEach((b) => console.error(`    ${b.file}:${b.line}  缺:${b.missing}`))
    fail++
  } else {
    console.log('✓ 全部 DndContext 都已接播報(誠實回報結果、念名稱與位置)且設了拖曳啟動門檻')
  }
  const rows = await runOnce(null)
  for (const r of rows) console.log(`${r.pass ? '✅' : '❌'} ${r.id} ${r.title}`)
  const red = rows.filter((r) => !r.pass)
  if (red.length) { console.error(`✗ drag-announcement 執行面:${red.length} 格不符(${red.map((r) => r.id).join(' / ')})`); fail++ }
  if (fail) process.exit(1)
  console.log(`✓ drag-announcement:${rows.length} 格全符合 —— 播報經 I18nProvider 換字、念名稱 + 位置、永不念內部 id`)
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  main().catch((error) => {
    if (error instanceof InstrumentError) { console.error(`${INSTRUMENT_FAIL_MARKER} drag-announcement:${error.message}`); process.exit(2) }
    console.error(error)
    process.exit(1)
  })
}
