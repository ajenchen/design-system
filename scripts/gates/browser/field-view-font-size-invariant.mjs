#!/usr/bin/env node
// @implements packages/design-system/src/components/Field/field-controls.spec.md#View — 值呈現(mode="view",Model A;2026-07-16 原 `display` 更名) 「LinkInput `mode="view"` 預設(`showDisplayEndIcon=false`)= 裸 span/anchor(`fieldDisplayTextClass` + truncate)」
// @font-independent: Range 只取值文字字形框的高度,跟同一段字放進參考 span 量到的高度比(兩邊同一套字型、同一段字),判的是字級;不量寬度,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#共享 contract 「Field family view path **必** consume `fieldWrapperStyles` size variants typography token — `sm/md → text-body`(14px line-height 1.5)/ `lg → text-body-lg`(16px)」
 * @implements packages/design-system/src/components/RadioGroup/radio-group.spec.md#Mode / disabled / readonly / 驗證 / a11y 「與 edit 選項 label 同字級」
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#`mode` prop(Field mode,正交於 size) 「**部分勾選(`checked="indeterminate"`)在 `view` 與 Field 內的 `readonly` 畫橫槓**」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#Mode — 表單三態 (view 見下方 View 段) 「Checkbox 部分勾選 = Minus 橫槓」
 * @implements packages/design-system/src/components/SelectionControl/selection-item.spec.md#唯讀 「游標在控件與文字上都是一般箭頭,不是手形」
 * @implements packages/design-system/src/components/SelectionControl/selection-item.spec.md#停用 「**照控件的狀態**:控件停用了,同一列的文字與圖示就跟著變、游標是禁止符號,不用在列上再寫一次 `disabled`」
 * @implements packages/design-system/src/components/Slider/slider.spec.md#鍵盤操作 「**Home / End**:把**正在操作的那一顆**(焦點所在的把手)移到 `min` / `max`」
 * @implements packages/design-system/src/components/Field/field-group.spec.md#標籤欄寬 「**有一個自己寫了排法或寬,整組就照一般直欄**:位置與大小照它寫的,標籤各算各的寬;要對齊就寫死 `labelWidth`。」
 * @implements packages/design-system/src/components/Field/field.spec.md#樣式規範（全部 codify 在 field.tsx 與同資料夾的 field.css〔只放閱讀情境的判斷〕，不依賴 consumer） 「沒有空白的長字在字中間斷,不撐開表單、不蓋到控件」
 * @gate-contract
 *   保證: 欄位檢視態的值,字級與行高都**等於規格值**:sm / md = 14px、行高 1.5,lg = 16px、行高 1.5(field-controls.spec.md「(e) View typography
 *        canonical」);值是 Tag 時照 Tag 自己的 size(SPEC.tags)。量哪些元件住在 COMPONENTS(有 `showDisplayEndIcon` 的兩值都量),每個 × sm / md / lg ×
 *        有值 / 空值;可以不放在 Field 裡用的,單獨用也量(RadioGroup 單獨用時字級只有一層,2026-09-15,user 抓 RadioGroup 四模式的 view 字比選項大
 *        就在那條路上);同一批元件**編輯態**的值文字也等於同一個規格值,所以檢視 = 編輯(RadioGroup 的編輯態 = 選中那個選項的字)。
 *        展示頁的「四模式」範例(MODES_STORIES)原樣從原始碼畫出來,連同範例頁自己的樣式(.storybook/storybook.css):檢視段的值 = 編輯段的值 ——
 *        範例或範例頁的樣式另外蓋掉元件的字級,只有這幾列會紅。
 *        Checkbox / Switch 的檢視與唯讀只有圖示、沒有文字。
 *        自己帶文字的勾選框、單選、開關(原始碼段 cursor-on-text):文字上的游標,唯讀是一般箭頭、停用是禁止符號、可以改是手形;單選另有一格整組停用、選項列自己沒寫停用;可以改的一列、說明裡放了另一列停用的,外層仍是手形、一般字色;反過來外層停用、裡面那一列可用時,裡面的仍是手形、一般字色(圖示也是);唯讀也一樣不影響另一列。唯讀的組裡停用的那一項仍是禁止符號。
 *        單選與分段選擇的選項包在產品自己的元件、卡片裡,或跟小標題、分開寫的標籤放在一起(原始碼段 selected-text):唯讀與純顯示都只有選中那一項的字、一行高。
 *        Field 裡的檢視態放在兩種外層裡量:頁面預設(= body 的字級,住在 base.css、吃 `--font-body-size`,
 *        現為 14px;使用者實際看到的情形)與故意設成 23px 的外層 —— 值的字級是元件自己給的,不是從外面繼承的(規格值剛好等於頁面預設的
 *        size —— 現在是 sm / md —— 在頁面預設外層裡分不出「自己給」與「繼承」,只有 23px 外層分得出;lg 兩種外層都分得出)。
 *        量三個數:值文字所在元素的 computed font-size 與 line-height,與值文字字形框(Range.getBoundingClientRect)的高度 ——
 *        後兩者必須等於同一段字放進 `text-body` / `text-body-lg` 參考 span 量到的(字形框 ±0.5;輸入框裡的字沒有字形框,只比前兩個)。
 *        完整性:DS 原始碼裡有檢視態的元件檔(VIEW_PATH)、有「四模式」範例的檔,每一支都要量到,或在 *NOT_MEASURED 寫明為什麼不用量。
 *        範圍滑桿的 Home / End 改的是正在操作的那一顆(原始碼段 slider-keys;真的 Tab 到那一顆再按):值、讀屏的值、焦點、送出次數。
 *        水平欄位組(原始碼段 field-columns):組、列、其他東西自己寫了排法或寬時,每個框跟一般直欄同位置同大小;都沒寫時標籤欄同寬;列數變多時,算樣式的時間照列數增加、不照平方(columns-cost)。
 *        標籤裡沒有空白的長字(原始碼段 label-long-word):標籤在上、在左、在組裡都在字中間斷,不超出外層、不蓋到控件;短標籤不斷開(寬照內容的表格格子裡也是)。
 *   紅: 任一列不符 → 逐列點名(元件 / size / 有值空值 / 外層,量到幾 px)exit 1;名單漏了的檔、名單上已經不在的檔 → 點名 exit 1。
 *        `--selftest` 在 DS 原始碼上造單一根因突變(MUTANTS),每個突變必須**剛好**紅它負責的那幾列(判定式寫在突變旁,由 fontLayers 與頁面預設
 *        推出),契約列每一條都要被某個突變弄紅過;修前的樣子有兩個:PeoplePicker 預設檢視態沒套字級(A100)、RadioGroup 檢視態是裸 span。
 *        拿掉字級的突變在頁面預設外層裡只紅「規格值 ≠ 頁面預設」的 size,其餘 size 的頁面預設列靠「給錯值」的突變(*-lg-as-body /
 *        *-body-as-lg 兩兩對稱)弄紅;行高另有突變。完整性檢查也有對照:名單逐一少一支,必須剛好點名那一支。
 *   綠: 現行原始碼每一列都等於規格值;對照列(23px 外層裡沒有任何字級 class 的純文字量到 23px、頁面預設外層裡的量到
 *        `--font-body-size` 解析出的字級)在現行原始碼與每個突變上都綠 —— 證明「繼承外層」在這支量具裡看得見,綠燈不是因為外層沒生效。
 *        頁面預設的期望值不寫死:在頁面上用 `font-size: var(--font-body-size)` 的探針量出來(探針放在 23px 外層裡,token 沒定義時
 *        會繼承成 23px,當儀器失效);「哪幾列拿掉字級在頁面預設外層裡看得見」(inheritsVisibly)也由這個值推出。
 *        harness 載不起來 / 參考 span 不是規格值(樣式沒編進來)/ 找不到值文字 / `--font-body-size` 解析不出來
 *        = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *   註: 2026-11-17 新增(A100:PeoplePicker 預設檢視態回傳裸 `PersonDisplay`,名字吃外層字級)。2026-12-23 起也接手開 Storybook
 *        量「四模式」範例的那一支:它只比檢視與編輯相等,外層剛好是規格字級時,繼承來的也會相等;這裡另外比規格值。
 *
 * 用法:
 *   node scripts/gates/browser/field-view-font-size-invariant.mjs                判定(現行原始碼;不需要 storybook 建置,只需要 Chromium)
 *   node scripts/gates/browser/field-view-font-size-invariant.mjs --selftest [--lanes=<n>]  對照組(全部單一根因突變;同時開幾個瀏覽器見 LANES)
 *   node scripts/gates/browser/field-view-font-size-invariant.mjs --root=<dir>   改量另一棵原始碼(例:修改前的基準樹)
 *   node scripts/gates/browser/field-view-font-size-invariant.mjs --shot=<dir>   另存示範區塊(頁面預設外層、md、淺色、2 倍)的畫面(前後圖用;不影響判定)
 */
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { closeBrowsersAtExit, INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { lanesFromArgs, pageLanes, runLanes } from '../../lib/browser-lanes.mjs'
import { SUBPIXEL_TOLERANCE_PX } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)
import {
  InstrumentError,
  REPO_ROOT,
  bundleDsHarness,
  compileDsCss,
  dsSourceDir,
  mountHarness,
  mutantFor,
  replaceOnce,
  resolveSourceRoot,
  SLIDER_FIXED_EDGE_ENV,
} from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const SELFTEST = process.argv.includes('--selftest')
/**
 * `--lanes=<n>`:每個突變彼此獨立,分給幾個瀏覽器同時做(預設照核心數、最多 4);印的順序與判定跟一件一件跑時相同。
 * 為什麼:51 個突變一件一件排隊,2026-12-26 加到 18 個欄位組突變後在 CI 跑 180.1 秒,撞到單支上限 180 秒(run 52017407263);本機 122 秒。
 */
const LANES = lanesFromArgs()

