// ═══════════════════════════════════════════════════════════════════════════
// DS 原始碼 harness 的共用打包(2026-10-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// 「測原始碼本身、不測 story」的閘(form-validation-contract / escape-and-focus-contract)把 DS 的 .ts / .tsx **原始碼**連同一頁
// 最小 harness 用 esbuild 打成單一 IIFE、塞進空白頁跑 —— 測到的永遠是原始碼(不會因為忘了 build:lib 測到舊的),也不需要 storybook。
// 兩支閘原本各打一份,收成這一支:
//   · `root`:要量的**整棵**原始碼。預設本 repo;`--root=<dir>` 可指到 `git archive` 出來的基準樹 —— 這就是「修改前紅、修改後綠」的
//     天然對照組(M32「儀器要先有對照組」)。基準樹不需要裝 node_modules:套件照 node 的順序從樹裡往上找,都找不到才用本 repo 的
//     (esbuild `nodePaths`;樹自己裝了就用樹自己的,radixOverlayVersions 同一個前提)。所以基準樹要解在 repo 的 tmp/ 底下
//     (scripts/lib/repo-scratch.mjs repoScratchDir)—— 解在 os.tmpdir() 底下,暫存目錄上層剛好有的 node_modules 會先被讀到(0.1.0-beta.167)。
//     打包完驗前提(共用的那一份判斷:repo-scratch.mjs foreignModulesInMeta):打包進去的 node_modules 檔只准在這棵樹或本 repo 裡,
//     借到兩者以外(往上找到別人留下的那一份)= 儀器失效。
//   · `mutate(path, src)`:selftest 的根因突變可以落在**任何一個** DS 檔(不只 hook);每個突變必須剛好紅它負責的那幾列。
//   · 路徑別名(`@/design-system/*` / `@/lib/*`)讀那棵樹自己的 `packages/design-system/tsconfig.json`。
//   · CSS / 字型用 empty loader、圖用 dataurl:harness 只量 DOM、值與焦點,不量長相。
//   · 要量長相的列(例:可聚焦的停用與原生停用滑過 / 按住同色)另用 `compileDsCss` 把**同一棵樹**的 DS 樣式用 tailwindcss 原始碼編出來、
//     注入頁面(2026-10-07)—— 一樣不經 build:lib / storybook,`--root=` 指到基準樹時量的是基準樹自己的樣式。
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describeUnsettled, settleAfterInteraction, waitForFocusStable } from './launch-browser.mjs'
import { SELFTEST_STALE_MARKER } from './selftest-stale-marker.mjs'
import { foreignModulesInMeta } from './repo-scratch.mjs'

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/** `--shard=<k>/<n>` → `{ k, n }`;沒給 = `null`(照常全跑)。寫法不對直接停、結束碼 2:猜一個預設會讓那一片少跑還是綠的。 */
export function shardFromArgs(argv = process.argv) {
  const raw = argv.find((a) => a.startsWith('--shard='))?.slice('--shard='.length)
  if (raw == null) return null
  const m = /^(\d+)\/(\d+)$/.exec(raw)
  const k = m ? Number(m[1]) : NaN
  const n = m ? Number(m[2]) : NaN
  if (!m || !(n >= 1) || !(k >= 0 && k < n)) { console.error(`✗ --shard=${raw} 寫法不對(要 <k>/<n>,0 ≤ k < n)`); process.exit(2) }
  return { k, n }
}

/**
 * `--only=` 指名的突變,這一趟有哪幾個跑不到、為什麼;都跑得到(或沒給)= null。兩種原因分開講:名單裡沒有(打錯字)、名單裡有但分在別片。
 * @param {{ only: string[] | null, ids: string[], shard?: { k: number, n: number } | null, shardOf?: (id: string) => number | undefined }} o `shardOf` = 它分在第幾片;undefined = 這一趟的名單沒有它
 */
export function onlyNotRunning({ only, ids, shard = null, shardOf = () => undefined }) {
  if (!only) return null
  const missing = only.filter((id) => !ids.includes(id))
  const elsewhere = shard ? only.filter((id) => ids.includes(id) && shardOf(id) !== shard.k) : []
  const where = (id) => { const k = shardOf(id); return k == null ? `${id} 不在這一趟要跑的名單裡` : `${id} 在第 ${k}/${shard.n} 片(改用 --shard=${k}/${shard.n})` }
  return [
    missing.length ? `--only 指名的突變不存在:${missing.join(', ')}` : '',
    elsewhere.length ? `--only 指名的突變不在第 ${shard.k}/${shard.n} 片:${elsewhere.map(where).join('、')}` : '',
  ].filter(Boolean).join(';') || null
}

/** 等證據的天花板(不是「已發生」的代理):超過就是儀器失效 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「上限取 10000 毫秒」
export const WAIT_CAP_MS = 10_000
/**
 * 「應該關掉 / 應該清掉」的那件事最多等多久:成立就提早往下;時間到沒成立,那一列判紅。
 * 比 WAIT_CAP_MS 短:對照組每一次「沒有發生」都要等滿它,拉長 = 對照組按次數變慢(2026-12-22 實測:改成 10 秒後 overlay-nested-dismiss 的對照組 9 分鐘還沒跑完)。
 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「上限取 3000 毫秒,是最慢那次的一百六十倍以上」
export const EXPECTED_CHANGE_CAP_MS = 3000
/** 讀焦點前焦點要連續幾個影格不動 */
export const FOCUS_FRAMES = 6

/**
 * 真鍵盤 / 真滑鼠的最小驅動:每個動作之後等版面連續靜止(settleAfterInteraction,全庫同一個預設影格數),
 * 讀焦點之前等焦點連續不動;等不到 = 儀器失效(M37:沒量到 ≠ 沒發生)。
 */
