#!/usr/bin/env node
/**
 * 拍給 user 看的圖,拍的當下寫下這張圖從哪裡拍的(BL-889)。
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「圖只用 `scripts/tools/shoot-review-pictures.mjs` 拍」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「它把範例、哪一版、做了什麼操作、圖的雜湊寫成紀錄」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「這裡的手機是他看這一頁的裝置:圖裡拍的設計系統與產品畫面一律是桌機,視窗最窄 500(拍圖工具擋更窄的)。」
 *
 * 為什麼要有這一支:2026-12-24 有一題的圖是手排的畫面,頁上卻寫成正式範例;另一題的「現在」沒操作過就寫,寫錯。
 * 圖由這一支開建置裡的範例、照步驟操作、裁好再存,同時把範例 id、建置的提交、步驟、看到什麼、圖的 sha256 寫進圖旁邊的 shots.json;
 * 看圖頁的產生器(scripts/gates/static/user-review-page.mjs)拿它逐張對。紀錄的格式與判定在 scripts/lib/review-shots.mjs。
 *
 *   node scripts/tools/shoot-review-pictures.mjs --storybook=<建置目錄> --jobs=<jobs.json> --out=<目錄> [--only=<名字,…>]
 *   node scripts/tools/shoot-review-pictures.mjs --origin=<產品網址> --product=<產品 repo> --jobs=<jobs.json> --out=<目錄>   產品畫面(commit 取那個 repo 的)
 *   node scripts/tools/shoot-review-pictures.mjs --check-pictures=<圖,…> --records=<shots.json,…>                            送進對話之前:每張圖印出從哪裡拍的,沒有紀錄 → exit 1
 *   node scripts/tools/shoot-review-pictures.mjs --selftest [--storybook=<建置目錄>](沒給建置只跑純函式那一半)
 *
 * jobs.json = [{ name, story, args?: { 參數: 值 }, theme?: 'dark', forcedColors?: true, view?: [寬, 高](預設 1440×900;寬最窄 500), scale?: 2, steps?: [...], clip?, picture?: false }]
 *   forcedColors: true = 開著 Windows 高對比拍(瀏覽器模擬,不是真的 Windows;theme: 'dark' 用黑底那一組,不寫用白底)。紀錄會寫,圖說沒寫「高對比」就不出頁
 *   (產品畫面:story 換成 screen「哪個畫面、怎麼打開」+ path)
 *   steps 一步一種,照順序做:{ click|rightClick|hover: 目標 }、{ press: 'Escape', times?: 2 }、{ type: '字' }、{ drag: 目標, by: [x, y] }、
 *     { wheel: [x, y], at?: 目標 }、{ wait: 毫秒 }、{ fling: 目標 }(指標放在目標上往下甩,還在捲就原地按下;沒按中、按下後沒再捲 → 拍不成);看到什麼:{ see|gone|focused|enabled|disabled|checked|unchecked: 目標 }、{ value: 目標, is: '字' }(沒看到 → 這一張拍不成、不寫紀錄)
 *   目標 = '整段字' | { role, name?, exact?, nth?, within? } | { text, … } | { label, … } | { css, nth?, within? }
 *   clip = [x, y, 寬, 高] | { around: [目標, …], pad?: 16 | [左右, 上下], width?, height? };不寫 = 整個視窗
 *   picture: false = 只操作不拍,給看圖頁「現在」那一句當依據(nowFrom)
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { isDirectRun } from '../lib/direct-run.mjs'
import { flingThenPress, pressAt, wheelAt } from '../lib/held-scroll.mjs'
import { SHOTS_FORMAT, jobProblems, mergeRecords, operated, operationsIn, noFigureProblem, recordLine, sha256Of, shotJudge } from '../lib/review-shots.mjs'

const STEP_TIMEOUT_MS = 8_000 // @value-role: tolerance — 單一步驟等元素出現的上限;等不到就是步驟寫錯,不是慢
const target = (t) => (typeof t === 'string' ? { text: t } : t)
const named = (t) => { const o = target(t); return o.name ?? o.text ?? o.label ?? o.role ?? o.css }
export function locate(scope, given) {
  const t = target(given)
  const base = t.within ? locate(scope, t.within) : scope
  const exact = t.exact !== false
  const found = t.role ? base.getByRole(t.role, t.name === undefined ? {} : { name: t.name, exact })
    : t.text !== undefined ? base.getByText(t.text, { exact })
      : t.label !== undefined ? base.getByLabel(t.label, { exact })
        : base.locator(t.css)
  return found.filter({ visible: true }).nth(t.nth ?? 0)
}
/** 甩到一半按下的那一步:按中的是不是目標那一種鈕(捲動中輪到別一列的同名那顆也算)、按下之後有沒有再捲,由頁面自己記;`press` 只給自測換成會壞的那一種。 */
export async function flingOn(page, on, name, press = flingThenPress) {
  await on.hover({ timeout: STEP_TIMEOUT_MS })
  const at = await on.evaluate((el) => {
    const b = el.getBoundingClientRect()
    const seen = window.__fling = { hit: null, after: 0 }
    const same = (o) => Boolean(o) && ['aria-label', 'role', 'type'].every((a) => o.getAttribute(a) === el.getAttribute(a)) && o.textContent === el.textContent
    addEventListener('pointerdown', (e) => { seen.hit = same(e.target.closest(el.tagName)); addEventListener('scroll', () => { seen.after++ }, { capture: true }) }, { capture: true, once: true })
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }, undefined, { timeout: STEP_TIMEOUT_MS })
  const { settleAfterInteraction } = await import('../lib/launch-browser.mjs')
  const cdp = await page.context().newCDPSession(page)
  try { await press(page, cdp, at); await settleAfterInteraction(page, { frames: 30 }) } finally { await cdp.detach().catch(() => {}) }
  const seen = await page.evaluate(() => window.__fling)
  if (!seen.hit) throw new Error(`甩到一半按下,沒有按中「${name}」`)
  if (!seen.after) throw new Error(`按下「${name}」之後沒有再捲 —— 拍到的是停住才按`)
  return `還在捲的時候按中「${name}」`
}
/** 做一步;看到什麼的步驟回一句話,看不到就丟。 */
async function take(page, step) {
  const at = (t) => locate(page, t)
  const o = { timeout: STEP_TIMEOUT_MS }
  if ('click' in step) return void await at(step.click).click(o)
  if ('rightClick' in step) return void await at(step.rightClick).click({ ...o, button: 'right' })
  if ('hover' in step) return void await at(step.hover).hover(o)
  if ('fling' in step) return flingOn(page, at(step.fling), named(step.fling))
  if ('press' in step) { for (let i = 0; i < (step.times ?? 1); i++) await page.keyboard.press(step.press); return undefined }
  if ('type' in step) return void await page.keyboard.type(step.type)
  if ('wait' in step) return void await page.waitForTimeout(step.wait) // 固定等待:拍圖的人在步驟裡自己寫的停頓(動畫走完、延遲出現的提示),沒有元素可以等
  if ('wheel' in step) { if (step.at) await at(step.at).hover(o); return void await page.mouse.wheel(...step.wheel) }
  if ('drag' in step) {
    const b = await at(step.drag).boundingBox(o)
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + step.by[0] / 2, y + step.by[1] / 2, { steps: 4 }); await page.mouse.move(x + step.by[0], y + step.by[1], { steps: 4 }); await page.mouse.up()
    return undefined
  }
  if ('see' in step) { await at(step.see).waitFor({ ...o, state: 'visible' }); return `看到「${named(step.see)}」` }
  if ('gone' in step) { await at(step.gone).waitFor({ ...o, state: 'hidden' }); return `「${named(step.gone)}」不在畫面上` }
  if ('value' in step) { const v = await at(step.value).inputValue(o); if (v !== step.is) throw new Error(`「${named(step.value)}」的字是「${v}」,不是「${step.is}」`); return `「${named(step.value)}」的字是「${v}」` }
  for (const [key, want, word, read] of [
    ['enabled', true, '可以按', (l) => l.isEnabled(o)], ['disabled', true, '是灰的、按不到', (l) => l.isDisabled(o)],
    ['checked', true, '有打勾', (l) => l.isChecked(o)], ['unchecked', false, '沒有打勾', (l) => l.isChecked(o)],
    ['focused', true, '有鍵盤焦點', (l) => l.evaluate((el) => el === document.activeElement || el.contains(document.activeElement), undefined, o)],
  ]) if (key in step) { if (await read(at(step[key])) !== want) throw new Error(`「${named(step[key])}」不是「${word}」`); return `「${named(step[key])}」${word}` }
  throw new Error(`看不懂的步驟 ${JSON.stringify(step)}`)
}
async function clipOf(page, clip, [vw, vh]) {
  if (!clip) return { x: 0, y: 0, width: vw, height: vh }
  if (Array.isArray(clip)) { const [x, y, width, height] = clip; return { x, y, width, height } }
  const boxes = []
  for (const t of clip.around) boxes.push(await locate(page, t).boundingBox({ timeout: STEP_TIMEOUT_MS }))
  const [px, py] = Array.isArray(clip.pad) ? clip.pad : [clip.pad ?? 16, clip.pad ?? 16]
  const x = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.x)) - px))
  const y = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.y)) - py))
  const width = clip.width ?? Math.ceil(Math.max(...boxes.map((b) => b.x + b.width)) + px) - x
  const height = clip.height ?? Math.ceil(Math.max(...boxes.map((b) => b.y + b.height)) + py) - y
  return { x, y, width, height }
}
const argText = (v) => (typeof v === 'boolean' ? `!${v}` : String(v))
/** Storybook 的網址參數(theme、args)。 */
export const storyUrl = (origin, job) => `${origin}/iframe.html?id=${encodeURIComponent(job.story)}&viewMode=story&demoFocus=on${job.theme ? `&globals=theme:${job.theme}` : ''}${job.args ? `&args=${Object.entries(job.args).map(([k, v]) => `${k}:${encodeURIComponent(argText(v))}`).join(';')}` : ''}`

