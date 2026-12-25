#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#開合動畫 「**怎麼收尾 —— 關閉後的樣子由 CSS 保持**」
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#開合動畫 「**何時播 —— 只在 `motion-safe:` 底下宣告動畫**」
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#展開箭頭跟它打開的東西同步 「**規則**:會跟著開合狀態旋轉的箭頭,旋轉的**時長與曲線**跟它打開的那個東西相同,兩者一起開始、一起停。」
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#在畫面上變化:開著的浮層換尺寸 「外框在 `--motion-duration-surface` 250ms 內從舊寬滑到新寬,曲線 `--motion-easing-standard`(兩頭緩:開始慢、中間快、結束慢),中心不動、左右同時長 / 收。只宣告在 `motion-safe:` 底下」
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#在畫面上變化:開著的浮層換尺寸 「寬度不另外過渡(打開時不會從 0 寬長出來)」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#浮層共用樣式 「開合時陰影由本體自己畫,停穩後才換手(比進場晚一個動畫的長度),而且兩邊只看同一支動畫」
 * @gate-contract
 *   保證: 全 DS 由 data-state 驅動的開合動畫(浮層進出場:Tooltip / Popover / HoverCard / DropdownMenu 含子選單 / Dialog / Sheet / FileViewer
 *         的遮罩與本體;原地展開收合:TreeView / Accordion / AgentPanel 思考塊)—— (E) 收起動畫跑完的那一刻,收起後的樣子由 CSS 撐住:
 *         就算 JS 的收尾(Radix Presence 收到 animationend → React 重畫 → 卸載 / hidden)晚到,中間每一格畫面都看不到內容「長回來」;
 *         (R) 使用者要求減少動態時,上述每一個都不播任何開合動畫,開與關都照常完成;箭頭換角度時也不轉;
 *         (E0)關閉時收起動畫真的有播(播完才卸載),不是關閉當下整個消失(待辦總帳 T11:Popover 修前收起從沒播過);
 *         (N)每一種打開方式都播進場動畫,而且第一格與停下來的樣子不同 —— Tooltip 的兩種打開狀態(delayed-open / instant-open)
 *            各量一次(待辦總帳 T10:修前兩種都沒播);打開之後沒人操作就留著(N0;BL-076:沒截斷的 Tag 自己那顆被壓住的提示
 *            派送 tooltip.open 把包著它的提示關掉),Tooltip delayed-open 另以「同一次派送的第二個計時器晚到」固定慢機器的順序再量一次;
 *         (C)跟著開合旋轉的箭頭,旋轉過渡的時長與曲線 = 它打開的那個東西這一次開 / 關動畫的時長與曲線(motion.spec.md
 *            「展開箭頭跟它打開的東西同步」,AI 建議「乙」、user 2026-10-07 採納,原話見 motion.spec.md)—— 直接量兩個元素的計算樣式,不看 class 名
 *         (W)開著的對話框換寬(motion.spec.md「在畫面上變化」,0.1.0-beta.155 BL-071 user 選甲,原話見該段)—— Dialog 展示「專案設定」切「一般」/「成員」
 *            (md ↔ xl)兩個方向各量一次:W1 對話框上真的開始一個寬度過渡,計算後的時長 = 250ms、曲線 = cubic-bezier(0.2, 0, 0, 1);
 *            W1b 過渡途中至少一格的寬在新舊之間(真的在內插),而且每一格的水平中心與換檔前相差 ≤ 1px(中心不動、左右同時長 / 收);
 *            W2 減少動態下換檔沒有任何寬度過渡、每一格不是舊寬就是新寬;W3 打開那一下沒有寬度過渡,進場動畫第一格的寬 = 停下來的寬
 *            (不會「從 0 寬長出來」)
 *         (P)陰影自己一層的四種浮層(Tooltip / HoverCard / Popover / AI 決策卡;後兩種只看打開),開、關、剛開就關、關到一半再開 —— 瀏覽器合成出來的每一張畫面,
 *            陰影不會忽然不見又回來、也不會疊成兩份;而且換手排在進場結束的三格之後(同一刻換,慢一點的機器就會閃一格,2026-12-23)。
 *            機器卡住、有一段沒拍到 = 那一趟沒量到,重拍;一直拍不全 = 儀器失效,不讀成過
 *   紅: --selftest 對每個成員注入舊形狀 —— 把關閉狀態的填充模式強制改回 none(= 終態只靠 JS 補丁,待辦總帳 T6 修前)、
 *       在減少動態底下用更高權重重新宣告動畫(= T7 修前「守衛輸給 data-[state=…] 權重」)、把進場 keyframe 換成空的(= 進場有跑但看不出來,
 *       T10 修前幾何判準對不上的樣子)、箭頭過渡改成 0.5s、減少動態下讓箭頭轉 —— E1 / E2 / R1 / N1 / C1 / C2 / R2 各自必須紅,少一條沒紅 → exit 1;
 *       換寬那一則另注入(只在那一則的頁面):曲線改 linear(W1)、置中改成只往右長(translate 0 -50%,W1b)、減少動態下宣告寬度過渡(W2)、
 *       `@starting-style` 把寬設 0(打開那一下從 0 寬長出來,W3)—— W1 / W1b / W2 / W3 各自必須紅;
 *       陰影那一則另注入三種:換手排回進場結束那一刻(P1)、停穩前陰影空一段(P2)、換手前兩邊都畫(P2)—— 三種浮層各自必須紅;
 *       另有兩格故意卡住主執行緒,讓空掉的那一段一格都沒畫出來:只卡第一趟 → 重拍後 P2 仍要紅;每一趟都卡 → 必須報沒量到;
 *       修前的建置(68d7860d)直接跑本閘:E1 / E2 / R1 全紅(證據見待辦總帳 T6 / T7 列);1ef86547 的建置:E0[Popover]、N1[Tooltip ×2]、
 *       C1 / C2(箭頭時長或曲線與內容不同)紅
 *   綠: 沒弄壞時必須綠;每個成員都要先證明「量到了」—— 一般模式下真的有收起動畫開始、結束,而且之後元素真的被卸載或隱藏
 *       (JS 收尾確實執行過);減少動態模式下 matchMedia 真的回 reduce、開與關真的完成。量不到 = 儀器失效(exit 2),不是通過
 *
 * 不變式(motion.spec.md「開合動畫:何時播、怎麼收尾」):
 *   **收起後的樣子必須是 CSS 狀態,不得依賴 JS 的時序;減少動態的守衛必須真的生效。**
 *
 * owner:`packages/design-system/src/tokens/motion/motion.spec.md`;共用 SSOT `tokens/motion/overlay-motion.ts`(overlayMotion / surfaceMotion)
 * 與 `tokens/motion/disclosure-motion.ts`(disclosureMotion)。決定來源:`governance/planning/2026-09-25-interaction-and-hover-remediation.md` T6 / T7。
 *
 * **為什麼要「讓 JS 收尾晚到」才量得到(E)**:本機 Chromium 裡 Radix Presence 在 animationend 處理器裡臨時寫上 inline
 * `animation-fill-mode: forwards`、再用 setTimeout 撤掉(@radix-ui/react-presence 1.1.5 dist/index.mjs:76-91;原始碼註解自己寫
 * 「creating a flash of visible content」),17 / 17 次都撐住 —— 所以在本機「看起來」從不閃。user 那邊會閃,代表他的環境裡 JS 收尾落後於
 * CSS 動畫時鐘。要驗的性質是「終態由 CSS 保證、與 JS 時序無關」,所以本閘把頁面上所有 animationend / animationcancel 監聽器延後
 * HANDOFF_DELAY_MS 才執行(= 收尾晚到),再看動畫結束到卸載之間有沒有任何一格內容回來。修前:收合內容整段長回來、浮層回到不透明;
 * 修後:0 格。**這不是量幀時間**(headless 的 rAF 固定 16.7ms,M32 儀器錨例 (g)):量的是每一格的狀態與「動畫結束當下」的計算樣式。
 *
 * 量什麼(每個成員):
 *   E0 前提:收起動畫(overlay-exit / collapsible-up / accordion-up)在目標元素上開始並結束,之後目標被卸載或隱藏(收尾真的跑過)
 *   E1 動畫結束的當下(capture 階段、任何收尾之前)目標已經看不見:可見面積(與視窗交集)× 累積不透明度 = 0
 *   E2 從動畫結束到目標被卸載 / 隱藏,每一個 rAF 取樣都看不見(且至少取到一格,否則儀器失效)
 *   R0 前提:matchMedia('(prefers-reduced-motion: reduce)') 為真;開與關都完成(目標出現、之後被卸載或隱藏)
 *   R1 整個開 → 關的過程,目標元素上沒有任何開合動畫(overlay-enter / overlay-exit / collapsible-* / accordion-*)開始
 *   R2 (有箭頭的成員)開與關之間箭頭的角度確實換了(前提),而且箭頭上沒有任何旋轉過渡開始(transitionrun)
 *   E0 關閉後目標被卸載 / 隱藏之前,每個目標都播了收起動畫(收起動畫數 ≥ 成員宣告的 exits);沒播就卸載 = 紅(產品裁決)
 *   N0 前提:目標打開了,而且(有指定時)打開狀態就是要量的那一種(例 Tooltip `delayed-open`);一次都沒開過 = 儀器失效。
 *      產品裁決:打開之後(動畫停下時)目標仍開著 —— 開過又被關掉(含在輪詢看到之前就關掉,由 MutationObserver 的帳認)= 紅,不是儀器失效
 *   N1 打開時目標上播了進場動畫(overlay-enter / collapsible-down / accordion-down),每一個的第一格(把動畫撥到 0)與停下來之後的樣子
 *      (不透明度 / transform / 高度)不同 —— 只看「有沒有跑」會被「跑了但起點變數沒設」騙過
 *   C1 / C2 (有箭頭的成員)收起 / 打開動畫開始的那一刻,箭頭旋轉過渡的時長與曲線 = 目標動畫的時長與曲線
 *
 *   P1 進場時,本體與它的 ::before 上除了進場那一支,其餘動畫都要比進場多跑至少一個進場的長度(沒有別的動畫 = 沒有換手,也算過)
 *   P2 每一張合成好的畫面(CDP screencast,不是 rAF 取樣:位移在合成執行緒上跑,主執行緒看到的樣式跟螢幕上差一兩格)量本體邊外的陰影:
 *      開 / 關只能一路變深 / 變淺,剛開就關、關到一半再開只能轉向一次,而且不得比停穩時深。陰影的值在這一頁換成四面都黑的一團(畫法與時間不動),
 *      不然決策卡上緣只差 0.1 階、量不出來。每一輪重新載入、頁面裡不跑每幀的程式 —— 每幀輪詢會把差的那一兩格抹平,會閃的也量成不閃。
 *      畫面沒變就不會送張,所以「沒有張」分不出是沒變還是漏拍。因此最後多拍一輪「帶時鐘」的:角落一條線每一格都在走,從圖上讀得出
 *      這一張畫的是動畫的哪一刻。開合動畫進行中,相鄰兩張差超過 SHADOW_BLIND_MS(或沒拍到頭尾)又沒看到毛病 = 這一段沒量到,重拍;
 *      看到毛病就算紅。前面幾輪照舊不帶時鐘:每一格都有東西要畫時,兩條執行緒差的那一兩格可能被抹平
 *
 * story 開不起來 / 前提不成立 = 儀器失效(exit 2,點名成員),不是產品裁決,selftest 也不算「對照組抓到了」。
 *
 * 箭頭怎麼認:成員的開 / 關動作在點下去之前,把**那一顆**觸發點裡的箭頭標上 `data-motion-probe-chevron`(tagChevron),量具只量它。
 *
 * Run: `node scripts/tools/open-close-motion-invariant.mjs`(讀 `<cwd>/storybook-static`;`--build=<dir>` 換建置;`--selftest` 跑對照組)
 */
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, untilSettled, StoryRenderInstrumentError, requireFreshStorybookBuild, exitOnBrowserLaunchFailure } from '../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../lib/a11y-static-server.mjs'
import { PNG } from 'pngjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = resolve(ROOT, arg('build', 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')
const ONLY = arg('only', '')
// 收尾晚到多久:200ms ≈ 12 格(rAF 16.7ms)。research 的對照組用 50ms 已重現 4 格整段長回來;這裡取寬,讓「至少取到一格」在慢機器上也成立。
// @value-role: control-injection — 注入的收尾晚到量(重現長回來的情境,取寬讓慢機器也至少取到一格),不是判定門檻
const HANDOFF_DELAY_MS = 200
// 「計時器晚到」那幾格(enter case 的 lateTimers):同一次事件派送裡排下的第 n 個同長(≥ 100ms)計時器晚 (n − 1) × 這麼多毫秒才跑。
// 40ms ≈ 2.4 格:夠外層提示繪製並掛上監聽(實驗 tmp/bl076:120ms 時 4/4 次外層開了又被關),又短到「開著」可能一格都沒被輪詢看到 ——
// 兩種都必須判成產品紅,不是儀器失效(下方 N0)。
// @value-role: control-injection — 注入的計時器晚到量(lateTimers 情境),兩種結果都必須判成產品紅,不是判定門檻
const LATE_TIMER_MS = 40
const DS = 'packages/design-system/src'

