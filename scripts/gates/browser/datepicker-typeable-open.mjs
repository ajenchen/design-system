#!/usr/bin/env node
// @implements packages/design-system/src/components/Field/field-interaction.spec.md#點欄位開關浮層、清除 ×、打開時焦點去哪(2026-12-09;本段是唯一住所) 「滑鼠那條好用(邊看日曆邊打字),鍵盤那條不能為它犧牲可操作性」 sha:6c38b28117d3
// @implements-reviewed 2026-12-12: 「滑鼠那條好用(邊看日曆邊打字),鍵盤那條不能為它犧牲可操作性」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
// @implements-reviewed 2026-12-12: 同段清除那一列的「AI 推導,維持現狀」換成出處(select-menu.spec.md 鍵盤 Backspace 那一列 + MUI / react-select / React Aria / Headless UI 原始碼;BL-454(6)),規則本身與「滑鼠那條好用」一字未改,判定不用改
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#Popover 行為 「**作用端已選的那天**也一樣(送同一天、照常前進 / 關閉),不是清空」 sha:60e64983c179
// @implements-reviewed 2026-12-20: 新宣告(0.1.0-beta.168 BL-269「改到就要判」):本檔 F 早已量這一句(區間開始端、結束端各點一次已選的那天:值不變、日曆關),只補宣告;同句「點 / 按 `Enter`」裡區間按 Enter 本檔不量(E1 按 Enter 量的是單日),F 也只量兩端都有值那一種(前進後隨即關閉),由 AI 照做、列 textOnlyRules rest;判定與測試不用改
// ═══════════════════════════════════════════════════════════════════════════
// 可輸入 DatePicker 的開啟行為 —— 滑鼠留在輸入框、鍵盤進日曆
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」(2026-12-09 起;原住 date-picker.spec.md「可輸入模式的開啟行為」,那裡留指標)
//
// 兩條路各自成立,**少驗一條就會把另一條弄壞**:
//   滑鼠:點欄位任何地方 → 日曆開、**焦點留在輸入框**、可繼續打字、日曆不關
//         (Ant 官方文件「By clicking the input box, you can select a date from a popup calendar」)
//   鍵盤:ArrowDown / Alt+ArrowDown → 日曆開、**焦點進日曆**、方向鍵能走日期格
//         (W3C APG date-picker combobox 明文;焦點不進去就走不了格子)
//
// 2026-09-07 修之前的狀態:點文字區只聚焦不開日曆(input 上有 `stopPropagation` 吞掉點擊);
// 而日曆一開焦點就被搬進去、**之後完全打不了字** —— `typeable` 的賣點在日曆開啟後就失效。
//
// 實作註記(2026-12-09 改):指標打開時日期格不 autoFocus、PopoverContent onOpenAutoFocus 擋預設、外框按下把焦點留在 / 放進輸入框;
// 鍵盤 ↓ 打開才讓日期格 autoFocus。舊註記「下一幀 refocus」見下方 G 段說明。
//
// C / D 段(2026-11-26,TIME-12H-PANEL(定)):12 小時語系的下拉時間面板 —— DatePicker showTime 與 TimePicker 的面板欄、選中格、
// 欄寬、標題與空白提示字;判定是純函式 judgePanel,主判定先跑兩個對照組(12 小時語系仍是 00–23 一欄、拿掉上下午欄),判不紅 = exit 2。
// E / F 段(2026-12-01,BL-041):日曆上再選已選的那天 = 選這一天(單日:Enter / 點擊都關、值不變、焦點回欄位;區間:作用端照常前進 / 關閉)。
// G 段(2026-12-09,dptype;規則 field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」):A 段只量最後狀態(activeElement),
//   量不到「按下那一刻先失焦、下一幀才搶回」與「開著再點會關」—— user 2026-12-09 回報的三件事都在這個洞裡。G 段量**事件順序**:
//   G1 點文字區打開:輸入框零 focusout、焦點從沒進過日曆;G2 新頁第一次就點日曆圖示:同上(修前焦點留在日期格);
//   G3 開著再點文字區 / 圖示 / 左側內距:日曆不關、輸入框零 focusout;G4 打一半「2026/0」再點圖示:不被驗成格式錯誤、字還在;
//   G5 沒有值、只打了一半的字:× 出現,按了字清掉、日曆收起、焦點留輸入框;G7 有值、日曆開著按 ×:清值並收起。
//   `--selftest`:G 段在頁面上各造回一個修前形狀(打開時焦點先進日期格再搶回 / 按在外框上先失焦 / 開著點欄位會關 / × 只在有值時出現且清完不收),
//   每一組必須剛好紅它宣告的那幾列、其餘全綠;不動頁面的基準必須全綠。
//   2026-12-10(核對 M1):G1–G4 對 TypedInput 第二格(日期加時間 showTime)再各跑一次,列號 G1t–G4t;對照組也要在第二格紅同一批列。
//   2026-12-09 前檔頭寫的「焦點用開啟後下一幀 refocus 拿回來、onOpenAutoFocus 沒被派發」已撤:那是日期格 autoFocus 先搶走焦點,FocusScope 見焦點已在裡面就不派;
//   現在指標打開時日期格不 autoFocus、onOpenAutoFocus 擋預設,焦點從頭到尾沒離開輸入框。
//
// Run: `node scripts/gates/browser/datepicker-typeable-open.mjs [--selftest]`