export function makeDriver(page) {
  const settle = async () => {
    const r = await settleAfterInteraction(page, { capMs: WAIT_CAP_MS })
    if (!r.ok) throw new InstrumentError(`版面 ${WAIT_CAP_MS}ms 內等不到靜止(${describeUnsettled(r)})`)
  }
  const focusStable = async () => {
    const r = await waitForFocusStable(page, { frames: FOCUS_FRAMES, capMs: WAIT_CAP_MS })
    if (!r.ok) throw new InstrumentError(`焦點 ${WAIT_CAP_MS}ms 內一直在跳`)
  }
  // 找不到 / 按不到元素是儀器失效(不是產品裁決,也不是通過):把 Playwright 的逾時換成 InstrumentError,報告帶標記
  const guard = async (what, run) => {
    try { await run() } catch (error) {
      if (error && typeof error === 'object' && 'name' in error && error.name === 'TimeoutError') throw new InstrumentError(`${what}(Playwright 逾時)`)
      throw error
    }
  }
  return {
    settle,
    focusStable,
    click: async (selector) => { await guard(`按不到 ${selector}`, () => page.click(selector, { timeout: WAIT_CAP_MS })); await settle(); await focusStable() },
    type: async (text) => { await page.keyboard.type(text); await settle() },
    press: async (key) => { await page.keyboard.press(key); await settle(); await focusStable() },
    focus: async (selector) => { await guard(`找不到要聚焦的 ${selector}`, () => page.focus(selector, { timeout: WAIT_CAP_MS })); await settle(); await focusStable() },
    clearFocused: async () => { await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Backspace'); await settle() },
    /** 等某個條件成立(頁面端函式字串);等不到 = 儀器失效 */
    waitFor: async (fn, label) => {
      await page.waitForFunction(fn, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${WAIT_CAP_MS}ms 內等不到:${label}`) })
      await settle()
    },
  }
}

/** `--root=<dir>`:要量的整棵原始碼(相對 cwd);沒給 = 本 repo。 */
export function resolveSourceRoot(argv = process.argv) {
  const override = argv.find((a) => a.startsWith('--root='))?.slice('--root='.length)
  return override ? resolve(process.cwd(), override) : REPO_ROOT
}

/** 在這棵樹裡,DS 原始碼的目錄。 */
export const dsSourceDir = (root) => resolve(root, 'packages/design-system/src')

/**
 * 這棵樹實際解析到的 Radix 浮層版本,與它的 Popover 是否把點外關閉延到 click 才判(2026-12-03 BL-214)。
 * 照 node 解析順序往上找 node_modules/<名稱>(套件的 exports 不一定開放 package.json,不用 require.resolve),最後退到本 repo 的;
 * dismissable-layer 從 popover 自己的位置解析(巢狀安裝時不一定是頂層那一份)。`deferOutside` 量的是性質本身(popover 的發行檔有沒有
 * 傳 `deferPointerDownOutside: true`),不是拿版號推(M37)。解析不到 = null,呼叫端當儀器失效。
 * `react` = 這棵樹從 DS 原始碼位置解析到的 react 版號(2026-12-07:inner-click-outside 的 popover-dropped-press-unguarded 只在 React 19 的樹上有洞,見該閘)。
 * `popper` / `anchorReasserts`(2026-12-18):popper 從 popover 自己的位置解析(同 dismissable-layer);`anchorReasserts` 量的是性質本身 ——
 * popper 發行檔的 PopperAnchor effect 每次重畫都把錨點交回自己(`virtualRef?.current || ref.current`,1.5.1 起;1.5.0 以前只在 virtualRef 換了物件才交)。
 * DS 的相依範圍下緣(popover ^1.4.1)保證是前者 —— overlay-placement-invariant.mjs A-anchor-element-before-trigger 只把這個值記進實得;不拿版號推(M37)。
 * @returns {{ popover: string|null, layer: string|null, deferOutside: boolean|null, react: string|null, popper: string|null, anchorReasserts: boolean|null }}
 */
export function radixOverlayVersions(root) {
  const find = (from, name) => {
    for (let dir = from; ; dir = dirname(dir)) {
      const p = join(dir, 'node_modules', name, 'package.json')
      if (existsSync(p)) return realpathSync(p)
      if (dirname(dir) === dir) break
    }
    const fallback = join(REPO_ROOT, 'node_modules', name, 'package.json')
    return existsSync(fallback) ? realpathSync(fallback) : null
  }
  const popoverPkg = find(dsSourceDir(root), '@radix-ui/react-popover')
  const layerPkg = popoverPkg ? find(dirname(popoverPkg), '@radix-ui/react-dismissable-layer') : null
  const version = (p) => (p ? JSON.parse(readFileSync(p, 'utf8')).version : null)
  const popoverDist = popoverPkg ? join(dirname(popoverPkg), 'dist/index.mjs') : null
  const deferOutside = popoverDist && existsSync(popoverDist) ? /deferPointerDownOutside:\s*true/.test(readFileSync(popoverDist, 'utf8')) : null
  const popperPkg = popoverPkg ? find(dirname(popoverPkg), '@radix-ui/react-popper') : null
  const popperDist = popperPkg ? join(dirname(popperPkg), 'dist/index.mjs') : null
  const anchorReasserts = popperDist && existsSync(popperDist) ? /virtualRef\?\.current\s*\|\|\s*ref\.current/.test(readFileSync(popperDist, 'utf8')) : null
  return { popover: version(popoverPkg), layer: version(layerPkg), deferOutside, react: version(find(dsSourceDir(root), 'react')), popper: version(popperPkg), anchorReasserts }
}

/**
 * 依賴環境:**點外關閉在按下當下判**的 Radix(2026-12-06,BL-233 合回點)。
 * @radix-ui/react-popover 1.3 / react-dialog 1.3 起把 `deferPointerDownOutside: true` 傳給 DismissableLayer(popover 1.3.2 dist/index.mjs:278、
 * dialog 1.3.2 dist/index.mjs:292),dismissable-layer 1.2 在 true 時把 onPointerDownOutside 延到 click 才派送;false 時在 pointerdown 當下派送
 * (1.2.2 dist/index.mjs handlePointerDown 的 `if (!deferPointerDownOutside || event.button !== 0)` 那一支)= 1.1.11 的時點。
 * DS 的範圍是 `^1.4.1`,這個時點還走得到:左鍵以外的鍵(中鍵)照樣在按下當下判(0.1.0-beta.163 前範圍下緣是 1.1.15,連左鍵都是)。
 * DS 為那個時點寫的守門在左鍵(延到 click)上可能分不出有沒有作用,這個環境讓對照組用左鍵重現那個時點。用法:`bundleDsHarness({ …, depEnv: POINTERDOWN_OUTSIDE_ENV })`;
 * 用它的對照組必須配一趟「同環境、不突變」的乾淨基準(全綠),證明紅是突變造成的、不是環境本身。
 * 這棵樹的發行檔本來就沒有 `deferPointerDownOutside`(= 範圍下緣那種樹)→ 不用改、照原樣;有這個字卻不是 `deferPointerDownOutside: true` → 儀器失效。
 */
export const POINTERDOWN_OUTSIDE_ENV = Object.freeze({
  id: 'pointerdown-outside',
  title: '點外關閉在按下當下判(Radix 對左鍵以外的鍵;popover / dialog 1.3 以前連左鍵也是)',
  filter: /[\\/]node_modules[\\/]@radix-ui[\\/]react-(popover|dialog)[\\/]dist[\\/]index\.mjs$/,
  apply(src, path) {
    const hits = src.match(/deferPointerDownOutside: true/g)?.length ?? 0
    if (hits === 0) {
      if (/deferPointerDownOutside/.test(src)) throw new InstrumentError(`${path}:有 deferPointerDownOutside 卻不是 \`deferPointerDownOutside: true\` —— 套件改了寫法,環境重現不了`)
      return src
    }
    return src.replace(/deferPointerDownOutside: true/g, 'deferPointerDownOutside: false')
  },
})

