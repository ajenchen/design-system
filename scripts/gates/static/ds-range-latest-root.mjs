#!/usr/bin/env node
/**
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#A11y 預設 「最後一種只在延後判的 Radix 上分得出來,CI 以範圍內最新版那棵樹跑」
 * @gate-contract
 *   保證: 消費端照 DS `package.json` 的範圍(不用鎖檔)第一次安裝會拿到的依賴版本上,RANGE_LATEST_LANE 的每支瀏覽器閘都綠 ——
 *        也就是「DS 測的版本 = 消費端拿到的版本」(BL-214 (C));lane 涵蓋每一支用 ds-source-harness 的閘(新閘沒歸類就紅),
 *        而且每支真的量這棵樹(認 `--root=`),這棵樹過了 registry 簽章與高風險弱點稽核。範圍的另一端也守:DS 每個依賴的範圍下緣 =
 *        鎖檔版本,所以消費端裝得到的最舊版就是其他每條 CI lane 跑的那一版,不必另造一棵下緣樹(BL-294)。
 *        產品範本照出貨的鎖檔安裝時,DS 直接依賴解析到的版本也 = 根目錄鎖檔的版本(BL-911):DS 測的就是範本裡的 DS 用的(範本自己也宣告、DS 又是精確釘版時,範本根那一筆是範本的,npm 把釘的那版另裝在 DS 底下,比那一版;其他一律比鎖檔裡那一筆)。
 *   紅: lane 任一支閘紅 / 儀器失效 / 逾時(每支上限預設 600 秒,砍掉記紅)→ exit 1 並指名那一支;用到 harness 的新閘不在 lane 也不在
 *        NOT_IN_LANE、或 lane 裡的閘不認 `--root=`(`--check` 與 `--run` 都在安裝前驗)→ exit 1 並指名檔名;DS 某個依賴的範圍下緣不是鎖檔版本(同樣在安裝前驗)→ exit 1 並指名套件與兩個版本;產品範本的鎖檔與根目錄鎖檔對不上(同樣在安裝前驗)→ exit 1 並指名套件與兩個版本;`npm install` /
 *        `npm audit signatures`(拿不到金鑰那一類隔 5 秒、再隔 60 秒各重試一次後仍失敗;簽章不符與其他錯不重試,BL-344 檔中 auditSignaturesWithRetry)/ `npm audit --audit-level=high`(只有服務沒回答才再問,同樣隔 5 秒、60 秒,auditVulnerabilitiesWithRetry)任一失敗、或解析不到關鍵套件(Radix popover / popper / dismissable-layer、
 *        floating-ui)→ exit 1。兩面對照(2026-12-03 本機,規格核對報告 select-calendar-review.md):同一棵範圍內最新樹換成修前原始碼
 *        (b70c5f2d5)→ overlay-cover-anchor 只紅 V-clip-top-row、calendar-outside-dismiss 紅 7 列;歸類檢查拿複製的 scripts 加一支沒歸類的
 *        harness 閘 → 指名那一支。
 *   綠: 修後原始碼 + 同一棵樹 → lane 每一支全綠(支數以 RANGE_LATEST_LANE 為準、執行時印出,檔頭不寫死;對照列全程綠);歸類齊全時 `--check` 綠。不是抽籤:每支閘各自的判定與對照組照它自己的
 *        @gate-contract(重複跑結果恆等的那些照它們自己的綠);本檔只彙總結束碼,不自己算任何量測值。版本會隨上游發版移動 ——
 *        那正是這條 lane 要量的(印出關鍵套件解析版本與鎖檔版本對照,寫進 --out/range-latest-versions.json,紅的時候對得出是哪一版)。
 *
 * 造一棵「消費端會拿到的版本」的原始碼樹:DS 原始碼(複本)+ 照 `packages/design-system/package.json` 的**範圍**(不用鎖檔)解析出的
 * 範圍內最新依賴。給 ds-source-harness 的瀏覽器閘當 `--root=<這棵樹>` 量(2026-12-03 BL-214 (C);CI verify-browser-range-latest)。
 *
 * 為什麼:DS 的依賴宣告是 `^` 範圍(Radix 全部是),DS 自己的 CI 照鎖檔裝、測的是鎖住的舊版;消費端照範圍裝到新版。
 * 2026-12-03 下游回報的兩個錯(月曆「+N」清單 visibility:hidden、浮層開著時點月曆不關)都只在新版 Radix 出現(@radix-ui/react-popper 1.4.0、
 * @radix-ui/react-popover 1.3.1),DS 鎖的 1.2.8 / 1.1.15 測不到。這棵樹讓同一批閘在「消費端拿到的版本」上再跑一次。
 *
 * 做法:
 *   - 複製 `packages/design-system/src`、兩份 tsconfig(harness 打包要讀 paths)到 --out;**不複製 node_modules**。
 *   - --out 寫一份 package.json:dependencies = DS 的 dependencies + peerDependencies(react / react-dom / tailwindcss),照原樣的範圍字串。
 *   - `npm install --ignore-scripts`(--out 裡沒有鎖檔 = 消費端第一次裝,照範圍解析到最新;npm 在 --out 寫出的那份鎖檔只屬於這棵用完即丟的樹),
 *     不跑任何套件的安裝腳本(harness 打包只讀檔)。供應鏈閘照常(與 scripts/lib/governance-dependency-bootstrap.mjs 的 NPM 步驟同一組):
 *     `npm audit signatures`(registry 簽章 / attestation,失敗 = 紅)與 `npm audit --audit-level=high`(弱點,失敗 = 紅)都在這棵樹上跑。
 *   - 印出關鍵套件解析到的版本(Radix popover / popper / dismissable-layer、floating-ui)與鎖檔版本對照,寫進 --out/range-latest-versions.json。
 *   - `--run`:造好後在這棵樹上跑 RANGE_LATEST_LANE 的每支閘(`--root=<這棵樹>`),一支紅 = 整條紅。標 `strict: true` 的同一棵樹上再跑一趟
 *     `--react19-strict`(React 開發版 + StrictMode = 使用端開發時的樣子;BL-666,2026-12-22)。
 *     每支 import scripts/lib/ds-source-harness.mjs 的閘都必須在 RANGE_LATEST_LANE 或 NOT_IN_LANE(附理由)—— 新閘沒歸類就紅,
 *     免得「lane 全綠」只是因為新閘根本沒進來;表裡的閘必須認 `--root=`(原始碼呼叫 resolveSourceRoot,或經 lib/ds-source-rows.mjs 的 runSourceRows),不認的在這棵樹上跑 = 量本 repo 的鎖檔版本
 *     (M37:跑了 ≠ 量了那棵樹)。兩項都在安裝之前驗(--check 只驗這兩項、範圍下緣與兩邊鎖檔、不安裝)。
 *   - 範圍下緣 = 鎖檔版本(2026-12-22 BL-294):鎖檔往前推而宣告沒跟著改時,消費端仍可能裝到沒有任何 CI lane 跑過的舊版。
 *     推鎖檔的那個 commit 把 packages/design-system/package.json 的 `^` 下緣改成同一版;Radix 的內部套件由 Radix 自己釘確切版本,跟著對齊。
 *   - 兩邊鎖檔同一版(2026-12-24 BL-911):根目錄 package-lock.json 給 DS 自己的 CI,scripts/data/product-template-dependency-lock.json 給產品範本。
 *     只推一邊時,範本裝到的就不是 DS 測過的那一版。推完根目錄鎖檔後跑 `node scripts/tools/generate-product-template-package-lock.mjs --refresh-dependency-lock`。
 *
 * 用法:
 *   node scripts/gates/static/ds-range-latest-root.mjs --out=<dir>                 造樹(dir 必須不存在或是空的)
 *   node scripts/gates/static/ds-range-latest-root.mjs --out=<dir> --run [--part=normal|strict-1|strict-2|react18|react18-locked] [--jobs=<n>] [--gate-timeout=<秒>]   造樹,接著在這棵樹上跑整條 lane(同時跑 n 支,預設 2;
 *        每支上限預設 600 秒,逾時砍掉、記紅 —— 2026-12-03 本機實測 field-label-binding 在 React 19 的樹上印完 PASS 卻不結束,
 *        沒有每支上限時整條 lane 卡到 job 逾時、看不出是哪一支)。--part 只跑一份:normal = 每支平常那一趟、strict-1 / strict-2 = 使用端開發模式那幾趟照順序輪流分成兩份;CI 三格各跑一份,合起來 = 整條(--selftest 驗)
 *   node scripts/gates/static/ds-range-latest-root.mjs --out=<dir> --pin=<名稱@版本>,…   造樹,但某些套件釘在指定版本(本機兩面對照用:例 --pin=@radix-ui/react-popover@1.1.15)
 *   node scripts/gates/static/ds-range-latest-root.mjs --check                     只驗 lane 的歸類、範圍下緣與兩邊鎖檔(不造樹、不連網)
 * 結束碼:0 = 造好(--run:lane 全綠);1 = 參數錯 / lane 歸類不全 / 安裝失敗 / 簽章或弱點稽核失敗 / 解析不到關鍵套件 / lane 有閘紅或儀器失效
 *        (都不得讀成「新版沒問題」)。
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn, spawnSync } from 'node:child_process'
import { GOVERNANCE_DEPENDENCY_REGISTRY, isTransientAdvisoryEndpointFailure } from '../../lib/governance-dependency-bootstrap.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { scriptPathsByName } from '../../lib/script-placement.mjs'
import { INSTRUMENT_FAIL_MARKER } from '../../lib/browser-gate-markers.mjs'
import { sourceRowShards } from '../../lib/ds-source-rows.mjs'
import { onlyNotMeasured, TAIL_LINES } from '../../lib/product-red-lines.mjs'
import { createMemberTerminator } from '../../lib/member-process.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

/** 拿來對照的關鍵套件(2026-12-03 下游兩個錯的根因所在) */
export const KEY_PACKAGES = ['@radix-ui/react-popover', '@radix-ui/react-popper', '@radix-ui/react-dismissable-layer', '@floating-ui/dom']

/**
 * 每一支另有一格 `strict`:在同一棵樹上要不要再跑一趟 `--react19-strict`(使用端開發模式;ds-source-harness.mjs REACT19_STRICT,BL-666)。
 * `true` = 要:量的東西靠 ref 或掛載時的 effect 記(浮層錨點、點外監聽、焦點歸還、表單掛勾),StrictMode 拔掉再掛回時才會壞。字串 = 不用,寫為什麼。
 * 沒寫 = 紅。只有這條 lane 跑得到:storybook 是正式建置,掛了 StrictMode 也不重放;NOT_IN_LANE 的那些不認 --root,理由就寫在那裡。
 */
const CSS_ONLY = '量的是畫好之後的樣式,同一組 class 重掛一次長得一樣'
const SERVER_RENDER = 'node 端靜態渲染(react-dom/server),沒有掛載這一步,StrictMode 不重放'
/**
 * 在範圍內最新依賴的樹上跑的閘(判定;args 是額外參數,`--root=` 由本檔補)。`shards: n` = 一趟太長,拆成 n 趟各量一部分的列(平常與使用端開發模式都拆),片號由 splitRuns 展開。
 * `strictShards: n` = 只拆使用端開發模式那一趟(平常那一趟帶 `--version-dependent`,不能跟 `--shard` 併用)。
 * overlay-nested-dismiss 與 inner-click-outside-dismiss 跑「基準 + 版本相依突變」:基準就是一趟完整判定,版本相依突變(nesting-judged-at-click /
 * popover-dropped-press-unguarded,後者 2026-12-05 BL-261)只在延到 click 才判點外的 Radix 上分得出來 —— 鎖檔樹上的完整 selftest 證不到它會紅,這裡證。
 */
