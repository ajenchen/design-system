#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 2:頂部 「第 1 列 = ③ 第 2 條「一整塊」(bounded region:格子,或自己有完整外框的 table / card / panel)」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 2:頂部 「第 2 列 = ③ 第 6 條「自帶上下內距的清單」(unbounded region:自帶 py 的 list / nav stack → 0)」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 2:頂部 「第 3 列 = ③ 第 1 條預設(element:控件列、input / button / alert、文字)」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#總原則 「2. **一整塊貼邊 → 上下跟左右一樣 `loose`**(眼睛會比一整塊的四邊)。」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#總原則 「1. **預設** = `tight`」
 * @implements packages/design-system/src/components/Empty/empty.spec.md#垂直定位 「有任何一邊不是:是別的內容(例:上方的邀請欄)、是視窗邊緣(**視窗邊緣不算邊**)、或根本沒有邊(頁面區段)→ 這一塊算**無框** → **靠上**,上下各 2 × `--layout-space-bottom`。」
 * @implements packages/design-system/src/components/Empty/empty.spec.md#垂直定位 「自己寫的卡片照同一條規則手寫 —— 空狀態出現時卡片的底內距寫 0」
 * @gate-contract
 *   保證: layoutSpace.spec.md 規則 2「標頭 → 第一個東西」依第一個東西的角色決定距離 ——
 *         bounded region(有框的表格 / 卡 / 面板)= loose、unbounded region(自帶 py 的清單 / nav)= 0、element(標題 / 文字 / 欄位 / 按鈕 / 工具列)= tight。
 *         CASES = 全 DS 盤點(2026-11-10,c2fc683d 建置逐則掃 1079 則 story 的每個 chrome 標頭,另 grep 浮層 body / AppShellAside 的第一個子元素)
 *         出的「標頭底下由範例或元件給頂部內距」的每一處;
 *         md 與 lg 兩種密度各量一次。2026-11-13 補 AgentPanel 對話區三處(第一則是我方氣泡 / 代理文字、新對話空白頁)。
 *         2026-11-14 照 user 在 A5 成品頁的兩則留言改回(A70):第一則是我方氣泡 = 有底色、外框完整的塊 = bounded region → loose(留言 ①;
 *         規則 2 表第 1 列);第一則是代理文字 = element,但對話區只有一個上內距值 → 例外 loose(CASES 的 topException,【AI 推導 2026-11-14】);
 *         新對話空白頁 = 在可用範圍正中,不套規則 2 / 4 的上下距離(留言 ②;CASES 的 centered)。量法與本閘不同、另有閘守的(決策卡無分隔線標頭、
 *         Coachmark 媒體區、DataTable 巢狀篩選群組)、版面分區(FileViewer 工具列 → Viewport(檢視區)、Alert placement="fixed" 頁首橫條)、
 *         Sidebar 自己的 nav(清單的 py 在 SidebarGroup 包層上)不在 CASES,理由逐條見下方 NOT_COVERED。
 *   紅: 任一處「標頭底 → 第一個內容頂」與該角色的期望值差 > 0.5px → 指名 case / 密度 / 角色 / 數字並 exit 1;
 *       從 DOM 判出的角色 ≠ 盤點時登記的角色 → 紅(範例換了第一個東西,要重新照規則 2 推一次,不准默默沿用舊頂距)。
 *       登記 topException 的格(目前只有對話區「代理文字在前」一格):頂距期望值改用例外寫的 token,紅燈訊息附例外的理由;角色仍照登記比對。
 *       登記 centered 的格(新對話空白頁、對話框主體只有空狀態、2026-12-01 起兩種設定對話框的空狀態 —— 分頁裡 / 左導覽右欄,BL-151;
 *       這兩格另登記 minCenteredGap:上段 < 該值 = 主體沒撐滿,紅 —— 主體只有內容高時上下也相等,首跑分頁那一格就是這樣假綠):不比規則 2 的值,改比「標頭底 → 內容頂」與「內容底 → 下一塊頂」差 > 0.5px → 紅(不在可用範圍正中)。
 *       登記 unframed 的格(整頁 404 / 403 / 載入失敗):無框容器裡的狀態 = empty.spec.md「垂直定位」無框那一列「頂部對齊 + 上下 2 × bottom」——
 *       不比規則 2 的值,改比「標頭底 → 內容頂」= 2 × `--layout-space-bottom`(從同一處讀,隨密度;差 > 0.5px → 紅;讀不到 bottom → 儀器失效)。
 *       整頁 404 / 403(2026-11-26 加,當時登記 centered;2026-11-28 改 unframed:user 選研究頁的甲,原話逐字節錄「我覺得是照你建議的甲，因為原本ds就這樣定義」,
 *       取代第六輪決策卡 C22 選項 A(AI 撰寫、意見欄空白)的「狀態置中」;empty.spec.md「整頁狀態」第 4 點):另驗頁面上看得見的 h1 只有一個、在主內容區裡、
 *       字 = 狀態標題,主內容區裡看得到那顆動作鈕 —— 少了任一樣紅(CASES fullPage)。這幾則沒有本頁標頭,標頭 = 全域標頭,用 CASES body 指名主內容區。
 *       載入失敗(2026-12-24 加,user 選「帶圖示」那一張;同段第 5 點)另驗標題上方看得到圖示 —— 沒有就紅(CASES fullPage.icon)。
 *       量的當下第一個內容所在的捲動區沒有捲在最上面(捲回頂端後讀回的捲動位置不是 0)→ 儀器失效,那一格不再往下判 —— 不拿被捲走的距離指控產品(見量法)。
 *       空狀態上方是別的內容的格(BELOW_CONTENT_CASES,2026-12-09 加;empty.spec.md「垂直定位」判準:空狀態那一塊有一邊是別的內容 → 無框 → 靠上):
 *       上方那個內容的底 → 空狀態內容的頂、空狀態內容的底 → 空狀態外框的底,兩段都 = 2 × `--layout-space-bottom`(差 > 0.5px → 紅;在剩下的高度裡置中時訊息點名);
 *       上方找不到登記的那個內容 → 儀器失效。目前三格:分享對話框裡邀請欄下面的成員清單清空;對話 / 通知面板(自己寫的有框卡片)搜不到 ——
 *       這兩格登記 frame(BL-401,2026-12-10),另比「空狀態內容底 → 卡片框」= 2 × bottom(empty.spec.md「每一列怎麼做到」自己寫的有框卡片那一條:卡片底內距寫 0;
 *       修前實測 112 = 96 + 卡片內距 16)。量法、對照組見檔內「空狀態上方是別的內容」段。
 *       歷史紅燈(c2fc683d 建置實測):Sidebar「混合內容」資料夾 → 檔案表格、檔案 → 版本紀錄表格,第一個是有框的 DataTable
 *       (bounded),頂距卻是 tight(md 12 / lg 16)—— 抄旁邊 TableSection(第一個是區段標題 = element = tight)沒照角色重推。
 *       2026-11-11 起主區只有一張表格的頁不再放區段標題(app-shell.spec.md「Main 內塞什麼」,user 2026-11-11 留言):Sidebar Dashboard(2026-11-15 起叫 Due soon)/ 專案、
 *       AppShell InsightsView(2026-11-15 起叫 ActiveSprintView)、範本 DashboardPage 登記改為 bounded;拿修前 411fcc49 建置跑,這 4 處判出 element(h2)→ 與登記不符必紅。
 *   綠: 每一處都等於角色的期望值。純幾何,等元素本身出現、動畫跑完才量;重複跑恆等。
 *   量法: 靜態站開 story(globals density),必要時先點到該狀態(例:樹上點 README.md、展開 FileViewer 資訊面板),
 *         等該狀態的元素本身出現(waitForSelector,不睡固定時間)、`document.getAnimations()` 沒有跑動中的動畫(浮層開場縮放會把距離一起縮)
 *         才量 getBoundingClientRect(M32:量像素,不看 class)。
 *         量之前先把標頭之後那塊(含它自己)裡每一層捲動過的容器捲回頂端 —— 頂距是「捲在最上面時」的距離。對話區(agent-panel.tsx#AgentConversation)
 *         一進頁會自動捲到底,內容一比捲動區高,第一則訊息就被捲到標頭後面:2026-11-13 審查實測,把視窗高從本閘用的 900 換成 600,
 *         「第一則是我方氣泡」那格量到 −53 / −73 並指控產品「應 12 / 16」(900 時會綠,是因為那則範例的內容比捲動區矮)。捲完讀回第一個內容
 *         往上到那塊的每一層捲動位置,不是 0 → 儀器失效「… 沒有捲在最上面」,不拿那個距離判產品。這一步對盤點的每一格都做(不只對話區那兩格;
 *         其他格目前進頁都停在頂端,捲回頂端是空動作);姊妹閘量「頂」用同一步(pageKit.scrollBody / scrollOffset)。
 *         第一個內容 = 標頭之後的下一塊(同層下一個看得見的兄弟,沒有就往上找)裡所有「看得見的東西」中頂邊最高的那個
 *         (有框 / 底色 / 陰影、有自己的字、控件、或清單 / 表格語意;絕對定位的裝飾與捲軸不算)。頂邊:有框的東西、清單、控件量外框;
 *         只有字的包層量內容框(包層的上內距是間距不是內容)。角色判法(classifyFirst,純函式,selftest 逐列驗):
 *           · DataTable 外殼(`[data-data-table-outer]`)、或有框(≥ 3 邊框線 / 跟外層不同的底色 / 陰影)且不是單一欄位控件、不是控件 / 縮圖
 *             (按鈕 / 連結 / 勾選 / 進度條 / role=img)、不是 Alert → bounded。有完整外框就是 bounded,不看寬(例:寬最多 85% 的我方訊息氣泡)——
 *             layoutSpace.spec.md「region 子分類」表 bounded =「有視覺邊界:底色 / 邊框」、規則 2 表 bounded → loose;理由見 user 2026-11-14 在 A5 成品頁的
 *             留言 ①(第一個元素有完整的形狀邊界,上與左右才會對稱;逐字住 layoutSpace.spec.md「元件角色」那段的例子)。
 *             【更正 2026-11-14】2026-11-13(A5)在這裡加過一支「有框但外框沒撐滿容器內容寬 → element」,把有底色的我方氣泡判成 element、
 *             頂距因此改成 tight;user 在 A5 成品頁的留言 ① 說原本比較美觀(陳述)、問理由是否成立(問句),AI 評估同意、改回 16 / 24,那一支連同量寬的 pageKit.fillsWidth / structuralInset 一起拿掉;
 *           · role = list / listbox / menu / tree / navigation 或 ul / ol / nav、沒有框、而且自帶上內距(第一列不貼清單頂)→ unbounded;
 *           · 其他(標題、文字、欄位、按鈕、工具列、沒自帶 py 的純文字清單)→ element。
 *         期望值的 loose / tight 從第一個內容的外層 computed `--layout-space-*` 讀(部分浮層刻意鎖 md,照它自己讀到的算);
 *         另要求頁面根(#storybook-root)的 loose md ≠ lg —— 兩密度讀到同值 = 密度沒套上 = 儀器失效(不讀成通過)。
 *         只看得到外框的東西才算:沒框的按鈕 / 連結往裡找圖示或字(負邊距撐出列外的透明按鈕框不是看得見的內容)。
 *         置中的格(CASES `centered: true`,例:新對話空白頁的空狀態在撐滿的包層裡垂直置中):不套規則 2 / 4 的上下距離,量的是
 *         「在可用範圍正中」本身 —— 標頭底 → 第一個內容頂(gap)與最後一個內容底 → 標頭那一塊之後的下一塊頂(after,例:輸入框頂)兩段相等(差 ≤ 0.5px)。
 *         依據:user 2026-11-14 在 A5 成品頁的留言 ②(垂直置中的狀態不是從上往下排到底的內容,不需要表示「內容結束了」的 bottom;
 *         empty.spec.md「垂直定位」有框 → 垂直置中);layoutSpace.spec.md 規則 2「適用範圍與量法三點」(3)。
 *         【更正 2026-11-14】2026-11-13(A5)這裡量的是包層的結構上內距 = tight、底由姊妹閘期望 48,把空狀態往上推了 18 / 16px;留言 ② 問垂直置中的狀態為何還要 bottom(問句),AI 評估同意,改量置中本身。
 *         `--selftest`:(a) 判定表 —— 表格外層改 tight 必紅、標題在前卻用 loose 必紅、清單不貼標頭必紅、角色與盤點不符必紅、
 *         對話區「我方氣泡在前」頂距是 tight(A5 建置 da15b933 實測 12 / 16)必紅、氣泡被判成 element(A5 的角色判法)必紅、
 *         「代理文字在前」(例外 loose)頂距是 tight 必紅且訊息附例外理由、例外只准登記一格且要寫理由、
 *         空白頁不在可用範圍正中(A5 建置以本閘視窗 1280×900 實測 標頭底 → 空狀態頂 308.5 / 300.5、空狀態底 → 輸入框頂 344.5 / 332.5)必紅、
 *         沒量到 / 距離 NaN / 置中的下一段量不到 / 密度沒套上 / 沒捲在最上面 / 沒讀到捲動位置判儀器失效、修後形狀必綠;(b) classifyFirst 逐列;
 *         整頁 404 / 403 每格 × 兩密度:修後(頂距 = 2 × bottom = 96)綠、置中(2026-11-26 的形狀:beta.152 線上實量 1440×900 頂距 375)紅、
 *         貼頂沒給內距(0)紅、第二個 h1 / 沒有 h1 / h1 不在主內容區 / 字不對紅、拿掉動作紅、載入失敗拿掉圖示紅、h1 / 動作 / 圖示沒量到與 bottom 讀不到判儀器失效;
 *         (d) 整頁狀態對照(真建置、真瀏覽器;(c) 之後跑):整頁 404 / 403 / 載入失敗三格 @md,先量現況 → 綠;同一頁注入一行 CSS 把包層改回置中(撐滿高、
 *         justify-content: center、上下內距 0 = 2026-11-26 的寫法)→ 紅「無框」;把 h1 換成 div → 紅「唯一的 h1」;藏起動作鈕 → 紅「一定附動作」;載入失敗藏起圖示 → 紅「要有圖示」(每一步量完還原,證明量具看得到這幾件事)。
 *         (c) 對話溢出對照(真建置、真瀏覽器;(a)(b) 先過才跑;沒有建置 / 起不了瀏覽器照共用政策印缺前置 / 略過標記):對話區兩格 × 兩密度,
 *         把視窗高縮到對話內容真的比捲動區高(從 300 往下試,量到捲得動才算數;都造不出溢出 = 對照組不成立 = selftest 失敗 —— 不靠範例現在剛好多長),
 *         同一頁量兩次:不先捲(把對話捲到底,= 進頁自動捲到底的那個狀態)→ 必須判成儀器失效「對話沒有捲在最上面」而且沒有任何一行指控產品;
 *         先捲到頂 → 讀回捲動位置 0、距離 = 該格的期望值(wantGap:我方氣泡在前 = loose、代理文字在前 = 例外 loose)、綠。
 *         `--static=<dir>` 指定建置(例:拿 c2fc683d 建置證明 Sidebar 那兩處會紅);指定時不跑新鮮度守衛。
 *   姊妹閘: header-content-sides-invariant.mjs 量同一份 CASES 的左 / 右 / 底(規則 1 / 6 / 4);盤點(CASES / NOT_COVERED)、導航(openCase)、
 *         頁面端量具(pageKit)、角色判法(classifyFirst)只住本檔,兩支 import 同一份。新增一處 = 本檔 CASES + 姊妹閘 SIDES(它的 selftest 驗一一對應)。
 *         pageKit 另有一個使用者:agent-decision-card-validation-invariant.mjs 的 G2(2026-11-13)import 本檔的 installPageKit,用 collectThings / bottomOf
 *         找決策卡標題列裡最低的那個內容 —— 改「看得見的東西」的判法時,那支的 --selftest 也要跑。
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = path.resolve(staticArg ? staticArg.slice('--static='.length) : path.join(REPO, 'storybook-static'))
const TOL = 0.5
const DENSITIES = ['md', 'lg']
const C = 'design-system-components-'
const DS = 'packages/design-system/src/'
const SURFACE_HEADER = '[data-slot="surface-header"]'
const AGENT_PANEL_HEADER = '[data-agent-panel-mode] header'

/**
 * 盤點出的每一處。header = 標頭選擇器(+ headerText:標頭文字須包含;+ nth);waitFor = 這個狀態的內容本身;
 * steps = 量之前要點到的狀態(click = 樹列 / 按鈕的可見文字,或 clickSelector),點完等 waitFor 那個元素出現;
 * role = 盤點時照規則 2 判的角色;src = 給頂部內距的那一行(repo 相對路徑,也是新鮮度守衛的來源清單)。
 * centered = 內容在撐滿的容器裡垂直置中的格:不比規則 2 的值,改驗「標頭底 → 內容頂」=「內容底 → 下一塊頂」(在可用範圍正中;量法見檔頭);
 *   nextBlock = 那個「下一塊」在訊息裡的稱呼(例:輸入框)。availableEnd = 'body':那一塊之後沒有下一塊(例:主內容區),可用範圍到那一塊的內容框底 ——
 *   「內容底 → 下一塊頂」改量「內容底 → 那一塊底」。
 * unframed = 無框容器裡的狀態(empty.spec.md「垂直定位」無框 → 頂部對齊 + 上下 2 × bottom;目前:整頁 404 / 403、看板分頁內容、右側面板、沒有底部列的側滑面板只有空狀態):不比規則 2 的值,
 *   改驗「標頭底 → 內容頂」= 2 × `--layout-space-bottom`(從第一個內容的外層讀,同 loose / tight);底由姊妹閘比(bottomWant 的 unframed)。
 * framed = 有框、高度跟著內容的容器裡只有空狀態(empty.spec.md「垂直定位」判準第 1 條:上下各 bottom;2026-12-12 user「照你建議」;目前:height="hug" 的對話框):
 *   不比規則 2 的值,改驗「標頭底 → 內容頂」= `--layout-space-bottom`;底由 layout-body-edges 與姊妹閘比(modal → 撐滿 → bottom)。
 * body = 標頭之後那一塊的選擇器(沒寫 = pageKit.findBody 找同層下一個看得見的兄弟)。只給「標頭的下一塊不是內容區」的格(整頁狀態:全域標頭的下一塊是 Menu + 主內容欄整列)。
 * fullPage = { heading, action, icon? }:整頁 404 / 403 / 載入失敗(empty.spec.md「整頁狀態」)—— 頁面上看得見的 h1 只能有一個、在那一塊裡、字 = heading;
 *   那一塊裡要看得到字 = action 的按鈕 / 連結;icon: true = 標題上方要看得到圖示。少了任一樣 → 紅(產品,不是儀器失效);沒量到 → 儀器失效。
 * topException = { want: 'loose' | 'tight', why }:頂距不照角色查規則 2 表、改用這個 token 的格(理由寫在 why,紅燈訊息會印出來);角色仍照 role 比對。
 *   只准登記真的「容器只有一個值、不知道第一個是誰」的格(目前只有對話區「代理文字在前」一格,selftest 鎖數量)。
 * scroller = 第一個內容所在的捲動區在訊息裡怎麼稱呼(沒捲在最上面時點名用;沒寫 = 「第一個內容所在的捲動區」)。寫了這一欄的格 = 進頁會自己捲動的格
 * (目前只有對話區兩格:一進頁自動捲到底),--selftest (c) 拿它們造溢出做對照;量之前捲回頂端、捲完讀回這一步每一格都做,不看這一欄。
 * tableName =主區只有一張表、不放區段標題的那幾處:表格的讀屏名稱(aria-label)必須是這個字串 —— 看得見的標題拿掉後,名字只剩這裡
 * (Sidebar 那幾處另有 sidebar-main-follows-selection 比對;AppShell Active sprint(原 Insights)與範本原本沒有任何閘守,2026-11-11 r3 審查補)。
 * headerText 跟著側欄字走(sidebar.spec.md「選中項的字 = 那一頁標頭的字」;兩邊同字由 sidebar-label-matches-header-invariant.mjs 守)。
 * src 寫「檔名#宣告」優先於「檔名:行號」(owner-claims C6(c) 驗宣告存在;行號在被引用檔上方加一行就過期 —— 2026-11-11 Sidebar 的 MainTable
 * 那一行在同一串 commit 裡從第 250 行被推到第 260 行,C6(b) 紅;改成宣告名後不再跟行數走)。
 */
/** CASES.src → 檔案路徑(去掉 `:行號` 或 `#宣告`),新鮮度守衛用;姊妹閘 import 同一支 */
export const srcFile = (c) => c.src.replace(/(?::\d+|#[\w$-]+)$/, '')
export const CASES = [
  // ── 範例自己給的頂部內距(consumer 組裝)
  // 主區只有一張表格的頁(app-shell.spec.md「Main 內塞什麼」:不在主區重複放標題與說明,2026-11-11 起)—— 第一個內容 = 有框的 DataTable = bounded;
  // 主區若又放回區段標題,DOM 判出的角色變 element → 與登記的 bounded 不符 → 紅
  { id: 'sidebar-mixed-folder', story: `${C}sidebar-展示--mixed-content`, header: 'main > header', waitFor: '[aria-label="frontend 裡的檔案"]', role: 'bounded', src: `${DS}components/Sidebar/sidebar.stories.tsx#MainTable`, label: 'Sidebar 混合內容 資料夾 frontend → 檔案表格(MainTable)' },
  { id: 'sidebar-mixed-file', story: `${C}sidebar-展示--mixed-content`, header: 'main > header', waitFor: '[aria-label="frontend 裡的檔案"]', steps: [{ click: 'README.md', waitFor: '[aria-label="README.md 的版本紀錄"]' }], role: 'bounded', src: `${DS}components/Sidebar/sidebar.stories.tsx#MainTable`, label: 'Sidebar 混合內容 檔案 README.md → 版本紀錄表格(MainTable)' },
  { id: 'sidebar-mixed-ios', story: `${C}sidebar-展示--mixed-content`, header: 'main > header', waitFor: '[aria-label="frontend 裡的檔案"]', steps: [{ click: 'Mobile App', waitFor: '[aria-label="Mobile App 裡的檔案"]' }, { press: 'ArrowRight', waitFor: '#storybook-root [role="treegrid"] [role="row"][aria-level="2"]:has-text("iOS")' }, { click: 'iOS', waitFor: '[aria-label="iOS 裡的檔案"]' }], role: 'bounded', src: `${DS}components/Sidebar/sidebar.stories.tsx#MainTable`, label: 'Sidebar 混合內容 資料夾 Mobile App → iOS → 檔案表格(MainTable;user 2026-11-11 在這張圖留言「你要確保這個table有按照layout space的設計原則排版吧？」)' },
  { id: 'sidebar-dashboard-table', story: `${C}sidebar-展示--icon-collapse`, header: 'main > header', waitFor: 'main [role="table"]', tableName: '今日待處理議題', role: 'bounded', src: `${DS}components/Sidebar/sidebar.stories.tsx#MainTable`, label: 'Sidebar 完整佈局 Due soon → 今日待處理議題表格(MainTable)' },
  { id: 'sidebar-project-table', story: `${C}sidebar-展示--group-action`, header: 'main > header', waitFor: 'main [role="table"]', tableName: '進行中的議題', role: 'bounded', src: `${DS}components/Sidebar/sidebar.stories.tsx#MainTable`, label: 'Sidebar 群組動作 專案 → 進行中的議題表格(MainTable)' },
  { id: 'appshell-active-sprint', story: `${C}appshell-設計規格--shell-snapshot`, header: 'header', headerText: 'Active sprint', waitFor: '#app-shell-main [role="table"]', tableName: 'Sprint 42 還沒完成的議題', role: 'bounded', src: `${DS}components/AppShell/_demo-helpers.tsx#ActiveSprintView`, label: 'AppShell 整頁外框(只供量測) Main → ActiveSprintView 表格' },
  { id: 'appshell-aside-issue', story: `${C}appshell-設計規格--shell-snapshot`, header: 'header', headerText: 'ENG-1042', waitFor: 'dl', role: 'element', src: `${DS}components/AppShell/_demo-helpers.tsx#IssueDetail`, label: 'AppShell 整頁外框(只供量測) Right panel 議題詳情(主區表格的 ENG-1042)→ 標題列' },
  { id: 'appshell-readout', story: `${C}appshell-設計規格--state-behavior`, header: 'header', headerText: 'Sprint 42 議題', waitFor: '[data-readout="menu"]', role: 'element', src: `${DS}components/AppShell/app-shell.anatomy.stories.tsx#LayoutReadout`, label: 'AppShell 狀態行為 Main → 讀數 DescriptionList(LayoutReadout)' },
  { id: 'appshell-rule-aside', story: `${C}appshell-設計規格--state-behavior`, header: 'header', headerText: 'ENG-1042', waitFor: '[data-readout="menu"]', role: 'element', src: `${DS}components/AppShell/app-shell.anatomy.stories.tsx#LayoutRuleDemo`, label: 'AppShell 狀態行為 Right panel → 一段文字(LayoutRuleDemo 的 aside)' },
  { id: 'appshell-inbox-toolbar', story: `${C}appshell-展示--primary-sidebar`, header: 'header', headerText: 'Inbox', waitFor: '#app-shell-main [role="table"]', role: 'element', src: `${DS}stories-helpers/scene/data-toolbar.tsx#DataToolbar`, label: 'AppShell 主側欄 Inbox → 工具列(搜尋 / 篩選)' },
  { id: 'appshell-inbox-tabs-toolbar', story: `${C}appshell-展示--primary-sidebar-with-tabs`, header: 'header', headerText: 'Inbox', waitFor: '#app-shell-main [role="table"]', role: 'element', src: `${DS}stories-helpers/scene/data-toolbar.tsx#DataToolbar`, label: 'AppShell 主側欄 + 分頁 Inbox → 分頁內容的工具列' },
  { id: 'appshell-issue-detail', story: `${C}appshell-展示--primary-sidebar`, header: 'header', headerText: 'ENG-1042', waitFor: '#app-shell-main [role="table"]', role: 'element', src: `${DS}components/AppShell/_demo-helpers.tsx#IssueDetail`, label: 'AppShell 主側欄 Right panel 議題詳情 → 標題列' },
  { id: 'template-dashboard', story: 'apps-template-appshell-dashboard--default', header: 'header', headerText: '待出貨訂單', waitFor: 'main [role="table"]', tableName: '今日待處理訂單', role: 'bounded', src: 'apps/template/src/App.tsx#DashboardPage', label: '範本 DashboardPage(待出貨訂單)→ 今日待處理訂單表格(ds-canonical/templates/dashboard-app.tsx 同一份)' },
  { id: 'template-primary-header-dashboard', story: 'apps-template-appshell-primary-header--default', header: 'header', headerText: '待出貨訂單', waitFor: 'main [role="table"]', tableName: '今日待處理訂單', role: 'bounded', src: 'apps/template/src/PrimaryHeaderApp.tsx#DashboardPage', label: '範本第二種版面 primary-header 的 DashboardPage(待出貨訂單;頁首在全站列下方)→ 今日待處理訂單表格(BL-584)' },
  { id: 'agentpanel-task-list', story: `${C}agentpanel-展示--url-registry-demo`, header: 'header', headerText: '結帳流程改版', waitFor: '#demo-stage-main [role="table"]', role: 'element', src: `${DS}stories-helpers/scene/data-toolbar.tsx#DataToolbar`, label: 'AgentPanel 有網址的頁 任務清單 → 分頁內容的工具列' },
  { id: 'header-single-row', story: 'design-system-patterns-header-anatomy--single-row', header: 'header', waitFor: 'header + div p', role: 'element', src: `${DS}patterns/header-canonical/header-canonical.stories.tsx#SingleRow`, label: 'Header 單列 → 一行說明' },
  { id: 'header-with-tabs', story: 'design-system-patterns-header-anatomy--with-tabs', header: 'header', waitFor: '[role="tabpanel"] p', role: 'element', src: `${DS}patterns/header-canonical/header-canonical.stories.tsx#WithTabs`, label: 'Header 帶分頁 → 概覽兩行(TabsContent 內建 mt-tight)' },
  // ── 元件自己給的頂部內距(DialogBody / SheetBody / SurfaceBody / FileViewer 資訊面板 / Popover 清單即區域)
  { id: 'fileviewer-info-panel', story: `${C}fileviewer-展示--open-snapshot`, header: 'aside header', waitFor: 'button[aria-label="展開詳細資訊面板"]', steps: [{ clickSelector: 'button[aria-label="展開詳細資訊面板"]', waitFor: 'aside textarea' }], role: 'element', src: `${DS}components/FileViewer/file-viewer.tsx#InfoPanel`, label: 'FileViewer 資訊面板 → 說明欄位(規格範例 3)' },
  { id: 'dialog-body', story: `${C}dialog-展示--open-snapshot`, header: SURFACE_HEADER, waitFor: '[role="dialog"] p', role: 'element', src: `${DS}components/Dialog/dialog.tsx#DialogBody`, label: 'Dialog → 內文第一段' },
  // 主體只有空狀態(2026-11-27,產品 canary 回報 H10;empty.spec.md「垂直定位」有框 → 垂直置中):DialogBody 內層撐滿可視高(ScrollArea fillY + min-h-full),
  // 只放一個 Empty 時由 layoutSpace.css 置中、上下同值 → 標頭底 → 空狀態頂 = 空狀態底 → 頁尾頂(= Empty 中心在主體可視區正中)。讀者 story 按了才開(D2 甲),steps 點觸發鈕。
  // 角色登記 bounded:第一個看得見的東西是 Empty 的圖示圈(Avatar 48 中性底色 = 跟外層不同的底色 → classifyFirst 判 bounded;2026-11-27 首跑實量);置中的格不比規則 2 的值,只比上下相等
  { id: 'dialog-empty-centered', story: `${C}dialog-展示--empty-body`, header: SURFACE_HEADER, waitFor: '#storybook-root button', steps: [{ click: '開啟分享連結 WM-208', waitFor: '[role="dialog"] [data-empty]' }], role: 'bounded', centered: true, nextBlock: '頁尾', src: `${DS}components/Dialog/dialog.stories.tsx#TaskNotFoundDialog`, label: 'Dialog 主體只有空狀態 → Empty(在主體可視區正中:標頭底 → 空狀態頂 = 空狀態底 → 頁尾頂)' },
  // 空狀態在兩種設定對話框裡(2026-12-01 BL-151,同一條「有框 → 置中」):① 標頭內含分頁的某一頁只有 Empty —— 撐滿層裡唯一看得見的是分頁面板
  // (其他頁是 Radix 畫的 hidden 空 div),layoutSpace.css 認這個形狀;② 左導覽右欄只有 Empty —— 右欄 ScrollArea fillY + 內層 min-h-full。
  // 兩則都是 test-only 夾具(defaultOpen);① 沒有頁尾(dialog.spec.md「Footer 按鈕」)→ 量到主體底,② 的標頭 = 右欄的欄內標頭(DialogPaneHeader,字 = 分類名「通知」)、右欄之後沒有下一塊 → 量到右欄底
  // minCenteredGap:主體只有內容高時「上下相等」也成立(上下都只剩容器內距 12 / 16)—— 2026-12-01 首跑分頁那一格就是這樣假綠(<Tabs> 那一層沒撐滿、
  // 頁尾浮在中間)。兩格都在 1280×900 開 fill 高度的對話框,撐滿時上下各 ≥ 260,這裡要求 ≥ 100 才算「主體撐滿、空狀態在正中」
  { id: 'dialog-tab-empty-centered', story: `${C}dialog-展示--empty-tab-panel`, header: SURFACE_HEADER, waitFor: '[role="dialog"] [role="tabpanel"] [data-empty]', role: 'bounded', centered: true, minCenteredGap: 100, availableEnd: 'body', nextBlock: '主體底', src: `${DS}components/Dialog/dialog.stories.tsx#EmptyTabPanel`, label: 'Dialog 標頭內含分頁、這一頁只有空狀態 → Empty(在主體可視區正中:標頭底 → 空狀態頂 = 空狀態底 → 主體底)' },
  { id: 'dialog-column-empty-centered', story: `${C}dialog-展示--empty-settings-column`, header: SURFACE_HEADER, headerText: '通知', waitFor: '[role="dialog"] [data-empty]', role: 'bounded', centered: true, minCenteredGap: 100, availableEnd: 'body', nextBlock: '右欄底', src: `${DS}components/Dialog/dialog.stories.tsx#EmptySettingsColumnDialog`, label: 'Dialog 左導覽 + 右內容、右欄只有空狀態 → Empty(在右欄可視區正中:欄內標頭底 → 空狀態頂 = 空狀態底 → 右欄底)' },
  // 跟著內容高的對話框(height="hug")主體只有空狀態(2026-12-12 BL-392;empty.spec.md「垂直定位」判準第 1 條,user「照你建議」:有框、高度跟著內容 → 上下各 bottom):
  // 標頭底 → 空狀態頂 = bottom(framed;底由 layout-body-edges 量)。修前跟撐滿的對話框同一條置中規則、主體上下各 tight(12 / 16)。test-only 夾具(defaultOpen);
  // 對照組在 --selftest (d):拿掉 DialogContent 的 data-dialog-height(= 修前認不出跟著內容)→ 紅
  { id: 'dialog-hug-empty', story: `${C}dialog-展示--empty-body-hug`, header: SURFACE_HEADER, waitFor: '[role="dialog"] [data-empty]', role: 'bounded', framed: true, src: `${DS}components/Dialog/dialog.stories.tsx#EmptyBodyHug`, label: 'Dialog height="hug" 主體只有空狀態 → Empty(標頭底 → 空狀態頂 = bottom,上下各 bottom)' },
  { id: 'sheet-body', story: `${C}sheet-展示--open-snapshot`, header: SURFACE_HEADER, waitFor: '[role="dialog"] label', role: 'element', src: `${DS}components/Sheet/sheet.tsx#SheetBody`, label: 'Sheet → 第一個欄位' },
  { id: 'surface-body', story: 'design-system-internal-patterns-overlay-surface--three-part-structure', header: SURFACE_HEADER, waitFor: '[data-slot="surface-body"] p', role: 'element', src: `${DS}patterns/overlay-surface/overlay-surface.tsx#SurfaceBody`, label: 'SurfaceHeader / Body / Footer 三段 → 內文第一段' },
  { id: 'header-anatomy-surface', story: 'design-system-patterns-header-anatomy--overview', header: SURFACE_HEADER, waitFor: '#storybook-root button', steps: [{ click: '編輯專案', waitFor: '[role="dialog"] label' }], role: 'element', src: `${DS}components/Dialog/dialog.tsx#DialogBody`, label: 'Header 元件總覽的對話框(編輯專案)→ 第一個欄位' },
  // 2026-11-28:檢視器的「依類型篩選」改成 Command 勾選清單(overlay-surface.spec.md「預設:浮層的 body 是一份可選清單 → 走選單列」)→ 第一個是自帶 py 的清單
  // 2026-11-29:檢視器與展示「開啟狀態」改用同一份「依狀態篩選」(stories-helpers/scene/status-filter-popover.tsx),src 跟著指過去
  { id: 'popover-inspector', story: `${C}popover-設計規格--inspector`, header: SURFACE_HEADER, waitFor: '[data-slot="surface-body"] [role="option"]', role: 'unbounded', src: `${DS}stories-helpers/scene/status-filter-popover.tsx#StatusFilterPopover`, label: 'Popover 檢視器 → 選項清單(body 撤內距、清單自帶 py)' },
  { id: 'datatable-filter-panel', story: `${C}datatable-展示--filter-panel-empty`, header: SURFACE_HEADER, waitFor: '[data-slot="surface-body"] button', role: 'element', src: `${DS}components/DataTable/data-table-filter-panel.tsx#DataTableFilterPanelInner`, label: 'DataTable 篩選面板 → 第一列條件' },
  { id: 'fileitem-upload-manager', story: `${C}fileitem-展示--upload-manager-surface`, header: SURFACE_HEADER, waitFor: '[data-slot="surface-body"] img', role: 'element', src: `${DS}patterns/overlay-surface/overlay-surface.tsx#SurfaceBody`, label: 'FileItem 上傳管理面板 → 第一個檔案列' },
  { id: 'popover-list-region', story: `${C}popover-展示--open-snapshot`, header: SURFACE_HEADER, waitFor: '[role="listbox"]', role: 'unbounded', src: `${DS}stories-helpers/scene/status-filter-popover.tsx#StatusFilterPopover`, label: 'Popover 清單即區域 → 選項清單(body 撤內距、清單自帶 py)' },
  // ── AgentPanel 對話區(2026-11-13 A5 加;2026-11-14 A70 照 user 在 A5 成品頁的兩則留言改回)
  // 對話區 = 標頭底下的 body(底已是 48 = 規則 4 第 1 列)。上內距只有一個值(agent-panel.tsx#AgentConversation),容器不知道第一則是誰:
  //   · 第一則是我方氣泡 = 有底色、外框完整的塊 = bounded region → loose(規則 2 表第 1 列;user 2026-11-14 在 A5 成品頁的留言 ①)
  //   · 第一則是代理文字(沒有底色)照角色是 element,但同一個上內距 → 例外 loose(topException;layoutSpace.spec.md 規則 2「適用範圍與量法三點」(1),【AI 推導 2026-11-14】)
  //   【更正 2026-11-14】2026-11-13(A5)兩格都登記 element、期望 tight,是 A5 把氣泡判成 element 的結果;user 留言 ① 說原本比較美觀(陳述)、問理由是否成立(問句),AI 評估同意、改回 16 / 24。
  // 不用「任務助理」那則:代理標誌的動畫不會停,openCase 等動畫跑完會 10 秒逾時。
  // 對話區一進頁會自動捲到底(agent-panel.tsx#AgentConversation):內容比捲動區高時第一則訊息被捲到標頭後面 → 量之前捲回頂端、捲完讀回(檔頭量法;scroller 見上方欄位說明)。
  { id: 'agentpanel-chat-user-first', story: `${C}agentpanel-展示--multiple-replies`, header: AGENT_PANEL_HEADER, waitFor: '[role="log"] > *', role: 'bounded', scroller: '對話', src: `${DS}components/AgentPanel/agent-panel.tsx#AgentConversation`, label: 'AgentPanel 對話區 → 第一則是我方氣泡(有底色、外框完整 = bounded region → loose;user 2026-11-14 在 A5 成品頁的留言 ①)' },
  { id: 'agentpanel-chat-agent-first', story: `${C}agentpanel-展示--decision-summary-in-flow`, header: AGENT_PANEL_HEADER, waitFor: '[role="log"] > *', role: 'element', topException: { want: 'loose', why: '對話區只有一個上內距值(agent-panel.tsx#AgentConversation),容器不知道第一則是誰 —— 第一則是我方氣泡時照規則 2 表 = loose,代理先開口也是同一個值(layoutSpace.spec.md 規則 2「適用範圍與量法三點」(1)「容器只有一個上內距、標頭底下第一個東西隨內容換的」【AI 推導 2026-11-14】)' }, scroller: '對話', src: `${DS}components/AgentPanel/agent-panel.tsx#AgentConversation`, label: 'AgentPanel 對話區 → 第一則是代理文字(element;例外:頂 = 對話區唯一的上內距 loose)' },
  // 新對話空白頁:空狀態在撐滿的包層裡垂直置中 → 不套規則 2 / 4 的上下,驗「在可用範圍正中」(centered,量法見檔頭;user 2026-11-14 在 A5 成品頁的留言 ②);
  // 等的是包層裡的招喚態標誌本身(不認文案)
  // 整頁 404 / 403(2026-11-26 建;2026-11-28 位置改成貼上方:user 選研究頁的甲,取代第六輪決策卡 C22 選項 A 的「狀態置中」;empty.spec.md「整頁狀態」第 4 點):
  // 主內容區沒有外框 → unframed(頂部對齊、全域標頭底 → 標題頂 = 2 × bottom)。這兩則沒有本頁標頭(empty.spec.md「整頁狀態」【AI 推導】),標頭 = 全域標頭;
  // 全域標頭的下一塊是整列(Menu + 主內容欄),所以用 body 指名主內容區。fullPage:頁面唯一的 h1 = 狀態標題、在主內容區裡;主內容區裡有這顆動作鈕。
  { id: 'appshell-full-page-404', story: `${C}appshell-展示--full-page-not-found`, header: 'header', headerText: 'Acme Inc', body: '#app-shell-main', waitFor: '#app-shell-main h1', role: 'element', unframed: true, fullPage: { heading: '找不到這個專案', action: '回到 Dashboard' }, src: `${DS}components/AppShell/app-shell.stories.tsx#FullPageState`, label: 'AppShell 整頁 404 → 狀態(無框、貼上方:全域標頭底 → 標題頂 = 2 × bottom;唯一的 h1 = 狀態標題;有「回到 Dashboard」)' },
  { id: 'appshell-full-page-403', story: `${C}appshell-展示--full-page-no-access`, header: 'header', headerText: 'Acme Inc', body: '#app-shell-main', waitFor: '#app-shell-main h1', role: 'element', unframed: true, fullPage: { heading: '你沒有這個專案的存取權限', action: '申請存取' }, src: `${DS}components/AppShell/app-shell.stories.tsx#FullPageState`, label: 'AppShell 整頁 403 → 狀態(無框、貼上方:全域標頭底 → 標題頂 = 2 × bottom;唯一的 h1 = 狀態標題;有「申請存取」)' },
  // 載入失敗(2026-12-24 user 選「帶圖示」那一張):第一個東西是圖示的圓圈(有底色 = bounded),量的是 全域標頭底 → 圓圈頂;位置規則同上兩格
  { id: 'appshell-full-page-500', story: `${C}appshell-展示--full-page-load-failed`, header: 'header', headerText: 'Acme Inc', body: '#app-shell-main', waitFor: '#app-shell-main h1', role: 'bounded', unframed: true, fullPage: { heading: '這一頁載入不出來', action: '重新載入', icon: true }, src: `${DS}components/AppShell/app-shell.stories.tsx#FullPageState`, label: 'AppShell 整頁載入失敗 → 狀態(無框、貼上方:全域標頭底 → 圖示頂 = 2 × bottom;唯一的 h1 = 狀態標題;有圖示與「重新載入」)' },
  // DS 容器只放一個 Empty、不傳 placement → DS 自動擺(2026-12-12 BL-392;layoutSpace.css「其他 DS 容器」,empty.spec.md「垂直定位」)。上面 404 / 403 兩格
  // 同日起也是測自動擺(FullPageState 不再傳 placement)。看板的分頁內容 = 無框 → 貼上方(分頁列底 → 空狀態頂 = 2 × bottom);右側面板主體 = 下緣是視窗底、
  // 不算邊 → 無框 → 也貼上方(面板標頭底 → 空狀態頂 = 2 × bottom;BL-392 第一版登記 centered,2026-12-12 同日依 user 方向「基本上是甲的方向」改,
  // empty.spec.md「垂直定位」判準第 2 條)。兩格第一個看得見的都是 Empty 的圖示圈 → bounded(同 dialog-empty-centered)。對照組在 --selftest (d)
  { id: 'appshell-board-tab-empty', story: `${C}appshell-展示--board-view-by-status`, header: 'header', headerText: 'Mobile App v2', body: '#app-shell-main', waitFor: '#app-shell-main [role="tabpanel"]', steps: [{ click: 'List', waitFor: '#app-shell-main [role="tabpanel"] [data-empty]' }], role: 'bounded', unframed: true, src: `${DS}components/AppShell/app-shell.stories.tsx#BoardPageNote`, label: 'AppShell 看板 List 分頁只有空狀態 → Empty(無框、貼上方:分頁列底 → 空狀態頂 = 2 × bottom,DS 自動擺)' },
  { id: 'appshell-aside-empty-top', story: `${C}appshell-展示--aside-nothing-selected`, header: 'header', headerText: '詳情', waitFor: '[data-app-shell-aside-body] [data-empty]', role: 'bounded', unframed: true, src: `${DS}components/AppShell/_demo-helpers.tsx#IssueDetail`, label: 'AppShell 右側面板還沒選議題 → Empty(無框:下緣是視窗底;貼上方:面板標頭底 → 空狀態頂 = 2 × bottom,DS 自動擺)' },
  // 右側面板有底部區(AppShellAside footer,BL-147)、主體只有空狀態(2026-12-12 規格核對必修):上緣是標頭、下緣是底部區的上框線 → 上下兩邊都是畫出來的邊 →
  // 置中(empty.spec.md「垂直定位」判準第 2 條;同 sheet-empty-with-footer,面板高 = 視窗高 → minCenteredGap)。修前(9a6a1c84)右側面板一律靠上。
  // test-only 夾具;對照組在 --selftest (d):拿掉底部區標記(data-app-shell-aside-footer)→ 紅
  { id: 'appshell-aside-empty-with-footer', story: `${C}appshell-展示--aside-empty-with-footer`, header: 'header', headerText: '留言', waitFor: '[data-app-shell-aside-body] [data-empty]', role: 'bounded', centered: true, minCenteredGap: 100, nextBlock: '底部區', src: `${DS}components/AppShell/app-shell.stories.tsx#AsideEmptyWithFooter`, label: 'AppShell 右側面板有底部區、主體只有空狀態 → Empty(有框、在主體可視區正中:面板標頭底 → 空狀態頂 = 空狀態底 → 底部區頂)' },
  // 側滑面板主體只有空狀態(2026-12-12,empty.spec.md「垂直定位」判準第 2 條):沒有底部列 = 下緣是視窗底 → 無框 → 貼上方(標頭底 → 空狀態頂 = 2 × bottom;
  // layoutSpace.css「側滑面板沒有底部列」+「其他 DS 容器」);有底部列 = 上下兩邊都是畫出來的邊 → 置中(同 dialog-empty-centered,面板高 = 視窗高 → minCenteredGap)。
  // 兩則都是 test-only 夾具(defaultOpen);對照組在 --selftest (d):無底部列那一則塞一個底部列 → 紅,有底部列那一則拿掉底部列標記 → 紅
  { id: 'sheet-empty-no-footer', story: `${C}sheet-展示--empty-body-no-footer`, header: SURFACE_HEADER, waitFor: '[role="dialog"] [data-empty]', role: 'bounded', unframed: true, src: `${DS}components/Sheet/sheet.stories.tsx#EmptyBodyNoFooter`, label: 'Sheet 沒有底部列、主體只有空狀態 → Empty(無框:下緣是視窗底;貼上方:標頭底 → 空狀態頂 = 2 × bottom)' },
  { id: 'sheet-empty-with-footer', story: `${C}sheet-展示--empty-body-with-footer`, header: SURFACE_HEADER, waitFor: '[role="dialog"] [data-empty]', role: 'bounded', centered: true, minCenteredGap: 100, nextBlock: '頁尾', src: `${DS}components/Sheet/sheet.stories.tsx#EmptyBodyWithFooter`, label: 'Sheet 有底部列、主體只有空狀態 → Empty(有框、在主體可視區正中:標頭底 → 空狀態頂 = 空狀態底 → 頁尾頂)' },
  { id: 'agentpanel-new-conversation', story: `${C}agentpanel-展示--new-conversation`, header: AGENT_PANEL_HEADER, waitFor: `${AGENT_PANEL_HEADER} + div svg[role="img"]`, role: 'element', centered: true, nextBlock: '輸入框', src: `${DS}stories-helpers/scene/agent-demo.tsx#DemoConversation`, label: 'AgentPanel 新對話空白頁 → 空狀態(在可用範圍正中:標頭底 → 空狀態頂 = 空狀態底 → 輸入框頂)' },
  // 同一則在矮視窗(2026-12-12 規格核對必修):可用範圍比「空狀態 + 2 × bottom」矮、仍放得下空狀態 → 仍在正中(上下等量縮;empty.spec.md「垂直定位」
  // 撐滿那一列:撐滿 / 定高照舊置中,不因留白溢出)。修前(9a6a1c84)framed 用上下內距給 bottom,撐滿層的高由內容算 → 1280×300 上 48、下 5 整區捲動
  // (md;lg 48 / −15)。viewport 只這一格用(measureCase 開之前設、量完還原 1280×900);對照組在 --selftest (d):注入修前的上下內距 → 紅
  { id: 'agentpanel-new-conversation-short', story: `${C}agentpanel-展示--new-conversation`, header: AGENT_PANEL_HEADER, waitFor: `${AGENT_PANEL_HEADER} + div svg[role="img"]`, role: 'element', centered: true, nextBlock: '輸入框', viewport: { width: 1280, height: 300 }, src: `${DS}stories-helpers/scene/agent-demo.tsx#DemoConversation`, label: 'AgentPanel 新對話空白頁、視窗 1280×300 → 空狀態(仍在可用範圍正中:標頭底 → 空狀態頂 = 空狀態底 → 輸入框頂)' },
]

/** 盤點格沒寫 viewport 時用的視窗(正式量與各對照組的預設;寫了 viewport 的格由 measureCase 開之前設、量完還原成這個) */
export const DEFAULT_VIEWPORT = { width: 1280, height: 900 }

/** 盤點到但不在 CASES 的(報告與檔頭的同一份理由;改動時兩邊一起看)。 */
export const NOT_COVERED = [
  ['AgentDecisionCard 標題列無分隔線、body 上下無內距(agent-decision-card.spec.md「8. AgentDecisionCard(決策卡)」第二條,繼承 Popover surface 那一條)', '量法與本閘不同:標題列的分隔線被元件規格拿掉 → 這一段只由標頭的下內距給、body 頂部歸零,要從「標頭內容的底」(標頭裡最低的那個內容的外框底)量到第一張選項卡頂 = tight(layoutSpace.spec.md 規則 2「適用範圍與量法三點」(2)【AI 推導 2026-11-13】);本閘量的是標頭外框底 → 內容(這裡恆 0)。由 agent-decision-card-validation-invariant.mjs 的 G 系列守'],
  ['Calendar「+N」清單 標題列無分隔線、body 頂部 0(calendar.spec.md「「+N」清單浮層」標題列與內距【Q4(定)、總帳更正 #1】,比照決策卡)', '量法同上一格:標題列的分隔線被元件規格拿掉 → 這一段只由標頭的下內距給、body 頂部 0,要從「標頭內容的底」量到第一列頂 = tight(標準 / 寬鬆密度;浮層鎖標準密度的版面間距);本閘量的是標頭外框底 → 內容(這裡恆 0)。由 calendar-month-invariant.mjs ML 區塊(ML-head)自己量,對照組 = 恢復分隔線 / body 上內距'],
  ['Coachmark 標頭 → 媒體區 0','結構分區:媒體區與標頭 / body / footer 並列、貼齊外殼,不是 body 裡的內容,不套規則 2 的表(同上 (1);coachmark.spec.md「Media 區規則」位置那一條)。由 overlay-story-contract-invariant.mjs R17(上緣)/ R18(左右)守'],
  ['DataTable 巢狀篩選面板 標題列 → 第一個灰底群組', '標題列底下是一串群組 = layoutSpace.spec.md 總原則 ③ 第 3 條「一串」→ 頂 = 預設 tight、不比縫窄 = 群組 ↔ 群組 = tight(data-table.spec.md「巢狀群組的間距」;user 2026-11-14 下午在對話裡說篩選條件第一個距頂應對齊條件之間的距離(問句,AI 評估同意))。第一個東西是整串、不是第一個群組框,所以本檔 classifyFirst 把群組框「單看」判成 bounded 的那一格不決定這裡的頂。【更正 2026-11-14】A70 照留言 ① 把群組框當 bounded → loose,A72 改回 tight。平鋪那一格本檔 datatable-filter-panel 守;巢狀那則(標題列 → 群組 tight、三個面板 —— 巢狀 / 平鋪 / 排序 —— 每一筆上下一樣長的韻律 K、群組清光只剩按鈕列 tight、收尾與頂部同值 —— 規則 4 第 4 列,借姊妹閘的 probeSides 量)與群組框內的固定 8 由 data-table-filter-group-spacing-invariant.mjs 守 —— 群組框左邊還有 Where / Or 標籤,不另登記進 CASES(姊妹閘的 SIDES 要一一對應,量左右那一套不必為這一格重做)'],
  ['FileViewer 工具列 → Viewport(檢視區)', '結構分區(Viewport 貼齊外殼、圖置中),不是標頭底下的內容,不套規則 2 的表(layoutSpace.spec.md 規則 2「適用範圍與量法三點」(1))'],
  ['Alert placement="fixed"', 'alert.spec.md「Placement」:「頂部全域警告,無圓角無邊框,橫跨頁面寬度」= 頁首橫條,不是內容'],
  ['Sidebar 標頭 → nav', 'unbounded = 0 成立(SidebarContent 頂 = 標頭底),但清單的 py 在 SidebarGroup 包層(p-2)上、不在清單元素上,DOM 判法分不出;Sidebar 規格自管'],
]

/**
 * 純函式:第一個(或姊妹閘的最後一個)內容的特徵 → 角色。f = { dataTable, border(邊數), ownBg, shadow, role, tag, fieldControl, control, selfPad }。
 * control = 按鈕 / 連結 / 勾選 / 進度條這類控件(規則 2 表「element(input / button / alert)」、規則 4 表「element(欄位 / 文字 / 按鈕)」):
 * 有框有底色也是 element,不是 bounded region(2026-11-11 姊妹閘量「最後一個東西」時加 —— 最後一個常是按鈕 / 進度條)。
 * 有框(不是控件 / 欄位 / Alert)= bounded,不看寬(例:寬最多 85% 的我方訊息氣泡 —— 外框完整,上與左右才對稱;user 2026-11-14 在 A5 成品頁的留言 ①)。
 * 【更正 2026-11-14】2026-11-13(A5)加過的 fillsWidth(有框但外框沒撐滿容器內容寬 → element)拿掉:它把氣泡判成 element、頂距改 tight;留言 ① 說原本比較美觀(陳述)、問理由是否成立(問句),AI 評估同意、改回 16 / 24。
 */
export function classifyFirst(f) {
  if (f.dataTable) return 'bounded'
  const framed = f.border >= 3 || f.ownBg || f.shadow
  if (framed && !f.fieldControl && !f.control && !/^(alert|status)$/.test(f.role ?? '')) return 'bounded'
  const listy = /^(list|listbox|menu|tree|navigation)$/.test(f.role ?? '') || /^(ul|ol|nav)$/.test(f.tag)
  if (!framed && listy && f.selfPad) return 'unbounded'
  return 'element'
}

export const expectedGap = (role, { loose, tight }) => (role === 'bounded' ? loose : role === 'unbounded' ? 0 : tight)
/** 一格的頂距期望值(judge 與 --selftest (c) 共用,同一個住所):登記了 topException 的格用例外寫的 token,其餘照角色查規則 2 表。 */
export const wantGap = (r) => (r.topException ? r[r.topException.want] : expectedGap(r.role, r))
const RULE = { bounded: 'bounded region → loose', unbounded: 'unbounded region → 0', element: 'element → tight' }

/**
 * 純函式:[{ id, density, declared, role, gap, loose, tight, first, scrolled, scroller, topException }] → 不符合的訊息清單(呼叫端與 selftest 共用)。
 * scrolled = 量的當下第一個內容所在各層捲動區的捲動位置(捲回頂端後讀回;必須是 0);scroller = 那個捲動區在訊息裡的稱呼(CASES)。
 * 置中的格(centered: true)另帶 after(最後一個內容底 → 標頭那一塊之後的下一塊頂)與 afterWhat(下一塊的描述);gap = 標頭底 → 第一個內容頂。
 * 無框的格(unframed: true)另帶 bottom(第一個內容外層讀到的 --layout-space-bottom);期望 gap = 2 × bottom。
 * 有框、高度跟著內容的格(framed: true)同樣讀 bottom;期望 gap = bottom(empty.spec.md「垂直定位」判準第 1 條)。
 */
export function judge(rows) {
  const failures = []
  for (const r of rows) {
    const where = `${r.id} @${r.density}`
    if (r.err) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} ${r.err}`); continue }
    if (!(r.loose > 0) || !(r.tight > 0)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到 --layout-space-loose / tight`); continue }
    if (!Number.isFinite(r.gap) || !r.role) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 沒量到標頭 → 第一個內容${Number.isFinite(r.gap) ? `(第一個內容 ${r.first ?? '?'} 判不出角色)` : ''}`); continue }
    if (r.centered && !Number.isFinite(r.after)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 置中的格沒量到「最後一個內容底 → 下一塊頂」(${r.after};下一塊 = ${r.afterWhat ?? '找不到'})—— 在不在可用範圍正中無從比`); continue }
    // 捲動位置(2026-11-13):頂距只在第一個內容所在的每一層捲動區都捲在最上面時才量得到(檔頭量法)。沒讀到 / 不是 0 → 儀器失效,這一格不再往下判 ——
    // 被捲走時量到的距離(審查實測 −53 / −73)不是產品的頂距,不拿去指控產品,也不讀成通過
    if (!Number.isFinite(r.scrolled)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 沒讀到第一個內容所在捲動區的捲動位置(量的時候有沒有捲在最上面不知道)`); continue }
    if (r.scrolled > TOL) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} ${r.scroller ?? '第一個內容所在的捲動區'}沒有捲在最上面(量的當下捲動位置 ${r.scrolled}px,這時量到的「標頭底 → 第一個內容頂」${r.gap}px 不能用)—— 頂距要捲到頂端才量得到;這是量測沒對好,不是產品的問題`); continue }
    if (r.role !== r.declared) failures.push(`${where} 第一個內容的角色 = ${r.role}(${r.first ?? '?'}),盤點登記的是 ${r.declared} —— 第一個東西換了,照規則 2 重推頂距並更新 CASES`)
    if (r.centered) {
      // 主體只有內容高時上下也會相等(兩段都只剩容器內距)—— 登記了 minCenteredGap 的格另要求上段夠高,證明主體真的撐滿(BL-151 首跑的假綠)
      if (r.minCenteredGap && r.gap < r.minCenteredGap) failures.push(`${where} 登記為在撐滿的主體裡置中,但 標頭底 → 內容頂只有 ${r.gap}px(< ${r.minCenteredGap})—— 主體沒撐滿可用高(例:包著主體的 <Tabs> 那一層只有內容高、頁尾浮在中間;dialog.spec.md「父層契約」中間 wrapper 也要能撐滿)`)
      // 置中的格(user 2026-11-14 在 A5 成品頁的留言 ②):垂直置中的狀態不套規則 2 / 4 的上下距離,量「在可用範圍正中」本身 —— 上下兩段相等
      if (Math.abs(r.gap - r.after) > TOL) failures.push(`${where} 登記為在可用範圍正中,但 標頭底 → 內容頂 = ${r.gap}px、內容底 → ${r.afterWhat ?? '下一塊'}頂 = ${r.after}px(差 ${Math.round((r.gap - r.after) * 10) / 10},> ${TOL})—— 垂直置中的狀態不套規則 2 / 4 的上下距離(layoutSpace.spec.md 規則 2「適用範圍與量法三點」(3));包層又給了上 / 下內距,或內容換了排法(不再置中就照規則 2 重推並拿掉 centered)`)
    } else if (r.unframed) {
      // 無框容器裡的狀態(整頁 404 / 403;user 2026-11-28 選研究頁的甲):empty.spec.md「垂直定位」無框 → 頂部對齊 + 上下 2 × bottom —— 頂距 = 2 × bottom
      if (!(r.bottom > 0)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到 --layout-space-bottom(無框的格頂距 = 2 × bottom,無從比)`); continue }
      const want = 2 * r.bottom
      if (Math.abs(r.gap - want) > TOL) failures.push(`${where} 登記為無框容器裡的狀態,但 標頭底 → 內容頂 = ${r.gap}px,應 ${want}(empty.spec.md「垂直定位」無框 → 頂部對齊 + 上下 2 × bottom;「整頁狀態」第 4 點)—— 包層改回置中、或拿掉了上內距`)
    } else if (r.framed) {
      // 有框、高度跟著內容(height="hug" 的對話框;user 2026-12-12「照你建議」):空狀態自己撐出高度、上下各 bottom —— 頂距 = bottom
      if (!(r.bottom > 0)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到 --layout-space-bottom(有框、高度跟著內容的格頂距 = bottom,無從比)`); continue }
      if (Math.abs(r.gap - r.bottom) > TOL) failures.push(`${where} 登記為有框、高度跟著內容的容器裡只有空狀態,但 標頭底 → 內容頂 = ${r.gap}px,應 ${r.bottom}(empty.spec.md「垂直定位」判準第 1 條:上下各 bottom)—— 主體回到置中規則的上下 tight、或疊成 2 × bottom`)
    } else {
      const want = wantGap(r)
      const why = r.topException ? `例外:${r.topException.why}` : `規則 2:${RULE[r.role]}`
      if (Math.abs(r.gap - want) > TOL) failures.push(`${where} 標頭底 → 第一個內容頂 = ${r.gap}px,應 ${want}(${why};第一個內容 = ${r.first ?? '?'})`)
    }
    // 整頁 404 / 403 / 載入失敗(empty.spec.md「整頁狀態」第 2、3、5 點;user 2026-11-26 第六輪決策卡 C22 選 A、2026-12-24 選帶圖示):唯一的 h1 = 狀態標題、在主內容區裡;一定附動作;登記 icon 的格標題上方有圖示
    if (r.fullPage) {
      const got = r.fullPageGot
      if (!got || !Array.isArray(got.h1s) || !Array.isArray(got.actions) || (r.fullPage.icon && typeof got.icon !== 'boolean')) failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 整頁狀態沒量到頁面上的 h1 / 主內容區裡的動作或圖示`)
      else {
        const h = got.h1s
        if (!(h.length === 1 && h[0].inBody && h[0].text === r.fullPage.heading)) failures.push(`${where} 整頁狀態的標題要是這一頁唯一的 h1、在主內容區裡、字 =「${r.fullPage.heading}」(empty.spec.md「整頁狀態」第 2 點:Empty 的 title + titleAs="h1"),量到看得見的 h1 = ${JSON.stringify(h)}`)
        if (!got.actions.includes(r.fullPage.action)) failures.push(`${where} 整頁狀態一定附動作「${r.fullPage.action}」(empty.spec.md「整頁狀態」第 3 點),主內容區裡看得見的按鈕 / 連結 = ${JSON.stringify(got.actions)}`)
        if (r.fullPage.icon && !got.icon) failures.push(`${where} 整頁載入失敗的範例標題上方要有圖示(empty.spec.md「整頁狀態」第 5 點:傳 Empty 的 icon),標題上方看不到圖示`)
      }
    }
    // 主區只有一張表、不放區段標題的頁(app-shell.spec.md「Main 內塞什麼」):表格的讀屏名稱是那個標題唯一剩下的地方 —— 拿掉不能沒人知道
    if (r.tableName && !(r.tableNameGot ?? []).includes(r.tableName)) failures.push(`${where} 主區表格的讀屏名稱(aria-label)= ${JSON.stringify(r.tableNameGot ?? [])},應含「${r.tableName}」—— 主區不放區段標題後,表格的名字只剩 aria-label`)
  }
  // 密度有沒有套上看頁面根(#storybook-root):部分浮層刻意鎖 md(M3、density.spec.md),浮層裡兩密度同值是正確的,期望值照它自己讀到的 token 算
  for (const id of new Set(rows.map((r) => r.id))) {
    const looses = rows.filter((r) => r.id === id && (r.rootLoose ?? r.loose) > 0).map((r) => r.rootLoose ?? r.loose)
    if (looses.length === DENSITIES.length && new Set(looses).size === 1) failures.push(`${INSTRUMENT_FAIL_MARKER}:${id} 兩種密度在頁面根讀到同一個 loose(${looses[0]})—— 密度沒套上`)
  }
  return failures
}

function selftest() {
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest:${msg}`); ok = false } }
  // bottom 兩密度同值(layoutSpace.spec.md Token 表:`bottom` 不隨密度)
  const T = { md: { loose: 16, tight: 12, bottom: 48 }, lg: { loose: 24, tight: 16, bottom: 48 } }
  // 一格量測;topException 照 probeCase 的做法從 CASES 帶進來(量測列本來就帶著它)
  const row = (id, declared, role, density, gap) => ({ id, density, declared, role, gap, ...T[density], first: 'x', scrolled: 0, topException: CASES.find((c) => c.id === id)?.topException })
  // 置中的格:量測另帶「最後一個內容底 → 下一塊頂」(after;修後 = gap,在可用範圍正中)
  const centeredRow = (id, density, gap, after = gap) => ({ ...row(id, 'element', 'element', density, gap), centered: true, after, afterWhat: '輸入框' })
  // 無框的格(CASES unframed):頂距期望 = 2 × bottom
  const unframedRow = (id, density, gap) => ({ ...row(id, 'element', 'element', density, gap), unframed: true })
  // 有框、高度跟著內容的格(CASES framed):頂距期望 = bottom
  const framedRow = (id, density, gap) => ({ ...row(id, 'element', 'element', density, gap), framed: true })
  // 整頁狀態的格(CASES fullPage):量測另帶頁面上看得見的 h1 與主內容區裡的動作(修後 = 唯一的 h1 是狀態標題、動作在)
  const fullGot = (c, over = {}) => ({ h1s: [{ text: c.fullPage.heading, inBody: true }], actions: [c.fullPage.action], icon: !!c.fullPage.icon, ...over })
  const withFull = (c) => (c.fullPage ? { fullPage: c.fullPage, fullPageGot: fullGot(c) } : {})
  const good = CASES.flatMap((c) => DENSITIES.map((d) => (c.centered ? { ...centeredRow(c.id, d, 326.5), ...withFull(c) }
    : c.unframed ? { ...unframedRow(c.id, d, 2 * T[d].bottom), ...withFull(c) }
      : c.framed ? framedRow(c.id, d, T[d].bottom)
      : row(c.id, c.role, c.role, d, wantGap({ ...c, ...T[d] })))))
  expect(judge(good).length === 0, `修後形狀應綠,實得 ${JSON.stringify(judge(good))}`)
  expect(new Set(CASES.map((c) => c.id)).size === CASES.length, 'CASES id 不得重複')
  // 「透明」的判定表(2026-11-14):透明度 0 的各種寫法都算透明;結尾剛好是 0 的不透明色、滑過時的淡底色(透明度 0.02)不算
  const { transparent, pickBody } = pageKit()
  const CLEAR = ['', 'transparent', 'rgba(0, 0, 0, 0)', 'oklch(0 0 0 / 0)', 'color(srgb 0 0 0 / 0)', 'rgb(0 0 0 / 0%)']
  const SOLID = ['rgb(255, 255, 0)', 'rgba(0, 0, 0, 0.02)', 'oklch(0 0 0 / 0.02)', 'color(srgb 0 0 0 / 0.5)', 'oklch(0.5 0.1 0)']
  expect(CLEAR.every((c) => transparent(c)), `透明度 0 的寫法應全判透明,沒判到:${JSON.stringify(CLEAR.filter((c) => !transparent(c)))}`)
  expect(!SOLID.some((c) => transparent(c)), `看得見的顏色不得判成透明,誤判:${JSON.stringify(SOLID.filter((c) => transparent(c)))}`)
  // 標頭的內容區往上找到哪一層(2026-12-28):[標頭, 外一層, 外兩層] 的 [下一塊, 有沒有框];有框的那一層以外不算,標頭自己有框照找
  const LEVELS = [
    ['同層就有', [['A', false], ['B', false], ['C', false]], 'A'], ['標頭自己有框,同層就有', [['A', true], ['B', false], ['C', false]], 'A'],
    ['標頭包一層沒框的', [[null, false], ['B', false], ['C', false]], 'B'], ['標頭自己有框、外面沒框', [[null, true], ['B', false], ['C', false]], 'B'],
    ['標頭包兩層沒框的', [[null, false], [null, false], ['C', false]], 'C'], ['外一層有框:框外的不算', [[null, false], ['B', true], ['C', false]], null],
    ['外一層有框、框外沒有下一塊:也不再往上', [[null, false], [null, true], ['C', false]], null], ['外兩層有框:框外的不算', [[null, false], [null, false], ['C', true]], null],
    ['三層都沒有', [[null, false], [null, false], [null, false]], null],
  ]
  for (const [what, levels, want] of LEVELS) {
    const got = pickBody(levels.map(([next, framed]) => ({ next, framed })))
    expect(got === want, `標頭的內容區「${what}」應是 ${want},實得 ${got}`)
  }
  // AgentPanel 對話區(2026-11-14 A70,照 user 在 A5 成品頁的留言 ①):A5 建置(da15b933)實測兩格頂距都是 tight(md 12 / lg 16)——
  // 兩格 × 兩密度都必紅:我方氣泡在前 → 訊息指名「bounded region → loose」;代理文字在前 → 例外 loose,訊息附例外的理由
  const USER_FIRST = 'agentpanel-chat-user-first', AGENT_FIRST = 'agentpanel-chat-agent-first'
  const CONVERSATION = [USER_FIRST, AGENT_FIRST]
  const caseOf = (id) => CASES.find((c) => c.id === id)
  expect(caseOf(USER_FIRST)?.role === 'bounded', `${USER_FIRST} 應登記 bounded(有底色、外框完整的我方氣泡;留言 ①)`)
  expect(caseOf(AGENT_FIRST)?.role === 'element' && caseOf(AGENT_FIRST)?.topException?.want === 'loose' && (caseOf(AGENT_FIRST)?.topException?.why ?? '').length > 10, `${AGENT_FIRST} 應登記 element + 例外 loose(附理由)`)
  const exceptions = CASES.filter((c) => c.topException)
  expect(exceptions.length === 1 && exceptions[0].id === AGENT_FIRST && exceptions.every((c) => /^(loose|tight)$/.test(c.topException.want)), `例外(topException)只准對話區「代理文字在前」一格,實得 ${exceptions.map((c) => c.id).join(', ')}(新增例外要在這裡補對照與理由)`)
  const a5Tight = judge(CONVERSATION.flatMap((id) => [row(id, caseOf(id).role, caseOf(id).role, 'md', 12), row(id, caseOf(id).role, caseOf(id).role, 'lg', 16)]))
  expect(a5Tight.length === 4 && a5Tight.filter((s) => s.startsWith(USER_FIRST) && s.includes('bounded region → loose')).length === 2
    && a5Tight.filter((s) => s.startsWith(AGENT_FIRST) && s.includes('例外:對話區只有一個上內距值')).length === 2, `對話區頂距是 tight(A5 建置實測)應 2 格 × 2 密度都紅、各自指名規則 / 例外,實得 ${JSON.stringify(a5Tight)}`)
  expect(judge(CONVERSATION.flatMap((id) => [row(id, caseOf(id).role, caseOf(id).role, 'md', 16), row(id, caseOf(id).role, caseOf(id).role, 'lg', 24)])).length === 0, '對話區頂距 loose(16 / 24)兩格 × 兩密度應綠')
  // A5 的角色判法(氣泡沒撐滿寬 → element)量出來的形狀:角色 element —— 登記是 bounded,必紅(頂距照 element 算對了也一樣紅)
  const a5Role = judge([row(USER_FIRST, 'bounded', 'element', 'md', 12), row(USER_FIRST, 'bounded', 'element', 'lg', 16)])
  expect(DENSITIES.every((d) => a5Role.some((s) => s.startsWith(`${USER_FIRST} @${d}`) && s.includes('盤點登記的是 bounded'))), `氣泡被判成 element 應兩密度都紅,實得 ${JSON.stringify(a5Role)}`)
  // 例外不遮角色:代理文字那格判出 bounded(例:第一則換成有框的回執)→ 照樣紅「角色與盤點不符」
  expect(judge([row(AGENT_FIRST, 'element', 'bounded', 'md', 16)]).some((s) => s.includes('盤點登記的是 element')), '例外那格的角色換了應紅(例外只管頂距,不管角色)')
  // 對話沒捲在最上面(2026-11-13 審查實測:視窗高 600 時進頁自動捲到底,scrollTop 65 / 89、量到 −53 / −73)→ 儀器失效、點名「對話沒有捲在最上面」,
  // 而且不得有任何一行拿 −53 / −73 指控產品;同一格捲回頂端(讀回 0、16 / 24)→ 綠;沒讀到捲動位置 → 儀器失效(不准默默當成 0)
  expect(CONVERSATION.every((id) => caseOf(id)?.scroller === '對話') && CASES.filter((c) => c.scroller).length === CONVERSATION.length, `登記 scroller 的應只有對話區 ${CONVERSATION.join(' / ')}(--selftest (c) 拿它們造溢出)`)
  const stuckAtBottom = judge([{ ...row(USER_FIRST, 'bounded', 'bounded', 'md', -53), scrolled: 65, scroller: '對話' }, { ...row(USER_FIRST, 'bounded', 'bounded', 'lg', -73), scrolled: 89, scroller: '對話' }])
  expect(stuckAtBottom.length === 2 && stuckAtBottom.every((s) => s.includes(INSTRUMENT_FAIL_MARKER) && s.includes('對話沒有捲在最上面')), `對話沒捲在最上面應兩密度都判儀器失效、不指控產品,實得 ${JSON.stringify(stuckAtBottom)}`)
  expect(judge([{ ...row(USER_FIRST, 'bounded', 'bounded', 'md', 16), scroller: '對話' }, { ...row(USER_FIRST, 'bounded', 'bounded', 'lg', 24), scroller: '對話' }]).length === 0, '對話捲回頂端(讀回 0)、16 / 24 應綠')
  const otherScroller = judge([{ ...row('popover-list-region', 'unbounded', 'unbounded', 'md', -40), scrolled: 40 }])
  expect(otherScroller.length === 1 && otherScroller[0].includes(INSTRUMENT_FAIL_MARKER) && otherScroller[0].includes('第一個內容所在的捲動區沒有捲在最上面'), `沒登記 scroller 的格被捲動也應判儀器失效,實得 ${JSON.stringify(otherScroller)}`)
  const noScrollRead = judge([{ ...row(USER_FIRST, 'bounded', 'bounded', 'md', 16), scrolled: undefined }])
  expect(noScrollRead.length === 1 && noScrollRead[0].includes(INSTRUMENT_FAIL_MARKER) && noScrollRead[0].includes('沒讀到'), `沒讀到捲動位置應判儀器失效,實得 ${JSON.stringify(noScrollRead)}`)
  // 新對話空白頁(置中的格,留言 ②):A5 建置(da15b933)以本閘的視窗(1280×900)實測,包層上 tight / 下 48 → 標頭底 → 空狀態頂 308.5 / 300.5、
  // 空狀態底 → 輸入框頂 344.5 / 332.5,兩密度都必紅(不是儀器失效);修後在可用範圍正中(326.5 / 326.5、316.5 / 316.5)綠;內容貼頂必紅;
  // 下一段量不到 / 缺 → 儀器失效;登記必須是 centered
  const EMPTY = 'agentpanel-new-conversation'
  const FULL = ['appshell-full-page-404', 'appshell-full-page-403', 'appshell-full-page-500']
  const DIALOG_EMPTY = 'dialog-empty-centered'
  const SETTINGS_EMPTY = ['dialog-tab-empty-centered', 'dialog-column-empty-centered'] // 2026-12-01 BL-151
  const ASIDE_EMPTY = 'appshell-aside-empty-top' // 2026-12-12 BL-392(DS 自動擺;同日由置中改靠上)
  const BOARD_TAB_EMPTY = 'appshell-board-tab-empty' // 2026-12-12 BL-392(DS 自動擺)
  const SHEET_TOP = 'sheet-empty-no-footer' // 2026-12-12(側滑面板沒有底部列 → 靠上)
  const SHEET_CENTER = 'sheet-empty-with-footer' // 2026-12-12(有底部列 → 照舊置中)
  const ASIDE_CENTER = 'appshell-aside-empty-with-footer' // 2026-12-12 規格核對必修(右側面板有底部區 → 置中)
  const EMPTY_SHORT = 'agentpanel-new-conversation-short' // 2026-12-12 規格核對必修(矮視窗仍置中)
  const centeredIds = CASES.filter((c) => c.centered).map((c) => c.id).sort()
  expect(JSON.stringify(centeredIds) === JSON.stringify([EMPTY, EMPTY_SHORT, DIALOG_EMPTY, ...SETTINGS_EMPTY, SHEET_CENTER, ASIDE_CENTER].sort()), `置中的格目前只有 ${EMPTY}、${EMPTY_SHORT}、${DIALOG_EMPTY}、${SETTINGS_EMPTY.join('、')}、${SHEET_CENTER}、${ASIDE_CENTER}(整頁 404 / 403 2026-11-28 起、沒有底部區的右側面板 2026-12-12 起是 unframed;新增置中的格要在這裡補對照),實得 ${centeredIds.join(', ')}`)
  // 矮視窗那一格:只有它寫 viewport,而且是 1280 寬、比正式量的 900 矮;同一則 story、同一個標頭與下一塊(= 同一處的另一個視窗高)
  const shortCase = CASES.find((c) => c.id === EMPTY_SHORT)
  const fullCase = CASES.find((c) => c.id === EMPTY)
  expect(CASES.filter((c) => c.viewport).map((c) => c.id).join() === EMPTY_SHORT && shortCase.viewport.width === DEFAULT_VIEWPORT.width && shortCase.viewport.height < DEFAULT_VIEWPORT.height
    && shortCase.story === fullCase.story && shortCase.header === fullCase.header && shortCase.nextBlock === fullCase.nextBlock, `${EMPTY_SHORT} 應是 ${EMPTY} 同一處、只換成較矮的視窗,實得 ${JSON.stringify(shortCase)}`)
  // 修前(9a6a1c84)真建置實量:md 上 48 / 下 5、lg 上 48 / 下 −15 → 必紅「在可用範圍正中」、不判儀器失效;修後 md 26.5 / 26.5、lg 16.5 / 16.5 綠
  for (const [d, top, after] of [['md', 48, 5], ['lg', 48, -15]]) {
    const bad = judge([{ ...centeredRow(EMPTY_SHORT, d, top, after) }])
    expect(bad.some((s) => s.includes('在可用範圍正中')) && bad.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)), `${EMPTY_SHORT} @${d} 修前 ${top} / ${after} 應紅(不是儀器失效),實得 ${JSON.stringify(bad)}`)
  }
  expect(judge([centeredRow(EMPTY_SHORT, 'md', 26.5), centeredRow(EMPTY_SHORT, 'lg', 16.5)]).length === 0, `${EMPTY_SHORT} 修後 26.5 / 16.5 上下相等應綠`)
  // DS 自動擺的靠上三格(看板分頁內容、右側面板、沒有底部列的側滑面板;無框):頂距 2 × bottom 綠;DS 不擺(= 沒有上下留白,0)紅;
  // 上面又疊一層 tight(分頁內容的預設上外距 / 主體自己的上內距沒歸 0)紅;置中的形狀(BL-392 第一版右側面板 md 實量 360)紅 —— 都紅「無框」、不判儀器失效
  const boardCase = CASES.find((c) => c.id === BOARD_TAB_EMPTY)
  expect(boardCase?.unframed && !boardCase.centered && boardCase.body === '#app-shell-main', `${BOARD_TAB_EMPTY} 應登記 unframed + body #app-shell-main`)
  for (const id of [BOARD_TAB_EMPTY, ASIDE_EMPTY, SHEET_TOP]) {
    const c = CASES.find((x) => x.id === id)
    expect(c?.unframed && !c.centered, `${id} 應登記 unframed、不帶 centered,實得 ${JSON.stringify(c && { unframed: c.unframed, centered: c.centered })}`)
    for (const d of DENSITIES) {
      const want = 2 * T[d].bottom
      expect(judge([unframedRow(id, d, want)]).length === 0, `${id} @${d} 頂距 ${want} 應綠`)
      for (const [gap, what] of [[0, 'DS 不擺(沒傳 placement、沒有上下留白)'], [want + T[d].tight, '上面又疊一層 tight'], [360, '置中的形狀']]) {
        const bad = judge([unframedRow(id, d, gap)])
        expect(bad.length === 1 && bad[0].includes('無框') && !bad[0].includes(INSTRUMENT_FAIL_MARKER), `${id} @${d} ${what}(頂距 ${gap})應紅「無框」、不判儀器失效,實得 ${JSON.stringify(bad)}`)
      }
    }
  }
  // 兩種設定對話框的空狀態(BL-151)與有底部列的側滑面板(2026-12-12):修前 / 壞掉的形狀 = 空狀態貼著標頭底(分頁面板不是撐滿層的直接子元素 /
  // 右欄內層沒撐滿 / 側滑面板被認成沒有底部列)→ 必紅、不判儀器失效;上下同值綠。真建置的對照在 (d)
  for (const id of [...SETTINGS_EMPTY, SHEET_CENTER, ASIDE_CENTER]) {
    const min = CASES.find((c) => c.id === id)?.minCenteredGap
    expect(min > 0, `${id} 應登記 minCenteredGap(主體沒撐滿時上下也相等,要另證主體撐滿)`)
    const stuck = judge([{ ...centeredRow(id, 'md', 12, 560), afterWhat: '頁尾', minCenteredGap: min }])
    expect(stuck.some((s) => s.includes('在可用範圍正中')) && stuck.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)), `${id} 空狀態貼頂應紅(不是儀器失效),實得 ${JSON.stringify(stuck)}`)
    // 2026-12-01 首跑實測的假綠形狀:<Tabs> 那一層只有內容高 → 上下都 12,相等卻沒撐滿 → 必紅「主體沒撐滿」
    const hug = judge([{ ...centeredRow(id, 'md', 12, 12), afterWhat: '頁尾', minCenteredGap: min }])
    expect(hug.length === 1 && hug[0].includes('主體沒撐滿') && !hug[0].includes(INSTRUMENT_FAIL_MARKER), `${id} 主體只有內容高(上下都 12)應紅「主體沒撐滿」,實得 ${JSON.stringify(hug)}`)
    expect(judge([{ ...centeredRow(id, 'md', 276.5, 276.5), afterWhat: '頁尾', minCenteredGap: min }]).length === 0, `${id} 空狀態在撐滿的主體正中(上下相等、上段 ≥ ${min})應綠`)
  }
  expect(CASES.every((c) => !(c.centered && c.unframed)), '同一格不得同時登記 centered 與 unframed(置中 / 貼上二擇一)')
  expect(CASES.every((c) => [c.centered, c.unframed, c.framed].filter(Boolean).length <= 1), '同一格 centered / unframed / framed 三擇一')
  // 跟著內容高的對話框主體只有空狀態(2026-12-12;empty.spec.md「垂直定位」判準第 1 條):頂距 bottom(48)綠;修前置中規則的上下 tight(md 12 / lg 16)紅;
  // 疊成無框的 2 × bottom(96)紅 —— 都紅「有框、高度跟著內容」、不判儀器失效;bottom 讀不到 → 儀器失效。真建置的對照在 (d)
  const HUG_EMPTY = 'dialog-hug-empty'
  const framedIds = CASES.filter((c) => c.framed).map((c) => c.id)
  expect(JSON.stringify(framedIds) === JSON.stringify([HUG_EMPTY]), `有框、高度跟著內容的格目前只有 ${HUG_EMPTY},實得 ${JSON.stringify(framedIds)}`)
  for (const d of DENSITIES) {
    expect(judge([framedRow(HUG_EMPTY, d, T[d].bottom)]).length === 0, `${HUG_EMPTY} @${d} 頂距 ${T[d].bottom} 應綠`)
    for (const [gap, what] of [[T[d].tight, '修前:置中規則的上下 tight'], [2 * T[d].bottom, '疊成無框的 2 × bottom']]) {
      const bad = judge([framedRow(HUG_EMPTY, d, gap)])
      expect(bad.length === 1 && bad[0].includes('有框、高度跟著內容') && !bad[0].includes(INSTRUMENT_FAIL_MARKER), `${HUG_EMPTY} @${d} ${what}(頂距 ${gap})應紅「有框、高度跟著內容」、不判儀器失效,實得 ${JSON.stringify(bad)}`)
    }
  }
  expect(judge([{ ...framedRow(HUG_EMPTY, 'md', 48), bottom: NaN }]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER) && s.includes('--layout-space-bottom')), `${HUG_EMPTY} bottom 讀不到應判儀器失效`)
  // 對話框主體只有空狀態(2026-11-27 H10):修前內層只有內容高 → 空狀態貼頂(標頭底 → 空狀態頂 = tight 12;空狀態底 → 頁尾頂 = 剩下的)必紅;上下同值綠。真建置的對照在 (d)
  const dlgStuck = judge([{ ...centeredRow(DIALOG_EMPTY, 'md', 12, 560), afterWhat: '頁尾' }])
  expect(dlgStuck.length === 1 && dlgStuck[0].includes('在可用範圍正中') && !dlgStuck[0].includes(INSTRUMENT_FAIL_MARKER), `對話框空狀態貼頂應紅(不是儀器失效),實得 ${JSON.stringify(dlgStuck)}`)
  expect(judge([{ ...centeredRow(DIALOG_EMPTY, 'md', 286, 286), afterWhat: '頁尾' }]).length === 0, '對話框空狀態在主體可視區正中(上下相等)應綠')
  const a5Empty = judge([centeredRow(EMPTY, 'md', 308.5, 344.5), centeredRow(EMPTY, 'lg', 300.5, 332.5)])
  expect(a5Empty.length === 2 && a5Empty.every((s) => s.includes('在可用範圍正中') && !s.includes(INSTRUMENT_FAIL_MARKER)) && a5Empty.some((s) => s.includes('差 -36')) && a5Empty.some((s) => s.includes('差 -32')),`空白頁不在可用範圍正中(A5 建置實測)應兩密度都紅,實得 ${JSON.stringify(a5Empty)}`)
  expect(judge([centeredRow(EMPTY, 'md', 326.5), centeredRow(EMPTY, 'lg', 316.5)]).length === 0, '空白頁在可用範圍正中(上下相等)應綠')
  const stuckTop = judge([centeredRow(EMPTY, 'md', 0, 653)])
  expect(stuckTop.length === 1 && stuckTop[0].includes('在可用範圍正中') && !stuckTop[0].includes(INSTRUMENT_FAIL_MARKER), `登記置中但內容貼頂應紅(不是儀器失效),實得 ${JSON.stringify(stuckTop)}`)
  expect(judge([centeredRow(EMPTY, 'md', 326.5, NaN)]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER) && s.includes('置中')), '置中的格「內容底 → 下一塊頂」沒量到應判儀器失效')
  expect(judge([{ ...row(EMPTY, 'element', 'element', 'md', 326.5), centered: true }]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '置中的格缺 after 應判儀器失效(不准默默當成一般格)')
  // 整頁 404 / 403(2026-11-28 起 unframed;empty.spec.md「整頁狀態」第 4 點,user 選研究頁的甲):每一格 × 兩密度的對照組 ——
  //   修後(頂距 = 2 × bottom = 96、唯一的 h1 = 狀態標題、動作在)綠;改回置中(2026-11-26 的寫法;beta.152 線上 1440×900 實量 全域標頭底 → 狀態頂 375)紅「無框」;
  //   貼頂沒給上內距(0)紅;本頁標頭放回來(第二個 h1)、標題改傳 Empty 的 title(沒有 h1)、h1 跑出主內容區、h1 字不對 → 紅「唯一的 h1」;
  //   拿掉動作 → 紅「一定附動作」;載入失敗拿掉圖示 → 紅「要有圖示」(404 / 403 沒有圖示照樣綠);h1 / 動作 / 圖示沒量到、bottom 讀不到 → 儀器失效;登記必須是 unframed + body(不得帶 centered)
  const fullCases = CASES.filter((c) => c.fullPage)
  expect(JSON.stringify(fullCases.filter((c) => c.fullPage.icon).map((c) => c.id)) === JSON.stringify(['appshell-full-page-500']), `登記圖示的格應只有載入失敗,實得 ${JSON.stringify(fullCases.filter((c) => c.fullPage.icon).map((c) => c.id))}`)
  expect(JSON.stringify(fullCases.map((c) => c.id).sort()) === JSON.stringify([...FULL].sort()) && fullCases.every((c) => c.unframed && !c.centered && c.body === '#app-shell-main' && c.fullPage.heading && c.fullPage.action),
    `整頁狀態的格應是 ${FULL.join(' / ')},且登記 unframed + body #app-shell-main + heading / action、不帶 centered,實得 ${JSON.stringify(fullCases.map((c) => c.id))}`)
  for (const c of fullCases) for (const d of DENSITIES) {
    const fr = (gap, got) => ({ ...unframedRow(c.id, d, gap), fullPage: c.fullPage, fullPageGot: got })
    const where = `${c.id} @${d}`
    const want = 2 * T[d].bottom
    expect(judge([fr(want, fullGot(c))]).length === 0, `${where} 修後(貼上方、頂距 ${want}、唯一的 h1、有動作)應綠,實得 ${JSON.stringify(judge([fr(want, fullGot(c))]))}`)
    for (const [gap, what] of [[375, '改回置中(beta.152 線上實量)'], [0, '貼頂沒給上內距'], [48, '上內距只給一個 bottom']]) {
      const bad = judge([fr(gap, fullGot(c))])
      expect(bad.length === 1 && bad[0].includes('無框') && bad[0].includes(`應 ${want}`) && !bad[0].includes(INSTRUMENT_FAIL_MARKER), `${where} ${what}(頂距 ${gap})應紅「無框 … 應 ${want}」、不判儀器失效,實得 ${JSON.stringify(bad)}`)
    }
    const twoH1 = judge([fr(want, fullGot(c, { h1s: [{ text: '專案', inBody: false }, { text: c.fullPage.heading, inBody: true }] }))])
    expect(twoH1.length === 1 && twoH1[0].includes('唯一的 h1') && !twoH1[0].includes(INSTRUMENT_FAIL_MARKER), `${where} 本頁標頭放回來(第二個 h1)應紅「唯一的 h1」,實得 ${JSON.stringify(twoH1)}`)
    for (const [h1s, what] of [[[], '標題改傳 Empty 的 title(沒有 h1)'], [[{ text: c.fullPage.heading, inBody: false }], 'h1 不在主內容區裡'], [[{ text: '發生錯誤', inBody: true }], 'h1 的字不是狀態標題']]) {
      expect(judge([fr(want, fullGot(c, { h1s }))]).some((s) => s.includes('唯一的 h1')), `${where} ${what} 應紅「唯一的 h1」`)
    }
    const noAction = judge([fr(want, fullGot(c, { actions: [] }))])
    expect(noAction.length === 1 && noAction[0].includes('一定附動作') && !noAction[0].includes(INSTRUMENT_FAIL_MARKER), `${where} 拿掉動作應紅「一定附動作」,實得 ${JSON.stringify(noAction)}`)
    const noIcon = judge([fr(want, fullGot(c, { icon: false }))])
    if (c.fullPage.icon) {
      expect(noIcon.length === 1 && noIcon[0].includes('要有圖示') && !noIcon[0].includes(INSTRUMENT_FAIL_MARKER), `${where} 拿掉圖示應紅「要有圖示」,實得 ${JSON.stringify(noIcon)}`)
      expect(judge([fr(want, fullGot(c, { icon: undefined }))]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER) && s.includes('圖示')), `${where} 圖示沒量到應判儀器失效`)
    } else expect(noIcon.length === 0, `${where} 沒登記圖示的格沒有圖示應綠,實得 ${JSON.stringify(noIcon)}`)
    expect(judge([fr(want, undefined)]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER) && s.includes('整頁狀態沒量到')), `${where} h1 / 動作沒量到應判儀器失效`)
    expect(judge([{ ...fr(want, fullGot(c)), bottom: NaN }]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER) && s.includes('--layout-space-bottom')), `${where} bottom 讀不到應判儀器失效`)
  }
  // 角色沒量到(量測列缺 role)→ 儀器失效
  expect(judge([row('x', 'element', null, 'md', 12)]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER) && s.includes('判不出角色')), '角色判不出來應判儀器失效')
  // 主區表格的讀屏名稱(2026-11-11 r3 審查:拿掉區段標題後,AppShell Active sprint(原 Insights)/ 範本兩張表的 aria-label 被拿掉不會有任何紅燈)
  // 主區只有一張表、不放區段標題的頁:這份名單是下面「登記 tableName」與「放回區段標題必紅」兩題共用的一份(新增一處只改這裡;
  // 2026-12-16 BL-584 加範本 primary-header 版面的 DashboardPage —— PrimaryHeaderApp.tsx#DashboardPage 主區只有一張 DataTable、沒有區段標題)
  const SINGLE_TABLE = ['sidebar-dashboard-table', 'sidebar-project-table', 'appshell-active-sprint', 'template-dashboard', 'template-primary-header-dashboard']
  const named = CASES.filter((c) => c.tableName)
  expect(named.length === SINGLE_TABLE.length && SINGLE_TABLE.every((id) => named.some((c) => c.id === id)), `登記 tableName 的應是主區只有一張表的 ${SINGLE_TABLE.length} 處(${SINGLE_TABLE.join(', ')}),實得 ${named.map((c) => c.id).join(', ')}`)
  const nameRow = (got) => ({ ...row('appshell-active-sprint', 'bounded', 'bounded', 'md', 16), tableName: 'Sprint 42 還沒完成的議題', tableNameGot: got })
  expect(judge([nameRow(['Sprint 42 還沒完成的議題'])]).length === 0, '表格讀屏名稱對 → 綠')
  expect(judge([nameRow([])]).some((s) => s.includes('讀屏名稱') && !s.includes(INSTRUMENT_FAIL_MARKER)), '表格拿掉 aria-label → 紅(產品缺名字,不是儀器失效)')
  expect(judge([nameRow(['Sprint 42'])]).some((s) => s.includes('應含「Sprint 42 還沒完成的議題」')), '表格名字換成別的 → 紅')
  // c2fc683d 實測:Sidebar 混合內容兩處表格外層是 tight(12 / 16)
  const before = judge(['sidebar-mixed-folder', 'sidebar-mixed-file'].flatMap((id) => [row(id, 'bounded', 'bounded', 'md', 12), row(id, 'bounded', 'bounded', 'lg', 16)]))
  expect(before.length === 4 && before.every((s) => s.includes('bounded region → loose')), `表格外層改 tight 應 4 格都紅,實得 ${JSON.stringify(before)}`)
  // 標題在前卻用 loose(第一個是標題列 / 文字的那幾處若改成 loose)
  const titleLoose = judge([row('appshell-issue-detail', 'element', 'element', 'md', 16), row('appshell-issue-detail', 'element', 'element', 'lg', 24)])
  expect(titleLoose.length === 2 && titleLoose.every((s) => s.includes('element → tight')), `標題在前卻用 loose 應兩密度都紅,實得 ${JSON.stringify(titleLoose)}`)
  // 主區只有一張表格卻又放回區段標題(修前 411fcc49 建置實測的形狀:第一個 = h2 = element、頂距 tight 12 / 16)—— 登記是 bounded,必紅
  expect(SINGLE_TABLE.every((id) => CASES.find((c) => c.id === id)?.role === 'bounded'), `主區只有一張表格的 ${SINGLE_TABLE.join(' / ')} 應登記 bounded`)
  const titleBack = judge(SINGLE_TABLE.flatMap((id) => [row(id, 'bounded', 'element', 'md', 12), row(id, 'bounded', 'element', 'lg', 16)]))
  expect(SINGLE_TABLE.every((id) => ['md', 'lg'].every((d) => titleBack.some((s) => s.startsWith(`${id} @${d}`) && s.includes('盤點登記的是 bounded')))), `主區放回區段標題應 ${SINGLE_TABLE.length} 處 × 2 密度都紅,實得 ${JSON.stringify(titleBack)}`)
  expect(judge([row('x', 'unbounded', 'unbounded', 'md', 12), row('x', 'unbounded', 'unbounded', 'lg', 0)]).some((s) => s.includes('unbounded region → 0') && s.includes('@md')), '清單沒貼標頭(多了 tight)應紅')
  expect(judge([row('x', 'bounded', 'element', 'md', 12), row('x', 'bounded', 'element', 'lg', 16)]).some((s) => s.includes('盤點登記的是 bounded')), '角色與盤點不符應紅(即使頂距照新角色算是對的)')
  expect(judge([{ id: 'x', density: 'md', declared: 'bounded', err: '找不到標頭' }]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '沒量到應判儀器失效')
  expect(judge([row('x', 'element', 'element', 'md', NaN)]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '距離 NaN 應判儀器失效')
  expect(judge([row('x', 'element', 'element', 'md', 12), { ...row('x', 'element', 'element', 'lg', 12), loose: 16, tight: 12 }]).some((s) => s.includes('密度沒套上')), '兩密度同 loose 應判儀器失效')
  // 浮層鎖 md:頁面根兩密度不同、浮層裡同值 → 不是儀器失效,期望照浮層讀到的值
  const locked = [{ ...row('p', 'element', 'element', 'md', 12), rootLoose: 16 }, { ...row('p', 'element', 'element', 'lg', 12), loose: 16, tight: 12, rootLoose: 24 }]
  expect(judge(locked).length === 0, `浮層鎖 md 應綠,實得 ${JSON.stringify(judge(locked))}`)
  expect(judge([{ ...locked[0] }, { ...locked[1], rootLoose: 16 }]).some((s) => s.includes('密度沒套上')), '頁面根兩密度同值應判儀器失效')
  // classifyFirst 逐列
  const base = { dataTable: false, border: 0, ownBg: false, shadow: false, role: null, tag: 'div', fieldControl: false, control: false, selfPad: false }
  const cls = [
    // 2026-11-14(A70):有完整外框就是 bounded,不看寬 —— 寬最多 85% 的我方氣泡、DataTable 巢狀篩選的灰底群組框「單看」(左邊還有 Where 標籤)都是(留言 ①)。
    // 但巢狀篩選面板的頂不看這個分類:標題列底下是一串群組 → 總原則 ③ 第 3 條「一串」= 預設 tight(縫也是 tight)(A72,見 NOT_COVERED 那一格;【更正 2026-11-14】A70 曾拿這一列定頂距)。
    // 【更正 2026-11-14】2026-11-13(A5)這裡判成 element(看「撐不撐滿寬」),那一支拿掉;多帶一個 fillsWidth: false 的舊欄位也不改判
    [{ ...base, ownBg: true }, 'bounded', '有底色、寬最多 85% 的我方訊息氣泡(外框完整)'],
    [{ ...base, ownBg: true, fillsWidth: false }, 'bounded', '帶著 A5 舊欄位 fillsWidth: false 的氣泡(欄位已不看)'],
    [{ ...base, ownBg: true, border: 0 }, 'bounded', '灰底圓角的篩選群組框(bg-muted,沒有框線)'],
    [{ ...base, tag: 'button', border: 4, ownBg: true, control: true }, 'element', '有框有底色的按鈕(規則 4 表「element(欄位 / 文字 / 按鈕)」)'],
    [{ ...base, role: 'progressbar', ownBg: true, control: true }, 'element', '進度條(有底色的細條)'],
    [{ ...base, role: 'img', ownBg: true, control: true }, 'element', '有底色的頭像 / 縮圖(role=img)'],
    [{ ...base, dataTable: true, border: 4, ownBg: true }, 'bounded', 'DataTable 外殼'],
    [{ ...base, dataTable: true }, 'bounded', 'DataTable 外殼(bordered=false 也是表格外殼)'],
    [{ ...base, border: 4, ownBg: true }, 'bounded', '有框有底色的卡'],
    [{ ...base, ownBg: true }, 'bounded', '只有底色的面板'],
    [{ ...base, border: 1 }, 'element', '只有一條底線(不是框)'],
    [{ ...base, border: 4, fieldControl: true }, 'element', '單一欄位控件(輸入框外框)'],
    [{ ...base, border: 4, ownBg: true, role: 'alert' }, 'element', 'Alert(規則 2 表明列 element)'],
    [{ ...base, role: 'listbox', selfPad: true }, 'unbounded', '自帶 py 的無框清單'],
    [{ ...base, tag: 'nav', selfPad: true }, 'unbounded', '自帶 py 的 nav'],
    [{ ...base, tag: 'ul' }, 'element', '沒自帶 py 的純文字清單(活動紀錄那種)'],
    [{ ...base, role: 'listbox', border: 4, selfPad: true }, 'bounded', '有框的清單 = bounded'],
    [{ ...base, role: 'radiogroup' }, 'element', '選項群組'],
    [{ ...base, tag: 'h2' }, 'element', '區段標題'],
    [{ ...base, tag: 'p' }, 'element', '一段文字'],
  ]
  for (const [f, want, what] of cls) expect(classifyFirst(f) === want, `classifyFirst(${what})應 ${want},實得 ${classifyFirst(f)}`)
  console.log(ok ? '✅ header-first-gap selftest PASS' : '❌ header-first-gap selftest FAIL')
  return ok
}

/**
 * 頁面端共用量具:看得見嗎 / 特徵 / 算不算一個「東西」/ 頂邊 / 找標頭 / 找標頭之後那塊 / 收集那塊裡看得見的東西。
 * 原閘與姊妹閘 header-content-sides-invariant.mjs 都用 installPageKit 裝進同一頁,判法只有這一個住所(M17)。
 * 函式本身被 toString 送進頁面,不得引用外層變數。
 */
export const pageKit = () => {
  const vis = (el) => {
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) return false
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') return false
    return !(cs.position === 'absolute' && cs.clip && cs.clip !== 'auto')
  }
  // 透明度是 0 就算透明:瀏覽器對不同色彩空間回的寫法不同(rgba(0, 0, 0, 0) / oklch(0 0 0 / 0) / color(srgb 0 0 0 / 0));
  // 只認前一種的話,看不見的外框會被當成看得見、拿去指控產品(2026-11-14 驗證實跑抓到;selftest 有判定表)
  const transparent = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c) || /\/\s*0(\.0+)?%?\s*\)$/.test(c)
  const effBg = (el) => { for (let n = el; n; n = n.parentElement) { const b = getComputedStyle(n).backgroundColor; if (!transparent(b)) return b } return 'rgb(255, 255, 255)' }
  const LIST_ROLE = /^(list|listbox|menu|tree|navigation)$/
  const feat = (el) => {
    const cs = getComputedStyle(el)
    const border = ['Top', 'Right', 'Bottom', 'Left'].filter((s) => parseFloat(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== 'none' && !transparent(cs[`border${s}Color`])).length
    const ownBg = !transparent(cs.backgroundColor) && cs.backgroundColor !== effBg(el.parentElement)
    const shadow = cs.boxShadow !== 'none'
    const role = el.getAttribute('role')
    const tag = el.tagName.toLowerCase()
    const framed = border >= 3 || ownBg || shadow
    // 單一欄位控件 = 輸入元素本身,或「有框、裝著一個輸入元素、高 ≤ 64」的外框(Input / Select 的殼);沒框的包層(工具列、表單列)不算
    const fieldControl = /^(input|textarea|select)$/.test(tag) || (framed && el.querySelectorAll('input:not([type=hidden]), textarea, select, [contenteditable="true"]').length === 1 && el.getBoundingClientRect().height <= 64)
    const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    // 自帶 py:清單第一個項目不貼清單頂(項目 = option / menuitem / treeitem / li / 連結)
    const firstItem = (LIST_ROLE.test(role ?? '') || /^(ul|ol|nav)$/.test(tag)) ? [...el.querySelectorAll('[role=option], [role^=menuitem], [role=treeitem], [role=listitem], li, a')].find(vis) : null
    const selfPad = !!firstItem && firstItem.getBoundingClientRect().top - el.getBoundingClientRect().top > 0.5
    // 控件 / 縮圖:按鈕 / 連結 / 勾選 / 進度條 / 頭像縮圖這類(規則 2 / 4 表的 element),有框有底色也不是 bounded region
    const control = /^(button|a|img)$/.test(tag) || /^(button|link|checkbox|radio|switch|tab|combobox|slider|progressbar|meter|spinbutton|separator|img)$/.test(role ?? '')
    return { dataTable: el.hasAttribute('data-data-table-outer'), border, ownBg, shadow, framed, role, tag, fieldControl, control, text, selfPad }
  }
  // 沒框的按鈕 / 連結不算一個「東西」(它的外框看不見,可能還用負邊距撐出列外),往裡找看得見的圖示或字
  const isThing = (f) => f.dataTable || f.framed || f.border >= 1 || f.text || f.fieldControl
    || /^(img|svg|canvas|video|iframe|hr|ul|ol|dl|table|nav|p|h1|h2|h3|h4|h5|h6|label)$/.test(f.tag)
    || /^(list|listbox|menu|menubar|tree|treegrid|table|grid|navigation|separator|radiogroup|group|alert|status|img)$/.test(f.role ?? '')
  // 有框 / 清單 / 控件 / 圖量外框;只有字的包層量內容框(包層的內距是間距不是內容)
  const boxedOf = (f) => f.dataTable || f.framed || f.border >= 1 || f.fieldControl || /^(ul|ol|nav|img|svg|canvas|video|iframe|hr)$/.test(f.tag) || /^(list|listbox|menu|tree|navigation|table|grid|treegrid|img)$/.test(f.role ?? '')
  const topOf = (el, f) => {
    const r = el.getBoundingClientRect()
    if (boxedOf(f)) return r.top
    const cs = getComputedStyle(el)
    return r.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop)
  }
  // 底邊(topOf 的對邊,同一個判法):有框 / 清單 / 控件 / 圖量外框;只有字的包層量內容框
  const bottomOf = (el, f) => {
    const r = el.getBoundingClientRect()
    if (boxedOf(f)) return r.bottom
    const cs = getComputedStyle(el)
    return r.bottom - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom)
  }
  // 捲動位置(2026-11-13):量「標頭底 → 第一個內容頂」的前提是標頭之後那塊裡的捲動容器都捲在最上面(對話區一進頁會自動捲到底)。
  //   scrollBody(body, 'top'):body 與它裡面每一層捲動過的容器立即捲回頂端(不走平滑捲動),回「捲之前」最大的捲動位置;
  //     'end' 只給 --selftest 對照組:把每一層捲得動的容器捲到底 = 重現「進頁自動捲到底」,而且不靠產品這一刻有沒有自動捲。
  //   scrollOffset(el, body):el 往上到 body(含)每一層「現在」的捲動位置取最大(top)、內容比該層高出多少取最大(overflow)—— 捲完讀回用。
  //     el 自己不算:它自己捲動只移動它的子孫,不移動它的頂邊。
  const scrollBody = (body, to = 'top') => {
    let was = 0
    for (const n of [body, ...body.querySelectorAll('*')]) {
      if (to === 'end' ? n.scrollHeight - n.clientHeight < 1 : n.scrollTop === 0) continue
      was = Math.max(was, Math.abs(n.scrollTop))
      n.scrollTo({ top: to === 'end' ? n.scrollHeight : 0, behavior: 'instant' })
    }
    return was
  }
  const scrollOffset = (el, body) => {
    let top = 0, overflow = 0
    for (let n = el; n && n !== body;) {
      n = n.parentElement
      if (!n) break
      top = Math.max(top, Math.abs(n.scrollTop))
      overflow = Math.max(overflow, n.scrollHeight - n.clientHeight)
    }
    return { top, overflow }
  }
  const findHeader =(header, headerText, nth) => [...document.querySelectorAll(header)].filter((el) => vis(el) && (!headerText || el.textContent.includes(headerText)))[nth]
  // 標頭之後那塊 = 同層下一個看得見的兄弟,沒有就往上找(最多三層)。往上遇到自己有框或底色的那一層就停:框外的東西不是框裡標頭的內容
  // (Breadcrumb「尺寸對照表」:只畫到標頭的示意框,修前走出框、把隔壁那一格當成它的內容區)
  // pickBody 是純函式:levels = 標頭自己、外面第一層、外面第二層,各給 next(那一層的下一塊,沒有 = null)與 framed(那一層自己有框或底色;標頭自己的不看)
  const pickBody = (levels) => {
    for (const [i, { next, framed }] of levels.entries()) {
      if (i && framed) return null
      if (next) return next
    }
    return null
  }
  const findBody = (h) => {
    const levels = []
    for (let node = h; node && levels.length < 3; node = node.parentElement) levels.push({ next: nextBlock(node), framed: feat(node).framed })
    return pickBody(levels)
  }
  // 那塊裡所有「看得見的東西」(遇到東西就停、不往裡找);skipSelf = 只看 root 的子孫(姊妹閘往無框清單裡找列內容時用)
  const collectThings = (root, { skipSelf = false } = {}) => {
    const things = []
    const visit = (el) => {
      if (!(el instanceof Element)) return
      const cs = getComputedStyle(el)
      if (cs.display === 'contents') { [...el.children].forEach(visit); return }
      if (!vis(el)) return
      if ((cs.position === 'absolute' || cs.position === 'fixed') && el !== root) return // 裝飾 / 捲軸 / 浮出的提示,不是內容流
      const f = feat(el)
      if (isThing(f) && !(skipSelf && el === root)) { things.push({ el, f, top: topOf(el, f) }); return }
      ;[...el.children].forEach(visit)
    }
    visit(root)
    return things
  }
  // 【更正 2026-11-14】2026-11-13(A5)在這裡加過 structuralInset / fillsWidth(量「外框撐不撐滿容器內容寬」與置中格的結構上內距);
  // 角色判法回到「有框就是 bounded」、置中格改量「在可用範圍正中」之後兩支都沒人用,拿掉(姊妹閘量左右 / 底用它自己的 insetOfBox)。
  // 標頭那一塊之後的下一塊(置中的格量「內容底 → 下一塊頂」用,例:新對話空白頁 → 輸入框):同層下一個看得見的兄弟,沒有回 null
  const nextBlock = (body) => { let s = body.nextElementSibling; while (s && !vis(s)) s = s.nextElementSibling; return s }
  // 標頭之後那一塊:CASES 寫了 body(選擇器)就用頁面上看得見的那一個(整頁狀態:全域標頭的下一塊是整列,指名主內容區),沒寫照 findBody
  const bodyFor = (h, sel) => (sel ? [...document.querySelectorAll(sel)].find(vis) ?? null : findBody(h))
  // 後面接 footer(layoutSpace.spec.md 規則 4 表第 1 列;user 2026-11-27 定 T6 乙):從容器往上走(最多 4 層,到外殼 role=dialog 那一層為止),
  // 每一層之後同層第一個看得見的兄弟 —— 是 DS 的 footer 帶(SurfaceFooter / PopoverFooter / DialogFooter / SheetFooter 都帶 data-slot="surface-footer")→ 回它;
  // 是別的東西 → 這個容器後面接的不是 footer,回 null。量的是畫面上「主體下面是不是 footer 帶」,不看主體與 footer 是不是同層兄弟(CSS 只認同層兄弟,
  // 包在捲動區裡的 Coachmark 主體在這裡量得到 footer —— 它照 user 原話不動,登記在 layout-body-edges 例外)
  const footerAfter = (body) => {
    for (let n = body, up = 0; n && up < 4; n = n.parentElement, up++) {
      let s = n.nextElementSibling
      // 略過看不見的與絕對定位的(捲軸、浮出的提示 —— 同 collectThings 的判法)
      while (s && (!vis(s) || /(absolute|fixed)/.test(getComputedStyle(s).position))) s = s.nextElementSibling
      if (s) return s.matches('[data-slot="surface-footer"]') ? s : null
      if (!n.parentElement || n.parentElement.matches('[role=dialog], [role=alertdialog], body')) return null
    }
    return null
  }
  // 看得見框的欄位 / 按鈕(規則 4 T4「直接碰到貼內容小容器自己的框、最後是看得見框的欄位 / 按鈕 → loose」;user 2026-11-27):
  // 輸入框外框,或有框 / 有底色的按鈕 / 下拉觸發點 / 連結鈕;勾選框 / 單選 / 開關(勾選列)不算,維持與頂同值
  // 「一串」的最後一筆不算這一格(總原則 ③ 第 3 條:跟在後面的「加一筆」那一排算一筆,底照一串 = 預設、不比縫窄;
  // 草案 5.2「篩選 / 排序…屬於一串同樣的條目,照韻律,不套這一格」)—— el 在 data-panel-add-row(DataTable 篩選 / 排序面板的「加一筆」那一排)裡就不算
  const framedControl = (f, el = null) => !!f && !/^(checkbox|radio|switch)$/.test(f.role ?? '')
    && !el?.closest?.('[data-panel-add-row]')
    && (f.fieldControl || (f.framed && (/^(button|a)$/.test(f.tag) || /^(button|combobox)$/.test(f.role ?? ''))))
  // 格子(layoutSpace.spec.md 總原則 ③ 第 2 條 (a)「同一種有框的格子橫著並排兩格以上」):回傳 el 裡同一橫排、同寬同高、左右不重疊的
  // 有框格子最多幾格(按鈕 / 欄位這類控件不算;看不見的不算)。看板的灰底格子靠這個認 —— 標 bounded 的那一層自己沒有外框時,
  // layout-body-edges 用它驗標記實不實、也用它把格子排在「一串」前面判(③ 第 4 條判的順序)【AI 推導 2026-12-05】
  // 有框的格子 / 條目(gridOf 與 layout-body-edges 的 framedAll 同讀):表格的外框線畫在最上層的 ::after,元素自己量不到邊框,先認標記(BL-681)
  const framedCell = (f) => (f.dataTable || f.framed) && !f.control && !f.fieldControl
  const gridOf = (el) => {
    const cells = [...el.querySelectorAll('*')].filter(vis).map((n) => ({ f: feat(n), r: n.getBoundingClientRect() }))
      .filter((c) => framedCell(c.f))
    let best = 0
    for (const c of cells) {
      const lefts = cells.filter((o) => Math.abs(o.r.top - c.r.top) <= 1 && Math.abs(o.r.width - c.r.width) <= 1 && Math.abs(o.r.height - c.r.height) <= 1)
        .map((o) => o.r.left).sort((a, b) => a - b)
      let n = 0, edge = -Infinity
      for (const l of lefts) if (l >= edge - 0.5) { n++; edge = l + c.r.width }
      best = Math.max(best, n)
    }
    return best
  }
  return { vis, transparent, effBg, LIST_ROLE, feat, isThing, boxedOf, topOf, bottomOf, scrollBody, scrollOffset, findHeader, pickBody, findBody, bodyFor, collectThings, nextBlock, footerAfter, framedControl, framedCell, gridOf }
}