// stale-build 守衛(lib/launch-browser.mjs 唯一實作):被驗的是共用 SSOT + 每個成員的元件檔
requireFreshStorybookBuild(BUILD, [
  `${DS}/tokens/motion`, `${DS}/styles/base.css`, `${DS}/styles/tokens.css`, `${DS}/lib/utils.ts`,
  `${DS}/components/TreeView/tree-view.tsx`, `${DS}/components/Accordion/accordion.tsx`, `${DS}/components/AgentPanel/agent-panel.tsx`,
  `${DS}/components/Dialog/dialog.tsx`, `${DS}/components/Dialog/dialog.stories.tsx`, `${DS}/components/Sheet/sheet.tsx`, `${DS}/components/FileViewer/file-viewer.tsx`,
  `${DS}/components/Popover/popover.tsx`, `${DS}/components/Tooltip/tooltip.tsx`, `${DS}/components/HoverCard/hover-card.tsx`,
  `${DS}/components/DropdownMenu/dropdown-menu.tsx`, `${DS}/components/Select/select.tsx`,
])

// ── 成員:每一個宣告開合動畫的元件(全 DS grep `animate-in|animate-out|animate-collapsible|animate-accordion` 不截斷,
//    依 tokens/motion/motion.spec.md「開合動畫」消費者表)。target = 播動畫的那個元素(遮罩與本體分開算)。
//    open / close 只用真實操作(點擊、Esc、方向鍵、聚焦),不呼叫元件內部 API。
const PORTALED = 'body > [data-state]'                                   // Dialog / Sheet / FileViewer 的遮罩與本體(Radix Portal 直接掛在 body)
const POPPER = '[data-radix-popper-content-wrapper] > [data-state]'       // Tooltip / Popover / HoverCard / DropdownMenu(含子選單)
// 把這一次要點的觸發點裡的箭頭標起來(量具只量被標的那一顆;先清掉上一顆)
async function tagChevron(page, trigger) {
  await page.evaluate(() => document.querySelectorAll('[data-motion-probe-chevron]').forEach((el) => el.removeAttribute('data-motion-probe-chevron')))
  // 順便記下點之前的角度(R2 比對「換了角度」用)
  await trigger.locator('svg').last().evaluate((el) => { el.setAttribute('data-motion-probe-chevron', ''); el.setAttribute('data-motion-probe-angle', getComputedStyle(el).rotate) })
  return trigger
}
const MEMBERS = [
  {
    key: 'TreeView', story: 'design-system-components-treeview-展示--file-browser', target: '[data-tree-children]', exits: 1,
    // 「src」預設展開:點它的收合箭頭 → 收;再點展開箭頭 → 開(R 用)
    prepare: null, chevron: true,
    close: async (p) => (await tagChevron(p, p.locator('[role="row"][aria-expanded="true"]').first().locator('button[aria-expanded="true"]'))).click(),
    reopen: async (p) => (await tagChevron(p, p.locator('[role="row"][aria-expanded="false"]').first().locator('button[aria-expanded="false"]'))).click(),
  },
  {
    key: 'Accordion', story: 'design-system-components-accordion-展示--faq', target: '[role="region"][data-state]', exits: 1,
    chevron: true,
    prepare: async (p) => (await tagChevron(p, p.locator('h3 > button[aria-expanded="false"]').first())).click(),
    close: async (p) => (await tagChevron(p, p.locator('h3 > button[aria-expanded="true"]').first())).click(),
  },
  {
    key: 'AgentPanel 思考塊', story: 'design-system-components-agentpanel-設計規格--state-behavior',
    // 認觸發鈕只用 aria-expanded(收合 / 展開的語意本身)。2026-12-06 前多要求 [aria-controls]:@radix-ui/react-collapsible 1.2 起
    // 觸發鈕只在打開時才給 aria-controls(1.2.2 dist/index.mjs:66;1.1.12 永遠給),收起後選擇器對不到 → 收起動畫被記成「已卸載」、
    // 重開等不到(CI 47655181678,BL-233 換鎖檔)。那是拿「指向內容的屬性」代替「這是收合鈕」(M37)。
    target: 'div[data-state] > button[aria-expanded] ~ [data-state]', exits: 1,
    prepare: null, chevron: true, // 「思考中」那一塊預設展開
    close: async (p) => (await tagChevron(p, p.locator('button[aria-expanded="true"]', { hasText: '思考' }).first())).click(),
    reopen: async (p) => (await tagChevron(p, p.locator('button[aria-expanded="false"]', { hasText: '思考' }).first())).click(),
  },
  {
    key: 'Dialog', story: 'design-system-components-dialog-展示--default', target: PORTALED, exits: 2,
    prepare: (p) => p.locator('button[aria-haspopup="dialog"]').first().click(),
    close: (p) => p.keyboard.press('Escape'),
  },
  {
    key: 'Sheet', story: 'design-system-components-sheet-展示--create-project-right', target: PORTALED, exits: 2,
    prepare: (p) => p.locator('button[aria-haspopup="dialog"]').first().click(),
    close: (p) => p.keyboard.press('Escape'),
  },
  {
    key: 'FileViewer', story: 'design-system-components-fileviewer-展示--open-snapshot', target: PORTALED, exits: 2,
    prepare: null, // 開啟狀態 story
    close: (p) => p.keyboard.press('Escape'),
    // N:沒有觸發點可點(開啟狀態 story);打開動畫與 Dialog 同一份 surfaceMotion,N1 由 Dialog / Sheet 代表
    enter: [],
  },
  {
    // 2026-10-13 前 exits: 0 —— popover.tsx 在 PopoverPrimitive.Portal 與 Content 之間包了 PopoverTitleContext.Provider(eff41482),
    // Radix Portal 外層那個 Presence(@radix-ui/react-popover dist/index.mjs:110)的 ref 經 Slot 落在 Provider 上、拿不到節點 →
    // 關閉當下整個 Portal 卸載,收起動畫從沒播過(待辦總帳 T11)。Provider 搬到 Portal 外面之後收起照常播,E0 / E1 / E2 接手。
    key: 'Popover', story: 'design-system-components-popover-展示--filter-panel', target: POPPER, exits: 1,
    prepare: (p) => p.locator('button[aria-haspopup="dialog"]').first().click(),
    // 點面板外面關(面板裡的欄位會宣告自己的 Esc 層,第一下 Esc 不一定關面板 —— lib/overlay-escape.ts)
    close: (p) => p.mouse.click(4, 4),
  },
  {
    key: 'Tooltip', story: 'design-system-components-tooltip-展示--default', target: POPPER, exits: 1,
    prepare: null, // 基本用法 story 預設開著一個
    close: (p) => p.keyboard.press('Escape'),
    // N:Radix Tooltip 的兩種打開狀態各量一次(@radix-ui/react-tooltip dist/index.mjs:103-104)
    enter: [
      // 停留等待後打開 → delayed-open(非 Button 那則沒有預設打開,滑鼠移上去等 MOTION_DELAY_PLAIN_MS)。
      // 觸發點 = 停權狀態的 Tag(Tag 根節點同時是 Tooltip 觸發點 → 帶 Radix 的 data-state);2026-10-28 前是手刻紅字底線 span
      // (稽核 M029 / M088 / M089 改成 Tag,overlay 4a69b0ab)—— 選擇器認「Tag 根 + 觸發點」這個身分,不認底線樣式
      { label: 'delayed-open', state: 'delayed-open', story: 'design-system-components-tooltip-展示--non-button-trigger',
        open: (p) => p.locator('#storybook-root [data-tag-root][data-state]').first().hover() },
      // 同一格、但「同一次派送裡排下的第二個同長計時器晚 LATE_TIMER_MS 才跑」(2026-11-29,BL-076):慢的 CI runner 上兩個同時到期的計時器
      // 之間會插進一次 React 繪製 —— 外層 Tooltip 先開、內容掛上,沒截斷的 Tag 自己那顆(open={false})的計時器才到期,它派送的 tooltip.open
      // 把外層關掉(db85ff22 / 768b77b5 的「8 秒內找不到開著的目標」)。本機快的時候兩個計時器連著跑、碰不到,這一格把那個順序固定下來,
      // 與機器快慢無關(M32 第四問)。修前(tooltip.tsx 沒有 TooltipSuppressedContext):打開後被關掉 → N0 紅(產品裁決);修後只剩外層一個計時器 → 綠。
      { label: 'delayed-open・計時器晚到', state: 'delayed-open', story: 'design-system-components-tooltip-展示--non-button-trigger', lateTimers: true,
        open: (p) => p.locator('#storybook-root [data-tag-root][data-state]').first().hover() },
      // 焦點打開 → instant-open(先 Esc 收掉預設開著的那一個,再把焦點放到觸發點上)
      { label: 'instant-open', state: 'instant-open',
        before: async (p) => { await p.keyboard.press('Escape') },
        open: (p) => p.locator('#storybook-root button').first().focus() },
    ],
  },
  {
    key: 'HoverCard', story: 'design-system-internal-hovercard-展示--link-preview', target: POPPER, exits: 1,
    // 鍵盤聚焦觸發點 → 等開啟延遲後打開(Radix HoverCard 聚焦即排程開啟)
    prepare: async (p) => { await p.locator('a[data-state]').first().focus() },
    close: (p) => p.keyboard.press('Escape'),
  },
  {
    key: 'DropdownMenu(含子選單)', story: 'design-system-components-dropdownmenu-展示--sub-menu', target: POPPER, exits: 2,
    prepare: async (p) => {
      await p.locator('button[aria-haspopup="menu"]').first().click()
      await waitQuiet(p)
      const sub = p.locator('[role="menu"][data-state="open"] [role="menuitem"][aria-haspopup="menu"]').first()
      await sub.focus()
      await p.keyboard.press('ArrowRight')
    },
    // 先 ← 關子選單(子選單收起動畫),再 Esc 關主選單(主選單收起動畫)
    close: async (p) => { await p.keyboard.press('ArrowLeft'); await waitQuiet(p); await p.keyboard.press('Escape') },
  },
  {
    // Popover 的消費者 + 打開浮層的觸發點箭頭(overlayIndicatorMotion):Select 的選單是 SelectMenu 的 PopoverContent
    key: 'Select', story: 'design-system-components-select-展示--modes', target: POPPER, exits: 1, chevron: true,
    prepare: async (p) => (await tagChevron(p, p.locator('#storybook-root [role="combobox"]').first())).click(),
    close: async (p) => { await tagChevron(p, p.locator('#storybook-root [role="combobox"]').first()); await p.keyboard.press('Escape') },
  },
]

