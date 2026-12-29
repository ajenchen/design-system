#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Steps/steps.spec.md#內容跟著目前那一步 「**只有 `value` 指向的那一步渲染 `<StepContent>`;`value` 切換時內容跟著切。其他步即使寫了 `<StepContent>` 也不顯示。**」
 * @implements packages/design-system/src/components/Steps/steps.spec.md#目前那一步可不可以點 「**這時不畫焦點框**:它不能操作,不能操作就不畫」
 * @gate-contract
 *   保證: 每一則 import Steps 的 story 裡,每一條步驟條都遵守 `steps.spec.md`「內容跟著目前那一步」——
 *         (1) 內容區只出現在 `aria-current="step"` 的那一步;若同一條裡有任何一步畫出內容,目前那一步也必須有
 *             (內容區 = `li[data-state]` 裡 header 之後、不是連接線 `[data-steps-connector]` 的直接子元素 —— 退役前後兩版 DOM 都是這個結構,
 *              對照組才量得到);
 *         (2) 步驟的 header(`li[data-state]` 的第一個子元素,含其子樹、不含內容區)沒有 `aria-expanded` / `aria-controls`——
 *             header 是「跳到那一步」,不是開合鈕(2026-09-30 退役「可同時打開多步」模式;2026-07-05 `7e69aad7` 加的 ARIA 一併拿掉)。
 *         (3) 步驟標題區 → 內容 = `--layout-space-loose`(A4 甲;layoutSpace.spec.md 規則 3「標題區 → 內容」第 1 題:同一個精靈每一步同一個距離,
 *             一步的內容是一張表單 → 第 3 題 標題到第一個 = 欄距 loose,不因某一步剛好只有一個欄位改變 —— 2026-11-17 user 對 r12 第 1 題選乙);
 *         (4) 展開內容的那一步 → 下一步 = `--layout-space-bottom`,最後一步 = 0(A3 甲);
 *         (5) 內容區裡跟在內容後面的按鈕列,上方 = `--layout-space-loose` × 2(Steps 的內容區都是一步一張表單:表單欄位 → 表單按鈕列 =
 *             layoutSpace.spec.md 規則 3「組 ↔ 組」;user 2026-11-10 PR #172 留言,取代 ssot A-S4 的 loose);
 *         (6) 長成按鈕(`role="button"`)的 header 點了,目前那一步必須移過去(F7 甲:純追蹤的步驟條用 `readOnly`)。
 *         (7) 用真的 Tab 走到可點的 header 有焦點框;在它上面按 Enter、它變成目前那一步之後,焦點還在它身上而且不畫框(不能操作就不畫)。
 *         (3)–(5) 量盒邊到盒邊(getBoundingClientRect)跟內容區上解析出來的 token 比,md 與 lg 各量一次(量法細節見檔內 measureInPage)。
 *         載入後先量一次;第一輪依序點每個當下可點的 header(`role="button"`,點之前現場再確認一次);按一次目前那一步內容區裡的
 *         第一顆按鈕(精靈的「下一步」);按過之後再跑第二輪 header(例:預設精靈剛完成的那一步此時才可點 —— 點回去,內容必須跟著回來)。
 *         每次互動等版面靜止後重量重判。
 *   紅: 任一步在不是目前那一步時仍畫出內容(content-not-current)/ 目前那一步沒畫內容而別步有(current-without-content)/
 *       header 帶 aria-expanded 或 aria-controls / (3) header-content-gap / (4) step-gap / (5) button-gap / (6) dead-header /
 *       (7) clickable-no-ring、focus-lost、current-ring
 *       → 指名 story、步驟條、第幾步、哪一種並 exit 1。
 *       退役前的建置(多重展開模式 story 全部展開、預設精靈已完成那一步帶 aria-expanded="false")四種都紅 —— `--selftest --control-static=<舊建置>` 證明。
 *       零則 story / 零條步驟條 / 零次點擊 / 零次「目前那一步移動」/ 零處內容 / 零次「點 header 讓有內容區的步驟條換了目前那一步」/
 *       零次鍵盤跳步 = 儀器失效(INSTRUMENT-FAIL,exit 1),不當綠燈 —— 倒數第二項沒發生過,「點 header → 內容跟著走」這條就從沒被量到。
 *   綠: 退役後的建置全部 story 零違規;同一份 storybook-static 重複跑結果恆等(點擊順序固定、等靜止用影格不用固定睡眠)。
 *   量法: 讀 storybook-static/index.json,挑 importPath 檔案 import 了 Steps 的 story(純文字判定 `importsSteps`,selftest 兩面);
 *         `requireFreshStorybookBuild` 守建置不比原始碼舊;每則 story 用共用 openStory 開到真正渲染完成,
 *         `settleAfterInteraction` 等連續靜止影格;判定抽成純函式 `judge`。selftest:判定表;真實建置上每一則有步驟條的 story 注入
 *         `aria-expanded`、每一則有內容區的 story 把內容複製到別步,必被抓到;再注入「點 header 後 aria-current 移走、舊內容留在原步」
 *         跑一次完整掃描,必在預設精靈被抓到(只點載入當下可點的 header、不跑第二輪就抓不到 —— 預設精靈載入時沒有可點的 header)。
 *
 * Run: node scripts/gates/browser/steps-content-follows-current-invariant.mjs [--static=<dir>] [--selftest [--control-static=<舊建置>]]
 */
import { readFileSync, existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, requireStorybookBuild,
  settleAfterInteraction, StoryRenderInstrumentError,
} from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const ARGS = process.argv.slice(2)
const arg = (name) => { const hit = ARGS.find((a) => a.startsWith(`${name}=`)); return hit ? hit.slice(name.length + 1) : null }
const STATIC = path.resolve(arg('--static') ?? path.join(REPO, 'storybook-static'))
const CONTROL_STATIC = arg('--control-static') ? path.resolve(arg('--control-static')) : null
const STEPS_SOURCE = 'packages/design-system/src/components/Steps/steps.tsx'
const VIEWPORT = { width: 1280, height: 900 }

// ── 純函式:這個 story 檔有沒有 import Steps ─────────────────────────────────
// 認三種寫法:元件自己的 story(`./steps`)、路徑指到 Steps 目錄、或從 barrel(`@qijenchen/design-system` / `@/design-system`)
// 的 import 子句裡點名 `Steps`。只看 import 語句,說明文字裡出現「Steps」不算。
export function importsSteps(source) {
  const importRe = /import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g
  let m
  while ((m = importRe.exec(source))) {
    const [, clause, specifier] = m
    if (/^\.\/steps$/.test(specifier) || /(^|\/)components\/Steps(\/steps)?$/.test(specifier)) return true
    if (/^(@qijenchen\/design-system|@\/design-system)(\/index)?$/.test(specifier) && /\bSteps\b/.test(clause)) return true
  }
  return false
}

// ── 純函式:一次量測 → 違規清單 ──────────────────────────────────────────────
// snapshot = { lists: [{ items: [{ current, hasContent, headerExpanded, headerControls }] }] }
export function judge(snapshot, label = '') {
  const violations = []
  snapshot.lists.forEach((list, li) => {
    const anyContent = list.items.some((it) => it.hasContent)
    list.items.forEach((it, ii) => {
      const where = `${label}步驟條 ${li + 1} 第 ${ii + 1} 步`
      if (it.hasContent && !it.current) violations.push({ kind: 'content-not-current', where, text: `${where}:不是目前那一步卻畫出內容區` })
      if (it.current && anyContent && !it.hasContent) violations.push({ kind: 'current-without-content', where, text: `${where}:是目前那一步卻沒有內容區(同一條別的步有)` })
      if (it.headerExpanded) violations.push({ kind: 'aria-expanded', where, text: `${where}:header 帶 aria-expanded(header 不是開合鈕)` })
      if (it.headerControls) violations.push({ kind: 'aria-controls', where, text: `${where}:header 帶 aria-controls(header 不是開合鈕)` })
      if (it.hasContent && it.stepGap !== null && it.stepGap !== undefined) {
        const want = it.isLast ? 0 : it.bottom
        if (want === null || want === undefined) violations.push({ kind: 'step-gap', where, text: `${where}:內容區上讀不到 --layout-space-bottom(量具讀不到 token)` })
        else if (Math.abs(it.stepGap - want) > 0.6) violations.push({ kind: 'step-gap', where, text: it.isLast
          ? `${where}:最後一步的內容區底 → li 底 ${it.stepGap}px ≠ 0(最後一步不給,交給外層容器;user 2026-10-21 A3 甲)`
          : `${where}:展開那一步 → 下一步 ${it.stepGap}px ≠ bottom ${want}px(user 2026-10-21 A3 甲)` })
      }
      if (it.hasContent && it.buttonGap !== null && it.buttonGap !== undefined) {
        if (it.loose === null || it.loose === undefined) violations.push({ kind: 'button-gap', where, text: `${where}:內容區上讀不到 --layout-space-loose(量具讀不到 token)` })
        else if (Math.abs(it.buttonGap - it.loose * 2) > 0.6) violations.push({ kind: 'button-gap', where, text: `${where}:按鈕列上方 ${it.buttonGap}px ≠ loose × 2 = ${it.loose * 2}px(layoutSpace.spec.md 規則 3「組 ↔ 組」:表單欄位 → 表單按鈕列;user 2026-11-10 PR #172 留言)` })
      }
      if (it.hasContent && it.headerToContent !== null && it.headerToContent !== undefined) {
        if (it.loose === null || it.loose === undefined) violations.push({ kind: 'header-content-gap', where, text: `${where}:內容區上讀不到 --layout-space-loose(量具讀不到 token)` })
        else if (Math.abs(it.headerToContent - it.loose) > 0.6) violations.push({ kind: 'header-content-gap', where, text: `${where}:標題區 → 內容 ${it.headerToContent}px ≠ loose ${it.loose}px(layoutSpace.spec.md 規則 3「標題區 → 內容」第 1 題:同一個精靈每一步同一個距離 = loose,不看這一步剛好幾個欄位;user 2026-11-17 對 r12 第 1 題選乙)` })
      }
    })
  })
  return violations
}

// ── 純函式:點了第 li 條第 ii 步的按鈕 header 之後的量測 → 目前那一步沒移過去就是 dead-header(F7 甲)──────────────
export function deadHeader(snapshot, li, ii, label = '') {
  const item = snapshot.lists[li]?.items[ii]
  if (!item || item.current) return null
  const where = `${label}步驟條 ${li + 1} 第 ${ii + 1} 步`
  return { kind: 'dead-header', where, text: `${where}:header 是按鈕(role="button"、手形游標、進 Tab 序),點了目前那一步卻沒移過去 —— 只顯示進度的步驟條用 readOnly(steps.spec.md「Linear vs Non-linear」;F7 甲)` }
}

// ── 純函式:鍵盤跳一步的前後兩次量測 → 違規清單 ──────────────────────────────
// before = Tab 停在可點的 header 上;after = 在它上面按 Enter、版面靜止之後
export function judgeKeyboardJump({ before, after }, label = '') {
  const drawn = (at) => at.style !== 'none' && at.width > 0
  const where = `${label}鍵盤跳步`
  const violations = []
  if (!drawn(before)) violations.push({ kind: 'clickable-no-ring', where, text: `${where}:Tab 停在可點的 header 上沒有焦點框(可以操作就要畫;focus-canonical.md「問題一」)` })
  if (!after.onCurrentHeader) violations.push({ kind: 'focus-lost', where, text: `${where}:按 Enter 之後焦點不在目前那一步上(tabIndex=-1 握著焦點;steps.spec.md「目前那一步可不可以點」)` })
  else if (drawn(after)) violations.push({ kind: 'current-ring', where, text: `${where}:變成目前那一步之後還畫著焦點框(它不能操作,不能操作就不畫;focus-canonical.md「問題一」)` })
  return violations
}

// ── 頁面端:焦點在哪一顆 header 上、畫了什麼框(以原始碼序列化傳進頁面:不得引用外部變數)──
const focusedHeaderInPage = () => {
  const el = document.activeElement
  const onHeader = !!el?.matches('ol[data-orientation][data-size] > li[data-state] > :first-child')
  const cs = el ? getComputedStyle(el) : null
  return {
    onClickableHeader: onHeader && el.getAttribute('role') === 'button',
    onCurrentHeader: onHeader && el.parentElement.getAttribute('aria-current') === 'step',
    style: cs?.outlineStyle ?? 'none',
    width: cs ? parseFloat(cs.outlineWidth) : 0,
  }
}

// ── 頁面端量測(以原始碼序列化傳進頁面:不得引用外部變數)─────────────────────
const measureInPage = () => {
  const lists = [...document.querySelectorAll('ol[data-orientation][data-size]')]
    .filter((ol) => ol.querySelector(':scope > li[data-state]'))
  return {
    lists: lists.map((ol) => ({
      items: [...ol.querySelectorAll(':scope > li[data-state]')].map((li) => {
        const header = li.firstElementChild
        const inHeader = header ? [header, ...header.querySelectorAll('*')] : []
        // 內容區 = header 之後、不是連接線的直接子元素(VerticalLayout 的 fragment:header / content? / connector?)
        const extras = [...li.children].slice(1).filter((el) => !el.hasAttribute('data-steps-connector'))
        const content = extras[0]
        const loose = content ? parseFloat(getComputedStyle(content).getPropertyValue('--layout-space-loose')) : NaN
        const bottom = content ? parseFloat(getComputedStyle(content).getPropertyValue('--layout-space-bottom')) : NaN
        const round = (n) => Math.round(n * 10) / 10
        // (4) 展開那一步 → 下一步:內容區底 → 下一步 header 頂;最後一步:內容區底 → 自己的 li 底
        const nextHeader = li.nextElementSibling?.matches('li[data-state]') ? li.nextElementSibling.firstElementChild : null
        const stepGap = content ? round((nextHeader ? nextHeader.getBoundingClientRect().top : li.getBoundingClientRect().bottom) - content.getBoundingClientRect().bottom) : null
        // (5) 按鈕列上方:從內容區往下走到第一個有兩個以上子元素的盒;最後一個子元素含按鈕、前一個不含 → 量兩者之間
        let box = content ? content.lastElementChild : null
        while (box && box.children.length === 1) box = box.firstElementChild
        let buttonGap = null
        if (box && box.children.length >= 2) {
          const last = box.lastElementChild
          const prev = last.previousElementSibling
          if (last.querySelector('button') && !prev.querySelector('button')) buttonGap = round(last.getBoundingClientRect().top - prev.getBoundingClientRect().bottom)
        }
        return {
          current: li.getAttribute('aria-current') === 'step',
          hasContent: extras.length > 0,
          headerToContent: content && header ? Math.round((content.getBoundingClientRect().top - header.getBoundingClientRect().bottom) * 10) / 10 : null,
          loose: Number.isFinite(loose) ? loose : null,
          bottom: Number.isFinite(bottom) ? bottom : null,
          isLast: !(li.nextElementSibling && li.nextElementSibling.matches('li[data-state]')),
          stepGap,
          buttonGap,
          clickable: !!header && header.getAttribute('role') === 'button',
          headerExpanded: inHeader.some((el) => el.hasAttribute('aria-expanded')),
          headerControls: inHeader.some((el) => el.hasAttribute('aria-controls')),
        }
      }),
    })),
  }
}

// ── 填欄位:依欄位自己宣告的輸入種類給一個合法值(頁面端執行;以原始碼序列化傳進頁面,不得引用外部變數)──────────
// 認 type / inputMode / autocomplete(使用者瀏覽器自動填入也是看這三個);都沒有 → 一般文字。
const fillValueFor = (el) => {
  const hint = `${el.getAttribute('type') ?? ''} ${el.getAttribute('inputmode') ?? ''} ${el.getAttribute('autocomplete') ?? ''}`
  if (/email/.test(hint)) return 'lin.yating@example.com'
  if (/tel/.test(hint)) return '0912345678'
  if (/password/.test(hint)) return 'Sunrise-2026-pass'
  if (/numeric|decimal/.test(hint)) return '24536806'
  return 'yating.lin'
}

// ── selftest 注入:點 header 之後,若目前那一步真的換了,就把舊內容的複本留在原本那一步 ───────────
// 在 document 的捕獲階段先記下「點之前的目前那一步」與它的內容;React 處理完這次點擊(微任務內 commit)後的下一個 task 再判斷。
// 以原始碼序列化傳進頁面:不得引用外部變數。
const injectStaleContentOnHeaderClick = () => {
  if (window.__stepsStaleContentInjected) return
  window.__stepsStaleContentInjected = true
  document.addEventListener('click', (event) => {
    const header = event.target instanceof Element ? event.target.closest('ol[data-orientation][data-size] > li[data-state] > :first-child') : null
    if (!header) return
    const ol = header.parentElement.parentElement
    const current = ol.querySelector(':scope > li[data-state][aria-current="step"]')
    const content = current ? [...current.children].slice(1).find((el) => !el.hasAttribute('data-steps-connector')) : null
    if (!current || !content) return
    const copy = content.cloneNode(true)
    setTimeout(() => { if (current.isConnected && current.getAttribute('aria-current') !== 'step') current.appendChild(copy) }, 0)
  }, true)
}

// ── selftest 注入:兩條焦點框都弄反 —— 目前那一步畫回框(這條規則之前的樣子)、可點的 header 不畫 ───────────
// 以原始碼序列化傳進頁面:不得引用外部變數。
const injectSwappedRings = () => {
  const style = document.createElement('style')
  style.textContent = `ol[data-orientation][data-size] > li[data-state] > [role="button"]:focus-visible{outline:none !important}
ol[data-orientation][data-size] > li[data-state][aria-current="step"] > :first-child:focus-visible{outline:2px solid !important}`
  document.head.appendChild(style)
}

// ── 儀器失效訊息(四個丟出點共用;建構子要的是物件,不是字串 —— 傳字串會把原因整段吞掉)──
export function noStepsStoriesError(reason) {
  return new StoryRenderInstrumentError({ storyId: '(index.json)', kind: 'no-preview', reason })
}
export function notSettledError(storyId, what) {
  return new StoryRenderInstrumentError({ storyId, kind: 'dom-not-settled', reason: `${what}之後版面在上限內沒有靜止` })
}
export function clickFailedError(storyId, what, cause) {
  return new StoryRenderInstrumentError({ storyId, kind: 'wait-for-timeout', reason: `${what}點不下去:${cause?.message ?? cause}`, cause })
}

// ── 挑 story(開瀏覽器之前就做;挑不到 = 儀器失效,不是「沒東西要量」)────────────
export function selectStepsStories(staticDir, repo = REPO) {
  const indexPath = path.join(staticDir, 'index.json')
  if (!existsSync(indexPath)) throw noStepsStoriesError(`${indexPath} 不存在`)
  const index = JSON.parse(readFileSync(indexPath, 'utf8'))
  const stories = Object.values(index.entries ?? {}).filter((e) => e.type === 'story')
  if (stories.length === 0) throw noStepsStoriesError('index.json 裡沒有任何 story')
  const cache = new Map()
  const missing = []
  const picked = []
  for (const story of stories) {
    const file = path.resolve(repo, story.importPath)
    if (!cache.has(file)) {
      if (!existsSync(file)) { missing.push(story.importPath); cache.set(file, false); continue }
      cache.set(file, importsSteps(readFileSync(file, 'utf8')))
    }
    if (cache.get(file)) picked.push(story)
  }
  if (missing.length) throw noStepsStoriesError(`index.json 指到的 story 檔不在工作樹裡(${missing.length} 個):${missing.join(', ')}`)
  if (picked.length === 0) throw noStepsStoriesError('建置裡沒有任何 import Steps 的 story —— 選 story 的推導壞了,或 Steps 的 story 整批不見了')
  return { picked, sources: [STEPS_SOURCE, ...new Set(picked.map((s) => s.importPath.replace(/^\.\//, '')))] }
}

// ── 主量測:每則 story 載入 → 判 → 第一輪點 header → 按內容區第一顆按鈕 → 第二輪點 header ─────
// inject:在每則 story 載入後、量測前於頁面執行的函式(selftest 注入回歸用;正式跑不傳)。only:只掃哪些 story(selftest 用)。
async function scanBuild(staticDir, { fresh = true, log = console.log, inject = null, only = null } = {}) {
  const selected = selectStepsStories(staticDir)
  const picked = only ? selected.picked.filter(only) : selected.picked
  if (fresh) requireFreshStorybookBuild(staticDir, selected.sources)
  const server = await startA11yStaticServer({ rootDirectory: staticDir, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip()
  if (!browser) { await server.stop(); return null }
  const totals = { stories: 0, lists: 0, clicks: 0, moves: 0, contents: 0, headerContentMoves: 0, keyboardJumps: 0 }
  const stillStories = []
  const violations = []
  try {
    const page = await browser.newPage({ viewport: VIEWPORT })
    for (const story of picked) {
      const url = `${server.origin}/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story`
      // 不以 `li[data-state]` 當等待條件:同一個 story 檔裡有純文字的 story(例:設計規格「無障礙與鍵盤」),它們合法地沒有步驟條,
      // 量到 0 條就記 0 條;等渲染完成 + 版面靜止由共用 openStory 保證
      await openStory(page, url, { settleFrames: 10, notFound: server.notFound })
      if (inject) await page.evaluate(inject)
      const settle = async (what) => { const r = await settleAfterInteraction(page); if (!r.ok) throw notSettledError(story.id, what) }
      const lists = () => page.locator('ol[data-orientation][data-size]').filter({ has: page.locator(':scope > li[data-state]') })
      let snap = await page.evaluate(measureInPage)
      totals.stories += 1
      totals.lists += snap.lists.length
      const clickableOnLoad = snap.lists.some((l) => l.items.some((it) => it.clickable))
      let clicks = 0, moves = 0, headerContentMoves = 0
      const record = (s) => { violations.push(...judge(s, `${story.id} `)); totals.contents += s.lists.reduce((n, l) => n + l.items.filter((it) => it.hasContent).length, 0) }
      // 一次互動之後:重量、計數、判定。回傳這次有沒有讓「有內容區的步驟條」換了目前那一步
      const afterInteraction = async (what, byHeader) => {
        const before = snap
        await settle(what)
        snap = await page.evaluate(measureInPage)
        clicks += 1
        let moved = false, movedWithContent = false
        if (snap.lists.length === before.lists.length) {
          snap.lists.forEach((l, i) => {
            const was = before.lists[i].items.findIndex((it) => it.current)
            const now = l.items.findIndex((it) => it.current)
            if (was === now) return
            moved = true
            if (before.lists[i].items.some((it) => it.hasContent) || l.items.some((it) => it.hasContent)) movedWithContent = true
          })
        }
        if (moved) moves += 1
        if (byHeader && movedWithContent) headerContentMoves += 1
        record(snap)
      }
      // 一輪 header:依序走過每一個位置,點之前現場確認它還是按鈕(上一下可能讓它變成目前那一步、或讓後面的步解鎖)
      const headerPass = async (pass) => {
        const shape = snap.lists.map((l) => l.items.length)
        for (let li = 0; li < shape.length; li += 1) {
          for (let ii = 0; ii < shape[li]; ii += 1) {
            const header = lists().nth(li).locator(':scope > li[data-state]').nth(ii).locator(':scope > :first-child')
            if (await header.count() !== 1 || (await header.getAttribute('role')) !== 'button') continue
            const what = `${pass}點步驟條 ${li + 1} 第 ${ii + 1} 步的 header`
            try { await header.click({ timeout: 5000 }) } catch (cause) { throw clickFailedError(story.id, what, cause) }
            await afterInteraction(what, true)
            // (6) 長成按鈕的 header 點了,目前那一步必須移到它(判定抽成純函式 deadHeader)
            const dead = deadHeader(snap, li, ii, `${story.id} `)
            if (dead) violations.push(dead)
          }
        }
      }
      record(snap)
      // (3) 的 lg 那一半:切 html data-density=lg 量一次再切回(CSS 變數,不需重繪 React;沒有內容區的 story 量了也是 0 筆)
      await page.evaluate(() => document.documentElement.setAttribute('data-density', 'lg'))
      await settle('切到 lg 密度')
      violations.push(...judge(await page.evaluate(measureInPage), `${story.id} [lg] `))
      await page.evaluate(() => document.documentElement.setAttribute('data-density', 'md'))
      await settle('切回 md 密度')
      await headerPass('第一輪')
      // 目前那一步內容區裡的第一顆按鈕(精靈的「下一步」):按一次,看目前那一步有沒有跟著走;按過就再跑一輪 header
      const contentArea = 'ol[data-orientation][data-size] > li[data-state][aria-current="step"] > :nth-child(n+2):not([data-steps-connector])'
      const contentButton = page.locator(`${contentArea} button`).first()
      if (await contentButton.count() > 0 && await contentButton.isEnabled()) {
        // 精靈的那一步是一張要驗證的表單(2026-10-21 起預設精靈有真的欄位,r1b OTH-04):像使用者一樣先把空的欄位填好再按「下一步」,
        // 否則驗證沒過、目前那一步不會走,第二輪 header 永遠量不到「點回已完成那一步」(instrumentProblems 最後一項)
        const fields = page.locator(`${contentArea} input:not([readonly]):not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), ${contentArea} textarea:not([readonly]):not([disabled])`)
        for (let i = 0; i < await fields.count(); i += 1) {
          const f = fields.nth(i)
          if (await f.inputValue()) continue
          await f.fill(await f.evaluate(fillValueFor))
        }
        try { await contentButton.click({ timeout: 5000 }) } catch (cause) { throw clickFailedError(story.id, '目前那一步內容區裡的第一顆按鈕', cause) }
        await afterInteraction('按內容區裡的第一顆按鈕', false)
        await headerPass('第二輪')
      }
      // (7) 鍵盤跳一步:重新打開這一則(前面幾輪點過,停點不在頭上),真的按 Tab 走到可點的 header,再按 Enter。
      // 載入時沒有可點 header 的 story(預設精靈)不走這一段;整份建置一次都沒走到 = 儀器失效(instrumentProblems)
      if (clickableOnLoad) {
        await openStory(page, url, { settleFrames: 10, notFound: server.notFound })
        if (inject) await page.evaluate(inject)
        let before = null
        for (let i = 0; i < 40 && !before?.onClickableHeader; i += 1) {
          await page.keyboard.press('Tab')
          before = await page.evaluate(focusedHeaderInPage)
        }
        if (!before.onClickableHeader) throw clickFailedError(story.id, '可點的 header 用 Tab ', new Error('按 40 下 Tab 都沒走到'))
        await page.keyboard.press('Enter')
        await settle('在可點的 header 上按 Enter')
        violations.push(...judgeKeyboardJump({ before, after: await page.evaluate(focusedHeaderInPage) }, `${story.id} `))
        totals.keyboardJumps += 1
      }
      totals.clicks += clicks
      totals.moves += moves
      totals.headerContentMoves += headerContentMoves
      if (clicks > 0 && moves === 0) stillStories.push(story.id)
      log(`  ${story.id}:${snap.lists.length} 條步驟條、點 ${clicks} 下、目前那一步移動 ${moves} 次(其中點 header 讓有內容區的步驟條換步 ${headerContentMoves} 次)`)
    }
  } finally { await closeBrowserBetweenRounds(browser); await server.stop() }
  // 同一處同一種只報一次(逐次互動重判會重複量到同一個靜態違規)
  const seen = new Set()
  const unique = violations.filter((v) => { const k = `${v.kind}|${v.where}`; if (seen.has(k)) return false; seen.add(k); return true })
  return { totals, violations: unique, stillStories }
}

export function instrumentProblems(totals) {
  const problems = []
  if (totals.stories === 0) problems.push('沒有量到任何 story')
  if (totals.lists === 0) problems.push('沒有量到任何步驟條')
  if (totals.clicks === 0) problems.push('一下都沒點到(可點的 header 與內容區按鈕都沒有)')
  if (totals.moves === 0) problems.push('目前那一步一次都沒移動(互動沒有生效)')
  if (totals.contents === 0) problems.push('沒有量到任何內容區(StepContent 從沒渲染)')
  if (!totals.headerContentMoves) problems.push('沒有任何一次點 header 讓有內容區的步驟條換了目前那一步(「點 header → 內容跟著走」從沒被量到)')
  if (!totals.keyboardJumps) problems.push('沒有任何一次用鍵盤跳步(焦點框那幾條從沒被量到)')
  return problems
}

// ── selftest ───────────────────────────────────────────────────────────────
async function selftest() {
  let ok = true
  const check = (cond, msg) => { console.log(`${cond ? '✓' : '✗'} ${msg}`); if (!cond) ok = false }
  const item = (o) => ({ current: false, hasContent: false, clickable: true, headerExpanded: false, headerControls: false, ...o })
  const kinds = (v) => v.map((x) => x.kind).sort().join(',')
  // 判定表
  check(judge({ lists: [{ items: [item({ current: true, hasContent: true }), item(), item()] }] }).length === 0, '判定表:只有目前那一步有內容 → 綠')
  check(judge({ lists: [{ items: [item(), item({ current: true }), item()] }] }).length === 0, '判定表:水平 / 沒有 StepContent(整條沒內容)→ 綠')
  check(kinds(judge({ lists: [{ items: [item({ hasContent: true }), item({ current: true, hasContent: true }), item({ hasContent: true })] }] })) === 'content-not-current,content-not-current', '判定表:多重展開全開(退役前)→ 兩筆 content-not-current')
  check(kinds(judge({ lists: [{ items: [item({ hasContent: true }), item({ current: true }), item()] }] })) === 'content-not-current,current-without-content', '判定表:目前那一步被收合、別步展開(退役前)→ content-not-current + current-without-content')
  check(kinds(judge({ lists: [{ items: [item({ headerExpanded: true }), item({ current: true, hasContent: true })] }] })) === 'aria-expanded', '判定表:已完成那一步 header 帶 aria-expanded="false"(退役前預設精靈)→ aria-expanded')
  check(kinds(judge({ lists: [{ items: [item({ headerExpanded: true, headerControls: true, hasContent: true }), item({ current: true })] }] })) === 'aria-controls,aria-expanded,content-not-current,current-without-content', '判定表:已完成那一步展開中、header 帶 aria-expanded + aria-controls、目前那一步收合 → 四種一起紅')
  check(judge({ lists: [{ items: [item({ current: true, hasContent: true })] }, { items: [item(), item({ current: true })] }] }).length === 0, '判定表:同一頁兩條步驟條各自乾淨 → 綠')
  check(judge({ lists: [{ items: [item({ current: true, hasContent: true, headerToContent: 24, loose: 24 })] }] }).length === 0, '判定表:lg 標題區 → 內容 24 = loose 24 → 綠')
  check(kinds(judge({ lists: [{ items: [item({ current: true, hasContent: true, headerToContent: 12, loose: 24 })] }] })) === 'header-content-gap', '判定表:lg 標題區 → 內容 12 ≠ loose 24(已發布版寫死 mt-3)→ header-content-gap')
  check(kinds(judge({ lists: [{ items: [item({ current: true, hasContent: true, headerToContent: 16, loose: 24 })] }] })) === 'header-content-gap', '判定表:lg 標題區 → 內容 16 ≠ loose 24(PR 前一版寫成 tight)→ header-content-gap')
  check(judge({ lists: [{ items: [item({ current: true, hasContent: true, stepGap: 48, bottom: 48, isLast: false })] }] }).length === 0, '判定表:展開那一步 → 下一步 48 = bottom 48 → 綠')
  check(kinds(judge({ lists: [{ items: [item({ current: true, hasContent: true, stepGap: 24, bottom: 48, isLast: false })] }] })) === 'step-gap', '判定表:展開那一步 → 下一步 24(已發布版 pb-6)≠ bottom 48 → step-gap')
  check(judge({ lists: [{ items: [item({ current: true, hasContent: true, stepGap: 0, bottom: 48, isLast: true })] }] }).length === 0, '判定表:最後一步內容區底 → li 底 0 → 綠')
  check(kinds(judge({ lists: [{ items: [item({ current: true, hasContent: true, stepGap: 48, bottom: 48, isLast: true })] }] })) === 'step-gap', '判定表:最後一步也給 48(放進 Dialog 會疊成 96)→ step-gap')
  check(judge({ lists: [{ items: [item({ current: true, hasContent: true, buttonGap: 48, loose: 24 })] }] }).length === 0, '判定表:lg 按鈕列上方 48 = loose 24 × 2 → 綠')
  check(judge({ lists: [{ items: [item({ current: true, hasContent: true, buttonGap: 32, loose: 16 })] }] }).length === 0, '判定表:md 按鈕列上方 32 = loose 16 × 2 → 綠')
  check(kinds(judge({ lists: [{ items: [item({ current: true, hasContent: true, buttonGap: 24, loose: 24 })] }] })) === 'button-gap', '判定表:lg 按鈕列上方 24(2e1f2e27 以前只有一份 loose)≠ 48 → button-gap')
  check(kinds(judge({ lists: [{ items: [item({ current: true, hasContent: true, buttonGap: 48, loose: 16 })] }] })) === 'button-gap', '判定表:md 按鈕列上方 48(PR 前一版 mt-bottom)≠ 32 → button-gap')
  check(deadHeader({ lists: [{ items: [item({ current: true }), item()] }] }, 0, 0) === null, 'dead-header:點了之後被點的那一步是目前那一步 → 綠')
  check(deadHeader({ lists: [{ items: [item({ current: true }), item()] }] }, 0, 1)?.kind === 'dead-header', 'dead-header:點了第 2 步,目前那一步還在第 1 步(只給 value、沒接 onValueChange)→ dead-header')
  const ring = (o) => ({ onClickableHeader: false, onCurrentHeader: false, style: 'none', width: 0, ...o })
  const jump = (before, after) => kinds(judgeKeyboardJump({ before: ring({ onClickableHeader: true, ...before }), after: ring(after) }))
  check(jump({ style: 'solid', width: 2 }, { onCurrentHeader: true }) === '', '鍵盤跳步:可點時有框、變成目前那一步之後沒有框 → 綠')
  check(jump({ style: 'solid', width: 2 }, { onCurrentHeader: true, style: 'solid', width: 2 }) === 'current-ring', '鍵盤跳步:變成目前那一步之後還畫著框 → current-ring')
  check(jump({}, { onCurrentHeader: true }) === 'clickable-no-ring', '鍵盤跳步:可點的 header 沒有框 → clickable-no-ring')
  check(jump({ style: 'solid', width: 2 }, {}) === 'focus-lost', '鍵盤跳步:按 Enter 之後焦點掉到別處 → focus-lost')
  // importsSteps 兩面
  check(importsSteps("import { Steps, StepItem } from './steps'\n"), 'importsSteps:元件自己的 story(./steps)→ 是')
  check(importsSteps("import { Steps } from '@/design-system/components/Steps/steps'\n"), 'importsSteps:完整路徑 → 是')
  check(importsSteps("import { Button, Steps } from '@qijenchen/design-system'\n"), 'importsSteps:barrel 子句點名 Steps → 是')
  check(!importsSteps("import { Button } from '@qijenchen/design-system'\n// Steps 只出現在註解\n"), 'importsSteps:barrel 沒點名、只在註解提到 → 否')
  check(!importsSteps("import { TreeView } from './tree-view'\n"), 'importsSteps:別的元件 → 否')
  // 儀器失效訊息印得出原因(四個丟出點各一)
  check(noStepsStoriesError('沒有任何 import Steps 的 story').message.includes('沒有任何 import Steps 的 story'), '儀器失效訊息:選不到 story 時印得出原因')
  check(notSettledError('x', '點 header').message.includes('點 header之後版面在上限內沒有靜止'), '儀器失效訊息:版面不靜止時印得出原因')
  check(clickFailedError('x', 'header', new Error('intercepted')).message.includes('header點不下去:intercepted'), '儀器失效訊息:點不下去時印得出原因與根因')
  check(instrumentProblems({ stories: 0, lists: 0, clicks: 0, moves: 0, contents: 0, headerContentMoves: 0, keyboardJumps: 0 }).length === 7 && instrumentProblems({ stories: 1, lists: 1, clicks: 1, moves: 1, contents: 1, headerContentMoves: 1, keyboardJumps: 1 }).length === 0, '儀器失效判定:七個零各自點名、全非零不報')
  check(instrumentProblems({ stories: 17, lists: 22, clicks: 36, moves: 10, contents: 40, headerContentMoves: 0, keyboardJumps: 5 }).length === 1, '儀器失效判定:其他都非零、只有「點 header 換步」為零(只按「下一步」、沒點回已完成那一步)→ 照樣儀器失效')
  // 端到端:一份沒有任何 Steps story 的假建置,真的跑一次本閘,它必須 exit 1 並印出原因(不開瀏覽器)
  const fake = mkdtempSync(path.join(tmpdir(), 'steps-gate-fake-'))
  try {
    const fakeStory = path.join(REPO, 'packages/design-system/src/components/TreeView/tree-view.stories.tsx')
    writeFileSync(path.join(fake, 'index.json'), JSON.stringify({ v: 5, entries: { a: { type: 'story', id: 'a', importPath: `./${path.relative(REPO, fakeStory)}` } } }))
    writeFileSync(path.join(fake, 'iframe.html'), '<!doctype html><html></html>')
    const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url), `--static=${fake}`], { encoding: 'utf8' })
    const out = `${run.stdout}\n${run.stderr}`
    check(run.status === 1 && out.includes('建置裡沒有任何 import Steps 的 story'), '端到端:沒有 Steps story 的假建置 → exit 1 且印出原因')
  } finally { rmSync(fake, { recursive: true, force: true }) }
  // 以下要真建置 + 瀏覽器
  requireStorybookBuild(path.join(STATIC, 'index.json'))
  const { picked, sources } = selectStepsStories(STATIC)
  requireFreshStorybookBuild(STATIC, sources)
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip()
  if (!browser) { await server.stop(); return ok }
  const contentStories = []
  try {
    const page = await browser.newPage({ viewport: VIEWPORT })
    let listStories = 0, injected1 = 0, caught1 = 0, moved2 = 0, caught2 = 0, injected4 = 0, caught4 = 0, injected5 = 0, caught5 = 0, injected6 = 0, caught6 = 0, dirty = []
    for (const story of picked) {
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story`, { settleFrames: 10, notFound: server.notFound })
      const shape = await page.evaluate(measureInPage)
      if (shape.lists.length === 0) continue
      listStories += 1
      if (judge(shape).length) dirty.push(story.id)
      // 注入 (1):每個 header 加 aria-expanded="false"(退役前預設精靈的樣子)
      const n1 = await page.evaluate(() => {
        const headers = [...document.querySelectorAll('ol[data-orientation][data-size] > li[data-state] > :first-child')]
        headers.forEach((h) => h.setAttribute('aria-expanded', 'false'))
        return headers.length
      })
      injected1 += n1
      caught1 += judge(await page.evaluate(measureInPage)).filter((v) => v.kind === 'aria-expanded').length
      await page.evaluate(() => document.querySelectorAll('ol[data-orientation][data-size] [aria-expanded]').forEach((h) => h.removeAttribute('aria-expanded')))
      if (!shape.lists.some((l) => l.items.some((it) => it.hasContent))) continue
      contentStories.push(story.id)
      // 注入 (2):把內容區複製到不是目前那一步的 li(退役前多重展開的樣子)
      const n2 = await page.evaluate(() => {
        let n = 0
        for (const ol of document.querySelectorAll('ol[data-orientation][data-size]')) {
          const items = [...ol.querySelectorAll(':scope > li[data-state]')]
          const content = ol.querySelector(':scope > li[data-state][aria-current="step"] > :nth-child(n+2):not([data-steps-connector])')
          const other = items.find((li) => li.getAttribute('aria-current') !== 'step')
          if (content && other) { other.appendChild(content.cloneNode(true)); n += 1 }
        }
        return n
      })
      moved2 += n2
      caught2 += judge(await page.evaluate(measureInPage)).filter((v) => v.kind === 'content-not-current').length
      // 注入 (4):lg 下把內容區的上外距寫死回 12px(修前 mt-3 的樣子)→ 必須抓到 header-content-gap
      const n4 = await page.evaluate(() => {
        document.documentElement.setAttribute('data-density', 'lg')
        let n = 0
        for (const el of document.querySelectorAll('ol[data-orientation][data-size] > li[data-state][aria-current="step"] > :nth-child(2):not([data-steps-connector])')) { el.style.marginTop = '12px'; n += 1 }
        return n
      })
      injected4 += n4
      caught4 += judge(await page.evaluate(measureInPage)).filter((v) => v.kind === 'header-content-gap').length
      // 注入 (5):展開那一步的 li 下內距寫回 24px(已發布版 pb-6)、最後一步寫成 48 → 必須抓到 step-gap
      const n5 = await page.evaluate(() => {
        let n = 0
        for (const li of document.querySelectorAll('ol[data-orientation][data-size] > li[data-state][aria-current="step"]')) {
          if (![...li.children].slice(1).some((el) => !el.hasAttribute('data-steps-connector'))) continue
          li.style.paddingBottom = li.nextElementSibling ? '24px' : '48px'; n += 1
        }
        return n
      })
      injected5 += n5
      caught5 += judge(await page.evaluate(measureInPage)).filter((v) => v.kind === 'step-gap').length
      // 注入 (6):內容區的按鈕列上外距縮回一份 loose(2e1f2e27 以前的值;此處是 lg,= 24 ≠ 48)→ 有按鈕列的必須抓到 button-gap
      const n6 = await page.evaluate(() => {
        let n = 0
        for (const content of document.querySelectorAll('ol[data-orientation][data-size] > li[data-state][aria-current="step"] > :nth-child(2):not([data-steps-connector])')) {
          let box = content.lastElementChild
          while (box && box.children.length === 1) box = box.firstElementChild
          if (!box || box.children.length < 2) continue
          const last = box.lastElementChild
          if (!last.querySelector('button') || last.previousElementSibling.querySelector('button')) continue
          last.style.marginTop = 'var(--layout-space-loose)'; n += 1
        }
        return n
      })
      injected6 += n6
      caught6 += judge(await page.evaluate(measureInPage)).filter((v) => v.kind === 'button-gap').length
      await page.evaluate(() => document.documentElement.setAttribute('data-density', 'md'))
    }
    check(dirty.length === 0, `注入前:${listStories} 則有步驟條的 story 全部乾淨${dirty.length ? `(髒:${dirty.join(', ')})` : ''}`)
    check(contentStories.length > 0, `注入前:有內容區的 story ${contentStories.length} 則(${contentStories.join(', ')})—— 注入才有東西可量`)
    check(injected1 > 0 && caught1 === injected1, `注入 aria-expanded(${listStories} 則有步驟條的 story 全部):${injected1} 處注入、${caught1} 處抓到`)
    check(moved2 > 0 && caught2 === moved2, `注入內容放錯步(${contentStories.length} 則有內容區的 story 全部):${moved2} 處注入、${caught2} 處抓到`)
    check(injected4 > 0 && caught4 >= injected4, `注入 lg 標題區 → 內容寫死 12px(${contentStories.length} 則有內容區的 story 全部):${injected4} 處注入、${caught4} 處抓到`)
    check(injected5 > 0 && caught5 >= injected5, `注入展開那一步 → 下一步 24px / 最後一步 48px(${contentStories.length} 則有內容區的 story 全部):${injected5} 處注入、${caught5} 處抓到`)
    check(injected6 > 0 && caught6 >= injected6, `注入按鈕列上方縮回一份 loose(有按鈕列的內容區):${injected6} 處注入、${caught6} 處抓到`)
  } finally { await closeBrowserBetweenRounds(browser); await server.stop() }
  // 注入 (3):點 header 之後 aria-current 移走、舊內容留在原本那一步(「內容沒跟著目前那一步走」的回歸)—— 跑一次完整掃描,
  // 只掃有內容區的 story。這一種只有「點 header 讓有內容區的步驟條換步」時才會發作,所以它同時證明掃描真的走到了那條路
  //(預設精靈載入時沒有可點的 header,只靠第一輪抓不到;要靠按過「下一步」之後的第二輪)。
  const stale = await scanBuild(STATIC, { fresh: false, log: () => {}, inject: injectStaleContentOnHeaderClick, only: (s) => contentStories.includes(s.id) })
  if (stale !== null) {
    const hit = stale.violations.filter((v) => v.kind === 'content-not-current')
    check(stale.totals.headerContentMoves > 0 && hit.some((v) => /展示--default /.test(v.where)), `注入「點 header 後舊內容留在原步」:點 header 讓有內容區的步驟條換步 ${stale.totals.headerContentMoves} 次,抓到 ${hit.length} 筆 content-not-current(含預設精靈:${hit.some((v) => /展示--default /.test(v.where)) ? '是' : '否'})`)
  }
  // 注入 (7):可點的那一步拿掉焦點框、目前那一步補回焦點框(2026-12-24 前的樣子)—— 每一次鍵盤跳步都必須兩種都抓到
  const swapped = await scanBuild(STATIC, { fresh: false, log: () => {}, inject: injectSwappedRings })
  if (swapped !== null) {
    const jumps = swapped.totals.keyboardJumps
    const count = (kind) => swapped.violations.filter((v) => v.kind === kind).length
    check(jumps > 0 && count('clickable-no-ring') === jumps && count('current-ring') === jumps, `注入「焦點框畫反」:鍵盤跳步 ${jumps} 次,可點的那一步沒有框抓到 ${count('clickable-no-ring')} 次、目前那一步有框抓到 ${count('current-ring')} 次`)
  }
  // 對照組:退役前的建置(有的話)必須兩種毛病都紅
  if (CONTROL_STATIC) {
    const result = await scanBuild(CONTROL_STATIC, { fresh: false, log: () => {} })
    if (result === null) return ok
    const k = new Set(result.violations.map((v) => v.kind))
    check(k.has('aria-expanded') && k.has('content-not-current'), `對照組(退役前建置 ${path.basename(CONTROL_STATIC)}):${result.violations.length} 筆違規,含 aria-expanded 與 content-not-current(種類:${[...k].sort().join(' / ')})`)
    check(result.violations.some((v) => /展示--default /.test(v.where)), '對照組:不只多重展開模式那一則,預設精靈也被抓到')
  } else {
    console.log('  (沒有 --control-static:退役前建置的對照組略過;CI 沒有舊建置,靠判定表與注入兩面)')
  }
  return ok
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  try {
    if (ARGS.includes('--selftest')) {
      const ok = await selftest()
      console.log(ok ? '✅ steps-content-follows-current selftest PASS' : '❌ steps-content-follows-current selftest FAIL')
      process.exit(ok ? 0 : 1)
    }
    const result = await scanBuild(STATIC)
    if (result === null) process.exit(0) // launchBrowserOrSkip 已印 SKIPPED-ENV / BROWSER-REQUIRED 判定
    const problems = instrumentProblems(result.totals)
    if (problems.length) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${problems.join(';')} —— 儀器失效,不當綠燈`); process.exit(1) }
    if (result.violations.length) {
      console.error(`❌ steps-content-follows-current FAIL(${result.violations.length} 筆):\n  ${result.violations.map((v) => v.text).join('\n  ')}`)
      process.exit(1)
    }
    const t = result.totals
    console.log(`✅ steps-content-follows-current PASS(${t.stories} 則 story、${t.lists} 條步驟條、點 ${t.clicks} 下、目前那一步移動 ${t.moves} 次,其中點 header 讓有內容區的步驟條換步 ${t.headerContentMoves} 次;內容區只跟著 aria-current="step",header 無 aria-expanded / aria-controls)`)
    // 點了 header、目前那一步不動的已由 (6) dead-header 判紅(待辦總帳 N75 → F7 甲 readOnly);這裡只剩「按內容區按鈕也沒移動」的資訊
    if (result.stillStories.length) console.log(`  ℹ 互動了、目前那一步一次都沒移動的 story ${result.stillStories.length} 則:${result.stillStories.join(', ')}`)
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) { console.error(`✗ ${error.message}`); process.exit(1) }
    throw error
  }
}