/** 把 pageKit 裝進目前頁面(window.__layoutKit);每次換頁後、量之前呼叫。 */
export const installPageKit = (page) => page.evaluate(`window.__layoutKit = (${pageKit.toString()})()`)

/**
 * 頁面函式:找標頭 → 下一塊 → 頂邊最高的「看得見的東西」,回傳特徵與距離(角色由 Node 端 classifyFirst 判)。
 * scroll = 'top'(預設):先把那一塊裡捲動過的容器捲回頂端再找東西、量位置;'keep'(不捲)/ 'end'(捲到底)只給 --selftest 對照組。
 * 不論哪一種,量完都讀回第一個內容所在各層的捲動位置(scrolled;judge 要求是 0)。
 */
export const probeFirst = ({ header, headerText = null, nth = 0, scroll = 'top', body: bodySel = null, availableEnd = null, fullPage = false }) => {
  const K = window.__layoutKit
  const h = K.findHeader(header, headerText, nth)
  if (!h) return { err: `找不到標頭 ${header}${headerText ? `(含「${headerText}」)` : ''}` }
  const body = K.bodyFor(h, bodySel)
  if (!body) return { err: bodySel ? `找不到指名的那一塊 ${bodySel}` : '標頭之後沒有內容' }
  const scrolledBefore = scroll === 'keep' ? null : K.scrollBody(body, scroll)
  const things = K.collectThings(body)
  if (!things.length) return { err: '標頭之後找不到看得見的內容' }
  const minTop = Math.min(...things.map((t) => t.top))
  const pick = things.find((t) => t.top - minTop < 0.5)
  const host = pick.el.parentElement ?? pick.el
  const v = (name) => parseFloat(getComputedStyle(host).getPropertyValue(name))
  const round = (x) => Math.round(x * 10) / 10
  const cls = (pick.el.getAttribute('class') ?? '').split(/\s+/).slice(0, 4).join(' ')
  const f = pick.f
  // 置中的格用(CASES centered,量法見檔頭):最後一個內容(底最低的,同 topOf 的判法量底邊)→ 標頭那一塊之後的下一塊頂
  const bottomOf = (t) => K.bottomOf(t.el, t.f)
  const last = things.reduce((a, t) => (bottomOf(t) > bottomOf(a) + 0.5 ? t : a))
  const next = availableEnd === 'body' ? null : K.nextBlock(body)
  const nextCls = next ? (next.getAttribute('class') ?? '').split(/\s+/).slice(0, 3).join(' ') : ''
  // availableEnd = 'body'(那一塊之後沒有下一塊,例:主內容區):可用範圍到那一塊的內容框底
  const bodyCs = getComputedStyle(body)
  const bodyEnd = body.getBoundingClientRect().bottom - parseFloat(bodyCs.borderBottomWidth) - parseFloat(bodyCs.paddingBottom)
  // 整頁狀態(CASES fullPage):頁面上看得見的每一個 h1(字、在不在那一塊裡)、那一塊裡看得見的按鈕 / 連結的字、標題上方有沒有看得見的圖示或插圖
  const fullH1 = body.querySelector('h1')
  const fullPageGot = fullPage ? {
    h1s: [...document.querySelectorAll('h1')].filter(K.vis).map((e) => ({ text: (e.textContent ?? '').trim(), inBody: body.contains(e) })),
    actions: [...body.querySelectorAll('button, a[href], [role="button"]')].filter(K.vis).map((e) => (e.textContent ?? '').trim()),
    icon: !!fullH1 && [...body.querySelectorAll('svg, img')].some((e) => K.vis(e) && e.getBoundingClientRect().bottom <= fullH1.getBoundingClientRect().top),
  } : undefined
  // 捲完讀回:第一個內容往上到那一塊的每一層,量的當下捲在哪(scrolled)、內容比捲動區高出多少(scrollOverflow,只供列印與對照組的前提)
  const at = K.scrollOffset(pick.el, body)
  return {
    scrolled: round(at.top), scrollOverflow: round(at.overflow), scrolledBefore: scrolledBefore === null ? null : round(scrolledBefore),
    after: availableEnd === 'body' ? round(bodyEnd - bottomOf(last)) : next ? round(next.getBoundingClientRect().top - bottomOf(last)) : NaN,
    afterWhat: availableEnd === 'body' ? '那一塊的底' : next ? `<${next.tagName.toLowerCase()}${nextCls ? ` class="${nextCls}…"` : ''}>` : null,
    fullPageGot,
    gap: round(pick.top - h.getBoundingClientRect().bottom), f,
    loose: v('--layout-space-loose'), tight: v('--layout-space-tight'), bottom: v('--layout-space-bottom'),
    rootLoose: parseFloat(getComputedStyle(document.querySelector('#storybook-root') ?? document.documentElement).getPropertyValue('--layout-space-loose')),
    first: `<${f.tag}${f.role ? ` role=${f.role}` : ''}${f.dataTable ? ' data-data-table-outer' : ''}${cls ? ` class="${cls}…"` : ''}>「${(pick.el.textContent ?? '').trim().slice(0, 16)}」`,
  }
}

