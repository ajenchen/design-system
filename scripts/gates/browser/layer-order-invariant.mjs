#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#疊放順序 「拖曳元件放在 Dialog / Sheet / FileViewer / Popover / AI agent 浮層裡也跟整頁比、在 Tooltip 與 Toast 之上,不被那一層裁切」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#疊放順序 「元件不直接寫 `<DragOverlay>`(閘 S6)」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#疊放順序 「全 DS **唯一一張**層級表(SSOT):`packages/design-system/src/` 裡每一處 `z-*` utility、`zIndex`、`z-index` 都登記在這裡」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#疊放順序 「局部列的**數字**值 ≤ 20(變數值見下兩條);全域列逐列遞增、每列一個值。」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#疊放順序 「局部列用**變數**(值由項目數決定、沒有上限)時,那一列必須自成疊放脈絡(`isolate`)把它圈住」
 * @implements packages/design-system/src/components/Toast/toast.spec.md#層級 「與 Toast 重疊時,提示在上、整塊看得到」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#疊放順序 「**畫在遮罩上面的就能操作,遮罩底下的不能**(2026-12-16 修正,BL-481):modal(Dialog、Sheet、FileViewer 的一般 modal)開著時,擋外部指標的是遮罩本身 —— 遮罩底下的(頁面內容、第 1–6 列)點不到、滑過沒有反應;畫在遮罩上面的 DS 元素(Toast、Tooltip、從 modal 裡開的浮層)照常可點、可滑過(Toast 滑過暫停倒數),按它們也不算「點外面」、不關 modal。」
 * @implements packages/design-system/src/components/Toast/toast.spec.md#層級 「**畫在上面就操作得到**(2026-12-16 修正,BL-481):modal(Dialog、Sheet、FileViewer)開著時 Toast 照常可點(action、右上 ×)、指標滑過暫停倒數,點它不算點外面、不關 modal;遮罩底下的照舊點不到。」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#A11y 預設 「- **畫在遮罩上面的照常可操作**(2026-12-16 修正,BL-481;Sheet、FileViewer 同一條):Dialog 開著時遮罩底下的點不到,畫在遮罩上面的 Toast 照常可點、可滑過,按它不算點外面、不關 Dialog;改動前 Radix 把整頁設成點不到,Toast 跟著點不到 = 漂移。」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#疊放順序 「ScrollArea 與 AppShell 主內容區**不圈住**捲動內容:放在裡面的全螢幕層(`fixed`)要蓋得過右側面板與 AI 入口鈕」
 * @gate-contract
 *   保證: 全 DS 只有一張疊放順序表(tokens/elevation/elevation.spec.md「疊放順序」),而且程式與它一致、真的照它疊:
 *        S(靜態)packages/design-system/src 每一處 z 值都登記在表上(值 + 成員檔)—— `z-*` utility、`zIndex` 物件鍵 / 簡寫 / JSX 屬性、
 *          `style.zIndex =`、`setProperty('z-index', …)`、字串與樣板裡的 CSS `z-index:`、沒寫 `zIndex` 的 `<DragOverlay>`(= 從已安裝的
 *          @dnd-kit/core 讀到的預設值);表上每個成員、每個值都還有人在用(不過期);全域列逐列遞增、每列一個值;局部列的數字 ≤ 20 且低於
 *          最低的全域列,局部列的非數字值只能是 CONTAINED_LOCAL 裡的(D 量過的變數,或已知有界的運算式);拖曳影像 > Tooltip > Toast > 第 3–7 列
 *         (表上的值);並存 modal < AI agent 浮層遮罩 < AI agent 浮層(BL-218);
 *          S6 `<DragOverlay>` 只寫在 lib/drag-overlay-portal.tsx(它經 portal 掛到 body,表的第 10 列;2026-12-20 BL-023)—— 元件直接寫一個 = 那份拖影又回到就地渲染。
 *        R(真建置)A 入口鈕的提示「問我或推走我」與 Toast 重疊時整塊看得到(提示內多點 elementFromPoint 全命中提示);
 *          B Dialog 裡的提示「關閉」疊在 Toast 上;C Toast 蓋在一般 Dialog 的遮罩與本體(z-50)、AI agent 浮層(z-[45])之上;
 *          D 每一顆用變數疊放的頭像 / Tag(值 = 項目數 + 1,沒有上限),所在那一列(最近的有盒子的祖先)自成疊放脈絡 ——
 *            Combobox 四模式(編輯 / 檢視 / 唯讀 / 停用)、Combobox 在 DataTable 裡、DataTable「專案排程全功能整合」、AgentPanel 附件列、
 *            PeoplePicker 頭像堆疊(寬度貼合內容 × 多人);CONTAINED_LOCAL 標 D 的每個變數都必須真的量到過;
 *          E 並存 modal 的本體(Dialog、FileViewer 傳 persistentElements)z-index = 40,一般 FileViewer = 50;
 *          C3 畫在遮罩上面的就能操作、遮罩底下的不能(2026-12-16,BL-481;elevation.spec.md「疊放順序」「畫在遮罩上面的就能操作」):
 *            一般 Dialog 開著時,不注入任何樣式 —— Toast 正中央打到 Toast 本身、真指標滑過 Toast 讓 sonner 暫停倒數(data-expanded)、
 *            真的點 Toast 落在 Toast 上而且對話框還開著、遮罩蓋在觸發鈕「建立專案」上面(那一點的命中堆疊遮罩排在觸發鈕前面、最上面不是觸發鈕)。
 *          F 容器裡拖曳(2026-12-20,BL-023;elevation.spec.md「疊放順序」第 10 列):對話框裡的 DataTable 拖起一列 —— 拖影外層掛在 body 底下;
 *            body 底下放一層 Toast 列的值(表上讀,`z-[60]`)蓋住拖影,拖影盒子在視窗內的每個取樣點都打到拖影(含超出對話框的部分)。
 *            這則 story 沒有 Toaster,所以用同值的一層代替真 Toast:比的是「拖影跟整頁比、在 Toast 那一層之上」,不是 sonner 本身(sonner 在整頁那一層由 A / B / C 量)。
 *          G 主內容區裡的全螢幕層(原始碼段,不需要 storybook;2026-12-24):層直接放 `<main>` 或放在主內容區的 ScrollArea 裡,
 *            沒聚焦與焦點停在捲動區時都蓋住右側面板與 AI 入口鈕;ScrollArea 的捲軸與焦點框圖層在 z 1 的黏頂列上面;ScrollArea 捲到外層頁面 z 2 的黏頂頁首底下時,框圖層不畫到頁首上;動作選單的子選單(每一層)打得開、看得到字、點得到,打開後主選單的樣子不變。
 *          H 產品自己加的 class(原始碼段;2026-12-25):名片、提示、彈出面板、動作選單、子選單、決策卡加自己的 class 時陰影還在、框外跟沒加的逐像素一樣,名片與彈出面板寫 `shadow-none`(帶 `!`、帶條件也算)或 style 時拿得掉,提示與動作選單、子選單的陰影在行內、只有帶 `!` 或 style 拿得掉;任意沒列到的 class 都跟陰影沒拆開時逐像素一樣;決策卡的位置、`z-*`、`max-h-*` 有作用。
 *            AI 入口鈕的 `hidden` 與 `style`(藏起來、濾鏡、位置、間距、縮放)整顆有作用、看得到的地方點得到,`z-50` 與產品自己 CSS 的 z-index 都壓得過 z 30 的東西。
 *   紅: 任一條不符 → exit 1。`--selftest` 每個對照組都必須紅在它該紅的地方,少一個 = 量具沒在量它宣稱的東西 → exit 1:
 *       S:在原始碼注入未登記的值 / 在未登記的檔用已登記的值 / 拿掉一個成員 / 把 Toast 的值改到 Tooltip 之上 / 局部列塞 35 / 程式不再用某個登記值 /
 *         拖曳影像壓到 Tooltip 之下;同一個未登記值換六種非 utility 寫法注入(JSX 屬性、setProperty、cssText、樣板 CSS、簡寫、style['z-index'])、
 *         未登記的檔放一個沒寫 zIndex 的 <DragOverlay>,掃描器每一種都必須看得到;反向:`{ zIndex: '70' }` 必須正規化成已登記的 70;
 *         局部列塞一個沒量過的變數 `var(--chip-stack-z)`(S4);tree-view.tsx 直接寫一個 `<DragOverlay zIndex={999}>`(S6);
 *       R:把 Toast 清單釘回 sonner 內建的 999999999(A、B 必紅)、壓到 44(C 必紅);在頁面上拿掉每一列的 isolation(D 每一則都必紅);
 *         把並存本體改成 50、一般本體改成 40(E 每一則都必紅);拿掉遮罩的 data-modal-mask(= 拿掉修正,body 回到 Radix 的 pointer-events:none;
 *         C3 必紅)、遮罩不吃指標(C3b,只在 --selftest 跑;遮罩底下那一格必紅)、把拖影外層搬回對話框裡(= 修前就地渲染;F 必紅)。
 *       story 開不起來、30 秒內等不到該步的元素 / 版面不靜止、提示與 Toast 根本沒重疊 = 儀器失效(INSTRUMENT-FAIL,不是產品裁決,也不算通過);
 *       訊息點名是哪一步(A1…、B1…、C1.1…、C2.1…)、那一步等了多久,並附上那一刻的 Dialog / Toast / 浮層 / 焦點 / 代理面板狀態。
 *   綠: 沒改壞時全部綠;每一步都等**元素本身**(Toast 出現、提示出現、Dialog 卸載、面板換成浮層、sonner 的暫停旗標),再等版面連續
 *       10 個影格靜止才量,不用固定睡眠當「已出現」的代理;30 秒只是天花板。量測期間 Toast 用 sonner 自己的暫停條件留住
 *      (holdToast),不靠「機器夠快、4 秒內量完」。
 *
 * 由來:Toast 與 Tooltip 原本不在任何層級規則裡,sonner 內建 `z-index: 999999999` 蓋過一切,提示也不例外 —— 回報時(10-13,Toast 當時疊在
 * 入口鈕上方,那個落點同日撤回)入口鈕的提示被蓋住 69%;Toast 回到視窗預設角落(c6c192a1)之後,三則 Toast 疊起來時同一個提示仍被蓋住 23%(69/297 點)。
 * AI 2026-10-13 建議「所有提示都蓋在 Toast 上面,並把 Toast 和提示補進 DS 的層級表」,user 同日採納(原話:「確保符合世界級的設計
 * 且符合我們一致的設計語言與規範就照你建議做並自行驗證到完美無瑕」)。
 *
 * 命中測試的量法:A、B、C1、C2 問的是「誰畫在上面」,跟「指標打不打得到」是兩件事 —— 2026-12-16 前 modal Dialog 開著時 Radix 把 body 設成
 * pointer-events:none,Toast 跟著不吃指標,elementFromPoint 會穿過它、量不到疊放順序;對照組也會改到可不可點。所以**量的那一刻**注入只改
 * pointer-events 的樣式(不碰 z-index / 位置),量完立刻拿掉。「打不打得到」由 C3 量,C3 不注入任何樣式。
 * A、B 與 C1 的第二次量測把 Toast 清單以 CSS `translate` 平移到要比的東西上(只動位置、不動 z-index;平移後重讀 z-index 確認沒變),
 * 讓「重疊」成為確定的前提,而不是看版面運氣(單則 Toast 在視窗預設角落時,入口鈕的提示剛好在它上緣之上 12px,不重疊)。
 * A 的提示用鍵盤聚焦打開:Toast 依 toast.spec.md「落點」甲不避讓,疊在入口鈕上(入口鈕的盒子 90% 在 Toast 底下),指標點不到;
 * Tab 到入口鈕是同一個 focus 事件,Radix Tooltip 聚焦即開。
 * C2 的示意把宿主畫在帶 transform 的「模擬瀏覽器畫布」裡(自成疊放脈絡 → 面板的 z-[45] 只在畫布裡比),量之前拿掉那個 transform、
 * 並確認面板到根之間再沒有疊放脈絡 —— 才是產品裡面板直接拿 z-[45] 跟整頁比的組合(agent-panel.tsx 浮層註解)。
 * 改動前實測:e8fb3635(Toast 疊在入口鈕上方的舊落點)A 提示本體 98/330 點看得到、重疊區 0/196,B 0/294;c6c192a1(視窗預設角落)
 * 用本版量法 A 0/330、B 0/294;兩者 C 都綠(順序沿用)。
 * Toast 留住的必要(2026-10-14 實測):本機閒置時從 Toast 出現到最後一次量測 A 約 1.1 秒、B + C1 約 2.1 秒、C2 約 0.7 秒;同一台機器滿載
 *(load 20–32,同時跑其他瀏覽器閘)時 B + C1 7.8 秒、C2 6.7 秒 —— 都超過 Toast 自己關掉的 4 秒,不留住就是「找不到 Toast」。
 * 對照:在 B15 之後故意多等 2.5 秒,不留住 → 「[B18 命中測試] 找不到 Toast」(儀器失效),留住 → 全綠(Toast 出現到量完 4.6 秒)。
 * 2026-10-14 複驗時那一次「情境 B 沒量到:page.waitForFunction: Timeout 10000ms exceeded.」(33 次裡 1 次)沒能重現:同一流程本機 105 次
 *(含三個行程並行)全綠、每一步最慢 0.6 秒;整支閘改 CPU 降速 6 倍,整趟時間也不變(M32 儀器錨例 (g):headless 的影格釘在 16.7ms);不是 Toast 自己關掉
 *(那會是「找不到 Toast」,不是 waitForFunction 逾時)。現在每一步有名字並印頁面狀態,下次出現就知道是哪一個等待、卡在什麼狀態。
 *
 * D 的由來(2026-10-14 複驗):表上第 1 列寫「Tag 堆疊外層那一列 isolate」、「局部值一律 ≤ 20,漏到整頁也蓋不過浮層」,但 S4 只檢查數字、
 * `var()` 的值整個跳過 —— 實際上只有 Combobox 編輯態那一列 isolate,AgentPanel 附件列、Combobox 檢視 / 唯讀列沒有,DataTable「專案排程
 * 全功能整合」53 顆標籤直接在頁面那一層比(值最大 = 項目數 + 1,沒有上限)。修法 = 四個 Tag 列容器收成 TAG_ROW_CONTAINER_CLASS;本段把
 * 「圈住」從散文變成量測。E 的由來:FileViewer 並存時本體仍是 z-50(層級表記為已知不一致)→ 對齊 z-40,量 computed z-index。
 *
 * 用法:node scripts/gates/browser/layer-order-invariant.mjs [--static=<dir>] [--static-only] [--selftest] [--cpu-throttle=N]
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { maskComments } from '../../lib/source-comments.mjs'
import { startTrace } from '../../lib/cdp-trace-summary.mjs'
import { InstrumentError, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const DS_SRC = path.join(REPO, 'packages/design-system/src')
const SPEC = 'packages/design-system/src/tokens/elevation/elevation.spec.md'
const ts = createRequire(path.join(REPO, 'package.json'))('typescript')
const { PNG } = createRequire(path.join(REPO, 'package.json'))('pngjs')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const SELFTEST = process.argv.includes('--selftest')
const STATIC_ONLY = process.argv.includes('--static-only')

let failed = 0
const instrumentFails = []
const redBy = {}
let current = ''
const rec = (ok, msg, detail) => {
  console.log(`${ok ? '✓' : '✗'} ${current} ${msg}${detail ? ` | ${detail}` : ''}`)
  if (!ok) { failed++; redBy[current] = (redBy[current] ?? 0) + 1 }
}

// ── 掃描:一個檔案裡的每一處 z 值 ─────────────────────────────────────────────
// Tailwind:`z-10` / `z-[45]` / `-z-1` / `z-auto` / `z-[var(--x)]`,前面可以有任意變體(`hover:` `[&>*]:` `has-[…]:`)與 `!`。
const Z_UTIL = /(?<![A-Za-z0-9_-])(-?)z-(\d+|auto|\[[^\]\s]+\])(?![A-Za-z0-9_[-])/g
/** 正規化:`z-3` / `z-[3]` / `zIndex: 3` / `z-index: 3` 都是 3;`z-[var(--x)]` → `var(--x)`;其他運算式照原文 */
function normaliseUtil(sign, body) {
  if (body === 'auto') return 'auto'
  if (body.startsWith('[')) {
    const inner = body.slice(1, -1)
    return /^-?\d+$/.test(inner) ? String(Number(`${sign}${inner}`)) : inner
  }
  return String(Number(`${sign}${body}`))
}
function normaliseToken(token) {
  const util = [...token.matchAll(Z_UTIL)]
  if (util.length === 1 && util[0][0] === token.replace(/^!|!$/g, '')) return normaliseUtil(util[0][1], util[0][2])
  // `'999'` / `"999"` / `` `999` ``(`Object.assign(el.style, { zIndex: '999' })`、`setProperty('z-index', '999')`)與 999 同值
  const bare = token.replace(/^(['"`])(-?\d+)\1$/, '$2')
  if (/^-?\d+$/.test(bare)) return String(Number(bare))
  return token
}
/**
 * dnd-kit `<DragOverlay>` 沒寫 `zIndex` 時用的值 —— 直接從已安裝的 `@dnd-kit/core` 讀(`zIndex = 999` 預設參數),不寫死:
 * 套件升級改了預設,登記的值跟著被量,不會因為閘自己記錯而綠。讀不到 = 儀器失效,不是「沒有預設」。
 */
export function readDndKitDefaultZ(repo = REPO) {
  try {
    const src = fs.readFileSync(createRequire(path.join(repo, 'package.json')).resolve('@dnd-kit/core').replace(/[^/\\]+$/, 'core.esm.js'), 'utf8')
    const body = src.slice(src.indexOf('const DragOverlay'))
    const m = body.slice(0, 600).match(/zIndex\s*=\s*(\d+)/)
    return m ? m[1] : null
  } catch { return null }
}
const DND_DEFAULT_Z = readDndKitDefaultZ()
/**
 * 只看「會變成樣式的地方」(註解裡的 z 不算 —— 那是理由,不是樣式):
 * - 字串 / 樣板字串 / JSX 文字裡的 utility(JSX 文字照算:anatomy story 寫給人看的「z-50」也必須跟程式同一個值);
 * - 字串 / 樣板字串裡的 CSS `z-index:`(`cssText`、`setAttribute('style', …)`、注入的 `<style>`、`[z-index:5]` 任意屬性);
 *   樣板在 `z-index:` 後面接 `${…}` → 記那個運算式;
 * - 物件的 `zIndex:` 與簡寫 `{ zIndex }`、JSX 屬性 `zIndex={…}`(`<DragOverlay zIndex={999}>`);
 * - `*.style.zIndex =` / `*.style['zIndex' | 'z-index'] =`(指派空字串 = 清除,不算層級)、`*.setProperty('z-index', v)`;
 * - 沒寫 `zIndex` 的 `<DragOverlay>` = dnd-kit 預設值(`readDndKitDefaultZ`)。
 * CSS 檔的 `z-index:`(先去註解)。
 * 另把每一個 `<DragOverlay>` JSX(寫不寫 zIndex 都算)記在回傳陣列的 `dragOverlays`(S6;註解裡的字樣不算,只認 JSX 節點)。
 */
const CSS_Z = /z-index\s*:\s*([^;}\s'"`\]]+)/g
/** `<DragOverlay>` 唯一的住處(S6;elevation.spec.md「疊放順序」第 10 列):它經 portal 掛到 body,元件經它畫拖影 */
export const DRAG_OVERLAY_HOME = 'lib/drag-overlay-portal.tsx'
export function scanSource(rel, text, { dndDefault = DND_DEFAULT_Z } = {}) {
  const out = []
  out.dragOverlays = []
  const push = (value, line, raw) => out.push({ file: rel, line, value, raw })
  if (rel.endsWith('.css')) {
    const clean = maskComments(text, { kind: 'css' })
    clean.split('\n').forEach((l, i) => { for (const m of l.matchAll(CSS_Z)) push(normaliseToken(m[1]), i + 1, m[0]) })
    return out
  }
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, rel.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const lineOf = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1
  const scanText = (t, line) => { for (const m of t.matchAll(Z_UTIL)) push(normaliseUtil(m[1], m[2]), line, m[0]) }
  const scanCss = (t, line) => { for (const m of t.matchAll(CSS_Z)) push(normaliseToken(m[1]), line, m[0]) }
  const isEmptyLiteral = (v) => /^(''|""|``)$/.test(v)
  const tagName = (n) => (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n) ? n.tagName.getText(sf) : null)
  const visit = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)) scanText(n.text, lineOf(n))
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) scanCss(n.text, lineOf(n))
    // 樣板 `…z-index:${z}…`:值在下一個 span 的運算式
    if (ts.isTemplateExpression(n)) {
      const parts = [n.head, ...n.templateSpans.map((s) => s.literal)]
      n.templateSpans.forEach((s, i) => { if (/z-index\s*:\s*$/.test(parts[i].text)) push(normaliseToken(s.expression.getText(sf)), lineOf(s), `z-index:\${${s.expression.getText(sf)}}`) })
    }
    if (ts.isPropertyAssignment(n) && /^['"]?zIndex['"]?$/.test(n.name.getText(sf))) push(normaliseToken(n.initializer.getText(sf)), lineOf(n), n.getText(sf))
    if (ts.isShorthandPropertyAssignment(n) && n.name.text === 'zIndex') push('zIndex', lineOf(n), `{ ${n.getText(sf)} }`)
    if (ts.isJsxAttribute(n) && n.name.getText(sf) === 'zIndex' && n.initializer) {
      const init = n.initializer
      const v = ts.isJsxExpression(init) ? init.expression?.getText(sf) ?? '' : init.getText(sf)
      push(normaliseToken(v), lineOf(n), n.getText(sf))
    }
    if (tagName(n) === 'DragOverlay') out.dragOverlays.push({ file: rel, line: lineOf(n) })
    if (tagName(n) === 'DragOverlay' && !n.attributes.properties.some((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === 'zIndex')) {
      push(dndDefault ?? 'DND-DEFAULT-UNREADABLE', lineOf(n), `<DragOverlay>(沒寫 zIndex = dnd-kit 預設 ${dndDefault ?? '讀不到'})`)
    }
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      const l = n.left
      const isZ = (ts.isPropertyAccessExpression(l) && l.name.text === 'zIndex') ||
        (ts.isElementAccessExpression(l) && ts.isStringLiteralLike(l.argumentExpression) && /^(zIndex|z-index)$/.test(l.argumentExpression.text))
      const v = n.right.getText(sf)
      if (isZ && !isEmptyLiteral(v)) push(normaliseToken(v), lineOf(n), n.getText(sf))
    }
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'setProperty' &&
      n.arguments.length >= 2 && ts.isStringLiteralLike(n.arguments[0]) && n.arguments[0].text === 'z-index') {
      const v = n.arguments[1].getText(sf)
      if (!isEmptyLiteral(v)) push(normaliseToken(v), lineOf(n), n.getText(sf))
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return out
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
function scanAll(overrides = {}) {
  const files = new Map(walk(DS_SRC).filter((f) => /\.(tsx?|css)$/.test(f)).map((f) => [path.relative(DS_SRC, f).split(path.sep).join('/'), null]))
  for (const rel of Object.keys(overrides)) files.set(rel, null)
  const uses = []
  const dragOverlays = []
  for (const rel of files.keys()) {
    const text = rel in overrides ? overrides[rel] : fs.readFileSync(path.join(DS_SRC, rel), 'utf8')
    if (text == null) continue
    const found = scanSource(rel, text)
    uses.push(...found)
    dragOverlays.push(...found.dragOverlays)
  }
  return { uses, dragOverlays, files: new Set([...files.keys()].filter((rel) => !(rel in overrides) || overrides[rel] != null)) }
}

// ── 表:elevation.spec.md「疊放順序」────────────────────────────────────────
const backticked = (cell) => [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1])
export function parseTable(specText) {
  const start = specText.indexOf('## 疊放順序')
  if (start < 0) return null
  const end = specText.indexOf('\n## ', start + 1)
  const body = specText.slice(start, end < 0 ? undefined : end)
  const rows = []
  for (const line of body.split('\n')) {
    const cells = line.split('|').slice(1, -1).map((c) => c.trim())
    if (cells.length !== 6 || !/^\d+$/.test(cells[0])) continue
    rows.push({
      order: Number(cells[0]), scope: cells[1], name: cells[2],
      values: backticked(cells[3]).map(normaliseToken),
      members: backticked(cells[4]),
    })
  }
  return rows
}
const covers = (member, file) => (member.endsWith('/') ? file.startsWith(member) : file === member)
/**
 * 局部列裡**不是數字**的值:沒有上限(變數)或要讀程式才知道(運算式)。每一個都必須在這裡說得出為什麼不會漏到整頁蓋過浮層 ——
 * 'D' = 變數值,由那一列自成疊放脈絡圈住,閘 D 在真建置逐項量(`[style*="--x"]` 的每一項,最近的有盒子的祖先必須自成疊放脈絡);
 * 其他字串 = 已知有界的運算式與它的界。新增變數值先加進來(並讓 D 量得到),否則 S4 紅。
 */
export const CONTAINED_LOCAL = {
  'var(--avatar-stack-z)': 'D',
  'var(--avatar-stack-z-focus)': 'D',
  // OverflowTagList 的元件內變數(2026-11-15 前叫 --tag-stack-z / -focus,借了 Tag 的開頭;稽核 P20)
  'var(--overflow-tag-stack-z)': 'D',
  'var(--overflow-tag-stack-z-focus)': 'D',
  'ring.zIndex': '有界:components/DataTable/data-table-interaction-layer.tsx `CellRingStyle` 表只有 1 / 2(數字本身也登記在第 1 列)',
  productZ: '產品自己給入口鈕的值:跟產品寫 `z-*` 類名同一件事,DS 自己不帶數字(components/AgentPanel/agent-panel-fab.tsx;H 段量)',
}
/** D 量的變數名(`var(--x)` → `--x`) */
const D_VARS = Object.entries(CONTAINED_LOCAL).filter(([, how]) => how === 'D').map(([v]) => v.slice(4, -1))
const isNumber = (v) => /^-?\d+$/.test(v)

/** 每一條檢查都有 id,selftest 用 id 斷言「紅在該紅的地方」 */
export function checkRegistry(rows, { uses, files, dragOverlays = [] }) {
  const fails = []
  const fail = (id, msg) => fails.push({ id, msg })
  if (!rows || rows.length === 0) { fail('S0', `找不到 ${SPEC}「疊放順序」表(或表是空的)`); return fails }
  // S1 每一處都登記
  for (const u of uses) {
    if (!rows.some((r) => r.values.includes(u.value) && r.members.some((m) => covers(m, u.file)))) {
      fail('S1', `未登記:${u.file}:${u.line} \`${u.raw}\`(值 ${u.value})—— 先在層級表找同用途的列登記,沒有就先加列`)
    }
  }
  // S2 不過期:成員存在且用到該列的值;每個值都有成員在用
  for (const r of rows) {
    for (const m of r.members) {
      const exists = m.endsWith('/') ? [...files].some((f) => f.startsWith(m)) : files.has(m)
      if (!exists) { fail('S2', `第 ${r.order} 列成員 \`${m}\` 不存在`); continue }
      if (!uses.some((u) => covers(m, u.file) && r.values.includes(u.value))) fail('S2', `第 ${r.order} 列成員 \`${m}\` 沒有用到這一列的任何值(${r.values.join(' ')})—— 過期`)
    }
    for (const v of r.values) {
      if (!uses.some((u) => u.value === v && r.members.some((m) => covers(m, u.file)))) fail('S2', `第 ${r.order} 列的值 \`${v}\` 沒有任何成員在用 —— 過期`)
    }
  }
  // S3 全域列:每列一個數值、序與值都逐列遞增
  const global = rows.filter((r) => r.scope === '全域')
  const local = rows.filter((r) => r.scope === '局部')
  if (global.length + local.length !== rows.length) fail('S3', `範圍欄只能是「局部」或「全域」:${rows.filter((r) => r.scope !== '全域' && r.scope !== '局部').map((r) => `第 ${r.order} 列「${r.scope}」`).join('、')}`)
  for (const r of global) if (r.values.length !== 1 || !isNumber(r.values[0])) fail('S3', `全域第 ${r.order} 列必須正好一個數值,現在是 ${r.values.join(' ') || '空'}`)
  for (let i = 1; i < rows.length; i++) if (rows[i].order <= rows[i - 1].order) fail('S3', `表的序不是由下而上遞增:第 ${rows[i - 1].order} 列之後是第 ${rows[i].order} 列`)
  for (let i = 1; i < global.length; i++) {
    const [a, b] = [Number(global[i - 1].values[0]), Number(global[i].values[0])]
    if (!(b > a)) fail('S3', `全域列沒有逐列遞增:第 ${global[i - 1].order} 列「${global[i - 1].name}」${a} → 第 ${global[i].order} 列「${global[i].name}」${b}`)
  }
  // S4 局部列:數字 ≤ 20 且低於最低的全域列;不是數字的值必須在 CONTAINED_LOCAL(D 量過的變數 / 已知有界的運算式)
  const lowestGlobal = Math.min(...global.map((r) => Number(r.values[0])).filter(Number.isFinite))
  for (const r of local) {
    for (const v of r.values) {
      if (isNumber(v)) {
        if (Number(v) > 20 || Number(v) >= lowestGlobal) fail('S4', `局部第 ${r.order} 列的值 ${v} 超過 20 或不低於最低的全域列(${lowestGlobal})—— 會漏到整頁脈絡蓋過浮層`)
      } else if (!Object.hasOwn(CONTAINED_LOCAL, v)) {
        fail('S4', `局部第 ${r.order} 列的值 \`${v}\` 不是數字,也不在 CONTAINED_LOCAL —— 說不出它有上限或被那一列圈住(變數值要讓那一列 isolate、加進 CONTAINED_LOCAL 讓閘 D 量)`)
      }
    }
  }
  // S5 裁示:拖曳影像 > Tooltip > Toast > 第 3–7 列(並存遮罩 / 並存 modal / AI agent 浮層遮罩 / AI agent 浮層 / 一般 modal 與錨定浮層)與所有局部列;
  //    並存 modal < AI agent 浮層遮罩 < AI agent 浮層(2026-12-03 BL-218:浮層時遮罩蓋住面板以外的一切,含並存 modal)
  const byName = (name) => rows.find((r) => r.name === name)
  const toastRow = byName('Toast')
  const tooltipRow = byName('Tooltip')
  const dragRow = byName('拖曳影像')
  const num = (r) => Number(r?.values?.[0])
  if (!toastRow || !tooltipRow || !dragRow) fail('S5', '表上找不到「Toast」「Tooltip」或「拖曳影像」列')
  else {
    if (!toastRow.members.includes('components/Toast/toast.tsx')) fail('S5', 'Toast 列的成員必須是 components/Toast/toast.tsx')
    if (!tooltipRow.members.includes('components/Tooltip/tooltip.tsx')) fail('S5', 'Tooltip 列的成員必須含 components/Tooltip/tooltip.tsx')
    if (!(num(tooltipRow) > num(toastRow))) fail('S5', `Tooltip(${num(tooltipRow)})必須在 Toast(${num(toastRow)})之上(user 2026-10-13 採納)`)
    // 改動前 Tooltip(50)< 拖曳影像(999):沿用;拖曳影像 vs Toast 是被迫翻的那一對(表下「逐對裁示」)
    if (!(num(dragRow) > num(tooltipRow))) fail('S5', `拖曳影像(${num(dragRow)})必須在 Tooltip(${num(tooltipRow)})之上(沿用改動前的順序)`)
    for (const name of ['並存遮罩', '並存 modal', 'AI agent 浮層遮罩', 'AI agent 浮層', '一般 modal 與錨定浮層']) {
      const r = byName(name)
      if (!r) fail('S5', `表上找不到「${name}」列`)
      else if (!(num(toastRow) > num(r))) fail('S5', `Toast(${num(toastRow)})必須在「${name}」(${num(r)})之上(沿用改動前的順序)`)
    }
    for (const r of local) for (const v of r.values.filter(isNumber)) if (!(num(toastRow) > Number(v))) fail('S5', `Toast 必須在局部第 ${r.order} 列(${v})之上`)
    const [modalRow, scrimRow, agentRow] = ['並存 modal', 'AI agent 浮層遮罩', 'AI agent 浮層'].map(byName)
    if (modalRow && scrimRow && agentRow && !(num(modalRow) < num(scrimRow) && num(scrimRow) < num(agentRow))) {
      fail('S5', `AI agent 浮層遮罩(${num(scrimRow)})必須在並存 modal(${num(modalRow)})之上、AI agent 浮層(${num(agentRow)})之下(user 2026-12-03 採納,BL-218)`)
    }
  }
  // S6 `<DragOverlay>` 只住 DRAG_OVERLAY_HOME(2026-12-20 BL-023):它經 portal 掛到 body、帶原物那一區的主題與密度;
  //    元件直接寫一個 = 那份拖影又就地渲染,放進 Dialog / Sheet / Popover 就被那一層裁切、壓在 Toast 底下(F 只量得到有 story 的那一處)
  for (const d of dragOverlays) {
    if (d.file !== DRAG_OVERLAY_HOME) fail('S6', `${d.file}:${d.line} 直接寫了 <DragOverlay> —— 拖影一律經 ${DRAG_OVERLAY_HOME} 的 DragOverlayPortal(elevation.spec.md「疊放順序」第 10 列)`)
  }
  if (!dragOverlays.some((d) => d.file === DRAG_OVERLAY_HOME)) fail('S6', `${DRAG_OVERLAY_HOME} 裡找不到 <DragOverlay> —— 拖影的住處搬走了,先改層級表第 10 列與本閘的 DRAG_OVERLAY_HOME`)
  return fails
}

// ── S 靜態 ─────────────────────────────────────────────────────────────────
const specText = fs.readFileSync(path.join(REPO, SPEC), 'utf8')
const rows = parseTable(specText)
const scanned = scanAll()
{
  current = 'S'
  const fails = checkRegistry(rows, scanned)
  rec(scanned.uses.length > 0, `前提:掃到 ${scanned.uses.length} 處 z 值(${new Set(scanned.uses.map((u) => u.file)).size} 個檔)`, '掃到 0 處 = 掃描器壞了,不是「全 DS 沒有 z-index」')
  rec(DND_DEFAULT_Z != null, `前提:從已安裝的 @dnd-kit/core 讀到 DragOverlay 預設 zIndex(${DND_DEFAULT_Z ?? '讀不到'})`, '讀不到 = 沒寫 zIndex 的 <DragOverlay> 量不到,不是「沒有預設」')
  rec(fails.length === 0, `全 DS 的 z 值都登記在 ${SPEC}「疊放順序」、表不過期、順序成立(${rows?.length ?? 0} 列)`, fails.slice(0, 12).map((f) => `[${f.id}] ${f.msg}`).join(' ;; '))
}
// ── S 對照組:每一種改壞都必須紅在指定的檢查 ─────────────────────────────────
if (SELFTEST) {
  current = 'S-ctl'
  const tooltipSrc = fs.readFileSync(path.join(DS_SRC, 'components/Tooltip/tooltip.tsx'), 'utf8')
  const treeSrc = fs.readFileSync(path.join(DS_SRC, 'components/TreeView/tree-view.tsx'), 'utf8')
  const portalSrc = fs.readFileSync(path.join(DS_SRC, DRAG_OVERLAY_HOME), 'utf8')
  // 對照組的前提:要改的字串真的在原始碼裡(否則改了等於沒改,「沒紅」會被誤讀成量具壞了,或反過來被別的檢查紅蓋過)
  rec(treeSrc.includes('<DragOverlayPortal dropAnimation={null}>') && portalSrc.includes('<DragOverlay '), 'S6 對照組前提:tree-view.tsx 經 DragOverlayPortal、住處裡有 <DragOverlay', '')
  const editRow = (name, fn) => rows.map((r) => (r.name === name ? fn({ ...r, values: [...r.values], members: [...r.members] }) : r))
  const controls = [
    ['注入未登記的值(tooltip.tsx 多一個 z-[55])', 'S1', rows, scanAll({ 'components/Tooltip/tooltip.tsx': tooltipSrc.replace('overflow-hidden rounded-md', 'z-[55] overflow-hidden rounded-md') })],
    ['在未登記的檔用已登記的值(新檔 Badge 用 z-50)', 'S1', rows, scanAll({ 'components/Badge/__layer-selftest.tsx': 'export const c = "fixed z-50"\n' })],
    ['拿掉一個成員(第 7 列少了 Sheet)', 'S1', editRow('一般 modal 與錨定浮層', (r) => ({ ...r, members: r.members.filter((m) => m !== 'components/Sheet/') })), scanned],
    ['Toast 的值改到 Tooltip 之上(80)', 'S5', editRow('Toast', (r) => ({ ...r, values: ['80'] })), scanned],
    ['局部列塞進 35', 'S4', editRow('元件內局部疊放', (r) => ({ ...r, values: [...r.values, '35'] })), scanned],
    ['程式不再用某個登記值(tooltip.tsx 拿掉 z 值)', 'S2', rows, scanAll({ 'components/Tooltip/tooltip.tsx': tooltipSrc.replace(/z-\[70\] /, '') })],
    ['拖曳影像壓到 Tooltip 之下(65)', 'S5', editRow('拖曳影像', (r) => ({ ...r, values: ['65'] })), scanned],
    ['AI agent 浮層遮罩壓到並存 modal 之下(38;= 0.1.0-beta.159 的相對位置)', 'S5', editRow('AI agent 浮層遮罩', (r) => ({ ...r, values: ['38'] })), scanned],
    ['局部列塞一個沒量過的變數 var(--chip-stack-z)', 'S4', editRow('元件內局部疊放', (r) => ({ ...r, values: [...r.values, 'var(--chip-stack-z)'] })), scanned],
    // 寫法對照組:同一個未登記的值 55,換成 utility 以外的寫法注入,掃描器每一種都必須看得到
    ...[
      ['JSX 屬性 `<DragOverlay zIndex={55}>`', 'export const G = () => <DragOverlay zIndex={55} />\n'],
      ["`el.style.setProperty('z-index', '55')`", "export const f = (el: HTMLElement) => el.style.setProperty('z-index', '55')\n"],
      ["`el.style.cssText = 'position:fixed;z-index:55'`", "export const f = (el: HTMLElement) => { el.style.cssText = 'position:fixed;z-index:55' }\n"],
      ['樣板裡的 CSS `${sel}{z-index:${z}}`', 'const z = 55\nexport const css = (sel: string) => `${sel}{z-index:${z}}`\n'],
      ['物件簡寫 `{ zIndex }`', 'const zIndex = 55\nexport const s = { zIndex }\n'],
      ["`el.style['z-index'] = '55'`", "export const f = (el: HTMLElement) => { (el.style as any)['z-index'] = '55' }\n"],
    ].map(([how, src]) => [`寫法:${how}`, 'S1', rows, scanAll({ 'components/Tooltip/__layer-selftest.tsx': src })]),
    ['沒寫 zIndex 的 <DragOverlay> 出現在未登記的檔(= dnd-kit 預設)', 'S1', rows, scanAll({ 'components/Badge/__layer-selftest.tsx': 'export const G = () => <DragOverlay>{null}</DragOverlay>\n' })],
    // S6:TreeView 改回修前的寫法(直接寫 <DragOverlay zIndex={999}>,就地渲染);住處裡沒有 <DragOverlay>(住處搬走、表沒跟著改)
    ['tree-view.tsx 直接寫 <DragOverlay dropAnimation={null} zIndex={999}>(= 修前就地渲染)', 'S6', rows, scanAll({ 'components/TreeView/tree-view.tsx': treeSrc.replace('<DragOverlayPortal dropAnimation={null}>', '<DragOverlay dropAnimation={null} zIndex={999}>').replace('</DragOverlayPortal>', '</DragOverlay>') })],
    [`${DRAG_OVERLAY_HOME} 裡沒有 <DragOverlay>`, 'S6', rows, scanAll({ [DRAG_OVERLAY_HOME]: portalSrc.replaceAll('<DragOverlay ', '<div ').replaceAll('</DragOverlay>', '</div>') })],
  ]
  for (const [label, id, r, s] of controls) {
    const fails = checkRegistry(r, s)
    const hit = fails.some((f) => f.id === id)
    rec(hit, `對照組:${label} → ${id} 必紅`, hit ? fails.find((f) => f.id === id).msg : `沒紅(紅的是 ${[...new Set(fails.map((f) => f.id))].join(' / ') || '無'})`)
  }
  // 反向對照:引號包住的已登記數字(`Object.assign(el.style, { zIndex: '70' })`)與 70 同值,不得誤紅
  {
    const quoted = scanSource('components/Tooltip/tooltip.tsx', "export const f = (el: HTMLElement) => Object.assign(el.style, { zIndex: '70' })\n")
    rec(quoted.length === 1 && quoted[0].value === '70', "反向對照:`{ zIndex: '70' }` 正規化成 70(已登記的值不因引號誤紅)", JSON.stringify(quoted.map((u) => u.value)))
  }
}

// 靜態已紅 → 直接收尾:缺建置時 requireFreshStorybookBuild 會以「缺前置」exit 2,meta 層會讀成略過 —— 靜態的紅不能被吃掉
if (STATIC_ONLY || (!SELFTEST && failed > 0) || (SELFTEST && (redBy['S-ctl'] || redBy.S))) finish()

// ── R 真建置 ───────────────────────────────────────────────────────────────
const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
// ── G:主內容區裡的全螢幕層(原始碼段)──
/** 沒列在 lib/overlay-own-shadow.ts「確定安全」裡的寫法:外距、位移、框、百分比寬、色條、半透明底、完全沒意思的名字 */
const ANY_CLASSES = ['mt-6', 'relative -top-6', 'ring-2 ring-[rgb(255,0,0)]', 'w-1/2', "before:content-[''] before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-[rgb(255,0,0)]", 'bg-[rgb(0,0,0,.3)]', 'not-a-known-class']
const LAYER_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { AppShell, AppShellAside } from '@/design-system/components/AppShell/app-shell'
import { AgentPanel, AgentPanelHeader, AgentConversation } from '@/design-system/components/AgentPanel/agent-panel'
import { AgentPanelDock, AgentFabDock } from '@/design-system/components/AgentPanel/agent-panel-fab'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/design-system/components/Tooltip/tooltip'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody } from '@/design-system/components/Dialog/dialog'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import * as Menus from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Popover, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { HoverCard, HoverCardTrigger, HoverCardContent, HOVER_CARD_SURFACE_CLASS } from '@/design-system/components/HoverCard/hover-card'
import { AgentPromptInput, AgentDecisionCard } from '@/design-system/components/AgentPanel/agent-panel'
const Rows = () => <div><div className="sticky top-0 h-10 bg-surface" style={{ zIndex: 1 }}>需求單</div>{Array.from({ length: 60 }, (_, i) => <div key={i} className="h-10">需求 {i + 1}</div>)}</div>
// 突變用的樣式要先編得到: focus-visible:isolate before:!absolute 
const Full = () => <div data-full="" className="bg-surface" style={{ position: 'fixed', inset: 0, zIndex: 46 }}>簡報模式</div>
const Shell = ({ children }: any) => <AppShell asideOpen onAsideOpenChange={() => {}}
  aside={<AppShellAside title="ENG-1038">內容</AppShellAside>}
  agent={<AgentPanelDock defaultOpen={false}>{({ close }: any) => <AgentPanel onClose={close}><AgentPanelHeader title="對話" onClose={close} /><AgentConversation>你好</AgentConversation></AgentPanel>}</AgentPanelDock>}
>{children}</AppShell>
const inArea = (layer: boolean) => <Shell><div className="flex h-full flex-col"><ScrollArea data-area="" className="min-h-0 flex-1"><Rows />{layer && <Full />}</ScrollArea></div></Shell>
// 產品自己加的 relative / max-h-*(H 段);左右兩份一樣,只差產品那個 class
const Person = ({ own, style }: any) => <div className="p-20"><HoverCard open><HoverCardTrigger asChild><button type="button">林雅婷</button></HoverCardTrigger><HoverCardContent data-apart="" className={HOVER_CARD_SURFACE_CLASS + own} style={style}><div className="h-16 w-40">採購部</div></HoverCardContent></HoverCard></div>
const Hint = ({ own, style }: any) => <div className="p-20"><Tooltip open><TooltipTrigger asChild><button type="button">匯出</button></TooltipTrigger><TooltipContent data-apart="" className={own} style={style}>匯出成試算表</TooltipContent></Tooltip></div>
const Panel = ({ own, style }: any) => <div className="p-20"><Popover open><PopoverTrigger asChild><button type="button">篩選</button></PopoverTrigger><PopoverContent data-apart="" aria-label="篩選" className={own} style={style}>採購部</PopoverContent></Popover></div>
const Menu = ({ own, style }: any) => <div className="p-20"><DropdownMenu open modal={false}><DropdownMenuTrigger asChild><button type="button">更多</button></DropdownMenuTrigger><DropdownMenuContent data-apart="" className={own} style={style}><DropdownMenuItem>複製</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>
const Sub = ({ own, style }: any) => <div className="p-20"><DropdownMenu open modal={false}><DropdownMenuTrigger asChild><button type="button">更多</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuSub open><DropdownMenuSubTrigger>移到</DropdownMenuSubTrigger><DropdownMenuSubContent data-apart="" className={own} style={style}><DropdownMenuItem>採購部</DropdownMenuItem></DropdownMenuSubContent></DropdownMenuSub></DropdownMenuContent></DropdownMenu></div>
// 沒列在「確定安全」裡的寫法隨便挑幾種
const ANY = ${JSON.stringify(ANY_CLASSES)}
const Ask = ({ own }: any) => <div style={{ height: 600, width: 400 }}><AgentPanel onClose={() => {}}><AgentPanelHeader title="發布公告" onClose={() => {}} /><AgentConversation>你好</AgentConversation>
  <div className="relative"><AgentPromptInput value="" onValueChange={() => {}} onSubmit={() => {}} /><AgentDecisionCard data-apart="" className={own} onSubmit={() => {}} onCancel={() => {}}
    questions={[{ id: 'when', label: '什麼時候公布?', type: 'single', options: ['今天下午', '明天早上', '下週一'].map((label, i) => ({ value: 'o' + i, label, description: '寄給全公司' })) }] as any} /></div></AgentPanel></div>
const Fab = ({ over, ...own }: any) => <div data-stage="" className="relative bg-surface" style={{ width: 400, height: 300 }}><AgentFabDock aria-label="開啟智慧代理" {...own} />{over && <div style={{ position: 'absolute', inset: 0, zIndex: 30 }} />}</div>
const FABS: Record<string, any> = { plain: {}, 'opacity-0': { style: { opacity: 0 } }, invisible: { style: { visibility: 'hidden' } }, 'display-none': { style: { display: 'none' } }, hidden: { hidden: true }, gray: { style: { filter: 'grayscale(1)' } },
  margin: { style: { margin: 20 } }, position: { style: { position: 'relative', left: -30 } }, move: { style: { transform: 'translateX(-40px)' } }, zoom: { style: { zoom: 1.5 } }, padding: { style: { padding: 8 } },
  border: { style: { border: '3px solid red' } }, turn: { style: { transform: 'scale(1.4) rotate(30deg)' } } }
// 子選單不經 Portal,fixed 直接放在主選單的捲動內容裡;主選單有一長串、捲到中間
const Nested = ({ depth }: any) => <Menus.DropdownMenuSub open={depth > 0}><Menus.DropdownMenuSubTrigger>移到</Menus.DropdownMenuSubTrigger><Menus.DropdownMenuSubContent data-sub={depth}><Menus.DropdownMenuItem>採購部</Menus.DropdownMenuItem><Menus.DropdownMenuItem>總務部</Menus.DropdownMenuItem>{depth > 1 && <Nested depth={depth - 1} />}</Menus.DropdownMenuSubContent></Menus.DropdownMenuSub>
const NestedMenu = ({ depth }: any) => <div className="p-20"><Menus.DropdownMenu open modal={false}><Menus.DropdownMenuTrigger asChild><button type="button">更多</button></Menus.DropdownMenuTrigger><Menus.DropdownMenuContent data-main="" maxHeight={240}><Menus.DropdownMenuItem>複製</Menus.DropdownMenuItem><Nested depth={depth} />{Array.from({ length: 20 }, (_, i) => <Menus.DropdownMenuItem key={i}>需求 {i + 1}</Menus.DropdownMenuItem>)}</Menus.DropdownMenuContent></Menus.DropdownMenu></div>
const CASES: Record<string, () => React.ReactNode> = {
  // 圓角外框裡的捲動區放產品自己寫的 fixed:整頁遮罩、自己寫的浮層(類名與行內各一)
  ...Object.fromEntries([['none', null], ['own', <><button type="button" data-row-drag-handle="" style={{ position: 'fixed', left: 0, top: 0 }} /><span data-fixed-origin-probe="" style={{ position: 'fixed' }} /><div id="DndLiveRegion-0" role="status" aria-live="assertive" style={{ position: 'fixed', width: 1, height: 1 }} /></>], ['class', <div data-own="" className="fixed left-[420px] top-[40px] h-10 w-40 bg-surface">自己寫的浮層</div>], ['bang', <div data-own="" className="fixed! left-[420px] top-[40px] h-10 w-40 bg-surface">自己寫的浮層</div>], ['live', <div data-own="" role="status" aria-live="polite" className="bg-surface" style={{ position: 'fixed', left: 420, top: 40, width: 160, height: 40 }}>已儲存</div>], ['inline', <div data-own="" style={{ position: 'fixed', inset: 0, background: 'rgb(0 0 0 / .4)' }}>整頁遮罩</div>]].map(([way, own]: any) => ['fixed-' + way, () => (
    <div className="p-20" data-shadow-apart=""><ScrollArea className="h-[200px] w-[240px] rounded-lg border border-divider"><Rows />{own}</ScrollArea></div>)])),
  'cover-absolute': () => <div className="relative h-[400px] w-[500px] bg-surface"><div data-corner-frame="" data-card="" className="absolute right-[60px] top-[40px] flex h-[200px] w-[240px] flex-col overflow-hidden rounded-lg border border-divider corner-notch:overflow-visible"><ScrollArea className="min-h-0 flex-1"><Rows /></ScrollArea></div></div>,
  'drag-table': () => <Dialog defaultOpen><DialogContent width="lg" height="hug"><DialogHeader><DialogTitle>調整商品上架順序</DialogTitle></DialogHeader><DialogBody><DataTable size="sm" maxHeight={140} getRowId={(row: any) => row.id} enableRowDrag onRowReorder={() => {}}
    columns={[{ accessorKey: 'name', header: '商品' }, { accessorKey: 'price', header: '售價' }] as any} data={Array.from({ length: 12 }, (_, i) => ({ id: 'p' + i, name: '商品 ' + (i + 1), price: 100 + i }))} /></DialogBody></DialogContent></Dialog>,
  'menu-closed': () => <NestedMenu depth={0} />, 'menu-one': () => <NestedMenu depth={1} />, 'menu-two': () => <NestedMenu depth={2} />,
  ...Object.fromEntries(ANY.flatMap((own: string, i: number) => [
    ['card-any-' + i, () => <Person own={' ' + own} />], ['hint-any-' + i, () => <Hint own={own} />], ['panel-any-' + i, () => <Panel own={own} />], ['menu-any-' + i, () => <Menu own={own} />], ['sub-any-' + i, () => <Sub own={own} />], ['ask-any-' + i, () => <Ask own={own} />],
  ])),
  ...Object.fromEntries(Object.entries(FABS).map(([id, own]) => ['fab-' + id, () => <Fab {...own} />])),
  'fab-z-class': () => <Fab over className="z-50" />, 'fab-z-css': () => <><style>{'.product-fab { z-index: 50 }'}</style><Fab over className="product-fab" /></>,
  card: () => <Person own="" />, 'card-own': () => <Person own=" relative" />,
  hint: () => <Hint own="" />, 'hint-own': () => <Hint own="relative" />,
  panel: () => <Panel own="" />, 'panel-own': () => <Panel own="relative" />, 'panel-none': () => <Panel own="shadow-none" />, 'panel-style': () => <Panel own="" style={{ boxShadow: 'none' }} />,
  'panel-force': () => <Panel own="!shadow-none" />, 'panel-when': () => <Panel own="data-[state=open]:shadow-none" />, 'panel-blur': () => <Panel own="backdrop-blur-sm" />,
  ...Object.fromEntries(Object.entries({ menu: Menu, sub: Sub }).flatMap(([id, One]) => [
    [id, () => <One own="" />], [id + '-own', () => <One own="relative" />], [id + '-none', () => <One own="shadow-none" />], [id + '-style', () => <One own="" style={{ boxShadow: 'none' }} />],
    [id + '-force', () => <One own="shadow-none!" />], [id + '-when', () => <One own="data-[state]:shadow-none" />], [id + '-blur', () => <One own="backdrop-blur-sm" />],
  ])),
  ask: () => <Ask own="" />, 'ask-own': () => <Ask own="z-10" />, 'ask-short': () => <Ask own="max-h-[200px]" />, 'ask-place': () => <Ask own="bottom-4 z-50" />,
  'card-none': () => <Person own=" shadow-none" />, 'card-style': () => <Person own="" style={{ boxShadow: 'none' }} />, 'hint-none': () => <Hint own="shadow-none" />, 'hint-style': () => <Hint own="" style={{ boxShadow: 'none' }} />,
  'card-force': () => <Person own=" !shadow-none" />, 'card-when': () => <Person own=" data-[state=open]:shadow-none" />, 'hint-force': () => <Hint own="shadow-none!" />, 'hint-when': () => <Hint own="data-[state]:shadow-none" />,
  'card-tint': () => <Person own=" shadow-red-500" />, 'card-blur': () => <Person own=" backdrop-blur-sm" />, 'hint-blur': () => <Hint own="backdrop-blur-sm" />,
  main: () => <Shell><Rows /><Full /></Shell>,
  area: () => inArea(true),
  bar: () => inArea(false),
  under: () => <div data-outer="" className="relative h-[400px] w-[500px] overflow-auto"><div data-header="" className="sticky top-0 h-[60px] bg-surface" style={{ zIndex: 2 }}>頁首</div><ScrollArea data-area="" className="h-[300px] w-[400px]"><Rows /></ScrollArea><div className="h-[800px]" /></div>,
}
const w = window as any
const root = createRoot(document.getElementById('root')!)
w.__show = (id: string) => { w.__n = (w.__n ?? 0) + 1; root.render(<TooltipProvider key={w.__n}><div data-case={id}>{CASES[id]()}</div></TooltipProvider>) }
root.render(<p data-harness-ready="">ready</p>)
`
const AREA_VIEWPORT = '[data-area] > [data-radix-scroll-area-viewport]'
const layerRow = (show, scroller, focused) => ({
  id: `G-${show}${focused ? '-focus' : ''}`, group: 'layer', show,
  what: `${show === 'main' ? '主內容區' : '主內容區的 ScrollArea'}裡的全螢幕層${focused ? ',焦點停在捲動區時' : ''}:蓋住右側面板與 AI 入口鈕`,
  run: async ({ page, d }) => {
    await page.keyboard.press('Shift')
    if (focused) await page.evaluate((s) => document.querySelector(s).focus(), scroller)
    await d.settle()
    const m = await page.evaluate(([s, wantFocus]) => {
      const layer = document.querySelector('[data-full]')
      const targets = { 右側面板: document.querySelector('aside[data-app-shell-panel="right"]'), 'AI 入口鈕': document.querySelector('button[aria-label*="開啟智慧代理"]') }
      const at = Object.fromEntries(Object.entries(targets).map(([name, el]) => {
        const b = el?.getBoundingClientRect()
        return [name, !b?.width ? '沒畫出來' : layer.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)) ? '蓋住' : '露出來']
      }))
      return { at, focus: !wantFocus || document.querySelector(s).matches(':focus-visible') }
    }, [scroller, focused])
    if (!m.focus || Object.values(m.at).includes('沒畫出來')) throw new InstrumentError(`情境沒造出來:${JSON.stringify(m)}`)
    return [Object.values(m.at).every((v) => v === '蓋住'), JSON.stringify(m.at)]
  },
})
/** 框圖層平常不接指標、沒聚焦時藏起來;量的時候讓它接、看得見,點到的是 ScrollArea 外層 = 框圖層在最上面 */
const ringOnTop = async (page, d, scroll) => {
  const style = await page.addStyleTag({ content: '[data-area]::after { pointer-events: auto !important; visibility: visible !important }' })
  await page.evaluate((y) => { const o = document.querySelector('[data-outer]'); if (o) o.scrollTop = y }, scroll)
  await d.settle()
  const m = await page.evaluate((y) => {
    const area = document.querySelector('[data-area]'), a = area.getBoundingClientRect(), h = document.querySelector('[data-header]')?.getBoundingClientRect()
    const at = (py) => document.elementFromPoint(a.x + 60, py) === area
    return { control: at(a.bottom - 20), at: at(y ? h.bottom - 10 : a.y + 10), overlap: !y || a.y < h.bottom - 10 }
  }, scroll)
  await style.evaluate((e) => e.remove()) // 同一頁接著量別列,不留下來
  return m
}
const ringRow = (id, show, scroll, want, what) => ({ id, group: 'layer', show, what, run: async ({ page, d }) => {
  const m = await ringOnTop(page, d, scroll)
  if (!m.control || !m.overlap) throw new InstrumentError(`情境沒造出來:${JSON.stringify(m)}`)
  return [m.at === want, `最上面${m.at ? '是' : '不是'}框圖層`]
} })
const LAYER_ROWS = [
  // 讀檔比字,改原始碼的突變碰不到它(control);自己先拿一份改過一處的證明認得出不同
  { id: 'G-fixed-list', group: 'layer', control: true, show: 'fixed-none', what: '「裡面有 fixed」的清單,樣式與程式每一處都一樣', run: async () => {
    const [css, code] = ['styles/base.css', 'lib/corner-notch.ts'].map((file) => fs.readFileSync(path.join(DS_SRC, file), 'utf8'))
    const list = code.match(/HOLDS_FIXED = "([^"]+)"/)?.[1]
    const at = (text, what) => text.split(what).length - 1
    const same = (text) => { const all = at(text, '([data-radix-popper-content-wrapper], .fixed'); return !!list && all === 7 && at(text, `(${list}`) === all }
    return [same(css) && !same(css.replace("[class*='fixed!'], ", '')), `樣式裡 ${at(css, `(${list}`)} 處跟程式一樣`]
  } },
  { id: 'G-fixed-own', group: 'layer', show: 'fixed-own', what: '圓角捲動區裡只有 DS 自己的 fixed(拖曳把手、探針、讀屏播報區):照樣切角、外框不裁,開始捲不用等', run: async ({ page, d }) => {
    await d.settle()
    const m = await page.evaluate(() => { const track = document.querySelector('[data-corner-track]'), root = track.closest('[data-corner-frame]'); return { track: getComputedStyle(track).display, frame: getComputedStyle(root).overflowY } })
    return [m.track === 'block' && m.frame === 'visible', JSON.stringify(m)]
  } },
  ...[['class', '自己寫的浮層(fixed 類名)'], ['bang', '自己寫的浮層(帶 ! 的 fixed 類名)'], ['live', '通知(行內 position: fixed、aria-live)'], ['inline', '整頁遮罩(行內 position: fixed)']].map(([way, name]) => ({ id: `G-fixed-${way}`, group: 'layer', show: `fixed-${way}`, what: `圓角捲動區裡放${name}:照視窗定位、整塊點得到`, run: async ({ page, d }) => {
    await d.settle()
    const m = await page.evaluate((id) => {
      const el = document.querySelector('[data-own]'), r = el.getBoundingClientRect(), at = [[2, 2], [r.width / 2, r.height / 2], [r.width - 2, r.height - 2]]
      return { box: [r.x, r.y, r.width, r.height], want: id !== 'inline' ? [420, 40, 160, 40] : [0, 0, innerWidth, innerHeight], hit: at.map(([x, y]) => el.contains(document.elementFromPoint(r.x + x, r.y + y))) }
    }, way)
    return [m.box.every((v, i) => Math.abs(v - m.want[i]) < 0.6) && m.hit.every(Boolean), JSON.stringify(m)]
  } })),
  // 拖曳把手滑過列才出現,所以滑鼠真的停在列上再滾;「回主」= 開始捲時瀏覽器回主執行緒問要捲誰,頁面忙的時候就要等(同 data-table-scroll-cost)
  { id: 'G-drag-table', group: 'layer', show: 'drag-table', what: '對話框裡可拖曳的表格,滑鼠停在列上開始捲:不回主執行緒', run: async ({ page, d }) => {
    const box = page.locator('[role="dialog"] [data-datatable-hscroll]').first(), b = await box.boundingBox()
    await page.mouse.move(b.x + b.width / 2 - 9, b.y + b.height - 30)
    await page.mouse.move(b.x + b.width / 2, b.y + b.height - 30)
    await page.waitForSelector('[role="dialog"] [data-row-drag-handle]')
    await d.settle()
    const count = async () => {
      const tracer = await startTrace(page.context().browser(), { categories: ['input', 'cc', 'latencyInfo'] })
      for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, i % 2 ? -60 : 60); await page.waitForTimeout(400) }
      const events = await tracer.stop(), n = (name) => events.filter((e) => e.name.includes(name)).length
      return { begins: n('InputHandler::ScrollBegin'), main: n('PostingHitTestToMainThread') }
    }
    const now = await count(), clip = await page.addStyleTag({ content: '[role="dialog"] { overflow: hidden !important }' })
    await d.settle()
    const clipped = await count()
    await clip.evaluate((el) => el.remove())
    if (!now.begins || !clipped.main) throw new InstrumentError(`外框照圓角裁也量不到回主執行緒,這把尺沒有在量:${JSON.stringify({ now, clipped })}`)
    return [now.main === 0, `回主 ${now.main} 次(外框照圓角裁的對照 ${clipped.main} 次)`]
  } },
  { id: 'G-cover-absolute', group: 'layer', show: 'cover-absolute', what: '頁面上圓角的卡片寫 absolute、裡面放 ScrollArea:四個角蓋住時位置照寫的', run: async ({ page, d }) => {
    await d.settle()
    const m = await page.evaluate(() => { const a = document.querySelector('[data-card]'), r = a.getBoundingClientRect(), o = a.parentElement.getBoundingClientRect(); return { covered: a.hasAttribute('data-corner-cover'), position: getComputedStyle(a).position, at: [o.right - r.right, r.y - o.y] } })
    if (!m.covered) throw new InstrumentError(`情境沒造出來,四個角沒有蓋住:${JSON.stringify(m)}`)
    return [m.position === 'absolute' && m.at[0] === 60 && m.at[1] === 40, JSON.stringify(m)]
  } },
  ...[['menu-one', 1, '子選單'], ['menu-two', 2, '子選單裡的子選單']].map(([show, depth, name]) => ({ id: `G-${show}`, group: 'layer', show, what: `${name}:每一層看得到字、中心點得到,主選單的樣子跟沒打開時一樣`, run: async ({ page, d }) => {
    const look = async (which) => {
      await page.evaluate((id) => window.__show(id), which)
      await page.waitForSelector('[data-main] [role="menuitem"]')
      await page.mouse.move(0, 0)
      await d.settle()
      const b = await page.locator('[data-main]').boundingBox()
      return PNG.sync.read(await page.screenshot({ clip: { x: b.x - 4, y: b.y - 4, width: b.width + 4, height: b.height + 8 } }))
    }
    const closed = await look('menu-closed'), open = await look(show)
    const subs = page.locator('[data-sub]'), out = []
    for (let i = 0; i < await subs.count(); i++) {
      const b = await subs.nth(i).boundingBox(), img = PNG.sync.read(await page.screenshot({ clip: b }))
      let ink = 0
      for (let k = 0; k < img.data.length; k += 4) if (img.data[k] < 120) ink++
      out.push({ hit: await subs.nth(i).evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }), ink })
    }
    // 開著的那一列有底色,不比;比外框四周與其他列
    let off = 0
    for (let y = 0; y < closed.height; y++) for (let x = 0; x < closed.width; x++) {
      if (y >= 40 && y < 84) continue
      const k = (y * closed.width + x) * 4
      if ([0, 1, 2].some((c) => Math.abs(closed.data[k + c] - open.data[k + c]) > 3)) off++
    }
    return [out.length === depth && out.every((o) => o.hit && o.ink > 100) && off === 0, `${JSON.stringify(out)},主選單不同的像素 ${off}`]
  } })),
  ringRow('G-ring-content', 'bar', 0, true, 'ScrollArea 的焦點框圖層在 z 1 的黏頂列上面'),
  ringRow('G-ring-header', 'under', 30, false, 'ScrollArea 捲到外層 z 2 的黏頂頁首底下:焦點框圖層不畫到頁首上'),
  ...[false, true].flatMap((f) => [layerRow('main', '#app-shell-main', f), layerRow('area', AREA_VIEWPORT, f)]),
  { id: 'G-bar', group: 'layer', show: 'bar', what: 'ScrollArea 的捲軸在 z 1 的黏頂列上面', run: async ({ page, d }) => {
    const b = await page.locator('[data-area]').boundingBox()
    await page.mouse.move(b.x + 40, b.y + 200, { steps: 3 })
    await page.waitForSelector('[data-area] > [data-orientation="vertical"]', { timeout: 5000 }).catch(() => { throw new InstrumentError('捲軸沒浮出來') })
    await d.settle()
    const top = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e?.closest('[data-orientation]') ? '捲軸' : e?.textContent.slice(0, 6) }, [b.x + b.width - 4, b.y + 6])
    return [top === '捲軸', `最上面是「${top}」`]
  } },
]
// ── H:浮層本體上產品自己加的 class(原始碼段;2026-12-25)──
// 陰影自己一層的三處(名片、提示、決策卡):本體加 relative,陰影不能被本體裁掉 —— 外面真的有陰影,而且框外跟沒加的那一份逐像素一樣
const around = async ({ page, d }, show) => {
  await page.evaluate((id) => window.__show(id), show)
  await page.waitForSelector(`[data-case="${show}"]`, { state: 'attached' })
  await page.waitForSelector('[data-apart]')
  await d.settle()
  const b = await page.locator('[data-apart]').first().boundingBox()
  const clip = { x: Math.max(0, b.x - 24), y: Math.max(0, b.y - 24), width: b.width + 48, height: b.height + 48 }
  const box = { left: Math.floor(b.x - clip.x), top: Math.floor(b.y - clip.y), right: Math.ceil(b.x - clip.x + b.width), bottom: Math.ceil(b.y - clip.y + b.height) }
  const lit = await page.screenshot({ clip })
  const off = await page.addStyleTag({ content: '[data-apart], [data-apart]::before { box-shadow: none !important }' })
  const flat = await page.screenshot({ clip })
  await off.evaluate((el) => el.remove())
  return { lit, box, clip, shadow: outside(lit, flat, box) }
}
// 只比框外:relative 讓本體的 z 值生效,::before 改畫在半透明邊框上面,框內邊緣的像素差幾階、眼睛看不出來;陰影在框外,要一樣
const outside = (own, plain, box) => {
  const [p, q] = [own, plain].map((x) => PNG.sync.read(x))
  if (p.width !== q.width || p.height !== q.height) return 255
  let most = 0
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
    if (x >= box.left - 1 && x <= box.right && y >= box.top - 1 && y <= box.bottom) continue
    const k = (y * p.width + x) * 4
    for (let c = 0; c < 3; c++) most = Math.max(most, Math.abs(p.data[k + c] - q.data[k + c]))
  }
  return most
}
/** 入口鈕那一角(右下 90×90)有幾個不是底色的像素、幾個有彩色 */
const fabInk = async ({ page, d }, show) => {
  await page.evaluate((id) => window.__show(id), show)
  await page.mouse.move(0, 0)
  await d.settle()
  const b = await page.locator('[data-stage]').boundingBox()
  const img = PNG.sync.read(await page.screenshot({ clip: { x: b.x + b.width - 90, y: b.y + b.height - 90, width: 90, height: 90 } }))
  let ink = 0, color = 0
  for (let k = 0; k < img.data.length; k += 4) {
    const px = [...img.data.slice(k, k + 3)]
    if (px.some((v, c) => Math.abs(v - img.data[c]) > 5)) ink++
    if (Math.max(...px) - Math.min(...px) > 40) color++
  }
  return { ink, color }
}
const FAB_ROWS = [
  ...[['opacity-0', 'style opacity 0'], ['invisible', 'style visibility hidden'], ['display-none', 'style display none'], ['hidden', 'hidden']].map(([id, name]) => ({
    id: `H-fab-${id}`, group: 'own', show: `fab-${id}`, what: `AI 入口鈕給 ${name}:整顆看不到`, run: async (ctx) => {
      const plain = await fabInk(ctx, 'fab-plain'), own = await fabInk(ctx, `fab-${id}`)
      if (plain.ink < 300) throw new InstrumentError(`沒藏的入口鈕也看不到(${plain.ink} 個像素)`)
      return [own.ink === 0, `有東西的像素 ${own.ink}(沒藏的 ${plain.ink})`]
    } })),
  { id: 'H-fab-gray', group: 'own', show: 'fab-gray', what: 'AI 入口鈕給 style filter:整顆變灰', run: async (ctx) => {
    const plain = await fabInk(ctx, 'fab-plain'), own = await fabInk(ctx, 'fab-gray')
    if (plain.color < 100) throw new InstrumentError(`沒加的入口鈕沒有彩色(${plain.color} 個像素)`)
    return [own.color === 0 && own.ink > 300, `彩色像素 ${own.color}(沒加的 ${plain.color}),有東西的 ${own.ink}`]
  } },
  // 看得見的那塊與按鈕一起動:兩個框同一處(padding 是那塊往內縮),看得到的地方點得到
  ...[['margin', 'margin', 40, 0], ['position', 'position 與 left', 40, 0], ['move', 'transform', 40, 0], ['zoom', 'zoom', 60, 0], ['padding', 'padding', 40, 8]].map(([id, name, size, inset]) => ({
    id: `H-fab-${id}`, group: 'own', show: `fab-${id}`, what: `AI 入口鈕給 style ${name}:看得見的那塊跟按鈕一起動,點得到`, run: async ({ page, d }) => {
      await d.settle()
      const m = await page.evaluate(() => {
        const box = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height] }
        const b = document.querySelector('[data-stage] button'), f = document.querySelector('[data-agent-fab-face]'), [x, y, w, h] = box(f)
        return { button: box(b), face: [x, y, w, h], hit: b.contains(document.elementFromPoint(x + w / 2, y + h / 2)) }
      })
      const want = [m.button[0] + inset, m.button[1] + inset, size - 2 * inset, size - 2 * inset]
      return [m.hit && Math.abs(m.button[2] - size) < 0.6 && want.every((v, i) => Math.abs(v - m.face[i]) < 0.6), JSON.stringify(m)]
    } })),
  { id: 'H-fab-border', group: 'own', show: 'fab-border', what: 'AI 入口鈕給 style border:邊框那一圈按得到', run: async ({ page, d }) => {
    await d.settle()
    const hit = await page.evaluate(() => { const b = document.querySelector('[data-stage] button'), f = document.querySelector('[data-agent-fab-face]').parentElement.parentElement, r = f.getBoundingClientRect(), y = r.y + r.height / 2, x = r.x + r.width / 2; return [[r.x + 1.5, y], [r.right - 1.5, y], [x, r.y + 1.5], [x, r.bottom - 1.5]].map(([px, py]) => b.contains(document.elementFromPoint(px, py))) })
    return [hit.every(Boolean), `左右上下 ${hit.map((h) => (h ? '按得到' : '按不到')).join('、')}`]
  } },
  { id: 'H-fab-turn', group: 'own', show: 'fab-turn', what: 'AI 入口鈕給 style 放大加旋轉:跟不分層直接畫的一樣清楚', run: async ({ page, d }) => {
    await page.mouse.move(0, 0)
    await d.settle()
    const clip = await page.locator('[data-stage]').boundingBox(), own = await page.screenshot({ clip })
    const flat = await page.addStyleTag({ content: ':has(> [data-agent-fab-face]) { will-change: auto !important }' })
    const plain = await page.screenshot({ clip })
    await flat.evaluate((e) => e.remove())
    const [a, b] = [own, plain].map((x) => PNG.sync.read(x))
    let off = 0
    for (let k = 0; k < a.data.length; k += 4) if ([0, 1, 2].some((c) => Math.abs(a.data[k + c] - b.data[k + c]) > 8)) off++
    return [off === 0, `不同的像素 ${off}`]
  } },
  ...[['z-class', 'z-50'], ['z-css', '產品自己 CSS 的 z-index: 50']].map(([id, name]) => ({
    id: `H-fab-${id}`, group: 'own', show: `fab-${id}`, what: `AI 入口鈕給 ${name}:在 z 30 的東西上面`, run: async ({ page, d }) => {
      await d.settle()
      const top = await page.evaluate(() => { const b = document.querySelector('[data-stage] button'), r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) })
      return [top, top ? '點得到鈕' : '被蓋住']
    } })),
]
const FAB_FILE = 'components/AgentPanel/agent-panel-fab.tsx'
const FAB_MUTANTS = [
  { id: 'fab-face-ignores-style', what: '產品的 style 只給透明的按鈕(改動前)', red: ['H-fab-opacity-0', 'H-fab-invisible', 'H-fab-display-none', 'H-fab-gray', 'H-fab-margin', 'H-fab-position', 'H-fab-move', 'H-fab-zoom', 'H-fab-padding'], apply: (s) => replaceOnce(replaceOnce(s, /\.\.\.styleWhere\(buttonProps\.style, \(key\) => !key\.startsWith\('outline'\) && !isBorderLine\(key\)\), /, ''), /style=\{styleWhere\(buttonProps\.style, \(key\) => isButtonStyle\(key\) \|\| isBorderLine\(key\)\)\}/, 'style={buttonProps.style}') },
  { id: 'fab-face-ignores-hidden', what: 'hidden 只給透明的按鈕(改動前)', red: ['H-fab-hidden'], apply: (s) => replaceOnce(s, /<span\n\s*hidden=\{buttonProps\.hidden\}/, '<span') },
  { id: 'fab-border-inside', what: '邊框線畫在外框上,按鈕只鋪滿內側', red: ['H-fab-border'], apply: (s) => replaceOnce(s, / && !isBorderLine\(key\)\)/, ')') },
  { id: 'fab-turn-own-layer', what: '放大旋轉時看得見的那塊仍自己一層', red: ['H-fab-turn'], apply: (s) => replaceOnce(s, /!REDRAW_STYLE_KEYS\.some\([^\n]*? && 'will-change/, "'will-change") },
  { id: 'fab-z-class-inside', what: 'z-* 只掛在裡面的殼', red: ['H-fab-z-class', 'H-fab-z-css'], apply: (s) => replaceOnce(replaceOnce(s, /, zClassesOf\(className\)\)\}>/, ')}>'), /layer\.style\.zIndex = productZ/, 'void productZ') },
  { id: 'fab-z-css-inside', what: '產品自己 CSS 的 z-index 只管到裡面的殼(改動前)', red: ['H-fab-z-css'], apply: (s) => replaceOnce(s, /layer\.style\.zIndex = productZ/, 'void productZ') },
].map((m) => ({ ...m, file: FAB_FILE }))
/** 強制陰影由本體自己畫(= 沒拆成兩層時的樣子,`ring-*` 照樣疊得上);拆出來的那一層藏掉 */
const ONE_LAYER = `[data-apart] { --tw-shadow: var(--elevation-200); box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) !important }
[data-apart].elevation-200-apart::before { display: none !important }`
/** 提示、動作選單的陰影寫在行內:產品的 `ring-*`、`shadow-*` 沒有作用 */
const ONE_LAYER_INLINE = `${ONE_LAYER}\n[data-apart] { box-shadow: var(--elevation-200) !important }`
/** 整塊逐像素比(連框內) */
const whole = (a, b) => outside(a, b, { left: 0, top: 0, right: -1, bottom: -1 })
/** 陰影寫在行內的浮層:這兩種 class 取代不掉 */
const INLINE = [['hint', '提示'], ['menu', '動作選單'], ['sub', '子選單']]
const INLINE_KEPT = INLINE.flatMap(([show, name]) => [['none', 'shadow-none'], ['when', '帶條件的 shadow-none']].map(([way, text]) => ({ id: `H-${show}-${way}`, base: show, show: `${show}-${way}`, name, text })))
const OWN_ROWS = [
  ...INLINE_KEPT.map(({ id, base, show, name, text }) => ({ id, group: 'own', show, what: `${name}寫 ${text}:陰影照舊(寫在行內,class 取代不掉)`, run: async (ctx) => {
    const own = await around(ctx, show), plain = await around(ctx, base)
    return [own.shadow === plain.shadow && plain.shadow > 0, `框外的陰影最深 ${own.shadow} / 255(沒加的 ${plain.shadow})`]
  } })),
  { id: 'H-card-tint', group: 'own', show: 'card-tint', what: '名片寫 shadow-red-500:取代原本的陰影,同一般 class 的合併規則', run: async (ctx) => {
    const { shadow } = await around(ctx, 'card-tint')
    return [shadow === 0, `框外的陰影最深 ${shadow} / 255`]
  } },
  ...[['card', '名片'], ['hint', '提示'], ['panel', '彈出面板'], ['menu', '動作選單'], ['sub', '子選單'], ['ask', '決策卡']].map(([show, name]) => ({
    id: `H-${show}-any`, group: 'own', show: `${show}-any-0`, what: `${name}寫任意沒列到的 class:跟陰影沒拆成兩層時一樣`,
    run: async (ctx) => {
      const off = []
      for (const [i, own] of ANY_CLASSES.entries()) {
        const now = await around(ctx, `${show}-any-${i}`), one = await ctx.page.addStyleTag({ content: INLINE.some(([one]) => one === show) ? ONE_LAYER_INLINE : ONE_LAYER })
        const ref = await ctx.page.screenshot({ clip: now.clip })
        await one.evaluate((el) => el.remove())
        const most = whole(now.lit, ref)
        if (most) off.push(`${own} 差 ${most}`)
      }
      return [!off.length, off.join('、') || `${ANY_CLASSES.length} 種都一樣`]
    },
  })),
  ...FAB_ROWS,
  ...[['card', '名片'], ['hint', '提示'], ['panel', '彈出面板'], ['menu', '動作選單'], ['sub', '子選單'], ['ask', '決策卡']].map(([show, name]) => ({
    id: `H-${show}`, group: 'own', show: `${show}-own`, what: `${name}加 ${show === 'ask' ? 'z-10' : 'relative'}:停穩後陰影還在,樣子跟沒加的一樣`,
    run: async (ctx) => {
      const own = await around(ctx, `${show}-own`), plain = await around(ctx, show)
      if (!plain.shadow) throw new InstrumentError(`沒加 class 的${name}也沒有陰影,比不出來`)
      const off = outside(own.lit, plain.lit, plain.box)
      return [own.shadow === plain.shadow && off === 0, `框外的陰影最深 ${own.shadow} / 255(沒加的 ${plain.shadow}),兩份框外最多差 ${off}`]
    },
  })),
  ...[['card', '名片'], ['hint', '提示'], ['panel', '彈出面板'], ['menu', '動作選單'], ['sub', '子選單']].flatMap(([show, name]) => [
    ...[['none', 'shadow-none'], ['force', '帶 ! 的 shadow-none'], ['when', '帶條件的 shadow-none'], ['style', 'style 的 boxShadow none']].map(([way, text]) => ({ id: `H-${show}-${way}`, group: 'own', show: `${show}-${way}`, what: `${name}寫 ${text}:陰影拿得掉`, run: async (ctx) => {
      const { shadow } = await around(ctx, `${show}-${way}`)
      return [shadow === 0, `框外的陰影最深 ${shadow} / 255`]
    } })).filter((row) => !INLINE_KEPT.some(({ id }) => id === row.id)),
    { id: `H-${show}-blur`, group: 'own', show: `${show}-blur`, what: `${name}加 backdrop-blur-sm:陰影還在`, run: async (ctx) => {
      const own = await around(ctx, `${show}-blur`), plain = await around(ctx, show)
      return [own.shadow === plain.shadow && plain.shadow > 0, `框外的陰影最深 ${own.shadow} / 255(沒加的 ${plain.shadow})`]
    } },
  ]),
  { id: 'H-ask-place', group: 'own', show: 'ask-place', what: '決策卡自己的 bottom-4、z-50 有作用:離輸入區底 16,蓋在 z 30 的東西上面', run: async ({ page, d }) => {
    await d.settle()
    const m = await page.evaluate(() => {
      const card = document.querySelector('[data-apart]'), slot = card.offsetParent, r = card.getBoundingClientRect()
      const veil = Object.assign(document.createElement('div'), { style: 'position:absolute;inset:-400px 0 0;z-index:30' })
      slot.append(veil)
      const over = card.contains(document.elementFromPoint(r.x + r.width / 2, r.y + 8))
      veil.remove()
      return { slot: slot.className, off: Math.round(slot.getBoundingClientRect().bottom - r.bottom), over }
    })
    return [m.slot === 'relative' && m.off === 16 && m.over, JSON.stringify(m)]
  } },
  { id: 'H-ask-short', group: 'own', show: 'ask-short', what: '決策卡自己的 max-h-[200px] 有作用,標題列與按鈕都還在', run: async ({ page, d }) => {
    await d.settle()
    const m = await page.evaluate(() => { const c = document.querySelector('[data-apart]'), r = c.getBoundingClientRect(), last = [...c.querySelectorAll('button')].at(-1).getBoundingClientRect(); return { height: r.height, inside: last.bottom <= r.bottom && last.top >= r.top } })
    return [Math.abs(m.height - 200) < 0.5 && m.inside, JSON.stringify(m)]
  } },
]
const OWN_MUTANTS = [
  ...FAB_MUTANTS,
  { id: 'ask-shadow-apart', what: '決策卡有自己的 class 時陰影仍不用一般寫法', file: 'components/AgentPanel/agent-panel.tsx', red: ['H-ask-any'], apply: (s) => replaceOnce(s, /z-10 shadow-\[var\(--elevation-200\)\]'/, "z-10 elevation-200-apart'") },
  { id: 'ask-no-shadow', what: '決策卡有自己的 class 時沒有陰影', file: 'components/AgentPanel/agent-panel.tsx', red: ['H-ask', 'H-ask-any'], apply: (s) => replaceOnce(s, /z-10 shadow-\[var\(--elevation-200\)\]'/, "z-10'") },
  { id: 'inline-no-shadow', what: '陰影寫在行內的浮層拆不成兩層時,本體沒有接手畫', file: 'lib/overlay-own-shadow.ts', red: INLINE.flatMap(([one]) => ['', '-any', '-none', '-when', '-blur'].map((way) => `H-${one}${way}`)), apply: (s) => replaceOnce(s, /\{ style: \{ boxShadow: 'var\(--elevation-200\)' \} \}/, '{}') },
  { id: 'inline-in-class', what: '寫在行內的陰影改寫在 class', file: 'lib/overlay-own-shadow.ts', red: INLINE.flatMap(([one]) => ['any', 'none', 'when'].map((way) => `H-${one}-${way}`)), apply: (s) => replaceOnce(s, /\{ style: \{ boxShadow: 'var\(--elevation-200\)' \} \}/, "{ className: 'shadow-[var(--elevation-200)]' }") },
  { id: 'no-merge-after', what: '換成一般陰影後沒有再合併', file: 'lib/overlay-own-shadow.ts', red: ['H-card-tint'], apply: (s) => replaceOnce(s, /\? cn\((classes\.replace\([^)]*\)[^)]*\))\)/, '? $1') },
  { id: 'no-own-shadow', what: '拆不成兩層時本體沒有接手畫陰影', file: 'lib/overlay-own-shadow.ts', red: ['H-card', 'H-card-any', 'H-card-blur', 'H-panel', 'H-panel-any', 'H-panel-blur'], apply: (s) => replaceOnce(s, /'shadow-\[var\(--elevation-200\)\]'/, "''") },
  { id: 'ask-frame-stays', what: '決策卡有自己的 class 時外框仍佔位(改動前)', file: 'components/AgentPanel/agent-panel.tsx', red: ['H-ask-place', 'H-ask-any'], apply: (s) => replaceOnce(s, /const custom = .*\n/, 'const custom = false\n') },
  { id: 'panel-never-own', what: '彈出面板沒有經過判斷(改動前)', file: 'components/Popover/popover.tsx', red: ['H-panel-any', 'H-panel-none', 'H-panel-force', 'H-panel-when', 'H-panel-style', 'H-panel-blur'], apply: (s) => replaceOnce(s, /\), className, style, POPOVER_LOOK_CLASS\)\}\n\s*\/\/ 高度上限/, "), '', undefined, POPOVER_LOOK_CLASS)}\n          // 高度上限") },
  { id: 'cover-overlay-frame', what: '有自己 class 的決策卡被當成頁面上的卡片蓋角(改動前)', file: 'lib/corner-cover.ts', red: ['H-ask-any'], apply: (s) => replaceOnce(s, / && !box\.classList\.contains\(OVERLAY_FRAME_CLASS\)/, '') },
  { id: 'limit-over-own', what: '高度上限蓋掉產品自己的', file: 'components/AgentPanel/agent-decision-card-bounds.ts', red: ['H-ask-short'], apply: (s) => replaceOnce(s, /maxHeight === 'none' \? limit : .*\n/, 'limit\n') },
  { id: 'shadow-never-own', what: '本體變成定位基準、或 style 換陰影時不畫回本體(改動前)', file: 'lib/overlay-own-shadow.ts', red: ['H-card-any', 'H-card-none', 'H-card-force', 'H-card-when', 'H-card-style', 'H-card-tint', 'H-card-blur', 'H-hint-any', 'H-hint-force', 'H-hint-style', 'H-hint-blur', 'H-panel-any', 'H-panel-none', 'H-panel-force', 'H-panel-when', 'H-panel-style', 'H-panel-blur', 'H-menu-any', 'H-menu-force', 'H-menu-style', 'H-menu-blur', 'H-sub-any', 'H-sub-force', 'H-sub-style', 'H-sub-blur'], apply: (s) => replaceOnce(s, /return \(\n/, 'return false && (\n') },
  { id: 'class-all-safe', what: '產品的 class 一律當成安全', file: 'lib/overlay-own-shadow.ts', red: ['H-card-any', 'H-card-none', 'H-card-force', 'H-card-when', 'H-card-tint', 'H-card-blur', 'H-hint-any', 'H-hint-force', 'H-hint-blur', 'H-panel-any', 'H-panel-none', 'H-panel-force', 'H-panel-when', 'H-panel-blur', 'H-menu-any', 'H-menu-force', 'H-menu-blur', 'H-sub-any', 'H-sub-force', 'H-sub-blur'], apply: (s) => replaceOnce(s, /&& !SAFE_CLASS\.test\(one\)/, '&& false') },
].map((m) => ({ ...m, group: 'own' }))
const MAIN_CLASS = /min-h-0 overflow-y-auto focus-visible/, AREA_CLASS = /corner-notch:rounded-none outline-none/
const LAYER_MUTANTS = [
  { id: 'drag-counts-as-fixed', what: 'DS 自己的拖曳把手、探針也算 fixed,放表格的對話框照舊裁圓角(改動前)', red: ['G-drag-table'], css: '[data-corners-free]:has([data-row-drag-handle], [data-fixed-origin-probe]) { overflow: hidden !important }' },
  { id: 'live-not-counted', what: '讀屏播報的一律不算,產品的通知也被裁(改動前)', red: ['G-fixed-live'], css: "[data-corner-notch]:has([aria-live]:not([id^='DndLiveRegion'])) > [data-corner-window] > [data-corner-track] { display: block !important; transform: translateY(0) !important }" },
  { id: 'own-fixed-counts', what: 'DS 自己的 fixed 也算(改動前)', red: ['G-fixed-own'], css: "[data-corner-notch]:has([data-row-drag-handle]) > [data-corner-window] > [data-corner-track] { display: contents !important }" },
  { id: 'cover-relative', what: '蓋角把外框一律改成 relative(改動前)', red: ['G-cover-absolute'], css: '[data-corner-cover] { position: relative !important }' },
  { id: 'sub-inside-track', what: '捲動內容裡有開著的浮層時照樣加會動的位移(改動前)', red: ['G-menu-one', 'G-menu-two', 'G-fixed-class', 'G-fixed-bang', 'G-fixed-live', 'G-fixed-inline'], css: '[data-corner-notch] > [data-corner-window] > [data-corner-track] { display: block !important; transform: translateY(0) !important }' },
  { id: 'main-isolate', what: '主內容區恆 isolate(改動前)', file: 'components/AppShell/app-shell.tsx', red: ['G-main', 'G-area', 'G-main-focus', 'G-area-focus'], apply: (s) => replaceOnce(s, MAIN_CLASS, 'min-h-0 overflow-y-auto isolate focus-visible') },
  { id: 'main-isolate-on-focus', what: '主內容區只在聚焦時 isolate', file: 'components/AppShell/app-shell.tsx', red: ['G-main-focus'], apply: (s) => replaceOnce(s, MAIN_CLASS, 'min-h-0 overflow-y-auto focus-visible:isolate focus-visible') },
  { id: 'area-isolate', what: 'ScrollArea 捲動區恆 isolate(改動前)', file: 'components/ScrollArea/scroll-area.tsx', red: ['G-area', 'G-area-focus'], apply: (s) => replaceOnce(s, AREA_CLASS, 'corner-notch:rounded-none isolate outline-none') },
  { id: 'area-isolate-on-focus', what: 'ScrollArea 捲動區只在聚焦時 isolate', file: 'components/ScrollArea/scroll-area.tsx', red: ['G-area-focus'], apply: (s) => replaceOnce(s, AREA_CLASS, 'corner-notch:rounded-none focus-visible:isolate outline-none') },
  { id: 'bar-no-z', what: '捲軸沒有自己的 z 值', file: 'components/ScrollArea/scroll-area.tsx', red: ['G-bar'], apply: (s) => replaceOnce(s, /'z-\[1\] flex touch-none/, "'flex touch-none") },
  { id: 'ring-too-high', what: 'ScrollArea 的框圖層 z 20', file: 'components/ScrollArea/scroll-area.tsx', red: ['G-ring-header'], apply: (s) => replaceOnce(s, /after:z-\[1\] /, 'after:z-20 ') },
  { id: 'ring-no-z', what: 'ScrollArea 的框圖層沒有自己的 z 值', file: 'components/ScrollArea/scroll-area.tsx', red: ['G-ring-content'], apply: (s) => replaceOnce(s, /after:z-\[1\] /, '') },
].map((m) => ({ ...m, group: 'layer' }))
current = 'G'
rec(await runSourceRows({ name: 'layer-order', harness: LAYER_HARNESS, rows: [...LAYER_ROWS, ...OWN_ROWS], mutants: [...LAYER_MUTANTS, ...OWN_MUTANTS], selftest: SELFTEST }) === 0, '主內容區裡的全螢幕層不被面板壓住;產品自己加的 class 與 style 有作用(逐列見上)')
if (process.argv.includes('--source')) process.exit(redBy.G ? 1 : 0)

const { startDialogCoexistenceFixture, FixtureInstrumentError } = await import('../../lib/dialog-coexistence-fixture.mjs')
const { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, requireFreshStorybookBuild, settleAfterInteraction, STORY_WAIT_CAP_MS, StoryRenderInstrumentError } = await import('../../lib/launch-browser.mjs')

const root = path.resolve(REPO, arg('static', 'storybook-static'))
requireFreshStorybookBuild(root, [
  'packages/design-system/src/components/Toast/toast.tsx',
  'packages/design-system/src/components/Tooltip/tooltip.tsx',
  'packages/design-system/src/components/Dialog/dialog.tsx',
  'packages/design-system/src/components/Dialog/dialog.stories.tsx',
  'packages/design-system/src/components/AgentPanel/agent-panel.tsx',
  'packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx',
  'packages/design-system/src/components/AgentPanel/agent-panel.stories.tsx',
  // F:容器裡拖曳(拖影的住處與對話框裡的列拖曳)
  'packages/design-system/src/lib/drag-overlay-portal.tsx',
  'packages/design-system/src/components/DataTable/data-table.tsx',
  'packages/design-system/src/components/DataTable/data-table.stories.tsx',
  // D:用變數疊放的頭像 / Tag 與它們的列
  'packages/design-system/src/components/OverflowIndicator/overflow-tag-list.tsx',
  'packages/design-system/src/components/Combobox/combobox.tsx',
  'packages/design-system/src/components/Combobox/combobox.stories.tsx',
  'packages/design-system/src/components/Avatar/avatar.tsx',
  'packages/design-system/src/components/PeoplePicker/person-display.tsx',
  'packages/design-system/src/components/PeoplePicker/people-picker.stories.tsx',
  'packages/design-system/src/components/DataTable/data-table.tsx',
  'packages/design-system/src/components/DataTable/data-table.stories.tsx',
  // E:並存 modal 的本體
  'packages/design-system/src/components/FileViewer/file-viewer.tsx',
  'packages/design-system/src/components/FileViewer/file-viewer.stories.tsx',
  // C3:遮罩標記與 body 保持可點的那條樣式
  'packages/design-system/src/lib/overlay-modal-mask.ts',
  'packages/design-system/src/styles/base.css',
])
const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
const index = JSON.parse(fs.readFileSync(path.join(server.snapshot?.dir ?? root, 'index.json'), 'utf8'))
const findEntry = (re) => Object.values(index.entries).find((e) => e.type === 'story' && re.test(e.id))?.id
const DEMO = findEntry(/agentpanel.*--url-registry-demo$/)
const DIALOG_FORM = findEntry(/components-dialog-.*--with-form$/)
if (!DEMO || !DIALOG_FORM) {
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:找不到 story(網址註冊表示意 ${DEMO ?? '缺'} / Dialog 表單 ${DIALOG_FORM ?? '缺'})`)
  await server.stop()
  process.exit(1)
}

const TOAST = '[data-sonner-toast][data-mounted="true"]'
const PANEL = '[role="complementary"][aria-label="智慧代理"]'
const FAB = 'button[aria-label*="開啟智慧代理"]'
/**
 * 對照組:改動前 —— sonner 內建的值;壓低 —— 低於 AI agent 浮層(45)與一般 modal(50)。
 * 用**行內 important**寫在清單上:DS 的 `!z-[60]` 是 layer 裡的 important,會贏過任何沒有 layer 的 important 樣式表
 *(cascade 對 important 反轉 layer 順序)—— 注入 `<style>` 改不動它,對照組就會假裝有在量(第一版就是這樣,全綠)。
 */
const CONTROL_Z = { old: '999999999', low: '44' }
/** 只在量 A、B、C1、C2 的那一刻:讓 Toast 與提示吃指標(只量誰畫在上面,不受可不可點影響;可不可點由 C3 量),不碰 z-index / 位置 */
const HIT_CSS = '[data-sonner-toaster],[data-sonner-toaster] *,[data-radix-popper-content-wrapper],[data-radix-popper-content-wrapper] *{pointer-events:auto!important}'
/**
 * 每一個等待的天花板(= openStory 每段等待的預設,只讀 lib/launch-browser.mjs 的 STORY_WAIT_CAP_MS 那一份)。成功與否一律由**元素本身**決定(Toast 出現、提示出現、Dialog 卸載、
 * 面板換成浮層、sonner 的暫停旗標、版面連續 10 個影格靜止),天花板只在訊號永遠不來時才用得到 —— 放寬不會造成假綠,
 * 只讓慢的機器多等一會兒(M32 第四題:機器慢不能讓閘紅)。
 */
const WAIT_MS = STORY_WAIT_CAP_MS
/** 重現慢機器:`--cpu-throttle=N`(CDP Emulation.setCPUThrottlingRate;4–6 約等於 GitHub ubuntu runner)。預設 1 = 不降速 */
const CPU_THROTTLE = Number(arg('cpu-throttle', 1))

const browser = await launchBrowser()
const VIEWPORT = { width: 1440, height: 900 }
const context = await browser.newContext({ viewport: VIEWPORT, reducedMotion: 'no-preference' })
const page = await context.newPage()
if (CPU_THROTTLE > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: CPU_THROTTLE })

