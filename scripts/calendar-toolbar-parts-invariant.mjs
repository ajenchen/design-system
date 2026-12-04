#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: Calendar 工具列拆成標準零件之後(BL-137,0.1.0-beta.158;calendar-parts.spec.md「工具列」),不傳 `toolbar` 的預設排法 = 拆之前的長相:
 *         TP1 工具列的直屬子項依序 = 〔nav(上一段 / 今天 / 下一段 三顆鈕)〕〔標題 h2〕〔檢視切換 role=group(views 幾項就幾顆)〕〔新事件鈕〕
 *             〔末端「…」(平常 hidden;2026-12-04 起 Calendar 一律接上)〕—— 前四項是拆零件前 calendar.tsx 工具列 JSX 的逐字形狀(842eb114),寫死在本閘、不從元件讀;
 *         TP2 用公開零件照文件的預設順序組起來(test-only「工具列零件組成預設排法」)與不傳 `toolbar`(「團隊行事曆:週檢視」)同一組資料:
 *             工具列 DOM(去掉每次產生的 id)逐字相同、每個子項的位置與大小相同(±0.5)—— 文件寫的預設排法就是真正的預設;
 *         TP3 幾何:看得見的子項之間 = 8(gap-2),只有標題 → 下一項 = loose(標題列規則,action-bar.spec.md 第七節「搜尋框 / 標題」間距列)、
 *             導覽區三顆鈕之間 = 8、第一顆鈕左緣 = 格子區左緣、最後一顆右緣 = 格子區右緣(標題撐開中間)、工具列高 = sm 控件高(--field-height-sm)。
 *         窄寬(2026-12-04 D14 乙 + BL-183 延伸;calendar.spec.md「工具列」窄寬那條):行事曆根節點寬逐 1px 縮放(兩種密度;同月「2026年7月」與跨月
 *             「2026年7月至2026年8月」兩種標題;標準密度同月另放寬回來一趟),每一格量:
 *         NW1 標題寬 ≥ 下限(值讀 calendar-geometry.ts `CALENDAR_TITLE_MIN_WIDTH_PX`,不讀元件算出來的 min-inline-size —— 量性質本身,M37);
 *         NW2 沒帶 data-overflowing 時列不溢出(最後一個看得見的子項右緣 ≤ 工具列內容右緣)、標題 → 下一項 = loose;
 *         NW3 階梯順序:① 分段 + 新事件 → ② 下拉鈕 + 新事件 → ③ 下拉鈕 + 「…」(新事件收進去)→ ④ 同 ③ + data-overflowing;其他組合(分段還在、新事件先收)= 紅;
 *         NW4 同寬時同月與跨月同一階(按鈕在第幾階只看工具列寬,與標題長短無關);
 *         NW5 縮與放同寬同一階;
 *         NW6 階 = 由實量各零件寬算出的「最早放得下的那一階」(標題以下限計:導覽 + 欄距 + 下限 + loose + 檢視切換 + 欄距 + 新事件或「…」),
 *             差在門檻 ±1.5px 內不判 —— 標題縮到下限才進下一階、進了就該進;
 *         NW8 下拉鈕:名稱以按鈕上看得到的字開頭(Label in Name);點開的單選選單 = views 的順序、目前那一項 aria-checked;
 *         NW9 「…」點開有「新事件」。
 *         NW11 鍵盤焦點來回(2026-12-04 cal2 核對必修 F):焦點在分段選中的那一項 → 縮到下拉鈕(焦點跟到下拉鈕)→ 放回寬變回分段,
 *             焦點落在選中的那一項(role=radio、aria-checked)、有焦點框(:focus-visible + outline)、方向鍵會換到別的項目 ——
 *             不是停在 role=group 的外框(看不到框、方向鍵沒反應、Tab 整組跳過)。
 *   紅: --selftest 逐一造壞(各自點名的格必須紅):改一處預設排法(新事件搬到檢視切換前面)、子項間距改 12、標題不再撐開、
 *       標題下限被壓成 40、檢視切換多出 40 的左外距(hook 量不到)、下拉選單少一項、「…」選單空了;
 *       另以判定表(純函式 judgeNarrow / judgeFocusRoundtrip,拿正式量到的資料改一格)證明 NW3 / NW4 / NW5 / NW11 會紅。
 *       NW11 修前(use-overflow-items.ts 只在焦點「不在」新元素裡才接力)的建置上實跑是紅的(2026-12-04,cal2 報告 (12))。
 *   綠: 全部量到且照規格時 exit 0。開 story 走 lib/launch-browser.mjs openStory(等工具列與格陣出現);開不起來、
 *       縮放範圍沒走到全部四階、零件寬量不到 = 儀器失效(exit 2)。
 *
 * Run: `node scripts/calendar-toolbar-parts-invariant.mjs [--selftest]`(讀 `<cwd>/storybook-static`)
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, StoryRenderInstrumentError } from './lib/launch-browser.mjs'
import { startA11yStaticServer } from './lib/a11y-static-server.mjs'

const SELFTEST = process.argv.includes('--selftest')