// ── 布林值的符號:部分勾選在檢視與唯讀都是橫槓,跟可以改時同一個(checkbox.spec.md「`mode` prop」);Switch 同一組勾 / 叉。
// 這兩個元件的檢視態只有圖示、沒有文字,所以不在下面量字級(NOT_MEASURED);長出文字 = 這裡紅,改去量字級 ──
const BOOLEAN_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Mail } from 'lucide-react'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { SelectionItem } from '@/design-system/components/SelectionControl/selection-item'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
const w = window as any
const root = createRoot(document.getElementById('root')!)
const CELLS = { mixed: <Checkbox checked="indeterminate" />, on: <Checkbox checked />, off: <Checkbox checked={false} />, 'switch-on': <Switch checked />, 'switch-off': <Switch checked={false} /> }
// 不在 Field 裡、自己帶文字的那一種:控件照畫,只鎖互動
const OWN_LABEL: Record<string, any> = { readonly: { readOnly: true }, disabled: { disabled: true }, edit: {} }
// 突變 readonly-beats-disabled、nested-readonly-leaks、nested-disabled-leaks、outer-disabled-leaks 用的 class 原始碼裡沒有,寫在這裡才編得出樣式: [[data-selection-control]:has([data-readonly=true])~*>&]:cursor-default group-has-[[data-readonly=true]]/selection-item:cursor-default group-has-[>[data-selection-control]_[data-disabled]]/selection-item:text-fg-disabled group-has-[>[data-selection-control]_[data-disabled]]/selection-item:cursor-not-allowed group-has-[[data-selection-control]_[data-disabled]]/selection-item:text-fg-disabled group-has-[[data-selection-control]_[data-disabled]]/selection-item:cursor-not-allowed
const Ways = () => <>{Object.entries(OWN_LABEL).map(([way, own]) => <section key={way} data-way={way}>
  <div data-kind="Checkbox"><Checkbox checked label="每週寄送摘要" {...own} /></div>
  <div data-kind="Radio"><RadioGroup value="mail" mode={way as any}><SelectionItem htmlFor={way + '-mail'} label="電子郵件" disabled={way === 'disabled'} control={<RadioGroupItem id={way + '-mail'} value="mail" />} /></RadioGroup></div>
  <div data-kind="RadioByGroup"><RadioGroup value="sms" mode={way as any}><SelectionItem htmlFor={way + '-sms'} label="簡訊" control={<RadioGroupItem id={way + '-sms'} value="sms" />} /></RadioGroup></div>
  <div data-kind="Switch"><Switch checked label="到期前提醒" {...own} /></div>
</section>)}<div data-nested="outer-off"><RadioGroup value="mail"><RadioGroupItem disabled value="mail" label="電子郵件" description={<Checkbox checked icon={Mail} label="附上明細" />} /></RadioGroup></div><div data-nested="outer-read"><Checkbox checked readOnly label="電子發票" description={<Checkbox checked label="寄紙本" />} /></div><div data-nested="inner-read"><Checkbox checked label="月結" description={<Checkbox checked readOnly label="已對帳" />} /></div><div data-off-in-read><RadioGroup value="sms" mode="readonly"><SelectionItem htmlFor="off-in-read" label="簡訊" control={<RadioGroupItem id="off-in-read" value="sms" disabled />} /></RadioGroup></div><div data-nested="inner-off"><SelectionItem htmlFor="ship" label="寄送通知" description={<Checkbox disabled checked label="同時寄副本" />} control={<Checkbox id="ship" checked />} /></div></>
// 選項不是直接寫的:包在產品自己的元件裡、卡片、組裡有小標題、標籤分開寫、值不在選項裡
const NAMES: Record<string, string> = { mail: '電子郵件', sms: '簡訊' }
const Way = ({ value }: { value: string }) => <RadioGroupItem value={value} label={NAMES[value]} />
const WayRow = ({ value }: { value: string }) => <SelectionItem label={NAMES[value]} control={<RadioGroupItem value={value} />} />
const View = ({ value }: { value: string }) => <SegmentedControlItem value={value}>{NAMES[value]}</SegmentedControlItem>
const Card = ({ children }: any) => <div style={{ border: '1px solid', padding: 12 }}>{children}<p>每月 100 則免費</p></div>
const TEXTS: Record<string, any> = {
  wrapped: <RadioGroup value="sms"><Way value="mail" /><Way value="sms" /></RadioGroup>,
  row: <RadioGroup value="sms"><WayRow value="mail" /><WayRow value="sms" /></RadioGroup>,
  card: <RadioGroup value="sms"><Card><Way value="mail" /></Card><Card><Way value="sms" /></Card></RadioGroup>,
  heading: <RadioGroup value="sms"><h4>常用</h4><Way value="mail" /><h4>其他</h4><Way value="sms" /></RadioGroup>,
  separate: <RadioGroup value="sms"><div><RadioGroupItem id="t-mail" value="mail" /><label htmlFor="t-mail">電子郵件</label></div><div><RadioGroupItem id="t-sms" value="sms" /><label htmlFor="t-sms">簡訊</label></div></RadioGroup>,
  unlisted: <RadioGroup value="fax"><Way value="mail" /></RadioGroup>,
  segmented: <SegmentedControl value="sms"><View value="mail" /><View value="sms" /></SegmentedControl>,
  segmentedCard: <SegmentedControl value="sms"><Card><View value="mail" /></Card><Card><View value="sms" /></Card></SegmentedControl>,
}
const Texts = () => <>{['view', 'readonly'].flatMap((mode) => Object.entries(TEXTS).map(([k, control]) => <div key={mode + k} data-text={mode + ' ' + k}><Field mode={mode as any}><FieldLabel>通知方式</FieldLabel>{control}</Field></div>))}</>
w.__show = (id: string) => root.render(<TooltipProvider key={id}><div data-case={id}>{id === 'cursor' ? <Ways /> : id === 'texts' ? <Texts /> : Object.entries(CELLS).map(([k, control]) => <div key={k} data-v={k}><Field mode={id as any}><FieldLabel>專案通知</FieldLabel>{control}</Field></div>)}</div></TooltipProvider>)
root.render(<p data-harness-ready="">ready</p>)
`
/** 每一格 = 圖示 + 讀屏念的值 + 標籤以外的文字(應該沒有) */
const readBooleans = () => Object.fromEntries([...document.querySelectorAll('[data-v]')].map((el) => {
  const host = el.querySelector('[role="img"], [role="checkbox"], [role="switch"]'), icon = el.querySelector('svg')
  return [el.dataset.v, `${/lucide-(minus|check|x)\b/.exec(icon?.getAttribute('class') ?? '')?.[1]} ${host?.getAttribute('role') === 'img' ? host.getAttribute('aria-label') : host?.getAttribute('aria-checked')}${el.textContent.replace('專案通知', '').trim()}`]
}))
const booleanRow = (id, mode, what, want) => ({ id: `${id}-${mode}`, group: 'boolean', show: mode, what, run: async ({ page }) => {
  const got = await page.evaluate(readBooleans)
  return [Object.entries(want).every(([cell, value]) => got[cell] === value), JSON.stringify(Object.fromEntries(Object.keys(want).map((cell) => [cell, got[cell]])))]
} })
/** 自己帶文字的勾選框、單選、開關:文字上的游標(唯讀 = 一般箭頭、停用 = 禁止、可以改 = 手形) */
const cursorRow = { id: 'cursor-on-text', group: 'boolean', show: 'cursor', what: '自己帶文字的勾選框、單選、開關,文字上的游標:唯讀是一般箭頭、停用是禁止符號(字色也換成停用)、可以改是手形', run: async ({ page }) => {
  const got = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-way]')].map((way) => [way.dataset.way, Object.fromEntries([...way.querySelectorAll('[data-kind]')].map((kind) => [kind.dataset.kind, getComputedStyle(kind.querySelector('label')).cursor]))])))
  const colors = await page.evaluate(() => [...document.querySelectorAll('[data-way="disabled"] label')].map((label) => getComputedStyle(document.createTreeWalker(label, NodeFilter.SHOW_TEXT).nextNode().parentElement).color)) // 開關的 label 是整列,字色在裡面那一層
  // 說明裡再放一列:一列停用或唯讀不影響另一列(外層可用、裡面停用或唯讀;反過來也一樣),各看可用的那一列的字
  const nested = await page.evaluate(() => {
    const plain = getComputedStyle(document.querySelector('[data-way="edit"] [data-kind="Checkbox"] label')).color
    const read = (at, text) => { const label = [...document.querySelectorAll(`[data-nested="${at}"] label`)].find((el) => el.textContent === text); const style = getComputedStyle(label); return { cursor: style.cursor, sameColor: style.color === plain } }
    return { innerOff: read('inner-off', '寄送通知'), outerOff: read('outer-off', '附上明細'), innerRead: read('inner-read', '月結'), outerRead: read('outer-read', '寄紙本') }
  })
  // 外層停用、裡面可用的那一列,字前面的圖示也是一般字色
  const innerIcon = await page.evaluate(() => { const label = [...document.querySelectorAll('[data-nested="outer-off"] label')].find((el) => el.textContent === '附上明細'); const icon = label.parentElement.previousElementSibling.querySelector('svg'); return getComputedStyle(icon).color === getComputedStyle(label).color })
  const offInRead = await page.evaluate(() => getComputedStyle(document.querySelector('[data-off-in-read] label')).cursor) // 唯讀的組裡停用的那一項:停用優先
  const want = { readonly: 'default', disabled: 'not-allowed', edit: 'pointer' }
  return [Object.entries(want).every(([way, cursor]) => ['Checkbox', 'Radio', 'RadioByGroup', 'Switch'].every((kind) => got[way]?.[kind] === cursor)) && colors.length === 4 && new Set(colors).size === 1 && Object.values(nested).every((way) => way.cursor === 'pointer' && way.sameColor) && offInRead === 'not-allowed' && innerIcon, JSON.stringify({ ...got, nested, offInRead, innerIcon, disabledColors: [...new Set(colors)] })]
} }
/** 唯讀 / 純顯示的單選與分段選擇:只有選中那一項的字、只有一行;說不出字的才是值本身 */
const selectedTextRow = { id: 'selected-text', group: 'boolean', show: 'texts', what: '選項包在產品自己的元件、卡片裡,或跟小標題、分開寫的標籤放在一起:唯讀與純顯示都只有選中那一項的字、一行高', run: async ({ page }) => {
  const got = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-text]')].map((el) => {
    const group = el.querySelector('[role="group"]')
    return [el.dataset.text, `${group.innerText.trim()}${group.getBoundingClientRect().height <= 32 ? '' : ` 高 ${group.getBoundingClientRect().height}`}`]
  })))
  const want = { wrapped: '簡訊', row: '簡訊', card: '簡訊', heading: '簡訊', separate: 'sms', unlisted: 'fax', segmented: '簡訊', segmentedCard: '簡訊' }
  return [['view', 'readonly'].every((mode) => Object.entries(want).every(([k, text]) => got[`${mode} ${k}`] === text)), JSON.stringify(got)]
} }
const booleanExit = await runSourceRows({
  name: 'field-view-boolean', harness: BOOLEAN_HARNESS, selftest: SELFTEST, lanes: LANES,
  rows: [cursorRow, selectedTextRow, ...['view', 'readonly'].flatMap((mode) => {
    const [mixed, yes, no] = mode === 'view' ? ['部分勾選', '是', '否'] : ['mixed', 'true', 'false']
    return [
      booleanRow('mixed', mode, `Checkbox ${mode}:部分勾選 = 橫槓、有勾 = 勾、沒勾 = 叉;讀屏分得出三種;沒有文字`, { mixed: `minus ${mixed}`, on: `check ${yes}`, off: `x ${no}` }),
      booleanRow('switch', mode, `Switch ${mode}:開 = 勾、關 = 叉;讀屏分得出兩種;沒有文字`, { 'switch-on': `check ${yes}`, 'switch-off': `x ${no}` }),
    ]
  })],
  mutants: [
    { id: 'selected-children-shown', group: 'boolean', what: '選項整塊畫進欄位:卡片、小標題、分開寫的標籤都露出來', file: 'components/SelectionControl/selected-item-text.tsx', red: ['selected-text'],
      apply: (s) => replaceOnce(s, /<span hidden>/, '<span>') },
    { id: 'selected-text-not-reported', group: 'boolean', what: '選項不交出自己的字:顯示程式用的值', file: 'components/SelectionControl/selected-item-text.tsx', red: ['selected-text'],
      apply: (s) => replaceOnce(s, /selected \? report\?\.\(text\) : undefined/, 'undefined') },
    { id: 'readonly-text-pointer', group: 'boolean', what: '唯讀的選項文字上仍是手形(修前)', file: 'components/SelectionControl/selection-item.tsx', red: ['cursor-on-text'],
      apply: (s) => replaceOnce(s, / \[\[data-selection-control\]:has\(\[data-readonly=true\]\):not\(:has\(\[data-disabled\]\)\)~\*>&\]:cursor-default/, '') },
    { id: 'nested-icon-inherits', group: 'boolean', what: '選項的圖示沒有自己的字色,放在停用那一列的說明裡跟著變灰(修前)', file: 'components/SelectionControl/selection-item.tsx', red: ['cursor-on-text'],
      apply: (s) => replaceOnce(s, /cn\('text-foreground', DISABLED_BY_CONTROL_TEXT\)\)\}/, 'DISABLED_BY_CONTROL_TEXT)}') },
    { id: 'readonly-beats-disabled', group: 'boolean', what: '唯讀的組裡停用的那一項變成一般箭頭', file: 'components/SelectionControl/selection-item.tsx', red: ['cursor-on-text'],
      apply: (s) => replaceOnce(s, /:has\(\[data-readonly=true\]\):not\(:has\(\[data-disabled\]\)\)/, ':has([data-readonly=true])') },
    { id: 'nested-readonly-leaks', group: 'boolean', what: '一列唯讀,說明裡的(或包著它的)另一列可改的也變成一般箭頭(修前)', file: 'components/SelectionControl/selection-item.tsx', red: ['cursor-on-text'],
      apply: (s) => replaceOnce(s, /\[\[data-selection-control\]:has\(\[data-readonly=true\]\):not\(:has\(\[data-disabled\]\)\)~\*>&\]:cursor-default/, 'group-has-[[data-readonly=true]]/selection-item:cursor-default') },
    { id: 'group-disabled-text-pointer', group: 'boolean', what: '整組停用、選項列自己沒寫停用:文字上仍是手形(修前)', file: 'components/SelectionControl/selection-item.tsx', red: ['cursor-on-text'],
      apply: (s) => replaceOnce(s, / \[\[data-selection-control\]:has\(\[data-disabled\]\)~\*>&\]:cursor-not-allowed/, '') },
    { id: 'group-disabled-text-color', group: 'boolean', what: '整組停用、選項列自己沒寫停用:文字沒換成停用字色(修前)', file: 'components/SelectionControl/selection-item.tsx', red: ['cursor-on-text'],
      apply: (s) => replaceOnce(s, /\n\s*!disabled && DISABLED_BY_CONTROL_TEXT,/, '') },
    { id: 'outer-disabled-leaks', group: 'boolean', what: '外層停用,說明裡可用的那一列也變成停用的樣子(只限定看哪個控件、沒限定改誰的字)', file: 'components/SelectionControl/selection-item.tsx', red: ['cursor-on-text'],
      apply: (s) => { const next = s.replaceAll('[[data-selection-control]:has([data-disabled])~*>&]', 'group-has-[>[data-selection-control]_[data-disabled]]/selection-item'); if (next === s) throw new Error('SELFTEST-STALE outer-disabled-leaks'); return next } },
    { id: 'nested-disabled-leaks', group: 'boolean', what: '說明裡放了停用的一列,外層也變成停用的樣子', file: 'components/SelectionControl/selection-item.tsx', red: ['cursor-on-text'],
      apply: (s) => { const next = s.replaceAll('[[data-selection-control]:has([data-disabled])~*>&]', 'group-has-[[data-selection-control]_[data-disabled]]/selection-item'); if (next === s) throw new Error('SELFTEST-STALE nested-disabled-leaks'); return next } },
    { id: 'mixed-as-false', group: 'boolean', what: '部分勾選畫成叉(修前)', file: 'components/SelectionControl/boolean-value.tsx', red: ['mixed-view', 'mixed-readonly'],
      apply: (s) => replaceOnce(s, /checked === 'indeterminate' \? Minus : checked \? Check : X/, 'checked === true ? Check : X') },
    { id: 'switch-view-no-icon', group: 'boolean', what: 'Switch 檢視態沒有圖示', file: 'components/Switch/switch.tsx', red: ['switch-view'],
      apply: (s) => replaceOnce(s, /<BooleanValueIcon checked=\{isChecked\} size=\{sizeKey\} \/>/, '{null}') },
    { id: 'value-with-text', group: 'boolean', what: '圖示旁邊多了文字', file: 'components/SelectionControl/boolean-value.tsx', red: ['mixed-view', 'mixed-readonly', 'switch-view', 'switch-readonly'],
      apply: (s) => replaceOnce(s, /return (<Icon aria-hidden className=\{cn\(booleanIconSize\[size\], 'text-foreground', className\)\} \/>)/, 'return <>$1<span>已開啟</span></>') },
  ],
})

// ── 「四模式」範例:原樣從原始碼畫出來,檢視段的值跟編輯段的值同字級、同行高。下面量的是元件自己;範例另外蓋掉元件的字級,只有這裡會紅 ──
const MODES_STORIES = ['Combobox/combobox', 'DatePicker/date-picker', 'Input/input', 'LinkInput/link-input', 'NumberInput/number-input', 'RadioGroup/radio-group', 'Select/select', 'TimePicker/time-picker']
/** 有「四模式」範例但不比字級的檔,與原因 */
const MODES_NOT_MEASURED = {
  'Avatar/avatar.stories.tsx': '四模式是內容模式(圖片 / 圖示 / 首字),沒有檢視段與編輯段',
  'Checkbox/checkbox.stories.tsx': '檢視段是圖示,沒有文字(上面的布林列量)',
  'Switch/switch.stories.tsx': '檢視段跟 Checkbox 同一顆圖示,沒有文字',
}
const storyKey = (file) => file.split('/')[0].toLowerCase()
const MODES_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
${MODES_STORIES.map((file) => `import { Modes as ${storyKey(file)} } from '@/design-system/components/${file}.stories'`).join('\n')}
const STORIES: Record<string, any> = { ${MODES_STORIES.map(storyKey).join(', ')} }
const w = window as any
const root = createRoot(document.getElementById('root')!)
const Example = ({ id }: { id: string }) => STORIES[id].render({}, {})
w.__show = (id: string) => root.render(<TooltipProvider key={id}><div data-case={id}><Example id={id} /></div></TooltipProvider>)
root.render(<p data-harness-ready="">ready</p>)
`
/** 檢視段與編輯段各自的值 = 文件順序第一段字,或看得見、有值的輸入框(段標題與 <p> 說明不算) */
const readModes = () => [['view', '清單顯示'], ['edit', '編輯分類']].map((titles) => {
  const box = [...document.querySelectorAll('[data-example-section]')].find((el) => titles.includes(el.querySelector('h1, h2, h3, h4')?.textContent.trim()))
  const walker = document.createTreeWalker(box ?? document.createElement('i'), NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.nodeType === Node.TEXT_NODE ? n.parentElement : n
    if (el.closest('h1, h2, h3, h4, p, style')) continue
    const field = /^(?:INPUT|TEXTAREA)$/.test(n.tagName) && n.type !== 'hidden' && n.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    const text = (n.nodeType === Node.TEXT_NODE ? n.textContent : field ? n.value : '').trim()
    if (text) { const cs = getComputedStyle(el); return { text: text.slice(0, 16), size: `${cs.fontSize} / 行高 ${cs.lineHeight}` } }
  }
  return { text: '(找不到)' }
})
const modesExit = booleanExit || await runSourceRows({
  name: 'field-view-modes', harness: MODES_HARNESS, selftest: SELFTEST, lanes: LANES, styles: '.storybook/storybook.css',
  rows: MODES_STORIES.map((file) => ({ id: `modes-${storyKey(file)}`, group: 'modes', show: storyKey(file), what: '「四模式」範例:檢視段的值 = 編輯段的值', run: async ({ page }) => {
    const [view, edit] = await page.evaluate(readModes)
    return [Boolean(view.size) && view.size === edit.size, `檢視「${view.text}」${view.size};編輯「${edit.text}」${edit.size}`]
  } })),
  mutants: [
    { id: 'example-view-own-size', group: 'modes', what: '範例的檢視段另外蓋了字級', file: 'stories-helpers/examples/tutorial-page.tsx', red: MODES_STORIES.map((file) => `modes-${storyKey(file)}`),
      apply: (s) => replaceOnce(s, /\{contentBlocks\(children\)\}<\/DocumentLevelProvider>/, "{title === 'view' || title === '清單顯示' ? <div data-big=\"\"><style>{'[data-big] * { font-size: 23px }'}</style>{contentBlocks(children)}</div> : contentBlocks(children)}</DocumentLevelProvider>") },
    { id: 'page-style-on-example-text', group: 'modes', what: '範例頁的樣式把範例裡的 span 放大(輸入框與選項的字不是 span,兩段就不一樣大)', css: '\n[data-example-section] span { font-size: var(--font-body-lg-size); }\n', red: ['modes-input', 'modes-numberinput', 'modes-radiogroup'] },
    { id: 'view-title-renamed', group: 'modes', what: '範例的檢視段標題改了名,找不到那一段(沒量到不算相等)', file: 'components/Combobox/combobox.stories.tsx', red: ['modes-combobox'],
      // 錨在「四模式」那一則裡:同一檔別則(自訂標籤)也有同名的一段,那一段不量
      apply: (s) => replaceOnce(s, /(export const Modes: Story = \{(?:(?!\nexport const )[\s\S])*?)<ExampleSection title="清單顯示">/, '$1<ExampleSection title="分類">') },
  ],
})

// ── 滑桿的 Home / End:改正在操作的那一顆(slider.spec.md「鍵盤操作」);行為由套件給,所以對照組是把套件換回舊行為 ──
const SLIDER_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Slider } from '@/design-system/components/Slider/slider'
const w = window as any
const root = createRoot(document.getElementById('root')!)
const CASES: Record<string, number[]> = { range: [20, 60], single: [40] }
let n = 0
w.__show = (id: string) => { w.__sent = []; root.render(<TooltipProvider key={n++}><div data-case={id} style={{ width: 400, padding: 40 }}><Slider aria-label="完成度" defaultValue={CASES[id]} onValueChange={(v: number[]) => w.__sent.push(v.join('–'))} /></div></TooltipProvider>) }
root.render(<p data-harness-ready="">ready</p>)
`
/** Tab 到第 at 顆(從 0 算),按一個鍵,讀每一顆的讀屏值、焦點在哪個值、送出了什麼 */
const sliderRow = (id, show, at, key, want, control = false) => ({ id, group: 'slider-keys', show, control, what: `${show === 'range' ? `範圍 20–60、焦點在${at ? '右' : '左'}邊` : '單顆 40 '}按 ${key} → ${want.values.join('–')}`, run: async ({ page, d }) => {
  for (let i = 0; i <= at; i += 1) await d.press('Tab')
  const read = () => page.evaluate(() => { const all = [...document.querySelectorAll('[data-case] [role="slider"]')]; return { values: all.map((t) => Number(t.getAttribute('aria-valuenow'))), focus: all.indexOf(document.activeElement), sent: window.__sent } })
  const before = await read()
  if (before.focus !== at) throw new InstrumentError(`${id}:Tab 沒有停在第 ${at + 1} 顆(停在 ${before.focus})`)
  await d.press(key)
  const got = await read()
  return [got.values.join() === want.values.join() && got.focus === want.focus && got.sent.join() === want.values.join('–'), `讀屏的值 ${got.values.join('–')}、焦點在第 ${got.focus + 1} 顆、送出「${got.sent.join(';')}」`]
} })
const sliderExit = modesExit || await runSourceRows({
  name: 'slider-keys', harness: SLIDER_HARNESS, selftest: SELFTEST, lanes: LANES,
  rows: [
    sliderRow('home-right', 'range', 1, 'Home', { values: [0, 20], focus: 0 }),
    sliderRow('end-left', 'range', 0, 'End', { values: [60, 100], focus: 1 }),
    sliderRow('home-left', 'range', 0, 'Home', { values: [0, 60], focus: 0 }, true),
    sliderRow('end-right', 'range', 1, 'End', { values: [20, 100], focus: 1 }, true),
    sliderRow('home-single', 'single', 0, 'Home', { values: [0], focus: 0 }, true),
    sliderRow('end-single', 'single', 0, 'End', { values: [100], focus: 0 }, true),
  ],
  mutants: [{ id: SLIDER_FIXED_EDGE_ENV.id, group: 'slider-keys', what: SLIDER_FIXED_EDGE_ENV.title, depEnv: SLIDER_FIXED_EDGE_ENV, red: ['home-right', 'end-left'] }],
})
// ── 水平欄位組:都沒有自己排才合成兩欄,其餘照一般直欄(field-group.spec.md「標籤欄寬」)──
// 每一種擺法畫兩份:真的 FieldGroup,與同樣內容放在一般直欄(欄位不在組裡,各算各的標籤)。每個框的位置與大小都要一樣;
// 有自己排的,控件左緣也要一樣;沒有的(aligned),控件要在同一條線,而且不是本來就在同一條。
const COLUMNS_HARNESS = `
import * as React from 'react'
import { flushSync } from 'react-dom'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server.browser'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Field, FieldLabel, FieldLabelAction, FieldGroup } from '@/design-system/components/Field/field'
import { FieldGroupOrientationContext } from '@/design-system/components/Field/field-context'
import { Input } from '@/design-system/components/Input/input'
import { Switch } from '@/design-system/components/Switch/switch'
import { Button } from '@/design-system/components/Button/button'
import { ChartContainer } from '@/design-system/components/Chart/chart'
import { cn } from '@/lib/utils'
const w = window as any
const F = ({ label = '姓名', ...p }: any) => <Field data-m="" {...p}><FieldLabel>{label}</FieldLabel><Input /></Field>
const Phone = (p: any) => <F label="聯絡電話" {...p} />
const Box = (p: any) => <div data-m="" {...p}>說明</div>
// contents 的那一層自己沒有框:量裡面那一塊
const Hidden = ({ look, css }: any) => css?.display === 'contents' ? <div style={css}><div data-m="">包在產品元件裡</div></div> : <div data-m="" className={look} style={css}>包在產品元件裡</div>
// 之後自己改行內樣式,外面的組不重畫;從 null 開始 = 之後才有。w.__later 由列去叫
w.__later = []
const Later = React.memo(({ from, to }: any) => { const [css, set] = React.useState<any>(from); React.useEffect(() => { w.__later.push(() => set(to)) }, []); return css && <Hidden css={css} /> })
const LaterPhone = React.memo(({ from, to }: any) => { const [css, set] = React.useState<any>(from); React.useEffect(() => { w.__later.push(() => set(to)) }, []); return <Phone style={css} /> })
const OWN_STYLES: any[] = [{ alignSelf: 'flex-end' }, { justifySelf: 'end' }, { display: 'contents' }, { gridColumn: '2' }, { display: 'grid', gridTemplateColumns: '1fr 1fr' }]
const later = (Kind: any, from: any, to: any, what: string) => ['之後' + what + ' ' + JSON.stringify(to ?? from), (G: any) => <G><F /><Phone /><Kind from={from} to={to} /></G>]
const HiddenPhone = ({ look }: any) => <Phone className={look} />
const HiddenRows = ({ look }: any) => <div className={look}><Phone /><F label="地址" /></div>
const Real = (p: any) => <FieldGroup data-m="" orientation="horizontal" {...p} />
const Plain = ({ className, ...p }: any) => <FieldGroupOrientationContext.Provider value="horizontal"><div data-m="" className={cn('flex flex-col min-w-0 gap-[var(--layout-space-loose)]', className)} {...p} /></FieldGroupOrientationContext.Provider>
const group = (p: any) => (G: any) => <G {...p}><F /><Phone /><Box /></G>
const row = (p: any) => (G: any) => <G><F /><Phone {...p} /></G>
const item = (p: any, g: any = {}) => (G: any) => <G {...g}><F /><Phone /><Box {...p} /></G>
const classes = (make: any, list: string[]) => list.map((c) => [c, make({ className: c })])
const styles = (make: any, list: any[]) => list.map((style) => ['style ' + JSON.stringify(style), make({ style })])
const TALL = { className: 'h-[240px]' }
const CASES: Record<string, any[]> = {
  aligned: [
    ['沒寫', group({})], ...classes(group, ['gap-2', 'relative p-4', 'w-80', 'max-w-[400px] bg-surface']), ...classes(row, ['w-full', 'min-w-0', 'md:pt-2 border-b']), ...styles(row, [{ minWidth: 0 }, { opacity: 0.5 }]),
    ...classes(item, ['self-start', 'self-center', 'self-end', 'flex justify-end gap-2', 'mt-4']),
    ['按鈕 self-end', (G: any) => <G><F /><Phone /><Button data-m="" className="self-end">新增</Button></G>], ['有原始大小的東西', (G: any) => <G><F /><Phone /><canvas data-m="" width={80} height={40} /></G>], ['內層組', (G: any) => <G><F /><G className="gap-2"><Phone /></G></G>], ['頭尾自己寫內距', (G: any) => <G><F className="first:pt-4" /><Hidden /><Phone className="last:pb-6" /></G>], ['Fragment', (G: any) => <G><F /><><Phone /><Box /></></G>],
  ],
  group: [...classes(group, ['flex', 'md:flex', 'block', 'inline-flex', 'flex-row', 'flex-col-reverse', 'grid grid-cols-2', 'grid grid-flow-col', 'grid [grid-template-columns:1fr_1fr]', 'own-flex', 'own-two', 'items-end', 'h-[240px] justify-between', '[&>*]:w-1/2']),
    ...styles(group, [{ display: 'flex' }, { alignItems: 'flex-end' }]), ['grid 加 style 欄寬', group({ className: 'grid', style: { gridTemplateColumns: '1fr 1fr' } })],
    ['內層組自己有寬', (G: any) => <G><F /><G className="w-full md:w-1/2"><Phone /></G></G>], ['外層組被產品排成兩欄,裡面各是一組', (G: any) => <div className="[&>*]:grid [&>*]:grid-cols-2"><G><G><Phone /></G><G><F /></G></G></div>], ['內層組自己排兩欄', (G: any) => <G><F /><G className="grid grid-cols-2"><Phone /><F label="地址" /></G></G>]],
  row: [...classes(row, ['w-full md:w-1/2', 'max-w-full md:max-w-xs', 'w-auto md:w-60', 'max-w-[200px]', 'w-1/2!', '[width:200px]', 'size-40', 'self-start', 'md:self-end', 'ms-auto', 'mx-auto', 'min-w-[600px]', '@container', '[contain:layout]', 'flex justify-between', 'own-half']),
    ['包在產品元件裡的列 w-1/2', (G: any) => <G><F /><HiddenPhone look="w-1/2" /></G>],
    ...styles(row, [{ width: 200 }, { marginTop: 4, maxWidth: 200 }, { alignSelf: 'flex-end' }, { minWidth: 600 }, { contentVisibility: 'auto' }]), ['列 flex-1', (G: any) => <G {...TALL}><F /><Phone className="flex-1" /><Box /></G>]],
  item: [...classes(item, ['w-1/2', 'w-full md:w-auto', 'md:self-end', 'ms-auto', 'justify-self-end', 'col-start-2', 'order-first', 'own-half']), ...styles(item, [{ alignSelf: 'flex-end' }, { marginLeft: 'auto' }]),
    ...['flex-1', 'mt-auto', 'basis-40', 'min-h-0 overflow-auto'].map((c) => ['固定高 ' + c, item({ className: c }, TALL)]), ...['absolute inset-y-0', 'absolute right-0 top-0', 'absolute inset-x-0 bottom-0'].map((c) => [c, item({ className: c }, { className: 'relative p-4' })]),
    ['包一層 contents', (G: any) => <G><F /><div className="contents"><Phone /><F label="地址" /></div></G>], ['包一層 md:contents', (G: any) => <G><F /><div className="md:contents"><Phone /><Box /></div></G>]],
  late: [...OWN_STYLES.flatMap((css) => [later(Later, {}, css, '才寫'), later(Later, null, css, '才有')]), later(LaterPhone, {}, { alignSelf: 'flex-end' }, '列才寫')],
  'late-aligned': [...OWN_STYLES.map((css) => later(Later, css, {}, '拿掉')), later(LaterPhone, { alignSelf: 'flex-end' }, {}, '列拿掉')],
  hidden: [...['basis-40', 'absolute right-0 top-0', 'md:self-end', 'self-end!', 'justify-self-end'].map((c) => [c, (G: any) => <G className="relative p-4"><F /><Phone /><Hidden look={c} /></G>]), ...OWN_STYLES.map((css) => ['style ' + JSON.stringify(css), (G: any) => <G><F /><Phone /><Hidden css={css} /></G>]), ['contents', (G: any) => <G><F /><HiddenRows look="contents" /></G>]],
}
// 欄位標籤裡沒有空白的長字:每一種擺法畫兩份,長的那一份要在字中間斷;短的那一份(一般英文標籤)不能被斷開
const LONG = 'Benutzerkontenverwaltungsberechtigungsprotokollierung', SHORT = 'Department'
const One = ({ label, info, action, ...p }: any) => <Field {...p}><FieldLabel info={info}>{label}</FieldLabel>{action && <FieldLabelAction>{action}</FieldLabelAction>}<Input /></Field>
const LABELS: Record<string, (label: string) => React.ReactNode> = {
  '標籤在上': (label) => <One label={label} />, '標籤在上,必填加說明圖示': (label) => <One label={label} required info="由管理員維護" />, '標籤在上,帶次要動作': (label) => <One label={label} action="重設" />,
  '純顯示': (label) => <Field mode="view"><FieldLabel>{label}</FieldLabel><Input value="產品部" onChange={() => {}} /></Field>,
  '組裡標籤在上': (label) => <FieldGroup><One label={label} /></FieldGroup>,   '寬照內容的表格格子裡,只看短標籤': (label) => <table className="w-full"><tbody><tr><td><Field><FieldLabel>{label}</FieldLabel><Switch aria-label="開" /></Field></td><td className="w-full">產品部</td></tr></tbody></table>,
  '標籤在左,單獨一個,沒設上限': (label) => <One label={label} orientation="horizontal" />, '標籤在左,欄寬 100': (label) => <One label={label} orientation="horizontal" labelWidth={100} />,
  '組裡標籤在左,沒設上限': (label) => <FieldGroup orientation="horizontal"><One label={label} /><One label="姓名" /></FieldGroup>, '組裡標籤在左,上限 100': (label) => <FieldGroup orientation="horizontal" labelWidth="fit-content(100px)"><One label={label} /><One label="姓名" /></FieldGroup>,
}
const root = createRoot(document.getElementById('root')!)
w.__show = (id: string) => root.render(id === 'label-word' ? <TooltipProvider key={id}><div data-case={id} style={{ width: 240 }}>{Object.entries(LABELS).map(([name, make]) => <section key={name} data-name={name} style={{ marginBottom: 24 }}><div data-word="long">{make(LONG)}</div><div data-word="short">{make(SHORT)}</div></section>)}</div></TooltipProvider> : <TooltipProvider key={id}><style>{'.own-flex{display:flex}.own-two{display:grid;grid-template-columns:1fr 1fr}.own-half{width:50%}'}</style><div data-case={id} style={{ width: 500 }}>
  {CASES[id].map(([name, make]) => <section key={name} data-name={name} style={{ marginBottom: 24 }}><div data-side="real">{make(Real)}</div><div data-side="plain">{make(Plain)}</div></section>)}</div></TooltipProvider>)
