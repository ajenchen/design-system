// UI 幾何對照表 —— 量測與判定的唯一實作(2026-12-19,BL-710)。隨 npm 出貨(tools/),兩邊呼叫同一支:
//   - 產品端:`npm run verify:consumer` 的 `audit:a11y`(scripts/audit-consumer-a11y.mjs)在建置後的頁面、與無障礙稽核同一次開瀏覽器量;
//     腳本從已安裝的 DS 讀這支與 contract.json(node_modules/@qijenchen/design-system/tools/ui-geometry/),判準跟著產品裝的那一版 DS 走。
//   - DS 端:scripts/gates/browser/radius-usage-invariant.mjs 在建置好的 Storybook 每一則 story 量同一份對照表(DS 自己的範例 0 誤擋 = 這一支綠)。
//
// 對照表 contract.json 由 scripts/generators/ui-geometry-contract.mjs 從規格原句與元件 componentMeta 機械產生(--check 在 PR CI 驗沒漂移),
// 不手改。新增一條幾何規格 = 產生器的來源表加一列;只有新的「量法」(kind)才要在這裡加一段量具與判定。
//
// 量的是數字(getBoundingClientRect / getComputedStyle),不比像素;token 的值一律在元素自己的密度脈絡裡當場讀(放一個看不見的量具量
// `var(--token)` 的高),不寫死任何 px。判定是純函式(judgeUiGeometry / judgeRadius),判定表在 scripts/tests/test-audit-consumer-a11y.mjs
// --decision-table(PR CI)。
//
// 量不到不是通過(M37 第八形):token 讀不到值、浮層陰影的參考值讀不到(= DS 的 token CSS 沒載入)→ instrument 欄列出,呼叫端以儀器失效紅。

import { readFileSync } from 'node:fs'

export const UI_GEOMETRY_CONTRACT_URL = new URL('./contract.json', import.meta.url)
export const UI_GEOMETRY_CONTRACT_VERSION = 1
/** 對照表每一列的量法;量具(UI_GEOMETRY_PROBE)與判定(judgeUiGeometry)各有一段 */
export const UI_GEOMETRY_KINDS = Object.freeze(['radius', 'box-height-token', 'row-height-tier', 'field-group-gap'])

// ── 圓角:判定(原 scripts/lib/radius-usage.mjs,2026-11-15;規則只讀 radius.spec.md「四檔」表,由產生器抄進 contract.radiusScale)──
//   R0 不在刻度上:任何一角量到的值不在表上(6px、50%、橢圓雙值…)
//   R1 2px 用在大元素:表上帶「短邊 ≤ Npx」的那一檔,元素短邊 > N
//   R2 浮層外殼的圓角不對:外殼(帶 elevation-200 陰影)應該是「浮層外殼」那一檔;含 role=tooltip 的外殼應該是「Tooltip 外殼」那一檔
//   R3 浮層那一檔用在不是浮層的東西:8px 只給外殼本身,或四角都跟外殼重合的裁切層
export const RADIUS_RULE_TEXT = Object.freeze({
  R0: '量到的圓角不在刻度上(radius.spec.md「四檔」只有表上那幾個值)',
  R1: '只給極小指示的那一檔用在短邊超過門檻的元素',
  R2: '浮層外殼的圓角不是表上指定的那一檔',
  R3: '浮層外殼那一檔用在不是浮層外殼的元素(也不是四角跟外殼重合的裁切層)',
})

/** '4px' → 4;'9999px' → 9999;'0px' → 0;其餘(%、橢圓雙值、calc)→ NaN */
export function cornerPx(value) {
  const m = String(value).trim().match(/^(\d+(?:\.\d+)?)px$/)
  return m ? Number(m[1]) : NaN
}