const STORY_DEFAULT = 'design-system-components-calendar-展示--team-week-view'
const STORY_COMPOSED = 'design-system-components-calendar-展示--toolbar-parts-default-composition'
/** 產品自己組的工具列(篩選 + 產品自己的「更多」,新增放在「更多」裡、不畫 DS 的「新事件」;沒有檢視切換):只判 NW1 / NW2 / NW10。
 *  2026-12-04 前這一則也放了 DS 的「新事件」,窄時會跟產品的「更多」同時出現兩顆溢出鈕(cal2 核對 N2;calendar.spec.md「工具列」窄寬條「限制」) */
const STORY_PRODUCT = 'design-system-components-calendar-展示--product-composed-toolbar'

/** 拆零件前(842eb114 calendar.tsx 工具列 JSX)的直屬子項形狀:週檢視、四種檢視全開、有「新事件」;最後一項 = 2026-12-04 起的末端「…」(平常 hidden) */
const EXPECTED_SIGNATURE = [
  'NAV[aria-label=行事曆週導覽](BUTTON[aria-label=上一週],BUTTON{今天},BUTTON[aria-label=下一週])',
  'H2',
  'DIV[aria-label=檢視][role=group](BUTTON{日},BUTTON{週},BUTTON{月},BUTTON{議程})',
  'BUTTON{新事件}',
  'BUTTON[aria-label=更多操作][hidden]',
]
const VIEW_NAMES = ['日', '週', '月', '議程']
const CURRENT_VIEW = '週'

/** 標題下限的規格值(唯一住處 calendar-geometry.ts;M37:量「標題寬 ≥ 這個值」,不讀元件算出來的 min-inline-size) */
const GEOMETRY_SRC = join(process.cwd(), 'packages/design-system/src/components/Calendar/calendar-geometry.ts')
const FLOOR = Number(readFileSync(GEOMETRY_SRC, 'utf8').match(/CALENDAR_TITLE_MIN_WIDTH_PX\s*=\s*(\d+)/)?.[1])

/** 縮放範圍:行事曆根節點寬(兩種密度都要走到第四階;沒走到 = 儀器失效) */
const SWEEP_WIDE = 820
const SWEEP_NARROW = 330

const MUTANTS = [
  { name: '改一處預設排法:新事件搬到檢視切換前面', expect: ['TP1', 'TP2'],
    dom: () => { const bar = document.querySelector('[data-calendar-toolbar]'); const create = [...(bar?.children ?? [])].find((el) => el.textContent?.trim() === '新事件'); const group = bar?.querySelector(':scope > [role="group"]'); if (create && group) bar.insertBefore(create, group) } },
  { name: '子項間距改 12', expect: ['TP2', 'TP3-gap'],
    css: '[data-calendar-toolbar] { gap: 12px !important; }' },
  { name: '標題不再撐開(右邊的零件沒有靠右)', expect: ['TP2', 'TP3-edge'],
    css: '[data-calendar-toolbar] > h2 { flex: none !important; }' },
  { name: '標題下限被壓成 40(hook 也以 40 計,按鈕晚收)', expect: ['NW1', 'NW6'], narrow: true,
    css: '[data-calendar-title] { min-inline-size: 40px !important; }' },
  { name: '檢視切換多出 40 的左外距(hook 量不到外距 → 該收沒收)', expect: ['NW2'], narrow: true,
    css: '[data-calendar-toolbar] > [role="group"], [data-calendar-view-menu] { margin-inline-start: 40px !important; }' },
  { name: '拿掉零件的 shrink-0(按鈕可以被擠)', expect: ['NW10'], narrow: true,
    css: '[data-calendar-toolbar] > :not([data-calendar-title]) { flex-shrink: 1 !important; }' },
  { name: '下拉選單少一項', expect: ['NW8'], menus: true,
    menuDom: () => { document.querySelector('[role="menu"] [role="menuitemradio"]')?.remove() } },
  { name: '「…」選單空了', expect: ['NW9'], menus: true,
    moreDom: () => { for (const el of document.querySelectorAll('[role="menu"] [role="menuitem"]')) el.remove() } },
]

// ── 判定(純函式;--selftest 的判定表直接餵它)────────────────────────────────────────────────

/** 一格的階:0 分段 + 新事件 / 1 下拉鈕 + 新事件 / 2 下拉鈕 + 「…」/ 3 同 2 + data-overflowing;其他 = 'invalid' */
export function stageOf(s) {
  if (s.segmented && !s.menu && s.createVisible && !s.moreVisible && !s.overflowing) return 0
  if (s.menu && !s.segmented && s.createVisible && !s.moreVisible && !s.overflowing) return 1
  if (s.menu && !s.segmented && !s.createVisible && s.moreVisible && !s.overflowing) return 2
  if (s.menu && !s.segmented && !s.createVisible && s.moreVisible && s.overflowing) return 3
  return 'invalid'
}

/** 由實量的零件寬算各階需要的寬(標題以下限計);量不到任何一種零件寬 → null */
export function requiredWidths(samples, { floor, loose, gap }) {
  const pick = (key) => samples.find((s) => s[key] > 0)?.[key]
  const nav = pick('navW'); const seg = pick('segW'); const menu = pick('menuW'); const create = pick('createW'); const more = pick('moreW')
  if (![nav, seg, menu, create, more].every((v) => v > 0)) return null
  const head = nav + gap + floor + loose
  return [head + seg + gap + create, head + menu + gap + create, head + menu + gap + more]
}