// 伺服器先畫好的 HTML:放進去時 React 還沒接手;w.__takeOver 才接手
const Served = ({ id }: any) => <TooltipProvider><div style={{ width: 500 }}>{CASES[id].map(([name, make]) => <section key={name} data-name={name} style={{ marginBottom: 24 }}>{make(Real)}</section>)}</div></TooltipProvider>
let served: any
w.__serve = (id: string) => { served?.root?.unmount(); served?.box.remove(); const box = document.body.appendChild(document.createElement('div')); box.dataset.served = ''; box.innerHTML = renderToString(<Served id={id} />); served = { box, id } }
// 會把 <style> 放進自己子層的元件(全庫就這兩個),伺服器先畫的 HTML
w.__withStyle = () => renderToString(<TooltipProvider><div data-name="水平欄位組">{CASES.hidden[0][1](Real)}</div><div data-name="圖表"><ChartContainer config={{ amount: { label: '金額', color: 'var(--chart-1)' } }}><div /></ChartContainer></div></TooltipProvider>)
w.__mismatch = 0 // 接手時 React 發現跟伺服器的 HTML 不一致、整段重畫的次數
w.__takeOver = () => flushSync(() => { served.root = hydrateRoot(served.box, <Served id={served.id} />, { onRecoverableError: () => { w.__mismatch++ } }) })
root.render(<p data-harness-ready="">ready</p>)
`
const readColumns = () => [...document.querySelectorAll('[data-case] section')].map((section) => {
  const [real, plain] = ['real', 'plain'].map((side) => {
    const box = section.querySelector(`[data-side="${side}"]`), at = box.getBoundingClientRect(), round = (n) => Math.round(n * 10) / 10
    return { frames: [...box.querySelectorAll('[data-m]')].map((el) => { const r = el.getBoundingClientRect(); return [r.left - at.left, r.top - at.top, r.width, r.height].map(round).join(',') }).join(' | '),
      lines: [...box.querySelectorAll('[data-field-slot="control"]')].map((el) => round(el.getBoundingClientRect().left - at.left)) }
  })
  return { name: section.dataset.name, real, plain }
})
const columnsRow = (id, what, aligned = false) => ({ id: `columns-${id}`, group: 'field-columns', show: id, what, run: async ({ page }) => {
  await page.evaluate(async () => { const go = window.__later.splice(0); go.forEach((change) => change()); if (go.length) for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)) })
  const cases = await page.evaluate(readColumns)
  const bad = cases.filter(({ real, plain }) => real.frames !== plain.frames || (aligned ? new Set(real.lines).size !== 1 || new Set(plain.lines).size === 1 : real.lines.join() !== plain.lines.join()))
  return [cases.length > 0 && bad.length === 0, bad.length ? bad.slice(0, 3).map((c) => `「${c.name}」${c.real.frames} 控件 ${c.real.lines.join('/')};直欄 ${c.plain.frames} 控件 ${c.plain.lines.join('/')}`).join(';') + (bad.length > 3 ? ` …共 ${bad.length} 種` : '') : `${cases.length} 種都對`]
} })
/** 長字標籤:整塊不比外層寬、標籤的字不超出標籤那一格(= 不蓋到控件);短標籤維持一行。
 *  標籤在左又沒設上限時,標籤欄本來就可以佔到外層那麼寬(field-group.spec.md「組本身沒有上限」),控件剩多寬由使用端設上限決定:這兩種只看標籤自己不超出外層 */
const readLabelWords = () => [...document.querySelectorAll('[data-case] section')].map((section) => {
  const read = (side) => {
    const box = section.querySelector(`[data-word="${side}"]`), label = box.querySelector('[data-field-slot="label"]'), text = document.createRange(), nodes = document.createTreeWalker(label, NodeFilter.SHOW_TEXT)
    for (let n = nodes.nextNode(); n; n = nodes.nextNode()) if (n.data.length > 5) text.selectNodeContents(n) // 只取標籤那個字,不含星號與按鈕
    const lines = new Set([...text.getClientRects()].map((r) => Math.round(r.top))).size
    const uncapped = section.dataset.name.includes('沒設上限'), edge = label.getBoundingClientRect().right - box.getBoundingClientRect().right
    return { over: uncapped ? Math.max(0, Math.round(edge)) : box.scrollWidth - box.clientWidth, spill: Math.round(Math.max(...[...text.getClientRects()].map((r) => r.right)) - label.getBoundingClientRect().right), lines }
  }
  return { name: section.dataset.name, long: read('long'), short: read('short') }
})
const labelWordRow = { id: 'label-long-word', group: 'field-columns', show: 'label-word', what: '標籤裡沒有空白的長字在字中間斷:不超出外層、不蓋到控件;短標籤不斷開', run: async ({ page }) => {
  const cases = await page.evaluate(readLabelWords)
  const bad = cases.filter(({ name, long, short }) => (!name.includes('只看短標籤') && (long.over > 0 || long.spill > 0)) || short.over > 0 || short.lines !== 1)
  return [cases.length > 0 && bad.length === 0, bad.length ? bad.map((c) => `「${c.name}」長字超出外層 ${c.long.over}、超出標籤 ${c.long.spill};短標籤 ${c.short.lines} 行`).join(';') : `${cases.length} 種都對`]
} }
/** 伺服器先畫好的那一格,跟 React 接手之後,每個東西的位置與大小相同;接手後不留暫時的樣式(留著每改一次行內樣式就整頁重查) */
const firstPaintRow = { id: 'columns-first-paint', group: 'field-columns', show: 'aligned', what: '伺服器先畫好的水平欄位組,React 接手前後畫面不跳;接手後暫時的樣式拿掉', run: async ({ page }) => {
  const { bad, seen, after, mismatch } = await page.evaluate(async () => {
    const at = () => [...document.querySelectorAll('[data-served] section')].map((section) => { const o = section.getBoundingClientRect(); return [...section.querySelectorAll('[data-m], [data-field-slot]')].map((e) => { const r = e.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.width, r.height].map((n) => Math.round(n * 10) / 10).join(',') }).join(' | ') })
    const bad = []; let seen = 0, after = 0
    for (const id of ['aligned', 'group', 'row', 'item', 'hidden', 'late', 'late-aligned']) {
      window.__serve(id); const first = at(), names = [...document.querySelectorAll('[data-served] section')].map((e) => e.dataset.name)
      window.__takeOver(); for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next))
      at().forEach((now, i) => { seen++; if (now !== first[i]) bad.push(`${id}「${names[i]}」接手前 ${first[i]};接手後 ${now}`) }); after += [...document.querySelectorAll('[data-served] style')].filter((e) => e.media !== 'not all').length
    }
    window.__later.splice(0); document.querySelector('[data-served]').style.display = 'none'
    return { bad, seen, after, mismatch: window.__mismatch }
  })
  return [bad.length === 0 && after === 0 && mismatch === 0, bad.length ? `${bad.length}/${seen} 種會跳:${bad.slice(0, 2).join(';')}` : after ? `接手後還留著 ${after} 段暫時的樣式` : mismatch ? `接手時 React 有 ${mismatch} 次跟伺服器的 HTML 不一致` : `${seen} 種都不跳`]
} }
/** 產品把子層的 display 全改掉(連 `!important`)時,元件放在子層裡的 `<style>` 不把原始碼顯示在頁面上 */
const styleSourceRow = { id: 'style-source-hidden', group: 'field-columns', show: 'aligned', what: '產品把每個子層都改成 display: flex:伺服器先畫的 HTML 裡,元件附帶的樣式不把原始碼顯示在頁面上', run: async ({ page }) => {
  const seen = await page.evaluate(() => {
    const box = document.body.appendChild(document.createElement('div')), product = document.head.appendChild(document.createElement('style'))
    box.dataset.leak = ''; box.innerHTML = window.__withStyle(); product.textContent = '[data-leak] * { display: flex !important }'
    const seen = [...box.querySelectorAll('[data-name]')].map((part) => ({ name: part.dataset.name, styles: part.querySelectorAll('style').length, shown: [...part.querySelectorAll('style')].filter((e) => e.getClientRects().length).length }))
    box.remove(); product.remove(); return seen
  })
  // 沒有合成兩欄的組本來就沒有那一段(有沒有真的量到,由弄壞對照保證);兩個都沒有才是量不到
  if (seen.length !== 2 || seen.every((part) => !part.styles)) throw new InstrumentError('style-source-hidden:頁面上沒有元件附帶的樣式 —— 量不到')
  const bad = seen.filter((part) => part.shown).map((part) => part.name)
  return [bad.length === 0, bad.length ? `${bad.join('、')}的樣式原始碼露在頁面上` : `${seen.map((part) => part.name).join('、')}都看不到`]
} }
/** 樣式檔的 `:has()` 裡不認行內樣式:只要有一條,頁面上每改一次行內樣式,瀏覽器就回頭重查,沒用到那條的頁面也付。看的是這一頁真的載入的樣式(產品拿到的整份,加範例頁的) */
const hasStyleRow = { id: 'styles-has-inline', group: 'field-columns', show: 'aligned', what: '樣式檔的 :has() 裡沒有認行內樣式的 [style…](每改一次行內樣式整頁重查)', run: async ({ page }) => {
  const { bad, seen } = await page.evaluate(() => {
    const bad = []; let seen = 0
    const go = (rules) => { for (const rule of rules) { if (rule.selectorText?.includes(':has(')) { seen++; if (inHas(rule.selectorText)) bad.push(rule.selectorText) } if (rule.cssRules) go(rule.cssRules) } }
    /** `:has(` 到它自己的右括號之間有沒有 `[style` */
    const inHas = (text) => { for (let at = text.indexOf(':has('); at >= 0; at = text.indexOf(':has(', at + 1)) { let depth = 0, end = at + 4; do { depth += text[end] === '(' ? 1 : text[end] === ')' ? -1 : 0; end++ } while (depth && end < text.length); if (text.slice(at, end).includes('[style')) return true } return false }
    for (const sheet of document.styleSheets) go(sheet.cssRules)
    return { bad, seen }
  })
  if (seen < 10) throw new InstrumentError(`styles-has-inline:只看到 ${seen} 條 :has(),樣式沒有載入`)
  return [bad.length === 0, bad.length ? `${bad.length} 條:${bad.slice(0, 3).map((text) => text.slice(0, 160)).join(';')}` : `${seen} 條 :has() 都沒有`]
} }
/** 「合不合併」只在組上判一次:列數多 6 倍,瀏覽器算樣式也多 6 倍左右;寫成「合併的組 > 每一個小孩」會每看一個就把整組掃一遍,變成 20 倍以上。比的是同一頁上兩個數字,機器快慢都一樣 */
const COST_ROWS = [40, 240], COST_MAX_TIMES = 12
const columnsCostRow = { id: 'columns-cost', group: 'field-columns', show: 'aligned', what: `水平欄位組從 ${COST_ROWS.join(' 列到 ')} 列,算樣式的時間照列數增加,不照平方`, run: async ({ page }) => {
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable')
  const spent = async () => (await cdp.send('Performance.getMetrics')).metrics.find(({ name }) => name === 'RecalcStyleDuration').value * 1000
  const least = []
  for (const rows of COST_ROWS) {
    let ms = Infinity
    for (let i = 0; i < 7; i++) {
      const before = await spent()
      const merged = await page.evaluate((rows) => {
        const box = document.createElement('div')
        box.innerHTML = `<div data-field-group data-field-columns="">${'<div data-field-label-auto class="grid"><span data-field-slot="label">名稱</span><div data-field-slot="control">值</div></div>'.repeat(rows)}</div>`
        document.body.append(box); box.getBoundingClientRect(); return getComputedStyle(box.firstChild).display === 'grid'
      }, rows)
      ms = Math.min(ms, await spent() - before)
      await page.evaluate(() => { document.body.lastElementChild.remove(); document.body.getBoundingClientRect() })
      if (!merged) throw new InstrumentError('columns-cost:量的那一組沒有合成兩欄,量到的不是這條樣式')
    }
    least.push(ms)
  }
  await cdp.detach()
  const times = least[1] / least[0]
  return [times <= COST_MAX_TIMES, `${least.map((ms) => ms.toFixed(1)).join(' → ')} 毫秒,${times.toFixed(1)} 倍(最多 ${COST_MAX_TIMES})`]
} }
/** 「這一組要合成兩欄」的整個條件,弄壞對照照抄 */
const mergedSelector = () => { const hit = /^ {2}(\[data-field-columns\]:has\(.+) \{$/m.exec(readFileSync(resolve(dsSourceDir(REPO_ROOT), 'components/Field/field.css'), 'utf8')); if (!hit) throw new InstrumentError('columns-cost:field.css 裡找不到合成兩欄的條件'); return hit[1] }
const COLUMNS = 'components/Field/field-columns.ts', FIELD = 'components/Field/field.tsx'
const columnsExit = sliderExit || await runSourceRows({
  name: 'field-columns', harness: COLUMNS_HARNESS, selftest: SELFTEST, lanes: LANES, styles: '.storybook/storybook.css', // 弄壞樣式的那一種要接在這支檔尾
  rows: [
    columnsRow('aligned', '都沒有自己排:標籤欄同寬,其他東西跟一般直欄一樣', true),
    columnsRow('group', '組自己寫了排法、寬或靠法:照一般直欄'), columnsRow('row', '有一列自己寫了排法、寬或靠法:照一般直欄'),
    columnsRow('item', '組裡其他東西自己寫了寬、靠法、位置或高:照一般直欄'), columnsRow('hidden', '同上,包在產品元件裡、看不到 class'),
    columnsRow('late', '同上,之後才寫或才有,外面的組沒有重畫'), columnsRow('late-aligned', '之後拿掉了:標籤欄回到同寬', true), firstPaintRow, styleSourceRow, hasStyleRow, columnsCostRow,
    labelWordRow,
  ],
  mutants: [
    { id: 'label-no-break', group: 'field-columns', what: '標籤的長字不斷(修正前)', file: FIELD, red: ['label-long-word'], apply: (s) => replaceOnce(s, /isHorizontal && ctx\?\.labelAuto \? 'wrap-anywhere' : 'break-words'/, "''") },
    { id: 'label-always-anywhere', group: 'field-columns', what: '一律連最小寬一起縮(表格格子裡的一般英文標籤被斷開)', file: FIELD, red: ['label-long-word'], apply: (s) => replaceOnce(s, /isHorizontal && ctx\?\.labelAuto \? 'wrap-anywhere' : 'break-words'/, "'wrap-anywhere'") },
    { id: 'label-auto-break-words', group: 'field-columns', what: '欄寬看標籤內容時不縮最小寬', file: FIELD, red: ['label-long-word'], apply: (s) => replaceOnce(s, /isHorizontal && ctx\?\.labelAuto \? 'wrap-anywhere' : 'break-words'/, "'break-words'") },
    { id: 'label-line-rigid', group: 'field-columns', what: '標籤那一層不能縮', file: FIELD, red: ['label-long-word'], apply: (s) => replaceOnce(s, /inline-flex items-center gap-1 min-w-0 max-w-full/, 'inline-flex items-center gap-1') },
    { id: 'columns-never', group: 'field-columns', what: '一律不合成兩欄', file: COLUMNS, red: ['columns-aligned', 'columns-late-aligned'], apply: (s) => replaceOnce(s, /return plain\(GROUP, own\) \? '' : 'sized'/, 'return undefined') },
    { id: 'columns-any-group', group: 'field-columns', what: '不看組自己寫了什麼', file: COLUMNS, red: ['columns-group'], apply: (s) => replaceOnce(s, /!plain\(SIZED_GROUP, own\) \|\| /, '') },
    { id: 'columns-any-row', group: 'field-columns', what: '不看列自己寫了什麼', file: COLUMNS, red: ['columns-row'], apply: (s) => replaceOnce(s, /(isPlainRow = \(own: OwnProps\) => )plain\(ROW, own\)/, '$1own !== null') },
    { id: 'columns-any-item', group: 'field-columns', what: '不看組裡其他東西寫了什麼', file: COLUMNS, red: ['columns-item'], apply: (s) => replaceOnce(s, /(\.every\(\(child\) => )/, '$1true || ') },
    { id: 'columns-prefix-ignored', group: 'field-columns', what: '帶斷點的寫法不看(w-full md:w-1/2 只看 w-full)', file: COLUMNS, red: ['columns-group', 'columns-row', 'columns-item'], apply: (s) => replaceOnce(s, /!name \|\| allowed/, "!name || name.includes('md:') || allowed") },
    { id: 'columns-natural-size', group: 'field-columns', what: '有原始大小的東西不撐滿', red: ['columns-aligned'], css: '\n[data-field-columns] > canvas { justify-self: normal !important; }\n' },
    { id: 'columns-inline-blind', group: 'field-columns', what: '包在產品元件裡的行內樣式不看 DOM', file: COLUMNS, red: ['columns-hidden', 'columns-late', 'columns-first-paint'], apply: (s) => replaceOnce(s, /OWN_LAYOUT_STYLE\.test\(child/, "!'s'.length && OWN_LAYOUT_STYLE.test(child") },
    { id: 'columns-inline-once', group: 'field-columns', what: '行內樣式只在掛上時看一次,之後改了不重看', file: COLUMNS, red: ['columns-late', 'columns-late-aligned'], apply: (s) => replaceOnce(s, /new MutationObserver\(mark\)/, 'new MutationObserver(() => {})') },
    { id: 'first-paint-bare', group: 'field-columns', what: '伺服器先畫的那一格不看行內樣式,接手時跳(修前)', file: COLUMNS, red: ['columns-first-paint'], apply: (s) => replaceOnce(s, /\{display:flex;[^}]*\}/, '{}') },
    { id: 'first-paint-kept', group: 'field-columns', what: '暫時的樣式接手後沒有拿掉', file: COLUMNS, red: ['columns-first-paint', 'styles-has-inline'], apply: (s) => replaceOnce(replaceOnce(s, /\(never, \(\) => false, \(\) => true\)/, '(never, () => true, () => true)'), /own\.media = 'not all'/, '') },
    { id: 'first-paint-last', group: 'field-columns', what: '暫時的樣式插在最後:伺服器先畫的那一格,產品寫的 last: 認不到最後一列', file: COLUMNS, red: ['columns-first-paint'], apply: (s) => replaceOnce(s, /splice\(1, 0,/, 'splice(list.length, 0,') },
    { id: 'first-paint-first', group: 'field-columns', what: '暫時的樣式插在最前:產品寫的 first: 認不到第一列', file: COLUMNS, red: ['columns-first-paint'], apply: (s) => replaceOnce(s, /splice\(1, 0,/, 'splice(0, 0,') },
    { id: 'first-paint-source-shown', group: 'field-columns', what: '欄位組暫時的樣式沒有藏起來(修前)', file: COLUMNS, red: ['style-source-hidden'], apply: (s) => replaceOnce(s, /id, hidden: true, /, 'id, ') },
    { id: 'first-paint-source-inline', group: 'field-columns', what: '改用行內的 display: none:蓋不過產品的 !important', file: COLUMNS, red: ['style-source-hidden'], apply: (s) => replaceOnce(s, /id, hidden: true, /, "id, style: { display: 'none' }, ") },
    { id: 'chart-source-shown', group: 'field-columns', what: '圖表的樣式沒有藏起來(修前)', file: 'components/Chart/chart.tsx', red: ['style-source-hidden'], apply: (s) => replaceOnce(s, /\n {6}hidden [^\n]*/, '') },
    { id: 'styles-has-inline-back', group: 'field-columns', what: '樣式檔的 :has() 又認行內樣式(修前)', red: ['styles-has-inline'], css: '\n[data-field-columns]:has(> :is(.never, [style*="grid-"])) { column-gap: 1px; }\n' },
    { id: 'columns-asked-per-row', group: 'field-columns', what: '條件寫在每一個小孩身上(修前)', red: ['columns-cost'], css: `\n${mergedSelector()} > * { order: 0; }\n` },
    { id: 'columns-group-reads-own', group: 'field-columns', what: '內層的組拿自己設的值決定在外層佔幾欄:外層被產品排成兩欄時各佔一整排', red: ['columns-group'], css: '\n[data-field-columns] > [data-field-group] { grid-column: var(--group-span, auto); }\n' },
    { id: 'columns-css-blind', group: 'field-columns', what: '樣式不接住看不到 class 的那一種', red: ['columns-hidden'],
      css: '\n[data-field-columns]:has(> :is(.basis-40, .absolute, .contents)) { display: grid !important; grid-template-columns: auto minmax(0, 1fr) !important; column-gap: 12px !important; } [data-field-columns]:has(> :is(.basis-40, .absolute, .contents)) > * { grid-column: 1 / -1; }\n' },
  ],
})
if (columnsExit || process.argv.includes('--source')) process.exit(columnsExit)
const SHOT_DIR = process.argv.find((a) => a.startsWith('--shot='))?.slice('--shot='.length)
const SOURCE_ROOT = resolveSourceRoot()

/**
 * 規格值(line = 行高倍數)。value = 值文字照欄位 size(field-controls.spec.md「(e) View typography canonical」);
 * tags = Tag 裡的字照 Tag 自己的 size(tag.spec.md「尺寸」:sm = text-caption,md / lg = text-body,不跟欄位的 lg 放大)
 */
const BODY = { cls: 'text-body', px: 14, line: 1.5 }
const SPEC = {
  value: { sm: BODY, md: BODY, lg: { cls: 'text-body-lg', px: 16, line: 1.5 } },
  tags: { sm: { cls: 'text-caption', px: 12, line: 1.3 }, md: BODY, lg: BODY },
}
const specOf = (row) => SPEC[row.content === 'tags' ? 'tags' : 'value'][row.size]
/** 故意與任何規格值都不同的外層字級 —— 「繼承外層」在這裡一定看得見 */
// @value-role: fixture — 故意與任何規格字級都不同的外層字級,讓「繼承外層」看得見;規格值另讀 SPEC
const SENTINEL_PX = 23
/** 字形框高度與參考 span 的容許差(像素) */
const HEIGHT_TOLERANCE_PX = SUBPIXEL_TOLERANCE_PX

/**
 * 要量的元件。file = 元件檔(相對 components/;完整性檢查拿它對母體);icons = 有 `showDisplayEndIcon` 的,兩值都量;empty = 檢視態有空值的樣子;
 * tags = 值可以是 Tag(字級照 SPEC.tags);alone = 自己有 `mode` prop、可以不放在 Field 裡(true = 三個 size 都量,或列出量哪幾個);edit = 編輯態看得到同一個值的文字(評分是星星、滑桿是軌道、分段控制是整排選項,沒有)
 */
const BOTH_ICONS = [false, true]
const COMPONENTS = {
  select: { file: 'Select/select.tsx', icons: BOTH_ICONS, empty: true, alone: true, edit: true },
  combobox: { file: 'Combobox/combobox.tsx', icons: BOTH_ICONS, empty: true, tags: true, alone: true, edit: true },
  datepicker: { file: 'DatePicker/date-picker.tsx', icons: BOTH_ICONS, empty: true, alone: true, edit: true },
  timepicker: { file: 'TimePicker/time-picker.tsx', icons: BOTH_ICONS, empty: true, alone: true, edit: true },
  linkinput: { file: 'LinkInput/link-input.tsx', icons: BOTH_ICONS, empty: true, alone: true, edit: true },
  peoplepicker: { file: 'PeoplePicker/people-picker.tsx', icons: BOTH_ICONS, empty: true, alone: true, edit: true },
  radiogroup: { file: 'RadioGroup/radio-group.tsx', empty: true, alone: ['md'], edit: true }, // 自己沒有 size,不在 Field 裡固定 md
  input: { file: 'Input/input.tsx', empty: true, alone: true, edit: true },
  numberinput: { file: 'NumberInput/number-input.tsx', empty: true, alone: true, edit: true },
  textarea: { file: 'Textarea/textarea.tsx', empty: true, alone: true, edit: true },
  segmentedcontrol: { file: 'SegmentedControl/segmented-control.tsx', empty: true },
  slider: { file: 'Slider/slider.tsx' },
  rating: { file: 'Rating/rating.tsx' },
  inlineedit: { file: 'InlineEdit/inline-edit.tsx' },
}
/** 有檢視態但不用在這裡量的元件檔,與原因 */
const NOT_MEASURED = {
  'Checkbox/checkbox.tsx': '檢視態是勾 / 叉 / 橫槓圖示,沒有值文字(符號由上面的布林列量)',
  'Switch/switch.tsx': '檢視態跟 Checkbox 同一顆圖示,沒有值文字',
  'Field/field.tsx': '只排標籤與控件的位置,不畫值',
  'Field/field-value-display.tsx': 'Slider 與 SegmentedControl 的檢視態就是它,由那兩個元件量',
  'FileUpload/file-upload.tsx': '檢視態是檔案清單,字級歸檔案列',
  'DataTable/cell-registry.tsx': '表格格子自己的檢視 / 編輯,不是欄位的檢視態',
  'DataTable/data-table.tsx': '表格格子自己的字級,不是欄位的檢視態',
}
/** 有檢視態 = 判斷 'view' 的分支,或用了給檢視態字級的三個入口之一 */
const VIEW_PATH = /(?:===|!==) 'view'|case 'view'|\bfieldDisplayTextClass\(|\bfieldWrapperStyles\(|<FieldValueDisplay\b/
/** 元件資料夾裡檔名與內容都符合的檔(相對 components/;整行註解不算) */
function componentFiles(name, content) {
  const dir = join(dsSourceDir(SOURCE_ROOT), 'components')
  return readdirSync(dir, { recursive: true }).map((f) => String(f).replaceAll('\\', '/')).filter((f) => name.test(f))
    .filter((f) => content.test(readFileSync(join(dir, f), 'utf8').split('\n').filter((line) => !/^\s*(?:\/\/|\*|\/\*)/.test(line)).join('\n'))).sort()
}
/** 要顧到的兩份母體:原始碼現在有的(now)對名單(listed = 量的 + 寫明不用量的) */
const COVERAGE = [
  { what: '有檢視態的元件檔', now: componentFiles(/^(?!.*(?:\.stories|\.test)\.tsx$)(?!(?:.*\/)?_demo).*\.tsx$/, VIEW_PATH), listed: [...Object.values(COMPONENTS).map((c) => c.file), ...Object.keys(NOT_MEASURED)] },
  { what: '有「四模式」範例的檔', now: componentFiles(/\.stories\.tsx$/, /^export const Modes\b/m), listed: [...MODES_STORIES.map((file) => `${file}.stories.tsx`), ...Object.keys(MODES_NOT_MEASURED)] },
]
/** 完整性(純函式):母體裡沒列到的、名單上母體已經沒有的 */
const coverageProblems = (now, listed) => [
  ...now.filter((f) => !listed.includes(f)).map((f) => ({ file: f, why: '這裡沒有量,也沒寫明為什麼不用量' })),
  ...listed.filter((f) => !now.includes(f)).map((f) => ({ file: f, why: '名單上有、原始碼裡已經沒有了' })),
]
const SIZES = ['sm', 'md', 'lg']
const CONTEXTS = ['page', 'sentinel']

/**
 * 每一列的字級由哪幾層給(由內而外)—— 突變的「該紅的列」由這張表推出來,不另手抄一份清單。
 *   helper  = `fieldDisplayTextClass(size)`(field-wrapper.tsx;預設檢視態的裸 span / root)
 *   wrapper = `fieldWrapperStyles` 的 size 字級(外殼;裡面的值文字繼承它。編輯態的外殼也是它)
 *   combobox-shell = Combobox 檢視態外殼裡「不限」那顆 span 自己的 `fieldDisplayTextClass(sz)`(外面還有 wrapper 一層,兩層都給同一個字級;編輯態那顆同樣兩層,寫在另一處,記成 helper;
 *     拿掉任一層,另一層照樣給對 —— 所以這幾列要靠「給錯值」的突變才紅得起來)
 *   option-row = 選項列的 `ROW_TEXT_PADDING.reading`(item-anatomy.tsx):RadioGroup 編輯態的選項;放在 Field 裡的檢視態也套同一列,在 helper 外面
 *   textarea = Textarea 自己的 size 字級(textareaVariants)
 *   tag = Tag 自己的 size 字級(tagVariants)
 */
const fontLayers = (row) => {
  if (row.content === 'tags') return ['tag']
  if (row.comp === 'textarea') return ['textarea']
  if (row.comp === 'radiogroup') return row.mode === 'edit' ? ['option-row'] : row.host === 'field' ? ['helper', 'option-row'] : ['helper']
  if (row.comp === 'combobox' && row.content === 'value' && (row.icon || row.mode === 'edit')) return [row.mode === 'edit' ? 'helper' : 'combobox-shell', 'wrapper']
  if (row.mode === 'edit' || row.icon || ['input', 'numberinput', 'segmentedcontrol', 'slider'].includes(row.comp)) return ['wrapper']
  return ['helper']
}
/** 拿掉這一層之後外面沒有別層頂上 */
const onlyLayer = (row, layer) => fontLayers(row).length === 1 && fontLayers(row)[0] === layer
/** 最內層 = 給錯值時會直接顯示出來的那一層 */
const innermost = (row) => fontLayers(row)[0]
/**
 * 突變把字級拿掉(變成繼承)時會紅的列:23px 外層一定紅;頁面預設外層只有「規格值 ≠ 頁面預設」的 size 紅。
 * `pageDefaultPx` = 這一趟在頁面上量到的 `--font-body-size`(runVariant 的探針)—— 現為 14px,所以只有 lg 紅,
 * sm / md 只能靠 23px 外層那一列抓(拿掉字級的突變)與 *-body-as-lg(給錯值的突變)。
 */
const inheritsVisibly = (row, pageDefaultPx) => row.ctx === 'sentinel' || specOf(row).px !== pageDefaultPx

const ROWS = []
const addRow = (row) => ROWS.push({ id: [row.comp, row.mode === 'edit' ? 'edit' : row.host === 'alone' ? 'alone' : row.icon ? 'icon' : 'bare', row.size, row.content, row.ctx].join('-'), ...row })
for (const [comp, c] of Object.entries(COMPONENTS)) {
  const filled = c.tags ? ['value', 'tags'] : ['value']
  const contents = c.empty ? [...filled, 'empty'] : filled
  for (const icon of c.icons ?? [false]) for (const size of SIZES) for (const content of contents) for (const ctx of CONTEXTS) addRow({ comp, mode: 'view', host: 'field', icon, size, content, ctx })
  // 單獨用與編輯態只放 23px 外層:那裡量到規格值,就是元件自己給的,放到頁面預設外層也一樣
  for (const size of c.alone === true ? SIZES : c.alone ?? []) for (const content of contents) addRow({ comp, mode: 'view', host: 'alone', icon: false, size, content, ctx: 'sentinel' })
  if (c.edit) for (const size of SIZES) for (const content of filled) addRow({ comp, mode: 'edit', host: 'field', icon: false, size, content, ctx: 'sentinel' })
}

const PP_BARE_ROOT = /cn\('flex w-full min-w-0', fieldDisplayTextClass\(size\), className\)/
const HELPER_BODY = /size === 'lg' \? 'text-body-lg' : 'text-body'/
const WRAPPER_SM = /sm: 'text-body h-field-sm /
const WRAPPER_MD = /md: 'text-body h-field-md /
const WRAPPER_LG = /lg: 'text-body-lg h-field-lg /
const RADIO_VIEW_TEXT = /const viewTextClass = fieldDisplayTextClass\(resolvedBoxSize\)/
const TEXTAREA_SM = /sm: 'text-body py-\[var\(--field-control-py-sm\)\]'/
const TEXTAREA_MD = /md: 'text-body py-\[var\(--field-control-py-md\)\]'/
const TEXTAREA_LG = /lg: 'text-body-lg py-\[var\(--field-control-py-lg\)\]'/
const OPTION_ROW_SM = /sm: `text-body \$\{fieldRowPaddingY\.sm\}`/
const OPTION_ROW_MD = /md: `text-body \$\{fieldRowPaddingY\.md\}`/
const OPTION_ROW_LG = /lg: `text-body-lg \$\{fieldRowPaddingY\.lg\}`/
const TAG_SM = /sm: "h-\[var\(--tag-height-sm\)\] px-1 text-caption font-medium"/
const TAG_MD = /md: "h-\[var\(--tag-height-md\)\] px-1 text-body font-normal"/
const TAG_LG = /lg: "h-\[var\(--tag-height-lg\)\] px-1 text-body font-normal"/
const COMBOBOX_VIEW_TAGS = /return \(\n(\s*)<ComboboxTagStack value=\{value\} options=\{options\} tagSize=\{sz\} /
const COMBOBOX_SHELL_UNRESTRICTED = /<TruncatedText className=\{cn\('flex-1', fieldDisplayTextClass\(sz\)\)\}>\{unrestrictedLabel\}<\/TruncatedText>/

// redWhen(row, env):env.pageDefaultPx = 這一趟量到的頁面預設字級(見 inheritsVisibly)
const MUTANTS = [
  {
    id: 'peoplepicker-bare-no-font-class',
    what: 'PeoplePicker 預設檢視態的 root 拿掉 fieldDisplayTextClass(A100 修前的樣子)',
    file: 'components/PeoplePicker/people-picker.tsx',
    redWhen: (row, env) => row.comp === 'peoplepicker' && onlyLayer(row, 'helper') && inheritsVisibly(row, env.pageDefaultPx),
    apply: (src) => replaceOnce(src, PP_BARE_ROOT, "cn('flex w-full min-w-0', className)"),
  },
  {
    id: 'helper-returns-nothing',
    what: 'fieldDisplayTextClass 不回傳任何 class(預設檢視態全部改吃外層)',
    file: 'components/Field/field-wrapper.tsx',
    redWhen: (row, env) => onlyLayer(row, 'helper') && inheritsVisibly(row, env.pageDefaultPx),
    apply: (src) => replaceOnce(src, HELPER_BODY, "''"),
  },
  {
    id: 'helper-lg-as-body',
    what: 'fieldDisplayTextClass 的 lg 給成 text-body(14px)',
    file: 'components/Field/field-wrapper.tsx',
    // helper 是 fieldDisplayTextClass 本身:預設檢視態與 Combobox 外殼裡那顆 span 用的是同一支
    redWhen: (row) => (innermost(row) === 'helper' || innermost(row) === 'combobox-shell') && row.size === 'lg',
    apply: (src) => replaceOnce(src, HELPER_BODY, "'text-body'"),
  },
  {
    // 與 helper-lg-as-body 對稱:頁面預設 = text-body 之後,sm / md 拿掉字級在頁面預設外層裡看不出來(繼承到的剛好是規格值),
    // 那幾列要靠「給錯值」才紅得起來 —— 否則它們的綠燈沒有任何突變證明過(覆蓋檢查會點名)
    id: 'helper-body-as-lg',
    what: 'fieldDisplayTextClass 的 sm / md 給成 text-body-lg(16px)',
    file: 'components/Field/field-wrapper.tsx',
    redWhen: (row) => (innermost(row) === 'helper' || innermost(row) === 'combobox-shell') && row.size !== 'lg',
    apply: (src) => replaceOnce(src, HELPER_BODY, "'text-body-lg'"),
  },
  {
    id: 'wrapper-no-size-font',
    what: 'fieldWrapperStyles 三個 size 都拿掉字級(showDisplayEndIcon=true 的外殼改吃外層)',
    file: 'components/Field/field-wrapper.tsx',
    redWhen: (row, env) => onlyLayer(row, 'wrapper') && inheritsVisibly(row, env.pageDefaultPx),
    apply: (src) => replaceOnce(replaceOnce(replaceOnce(src, WRAPPER_SM, "sm: 'h-field-sm "), WRAPPER_MD, "md: 'h-field-md "), WRAPPER_LG, "lg: 'h-field-lg "),
  },
  {
    id: 'wrapper-lg-as-body',
    what: 'fieldWrapperStyles 的 lg 字級給成 text-body(14px)',
    file: 'components/Field/field-wrapper.tsx',
    redWhen: (row) => innermost(row) === 'wrapper' && row.size === 'lg',
    apply: (src) => replaceOnce(src, WRAPPER_LG, "lg: 'text-body h-field-lg "),
  },
  {
    // 與 wrapper-lg-as-body 對稱(理由同 helper-body-as-lg)
    id: 'wrapper-body-as-lg',
    what: 'fieldWrapperStyles 的 sm / md 字級給成 text-body-lg(16px)',
    file: 'components/Field/field-wrapper.tsx',
    redWhen: (row) => innermost(row) === 'wrapper' && row.size !== 'lg',
    apply: (src) => replaceOnce(replaceOnce(src, WRAPPER_SM, "sm: 'text-body-lg h-field-sm "), WRAPPER_MD, "md: 'text-body-lg h-field-md "),
  },
  {
    id: 'combobox-shell-caption',
    what: 'Combobox 外殼(showDisplayEndIcon=true)裡「不限」那段字給成 text-caption(12px)',
    file: 'components/Combobox/combobox.tsx',
    redWhen: (row) => innermost(row) === 'combobox-shell',
    apply: (src) => replaceOnce(src, COMBOBOX_SHELL_UNRESTRICTED, "<TruncatedText className={cn('flex-1', 'text-caption')}>{unrestrictedLabel}</TruncatedText>"),
  },
  {
    id: 'radiogroup-view-no-font-class',
    what: 'RadioGroup 檢視態是裸 span(2026-09-15 修前的樣子)',
    file: 'components/RadioGroup/radio-group.tsx',
    // 放在 Field 裡時選項列那一層照樣給對,只有單獨用看得見
    redWhen: (row, env) => row.comp === 'radiogroup' && onlyLayer(row, 'helper') && inheritsVisibly(row, env.pageDefaultPx),
    apply: (src) => replaceOnce(src, RADIO_VIEW_TEXT, "const viewTextClass = ''"),
  },
  {
    id: 'option-row-no-font',
    what: '選項列拿掉字級(RadioGroup 編輯態的選項改吃外層)',
    file: 'patterns/element-anatomy/item-anatomy.tsx',
    redWhen: (row, env) => onlyLayer(row, 'option-row') && inheritsVisibly(row, env.pageDefaultPx),
    apply: (src) => replaceOnce(replaceOnce(replaceOnce(src, OPTION_ROW_SM, 'sm: `${fieldRowPaddingY.sm}`'), OPTION_ROW_MD, 'md: `${fieldRowPaddingY.md}`'), OPTION_ROW_LG, 'lg: `${fieldRowPaddingY.lg}`'),
  },
  {
    id: 'textarea-no-size-font',
    what: 'Textarea 三個 size 都拿掉字級',
    file: 'components/Textarea/textarea.tsx',
    redWhen: (row, env) => onlyLayer(row, 'textarea') && inheritsVisibly(row, env.pageDefaultPx),
    apply: (src) => replaceOnce(replaceOnce(replaceOnce(src, TEXTAREA_SM, "sm: 'py-[var(--field-control-py-sm)]'"), TEXTAREA_MD, "md: 'py-[var(--field-control-py-md)]'"), TEXTAREA_LG, "lg: 'py-[var(--field-control-py-lg)]'"),
  },
  {
    // 頁面預設外層的 sm / md 拿掉字級看不出來,靠給錯值弄紅(理由同 helper-body-as-lg)
    id: 'textarea-body-as-lg',
    what: 'Textarea 的 sm / md 字級給成 text-body-lg(16px)',
    file: 'components/Textarea/textarea.tsx',
    redWhen: (row) => innermost(row) === 'textarea' && row.size !== 'lg',
    apply: (src) => replaceOnce(replaceOnce(src, TEXTAREA_SM, "sm: 'text-body-lg py-[var(--field-control-py-sm)]'"), TEXTAREA_MD, "md: 'text-body-lg py-[var(--field-control-py-md)]'"),
  },
  {
    id: 'tag-wrong-font',
    what: 'Tag 的字級給錯(sm 給成 text-body、md / lg 給成 text-caption)',
    file: 'components/Tag/tag.tsx',
    redWhen: (row) => innermost(row) === 'tag',
    apply: (src) => replaceOnce(replaceOnce(replaceOnce(src, TAG_SM, 'sm: "h-[var(--tag-height-sm)] px-1 text-body font-medium"'), TAG_MD, 'md: "h-[var(--tag-height-md)] px-1 text-caption font-normal"'), TAG_LG, 'lg: "h-[var(--tag-height-lg)] px-1 text-caption font-normal"'),
  },
  {
    id: 'combobox-view-tag-size',
    what: 'Combobox 預設檢視態的 Tag 固定用 md(檢視跟編輯不同大)',
    file: 'components/Combobox/combobox.tsx',
    // md 與 lg 的 Tag 同字級,只有 sm 看得見
    redWhen: (row) => innermost(row) === 'tag' && row.mode === 'view' && !row.icon && row.size === 'sm',
    apply: (src) => replaceOnce(src, COMBOBOX_VIEW_TAGS, 'return (\n$1<ComboboxTagStack value={value} options={options} tagSize="md" '),
  },
  {
    id: 'helper-tight-line',
    what: 'fieldDisplayTextClass 字級對、行高縮成 1',
    file: 'components/Field/field-wrapper.tsx',
    redWhen: (row) => innermost(row) === 'helper' || innermost(row) === 'combobox-shell',
    apply: (src) => replaceOnce(src, HELPER_BODY, "size === 'lg' ? 'text-body-lg leading-none' : 'text-body leading-none'"),
  },
  {
    id: 'wrapper-tight-line',
    what: 'fieldWrapperStyles 字級對、行高縮成 1',
    file: 'components/Field/field-wrapper.tsx',
    redWhen: (row) => innermost(row) === 'wrapper',
    apply: (src) => replaceOnce(replaceOnce(replaceOnce(src, WRAPPER_SM, "sm: 'text-body leading-none h-field-sm "), WRAPPER_MD, "md: 'text-body leading-none h-field-md "), WRAPPER_LG, "lg: 'text-body-lg leading-none h-field-lg "),
  },
]

// 值文字怎麼認:有值 = 下表的字(文字節點,或可見輸入框的值;日期 / 時間的格式由元件決定,只認數字);空值 = 檢視態空值符號 `-`(field-wrapper.tsx EMPTY_DISPLAY)
const VALUE_TEXT = {
  empty: { exact: ['-'] },
  tags: { exact: ['台灣'] },
  select: { exact: ['進行中'] },
  combobox: { exact: ['不限'] },
  datepicker: { includes: '2026' },
  // 時間 12 / 24 跟語系(DATE-TIME(定)2026-11-26):value '14:30' 在預設 zh-TW 寫成「下午2:30」、en-GB「14:30」—— 只認分鐘那段
  timepicker: { includes: ':30' },
  linkinput: { exact: ['Q4 產品路線圖', 'https://example.com/specs/q4-roadmap'] },
  peoplepicker: { exact: ['王小明'] },
  radiogroup: { exact: ['電子郵件'] },
  input: { exact: ['無線降噪耳機'] },
  numberinput: { exact: ['12,843', '12843'] },
  textarea: { exact: ['開賣前一週完成素材確認'] },
  segmentedcontrol: { exact: ['清單'] },
  slider: { exact: ['30'] },
  rating: { exact: ['4.7'] },
  inlineedit: { exact: ['春季上架計畫'] },
}

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { Input } from '@/design-system/components/Input/input'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Slider } from '@/design-system/components/Slider/slider'
import { Rating } from '@/design-system/components/Rating/rating'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'

const STATUS = [{ value: 'in-progress', label: '進行中' }, { value: 'done', label: '已完成' }]
const REGIONS = [{ value: 'tw', label: '台灣' }, { value: 'jp', label: '日本' }]
const TEAM = ['王小明', '陳怡君', '林志豪']

const LABEL = { select: '狀態', combobox: '出貨地區', datepicker: '截止日', timepicker: '開會時間', linkinput: '規格文件', peoplepicker: '負責人', radiogroup: '發票寄送方式', input: '商品名稱', numberinput: '預算', textarea: '備註', segmentedcontrol: '檢視方式', slider: '折扣上限', rating: '滿意度', inlineedit: '專案名稱' }
const noop = () => {}
function Control({ row }) {
  const { comp } = row, filled = row.content !== 'empty'
  // 單獨用:mode / size / 名稱自己給;放在 Field 裡:三個都由 Field 流下來
  const own = row.host === 'alone' ? { mode: row.mode, size: row.size, 'aria-label': LABEL[comp] } : {}
  switch (comp) {
    case 'select': return <Select {...own} options={STATUS} value={filled ? 'in-progress' : null} showDisplayEndIcon={row.icon} />
    case 'combobox': return <Combobox {...own} options={REGIONS} unrestricted value={row.content === 'tags' ? ['tw'] : filled ? ['__unrestricted__'] : []} showDisplayEndIcon={row.icon} />
    case 'datepicker': return <DatePicker {...own} value={filled ? '2026-11-20' : null} showDisplayEndIcon={row.icon} />
    case 'timepicker': return <TimePicker {...own} value={filled ? '14:30' : null} showDisplayEndIcon={row.icon} />
    case 'linkinput': return <LinkInput {...own} value={filled ? 'https://example.com/specs/q4-roadmap' : null} label="Q4 產品路線圖" showDisplayEndIcon={row.icon} />
    case 'peoplepicker': return <PeoplePicker {...own} people={TEAM} value={filled ? '王小明' : null} showDisplayEndIcon={row.icon} />
    case 'radiogroup': return <RadioGroup {...own} value={filled ? 'email' : null}><RadioGroupItem value="email" label="電子郵件" /><RadioGroupItem value="paper" label="紙本郵寄" /></RadioGroup>
    case 'input': return <Input {...own} value={filled ? '無線降噪耳機' : ''} onChange={noop} />
    case 'numberinput': return <NumberInput {...own} value={filled ? 12843 : null} onChange={noop} />
    case 'textarea': return <Textarea {...own} value={filled ? '開賣前一週完成素材確認' : ''} onChange={noop} />
    case 'segmentedcontrol': return <SegmentedControl value={filled ? 'list' : ''}><SegmentedControlItem value="list">清單</SegmentedControlItem><SegmentedControlItem value="board">看板</SegmentedControlItem></SegmentedControl>
    case 'slider': return <Slider value={[30]} />
    case 'rating': return <Rating value={4.7} />
    case 'inlineedit': return <InlineEdit value="春季上架計畫" onCommit={noop} label="專案名稱" />
  }
  return null
}
function Row({ row }) {
  return (
    <div data-row={row.id} style={{ width: 320 }}>
      {row.host === 'alone' ? <Control row={row} /> : (
        <Field mode={row.mode} size={row.size}>
          <FieldLabel>{LABEL[row.comp]}</FieldLabel>
          <Control row={row} />
        </Field>
      )}
    </div>
  )
}
const ROWS = ${JSON.stringify(ROWS)}
function App() {
  return (
    <TooltipProvider>
      <main data-scene style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 24, background: 'var(--canvas)' }}>
        <section data-shot style={{ width: 720, padding: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, background: 'var(--canvas)' }}>
          {[false, true].map((icon) => (
            <div key={String(icon)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p className="text-caption text-fg-muted">{icon ? 'showDisplayEndIcon=true' : 'showDisplayEndIcon=false(預設)'}</p>
              <Field mode="view" size="md"><FieldLabel>負責人</FieldLabel><PeoplePicker people={TEAM} value="王小明" showDisplayEndIcon={icon} /></Field>
              <Field mode="view" size="md"><FieldLabel>截止日</FieldLabel><DatePicker value="2026-11-20" showDisplayEndIcon={icon} /></Field>
              <Field mode="view" size="md"><FieldLabel>狀態</FieldLabel><Select options={STATUS} value="in-progress" showDisplayEndIcon={icon} /></Field>
            </div>
          ))}
        </section>
        <section data-ctx="page" style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          <span data-control-plain="page">不帶字級的純文字</span>
          {ROWS.filter((r) => r.ctx === 'page').map((r) => <Row key={r.id} row={r} />)}
        </section>
        <section data-ctx="sentinel" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: '${SENTINEL_PX}px', lineHeight: '40px' }}>
          <span data-control-plain="sentinel">不帶字級的純文字</span>
          {ROWS.filter((r) => r.ctx === 'sentinel').map((r) => <Row key={r.id} row={r} />)}
        </section>
        <section data-ref-box style={{ position: 'absolute', left: 0, top: 0, visibility: 'hidden' }} />
      </main>
    </TooltipProvider>
  )
}
createRoot(document.getElementById('root')).render(<App />)
`

/** 頁面端:逐列找值文字(文字節點,或可見輸入框的值)、量 computed 字級 / 行高與字形框高度,並用同一段字的參考 span 量規格值 */
const MEASURE = ({ rows, valueText }) => {
  const refBox = document.querySelector('[data-ref-box]')
  const refCache = new Map()
  const glyphHeight = (node) => { const r = document.createRange(); r.selectNodeContents(node); return r.getBoundingClientRect().height }
  const fontOf = (el) => { const cs = getComputedStyle(el); return { font: parseFloat(cs.fontSize), line: parseFloat(cs.lineHeight) } }
  const reference = (text, cls) => {
    const key = `${cls}|${text}`
    if (!refCache.has(key)) {
      const span = document.createElement('span'); span.className = cls; span.textContent = text; refBox.appendChild(span)
      refCache.set(key, { ...fontOf(span), height: glyphHeight(span.firstChild) })
      span.remove()
    }
    return refCache.get(key)
  }
  const out = {}
  for (const row of rows) {
    const box = document.querySelector(`[data-row="${row.id}"]`)
    if (!box) { out[row.id] = { missing: '找不到這一列的容器' }; continue }
    const want = valueText[row.content === 'value' ? row.comp : row.content]
    const matches = (text) => (want.exact ? want.exact.includes(text.trim()) : text.includes(want.includes))
    const hits = []
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) { if (n.parentElement.tagName !== 'TEXTAREA' && matches(n.textContent)) hits.push({ el: n.parentElement, text: n.textContent, height: glyphHeight(n) }) }
      else if ((n.tagName === 'INPUT' || n.tagName === 'TEXTAREA') && n.type !== 'hidden' && matches(n.value) && n.checkVisibility({ opacityProperty: true, visibilityProperty: true })) hits.push({ el: n, text: n.value, height: null })
    }
    if (!hits.length) { out[row.id] = { missing: `找不到值文字(${want.exact?.join(' / ') ?? want.includes})` }; continue }
    out[row.id] = {
      samples: hits.map(({ el, text, height }) => {
        const ref = reference(text, row.cls)
        return { text: text.trim().slice(0, 20), ...fontOf(el), height, refFont: ref.font, refLine: ref.line, refHeight: ref.height }
      }),
    }
  }
  const plain = (ctx) => parseFloat(getComputedStyle(document.querySelector(`[data-control-plain="${ctx}"]`)).fontSize)
  // 頁面預設的期望值 = `--font-body-size` 解析出的字級(body 吃這個 token,base.css)。探針放在 23px 外層裡:
  // token 沒定義時 var() 失效、字級改為繼承 → 量到 23,呼叫端判儀器失效,不會被讀成某個看似合理的數字
  const probe = document.createElement('span'); probe.style.fontSize = 'var(--font-body-size)'; probe.textContent = '探'
  document.querySelector('[data-ctx="sentinel"]').appendChild(probe)
  const bodyToken = { raw: getComputedStyle(document.documentElement).getPropertyValue('--font-body-size').trim(), px: parseFloat(getComputedStyle(probe).fontSize) }
  probe.remove()
  return { rows: out, plain: { page: plain('page'), sentinel: plain('sentinel') }, bodyToken }
}