// ── 頁面內的量具(init script:每次導覽重新掛;在任何頁面程式之前執行) ─────────────────────────────
const INSTRUMENT = () => {
  // 浮層播的是 motion.css 的 overlay-enter / overlay-exit(不是外掛帶 filter 的 enter / exit;motion.spec.md「進出場只動不透明度與位移」)
  const FAMILY = /^(overlay-enter|overlay-exit|collapsible-(up|down)|accordion-(up|down))$/
  const EXIT = /^(overlay-exit|collapsible-up|accordion-up)$/
  const ENTER = /^(overlay-enter|collapsible-down|accordion-down)$/
  // 計算樣式的清單值(animation-* / transition-*)依索引對齊(清單短的循環取)
  const pick = (list, i) => { const xs = String(list).split(/,(?![^(]*\))/).map((x) => x.trim()); return xs[i % xs.length] }
  const animTiming = (el, name) => {
    const cs = getComputedStyle(el)
    const i = Math.max(0, String(cs.animationName).split(',').map((x) => x.trim()).indexOf(name))
    return { duration: pick(cs.animationDuration, i), easing: pick(cs.animationTimingFunction, i) }
  }
  const chevronEl = () => document.querySelector('[data-motion-probe-chevron]')
  const chevronTiming = () => {
    const el = chevronEl()
    if (!el) return null
    const cs = getComputedStyle(el)
    const props = String(cs.transitionProperty).split(',').map((x) => x.trim())
    let i = props.findIndex((x) => x === 'rotate')
    if (i < 0) i = props.findIndex((x) => x === 'transform' || x === 'all')
    if (i < 0) return { duration: '0s', easing: 'none', property: cs.transitionProperty, rotate: cs.rotate }
    return { duration: pick(cs.transitionDuration, i), easing: pick(cs.transitionTimingFunction, i), property: props[i], rotate: cs.rotate }
  }
  // transform 的單位矩陣與 none 畫面相同,視為同一個(否則「動畫跑了但起點變數沒設」會被當成看得見的變化)
  const IDENTITY = /^matrix\(1, 0, 0, 1, 0, 0\)$|^matrix3d\(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1\)$/
  const look = (el) => { const cs = getComputedStyle(el); return { opacity: cs.opacity, transform: IDENTITY.test(cs.transform) ? 'none' : cs.transform, height: +el.getBoundingClientRect().height.toFixed(1) } }
  const orig = EventTarget.prototype.addEventListener
  const origRemove = EventTarget.prototype.removeEventListener
  const wrappedOf = new WeakMap()
  // 讓頁面程式的 animationend / animationcancel 監聽器晚 __handoffDelay 毫秒才執行(= JS 收尾晚到)。延遲在派送當下讀,所以同一頁可切換。
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if ((type === 'animationend' || type === 'animationcancel') && listener) {
      let wrapped = wrappedOf.get(listener)
      if (!wrapped) {
        wrapped = function (event) {
          const call = () => (typeof listener === 'function' ? listener.call(this, event) : listener.handleEvent(event))
          const delay = window.__handoffDelay | 0
          if (delay > 0) setTimeout(call, delay); else return call()
        }
        wrappedOf.set(listener, wrapped)
      }
      return orig.call(this, type, wrapped, options)
    }
    return orig.call(this, type, listener, options)
  }
  EventTarget.prototype.removeEventListener = function (type, listener, options) {
    return origRemove.call(this, type, (listener && wrappedOf.get(listener)) || listener, options)
  }
  const visibility = (el) => {
    if (!el.isConnected || el.closest('[hidden]')) return { gone: true }
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') return { gone: true }
    const r = el.getBoundingClientRect()
    const w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0))
    const h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0))
    let opacity = 1
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity)
    const area = +(w * h).toFixed(1)
    return { gone: false, area, opacity: +opacity.toFixed(3), height: +r.height.toFixed(2), visible: area > 1 && opacity > 0.01 }
  }
  const state = { armed: false, target: '', starts: [], ends: [], tracked: [], enters: [], chevronRuns: [], opened: [], lateTimers: [] }
  window.__motionProbe = state
  const matches = (el) => !!state.target && el instanceof Element && el.matches(state.target)
  // 目標「曾經開過」的帳(2026-11-29,BL-076):開了又在下一次輪詢前被關掉 / 卸載,輪詢看不到 —— 那不是「沒打開」(儀器失效),
  // 是「打開後沒留住」(產品裁決)。MutationObserver 的回呼在每次 DOM 變動之後、下一個任務之前跑,同一格裡開了又關也記得到。
  const openedSeen = new WeakMap()
  new MutationObserver(() => {
    if (!state.armed || !state.target) return
    for (const el of document.querySelectorAll(state.target)) {
      const ds = el.getAttribute('data-state')
      const rec = openedSeen.get(el)
      if (!rec && ds && ds !== 'closed') {
        const r = { state: ds, t: +performance.now().toFixed(1), closedAt: null }
        openedSeen.set(el, r)
        state.opened.push(r)
      } else if (rec && rec.closedAt == null && ds === 'closed') rec.closedAt = +performance.now().toFixed(1)
    }
  }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] })
  // 計時器晚到(URL 帶 motionProbeLateTimers=<ms>):同一次事件派送裡排下的第 n 個同長(≥ 100ms)計時器晚 (n − 1) × ms 才跑,
  // 把慢機器上「兩個同時到期的計時器之間插進一次繪製」的順序固定下來。派送結束(下一個 microtask)就重算。
  const lateMs = Number(new URLSearchParams(location.search).get('motionProbeLateTimers')) || 0
  if (lateMs > 0) {
    const origSetTimeout = window.setTimeout
    let batch = null
    window.setTimeout = function (fn, ms, ...rest) {
      const d = Number(ms) || 0
      if (d >= 100) {
        if (!batch) { batch = new Map(); queueMicrotask(() => { batch = null }) }
        const n = (batch.get(d) || 0) + 1
        batch.set(d, n)
        if (n >= 2) {
          state.lateTimers.push({ delay: d, by: lateMs * (n - 1) })
          return origSetTimeout.call(this, fn, d + lateMs * (n - 1), ...rest)
        }
      }
      return origSetTimeout.call(this, fn, ms, ...rest)
    }
  }
  orig.call(window, 'animationstart', (e) => {
    if (!state.armed || !FAMILY.test(e.animationName) || !matches(e.target)) return
    const rec = { name: e.animationName, tag: e.target.tagName, state: e.target.getAttribute('data-state'), t: +performance.now().toFixed(1),
      timing: animTiming(e.target, e.animationName), chevron: chevronTiming() }
    state.starts.push(rec)
    if (ENTER.test(e.animationName)) {
      // 第一格:把這個動畫撥到 0 讀樣子,再撥回原處(同步完成,中間不會畫出任何一格)
      const anim = e.target.getAnimations().find((a) => a.animationName === e.animationName)
      let from = null
      if (anim) { const t = anim.currentTime; anim.currentTime = 0; from = look(e.target); anim.currentTime = t }
      state.enters.push({ ...rec, from, el: e.target })
    }
  }, true)
  // 箭頭的旋轉過渡有沒有開始(減少動態下必須 0 個)
  orig.call(window, 'transitionrun', (e) => {
    if (!state.armed || !(e.target instanceof Element) || !e.target.hasAttribute('data-motion-probe-chevron')) return
    if (!/^(rotate|transform)$/.test(e.propertyName)) return
    state.chevronRuns.push({ property: e.propertyName, t: +performance.now().toFixed(1) })
  }, true)
  orig.call(window, 'animationend', (e) => {
    if (!state.armed || !EXIT.test(e.animationName) || !matches(e.target)) return
    // 當下(capture,任何收尾之前)的樣子 —— 這一刻若看得見,下一格畫出來就是「長回來」
    const rec = { name: e.animationName, tag: e.target.tagName, t: +performance.now().toFixed(1), atEnd: visibility(e.target), samples: [], goneAt: null, el: e.target }
    state.ends.push(rec)
    state.tracked.push(rec)
  }, true)
  const tick = () => {
    for (const rec of state.tracked) {
      if (rec.goneAt != null) continue
      const v = visibility(rec.el)
      if (v.gone) rec.goneAt = +performance.now().toFixed(1)
      else rec.samples.push(v)
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  // W:開著的對話框換寬 —— 對話框本體(Radix Portal 直接掛在 body 的 role=dialog)上的寬度過渡、進場第一格的寬、每一格的寬與水平中心
  const RESIZE_TARGET = 'body > [role="dialog"]'
  const resize = { armed: false, runs: [], enterWidths: [], samples: [] }
  const resizeTarget = () => document.querySelector(RESIZE_TARGET)
  orig.call(window, 'transitionrun', (e) => {
    if (!resize.armed || !(e.target instanceof Element) || !e.target.matches(RESIZE_TARGET) || !/^(max-width|width)$/.test(e.propertyName)) return
    const cs = getComputedStyle(e.target)
    const props = String(cs.transitionProperty).split(',').map((x) => x.trim())
    let i = props.indexOf(e.propertyName)
    if (i < 0) i = props.indexOf('all')
    resize.runs.push({ property: e.propertyName, t: +performance.now().toFixed(1), duration: pick(cs.transitionDuration, Math.max(0, i)), easing: pick(cs.transitionTimingFunction, Math.max(0, i)) })
  }, true)
  orig.call(window, 'animationstart', (e) => {
    if (!resize.armed || e.animationName !== 'overlay-enter' || !(e.target instanceof Element) || !e.target.matches(RESIZE_TARGET)) return
    resize.enterWidths.push(e.target.offsetWidth) // 版面寬(不含進場的 scale),第一格
  }, true)
  const resizeTick = () => {
    const el = resize.armed && resizeTarget()
    if (el) { const r = el.getBoundingClientRect(); resize.samples.push({ w: el.offsetWidth, cx: +((r.left + r.right) / 2).toFixed(2) }) }
    requestAnimationFrame(resizeTick)
  }
  requestAnimationFrame(resizeTick)
  window.__resizeArm = () => { resize.armed = true; resize.runs = []; resize.enterWidths = []; resize.samples = [] }
  window.__resizeReport = () => {
    const el = resizeTarget()
    const r = el?.getBoundingClientRect()
    return { reduce: matchMedia('(prefers-reduced-motion: reduce)').matches, runs: resize.runs, enterWidths: resize.enterWidths, samples: resize.samples,
      now: el ? { w: el.offsetWidth, cx: +((r.left + r.right) / 2).toFixed(2) } : null }
  }
  window.__motionProbeArm = (target) => { state.armed = true; state.target = target; state.starts = []; state.ends = []; state.tracked = []; state.enters = []; state.chevronRuns = []; state.opened = []; state.lateTimers = [] }
  // R 模式從載入那一刻就開始記(「開啟狀態」類 story 的打開動畫發生在載入時,事後才掛就漏掉)
  const armAtLoad = new URLSearchParams(location.search).get('motionProbeArm')
  if (armAtLoad) window.__motionProbeArm(armAtLoad)
  window.__motionProbeReport = () => ({
    reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
    starts: state.starts,
    ends: state.ends.map(({ el, ...rest }) => ({ ...rest, visibleSamples: rest.samples.filter((s) => s.visible).length, sampleCount: rest.samples.length, maxHeight: Math.max(0, ...rest.samples.map((s) => s.height)), maxOpacity: Math.max(0, ...rest.samples.map((s) => s.opacity)), samples: undefined })),
    // 進場:第一格 vs 現在(呼叫時已停下來)的樣子
    enters: state.enters.map(({ el, ...rest }) => ({ ...rest, rest: el.isConnected ? look(el) : null })),
    chevronRuns: state.chevronRuns,
    chevronNow: chevronTiming(),
    opened: state.opened,
    lateTimers: state.lateTimers,
    // 開著的目標:在文件裡、沒被隱藏、data-state 不是 closed
    targetsPresent: [...document.querySelectorAll(state.target)].filter((el) => {
      if (el.closest('[hidden]')) return false
      const cs = getComputedStyle(el)
      return cs.display !== 'none' && el.getAttribute('data-state') !== 'closed'
    }).length,
    // 還看得到的目標(關閉後必須歸零:卸載、hidden 或 display:none)
    targetsShown: [...document.querySelectorAll(state.target)].filter((el) => !el.closest('[hidden]') && getComputedStyle(el).display !== 'none').length,
  })
}

// 對照組(--selftest):舊形狀注入。E:關閉狀態的填充模式強制 none(Radix 的 inline 補丁一併失效)。
// R:減少動態底下用 !important 重新宣告收起 / 打開動畫(= 一條權重贏過守衛的動畫宣告),只作用在成員的目標元素上;箭頭在減少動態下照轉(R2)。
// N:進場 keyframe 換成空的(動畫照跑、看不出變化 = T10 修前「判準對不上、起點變數沒設」的樣子)。
// C:箭頭的過渡時長改 0.5s(與內容不同步)。
const BREAK = ({ target }) => {
  const install = () => {
    const host = document.head || document.documentElement
    const existing = document.getElementById('__selftest_motion')
    // 同名 @keyframes 是「文件順序最後一個」生效:注入的那份必須一直排在頁面樣式表之後(head 出現後搬過去、之後被擠到前面就再搬到最後)
    if (existing) { if (document.head && document.head.lastElementChild !== existing) document.head.appendChild(existing); return }
    if (!host) return
    const style = document.createElement('style')
    style.id = '__selftest_motion'
    style.textContent = `[data-state="closed"]{animation-fill-mode:none !important}
@keyframes overlay-enter{from{}to{}}
@keyframes collapsible-down{from{}to{}}
@keyframes accordion-down{from{}to{}}
@media (prefers-reduced-motion: no-preference){
  [data-motion-probe-chevron]{transition-duration:.5s !important}
}
@media (prefers-reduced-motion: reduce){
  :is(${target})[data-state="closed"]{animation-name:overlay-exit !important;animation-duration:.2s !important;animation-fill-mode:none !important}
  :is(${target}):not([data-state="closed"]){animation-name:overlay-enter !important;animation-duration:.2s !important}
  [data-motion-probe-chevron]{transition:rotate .2s linear !important}
}`
    host.appendChild(style)
  }
  new MutationObserver(install).observe(document, { childList: true, subtree: true })
  install()
}

// 換寬的對照組(--selftest,只在換寬那一則的頁面注入,不碰其他成員):W1 曲線改 linear;W1b 置中改成只往右長(左緣釘在中線,
// 中心跟著寬度移);W2 減少動態下宣告寬度過渡;W3 `@starting-style` 把寬設 0(打開那一下從 0 寬長出來)。
const BREAK_RESIZE = ({ story }) => {
  if (!new URLSearchParams(location.search).get('id')?.includes(story)) return
  const install = () => {
    const host = document.head || document.documentElement
    if (document.getElementById('__selftest_resize') || !host) return
    const style = document.createElement('style')
    style.id = '__selftest_resize'
    style.textContent = `@media (prefers-reduced-motion: no-preference){
  body > [role="dialog"]{transition-timing-function:linear !important;translate:0 -50% !important}
}
@media (prefers-reduced-motion: reduce){
  body > [role="dialog"]{transition:max-width .25s linear !important}
}
@starting-style{ body > [role="dialog"]{max-width:0 !important} }`
    host.appendChild(style)
  }
  new MutationObserver(install).observe(document, { childList: true, subtree: true })
  install()
}

// 等「版面與動畫都停了」:連續 3 格沒有進行中的有限長度動畫(無限動畫不算)。用影格不用毫秒。
async function waitQuiet(page, capMs = 8_000) {
  const ok = await page.waitForFunction(() => {
    const running = document.getAnimations().some((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming?.().endTime))
    window.__quietFrames = running ? 0 : (window.__quietFrames | 0) + 1
    return window.__quietFrames >= 3
  }, null, { timeout: capMs, polling: 'raf' }).then(() => true, () => false)
  return ok
}

// 時長 / 曲線比對:計算樣式的字串正規化(關鍵字換成 cubic-bezier,秒換毫秒)
const EASE_KEYWORD = { ease: 'cubic-bezier(0.25,0.1,0.25,1)', 'ease-in': 'cubic-bezier(0.42,0,1,1)', 'ease-out': 'cubic-bezier(0,0,0.58,1)', 'ease-in-out': 'cubic-bezier(0.42,0,0.58,1)', linear: 'cubic-bezier(0,0,1,1)' }
const normEase = (x) => { const v = String(x ?? '').replace(/\s+/g, ''); return EASE_KEYWORD[v] ?? v }
const toMs = (x) => { const v = String(x ?? '').trim(); return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : NaN }
const sameTiming = (a, b) => !!a && !!b && toMs(a.duration) === toMs(b.duration) && toMs(a.duration) > 0 && normEase(a.easing) === normEase(b.easing)
const fmtTiming = (x) => (x ? `${x.duration} ${x.easing}` : '缺')

const results = []
const ck = (名, 通過, 細節 = '') => { results.push({ 名, 通過, 細節 }) }
const instrument = []

let server
let browser
try {
  server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
  browser = await launchBrowser()
} catch (error) {
  await exitOnBrowserLaunchFailure(error, { cleanup: () => server?.stop() })
}

// 一個 page 走完全部(本 repo 沙箱的 Chromium 是 --single-process:開不了第二個 browser context,lib/launch-browser.mjs 檔頭)。
// init script 每次導覽重新執行;減少動態用 emulateMedia 在同一個 page 上切換。
let page
async function runMember(m, mode) {
  try {
    await page.emulateMedia({ reducedMotion: mode === 'R' ? 'reduce' : 'no-preference' })
    const arm = mode === 'R' ? `&motionProbeArm=${encodeURIComponent(m.target)}` : ''
    const url = `${server.origin}/iframe.html?id=${encodeURIComponent(m.story)}&viewMode=story${arm}`
    await openStory(page, url, { settleFrames: 5, notFound: server.notFound, label: `${m.key}(${m.story})` })
    await page.mouse.move(0, 0)
    const tag = `[${m.key}]`
    if (mode === 'E') {
      if (m.prepare) await m.prepare(page)
      // 等目標真的開著(HoverCard 聚焦後有 700ms 開啟延遲;等元素本身,不用固定睡眠)
      const present = await page.waitForFunction((t) => [...document.querySelectorAll(t)].some((el) => el.getAttribute('data-state') !== 'closed' && !el.closest('[hidden]')), m.target, { timeout: 8_000, polling: 'raf' }).then(() => true, () => false)
      if (!present) return instrument.push(`${tag} E0 打開之後 8 秒內找不到開著的目標元素 ${m.target}`)
      if (!(await waitQuiet(page))) return instrument.push(`${tag} E0 打開之後 8 秒內動畫沒停`)
      await page.evaluate(({ t, d }) => { window.__handoffDelay = d; window.__motionProbeArm(t) }, { t: m.target, d: HANDOFF_DELAY_MS })
      await m.close(page)
      // 等:每一個結束的收起動畫都已被卸載 / 隱藏(收尾跑過),而且數量達到預期 —— 或者目標已經全部看不到、收起動畫卻不夠數
      // (關閉當下就卸載 = 收起沒播,產品裁決,不是儀器失效;T11 Popover 修前就是這樣)
      const outcome = await page.waitForFunction((n) => {
        const r = window.__motionProbe
        if (r.ends.length >= n && r.ends.every((e) => e.goneAt != null)) return 'ended'
        const exitStarts = r.starts.filter((x) => /^(overlay-exit|collapsible-up|accordion-up)$/.test(x.name)).length
        if (window.__motionProbeReport().targetsShown === 0 && exitStarts < n && r.ends.every((e) => e.goneAt != null)) return 'unmounted'
        return false
      }, m.exits, { timeout: 8_000, polling: 'raf' }).then((h) => h.jsonValue(), () => null)
      if (outcome === 'unmounted') await waitQuiet(page)
      const rep = await page.evaluate(() => window.__motionProbeReport())
      const exitStarts = rep.starts.filter((x) => /^(overlay-exit|collapsible-up|accordion-up)$/.test(x.name))
      if (outcome === 'unmounted') {
        ck(`E0${tag} 關閉時收起動畫有播(播完才卸載,不是關閉當下整個消失)`, false, `收起動畫 ${exitStarts.length}/${m.exits} 個就已卸載 / 隱藏`)
        return
      }
      if (outcome !== 'ended') return instrument.push(`${tag} E0 收起動畫 ${rep.ends.length}/${m.exits} 個結束,或結束後 8 秒內沒有被卸載 / 隱藏(starts=${JSON.stringify(rep.starts)})`)
      ck(`E0${tag} 關閉時收起動畫有播(播完才卸載,不是關閉當下整個消失)`, true, `${exitStarts.map((x) => x.name).join(', ')}`)
      if (m.chevron) {
        const x = exitStarts[0]
        if (!x?.chevron) return instrument.push(`${tag} C1 收起動畫開始時找不到被標記的箭頭(tagChevron 沒標到)`)
        ck(`C1${tag} 收起:箭頭旋轉過渡的時長與曲線 = 收起動畫的時長與曲線`, sameTiming(x.chevron, x.timing),
          `箭頭 ${fmtTiming(x.chevron)}(${x.chevron.property})/ ${x.name} ${fmtTiming(x.timing)}`)
      }
      const atEndVisible = rep.ends.filter((e) => e.atEnd.visible)
      ck(`E1${tag} 收起動畫結束的當下(任何 JS 收尾之前)目標已看不見(終態由 CSS 撐住)`, atEndVisible.length === 0,
        rep.ends.map((e) => `${e.name}:${e.atEnd.gone ? 'gone' : `面積 ${e.atEnd.area} 不透明 ${e.atEnd.opacity} 高 ${e.atEnd.height}`}`).join(' / '))
      const noSample = rep.ends.filter((e) => e.sampleCount === 0)
      if (noSample.length) return instrument.push(`${tag} E2 收尾晚到 ${HANDOFF_DELAY_MS}ms 期間一格都沒取到樣(看不到 ≠ 沒閃)`)
      const flashed = rep.ends.filter((e) => e.visibleSamples > 0)
      ck(`E2${tag} 收尾晚到 ${HANDOFF_DELAY_MS}ms:動畫結束到卸載之間每一格都看不見`, flashed.length === 0,
        rep.ends.map((e) => `${e.name}:${e.visibleSamples}/${e.sampleCount} 格看得見(最高 ${e.maxHeight}px、不透明 ${e.maxOpacity})`).join(' / '))
      return
    }
    // R:減少動態(量具從載入那一刻就在記)
    await page.evaluate(() => { window.__handoffDelay = 0 })
    if (m.prepare) await m.prepare(page)
    const opened = await page.waitForFunction(() => window.__motionProbeReport().targetsPresent > 0, null, { timeout: 8_000, polling: 'raf' }).then(() => true, () => false)
    if (!opened) return instrument.push(`${tag} R0 打開之後找不到開著的目標元素`)
    await waitQuiet(page)
    await m.close(page)
    // 關閉完成 = 目標全部看不到了(卸載 / hidden / display:none);再等動畫與事件都停(animationstart 在下一格才派送)
    const closed = await page.waitForFunction(() => window.__motionProbeReport().targetsShown === 0, null, { timeout: 8_000, polling: 'raf' }).then(() => true, () => false)
    await waitQuiet(page)
    if (m.reopen) {
      await m.reopen(page)
      await page.waitForFunction(() => window.__motionProbeReport().targetsPresent > 0, null, { timeout: 8_000, polling: 'raf' }).catch(() => null)
      await waitQuiet(page)
    }
    const rep = await page.evaluate(() => window.__motionProbeReport())
    if (!rep.reduce) return instrument.push(`${tag} R0 matchMedia(prefers-reduced-motion: reduce) 不成立 —— 模擬沒生效`)
    if (!closed) return instrument.push(`${tag} R0 關閉之後 8 秒內目標仍開著(開關沒完成)`)
    ck(`R1${tag} 減少動態:開與關都沒有播任何開合動畫`, rep.starts.length === 0,
      rep.starts.length ? rep.starts.map((s) => `${s.name}@${s.state}`).join(', ') : '0 個')
    if (m.chevron) {
      // 關的那一下標記的箭頭:點之前(開著)與之後(關了)的角度必須不同,否則根本沒量到「換角度」
      const [angleOpen, angleClosed] = await page.evaluate(() => { const el = document.querySelector('[data-motion-probe-chevron]'); return el ? [el.getAttribute('data-motion-probe-angle'), getComputedStyle(el).rotate] : [null, null] })
      if (angleOpen == null || angleClosed == null) return instrument.push(`${tag} R2 找不到被標記的箭頭`)
      if (angleOpen === angleClosed) return instrument.push(`${tag} R2 關閉前後箭頭角度都是 ${angleOpen} —— 這一次沒有換角度,量不到`)
      ck(`R2${tag} 減少動態:箭頭換角度(${angleOpen} → ${angleClosed})時不轉`, rep.chevronRuns.length === 0,
        rep.chevronRuns.length ? rep.chevronRuns.map((r) => r.property).join(', ') + ' 過渡開始' : '0 個旋轉過渡')
    }
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) instrument.push(`[${m.key}] ${error.message}`)
    else instrument.push(`[${m.key}] ${mode} 操作失敗:${String(error?.message || error).split('\n')[0]}`)
  }
}

