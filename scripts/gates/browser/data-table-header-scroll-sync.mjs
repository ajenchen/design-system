#!/usr/bin/env node
// @font-independent: 只有 A5 用 Range,取最右欄第一列(英文「Electronics」)與最後一列第一欄(英文「In progress」)那一格字的外框,判它整個進到捲動區可見範圍沒有;兩格都是英文、不經中文字型,實測字框 126px 小於欄寬 150px;直向比的也是那一格英文字的上下緣,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「header 與表身在同一個捲動盒裡,scrollLeft 只有一個」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「**代理捲軸用起來要跟長在捲動盒上的原生捲軸一樣**」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「中間區裡再高的層級(編輯格)都留在 lane 裡,直捲軸不靠瀏覽器的軌道顏色遮住底下」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「整張表照樣捲,距離與停在表身上相同;這個方向沒得捲(已經到底,或表格沒有自己的捲軸)就輪到外面那一層:對話框內容或頁面」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「用指標拖著時,指標在表格外面也一樣」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「焦點交給捲動區停點,之後 ↓ / → / PageDown 捲整張表;不畫焦點框」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「指標停在上面就不收,移開才收」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「捲軸只是指示、不接手指,從邊緣滑照樣捲內容」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「頁面照捲。所以捲動盒與代理捲軸都**不設** `overscroll-behavior-x`」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「橫捲,不管指標在釘選欄、表頭或一般格」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「選得到字、可以複製;放開滑鼠才把焦點交給捲動區停點,之後方向鍵捲整張表」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「捲動位置不動(它們黏在邊上、本來就看得到);中間表頭的控件被遮到一段時只橫捲到完整露出」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「選單跟著藏起來,捲回來再出現」
 * @implements packages/design-system/src/components/DataTable/data-table-known-defects.spec.md#六之二之零、單一 「改成一個捲動盒 + 兩條代理捲軸之後要自己補」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「列首把手、拖曳中的影子、兩條捲軸的交會方塊」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「外面的頁面不動,往回滾表格馬上動」
 * @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「取消之後才放開滑鼠的那一下也不算點擊(例:拖欄取消不會把表排序、拖樹狀清單的列取消不會選取它)」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「**黏在捲動區邊上的東西蓋住的那幾條也算看不到**」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#六之二、Column 寬度 API 「**同一個理由適用於每一個「量出來、寫回 CSS 長度」的地方**」
 * @gate-contract
 *   保證: 捲軸不佔 / 佔版面兩種幾何下,指標停在表頭上把有欄寬調整的表捲到最右端,之後每一個畫出來的影格表頭與表身的 scrollLeft 相等、每欄左緣差 ≤ 0.5px;祖先有 transform: scale() 時操作欄寬、填滿高度、多區列高與不縮放時相等;表頭沒有可聚焦內容又橫向溢出時 axe scrollable-region-focusable 0、指標 / 觸控在表頭上橫滑表身跟著捲(A1–A3,2026-11-30 BL-102);直向為主的斜向滾輪不被表頭吞(A4,2026-12-04 BL-107);勾選表(多選 / 單選 × 表頭有 / 沒有可聚焦控件)表身限高且兩軸溢出時只用 Tab 與方向鍵捲得到最右欄與最後一列、不改選取,根節點與捲動區不成連續兩站(A5,2026-12-08 BL-360,Safari 語意);同四組正向 Tab 走得到表頭每一個可聚焦控件、反向 Shift+Tab 走得出表格(A5,2026-12-10 BL-366:單選修前 RadioGroup 根包整張表,正向跳過表頭、反向繞圈)
 *   紅: 拿掉表頭內層的 overflow-x: clip、或表頭偏 3px、或在縮放下注入錯的面板寬 / 上限 / 列高、或表頭中間區改回 overflow-x: auto / 攔下表頭的 wheel / touchmove、表頭一律吞滾輪、拿掉捲動區的 tabindex、攔下根節點讓位、單選把 RadioGroup 根改回 tabindex=0(--selftest);7777b61c 的建置跑必須紅 31 項(overlay 1005 / 1002、137 / 134);436bf038 的建置 A5 紅 4 項(多選無表頭控件、單選兩組、空表);b1be6858 的建置(BL-366 修前)A5 單選兩組「表頭 / 走得出」紅
 *   綠: 修好的建置兩個 lane 全綠;rAF 逐格與 screencast 逐格兩種量法同時為 0 才綠,沒有水平溢出 / lane 幾何不對 / screencast 任一階段收不到幀時以儀器失效紅而不是綠
 * ─────
 * DataTable 表頭 / 表身水平捲動同步 + 版面量測不受 transform 影響(2026-10-13,待辦總帳 Q2a / Q2c)。
 *
 * Q2a(user 2026-10-13:「在其他機器上，當table出現水平卷軸的時候,往後方捲動之後，欄位的header跟body也會發生沒有對齊起來的情況…
 *   root cause到底是什麼？」)。根因:最後一欄的欄寬把手刻意往外凸 3px(`patterns/resize-handle/resize-handle.tsx` HIT_OUTSET),
 *   讓表頭比表身多能捲 3px;同步只在表身發捲動事件時校正,表身被夾住不發事件 → 停在差 3px。捲軸佔位置的機器上,
 *   表頭尾端讓給垂直捲軸的 15–17px 剛好吞掉這 3px,所以只有捲軸不佔位置的機器(觸控板 Mac、Win11 / Linux 的 Firefox、平板)會中。
 *   修法:表頭內層在捲動容器邊界裁掉(`resize-handle.spec.md`「面板 / 捲動容器的邊界把它裁掉是預期例外」)→ 兩邊可捲範圍相等
 *   (`data-table.spec.md` 六之二);再加保險「表身被夾住時當場把表頭拉回」(`onSecondaryScroll` → `writeScroll`)。
 *
 *   兩個 lane:
 *     overlay = Playwright 預設啟動(帶 `--hide-scrollbars`,捲軸不佔版面,= 觸控板 Mac 的幾何);
 *     classic = 拿掉 `--hide-scrollbars`(Linux headless 畫 15px classic 捲軸,= CI 其餘 DataTable 閘的幾何)。
 *   每個 lane 先證明自己的幾何(overlay 量到垂直捲軸寬 0、classic > 0),否則 INSTRUMENT-FAIL。
 *   兩則有欄寬調整的 story(roadmap-all-in-one、column-resize 兩張表),視窗 900 寬(兩者都真的有水平溢出;沒有 = INSTRUMENT-FAIL):
 *     H1 兩邊最大可捲量相等(根因那一層:多出來的 3px 不見了)
 *     H2 指標在表身上把表身捲到底,再把指標移到表頭上往右推 6 下:**之後每一個畫出來的影格**
 *        —— (a) 頁內 rAF 逐影格讀 scrollLeft 與每欄左緣;(b) CDP screencast 逐影格量表頭紅條 / 表身藍條的位移 ——
 *        表頭 scrollLeft = 表身 scrollLeft、每欄左緣 |Δ| ≤ 0.5px;停手後再量一次
 *        screencast 只在畫面有變動時才送幀:修好的建置推表頭時表頭表身都已在最右、畫面一個像素都不變 → Linux runner
 *        整段只送 1 格(2026-10-13 CI 六格全 INSTRUMENT-FAIL);本機 mac 有 18 格是 mac 的彈性回彈(rubber-band)動畫
 *        剛好在畫,不是儀器設計(M37:「本機有幀」被當成「儀器會送幀」)。所以在畫面角落掛一個每個 rAF 換色的心跳方塊
 *        (不碰兩條掃描列,碰到 = INSTRUMENT-FAIL):每一格都有變動 → 合成器每一格都畫、screencast 才真的是逐格證人;
 *        並以**收到的幀數**當條件等(推前 / 每一下之後 / 停手後各 ≥ 3 格,上限 5 秒,不足 = INSTRUMENT-FAIL),
 *        不用固定時間猜機器多快(M32 第四題)。
 *     H3 從最左邊開始,指標一直停在表頭上一路捲到底(refute 第 3 條:觸控板在表頭列上滑到底就中),同樣逐影格
 *   對照組:`--build=<7777b61c 的建置>` overlay lane 的 H1 / H2 / H3 必紅(實測 625 / 622,12 欄全差 3px)。
 *
 * Q2c:版面量測一律用不受 transform 影響的值。`getBoundingClientRect` 量的是**畫面上**的大小 —— 祖先有 `transform: scale()`
 *   (Dialog / Popover 的 `zoom-in-95` 進場動畫、Storybook 工具列縮放)時量到的是縮放後的值,拿去寫成 CSS 寬高就錯
 *   (操作欄表頭 48 / 表身 38、列高、填滿高度)。在 `#storybook-root` 掛 `transform: scale(S)`(S = 0.8 與 1.25,
 *   **元件掛載前就掛上** —— 量測發生在縮放中)後:
 *     T1 右側操作欄:表頭面板與表身面板的版面寬相等,且等於不縮放時的值
 *     T2 填滿高度:表身上限(CSS px)等於不縮放時的值
 *     T3 自動行高的多區表:每一列在三區的版面高相等,且等於不縮放時的值
 *   對照組:同上 `--build=` 指向 7777b61c,T1 / T2 / T3 必紅。
 *
 * B 段(2026-12-23):捲軸是代理、三個 lane 在同一個捲動盒 —— 以前由瀏覽器原生捲軸與三區各自裁切保證的事,逐項證明還在。
 *   修前全部是真的壞(使用者在試玩頁遇到,beta.167 沒有);上面 H / T / A5 與其他閘只在表身中間滾、只看靜止畫面,所以都是綠的。
 *     B1 停在橫捲軸上滾直向、停在直捲軸上滾橫向,捲動盒都要動,而且與停在表身上同一個距離
 *     B2 按過捲軸之後焦點不落在 aria-hidden 裡、不畫焦點框,而且另一軸的鍵(↓ / →)還捲得動整張表
 *     B3 點過的中間區格子橫捲到左釘選欄底下,釘選欄上打到的一律是釘選欄自己(編輯格的層級不得高過釘選欄)
 *     B4 佔版面的直捲軸軌道就算是透明的(Safari),橫捲時那一條的像素也不變(不透出底下的格)
 *     B5 自動隱藏的捲軸:指標停在上面就不收(超過收起時間仍打得到捲軸),移開之後要收
 *     B7 自動隱藏的捲軸自己沒有底色、`color-scheme` 跟著主題:Chromium 在 macOS 畫這種捲軸時,捲動元素有底色就改看底色的亮度決定滑塊黑白
 *        (`scrollable_area.cc` `RecalculateOverlayScrollbarColorScheme`),深色的 `--surface`(8% 白)會被當成白底、畫出黑滑塊。Linux 畫不出來,量它的輸入
 *     B6 主要用手指的裝置:捲完馬上從邊緣往另一個方向滑,表照樣捲
 *     B8 捲得動的唯讀表格:在字上按住拖選得到字、雙擊選得到詞,點一下之後 ↓ 捲得動(焦點放開滑鼠才交給停點)
 *     B9 選單開著、看過了(連續 LOOKED_FRAMES 格沒有變動)才把格子整個捲到左釘選欄底下,選單藏起來;捲回來再出現
 *     B10 捲到中間後 Tab 進表頭、Shift+Tab 到釘選欄的控件,捲動位置不動;中間表頭的控件不被釘選欄遮住
 *         滑鼠開表頭選單、開列尾「⋯」選單,再按 Esc 關掉,捲動位置也不動
 *     B11 觸控板往下捲頁面、手指微偏,指標在橫向已到底的表格上:頁面照捲;對話框裡指標在表頭、釘選欄、一般格上按 Shift+滾輪都會橫捲
 *     B12 橫、直兩條代理的可捲量都等於捲動盒(差 1px 以內),兩條都捲到底時滑塊才到得了底(2026-12-23:橫的多了一個直捲軸寬,拉到最右還空一截)
 *     B13 停在捲動盒外面、會接指標的零件上滾,直橫都要捲動整張表:列首把手(中心、左右兩半)、兩條捲軸的交會方塊、拖著一列 / 一欄時的影子;
 *         把手一捲就藏起來,停手後指標不動再滾一次也要捲。表還沒到底時外層頁面一點都不動;拖著的兩種另外停在半個像素上再滾一次
 *         (影子左上角貼著指標,差半個像素瀏覽器就判成停在影子旁邊,2026-12-23),再各拖到表格外面滾一次。零件清單用掃的核對:表格外框裡每隔 5px 打一點,打不到捲動盒、也不是上面這幾種零件的,指名紅(新零件不會漏)
 *     B14 停在釘選欄上捲到底(頂)再同方向滾,外面的頁面不動,馬上往回滾表格就動;移到中間欄、從釘選欄打開的選單關掉後、焦點在釘選欄的控件上按 PageDown,到底都照舊輪到頁面;
 *         按著鍵切去別的視窗(收不到放開)再回來,滑鼠沒動,規則還在;直向沒得捲的表格,停在釘選欄上滾,整頁照常捲。修前(2026-12-24):到底後頁面跟著捲,往回滾也是頁面在動,表格要停半秒或移動滑鼠才動
 *     B15 焦點在捲動區停點,捲到底、頂、最右、最左之後再按同方向的鍵(方向鍵、PageUp / PageDown、空白鍵、Home / End 共 10 種),頁面接著捲;還沒到邊緣時只捲表格、一下 40px。
 *         修前(2026-12-24):到了邊緣按鍵還是被表格攔下,頁面不動(beta.167 會動)
 *   `--only=proxy` 只跑這一段。
 *   C1 / C2 拖欄按 Esc 取消,隔 200ms 才在表頭上放開:表不得被排序;之後真的點一下照樣排序。修前(0.1.0-beta.167 也是):過了 20ms 才放開就被算成點表頭。對照組 = 放開前清掉「剛拖過」的旗標
 *
 * `--selftest`:不改產品,在頁面注入兩種破法,各自必須讓對應斷言變紅(儀器先證明它會紅,M32):
 *   (1) 把表頭內層的裁切拿掉(`overflow-x: visible`)→ overlay lane 的 H1 必紅;
 *   (2) 表頭內層 `translateX(3px)` → H2 / H3 的「每欄左緣」與 screencast 位移必紅(只在 overlay lane 跑:classic lane 的尾端讓位帶本來就吞得掉這 3px);
 *   (3) T1 / T2 / T3 各注入一個錯值(右側表身面板寬、表身上限、左區第 0 列 min-height)→ 必紅;
 *   (4) A5 每按一次鍵之前拿掉捲動區的 tabindex / 攔下根節點讓位 → 對應那幾組必紅;單選兩組另把 RadioGroup 根改回 tabindex=0(= BL-366 修前)→「表頭 / 走得出」必紅(見 A5 段)。
 * 開 story 一律經 lib/launch-browser.mjs 的 openStory(開不起來 = 儀器失效,exit 2,`--selftest` 下也不算如預期紅)。
 *   node scripts/gates/browser/data-table-header-scroll-sync.mjs [--build=<storybook 建置目錄>] [--selftest]
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowserOrSkip, openStory, StoryRenderInstrumentError, requireStorybookBuild, requireFreshStorybookBuild, settleAfterInteraction, INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { LOOKED_FRAMES } from '../../lib/held-scroll.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const { PNG } = createRequire(join(REPO, 'package.json'))('pngjs')
const SELFTEST = process.argv.includes('--selftest')
const ONLY_PROXY = process.argv.includes('--only=proxy')
const buildArg = process.argv.find((a) => a.startsWith('--build='))?.slice('--build='.length)
const STATIC = buildArg ? (isAbsolute(buildArg) ? buildArg : join(process.cwd(), buildArg)) : join(REPO, 'storybook-static')
requireStorybookBuild(join(STATIC, 'index.json'))
// 指定 --build 的(對照組 / 並行工作者)自己負責建置身分;預設目錄必須比 DataTable 原始碼新
if (!buildArg) requireFreshStorybookBuild(STATIC, ['packages/design-system/src/components/DataTable', 'packages/design-system/src/patterns/resize-handle'])

