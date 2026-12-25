// UI 幾何對照表 —— 量測與判定的唯一實作(2026-12-19,BL-710)。隨 npm 出貨(tools/),兩邊呼叫同一支:
//   - 產品端:`npm run verify:consumer` 的 `audit:a11y`(scripts/audit-consumer-a11y.mjs)在建置後的頁面、與無障礙稽核同一次開瀏覽器量;
//     腳本從已安裝的 DS 讀這支與 contract.json(node_modules/@qijenchen/design-system/tools/ui-geometry/),判準跟著產品裝的那一版 DS 走。
//   - DS 端:scripts/gates/browser/radius-usage-invariant.mjs 在建置好的 Storybook 每一則 story 量同一份對照表(DS 自己的範例 0 誤擋 = 這一支綠)。
//
// 對照表 contract.json 由 scripts/tools/ui-geometry-contract.mjs 從規格原句與元件 componentMeta 機械產生(--check 在 PR CI 驗沒漂移),
// 不手改。新增一條幾何規格 = 產生器的來源表加一列;只有新的「量法」(kind)才要在這裡加一段量具與判定。
//
// 量的是數字(getBoundingClientRect / getComputedStyle),不比像素;token 的值一律在元素自己的密度脈絡裡當場讀(放一個看不見的量具量
// `var(--token)` 的高),不寫死任何 px。判定是純函式(judgeUiGeometry / judgeRadius),判定表在 scripts/tests/test-audit-consumer-a11y.mjs
// --decision-table(PR CI)。
//
// 量不到不是通過(M37 第八形):token 讀不到值、浮層陰影的參考值讀不到(= DS 的 token CSS 沒載入)→ instrument 欄列出,呼叫端以儀器失效紅。

import { readFileSync } from 'node:fs'

// 截字與撐破(字放不下怎麼呈現)量法不同,自己一支;從這裡一起出口
export { TEXT_FIT_RULES, describeTextFit, measureTextFit } from './text-fit.mjs'

export const UI_GEOMETRY_CONTRACT_URL = new URL('./contract.json', import.meta.url)
export const UI_GEOMETRY_CONTRACT_VERSION = 2
/** 設計系統自己畫、對比已被規格明文接受的元素(手寫,不是產生的);形狀不對就丟錯,不讀成空清單 */
export function loadAcceptedContrast(url = new URL('./accepted-contrast.json', import.meta.url)) {
  const { version, elements, token, minContrast } = JSON.parse(readFileSync(url, 'utf8'))
  if (version !== 1 || !/^--[a-z-]+$/.test(token) || !(minContrast >= 3) || !Array.isArray(elements) || !elements.length ||
      elements.some(({ id, selector }) => !id || !selector)) throw new Error('accepted-contrast.json 形狀不對')
  return { token, minContrast, selectors: elements.map(({ selector }) => selector) }
}
/** 對照表每一列的量法;量具(UI_GEOMETRY_PROBE)與判定(judgeUiGeometry)各有一段 */
export const UI_GEOMETRY_KINDS = Object.freeze(['radius', 'box-height-token', 'row-height-tier', 'compressible-action-gap'])

// ── 圓角:判定(原 scripts/lib/radius-usage.mjs,2026-11-15;規則只讀 radius.spec.md「四檔」表,由產生器抄進 contract.radiusScale)──
//   R0 不在刻度上:任何一角量到的值不在表上(6px、50%、橢圓雙值…)
//   R1 2px 用在大元素:表上帶「短邊 ≤ Npx」的那一檔,元素短邊 > N
//   R2 浮層外殼的圓角不對:外殼(帶 elevation-200 陰影)應該是「浮層外殼」那一檔;含 role=tooltip 的外殼應該是「Tooltip 外殼」那一檔
//   R3 浮層那一檔用在不是浮層的東西:8px 只給外殼本身,或四角都跟外殼重合的裁切層
//   R4 小色塊用了一般元件那一檔(R1 的反面,2026-12-22):短邊 ≤ N 的元素用 4px。規格句 = radius.spec.md「其他短邊 ≤ 10px 的色塊、標記」用 2px;
//      4px 在 8px 的邊上就是半邊長,方塊看起來像圓點。N 讀表上「短邊 ≤ Npx」那一檔,不另寫數字。
//      兩種不判:寬高都 ≤ 1px(只給讀屏的隱藏寫法 sr-only,畫面上沒有東西);可以操作的控件(按鈕、連結、輸入框…,分割按鈕的箭頭那一半只有 10px 寬)——
//      同一節寫 2px「只給短邊 ≤ 10px 的視覺指示」,Button、Input 這些在「一般元件」那一檔
export const RADIUS_RULE_TEXT = Object.freeze({
  R0: '量到的圓角不在刻度上(radius.spec.md「四檔」只有表上那幾個值)',
  R1: '只給極小指示的那一檔用在短邊超過門檻的元素',
  R2: '浮層外殼的圓角不是表上指定的那一檔',
  R3: '浮層外殼那一檔用在不是浮層外殼的元素(也不是四角跟外殼重合的裁切層)',
  R4: '一般元件那一檔用在短邊不超過門檻的小色塊 / 標記',
})

/** '4px' → 4;'9999px' → 9999;'0px' → 0;其餘(%、橢圓雙值、calc)→ NaN */
export function cornerPx(value) {
  const m = String(value).trim().match(/^(\d+(?:\.\d+)?)px$/)
  return m ? Number(m[1]) : NaN
}

const CONTROL_TAGS = new Set(['a', 'button', 'input', 'select', 'summary', 'textarea'])
const CONTROL_ROLES = new Set(['button', 'checkbox', 'combobox', 'link', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'radio', 'searchbox', 'slider', 'spinbutton', 'switch', 'tab', 'textbox'])
/** 可以操作的控件(R4 不判;照標籤與角色認,不看 class) */
const isControl = (el) => CONTROL_TAGS.has(el.tag) || CONTROL_ROLES.has(el.role)

/**
 * @param {{ tag?: string, role?: string | null, corners: string[], w: number, h: number, surface: boolean, tooltip: boolean, clip: boolean, inherit: boolean }} el
 * @param {{ cls: string, px: number, rule: object }[]} scale  parseRadiusScale 的結果(contract.radiusScale)
 * @returns {null | { rule: 'R0'|'R1'|'R2'|'R3'|'R4', expected: string, got: string }}
 */
