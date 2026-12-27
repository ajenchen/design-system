#!/usr/bin/env node
/**
 * 不變式:**浮層底部那條 footer 的左右內距,必須跟它正上方那疊東西的左右內距對齊。**
 *
 * owner:`packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`
 * 「`SurfaceFooter` 的左右內距要對齊誰」。
 *
 * 為什麼不是「一律 16」也不是「選單一律 12」:同一顆 `SurfaceFooter` 會被裝進兩種殼 ——
 *   - 有 chrome 的浮層(Dialog / Sheet / Popover):上面是 `SurfaceBody`,body 走 `--layout-space-loose`
 *     → footer 也走 loose,兩邊同一顆 token,密度改了一起改。
 *   - 沒有 header 的選單(SelectMenu / Combobox / 多選下拉):上面是一排列,列走 `--item-px`
 *     → footer 也得走 `--item-px`。裸選單解出 12、被 Command 根設成 loose 時解出 16,自動跟著。
 * 兩種情形的**規則是同一條**(對齊正上方那疊東西),解出來的數字不同而已。
 * 2026-09-17 錨:全選 footer 一開始沿用 `px-loose`,在沒有 header 的下拉裡按鈕左緣 33、列前緣 29,差 4px。
 *
 * 量的是**像素**(content-box 左緣),不是 class 字串(M32)。全 story 掃,不抽樣。
 * 對照組 `--selftest`:把每個 footer 的左內距多推 7px,這支必須紅;抓到 = exit 0,沒抓到 = exit 1。
 *
 * **同一個 footer 另量兩格:按鈕不撐滿、主要按鈕靠右**(2026-11-28 LS154;owner 同上「SurfaceFooter」:右對齊按鈕列、
 * 「選取類浮層的 footer 內容順序」:操作選取靠左、提交靠右〔UD-H15〕;Button 撐滿只用在直排 ButtonGroup,`components/Button/button.spec.md`
 * 「垂直排列」)。錨:Popover 展示「狀態篩選」與設計規格「依類型篩選」的 footer 兩顆按鈕寫成 flex-1 各佔一半(2026-11-06 起),
 * user 2026-11-28 看截圖問「這個底下的按鈕不應該跟其他地方一樣嗎？」。
 * 量法:按鈕實寬 vs 它自己的內容寬(暫時 flex:none + width:max-content、量完原樣還原);主要按鈕(底色 = 同一份建置的 bg-primary / bg-error)
 * 是最右一顆、右緣貼 footer 內容盒右緣,容差同上 1px。只有操作選取按鈕的 footer(多選下拉的全選列)不判靠右 —— 它們依 UD-H15 靠左
 *(第一版判「最右一顆靠右」,全掃誤紅 79 筆全選列,改成只判主要按鈕)。
 * 第三格「操作選取在左」(2026-11-28 LS154 追加,同一條 UD-H15):操作選取按鈕(認法 = 按鈕字是 DS 預設中文字的全選 / 取消全選 / 重設 / 清除 /
 * 清除選取 / 清除全部 / 顯示全部 / 全部隱藏;代理的極限見 PROBE 註解)最左一顆貼 footer 內容左緣、整組在其他按鈕左邊。錨:Popover 設計原則
 * 「欄位顯示」兩則把「重設」放在右邊、緊貼「套用」。
 * 對照組:`--selftest --break=stretch`(把 flex-1 加回 footer 的按鈕)必須只紅「按鈕不撐滿」、`--selftest --break=align`(footer 改靠左排)
 * 必須只紅「主要按鈕靠右」、`--selftest --break=selection`(把重設這類按鈕搬到右邊、排在提交鈕左邊)必須只紅「操作選取在左」;
 * 全掃一顆 footer 按鈕 / 一個有主要按鈕的 footer / 一個有操作選取按鈕的 footer 都沒量到 = 不是通過。
 * 「無角色列」那條參照(body 撤掉 padding、列是一般 div 自帶 gutter,例:欄位顯示面板;2026-11-15 CI 假紅 16px 後補)
 * 另有自己的對照組:`--selftest --story=<那一則> --expect-ref=無角色列` —— 推歪後抓到的每一筆都必須是用這種參照量的。
 *
 * **順帶擋一件事:story 整則渲不出來**。這支本來就要逐一開啟全部 story,所以順手檢查有沒有 story 掉進
 * Storybook 的錯誤畫面(`.sb-show-errordisplay`)。為什麼放這裡而不是新開一支:專門做這件事的
 * `scripts/tools/storybook-smoke-test.mjs` 檔頭寫著「Hook 進 ci.yml verify job」,但 2026-09-18 實測
 * `grep -rn storybook-smoke .github/workflows package.json` = **0 筆 —— 它從來沒有被 CI 叫過**。
 * 而再跑一次全 1035 支的掃描等於把 CI 時間加倍。錨(同日):新加的蓋板 story 用了需要 SidebarProvider 的
 * demo helper,`tsc -b`、`build:lib`、`build-storybook` 三關全綠,story 卻整則渲不出來(runtime 才炸)。
 *
 * **沒量到 = 儀器失效(exit 1,訊息標「儀器失效」),不是通過**(2026-09-25,M37):每則 story 經 lib/launch-browser.mjs 的 openStory
 * (全部瀏覽器閘共用的唯一實作)開啟 —— 等 Storybook 回報渲染完成(含 play)、通過 render-health、版面連續靜止
 * SETTLE_FRAMES 個影格,才量 footer。取代原本的 domcontentloaded + 等根節點有子元素(等不到還 `.catch` 吞掉)+ 固定睡
 * 140ms。原本任何一則載入失敗只印一行「! id」、記進「載入失敗 N 支」,**然後照樣 exit 0** —— 那幾則的 footer 從沒量過,
 * 卻算在「掃描 1042 支(不抽樣)」裡。現在分兩類:
 *   - story 自己渲染拋錯(Storybook 錯誤頁、沒有任何同源 404)→ 照舊算「整則渲不出來」(本閘的產品判定,exit 1);
 *   - 其他一切沒量到(同源 404 / 等不到渲染完成 / 空畫面 / 頁面例外 / 版面不靜止 / 量測本身丟例外)→ 儀器失效,
 *     逐則點名、附同源 404 帳本,exit 1(三種模式都是;--selftest 不得把它算成「抓到了」)。
 *     不用 exit 2:lib/gate-selftest-meta.mjs 在 2026-09-25 修正前把 exit 2 讀成「起不了環境 → 略過」,用 2 等於讓 meta-test 把沒量到吞掉。
 *   兩類的分界只有一處:classifyOpenStoryFailure(下方)。
 *
 * **`--selftest-crash` 驗的是上面那條真實分界,不是 DOM 裡的字**(2026-09-25 改寫):
 * 原本的對照組在 openStory **成功之後**把 `.sb-show-errordisplay` 塞進 DOM,再由一段 openStory 之後的檢查抓到 ——
 * 但真實流程裡那段檢查**永遠觸發不了**:錯誤畫面在 openStory 第 3 步就被判成 storybook-error 丟出,第 4 / 10 步的
 * render-health 也會先讀到 #error-message;走到那段檢查時畫面已證明是 sb-show-main + 健康。對照組於是只在證明
 * 「一段死碼會紅」,真正決定「渲不出來 vs 儀器失效」的 classifyOpenStoryFailure 從沒被對照過(M32:對照組要打在真的判準上)。
 * 現在攔 story 模組本身(page.route,不寫任何建置檔),讓 Storybook 自己顯示真的錯誤頁、由 openStory 丟出真的例外,兩面都驗:
 *   A. story 模組一載入就拋錯(同源沒有任何缺檔)→ 必須判成「整則渲不出來」並點名那一則;
 *   B. story 模組 404(同源缺檔)→ 必須判成「儀器失效」並附上那個 404,**不得**算成渲不出來。
 * 任一面不成立 → exit 1。那段死碼一併刪除(它不可能抓到任何東西,留著只會讓人以為有第二道防線)。
 *
 * **順帶擋第二件事:hug 按鈕不被擠**(2026-12-04,BL-243;owner `packages/design-system/src/components/Button/button.spec.md`
 * 「橫排裡不被擠」)。不另開一支全 story 掃描的理由同上一段(這支本來就逐一開啟全部 story;再掃一次 = CI 時間加倍)。
 * 要保證的性質(逐字):**每一顆看得見的 hug Button,寬 ≥ 它自己的內容寬,而且放在橫排 flex 列裡時,列再窄也一樣。**
 *   - 認法:DS Button = class 含 `[&_svg]:shrink-0`(buttonVariants 基底;全 src 只有 button.tsx 一處,buttonVariants() 只在 Button 裡呼叫);
 *     hug = 沒有 `w-full`(`width="fill"` 在 DOM 上唯一的痕跡,button.tsx 同檔)。代理的極限照實寫:consumer 自己在 hug 鈕寫 `w-full` 會被當成 fill 略過。
 *   - 看得見 = 框非空,而且自己與每一層祖先都不是 display:none / visibility:hidden / opacity:0。滑過才出現、還沒出現的列尾後綴
 *     (`hover-reveal-collapsed` = 寬 0 + 透明 0 + 裁掉;item-anatomy.tsx ItemSuffix「沒出現不佔位」)因此不算 —— 那是刻意收起,不是被擠
 *     (2026-12-04 cal2 執行期掃描抓到的 8 格寬 2、內容 8 的鉛筆鈕全是這種)。
 *   - 量法(像素,不看 class):「內容超出」= 文件流裡每個子節點(元素與文字)的左右緣超出按鈕框內(扣掉邊框、含內距)多少,容差 0.5px ——
 *     就是 scrollWidth ≤ clientWidth,只差兩處:① 不算絕對定位的子節點:iconOnly + overlayBadge 的角標刻意凸出按鈕(button.spec.md
 *     「iconOnly 的邊界」),修前建置 1280 全掃靜止時 scrollWidth > clientWidth 的 8 顆全是這種;② 量之前把子節點的 transform / rotate /
 *     scale / translate 以 `none !important` 蓋掉(行內 !important 勝過動畫)、量完還原:轉圈的進度圈旋轉中的外框比版面框大(最多 √2 倍),
 *     而且隨轉到哪個角度變 —— 2026-12-04 本格第一版拿內容盒又沒蓋掉旋轉,修後建置全掃 19 筆假紅,全是 loading 鈕的進度圈,
 *     超出 1.5–3.2px 隨相位跳(M37:旋轉中的外框 ≠ 版面框)。
 *     ① 靜止時內容不超出;② 父層是橫排 flex(display 含 flex、方向 row,按鈕不是絕對定位)的那些:把**所有**這類父層同時壓成 1px 寬,
 *     讀每顆的寬與內容超出;同一狀態下再把這些按鈕暫時改成 flex:none(不受列影響)讀它自己的寬(含最小寬、只有圖示的鈕的正方形),
 *     判「壓扁後的寬 ≥ 自己的寬 − 1px」且內容不超出;量完逐一還原 style 屬性。兩次版面計算,與視窗寬無關 ——
 *     只在 1280 量到的「剛好放得下」不算證明(cal2 那顆「新事件」在 1280 放得下、860 才被擠)。
 *     ResizeObserver 在同一個工作裡壓扁又還原、看不到尺寸變化,所以收合 hook 不會因此改畫面。
 *   - 對照組 `--selftest --break=squeeze`:給每一顆 hug Button 注入 `flex-shrink: 1 !important`,必須只紅這一格並指名那顆(還原 = 主跑綠)。
 *   - 地板:全掃卻一顆 hug 按鈕 / 一顆在橫排裡的 hug 按鈕都沒量到 = 這一格什麼都沒驗,不是通過(只掃一則 / 前幾則時不套)。
 *
 * **順帶擋第五件事:放不下時按鈕換到下一行**(2026-12-27,BL-1450;owner 同檔「SurfaceFooter」)。
 *   - 錨:視窗 360 的確認框(框寬 264),德文兩顆按鈕往左溢出,「Abbrechen」只看得到「en」、點不到。
 *   - 量法:有兩顆以上按鈕的 footer(與 DataTable 篩選 / 排序面板底下那一列 `data-panel-add-row`,同一種排法),暫時壓到兩種寬、量完原樣還原:只放得下最寬那一顆;剛好放不下一行(右邊那一組自己不必換行,才看得出它有沒有靠右)→ 每一顆的左右緣都在 footer 內容裡、
 *     前後兩顆不重疊(照文件順序由上而下)、主要按鈕仍貼右緣、左邊那一個(`mr-auto`)在第一行最左、頁尾長高把它們都包住。容差同上 1px。壓的是頁尾自己,跟視窗寬無關。
 *   - 對照組 `--selftest --break=nowrap`:footer 與裡面那一組按鈕都改回不換行;`--break=between`:左右都有東西的 footer 改用 `justify-between`。都必須只紅這一格。
 *   - 地板:全掃卻一個有兩顆以上按鈕的 footer 都沒量到 = 這一格什麼都沒驗,不是通過(只掃一則 / 前幾則時不套)。
 *
 * **順帶擋第三件事:浮層裡的選項清單,每一列的最前緣對齊該面板 header 標題的左緣**(owner 同檔「List-as-region in overlay body」第 2 條 invariant)。
 * 列的水平內距是那裡唯一要客製的東西:列讀 `--item-px`(預設 = `--field-px` 12px),浮層 body 裡的清單在 Command 根傳 `gutter="surface"`(= loose 16px)
 * 整份一起換(item-anatomy.spec.md「Token: `--item-px`」),讓列的前緣、header 標題、footer 按鈕左緣落在同一條線上。
 *   - **對齊的是列的前緣,不是文字**:列有前綴(勾選框 / icon / 頭像)時文字本來就會被推開(item-anatomy.spec.md「結構:四個獨立 slot」)。
 *   - 2026-09-17 錨:`CommandItem` 是兩層 —— 外層 cmdk Item 恆為 `p-0`(反白底色要鋪滿整列),內層 `MenuItem` 才帶內距。把 `px-loose` 寫進 `className`
 *     會落在外層變成 16+12=28px,標題在 17px、勾選框在 29px,整份清單比標題多縮排 12px。
 *   - footer 那一格替不了它:列和 footer 一起偏時,footer 仍對齊列(左緣那格的參照就是列)、兩者一起離開標題。
 *   - 只量載入即見的面板,而且只量列貼滿面板左側的(面板自己留了左右內距 = 不是這種排版,跳過);左右容差同上 1px。
 *   - 對照組 `--selftest --break=rows`:每個選項的左內距多推 12px,這一格必須紅。那一趟只量這一格 —— 列是 footer 左緣的參照,推列會連帶讓它紅。
 *   - 地板:全掃卻一則畫著選項(role=option)的 story 都沒遇到 = 這一格什麼都沒驗,不是通過(只掃一則 / 前幾則時不套)。看選項、不看面板數:
 *     「有標題、列貼滿」的面板只有幾則、可能全落在同一片;面板真的量得到由對照組證(那一則沒量到面板就一筆都抓不到,紅)。
 *
 * **順帶擋第四件事:範例在瀏覽器裡印出錯誤**(2026-12-25 BL-936)。不另開一支的理由同上:這支本來就逐一開啟全部 story、還會點開下拉。
 * 算錯誤的兩種:頁面丟出沒人接的例外、`console.error`;從開啟到關掉下拉為止都算,記在當時那一則頭上(換下一則之前先導到空白頁)。
 *   - 不算:瀏覽器自己印的「載入資源失敗」。同源缺檔已經由 openStory 判成儀器失效;外部圖片載不到是這台機器的網路,不是範例的錯。
 *   - 看不到的:React 只在開發版印的警告(少了 key、給錯屬性)—— 這份是正式建置,沒有那些字。
 *   - 對照組 `--selftest --break=console`:開好之後印一句錯誤,必須只紅這一格並指名那一則。
 *   - 錨:修前只有要人手動跑的 `scripts/tools/storybook-smoke-test.mjs` 會收,CI 沒有一支看主控台。
 *
 * Run: `node scripts/gates/browser/overlay-footer-gutter-invariant.mjs [--survey] [--build=dir] [--lanes=4]`
 *      `--survey` 只印清單不判定(盤點用)。
 *      `--selftest` 對照組:footer 左內距推 7px,必須紅。
 *      `--selftest --break=stretch|align|selection` 對照組:按鈕撐滿 / footer 靠左排 / 操作選取搬到右邊,必須只紅對應那一格。
 *      `--selftest --break=squeeze` 對照組:hug 按鈕改回可收縮,必須只紅「hug 按鈕不被擠」。
 *      `--selftest --break=nowrap|between` 對照組:footer 改回不換行 / 左右兩端對齊,必須只紅「放不下就換行」。
 *      `--selftest --break=rows` 對照組:浮層裡的列多推 12px,「列前緣對齊標題」必須紅。
 *      `--selftest --break=console` 對照組:開好之後印一句錯誤,「範例不印錯誤」必須紅。
 *      `--selftest-crash [--limit=3]` 對照組:上面 A / B 兩面(沒給 --limit 時取前 3 則)。
 *      `--shard=<k>/<n>`(2026-12-07,BL-046):判定那一趟只掃第 k 片 —— story 依建置清單順序編號,編號 % n === k 的歸這一片
 *      (CI matrix 平行,n 片的聯集 = 全掃;本機不分片照舊全掃)。只給判定那一趟用:對照組(--selftest / --selftest-crash)、
 *      --story、--limit、--survey 不分片。四個「全掃卻沒量到 = 不是通過」的地板每一片各自套(分到的那一片沒量到就紅)。
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#底部區域 「**`SurfaceFooter` 的左右內距要對齊誰:對齊「這個浮層的內容左邊界」**」
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceFooter 「**按鈕照內容寬、不撐滿**」
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceFooter 「主要按鈕(提交)是最右一顆、貼 footer 內容右緣」
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceFooter 「每一行靠右,主要按鈕留在最右、最後一行;左邊那一個(`mr-auto`:操作選取鈕、此刻、步數)留在第一行最左。」
 * @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#行為 「footer 對齊的是**這個浮層的內容左邊界**」
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#List-as-region 「**列的最前緣對齊 header title**:item 的 padding-box 左緣 = chrome `px-loose` 起點 = header title 左緣 X 軸對齊。」
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#List-as-region 「**對齊的是列的前緣,不是文字** —— 列有前綴(勾選框 / icon / 頭像)時,文字自然被前綴推開,那是對的。」
 */
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, ownSurfacePosition, parkPointer, settleAfterInteraction, StoryRenderInstrumentError, requireStorybookBuild, INSTRUMENT_FAIL_MARKER, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { readServedStorybookIndex, startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { GEOMETRY_TOLERANCE_PX as TOLERANCE_PX, SUBPIXEL_TOLERANCE_PX } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = resolve(ROOT, arg('build', 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')
// 「渲不出來 vs 儀器失效」那條分界也要有對照組(M32):攔 story 模組,兩面都驗(見檔頭)。
const SELFTEST_CRASH = process.argv.includes('--selftest-crash')
const SURVEY = process.argv.includes('--survey')
const LANES = Number(arg('lanes', '4'))
// --selftest-crash 沒給 --limit 時取前 3 則:第 1 則驗 B(缺檔)、其餘驗 A(拋錯),不需要全掃
const LIMIT = Number(arg('limit', SELFTEST_CRASH ? '3' : '0'))
// --story=<id>:只掃這一則;--expect-ref=<參照種類>:--selftest 時抓到的每一筆都必須是用這種參照量的
//(2026-11-15:「無角色列」那條路要有自己的對照組 —— 一般 --selftest 抓到第一筆就收工,不保證走過它)
const ONLY_STORY = arg('story', '')
const EXPECT_REF = arg('expect-ref', '')
const SHARD = (() => {
  const raw = arg('shard', null)
  if (raw === null) return null
  const m = /^(\d+)\/(\d+)$/.exec(raw)
  if (!m || !(Number(m[2]) >= 1) || !(Number(m[1]) < Number(m[2]))) { console.error(`✗ --shard=${raw} 寫法不對(要 <k>/<n>,0 ≤ k < n)`); process.exit(2) }
  if (SELFTEST || SELFTEST_CRASH || SURVEY || ONLY_STORY || LIMIT) { console.error('✗ --shard 只給判定那一趟用;對照組、--story、--limit、--survey 不分片'); process.exit(2) }
  return { k: Number(m[1]), n: Number(m[2]) }
})()
// hug 按鈕「內容超出」的容差:子節點邊緣與內容盒邊緣都是小數像素,同寬時差在 0.5 以內(檔頭「順帶擋第二件事」)
const HUG_OVERFLOW_TOLERANCE_PX = SUBPIXEL_TOLERANCE_PX
// 開 story 後要求版面連續靜止幾個影格才量 footer 左緣(量的是幾何,要等排版與進場動畫跑完)
const SETTLE_FRAMES = 10

requireStorybookBuild(join(BUILD, 'index.json'))
// story 清單讀**正在服務的那一份**建置(快照),不讀活目錄 —— 清單與頁面必須出自同一份建置
//(2026-09-25,待辦總帳 C5;lib/a11y-static-server.mjs 的 readServedStorybookIndex)
const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
const index = readServedStorybookIndex(server)
let stories = Object.values(index.entries || index.stories).filter((e) => e.type !== 'docs').map((e) => ({ id: e.id, name: e.name }))
if (LIMIT) stories = stories.slice(0, LIMIT)
if (ONLY_STORY) {
  stories = stories.filter((s) => s.id === ONLY_STORY)
  // 清單裡沒有這一則 = 什麼都沒量(改名 / 刪掉),不是通過
  if (!stories.length) { console.error(`✗ --story=${ONLY_STORY} 不在這份建置的 story 清單裡 —— 對照組沒有對象`); process.exit(1) }
}
const ALL_STORIES = stories.length
if (SHARD) {
  stories = stories.filter((_, i) => i % SHARD.n === SHARD.k)
  // 分到 0 則 = 這一片什麼都沒掃,不是通過
  if (!stories.length) { console.error(`${INSTRUMENT_FAIL_MARKER} --shard=${SHARD.k}/${SHARD.n} 這一片分到 0 則 story(共 ${ALL_STORIES} 則)—— 不得讀成通過`); process.exit(1) }
}

/**
 * openStory 丟出的 StoryRenderInstrumentError → 本閘的兩類之一(**唯一的分界**;--selftest-crash 兩面都打在這裡)。
 * story 自己渲染拋錯(Storybook 錯誤頁 / render 結果 errored,而且沒有任何**同源**檔案缺檔 / 載入失敗)= 本閘順帶擋的
 * 「整則渲不出來」(產品判定);其餘都是沒量到(儀器失效)。
 * 只看同源:跨網域的遠端頭像圖(i.pravatar.cc)在沙箱裡本來就載不到,不能讓它把真的渲染崩潰改判成儀器失效。
 * failedRequests 的同源項是「404 /路徑」(伺服器帳本 / 回應碼)或「/路徑(net::…)」(請求失敗),跨網域項是完整網址。
 * @returns {{ kind: 'crash', message: string } | { kind: 'instrument', detail: string }}
 */
function classifyOpenStoryFailure(error) {
  const sameOriginFailures = error.failedRequests.filter((request) => /^(?:\d{3} )?\//.test(request))
  const selfCrash = (error.kind === 'storybook-error' || error.kind === 'render-errored') && sameOriginFailures.length === 0
  return selfCrash
    ? { kind: 'crash', message: error.storybookError || error.reason }
    : { kind: 'instrument', detail: error.detail }
}

// ── --selftest-crash 的注入:攔 story 模組(CSF chunk),不動任何建置檔 ──────────────────────
// 第 1 則(idx 0)→ B:模組回 404(同源缺檔);其餘 → A:模組一執行就拋錯(回 200,同源沒有任何缺檔)。
// 攔的是 `assets/<檔名>.stories-<hash>.js`:story 檔在建置裡的 chunk 名(同一個 CSF 檔的 story 共用一個 chunk)。
// page.route 會停用 HTTP 快取,同一個 chunk 每次導覽都重新經過這裡,所以同一頁上逐則切換注入方式是確定的。
const CRASH_MESSAGE = '對照組:假裝這則 story 的模組一載入就拋錯'
const STORY_CHUNK = /\/assets\/[^/]+\.stories-[A-Za-z0-9_-]+\.js$/
const crashVariantOf = (idx) => (idx === 0 ? 'missing-chunk' : 'throw')
/** --selftest-crash:每則 story 用了哪種注入、實際攔到幾個 chunk(沒攔到 = 對照組沒生效,不得算通過) */
const injected = new Map()

/** 量每一個可見的 surface-footer,以及它正上方那疊東西的前緣。 */
const PROBE = () => {
  const r1 = (n) => Math.round(n * 10) / 10
  /** content-box 左緣 = border-box 左 + border + padding(兩層結構再吃內層 padding)。 */
  const contentLeft = (el, dive = false) => {
    const cs = getComputedStyle(el)
    let x = el.getBoundingClientRect().left + parseFloat(cs.borderLeftWidth || '0') + parseFloat(cs.paddingLeft || '0')
    if (dive) {
      const inner = el.firstElementChild
      if (inner) {
        const ics = getComputedStyle(inner)
        x += parseFloat(ics.borderLeftWidth || '0') + parseFloat(ics.paddingLeft || '0')
      }
    }
    return x
  }
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
  }
  const ROW_SEL = '[role="option"], [cmdk-item], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]'
  const out = []
  for (const footer of document.querySelectorAll('[data-slot="surface-footer"]')) {
    if (!visible(footer)) continue
    // 殼 = 往上找到第一個「自己畫了底或框」的祖先(浮層面板 / 對話框 / 選單根)
    let shell = footer.parentElement
    for (let i = 0; i < 6 && shell; i += 1) {
      const cs = getComputedStyle(shell)
      if (shell.hasAttribute('cmdk-root') || shell.getAttribute('role') === 'dialog'
        || cs.borderTopWidth !== '0px' || (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)')) break
      shell = shell.parentElement
    }
    shell = shell || footer.parentElement
    const shellBox = shell.getBoundingClientRect()
    // ── 參照 = 這個浮層裡「有左緣可以對齊」的內容 ──────────────────────────────
    // 挑選順序是**視覺上誰定義了這個浮層的內容左緣**,不是 DOM 順序:
    //   body > 滿寬的列 > 日曆格 > header。
    // 「滿寬的列」要真的滿寬(≥ 殼內寬 60%):TimePicker 的時 / 分欄也是 role=option,
    // 但它是 79px 寬、數字置中的欄,拿它的左緣去對 footer 沒有意義
    //(2026-09-18 第一版就是這樣把 DatePicker 量出 −236px 的假紅)。
    // DialogBody / SheetBody 不帶 surface-body slot(dialog.tsx 的 DialogBody 裡 ScrollArea 只帶 data-dialog-body)—— 2026-11-30 前這裡只認 surface-body,
    // 對話框一律退到 header 當參照;header 內含分頁時(tabsSlot)它的左緣是分頁鈕的點擊範圍、比內容左 16px → 假紅
    //(test-only「容器自判:分頁裡的表格」footer 337 = 內容 337,header 321)。主體自己沒有左內距時照下方 bodyGutter 往下找帶內距的那一層
    const body = [...shell.querySelectorAll('[data-slot="surface-body"], [data-dialog-body], [data-sheet-body]')].filter(visible)[0]
    const header = [...shell.querySelectorAll('[data-slot="surface-header"]')].filter(visible)[0]
    const wideRows = [...shell.querySelectorAll(ROW_SEL)].filter((r) => visible(r) && r.getBoundingClientRect().width >= shellBox.width * 0.6)
    const cell = [...shell.querySelectorAll('table [role="gridcell"], table td')].filter(visible)[0]
    let refKind = null, refLeft = null
    // 列排在 body 前面:list-as-region 的浮層會把 body 的 chrome padding 撤掉(px-0)、改由列自己帶 gutter
    //(`overlay-surface.spec.md`「List-as-region in overlay body」)。那種殼裡「內容左緣」是列定義的,
    // 拿 body 的 content-box 去比會差一整個 gutter(2026-09-18 實測 Popover 展示差 16px = 假紅)。
    // 同一種 list-as-region,但列沒有 ARIA 角色(例:欄位顯示面板的勾選列是一般 div、自帶 px-loose;
    // 2026-11-15 CI 第一次在頁面上直接看到它,body 撤掉 padding 後被拿 body 外框當左緣,差 16px = 假紅):
    // body 自己左內距是 0 時,往下找第一個可見、滿寬、自己帶左內距的後代 —— 那就是列的 gutter。
    // 「滿寬」跟 body 比,不跟殼比:面板直接畫在說明頁上(不包 PopoverContent)時,往上找到的「殼」是頁面容器,遠比面板寬。
    const bodyGutter = (b) => {
      if (parseFloat(getComputedStyle(b).paddingLeft || '0') > 0) return null
      const bw = b.getBoundingClientRect().width
      for (const el of b.querySelectorAll('*')) {
        if (!visible(el) || el.getBoundingClientRect().width < bw * 0.6) continue
        if (parseFloat(getComputedStyle(el).paddingLeft || '0') > 0) return el
      }
      return null
    }
    const gutterRow = !wideRows.length && body ? bodyGutter(body) : null
    if (wideRows.length) { refKind = '列'; refLeft = contentLeft(wideRows[0], true) }
    else if (gutterRow) { refKind = '無角色列'; refLeft = contentLeft(gutterRow) }
    else if (body) { refKind = 'body'; refLeft = contentLeft(body) }
    else if (cell) { refKind = '日曆格'; refLeft = cell.getBoundingClientRect().left }
    else if (header) { refKind = 'header'; refLeft = contentLeft(header) }
    const pad = parseFloat(getComputedStyle(footer).paddingLeft || '0')
    // ── 按鈕不撐滿、主要按鈕靠右(2026-11-28 LS154)──────────────────────────────
    // SurfaceFooter = 右對齊按鈕列(overlay-surface.spec.md「SurfaceFooter」);Button 撐滿只用在直排 ButtonGroup(button.spec.md「垂直排列」);
    // 選取類浮層的操作選取按鈕(全選 / 取消全選 / 重設 / 清除)靠左、提交靠右(同檔「選取類浮層的 footer 內容順序」UD-H15)——
    // 所以「靠右」只判主要按鈕(提交):它是最右一顆、貼 footer 內容盒右緣;只有操作選取按鈕的 footer(多選下拉的全選列、欄位顯示面板)不判靠右。
    // 量像素:按鈕實寬 vs 它自己的內容寬(暫時 flex:none + width:max-content 量完原樣還原;min-width 照算)。
    // 主要按鈕 = 底色等於 DS 主色或危險色填滿(bg-primary / bg-error 在同一份建置算出來的顏色)。代理的極限照實寫:停用中的主要按鈕
    // 底色是停用色、認不出來 → 那個 footer 不判靠右(漏判,不會誤紅)。只認這個 footer 自己的按鈕(button 沒有別的角色、或 role=button)。
    const fcs = getComputedStyle(footer)
    const contentRight = footer.getBoundingClientRect().right - parseFloat(fcs.borderRightWidth || '0') - parseFloat(fcs.paddingRight || '0')
    const fillOf = (cls) => {
      const probe = document.createElement('span'); probe.className = cls; probe.style.cssText = 'position:absolute;visibility:hidden'
      footer.appendChild(probe); const c = getComputedStyle(probe).backgroundColor; probe.remove(); return c
    }
    const primaryFills = [fillOf('bg-primary'), fillOf('bg-error')]
    // 操作選取按鈕(UD-H15 的左側那組)= 看按鈕字:DS 預設中文字的全選 / 取消全選 / 重設 / 清除 / 清除選取 / 清除全部 / 顯示全部 / 全部隱藏。
    // 代理的極限照實寫:產品把字換掉(英文 labels)就認不出來 → 那一顆不判(漏判、不誤紅);不是選取類浮層、卻用了這幾個字的 footer
    //(例:表單對話框的「清除」)會被當成操作選取來判 —— 2026-11-28 全掃沒有這種 footer,出現時要嘛照 UD-H15 放左、要嘛改字。
    const SELECTION_LABEL = /^(全選|取消全選|重設|清除|清除選取|清除全部|顯示全部|全部隱藏|全部顯示)$/
    const buttons = [...footer.querySelectorAll('button:not([role]), [role="button"]')]
      .filter((b) => visible(b) && b.closest('[data-slot="surface-footer"]') === footer)
      .map((b) => {
        const width = b.getBoundingClientRect().width
        const before = b.getAttribute('style')
        b.style.setProperty('flex', 'none', 'important')
        b.style.setProperty('width', 'max-content', 'important')
        const intrinsic = b.getBoundingClientRect().width
        if (before === null) b.removeAttribute('style'); else b.setAttribute('style', before)
        const label = (b.textContent || b.getAttribute('aria-label') || '').trim()
        const box = b.getBoundingClientRect()
        return {
          label: label.slice(0, 20), width: r1(width), intrinsic: r1(intrinsic),
          primary: primaryFills.includes(getComputedStyle(b).backgroundColor), selection: SELECTION_LABEL.test(label), left: box.left, right: box.right,
        }
      })
    const rightmost = buttons.length ? Math.max(...buttons.map((b) => b.right)) : null
    // 操作選取在左:最左那顆操作選取按鈕貼 footer 內容左緣,而且整組都在其他按鈕的左邊
    const sel = buttons.filter((b) => b.selection)
    const others = buttons.filter((b) => !b.selection)
    const selectionLeftGap = sel.length ? r1(Math.min(...sel.map((b) => b.left)) - contentLeft(footer)) : null
    const selectionAfterOther = sel.length > 0 && others.length > 0 && Math.max(...sel.map((b) => b.right)) > Math.min(...others.map((b) => b.left)) + 0.5
    const primaryRight = buttons.some((b) => b.primary) ? Math.max(...buttons.filter((b) => b.primary).map((b) => b.right)) : null
    // 沒有可對齊對象時(欄位置中、格線置中的挑選面板)至少要用既有 layout token,不得寫死數字
    const loose = parseFloat(getComputedStyle(footer).getPropertyValue('--layout-space-loose') || '0')
    const tight = parseFloat(getComputedStyle(footer).getPropertyValue('--layout-space-tight') || '0')
    const itemPx = parseFloat(getComputedStyle(footer).getPropertyValue('--item-px') || '0')
      || parseFloat(getComputedStyle(footer).getPropertyValue('--field-px') || '0') * (String(getComputedStyle(footer).getPropertyValue('--field-px')).includes('rem') ? 16 : 1)
    out.push({
      refKind,
      footerLeft: r1(contentLeft(footer)),
      refLeft: refLeft == null ? null : r1(refLeft),
      delta: refLeft == null ? null : r1(contentLeft(footer) - refLeft),
      footerPad: r1(pad),
      canonicalPads: [r1(loose), r1(tight), r1(itemPx)],
      padIsToken: [loose, tight, itemPx].some((v) => Math.abs(v - pad) <= 0.5),
      density: (footer.closest('[data-density]') || document.documentElement).getAttribute('data-density') || 'md',
      layoutSpaceLock: (footer.closest('[data-layout-space]') || document.documentElement).getAttribute('data-layout-space') || '(未鎖)',
      shell: shell.hasAttribute('cmdk-root') ? 'cmdk' : (shell.getAttribute('role') === 'dialog' ? 'dialog' : 'panel'),
      rows: wideRows.length,
      buttons: buttons.map(({ left, right, ...b }) => b),
      selectionLeftGap, selectionAfterOther,
      // 主要按鈕右緣離 footer 內容右緣多少;它右邊還有別的按鈕時另記(= 不是最右一顆)
      primaryRightGap: primaryRight == null ? null : r1(contentRight - primaryRight),
      primaryNotRightmost: primaryRight != null && rightmost - primaryRight > 0.5,
    })
  }
  return out
}

/**
 * hug 按鈕不被擠(BL-243;判準見檔頭「順帶擋第二件事」)。回傳每一顆看得見的 hug Button 的量測,與它放在橫排 flex 列時壓扁後的結果。
 * 只改 style 屬性、量完原樣還原;壓扁與量內容寬各一次版面計算(所有父層同時壓)。
 */
const HUG_PROBE = () => {
  const r1 = (n) => Math.round(n * 10) / 10
  const hiddenBy = (el) => {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n)
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse' || parseFloat(cs.opacity) === 0) return true
    }
    return false
  }
  const layoutParent = (el) => {
    let p = el.parentElement
    while (p && getComputedStyle(p).display === 'contents') p = p.parentElement
    return p
  }
  // 內容超出按鈕多少 px:按鈕框內(扣邊框、含內距 = clientWidth 那一段)vs 文件流裡每一個子節點(元素與文字)的左右緣。
  // 不用 scrollWidth:iconOnly + overlayBadge 的角標刻意以絕對定位凸出按鈕(button.spec.md「iconOnly 的邊界」),scrollWidth 會把它算進去
  //(2026-12-04 修前建置 1280 全掃:靜止時 scrollWidth > clientWidth 的看得見 hug 鈕 8 顆,全是 Badge / Button 設計原則頁的角標鈕)。
  // 呼叫前子節點的旋轉 / 縮放已被蓋掉(下方 try 第一步):轉圈的進度圈外框隨角度變,不蓋掉就是隨相位跳的假紅(檔頭量法 ②)。
  const overflowOf = (b) => {
    const cs = getComputedStyle(b)
    const r = b.getBoundingClientRect()
    const left = r.left + parseFloat(cs.borderLeftWidth || '0')
    const right = r.right - parseFloat(cs.borderRightWidth || '0')
    let over = 0
    for (const node of b.childNodes) {
      let box
      if (node.nodeType === 3) {
        if (!node.textContent.trim()) continue
        const range = document.createRange(); range.selectNodeContents(node); box = range.getBoundingClientRect()
      } else if (node.nodeType === 1) {
        const ncs = getComputedStyle(node)
        if (ncs.position === 'absolute' || ncs.position === 'fixed' || ncs.display === 'none') continue
        box = node.getBoundingClientRect()
      } else continue
      if (box.width === 0 && box.height === 0) continue
      over = Math.max(over, box.right - right, left - box.left)
    }
    return r1(over)
  }
  const buttons = [...document.querySelectorAll('[class~="[&_svg]:shrink-0"]')].filter((b) => {
    if (b.classList.contains('w-full')) return false
    const r = b.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && !hiddenBy(b)
  })
  const rows = buttons.map((b) => {
    const p = layoutParent(b)
    const pcs = p && getComputedStyle(p)
    const pos = getComputedStyle(b).position
    const inFlexRow = !!(pcs && /flex/.test(pcs.display) && /^row/.test(pcs.flexDirection) && pos !== 'absolute' && pos !== 'fixed')
    return {
      b, p: inFlexRow ? p : null,
      label: (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 24),
      restWidth: r1(b.getBoundingClientRect().width),
    }
  })
  const saved = new Map()
  const setStyle = (el, props) => {
    if (!saved.has(el)) saved.set(el, el.getAttribute('style'))
    for (const [k, v] of Object.entries(props)) el.style.setProperty(k, v, 'important')
  }
  const parents = [...new Set(rows.filter((r) => r.p).map((r) => r.p))]
  try {
    // ⓪ 子節點的旋轉 / 縮放 / 位移蓋成 none(不影響版面,只讓外框 = 版面框),再量靜止時的內容超出
    for (const r of rows) for (const c of r.b.children) setStyle(c, { transform: 'none', rotate: 'none', scale: 'none', translate: 'none' })
    for (const r of rows) r.restOverflow = overflowOf(r.b)
    // ① 所有橫排父層同時壓成 1px:量每顆的寬與內容超出
    for (const p of parents) setStyle(p, { width: '1px', 'min-width': '0px', 'max-width': '1px' })
    for (const r of rows) if (r.p) { r.squeezedWidth = r1(r.b.getBoundingClientRect().width); r.squeezedOverflow = overflowOf(r.b) }
    // ② 同一狀態下把這些按鈕改成 flex:none(不放大也不縮小)= 它不受列影響時的寬(含最小寬、只有圖示的鈕的正方形)
    for (const r of rows) if (r.p) setStyle(r.b, { flex: 'none' })
    for (const r of rows) if (r.p) r.intrinsic = r1(r.b.getBoundingClientRect().width)
  } finally {
    for (const [el, before] of saved) { if (before === null) el.removeAttribute('style'); else el.setAttribute('style', before) }
  }
  return rows.map(({ b, p, ...r }) => ({ ...r, inFlexRow: !!p }))
}

/** 放不下就換行(檔頭「順帶擋第五件事」):每個有兩顆以上按鈕的 footer 壓到只放得下最寬那一顆、再壓到剛好放不下一行,回傳超出、重疊、離右緣多少。 */
const WRAP_PROBE = () => {
  const r1 = (n) => Math.round(n * 10) / 10, px = (v) => parseFloat(v || '0'), out = []
  for (const footer of document.querySelectorAll('[data-slot="surface-footer"], [data-panel-add-row]')) {
    const buttons = [...footer.querySelectorAll('button:not([role]), [role="button"]')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden')
    if (buttons.length < 2) continue
    const cs = getComputedStyle(footer), before = footer.getAttribute('style')
    const edges = px(cs.paddingLeft) + px(cs.paddingRight) + px(cs.borderLeftWidth) + px(cs.borderRightWidth)
    const widest = Math.ceil(Math.max(...[...buttons, ...[...footer.children].filter((c) => !c.querySelector('button'))].map((b) => b.getBoundingClientRect().width)) + edges)
    const fill = document.createElement('span'); fill.className = 'bg-primary'; fill.style.cssText = 'position:absolute;visibility:hidden'
    footer.appendChild(fill); const primaryFill = getComputedStyle(fill).backgroundColor; fill.remove()
    const kids = [...footer.children].filter((c) => c.getClientRects().length), natural = Math.ceil(kids.reduce((sum, c) => { const keep = c.getAttribute('style'); c.style.setProperty('width', 'max-content', 'important'); c.style.setProperty('flex', 'none', 'important'); const w = c.getBoundingClientRect().width; if (keep === null) c.removeAttribute('style'); else c.setAttribute('style', keep); return sum + w }, 0) + px(cs.columnGap) * (kids.length - 1) + edges)
    // 兩種寬:只放得下最寬那一顆;剛好放不下一行(右邊那一組自己不必換行,看得出它有沒有靠右)
    for (const width of new Set([widest, Math.max(widest, natural - 2)])) {
    for (const [k, v] of [['width', `${width}px`], ['min-width', '0'], ['max-width', `${width}px`], ['box-sizing', 'border-box']]) footer.style.setProperty(k, v, 'important')
    const f = footer.getBoundingClientRect(), left = f.left + px(cs.borderLeftWidth) + px(cs.paddingLeft), right = f.right - px(cs.borderRightWidth) - px(cs.paddingRight)
    const boxes = buttons.map((b) => ({ r: b.getBoundingClientRect(), label: (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 20), primary: getComputedStyle(b).backgroundColor === primaryFill }))
    const start = footer.querySelector(':scope > .mr-auto')?.getBoundingClientRect()
    out.push({
      width, height: r1(f.height), startOff: start ? r1(Math.max(Math.abs(start.left - left), start.top - Math.min(...boxes.map(({ r }) => r.top)))) : 0,
      buttons: boxes.map(({ r, label, primary }, i) => ({
        label, over: r1(Math.max(left - r.left, r.right - right, f.top - r.top, r.bottom - f.bottom, 0)),
        overlap: i ? r1(Math.max(0, Math.min(boxes[i - 1].r.bottom - r.top, boxes[i - 1].r.right - r.left))) : 0,
        fromRight: primary ? r1(right - r.right) : null,
      })),
    })
    if (before === null) footer.removeAttribute('style'); else footer.setAttribute('style', before)
    }
  }
  return out
}

/** 列前緣對齊標題(檔頭「順帶擋第三件事」):每一個「有標題、列貼滿面板左側」的面板,逐列回列前緣離標題左緣多少;hasOption = 這一頁有沒有選項(地板用)。 */
const ROWS_PROBE = () => {
  const r1 = (n) => Math.round(n * 10) / 10
  const out = []
  for (const panel of document.querySelectorAll('[data-radix-popper-content-wrapper] > *, [role="dialog"]')) {
    const pr = panel.getBoundingClientRect()
    if (pr.width < 120 || pr.height < 60) continue
    const title = panel.querySelector('[data-slot="surface-header"] h2, h2')
    if (!title) continue
    const options = [...panel.querySelectorAll('[role="option"]')]
      .filter((o) => { const r = o.getBoundingClientRect(); return r.width > 40 && r.height > 8 })
    // 列貼滿面板左側才是 List-as-region;面板留了左右內距給它就不是這個排版
    if (!options.length || Math.abs(options[0].getBoundingClientRect().left - pr.left) > 2) continue
    const titleLeft = title.getBoundingClientRect().left
    out.push(options.map((o) => {
      const cs = getComputedStyle(o)
      // 列的最前緣 = 外層的內距之後,再加內層自帶的內距(CommandItem 是兩層)
      const leading = o.getBoundingClientRect().left + parseFloat(cs.borderLeftWidth || '0') + parseFloat(cs.paddingLeft || '0')
        + (o.firstElementChild ? parseFloat(getComputedStyle(o.firstElementChild).paddingLeft || '0') : 0)
      return { delta: r1(leading - titleLeft), 列前緣: r1(leading), 標題左緣: r1(titleLeft), 文字: (o.textContent || '').trim().slice(0, 10) }
    }))
  }
  return { panels: out, hasOption: !!document.querySelector('[role="option"]') }
}

/** 對照組:把每個 footer 的左內距多推 7px。 */
const SHIFT = () => {
  const list = [...document.querySelectorAll('[data-slot="surface-footer"]')]
  for (const f of list) f.style.paddingLeft = `${parseFloat(getComputedStyle(f).paddingLeft) + 7}px`
  return list.length
}
/** 按鈕兩格的對照組(--selftest --break=…):stretch = 把 flex-1 加回 footer 的按鈕(2026-11-28 前 Popover 兩則範例的寫法);
 *  align = footer 改成靠左排(justify-content: flex-start,主要按鈕離開右緣)。抓到的每一筆都必須是對應那一格。 */
/** 範例在瀏覽器裡印出錯誤(檔頭「順帶擋第四件事」)。瀏覽器自己印的載入失敗不算:同源缺檔由 openStory 判,外部圖片看網路 */
const CONSOLE_CELL = '範例不印錯誤'
const RESOURCE_FAILURE = /^Failed to load resource:/
const BREAKS = {
  stretch: { cell: '按鈕不撐滿', inject: () => {
    const list = [...document.querySelectorAll('[data-slot="surface-footer"] button:not([role]), [data-slot="surface-footer"] [role="button"]')]
    for (const b of list) b.style.flex = '1 1 0%'
    return list.length
  } },
  align: { cell: '主要按鈕靠右', inject: () => {
    const list = [...document.querySelectorAll('[data-slot="surface-footer"]')]
    for (const f of list) f.style.justifyContent = 'flex-start'
    return list.length
  } },
  // hug 按鈕改回可收縮(= BL-243 修前 button.tsx 沒有 shrink-0 的樣子):放在橫排裡的那些壓扁後會比內容窄,必須只紅「hug 按鈕不被擠」
  squeeze: { cell: 'hug 按鈕不被擠', inject: () => {
    const list = [...document.querySelectorAll('[class~="[&_svg]:shrink-0"]')].filter((b) => !b.classList.contains('w-full'))
    for (const b of list) b.style.setProperty('flex-shrink', '1', 'important')
    return list.length
  } },
  // footer 與裡面那一組按鈕改回不換行(= BL-1450 修前):壓窄後按鈕往左溢出,必須只紅「放不下就換行」
  nowrap: { cell: '放不下就換行', inject: () => {
    const list = [...document.querySelectorAll('[data-slot="surface-footer"], [data-slot="surface-footer"] > div, [data-panel-add-row]')]
    for (const el of list) el.style.setProperty('flex-wrap', 'nowrap', 'important')
    return list.length
  } },
  // 左右都有東西的 footer 改用 justify-between、左邊那一個拿掉 mr-auto:一行放得下時看不出來,換行後右邊那一組掉到左邊,必須只紅「放不下就換行」
  between: { cell: '放不下就換行', inject: () => {
    const list = [...document.querySelectorAll('[data-slot="surface-footer"] > .mr-auto')]
    for (const el of list) { el.style.setProperty('margin-right', '0', 'important'); el.parentElement.style.setProperty('justify-content', 'space-between', 'important') }
    return list.length
  } },
  // 浮層裡的列多推 12px(= 2026-09-17 錨的那個錯:外層又吃到一份內距),必須紅「列前緣對齊標題」;這一趟只量這一格(檔頭)
  rows: { cell: '列前緣對齊標題', inject: () => {
    const list = [...document.querySelectorAll('[role="option"]')]
    for (const o of list) o.style.paddingLeft = `${parseFloat(getComputedStyle(o).paddingLeft) + 12}px`
    return list.length
  } },
  // 印一句錯誤,必須只紅「範例不印錯誤」
  console: { cell: CONSOLE_CELL, inject: () => console.error('對照組:假裝這一則印了一句錯誤') },
  // 把重設這類操作選取按鈕搬到右邊、排在提交鈕左邊(= 2026-11-28 前「欄位顯示」兩則的樣子):footer 改靠右排,footer 的直接子層裡
  // 只裝操作選取按鈕的 order 1、其他 order 2(排序要下在直接子層:決策卡右側那組按鈕包在一層 div 裡)——
  // 主要按鈕仍在最右、貼右緣,所以只該紅「操作選取在左」
  selection: { cell: '操作選取在左', inject: () => {
    const re = /^(全選|取消全選|重設|清除|清除選取|清除全部|顯示全部|全部隱藏|全部顯示)$/
    const isSel = (b) => re.test((b.textContent || b.getAttribute('aria-label') || '').trim())
    const list = [...document.querySelectorAll('[data-slot="surface-footer"]')]
    for (const f of list) {
      f.style.justifyContent = 'flex-end'
      for (const child of f.children) {
        const btns = child.matches('button:not([role]), [role="button"]') ? [child] : [...child.querySelectorAll('button:not([role]), [role="button"]')]
        child.style.marginRight = '0' // 左邊那一個靠 mr-auto 留在左邊,不拿掉就搬不動
        child.style.order = btns.length > 0 && btns.every(isSel) ? '1' : '2'
      }
    }
    return list.length
  } },
}
const BREAK = arg('break', '')
if (BREAK && (!SELFTEST || !BREAKS[BREAK])) { console.error(`✗ --break=${BREAK}:只能搭配 --selftest,值是 ${Object.keys(BREAKS).join(' / ')}`); process.exit(1) }

const bad = []
const survey = []
let scanned = 0, footersChecked = 0, noRef = 0, buttonsChecked = 0, primaryFooters = 0, selectionFooters = 0
// hug 按鈕不被擠(檔頭「順帶擋第二件事」):量到幾顆看得見的 hug Button、其中幾顆在橫排 flex 列裡(壓扁那一步量到的)
let hugButtonsChecked = 0, hugButtonsSqueezed = 0
const HUG_MEASURED = !SELFTEST_CRASH && (!SELFTEST || BREAK === 'squeeze')
// 放不下就換行(檔頭「順帶擋第五件事」):壓窄量到幾個有兩顆以上按鈕的 footer
let wrapFooters = 0
const WRAP_MEASURED = !SELFTEST_CRASH && (!SELFTEST || ['nowrap', 'between'].includes(BREAK))
// 列前緣對齊標題(檔頭「順帶擋第三件事」):幾則畫著選項、量到幾個「有標題、列貼滿」的面板、共幾列
let optionStories = 0, rowPanelsChecked = 0, rowsChecked = 0
const ROWS_MEASURED = !SELFTEST_CRASH && (!SELFTEST || BREAK === 'rows')
// 點開下拉的覆蓋率(2026-09-25):點開並等到靜止的次數、因停用 / 唯讀而不點的次數 —— 印出來,不再靜默縮水
let triggersOpened = 0, triggersInert = 0, triggersGone = 0, triggersCovered = 0
const coveredWhere = [] // 被蓋住的是哪幾格(2026-10-01:逐一點名,數字變了才看得出是哪一格)
const crashed = []
// 範例不印錯誤:有幾則真的掛著監聽開完;對照組只讓 --break=console 那一趟算(其他對照組要證明的是只紅自己那一格)
let consoleWatched = 0
const CONSOLE_MEASURED = !SELFTEST_CRASH && (!SELFTEST || BREAK === 'console')
/** 儀器失效:沒量到的 story(不是產品判定)。 */
const instrumentFailures = []
/** 開好 story、還沒點任何東西的那一次量測 */
const AT_LOAD = '載入即見'
/** 中文字型前提(BL-276):「hug 按鈕不被擠」量按鈕字放不放得下,靠中文字寬;第一則開好的 story 確認一次,不成立 = 儀器失效 */
let cjkFont = null
let cursor = 0
const browsers = []
try {
  const lane = async () => {
    const browser = await launchBrowser()
    browsers.push(browser)
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await installPendingTimerLedger(page, { currentDocument: true })
    /** 這個 lane 目前在開哪一則(--selftest-crash 的注入依它決定 A / B) */
    let current = null
    /** 目前這一則印出的錯誤(檔頭「順帶擋第四件事」);null = 不在任何一則裡 */
    let printed = null
    page.on('pageerror', (error) => printed?.push(`沒人接的例外:${error.message}`))
    page.on('console', (message) => { if (message.type() === 'error' && !RESOURCE_FAILURE.test(message.text())) printed?.push(message.text()) })
    if (SELFTEST_CRASH) {
      await page.route(STORY_CHUNK, async (route) => {
        const record = current && injected.get(current)
        if (!record) return route.continue()
        record.chunks.push(new URL(route.request().url()).pathname)
        if (record.variant === 'missing-chunk') return route.fulfill({ status: 404, body: '' })
        return route.fulfill({ status: 200, contentType: 'application/javascript', body: `throw new Error(${JSON.stringify(CRASH_MESSAGE)})\n` })
      })
    }
    for (;;) {
      if (SELFTEST && bad.length > 0) break
      const idx = cursor++
      if (idx >= stories.length) break
      const s = stories[idx]
      scanned += 1
      current = s.id
      if (SELFTEST_CRASH) injected.set(s.id, { variant: crashVariantOf(idx), chunks: [] })
      let opened = false
      printed = CONSOLE_MEASURED ? [] : null
      try {
        try {
          await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(s.id)}&viewMode=story`, {
            settleFrames: SETTLE_FRAMES, notFound: server.notFound, navigationTimeoutMs: 30_000, timeoutMs: 30_000,
          })
        } catch (error) {
          if (!(error instanceof StoryRenderInstrumentError)) throw error
          const verdict = classifyOpenStoryFailure(error)
          if (verdict.kind === 'crash') crashed.push({ story: s.id, name: s.name, 訊息: verdict.message })
          else instrumentFailures.push({ story: s.id, detail: verdict.detail })
          continue
        }
        opened = true
        // openStory 成功 = Storybook 回報 finished、畫面是 sb-show-main、render-health(含 #error-message)前後兩次都過 ——
        // 這裡不再另查 `.sb-show-errordisplay`:那段檢查在真實流程裡不可能觸發(見檔頭),錯誤畫面一律由上面的分界判定。
        if (!cjkFont) {
          cjkFont = await probeCjkFont(page, { within: '#storybook-root' })
          if (!cjkFont.ok) instrumentFailures.push({ story: s.id, detail: describeCjkFont(cjkFont) })
          else console.log(describeCjkFont(cjkFont))
        }
        const collect = async (how) => {
          if (SELFTEST) { await page.evaluate(BREAK ? BREAKS[BREAK].inject : SHIFT); await untilSettled(page) }
          const atLoad = ROWS_MEASURED && how === AT_LOAD ? await page.evaluate(ROWS_PROBE) : null
          if (atLoad?.hasOption) optionStories += 1
          for (const rows of atLoad?.panels ?? []) {
            rowPanelsChecked += 1
            rowsChecked += rows.length
            const off = rows.filter((r) => Math.abs(r.delta) > TOLERANCE_PX)
            if (off.length) {
              bad.push({ story: s.id, name: s.name, how, 格: '列前緣對齊標題', 問題: `浮層清單 ${off.length} / ${rows.length} 列的前緣沒對齊標題左緣(「${off[0].文字}」列前緣 ${off[0].列前緣} vs 標題 ${off[0].標題左緣},差 ${off[0].delta}px)。修法:內距在清單容器設一次(\`<Command gutter="surface">\`),不寫在單列的 className(overlay-surface.spec.md「List-as-region in overlay body」)`, 細節: off.slice(0, 5) })
            }
          }
          if (BREAK === 'rows') return
          const found = await page.evaluate(PROBE)
          // hug 按鈕不被擠(檔頭「順帶擋第二件事」):靜止時內容不超出;在橫排 flex 列裡的,列壓扁後寬仍 ≥ 不受列影響時的寬、內容不超出。
          // 只在主跑與自己的對照組(--break=squeeze)量:其他對照組要證明的是「只紅自己那一格」(--break=stretch 把 footer 按鈕寫成
          // flex:1 1 0%、可收縮,壓扁時這一格也會紅),而 --selftest(左內距推 7px)只認「有抓到」—— 這一格的筆數不得替它作證
          for (const h of HUG_MEASURED ? await page.evaluate(HUG_PROBE) : []) {
            hugButtonsChecked += 1
            if (h.inFlexRow) hugButtonsSqueezed += 1
            const problems = []
            if (h.restOverflow > HUG_OVERFLOW_TOLERANCE_PX) problems.push(`靜止時內容超出按鈕 ${h.restOverflow}px(寬 ${h.restWidth}px)`)
            if (h.inFlexRow && (h.squeezedWidth < h.intrinsic - TOLERANCE_PX || h.squeezedOverflow > HUG_OVERFLOW_TOLERANCE_PX)) {
              problems.push(`列壓扁後寬 ${h.squeezedWidth}px(不受列影響時 ${h.intrinsic}px${h.squeezedOverflow > HUG_OVERFLOW_TOLERANCE_PX ? `、內容超出 ${h.squeezedOverflow}px` : ''})`)
            }
            if (problems.length) bad.push({ story: s.id, name: s.name, how, 格: 'hug 按鈕不被擠', 問題: `「${h.label}」${problems.join(';')}`, 細節: h })
          }
          for (const w of WRAP_MEASURED ? await page.evaluate(WRAP_PROBE) : []) {
            wrapFooters += 1
            const off = w.buttons.filter((b) => b.over > TOLERANCE_PX || b.overlap > TOLERANCE_PX || Math.abs(b.fromRight ?? 0) > TOLERANCE_PX)
            if (off.length || w.startOff > TOLERANCE_PX) bad.push({ story: s.id, name: s.name, how, 格: '放不下就換行', 問題: `footer 壓到寬 ${w.width}px:${w.startOff > TOLERANCE_PX ? `左邊那一個離第一行最左 ${w.startOff}px;` : ''}${off.map((b) => `「${b.label}」超出 ${b.over}px、跟前一顆重疊 ${b.overlap}px${b.fromRight == null ? '' : `、離右緣 ${b.fromRight}px`}`).join(';')}`, 細節: w })
          }
          for (const f of found) {
            footersChecked += 1
            survey.push({ story: s.id, name: s.name, how, ...f })
            // 按鈕兩格(不撐滿、主要按鈕靠右)先判:沒有可對齊對象的 footer 也要判
            buttonsChecked += f.buttons.length
            const stretched = f.buttons.filter((b) => b.width > b.intrinsic + TOLERANCE_PX)
            if (stretched.length) {
              bad.push({ story: s.id, name: s.name, how, 格: '按鈕不撐滿', 問題: `footer 按鈕被撐滿:${stretched.map((b) => `「${b.label}」${b.width}px(內容 ${b.intrinsic}px)`).join('、')}`, 細節: f })
            }
            if (f.selectionLeftGap != null) selectionFooters += 1
            if (f.selectionLeftGap != null && (f.selectionAfterOther || Math.abs(f.selectionLeftGap) > TOLERANCE_PX)) {
              bad.push({ story: s.id, name: s.name, how, 格: '操作選取在左', 問題: `footer 的操作選取按鈕(${f.buttons.filter((b) => b.selection).map((b) => `「${b.label}」`).join('')})${f.selectionAfterOther ? '排在其他按鈕右邊' : ''}${f.selectionAfterOther ? '、' : ''}最左一顆離 footer 內容左緣 ${f.selectionLeftGap}px`, 細節: f })
            }
            if (f.primaryRightGap != null) primaryFooters += 1
            if (f.primaryRightGap != null && (f.primaryNotRightmost || Math.abs(f.primaryRightGap) > TOLERANCE_PX)) {
              bad.push({ story: s.id, name: s.name, how, 格: '主要按鈕靠右', 問題: `footer 的主要按鈕${f.primaryNotRightmost ? '不是最右一顆' : ''}${f.primaryNotRightmost ? '、' : ''}離 footer 內容右緣 ${f.primaryRightGap}px`, 細節: f })
            }
            if (f.refKind === null) {
              // 沒有可對齊對象(欄位置中的挑選面板):至少不准自己挑一個數字
              noRef += 1
              if (!f.padIsToken) {
                bad.push({ story: s.id, name: s.name, how, 格: '左緣', 問題: `footer 左內距 ${f.footerPad}px 不是任何既有 layout token(loose/tight/item-px = ${f.canonicalPads.join('/')})`, 細節: f })
              }
              continue
            }
            if (Math.abs(f.delta) > TOLERANCE_PX) {
              bad.push({ story: s.id, name: s.name, how, 格: '左緣', 問題: `footer 左緣沒對齊上方的「${f.refKind}」(差 ${f.delta}px)`, 細節: f })
            }
          }
        }
        await collect(AT_LOAD)
        // 需要點開才看得到的:下拉選單 / 日期時間選擇器。
        // 2026-09-25(待辦總帳 C5,M37「沒觀察到 ≠ 沒發生」):原本「點一下(失敗 .catch 吞掉)→ 固定睡 260ms → 量」——
        // 慢的機器上 260ms 內還沒開,collect 就量到 0 個 footer,那個下拉等於沒驗,而且**沒有任何訊號**(覆蓋率靜默縮水)。
        // 現在:只點看得見、沒停用的觸發點;點擊本身失敗 = 儀器失效(點名);點完等版面連續 SETTLE_FRAMES 個影格靜止
        // (lib/launch-browser.mjs settleAfterInteraction,與 openStory 同一份靜止判定,用影格不用毫秒)才量;
        // 等不到靜止 = 儀器失效。點了沒開出東西(版面靜止、沒有新的 footer)是可靠的觀察,照舊不算違規。
        // 觸發點在一開始就取定(最多 6 個);前一個互動把後面的收掉是正常的(例:預設開啟的下拉被點關,裡面的搜尋框跟著卸載),
        // 那種記成「被前一個互動收掉」並印出次數,不當儀器失效、也不默默少算。
        // 導覽不會移動指標:上一則最後停的位置,在這一則上可能正好是會滑過開卡片的東西 —— 先停到中性位置(lib/launch-browser.mjs parkPointer)
        await parkPointer(page)
        const parkedAtOpen = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
        if (!parkedAtOpen.ok) { instrumentFailures.push({ story: s.id, detail: '開 story 後把指標移開,版面沒有靜止' }); continue }
        const handles = (await page.locator('[role="combobox"]:visible').elementHandles()).slice(0, 6)
        for (let i = 0; i < handles.length; i += 1) {
          const trigger = handles[i]
          const state = await trigger.evaluate((el) => {
            if (!el.isConnected || el.getClientRects().length === 0) return 'gone'
            if (el.matches(':disabled, [aria-disabled="true"], [data-disabled], [aria-readonly="true"], [readonly]')) return 'inert'
            return 'ok'
          }).catch(() => 'gone')
          if (state === 'gone') { triggersGone += 1; continue }
          if (state === 'inert') { triggersInert += 1; continue }
          // 2026-09-29:被 modal 遮罩蓋住的觸發點(例 AgentPanel「未存檔的修改」story 一開場就疊兩層對話框)看得見但點不到,
          // click 會等到逾時而把整支 story 記成儀器失效。先用 Playwright 自己的可操作性檢查(trial)試一次,過不了 = 被蓋住 →
          // 略過並計數(同 select-all-footer 閘;自己算 elementFromPoint 沒先捲進視窗會把視窗外的誤判成被蓋住)。
          // 2026-10-01:點「觸發欄位自己的表面」、開關之後把指標停到中性位置(lib/launch-browser.mjs ownSurfacePosition / parkPointer;
          // 同 select-all-footer 閘)。原本點正中央、指標停在原地:正中央落在 Tag 頭像 / 「+N」上時開的是名片卡 / 名單卡,
          // 卡片蓋住下一格 —— PeoplePicker「多人 × 欄位內搜尋」第 4 格點不到(兩次全掃都紅在 Timeout)、「+N 浮出清單移除驗證」第 2 格被默默算成被蓋住。
          // 找不到自己的表面照「被蓋住」計數並點名,不退回點正中央(那正是要取代的代理)。
          const at = await ownSurfacePosition(trigger)
          const covered = !at.ok || await trigger.click({ trial: true, timeout: 2_000, position: at.position }).then(() => false, () => true)
          if (covered) { triggersCovered += 1; coveredWhere.push(`${s.id} 第 ${i + 1} 個觸發點${at.ok ? '' : `(${at.why})`}`); continue }
          try { await trigger.click({ timeout: 10_000, position: at.position }) } catch (error) {
            instrumentFailures.push({ story: s.id, detail: `點第 ${i + 1} 個下拉失敗(看得見、沒停用):${String(error?.message || error).split('\n')[0]}` })
            break
          }
          const opened = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
          if (!opened.ok) { instrumentFailures.push({ story: s.id, detail: `點開第 ${i + 1} 個下拉後版面 ${opened.framesWaited} 格內沒有靜止(變動 ${opened.lateChanges} 次)` }); break }
          await parkPointer(page)
          const parked = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
          if (!parked.ok) { instrumentFailures.push({ story: s.id, detail: `點開第 ${i + 1} 個下拉、把指標移開後版面沒有靜止` }); break }
          triggersOpened += 1
          await collect(`點開第 ${i + 1} 個下拉`)
          await page.keyboard.press('Escape')
          const closed = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
          if (!closed.ok) { instrumentFailures.push({ story: s.id, detail: `關閉第 ${i + 1} 個下拉後版面沒有靜止` }); break }
          await parkPointer(page)
          const reParked = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
          if (!reParked.ok) { instrumentFailures.push({ story: s.id, detail: `關閉第 ${i + 1} 個下拉、把指標移開後版面沒有靜止` }); break }
        }
      } catch (error) {
        // 量測途中丟例外 = 這則沒量完 → 儀器失效(原本只記一行、照樣 exit 0)
        instrumentFailures.push({ story: s.id, detail: `量測途中丟例外:${String(error?.message || error).split('\n')[0]}` })
      } finally {
        // 沒開成的那幾則已經算「渲不出來」或儀器失效,不再重複記一筆。先卸掉這一則再結算:卸載前才冒出來的也記在它頭上
        if (printed && opened) {
          await page.goto('about:blank').catch(() => null)
          consoleWatched += 1
          if (printed.length) bad.push({ story: s.id, name: s.name, how: '開啟到關掉下拉', 格: CONSOLE_CELL, 問題: `在瀏覽器裡印出 ${printed.length} 句錯誤:${printed[0].split('\n')[0].slice(0, 300)}`, 細節: { 前幾句: printed.slice(0, 3).map((line) => line.slice(0, 600)) } })
        }
        printed = null
      }
      if (scanned % 250 === 0) console.error(`… ${scanned}/${stories.length} 支掃完`)
      if (SELFTEST && bad.length > 0) { console.error(`… 對照組在第 ${scanned} 支就抓到了,提早收工`); break }
    }
    current = null
    await page.close(); await browser.close()
  }
  await Promise.all(Array.from({ length: Math.max(1, LANES) }, () => lane()))
} finally {
  for (const b of browsers) await b.close().catch(() => null)
  // `stop()` 才是這個 helper 的 API —— 先前寫 `server.close?.()`,那個名字不存在,可選鏈讓它靜靜地什麼都沒做,
  // 監聽中的 server 就一直把事件迴圈撐著:CI 上印完「✓ 通過」之後空轉 13 分鐘,直到 job 撞 25 分上限被砍(2026-09-18)。
  await Promise.race([server.stop(), new Promise((r) => setTimeout(r, 3_000).unref?.())]).catch(() => null)
}