const STORY = (id) => `iframe.html?id=${encodeURIComponent(`design-system-components-datatable-展示--${id}`)}&viewMode=story`
const SYNC_STORIES = ['roadmap-all-in-one', 'column-resize']
const VIEWPORT = { width: 900, height: 800 }
const SCALES = [0.8, 1.25]
const EDGE_TOL = 0.5

let failCount = 0
let instrumentFail = false
const lines = []
const check = (name, pass, detail = '') => {
  // --selftest:被注入破法的斷言必須紅(pass === false 才是「如預期」)
  const ok = SELFTEST ? !pass : pass
  lines.push(`${ok ? '✓' : '✗'} ${SELFTEST ? '[對照組應紅] ' : ''}${name}${detail ? ` | ${detail}` : ''}`)
  console.log(lines[lines.length - 1])
  if (!ok) failCount++
}
const instrument = (name, detail) => {
  instrumentFail = true
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER} ${name} | ${detail}`)
}

// B5 的收起時間(不靠時間的判定):下面「移開後收起」是輪詢到上限 5 秒(慢機不誤紅),量不出收得太慢 —— 值本身在這裡守。
// `--selftest` 把宣告換成 3000 判同一支,必須紅
{
  const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const declared = /^const OVERLAY_SCROLL_ACTIVE_MS = ([\d+ ]+)$/m
  if (!declared.test(source)) instrument('B5 收起時間', 'data-table.tsx 找不到 `const OVERLAY_SCROLL_ACTIVE_MS = <毫秒>`')
  else {
    const ms = (SELFTEST ? source.replace(declared, (line, ms) => line.replace(ms, '3000')) : source).match(declared)[1].split('+').reduce((sum, part) => sum + Number(part), 0)
    check('B5:data-table.tsx 的 OVERLAY_SCROLL_ACTIVE_MS(捲軸收起時間)是 550ms', ms === 550, `讀到 ${ms}ms`)
  }
}

const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html', snapshot: true })
const open = async (page, id, waitFor = '[data-datatable-hscroll] [role="row"]') => {
  try {
    await openStory(page, `${server.origin}/${STORY(id)}`, { waitFor, settleFrames: 10, notFound: server.notFound })
    return true
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    instrument(`開 story ${id}`, error.message)
    return false
  }
}
const settle = async (page) => (await settleAfterInteraction(page, { frames: 8, capMs: 6000 })).ok

// ── 頁面端:每一張「表頭中央區 + 表身中央區」的幾何 ───────────────────────────────────────────
// 兩代結構(2026-12-14 BL-011 單盒結構):表頭中間區自己是捲動盒(main / F2),或表頭在表身捲動盒裡黏頂、沒有自己的捲動位移(單盒結構,照 AG 37)。
// 後者表頭的捲動位移就是捲動盒的;「表頭多出來的可捲範圍」(Q2a 的根因層)改量「捲動盒實際可捲量」對「列區需要的可捲量」:
// 表頭裡有東西凸出(拿掉裁切)時捲動盒的 scrollWidth 會比列區寬,兩者就不等。
function tablesGeometry() {
  return [...document.querySelectorAll('[data-datatable-hscroll]')].map((body, index) => {
    const table = body.closest('[role="table"], [role="grid"]')
    const header = table?.querySelector('[data-datatable-header-panel="center"]')
    if (!header) return { index, header: false }
    const rowsArea = body.contains(header) ? body.querySelector('[data-datatable-rows]') : null
    // 單盒結構:捲動盒的外框含黏頂表頭、表頭中間區比可視寬寬 —— 表身的量測框從表頭下緣開始,表頭的量測框裁到捲動盒的可視範圍
    // (指標點、screencast 掃描列都取自這兩個框;不裁的話表身掃描列落在表頭上、表頭指標點落在畫面外)
    const b0 = body.getBoundingClientRect(), h0 = header.getBoundingClientRect()
    const b = rowsArea ? { x: b0.x, y: h0.bottom, width: b0.width, height: b0.bottom - h0.bottom } : b0
    const h = rowsArea ? { x: Math.max(h0.left, b0.left), y: h0.y, width: Math.min(h0.right, b0.right) - Math.max(h0.left, b0.left), height: h0.height } : h0
    return {
      index, header: true,
      // 單盒結構 而且有右釘選 lane:表頭中間區最後一欄的把手凸出去也落在右 lane 底下,不會撐大捲動盒 —— Q2a 那個根因在這個結構裡不可能發生,
      // 「拿掉裁切」的對照組在這張表上量不到紅(不是儀器壞)
      rightLaneInBox: !!rowsArea && !!table.querySelector('[data-datatable-header-panel="right"]'),
      bodyMax: rowsArea ? rowsArea.offsetWidth - body.clientWidth : body.scrollWidth - body.clientWidth,
      headerMax: rowsArea ? body.scrollWidth - body.clientWidth : header.scrollWidth - header.clientWidth,
      // 水平捲軸厚度(這張表一定有水平溢出,否則下面判 INSTRUMENT-FAIL):overlay 幾何 = 0、classic = 15
      // 2026-12-13 BL-011 第 2 步:水平捲軸在表身下方的原生代理上([data-datatable-hscroll-proxy];overlay 捲軸時疊在表身底部、不佔版面)
      hGutter: (() => { const p = body.parentElement?.querySelector(':scope > [data-datatable-hscroll-proxy]'); return p && !p.hasAttribute('data-overlay') ? p.offsetHeight - p.clientHeight : 0 })(),
      body: { x: b.x, y: b.y, w: b.width, h: b.height },
      head: { x: h.x, y: h.y, w: h.width, h: h.height },
    }
  })
}

/** 頁面端:對第 index 張表啟動逐影格取樣(rAF —— 這一格畫出來之前,scroll 事件與同步都已跑完)。 */
function startSampler(index) {
  const body = document.querySelectorAll('[data-datatable-hscroll]')[index]
  const header = body.closest('[role="table"], [role="grid"]').querySelector('[data-datatable-header-panel="center"]')
  const samples = []
  let stop = false
  // 中間區的列:一個面板(main / F2)或每列一條 lane(單盒結構)都查得到;表頭在捲動盒裡時它的捲動位移就是捲動盒的
  const centerRows = () => (body.matches('[data-datatable-panel="center"]') ? body.querySelectorAll('[role="row"]') : body.querySelectorAll('[data-datatable-panel="center"] [role="row"]'))
  const headerX = () => (body.contains(header) ? body.scrollLeft : header.scrollLeft)
  const tick = () => {
    if (stop) return
    const heads = [...header.querySelectorAll('[role="columnheader"]')]
    const row = [...centerRows()].find((r) => r.querySelector(':is([role="cell"], [role="gridcell"])'))
    const cells = row ? [...row.querySelectorAll(':scope > :is([role="cell"], [role="gridcell"])')] : []
    const n = Math.min(heads.length, cells.length)
    let worst = 0
    for (let i = 0; i < n; i++) worst = Math.max(worst, Math.abs(heads[i].getBoundingClientRect().left - cells[i].getBoundingClientRect().left))
    samples.push({ h: headerX(), b: body.scrollLeft, edge: +worst.toFixed(2), n })
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  window.__dtSync = { samples, stop: () => { stop = true; return samples } }
}

/** 頁面端:停手後的最終狀態(每欄左緣 + 兩邊 scrollLeft) */
function finalState(index) {
  const body = document.querySelectorAll('[data-datatable-hscroll]')[index]
  const header = body.closest('[role="table"], [role="grid"]').querySelector('[data-datatable-header-panel="center"]')
  const heads = [...header.querySelectorAll('[role="columnheader"]')]
  const rowList = body.matches('[data-datatable-panel="center"]') ? body.querySelectorAll('[role="row"]') : body.querySelectorAll('[data-datatable-panel="center"] [role="row"]')
  const row = [...rowList].find((r) => r.querySelector(':is([role="cell"], [role="gridcell"])'))
  const cells = row ? [...row.querySelectorAll(':scope > :is([role="cell"], [role="gridcell"])')] : []
  const n = Math.min(heads.length, cells.length)
  const deltas = []
  for (let i = 0; i < n; i++) deltas.push(+(heads[i].getBoundingClientRect().left - cells[i].getBoundingClientRect().left).toFixed(2))
  // 表身的最右 = 列區需要的可捲量(單盒結構 的捲動盒還裝著表頭,表頭有東西凸出時 scrollWidth 會比列區寬;同 tablesGeometry 的 bodyMax)
  const area = body.querySelector('[data-datatable-rows]')
  return { h: body.contains(header) ? body.scrollLeft : header.scrollLeft, b: body.scrollLeft, bodyMax: (area && body.contains(header) ? area.offsetWidth : body.scrollWidth) - body.clientWidth, deltas, n }
}

// ── screencast:逐影格量表頭紅條與表身藍條的相對位移 ─────────────────────────────────────────
const MARKER_CSS = `[data-datatable-header-panel="center"] [role="columnheader"]{box-shadow: inset 2px 0 0 rgb(255,0,0) !important}
[data-datatable-panel="center"] [role="row"] > :is([role="cell"],[role="gridcell"]){box-shadow: inset 2px 0 0 rgb(0,0,255) !important}`
// 心跳方塊:每個 rAF 換一次色,保證每一格都有畫面變動 → screencast 每一格都會送(而不是只在產品剛好有動的時候)。
// 兩個顏色都不會被下面的紅條 / 藍條判準認成標記條(r、b 都 ≤ 128)。
const HEARTBEAT_COLORS = [[64, 64, 128], [96, 64, 128]]
const HEARTBEAT_SIZE = 8
/** screencast 每個階段(推前 / 每一下之後 / 停手後)至少要收到的幀數:回 ack 之前最多只有一格在路上,收到 ≥ 3 格 = 至少 2 格是這個階段開始之後才畫的 */
const FRAMES_PER_PHASE = 3
const PHASE_FRAME_DEADLINE_MS = 5000
function startHeartbeat({ size, colors }) {
  const el = document.createElement('div')
  el.setAttribute('data-screencast-heartbeat', '')
  el.style.cssText = `position:fixed;left:0;bottom:0;width:${size}px;height:${size}px;z-index:2147483647;pointer-events:none;background:rgb(${colors[0].join(',')})`
  document.body.appendChild(el)
  let tick = 0
  let stop = false
  const beat = () => {
    if (stop) return
    tick += 1
    el.style.background = `rgb(${colors[tick % 2].join(',')})`
    requestAnimationFrame(beat)
  }
  requestAnimationFrame(beat)
  window.__dtHeartbeat = { stop: () => { stop = true; el.remove(); return tick } }
  const r = el.getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height }
}
function heartbeatVisible(png, scale, hb) {
  const x = Math.floor((hb.x + hb.w / 2) * scale), y = Math.floor((hb.y + hb.h / 2) * scale)
  const i = (png.width * y + x) * 4
  return HEARTBEAT_COLORS.some(([r, g, b]) => Math.abs(png.data[i] - r) <= 2 && Math.abs(png.data[i + 1] - g) <= 2 && Math.abs(png.data[i + 2] - b) <= 2)
}

/** [0,0,-3,-3,-3] → '0×2 -3×3'(心跳下一段有數十格,逐格列印讀不出重點) */
const runLengths = (values) => {
  const out = []
  for (const v of values) {
    if (out.length && out[out.length - 1][0] === v) out[out.length - 1][1] += 1
    else out.push([v, 1])
  }
  return out.map(([v, n]) => `${v}×${n}`).join(' ')
}
function frameShift(png, scale, geo) {
  const scan = (yCss, pred) => {
    const y = Math.round(yCss * scale)
    const xs = []
    let prev = false
    for (let x = Math.ceil(geo.x0 * scale); x < Math.floor(geo.x1 * scale); x++) {
      const i = (png.width * y + x) * 4
      const on = pred(png.data[i], png.data[i + 1], png.data[i + 2])
      if (on && !prev) xs.push(x / scale)
      prev = on
    }
    return xs
  }
  const red = (r, g, b) => r > 190 && g < 90 && b < 90
  const blue = (r, g, b) => b > 190 && r < 90 && g < 90
  const hx = scan(geo.hy, red), bx = scan(geo.by, blue)
  let best = null, bestN = -1
  for (let k = -20; k <= 20; k++) {
    const n = hx.filter((x) => bx.some((v) => Math.abs(v - (x + k)) <= 0.5)).length
    if (n > bestN || (n === bestN && Math.abs(k) < Math.abs(best))) { bestN = n; best = k }
  }
  return { shift: bestN >= 3 ? best : null, matched: bestN, red: hx.length, blue: bx.length }
}

async function runSyncLane(context, page, lane) {
  await page.setViewportSize(VIEWPORT)
  for (const story of SYNC_STORIES) {
    if (!(await open(page, story))) continue
    await page.addStyleTag({ content: MARKER_CSS })
    if (SELFTEST) {
      await page.addStyleTag({ content: '[data-datatable-header-panel="center"] > div{overflow-x:visible!important;transform:translateX(3px)}' })
    }
    await settle(page)
    const tables = (await page.evaluate(tablesGeometry)).filter((t) => t.header)
    if (tables.length === 0) { instrument(`${lane.name} ${story}`, '找不到表頭中央區 + 表身中央區'); continue }
    for (const t of tables) {
      const tag = `${lane.name} ${story} 表 ${t.index + 1}`
      if (!(t.bodyMax > 0)) { instrument(tag, `表身沒有水平溢出(可捲 ${t.bodyMax})—— 這張表量不到「捲到最右」`); continue }
      if (lane.name === 'overlay' && t.hGutter !== 0) { instrument(tag, `overlay lane 量到水平捲軸厚 ${t.hGutter}px(應 0:捲軸不佔版面)`); continue }
      if (lane.name === 'classic' && !(t.hGutter > 0)) { instrument(tag, `classic lane 量到水平捲軸厚 ${t.hGutter}px(應 > 0:捲軸佔版面)`); continue }

      if (SELFTEST && t.rightLaneInBox) console.log(`· H1 ${tag}:對照組不適用(表頭在捲動盒裡、最後一個中間欄的把手落在右釘選 lane 底下,拿掉裁切不會撐大可捲範圍)| 表頭 ${t.headerMax} / 表身 ${t.bodyMax}`)
      else check(`H1 ${tag}:表頭與表身最大可捲量相等`, Math.abs(t.headerMax - t.bodyMax) <= EDGE_TOL, `表頭 ${t.headerMax} / 表身 ${t.bodyMax}`)

      // H2:指標在表身上捲到底,再移到表頭上往右推
      const bodyPt = { x: t.body.x + t.body.w / 2, y: t.body.y + Math.min(60, t.body.h / 2) }
      const headPt = { x: t.head.x + t.head.w / 2, y: t.head.y + t.head.h / 2 }
      await page.evaluate((i) => { document.querySelectorAll('[data-datatable-hscroll]')[i].scrollLeft = 0 }, t.index)
      await settle(page)
      await page.mouse.move(bodyPt.x, bodyPt.y)
      for (let k = 0; k < 40; k++) {
        const at = await page.evaluate((i) => { const b = document.querySelectorAll('[data-datatable-hscroll]')[i]; return b.scrollLeft >= (b.querySelector('[data-datatable-rows]')?.offsetWidth ?? b.scrollWidth) - b.clientWidth - 0.5 }, t.index)
        if (at) break
        await page.mouse.wheel(200, 0)
        await page.waitForTimeout(16) // 固定等待:滾輪的輸入節奏
      }
      await settle(page)
      const atEnd = await page.evaluate(finalState, t.index)
      if (Math.abs(atEnd.b - atEnd.bodyMax) > 0.5) { instrument(`H2 ${tag}`, `在表身上捲不到最右(${atEnd.b} / ${atEnd.bodyMax})`); continue }
      await page.mouse.move(headPt.x, headPt.y)
      await settle(page)
      const cdp = await context.newCDPSession(page)
      const frames = []
      cdp.on('Page.screencastFrame', async (f) => {
        frames.push(f.data)
        try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }) } catch { /* 停止後的最後一格 */ }
      })
      const geo = { x0: Math.max(t.head.x, t.body.x) + 2, x1: Math.min(t.head.x + t.head.w, t.body.x + t.body.w) - 6, hy: Math.round(t.head.y + t.head.h / 2), by: Math.round(t.body.y + Math.min(20, t.body.h / 4)) }
      const hb = await page.evaluate(startHeartbeat, { size: HEARTBEAT_SIZE, colors: HEARTBEAT_COLORS })
      // 心跳方塊要先真的畫進一格,screencast 開始時送的第一格(合成器手上最近的一格)才會帶著它
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
      const hbOnScanRow = [geo.hy, geo.by].some((y) => y >= hb.y - 1 && y <= hb.y + hb.h + 1) && hb.x <= geo.x1 && hb.x + hb.w >= geo.x0
      // 以「收到的幀數」當條件等,不用固定時間猜機器多快;固定的 150 / 90 / 500ms 仍保留為最短間隔(滾輪節奏不變)
      const phases = []
      const waitFrames = async (phase, since, minimumMs) => {
        const started = Date.now()
        await page.waitForTimeout(minimumMs) // 固定等待:滾輪的最短間隔(節奏不變),收幀另以幀數為條件
        while (frames.length - since < FRAMES_PER_PHASE && Date.now() - started < PHASE_FRAME_DEADLINE_MS) await page.waitForTimeout(10) // 固定等待:輪詢間隔,等的是幀數
        phases.push({ phase, frames: frames.length - since })
      }
      await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
      await page.evaluate(startSampler, t.index)
      await waitFrames('推前', 0, 150)
      for (let k = 0; k < 6; k++) {
        const since = frames.length
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: headPt.x, y: headPt.y, deltaX: 40, deltaY: 0 })
        await waitFrames(`推第 ${k + 1} 下後`, since, 90)
      }
      await waitFrames('停手後', frames.length, 500)
      const samples = await page.evaluate(() => window.__dtSync.stop())
      await cdp.send('Page.stopScreencast')
      await cdp.detach().catch(() => {})
      await page.evaluate(() => window.__dtHeartbeat.stop())
      const after = await page.evaluate(finalState, t.index)
      const badFrames = samples.filter((s) => Math.abs(s.h - s.b) > EDGE_TOL || s.edge > EDGE_TOL)
      if (samples.length < 10 || samples.some((s) => s.n < 2)) instrument(`H2 ${tag} rAF`, `取樣 ${samples.length} 格 / 欄數 ${Math.min(...samples.map((s) => s.n))}`)
      else check(`H2a ${tag}:推表頭之後每一個影格(rAF ${samples.length} 格)表頭 = 表身、每欄左緣 |Δ| ≤ ${EDGE_TOL}`, badFrames.length === 0, badFrames.length ? `${badFrames.length} 格錯開,例 ${JSON.stringify(badFrames.slice(0, 3))}` : '')
      // 逐格解碼、量完就丟(每格 900×800×4 ≈ 2.9MB,心跳下一段約數十格,不一次全留著)
      const shifts = frames.map((d) => {
        const png = PNG.sync.read(Buffer.from(d, 'base64'))
        const scale = png.width / VIEWPORT.width
        return { ...frameShift(png, scale, geo), heartbeat: heartbeatVisible(png, scale, hb) }
      })
      const unreadable = shifts.filter((s) => s.shift === null)
      const starved = phases.filter((p) => p.frames < FRAMES_PER_PHASE)
      const noHeartbeat = shifts.filter((s) => !s.heartbeat).length
      const coverage = phases.map((p) => `${p.phase} ${p.frames}`).join(' / ')
      if (hbOnScanRow) instrument(`H2 ${tag} screencast`, `心跳方塊 ${JSON.stringify(hb)} 壓到掃描列(表頭 y=${geo.hy} / 表身 y=${geo.by})`)
      else if (starved.length) instrument(`H2 ${tag} screencast`, `心跳每一格都在變,${PHASE_FRAME_DEADLINE_MS}ms 內仍收不到 ${FRAMES_PER_PHASE} 格:${starved.map((p) => `${p.phase} ${p.frames} 格`).join('、')}(各階段 ${coverage})`)
      else if (noHeartbeat) instrument(`H2 ${tag} screencast`, `${noHeartbeat} / ${frames.length} 格看不到心跳方塊 —— 送來的幀不是這一頁畫出來的`)
      else if (unreadable.length) instrument(`H2 ${tag} screencast`, `${frames.length} 格,${unreadable.length} 格讀不到標記條(例 ${JSON.stringify(unreadable.slice(0, 2))})`)
      else check(`H2b ${tag}:推表頭之後每一個畫出來的影格(screencast ${frames.length} 格;各階段 ${coverage})紅條與藍條位移 0`, shifts.every((s) => s.shift === 0), `位移序列(值×連續格數)${runLengths(shifts.map((s) => s.shift))}`)
      check(`H2c ${tag}:停手後 表頭 scrollLeft = 表身 scrollLeft、每欄左緣 |Δ| ≤ ${EDGE_TOL}`, Math.abs(after.h - after.b) <= EDGE_TOL && after.deltas.every((d) => Math.abs(d) <= EDGE_TOL), `表頭 ${after.h} / 表身 ${after.b};左緣差 ${JSON.stringify(after.deltas)}`)

      // H3:從最左邊開始,指標一直停在表頭上一路捲到底
      await page.evaluate((i) => { document.querySelectorAll('[data-datatable-hscroll]')[i].scrollLeft = 0 }, t.index)
      await settle(page)
      await page.mouse.move(headPt.x, headPt.y)
      await page.evaluate(startSampler, t.index)
      for (let k = 0; k < 80; k++) {
        await page.mouse.wheel(25, 0)
        await page.waitForTimeout(12) // 固定等待:滾輪的輸入節奏
        if (k % 10 === 9) {
          const done = await page.evaluate((i) => { const b = document.querySelectorAll('[data-datatable-hscroll]')[i]; return b.scrollLeft >= (b.querySelector('[data-datatable-rows]')?.offsetWidth ?? b.scrollWidth) - b.clientWidth - 0.5 }, t.index)
          if (done) { for (let j = 0; j < 4; j++) { await page.mouse.wheel(25, 0); await page.waitForTimeout(12) } break } // 固定等待:滾輪的輸入節奏
        }
      }
      await settle(page)
      const samples3 = await page.evaluate(() => window.__dtSync.stop())
      const after3 = await page.evaluate(finalState, t.index)
      if (Math.abs(after3.b - after3.bodyMax) > 0.5) { instrument(`H3 ${tag}`, `指標在表頭上捲不到最右(${after3.b} / ${after3.bodyMax})`); continue }
      const bad3 = samples3.filter((s) => Math.abs(s.h - s.b) > EDGE_TOL || s.edge > EDGE_TOL)
      check(`H3 ${tag}:指標停在表頭上從最左捲到底,每一個影格(rAF ${samples3.length} 格)與停手後表頭 = 表身、每欄左緣對齊`,
        bad3.length === 0 && Math.abs(after3.h - after3.b) <= EDGE_TOL && after3.deltas.every((d) => Math.abs(d) <= EDGE_TOL),
        `${bad3.length} 格錯開${bad3.length ? `,例 ${JSON.stringify(bad3.slice(0, 3))}` : ''};停手後 表頭 ${after3.h} / 表身 ${after3.b}`)
    }
  }
}

// ── Q2c:transform 祖先下的版面量測 ───────────────────────────────────────────────────────────
function layoutReport() {
  const out = { actions: null, fill: null, rows: [] }
  const rh = document.querySelector('[data-datatable-header-panel="right"]')
  const rb = document.querySelector('[data-datatable-panel="right"]')
  if (rh && rb) out.actions = { headW: rh.offsetWidth, bodyW: rb.offsetWidth, headVis: +rh.getBoundingClientRect().width.toFixed(2), bodyVis: +rb.getBoundingClientRect().width.toFixed(2) }
  const center = document.querySelector('[data-datatable-hscroll]')
  if (center) out.fill = center.parentElement.offsetHeight || null // 捲動盒外面那一層的高 = 上限(這則範例的資料超過格子);版面高,不受縮放影響
  // 一張表一組:三個面板的共同父層(main / F2),或列容器 [data-datatable-rows](單盒結構:每列三條 lane)
  for (const w of new Set([...document.querySelectorAll('[data-datatable-panel="center"]')].map((c) => c.closest('[data-datatable-rows]') ?? c.parentElement))) {
    const byIndex = new Map()
    for (const side of ['left', 'center', 'right']) {
      for (const row of w.querySelectorAll(`[data-datatable-panel="${side}"] [data-row-auto][data-row-index]`)) {
        const i = row.getAttribute('data-row-index')
        if (!byIndex.has(i)) byIndex.set(i, {})
        byIndex.get(i)[side] = row.offsetHeight
      }
    }
    out.rows.push(Object.fromEntries(byIndex))
  }
  return out
}
// 縮放由網址參數 `dtscale=` 帶(Storybook 不認的參數會被忽略):同一個 page 只掛一次 init script,
// 不為每個縮放開新的 context —— `--single-process` 的 Chromium 反覆開關 context 會整個掛掉(2026-10-13 本機實測 SIGTRAP)。
function scaleInit() {
  const m = /[?&]dtscale=([0-9.]+)/.exec(location.search)
  if (!m) return
  document.addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style')
    st.textContent = `#storybook-root{transform:scale(${m[1]});transform-origin:0 0}`
    document.head.appendChild(st)
  })
}

