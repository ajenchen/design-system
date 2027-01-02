/**
 * 瀏覽器閘的「原始碼段」共用跑法:DS 原始碼打包進空白頁(ds-source-harness.mjs),一列一列量。
 *
 * 呼叫端給:harness(要掛 `window.__show(<案例>)`,每次換一棵新的樹並把 `<div data-case="<案例>">` 畫出來;載入時先畫一個看得見的 `data-harness-ready`)、rows、mutants。
 *   row    { id, group, show, what, control?, motion?, run({ page, d, mutated }) → [成立, 量到什麼] };control = 對照列,任何突變下都必須綠。
 *          mutated = 這一趟量的是弄壞過的程式:一列分幾種情形量的,已經有一種不成立就可以停(判定不會再變)。
 *          motion = 系統的「減少動態」設定('reduce' 預設 / 'no-preference')。
 *   mutant { id, group, what, file, apply, red: [列 id] };只重跑同 group 的列,必須剛好紅 `red` 那幾列。改樣式的突變給 `css`(接在 `styles` 檔尾)、換回套件舊行為的給 `depEnv`(ds-source-harness.mjs 的依賴環境)代替 file / apply。
 *   lanes = 同時開幾個瀏覽器(預設 1):「現行原始碼」那一趟一條線領一列,突變一條線領一個;照名單順序印。量時間、逐格位移的不要開:線之間會搶 CPU。
 *   shard = `shardFromArgs()` 的 { k, n }(CI 用)。判定那一趟:列照要量幾秒平分給各片(sourceRowShards),每一列剛好在一片裡。
 *          selftest:第 0 片跑「現行原始碼」那一整趟,突變照要量幾秒平分給各片(sourceMutantShards),
 *          每個突變照樣量同 group 的全部列(給了 `sample` 的見下)。每一條非對照列至少有一個突變宣告會讓它紅,由第 0 片驗(分片時各片只看得到自己那幾個)。
 *   secs = { 列 id: 大約幾秒 }(沒寫的當 1 秒);只給分片排時間用,不影響判定。寫了不存在的列 = 儀器失效(改名沒跟著改)。
 *   ahead = [第 0 片, 第 1 片, …] 各片在這一段以外還要花大約幾秒(同一個 job 的本體、別段的對照組;沒寫的當 0);只給分片排時間用,不影響判定。
 *   sample = [列 id]:突變只量它該紅的 + 同 group 裡的這幾列(固定對照),不走同 group 的全部列。給它的閘自己留一個走全部列的旗標(`--full`),連帶弄壞沒走到的列由那一趟抓。
 *   styles = 樣式從哪一支編起(相對 repo 根;預設 DS 自己的樣式)。畫 story 裡的範例要給 `.storybook/storybook.css`,範例頁自己的樣式才在。
 *   resolveFrom = 指定的套件改從別處解析(同 bundleDsHarness;要量只有 React 19 才有的行為時給 `REACT19_TEMPLATE`)。不給 = 鎖定版。
 *   reactMode = harness 自己掛一般 / 嚴格模式對照時給 `{ depEnv: REACT_DEV_ENV, ownsReactMode: true }`(同 bundleDsHarness;嚴格模式多跑一次 effect 只在 React 開發版)。
 *              量開發提醒(只在非正式建置有)給 `{ nodeEnv: 'development' }`。
 *   launch = 怎麼開瀏覽器(回 null = 開不了、已印判定);整支只有原始碼段的閘自己給,檔案裡才看得出它開瀏覽器(script-placement.mjs 判定第 4 條)。
 * 弄壞之後「該紅」的那幾列印「紅(該紅)」,不印 ✗:✗ 只留給不該紅卻紅的。自動重跑(ci-instrument-rerun.yml)看到任何一行 ✗ 就當成有裁決、不重跑,
 *   以前示範用的紅也印 ✗,對照組那幾格儀器失效時從來不會重跑(BL-1628;0.1.0-beta.170 最近 14 輪紅有 4 輪只紅在這件事,各多等一輪)。
 * selftest 另外要求:現行原始碼全綠、每一條非對照列至少被一個突變打紅過(沒有的話它的綠燈是零證據)。
 * 頁面丟出沒接住的例外 = 產品裁決,不是沒量到,不准自動重跑一次就算過(BL-1599):從畫這一列的案例到量完丟的 = 那一列紅(一畫就丟、案例沒畫出來也算);一載入就丟 = 整段紅。
 *   錯在上一列剛換走時晚到,會記在下一列。弄壞的那一份一載入就丟不算(弄壞過頭,儀器失效)。
 * 量不到(打包失敗、沒丟例外卻沒畫出來、等不到、瀏覽器當掉或頁面換掉)= 儀器失效,不讀成通過。回傳結束碼 0 / 1。
 */