/**
 * 依賴環境:**Popover 不把自己登記成外層 FocusScope 的分支**(2026-12-07,BL-233 合回點)。
 * @radix-ui/react-popover 1.3 起內容掛上時呼叫 `useFocusScopeBranch(contentNode)`(1.3.2 dist/index.mjs:257),登記進外層 Dialog 提供的分支表
 * (dialog 1.3.2 dist/index.mjs:42 `useFocusScopeBranchRegistry()`;focus-scope 1.3.2 dist/index.mjs:33–37 的 isTargetInScope 認分支)。
 * popover / dialog 1.1.15(DS 範圍 `^1.1.15` 的下緣)與 focus-scope 1.1.7 沒有分支,外層 FocusScope 只認 container.contains;
 * 消費端兩個套件各自照 ^ 範圍解,任一個停在 1.1.x 就沒有這條連結(2026-12-07 實測:只把 dialog 或只把 popover 換成 1.1.15 的發行檔,
 * escape-and-focus-contract 的 return-focus-defer-parked 都剛好紅 F-select-pick-in-dialog;只換 presence / dismissable-layer 不紅)。
 * 拿掉這一行 = 重現沒有連結的那種樹。用法與乾淨基準同 POINTERDOWN_OUTSIDE_ENV。
 * 這棵樹的 popover 發行檔沒有 `useFocusScopeBranch(`(= 範圍下緣那種樹)→ 照原樣;有卻不是剛好一處 `useFocusScopeBranch(contentNode);` → 儀器失效。
 */
export const FOCUS_SCOPE_BRANCH_FLOOR_ENV = Object.freeze({
  id: 'popover-not-focus-scope-branch',
  title: 'Popover 不登記成外層 FocusScope 的分支(Radix popover / dialog 1.3 以前;DS 範圍下緣)',
  filter: /[\\/]node_modules[\\/]@radix-ui[\\/]react-popover[\\/]dist[\\/]index\.mjs$/,
  apply(src, path) {
    const call = 'useFocusScopeBranch(contentNode);'
    const hits = src.split(call).length - 1
    if (hits === 0) {
      if (src.includes('useFocusScopeBranch(')) throw new InstrumentError(`${SELFTEST_STALE_MARKER} ${path}:有 useFocusScopeBranch( 卻不是 \`${call}\` —— 套件改了寫法,環境重現不了`)
      return src
    }
    if (hits !== 1) throw new InstrumentError(`${SELFTEST_STALE_MARKER} ${path}:\`${call}\` 出現 ${hits} 次(應剛好 1 次)—— 環境重現不了`)
    return src.replace(call, '')
  },
})

/**
 * 依賴環境:**Radix 不把 Popover 的錨點交回自己**(BL-911)= `@radix-ui/react-popper` 1.5.0 以前的 PopperAnchor effect:只在 virtualRef 換了物件時通知一次。
 * 1.5.1 起每次重畫都交回(dist/index.mjs:96-101),DS 因此拿掉自己的兩段補救;這個環境把 1.5.1 的那一段改回舊行為,證明上游改回去時檢查會紅。
 * 找不到那一段 → 儀器失效(套件改了寫法)。
 */
export const POPPER_NO_REASSERT_ENV = Object.freeze({
  id: 'popper-anchor-no-reassert',
  title: 'Radix 不把錨點交回自己(react-popper 1.5.0 以前)',
  filter: /[\\/]node_modules[\\/]@radix-ui[\\/]react-popper[\\/]dist[\\/]index\.mjs$/,
  apply(src, path) {
    const block = /const desiredAnchor = virtualRef\?\.current \|\| ref\.current;\s*if \(context\.anchorRef\.current !== desiredAnchor\) \{\s*onAnchorChange\(desiredAnchor\);\s*\}/g
    const hits = src.match(block)?.length ?? 0
    if (hits !== 1) throw new InstrumentError(`${SELFTEST_STALE_MARKER} ${path}:PopperAnchor 交回錨點那一段出現 ${hits} 次(應剛好 1 次)—— 套件改了寫法,環境重現不了`)
    return src.replace(block, 'const next = virtualRef?.current ?? null; if (ref.lastVirtual !== next) { ref.lastVirtual = next; if (next) onAnchorChange(next); }')
  },
})

