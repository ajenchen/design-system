#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/focus-canonical.md#一句話 「**鍵盤游標只由鍵盤移動;滑鼠只上色,不搬游標。**」
// ═══════════════════════════════════════════════════════════════════════════
// 全 DS 實測:滑鼠點一下會不會畫出鍵盤焦點框(BL-106,2026-12-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`ds-canonical/references/focus-canonical.md`「鍵盤游標只由鍵盤移動;滑鼠只上色」;
//       唯一的修正機制 `src/lib/pointer-focus-guard.ts`(畫框 CSS 一律 `:focus-visible:not([data-pointer-focus])`)。
// 由來:workspace 2026-11-30 回報滑鼠點 Tabs 分頁畫焦點框(Chromium);user 同日「到底還有多少類似情況到時候要一起盤查吧？」
//
// 量法(每一則 story 都打開,但**取樣**:同一元件的同一種控件(種類 = story 所屬元件 + tag + role + data-slot / data-sidebar)整個元件只點前 PER_SIG(2)次、每則 story 最多點 MAX_PER_STORY(8)次;只點 story 初始畫面上看得到的控件(點開的選單 / 對話框等浮層裡的內容不點);種類都已點過的 story 0 次點擊):
//   開 story → 等版面靜止 → 對每個候選控件(可點、看得到、不是文字輸入)重開一次 story、先按一下 Shift(= 稍早用過鍵盤)、真滑鼠點它的中心 → 等版面靜止 →
//   量 document.activeElement:`:focus-visible` 成立、沒有 `data-pointer-focus`、而且真的畫出 outline → 記一筆「滑鼠點出框」。
//   文字輸入(input 文字類 / textarea / contenteditable / role=textbox / 可打字的 combobox)不算:點了要打字,框是游標的一部分(focus-canonical.md)。
//   焦點落在哪裡都量(點觸發鈕打開選單、焦點進選單第一項也算)。
// 輸出:`--json=<檔>` 寫全部紀錄;stdout 列「滑鼠點出框」依元件分組。
// 判定:`--assert`(常駐閘模式)= 任何一筆「滑鼠點出框」→ exit 1;另一面「鍵盤進來要畫框」由 KEYBOARD_PROBES 量(從 body 真按 Tab 走到那一種控件,
//   框要真的畫出來),`--assert` 時一起跑。選單那一面由 MENU_CLOSE_PROBES 量(BL-444:真滑鼠打開 DropdownMenu、再用真滑鼠點觸發鈕 / 點選項收起,
//   收起後焦點回觸發鈕、不得畫框),`--assert` 時一起跑 —— 主掃描每則只點一下,碰不到「開 → 收」這一串。
// `--emulate-tabs-mousedown-focus`:DS 本身裝的 Radix Tabs 是 1.1.13(按下時不自己聚焦),產品端照依賴範圍 ^1.1.13 裝到 1.2.1(按下時
//   `event.currentTarget.focus()`,https://unpkg.com/@radix-ui/react-tabs@1.2.1/dist/index.mjs 第 127–130 行)—— 在頁面上 capture mousedown
//   對分頁呼叫 focus(),重現產品端的狀況(workspace 2026-11-30 回報的就是這個)。0.1.0-beta.161 起 DS 鎖檔也是 1.2.2(BL-233),真的分頁
//   按下時就會自己 focus()(node_modules/@radix-ui/react-tabs/dist/index.mjs:129);模擬留著,鎖檔退回 1.1 時照樣量得到產品端的情形。
// `--emulate-focus-visible-option-ignored`(`--focused` / `--selftest` 自動開):Radix Slider 1.6 按下把手時呼叫
//   `focus({ preventScroll: true, focusVisible: false })`(node_modules/@radix-ui/react-slider/dist/index.mjs:390);認得 `focusVisible` 選項的瀏覽器
//   (MDN「`false` to prevent visible indication that the element is focused」,https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/focus)
//   不會判 :focus-visible —— Chromium 就是,所以這裡量不到守衛的作用(2026-12-06 實量:把手 6 筆拿掉 data-pointer-focus 後 :focus-visible 仍是 false)。
//   不認這個選項的瀏覽器照舊判成立、靠守衛擋;在頁面上把 focus() 的 focusVisible 選項拿掉,重現那種瀏覽器。
// 對照組 `--selftest`:只量 Tabs / Slider、開兩種模擬,在量到焦點之後把 data-pointer-focus 拿掉(= 修前沒接守衛)→ 必須抓到「滑鼠點出框」;
//   選單那幾條:點觸發鈕收起量完拿掉觸發鈕的 data-pointer-focus、點選項收起改在不認 focusVisible 的模擬下跑 → 收起後觸發鈕都必須被抓到畫框。
// 實測紀錄(2026-12-12,BL-444):0.1.0-beta.162 起(BL-415 把還焦點提前到關閉那一刻)真滑鼠打開再點觸發鈕收起,觸發鈕畫框 —— 不必先按任何鍵
//   (AccountMenu / TreeView 列尾 ⋯ / Tabs ⌄ 三處,BL-415 前的建置 0 筆);滑鼠點選項收起畫框則 BL-415 前後都有。
// 實測紀錄(2026-12-01):0.1.0-beta.157 建置 1180 則 story 全開、共 1050 次點擊(其中 715 則因種類都已點過而 0 次)→ Slider 把手 8 種 12 筆(Radix Slider 1.3 按下時自己 focus());
//   加 emulate 後 Tabs 分頁同樣出框。CI:PR 閘只量 Tabs / Slider(`npm run test:pointer-focus-ring`,約 1 分鐘);全 DS 那一遍(同上取樣)在 focus-deep-gates.yml(約 25 分鐘)。
//   沒量到的:浮層打開後裡面的控件、同種控件第 3 次以後的出現、每則第 9 顆以後;要擴大就調 --per-sig / --max-per-story。
//
// Run: `node scripts/gates/browser/pointer-focus-ring-inventory.mjs [--static=<dir>] [--json=<out>] [--only=<regex>] [--focused] [--assert] [--emulate-tabs-mousedown-focus] [--emulate-focus-visible-option-ignored] [--selftest]`
//
// @gate-contract
//   保證: 滑鼠點一下不會畫出鍵盤焦點框(PR 閘量 Tabs 分頁與 Slider 把手,含產品端 Radix Tabs 1.2 按下即聚焦的情形):點前先按 Shift(= 稍早用過鍵盤),
//         點後焦點所在元素不得「:focus-visible 成立、而且真的畫出 outline」(有沒有 data-pointer-focus 不算數:標了但控件的 focus-visible class
//         沒排除標記照樣畫框,2026-12-12 BL-301 第一版就是這樣、舊判準「沒標記才算」讓它綠);另一面鍵盤 Tab 走到同一種控件時框必須真的畫出來。
//         外框空白處(FRAME_PROBES,2026-12-12 BL-301):點 DatePicker.Range 外框右緣往內 4px(不是控件)→ 外框程式聚焦的「結束日期」鈕同一判準不得畫框。
//         DropdownMenu 用真滑鼠打開、再點觸發鈕 / 點選項收起,焦點回觸發鈕且不畫框(BL-444)。
//   紅: --selftest(對照組):量到焦點後拿掉 data-pointer-focus(= 修前沒接 pointer-focus-guard),分頁、把手與外框空白處三種都必須被抓到「滑鼠點出框」;
//       外框空白處另一個對照組:標記留著、那一顆加回不排除標記的 focus-visible:focus-ring-inset(= BL-301 第一版)也必須被抓到,
//       抓不到 = 量具無效 exit 1;0.1.0-beta.157 建置實跑:Slider 把手 12 筆、加 emulate 後 Tabs 分頁同樣出框(BL-106 commit 52632a2a 訊息)。
//       選單那幾條的對照組:觸發鈕拿掉 data-pointer-focus / 還焦點不帶 focusVisible: false(不認的模擬)時必須抓到框;修前建置(3dc23878)現況那兩條紅。
//       meta-test scripts/tests/gates/browser/test-pointer-focus-ring-inventory.mjs 跑現況(PR 閘同參數)與 --selftest 兩面。
//   綠: 修後建置必綠:聚合量 = 全部點擊裡「滑鼠點出框」筆數為 0,且鍵盤那一面每格都畫框、選單那幾條收起後焦點在觸發鈕且不畫框;0 次有效點擊 = 判紅(不讀成通過);
//       選單沒打開 / 收起後沒卸載 = 儀器失效判紅;選單收起後等節點卸載(停穩的終態)才量;
//       判準是點擊後的穩態 DOM(:focus-visible、屬性、computed outline),每次點擊前重開範例,重跑結果相同。