/** 這份圖的來源:Storybook 建置(提交與當時沒提交的檔讀 build-info.json),或產品 repo。讀不到就丟。 */
export function sourceOf({ storybook, product }) {
  if (storybook) {
    const file = join(storybook, 'build-info.json')
    if (!existsSync(file)) throw new Error(`${storybook} 沒有 build-info.json —— 用 npm run build-storybook 建,或 gen-build-info.mjs --dir=`)
    const info = JSON.parse(readFileSync(file, 'utf8'))
    if (!/^[0-9a-f]{40}$/.test(info.commit ?? '') || !Array.isArray(info.dirty)) throw new Error(`${file} 沒寫提交或當時沒提交的檔,認不出是哪一版`)
    return { commit: info.commit, dirty: info.dirty, stories: JSON.parse(readFileSync(join(storybook, 'index.json'), 'utf8')).entries }
  }
  const git = (...a) => execFileSync('git', a, { cwd: product, encoding: 'utf8' })
  return { commit: git('rev-parse', 'HEAD').trim(), dirty: git('status', '--porcelain', '-uno').split('\n').filter(Boolean).map((l) => l.slice(3)), stories: null }
}

export async function shootReviewPictures({ storybook = null, origin = null, product = null, jobs, out, log = console.log }) {
  const wrong = [...jobs.flatMap(jobProblems), ...jobs.map((j) => j.name).filter((n, i, a) => a.indexOf(n) !== i).map((n) => `名字「${n}」重複`)]
  const from = sourceOf({ storybook, product })
  for (const j of jobs) if (storybook && from.stories[j.story]?.type !== 'story') wrong.push(`「${j.name}」要拍的「${j.story}」不在這份建置裡`)
  if (wrong.length) throw new Error(wrong.join('\n'))
  const { closeBrowserBetweenRounds, launchBrowser, openStory, settleAfterInteraction, prepareStableScreenshot } = await import('../lib/launch-browser.mjs')
  const { startA11yStaticServer } = await import('../lib/a11y-static-server.mjs')
  const { installShiftedDate } = await import('../lib/shifted-date.mjs')
  mkdirSync(out, { recursive: true })
  const server = storybook ? await startA11yStaticServer({ rootDirectory: storybook, defaultFile: 'iframe.html' }) : null
  const shots = []
  const failed = []
  const queue = [...jobs]
  // 一張圖一個瀏覽器:launch-browser 帶的 --single-process 下,同一個瀏覽器開第二個分頁環境會整個關掉
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const view = job.view ?? [1440, 900]
      const browser = await launchBrowser({})
      const ctx = await browser.newContext({ viewport: { width: view[0], height: view[1] }, deviceScaleFactor: job.scale ?? 2, ...(job.forcedColors ? { forcedColors: 'active', colorScheme: job.theme === 'dark' ? 'dark' : 'light' } : {}) })
      try {
        const page = await ctx.newPage()
        await installShiftedDate(page)
        if (server) await openStory(page, storyUrl(server.origin, job), { demoImages: 'network', settleFrames: 10, notFound: server.notFound })
        else await page.goto(new URL(job.path, origin).href, { waitUntil: 'networkidle' })
        const saw = []
        for (const [i, step] of (job.steps ?? []).entries()) {
          try { const seen = await take(page, step); if (seen) saw.push(seen) } catch (e) { throw new Error(`第 ${i + 1} 步 ${JSON.stringify(step)}:${String(e.message).split('\n')[0]}`) }
        }
        const shot = { name: job.name, file: null, sha256: null, ...(job.story ? { story: job.story, storyFile: String(from.stories[job.story].importPath).replace(/^\.\//, '') } : { screen: job.screen, path: job.path }), commit: from.commit, dirty: from.dirty, args: job.args ?? {}, theme: job.theme ?? 'light', ...(job.forcedColors ? { forcedColors: true } : {}), view, steps: job.steps ?? [], saw }
        if (job.picture !== false) {
          await settleAfterInteraction(page, { frames: 6 })
          const clip = await clipOf(page, job.clip, view)
          if (clip.x + clip.width > view[0] || clip.y + clip.height > view[1]) throw new Error(`要裁的範圍 ${JSON.stringify(clip)} 超出視窗 ${view.join('×')} —— view 開大一點`)
          await prepareStableScreenshot(page, { label: job.name })
          const bytes = await page.screenshot({ clip })
          writeFileSync(join(out, `${job.name}.png`), bytes)
          Object.assign(shot, { file: `${job.name}.png`, sha256: sha256Of(bytes), clip })
        }
        shots.push(shot)
        log(`✔ ${recordLine(shot)}${saw.length ? ` · ${saw.join('、')}` : ''}`)
      } catch (e) { failed.push(job.name); log(`✘ ${job.name}:${String(e.message).slice(0, 300)}`) }
      await closeBrowserBetweenRounds(browser)
    }
  }
  try { await Promise.all(Array.from({ length: Math.min(3, jobs.length) }, worker)) } finally { await server?.stop() }
  const file = join(out, 'shots.json')
  const kept = existsSync(file) ? mergeRecords([{ file, json: JSON.parse(readFileSync(file, 'utf8')) }]).filter((r) => !jobs.some((j) => j.name === r.name)) : []
  const byName = (a, b) => a.name.localeCompare(b.name, 'en')
  writeFileSync(file, `${JSON.stringify({ format: SHOTS_FORMAT, shots: [...kept, ...shots].sort(byName) }, null, 1)}\n`)
  return { shots, failed, file }
}

async function selftest(storybook) {
  const eq = (a, b, why) => assert.deepEqual(a, b, why)
  const sha = 'a'.repeat(40)
  const pic = Buffer.from('picture')
  const base = { name: 'n', sha256: sha256Of(pic), story: 's', storyFile: 'packages/design-system/src/components/Tag/tag.stories.tsx', commit: sha, dirty: [], args: {}, steps: [] }
  const judge = (r = {}, at = 'last', edits = {}) => shotJudge({ records: [{ ...base, ...r }], builds: { where: () => at, edits: () => ({ own: false, others: [], parts: [], ...edits }) } })
  const red = (list, word, why) => assert.ok(list.some((p) => p.includes(word)), `${why}:${JSON.stringify(list)}`)
  const before = { bytes: pic, story: 's', side: 'before' }
  eq(judge().picture(before), [], '上一版拍的同一則 → 綠')
  red(judge().picture({ ...before, bytes: Buffer.from('hand drawn') }), '沒有這張圖的拍圖紀錄', '手排 / 裁過的圖 → 紅')
  red(judge().picture({ ...before, story: 'other' }), '頁上寫「other」', '填了別則的名稱 → 紅')
  red(judge({}, null).picture(before), '沒有那個提交', '認不出的提交 → 紅')
  red(judge({}, 'trial').picture(before), '不是從上一版拍的', '左邊放試做的圖 → 紅')
  red(judge({}, 'last', { parts: ['x.tsx'] }).picture(before), '元件改過', '左邊那張的元件改過 → 紅')
  red(judge({}, 'last', { others: ['stories-helpers/a.tsx'] }).picture(before), '只准改這一則自己的檔', '改了別的範例檔 → 紅')
  red(judge({}, 'last', { own: true }).picture(before), '沒寫改了什麼', '改過範例沒說 → 紅')
  eq(judge({}, 'last', { own: true }).picture({ ...before, adapted: '標籤換成有顏色的' }), [], '改過範例、說了改什麼 → 綠')
  red(judge().picture({ ...before, adapted: '另外排一個開關設定' }), '紀錄上沒有改過', '頁上說改過、紀錄上沒有 → 紅')
  eq(judge({}, 'head').picture({ ...before, side: 'after' }), [], '這一版拍的 → 綠')
  red(judge({}, 'trial').picture({ ...before, side: 'after' }), '不是這一版的樣子', '檢視頁「改之後」放試做 → 紅')
  eq(judge({}, 'trial').picture({ ...before, side: 'after', choices: true }), [], '選擇題右邊放試做 → 綠')
  red(judge({ forcedColors: true }).picture({ ...before, said: '選中的那一列' }), '圖旁邊沒寫', '開高對比拍、圖說沒寫 → 紅')
  eq(judge({ forcedColors: true }).picture({ ...before, said: 'Windows 高對比:選中的那一列' }), [], '開高對比拍、圖說寫了 → 綠')
  red(judge().picture({ ...before, said: 'Windows 高對比:選中的那一列' }), '沒有開', '圖說寫高對比、拍的時候沒開 → 紅')
  const esc = [{ type: '打一半' }, { press: 'Escape' }, { gone: '檢視器' }]
  const said = (r, texts, more = {}) => judge(r).now({ texts, befores: [pic], ...more }).problems
  eq(said({}, ['叉叉 12']), [], '只講樣子 → 上一版那張圖就是依據')
  eq(said({ steps: esc }, ['打到一半按 Esc,整個檢視器關掉']), [], '講到的操作都做過、記了看到什麼 → 綠')
  red(said({}, ['按 Esc 整個檢視器關掉']), '沒有這樣操作過', '講到按 Esc、沒操作過 → 紅')
  red(said({ steps: esc.slice(0, 2) }, ['按 Esc 整個檢視器關掉']), '沒記看到什麼', '按了沒看結果 → 紅')
  red(judge().now({ texts: ['叉叉 12'] }).problems, '沒有依據', '沒有左邊的圖、也沒有操作紀錄 → 紅')
  red(judge().now({ texts: ['叉叉 12'], from: ['gone'] }).problems, '不在拍圖紀錄裡', '指到不存在的紀錄 → 紅')
  eq(operationsIn('按一下 Esc'), ['press'], '按 Esc 算鍵盤、不算點')
  eq(operationsIn('按鈕靠右,有捲軸'), [], '按鈕、捲軸是名詞')
  eq(operated({ steps: [{ see: 'x' }, { click: 'y' }] }, 'click'), false, '先看後點 → 沒看結果')
  eq(['wheel', 'click', 'press'].map((kind) => operated({ steps: [{ fling: 'x' }, { gone: 'y' }] }, kind)), [true, true, false], '甩到一半按下 = 捲過也點過')
  red([noFigureProblem('平台和首頁的圓形和說明用的頁面', '畫面都不會變')], '點名了畫面', '點名畫面卻說不會變 → 紅')
  eq(noFigureProblem('平台和首頁的圓形', '正式範例拍不到'), null, '寫拍不到的原因 → 綠')
  eq([jobProblems({ name: 'a', story: 's', steps: [{ evaluate: 'document.body.innerHTML = ""' }] }).length, jobProblems({ name: 'a', story: 's', steps: [{ click: 'x' }] }).length], [1, 0], '不收任意程式')
  eq([jobProblems({ name: 'a', story: 's', picture: false }).length, jobProblems({ name: 'a', story: 's', screen: 'x' }).length], [1, 2], '只操作不拍要記看到什麼;範例與產品畫面只能一個')
  eq([[390, 844], [499, 800], [500, 800], undefined].map((view) => jobProblems({ name: 'a', story: 's', view }).length), [1, 1, 0, 0], '手機寬的圖不拍')
  eq(['yes', false, true].map((forcedColors) => jobProblems({ name: 'a', story: 's', forcedColors }).length), [1, 1, 0], '高對比只收 true')
  eq([{ theme: 'dark' }, { theme: 'light' }, {}].map((o, i) => /高對比\((黑底|白底),瀏覽器模擬\)/.exec(recordLine({ ...base, ...o, forcedColors: i < 2 }))?.[1] ?? null), ['黑底', '白底', null], '紀錄印出是哪一組')
  assert.throws(() => mergeRecords([{ file: 'x.json', json: { shots: [] } }]), /不是拍圖紀錄/, '別的 JSON 不收')
  if (!storybook) { console.log('✔ shoot-review-pictures selftest(純函式);瀏覽器那一半沒量到:沒給 --storybook'); return }
  const { mkdtempSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const out = mkdtempSync(join(tmpdir(), 'review-shots-'))
  const entry = Object.values(JSON.parse(readFileSync(join(storybook, 'index.json'), 'utf8')).entries).find((e) => e.type === 'story' && /tabs-展示--default$/.test(e.id))
  const quiet = () => {}
  const one = await shootReviewPictures({ storybook, out, log: quiet, jobs: [
    { name: 'tab', story: entry.id, view: [900, 300], steps: [{ press: 'Tab' }, { focused: { role: 'tab', nth: 0 } }], clip: { around: [{ role: 'tablist' }], pad: 4 } },
    ...['light', 'dark'].flatMap((theme) => [false, true].map((forced) => ({ name: `${theme}-${forced ? 'forced' : 'plain'}`, story: entry.id, view: [900, 300], ...(theme === 'dark' ? { theme } : {}), ...(forced ? { forcedColors: true } : {}), clip: { around: [{ role: 'tablist' }], pad: 4 } }))),
    { name: 'wrong', story: entry.id, steps: [{ see: '這幾個字不在範例裡' }] },
  ] })
  eq([one.shots.map((s) => s.name).sort(), one.failed], [['dark-forced', 'dark-plain', 'light-forced', 'light-plain', 'tab'], ['wrong']], '看不到寫的字 → 那一張拍不成、不寫紀錄')
  const back = Object.fromEntries(mergeRecords([{ file: one.file, json: JSON.parse(readFileSync(one.file, 'utf8')) }]).map((r) => [r.name, r]))
  eq([Object.keys(back).length, back.tab.sha256 === sha256Of(readFileSync(join(out, 'tab.png'))), back.tab.story], [5, true, entry.id], '紀錄的雜湊 = 圖檔')
  // 頁籤那一排的左上角是底色:高對比黑底 = 純黑、白底 = 純白;沒真的開,深色主題的底是設計系統自己的深灰
  const { PNG } = await import('pngjs')
  const corner = (name) => [...PNG.sync.read(readFileSync(join(out, `${name}.png`))).data.subarray(0, 3)]
  eq([corner('dark-forced'), corner('light-forced'), corner('dark-plain').join() !== '0,0,0'], [[0, 0, 0], [255, 255, 255], true], '高對比真的開了:底色換成系統的')
  assert.notEqual(back['light-forced'].sha256, back['light-plain'].sha256, '白底高對比跟平常的淺色不是同一張')
  eq([back['dark-forced'].forcedColors, back['dark-plain'].forcedColors], [true, undefined], '紀錄寫有沒有開')
  // 甩到一半按下:照正式的按,按得中、按完還在捲;等表格停了才按、按偏一格 → 都要拍不成
  const table = Object.values(JSON.parse(readFileSync(join(storybook, 'index.json'), 'utf8')).entries).find((e) => e.type === 'story' && /datatable-展示--roadmap-all-in-one$/.test(e.id))
  const more = { css: '[data-datatable-panel="right"] [data-row-index] button[aria-haspopup="menu"]', nth: 6 }
  const { closeBrowserBetweenRounds, launchBrowser, openStory, settleAfterInteraction } = await import('../lib/launch-browser.mjs')
  const { startA11yStaticServer } = await import('../lib/a11y-static-server.mjs')
  const server = await startA11yStaticServer({ rootDirectory: storybook, defaultFile: 'iframe.html' })
  const flung = []
  try {
    for (const press of [undefined,
      async (page, cdp, at) => { for (let i = 0; i < 14; i++) await wheelAt(cdp, at); await settleAfterInteraction(page, { frames: 30 }); await pressAt(cdp, at) },
      (page, cdp, at) => flingThenPress(page, cdp, { ...at, x: at.x - 200 })]) {
      const browser = await launchBrowser({})
      try {
        const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
        await openStory(page, storyUrl(server.origin, { story: table.id }), { settleFrames: 10, notFound: server.notFound })
        flung.push(await flingOn(page, locate(page, more), '⋯', press).catch((e) => e.message))
      } finally { await closeBrowserBetweenRounds(browser) }
    }
  } finally { await server.stop() }
  eq(flung, ['還在捲的時候按中「⋯」', '按下「⋯」之後沒有再捲 —— 拍到的是停住才按', '甩到一半按下,沒有按中「⋯」'], '甩到一半按下:三種')
  console.log('✔ shoot-review-pictures selftest(純函式 + 瀏覽器)')
}

if (isDirectRun(import.meta.url)) {
  const args = process.argv.slice(2)
  const opt = (n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? null
  const storybook = opt('storybook') ? resolve(opt('storybook')) : null
  try {
    if (args.includes('--selftest')) { await selftest(storybook); process.exit(0) }
    if (opt('check-pictures')) {
      const files = (opt('records') ?? '').split(',').filter(Boolean)
      const records = mergeRecords(files.map((file) => ({ file, json: JSON.parse(readFileSync(file, 'utf8')) })))
      const { find } = shotJudge({ records, builds: {} })
      let missing = 0
      for (const f of opt('check-pictures').split(',')) { const r = find(readFileSync(f)); if (!r) missing++; console.log(`${r ? '✔' : '✘'} ${f}:${r ? recordLine(r) : '沒有拍圖紀錄(手排的、事後裁過的、或不是這一支拍的)—— 不送'}`) }
      process.exit(missing ? 1 : 0)
    }
    if (!opt('jobs') || !opt('out') || Boolean(storybook) === Boolean(opt('origin'))) throw new Error('要給 --jobs、--out,以及 --storybook 或 --origin + --product 其中一種')
    const only = opt('only')?.split(',')
    const jobs = JSON.parse(readFileSync(resolve(opt('jobs')), 'utf8')).filter((j) => !only || only.includes(j.name))
    const r = await shootReviewPictures({ storybook, origin: opt('origin'), product: opt('product'), jobs, out: resolve(opt('out')) })
    console.log(`${r.shots.length} 筆寫進 ${r.file}${r.failed.length ? `;${r.failed.length} 筆沒成:${r.failed.join('、')}` : ''}`)
    process.exit(r.failed.length ? 1 : 0)
  } catch (e) {
    console.error(`INSTRUMENT-FAIL shoot-review-pictures:${e.message}`)
    process.exit(2)
  }
}