export function judgeRadius(el, scale) {
  if (el.inherit) return null // rounded-[inherit]:跟著父層裁切,判父層
  const nonzero = el.corners.filter((c) => String(c).trim() !== '0px')
  if (!nonzero.length && !el.surface) return null
  const allowed = new Set(scale.map((r) => r.px))
  const pxs = nonzero.map(cornerPx)
  const got = [...new Set(el.corners.map((c) => String(c).trim()))].join(' / ')
  if (pxs.some((p) => !allowed.has(p))) return { rule: 'R0', expected: scale.map((r) => `${r.px}px`).join(' / '), got }
  const tier = pxs.length ? Math.max(...pxs) : 0
  const overlayRow = scale.find((r) => r.rule.overlay)
  const tooltipRow = scale.find((r) => r.rule.tooltip)
  const row = scale.find((r) => r.px === tier)
  // 「不限」那一檔(full)任何元素都可以用,浮起來的圓形按鈕(AgentPanel 入口鈕)也是
  if (row?.rule.any) return null
  if (el.surface) {
    // 外殼不圓(0)不判:貼齊視窗邊的抽屜 / 全螢幕檢視器本來就沒有圓角(radius.spec.md「浮層外殼」只管有圓角的外殼)
    if (tier === 0) return null
    const want = el.tooltip ? tooltipRow : overlayRow
    if (tier !== want.px) return { rule: 'R2', expected: `${want.cls}(${want.px}px)`, got }
    return null
  }
  if (!row) return null
  if (row.rule.maxShortSide !== undefined && Math.min(el.w, el.h) > row.rule.maxShortSide) {
    return { rule: 'R1', expected: `短邊 ≤ ${row.rule.maxShortSide}px 才用 ${row.cls};這個元素短邊 ${Math.min(el.w, el.h)}px`, got }
  }
  const smallRow = scale.find((r) => r.rule.maxShortSide !== undefined)
  const shortSide = Math.min(el.w, el.h)
  if (row.rule.default && smallRow && shortSide <= smallRow.rule.maxShortSide && Math.max(el.w, el.h) > 1 && !isControl(el)) {
    return { rule: 'R4', expected: `短邊 ≤ ${smallRow.rule.maxShortSide}px 用 ${smallRow.cls}(${smallRow.px}px);這個元素短邊 ${shortSide}px`, got }
  }
  if (row.rule.overlay && !el.clip) return { rule: 'R3', expected: `${scale.find((r) => r.rule.default).cls}(一般元件)`, got }
  return null
}

// ── 對照表:讀與驗 ───────────────────────────────────────────────────────────────────────────
const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== ''
const TOKEN = /^--[a-z0-9-]+$/

/** 形狀不對 → 丟錯(呼叫端當儀器失效);回傳同一個物件 */
export function validateUiGeometryContract(contract) {
  const fail = (msg) => { throw new Error(`UI 幾何對照表形狀不對:${msg}`) }
  if (!isRecord(contract)) fail('不是物件')
  if (contract.version !== UI_GEOMETRY_CONTRACT_VERSION) fail(`version 應為 ${UI_GEOMETRY_CONTRACT_VERSION},實得 ${contract.version}`)
  if (!Array.isArray(contract.radiusScale) || !contract.radiusScale.length) fail('缺 radiusScale')
  for (const r of contract.radiusScale) if (!isRecord(r) || !nonEmpty(r.cls) || !Number.isFinite(r.px) || !isRecord(r.rule)) fail(`radiusScale 的一列不對:${JSON.stringify(r)}`)
  if (!contract.radiusScale.some((r) => r.rule.overlay) || !contract.radiusScale.some((r) => r.rule.tooltip) || !contract.radiusScale.some((r) => r.rule.default)) fail('radiusScale 缺浮層外殼 / Tooltip 外殼 / 一般元件其中一檔')
  if (!Array.isArray(contract.rules) || !contract.rules.length) fail('缺 rules')
  const ids = new Set()
  for (const rule of contract.rules) {
    if (!isRecord(rule) || !/^[a-z0-9][a-z0-9-]*$/.test(rule.id ?? '')) fail(`rules 的 id 不對:${JSON.stringify(rule?.id)}`)
    if (ids.has(rule.id)) fail(`rules 的 id 重複:${rule.id}`)
    ids.add(rule.id)
    if (!UI_GEOMETRY_KINDS.includes(rule.kind)) fail(`${rule.id} 的 kind 不認得:${rule.kind}`)
    for (const key of ['text', 'spec', 'quote']) if (!nonEmpty(rule[key])) fail(`${rule.id} 缺 ${key}`)
    if (rule.kind === 'box-height-token') {
      if (!TOKEN.test(rule.token ?? '')) fail(`${rule.id} 的 token 不對`)
      if ('controlsOf' in rule) {
        const host = contract.rules.find(r => r?.id === rule.controlsOf)
        if (!ids.has(rule.controlsOf) || host?.kind !== rule.kind || 'controlsOf' in host || !nonEmpty(rule.select) || 'targets' in rule) {
          fail(`${rule.id} 的 controlsOf 需要前面的外框高度規則與控件 select`)
        }
        continue
      }
      if (!Array.isArray(rule.targets) || !rule.targets.length || rule.targets.some((t) => !isRecord(t) || !nonEmpty(t.select))) fail(`${rule.id} 缺 targets[].select`)
      if (rule.targets.some((t) => 'bar' in t && t.bar !== true)) fail(`${rule.id} 的 targets[].bar 只能是 true(不收就不要寫)`)
    }
    if (rule.kind === 'row-height-tier') {
      if (!nonEmpty(rule.select)) fail(`${rule.id} 缺 select`)
      if (!Array.isArray(rule.tiers) || !rule.tiers.length || rule.tiers.some((t) => !isRecord(t) || !nonEmpty(t.size) || !TOKEN.test(t.token ?? ''))) fail(`${rule.id} 的 tiers 不對`)
      for (const { size, paddingClass } of rule.tiers) {
        if (!nonEmpty(paddingClass) || /\s/.test(paddingClass)
          || rule.tiers.some(t => paddingClass.includes(`var(${t.token})`) !== (t.size === size))) {
          fail(`${rule.id} 的 ${size} paddingClass 與欄位高度 token 不符`)
        }
      }
      if (!TOKEN.test(rule.minToken ?? '')) fail(`${rule.id} 的 minToken 不對`)
    }
    if (rule.kind === 'compressible-action-gap') {
      if (!TOKEN.test(rule.token ?? '')) fail(`${rule.id} 的 token 不對`)
      if (!nonEmpty(rule.surface?.spec) || !Number.isInteger(rule.surface.units) || rule.surface.units < 1) fail(`${rule.id} 的 surface 不對`)
      for (const key of ['fieldSelect', 'fieldRootSelect', 'actionSelect']) if (!nonEmpty(rule[key])) fail(`${rule.id} 缺 ${key}`)
      if ('opener' in rule && (!nonEmpty(rule.opener?.select) || !nonEmpty(rule.opener.spec) || !Number.isInteger(rule.opener.units) || rule.opener.units < 1)) fail(`${rule.id} 的 opener 不對(沒有例外就不要寫這個欄位)`)
      if ('titleSelect' in rule && !nonEmpty(rule.titleSelect)) fail(`${rule.id} 的 titleSelect 是空的(不量標題就不要寫這個欄位)`)
    }
  }
  if (contract.rules.filter((r) => r.kind === 'radius').length !== 1) fail('radius 那一列必須正好一列')
  return contract
}

/** 讀出貨的 contract.json(預設同資料夾那一份) */
export function loadUiGeometryContract(url = UI_GEOMETRY_CONTRACT_URL) {
  let parsed
  try { parsed = JSON.parse(readFileSync(url, 'utf8')) } catch (e) { throw new Error(`讀不到 UI 幾何對照表 ${url instanceof URL ? url.pathname : url}:${e.message}`) }
  return validateUiGeometryContract(parsed)
}