export const RANGE_LATEST_LANE = [
  { gate: 'calendar-outside-dismiss-invariant.mjs', args: [], strict: true },
  { gate: 'inner-click-outside-dismiss-invariant.mjs', args: ['--selftest', '--version-dependent'], strict: true },
  { gate: 'overlay-cover-anchor-invariant.mjs', args: [], strict: true },
  { gate: 'overlay-follow-anchor-invariant.mjs', args: [], strict: true },
  { gate: 'overlay-placement-invariant.mjs', args: [], strict: true },
  // 基準 + 三個版本相依突變,各走全部列:兩條 lane 在 CI 要 569 秒(2026-12-24,每支上限 600),四條一輪走完
  { gate: 'overlay-nested-dismiss-invariant.mjs', args: ['--selftest', '--version-dependent', '--lanes=4'], strict: true, strictShards: 2 }, // 使用端開發模式那一趟只有一條 lane,2026-12-29 CI 跑滿 600 秒被砍
  // 2026-12-27 CI:使用端開發模式那一趟跑滿 600 秒被砍,前一次 570 秒剛好過;一列一列量、幾乎都在等畫面靜止,拆開才有餘裕
  { gate: 'data-table-click-outside-invariant.mjs', args: [], strict: true, shards: 3 },
  { gate: 'bulk-action-bar-overflow-invariant.mjs', args: [], strict: true },
  { gate: 'data-table-panel-reset-clear-invariant.mjs', args: [], strict: true },
  // 2026-12-28 CI:平常那一趟 572 秒、使用端開發模式那一趟跑滿 600 秒被砍;列一直在加,分兩份才有餘裕
  { gate: 'escape-and-focus-contract-invariant.mjs', args: [], strict: true, shards: 2 },
  { gate: 'form-validation-contract-invariant.mjs', args: [], strict: true },
  { gate: 'datepicker-range-active-underline-invariant.mjs', args: [], strict: CSS_ONLY },
  { gate: 'date-segment-format-invariant.mjs', args: [], strict: SERVER_RENDER },
  { gate: 'drag-announcement-invariant.mjs', args: [], strict: SERVER_RENDER },
  { gate: 'field-label-binding-invariant.mjs', args: [], strict: SERVER_RENDER },
  { gate: 'field-view-font-size-invariant.mjs', args: [], strict: CSS_ONLY },
  { gate: 'control-value-invariant.mjs', args: [], strict: true },
  { gate: 'no-change-no-notify-invariant.mjs', args: [], strict: true },
  { gate: 'command-highlight-gone-invariant.mjs', args: [], strict: true },
  { gate: 'picker-open-invariant.mjs', args: [], strict: true },
  // 滑桿、手風琴、選單鈕靠 Radix 的 composeEventHandlers 看 defaultPrevented 才不接按著修飾鍵的那一下;日期格的按鍵是 react-day-picker 給的(2026-12-27)
  { gate: 'modifier-keys-invariant.mjs', args: [], strict: true },
  { gate: 'unit-test-dom-invariant.mjs', args: [], strict: '判的是拿掉的功能有沒有人直接呼叫;StrictMode 把同一段 effect 多跑一次,會不會呼叫到不變' },
  // 藏起再打開時自己重捲、重建的是 cmdk、embla、react-zoom-pan-pinch,DS 照它們的時序放回來;新版換了時序這裡先紅(2026-12-27)
  { gate: 'hidden-return-invariant.mjs', args: [], strict: '自己就把一般模式與嚴格模式各量一趟(React 19 開發版)' },
  { gate: 'hidden-return-views-invariant.mjs', args: [], strict: '同上' },
  { gate: 'field-group-columns-invariant.mjs', args: [], strict: CSS_ONLY },
  { gate: 'i18n-en-us-labels-invariant.mjs', args: [], strict: SERVER_RENDER },
  { gate: 'i18n-labels-override-invariant.mjs', args: [], strict: '判的是每一句文案換不換得掉;字直接從參數畫出來,不靠 ref 或掛載 effect 記的東西' },
  // 防護靠掛上後的 effect 才打開過渡,開發模式多跑一輪 effect(2026-12-22 實測:effect 裡不等影格就打開,只有這一趟會滑)
  { gate: 'app-shell-first-mount-width-invariant.mjs', args: [], strict: true },
  // 主段要 storybook 建置,這裡只跑它們打包原始碼的那一段(2026-12-22):開關浮層、換日、拖曳與鍵盤都靠 Radix / react-day-picker / @dnd-kit / embla
  // 原始碼段量工具列放在欄位旁、寬由內容決定的地方:收進「⋯」的選單是 Radix 的,最窄寬在掛上後的 effect 裡量,開發模式多跑一輪(2026-12-27)
  { gate: 'action-bar-toolbar-invariant.mjs', args: ['--source'], strict: true },
  { gate: 'datepicker-typeable-open.mjs', args: ['--source'], strict: true },
  { gate: 'drag-runtime-contract.mjs', args: ['--sortable-only'], strict: true },
  { gate: 'overlay-shortcut-scope-invariant.mjs', args: ['--source', '--selftest', '--version-dependent'], strict: true }, // 版本相依突變只在 React 18 有(react18 那一格)
  { gate: 'people-picker-sole-person-parity-invariant.mjs', args: ['--source'], strict: true },
  // 原始碼段(G)量 ScrollArea 裡的層蓋不蓋得過右側面板、捲軸在不在黏頂列上面:捲動區與捲軸的定位樣式是 Radix 給的(2026-12-25)
  { gate: 'layer-order-invariant.mjs', args: ['--source'], strict: true },
  // 原始碼段量停著的那一項被停用時焦點留不留得住:方向鍵從哪一項走起、停用給不給原生屬性,是 Radix 的 roving-focus、radio、accordion 決定的(2026-12-28)
  { gate: 'disabled-reason-invariant.mjs', args: ['--source'], strict: true },
]
/** 用到 ds-source-harness、但不在 lane 裡的檔(理由必填) */
export const NOT_IN_LANE = {
  'tree-view-keyboard-route-invariant.mjs': '主段要 storybook 建置;原始碼段(D 組)量的是 TreeView 自己看不看停用、停用列哪一段接滑鼠、勾選框多大,按鍵表也是 DS 自己的(lib/roving-list-keyboard.ts),不經任何依賴的版本行為',
  'ds-range-latest-root.mjs': '本檔(造樹與跑 lane 的工具,不是閘)',
  'test-audit-consumer-a11y.mjs': '借 ds-source-harness 把元件原始碼打包成靜態 HTML,對「已接受對比」清單的選擇器還對不對得到;看的是 DS 自己寫的標籤與 class,不經依賴的版本行為,也不認 --root',
  'tag-overflow-room-invariant.mjs': '主段要 storybook 建置;原始碼段(2026-12-26)只數 DS 自己的 Tag 列掛上時逼瀏覽器排版幾次,不經任何依賴的版本相關行為,也不認 --root',
  'section-gap-invariant.mjs': '要 storybook 建置(讀 storybook-static/index.json 找範例),不是只讀原始碼就能量的閘',
  // 2026-12-08(0.1.0-beta.162 合回點 4):BL-351 新閘沒歸類 → CI 48010296584 verify-static「Focused governance and release SSOT checks」與 verify-browser-range-latest 同紅
  'data-table-invariants.mjs': '主段量 storybook-static(要先 build-storybook);只有 I37 填滿高度那幾列用 ds-source-harness 打包本 repo 的原始碼,不認 --root',
  'overlay-story-contract-invariant.mjs': '主段量真建置(--build,預設 storybook-static);打包原始碼的只有 R29 的 alreadySaid 那一段,量的是 DS 自己的字串判斷,不經依賴的版本行為',
  'calendar-month-invariant.mjs': '主段量 storybook-static(要先 build-storybook),不認 --root;打包原始碼的只有自訂事件方塊那一段,量的是 Calendar 自己怎麼把方塊上看得到的字收進讀屏名稱,不經任何依賴的版本相依行為',
  // 2026-12-30(0.1.0-beta.169 第八輪):NW17 加了現編夾具、沒歸類 → 五格紅
  'calendar-toolbar-parts-invariant.mjs': '主段量 storybook-static(要先 build-storybook),不認 --root;打包原始碼的只有 NW17 那一段,量的是 DS 自己的 hooks/use-overflow-items 重畫幾次、停不停得下來,寬度由瀏覽器的 ResizeObserver 給,不經任何依賴的版本相依行為',
  'calendar-detail-viewport-invariant.mjs': '判定量 storybook-static(要先 build-storybook);只有 --selftest 用 ds-source-harness 把原始碼打包成對照組的基準頁,不認 --root',
  // 2026-12-10(0.1.0-beta.162 field 包,BL-364 / BL-381):Check 3 的 mode / size 判定表改成真的打包原始碼做 SSR 探針 → 開始 import ds-source-harness
  'check-field-cascade-resolve.mjs': '判的是 DS 自己的 Field context 解析順序(field-context.ts 的 useResolvedFieldMode / useResolvedFieldSize 與各控件有沒有呼叫它),不經任何依賴的版本相依行為;ds-source-harness 只用來把原始碼打包成 node SSR 探針,不開瀏覽器、不認 --root',
  // 2026-12-12(0.1.0-beta.162 pointers 包,BL-394):新閘沒歸類 → 本檔 --check 紅(規格核對 pointers-review.md 必修 2)
  'ds-harness-theme-vars-invariant.mjs': '判的是 ds-source-harness 自己產 CSS 時收不收原始碼 var(--x) 讀到的主題變數(compileDsCss 的候選字),跟依賴版本無關;瀏覽器層拿量測頁對 storybook-static 的同一顆頭像,要先 build-storybook,不認 --root',
  // 2026-12-20(0.1.0-beta.168 avdot 包,BL-758):新閘歸類
  'avatar-presence-dot-position-invariant.mjs': '判的是 Avatar 狀態點的定位算式(avatar-presence.tsx presenceDotInsetOnAvatar)與點 / 挖空遮罩在頁面上的落點;絕對定位與遮罩是 DS 自己的 CSS,量的路徑不經任何第三方依賴(Avatar 本體不用 Radix、不開 HoverCard),依賴版本不同量到的一樣',
  // 2026-12-22(0.1.0-beta.168 b168-ci2 包):七支閘開始借 ds-source-harness(原始碼段)卻沒歸類 → CI run 50999554373 在造樹前就紅
  'app-shell-layout-invariant.mjs': '主段量 storybook-static(要先 build-storybook),不認 --root;打包原始碼的只有「藏起再打開」那一段,量的是 AppShell 與 AgentPanel 自己的登記與量測在 React 收掉 layout effect 時怎麼算,不經任何第三方依賴',
  'agent-panel-reopen-state.mjs': '主段要 storybook 建置(從 ds-source-harness 只借 replaceOnce 與 InstrumentError);原始碼段(W 列)量的是 AgentPanel 自己的拖曳調寬與寬度過渡,不經任何第三方依賴',
  'overflow-reveal-selected-invariant.mjs': '主段要 storybook 建置;原始碼段量的是 DS 自己呼叫 scrollTo 時選哪一種 behavior(減少動態)、尺寸與間距變了會不會重量,不經任何浮層依賴',
  'data-table-scrollbar-color.mjs': '主段量 storybook-static(要先 build-storybook),不認 --root;打包原始碼的只有 S10(釘選欄拿掉後記憶體放不放得掉),量的是 DataTable 自己的 lib/use-table-underlay.ts,不經任何第三方浮層',
  'pagination-narrow-ladder-invariant.mjs': '主段要 storybook 建置;打包原始碼的那一段量的是 Pagination 自己的收合門檻(資料後到),不經任何第三方依賴',
  'dropdown-menu-keyboard-invariant.mjs': '主段要 storybook 建置,不認 --root,所以這條 lane 跑不到它。原始碼段(O1–O4)的樣子是 DS 自己的;按一次選一次靠 Radix 選單項怎麼看 defaultPrevented,換新版 Radix 時這裡量不到,只有鎖檔版本由一般那一趟量',
  'data-table-hover-exclusivity-invariant.mjs': '主段量 storybook-static(要先 build-storybook),不認 --root;打包原始碼的只有「同頁兩張表」,量的是 DataTable 自己認哪一列亮,不經任何第三方浮層',
  // 2026-12-27(BL-359):1px 線那一段開始借 ds-source-harness
  'dialog-coexistence-invariant.mjs': '主段量 storybook-static(要先 build-storybook),不認 --root,所以這條 lane 跑不到它。打包原始碼的只有 1px 線那一段(分隔線、選單、指令清單、按鈕群組、側欄分組、步驟在縮放時的粗細),量的是 DS 自己寫的邊框,不經任何依賴的版本相依行為;對話框並存的行為由鎖檔版本那一趟量,新版的這裡量不到',
  // 2026-12-27(BL-1406):M8 開始借 ds-source-harness
  'motion-ssot-invariant.mjs': '讀的是 DS 自己的原始碼與規格;打包原始碼的只有 M8(沒有 document 的環境載入整包),守的是 DS 自己的檔載入時不碰 document。依賴自己在那種環境載入會不會丟錯,由鎖檔版本那一趟量,新版的這裡量不到',
  // 2026-12-26:列拖曳把手的檢查加了 P6c 對照,開始借 ds-source-harness
  'data-table-handle-clip-invariant.mjs': 'P6c 以外的判定都量 storybook-static(要先 build-storybook),不認 --root,所以這條 lane 跑不到它。借 ds-source-harness 的只有 P6c:只有 React 的小元件,量 React 排程器讓不讓得出空檔,不經 DS 元件也不經 Radix。P6 的空檔露不露得出來跟 Radix tooltip 的版本有關(檔頭 P6),換新版時這裡量不到,只有鎖檔版本由一般那一趟量',
  'test-line-anchor-utilities.mjs': 'node 端靜態渲染,只看 DS 自己合出來的 style(textarea.tsx 換底色時收掉底圖),不經任何依賴的版本相依行為;不認 --root',
  // 2026-12-28(BL-905)
  'data-table-scrollbar-follows.mjs': '量的是 DS 自己的捲軸把手與墊底骨架有沒有交給瀏覽器的捲動時間軸(lib/scrollbar-film.tsx),跟著走的是瀏覽器,不經任何第三方依賴的版本行為;不認 --root',
  // 2026-12-29(BL-1493)
  'test-gate-selftest-meta.mjs': '只借 onlyNotRunning 這個純函式驗紅字怎麼寫;不打包原始碼、不開瀏覽器,不經任何依賴的版本行為,也不認 --root',
  // 2026-12-28(BL-1472)
  'test-repo-scratch.mjs': '量的是 bundleDsHarness 自己:指定的地方沒裝那個大版號時講不講得清楚;套件是現做的假包,不經任何依賴的版本行為,也不認 --root',
  // 2026-12-30(BL-1499):新閘歸類
  'inline-edit-link-invariant.mjs': '量的是 InlineEdit 與 LinkInput 自己的連結、鉛筆與兩站焦點(DS 自己的標籤、class 與按鍵),不開浮層、不經任何第三方依賴的版本行為,也不認 --root',
}

