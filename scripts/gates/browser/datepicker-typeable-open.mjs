#!/usr/bin/env node
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#行為 「面板跟欄位同一份 12 / 24」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#行為 「只選日期寫「今天」(`labels.today`,英文字表 Today),帶時間寫「此刻」(`labels.now`,Now)」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#行為 「只給了 `now`、沒給 `today` 的產品,兩種面板都照 `now` 的字」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#行為 「**右邊那顆一律是藍色主按鈕「確定」,跟 TimePicker 面板同一條規則**」
// @implements packages/design-system/src/components/Field/field-interaction.spec.md#點欄位開關浮層、清除 ×、打開時焦點去哪(2026-12-09;本段是唯一住所) 「滑鼠那條好用(邊看日曆邊打字),鍵盤那條不能為它犧牲可操作性」
// @implements packages/design-system/src/components/Field/field-interaction.spec.md#點欄位開關浮層、清除 ×、打開時焦點去哪(2026-12-09;本段是唯一住所) 「日期格(DatePicker 不可打字、區間;已選 > 今天 > 第一個可選)」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#Popover 行為 「**作用端已選的那天**也一樣(照常前進 / 關閉;值沒變,不通知」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#Typed input 「或這個語系 12 小時制的上下午寫法(zh-TW「2026/07/05 下午2:30」、en-US「2:30 PM」,大小寫不分)」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#Typed input 「**欄位自己會寫的字,原樣打回去一定是同一天**」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#Typed input 「**只打月和日 → 補今年**」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#Typed input 「日在前的語系(en-GB、de-DE …)→ 日、月、年:`05/07/2026`、`5.7.26` 都是 7 月 5 日。」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#Typed input 「照語系讀不合法就標錯,不改照美式讀:en-GB 的 `12/25/2026` 標錯。」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#Typed input 「**月份的字照 `locale` 認**:先換成英文再讀(de-DE `5. Mai 2026`),英文月份任何語系都認。」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#Typed input 「提交後框裡換成這個值的顯示寫法,重打同一天也一樣」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#Typed input 「在面板選日期、時間或按「確定」,框裡打的字(產品沒收下的、打錯的)一樣換成那個值的寫法。」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#Typed input 「框裡先留使用者打的字,離開欄位或 `Enter` 時送打完的那一份;沒有要改(改回原本的字、打成新值的寫法)或按 `Esc`,就換成新的值、不送。焦點不在框裡、或在框裡但沒改字時,當下就換」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#不可選日期 「不帶時間的「今天」(單日 `needConfirm`、`DatePicker.Range` 不帶時間 —— 區間的「不可選」照上面 Range 那條,順序不合也算)同樣停用、同一個原因(`DatePicker.Range` 也收 `labels`):同一顆鈕、同一個停用規則(`../Tooltip/tooltip.spec.md`「觸發點是停用的控件」),修前按下會把不可選的今天寫進值(bug 修正,不是 user 原話)。」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#不可選日期 「還沒選日就先選時間、而今天不可選時,時間先記著等選日,不拿今天湊成值(同一個 bug 的時間欄那一側)。」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#驗證時機 「- Typed input(`typeable=true`):`parseDateInput` 失敗 → `aria-invalid` + error border(欄位自己掛;說明文字由外層 Field 給,Field 沒標錯時不寫 `aria-errormessage`,免得指到沒有的那一行),blur 觸發;解析成功但落在 `disabledDate` 回 `true` 的日子,同樣處理(見「不可選日期」)」
// @implements packages/design-system/src/components/TimePicker/time-picker.spec.md#鍵盤 「| Esc | 關 Panel(已選的值留著 —— 選取當下就送出了,不是放棄) |」
// @implements packages/design-system/src/components/TimePicker/time-picker.spec.md#鍵盤 「| ↑ / ↓ | 欄內上下選(每次移動即 commit,無 highlight 中間態);目前的值不在步進上時,到上 / 下一個列得出來的值(分 37、步進 15:↓ 45、↑ 30) |」
// @implements packages/design-system/src/components/TimePicker/time-picker.spec.md#驗證時機 「- **產品晚一點才存完**(值過一會兒才換):面板先照最後選的那個畫,下一欄接著它改,先送的那幾次陸續到了也不換回去。」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#行為 「- 不需確認、產品晚一點才存完時,月曆與時間欄照最後選的那個畫、下一次選接著它改,單日與區間都一樣」
// @implements packages/design-system/src/components/TimePicker/time-picker.spec.md#驗證時機 「- `disabledTime` 在 Panel 開啟時套用(selected hour 改變會重算 disabledMinutes);停用的時刻不寫進值:換了時之後原本的分變成不可選、或空值的起點 00:00 不可選時,落到第一個可選的(同切上下午那條),「此刻」落在停用的時刻時按不得,滑過 / 聚焦顯示原因「現在的時間不可選」」
// @implements packages/design-system/src/components/TimePicker/time-picker.spec.md#驗證時機 「- 選了也沒有時刻可用的那一格一樣停用:某個時底下的分全部停用,那個時就停用(分底下的秒同一條),滑鼠點不到,`↑` `↓` 與 `Home` / `End` 都跳過。」
// @implements packages/design-system/src/components/Field/field-controls.spec.md#Mode — 表單三態 (view 見下方 View 段) 「打了還沒送出的字、面板裡還沒按「確定」的選擇當下放棄,不代替使用者送出」
// @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#互動模型（view ↔ edit 二態 canonical;hover 是 view 子態） 「放棄草稿、回到檢視,不提交」
// @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#A11y 預設 「Trigger 鍵盤:`Space` / `Enter` / `↓` 開啟(可不可以打字都一樣)」
// @implements packages/design-system/src/components/TimePicker/time-picker.spec.md#驗證時機 「- 手上的值本身就停用時(舊資料,或規則後來才收緊),改其中一欄,停用的那幾欄落在往前最近的可選,往前沒有才落到第一個可選的」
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
// 鍵盤 ↓ 打開才進日期格(2026-12-25 起由 onOpenAutoFocus 放,不用日曆的 autoFocus;H-open-focus)。舊註記「下一幀 refocus」見下方 G 段說明。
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
// H 段(2026-12-22):日期 / 時間欄**寫出去的值**。不看 story,直接打包 DS 原始碼(lib/ds-source-harness.mjs),固定時刻 2026-12-22 12:39:45、固定時區,
//   記下每一次 onChange。守的是「沒打字就不改值、只打月和日補今年、其他缺一段的日期不收、打錯看得見、不可選的日子與時刻不寫出去、此刻對齊步進、面板左下那顆鈕寫對字、右下那顆跟時間欄的「確定」同一個樣子」;列見 H_ROWS。
//   `--selftest` 對每一條各造回修前形狀(H_MUTANTS),必須剛好紅它宣告的那幾列。`--source` = 只跑 H 段(不需要 Storybook 建置);`--root=<dir>` 改量另一棵樹。
//   H 段的每一列、每個對照組與 G 段的對照組分給幾個瀏覽器同時做(`--lanes=<n>`,預設照核心數、最多 4;scripts/lib/browser-lanes.mjs)。
//
// 分片(2026-12-27,BL-1450;CI 分幾格看 ci.yml):`--selftest --shard=<k>/<n>`:H 段的對照組與 G 段的對照組照順序輪流分到各片(新加的自動分,不必登記);
//   現行原始碼那一趟(A–H 全部)每片都跑,那一片的紅才歸得到對照組。啟動就驗:n 跟 ci.yml 的片數相同、ci.yml 剛好寫了 0/n … (n−1)/n、對照組名不重複。
//   分片前這一支在 CI 跑 21 分,整格到 22.2 分(上限 25)。
//
// Run: `node scripts/gates/browser/datepicker-typeable-open.mjs [--selftest [--shard=<k>/<n>]] [--lanes=<n>] [--source [--root=<dir>]]`

import { join } from 'node:path'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { DEFAULT_BROWSER_LANES, lanesFromArgs, runLanes } from '../../lib/browser-lanes.mjs'
import { closeBrowserBetweenRounds, openStory, StoryRenderInstrumentError, launchBrowser, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } from '../../lib/launch-browser.mjs'
import { PageException, freshPage, pageExceptionControl, productLine, watchPage } from '../../lib/page-exceptions.mjs'
import { InstrumentError, REACT19_STRICT, bundleDsHarness, compileDsCss, makeDriver, mountHarness, mutantFor, replaceOnce, resolveSourceRoot, shardFromArgs } from '../../lib/ds-source-harness.mjs'
import { ciShardCount } from '../../lib/ci-shard-count.mjs'

/** 分片(見檔頭)。少一片、重複、兩個 job 切法不同 → ciShardCount 自己丟錯 */
const SHARD=shardFromArgs()
if(SHARD&&!process.argv.includes('--selftest')){ console.error('✗ --shard 只能跟 --selftest 一起用(判定只有一趟,不分片)'); process.exit(2) }
if(SHARD){
  const inCi=ciShardCount('scripts/gates/browser/datepicker-typeable-open.mjs')
  if(SHARD.n!==inCi){ console.error(`✗ INSTRUMENT-FAIL --shard 分 ${SHARD.n} 片,ci.yml 分 ${inCi} 片`); process.exit(1) }
}
/** 這一片要跑的對照組;名字重複、這一片一個都沒分到 = 儀器失效 */
const mineOf=(controls,what)=>{
  const twice=controls.map((c)=>c.title).filter((t,i,all)=>all.indexOf(t)!==i)
  const mine=controls.filter((_,i)=>!SHARD||i%SHARD.n===SHARD.k)
  if(twice.length||!mine.length){ console.error(`✗ INSTRUMENT-FAIL ${what}對照組${twice.length?`名字重複:${twice.join('、')}`:`在第 ${SHARD.k}/${SHARD.n} 片一個都沒有`}`); process.exit(1) }
  if(SHARD) console.log(`· 分片 ${SHARD.k}/${SHARD.n}:${what}對照組 ${mine.length} / ${controls.length} 個`)
  return mine
}