/**
 * 頁面端(以 page.evaluate 序列化傳入,不得引用外部變數):那一刻的 Dialog / Toast / 浮層 / 焦點 / 代理面板 —— 只供訊息,
 * 讓逾時當下就看得出卡在什麼狀態,不必重跑。
 */
function pageState() {
  const text = (el) => (el.innerText ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 16)
  const flag = (el, attr, word) => (el.getAttribute(attr) === 'true' ? word : '')
  const dialogs = [...document.querySelectorAll('[role="dialog"]')].map((el) => `${el.getAttribute('data-state') ?? '?'}「${text(el)}」`)
  const toasts = [...document.querySelectorAll('[data-sonner-toast]')].map((el) => `${el.getAttribute('data-mounted') === 'true' ? '' : '未掛上 '}${flag(el, 'data-removed', '移除中 ')}${flag(el, 'data-expanded', '暫停中 ')}「${text(el)}」`)
  const floating = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > [data-state]')].map((el) => `${el.getAttribute('data-state')}「${text(el)}」`)
  const a = document.activeElement
  const active = !a || a === document.body ? 'body' : `${a.tagName.toLowerCase()}${a.getAttribute('aria-label') ? `「${a.getAttribute('aria-label')}」` : a.id ? `#${a.id}` : ''}`
  const panel = document.querySelector('[role="complementary"][aria-label="智慧代理"]')?.getAttribute('data-agent-panel-mode') ?? '無'
  return `Dialog ${dialogs.join('、') || '無'};Toast ${toasts.join('、') || '無'};浮層 ${floating.join('、') || '無'};焦點 ${active};代理面板 ${panel}`
}
/**
 * 每一步都有名字(2026-10-14):任何一步逾時或前提不成立,訊息點名是哪一步、等了多久,並附上那一刻的頁面狀態(pageState)。
 * 改之前情境 B 有三個長得一樣的 waitForFunction,33 次裡有 1 次只留下「page.waitForFunction: Timeout 10000ms exceeded.」——
 * 分不出卡在哪一個,也就查不出原因。
 */