/**
 * NW11(純函式):m = { before, mid, after, afterArrow },每一個都是當下 document.activeElement 的描述
 * { role, checked, name, inGroup, onMenuButton, focusVisible, outlineStyle, outlineWidth }。
 * 依序:寬時焦點在分段選中的那一項 → 縮到下拉鈕時焦點在下拉鈕 → 放回寬時焦點在選中的那一項且有焦點框 → 方向鍵換到別的項目。
 */
export function judgeFocusRoundtrip(m) {
  const onChecked = (d) => Boolean(d) && d.role === 'radio' && d.checked === 'true' && d.inGroup
  const ring = (d) => Boolean(d) && d.focusVisible && d.outlineStyle !== 'none' && parseFloat(d.outlineWidth) >= 1
  const say = (d) => (d ? `${d.role ?? d.tag}${d.checked ? `[aria-checked=${d.checked}]` : ''}「${d.name}」${d.focusVisible ? ' focus-visible' : ''} outline ${d.outlineStyle} ${d.outlineWidth}` : '(無)')
  const ok = onChecked(m?.before) && Boolean(m?.mid?.onMenuButton) && onChecked(m?.after) && ring(m?.after)
    && Boolean(m?.afterArrow) && m.afterArrow.role === 'radio' && m.afterArrow.inGroup && m.afterArrow.name !== m.after.name
  return { id: 'NW11-focus-roundtrip 分段 → 下拉 → 分段後焦點在選中項、有焦點框、方向鍵會動', ok: Boolean(ok),
    detail: m ? `寬 ${say(m.before)} → 窄 ${say(m.mid)} → 放回 ${say(m.after)} → 按 → ${say(m.afterArrow)}` : '量不到' }
}

/**
 * sweeps: [{ density, title: 'same'|'cross', dir: 'shrink'|'grow', loose, gap, samples: [{ w, contentWidth, titleWidth, titleGap, lastRight, contentRight,
 *   segmented, menu, createVisible, moreVisible, overflowing, navW, segW, menuW, createW, moreW }] }]
 * 回傳 [{ id, ok, detail }];NW4 / NW5 只在對應的另一趟存在時判。
 */
export function judgeNarrow(sweeps, { floor }) {
  const results = []
  const check = (id, ok, detail = '') => results.push({ id, ok: Boolean(ok), detail })
  const byKey = new Map(sweeps.filter((s) => s.kind !== 'product').map((s) => [`${s.density}/${s.title}/${s.dir}`, s]))
  for (const sweep of sweeps) {
    const tag = `${sweep.kind === 'product' ? 'product/' : ''}${sweep.density}/${sweep.title}/${sweep.dir}`
    const bad = (pred) => sweep.samples.filter(pred).map((s) => s.w)
    const show = (ws) => (ws.length ? `寬 ${ws.slice(0, 6).join(', ')}${ws.length > 6 ? ` …共 ${ws.length} 格` : ''}` : '')
    const floorBad = bad((s) => s.titleWidth < floor - 0.5)
    check(`NW1-floor@${tag}`, floorBad.length === 0, floorBad.length ? `標題 < 下限 ${floor}:${show(floorBad)}` : `${sweep.samples.length} 格`)
    const fitBad = bad((s) => !s.overflowing && s.lastRight > s.contentRight + 0.5)
    check(`NW2-fit@${tag}`, fitBad.length === 0, fitBad.length ? `沒帶 data-overflowing 卻溢出:${show(fitBad)}` : '')
    const gapBad = bad((s) => !s.overflowing && (s.titleGap === null || Math.abs(s.titleGap - sweep.loose) > 0.5))
    check(`NW2-gap@${tag}`, gapBad.length === 0, gapBad.length ? `標題 → 下一項 ≠ loose ${sweep.loose}:${show(gapBad)}` : '')
    // NW10:每顆按鈕寬 = 不受擠時的寬(同一顆在整趟裡量到的最大寬)、內容不超出按鈕(scrollWidth ≤ clientWidth)
    const natural = new Map()
    for (const s of sweep.samples) for (const b of s.buttons ?? []) natural.set(b.key, Math.max(natural.get(b.key) ?? 0, b.width))
    const squeezed = []
    for (const s of sweep.samples) for (const b of s.buttons ?? []) if (b.width < natural.get(b.key) - 0.5 || b.sw > b.cw + 0.5) squeezed.push(`${s.w}:${b.key} ${b.width.toFixed(1)}/${natural.get(b.key).toFixed(1)}${b.sw > b.cw + 0.5 ? ` 內容 ${b.sw}>${b.cw}` : ''}`)
    check(`NW10-no-squeeze@${tag}`, squeezed.length === 0 && natural.size > 0, squeezed.length ? `被擠窄:${squeezed.slice(0, 4).join(';')}${squeezed.length > 4 ? ` …共 ${squeezed.length} 次` : ''}` : `${natural.size} 顆按鈕`)
    if (sweep.kind === 'product') continue
    const orderBad = bad((s) => stageOf(s) === 'invalid')
    check(`NW3-order@${tag}`, orderBad.length === 0, orderBad.length ? `階梯順序錯(例:分段還在、新事件先收):${show(orderBad)}` : '')
    const req = requiredWidths(sweep.samples, { floor, loose: sweep.loose, gap: sweep.gap })
    if (req) {
      const expected = (w) => { const k = req.findIndex((r) => r <= w + 0.5); return k === -1 ? 3 : k }
      const stageBad = bad((s) => stageOf(s) !== expected(s.contentWidth) && Math.min(...req.map((r) => Math.abs(r - s.contentWidth))) > 1.5)
      check(`NW6-stage@${tag}`, stageBad.length === 0, `門檻 ${req.map((r) => r.toFixed(1)).join(' / ')}${stageBad.length ? `;階不對:${show(stageBad)}` : ''}`)
    }
    if (sweep.title === 'cross' && sweep.dir === 'shrink') {
      const same = byKey.get(`${sweep.density}/same/shrink`)
      if (same) {
        const stageAt = new Map(same.samples.map((s) => [s.w, stageOf(s)]))
        const diff = bad((s) => stageAt.has(s.w) && stageAt.get(s.w) !== stageOf(s))
        check(`NW4-title@${sweep.density}`, diff.length === 0, diff.length ? `同寬時同月與跨月不同階:${show(diff)}` : '')
      }
    }
    if (sweep.dir === 'grow') {
      const shrink = byKey.get(`${sweep.density}/${sweep.title}/shrink`)
      if (shrink) {
        const stageAt = new Map(shrink.samples.map((s) => [s.w, stageOf(s)]))
        const diff = bad((s) => stageAt.has(s.w) && stageAt.get(s.w) !== stageOf(s))
        check(`NW5-both-ways@${sweep.density}/${sweep.title}`, diff.length === 0, diff.length ? `縮與放同寬不同階:${show(diff)}` : '')
      }
    }
  }
  return results
}