// N:打開(進場)。每一種打開方式一筆;沒寫 enter 的成員,有 prepare 就用 prepare 打開,否則先關再 reopen。
const enterCases = (m) => m.enter ?? (m.prepare ? [{ label: '打開', open: m.prepare }] : m.reopen ? [{ label: '重新展開', before: m.close, open: m.reopen }] : [])
async function runEnter(m, e) {
  const tag = `[${m.key}${e.label === '打開' || e.label === '重新展開' ? '' : `・${e.label}`}]`
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const late = e.lateTimers ? `&motionProbeLateTimers=${LATE_TIMER_MS}` : ''
    const url = `${server.origin}/iframe.html?id=${encodeURIComponent(e.story ?? m.story)}&viewMode=story${late}`
    await openStory(page, url, { settleFrames: 5, notFound: server.notFound, label: `${m.key}(${e.story ?? m.story})` })
    await page.mouse.move(0, 0)
    await page.evaluate(() => { window.__handoffDelay = 0 })
    await waitQuiet(page)
    if (e.before) {
      await e.before(page)
      // 先前開著的要真的收完(卸載 / 隱藏)才開始量,免得把上一個的動畫算進來
      const gone = await page.waitForFunction((t) => ![...document.querySelectorAll(t)].some((el) => el.getAttribute('data-state') !== 'closed' && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none'), m.target, { timeout: 8_000, polling: 'raf' }).then(() => true, () => false)
      if (!gone) return instrument.push(`${tag} N0 前置的關閉 8 秒內沒有完成`)
      await waitQuiet(page)
      // Radix Tooltip:剛關掉 300ms 內再打開會是 instant-open;delayed-open 的那一筆不經過 before,不受影響
    }
    await page.evaluate((t) => window.__motionProbeArm(t), m.target)
    await e.open(page)
    const present = await page.waitForFunction((t) => [...document.querySelectorAll(t)].some((el) => el.getAttribute('data-state') !== 'closed' && !el.closest('[hidden]')), m.target, { timeout: 8_000, polling: 'raf' }).then(() => true, () => false)
    // N0「打開之後留著」(2026-11-29,BL-076):輪詢沒看到開著 ≠ 沒打開 —— 量具的帳(MutationObserver)記得到「開了又在下一格之前被關掉」。
    // 開過 → 產品裁決(打開後沒留住);一次都沒開過 → 才是儀器失效(M37:沒觀察到 ≠ 沒發生,反過來也不准把「開了又關」讀成「沒量到」)。
    const openedLog = (r) => r.opened.map((o) => `${o.state}@${o.t}${o.closedAt != null ? ` → closed@${o.closedAt}` : ''}`).join(', ')
      + (r.lateTimers.length ? `;晚到的計時器 ${r.lateTimers.map((x) => `${x.delay}ms +${x.by}`).join(', ')}` : '')
    if (!present) {
      const rep0 = await page.evaluate(() => window.__motionProbeReport())
      if (rep0.opened.length) return ck(`N0${tag} 打開之後留著(沒有一開就被關掉)`, false, `開過又在輪詢看到之前被關掉:${openedLog(rep0)}`)
      return instrument.push(`${tag} N0 打開之後 8 秒內找不到開著的目標元素 ${m.target}`)
    }
    if (!(await waitQuiet(page))) return instrument.push(`${tag} N0 打開之後 8 秒內動畫沒停`)
    const rep = await page.evaluate(() => window.__motionProbeReport())
    const stillOpen = await page.evaluate((t) => [...document.querySelectorAll(t)].some((el) => el.getAttribute('data-state') !== 'closed' && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none'), m.target)
    ck(`N0${tag} 打開之後留著(沒有一開就被關掉)`, stillOpen, stillOpen ? openedLog(rep) : `打開後沒人操作就關了:${openedLog(rep)}`)
    if (!stillOpen) return
    if (e.state) {
      const states = await page.evaluate((t) => [...document.querySelectorAll(t)].map((el) => el.getAttribute('data-state')).filter((x) => x !== 'closed'), m.target)
      if (!states.includes(e.state)) return instrument.push(`${tag} N0 要量的打開狀態是 ${e.state},實際 ${states.join(', ') || '無'} —— 量錯對象`)
    }
    const want = m.opens ?? m.exits
    const differs = (x) => !!x.from && !!x.rest && (x.from.opacity !== x.rest.opacity || x.from.transform !== x.rest.transform || Math.abs(x.from.height - x.rest.height) > 0.5)
    const visible = rep.enters.filter(differs)
    ck(`N1${tag} 打開時播了進場動畫,第一格與停下來的樣子不同(${want} 個)`, rep.enters.length >= want && visible.length === rep.enters.length,
      rep.enters.length === 0 ? '0 個進場動畫(打開當下就是最終樣子)'
        : rep.enters.map((x) => `${x.name}@${x.state}:第一格 不透明 ${x.from?.opacity} ${x.from?.transform} 高 ${x.from?.height} → 停下 不透明 ${x.rest?.opacity} ${x.rest?.transform} 高 ${x.rest?.height}`).join(' / '))
    if (m.chevron && rep.enters.length) {
      const x = rep.enters[0]
      if (!x.chevron) return instrument.push(`${tag} C2 進場動畫開始時找不到被標記的箭頭(tagChevron 沒標到)`)
      ck(`C2${tag} 打開:箭頭旋轉過渡的時長與曲線 = 進場動畫的時長與曲線`, sameTiming(x.chevron, x.timing),
        `箭頭 ${fmtTiming(x.chevron)}(${x.chevron.property})/ ${x.name} ${fmtTiming(x.timing)}`)
    }
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) instrument.push(`${tag} ${error.message}`)
    else instrument.push(`${tag} N 操作失敗:${String(error?.message || error).split('\n')[0]}`)
  }
}

// ── W:開著的對話框換寬(motion.spec.md「在畫面上變化」)──────────────────────────────────────────
// 規格值(motion.spec.md 表 `--motion-duration-surface` / `--motion-easing-standard`):量計算後的樣式,不看 class 名、也不讀 token 名
const RESIZE_SPEC = { duration: '250ms', easing: 'cubic-bezier(0.2, 0, 0, 1)' }
const RESIZE = {
  key: 'Dialog 開著換寬', story: 'design-system-components-dialog-展示--with-tabs-in-header',
  open: (p) => p.locator('#storybook-root button[aria-haspopup="dialog"]').first().click(),
  // 標題列的分頁 —— 認「對話框裡、文字是一般 / 成員的那一個」
  to: (label) => (p) => p.locator('body > [role="dialog"] [role="tab"]').filter({ hasText: new RegExp(`^${label}$`) }).first().click(),
}
async function runResize(mode) {
  const tag = `[${RESIZE.key}]`
  try {
    await page.emulateMedia({ reducedMotion: mode === 'R' ? 'reduce' : 'no-preference' })
    const url = `${server.origin}/iframe.html?id=${encodeURIComponent(RESIZE.story)}&viewMode=story`
    await openStory(page, url, { settleFrames: 5, notFound: server.notFound, label: `${RESIZE.key}(${RESIZE.story})` })
    await page.mouse.move(0, 0)
    await page.evaluate(() => { window.__handoffDelay = 0; window.__resizeArm() })
    await RESIZE.open(page)
    const present = await page.waitForFunction(() => !!window.__resizeReport().now, null, { timeout: 8_000, polling: 'raf' }).then(() => true, () => false)
    if (!present) return instrument.push(`${tag} W0 打開之後 8 秒內找不到對話框本體(body > [role=dialog])`)
    if (!(await waitQuiet(page))) return instrument.push(`${tag} W0 打開之後 8 秒內動畫沒停`)
    const opened = await page.evaluate(() => window.__resizeReport())
    if (mode === 'R' && !opened.reduce) return instrument.push(`${tag} W0 matchMedia(prefers-reduced-motion: reduce) 不成立 —— 模擬沒生效`)
    if (mode === 'N') {
      // W3:打開那一下 —— 第一格的寬要靠進場動畫的 animationstart 量到,沒播進場就量不到(儀器失效,不是通過)
      if (opened.enterWidths.length === 0) return instrument.push(`${tag} W3 打開時對話框本體沒有播進場動畫,量不到第一格的寬`)
      const first = opened.enterWidths[0]
      ck(`W3${tag} 打開那一下沒有寬度過渡,進場第一格的寬 = 停下來的寬(不從 0 寬長出來)`, opened.runs.length === 0 && Math.abs(first - opened.now.w) <= 1,
        `寬度過渡 ${opened.runs.length} 個${opened.runs.length ? `(${opened.runs.map((r) => `${r.property} ${r.duration} ${r.easing}`).join(', ')})` : ''};第一格 ${first}px、停下 ${opened.now.w}px`)
    }
    for (const [label, act] of [['md → xl', RESIZE.to('成員')], ['xl → md', RESIZE.to('一般')]]) {
      await page.evaluate(() => window.__resizeArm())
      const before = (await page.evaluate(() => window.__resizeReport())).now
      await act(page)
      // 等寬度真的換了,再等過渡跑完(document.getAnimations 含 CSS 過渡)
      const changed = await page.waitForFunction((w0) => Math.abs((window.__resizeReport().now?.w ?? w0) - w0) > 8, before.w, { timeout: 8_000, polling: 'raf' }).then(() => true, () => false)
      if (!changed) return instrument.push(`${tag} W0 ${label}:切了分頁之後 8 秒內對話框寬度沒有變(${before.w}px)—— 量不到換寬`)
      if (!(await waitQuiet(page))) return instrument.push(`${tag} W0 ${label}:換寬之後 8 秒內動畫沒停`)
      const rep = await page.evaluate(() => window.__resizeReport())
      const after = rep.now
      const lo = Math.min(before.w, after.w) + 2
      const hi = Math.max(before.w, after.w) - 2
      const between = rep.samples.filter((s) => s.w > lo && s.w < hi)
      if (mode === 'N') {
        const run = rep.runs.find((r) => r.property === 'max-width' || r.property === 'width')
        ck(`W1${tag} ${label}:對話框上開始寬度過渡,時長 ${RESIZE_SPEC.duration}、曲線 ${RESIZE_SPEC.easing}`,
          !!run && sameTiming(run, RESIZE_SPEC),
          run ? `${run.property} ${run.duration} ${run.easing}(${before.w} → ${after.w}px)` : `0 個寬度過渡(${before.w} → ${after.w}px 瞬間換)`)
        const drift = Math.max(0, ...rep.samples.map((s) => Math.abs(s.cx - before.cx)))
        ck(`W1b${tag} ${label}:過渡途中寬在新舊之間(真的在內插),每一格中心不動(≤ 1px,左右同時長 / 收)`,
          between.length > 0 && drift <= 1,
          `${rep.samples.length} 格裡 ${between.length} 格在 ${before.w}–${after.w}px 之間;中心最多偏 ${drift.toFixed(2)}px(換檔前 ${before.cx})`)
      } else {
        ck(`W2${tag} ${label}:減少動態下沒有寬度過渡,每一格不是舊寬就是新寬`, rep.runs.length === 0 && between.length === 0,
          `寬度過渡 ${rep.runs.length} 個;${rep.samples.length} 格裡 ${between.length} 格在新舊之間(${before.w} → ${after.w}px)`)
      }
    }
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) instrument.push(`${tag} ${error.message}`)
    else instrument.push(`${tag} ${mode} 操作失敗:${String(error?.message || error).split('\n')[0]}`)
  }
}

// ── P:陰影自己一層的浮層,開合時每一張畫面都有陰影、而且只有一份(elevation.spec.md「浮層共用樣式」、styles/base.css)──────────
// 停穩時的陰影量 = 1
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「容差 0.1 在兩者之間(位置是 AI 推導)」
const SHADOW_TOLERANCE = 0.1
const SHADOWS = [
  { key: 'Tooltip 的陰影', story: 'design-system-components-tooltip-展示--default', trigger: '#storybook-root [data-state]', body: '[data-radix-popper-content-wrapper] > *', openDelay: 0, view: { width: 460, height: 560 } },
  { key: 'HoverCard 的陰影', story: 'design-system-internal-hovercard-展示--person-profile-card', trigger: '#storybook-root [data-state]', body: '[data-radix-popper-content-wrapper] > *', openDelay: 700, view: { width: 460, height: 560 } },
  // 點擊才開的:跟決策卡一樣拿出來再放回去,只看打開
  { key: 'Popover 的陰影', story: 'design-system-components-popover-展示--open-snapshot', body: '[data-radix-popper-content-wrapper] > *', view: { width: 460, height: 700 } },
  { key: 'AI 決策卡的陰影', story: 'design-system-components-agentpanel-展示--decision-card-single', body: '[data-shadow-apart] > *', view: { width: 900, height: 700 } },
]
// 故意卡住的兩格對照組只在決策卡上跑(沒有觸發點,一趟最短),結果記在 stall
const STALLED = SHADOWS.at(-1), stall = { retaken: 0, unmeasured: [] }
const SHADOW_BREAKS = {
  同一刻換手: '.elevation-200-apart.elevation-200-apart { animation-duration: var(--tw-duration, .15s) !important }',
  停穩前空一段: '@keyframes overlay-own-shadow { 0%, 60% { --overlay-shadow-own: var(--elevation-200); --overlay-shadow-apart: hidden } 61%, 80% { --overlay-shadow-own: none; --overlay-shadow-apart: hidden } 81%, to { --overlay-shadow-own: var(--elevation-200); --overlay-shadow-apart: hidden } }',
  兩邊都畫: '.elevation-200-apart.elevation-200-apart::before { visibility: inherit !important }',
}
// 開合動畫進行中,相鄰兩張畫面畫的時刻最多差多少;超過 = 中間那段沒看到
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「上限 50ms 在兩者之間(位置是 AI 推導)」
const SHADOW_BLIND_MS = 50
// @value-role: output-cap — 同一段最多拍幾趟;拍不全就報儀器失效,不影響判準
const SHADOW_TAKES = 6
// 時鐘線:一圈一秒、250px,一像素 4ms(邊緣的灰階再細分)
// @value-role: fixture — 量具自己畫的那條線有多長,不是判定門檻
const CLOCK_PX = 250
// @value-role: fixture — 那條線走一圈多久,不是判定門檻
const CLOCK_LAP_MS = 1000
// 對照組故意卡住主執行緒的時段(從陰影那支動畫開始算),蓋住「停穩前空一段」空掉的那一段
// @value-role: control-injection — 注入的卡住從哪裡開始,不是判定門檻
const STALL_FROM_MS = 150
// @value-role: control-injection — 注入的卡住到哪裡結束,不是判定門檻
const STALL_TO_MS = 275
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))
// 轉向次數:只算超過容差的
function turnsOf(values) {
  let extreme = values[0], direction = 0, turns = 0
  for (const v of values) {
    if (direction >= 0 && v < extreme - SHADOW_TOLERANCE) { if (direction > 0) turns++; direction = -1; extreme = v }
    else if (direction <= 0 && v > extreme + SHADOW_TOLERANCE) { if (direction < 0) turns++; direction = 1; extreme = v }
    else if (direction > 0 ? v > extreme : direction < 0 && v < extreme) extreme = v
  }
  return turns
}
// 開合動畫進行中最長有多久沒看到(毫秒)。windows = 每一支動畫的開始、結束、是不是收起。被打斷的不等它跑完:反方向的那一段開始,
// 這一段就算結束。同方向的不算打斷 —— 進場與陰影那兩支一起開始,實際會差零點零幾毫秒
function blindFor(times, windows) {
  const spans = windows.toSorted((a, b) => a.start - b.start)
  let worst = 0
  for (const { start, end, leaving } of spans) {
    const until = Math.min(end, ...spans.filter((w) => w.start > start && w.leaving !== leaving).map((w) => w.start))
    let seen = times.findLast((t) => t <= start)
    if (seen === undefined) return Infinity
    for (const t of times.filter((x) => x > seen)) { worst = Math.max(worst, t - seen); seen = t; if (t >= until) break }
    if (seen < until) return Infinity
  }
  return spans.length ? worst : Infinity
}
// 頁面裡只用事件通知,不每幀輪詢:每幀都有事做時,主執行緒跟合成執行緒差的那一兩格會被抹平,會閃的也量不到。
// 所以這一則自己開一個瀏覽器(launch-browser.mjs 的瀏覽器是單一行程,放不下第二頁),不用上面 INSTRUMENT 那一頁(它每幀取樣)。
const SHADOW_WATCH = () => {
  const spans = (window.__shadowSpans = {}), runs = (window.__shadowRuns = [])
  addEventListener('animationstart', (e) => {
    if (!e.animationName.startsWith('overlay-')) return
    const mine = e.target.getAnimations({ subtree: true }).find((a) => a.animationName === e.animationName && a.effect.target === e.target && (a.effect.pseudoElement ?? '') === e.pseudoElement)
    if (!mine) return
    const length = mine.effect.getComputedTiming().endTime, start = performance.timeOrigin + document.timeline.currentTime - mine.currentTime
    runs.push({ start, end: start + length, leaving: e.animationName.includes('exit') })
    if (!e.animationName.includes('exit')) spans[e.animationName + e.pseudoElement] = length
    // 對照組:這一段主執行緒完全不動,一格都畫不出來
    if (window.__shadowStall && e.animationName === 'overlay-own-shadow') {
      const [from, to] = window.__shadowStall, now = () => performance.timeOrigin + performance.now()
      setTimeout(() => { while (now() < start + to); }, start + from - now())
    }
  }, true)
  // 時鐘:貼著畫面左上角的一條線,黑的那一段有多長 = 動畫時鐘走到這一秒的哪裡。背景位置只能由主執行緒畫,跟陰影換手同一條執行緒、同一格
  window.__shadowClock = (width, lap) => {
    const line = document.createElement('div')
    line.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:2px;z-index:2147483647;pointer-events:none;background:linear-gradient(#000,#000) no-repeat #fff`
    document.documentElement.append(line)
    const run = line.animate([{ backgroundPosition: `${-width}px 0` }, { backgroundPosition: '0 0' }], { duration: lap, iterations: Infinity })
    return run.ready.then(() => performance.timeOrigin + run.startTime)
  }
  window.__shadowUntil = ([selector, state]) => new Promise((ok, no) => {
    const reached = () => {
      const el = document.querySelector(selector)
      if (state === 'open') return !!el && el.dataset.state !== 'closed' && !el.style.animation
      return !el || (state === 'closed' && el.dataset.state === 'closed')
    }
    if (reached()) return ok()
    const late = setTimeout(() => no(new Error(`8 秒內沒有等到 ${state}`)), 8_000)
    const watch = new MutationObserver(() => { if (reached()) { clearTimeout(late); watch.disconnect(); ok() } })
    watch.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state', 'style'] })
  })
}
// stalled = 前幾趟故意卡住(對照組);report = 沒量到要報到哪裡
// rounds = 不帶時鐘的輪數;之後固定再拍一輪帶時鐘的
async function runShadow(m, { broken = '', rounds = 3, takes = SHADOW_TAKES, stalled = 0, report = instrument } = {}) {
  const tag = `[${m.key}${broken ? `・${broken}` : ''}${stalled ? `・${stalled < takes ? '第一趟' : '每一趟'}卡住` : ''}]`
  const own = await launchBrowser()
  const tab = await own.newPage({ viewport: m.view })
  const until = (state) => tab.evaluate((q) => window.__shadowUntil(q), [m.body, state])
  const off = [m.view.width - 8, m.view.height - 8]
  let at, zone, rest, ground, clock
  const enter = () => tab.mouse.move(at[0], at[1], { steps: 3 })
  // 離開要分幾步:Radix 要看到滑鼠真的離開觸發點與內容之間那一塊才關
  const leave = async () => {
    for (let i = 1; i <= 5; i++) {
      await tab.mouse.move(at[0] + ((off[0] - at[0]) * i) / 5, at[1] + ((off[1] - at[1]) * i) / 5)
      await sleep(14) // 固定等待:輸入節奏
    }
  }
  const settled = () => sleep(480) // 固定等待:被驗的時間窗(進場 0.15 秒 + 換手前再 0.15 秒,多留一點);不能輪詢,見上
  const now = () => tab.evaluate(() => performance.timeOrigin + performance.now())
  const light = (png) => lightOf(PNG.sync.read(png))
  // 一張截圖:量到的亮度、時鐘線指的時刻(這一張畫的是動畫的哪一刻,不是送到的時刻)
  const look = (f) => {
    if (f.light !== undefined) return f
    const g = PNG.sync.read(Buffer.from(f.data, 'base64'))
    f.light = lightOf(g)
    if (!clock) return f
    let dark = 0
    for (let x = 0; x < CLOCK_PX; x++) dark += 1 - g.data[x * 4] / 255
    const hand = clock + (dark / CLOCK_PX) * CLOCK_LAP_MS
    f.at = hand + Math.round((f.t - hand) / CLOCK_LAP_MS) * CLOCK_LAP_MS
    return f
  }
  const lightOf = (g) => {
    let sum = 0
    for (let y = zone.y; y < zone.y + zone.h; y++) for (let x = zone.x; x < zone.x + zone.w; x++) { const i = (y * g.width + x) * 4; sum += g.data[i] + g.data[i + 1] + g.data[i + 2] }
    return sum / (zone.w * zone.h * 3)
  }
  try {
    await tab.addInitScript(SHADOW_WATCH)
    const cdp = await tab.context().newCDPSession(tab)
    let frames = [], first = null, arrived = null
    cdp.on('Page.screencastFrame', (e) => {
      cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => null)
      frames.push({ t: e.metadata.timestamp * 1000, data: e.data }); first?.(); arrived?.()
    })
    // 壓圖是平行做的,送到的先後不一定是畫的先後
    const inOrder = (list, since = 0) => list.filter((f) => f.t >= since).sort((a, b) => a.t - b.t)
    const record = async (act) => {
      frames = []
      const started = new Promise((ok) => { first = ok })
      await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 }); await started
      const from = await now(), mark = await act()
      if (!clock) {
        await sleep(60) // 固定等待:最後幾張畫面比動作晚到
        await cdp.send('Page.stopScreencast')
        return { list: inOrder(frames, mark) }
      }
      // 主執行緒再畫兩格之後,等到有一張是那之後拍的(時鐘線讓每一格都有張;一直沒有 = 沒拍到頭尾,由 judge 認)
      const end = await tab.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(performance.timeOrigin + performance.now())))))
      await Promise.race([sleep(2_000), new Promise((ok) => { arrived = () => frames.some((f) => f.t > end) && ok(); arrived() })])
      arrived = null
      await cdp.send('Page.stopScreencast')
      return { list: inOrder(frames, mark), windows: (await tab.evaluate(() => window.__shadowRuns)).filter((w) => w.start >= (mark ?? from)) }
    }
    // 決策卡沒有觸發點:拿出來再放回去 = 重新進場(CSS 動畫重播),不改元件狀態
    const remount = () => tab.evaluate((s) => new Promise((ok) => { const box = document.querySelector(s).parentNode, home = box.parentNode; box.remove(); requestAnimationFrame(() => requestAnimationFrame(() => { home.append(box); ok() })) }), m.body)
    const tally = {}, retaken = []
    let left = new Set()
    const judge = (kind, { list, windows }, allowed) => {
      if (!left.has(kind)) return
      const v = list.map((f) => (ground - look(f).light) / (ground - rest))
      const deepest = Math.max(...v), broke = turnsOf(v) > allowed || deepest > 1 + SHADOW_TOLERANCE
      // 看到毛病就是有毛病;沒看到毛病,要每一段都拍到才算沒有
      const blind = broke || !clock ? 0 : blindFor(list.map((f) => f.at).sort((a, b) => a - b), windows)
      if (blind > SHADOW_BLIND_MS) return retaken.push(`${kind} ${Number.isFinite(blind) ? `${Math.round(blind)}ms 沒看到` : '沒拍到頭尾'}`)
      left.delete(kind)
      const one = (tally[kind] ??= { rounds: 0, frames: 0, plain: 0, lightest: 1, bad: [] })
      one.rounds++; one.frames += v.length; if (!clock) one.plain += v.length; one.lightest = Math.min(one.lightest, ...v)
      if (broke) one.bad.push(`${deepest > 1 + SHADOW_TOLERANCE ? '疊成兩份' : '忽然不見又回來'} ${v.filter((x, i) => !i || Math.abs(x - v[i - 1]) > 0.01).map((x) => x.toFixed(2)).join(' ')}`)
    }
    const handoffs = []
    const kinds = ['打開', ...(m.trigger ? ['關閉'] : []), ...(m.trigger && !broken ? ['剛開就關', '關到一半再開'] : [])]
    for (let i = 0, take = 1; i <= rounds; left.size ? take++ : (i++, take = 1)) {
      if (take === 1) left = new Set(kinds)
      if (take > takes) return void report.push(`${tag} P2 帶時鐘的那一輪拍了 ${takes} 趟,${[...left].join('、')}還是有一段沒看到(${retaken.slice(-3).join('、')};上限 ${SHADOW_BLIND_MS}ms),判不出來`)
      // 每一輪重新載入:同一頁第二次打開起,兩條執行緒的起點多半對齊,會閃的也量不到
      await openStory(tab, `${server.origin}/iframe.html?id=${encodeURIComponent(m.story)}&viewMode=story`, { settleFrames: 5, notFound: server.notFound, label: `${m.key}(${m.story})` })
      await tab.addStyleTag({ content: `*, *::before { --elevation-200: 0 0 24px rgb(0 0 0 / .9) !important } ${SHADOW_BREAKS[broken] ?? ''}` })
      if (m.trigger) { await tab.keyboard.press('Escape'); await tab.mouse.move(...off); await until('gone') }
      await untilSettled(tab, '換上看得清楚的陰影', { pendingTimers: false })
      clock = i === rounds && await tab.evaluate(([width, lap, stall]) => { window.__shadowStall = stall; return window.__shadowClock(width, lap) }, [CLOCK_PX, CLOCK_LAP_MS, take <= stalled && [STALL_FROM_MS, STALL_TO_MS]])
      at = m.trigger && await tab.evaluate((s) => { const r = [...document.querySelectorAll(s)].find((e) => e.checkVisibility()).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, m.trigger)
      const open = await record(async () => { await (m.trigger ? enter() : remount()); await until('open'); await settled() })
      if (!zone) {
        const box = await tab.evaluate((s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, top: r.top, bottom: r.bottom, side: e.dataset.side ?? 'top' } }, m.body)
        zone = { x: Math.round(box.x) - 15, y: Math.round(box.side === 'top' ? box.top - 15 : box.bottom + 3), w: 30, h: 12 }
        rest = light(await tab.screenshot())
      }
      const close = m.trigger ? await record(async () => { await leave(); await until('gone') }) : await tab.evaluate((s) => { document.querySelector(s).parentNode.style.opacity = '0' }, m.body) // 不用 visibility:Popover 會自己寫回可見
      ground ??= light(await tab.screenshot())
      if (ground - rest < 15) return report.push(`${tag} P0 停穩時陰影只比底暗 ${(ground - rest).toFixed(1)} 階 —— 量錯地方`)
      const spans = await tab.evaluate(() => window.__shadowSpans), enterMs = spans['overlay-enter']
      if (!enterMs) return report.push(`${tag} P1 沒看到進場動畫 overlay-enter`)
      handoffs.push(...Object.entries(spans).filter(([k]) => k !== 'overlay-enter').map(([name, ms]) => ({ name, ms, enterMs })))
      // 決策卡是先拿掉再放回來:從底色那一張開始看
      const from = m.trigger ? 0 : open.list.findIndex((f) => ground - look(f).light < (ground - rest) / 10)
      judge('打開', { ...open, list: open.list.slice(Math.max(0, from)) }, 0)
      if (m.trigger) judge('關閉', close, 0)
      if (!left.has('剛開就關') && !left.has('關到一半再開')) continue
      await sleep(320) // 固定等待:提示關掉 0.3 秒內再碰會立刻打開,等過了才是一般的打開
      const quick = await record(async () => {
        await enter(); await until('open')
        await sleep([60, 180, 290][i % 3]) // 固定等待:被驗的時機(進場中、進場後換手前、換手後)
        await tab.keyboard.press('Escape'); await until('gone')
      })
      judge('剛開就關', quick, 1)
      await leave()
      await sleep(320) // 固定等待:同上
      // 關到一半再開:Tooltip 剛關掉時移回去會立刻開;HoverCard 有開啟延遲,先移回去、在延遲到期前一點按 Esc
      const again = await record(async () => {
        await enter(); await until('open'); await settled()
        const mark = await now()
        if (m.openDelay) {
          await tab.mouse.move(at[0], off[1]); await enter()
          await sleep(m.openDelay - 90) // 固定等待:被驗的時機(開啟延遲到期前 0.09 秒關)
          await tab.keyboard.press('Escape'); await until('closed')
        } else {
          await leave(); await until('closed')
          await sleep([20, 60, 95][i % 3]) // 固定等待:被驗的時機(收起動畫走到一半)
          await enter()
        }
        await until('open'); await settled()
        return mark
      })
      judge('關到一半再開', again, 1)
    }
    const early = handoffs.filter((h) => h.ms < 2 * h.enterMs)
    ck(`P1${tag} 陰影比進場晚至少一個動畫的長度才換手`, early.length === 0, handoffs.length ? [...new Set(handoffs.map((h) => `${h.name} ${h.ms}ms、進場 ${h.enterMs}ms`))].join('、') : '進場時沒有別的動畫(不換手)')
    if (tally.打開.plain < rounds * 5) return report.push(`${tag} P2 打開 ${rounds} 次只收到 ${tally.打開.plain} 張畫面,判不出來`)
    if (tally.關到一半再開?.lightest > 0.75) return report.push(`${tag} P2 關到一半再開:陰影最淺只到 ${tally.關到一半再開.lightest.toFixed(2)},沒有真的關到一半`)
    const bad = Object.entries(tally).flatMap(([k, o]) => o.bad.map((b) => `${k} ${b}`))
    ck(`P2${tag} 每一張畫面都有陰影、而且只有一份`, bad.length === 0, (bad.length ? bad.slice(0, 2).join(' / ') : Object.entries(tally).map(([k, o]) => `${k} ${o.rounds} 次 ${o.frames} 張`).join('、')) + (retaken.length ? `;重拍 ${retaken.length} 次(${retaken.slice(0, 3).join('、')})` : ''))
    return retaken.length
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) report.push(`${tag} ${error.message}`)
    else report.push(`${tag} P 操作失敗:${String(error?.message || error).split('\n')[0]}`)
  } finally {
    await own.close().catch(() => null)
  }
}