/**
 * 依賴環境:**範圍滑桿的 Home / End 固定改第一顆 / 最後一顆**(BL-911)= `@radix-ui/react-slider` 1.6.4 以前。
 * 1.7 起改的是正在操作的那一顆(dist/index.mjs 的 onHomeKeyDown / onEndKeyDown 用 `valueIndexToChangeRef.current`);這個環境改回舊行為,證明上游改回去時檢查會紅。
 */
export const SLIDER_FIXED_EDGE_ENV = Object.freeze({
  id: 'slider-home-end-fixed-thumb',
  title: '範圍滑桿的 Home / End 固定改第一顆 / 最後一顆(react-slider 1.6.4 以前)',
  filter: /[\\/]node_modules[\\/]@radix-ui[\\/]react-slider[\\/]dist[\\/]index\.mjs$/,
  apply(src, path) {
    const swap = (from, to) => {
      const hits = src.split(from).length - 1
      if (hits !== 1) throw new InstrumentError(`${SELFTEST_STALE_MARKER} ${path}:\`${from}\` 出現 ${hits} 次(應剛好 1 次)—— 套件改了寫法,環境重現不了`)
      src = src.replace(from, to)
    }
    swap('updateValues(min, valueIndexToChangeRef.current, { commit: true })', 'updateValues(min, 0, { commit: true })')
    swap('updateValues(max, valueIndexToChangeRef.current, { commit: true })', 'updateValues(max, values.length - 1, { commit: true })')
    return src
  },
})

/**
 * React 開發版:esbuild 把 `process.env.NODE_ENV` 定成 production(bundleDsHarness),StrictMode 的「掛載時 effect 多跑一次」只在開發版發生 ——
 * 這裡在打包時把 react / react-dom / scheduler 發行檔裡的 `process.env.NODE_ENV` 換成 "development",只動這三個套件,DS 原始碼與其他依賴照 production。
 * (2026-12-22 由 overlay-placement-invariant.mjs 搬來;下面的 --react19-strict 也用它。)
 */
export const REACT_DEV_ENV = Object.freeze({
  id: 'react-development',
  title: 'React 開發版(StrictMode 的 effect 重跑只在開發版)',
  filter: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/](cjs[\\/])?[^\\/]+\.js$/,
  apply: (src) => src.replace(/process\.env\.NODE_ENV/g, '"development"'),
})
/** 使用端範本裝的 React 19(root `npm ci` 一起裝,版本照鎖檔);整棵樹是 React 18 時(抽驗格),要量 React 19 才有的行為就從這裡解析。 */
export const REACT19_TEMPLATE = Object.freeze({ dir: join(REPO_ROOT, 'apps/template'), packages: ['react', 'react-dom'], major: 19 })

/**
 * `resolveFrom` 寫了 `major` 的:從那裡解析到的真的是那個大版號才往下(BL-1472)。套件解析會一路往上找 —— `apps/template` 沒裝自己那一份時,
 * 拿到的是 repo 根那一份(抽驗的樹就是 React 18),打包照樣成功,量的卻不是要量的版本。看版本、不看裝在哪:範圍內最新的樹整棵就是 React 19,裝在根也算。
 */
function requireMajor({ dir, packages, major }, harnessName) {
  if (!major) return
  const at = createRequire(join(dir, 'package.json'))
  for (const name of packages) {
    let file = null, version = null
    try { file = at.resolve(`${name}/package.json`); version = JSON.parse(readFileSync(file, 'utf8')).version } catch { /* 哪裡都沒裝:下面照樣講 */ }
    if (Number.parseInt(version ?? '0', 10) >= major) continue
    const own = relative(REPO_ROOT, dir)
    throw new InstrumentError(`${harnessName}:這一段要 ${name} ${major},${own}/node_modules 裡沒裝 —— ${file ? `往上找到的是 ${version}(${relative(REPO_ROOT, file)})` : '往上也找不到'};在 repo 根目錄跑 npm ci 就會裝(版本照鎖檔)`)
  }
}

/**
 * `--react19-strict`(2026-12-22,BL-666):同一支閘改在**使用端開發模式**下跑 —— React 19 開發版 + 每個 createRoot 外面包 `<StrictMode>`。
 * 為什麼:React 19 的 StrictMode 掛載時會「拔掉再掛回 ref、effect 清掉再跑一次」,錨點、量尺寸、焦點歸還這類靠 ref / effect 記東西的元件只在這裡壞
 *(BL-277、BL-665 都是使用端先看到);正式模式(不重放 ref / effect)永遠量不到。Storybook 是正式建置,掛了 StrictMode 也不會重放,所以只能在這條車道量。
 * 怎麼跑:任何用 `bundleDsHarness` + `createRoot` 的瀏覽器閘加這個旗標就換過去,閘自己不用改;哪幾支在 CI 也跑這一趟、哪幾支不跑與理由 = scripts/gates/static/ds-range-latest-root.mjs RANGE_LATEST_LANE 的 `strict` 那一格。
 * 有沒有真的換過去由 mountHarness 在頁面上量(React ≥ 19、探針的 ref 掛了 2 次),不成立 = 儀器失效,不會安靜地量回 React 18。
 * 例外:harness **自己**掛「一般模式 / StrictMode」兩面對照的(overlay-placement 的 T、A 列)不能再包一層 —— 一般模式那一掛也變成 StrictMode,
 * 對照就沒了(2026-12-22 PR #201:範圍內最新那棵樹本來就是 React 19,包下去「一般模式 1 次」變 2 次、Activity 2 次變 4 次,那兩列對照紅)。
 * 這種 harness 傳 `ownsReactMode: true`,這個旗標對它不作用;harness 寫到 StrictMode 卻沒宣告 = 儀器失效(不讓對照安靜消失)。
 */