async function runTransformLane(page) {
  const reference = {}
  await page.setViewportSize({ width: 1400, height: 800 })
  const measure = async (scale, story, waitFor) => {
    let opened = false
    try {
      await openStory(page, `${server.origin}/${STORY(story)}&dtscale=${scale}`, { waitFor: waitFor ?? '[data-datatable-hscroll] [role="row"]', settleFrames: 10, notFound: server.notFound })
      opened = true
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument(`開 story ${story} scale(${scale})`, error.message)
    }
    if (opened && scale !== 1) {
      const applied = await page.evaluate(() => getComputedStyle(document.getElementById('storybook-root')).transform)
      if (!applied || applied === 'none') { instrument(`scale(${scale})`, '#storybook-root 沒有掛上 transform(儀器沒造出縮放)'); return null }
    }
    if (opened && SELFTEST && scale !== 1) {
      await page.addStyleTag({ content: '[data-datatable-panel="right"]{width:30px!important}[data-datatable-panel="left"] [data-row-index="0"]{min-height:200px!important}'
        // 錯的上限寫在樣式表:寫在 style 上,元件量到這一層變了會馬上改回來,等於沒弄壞;寫小不寫大:寫大的被外框壓回來,看不出錯
        + '[data-dt-fill-height] > :has(> [data-datatable-hscroll]){max-height:300px!important}' })
      await settle(page)
    }
    return opened ? page.evaluate(layoutReport) : null
  }
  reference.roadmap = await measure(1, 'roadmap-all-in-one')
  reference.auto = await measure(1, 'row-auto-height', '[data-datatable-panel="left"] [data-row-auto]')
  if (!reference.roadmap?.actions || reference.roadmap.fill == null) { instrument('T 對照基準', `roadmap 量不到操作欄或填滿高度:${JSON.stringify(reference.roadmap)}`); return }
  if (!reference.auto?.rows?.some((t) => Object.keys(t).length > 0)) { instrument('T 對照基準', 'row-auto-height 量不到多區自動行高的列'); return }
  for (const s of SCALES) {
    const r = await measure(s, 'roadmap-all-in-one')
    if (!r?.actions || r.fill == null) { instrument(`T scale(${s})`, `量不到:${JSON.stringify(r)}`); continue }
    check(`T1 scale(${s}):右側操作欄 表頭 / 表身面板版面寬相等,且 = 不縮放時(${reference.roadmap.actions.headW})`,
      r.actions.headW === r.actions.bodyW && r.actions.headW === reference.roadmap.actions.headW && Math.abs(r.actions.headVis - r.actions.bodyVis) <= 0.5,
      JSON.stringify(r.actions))
    check(`T2 scale(${s}):填滿高度的表身上限 = 不縮放時(${reference.roadmap.fill}px)`, Math.abs(r.fill - reference.roadmap.fill) <= 1, `${r.fill}px`)
    const a = await measure(s, 'row-auto-height', '[data-datatable-panel="left"] [data-row-auto]')
    if (!a) continue
    const problems = []
    a.rows.forEach((table, ti) => {
      for (const [i, m] of Object.entries(table)) {
        const ref = reference.auto.rows[ti]?.[i]
        const hs = Object.values(m)
        if (Math.max(...hs) - Math.min(...hs) > 1) problems.push(`表${ti + 1} 列${i} 三區不等高 ${JSON.stringify(m)}`)
        else if (ref && Math.abs(Math.max(...hs) - Math.max(...Object.values(ref))) > 1) problems.push(`表${ti + 1} 列${i} ${Math.max(...hs)} ≠ 不縮放時 ${Math.max(...Object.values(ref))}`)
      }
    })
    check(`T3 scale(${s}):自動行高的多區表,每列三區等高且 = 不縮放時`, problems.length === 0, problems.slice(0, 4).join(';'))
  }
}