import { join } from 'node:path'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { openStory, StoryRenderInstrumentError, launchBrowser, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } from '../../lib/launch-browser.mjs'
const S=join(process.cwd(),'storybook-static')
// 沒有建置 → MISSING-BUILD exit 2(缺前置;lib/launch-browser.mjs 的共用標記)。原本直接 ENOENT 崩掉(2026-09-25,待辦總帳 C5)
requireStorybookBuild(join(S,'index.json'))
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const sv=await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && sv.notFound.length) console.error('同源 404:', [...new Set(sv.notFound)].join(', ')) })
const B=sv.origin
// 起不了 Chromium:一般環境 SKIPPED-ENV exit 0;GOVERNANCE_BROWSER_REQUIRED=1 的 CI 瀏覽器 job → exit 1(lib/launch-browser.mjs)
// 計時帳(BL-404):CI 慢在哪要從日誌讀得到 —— 開瀏覽器幾次、共幾秒;開頁(openStory)幾次、共幾秒;其餘 = 互動與等靜止
const ledger={launch:{n:0,ms:0},open:{n:0,ms:0},t0:Date.now()}
const timed=async(kind,fn)=>{ const t=Date.now(); try { return await fn() } finally { ledger[kind].n++; ledger[kind].ms+=Date.now()-t } }
const ledgerLine=()=>{ const s=(ms)=>(ms/1000).toFixed(1); const total=Date.now()-ledger.t0
  return `計時:總 ${s(total)} 秒;開瀏覽器 ${ledger.launch.n} 次共 ${s(ledger.launch.ms)} 秒;開頁 ${ledger.open.n} 次共 ${s(ledger.open.ms)} 秒;其餘(互動 / 等靜止)${s(total-ledger.launch.ms-ledger.open.ms)} 秒` }
const br = await timed('launch',()=>launchBrowserOrSkip({}, { cleanup: () => sv.stop() }))
const pg=await br.newPage({viewport:{width:1280,height:900}})
const ID='design-system-components-datepicker-展示--typed-input'
const st=()=>pg.evaluate(()=>({日曆:!!document.querySelector('[data-radix-popper-content-wrapper]'),焦點:document.activeElement?.tagName,值:document.querySelector('input')?.value}))
// 開 story:原本 networkidle + 固定睡 500ms 當「已渲染」的代理(缺 story 檔時只會在 pg.$('input') 拿到 null 而炸 TypeError)。
// 改由共用的 openStory:Storybook 回報渲染完成 → 被量的 input 出現 → 連續 10 影格靜止(接著就要量 input 的框)。
// 等不到 = 儀器失效:exit 1、點名 story、附 404 —— 不是產品裁決,也不准當通過。
const reload=async()=>{
  try { await timed('open',()=>openStory(pg,`${B}/iframe.html?id=${ID}&viewMode=story`,{waitFor:'input',settleFrames:10,notFound:sv.notFound})) }
  catch (e) {
    if (!(e instanceof StoryRenderInstrumentError)) throw e
    console.error(`✗ ${e.message}`); await br.close(); await sv.stop(); process.exit(1)
  }
}
const out=[];let fail=0
// 互動之後等「版面真的停了」(2026-09-25,待辦總帳 C5):lib/launch-browser.mjs 的 settleAfterInteraction ——
// 連續 10 個影格沒有 DOM 變動、沒有進行中的有限長度動畫(浮層開啟動畫、roving focus 的重畫都算)。取代原本
// 點擊 / 按鍵後固定睡 500 / 300 / 250ms:那是「浮層已開、焦點已落定」的代理(M37),慢的機器上會在開啟動畫中途量。
// 等不到靜止 = 儀器失效 exit 1,不是產品裁決。
const settle=async(what)=>{
  const r=await settleAfterInteraction(pg,{frames:10})
  if(r.ok)return
  console.log(out.join('\n'))
  console.error(`✗ INSTRUMENT-FAIL ${what}:互動之後 ${r.framesWaited} 格內版面沒有靜止(變動 ${r.lateChanges} 次)—— 儀器失效,不是產品裁決`)
  await br.close(); await sv.stop(); process.exit(1)
}
const ck=(t,p,d='')=>{out.push(`${p?'✓':'✗'} ${t}${d?' | '+d:''}`);if(!p)fail++}

