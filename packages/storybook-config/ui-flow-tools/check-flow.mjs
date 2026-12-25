import { readFileSync, realpathSync } from 'node:fs'

function requireThat(ok, message) {
  if (!ok) throw new Error(message)
}

const record = value => !!value && typeof value === 'object' && !Array.isArray(value)
const text = value => typeof value === 'string' && value.trim().length > 0
const slug = value => typeof value === 'string' && /^[a-z][a-z0-9-]*$/.test(value)
const named = value => slug(value.role) && text(value.name)

// 只驗量測工具可讀的定位資料。是否唯一、可見且能操作，由 shots.mjs 到來源畫面查證。
function checkTrigger(trigger, source) {
  const where = source + ' 的 trigger'
  requireThat(record(trigger), where + ' 必須指定控制項或按鍵')
  if ('key' in trigger) {
    requireThat(trigger.key === 'Escape' && Object.keys(trigger).length === 1,
      where + ' 目前只支援單獨的 Escape 按鍵')
    return
  }
  requireThat(named(trigger), where + ' 需要 role 與 name')
  for (const key of Object.keys(trigger)) {
    requireThat(['role', 'name', 'scope', 'hoverText', 'visibleText'].includes(key),
      where + ' 不支援 ' + key)
  }
  for (const key of ['hoverText', 'visibleText']) {
    if (key in trigger) requireThat(text(trigger[key]), where + ' 需要有效的 ' + key)
  }
  if ('scope' in trigger) {
    const { scope } = trigger
    const valid = record(scope) && ('heading' in scope
      ? text(scope.heading) && Object.keys(scope).length === 1
      : named(scope) && Object.keys(scope).length === 2)
    requireThat(valid, where + ' 的 scope 請指定 heading 或一組 role 與 name')
  }
}

// 備註綁在元素上，不收座標。元素是否存在、唯一且看得見，由 shots.mjs 到該畫面查證。
function checkNotes(notes, id) {
  requireThat(Array.isArray(notes) && notes.length, `節點 ${id} 的 notes 必須是非空陣列`)
  for (const [i, note] of notes.entries()) {
    const where = `節點 ${id} 的 notes[${i}]`
    requireThat(record(note) && text(note.text) && record(note.target)
      && Object.keys(note).every(key => ['text', 'target'].includes(key)), where + ' 只收 text 與 target')
    for (const [, href] of note.text.matchAll(/\[[^\]\n]+\]\(([^)\s]*)\)/g))
      requireThat(/^(https:\/\/[^\s]+|\?path=\/(story|docs)\/[^\s]+)$/.test(href), where + ` 的連結「${href}」請用 https:// 或同一個 Storybook 的 ?path=/story/、?path=/docs/`)
    const { visibleText, scope, ...rest } = note.target
    if ('visibleText' in note.target) {
      requireThat(text(visibleText) && !Object.keys(rest).length, where + ' 的 target 請擇一使用 visibleText 或 role 與 name')
      checkTrigger({ role: 'text', name: visibleText, ...('scope' in note.target && { scope }) }, where)
    } else {
      requireThat(!('hoverText' in rest || 'key' in rest), where + ' 的 target 不支援按鍵或 hoverText')
      checkTrigger(note.target, where)
    }
  }
}