// ── A:表頭中間區不是捲動區,轉發保住「指標停在表頭上也能橫捲」(2026-11-30,BL-102)─────────────────────
// test-only「表頭沒有可聚焦內容:量測頁」:全欄不排序、enableColumnMenu={false}、沒開欄寬拖拉,欄寬總和 880 > 表寬 600。
//   A0(儀器)表頭真的有橫向溢出、表頭裡真的沒有可聚焦的東西 —— 不成立 = INSTRUMENT-FAIL(量的不是回報的那個情境)
//   A1 axe scrollable-region-focusable 0 個節點(整頁;表身中間區自己是 tabIndex=0 的具名捲動區)
//   A2 指標停在表頭上橫向滾輪 → 表身捲動,表頭跟著同值
//   A3 觸控在表頭上橫滑 → 表身捲動,表頭跟著同值
//   A4 見下方(BL-107)
// `--selftest`:A1 注入表頭中間區 `overflow-x:auto`(改回修前)→ 必紅;A2 / A3 在 document 捕獲階段攔下 wheel / touchmove
//   (轉發收不到)→ 必紅。
const AXE_BUNDLE = createRequire(join(REPO, 'package.json')).resolve('axe-core/axe.min.js')
function headerProbeState() {
  const header = document.querySelector('[data-datatable-header-panel="center"]')
  const body = document.querySelector('[data-datatable-hscroll]')
  if (!header || !body) return null
  const focusable = header.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]')
  const r = header.getBoundingClientRect()
  // 單盒結構(表頭在捲動盒裡黏頂):表頭的溢出 / 捲動位移就是捲動盒的;指標點取表頭在可視範圍裡的中點(表頭本身比可視寬寬)
  const inBox = body.contains(header)
  const vb = body.getBoundingClientRect()
  const x0 = Math.max(r.left, vb.left), x1 = Math.min(r.right, vb.right)
  return {
    overflow: inBox ? body.scrollWidth - body.clientWidth : header.scrollWidth - header.clientWidth,
    focusable: focusable.length, h: inBox ? body.scrollLeft : header.scrollLeft, b: body.scrollLeft, bTop: body.scrollTop, page: window.scrollY,
    inBox, pt: { x: (x0 + x1) / 2, y: r.y + r.height / 2 },
  }
}
async function runNoFocusableHeaderLane(context, page) {
  const story = 'no-focusable-header-probe'
  const reopen = async (inject, arg) => {
    if (!(await open(page, story, '[data-datatable-header-panel="center"] [role="columnheader"]'))) return null
    if (inject) await page.evaluate(inject, arg)
    await settle(page)
    const s = await page.evaluate(headerProbeState)
    if (!s) { instrument(`A ${story}`, '找不到表頭中間區 / 表身中間區'); return null }
    if (!(s.overflow > 0) || s.focusable !== 0) { instrument(`A0 ${story}`, `表頭可捲 ${s.overflow}px、可聚焦 ${s.focusable} 個(應 > 0 與 0)—— 量的不是「沒有可聚焦表頭 + 溢出」`); return null }
    return s
  }
  // A1
  // 對照組:把表頭中間區改回自己的捲動盒(overflow-x:auto = 修前)。單盒結構 的表頭中間區跟內容等寬(inline min-width = 欄寬總和)、
  // 本身不溢出,另外把它壓成 200px 寬讓它真的捲得動(min-width 勝過 max-width,所以三個都要寫;main / F2 本來就比內容窄,這幾條不影響)
  const a1 = await reopen(SELFTEST ? () => {
    const h = document.querySelector('[data-datatable-header-panel="center"]')
    h.style.setProperty('overflow-x', 'auto', 'important')
    if (h.closest('[data-datatable-hscroll]')) for (const [k, v] of [['flex', '0 0 200px'], ['min-width', '0'], ['max-width', '200px']]) h.style.setProperty(k, v, 'important')
  } : null)
  if (a1) {
    await page.addScriptTag({ path: AXE_BUNDLE })
    const nodes = await page.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: ['scrollable-region-focusable'] })
      return r.violations.flatMap((v) => v.nodes.map((n) => n.html.slice(0, 120)))
    })
    check(`A1 ${story}:axe scrollable-region-focusable 0 個節點`, nodes.length === 0, nodes.length ? JSON.stringify(nodes) : '')
  }
  // 對照組破法:轉發收不到(main / F2 的 JS 轉發)+ 瀏覽器不准捲(單盒結構 是原生捲動,只攔監聽沒用)—— 兩代都會紅
  const block = (type) => { document.addEventListener(type, (e) => { e.stopImmediatePropagation(); e.preventDefault() }, { capture: true, passive: false }) }
  // A2:指標停在表頭上橫向滾輪
  const a2 = await reopen(SELFTEST ? block : null, 'wheel')
  if (a2) {
    await page.mouse.move(a2.pt.x, a2.pt.y)
    await page.mouse.wheel(120, 0)
    await settle(page)
    const s = await page.evaluate(headerProbeState)
    check(`A2 ${story}:指標停在表頭上橫向滾輪 120 → 表身捲動、表頭同值`, s.b > 0 && Math.abs(s.h - s.b) <= EDGE_TOL, `表身 ${s.b} / 表頭 ${s.h}`)
  }
  // A3:觸控在表頭上橫滑 150px
  const a3 = await reopen(SELFTEST ? block : null, 'touchmove')
  if (a3) {
    const cdp = await context.newCDPSession(page)
    try {
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
      const at = (x) => [{ x, y: a3.pt.y }]
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(a3.pt.x) })
      for (let k = 1; k <= 10; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(a3.pt.x - k * 15) })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await settle(page)
      const s = await page.evaluate(headerProbeState)
      check(`A3 ${story}:觸控在表頭上橫滑 150px → 表身捲動、表頭同值`, s.b > 0 && Math.abs(s.h - s.b) <= EDGE_TOL, `表身 ${s.b} / 表頭 ${s.h}`)
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    } finally {
      await cdp.detach().catch(() => {})
    }
  }
  // A4(2026-12-04 BL-107 第 2 項):直向為主的斜向滾輪(觸控板斜著往下滑,dx 4 / dy 60)不被表頭吞 —— 事件沒被 preventDefault、表身不橫捲;
  //   橫向為主的斜向滾輪(dx 60 / dy 4)照舊轉給表身(對照:儀器量得到「吞了」)。修前只要 dx ≠ 0 就吞(defaultPrevented、表身 4)。
  //   `--selftest`:表頭上掛一個一律 preventDefault 的滾輪監聽(= 吞)→ 直向那一筆必紅。
  const swallow = () => { document.querySelector('[data-datatable-header-panel="center"]').addEventListener('wheel', (e) => e.preventDefault(), { passive: false }) }
  const a4 = await reopen(SELFTEST ? swallow : null)
  if (a4) {
    await page.evaluate(() => { window.__a4 = []; document.addEventListener('wheel', (e) => window.__a4.push(e.defaultPrevented)) })
    await page.mouse.move(a4.pt.x, a4.pt.y)
    await page.mouse.wheel(4, 60)
    await settle(page)
    const v = await page.evaluate(() => ({ seen: window.__a4.length, prevented: window.__a4.some(Boolean), b: document.querySelector('[data-datatable-hscroll]').scrollLeft }))
    // 「表身不橫捲」只在表頭有自己的轉發時成立(main / F2:轉發只接橫向為主的那一筆);單盒結構 的表頭在原生捲動盒裡,
    // 斜向滾輪兩軸照原生捲動走 —— 跟指標停在表身上一樣(AG 37 指標停在表頭上時斜向不帶橫捲,已登記成刻意的差異:data-table.spec.md「與標竿的差異」)—— 這時要保證的只剩「沒被吞」(BL-107 的性質本身)。
    if (v.seen === 0) instrument(`A4 ${story}`, '文件收不到這一筆滾輪事件(儀器沒有看到它,不能判吞不吞)')
    else check(`A4 ${story}:直向為主的斜向滾輪(4, 60)不被吞${a4.inBox ? '' : '、表身不橫捲'}`, !v.prevented && (a4.inBox || v.b === 0), `preventDefault ${v.prevented}、表身 ${v.b}`)
    if (!SELFTEST) {
      await page.evaluate(() => { window.__a4 = [] })
      const b0 = v.b
      await page.mouse.wheel(60, 4)
      await settle(page)
      const h = await page.evaluate(() => ({ seen: window.__a4.length, prevented: window.__a4.some(Boolean), b: document.querySelector('[data-datatable-hscroll]').scrollLeft }))
      // 轉發那一代靠 preventDefault 攔下、自己寫表身;原生那一代(單盒結構)不攔,表身照原生捲動往右
      check(`A4 ${story}:橫向為主的斜向滾輪(60, 4)照舊捲到表身(對照)`, h.seen > 0 && (a4.inBox ? !h.prevented : h.prevented) && h.b > b0, `收到 ${h.seen} 筆、preventDefault ${h.prevented}、表身 ${b0} → ${h.b}`)
    }
  }
}