// ── 頁面裡的量具(page.evaluate 用:自成一體,不引用外面任何東西)──────────────────────────────────
// 回 { refs, tokens, radius: [...], measured: { <rule id>: [...] } }:
//   refs   = 量到的浮層陰影參考值(兩種主題 × elevation 200 / 200-hover);空 = DS token CSS 沒載入(判定列成儀器失效)
//   radius = 每一個看得見、有圓角或是浮層外殼的元素(原 radius-usage-invariant PROBE,判法不變)
//   measured[id] = 其他各列量到的數字(每筆帶 element 描述 + 當場讀到的 token px)
// 跳過 Storybook 自己的外框(祖先有 sb-* class 或 #storybook-docs);產品頁面沒有這些,等於全頁。
export const UI_GEOMETRY_PROBE = (contract) => {
  // 頁首、側欄、操作間距的實測與基準直接用 CSS px。先取到一位會把 48.53125 誤判成容差內的 48.5。
  const round = (n) => Math.round(n * 10) / 10
  const chrome = (el) => {
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      if (p.id === 'storybook-docs') return true
      for (const c of p.classList) if (c.startsWith('sb-')) return true
    }
    return false
  }
  const shown = (el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && el.checkVisibility({ visibilityProperty: true }) ? r : null
  }
  const clsOf = (el) => String(typeof el.className === 'string' ? el.className : (el.getAttribute('class') ?? '')).replace(/\s+/g, ' ').trim()
  const describe = (el, r) => ({
    tag: el.tagName.toLowerCase(),
    role: el.getAttribute('role'),
    cls: clsOf(el),
    label: String(el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    w: round(r.width),
    h: r.height,
  })
  // token 的實際 px:在元素的密度 / 尺寸脈絡(最近的 data-density / data-ui-size / data-layout-space 祖先,沒有就是根)裡放一個看不見的量具
  const tokens = {}
  const cache = new Map()
  const tokenPx = (el, token) => {
    const scope = el.closest('[data-density],[data-ui-size],[data-layout-space]')
    const key = scope ?? document.documentElement
    let byToken = cache.get(key)
    if (!byToken) { byToken = new Map(); cache.set(key, byToken) }
    if (byToken.has(token)) return byToken.get(token)
    const probe = document.createElement('div')
    probe.setAttribute('aria-hidden', 'true')
    probe.style.cssText = `position:absolute;left:-10000px;top:0;width:1px;visibility:hidden;pointer-events:none;box-sizing:content-box;padding:0;border:0;height:var(${token})`
    ;(scope ?? document.body).appendChild(probe)
    const px = probe.getBoundingClientRect().height
    probe.remove()
    byToken.set(token, px)
    tokens[token] = token in tokens ? Math.min(tokens[token], px) : px // 判定只看「有沒有讀到值」:任一脈絡讀到 0 就是儀器失效
    return px
  }
  const inFlow = (el) => { const p = getComputedStyle(el).position; return p !== 'absolute' && p !== 'fixed' }

  // ── 圓角(原 PROBE,判法不變)──
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;pointer-events:none'
  for (const theme of ['light', 'dark']) {
    const t = document.createElement('div')
    t.setAttribute('data-theme', theme)
    // 200 / 200-hover = 浮層(判外殼);100 = 頁面內容層(頁面上的卡片,只給下方「頁面裡有框區塊的標頭」用,不參與圓角判定)
    for (const n of ['200', '200-hover', '100']) { const p = document.createElement('div'); p.setAttribute('data-elevation', n); p.style.boxShadow = `var(--elevation-${n})`; t.appendChild(p) }
    host.appendChild(t)
  }
  document.body.appendChild(host)
  const shadowsOf = (sel) => [...host.querySelectorAll(sel)].map((p) => getComputedStyle(p).boxShadow).filter((v) => v && v !== 'none')
  const refs = shadowsOf('[data-elevation^="200"]')
  const cardRefs = shadowsOf('[data-elevation="100"]')
  host.remove()
  // 浮層陰影畫在本體上,或畫在跟本體同一個框的 ::before 上(styles/base.css `elevation-200-apart`:陰影自己一層),都算。
  // 同一個框 = 絕對或固定定位(以定位外框為準)、四邊都是 0;別種 ::before(箭頭、指示條)帶陰影不算,平常看不見、滑過才淡入的(opacity 0)也不算。
  const hasOverlayShadow = (el, cs) => {
    if (refs.some((r) => cs.boxShadow.includes(r))) return true
    const b = getComputedStyle(el, '::before')
    return b.content !== 'none' && b.opacity !== '0' && refs.some((r) => b.boxShadow.includes(r)) && /^(absolute|fixed)$/.test(b.position) && [b.top, b.right, b.bottom, b.left].every((side) => side === '0px')
  }
  const surfaces = new Map()
  const radius = []
  const all = [...document.body.querySelectorAll('*')]
  const rectOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }
  for (const el of all) {
    if (chrome(el)) continue
    const cs = getComputedStyle(el)
    // 記號 lifted-item(沒有樣式)= 帶浮層陰影、卻不是外殼的單一元素(拖影 / 圖表提示 / 跳過連結),照「其餘」判(radius.spec.md「機器判定」欄的意思 → 浮層外殼)
    if (hasOverlayShadow(el, cs) && !el.classList.contains('lifted-item')) {
      const r = rectOf(el)
      if (r.w > 0 && r.h > 0 && el.checkVisibility({ visibilityProperty: true })) surfaces.set(el, { r, corners: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius] })
    }
  }
  const near = (a, b) => Math.abs(a - b) <= 1
  // 表單裡的單選鈕 / 勾選框 / 開關會多放一個看不見的原生 input 跟著同步值(Radix):永遠透明、不收滑鼠、對輔助技術隱藏,圓角是瀏覽器自己的 50%。
  // 四個條件都要成立才跳過;滑過才出現的按鈕平常也是透明的,照樣要量,所以不能只看透明。
  const formMirror = (el, cs) => el.tagName === 'INPUT' && el.getAttribute('aria-hidden') === 'true' && cs.opacity === '0' && cs.pointerEvents === 'none'
  for (const el of all) {
    if (chrome(el)) continue
    const cs = getComputedStyle(el)
    if (formMirror(el, cs)) continue
    const corners = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius]
    const isSurface = surfaces.has(el)
    if (!isSurface && corners.every((c) => c === '0px')) continue
    const r = rectOf(el)
    if (!(r.w > 0 && r.h > 0) || !el.checkVisibility({ visibilityProperty: true })) continue
    let surfaceHost = null
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (surfaces.has(p)) { surfaceHost = p; break }
    let clip = false
    if (!isSurface && surfaceHost) {
      const s = surfaces.get(surfaceHost)
      const at = [[r.x, r.y, s.r.x, s.r.y], [r.x + r.w, r.y, s.r.x + s.r.w, s.r.y], [r.x + r.w, r.y + r.h, s.r.x + s.r.w, s.r.y + s.r.h], [r.x, r.y + r.h, s.r.x, s.r.y + s.r.h]]
      clip = corners.every((c, i) => c === '0px' || (c === s.corners[i] && near(at[i][0], at[i][2]) && near(at[i][1], at[i][3])))
    }
    const cls = clsOf(el)
    radius.push({
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute('role'),
      cls,
      corners,
      // R1 比對實際短邊，先捨入會把剛超過門檻的尺寸當作符合。
      w: r.w,
      h: r.h,
      surface: isSurface,
      tooltip: isSurface && (el.getAttribute('role') === 'tooltip' || !!el.querySelector('[role="tooltip"]')),
      clip,
      inherit: /(^|\s)rounded-\[inherit\](\s|$)/.test(cls),
    })
  }

  // ── 其他各列 ──
  // 頁面裡有框區塊的標頭(手刻頁首那一個選擇器用):<header> 是一個容器的第一個子項,容器有框(四邊都有框線,或頁面內容層陰影
  // --elevation-100)、四角都有圓角、不浮起來(它與往上的祖先都不是浮層外殼、不是 fixed / absolute)。
  // 判法同寫入當下的 packages/design-system/ds-canonical/hooks/lib/tsx-governance-analysis.mjs「頁面內有框區塊的標頭」(b)(c)(d)
  // (那支看 className:第一個子元素、父層 rounded-md + border 或 elevation-100、祖先不是浮層);這裡量畫出來的樣子。
  // 規格:radius.spec.md「不浮起來的容器(頁面上的卡片…)」、elevation.spec.md --elevation-100「Card 類內容容器」
  const pageBlockHeader = (h) => {
    const box = h.parentElement
    if (!box || box === document.body || box.firstElementChild !== h) return false
    const bcs = getComputedStyle(box)
    const framed = ['Top', 'Right', 'Bottom', 'Left'].every((s) => parseFloat(bcs[`border${s}Width`]) > 0 && bcs[`border${s}Style`] !== 'none')
      || (bcs.boxShadow !== 'none' && cardRefs.some((r) => bcs.boxShadow.includes(r)))
    const rounded = [bcs.borderTopLeftRadius, bcs.borderTopRightRadius, bcs.borderBottomRightRadius, bcs.borderBottomLeftRadius].every((c) => parseFloat(c) > 0)
    if (!framed || !rounded) return false
    for (let p = box; p && p !== document.body; p = p.parentElement) {
      if (surfaces.has(p)) return false
      const pos = getComputedStyle(p).position
      if (pos === 'fixed' || pos === 'absolute') return false
    }
    return true
  }
  const measured = {}
  const hosts = new Map()
  for (const rule of contract.rules) {
    if (rule.kind === 'radius') continue
    const out = []
    measured[rule.id] = out
    if (rule.kind === 'box-height-token') {
      // 元素(或它指定的那一列)的外框高 = token 的值
      const seen = new Set()
      if (rule.controlsOf) {
        // 標題列沿用頁首量具選中的同一個節點（含 tabsSlot 第一列及產品明列的手刻頁首）。
        // 排除分頁、帳號頭像和另開的浮層。下拉觸發鈕若包住內層按鈕，只量外層一次。
        for (const row of hosts.get(rule.controlsOf)) {
          for (const el of row.querySelectorAll(rule.select)) {
            if (seen.has(el) || el.parentElement?.closest(rule.select)) continue
            if (el.closest('[role="tab"], [role="tablist"], [aria-hidden="true"], [inert], [hidden]') || el.querySelector('[data-avatar-size]')) continue
            const popup = el.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [data-radix-popper-content-wrapper]')
            if (popup && row.contains(popup)) continue
            const r = shown(el)
            if (!r || !el.checkVisibility({ opacityProperty: true })) continue
            // 規格管的是有自己盒子的控件(Button / Input / Select …)。可點的標題與行內動作鈕是一行字的一部分:
            // 沒有內距、框線、底色,也不高於最小的欄位高 → 不量;被撐高就照量。
            const cs = getComputedStyle(el)
            const boxless = ['Top', 'Right', 'Bottom', 'Left'].every((side) => parseFloat(cs[`padding${side}`]) === 0 && parseFloat(cs[`border${side}Width`]) === 0)
              && /^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor)
            if (boxless && r.height <= tokenPx(el, '--field-height-xs') + 0.5) continue
            seen.add(el)
            out.push({ ...describe(el, r), height: r.height, expectedPx: tokenPx(el, rule.token), target: rule.select })
          }
        }
        continue
      }
      const boxes = []
      hosts.set(rule.id, boxes)
      for (const target of rule.targets) {
        for (const el of document.querySelectorAll(target.select)) {
          if (chrome(el)) continue
          const box = (target.part && el.querySelector(target.part)) || el
          if (seen.has(box)) continue
          seen.add(box)
          const r = shown(box)
          if (!r) continue
          if (target.bar) {
            // 只收頁首那一型:橫排、而且帶底線(header-canonical.spec.md B 家族「總高含 1px 底線」);文章 / 卡片裡直排的 <header> 不在這一條
            const bcs = getComputedStyle(box)
            const row = (bcs.display === 'flex' || bcs.display === 'inline-flex') && bcs.flexDirection.startsWith('row')
            if (!row || !(parseFloat(bcs.borderBottomWidth) > 0) || bcs.borderBottomStyle === 'none') continue
            // 頁面裡有框區塊的標頭也不是頁首(header-canonical.spec.md「何時不用」:頁面內不可關閉的有框區塊,標題由消費者自組):不量
            if (pageBlockHeader(box)) continue
          }
          boxes.push(box)
          out.push({ ...describe(box, r), height: r.height, expectedPx: tokenPx(box, rule.token), target: target.select })
        }
      }
    } else if (rule.kind === 'row-height-tier') {
      // 只讀選中列本身的尺寸，包含 menu-item 直屬的手寫連結和按鈕。未標記的列仍另計。只有元件自身唯一的 DS 內距能指明尺寸，不從實測高度反推。
      for (const el of document.querySelectorAll(rule.select)) {
        if (chrome(el)) continue
        const r = shown(el)
        if (!r) continue
        const cs = getComputedStyle(el)
        const lineH = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2
        const leaves = []
        for (const d of el.querySelectorAll('*')) {
          // 圖示 / 圖片整顆當一個葉節點(圖示裡的幾條線上下分開,不是第二行字)
          if (d.parentElement?.closest('svg')) continue
          if (d.children.length && d.tagName.toLowerCase() !== 'svg') continue
          const dr = shown(d)
          if (!dr || !inFlow(d)) continue
          leaves.push({ top: dr.top, bottom: dr.bottom, h: dr.height, text: !!(d.textContent || '').trim() && !(d instanceof SVGElement) })
        }
        // 兩個葉節點上下不重疊(一個整個在另一個下面)= 第二行;有字的葉節點自己比 1.5 行高 = 折行
        const multiLine = leaves.some((a) => a.text && a.h > lineH * 1.5)
          || leaves.some((a) => leaves.some((b) => b.top >= a.bottom - 0.5))
        const rowMin = parseFloat(cs.getPropertyValue(rule.minToken)) || 0
        const size = el.getAttribute('data-sidebar-size')
        const padding = size === null && !multiLine && el.getAttribute('data-sidebar') === 'menu-button'
          ? rule.tiers.filter(t => el.classList.contains(t.paddingClass)) : []
        out.push({
          ...describe(el, r),
          height: r.height,
          multiLine,
          size,
          ...(padding.length === 1 ? { paddingSize: padding[0].size } : {}),
          allowedPx: rule.tiers.map((t) => ({ size: t.size, px: Math.max(tokenPx(el, t.token), rowMin) })),
        })
      }
    } else if (rule.kind === 'compressible-action-gap') {
      // 可壓縮的項目(能打字的欄位 / 下拉 / 標題)的行尾 → 同一列裡它後面第一個看得見的操作(按鈕 / 連結)的行首 ≥ token。
      // 量的就是這個距離本身(與 action-bar-toolbar-invariant.mjs「標題列」T3「標題右緣 = 第一顆看得見的按鈕左緣 − loose」同一個量法):
      // 按鈕有沒有包一層、包幾層,量到的都是同一顆按鈕的左緣。
      // 量具只量、不放行:每一對都記下距離與五個量得到的性質(framed / attached / submits / series / inActionGroup),放不放行由判定(judgeCompressibleGap,純函式、有判定表)決定。
      // 欄位外框裡的按鈕(清除鈕 / 眼睛鈕)本來就量不到:往上找列時跳過欄位外框裡的父層。
      // 後面先接到另一個可壓縮的項目(搜尋框後面接篩選下拉)時,這一項不是緊接操作的那一個,由最後一個可壓縮的項目量。
      const fieldish = `${rule.fieldSelect}, ${rule.fieldRootSelect}`
      const compressible = (el) => el.matches(fieldish) || !!el.querySelector(fieldish) || (!!rule.titleSelect && (el.matches(rule.titleSelect) || !!el.querySelector(rule.titleSelect)))
      const borderedAll = (cs) => ['Top', 'Right', 'Bottom', 'Left'].every((s) => parseFloat(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== 'none')
      const borderedAny = (cs) => ['Top', 'Right', 'Bottom', 'Left'].some((s) => parseFloat(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== 'none')
      // 列裡看得見的操作(欄位外框裡的清除鈕 / 下拉的觸發鈕不算,它們是欄位自己的一部分)
      const actionsIn = (root) => [...root.querySelectorAll(rule.actionSelect)].filter((x) => !x.matches(rule.fieldSelect) && !x.closest(rule.fieldRootSelect) && shown(x))
      // 只有圖示的按鈕:沒有字、裡面是圖示(移除 / 取消這類圖示鈕)
      const iconOnly = (el) => !String(el.textContent || '').trim() && !!el.querySelector('svg, img')
      // 寬度由內容決定:指定的寬是 auto 一類(不是長度、不是百分比)—— 讀 CSS Typed OM 的計算值,getComputedStyle 回的是算好的 px 分不出來
      const AUTO_SIZE = ['auto', 'fit-content', 'max-content', 'min-content', 'content']
      const typed = (el, prop) => { try { return String(el.computedStyleMap().get(prop)) } catch { return null } }
      // series(一串,layoutSpace.spec.md 總原則 ③ 第 3 條「同一種條目直排:每筆有框、或每筆都帶移除 / 取消這類圖示鈕…「加一筆」那排算一筆,只剩一筆也算」):
      //   量到的操作是這一列最後一顆、只有圖示;這一筆(只包著這一列的外層算同一筆)的直排父層裡,其他每一項都在它上面或下面,
      //   而且只會是「同樣以只有圖示的按鈕結尾、有欄位的一筆」「有框的一筆(自己有框,或撐滿這一筆高度的子項有框:巢狀篩選的灰底群組)」
      //   或「只有按鈕、沒有欄位的『加一筆』那排」,至少還有一項
      const opaque = (c) => !!c && c !== 'transparent' && !/,\s*0\)$/.test(c)
      const bgBehind = (el) => { for (let p = el; p; p = p.parentElement) { const c = getComputedStyle(p).backgroundColor; if (opaque(c)) return c } return null }
      const boxed = (el) => { const cs = getComputedStyle(el); return borderedAll(cs) || (opaque(cs.backgroundColor) && cs.backgroundColor !== bgBehind(el.parentElement)) }
      const framedEntry = (k) => {
        if (boxed(k)) return true
        const kh = k.getBoundingClientRect().height
        return [...k.children].some((c) => shown(c) && inFlow(c) && c.getBoundingClientRect().height >= kh - 0.5 && boxed(c))
      }
      const seriesOf = (row, el) => {
        const acts = actionsIn(row)
        if (!iconOnly(el) || acts.at(-1) !== el) return false
        let entry = row
        while (entry.parentElement && entry.parentElement !== document.body) {
          const kids = [...entry.parentElement.children].filter((k) => shown(k) && inFlow(k))
          if (kids.length === 1 && kids[0] === entry) entry = entry.parentElement
          else break
        }
        const list = entry.parentElement
        if (!list || list === document.body) return false
        const others = [...list.children].filter((k) => k !== entry && shown(k) && inFlow(k))
        if (!others.length) return false
        const er = entry.getBoundingClientRect()
        return others.every((k) => {
          const kr = k.getBoundingClientRect()
          if (!(kr.top >= er.bottom - 0.5 || kr.bottom <= er.top + 0.5)) return false // 不是直排
          // 同層有可見的結果表格時，工具列末端的圖示鈕不是逐筆移除。表格即使有框或含按鈕也不算下一筆。
          const table = 'table, [role="table"], [role="grid"], [role="treegrid"]'
          if (k.matches(table) || [...k.querySelectorAll(table)].some((t) => shown(t) && inFlow(t))) return false
          if (framedEntry(k)) return true // 有框的一筆
          const kActs = actionsIn(k)
          if (!kActs.length) return false
          const kFields = [...k.querySelectorAll(fieldish)].filter((f) => shown(f))
          return !kFields.length || iconOnly(kActs.at(-1)) // 「加一筆」那排 / 同樣以圖示鈕結尾的一筆
        })
      }
      // inActionGroup(action-bar.spec.md「操作群」列:操作群外層 `shrink-0`、本身不被擠;同段只管「會被擠窄的項目」):
      //   從這一列往上,在碰到任何指定的寬(長度 / 百分比 / 上限)之前,先碰到一層橫排裡 flex-shrink 0、flex-grow 0、寬度由內容決定的外層
      //   = 整對都在不縮、照內容寬的那一組裡,項目不會被擠窄(FileViewer 縮放組)。中間先碰到指定的寬(AppShell aside 的寬由 widthRange 給)
      //   = 這一列的寬被框住,項目會被擠 → 照量
      const inActionGroupOf = (row) => {
        for (let p = row; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
          const pcs = getComputedStyle(p)
          if (!AUTO_SIZE.includes(typed(p, 'width')) || pcs.maxWidth !== 'none' || !inFlow(p)) return false
          const parent = p.parentElement
          if (!parent) return false
          const ppcs = getComputedStyle(parent)
          const flexRowItem = (ppcs.display === 'flex' || ppcs.display === 'inline-flex') && ppcs.flexDirection.startsWith('row')
          if (flexRowItem && parseFloat(pcs.flexShrink) === 0 && parseFloat(pcs.flexGrow) === 0 && AUTO_SIZE.includes(typed(p, 'flex-basis'))) return true
        }
        return false
      }
      const starts = []
      for (const control of document.querySelectorAll(rule.fieldSelect)) {
        if (chrome(control) || !shown(control)) continue
        // 寫的人標明只開對話框、而且沒有字的搜尋框 = 按鈕(規格同一列「例外」):照量,只是最少留的是按鈕間距
        const opener = !!rule.opener && control.matches(rule.opener.select) && !control.value
        starts.push({ kind: 'field', opener, item: control.closest(rule.fieldRootSelect) || control })
      }
      for (const title of rule.titleSelect ? document.querySelectorAll(rule.titleSelect) : []) {
        if (chrome(title) || !shown(title)) continue
        starts.push({ kind: 'title', item: title })
      }
      const seenStart = new Set()
      for (const { kind, opener = false, item: start } of starts) {
        if (seenStart.has(start)) continue
        seenStart.add(start)
        const a = start.getBoundingClientRect()
        let child = start
        // 往上找第一個「橫排而且不在欄位外框裡」、而且這一項後面還有東西的父層;一路量到 body,不設層數上限(上限會默默停 = 沒量到當成沒有)
        while (child.parentElement && child.parentElement !== document.body) {
          const row = child.parentElement
          const rcs = getComputedStyle(row)
          const horizontal = (rcs.display === 'flex' || rcs.display === 'inline-flex') && rcs.flexDirection.startsWith('row')
          if (!horizontal || row.closest(rule.fieldRootSelect)) { child = row; continue }
          const rtl = rcs.direction === 'rtl'
          const after = []
          for (let sib = child.nextElementSibling; sib; sib = sib.nextElementSibling) if (shown(sib) && inFlow(sib)) after.push(sib)
          if (!after.length) { child = row; continue }
          let action = null
          for (const sib of after) {
            if (compressible(sib)) break // 後面先接到另一個可壓縮的項目:這一項不是「緊接操作」的那一個,由後面那一項量
            const acts = (sib.matches(rule.actionSelect) ? [sib] : [...sib.querySelectorAll(rule.actionSelect)]).map((el) => [el, shown(el)]).filter(([, r]) => r && r.top < a.bottom && r.bottom > a.top && (rtl ? r.right <= a.right : r.left >= a.left))
            if (!acts.length) continue
            acts.sort(([, p], [, q]) => (rtl ? q.right - p.right : p.left - q.left))
            action = acts[0]
            break
          }
          if (action) {
            const [el, b] = action
            // 浮層 A 家族標頭原生 × 的間距依 SurfaceHeader。只認直屬按鈕，含 tabsSlot 的首列；
            // 內嵌工具列與 B 家族 ChromeHeader 仍依 action-bar。見 header-canonical.spec.md §5。
            const surface = kind === 'field' && el.parentElement === row && el.matches('button[data-dismiss]') && (
              row.matches('[data-slot="surface-header"]') ||
              (row.matches('[data-slot="surface-header"] > div:first-child') && getComputedStyle(row.parentElement).flexDirection === 'column')
            )
            const gap = rtl ? a.left - b.right : b.left - a.right
            const scs = getComputedStyle(start)
            const ecs = getComputedStyle(el)
            // framed:欄位與操作共用一個畫出來的外框 = 這一列四邊都有框線,而欄位外框自己沒有框線(對話輸入列:框畫在外層,欄位是無框的)
            // attached:操作與欄位外框相接(距離 ≤ 0)、兩邊都有框線、相接那一側的圓角都是 0(輸入 + 送出拼成一條的相連組)
            // submits:操作是送出鈕(type=submit),而且送出的就是這個欄位所在的那張表單(對話輸入列 / 邀請列的「送出」「邀請」;
            //   form-validation.spec.md「需要填的欄位只有一個」的寫法 = 表單 + 送出鈕)
            // series / inActionGroup:見上方 seriesOf / inActionGroupOf
            const near = rtl ? [scs.borderTopLeftRadius, scs.borderBottomLeftRadius, ecs.borderTopRightRadius, ecs.borderBottomRightRadius] : [scs.borderTopRightRadius, scs.borderBottomRightRadius, ecs.borderTopLeftRadius, ecs.borderBottomLeftRadius]
            out.push({
              kind,
              field: describe(start, a),
              group: describe(el, b),
              gap,
              surface,
              opener,
              minPx: surface || opener ? tokenPx(row, '--spacing') * (surface ? rule.surface : rule.opener).units : tokenPx(row, rule.token),
              framed: borderedAll(rcs) && !borderedAny(scs),
              attached: gap <= 0.5 && borderedAny(scs) && borderedAny(ecs) && near.every((c) => String(c).trim() === '0px'),
              submits: el.matches('button[type="submit"], input[type="submit"]') && !!el.form && start.closest('form') === el.form,
              series: kind === 'field' && seriesOf(row, el),
              inActionGroup: inActionGroupOf(row),
              row: describe(row, row.getBoundingClientRect()),
            })
          }
          break
        }
      }
    }
  }
  return { refs, tokens, radius, measured }
}