async function step(label, fn) {
  const t0 = Date.now()
  try {
    return await fn()
  } catch (error) {
    const state = await page.evaluate(pageState).catch((e) => `讀不到(${String(e?.message ?? e).split('\n')[0]})`)
    throw new Error(`[${label}] ${String(error?.message ?? error).split('\n')[0]}(這一步等了 ${Date.now() - t0}ms)—— 當下:${state}`)
  }
}
async function settle(label) {
  await step(`${label} 版面連續 10 個影格靜止`, async () => {
    const s = await settleAfterInteraction(page, { frames: 10, capMs: WAIT_MS })
    if (!s.ok) throw new Error(`${WAIT_MS / 1000} 秒內沒有靜止(${JSON.stringify(s)})`)
  })
}
/** target = story id(字串),或不是 story 的夾具頁 { url, notFound }(E2 並存 Dialog,lib/dialog-coexistence-fixture.mjs) */
async function scenario(name, target, waitFor, body, { viewport = VIEWPORT } = {}) {
  current = name
  await page.setViewportSize(viewport)
  const url = typeof target === 'string' ? `${server.origin}/iframe.html?id=${encodeURIComponent(target)}&viewMode=story` : target.url
  try {
    await openStory(page, url, { waitFor, settleFrames: 10, notFound: typeof target === 'string' ? server.notFound : target.notFound })
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.log(`✗ 情境 ${name}:${error.message}`)
    instrumentFails.push({ scenario: name, detail: error.detail })
    return
  }
  try {
    await body()
  } catch (error) {
    // 用 current 不用 name:B 的後半是 C1,紅在那裡就要說是 C1
    console.log(`✗ 情境 ${current} 沒量到:${error.message.split('\n')[0]}`)
    instrumentFails.push({ scenario: current, detail: error.message.split('\n')[0] })
  }
}
/** 對照組的值寫進每一份 Toast 清單的行內樣式(清單在有 Toast 時才出現 → 用 MutationObserver 補上之後出現的) */
async function setControl(kind) {
  const applied = await page.evaluate((z) => {
    window.__layerOrderControl?.disconnect()
    const apply = () => document.querySelectorAll('[data-sonner-toaster]').forEach((ol) => (z ? ol.style.setProperty('z-index', z, 'important') : ol.style.removeProperty('z-index')))
    apply()
    if (z) { const mo = new MutationObserver(apply); mo.observe(document.body, { childList: true, subtree: true }); window.__layerOrderControl = mo }
    return [...document.querySelectorAll('[data-sonner-toaster]')].map((ol) => getComputedStyle(ol).zIndex)
  }, kind ? CONTROL_Z[kind] : null)
  if (kind && applied.some((z) => z !== CONTROL_Z[kind])) throw new Error(`對照組沒套上:清單 z-index ${applied.join(' / ')} ≠ ${CONTROL_Z[kind]}`)
}
const waitToast = (label, text) => step(`${label} 等 Toast「${text}」出現`, () => page.waitForFunction(({ sel, text }) => [...document.querySelectorAll(sel)].some((el) => (el.textContent ?? '').includes(text)), { sel: TOAST, text }, { timeout: WAIT_MS, polling: 'raf' }))
const waitTooltip = (label, text) => step(`${label} 等提示「${text}」打開`, () => page.waitForFunction((text) => [...document.querySelectorAll('[role="tooltip"]')].some((el) => (el.textContent ?? '').includes(text) && el.closest('[data-radix-popper-content-wrapper]')), text, { timeout: WAIT_MS, polling: 'raf' }))
/**
 * 讓 Toast 量完之前不會自己關掉(2026-10-14,M32 第四題):沒有 action 的 Toast 4 秒後自己關(toast.spec.md「API」duration),
 * 而 B 從 Toast 出現到 C1 量完要走「Dialog 收起 → 再打開 → 指標移到關閉鈕 → 提示 500ms 延遲 → 平移 → 量 → 再平移 → 量」,
 * 每一段都等版面靜止 —— 本機已經吃掉大半個 4 秒,慢的機器超過就變成「找不到 Toast」(儀器失效 = 閘因為機器慢而紅)。
 * 做法 = sonner 自己的暫停條件:指標在清單上(`onMouseMove → setExpanded(true)`,expanded 時計時器暫停)。只送一個合成的
 * mousemove 給清單,真指標不動(它要留在觸發點上)。真指標滑過暫停是 C3 自己量的一項,不靠這支。
 * 只有一則 Toast 時 expanded 不改它的位置(最前面那一則位移 0、高度不變)。等的是 sonner 自己的 `data-expanded="true"`
 *(= 計時器已暫停),不是睡;量的時候 hitTest 再用文字找一次 Toast,不在 = 儀器失效。
 */