const noRunningAnimation = () => document.getAnimations().every((a) => a.playState !== 'running')

/**
 * 開到盤點那一處的狀態(開 story → 依 steps 點 → 等 waitFor 本身出現 → 指標移開 → 動畫跑完);成功回 null、失敗回 { err }。
 * 姊妹閘 header-content-sides-invariant.mjs(左 / 右 / 底)共用同一份導航,兩支量的是同一個畫面。
 */
export async function openCase(page, origin, c, density) {
  const url = `${origin}/iframe.html?id=${encodeURIComponent(c.story)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
  await openStory(page, url, { waitFor: c.waitFor ?? c.header, label: c.story })
  for (const s of c.steps ?? []) {
    if (s.press) { // 鍵盤步驟(例:樹狀表格的列選到後按 ArrowRight 展開,WAI-ARIA Treegrid)
      await page.keyboard.press(s.press)
      try { await page.waitForSelector(s.waitFor, { state: 'visible', timeout: 10_000 }) } catch { return { err: `按 ${s.press} 之後等不到 ${s.waitFor}` } }
      continue
    }
    const target = s.clickSelector
      ? page.locator(s.clickSelector).first()
      : page.locator('#storybook-root [role="treegrid"] [role="row"], #storybook-root [role="tree"] [role="treeitem"], #storybook-root button').filter({ hasText: new RegExp(`^\\s*${s.click.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`) }).first()
    if (!(await target.count())) return { err: `找不到要點的「${s.click ?? s.clickSelector}」` }
    await target.click()
    try { await page.waitForSelector(s.waitFor, { state: 'visible', timeout: 10_000 }) } catch { return { err: `點「${s.click ?? s.clickSelector}」之後等不到 ${s.waitFor}` } }
  }
  await page.mouse.move(0, 0)
  try { await page.waitForFunction(noRunningAnimation, null, { timeout: 10_000 }) } catch { return { err: '10 秒內動畫沒跑完' } }
  return null
}

/** 已經開到那一處之後量一次(同一頁可以重複量;scroll 見 probeFirst —— 預設先捲回頂端,--selftest (c) 才傳 'end')。 */
async function probeCase(page, c, { scroll = 'top' } = {}) {
  await installPageKit(page)
  const r = await page.evaluate(probeFirst, { header: c.header, headerText: c.headerText ?? null, nth: c.nth ?? 0, scroll, body: c.body ?? null, availableEnd: c.availableEnd ?? null, fullPage: !!c.fullPage })
  if (r.err) return r
  // 主區不放區段標題的那幾處:表格的名字只剩 aria-label(看得見的標題拿掉了)—— 量畫面上那張表格的讀屏名稱本身,不靠 waitFor 猜
  const tableNameGot = c.tableName ? await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((t) => t.getAttribute('aria-label') ?? '').filter(Boolean), c.waitFor) : undefined
  // 置中的格:judge 比「標頭底 → 內容頂」(gap)與「內容底 → 下一塊頂」(after);下一塊的稱呼優先用 CASES 寫的(例:輸入框),沒寫用 DOM 描述
  const centered = c.centered ? { centered: true, afterWhat: c.nextBlock ?? r.afterWhat, ...(c.minCenteredGap ? { minCenteredGap: c.minCenteredGap } : {}) } : {}
  return { ...r, ...centered, ...(c.unframed ? { unframed: true } : {}), ...(c.framed ? { framed: true } : {}), role: classifyFirst(r.f), tableName: c.tableName, tableNameGot, scroller: c.scroller, topException: c.topException, fullPage: c.fullPage }
}

/** 開到盤點那一處再量(一格的完整量法;對照用的腳本可以換視窗高度後呼叫同一支)。 */
export async function measureCase(page, origin, c, density) {
  // 寫了 viewport 的格(例:矮視窗那一格)開之前換視窗、量完還原;沒寫的照呼叫端當下的視窗(對照用的腳本可以先換高度再呼叫)
  if (c.viewport) await page.setViewportSize(c.viewport)
  try {
    const opened = await openCase(page, origin, c, density)
    return opened ?? await probeCase(page, c)
  } finally {
    if (c.viewport) await page.setViewportSize(DEFAULT_VIEWPORT)
  }
}

const freshSources = () => [...new Set([...CASES, ...BELOW_CONTENT_CASES].map(srcFile))].concat(['packages/design-system/src/components/Empty/empty.tsx', 'packages/design-system/src/components/Dialog/dialog.tsx', 'packages/design-system/src/tokens/layoutSpace/layoutSpace.css', 'packages/design-system/src/components/DataTable/data-table.tsx', 'packages/design-system/src/patterns/header-canonical/chrome-header.tsx', 'packages/design-system/src/components/Tabs/tabs.tsx', 'packages/design-system/src/components/AppShell/app-shell.tsx'])

/** --selftest (c) 試的視窗高(本閘正式量用 900):由高到矮,第一個讓對話真的捲得動的就用。2026-11-13 實測:第一則是我方氣泡那則 ≤ 600 就溢出、第一則是代理文字那則要 ≤ 300。 */
const OVERFLOW_HEIGHTS = [300, 240, 200, 160]

/**
 * --selftest (c):對話溢出對照(真建置、真瀏覽器)。對 CASES 裡登記 scroller 的每一格 × 兩密度:視窗縮矮到對話內容真的比捲動區高,同一頁量兩次 ——
 *   不先捲(把對話捲到底 = 進頁自動捲到底的那個狀態)→ 必須判成儀器失效、點名「對話沒有捲在最上面」,而且沒有任何一行指控產品;
 *   先捲到頂(正式量法)→ 讀回捲動位置 0、距離 = 該格的期望值(wantGap)、綠。
 * 前提自己量:捲到底之後讀回的捲動位置 > 0 才算造出溢出;試完每個高度都造不出 → 對照組不成立 → 回 false(不靠範例現在剛好多長)。
 * 輸出不印儀器失效的機讀標記(lib/gate-selftest-meta.mjs 看到標記就判這次自測儀器失效);真的開不起來才印。
 */
async function selftestOverflow() {
  if (!staticArg) requireFreshStorybookBuild(STATIC, freshSources())
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
  if (!browser) { await server.stop(); return true } // launchBrowserOrSkip 已印 SKIPPED-ENV / BROWSER-REQUIRED 判定並結束行程,不會走到這裡
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest (c):${msg}`); ok = false } }
  const plain = (list) => JSON.stringify(list).replaceAll(INSTRUMENT_FAIL_MARKER, '儀器失效')
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    for (const c of CASES.filter((x) => x.scroller)) for (const density of DENSITIES) {
      const where = `${c.id} @${density}`
      let shown = false
      for (const height of OVERFLOW_HEIGHTS) {
        await page.setViewportSize({ width: 1280, height })
        const opened = await openCase(page, server.origin, c, density)
        if (opened) { expect(false, `${where} 視窗高 ${height} 開不起來:${opened.err}`); shown = true; break }
        const stuck = { id: c.id, density, declared: c.role, ...(await probeCase(page, c, { scroll: 'end' })) }
        if (stuck.err) { expect(false, `${where} 視窗高 ${height} 沒量到:${stuck.err}`); shown = true; break }
        if (!(stuck.scrolled > TOL)) continue // 這個高度對話還裝得下、捲不動 → 換更矮的
        const stuckFailures = judge([stuck])
        expect(stuckFailures.length > 0 && stuckFailures.every((s) => s.includes(INSTRUMENT_FAIL_MARKER)) && stuckFailures.some((s) => s.includes(`${c.scroller}沒有捲在最上面`)),
          `${where} 視窗高 ${height}、${c.scroller}停在捲動位置 ${stuck.scrolled}(量到 ${stuck.gap}px)應只判成儀器失效「${c.scroller}沒有捲在最上面」、不指控產品,實得 ${plain(stuckFailures)}`)
        const atTop = { id: c.id, density, declared: c.role, ...(await probeCase(page, c)) }
        const topFailures = judge([atTop])
        expect(atTop.scrolled === 0 && Math.abs(atTop.gap - wantGap(atTop)) <= TOL && topFailures.length === 0,
          `${where} 視窗高 ${height}、先捲到頂應讀回 0、距離 = 期望值 ${wantGap(atTop)}、綠,實得 讀回 ${atTop.scrolled}、距離 ${atTop.gap}、${plain(topFailures)}`)
        console.log(`  (c) ${where}  視窗高 ${height}:${c.scroller}內容比捲動區高 ${stuck.scrollOverflow}px(進頁時捲動位置 ${stuck.scrolledBefore})`
          + `\n        不先捲(停在捲動位置 ${stuck.scrolled}):量到 ${stuck.gap}px → 判成儀器失效「${c.scroller}沒有捲在最上面」${stuckFailures.every((s) => s.includes(INSTRUMENT_FAIL_MARKER)) ? '、沒有指控產品' : '(另有指控產品的訊息 ✗)'}`
          + `\n        先捲到頂(從 ${atTop.scrolledBefore} 捲回、讀回 ${atTop.scrolled}):量到 ${atTop.gap}px(期望 ${wantGap(atTop)})→ ${topFailures.length ? '紅 ✗' : '綠'}`)
        shown = true
        break
      }
      expect(shown, `${where} 視窗高 ${OVERFLOW_HEIGHTS.join(' / ')} 都造不出溢出(${c.scroller}捲不動)—— 對照組不成立,這次自測沒有證明任何事`)
    }
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`)
    ok = false
  } finally { await closeBrowserBetweenRounds(browser); await server.stop() }
  console.log(ok ? '✅ header-first-gap selftest (c) 對話溢出對照 PASS' : '❌ header-first-gap selftest (c) 對話溢出對照 FAIL')
  return ok
}

/**
 * --selftest (d):整頁狀態對照(真建置、真瀏覽器)。CASES 裡登記 fullPage 的每一格 @md:同一頁先量現況(必須綠),再各弄壞一件事量一次、量完還原 ——
 *   注入 CSS 把包層改回置中(撐滿高、justify-content: center、上下內距 0 = 2026-11-26 的寫法)→ 必須紅「無框」;h1 換成 div → 必須紅「唯一的 h1」;
 *   藏起動作鈕 → 必須紅「一定附動作」;登記圖示的格(載入失敗)藏起圖示 → 必須紅「要有圖示」。
 *   每一種都不得判成儀器失效(量具真的看到了東西,只是產品壞了)。
 *   DS 自動擺(2026-12-12 BL-392;404、看板分頁、右側面板還沒選、側滑面板沒有底部列四格):從樣式表拿掉 layoutSpace.css「其他 DS 容器」那一條 → 必須紅「無框」,
 *   放回 → 綠;看板那格另把分頁面板換回 TabsContent 預設上外距(綠)、再拿掉「只有一個 Empty 就不給上外距」的 class(紅「無框」);
 *   側滑面板沒有底部列那格另塞一個底部列(紅「無框」)、拿掉(綠);有底部列那格拿掉底部列標記(紅「在可用範圍正中」)、放回(綠)。
 */
async function selftestFullPage() {
  if (!staticArg) requireFreshStorybookBuild(STATIC, freshSources())
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
  if (!browser) { await server.stop(); return true }
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest (d):${msg}`); ok = false } }
  const plain = (list) => JSON.stringify(list).replaceAll(INSTRUMENT_FAIL_MARKER, '儀器失效')
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    for (const c of CASES.filter((x) => x.fullPage)) {
      const density = 'md'
      const where = `${c.id} @${density}`
      const opened = await openCase(page, server.origin, c, density)
      if (opened) { expect(false, `${where} 開不起來:${opened.err}`); continue }
      const measureNow = async () => judge([{ id: c.id, density, declared: c.role, ...(await probeCase(page, c)) }]).filter((s) => !s.includes('密度沒套上'))
      const now = await measureNow()
      expect(now.length === 0, `${where} 現況應綠,實得 ${plain(now)}`)
      // ① 改回置中:主內容區裡的包層撐滿高、內容垂直置中、上下內距 0(= 2026-11-26 的寫法 `flex h-full flex-col items-center justify-center`)→ 頂距不再是 2 × bottom
      await page.addStyleTag({ content: '#app-shell-main > * { height: 100% !important; justify-content: center !important; padding-top: 0 !important; padding-bottom: 0 !important }' }).then((h) => h.evaluate((el) => el.setAttribute('data-selftest-d', '')))
      const centeredBack = await measureNow()
      expect(centeredBack.length > 0 && centeredBack.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)) && centeredBack.some((s) => s.includes('無框')), `${where} 包層改回置中應紅「無框」、不判儀器失效,實得 ${plain(centeredBack)}`)
      await page.evaluate(() => document.querySelectorAll('[data-selftest-d]').forEach((el) => el.remove()))
      // ② h1 換成 div(= 標題沒有 heading 語意)
      const h1Html = await page.evaluate(() => { const h = document.querySelector('#app-shell-main h1'); const html = h.outerHTML; const d = document.createElement('div'); d.className = h.className; d.textContent = h.textContent; d.setAttribute('data-selftest-d', ''); h.replaceWith(d); return html })
      const noH1 = await measureNow()
      expect(noH1.some((s) => s.includes('唯一的 h1') && !s.includes(INSTRUMENT_FAIL_MARKER)), `${where} h1 換成 div 應紅「唯一的 h1」,實得 ${plain(noH1)}`)
      await page.evaluate((html) => { const d = document.querySelector('[data-selftest-d]'); d.outerHTML = html }, h1Html)
      // ③ 藏起動作鈕
      await page.evaluate(() => document.querySelectorAll('#app-shell-main button').forEach((b) => { b.style.display = 'none'; b.setAttribute('data-selftest-hidden', '') }))
      const noAction = await measureNow()
      expect(noAction.some((s) => s.includes('一定附動作') && !s.includes(INSTRUMENT_FAIL_MARKER)), `${where} 藏起動作鈕應紅「一定附動作」,實得 ${plain(noAction)}`)
      await page.evaluate(() => document.querySelectorAll('[data-selftest-hidden]').forEach((b) => { b.style.display = ''; b.removeAttribute('data-selftest-hidden') }))
      // ④ 藏起圖示(只有登記圖示的格)
      if (c.fullPage.icon) {
        const setIcon = (value) => page.evaluate((v) => document.querySelectorAll('#app-shell-main svg').forEach((e) => { e.style.display = v }), value)
        await setIcon('none')
        const noIcon = await measureNow()
        expect(noIcon.some((s) => s.includes('要有圖示') && !s.includes(INSTRUMENT_FAIL_MARKER)), `${where} 藏起圖示應紅「要有圖示」,實得 ${plain(noIcon)}`)
        await setIcon('')
      }
      const restored = await measureNow()
      expect(restored.length === 0, `${where} 還原後應綠,實得 ${plain(restored)}`)
      console.log(`  (d) ${where}:現況綠 / 改回置中紅 ${centeredBack.length} 筆 / h1 換成 div 紅 / 藏起動作紅${c.fullPage.icon ? ' / 藏起圖示紅' : ''} / 還原綠`)
    }
    // 對話框主體只有空狀態(2026-11-27 H10):同一頁先量現況(綠),再拿掉「內層撐滿可視高」(ScrollArea fillY 的包層 min-height 與內層 min-h-full)
    // = 修前形狀:內層只有內容高、空狀態貼著主體頂 → 必須紅「在可用範圍正中」、不判儀器失效;還原後綠
    for (const c of CASES.filter((x) => x.id === 'dialog-empty-centered')) {
      const density = 'md'
      const where = `${c.id} @${density}`
      const opened = await openCase(page, server.origin, c, density)
      if (opened) { expect(false, `${where} 開不起來:${opened.err}`); continue }
      const measureNow = async () => judge([{ id: c.id, density, declared: c.role, ...(await probeCase(page, c)) }]).filter((s) => !s.includes('密度沒套上'))
      const now = await measureNow()
      expect(now.length === 0, `${where} 現況應綠,實得 ${plain(now)}`)
      // 用行內 important 拆:fillY 的 class 是 Tailwind 的 !important、住在 @layer utilities,注入的 <style> 沒有 layer → 分層的 important 勝過它
      //(CSS Cascade 5;2026-11-27 第一版用 <style> 拆不掉、對照組沒紅);行內 style 的 important 排在 layer 之前,拆得掉。包層同時改回 block(= fillX 的形狀)
      const noFillPatch = (on) => page.evaluate((on) => {
        const vp = document.querySelector('[role="dialog"] [data-dialog-body] [data-radix-scroll-area-viewport]')
        for (const el of [vp?.firstElementChild, vp?.querySelector('[data-layout-body]')]) {
          if (!el) continue
          if (on) { el.style.setProperty('min-height', '0px', 'important'); if (el === vp.firstElementChild) el.style.setProperty('display', 'block', 'important') }
          else { el.style.removeProperty('min-height'); el.style.removeProperty('display') }
        }
      }, on)
      await noFillPatch(true)
      const noFill = await measureNow()
      expect(noFill.length > 0 && noFill.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)) && noFill.some((s) => s.includes('在可用範圍正中')), `${where} 拿掉內層撐滿應紅「在可用範圍正中」、不判儀器失效,實得 ${plain(noFill)}`)
      await noFillPatch(false)
      const restored = await measureNow()
      expect(restored.length === 0, `${where} 還原後應綠,實得 ${plain(restored)}`)
      console.log(`  (d) ${where}:現況綠 / 拿掉內層撐滿紅 ${noFill.length} 筆 / 還原綠`)
    }
    // 兩種設定對話框的空狀態(2026-12-01 BL-151):同一頁先量現況(綠),再造各自的修前形狀 → 必紅「在可用範圍正中」、不判儀器失效;還原後綠。
    //   分頁那一則:撐滿層改回 block(= layoutSpace.css 只認「Empty 是直接子元素」時,分頁面板那一層不會被置中);
    //   右欄那一則:拿掉右欄 ScrollArea fillY 的包層撐滿與內層 min-h-full(= 修前範例的右欄)。都用行內 important(理由同上一段)。
    for (const c of CASES.filter((x) => x.id === 'dialog-tab-empty-centered' || x.id === 'dialog-column-empty-centered')) {
      const density = 'md'
      const where = `${c.id} @${density}`
      const opened = await openCase(page, server.origin, c, density)
      if (opened) { expect(false, `${where} 開不起來:${opened.err}`); continue }
      const measureNow = async () => judge([{ id: c.id, density, declared: c.role, ...(await probeCase(page, c)) }]).filter((s) => !s.includes('密度沒套上'))
      const now = await measureNow()
      expect(now.length === 0, `${where} 現況應綠,實得 ${plain(now)}`)
      const tabCase = c.id === 'dialog-tab-empty-centered'
      const patch = (on) => page.evaluate(({ on, tabCase }) => {
        const vp = document.querySelector('[role="dialog"] [data-empty]')?.closest('[data-radix-scroll-area-viewport]')
        const layer = vp?.querySelector('[data-layout-body]')
        const els = tabCase ? [layer] : [vp?.firstElementChild, layer]
        for (const el of els) {
          if (!el) continue
          if (!on) { el.style.removeProperty('min-height'); el.style.removeProperty('display'); continue }
          if (tabCase) el.style.setProperty('display', 'block', 'important')
          else { el.style.setProperty('min-height', '0px', 'important'); if (el === vp.firstElementChild) el.style.setProperty('display', 'block', 'important') }
        }
        return !!layer
      }, { on, tabCase })
      const found = await patch(true)
      expect(found, `${where} 找不到空狀態所在的撐滿層([data-empty] 往上的 ScrollArea viewport 裡的 [data-layout-body])—— 對照組沒造成`)
      const broken = await measureNow()
      expect(broken.length > 0 && broken.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)) && broken.some((s) => s.includes('在可用範圍正中')), `${where} ${tabCase ? '撐滿層改回 block(分頁面板不被認出)' : '拿掉右欄撐滿'}應紅「在可用範圍正中」、不判儀器失效,實得 ${plain(broken)}`)
      await patch(false)
      const restored = await measureNow()
      expect(restored.length === 0, `${where} 還原後應綠,實得 ${plain(restored)}`)
      console.log(`  (d) ${where}:現況綠 / ${tabCase ? '撐滿層改回 block' : '拿掉右欄撐滿'}紅 ${broken.length} 筆 / 還原綠`)
      if (tabCase) {
        // 修前的另一半:包著主體的 <Tabs> 那一層只有內容高(DialogContent 的「中間層撐滿」拿掉)→ 上下都只剩容器內距、仍相等 —— 必紅「主體沒撐滿」
        const grow = (on) => page.evaluate((on) => {
          const body = document.querySelector('[role="dialog"] [data-dialog-body]')
          const wrap = body?.parentElement
          if (!wrap || wrap.getAttribute('role') === 'dialog') return false
          // = 修前 Tabs Root 的 flex(tabs.tsx 只寫 flex 容器、沒有撐滿:0 1 auto)
          if (on) wrap.style.setProperty('flex', '0 1 auto', 'important'); else wrap.style.removeProperty('flex')
          return true
        }, on)
        expect(await grow(true), `${where} 找不到包著 DialogBody 的中間層 —— 對照組沒造成`)
        const hugging = await measureNow()
        expect(hugging.some((s) => s.includes('主體沒撐滿')) && hugging.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)), `${where} 中間層不撐滿應紅「主體沒撐滿」、不判儀器失效,實得 ${plain(hugging)}`)
        await grow(false)
        const back = await measureNow()
        expect(back.length === 0, `${where} 還原後應綠,實得 ${plain(back)}`)
        console.log(`  (d) ${where}:中間層不撐滿紅 ${hugging.length} 筆 / 還原綠`)
      }
    }
    // DS 自動擺(2026-12-12 BL-392;同日右側面板改靠上、加側滑面板沒有底部列):同一頁先量現況(綠),再從樣式表裡拿掉 layoutSpace.css「其他 DS 容器」
    // 那一條(選擇器同時含 [data-app-shell-main-column] 與 [data-sheet-body] 的那一條;tabs.tsx 上外距那兩條是 Tailwind 產生的 class,選擇器帶反斜線跳脫,不算在內)
    // = 修前:Empty 沒傳 placement 就沒有上下留白 → 必紅「無框」、不判儀器失效;放回後綠。
    // 看板那一格另驗 TabsContent 的「只有一個 Empty 就不給上外距」(tabs.tsx):範例寫了 mt-0,換回預設上外距仍綠,再拿掉那個 class → 紅
    const dsRules = (restore) => page.evaluate((restore) => {
      if (restore) { const saved = window.__dsAutoSaved ?? []; for (const s of saved) s.parent.insertRule(s.text, s.index); window.__dsAutoSaved = []; return saved.length }
      const found = []
      const walk = (parent) => { for (let i = 0; i < parent.cssRules.length; i++) { const r = parent.cssRules[i]; if (r instanceof CSSStyleRule) { if (r.selectorText.includes('[data-app-shell-main-column]') && r.selectorText.includes('[data-sheet-body]') && !r.selectorText.includes('\\[')) found.push({ parent, index: i, text: r.cssText }) } else if (r.cssRules) walk(r) } }
      for (const sheet of document.styleSheets) { try { walk(sheet) } catch { /* 跨來源樣式表讀不到 cssRules,不是這幾條的住處 */ } }
      for (const s of [...found].reverse()) s.parent.deleteRule(s.index)
      window.__dsAutoSaved = found
      return found.length
    }, restore)
    for (const c of CASES.filter((x) => ['appshell-full-page-404', 'appshell-board-tab-empty', 'appshell-aside-empty-top', 'sheet-empty-no-footer'].includes(x.id))) {
      const density = 'md'
      const where = `${c.id} @${density}`
      const opened = await openCase(page, server.origin, c, density)
      if (opened) { expect(false, `${where} 開不起來:${opened.err}`); continue }
      const measureNow = async () => judge([{ id: c.id, density, declared: c.role, ...(await probeCase(page, c)) }]).filter((s) => !s.includes('密度沒套上'))
      const now = await measureNow()
      expect(now.length === 0, `${where} 現況應綠,實得 ${plain(now)}`)
      const removed = await dsRules(false)
      expect(removed > 0, `${where} 樣式表裡找不到 layoutSpace.css「其他 DS 容器」那一條(選擇器同時含 [data-app-shell-main-column] 與 [data-sheet-body])—— 對照組沒造成`)
      const broken = await measureNow()
      const wantMsg = '無框'
      expect(broken.length > 0 && broken.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)) && broken.some((s) => s.includes(wantMsg)), `${where} 拿掉 DS 自動擺應紅「${wantMsg}」、不判儀器失效,實得 ${plain(broken)}`)
      expect((await dsRules(true)) === removed, `${where} 放回的規則數與拿掉的不同`)
      const restored = await measureNow()
      expect(restored.length === 0, `${where} 放回後應綠,實得 ${plain(restored)}`)
      console.log(`  (d) ${where}:現況綠 / 拿掉 DS 自動擺(${removed} 條)紅 ${broken.length} 筆 / 放回綠`)
      if (c.id === 'sheet-empty-no-footer') {
        // 有沒有底部列是這一格的判準本身:在側滑面板最後塞一個帶 data-sheet-footer 的底部列(= 有底部列的形狀)→ 置中 → 必紅「無框」;拿掉 → 綠
        const footer = (on) => page.evaluate((on) => {
          const dlg = document.querySelector('[role="dialog"]')
          if (!dlg) return false
          if (on) { const f = document.createElement('div'); f.setAttribute('data-sheet-footer', ''); f.setAttribute('data-probe-footer', ''); f.style.height = '64px'; f.style.flex = 'none'; dlg.appendChild(f); return true }
          const f = dlg.querySelector('[data-probe-footer]'); f?.remove(); return !!f
        }, on)
        expect(await footer(true), `${where} 找不到側滑面板 —— 對照組沒造成`)
        const withFooter = await measureNow()
        expect(withFooter.some((s) => s.includes('無框')) && withFooter.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)), `${where} 塞一個底部列(= 置中)應紅「無框」、不判儀器失效,實得 ${plain(withFooter)}`)
        expect(await footer(false), `${where} 拿掉塞進去的底部列沒成功`)
        const back = await measureNow()
        expect(back.length === 0, `${where} 拿掉塞進去的底部列後應綠,實得 ${plain(back)}`)
        console.log(`  (d) ${where}:塞一個底部列紅 ${withFooter.length} 筆 / 拿掉綠`)
      }
      if (c.id !== 'appshell-board-tab-empty') continue
      const HAS = '[[data-app-shell-main-column]>main>&]:has-[>[data-empty]:not([data-empty-placement]):only-child]:mt-0', DEF = 'mt-[var(--layout-space-tight)]'
      const mt = (mode) => page.evaluate(({ mode, HAS, DEF }) => {
        const tp = document.querySelector('#app-shell-main [role="tabpanel"]:not([hidden])')
        if (!tp) return false
        if (mode === 'default') { // = consumer 沒寫 mt-0:TabsContent 預設上外距 + 「只有一個 Empty 就不給」那個 class 都在
          if (!tp.classList.contains('mt-0') || !tp.classList.contains(HAS)) return false
          tp.classList.remove('mt-0'); tp.classList.add(DEF); return true
        }
        if (mode === 'noHas') { if (!tp.classList.contains(HAS)) return false; tp.classList.remove(HAS); return true }
        tp.classList.remove(DEF); tp.classList.add('mt-0', HAS); return true
      }, { mode, HAS, DEF })
      expect(await mt('default'), `${where} 分頁面板上找不到 mt-0 或 TabsContent 的「${HAS}」—— 對照組沒造成`)
      const asDefault = await measureNow()
      expect(asDefault.length === 0, `${where} 分頁面板換回 TabsContent 預設上外距(consumer 沒寫 mt-0)仍應綠(只有一個 Empty 就不給上外距),實得 ${plain(asDefault)}`)
      expect(await mt('noHas'), `${where} 拿掉「${HAS}」沒成功 —— 對照組沒造成`)
      const stacked = await measureNow()
      expect(stacked.some((s) => s.includes('無框')) && stacked.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)), `${where} 預設上外距疊在空狀態上面應紅「無框」、不判儀器失效,實得 ${plain(stacked)}`)
      await mt('restore')
      const back = await measureNow()
      expect(back.length === 0, `${where} 還原後應綠,實得 ${plain(back)}`)
      console.log(`  (d) ${where}:預設上外距 + 只有 Empty 不給上外距綠 / 拿掉那個 class 紅 ${stacked.length} 筆 / 還原綠`)
    }
    // 跟著內容高的對話框主體只有空狀態(2026-12-12):現況綠(頂距 bottom);拿掉 DialogContent 的 data-dialog-height(= 修前認不出跟著內容,
    // 主體回到置中規則的上下 tight)→ 必紅「有框、高度跟著內容」、不判儀器失效;放回 → 綠。證明 layoutSpace.css 那一條真的靠這個標記判
    for (const c of CASES.filter((x) => x.id === 'dialog-hug-empty')) {
      const density = 'md'
      const where = `${c.id} @${density}`
      const opened = await openCase(page, server.origin, c, density)
      if (opened) { expect(false, `${where} 開不起來:${opened.err}`); continue }
      const measureNow = async () => judge([{ id: c.id, density, declared: c.role, ...(await probeCase(page, c)) }]).filter((s) => !s.includes('密度沒套上'))
      const now = await measureNow()
      expect(now.length === 0, `${where} 現況應綠,實得 ${plain(now)}`)
      const mark = (on) => page.evaluate((on) => {
        const dlg = document.querySelector(on ? '[role="dialog"][data-probe-unmarked]' : '[role="dialog"][data-dialog-height="hug"]')
        if (!dlg) return false
        if (on) { dlg.removeAttribute('data-probe-unmarked'); dlg.setAttribute('data-dialog-height', 'hug') } else { dlg.removeAttribute('data-dialog-height'); dlg.setAttribute('data-probe-unmarked', '') }
        return true
      }, on)
      expect(await mark(false), `${where} 找不到 data-dialog-height="hug" 的對話框 —— 對照組沒造成`)
      const unmarked = await measureNow()
      expect(unmarked.some((s) => s.includes('有框、高度跟著內容')) && unmarked.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)), `${where} 拿掉 data-dialog-height(= 修前)應紅「有框、高度跟著內容」、不判儀器失效,實得 ${plain(unmarked)}`)
      expect(await mark(true), `${where} 放回 data-dialog-height 沒成功`)
      const back = await measureNow()
      expect(back.length === 0, `${where} 放回後應綠,實得 ${plain(back)}`)
      console.log(`  (d) ${where}:現況綠 / 拿掉 data-dialog-height 紅 ${unmarked.length} 筆 / 放回綠`)
    }
    // 有底部列的側滑面板(2026-12-12):現況置中綠;拿掉底部列的 data-sheet-footer 標記(= layoutSpace.css 認成沒有底部列)→ 靠上 → 必紅「在可用範圍正中」、
    // 不判儀器失效;放回 → 綠。證明「有底部列 → 照舊置中」這一半真的靠底部列判
    for (const c of CASES.filter((x) => x.id === 'sheet-empty-with-footer')) {
      const density = 'md'
      const where = `${c.id} @${density}`
      const opened = await openCase(page, server.origin, c, density)
      if (opened) { expect(false, `${where} 開不起來:${opened.err}`); continue }
      const measureNow = async () => judge([{ id: c.id, density, declared: c.role, ...(await probeCase(page, c)) }]).filter((s) => !s.includes('密度沒套上'))
      const now = await measureNow()
      expect(now.length === 0, `${where} 現況應綠,實得 ${plain(now)}`)
      const mark = (on) => page.evaluate((on) => {
        const f = document.querySelector(on ? '[role="dialog"] [data-probe-unmarked]' : '[role="dialog"] [data-sheet-footer]')
        if (!f) return false
        if (on) { f.removeAttribute('data-probe-unmarked'); f.setAttribute('data-sheet-footer', '') } else { f.removeAttribute('data-sheet-footer'); f.setAttribute('data-probe-unmarked', '') }
        return true
      }, on)
      expect(await mark(false), `${where} 找不到底部列的 data-sheet-footer —— 對照組沒造成`)
      const unmarked = await measureNow()
      expect(unmarked.some((s) => s.includes('在可用範圍正中')) && unmarked.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)), `${where} 拿掉底部列標記(= 認成沒有底部列、靠上)應紅「在可用範圍正中」、不判儀器失效,實得 ${plain(unmarked)}`)
      expect(await mark(true), `${where} 放回底部列標記沒成功`)
      const back = await measureNow()
      expect(back.length === 0, `${where} 放回後應綠,實得 ${plain(back)}`)
      console.log(`  (d) ${where}:現況綠 / 拿掉底部列標記紅 ${unmarked.length} 筆 / 放回綠`)
    }
    // 有底部區的右側面板(2026-12-12 規格核對必修):現況置中綠;拿掉底部區的 data-app-shell-aside-footer 標記(= layoutSpace.css 認成沒有底部區)
    // → 靠上 → 必紅「在可用範圍正中」、不判儀器失效;放回 → 綠。證明右側面板「有底部區 → 置中」真的靠底部區判
    for (const c of CASES.filter((x) => x.id === 'appshell-aside-empty-with-footer')) {
      const density = 'md'
      const where = `${c.id} @${density}`
      const opened = await openCase(page, server.origin, c, density)
      if (opened) { expect(false, `${where} 開不起來:${opened.err}`); continue }
      const measureNow = async () => judge([{ id: c.id, density, declared: c.role, ...(await probeCase(page, c)) }]).filter((s) => !s.includes('密度沒套上'))
      const now = await measureNow()
      expect(now.length === 0, `${where} 現況應綠,實得 ${plain(now)}`)
      const mark = (on) => page.evaluate((on) => {
        const f = document.querySelector(on ? '[data-probe-unmarked-aside-footer]' : '[data-app-shell-aside-footer]')
        if (!f) return false
        if (on) { f.removeAttribute('data-probe-unmarked-aside-footer'); f.setAttribute('data-app-shell-aside-footer', '') } else { f.removeAttribute('data-app-shell-aside-footer'); f.setAttribute('data-probe-unmarked-aside-footer', '') }
        return true
      }, on)
      expect(await mark(false), `${where} 找不到底部區的 data-app-shell-aside-footer —— 對照組沒造成`)
      const unmarked = await measureNow()
      expect(unmarked.some((s) => s.includes('在可用範圍正中')) && unmarked.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)), `${where} 拿掉底部區標記(= 認成沒有底部區、靠上)應紅「在可用範圍正中」、不判儀器失效,實得 ${plain(unmarked)}`)
      expect(await mark(true), `${where} 放回底部區標記沒成功`)
      const back = await measureNow()
      expect(back.length === 0, `${where} 放回後應綠,實得 ${plain(back)}`)
      console.log(`  (d) ${where}:現況綠 / 拿掉底部區標記紅 ${unmarked.length} 筆 / 放回綠`)
    }
    // 矮視窗的新對話空白頁(2026-12-12 規格核對必修):現況置中綠;注入修前(9a6a1c84)的做法 —— framed 的上下內距各 bottom
    // → 撐滿層的高由內容算、上 bottom 下剩一點 → 必紅「在可用範圍正中」、不判儀器失效;拿掉注入 → 綠。證明這一格量得到「矮視窗因留白溢出」
    for (const c of CASES.filter((x) => x.id === 'agentpanel-new-conversation-short')) {
      const density = 'md'
      const where = `${c.id} @${density}`
      await page.setViewportSize(c.viewport)
      try {
        const opened = await openCase(page, server.origin, c, density)
        if (opened) { expect(false, `${where} 開不起來:${opened.err}`); continue }
        const measureNow = async () => judge([{ id: c.id, density, declared: c.role, ...(await probeCase(page, c)) }]).filter((s) => !s.includes('密度沒套上'))
        const now = await measureNow()
        expect(now.length === 0, `${where} 現況應綠,實得 ${plain(now)}`)
        const style = await page.addStyleTag({ content: '[data-empty-placement="framed"] { padding-block: var(--layout-space-bottom) !important }' })
        const injected = await measureNow()
        await style.evaluate((el) => el.remove())
        expect(injected.some((s) => s.includes('在可用範圍正中')) && injected.every((s) => !s.includes(INSTRUMENT_FAIL_MARKER)), `${where} 注入修前的上下內距(各 bottom)應紅「在可用範圍正中」、不判儀器失效,實得 ${plain(injected)}`)
        const back = await measureNow()
        expect(back.length === 0, `${where} 拿掉注入後應綠,實得 ${plain(back)}`)
        console.log(`  (d) ${where}:視窗 ${c.viewport.width}×${c.viewport.height} 現況綠 / 注入修前上下內距紅 ${injected.length} 筆 / 拿掉綠`)
      } finally { await page.setViewportSize(DEFAULT_VIEWPORT) }
    }
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`)
    ok = false
  } finally { await closeBrowserBetweenRounds(browser); await server.stop() }
  console.log(ok ? '✅ header-first-gap selftest (d) 整頁狀態對照 PASS' : '❌ header-first-gap selftest (d) 整頁狀態對照 FAIL')
  return ok
}

// ══ 空狀態上方是別的內容(2026-12-09;empty.spec.md「垂直定位」判準)══
// 保證:空狀態取代的那一塊,上緣是別的內容(不是容器自己的邊)→ 算無框 → 靠上:上方那個內容的底 → 空狀態內容的頂 = 2 × `--layout-space-bottom`,
//       空狀態內容的底 → 空狀態外框的底也是 2 × bottom(上下各一段,由 Empty placement="page" 給);不置中。
// 與 CASES 分開:CASES 量「標頭底 → 第一個東西」,這裡的基準是空狀態上方那個內容的底(例:邀請欄),姊妹閘(左右 / 底)不讀這一份。
// 出處:user 2026-12-09 定判準(原話逐字住 empty.spec.md「垂直定位」);修前規格只看「容器有沒有外框」,對話框有框 → 會被讀成置中,
//       清單清空後空狀態掛在邀請欄與頁尾的正中、看起來偏下,沒有任何閘量這個形狀。
// 量法(幾何):空狀態 = empty 選擇器;上方的內容 = 它前面最近一個看得見的兄弟(裡面要找得到 aboveHas,認得出是登記的那一塊);
//   空狀態內容的頂 / 底 = 它看得見的子元素的最高頂 / 最低底(Empty 自己的上下內距是間距,不算內容);bottom 從空狀態本身讀。
// 對照組(--selftest e):判定表;頁面上把空狀態改成「撐滿剩下的高、垂直置中、上下內距 0」(= 讀成有框的寫法)→ 紅「置中」;
//   在空狀態上面再疊一段清單間距 → 紅;拿掉上方的內容 → 儀器失效(不是這一格要量的形狀);還原 → 綠;
//   登記 frame 的格:卡片底內距改回 loose(= BL-401 修前)→ 紅「卡片框」,還原 → 綠。真建置對照:修前建置(卡片沒寫 pb-0)跑本閘 → 兩格紅 112 / 120。
export const BELOW_CONTENT_CASES = [
  { id: 'dialog-list-emptied-below-invite', story: 'design-system-patterns-item-anatomy--row-removal-focus-empty', empty: '[role="dialog"] [data-empty]', aboveHas: 'input[type="email"]', aboveName: '邀請欄',
    src: `${DS}patterns/element-anatomy/item-anatomy.stories.tsx#ShareMembersDialog`, label: '分享對話框:邀請欄下面的成員清單清空 → 空狀態靠上(邀請欄底 → 空狀態頂 = 2 × bottom),不置中' },
  // 自己寫的有框卡片(BL-401,2026-12-10):搜尋框 + 清單的卡片搜不到 → 空狀態是卡片最後一塊;另量「空狀態內容底 → 卡片框」= 2 × bottom
  // (empty.spec.md「每一列怎麼做到」自己寫的有框卡片那一條:卡片底內距寫 0,不疊卡片自己的內距)。frame = 往上第一個上下都有框線的祖先(卡片)。
  // 進頁是有清單的狀態,先在搜尋框打一個搜不到的字(type)才出現空狀態;空狀態在 aria-live 包層裡,上方的內容在上一層(probe 往上找)。
  { id: 'card-search-no-results-conversation', story: 'design-system-patterns-item-anatomy--row-end-positions', type: { into: 'input[aria-label="搜尋對話"]', text: '找不到的關鍵字' },
    empty: 'div:has(input[aria-label="搜尋對話"]) > [aria-live] > [data-empty]', aboveHas: 'input[aria-label="搜尋對話"]', aboveName: '搜尋框', frame: true,
    src: `${DS}patterns/element-anatomy/item-anatomy.stories.tsx#ConversationPanel`, label: '對話面板(自己寫的卡片)搜不到 → 空狀態靠上,下面到卡片框 = 2 × bottom(卡片底內距 0)' },
  { id: 'card-search-no-results-notification', story: 'design-system-patterns-item-anatomy--row-end-positions', type: { into: 'input[aria-label="搜尋通知"]', text: '找不到的關鍵字' },
    empty: 'div:has(input[aria-label="搜尋通知"]) > [aria-live] > [data-empty]', aboveHas: 'input[aria-label="搜尋通知"]', aboveName: '搜尋框', frame: true,
    src: `${DS}patterns/element-anatomy/item-anatomy.stories.tsx#NotificationPanel`, label: '通知面板(自己寫的卡片)搜不到 → 空狀態靠上,下面到卡片框 = 2 × bottom(卡片底內距 0)' },
]