import fs from 'node:fs'
import { join, resolve } from 'node:path'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } from '../../lib/launch-browser.mjs'

const arg = (n, d) => process.argv.find((x) => x.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const SELFTEST = process.argv.includes('--selftest')
const ASSERT = process.argv.includes('--assert') || SELFTEST
const S = resolve(arg('static', join(process.cwd(), 'storybook-static')))
/** `--focused`:PR 閘的主掃描只量已知會在按下時自己聚焦的兩種控件(Tabs 分頁、Slider 把手;選單那一面另由 MENU_CLOSE_PROBES 量,不受這個篩選);全 DS 那一遍在 focus-deep-gates.yml 排程跑 */
const FOCUSED = process.argv.includes('--focused') || SELFTEST
const ONLY = arg('only', FOCUSED ? 'components-(tabs|slider)-' : null)
const EMULATE_TABS = process.argv.includes('--emulate-tabs-mousedown-focus') || SELFTEST
/** 不認 focus() `focusVisible` 選項的瀏覽器(見檔頭);PR 閘(`--focused`)與對照組一律開,全 DS 那一遍由 workflow 明寫 */
const EMULATE_FV_IGNORED = process.argv.includes('--emulate-focus-visible-option-ignored') || FOCUSED
/** 鍵盤那一面:[story id, 要走到的控件(CSS)] —— 從 body 真按 Tab,走到第一個符合的控件時框要真的畫出來 */
const KEYBOARD_PROBES = [
  ['design-system-components-tabs-展示--default', '[role="tab"]'],
  ['design-system-components-slider-設計規格--overview', '[role="slider"]'],
]
/**
 * 外框空白處那一面(2026-12-12,BL-301):[story id, 外框(CSS)] —— 主迴圈只點控件中心,點不到「外框自己按下時程式聚焦裡面那一顆」這一型。
 * 先按一下 Shift(同主迴圈:稍早用過鍵盤),真滑鼠點外框右緣往內 4px 的垂直中線(DatePicker.Range:右側月曆圖示 pointer-events-none,
 * 命中的是外框本身 → onMouseDown 程式聚焦離指標最近的「結束日期」鈕),量焦點所在元素會不會畫框。那一點命中的若是控件、或在外框外 = 儀器失效。
 * 對照組(--selftest):量到後拿掉 data-pointer-focus(= 修前沒標)→ 必須抓到「滑鼠點出框」(修前同一情境焦點「結束日期」:focus-visible、outline solid 2px)。
 */
const FRAME_PROBES = [
  ['design-system-components-datepicker-展示--range-popover-open', '[data-field-mode="edit"]:has(> [data-range-end="end"])'],
]
/**
 * 選單那一面(BL-444,2026-12-12):真滑鼠點觸發鈕打開、再用真滑鼠收起 —— 收起時 DS 把焦點還給觸發鈕,不得畫鍵盤框
 * (dropdown-menu.spec.md「A11y 預設」Focus「滑鼠收起不畫框」)。主掃描每則只點一下、只點初始畫面,碰不到「開 → 收」這一串;
 * 全 DS 掃描那三筆紅(選單開著的範例再點觸發鈕)只是同一件事在範例上的樣子。
 *   close 'trigger':點觸發鈕收起 —— 選單在按下那一下就收起,還焦點落在指標按著的時候 → pointerFocusGuard(認不認 focusVisible 的瀏覽器都不畫,
 *     所以照主掃描的模擬跑);
 *   close 'item':滑鼠點選項收起 —— 還焦點在 click,靠 returnFocusToOpener 的 focusVisible: false,量認這個選項的瀏覽器(nativeFocusVisible;
 *     不認的照 lib/overlay-focus-return.ts 檔頭寫明的退化畫框)。
 * --selftest:'trigger' 量完拿掉 data-pointer-focus(= 觸發鈕沒掛守衛)、'item' 改在不認 focusVisible 的模擬下跑(= 還焦點沒帶 focusVisible: false),兩條都必須抓到框。
 */
const MENU_CLOSE_PROBES = [
  { id: 'design-system-components-dropdownmenu-展示--default', trigger: '[aria-haspopup="menu"]', close: 'trigger', nativeFocusVisible: false },
  { id: 'design-system-components-dropdownmenu-展示--default', trigger: '[aria-haspopup="menu"]', close: 'item', nativeFocusVisible: true },
  // SplitButton 的箭頭鈕不是 Button 原本的樣子:它自己寫焦點框的 class,漏了守衛那一段就會畫(2026-12-22 品質關卡)
  { id: 'design-system-components-splitbutton-展示--create-task', trigger: '[data-split-button] [aria-haspopup="menu"]', close: 'trigger', nativeFocusVisible: false },
  // 側欄底部的帳號列:SidebarMenuButton 也自己寫焦點框的 class,同一個漏法(2026-12-23)
  { id: 'design-system-components-sidebar-展示--mixed-content', trigger: 'button[aria-label="Alan Chen,帳號與設定"]', close: 'trigger', nativeFocusVisible: false },
]
const PER_SIG = Number(arg('per-sig', 2))
const MAX_PER_STORY = Number(arg('max-per-story', 8))
requireStorybookBuild(join(S, 'index.json'))

const index = JSON.parse(fs.readFileSync(join(S, 'index.json'), 'utf8'))
const stories = Object.values(index.entries).filter((e) => e.type === 'story' && (!ONLY || new RegExp(ONLY).test(e.id)))
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: 1280, height: 800 } })
// 產品端 Radix Tabs 1.2.1 的按下行為(見檔頭);每次導覽都裝
if (EMULATE_TABS) await pg.addInitScript(() => {
  document.addEventListener('mousedown', (e) => {
    const tab = e.button === 0 && !e.ctrlKey && e.target instanceof Element ? e.target.closest('[role="tab"]:not([disabled])') : null
    if (tab instanceof HTMLElement) tab.focus()
  }, true)
})
// 不認 focusVisible 選項的瀏覽器(見檔頭):focus() 收到的選項拿掉 focusVisible,其餘照傳;每次導覽都裝。
// 呼叫當下讀 window.__pfrNativeFocusVisible:選單那一面「滑鼠點選項收起」量的是認這個選項的瀏覽器(見 MENU_CLOSE_PROBES),那一則開完後設 true 關掉模擬
if (EMULATE_FV_IGNORED) await pg.addInitScript(() => {
  const focus = HTMLElement.prototype.focus
  HTMLElement.prototype.focus = function (options) {
    if (!window.__pfrNativeFocusVisible && options && typeof options === 'object' && 'focusVisible' in options) {
      const { focusVisible: _ignored, ...rest } = options
      return focus.call(this, rest)
    }
    return focus.call(this, options)
  }
})