async function holdToast(label, text) {
  await step(`${label} 暫停 Toast「${text}」的自動關閉`, async () => {
    const sent = await page.evaluate((text) => {
      const ol = [...document.querySelectorAll('[data-sonner-toast][data-mounted="true"]')].find((el) => (el.textContent ?? '').includes(text))?.closest('[data-sonner-toaster]')
      if (!ol) return false
      ol.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true, view: window }))
      return true
    }, text)
    if (!sent) throw new Error(`找不到 Toast「${text}」`)
    await page.waitForFunction((text) => [...document.querySelectorAll('[data-sonner-toast][data-expanded="true"]')].some((el) => (el.textContent ?? '').includes(text)), text, { timeout: WAIT_MS, polling: 'raf' })
  })
  return Date.now()
}
/** 提示的可見盒子與它在觸發點的哪一側(Radix 的 data-side) */
const tooltipBox = (label, text) => step(`${label} 量提示「${text}」的盒子`, async () => {
  const tip = await page.evaluate((text) => {
    const v = [...document.querySelectorAll('[role="tooltip"]')].find((el) => (el.textContent ?? '').includes(text))?.closest('[data-radix-popper-content-wrapper]')?.firstElementChild
    if (!v) return null
    const r = v.getBoundingClientRect()
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, side: v.getAttribute('data-side') }
  }, text)
  if (!tip) throw new Error(`提示「${text}」沒有盒子`)
  return tip
})
/** 提示在觸發點哪一側 → Toast 對齊提示的「外側」緣,不越過 8px 間距蓋到觸發點(蓋到觸發點會讓指標開的提示因指標離開而關掉) */
const awayFromTrigger = (side) => (side === 'top' ? 'bottom' : side === 'bottom' ? 'top' : 'center')
const boxOf = (label, locator) => step(label, async () => {
  const b = await locator.boundingBox()
  if (!b) throw new Error('沒有盒子(不在版面上)')
  return b
})

