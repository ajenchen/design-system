const INTERACTION_KEYS = new Set(['action', 'selector'])
// 場景清單(scripts/data/visual-assertions.json 的 interaction)只收 hover;執行端另收 click / focus,給檢視頁同機量測的狀態圖用
//(visual-audit.mjs --review-states,BL-329:點了 / 用鍵盤 Tab 進範例才出現的改動,靜態圖與滑過都拍不到)
const MANIFEST_ACTIONS = new Set(['hover'])
const EXECUTABLE_ACTIONS = new Set(['hover', 'click', 'focus'])
const POINTER_PROOF_KEY = '__visualAuditTrustedPointerProof__'
const POINTER_CLEANUP_KEY = '__visualAuditTrustedPointerCleanup__'
const CLICK_PROOF_KEY = '__visualAuditTrustedClickProof__'
const FOCUS_SENTINEL_ATTR = 'data-visual-focus-sentinel'
// 鍵盤 Tab 停得到的東西(tabIndex ≥ 0 另外再驗)
const FOCUSABLE = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex], [contenteditable="true"], [contenteditable=""]'

function fail(message) {
  throw new Error(`visual interaction contract:${message}`)
}

/** Validate and canonicalize one optional scenario interaction from visual-assertions.json. */
export function normalizeVisualInteraction(interaction, label = 'scenario.interaction', { actions = MANIFEST_ACTIONS } = {}) {
  if (interaction === undefined) return undefined
  if (
    interaction === null
    || typeof interaction !== 'object'
    || Array.isArray(interaction)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(interaction))
  ) {
    fail(`${label} must be a plain object`)
  }

  const keys = Object.keys(interaction)
  const unknown = keys.filter((key) => !INTERACTION_KEYS.has(key))
  const missing = [...INTERACTION_KEYS].filter((key) => !Object.hasOwn(interaction, key))
  if (unknown.length || missing.length || keys.length !== INTERACTION_KEYS.size) {
    fail(
      `${label} must have exactly action + selector`
      + `${unknown.length ? `; unknown=${unknown.join(',')}` : ''}`
      + `${missing.length ? `; missing=${missing.join(',')}` : ''}`,
    )
  }

  if (typeof interaction.action !== 'string' || !actions.has(interaction.action)) {
    fail(`${label}.action must be exactly ${[...actions].map((a) => `"${a}"`).join(' / ')}`)
  }
  if (
    typeof interaction.selector !== 'string'
    || interaction.selector.length === 0
    || interaction.selector !== interaction.selector.trim()
    || /[\0\r\n]/.test(interaction.selector)
  ) {
    fail(`${label}.selector must be one non-empty trimmed single-line CSS selector`)
  }

  return Object.freeze({
    action: interaction.action,
    selector: interaction.selector,
  })
}

/**
 * Execute one validated interaction through Playwright's real input path(the target must be unique):
 *   hover —— 真實指標滑到目標上,瀏覽器回報受信任的 pointermove 落在目標(或它的子孫)上;
 *   click —— 真實指標點目標(Playwright 會等目標可點、沒被蓋住),目標(或子孫)收到受信任的 click;
 *   focus —— 目標是一塊容器:從緊接在它前面的暫時錨點按一次鍵盤 Tab,焦點落在容器裡第一個 Tab 停得到的東西上,
 *            而且是鍵盤焦點(:focus-visible);容器裡沒有 Tab 停得到的東西 → 契約錯誤(呼叫端先查過再叫)。
 *
 * `settle(page)`(必填)= 滑過之後「反應已經停了」的證據式等待,由呼叫端給(visual-audit:waitForImages + pendingTimers ——
 * 圖載完、排隊中的短計時器到點、動畫跑完、連續 N 格靜止;lib/launch-browser.mjs「計時器帳本」區塊)。
 * 2026-10-14 前這裡是固定睡 250ms:Tooltip 的 500ms 延遲開啟在那之後才到點,截圖落在「還沒開 / 淡入到一半」之間(M37)。
 * settle 丟出的例外原樣往上(儀器失效,不是互動契約錯誤);指標落點的證明在 settle **之後**才讀 —— 拍照那一刻目標仍在受信任的指標下。
 */