// ── 判定(純函式)───────────────────────────────────────────────────────────────────────────
const TOLERANCE = 0.5
const matchesHeight = (actual, expected) => Math.abs(actual - expected) <= TOLERANCE
const belowMinimum = (actual, expected) => actual < expected - TOLERANCE

// 額外的定向量測只收緊判準。產品仍要交出原始 token 值、完整的量測對象並獨立執行一般量測。
export function matchesGeometryTarget(contract, id, measurement) {
  const rule = contract.rules.find(r => r.id === id)
  if (!isRecord(measurement) || !Number.isFinite(measurement.actual) || !positivePx(measurement.expected)) {
    throw new Error(`${id} 定向量測或 token 無效`)
  }
  const { actual, expected, size } = measurement
  if (rule?.kind === 'compressible-action-gap') return !belowMinimum(actual, expected)
  if (rule?.kind === 'row-height-tier') {
    if (!rule.tiers.some(t => t.size === size)) throw new Error(`${id} 定向列高缺少尺寸`)
  } else if (rule?.kind !== 'box-height-token') throw new Error(`${id} 未支援的定向量測`)
  return matchesHeight(actual, expected)
}
const fmt = (n) => `${n}px`

/**
 * 可壓縮的項目 ↔ 後面第一個操作:一對量到的數字 → 違規與否。
 * 不判的四種(量得到的性質,不在 action-bar.spec.md「搜尋框 / 標題」那一列的範圍):
 *   - 那顆按鈕是欄位自己的動作、不是列裡的操作:framed(共用一個畫出來的外框)、attached(拼成一條的相連組)、
 *     submits(送出的就是這個欄位所在的表單;form-validation.spec.md「需要填的欄位只有一個」);
 *   - series:這一列是「一串」裡的一筆(layoutSpace.spec.md 總原則 ③ 第 3 條),按鈕是移除這一筆的圖示鈕 —— 刪掉的是這一筆,屬「操作它」(同檔 ① tight),不是並列;
 *   - inActionGroup:整對都在不縮、寬度由內容決定的那一組裡(action-bar.spec.md「操作群」列),項目不會被擠窄。
 * 標題沒有外框、不是表單欄位、不成一串,只有 inActionGroup 適用;其餘只看距離。
 * @param {{ kind: 'field'|'title', gap: number, minPx: number, framed?: boolean, attached?: boolean, submits?: boolean, series?: boolean, inActionGroup?: boolean }} m
 * @returns {boolean} true = 違規
 */
