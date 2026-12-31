#!/usr/bin/env node
// @implements packages/design-system/src/components/SegmentedControl/segmented-control.spec.md#A11y 預設 「停在有原因的停用項上時不選、值不變」
/**
 * @implements packages/design-system/src/components/SegmentedControl/segmented-control.spec.md#disabled 「有原因的停用項:**方向鍵停得到、Enter / 空白 / 點擊不切換、值不變**;**滑過與聚焦出 Tooltip 說原因**」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#邊界案例 「有原因的停用項:**鍵盤停得到、不能執行**」
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「↑ / ↓ / Home / End 停得到、Enter 不選;游標停到(鍵盤)立即、滑過照 Tooltip 延遲,原因出在選項右側、不蓋其他選項」
 * @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#檢視先開一種 「停用的項目照畫在檢視切換裡、不能切過去;有原因的方向鍵停得到、滑過與聚焦出 Tooltip(上方)、讀屏念得到原因」
 * @implements packages/design-system/src/components/Button/button.spec.md#狀態疊加(開啟中 / pressed / aria-disabled) 「差別在 Tab 停得到、聚焦也出 Tooltip、讀屏念原因」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#按了之後自己變停用:焦點留在原處(2026-10-01;AI 推導,待辦總帳 N69) 「停在一串裡的某一項,它被停用 —— 單選、分段、膠囊、側欄的列、摺疊標題 —— 焦點留在那一項,↑ ↓ ← → 照樣從它往兩邊走;離開後才換回原生停用、照舊跳過」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#按了之後自己變停用:焦點留在原處(2026-10-01;AI 推導,待辦總帳 N69) 「停在側欄某一列的行內動作上、那一列被停用(動作收走)→ 焦點到那一列。」
 * @implements packages/design-system/src/components/RadioGroup/radio-group.spec.md#邊界案例 「正停在上面的那一個被停用 → 焦點留著,方向鍵從它往兩邊走」
 * @implements packages/design-system/src/components/SegmentedControl/segmented-control.spec.md#disabled 「有沒有給原因，焦點都留著，方向鍵從它往兩邊走」
 * @implements packages/design-system/src/components/Chip/chip.spec.md#State 「正停在上面的那一個被停用:焦點留著」
 * @implements packages/design-system/src/components/Sidebar/sidebar.spec.md#邊界案例 「正停在那一列(或它的行內動作)時被停用 → 焦點留在那一列,`↑` `↓` 從它往兩邊走,離開後才照上面」
 * @implements packages/design-system/src/components/Accordion/accordion.spec.md#邊界狀態 「正停在那個標題上時被停用:焦點留著、按了不展開,離開後才略過」
 * @implements packages/design-system/src/patterns/element-anatomy/inline-action.spec.md#API 設計 「正停在它上面時被停用,焦點留著」
 * @gate-contract
 *   保證: 「停用、但說明原因」的項目(`disabled` + `disabledReason`)在真瀏覽器裡照規格運作 —— SegmentedControl(BL-096,
 *         segmented-control.spec.md「狀態 › disabled」)、Calendar 檢視切換的停用項(calendar-parts.spec.md「檢視先開一種」)、
 *         DropdownMenu(BL-003 收尾,dropdown-menu.spec.md「停用項的原因」)、Command(command.spec.md「邊界案例」Disabled item)同一套。
 *         格(SC = 分段控制、CAL = 行事曆檢視切換、MENU = 選單、CMD = Command;各區塊量哪幾格寫在格名上):
 *         K 方向鍵停得到(有原因)/ 跳過(沒原因,對照)—— SC / CAL / MENU;V Enter / 空白 / 點擊都不改值(選單:勾選不變、選單不關)—— SC / CAL / MENU;
 *         T 方向鍵停到 → 立刻出 Tooltip、內容 = 原因(只有圖示時 = 名稱 + 原因)—— SC / CAL / MENU;H 滑鼠滑過 → 出同一句(DS Tooltip 的延遲)—— SC / MENU;
 *         P 分段控制的 Tooltip 在上方(不蓋相鄰選項)—— SC;E 第一下 Esc 只收提示(選單照開、焦點不動)—— SC / MENU;
 *         A 讀屏:瀏覽器算好的無障礙樹(CDP Accessibility)裡這一項 disabled、描述 = 原因,不靠 Tooltip 開著(提示關著時量)—— SC / CAL / MENU;
 *           CMD-A:產品自己也傳 aria-describedby 時,描述 = 產品那段 + 原因(合併,不互相蓋掉;BL-096 規格核對 N3)。
 *         單顆控件(BL-185,keyboard-model-canonical.md「單獨的按鈕與 assist chip」;BTN = AgentToolbar 的讚 / 倒讚(Button disabledReason)、
 *         CHIP = AgentMessage 的附件(Chip assist disabledReason)、PC = 名片的語音通話(PersonData.actionStates 轉到 Button)):
 *         K Tab 停得到(BTN:複製 → Tab → 讚;CHIP:Shift+Tab 從下一顆回到它)、T 聚焦出 Tooltip(BTN 只有圖示 = 名稱 + 原因)、H 滑過出原因、
 *         V Enter / 空白 / 點擊不呼叫 handler(範例的 handler 會跳 Toast:沒跳 = 沒呼叫)、A 讀屏 disabled + 描述 = 原因 —— BTN / CHIP / PC(PC 只量 A / H)。
 *         握著焦點時被停用(held-*,DS 原始碼打包量,不需要 storybook):單選、分段、膠囊、側欄的列、摺疊標題、按鈕、行內動作 ——
 *         焦點留在那一項、Enter / 空白不觸發、方向鍵往兩邊走、離開後才換回原生停用、長相與原生停用相同;說明原因的整顆重新掛上,焦點接回來;
 *         停在側欄列的行內動作上、那一列被停用 → 焦點到那一列;整組停用照瀏覽器原生;焦點已經被產品接去別處就不搶;
 *         整塊藏起再打開,焦點不自己跳回按鈕;摺疊標題自己帶的停用照樣算。
 *   紅: --selftest 逐一造回壞掉的形狀:有原因的項目改回原生 disabled / 選單跳過它(方向鍵跳過)、拿掉 aria-describedby(讀屏念不到)、拿掉 aria-disabled
 *       (讀屏當成可用)、Tooltip 整個不出、Enter 時把值切走 / 選單選了就關(值或選單有變的儀器靈敏度對照)、Tooltip 出在下方、
 *       Esc 一次全關(提示與選單一起關)、產品的描述蓋掉原因 —— 每一個都必須讓它點名的那幾格紅。
 *   綠: 全部量到且照規格時 exit 0。開 story 走 lib/launch-browser.mjs openStory(等被量的元素本身出現,不睡固定時間);
 *       開不起來 / 等不到 = 儀器失效(exit 2,INSTRUMENT-FAIL),不讀成通過也不算對照組結果。
 *
 * Run: `node scripts/gates/browser/disabled-reason-invariant.mjs [--selftest]`(讀 `<cwd>/storybook-static`);`--source` 只跑「握著焦點時被停用」那一段,不需要 storybook
 */
