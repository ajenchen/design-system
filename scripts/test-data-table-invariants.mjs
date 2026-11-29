#!/usr/bin/env node
// meta-test for data-table-invariants — 注入已知違規 → gate 必 exit≠0 → 還原(PNG P4.3 gate-meta-test 家族)
//
// data-table-invariants.mjs 是 Playwright runtime gate:拿 built storybook-static 起 http server,
// 量 DataTable 渲染後的 pixel 不變條件(I1-I7)。本 meta-test 針對 I6 =「@lg 全 cell/header 字級必
// 16px(text-body-lg)」注入違規:改 built CSS 的 `--font-body-lg-size` token(= text-body-lg 字級來源)
// → 全 lg 文字字級崩 → I6 FAIL,gate exit 1。
//
// 兩個 runtime-gate 專屬處理(vs 純 source-reading gate 的 meta-test):
//   1) 前置:此 gate 需 built storybook-static。gate-meta lane 裡由宣告 storybook: "lane-build" 的 lane 先建好
//      (scripts/run-gate-meta-tests.mjs);這支自己不再建(2026-10-14 起,SM2)。
//   2) 注入目標 CSS 檔名帶 build hash(preview-<hash>.css)→ 動態掃 assets/*.css 找含該 token 的檔,不寫死。
//   3) **注入只寫在建置的私有複本上**(2026-09-25):閘有 `--build=<dir>` 之後,不再原地改工作樹的 storybook-static。
//      原本是改完 → 跑 → 寫回:注入期間任何人(別的閘、別的 agent)對 storybook-static 建快照,拿到的會是**重簽過清單的
//      注入版**,完整性核對擋不下來(清單是對的),量到 11px 字級卻以為是產品(M37:把「路徑」當成「建置身分」)。
//      中途被中止還會把注入版留在工作樹。複本在 os.tmpdir(),結束一律刪;工作樹的建置全程唯讀。
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resignBuildManifest } from './lib/storybook-static-snapshot.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const GATE = join(ROOT, 'scripts/data-table-invariants.mjs') // 無 --check;唯一的參數是 --build=<建置目錄>(預設 storybook-static)
const runGate = (args = []) => {
  const result = spawnSync(process.execPath, ['--', GATE, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  })
  return { status: result.status ?? 1, text: `${result.stdout ?? ''}${result.stderr ?? ''}` }
}

// 前置:需要已 build 的 storybook-static。gate-meta lane 裡**唯一**的建置者是 lane 本身
// (pairedMeta.lanes 裡 storybook: "lane-build" 的 lane 先 build 一次再跑成員,scripts/run-gate-meta-tests.mjs)。
// 2026-10-14 以前這裡會在拋棄式快照裡自己 build —— 於是排在它後面、本來「缺建置 → 略過」的瀏覽器 meta-test
// 全部變成真跑,夜間 45 分鐘上限連 7 晚被撐爆(待辦總帳 SM2)。缺建置就照實紅,不再順手建。
const STATIC = join(ROOT, 'storybook-static')
if (!existsSync(STATIC)) {
  console.error('✗ storybook-static 缺 — 先 `npm run build-storybook`(data-table-invariants 需 built artifact 才能跑;gate-meta lane 由宣告 storybook: "lane-build" 的 lane 先建好)')
  process.exit(1)
}

// 找注入目標:含 `--font-body-lg-size:` 的 built CSS(檔名帶 build hash → 動態掃,禁寫死)
const TOKEN_RE = /(--font-body-lg-size:)[^;}]+/
const assetsDir = join(STATIC, 'assets')
const target = readdirSync(assetsDir)
  .filter((f) => f.endsWith('.css'))
  .map((f) => join(assetsDir, f))
  .find((p) => TOKEN_RE.test(readFileSync(p, 'utf8')))
if (!target) {
  console.error('✗ 找不到含 --font-body-lg-size token 的 built CSS — 無法注入,拒絕假綠(meta-test 無效)')
  process.exit(1)
}