// ── A5(2026-12-08,BL-360):勾選表的捲動區鍵盤到得了 ─────────────────────────────────────────────
// 要保證的性質(data-table.spec.md「A11y 預設」Focus 段):中間捲動區真的捲得動、且這張表沒有走遍每一格的鍵盤導覽(只有 spreadsheetMode 有)
//   時是 Tab 停點 —— 多選 / 單選、表頭有沒有可聚焦控件都一樣,只用 Tab 與方向鍵捲得到最右欄與最後一列、且不改選取;
//   根節點與捲動區之間沒有別的停點時根節點讓位(不成連續兩站)。
// 夾具:第一行夾具(test-only)5 欄 8 列、表身上限 160px、外框 600 → 兩軸都溢出;`headerControls: false` = 全欄不排序 + 關 ⌄ 選單。
// 量法:從頁首只按 Tab、從頁尾只按 Shift+Tab 走過表格裡每一站(只靠 Tab 的聚焦捲動也算);每一站另外重開一次、走到那一站後按 → 與 ↓ 各 20 下。
//   到得了 = 某一站讓「最右欄第一列的字」橫向、「最後一列第一欄的字」縱向整段落在表身可見範圍內,而且勾選狀態沒變、沒有打開選單。
// **Safari 語意**:Chrome 會把「裡面沒有可聚焦元素」的捲動盒自動排進 Tab 順序(https://developer.chrome.com/blog/keyboard-focusable-scrollers;
//   本機 Chromium 147 用 --disable-features / --disable-blink-features 都關不掉),Safari 不會,DS 的保證不能靠它 —— 每按一次鍵之前,
//   把頁面上「作者沒給 tabindex、又捲得動」的捲動盒設成 tabindex=-1(DS 自己給的 tabindex 不動;DS 之後改成 0 時 React 會蓋回去)。
// 儀器:表身兩軸真的溢出、表頭可聚焦控件個數符合組別;空表那組表身真的橫向溢出。不成立 = INSTRUMENT-FAIL。
// 表頭與走得出(2026-12-10,BL-366;data-table.spec.md L2「八、a11y 預設」單選那一條):每一組正向 Tab 走到的表頭站數 = 表頭此刻在 Tab 路上的控件數
//   (tabIndex ≥ 0、沒停用、看得見;⌄ 欄位選單收起時寬 0 也算),反向 Shift+Tab 在上限內走出表格。修前單選 RadioGroup 的根(包整張表、tabIndex 0、
//   聚焦時轉給圓鈕)讓正向從表外直接跳到圓鈕、反向「圓鈕 → 表頭 → 根節點 → RadioGroup 根 → 圓鈕」繞圈(b1be6858 建置實跑兩組皆紅)。
// `--selftest`:在 window 捕獲階段攔下根節點的 focusin 與捲動區的 keydown(= 根節點不讓位;React 的 onFocus / onKeyDown 收不到),
//   多選無表頭控件、單選兩組另外每按一次鍵之前拿掉捲動區 DS 給的 tabindex —— 兩樣合起來 = 修前的勾選模式 → 那三組必紅;
//   空表那組只攔讓位 →「不成連續兩站」必紅。只拿 tabindex 不攔讓位不夠:Shift+Tab 從表外進到根節點時,讓位照樣把焦點交給捲動區
//   (2026-12-08 第一版對照組因此單選無表頭控件那組沒紅)。單選兩組另外每按一次鍵之前把 RadioGroup 根設回 tabindex=0(Radix 的聚焦轉送仍掛著
//   = BL-366 修前)→「表頭 / 走得出」必紅;這一條對照組只跑在單選兩組(多選沒有 RadioGroup,注入不到)。
// 修前對照(實跑 2026-12-08,`--build=` 436bf038 + 夾具的建置):多選無表頭控件(最右欄到不了)、單選有表頭控件(最後一列到不了)、
//   單選無表頭控件(兩個都到不了)、空表(捲動區不是停點)4 項紅;多選有表頭控件那組綠(表頭控件聚焦時捲過去、勾選框聚焦時捲到列)。
const A5_COLS = ['t_string', 't_number', 't_currency', 't_date', 't_select']
const A5_COMBOS = [
  { label: '多選 × 表頭有可聚焦控件', cfg: { selectable: 'multi' } },
  { label: '多選 × 表頭沒有可聚焦控件', cfg: { selectable: 'multi', headerControls: false }, strip: true },
  { label: '單選 × 表頭有可聚焦控件', cfg: { selectable: 'single' }, strip: true, rootTab: true },
  { label: '單選 × 表頭沒有可聚焦控件', cfg: { selectable: 'single', headerControls: false }, strip: true, rootTab: true },
  { label: '多選空表 × 表頭沒有可聚焦控件、不限高', cfg: { selectable: 'multi', headerControls: false, rowCount: 0, maxHeight: undefined }, empty: true },
]
const A5_MAX_PRESSES = 30
const a5Url = (cfg) => `${server.origin}/${STORY('first-line-matrix')}&tblcfg=${encodeURIComponent(JSON.stringify({
  size: 'md', hug: false, editable: false, cols: A5_COLS, rows: 'single', rowCount: 8, maxHeight: 160, width: 600, ...cfg,
}))}`
/** 頁面端,每按一次鍵之前:Safari 語意 + 對照組的破法 */
function a5Prepare({ strip, block, rootTab }) {
  const fx = document.querySelector('[data-first-line-fixture]')
  const root = fx?.querySelector('[data-data-table-outer]')
  // 捲動區的停點:捲動盒本身(main / F2),或捲動盒裡的 [data-datatable-scroll-stop](單盒結構)
  const body = fx?.querySelector('[data-datatable-scroll-stop]') ?? fx?.querySelector('[data-datatable-hscroll]')
  if (strip && body) body.removeAttribute('tabindex')
  // 對照組(BL-366 修前):RadioGroup 根回到 Radix 預設的 tabindex=0(React 給的 -1 不變,不會蓋回來)
  const group = fx?.querySelector('[role="radiogroup"]')
  if (rootTab && group) group.setAttribute('tabindex', '0')
  if (block && root && body && !window.__a5Blocked) {
    window.__a5Blocked = true
    window.addEventListener('focusin', (e) => { if (e.target === root) e.stopImmediatePropagation() }, true)
    window.addEventListener('keydown', (e) => { if (e.target === body) e.stopImmediatePropagation() }, true)
    // 單盒結構:表頭與列都在原生捲動盒裡,焦點停在裡面任何控件上按方向鍵,瀏覽器都會捲這個盒子(原生預設動作)——
    // 拿掉停點不足以造出「鍵盤捲不到」;對照組另外攔下盒子裡方向 / 翻頁鍵的預設動作,證明儀器量得到「到不了」
    const box = fx?.querySelector('[data-datatable-hscroll]')
    if (box && box.contains(fx.querySelector('[data-datatable-header-panel]'))) {
      window.addEventListener('keydown', (e) => {
        if (box.contains(e.target) && /^(Arrow|Page|Home$|End$)/.test(e.key)) e.preventDefault()
      }, true)
    }
  }
  for (const el of document.body.querySelectorAll('*')) {
    if (el.hasAttribute('tabindex')) continue
    const cs = getComputedStyle(el)
    if (!/(auto|scroll)/.test(`${cs.overflowX} ${cs.overflowY}`)) continue
    if (el.scrollWidth - el.clientWidth > 1 || el.scrollHeight - el.clientHeight > 1) el.setAttribute('tabindex', '-1')
  }
}
/** 頁面端:表身捲動位置連續 5 個影格不變(鍵盤捲動可能是動畫),上限約 2 秒 */
function a5Quiet() {
  const body = document.querySelector('[data-first-line-fixture] [data-datatable-hscroll]')
  return new Promise((resolve) => {
    let last = '', same = 0, n = 0
    const tick = () => {
      const k = body ? `${body.scrollLeft},${body.scrollTop}` : ''
      same = k === last ? same + 1 : 0
      last = k
      if (same >= 5 || ++n > 120) resolve(); else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}
/** 頁面端:焦點在哪、最右欄 / 最後一列看不看得到、勾選狀態 */
function a5State({ firstCol, lastCol }) {
  const fx = document.querySelector('[data-first-line-fixture]')
  const root = fx?.querySelector('[data-data-table-outer]')
  const body = fx?.querySelector('[data-datatable-hscroll]')
  if (!root || !body) return null
  const a = document.activeElement
  const stopEl = fx.querySelector('[data-datatable-scroll-stop]') ?? body
  const where = a === root ? 'root' : a === stopEl ? 'center' : a && a !== fx && fx.contains(a) ? 'other' : 'out'
  let path = '' // 元素身分(去重用):從夾具往下的子節點序號鏈
  for (let el = a; el && el !== fx && el.parentElement; el = el.parentElement) path = `${[...el.parentElement.children].indexOf(el)}.${path}`
  const inHeader = where === 'other' && !!a.closest('[data-datatable-header-panel]')
  const desc = where === 'out' ? 'out'
    : `${a.tagName.toLowerCase()}${a.getAttribute('role') ? `[${a.getAttribute('role')}]` : ''}${a.getAttribute('aria-label') ? ` "${a.getAttribute('aria-label')}"` : ''}${where === 'root' ? '(根節點)' : where === 'center' ? '(捲動區)' : ''}`
  const b = body.getBoundingClientRect()
  const vis = { l: b.left + body.clientLeft, t: b.top + body.clientTop, r: b.left + body.clientLeft + body.clientWidth, btm: b.top + body.clientTop + body.clientHeight }
  // 2026-12-13 BL-011 第 2 步:捲動盒裡還有左 / 右釘選面板(畫在中間區上面)—— 中間區看得到的橫向範圍 = 左面板右緣到右面板左緣
  const lp = body.querySelector('[data-datatable-panel="left"]'), rp = body.querySelector('[data-datatable-panel="right"]')
  if (lp) vis.l = Math.max(vis.l, lp.getBoundingClientRect().right)
  if (rp) vis.r = Math.min(vis.r, rp.getBoundingClientRect().left)
  // 單盒結構:表頭在捲動盒裡黏頂(列的可見範圍從表頭下緣開始);佔版面的直向代理捲軸疊在捲動盒最右(列的可見範圍到它左緣)
  const hdr = body.querySelector('.dtHeaderRowGroup')
  if (hdr) vis.t = Math.max(vis.t, hdr.getBoundingClientRect().bottom)
  const vp = fx.querySelector('[data-datatable-vscroll-proxy]:not([data-overlay])')
  if (vp) vis.r = Math.min(vis.r, vp.getBoundingClientRect().left)
  const textRect = (el) => {
    if (!el) return null
    let u = null
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.textContent.trim()) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      for (const r of range.getClientRects()) {
        if (!r.width) continue
        u = u ? { l: Math.min(u.l, r.left), t: Math.min(u.t, r.top), r: Math.max(u.r, r.right), btm: Math.max(u.btm, r.bottom) } : { l: r.left, t: r.top, r: r.right, btm: r.bottom }
      }
    }
    return u
  }
  const rows = [...(body.matches('[data-datatable-panel="center"]') ? body.querySelectorAll('[role="row"]') : body.querySelectorAll('[data-datatable-panel="center"] [role="row"]'))]
  const lastColText = textRect(rows[0]?.querySelector(`[data-column-id="${lastCol}"]`))
  const lastRowText = textRect(rows.at(-1)?.querySelector(`[data-column-id="${firstCol}"]`))
  return {
    where, desc, path, inHeader,
    x: !!lastColText && lastColText.l >= vis.l - 0.5 && lastColText.r <= vis.r + 0.5,
    y: !!lastRowText && lastRowText.t >= vis.t - 0.5 && lastRowText.btm <= vis.btm + 0.5,
    overflowX: body.scrollWidth - body.clientWidth, overflowY: body.scrollHeight - body.clientHeight,
    headerFocusable: root.querySelectorAll('[data-datatable-header-panel="center"] :is(a[href], button, input, [tabindex]:not([tabindex="-1"]))').length,
    // 表頭(三區)此刻在 Tab 路上的控件數:BL-366 的「正向走得到表頭每一個控件」拿它當分母
    headerTabbable: [...root.querySelectorAll('[data-datatable-header-panel] *')].filter((el) => el.tabIndex >= 0 && !el.disabled && !el.closest('[inert]') && el.getClientRects().length > 0).length,
    sel: [...fx.querySelectorAll('[role="checkbox"], [role="radio"]')].map((e) => e.getAttribute('aria-checked')).join(','),
    menu: !!document.querySelector('[role="menu"][data-state="open"]'),
  }
}
async function runKeyboardReachLane(page) {
  const opts = { firstCol: A5_COLS[0], lastCol: A5_COLS.at(-1) }
  for (const combo of A5_COMBOS) {
    if (SELFTEST && !combo.strip && !combo.empty) continue // 這組修前就到得了(表頭控件聚焦時捲過去、勾選框聚焦時捲到列):拿掉停點也不紅,對照組不跑
    const prep = { strip: SELFTEST && !!combo.strip, block: SELFTEST, rootTab: SELFTEST && !!combo.rootTab }
    const load = async () => {
      try {
        await openStory(page, a5Url(combo.cfg), { waitFor: '[data-first-line-fixture] [data-datatable-hscroll]', settleFrames: 10, notFound: server.notFound })
      } catch (error) {
        if (!(error instanceof StoryRenderInstrumentError)) throw error
        instrument(`A5 ${combo.label}`, error.message)
        return null
      }
      return page.evaluate(a5State, opts)
    }
    const press = async (key) => { await page.evaluate(a5Prepare, prep); await page.keyboard.press(key) }
    const s0 = await load()
    if (!s0) return
    const instrOk = combo.empty
      ? s0.overflowX > 1
      : s0.overflowX > 1 && s0.overflowY > 1 && (combo.cfg.headerControls === false ? s0.headerFocusable === 0 : s0.headerFocusable > 0)
    if (!instrOk) { instrument(`A5 ${combo.label}`, `表身溢出 ${s0.overflowX} × ${s0.overflowY}px、表頭可聚焦 ${s0.headerFocusable} 個 —— 不是這一組要量的情境`); continue }
    // 1. 走一遍:正向只按 Tab、反向只按 Shift+Tab
    const walks = {}
    for (const [dir, key] of [['f', 'Tab'], ['b', 'Shift+Tab']]) {
      if (dir === 'b' && !(await load())) return
      const seq = []
      let looped = false
      for (let k = 1; k <= A5_MAX_PRESSES; k++) {
        await press(key)
        await page.evaluate(a5Quiet)
        await settle(page)
        const s = await page.evaluate(a5State, opts)
        if (s.where === 'out') { if (seq.length || k > 3) break; continue }
        seq.push({ ...s, k, key })
        if (k === A5_MAX_PRESSES) looped = true
      }
      walks[dir] = { seq, looped }
    }
    // 2. 不成連續兩站(正向「根節點 → 捲動區」、反向「捲動區 → 根節點」)
    const adj = []
    walks.f.seq.forEach((s, i) => { if (s.where === 'root' && walks.f.seq[i + 1]?.where === 'center') adj.push(`正向第 ${s.k}–${s.k + 1} 下`) })
    walks.b.seq.forEach((s, i) => { if (s.where === 'center' && walks.b.seq[i + 1]?.where === 'root') adj.push(`反向第 ${s.k}–${s.k + 1} 下`) })
    const trail = (w) => w.seq.map((s) => s.desc).join(' → ') + (w.looped ? ` …(按到 ${A5_MAX_PRESSES} 下還在表格裡)` : '')
    // 3. 正向走得到表頭每一個控件、反向走得出表格(BL-366;對照組只在有注入的單選兩組判)
    if (!SELFTEST || combo.rootTab) {
      const headerStops = new Set(walks.f.seq.filter((s) => s.inHeader).map((s) => s.path)).size
      check(`A5 ${combo.label}:正向 Tab 走得到表頭每一個控件(${s0.headerTabbable} 個)、反向 Shift+Tab 走得出表格`,
        headerStops === s0.headerTabbable && !walks.b.looped,
        `正向走到表頭 ${headerStops} 站 / 應 ${s0.headerTabbable}${walks.b.looped ? `;反向按到 ${A5_MAX_PRESSES} 下還在表格裡` : ''} | 正向 ${trail(walks.f)} | 反向 ${trail({ seq: walks.b.seq.slice(0, 12), looped: walks.b.looped })}`)
    }
    if (combo.empty) {
      const centerStop = walks.f.seq.some((s) => s.where === 'center')
      check(`A5 ${combo.label}:捲動區是停點、根節點與捲動區不成連續兩站`, adj.length === 0 && centerStop,
        `${adj.join('、')}${centerStop ? '' : ' 捲動區不是停點'} | 正向 ${trail(walks.f)} | 反向 ${trail(walks.b)}`)
      continue
    }
    if (!SELFTEST) check(`A5 ${combo.label}:根節點與捲動區不成連續兩站`, adj.length === 0, `${adj.join('、')} | 正向 ${trail(walks.f)} | 反向 ${trail(walks.b)}`)
    // 4. 每一站(去重,取最少按鍵數)按方向鍵
    const reach = { x: [], y: [] }
    for (const s of [...walks.f.seq, ...walks.b.seq]) {
      if (s.sel !== s0.sel || s.menu) continue
      if (s.x) reach.x.push(`${s.desc}(只按 ${s.key})`)
      if (s.y) reach.y.push(`${s.desc}(只按 ${s.key})`)
    }
    const stops = new Map()
    for (const s of [...walks.f.seq, ...walks.b.seq]) if (!stops.has(s.path) || stops.get(s.path).k > s.k) stops.set(s.path, s)
    const changed = []
    for (const stop of stops.values()) {
      if (!(await load())) return
      for (let k = 1; k <= stop.k; k++) await press(stop.key)
      await page.evaluate(a5Quiet)
      await settle(page)
      const at = await page.evaluate(a5State, opts)
      if (at.path !== stop.path) { instrument(`A5 ${combo.label}`, `重按 ${stop.k} 下 ${stop.key} 沒有回到同一站(${at.desc} ≠ ${stop.desc})`); continue }
      for (const key of ['ArrowRight', 'ArrowDown']) for (let i = 0; i < 20; i++) await page.keyboard.press(key)
      await page.evaluate(a5Quiet)
      await settle(page)
      const s = await page.evaluate(a5State, opts)
      if (s.sel !== s0.sel || s.menu) { changed.push(`${stop.desc}${s.menu ? '(打開選單)' : '(改了選取)'}`); continue }
      if (s.x) reach.x.push(`${stop.desc} + 方向鍵`)
      if (s.y) reach.y.push(`${stop.desc} + 方向鍵`)
    }
    check(`A5 ${combo.label}:只用 Tab 與方向鍵捲得到最右欄與最後一列、不改選取`, reach.x.length > 0 && reach.y.length > 0,
      `最右欄:${reach.x[0] ?? '到不了'};最後一列:${reach.y[0] ?? '到不了'}${changed.length ? `;方向鍵會改選取 / 開選單的站(不算):${changed.join('、')}` : ''} | 正向 ${trail(walks.f)}`)
  }
}

// 每個 lane 只開**一個** context + page(縮放用網址參數切換):`--single-process` 的 Chromium 關掉一個 context 再開新的,
// 下一個 newPage 會讓整個瀏覽器 SIGTRAP(2026-10-13 本機兩次實測)。
const lanePage = async (browser, extra = {}) => {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, ...extra })
  const page = await context.newPage()
  await page.addInitScript(scaleInit)
  return { context, page }
}
// ── B 段:代理捲軸與單一捲動盒,原生捲軸 / 三區裁切原本保證的事 ─────────────────────────────────
/** 對照組:只在頁面上把修法關掉(攔下代理的事件 / 蓋掉那一條樣式),每一種都必須讓自己那條變紅 */
const PROXY_SABOTAGE = {
  wheel: { events: ['wheel'] }, focus: { events: ['mousedown'] }, hover: { events: ['pointerover', 'pointerout'] },
  lane: { css: '[data-datatable-panel="center"]{isolation:auto !important}' },
  strip: { css: '[data-datatable-vscroll-proxy]{background:none !important}' },
  covered: { drop: ['[data-covered-edges]', 'data-covered-edges'] },
  chain: { css: '[data-datatable-hscroll]{overscroll-behavior-x:contain}' },
  // 橫代理的內層加寬一個直捲軸(修前的算法)、直的加高 15px
  span: { css: '[data-datatable-hscroll-proxy] > div{box-sizing:content-box;padding-right:15px} [data-datatable-vscroll-proxy] > div{box-sizing:content-box;padding-bottom:15px}' },
  outside: { events: ['wheel'], sel: '[data-dt-overlay-host],[data-datatable-scroll-corner],[data-drag-overlay-portal]' },
  stuck: { css: '[data-covered-edges] * { scroll-margin: 0 !important }' },
  select: { stealFocus: true }, // 修前的時機:按下後馬上把焦點交給停點
  tint: { css: '[data-datatable-vscroll-proxy],[data-datatable-hscroll-proxy]{background-color:var(--surface) !important}' },
  // 釘選欄到底也帶動頁面(修前)/ 離開釘選欄沒有還原 / 整張表都不帶動頁面
  pinned: { css: '[data-datatable-hscroll]{overscroll-behavior-y:auto !important}' },
  // 離開有兩道看守:面板自己的滑出,與指標到了別處(lib/own-table.ts `watchPointerOver`)。只擋一道,另一道照樣還原
  left: { events: ['pointerleave', 'pointerover'], sel: '*' },
  contain: { css: '[data-datatable-hscroll]{overscroll-behavior-y:contain !important}' },
  // 到了邊緣按鍵還是攔下(修前)/ 還沒到邊緣就不攔,瀏覽器跟著再捲一次
  eat: { key: 'eat' }, twice: { key: 'pass' },
  touch: { css: '[data-datatable-vscroll-proxy][data-active],[data-datatable-hscroll-proxy][data-active]{pointer-events:auto !important}' },
}
const PROXY_SEL = '[data-datatable-hscroll-proxy],[data-datatable-vscroll-proxy],[data-datatable-vscroll-start],[data-datatable-vscroll-start-hit]'
const proxyGeometry = () => {
  const box = document.querySelector('[data-datatable-hscroll]'), root = box.parentElement
  const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }
  const v = root.querySelector('[data-datatable-vscroll-proxy]'), h = root.querySelector('[data-datatable-hscroll-proxy]')
  return {
    box: rect(box), v: rect(v), h: rect(h), overlay: !!v?.hasAttribute('data-overlay'), maxX: box.scrollWidth - box.clientWidth, maxY: box.scrollHeight - box.clientHeight,
    left: rect(box.querySelector('[data-datatable-rows] > [data-datatable-panel="left"]')), right: rect(box.querySelector('[data-datatable-rows] > [data-datatable-panel="right"]')),
    header: rect(box.querySelector('.dtHeaderRowGroup')), coarse: matchMedia('(pointer: coarse)').matches,
  }
}
const boxAt = (page) => page.evaluate(() => { const b = document.querySelector('[data-datatable-hscroll]'); return { x: Math.round(b.scrollLeft), y: Math.round(b.scrollTop) } })
/** 等捲動停下來(連續兩次讀到同一個位置) */
const boxSettled = async (page) => {
  let last = null
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(60) // 固定等待:輪詢間隔,等的是捲動位置不再變
    const now = await boxAt(page)
    if (last && now.x === last.x && now.y === last.y && i > 2) return now
    last = now
  }
  return last
}
const boxTo = async (page, x, y) => { await page.evaluate(([x, y]) => { const b = document.querySelector('[data-datatable-hscroll]'); b.scrollLeft = x; b.scrollTop = y }, [x, y]); return boxSettled(page) }
async function runProxyLane(page, name, { touch = false } = {}) {
  const lane = `[${name}]`
  if (!(await open(page, 'roadmap-all-in-one'))) return
  const g = await page.evaluate(proxyGeometry)
  if (!g.v || !g.h || !g.left || g.maxX < 400 || g.maxY < 400 || g.overlay !== (name !== 'classic') || g.coarse !== touch) {
    instrument(`B 段 ${lane}`, `幾何不是要量的情境:${JSON.stringify(g)}`)
    return
  }
  const sabotage = async (key) => {
    if (!SELFTEST) return
    await page.evaluate(([s, sel]) => {
      window.__proxySabotage?.()
      // 也看 relatedTarget:React 的「進入」是從旁邊那個元素的 pointerout 算出來的
      const block = (e) => { if ([e.target, e.relatedTarget].some((n) => n instanceof Element && n.closest(sel))) e.stopImmediatePropagation() }
      for (const type of s.events ?? []) window.addEventListener(type, block, true)
      const key = (e) => { if (s.key === 'eat') e.preventDefault(); else e.preventDefault = () => {} }
      if (s.key) window.addEventListener('keydown', key, true)
      const style = document.createElement('style'); style.textContent = s.css ?? ''; document.head.append(style)
      if (s.drop) for (const el of document.querySelectorAll(s.drop[0])) el.removeAttribute(s.drop[1])
      if (s.stealFocus) window.addEventListener('mousedown', () => setTimeout(() => document.querySelector('[data-datatable-scroll-stop]')?.focus({ preventScroll: true }), 0), true)
      window.__proxySabotage = () => { for (const type of s.events ?? []) window.removeEventListener(type, block, true); window.removeEventListener('keydown', key, true); style.remove() }
    }, [PROXY_SABOTAGE[key], PROXY_SABOTAGE[key].sel ?? PROXY_SEL])
  }
  const mid = { x: (g.left.r + (g.right?.l ?? g.box.r)) / 2, y: (g.header.b + g.box.b) / 2 }
  const at = { h: { x: mid.x, y: g.h.b - 5 }, v: { x: g.v.r - 5, y: mid.y } }
  if (touch) {
    // B6:真的觸控事件。先在中間捲一下(捲軸出現),馬上從邊緣往另一個方向滑
    await sabotage('touch')
    const cdp = await page.context().newCDPSession(page)
    const swipe = async (x, y, dx, dy) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 12, y: y + (dy * i) / 12 }] }); await page.waitForTimeout(16) } // 固定等待:手指移動的節奏,一格一點
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    for (const [label, warm, go, axis] of [['右緣往橫向滑', [mid.x, mid.y, 0, -120], [at.v.x, mid.y, -200, 0], 'x'], ['下緣往直向滑', [mid.x, mid.y, -120, 0], [mid.x, at.h.y, 0, -200], 'y']]) {
      await boxTo(page, 0, 0)
      await swipe(...warm)
      const a = await boxAt(page)
      await swipe(...go)
      const z = await boxSettled(page)
      check(`B6 ${lane}:捲完馬上從${label},表照樣捲`, z[axis] - a[axis] > 100, `位移 ${z[axis] - a[axis]}px(手指滑 200px)`)
    }
    return
  }
  // B1:與停在表身上同一個手勢、同一個距離
  await sabotage('wheel')
  const wheel = async (pt, dx, dy) => {
    await boxTo(page, 0, 0)
    if (g.overlay) { // 自動隱藏的捲軸要先捲一下自己那一軸才會出現、才接指標
      await page.mouse.move(mid.x, mid.y); await page.mouse.wheel(dx ? 0 : 60, dx ? 60 : 0); await page.waitForTimeout(120) // 固定等待:捲軸只在捲動後 550ms 內出現,等得太久就收了
    }
    await page.mouse.move(pt.x, pt.y, { steps: 2 })
    const a = await boxAt(page)
    await page.mouse.wheel(dx, dy)
    const z = await boxSettled(page)
    return dx ? z.x - a.x : z.y - a.y
  }
  for (const [label, pt, dx, dy] of [['橫捲軸上滾直向', at.h, 0, 300], ['直捲軸上滾橫向', at.v, 300, 0]]) {
    const ref = await wheel(mid, dx, dy), got = await wheel(pt, dx, dy)
    if (!ref) { instrument(`B1 ${lane} ${label}`, '停在表身上滾也不動,手勢沒送進去'); continue }
    check(`B1 ${lane}:停在${label}與停在表身上同一個距離`, Math.abs(got - ref) <= 1, `${got}px / 表身 ${ref}px`)
  }
  // B12
  await sabotage('span')
  const span = await page.evaluate(() => {
    const root = document.querySelector('[data-datatable-hscroll]').parentElement, q = (s) => root.querySelector(s), b = q('[data-datatable-hscroll]'), h = q('[data-datatable-hscroll-proxy]'), v = q('[data-datatable-vscroll-proxy]')
    return { 橫: [h.scrollWidth - h.clientWidth, b.scrollWidth - b.clientWidth], 直: [v.scrollHeight - v.clientHeight, b.scrollHeight - b.clientHeight] }
  })
  for (const [axis, [proxy, box]] of Object.entries(span)) check(`B12 ${lane}:${axis}捲軸的可捲量 = 捲動盒的可捲量`, Math.abs(proxy - box) <= 1, `${proxy} / ${box}px`)
  // B13
  await sabotage('outside')
  // 外層頁面直橫都要捲得動,才看得出滾輪有沒有漏給它;頁面捲軸藏起來,免得佔掉寬度、表格換位置
  await page.evaluate(() => {
    const pad = Object.assign(document.createElement('div'), { id: 'b13-pad' }), style = Object.assign(document.createElement('style'), { id: 'b13-style', textContent: 'html{scrollbar-width:none}' })
    pad.style.cssText = 'width:300vw;height:200vh'
    document.head.append(style); document.body.append(pad)
  })
  const pageAt = () => page.evaluate(() => ({ x: Math.round(scrollX), y: Math.round(scrollY) }))
  const pageRoom = await page.evaluate(() => { scrollTo(200, 200); const at = [scrollX, scrollY]; scrollTo(0, 0); return at })
  if (pageRoom.some((v) => v < 200)) instrument(`B13 ${lane}`, `外層頁面捲不動(${pageRoom.join('/')}),看不出滾輪有沒有漏給它`)
  const leaked = []
  /** 滾一下:回傳表格走了多少;外層頁面走了多少記進 leaked,量完捲回原位 */
  const push = async (label, dx, dy) => {
    const a = await boxAt(page)
    await page.mouse.wheel(dx, dy)
    const z = await boxSettled(page), p = await pageAt()
    if (p.x || p.y) { leaked.push(`${label}往${dx ? '橫' : '直'}頁面走了 ${dx ? p.x : p.y}px`); await page.evaluate(() => scrollTo(0, 0)) }
    return dx ? z.x - a.x : z.y - a.y
  }
  /** 指標停在那一列,等列首把手浮出來、接得到指標才回傳它的中心;等不到回傳 null。
   *  捲動之後,指標真的再動一次把手才會出現(data-table.spec.md「捲動即藏、真實移動才顯」)。機器慢時,上一段捲動的事件會跟這次移動擠在同一格、
   *  排在移動後面,把手剛出現就又藏起來 —— 同一次等得再久都等不到,所以每一輪都讓指標再動 1px 才等。 */
  const rowHandle = async () => {
    const up = () => { const e = [...document.querySelectorAll('[data-row-drag-handle]')].find((n) => getComputedStyle(n).pointerEvents !== 'none'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
    for (let i = 0; i < 4; i++) {
      await page.mouse.move(mid.x + (i % 2), mid.y)
      if (!(await page.waitForFunction(up, null, { timeout: 1500 }).catch(() => null))) continue
      await settle(page) // 停下來再讀:等的時候又來一個捲動事件,把手會再藏起來
      const at = await page.evaluate(up)
      if (at) return at
    }
    return null
  }
  const outside = []
  // 把手:指標先停在那一列,把手浮出來再移上去。左半邊在表格外面
  for (const [part, off] of [['左半邊', -8], ['中心', 0], ['右半邊', 8]]) {
    await boxTo(page, 0, 300)
    const h = await rowHandle()
    if (!h) { instrument(`B13 ${lane}`, '停在列上,把手沒有出現'); break }
    const pt = { x: h.x + off, y: h.y }
    await page.mouse.move(pt.x, pt.y, { steps: 2 }); await settle(page)
    if (!(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[data-row-drag-handle]'), pt))) { instrument(`B13 ${lane}`, `把手${part}打不到把手`); continue }
    // 停久一點,把手的提示會打開:開著時滾也要捲
    if (part === '中心' && !(await page.waitForSelector('[role="tooltip"]', { state: 'attached', timeout: 3000 }).catch(() => null))) instrument(`B13 ${lane}`, '停在把手上,提示沒有打開')
    const first = await push(`把手${part}`, 0, 120)
    await page.waitForTimeout(700) // 固定等待:超過瀏覽器把連續滾輪算成同一次手勢的 500ms,第二下才是新的一次
    outside.push([`把手${part}`, '直', first], [`把手${part},停手再滾`, '直', await push(`把手${part},停手再滾`, 0, 120)])
    await page.waitForTimeout(700) // 固定等待:同上
    outside.push([`把手${part}`, '橫', await push(`把手${part}`, 120, 0)])
  }
  // 核對清單:外框內縮 2px(外框線本身 1px 不算)逐點打,把手浮著時掃
  const strangers = await page.evaluate(() => {
    const box = document.querySelector('[data-datatable-hscroll]'), root = box.closest('[data-data-table-outer]'), r = root.getBoundingClientRect(), out = new Map()
    const own = [root, document.querySelector('[data-dt-overlay-host]')] // 提示、選單掛在 body,它們自己把滾輪交給錨點的捲動區(lib/overlay-scroll-handoff.ts)
    const known = '[data-datatable-hscroll-proxy],[data-datatable-vscroll-proxy],[data-datatable-vscroll-start-hit],[data-datatable-scroll-corner],[data-row-drag-handle]'
    for (let y = r.top + 2; y < Math.min(r.bottom - 2, innerHeight); y += 5) for (let x = Math.max(r.left + 2, 0); x < Math.min(r.right - 2, innerWidth); x += 5) {
      const e = document.elementFromPoint(x, y)
      if (!e || box.contains(e) || e.closest(known) || !own.some((o) => o?.contains(e))) continue
      const k = `${e.tagName.toLowerCase()}${[...e.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}]`).join('')}`
      out.set(k, [(out.get(k)?.[0] ?? 0) + 1, Math.round(x), Math.round(y)])
    }
    return [...out].map(([k, [n, x, y]]) => `${k} ${n} 點,例 (${x}, ${y})`)
  })
  if (!SELFTEST) check(`B13 ${lane}:外框裡沒有別的東西擋住滾輪`, strangers.length === 0, strangers.join(';') || '每一點都打得到捲動盒或已知的零件')
  const corner = await page.evaluate(() => { const r = document.querySelector('[data-datatable-scroll-corner]')?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
  if (!g.overlay && !corner) instrument(`B13 ${lane}`, '找不到兩條捲軸的交會方塊')
  if (corner) for (const [axis, dx, dy] of [['直', 0, 120], ['橫', 120, 0]]) { await boxTo(page, 0, 0); await page.mouse.move(corner.x, corner.y); outside.push(['交會方塊', axis, await push('交會方塊', dx, dy)]) }
  // 拖著不放時滾:指標停在整數座標與半個像素各一次;再各拖到表格外面一次
  for (const [what, half, away] of [['列', 0], ['列', 0.5], ['欄', 0], ['欄', 0.5], ['列', 0.5, true], ['欄', 0.5, true]]) {
    await boxTo(page, 0, 300)
    await page.mouse.move(mid.x, mid.y); await settle(page) // 拖欄之前也先回到表身
    const from = what === '列' ? await rowHandle() : await page.evaluate(() => {
      const r = [...document.querySelectorAll('[data-datatable-header-panel="center"] [role="columnheader"]')].find((n) => n.getBoundingClientRect().left > 300)?.getBoundingClientRect(); return r && { x: r.left + 24, y: r.top + r.height / 2 }
    })
    if (!from) { instrument(`B13 ${lane}`, `找不到可以拖的${what}`); continue }
    from.x = Math.floor(from.x) + half; from.y = Math.floor(from.y) + half
    await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(from.x + 40, from.y + (what === '列' ? 30 : 4), { steps: 8 })
    await page.waitForSelector('[data-drag-overlay-portal] > *', { state: 'attached', timeout: 3000 }).catch(() => null); await settle(page)
    const on = { x: from.x + 40, y: from.y + (what === '列' ? 30 : 4) }
    const ghost = await page.evaluate(({ x, y }) => ({ up: !!document.querySelector('[data-drag-overlay-portal] > *'), hit: !!document.elementFromPoint(x, y)?.closest('[data-drag-overlay-portal]') }), on)
    if (!ghost.up) instrument(`B13 ${lane}`, `拖${what}沒有拖起來`)
    else for (const [axis, dx, dy] of [['直', 0, 120], ['橫', 120, 0]]) {
      // 表格外面:直的停在左邊、橫的停在上方。停在別處,拖曳元件會自己把表格或頁面往那一邊捲,分不出是不是滾輪;頁面與表格在左緣、頁面在最上面就沒有得捲
      if (away) {
        const rim = await page.evaluate(() => { const r = document.querySelector('[data-data-table-outer]').getBoundingClientRect(); return { left: r.left, top: r.top } })
        const at = axis === '直' ? { x: Math.floor(rim.left) - 7.5, y: mid.y + 0.5 } : { x: mid.x + 0.5, y: Math.floor(rim.top) - 7.5 }
        if (at.x < 1 || at.y < 1) { instrument(`B13 ${lane}`, `表格${axis === '直' ? '左邊' : '上方'}沒有地方可以停`); continue }
        if (axis === '橫') await boxTo(page, 0, 0)
        await page.mouse.move(at.x, at.y, { steps: 4 }); await settle(page)
      }
      const label = `拖著一${what}${away ? '到表格外面' : ''}${half ? '、半個像素' : ''}${ghost.hit ? '(停在影子上)' : ''}`
      outside.push([label, axis, await push(label, dx, dy)])
    }
    // 放開之前先離開表頭:Esc 之後隔了一下才放開,瀏覽器會把按下與放開算成在表頭上點一下,表就排序了、列也不能拖了
    await page.keyboard.press('Escape'); await page.mouse.move(mid.x, mid.y); await page.mouse.up(); await settle(page)
  }
  const dead = outside.filter(([, , moved]) => !(moved > 60))
  check(`B13 ${lane}:停在捲動盒外面的零件上滾,直橫都捲得動(${outside.length} 種)`, dead.length === 0, dead.map(([k, axis, moved]) => `${k}往${axis}捲了 ${moved}px`).join('、') || '每一種都捲了')
  check(`B13 ${lane}:表還沒到底時,停在這些零件上滾頁面不動`, leaked.length === 0, leaked.join('、') || '頁面都沒動')
  // B14:頁面停在上下都還能捲的位置
  if (!g.right) instrument(`B14 ${lane}`, '這張表沒有右釘選欄')
  else {
    /** 表格捲到底(頂)之後,同一串滾輪再往前 240px、接著往回 240px:回傳 [頁面最多被帶動多少, 表格往回動了多少]。
     *  用 CDP 的連續手勢:`mouse.wheel` 每一格自成一串,瀏覽器每次重新決定捲誰,量不到「同一串留在頁面那一層」 */
    const cdp = await page.context().newCDPSession(page)
    const turn = async (pt, sign, meanwhile) => {
      await page.evaluate(() => scrollTo(0, 200)); await boxTo(page, 0, sign > 0 ? 1e7 : 0)
      const x = Math.round(pt.x), y = Math.round(pt.y)
      await page.mouse.move(x, y - 20); await page.mouse.move(x, y)
      await meanwhile?.()
      await page.waitForTimeout(700) // 固定等待:同上,讓這一段是新的一串
      const a = await boxAt(page)
      await page.evaluate(() => { window.__b14 = 0; window.onscroll = () => { window.__b14 = Math.max(window.__b14, Math.abs(scrollY - 200)) } })
      await cdp.send('Input.synthesizeScrollGesture', { x, y, yDistance: -240 * sign, yOverscroll: -240 * sign, speed: 1600, gestureSourceType: 'mouse' })
      const z = await boxSettled(page)
      return [await page.evaluate(() => { window.onscroll = null; return Math.round(window.__b14) }), (a.y - z.y) * sign]
    }
    const pinnedAt = (r) => ({ x: (r.l + r.r) / 2, y: mid.y }), turns = []
    await sabotage('pinned')
    for (const [k, r] of [['左釘選欄', g.left], ['右釘選欄', g.right]]) for (const [end, sign] of [['底', 1], ['頂', -1]]) turns.push([`${k}捲到${end}`, ...(await turn(pinnedAt(r), sign))])
    check(`B14 ${lane}:停在釘選欄上捲到底(頂)再滾,頁面不動`, turns.every(([, out]) => out === 0), turns.map(([k, out]) => `${k} ${out}px`).join('、'))
    check(`B14 ${lane}:停在釘選欄上捲到底(頂),往回滾表格馬上動`, turns.every(([, , back]) => back > 200), turns.map(([k, , back]) => `${k} ${back}px`).join('、'))
    const [out, back] = await turn(pinnedAt(g.left), 1, async () => { await page.keyboard.down('Meta'); await page.evaluate(() => window.dispatchEvent(new Event('blur'))) })
    await page.keyboard.up('Meta')
    check(`B14 ${lane}:停在釘選欄上按著 Cmd 切去別的視窗再回來,規則還在`, out === 0 && back > 200, `頁面動了 ${out}px、往回滾表格動了 ${back}px`)
    await sabotage('left')
    const [moved] = await turn(mid, 1)
    check(`B14 ${lane}:從釘選欄移到中間欄,捲到底照舊輪到頁面`, moved > 150, `頁面動了 ${moved}px`)
    await cdp.detach()
    // 選單伸到中間欄上方:滑鼠移進去再用 Esc 關掉,底下就是中間欄
    await boxTo(page, 0, 0); await page.mouse.move(g.right.l + 4, mid.y); await settle(page)
    const more = await page.evaluate(() => { const e = [...document.querySelectorAll('[data-datatable-rows] > [data-datatable-panel="right"] button[aria-haspopup="menu"]')].find((n) => { const r = n.getBoundingClientRect(); return r.top > 160 && r.bottom < innerHeight / 2 }); const r = e?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
    if (more) await page.mouse.click(more.x, more.y)
    const item = more && (await page.waitForSelector('[role="menu"] [role="menuitem"]', { timeout: 3000 }).catch(() => null)) && await page.evaluate(() => { const r = document.querySelector('[role="menu"] [role="menuitem"]').getBoundingClientRect(); return { x: r.left + 8, y: r.top + r.height / 2 } })
    if (!item || item.x > g.right.l - 8) instrument(`B14 ${lane}`, `從右釘選欄打開的選單沒有伸到中間欄上方(${JSON.stringify(item)})`)
    else {
      await page.mouse.move(item.x, item.y, { steps: 4 }); await page.keyboard.press('Escape')
      await page.waitForSelector('[role="menu"]', { state: 'detached', timeout: 3000 }).catch(() => {}); await settle(page)
      await page.evaluate(() => scrollTo(0, 0)); await boxTo(page, 0, 1e7)
      await page.mouse.wheel(0, 240); await boxSettled(page)
      const went = (await pageAt()).y
      check(`B14 ${lane}:從釘選欄打開的選單關掉後,底下的中間欄捲到底照舊輪到頁面`, went > 200, `頁面動了 ${went}px`)
    }
    // 同一條樣式連鍵盤也擋:焦點在釘選欄的控件上、滑鼠也停在那裡,到底後按 PageDown 要輪到頁面(按鍵由瀏覽器自己捲,不經過停點)
    await sabotage('contain')
    await page.evaluate(() => scrollTo(0, 0)); await boxTo(page, 0, 1e7)
    const held = await page.evaluate(() => { const e = [...document.querySelectorAll('[data-datatable-rows] > [data-datatable-panel="left"] :is(button, a[href], input)')].find((n) => { const r = n.getBoundingClientRect(); return r.width > 4 && r.top > 160 && r.bottom < innerHeight - 100 }); if (!e) return null; e.focus({ preventScroll: true }); const r = e.getBoundingClientRect(); return document.activeElement === e && { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
    if (!held) instrument(`B14 ${lane}`, '左釘選欄裡沒有可以聚焦的控件')
    else {
      await page.mouse.move(held.x, held.y); await settle(page)
      await page.keyboard.press('PageDown'); await boxSettled(page)
      const went = (await pageAt()).y
      check(`B14 ${lane}:焦點在釘選欄的控件上,捲到底後按 PageDown 照舊輪到頁面`, went > 200, `頁面動了 ${went}px`)
    }
    await page.evaluate(() => scrollTo(0, 0))
  }
  // B15:與捲軸佔不佔版面無關,只在一條 lane 量
  if (name === 'overlay') {
    /** 表格捲到 (x, y)、頁面停在四邊都還能捲的位置,焦點在停點上按一下 key:回傳 [表格往前動了多少, 頁面往前動了多少](sign:往哪一邊算往前;chains:頁面該動,等到它動了再讀) */
    const tap = async (key, x, y, sign, chains) => {
      await boxTo(page, x, y)
      await page.evaluate(() => { scrollTo(150, 200); document.querySelector('[data-datatable-scroll-stop]').focus({ preventScroll: true }) })
      const a = await boxAt(page), p = await pageAt()
      await page.keyboard.press(key)
      const z = await boxSettled(page)
      if (chains) await page.waitForFunction(([x, y]) => Math.abs(scrollX - x) + Math.abs(scrollY - y) > 30, [p.x, p.y], { timeout: 800 }).catch(() => {})
      const q = await pageAt()
      return [(z.x - a.x + z.y - a.y) * sign, (q.x - p.x + q.y - p.y) * sign]
    }
    await sabotage('eat')
    const edge = []
    for (const [label, x, y, sign, keys] of [['底', 200, 1e7, 1, ['ArrowDown', 'PageDown', 'Space', 'End']], ['頂', 200, 0, -1, ['ArrowUp', 'PageUp', 'Shift+Space', 'Home']], ['最右', 1e7, 300, 1, ['ArrowRight']], ['最左', 0, 300, -1, ['ArrowLeft']]]) {
      for (const key of keys) edge.push([`${label} ${key}`, ...(await tap(key, x, y, sign, true))])
    }
    check(`B15 ${lane}:捲到邊緣再按同方向的鍵,頁面接著捲(${edge.length} 種)`, edge.every(([, box, out]) => box === 0 && out > 30), edge.map(([k, box, out]) => `${k} ${out}px${box ? `(表格動了 ${box}px)` : ''}`).join('、'))
    await sabotage('twice')
    const inside = []
    for (const key of ['ArrowDown', 'ArrowRight']) inside.push([key, ...(await tap(key, 200, 300, 1))])
    check(`B15 ${lane}:還沒到邊緣時只捲表格、一下 40px`, inside.every(([, box, out]) => Math.abs(box - 40) <= 1 && out === 0), inside.map(([k, box, out]) => `${k} 表格 ${box}px、頁面 ${out}px`).join('、'))
    await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0) })
  }
  await page.evaluate(() => { document.getElementById('b13-pad').remove(); document.getElementById('b13-style').remove() })
  // B7 / B5
  if (g.overlay) {
    await sabotage('tint')
    const tint = await page.evaluate(() => {
      const root = document.documentElement, before = root.dataset.theme
      root.dataset.theme = 'dark'
      const out = ['[data-datatable-hscroll-proxy]', '[data-datatable-vscroll-proxy]'].map((s) => { const c = getComputedStyle(document.querySelector(s)); return { bg: c.backgroundColor, scheme: c.colorScheme } })
      if (before === undefined) delete root.dataset.theme; else root.dataset.theme = before
      return out
    })
    check(`B7 ${lane}:自動隱藏的捲軸沒有底色、深色主題下 color-scheme 是 dark`, tint.every((c) => c.bg === 'rgba(0, 0, 0, 0)' && c.scheme === 'dark'), tint.map((c) => `${c.scheme} / 底 ${c.bg}`).join(';'))
    await page.mouse.move(mid.x, mid.y) // 先離開捲軸再關掉修法,不然上一段停在捲軸上的狀態會留著
    await sabotage('hover')
    for (const [axis, sel, warm] of [['h', '[data-datatable-hscroll-proxy]', [60, 0]], ['v', '[data-datatable-vscroll-proxy]', [0, 60]]]) {
      const hit = () => page.evaluate(([x, y, sel]) => !!document.elementFromPoint(x, y)?.closest(sel), [at[axis].x, at[axis].y, sel])
      await boxTo(page, 0, 0)
      await page.mouse.move(mid.x, mid.y); const wheeledAt = Date.now(); await page.mouse.wheel(...warm); await page.waitForTimeout(120) // 固定等待:同上,趕在收起之前移過去
      await page.mouse.move(at[axis].x, at[axis].y, { steps: 2 })
      const arrivedMs = Date.now() - wheeledAt // 上限值:捲軸實際收到指標只會比這個早
      await page.waitForTimeout(1000) // 固定等待:收起時間是 550ms,量的就是「過了這段時間還在不在」
      const stay = await hit()
      await page.mouse.move(mid.x, mid.y)
      // 移開之後等它收起:輪詢、上限 5 秒(固定等 800ms 只比 550ms 的收起時間多 250ms,慢機器會誤紅)
      for (const until = Date.now() + 5000; (await hit()) && Date.now() < until;) await page.waitForTimeout(50) // 固定等待:輪詢間隔
      if (!stay && arrivedMs >= 500) { instrument(`B5 ${lane} ${axis}`, `滾輪到指標停上捲軸花了 ${arrivedMs}ms,超過收起時間(550ms),這一次量不到`); continue }
      check(`B5 ${lane}:指標停在${axis === 'h' ? '橫' : '直'}捲軸上不收`, stay, stay ? '1 秒後仍打得到捲軸' : '1 秒後打到底下的格')
      if (!SELFTEST) check(`B5 ${lane}:移開${axis === 'h' ? '橫' : '直'}捲軸後收起`, !(await hit()), '邊緣打到的要是表格內容')
    }
    return
  }
  // B2
  await sabotage('focus')
  for (const [axis, key, dir] of [['h', 'ArrowDown', 'y'], ['v', 'ArrowRight', 'x']]) {
    await boxTo(page, 0, 0)
    await page.mouse.click(axis === 'h' ? g.h.l + 30 : at.v.x, axis === 'h' ? at.h.y : g.v.t + 10) // 滑塊起點附近:按一下不會捲
    const f = await page.evaluate(() => ({ hidden: !!document.activeElement?.closest('[aria-hidden="true"]'), ring: !!document.querySelector('.dtScrollStopRing[data-visible]') }))
    await boxTo(page, 0, 0)
    await page.keyboard.press(key)
    const z = await boxSettled(page)
    check(`B2 ${lane}:按過${axis === 'h' ? '橫' : '直'}捲軸之後按 ${key} 捲得動整張表、焦點不在 aria-hidden 裡、不畫框`, z[dir] > 0 && !f.hidden && !f.ring, `位移 ${z[dir]}px${f.hidden ? '、焦點在 aria-hidden 裡' : ''}${f.ring ? '、滑鼠點就畫了焦點框' : ''}`)
  }
  // B3
  await sabotage('lane')
  await boxTo(page, 0, 0)
  const cells = await page.evaluate(([l, r, t]) => {
    const seen = new Map()
    for (const e of document.querySelectorAll('[data-datatable-rows] > [data-datatable-panel="center"] [data-cell-id]')) {
      const b = e.getBoundingClientRect(), col = e.dataset.cellId.slice(e.dataset.cellId.lastIndexOf(':') + 1)
      if (b.left >= l - 1 && b.right <= r && b.top > t + 40 && !seen.has(col)) seen.set(col, { col, l: b.left, w: b.width, y: b.top + b.height / 2 })
    }
    return [...seen.values()].slice(0, 4)
  }, [g.left.r, g.right?.l ?? g.box.r, g.header.b])
  if (cells.length < 2) instrument(`B3 ${lane}`, `中間區找到的格只有 ${cells.length} 個`)
  let raised = 0
  const leaks = []
  for (const c of cells) {
    await boxTo(page, 0, 0)
    await page.mouse.click(c.l + Math.min(c.w - 10, 60), c.y)
    await settle(page)
    const off = Math.round(c.l - g.left.r + c.w / 2)
    await boxTo(page, off, 0)
    const res = await page.evaluate(([l, r, y, col]) => {
      let out = 0
      for (let x = l + 2; x < r - 2; x += 4) for (const dy of [-12, 0, 12]) { const e = document.elementsFromPoint(x, y + dy).find((e) => e.closest('[data-datatable-hscroll]')); if (e && !e.closest('[data-datatable-panel="left"]')) out++ }
      const cell = [...document.querySelectorAll('[data-datatable-panel="center"] [data-cell-id]')].find((e) => e.dataset.cellId.endsWith(`:${col}`) && getComputedStyle(e).zIndex !== 'auto')
      return { out, raised: !!cell }
    }, [g.left.l, g.left.r, c.y, c.col])
    if (res.raised) raised++
    if (res.out) leaks.push(`${c.col} ${res.out} 點`)
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
  }
  if (cells.length >= 2) {
    if (!raised) instrument(`B3 ${lane}`, '點過的格沒有一個墊高層級,這條沒量到東西')
    else check(`B3 ${lane}:點過的格捲到釘選欄底下不浮出來(${cells.length} 欄)`, leaks.length === 0, leaks.join('、') || '釘選欄上打到的都是釘選欄')
  }
  // B10(要在 B9 之前:B9 的破法拿掉 data-covered-edges,這條就沒有 scroll-padding 可破)
  await sabotage('stuck')
  await page.evaluate(() => {
    const root = document.querySelector('[data-data-table-outer]')
    for (const [id, put] of [['b10-before', 'before'], ['b10-after', 'after']]) { const b = document.createElement('button'); b.id = id; b.style.cssText = 'position:fixed;left:0;bottom:0;width:4px;height:4px'; root[put](b) }
  })
  const start = await boxTo(page, 300, 300)
  const walk = async (from, key, steps) => {
    const out = []
    await page.evaluate((id) => document.getElementById(id).focus({ preventScroll: true }), from)
    for (let i = 0; i < steps; i++) {
      await page.keyboard.press(key)
      const z = await boxSettled(page)
      out.push({ ...z, ...(await page.evaluate(() => { const a = document.activeElement, b = a.getBoundingClientRect(); return { panel: a.closest('[data-datatable-header-panel]')?.dataset.datatableHeaderPanel, body: a.closest('[data-datatable-panel]')?.dataset.datatablePanel, l: b.left, r: b.right, name: (a.getAttribute('aria-label') ?? a.textContent).trim().slice(0, 12) } })) })
    }
    return out
  }
  const fwd = await walk('b10-before', 'Tab', 10)
  const inLeft = fwd.filter((s) => s.panel === 'left'), inCenter = fwd.filter((s) => s.panel === 'center')
  await boxTo(page, 300, 300)
  const inRight = (await walk('b10-after', 'Shift+Tab', 2)).filter((s) => s.body === 'right')
  if (!inLeft.length || !inCenter.length || !inRight.length) instrument(`B10 ${lane}`, `Tab 沒有走到三個地方(左表頭 ${inLeft.length}、中間表頭 ${inCenter.length}、右釘選欄 ${inRight.length})`)
  else {
    const jumped = [...inLeft.filter((s) => s.x !== start.x || s.y !== start.y), ...inCenter.filter((s) => s.y !== start.y), ...inRight.filter((s) => s.x !== start.x)]
    check(`B10 ${lane}:Tab 到黏在邊上的控件(表頭、釘選欄)捲動位置不動`, jumped.length === 0, jumped.map((s) => `「${s.name}」${s.x}/${s.y}`).join('、') || `停在 ${start.x}/${start.y}`)
    const half = inCenter.filter((s) => s.l < g.left.r - 1 || s.r > (g.right?.l ?? g.box.r) + 1)
    if (!SELFTEST) check(`B10 ${lane}:中間表頭的控件拿到焦點時沒被釘選欄遮住(${inCenter.length} 個)`, half.length === 0, half.map((s) => `「${s.name}」${Math.round(s.l)}–${Math.round(s.r)}`).join('、'))
  }
  // 滑鼠開選單再關:觸發鈕拿到焦點、關掉後焦點還回去,兩次都不得捲動(表頭看直向、右釘選欄看橫向)
  for (const [what, find] of [['表頭選單', '[data-datatable-header-panel="left"] button[aria-label$="欄位選單"]'], ['列尾選單', '[data-datatable-rows] > [data-datatable-panel="right"] button[aria-haspopup="menu"]']]) {
    await page.waitForFunction(() => !document.querySelector('[role="menu"]') && getComputedStyle(document.body).pointerEvents !== 'none', null, { timeout: 3000 }).catch(() => {})
    const s0 = await boxTo(page, 300, 300)
    // 表頭的「⌄」滑到欄頭上才出現:先把指標移到欄頭,再找按得到的那一顆
    const over = await page.evaluate((sel) => { const h = document.querySelector(sel)?.closest('[role="columnheader"]')?.getBoundingClientRect(); return h ? [h.left + 20, h.top + h.height / 2] : null }, find)
    if (over) { await page.mouse.move(...over); await settle(page) }
    const at = await page.waitForFunction((sel) => { for (const b of document.querySelectorAll(sel)) { const r = b.getBoundingClientRect(), p = [r.left + r.width / 2, r.top + r.height / 2]; if (b.contains(document.elementFromPoint(...p))) return p } return null }, find, { timeout: 3000 }).then((h) => h.jsonValue()).catch(() => null)
    if (!at) { instrument(`B10 ${lane}`, `找不到按得到的${what}按鈕`); continue }
    await page.mouse.click(...at)
    if (!(await page.waitForSelector('[role="menu"]', { timeout: 3000 }).catch(() => null))) { instrument(`B10 ${lane}`, `${what}沒有打開,這條沒量到東西`); continue }
    const s1 = await boxSettled(page)
    await page.keyboard.press('Escape')
    const s2 = await boxSettled(page)
    check(`B10 ${lane}:滑鼠開${what}、Esc 關,捲動位置不動`, [s1, s2].every((s) => s.x === s0.x && s.y === s0.y), `${s0.x}/${s0.y} → 開 ${s1.x}/${s1.y} → 關 ${s2.x}/${s2.y}`)
  }
  // B9
  await sabotage('covered')
  await boxTo(page, 0, 0)
  const statusCell = cells.find((c) => c.col === 'status')
  const menu = () => page.evaluate(async () => { const m = document.querySelector('[data-radix-popper-content-wrapper] > *'); if (!m) return 'none'; await Promise.allSettled(m.getAnimations().map((a) => a.finished)); const c = getComputedStyle(m); return c.visibility === 'visible' && Number(c.opacity) > 0 ? 'visible' : 'hidden' }) // 焦點在裡面時用全透明藏(BL-1234);進場從透明開始,先等它播完再讀
  if (!statusCell) instrument(`B9 ${lane}`, '找不到狀態欄的格')
  else {
    await page.mouse.click(statusCell.l + 30, statusCell.y)
    await page.waitForSelector('[data-radix-popper-content-wrapper] [role="option"]', { timeout: 5000 }).catch(() => {})
    const open0 = await menu(), looked = (await settleAfterInteraction(page, { frames: LOOKED_FRAMES })).ok
    await boxTo(page, Math.round(statusCell.l - g.left.l), 0)
    const under = await menu()
    await boxTo(page, 0, 0)
    const back = await menu()
    if (!looked) instrument(`B9 ${lane}`, '選單打開後一直在變,等不到看過了才捲走')
    else if (open0 !== 'visible') instrument(`B9 ${lane}`, `選單沒有打開(${open0}),這條沒量到東西`)
    else check(`B9 ${lane}:格子捲到釘選欄底下時選單藏起來,捲回來再出現`, under === 'hidden' && back === 'visible', `底下 ${under} / 捲回來 ${back}`)
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
  }
  // B4:軌道畫成透明(Safari 的傳統捲軸),那一條的像素不隨橫捲改變
  await sabotage('strip')
  await page.addStyleTag({ content: '[data-datatable-vscroll-proxy]::-webkit-scrollbar{width:15px}[data-datatable-vscroll-proxy]::-webkit-scrollbar-track{background:transparent}' })
  const strip = async (x) => { await boxTo(page, x, 0); return PNG.sync.read(await page.screenshot({ clip: { x: Math.ceil(g.v.l) + 1, y: Math.ceil(g.v.t) + 1, width: Math.floor(g.v.r - g.v.l) - 2, height: Math.min(300, Math.floor(g.v.b - g.v.t) - 2) } })) }
  const base = await strip(0)
  let moved = 0
  for (const x of [140, 300, 460]) { const now = await strip(x); for (let i = 0; i < base.data.length; i += 4) if (Math.abs(base.data[i] - now.data[i]) + Math.abs(base.data[i + 1] - now.data[i + 1]) + Math.abs(base.data[i + 2] - now.data[i + 2]) > 6) moved++ }
  check(`B4 ${lane}:直捲軸那一條不透出底下的內容(軌道透明時)`, moved === 0, `橫捲三個位置共 ${moved} 個像素變了`)
  // B11
  if (!(await open(page, 'inline-edit'))) return
  await sabotage('chain')
  await page.addStyleTag({ content: 'body{padding-bottom:2000px !important}' })
  const cellAt = await page.evaluate(() => { const b = document.querySelector('[data-datatable-hscroll]'), r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, over: b.scrollWidth - b.clientWidth, y0: scrollY } })
  if (!(cellAt.over > 1)) instrument(`B11 ${lane}`, '這張表橫向捲不動,量不到')
  else {
    await page.mouse.move(cellAt.x, cellAt.y)
    for (let i = 0; i < 20; i++) await page.mouse.wheel(-1, 8)
    await settle(page); await boxSettled(page)
    const went = await page.evaluate(() => scrollY)
    check(`B11 ${lane}:觸控板往下捲頁面、手指微偏左,頁面照捲`, went >= 150, `頁面捲了 ${went}px(手指走 160px)`)
  }
  // 對話框的背景鎖在 document 上攔滾輪;對照組在更外層(window)先攔掉,等於表格沒有自己接手
  if (!(await open(page, 'row-drag-in-dialog', '[role="dialog"] [data-datatable-hscroll] [role="row"]'))) return
  if (SELFTEST) { await page.evaluate(() => window.addEventListener('wheel', (e) => { e.stopPropagation(); e.preventDefault() }, { capture: true, passive: false })) }
  const spots = await page.evaluate(() => Object.entries({ 表頭: '[role="columnheader"]', 右釘選欄: '[data-datatable-rows] > [data-datatable-panel="right"]', 一般格: '[data-datatable-panel="center"] [data-cell-id]' }).map(([k, sel]) => { const r = document.querySelector(`[role="dialog"] ${sel}`)?.getBoundingClientRect(); return r && [k, r.left + r.width / 2, r.top + 12] }).filter(Boolean))
  if (spots.length < 3) instrument(`B11 ${lane}`, '對話框裡找不到表頭、右釘選欄或一般格')
  for (const [k, x, y] of spots) {
    await boxTo(page, 0, 0)
    await page.mouse.move(x, y)
    await page.keyboard.down('Shift'); await page.mouse.wheel(0, 120); await page.keyboard.up('Shift')
    const z = await boxSettled(page)
    check(`B11 ${lane}:對話框裡指標在${k}上按 Shift+滾輪會橫捲`, z.x > 0, `位移 ${z.x}px`)
  }
  // B14:直向沒得捲的表格
  if (!(await open(page, 'pinned-columns'))) return
  await sabotage('contain')
  await page.addStyleTag({ content: 'body{padding-bottom:2000px !important}' })
  const still = await page.evaluate(proxyGeometry)
  if (still.maxY > 1 || !still.left || !still.right) instrument(`B14 ${lane}`, `要一張有左右釘選欄、直向沒得捲的表:${JSON.stringify(still)}`)
  else {
    const went = []
    for (const [k, r] of [['左', still.left], ['右', still.right]]) {
      await page.evaluate(() => scrollTo(0, 0)); await page.mouse.move((r.l + r.r) / 2, (still.header.b + still.box.b) / 2)
      await page.waitForTimeout(700) // 固定等待:同上,新的一串
      await page.mouse.wheel(0, 120); await boxSettled(page)
      went.push([k, await page.evaluate(() => Math.round(scrollY))])
    }
    check(`B14 ${lane}:直向沒得捲的表格,停在釘選欄上滾,整頁照常捲`, went.every(([, y]) => y > 100), went.map(([k, y]) => `${k}釘選欄 ${y}px`).join('、'))
  }
  // B8:唯讀、捲得動的表
  if (!(await open(page, 'virtual-scroll'))) return
  await sabotage('select')
  const word = await page.evaluate(() => {
    for (const e of document.querySelectorAll('[data-datatable-rows] > [data-datatable-panel="center"] [data-cell-id]')) {
      const t = document.createTreeWalker(e, NodeFilter.SHOW_TEXT).nextNode()
      if (!t || t.data.trim().length < 6 || e.querySelector('a,button,input')) continue
      const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect()
      if (b.width > 30 && b.top > 60) return { text: t.data.trim(), l: b.left, r: b.right, y: b.top + b.height / 2 }
    }
    return null
  })
  if (!word) { instrument(`B8 ${lane}`, '找不到有字的唯讀格'); return }
  const picked = () => page.evaluate(() => getSelection().toString().trim())
  await page.mouse.move(word.l + 1, word.y)
  await page.mouse.down()
  await page.waitForTimeout(60) // 固定等待:人按下到開始拖的間隔;修前就是在這段時間把焦點移走
  await page.mouse.move((word.l + word.r) / 2, word.y, { steps: 4 })
  await page.mouse.move(word.r + 1, word.y, { steps: 4 })
  await page.mouse.up()
  await settle(page)
  const dragged = await picked()
  check(`B8 ${lane}:唯讀格按住拖,選得到字`, dragged.length >= word.text.length - 1, `選到「${dragged}」/ 格裡是「${word.text}」`)
  if (SELFTEST) return
  await page.evaluate(() => getSelection().removeAllRanges())
  await page.waitForTimeout(600) // 固定等待:超過系統的連點間隔,不然下一次雙擊會算成第三、四下
  await page.mouse.dblclick(word.l + 6, word.y)
  await settle(page)
  const doubled = await picked()
  check(`B8 ${lane}:雙擊選得到詞`, doubled.length > 0 && word.text.includes(doubled), `選到「${doubled}」`)
  await page.waitForTimeout(600) // 固定等待:同上
  await page.mouse.click(word.l + 6, word.y)
  await page.keyboard.press('ArrowDown')
  const after = await boxSettled(page)
  check(`B8 ${lane}:點一下唯讀格之後 ↓ 捲得動整張表`, after.y > 0, `位移 ${after.y}px`)
}

/** C1 / C2:拖欄按 Esc 取消、隔一下才在表頭上放開,那一下不算點表頭;之後真的點一下照樣排序。對照組 = 放開之前把「剛拖過」的旗標清掉 */
async function runColumnCancelLane(page) {
  if (!(await open(page, 'roadmap-all-in-one'))) return
  const head = await page.evaluate(() => { const r = [...document.querySelectorAll('[data-datatable-header-panel="center"] [role="columnheader"]')].find((n) => n.getBoundingClientRect().left > 300)?.querySelector('[role="button"]')?.getBoundingClientRect(); return r && r.width > 60 && { x: r.left + 8, y: r.top + r.height / 2 } })
  const sorted = () => page.evaluate(() => [...document.querySelectorAll('[role="columnheader"]')].map((n) => n.getAttribute('aria-sort')).filter((v) => v && v !== 'none').join() || '沒排序')
  const before = await sorted()
  if (!head || before !== '沒排序') { instrument('C1', `要一張還沒排序、欄寬夠拖的表:${JSON.stringify(head)} / ${before}`); return }
  await page.mouse.move(head.x, head.y); await page.mouse.down(); await page.mouse.move(head.x + 40, head.y + 2, { steps: 8 })
  if (!(await page.waitForSelector('[data-drag-overlay-portal] > *', { state: 'attached', timeout: 3000 }).catch(() => null))) { instrument('C1', '欄沒有拖起來'); await page.mouse.up(); return }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200) // 固定等待:拖曳套件自己只擋取消後 50ms 內的 click,量的就是過了那段時間才放開
  if (SELFTEST) await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), head)
  await page.mouse.up(); await settle(page)
  const after = await sorted()
  check('C1:拖欄按 Esc 取消之後才放開,不算點表頭', after === before, `${before} → ${after}`)
  if (SELFTEST) return
  await page.mouse.click(head.x, head.y); await settle(page)
  check('C2:之後點一下表頭照樣排序', (await sorted()) === 'ascending', `${after} → ${await sorted()}`)
}

// 逐格量畫面的 H 段(rAF 與 screencast)單獨跑,跑完才讓不逐格量的兩組各開自己的瀏覽器同時跑:它們大半時間在等版面靜止。
// 有上限的時間窗只有 B5(捲軸 550ms 收起,要趕在之前移過去),排在最後單獨跑,不跟別組搶。
const opened = []
const startLane = async (options = {}, extra) => {
  const browser = await launchBrowserOrSkip(options, { cleanup: () => server.stop() })
  opened.push(browser)
  return lanePage(browser, extra)
}
const CLASSIC = { ignoreDefaultArgs: ['--hide-scrollbars'] }
/** 每一組都跑完才往下走(一組丟錯也等別組收尾),再把第一個錯丟出去 */
const together = async (...groups) => {
  const failed = (await Promise.allSettled(groups.map((run) => run()))).find((r) => r.status === 'rejected')
  if (failed) throw failed.reason
}
try {
  const o = ONLY_PROXY ? null : await startLane()
  const c = await startLane(CLASSIC)
  if (!ONLY_PROXY) {
    await runSyncLane(o.context, o.page, { name: 'overlay' })
    // 對照組的表頭破法只注入 overlay lane(證明儀器會紅一次就夠;classic lane 的對照由 7777b61c 建置實測:column-resize 也紅)
    if (!SELFTEST) await runSyncLane(c.context, c.page, { name: 'classic' })
  }
  await together(
    async () => { if (!ONLY_PROXY) { await runNoFocusableHeaderLane(o.context, o.page); await runKeyboardReachLane(o.page) } },
    async () => { await runProxyLane(c.page, 'classic'); if (!ONLY_PROXY) { await runTransformLane(c.page); await runColumnCancelLane(c.page) } },
  )
  await runProxyLane((await startLane()).page, 'overlay')
  await runProxyLane((await startLane({}, { hasTouch: true, isMobile: true })).page, 'coarse', { touch: true })
} finally {
  await Promise.all(opened.map((browser) => browser.close().catch(() => {})))
  if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', '))
  await server.stop()
}

if (instrumentFail) {
  console.error(`\n✗ data-table-header-scroll-sync:${INSTRUMENT_FAIL_MARKER} —— 有量測沒有真的量到${SELFTEST ? '(對照組沒有真的跑,不得讀成「如預期紅」)' : ''}`)
  process.exit(2)
}
console.log(failCount
  ? `\n✗ ${failCount} 項未通過`
  : `\n✓ ${SELFTEST ? '對照組:拿掉裁切 / 表頭偏 3px / 注入錯值 / 表頭改回 auto / 攔下轉發 / 表頭一律吞滾輪 / 拿掉捲動區停點 / 攔下根節點讓位 / RadioGroup 根改回停點 / 關掉代理捲軸與釘選欄的各項修法時 H1–H3、T1–T3、A1–A5、B1–B15 如預期變紅(儀器有效)' : '表頭 / 表身兩種捲軸幾何下逐影格對齊;transform 祖先下版面量測不變;表頭不是捲動區、表頭上橫滑照樣捲;勾選表的捲動區鍵盤到得了、表頭控件走得到、Shift+Tab 走得出,全通過'}`)
process.exit(failCount ? 1 : 0)