/** 頁面端:候選控件(看得到、可點、不是文字輸入);回 [{ i, sig, label, x, y }] */
function candidates() {
  const SEL = 'button, a[href], summary, [role="tab"], [role="button"], [role="checkbox"], [role="switch"], [role="radio"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="treeitem"], [role="gridcell"], [role="slider"], [role="link"], div[role="combobox"], button[role="combobox"], [tabindex="0"]'
  const TEXT_INPUT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="range"]):not([type="color"]):not([type="file"]), textarea, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="searchbox"], input[role="combobox"]'
  const root = document.querySelector('#storybook-root') ?? document.body
  const out = []
  const els = [...root.querySelectorAll(SEL)]
  els.forEach((el, i) => {
    if (el.matches(TEXT_INPUT) || el.closest('[inert],[aria-hidden="true"]') || el.matches('[disabled],[aria-disabled="true"]')) return
    const r = el.getBoundingClientRect()
    if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || Number(cs.opacity) === 0 || cs.pointerEvents === 'none') return
    const x = r.left + r.width / 2, y = r.top + r.height / 2
    const hit = document.elementFromPoint(x, y)
    if (!hit || !(hit === el || el.contains(hit))) return
    const slot = el.getAttribute('data-slot') ?? el.getAttribute('data-sidebar') ?? (el.hasAttribute('data-radix-collection-item') ? 'radix-item' : '')
    out.push({ i, sig: `${el.tagName.toLowerCase()}|${el.getAttribute('role') ?? ''}|${slot}`, label: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24), x, y })
  })
  return out
}
/** 頁面端:點完之後焦點在哪、會不會畫框 */
function focusState() {
  const a = document.activeElement
  if (!a || a === document.body || a === document.documentElement) return { where: 'body', ring: false }
  const TEXT_INPUT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="range"]):not([type="color"]):not([type="file"]), textarea, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="searchbox"], input[role="combobox"]'
  const fv = a.matches(':focus-visible')
  const guarded = a.hasAttribute('data-pointer-focus')
  // 真的畫出來的框:DS 的焦點框一律是 outline(base.css 全域外描邊 / focus-ring-inset / -emphasis);寬 > 0、樣式不是 none、顏色不透明
  const cs = getComputedStyle(a)
  const painted = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !/rgba\([^)]*,\s*0\)|transparent/.test(cs.outlineColor)
  return {
    outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, painted,
    where: `${a.tagName.toLowerCase()}${a.getAttribute('role') ? `[role=${a.getAttribute('role')}]` : ''}${a.getAttribute('data-slot') ? `[data-slot=${a.getAttribute('data-slot')}]` : ''}「${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 20)}」`,
    textInput: a.matches(TEXT_INPUT), focusVisible: fv, guarded,
    // 判準是「真的畫出框」,不是「有沒有標記」:標了 data-pointer-focus、控件自己的 focus-visible class 卻沒排除標記(例:`focus-visible:focus-ring-inset`
    // 沒寫 `not-data-pointer-focus:`)照樣畫框 —— 2026-12-12 BL-301 第一版就是這樣,舊判準(!guarded)把它當成沒畫(M37 代理)
    ring: fv && !a.matches(TEXT_INPUT) && painted,
  }
}