// 每張畫布只顯示主線裁切後的畫面與其分支尾段。回跳開啟時，兩端必須同時出現。
function checkScenes({ start, nodes, journeys, links }) {
  const scenes = new Map()
  const drawn = new Set()
  for (const j of journeys) {
    if ('branchOf' in j) continue
    const visible = j.path.slice(j.path.indexOf(j.displayFrom ?? start))
    scenes.set(j.id, { path: j.path, frames: new Set(visible) })
    for (const id of visible.slice(1)) drawn.add(id)
  }
  for (const j of journeys) {
    if (!('branchOf' in j)) continue
    const parent = scenes.get(j.branchOf)
    requireThat(parent, '分支必須連到存在的主路徑')
    const first = j.path.findIndex((node, i) => node !== parent.path[i])
    requireThat(first > 0, '分支沒有獨立畫面')
    const root = j.path[first - 1]
    requireThat(parent.frames.has(root) && j.path.indexOf(j.displayFrom ?? start) < first,
      `分支 ${j.id} 的分支點 ${root} 被 displayFrom 隱藏`)
    for (const id of j.path.slice(first)) {
      parent.frames.add(id)
      drawn.add(id)
    }
  }
  const frames = Array.from(scenes.values(), scene => scene.frames)
  for (const [id, node] of Object.entries(nodes)) {
    requireThat(frames.some(scene => scene.has(id)), `displayFrom 隱藏了節點 ${id}`)
    // 每個非起點只有一條重播邊。兩端各在不同畫布可見時，仍可能缺線。
    requireThat(id === start || drawn.has(id), `displayFrom 隱藏了連線 ${node.from} → ${id}`)
  }
  for (const [i, link] of links.entries()) {
    requireThat(frames.some(scene => scene.has(link.from) && scene.has(link.to)),
      `links[${i}] 的 ${link.from} → ${link.to} 必須出現在同一張畫布`)
  }
}