// A) 滑鼠點文字區
await reload()
const inp=await pg.$('input'); const b=await inp.boundingBox()
await pg.mouse.click(b.x+40, b.y+b.height/2); await settle('點文字區') // 等日曆浮層開啟動畫 + 開啟後下一幀把焦點拿回輸入框
const a=await st()
ck('點文字區 → 日曆打開', a.日曆, JSON.stringify(a))
ck('點文字區 → 焦點留在輸入框', a.焦點==='INPUT', a.焦點)
await pg.keyboard.press('End'); await pg.keyboard.type('9'); await settle('打字') // 等打字後的受控值回寫與浮層(若會被關)的關閉
const a2=await st()
ck('日曆開著時仍可打字', a2.值 !== a.值, `${a.值} → ${a2.值}`)
ck('打字後日曆仍開著(不會被打字關掉)', a2.日曆)

// B) 鍵盤 ArrowDown
await reload()
await pg.evaluate(()=>document.querySelector('input')?.focus())
await pg.keyboard.press('ArrowDown'); await settle('ArrowDown') // 等日曆浮層開啟動畫 + 焦點搬進日曆格
const c=await st()
ck('鍵盤 ArrowDown → 日曆打開', c.日曆, JSON.stringify(c))
ck('鍵盤開啟 → 焦點進日曆(APG 要求,才 navigate 得了)', c.焦點!=='INPUT', c.焦點)
// 方向鍵能不能在日曆內走
const before=await pg.evaluate(()=>document.activeElement?.textContent?.trim())
await pg.keyboard.press('ArrowRight'); await settle('ArrowRight') // 等方向鍵把焦點移到下一格(roving focus 的重畫)
const after=await pg.evaluate(()=>document.activeElement?.textContent?.trim())
ck('鍵盤開啟後方向鍵能在日曆內移動', before!==after, `${before} → ${after}`)

// ── C / D) 下拉時間面板的 12 / 24 小時(TIME-12H-PANEL(定)2026-11-26)──────────────────────────────
// SSOT:time-picker.spec.md「顯示格式化」的面板 12 / 24 小時、「Panel 寬度」;date-picker.spec.md「showTime」。
// user 第三輪決策卡點選「A:12 小時語系時,面板加一欄「上午 / 下午」,時欄改成 1–12;面板標題和空白提示字也用 12 小時」;24 小時語系不變。
// 量的是開著的浮層裡真的畫出來的欄:每欄讀屏名稱、格子的字、選中的格、欄寬(像素)與面板標題 —— 判定是下方純函式 judgePanel,
// 主判定也先拿兩份假資料(12 小時語系仍是 00–23 一欄、拿掉上下午欄)跑同一支,抓不到 = 儀器失效 exit 2。
const H12=['12','01','02','03','04','05','06','07','08','09','10','11']
const H24=Array.from({length:24},(_,i)=>String(i).padStart(2,'0'))
/** 每欄約 80px(time-picker.spec.md「Panel 寬度」);容許次像素與捲軸 */
const COLUMN_PX=[70,90]
/** 純函式:實量的面板 vs 期望;回不符的那幾條 */
function judgePanel(snap, want){
  const bad=[]
  if(!snap){ bad.push('浮層沒開 / 量不到時間面板'); return bad }
  const labels=snap.columns.map(c=>c.label)
  if(JSON.stringify(labels)!==JSON.stringify(want.labels)) bad.push(`欄的讀屏名稱 ${JSON.stringify(labels)} ≠ ${JSON.stringify(want.labels)}`)
  const hour=snap.columns.find(c=>c.label==='時')
  if(!hour||JSON.stringify(hour.options)!==JSON.stringify(want.hours)) bad.push(`時欄的字 ${JSON.stringify(hour?.options)} ≠ ${JSON.stringify(want.hours)}`)
  if(hour&&hour.selected!==want.selectedHour) bad.push(`時欄選中「${hour.selected}」≠「${want.selectedHour}」`)
  const period=snap.columns.find(c=>c.label==='上下午')
  if(want.periods){
    if(!period||JSON.stringify(period.options)!==JSON.stringify(want.periods)) bad.push(`上下午欄的字 ${JSON.stringify(period?.options)} ≠ ${JSON.stringify(want.periods)}`)
    if(period&&period.selected!==want.selectedPeriod) bad.push(`上下午欄選中「${period.selected}」≠「${want.selectedPeriod}」`)
    if(period&&snap.columns.at(-1)!==period) bad.push('上下午欄不是最後一欄')
  } else if(period) bad.push('24 小時語系不該有上下午欄')
  for(const c of snap.columns) if(!(c.width>=COLUMN_PX[0]&&c.width<=COLUMN_PX[1])) bad.push(`「${c.label}」欄寬 ${c.width.toFixed(1)}px 不在 ${COLUMN_PX.join('–')}`)
  if(want.title!==undefined&&snap.title!==want.title) bad.push(`面板標題「${snap.title}」≠「${want.title}」`)
  return bad
}
// 對照組:同一支判定吃兩份假資料,必須各自判紅 —— 判不紅 = 這支判定量不到它要量的東西
const fakeCol=(label,options,selected)=>({label,options,selected,width:80})
const WANT_ZH={labels:['時','分','上下午'],hours:H12,selectedHour:'02',periods:['上午','下午'],selectedPeriod:'下午'}
const CONTROLS=[
  ['12 小時語系仍是 00–23 一欄(改前的面板)',{columns:[fakeCol('時',H24,'14'),fakeCol('分',['30'],'30')],title:'14:30'}],
  ['拿掉上下午欄(時欄已是 12、01…11)',{columns:[fakeCol('時',H12,'02'),fakeCol('分',['30'],'30')],title:'下午2:30'}],
]
for(const [name,snap] of CONTROLS){
  if(judgePanel(snap,WANT_ZH).length===0){ console.error(`✗ INSTRUMENT-FAIL 對照組「${name}」沒被 judgePanel 判紅 —— 量不到 12 小時面板`); await br.close(); await sv.stop(); process.exit(2) }
  out.push(`✓ 對照組「${name}」被判紅`)
}
const readPanel=()=>pg.evaluate(()=>{
  const pop=document.querySelector('[data-radix-popper-content-wrapper]')
  if(!pop) return null
  const boxes=[...pop.querySelectorAll('[role="listbox"]')]
  if(!boxes.length) return null
  return {
    columns:boxes.map(b=>{
      // 欄寬量 ScrollArea 的根(listbox → 內層 → viewport → 根),即面板裡真正等分的那一欄
      const root=b.closest('[data-radix-scroll-area-viewport]')?.parentElement??b
      return {label:b.getAttribute('aria-label'),options:[...b.querySelectorAll('[role="option"]')].map(o=>o.textContent.trim()),selected:b.querySelector('[role="option"][aria-selected="true"]')?.textContent.trim()??null,width:root.getBoundingClientRect().width}
    }),
    // DatePicker showTime 的面板標題 = 緊接在時間欄前面的那一列(月曆的年月列也是同高,所以認「下一個兄弟裡有 listbox」);
    // TimePicker 的面板沒有標題 → null
    title:[...pop.querySelectorAll('.h-field-xs')].find(el=>el.nextElementSibling?.querySelector('[role="listbox"]'))?.textContent.trim()??null,
  }
})
const report=(t,bad)=>ck(t,bad.length===0,bad.join(';'))