/** 只跟「對照組怎麼跑」有關的參數:使用端開發模式那一趟不帶 */
const SELFTEST_ARGS = new Set(['--selftest', '--version-dependent', '--lanes=4'])
/** 這一支要拆成幾片(`dev` = 使用端開發模式那一趟);沒拆 = undefined */
const shardsOf = ({ shards, strictShards }, dev) => (dev ? strictShards ?? shards : shards)
/** 使用端開發模式那一趟。選段參數(`--source` / `--sortable-only`)要照帶 —— 少了它,閘會去跑要 storybook 建置的主段(CI run 51017998333 四支 MISSING-BUILD) */
export const strictRuns = (lane = RANGE_LATEST_LANE) => lane.filter((g) => g.strict === true)
  .map((g) => ({ gate: g.gate, args: [...g.args.filter((a) => !SELFTEST_ARGS.has(a)), '--react19-strict'], shards: shardsOf(g, true) }))

/** `shards: n` 的那幾支,一趟展開成 n 趟(`--shard=0/n` … `--shard=<n−1>/n`);其他照一趟 */
export const splitRuns = (runs) => runs.flatMap(({ gate, args, shards = 1 }) => Array.from({ length: shards }, (_, k) => ({ gate, args: shards === 1 ? args : [...args, `--shard=${k}/${shards}`] })))
/** 該跑的片少了或重複(空陣列 = 每一支剛好 0 … n−1 各一趟):少一片 = 那幾列沒人量、其他趟照樣綠 */
export function shardProblems(runs, lane = RANGE_LATEST_LANE) {
  return lane.flatMap((g) => {
    const { gate, strict } = g
    return (strict === true ? [false, true] : [false]).filter((dev) => shardsOf(g, dev)).flatMap((dev) => {
      const shards = shardsOf(g, dev), want = Array.from({ length: shards }, (_, k) => `--shard=${k}/${shards}`)
      const got = runs.filter((r) => r.gate === gate && r.args.includes('--react19-strict') === dev).map((r) => r.args.find((a) => a.startsWith('--shard=')) ?? '沒有分片')
      return got.sort().join() === want.sort().join() ? [] : [`${gate}${dev ? ' --react19-strict' : ''} 要跑 ${want.join('、')},實得 ${got.join('、') || '一趟都沒有'}`]
    })
  })
}
/** 一趟輸出裡紅的那幾行,原樣:每一行 ✗(不論縮排),接著的「實得」也帶上。只印最後 40 行時,紅的列在中間就看不到(2026-12-29 CI) */
export const redLines = (text) => { const lines = text.split('\n'); return lines.filter((line, i) => /^\s*(?:✗|❌)/.test(line) || (/^\s*實得[::]/.test(line) && /^\s*(?:✗|❌)/.test(lines[i - 1] ?? ''))) }
/** 這一片有沒有真的量到列(每列一行 `  ✓ 列名`)。閘在某一片自己提早結束、結束碼 0 → 那幾列沒人量,不准算綠 */
export const measuredRows = (text) => /^ {2}[✓✗] \S/m.test(text)
/** 結束碼 0 卻什麼都沒量:拆片的要有列;不拆片的各支寫法不同,至少要有一行說量到什麼過了 */
export const ranEmpty = (code, args, text) => code === 0 && !(args.some((a) => a.startsWith('--shard=')) ? measuredRows(text) : /[✓✅]/.test(text))

/** 排到表單驗證後面就開始的:原本排在名單尾端,別支都做完了還剩它一支在跑(run 53015019937:最後 135 到 152 秒),把它提前整格少約 1.7 分。只換順序,一趟都沒少 */
export const START_EARLIER = { after: 'form-validation-contract-invariant.mjs', gates: ['overlay-shortcut-scope-invariant.mjs', 'datepicker-typeable-open.mjs'] }
export function startEarlier(runs, { after, gates } = START_EARLIER) {
  const moved = gates.flatMap((gate) => runs.filter((r) => r.gate === gate)), rest = runs.filter((r) => !gates.includes(r.gate))
  const at = rest.findLastIndex((r) => r.gate === after) + 1
  return [...rest.slice(0, at), ...moved, ...rest.slice(at)]
}

/** 這一格要跑的趟:part = normal(每支一趟)/ strict-1、strict-2(使用端開發模式那幾趟,照順序輪流分:長的不會擠在同一格);沒給 = 全部都跑。認不得回 null,不默默跑全部 */
export function laneRuns(part = null, lane = RANGE_LATEST_LANE) {
  if (part === 'react18') return startEarlier(react18Runs(lane))
  if (part === 'react18-locked') return REACT18_LOCKED_RUNS
  const normal = splitRuns(lane), strict = splitRuns(strictRuns(lane))
  if (part === null) return [...normal, ...strict]
  const parts = { normal: startEarlier(normal), 'strict-1': strict.filter((_, i) => i % 2 === 0), 'strict-2': strict.filter((_, i) => i % 2 === 1) }
  return Object.hasOwn(parts, part) ? parts[part] : null
}

/**
 * React 18 抽驗(2026-12-30,BL-1142):DS 自己的鎖檔換到 React 19 之後,18(peer `>=18` 仍支援)改在這一格跑 —— 同一棵範圍內最新依賴的樹,
 * react / react-dom 釘 18,只跑最抓得到版本差的幾支:浮層、焦點、表單、日期。不在「整條 lane = 三份合起來」裡,只由 `--part=react18` 跑。
 */
export const REACT18_PINS = { react: '18.3.1', 'react-dom': '18.3.1' }
export const REACT18_GATES = [
  'overlay-nested-dismiss-invariant.mjs', 'overlay-placement-invariant.mjs', 'escape-and-focus-contract-invariant.mjs',
  'form-validation-contract-invariant.mjs', 'datepicker-typeable-open.mjs', 'calendar-outside-dismiss-invariant.mjs',
  'overlay-shortcut-scope-invariant.mjs',
]
/** 只在這一格拆片的(整條 lane 那一格量的是 React 19,沒有這幾個案例):一趟本機 551 秒、每支上限 600(2026-12-30) */
export const REACT18_SHARDS = { 'overlay-nested-dismiss-invariant.mjs': 2 }
export const react18Runs = (lane = RANGE_LATEST_LANE) => splitRuns(lane.filter((g) => REACT18_GATES.includes(g.gate)).map((g) => ({ ...g, shards: REACT18_SHARDS[g.gate] ?? g.shards })))

/**
 * React 18 + 鎖檔依賴(BL-1396):有四個 Esc 重判的弄壞只在這個組合會紅 —— 19 不靠那一次重判,Radix dismissable-layer 1.3 起也不靠。
 * 只由 `--part=react18-locked` 跑:樹 = 鎖檔的 node_modules 只把 react / react-dom 換成 18(取自同一趟造出、驗過簽章的範圍樹),不另加鎖檔相依。
 */