const seen = new Map()
const records = []
let instrument = 0
const t0 = Date.now()
/** --selftest 只要證明「守衛拿掉就抓得到框」:分頁、把手各抓到一次就夠,抓到的那一種其餘 story 不再開(兩種都沒抓到 = 全部開完、結尾判紅) */
const SELFTEST_KINDS = { tab: 'components-tabs-', slider: 'components-slider-' }
const kindsLeft = () => Object.keys(SELFTEST_KINDS).filter((role) => !records.some((r) => r.sabotaged && r.ring && r.where.includes(`[role=${role}]`)))
for (const [n, s] of stories.entries()) {
  if (SELFTEST && !kindsLeft().some((role) => s.id.includes(SELFTEST_KINDS[role]))) continue
  const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(s.id)}&viewMode=story`
  const component = s.title
  let cands
  try {
    await openStory(pg, url, { waitFor: '#storybook-root > *', settleFrames: 6, notFound: sv.notFound, timeoutMs: 15000 })
    cands = await pg.evaluate(candidates)
  } catch (e) {
    instrument++; records.push({ story: s.id, component, error: String(e?.message ?? e).split('\n')[0] }); continue
  }
  let clicked = 0
  for (const c of cands) {
    if (SELFTEST && !kindsLeft().includes(c.sig.split('|')[1])) continue
    const key = `${component}|${c.sig}`
    const count = seen.get(key) ?? 0
    if (count >= PER_SIG || clicked >= MAX_PER_STORY) continue
    seen.set(key, count + 1)
    clicked++
    try {
      if (clicked > 1) await openStory(pg, url, { waitFor: '#storybook-root > *', settleFrames: 6, notFound: sv.notFound, timeoutMs: 15000 })
      // 同一個 index 位置的元素重開後未必是同一顆(story 有隨機 / 時間):用位置點,量的是「那一點上的那顆控件」
      // 先按一下 Shift(焦點在 body,不觸發任何東西)= 使用者稍早在頁面上用過鍵盤(例:在欄位打過字)—— Chromium 此後把「程式聚焦」判成
      // :focus-visible,直到下一次**滑鼠聚焦**才清掉(pointer-focus-guard.ts 檔頭);元件在按下時自己呼叫 focus() 的,這一下就會露出框。
      // 預設滑鼠聚焦的控件照樣被清掉、不會誤報。
      await pg.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur())
      await pg.keyboard.press('Shift')
      await pg.mouse.move(c.x, c.y)
      await pg.mouse.down(); await pg.mouse.up()
      await settleAfterInteraction(pg, { frames: 6 })
      const f = await pg.evaluate(focusState)
      if (SELFTEST && /\[role=(tab|slider)\]/.test(f.where) && f.guarded) {
        // 對照組:拿掉守衛屬性(= 修前沒接 pointer-focus-guard)再量一次
        await pg.evaluate(() => document.activeElement?.removeAttribute('data-pointer-focus'))
        Object.assign(f, await pg.evaluate(focusState), { sabotaged: true })
      }
      records.push({ story: s.id, component, sig: c.sig, label: c.label, ...f })
    } catch (e) {
      instrument++; records.push({ story: s.id, component, sig: c.sig, label: c.label, error: String(e?.message ?? e).split('\n')[0] })
    }
  }
  if ((n + 1) % 50 === 0) console.error(`… ${n + 1}/${stories.length} story,${records.length} 筆,${Math.round((Date.now() - t0) / 1000)}s`)
}
// 鍵盤那一面:從 body 真按 Tab(最多 30 下)走到指定控件,框要真的畫出來(:focus-visible、沒有 data-pointer-focus、outline 畫了)
const keyboard = []
if (ASSERT) for (const [id, sel] of KEYBOARD_PROBES) {
  try {
    await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor: sel, settleFrames: 6, notFound: sv.notFound, timeoutMs: 15000 })
    await pg.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur())
    let hit = null
    for (let n = 0; n < 30 && !hit; n++) {
      await pg.keyboard.press('Tab')
      if (await pg.evaluate((s) => document.activeElement?.matches(s) ?? false, sel)) hit = await pg.evaluate(focusState)
    }
    keyboard.push({ id, sel, ok: !!hit?.ring, state: hit })
  } catch (e) { keyboard.push({ id, sel, ok: false, error: String(e?.message ?? e).split('\n')[0] }) }
}
// 外框空白處那一面(見 FRAME_PROBES):點外框、不是點控件 → 焦點被程式放進去的那一顆不得畫框;記進 records(與主迴圈同一個判準 ring)
const frames = []
if (ASSERT) for (const [id, sel] of FRAME_PROBES) {
  try {
    await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor: sel, settleFrames: 6, notFound: sv.notFound, timeoutMs: 15000 })
    const at = await pg.evaluate((s) => {
      const frame = document.querySelector(s)
      if (!frame) return { error: `找不到外框 ${s}` }
      const r = frame.getBoundingClientRect(), x = r.right - 4, y = r.top + r.height / 2
      const hit = document.elementFromPoint(x, y)
      if (!hit || !frame.contains(hit)) return { error: `外框右緣往內 4px 那一點命中的不在外框裡(${hit?.tagName ?? '無'})` }
      if (hit.closest('button, a, input, [role="button"]')) return { error: `外框右緣往內 4px 那一點命中的是控件(${hit.closest('button, a, input, [role="button"]').tagName}),不是外框空白處` }
      return { x, y }
    }, sel)
    if (at.error) { instrument++; frames.push({ id, ok: false, error: at.error }); continue }
    await pg.keyboard.press('Shift')
    await pg.mouse.move(at.x, at.y)
    await pg.mouse.down(); await pg.mouse.up()
    await settleAfterInteraction(pg, { frames: 6 })
    const f = await pg.evaluate(focusState)
    if (f.where === 'body') { instrument++; frames.push({ id, ok: false, error: '點外框後焦點在 body(外框沒把焦點放進任何一顆)—— 量不到' }); continue }
    if (SELFTEST && f.guarded) {
      // 對照組二(BL-301 第一版的樣子):標記留著、那一顆加回不排除標記的 focus-visible:focus-ring-inset → 判準看畫出來的框,必須抓到
      const marked = await pg.evaluate(() => { const a = document.activeElement; a?.classList.add('focus-visible:focus-ring-inset'); return a?.hasAttribute('data-pointer-focus') ?? false })
      records.push({ story: id, component: 'frame-probe', sig: 'frame-blank-marked', label: '外框空白處(標了、class 沒排除標記)', ...(await pg.evaluate(focusState)), sabotaged: marked })
      await pg.evaluate(() => document.activeElement?.classList.remove('focus-visible:focus-ring-inset'))
      // 對照組一:拿掉標記(= 修前起訖鈕沒接 pointer-focus-guard)
      await pg.evaluate(() => document.activeElement?.removeAttribute('data-pointer-focus'))
      Object.assign(f, await pg.evaluate(focusState), { sabotaged: true })
    }
    records.push({ story: id, component: 'frame-probe', sig: 'frame-blank', label: '外框空白處', ...f })
    frames.push({ id, ok: !f.ring, state: f })
  } catch (e) { instrument++; frames.push({ id, ok: false, error: String(e?.message ?? e).split('\n')[0] }) }
}
// 選單那一面(見 MENU_CLOSE_PROBES):先按 Shift(同主掃描的前提)→ 真滑鼠點觸發鈕打開 → 選單開著 → 真滑鼠收起 → 等選單卸載(停穩的終態,不量收起動畫中)→ 量焦點
const menuClose = []
const menuOpen = () => !!document.querySelector('[role="menu"][data-state="open"]')
const menuGone = () => !document.querySelector('[role="menu"]')
const centerOf = (sel) => {
  const el = document.querySelector(sel)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}
if (ASSERT) for (const p of MENU_CLOSE_PROBES) {
  const native = p.nativeFocusVisible && !SELFTEST
  const rec = { ...p, native }
  try {
    await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(p.id)}&viewMode=story`, { waitFor: p.trigger, settleFrames: 6, notFound: sv.notFound, timeoutMs: 15000 })
    if (native) await pg.evaluate(() => { window.__pfrNativeFocusVisible = true })
    await pg.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur())
    await pg.keyboard.press('Shift')
    const at = await pg.evaluate(centerOf, p.trigger)
    if (!at) throw new Error(`找不到觸發鈕 ${p.trigger}`)
    await pg.mouse.move(at.x, at.y)
    await pg.mouse.down(); await pg.mouse.up()
    rec.opened = !!(await pg.waitForFunction(menuOpen, null, { timeout: 3000 }).catch(() => null))
    await settleAfterInteraction(pg, { frames: 6 })
    const to = p.close === 'trigger' ? at : await pg.evaluate(centerOf, '[role="menu"][data-state="open"] [role="menuitem"]:not([data-disabled])')
    if (!to) throw new Error('選單裡找不到可點的選項')
    await pg.mouse.move(to.x, to.y)
    await pg.mouse.down(); await pg.mouse.up()
    rec.closed = !!(await pg.waitForFunction(menuGone, null, { timeout: 3000 }).catch(() => null))
    await settleAfterInteraction(pg, { frames: 6 })
    rec.onTrigger = await pg.evaluate((s) => document.activeElement?.matches(s) ?? false, p.trigger)
    rec.state = await pg.evaluate(focusState)
    if (SELFTEST && p.close === 'trigger' && rec.state.guarded) {
      // 對照組:拿掉守衛屬性(= 觸發鈕沒掛 pointerFocusGuard)再量一次
      await pg.evaluate(() => document.activeElement?.removeAttribute('data-pointer-focus'))
      rec.state = { ...(await pg.evaluate(focusState)), sabotaged: true }
    }
    // 量具前提:真的打開、真的收起(卸載)—— 不成立就量不到要守的事,是儀器失效,不是通過
    rec.ok = rec.opened && rec.closed && rec.onTrigger && !rec.state.ring
  } catch (e) { rec.ok = false; rec.error = String(e?.message ?? e).split('\n')[0] }
  menuClose.push(rec)
}
await br.close(); await sv.stop()