export function judgeCompressibleGap(m) {
  if (m.inActionGroup) return false
  if (m.kind === 'field' && (m.framed || m.attached || m.submits || m.series)) return false
  return belowMinimum(m.gap, m.minPx)
}

// 先驗判定用的量值，再套用例外。缺值參與比較會得到 NaN，字串 "false" 也會被當成豁免。
// 尺寸從對照表取得，不固定欄位高或間距。重疊的負間距仍是有效量測。
const positivePx = n => Number.isFinite(n) && n > 0
const radiusFlags = ['surface', 'tooltip', 'clip', 'inherit']
const gapFlags = ['surface', 'opener', 'framed', 'attached', 'submits', 'series', 'inActionGroup']
function measurementProblem(rule, m) {
  if (!isRecord(m)) return '量測物件'
  if (rule.kind === 'radius') {
    if (!Array.isArray(m.corners) || m.corners.length !== 4 || !m.corners.every(nonEmpty)) return 'corners'
    if (!Number.isFinite(m.w) || !Number.isFinite(m.h)) return 'w / h'
    for (const flag of radiusFlags) if (typeof m[flag] !== 'boolean') return flag
  } else if (rule.kind === 'box-height-token') {
    if (!Number.isFinite(m.height) || !positivePx(m.expectedPx)) return 'height / expectedPx'
  } else if (rule.kind === 'row-height-tier') {
    // getAttribute 在無標記的舊元件回 null。整個欄位不見不能把有尺寸的列降為任一檔。
    if (m.size === undefined) return 'data-sidebar-size'
    if (typeof m.multiLine !== 'boolean' || !Number.isFinite(m.height)) return 'multiLine / height'
    if (!Array.isArray(m.allowedPx) || m.allowedPx.length !== rule.tiers.length
      || !rule.tiers.every(t => m.allowedPx.some(a => a?.size === t.size && positivePx(a.px)))) return 'allowedPx'
  } else if (rule.kind === 'compressible-action-gap') {
    if (m.kind !== 'field' && m.kind !== 'title') return 'kind'
    if (!Number.isFinite(m.gap) || !positivePx(m.minPx)) return 'gap / minPx'
    if (!isRecord(m.field) || !isRecord(m.group)) return 'field / group'
    for (const flag of gapFlags) if (typeof m[flag] !== 'boolean') return flag
  }
  return null
}