const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS] })

async function runVariant(page, label, mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: HARNESS, harnessName: 'field-view-font-size-harness.tsx', mutate })
  mutate?.assertApplied?.()
  const { pageErrors, dispose } = await mountHarness(page, code, 'main[data-scene] [data-row]')
  try {
    await page.addStyleTag({ content: STYLE })
    await page.evaluate(() => document.fonts.ready)
    const m = await page.evaluate(MEASURE, { rows: ROWS.map((row) => ({ ...row, cls: specOf(row).cls })), valueText: VALUE_TEXT })
    if (pageErrors.length) throw new InstrumentError(`頁面例外:${pageErrors.join(' | ')}`)
    const { raw: tokenRaw, px: pageDefaultPx } = m.bodyToken
    if (!tokenRaw || !Number.isFinite(pageDefaultPx) || pageDefaultPx === SENTINEL_PX) {
      throw new InstrumentError(`--font-body-size 在 harness 頁面上解析不出來(值「${tokenRaw}」、探針量到 ${pageDefaultPx}px)—— 頁面預設的期望值無從推導`)
    }
    const checks = []
    for (const row of ROWS) {
      const r = m.rows[row.id]
      if (r.missing) throw new InstrumentError(`${row.id}:${r.missing}`)
      const { px: spec, cls, line } = specOf(row)
      for (const s of r.samples) {
        // 參考 span 不是規格字級 = 樣式沒編進來或 token 與規格文字不一致 → 量具不能用,不是產品裁決
        if (s.refFont !== spec || Math.abs(s.refLine - spec * line) > 0.01) throw new InstrumentError(`${row.id}:參考 span(${cls})量到 ${s.refFont}px / 行高 ${s.refLine}px,不是規格的 ${spec}px / 行高 ${line}`)
      }
      const pass = r.samples.every((s) => s.font === spec && s.line === s.refLine && (s.height === null || Math.abs(s.height - s.refHeight) <= HEIGHT_TOLERANCE_PX))
      checks.push({ id: row.id, kind: 'contract', row, pass, detail: r.samples.map((s) => `「${s.text}」${s.font}px、行高 ${s.line}${s.height === null ? '' : `、字形框高 ${s.height.toFixed(2)}`}(規格 ${spec}px、行高 ${s.refLine}、參考高 ${s.refHeight.toFixed(2)})`).join(';') })
    }
    checks.push({ id: 'C-plain-page', kind: 'control', pass: m.plain.page === pageDefaultPx, detail: `頁面預設外層裡的純文字 ${m.plain.page}px(應 = --font-body-size ${tokenRaw} = ${pageDefaultPx}px;body 的字級住在 base.css)` })
    checks.push({ id: 'C-plain-sentinel', kind: 'control', pass: m.plain.sentinel === SENTINEL_PX, detail: `${SENTINEL_PX}px 外層裡的純文字 ${m.plain.sentinel}px(應 ${SENTINEL_PX};證明繼承外層在這裡看得見)` })
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true })
      const file = resolve(SHOT_DIR, `field-view-font-size-${mutate ? 'mutant' : 'current'}.png`)
      await page.locator('[data-shot]').screenshot({ path: file })
      console.log(`  (畫面:${file})`)
    }
    return { label, checks, pageDefaultPx }
  } finally {
    dispose()
  }
}

