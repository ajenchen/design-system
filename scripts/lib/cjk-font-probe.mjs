/**
 * 量字幾何的瀏覽器閘共用的一份「這一頁的中文是用真的中文字型畫的」確認(BL-276,0.1.0-beta.161)。
 *
 * 為什麼只有一份:CI 的 Linux runner 原本沒有中文字型,中文被畫成每字約 0.57em 的缺字方塊。量字幾何的閘因此各自補洞:
 * steps-connector 模擬 8px 字寬、overflow-reveal-selected 自己撐寬、header-tabs-slot 收窄 header、hover-reveal 往格子裡插字。
 * 根因已在環境修掉(scripts/gates/static/ci-install-cjk-font.mjs 在每個瀏覽器 job 裝寫死版本的字型)。各支閘不再自己補,
 * 改成量之前呼叫這一份確認「前提成立」。前提不成立就以儀器失效紅,不默默放行,也不在閘裡自己補(M37 第八形 / M32 對照組)。
 * searchable-menu-focus 也呼叫這一份;它「打的字寬從量到的空位推」與 typedVisibleProblem 的前提檢查照留 —— 那是量法本身
 * (2026-09-30 打一個字剛好放得下那一次跟字型無關),不是替字型補洞。
 *
 * 確認兩件事,都要直接量:
 *   1. 誰畫的:探針那段中文由哪一套字型畫。用 CDP 的 CSS.getPlatformFontsForNode 讀 Chromium 實際用的字型,不從 CSS 的 font-family 猜。
 *      所有字都要由同一套字型畫。在 CI(GitHub Actions 上的 Linux)那一套必須是 ci-install-cjk-font.mjs 寫死的字族;
 *      本機不指定字族(作業系統各自提供),只驗第 2 項。
 *   2. 多寬:探針每個字的寬 ÷ 字級,要落在 0.9–1.1em(中文全形字 = 1em,本機蘋方 20px 實測 0.958em;缺字方塊約 0.57em)。
 *      這一項本機與 CI 都驗。
 * 量不到(CDP 回空、寬度不是正數、頁面出錯)一律回 { instrument },呼叫端照自己的儀器失效管道紅。
 *
 * 判定是純函式 judgeCjkFont,判定表在 infra/governance/test/ci-workflow-scope.test.mjs。
 * 量字幾何的瀏覽器閘必須呼叫 probeCjkFont,或在檔頭宣告 `@font-independent: <理由>`;不變式在同一支測試裡
 * (2026-12-06 時還沒逐支判定的既有閘列在那裡的凍結名單,只准縮)。
 */
import { PINNED } from '../gates/static/ci-install-cjk-font.mjs'

/** 探針文字:常見的中文字,每個字都是全形,寬應是 1em */
export const CJK_PROBE_TEXT = '購物車步驟名稱搜尋分類'
/** 中文全形字寬的容許範圍(em);缺字方塊約 0.57em,落不進來 */
export const CJK_EM_RANGE = Object.freeze({ min: 0.9, max: 1.1 })

/** 這台機器的中文該由哪一套字型畫:在 CI(GitHub Actions 上的 Linux)是寫死的那一套;其餘不指定,只驗字寬 */
export function expectedCjkFamily({ platform = process.platform, githubActions = process.env.GITHUB_ACTIONS === 'true' } = {}) {
  return platform === 'linux' && githubActions ? PINNED.family : null
}

/**
 * 純函式:量到的東西 → 前提成立 { ok, family, em, perCharPx } 或量不到 / 不成立 { instrument }。
 * fonts = CSS.getPlatformFontsForNode 的 fonts([{ familyName, glyphCount }]);textLength = 探針的字數;
 * widthPx = 探針整段的寬;fontSizePx = 探針的字級;expectFamily = 必須是這一套(null = 不指定)。
 */