console.log(`\n掃描 ${scanned} 支 story(不抽樣${SHARD ? `;分片 ${SHARD.k}/${SHARD.n}:全部 ${ALL_STORIES} 支中分到這一片的 ${stories.length} 支,其餘在 CI 同一個 matrix 的另一格` : ''}),儀器失效(沒量到)${instrumentFailures.length} 支`)
console.log(`量到可見的 footer:${footersChecked} 個(其中 ${noRef} 個上方沒有可對齊的東西,左緣那格略過);footer 按鈕 ${buttonsChecked} 顆`)
console.log(`hug 按鈕:量到 ${hugButtonsChecked} 次(每次開啟 / 點開下拉各算一次),其中 ${hugButtonsSqueezed} 次在橫排 flex 列裡壓扁量過`)
console.log(`放不下就換行:壓窄量到 ${wrapFooters} 次(有兩顆以上按鈕的 footer,每個兩種寬)`)
console.log(`浮層清單:${optionStories} 則載入就畫著選項,其中量到 ${rowPanelsChecked} 個有標題、列貼滿的面板、共 ${rowsChecked} 列`)
console.log(`點開下拉並等到靜止:${triggersOpened} 次(停用 / 唯讀而不點:${triggersInert} 個;被前一個互動收掉:${triggersGone} 個;被遮罩蓋住而略過:${triggersCovered} 個)`)
for (const c of coveredWhere) console.log(`  · 被蓋住:${c}`)
console.log(`整則渲不出來的 story:${crashed.length} 支;看著有沒有印錯誤的:${consoleWatched} 支`)