// 圖中只插入單行引號文字。語法、指令、HTML 與實體的特殊字元改用全形。
function label(value) {
  return value.trim().replace(/[\p{Cc}\p{Bidi_Control}\u2028\u2029]+/gu, ' ')
    .replace(/["#%&<>\\`|]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xfee0))
}

// Validate the complete directed edge against the graph before comparing the selected frame.
export function checkRoute(graph, { ufEdge, route }, selected) {
  const tuple = JSON.parse(ufEdge ?? 'null')
  requireThat(Array.isArray(tuple) && tuple.length === 3, '缺少連線識別資料')
  const [from, to, action] = tuple
  const { nodes, links } = graph
  requireThat(slug(from) && slug(to) && Object.hasOwn(nodes, from) && Object.hasOwn(nodes, to) &&
    ((nodes[to].from === from && nodes[to].action === action) ||
      links.some(edge => edge.from === from && edge.to === to && edge.action === action)), '連線與流程不符')
  requireThat(route === from + '-' + to, '連線標記不符')
  requireThat(selected === to, '連線未指向選定結果')
}

export function checkFlow(graph) {
  requireThat(record(graph) && text(graph.title), '流程需要 title')
  const { start, nodes, journeys, links } = graph
  requireThat(record(nodes), 'nodes 必須是以節點代號為鍵的物件')
  const exists = id => slug(id) && Object.hasOwn(nodes, id)
  requireThat(exists(start), 'start 必須指向現有節點')
  requireThat(Array.isArray(journeys) && journeys.length, '至少需要一條 journey')
  requireThat(Array.isArray(links), 'links 必須是陣列，無回跳時請填 []')

  for (const [id, node] of Object.entries(nodes)) {
    requireThat(id !== 'overview', 'overview 保留給畫布')
    requireThat(slug(id), `無效的節點代號「${id}」，請用小寫英文字母開頭，只含小寫英文字母、數字或連字號`)
    requireThat(record(node) && text(node.title) && text(node.detail), `節點 ${id} 需要 title 與 detail`)
    if ('keyboardDemo' in node) requireThat(typeof node.keyboardDemo === 'boolean', `節點 ${id} 的 keyboardDemo 必須是布林值`)
    if ('notes' in node) checkNotes(node.notes, id)
    if (id === start) {
      requireThat(!('from' in node || 'action' in node || 'trigger' in node), `起點 ${id} 不可有 from、action 或 trigger`)
    } else {
      requireThat(exists(node.from) && text(node.action), `節點 ${id} 需要有效的 from 與 action`)
      checkTrigger(node.trigger, `節點 ${id}`)
    }
  }

  // 每個節點只有一個前驅。全部都能沿不重複的路徑從起點抵達，就不會有重播循環。
  const ids = new Map()
  const journeysSeen = new Set()
  const paths = new Set()
  for (const [i, journey] of journeys.entries()) {
    requireThat(record(journey) && slug(journey.id) && text(journey.title) && text(journey.goal),
      `journeys[${i}] 需要有效的 id、title 與 goal`)
    const { id, path } = journey
    requireThat(!journeysSeen.has(id), `旅程 id 重複「${id}」`)
    journeysSeen.add(id)
    requireThat(Array.isArray(path) && path[0] === start, `旅程 ${id} 的 path 必須從 ${start} 開始`)
    requireThat(!('displayFrom' in journey) || path.includes(journey.displayFrom),
      `旅程 ${id} 的 displayFrom 必須在 path 內`)
    requireThat(new Set(path).size === path.length, `旅程 ${id} 有循環，請將回跳放進 links`)
    for (const [index, key] of path.entries()) {
      requireThat(exists(key), `旅程 ${id} 的 path[${index}] 指向無效節點`)
      requireThat(!index || nodes[key].from === path[index - 1], `旅程 ${id} 未依照 ${key} 的 from 重播`)
      if (!ids.has(key)) ids.set(key, `n${ids.size}`)
    }
    const key = path.join('/')
    requireThat(!paths.has(key), `旅程 ${id} 與其他旅程的 path 重複`)
    paths.add(key)
  }
  const missing = Object.keys(nodes).filter(key => !ids.has(key))
  requireThat(!missing.length, `旅程未涵蓋這些節點「${missing.join('、')}」`)

  const lines = ['flowchart LR']
  const edges = new Set()
  // 同一顆按鈕拉出的線只靠文字分辨，寫一樣就不知道差在哪個條件。不同按鈕各有自己的起點，可以寫一樣。
  const reached = new Map()
  function edge(from, to, { action, trigger }, arrow, visible = true) {
    const key = [from, to, action.trim()].join('/')
    requireThat(!edges.has(key), `操作重複「${from} → ${to}，${action}」`)
    edges.add(key)
    const { role, name, scope, hoverText, visibleText, key: pressed } = trigger
    const said = JSON.stringify([from, action.trim(), role, name, scope?.heading, scope?.role, scope?.name, hoverText, visibleText, pressed])
    const other = reached.get(said)
    requireThat(!other, `節點 ${from} 按同一顆按鈕的「${action.trim()}」同時通往 ${other} 與 ${to}，請在 action 寫出差在哪個條件`)
    reached.set(said, to)
    if (visible) lines.push(`  ${ids.get(from)} ${arrow}|"${label(action)}"| ${ids.get(to)}`)
  }
  for (const [key, id] of ids) lines.push(`  ${id}["${label(nodes[key].title)}"]`)
  for (const key of ids.keys()) {
    if (key !== start) edge(nodes[key].from, key, nodes[key], '-->')
  }
  for (const [i, link] of links.entries()) {
    requireThat(record(link) && exists(link.from) && exists(link.to) && text(link.action),
      `links[${i}] 需要有效的 from、to 與 action`)
    checkTrigger(link.trigger, `links[${i}]`)
    // Keep the same optional keyboard paths as the canvas while validating every link.
    edge(link.from, link.to, link, '-.->', !link.trigger.key || nodes[link.from].keyboardDemo === true)
  }
  checkScenes(graph)
  return lines.join('\n')
}

if (import.meta.main ?? (process.argv[1] && import.meta.filename === realpathSync(process.argv[1]))) {
  try {
    const [, , file, flag, extra] = process.argv
    requireThat(file && (flag === undefined || flag === '--mermaid') && extra === undefined,
      '用法：node check-flow.mjs graph.json [--mermaid]')
    const diagram = checkFlow(JSON.parse(readFileSync(file, 'utf8')))
    console.log(flag ? diagram : '流程結構檢查通過')
  } catch (error) {
    const reason = error instanceof SyntaxError ? 'JSON 格式錯誤'
      : error.code ? `無法讀取檔案（${error.code}）` : error.message
    console.error(`流程檢查失敗，${reason}`)
    process.exitCode = 1
  }
}