/** 一趟縮放走到的階(儀器:四階都要走到,否則範圍不對 / 量不到) */
export const stagesReached = (samples) => new Set(samples.map(stageOf))

// ── 瀏覽器 ────────────────────────────────────────────────────────────────────────────────

/** 讀工具列:直屬子項的形狀、正規化後的 DOM、每個看得見的子項的位置,與格子區兩緣 */
const readToolbar = () => {
  const bar = document.querySelector('[data-calendar-toolbar]')
  const region = bar?.nextElementSibling
  if (!bar || !region) return null
  const label = (el) => {
    const attrs = ['aria-label', 'role'].filter((a) => el.hasAttribute(a) && !(a === 'role' && el.tagName === 'BUTTON')).map((a) => `[${a}=${el.getAttribute(a)}]`).join('')
    const text = el.tagName === 'BUTTON' && !el.getAttribute('aria-label') ? `{${el.textContent?.trim()}}` : ''
    return `${el.tagName}${attrs}${text}${el.hidden ? '[hidden]' : ''}`
  }
  const signature = [...bar.children].map((child) => {
    if (child.tagName === 'NAV' || child.getAttribute('role') === 'group') {
      const kids = [...child.querySelectorAll('button')].map(label).join(',')
      return `${label(child)}(${kids})`
    }
    return child.tagName === 'H2' ? 'H2' : label(child)
  })
  // 去掉每次掛載都不同的 id 與指向它們的屬性(useId),其餘逐字比
  const html = bar.outerHTML.replace(/\s(id|for|aria-controls|aria-describedby|aria-labelledby)="[^"]*"/g, '')
  const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, width: r.width, height: r.height, tag: el.tagName } }
  const visible = [...bar.children].filter((el) => !el.hidden && getComputedStyle(el).display !== 'none')
  const children = visible.map(rect)
  const navButtons = [...(bar.querySelector(':scope > nav')?.querySelectorAll('button') ?? [])].map(rect)
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;height:var(--field-height-sm);width:var(--layout-space-loose)'
  bar.appendChild(probe)
  const sm = probe.getBoundingClientRect().height
  const loose = probe.getBoundingClientRect().width
  probe.remove()
  return { signature, html, children, navButtons, bar: rect(bar), region: rect(region), sm, loose }
}