const groupKey = ({ row }) => `${row.comp} ${row.mode === 'edit' ? '編輯態' : row.host === 'alone' ? '檢視態,單獨用' : `檢視態${COMPONENTS[row.comp].icons ? `,showDisplayEndIcon=${row.icon}` : ''}`}`
function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  const groups = new Map()
  for (const c of checks.filter((x) => x.kind === 'contract')) {
    const k = groupKey(c); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c)
  }
  for (const [k, cs] of groups) {
    const red = cs.filter((c) => !c.pass)
    console.log(`  ${red.length ? '✗' : '✓'} ${k.padEnd(48)} ${cs.length - red.length}/${cs.length} 列 = 規格值`)
    for (const c of red) console.log(`      ✗ ${c.row.size} ${{ value: '有值', tags: 'Tag', empty: '空值' }[c.row.content]} ${c.row.ctx === 'page' ? '頁面預設外層' : `${SENTINEL_PX}px 外層`}:${c.detail}`)
  }
  for (const c of checks.filter((x) => x.kind === 'control')) console.log(`  ${c.pass ? '✓' : '✗'} [對照] ${c.id}:${c.detail}`)
}
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
/** 判定紅的那一行 —— 判定模式與 selftest 基準共用(npm 別名與 CI 只跑 --selftest,基準紅就是產品裁決,不能只印「量具不可信」) */
const verdictRedLine = (red) => `\n✗ Field 檢視態字級:${red.length} 列不等於規格值(${red.join(' / ')})—— SSOT field-controls.spec.md「(e) View typography canonical」`