// ── H) 寫出去的值(原始碼 harness)────────────────────────────────────────────────────────────────
const H_NOW='2026-12-22T12:39:45'
const H_ROOT=resolveSourceRoot()
const H_HARNESS=`
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { Field, FieldError, FieldLabel } from '@/design-system/components/Field/field'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/design-system/components/Dialog/dialog'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { EN_US_LABELS } from '@/design-system/lib/i18n/en-us'
const DICTS = { en: EN_US_LABELS, nowOnly: { 'date-picker': { now: 'Jetzt' } } }
const RULES = {
  today: { disabledDate: (d) => d.getFullYear() === 2026 && d.getMonth() === 11 && d.getDate() === 22 },
  noon: { disabledTime: () => ({ disabledHours: [12] }) },
  zero: { disabledTime: () => ({ disabledHours: [0] }) },
  noonHalf: { disabledTime: (p) => ({ disabledMinutes: p.hours === 12 ? [30] : [] }) },
  tenEmpty: { disabledTime: (p) => ({ disabledMinutes: p.hours === 10 ? Array.from({ length: 60 }, (_, i) => i) : [] }) },
  shift: { disabledTime: (p) => ({ disabledHours: Array.from({ length: 24 }, (_, i) => i).filter((h) => h < 9 || h > 17), disabledMinutes: p.hours === 17 ? [30, 45] : [] }) },
  halfEmpty: { disabledTime: (p) => ({ disabledSeconds: p.minutes === 30 ? Array.from({ length: 60 }, (_, i) => i) : [] }) },
}
// 檔案檢視器的說明欄:畫在浮層裡,#field 只放一個佔位
const Viewer = React.forwardRef(({ value, onChange, mode }, ref) => <><span ref={ref} data-field-mode="" /><FileViewer open files={[{ id: 'f', url: 'about:blank', name: '合約.zip', mimeType: 'application/zip', size: 2048, description: value }]} readOnly={mode === 'readonly'} onDescriptionChange={(_, text) => onChange(text)} /></>)
// 就地編輯與行事曆的事件詳情(H-lock-inline):自己不是欄位,同樣放一個佔位
const Inline = React.forwardRef(({ value, onChange, mode, date }, ref) => <><span ref={ref} data-field-mode="" /><InlineEdit label="名稱" editable={mode !== 'readonly'} value={value} onCommit={onChange} renderEdit={date ? (p) => <DatePicker showTime defaultOpen aria-label="名稱" value={p.value} onChange={p.onChange} /> : undefined} /></>)
const Month = React.forwardRef(({ value, onChange, mode }, ref) => <div style={{ width: 900, height: 640 }}><span ref={ref} data-field-mode="" /><Calendar readOnlyDates referenceDate={new Date(2026, 6, 8)} events={[{ id: 'e', title: value, start: '2026-07-08T10:00:00', end: '2026-07-08T11:00:00' }]} eventDetail={{ isEditable: () => mode !== 'readonly', onEventChange: (_, patch) => onChange(patch.title ?? patch.description) }} /></div>)
const KINDS = { date: DatePicker, range: DatePicker.Range, time: TimePicker, number: NumberInput, link: LinkInput, viewer: Viewer, inline: Inline, month: Month }
// 記欄位自己畫了幾遍(H-closed-renders):畫到一半又改自己的狀態時,React 當場重畫一遍,畫面與 onChange 都看不出來
for (const kind of Object.values(KINDS)) { const { render } = kind; kind.render = (...args) => { window.__renders += 1; return render(...args) } }
function Case({ spec }) {
  const [value, setValue] = React.useState(spec.value ?? null)
  const Cmp = KINDS[spec.kind]
  // 產品怎麼收:沒寫 = 當下換值;late = 等 __accept(第幾次) 才換成那次送的,沒寫 = 最後送的那個;reject = 不收;next = 當下換值、順手把焦點移到下一格
  const take = (next) => { window.__calls.push(next); if (!spec.take || spec.take === 'next') setValue(next); if (spec.take === 'next') document.getElementById('after').focus() }
  window.__accept = (i = -1) => setValue(window.__calls.at(i)); window.__setValue = setValue
  if (spec.field) return <Field id="fd" invalid={spec.field === 'error'}><FieldLabel>到貨日</FieldLabel><Cmp {...spec.props} value={value} onChange={take} />{spec.field === 'error' && <FieldError>到貨日不能早於今天</FieldError>}</Field>
  const field = <Cmp {...spec.props} {...(spec.rule ? RULES[spec.rule] : null)} aria-label="欄位" value={value} onChange={take} />
  if (spec.layer) return <Dialog open><DialogContent aria-describedby={undefined}><DialogHeader><DialogTitle>新增活動</DialogTitle></DialogHeader><DialogBody><input id="first" aria-label="標題" /><div id="layer-field">{field}</div></DialogBody></DialogContent></Dialog>
  return spec.dict ? <I18nProvider labels={DICTS[spec.dict]}>{field}</I18nProvider> : field
}
function App() {
  const [spec, setSpec] = React.useState(null)
  window.__show = (next) => { window.__calls = []; setSpec(next) }
  window.__props = (props) => setSpec((now) => ({ ...now, props: { ...now.props, ...props } }))
  return <TooltipProvider>
    <button id="before">前</button>
    <div id="field" style={{ width: 420, margin: 16 }}>{spec && <Case key={spec.key} spec={spec} />}</div>
    <div id="error-sample" style={{ width: 420, margin: 16 }}><DatePicker error aria-label="錯誤樣本" value={null} /></div>
    <button id="after">後</button>
  </TooltipProvider>
}
createRoot(document.getElementById('root')).render(<App />)
`
const hOption=(column,text)=>`[data-radix-popper-content-wrapper] [role="listbox"][aria-label="${column}"] [role="option"]:text-is("${text}")`
const hDay=(iso)=>`[data-radix-popper-content-wrapper] [data-day="${iso}"] button`
const hButton=(text)=>`[data-radix-popper-content-wrapper] button:has-text("${text}")`
const hField='#field [data-field-mode]'
const H_LOCALES='zh-TW zh-CN zh-HK ja-JP ko-KR en-US en-GB en-CA en-AU en-ZA en-IN en-SG en-NZ en-IE en-PH en-MY fr-FR fr-CA de-DE es-ES es-MX pt-BR it-IT nl-NL sv-SE da-DK nb-NO fi-FI pl-PL tr-TR vi-VN th-TH id-ID ms-MY hu-HU lt-LT cs-CZ ru-RU uk-UA hi-IN ar-EG he-IL fa-IR'.split(' ')
/** 一列 = 裝一個欄位、做動作、回 null(符合)或一句說明;tz 沒寫 = Asia/Taipei */
const H_ROWS={
  'H-unchanged':{title:'可打字欄位只是經過(聚焦 → Tab):值不變、不送 onChange、不標錯 —— en-GB / de-DE 日月順序、只顯示月日、只顯示年月、帶秒、中文長格式',run:async(h)=>{
    const bad=[]
    for(const [value,props] of [
      ['2026-07-05',{locale:'en-GB'}],['2026-07-05',{locale:'de-DE'}],['2026-07-25',{locale:'en-GB'}],['2026-07-05',{}],
      ['2026-07-05T14:30:00',{locale:'en-GB',showTime:true}],['2026-07-05T14:30:45',{locale:'en-US',showTime:true}],
      ['2026-07-05',{locale:'en-US',formatOptions:{month:'numeric',day:'numeric'}}],['2026-07-05',{formatOptions:{year:'numeric',month:'long',day:'numeric'}}],['2026-07-05',{formatOptions:{year:'numeric',month:'2-digit'}}], // 只寫年月:讀不回一天,拿去解析就會標錯
    ]){
      await h.show({kind:'date',value,props:{typeable:true,...props}})
      const shown=await h.text(); await h.d.focus('#field input'); await h.d.press('Tab')
      const s=await h.state(); if(s.calls.length||s.invalid) bad.push(`「${shown}」→ ${JSON.stringify(s.calls)}${s.invalid?' 標錯':''}`)
    }
    return bad.join(';')||null }},
  'H-typed-ok':{title:'年月日齊的字照收:YYYY/MM/DD、美式斜線、英文月名、帶時間、全形(欄位自己寫的全形括號照樣打得回去)',run:async(h)=>{
    const bad=[]
    for(const [typed,want,props] of [['2026/08/09','2026-08-09'],['07/15/2026','2026-07-15'],['7/15/26','2026-07-15'],['Mar 12 2026','2026-03-12'],['Thu, 12 March 2026','2026-03-12'],['July 5, 2026, 2:30 PM','2026-07-05T14:30:00',{showTime:true,locale:'en-US'}],
      ['２０２６／０７／０５　下午２：３０','2026-07-05T14:30:00',{showTime:true,locale:'zh-TW'}],['2026。7。5','2026-07-05'],['2026/7/5（日） 下午2:30','2026-07-05T14:30:00',{showTime:true,locale:'zh-TW',formatOptions:{year:'numeric',month:'numeric',day:'numeric',weekday:'narrow',hour:'numeric',minute:'2-digit'}}]]){
      const s=await h.typed(typed,props); if(JSON.stringify(s.calls)!==JSON.stringify([want])||s.invalid) bad.push(`「${typed}」→ ${JSON.stringify(s.calls)}${s.invalid?' 標錯':''},要 ${want}`)
    }
    return bad.join(';')||null }},
  'H-typed-spellings':{title:'年月日齊就收,不管三段用什麼隔開、月份寫數字或英文、年寫四位或兩位、前面有沒有星期',run:async(h)=>{
    const bad=[]
    for(const typed of ['2026 05 20','5 20 2026','May 20, 26','20-May-26',"20 May '26","5/20'26",'20.May.2026','May/20/2026','May20, 2026','2026.May.20','2026. 05. 20.','Wed 5/20/2026','wednesday, MAY 20 2026','(Wed) May 20 2026','Mayo 20 2026']){
      const s=await h.typed(typed); if(JSON.stringify(s.calls)!=='["2026-05-20"]'||s.invalid) bad.push(`「${typed}」→ ${JSON.stringify(s.calls)}${s.invalid?' 標錯':''},要 2026-05-20`)
    }
    return bad.join(';')||null }},
  'H-typed-own-text':{title:'欄位自己顯示的字原樣打回去一定是同一天、同一個時刻(43 個語系 × 只有日期、時分、時分秒);時間寫在前面、逗號後接時間也收',run:async(h)=>{
    const bad=[]
    const check=async(typed,want,props)=>{ const s=await h.typed(typed,props); if(JSON.stringify(s.calls)!==JSON.stringify([want])||s.invalid) bad.push(`${props.locale??''}「${typed}」→ ${JSON.stringify(s.calls)}${s.invalid?' 標錯':''},要 ${want}`) }
    for(const [value,props] of [['2026-07-05',{}],['2026-07-05T14:30:00',{showTime:true}],['2026-07-05T14:30:15',{showTime:true,showSeconds:true}]]) for(const locale of H_LOCALES){ // 7 月 5 日:日月讀反也是真的有的日子
      await h.show({kind:'date',value,props:{typeable:true,locale,...props}}); await check(await h.text(),value,{locale,...props})
    }
    // 產品自己給的寫法:年兩位數、月份寫成字、帶星期(逐一組合由 scripts/tests/test-date-range-format.mjs 比)
    for(const [locale,formatOptions,own] of [['en-US',{year:'2-digit',month:'2-digit',day:'2-digit'},'07/05/26'],['zh-TW',{year:'2-digit',month:'2-digit',day:'2-digit'},'26/07/05'],['zh-TW',{year:'numeric',month:'long',day:'numeric'},'2026年7月5日'],['de-DE',{year:'numeric',month:'long',day:'numeric'},'5. Juli 2026'],['vi-VN',{year:'numeric',month:'2-digit',day:'2-digit',weekday:'long'},null]]){
      await h.show({kind:'date',value:'2026-07-05',props:{typeable:true,locale,formatOptions}}); const shown=await h.text()
      if(own&&shown!==own) bad.push(`${locale} 顯示「${shown}」,要「${own}」`)
      await check(shown,'2026-07-05',{locale,formatOptions})
    }
    for(const typed of ['2026/07/05,14:30','2026/07/05, 2:30 PM','14:30 2026/07/05','2:30 pm July 5, 26']) await check(typed,'2026-07-05T14:30:00',{showTime:true})
    return bad.join(';')||null }},
  'H-typed-locale-order':{title:'數字日期的日月順序照語系:日在前的語系讀成日月年、其餘照舊月日年、年在前都一樣;年在前的語系把年寫在最後時照只打月和日的先後;照語系讀不合法、分不出哪一種年 → 標錯',run:async(h)=>{
    const bad=[], gb={locale:'en-GB'}, D='2026-07-05'
    for(const [typed,want,props] of [
      ['5/7/2026',D,gb],['05-07-26',D,gb],['Sun 5.7.2026',D,gb],['31/12/2026','2026-12-31',gb],['5.7.26',D,{locale:'de-DE'}],['05/07/2026 2:30 PM',D+'T14:30:00',{...gb,showTime:true}],['14:30 5/7/2026',D+'T14:30:00',{...gb,showTime:true}],
      ['2026/07/05',D,gb],['May 7 2026','2026-05-07',gb],['05/07/2026','2026-05-07'],['05/07/2026','2026-05-07',{locale:'en-US'}],['2026/07/05',D,{locale:'th-TH'}],
      ['tháng 1 5, 2026','2026-01-05',{locale:'vi-VN'}],['thg 1 5 2026 14:30','2026-01-05T14:30:00',{locale:'vi-VN',showTime:true}],['Tháng 1 5, 2026','2026-01-05',{locale:'vi-VN'}],['thang 1 5, 2026','2026-01-05',{locale:'vi-VN'}],['thg. 1 5, 2026','2026-01-05',{locale:'vi-VN'}],
      // 年在前的語系把四位數的年寫在最後:跟只打月和日同一個先後;兩位數的年照舊(「26-07-01」的 26 是年)
      ['1/7/2026','2026-07-01',{locale:'sv-SE'}],['13/7/2026 14:30','2026-07-13T14:30:00',{locale:'sv-SE',showTime:true}],['1/7/2026','2026-07-01',{locale:'en-ZA'}],['7/13/2026',null,{locale:'sv-SE'}],['26-07-01',null,{locale:'sv-SE'}],['5/7/2026','2026-05-07',{locale:'ja-JP'}],
      ['12/25/2026',null,gb],['31/04/2026',null,gb],['05/07/2026',null,{locale:'th-TH'}],['05/07/2026',null,{locale:'fa-IR'}],['2026/07/05',D,{locale:'fa-IR'}],
    ]){ const s=await h.typed(typed,props); if(JSON.stringify(s.calls)!==JSON.stringify(want?[want]:[])||s.invalid===!!want) bad.push(`${props?.locale??'預設'}「${typed}」→ ${JSON.stringify(s.calls)}${s.invalid?' 標錯':''},要 ${want??'標錯'}`) }
    return bad.join(';')||null }},
  'H-typed-months':{title:'月份寫成這個語系的字也讀得懂、不認錯(fi 的 11 月不是 3 月);年在前的兩位數年、英文 AM / PM 任何語系都收',run:async(h)=>{
    const bad=[]
    for(const [typed,want,props] of [
      ['5. Juli 2026','2026-07-05',{locale:'de-DE'}],['5. Mai 2026','2026-05-05',{locale:'de-DE'}],['Donnerstag, 1. Januar 2026','2026-01-01',{locale:'de-DE'}],['9 octobre 2040','2040-10-09',{locale:'fr-FR'}],['1 januari 2026','2026-01-01',{locale:'sv-SE'}],
      ['9. marraskuuta 1999','1999-11-09',{locale:'fi-FI'}],['99/11/9','1999-11-09'],['2026/07/05 2:30 PM','2026-07-05T14:30:00',{showTime:true}],
    ]){ const s=await h.typed(typed,props); if(JSON.stringify(s.calls)!==JSON.stringify([want])||s.invalid) bad.push(`${props?.locale??'預設'}「${typed}」→ ${JSON.stringify(s.calls)}${s.invalid?' 標錯':''},要 ${want}`) }
    return bad.join(';')||null }},
  'H-error-ref':{title:'打錯時錯誤訊息只指到真的有的那一行:欄位自己驗出格式錯不指、Field 標錯時指到它的錯誤說明',run:async(h)=>{
    const bad=[]
    for(const [field,want] of [['plain',null],['error','到貨日不能早於今天']]){
      await h.show({kind:'date',field,props:{typeable:true}}); await h.d.focus('#field input'); await h.d.type('2026/99/99'); await h.d.press('Tab')
      const s=await h.page.evaluate(()=>{ const e=document.querySelector('#field input'), id=e.getAttribute('aria-errormessage'); return {invalid:e.getAttribute('aria-invalid'),id,text:id?document.getElementById(id)?.textContent??'(沒有這個元素)':null} })
      if(s.invalid!=='true'||s.text!==want) bad.push(`${field}:${JSON.stringify(s)}`)
    }
    return bad.join(';')||null }},
  'H-typed-shown':{title:'提交後框裡換成這個值的顯示寫法:重打同一天、換一天、帶時間、只剩空白',run:async(h)=>{
    const bad=[]
    for(const [value,typed,want,props] of [
      // 第三欄 null = 值沒變,要跟打之前的顯示一模一樣
      ['2026-07-15','07/15/2026',null],['2026-07-15','2026-07-15',null],['2026-07-15T14:30:00','2026-07-15 14:30',null,{showTime:true,locale:'zh-TW'}],
      ['2026-07-15','2026-08-09','2026/08/09'],['2026-07-15','   ',''],['','   ',''],
    ]){
      await h.show({kind:'date',value,props:{typeable:true,...props}}); const before=await h.text()
      await h.d.focus('#field input'); await h.d.press('ControlOrMeta+a'); await h.d.press('Delete'); await h.d.type(typed); await h.d.press('Enter'); await h.d.settle()
      const s=await h.state(); const shown=want??before
      if(s.text!==shown||s.invalid) bad.push(`原本「${before}」打「${typed}」→ 框裡「${s.text}」${s.invalid?' 標錯':''},要「${shown}」`)
    }
    return bad.join(';')||null }},
  'H-commit-late':{title:'產品晚換值、不收、或在 onChange 裡移走焦點:一次輸入只送一次,離開欄位不把元件自己寫的字當成使用者打的',run:async(h)=>{
    const bad=[]; const A='2026-03-01', B='2026-07-05', gb={locale:'en-GB'}, long={formatOptions:{year:'numeric',month:'long',day:'numeric'}}
    const type=async(text)=>{ await h.d.focus('#field input'); await h.d.press('ControlOrMeta+a'); await h.d.press('Delete'); if(text) await h.d.type(text) }
    const act={Enter:()=>h.d.press('Enter'),Tab:()=>h.d.press('Tab'),Escape:()=>h.d.press('Escape'),back:()=>h.d.focus('#field input'),clear:()=>h.d.click('#field [data-field-clear]'),pickOther:async()=>{ await h.d.click('#field input'); await h.d.click(hDay('2026-03-10')) },confirm:async()=>{ await h.d.click('#field input'); await h.d.click(hButton('確定')) },pickCurrent:async()=>{ await h.d.click('#field input'); await h.d.click('[data-radix-popper-content-wrapper] [data-day] button[aria-selected="true"],[data-radix-popper-content-wrapper] [data-day][aria-selected="true"] button') },
      accept:async()=>{ await h.page.evaluate(()=>window.__accept()); await h.d.settle() },outside:async()=>{ await h.page.evaluate(()=>window.__setValue('2026-09-10')); await h.d.settle() }}
    // [情境, 怎麼收, 原本的值, props, 步驟(= 開頭是全部重打、+ 是接著打,其餘見 act), 送出的值, 最後框裡的字]
    for(const [name,take,value,props,steps,calls,text] of [
      ['不收','reject',A,gb,['='+B,'Enter','Tab'],[B],'05/07/2026'],
      ['不收,離開再進來又離開','reject',A,gb,['='+B,'Tab','back','Tab'],[B],'05/07/2026'],
      ['不收,月份寫成字','reject',A,long,['='+B,'Enter','Tab'],[B],'2026年7月5日'],
      ['不收,同一天再打一次','reject',A,gb,['='+B,'Tab','='+B,'Tab'],[B,B],'05/07/2026'],
      ['不收,之後從外面改值','reject',A,gb,['='+B,'Tab','outside','back','Tab'],[B],'10/09/2026'],
      ['晚換值','late',A,gb,['='+B,'Enter','Tab','accept','back','Tab'],[B],'05/07/2026'],
      ['晚換值,帶時間','late','2026-03-01T09:00:00',{...gb,showTime:true},['='+B+' 14:30','Enter','Tab','accept','back','Tab'],['2026-07-05T14:30:00'],'05/07/2026, 14:30'],
      ['晚換值,Esc 還原','late',A,gb,['='+B,'Enter','Escape','Tab'],[B],'01/03/2026'],
      ['晚換值,打回原本那天的寫法','late',A,gb,['='+B,'Enter','=01/03/2026','Tab','accept'],[B,A],'01/03/2026'],
      ['晚換值,打回原本那天的寫法、欄位只寫年月(這種字讀不回一天)','late',A,{formatOptions:{year:'numeric',month:'2-digit'}},['='+B,'Enter','=2026/03','Tab','accept'],[B,A],'2026/03'],
      ['晚換值,原本是空的、打完又刪光','late',null,gb,['='+B,'Enter','=','Tab','accept'],[B,''],''],
      ['晚換值,原本有值、打完又刪光','late',A,gb,['='+B,'Enter','=','Tab','accept'],[B,''],''],
      ['晚換值,原本是空的、打完按 ×','late',null,{...gb,clearable:true},['='+B,'Enter','clear','accept'],[B,''],''],
      ['不收,在日曆點回目前那一天','reject',A,gb,['='+B,'Enter','pickCurrent'],[B,A],'01/03/2026'],
      ['不收,點日曆上另一天','reject',A,gb,['='+B,'Enter','pickOther'],[B,'2026-03-10'],'10/03/2026'],
      ['不收,沒打字、直接點日曆上另一天','reject',A,gb,['pickOther'],['2026-03-10'],'01/03/2026'],
      ['不收,值沒寫秒,在日曆點回目前那一天','reject','2026-03-01T09:00',{...gb,showTime:true,needConfirm:false},['='+B+' 14:30','Enter','pickCurrent'],['2026-07-05T14:30:00','2026-03-01T09:00:00'],'01/03/2026, 9:00'],
      ['要按確定的,打錯字後在日曆點回目前那一天','reject',A,{...gb,needConfirm:true},['=abc','Tab','pickCurrent'],[],'01/03/2026'],
      // 日子沒變 → 按「確定」只收下框裡的值,不送(同上一格;field-controls.spec.md「重選目前這一項要不要通知」)。Ant 也分開:`onOk` 每次都叫(@rc-component/picker 1.18.0
      // https://unpkg.com/@rc-component/picker@1.18.0/es/PickerInput/SinglePicker.mjs 第 106 行),`onChange` 值不同才叫(同版 hooks/useRangeValue.mjs 第 131 行)
      ['要按確定的,打錯字後直接按確定','reject',A,{...gb,needConfirm:true},['=abc','Tab','confirm'],[],'01/03/2026'],
      ['晚換值,焦點還在框裡、沒再打字','late',A,gb,['='+B,'Enter','accept'],[B],'05/07/2026'],
      ['晚換值,到的時候正在打下一個','late',A,gb,['='+B,'Enter','=2026-08-1','accept','+5','Tab'],[B,'2026-08-15'],'15/08/2026'],
      ['打到一半從外面改值,Esc 換成新的值','reject',A,gb,['=2026-08-1','outside','Escape','Tab'],[],'10/09/2026'],
      ['打到一半從外面改值,改回原本的字再離開','reject',A,gb,['=2026-08-1','outside','=01/03/2026','Tab'],[],'10/09/2026'],
      ['打到一半從外面改值,打成新的值再離開','reject',A,gb,['=2026-08-1','outside','=10/09/2026','Tab'],[],'10/09/2026'],
      ['打錯離開後從外面改值','reject',A,gb,['=abc','Tab','outside'],[],'10/09/2026'],
      ['當下換值,onChange 移走焦點','next',A,gb,['='+B,'Enter'],[B],'05/07/2026'],
    ]){
      await h.show({kind:'date',value,take,props:{typeable:true,...props}})
      for(const step of steps) await (step[0]==='='?type(step.slice(1)):step[0]==='+'?h.d.type(step.slice(1)):act[step]())
      const s=await h.state(); if(JSON.stringify(s.calls)!==JSON.stringify(calls)||s.text!==text||s.invalid) bad.push(`${name}:送出 ${JSON.stringify(s.calls)}、框裡「${s.text}」${s.invalid?' 標錯':''},要 ${JSON.stringify(calls)}、「${text}」`)
    }
    return bad.join(';')||null }},
  'H-closed-renders':{title:'面板收著時產品換值:欄位不為了面板多畫一遍(表格一次換很多列時才不會變慢)',run:async(h)=>{
    const bad=[], at=(d)=>`2026-12-${d}T08:00:00`, dt={showTime:true,needConfirm:false}, rounds=REACT19_STRICT?2:1 // 使用端開發模式(--react19-strict)每次畫都故意叫兩遍,遍數照乘;多畫一遍照樣超過
    for(const [name,kind,from,to,props,want] of [
      ['時間','time','08:00','09:30',{},1],['日期','date','2026-12-25','2026-12-26',{},3],['日期加時間','date',at(25),at(26),dt,3],['區間','range',['2026-12-10','2026-12-12'],['2026-12-11','2026-12-13'],{},3], // 遍數 = 0.1.0-beta.167
    ]) for(const opened of [false,true]){
      await h.show({kind,value:from,props:{locale:'en-GB',...props}})
      // 等面板真的卸掉才換值:版面靜止不等於收完,收起的尾端換值會少一遍 React 的附帶重畫、讀成「少畫」(2026-12-30 CI 紅;本機 Escape 後約 100ms 換值 3/3 重現)
      if(opened){ await h.d.click(kind==='range'?'#field [data-range-end="start"]':hField); await h.d.press('Escape'); await h.d.waitFor(`() => !document.querySelector('[data-radix-popper-content-wrapper]')`,'面板卸掉') }
      await h.page.evaluate(()=>{ window.__renders=0 }); await h.page.evaluate((v)=>window.__setValue(v),to); await h.d.settle()
      const got=await h.page.evaluate(()=>window.__renders); if(got!==want*rounds) bad.push(`${name}${opened?'(開過再收)':''}:畫了 ${got} 遍,要 ${want*rounds}`)
    }
    return bad.join(';')||null }},
  'H-pick-late':{title:'面板裡連著選兩欄、產品晚存完:先選的那欄不掉、晚到的舊值不蓋掉後選的;別人改的值照換;收起途中還是剛選的,再打開看到真的值',run:async(h)=>{
    const bad=[]; const day='2026-12-25T08:00:00', at=(d,t)=>`2026-12-${d}T${t}:00`, end=at(28,'18:00'), dt={showTime:true,needConfirm:false}
    const columns=async()=>`${await h.selected('時')}:${await h.selected('分')}`
    const act={close:()=>h.d.press('Escape'),open:()=>h.d.click(hField),accept:async(i)=>{ await h.page.evaluate((n)=>window.__accept(n),i); await h.d.settle() },outside:async(v)=>{ await h.page.evaluate((n)=>window.__setValue(n),v); await h.d.settle() },
      h:(t)=>h.d.click(hOption('時',t)),m:(t)=>h.d.click(hOption('分',t)),d:(t)=>h.d.click(hDay(`2026-12-${t}`)),end:()=>h.d.click('#field [data-range-end="end"]'),
      type:async(t)=>{ await h.d.focus('#field input'); await h.d.press('ControlOrMeta+a'); await h.d.type(t); await h.d.press('Enter') },
      see:async(want,name)=>{ const got=await columns(); if(got!==want) bad.push(`${name}:面板選中 ${got},要 ${want}`) },
      // 收起途中(動畫還在跑、或減少動態多留的那一格)每次重畫都記面板選中的是哪個
      watch:()=>h.page.evaluate(()=>{ window.__leaving=[]; window.__leave?.disconnect(); window.__leave=new MutationObserver(()=>{ const p=document.querySelector('[data-radix-popper-content-wrapper] > [data-state="closed"]')
        if(p) window.__leaving.push([...p.querySelectorAll('[role="listbox"] [aria-selected="true"]')].map((o)=>o.textContent.trim()).join(':')||p.querySelector('[data-selected="true"]')?.dataset.day||'沒有') }); window.__leave.observe(document.body,{subtree:true,childList:true,attributes:true}) }),
      kept:async(want,name)=>{ const got=[...new Set(await h.page.evaluate(()=>window.__leaving))]; if(!got.length) throw new InstrumentError(`${name}:收起途中一次都沒記到`); if(got.join()!==want) bad.push(`${name}:收起途中面板選中 ${got.join('、')},要 ${want}`) },
      off:async(t,name)=>{ if(!(await h.page.locator(hDay(`2026-12-${t}`)).first().isDisabled())) bad.push(`${name}:12/${t} 還選得到`) }}
    // [情境, 元件, 原本的值, props, 步驟([做什麼, 參數]), 送出的值]
    for(const [name,kind,value,props,steps,calls] of [
      ['時間:第一次的值到了,再選一欄','time','08:00',{},[['h','09'],['m','30'],['accept',0],['see','09:30'],['h','10'],['accept',1],['see','10:30'],['accept',2],['see','10:30']],['09:00','09:30','10:30']],
      ['時間:中途別人改了值','time','08:00',{},[['h','09'],['m','30'],['outside','20:15'],['see','20:15'],['m','45']],['09:00','09:30','20:45']],
      ['時間:收著時別人改了值,打開再連選','time','08:00',{},[['close'],['outside','20:15'],['open'],['see','20:15'],['m','45'],['h','09'],['see','09:45'],['accept',0],['see','09:45']],['20:45','09:45']],
      ['時間:還沒存完就收起,存完後別人又改,再打開','time','08:00',{},[['h','09'],['close'],['accept',0],['outside','20:15'],['open'],['see','20:15'],['m','30']],['09:00','20:30']],
      ['時間:產品不收,收起再打開','time','08:00',{},[['h','09'],['see','09:00'],['close'],['open'],['see','08:00'],['m','30']],['09:00','08:30']],
      ['時間:還沒存完就收起,收起途中還是剛選的','time','08:00',{},[['h','09'],['watch'],['close'],['kept','09:00']],['09:00']],
      ['日期:選了就收起,收起途中還是剛選的','date','2026-12-25',{},[['watch'],['d','26'],['kept','2026-12-26']],['2026-12-26']],
      ['日期加時間:連選時、分','date',day,dt,[['h','05'],['m','30'],['see','05:30'],['accept',0],['see','05:30'],['h','06']],[at(25,'05:00'),at(25,'05:30'),at(25,'06:30')]],
      ['日期加時間:選日再選時,原本是空的','date',null,dt,[['d','26'],['h','05']],[at(26,'00:00'),at(26,'05:00')]],
      ['日期加時間:中途別人改了值','date',day,dt,[['h','05'],['outside',at(27,'20:15')],['see','20:15'],['m','45']],[at(25,'05:00'),at(27,'20:45')]],
      ['日期加時間:產品不收,收起再打開','date',day,dt,[['h','05'],['close'],['open'],['see','08:00'],['m','30']],[at(25,'05:00'),at(25,'08:30')]],
      ['日期加時間:打字送出後在面板選時','date',day,{...dt,typeable:true},[['type','2026-12-27 10:15'],['open'],['h','05']],[at(27,'10:15'),at(27,'05:15')]],
      ['區間帶時間:連選時、分','range',[day,end],dt,[['h','05'],['m','30'],['see','05:30'],['accept',0],['see','05:30'],['h','06']],[[at(25,'05:00'),end],[at(25,'05:30'),end],[at(25,'06:30'),end]]],
      ['區間帶時間:中途別人改了值,再選','range',[day,end],dt,[['outside',[at(24,'20:15'),at(29,'21:00')]],['see','20:15'],['m','45']],[[at(24,'20:45'),at(29,'21:00')]]],
      ['區間只選日期:起日還沒存完就選迄日','range',null,{},[['d','10'],['off','05'],['d','12']],[['2026-12-10',null],['2026-12-10','2026-12-12']]],
    ]){
      await h.show({kind,value,take:'late',props:{locale:'en-GB',...props}}); await h.d.click(kind==='range'?'#field [data-range-end="start"]':hField)
      for(const [what,arg] of steps) await act[what](arg,name)
      const s=await h.state(); if(JSON.stringify(s.calls)!==JSON.stringify(calls)) bad.push(`${name}:送出 ${JSON.stringify(s.calls)},要 ${JSON.stringify(calls)}`)
    }
    return bad.join(';')||null }},
  'H-lock-draft':{title:'改到一半變成停用、唯讀、檢視再恢復:沒送出的字、沒按「確定」的日子都放棄 —— 鎖著時與恢復後都是真的值,進去再離開也不送(日期、日期加時間、區間、數字、連結、檔案檢視器的說明)',run:async(h)=>{
    const bad=[],typeable=true,DAY='2026-07-05',TIME='2026-07-05T14:30:00',LOCKS=[['停用',{disabled:true}],['唯讀',{mode:'readonly'}],['檢視',{mode:'view'}]]
    const shown=()=>h.page.evaluate(()=>{ const f=document.querySelector('#field'),i=f.querySelector('input:not([type="hidden"])'); return (i?i.value:f.innerText.replace(/\s+/g,' ').trim())+(f.querySelector('[aria-invalid="true"]')?' 標錯':'') })
    const lock=async(props)=>{ await h.page.evaluate((p)=>window.__props(p),props); await h.d.settle() }
    const type=(text,then)=>async()=>{ await h.d.focus('#field input'); await h.d.press('ControlOrMeta+a'); await h.d.type(text); if(then) await h.d.press(then) }
    const compose=async()=>{ await h.d.focus('#field input'); await h.d.press('ControlOrMeta+a'); await (await h.page.context().newCDPSession(h.page)).send('Input.imeSetComposition',{text:'2026/07/09',selectionStart:10,selectionEnd:10}) }
    const pick=(at)=>async()=>{ await h.d.click(at); await h.d.click(hDay('2026-07-20')) }
    let at=0
    for(const [what,spec,act] of [
      ['打別天',{kind:'date',value:DAY,props:{typeable}},type('2026/07/09')],['打別天',{kind:'date',value:DAY,props:{typeable}},type('2026/07/09')],['打錯標紅',{kind:'date',value:DAY,props:{typeable}},type('abc','Enter')],
      ['日期加時間打別天',{kind:'date',value:TIME,props:{typeable,showTime:true}},type('2026/07/09 09:00')],['面板選了沒確定',{kind:'date',value:TIME,props:{showTime:true}},pick(hField)],['區間選了沒確定',{kind:'range',value:[DAY,'2026-07-08'],props:{needConfirm:true}},pick('#field [data-range-end="end"]')],
      ['數字打錯',{kind:'number',value:5},type('abc')],['連結改網址',{kind:'link',value:'https://acme.com'},async()=>{ await h.d.click('#field button'); await type('beta.com')() }],['空的連結打網址',{kind:'link'},type('beta.com')]]){
      const [how,props]=LOCKS[at++%3]; await h.show(spec); const own=await shown(); await act(); if(await shown()===own) throw new InstrumentError(`${what}:字沒有改到,這一格沒量到`)
      await lock(props); const locked=await shown(); await lock({disabled:false,mode:undefined}); const back=await shown()
      if(spec.props?.typeable||spec.kind==='number'||own===''){ await h.d.focus('#field input'); await h.d.press('Tab') } const {calls}=await h.state()
      if(locked!==(own||'-')||back!==own||calls.length) bad.push(`${what},${how}:鎖著時「${locked}」、恢復後「${back}」、送出 ${JSON.stringify(calls)},要「${own}」、不送`)
    }
    // 還沒選日、先選的時間也一樣:恢復後面板從 00:00 起
    for(const kind of ['date','range']){ await h.show({kind,rule:'today',props:{showTime:true,locale:'en-GB'}}); await h.d.click(kind==='range'?'#field [data-range-end="start"]':hField); await h.d.click(hOption('時','03')); if(await h.selected('時')!=='03') throw new InstrumentError('先選的時間沒有反白,這一格沒量到')
      await lock({disabled:true}); await lock({disabled:false}); const hour=await h.selected('時'); if(hour!=='00') bad.push(`${kind==='range'?'區間':'單日'}先選了 3 點、還沒選日就停用:恢復後面板停在 ${hour} 點`) }
    // 組字到一半就停用:瀏覽器也不送「組字結束」,恢復後照樣打得進、送得出
    await h.show({kind:'date',value:DAY,props:{typeable}}); await compose(); await lock({disabled:true}); await lock({disabled:false}); await h.d.focus('#field input'); await h.d.press('End'); await h.d.press('Backspace'); await h.d.type('9'); await h.d.press('Tab')
    if(await h.expect(['2026-07-09'],'')) bad.push(`組字到一半停用,恢復後改字離開:${JSON.stringify((await h.state()).calls)}`)
    // 檔案檢視器的說明:變唯讀時還是同一個輸入框、焦點還在
    const note='[role="dialog"] textarea',text=()=>h.page.locator(note).inputValue()
    await h.show({kind:'viewer',value:'合約正本'}); await h.d.press('i'); await h.d.focus(note); await h.d.type('改'); if(await text()==='合約正本') throw new InstrumentError('說明欄沒有改到,這一格沒量到')
    await lock({mode:'readonly'}); const locked=await text(); await lock({mode:undefined}); const back=await text(); await h.d.press('Tab'); const {calls}=await h.state()
    if(locked!=='合約正本'||back!=='合約正本'||calls.length) bad.push(`檢視器的說明變唯讀:鎖著時「${locked}」、恢復後「${back}」、送出 ${JSON.stringify(calls)}`)
    // 焦點一直在框裡、說明換了兩次(一次在唯讀期間,或正在改時先換了才變唯讀):都跟著換,離開不送 —— 沒打字卻把前一份送出去會蓋掉新的
    const put=async(v)=>{ await h.page.evaluate((x)=>window.__setValue(x),v); await h.d.settle() }
    for(const order of ['唯讀期間換了','改到一半先換了、才變唯讀']){ await h.show({kind:'viewer',value:'甲'}); await h.d.press('i'); await h.d.focus(note); if(order!=='唯讀期間換了'){ await h.d.type('改'); await put('乙') }
      await lock({mode:'readonly'}); if(order==='唯讀期間換了') await put('乙'); await lock({mode:undefined}); const first=await text(); await put('丙'); const second=await text(); await h.d.press('Tab'); const {calls}=await h.state()
      if(first!=='乙'||second!=='丙'||calls.length) bad.push(`檢視器的說明${order}:恢復後「${first}」、再換一次「${second}」、離開送出 ${JSON.stringify(calls)},要「乙」「丙」、不送`) }
    return bad.join(';')||null }},
  'H-lock-inline':{title:'就地編輯改到一半變成不能改:當下回到檢視、一個字都不送,恢復後看到的是真的值、照樣改得了、送得出(文字、日期加時間、行事曆事件詳情的標題與空的說明)',run:async(h)=>{
    const bad=[],TIME='2026-07-05T14:30:00',detail='[data-calendar-event-detail]'
    const lock=async(mode)=>{ await h.page.evaluate((m)=>window.__props({mode:m}),mode); await h.d.settle() }
    const now=async(root)=>({editing:await h.page.locator(`${root} [data-editing]:not([data-editing="false"])`).count(),text:(await h.page.locator(root).innerText()).replace(/\s+/g,' '),calls:(await h.state()).calls})
    const enter=async(root,name)=>{ await h.d.click(`${root} button[aria-label="編輯 ${name}"]`); await h.d.settle() }
    const type=(text)=>async()=>{ await h.d.press('ControlOrMeta+a'); await h.d.type(text) }
    for(const [what,spec,root,name,own,act,typed] of [
      ['文字',{kind:'inline',value:'合約初稿'},'#field','名稱','合約初稿',type('合約定稿'),'合約定稿'],
      ['日期加時間選了沒確定',{kind:'inline',value:TIME,props:{date:true}},'#field','名稱',TIME,async()=>h.d.click(hDay('2026-07-20'))],
      ['行事曆標題',{kind:'month',value:'季度檢討'},detail,'標題','季度檢討',type('年度檢討'),'年度檢討'],
      ['行事曆空的說明',{kind:'month',value:'季度檢討'},detail,'說明','季度檢討',type('帶報表'),'帶報表']]){
      await h.show(spec); if(root===detail){ await h.d.click('[data-calendar-event-id="e"]'); await h.d.settle() }
      await enter(root,name); await act(); if(!(await now(root)).editing) throw new InstrumentError(`${what}:沒有進編輯,這一格沒量到`)
      await lock('readonly'); const locked=await now(root); await lock(undefined); const back=await now(root)
      for(const [when,s] of [['鎖著時',locked],['恢復後',back]]) if(s.editing||!s.text.includes(own)||s.calls.length) bad.push(`${what},${when}:${s.editing?'還在編輯':'檢視'}、畫的是「${s.text.slice(0,40)}」、送出 ${JSON.stringify(s.calls)},要回到檢視、「${own}」、不送`)
      if(!typed||back.editing) continue
      await enter(root,name); await act(); await h.d.press('Enter'); if(name==='說明') await h.d.press('Control+Enter'); await h.d.settle(); const {calls}=await now(root); if(calls.length!==1||String(calls[0]).trim()!==typed) bad.push(`${what},恢復後再改一次按 Enter:送出 ${JSON.stringify(calls)},要「${typed}」一次`)
    }
    return bad.join(';')||null }},
  'H-clear-focus':{title:'離開輸入框時框裡剛好清空(只剩空白、刪光):焦點停在 × 上、不掉到頁面,離開 × 才收;停在 × 上時停用再恢復,空欄沒有 ×',run:async(h)=>{
    const bad=[]; const at=()=>h.page.evaluate(()=>{ const e=document.activeElement; return {focus:e===document.body?'頁面':e.closest('[data-field-clear]')?'×':e.closest('#error-sample')?'下一格':e.id||e.tagName.toLowerCase(),clear:!!document.querySelector('#field [data-field-clear]')} })
    for(const [value,typed] of [['','   '],['2026-07-15','   '],['2026-07-15','']]){
      const open=async()=>{ await h.show({kind:'date',value,props:{typeable:true,clearable:true}}); await h.d.focus('#field input'); await h.d.press('ControlOrMeta+a'); await h.d.press('Delete'); if(typed) await h.d.type(typed) }
      const want=async(step,focus,clear)=>{ const s=await at(); if(s.focus!==focus||s.clear!==clear) bad.push(`原本「${value}」打「${typed}」,${step}:焦點在${s.focus}、${s.clear?'有':'沒有'} ×,要在${focus}、${clear?'有':'沒有'} ×`) }
      await open(); await h.d.press('Tab'); await h.d.settle(); await want('Tab','×',true)
      await h.d.press('Tab'); await h.d.settle(); await want('再 Tab','下一格',false)
      await open(); await h.d.press('Tab'); await h.d.settle(); await h.d.press('Enter'); await h.d.settle(); { const s=await at(); if(s.clear||!(await h.page.evaluate(()=>document.activeElement.matches('#field input')))) bad.push(`原本「${value}」打「${typed}」,在 × 上按 Enter:焦點在${s.focus}、${s.clear?'有':'沒有'} ×,要回輸入框、沒有 ×`) }
      await open(); await h.d.press('Shift+Tab'); await h.d.settle(); await want('Shift+Tab','before',false)
      await open(); await h.d.press('Tab'); await h.d.settle(); for(const disabled of [true,false]){ await h.page.evaluate((v)=>window.__props({disabled:v}),disabled); await h.d.settle() } await want('停在 × 上時停用再恢復','頁面',false)
    }
    return bad.join(';')||null }},
  'H-typed-partial':{title:'只有一段或只有年月、不存在、或換了時區就差一天的字:標錯、不送 onChange',run:async(h)=>{
    const bad=[]
    for(const typed of ['5','abc 5','2026','2026-07','2026/05','Mar 2026','02/30/2026','2026 2 30','Feb 30, 26','2/30','2/29','13/1','7/15/2','7/15:30','31/12/2026','10:30 5/20','10:30 2026/05','2026/07/15, 25:99','May 20 2026 10:75','Thu, 12 Mar 2026 23:00:00 GMT']){ const s=await h.typed(typed); if(s.calls.length||!s.invalid) bad.push(`「${typed}」→ ${JSON.stringify(s.calls)}${s.invalid?'':' 沒標錯'}`) }
    return bad.join(';')||null }},
  'H-typed-no-year':{title:'只打月和日 → 補今年,Enter 或離開後框裡馬上是完整的年月日;日月先後照框裡、框裡看不出來的照語系只寫月日的寫法、可以接時間;不可選的日子、不是西曆的語系照樣標錯',run:async(h)=>{
    const bad=[], D='2026-07-15', T={showTime:true}, gb={locale:'en-GB'}
    for(const [typed,want,shown,props,rule] of [
      ['7/15',D,'2026/07/15'],['7-15',D,'2026/07/15'],['7月15日',D,'2026/07/15'],['Jul 15',D,'2026/07/15'],['15 July',D,'2026/07/15'],['７/１５',D,'2026/07/15'],['2026年7月15日',D,'2026/07/15'],['7/15',D,'07/15/2026',{locale:'en-US'}],
      ['15/7',D,'15/07/2026',gb],['Jul 15',D,'15/07/2026',gb],['15. Juli',D,'15.07.2026',{locale:'de-DE'}],['7/15',null,'7/15',gb],
      ['1/7','2026-07-01','2026-07-01',{locale:'sv-SE'}],['1/7','2026-01-07','01/07/2026',{locale:'es-PR'}],['1/7','2026-01-07','2026/01/07'], // 年在前的看只寫月日時的先後,年在後的照框裡(es-PR 只寫月日時是日在前;例子要挑 Chromium 有帶的語系,mt-MT 沒帶、退回英文)
      ['7/15 14:30',D+'T14:30:00',null,T],['7/15 下午2:30',D+'T14:30:00',null,{...T,locale:'zh-TW'}],['7月15日 下午2:30',D+'T14:30:00',null,{...T,locale:'zh-TW'}],['Jul 15, 2:30 PM',D+'T14:30:00',null,{...T,locale:'en-US'}],['7/15',D+'T00:00:00',null,T],['7/15 25:99',null,'7/15 25:99',T],
      ['12/22',null,'12/22',{},'today'],['5/7',null,'5/7',{locale:'th-TH'}],
    ]) for(const key of ['Enter','Tab']){
      const s=await h.typed(typed,props,rule,key); const text=await h.text()
      if(JSON.stringify(s.calls)!==JSON.stringify(want?[want]:[])||s.invalid===!!want||(shown!==null&&text!==shown)) bad.push(`${props?.locale??'預設'}「${typed}」按 ${key} → ${JSON.stringify(s.calls)}${s.invalid?' 標錯':''}、框裡「${text}」,要 ${want??'標錯'}${shown===null?'':`、框裡「${shown}」`}`)
    }
    return bad.join(';')||null }},
  'H-typed-hidden-year':{title:'框裡沒寫出年的欄位(產品只寫月和日)只打月和日:原本有值沿用那一年、不悄悄換成今年;沒有值才補今年。框裡看得到年的一律今年',run:async(h)=>{
    const bad=[], md={formatOptions:{month:'2-digit',day:'2-digit'}}
    for(const [value,typed,want,shown,props] of [
      ['2025-07-15','07/16','2025-07-16','07/16',md],['2024-02-28','2/29','2024-02-29','02/29',md],['2025-07-15','2027/07/16','2027-07-16','07/16',md],['','07/16','2026-07-16','07/16',md],['2025-07-15','01/07','2025-07-01','01/07',{...md,locale:'en-ZA'}],['2025-07-15','07/01','2025-07-01','07/01',{formatOptions:{month:'numeric',day:'numeric'},locale:'en-ZA'}],
      ['2025-07-15T09:00:00','07/16 14:30','2025-07-16T14:30:00',null,{...md,showTime:true}],['2025-07-15','7/16','2026-07-16','2026/07/16',{}],
    ]) for(const key of ['Enter','Tab']){
      await h.show({kind:'date',value,props:{typeable:true,...props}}); await h.d.focus('#field input'); await h.d.press('ControlOrMeta+a'); await h.d.type(typed); await h.d.press(key)
      const s=await h.state(), text=await h.text()
      if(JSON.stringify(s.calls)!==JSON.stringify([want])||s.invalid||(shown!==null&&text!==shown)) bad.push(`原本「${value}」打「${typed}」按 ${key} → ${JSON.stringify(s.calls)}${s.invalid?' 標錯':''}、框裡「${text}」,要 ${want}${shown===null?'':`、框裡「${shown}」`}`)
    }
    return bad.join(';')||null }},
  'H-error-border':{title:'打錯格式、打進不可選的日子:外框跟 error 同色',run:async(h)=>{
    const bad=[]
    for(const [typed,rule] of [['2026-13-45'],['2026-12-22','today']]){ const s=await h.typed(typed,{},rule); if(!s.invalid||s.border!==s.errorBorder) bad.push(`「${typed}」invalid=${s.invalid} 外框 ${s.border},錯誤樣本 ${s.errorBorder}`) }
    return bad.join(';')||null }},
  'H-now-step':{title:'日期加時間「此刻」對齊步進(12:39:45、步進 15 → 12:45:00),時間欄有一格選中',run:async(h)=>{
    await h.show({kind:'date',props:{showTime:true,locale:'en-GB',minuteStep:15}}); await h.d.click(hField); await h.d.click(hButton('此刻'))
    const minute=await h.selected('分'); await h.d.click(hButton('確定')); return h.expect(['2026-12-22T12:45:00'],minute==='45'?null:`分欄選中「${minute}」`) }},
  'H-time-first':{title:'今天不可選、還沒選日先選時間:不拿今天湊值;選了日才成立、時間留著',run:async(h)=>{
    await h.show({kind:'date',rule:'today',props:{showTime:true,locale:'en-GB'}}); await h.d.click(hField); await h.d.click(hOption('時','03'))
    const early=await h.page.locator(hButton('確定')).isDisabled(); const hour=await h.selected('時')
    await h.d.click(hDay('2026-12-23')); await h.d.click(hButton('確定')); return h.expect(['2026-12-23T03:00:00'],early&&hour==='03'?null:`選時之後確定鈕停用=${early}、時欄選中「${hour}」`) }},
  'H-no-confirm':{title:'不需確認的日期加時間:先選日再選時 → 時間寫在選的那天,不是今天',run:async(h)=>{
    await h.show({kind:'date',props:{showTime:true,needConfirm:false,locale:'en-GB'}}); await h.d.click(hField); await h.d.click(hDay('2026-12-25')); await h.d.click(hOption('時','05'))
    return h.expect(['2026-12-25T00:00:00','2026-12-25T05:00:00']) }},
  'H-done-button':{title:'面板右下那顆:帶時間的單日、區間不論需不需要確認,都跟時間欄的「確定」同字、同底色、同框;不需確認時沒選也按得到,按了只收起、不再送值',run:async(h)=>{
    const look=()=>h.page.evaluate(()=>{ const b=[...document.querySelectorAll('[data-radix-popper-content-wrapper] button')].at(-1); if(!b) return null
      const c=getComputedStyle(b); return `「${b.textContent.trim()}」底 ${c.backgroundColor} 字 ${c.color} 框 ${c.borderTopWidth} ${c.borderTopColor}${b.disabled||b.getAttribute('aria-disabled')==='true'?' 停用':''}` })
    await h.show({kind:'time',value:'14:30'}); await h.d.click(hField); const want=await look(); await h.d.press('Escape')
    const day='2026-12-25T14:30:00', bad=[]
    for(const [name,kind,value,needConfirm] of [['單日不需確認','date',day,false],['單日不需確認、沒選','date',null,false],['區間不需確認','range',[day,'2026-12-26T14:30:00'],false],['區間不需確認、沒選','range',null,false],['單日要確認','date',day,true],['區間要確認','range',[day,'2026-12-26T14:30:00'],true]]){
      await h.show({kind,value,props:{showTime:true,needConfirm}}); await h.d.click(kind==='range'?'#field [data-range-end="start"]':hField)
      const got=await look(); if(got!==want){ bad.push(`${name}:${got},要 ${want}`); continue }
      if(needConfirm) continue
      await h.d.click(hButton('確定')); await h.d.settle(); const s=await h.state(); if(s.open||s.calls.length) bad.push(`${name}按了之後 ${s.open?'還開著':''}${s.calls.length?` 又送出 ${JSON.stringify(s.calls)}`:''}`)
    }
    return bad.join(';')||null }},
  'H-now-words':{title:'面板左下那顆鈕:只選日期(單日、區間)寫「今天」,帶時間寫「此刻」;英文字表 Today / Now',run:async(h)=>{
    const bad=[]
    for(const [name,want,spec] of [
      ['單日','今天',{kind:'date',props:{needConfirm:true}}],['區間','今天',{kind:'range',props:{needConfirm:true}}],['帶時間','此刻',{kind:'date',props:{showTime:true}}],
      ['英文單日','Today',{kind:'date',dict:'en',props:{needConfirm:true}}],['英文區間','Today',{kind:'range',dict:'en',props:{needConfirm:true}}],['英文帶時間','Now',{kind:'date',dict:'en',props:{showTime:true}}],
    ]){ const got=await h.nowWord(spec); if(got!==want) bad.push(`${name}「${got}」,要「${want}」`) }
    return bad.join(';')||null }},
  'H-now-own-words':{title:'產品自己換過這顆鈕的字:只給 now 時兩種面板都照它(labels 勝過英文字表、字表只有 now 也算);給 today 只管只選日期',run:async(h)=>{
    const bad=[]
    for(const [name,want,spec] of [
      ['labels.now 單日','填現在',{kind:'date',props:{needConfirm:true,labels:{now:'填現在'}}}],['labels.now 區間 + 英文字表','填現在',{kind:'range',dict:'en',props:{needConfirm:true,labels:{now:'填現在'}}}],['labels.now 帶時間','填現在',{kind:'date',props:{showTime:true,labels:{now:'填現在'}}}],
      ['字表只有 now 單日','Jetzt',{kind:'date',dict:'nowOnly',props:{needConfirm:true}}],['字表只有 now 區間','Jetzt',{kind:'range',dict:'nowOnly',props:{needConfirm:true}}],
      ['labels.today 單日','選今天',{kind:'date',props:{needConfirm:true,labels:{today:'選今天'}}}],['labels.today 帶時間','此刻',{kind:'date',props:{showTime:true,labels:{today:'選今天'}}}],
    ]){ const got=await h.nowWord(spec); if(got!==want) bad.push(`${name}「${got}」,要「${want}」`) }
    return bad.join(';')||null }},
  'H-open-focus':{title:'打開時焦點直接落在該落的地方(已選那天 / 時間第一欄),中途不被搬到別處:單日、日期時間、區間、區間時間、可打字用 ↓ 打開、時間在對話框裡,單日與區間另在頁面上',run:async(h)=>{
    const bad=[], day='2026-12-10', at=day+'T14:30:00', end='2026-12-18'
    // 側板與對話框是同一套焦點鎖(2026-12-25 三處 × 六種都量過,結果相同),這裡只留對話框,省 CI 時間
    for(const layer of [undefined,'dialog']) for(const [name,kind,value,props,want] of [
      ['單日','date',day,{},day],['日期時間','date',at,{showTime:true},day],['區間','range',[day,end],{},day],['區間時間','range',[at,end+'T10:00:00'],{showTime:true},day],
      ['可打字按 ↓','date',day,{typeable:true},day],['時間','time','14:30',{},'時間欄'],
    ]){
      if(!layer&&!['單日','區間'].includes(name)) continue
      await h.show({kind,value,props,layer}); await h.d.settle(); const root=layer?'#layer-field':'#field'
      await h.page.evaluate(()=>{ window.__trail=[]; window.__track??=document.addEventListener('focusin',(e)=>{ const t=e.target; window.__trail.push(t.closest('[data-day]')?.dataset.day??(t.closest('[data-radix-popper-content-wrapper]')?(t.matches('[role="listbox"]')?'時間欄':t.getAttribute('aria-label')??t.tagName):'欄位')) },true)??true })
      if(props.typeable){ await h.d.focus(root+' input'); await h.d.press('ArrowDown') } else await h.d.click(kind==='range'?root+' [data-range-end="start"]':root+' [data-field-mode]')
      await h.d.settle(); const {trail,active}=await h.page.evaluate(()=>({trail:window.__trail,active:document.activeElement.closest('[data-day]')?.dataset.day??document.activeElement.getAttribute('aria-label')??document.activeElement.tagName}))
      const inside=trail.slice(trail.findIndex((x)=>x!=='欄位')); if(trail.at(-1)!==want||inside.length!==1) bad.push(`${layer??'頁面'} ${name}:停在「${active}」,經過 ${trail.join(' → ')}`)
      await h.d.press('Escape'); await h.d.settle()
    }
    return bad.join(';')||null }},
  'H-range-keys':{title:'區間的兩端:↓、Alt+↓ 打開自己那一端(跟單日同一套鍵),Ctrl+↓ 不接手',run:async(h)=>{
    const bad=[]
    for(const end of ['start','end']) for(const [key,want] of [['ArrowDown',end],['Alt+ArrowDown',end],['Control+ArrowDown',null]]){
      await h.show({kind:'range'}); await h.d.focus(`#field [data-range-end="${end}"]`); await h.d.press(key)
      const got=await h.page.evaluate(()=>document.querySelector('#field [data-active-end]')?.getAttribute('data-range-end')??null); if(got!==want) bad.push(`${end} 按 ${key} 開的是 ${got}`)
    }
    return bad.join(';')||null }},
  'H-range-now':{title:'區間選開始日、結束日已在今天之前:「今天」按不得',run:async(h)=>{
    await h.show({kind:'range',value:[null,'2026-12-01'],props:{needConfirm:true}}); await h.d.click('#field [data-range-end="start"]')
    // 停用鈕帶 aria-disabled,Playwright 會一直等它可按 → force:照樣按在它身上,看值有沒有被寫
    await h.page.click(hButton('今天'),{force:true}); await h.d.settle(); const text=await h.page.locator('#field [data-range-end="start"]').innerText()
    return text.includes('2026')?`開始端被寫成「${text}」`:null }},
  'H-range-time-first':{title:'區間帶時間、今天晚於結束日:先選時間不把開始日寫成今天',run:async(h)=>{
    await h.show({kind:'range',value:[null,'2026-12-01T10:00:00'],props:{showTime:true,locale:'en-GB'}}); await h.d.click('#field [data-range-end="start"]')
    await h.d.click(hOption('時','03')); const text=await h.page.locator('#field [data-range-end="start"]').innerText()
    return text.includes('2026')?`開始端被寫成「${text}」`:null }},
  'H-draft-blur':{title:'可打字的日期加時間:面板裡改了沒按「確定」,點輸入框再點外面 → 不送 onChange',run:async(h)=>{
    await h.show({kind:'date',value:'2026-07-05T14:30:00',props:{typeable:true,showTime:true}}); await h.d.click('#field input'); await h.d.click(hOption('分','45'))
    const draft=await h.text(); await h.d.click('#field input'); await h.page.mouse.click(900,850); await h.d.settle()
    const s=await h.state(); return s.calls.length||!draft.includes('45')||s.open||!s.text.includes('30')?JSON.stringify({草稿:draft,...s}):null }},
  'T-now':{title:'時間欄「此刻」落在停用的時刻按不得、滑過說得出原因;可選時對齊步進',run:async(h)=>{
    await h.show({kind:'time',rule:'noon',props:{locale:'en-GB',minuteStep:15}}); await h.d.click(hField); const off=await h.page.locator(hButton('此刻')).isDisabled()
    if(!off){ await h.d.click(hButton('此刻')); return `停用的時刻仍按得到,送出 ${JSON.stringify((await h.state()).calls)}` }
    await h.page.hover(hButton('此刻'),{force:true}); const why=await h.page.locator('[role="tooltip"]').first().textContent({timeout:3000}).catch(()=>null)
    if(why!=='現在的時間不可選') return `停用時滑過沒有說原因,讀到「${why}」`
    await h.show({kind:'time',props:{locale:'en-GB',minuteStep:15}}); await h.d.click(hField); await h.d.click(hButton('此刻')); return h.expect(['12:45']) }},
  'T-enabled-start':{title:'停用的時刻不寫進值:0 點停用時空值先選分、換了時之後原本的分變成停用',run:async(h)=>{
    await h.show({kind:'time',rule:'zero',props:{locale:'en-GB'}}); await h.d.click(hField); await h.d.click(hOption('分','30')); const a=await h.expect(['01:30'])
    await h.show({kind:'time',rule:'noonHalf',value:'09:30',props:{locale:'en-GB',minuteStep:15}}); await h.d.click(hField); await h.d.click(hOption('時','12')); const b=await h.expect(['12:00'])
    return [a,b].filter(Boolean).join(';')||null }},
  'T-empty-hour':{title:'10 點的分全部停用(時本身沒列進停用):10 點那一格也停用,↓ 由 09 跳到 11、↑ 由 11 跳到 09,停用的時刻一次都不送;秒全部停用的分同一條',run:async(h)=>{
    const bad=[]; const hour='[role="listbox"][aria-label="時"]'
    for(const [value,key,want] of [['09:30','ArrowDown','11:30'],['11:30','ArrowUp','09:30']]){ await h.show({kind:'time',rule:'tenEmpty',value,props:{locale:'en-GB'}}); await h.d.click(hField)
      if(!await h.page.locator(hOption('時','10')).isDisabled()) bad.push('10 點那一格看起來可選')
      await h.d.focus(hour); await h.d.press(key); bad.push(await h.expect([want])) }
    await h.show({kind:'time',rule:'halfEmpty',value:'09:29:00',props:{locale:'en-GB',showSeconds:true}}); await h.d.click(hField); await h.d.focus('[role="listbox"][aria-label="分"]'); await h.d.press('ArrowDown'); bad.push(await h.expect(['09:31:00']))
    return bad.filter(Boolean).join(';')||null }},
  'T-stale-nearest':{title:'只開 9–17 點、手上的值本身就停用(20:15 / 08:15),只改分:時落在往前最近的可選(17),往前沒有才第一個(09);改完那一格的分也停用時同樣往前(17:45 → 17:15);手上的值可選時照舊落到第一個可選的',run:async(h)=>{
    const bad=[]
    for(const [value,column,text,want] of [['20:15','分','00','17:00'],['08:15','分','00','09:00'],['20:15','分','45','17:15'],['16:30','時','17','17:00']]){
      await h.show({kind:'time',rule:'shift',value,props:{locale:'en-GB',minuteStep:15}}); await h.d.click(hField); await h.d.click(hOption(column,text)); const b=await h.expect([want]); if(b) bad.push(`${value} ${column}→${text}:${b}`) }
    return bad.join(';')||null }},
  'T-off-step':{title:'值不在步進上(14:37、步進 15):↓ → 14:45、↑ → 14:30',run:async(h)=>{
    const bad=[]
    for(const [key,want] of [['ArrowDown','14:45'],['ArrowUp','14:30']]){ await h.show({kind:'time',value:'14:37',props:{locale:'en-GB',minuteStep:15}}); await h.d.click(hField); await h.d.focus('[role="listbox"][aria-label="分"]'); await h.d.press(key); bad.push(await h.expect([want])) }
    return bad.filter(Boolean).join(';')||null }},
  'T-dst':{title:'今天是日光節約切換日(紐約 2027-03-14):02:30 照樣寫 2:30 AM',tz:'America/New_York',now:'2027-03-14T12:00:00',run:async(h)=>{
    await h.show({kind:'time',value:'02:30',props:{locale:'en-US'}}); const text=(await h.page.locator(hField).innerText()).replace(/\s/g,' ').trim()
    return text==='2:30 AM'?null:`畫成「${text}」` }},
}
const H_LP='components/TimePicker/use-late-pick.ts', H_DP='components/DatePicker/date-picker.tsx', H_RF='components/DatePicker/range-format.ts', H_TP='components/TimePicker/time-picker.tsx', H_TC='components/TimePicker/time-columns.tsx', H_NOWBTN='components/TimePicker/now-button.tsx', H_NI='components/NumberInput/number-input.tsx', H_LS='components/LinkInput/use-link-draft-sync.ts', H_FV='components/FileViewer/file-viewer.tsx', H_IE='components/InlineEdit/inline-edit.tsx', H_CD='components/Calendar/calendar-detail-state.ts'
/** 每一條造回修前形狀(單一根因);`run` = 這一趟跑哪幾列(該紅的 + 不該紅的鄰居),必須剛好紅 `red` */
const H_MUTANTS=[
  {title:'單日改回日曆自己搶焦點(在對話框裡掉到「上一個月」)',file:H_DP,red:['H-open-focus'],run:['H-no-confirm'],apply:(s)=>replaceOnce(replaceOnce(s,/e\.preventDefault\(\) : focusDayOnOpen\}/,'e.preventDefault() : undefined}'),/defaultMonth=\{panelDate \?\? undefined\}\n/,(m)=>`${m}autoFocus={!typeable || openFocusInGrid}\n`)},
  {title:'區間改回日曆自己搶焦點',file:H_DP,red:['H-open-focus'],run:['H-range-now'],apply:(s)=>replaceOnce(replaceOnce(s,/ +onOpenAutoFocus=\{focusDayOnOpen\}\n/,''),/defaultMonth=\{activeDate \?\? panelStartDate \?\? panelEndDate \?\? undefined\}\n/,(m)=>`${m}autoFocus\n`)},
  {title:'區間的兩端只認 Enter 與空白鍵(修前)',file:H_DP,red:['H-range-keys'],run:['H-range-now'],apply:(s)=>replaceOnce(s,/ if \(isOpenKey\(e\)\) openWithActive\(end, e\)/,'')},
  {title:'格式錯就指到 Field 的錯誤說明(沒有那一行)',file:H_DP,red:['H-error-ref'],run:['H-error-border'],apply:(s)=>replaceOnce(s,/(不指過去\n +'aria-errormessage': ariaErrorMessageProp \?\? \()error \?/,'$1(inputInvalid || error) ?')},
  {title:'字沒改也重新解析(只有給了 format 才擋)',file:H_DP,red:['H-unchanged','H-draft-blur'],run:['H-typed-ok','H-error-border'],apply:(s)=>replaceOnce(replaceOnce(s,/if \(raw === written\)/,'if (format && raw === displayLive)'),/const \{ iso, valid \} = raw === displayLive\n/,'const { iso, valid } = false\n')},
  {title:'拿目前值的寫法比,不是拿元件自己寫的字(產品晚換值時多送一次讀錯的日期)',file:H_DP,red:['H-commit-late'],run:['H-unchanged','H-typed-shown'],apply:(s)=>replaceOnce(s,/if \(raw === written\)/,'if (raw === displayLive)')},
  {title:'先送值、再寫框(onChange 裡移走焦點就送兩次)',file:H_DP,red:['H-commit-late'],run:['H-unchanged','H-typed-shown'],apply:(s)=>replaceOnce(replaceOnce(s,/      writeInput\(formatDateOrDateTime\(iso, .*\n/,''),/      pick\(iso\)\n      setDraft\(iso\)\n/,(m)=>`${m}      writeInput(formatDateOrDateTime(iso, showTime, showSeconds, { formatOptions, locale, format }))\n`)},
  {title:'× 只看產品目前的值(產品晚換值時,剛清掉的日期又回來)',file:H_DP,red:['H-commit-late'],run:['H-clear-focus','H-unchanged'],apply:(s)=>replaceOnce(s,/pick\(null\) \/\/ /,'if (value) pick(null) // ')},
  {title:'按「確定」一律送,沒換日子也送(修前)',file:H_DP,red:['H-commit-late'],run:['H-clear-focus','H-unchanged'],apply:(s)=>replaceOnce(s,/replaceTyped\(draft\); pick\(draft\)/,"replaceTyped(draft); onChange?.(draft ?? '')")},
  {title:'在面板選了、按了確定,框裡還留著打的字(修前)',file:H_DP,red:['H-commit-late'],run:['H-clear-focus','H-unchanged'],apply:(s)=>replaceOnce(s,/if \(typedText\.current\.now !== displayLive\) writeInput\(.*\)\n/,'\n')},
  {title:'面板送出時一律寫框(產品不收,框裡卻換成沒收下的那天)',file:H_DP,red:['H-commit-late'],run:['H-clear-focus','H-unchanged'],apply:(s)=>replaceOnce(s,/if \(typedText\.current\.now !== displayLive\) writeInput/,'writeInput')},
  {title:'晚到的值蓋掉正在打的字(修前)',file:H_DP,red:['H-commit-late'],run:['H-unchanged','H-typed-shown'],apply:(s)=>replaceOnce(s,/if \(typing\) typedText\.current\.held = true\n\s+else writeInput/,'writeInput')},
  {title:'打錯離開後,外面換了值也不換',file:H_DP,red:['H-commit-late'],run:['H-unchanged','H-typed-shown'],apply:(s)=>replaceOnce(s,/ && typedInputRef\.current !== null && typedInputRef\.current === document\.activeElement/,'')},
  {title:'有新的值先等著,改回原本的字離開時不換',file:H_DP,red:['H-commit-late'],run:['H-unchanged','H-typed-shown'],apply:(s)=>replaceOnce(s,/ {6}if \(held && .*\n/,'')},
  {title:'打回目前值的寫法也拿去解析',file:H_DP,red:['H-commit-late'],run:['H-unchanged','H-typed-ok'],apply:(s)=>replaceOnce(s,/const \{ iso, valid \} = raw === displayLive\n/,'const { iso, valid } = false\n')},
  {title:'提交後不把框裡換成顯示寫法(值沒變時字停在打的樣子)',file:H_DP,red:['H-typed-shown'],run:['H-typed-ok','H-unchanged'],apply:(s)=>replaceOnce(s,/writeInput\(formatDateOrDateTime\(iso, showTime, showSeconds, \{ formatOptions, locale, format \}\)\)\n/,'typedText.current.written = raw; setInputInvalid(false)\n')},
  {title:'收著時換值也記一次,多畫一遍(修前)',file:H_LP,red:['H-closed-renders'],run:['H-pick-late'],apply:(s)=>replaceOnce(s,/if \(seen\.open !== open\) setSeen\(open \? \{ open \} : \{ \.\.\.seen, open \}\)/,'if (seen.open !== open || (seen as any).key !== keyOf(value)) setSeen({ ...(open && !seen.open ? {} : seen), open, key: keyOf(value) } as any)')},
  {title:'面板接著產品目前的值改,不接最後選的那個(修前)',file:H_LP,red:['H-pick-late'],run:['H-no-confirm','T-off-step'],apply:(s)=>replaceOnce(s,/seen\.sent && at >= 0 && .* \? seen\.sent\[0\] : value/,'value')},
  {title:'先送的那次到了,面板就換回去(修前)',file:H_LP,red:['H-pick-late'],run:['H-no-confirm','T-off-step'],apply:(s)=>replaceOnce(s,/at >= 0/,'at === 0')},
  {title:'別人改了值,面板不換',file:H_LP,red:['H-pick-late'],run:['H-no-confirm','T-off-step'],apply:(s)=>replaceOnce(s,/ && at >= 0/,'')},
  {title:'收起那一下就換回產品目前的值(收起途中跳回舊的)',file:H_LP,red:['H-pick-late'],run:['H-no-confirm'],apply:(s)=>replaceOnce(s,/open \? \{ open \} : \{ \.\.\.seen, open \}/,'{ open }')},
  {title:'產品不收,收起再打開面板還留著沒收下的',file:H_LP,red:['H-pick-late'],run:['H-no-confirm','T-off-step'],apply:(s)=>replaceOnce(s,/ {2}if \(seen\.open !== open\) setSeen.*\n/,'')},
  {title:'區間的可選範圍照產品目前的值算',file:H_DP,red:['H-pick-late'],run:['H-range-now'],apply:(s)=>replaceOnce(s,/const panelRange = needConfirm \? draft : picked/,'const panelRange = needConfirm ? draft : value ?? [null, null]')},
  {title:'框清空就立刻收 ×(焦點正要去 × 時掉到頁面)',file:H_DP,red:['H-clear-focus'],run:['H-typed-shown'],apply:(s)=>replaceOnce(s,/ \|\| clearHeld\)/,')')},
  {title:'變成不能編輯時,打的字留著(修前)',file:H_DP,red:['H-lock-draft'],run:['H-typed-shown','H-clear-focus'],apply:(s)=>replaceOnce(s,/if \(isEditable && lastDisplayLiveRef\.current === displayLive\) return/,'if (lastDisplayLiveRef.current === displayLive) return')},
  {title:'變成不能編輯時,面板裡沒確定的那天留著(修前)',file:H_DP,red:['H-lock-draft'],run:['H-draft-blur'],apply:(s)=>replaceOnce(s,/ \|\| !isEditable\) setDraft\(value \?\? null\)/,') setDraft(value ?? null)')},
  {title:'區間變成不能編輯時,沒確定的那一段留著(修前)',file:H_DP,red:['H-lock-draft'],run:['H-range-now'],apply:(s)=>replaceOnce(s,/ \|\| !isEditable\) setDraft\(value \?\? \[null, null\]\)/,') setDraft(value ?? [null, null])')},
  {title:'變成不能編輯時,還沒選日先選的時間留著(修前)',file:H_DP,red:['H-lock-draft'],run:['H-time-first','H-range-time-first'],apply:(s)=>replaceOnce(replaceOnce(s,/if \(!open \|\| !isEditable\) setPendingTime\(null\)/,'if (!open) setPendingTime(null)'),/if \(!open \|\| !isEditable \|\| pendingEndRef/,'if (!open || pendingEndRef')},
  {title:'組字到一半被停用,之後一直當成組字中(修前)',file:H_DP,red:['H-lock-draft'],run:['H-typed-ok'],apply:(s)=>replaceOnce(s,/written: text, held: false, composing: false \}/,'written: text, held: false, composing: typedText.current.composing }')},
  {title:'數字欄變成不能編輯時,打的字留著(修前)',file:H_NI,red:['H-lock-draft'],run:[],apply:(s)=>replaceOnce(s,/    if \(draft !== null && resolvedMode !== 'edit'\) setDraft\(null\)\n/,'')},
  {title:'連結欄變成不能編輯時,打的字留著(修前)',file:H_LS,red:['H-lock-draft'],run:[],apply:(s)=>replaceOnce(s,/if \(isEditable && editing && /,'if (editing && ').replace('[value, editing, isEditable]','[value, editing]')},
  {title:'檔案檢視器變唯讀時,沒存的說明留著(修前)',file:H_FV,red:['H-lock-draft'],run:[],apply:(s)=>replaceOnce(replaceOnce(s,/const typing = !readOnly && /,'const typing = '),/\[file\.id, saved, readOnly\]/,'[file.id, saved]')},
  {title:'檔案檢視器變唯讀的當下不對回存著的說明,要等說明換了才對',file:H_FV,red:['H-lock-draft'],run:[],apply:(s)=>replaceOnce(s,/\[file\.id, saved, readOnly\]/,'[file.id, saved]')},
  {title:'檔案檢視器唯讀時畫的當下換字、不記下換成哪一份(第一版的寫法:說明再換一次就把前一份送出去)',file:H_FV,red:['H-lock-draft'],run:[],apply:(s)=>replaceOnce(replaceOnce(replaceOnce(s,/const typing = !readOnly && /,'const typing = '),/\[file\.id, saved, readOnly\]/,'[file.id, saved]'),/if \(draftOf !== file\.id\)/,'if (draftOf !== file.id || (readOnly && draft !== saved))')},
  {title:'就地編輯變成不能改時照樣留在編輯(修前)',file:H_IE,red:['H-lock-inline'],run:[],apply:(s)=>replaceOnce(s,/  useLayoutEffect\(\(\) => \{ if \(editing && !editable\) cancel\(\) \}, \[editing, editable, cancel\]\)\n/,'')},
  {title:'就地編輯變成不能改時只離開編輯、不算結算過:照「卸載就提交」送出去',file:H_IE,red:['H-lock-inline'],run:[],apply:(s)=>replaceOnce(s,/if \(editing && !editable\) cancel\(\)/,'if (editing && !editable) setEditing(false)')},
  {title:'行事曆詳情拿掉不能改的那一欄時,照樣把字送出去(修前)',file:H_CD,red:['H-lock-inline'],run:[],apply:(s)=>replaceOnce(s,/ && latestEditableRef\.current\(latest\.event\)/,'')},
  {title:'行事曆詳情問能不能改時拿舊的那一份問',file:H_CD,red:['H-lock-inline'],run:[],apply:(s)=>replaceOnce(s,/latestEditableRef\.current\(latest/,'isEditable(latest')},
  {title:'停用時不放掉 ×(恢復後空欄還畫著)',file:H_DP,red:['H-clear-focus'],run:['H-typed-shown'],apply:(s)=>replaceOnce(s,/    if \(clearHeld && !isEditable\) .*\n/,'')},
  {title:'× 收不掉(離開 × 之後還留著)',file:H_DP,red:['H-clear-focus'],run:['H-typed-shown'],apply:(s)=>replaceOnce(s,/setClearHeld\(!!clear\?\.contains\(document\.activeElement\)\)/,'void clear')},
  {title:'寬鬆解析沒有守門(缺一段的字照收)',file:H_DP,red:['H-typed-partial'],run:['H-typed-ok','H-unchanged'],apply:(s)=>replaceOnce(s,/const parsed = typedFallbackDate\([^\n]*\n/,'const parsed = isNaN(new Date(trimmed).getTime()) ? null : new Date(trimmed)\n')},
  {title:'只打月和日標錯(修前)',file:H_DP,red:['H-typed-no-year'],run:['H-typed-ok','H-typed-partial'],apply:(s)=>replaceOnce(s,/if \(gregorian\) text = withThisYear\([^\n]*/,'')},
  {title:'只打月和日補去年',file:H_RF,red:['H-typed-no-year'],run:['H-typed-ok','H-typed-partial'],apply:(s)=>replaceOnce(s,/new Date\(\)\.getFullYear\(\)\}\//,'new Date().getFullYear() - 1}/')},
  {title:'只打月和日照瀏覽器補 2001 年',file:H_RF,red:['H-typed-no-year'],run:['H-typed-ok','H-typed-partial'],apply:(s)=>replaceOnce(s,/new Date\(\)\.getFullYear\(\)\}\//,'new Date(`${month}/${day}`).getFullYear()}/')},
  {title:'框裡沒寫出年也一律補今年(悄悄換掉原本的年)',file:H_DP,red:['H-typed-hidden-year'],run:['H-typed-no-year'],apply:(s)=>replaceOnce(s,/(withThisYear\(text, .*), opts\.year\)/,'$1)')},
  {title:'框裡看得到年也沿用原值的年',file:H_DP,red:['H-typed-hidden-year'],run:['H-typed-no-year'],apply:(s)=>replaceOnce(s,/year = displayLive\.includes\(own\) \? '' : own/,'year = own')},
  {title:'只打月和日、年寫在最後一律照完整日期的先後(瑞典語「1/7」「1/7/2026」變 1 月 7 日)',file:H_RF,red:['H-typed-no-year','H-typed-locale-order'],run:['H-typed-hidden-year'],apply:(s)=>replaceOnce(s,/full\.formatToParts\(0\)\[0\]\.type === 'year' \? .* : full\)/,'full)')},
  {title:'只打月和日一律照只寫月日的先後(跟框裡年在後的相反)',file:H_RF,red:['H-typed-no-year'],run:['H-typed-hidden-year','H-typed-locale-order'],apply:(s)=>replaceOnce(s,/full\.formatToParts\(0\)\[0\]\.type === 'year' \?/,'true ?')},
  {title:'欄位自己只寫月日時不照它的先後',file:H_RF,red:['H-typed-hidden-year'],run:['H-typed-no-year'],apply:(s)=>replaceOnce(s,/ {2}if \(own\?\.day && .*\n/,'')},
  {title:'不是西曆的語系也補今年',file:H_DP,red:['H-typed-no-year'],run:['H-typed-locale-order'],apply:(s)=>replaceOnce(s,/if \(gregorian\) text = /,'text = ')},
  {title:'分隔與寫法一種一種列(修前)',file:H_DP,red:['H-typed-spellings','H-typed-own-text'],run:['H-typed-ok','H-typed-partial'],apply:(s)=>replaceOnce(s,/const TYPED_FALLBACK_PATTERNS = [\s\S]*? as const\)\n/,`const TYPED_FALLBACK_PATTERNS = [
  [/^(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{4}|\\d{2})(?=$|[\\s,])/, 'mdy'],
  [new RegExp(\`^\${TYPED_LEAD}\${TYPED_MONTH}[.,]?[\\\\s-]+(\\\\d{1,2})(?:,\\\\s*|[\\\\s-]+)(\\\\d{4})(?=$|[\\\\s,])\`, 'iu'), 'mdy'],
  [new RegExp(\`^\${TYPED_LEAD}(\\\\d{1,2})[\\\\s-]+\${TYPED_MONTH}[.,]?[\\\\s-]+(\\\\d{4})(?=$|[\\\\s,])\`, 'iu'), 'dmy'],
] as const\n`)},
  {title:'英文月份旁邊一定要有分隔',file:H_DP,red:['H-typed-spellings'],run:['H-typed-ok','H-typed-partial'],apply:(s)=>replaceOnce(s,/(const TYPED_LOOSE_GAP = "[^"]*)\*"/,'$1+"')},
  {title:'日期前面不能有時間',file:H_DP,red:['H-typed-own-text'],run:['H-typed-ok','H-typed-spellings'],apply:(s)=>replaceOnce(s,/\^\$\{TYPED_LEADING_TIME\}/,'^')},
  {title:'日後面不能有點',file:H_DP,red:['H-typed-spellings'],run:['H-typed-ok'],apply:(s)=>replaceOnce(s,/const TYPED_END = [^\n]*/,"const TYPED_END = '(?=$|[\\\\s,(]|-\\\\d{1,2}:)'")},
  {title:'日在前的語系也照美式讀(修前)',file:H_DP,red:['H-typed-locale-order'],run:['H-typed-spellings'],apply:(s)=>replaceOnce(s,/const dayFirst = [^\n]*/,'const dayFirst = false')},
  {title:'年在前的語系把年寫在最後,一律月在前(修前,瑞典語「1/7/2026」變 1 月 7 日)',file:H_DP,red:['H-typed-locale-order'],run:['H-typed-no-year','H-typed-months'],apply:(s)=>replaceOnce(s,/ \|\| \(typed\[6\]\[2\] && [^\n]*?\)\)\)/,')')},
  {title:'不是西曆的語系只在日寫在前面時才標錯(修前,波斯語「05/07/2026」照美式存成西曆)',file:H_DP,red:['H-typed-locale-order'],run:['H-typed-no-year','H-typed-own-text'],apply:(s)=>replaceOnce(s,/if \(typed && !gregorian\)/,'if (typed && dayBeforeMonth && !gregorian)')},
  {title:'兩位數的年也當成寫在最後(瑞典語「26-07-01」變 2001 年 7 月 26 日)',file:H_DP,red:['H-typed-locale-order'],run:['H-typed-no-year','H-typed-months'],apply:(s)=>replaceOnce(s,/typed\[6\]\[2\] && /,'')},
  {title:'數字前面寫了「月」字仍照日在前讀(vi)',file:H_DP,red:['H-typed-locale-order'],run:['H-typed-own-text'],apply:(s)=>replaceOnce(s,/ && !endsWithMonthWord\([^\n]*/,'')},
  {title:'不先認欄位自己會寫的字',file:H_DP,red:['H-typed-own-text'],run:['H-typed-locale-order'],apply:(s)=>replaceOnce(s,/if \(shown\) return/,'if (shown && !trimmed) return')},
  {title:'打的日期不認全形(修前)',file:H_DP,red:['H-typed-ok'],run:['H-typed-spellings'],apply:(s)=>replaceOnce(s,/toHalfWidth\(input\.trim\(\)\)/,'input.trim()')},
  {title:'只拿換成半形的字比(zh-TW 自己寫的「（日）」認不得)',file:H_DP,red:['H-typed-ok'],run:['H-typed-spellings'],apply:(s)=>replaceOnce(s,/new Set\(\[input\.trim\(\), trimmed\]\)/,'[trimmed]')},
  {title:'兩位數的年不照瀏覽器那一條(落在別的世紀)',file:H_RF,red:['H-typed-own-text'],run:['H-typed-locale-order'],apply:(s)=>replaceOnce(s,/around = Math\.round\(/,'around = -36525 + Math.round(')},
  {title:'佛曆年找不到就往前找到五百多年前',file:H_RF,red:['H-typed-locale-order'],run:['H-typed-own-text'],apply:(s)=>replaceOnce(s,/SHOWN_DAYS_AROUND = 300/,'SHOWN_DAYS_AROUND = 1000')},
  {title:'月份的字不照語系換(fi 11 月被瀏覽器當成 3 月)',file:H_DP,red:['H-typed-months'],run:['H-typed-spellings'],apply:(s)=>replaceOnce(s,/monthWordsToEnglish\(trimmed, opts\.locale, getDateTimeFormatter\)/,'trimmed')},
  {title:'英文月份的寫法一種一種列(修前)',file:H_DP,red:['H-typed-spellings'],run:['H-typed-ok','H-typed-months'],apply:(s)=>replaceOnce(s,/\|dec\)\\\\p\{L\}\*\)'/,"|dec)(?:uary|ruary|ch|il|e|y|ust|t|tember|ober|ember)?)'")},
  {title:'分、秒越界照收',file:H_DP,red:['H-typed-partial'],run:['H-typed-ok'],apply:(s)=>replaceOnce(s,/if \(\/:\[6-9\]\\d\/\.test\(text\)\) return null/,'')},
  {title:'外框不跟打錯的狀態變紅',file:H_DP,red:['H-error-border'],run:['H-typed-partial'],apply:(s)=>replaceOnce(s,/size, error: error \|\| inputInvalid \}/,'size, error }')},
  {title:'日期加時間「此刻」不對齊步進',file:H_DP,red:['H-now-step'],run:['H-time-first'],apply:(s)=>replaceOnce(s,/nowTimeParts\(now, steps\)/,'{ hours: now.getHours(), minutes: now.getMinutes(), seconds: now.getSeconds() }')},
  {title:'單日:今天不可選仍拿今天湊值',file:H_DP,red:['H-time-first'],run:['H-range-time-first','H-no-confirm'],apply:(s)=>replaceOnce(s,/if \(!panelDate && todayUnavailable\) \{ setPendingTime\(time\); return \}/,'')},
  {title:'單日:時間欄讀草稿(不需確認時拿不到剛選的日)',file:H_DP,red:['H-no-confirm'],run:['H-time-first','H-now-step'],apply:(s)=>replaceOnce(s,/combineDateAndTime\(panelDate \?\? new Date\(\), time\)/,'combineDateAndTime(isoToDate(draft) ?? new Date(), time)')},
  {title:'單日只選日期仍寫「此刻」',file:H_DP,red:['H-now-words','H-now-own-words'],run:['H-now-step'],apply:(s)=>replaceOnce(s,/label=\{showTime \? labels\.now : labels\.today\}/,'label={labels.now}')},
  {title:'區間只選日期仍寫「此刻」',file:H_DP,red:['H-now-words'],run:['H-now-own-words'],apply:(s)=>replaceOnce(s,/unavailable=\{isDayDisabled\(new Date\(\)\)\} label=\{labels\.today\}/,'unavailable={isDayDisabled(new Date())} label={labels.now}')},
  {title:'單日不需確認時又是灰框「關閉」',file:H_DP,red:['H-done-button'],run:['H-no-confirm'],apply:(s)=>replaceOnce(s,/<Button variant="primary" size="sm" onClick=\{needConfirm \? handleConfirm : \(\) => setOpen\(false\)\} disabled=\{needConfirm && !draft\}>\{labels\.confirm\}<\/Button>/,'<Button variant={needConfirm ? "primary" : "tertiary"} size="sm" onClick={needConfirm ? handleConfirm : () => setOpen(false)} disabled={needConfirm && !draft}>{needConfirm ? labels.confirm : "關閉"}</Button>')},
  {title:'區間要確認時的「確定」變成灰框',file:H_DP,red:['H-done-button'],run:['H-range-now'],apply:(s)=>replaceOnce(s,/<Button\n\s*variant="primary"\n\s*size="sm"\n\s*\/\/ 不需確認時只收起面板,同單日那一顆/,'<Button variant={needConfirm ? "tertiary" : "primary"} size="sm"')},
  {title:'區間不需確認時按「確定」又送一次值',file:H_DP,red:['H-done-button'],run:['H-range-now'],apply:(s)=>replaceOnce(s,/\/\/ 不需確認時只收起面板,同單日那一顆\n\s*onClick=\{needConfirm \? handleConfirm : \(\) => setOpen\(false\)\}/,'onClick={() => { onChange?.(draft); setOpen(false) }}')},
  {title:'產品只給了 now,只選日期時還是冒出預設的字',file:H_DP,red:['H-now-own-words'],run:['H-now-words'],apply:(s)=>replaceOnce(s,/return \{ \.\.\.labels, today \}/,'return labels')},
  {title:'區間「今天」只看不可選清單、不看順序',file:H_DP,red:['H-range-now'],run:['H-range-time-first'],apply:(s)=>replaceOnce(s,/unavailable=\{isDayDisabled\(new Date\(\)\)\}/,'unavailable={Boolean(disabledDate?.(new Date()))}')},
  {title:'區間:今天不可選仍拿今天湊值',file:H_DP,red:['H-range-time-first'],run:['H-time-first','H-range-now'],apply:(s)=>replaceOnce(s,/if \(!activeDate && isDayDisabled\(new Date\(\)\)\) \{ setPendingTime\(time\); return \}/,'')},
  {title:'時間欄「此刻」不看停用',file:H_TP,red:['T-now'],run:['T-enabled-start'],apply:(s)=>replaceOnce(replaceOnce(replaceOnce(s,/unavailable=\{nowUnavailable\}/,'unavailable={false}'),/if \(isTimeDisabled\(next, disabledAt, showSeconds\)\) return\n/,'\n'),/      commitDraft\(next\)\n      setOpen\(false\)/,'      onChange?.(timePartsToString(next, showSeconds))\n      setOpen(false)')},
  {title:'時間欄「此刻」停用時不說原因',file:H_NOWBTN,red:['T-now'],run:['T-enabled-start'],apply:(s)=>replaceOnce(s,/<TooltipContent>\{reason\}<\/TooltipContent>/,'')},
  {title:'時間欄把停用的時刻寫出去',file:H_TP,red:['T-enabled-start'],run:['T-now','T-off-step'],apply:(s)=>replaceOnce(replaceOnce(s,/const next = toEnabledTime\(picked, disabledAt, \{ minuteStep, secondStep, showSeconds, from: draft \}\)/,'const next = picked'),/return toEnabledTime\(zero, disabledAt, \{ minuteStep, secondStep, showSeconds \}\) \?\? zero/,'return zero')},
  {title:'手上的值停用時落到第一個可選的,不找最近的',file:H_TP,red:['T-stale-nearest'],run:['T-enabled-start','T-empty-hour'],apply:(s)=>replaceOnce(s,/showSeconds, from: draft \}/,'showSeconds }')},
  {title:'沒有時刻可用的那一格沒算停用',file:H_TP,red:['T-empty-hour'],run:['T-enabled-start','T-off-step'],apply:(s)=>replaceOnce(s,/return withEmptySlotsDisabled\(\(parts\) => \{/,'return ((read) => read)((parts) => {')},
  {title:'欄內方向鍵用格子的位置比(值不在步進上就跳到第一格)',file:H_TC,red:['T-off-step'],run:['T-enabled-start'],apply:(s)=>replaceOnce(s,/values\.find\(\(v\) => v > selected && /,'values.find((v, i) => i > values.indexOf(selected) && ')},
  {title:'時刻借今天來寫',file:H_TP,red:['T-dst'],run:['T-off-step'],apply:(s)=>replaceOnce(s,/new Date\(2000, 0, 1, parts\.hours, parts\.minutes, parts\.seconds\)/,'new Date(new Date().setHours(parts.hours, parts.minutes, parts.seconds, 0))')},
]
/** H 段與 G 段的對照組彼此獨立:分給幾個瀏覽器同時做(這支幾乎都在等版面靜止,一個瀏覽器用不到一成 CPU);結果照原本的順序印 */
// 幾乎都在等畫面靜止:四條同時跑時整台 4 核只用 12%(2026-12-30 本機),所以條數照核心數的三倍開、最多 12。
// `--source` 給範圍內最新依賴那條 lane 用,旁邊同時還有別支閘,照共用預設。
const LANES=lanesFromArgs(process.argv,process.argv.includes('--source')?DEFAULT_BROWSER_LANES:DEFAULT_BROWSER_LANES*3)
/** 每件工作花幾秒(計時那一行印最久的幾件) */
const spent=[]
// 每件工作自己開、自己關瀏覽器(時區、起始腳本各不同),前一件留下的東西帶不到下一件
const inLanes=(items,run,nameOf)=>runLanes({items,lanes:LANES,openLane:async()=>null,closeLane:async()=>{},run:async(item)=>{ const t=Date.now(); try { return await run(item) } finally { spent.push([nameOf(item),Date.now()-t]) } }})
let hCss=null,hBase=null
const bundleH=(mutate)=>bundleDsHarness({root:H_ROOT,harness:H_HARNESS,harnessName:'datepicker-values.tsx',mutate})
/** 跑指定的列(同一時區共用一個瀏覽器);回 { 列: null | 不符的說明 } */
async function runH(ids,mutant,steps){
  const css=await (hCss??=compileDsCss({root:H_ROOT,extraSources:[H_HARNESS]}))
  const mutate=mutant?mutantFor(H_ROOT,mutant.file,mutant.apply):undefined
  const code=await (mutate?bundleH(mutate):(hBase??=bundleH())); mutate?.assertApplied()
  const res={}
  for(const tz of [...new Set(ids.map(id=>H_ROWS[id].tz??'Asia/Taipei'))]){
    const b=await launchBrowserOrSkip()
    try {
      const page=await b.newPage({viewport:{width:1280,height:900},timezoneId:tz})
      const mine=ids.filter(id=>(H_ROWS[id].tz??'Asia/Taipei')===tz)
      await page.goto('about:blank')
      // 只凍住「現在」,計時器照走(Date.now 固定;動畫與 Radix 的延遲不受影響)
      const offset=await page.evaluate((iso)=>new Date(iso).getTime(),H_ROWS[mine[0]].now??H_NOW)
      await page.clock.setFixedTime(offset)
      const {pageErrors}=await mountHarness(page,code,'#before'),watch=watchPage(page,pageErrors); await page.addStyleTag({content:css})
      const seen=await page.evaluate(()=>({tz:Intl.DateTimeFormat().resolvedOptions().timeZone,now:new Date().toString()}))
      if(seen.tz!==tz) throw new InstrumentError(`時區沒套上:要 ${tz},頁面是 ${seen.tz}`)
      const d=makeDriver(page); let key=0
      const h={page,d,
        show:async(spec)=>{ await page.mouse.move(0,0); await page.evaluate((s)=>window.__show(s),{...spec,key:++key}); await d.waitFor(`() => !!document.querySelector('${hField}')`,'欄位'); },
        text:()=>page.locator('#field input').inputValue(),
        selected:(column)=>page.evaluate((c)=>document.querySelector(`[role="listbox"][aria-label="${c}"] [aria-selected="true"]`)?.textContent.trim()??null,column),
        state:()=>page.evaluate((f)=>{ const input=document.querySelector('#field input'); const border=(el)=>getComputedStyle(el).borderTopColor
          return {calls:window.__calls,open:!!document.querySelector('[data-radix-popper-content-wrapper]'),text:input?.value??null,invalid:input?.getAttribute('aria-invalid')==='true',border:border(document.querySelector(f)),errorBorder:border(document.querySelector('#error-sample [data-field-mode]'))} },hField),
        typed:async(text,props={},rule,key='Tab')=>{ await h.show({kind:'date',rule,props:{typeable:true,...props}}); await d.focus('#field input'); await d.type(text); await d.press(key); return h.state() },
        // 面板左下那顆鈕的字 = 底列最後一顆(確定)前面那一顆
        nowWord:async(spec)=>{ await h.show(spec); await d.click(spec.kind==='range'?'#field [data-range-end="start"]':hField)
          return page.evaluate(()=>[...document.querySelectorAll('[data-radix-popper-content-wrapper] button')].at(-1)?.previousElementSibling?.textContent.trim()??null) },
        expect:async(want,extra=null)=>{ const {calls}=await h.state(); return JSON.stringify(calls)===JSON.stringify(want)?extra:`送出 ${JSON.stringify(calls)},要 ${JSON.stringify(want)}${extra?`;${extra}`:''}` },
      }
      const walk=async()=>{ for(const id of mine){ try { res[id]=await H_ROWS[id].run(h) } catch(e) { if(e instanceof InstrumentError) throw new InstrumentError(`${id}:${e.message}`); throw e } } }
      await watch.judge(steps?()=>steps(page):walk)
    } finally { await closeBrowserBetweenRounds(b) }
  }
  return res
}
/** H 段整段;回 [說明, 過不過, 細節] 的清單 */
async function sourceSection(selftest){
  const rows=[]
  try {
    // 現況與對照組排在同一列一起做(現況在前);判的順序不變:現況有一列紅,對照組的結果就不算
    const ids=Object.keys(H_ROWS), controls=selftest?mineOf(H_MUTANTS,'H 段'):[]
    const done=await inLanes([...ids,...controls],(it)=>typeof it==='string'?runH([it]):runH([...it.red,...it.run],it),(it)=>typeof it==='string'?it:`對照組「${it.title}」`)
    const base=Object.assign({},...done.slice(0,ids.length)); for(const [id,r] of Object.entries(H_ROWS)) rows.push([`${id} ${r.title}`,base[id]===null,base[id]??''])
    if(selftest&&rows.every(([,ok])=>ok)) for(const [m,res] of controls.map((m,i)=>[m,done[ids.length+i]])){
      const red=Object.keys(res).filter(id=>res[id]!==null)
      rows.push([`對照組「${m.title}」剛好紅 ${m.red.join(' / ')}`,JSON.stringify([...red].sort())===JSON.stringify([...m.red].sort()),red.map(id=>`${id}:${res[id]}`).join(' | ')||'(無)'])
    }
    else if(selftest) rows.push(['selftest:不突變的 H 段就紅了(先修產品,對照組才有意義)',false,''])
    // 頁面丟例外判產品紅、當掉與等不到判沒量到:走這支自己的那一趟驗(只在第 0 片)
    if(selftest&&(!SHARD||SHARD.k===0)){ const wrong=await pageExceptionControl({go:(_,steps)=>runH([Object.keys(H_ROWS)[0]],undefined,steps)}); rows.push(['對照:H 段途中頁面丟例外 = 產品紅,當掉與等不到 = 沒量到',!wrong.length,wrong.join(' | ')]) }
  } catch(e) { if(!(e instanceof InstrumentError)) throw e; console.error(e instanceof PageException?productLine(e):`✗ INSTRUMENT-FAIL H 段:${e.message}`); process.exit(1) }
  return rows
}
const hLine=([t,ok,detail])=>`${ok?'✓':'✗'} ${t}${detail?` | ${detail}`:''}`
if(process.argv.includes('--source')){
  const rows=await sourceSection(process.argv.includes('--selftest')); console.log(rows.map(hLine).join('\n'))
  const bad=rows.filter(([,ok])=>!ok).length; console.log(bad?`\n✗ ${bad} 項未通過`:'\n✓ H 段全部通過'); process.exit(bad?1:0)
}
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
const SELFTEST=process.argv.includes('--selftest')
const hRows=sourceSection(SELFTEST) // H 段不靠 Storybook,跟下面同時跑;結果最後才印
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
    console.error(`✗ ${e.message}`); await closeBrowserBetweenRounds(br); await sv.stop(); process.exit(1)
  }
}
const out=[];let fail=0
// 逐條結果到最後才印;中途以「沒量到」停下的每一條路也要先印已經判過的(產品紅不得被蓋掉)
let printed = false
const printOut = () => { if (printed) return; printed = true; if (out.length) console.log(out.join('\n')) }
process.once('exit',printOut)
// 互動之後等「版面真的停了」(2026-09-25,待辦總帳 C5):lib/launch-browser.mjs 的 settleAfterInteraction ——
// 連續 10 個影格沒有 DOM 變動、沒有進行中的有限長度動畫(浮層開啟動畫、roving focus 的重畫都算)。取代原本
// 點擊 / 按鍵後固定睡 500 / 300 / 250ms:那是「浮層已開、焦點已落定」的代理(M37),慢的機器上會在開啟動畫中途量。
// 等不到靜止 = 儀器失效 exit 1,不是產品裁決。
const settle=async(what)=>{
  const r=await settleAfterInteraction(pg,{frames:10})
  if(r.ok)return
  printOut()
  console.error(`✗ INSTRUMENT-FAIL ${what}:互動之後 ${r.framesWaited} 格內版面沒有靜止(變動 ${r.lateChanges} 次)—— 儀器失效,不是產品裁決`)
  await closeBrowserBetweenRounds(br); await sv.stop(); process.exit(1)
}
const ck=(t,p,d='')=>{out.push(`${p?'✓':'✗'} ${t}${d?' | '+d:''}`);if(!p)fail++}

// A–F 段一個分頁依序做;G 段各組自己開瀏覽器、H 段不靠 Storybook,三邊同時跑,結果照 A–H 的順序印
const storyRows=(async()=>{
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
  if(judgePanel(snap,WANT_ZH).length===0){ console.error(`✗ INSTRUMENT-FAIL 對照組「${name}」沒被 judgePanel 判紅 —— 量不到 12 小時面板`); await closeBrowserBetweenRounds(br); await sv.stop(); process.exit(2) }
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
if(inputs.length<2){ console.error('✗ INSTRUMENT-FAIL TypedInput 範例找不到第二個(showTime)輸入框 —— 範例改了,這段要跟著改'); await closeBrowserBetweenRounds(br); await sv.stop(); process.exit(1) }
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
  console.error(`✗ ${e.message}`); await closeBrowserBetweenRounds(br); await sv.stop(); process.exit(1)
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
    console.error(`✗ ${e.message}`); await closeBrowserBetweenRounds(br); await sv.stop(); process.exit(1)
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
if(!(await pop())||!onSelected){ printOut(); console.error(`✗ INSTRUMENT-FAIL 單日:開日曆後焦點不在已選的那天(日曆 ${await pop()}、在已選日 ${onSelected})—— 量不到「再選已選日」`); await closeBrowserBetweenRounds(br); await sv.stop(); process.exit(1) }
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

})()
storyRows.catch(()=>{}) // 例外留到下面 await 時丟

// ── G) 按下不失焦、開著點不關、點圖示焦點留輸入框、打一半不被驗證、× 清一半的字(2026-12-09,dptype)────────────────
// 規則:field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」;每一流程換一份新文件(整頁導覽),量事件(focusout / 焦點進過日曆)不只量最後狀態。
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
    catch (e) { if (!(e instanceof StoryRenderInstrumentError)) throw e; console.error(`✗ ${e.message}`); await closeBrowserBetweenRounds(br); await sv.stop(); process.exit(1) }
    await gp.evaluate(G_INSTRUMENT,IDX)
    return gp
  }
  const geo=(p)=>p.evaluate((IDX)=>{ const inp=document.querySelectorAll('input')[IDX]; const f=inp.closest('[data-field-mode]'); const ic=f.querySelector('svg.lucide-calendar'); const x=f.querySelector('[data-field-clear] button')
    const c=(el)=>{ if(!el) return null; const r=el.getBoundingClientRect(); return r.width?{x:r.x+r.width/2,y:r.y+r.height/2}:null }
    const ir=inp.getBoundingClientRect(); const fr=f.getBoundingClientRect()
    return {text:{x:ir.x+30,y:ir.y+ir.height/2},icon:c(ic),pad:{x:fr.x+3,y:fr.y+fr.height/2},clear:c(x)} },IDX)
  const state=(p)=>p.evaluate((IDX)=>{ const inp=document.querySelectorAll('input')[IDX]; return {open:!!document.querySelector('[data-radix-popper-content-wrapper]'),focus:document.activeElement===inp,
    out:window.__g.out,pop:window.__g.pop,text:inp.value,invalid:inp.getAttribute('aria-invalid')==='true',clear:!![...inp.closest('[data-field-mode]').querySelectorAll('[data-field-clear] button')].find(b=>b.getClientRects().length)} },IDX)
  const settleP=async(p,what)=>{ const r=await settleAfterInteraction(p,{frames:10}); if(!r.ok){ console.error(`✗ INSTRUMENT-FAIL G ${what}:版面沒有靜止`); await closeBrowserBetweenRounds(br); await sv.stop(); process.exit(1) } }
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
  } finally { await closeBrowserBetweenRounds(b) }
}
const gControls=SELFTEST?mineOf(G_CONTROLS,'G 段'):[]
const gRuns=inLanes([null,...gControls],(c)=>runAll(c?.init??null),(c)=>c?`對照組「${c.title}」`:'G 段現況'); gRuns.catch(()=>{})
await storyRows; const storySeconds=((Date.now()-ledger.t0)/1000).toFixed(1)
const [g0,...gDone]=await gRuns
for(const [id,t] of Object.entries(G_ROWS)) ck(`${id} ${t}`, g0[id]?.ok, g0[id]?.detail??'沒有量到')
for(const id of G_T) ck(`${id}t 日期加時間那一格:${G_ROWS[id]}`, g0[id+'t']?.ok, g0[id+'t']?.detail??'沒有量到')
if(SELFTEST){
  if(Object.values(g0).some(r=>!r.ok)) { out.push('✗ selftest:不動頁面的 G 段就紅了(先修產品,對照組才有意義)'); fail++ }
  else for(const [c,r] of gControls.map((c,i)=>[c,gDone[i]])){
    const red=[...Object.keys(G_ROWS),...G_T.map(i=>i+'t')].filter(id=>!r[id]?.ok)
    const want=[...c.red,...c.red.filter(i=>G_T.includes(i)).map(i=>i+'t')]
    const pass=JSON.stringify(red.sort())===JSON.stringify(want.sort())
    ck(`對照組「${c.title}」剛好紅 ${want.join(' / ')}`, pass, `實際紅 ${red.join(' / ')||'(無)'}`)
  }
}

for(const row of await hRows) ck(...row)

printOut(); console.log(`\n${ledgerLine()};A–F 段 ${storySeconds} 秒;最久的 ${spent.sort((a,b)=>b[1]-a[1]).slice(0,5).map(([n,ms])=>`${n} ${(ms/1000).toFixed(0)}`).join('、')}`); console.log(fail?`\n✗ ${fail} 項未通過`:'\n✓ 全部通過')
await closeBrowserBetweenRounds(br); await sv.stop(); process.exit(fail?1:0)
