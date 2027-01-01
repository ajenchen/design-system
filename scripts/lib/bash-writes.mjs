// 一段 Bash 指令有沒有改到暫存處以外的檔(BL-338)。只給 agent-token-readback 分花費用(認得出有寫 → 分類量不到,不當成只讀);不是守門,別拿它擋寫檔。
//
// 看的是指令文字,只認得下面列的寫法;不在列的一律算沒寫(= 可能把改庫記成只讀):
//   導向與 tee、cp / mv / install / rsync / ln、rm / touch / mkdir / truncate、dd of=、patch、tar 解開、unzip、curl 存檔、sed / perl 就地改、
//   git commit / apply / am / cherry-pick / revert / mv / merge / rebase、git checkout -- / restore / reset --hard / stash pop / rm、
//   帶 --write / --fix / --apply 的指令、名字以 :generate 結尾的 npm script;包在 bash -c、eval、heredoc 腳本、括號與命令替換裡的也照看。
//   node / python 的行內腳本只認 agent-token-readback bashWritesFiles 那幾種字樣(整段文字都比,不看寫到哪)。
// 認得、但去哪不確定的算有寫:讀不懂的寫法、認不出去哪的 cd、括號對不起來、搬檔與刪檔的對象是沒設定過的變數;git commit 那一類不看在哪個資料夾。
//   例外:導向到沒設定過的變數($S/a.log)算沒寫,核對者存 log 就是這樣寫。
// 一定看不到:前一次工具呼叫寫好的腳本(這裡只有一次呼叫的文字)、別的工具自己寫的檔(npm install、build、沒帶上面那幾個參數的產生器)。
//
// 分工:lexShellCommand(寫入前把關那一支)把單純的一段拆成字詞與導向,遇到括號、heredoc、命令替換一律回「判不出來」;
// 那幾種結構由這裡先拆掉、各自帶著當下的資料夾再往下看。
import { basename, posix } from 'node:path'
import { lexShellCommand } from './provider-hook-output-transport.mjs'

const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh'])
const COPIERS = new Set(['cp', 'mv', 'install', 'rsync', 'ln'])
/** 對每一個列出來的路徑動手的;值 = 後面接一個值的短選項。 */
const TOUCHERS = new Map([['rm', ''], ['touch', 'drt'], ['mkdir', 'm'], ['truncate', 'sr']])
/** 參數只是文字的:寫著 --write 也不是在寫。 */
const READERS = new Set(['echo', 'printf', 'grep', 'egrep', 'fgrep', 'rg', 'git', 'cat', 'test', '['])
/** 後面接的才是真正的指令;中間可能夾選項、變數與時間,所以往後找認得的那一個。 */
const WRAPPERS = new Set(['sudo', 'env', 'xargs', 'timeout', 'nice', 'nohup', 'setsid', 'stdbuf', 'time', 'command', 'exec', 'builtin'])
const KEYWORDS = new Set(['then', 'do', 'else', 'elif', 'if', 'while', 'until', '!', '{', '}'])
const KNOWN = new Set([...SHELLS, ...COPIERS, ...TOUCHERS.keys(), 'dd', 'patch', 'tar', 'unzip', 'curl', 'tee', 'cd', 'pushd', 'popd', 'source', '.', 'eval'])
const WRITE_REDIRECTS = new Set(['>', '>>', '>|', '&>', '&>>', '<>', '>&'])
const SCRATCH = /^\/(?:tmp|dev)(?:\/|$)/
/** 前面只有關鍵字 = 這裡是一個指令的開頭(`if ((a > 3))`、`[[ a > b ]]` 的 > 是比較,不是導向)。 */
const OPENING = /^\s*(?:(?:if|elif|while|until|then|do|else|!)\s+)*$/
/** 代表「不知道是什麼」的字;跟沒設定過的變數走同一條。 */
const UNKNOWN = '$_'