// C) DatePicker typeable showTime(預設 zh-TW):值 2026-04-02 14:30 → 面板 時 / 分 / 上下午、時欄 12 / 01…11、選在「下午」「02」、標題「下午2:30」;
//    點「上午」→ 框裡的字跟著變成上午
await reload()
const inputs=await pg.$$('input')
if(inputs.length<2){ console.error('✗ INSTRUMENT-FAIL TypedInput 範例找不到第二個(showTime)輸入框 —— 範例改了,這段要跟著改'); await br.close(); await sv.stop(); process.exit(1) }
const tb=await inputs[1].boundingBox()
await pg.mouse.click(tb.x+40, tb.y+tb.height/2); await settle('點 showTime 欄位')
const c1=await readPanel()
report('DatePicker showTime(zh-TW)面板:時 / 分 / 上下午、時欄 12、01…11、選在下午 02、標題「下午2:30」、每欄約 80px', judgePanel(c1,{...WANT_ZH,title:'下午2:30'}))
const am=await pg.$('[data-radix-popper-content-wrapper] [role="listbox"][aria-label="上下午"] [role="option"]')
if(am){ await am.click(); await settle('點上午') }
const c2=await readPanel()
const v2=await pg.evaluate(()=>document.querySelectorAll('input')[1]?.value)
ck('點「上午」→ 上下午欄選在上午、時留在 02、標題與框裡的字都變上午', !!am&&judgePanel(c2,{...WANT_ZH,selectedPeriod:'上午',title:'上午2:30'}).length===0&&/上午2:30/.test(v2??''), `${JSON.stringify(c2?.columns?.map(c=>c.selected))} 標題「${c2?.title}」框「${v2}」`)