/** 頁面端:量空狀態與它上方那個內容的距離。 */
function probeBelowContent({ empty, aboveHas, frame }) {
  const r1 = (n) => Math.round(n * 10) / 10
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.matches('.sr-only, [hidden]') }
  const E = [...document.querySelectorAll(empty)].find(vis)
  if (!E) return { err: `找不到看得見的空狀態(${empty})` }
  // 上方的內容 = 前面最近一個看得見的兄弟;這一層沒有(空狀態被包在 aria-live 這類包層裡)就往上一層找
  let above = null
  for (let node = E; node && node !== document.body && !above; node = node.parentElement) {
    let sib = node.previousElementSibling
    while (sib && !vis(sib)) sib = sib.previousElementSibling
    above = sib
  }
  const kids = [...E.children].filter(vis)
  if (!kids.length) return { err: '空狀態裡沒有看得見的內容' }
  const top = Math.min(...kids.map((k) => k.getBoundingClientRect().top))
  const bottom = Math.max(...kids.map((k) => k.getBoundingClientRect().bottom))
  const er = E.getBoundingClientRect()
  // 可用範圍的底 = 空狀態所在那一層的內容框底(置中時上下兩段會相等,訊息拿來點名)
  const host = E.parentElement
  const hs = getComputedStyle(host)
  const hostBottom = host.getBoundingClientRect().bottom - (parseFloat(hs.paddingBottom) || 0) - (parseFloat(hs.borderBottomWidth) || 0)
  // frame:往上第一個上下都有框線的祖先(自己寫的卡片);空狀態內容底 → 框線內緣
  let frameEl = null
  if (frame) for (let a = E.parentElement; a && a !== document.body; a = a.parentElement) {
    const cs = getComputedStyle(a)
    if ((parseFloat(cs.borderTopWidth) || 0) > 0 && (parseFloat(cs.borderBottomWidth) || 0) > 0) { frameEl = a; break }
  }
  return {
    hasAbove: !!above,
    aboveIsRegistered: !!above && (above.matches(aboveHas) || !!above.querySelector(aboveHas)),
    gap: above ? r1(top - above.getBoundingClientRect().bottom) : NaN,
    below: r1(er.bottom - bottom),
    after: r1(hostBottom - bottom),
    frameGap: !frame ? null : frameEl ? r1(frameEl.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(frameEl).borderBottomWidth) || 0) - bottom) : NaN,
    bottom: parseFloat(getComputedStyle(E).getPropertyValue('--layout-space-bottom')),
    density: document.documentElement.dataset.density ?? null,
  }
}