/** 從 open 那個位置的 `(` 找到配對的 `)`(引號裡的不算);沒有 = -1。 */
function closing(source, open) {
  let depth = 0
  for (let i = open; i < source.length; i += 1) {
    const c = source[i]
    if (c === '\\') i += 1
    else if (c === "'") { i = source.indexOf("'", i + 1); if (i < 0) return -1 }
    else if (c === '"') { for (i += 1; i < source.length && source[i] !== '"'; i += 1) if (source[i] === '\\') i += 1 }
    else if (c === '(') depth += 1
    else if (c === ')' && (depth -= 1) === 0) return i
  }
  return -1
}

/**
 * 指令文字 → 依序的步驟(純函式):{ text, sep, next, docs } 一段單純的指令(heredoc 內文另放 docs)、{ sub } 命令替換裡的指令、{ paren } 子 shell 的括號。
 * balanced = 括號對得起來(case 的 `a)` 對不起來)。讀不懂 = null。
 */
function shellSteps(source) {
  const steps = []
  const waiting = []
  let text = ''
  let sep = ';'
  let docs = []
  let depth = 0
  let balanced = true
  const flush = (next) => {
    if (text.trim() || docs.length) steps.push({ text, sep, next, docs })
    text = ''
    docs = []
    sep = next
  }
  /** 命令替換:裡面另外看;外面留一個字。mktemp 給的一定是新的暫存路徑,basename / date 給的一定不帶資料夾。 */
  const substitute = (inner) => { steps.push({ sub: inner }); return /^\s*mktemp\b(?!.*\s(?:-p|--tmpdir))/.test(inner) ? '/tmp/mktemp' : /^\s*(?:basename|date)\b/.test(inner) ? 'name' : UNKNOWN }
  for (let i = 0; i < source.length; i += 1) {
    const c = source[i]
    const two = source.slice(i, i + 2)
    if (c === '\\') { text += source[i + 1] === '\n' ? ' ' : two; i += 1 }
    else if (c === "'") {
      const end = source.indexOf("'", i + 1)
      if (end < 0) return null
      text += source.slice(i, end + 1)
      i = end
    } else if (c === '"') {
      text += c
      for (i += 1; source[i] !== '"'; i += 1) {
        if (i >= source.length) return null
        if (source[i] === '\\') { text += source.slice(i, i + 2); i += 1 }
        else if (source.startsWith('$((', i)) { const end = closing(source, i + 1); if (end < 0) return null; text += '0'; i = end }
        else if (source.startsWith('$(', i)) { const end = closing(source, i + 1); if (end < 0) return null; text += substitute(source.slice(i + 2, end)); i = end }
        else if (source[i] === '`') { const end = source.indexOf('`', i + 1); if (end < 0) return null; text += substitute(source.slice(i + 1, end)); i = end }
        else text += source[i]
      }
      text += '"'
    } else if (source.startsWith('$((', i) || (two === '((' && OPENING.test(text))) {
      const end = closing(source, c === '$' ? i + 1 : i)
      if (end < 0) return null
      text += c === '$' ? '0' : 'true'
      i = end
    } else if (two === '$(' || two === '<(' || two === '>(') {
      const end = closing(source, i + 1)
      if (end < 0) return null
      const word = substitute(source.slice(i + 2, end))
      text += c === '$' ? word : '/dev/fd'
      i = end
    } else if (c === '`') {
      const end = source.indexOf('`', i + 1)
      if (end < 0) return null
      text += substitute(source.slice(i + 1, end))
      i = end
    } else if (two === '${') {
      const end = source.indexOf('}', i)
      if (end < 0) return null
      text += source.slice(i, end + 1)
      i = end
    } else if (two === '[[' && OPENING.test(text)) {
      const end = source.indexOf(']]', i)
      if (end < 0) return null
      text += 'true'
      i = end + 1
    } else if (c === '#' && /(?:^|\s)$/.test(text)) {
      const end = source.indexOf('\n', i)
      i = (end < 0 ? source.length : end) - 1
    } else if (source.startsWith('<<<', i)) { text += '<<<'; i += 2 }
    else if (two === '<<') {
      const head = /^<<(-?)[ \t]*(["']?)([\w.-]+)\2/.exec(source.slice(i))
      if (!head) return null
      waiting.push({ tabs: head[1] === '-', tag: head[3], docs })
      i += head[0].length - 1
    } else if (c === '\n') {
      flush(';')
      for (const { tabs, tag, docs: into } of waiting.splice(0)) {
        const lines = []
        for (;;) {
          if (i + 1 > source.length) return null
          const end = source.indexOf('\n', i + 1)
          const line = source.slice(i + 1, end < 0 ? source.length : end)
          i = end < 0 ? source.length : end
          if ((tabs ? line.replace(/^\t+/, '') : line) === tag) break
          lines.push(line)
        }
        into.push(lines.join('\n'))
      }
    } else if (two === '&&' || two === '||' || two === '|&' || two === ';;') { flush(two === '|&' ? '|' : two === ';;' ? ';' : two); i += 1 }
    else if (two === '&>' || two === '>|' || two === '>&' || two === '<&') { text += two; i += 1 }
    else if (c === '|' || c === ';' || c === '&') flush(c)
    else if (c === '(') {
      // `name()` 是函式定義:內容照順序看
      if (/^\s*(?:function\s+)?[\w-]+\s*$/.test(text) && /^\(\s*\)/.test(source.slice(i))) { text = ''; i = source.indexOf(')', i) } else { flush(';'); steps.push({ paren: '(' }); depth += 1 }
    } else if (c === ')') {
      flush(';')
      steps.push({ paren: ')' })
      depth -= 1
      if (depth < 0) balanced = false
    } else text += c
  }
  if (waiting.length) return null
  flush(';')
  return { steps, balanced: balanced && depth === 0 }
}

/** 讀不懂的那一段(純函式):有導向、搬檔或刪檔的字樣就當成有寫。 */
const suspicious = (source) => /(?<![=<>-])>|\b(?:tee|cp|mv|install|rsync|ln|rm|touch|mkdir|truncate|patch|unzip)\s/.test(source)

/** 選項後面那個值(純函式):`-o x`、`-sSo x`、`--output x`、`--output=x`;沒有這個選項 = undefined。 */
function optionValue(args, short, long) {
  const at = args.findIndex((arg) => new RegExp(`^(?:-\\w*${short}|--${long})$`).test(arg))
  return at >= 0 ? args[at + 1] : args.find((arg) => arg.startsWith(`--${long}=`))?.slice(long.length + 3)
}

/** 這幾支寫到哪(純函式;[] = 這一次沒有寫)。 */
function targetsOf(name, args) {
  if (TOUCHERS.has(name)) {
    const named = args.filter((arg, i) => !arg.startsWith('-') && !(TOUCHERS.get(name) && new RegExp(`^-[${TOUCHERS.get(name)}]$`).test(args[i - 1] ?? '')))
    return named.length ? named : [UNKNOWN] // xargs rm:對象從管線來
  }
  if (name === 'dd') return args.filter((arg) => arg.startsWith('of=')).map((arg) => arg.slice(3))
  if (name === 'patch') return args.includes('--dry-run') ? [] : [optionValue(args, 'd', 'directory') ?? '.']
  if (name === 'tar') return /^-?\w*x/.test(args[0] ?? '') || args.some((arg) => arg === '--extract' || /^-\w*x/.test(arg)) ? [optionValue(args, 'C', 'directory') ?? '.'] : []
  if (name === 'unzip') return args.some((arg) => /^-\w*[lptvZ]/.test(arg)) ? [] : [optionValue(args, 'd', 'directory') ?? '.']
  if (name === 'curl') return [optionValue(args, 'o', 'output') ?? (args.some((arg) => /^-\w*O$|^--remote-name$/.test(arg)) ? '.' : null)].filter((arg) => arg !== null)
  return []
}

/** 動到工作樹檔案、不留下 commit 的 git 指令;在暫存處的副本裡做的不算。 */
const GIT_TREE_WRITE = /\bgit\b((?:\s+-[cC]\s+\S+)*)\s+(?:restore|rm|stash\s+pop|reset\s+(?:\S+\s+)*--hard|checkout\s+(?:\S+\s+)*--)(?=\s|$)/

/** 一段 Bash 指令改到暫存處以外的檔嗎(純函式;只回有沒有,不猜檔名)。 */
export function bashWritesOutsideScratch(command) {
  const scripts = new Map() // 這段指令寫出來的腳本:路徑 → { body, ran }

  /** 路徑 → 絕對路徑;認不出去哪(沒設定過的變數)= null;相對路徑而且不知道現在在哪 = 原字(不是暫存處)。 */
  const placeOf = (word, scope) => {
    const text = word.replace(/^\$(?:\{(\w+)\}|(\w+))/, (whole, a, b) => scope.vars.get(a ?? b) ?? whole)
    if (text.startsWith('$')) return null
    return text.startsWith('/') ? posix.normalize(text) : scope.cwd && !text.startsWith('~') ? posix.resolve(scope.cwd, text) : text
  }
  const outside = (place) => place !== null && !SCRATCH.test(place)

  const runScript = (word, scope) => {
    const place = placeOf(word, scope)
    const found = [...scripts].find(([path]) => path === place) ?? [...scripts].find(([path]) => basename(path) === basename(word))
    if (!found) return false
    found[1].ran = true
    return writes(found[1].body, { cwd: scope.cwd, vars: new Map(scope.vars) })
  }

  /** 一個單純的指令。before = 管線前一段的內容(heredoc 或 echo 的字),餵給沒指定腳本的 shell。 */
  const simple = (name, args, scope, step, before) => {
    const plain = args.filter((arg) => !arg.startsWith('-'))
    if (name === 'cd' || name === 'pushd' || name === 'popd') {
      // 管線與背景裡的 cd 不影響後面
      if (step.sep === '|' || step.next === '|' || step.next === '&') return false
      const place = name !== 'popd' && plain.length && !args.includes('-') ? placeOf(plain[0], scope) : null
      scope.cwd = scope.track && step.sep !== '||' && place?.startsWith('/') ? place : null
      return false
    }
    if (name === 'tee') return plain.some((arg) => outside(placeOf(arg, scope)))
    if (COPIERS.has(name)) {
      const flag = args.findIndex((arg) => /^(?:-\w*t|--target-directory)$/.test(arg))
      const inline = args.map((arg) => /^--target-directory=(.+)$/.exec(arg)?.[1]).find(Boolean)
      const into = inline ?? (flag >= 0 ? args[flag + 1] : plain.length > 1 || name === 'install' ? plain.at(-1) : null)
      // 搬走也是改:mv 看每一個,其餘只看目的地。認不出去哪 = 有寫
      const touched = name === 'mv' && plain.length > 1 ? [...plain, into] : into ? [into] : []
      return touched.some((arg) => { const place = placeOf(arg, scope); return place === null || outside(place) })
    }
    // 認不出去哪 = 有寫
    if (targetsOf(name, args).some((arg) => { const place = placeOf(arg, scope); return place === null || outside(place) })) return true
    if (!READERS.has(name) && args.some((arg) => /^--(?:write|fix|apply)(?:=|$)/.test(arg) || (/^(?:npm|pnpm|yarn)$/.test(name) && /:generate$/.test(arg)))) return true
    if (name === 'eval') return writes(args.join(' '), { cwd: scope.cwd, vars: new Map(scope.vars) })
    if (name === 'source' || name === '.') return plain.length > 0 && runScript(plain[0], scope)
    if (!SHELLS.has(name)) return runScript(name, scope)
    const inline = args.findIndex((arg) => /^-\w*c$/.test(arg))
    if (inline >= 0) {
      const code = args.slice(inline + 1).find((arg) => !arg.startsWith('-'))
      if (code !== undefined && writes(code, { cwd: scope.cwd, vars: new Map(scope.vars) })) return true
    }
    const file = plain.find((arg, i) => !/^-\w*[oO]$/.test(args[args.indexOf(arg, i) - 1] ?? '') && (inline < 0 || args.indexOf(arg) < inline))
    if (file !== undefined) return runScript(file, scope)
    return inline < 0 && [...step.docs, ...(step.sep === '|' ? before : [])].some((body) => writes(body, { cwd: scope.cwd, vars: new Map(scope.vars) }))
  }

  function writes(source, start) {
    const read = shellSteps(source)
    if (!read) return suspicious(source)
    const scope = { ...start, cwd: read.balanced ? start.cwd : null, track: read.balanced && start.track !== false }
    const outer = []
    let before = []
    for (const step of read.steps) {
      if (step.paren === '(') { outer.push({ cwd: scope.cwd, vars: new Map(scope.vars) }); continue }
      if (step.paren === ')') { Object.assign(scope, outer.pop()); continue }
      if (step.sub !== undefined) { if (writes(step.sub, { cwd: scope.cwd, vars: new Map(scope.vars), track: scope.track })) return true; continue }
      if (/\bgit\b(?:\s+-[cC]\s+\S+)*\s+(?:commit|apply|am|cherry-pick|revert|mv|merge|rebase)(?![\w-])/.test(step.text)) return true
      const tree = GIT_TREE_WRITE.exec(step.text)
      if (tree) { const place = placeOf(/-C\s+(\S+)/.exec(tree[1])?.[1].replace(/["']/g, '') ?? '.', scope); if (place === null || outside(place)) return true }
      if (/\b(?:sed|perl)\s+(?:-\S+\s+)*(?:-\w*i|--in-place)\b/.test(step.text)) return true
      const lexed = lexShellCommand(step.text.trim())
      if (!lexed.ok) { if (suspicious(step.text)) return true; continue }
      for (const { words: all, redirects } of lexed.segments) {
        const words = [...all]
        while (KEYWORDS.has(words[0])) words.shift()
        if (['export', 'declare', 'local', 'readonly'].includes(words[0])) words.shift()
        const sets = []
        while (/^\w+=/.test(words[0] ?? '')) sets.push(words.shift())
        if (!words.length) for (const set of sets) {
          const at = set.indexOf('=')
          const place = placeOf(set.slice(at + 1), { ...scope, cwd: null })
          if (place?.startsWith('/')) scope.vars.set(set.slice(0, at), place)
          else scope.vars.delete(set.slice(0, at))
        }
        const files = redirects.filter(({ operator, target }) => WRITE_REDIRECTS.has(operator) && !(operator === '>&' && /^(?:\d+|-)$/.test(target))).map(({ target }) => target)
        if (files.some((file) => outside(placeOf(file, scope)))) return true
        let command = words
        if (WRAPPERS.has(words[0])) { const at = words.findIndex((word, i) => i > 0 && KNOWN.has(basename(word))); command = at < 0 ? words.slice(1 + words.slice(1).findIndex((word) => !/^(?:-|\w+=)/.test(word))) : words.slice(at) }
        const calls = command[0] === 'find' ? command.flatMap((word, i) => (/^-(?:exec|ok)(?:dir)?$/.test(word) ? [command.slice(i + 1, command.findIndex((end, j) => j > i && (end === ';' || end === '+')))] : [])) : command.length ? [command] : []
        for (const [name, ...args] of calls) if (name && simple(/^[./~$]./.test(name) && !SHELLS.has(basename(name)) ? name : basename(name) || name, args, scope, step, before)) return true
        // 寫進暫存檔的內容(heredoc、echo):之後被執行才算數,先記著
        const name = basename(command[0] ?? '')
        const said = ['echo', 'printf'].includes(name) ? [command.slice(1).join('\n')] : []
        for (const file of [...files, ...(name === 'tee' ? command.slice(1).filter((arg) => !arg.startsWith('-')) : [])]) {
          const bodies = [...step.docs, ...said, ...(name === 'tee' && step.sep === '|' ? before : [])]
          if (bodies.length) scripts.set(placeOf(file, scope) ?? file, { body: bodies.join('\n'), ran: false })
        }
        before = [...step.docs, ...said]
      }
    }
    return false
  }

  if (writes(String(command ?? ''), { cwd: null, vars: new Map() })) return true
  // 寫好了、這一段沒執行的 shell 腳本:下一次呼叫才跑,那時看不到內容、也不知道在哪個資料夾跑
  return [...scripts].some(([path, { body, ran }]) => !ran && (/\.(?:ba|z|k)?sh$/.test(path) || /^#!.*\b(?:ba|z|k|da)?sh\b/.test(body)) && writes(body, { cwd: null, vars: new Map() }))
}
