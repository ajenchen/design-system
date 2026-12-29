import { createHash } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { lstat, mkdir, readFile, readdir, rename, rm, unlink, writeFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { basename, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { gunzipSync, gzipSync } from 'node:zlib'
import { checkFlow } from './check-flow.mjs'
import { pool } from './shot-cache.mjs'
import { launchBrowser } from './browser.mjs'
import { finishReads, loadedFiles, localPage, storyUrl, waitForStory } from './local-storybook.mjs'

const viewport = { width: 1440, height: 900 }
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const describe = ({ from, to, action }) => from + ' → ' + to + '（' + action + '）'

function recording(id, story, { hits, nodes }) {
  if (!Array.isArray(hits) || !Array.isArray(nodes) || Boolean(hits.length) !== Boolean(nodes.length))
    throw Error('畫面規格與命中位置不完整')
  const valid = (i) => Number.isInteger(i) && i >= 0 && i < nodes.length
  for (const [l, t, r, b, index] of hits) {
    if (
      ![l, t, r, b].every(Number.isFinite) ||
      !valid(index) ||
      l < 0 ||
      t < 0 ||
      l >= r ||
      t >= b ||
      r > viewport.width ||
      b > viewport.height
    )
      throw Error('命中位置超出畫面或找不到對應的規格')
  }
  for (const [i, { host, parent, spec }] of nodes.entries()) {
    if (!valid(host) || (parent !== undefined && (!valid(parent) || parent === i)))
      throw Error('找不到元件或父層的規格')
    const { x, y, width, height } = spec.rect
    if (![x, y, width, height].every(Number.isFinite) || width < 0 || height < 0)
      throw Error('元件的尺寸或位置無效')
    const guides = spec.guides
    if (
      !Array.isArray(guides) ||
      new Set(guides.map((g) => g.side)).size !== guides.length ||
      guides.some(
        (g) =>
          !['left', 'top', 'right', 'bottom'].includes(g.side) ||
          !['peer', 'parent'].includes(g.kind) ||
          ![g.from, g.to, g.at].every(Number.isFinite) ||
          g.from > g.to,
      )
    )
      throw Error(id + ' 的取景缺少有效的四周量距')
  }
  if (!hits.length) console.warn(id, '沒有可選取的元件，檢閱時將載入原型')
  return { v: 1, id, story, ...viewport, hits, nodes }
}

function unpack(bytes) {
  if (!bytes) return
  try {
    return JSON.parse(gunzipSync(bytes))
  } catch {
    // 清單已列出的損毀規格可重新取景修復。不能據此認領其他檔案。
    return
  }
}

// 僅以舊清單、舊版連線或同一則 story 的規格認領產物。不要從副檔名猜測 PNG 屬於哪個流程。
async function inventory(dest, story, ids, checking = false) {
  const files = new Map()
  let entries
  try {
    if (!(await lstat(dest)).isDirectory()) throw Error('請使用專屬的流程目錄')
    entries = new Map((await readdir(dest, { withFileTypes: true })).map((entry) => [entry.name, entry]))
  } catch (error) {
    if (error.code === 'ENOENT') return files
    throw error
  }
  async function read(name) {
    const entry = entries.get(name)
    if (!entry) return
    if (!entry.isFile()) throw Error(name + ' 不是一般檔案')
    const bytes = await readFile(resolve(dest, name))
    files.set(name, bytes)
    return bytes
  }

  const manifest = await read('anchors.json')
  const previous = manifest && JSON.parse(manifest)
  const reject = (name) => {
    throw Error(name + ' 無法確認屬於此流程，請改用空目錄')
  }
  const slug = /^[a-z][a-z0-9-]*$/
  const listed = new Set()
  if (manifest) {
    for (const hashes of [previous?.specs, previous?.images, previous?.thumbs]) {
      if (hashes === undefined) continue
      if (!hashes || typeof hashes !== 'object' || Array.isArray(hashes)) reject('anchors.json')
      for (const [id, hash] of Object.entries(hashes)) {
        if (!slug.test(id)) throw Error('anchors.json 有無效的節點代號')
        if (typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash)) reject('anchors.json')
        listed.add(id)
      }
    }
    // 縮圖必須有對應的原始取景。舊清單只列 PNG，不能認領同名 WebP。
    if (
      previous?.thumbs &&
      !isDeepStrictEqual(Object.keys(previous.thumbs).sort(), Object.keys(previous.images ?? {}).sort())
    )
      reject('anchors.json')
    if (
      previous?.width !== viewport.width ||
      previous.height !== viewport.height ||
      !Array.isArray(previous.edges) ||
      (Object.hasOwn(previous, 'story') && previous.story !== story)
    )
      reject('anchors.json')
    for (const edge of previous.edges) {
      if (!edge || typeof edge.action !== 'string' || !edge.action.trim()) reject('anchors.json')
      for (const id of [edge.from, edge.to]) {
        if (typeof id !== 'string' || !slug.test(id)) throw Error('anchors.json 有無效的節點代號')
        listed.add(id)
      }
    }
  }
  // 舊清單沒有 story，只能在同名目錄認領明列的節點。唯讀檢查可從其他目錄核對舊版。
  const trusted = checking || basename(dest) === story
  const owned = new Set(trusted ? listed : [])
  for (const name of entries.keys()) {
    if (!name.endsWith('.spec.bin')) continue
    const id = name.slice(0, -'.spec.bin'.length)
    if (!slug.test(id)) continue
    const data = unpack(await read(name))
    if (data?.v === 1 && data.id === id && data.story === story) owned.add(id)
    else if (data || !owned.has(id)) reject(name)
  }
  if (manifest && !checking && (!owned.size || [...listed].some((id) => !owned.has(id))))
    reject('anchors.json')
  for (const id of ids) {
    if (!checking && entries.has(id + '.png') && !owned.has(id)) reject(id + '.png')
    owned.add(id)
  }
  for (const id of owned) {
    await read(id + '.png')
    const name = id + '.thumb.webp'
    if (!entries.has(name)) continue
    const hash = previous?.thumbs?.[id]
    if (!hash) reject(name)
    if (digest(await read(name)) !== hash) throw Error(name + ' 與清單雜湊不符，請核對縮圖')
  }
  return files
}

// 全部畫面成功才暫存。鎖住發布階段並重新比對，避免用較早開始的批次蓋掉後來的結果。
async function publish(dest, story, ids, previous, output) {
  const changed = [...output].filter(([name, bytes]) => !previous.get(name)?.equals(bytes))
  const stale = [...previous.keys()].filter((name) => !output.has(name))
  await mkdir(dest, { recursive: true })
  const stage = resolve(dest, '.shots-write')
  await mkdir(stage)
  const backup = resolve(stage, 'previous')
  const applied = []
  let cleanup = true
  try {
    if (!isDeepStrictEqual(previous, await inventory(dest, story, ids)))
      throw Error('取景期間輸出檔已變更，請重新取景')
    await mkdir(backup)
    for (const [name, bytes] of changed) {
      await writeFile(resolve(stage, name), bytes)
      if (previous.has(name)) await writeFile(resolve(backup, name), previous.get(name))
    }
    // 在同一檔案系統逐檔替換，清單最後發布，才移除舊節點。
    for (const [name] of changed) {
      const file = resolve(dest, name)
      await rename(resolve(stage, name), file)
      applied.push(name)
    }
    for (const name of stale) {
      await rename(resolve(dest, name), resolve(backup, name))
      applied.push(name)
    }
  } catch (error) {
    cleanup = false
    for (const name of applied.reverse()) {
      const file = resolve(dest, name)
      if (previous.has(name)) await rename(resolve(backup, name), file)
      else await unlink(file)
    }
    cleanup = true
    throw error
  } finally {
    if (cleanup) await rm(stage, { force: true, recursive: true })
  }
}

// 瀏覽器重播原型，唯一比對及寫入的目錄是 dest。首次建置不要求靜態站已有取景檔。
export async function syncShots({ graph, story, dest, mode, source }, replay) {
  if (mode !== '--write' && mode !== '--check') throw Error('請指定 --write 或 --check')
  checkFlow(graph)
  dest = resolve(dest)
  const ids = Object.keys(graph.nodes)
  const checking = mode === '--check'
  const previous = await inventory(dest, story, ids, checking)
  const prior = previous.has('anchors.json') && JSON.parse(previous.get('anchors.json'))
  if (checking && !prior) throw Error('缺少 anchors.json')
  const record = !checking || Object.hasOwn(prior, 'specs')
  if (checking) {
    const expected = new Set(['anchors.json'])
    for (const id of ids) {
      expected.add(id + '.png')
      if (prior.thumbs) expected.add(id + '.thumb.webp')
      if (record) expected.add(id + '.spec.bin')
    }
    const extra = [...previous.keys()].filter((name) => !expected.has(name))
    const missing = [...expected].filter((name) => !previous.has(name))
    const problems = []
    if (extra.length) problems.push('多餘的取景檔 ' + extra.join('、'))
    if (missing.length) problems.push('缺少的取景檔 ' + missing.join('、'))
    if (problems.length) throw Error(problems.join('\n'))
  }
  const edges = [
    ...Object.entries(graph.nodes)
      .filter(([id]) => id !== graph.start)
      .map(([to, { from, action, trigger }]) => ({ from, to, action, trigger })),
    ...graph.links,
  ]
  const output = new Map()
  const anchors = new Map()
  const notes = new Map()
  // 每格獨立重播。呼叫端決定同時取幾格，這裡只負責收齊並依流程順序回報。
  const failures = new Map()
  async function shoot(id) {
    try {
      const outgoing = edges.filter((edge) => edge.from === id)
      const frame = await replay(id, outgoing, record)
      if (frame.anchors.length !== outgoing.length) throw Error('連線量測不完整')
      outgoing.forEach((edge, index) => anchors.set(edge, frame.anchors[index]))
      const noted = graph.nodes[id].notes?.length ?? 0
      if ((frame.notes?.length ?? 0) !== noted) throw Error('備註量測不完整')
      if (noted) notes.set(id, frame.notes)
      if (checking && !previous.get(id + '.png').equals(frame.bytes)) throw Error('畫面已改變，請檢查差異')
      output.set(id + '.png', frame.bytes)
      // 早期清單和舊版重播工具只提供原圖。已含縮圖的批次不得無聲降級。
      if (prior?.thumbs || (!checking && frame.thumb !== undefined)) {
        const name = id + '.thumb.webp'
        if (!Buffer.isBuffer(frame.thumb) || !frame.thumb.length) throw Error('缺少縮圖')
        if (checking && !previous.get(name).equals(frame.thumb)) throw Error('縮圖已改變，請檢查差異')
        output.set(name, frame.thumb)
      }
      if (record) {
        const name = id + '.spec.bin'
        const data = recording(id, story, frame.spec)
        const bytes = previous.get(name)
        // 雜湊核對交付檔本身。重播比對解壓後的資料，不依賴壓縮器版本。
        if (checking && digest(bytes) !== prior.specs?.[id]) throw Error('畫面規格檔與清單雜湊不符')
        const same = isDeepStrictEqual(unpack(bytes), data)
        if (checking && !same) throw Error('畫面規格或命中位置已改變，請檢查差異')
        output.set(name, same ? bytes : gzipSync(JSON.stringify(data)))
      }
      console.log(
        story + '/' + id,
        frame.reused ? '沿用' : 'OK',
        viewport.width + '×' + viewport.height,
        '操作數',
        outgoing.length,
      )
    } catch (error) {
      failures.set(id, id + ' ' + String(error?.message ?? error).slice(0, 320))
    }
  }
  await Promise.all(ids.map(shoot))
  if (failures.size) throw Error(ids.flatMap((id) => failures.get(id) ?? []).join('\n'))
  if (source && JSON.stringify(graph) !== JSON.stringify(JSON.parse(await readFile(source, 'utf8'))))
    throw Error('取景期間流程已變更，請重新取景')

  // 按 graph 的原始順序輸出，保留 DOMRect 的小數。
  const measured = edges.map((edge) => anchors.get(edge))
  const manifest = { ...viewport, edges: measured }
  if (notes.size) manifest.notes = Object.fromEntries(ids.flatMap((id) => (notes.has(id) ? [[id, notes.get(id)]] : [])))
  // A title or an illustration can change without moving a single trigger.
  if (!checking || Object.hasOwn(prior, 'images'))
    manifest.images = Object.fromEntries(ids.map((id) => [id, digest(output.get(id + '.png'))]))
  if (ids.some((id) => output.has(id + '.thumb.webp'))) {
    if (ids.some((id) => !output.has(id + '.thumb.webp'))) throw Error('縮圖不完整')
    manifest.thumbs = Object.fromEntries(ids.map((id) => [id, digest(output.get(id + '.thumb.webp'))]))
  }
  if (record) manifest.specs = Object.fromEntries(ids.map((id) => [id, digest(output.get(id + '.spec.bin'))]))
  if (checking && !isDeepStrictEqual(manifest, prior)) {
    measured.forEach((edge, i) => {
      if (!isDeepStrictEqual(edge, prior.edges?.[i]))
        console.error(describe(edge), prior.edges?.[i], '→', edge)
    })
    throw Error('anchors.json 已改變，請核對畫面尺寸、連線、觸發位置與規格')
  }
  output.set('anchors.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n'))
  if (!checking && !isDeepStrictEqual(output, previous)) await publish(dest, story, ids, previous, output)
  else if (!isDeepStrictEqual(previous, await inventory(dest, story, ids, checking)))
    throw Error('取景期間輸出檔已變更，請重新取景')
  console.log(story, 'anchors.json OK', measured.length, '條連線')
}