export const REACT19_STRICT = process.argv.includes('--react19-strict')
const STRICT_CLIENT = 'ds-harness:react19-strict-client'
const STRICT_CLIENT_SOURCE = `
import { StrictMode, createElement, version } from 'react'
import { createRoot as createReactRoot } from 'react-dom/client'
const seen = (window.__dsReact19Strict = { version, refAttach: 0 })
const probe = (el) => { if (el) seen.refAttach += 1 }
createReactRoot(document.createElement('div')).render(createElement(StrictMode, null, createElement('span', { ref: probe })))
export function createRoot(container, options) {
  const root = createReactRoot(container, options)
  return { render: (el) => root.render(createElement(StrictMode, null, el)), unmount: () => root.unmount() }
}
`

/**
 * 先在一台機器打包好、別台直接拿來用(每天的 Mac / Windows 檢查:Linux 打包一次,那兩台沒裝 esbuild 與 tailwindcss)。
 * 環境變數 DS_HARNESS_PAGES = 放打包結果的資料夾;沒設就照常當場打包。檔名 = 內容的雜湊:harness、選項、這棵樹每個 .ts / .tsx / .css 套上突變之後的全文,
 * 任何一個字不同就找不到 —— 拿不到別的版本打包的。找不到而這台打包不了 = 儀器失效,不會安靜略過。
 */
async function packed(kind, options, { root, mutate }, make) {
  const dir = process.env.DS_HARNESS_PAGES
  if (!dir) return { text: await make(), changed: false }
  const hash = createHash('sha256').update(JSON.stringify([kind, options]))
  const srcDir = dsSourceDir(root)
  let changed = false
  // 每台機器列檔的順序與分隔符不同:先排好、統一成 '/'
  const files = sourceFiles(srcDir, [], /\.(?:tsx?|css)$/).map((file) => [relative(srcDir, file).split(sep).join('/'), file]).sort(([a], [b]) => (a < b ? -1 : 1))
  for (const [name, file] of files) {
    const src = readFileSync(file, 'utf8'), text = mutate && !name.endsWith('.css') ? mutate(file, src) : src
    changed ||= text !== src
    hash.update(JSON.stringify([name, text.replaceAll('\r\n', '\n')]))
  }
  const file = join(dir, `${kind}-${hash.digest('hex')}.txt`)
  if (existsSync(file)) return { text: readFileSync(file, 'utf8'), changed }
  let text
  try { text = await make() } catch (error) {
    if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    throw new InstrumentError(`${dir} 裡沒有這一份打包好的(${options.harnessName ?? kind}),這台也沒裝打包工具:${firstLine(error)}`)
  }
  mkdirSync(dir, { recursive: true })
  writeFileSync(file, text)
  return { text, changed }
}

/**
 * @param {{ root: string, harness: string, harnessName: string, mutate?: (path: string, src: string) => string, depEnv?: typeof POINTERDOWN_OUTSIDE_ENV | (typeof POINTERDOWN_OUTSIDE_ENV)[], resolveFrom?: { dir: string, packages: string[], major?: number }, ownsReactMode?: boolean }} options
 *   `ownsReactMode` = harness 自己掛一般 / StrictMode 對照(見 REACT19_STRICT 的例外):`--react19-strict` 不再包一層。
 *   harness 的 import 以 DS 原始碼目錄為 resolveDir:寫 `@/design-system/components/...` 或 `./components/...` 都可以。
 *   `resolveFrom`(2026-12-18,BL-665):`resolveFrom.packages` 列的套件(含子路徑,例 `react-dom/client`)不論誰 import,一律從 `dir` 往上解析 ——
 *   整份打包只有一份 React(DS 原始碼、Radix、harness 都拿到同一份)。用途:整棵樹是 React 18 時,要量「只在 React 19 發生」的行為,
 *   改用 `apps/template` 照範本裝的 React 19(overlay-placement-invariant.mjs A 列)。一個都沒解析到 = 儀器失效(沒套上);
 *   寫了 `major` 而解析到的不是那個大版號(那裡沒裝、往上找到別的)= 儀器失效,講清楚缺什麼、怎麼裝。
 * @returns {Promise<string>} 打包好的 IIFE 原始碼
 * @throws {InstrumentError} 打包不起來 = 儀器失效(不是產品裁決):突變函式丟的錯(例:`replaceOnce` 錨點命中 0 次)原樣丟回 ——
 *   InstrumentError 仍是 InstrumentError,各閘接住後印 INSTRUMENT-FAIL、照該閘檔頭寫的結束碼結束;其他打包錯誤(語法錯、解析不到模組)
 *   包成 InstrumentError,訊息取第一行。2026-11-15 前突變錯在 esbuild 外掛裡被包成一般的 `Build failed`,呼叫端認不出來 →
 *   未捕捉例外、exit 1、沒有標記(審查 A 第 1、2 輪)。
 */
export async function bundleDsHarness(options) {
  const { root, mutate, depEnv, resolveFrom, ...rest } = options
  const { text, changed } = await packed('page', { ...rest, strict: REACT19_STRICT, depEnv: [depEnv].flat().map((env) => env?.title), resolveFrom: resolveFrom?.packages }, { root, mutate }, () => bundleNow(options))
  return changed ? brokenOnPurpose(text) : text
}