/** 在頁面裡逐 1px 縮放行事曆根節點寬、每一格等到工具列靜止再量(整趟在一次 evaluate 裡,不來回) */
const sweepInPage = async ({ from, to }) => {
  const bar = document.querySelector('[data-calendar-toolbar]')
  const root = bar?.parentElement
  if (!bar || !root) return null
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))
  const createBtn = () => [...bar.children].find((el) => el.tagName === 'BUTTON' && el.textContent?.trim() === '新事件')
  const read = () => {
    const cs = getComputedStyle(bar)
    const box = bar.getBoundingClientRect()
    const contentLeft = box.left + parseFloat(cs.paddingLeft)
    const contentRight = box.right - parseFloat(cs.paddingRight)
    const shown = (el) => Boolean(el) && !el.hidden && getComputedStyle(el).display !== 'none'
    const visible = [...bar.children].filter(shown)
    const title = bar.querySelector('[data-calendar-title]')
    const next = visible[visible.indexOf(title) + 1]
    const seg = bar.querySelector(':scope > [role="group"]')
    const menu = bar.querySelector(':scope > [data-calendar-view-menu]')
    const create = createBtn()
    const more = bar.querySelector(':scope > [data-calendar-toolbar-more]')
    const nav = bar.querySelector(':scope > nav')
    const w = (el) => (shown(el) ? el.getBoundingClientRect().width : 0)
    return {
      contentWidth: contentRight - contentLeft,
      contentRight,
      titleText: title?.textContent ?? '',
      titleWidth: title ? title.getBoundingClientRect().width : 0,
      titleGap: title && next ? next.getBoundingClientRect().left - title.getBoundingClientRect().right : null,
      lastRight: Math.max(...visible.map((el) => el.getBoundingClientRect().right)),
      segmented: shown(seg), menu: shown(menu), createVisible: shown(create), moreVisible: shown(more),
      overflowing: bar.hasAttribute('data-overflowing'),
      navW: w(nav), segW: w(seg), menuW: w(menu), createW: w(create), moreW: w(more),
      // NW10:每一顆看得見的按鈕(標題除外;導覽區與分段裡的也算)寬與內容是否超出 —— 整排有沒有溢出是代理(按鈕能被擠時整排永不溢出,M37)
      buttons: [...bar.querySelectorAll('button')].filter((b) => shown(b) && b.closest('[data-calendar-toolbar]') === bar && b.getClientRects().length > 0)
        .map((b) => ({ key: `${b.getAttribute('aria-label') ?? b.textContent?.trim()}${b.hasAttribute('data-calendar-view-menu') ? '#menu' : ''}`, width: b.getBoundingClientRect().width, sw: b.scrollWidth, cw: b.clientWidth })),
    }
  }
  const sig = (s) => [s.segmented, s.menu, s.createVisible, s.moreVisible, s.overflowing, s.titleWidth.toFixed(1), s.lastRight.toFixed(1)].join('|')
  const out = []
  const step = from > to ? -1 : 1
  root.style.flex = 'none'
  for (let w = from; step < 0 ? w >= to : w <= to; w += step) {
    root.style.width = `${w}px`
    await frame(); await frame()
    let prev = sig(read())
    let stable = 0
    for (let i = 0; i < 30 && stable < 2; i++) { await frame(); const now = sig(read()); stable = now === prev ? stable + 1 : 0; prev = now }
    out.push({ w, ...read() })
  }
  const loose = (() => { const p = document.createElement('div'); p.style.cssText = 'position:absolute;width:var(--layout-space-loose)'; bar.appendChild(p); const v = p.getBoundingClientRect().width; p.remove(); return v })()
  const gap = parseFloat(getComputedStyle(bar).columnGap)
  return { samples: out, loose, gap }
}