export function judgeCjkFont({ fonts, textLength, widthPx, fontSizePx, expectFamily = null }) {
  if (!Array.isArray(fonts) || fonts.length === 0) return { instrument: '量不到這一頁用哪一套字型畫中文(CSS.getPlatformFontsForNode 回空)' }
  if (!(Number.isInteger(textLength) && textLength > 0) || !(Number.isFinite(widthPx) && widthPx > 0) || !(Number.isFinite(fontSizePx) && fontSizePx > 0)) {
    return { instrument: `量不到中文字寬(字數 ${textLength}、寬 ${widthPx}、字級 ${fontSizePx})` }
  }
  const list = fonts.map((f) => `${f.familyName} ${f.glyphCount} 字`).join('、')
  const main = fonts.reduce((a, b) => ((b.glyphCount ?? 0) > (a.glyphCount ?? 0) ? b : a))
  if ((main.glyphCount ?? 0) < textLength) return { instrument: `探針 ${textLength} 個中文字不是由同一套字型畫的(${list})` }
  if (expectFamily && main.familyName !== expectFamily) {
    return { instrument: `這一頁的中文由「${main.familyName}」畫,不是 CI 寫死的「${expectFamily}」(scripts/gates/static/ci-install-cjk-font.mjs 沒裝上,或字型設定把它蓋掉)` }
  }
  const perCharPx = widthPx / textLength
  const em = perCharPx / fontSizePx
  const round = (v) => Math.round(v * 1000) / 1000
  if (em < CJK_EM_RANGE.min || em > CJK_EM_RANGE.max) {
    return { instrument: `中文每字 ${round(perCharPx)}px = ${round(em)}em(字級 ${fontSizePx}px),不在中文全形字的 ${CJK_EM_RANGE.min}–${CJK_EM_RANGE.max}em(缺字方塊約 0.57em;由「${main.familyName}」畫)` }
  }
  return { ok: true, family: main.familyName, em: round(em), perCharPx: round(perCharPx) }
}

/**
 * 在這一頁量一次:掛一段看不見的中文探針(繼承 within 那個元素的字型與字級),量寬、問 Chromium 誰畫的,量完拿掉。
 * 回 judgeCjkFont 的結果,另附 { fonts, widthPx, fontSizePx, textLength }。page = Playwright 的 Chromium Page。
 * 量之前等 document.fonts.ready。任何錯誤 → { instrument }(不丟例外,由呼叫端走自己的儀器失效管道)。
 */
export async function probeCjkFont(page, { within = 'body', expectFamily = expectedCjkFamily() } = {}) {
  let cdp = null
  try {
    const m = await page.evaluate(async ({ within, text }) => {
      await document.fonts?.ready
      const host = document.querySelector(within) ?? document.body
      const span = document.createElement('span')
      span.setAttribute('data-cjk-font-probe', '')
      span.setAttribute('aria-hidden', 'true')
      span.textContent = text
      Object.assign(span.style, { position: 'fixed', left: '-10000px', top: '0', whiteSpace: 'nowrap', letterSpacing: 'normal', wordSpacing: 'normal', textTransform: 'none', pointerEvents: 'none' })
      host.appendChild(span)
      const range = document.createRange()
      range.selectNodeContents(span)
      return { widthPx: range.getBoundingClientRect().width, fontSizePx: parseFloat(getComputedStyle(span).fontSize), textLength: [...text].length }
    }, { within, text: CJK_PROBE_TEXT })
    cdp = await page.context().newCDPSession(page)
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-cjk-font-probe]' })
    const { fonts } = nodeId ? await cdp.send('CSS.getPlatformFontsForNode', { nodeId }) : { fonts: [] }
    return { ...judgeCjkFont({ fonts, ...m, expectFamily }), fonts, ...m }
  } catch (error) {
    return { instrument: `量中文字型時出錯:${error.message}` }
  } finally {
    await cdp?.detach().catch(() => {})
    await page.evaluate(() => document.querySelectorAll('[data-cjk-font-probe]').forEach((n) => n.remove())).catch(() => {})
  }
}

/** 給印輸出用的一行 */
export function describeCjkFont(r) {
  return r.ok ? `中文字型:${r.family},每字 ${r.perCharPx}px = ${r.em}em` : `中文字型前提不成立:${r.instrument}`
}