export const REACT18_LOCKED_RUNS = [
  { gate: 'overlay-nested-dismiss-invariant.mjs', args: ['--selftest', '--react18-locked', '--lanes=2'] },
  { gate: 'escape-and-focus-contract-invariant.mjs', args: ['--selftest', '--react18-locked', '--lanes=4'] },
]
/** 鎖檔依賴的樹:原始碼與 `rangeRoot` 相同;node_modules 是本 repo 鎖檔裝的那一份,只換掉 react / react-dom(含它自己的 scheduler) */
export function makeLockedReact18Root(rangeRoot, out) {
  // 路徑寫到真的複製的那一層(同下面造範圍樹那一段):寫成整個資料夾,依改動選 job 會把規則說明與變更帳本也當成這支讀的
  for (const entry of ['packages/design-system/src', 'packages/design-system/tsconfig.json', 'src/globals.css', '.storybook/storybook.css', 'tsconfig.app.json', 'package.json']) cpSync(join(rangeRoot, entry), join(out, entry), { recursive: true })
  cpSync(join(REPO_ROOT, 'node_modules'), join(out, 'node_modules'), { recursive: true, verbatimSymlinks: true, filter: (p) => !['react', 'react-dom'].some((name) => p === join(REPO_ROOT, 'node_modules', name)) && !p.includes('.local-browsers') })
  for (const name of ['react', 'react-dom']) cpSync(join(rangeRoot, 'node_modules', name), join(out, 'node_modules', name), { recursive: true })
  cpSync(join(rangeRoot, 'node_modules', 'scheduler'), join(out, 'node_modules', 'react-dom', 'node_modules', 'scheduler'), { recursive: true })
}

/** `--part` 收的名字;CI 一格一個(ci.yml verify-browser-range-latest) */
export const LANE_PARTS = ['normal', 'strict-1', 'strict-2']
/** 各份合起來要剛好 = 整條 lane(每一趟剛好一次)、每一份都不空 */
const partProblems = (parts) => {
  const names = (runs) => runs.map((r) => [r.gate, ...r.args].join(' ')).sort()
  return [
    ...(parts.some((runs) => !runs?.length) ? ['--part 有一份是空的'] : []),
    ...(JSON.stringify(names(parts.flatMap((runs) => runs ?? []))) === JSON.stringify(names(laneRuns())) ? [] : [`--part=${LANE_PARTS.join('、')} 合起來要剛好 = 整條 lane(每一趟剛好一次)`]),
  ]
}

/** 只借共用常數、讀參數的(shardFromArgs)、不打包原始碼的 import 名字:依賴換版本也不影響這支閘,不用歸類(以前逐支補理由,2026-12-07 起同一種紅出現三次) */
const HARNESS_CONSTANTS = new Set(['WAIT_CAP_MS', 'shardFromArgs'])
/** 這份原始碼有沒有用到 ds-source-harness 打包 / 掛載原始碼的部分(整包 import、認不出寫法都算有) */
export function bundlesDsSource(source) {
  return [...source.matchAll(/^(?:import|export)\s+(\{[^{}]*\}|[^\n{}]+)\s+from '(?:\.\/|(?:\.\.\/)+)lib\/ds-source-harness\.mjs'/gm)].some(([, what]) => {
    const names = /^\{([^{}]*)\}$/.exec(what.trim())?.[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean)
    return !names?.length || names.some((n) => !HARNESS_CONSTANTS.has(n))
  })
}

/** lane 歸類的問題(空陣列 = 齊全) */
// 閘住 scripts/ 哪個子資料夾都行(身分 = 檔名;scripts/lib/script-placement.mjs 的 scriptPathsByName)
export function laneClassificationProblems(byName = scriptPathsByName(REPO_ROOT), lane = RANGE_LATEST_LANE) {
  const problems = []
  for (const { gate, args, strict, shards, strictShards } of lane) {
    if (args.some((a) => a.startsWith('--shard'))) problems.push(`${gate} 的片號手寫在 args:改寫 shards: n,由 splitRuns 展開`)
    if (shards !== undefined && !(Number.isInteger(shards) && shards >= 2)) problems.push(`${gate} 的 shards 要是 2 以上的整數,實得 ${JSON.stringify(shards)}`)
    if (strictShards !== undefined && !(Number.isInteger(strictShards) && strictShards >= 2 && strict === true && shards === undefined)) problems.push(`${gate} 的 strictShards 要是 2 以上的整數,只給 strict: true、又沒寫 shards 的,實得 ${JSON.stringify(strictShards)}`)
    if (strict !== true && !(typeof strict === 'string' && strict.trim())) problems.push(`${gate} 沒寫 strict:要不要在使用端開發模式(--react19-strict)再跑一趟 —— true 或一句不用的理由`)
  }
  const harnessUsers = [...byName].filter(([f]) => f.endsWith('.mjs'))
    .filter(([, rel]) => bundlesDsSource(readFileSync(join(REPO_ROOT, rel), 'utf8')))
    .map(([f]) => f)
  if (!harnessUsers.length) problems.push('scripts/ 裡找不到任何 import ./lib/ds-source-harness.mjs 的檔 —— 掃描本身壞了')
  const inLane = new Set(lane.map((g) => g.gate))
  for (const f of harnessUsers) {
    if (!inLane.has(f) && !(f in NOT_IN_LANE)) problems.push(`${f} 用到 ds-source-harness、卻不在 RANGE_LATEST_LANE 也不在 NOT_IN_LANE(新閘要歸類)`)
  }
  for (const gate of inLane) {
    const p = byName.has(gate) ? join(REPO_ROOT, byName.get(gate)) : join(REPO_ROOT, 'scripts', gate)
    if (!existsSync(p)) { problems.push(`${gate} 在 RANGE_LATEST_LANE 裡、檔案不存在`); continue }
    // runSourceRows(lib/ds-source-rows.mjs)替呼叫端認 --root
    if (!/\b(?:resolveSourceRoot|runSourceRows)\(/.test(readFileSync(p, 'utf8'))) problems.push(`${gate} 不認 --root(沒呼叫 resolveSourceRoot / runSourceRows):在這棵樹上跑等於量本 repo 的鎖檔版本`)
  }
  for (const f of Object.keys(NOT_IN_LANE)) if (inLane.has(f)) problems.push(`${f} 同時在 lane 與 NOT_IN_LANE`)
  problems.push(...shardProblems(laneRuns(null, lane), lane))
  return problems
}

/** 範圍下緣不跟鎖檔走的依賴(理由必填) */
export const RANGE_FLOOR_EXEMPT = {
  'react-is': '要跟消費端自己選的 React 主版走(recharts 用它認元素),兩個主版都要裝得到',
}
/** DS 依賴的範圍下緣 ≠ 鎖檔版本的問題(空陣列 = 每一個都相等);只收 `^x.y.z` 與精確釘版兩種寫法,別的寫法不猜 */
export function rangeFloorProblems(dependencies, lockPackages, exempt = RANGE_FLOOR_EXEMPT) {
  const problems = []
  for (const [name, range] of Object.entries(dependencies)) {
    if (name in exempt) continue
    const locked = (lockPackages[`packages/design-system/node_modules/${name}`] ?? lockPackages[`node_modules/${name}`])?.version
    const floor = /^\^?(\d+\.\d+\.\d+)$/.exec(range)?.[1]
    if (!locked) problems.push(`${name}:鎖檔裡找不到`)
    else if (!floor) problems.push(`${name}:範圍「${range}」不是 ^x.y.z 或精確版本,讀不出下緣`)
    else if (floor !== locked) problems.push(`${name}:範圍 ${range} 的下緣不是鎖檔版本 ${locked} —— 消費端可能裝到 CI 沒跑過的 ${floor};把 packages/design-system/package.json 改成 ^${locked}`)
  }
  for (const name of Object.keys(exempt)) if (!(name in dependencies)) problems.push(`${name} 在 RANGE_FLOOR_EXEMPT 裡、DS 已經不依賴它`)
  return problems
}
const readJson = (path) => JSON.parse(readFileSync(join(REPO_ROOT, path), 'utf8'))
const repoRangeFloorProblems = () => rangeFloorProblems(readJson('packages/design-system/package.json').dependencies, readJson('package-lock.json').packages)

/** 產品範本的鎖檔可以跟根目錄鎖檔不同版的依賴(理由必填) */
export const TEMPLATE_LOCK_EXEMPT = {
  react: 'peer 範圍收 18 與 19;DS 自己的 CI 與產品範本裝 19,18 由 verify-browser-range-latest 的 react18 那一格抽驗',
  'react-dom': '同 react',
}
const lockedVersion = (packages, name) => (packages[`packages/design-system/node_modules/${name}`]
  ?? packages[`node_modules/@qijenchen/design-system/node_modules/${name}`] ?? packages[`node_modules/${name}`])?.version
/**
 * 產品裡 DS 實際解析到的版本。出貨的鎖檔拿掉了內部套件那幾層,安裝時 npm 才補:範本根那一筆是範本自己宣告的(例:typescript)而版本跟 DS 的
 * 精確釘版不同,npm 就在 DS 底下另裝釘的那一版。其他情形(範圍寫法、範本沒宣告、鎖檔裡有 DS 自己那層、整個找不到)都照鎖檔 ——
 * 範本沒宣告的那一筆只為 DS 而在,停在舊版 = 範本鎖檔沒重解。
 */
const templateResolvedVersion = (packages, name, range) => {
  const locked = lockedVersion(packages, name)
  const own = packages[`packages/design-system/node_modules/${name}`] ?? packages[`node_modules/@qijenchen/design-system/node_modules/${name}`]
  const declared = ['', 'apps/template'].some((at) => packages[at]?.dependencies?.[name] || packages[at]?.devDependencies?.[name])
  return locked && !own && declared && /^\d+\.\d+\.\d+$/.test(range) ? range : locked
}
/** DS 直接依賴在兩邊版本不同的問題(空陣列 = 每一個都相等);任一邊找不到也算問題 */
export function templateLockProblems(dependencies, lockPackages, templatePackages, exempt = TEMPLATE_LOCK_EXEMPT) {
  const problems = []
  for (const name of Object.keys(dependencies)) {
    if (name in exempt) continue
    const ours = lockedVersion(lockPackages, name)
    const theirs = templateResolvedVersion(templatePackages, name, dependencies[name])
    if (!ours || !theirs) problems.push(`${name}:${ours ? '產品範本的鎖檔' : 'package-lock.json'}裡找不到`)
    else if (ours !== theirs) problems.push(`${name}:package-lock.json 是 ${ours}、產品範本的鎖檔是 ${theirs}`)
  }
  for (const name of Object.keys(exempt)) if (!(name in dependencies)) problems.push(`${name} 在 TEMPLATE_LOCK_EXEMPT 裡、DS 已經不依賴它`)
  return problems
}
const repoTemplateLockProblems = () => {
  const ds = readJson('packages/design-system/package.json')
  return templateLockProblems({ ...ds.dependencies, ...ds.peerDependencies }, readJson('package-lock.json').packages, readJson('scripts/data/product-template-dependency-lock.json').lock.packages)
}

/**
 * `npm audit signatures` 失敗的分類與唯一一種重試(BL-344,2026-12-08)。
 * 可以重試的只有「拿不到金鑰」這一類(儀器取不到資料,不是套件簽章壞了),兩種形狀:
 *   (1) EMISSINGSIGNATUREKEY(「<套件> has attestations but no corresponding public key(s) can be found」):0.1.0-beta.161 第 23 輪
 *       check run 146665980740 的 @radix-ui/react-separator@1.2.2;同版本前一輪綠、本機 npm 11.9.0 / 11.19.0 驗過 8 個套件全過;最近 62 次這個 job 只出現這 1 次。
 *   (2) 取金鑰時的網路錯:TUF_REFRESH_METADATA_ERROR / TUF_DOWNLOAD_TARGET_ERROR,或網路錯(ECONNRESET / ETIMEDOUT / EAI_AGAIN / socket hang up / 5xx …)
 *       而且輸出指得出是取金鑰的網址(registry 的 /-/npm/v1/keys 或 Sigstore TUF 的 tuf-repo-cdn.sigstore.dev)。取套件資料 / 證明時的網路錯不在這一類,照紅。
 * 取金鑰的路徑(2026-12-08 讀 npm 11.9.0 原始碼查證:lib/utils/verify-signatures.js setKeys、@sigstore/tuf dist/index.js / target.js、pacote lib/registry.js):
 *   每次執行先 initTUF → client.refresh()(線上更新 TUF 中繼資料,forceCache 預設 false;快取在 npm cache 的 _tuf),再取 target `registry.npmjs.org/keys.json`;
 *   只有 TUF_FIND_TARGET_ERROR 才退回 registry 的 /-/npm/v1/keys(走 npm-registry-fetch 的 HTTP 快取),其他 TUF 錯與 keys API 的網路錯一律丟出、整次失敗。
 *   金鑰清單是空的(退回的 keys API 回 400 / 404)或沒有證明用的 keyid → pacote 對有證明的套件丟 EMISSINGSIGNATUREKEY。
 *   重試加 --prefer-online:TUF 本來每次都線上更新,這個旗標只影響退回的 keys API 與套件資料 / 證明的 HTTP 快取 —— 不採用快取裡可能過期的回應;判準不變。
 * 重試:同一棵樹,隔 5 秒、再隔 60 秒各一次;仍要每個簽章與證明都對得上。原本只隔 5 秒試一次:2026-12-25 job 160315047405 的 @radix-ui/react-arrow@1.1.22
 *   (上架約半小時)8 秒內兩次都拿不到,本機幾分鐘後同一版連驗三次都過。還是拿不到就印 INSTRUMENT-FAIL、照樣紅,由 ci-instrument-rerun.yml 換一台重跑一次。
 *   簽章 / 證明對不上(invalid / missing registry signature、invalid attestation、
 * EINTEGRITYSIGNATURE、EATTESTATIONVERIFY、EEXPIREDSIGNATUREKEY)與其他錯一律照紅、不重試;重試後仍紅照紅。
 * 訊息分「拿不到金鑰(儀器失效)」「簽章 / 證明對不上(真紅)」「其他錯誤」三種。兩面對照組在 --selftest(verify-static 每個 PR 跑)。
 */
const MISSING_KEY = /\bEMISSINGSIGNATUREKEY\b/
const KEY_FETCH_TUF = /\bTUF_(?:REFRESH_METADATA|DOWNLOAD_TARGET)_ERROR\b/
const NETWORK_ERROR = /\b(?:ECONNRESET|ETIMEDOUT|ESOCKETTIMEDOUT|EAI_AGAIN|ENOTFOUND|ECONNREFUSED|EPIPE|E50[0234])\b|socket hang up|request to \S+ failed/
const KEY_ENDPOINT = /\/-\/npm\/v1\/keys\b|tuf-repo-cdn\.sigstore\.dev/
const SIGNATURE_VERDICT = /\b(?:invalid|missing) registry signatures?\b|\binvalid attestations?\b|\b(?:EINTEGRITYSIGNATURE|EATTESTATIONVERIFY|EEXPIREDSIGNATUREKEY)\b/
/** 'missing-key'(拿不到金鑰,可重試)/ 'signature'(簽章 / 證明對不上)/ 'other'(其他錯誤)。簽章判定優先:同一份輸出兩者都有就照真紅。 */
export function classifyAuditSignaturesFailure(output = '') {
  if (SIGNATURE_VERDICT.test(output)) return 'signature'
  if (MISSING_KEY.test(output)) return 'missing-key'
  if (KEY_FETCH_TUF.test(output) || (NETWORK_ERROR.test(output) && KEY_ENDPOINT.test(output))) return 'missing-key'
  return 'other'
}
const FAILURE_MESSAGE = {
  'missing-key': (status, again) => `✗ ${INSTRUMENT_FAIL_MARKER} npm audit signatures ${again ? '重試後仍' : ''}拿不到驗證用的金鑰(EMISSINGSIGNATUREKEY 或取金鑰網路錯;結束碼 ${status})—— 儀器失效,紅,不放行`,
  signature: (status) => `✗ npm audit signatures 簽章 / 證明對不上(結束碼 ${status})—— 真紅,不重試`,
  other: (status) => `✗ npm audit signatures 失敗(結束碼 ${status}):不是簽章判定、也不是取金鑰 —— 照紅、不重試(看上面 npm 的錯誤碼)`,
}
/** 第 n 次拿不到金鑰之後隔幾秒再試;用完 = 紅 */
const RETRY_WAIT_SECONDS = [5, 60]
export function auditSignaturesWithRetry(run, { wait = () => {} } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    const { status, output } = run({ attempt })
    if (status === 0) {
      return attempt === 1
        ? { ok: true, attempts: 1, kind: null, message: null }
        : { ok: true, attempts: attempt, kind: 'missing-key', message: `⚠ npm audit signatures 前 ${attempt - 1} 次拿不到驗證用的金鑰(EMISSINGSIGNATUREKEY 或取金鑰網路錯,儀器當下取不到資料);以 --prefer-online 重試,全部簽章與證明驗過` }
    }
    const kind = classifyAuditSignaturesFailure(output ?? '')
    const seconds = RETRY_WAIT_SECONDS[attempt - 1]
    if (kind !== 'missing-key' || seconds === undefined) return { ok: false, attempts: attempt, kind, message: FAILURE_MESSAGE[kind](status, attempt > 1) }
    wait(seconds)
  }
}

