// 只重取改到的畫面。每一格記下它實際載入的建置檔，下次這些檔案的內容、流程定義、取景工具、
// 瀏覽器與字型都相同才沿用。檔名雜湊會跟著無關的 story 改變，所以比對內容而不是檔名。
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'

const sha = (...parts) => {
  const hash = createHash('sha256')
  for (const part of parts) hash.update(part).update('\0')
  return hash.digest('hex')
}
const text = /\.(?:m?js|css|html|json|svg)$/
const token = /[\p{L}\p{N}_@.~-]+\.[a-z0-9]{2,5}\b/giu
// Vite 與 Storybook 的檔名是「名稱-8 碼以上雜湊.副檔名」或「名稱.雜湊.副檔名」。
const plain = (name) => name.replace(/[-.][\w-]{8,}(?=(?:\.\w+)+$)/, '')

// 元件說明（__docgenInfo）只供文件頁使用，而且每次建置列出聯集型別的順序都可能不同。
// 內容照樣比對，只忽略順序。
export function steady(body) {
  const mark = '__docgenInfo={'
  let out = ''
  let from = 0
  for (let at; (at = body.indexOf(mark, from)) >= 0; ) {
    let end = at + mark.length
    let quote = ''
    for (let depth = 1; depth && end < body.length; end++) {
      const c = body[end]
      if (c === '\\') end++
      else if (quote) quote = c === quote ? '' : quote
      else if (c === '"' || c === "'" || c === '`') quote = c
      else if (c === '{') depth++
      else if (c === '}') depth--
    }
    out += body.slice(from, at) + mark + body.slice(at + mark.length, end).split(/[\s,|{}[\]<>'"`]+/).sort().join()
    from = end
  }
  return out + body.slice(from)
}

/** 讀一次靜態站的檔案清單。內容在第一次用到時才讀。 */
export async function openBuild(root) {
  const paths = (await readdir(root, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(root.length + 1).replaceAll('\\', '/'))
    .filter((path) => !/^(?:ui-flow|\.ui-flow-write)\//.test(path))
  const named = new Map()
  for (const path of paths) named.set(basename(path), [...(named.get(basename(path)) ?? []), path])
  const known = new Set(paths)
  const files = new Map()
  function file(path) {
    let item = files.get(path)
    if (!item) {
      const bytes = readFileSync(join(root, path))
      const body = text.test(path) ? steady(bytes.toString('utf8')) : undefined
      // 引用依出現順序記下。內容只在這裡掃一次，之後每格只比這份清單，不會佔住同時進行的取景。
      const names = []
      const print = (name) => {
        if (!named.has(name)) return name
        names.push(name)
        return plain(name)
      }
      const shallow = plain(path) + ' ' + sha(body?.replace(token, print) ?? bytes)
      item = { names, refs: new Set(names.flatMap((name) => named.get(name))), shallow }
      files.set(path, item)
    }
    return item
  }
  // 從 iframe.html 沿引用走，只留下這一格載入過的內容。引用沒載入過的檔案只記名稱，
  // 所以別則 story 的內容改變不影響這一格，改成引用另一個檔案則會。
  function key(contents, loose) {
    if (!known.has('iframe.html')) return
    const wanted = new Set(contents)
    const seen = new Set(['iframe.html'])
    for (const path of seen) for (const ref of file(path).refs) if (wanted.has(file(ref).shallow)) seen.add(ref)
    const print = (name) => {
      const loaded = named.get(name).filter((path) => seen.has(path))
      return loaded.length ? loaded.map((path) => file(path).shallow).join() : plain(name)
    }
    const parts = [...seen].map((path) => sha(file(path).shallow, ...file(path).names.map(print)))
    for (const path of loose) {
      if (!known.has(path)) return
      parts.push(path + sha(readFileSync(join(root, path))))
    }
    return { key: sha(...parts.sort()), seen }
  }
  return {
    /** 這一格載入過哪些內容。index.json 列出全部 story，由呼叫端另外比對自己的那一筆。 */
    describe(requested) {
      const paths = [...new Set(requested)].filter((path) => path !== 'index.json')
      if (paths.some((path) => !known.has(path))) return
      const contents = paths.map((path) => file(path).shallow).sort()
      const reached = key(contents, [])
      if (!reached) return
      const loose = paths.filter((path) => !reached.seen.has(path)).sort()
      return { contents, loose, key: key(contents, loose).key }
    },
    matches: (saved) => key(saved.contents, saved.loose)?.key === saved.key,
  }
}

/** 取景結果也取決於瀏覽器、字型和工具本身。 */
export function environment(version) {
  let fonts = ''
  try {
    fonts = execFileSync('fc-list', { encoding: 'utf8' }).split('\n').sort().join('\n')
  } catch {
    // 沒有 fontconfig 的系統以平台區分。
  }
  const tools = ['shots.mjs', 'local-storybook.mjs', 'shot-cache.mjs'].map((name) =>
    readFileSync(new URL(name, import.meta.url)),
  )
  return sha(version, process.platform, process.arch, fonts, ...tools)
}

export function shotCache(folder, build, scope) {
  const place = (story, id) => join(folder, story, id + '.json')
  const seal = (entry) => sha(scope, JSON.stringify(entry))
  return {
    async read(story, id, context) {
      try {
        const { seal: expected, ...entry } = JSON.parse(await readFile(place(story, id), 'utf8'))
        // 外部可改的檔案。內容不符、格式不同或讀不到，一律重新取景。
        if (expected !== seal(entry) || entry.context !== sha(JSON.stringify(context))) return
        if (!build.matches(entry.files)) return
        const { bytes, thumb, anchors, notes, spec } = entry.frame
        return { bytes: Buffer.from(bytes, 'base64'), thumb: Buffer.from(thumb, 'base64'), anchors, notes, spec }
      } catch {
        return
      }
    },
    async write(story, id, context, { bytes, thumb, anchors, notes, spec, requested }) {
      const files = build.describe(requested)
      if (!files) return
      const entry = {
        context: sha(JSON.stringify(context)),
        files,
        frame: { bytes: bytes.toString('base64'), thumb: thumb.toString('base64'), anchors, notes, spec },
      }
      const path = place(story, id)
      await mkdir(join(folder, story), { recursive: true })
      const draft = path + '.' + process.pid + '.tmp'
      await writeFile(draft, JSON.stringify({ ...entry, seal: seal(entry) }))
      await rename(draft, path)
    },
  }
}

/** 同時最多做 size 件，其餘依序等候。 */
export function pool(size) {
  let free = size
  const waiting = []
  return async (work) => {
    if (free) free--
    else await new Promise((resolve) => waiting.push(resolve))
    try {
      return await work()
    } finally {
      if (waiting.length) waiting.shift()()
      else free++
    }
  }
}
