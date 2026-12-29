#!/usr/bin/env node
// @font-independent: 用 Range 量超出幾 px 與折成幾行之前,先把字換成英文(長網址、「Approved」、一個很長的英文字);另有一句中文長句只看唯讀灰框裡是不是截成一行、有沒有超出,字多寬都要是一行,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/RadioGroup/radio-group.spec.md#A11y 預設 「整組只佔一個 Tab 停留點,方向鍵在選項間移動」
 * @implements packages/design-system/src/components/RadioGroup/radio-group.spec.md#A11y 預設 「四個方向鍵都切 option,直排橫排都一樣」
 * @implements packages/design-system/src/components/SelectionControl/selection-item.spec.md#唯讀 「Tab 停在選中的那一個、方向鍵走得過去,選取不變」
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#Orientation 「`horizontal` | `flex flex-wrap gap-4` | 短 label 並排(Email / Push / SMS)」
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#Orientation 「`vertical`(預設) | `grid max-w-[max(100%,8rem)] grid-cols-[100%]`(無 gap,靠 SelectionItem py;長網址在框裡折行,表單欄位裡也一樣;跟長文字並排時不會被擠到比最長的字還窄)」
 * @implements packages/design-system/src/components/RadioGroup/radio-group.spec.md#Mode / disabled / readonly / 驗證 / a11y 「放在 Field 裡 → 唯讀灰框 + 選中項 label,放不下截成一行」
 * @gate-contract
 *   保證: 每一個可操作的 RadioGroup(role="radiogroup",至少一個圓沒停用)整組只佔一個 Tab 停留點 ——
 *        從群組前一格按 Tab 只停一次就離開、從後一格按 Shift+Tab 也只停一次就離開;停的那一個是已選的圓,
 *        沒有已選就是第一個可用的圓(radio-group.spec.md「Focus」:「整組只佔一個 Tab 停留點,方向鍵在選項間移動」;
 *        WAI-ARIA APG Radio Group「Keyboard Interaction」https://www.w3.org/WAI/ARIA/apg/patterns/radio/ 逐字:
 *        "Tab and Shift + Tab: Move focus into and out of the radio group. When focus moves into a radio group:
 *        If a radio button is checked, focus is set on the checked button. If none of the radio buttons are checked,
 *        focus is set on the first radio button in the group.")
 *   紅: 任一群組的 Tab / Shift+Tab 停留圓數 ≠ 1(每個圓各一個停留點 = 2026-06-05 409b91da 起的實況;或整組 0 個停留點),
 *        或停的不是已選 / 第一個可用的圓 → 指名 story、第幾組、方向、實際停留序列並 exit 1;
 *        `--selftest` 以頁面層注入三種病(每個圓都 tabindex=0 / 整組拿掉停留點 / 進群組時焦點被搶到非已選的圓)各自必須被指名紅
 *   綠: 每組兩個方向各停一次、停在對的圓上時綠;Tab 次數是真按數出來的,不是從 tabindex 屬性推算
 *
 *   保證(排列方向,2026-11-26 加): RadioGroup 的 orientation 真的決定版面,版面與 CheckboxGroup 同一張表(checkbox.spec.md「Orientation」,
 *        該檔「Radio 共用本規格」)—— aria-orientation="horizontal" 的群組前兩個選項在同一列、同一列相鄰選項的水平間距 = Checkbox 展示頁
 *        「水平排列」那一組實量的相鄰間距(不寫死 16,兩邊都量);RadioGroup 自己 story 裡的直排群組,相鄰選項列距 = 0(零外部間距,
 *        列距由 SelectionItem 的 py 獨家擁有)。全部量 getBoundingClientRect 像素,不看 class 字串。
 *   紅: 橫排群組的選項上下堆疊(2026-11-26 前根節點寫死 grid 的實況)/ 同一列間距 ≠ Checkbox 橫排 / 直排列距 ≠ 0 → 指名 story、第幾組、
 *        實量值並 exit 1;`--selftest` 另以頁面層樣式注入三種病(橫排變直排 / 橫排間距改 8 / 直排加 8 列距)各自必須被指名紅。
 *        Checkbox 參考組量不到、或量到的橫排群組 / 直排選項對少於下限 = 儀器失效(exit 2),不當通過。
 *        AgentPanel 決策卡的單選題是卡片式選項(卡片間距屬該元件),直排列距只量 RadioGroup 自己的 story。
 *        直排群組的第一個選項換成沒有空白的長字(網址)、群組寬 240px 時,每一列都不超出群組(字在中間斷開;2026-12-28 前欄寬被長字撐開,字畫到框外)。檢視 / 唯讀時只剩文字的那幾組也一樣。
 *        同樣那幾組縮到最窄(跟長說明並排、放在表格裡)時,一般的字不從中間斷開。表單欄位裡的群組與檢視單選(Field 展示頁「水平」「純顯示齊標籤驗證」兩則)兩樣都再量一次:欄位的控制項那層
 *        讓群組的寬照內容,欄位 240px 寬時長網址要在欄位裡折行,欄位被擠到 32px 時一般的字不拆開。欄位裡唯讀的灰框只有一行高(「停用與純顯示狀態傳給所有控件」那一則),字截成一行、不超出灰框。
 *
 *   保證(方向鍵,2026-12-25 加): RadioGroup 自己的 story 裡至少兩個圓可用的群組,不論 orientation,↓ → 各到下一個可用的圓、↑ ← 各到上一個
 *        (到頭繞回),而且焦點到的那一個就被選起來;唯讀的群組焦點照走、選取不變。鍵一律按到選起來才放,不量「很快點一下」。
 *   紅: 任一鍵沒換、換錯一個、焦點到了卻沒選、或唯讀的被改掉 → 指名 story、第幾組、哪一鍵並 exit 1;`--selftest` 另以頁面層把橫排的 ↑ ↓ 吃掉
 *        (@radix-ui/react-radio-group 1.5.5 前的行為)必須被指名紅;再讓焦點晚 300ms 才移(機器很忙)→ 不得紅。
 *
 * ── 為什麼有這支 ──
 *
 * 2026-11-04 n6(決策卡清除選取)審查時實按發現:RadioGroup 每個圓各是一個 Tab 停留點,三個圓 Tab 三下才出得去(修法 53e47a62,這支閘同包新建)。
 * 根因在 radio-group.tsx 的 RadioGroupItem 寫 `tabIndex={effectiveReadonly ? -1 : undefined}`:Radix RadioGroup 把
 * 這個 prop 放進 Radio(子元素),外層 RovingFocusGroup.Item 以 asChild(Slot)合併 —— Slot 合併時**子元素的 prop 蓋掉
 * slot 的 prop**,於是 roving 給的 `tabIndex: isCurrentTabStop ? 0 : -1`(@radix-ui/react-roving-focus 1.1.11
 * dist/index.mjs:153)被明寫的 `undefined` 蓋掉,每顆 `<button role="radio">` 回到瀏覽器預設可 Tab。
 * 既有的 composite-role-keyboard 閘只問「同檔有沒有鍵盤證據」(檔頭明說不判斷鍵盤寫得對不對),Radix 的 roving 在檔裡,
 * 所以它綠 —— 證據存在 ≠ 行為成立,這件事只能實按。
 *
 * ── 量法 ──
 *
 * 每則 story 的每個看得見、至少一個圓可用的 role="radiogroup":在它正前方與正後方各插一顆哨兵鈕(只為了有確定的起點,
 * 不改群組本身),焦點放前哨兵 → 連按 Tab,記下每一下落在本組的哪一個圓,直到焦點離開本組的圓為止;再從後哨兵連按
 * Shift+Tab 做一次。上限 = 圓數 + 2 下(超過就是出不去,照實紅)。每則 story 開新文件,群組之間不共用狀態。
 * 開不起來 / 找不到群組 = 儀器失效(exit 2),不是產品裁決,也不當通過。
 *
 * ── 怎麼認「這是 RadioGroup」(2026-12-06,BL-233 合回點)──
 *
 * 2026-12-06 前用 role="radiogroup" 認。@radix-ui/react-toggle-group 1.2 起單選的 ToggleGroup(DS 的 SegmentedControl)也輸出
 * role="radiogroup"(1.2.2 dist/index.mjs:28;1.1.11 是 role="group"),於是 RadioGroup 設計規格頁 inspector 那幾個分段控制被當成
 * RadioGroup,套上 RadioGroup 的直排列距規則,紅 −28px(CI 47655181678)—— 拿 role 代替「是不是 RadioGroup」(M37)。
 * 現在照 Radix 公開的狀態詞分:RadioGroup.Item 的 data-state 是 checked / unchecked,ToggleGroup.Item 是 on / off
 * (兩者都是 Radix 文件寫明的樣式 API,分的是「單選圓」與「切換鈕」兩種元件,不是版面細節)。role="radiogroup" 的群組
 * 裡的圓一個都不是這兩套狀態詞 = 認不出來是哪一種 → 儀器失效,不默默略過。
 *
 * Run: `node scripts/gates/browser/radio-group-tab-stop-invariant.mjs [--selftest [--shard=<k>/<n>]] [--static-dir <Storybook 建置>]`
 *      --shard:只給 --selftest,第 i 種情形在 i mod n = k 那一片(夜間那支 meta-test 用;PR 每次整份跑)
 *      (`npm run test:radio-group-tab-stop` = 主跑 + --selftest;CI:verify-browser-field-dialog-steps)
 */

import { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireFreshStorybookBuild } from '../../lib/launch-browser.mjs'
import { SUBPIXEL_TOLERANCE_PX } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { WAIT_CAP_MS, shardFromArgs } from '../../lib/ds-source-harness.mjs' // 同值只留一份(BL-279)
import { readFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '../../..')
const staticDirArg = process.argv.find((a) => a.startsWith('--static-dir='))?.slice('--static-dir='.length)
  ?? (process.argv.includes('--static-dir') ? process.argv[process.argv.indexOf('--static-dir') + 1] : null)
const STATIC = resolve(staticDirArg ?? join(ROOT, 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')
const SHARD = shardFromArgs()
if (SHARD && !SELFTEST) { console.error('✗ --shard 只能跟 --selftest 一起用(判定只有一趟,不分片)'); process.exit(2) }

requireFreshStorybookBuild(STATIC, [
  'packages/design-system/src/components/RadioGroup/radio-group.tsx',
  'packages/design-system/src/components/RadioGroup/radio-group.stories.tsx',
  'packages/design-system/src/components/RadioGroup/radio-group.anatomy.stories.tsx',
  'packages/design-system/src/components/AgentPanel/agent-panel.tsx',
  'packages/design-system/src/components/SelectionControl/selection-item.tsx',
  'packages/design-system/src/components/Checkbox/checkbox-group.tsx',
  'packages/design-system/src/components/Checkbox/checkbox.stories.tsx',
  'packages/design-system/src/components/Field/field.tsx',
  'packages/design-system/src/components/Field/field.stories.tsx',
  'packages/design-system/src/components/Field/_field-contract-probes.tsx',
])

/**
 * 量測對象 = RadioGroup 自己的全部 story(從建置的 index.json 取,新增 story 自動納入)+ 唯一的 DS 內消費者
 * AgentPanel 決策卡的單選題(必答 / 選填各一則;n6 就是在這裡實按發現的)。
 */
const index = JSON.parse(readFileSync(join(STATIC, 'index.json'), 'utf8'))
const OWN = Object.values(index.entries).filter((e) => e.type === 'story' && e.id.startsWith('design-system-components-radiogroup-')).map((e) => e.id)
/** RadioGroup 的群組(見檔頭「怎麼認」);頁面端要用時當參數傳進去 */
const RADIO_GROUP = '[role="radiogroup"]:has([role="radio"][data-state="checked"], [role="radio"][data-state="unchecked"])'
/** 切換鈕組(SegmentedControl 等):role="radiogroup" 但狀態詞是 on / off —— 不是本閘的量測對象 */
const TOGGLE_GROUP = '[role="radiogroup"]:has([role="radio"][data-state="on"], [role="radio"][data-state="off"])'
const CONSUMERS = ['design-system-components-agentpanel-展示--decision-card-open', 'design-system-components-agentpanel-展示--decision-card-optional']
/** 表單欄位裡的單選組:群組的寬照內容,跟單獨放不是同一條路 */
const IN_FIELD = 'design-system-components-field-展示--horizontal'
/** 表單欄位裡的檢視單選(標籤在上、在左各一):只剩一段字 */
const IN_FIELD_VIEW = 'design-system-components-field-展示--view-alignment-contract'
/** 表單欄位裡的唯讀單選:固定高的灰框 + 一段字 */
const IN_FIELD_READONLY = 'design-system-components-field-展示--state-cascade'
const STORIES = [...OWN, ...CONSUMERS, IN_FIELD, IN_FIELD_VIEW, IN_FIELD_READONLY]
if (OWN.length < 5) { console.error(`✗ INSTRUMENT-FAIL RadioGroup Tab 停留點:index.json 只找到 ${OWN.length} 則 RadioGroup story(建置不完整?)`); process.exit(2) }
for (const id of [...CONSUMERS, IN_FIELD, IN_FIELD_VIEW, IN_FIELD_READONLY]) if (!index.entries[id]) { console.error(`✗ INSTRUMENT-FAIL RadioGroup Tab 停留點:index.json 沒有 ${id}`); process.exit(2) }
/** 排列方向的參考組:Checkbox 展示頁「水平排列」(<CheckboxGroup orientation="horizontal">),橫排間距的對照值從這裡實量。 */
const CHECKBOX_HORIZONTAL = 'design-system-components-checkbox-展示--horizontal'
if (!index.entries[CHECKBOX_HORIZONTAL]) { console.error(`✗ INSTRUMENT-FAIL RadioGroup 排列方向:index.json 沒有 ${CHECKBOX_HORIZONTAL}(橫排間距沒有參考值)`); process.exit(2) }
/** 像素容差:相鄰兩列的邊界是同一個版面算出來的,只容許次像素捨入。 */
const PX_TOLERANCE = SUBPIXEL_TOLERANCE_PX
/** 樣式注入的病(只在 --selftest):<style> 一次插進 head,之後才渲染的群組照樣吃到。 */
const STYLE = (css) => `(() => { const s = document.createElement('style'); s.setAttribute('data-selftest-fault', ''); s.textContent = ${JSON.stringify(css)}; (document.head || document.documentElement).appendChild(s) })()`

/** 頁面層注入的病要從安裝那一刻就成立,也要蓋到之後才渲染的群組(先跑一次再觀察之後的變動)。 */
const SICK = (fn) => `(() => { const f = ${fn}; f(); new MutationObserver(f).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['tabindex', 'data-state'] }) })()`
/** 對照組(只在 --selftest):不改元件原始碼,在頁面層把病造出來 —— 量具抓不到它們,就抓不到它們回來。 */
const FAULTS = {
  everyStop: {
    expect: ['forward-count', 'backward-count'],
    what: '① 每個圓各一個停留點(修前實況:明寫的 tabIndex 蓋掉 roving)',
    script: SICK(`() => { for (const r of document.querySelectorAll('[role="radiogroup"] [role="radio"]:not([disabled])')) if (r.getAttribute('tabindex') !== '0') r.setAttribute('tabindex', '0') }`),
  },
  noStop: {
    expect: ['forward-count', 'backward-count'],
    what: '② 整組沒有停留點(Tab 直接跳過群組)',
    script: SICK(`() => { for (const g of document.querySelectorAll('[role="radiogroup"]')) { if (g.getAttribute('tabindex') !== '-1') g.setAttribute('tabindex', '-1'); for (const r of g.querySelectorAll('[role="radio"]')) if (r.getAttribute('tabindex') !== '-1') r.setAttribute('tabindex', '-1') } }`),
  },
  wrongTarget: {
    expect: ['forward-target'],
    what: '③ 進群組時焦點落在不是已選的那個圓',
    // 從群組外進來(relatedTarget 不在本組的圓 / 控件上;Radix 的群組根節點先拿到焦點再轉給已選的圓,根節點本身算「外面」)且落在已選的圓 → 改送到本組另一個可用的圓
    script: `document.addEventListener('focusin', (e) => { const t = e.target; const g = t instanceof Element && t.getAttribute('role') === 'radio' && t.closest('[role="radiogroup"]'); if (!g || (e.relatedTarget && e.relatedTarget !== g && g.contains(e.relatedTarget))) return; if (t.getAttribute('aria-checked') !== 'true') return; const other = [...g.querySelectorAll('[role="radio"]:not([disabled])')].find((r) => r !== t); if (other) setTimeout(() => other.focus(), 0) }, true)`,
  },
  // 排列方向的三種病只動版面,不需要真按 Tab(layoutOnly:跳過停留點的走訪,只量版面)
  horizontalStacked: {
    layoutOnly: true,
    expect: ['horizontal-row'],
    what: '④ 橫排群組被排成直排(2026-11-26 前的實況:根節點寫死 grid,orientation 只改方向鍵)',
    script: STYLE('[role="radiogroup"][aria-orientation="horizontal"] { display: grid !important }'),
  },
  horizontalOneAxis: {
    expect: ['arrow-keys'],
    what: '⑦ 橫排只認 ← →,按 ↑ ↓ 不動(@radix-ui/react-radio-group 1.5.5 前的行為)',
    script: `window.addEventListener('keydown', (e) => { if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.target instanceof Element && e.target.closest('[role="radiogroup"][aria-orientation="horizontal"]')) { e.preventDefault(); e.stopImmediatePropagation() } }, true)`,
  },
  // 不是病:元件照常,只是機器忙、焦點晚到 —— 這一格要全綠(2026-12-25 CI 160287865318:固定按住 40ms,焦點還沒移就放開,量成「焦點到了沒選」)
  lateFocus: {
    clean: true,
    what: '⑧ 按下方向鍵 300ms 後焦點才移(機器很忙)',
    script: `window.addEventListener('keydown', (e) => { if (!e.key.startsWith('Arrow')) return; const real = window.setTimeout; window.setTimeout = (fn, ms = 0, ...rest) => real(fn, ms + 300, ...rest); real(() => { window.setTimeout = real }, 0) }, true)`,
  },
  horizontalGap: {
    layoutOnly: true,
    expect: ['horizontal-gap'],
    what: '⑤ 橫排間距跟 Checkbox 橫排不一樣(改成 8px)',
    script: STYLE('[role="radiogroup"][aria-orientation="horizontal"] { column-gap: 8px !important }'),
  },
  verticalGap: {
    layoutOnly: true,
    expect: ['vertical-gap'],
    what: '⑥ 直排群組外加列距(修前 anatomy 範例手寫的 flex flex-col gap-2 = 8px)',
    script: STYLE('[role="radiogroup"]:not([aria-orientation="horizontal"]) { display: flex !important; flex-direction: column !important; row-gap: 8px !important }'),
  },
  longWordStretches: {
    layoutOnly: true,
    expect: ['long-word'],
    what: '⑨ 直排群組的欄寬被長網址撐開(2026-12-28 前只寫 grid 的實況)',
    script: STYLE('[role="radiogroup"]:not([aria-orientation="horizontal"]) { grid-template-columns: auto !important }'),
  },
  longValueStretches: {
    layoutOnly: true,
    expect: ['long-value'],
    what: '⑩ 檢視 / 唯讀時選中的字不折行(2026-12-28 前的實況)',
    script: STYLE('#storybook-root [role="group"] span { overflow-wrap: normal !important }'),
  },
  groupCrushed: {
    layoutOnly: true,
    expect: ['word-whole', 'value-whole'],
    what: '⑪ 旁邊一擠,整組縮到比一個字還窄(欄的最小寬是 0、字哪裡都能斷)',
    script: STYLE('[role="radiogroup"]:not([aria-orientation="horizontal"]) { grid-template-columns: minmax(0, 1fr) !important } #storybook-root [role="group"] span { overflow-wrap: anywhere !important }'),
  },
  fieldGroupStretches: {
    layoutOnly: true,
    expect: ['field-long-word'],
    what: '⑫ 表單欄位裡的群組沒有最大寬,被長網址撐出欄位(2026-12-28 前的實況)',
    script: STYLE('[role="radiogroup"] { max-width: none !important }'),
  },
  fieldValueUnshrinkable: {
    layoutOnly: true,
    expect: ['field-long-value'],
    what: '⑭ 表單欄位裡檢視的字沿用選項列的 flex,變成不縮的一塊(2026-12-28 前的實況)',
    script: STYLE('[data-view-case="radio"] [role="group"] > span { display: flex !important }'),
  },
  fieldReadonlySpills: {
    layoutOnly: true,
    expect: ['field-readonly-line'],
    what: '⑮ 表單欄位裡唯讀的字不截、照樣換行,一行高的灰框裝不下(2026-12-28 前的實況)',
    script: STYLE('[role="group"][data-readonly] > span { white-space: normal !important }'),
  },
  fieldGroupCrushed: {
    layoutOnly: true,
    expect: ['field-word-whole', 'field-value-whole'],
    what: '⑬ 群組的最大寬只寫 100%,欄位被擠窄時跟著縮到一個字母一行',
    script: STYLE('[role="radiogroup"], [data-view-case="radio"] [role="group"] { max-width: 100% !important }'),
  },
}

/**
 * 一個群組的「選項列」= 群組的直屬子元素裡含有本組圓的那些(帶 label 的是 SelectionItem 那一列,沒 label 的就是圓本身)。
 * 回傳每列的框;sel = 群組選擇器,role = 選項的 role(radio / checkbox)。
 */
const measureRows = (sel, role) => page.evaluate(({ sel, role }) => {
  return [...document.querySelectorAll(`#storybook-root ${sel}`)].map((g, gi) => {
    const own = (el) => (el.getAttribute('role') === role ? el : el.querySelector(`[role="${role}"]`))
    const rows = [...g.children].filter((c) => { const r = own(c); return r && (role !== 'radio' || r.closest('[role="radiogroup"]') === g) })
    const visible = g.checkVisibility() && g.getBoundingClientRect().width > 0
    const name = g.getAttribute('aria-label') || (g.getAttribute('aria-labelledby') && document.getElementById(g.getAttribute('aria-labelledby').split(' ')[0])?.textContent?.trim()) || ''
    return {
      gi, visible, name: name.slice(0, 30), orientation: g.getAttribute('aria-orientation'),
      rows: rows.map((c) => { const b = c.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right } }),
    }
  })
}, { sel, role })

/** Checkbox 橫排參考組的相鄰間距(像素,實量);量不到 = 儀器失效。 */
async function measureCheckboxReference() {
  await openStory(page, storyUrl(CHECKBOX_HORIZONTAL), { settleFrames: 10, notFound: server.notFound })
  const groups = (await measureRows('[role="group"]', 'checkbox')).filter((g) => g.visible && g.rows.length >= 2)
  if (groups.length !== 1) throw new StoryRenderInstrumentError(`${CHECKBOX_HORIZONTAL}:應有一組看得見、至少兩個選項的 CheckboxGroup,實得 ${groups.length} 組`)
  const [a, b] = groups[0].rows
  if (Math.abs(a.top - b.top) > PX_TOLERANCE) throw new StoryRenderInstrumentError(`${CHECKBOX_HORIZONTAL}:參考組前兩個選項不在同一列(top ${a.top} / ${b.top})—— 參考值不可用`)
  const gap = b.left - a.right
  if (!(gap > 0)) throw new StoryRenderInstrumentError(`${CHECKBOX_HORIZONTAL}:參考組相鄰間距 ${gap}px ≤ 0 —— 參考值不可用`)
  return gap
}

/** 第 gi 組的第一個選項換成長網址、群組寬 240px → 最右邊的列超出群組幾 px;縮到最窄時「Approved」佔幾行(量完放回去);選項沒有名稱 → null。 */
const longWordOverflow = (gi) => page.evaluate(({ sel, gi }) => {
  const g = document.querySelectorAll(`#storybook-root ${sel}`)[gi]
  const label = g.querySelector('label')
  if (!label) return null
  const kept = [...label.childNodes], width = g.style.width
  g.style.width = '240px'
  label.replaceChildren('https://example.com/reports/2026/quarterly-revenue-by-region-and-product-line')
  const over = Math.max(...[...g.children].map((c) => c.getBoundingClientRect().right)) - g.getBoundingClientRect().right
  g.style.width = 'min-content'
  label.replaceChildren('Approved')
  const range = document.createRange(); range.selectNodeContents(label)
  const lines = range.getClientRects().length
  label.replaceChildren(...kept)
  g.style.width = width
  return { over, lines }
}, { sel: RADIO_GROUP, gi })

/** 表單欄位裡的第 gi 組:欄位的控制項那層 240px 寬、第一個選項是長網址 → 字超出那一層幾 px;那一層被擠到 32px → 「Approved」佔幾行(量完放回去)。 */
const inFieldLongWord = (gi) => page.evaluate(({ sel, gi }) => {
  const g = document.querySelectorAll(`#storybook-root ${sel}`)[gi]
  const slot = g.closest('[data-field-slot="control"]'), label = g.querySelector('label')
  if (!slot || !label) return null
  const kept = [...label.childNodes], width = slot.style.width
  const range = document.createRange()
  slot.style.width = '240px'
  label.replaceChildren('https://example.com/reports/2026/quarterly-revenue-by-region-and-product-line')
  range.selectNodeContents(label)
  const over = Math.max(...[...range.getClientRects()].map((r) => r.right)) - slot.getBoundingClientRect().right
  slot.style.width = '32px'
  label.replaceChildren('Approved')
  range.selectNodeContents(label)
  const lines = range.getClientRects().length
  label.replaceChildren(...kept)
  slot.style.width = width
  return { over, lines }
}, { sel: RADIO_GROUP, gi })

/** 表單欄位裡的檢視單選,量法同上一支。 */
const inFieldLongValue = () => page.evaluate(() => [...document.querySelectorAll('#storybook-root [data-view-case="radio"] [data-field-slot="control"]')].map((slot, i) => {
  const text = [...slot.querySelectorAll('[role="group"] span')].filter((e) => !e.children.length && e.textContent.trim()).pop()
  if (!text) return null
  const kept = text.textContent, width = slot.style.width
  const range = document.createRange()
  slot.style.width = '240px'
  text.textContent = 'https://example.com/reports/2026/quarterly-revenue-by-region-and-product-line'
  range.selectNodeContents(text)
  const over = Math.max(...[...range.getClientRects()].map((r) => r.right)) - slot.getBoundingClientRect().right
  slot.style.width = '32px'
  text.textContent = 'Approved'
  range.selectNodeContents(text)
  const lines = range.getClientRects().length
  text.textContent = kept
  slot.style.width = width
  return { i, kept, over, lines }
}))

/** 表單欄位裡的唯讀單選(灰框裡只有選中的字;滑桿的唯讀也是灰框,照欄位名稱「付款方式」認):放不下的長字、中文長句(240px 寬)、「Approved」(32px 寬)→ 各佔幾行(取大的)、那一段字往灰框右邊超出幾 px。 */
const inFieldReadonlyLines = () => page.evaluate(() => [...document.querySelectorAll('#storybook-root [data-field-slot="control"] > [role="group"][data-readonly]')].filter((e) => document.getElementById(e.getAttribute('aria-labelledby') ?? '')?.textContent === '付款方式').flatMap((frame) => {
  const text = [...frame.querySelectorAll('span')].filter((e) => !e.children.length && e.textContent.trim()).pop()
  if (!text) return []
  const slot = frame.parentElement, kept = text.textContent, width = slot.style.width
  const range = document.createRange()
  let over = 0
  const linesAt = (w, word) => {
    slot.style.width = w; text.textContent = word; range.selectNodeContents(text)
    if (w === '240px') over = Math.max(over, text.getBoundingClientRect().right - frame.getBoundingClientRect().right)
    return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size // 截斷的字會分成好幾塊,同一行只算一次
  }
  const lines = Math.max(linesAt('240px', 'QuarterlyRevenueByRegionAndProductLine2026Final'), linesAt('240px', '發布到公司內部網站,所有部門的同事都看得到,也會收到一封通知信'), linesAt('32px', 'Approved'))
  text.textContent = kept
  slot.style.width = width
  return [{ kept, lines, over }]
}))

/** RadioGroup 自己的 story 裡,檢視 / 唯讀只剩一段字的那幾組(role="group"、裡面沒有圓):同一個長網址、同一個寬 → 字超出幾 px。 */
const longValueOverflow = () => page.evaluate(() => [...document.querySelectorAll('#storybook-root [role="group"]')].flatMap((g, i) => {
  const text = [...g.querySelectorAll('span')].filter((e) => !e.children.length && e.textContent.trim()).pop()
  if (!text || g.querySelector('button, input:not([type="hidden"]), [role="radio"], [role="checkbox"]')) return []
  const kept = text.textContent, width = g.style.width
  g.style.width = '240px'
  text.textContent = 'https://example.com/reports/2026/quarterly-revenue-by-region-and-product-line'
  // 量字本身,不量外框:外框是一格寬,字畫到外面時它不會跟著變寬
  const range = document.createRange(); range.selectNodeContents(text)
  const over = Math.max(...[...range.getClientRects()].map((r) => r.right)) - g.getBoundingClientRect().right
  g.style.width = 'min-content'
  text.textContent = 'Approved'
  range.selectNodeContents(text)
  const lines = range.getClientRects().length
  text.textContent = kept
  g.style.width = width
  return [{ i, kept, over, lines }]
}))

/** 本則 story 的排列方向檢查(見檔頭「保證(排列方向)」);own = 是不是 RadioGroup 自己的 story(直排列距只量自己的)。 */
async function layoutResults(id, own) {
  const results = []
  if (own) for (const v of await longValueOverflow()) {
    layoutMeasured.values++
    results.push({ id: 'long-value', story: id, pass: v.over <= PX_TOLERANCE, label: `${id} 只剩文字的第 ${v.i + 1} 組「${v.kept.slice(0, 12)}」,換成沒有空白的長字 → 折行、不超出`, detail: `超出 ${v.over.toFixed(1)}px` })
    results.push({ id: 'value-whole', story: id, pass: v.lines === 1, label: `${id} 只剩文字的第 ${v.i + 1} 組「${v.kept.slice(0, 12)}」,縮到最窄 → 一個字不拆開`, detail: `「Approved」佔 ${v.lines} 行` })
  }
  if (id === IN_FIELD_VIEW) for (const v of await inFieldLongValue()) {
    if (!v) throw new StoryRenderInstrumentError(`${id} 欄位裡的檢視單選找不到選中的字 —— 範例被改到量不到`)
    layoutMeasured.inFieldValues++
    results.push({ id: 'field-long-value', story: id, pass: v.over <= PX_TOLERANCE, label: `${id} 表單欄位裡檢視的第 ${v.i + 1} 組「${v.kept.slice(0, 12)}」,換成沒有空白的長字 → 折行、不超出欄位`, detail: `超出 ${v.over.toFixed(1)}px` })
    results.push({ id: 'field-value-whole', story: id, pass: v.lines === 1, label: `${id} 表單欄位裡檢視的第 ${v.i + 1} 組「${v.kept.slice(0, 12)}」,欄位被擠到 32px → 一個字不拆開`, detail: `「Approved」佔 ${v.lines} 行` })
  }
  if (id === IN_FIELD_READONLY) for (const v of await inFieldReadonlyLines()) {
    layoutMeasured.inFieldReadonly++
    results.push({ id: 'field-readonly-line', story: id, pass: v.lines === 1 && v.over <= PX_TOLERANCE, label: `${id} 表單欄位裡唯讀的「${v.kept.slice(0, 12)}」(一行高的灰框),換成放不下的長字、中文長句,或欄位擠到 32px → 截成一行、不超出灰框`, detail: `佔 ${v.lines} 行、往右超出 ${v.over.toFixed(1)}px` })
  }
  for (const g of (await measureRows(RADIO_GROUP, 'radio')).filter((x) => x.visible && x.rows.length >= 2)) {
    const tag = `${id} 第 ${g.gi + 1} 組${g.name ? `「${g.name}」` : ''}(${g.rows.length} 個選項)`
    const r = g.rows
    if (g.orientation === 'horizontal') {
      layoutMeasured.horizontalGroups++
      const sameRow = Math.abs(r[0].top - r[1].top) <= PX_TOLERANCE
      results.push({ id: 'horizontal-row', story: id, pass: sameRow, label: `${tag} orientation="horizontal" 前兩個選項在同一列`, detail: `第 1 / 2 個選項 top = ${r[0].top.toFixed(1)} / ${r[1].top.toFixed(1)}px` })
      for (let i = 1; i < r.length; i++) {
        if (Math.abs(r[i - 1].top - r[i].top) > PX_TOLERANCE) continue // 換行到下一列的那一對不量水平間距
        const gap = r[i].left - r[i - 1].right
        results.push({ id: 'horizontal-gap', story: id, pass: Math.abs(gap - checkboxGap) <= PX_TOLERANCE, label: `${tag} 第 ${i} / ${i + 1} 個選項水平間距 = Checkbox 橫排 ${checkboxGap}px`, detail: `實量 ${gap.toFixed(1)}px` })
      }
    } else if (id === IN_FIELD) {
      const f = await inFieldLongWord(g.gi)
      if (f === null) throw new StoryRenderInstrumentError(`${tag} 不在表單欄位裡 —— 範例被改到量不到`)
      layoutMeasured.inField++
      results.push({ id: 'field-long-word', story: id, pass: f.over <= PX_TOLERANCE, label: `${tag} 表單欄位裡,選項是沒有空白的長字 → 折行、不超出欄位`, detail: `超出 ${f.over.toFixed(1)}px` })
      results.push({ id: 'field-word-whole', story: id, pass: f.lines === 1, label: `${tag} 表單欄位被擠到 32px → 一個字不拆開`, detail: `「Approved」佔 ${f.lines} 行` })
    } else if (own) {
      const over = await longWordOverflow(g.gi)
      if (over !== null) {
        results.push({ id: 'long-word', story: id, pass: over.over <= PX_TOLERANCE, label: `${tag} 直排,選項是沒有空白的長字 → 折行、不超出群組`, detail: `超出 ${over.over.toFixed(1)}px` })
        results.push({ id: 'word-whole', story: id, pass: over.lines === 1, label: `${tag} 直排,縮到最窄 → 一個字不拆開`, detail: `「Approved」佔 ${over.lines} 行` })
      }
      for (let i = 1; i < r.length; i++) {
        layoutMeasured.verticalPairs++
        const gap = r[i].top - r[i - 1].bottom
        results.push({ id: 'vertical-gap', story: id, pass: Math.abs(gap) <= PX_TOLERANCE, label: `${tag} 直排第 ${i} / ${i + 1} 個選項列距 = 0(零外部間距)`, detail: `實量 ${gap.toFixed(1)}px` })
      }
    }
  }
  return results
}

const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
const storyUrl = (id) => `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`
// 全程一個分頁(--single-process 下關掉最後一個分頁會連瀏覽器一起關)
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const flush = () => page.evaluate(() => new Promise((r) => setTimeout(() => setTimeout(r, 0), 0)))

/** 本則 story 裡可量的群組:看得見、至少一個圓沒停用。回傳每組的圓數、已選的是第幾個、第一個可用的是第幾個。 */
const listGroups = () => page.evaluate((sel) => {
  const groups = [...document.querySelectorAll(`#storybook-root ${sel}`)]
  return groups.map((g, gi) => {
    const radios = [...g.querySelectorAll('[role="radio"]')].filter((r) => r.closest('[role="radiogroup"]') === g)
    const enabled = radios.map((r, i) => (!r.disabled && r.getAttribute('aria-disabled') !== 'true' ? i : -1)).filter((i) => i >= 0)
    const checked = radios.findIndex((r) => r.getAttribute('aria-checked') === 'true' && !r.disabled)
    const visible = g.checkVisibility() && g.getBoundingClientRect().width > 0
    const readOnly = radios.some((r) => r.getAttribute('aria-readonly') === 'true') || g.getAttribute('aria-readonly') === 'true'
    const name = g.getAttribute('aria-label') || (g.getAttribute('aria-labelledby') && document.getElementById(g.getAttribute('aria-labelledby').split(' ')[0])?.textContent?.trim()) || ''
    const otherFocusables = [...g.querySelectorAll('input, textarea, select, button, a[href], [tabindex]')].filter((el) => el.getAttribute('role') !== 'radio' && !el.disabled).length
    return { gi, radios: radios.length, enabled, checked, visible, readOnly, otherFocusables, name: name.slice(0, 30) }
  })
}, RADIO_GROUP)

/** role="radiogroup" 但既不是 RadioGroup、也不是切換鈕組的群組數(認不出來 = 儀器失效);另回切換鈕組數(只印出,不量) */
const classifyRadiogroups = () => page.evaluate(({ radio, toggle }) => {
  const all = [...document.querySelectorAll('#storybook-root [role="radiogroup"]')]
  return { unknown: all.filter((g) => !g.matches(radio) && !g.matches(toggle) && g.querySelector('[role="radio"]')).length, toggle: all.filter((g) => g.matches(toggle) && !g.matches(radio)).length }
}, { radio: RADIO_GROUP, toggle: TOGGLE_GROUP })

/** 在第 gi 組正前 / 正後插哨兵,焦點放上去;回傳是否成功。 */
const arm = (gi, where) => page.evaluate(({ gi, where, sel }) => {
  for (const s of document.querySelectorAll('[data-tabstop-sentinel]')) s.remove()
  const g = document.querySelectorAll(`#storybook-root ${sel}`)[gi]
  if (!g) return false
  const s = document.createElement('button')
  s.type = 'button'
  s.textContent = `sentinel-${where}`
  s.setAttribute('data-tabstop-sentinel', where)
  g.parentNode.insertBefore(s, where === 'before' ? g : g.nextSibling)
  s.focus()
  return document.activeElement === s
}, { gi, where, sel: RADIO_GROUP })

/**
 * 焦點目前在第 gi 組的第幾個圓;不是本組的圓時 radio = -1,inGroup = 焦點仍在本組容器裡(例:決策卡單選題最後的「其他」輸入格 ——
 * 它是另一個控件、各自一個停留點,不算圓的停留點,也不算離開群組)。
 */
const where = (gi) => page.evaluate(({ gi, sel }) => {
  const g = document.querySelectorAll(`#storybook-root ${sel}`)[gi]
  const a = document.activeElement
  const desc = a ? `${a.tagName.toLowerCase()}${a.getAttribute('role') ? `[role=${a.getAttribute('role')}]` : ''}${a.getAttribute('data-tabstop-sentinel') ? `(${a.getAttribute('data-tabstop-sentinel')})` : ''}` : 'null'
  if (!g || !a || a.getAttribute('role') !== 'radio' || a.closest('[role="radiogroup"]') !== g) return { radio: -1, inGroup: !!(g && a && a !== g && g.contains(a)), el: desc }
  const radios = [...g.querySelectorAll('[role="radio"]')].filter((r) => r.closest('[role="radiogroup"]') === g)
  return { radio: radios.indexOf(a), inGroup: true, el: 'radio' }
}, { gi, sel: RADIO_GROUP })

/** 從哨兵連按 key,記下每一下停在本組哪個圓(本組裡的其他控件照走不記),直到焦點離開本組。 */
async function walk(gi, key, cap) {
  const stops = []
  let last = null
  for (let i = 0; i < cap; i++) {
    await page.keyboard.press(key)
    await flush()
    const w = await where(gi)
    last = w
    if (w.radio < 0 && !w.inGroup) return { stops, exitedTo: w.el, stuck: false }
    if (w.radio >= 0) stops.push(w.radio)
  }
  return { stops, exitedTo: last?.el ?? null, stuck: true }
}

/** 四個方向鍵各按一次:從目前該停的圓出發,回傳每一鍵之後焦點在哪、那一個有沒有被選起來。每一鍵都從同一個起點量(按完用反向鍵不可靠,直接把焦點與選取放回起點) */
async function arrowResults(id, g, tag) {
  const results = []
  for (const [key, step] of [['ArrowDown', 1], ['ArrowRight', 1], ['ArrowUp', -1], ['ArrowLeft', -1]]) {
    const from = await page.evaluate(({ gi, sel }) => {
      const group = document.querySelectorAll(`#storybook-root ${sel}`)[gi]
      const radios = [...group.querySelectorAll('[role="radio"]')].filter((r) => r.closest('[role="radiogroup"]') === group)
      const at = radios.findIndex((r) => r.getAttribute('aria-checked') === 'true' && !r.disabled)
      const start = at >= 0 ? at : radios.findIndex((r) => !r.disabled)
      radios[start].focus()
      return start
    }, { gi: g.gi, sel: RADIO_GROUP })
    const want = g.enabled[(g.enabled.indexOf(from) + step + g.enabled.length) % g.enabled.length]
    // 按住到焦點落定、選取跟上才放:Radix 靠「方向鍵還按著」分辨是不是方向鍵帶來的焦點,而焦點在 setTimeout 裡才移,
    // 固定按幾毫秒在忙的機器上會先放開(寫法同 agent-decision-card-option-press 的 K1)。等不到不在這裡判,由下面讀回的結果紅。
    await page.keyboard.down(key)
    await page.waitForFunction(({ gi, sel, want, readOnly }) => {
      const group = document.querySelectorAll(`#storybook-root ${sel}`)[gi]
      const target = group && [...group.querySelectorAll('[role="radio"]')].filter((r) => r.closest('[role="radiogroup"]') === group)[want]
      return !!target && document.activeElement === target && (readOnly || target.getAttribute('aria-checked') === 'true')
    }, { gi: g.gi, sel: RADIO_GROUP, want, readOnly: g.readOnly }, { timeout: WAIT_CAP_MS }).catch((e) => { if (e?.name !== 'TimeoutError') throw e })
    await page.keyboard.up(key)
    await flush()
    const got = await where(g.gi)
    const checked = (await listGroups()).find((x) => x.gi === g.gi)?.checked
    results.push({ id: 'arrow-keys', story: id, pass: got.radio === want && checked === (g.readOnly ? g.checked : want), label: `${tag} 按 ${key} 到第 ${want + 1} 個圓${g.readOnly ? ',唯讀的選取不變' : '並選起來'}`, detail: `從第 ${from + 1} 個圓出發,焦點在${got.radio >= 0 ? `第 ${got.radio + 1} 個圓` : got.el}、選中第 ${(checked ?? -1) + 1} 個` })
  }
  return results
}

async function runStory(id, fault) {
  const f = fault ? FAULTS[fault] : null
  const beforeSettle = f ? async (p) => { await p.addScriptTag({ content: f.script }) } : null
  // 有的 story(色彩矩陣、唯讀示範)本來就沒有可操作的 radiogroup:那則記「沒有群組」,不是失敗;
  // 但消費者 story 一定要有,而且全部加起來的群組數有下限(見主迴圈),免得整支閘量到 0 組還說通過
  await openStory(page, storyUrl(id), { settleFrames: 10, notFound: server.notFound, beforeSettle })
  const kinds = await classifyRadiogroups()
  if (kinds.unknown) throw new StoryRenderInstrumentError(`${id}:${kinds.unknown} 個 role="radiogroup" 的群組認不出是 RadioGroup(checked / unchecked)還是切換鈕組(on / off)—— 不能默默略過`)
  if (kinds.toggle) togglesSkipped.set(id, kinds.toggle)
  const groups = (await listGroups()).filter((g) => g.visible && g.enabled.length > 0)
  if (!groups.length && CONSUMERS.includes(id)) throw new StoryRenderInstrumentError(`${id}:消費者 story 裡沒有看得見、可操作的 radiogroup`)
  measured.set(id, groups.length)
  // 排列方向先量(還沒插哨兵、還沒按鍵,版面是 story 原樣)
  const results = await layoutResults(id, OWN.includes(id))
  if (f?.layoutOnly) return results
  for (const g of groups) {
    const expectTarget = g.checked >= 0 ? g.checked : g.enabled[0]
    const cap = g.radios + g.otherFocusables + 2
    const tag = `${id} 第 ${g.gi + 1} 組${g.name ? `「${g.name}」` : ''}(${g.radios} 個圓,已選 ${g.checked >= 0 ? `第 ${g.checked + 1} 個` : '無'})`
    for (const [dir, key, sentinel] of [['forward', 'Tab', 'before'], ['backward', 'Shift+Tab', 'after']]) {
      if (!(await arm(g.gi, sentinel))) throw new StoryRenderInstrumentError(`${tag}:哨兵拿不到焦點`)
      const w = await walk(g.gi, key, cap)
      const label = dir === 'forward' ? 'Tab' : 'Shift+Tab'
      const seq = `停留 ${w.stops.length ? w.stops.map((i) => `第 ${i + 1} 個圓`).join(' → ') : '(沒有停)'}${w.stuck ? `,按 ${cap} 下還在群組裡` : `,之後離開到 ${w.exitedTo}`}`
      results.push({ id: `${dir}-count`, story: id, pass: w.stops.length === 1 && !w.stuck, label: `${tag} ${label} 只停一次`, detail: seq })
      if (dir === 'forward' && w.stops.length >= 1) {
        results.push({ id: 'forward-target', story: id, pass: w.stops[0] === expectTarget, label: `${tag} Tab 進群組停在${g.checked >= 0 ? '已選的圓' : '第一個可用的圓'}(第 ${expectTarget + 1} 個)`, detail: seq })
      }
    }
    // 方向鍵最後量:會改選取。自我測試只有要量方向鍵的情形才按(別的病按了只是逐鍵等滿上限,夜間那格會逾時)
    if (OWN.includes(id) && g.enabled.length >= 2 && (!f || f.clean || f.expect.includes('arrow-keys'))) results.push(...await arrowResults(id, g, tag))
  }
  return results
}

const runs = SELFTEST ? Object.keys(FAULTS).filter((_, i) => !SHARD || i % SHARD.n === SHARD.k) : [null]
if (!runs.length) { console.error(`✗ --shard=${SHARD.k}/${SHARD.n}:這一片沒有分到任何情形,不能算通過`); process.exit(2) }
const report = []
/** 每則 story 量到幾組(主跑時印出;總組數低於下限 = 儀器失效)。 */
const measured = new Map()
/** 每則 story 略過的切換鈕組(role="radiogroup"、狀態詞 on / off;主跑時印出) */
const togglesSkipped = new Map()
/** 下限:2026-11-05 在 52ec0b6a 建置實數 RadioGroup 自己的 story 合計 20 組;少於 15 組 = story 被改到量不到,不是通過。 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「實量 17 組,下限 15 組」
const MIN_GROUPS = 15
/** 排列方向量到的橫排群組 / 直排相鄰選項對(主跑時印出;低於下限 = 儀器失效)。 */
const layoutMeasured = { horizontalGroups: 0, verticalPairs: 0, values: 0, inField: 0, inFieldValues: 0, inFieldReadonly: 0 }
/** 下限:2026-11-26 實數見主跑輸出;橫排 = 展示頁「水平排列」+ 設計規格頁的即時預覽兩組,少於 2 組 = 橫排範例被改到量不到。 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「少一組就是範例被改到量不到,下限 2 組」
const MIN_HORIZONTAL_GROUPS = 2
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「實量直排相鄰選項 17 對,下限 10 對」
const MIN_VERTICAL_PAIRS = 10
let checkboxGap
try {
  checkboxGap = await measureCheckboxReference()
} catch (e) {
  console.error(`✗ INSTRUMENT-FAIL RadioGroup 排列方向:${e?.message ?? String(e)}`)
  await browser.close(); await server.stop(); process.exit(2)
}
console.log(`Checkbox 橫排參考間距(${CHECKBOX_HORIZONTAL}):${checkboxGap}px`)
for (const fault of runs) {
  const results = []
  let error = null
  for (const id of STORIES) {
    try {
      results.push(...await runStory(id, fault))
    } catch (e) {
      const msg = e instanceof StoryRenderInstrumentError ? e.message : (e?.message ?? String(e))
      if (!SELFTEST) {
        console.error(`✗ INSTRUMENT-FAIL RadioGroup Tab 停留點:${id} 量測途中失敗 —— ${msg}`)
        await browser.close(); await server.stop(); process.exit(2)
      }
      error = `${id}:${msg}`
      break
    }
  }
  report.push({ fault, results, error })
}
await browser.close()
await server.stop()

if (SELFTEST) {
  let ok = true
  for (const r of report) {
    const f = FAULTS[r.fault]
    const red = new Set(r.results.filter((x) => !x.pass).map((x) => x.id))
    if (f.clean) {
      const quiet = !r.error && r.results.some((x) => x.id === 'arrow-keys') && red.size === 0
      ok = ok && quiet
      console.log(`${quiet ? '✓' : '✗'} selftest ${f.what}:${quiet ? `不紅(${r.results.length} 格)` : `不該紅卻紅了(${[...red].join(' / ') || r.error || '方向鍵一格都沒量到'})`}`)
      continue
    }
    const caught = !r.error && f.expect.every((id) => red.has(id))
    ok = ok && caught
    console.log(`${caught ? '✓' : '✗'} selftest ${f.what}:${caught ? `被 ${f.expect.join(' / ')} 指名紅(${r.results.filter((x) => !x.pass).length} 格)` : `沒抓到(該紅 ${f.expect.join(' / ')},實際紅 ${[...red].join(' / ') || '無'}${r.error ? `;途中 ${r.error}` : ''})`}`)
  }
  console.log(ok ? `\n✓ selftest${SHARD ? ` 第 ${SHARD.k}/${SHARD.n} 片` : ''}:${report.length} 種情形都判對(壞的指名紅、慢的不紅)` : '\n✗ selftest:沒抓全(這支閘是假綠)')
  process.exit(ok ? 0 : 1)
}

const { results } = report[0]
const ownGroups = OWN.reduce((n, id) => n + (measured.get(id) ?? 0), 0)
console.log(`量到的群組:${[...measured].map(([id, n]) => `${id.replace(/^design-system-components-/, '')}=${n}`).join('、')}`)
if (togglesSkipped.size) console.log(`略過的切換鈕組(role="radiogroup"、狀態詞 on / off,不是 RadioGroup):${[...togglesSkipped].map(([id, n]) => `${id.replace(/^design-system-components-/, '')}=${n}`).join('、')}`)
if (ownGroups < MIN_GROUPS) {
  console.error(`✗ INSTRUMENT-FAIL RadioGroup Tab 停留點:RadioGroup 自己的 story 只量到 ${ownGroups} 組(下限 ${MIN_GROUPS})—— story 被改到量不到,不能算通過`)
  process.exit(2)
}
console.log(`排列方向量到:橫排群組 ${layoutMeasured.horizontalGroups} 組、直排相鄰選項 ${layoutMeasured.verticalPairs} 對、只剩文字的 ${layoutMeasured.values} 組、表單欄位裡 ${layoutMeasured.inField} 組、檢視 ${layoutMeasured.inFieldValues} 組、唯讀 ${layoutMeasured.inFieldReadonly} 組`)
if (!layoutMeasured.inField || !layoutMeasured.inFieldValues || !layoutMeasured.inFieldReadonly) {
  console.error('✗ INSTRUMENT-FAIL RadioGroup 排列方向:表單欄位裡的單選組、檢視單選或唯讀單選一組都沒量到 —— 範例被改到量不到,不能算通過')
  process.exit(2)
}
if (!layoutMeasured.values) {
  console.error('✗ INSTRUMENT-FAIL RadioGroup 排列方向:檢視 / 唯讀只剩文字的組一組都沒量到 —— 範例被改到量不到,不能算通過')
  process.exit(2)
}
if (layoutMeasured.horizontalGroups < MIN_HORIZONTAL_GROUPS || layoutMeasured.verticalPairs < MIN_VERTICAL_PAIRS) {
  console.error(`✗ INSTRUMENT-FAIL RadioGroup 排列方向:橫排群組 ${layoutMeasured.horizontalGroups} 組(下限 ${MIN_HORIZONTAL_GROUPS})/ 直排相鄰選項 ${layoutMeasured.verticalPairs} 對(下限 ${MIN_VERTICAL_PAIRS})—— 範例被改到量不到,不能算通過`)
  process.exit(2)
}
const failed = results.filter((r) => !r.pass)
for (const r of failed) console.log(`✗ ${r.id} | ${r.label} | ${r.detail}`)
if (failed.length) {
  console.error(`\n✗ RadioGroup Tab 停留點 / 排列方向:${failed.length} / ${results.length} 格失敗(${new Set(failed.map((r) => r.story)).size} / ${STORIES.length} 則 story)`)
  process.exit(1)
}
console.log(`✓ RadioGroup Tab 停留點與排列方向全過:${STORIES.length} 則 story、${results.length} 格(每組 Tab / Shift+Tab 各停一次,停在已選 / 第一個可用的圓;四個方向鍵都換選項;橫排同一列、間距 = Checkbox 橫排 ${checkboxGap}px;直排列距 0)`)