/** 判定(純函式):rows = [{ id, density, aboveName, hasAbove, aboveIsRegistered, gap, below, after, bottom, err }] → 失敗訊息。 */
export function judgeBelowContent(rows) {
  const r1 = (n) => Math.round(n * 10) / 10
  const failures = []
  for (const r of rows) {
    const where = `${r.id} @${r.density}`
    if (r.err) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} ${r.err}`); continue }
    if (!r.hasAbove || !r.aboveIsRegistered) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 空狀態上方找不到登記的那個內容(${r.aboveName})—— 範例換了形狀,這一格量的是「上方還有別的內容」`); continue }
    if (r.pageDensity !== r.density) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 密度沒套上(要 ${r.density},讀回 ${r.pageDensity})`); continue }
    if (!(r.bottom > 0)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到 --layout-space-bottom`); continue }
    if (![r.gap, r.below, r.after].every(Number.isFinite)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 距離沒量到(${r.gap} / ${r.below} / ${r.after})`); continue }
    if (r.frame && !Number.isFinite(r.frameGap)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 往上找不到上下都有框線的卡片(登記了 frame,量的是「空狀態內容底 → 卡片框」)`); continue }
    const want = 2 * r.bottom
    const rule = 'empty.spec.md「垂直定位」:空狀態那一塊有一邊是別的內容 → 無框 → 靠上、上下各 2 × bottom,寫法 <Empty placement="page">'
    if (Math.abs(r.gap - want) > TOL) {
      const centered = Math.abs(r.gap - r.after) <= TOL
      failures.push(`${where} ${r.aboveName}底 → 空狀態頂 = ${r.gap}px,應 ${want}(${rule})${centered ? ` —— 現在是在剩下的高度裡置中(上下各 ${r.gap}):上緣是${r.aboveName}、不是框,置中會被看成偏下` : ''}`)
    } else if (Math.abs(r.below - want) > TOL) {
      failures.push(`${where} 空狀態內容底 → 空狀態外框底 = ${r.below}px,應 ${want}(${rule})`)
    } else if (r.frame && Math.abs(r.frameGap - want) > TOL) {
      failures.push(`${where} 空狀態內容底 → 卡片框 = ${r.frameGap}px,應 ${want}(empty.spec.md「每一列怎麼做到」自己寫的有框卡片:靠上的空狀態是最後一塊時卡片底內距寫 0,下面那一段只由 Empty 給;多出 ${r1(r.frameGap - want)} = 卡片自己的底內距疊上去了)`)
    }
  }
  return failures
}