async function bundleNow({ root, harness, harnessName, mutate, depEnv, resolveFrom, ownsReactMode = false, platform = 'browser', format = 'iife', nodeEnv = 'production' }) {
  const { build } = await import('esbuild')
  const srcDir = dsSourceDir(root)
  if (!ownsReactMode && /\bStrictMode\b/.test(harness)) throw new InstrumentError(`${harnessName}:harness 自己寫了 StrictMode 對照卻沒宣告 ownsReactMode —— 加跑 --react19-strict 時一般模式那一掛會被多包一層、對照失效`)
  const strict = REACT19_STRICT && platform === 'browser' && !resolveFrom && !ownsReactMode
  const envs = [...[depEnv].flat(), strict ? REACT_DEV_ENV : null].filter(Boolean)
  if (strict) {
    if (!harness.includes("'react-dom/client'")) throw new InstrumentError(`${harnessName}:--react19-strict 換不過去 —— harness 沒有 import 'react-dom/client'`)
    harness = harness.replace("'react-dom/client'", `'${STRICT_CLIENT}'`)
    if (!(Number.parseInt(radixOverlayVersions(root).react ?? '0', 10) >= 19)) resolveFrom = REACT19_TEMPLATE
  }
  if (resolveFrom) requireMajor(resolveFrom, harnessName)
  /** 外掛裡突變函式丟的第一個錯(esbuild 只會給我們包過的 Build failed,這裡留原本那一個) */
  let mutateError = null, changed = false
  /** 每個依賴環境改到的發行檔(打包完驗:一個都沒碰到 = 環境沒套上) */
  const envLoaded = new Map(envs.map((env) => [env, 0]))
  /** resolveFrom 改解析到的檔(打包完驗:一個都沒有 = 沒套上) */
  const redirected = []
  const redirectFilter = resolveFrom
    ? new RegExp(`^(${resolveFrom.packages.map((name) => name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|')})(/.*)?$`)
    : null
  let result
  try {
    result = await build({
      stdin: { contents: harness, loader: 'tsx', resolveDir: srcDir, sourcefile: harnessName },
      bundle: true,
      write: false,
      metafile: true,
      // 預設 = 塞進空白頁的 IIFE(瀏覽器閘);`platform: 'node', format: 'cjs'` = node 端 react-dom/server 靜態渲染的閘
      //(i18n-labels-override-invariant.mjs,2026-11-26)—— 同一份原始碼打包與突變外掛,不另寫第二份
      format,
      platform,
      jsx: 'automatic',
      absWorkingDir: root,
      tsconfig: resolve(root, 'packages/design-system/tsconfig.json'),
      nodePaths: [resolve(REPO_ROOT, 'node_modules')],
      logLevel: 'silent',
      define: { 'process.env.NODE_ENV': JSON.stringify(nodeEnv) }, // 'development' = 量開發提醒的段落用
      loader: { '.css': 'empty', '.woff': 'empty', '.woff2': 'empty', '.svg': 'dataurl', '.png': 'dataurl' },
      plugins: [{
        name: 'ds-source-under-test',
        setup(b) {
          if (redirectFilter) {
            b.onResolve({ filter: redirectFilter }, async (args) => {
              if (args.pluginData?.resolveFrom) return null
              const hit = await b.resolve(args.path, { kind: args.kind, resolveDir: resolveFrom.dir, pluginData: { resolveFrom: true } })
              if (hit.errors.length) return { errors: hit.errors }
              redirected.push(hit.path)
              return { path: hit.path }
            })
          }
          if (strict) {
            b.onResolve({ filter: new RegExp(`^${STRICT_CLIENT}$`) }, () => ({ path: STRICT_CLIENT, namespace: 'ds-harness' }))
            b.onLoad({ filter: /./, namespace: 'ds-harness' }, () => ({ contents: STRICT_CLIENT_SOURCE, loader: 'js', resolveDir: srcDir }))
          }
          for (const env of envs) {
            b.onLoad({ filter: env.filter }, (args) => {
              const src = readFileSync(args.path, 'utf8')
              let contents
              try { contents = env.apply(src, args.path) } catch (error) { mutateError ??= error; throw error }
              envLoaded.set(env, envLoaded.get(env) + 1)
              return { contents, loader: 'js', resolveDir: dirname(args.path) }
            })
          }
          // 只接 DS 原始碼(node_modules 走 esbuild 預設);突變在這裡套。錨點找不到時 replaceOnce 丟的 InstrumentError 先記下來,
          // 打包失敗後由下面的 catch 原樣丟回(不靠 esbuild 的錯誤訊息字串辨認)
          b.onLoad({ filter: /\.(tsx|ts)$/ }, (args) => {
            if (!args.path.startsWith(srcDir + sep) || args.path.includes(`${sep}node_modules${sep}`)) return null
            const src = readFileSync(args.path, 'utf8')
            let contents = src
            if (mutate) {
              try { contents = mutate(args.path, src) } catch (error) { mutateError ??= error; throw error }
              changed ||= contents !== src // 帶著 mutate 但原樣交回的,就是現行原始碼
            }
            return { contents, loader: args.path.endsWith('.tsx') ? 'tsx' : 'ts', resolveDir: dirname(args.path) }
          })
        },
      }],
    })
  } catch (error) {
    if (mutateError instanceof InstrumentError) throw mutateError
    if (mutateError) throw new InstrumentError(`${harnessName}:突變套用時出錯:${firstLine(mutateError)}`)
    throw new InstrumentError(`${harnessName}:harness 打包不起來:${error?.errors?.[0]?.text ?? firstLine(error)}`)
  }
  const foreign = foreignModulesInMeta(result.metafile, { cwd: root, root: REPO_ROOT, allow: [root] })
  if (foreign.length) throw new InstrumentError(`${harnessName}:前提不成立:打包進這棵樹與本 repo 以外的 node_modules 檔 ${foreign.length} 個(例 ${foreign.slice(0, 3).join('、')})—— 不是同一份依賴`)
  for (const [env, hits] of envLoaded) if (!hits) throw new InstrumentError(`${SELFTEST_STALE_MARKER} ${harnessName}:依賴環境「${env.title}」沒有碰到任何發行檔(harness 沒打包 popover / dialog?)—— 環境沒套上`)
  if (resolveFrom && !redirected.length) throw new InstrumentError(`${SELFTEST_STALE_MARKER} ${harnessName}:resolveFrom(${resolveFrom.packages.join(' / ')} 從 ${resolveFrom.dir})一個都沒解析到 —— 沒套上`)
  return changed ? brokenOnPurpose(result.outputFiles[0].text) : result.outputFiles[0].text
}