let ok = true

// 1) 現況必 PASS
if (runGate().status !== 0) { console.error('✗ baseline run 應 PASS 卻 FAIL'); process.exit(1) }

// 2) 注入違規(--font-body-lg-size → 11px → text-body-lg @lg 字級崩)→ I6 必 FAIL —— 在**私有複本**上做,工作樹的建置不動
// 注入是**刻意**改建置:複本的 build-info.json 檔案清單跟著重簽(2026-09-25 起快照會逐檔核對大小),
// 否則閘會先以「建置不完整 / INSTRUMENT-FAIL」拒絕 —— 那個紅不是偵測到違規,算成「被抓」就是假證明(M37)。
const copyRoot = mkdtempSync(join(tmpdir(), 'data-table-meta-'))
try {
  const copy = join(copyRoot, 'storybook-static')
  cpSync(STATIC, copy, { recursive: true })
  const copiedTarget = join(copy, relative(STATIC, target))
  writeFileSync(copiedTarget, readFileSync(copiedTarget, 'utf8').replace(TOKEN_RE, (_m, p1) => `${p1}11px`))
  // 第二~四個違規(2026-09-29,I34 / I35 / I36):在複本的 iframe.html 開頭掛兩支捕獲階段的聽者(React 掛在 root 容器,document 的捕獲聽者先跑):
  //   click —— 目標**就是**選取欄的列身格容器本身(不是裡面的勾選框)時吞掉 = 2026-09-24「把整格的 onClick 拿掉」的形狀:空白處點下去沒事、
  //            勾選框自己照常。不用 CSS pointer-events:none 做這件事:那會讓 elementFromPoint 落到列上,I34 的儀器對照(落點屬於那一格)
  //            先判儀器失效,紅在錯的地方(2026-09-29 第一版就是這樣,meta-test 自己抓到)。
  //   keydown —— Shift+方向鍵、以及輸入框裡的 F2 吞掉 = 2026-09-29 前「Shift 被忽略」「編輯中 F2 無作用」的形狀;其他鍵(I32 / I33 的方向鍵、Esc、Enter)照常。
  // 第五~七個違規(2026-11-26,I40 瀏覽器那三條;select 欄依列可選項):一支 MutationObserver 把選單 / 觸發欄位改成壞掉時的長相 ——
  //   ⑤ 完成那一列的狀態選單(有「完成」、沒有「未開始」「取消」的那份)多塞一項「未開始」= getRowOptions 沒被套用、不允許的值出現;
  //   ⑥ RDM-103 狀態格的編輯觸發欄位文字換成原始值 done = 目前值沒補回、Select 只剩原值;
  //   ⑦ 五個狀態都在的那份選單(篩選值清單)把「受阻」的 role 拿掉 = 篩選被換成某一列的清單、少了值。
  //   優先級選單(I40 的儀器對照)不含這些字,不受影響 —— 對照組紅在產品斷言上,不是儀器失效。
  const BREAK = '<script>'
    + 'document.addEventListener("click",function(e){var t=e.target;if(t&&t.getAttribute&&t.getAttribute("data-column-id")==="__select__")e.stopImmediatePropagation()},true);'
    + 'document.addEventListener("keydown",function(e){var t=e.target&&e.target.tagName;if((e.shiftKey&&/^Arrow/.test(e.key))||(e.key==="F2"&&(t==="INPUT"||t==="TEXTAREA")))e.stopImmediatePropagation()},true);'
    // 第八個違規(2026-11-27,I44):目標在 role=switch 裡的 click 一律吞掉 = 開關格不接點擊(滑鼠與空白鍵都經 click);勾選框不受影響
    + 'document.addEventListener("click",function(e){var t=e.target;if(t&&t.closest&&t.closest("[role=\\"switch\\"]"))e.stopImmediatePropagation()},true);'
    // 第十一個違規(2026-11-27,I44 選取欄):點選取欄的勾選框之後,順手點同一列的「客戶」格 = 試算表的選取欄把格游標搬走
    //   (只有訂閱範例有 customer 欄,其他範例不受影響;選取欄畫在釘選面板的同一列,用 data-row-index 配對,不靠同一個列元素)
    + 'document.addEventListener("click",function(e){var t=e.target;var k=t&&t.closest&&t.closest("[data-column-id=\\"__select__\\"] [role=\\"checkbox\\"]");if(!k)return;var r=k.closest("[data-row-index]");var c=r&&document.querySelector("[data-row-index=\\""+r.getAttribute("data-row-index")+"\\"] [data-column-id=\\"customer\\"]");if(c)setTimeout(function(){c.dispatchEvent(new MouseEvent("click",{bubbles:true}))},0)},true);'
    + 'new MutationObserver(function(){'
    + 'document.querySelectorAll("[cmdk-root]").forEach(function(root){var opts=[].slice.call(root.querySelectorAll("[role=\\"option\\"]"));if(!opts.length)return;var t=opts.map(function(o){return o.textContent.trim()});'
    + 'if(t.indexOf("完成")>=0&&t.indexOf("未開始")<0&&t.indexOf("取消")<0&&!root.querySelector("[data-i40-injected]")){var c=opts[0].cloneNode(false);c.setAttribute("data-i40-injected","");c.textContent="未開始";opts[0].parentNode.appendChild(c)}'
    + 'if(["未開始","進行中","受阻","完成","取消"].every(function(x){return t.indexOf(x)>=0})){opts.forEach(function(o){if(o.textContent.trim()==="受阻")o.setAttribute("role","none")})}});'
    + 'var tr=document.querySelector("[data-cell-id=\\"RDM-103:status\\"] [role=\\"combobox\\"]");if(tr&&tr.textContent.trim()!=="done")tr.textContent="done"'
    + '}).observe(document.documentElement,{childList:true,subtree:true,characterData:true});'
    // 第十二、十三個違規(2026-11-29,I45 公開的 focusCell;0.1.0-beta.155 規格核對必修「I45 缺弄壞會紅」)。只打兩則 focusCell 範例
    // (依 story id 分;其他範例不受影響),各自弄壞 focusCell 的一件事:
    //   ⑫ 試算表範例(…--focus-cell):按「前往」之後 3 秒內,焦點一進表格就被搬回 SKU 輸入框 = focusCell 沒把焦點放過去
    //      (修前的樣子:產品自己查 DOM,焦點留在輸入框)→「格游標 + 焦點在表格裡」「之後按 ↓ 從那一格走」必紅;
    //      「找不到的 SKU 回 false」「不進編輯」是對照列,照綠(注入只動焦點)。
    //   ⑬ 一般模式量測頁(…--focus-cell-probe):表格裡的程式捲動(scrollTo / scrollTop)一律吞掉 = focusCell 沒把看不到的列捲過去
    //      (虛擬捲動下那一格永遠掛不上)→「一般模式:捲進畫面、焦點落在那一格」必紅。
    + 'var fcq=decodeURIComponent(location.search);'
    + 'if(/--focus-cell(&|$)/.test(fcq)){var fct=0;'
    + 'document.addEventListener("click",function(e){var b=e.target&&e.target.closest&&e.target.closest("button");if(b&&b.textContent.trim()==="前往")fct=Date.now()},true);'
    + 'document.addEventListener("focusin",function(e){if(!fct||Date.now()-fct>3000)return;var r=document.querySelector("[data-data-table-outer]");var i=document.querySelector("input[placeholder^=\\"例\\"]");if(r&&i&&r.contains(e.target))setTimeout(function(){i.focus()},0)},true)}'
    + 'if(/--focus-cell-probe(&|$)/.test(fcq)){var fcIn=function(el){return !!(el&&el.closest&&el.closest("[data-data-table-outer]"))};'
    + 'var fcSd=Object.getOwnPropertyDescriptor(Element.prototype,"scrollTop");Object.defineProperty(Element.prototype,"scrollTop",{configurable:true,get:fcSd.get,set:function(v){if(!fcIn(this))fcSd.set.call(this,v)}});'
    + 'var fcSo=Element.prototype.scrollTo;Element.prototype.scrollTo=function(){if(!fcIn(this))return fcSo.apply(this,arguments)}}'
    + '</script>'
  const iframeHtml = join(copy, 'iframe.html')
  const html = readFileSync(iframeHtml, 'utf8')
  if (!/<head>/.test(html)) { console.error('✗ 複本的 iframe.html 找不到 <head>,無法注入對照組(meta-test 無效)'); process.exit(1) }
  // 第九、十個違規(2026-11-27,I33 續 / I44「格的主要動作:整格是點擊範圍」):
  //   ⑨ 布林格控件的延伸區拿掉 = 修前(只有控件本身能點)—— 一般模式空白處切換 / 滑過、試算表「已選再點」必紅;
  //   ⑩ 訂閱範例(格 id 以 C- 開頭)沒選中的格也鋪延伸區 = 試算表第一下就切換 —— 「第一下只選格」必紅。
  //      ⑩ 只打訂閱範例:I33 主迴圈在 SKU 範例上用 elementFromPoint 找「不屬於控件的落點」,鋪了延伸區就找不到、紅成儀器失效,那不算被抓。
  const BREAK_CSS = '<style>[data-bool-stretch]::before{display:none!important}'
    + '[data-cell-id^="C-"][data-dt-select-first] [data-bool-stretch]::before{display:block!important}</style>'
  writeFileSync(iframeHtml, html.replace('<head>', '<head>' + BREAK + BREAK_CSS))
  resignBuildManifest(copy)
  const { status: code, text } = runGate([`--build=${copy}`])
  if (code === 0) { console.error('✗ 注入違規後 gate 未 FAIL(I6 font detection 失效)'); ok = false }
  else if (/INSTRUMENT-FAIL/.test(text)) { console.error('✗ 注入違規後的紅是儀器失效(沒量到),不是偵測到違規 —— 不能算被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I6 \|/.test(text)) { console.error('✗ 注入違規後有紅,但不是 I6 抓到的 —— 不能證明 I6 會紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I34 \| 勾選格空白處/.test(text)) { console.error('✗ 勾選格容器不接指標後 I34「空白處點下去」那條沒有紅 —— 不能證明 I34 會紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I35 \| Shift\+↓ 一下/.test(text)) { console.error('✗ 吞掉 Shift+方向鍵後 I35「Shift+↓ 一下」那條沒有紅 —— 不能證明 I35 會紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I36 \| 編輯中再按 F2:編輯器關閉/.test(text)) { console.error('✗ 吞掉輸入框裡的 F2 後 I36「編輯器關閉」那條沒有紅 —— 不能證明 I36 會紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I40 \| 瀏覽器\|完成的列\(RDM-103\):選單/.test(text)) { console.error('✗ 完成那一列的選單多了「未開始」後 I40「完成的列」那條沒有紅 —— 不能證明 I40 會抓到不允許的值\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I40 \| 瀏覽器\|完成的列:目前值不在該列清單也正確顯示/.test(text)) { console.error('✗ 觸發欄位換成原始值 done 後 I40「目前值正確顯示」那條沒有紅 —— 不能證明 I40 會抓到目前值被清掉\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I40 \| 瀏覽器\|篩選面板的狀態值清單/.test(text)) { console.error('✗ 篩選值清單少了「受阻」後 I40「篩選面板」那條沒有紅 —— 不能證明 I40 會抓到篩選沒列全部值\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 點開關 → 切換並存起來/.test(text)) { console.error('✗ 開關不接點擊後 I44「點開關」那條沒有紅 —— 不能證明 I44 會紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 焦點在開關上按空白鍵/.test(text)) { console.error('✗ 開關不接點擊後 I44「空白鍵」那條沒有紅 —— 不能證明 I44 會抓到鍵盤切不動\n' + text.slice(-1500)); ok = false }
  else if (/✗ I44 \| 對照:點勾選框/.test(text)) { console.error('✗ 只吞開關的注入卻讓 I44 勾選框對照也紅 —— 注入打到別的東西,對照組不成立\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 一般模式 勾選格:點格裡空白處/.test(text)) { console.error('✗ 拿掉布林格延伸區後 I44「一般模式 勾選格 點空白處」那條沒有紅 —— 不能證明整格切換會被量到\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 一般模式 勾選格:滑過格裡空白處/.test(text)) { console.error('✗ 拿掉布林格延伸區後 I44「滑過空白處」那條沒有紅 —— 不能證明滑過回饋 ≡ 點擊範圍會被量到\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I33 \| 開關格已選的格再點空白處 → 切換值/.test(text)) { console.error('✗ 拿掉布林格延伸區後 I33「已選再點切換」那條沒有紅 —— 不能證明 I33 續會紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 試算表 勾選格:點空白處第一下只選格/.test(text)) { console.error('✗ 沒選中的格也鋪延伸區後 I44「第一下只選格」那條沒有紅 —— 不能證明試算表第一下切換會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 試算表 選取欄:點空白處一下就勾選這一列/.test(text)) { console.error('✗ 選取格容器吞點擊後 I44「試算表 選取欄 點空白處」那條沒有紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 試算表 選取欄:點勾選框後格游標不動/.test(text)) { console.error('✗ 點選取欄勾選框後格游標被搬走,I44「格游標不動」那條沒有紅\n' + text.slice(-1500)); ok = false }
  else if (/✗ I44 \| 試算表 點勾選框本身/.test(text)) { console.error('✗ 只動延伸區的注入卻讓 I44「試算表 點勾選框本身」也紅 —— 注入打到控件本身,對照組不成立\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I45 \| 試算表:格游標 = PRD-0420:price/.test(text)) { console.error('✗ 焦點被搬回輸入框後 I45「格游標 + 焦點在表格裡」那條沒有紅 —— 不能證明 focusCell 沒放焦點會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I45 \| 試算表:之後按 ↓ 從那一格走/.test(text)) { console.error('✗ 焦點被搬回輸入框後 I45「之後按 ↓ 從那一格走」那條沒有紅 —— 不能證明方向鍵接不上會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I45 \| 一般模式:捲進畫面、焦點落在那一格/.test(text)) { console.error('✗ 表格程式捲動被吞後 I45「一般模式:捲進畫面」那條沒有紅 —— 不能證明 focusCell 沒捲過去會被抓\n' + text.slice(-1500)); ok = false }
  else if (/✗ I45 \| 試算表:找不到的 SKU/.test(text) || /✗ I45 \| 試算表:不進編輯/.test(text)) { console.error('✗ 只動焦點的注入卻讓 I45「找不到的 SKU」或「不進編輯」對照列也紅 —— 注入打到別的東西,對照組不成立\n' + text.slice(-1500)); ok = false }
  else console.log('✓ 注入違規被抓(I6 @lg 字級崩 + I34 勾選格空白處點不到 + I35 Shift+方向鍵被吞 + I36 編輯中 F2 被吞 + I40 選單多一項不允許的值 / 觸發欄位只剩原始值 / 篩選值少一項 + I44 開關不接點擊 + I33 / I44 布林格延伸區拿掉 / 試算表第一下就切換 / 選取欄搬走格游標 + I45 focusCell 沒放焦點 / 沒捲過去,exit ' + code + ')')
} finally {
  rmSync(copyRoot, { recursive: true, force: true })
}

// (原本的第 3 步「還原後必 PASS」已不需要:工作樹的建置從頭到尾沒被改過,第 1 步的 baseline 就是它的結果。)
console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