/**
 * 命中測試:在 `region`(預設 = 上層元素的盒子往內縮 inset,避開圓角)裡每 step px 取一點,問 elementFromPoint 落在誰身上。
 * 回 { topHits, otherHits, total, region, topZ, otherZ }。top / other 用「找到元素的函式名」描述,在頁面裡解析。
 */
const hitTest = (spec) => page.evaluate(async ({ spec, HIT_CSS }) => {
  const find = (s) => {
    if (s.kind === 'tooltip') return [...document.querySelectorAll('[role="tooltip"]')].find((el) => (el.textContent ?? '').includes(s.text))?.closest('[data-radix-popper-content-wrapper]') ?? null
    if (s.kind === 'toast') return [...document.querySelectorAll('[data-sonner-toast][data-mounted="true"]')].find((el) => (el.textContent ?? '').includes(s.text)) ?? null
    return document.querySelector(s.selector)
  }
  const top = find(spec.top)
  const other = find(spec.other)
  if (!top || !other) return { missing: !top ? spec.top : spec.other }
  const visual = (el) => (el.matches('[data-radix-popper-content-wrapper]') ? el.firstElementChild ?? el : el)
  const rect = (el) => { const r = visual(el).getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }
  const shrink = (r, d) => ({ left: r.left + d, top: r.top + d, right: r.right - d, bottom: r.bottom - d })
  const inter = (a, b) => ({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) })
  const topRect = rect(top)
  const otherRect = rect(other)
  // 只量兩者真的重疊的那一塊(各自內縮,避開圓角與陰影):那裡才問得出「誰在上面」
  const region = inter(shrink(topRect, spec.inset), shrink(otherRect, spec.inset))
  const out = { topRect, otherRect, region, topZ: getComputedStyle(top.closest('[data-sonner-toaster]') ?? top).zIndex, otherZ: getComputedStyle(other.closest('[data-sonner-toaster]') ?? other).zIndex, topHits: 0, otherHits: 0, elseHits: 0, total: 0, sampleElse: null }
  if (region.right - region.left < 1 || region.bottom - region.top < 1) return out
  const style = document.createElement('style')
  style.textContent = HIT_CSS
  document.head.append(style)
  try {
    const xs = []; const ys = []
    for (let x = region.left; x <= region.right; x += spec.step) xs.push(x)
    for (let y = region.top; y <= region.bottom; y += spec.step) ys.push(y)
    if (xs.at(-1) !== region.right) xs.push(region.right)
    if (ys.at(-1) !== region.bottom) ys.push(region.bottom)
    for (const x of xs) for (const y of ys) {
      const el = document.elementFromPoint(x, y)
      out.total++
      if (el && top.contains(el)) out.topHits++
      else if (el && other.contains(el)) out.otherHits++
      else { out.elseHits++; out.sampleElse ??= el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}.${String(el.className).slice(0, 60)}` : 'null' }
    }
  } finally { style.remove() }
  return out
}, { spec, HIT_CSS })

const fmt = (b) => (b ? `[${Math.round(b.left)},${Math.round(b.top)} – ${Math.round(b.right)},${Math.round(b.bottom)}]` : 'null')
/**
 * 量一次「誰在上面」並判定:前提(兩者都在、真的重疊)不成立 = 儀器失效(丟錯,由 step 帶上步驟名與頁面狀態);
 * 成立後才判 top 是否全贏(rec,不丟錯)。
 */
async function measureTop(label, verdict, spec, { minSamples = 4 } = {}) {
  const h = await step(`${label} 命中測試`, async () => {
    const h = await hitTest(spec)
    if (h.missing) throw new Error(`找不到 ${JSON.stringify(h.missing)}`)
    if (h.total < minSamples) throw new Error(`兩者沒有重疊(上 ${fmt(h.topRect)} / 下 ${fmt(h.otherRect)})—— 量不到誰在上面,不是通過`)
    return h
  })
  rec(h.topHits === h.total, verdict, `命中上層 ${h.topHits}/${h.total}、下層 ${h.otherHits}、其他 ${h.elseHits}${h.sampleElse ? `(${h.sampleElse})` : ''};z ${h.topZ} vs ${h.otherZ};重疊區 ${fmt(h.region)}`)
  return h
}
/** 把 Toast 清單平移到 target 上(只動位置):align = 'center' | 'top' | 'bottom'(讓 Toast 的上 / 下緣對齊 target 的上 / 下緣,不越過另一側) */
async function moveToastOnto(label, toastText, targetRect, align = 'center') {
  await step(`${label} 把 Toast「${toastText}」平移到 ${fmt(targetRect)}(${align})`, async () => {
    const moved = await page.evaluate(({ toastText, t, align }) => {
      const toast = [...document.querySelectorAll('[data-sonner-toast][data-mounted="true"]')].find((el) => (el.textContent ?? '').includes(toastText))
      const ol = toast?.closest('[data-sonner-toaster]')
      if (!toast || !ol) return null
      const zBefore = getComputedStyle(ol).zIndex
      const r = toast.getBoundingClientRect()
      const dx = (t.left + t.right) / 2 - (r.left + r.right) / 2
      const dy = align === 'top' ? t.top - r.top : align === 'bottom' ? t.bottom - r.bottom : (t.top + t.bottom) / 2 - (r.top + r.bottom) / 2
      ol.style.setProperty('translate', `${dx}px ${dy}px`, 'important')
      return { zBefore, zAfter: getComputedStyle(ol).zIndex }
    }, { toastText, t: targetRect, align })
    if (!moved) throw new Error(`找不到 Toast「${toastText}」`)
    if (moved.zBefore !== moved.zAfter) throw new Error(`平移改到了 z-index(${moved.zBefore} → ${moved.zAfter})—— 量具汙染`)
  })
  await settle(label)
}
const resetToast = (label) => step(`${label} Toast 回原位`, () => page.evaluate(() => document.querySelectorAll('[data-sonner-toaster]').forEach((ol) => ol.style.removeProperty('translate'))))
/** 報告(不判定):Toast 從出現到最後一次量測經過多久 —— 對照 sonner 自己關掉的 4 秒,看得出暫停是不是必要 */
const reportHeld = (text, since) => console.log(`ℹ ${current} 報告(不判定):Toast「${text}」出現到最後一次量測 ${Date.now() - since}ms(無 action 的 Toast 4000ms 自己關;量測期間已暫停)`)
/** 建一筆任務 → 等 Toast「任務已建立」→ 暫停它(A 與 C2 共用;示意的「新增任務」對話框) */
async function createTask(prefix) {
  await step(`${prefix}1 點「新增任務」`, () => page.click('#demo-new-task', { timeout: WAIT_MS }))
  await step(`${prefix}2 等任務標題欄`, () => page.waitForSelector('#demo-task-title', { timeout: WAIT_MS }))
  await step(`${prefix}3 點任務標題欄`, () => page.click('#demo-task-title', { timeout: WAIT_MS }))
  await step(`${prefix}4 打任務標題`, () => page.keyboard.type('補 QA 環境資訊'))
  await step(`${prefix}5 點「建立任務」`, () => page.click('#demo-task-save', { timeout: WAIT_MS }))
  await waitToast(`${prefix}6`, '任務已建立')
  return holdToast(`${prefix}7`, '任務已建立')
}

// ── A 入口鈕的提示 vs Toast(回報的場景:面板關著、入口鈕在家)──────────────────────────────────
// Toast 依 toast.spec.md「落點」甲以整個視窗為準、不避讓 → 入口鈕在家時 Toast 疊在入口鈕上,指標點不到被蓋住的那一大塊;
// 鍵盤使用者 Tab 到入口鈕一樣會打開它的提示(可見焦點即開;程式搬來的焦點不開,tooltip.spec.md「A11y 預設」)。提示開在入口鈕上方,與單則 Toast 不一定重疊 →
// 跟 B 一樣把 Toast 平移到提示上(只動位置、不動 z-index),讓「重疊」是確定的前提。
await scenario('A', DEMO, PANEL, async () => {
  if (SELFTEST) await setControl('old')
  await step('A1 點「關閉面板」', () => page.click('button[aria-label="關閉面板"]', { timeout: WAIT_MS }))
  await step('A2 等入口鈕出現', () => page.waitForSelector(FAB, { timeout: WAIT_MS }))
  await settle('A3')
  const since = await createTask('A4.')
  await settle('A5')
  // 用盒子算(不用 elementFromPoint):暫停中的 Toast 上緣外還有 sonner 的懸停橋(::after,gap + 1px),會把數字算大
  const cover = await step('A6 量入口鈕被 Toast 蓋住多少', () => page.evaluate(({ FAB, TOAST }) => {
    const f = document.querySelector(FAB)?.getBoundingClientRect()
    const t = [...document.querySelectorAll(TOAST)].find((el) => (el.textContent ?? '').includes('任務已建立'))?.getBoundingClientRect()
    if (!f || !t) return null
    const w = Math.max(0, Math.min(f.right, t.right) - Math.max(f.left, t.left))
    const h = Math.max(0, Math.min(f.bottom, t.bottom) - Math.max(f.top, t.top))
    return Math.round((w * h) / (f.width * f.height) * 100)
  }, { FAB, TOAST }))
  console.log(`ℹ A 報告(不判定):入口鈕的盒子 ${cover ?? '?'}% 在 Toast 的盒子底下 —— 甲:Toast 不避讓、疊在入口鈕上(toast.spec.md「落點」),指標點不到那一塊`)
  // 真按 Tab 走到入口鈕(使用者的路徑),不用 locator.focus():前一步是滑鼠點「建立任務」,程式 focus() 拿到的不是 :focus-visible,
  // 依 tooltip.spec.md「A11y 預設」程式搬來的焦點不開提示(2026-11-26 起)—— 舊寫法在 CI 等提示 30 秒逾時,量的不是使用者會遇到的情況。
  await step('A7 鍵盤 Tab 走到入口鈕', async () => {
    for (let i = 0; i < 80; i++) {
      if (await page.evaluate((s) => document.activeElement?.matches(s) ?? false, FAB)) {
        if (!(await page.evaluate(() => document.activeElement?.matches(':focus-visible') ?? false))) throw new Error('Tab 到了入口鈕,焦點卻不是 :focus-visible —— 量具前提不成立')
        return
      }
      await page.keyboard.press('Tab')
    }
    throw new Error('按了 80 下 Tab 還沒走到入口鈕')
  })
  await waitTooltip('A8', '問我或推走我')
  await settle('A9')
  const tip = await tooltipBox('A10', '問我或推走我')
  await moveToastOnto('A11', '任務已建立', tip, awayFromTrigger(tip.side))
  await measureTop('A12', '入口鈕的提示「問我或推走我」與 Toast 重疊處全是提示(提示整塊看得到)', { top: { kind: 'tooltip', text: '問我或推走我' }, other: { kind: 'toast', text: '任務已建立' }, inset: 6, step: 3 })
  // 整塊提示(不只重疊區)都命中提示本身
  const whole = await step('A13 命中測試(提示本體)', () => hitTest({ top: { kind: 'tooltip', text: '問我或推走我' }, other: { kind: 'tooltip', text: '問我或推走我' }, inset: 6, step: 3 }))
  rec(whole.total > 0 && whole.topHits === whole.total, '提示本體內每一點都命中提示', `${whole.topHits}/${whole.total}`)
  reportHeld('任務已建立', since)
  if (SELFTEST) await setControl(null)
})

// ── B / C1 Dialog 裡的提示 vs Toast;Toast vs 一般 Dialog(z-50)的遮罩與本體 ─────────────────────
await scenario('B', DIALOG_FORM, 'button', async () => {
  // 觸發鈕 2026-10-20 由「開啟 Modal」改為使用者會按的動作「建立專案」(獨立驗證 OV-14;dialog.stories WithForm)
  await step('B1 點「建立專案」', () => page.getByRole('button', { name: '建立專案', exact: true }).click({ timeout: WAIT_MS }))
  await step('B2 等 Dialog 出現', () => page.waitForSelector('[role="dialog"]', { timeout: WAIT_MS }))
  await settle('B3')
  await step('B4 填專案名稱', () => page.locator('[role="dialog"] input').first().fill('Q4 設計系統升級', { timeout: WAIT_MS }))
  await step('B5 點「建立」', () => page.getByRole('button', { name: '建立', exact: true }).click({ timeout: WAIT_MS }))
  await waitToast('B6', '專案已建立')
  const since = await holdToast('B7', '專案已建立')
  await step('B8 等送出後的 Dialog 卸載', () => page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: WAIT_MS, polling: 'raf' }))
  await step('B9 再點「建立專案」', () => page.getByRole('button', { name: '建立專案', exact: true }).click({ timeout: WAIT_MS }))
  await step('B10 等 Dialog 出現', () => page.waitForSelector('[role="dialog"]', { timeout: WAIT_MS }))
  await settle('B11')
  const cb = await boxOf('B12 量 Dialog 的關閉鈕', page.locator('[role="dialog"] button[aria-label="關閉"]').first())
  await step('B13 指標移到關閉鈕', () => page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2))
  await waitTooltip('B14', '關閉')
  await settle('B15')
  if (SELFTEST) await setControl('old')
  const tip = await tooltipBox('B16', '關閉')
  await moveToastOnto('B17', '專案已建立', tip, awayFromTrigger(tip.side))
  await measureTop('B18', 'Dialog 裡的提示「關閉」與 Toast 重疊處全是提示', { top: { kind: 'tooltip', text: '關閉' }, other: { kind: 'toast', text: '專案已建立' }, inset: 6, step: 2 })

  current = 'C1'
  if (SELFTEST) await setControl('low')
  await resetToast('C1.1')
  await settle('C1.2')
  // Toast 在自己的位置(右下):底下是一般 Dialog 的遮罩(z-50)
  await measureTop('C1.3', 'Toast 蓋在一般 Dialog 的遮罩上(重疊處全是 Toast)', { top: { kind: 'toast', text: '專案已建立' }, other: { selector: '[data-radix-dialog-overlay], .fixed.inset-0.bg-overlay' }, inset: 10, step: 6 })
  // 平移到 Dialog 本體中央:底下是 Dialog 本體(z-50)
  const dialog = await boxOf('C1.4 量 Dialog 本體', page.locator('[role="dialog"]').first())
  await moveToastOnto('C1.5', '專案已建立', { left: dialog.x, top: dialog.y, right: dialog.x + dialog.width, bottom: dialog.y + dialog.height }, 'center')
  await measureTop('C1.6', 'Toast 蓋在一般 Dialog 本體上(重疊處全是 Toast)', { top: { kind: 'toast', text: '專案已建立' }, other: { selector: '[role="dialog"]' }, inset: 10, step: 6 })
  reportHeld('專案已建立', since)
  if (SELFTEST) await setControl(null)
})

// ── C2 Toast vs AI agent 浮層(z-[45]):寬畫面建任務 → 縮到 900(畫布放不下舞台最小 600 + 面板最小 360 → 浮層)─────────────
await scenario('C2', DEMO, PANEL, async () => {
  if (SELFTEST) await setControl('low')
  const since = await createTask('C2.1.')
  await step('C2.2 視窗縮到 900', () => page.setViewportSize({ width: 900, height: 900 }))
  await step('C2.3 等代理面板換成浮層', () => page.waitForFunction((sel) => document.querySelector(sel)?.getAttribute('data-agent-panel-mode') === 'overlay', PANEL, { timeout: WAIT_MS, polling: 'raf' }))
  await settle('C2.4')
  // 這則示意把宿主畫在一個帶 transform 的「模擬瀏覽器畫布」裡 —— transform 自成疊放脈絡,整塊畫布在整頁脈絡裡是 0,
  // Toast 不論幾層都會在它上面(第一版在這裡對照組 44 也綠,就是量到了這個)。產品裡面板的祖先是 `position: relative; z-index: auto`
  //(agent-panel.tsx 浮層註解),面板直接拿 z-[45] 跟整頁比。所以量之前拿掉畫布的 transform,並確認面板到根之間再沒有任何疊放脈絡。
  const chain = await step('C2.5 拿掉示意畫布的 transform', async () => {
    const chain = await page.evaluate((PANEL) => {
      const panel = document.querySelector(PANEL)
      const neutralised = []
      const contexts = []
      for (let e = panel?.parentElement; e && e !== document.documentElement; e = e.parentElement) {
        if (getComputedStyle(e).transform !== 'none') { e.style.setProperty('transform', 'none', 'important'); neutralised.push(e.tagName.toLowerCase()) }
        const cs = getComputedStyle(e)
        const creates = (cs.position !== 'static' && cs.zIndex !== 'auto') || cs.position === 'fixed' || cs.position === 'sticky' || cs.transform !== 'none'
          || cs.isolation === 'isolate' || Number(cs.opacity) < 1 || cs.filter !== 'none' || /paint|layout|strict|content/.test(cs.contain) || /transform|opacity|filter/.test(cs.willChange)
        if (creates) contexts.push(`${e.tagName.toLowerCase()}.${String(e.getAttribute('class') ?? '').slice(0, 60)}`)
      }
      return { found: !!panel, neutralised, contexts, z: panel ? getComputedStyle(panel).zIndex : null }
    }, PANEL)
    if (!chain.found) throw new Error('找不到代理面板')
    if (chain.contexts.length) throw new Error(`面板到根之間還有疊放脈絡(${chain.contexts.join(' ← ')})—— 量到的不是面板的 z-[45]`)
    return chain
  })
  rec(chain.neutralised.length > 0 && chain.z === '45', '前提:拿掉示意畫布的 transform 後,面板以 z-[45] 直接跟整頁比', `拿掉 ${chain.neutralised.length} 個 transform;面板 z ${chain.z}`)
  await settle('C2.6')
  await measureTop('C2.7', 'Toast 蓋在 AI agent 浮層上(重疊處全是 Toast)', { top: { kind: 'toast', text: '任務已建立' }, other: { selector: PANEL }, inset: 10, step: 6 })
  reportHeld('任務已建立', since)
  if (SELFTEST) await setControl(null)
})

// ── C3 畫在遮罩上面的就能操作、遮罩底下的不能(2026-12-16,BL-481;elevation.spec.md「疊放順序」「畫在遮罩上面的就能操作」)──────────
// user 2026-12-16:「那 toast 不是應該要可以正常被點擊嗎？？」—— 改動前 A–C 全綠,因為它們只量誰畫在上面(還注入 HIT_CSS 讓 Toast 吃指標)。
// 這裡量的是「指標打不打得到」本身,所以**不注入任何樣式**;Toast 用 B 同一則(送出表單 → Toast → 再開一次對話框)。
// 對照組(--selftest):C3 拿掉遮罩的 data-modal-mask(= 拿掉修正:base.css 不再讓 body 保持可點,Radix 的 pointer-events:none 生效;
// 判定「按在遮罩上面」也認不出)→ Toast 三項必紅;C3b 遮罩不吃指標(行內 important)→ 遮罩底下那一格必紅(擋外部指標的責任在遮罩)。
const MASK = '[data-modal-mask]'
/** 頁面端(序列化傳入):這一點最上面、吃得到指標的元素是誰 —— 'toast' / 'mask' / 'trigger' / 其他的標籤 */
function whoAt({ x, y, MASK }) {
  const el = document.elementFromPoint(x, y)
  if (!el) return 'null'
  if (el.closest('[data-sonner-toast]')) return 'toast'
  // 遮罩:帶標記的,或(拿掉標記的對照組)DS 遮罩的外觀 class —— 「打到遮罩」這件事不隨對照組改名
  if (el.closest(MASK) || el.closest('.fixed.inset-0.bg-overlay')) return 'mask'
  if (el.closest('button')?.textContent?.trim() === '建立專案') return 'trigger'
  return `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`
}
/**
 * 頁面端(序列化傳入):這一點的命中堆疊(document.elementsFromPoint,只列吃得到指標的元素)裡遮罩與觸發鈕各排第幾、最上面是誰。
 * 不只看最上面那一個(2026-12-16 mp3 合回 CI 紅「打到 div.group/field…」):這則 story 是 layout centered、對話框也置中,
 * 觸發鈕中心恆在對話框內容底下,最上面是表單欄位 —— 那說明不了遮罩有沒有蓋住觸發鈕,是量點選錯、不是遮罩沒蓋到。
 * 要量的是「遮罩畫在觸發鈕上面、指標到不了觸發鈕」:遮罩在堆疊裡、排在觸發鈕前面(觸發鈕不在堆疊 = 整頁不收指標,也到不了),最上面不是觸發鈕。
 * 遮罩不吃指標(C3b)時遮罩不在堆疊裡 → 紅。
 */
function stackAt({ x, y, MASK }) {
  const stack = document.elementsFromPoint(x, y)
  const isMask = (el) => !!(el.closest(MASK) || el.closest('.fixed.inset-0.bg-overlay'))
  const isTrigger = (el) => el.closest('button')?.textContent?.trim() === '建立專案'
  const top = stack[0]
  const desc = (el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`
  return { mask: stack.findIndex(isMask), trigger: stack.findIndex(isTrigger), top: !top ? 'null' : isMask(top) ? 'mask' : isTrigger(top) ? 'trigger' : desc(top) }
}
const toastCenter = (label, text) => step(`${label} 量 Toast「${text}」的中心`, async () => {
  const c = await page.evaluate((text) => {
    const t = [...document.querySelectorAll('[data-sonner-toast][data-mounted="true"]')].find((el) => (el.textContent ?? '').includes(text))
    if (!t) return null
    const r = t.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }, text)
  if (!c) throw new Error(`找不到 Toast「${text}」`)
  return c
})
const toastExpanded = (text) => page.evaluate((text) => [...document.querySelectorAll('[data-sonner-toast]')].some((el) => (el.textContent ?? '').includes(text) && el.getAttribute('data-expanded') === 'true'), text)
async function scenarioC3(name, control) {
  await scenario(name, DIALOG_FORM, 'button', async () => {
    const p = `${name}.`
    await step(`${p}1 點「建立專案」`, () => page.getByRole('button', { name: '建立專案', exact: true }).click({ timeout: WAIT_MS }))
    await step(`${p}2 等 Dialog 出現`, () => page.waitForSelector('[role="dialog"]', { timeout: WAIT_MS }))
    await settle(`${p}3`)
    await step(`${p}4 填專案名稱`, () => page.locator('[role="dialog"] input').first().fill('Q4 設計系統升級', { timeout: WAIT_MS }))
    await step(`${p}5 點「建立」`, () => page.getByRole('button', { name: '建立', exact: true }).click({ timeout: WAIT_MS }))
    await waitToast(`${p}6`, '專案已建立')
    const since = await holdToast(`${p}7`, '專案已建立')
    await step(`${p}8 等送出後的 Dialog 卸載`, () => page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: WAIT_MS, polling: 'raf' }))
    const trigger = await boxOf(`${p}9 量觸發鈕「建立專案」`, page.getByRole('button', { name: '建立專案', exact: true }))
    await step(`${p}10 再點「建立專案」`, () => page.mouse.click(trigger.x + trigger.width / 2, trigger.y + trigger.height / 2))
    await step(`${p}11 等 Dialog 出現`, () => page.waitForSelector('[role="dialog"]', { timeout: WAIT_MS }))
    await settle(`${p}12`)
    if (control) {
      await step(`${p}13 對照組:${control === 'strip' ? '拿掉遮罩的 data-modal-mask' : '遮罩不吃指標'}`, async () => {
        const n = await page.evaluate(({ MASK, control }) => {
          const masks = [...document.querySelectorAll(MASK)]
          for (const m of masks) control === 'strip' ? m.removeAttribute('data-modal-mask') : m.style.setProperty('pointer-events', 'none', 'important')
          return masks.length
        }, { MASK, control })
        if (n < 1) throw new Error('找不到遮罩 —— 對照組沒套上')
      })
      await settle(`${p}14`)
    }
    // (1) 遮罩底下的觸發鈕:遮罩畫在它上面(命中堆疊遮罩排在觸發鈕前面)、最上面不是它(點不到、滑過沒反應)
    const under = await step(`${p}15 命中堆疊(觸發鈕中心)`, () => page.evaluate(stackAt, { x: trigger.x + trigger.width / 2, y: trigger.y + trigger.height / 2, MASK }))
    rec(under.top !== 'trigger' && under.mask >= 0 && (under.trigger < 0 || under.mask < under.trigger),
      '一般 Dialog 開著時,遮罩蓋在觸發鈕「建立專案」上面(那一點的命中堆疊遮罩排在觸發鈕前面、最上面不是觸發鈕:點不到、滑過沒反應)',
      `最上面 ${under.top};堆疊裡遮罩第 ${under.mask} 個、觸發鈕第 ${under.trigger} 個(-1 = 不在堆疊)`)
    // (2) Toast 正中央:打到 Toast 本身
    const c = await toastCenter(`${p}16`, '專案已建立')
    const atToast = await step(`${p}17 命中測試(Toast 正中央)`, () => page.evaluate(whoAt, { x: c.x, y: c.y, MASK }))
    rec(atToast === 'toast', '一般 Dialog 開著時,Toast 正中央打到 Toast 本身(畫在遮罩上面就吃得到指標)', `打到 ${atToast}`)
    // (3) 真指標滑過暫停:先放開 holdToast 的合成暫停(React 的 onMouseLeave 由 mouseout 合成),再把真指標移上去
    await step(`${p}18 放開合成的暫停`, async () => {
      await page.evaluate(() => document.querySelectorAll('[data-sonner-toaster]').forEach((ol) => ol.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, cancelable: true, view: window, relatedTarget: document.body }))))
      await page.waitForFunction(() => ![...document.querySelectorAll('[data-sonner-toast]')].some((el) => el.getAttribute('data-expanded') === 'true'), null, { timeout: WAIT_MS, polling: 'raf' })
    })
    await step(`${p}19 真指標移到 Toast 上`, () => page.mouse.move(c.x, c.y, { steps: 4 }))
    await settle(`${p}20`)
    const held = await toastExpanded('專案已建立')
    rec(held, '一般 Dialog 開著時,真指標滑過 Toast 就暫停倒數(sonner 的 data-expanded = true)', held ? '' : 'data-expanded 不是 true —— 指標沒進到 Toast')
    // (4) 真的點 Toast:點擊落在 Toast 上,而且不算點外面、對話框還開著
    await step(`${p}21 記下點擊落在哪`, () => page.evaluate(() => {
      window.__c3Click = null
      document.addEventListener('click', (e) => { window.__c3Click = e.target instanceof Element && e.target.closest('[data-sonner-toast]') ? 'toast' : String(e.target?.nodeName) }, { capture: true, once: true })
    }))
    await step(`${p}22 點 Toast`, () => page.mouse.click(c.x, c.y))
    await settle(`${p}23`)
    const after = await page.evaluate(() => ({ click: window.__c3Click, dialogs: document.querySelectorAll('[role="dialog"][data-state="open"]').length }))
    rec(after.click === 'toast' && after.dialogs === 1, '一般 Dialog 開著時點 Toast:點擊落在 Toast 上、對話框還開著(按在畫在遮罩上面的東西不算點外面)', `點擊落在 ${after.click ?? '(沒有 click)'};開著的對話框 ${after.dialogs} 個`)
    reportHeld('專案已建立', since)
  })
}
await scenarioC3('C3', SELFTEST ? 'strip' : null)
if (SELFTEST) await scenarioC3('C3b', 'maskNone')