/**
 * `npm audit`(弱點)的重試(2026-12-30:服務回 503 直接紅)。只有「弱點服務沒回答」重試:npm 自己說 audit endpoint 出錯,
 * 而且那一行的原因是 502 / 503 / 504、逾時或連線斷(判定 = governance-dependency-bootstrap.mjs 的 isTransientAdvisoryEndpointFailure,不另寫一份)。
 * 只看 stderr 的 `npm warn audit` 那一行:弱點報告印在 stdout,標題裡有「503」不算。拿到答案(有弱點、401、別的錯)一律照判、不重試。
 * 最多 RETRY_WAIT_SECONDS.length + 1 = 3 次;都不通就印沒量到、照樣紅。npm 11.9.0 的實際輸出(假服務量的)當夾具,在 --selftest。
 */
export function advisoryServiceUnanswered({ status, stderr = '' }) {
  if (status === 0 || !/^npm error audit endpoint returned an error$/m.test(stderr)) return false
  const reason = stderr.split('\n').filter((line) => /^npm warn audit /.test(line)).join('\n')
  return isTransientAdvisoryEndpointFailure({ message: `npm audit advisory endpoint failed:${reason}` })
}
export function auditVulnerabilitiesWithRetry(run, { wait = () => {}, unanswered = advisoryServiceUnanswered } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    const result = run({ attempt })
    if (result.status === 0) return { ok: true, attempts: attempt, message: attempt === 1 ? null : `⚠ npm audit(弱點)前 ${attempt - 1} 次服務沒有回答;第 ${attempt} 次拿到答案、通過` }
    if (!unanswered(result)) return { ok: false, attempts: attempt, message: `✗ npm audit(弱點) 失敗(結束碼 ${result.status})` }
    const seconds = RETRY_WAIT_SECONDS[attempt - 1]
    if (seconds === undefined) return { ok: false, attempts: attempt, message: `✗ ${INSTRUMENT_FAIL_MARKER} npm audit(弱點)問了 ${attempt} 次,服務都沒有回答(結束碼 ${result.status})—— 沒量到,紅,不放行` }
    wait(seconds)
  }
}
/** --selftest:弱點查詢重試的兩面對照。回失敗清單。 */
export function auditVulnerabilitiesSelftest() {
  const endpoint = (reason) => ({ status: 1, stderr: `npm warn audit ${reason}\nnpm error audit endpoint returned an error\n` })
  const url = 'https://registry.npmjs.org/-/npm/v1/security/advisories/bulk'
  const down = endpoint(`503 Service Unavailable - POST ${url}`)
  const found = { status: 1, stdout: 'left  *\nSeverity: high\n503 Service Unavailable bug - https://github.com/advisories/GHSA-x\n\n1 high severity vulnerability\n', stderr: '' }
  const refused = endpoint(`401 Unauthorized - POST ${url}`)
  const good = { status: 0, stderr: '' }
  // [名稱, 各次的結果, 過不過, 問幾次, 最後那句帶不帶沒量到標記]
  const cases = [
    ['一次就過', [good], true, 1, false],
    ['503 一次、再問就過', [down, good], true, 2, false],
    ['502、逾時、再問就過', [endpoint(`502 Bad Gateway - POST ${url}`), endpoint(`network timeout at: ${url}`), good], true, 3, false],
    ['504 之後拿到「有弱點」→ 照判', [endpoint(`504 Gateway Timeout - POST ${url}`), found], false, 2, false],
    ['三次都 503 → 沒量到、照樣紅', [down, down, down], false, 3, true],
    ['有弱點(標題裡有 503)→ 照判、不重試', [found, good], false, 1, false],
    ['401 → 照判、不重試', [refused, good], false, 1, false],
  ]
  const judge = (options) => cases.flatMap(([label, results, ok, attempts, marked]) => {
    const waits = []
    const got = auditVulnerabilitiesWithRetry(({ attempt }) => results[attempt - 1] ?? results.at(-1), { ...options, wait: (seconds) => waits.push(seconds) })
    const same = got.ok === ok && got.attempts === attempts && (got.message ?? '').includes(INSTRUMENT_FAIL_MARKER) === marked && waits.length === attempts - 1 && waits.every((s, i) => i === 0 || s > waits[i - 1])
    return same ? [] : [`${label}:得 ${JSON.stringify({ ...got, waits })}`]
  })
  const problems = judge({})
  // 對照:修前(從不重試)與「什麼錯都重試」都要被這張表抓到
  if (judge({ unanswered: () => false }).length === 0) problems.push('對照組:從不重試也過了這張表')
  if (!judge({ unanswered: () => true }).some((p) => p.startsWith('有弱點'))) problems.push('對照組:什麼錯都重試時,「有弱點」那一列要紅')
  return problems
}