/**
 * @param {{ refs: string[], tokens: object, radius: object[], measured: object }} result  UI_GEOMETRY_PROBE 的回傳
 * @param {object} contract  validateUiGeometryContract 過的對照表
 * @returns {{ violations: { rule: string, id: string, text: string, spec: string, element: object, expected: string, got: string }[],
 *             counts: Record<string, number>, instrument: string[] }}
 *   id = 違規代號(欠債清單 / 例外清單用):圓角是 radius-r0…r4,其餘 = 對照表那一列的 id;counts = 每一列量到幾個(0 照列,讀者看得到沒量到什麼)
 */
export function judgeUiGeometry(result, contract) {
  const violations = []
  const instrument = []
  const counts = {}
  const radiusRule = contract.rules.find((r) => r.kind === 'radius')
  const reported = new Set()
  const usable = (rule, row, i) => {
    const problem = measurementProblem(rule, row)
    if (!problem) return true
    const key = `${rule.id}:${problem}`
    if (!reported.has(key)) instrument.push(`${rule.id} 第 ${i + 1} 筆量測缺少或無效的 ${problem}`)
    reported.add(key)
    return false
  }
  const radius = Array.isArray(result?.radius) ? result.radius : []
  if (!Array.isArray(result?.radius)) instrument.push(`量具沒有回傳「${radiusRule.id}」這一列`)
  // 參考陰影只用來分「浮層外殼 / 一般元素」:頁面上一個有圓角的元素都沒有時沒有東西要分,不是儀器失效;有圓角卻讀不到 = 分不出來 = 儀器失效
  if ((!Array.isArray(result?.refs) || !result.refs.length) && radius.length) instrument.push('量不到 --elevation-200 的參考陰影(DS 的 token CSS 沒載入?)—— 有圓角的元素分不出是不是浮層外殼')
  if (!isRecord(result?.tokens)) instrument.push('量具沒有回傳 tokens 對照值')
  else {
    for (const [token, px] of Object.entries(result.tokens)) if (!positivePx(px)) instrument.push(`token ${token} 讀不到值(量到 ${px})—— DS 的 token CSS 沒載入?`)
  }
  counts[radiusRule.id] = radius.length
  for (const [i, el] of radius.entries()) {
    if (!usable(radiusRule, el, i)) continue
    const v = judgeRadius(el, contract.radiusScale)
    if (!v) continue
    violations.push({ rule: radiusRule.id, id: `radius-${v.rule.toLowerCase()}`, radiusRule: v.rule, text: `${radiusRule.text}:${RADIUS_RULE_TEXT[v.rule]}`, spec: radiusRule.spec, element: el, expected: v.expected, got: v.got })
  }
  for (const rule of contract.rules) {
    if (rule.kind === 'radius') continue
    const rows = result?.measured?.[rule.id]
    if (!Array.isArray(rows)) { instrument.push(`量具沒有回傳「${rule.id}」這一列(量具與對照表版本不一致?)`); continue }
    counts[rule.id] = rows.length
    for (const [i, m] of rows.entries()) {
      if (!usable(rule, m, i)) continue
      if (rule.kind === 'box-height-token') {
        if (!matchesHeight(m.height, m.expectedPx)) violations.push({ rule: rule.id, id: rule.id, text: rule.text, spec: rule.spec, element: m, expected: `${fmt(m.expectedPx)}(${rule.token})`, got: fmt(m.height) })
      } else if (rule.kind === 'row-height-tier') {
        if (m.multiLine) continue
        if (m.size == null) counts[`${rule.id}-unmarked`] = (counts[`${rule.id}-unmarked`] ?? 0) + 1
        const size = m.size ?? m.paddingSize
        const tiers = size == null ? m.allowedPx : m.allowedPx.filter((t) => t.size === size)
        if (tiers.length === 0) {
          instrument.push(`${rule.id} 讀不到列尺寸 data-sidebar-size (${m.size || '缺少記號'})`)
        } else if (!tiers.some((t) => matchesHeight(m.height, t.px))) {
          violations.push({ rule: rule.id, id: rule.id, text: rule.text, spec: rule.spec, element: m, expected: tiers.map((t) => `${t.size} ${fmt(t.px)}`).join(' / '), got: fmt(m.height) })
        }
      } else if (rule.kind === 'compressible-action-gap') {
        if (!judgeCompressibleGap(m)) continue
        const own = m.surface ? rule.surface : m.opener ? rule.opener : null
        const token = own ? `gap-${own.units}` : rule.token
        violations.push({
          rule: rule.id, id: rule.id, text: m.surface ? '浮層標頭的欄位與關閉鈕需保留標頭間距' : m.opener ? '只開對話框的搜尋框跟旁邊的按鈕需保留按鈕間距' : rule.text,
          spec: own ? own.spec : rule.spec, element: m.field, group: m.group,
          expected: `≥ ${fmt(m.minPx)}(${token})`, got: fmt(m.gap),
        })
      }
    }
  }
  return { violations, counts, instrument }
}