export async function executeVisualInteraction(
  page,
  interaction,
  { settle, timeoutMs = 5_000 } = {},
) {
  const canonical = normalizeVisualInteraction(interaction, 'interaction', { actions: EXECUTABLE_ACTIONS })
  if (!canonical) return null
  if (!page || typeof page.locator !== 'function' || typeof page.evaluate !== 'function') {
    fail('a Playwright page is required')
  }
  if (typeof settle !== 'function') {
    fail('settle must be a function(page) that proves the post-hover state has settled(no fixed sleep)')
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 30_000) {
    fail('timeoutMs must be an integer between 1 and 30000')
  }

  let locator
  let matched
  try {
    locator = page.locator(canonical.selector)
    matched = await locator.count()
  } catch (error) {
    fail(`invalid selector "${canonical.selector}":${error.message}`)
  }
  if (matched !== 1) {
    fail(`selector "${canonical.selector}" must match exactly 1 target; matched ${matched}`)
  }
  if (canonical.action === 'click') return executeClick(page, locator, canonical, { settle, timeoutMs, matched })
  if (canonical.action === 'focus') return executeKeyboardFocus(page, locator, canonical, { settle, matched })

  await page.evaluate(
    ({ proofKey, cleanupKey }) => {
      globalThis[cleanupKey]?.()
      delete globalThis[proofKey]
      const recordTrustedPointer = (event) => {
        if (!event.isTrusted) return
        globalThis[proofKey] = {
          clientX: event.clientX,
          clientY: event.clientY,
          isTrusted: event.isTrusted,
          pointerType: event.pointerType,
        }
      }
      globalThis.addEventListener('pointermove', recordTrustedPointer, { capture: true })
      globalThis[cleanupKey] = () => {
        globalThis.removeEventListener('pointermove', recordTrustedPointer, { capture: true })
        delete globalThis[cleanupKey]
      }
    },
    { proofKey: POINTER_PROOF_KEY, cleanupKey: POINTER_CLEANUP_KEY },
  )

  let pointerProof
  let settled
  try {
    try {
      await locator.hover({ timeout: timeoutMs })
    } catch (error) {
      fail(`hover failed for "${canonical.selector}":${error.message}`)
    }
    // 證據式等待(取代固定睡眠);丟出的例外不包成契約錯誤 —— 呼叫端要認得出儀器失效(StoryRenderInstrumentError)
    settled = await settle(page)
    try {
      pointerProof = await locator.evaluate(
        (element, proofKey) => {
          const proof = globalThis[proofKey]
          if (!proof) return null
          const hit = document.elementFromPoint(proof.clientX, proof.clientY)
          return {
            isTrusted: proof.isTrusted === true,
            pointerType: proof.pointerType,
            targetHit: hit === element || element.contains(hit),
            hitTarget: hit === element ? 'target' : (element.contains(hit) ? 'descendant' : 'outside'),
          }
        },
        POINTER_PROOF_KEY,
      )
    } catch (error) {
      fail(`hover target "${canonical.selector}" could not be re-read after settle:${error.message}`)
    }
  } finally {
    await page.evaluate(
      ({ proofKey, cleanupKey }) => {
        globalThis[cleanupKey]?.()
        delete globalThis[proofKey]
      },
      { proofKey: POINTER_PROOF_KEY, cleanupKey: POINTER_CLEANUP_KEY },
    ).catch(() => {})
  }

  // Chromium paints :hover correctly but does not expose it through Element.matches(':hover')
  // in headless mode. A trusted pointermove whose hit-tested node is the target/descendant is
  // the browser-level proof; synthetic userEvent.hover() produces isTrusted=false.
  const hoverVerified = Boolean(
    pointerProof?.isTrusted
    && pointerProof.pointerType === 'mouse'
    && pointerProof.targetHit,
  )
  if (!hoverVerified) {
    fail(`Playwright did not leave a trusted mouse pointer on "${canonical.selector}"`)
  }

  return Object.freeze({
    action: canonical.action,
    selector: canonical.selector,
    matched,
    hoverVerified,
    verification: 'trusted-pointer-hit',
    hitTarget: pointerProof.hitTarget,
    settled: settled ?? null,
  })
}