/** 一趟趟跑完之後怎麼講:每一趟紅的都只是沒量到才帶標記;有一趟是真的紅就不帶(帶了會被 ci-instrument-rerun 整格重跑、把產品紅放過) */
export function laneFailureSummary(failed, total) {
  const names = failed.map((r) => r.label).join(' / ')
  const unmeasured = failed.filter((r) => onlyNotMeasured(r.text))
  if (unmeasured.length === failed.length) return `✗ ${INSTRUMENT_FAIL_MARKER} 範圍內最新依賴:${failed.length} / ${total} 趟沒量到(${names})—— 不是產品裁決,也不算通過`
  return `✗ 範圍內最新依賴:${failed.length} / ${total} 趟不過(${names})—— ${unmeasured.length ? `其中 ${unmeasured.length} 趟是沒量到,其餘` : ''}消費端照範圍裝到的版本上 DS 的行為不符規格`
}
/** 跑完一趟就印的那一行;只是沒量到的那一趟,拿帶標記的那一行當裁決行 */
export function laneLine({ label, code, secs, text }) {
  const verdicts = text.split('\n').filter((l) => /^(✓|✗|✅|❌)/.test(l.trim()))
  const verdict = (onlyNotMeasured(text) ? `${INSTRUMENT_FAIL_MARKER} ${verdicts.pop()?.trim() ?? ''}` : verdicts.pop()?.trim()) || '(沒有裁決行)'
  return `  ${code === 0 ? '✓' : '✗'} ${label}(${secs} 秒,結束碼 ${code})${code === 0 ? '' : `:${verdict.slice(0, 200)}`}`
}

/** --selftest:範圍下緣的兩面對照。回失敗清單。 */
export function rangeFloorSelftest() {
  const lock = { 'node_modules/a': { version: '1.4.0' }, 'node_modules/b': { version: '2.0.1' }, 'packages/design-system/node_modules/b': { version: '3.0.0' }, 'node_modules/is': { version: '19.0.0' } }
  const exempt = { is: '理由' }
  const cases = [
    ['下緣 = 鎖檔(DS 自己那層優先)→ 綠', { a: '^1.4.0', b: '3.0.0', is: '^18.0.0 || ^19.0.0' }, 0],
    ['鎖檔往前推、宣告沒跟 → 紅', { a: '^1.1.0', b: '^3.0.0', is: '*' }, 1],
    ['讀不出下緣的寫法 → 紅(不猜)', { a: '>=1.4.0', b: '^3.0.0', is: '*' }, 1],
    ['鎖檔裡沒有 → 紅', { a: '^1.4.0', c: '^1.0.0', is: '*' }, 1],
    ['豁免的已不依賴 → 紅', { a: '^1.4.0' }, 1],
  ]
  return cases.flatMap(([label, dependencies, want]) => {
    const got = rangeFloorProblems(dependencies, lock, exempt)
    return got.length === want ? [] : [`${label}:得 ${got.length} 個問題、要 ${want}(${got.join(';')})`]
  })
}

/** --selftest:兩邊鎖檔同一版的兩面對照。回失敗清單。 */
export function templateLockSelftest() {
  const names = { a: '^1.0.0', is: '^19.0.0', react: '*' }
  const exempt = { react: '理由' }
  const lock = (a, more = {}) => ({ 'node_modules/a': { version: a }, 'node_modules/is': { version: '17.0.2' }, 'packages/design-system/node_modules/is': { version: '19.0.0' }, 'node_modules/react': { version: '18.0.0' }, ...more })
  const template = (a, more = {}) => ({ 'node_modules/a': { version: a }, 'node_modules/is': { version: '19.0.0' }, 'node_modules/react': { version: '19.0.0' }, ...more })
  const missing = template('1.4.0'); delete missing['node_modules/a']
  const cases = [
    ['兩邊同一版(DS 自己那層優先、react 豁免)→ 綠', names, lock('1.4.0'), template('1.4.0'), 0],
    ['只推根目錄鎖檔 → 紅', names, lock('1.5.0'), template('1.4.0'), 1],
    ['只推產品範本的鎖檔 → 紅', names, lock('1.4.0'), template('1.5.0'), 1],
    ['產品範本的鎖檔缺一個 → 紅', names, lock('1.4.0'), missing, 1],
    ['精確釘版、範本根是別版(npm 另裝釘的那版在 DS 底下)→ 綠', { a: '1.5.0', react: '*' }, lock('1.5.0'), template('1.4.0', { '': { devDependencies: { a: '^1.0.0' } } }), 0],
    ['精確釘版、根目錄鎖檔沒跟上 → 紅', { a: '1.5.0', react: '*' }, lock('1.4.0'), template('1.4.0', { 'apps/template': { dependencies: { a: '^1.0.0' } } }), 1],
    ['精確釘版、範本自己沒宣告、範本鎖檔停在舊版 → 紅', { a: '1.5.0', react: '*' }, lock('1.5.0'), template('1.4.0'), 1],
    ['精確釘版、範本鎖檔裡 DS 底下是舊版 → 紅', { a: '1.5.0', react: '*' }, lock('1.5.0'), template('1.5.0', { 'node_modules/@qijenchen/design-system/node_modules/a': { version: '1.4.0' } }), 1],
    ['精確釘版、範本鎖檔整個沒有 → 紅', { a: '1.4.0', react: '*' }, lock('1.4.0'), missing, 1],
    ['範圍寫法、範本根是舊版 → 紅', { a: '^1.5.0', react: '*' }, lock('1.5.0'), template('1.4.0'), 1],
    ['豁免的已不依賴 → 紅', { a: '^1.0.0' }, lock('1.4.0'), template('1.4.0'), 1],
  ]
  return cases.flatMap(([label, dependencies, ours, theirs, want]) => {
    const got = templateLockProblems(dependencies, ours, theirs, exempt)
    return got.length === want ? [] : [`${label}:得 ${got.length} 個問題、要 ${want}(${got.join(';')})`]
  })
}

/** --selftest:重試分類的兩面對照(不連網;run 是注入的假 npm,輸出照 npm 11.9.0 原始碼的字樣)。回失敗清單。 */
export function auditSignaturesSelftest() {
  const MISSING = 'npm error code EMISSINGSIGNATUREKEY\nnpm error @radix-ui/react-separator@1.2.2 has attestations but no corresponding public key(s) can be found'
  const KEYS_API_NET = 'npm warn audit Fetching verification keys using TUF failed.  Fetching directly from https://registry.npmjs.org/.\nnpm error code ECONNRESET\nnpm error network request to https://registry.npmjs.org/-/npm/v1/keys failed, reason: socket hang up'
  const TUF_NET = 'npm error code TUF_REFRESH_METADATA_ERROR\nnpm error error refreshing TUF metadata'
  const MISMATCH = 'audited 8 packages in 1s\n\n1 package has an invalid registry signature:\n\n@radix-ui/react-separator@1.2.2 (https://registry.npmjs.org/)\n\nSomeone might have tampered with this package since it was published on the registry!'
  const PACKUMENT_NET = 'npm error code ECONNRESET\nnpm error network request to https://registry.npmjs.org/@radix-ui%2freact-separator failed, reason: socket hang up'
  const seq = (...results) => { const calls = []; return { calls, run: ({ attempt }) => { calls.push(attempt); return results[attempt - 1] ?? { status: 0, output: '' } } } }  // 多叫一次 = 回綠(弄壞的重試寫法會因此被放行、被下面逐格指名)
  const cases = [
    ['第一次就綠 → 綠、不重試', [{ status: 0, output: '' }], { ok: true, attempts: 1 }],
    ['拿不到公鑰 → 重試一次後綠', [{ status: 1, output: MISSING }, { status: 0, output: '' }], { ok: true, attempts: 2, kind: 'missing-key' }],
    ['取金鑰網路錯(keys API socket hang up)→ 重試一次後綠', [{ status: 1, output: KEYS_API_NET }, { status: 0, output: '' }], { ok: true, attempts: 2, kind: 'missing-key' }],
    ['取金鑰網路錯(TUF 中繼資料更新失敗)→ 重試一次後綠', [{ status: 1, output: TUF_NET }, { status: 0, output: '' }], { ok: true, attempts: 2, kind: 'missing-key' }],
    ['簽章不符 → 照紅(真紅)、不重試', [{ status: 1, output: MISMATCH }], { ok: false, attempts: 1, kind: 'signature' }],
    ['拿不到公鑰兩次、第三次綠 → 綠', [{ status: 1, output: MISSING }, { status: 1, output: MISSING }, { status: 0, output: '' }], { ok: true, attempts: 3, kind: 'missing-key' }],
    ['拿不到公鑰三次 → 紅(儀器失效)', [{ status: 1, output: MISSING }, { status: 1, output: MISSING }, { status: 1, output: MISSING }], { ok: false, attempts: 3, kind: 'missing-key' }],
    ['取金鑰網路錯三次 → 紅(儀器失效)', [{ status: 1, output: KEYS_API_NET }, { status: 1, output: KEYS_API_NET }, { status: 1, output: KEYS_API_NET }], { ok: false, attempts: 3, kind: 'missing-key' }],
    ['拿不到公鑰、重試變簽章不符 → 紅(真紅)', [{ status: 1, output: MISSING }, { status: 1, output: MISMATCH }], { ok: false, attempts: 2, kind: 'signature' }],
    ['簽章不符又帶網路字樣 → 照真紅、不重試(簽章判定優先)', [{ status: 1, output: `${MISMATCH}\n${KEYS_API_NET}` }], { ok: false, attempts: 1, kind: 'signature' }],
    ['取套件資料的網路錯(不是取金鑰)→ 其他錯誤、照紅不重試', [{ status: 1, output: PACKUMENT_NET }], { ok: false, attempts: 1, kind: 'other' }],
  ]
  const problems = []
  for (const [label, results, want] of cases) {
    const fake = seq(...results)
    const waited = []
    const got = auditSignaturesWithRetry(fake.run, { wait: (seconds) => { waited.push(seconds) } })
    for (const [key, value] of Object.entries(want)) if (got[key] !== value) problems.push(`${label}:${key} 得 ${got[key]}、要 ${value}`)
    if (fake.calls.length !== got.attempts) problems.push(`${label}:實際呼叫 ${fake.calls.length} 次、回報 ${got.attempts} 次`)
    if (waited.join() !== RETRY_WAIT_SECONDS.slice(0, got.attempts - 1).join()) problems.push(`${label}:重試前等待 ${waited.join('、') || '沒有'} 秒`)
    // 換一台重跑只認這個標記:拿不到金鑰一定要有,簽章不符與其他錯一定不能有
    if (!got.ok && (got.message ?? '').includes(INSTRUMENT_FAIL_MARKER) !== (got.kind === 'missing-key')) problems.push(`${label}:${INSTRUMENT_FAIL_MARKER} 標記跟分類對不上(${got.message})`)
    if (!got.ok && !/儀器失效|真紅|其他錯誤|不是簽章判定/.test(got.message ?? '')) problems.push(`${label}:紅的訊息沒分類(${got.message})`)
  }
  // 對照組:「什麼錯都重試」的寫法會把第二次碰巧過的簽章不符放行 —— 證明上面那格「簽章不符不重試」量得出差別
  const naive = (run) => { const a = run({ attempt: 1 }); return a.status === 0 ? { ok: true } : { ok: run({ attempt: 2 }).status === 0 } }
  if (!naive(seq({ status: 1, output: MISMATCH }, { status: 0, output: '' }).run).ok) problems.push('對照組失效:什麼錯都重試的寫法竟然沒放行簽章不符')
  if (auditSignaturesWithRetry(seq({ status: 1, output: MISMATCH }, { status: 0, output: '' }).run).ok) problems.push('簽章不符第二次碰巧過也不得放行')
  return problems
}