async function measureBelowContent(page, origin, c, density) {
  const url = `${origin}/iframe.html?id=${encodeURIComponent(c.story)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
  await openStory(page, url, { waitFor: c.type ? c.type.into : c.empty, label: c.story })
  if (c.type) {
    await page.fill(c.type.into, c.type.text)
    try { await page.waitForSelector(c.empty, { timeout: 10_000 }) } catch { return { id: c.id, density, aboveName: c.aboveName, frame: !!c.frame, err: `在${c.aboveName}打「${c.type.text}」後 10 秒內沒出現空狀態(${c.empty})` } }
  }
  await page.mouse.move(0, 0)
  try { await page.waitForFunction(noRunningAnimation, null, { timeout: 10_000 }) } catch { return { id: c.id, density, aboveName: c.aboveName, frame: !!c.frame, err: '10 秒內動畫沒跑完' } }
  return probeBelowContentRow(page, c, density)
}
async function probeBelowContentRow(page, c, density) {
  const r = await page.evaluate(probeBelowContent, { empty: c.empty, aboveHas: c.aboveHas, frame: !!c.frame })
  const { density: pageDensity, ...rest } = r
  return { id: c.id, density, aboveName: c.aboveName, frame: !!c.frame, pageDensity, ...rest }
}

function selftestBelowContentTable() {
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest (e):${msg}`); ok = false } }
  const row = (over) => ({ id: 'x', density: 'md', pageDensity: 'md', aboveName: '邀請欄', hasAbove: true, aboveIsRegistered: true, gap: 96, below: 96, after: 420, bottom: 48, ...over })
  expect(judgeBelowContent([row({})]).length === 0, '靠上、上下各 96 應綠')
  expect(judgeBelowContent([row({ gap: 258, below: 0, after: 258 })]).some((s) => s.includes('置中') && !s.includes(INSTRUMENT_FAIL_MARKER)), '在剩下的高度裡置中(上下各 258)應紅並點名置中')
  expect(judgeBelowContent([row({ gap: 108 })]).some((s) => s.includes('應 96') && !s.includes('置中')), '上面多疊一段清單間距(108)應紅')
  expect(judgeBelowContent([row({ gap: 0, below: 0 })]).some((s) => s.includes('應 96')), '沒傳 placement(上下 0)應紅')
  expect(judgeBelowContent([row({ below: 48 })]).some((s) => s.includes('外框底')), '下面那一段只有 48 應紅')
  expect(judgeBelowContent([row({ hasAbove: false })]).every((s) => s.includes(INSTRUMENT_FAIL_MARKER)) && judgeBelowContent([row({ hasAbove: false })]).length === 1, '上方沒有內容應判儀器失效')
  expect(judgeBelowContent([row({ aboveIsRegistered: false })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '上方不是登記的那一塊應判儀器失效')
  expect(judgeBelowContent([row({ bottom: NaN })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER) && s.includes('--layout-space-bottom')), 'bottom 讀不到應判儀器失效')
  expect(judgeBelowContent([row({ pageDensity: 'lg' })]).some((s) => s.includes('密度沒套上')), '密度沒套上應判儀器失效')
  expect(judgeBelowContent([{ id: 'x', density: 'md', aboveName: '邀請欄', err: '找不到' }]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '沒量到應判儀器失效')
  // 自己寫的卡片(frame):內容底 → 卡片框 = 96 綠;卡片底內距沒寫 0(96 + 16 = 112,BL-401 修前實測)紅;找不到卡片 → 儀器失效;沒登記 frame 的格不看這一段
  expect(judgeBelowContent([row({ frame: true, frameGap: 96 })]).length === 0, '卡片框距 96 應綠')
  expect(judgeBelowContent([row({ frame: true, frameGap: 112 })]).some((s) => s.includes('卡片框 = 112') && s.includes('多出 16') && !s.includes(INSTRUMENT_FAIL_MARKER)), '卡片底內距疊上去(112)應紅並點名多出 16')
  expect(judgeBelowContent([row({ frame: true, frameGap: NaN })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER) && s.includes('卡片')), '找不到卡片應判儀器失效')
  expect(judgeBelowContent([row({ frame: false, frameGap: 112 })]).length === 0, '沒登記 frame 的格不看卡片框距')
  expect(BELOW_CONTENT_CASES.length >= 1 && BELOW_CONTENT_CASES.every((c) => c.empty && c.aboveHas && c.aboveName && c.src), '每一格都要登記 empty / aboveHas / aboveName / src')
  expect(BELOW_CONTENT_CASES.some((c) => c.frame), '至少一格登記 frame(自己寫的有框卡片,BL-401)')
  return ok
}

async function selftestBelowContent() {
  if (!staticArg) requireFreshStorybookBuild(STATIC, freshSources())
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
  if (!browser) { await server.stop(); return true }
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest (e):${msg}`); ok = false } }
  const plain = (list) => JSON.stringify(list).replaceAll(INSTRUMENT_FAIL_MARKER, '儀器失效')
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    for (const c of BELOW_CONTENT_CASES) for (const density of DENSITIES) {
      const where = `${c.id} @${density}`
      const first = await measureBelowContent(page, server.origin, c, density)
      const now = judgeBelowContent([first])
      expect(now.length === 0, `${where} 現況應綠,實得 ${plain(now)}`)
      const again = async () => judgeBelowContent([await probeBelowContentRow(page, c, density)])
      const style = async (css) => { await page.addStyleTag({ content: css }).then((h) => h.evaluate((el) => el.setAttribute('data-selftest-e', ''))) }
      const clear = () => page.evaluate(() => document.querySelectorAll('[data-selftest-e]').forEach((el) => el.remove()))
      // ① 讀成有框的寫法:空狀態撐滿剩下的高、垂直置中、上下內距 0(= placement="framed" 的形狀;所在那一層改成直欄 flex 才撐得開)
      await page.evaluate((sel) => {
        const E = document.querySelector(sel)
        const host = E.parentElement
        host.setAttribute('data-selftest-e-style', host.getAttribute('style') ?? '')
        E.setAttribute('data-selftest-e-style', E.getAttribute('style') ?? '')
        host.style.cssText += ';display:flex !important;flex-direction:column !important'
        E.style.cssText += ';flex:1 1 0% !important;justify-content:center !important;padding-top:0 !important;padding-bottom:0 !important'
      }, c.empty)
      const centered = await again()
      expect(centered.length === 1 && centered[0].includes('置中') && !centered[0].includes(INSTRUMENT_FAIL_MARKER), `${where} 改成置中應紅並點名置中,實得 ${plain(centered)}`)
      await page.evaluate(() => document.querySelectorAll('[data-selftest-e-style]').forEach((el) => { el.setAttribute('style', el.getAttribute('data-selftest-e-style')); el.removeAttribute('data-selftest-e-style') }))
      // ② 上面再疊一段清單間距
      await style(`${c.empty} { margin-top: 12px !important }`)
      const stacked = await again()
      expect(stacked.length === 1 && stacked[0].includes('應 ') && !stacked[0].includes(INSTRUMENT_FAIL_MARKER), `${where} 上面多疊 12px 應紅,實得 ${plain(stacked)}`)
      await clear()
      // ③ 拿掉上方的內容 → 不是這一格要量的形狀 → 儀器失效
      // 往上找到有前面兄弟的那一層(同 probe 的找法),把那一層前面的兄弟全藏起來
      await page.evaluate((sel) => {
        const E = document.querySelector(sel)
        let node = E
        while (node.parentElement && !node.previousElementSibling) node = node.parentElement
        for (let s = node.previousElementSibling; s; s = s.previousElementSibling) { s.setAttribute('data-selftest-hidden', s.style.display); s.style.display = 'none' }
      }, c.empty)
      const gone = await again()
      expect(gone.length === 1 && gone[0].includes(INSTRUMENT_FAIL_MARKER), `${where} 拿掉上方的內容應判儀器失效,實得 ${plain(gone)}`)
      await page.evaluate(() => document.querySelectorAll('[data-selftest-hidden]').forEach((s) => { s.style.display = s.getAttribute('data-selftest-hidden'); s.removeAttribute('data-selftest-hidden') }))
      const restored = await again()
      expect(restored.length === 0, `${where} 還原後應綠,實得 ${plain(restored)}`)
      // ④ 自己寫的卡片:卡片底內距還原成 loose(= BL-401 修前,卡片自己的內距疊在 Empty 的 2 × bottom 下面)→ 紅點名卡片框;拿掉 → 綠
      let frameNote = ''
      if (c.frame) {
        await page.evaluate((sel) => {
          const E = document.querySelector(sel)
          for (let a = E.parentElement; a && a !== document.body; a = a.parentElement) {
            const cs = getComputedStyle(a)
            if ((parseFloat(cs.borderTopWidth) || 0) > 0 && (parseFloat(cs.borderBottomWidth) || 0) > 0) { a.setAttribute('data-selftest-e-style', a.getAttribute('style') ?? ''); a.style.cssText += ';padding-bottom:var(--layout-space-loose) !important'; break }
          }
        }, c.empty)
        const padded = await again()
        expect(padded.length === 1 && padded[0].includes('卡片框') && !padded[0].includes(INSTRUMENT_FAIL_MARKER), `${where} 卡片底內距還原成 loose 應紅並點名卡片框,實得 ${plain(padded)}`)
        await page.evaluate(() => document.querySelectorAll('[data-selftest-e-style]').forEach((el) => { el.setAttribute('style', el.getAttribute('data-selftest-e-style')); el.removeAttribute('data-selftest-e-style') }))
        const back = await again()
        expect(back.length === 0, `${where} 卡片底內距還原後應綠,實得 ${plain(back)}`)
        frameNote = ` / 內容底 → 卡片框 ${first.frameGap};卡片底內距改回 loose 紅 / 還原綠`
      }
      console.log(`  (e) ${where}:現況綠(${c.aboveName}底 → 空狀態頂 ${first.gap} / 內容底 → 外框底 ${first.below} / 內容底 → 可用範圍底 ${first.after})/ 改成置中紅 / 多疊 12px 紅 / 拿掉上方內容儀器失效 / 還原綠${frameNote}`)
    }
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); ok = false
  } finally { await closeBrowserBetweenRounds(browser); await server.stop() }
  console.log(ok ? '✅ header-first-gap selftest (e) 空狀態上方是別的內容 PASS' : '❌ header-first-gap selftest (e) 空狀態上方是別的內容 FAIL')
  return ok
}

async function measure() {
  if (!staticArg) requireFreshStorybookBuild(STATIC, freshSources())
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip()
  if (!browser) { await server.stop(); return null }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const rows = []
    for (const c of CASES) for (const density of DENSITIES) rows.push({ id: c.id, density, declared: c.role, ...(await measureCase(page, server.origin, c, density)) })
    const below = []
    for (const c of BELOW_CONTENT_CASES) for (const density of DENSITIES) below.push(await measureBelowContent(page, server.origin, c, density))
    return { rows, below }
  } finally { await closeBrowserBetweenRounds(browser); await server.stop() }
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  if (process.argv.includes('--selftest')) {
    // (a)(b) 判定表先過才開瀏覽器:起不了瀏覽器時 launchBrowserOrSkip 以 0 結束(SKIPPED-ENV),不能讓它蓋掉判定表的紅
    if (!selftest()) process.exit(1)
    if (!selftestBelowContentTable()) process.exit(1)
    const overflowOk = await selftestOverflow()
    const fullPageOk = overflowOk && (await selftestFullPage())
    process.exit(fullPageOk && (await selftestBelowContent()) ? 0 : 1)
  }
  try {
    const measured = await measure()
    if (measured === null) process.exit(0) // launchBrowserOrSkip 已印 SKIPPED-ENV / INSTRUMENT-FAIL 判定
    const { rows, below } = measured
    for (const r of rows) console.log(`  ${r.id.padEnd(30)} ${r.density}  ${(r.role ?? '-').padEnd(9)} 距離 ${r.gap ?? '-'}  (loose ${r.loose ?? '-'} / tight ${r.tight ?? '-'})  ${r.first ?? r.err ?? ''}${r.centered ? `  〔置中:標頭底 → 內容頂 ${r.gap} / 內容底 → ${r.afterWhat ?? '下一塊'}頂 ${r.after}(相等 = 在可用範圍正中)〕` : ''}${r.unframed ? `  〔無框:標頭底 → 內容頂 ${r.gap}(應 2 × bottom = ${2 * r.bottom})〕` : ''}${r.topException ? `  〔例外:期望 ${r.topException.want}〕` : ''}${r.scrolledBefore > 0 ? `  〔量之前把${r.scroller ?? '捲動區'}從捲動位置 ${r.scrolledBefore} 捲回頂端,讀回 ${r.scrolled}〕` : ''}`)
    for (const r of below) console.log(`  ${r.id.padEnd(30)} ${r.density}  〔空狀態上方是別的內容:${r.aboveName}底 → 空狀態頂 ${r.gap ?? '-'} / 內容底 → 外框底 ${r.below ?? '-'}${r.frame ? ` / 內容底 → 卡片框 ${r.frameGap ?? '-'}` : ''}(都應 = 2 × bottom = ${2 * r.bottom});內容底 → 可用範圍底 ${r.after ?? '-'}〕${r.err ?? ''}`)
    const failures = [...judge(rows), ...judgeBelowContent(below)]
    if (failures.length) { console.error('❌ header-first-gap FAIL:\n  ' + failures.join('\n  ')); process.exit(1) }
    console.log(`✅ header-first-gap PASS(${CASES.length} 處 × md / lg:標頭 → 第一個東西依角色 = bounded loose / unbounded 0 / element tight;例外 ${CASES.filter((c) => c.topException).length} 格照登記的 token、置中 ${CASES.filter((c) => c.centered).length} 格在可用範圍正中、無框 ${CASES.filter((c) => c.unframed).length} 格頂距 = 2 × bottom、有框且高度跟著內容 ${CASES.filter((c) => c.framed).length} 格頂距 = bottom;空狀態上方是別的內容 ${BELOW_CONTENT_CASES.length} 格靠上、上下各 2 × bottom(其中自己寫的卡片 ${BELOW_CONTENT_CASES.filter((c) => c.frame).length} 格到卡片框也是 2 × bottom);不在 CASES 的 ${NOT_COVERED.length} 類理由見 NOT_COVERED)`)
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); process.exit(1) }
    throw error
  }
}