const rings = records.filter((r) => r.ring)
const byComp = new Map()
for (const r of rings) { const k = `${r.component} :: ${r.sig}`; byComp.set(k, [...(byComp.get(k) ?? []), r]) }
const out = arg('json', null)
if (out) fs.writeFileSync(out, JSON.stringify({ stories: stories.length, clicks: records.filter((r) => !r.error).length, instrument, rings, records, keyboard, menuClose }, null, 1))
console.log(`量了 ${stories.length} 則 story、${records.filter((r) => !r.error).length} 次滑鼠點擊、儀器失效 ${instrument} 次;滑鼠點出框 ${rings.length} 筆(${byComp.size} 種)`)
for (const [k, rs] of byComp) console.log(`✗ ${k} ×${rs.length}:例 ${rs[0].story}「${rs[0].label}」→ 焦點在 ${rs[0].where}`)
for (const k of keyboard) console.log(`${k.ok ? '✓' : '✗'} 鍵盤 Tab 走到 ${k.sel}(${k.id})→ 畫出焦點框 | ${JSON.stringify(k.state ?? k.error ?? '走不到')}`)
for (const k of frames) console.log(`${k.ok ? '✓' : '✗'} 滑鼠點外框空白處(${k.id})→ 焦點${k.state ? `在 ${k.state.where}、${k.state.ring ? '畫出鍵盤焦點框' : '沒畫框'}` : `量不到:${k.error}`}`)
for (const m of menuClose) {
  const how = m.close === 'trigger' ? '點觸發鈕收起' : `滑鼠點選項收起(${m.native ? '認' : '不認'} focusVisible 的瀏覽器)`
  const why = m.error ?? (!m.opened ? '儀器失效:點觸發鈕沒打開選單' : !m.closed ? '儀器失效:收起後選單沒卸載' : !m.onTrigger ? `焦點沒回觸發鈕(在 ${m.state?.where})` : m.state.ring ? `觸發鈕畫出鍵盤焦點框 ${m.state.outline}` : `焦點回觸發鈕、不畫框(focusVisible=${m.state.focusVisible} guarded=${m.state.guarded})`)
  console.log(`${SELFTEST ? (m.state?.ring ? '✓' : '✗') : m.ok ? '✓' : '✗'} 選單 ${how}(${m.id})${SELFTEST ? '〔對照組〕' : ''}:${why}`)
}
if (SELFTEST) {
  const caughtTab = rings.some((r) => r.sabotaged && r.where.includes('[role=tab]'))
  const caughtSlider = rings.some((r) => r.sabotaged && r.where.includes('[role=slider]'))
  const caughtFrame = rings.some((r) => r.sabotaged && r.sig === 'frame-blank')
  const caughtMarked = rings.some((r) => r.sabotaged && r.sig === 'frame-blank-marked')
  // 選單那幾條:觸發鈕沒掛守衛 / 還焦點沒帶 focusVisible: false 時,收起後觸發鈕都必須被抓到畫框(前提:真的開、真的收、焦點在觸發鈕)
  const caughtMenu = (close) => { const probes = menuClose.filter((m) => m.close === close); return probes.length > 0 && probes.every((m) => m.opened && m.closed && m.onTrigger && m.state?.ring) }
  const caughtMenuTrigger = caughtMenu('trigger'), caughtMenuItem = caughtMenu('item')
  const ok = caughtTab && caughtSlider && caughtFrame && caughtMarked && caughtMenuTrigger && caughtMenuItem
  console.log(ok ? '✓ selftest:拿掉分頁 / 把手 / 外框點進去那一顆 / 選單觸發鈕的守衛、外框那一顆標了但 class 沒排除標記、還焦點不帶 focusVisible: false 時全部抓到框 —— 量具有效' : `✗ selftest:沒抓到(分頁 ${caughtTab} / 把手 ${caughtSlider} / 外框空白處拿掉標記 ${caughtFrame} / 外框空白處標了但 class 照畫 ${caughtMarked} / 點觸發鈕收起 ${caughtMenuTrigger} / 點選項收起 ${caughtMenuItem})—— 量具無效`)
  process.exit(ok ? 0 : 1)
}
if (ASSERT) process.exit(rings.length || records.filter((r) => !r.error).length === 0 || keyboard.some((k) => !k.ok) || frames.some((k) => !k.ok) || menuClose.some((m) => !m.ok) ? 1 : 0)