/** 「要不要歸類」的判定表:只借常數不用,打包原始碼、整包 import 都要 */
function bundlesSelftest() {
  const from = "from '../../lib/ds-source-harness.mjs'"
  return [
    [`import { WAIT_CAP_MS } ${from} // 同值只留一份`, false],
    [`import { WAIT_CAP_MS, shardFromArgs } ${from}`, false],
    [`import { WAIT_CAP_MS, bundleDsHarness } ${from}`, true],
    [`import {\n  InstrumentError,\n  replaceOnce,\n} ${from}`, true],
    [`import * as harness ${from}`, true],
    [`import { readFileSync } from 'node:fs'\nimport { WAIT_CAP_MS } ${from}`, false],
    [`import { WAIT_CAP_MS } ${from}\nimport {\n  a,\n} from './x.mjs'\nexport { mountHarness } ${from}`, true],
    [`import { WAIT_CAP_MS } from '../../lib/other.mjs'`, false],
  ].filter(([source, want]) => bundlesDsSource(source) !== want).map(([source, want]) => `${JSON.stringify(source)} 應判${want ? '要' : '不用'}歸類`)
}

/** `strict` 那一格的兩面:現在的表過;拿掉其中一支的 `strict` → 剛好指名那一支。另驗那一趟帶的參數 */
function strictColumnSelftest() {
  const now = laneClassificationProblems().filter((p) => p.includes('strict'))
  const dropped = laneClassificationProblems(undefined, RANGE_LATEST_LANE.map((g, i) => (i === 0 ? { gate: g.gate, args: g.args } : g))).filter((p) => p.includes('strict'))
  const strictCase = strictRuns([
    { gate: 'a', args: ['--source'], strict: true }, { gate: 'b', args: ['--selftest', '--version-dependent'], strict: true }, { gate: 'c', args: ['--source'], strict: '理由' },
  ]).map((r) => r.args)
  return [
    ...(now.length ? [`現在的表就有沒寫 strict 的:${now.join(' / ')}`] : []),
    ...(JSON.stringify(strictCase) === JSON.stringify([['--source', '--react19-strict'], ['--react19-strict']]) ? [] : [`使用端開發模式那一趟要帶選段參數、不帶對照組參數、跳過沒標 true 的,得 ${JSON.stringify(strictCase)}`]),
    ...partProblems(LANE_PARTS.map((p) => laneRuns(p))),
    ...(partProblems(LANE_PARTS.slice(0, -1).map((p) => laneRuns(p))).length ? [] : ['少一份應該紅']),
    // 長的提前只換順序:每一趟都還在,而且真的排在表單驗證後面;開發模式兩格的順序不動
    ...['normal', 'react18'].flatMap((part) => {
      const runs = laneRuns(part), names = runs.map((r) => [r.gate, ...r.args].join(' ')).sort(), at = runs.findLastIndex((r) => r.gate === START_EARLIER.after)
      const whole = (part === 'normal' ? splitRuns(RANGE_LATEST_LANE) : react18Runs()).map((r) => [r.gate, ...r.args].join(' ')).sort()
      return JSON.stringify(names) === JSON.stringify(whole) && at >= 0 && START_EARLIER.gates.every((gate, i) => runs[at + 1 + i]?.gate === gate) ? [] : [`--part=${part}:長的要緊接在 ${START_EARLIER.after} 後面,而且每一趟都還在`]
    }),
    ...(laneRuns('strict') === null ? [] : ['--part=strict 已經分成兩份,舊名字要認不得(回 null),不得只跑其中一份']),
    ...(laneRuns('strcit') === null ? [] : ['--part 寫錯要認得出來(回 null),不得默默跑全部']),
    ...(dropped.length === 1 && dropped[0].startsWith(RANGE_LATEST_LANE[0].gate) ? [] : [`拿掉 ${RANGE_LATEST_LANE[0].gate} 的 strict 應該剛好紅那一支,得 ${JSON.stringify(dropped)}`]),
  ]
}

/** 拆成幾趟的兩面:現在的表剛好湊滿;少一片、重複一片都紅。分列的那一支(ds-source-rows.mjs sourceRowShards)每一列剛好在一片裡,寫了不存在的列要丟錯 */
function shardSelftest() {
  const runs = laneRuns(), split = runs.filter((r) => r.args.some((a) => a.startsWith('--shard=')))
  const rows = Array.from({ length: 23 }, (_, i) => ({ id: `r${i}` })), secs = { r0: 40, r7: 9, r22: 5 }
  const bad = [2, 3, 5].filter((n) => {
    const placed = sourceRowShards(rows, n, secs, [30]), seen = Array.from({ length: n }, (_, k) => rows.filter((row) => placed.get(row) === k))
    return seen.flat().length !== rows.length || new Set(seen.flat()).size !== rows.length || seen.some((part, k) => k > 0 && !part.length) // 第 0 片另外有 30 秒的事,可以一列都不分
  })
  let refused = false
  try { sourceRowShards(rows, 2, { gone: 3 }) } catch { refused = true }
  return [
    ...shardProblems(runs),
    ...(split.length ? [] : ['沒有任何一支拆片,這一段什麼都沒驗到(shards 拿掉了就連同這一段一起拿掉)']),
    ...split.filter((r) => shardProblems(runs.filter((x) => x !== r)).length !== 1).map((r) => `拿掉 ${r.gate} ${r.args.join(' ')} 應該剛好紅一條`),
    ...(split.length && shardProblems([...runs, split[0]]).length !== 1 ? ['同一片跑兩次應該紅'] : []),
    ...(laneClassificationProblems(undefined, RANGE_LATEST_LANE.map((g, i) => (i === 0 ? { ...g, args: ['--shard=0/2'] } : g))).length === 1 ? [] : ['片號手寫在 args 應該剛好紅一條']),
    ...[{ strictShards: 1 }, { strictShards: 2, strict: '理由' }, { strictShards: 2, shards: 2 }].filter((bad) => !laneClassificationProblems(undefined, [{ ...RANGE_LATEST_LANE[0], ...bad }]).some((p) => p.includes('的 strictShards 要是'))).map((bad) => `strictShards 寫成 ${JSON.stringify(bad)} 應該紅`),
    ...(splitRuns([{ gate: 'a', args: [], strictShards: 2 }]).length === 1 && splitRuns(strictRuns([{ gate: 'a', args: [], strict: true, strictShards: 2 }])).length === 2 ? [] : ['strictShards 只拆使用端開發模式那一趟']),
    ...bad.map((n) => `分列:切 ${n} 片時有列漏掉、重複,或有一片是空的`),
    ...(react18Runs().filter((r) => REACT18_SHARDS[r.gate]).map((r) => r.args.at(-1)).join() === '--shard=0/2,--shard=1/2' ? [] : ['react18 那一格拆片的那一支要剛好 0/2、1/2 各一趟(少一片 = 那一段沒人量)']),
    ...(REACT18_LOCKED_RUNS.every((r) => readFileSync(join(REPO_ROOT, scriptPathsByName(REPO_ROOT).get(r.gate)), 'utf8').includes("'--react18-locked'")) ? [] : ['react18-locked 那一格的閘要認得 --react18-locked(不認得 = 跑成整套或什麼都沒驗)']),
    ...(/part: \[[^\]]*'react18-locked'/.test(readFileSync(join(REPO_ROOT, '.github/workflows/ci.yml'), 'utf8')) ? [] : ['ci.yml 的 verify-browser-range-latest 要有 react18-locked 那一格']),
    ...(refused ? [] : ['分列:秒數寫了不存在的列應該丟錯']),
    ...(JSON.stringify(redLines(['── 原始碼 ──', '  ✓ A-row 綠', '  ✗ B-row 紅', '      實得:{"open":1}', '  ✓ C-row 綠', '      實得:不該帶上', '  ✗ D-row 紅 | 開了 2 層', ...Array(60).fill('  ✓ 後面還很長'), '✗ 1 條不符'].join('\n'))) === JSON.stringify(['  ✗ B-row 紅', '      實得:{"open":1}', '  ✗ D-row 紅 | 開了 2 層', '✗ 1 條不符']) ? [] : ['紅的那幾行要原樣挑出來,不管後面還有多長']),
    ...(measuredRows('── 原始碼 ──\n  ✓ A-row   說明') && !measuredRows('· 分片 0/3 不跑\n✓ 沒有列') ? [] : ['一列都沒量的那一片要認得出來']),
    ...(ranEmpty(0, [], '· 範例改名,提早結束') && ranEmpty(0, ['--shard=0/2'], '✓ 沒有列') && !ranEmpty(0, [], '✓ 3 格都對') && !ranEmpty(1, [], '') ? [] : ['不拆片的那幾支什麼都沒量就結束,也要認得出來']),
  ]
}

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const isMain = isDirectRun(import.meta.url)

if (isMain && process.argv.includes('--selftest')) {
  const strictProblems = strictColumnSelftest()
  if (strictProblems.length) { console.error(`✗ lane 的 strict 欄對照組失敗:\n  - ${strictProblems.join('\n  - ')}`); process.exit(1) }
  console.log('✓ lane 的 strict 欄:現在的表每支都有寫;拿掉一支 → 指名那一支')
  const shards = shardSelftest()
  if (shards.length) { console.error(`✗ 拆成幾趟的對照組失敗:\n  - ${shards.join('\n  - ')}`); process.exit(1) }
  console.log('✓ 拆成幾趟:每一片剛好一趟、每一列剛好在一片裡;少一片、重複一片、手寫片號、一片一列都沒量都紅')
  const lane = bundlesSelftest()
  if (lane.length) { console.error(`✗ 要不要歸類的對照組失敗:\n  - ${lane.join('\n  - ')}`); process.exit(1) }
  console.log('✓ 要不要歸類:只借共用常數不用;打包原始碼或整包 import 都要')
  const problems = auditSignaturesSelftest()
  if (problems.length) { console.error(`✗ npm audit signatures 重試分類的對照組失敗:\n  - ${problems.join('\n  - ')}`); process.exit(1) }
  const floor = rangeFloorSelftest()
  if (floor.length) { console.error(`✗ 範圍下緣判定的對照組失敗:\n  - ${floor.join('\n  - ')}`); process.exit(1) }
  console.log('✓ 範圍下緣:等於鎖檔才綠;鎖檔往前推沒跟、讀不出下緣、鎖檔缺、過期豁免都紅')
  const templates = templateLockSelftest()
  if (templates.length) { console.error(`✗ 兩邊鎖檔判定的對照組失敗:\n  - ${templates.join('\n  - ')}`); process.exit(1) }
  console.log('✓ 兩邊鎖檔:同一版才綠;只推任一邊、缺一個、過期豁免都紅')
  const vulnerabilities = auditVulnerabilitiesSelftest()
  if (vulnerabilities.length) { console.error(`✗ npm audit(弱點)重試的對照組失敗:\n  - ${vulnerabilities.join('\n  - ')}`); process.exit(1) }
  console.log('✓ npm audit(弱點)重試:只有服務沒回答(502 / 503 / 504 / 逾時)重試、最多 3 次;拿到答案一律照判;三次都沒回答 = 沒量到、照樣紅')
  console.log('✓ npm audit signatures 重試分類:只有拿不到金鑰(EMISSINGSIGNATUREKEY / 取金鑰網路錯)重試;簽章不符與其他錯照紅;對照組(什麼錯都重試)會放行簽章不符')
  process.exit(0)
}

