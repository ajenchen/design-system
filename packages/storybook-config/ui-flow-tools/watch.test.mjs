import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('./watch.mjs', import.meta.url))

test('監看只接受專案來源目錄及單一 npm 指令名稱', () => {
  for (const args of [['build'], ['build;echo', '.'], ['build', 'node_modules'], ['build', cli]]) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      env: { ...process.env, npm_execpath: cli },
      encoding: 'utf8',
      timeout: 3000,
    })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /監看失敗/)
  }
})

test('先建置，期間的多次修改合為下一輪，失敗後可恢復，忽略產物', { timeout: 20000 }, async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'flow watch-'))
  const file = (name) => join(cwd, name)
  t.after(() => rm(cwd, { recursive: true, force: true }))
  await mkdir(file('src'))
  await mkdir(file('.storybook'))
  // Stand in for npm to control the exact end of the first build.
  await writeFile(
    file('npm.mjs'),
    `
    import { appendFileSync, existsSync } from 'node:fs'
    import { setTimeout as wait } from 'node:timers/promises'
    if (process.argv.slice(2).join(' ') !== 'run build-storybook') throw Error('Unexpected arguments')
    const first = !existsSync('calls')
    appendFileSync('calls', 'x')
    console.log('BUILD')
    if (first) {
      while (!existsSync('finish')) await wait(25)
      process.exitCode = 7
    }
  `,
  )
  const proc = spawn(process.execPath, [cli, 'build-storybook', 'src', '.storybook'], {
    cwd,
    env: { ...process.env, npm_execpath: file('npm.mjs') },
  })
  const done = once(proc, 'close')
  t.after(async () => {
    proc.kill('SIGTERM')
    await done
  })
  let output = ''
  for (const stream of [proc.stdout, proc.stderr]) stream.on('data', (chunk) => (output += chunk))
  const count = (word) => output.split(word).length - 1
  async function until(word, total) {
    for (let i = 0; i < 100 && count(word) < total; i++) await wait(50)
    assert.equal(count(word), total, output)
  }
  await until('BUILD', 1)
  await mkdir(file('src/nested'))
  await writeFile(file('src/nested/one.ts'), 'a')
  await writeFile(file('src/two.ts'), 'b')
  await wait(950)
  assert.equal(count('BUILD'), 1)
  await writeFile(file('finish'), '')
  await until('已同步', 1)
  assert.match(output, /建置失敗（7）/)
  assert.equal(count('BUILD'), 2)
  for (const path of [
    'src/dist',
    'src/node_modules',
    'src/.git',
    'src/storybook-static',
    '.storybook/ui-flow',
  ]) {
    await mkdir(file(path))
    await writeFile(file(path + '/ignored'), '')
  }
  await wait(950)
  assert.equal(count('BUILD'), 2)
  await rename(file('src/nested/one.ts'), file('src/nested/new.ts'))
  await wait(100)
  await rm(file('src/nested/new.ts'))
  await until('已同步', 2)
  await wait(950)
  assert.equal(count('BUILD'), 3)
  proc.kill('SIGINT')
  const [code] = await done
  if (process.platform !== 'win32') assert.equal(code, 0, output)
})
