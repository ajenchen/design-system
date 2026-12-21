// Run inside an npm script. Use npm's own JS entry so Windows needs no cmd.exe wrapper.
import { spawn } from 'node:child_process'
import { lstatSync, readdirSync, realpathSync, watch } from 'node:fs'
import { isAbsolute, join, relative, sep } from 'node:path'

const [script, ...roots] = process.argv.slice(2)
const npm = process.env.npm_execpath
const ignored = /(?:^|\/)(?:node_modules|dist|\.git|storybook-static|\.storybook\/ui-flow)(?:\/|$)/
const watchers = new Map()
let timer, child, stopped
let pending = true

function build() {
  if (stopped || !pending || child || timer) return
  pending = false
  console.log('UI Flow 開始建置，npm run ' + script)
  child = spawn(process.execPath, [npm, 'run', script], {
    stdio: 'inherit',
    detached: process.platform !== 'win32',
  })
  child.on('error', (error) => console.error(error.message))
  child.once('close', (code, signal) => {
    child = undefined
    if (stopped) return
    if (code !== 0) console.error('UI Flow 建置失敗（' + (signal || code) + '），繼續等待修改')
    else console.log('UI Flow 已同步，等待修改')
    build()
  })
}

function changed() {
  pending = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    timer = undefined
    build()
  }, 750)
}

function stop(error) {
  stopped = true
  clearTimeout(timer)
  for (const watcher of watchers.values()) watcher.close()
  if (child?.pid) {
    if (process.platform === 'win32') child.kill()
    else {
      try {
        process.kill(-child.pid, 'SIGTERM')
      } catch (e) {
        if (e.code !== 'ESRCH') throw e
      }
    }
  }
  if (error) {
    console.error('UI Flow 監看失敗，' + error.message)
    process.exitCode = 1
  }
}

// Watch directories only. Never descend into symlinks, dependencies or generated assets.
function observe(dir) {
  if (watchers.has(dir)) return
  const watcher = watch(dir, (event, name) => {
    const path = name ? join(dir, name) : dir
    if (ignored.test(path.split(sep).join('/'))) return
    if (event === 'rename') {
      try {
        for (const [key, handle] of watchers) {
          if (key !== path && !key.startsWith(path + sep)) continue
          handle.close()
          watchers.delete(key)
        }
        if (lstatSync(path, { throwIfNoEntry: false })?.isDirectory()) observe(path)
      } catch (error) {
        if (error.code !== 'ENOENT') return stop(error)
      }
    }
    changed()
  })
  watchers.set(dir, watcher)
  watcher.on('error', stop)
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory() && !ignored.test(path.split(sep).join('/'))) observe(path)
  }
}

try {
  if (
    !npm ||
    !script ||
    !/^[\w][\w:.-]*$/.test(script) ||
    !roots.length ||
    script === process.env.npm_lifecycle_event
  )
    throw Error('請用 npm script 執行 watch.mjs <建置指令名稱> <來源目錄...>')
  for (const input of roots) {
    const dir = relative(process.cwd(), realpathSync(input)) || '.'
    if (
      isAbsolute(dir) ||
      dir.split(sep)[0] === '..' ||
      ignored.test(dir.split(sep).join('/')) ||
      !lstatSync(dir).isDirectory()
    )
      throw Error('請指定專案內的來源目錄 ' + input)
    observe(dir)
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => stop())
  build()
} catch (error) {
  stop(error)
}