if (isMain) {
  const RUN = process.argv.includes('--run')
  const checking = process.argv.includes('--check') || RUN
  const classification = checking ? laneClassificationProblems() : []
  if (classification.length) {
    console.error('✗ 範圍內最新依賴 lane 的歸類不全:')
    for (const p of classification) console.error(`  - ${p}`)
  }
  const floors = checking ? repoRangeFloorProblems() : []
  if (floors.length) {
    console.error('✗ DS 依賴的範圍下緣跟鎖檔不同:')
    for (const p of floors) console.error(`  - ${p}`)
  }
  const templates = checking ? repoTemplateLockProblems() : []
  if (templates.length) {
    console.error('✗ 產品範本的鎖檔跟 package-lock.json 不同版(推完根目錄鎖檔要跑 node scripts/tools/generate-product-template-package-lock.mjs --refresh-dependency-lock):')
    for (const p of templates) console.error(`  - ${p}`)
  }
  if (classification.length || floors.length || templates.length) process.exit(1)
  if (process.argv.includes('--check')) {
    console.log(`✓ 範圍內最新依賴 lane:${RANGE_LATEST_LANE.length} 支閘都認 --root,其餘 ${Object.keys(NOT_IN_LANE).length} 個用到 harness 的檔附理由不在 lane`)
    console.log('✓ DS 每個依賴的範圍下緣 = 鎖檔版本(消費端裝得到的最舊版就是 CI 跑的那一版)')
    console.log('✓ DS 每個直接依賴在產品範本的鎖檔與 package-lock.json 是同一版')
    process.exit(0)
  }
  const outArg = arg('out')
  if (!outArg) { console.error('✗ 要給 --out=<dir>'); process.exit(1) }
  const JOBS = Math.max(1, Number(arg('jobs') ?? 2) || 2)
  const PART = arg('part') ?? null
  const runs = laneRuns(PART)
  if (!runs) { console.error(`✗ --part=${PART} 認不得(只收 ${LANE_PARTS.join(' / ')} / react18 / react18-locked)`); process.exit(1) }
  const GATE_TIMEOUT_S = Math.max(1, Number(arg('gate-timeout') ?? 600) || 600)
  if (existsSync(resolve(process.cwd(), outArg)) && readdirSync(resolve(process.cwd(), outArg)).length) {
    console.error(`✗ ${resolve(process.cwd(), outArg)} 不是空的(怕蓋掉別的東西,請給新的目錄)`)
    process.exit(1)
  }

  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'packages/design-system/package.json'), 'utf8'))
  const pins = Object.fromEntries((arg('pin') ?? '').split(',').filter(Boolean).map((spec) => {
    const at = spec.lastIndexOf('@')
    if (at <= 0) { console.error(`✗ --pin 格式是 名稱@版本:${spec}`); process.exit(1) }
    return [spec.slice(0, at), spec.slice(at + 1)]
  }))
  if (PART === 'react18' || PART === 'react18-locked') Object.assign(pins, { ...REACT18_PINS, ...pins })
  const dependencies = { ...pkg.peerDependencies, ...pkg.dependencies, ...pins }

  // 輸出樹裡 DS 的資料夾直接建到 src 那一層(下面 cpSync 複製進既有資料夾,結果與先建上一層相同);路徑寫到 src 為止,
  // 依改動選 job 才不會把整個 DS 套件(ds-canonical 文件、變更帳本)當成這支讀的範圍(BL-340「閘的輸入縮到真的讀的」)
  mkdirSync(join(resolve(process.cwd(), outArg), 'packages/design-system/src'), { recursive: true })
  // 真實路徑:harness 的打包外掛拿 esbuild 給的真實路徑比對 DS 原始碼目錄(macOS 的 /tmp 是 /private/tmp 的連結)
  const OUT = realpathSync(resolve(process.cwd(), outArg))
  cpSync(join(REPO_ROOT, 'packages/design-system/src'), join(OUT, 'packages/design-system/src'), { recursive: true, filter: (p) => !p.split(/[\\/]/).includes('node_modules') })
  cpSync(join(REPO_ROOT, 'packages/design-system/tsconfig.json'), join(OUT, 'packages/design-system/tsconfig.json'))
  cpSync(join(REPO_ROOT, 'tsconfig.app.json'), join(OUT, 'tsconfig.app.json'))
  // 畫 story 裡的範例要連範例頁自己的樣式一起編(field-view-font-size-invariant.mjs 的「四模式」段):進入點與它 import 的這兩支在 DS 原始碼之外
  for (const file of ['.storybook/storybook.css', 'src/globals.css']) cpSync(join(REPO_ROOT, file), join(OUT, file))
  writeFileSync(join(OUT, 'package.json'), `${JSON.stringify({ name: 'ds-range-latest-root', private: true, dependencies }, null, 2)}\n`)

  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const registry = `--registry=${GOVERNANCE_DEPENDENCY_REGISTRY}`
  const sleepSeconds = (seconds) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000)
  const npmStep = (label, args) => {
    const r = spawnSync(npm, args, { cwd: OUT, stdio: 'inherit' })
    if (r.status !== 0) { console.error(`✗ ${label} 失敗(結束碼 ${r.status ?? r.error?.message})`); process.exit(1) }
  }
  npmStep('npm install', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=error', registry])
  {
    const run = ({ attempt }) => {
      const r = spawnSync(npm, ['audit', 'signatures', registry, ...(attempt > 1 ? ['--prefer-online'] : [])], { cwd: OUT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      process.stdout.write(r.stdout ?? '')
      process.stderr.write(r.stderr ?? '')
      return { status: r.status ?? 1, output: `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? r.error.message : ''}` }
    }
    const result = auditSignaturesWithRetry(run, { wait: sleepSeconds })
    if (result.message) console.error(result.message)
    if (!result.ok) process.exit(1)
  }
  {
    const run = () => {
      // 服務掛住不回時一次最多等 60 秒(npm 預設 5 分鐘,三次會撞上這個 job 的時限,那就讀不到是哪一種紅)
      const r = spawnSync(npm, ['audit', '--audit-level=high', '--fetch-timeout=60000', registry], { cwd: OUT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      process.stdout.write(r.stdout ?? '')
      process.stderr.write(r.stderr ?? '')
      return { status: r.status ?? r.error?.message ?? 1, stderr: r.stderr ?? '' }
    }
    const result = auditVulnerabilitiesWithRetry(run, { wait: sleepSeconds })
    if (result.message) console.error(result.message)
    if (!result.ok) process.exit(1)
  }

  const lock = JSON.parse(readFileSync(join(REPO_ROOT, 'package-lock.json'), 'utf8'))
  const lockVersion = (name) => lock.packages?.[`node_modules/${name}`]?.version ?? null
  const resolvedVersion = (name) => {
    const p = join(OUT, 'node_modules', name, 'package.json')
    return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).version : null
  }
  const versions = Object.fromEntries(KEY_PACKAGES.map((name) => [name, { lock: lockVersion(name), rangeLatest: resolvedVersion(name) }]))
  writeFileSync(join(OUT, 'range-latest-versions.json'), `${JSON.stringify({ pins, versions }, null, 2)}\n`)
  console.log(`\n範圍內最新依賴的原始碼樹:${OUT}`)
  for (const [name, v] of Object.entries(versions)) console.log(`  ${name.padEnd(36)} 鎖檔 ${v.lock ?? '—'} → 這棵樹 ${v.rangeLatest ?? '(沒解析到)'}${pins[name] ? '(--pin)' : ''}`)
  const missing = KEY_PACKAGES.filter((name) => !versions[name].rangeLatest)
  if (missing.length) { console.error(`✗ 關鍵套件沒解析到:${missing.join(' / ')} —— 這棵樹不能拿來量`); process.exit(1) }

  if (RUN) {
    const logDir = join(OUT, 'lane-logs')
    mkdirSync(logDir, { recursive: true })
    let gateRoot = OUT
    if (PART === 'react18-locked') {
      gateRoot = `${OUT}-locked`
      mkdirSync(gateRoot, { recursive: true })
      makeLockedReact18Root(OUT, gateRoot)
      console.log(`鎖檔依賴 + React ${REACT18_PINS.react} 的樹:${gateRoot}`)
    }
    const runGate = ({ gate, args }) => new Promise((done) => {
      const started = Date.now()
      const child = spawn(process.execPath, [join(REPO_ROOT, scriptPathsByName(REPO_ROOT).get(gate) ?? join('scripts', gate)), ...args, `--root=${gateRoot}`], { cwd: REPO_ROOT, env: process.env })
      let text = ''
      // 逾時 = 紅(不是略過):程序掛住不結束本身就是這棵樹上的問題,或量具的問題 —— 兩者都不准讀成綠
      let timedOut = false
      // 閘開的 Chromium 自成行程群組:頁面卡住時只砍閘,它會留著吃 CPU、拖慢同時在跑的另外幾支
      const timer = setTimeout(() => { timedOut = true; createMemberTerminator(child).terminate('SIGKILL') }, GATE_TIMEOUT_S * 1000)
      child.stdout.on('data', (d) => { text += d })
      child.stderr.on('data', (d) => { text += d })
      child.on('close', (exitCode) => {
        clearTimeout(timer)
        const code = timedOut ? 124 : exitCode
        const empty = ranEmpty(code, args, text)
        if (empty) text += '\n✗ 結束碼 0、卻一列都沒量到(拆片的每一片都要有列;不拆片的至少要有一行 ✓)'
        if (timedOut) text += `\n✗ 逾時:${GATE_TIMEOUT_S} 秒內沒有結束(已砍掉;--gate-timeout 可調)`
        const label = [gate, ...args].join(' ')
        writeFileSync(join(logDir, `${label.replace(/[^\w.-]+/g, '_')}.log`), text)
        done({ label, code: empty ? 1 : code, secs: Math.round((Date.now() - started) / 1000), text })
      })
    })
    const strictCount = runs.filter((r) => r.args.includes('--react19-strict')).length
    console.log(`\n── 在這棵樹上跑 ${runs.length} 趟:平常模式 ${runs.length - strictCount} 支、使用端開發模式(--react19-strict)${strictCount} 支${PART ? `(--part=${PART};其他趟在別格)` : ''}(同時 ${JOBS} 支;每支完整輸出在 ${logDir}) ──`)
    const results = []
    let next = 0
    await Promise.all(Array.from({ length: Math.min(JOBS, runs.length) }, async () => {
      for (let i = next++; i < runs.length; i = next++) {
        const r = await runGate(runs[i])
        results.push(r)
        console.log(laneLine(r))
      }
    }))
    const failed = results.filter((r) => r.code !== 0)
    for (const r of failed) console.log(`\n──── ${r.label} 紅的行 ────\n${redLines(r.text).join('\n') || '(沒有 ✗ 行)'}`)
    for (const r of failed) console.log(`\n──── ${r.label} 輸出最後 ${TAIL_LINES} 行 ────\n${r.text.split('\n').slice(-TAIL_LINES).join('\n')}`)
    if (failed.length) {
      console.log(`\n${laneFailureSummary(failed, results.length)}`)
      process.exit(1)
    }
    console.log(gateRoot !== OUT
      ? `\n✓ React ${REACT18_PINS.react} + 鎖檔依賴:${results.length} 趟全綠`
      : `\n✓ 範圍內最新依賴:${results.length} 趟全綠(${KEY_PACKAGES.map((n) => `${n.replace('@radix-ui/react-', '')} ${versions[n].rangeLatest}`).join('、')})`)
  }
}