/** click:真實指標點一下;證明 = 目標(或子孫)在捕獲階段收到受信任的 click(元素點完被拿掉也照樣讀得到)。 */
async function executeClick(page, locator, canonical, { settle, timeoutMs, matched }) {
  await locator.evaluate((element, proofKey) => {
    delete globalThis[proofKey]
    element.addEventListener('click', (event) => {
      if (event.isTrusted) globalThis[proofKey] = { isTrusted: true, inside: element === event.target || element.contains(event.target) }
    }, { capture: true, once: true })
  }, CLICK_PROOF_KEY)
  try {
    await locator.click({ timeout: timeoutMs })
  } catch (error) {
    fail(`click failed for "${canonical.selector}":${error.message}`)
  }
  const settled = await settle(page)
  const proof = await page.evaluate((proofKey) => { const p = globalThis[proofKey] ?? null; delete globalThis[proofKey]; return p }, CLICK_PROOF_KEY)
  if (!proof?.isTrusted || !proof.inside) fail(`Playwright did not deliver a trusted click to "${canonical.selector}"`)
  return Object.freeze({ action: 'click', selector: canonical.selector, matched, clickVerified: true, verification: 'trusted-click-on-target', settled: settled ?? null })
}

/**
 * focus:在容器裡第一個 Tab 停點的正前面(同一層)放一個暫時錨點(tabindex -1、不佔版面),焦點放上去後按一次鍵盤 Tab、拿掉錨點 ——
 * 錨點與停點同一層,焦點從頭到尾沒離開停點所在的那一層(浮層類在焦點移到內容外面時會自己收起來;
 * 範例塊的根常是浮層的定位外框,放在外框裡仍算「外面」)。
 * 焦點照文件順序落在容器裡第一個 Tab 停得到的東西(與讀者從上一個區塊按 Tab 進來同一條路;程式 .focus() 不會有鍵盤焦點的樣子)。
 * 證明在 settle 之後讀:焦點仍在容器裡、是 :focus-visible。回傳 focused = 停到的那個東西的名字(給圖說的出處)。
 */
async function executeKeyboardFocus(page, locator, canonical, { settle, matched }) {
  const ready = await locator.evaluate((element, { attr, focusable }) => {
    const stops = [...(element.matches(focusable) ? [element] : []), ...element.querySelectorAll(focusable)]
      .filter((n) => n.tabIndex >= 0 && !n.matches(':disabled') && n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden')
    if (!stops.length || !element.parentNode) return false
    for (const old of document.querySelectorAll(`[${attr}]`)) old.remove()
    const anchor = document.createElement('span')
    anchor.setAttribute(attr, '')
    anchor.tabIndex = -1
    anchor.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;outline:none;pointer-events:none'
    stops[0].parentNode.insertBefore(anchor, stops[0])
    anchor.focus({ preventScroll: true })
    return document.activeElement === anchor
  }, { attr: FOCUS_SENTINEL_ATTR, focusable: FOCUSABLE })
  if (!ready) fail(`no keyboard-focusable element inside "${canonical.selector}"(or the Tab anchor could not take focus)`)
  try {
    await page.keyboard.press('Tab')
  } finally {
    await page.evaluate((attr) => { for (const n of document.querySelectorAll(`[${attr}]`)) n.remove() }, FOCUS_SENTINEL_ATTR).catch(() => {})
  }
  const settled = await settle(page)
  // 容器在 Tab 之後不見了(收起來)→ 直接丟出,不等 locator 逾時
  if (await locator.count() !== 1) fail(`focus container "${canonical.selector}" is gone after keyboard Tab`)
  let proof
  try {
    proof = await locator.evaluate((element) => {
      const active = document.activeElement
      const inside = Boolean(active) && (active === element || element.contains(active))
      const name = active ? (active.getAttribute('aria-label') || active.textContent || active.getAttribute('title') || active.tagName.toLowerCase()).replace(/\s+/g, ' ').trim().slice(0, 40) : ''
      return { inside, focusVisible: Boolean(active?.matches(':focus-visible')), name }
    })
  } catch (error) {
    fail(`focus container "${canonical.selector}" could not be re-read after settle:${error.message}`)
  }
  if (!proof.inside || !proof.focusVisible) fail(`keyboard Tab did not leave a visible keyboard focus inside "${canonical.selector}"(inside=${proof.inside} focus-visible=${proof.focusVisible})`)
  return Object.freeze({ action: 'focus', selector: canonical.selector, matched, focusVerified: true, verification: 'keyboard-tab-focus-visible', focused: proof.name, settled: settled ?? null })
}