import { join } from 'node:path'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, StoryRenderInstrumentError, waitForFocusStable, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { InstrumentError, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const STATIC = join(process.cwd(), 'storybook-static')
const SOURCE = process.argv.includes('--source')
const server = SOURCE ? null : await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
const report404 = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
const SELFTEST = process.argv.includes('--selftest')

const STORY_SEGMENTED = 'design-system-components-segmentedcontrol-展示--disabled-reason-probe'
// SegmentedControl(Radix toggle-group type="single")那一組單選鈕的外框:認「裝著這些 radio 的那一組」,不認某一版的 role 字。
// toggle-group 1.1.11(DS 範圍 ^ 的下緣)輸出 role="group"(dist/index.mjs:107),1.2.2 起單選輸出 role="radiogroup"(dist/index.mjs:28;BL-233 鎖檔升版)。
// 只認 group 的寫法在新鎖檔上 30 秒等不到 7 顆 radio → 儀器失效(2026-12-07 本機兩趟重現)。
const RADIO_GROUP = ':is([role="group"], [role="radiogroup"])'
const STORY_CALENDAR = 'design-system-components-calendar-展示--views-coming-soon'
const STORY_MENU = 'design-system-components-dropdownmenu-展示--switch-items'
const STORY_COMMAND = 'design-system-internal-command-展示--disabled-reason-with-own-description'
const STORY_AGENT = 'design-system-components-agentpanel-展示--disabled-with-reason'
const STORY_PROFILE = 'design-system-components-profilecard-展示--action-disabled-with-reason'
const RATING_OFF_REASON = '工作區管理員已關閉回覆評分'
const FILE_DELETED_REASON = '檔案已被擁有者刪除,無法開啟'
const CALL_OFF_REASON = '對方離線中,上線後才能撥打語音通話'
const storyUrl = (id) => `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`

/** 對照組:每一個把一條規則造壞,expect = 必須紅的格名前綴 */
const MUTANTS = [
  { name: '有原因的項目改回原生 disabled / 選單跳過它(方向鍵跳過、收不到滑過)', expect: ['SC-K', 'CAL-K', 'MENU-K', 'BTN-K', 'CHIP-K'],
    dom: () => {
      for (const el of document.querySelectorAll('[role="radio"][aria-disabled="true"]')) { el.removeAttribute('aria-disabled'); el.disabled = true }
      // 單顆按鈕 / chip(沒有 role 的 button):改回原生 disabled = Tab 跳過
      for (const el of document.querySelectorAll('button:not([role])[aria-disabled="true"]')) { el.removeAttribute('aria-disabled'); el.disabled = true }
      // 選單項是 Radix 的 roving focus,DOM 上關不掉它的 focusable:改成「焦點一落到它就搬到下一項」= 跳過
      document.addEventListener('focusin', (event) => {
        const el = event.target
        if (!(el instanceof HTMLElement) || el.getAttribute('aria-disabled') !== 'true' || !/^menuitem/.test(el.getAttribute('role') ?? '')) return
        const items = [...document.querySelectorAll('[role^="menuitem"]')]
        const next = items[items.indexOf(el) + 1] ?? items[0]
        if (next && next !== el) next.focus()
      }, true)
    } },
  { name: '拿掉 aria-describedby(讀屏念不到原因)', expect: ['SC-A', 'CAL-A', 'MENU-A', 'CMD-A', 'BTN-A', 'CHIP-A', 'PC-A'],
    dom: () => { for (const el of document.querySelectorAll('[aria-disabled="true"][aria-describedby]')) el.removeAttribute('aria-describedby') } },
  { name: '拿掉 aria-disabled(讀屏當成可用)', expect: ['SC-A', 'CAL-A', 'MENU-A', 'BTN-A', 'CHIP-A', 'PC-A'],
    dom: () => { for (const el of document.querySelectorAll('[aria-disabled="true"]')) el.removeAttribute('aria-disabled') } },
  { name: 'Tooltip 整個不出', expect: ['SC-T', 'SC-H', 'CAL-T', 'MENU-T', 'MENU-H', 'BTN-T', 'BTN-H', 'CHIP-T', 'PC-H'],
    css: '[role="tooltip"], [data-radix-popper-content-wrapper]:has([role="tooltip"]) { display: none !important; }' },
  { name: 'Enter 時把值切走 / 選單選了就關 / 單顆控件的 handler 被呼叫(儀器靈敏度:值、選單或 Toast 有變一定要紅)', expect: ['SC-V', 'MENU-V', 'BTN-V', 'CHIP-V'],
    dom: () => {
      document.addEventListener('keydown', (event) => {
        const el = document.activeElement
        if (event.key !== 'Enter' || el?.getAttribute('aria-disabled') !== 'true') return
        if (el.getAttribute('role') === 'radio') {
          const next = [...el.parentElement.querySelectorAll('[role="radio"]')].find((r) => r !== el && !r.disabled && r.getAttribute('aria-disabled') !== 'true' && r.getAttribute('aria-checked') !== 'true')
          next?.click()
        } else if (/^menuitem/.test(el.getAttribute('role') ?? '')) {
          // 停用項按了 Enter 卻把選單關掉(= 當成選了):用「按在選單外面」關(Radix 的 pointerdown-outside;合成的 Esc 不會被 DS 的 Esc 分層接受)
          setTimeout(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' })), 0)
        } else if (el.tagName === 'BUTTON' && !el.getAttribute('role')) {
          // 單顆控件被按下卻照樣呼叫了 handler:範例的 handler 會跳 Toast —— 造出同一句 Toast 字(V 格看的就是它)
          const fired = document.createElement('div')
          fired.textContent = /^附件/.test(el.getAttribute('aria-label') ?? '') ? '開啟「Q3-營收報表.xlsx」' : '已送出評分'
          document.body.append(fired)
        }
      }, true)
    } },
  { name: '分段控制的 Tooltip 出在下方(會蓋到相鄰那一排)', expect: ['SC-P'],
    css: '[data-radix-popper-content-wrapper]:has([role="tooltip"]) { translate: 0 80px !important; }' },
  { name: 'Esc 一次全關(提示與選單一起關)', expect: ['MENU-E'],
    dom: () => {
      document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !event.isTrusted || !document.querySelector('[role="tooltip"]')) return
        // 這一下 Esc 收提示之外,選單也一起關(用「按在選單外面」關,理由同上)
        setTimeout(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' })), 0)
      }, true)
    } },
  { name: '產品的描述蓋掉原因(aria-describedby 只剩產品那段)', expect: ['CMD-A'],
    dom: () => { for (const el of document.querySelectorAll('[aria-disabled="true"][aria-describedby]')) el.setAttribute('aria-describedby', el.getAttribute('aria-describedby').split(' ')[0]) } },
]