/** 把行事曆根節點設成某個寬、等工具列靜止(下拉 / 「…」的行為檢查用) */
const setWidthInPage = async (w) => {
  const bar = document.querySelector('[data-calendar-toolbar]')
  const root = bar?.parentElement
  if (!root) return
  root.style.flex = 'none'
  root.style.width = `${w}px`
  for (let i = 0; i < 12; i++) await new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

const near = (a, b) => Math.abs(a - b) <= 0.5

async function main() {
  const STATIC = join(process.cwd(), 'storybook-static')
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const report404 = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
  const storyUrl = (id) => `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`

  async function open(page, id, { density = 'md', mutant = null } = {}) {
    await openStory(page, storyUrl(id), {
      waitFor: id === STORY_PRODUCT
        ? () => !!document.querySelector('[data-calendar-toolbar] [data-calendar-title]') && !!document.querySelector('[role="grid"]')
        : () => !!document.querySelector('[data-calendar-toolbar] [role="group"]') && !!document.querySelector('[role="grid"]'),
      settleFrames: 5, notFound: server.notFound,
      beforeSettle: async (p) => { await p.evaluate((d) => document.documentElement.setAttribute('data-density', d), density) },
    })
    if (mutant?.css) await page.addStyleTag({ content: mutant.css })
    if (mutant?.dom) await page.evaluate(mutant.dom)
    if (mutant) await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  }

  async function measure(page, id, mutant) {
    await open(page, id, { mutant })
    return page.evaluate(readToolbar)
  }

  /** 換到跨月的那一週(7/26–8/1):按「下一週」兩次,等標題出現區間連接字 */
  async function toCrossMonth(page) {
    for (let i = 0; i < 2; i++) await page.getByRole('button', { name: '下一週' }).click()
    await page.waitForFunction(() => /至/.test(document.querySelector('[data-calendar-title]')?.textContent ?? ''), null, { timeout: 5000 })
  }

  async function sweep(page, { density, title, dir, mutant = null, kind = 'default' }) {
    await open(page, kind === 'product' ? STORY_PRODUCT : STORY_DEFAULT, { density, mutant })
    if (title === 'cross') await toCrossMonth(page)
    const [from, to] = dir === 'shrink' ? [SWEEP_WIDE, SWEEP_NARROW] : [SWEEP_NARROW, SWEEP_WIDE]
    const got = await page.evaluate(sweepInPage, { from, to })
    if (!got) throw new StoryRenderInstrumentError({ storyId: STORY_DEFAULT, kind: 'probe', reason: `量不到工具列(${density}/${title}/${dir})` })
    const reached = stagesReached(got.samples)
    if (kind === 'product') {
      // 這一則沒有會收的零件:要走到「標題縮到下限仍放不下 → data-overflowing」那一態,NW1 / NW2 / NW10 才量得到最擠的時候。
      // 對照組不判這一條(同下方預設那一趟的 `&& !mutant`):「拿掉 shrink-0」時按鈕被擠、縮到最窄(SWEEP_NARROW)都不溢出(2026-12-05 實跑)—— 那正是要 NW10 點名的,不是儀器失效
      if (!mutant && !got.samples.some((s) => s.overflowing)) throw new StoryRenderInstrumentError({ storyId: STORY_PRODUCT, kind: 'probe', reason: `縮放 ${from}→${to} 沒走到 data-overflowing 那一態` })
      return { density, title, dir, kind, ...got }
    }
    if (![0, 1, 2, 3].every((k) => reached.has(k)) && !mutant) {
      throw new StoryRenderInstrumentError({ storyId: STORY_DEFAULT, kind: 'probe', reason: `縮放 ${from}→${to} 沒走到全部四階(${density}/${title}/${dir};走到 ${[...reached].join(',')})` })
    }
    const titleSeen = got.samples[0]?.titleText ?? ''
    if ((title === 'cross') !== /至/.test(titleSeen)) throw new StoryRenderInstrumentError({ storyId: STORY_DEFAULT, kind: 'probe', reason: `標題不是要量的那一種(${title}):「${titleSeen}」` })
    return { density, title, dir, ...got }
  }

  /** NW8 / NW9:實量的門檻中間各取一個寬,點開下拉鈕 / 「…」 */
  async function checkMenus(page, req, mutant) {
    const results = []
    const check = (id, ok, detail = '') => results.push({ id, ok: Boolean(ok), detail })
    await open(page, STORY_DEFAULT)
    await page.evaluate(setWidthInPage, Math.floor((req[0] + req[1]) / 2))
    const menuBtn = page.locator('[data-calendar-toolbar] > [data-calendar-view-menu]')
    if (await menuBtn.count() !== 1) { check('NW8-menu 第二階是下拉鈕', false, '量到的第二階寬沒有下拉鈕'); return results }
    const visibleText = (await menuBtn.evaluate((el) => [...el.querySelectorAll('.inline-grid > span')].find((s) => !s.classList.contains('invisible'))?.textContent ?? '')).trim()
    const name = (await menuBtn.getAttribute('aria-label')) ?? ''
    await menuBtn.click()
    await page.waitForSelector('[role="menu"] [role="menuitemradio"]', { timeout: 5000 })
    if (mutant?.menuDom) await page.evaluate(mutant.menuDom)
    const items = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitemradio"]')].map((el) => ({ name: el.textContent?.trim() ?? '', checked: el.getAttribute('aria-checked') })))
    check('NW8-menu 下拉鈕名稱以看得到的字開頭、選單 = views 順序、目前那一項打勾',
      visibleText === CURRENT_VIEW && name.startsWith(visibleText) && JSON.stringify(items.map((i) => i.name)) === JSON.stringify(VIEW_NAMES) && items.filter((i) => i.checked === 'true').map((i) => i.name).join() === CURRENT_VIEW,
      `按鈕字「${visibleText}」名稱「${name}」;選單 ${items.map((i) => `${i.name}${i.checked === 'true' ? '✓' : ''}`).join(' / ')}`)
    await page.keyboard.press('Escape')
    await page.evaluate(setWidthInPage, Math.floor((req[1] + req[2]) / 2))
    const more = page.locator('[data-calendar-toolbar] > [data-calendar-toolbar-more]')
    if (!(await more.isVisible())) { check('NW9-more 「…」裡有新事件', false, '量到的第三階寬沒有出現「…」'); return results }
    await more.click()
    await page.waitForSelector('[role="menu"]', { timeout: 5000 })
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    if (mutant?.moreDom) await page.evaluate(mutant.moreDom)
    const moreItems = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((el) => el.textContent?.trim() ?? ''))
    check('NW9-more 「…」裡有新事件', moreItems.includes('新事件'), `選單 ${moreItems.join(' / ') || '(空)'}`)
    await page.keyboard.press('Escape')
    return results
  }

  /** NW11:鍵盤焦點來回。等「條件成立」而不是固定睡(M32 第四問):每一步最多等 3 秒,等不到就照當下的焦點判 */
  async function measureFocusRoundtrip(page, req) {
    const describe = () => {
      const a = document.activeElement
      if (!a || a === document.body) return { tag: 'BODY', role: null, checked: null, name: '', inGroup: false, onMenuButton: false, focusVisible: false, outlineStyle: 'none', outlineWidth: '0px' }
      const cs = getComputedStyle(a)
      return {
        tag: a.tagName, role: a.getAttribute('role'), checked: a.getAttribute('aria-checked'), name: a.textContent?.trim() ?? '',
        inGroup: Boolean(a.closest('[data-calendar-toolbar] > [role="group"]')) && a.getAttribute('role') !== 'group',
        onMenuButton: Boolean(a.closest('[data-calendar-toolbar] > [data-calendar-view-menu]')),
        focusVisible: a.matches(':focus-visible'), outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth,
      }
    }
    const waitFor = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 3000 }).catch(() => null)
    await open(page, STORY_DEFAULT)
    await page.evaluate(setWidthInPage, SWEEP_WIDE)
    await page.getByRole('button', { name: '下一週' }).focus()
    await page.keyboard.press('Tab')
    await waitFor(() => document.activeElement?.getAttribute('role') === 'radio')
    const before = await page.evaluate(describe)
    await page.evaluate(setWidthInPage, Math.floor((req[0] + req[1]) / 2))
    await waitFor(() => Boolean(document.activeElement?.closest('[data-calendar-view-menu]')))
    const mid = await page.evaluate(describe)
    await page.evaluate(setWidthInPage, SWEEP_WIDE)
    await waitFor(() => document.activeElement?.getAttribute('role') === 'radio')
    const after = await page.evaluate(describe)
    await page.keyboard.press('ArrowRight')
    await waitFor((name) => document.activeElement?.getAttribute('role') === 'radio' && document.activeElement.textContent?.trim() !== name, after.name)
    const afterArrow = await page.evaluate(describe)
    return { before, mid, after, afterArrow }
  }

  async function runOnce(page, mutant) {
    const results = []
    const check = (id, ok, detail = '') => results.push({ id, ok: Boolean(ok), detail })
    let sweeps = []
    if (!mutant || (!mutant.narrow && !mutant.menus)) {
      const def = await measure(page, STORY_DEFAULT, mutant)
      const composed = await measure(page, STORY_COMPOSED, null)
      if (!def || !composed) throw new StoryRenderInstrumentError({ storyId: def ? STORY_COMPOSED : STORY_DEFAULT, kind: 'probe', reason: `量不到工具列或格子區(預設 ${Boolean(def)}、零件組 ${Boolean(composed)})` })
      check('TP1 預設排法 = 拆零件前的形狀(+ 末端「…」)', JSON.stringify(def.signature) === JSON.stringify(EXPECTED_SIGNATURE), `實得 ${def.signature.join(' · ')}`)
      check('TP2 零件組的預設排法 DOM 與不傳 toolbar 逐字相同', def.html === composed.html, def.html === composed.html ? '' : `長度 ${def.html.length} / ${composed.html.length}`)
      const samePlace = def.children.length === composed.children.length && def.children.every((c, i) => ['left', 'right', 'top', 'width', 'height'].every((k) => near(c[k], composed.children[i][k])))
      check('TP2 零件組的每個子項位置與大小相同', samePlace, samePlace ? '' : `預設 ${JSON.stringify(def.children.map((c) => [c.left, c.width]))} / 零件組 ${JSON.stringify(composed.children.map((c) => [c.left, c.width]))}`)
      const gaps = def.children.slice(1).map((c, i) => ({ after: def.children[i].tag, g: c.left - def.children[i].right }))
      const navGaps = def.navButtons.slice(1).map((c, i) => c.left - def.navButtons[i].right)
      check('TP3-gap 子項之間 = 8(標題 → 下一項 = loose)、導覽區三顆鈕之間 = 8',
        gaps.length > 0 && gaps.every(({ after, g }) => near(g, after === 'H2' ? def.loose : 8)) && navGaps.length === 2 && navGaps.every((g) => near(g, 8)),
        `子項 ${gaps.map(({ after, g }) => `${after}→${g.toFixed(2)}`).join(', ')}(loose ${def.loose});導覽 ${navGaps.map((g) => g.toFixed(2)).join(', ')}`)
      const first = def.children[0]
      const last = def.children[def.children.length - 1]
      check('TP3-edge 第一顆左緣 = 格子區左緣、最後一顆右緣 = 格子區右緣', near(first.left, def.region.left) && near(last.right, def.region.right), `左 ${first.left} / ${def.region.left};右 ${last.right} / ${def.region.right}`)
      check('TP3-height 工具列高 = sm 控件高', near(def.bar.height, def.sm), `${def.bar.height} / ${def.sm}`)
    }
    if (!mutant) {
      for (const density of ['md', 'lg']) {
        sweeps.push(await sweep(page, { density, title: 'same', dir: 'shrink' }))
        sweeps.push(await sweep(page, { density, title: 'cross', dir: 'shrink' }))
      }
      sweeps.push(await sweep(page, { density: 'md', title: 'same', dir: 'grow' }))
      sweeps.push(await sweep(page, { density: 'md', title: 'same', dir: 'shrink', kind: 'product' }))
    } else if (mutant.narrow) {
      sweeps.push(await sweep(page, { density: 'md', title: 'same', dir: 'shrink', mutant }))
      if (mutant.expect.includes('NW10')) sweeps.push(await sweep(page, { density: 'md', title: 'same', dir: 'shrink', mutant, kind: 'product' }))
    }
    results.push(...judgeNarrow(sweeps, { floor: FLOOR }))
    if (!mutant || mutant.menus) {
      const base = sweeps.find((s) => s.kind !== 'product' && s.density === 'md' && s.title === 'same' && s.dir === 'shrink') ?? runOnce.baseSweep
      const req = base && requiredWidths(base.samples, { floor: FLOOR, loose: base.loose, gap: base.gap })
      if (!req) throw new StoryRenderInstrumentError({ storyId: STORY_DEFAULT, kind: 'probe', reason: '量不到各階零件寬,無法選下拉 / 「…」的檢查寬' })
      results.push(...await checkMenus(page, req, mutant))
      if (!mutant) {
        runOnce.focusRoundtrip = await measureFocusRoundtrip(page, req)
        results.push(judgeFocusRoundtrip(runOnce.focusRoundtrip))
      }
    }
    if (!mutant) runOnce.baseSweep = sweeps.find((s) => s.kind !== 'product' && s.density === 'md' && s.title === 'same' && s.dir === 'shrink')
    return { results, sweeps }
  }

  /** 判定表:拿正式量到的資料改一格,證明 NW3 / NW4 / NW5 會紅(純函式,不開瀏覽器) */
  function judgeTable(sweeps) {
    const clone = (x) => JSON.parse(JSON.stringify(x))
    const base = sweeps.find((s) => s.kind !== 'product' && s.density === 'md' && s.title === 'same' && s.dir === 'shrink')
    const at = (sweep, stage) => sweep.samples.find((s) => stageOf(s) === stage)
    const rows = []
    {
      const s = clone(base); const x = at(s, 1); Object.assign(x, { segmented: true, menu: false, createVisible: false, moreVisible: true })
      rows.push({ name: '判定表:分段還在、新事件先收', sweeps: [s], expect: 'NW3' })
    }
    {
      const same = clone(base); const cross = clone(base); cross.title = 'cross'
      const x = at(cross, 1); Object.assign(x, { segmented: true, menu: false })
      rows.push({ name: '判定表:同寬時跨月比同月早一階', sweeps: [same, cross], expect: 'NW4' })
    }
    {
      const shrink = clone(base); const grow = clone(base); grow.dir = 'grow'
      const x = at(grow, 2); Object.assign(x, { createVisible: true, moreVisible: false })
      rows.push({ name: '判定表:放寬回來同寬時停在不同階', sweeps: [shrink, grow], expect: 'NW5' })
    }
    const judged = rows.map((row) => {
      const red = judgeNarrow(row.sweeps, { floor: FLOOR }).filter((r) => !r.ok).map((r) => r.id)
      return { name: row.name, expect: [row.expect], caught: red.some((id) => id.startsWith(row.expect)), red }
    })
    {
      // 修前的實況(cal2 核對探針 B2):放回寬時焦點停在 role=group 的外框、沒有焦點框、方向鍵沒反應
      const m = clone(runOnce.focusRoundtrip)
      m.after = { ...m.after, role: 'group', checked: null, name: m.before.name, inGroup: false, focusVisible: false, outlineStyle: 'none', outlineWidth: '0px' }
      m.afterArrow = { ...m.after }
      const r = judgeFocusRoundtrip(m)
      judged.push({ name: '判定表:換回分段後焦點停在外框', expect: ['NW11'], caught: !r.ok, red: r.ok ? [] : [r.id] })
    }
    return judged
  }

  let instrumentFailure = null
  let fail = 0
  let missed = 0
  try {
    if (!(FLOOR > 0)) throw new StoryRenderInstrumentError({ storyId: '(calendar-geometry.ts)', kind: 'probe', reason: '讀不到 CALENDAR_TITLE_MIN_WIDTH_PX' })
    const browser = await launchBrowser()
    try {
      // 沙箱參數(--single-process)下一個 browser 只能開一個 context:整支只開一頁,每一趟換 story 時導覽(注入的樣式 / 監聽隨導覽清掉)
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
      const { results: base, sweeps } = await runOnce(page, null)
      for (const r of base) console.log(`${r.ok ? '✓' : '✗'} ${r.id}${r.detail ? ` | ${r.detail}` : ''}`)
      fail = base.filter((r) => !r.ok).length
      if (SELFTEST) {
        if (fail) console.log(`\n✗ selftest 前提:現行原始碼本身就有 ${fail} 格紅,對照組沒有意義`)
        else {
          for (const mutant of MUTANTS) {
            const { results: res } = await runOnce(page, mutant)
            const red = res.filter((r) => !r.ok).map((r) => r.id)
            const caught = mutant.expect.every((prefix) => red.some((id) => id.startsWith(prefix)))
            console.log(`${caught ? '✓' : '✗'} 對照組「${mutant.name}」${caught ? `點名 ${mutant.expect.join(' / ')}` : `沒有全部點名(應紅 ${mutant.expect.join(' / ')},實紅 ${red.join(' / ') || '無'})`}`)
            if (!caught) missed++
          }
          for (const row of (runOnce.tableRows = judgeTable(sweeps))) {
            console.log(`${row.caught ? '✓' : '✗'} 對照組「${row.name}」${row.caught ? `點名 ${row.expect.join(' / ')}` : `沒有點名(實紅 ${row.red.join(' / ') || '無'})`}`)
            if (!row.caught) missed++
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
  if (SELFTEST) {
    if (fail || missed) { console.log(`\n✗ selftest:${fail ? '現行原始碼有紅格' : `${missed} 個對照組沒被抓到`}`); process.exit(1) }
    console.log(`\n✓ selftest:${MUTANTS.length + (runOnce.tableRows?.length ?? 0)} 個對照組都被指定的格抓到`)
    process.exit(0)
  }
  console.log(fail ? `\n✗ ${fail} 格未通過` : '\n✓ 全部通過')
  if (fail) report404()
  process.exit(fail ? 1 : 0)
}

await main()