// D) TimePicker 精度對照(設計規格頁):zh-TW / en-US 有上下午欄、en-GB 沒有;三個語系的空白提示字
const TP_ID='design-system-components-timepicker-設計規格--precision-matrix'
try { await timed('open',()=>openStory(pg,`${B}/iframe.html?id=${TP_ID}&viewMode=story`,{waitFor:'[role="combobox"][aria-label="倫敦辦公室週會結束時間"]',settleFrames:10,notFound:sv.notFound})) }
catch (e) {
  if (!(e instanceof StoryRenderInstrumentError)) throw e
  console.error(`✗ ${e.message}`); await br.close(); await sv.stop(); process.exit(1)
}
const TP=[
  ['台北辦公室週會開始時間','zh-TW',{...WANT_ZH}],
  ['紐約辦公室週會開始時間','en-US',{...WANT_ZH,periods:['AM','PM'],selectedPeriod:'PM'}],
  ['倫敦辦公室週會開始時間','en-GB',{labels:['時','分'],hours:H24,selectedHour:'14'}],
]
for(const [label,locale,want] of TP){
  await pg.click(`[role="combobox"][aria-label="${label}"]`); await settle(`開 ${locale} 面板`)
  report(`TimePicker(${locale})面板:${want.periods?'時 / 分 / 上下午、時欄 12、01…11':'時 / 分、時欄 00–23、沒有上下午欄'}、每欄約 80px`, judgePanel(await readPanel(),{...want,title:null}))
  await pg.keyboard.press('Escape'); await settle(`關 ${locale} 面板`)
}
const ph=await pg.evaluate(()=>Object.fromEntries(['台北','紐約','倫敦'].map(c=>[c,document.querySelector(`[role="combobox"][aria-label="${c}辦公室週會結束時間"]`)?.textContent.trim()??null])))
ck('空白提示字跟 12 / 24:zh-TW「上午/下午HH:MM」、en-US「HH:MM AM/PM」、en-GB「HH:MM」', ph.台北==='上午/下午HH:MM'&&ph.紐約==='HH:MM AM/PM'&&ph.倫敦==='HH:MM', JSON.stringify(ph))

// ── E / F) 再選已選的那天 = 選這一天(BL-041,2026-12-01)──────────────────────────────────────────
// SSOT:date-picker.spec.md「Clearable」第一條(清空只有清除鈕這一條路)、「Popover 行為」點 date 那條。
// 修前:react-day-picker 單選模式再點已選日送 undefined,DS `if (!date) return` 吞掉 → 日曆不關、值不變、焦點停在那天。
// 對照組 = 0.1.0-beta.157 的建置(修前):E / F 每格都紅(實跑紀錄見 BL-041 的 commit 訊息)。
// 選取的那天用 RDP 掛的 data-selected 認,不認讀屏文字(文字可能隨語系換)。
const pop=()=>pg.evaluate(()=>!!document.querySelector('[data-radix-popper-content-wrapper]'))
const openStoryOrFail=async(id,waitFor)=>{
  try { await timed('open',()=>openStory(pg,`${B}/iframe.html?id=${id}&viewMode=story`,{waitFor,settleFrames:10,notFound:sv.notFound})) }
  catch (e) {
    if (!(e instanceof StoryRenderInstrumentError)) throw e
    console.error(`✗ ${e.message}`); await br.close(); await sv.stop(); process.exit(1)
  }
}
const SELECTED_DAY='[data-radix-popper-content-wrapper] [data-selected="true"] button'
// E1) 單日、鍵盤:欄位按 Enter 開日曆(不可打字的觸發欄位:Enter / 空白開)→ 焦點在已選那天 → Enter
const DEF_ID='design-system-components-datepicker-展示--default'
const TRIG='[role="combobox"][aria-haspopup="dialog"]'
await openStoryOrFail(DEF_ID,TRIG)
const before1=await pg.$eval(TRIG,el=>el.textContent.trim())
await pg.focus(TRIG); await pg.keyboard.press('Enter'); await settle('單日 Enter 開日曆')
const onSelected=await pg.evaluate(()=>!!document.activeElement?.closest('[data-selected="true"]'))
if(!(await pop())||!onSelected){ console.log(out.join('\n')); console.error(`✗ INSTRUMENT-FAIL 單日:開日曆後焦點不在已選的那天(日曆 ${await pop()}、在已選日 ${onSelected})—— 量不到「再選已選日」`); await br.close(); await sv.stop(); process.exit(1) }
await pg.keyboard.press('Enter'); await settle('單日在已選日按 Enter')
const e1={日曆:await pop(),值:await pg.$eval(TRIG,el=>el.textContent.trim()),焦點在欄位:await pg.evaluate(t=>document.activeElement?.matches(t)??false,TRIG)}
ck('單日:已選的那天按 Enter → 日曆關、值不變、焦點回欄位', !e1.日曆&&e1.值===before1&&e1.焦點在欄位, JSON.stringify({...e1,原值:before1}))
// E2) 單日、滑鼠:點欄位開日曆 → 點已選那天(E1 沒關成的話先 Esc 關掉,免得這一下點欄位反而是關)
if(e1.日曆){ await pg.keyboard.press('Escape'); await settle('單日關日曆') }
await pg.click(TRIG); await settle('單日點欄位開日曆')
const day=await pg.$(SELECTED_DAY)
if(day){ await day.click(); await settle('單日點已選日') }
const e2={日曆:await pop(),值:await pg.$eval(TRIG,el=>el.textContent.trim())}
ck('單日:滑鼠點已選的那天 → 日曆關、值不變', !!day&&!e2.日曆&&e2.值===before1, JSON.stringify({...e2,找得到已選日:!!day}))