try {
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.addInitScript(INSTRUMENT)
  if (SELFTEST) await page.addInitScript(BREAK, { target: [...new Set(MEMBERS.map((m) => m.target))].join(', ') })
  if (SELFTEST) await page.addInitScript(BREAK_RESIZE, { story: RESIZE.story })
  for (const m of MEMBERS) {
    if (ONLY && !m.key.includes(ONLY)) continue
    await runMember(m, 'E')
    await runMember(m, 'R')
    for (const e of enterCases(m)) await runEnter(m, e)
  }
  if (!ONLY || RESIZE.key.includes(ONLY)) {
    await runResize('N')
    await runResize('R')
  }
  for (const m of SHADOWS) {
    if (ONLY && !m.key.includes(ONLY)) continue
    if (SELFTEST) for (const broken of Object.keys(SHADOW_BREAKS)) await runShadow(m, { broken, rounds: 0 })
    else await runShadow(m)
  }
  if (SELFTEST && (!ONLY || STALLED.key.includes(ONLY))) {
    stall.retaken = await runShadow(STALLED, { broken: '停穩前空一段', rounds: 0, stalled: 1 })
    await runShadow(STALLED, { broken: '停穩前空一段', rounds: 0, stalled: 2, takes: 2, report: stall.unmeasured })
  }
} finally {
  await page?.close().catch(() => null)
  await browser.close().catch(() => null)
  await Promise.race([server.stop(), new Promise((r) => setTimeout(r, 3_000).unref?.())]).catch(() => null)
}