// ── D 用變數疊放的頭像 / Tag:所在那一列自成疊放脈絡(表第 1 列「由那一列圈住」)─────────────────────────────
// 值 = 項目數 − 索引、聚焦時 = 項目數 + 1,沒有上限;只要那一列(最近的有盒子的祖先;OverflowTagList 的列表本身是 display:contents)
// 自成疊放脈絡,這些值就只在列裡比。量的是「那一列是否自成疊放脈絡」這個性質本身(computed style),不是「有沒有寫 isolate 這個字」。
const D_SEL = D_VARS.map((v) => `[style*="${v}"]`).join(',')
const D_STORIES = [
  // [情境, story id, 至少幾列, 說明] —— 四個 Tag 列容器(檢視 / 唯讀 / 停用 / 編輯)、表格裡、代理附件列、頭像堆疊列
  ['D1', findEntry(/components-combobox-展示--modes$/), 4, 'Combobox 四模式(編輯 / 檢視 / 唯讀 / 停用)'],
  ['D2', findEntry(/components-combobox-展示--in-data-table$/), 1, 'Combobox 在 DataTable 裡'],
  ['D3', findEntry(/components-datatable-展示--roadmap-all-in-one$/), 1, 'DataTable「專案排程全功能整合」標籤格'],
  ['D4', findEntry(/components-agentpanel-展示--attachments$/), 1, 'AgentPanel 輸入盒附件列'],
  ['D5', findEntry(/components-peoplepicker-展示--hug-width-multi-stack$/), 1, 'PeoplePicker 寬度貼合內容 × 多人(頭像堆疊)'],
]
/** 頁面端(序列化傳入):每一顆用變數疊放的項目 → 它那一列 → 那一列是否自成疊放脈絡 */
function stackScan(vars) {
  const sel = vars.map((v) => `[style*="${v}"]`).join(',')
  const boxParent = (el) => { let p = el.parentElement; while (p && getComputedStyle(p).display === 'contents') p = p.parentElement; return p }
  const creates = (e) => {
    const cs = getComputedStyle(e)
    const pb = boxParent(e)
    const flexItem = pb ? /flex|grid/.test(getComputedStyle(pb).display) : false
    return (cs.position !== 'static' && cs.zIndex !== 'auto') || cs.position === 'fixed' || cs.position === 'sticky' || (flexItem && cs.zIndex !== 'auto')
      || cs.isolation === 'isolate' || cs.transform !== 'none' || cs.translate !== 'none' || cs.rotate !== 'none' || cs.scale !== 'none'
      || Number(cs.opacity) < 1 || cs.filter !== 'none' || (cs.backdropFilter ?? 'none') !== 'none' || cs.mixBlendMode !== 'normal'
      || cs.clipPath !== 'none' || (cs.maskImage ?? 'none') !== 'none' || cs.perspective !== 'none'
      || /paint|layout|strict|content/.test(cs.contain) || (cs.containerType ?? 'normal') !== 'normal'
      || /transform|opacity|filter|isolation|z-index|translate|rotate|scale|perspective|clip-path|mask/.test(cs.willChange)
  }
  const desc = (e) => `${e.tagName.toLowerCase()}.${String(e.getAttribute('class') ?? '').trim().split(/\s+/).slice(0, 6).join('.')}`
  const items = [...document.querySelectorAll(sel)]
  const rows = new Map()
  const seen = new Set()
  let maxZ = 0
  for (const it of items) {
    for (const v of vars) if (it.style.getPropertyValue(v) !== '') seen.add(v)
    const z = Number(getComputedStyle(it).zIndex)
    if (Number.isFinite(z)) maxZ = Math.max(maxZ, z)
    const row = boxParent(it)
    if (!row) continue
    const r = rows.get(row) ?? { contained: creates(row), n: 0 }
    r.n++
    rows.set(row, r)
  }
  const uncontained = [...rows].filter(([, r]) => !r.contained).map(([row, r]) => `${desc(row)}(${r.n} 項)`)
  return { items: items.length, rows: rows.size, uncontained, seen: [...seen], maxZ }
}
const dSeen = new Set()
for (const [name, storyId, minRows, label] of D_STORIES) {
  if (!storyId) {
    console.log(`✗ 情境 ${name}:找不到 story(${label})`)
    instrumentFails.push({ scenario: name, detail: `找不到 story(${label})` })
    continue
  }
  await scenario(name, storyId, D_SEL, async () => {
    await settle(`${name}.1`)
    if (SELFTEST) {
      // 對照組:拿掉每一列的 isolation(只改 isolation,不碰 z-index / 位置)—— 靠 isolate 圈住的列必須變成「沒圈住」
      await step(`${name}.2 對照組:拿掉每一列的 isolation`, () => page.evaluate((sel) => {
        for (const it of document.querySelectorAll(sel)) {
          let p = it.parentElement
          while (p && getComputedStyle(p).display === 'contents') p = p.parentElement
          p?.style.setProperty('isolation', 'auto', 'important')
        }
      }, D_SEL))
    }
    const r = await step(`${name}.3 掃用變數疊放的項目`, async () => {
      const r = await page.evaluate(stackScan, D_VARS)
      if (r.rows < minRows) throw new Error(`只找到 ${r.items} 項、${r.rows} 列(至少要 ${minRows} 列)—— 量不到,不是通過`)
      return r
    })
    r.seen.forEach((v) => dSeen.add(v))
    rec(r.uncontained.length === 0, `${label}:${r.items} 顆用變數疊放的項目、${r.rows} 列,每一列都自成疊放脈絡(項目的值最大 ${r.maxZ})`,
      r.uncontained.length ? `沒圈住:${r.uncontained.slice(0, 6).join(' ;; ')}` : '')
  })
}
{
  // 清單上標 D 的每個變數都必須真的量到過 —— 沒量到 = 清單與量具脫鉤(新變數加進 CONTAINED_LOCAL 卻沒有任何一則 story 用到它)
  current = 'D'
  const missing = D_VARS.filter((v) => !dSeen.has(v))
  if (missing.length) {
    console.log(`✗ 情境 D:CONTAINED_LOCAL 標 D 的變數 ${missing.join(' / ')} 在 D 的 story 裡一個都沒量到 —— 量不到,不是通過`)
    instrumentFails.push({ scenario: 'D', detail: `沒量到 ${missing.join(' / ')}` })
  } else console.log(`✓ D 前提:CONTAINED_LOCAL 標 D 的 ${D_VARS.length} 個變數都量到過(${D_VARS.join(' / ')})`)
}