// F) 區間:作用端已選的那天再點 → 照常前進(兩端都有值且不需確認 → 關閉),值不變
const RANGE_ID='design-system-components-datepicker-展示--range-picker'
const START='[data-range-end="start"]', END='[data-range-end="end"]'
await openStoryOrFail(RANGE_ID,START)
const rangeText=()=>pg.evaluate(([s,e])=>[document.querySelector(s)?.textContent.trim(),document.querySelector(e)?.textContent.trim()],[START,END])
const r0=await rangeText()
for(const [end,sel] of [['開始端',START],['結束端',END]]){
  await pg.click(sel); await settle(`區間點${end}開日曆`)
  const d=await pg.$(SELECTED_DAY)
  if(d){ await d.click(); await settle(`區間點${end}已選日`) }
  const r={日曆:await pop(),值:await rangeText()}
  ck(`區間:${end}作用時點它已選的那天 → 前進並關閉(兩端都有值)、值不變`, !!d&&!r.日曆&&JSON.stringify(r.值)===JSON.stringify(r0), JSON.stringify({...r,原值:r0,找得到已選日:!!d}))
  if(r.日曆){ await pg.keyboard.press('Escape'); await settle('區間關日曆') }
}

// ── G) 按下不失焦、開著點不關、點圖示焦點留輸入框、打一半不被驗證、× 清一半的字(2026-12-09,dptype)────────────────
// 規則:field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」;每一流程換一份新文件(整頁導覽),量事件(focusout / 焦點進過日曆)不只量最後狀態。
const SELFTEST=process.argv.includes('--selftest')
const G_ROWS={
  G1:'點文字區打開 → 日曆開、焦點在輸入框、輸入框零 focusout、焦點沒進過日曆',
  G2:'新頁第一次就點日曆圖示 → 日曆開、焦點在輸入框、焦點沒進過日曆',
  G3:'日曆開著再點文字區 / 圖示 / 左側內距 → 日曆不關、焦點在輸入框、輸入框零 focusout',
  G4:'打一半「2026/0」再點圖示 → 不被標成格式錯誤、字還在、日曆開著',
  G5:'沒有值、只打了一半的字 → × 出現;按了字清掉、不標錯、日曆收起、焦點留輸入框',
  G7:'有值、日曆開著按 × → 清值、日曆收起、焦點留輸入框',
}
// 頁面端:計數器(輸入框 focusout、焦點進日曆的次數)
// 對照組只在量測開始後才動手(window.__gArmed):範例自己的 play(開 / 關一次日曆)在載入時跑,不能被對照組弄壞 —— 那會變成「範例沒渲染完」的儀器失效
const G_INSTRUMENT=(idx)=>{
  window.__gArmed=true
  window.__g={out:0,pop:0}
  document.addEventListener('focusout',(e)=>{ if(e.target===document.querySelectorAll('input')[idx]) window.__g.out++ },true)
  document.addEventListener('focusin',(e)=>{ if(e.target instanceof Element&&e.target.closest('[data-radix-popper-content-wrapper]')) window.__g.pop++ },true)
}
// 對照組(頁面上造回修前形狀;每支只拆一件)
function gCtlStealToGrid(){ // 修前:打開時焦點先進日期格、下一幀才搶回輸入框
  new MutationObserver((recs)=>{ if(!window.__gArmed) return; for(const r of recs) for(const n of r.addedNodes){ if(n instanceof Element&&n.matches('[data-radix-popper-content-wrapper]')){
    const inp=document.activeElement; const cell=n.querySelector('button'); if(cell&&inp instanceof HTMLInputElement){ cell.focus(); requestAnimationFrame(()=>inp.focus()) } } } })
    .observe(document,{subtree:true,childList:true})
}
function gCtlPressBlurs(){ // 修前:按在外框 / 圖示上(不是輸入框、不是 ×)先失焦
  document.addEventListener('mousedown',(e)=>{ if(!window.__gArmed) return; const t=e.target instanceof Element?e.target:null; const f=t?.closest('[data-field-mode]')
    if(f&&!t.closest('input, [data-field-clear]')&&document.activeElement instanceof HTMLElement) document.activeElement.blur() },true)
}
function gCtlOpenClickToggles(){ // 修前:日曆開著時點欄位會關
  document.addEventListener('click',(e)=>{ if(!window.__gArmed) return; const t=e.target instanceof Element?e.target:null; const f=t?.closest('[data-field-mode]')
    if(!f||t.closest('[data-field-clear]')||!document.querySelector('[data-radix-popper-content-wrapper]')) return
    setTimeout(()=>{ if(document.querySelector('[data-radix-popper-content-wrapper]')) (document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true})) },0) },true)
}
function gCtlClearOld(){ // 修前的 ×:清過一次(值空了)之後只打字不出現;開著清完不收(收了就再點開回來)
  let cleared=false
  document.addEventListener('click',(e)=>{ if(!window.__gArmed) return; const b=e.target instanceof Element?e.target.closest('[data-field-clear] button'):null; if(!b) return
    const wasOpen=!!document.querySelector('[data-radix-popper-content-wrapper]'); const f=b.closest('[data-field-mode]')
    const reopen=f?.querySelector('input')??f // 點輸入框 = 點欄位(冒泡到觸發欄位);外框本身的合成 click 不一定走到打開那條路
    // 收起有退場動畫:等浮層真的卸載(最多 60 影格)才點回來
    let n=0; const tick=()=>{ cleared=true; if(!wasOpen) return; if(document.querySelector('[data-radix-popper-content-wrapper]')){ if(++n<60) requestAnimationFrame(tick); return } reopen?.click() }
    setTimeout(tick,0) },true)
  new MutationObserver(()=>{ if(!cleared) return; for(const x of document.querySelectorAll('[data-field-clear]')) if(x.style.display!=='none') x.style.display='none' })
    .observe(document,{subtree:true,childList:true})
}
const G_CONTROLS=[
  {title:'打開時焦點先進日期格、下一幀搶回(修前)',init:gCtlStealToGrid,red:['G1','G2']},
  {title:'按在外框 / 圖示上先失焦(修前)',init:gCtlPressBlurs,red:['G3','G4']},
  // G4 也紅:打一半時點圖示 = 開著點欄位 → 修前會關(Esc 還把草稿回復),同一件事
  {title:'日曆開著點欄位會關(修前)',init:gCtlOpenClickToggles,red:['G3','G4']},
  {title:'× 只在有值時出現、開著清完不收(修前)',init:gCtlClearOld,red:['G5','G7']},
]
// G5 / G7 要「可打字 + 可清除」:展示頁的 test-only 範例(date-picker.stories.tsx TypedClearable;TypedInput 兩格都不可清除)
const ID_CLEAR='design-system-components-datepicker-展示--typed-clearable'
async function runG(gp,IDX=0,SUF=''){
  const res={}
  const onlyOpen=IDX!==0 // 第二格(日期加時間)只跑 G1–G4;G5 / G7 要可清除的範例,由第一格那一輪負責
  // 每一流程換一份新文件:openStory 是整頁導覽(page.goto),文件、init script 的閉包、計數器、焦點都從頭來;
  // 指標先放回 (0,0) = 新分頁的起點(上一流程最後點的位置不得變成新文件的 hover)。
  // BL-404:原本每一流程開一個新瀏覽器(共 40 次,CI 788 秒 / 本機 101 秒);分頁在 runAll 開,組內共用(HTTP 快取熱的)。
  const page=async(id=ID)=>{
    await gp.mouse.move(0,0)
    try { await timed('open',()=>openStory(gp,`${B}/iframe.html?id=${id}&viewMode=story`,{waitFor:'input',settleFrames:10,notFound:sv.notFound})) }
    catch (e) { if (!(e instanceof StoryRenderInstrumentError)) throw e; console.error(`✗ ${e.message}`); await br.close(); await sv.stop(); process.exit(1) }
    await gp.evaluate(G_INSTRUMENT,IDX)
    return gp
  }
  const geo=(p)=>p.evaluate((IDX)=>{ const inp=document.querySelectorAll('input')[IDX]; const f=inp.closest('[data-field-mode]'); const ic=f.querySelector('svg.lucide-calendar'); const x=f.querySelector('[data-field-clear] button')
    const c=(el)=>{ if(!el) return null; const r=el.getBoundingClientRect(); return r.width?{x:r.x+r.width/2,y:r.y+r.height/2}:null }
    const ir=inp.getBoundingClientRect(); const fr=f.getBoundingClientRect()
    return {text:{x:ir.x+30,y:ir.y+ir.height/2},icon:c(ic),pad:{x:fr.x+3,y:fr.y+fr.height/2},clear:c(x)} },IDX)
  const state=(p)=>p.evaluate((IDX)=>{ const inp=document.querySelectorAll('input')[IDX]; return {open:!!document.querySelector('[data-radix-popper-content-wrapper]'),focus:document.activeElement===inp,
    out:window.__g.out,pop:window.__g.pop,text:inp.value,invalid:inp.getAttribute('aria-invalid')==='true',clear:!![...inp.closest('[data-field-mode]').querySelectorAll('[data-field-clear] button')].find(b=>b.getClientRects().length)} },IDX)
  const settleP=async(p,what)=>{ const r=await settleAfterInteraction(p,{frames:10}); if(!r.ok){ console.error(`✗ INSTRUMENT-FAIL G ${what}:版面沒有靜止`); await br.close(); await sv.stop(); process.exit(1) } }
  const click=async(p,pt,what)=>{ if(!pt){ return false } await p.mouse.click(pt.x,pt.y); await settleP(p,what); return true }
  const put=(id,ok,detail)=>{ res[id+SUF]={ok:!!ok,detail} }
  // G1
  let p=await page(); let g=await geo(p)
  await click(p,g.text,'G1 點文字區'); let a=await state(p)
  put('G1',a.open&&a.focus&&a.out===0&&a.pop===0,JSON.stringify(a))
  // G2 + G3(同一頁:第一次就點圖示,接著開著再點三處)
  p=await page(); g=await geo(p)
  const hasIcon=await click(p,g.icon,'G2 點圖示'); a=await state(p)
  put('G2',hasIcon&&a.open&&a.focus&&a.pop===0,JSON.stringify({...a,找得到圖示:hasIcon}))
  if(!a.open) await click(p,g.text,'G3 前置:點文字區打開')
  const out0=(await state(p)).out; const seen=[]
  for(const [k,pt] of [['文字區',g.text],['圖示',g.icon],['左側內距',g.pad]]){ await click(p,pt,`G3 開著點${k}`); const s=await state(p); seen.push(`${k}:開=${s.open} 焦點=${s.focus}`); if(!s.open) await click(p,g.text,'G3 重開') }
  a=await state(p)
  put('G3',seen.every(x=>x.includes('開=true 焦點=true'))&&a.out===out0,`${seen.join(' / ')} focusout ${out0}→${a.out}`)
  // G4(TypedInput 第 IDX 格:全選換成打一半的字 → 點圖示)
  p=await page(); g=await geo(p)
  await click(p,g.text,'G4 點文字區'); await p.keyboard.press('ControlOrMeta+a'); await p.keyboard.type('2026/0'); await settleP(p,'G4 打字')
  g=await geo(p); await click(p,g.icon,'G4 點圖示'); a=await state(p)
  put('G4',a.text==='2026/0'&&!a.invalid&&a.open,JSON.stringify(a))
  if(onlyOpen) return res
  // G5(可清除那一則:先按 × 清掉值 → 點開 → 打一半 → 按 ×)
  p=await page(ID_CLEAR); g=await geo(p)
  await click(p,g.clear,'G5 前置:按 × 清掉值')
  await click(p,g.text,'G5 前置:點文字區打開'); await p.keyboard.type('2026/0'); await settleP(p,'G5 打字')
  g=await geo(p); const before=await state(p)
  const pressed=before.clear?await click(p,g.clear,'G5 按 ×(只有打的字)'):false
  a=await state(p)
  put('G5',before.clear&&pressed&&a.text===''&&!a.invalid&&!a.open&&a.focus,JSON.stringify({按前:before,按後:a}))
  // G7(可清除那一則,有值)
  p=await page(ID_CLEAR); g=await geo(p)
  await click(p,g.text,'G7 點文字區打開'); g=await geo(p); const b7=await state(p)
  await click(p,g.clear,'G7 開著按 ×'); a=await state(p)
  put('G7',b7.open&&b7.clear&&a.text===''&&!a.open&&a.focus,JSON.stringify({按前:b7,按後:a}))
  return res
}
// 第二格 = 日期加時間(showTime):G1–G4 再各跑一次,列號加 t(2026-12-10 核對 M1:閘原本只量第一格)
const G_T=['G1','G2','G3','G4']
// 每一組(現況 / 每個對照組)一個瀏覽器、一個分頁:init script 裝上後整個分頁有效、拿不掉,組與組之間就換瀏覽器
//(沙箱要 --single-process,同一個瀏覽器開不了第二個 context —— lib/launch-browser.mjs 檔頭);一趟 --selftest 共 5 組 = 5 次
const runAll=async(init)=>{
  const b=await timed('launch',()=>launchBrowser())
  try {
    const gp=await b.newPage({viewport:{width:1280,height:900}})
    if(init) await gp.addInitScript(init)
    return {...await runG(gp),...await runG(gp,1,'t')}
  } finally { await b.close() }
}
const g0=await runAll(null)
for(const [id,t] of Object.entries(G_ROWS)) ck(`${id} ${t}`, g0[id]?.ok, g0[id]?.detail??'沒有量到')
for(const id of G_T) ck(`${id}t 日期加時間那一格:${G_ROWS[id]}`, g0[id+'t']?.ok, g0[id+'t']?.detail??'沒有量到')
if(SELFTEST){
  if(Object.values(g0).some(r=>!r.ok)) { out.push('✗ selftest:不動頁面的 G 段就紅了(先修產品,對照組才有意義)'); fail++ }
  else for(const c of G_CONTROLS){
    const r=await runAll(c.init)
    const red=[...Object.keys(G_ROWS),...G_T.map(i=>i+'t')].filter(id=>!r[id]?.ok)
    const want=[...c.red,...c.red.filter(i=>G_T.includes(i)).map(i=>i+'t')]
    const pass=JSON.stringify(red.sort())===JSON.stringify(want.sort())
    ck(`對照組「${c.title}」剛好紅 ${want.join(' / ')}`, pass, `實際紅 ${red.join(' / ')||'(無)'}`)
  }
}

console.log(out.join('\n')); console.log(`\n${ledgerLine()}`); console.log(fail?`\n✗ ${fail} 項未通過`:'\n✓ 全部通過')
await br.close(); await sv.stop(); process.exit(fail?1:0)