// --selftest-crash 的判定:兩面都必須成立,而且每一則都要證明注入真的生效(攔到了它的 chunk)。
// 放在一般的儀器失效回報**之前**:B 面刻意造出的儀器失效是對照組的預期結果,由這裡逐則核對,不以 INSTRUMENT-FAIL 標記回報
//(那個標記只留給「真的沒量到」)。任何一則偏離預期(A 被判成儀器失效、B 被判成渲不出來、注入沒生效、照常量完)→ exit 1。
if (SELFTEST_CRASH) {
  const confirmed = []
  const problems = []
  for (const [storyId, record] of injected) {
    const crash = crashed.find((c) => c.story === storyId)
    const instrument = instrumentFailures.find((f) => f.story === storyId)
    if (!record.chunks.length) { problems.push(`${storyId}:注入沒生效(沒攔到任何 story chunk),這一則不能當對照`); continue }
    if (record.variant === 'throw') {
      if (crash && !instrument && crash.訊息.includes(CRASH_MESSAGE)) confirmed.push(`A 模組拋錯 → 整則渲不出來:${storyId}(Storybook 錯誤:${crash.訊息.slice(0, 80)})`)
      else problems.push(`A 模組拋錯卻${instrument ? `被判成儀器失效(${instrument.detail})` : crash ? `錯誤訊息不是注入的那個(${crash.訊息})` : '沒被判成任何失敗(照常量完)'}:${storyId}`)
    } else {
      const named = instrument && record.chunks.some((chunk) => instrument.detail.includes(chunk))
      if (instrument && !crash && named) confirmed.push(`B 模組 404 → 儀器失效並附上那個 404:${storyId}(${record.chunks[0]})`)
      else problems.push(`B 模組 404 卻${crash ? `被判成整則渲不出來(${crash.訊息})` : instrument ? `儀器失效訊息沒附那個 404(${instrument.detail})` : '沒被判成任何失敗(照常量完)'}:${storyId}`)
    }
  }
  const sides = new Set([...injected.values()].map((record) => record.variant))
  if (!sides.has('throw') || !sides.has('missing-chunk')) problems.push(`兩面沒有都跑到(實際只有:${[...sides].join('、') || '無'});--limit 至少要 2`)
  for (const line of confirmed) console.log(`  ✓ ${line}`)
  if (problems.length) {
    console.error('✗ selftest-crash:「渲不出來 vs 儀器失效」的分界對照不成立 —— 這條分界的綠燈不算證據:')
    for (const p of problems) console.error(`  - ${p}`)
    process.exit(1)
  }
  console.log(`✓ selftest-crash:分界兩面都成立(拋錯 → 渲不出來 ${confirmed.filter((l) => l.startsWith('A')).length} 則、缺檔 → 儀器失效 ${confirmed.filter((l) => l.startsWith('B')).length} 則)`)
  process.exit(0)
}