// ── E 並存 modal 的本體 z-40(Dialog 與 FileViewer 同一格;表第 4 列)、一般 FileViewer z-50(第 7 列)────────────────
// E2 的並存 Dialog 不是 story(user 2026-09-11「Dialog的並存範例給我刪掉」,登記簿 A33):夾具由 lib/dialog-coexistence-fixture.mjs
// 從原始碼打包、配同一份建置的 CSS 開;打包 / 找 CSS 失敗 → 下面的迴圈照「找不到」記成儀器失效
let coexistFixture = null
try {
  coexistFixture = await startDialogCoexistenceFixture(server.servedRoot)
} catch (error) {
  if (!(error instanceof FixtureInstrumentError)) throw error
  console.log(`✗ 情境 E2 夾具:${error.message}`)
}
const E_STORIES = [
  ['E1', findEntry(/components-fileviewer-展示--coexistence-contract$/), '40', 'FileViewer 並存(persistentElements)的本體'],
  ['E2', coexistFixture && { url: coexistFixture.url, notFound: coexistFixture.notFound }, '40', 'Dialog 並存(persistentElements)的本體(夾具)'],
  ['E3', findEntry(/components-fileviewer-展示--open-snapshot$/), '50', 'FileViewer 一般(modal)的本體'],
]
for (const [name, storyId, want, label] of E_STORIES) {
  if (!storyId) {
    console.log(`✗ 情境 ${name}:找不到 story(${label})`)
    instrumentFails.push({ scenario: name, detail: `找不到 story(${label})` })
    continue
  }
  await scenario(name, storyId, '[role="dialog"][data-state="open"]', async () => {
    await settle(`${name}.1`)
    // 對照組:本體改成另一格的值(行內 important,只動 z-index)—— 必紅
    if (SELFTEST) await step(`${name}.2 對照組:本體改成 ${want === '40' ? '50' : '40'}`, () => page.evaluate((v) => document.querySelectorAll('[role="dialog"][data-state="open"]').forEach((d) => d.style.setProperty('z-index', v, 'important')), want === '40' ? '50' : '40'))
    const zs = await step(`${name}.3 讀本體的 z-index`, async () => {
      const zs = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"][data-state="open"]')].map((d) => getComputedStyle(d).zIndex))
      if (zs.length !== 1) throw new Error(`開著的 [role=dialog] 有 ${zs.length} 個(要正好 1 個)—— 量不到是哪一個`)
      return zs
    })
    rec(zs[0] === want, `${label} z-index = ${want}`, `量到 ${zs[0]}`)
  })
}
await coexistFixture?.stop()