for (const r of results) console.log(`${r.通過 ? '✓' : '✗'} ${r.名}${r.細節 ? ' | ' + r.細節 : ''}`)
if (instrument.length) {
  for (const line of instrument) console.error(`✗ INSTRUMENT-FAIL ${line}`)
  console.error(`✗ 開合動畫${SELFTEST ? '(selftest)' : ''}:儀器失效 —— ${instrument.length} 處沒有量到(exit 2,不是產品裁決,也不算通過)`)
  process.exit(2)
}
const members = MEMBERS.filter((m) => !ONLY || m.key.includes(ONLY))
if (SELFTEST) {
  const missed = []
  for (const m of members) {
    const ids = ['E1', 'E2', 'R1', ...(m.chevron ? ['C1', 'R2'] : [])]
    for (const id of ids) {
      const r = results.find((x) => x.名.startsWith(`${id}[${m.key}]`))
      if (!r || r.通過) missed.push(`${id}[${m.key}]`)
    }
    // 每一種打開方式的 N1(與有箭頭的 C2)都要紅
    for (const id of ['N1', ...(m.chevron ? ['C2'] : [])]) {
      const want = enterCases(m).length
      const red = results.filter((x) => x.名.startsWith(`${id}[${m.key}`) && !x.通過).length
      if (red < want) missed.push(`${id}[${m.key}](${red}/${want} 紅)`)
    }
  }
  // 換寬:W1 / W1b / W2 兩個方向都要紅,W3 一筆要紅
  if (!ONLY || RESIZE.key.includes(ONLY)) {
    for (const [id, want] of [['W1', 2], ['W1b', 2], ['W2', 2], ['W3', 1]]) {
      const red = results.filter((x) => x.名.startsWith(`${id}[${RESIZE.key}]`) && !x.通過).length
      if (red < want) missed.push(`${id}[${RESIZE.key}](${red}/${want} 紅)`)
    }
  }
  // 陰影:同一刻換手 → P1 紅;空一段、兩邊都畫 → P2 紅
  for (const m of SHADOWS) {
    if (ONLY && !m.key.includes(ONLY)) continue
    for (const [broken, id] of [['同一刻換手', 'P1'], ['停穩前空一段', 'P2'], ['兩邊都畫', 'P2']]) {
      const r = results.find((x) => x.名.startsWith(`${id}[${m.key}・${broken}]`))
      if (!r || r.通過) missed.push(`${id}[${m.key}・${broken}]`)
    }
  }
  // 漏拍的算法只餵數字:動畫一前一後開始的順序是碰運氣的,跑瀏覽器不一定碰得到
  if (!ONLY || SHADOWS.some((m) => m.key.includes(ONLY))) {
    const every = (from, to) => Array.from({ length: Math.floor((to - from) / 16) + 1 }, (_, i) => from + i * 16)
    const enter = { start: 0, end: 150, leaving: false }, shadow = { start: -0.02, end: 299.98, leaving: false }, exit = { start: 60, end: 210, leaving: true }
    for (const [name, times, windows, blind] of [
      ['陰影那支早 0.02ms 開始,換手那一段沒有張', [...every(-32, 167), ...every(290, 400)], [shadow, enter], true],
      ['陰影那支晚 0.02ms 開始,換手那一段沒有張', [...every(-32, 167), ...every(290, 400)], [{ ...shadow, start: 0.02 }, enter], true],
      ['剛開就關,收起那一段沒有張', [...every(-32, 80), ...every(170, 260)], [shadow, enter, exit], true],
      ['沒拍到結束', every(-32, 200), [shadow, enter], true],
      ['沒看到動畫', every(-32, 400), [], true],
      ['每一段都拍到', every(-32, 400), [shadow, enter], false],
      ['剛開就關,每一段都拍到,打開那支沒跑完', every(-32, 230), [shadow, enter, exit], false],
    ]) if (blindFor(times, windows) > SHADOW_BLIND_MS !== blind) missed.push(`漏拍的算法[${name}]`)
  }
  // 卡住:只卡第一趟 → 真的重拍過、而且 P2 紅;每一趟都卡 → 報沒看到,不能有 P2 的判定
  if (!ONLY || STALLED.key.includes(ONLY)) {
    const p2 = (which) => results.find((x) => x.名.startsWith(`P2[${STALLED.key}・停穩前空一段・${which}卡住]`))
    if (!(stall.retaken > 0) || p2('第一趟')?.通過 !== false) missed.push(`P2[${STALLED.key}・停穩前空一段・第一趟卡住]`)
    if (p2('每一趟') || !stall.unmeasured.some((x) => x.includes('ms 沒看到'))) missed.push(`P2[${STALLED.key}・每一趟卡住] 沒有報沒量到`)
  }
  if (missed.length === 0) { console.log(`\n✓ selftest:舊形狀讓 ${members.length} 個成員的 E1 / E2 / R1 / N1(每種打開方式)全紅,有箭頭的成員 C1 / C2 / R2 也紅,換寬的 W1 / W1b / W2 / W3 也紅,陰影的 P1 / P2 也紅(卡住一趟會重拍、一直卡住會報沒量到),量具會紅`); process.exit(0) }
  console.log(`\n✗ selftest:${missed.join(', ')} 沒有紅 —— 那幾條量具沒在量它宣稱的東西,綠燈不能當證據`)
  process.exit(1)
}
const 失敗 = results.filter((r) => !r.通過)
if (失敗.length > 0) { console.log(`\n✗ ${失敗.length} 條不符`); process.exit(1) }
console.log(`\n✓ 開合動畫:${members.length} 個成員打開都播看得見的進場、關閉都播收起動畫,收起後的樣子由 CSS 撐住(收尾晚到 ${HANDOFF_DELAY_MS}ms 也 0 格長回來),減少動態下不播任何開合動畫、箭頭不轉,箭頭與它打開的東西同一個時長與曲線;開著的對話框換寬 ${RESIZE_SPEC.duration} ${RESIZE_SPEC.easing}、中心不動,打開那一下與減少動態下不過渡;陰影自己一層的 ${SHADOWS.filter((m) => !ONLY || m.key.includes(ONLY)).length} 種浮層,開合時每一張畫面都有陰影、只有一份`)
process.exit(0)
