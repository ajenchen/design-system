// 滑過才出現的操作:頁面裡的量具(一份,兩個呼叫端)
//
// 認列與區塊的規則只住這裡(BL-272 閘的判定依據 row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」第一段;規則說明見
// scripts/gates/browser/hover-reveal-uniform-actions-invariant.mjs 檔頭):頁上每一個 .hover-reveal-collapsed → 它屬於哪一種列(group-hover/<群組>
// 或格內的 hover-reveal-overlay)→ 那一列 → 那一列所在的區塊 → 區塊裡看得見的同類列。
//
// 呼叫端:
//   - scripts/gates/browser/hover-reveal-uniform-actions-invariant.mjs:比每一列滑過出現的操作(control 弄壞第一個區塊做對照組)
//   - scripts/gates/browser/visual-audit.mjs --review-states:檢視頁同機量測的狀態圖(BL-329)。mark = 屬性名 → 每一列掛 mark="r<區塊序>-<列序>",
//     呼叫端逐列用真實指標滑過、拍一張(同一份建置、同一則 story 每次掛的序號相同;改前改後兩份建置照序號配對)
//
// 這是 page.evaluate 的函式本體:不准引用模組裡的其他東西(Playwright 只送函式原始碼進頁面)。

/** 頁面裡跑:收集每個有滑過才出現操作的區塊;control = { mode: 'remove' | 'remove-then-disable' } 時先弄壞第一個區塊再收;mark = 屬性名時每一列掛序號。 */
export const HOVER_REVEAL_PROBE = ({ control, mark = null }) => {
  const ROW_SEL = { 'menu-item': '.group\\/menu-item', 'tree-item': '.group\\/tree-item', row: '.group\\/row', 'column-header': '.group\\/column-header', cell: '.group\\/cell' }
  const LIST_SEL = 'ul,ol,[role="menu"],[role="listbox"],[role="list"],[role="grid"],[role="rowgroup"],[role="table"],table,[role="log"]'
  const ACTION_SEL = 'button,[role="button"],a[href]'
  const groupOf = (el) => {
    const cls = el.getAttribute('class') || ''
    if (/(^|\s)hover-reveal-overlay(\s|$)/.test(cls)) return 'cell'
    const m = cls.match(/group-hover\/([a-z-]+):hover-reveal-expanded/)
    return m && ROW_SEL[m[1]] ? m[1] : null
  }
  const shown = (el) => {
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') return false
    const b = el.getBoundingClientRect()
    return b.width > 0 && b.height > 0
  }
  const regionOf = (group, row) => {
    if (group === 'tree-item') return row.closest('[role="tree"],[role="treegrid"]')
    if (group === 'column-header') return row.closest('[role="row"]') ?? row.parentElement
    if (group === 'cell') return row.closest('[role="grid"],[role="treegrid"],[role="table"],table') ?? row.parentElement
    return row.parentElement?.closest(LIST_SEL) ?? row.parentElement
  }
  const colKey = (cell) => String(Math.round(cell.getBoundingClientRect().left))
  const actionId = (btn) => {
    const svg = btn.matches('svg') ? btn : btn.querySelector('svg')
    const icon = svg ? [...svg.classList].find((c) => c.startsWith('lucide-')) : null
    if (icon) return icon.slice('lucide-'.length)
    const name = (btn.getAttribute('aria-label') || btn.textContent || '').trim().replace(/\s+/g, ' ')
    return name ? `「${name.slice(0, 20)}」` : '(無名鈕)'
  }
  const ownRow = (el, group) => el.closest(ROW_SEL[group])
  const isDisabled = (row) => {
    if (row.matches('[aria-disabled="true"],[data-disabled]:not([data-disabled="false"])')) return true
    const primary = row.querySelector(ACTION_SEL)
    return Boolean(primary && ownRow(primary, 'menu-item') !== null && primary.closest('.hover-reveal-collapsed') === null
      && (primary.matches(':disabled,[aria-disabled="true"]') || primary.hasAttribute('data-disabled')))
  }
  const labelOf = (row) => (row.getAttribute('aria-label') || row.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24) || '(沒有字的列)'

  // 1. 頁上每一顆滑過才出現的東西 → (群組, 列, 區塊)
  const regions = new Map() // key → { group, region, el, colKey?, rows: Map<row, …> }
  const regionKeyOf = new Map()
  let regionSeq = 0
  const unclassified = []
  const describe = (el) => `<${el.tagName.toLowerCase()} class="${(el.getAttribute('class') || '').slice(0, 120)}">`
  for (const el of document.querySelectorAll('.hover-reveal-collapsed')) {
    const group = groupOf(el)
    // 認不出是哪一種列 / 找不到它的列或區塊 = 量具跟元件脫節(新的宿主、改了群組名),不默默略過
    if (!group) { unclassified.push(`認不出群組:${describe(el)}`); continue }
    const row = ownRow(el, group)
    if (!row) { unclassified.push(`[${group}] 找不到列:${describe(el)}`); continue }
    const container = regionOf(group, row)
    if (!container) { unclassified.push(`[${group}] 找不到區塊:${describe(el)}`); continue }
    const ck = group === 'cell' ? colKey(row) : ''
    let byCol = regionKeyOf.get(container)
    if (!byCol) { byCol = new Map(); regionKeyOf.set(container, byCol) }
    let key = byCol.get(`${group}|${ck}`)
    if (!key) {
      key = `r${regionSeq++}`
      byCol.set(`${group}|${ck}`, key)
      const name = container.getAttribute('aria-label') || container.getAttribute('data-sidebar') || container.getAttribute('role') || container.tagName.toLowerCase()
      regions.set(key, { group, container, colKey: ck, name: `${name}${ck ? `(x=${ck} 那一欄)` : ''}` })
    }
  }

  // 2. 每個區塊的同類列(子選單 / 別張表的列不算)
  const peersOf = (reg) => [...reg.container.querySelectorAll(ROW_SEL[reg.group])].filter((row) => {
    if (regionOf(reg.group, row) !== reg.container) return false
    if (reg.group === 'cell' && colKey(row) !== reg.colKey) return false
    return shown(row)
  })

  // 對照組:第一個受判區塊裡第二個沒停用的列,拿掉它滑過才出現的那幾顆(再視模式標停用)
  let controlTarget = null
  if (control && control.mode !== 'none') {
    for (const reg of regions.values()) {
      if (!control.groups.includes(reg.group)) continue
      const live = peersOf(reg).filter((row) => !isDisabled(row))
      const victim = live.find((row, i) => i > 0 && [...row.querySelectorAll('.hover-reveal-collapsed')].some((h) => ownRow(h, reg.group) === row))
      if (!victim) continue
      for (const h of [...victim.querySelectorAll('.hover-reveal-collapsed')]) if (ownRow(h, reg.group) === victim) h.remove()
      if (control.mode === 'remove-then-disable') victim.setAttribute('aria-disabled', 'true')
      controlTarget = { region: reg.name, row: labelOf(victim) }
      break
    }
  }

  const out = []
  let regionIndex = 0
  for (const reg of regions.values()) {
    const ri = regionIndex++
    const rows = peersOf(reg).map((row, j) => {
      const mine = (el) => ownRow(el, reg.group) === row
      const hiddenHosts = [...row.querySelectorAll('.hover-reveal-collapsed')].filter(mine)
      const hover = new Set()
      for (const h of hiddenHosts) {
        const btns = h.matches(ACTION_SEL) ? [h] : [...h.querySelectorAll(ACTION_SEL)]
        for (const b of btns) hover.add(actionId(b))
      }
      const persistent = new Set()
      for (const b of row.querySelectorAll(ACTION_SEL)) {
        if (!mine(b) || b === row || b.closest('.hover-reveal-collapsed')) continue
        persistent.add(actionId(b))
      }
      const got = { label: labelOf(row), disabled: isDisabled(row), hover: [...hover], persistent: [...persistent] }
      // 標記模式(檢視頁同機量測的狀態圖):每一列掛 mark 屬性 = 區塊序-列序,呼叫端用它當唯一選擇器去滑過那一列
      // 列裡包著子層的列(側欄 li 底下展開的子選單):掛在不含子層列的第一個看得見的子元素上 —— 滑過它的中心才是「這一列」,不會落到子層某一列
      if (mark) {
        got.key = `r${ri}-${j}`
        const own = row.querySelector(ROW_SEL[reg.group])
          ? [...row.children].find((c) => shown(c) && !c.matches(ROW_SEL[reg.group]) && !c.querySelector(ROW_SEL[reg.group])) ?? row
          : row
        own.setAttribute(mark, got.key)
      }
      return got
    })
    out.push({ region: reg.name, group: reg.group, rows })
  }
  return { regions: out, controlTarget, unclassified }
}