// ── F 容器裡拖曳(2026-12-20,BL-023;elevation.spec.md「疊放順序」第 10 列)──────────────────────────────
// 對話框裡的 DataTable 拖起一列(test-only story「列拖曳把手(對話框內)」,表格比對話框寬,拖影超出對話框):
// 拖影外層掛在 body 底下;body 底下放一層 Toast 列的值(表上讀)蓋住拖影,拖影盒子在視窗內的每個取樣點都打到拖影 ——
// 「沒被對話框裁掉」與「跟整頁比、在 Toast 那一層之上」一次量。拖影帶 pointer-events:none,量的那一刻只改 pointer-events(同 A–C 的量法)。
// 對照組(--selftest):量之前把拖影外層搬進對話框(= 修前就地渲染的位置),F 必紅;量完搬回 body。
// 修前實測(2026-12-20,最終建置 8e8fa3578,本機 1400×800):同一則 story 拖影 27 個取樣點只看得到 15 個(超出對話框的右半邊被裁掉)。
const DRAG_IN_DIALOG = findEntry(/components-datatable-展示--row-drag-in-dialog$/)
const TOAST_Z = rows?.find((r) => r.name === 'Toast')?.values?.[0]
if (!DRAG_IN_DIALOG || !TOAST_Z) {
  console.log(`✗ 情境 F:找不到 story(對話框裡的列拖曳 ${DRAG_IN_DIALOG ?? '缺'})或表上的 Toast 值(${TOAST_Z ?? '缺'})`)
  instrumentFails.push({ scenario: 'F', detail: '找不到 story 或 Toast 值' })
} else {
  await scenario('F', DRAG_IN_DIALOG, '[role="dialog"] [data-datatable-hscroll] [role="row"]', async () => {
    await settle('F1')
    const row = await step('F2 找對話框裡的第二列', () => page.evaluate(() => {
      const rows = [...document.querySelectorAll('[role="dialog"] [data-datatable-hscroll] [role="row"]')].filter((x) => x.querySelector('[role="gridcell"],[role="cell"]'))
      if (rows.length < 2) throw new Error(`對話框裡的資料列只有 ${rows.length} 列`)
      const b = rows[1].getBoundingClientRect()
      return { x: b.x, y: b.y, w: b.width, h: b.height }
    }))
    await step('F3 指標移到那一列', () => page.mouse.move(row.x + Math.min(row.w, 600) / 2, row.y + row.h / 2))
    const handle = await step('F4 等列拖曳把手出現', async () => {
      await page.waitForSelector('[data-row-drag-handle]', { state: 'visible', timeout: WAIT_MS })
      return (await page.$('[data-row-drag-handle]')).boundingBox()
    })
    const sx = handle.x + handle.width / 2
    const sy = handle.y + handle.height / 2
    await step('F5 按住把手往右下拖', async () => {
      await page.mouse.move(sx, sy)
      await page.mouse.down()
      for (const [dx, dy] of [[0, 4], [0, 12], [10, 30], [40, 60]]) await page.mouse.move(sx + dx, sy + dy, { steps: 3 })
    })
    await step('F6 等拖影出現', () => page.waitForSelector('.lifted-item[aria-hidden="true"]', { state: 'attached', timeout: WAIT_MS }))
    await settle('F7')
    const m = await step('F8 量拖影', () => page.evaluate(({ toastZ, control }) => {
      const ghost = document.querySelector('.lifted-item[aria-hidden="true"]')
      const dialog = document.querySelector('[role="dialog"][data-state="open"]')
      if (!ghost || !dialog) throw new Error(`找不到${ghost ? '' : '拖影'}${dialog ? '' : '對話框'}`)
      const wrap = ghost.parentElement // dnd-kit 的定位層(position: fixed)
      const portal = ghost.closest('[data-drag-overlay-portal]')
      if (control) {
        if (!portal) throw new Error('對照組:找不到拖影外層 [data-drag-overlay-portal],搬不回對話框')
        dialog.append(portal)
      }
      const underBody = !!portal && portal.parentElement === document.body
      const d = dialog.getBoundingClientRect()
      const g = ghost.getBoundingClientRect()
      const box = { left: Math.max(0, g.left), top: Math.max(0, g.top), right: Math.min(innerWidth, g.right), bottom: Math.min(innerHeight, g.bottom) }
      const layer = document.createElement('div')
      layer.style.cssText = `position:fixed;left:${box.left}px;top:${box.top}px;width:${box.right - box.left}px;height:${box.bottom - box.top}px;z-index:${toastZ};pointer-events:auto`
      document.body.append(layer)
      const prev = [ghost.style.pointerEvents, wrap.style.pointerEvents]
      ghost.style.setProperty('pointer-events', 'auto', 'important')
      wrap.style.setProperty('pointer-events', 'auto', 'important')
      const out = { underBody, parent: portal?.parentElement?.tagName ?? '無外層', z: getComputedStyle(wrap).zIndex, total: 0, hits: 0, outside: 0, outsideHits: 0, sample: null,
        ghost: [g.left, g.top, g.right, g.bottom].map(Math.round), dialog: [d.left, d.top, d.right, d.bottom].map(Math.round) }
      try {
        for (let i = 1; i < 10; i++) for (let j = 1; j < 4; j++) {
          const x = box.left + ((box.right - box.left) * i) / 10
          const y = box.top + ((box.bottom - box.top) * j) / 4
          const el = document.elementFromPoint(x, y)
          const hit = !!el && (el === ghost || ghost.contains(el))
          const outside = x > d.right || x < d.left || y > d.bottom || y < d.top
          out.total++; if (hit) out.hits++
          if (outside) { out.outside++; if (hit) out.outsideHits++ }
          if (!hit) out.sample ??= el ? `${el === layer ? 'Toast 那一層' : `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`}@${Math.round(x)},${Math.round(y)}` : 'null'
        }
      } finally {
        layer.remove()
        ghost.style.pointerEvents = prev[0]
        wrap.style.pointerEvents = prev[1]
        if (control && portal) document.body.append(portal)
      }
      return out
    }, { toastZ: TOAST_Z, control: SELFTEST }))
    await step('F9 放開', () => page.mouse.up())
    // 前提:拖影真的超出對話框(否則「沒被裁掉」量不到),而且有取樣點
    if (m.outside < 3) throw new Error(`拖影沒有超出對話框(拖影 ${m.ghost.join(',')} / 對話框 ${m.dialog.join(',')},超出的取樣點 ${m.outside})—— 量不到裁切,不是通過`)
    rec(m.underBody, '拖影外層掛在 body 底下(經 lib/drag-overlay-portal.tsx)', `外層的父元素 ${m.parent};定位層 z-index ${m.z}`)
    rec(m.hits === m.total, `對話框裡拖一列:拖影每個取樣點都打到拖影,在 Toast 那一層(z ${TOAST_Z})之上、沒被對話框裁掉`,
      `命中 ${m.hits}/${m.total}(超出對話框的 ${m.outsideHits}/${m.outside})${m.sample ? `;沒打到的第一點 ${m.sample}` : ''};拖影 ${m.ghost.join(',')} / 對話框 ${m.dialog.join(',')}`)
  })
}

await browser.close()
await server.stop()
finish()

function finish() {
  if (instrumentFails.length) {
    console.log(`✗ ${'INSTRUMENT-FAIL'}:${instrumentFails.length} 個情境沒量到 —— 不是產品裁決,但這次不能宣稱層級正確${SELFTEST ? ',也不能宣稱對照組紅得對' : ''}:`)
    for (const f of instrumentFails) console.log(`  · 情境 ${f.scenario}:${f.detail}`)
  }
  if (SELFTEST) {
    // S-ctl 每一條都是「必須紅才算綠」的斷言 → 不得有任何一條紅;S 本身(現況)也必須綠
    const staticOk = !redBy['S-ctl'] && !redBy.S && !redBy.G // G 的突變在 runSourceRows 裡自己判
    const MUST = STATIC_ONLY ? [] : ['A', 'B', 'C1', 'C2', 'C3', 'C3b', ...D_STORIES.map(([n]) => n), ...E_STORIES.map(([n]) => n), 'F']
    const caught = MUST.filter((s) => (redBy[s] ?? 0) > 0)
    const ok = staticOk && caught.length === MUST.length && instrumentFails.length === 0
    console.log(ok
      ? `✓ selftest:靜態對照組各自紅在該紅的檢查${MUST.length ? `、Toast 釘回 999999999 時 A / B 紅、壓到 44 時 C1 / C2 紅、拿掉遮罩標記時 C3 紅、遮罩不吃指標時 C3b 紅、拿掉列的 isolation 時 D1–D5 紅、本體 z 互換時 E1–E3 紅、拖影搬回對話框時 F 紅` : ''} —— 量具有效`
      : `✗ selftest:對照組沒被抓到(靜態 ${staticOk ? '有效' : '無效'};紅的情境 ${caught.join(' / ') || '無'},該紅 ${MUST.join(' / ') || '—'})`)
    process.exit(ok ? 0 : 1)
  }
  const red = failed > 0 || instrumentFails.length > 0
  console.log(red
    ? `✗ layer-order ${failed} 條失敗、${instrumentFails.length} 個情境沒量到`
    : `✅ layer-order PASS(全 DS z 值都在層級表上、表不過期且順序成立${STATIC_ONLY ? '' : ';提示蓋在 Toast 上、Toast 蓋在 Dialog 與 AI agent 浮層上、modal 開著時畫在遮罩上面的 Toast 可點可滑過而遮罩底下點不到、用變數疊放的頭像 / Tag 都被那一列圈住、並存 modal 本體 z-40'})`)
  process.exit(red ? 1 : 0)
}