// 延遲載入的內容下載時，畫面不動也沒有動畫。檔案讀完、放上畫面，而且這段時間沒有再讀新的，才算停下來。
async function settle(page) {
  const deadline = performance.now() + 15000
  for (;;) {
    await finishReads(page)
    const files = loadedFiles(page).length
    await still(page)
    if (!(await finishReads(page)) && loadedFiles(page).length === files) return
    if (performance.now() > deadline) throw Error('畫面持續讀取新的檔案，等不到停下來')
  }
}

// 截圖工具只會暫停動畫到截圖結束。先固定無限循環，PNG 和規格才能取到同一幀。
async function still(page) {
  await page.evaluate(async () => {
    const ready = async () => {
      await document.fonts.ready
      // 檔案到了之後，React 會分段畫，或把畫好的內容壓著一小段時間才放上來。兩件都記在它的根上。
      const roots = Array.from(document.querySelectorAll('*')).flatMap((el) =>
        Object.keys(el)
          .filter((key) => key.startsWith('__reactContainer$'))
          .map((key) => el[key]?.stateNode)
          .filter(Boolean),
      )
      for (const [field, none] of [['callbackNode', null], ['timeoutHandle', -1]])
        for (const [root, work] of roots.map((one) => [one, one[field] ?? none]))
          while (work !== none && root[field] === work) await new Promise(requestAnimationFrame)
      let still = 0
      while (still < 2) {
        await new Promise(requestAnimationFrame)
        const moving = []
        for (const animation of document.getAnimations()) {
          if (animation.playState !== 'running' || !animation.playbackRate) continue
          const end = animation.effect?.getComputedTiming().endTime
          if (end === Infinity && animation.timeline instanceof DocumentTimeline) {
            animation.pause()
            animation.currentTime = 0
          } else if (Number.isFinite(end)) moving.push(animation)
        }
        if (!moving.length) still++
        else {
          still = 0
          await Promise.allSettled(moving.map((a) => a.finished))
        }
      }
    }
    let timer
    try {
      await Promise.race([
        ready(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error('字型、轉場或延遲載入的內容沒有完成')), 6000)
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  })
}

// 捲軸在游標離開 0.6 秒後才收起來。停住計時的那一刻若剛好在這段時間裡，捲軸就一直留在圖上，同一格重拍會對不上。
// 過了 1 秒還在的捲軸不會自己收（一直顯示的那種，或游標還停在上面），每次拍都一樣，不用再等。
const barsAtRest = (page) =>
  page
    .waitForFunction(() => !document.querySelector('[data-orientation][data-state="visible"]'), null, { timeout: 1000 })
    .catch((error) => {
      if (error.name !== 'TimeoutError') throw error
    })

const byRole = (root, { role, name }) => root.getByRole(role, { name, exact: true })
const byText = (root, text) => root.getByText(text, { exact: true }).filter({ visible: true })
function within(page, scope) {
  if (!scope) return page
  if (scope.heading)
    return byRole(page, { role: 'heading', name: scope.heading }).locator('xpath=ancestor::header[1]')
  return byRole(page, scope)
}

async function unique(locator, label, hint = '') {
  const count = await locator.count()
  if (count !== 1) throw Error(label + ' 找到 ' + count + ' 個，' + ((!count && hint) || '請確認名稱與範圍'))
  return locator
}

const hoverKey = ({ trigger: t }) => t.hoverText && JSON.stringify([t.hoverText, t.scope])

async function hover(page, { trigger }) {
  const text = byText(within(page, trigger.scope), trigger.hoverText)
  await unique(text, trigger.hoverText)
  await text.hover({ timeout: 5000 })
  await settle(page)
}

// 滑過才出現的控制項一次只看得到一個。先逐一滑過並量好，截圖停在最後一個，與畫布重現的狀態相同。
async function measureHovered(page, outgoing) {
  const sources = new Map()
  for (const edge of outgoing) if (hoverKey(edge)) sources.set(hoverKey(edge), edge)
  const last = [...sources.keys()].at(-1)
  const early = new Map()
  for (const [key, source] of sources) {
    await hover(page, source)
    if (key === last) break
    const edges = outgoing.filter((edge) => hoverKey(edge) === key)
    const anchors = await measure(page, edges)
    edges.forEach((edge, i) => early.set(edge, anchors[i]))
  }
  const visible = outgoing.filter((edge) => !early.has(edge))
  return async () => {
    const anchors = await measure(page, visible)
    return outgoing.map((edge) => early.get(edge) ?? anchors[visible.indexOf(edge)])
  }
}

// 與連線共用同一套可見性檢查。改版後找不到元素就中止，不留下指錯位置的備註。
const visibleBox = (target, label) =>
  target.evaluate((el, label) => {
    const { x, y, width, height } = el.getBoundingClientRect()
    if (!(width > 0 && height > 0) || x < 0 || y < 0 || x + width > innerWidth || y + height > innerHeight)
      throw Error(label + ' 尺寸為零或超出畫面')
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) throw Error(label + ' 看不見')
    const hit = document.elementFromPoint(x + width / 2, y + height / 2)
    if (!el.contains(hit))
      throw Error(label + ' 中心被遮擋，命中 ' + (hit?.outerHTML.slice(0, 110) ?? '畫面外'))
    return { x, y, width, height }
  }, label)

export async function measureNotes(page, notes = []) {
  const result = []
  for (const [i, { target: t }] of notes.entries()) {
    const label = '備註 ' + (i + 1) + ' 的 ' + (t.name ?? t.visibleText)
    const root = within(page, t.scope)
    if (t.scope) await unique(root, label + ' 的 scope')
    const target = t.visibleText ? byText(root, t.visibleText) : byRole(root, t).filter({ visible: true })
    result.push(await visibleBox(await unique(target, label), label))
  }
  return result
}

// 點備註要選到同一個元素。規格裡沒有這個外框時，不能退而選取中心點的子元素。
export function checkNoteSpecs(boxes, spec) {
  for (const [i, box] of boxes.entries())
    if (
      !spec.nodes.some(({ spec: { rect } }) =>
        ['x', 'y', 'width', 'height'].every((key) => Math.abs(rect[key] - box[key]) < 0.5),
      )
    )
      throw Error('備註 ' + (i + 1) + ' 的元素沒有可檢閱的規格')
}

async function measure(page, outgoing) {
  const result = []
  for (const { from, to, action, trigger: t } of outgoing) {
    const edge = { from, to, action }
    if (t.key === 'Escape') {
      result.push({ ...edge, key: t.key })
      continue
    }
    const label = describe(edge) + ' ' + t.name
    const root = within(page, t.scope)
    if (t.scope) await unique(root, label + ' 的 scope')
    const control = await unique(
      byRole(root, t).filter({ visible: true }),
      label,
      t.hoverText
        ? '滑過「' + t.hoverText + '」後仍沒有出現，請確認滑過的位置會顯示它'
        : '畫面上看不到它。若滑過才出現，請在這條連線的 trigger 設定 hoverText',
    )
    if (!(await control.isEnabled())) throw Error(label + ' 無法操作')
    // 有些可排序列的按鈕僅供鍵盤使用。此時必須明確指定同一範圍內可見的列文字。
    const target = t.visibleText ? await unique(byText(root, t.visibleText), label + ' 的文字') : control
    result.push({ ...edge, ...(await visibleBox(target, label)) })
  }
  return result
}

// 從通過穩定性檢查的同一份 PNG 取樣，避免縮小原型視窗造成重排或多拍一幀。
async function thumbnail(page, bytes) {
  const data = await page.evaluate(async (encoded) => {
    const png = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
    const image = await createImageBitmap(new Blob([png], { type: 'image/png' }))
    try {
      const canvas = document.createElement('canvas')
      canvas.width = image.width / 3
      canvas.height = image.height / 3
      const context = canvas.getContext('2d', { willReadFrequently: true })
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/webp', 0.86)
    } finally {
      image.close()
    }
  }, bytes.toString('base64'))
  const prefix = 'data:image/webp;base64,'
  if (!data?.startsWith(prefix)) throw Error('瀏覽器無法產生 WebP 縮圖')
  return Buffer.from(data.slice(prefix.length), 'base64')
}

export async function capture(browser, origin, graph, id, outgoing, record, strict = false) {
  const errors = []
  const page = await localPage(
    browser,
    origin,
    {
      viewport,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      locale: 'zh-TW',
      timezoneId: 'Asia/Taipei',
    },
    errors,
  )
  try {
    const u = new URL(origin)
    u.searchParams.set('viewMode', 'story')
    u.searchParams.set('args', 'node:' + id)
    await page.clock.setFixedTime(new Date('2026-01-15T02:00:00Z'))
    if (record || strict)
      await page.addInitScript(() => {
        window.__ufRecording = true
        // 規格較大的畫面要錄好幾秒。畫面就緒後，之前排定的計時（例如通知自動關閉）不再往下走，
        // 讓截圖和規格停在同一刻。之後才排定的計時照常執行，取景工具自己的逾時不受影響。
        const schedule = window.setTimeout
        // held = 多長（毫秒）以上的計時不再往下走。Infinity 是都照走，0 是全部停住。
        // 先停長的那一步只停當時已經排定的；之後排定的（包括取景工具自己的逾時）照走，到全部停住為止。
        let held = Infinity
        window.__ufHold = (from = 0) => {
          held = from
        }
        window.setTimeout = function (run, delay, ...args) {
          if (held === 0 || typeof run !== 'function') return schedule.call(this, run, delay, ...args)
          const early = held === Infinity
          return schedule.call(this, (...values) => held === 0 || (early && delay >= held) || run(...values), delay, ...args)
        }
      })
    await page.goto(u.href, { waitUntil: 'domcontentloaded', timeout: 30000 })
    // 要留著通知的那一格，重播一就緒就停住 2 秒以上的計時（通知 4 秒自動關閉），不然電腦慢時還沒拍，通知就收走了。
    // 捲軸 0.6 秒的收起計時照走，等它收完才全部停住。
    if (graph.nodes[id].keepToast)
      await page.evaluate((selector) => {
        const watch = new MutationObserver(() => {
          if (!document.querySelector(selector)) return
          watch.disconnect()
          window.__ufHold?.(2000)
        })
        watch.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-flow-ready'] })
        if (document.querySelector(selector)) window.__ufHold?.(2000)
      }, '[data-flow-ready="' + id + '"]')
    const locator = await waitForStory(page, '[data-flow-ready="' + id + '"]', 30000).catch((error) => {
      throw Error('畫面沒有就緒 ' + (errors[0] || error.message))
    })
    // 取景前核對建置時載入的流程，不允許新節點套到舊版重播。相容尚未提供這份資料的版本。
    if (record || strict) {
      const payload = await page.evaluate(() => JSON.stringify(window.__ufDefinition))
      if (strict && payload === undefined) throw Error('原型缺少流程定義，請重新建置 Storybook')
      if (payload !== undefined) {
        const definition = JSON.parse(payload)
        const story = u.searchParams.get('id')
        if (definition?.id !== story || !isDeepStrictEqual(definition.graph, graph))
          throw Error('原型載入的流程與取景來源不同，請重新建置 Storybook')
        if (
          !Array.isArray(definition.actions) ||
          !isDeepStrictEqual([...definition.actions].sort(), Object.keys(graph.nodes).sort())
        )
          throw Error('重播操作與流程節點不一致，請核對 steps')
      }
    }
    await settle(page)
    // 終點記錄操作後保留的內容。通知本身另用互動測試核對，避免取到退場中的一幀。
    const toast = page.locator('[data-sonner-toast]').first()
    if (graph.nodes[id].keepToast) {
      if (!(await toast.isVisible())) throw Error('預期的通知沒有出現')
      await barsAtRest(page)
      await settle(page)
      await page.evaluate(() => window.__ufHold?.())
    } else if (await toast.count()) {
      await toast.waitFor({ state: 'detached', timeout: 18000 })
      await settle(page)
    }
    const triggers = await measureHovered(page, outgoing)
    if (!graph.nodes[id].keyboardDemo) {
      const ring = await page.evaluate(() =>
        Array.from(document.querySelectorAll(':focus-visible, [class*="focus-ring-inset"]')).some((el) => {
          if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false
          return [null, '::before', '::after'].some((pseudo) => {
            const style = getComputedStyle(el, pseudo)
            if (pseudo && ['none', 'normal'].includes(style.content)) return false
            return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
          })
        }),
      )
      if (ring) throw Error('取景出現鍵盤框。請檢查重播動作，示範鍵盤操作時才設定 keyboardDemo')
    }
    const rect = await locator.boundingBox()
    if (
      !rect ||
      !rect.width ||
      !rect.height ||
      rect.x + rect.width <= 0 ||
      rect.y + rect.height <= 0 ||
      rect.x >= viewport.width ||
      rect.y >= viewport.height
    )
      throw Error('焦點不在可見範圍')
    if (errors.length) throw Error(errors[0])
    // 字型替換、捲動或延遲載入可能發生在第一次繪製後。規格前後的畫面和觸發點必須一致。
    const screenshot = () =>
      page.screenshot({
        fullPage: false,
        animations: 'allow',
        caret: 'hide',
        timeout: 15000,
      })
    for (let attempt = 0; attempt < 3; attempt++) {
      const anchors = await triggers()
      const notes = await measureNotes(page, graph.nodes[id].notes)
      const bytes = await screenshot()
      const spec = record ? JSON.parse(await page.evaluate(async () => JSON.stringify(await window.__ufCapture()))) : null
      const same =
        bytes.equals(await screenshot()) && isDeepStrictEqual(anchors, await triggers()) &&
        isDeepStrictEqual(notes, await measureNotes(page, graph.nodes[id].notes))
      if (errors.length) throw Error(errors[0])
      if (graph.nodes[id].keepToast && !(await toast.isVisible())) throw Error('通知在取景期間消失')
      if (!graph.nodes[id].keepToast && (await toast.count())) throw Error('取景期間出現暫時通知')
      if (same) {
        if (spec) checkNoteSpecs(notes, spec)
        const thumb = await thumbnail(page, bytes)
        return { bytes, anchors, notes, spec, thumb, requested: loadedFiles(page) }
      }
      await settle(page)
    }
    throw Error('畫面或觸發位置在量測期間持續改變')
  } finally {
    await page.close()
  }
}

/** 同時取幾格。預設用滿核心，機器較小或與其他工作共用時用 UI_FLOW_WORKERS 調低。 */
export function workers(value = process.env.UI_FLOW_WORKERS) {
  if (value === undefined || value === '') return Math.min(8, availableParallelism())
  if (!/^[1-9]\d?$/.test(value)) throw Error('UI_FLOW_WORKERS 必須是 1 到 99 的整數')
  return Number(value)
}

export function launch() {
  // 關閉局部重繪，避免重播時相鄰圓角邊框的反鋸齒相差一階。
  return launchBrowser({ args: ['--disable-partial-raster'] })
}

async function main([url, source, dest, mode, extra]) {
  if (!dest || extra !== undefined || (mode !== '--write' && mode !== '--check'))
    throw Error('node shots.mjs <iframe.html URL 含 id> <graph.json> <輸出目錄> --write 或 --check')
  const origin = storyUrl(url)
  const graph = JSON.parse(await readFile(source, 'utf8'))
  const story = origin.searchParams.get('id')
  let opening
  const take = pool(workers())
  try {
    await syncShots({ graph, story, dest, mode, source }, (id, outgoing, record) =>
      take(async () => capture(await (opening ??= launch()), origin, graph, id, outgoing, record)),
    )
  } finally {
    await (await opening)?.close()
  }
}

if (import.meta.main ?? (process.argv[1] && import.meta.filename === realpathSync(process.argv[1]))) {
  try {
    await main(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
