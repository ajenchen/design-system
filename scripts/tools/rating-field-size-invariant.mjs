#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Rating/rating.spec.md#Size 「**元件只有內容高,列高交給所在的列**(同裸 Switch / 裸 Checkbox)」 sha:2c0b38376fdb
 * @implements packages/design-system/src/components/Rating/rating.spec.md#Size 「都不吃 `--field-height-*` 容器」 sha:2c0b38376fdb
 * @implements packages/design-system/src/components/Rating/rating.spec.md#Size 「可以點的評分根元素靠行頂(`align-top`)」 sha:2c0b38376fdb
 * @implements packages/design-system/src/components/Rating/rating.spec.md#Size 「唯讀精簡版有字,照字的基線放,不加」 sha:2c0b38376fdb
 * @implements-reviewed 2026-12-20: 0.1.0-beta.168 BL-609 規格核對必修 1 在「放進一段文字的行框裡」那一段末尾補兩句(比一行字高的星列由那一行的主人收、星列寫著 data-rating-stars 與 --rating-star-size,由 description-item-first-line-invariant 守);本檔宣告引的四句一字未改,根節點 class 的判定不用改
 * @gate-contract
 *   保證: Rating 的尺寸模型逐字符合 rating.spec.md「Size」——(1) 元件只有內容高:根節點**沒有** `h-field-*` / `min-h-field-*` 容器 class,
 *         列高交給所在的列(Field 槽 / 表格 / 列);(2) 尺寸解析序:consumer 明傳 size 最優先 → Field 明確指定的 size → 表格 surface size →
 *         預設 md(Field 內外同一個預設,同 Switch / Checkbox;全序住 field-controls.spec.md「Field context cascade」表 size 列,
 *         其中「所在區域」那一層(區域清單住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」)由 check-field-cascade-resolve 的 REGION_SIZE_TABLE 量,本閘不量);(3) 沒有 xs:型別不收(2026-09-27 退役;執行期轉 sm 的相容映射
 *         2026-11-15 拿掉,0.x 相容政策 —— 這一格隨之移除);(4) 放進一段文字的行框裡(BL-609):可以點的評分(role=slider)根節點帶 `align-top`,
 *         唯讀精簡版(role=img、有字)不帶。
 *   紅: 任一格的 `data-size` 與判定表不符、根節點帶容器高度 class、或缺 data-size、可以點的評分沒有 align-top、唯讀精簡版帶了 align-top → exit 1,指名那一格。
 *       歷史紅燈:2026-07-29 `b644488f` 改 useResolvedFieldSize 優先序後,Rating 無條件 fallback 'xs' → Field 內沒指定 size 的評分
 *       靜默變 xs 兩個月;2026-09-27 抓到(user:「用field的地方一定要照規定吧？」「反正就是要遵照 field 的設計原則」),同日 xs 整個退役、
 *       容器高改成內容高(user:「我反而覺得其跟 switch 和 checkbox 十分接近的邏輯」)。
 *   綠: 九格全部符合判定表且沒有容器 class。`--selftest`:判定函式吃「有人把 fallback 改回 'sm'」的形狀必紅並指名 fieldDefault / standalone;
 *       吃「有人把 h-field-md 加回根節點」的形狀必紅;吃「拿掉 align-top」(BL-609 修前)必紅每個 slider 格、「唯讀精簡版加上 align-top」只紅 fieldReadonly;
 *       吃正確形狀必綠;空結果每格都紅;且探針分得出 sm / md / lg(對照組:standaloneSm → sm、fieldLg → lg)與兩種根節點(standalone = slider 沒有字、fieldReadonly = img 有字)。
 *   不涵蓋: align-top 在行框裡的幾何(盒底不再坐在基線上)—— class 是代理;改前改後由 0.1.0-beta.168 align 包交件實量
 *       (設計規格表格格子 sm 22.59 → 21.09、md 26.59 → 23、lg 26.59 → 24.59),Avatar 同一條由 description-item-first-line 水平那一面量。
 *   量法: esbuild 把 TSX 探針打包成 node 可跑的 CJS(css 當空模組),react-dom/server 靜態渲染,讀根節點(role=slider / role=img)的
 *         `data-size` 與 class。純靜態、與瀏覽器 / 建置無關,重複跑結果恆等。幾何(Field 槽置中)不在本閘,由 visual-assertions 與基準圖看。
 */