/** 一筆違規的一行描述(兩邊的報告共用) */
export function describeUiGeometryViolation(v) {
  const el = v.element
  const who = `<${el.tag}${el.role ? ` role=${el.role}` : ''}> ${el.w}×${el.h}${el.label ? ` 「${el.label}」` : ''}${el.cls ? ` class「${el.cls.slice(0, 100)}」` : ''}`
  const next = v.group ? ` → 後面那一組 <${v.group.tag}>${v.group.label ? ` 「${v.group.label}」` : ''}` : ''
  return `${v.id}:${v.text}:量到 ${v.got},應為 ${v.expected} —— ${who}${next}(規格 ${v.spec})`
}

// 定向量測只加嚴。產品決定哪些畫面必須有哪些對象，DS 決定 token、容差與量法。
// 交給 Playwright evaluate 的函式必須自足，不能依賴模組作用域。
export function sampleTargets({ contract, targets }) {
  const rules = {
    headers: 'chrome-header-height',
    controls: 'chrome-header-control-height',
    rows: 'sidebar-row-height',
    toolbars: 'compressible-action-gap',
  }
  const shape = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
    && Reflect.ownKeys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k))
  if (!shape(targets, Object.keys(rules))) throw new Error('定向量測需要四組 DOM 對象')
  const shown = el => {
    const r = el.getBoundingClientRect()
    return r.width >= 1 && r.height >= 1 && !el.closest('[aria-hidden="true"], [inert], [hidden]')
      && (!el.checkVisibility || el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
  }
  const identify = el => {
    if (!(el instanceof Element) || !el.isConnected || el.getRootNode() !== document || !shown(el)) {
      throw new Error('定向量測對象不可見、已移除或來自其他文件')
    }
    const path = []
    for (let e = el; e; e = e.parentElement) {
      const index = e.parentElement ? [...e.parentElement.children].indexOf(e) : 0
      path.push(e.localName + '[' + index + ']')
    }
    return path.reverse().join('/')
  }
  const tokenPx = (scope, token) => {
    if (!/^--[a-z0-9-]+$/.test(token)) throw new Error('定向量測的 token 名稱無效')
    const probe = document.createElement('div')
    probe.setAttribute('aria-hidden', 'true')
    probe.style.cssText = 'position:absolute;left:0;top:0;width:0;visibility:hidden;pointer-events:none;padding:0;border:0;min-height:0;max-height:none'
    probe.style.setProperty('height', 'var(' + token + ')', 'important')
    scope.appendChild(probe)
    try { return probe.getBoundingClientRect().height } finally { probe.remove() }
  }
  const headers = new Map()
  const seen = new Set()
  return Object.fromEntries(Object.entries(rules).map(([key, id]) => {
    const rule = contract.rules.find(r => r.id === id)
    if (!rule || !Array.isArray(targets[key])) throw new Error(id + ' 缺少量測規則或對象清單')
    const samples = Array.from(targets[key], t => {
      if (!shape(t, key === 'toolbars' ? ['node', 'scope', 'after'] : ['node', 'scope'])) {
        throw new Error(id + ' 只能傳入規定的 DOM 參照')
      }
      const { node, scope, after } = t
      const path = identify(node)
      const host = identify(scope)
      if (!scope.contains(node) || seen.has(node)) throw new Error(id + ' 重複對象或範圍錯誤')
      seen.add(node)
      let token = rule.token
      let size, next
      let actual = node.getBoundingClientRect().height
      if (key === 'headers') {
        if (headers.has(scope) || scope.matches('body, html') || (node !== scope
          && (!scope.matches('header, [data-slot="chrome-header"]') || node.parentElement !== scope))) {
          throw new Error(id + ' 頁首範圍錯誤')
        }
        headers.set(scope, node)
      } else if (key === 'controls') {
        const row = headers.get(scope)
        if (!row || row === node || !row.contains(node) || !node.matches(rule.select)) throw new Error(id + ' 控件不在指定的頁首列')
      } else if (key === 'rows') {
        if (scope !== node) throw new Error(id + ' 應在該列讀取 token')
        const names = String(node.getAttribute('class') ?? '').match(/--[a-z0-9-]+/g) ?? []
        const tiers = rule.tiers.filter(tier => names.includes(tier.token))
        const declared = node.getAttribute('data-sidebar-size')
        const tier = tiers.length === 1 && (!declared || declared === tiers[0].size) ? tiers[0] : null
        size = tier?.size ?? null
        token = tier?.token
      } else {
        if (node.parentElement !== scope || !Array.isArray(after) || !after.length) throw new Error(id + ' 需要後續同層元素')
        next = Array.from(after, identify)
        const siblings = [...scope.children]
        const visible = siblings.slice(siblings.indexOf(node) + 1).filter(shown)
        if (visible.length !== after.length || visible.some((n, i) => n !== after[i])) {
          throw new Error(id + ' 後續同層元素不完整、重複或順序錯誤')
        }
        actual = Math.min(...after.map(el => el.getBoundingClientRect().left)) - node.getBoundingClientRect().right
      }
      return { path, host, next, token, size, actual, expected: token ? tokenPx(scope, token) : 0, id }
    })
    return [key, samples]
  }))
}

/** 用安裝包的對照表量取 DOM 參照。invalid 是儀器失效，不能套用產品例外。 */
export async function measureUiGeometryTargets(page, targets) {
  if (arguments.length !== 2) throw new Error('定向量測只接受頁面與 DOM 參照')
  const contract = loadUiGeometryContract()
  const samples = await page.evaluate(sampleTargets, { contract, targets })
  for (const group of Object.values(samples)) {
    for (const m of group) {
      if (!m.token || !positivePx(m.expected) || !Number.isFinite(m.actual)) {
        m.invalid = m.id + ' 缺少尺寸或量測值及 token 無效'
        m.ok = false
      } else {
        m.ok = matchesGeometryTarget(contract, m.id, m)
      }
    }
  }
  return samples
}