/** 讀瀏覽器算好的無障礙樹:名稱 = name 的節點的 disabled 與 description(CDP Accessibility) */
async function axNode(page, name) {
  const cdp = await page.context().newCDPSession(page)
  try {
    const { nodes } = await cdp.send('Accessibility.getFullAXTree')
    const hit = nodes.find((n) => !n.ignored && n.name?.value === name)
    if (!hit) return null
    const prop = (key) => hit.properties?.find((p) => p.name === key)?.value?.value
    return { role: hit.role?.value, disabled: prop('disabled') === true, description: hit.description?.value ?? '' }
  } finally {
    await cdp.detach()
  }
}

const tooltipText = (page) => page.evaluate(() => [...document.querySelectorAll('[role="tooltip"]')].map((el) => el.textContent?.trim() ?? '').filter(Boolean).join(' / '))
async function waitTooltip(page, includes, timeout) {
  try {
    await page.waitForFunction((want) => [...document.querySelectorAll('[role="tooltip"]')].some((el) => {
      const box = el.parentElement?.getBoundingClientRect() ?? el.getBoundingClientRect()
      return want.every((w) => (el.textContent ?? '').includes(w)) && box.width > 0 && getComputedStyle(el.parentElement ?? el).display !== 'none'
    }), includes, { timeout, polling: 'raf' })
    return true
  } catch { return false }
}
// 焦點所在項目的名字:aria-label,或看得見的字(不含讀屏用的隱藏原因 —— 它是描述,不是名稱)
const focusedName = (page) => page.evaluate(() => {
  const el = document.activeElement
  if (!el) return ''
  if (el.getAttribute('aria-label')) return el.getAttribute('aria-label')
  const clone = el.cloneNode(true)
  for (const hidden of clone.querySelectorAll('[hidden]')) hidden.remove()
  return clone.textContent?.trim() ?? ''
})
// 方向鍵:Radix 的 roving focus 在 setTimeout 裡搬焦點(RovingFocusGroup onKeyDown),按完要等焦點穩定再讀,不是立刻讀
async function press(page, key) {
  await page.keyboard.press(key)
  await waitForFocusStable(page, { frames: 5 })
}
const checkedValue = (page, groupName) => page.evaluate(([g, container]) => {
  const group = document.querySelector(`${container}[aria-label="${g}"]`)
  const on = group?.querySelector('[role="radio"][aria-checked="true"]')
  if (!on) return null
  const clone = on.cloneNode(true)
  for (const hidden of clone.querySelectorAll('[hidden]')) hidden.remove()
  return on.getAttribute('aria-label') ?? clone.textContent?.trim()
}, [groupName, RADIO_GROUP])

async function applyMutant(page, mutant) {
  if (!mutant) return
  if (mutant.css) await page.addStyleTag({ content: mutant.css })
  if (mutant.dom) await page.evaluate(mutant.dom)
}