import { spawnSync } from 'node:child_process'
import { writeFileSync, existsSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../lib/direct-run.mjs'
import { foreignModulesInMetafile, repoScratchDir } from '../lib/repo-scratch.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const ESBUILD = path.join(ROOT, 'node_modules', '.bin', 'esbuild')

/** 判定表:每格要保證的性質(逐字)→ 根節點 data-size。 */
export const EXPECTED = {
  fieldDefault: 'md',      // <Field> 沒指定 size → md(Field 預設;spec「Field 內跟 Field size」)
  fieldReadonly: 'md',     // <Field mode="readonly"> 沒指定 size → 唯讀精簡版仍 md
  fieldSm: 'sm',           // <Field size="sm"> → sm
  fieldLg: 'lg',           // <Field size="lg"> → lg
  fieldSmExplicitLg: 'lg', // <Field size="sm"> 內明傳 lg → lg(prop 最優先)
  standalone: 'md',        // Field 外沒傳 size → md(同 Switch / Checkbox;沒有 standalone 專用預設)
  standaloneSm: 'sm',      // Field 外明傳 sm → sm
  surfaceLg: 'lg',         // 表格 surface size lg、無 Field → lg(field-context surface-size 序)
  fieldInSurfaceLg: 'md',  // surface lg 裡再包一個沒指定 size 的 Field → Field 預設 md 先於 surface(field-context 解析序;實務 cell 不包 Field,邊界格)
}
const CONTAINER_CLASS = /\b(?:min-)?h-field-(?:xs|sm|md|lg)\b/
// 靠行頂(rating.spec.md「Size」的「放進一段文字的行框裡」,BL-609):可以點的評分(role=slider)根節點帶 align-top;唯讀精簡版(有字)不帶
const LINE_TOP_CLASS = /(?:^|\s)align-top(?:\s|$)/

/** 純函式:拿到「每格根節點 {size, cls}」→ 回傳不符的格。呼叫端與 selftest 都消費這一支(M37:判斷式只有一份)。 */
export function judge(results) {
  const failures = []
  for (const [key, want] of Object.entries(EXPECTED)) {
    const r = results[key]
    if (!r || typeof r !== 'object') { failures.push(`${key}: 沒量到根節點`); continue }
    if (typeof r.size !== 'string' || !r.size) failures.push(`${key}: 根節點缺 data-size`)
    else if (r.size !== want) failures.push(`${key}: 期望 data-size=${want},實際 ${r.size}`)
    if (typeof r.cls === 'string' && CONTAINER_CLASS.test(r.cls)) failures.push(`${key}: 根節點仍帶容器高度 class(${r.cls.match(CONTAINER_CLASS)[0]})—— 元件只能有內容高`)
    if (r.role === 'slider' && !LINE_TOP_CLASS.test(r.cls ?? '')) failures.push(`${key}: 可以點的評分根節點沒有 align-top —— 放進一段文字的行框裡會照基線放、多出字母下伸那一截`)
    if (r.role === 'img' && r.text && LINE_TOP_CLASS.test(r.cls ?? '')) failures.push(`${key}: 唯讀精簡版(有字)根節點帶了 align-top —— 它要照字的基線放`)
    if (r.role !== 'slider' && r.role !== 'img') failures.push(`${key}: 根節點 role 不是 slider / img(實際 ${r.role ?? '無'})`)
  }
  return failures
}

const PROBE = `
import { renderToStaticMarkup } from 'react-dom/server'
import { Rating } from '@/design-system/components/Rating/rating'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { FieldSurfaceSizeProvider } from '@/design-system/components/Field/field-context'

function root(html: string): { size: string | null; cls: string | null; role: string | null; text: boolean } | null {
  const i = html.search(/role="(slider|img)"/)
  if (i < 0) return null
  const start = html.lastIndexOf('<', i)
  const end = html.indexOf('>', i)
  const tag = html.slice(start, end + 1)
  const size = tag.match(/data-size="([^"]*)"/)
  const cls = tag.match(/class="([^"]*)"/)
  const role = tag.match(/role="([^"]*)"/)
  // 根節點裡有沒有字(唯讀精簡版有數值):去掉標籤後剩下的字
  const text = html.slice(end + 1).replace(/<[^>]*>/g, '').trim().length > 0
  return { size: size ? size[1] : null, cls: cls ? cls[1] : null, role: role ? role[1] : null, text }
}
const R = (p: Record<string, unknown> = {}) => <Rating value={4} aria-label="滿意度" {...p} />
const cases: Record<string, JSX.Element> = {
  fieldDefault: <Field><FieldLabel>滿意度</FieldLabel>{R()}</Field>,
  fieldReadonly: <Field mode="readonly"><FieldLabel>滿意度</FieldLabel>{R()}</Field>,
  fieldSm: <Field size="sm"><FieldLabel>滿意度</FieldLabel>{R()}</Field>,
  fieldLg: <Field size="lg"><FieldLabel>滿意度</FieldLabel>{R()}</Field>,
  fieldSmExplicitLg: <Field size="sm"><FieldLabel>滿意度</FieldLabel>{R({ size: 'lg' })}</Field>,
  standalone: R(),
  standaloneSm: R({ size: 'sm' }),
  surfaceLg: <FieldSurfaceSizeProvider size="lg">{R()}</FieldSurfaceSizeProvider>,
  fieldInSurfaceLg: <FieldSurfaceSizeProvider size="lg"><Field><FieldLabel>滿意度</FieldLabel>{R()}</Field></FieldSurfaceSizeProvider>,
}
const warns: string[] = []
const origWarn = console.warn
console.warn = (...a: unknown[]) => { warns.push(a.map(String).join(' ')) }
const out: Record<string, unknown> = {}
for (const [k, el] of Object.entries(cases)) out[k] = root(renderToStaticMarkup(el))
console.warn = origWarn
process.stdout.write(JSON.stringify({ out, warns }))
`

function measure() {
  if (!existsSync(ESBUILD)) throw new Error(`找不到 esbuild:${ESBUILD}(先 npm install)`)
  // 探針放在 repo 的 tmp/ 底下:esbuild 從探針所在資料夾往上找裸模組,放 os.tmpdir() 會先讀到暫存目錄上層剛好有的 node_modules
  //(0.1.0-beta.167 實例:上層一份別的 react → 兩份 React、Invalid hook call;scripts/lib/repo-scratch.mjs)
  const dir = repoScratchDir('rating-field-size-')
  try {
    const src = path.join(dir, 'probe.tsx')
    const bundle = path.join(dir, 'probe.cjs')
    const meta = path.join(dir, 'meta.json')
    writeFileSync(src, PROBE)
    const env = { ...process.env, NODE_PATH: path.join(ROOT, 'node_modules'), NODE_ENV: 'development' }
    const build = spawnSync(ESBUILD, [src, '--bundle', '--platform=node', '--format=cjs', '--jsx=automatic', `--tsconfig=${path.join(ROOT, 'tsconfig.app.json')}`, '--loader:.css=empty', '--log-level=warning', '--define:process.env.NODE_ENV="development"', `--metafile=${meta}`, `--outfile=${bundle}`], { cwd: ROOT, encoding: 'utf8', env })
    if (build.status !== 0) throw new Error(`esbuild 打包失敗:\n${build.stderr}`)
    // 前提檢查(共用的那一份;scripts/lib/repo-scratch.mjs):打包進去的 node_modules 檔都要是 repo 那一份,借到 repo 上層的 = 儀器失效
    const foreign = foreignModulesInMetafile(meta, { cwd: ROOT })
    if (foreign.length) throw new Error(`前提不成立(儀器失效):探針打包進 repo 以外的 node_modules 檔 ${foreign.length} 個(例 ${foreign.slice(0, 3).join('、')})—— 不是 repo 那一份依賴`)
    const run = spawnSync(process.execPath, [bundle], { cwd: ROOT, encoding: 'utf8', env })
    if (run.status !== 0) throw new Error(`探針執行失敗:\n${run.stderr}`)
    const json = run.stdout.trim()
    if (!json) throw new Error('探針沒有輸出(儀器失效)')
    return JSON.parse(json)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function selftest() {
  let ok = true
  const good = Object.fromEntries(Object.entries(EXPECTED).map(([k, v]) => [k, k === 'fieldReadonly'
    ? { size: v, cls: 'inline-flex items-center whitespace-nowrap gap-1 text-body', role: 'img', text: true }
    : { size: v, cls: 'inline-flex items-center gap-1 rounded-md align-top', role: 'slider', text: false }]))
  // 1. 「有人把 fallback 改回 'sm'」→ Field 內沒指定與 standalone 都變 sm → 必紅並指名那兩格
  const fallbackSm = { ...good, fieldDefault: { ...good.fieldDefault, size: 'sm' }, standalone: { ...good.standalone, size: 'sm' } }
  const f1 = judge(fallbackSm)
  if (!(f1.length === 2 && f1.some((s) => s.startsWith('fieldDefault')) && f1.some((s) => s.startsWith('standalone:')))) { console.error('✗ selftest:fallback 改回 sm 的形狀應紅兩格,實際:', f1); ok = false }
  // 2. 「有人把 h-field-md 加回根節點」→ 必紅
  const container = { ...good, fieldDefault: { ...good.fieldDefault, cls: 'inline-flex items-center gap-1 h-field-md rounded-md align-top' } }
  const f2 = judge(container)
  if (!(f2.length === 1 && /容器高度 class/.test(f2[0]))) { console.error('✗ selftest:根節點帶 h-field-md 應紅,實際:', f2); ok = false }
  // 2b. 「可以點的評分拿掉 align-top」(BL-609 修前)→ 每個 slider 格都紅;「唯讀精簡版加上 align-top」→ 只有 fieldReadonly 紅
  const noTop = Object.fromEntries(Object.entries(good).map(([k, v]) => [k, v.role === 'slider' ? { ...v, cls: v.cls.replace(' align-top', '') } : v]))
  const f2b = judge(noTop)
  const sliderKeys = Object.keys(good).filter((k) => good[k].role === 'slider')
  if (!(f2b.length === sliderKeys.length && sliderKeys.every((k) => f2b.some((s) => s.startsWith(`${k}:`) && /align-top/.test(s))))) { console.error('✗ selftest:拿掉 align-top 的形狀應紅每個 slider 格,實際:', f2b); ok = false }
  const readonlyTop = { ...good, fieldReadonly: { ...good.fieldReadonly, cls: `${good.fieldReadonly.cls} align-top` } }
  const f2c = judge(readonlyTop)
  if (!(f2c.length === 1 && f2c[0].startsWith('fieldReadonly:'))) { console.error('✗ selftest:唯讀精簡版帶 align-top 應只紅 fieldReadonly,實際:', f2c); ok = false }
  // 3. 正確形狀必綠;缺 data-size 必紅;空結果每格都紅
  if (judge(good).length !== 0) { console.error('✗ selftest:正確形狀應綠,實際:', judge(good)); ok = false }
  if (!judge({ ...good, fieldLg: { ...good.fieldLg, size: null } }).some((s) => /缺 data-size/.test(s))) { console.error('✗ selftest:缺 data-size 應紅'); ok = false }
  if (judge({}).length !== Object.keys(EXPECTED).length) { console.error('✗ selftest:空結果應每格都紅'); ok = false }
  // 4. 儀器有眼睛:真的渲染一次,standaloneSm 與 fieldLg 必須讀到不同的 data-size
  const { out } = measure()
  if (!(out.standaloneSm?.size === 'sm' && out.fieldLg?.size === 'lg')) { console.error('✗ selftest:對照組失敗 —— standaloneSm / fieldLg 應分別讀到 sm / lg,實際:', out.standaloneSm, '/', out.fieldLg); ok = false }
  // 4b. 探針分得出兩種根節點:standalone 是可以點的(slider、沒有字),fieldReadonly 是唯讀精簡版(img、有字)
  if (!(out.standalone?.role === 'slider' && out.standalone?.text === false && out.fieldReadonly?.role === 'img' && out.fieldReadonly?.text === true)) { console.error('✗ selftest:對照組失敗 —— standalone 應讀到 slider / 沒有字、fieldReadonly 應讀到 img / 有字,實際:', out.standalone, '/', out.fieldReadonly); ok = false }
  console.log(ok ? '✅ rating-field-size selftest PASS' : '❌ rating-field-size selftest FAIL')
  return ok
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  if (process.argv.includes('--selftest')) process.exit(selftest() ? 0 : 1)
  const { out } = measure()
  const failures = judge(out)
  for (const [k, v] of Object.entries(out)) console.log(`  ${k.padEnd(18)} data-size=${v?.size ?? '(無)'}${v?.cls && CONTAINER_CLASS.test(v.cls) ? '  ⚠ 容器 class' : ''}`)
  if (failures.length) { console.error('❌ rating-field-size FAIL:\n  ' + failures.join('\n  ')); process.exit(1) }
  console.log('✅ rating-field-size PASS(元件只有內容高;本閘量的幾格:prop > Field 明確 size > surface > md,所在區域那一層由 check-field-cascade-resolve 量)')
}