/**
 * @param {{ corners: string[], w: number, h: number, surface: boolean, tooltip: boolean, clip: boolean, inherit: boolean }} el
 * @param {{ cls: string, px: number, rule: object }[]} scale  parseRadiusScale 的結果(contract.radiusScale)
 * @returns {null | { rule: 'R0'|'R1'|'R2'|'R3', expected: string, got: string }}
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
      if (!Array.isArray(rule.targets) || !rule.targets.length || rule.targets.some((t) => !isRecord(t) || !nonEmpty(t.select))) fail(`${rule.id} 缺 targets[].select`)
    }
    if (rule.kind === 'row-height-tier') {
      if (!nonEmpty(rule.select)) fail(`${rule.id} 缺 select`)
      if (!Array.isArray(rule.tiers) || !rule.tiers.length || rule.tiers.some((t) => !isRecord(t) || !nonEmpty(t.size) || !TOKEN.test(t.token ?? ''))) fail(`${rule.id} 的 tiers 不對`)
      if (!TOKEN.test(rule.minToken ?? '')) fail(`${rule.id} 的 minToken 不對`)
    }
    if (rule.kind === 'field-group-gap') {
      if (!TOKEN.test(rule.token ?? '')) fail(`${rule.id} 的 token 不對`)
      for (const key of ['fieldSelect', 'fieldRootSelect', 'actionSelect']) if (!nonEmpty(rule[key])) fail(`${rule.id} 缺 ${key}`)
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
    h: round(r.height),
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
    for (const n of ['200', '200-hover']) { const p = document.createElement('div'); p.style.boxShadow = `var(--elevation-${n})`; t.appendChild(p) }
    host.appendChild(t)
  }
  document.body.appendChild(host)
  const refs = [...host.querySelectorAll('div > div > div')].map((p) => getComputedStyle(p).boxShadow).filter((v) => v && v !== 'none')
  host.remove()
  const surfaces = new Map()
  const radius = []
  const all = [...document.body.querySelectorAll('*')]
  const rectOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }
  for (const el of all) {
    if (chrome(el)) continue
    const cs = getComputedStyle(el)
    // 記號 lifted-item(沒有樣式)= 帶浮層陰影、卻不是外殼的單一元素(拖影 / 圖表提示 / 跳過連結),照「其餘」判(radius.spec.md「機器判定」欄的意思 → 浮層外殼)
    if (cs.boxShadow && cs.boxShadow !== 'none' && refs.some((r) => cs.boxShadow.includes(r)) && !el.classList.contains('lifted-item')) {
      const r = rectOf(el)
      if (r.w > 0 && r.h > 0 && el.checkVisibility({ visibilityProperty: true })) surfaces.set(el, { r, corners: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius] })
    }
  }
  const near = (a, b) => Math.abs(a - b) <= 1
  for (const el of all) {
    if (chrome(el)) continue
    const cs = getComputedStyle(el)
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
      w: round(r.w),
      h: round(r.h),
      surface: isSurface,
      tooltip: isSurface && (el.getAttribute('role') === 'tooltip' || !!el.querySelector('[role="tooltip"]')),
      clip,
      inherit: /(^|\s)rounded-\[inherit\](\s|$)/.test(cls),
    })
  }

  // ── 其他各列 ──
  const measured = {}
  for (const rule of contract.rules) {
    if (rule.kind === 'radius') continue
    const out = []
    measured[rule.id] = out
    if (rule.kind === 'box-height-token') {
      // 元素(或它指定的那一列)的外框高 = token 的值
      const seen = new Set()
      for (const target of rule.targets) {
        for (const el of document.querySelectorAll(target.select)) {
          if (chrome(el)) continue
          const box = (target.part && el.querySelector(target.part)) || el
          if (seen.has(box)) continue
          seen.add(box)
          const r = shown(box)
          if (!r) continue
          out.push({ ...describe(box, r), height: round(r.height), expectedPx: round(tokenPx(box, rule.token)), target: target.select })
        }
      }
    } else if (rule.kind === 'row-height-tier') {
      // 單行的列:外框高 = 任一尺寸的欄位高(與 --item-row-min-h 取大);多行(有說明、字折行)的列不在這一條,計數另列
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
        out.push({
          ...describe(el, r),
          height: round(r.height),
          multiLine,
          allowedPx: rule.tiers.map((t) => ({ size: t.size, px: round(Math.max(tokenPx(el, t.token), rowMin)) })),
        })
      }
    } else if (rule.kind === 'field-group-gap') {
      // 橫排裡「含輸入欄位的那一項」與緊接在後的操作群:兩者的間距 ≥ token。
      // 操作群 = 包著按鈕 / 連結、本身不是按鈕、裡面沒有欄位的那一組;緊貼在欄位後面的單一個按鈕(送出、前往、刪除這一列)是欄位自己的動作,
      // 不是工具列的操作群,不在這一條(2026-12-19 DS 範例實量:沒有這一條時 39 個單鈕誤擋 —— 對話輸入列、篩選列刪除鈕、搜尋 + 送出相連組)
      const items = new Set()
      for (const control of document.querySelectorAll(rule.fieldSelect)) {
        if (chrome(control) || !shown(control)) continue
        let item = control.closest(rule.fieldRootSelect) || control
        // 從欄位外框往上找第一個「橫排而且不在欄位裡」的父層;路上只穿過單一子項的包裝層
        for (let depth = 0; depth < 6 && item.parentElement && item.parentElement !== document.body; depth++) {
          const row = item.parentElement
          const rcs = getComputedStyle(row)
          const horizontal = (rcs.display === 'flex' || rcs.display === 'inline-flex') && rcs.flexDirection.startsWith('row')
          if (!horizontal || row.closest(rule.fieldRootSelect)) { item = row; continue }
          let next = item.nextElementSibling
          while (next && (!shown(next) || !inFlow(next))) next = next.nextElementSibling
          if (!next) { item = row; continue }
          if (items.has(item)) break
          items.add(item)
          const isGroup = !next.matches(rule.actionSelect) && !!next.querySelector(rule.actionSelect)
            && !next.matches(rule.fieldSelect) && !next.querySelector(rule.fieldSelect) && !next.matches(rule.fieldRootSelect) && !next.querySelector(rule.fieldRootSelect)
          if (!isGroup) break
          const a = item.getBoundingClientRect()
          const b = next.getBoundingClientRect()
          if (!(b.top < a.bottom && b.bottom > a.top)) break // 換行到下一列 = 不是並排
          const rtl = rcs.direction === 'rtl'
          out.push({
            field: describe(item, a),
            group: describe(next, b),
            gap: round(rtl ? a.left - b.right : b.left - a.right),
            minPx: round(tokenPx(row, rule.token)),
          })
          break
        }
      }
    }
  }
  return { refs, tokens, radius, measured }
}

// ── 判定(純函式)───────────────────────────────────────────────────────────────────────────
const TOLERANCE = 0.5
const fmt = (n) => `${Math.round(n * 10) / 10}px`

/**
 * @param {{ refs: string[], tokens: object, radius: object[], measured: object }} result  UI_GEOMETRY_PROBE 的回傳
 * @param {object} contract  validateUiGeometryContract 過的對照表
 * @returns {{ violations: { rule: string, id: string, text: string, spec: string, element: object, expected: string, got: string }[],
 *             counts: Record<string, number>, instrument: string[] }}
 *   id = 違規代號(欠債清單 / 例外清單用):圓角是 radius-r0…r3,其餘 = 對照表那一列的 id;counts = 每一列量到幾個(0 照列,讀者看得到沒量到什麼)
 */