/** 一趟:三則 story 各開一次,回傳每一格 { id, ok, detail } */
async function runOnce(page, mutant) {
  const results = []
  const check = (id, ok, detail = '') => results.push({ id, ok: Boolean(ok), detail })
  {
    // ── SegmentedControl:文字組「清單 / 看板(停用、沒原因)/ 時間軸(停用、有原因)/ 行事曆」+ 只有圖示組「靠左 / 置中 / 靠右(停用、有原因)」──
    await openStory(page, storyUrl(STORY_SEGMENTED), {
      waitFor: (container) => document.querySelectorAll(`${container} [role="radio"]`).length === 7, waitForArg: RADIO_GROUP,
      settleFrames: 5, notFound: server.notFound,
    })
    await applyMutant(page, mutant)
    const radio = (name) => page.getByRole('radio', { name, exact: true })
    // A(先量:提示關著時讀屏照樣念得到原因)
    const ax = await axNode(page, '時間軸')
    check('SC-A 讀屏:時間軸 disabled、描述 = 即將推出', ax && ax.disabled && ax.description === '即將推出', JSON.stringify(ax))
    const axIcon = await axNode(page, '靠右')
    check('SC-A 讀屏(只有圖示):靠右 disabled、描述 = 原因', axIcon && axIcon.disabled && axIcon.description === '表格欄位不支援靠右', JSON.stringify(axIcon))
    // K:清單 → → 跳過看板(沒原因)、停在時間軸(有原因)
    await radio('清單').focus()
    await press(page, 'ArrowRight')
    const afterRight = await focusedName(page)
    check('SC-K 方向鍵:沒原因的看板跳過、有原因的時間軸停得到', afterRight === '時間軸', `焦點 = ${afterRight}`)
    // T:方向鍵停到 → 立刻出原因(400ms 內,DS Tooltip 鍵盤聚焦不等延遲)
    check('SC-T 方向鍵停到 → Tooltip = 原因', afterRight === '時間軸' && await waitTooltip(page, ['即將推出'], 400), await tooltipText(page))
    // P:Tooltip 在上方(底 ≤ 項目頂)
    const place = await page.evaluate(() => {
      const tip = document.querySelector('[role="tooltip"]')?.parentElement
      const item = document.activeElement
      if (!tip || !item) return null
      return { tipBottom: tip.getBoundingClientRect().bottom, itemTop: item.getBoundingClientRect().top }
    })
    check('SC-P Tooltip 在上方', place && place.tipBottom <= place.itemTop + 0.5, JSON.stringify(place))
    // E:Esc 收提示、焦點不動
    await page.keyboard.press('Escape')
    const tipGone = await page.waitForFunction(() => !document.querySelector('[role="tooltip"]'), null, { timeout: 1000 }).then(() => true, () => false)
    check('SC-E 第一下 Esc 收提示、焦點留著', tipGone && await focusedName(page) === '時間軸', `焦點 = ${await focusedName(page)}`)
    // V:Enter / 空白不切換
    await radio('時間軸').focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    const afterKeys = await checkedValue(page, '檢視')
    check('SC-V Enter / 空白不切換(值仍是清單)', afterKeys === '清單', `目前值 = ${afterKeys}`)
    // V:點擊不切換
    await radio('時間軸').click({ force: true })
    const afterClick = await checkedValue(page, '檢視')
    check('SC-V 點擊不切換(值仍是清單)', afterClick === '清單', `目前值 = ${afterClick}`)
    // H:滑鼠滑過 → 出同一句(DS Tooltip 延遲 + 餘裕;先把焦點移走、指標停在別處)
    await page.mouse.move(5, 5)
    await page.evaluate(() => document.activeElement?.blur())
    await page.waitForFunction(() => !document.querySelector('[role="tooltip"]'), null, { timeout: 2000 }).catch(() => {})
    await radio('時間軸').hover({ force: true })
    check('SC-H 滑過 → Tooltip = 原因', await waitTooltip(page, ['即將推出'], 2500), await tooltipText(page))
    const cursor = await radio('時間軸').evaluate((el) => getComputedStyle(el).cursor)
    check('SC-H 游標 = 禁止符號', cursor === 'not-allowed', cursor)
    // T(只有圖示):靠左 → → 置中 → 靠右(停用、有原因)→ Tooltip = 名稱 + 原因
    await page.mouse.move(5, 5)
    await radio('靠左').focus()
    await press(page, 'ArrowRight')
    await press(page, 'ArrowRight')
    const iconFocus = await focusedName(page)
    check('SC-K(只有圖示)方向鍵停得到有原因的靠右', iconFocus === '靠右', `焦點 = ${iconFocus}`)
    check('SC-T(只有圖示)Tooltip = 名稱 + 原因', iconFocus === '靠右' && await waitTooltip(page, ['靠右', '表格欄位不支援靠右'], 400), await tooltipText(page))

    // ── Calendar 檢視切換:日、週停用(即將推出)、月可用 ──
    await openStory(page, storyUrl(STORY_CALENDAR), {
      waitFor: () => document.querySelectorAll('[data-calendar-toolbar] [role="radio"]').length === 3 && !!document.querySelector('[role="grid"]'),
      settleFrames: 5, notFound: server.notFound,
    })
    await applyMutant(page, mutant)
    const calAx = await axNode(page, '週')
    check('CAL-A 讀屏:週 disabled、描述 = 即將推出', calAx && calAx.disabled && calAx.description === '即將推出', JSON.stringify(calAx))
    const monthChecked = await page.evaluate(() => document.querySelector('[data-calendar-toolbar] [role="radio"][aria-checked="true"]')?.textContent?.trim())
    check('CAL-D 預設檢視 = 第一個能用的(月),切換照畫 3 項', monthChecked === '月', `選中 = ${monthChecked}`)
    await page.locator('[data-calendar-toolbar] [role="radio"]', { hasText: '月' }).focus()
    await press(page, 'ArrowLeft')
    const calFocus = await focusedName(page)
    check('CAL-K 方向鍵停得到停用的週', calFocus === '週', `焦點 = ${calFocus}`)
    check('CAL-T 停到週 → Tooltip = 即將推出', calFocus === '週' && await waitTooltip(page, ['即將推出'], 400), await tooltipText(page))
    await page.keyboard.press('Enter')
    const stillMonth = await page.evaluate(() => document.querySelector('[role="grid"]')?.getAttribute('aria-label') ?? '')
    check('CAL-V Enter 不切到週(格陣仍是月行事曆)', stillMonth.startsWith('月行事曆'), stillMonth)

    // ── DropdownMenu:「自動翻譯訊息」停用、有原因(play 已打開選單)──
    await openStory(page, storyUrl(STORY_MENU), {
      waitFor: () => [...document.querySelectorAll('[role="menuitemcheckbox"]')].some((el) => (el.textContent ?? '').includes('自動翻譯訊息')),
      settleFrames: 5, notFound: server.notFound,
    })
    await applyMutant(page, mutant)
    const menuItem = page.getByRole('menuitemcheckbox', { name: /自動翻譯訊息/ })
    const menuName = await menuItem.evaluate((el) => el.textContent?.trim() ?? '')
    const menuAx = await page.evaluate(() => {
      const el = [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((x) => (x.textContent ?? '').includes('自動翻譯訊息'))
      return el ? { ariaDisabled: el.getAttribute('aria-disabled'), checked: el.getAttribute('aria-checked') } : null
    })
    const axMenu = await (async () => {
      const cdp = await page.context().newCDPSession(page)
      try {
        const { nodes } = await cdp.send('Accessibility.getFullAXTree')
        const hit = nodes.find((n) => !n.ignored && n.role?.value === 'menuitemcheckbox' && (n.name?.value ?? '').includes('自動翻譯訊息'))
        return hit ? { disabled: hit.properties?.find((p) => p.name === 'disabled')?.value?.value === true, description: hit.description?.value ?? '' } : null
      } finally { await cdp.detach() }
    })()
    check('MENU-A 讀屏:自動翻譯訊息 disabled、描述 = 原因', axMenu && axMenu.disabled && axMenu.description === '工作區管理員已統一開啟', JSON.stringify({ axMenu, menuAx, menuName }))
    // K:方向鍵走過一圈,停得到它(Radix 選單的焦點在項目上)
    let reached = false
    await page.getByRole('menuitemcheckbox').first().focus()
    for (let i = 0; i < 8 && !reached; i++) {
      reached = await page.evaluate(() => (document.activeElement?.textContent ?? '').includes('自動翻譯訊息'))
      if (!reached) await press(page, 'ArrowDown')
    }
    check('MENU-K 方向鍵停得到有原因的停用項', reached)
    check('MENU-T 停到 → Tooltip = 原因', reached && await waitTooltip(page, ['工作區管理員已統一開啟'], 600), await tooltipText(page))
    // 選單開著 = data-state="open"(收合動畫期間節點還在、data-state 先變 closed —— 只看節點在不在會把「已經在關」讀成開著);
    // 「選單不關」是負向斷言,給 300ms 觀察窗(同 overlay-shortcut-scope 的做法)
    const menuIsOpen = () => page.evaluate(() => !!document.querySelector('[role="menu"][data-state="open"]'))
    await page.keyboard.press('Escape')
    const tipClosed = await page.waitForFunction(() => !document.querySelector('[role="tooltip"]'), null, { timeout: 1000 }).then(() => true, () => false)
    await untilSettled(page)
    check('MENU-E 第一下 Esc 只收提示、選單照開', tipClosed && await menuIsOpen())
    await page.keyboard.press('Enter')
    await untilSettled(page)
    const menuAfter = await page.evaluate(() => {
      const el = [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((x) => (x.textContent ?? '').includes('自動翻譯訊息'))
      return { checked: el?.getAttribute('aria-checked') ?? null, menuOpen: !!document.querySelector('[role="menu"][data-state="open"]') }
    })
    check('MENU-V Enter 不切換、選單不關', menuAfter.checked === menuAx?.checked && menuAfter.menuOpen, JSON.stringify(menuAfter))
    // H:重開這一則(焦點與提示歸零),滑鼠滑過停用項 → 出原因(DS Tooltip 的延遲 + 餘裕)
    await openStory(page, storyUrl(STORY_MENU), {
      waitFor: () => [...document.querySelectorAll('[role="menuitemcheckbox"]')].some((el) => (el.textContent ?? '').includes('自動翻譯訊息')),
      settleFrames: 5, notFound: server.notFound,
    })
    await applyMutant(page, mutant)
    await page.getByRole('menuitemcheckbox', { name: /全寬顯示/ }).hover()
    await page.waitForFunction(() => !document.querySelector('[role="tooltip"]'), null, { timeout: 2000 }).catch(() => {})
    await page.getByRole('menuitemcheckbox', { name: /自動翻譯訊息/ }).hover()
    check('MENU-H 滑過停用項 → Tooltip = 原因', await waitTooltip(page, ['工作區管理員已統一開啟'], 2500), await tooltipText(page))

    // ── Command:「封存專案」停用、有原因,產品另外傳 aria-describedby(常駐說明)──
    await openStory(page, storyUrl(STORY_COMMAND), {
      waitFor: () => [...document.querySelectorAll('[role="option"]')].some((el) => (el.textContent ?? '').includes('封存專案')),
      settleFrames: 5, notFound: server.notFound,
    })
    await applyMutant(page, mutant)
    const cmdAx = await (async () => {
      const cdp = await page.context().newCDPSession(page)
      try {
        const { nodes } = await cdp.send('Accessibility.getFullAXTree')
        const hit = nodes.find((n) => !n.ignored && n.role?.value === 'option' && (n.name?.value ?? '').includes('封存專案'))
        return hit ? { disabled: hit.properties?.find((p) => p.name === 'disabled')?.value?.value === true, description: hit.description?.value ?? '' } : null
      } finally { await cdp.detach() }
    })()
    check('CMD-A 讀屏:產品的說明與停用原因都在描述裡(合併)', cmdAx && cmdAx.disabled && cmdAx.description.includes('封存後成員只能檢視') && cmdAx.description.includes('只有專案擁有者可以封存'), JSON.stringify(cmdAx))

    // ── 單顆控件(BL-185):AgentPanel「停用評分與失效附件」—— 讚 / 倒讚(Button disabledReason)、Q3 報表附件(Chip assist disabledReason)──
    const bodyHas = (text) => page.evaluate((t) => document.body.innerText.includes(t), text)
    await openStory(page, storyUrl(STORY_AGENT), {
      waitFor: () => !!document.querySelector('button[aria-label="讚"]') && !!document.querySelector('button[aria-label^="附件：Q3"]'),
      settleFrames: 5, notFound: server.notFound,
    })
    await applyMutant(page, mutant)
    const btnAx = await axNode(page, '讚')
    check('BTN-A 讀屏:讚 disabled、描述 = 原因', btnAx && btnAx.disabled && btnAx.description === RATING_OFF_REASON, JSON.stringify(btnAx))
    const chipAx = await axNode(page, '附件：Q3-營收報表.xlsx')
    check('CHIP-A 讀屏:Q3 報表附件 disabled、描述 = 原因', chipAx && chipAx.disabled && chipAx.description === FILE_DELETED_REASON, JSON.stringify(chipAx))
    // K / T:從「複製」按 Tab → 停在讚、Tooltip = 名稱 + 原因
    await page.locator('button[aria-label="複製"]').last().focus()
    await press(page, 'Tab')
    const btnFocus = await focusedName(page)
    check('BTN-K Tab 停得到有原因的停用鈕(複製 → 讚)', btnFocus === '讚', `焦點 = ${btnFocus}`)
    check('BTN-T 聚焦 → Tooltip = 名稱 + 原因', btnFocus === '讚' && await waitTooltip(page, ['讚', RATING_OFF_REASON], 800), await tooltipText(page))
    // V:Enter / 空白 / 點擊都不呼叫 onLike(它會跳「已送出評分」的 Toast);負向斷言給 300ms 觀察窗
    await page.keyboard.press('Enter')
    await page.keyboard.press(' ')
    // 點擊是刺激不是被量的東西:對照組把它改回原生 disabled 時 Playwright 點不到,點不到 = handler 本來就不會被呼叫,不讓它中斷整趟
    await page.locator('button[aria-label="讚"]').click({ force: true, timeout: 2000 }).catch(() => {})
    await untilSettled(page)
    check('BTN-V Enter / 空白 / 點擊不呼叫 handler(沒跳 Toast)', !(await bodyHas('已送出評分')))
    // CHIP:從下一顆附件 Shift+Tab 回到它
    await page.locator('button[aria-label="附件：客戶名單.csv"]').focus()
    await press(page, 'Shift+Tab')
    const chipFocus = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
    check('CHIP-K Tab 停得到有原因的停用 chip(客戶名單 ← Q3 報表)', chipFocus === '附件：Q3-營收報表.xlsx', `焦點 = ${chipFocus}`)
    check('CHIP-T 聚焦 → Tooltip = 原因', chipFocus === '附件：Q3-營收報表.xlsx' && await waitTooltip(page, [FILE_DELETED_REASON], 800), await tooltipText(page))
    await page.keyboard.press('Enter')
    await page.locator('button[aria-label="附件：Q3-營收報表.xlsx"]').click({ force: true, timeout: 2000 }).catch(() => {})
    await untilSettled(page)
    check('CHIP-V Enter / 點擊不呼叫 handler(沒跳「開啟」Toast)', !(await bodyHas('開啟「Q3-營收報表.xlsx」')))
    // H:滑鼠滑過倒讚 → 出原因(先移到別處收掉前一顆的提示)
    await page.mouse.move(0, 0)
    await page.waitForFunction(() => !document.querySelector('[role="tooltip"]'), null, { timeout: 2000 }).catch(() => {})
    await page.locator('button[aria-label="倒讚"]').hover({ force: true, timeout: 2000 }).catch(() => {})
    check('BTN-H 滑過 → Tooltip = 名稱 + 原因', await waitTooltip(page, ['倒讚', RATING_OFF_REASON], 2500), await tooltipText(page))

    // ── 名片(PersonData.actionStates → ProfileCardDefaultActions → Button):語音通話停用、有原因 ──
    await openStory(page, storyUrl(STORY_PROFILE), {
      waitFor: () => [...document.querySelectorAll('button')].some((b) => (b.textContent ?? '').includes('語音通話')),
      settleFrames: 5, notFound: server.notFound,
    })
    await applyMutant(page, mutant)
    const pcAx = await axNode(page, '語音通話')
    check('PC-A 讀屏:語音通話 disabled、描述 = 原因', pcAx && pcAx.disabled && pcAx.description === CALL_OFF_REASON, JSON.stringify(pcAx))
    await page.getByRole('button', { name: '語音通話' }).hover({ force: true, timeout: 2000 }).catch(() => {})
    check('PC-H 滑過 → Tooltip = 原因', await waitTooltip(page, [CALL_OFF_REASON], 2500), await tooltipText(page))
  }
  return results
}

// ── 握著焦點時被停用(keyboard-model-canonical.md「按了之後自己變停用:焦點留在原處」)──
const HELD_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Trash2 } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/design-system/components/Accordion/accordion'
import { Button } from '@/design-system/components/Button/button'
import { Chip, ChipGroup } from '@/design-system/components/Chip/chip'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { ItemInlineActionButton } from '@/design-system/patterns/element-anatomy/item-anatomy'
// 弄壞用的樣式(不寫在這裡就不會編出來) [:disabled>*>&]:text-fg-disabled
const w = window as any, PLANS = ['免費版', '團隊版', '企業版'], WHY = '名額已滿'
const did = (what: string) => () => { w.__did.push(what) }
/** off = 停在上面的那一項被停用,all = 整組被停用 */
const CASES: Record<string, (off: boolean, all: boolean) => React.ReactNode> = {
  radio: (off, all) => <RadioGroup aria-label="方案" defaultValue="團隊版" disabled={all} onValueChange={did('換')}>{PLANS.map((p) => <RadioGroupItem key={p} value={p} label={p} aria-label={p} disabled={off && p === '團隊版'} onClick={did('點')} />)}</RadioGroup>,
  segment: (off, all) => <SegmentedControl aria-label="方案" defaultValue="團隊版" disabled={all} onValueChange={did('換')}>{PLANS.map((p) => <SegmentedControlItem key={p} value={p} aria-label={p} disabled={off && p === '團隊版'}>{p}</SegmentedControlItem>)}</SegmentedControl>,
  'segment-why': (off) => <SegmentedControl aria-label="方案" defaultValue="免費版" onValueChange={did('換')}>{PLANS.map((p) => <SegmentedControlItem key={p} value={p} aria-label={p} disabled={off && p === '團隊版'} disabledReason={off && p === '團隊版' ? WHY : undefined}>{p}</SegmentedControlItem>)}</SegmentedControl>,
  chips: (off) => <ChipGroup type="multiple" aria-label="方案" defaultValue={['團隊版']} onValueChange={did('換')}>{PLANS.map((p) => <Chip key={p} value={p} aria-label={p} disabled={off && p === '團隊版'} onClick={did('點')}>{p}</Chip>)}</ChipGroup>,
  assist: (off) => <Chip variant="assist" aria-label="團隊版" disabled={off} onClick={did('點')}>團隊版</Chip>,
  'assist-why': (off) => <Chip variant="assist" aria-label="團隊版" disabled={off} disabledReason={WHY} onClick={did('點')}>團隊版</Chip>,
  'button-why': (off) => <Button aria-label="團隊版" disabled={off} disabledReason={WHY} onClick={did('點')}>團隊版</Button>,
  elsewhere: (off) => <>{off && <input autoFocus aria-label="候補信箱" />}<Button aria-label="團隊版" disabled={off} disabledReason={WHY}>團隊版</Button></>,
  sidebar: (off) => <SidebarProvider><Sidebar><SidebarContent><SidebarMenu>{PLANS.map((p) => <SidebarMenuItem key={p}><SidebarMenuButton aria-label={p} isActive={p === '團隊版'} disabled={off && p === '團隊版'} onClick={did('點')} inlineActions={[{ icon: Trash2, label: '刪除' + p, onClick: did('刪') }]}>{p}</SidebarMenuButton></SidebarMenuItem>)}</SidebarMenu></SidebarContent></Sidebar></SidebarProvider>,
  accordion: (off) => <Accordion type="single" collapsible onValueChange={did('換')}>{PLANS.map((p) => <AccordionItem key={p} value={p} disabled={off && p === '團隊版'}><AccordionTrigger aria-label={p}>{p}</AccordionTrigger><AccordionContent>每月計費</AccordionContent></AccordionItem>)}</Accordion>,
  inline: (off) => <ItemInlineActionButton icon={Trash2} aria-label="團隊版" disabled={off} onClick={did('點')} />,
  title: () => <Accordion type="single" collapsible onValueChange={did('換')}>{PLANS.map((p) => <AccordionItem key={p} value={p}><AccordionTrigger aria-label={p} disabled={p === '團隊版'}>{p}</AccordionTrigger><AccordionContent>每月計費</AccordionContent></AccordionItem>)}</Accordion>,
  // off = 按鈕停用並說明原因,all = 整塊藏起(裡面有東西還在載入)
  hide: (off, all) => <React.Suspense fallback={null}>{all && <Loading />}<Button aria-label="團隊版" disabled={off} disabledReason={WHY}>關閉面板</Button></React.Suspense>,
}
const never = new Promise(() => {})
function Loading(): never { throw never }
function Page({ id }: { id: string }) { const [now, set] = React.useState({ off: false, all: false }); w.__set = (next: any) => flushSync(() => set({ off: false, all: false, ...next })); return CASES[id](now.off, now.all) }
const root = createRoot(document.getElementById('root')!)
let n = 0
w.__show = (id: string) => { w.__did = []; flushSync(() => root.render(<TooltipProvider key={n++}><button id="before">前一顆</button><div data-case={id} style={{ width: 400 }}><Page id={id} /></div></TooltipProvider>)) }
w.__item = (name = '團隊版') => document.querySelector('[data-case] [aria-label="' + name + '"]')
w.__on = () => (document.activeElement === document.body ? '頁面' : document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.id)
/** 這一項現在的樣子:本身與裡面每一層的顏色、框、游標、透明度 */
w.__look = () => [w.__item(), ...w.__item().querySelectorAll('*'), ...(w.__item().labels ?? [])].filter((el: any) => !el.hidden).map((el: Element) => { const s = getComputedStyle(el); return [s.color, s.backgroundColor, s.borderTopColor, s.cursor, s.opacity, s.pointerEvents, s.stroke].join() }).join('\\n')
root.render(<p data-harness-ready="">ready</p>)
// 弄壞 held-look-cursor 換上的 class;樣式從沒弄壞的原始碼編,這裡不寫就沒有那條規則(前後要留空白,貼著中文標點掃不到): aria-disabled:pointer-events-none
`
const HELD_LOOKS = ['radio', 'segment', 'chips', 'assist', 'sidebar', 'accordion', 'inline']
/** 停在「團隊版」上,它被停用:→ 焦點在哪、按了有沒有反應、方向鍵到哪、離開後是不是換回原生停用 */
const heldRow = (id, show, what, { arrow, from, why } = {}) => ({ id: `held-${id}`, group: 'held', show, what: `停在上面時被停用:${what}`, run: async ({ page, d }) => {
  const on = async () => { await d.settle(); return page.evaluate(() => window.__on()) }
  await page.evaluate((name) => window.__item(name).focus(), from ?? '團隊版')
  if (await on() !== (from ?? '團隊版')) throw new InstrumentError(`held-${id}:一開始沒有停在那一項`)
  await page.evaluate(() => window.__set({ off: true }))
  const got = [await on()]
  await page.keyboard.press('Enter'); await page.keyboard.press('Space'); await d.settle()
  got.push(await page.evaluate(() => (window.__item().getAttribute('aria-disabled') === 'true' ? '讀屏念停用' : '讀屏沒念停用') + (window.__did.length ? `、有反應(${window.__did})` : '、沒反應')))
  if (arrow) { await page.keyboard.press(arrow); got.push(await on()) }
  await page.evaluate(() => document.getElementById('before').focus()); await d.settle()
  got.push(await page.evaluate(() => (window.__item().disabled ? '離開後原生停用' : '離開後還停得到')))
  const want = ['團隊版', '讀屏念停用、沒反應', ...(arrow ? ['企業版'] : []), why ? '離開後還停得到' : '離開後原生停用']
  return [got.join() === want.join(), got.join(' → ')]
} })
/** 整組停用:照瀏覽器原生失去焦點 */
const allRow = (show, what) => ({ id: `held-all-${show}`, group: 'held', show, control: true, what: `對照:停在上面時整組被停用,${what}照瀏覽器原生`, run: async ({ page, d }) => {
  await page.evaluate(() => { window.__item().focus(); window.__set({ all: true }) }); await d.settle()
  const got = await page.evaluate(() => [window.__on(), window.__item().disabled ? '原生停用' : '不是原生停用'])
  return [got.join() === '頁面,原生停用', got.join('、')]
} })
const HELD_ROWS = [
  heldRow('radio', 'radio', '單選', { arrow: 'ArrowDown' }), heldRow('segment', 'segment', '分段', { arrow: 'ArrowRight' }), heldRow('segment-why', 'segment-why', '分段、說明原因', { arrow: 'ArrowRight', why: true }),
  heldRow('chips', 'chips', '篩選膠囊', { arrow: 'ArrowRight' }), heldRow('assist', 'assist', '動作膠囊'), heldRow('assist-why', 'assist-why', '動作膠囊、說明原因', { why: true }), heldRow('button-why', 'button-why', '按鈕、說明原因', { why: true }),
  heldRow('sidebar', 'sidebar', '側欄的列', { arrow: 'ArrowDown' }), heldRow('sidebar-action', 'sidebar', '側欄列上的行內動作 → 那一列', { arrow: 'ArrowDown', from: '刪除團隊版' }),
  heldRow('accordion', 'accordion', '摺疊標題', { arrow: 'ArrowDown' }), heldRow('inline', 'inline', '行內動作'),
  allRow('radio', '單選'), allRow('segment', '分段'),
  { id: 'held-title', group: 'held', show: 'title', what: '摺疊標題自己帶的停用 → 原生停用、按了不展開', run: async ({ page, d }) => {
    await page.evaluate(() => window.__item().click()); await d.settle()
    const got = await page.evaluate(() => [window.__item().disabled ? '原生停用' : '不是原生停用', window.__did.length ? '展開了' : '沒展開'])
    return [got.join() === '原生停用,沒展開', got.join('、')]
  } },
  { id: 'held-hide', group: 'held', show: 'hide', what: '停在按鈕上,整塊藏起、點空白處、再打開 → 焦點不自己跳回按鈕(打開時剛好停用也一樣)', run: async ({ page, d }) => {
    const got = []
    for (const next of [{}, { off: true }]) {
      await page.evaluate(() => { window.__show('hide'); window.__item().focus(); window.__set({ all: true }) }); await d.settle()
      if (await page.evaluate(() => window.__item().checkVisibility())) throw new InstrumentError('held-hide:整塊沒有藏起')
      await page.evaluate(() => document.activeElement.blur()); await d.settle()
      await page.evaluate((state) => window.__set(state), next); await d.settle()
      got.push(await page.evaluate(() => window.__on()))
    }
    return [got.join() === '頁面,頁面', `再打開:焦點在 ${got[0]};打開時停用:焦點在 ${got[1]}`]
  } },
  { id: 'held-elsewhere', group: 'held', show: 'elsewhere', what: '停用的同時產品把焦點給了新出現的輸入框 → 不搶', run: async ({ page, d }) => {
    await page.evaluate(() => { window.__item().focus(); window.__set({ off: true }) }); await d.settle()
    const on = await page.evaluate(() => window.__on()); return [on === '候補信箱', `焦點在 ${on}`]
  } },
  { id: 'held-look', group: 'held', show: 'radio', what: '握著焦點時被停用的長相,與原生停用一樣', run: async ({ page, d }) => {
    const odd = []
    for (const show of HELD_LOOKS) {
      await page.evaluate((id) => { window.__show(id); window.__item().focus(); window.__set({ off: true }) }, show); await d.settle()
      const held = await page.evaluate(() => window.__look()); await page.evaluate(() => document.getElementById('before').focus()); await d.settle()
      if (held !== await page.evaluate(() => window.__look())) odd.push(show)
    }
    return [!odd.length, odd.length ? `不一樣:${odd.join('、')}` : `${HELD_LOOKS.length} 種都一樣`]
  } },
]
const HELD_FILE = 'lib/focusable-disabled.ts', heldMutant = (id, what, file, red, apply) => ({ id: `held-${id}`, group: 'held', what, file, red: red.map((row) => `held-${row}`), apply })
const HELD_MUTANTS = [
  heldMutant('native', '握著焦點也轉原生停用(修前)', HELD_FILE, ['radio', 'segment', 'chips', 'assist', 'sidebar', 'sidebar-action', 'accordion', 'inline'], (s) => replaceOnce(s, /enabled && \(busy \|\| \(props\.disabled && holdsFocus\(at\.current\)\)\)/, 'enabled && busy')),
  heldMutant('remount', '說明原因的整顆重新掛上,焦點沒接回來(修前)', HELD_FILE, ['segment-why', 'button-why'], (s) => replaceOnce(s, /held\.current = holdsFocus\(at\.current\)/, 'held.current = false')),
  heldMutant('hide', '整塊藏起再打開也當成重新掛上,焦點自己跳回去', HELD_FILE, ['hide'], (s) => replaceOnce(s, /; queueMicrotask\(\(\) => \{ held\.current = false \}\)/, '')),
  heldMutant('title', '摺疊標題自己帶的停用不算數', 'components/Accordion/accordion.tsx', ['title'], (s) => replaceOnce(s, / \|\| !!props\.disabled/, '')),
  heldMutant('steal', '接回焦點時不看產品是不是已經把它給了別處', HELD_FILE, ['elsewhere'], (s) => replaceOnce(s, /held\.current && el\.ownerDocument\.activeElement === el\.ownerDocument\.body/, 'held.current')),
  heldMutant('stuck', '焦點離開後不換回原生停用', HELD_FILE, ['radio', 'segment', 'chips', 'assist', 'sidebar', 'sidebar-action', 'accordion', 'inline'], (s) => replaceOnce(s, /look\(\); props\.onBlur/, 'props.onBlur')),
  heldMutant('acts', '停用了,按 Enter 還是照做', HELD_FILE, ['radio', 'chips', 'assist', 'assist-why', 'button-why', 'sidebar', 'sidebar-action', 'accordion', 'inline'], (s) => replaceOnce(replaceOnce(s, /\.filter\(\(\[key\]\) => KEPT_WHILE_DISABLED\.test\(key\)\)/, ''), /, onClick: blockActivation, onDoubleClick: blockActivation/, '')),
  heldMutant('sidebar-action', '列上的行內動作收走,焦點沒交給那一列(修前)', 'components/Sidebar/sidebar.tsx', ['sidebar-action'], (s) => replaceOnce(s, /if \(!onAction \|\| hasActions\) return/, 'return')),
  heldMutant('look-arrow', '摺疊標題的箭頭只認原生停用', 'components/Accordion/accordion.tsx', ['look'], (s) => replaceOnce(s, /\[:is\(:disabled,\[data-disabled-focusable\]\)>\*>&\]/, '[:disabled>*>&]')),
  heldMutant('look-cursor', '側欄的列滑過沒有禁止符號', 'components/Sidebar/sidebar.tsx', ['look'], (s) => replaceOnce(s, /aria-disabled:not-data-disabled-focusable:pointer-events-none/, 'aria-disabled:pointer-events-none')),
]
const runHeld = () => runSourceRows({ name: 'disabled-reason 握著焦點', harness: HELD_HARNESS, rows: HELD_ROWS, mutants: HELD_MUTANTS, selftest: SELFTEST, lanes: lanesFromArgs() })
if (SOURCE) process.exit(await runHeld())

let instrumentFailure = null
let fail = 0
let missed = 0
try {
  const browser = await launchBrowser()
  try {
    // 沙箱參數(--single-process)下一個 browser 只能開一個 context:整支只開一頁,每一趟換 story 時導覽(注入的樣式 / 監聽隨導覽清掉)
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    await installPendingTimerLedger(page, { currentDocument: true })
    const base = await runOnce(page, null)
    for (const r of base) console.log(`${r.ok ? '✓' : '✗'} ${r.id}${r.detail ? ` | ${r.detail}` : ''}`)
    fail = base.filter((r) => !r.ok).length
    if (SELFTEST) {
      if (fail) console.log(`\n✗ 現行原始碼(selftest 基準 = 一趟完整判定)有 ${fail} 格紅 —— 這是產品裁決;對照組不跑`)
      else {
        for (const mutant of MUTANTS) {
          const res = await runOnce(page, mutant)
          const red = res.filter((r) => !r.ok).map((r) => r.id)
          const caught = mutant.expect.every((prefix) => red.some((id) => id.startsWith(prefix)))
          console.log(`${caught ? '✓' : '✗'} 對照組「${mutant.name}」${caught ? `點名 ${mutant.expect.join(' / ')}` : `沒有全部點名(應紅 ${mutant.expect.join(' / ')},實紅 ${red.join(' / ') || '無'})`}`)
          if (!caught) missed++
        }
      }
    }
  } finally {
    await browser.close()
  }
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) { report404(); throw error }
  instrumentFailure = error
} finally {
  await server.stop()
}

if (instrumentFailure) {
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${instrumentFailure.message}`)
  report404()
  process.exit(2)
}
const heldExit = await runHeld()
if (SELFTEST) {
  if (fail || missed || heldExit) { console.log(`\n✗ selftest:${fail ? '現行原始碼有紅格' : missed ? `${missed} 個對照組沒被抓到` : '握著焦點那一段沒過(見上)'}`); process.exit(1) }
  console.log(`\n✓ selftest:${MUTANTS.length} 個對照組都被指定的格抓到`)
  process.exit(0)
}
console.log(fail || heldExit ? `\n✗ ${fail ? `${fail} 格未通過` : '握著焦點那一段沒過(見上)'}` : '\n✓ 全部通過')
if (fail) report404()
process.exit(fail || heldExit ? 1 : 0)