const firstLine = (error) => String(error?.message ?? error).split('\n')[0]

export class InstrumentError extends Error {}
/** 產品丟了例外(產品裁決;判法住 page-exceptions.mjs)。繼承 InstrumentError:各條 lane 加上「哪一趟」、不再領新的,都照原本的走;最外層忘了分的那一支照舊印成儀器失效,不會變成通過 */
export class PageException extends InstrumentError {}

/** 頁面丟出沒接住的例外時印的那一行(產品裁決);判法住 page-exceptions.mjs */
export const pageThrewLine = (said) => `\n✗ 頁面丟出沒接住的例外:${said} —— 產品裁決`
/**
 * 掛上之後沒有人看例外的每一頁:程式結束時還在這裡、又真的丟過,就由這裡判產品紅(結束碼 1)。BL-1599:11 支閘三十多處掛了不看,產品丟了錯照樣綠。
 * 用 `watchPage`(page-exceptions.mjs)自己判的、或故意讓頁面丟錯來量的(`heardPage(page)`),就不在這裡。
 */
const unheard = new Map()
const broken = new Set()
/** 記下這份打包是故意改壞的(對照組):它丟例外不是產品裁決,這道網不管 */
export const brokenOnPurpose = (code) => { broken.add(code); return code }
export const heardPage = (page) => { unheard.delete(page) }
const unheardSaid = []
/** 掛載那一步就丟的:呼叫端認得 PageException、自己印了判定(productLine)就拿掉 */
const unheardAtMount = new Map()
/** PageException 印成產品裁決的那一行 */
export const productLine = (error) => { unheardAtMount.delete(error); return pageThrewLine(error.message) }
function hearLater(page, pageErrors, where, skip) {
  const keep = () => { const one = unheard.get(page); if (one?.pageErrors.length) unheardSaid.push(one) }
  keep() // 同一頁再掛一次:上一次丟過的先留著
  if (!hearLater.on) {
    hearLater.on = true
    process.once('exit', () => {
      const said = [...unheardSaid, ...unheardAtMount.values(), ...[...unheard.values()].filter((one) => one.pageErrors.length)]
      for (const one of said) console.error(pageThrewLine(`${[...new Set(one.pageErrors)].join(' | ')}(掛載「${one.where}」之後;這支沒有自己看)`))
      if (said.length) process.exitCode = 1
    })
  }
  if (skip) unheard.delete(page)
  else unheard.set(page, { pageErrors, where })
}

/** 樹裡所有 .ts / .tsx(略過 node_modules) */
function sourceFiles(dir, out = [], wanted = /\.tsx?$/) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue
    const p = join(dir, entry.name)
    if (entry.isDirectory()) sourceFiles(p, out, wanted)
    else if (wanted.test(entry.name)) out.push(p)
  }
  return out
}

/** 套件的樣式入口(`@import "tailwindcss"` / `"tw-animate-css"`):一律用本 repo 安裝的套件(同 bundleDsHarness 的 nodePaths;基準樹不必裝 node_modules)。 */
function stylePackageEntry(id) {
  const dir = resolve(REPO_ROOT, 'node_modules', id)
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  const style = pkg.exports?.['.']?.style ?? pkg.style
  if (!style) throw new InstrumentError(`樣式套件 ${id} 找不到 style 入口`)
  return resolve(dir, style)
}

/**
 * 候選 class = Tailwind 正式的掃描器從這些原始碼抽出來的字(含 `var(--x)` 裡的 `--x`,標成使用中的主題變數;BL-394)。
 * 掃描器從 `@tailwindcss/vite` 那邊解析,跟真實建置用的是同一份。不自己切字:以前用空白與引號切,class 裡帶引號的(`[&_x[stroke='#ccc']]:…`)會漏編。
 */
let scannerCtor
export function dsCssCandidates(texts) {
  scannerCtor ??= createRequire(createRequire(join(REPO_ROOT, 'package.json')).resolve('@tailwindcss/vite'))('@tailwindcss/oxide').Scanner
  return new Set(new scannerCtor({}).scanFiles([...texts].map((content) => ({ content, extension: 'tsx' }))))
}

/** 這棵樹 DS 原始碼(.ts / .tsx)的全文,依檔案順序;compileDsCss 與閘共用同一份清單。 */
export function dsSourceTexts(root) {
  return sourceFiles(dsSourceDir(root)).map((file) => readFileSync(file, 'utf8'))
}

/**
 * 把這棵樹的 DS 樣式(`packages/design-system/src/styles/tokens.css` = consumer 的唯一樣式入口)用 tailwindcss 原始碼編成 CSS 字串。
 * 候選 class = 樹裡所有 .ts / .tsx + `extraSources`(harness 原始碼),由 `dsCssCandidates` 抽字 —— 跟真實建置(Storybook / 產品的 @source 掃描)同一支掃描器,
 * 量測頁才會跟真實畫面一樣(閘 scripts/tools/ds-harness-theme-vars-invariant.mjs)。`pickCandidates` 只給那支閘的對照組換成修前的切法。
 * 量具可信度由各閘的突變證明(會紅的突變 = 那幾條 class 真的有編進來);這裡不做 lightningcss 壓平 —— Chromium 原生支援巢狀,
 * 選擇器的權重與產出順序和 build:lib 相同(`:is()` 取最高權重)。
 * `entry`(相對 repo 根的樣式檔)= 改從那一支編起:量範例頁時給 `.storybook/storybook.css`,範例頁自己的樣式才在;`appendCss` 接在最後面(對照組用;沒給 `entry` 也一樣)。
 */