export function judgeUiGeometry(result, contract) {
  const violations = []
  const instrument = []
  const counts = {}
  const radiusRule = contract.rules.find((r) => r.kind === 'radius')
  // 參考陰影只用來分「浮層外殼 / 一般元素」:頁面上一個有圓角的元素都沒有時沒有東西要分,不是儀器失效;有圓角卻讀不到 = 分不出來 = 儀器失效
  if ((!Array.isArray(result?.refs) || !result.refs.length) && (result?.radius ?? []).length) instrument.push('量不到 --elevation-200 的參考陰影(DS 的 token CSS 沒載入?)—— 有圓角的元素分不出是不是浮層外殼')
  for (const [token, px] of Object.entries(result?.tokens ?? {})) if (!(px > 0)) instrument.push(`token ${token} 讀不到值(量到 ${px})—— DS 的 token CSS 沒載入?`)
  counts[radiusRule.id] = (result?.radius ?? []).length
  for (const el of result?.radius ?? []) {
    const v = judgeRadius(el, contract.radiusScale)
    if (!v) continue
    violations.push({ rule: radiusRule.id, id: `radius-${v.rule.toLowerCase()}`, radiusRule: v.rule, text: `${radiusRule.text}:${RADIUS_RULE_TEXT[v.rule]}`, spec: radiusRule.spec, element: el, expected: v.expected, got: v.got })
  }
  for (const rule of contract.rules) {
    if (rule.kind === 'radius') continue
    const rows = result?.measured?.[rule.id]
    if (!Array.isArray(rows)) { instrument.push(`量具沒有回傳「${rule.id}」這一列(量具與對照表版本不一致?)`); continue }
    counts[rule.id] = rows.length
    for (const m of rows) {
      if (rule.kind === 'box-height-token') {
        if (Math.abs(m.height - m.expectedPx) > TOLERANCE) violations.push({ rule: rule.id, id: rule.id, text: rule.text, spec: rule.spec, element: m, expected: `${fmt(m.expectedPx)}(${rule.token})`, got: fmt(m.height) })
      } else if (rule.kind === 'row-height-tier') {
        if (m.multiLine) continue
        if (!m.allowedPx.some((t) => Math.abs(m.height - t.px) <= TOLERANCE)) {
          violations.push({ rule: rule.id, id: rule.id, text: rule.text, spec: rule.spec, element: m, expected: m.allowedPx.map((t) => `${t.size} ${fmt(t.px)}`).join(' / '), got: fmt(m.height) })
        }
      } else if (rule.kind === 'field-group-gap') {
        if (m.gap < m.minPx - TOLERANCE) violations.push({ rule: rule.id, id: rule.id, text: rule.text, spec: rule.spec, element: m.field, group: m.group, expected: `≥ ${fmt(m.minPx)}(${rule.token})`, got: fmt(m.gap) })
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