// 儀器失效:逐則點名 + 同源 404 帳本。任何模式下都 exit 1 —— 沒量到的 story 不得被讀成「footer 都對齊」或「對照組抓到了」
const reportInstrumentFailures = () => {
  if (!instrumentFailures.length) return false
  console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(儀器失效):${instrumentFailures.length} 支 story 沒量到 —— 這不是產品裁決,但這一趟不能算通過:`)
  for (const f of instrumentFailures.slice(0, 40)) console.error(`  - ${f.story}:${f.detail}`)
  if (instrumentFailures.length > 40) console.error(`  …另外 ${instrumentFailures.length - 40} 支`)
  const missing = [...new Set(server.notFound)]
  if (missing.length) console.error(`  同源 404 帳本:${missing.join(', ')}`)
  return true
}

if (SURVEY) {
  const byKey = new Map()
  for (const r of survey) {
    const key = `${r.story.split('--')[0]} | ${r.shell} | 對齊「${r.refKind}」 | footer 內距 ${r.footerPad} | 差 ${r.delta} | layout-space ${r.layoutSpaceLock}`
    byKey.set(key, (byKey.get(key) || 0) + 1)
  }
  console.log('\n── 盤點(元件 | 殼 | 參照 | footer 左內距 | 差) ──')
  for (const [k, v] of [...byKey.entries()].sort()) console.log(`  ${v}×  ${k}`)
  process.exit(reportInstrumentFailures() ? 1 : 0)
}
if (reportInstrumentFailures()) process.exit(1)

if (SELFTEST && BREAK) {
  // 按鈕兩格的對照組:抓到了,而且抓到的每一筆都是對應那一格(不是左緣或另一格順帶紅)
  const want = BREAKS[BREAK].cell
  const cells = [...new Set(bad.map((b) => b.格))]
  const ok = bad.length > 0 && cells.length === 1 && cells[0] === want
  console.log(ok
    ? `✓ selftest --break=${BREAK}:注入後抓到 ${bad.length} 筆,全部是「${want}」那一格(例:${bad[0].story}:${bad[0].問題})`
    : `✗ selftest --break=${BREAK}:要抓「${want}」,實際 ${bad.length ? `抓到的格是 ${JSON.stringify(cells)}` : '一筆都沒抓到'} —— 量具無效`)
  process.exit(ok ? 0 : 1)
}
if (SELFTEST) {
  // 只推了左內距,所以紅的要包含「左緣」那一格,而且量到的差就是推的 7px(只看「有紅」的話,別格順帶紅也會過;BL-943)
  const edge = bad.filter((b) => b.格 === '左緣')
  const shifted = edge.filter((b) => Math.abs(Math.abs(b.細節?.delta ?? 0) - 7) <= 0.5)
  const ok = shifted.length > 0
  console.log(ok ? `✓ selftest:把 footer 左內距推 7px 之後,「左緣」抓到 ${edge.length} 筆、其中 ${shifted.length} 筆量到的差就是 7px —— 量具會紅` : `✗ selftest:推歪了卻沒在「左緣」量到 7px(紅 ${bad.length} 筆:${[...new Set(bad.map((b) => b.格))].join('、') || '無'})—— 量具無效`)
  if (ok && EXPECT_REF) {
    const kinds = [...new Set(bad.map((b) => b.細節 && b.細節.refKind))]
    const refOk = kinds.length === 1 && kinds[0] === EXPECT_REF
    console.log(refOk ? `✓ selftest:抓到的每一筆都是用「${EXPECT_REF}」量的` : `✗ selftest:要驗的是「${EXPECT_REF}」那條路,實際抓到的是 ${JSON.stringify(kinds)} —— 對照組沒走到要驗的路`)
    process.exit(refOk ? 0 : 1)
  }
  process.exit(ok ? 0 : 1)
}
// 空綠地板:一個 footer 都沒量到 = 這支什麼都沒驗(M32)。只掃一則(--story)時,那一則量到 hug 按鈕也算有驗到東西
//(2026-12-04:這支多了「hug 按鈕不被擠」一格之後,單則複驗沒有 footer 的 story 會被這個地板擋在判定之前,違規印不出來)
if (footersChecked === 0 && !(ONLY_STORY && hugButtonsChecked > 0)) {
  console.error('✗ 一個 footer 都沒量到 —— 探針或 build 壞了,不是通過')
  process.exit(1)
}
// 按鈕兩格同一個地板:全掃卻一顆 footer 按鈕 / 一個有主要按鈕的 footer 都沒量到 = 那一格什麼都沒驗(只掃一則 / 前幾則時不套)
if ((buttonsChecked === 0 || primaryFooters === 0 || selectionFooters === 0) && !ONLY_STORY && !LIMIT) {
  console.error(`✗ footer 按鈕 ${buttonsChecked} 顆、有主要按鈕的 footer ${primaryFooters} 個、有操作選取按鈕的 footer ${selectionFooters} 個 —— 按鈕三格至少一格沒有驗到任何東西,不是通過`)
  process.exit(1)
}
// hug 按鈕那一格同一個地板(只掃一則 / 前幾則時不套)
if ((hugButtonsChecked === 0 || hugButtonsSqueezed === 0) && !ONLY_STORY && !LIMIT) {
  console.error(`✗ 看得見的 hug 按鈕 ${hugButtonsChecked} 顆、在橫排 flex 列裡壓扁量到的 ${hugButtonsSqueezed} 顆 —— 「hug 按鈕不被擠」那一格沒有驗到任何東西,不是通過`)
  process.exit(1)
}
// 換行那一格同一個地板(只掃一則 / 前幾則時不套)
if (wrapFooters === 0 && !ONLY_STORY && !LIMIT) {
  console.error('✗ 一個有兩顆以上按鈕的 footer 都沒壓窄量到 —— 「放不下就換行」那一格沒有驗到任何東西,不是通過')
  process.exit(1)
}
// 列前緣那一格同一個地板(只掃一則 / 前幾則時不套)
if (optionStories === 0 && !ONLY_STORY && !LIMIT) {
  console.error('✗ 一則畫著選項的 story 都沒遇到 —— 「列前緣對齊標題」那一格沒有驗到任何東西,不是通過')
  process.exit(1)
}
// 範例不印錯誤同一個地板:開成的每一則都要看到
if (consoleWatched !== scanned - crashed.length) {
  console.error(`✗ 開了 ${scanned} 支,只有 ${consoleWatched} 支看著有沒有印錯誤 —— 「範例不印錯誤」那一格漏了,不是通過`)
  process.exit(1)
}
if (crashed.length) {
  console.error(`\n✗ ${crashed.length} 支 story 整則渲不出來(掉進 Storybook 錯誤畫面):`)
  for (const c of crashed) console.error(`  - ${c.story}(${c.name}):${c.訊息}`)
  process.exit(1)
}
if (bad.length) {
  console.error(`\n✗ ${bad.length} 筆違規(footer 左緣沒對齊上方內容 / footer 按鈕被撐滿 / 主要按鈕沒靠右 / 操作選取不在左 / hug 按鈕被擠 / 放不下沒換行 / 列前緣沒對齊標題 / 範例印出錯誤):`)
  for (const b of bad.slice(0, 30)) console.error(`  - [${b.格}] ${b.story}(${b.how}):${b.問題} ${JSON.stringify(b.細節)}`)
  if (bad.length > 30) console.error(`  …另外 ${bad.length - 30} 筆`)
  process.exit(1)
}
console.log(`✓ ${SHARD ? `第 ${SHARD.k + 1} / ${SHARD.n} 片:` : ''}全部 footer 的左緣都對齊它上方那疊東西;${buttonsChecked} 顆 footer 按鈕都不撐滿、${primaryFooters} 個有主要按鈕的 footer 主要按鈕都在最右且貼右緣、${selectionFooters} 個有操作選取按鈕的 footer 操作選取都在左;${hugButtonsChecked} 次看得見的 hug 按鈕內容都不超出按鈕、其中 ${hugButtonsSqueezed} 次在橫排 flex 列裡壓扁後寬不變;${rowPanelsChecked} 個浮層清單共 ${rowsChecked} 列的前緣都對齊標題;開成的 ${consoleWatched} 則都沒有印出錯誤`)
// 明確結束:不靠事件迴圈自己排空(同 select-all-footer-invariant.mjs 結尾)。
process.exit(0)
