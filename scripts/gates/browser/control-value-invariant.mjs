#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#`mode` prop(Field mode,正交於 size) 「**部分勾選(`checked="indeterminate"`)在 `view` 與 Field 內的 `readonly` 畫橫槓**」
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#`mode` prop(Field mode,正交於 size) 「CheckboxGroup 的選項連名稱一起畫」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#Mode — 表單三態 (view 見下方 View 段) 「Checkbox 部分勾選 = Minus 橫槓」
 * @implements packages/design-system/src/components/SelectionControl/selection-item.spec.md#唯讀 「游標在控件與文字上都是一般箭頭,不是手形」
 * @implements packages/design-system/src/components/SelectionControl/selection-item.spec.md#停用 「**照控件的狀態**:控件停用了,同一列的文字與圖示就跟著變、游標是禁止符號,不用在列上再寫一次 `disabled`」
 * @implements packages/design-system/src/components/Slider/slider.spec.md#鍵盤操作 「**Home / End**:把**正在操作的那一顆**(焦點所在的把手)移到 `min` / `max`」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#單選 vs 多選 「打開之後才出現的,出現時反白補放到它、捲到看得見」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#選值控件的狀態 API 共同理由(Dim 26) 「用滑鼠、鍵盤或打字打開都通知一次,收起也一次;沒有真的開關就不通知」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#欄位內搜尋框的寬度 「欄位內搜尋框的最小寬 = **打的字的寬 + 插入點**,空的時候只剩插入點」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#Mode — 表單三態 (view 見下方 View 段) 「可以改的時候送得出值的控件(給了 `name`),唯讀時照舊送同一個值;停用的不送」
 * @implements packages/design-system/src/components/Input/input.spec.md#寬度(`width`;Auto-width AR46,2026-04-21) 「寬度上限 = 父容器可用寬(wrapper `inline-flex w-auto max-w-full`);超過後 input 不再增寬」
 * @gate-contract
 *   保證: 控件的值怎麼顯示、怎麼改、怎麼送出。
 *        Checkbox / Switch 的檢視與唯讀只有圖示、沒有文字(長出文字 = 這裡紅,改去 field-view-font-size-invariant.mjs 量字級);部分勾選是橫槓。
 *        CheckboxGroup 的選項在檢視時(group-names):每一項都列(沒勾的也列)、圖示對、讀屏念一次「選項名稱 + 是 / 否」,名稱不是手形;圖示在唯讀方框的正中間,名稱與說明的位置、字級、行高、字色、列高、
 *        換行跟同一組唯讀逐項相同(直排、橫排、窄到換行、頭像加說明、lg)。
 *        自己帶文字的勾選框、單選、開關(cursor-on-text):文字上的游標,唯讀是一般箭頭、停用是禁止符號、可以改是手形;單選另有一格整組停用、選項列自己沒寫停用;可以改的一列、說明裡放了另一列停用的,外層仍是手形、一般字色;反過來外層停用、裡面那一列可用時,裡面的仍是手形、一般字色(圖示也是);唯讀也一樣不影響另一列。唯讀的組裡停用的那一項仍是禁止符號。
 *        單選與分段選擇的選項包在產品自己的元件、卡片裡,或跟小標題、分開寫的標籤放在一起(selected-text):唯讀與純顯示都只有選中那一項的字、一行高。
 *        範圍滑桿的 Home / End 改的是正在操作的那一顆(slider-keys;真的 Tab 到那一顆再按):值、讀屏的值、焦點、送出次數。
 *        單選清單已選的那一項打開之後才出現(late-*:選項晚到、先到一部分、打開才重抓、值晚到):Enter / 空白 / Tab 都不改值、那一列看得見;使用者搬過反白、滑過選項、打過字就照他的。
 *        有浮層的欄位的開關通知(told-*:Select、Combobox、PeoplePicker、DatePicker、TimePicker):點、Enter、空白、↓、打字打開各恰一次「開」,Esc、選完、清除 × 收起各恰一次「關」,關著再按 Esc 不通知;日期、時間欄放在對話框裡,關著按 Esc 關的是對話框(told-*-dialog)。
 *        Combobox 換行又在欄位內搜尋(wrap-caret):標籤剛好佔滿最後一列時,點進去看得到插入點(染紅後數像素),欄位高與不可搜尋時相同(不多一列)。
 *        原生表單送出(form-*):給了 name 的控件,唯讀(原生 readOnly、mode、Field 三種寫法)送的跟可以改時一樣,沒有值也一樣;停用的不送。
 *        依內容寬(hug-room):值很長時欄位最多跟容器一樣寬,夾在一句話中間、單獨一塊、直排、橫排都一樣;值很短時照內容寬。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上造單一根因突變,每個突變必須**剛好**紅它的 `red` 那幾列,每一條非對照列都要被某個突變弄紅過。
 *   綠: 現行原始碼每一列都符合,對照列在每個突變上都綠。harness 載不起來 / 量不到 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *        量字的兩列(group-names 窄到換行、wrap-caret 標籤佔滿一列)靠中文字寬把版面撐成要量的樣子,先確認中文由真的中文字型畫(probeCjkFont);不成立 = 儀器失效。
 *   註: 2026-12-27 從 field-view-font-size-invariant.mjs 拆出來(那一支在 CI 跑到 180 秒的單支上限);列、突變、判定一字沒改。
 *
 * 用法:
 *   node scripts/gates/browser/control-value-invariant.mjs                判定(現行原始碼;不需要 storybook 建置,只需要 Chromium)
 *   node scripts/gates/browser/control-value-invariant.mjs --selftest [--lanes=<n>]  對照組(全部單一根因突變;同時開幾個瀏覽器)
 *   node scripts/gates/browser/control-value-invariant.mjs --root=<dir>   改量另一棵原始碼(例:修改前的基準樹)
 */
import { lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { InstrumentError, replaceOnce, SLIDER_FIXED_EDGE_ENV } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const SELFTEST = process.argv.includes('--selftest')
/** 每個突變彼此獨立,分給幾個瀏覽器同時做(預設照核心數、最多 4);印的順序與判定跟一件一件跑時相同 */
const LANES = lanesFromArgs()
const launch = () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
/** 中文字變窄就不換行、標籤不滿一列,要量的情況根本沒出現:先確認字型,不成立不得讀成通過 */
const needCjkFont = async (page) => { const font = await probeCjkFont(page); if (!font.ok) throw new InstrumentError(describeCjkFont(font)) }

// ── 布林值的符號:部分勾選在檢視與唯讀都是橫槓,跟可以改時同一個(checkbox.spec.md「`mode` prop」);Switch 同一組勾 / 叉。
// 這兩個元件的檢視態只有圖示、沒有文字,所以不量字級(field-view-font-size-invariant.mjs 的 NOT_MEASURED);長出文字 = 這裡紅,改去那一支量字級 ──
const BOOLEAN_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Mail } from 'lucide-react'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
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
// 勾選群組的檢視與唯讀各畫一次,逐項比
const person = (alt: string) => ({ src: '', alt })
const GROUPS: Record<string, { size?: 'lg'; width?: number; el: any }> = {
  down: { el: <CheckboxGroup><Checkbox label="電子郵件" checked /><Checkbox label="簡訊" checked={false} /><Checkbox label="手機推播" description="登入過手機版才收得到" checked /></CheckboxGroup> },
  across: { el: <CheckboxGroup orientation="horizontal"><Checkbox label="電子郵件" checked /><Checkbox label="簡訊" checked={false} /><Checkbox label="手機推播" checked /></CheckboxGroup> },
  narrow: { width: 150, el: <CheckboxGroup><Checkbox label="每週一寄送專案進度與待辦事項摘要" description="寄到登入用的信箱,週末不寄" icon={Mail} checked /><Checkbox label="簡訊" checked={false} /><Checkbox label="手機推播" checked /></CheckboxGroup> },
  faces: { el: <CheckboxGroup><Checkbox label="Ada Chen" description="設計師" avatar={person('Ada Chen')} checked /><Checkbox label="Bo Lin" avatar={person('Bo Lin')} checked={false} /><Checkbox label="Cy Wu" description="工程師" readingMode="scanning" avatar={person('Cy Wu')} checked /></CheckboxGroup> },
  large: { size: 'lg', el: <CheckboxGroup><Checkbox label="電子郵件" checked /><Checkbox label="簡訊" checked={false} /><Checkbox label="手機推播" description="登入過手機版才收得到" checked /></CheckboxGroup> },
}
const Groups = () => <>{['view', 'readonly'].flatMap((mode) => Object.entries(GROUPS).map(([k, { size, width = 320, el }]) => <div key={mode + k} data-group={mode + ' ' + k} style={{ width }}><Field mode={mode as any} size={size}><FieldLabel>通知方式</FieldLabel>{el}</Field></div>))}</>
w.__show = (id: string) => root.render(<TooltipProvider key={id}><div data-case={id}>{id === 'cursor' ? <Ways /> : id === 'groups' ? <Groups /> : id === 'texts' ? <Texts /> : Object.entries(CELLS).map(([k, control]) => <div key={k} data-v={k}><Field mode={id as any}><FieldLabel>專案通知</FieldLabel>{control}</Field></div>)}</div></TooltipProvider>)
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
/** 勾選群組的檢視:每一項的圖示與名稱都在,排法跟唯讀逐項相同 */
const groupNamesRow = { id: 'group-names', group: 'boolean', show: 'groups', what: '勾選群組的檢視:沒勾的也列,圖示與名稱都在、讀屏念一次「選項名稱 + 是 / 否」、名稱不是手形;排法與唯讀逐項相同', run: async ({ page }) => {
  await needCjkFont(page)
  const got = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-group]')].map((el) => {
    const group = el.querySelector('[role="group"]'), at = group.getBoundingClientRect(), near = (n) => Math.round(n * 2) / 2
    return [el.dataset.group, [...group.children].map((row) => {
      const box = row.getBoundingClientRect(), walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT), texts = []
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.parentElement.closest('.sr-only')) continue // 只給讀屏的「是 / 否」
        const range = document.createRange(); range.selectNodeContents(n)
        const style = getComputedStyle(n.parentElement)
        texts.push([n.textContent, ...[...range.getClientRects()].map((q) => [q.left - at.left, q.top - at.top, q.width, q.height].map(near).join(',')), style.fontSize, style.lineHeight, style.color].join(' '))
      }
      const cell = row.querySelector('[data-selection-control]') ?? row, icon = cell.querySelector('svg'), mark = (cell.querySelector('[role="checkbox"]') ?? icon).getBoundingClientRect()
      return { layout: [near(box.left - at.left), near(box.top - at.top), near(box.width), near(box.height), ...texts].join(' | '), icon: /lucide-(minus|check|x)\b/.exec(icon?.getAttribute('class') ?? '')?.[1], center: [near((mark.left + mark.right) / 2 - at.left), near((mark.top + mark.bottom) / 2 - at.top)].join(','), hand: getComputedStyle(row.querySelector('[class*="break-words"]') ?? row).cursor === 'pointer' }
    })]
  })))
  const wrong = []
  for (const key of Object.keys(got).filter((k) => k.startsWith('view ')).map((k) => k.slice(5))) {
    const view = got[`view ${key}`], read = got[`readonly ${key}`]
    if (view.map((row) => row.icon).join() !== 'check,x,check') wrong.push(`${key} 圖示 ${view.map((row) => row.icon ?? '沒有').join()}`)
    if (view.some((row) => row.hand)) wrong.push(`${key} 名稱是手形`)
    if (view.map((row) => row.center).join() !== read.map((row) => row.center).join()) wrong.push(`${key} 圖示中心 ${view[0].center}、唯讀方框中心 ${read[0].center}`)
    read.forEach((row, i) => { if (view[i]?.layout !== row.layout) wrong.push(`${key} 第 ${i + 1} 項排法:檢視「${view[i]?.layout ?? '沒有這一列'}」、唯讀「${row.layout}」`) })
  }
  // 讀屏念的整段(瀏覽器的無障礙樹):每一項只念一次名稱,值接在後面
  const said = (await page.locator('[data-group="view down"] [role="group"]').ariaSnapshot()).replace(/^- group "通知方式":\s*/, '').replace(/\s*- (?:text: |paragraph: )/g, ' ').trim()
  if (said !== '電子郵件 是 簡訊 否 手機推播 是 登入過手機版才收得到') wrong.push(`讀屏念「${said}」`)
  return [Object.keys(got).length === 10 && wrong.length === 0, wrong.length ? wrong.slice(0, 4).join(';') : `${Object.keys(got).length / 2} 種群組,每項與唯讀相同`]
} }
const booleanExit = await runSourceRows({
  name: 'field-view-boolean', harness: BOOLEAN_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
  rows: [cursorRow, selectedTextRow, groupNamesRow, ...['view', 'readonly'].flatMap((mode) => {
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
    { id: 'group-view-names-dropped', group: 'boolean', what: '勾選群組的檢視只剩圖示,看不到是哪一項(修前)', file: 'components/Checkbox/checkbox.tsx', red: ['group-names'],
      apply: (s) => replaceOnce(s, /if \(!namedOption\) return valueEl/, 'return valueEl') },
    { id: 'group-view-checked-only', group: 'boolean', what: '勾選群組的檢視不列沒勾的', file: 'components/Checkbox/checkbox.tsx', red: ['group-names'],
      apply: (s) => replaceOnce(s, /if \(!namedOption\) return valueEl/, '$&\n      if (!resolvedChecked) return null') },
    { id: 'group-view-icon-off', group: 'boolean', what: '圖示在格子裡靠左,比唯讀的方框偏 1–2px', file: 'components/Checkbox/checkbox.tsx', red: ['group-names'],
      apply: (s) => replaceOnce(s, /'items-center justify-center', CHECKBOX_BOX_SIZE/, "'items-center', CHECKBOX_BOX_SIZE") },
    { id: 'group-view-icon-narrower', group: 'boolean', what: '圖示的格子比方框小,名稱比唯讀往左', file: 'components/Checkbox/checkbox.tsx', red: ['group-names'],
      apply: (s) => replaceOnce(s, /namedOption && \['items-center justify-center', CHECKBOX_BOX_SIZE\[sizeKey\]\]/, 'false') },
    { id: 'group-view-name-twice', group: 'boolean', what: '圖示自己也念,名稱與值各念兩次', file: 'components/Checkbox/checkbox.tsx', red: ['group-names'],
      apply: (s) => replaceOnce(s, /valueInName \? \{\} : \{ role: 'img'/, "false ? {} : { role: 'img'") },
    { id: 'group-view-value-unread', group: 'boolean', what: '讀屏只念名稱,沒念有沒有勾', file: 'components/Checkbox/checkbox.tsx', red: ['group-names'],
      apply: (s) => replaceOnce(s, /<span className="sr-only"> \{viewAriaLabel\}<\/span>/, '') },
    { id: 'group-view-name-pointer', group: 'boolean', what: '檢視的名稱點不了卻是手形', file: 'components/SelectionControl/selection-item.tsx', red: ['group-names'],
      apply: (s) => replaceOnce(s, /!htmlFor \? 'text-foreground' : /, '') },
    { id: 'mixed-as-false', group: 'boolean', what: '部分勾選畫成叉(修前)', file: 'components/SelectionControl/boolean-value.tsx', red: ['mixed-view', 'mixed-readonly'],
      apply: (s) => replaceOnce(s, /checked === 'indeterminate' \? Minus : checked \? Check : X/, 'checked === true ? Check : X') },
    { id: 'switch-view-no-icon', group: 'boolean', what: 'Switch 檢視態沒有圖示', file: 'components/Switch/switch.tsx', red: ['switch-view'],
      apply: (s) => replaceOnce(s, /<BooleanValueIcon checked=\{isChecked\} size=\{sizeKey\} \/>/, '{null}') },
    { id: 'value-with-text', group: 'boolean', what: '圖示旁邊多了文字', file: 'components/SelectionControl/boolean-value.tsx', red: ['group-names', 'mixed-view', 'mixed-readonly', 'switch-view', 'switch-readonly'],
      apply: (s) => replaceOnce(s, /return (<Icon aria-hidden className=\{cn\(booleanIconSize\[size\], 'text-foreground', className\)\} \/>)/, 'return <>$1<span>已開啟</span></>') },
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
const sliderExit = booleanExit || await runSourceRows({
  name: 'slider-keys', harness: SLIDER_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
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

// ── 下拉清單:已選的那一項晚到、開關通知 ──
const MENU_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/design-system/components/Dialog/dialog'
const w = window as any
const root = createRoot(document.getElementById('root')!)
const ALL = Array.from({ length: 60 }, (_, i) => ({ value: 'v' + (i + 1), label: 'Item ' + (i + 1) }))
const people = (list: any[]) => list.map((o) => ({ id: o.value, name: o.label }))
const told = (open: boolean) => { w.__told[w.__told.length - 1].push(open) }
/** 選項由頁面端 w.__options(幾筆) 放進來;打開時才去抓(refetch)= onOpenChange(true) 清空、由 __options 放回來 */
const Late = ({ start = 0, value = 'v3', late = false, refetch = false, Kind = Select, ...props }: any) => {
  const [count, setCount] = React.useState(start), [now, setNow] = React.useState(late ? null : value)
  w.__options = (n: number) => flushSync(() => { setCount(n); if (late) setNow(value) })
  const options = ALL.slice(0, count)
  const set = (next: any) => setNow(Array.isArray(next) ? next[0].id : next)
  const own = Kind === PeoplePicker ? { people: people(options), value: now && { id: now, name: 'Item 3' } } : { options, value: now }
  return <><div data-now={now ?? ''} /><Kind aria-label="品項" optionsLoading={count === 0} onChange={set} onOpenChange={refetch ? (open: boolean) => { if (open) setCount(0) } : undefined} {...own} {...props} /></>
}
const DateField = () => <DatePicker aria-label="到貨日" value="2026-12-20" onChange={() => {}} onOpenChange={told} />
const TimeField = () => <TimePicker aria-label="到貨時間" value="10:30" onChange={() => {}} onOpenChange={told} />
const InDialog = ({ children }: any) => <Dialog defaultOpen><DialogContent><DialogHeader><DialogTitle>修改出貨單</DialogTitle></DialogHeader><DialogBody>{children}</DialogBody></DialogContent></Dialog>
const CASES: Record<string, () => any> = {
  'told-date': () => <DateField />, 'told-time': () => <TimeField />, 'told-date-dialog': () => <InDialog><DateField /></InDialog>, 'told-time-dialog': () => <InDialog><TimeField /></InDialog>,
  all: () => <Late />, part: () => <Late start={2} />, 'part-search': () => <Late start={2} searchable />, refetch: () => <Late start={5} refetch searchable />, value: () => <Late start={0} late />,
  person: () => <Late Kind={PeoplePicker} />, far: () => <Late value="v40" virtualScroll />,
  'told-select': () => <Select aria-label="品項" options={ALL.slice(0, 5)} defaultValue="v3" clearable onOpenChange={told} />,
  'told-select-search': () => <Select aria-label="品項" options={ALL.slice(0, 5)} defaultValue="v3" clearable searchable onOpenChange={told} />,
  'told-combobox': () => <Combobox aria-label="品項" options={ALL.slice(0, 5)} value={['v3']} onChange={() => {}} searchable onOpenChange={told} />,
  'told-person': () => <PeoplePicker aria-label="品項" people={people(ALL.slice(0, 5))} value={{ id: 'v3', name: 'Item 3' }} onChange={() => {}} onOpenChange={told} />,
}
const LONG = ['產品路線圖與季度規劃與排程', '設計系統元件與規格與範例頁'].map((label, i) => ({ value: 'w' + i, label }))
for (const size of ['sm', 'md', 'lg'] as const) for (const count of [1, 2]) for (const search of [true, false]) CASES[['caret', size, count, search ? 'search' : 'plain'].join('-')] = () =>
  <Combobox aria-label="專案" width={150} wrap size={size} options={LONG} value={LONG.slice(0, count).map((o) => o.value)} onChange={() => {}} searchable={search} {...(search ? { searchIn: 'trigger' } : {})} />
let n = 0
w.__told = []
w.__show = (id: string) => { w.__told.push([]); flushSync(() => root.render(<TooltipProvider key={n++}><div data-case={id} style={{ width: 320, padding: 16 }}>{CASES[id]()}</div></TooltipProvider>)) }
root.render(<p data-harness-ready="">ready</p>)
`
const FIELD = '[data-case] [role="combobox"]'
const isOpen = (page, want) => page.waitForFunction((open) => !!document.querySelector('[role="dialog"]') === open, want, { timeout: 5000 }).catch(() => { throw new InstrumentError(`浮層${want ? '沒有打開' : '沒有收起'}`) })
/** 打開 → 照 steps 做(數字 = 放進幾筆選項,'滑過' = 指標移到第 2 列,'打「…」' = 打字,其餘 = 按鍵)→ 讀反白與值 */
const lateRow = (id, show, steps, want, what) => ({ id: `late-${id}`, group: 'late-selected', show, what, run: async ({ page, d }) => {
  if (steps[0] === '鍵盤') { await page.focus(FIELD); await d.press('ArrowDown') } else await d.click(FIELD)
  await isOpen(page, true)
  const mark = () => page.evaluate(() => {
    const list = document.querySelector('[cmdk-list]'), row = document.querySelector('[cmdk-item][data-selected="true"]')
    if (!row) return '沒有反白'
    let box = list; while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
    const at = row.getBoundingClientRect(), area = (box && box.closest('[cmdk-root]') ? box : list).getBoundingClientRect()
    return `${row.getAttribute('data-value')}${at.top >= area.top - 1 && at.bottom <= area.bottom + 1 ? '' : '(捲不到)'}${document.activeElement?.getAttribute('aria-activedescendant') === row.id ? '' : '(讀屏沒指到)'}`
  })
  let at = ''
  for (const step of steps.slice(1)) {
    if (typeof step === 'number') { await page.evaluate((n) => window.__options(n), step); await d.settle(); at = await mark() }
    else if (step === '滑過') { const box = await page.locator('[cmdk-item]').nth(1).boundingBox(); await page.mouse.move(box.x + 30, box.y + 10); await page.mouse.move(box.x + 40, box.y + 12); await d.settle() }
    else if (step.startsWith('打')) await d.type(step.slice(1))
    else await d.press(step)
  }
  const got = `反白 ${at};值 ${await page.getAttribute('[data-now]', 'data-now')}`
  return [got === `反白 ${want[0]};值 ${want[1]}`, got]
} })
const toldRow = (id, ways, extra, what) => ({ id, group: 'open-told', show: id, what, run: async ({ page, d }) => {
  const names = []
  await page.evaluate(() => { window.__told = [] })
  const start = async (name) => { names.push(name === ' ' ? '空白' : name); await page.evaluate((show) => window.__show(show), id) }
  const openBy = async (way) => { if (way === '點') await page.click(FIELD); else { await page.focus(FIELD); await page.keyboard.press(way) } await isOpen(page, true) }
  for (const way of ways) { await start(way); await openBy(way); await page.keyboard.press('Escape'); await isOpen(page, false); await page.focus(FIELD); await page.keyboard.press('Escape') } // 收起後焦點晚一點才回欄位:先放回去,第二下 Esc 才真的按在欄位上
  for (const [name, selector] of extra) { await start(name); await openBy('ArrowDown'); await page.click(selector); await isOpen(page, false); await page.focus(FIELD); await page.keyboard.press('Escape') }
  await d.settle()
  const told = await page.evaluate(() => window.__told.map((one) => one.map((open) => (open ? '開' : '關')).join('')))
  const wrong = told.flatMap((one, i) => (one === '開關' ? [] : [`${names[i]}「${one || '沒通知'}」`]))
  return [told.length === names.length && wrong.length === 0, wrong.length ? wrong.join('、') : `${names.length} 種各恰一次開、一次關`]
} })
/** 放在對話框裡、浮層關著:Esc 不是欄位的,關的是對話框,欄位也不通知(這一下由對話框認領,lib/overlay-escape.ts;修前也對,所以是對照列) */
const toldInDialogRow = (id, what) => ({ id, group: 'open-told', show: id, control: true, what, run: async ({ page }) => {
  await page.evaluate((show) => { window.__told = []; window.__show(show) }, id)
  await page.focus('[role="dialog"] [role="combobox"]')
  await page.keyboard.press('Escape')
  const closed = await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 5000 }).then(() => true, () => false)
  const told = await page.evaluate(() => window.__told.flat().map((open) => (open ? '開' : '關')).join(''))
  return [closed && !told, `對話框${closed ? '關了' : '還開著'}、欄位${told ? `通知「${told}」` : '沒有通知'}`]
} })
/** 換行 × 欄位內搜尋 × 標籤佔滿一列:插入點染紅、不讓它閃(caret-animation: manual),數畫出來幾個點 */
const caretRow = { id: 'wrap-caret', group: 'wrap-caret', show: 'caret-md-1-search', what: '標籤佔滿最後一列,點進欄位內搜尋框看得到插入點,也不多一列', run: async ({ page, d }) => {
  await needCjkFont(page)
  await page.addStyleTag({ content: 'input { caret-color: #f00 !important; caret-animation: manual !important }' })
  const wrong = [], heights = []
  for (const size of ['sm', 'md', 'lg']) for (const count of [1, 2]) {
    const height = []
    for (const way of ['plain', 'search']) { await page.evaluate((id) => window.__show(id), `caret-${size}-${count}-${way}`); await d.settle(); height.push((await page.locator(FIELD).boundingBox()).height) }
    await page.focus(`${FIELD} input[aria-autocomplete]`)
    const clip = await page.locator(FIELD).boundingBox()
    await d.settle()
    const shot = (await page.screenshot({ clip, caret: 'initial' })).toString('base64')
    const dots = await page.evaluate(async (data) => {
      const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }), ctx = canvas.getContext('2d')
      ctx.drawImage(image, 0, 0)
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      let red = 0; for (let k = 0; k < px.length; k += 4) if (px[k] > 200 && px[k + 1] < 80 && px[k + 2] < 80) red += 1
      return red
    }, shot)
    heights.push(height[1])
    if (!dots) wrong.push(`${size} ${count} 個標籤:看不到插入點`)
    if (height[0] !== height[1]) wrong.push(`${size} ${count} 個標籤:高 ${height[1]},不可搜尋時 ${height[0]}`)
  }
  return [heights.length === 6 && wrong.length === 0, wrong.length ? wrong.join('、') : `6 種都看得到,高 ${heights.join('/')}`]
} }
const KEEPS = ['v3', 'v3']
process.exitCode = sliderExit || await runSourceRows({
  name: 'menu-open', harness: MENU_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
  rows: [
    lateRow('enter', 'all', ['點', 5, 'Enter'], KEEPS, '選項全部晚到,按 Enter:值不變'),
    lateRow('space', 'all', ['點', 5, ' '], KEEPS, '同上,按空白鍵'),
    lateRow('tab', 'part', ['點', 5, 'Tab'], KEEPS, '先到一部分、已選的那一項後到,按 Tab:值不變'),
    lateRow('refetch', 'refetch', ['鍵盤', 5, 'Enter'], KEEPS, '用鍵盤打開 → 收到通知才重抓 → 選項回來 → Enter:值不變'),
    lateRow('value', 'value', ['點', 5, 'Enter'], KEEPS, '值跟選項一起晚到'),
    lateRow('person', 'person', ['點', 5, 'Enter'], ['Item 3', 'v3'], '單選人員(選項的值是名字),名單晚到'),
    lateRow('far', 'far', ['點', 60, 'Enter'], ['v40', 'v40'], '只畫看得到的長清單:已選的在後面,晚到也捲到看得見'),
    lateRow('emptied', 'part', ['點', 'ArrowDown', 0, 5, 'Enter'], KEEPS, '搬過反白、清單又清空重來:反白放回已選的那一項'),
    lateRow('key-on-empty', 'all', ['點', 'ArrowDown', 2, 5, 'Enter'], KEEPS, '清單還空著時按的方向鍵不算搬過'),
    lateRow('moved', 'part', ['點', 'ArrowDown', 5, 'Enter'], ['v2', 'v2'], '使用者用方向鍵搬到別列:不搶,照他的選'),
    lateRow('hover', 'part', ['點', '滑過', 5, 'Enter'], ['v2', 'v2'], '指標滑到別列:不搶'),
    lateRow('typed', 'part-search', ['點', '打Item', 0, 5, 'Enter'], ['v1', 'v1'], '打過字、結果清空重來:照「第一個符合項」'),
    toldRow('told-select', ['點', 'Enter', ' ', 'ArrowDown'], [['選完', '[cmdk-item] >> nth=0'], ['清除 ×', '[data-field-clear]']], 'Select 的開關通知'),
    toldRow('told-select-search', ['點', 'Enter', ' ', 'ArrowDown', 'a'], [['選完', '[cmdk-item] >> nth=0'], ['清除 ×', '[data-field-clear]']], 'Select 可搜尋的開關通知'),
    toldRow('told-combobox', ['點', 'Enter', ' ', 'ArrowDown', 'a'], [], 'Combobox 的開關通知'),
    toldRow('told-person', ['點', 'Enter', ' ', 'ArrowDown', 'a'], [['選完', '[cmdk-item] >> nth=0']], 'PeoplePicker 的開關通知'),
    toldRow('told-date', ['點', 'Enter', ' ', 'ArrowDown'], [], 'DatePicker 的開關通知'),
    toldRow('told-time', ['點', 'Enter', ' ', 'ArrowDown'], [], 'TimePicker 的開關通知'),
    toldInDialogRow('told-date-dialog', '對話框裡的 DatePicker 關著按 Esc → 關對話框、欄位不通知'),
    toldInDialogRow('told-time-dialog', '對話框裡的 TimePicker 關著按 Esc → 關對話框、欄位不通知'),
    caretRow,
  ],
  mutants: [
    { id: 'late-selected-ignored', group: 'late-selected', what: '已選的那一項晚到時反白留在第一項(修前)', file: 'components/SelectMenu/select-menu.tsx', red: ['late-enter', 'late-space', 'late-tab', 'late-refetch', 'late-value', 'late-person', 'late-far', 'late-emptied', 'late-key-on-empty'],
      apply: (s) => replaceOnce(s, /value=\{lateSelected\.value\}/, '') },
    { id: 'late-over-moved', group: 'late-selected', what: '使用者搬過反白照樣補放', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['late-moved', 'late-hover'],
      apply: (s) => replaceOnce(s, /!\(moved && getActiveOption\(commandRef\.current\)\)/, 'true') },
    { id: 'late-hover-unseen', group: 'late-selected', what: '滑過選項不算搬過', file: 'components/SelectMenu/select-menu.tsx', red: ['late-hover'],
      apply: (s) => replaceOnce(s, /onPointerMoveCapture=\{lateSelected\.onPointerMoveCapture\}/, '') },
    { id: 'late-over-typed', group: 'late-selected', what: '打過字照樣補放,蓋掉第一個符合項', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['late-typed'],
      apply: (s) => replaceOnce(s, /was\.selected === undefined && !typed/, 'was.selected === undefined') },
    { id: 'late-moved-outlives-list', group: 'late-selected', what: '清單清空重來了,還記著之前搬過', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['late-emptied'],
      apply: (s) => replaceOnce(s, /moved && getActiveOption\(commandRef\.current\)/, 'moved') },
    { id: 'late-empty-key-counts', group: 'late-selected', what: '清單空著時按的方向鍵也算搬過', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['late-key-on-empty'],
      apply: (s) => replaceOnce(s, /if \(moves && getActiveOption\(e\.currentTarget\)\)/, 'if (moves)') },
    { id: 'late-not-scrolled', group: 'late-selected', what: '反白放到了,沒有捲到', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['late-far'],
      apply: (s) => replaceOnce(s, /    pending\.current = undefined\n    active\.scrollIntoView\(\{ block: 'nearest' \}\)/, '    pending.current = undefined') },
    ...[['Select/select.tsx', 'select', ['told-select', 'told-select-search', 'told-person']], ['Combobox/combobox.tsx', 'combobox', ['told-combobox']]].flatMap(([file, id, red]) => [
      { id: `${id}-keys-untold`, group: 'open-told', what: `${id}:鍵盤與打字打開沒有通知(修前)`, file: `components/${file}`, red,
        apply: (s) => replaceOnce(replaceOnce(s, /const \[open, , setOpen\] = useControllable<boolean>\(\{ defaultValue: defaultOpen, onChange: onOpenChange \}\)/, 'const [open, setOpen] = React.useState(defaultOpen)'), /onOpenChange=\{setOpen\}/, 'onOpenChange={(o) => { setOpen(o); onOpenChange?.(o) }}') },
      { id: `${id}-told-again`, group: 'open-told', what: `${id}:關著再按 Esc 又通知一次「關」`, file: `components/${file}`, red,
        apply: (s) => replaceOnce(s, /const \[open, , setOpen\] = useControllable<boolean>/, 'const [open, setOpen] = useControllable<boolean>') },
    ]),
    ...['date', 'time'].map((id) => ({ id: `${id}-told-again`, group: 'open-told', what: `${id}:關著按 Esc 又通知一次「關」(修前)`, file: `components/${id === 'date' ? 'DatePicker/date' : 'TimePicker/time'}-picker.tsx`, red: [`told-${id}`],
      apply: (s) => replaceOnce(s, /const \[open, , setOpen\] = useControllable<boolean>/, 'const [open, setOpen] = useControllable<boolean>') })),
    { id: 'wrap-caret-no-room', group: 'wrap-caret', what: '空的搜尋框寬 0,插入點沒有地方畫(修前)', file: 'components/Combobox/combobox.tsx', red: ['wrap-caret'],
      apply: (s) => replaceOnce(s, /marginLeft: -tagAreaGap - 2, minWidth: 2/, 'marginLeft: -tagAreaGap, minWidth: 0') },
    { id: 'wrap-caret-own-line', group: 'wrap-caret', what: '空的搜尋框留了寬卻沒有往前疊,多出一列空白', file: 'components/Combobox/combobox.tsx', red: ['wrap-caret'],
      apply: (s) => replaceOnce(s, /marginLeft: -tagAreaGap - 2, minWidth: 2/, 'marginLeft: -tagAreaGap, minWidth: 2') },
  ],
})

// ── 依內容寬:值很長時最多跟容器一樣寬(input.spec.md「寬度」)──
const HUG_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Input } from '@/design-system/components/Input/input'
import { Select } from '@/design-system/components/Select/select'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
const noop = () => {}
const LONG = '採購單 PO-1001 九月供應商對帳與付款作業總表第二版修訂', PLACES: Record<string, any> = { 一句話中間: [{}, '改名 '], 單獨一塊: [{}, null], 直排靠左: [{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }, null], 橫排: [{ display: 'flex' }, <span key="t">改名</span>] }
const HUGS: Record<string, (value: string) => React.ReactNode> = {
  輸入框: (value) => <Input width="hug" value={value} onChange={noop} />, 輸入框唯讀: (value) => <Input width="hug" mode="readonly" value={value} onChange={noop} />, 輸入框檢視: (value) => <Input width="hug" mode="view" value={value} />, 帶字數: (value) => <Input width="hug" showCount value={value} onChange={noop} />,
  下拉: (value) => <Select width="hug" options={[{ value: 'a', label: value }]} value="a" />, 單人: (value) => <PeoplePicker width="hug" people={[{ id: 'a', name: value }]} value={{ id: 'a', name: value }} />,
}
const Hugs = () => <>{Object.entries(HUGS).flatMap(([kind, make]) => Object.entries(PLACES).flatMap(([place, [style, lead]]) => [[LONG, 'long'], ['九月', 'short']].map(([value, size]) => <div key={kind + place + size} data-hug={[kind, place].join('|')} data-size={size} style={{ width: 240, marginBottom: 8, ...style }}>{lead}{make(value)}</div>)))}</>
const root = createRoot(document.getElementById('root')!)
;(window as any).__show = () => root.render(<TooltipProvider><div data-case="hug"><Hugs /></div></TooltipProvider>)
root.render(<p data-harness-ready="">ready</p>)
`
const hugRow = { id: 'hug-room', group: 'hug-room', show: 'hug', what: '依內容寬:值很長時最多跟容器一樣寬,值很短時照內容寬;夾在一句話中間、單獨一塊、直排、橫排', run: async ({ page }) => {
  const got = await page.evaluate(() => [...document.querySelectorAll('[data-hug]')].map((box) => { const r = box.lastElementChild.getBoundingClientRect(), b = box.getBoundingClientRect(); return { name: box.dataset.hug, size: box.dataset.size, over: Math.round(r.right - b.right), width: Math.round(r.width), room: Math.round(b.width) } }))
  const bad = got.filter((c) => c.over > 0 || (c.size === 'short' ? c.width > c.room / 2 : c.width < c.room / 2))
  return [got.length === 48 && bad.length === 0, bad.length ? bad.map((c) => `「${c.name}」${c.size === 'long' ? '長' : '短'}字寬 ${c.width}、超出 ${c.over}`).join(';') : `${got.length} 格都對`]
} }
const recapped = (id, to) => (s) => { const next = s.replaceAll("'inline-flex w-auto max-w-full'", to); if (next === s) throw new Error(`SELFTEST-STALE ${id}`); return next }
process.exitCode ||= await runSourceRows({
  name: 'hug-room', harness: HUG_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
  rows: [hugRow],
  mutants: [
    { id: 'hug-no-cap', group: 'hug-room', what: '依內容寬的輸入框沒有上限(修前)', file: 'components/Input/input.tsx', red: ['hug-room'], apply: recapped('hug-no-cap', "'inline-flex w-auto'") },
    { id: 'hug-as-fill', group: 'hug-room', what: '依內容寬的輸入框變成撐滿', file: 'components/Input/input.tsx', red: ['hug-room'], apply: recapped('hug-as-fill', "'w-full'") },
  ],
})

// ── 送出 ──
// 會隨原生表單送的控件都在這裡;有值、沒有值各一份。DatePicker、TimePicker、Combobox、LinkInput、多選的 PeoplePicker 可以改時就不送,不在表裡
const FORM_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Field } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { Select } from '@/design-system/components/Select/select'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { Slider } from '@/design-system/components/Slider/slider'
const w = window as any, noop = () => {}
const LIN = { id: 'lin', name: '林怡君' }, OPTIONS = [{ value: 'net30', label: '月結 30 天' }]
const CONTROLS: Record<string, (full: boolean, p: any) => React.ReactNode> = {
  Input: (full, p) => <Input name="v" value={full ? '林怡君' : ''} onChange={noop} {...p} />,
  Textarea: (full, p) => <Textarea name="v" value={full ? '月底前付款' : ''} onChange={noop} {...p} />,
  NumberInput: (full, p) => <NumberInput name="v" value={full ? 1200 : null} {...p} />,
  Select: (full, p) => <Select name="v" options={OPTIONS} value={full ? 'net30' : undefined} {...p} />,
  PeoplePicker: (full, p) => <PeoplePicker name="v" people={[LIN]} value={full ? LIN : null} {...p} />,
  RadioGroup: (full, p) => <RadioGroup name="v" value={full ? 'mail' : ''} {...p}><RadioGroupItem value="mail" label="電子郵件" /></RadioGroup>,
  Checkbox: (full, p) => <Checkbox name="v" checked={full} {...p} />, Switch: (full, p) => <Switch name="v" checked={full} {...p} />,
  Slider: (full, p) => <Slider name="v" value={full ? [20, 60] : [0]} {...p} />,
}
const WAYS: Record<string, [any, any]> = { edit: [{}, {}], readOnly: [{}, { readOnly: true }], fieldReadonly: [{ mode: 'readonly' }, {}], disabled: [{}, { disabled: true }], fieldDisabled: [{ disabled: true }, {}] }
const Forms = () => <>{Object.entries(CONTROLS).flatMap(([kind, make]) => Object.entries(WAYS).flatMap(([way, [field, own]]) => [true, false].map((full) => <form key={kind + way + full} data-form={[kind, full ? '有值' : '沒有值', way].join('|')}><Field {...field}>{make(full, own)}</Field></form>)))}</>
const root = createRoot(document.getElementById('root')!)
w.__show = (id: string) => root.render(<TooltipProvider key={id}><div data-case={id}><Forms /></div></TooltipProvider>)
root.render(<p data-harness-ready="">ready</p>)
`
const sentRow = (id, what, judge) => ({ id, group: 'form', show: 'forms', what, run: async ({ page }) => {
  const sent = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-form]')].map((form) => [form.dataset.form, [...new FormData(form).entries()].map(([name, value]) => `${name}=${value}`).join('&') || '不送'])))
  const cells = Object.keys(sent).map((key) => key.split('|')), edit = (kind, full) => sent[`${kind}|${full}|edit`]
  if (cells.length !== 90 || ['Input', 'Textarea', 'NumberInput', 'Select', 'PeoplePicker'].some((kind) => edit(kind, '沒有值') !== 'v=')) throw new InstrumentError(`${id}:可以改的空欄位沒有送出空字串(${JSON.stringify(sent).slice(0, 200)})—— 量不到`)
  const bad = cases(cells, judge).filter(([kind, full, way]) => sent[`${kind}|${full}|${way}`] !== judge(way, edit(kind, full)))
  return [bad.length === 0, bad.length ? bad.map(([kind, full, way]) => `${kind} ${full} ${way} 送「${sent[`${kind}|${full}|${way}`]}」,應為「${judge(way, edit(kind, full))}」`).join(';') : `${cases(cells, judge).length} 格都對`]
} })
const cases = (cells, judge) => cells.filter(([, , way]) => judge(way, '') !== undefined)
process.exitCode ||= await runSourceRows({
  name: 'control-form', harness: FORM_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
  rows: [
    sentRow('form-readonly', '唯讀送的跟可以改時一樣,沒有值也一樣', (way, edit) => (way === 'readOnly' || way === 'fieldReadonly' ? edit : undefined)),
    sentRow('form-disabled', '停用的不送', (way) => (way === 'disabled' || way === 'fieldDisabled' ? '不送' : undefined)),
  ],
  mutants: [
    { id: 'empty-input-missing', group: 'form', what: '唯讀又沒有值的 Input 少了那一欄(修前)', file: 'components/Input/input.tsx', red: ['form-readonly'], apply: (s) => replaceOnce(s, /!isView && <ReadonlyFormValue/, 'false && <ReadonlyFormValue') },
    { id: 'empty-textarea-missing', group: 'form', what: '唯讀又沒有值的 Textarea 少了那一欄(修前)', file: 'components/Textarea/textarea.tsx', red: ['form-readonly'], apply: (s) => replaceOnce(s, /!isView && <ReadonlyFormValue/, 'false && <ReadonlyFormValue') },
    { id: 'disabled-slider-sent', group: 'form', what: '停用的滑桿照樣送出(修前)', file: 'components/Slider/slider.tsx', red: ['form-disabled'], apply: (s) => replaceOnce(s, /name=\{off \? undefined : props\.name\}/, 'name={props.name}') },
  ],
})