import { InstrumentError, PageException, bundleDsHarness, compileDsCss, dsCssCandidates, dsSourceDir, dsSourceTexts, makeDriver, mountHarness, mutantFor, productLine, resolveSourceRoot, untilDrawn } from './ds-source-harness.mjs'
import { watchPage } from './page-exceptions.mjs'
import { closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, installPendingTimerLedger } from './launch-browser.mjs'
import { spreadBySeconds } from './spread-by-seconds.mjs'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * 做一個動作,逐格記下某個位置('left' = 畫面上的左緣,或 'scrollLeft' / 'scrollTop'),等它動過而且連續 12 格不變。
 * 回 { from, to, between }:between = 途中停在兩端之間的不同位置數;0 = 直接到位。沒動 = 等 1.5 秒後照實回(from === to)。
 */
export async function traceMove(page, selector, prop, act) {
  await page.evaluate(([sel, p]) => {
    const el = document.querySelector(sel)
    const read = () => Math.round((p === 'left' ? el.getBoundingClientRect().left : el[p]) * 10) / 10
    const t = window.__move = { values: [read()], on: true }
    const tick = () => { t.values.push(read()); if (t.on) requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  }, [selector, prop])
  await act()
  await page.waitForFunction(() => { const v = window.__move.values; return v.length > 13 && v.at(-1) !== v[0] && v.slice(-12).every((x) => x === v.at(-1)) }, null, { timeout: 5000 }).catch(() => {})
  const values = await page.evaluate(() => { window.__move.on = false; return window.__move.values })
  const from = values[0], to = values.at(-1)
  return { from, to, between: new Set(values.filter((v) => v > Math.min(from, to) + 0.5 && v < Math.max(from, to) - 0.5)).size }
}
/** 兩種設定各一列:減少動態 → 直接到位;一般 → 途中看得到位移(對照) */
export const motionRows = ({ id, group, show, what, move }) => ['reduce', 'no-preference'].map((motion) => ({
  id: motion === 'reduce' ? id : `${id}-smooth`, group, show, motion, control: motion !== 'reduce',
  what: motion === 'reduce' ? `減少動態:${what}直接到位` : `對照:一般設定下${what}照樣會滑`,
  run: async (ctx) => {
    const { from, to, between } = await move(ctx)
    return [from !== to && (motion === 'reduce' ? between === 0 : between > 0), `${from} → ${to},途中 ${between} 個位置`]
  },
}))

/** 一列大約幾秒(沒寫的當 1 秒);寫了不存在的列 = 儀器失效 */
function rowSeconds(rows, secs) {
  const gone = Object.keys(secs).filter((id) => !rows.some((row) => row.id === id))
  if (gone.length) throw new InstrumentError(`分片用的秒數寫了不存在的列:${gone.join(' / ')}`)
  return (row) => secs[row.id] ?? 1
}
/** 判定那一趟:每一列分到第幾片 → Map(列 → 片號)。`ahead` = 各片在這一段以外要做的事幾秒 */
export function sourceRowShards(rows, n, secs = {}, ahead = []) {
  return spreadBySeconds(rows, rowSeconds(rows, secs), Array.from({ length: n }, (_, k) => ahead[k] ?? 0))
}
/** 這個突變要量哪幾列(見檔頭 `sample`) */
export const rowsOfMutant = (rows, m, sample) => rows.filter((row) => row.group === m.group && (!sample || m.red.includes(row.id) || sample.includes(row.id)))
/**
 * 每個突變分到第幾片 → Map(突變 → 片號)。
 * 一個突變的輕重 = 重新打包 1 秒 + 它要量的那一組列合起來幾秒;第 0 片先算進「現行原始碼」那一整趟,`ahead` 是各片另外要做的事幾秒。
 */
export function sourceMutantShards(rows, mutants, n, secs = {}, ahead = [], sample) {
  const secsOfRow = rowSeconds(rows, secs), secsOf = (list) => list.reduce((sum, row) => sum + secsOfRow(row), 0)
  const weight = (m) => 1 + secsOf(rowsOfMutant(rows, m, sample))
  return spreadBySeconds(mutants, weight, Array.from({ length: n }, (_, k) => (k === 0 ? secsOf(rows) : 0) + (ahead[k] ?? 0)))
}

export async function runSourceRows({ name, harness, rows, mutants, selftest, resolveFrom, reactMode = {}, viewport = { width: 1200, height: 800 }, route, styles, lanes = 1, shard = null, partial = false, secs, ahead, sample, launch = () => launchBrowserOrSkip({}, { hint: '原始碼段不需要 storybook 建置,只需要 Chromium' }) }) {
  const root = resolveSourceRoot()
  const browsers = []
  try {
    const gone = (sample ?? []).filter((id) => !rows.some((row) => row.id === id))
    if (gone.length) throw new InstrumentError(`固定對照寫了不存在的列:${gone.join(' / ')}`)
    const placed = shard && !selftest ? sourceRowShards(rows, shard.n, secs, ahead) : null
    const here = placed ? rows.filter((row) => placed.get(row) === shard.k) : rows
    if (placed && !here.length) {
      if (!ahead?.[shard.k]) throw new InstrumentError(`第 ${shard.k}/${shard.n} 片沒有分到任何列(片數比列多)—— 不得讀成通過`)
      console.log(`· ${name} 原始碼段:第 ${shard.k}/${shard.n} 片在這一段以外的事已經夠久,${rows.length} 列都在別片`)
      return 0
    }
    const picked = shard && selftest ? sourceMutantShards(rows, mutants, shard.n, secs, ahead, sample) : null
    const mine = picked ? mutants.filter((m) => picked.get(m) === shard.k) : mutants
    const withBase = !selftest || !shard || shard.k === 0
    const compileCss = (appendCss, mutated = []) => compileDsCss({ root, extraSources: [harness, ...mutated], entry: styles, appendCss })
    const css = await compileCss()
    // 弄壞時換上的 class 也要有樣式(BL-1568):真的建置是照改過的原始碼編樣式;只用原本那份,換上的 class 沒有規則 = 沒弄壞
    let known
    const sheetFor = async (m) => {
      const mutated = m.apply(readFileSync(resolve(dsSourceDir(root), m.file), 'utf8'))
      known ??= dsCssCandidates([...dsSourceTexts(root), harness])
      return [...dsCssCandidates([mutated])].some((name) => !known.has(name)) ? compileCss(undefined, [mutated]) : css
    }
    const openPage = async () => {
      const browser = await launch()
      if (!browser) return null
      browsers.push(browser)
      const page = await (await browser.newContext({ viewport, reducedMotion: 'reduce' })).newPage()
      await installPendingTimerLedger(page, { currentDocument: true }) // 案例裡的 untilSettled 要看排隊中的計時器
      if (route) await route(page)
      return page
    }
    const first = await openPage()
    if (!first) return 0 // launchBrowserOrSkip 已印判定

    // `on` = 哪幾頁一起走這一趟:各頁都掛同一份程式,領下一列;前面的列都好了就照名單順序印
    const measure = async (label, targets, mutate, sheet = css, depEnv, on = [first], print = console.log, want = []) => {
      const code = await bundleDsHarness({ root, harness, harnessName: `${name}-source-rows.tsx`, mutate, resolveFrom, ...reactMode, depEnv: [reactMode.depEnv, depEnv].flat().filter(Boolean) })
      mutate?.assertApplied()
      print(`\n── ${label} ──`)
      const results = []
      let next = 0, shown = 0, broken = null
      await Promise.all(on.map(async (page) => {
        let dispose, watch, at = '掛載'
        try {
          const mounted = await mountHarness(page, code, '[data-harness-ready]')
          dispose = mounted.dispose
          watch = watchPage(page, mounted.pageErrors)
          await page.addStyleTag({ content: sheet })
          await page.setViewportSize(viewport)
          const d = makeDriver(page)
          while (next < targets.length && !broken) {
            const i = next++, row = targets[i]
            at = row.id
            const draw = async () => {
              await page.mouse.move(0, 0)
              await page.setViewportSize(viewport)
              await page.emulateMedia({ reducedMotion: row.motion ?? 'reduce' })
              await page.evaluate((id) => window.__show(id), row.show)
              if (!await untilDrawn(page, `[data-case="${row.show}"]`, mounted.pageErrors, 10_000, 'attached')) throw new InstrumentError(`案例 ${row.show} 沒有渲染出來`)
              await d.settle()
            }
            // 例外把畫面弄沒了,案例或後面的步驟等不到東西:那也是這個例外造成的,照樣判這一列紅
            let [ok, detail] = await draw().then(() => row.run({ page, d, mutated: Boolean(mutate || depEnv || sheet !== css) }))
              .catch(async (error) => { if (!mounted.pageErrors.length || await watch.gone(error)) throw error; return [false, `沒量完(${String(error?.message).split('\n')[0]})`] })
            const thrown = watch.take()
            if (thrown) { ok = false; detail = `頁面丟出沒接住的例外:${thrown};${detail}` }
            results[i] = { id: row.id, ok, line: `  ${ok ? '✓' : want.includes(row.id) ? '紅(該紅)' : '✗'} ${row.id.padEnd(24)} ${row.what} | ${detail}` }
            while (results[shown]) print(results[shown++].line)
          }
        } catch (error) {
          // 當下就印、不進 print:沒跑完的那一趟不會印,而且丟錯結束時還沒送出去的輸出會不見。Playwright 對多數通訊錯誤都寫「because of a navigation」,頁面有沒有換過要自己記
          broken ??= error
          await watch?.gone(error) // 沒等到只說沒收到,不說沒發生
          if (error instanceof PageException) console.log(`✗ ${label} 停在 ${at}`)
          else console.log(`✗ ${label} 停在 ${at},${error instanceof InstrumentError ? '儀器失效、' : ''}沒有裁決(${watch?.left.size ? `頁面${[...watch.left].join('、')}` : '沒收到頁面換過或關掉的通知'}):${String(error?.message ?? error).split('\n')[0]}`)
        } finally { watch?.dispose(); dispose?.() }
      }))
      if (broken) throw broken
      return results.filter((r) => !r.ok).map((r) => r.id)
    }

    if (!mine.length && !withBase) {
      if (!ahead?.[shard.k]) throw new InstrumentError(`第 ${shard.k}/${shard.n} 片沒有分到任何突變(片數比突變多)—— 不得讀成通過`)
      console.log(`· ${name} 原始碼段:第 ${shard.k}/${shard.n} 片在這一段以外的事已經夠久,${mutants.length} 個突變都在別片`)
      return 0
    }
    if (!withBase) console.log(`· ${name} 原始碼段:分片 ${shard.k}/${shard.n},${mine.length} 個突變;現行原始碼那一趟與靜態覆蓋在第 0 片跑`)
    const pages = [first]
    while (pages.length < Math.min(lanes, Math.max(withBase ? here.length : 0, selftest ? mine.length : 0))) { const page = await openPage(); if (!page) break; pages.push(page) }
    const base = withBase ? await measure('原始碼段:現行原始碼', here, undefined, css, undefined, pages) : []
    if (!selftest) {
      const part = placed ? ` 第 ${shard.k}/${shard.n} 片` : ''
      console.log(base.length ? `\n✗ ${name} 原始碼段${part}:${base.length} 列不符(${base.join(' / ')})` : `\n✓ ${name} 原始碼段${part}:${here.length} 列全部符合${placed ? `(全部 ${rows.length} 列,其餘在別片)` : ''}`)
      return base.length ? 1 : 0
    }
    const problems = base.length ? [`現行原始碼本身就紅(${base.join(' / ')}),突變的紅燈無法歸因`] : []
    const covered = new Set()
    const judge = async (m, page, lines) => {
      const print = lanes > 1 ? (line) => lines.push(line) : console.log
      const targets = rowsOfMutant(rows, m, sample)
      const label = `突變 ${m.id}:${m.what}`
      const red = m.css ? await measure(label, targets, undefined, await compileCss(m.css), undefined, [page], print, m.red) : m.depEnv ? await measure(label, targets, undefined, css, m.depEnv, [page], print, m.red) : await measure(label, targets, mutantFor(root, m.file, m.apply), await sheetFor(m), undefined, [page], print, m.red)
      const extra = red.filter((id) => !m.red.includes(id))
      const lack = m.red.filter((id) => !red.includes(id))
      if (extra.length || lack.length) problems.push(`${m.id}:多紅 ${extra.join(', ') || '無'};該紅沒紅 ${lack.join(', ') || '無'}`)
      else print(`  → 剛好紅了該紅的 ${m.red.length} 列`)
      for (const id of red) covered.add(id)
    }
    // 每條線領下一個突變;一條線儀器失效就都不再領新的,手上的跑完再把失效丟出去(不當通過)
    const printed = []
    let next = 0, broken = null
    const size = (m) => rowsOfMutant(rows, m, sample).length, order = mine.map((_, i) => i).sort((a, b) => size(mine[b]) - size(mine[a])) // 要量最多列的先發:排在最後才發,別條線都在等它
    await Promise.all(pages.map(async (page) => {
      while (next < order.length && !broken) { const i = order[next++]; printed[i] = []; try { await judge(mine[i], page, printed[i]) } catch (error) { broken ??= error } }
    }))
    for (const lines of printed) for (const line of lines ?? []) console.log(line)
    // 停下來之前已經判出不對的先說(該紅沒紅、多紅):只印沒量到 = 弄壞對照失效被當成儀器問題重跑,第二次剛好綠就放過
    if (broken) { for (const problem of problems) console.log(`✗ ${problem}`); throw broken }
    // 分片:別片的突變這裡看不到,改看「有沒有突變宣告會讓它紅」,只在第 0 片驗;宣告的跟實際紅的相同由各片自己那幾個驗
    // redOnlyElsewhere:這幾列的弄壞在這棵樹走不到、別的依賴組合才紅(這裡不回報;呼叫端自己印出哪幾個突變由哪一格驗),覆蓋照算
    const reds = new Set([...(shard ? mutants.flatMap((m) => m.red) : covered), ...mutants.flatMap((m) => m.redOnlyElsewhere ?? [])])
    // partial = 只帶一部分突變(某個版本才跑得到的那幾個):列的覆蓋由帶全部突變的那一趟驗
    const uncovered = withBase && !partial ? rows.filter((r) => !r.control && !reds.has(r.id)).map((r) => r.id) : []
    if (uncovered.length) problems.push(`${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    if (problems.length) console.log(`\n✗ ${name} 原始碼段 selftest:\n${problems.map((p) => `  - ${p}`).join('\n')}`)
    else console.log(`\n✓ ${name} 原始碼段 selftest${shard ? ` 第 ${shard.k}/${shard.n} 片` : ''}:${mine.length} 個突變(還原成修前)各自剛好紅了該紅的列${shard ? `(全部 ${mutants.length} 個,其餘在別片)` : ''}`)
    return problems.length ? 1 : 0
  } catch (error) {
    if (!(error instanceof InstrumentError)) throw error
    if (error instanceof PageException) { console.error(productLine(error)); return 1 }
    console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
    return 1
  } finally {
    // 不等它們關完:判定已經印了,下一段開自己的瀏覽器。關不掉的在時限到時各自被強制結束 → 整支最多多等一次時限,不是「段數 × 個數 × 時限」
    for (const browser of browsers) void closeBrowserBetweenRounds(browser)
  }
}