export async function compileDsCss(options) {
  const { root, pickCandidates, ...rest } = options
  return pickCandidates ? compileNow(options) : (await packed('css', rest, { root }, () => compileNow(options))).text
}

async function compileNow({ root, extraSources = [], pickCandidates = dsCssCandidates, entry, appendCss = '' }) {
  const { compile } = await import('tailwindcss')
  const srcDir = dsSourceDir(root)
  const candidates = pickCandidates([...dsSourceTexts(root), ...extraSources])
  const entryPath = entry && resolve(root, entry)
  const loadStylesheet = async (id, base) => {
    const path = id.startsWith('.') || id.startsWith('/') ? resolve(base, id) : stylePackageEntry(id)
    return { path, base: dirname(path), content: readFileSync(path, 'utf8') + (path === entryPath ? appendCss : '') }
  }
  const compiler = entryPath
    ? await compile(`@import "${entryPath}";\n`, { base: dirname(entryPath), loadStylesheet })
    : await compile(`@import "tailwindcss" source(none);\n@import "./tokens.css";\n${appendCss}`, { base: join(srcDir, 'styles'), loadStylesheet })
  return compiler.build([...candidates])
}

/**
 * 量「畫好之後字型檔才到」用的寬字(base64):Storybook 自帶的一套,掛的時候 `sizeAdjust: '150%'`、名字用 DS 字型清單的第一個。
 * 掛的時候用網址(`url(data:font/woff2;base64,…)`):直接給位元組時,瀏覽器不發「載完」的通知(loadingdone)。
 */
export const wideTestFont = () => readFileSync(join(REPO_ROOT, 'node_modules/storybook/assets/browser/nunito-sans-regular.woff2')).toString('base64')

/** 突變錨點必須剛好命中一次:命中 0 次 = 原始碼改了、突變沒套上(儀器失效,不得讓「沒突變」看起來像「突變也綠」)。
 *  訊息帶 SELFTEST-STALE:每次都紅、重跑沒用(BL-403;ci-instrument-rerun 據此不自動重跑)。 */
export function replaceOnce(src, pattern, replacement) {
  const hits = src.match(new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`))?.length ?? 0
  if (hits !== 1) throw new InstrumentError(`${SELFTEST_STALE_MARKER} 突變錨點命中 ${hits} 次(應為 1):${pattern} —— 原始碼改了,selftest 的突變要跟著改`)
  return src.replace(pattern, replacement)
}

/** 把「哪個檔 + 怎麼改」組成 bundleDsHarness 用的 mutate(檔名相對 DS 原始碼目錄)。 */
export function mutantFor(root, file, apply) {
  const target = resolve(dsSourceDir(root), file)
  let applied = false
  const mutate = (path, src) => {
    if (path !== target) return src
    applied = true
    return apply(src)
  }
  mutate.assertApplied = () => { if (!applied) throw new InstrumentError(`${SELFTEST_STALE_MARKER} 突變目標 ${file} 沒被打包進 harness —— 突變沒套上`) }
  return mutate
}

/** 等一個元素出現。沒等到 = false。頁面丟過例外的不等滿:再給 1 秒還沒出現就算沒出現(丟過就是產品紅,等滿也不會改判) */
export async function untilDrawn(page, selector, pageErrors, capMs, state = 'visible') {
  const end = Date.now() + capMs
  for (let threw = false; ;) {
    const left = end - Date.now()
    const seen = await page.waitForSelector(selector, { state, timeout: Math.max(1, Math.min(left, 1000)) }).then(() => true, (error) => (error?.name === 'TimeoutError' ? null : false))
    if (seen !== null) return seen
    if (threw || left <= 1000) return false
    threw = pageErrors.length > 0
  }
}

/**
 * 寫入空白頁、塞 bundle、等 harness 掛好(選擇器)。頁面例外收進陣列,由呼叫端判成產品紅(page-exceptions.mjs)。
 * 沒掛好而且頁面丟過例外 = 產品一載入就壞:丟 PageException。故意改壞的那份不算(它壞掉不是產品裁決)。呼叫端沒有自己分的,由上面那道網在程式結束時判產品紅。
 */
export async function mountHarness(page, code, readySelector, { capMs = 10_000 } = {}) {
  const pageErrors = []
  const onError = (e) => pageErrors.push(String(e?.message || e))
  page.on('pageerror', onError)
  await page.goto('about:blank')
  await page.setContent('<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"></head><body><div id="root"></div></body></html>')
  await page.addScriptTag({ content: code })
  if (!await untilDrawn(page, readySelector, pageErrors, capMs)) {
    const alive = pageErrors.length && await page.evaluate(() => true).catch(() => false)
    if (!alive || broken.has(code)) throw new InstrumentError(`harness 沒有渲染出來${pageErrors.length ? `(頁面例外:${pageErrors[0]})` : ''}`)
    const said = [...new Set(pageErrors)].join(' | '), error = new PageException(`${said};harness 沒有渲染出來`)
    unheardAtMount.set(error, { pageErrors: [said], where: readySelector })
    hearLater(page, [], readySelector, true)
    throw error
  }
  hearLater(page, pageErrors, readySelector, broken.has(code))
  if (REACT19_STRICT && code.includes('__dsReact19Strict')) {
    const ok = await page.waitForFunction(() => Number.parseInt(window.__dsReact19Strict?.version ?? '0', 10) >= 19 && window.__dsReact19Strict.refAttach === 2, null, { timeout: capMs }).then(() => true, () => false)
    if (!ok) throw new InstrumentError(`--react19-strict 沒有真的套上:${JSON.stringify(await page.evaluate(() => window.__dsReact19Strict ?? null))}(要 React ≥ 19、探針 ref 掛 2 次)`)
  }
  return { pageErrors, dispose: () => page.off('pageerror', onError) }
}