let browser
try {
  browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  const openPage = async (each) => (await each.newContext({ viewport: { width: 1280, height: 960 }, deviceScaleFactor: SHOT_DIR ? 2 : 1, colorScheme: 'light', reducedMotion: 'reduce' })).newPage()
  const page = await openPage(browser)
  const rootLabel = SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT
  const gaps = []
  for (const { what, now, listed } of COVERAGE) {
    const lack = coverageProblems(now, listed).map((g) => `${what}:${g.file} ${g.why}`)
    for (const line of lack) console.log(`✗ ${line}`)
    if (!lack.length) console.log(`✓ ${what} ${now.length} 支,每一支都量到或寫明不用量`)
    gaps.push(...lack)
  }
  if (!SELFTEST) {
    const result = await runVariant(page, `原始碼 = ${rootLabel}`, null)
    report(result)
    const red = redIds(result.checks)
    if (red.length) console.log(verdictRedLine(red))
    if (red.length || gaps.length) process.exitCode = 1
    else console.log(`\n✓ Field 檢視態字級:${result.checks.filter((c) => c.kind === 'contract').length} 列全部等於規格值(${Object.keys(COMPONENTS).length} 個元件),對照 ${result.checks.filter((c) => c.kind === 'control').length} 列綠`)
  } else {
    const baseline = await runVariant(page, '現行原始碼(selftest 基準,必須全綠)', null)
    report(baseline)
    const problems = [...gaps]
    // 完整性檢查的對照:名單逐一少一支,必須剛好點名那一支;多一支不存在的,也要點名
    for (const { what, now, listed } of COVERAGE) {
      const named = (list) => coverageProblems(now, list).map((g) => g.file).join(' / ')
      for (const file of listed) if (named(listed.filter((f) => f !== file)) !== file) problems.push(`${what}的名單少了 ${file},完整性檢查沒有剛好點名它`)
      if (named([...listed, 'Gone/gone.tsx']) !== 'Gone/gone.tsx') problems.push(`${what}的名單上有不存在的檔,完整性檢查沒有點名`)
    }
    if (redIds(baseline.checks).length) {
      console.log(verdictRedLine(redIds(baseline.checks)))
      problems.push(`現行原始碼本身就紅(${redIds(baseline.checks).join(' / ')}),突變的紅燈無法歸因`)
    }
    const contractIds = baseline.checks.filter((c) => c.kind === 'contract').map((c) => c.id)
    const covered = new Set()
    const judge = (result, m) => {
      report(result)
      const red = redIds(result.checks)
      // 突變只改元件原始碼,頁面預設不該跟著變;變了 = 突變碰到的是量具
      if (result.pageDefaultPx !== baseline.pageDefaultPx) problems.push(`${m.id}:頁面預設從 ${baseline.pageDefaultPx}px 變成 ${result.pageDefaultPx}px —— 突變弄壞的是量具,不是契約`)
      const want = ROWS.filter((r) => m.redWhen(r, { pageDefaultPx: result.pageDefaultPx })).map((r) => r.id).sort()
      const controlRed = result.checks.filter((c) => c.kind === 'control' && !c.pass).map((c) => c.id)
      if (controlRed.length) problems.push(`${m.id}:對照列 ${controlRed.join(' / ')} 紅了 —— 突變弄壞的是量具,不是契約`)
      if (JSON.stringify(red) !== JSON.stringify(want)) {
        const extra = red.filter((id) => !want.includes(id)); const lack = want.filter((id) => !red.includes(id))
        problems.push(`${m.id}:紅了 ${red.length} 列、應剛好 ${want.length} 列(多紅:${extra.join(', ') || '無'};該紅沒紅:${lack.join(', ') || '無'})`)
      } else {
        console.log(`  → 突變 ${m.id} 剛好紅了該紅的 ${want.length} 列`)
      }
      for (const id of red) covered.add(id)
    }
    await runLanes({
      items: MUTANTS, lanes: LANES, onResult: judge,
      ...pageLanes({ launch: () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }), openPage }),
      run: (m, lane) => runVariant(lane.page, `突變 ${m.id}:${m.what}`, mutantFor(SOURCE_ROOT, m.file, m.apply)).catch((error) => {
        if (error instanceof InstrumentError) error.message = `突變 ${m.id}:${error.message}`
        throw error
      }),
    })
    const uncovered = contractIds.filter((id) => !covered.has(id))
    if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(`\n✓ selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的列(契約 ${contractIds.length} 列全被覆蓋),對照列全程綠;名單少哪一支就點名哪一支 —— 量具會紅`)
    }
  }
} catch (error) {
  if (error instanceof InstrumentError) {
    console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
    process.exitCode = 1
  } else {
    // 非預期例外:印出來並判紅,不往外丟 —— 收尾可能直接結束行程,往外丟的例外會被吞掉(exit 0 = 假綠)
    console.error(error)
    process.exitCode = 1
  }
} finally {
  // 瀏覽器關不掉時最多等 5 秒(自己關要等 30 秒,單支預算只有 3 分鐘)
  await closeBrowsersAtExit([browser])
}
