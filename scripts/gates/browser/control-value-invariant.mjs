#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#`mode` prop(Field mode,正交於 size) 「**部分勾選(`checked="indeterminate"`)在 `view` 與 Field 內的 `readonly` 畫橫槓**」
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#`mode` prop(Field mode,正交於 size) 「CheckboxGroup 的選項連名稱一起畫」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#Mode — 表單三態 (view 見下方 View 段) 「Checkbox 部分勾選 = Minus 橫槓」
 * @implements packages/design-system/src/components/SelectionControl/selection-item.spec.md#唯讀 「游標在控件與文字上都是一般箭頭,不是手形」
 * @implements packages/design-system/src/components/SelectionControl/selection-item.spec.md#停用 「**照控件的狀態**:控件停用了,同一列的文字與圖示就跟著變、游標是禁止符號,不用在列上再寫一次 `disabled`」
 * @implements packages/design-system/src/components/Slider/slider.spec.md#鍵盤操作 「**Home / End**:把**正在操作的那一顆**(焦點所在的把手)移到 `min` / `max`」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#Mode — 表單三態 (view 見下方 View 段) 「可以改的時候送得出值的控件(給了 `name`),唯讀時照舊送同一個值;停用的不送」
 * @implements packages/design-system/src/components/Input/input.spec.md#寬度(`width`;Auto-width AR46,2026-04-21) 「寬度上限 = 父容器可用寬(wrapper `inline-flex w-auto max-w-full`);超過後 input 不再增寬」
 * @implements packages/design-system/src/components/Rating/rating.spec.md#邊界案例 「滑鼠停在星上時按方向鍵、`Home`、`End`:收掉滑鼠的預覽,畫鍵盤改好的分數」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#選值控件的狀態 API 共同理由(Dim 26) 「改值、重設、離開欄位、拖寬、關閉浮層,都通知原來那一筆的回呼」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#六、Selection × filter / sort 互動 「第一次畫出來、換資料後選的還是那幾列、已經全選再按 Ctrl+A,都不呼叫 `onSelectionChange`」
 * @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#A11y 預設 「打字的控件游標在字的最後,單行、多行都一樣」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#Inline Edit — per-column opt-in 「進編輯時游標在字的最後,換行欄跟單行一樣」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#選值控件的狀態 API 共同理由(Dim 26) 「重選目前這一項要不要通知？」
 * @gate-contract
 *   保證: 控件的值怎麼顯示、怎麼改、怎麼送出。
 *        Checkbox / Switch 的檢視與唯讀只有圖示、沒有文字(長出文字 = 這裡紅,改去 field-view-font-size-invariant.mjs 量字級);部分勾選是橫槓。
 *        CheckboxGroup 的選項在檢視時(group-names):每一項都列(沒勾的也列)、圖示對、讀屏念一次「選項名稱 + 是 / 否」,名稱不是手形;圖示在唯讀方框的正中間,名稱與說明的位置、字級、行高、字色、列高、
 *        換行跟同一組唯讀逐項相同(直排、橫排、窄到換行、頭像加說明、lg)。
 *        自己帶文字的勾選框、單選、開關(cursor-on-text):文字上的游標,唯讀是一般箭頭、停用是禁止符號、可以改是手形;單選另有一格整組停用、選項列自己沒寫停用;可以改的一列、說明裡放了另一列停用的,外層仍是手形、一般字色;反過來外層停用、裡面那一列可用時,裡面的仍是手形、一般字色(圖示也是);唯讀也一樣不影響另一列。唯讀的組裡停用的那一項仍是禁止符號。
 *        單選與分段選擇的選項包在產品自己的元件、卡片裡,或跟小標題、分開寫的標籤放在一起(selected-text):唯讀與純顯示都只有選中那一項的字、一行高。
 *        範圍滑桿的 Home / End 改的是正在操作的那一顆(slider-keys;真的 Tab 到那一顆再按):值、讀屏的值、焦點、送出次數。
 *        評分(rating-keys):滑鼠停在星上時按鍵,畫的是鍵盤改好的分數、跟讀屏同一個;滑鼠再動才畫回預覽;清回沒評看得到空星;變成載入中、停用、唯讀就收掉預覽。
 *        原生表單送出(form-*):給了 name 的控件,唯讀(原生 readOnly、mode、Field 三種寫法)送的跟可以改時一樣,沒有值也一樣;停用的不送。
 *        依內容寬(hug-room):值很長時欄位最多跟容器一樣寬,夾在一句話中間、單獨一塊、直排、橫排都一樣;值很短時照內容寬。
 *        進編輯接著打的字接在最後面(edit-end-*):表格的格與就地編輯,單行、多行都一樣;多行設了最高行數時,用鍵盤進編輯看得到游標,用滑鼠點進來的不捲。
 *        換到另一筆、還在載入時(pending-*):畫面上還是原來那一筆,改值、改行事曆的事件、離開欄位、重設、拖寬、收合選單、版面代為關閉 AI 面板、換反白、開關浮層都算在它身上,不是還沒到的那一筆。
 *        開合、位置、看哪個月、目前頁傳 null(null-*):跟沒給一樣 —— 照預設畫、點了自己會動、照樣通知(`hooks/use-controllable.ts` 檔頭)。
 *        沒有變就不通知(once-*):資料表第一次畫出來、換資料、已經全選再按 Ctrl+A,不通知選取;欄寬一次調整只通知一次,寬沒變不通知。真的變了的那一次照樣通知,而且值對;產品給的選取有重複的列、產品晚一點才收下,都不會少通知。
 *        單選重選同一項(same-*):不通知,清單、日曆照收,焦點不掉;換別項照送。同一天、同一刻、同一段期間看內容;產品還沒換上時換回來照送;表格格子結束編輯、不送儲存;篩選面板已經填的值還在。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上造單一根因突變,每個突變必須**剛好**紅它的 `red` 那幾列,每一條非對照列都要被某個突變弄紅過。
 *   綠: 現行原始碼每一列都符合,對照列在每個突變上都綠。harness 載不起來 / 量不到 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *        量字的那一列(group-names 窄到換行)靠中文字寬把版面撐成要量的樣子,先確認中文由真的中文字型畫(probeCjkFont);不成立 = 儀器失效。
 *   註: 2026-12-27 從 field-view-font-size-invariant.mjs 拆出來(那一支在 CI 跑到 180 秒的單支上限)。同一天有浮層的欄位那一段再拆到 picker-open-invariant.mjs(同一個原因)。2026-12-28 清單反白那一段再拆到 command-highlight-gone-invariant.mjs(同一個原因)。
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
    { id: 'group-view-name-twice', group: 'boolean', what: '圖示自己也念,名稱與值各念兩次', file: 'components/SelectionControl/boolean-value.tsx', red: ['group-names'],
      apply: (s) => replaceOnce(s, /valueInName \? \{\} : \{ role: 'img'/, "false ? {} : { role: 'img'") },
    { id: 'group-view-value-unread', group: 'boolean', what: '讀屏只念名稱,沒念有沒有勾', file: 'components/Checkbox/checkbox.tsx', red: ['group-names'],
      apply: (s) => replaceOnce(s, /<span className="sr-only"> \{viewLabel\}<\/span>/, '') },
    { id: 'group-view-name-pointer', group: 'boolean', what: '檢視的名稱點不了卻是手形', file: 'components/SelectionControl/selection-item.tsx', red: ['group-names'],
      apply: (s) => replaceOnce(s, /!htmlFor \? 'text-foreground' : /, '') },
    { id: 'mixed-as-false', group: 'boolean', what: '部分勾選畫成叉(修前)', file: 'components/SelectionControl/boolean-value.tsx', red: ['mixed-view', 'mixed-readonly'],
      apply: (s) => replaceOnce(s, /checked === 'indeterminate' \? Minus : checked \? Check : X/, 'checked === true ? Check : X') },
    { id: 'switch-view-no-icon', group: 'boolean', what: 'Switch 檢視態沒有圖示', file: 'components/SelectionControl/boolean-value.tsx', red: ['switch-view'], // 檢視是 Checkbox 與 Switch 同一份;只有 Checkbox 會傳 valueInName
      apply: (s) => replaceOnce(s, /<BooleanValueIcon checked=\{checked\} size=\{size\} \/>/, '{valueInName !== undefined && $&}') },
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
// ── 評分:滑鼠停在星上時按鍵(rating.spec.md「邊界案例」)── 每一步都要「畫的顆數 = 該有的」,按鍵那幾步還要 = 讀屏的值
const RATING_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Rating } from '@/design-system/components/Rating/rating'
const w = window as any
const root = createRoot(document.getElementById('root')!)
function Case({ start }: { start: number }) {
  const [more, setMore] = React.useState({})
  w.__more = setMore
  return <Rating aria-label="這次到貨的包裝狀況" defaultValue={start} {...more} />
}
let n = 0
w.__show = (id: string) => root.render(<TooltipProvider key={n++}><div data-case={id} style={{ padding: 40 }}><Case start={Number(id)} /><i data-lit="" style={{ color: 'var(--warning)' }} /></div></TooltipProvider>)
root.render(<p data-harness-ready="">ready</p>)
`
/** 每一步 [說明, 動作, 該畫幾顆];畫了幾顆 = 顏色跟實心星一樣的星有幾顆 */
const starRow = (id, start, what, steps, control = false) => ({ id, group: 'rating-keys', show: String(start), control, what, run: async ({ page, d }) => {
  const stars = await page.evaluate(() => [...document.querySelectorAll('[data-case] [role="slider"] > span')].map((e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, b.right] }))
  if (stars.length !== 5) throw new InstrumentError(`${id}:沒有五顆星(${stars.length})`)
  const act = {
    on: (star) => page.mouse.move(stars[star - 1][0], stars[star - 1][1]), nudge: (star) => page.mouse.move(stars[star - 1][0] + 1, stars[star - 1][1]),
    gap: (star) => page.mouse.click(stars[star - 1][2] + 2, stars[star - 1][1]), click: (star) => page.mouse.click(stars[star - 1][0], stars[star - 1][1]),
    leave: () => page.mouse.move(700, 500), press: (key) => d.press(key), more: (props) => page.evaluate((next) => window.__more(next), props),
  }
  await act.leave()
  await d.press('Tab')
  const seen = []
  for (const [how, arg, want] of steps) {
    await act[how](arg)
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))))
    const got = await page.evaluate(() => { const lit = getComputedStyle(document.querySelector('[data-lit]')).color, root = document.querySelector('[data-case] > *'); return { drawn: [...root.querySelectorAll(':scope > span[role="presentation"]')].filter((e) => getComputedStyle(e).color === lit).length, now: root.getAttribute('aria-valuenow') } })
    seen.push({ step: `${how} ${typeof arg === 'object' ? Object.keys(arg).join() || '可以點' : arg ?? ''}`.trim(), ...got, ok: got.drawn === want && (how !== 'press' || got.now === String(want)) })
  }
  return [seen.every((s) => s.ok), seen.map((s) => `${s.ok ? '' : '✗ '}${s.step} → 畫 ${s.drawn} 顆${s.now === null ? '' : `(讀屏 ${s.now})`}`).join('、')]
} })
const ratingExit = booleanExit || await runSourceRows({
  name: 'rating-keys', harness: RATING_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
  rows: [
    starRow('star-key', 2, '滑鼠停在第 4 顆上按鍵:畫鍵盤改好的分數,滑鼠再動一下才畫回預覽', [['on', 4, 4], ['press', 'ArrowRight', 3], ['press', 'End', 5], ['press', 'ArrowLeft', 4], ['press', 'Home', 0], ['press', 'ArrowUp', 1], ['nudge', 4, 4], ['leave', undefined, 1]]),
    starRow('star-clear', 4, '再點同一顆清回沒評:滑鼠在那一顆上動也看得到空星;之後按鍵、再動才有預覽', [['on', 4, 4], ['click', 4, 0], ['nudge', 4, 0], ['press', 'ArrowRight', 1], ['on', 4, 4]]),
    starRow('star-off', 2, '預覽亮著時變成載入中、停用、唯讀:收掉;滑鼠走了再變回來不畫舊的那一顆', [{ loading: true }, { disabled: true }, { readOnly: true }].flatMap((off) => [['on', 4, 4], ['more', off, off.readOnly ? 0 : 2], ['leave', undefined, off.readOnly ? 0 : 2], ['more', {}, 2]])),
    starRow('star-preview', 2, '對照:只用滑鼠時,預覽跟著星、縫裡點 = 確認預覽、離開留在分數', [['on', 4, 4], ['on', 1, 1], ['on', 3, 3], ['gap', 3, 3], ['leave', undefined, 3]], true),
  ],
  mutants: [
    { id: 'star-key-keeps-hover', group: 'rating-keys', what: '按鍵不收滑鼠的預覽(修前)', file: 'components/Rating/rating.tsx', red: ['star-key'], apply: (s) => replaceOnce(s, /(justCleared\.current = false\n) *setHoverValue\(null\)\n( *setValue\(next\))/, '$1$2') },
    { id: 'star-key-no-return', group: 'rating-keys', what: '按鍵之後要換一顆星才有預覽', file: 'components/Rating/rating.tsx', red: ['star-key', 'star-clear'], apply: (s) => replaceOnce(s, /onMouseMove=\{interactive \? /, 'onMouseMove={false ? ') },
    { id: 'star-clear-comes-back', group: 'rating-keys', what: '清回沒評之後滑鼠一動預覽又冒出來', file: 'components/Rating/rating.tsx', red: ['star-clear'], apply: (s) => replaceOnce(s, /justCleared\.current = true/, 'justCleared.current = false') },
    { id: 'star-off-keeps-hover', group: 'rating-keys', what: '不能點了還畫滑鼠的預覽(修前)', file: 'components/Rating/rating.tsx', red: ['star-off'], apply: (s) => replaceOnce(s, /if \(!isInteractive && hoverValue !== null\) setHoverValue\(null\)/, '') },
  ],
})
const sliderExit = ratingExit || await runSourceRows({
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
process.exitCode = sliderExit || await runSourceRows({
  name: 'hug-room', harness: HUG_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
  rows: [hugRow],
  mutants: [
    { id: 'hug-no-cap', group: 'hug-room', what: '依內容寬的輸入框沒有上限(修前)', file: 'components/Input/input.tsx', red: ['hug-room'], apply: recapped('hug-no-cap', "'inline-flex w-auto'") },
    { id: 'hug-as-fill', group: 'hug-room', what: '依內容寬的輸入框變成撐滿', file: 'components/Input/input.tsx', red: ['hug-room'], apply: recapped('hug-as-fill', "'w-full'") },
  ],
})

// ── 進編輯時游標在字的最後(inline-edit.spec.md「A11y 預設」、data-table.spec.md「Inline Edit」):瀏覽器自動聚焦時單行在最後、多行在最前 ──
const EDIT_END_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
const noop = () => {}
const TALL = Array.from({ length: 12 }, (_, i) => '第 ' + (i + 1) + ' 點').join(String.fromCharCode(10))
const CASES: Record<string, () => React.ReactNode> = {
  cell: () => <div style={{ width: 600 }}><DataTable inlineEdit onCellCommit={noop} getRowId={(r: any) => r.id} data={[{ id: 'po', note: '九月對帳', name: '採購單' }]} columns={[{ id: 'note', accessorKey: 'note', header: '說明', meta: { type: 'string', wrap: true, editable: true } }, { id: 'name', accessorKey: 'name', header: '名稱', meta: { type: 'string', editable: true } }] as any} /></div>,
  inline: () => <div style={{ width: 300 }}><InlineEdit aria-label="說明" multiline value="九月對帳" onCommit={noop} /><InlineEdit aria-label="名稱" value="採購單" onCommit={noop} /></div>,
  capped: () => <div style={{ width: 300 }}><InlineEdit aria-label="說明" multiline editMaxRows={3} value={TALL} onCommit={noop} /></div>,
}
const root = createRoot(document.getElementById('root')!)
;(window as any).__show = (show: string) => root.render(<TooltipProvider><div key={show} data-case={show}>{CASES[show]()}</div></TooltipProvider>)
root.render(<p data-harness-ready="">ready</p>)
`
/** 點每一段字(`byKey` = Tab 到、按 Enter)進編輯、接著打一個字:要接在最後面,而且游標那一行(最後一行)在畫面上 */
const editEndRow = (show, what, texts, byKey = false) => ({ id: `edit-end-${show}`, group: 'edit-end', show, what, run: async ({ page }) => {
  const got = []
  for (const text of texts) {
    // 就地編輯的字上面蓋著一整塊透明的編輯按鈕,所以照座標點,跟人一樣
    if (byKey) { await page.keyboard.press('Tab'); await page.keyboard.press('Enter') } else { const at = await page.getByText(text).first().boundingBox(); await page.mouse.click(at.x + 4, at.y + 8) }
    const field = page.locator('textarea:focus, input:focus'); await field.waitFor()
    const hidden = await field.evaluate((el) => Math.round(el.scrollHeight - el.clientHeight - el.scrollTop))
    await page.keyboard.type('尾'); const value = await field.inputValue()
    got.push({ text, end: value.endsWith('尾'), hidden, value: value.replaceAll('\n', '⏎').slice(-24) }); await page.keyboard.press('Escape')
  }
  return [got.every((g) => g.end && g.hidden < 6), got.map((g) => `「${g.text}」→「${g.value}」${g.hidden < 6 ? '' : `、最後一行在畫面下面 ${g.hidden}px`}`).join(';')]
} })
/** 內容比畫面高,用滑鼠點「第 2 點」:點一下不捲、打字才捲到游標;連點兩下選到的字在第 2 行 */
const editEndClick = { id: 'edit-end-click', group: 'edit-end', show: 'capped', what: '同一個欄位用滑鼠點進來:點一下不捲,打字才捲到最後面;連點兩下選到點的那一行', run: async ({ page }) => {
  const at = await page.getByText('第 1 點').first().boundingBox(), y = at.y + 30, field = page.locator('textarea:focus')
  const seen = () => field.evaluate((el) => ({ top: Math.round(el.scrollTop), below: Math.round(el.scrollHeight - el.clientHeight - el.scrollTop), line: el.value.slice(0, el.selectionStart).split('\n').length, picked: el.value.slice(el.selectionStart, el.selectionEnd), end: el.value.endsWith('尾') }))
  await page.mouse.click(at.x + 4, y); await field.waitFor(); const once = await seen()
  await page.keyboard.type('尾'); const typed = await seen(); await page.keyboard.press('Escape')
  await page.waitForTimeout(600) // 固定等待:跟上一下隔開,不然瀏覽器算成連點三下
  await page.mouse.dblclick(at.x + 4, y); await field.waitFor(); const twice = await seen()
  return [once.top === 0 && typed.end && typed.below < 6 && twice.top === 0 && twice.line === 2 && twice.picked !== '', JSON.stringify({ once, typed, twice })]
} }
const BACK_TO_AUTOFOCUS = (s) => replaceOnce(s, /ref=\{focusAtEnd\}/, 'autoFocus')
process.exitCode = process.exitCode || await runSourceRows({
  name: 'edit-end', harness: EDIT_END_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
  rows: [
    editEndRow('cell', '表格的格:換行欄跟單行欄一樣,接著打的字在最後面', ['九月對帳', '採購單']),
    editEndRow('inline', '就地編輯:多行跟單行一樣,接著打的字在最後面', ['九月對帳', '採購單']),
    editEndRow('capped', '就地編輯設了最高三行、內容十二行:進編輯就看得到游標那一行', ['第 1 點'], true),
    editEndClick,
  ],
  mutants: [
    { id: 'cell-caret-first', group: 'edit-end', what: '換行欄的字插在最前面(修前)', file: 'components/DataTable/cell-registry.tsx', red: ['edit-end-cell'], apply: BACK_TO_AUTOFOCUS },
    { id: 'inline-caret-first', group: 'edit-end', what: '多行就地編輯的字插在最前面(修前)', file: 'components/InlineEdit/inline-edit.tsx', red: ['edit-end-inline', 'edit-end-capped', 'edit-end-click'], apply: BACK_TO_AUTOFOCUS },
    { id: 'caret-after-focus', group: 'edit-end', what: '先聚焦才搬游標:字接在最後面,但看不到游標', file: 'components/Field/field-edit-keys.ts', red: ['edit-end-capped'], apply: (s) => replaceOnce(s, /(  el\?\.setSelectionRange\([^\n]*\n)(  el\?\.focus\([^\n]*\n)/, '$2$1') },
    { id: 'caret-scrolls-on-click', group: 'edit-end', what: '滑鼠點進來也捲到最後', file: 'components/Field/field-edit-keys.ts', red: ['edit-end-click'], apply: (s) => replaceOnce(s, /el\?\.focus\(\{[^}]*\}\)/, 'el?.focus()') },
    { id: 'caret-never-scrolls', group: 'edit-end', what: '鍵盤進編輯也不捲', file: 'components/Field/field-edit-keys.ts', red: ['edit-end-capped'], apply: (s) => replaceOnce(s, /preventScroll: [^}]*\}/, 'preventScroll: true }') },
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

// ── 換到另一筆、還在載入時,改的是畫面上這一筆(field-controls.spec.md「換到另一筆、還在載入時」)──
// 左邊清單、右邊內容:產品用 startTransition 換到「乙」,乙的資料還沒到,畫面上照樣是「甲」。乙那一遍已經畫過、還沒換上畫面;那一遍不得留下任何給事件讀的東西
const PENDING_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { AgentPanel } from '@/design-system/components/AgentPanel/agent-panel'
import { AppShell, AppShellAside, useAppShell } from '@/design-system/components/AppShell/app-shell'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { Command, CommandInput, CommandItem, CommandList } from '@/design-system/components/Command/command'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from '@/design-system/components/ContextMenu/context-menu'
import { DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Sidebar, SidebarContent, SidebarProvider, SidebarTrigger } from '@/design-system/components/Sidebar/sidebar'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Input } from '@/design-system/components/Input/input'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
import { Pagination } from '@/design-system/components/Pagination/pagination'
import { Popover, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Select } from '@/design-system/components/Select/select'
import { Slider } from '@/design-system/components/Slider/slider'
import { Tabs, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { TreeItem, TreeView } from '@/design-system/components/TreeView/tree-view'
import { ResizeHandle } from '@/design-system/patterns/resize-handle/resize-handle'
const w = window as any
const OPTIONS = [{ value: 'net30', label: '月結 30 天' }, { value: 'net60', label: '月結 60 天' }]
/** 還在編輯時整格被拿掉 */
function Gone({ children }: { children: React.ReactNode }) { const [on, set] = React.useState(true); w.__drop = () => flushSync(() => set(false)); return on ? children : null }
/** 焦點在「檢視乙」、選中的是「全部」;等著換到「封存」時,「全部」被刪掉。清單自己管,刪的時候 Tabs 沒有跟著重畫 */
function Views({ who, say }: any) {
  const [value, set] = React.useState('檢視乙'); w.__pick = (next: string) => flushSync(() => set(next))
  return <Tabs value={who === '甲' ? value : '封存'} onValueChange={say('改選隔壁')}><ViewList /></Tabs>
}
function ViewList() {
  const [views, set] = React.useState(['全部', '檢視乙', '封存']); w.__cut = () => flushSync(() => set((all) => all.slice(1)))
  return <TabsList aria-label="檢視">{views.map((v) => <TabsTrigger key={v} value={v}>{v}</TabsTrigger>)}</TabsList>
}
/** 甲停在建檔、乙停在付款底下的匯款 */
const AT: Record<string, Set<string>> = { 甲: new Set(['建檔']), 乙: new Set(['匯款']) }
/** AI 面板蓋在主畫面上時,在裡面點「看工作項」 → 版面替使用者關掉面板 */
function ToMain() { const { navigateFromAgent } = useAppShell(); return <button onClick={navigateFromAgent}>看工作項</button> }
const CASES: Record<string, (who: string, say: (what: string) => (value?: any) => void) => React.ReactNode> = {
  event: (who, say) => <Calendar defaultReferenceDate={new Date(2026, 11, 16)} today={new Date(2026, 11, 16)} readOnlyDates events={[{ id: who, title: who + '的會議', start: '2026-12-16T10:00', end: '2026-12-16T11:00' }]} eventDetail={{ onEventChange: (event) => say('改' + event.title)() }} />,
  shell: (who, say) => <div style={{ width: 1200 }}><SidebarProvider open onOpenChange={say('收合')}><AppShell mainMinWidth={400} asideOpen sidebar={<Sidebar><SidebarContent /></Sidebar>} header={<SidebarTrigger />} aside={<AppShellAside title="細節" onWidthCommit={() => say('右側寬')()}>內容</AppShellAside>}>主要</AppShell></SidebarProvider></div>,
  agent: (who, say) => <div style={{ width: 1200 }}><AppShell mainMinWidth={1000} agent={<AgentPanel onClose={() => say('關 AI 面板')()}><ToMain /></AgentPanel>}>主要</AppShell></div>,
  menu: (who, say) => <>
    <Command onActiveOptionChange={(active) => active && say('反白')()}><CommandInput /><CommandList><CommandItem>一</CommandItem><CommandItem>二</CommandItem></CommandList></Command>
    <ContextMenu onOpenChange={say('開關')}><ContextMenuTrigger asChild><div data-row="">列</div></ContextMenuTrigger><ContextMenuContent><DropdownMenuItem>改名</DropdownMenuItem></ContextMenuContent></ContextMenu>
  </>,
  value: (who, say) => <>
    <RadioGroup aria-label="通知" value="mail" onValueChange={say('單選')}><RadioGroupItem value="mail" label="電子郵件" /><RadioGroupItem id="單選" value="sms" label="簡訊" /></RadioGroup>
    <SegmentedControl aria-label="檢視" value="list" onValueChange={say('分段')}><SegmentedControlItem value="list">清單</SegmentedControlItem><SegmentedControlItem id="分段" value="board">看板</SegmentedControlItem></SegmentedControl>
    <Slider aria-label="完成度" value={[20]} onValueChange={say('滑桿')} />
    <Pagination total={100} pageSize={10} page={1} onPageChange={say('分頁')} />
  </>,
  blur: (who, say) => <Select aria-label="付款條件" options={OPTIONS} value="net30" onChange={say('改值')} onBlur={say('離開')} />,
  reset: (who) => <form><Input aria-label="名稱" defaultValue={who + '的名稱'} /><button type="reset">重設</button></form>,
  width: (who, say) => <div style={{ position: 'relative', width: 200, height: 80 }}><ResizeHandle direction="horizontal" value={who === '甲' ? 200 : 400} min={100} max={600} ariaLabel="調整寬度" onValueChange={say('拖')} onValueCommit={say('放開')} /></div>,
  close: (who, say) => <Popover defaultOpen><PopoverTrigger asChild><button>篩選</button></PopoverTrigger><PopoverContent aria-label="篩選" onCloseAutoFocus={() => say('關閉後焦點')()}><button>套用</button></PopoverContent></Popover>,
  list: (who, say) => <Select aria-label="付款條件" searchable options={OPTIONS} value="net30" onChange={say('改值')} onSearchChange={say('搜尋')} onOpenChange={say('開關')} />,
  panel: (who, say) => <Popover open onOpenChange={say('開關')}><PopoverTrigger asChild><button>篩選</button></PopoverTrigger><PopoverContent aria-label="篩選"><button>套用</button></PopoverContent></Popover>,
  edit: (who, say) => <Gone><InlineEdit label="名稱" value="採購單" onCommit={say('存')} /></Gone>,
  order: (who, say) => <Tabs value="全部"><TabsList aria-label="檢視" enableReorder onReorder={say('換序')}>{['全部', '進行中'].map((v) => <TabsTrigger key={v} value={v}>{v}</TabsTrigger>)}</TabsList></Tabs>,
  views: (who, say) => <Views who={who} say={say} />,
  tree: (who, say) => <TreeView aria-label="步驟" stepNavigation selectionMode="single" selectedIds={AT[who]} onSelectedChange={(ids) => say('到' + [...ids])()}><TreeItem id="建檔" label="建檔" /><TreeItem id="付款" label="付款" selectable={false}><TreeItem id="匯款" label="匯款" /></TreeItem></TreeView>,
}
// 空白頁不准寫 cookie(選單收合時會記)
Object.defineProperty(document, 'cookie', { get: () => '', set: () => {} })
let wait: any = null
/** 乙的資料:還沒到就讓這一次換畫面一直等 */
function Rows({ who }: { who: string }) { if (wait && who === '乙') { w.__asked = true; throw wait } return null }
function Page({ id }: { id: string }) {
  const [who, setWho] = React.useState('甲')
  w.__next = () => { wait = new Promise(() => {}); React.startTransition(() => setWho('乙')) }
  return <div data-case={id} data-who={who} style={{ padding: 40, width: 480 }}>{CASES[id](who, (what) => (value) => { w.__sent.push(what + '→' + who + (typeof value === 'number' && what !== '分頁' ? ' ' + value : '')) })}<button data-outside="">外面</button><React.Suspense fallback={null}><Rows who={who} /></React.Suspense></div>
}
const root = createRoot(document.getElementById('root')!)
let n = 0
w.__show = (id: string) => { wait = null; w.__asked = false; w.__sent = []; flushSync(() => root.render(<TooltipProvider key={n++}><Page id={id} /></TooltipProvider>)) }
root.render(<p data-harness-ready="">ready</p>)
`
/** 換到乙、等著的時候做 act(before = 換之前先擺好的),送出去的(讀到的)每一件都要是甲的 */
const pendingRow = (show, what, want, act, before) => ({ id: `pending-${show}`, group: 'pending', show, what: `換到另一筆、還在載入時${what}`, run: async ({ page, d }) => {
  await before?.(page)
  await page.evaluate(() => { window.__sent.length = 0; window.__next() })
  await page.waitForFunction(() => window.__asked, null, { timeout: 5000 })
  const read = await act(page, d)
  await page.waitForFunction((n) => new Set(window.__sent).size >= n, want.length - (read === undefined ? 0 : 1), { timeout: 3000 }).catch(() => {})
  const { who, sent } = await page.evaluate(() => ({ who: document.querySelector('[data-who]').dataset.who, sent: [...new Set(window.__sent)] }))
  if (who !== '甲') throw new InstrumentError(`pending-${show}:畫面已經換成${who} —— 量不到`)
  if (read !== undefined) sent.push(read)
  return [sent.join() === want.join(), `${sent.join('、') || '什麼都沒送'}${sent.join() === want.join() ? '' : `;應為 ${want.join('、')}`}`]
} })
/** 弄壞:這一處不經 useLatest,重畫當下就寫 */
const earlyAt = (name) => (s) => replaceOnce(s, new RegExp(`const ${name} = useLatest\\((.+)\\)\\n`), `const ${name} = React.useRef($1)\n  ${name}.current = $1\n`)
const early = earlyAt('latest')
process.exitCode ||= await runSourceRows({
  name: 'control-pending', harness: PENDING_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
  rows: [
    pendingRow('event', '在行事曆的詳情改「全天」→ 改到畫面上這一筆', ['改甲的會議→甲'], async (page) => {
      await page.getByRole('switch').click()
    }, async (page) => {
      await page.locator('[data-calendar-event-id]').first().click()
      await page.getByRole('switch').waitFor()
    }),
    pendingRow('shell', '收合選單、調右側面板的寬 → 存的是畫面上這一筆', ['右側寬→甲', '收合→甲'], async (page) => {
      await page.getByRole('separator').last().press('ArrowLeft')
      await page.locator('[data-sidebar="trigger"]').click()
    }),
    pendingRow('agent', '從蓋在上面的 AI 面板點到主畫面、版面替使用者關掉它 → 通知的是畫面上這一筆', ['關 AI 面板→甲'], async (page) => {
      await page.getByRole('button', { name: '看工作項' }).click()
    }),
    pendingRow('menu', '清單換反白、按右鍵 → 通知的是畫面上這一筆', ['反白→甲', '開關→甲'], async (page) => {
      await page.locator('[cmdk-input]').press('ArrowDown')
      await page.locator('[data-row]').click({ button: 'right' })
    }),
    pendingRow('value', '改單選、分段、滑桿、換頁 → 改的是畫面上這一筆', ['單選→甲', '分段→甲', '滑桿→甲', '分頁→甲'], async (page) => {
      await page.locator('[id="單選"]').click()
      await page.locator('[id="分段"]').click()
      await page.getByRole('slider').press('ArrowRight')
      await page.getByRole('button', { name: '下一頁' }).click()
    }),
    pendingRow('blur', '改下拉、離開 → 存的是畫面上這一筆', ['改值→甲', '離開→甲'], async (page) => {
      await page.getByRole('combobox').click()
      await page.getByRole('option').nth(1).click()
      await page.locator('[data-outside]').click()
    }),
    pendingRow('reset', '重設 → 放回畫面上這一筆的預設', ['甲的名稱'], async (page) => {
      await page.getByRole('textbox').fill('打到一半')
      await page.getByRole('button', { name: '重設' }).click()
      return page.getByRole('textbox').inputValue()
    }),
    pendingRow('width', '拖寬 → 從畫面上的寬算起,改的是畫面上這一筆', ['拖→甲 210', '放開→甲 210'], async (page) => {
      const box = await page.getByRole('separator').boundingBox()
      await page.mouse.move(box.x + 3, box.y + 20); await page.mouse.down(); await page.mouse.move(box.x + 13, box.y + 20); await page.mouse.up()
    }),
    pendingRow('close', '關掉面板 → 通知的是畫面上這一筆', ['關閉後焦點→甲'], async (page, d) => { await d.press('Escape') }),
    pendingRow('panel', '關掉由產品決定開不開的面板 → 通知的是畫面上這一筆', ['開關→甲'], async (page, d) => { await d.press('Escape') }),
    pendingRow('list', '打搜尋字 → 查的是畫面上這一筆', ['搜尋→甲'], async (page) => { await page.keyboard.type('月') }, (page) => page.getByRole('combobox').click()),
    pendingRow('edit', '編輯到一半整格被拿掉 → 存的是畫面上這一筆', ['存→甲'], (page) => page.evaluate(() => window.__drop()), async (page) => {
      await page.getByRole('button', { name: /名稱/ }).click()
      await page.keyboard.type('改')
    }),
    pendingRow('order', '搬分頁 → 換的是畫面上這一筆的順序', ['換序→甲'], async (page) => {
      await page.getByRole('tab').first().focus()
      await page.keyboard.press('Control+Shift+PageDown')
    }),
    pendingRow('views', '選中的分頁被刪掉 → 照樣選隔壁', ['改選隔壁→甲'], (page) => page.evaluate(() => window.__cut()), async (page) => {
      await page.getByRole('tab', { name: '檢視乙' }).focus()
      await page.evaluate(() => window.__pick('全部'))
    }),
    pendingRow('tree', '在步驟樹的一步上按 Enter → 照畫面上這一筆停在哪一步判', ['到匯款→甲'], (page) => page.keyboard.press('Enter'), async (page) => {
      await page.getByText('建檔').click()
      await page.keyboard.press('ArrowDown')
    }),
  ],
  mutants: [
    { id: 'pending-early', group: 'pending', what: '最新值在重畫當下就記(修前)', file: 'hooks/effects.ts', red: ['pending-event', 'pending-shell', 'pending-agent', 'pending-menu', 'pending-value', 'pending-blur', 'pending-reset', 'pending-width', 'pending-close', 'pending-panel', 'pending-list', 'pending-order', 'pending-tree'], apply: (s) => replaceOnce(s, /useInsertionEffect\(\(\) => \{ (ref\.current = value) \}\)/, '$1') },
    { id: 'pending-event-early', group: 'pending', what: '只有行事曆的事件在重畫當下就記(修前):改了不見', file: 'components/Calendar/calendar-detail-state.ts', red: ['pending-event'], apply: earlyAt('latestNormalizedRef') },
    { id: 'pending-shell-width-early', group: 'pending', what: '只有面板寬度的回呼在重畫當下就記(修前)', file: 'components/AppShell/app-shell-context.ts', red: ['pending-shell'], apply: earlyAt('callbacksRef') },
    { id: 'pending-agent-early', group: 'pending', what: '只有版面代為關閉面板的回呼在重畫當下就記', file: 'components/AppShell/app-shell-context.ts', red: ['pending-agent'], apply: earlyAt('setOpenRef') },
    { id: 'pending-shell-open-early', group: 'pending', what: '只有選單開關的回呼在重畫當下就記(修前)', file: 'components/Sidebar/sidebar.tsx', red: ['pending-shell'], apply: (s) => replaceOnce(s, /( *)(const \[open, putOpen\] = useControllable\(.+onChange: )(setOpenProp)( \}\))/, '$1const early = React.useRef($3); early.current = $3\n$1$2(next: boolean) => early.current?.(next)$4') },
    { id: 'pending-controllable-early', group: 'pending', what: '只有共用的受控值 hook 在重畫當下就記回呼', file: 'hooks/use-controllable.ts', red: ['pending-shell', 'pending-value', 'pending-blur', 'pending-tree'], apply: (s) => replaceOnce(s, /const onChangeRef = useLatest\((onChange)\)\n/, '$&  onChangeRef.current = $1\n') },
    { id: 'pending-menu-early', group: 'pending', what: '只有右鍵選單的開關回呼在重畫當下就記(修前)', file: 'components/ContextMenu/context-menu.tsx', red: ['pending-menu'], apply: earlyAt('onOpenChangeRef') },
    { id: 'pending-active-early', group: 'pending', what: '只有清單反白的回呼在重畫當下就記(修前)', file: 'components/Command/command.tsx', red: ['pending-menu'], apply: earlyAt('onActiveOptionChangeRef') },
    { id: 'pending-blur-early', group: 'pending', what: '只有離開欄位的回呼在重畫當下就記(修前)', file: 'lib/composite-field-focus.ts', red: ['pending-blur'], apply: early },
    { id: 'pending-reset-early', group: 'pending', what: '只有預設值在重畫當下就記(修前)', file: 'hooks/use-form-reset.ts', red: ['pending-reset'], apply: early },
    { id: 'pending-width-early', group: 'pending', what: '只有拖寬把手的寬與回呼在重畫當下就記(修前)', file: 'patterns/resize-handle/resize-handle.tsx', red: ['pending-width'], apply: early },
    { id: 'pending-close-early', group: 'pending', what: '只有關閉後焦點的回呼在重畫當下就記(修前)', file: 'lib/overlay-focus-return.ts', red: ['pending-close'], apply: early },
    { id: 'pending-panel-early', group: 'pending', what: '只有面板的開關與回呼在重畫當下就記(修前)', file: 'components/Popover/popover.tsx', red: ['pending-panel'], apply: (s) => replaceOnce(s, /const latest = useLatest\((\{ controlled, open, onOpenChange \})\)/, 'const latest = React.useRef($1); latest.current = $1') },
    { id: 'pending-search-early', group: 'pending', what: '只有搜尋字的回呼在重畫當下就記(修前)', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['pending-list'], apply: (s) => replaceOnce(s, /const onSearchChangeRef = useLatest\((onSearchChange)\)/, 'const onSearchChangeRef = React.useRef($1); onSearchChangeRef.current = $1') },
    { id: 'pending-edit-early', group: 'pending', what: '拿掉時要存的那一筆在重畫當下就記(修前)', file: 'components/InlineEdit/inline-edit.tsx', red: ['pending-edit'], apply: (s) => replaceOnce(s, /React\.useInsertionEffect\(\(\) => \{ (latestCommitRef\.current = commit) \}\)/, '$1') },
    { id: 'pending-order-early', group: 'pending', what: '只有分頁的順序與回呼在重畫當下就記(修前)', file: 'components/Tabs/tabs-reorder.tsx', red: ['pending-order'], apply: early },
    { id: 'pending-views-early', group: 'pending', what: '選中的是哪一頁在重畫當下就記(修前)', file: 'components/Tabs/tabs-disabled-fallback.ts', red: ['pending-views'], apply: (s) => replaceOnce(s, /const heldFocus = React\.useRef\(false\)\n/, '$&  valueRef.current = value\n') },
    { id: 'pending-tree-early', group: 'pending', what: '只有樹點下去的動作在重畫當下就記(修前)', file: 'components/TreeView/tree-view.tsx', red: ['pending-tree'], apply: (s) => replaceOnce(s, /const activateRef = useLatest\((activate)\)/, 'const activateRef = React.useRef($1); activateRef.current = $1') },
  ],
})

// ── 傳 null = 沒給(hooks/use-controllable.ts 檔頭;TreeView 的在 inner-click-outside-dismiss-invariant.mjs T-null)──
const NULL_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { AgentFabDock, AgentPanelDock } from '@/design-system/components/AgentPanel/agent-panel-fab'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { Coachmark } from '@/design-system/components/Coachmark/coachmark'
import { SelectMenu } from '@/design-system/components/SelectMenu/select-menu'
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger } from '@/design-system/components/Sidebar/sidebar'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
const w = window as any
/** 位置存在瀏覽器裡,第一次來讀到的是 null */
const NONE = JSON.parse('null')
/** 畫不出來時留下一句話,列才點得出名字 */
class Caught extends React.Component<{ children: React.ReactNode }> { state = { broken: false }; static getDerivedStateFromError() { return { broken: true } } render() { return this.state.broken ? '畫不出來' : this.props.children } }
const say = (value: any) => { w.__sent.push(value instanceof Date ? value.getMonth() + 1 + '月' : value?.kind ?? String(value)) }
const Menu = () => <><Sidebar><SidebarContent><SidebarMenu>{['請購單', '發票'].map((id) => <SidebarMenuItem key={id}><SidebarMenuButton id={id}>{id}</SidebarMenuButton></SidebarMenuItem>)}</SidebarMenu></SidebarContent></Sidebar><SidebarTrigger /></>
const CASES: Record<string, () => React.ReactNode> = {
  fab: () => <AgentFabDock placement={NONE} onPlacementChange={say} onClick={() => {}} />,
  'dock-fab': () => <AgentPanelDock placement={NONE} onPlacementChange={say}>{({ close }) => <button data-panel="" onClick={close}>關閉</button>}</AgentPanelDock>,
  'dock-open': () => <AgentPanelDock open={NONE} defaultOpen onOpenChange={say}>{({ close }) => <button data-panel="" onClick={close}>關閉</button>}</AgentPanelDock>,
  month: () => <Calendar referenceDate={NONE} today={new Date(2026, 11, 16)} events={[]} onReferenceDateChange={say} />,
  'menu-open': () => <SidebarProvider open={NONE} onOpenChange={say}><Menu /></SidebarProvider>,
  'menu-active': () => <SidebarProvider activeId={NONE} defaultActiveId="發票" onActiveChange={say}><Menu /></SidebarProvider>,
  options: () => <SelectMenu open={NONE} defaultOpen onOpenChange={say} options={[{ value: 'net30', label: '月結 30 天' }]}><button>付款條件</button></SelectMenu>,
  card: () => <Coachmark open={NONE} defaultOpen onOpenChange={say} title="拖曳排序" />,
}
Object.defineProperty(document, 'cookie', { get: () => '', set: () => {} })
const root = createRoot(document.getElementById('root')!)
let n = 0
w.__show = (id: string) => { w.__sent = []; flushSync(() => root.render(<TooltipProvider key={n++}><div data-case={id} style={{ position: 'relative', width: 900, height: 560 }}><Caught>{CASES[id]()}</Caught></div></TooltipProvider>)) }
root.render(<p data-harness-ready="">ready</p>)
`
/** 一開始 → 動一下之後 → 通知了什麼;read 在頁面裡讀畫面 */
const nullRow = (show, what, want, read, act) => ({ id: `null-${show}`, group: 'null', show, what: `${what}傳 null = 沒給:照預設畫、點了自己會動、照樣通知`, run: async ({ page }) => {
  const got = [await page.evaluate(read)]
  if (got[0] === want[0]) {
    await act(page)
    await page.waitForFunction(([fn, w]) => String((0, eval)(`(${fn})()`)) === w, [String(read), want[1]], { timeout: 3000 }).catch(() => {})
    got.push(await page.evaluate(read), (await page.evaluate(() => window.__sent)).join())
  }
  return [got.join() === want.join(), `${got.join(' → ')}${got.join() === want.join() ? '' : `;應為 ${want.join(' → ')}`}`]
} })
const fabAt = () => document.querySelector('[data-placement]')?.getAttribute('data-placement') ?? '畫不出來'
const toEdge = (page) => page.locator('[data-placement] button').press('ArrowRight')
/** 搬到邊上、開一次面板再關掉:這段時間入口鈕不在畫面上,位置要由面板外殼記著 */
const toEdgeAndBack = async (page) => { await toEdge(page); await page.waitForSelector('[data-placement="dock"]'); await page.locator('[data-placement] button').click(); await page.locator('[data-panel]').click(); await page.waitForSelector('[data-placement]') }
/** 弄壞:這一檔第 k 處的 `?? undefined` 拿掉,null 變成「產品有給」。一次只拿一處 —— 一起拿,面板外殼那一處漏了看不出來 */
const nullAsGiven = (k, n) => (s) => { const hits = s.split(/(?<=value: \w+) \?\? undefined/); if (hits.length !== n + 1) throw new InstrumentError(`null 弄壞命中 ${hits.length - 1} 處(應為 ${n})`); return hits.map((part, i) => (i && i !== k ? ' ?? undefined' : '') + part).join('') }
process.exitCode ||= await runSourceRows({
  name: 'control-null', harness: NULL_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
  rows: [
    nullRow('fab', '入口鈕的位置', ['home', 'dock', 'dock'], fabAt, toEdge),
    nullRow('dock-fab', '面板外殼交給入口鈕的位置', ['home', 'dock', 'dock'], fabAt, toEdgeAndBack),
    nullRow('dock-open', '面板開著沒有', ['開', '關', 'false'], () => (document.querySelector('[data-panel]')?.offsetParent ? '開' : '關'), (page) => page.locator('[data-panel]').click()),
    nullRow('month', '行事曆看哪個月', ['2026年12月', '2027年1月', '1月'], () => document.querySelector('[data-case]').textContent.match(/\d+年\d+月/)?.[0] ?? '畫不出來', (page) => page.getByRole('button', { name: '下個月' }).click()),
    nullRow('menu-open', '側欄開著沒有', ['expanded', 'collapsed', 'false'], () => document.querySelector('[data-state="expanded"], [data-state="collapsed"]')?.dataset.state ?? '畫不出來', (page) => page.locator('[data-sidebar="trigger"]').click()),
    nullRow('menu-active', '側欄目前頁', ['發票', '請購單', '請購單'], () => document.querySelector('[data-sidebar="menu-button"][data-active="true"]')?.textContent ?? '沒有', (page) => page.locator('[data-sidebar="menu-button"]').first().click()),
    nullRow('options', '選項清單開著沒有', ['開', '關', 'false'], () => (document.querySelector('[role="option"]') ? '開' : '關'), (page) => page.keyboard.press('Escape')),
    nullRow('card', '右下角導覽卡開著沒有', ['開', '關', 'false'], () => (document.querySelector('[data-coachmark-corner][data-state="open"]') ? '開' : '關'), (page) => page.locator('[data-coachmark-corner]').press('Escape')),
  ],
  mutants: [
    { id: 'null-fab-given', group: 'null', what: '入口鈕把 null 當成有給:畫不出來', file: 'components/AgentPanel/agent-panel-fab.tsx', red: ['null-fab'], apply: nullAsGiven(1, 3) },
    { id: 'null-dock-open-given', group: 'null', what: '面板外殼的開合把 null 當成有給:預設打開的沒打開', file: 'components/AgentPanel/agent-panel-fab.tsx', red: ['null-dock-open'], apply: nullAsGiven(2, 3) },
    { id: 'null-dock-fab-given', group: 'null', what: '面板外殼的位置把 null 當成有給:開一次面板再關,入口鈕跑回右下角', file: 'components/AgentPanel/agent-panel-fab.tsx', red: ['null-dock-fab'], apply: nullAsGiven(3, 3) },
    { id: 'null-month-given', group: 'null', what: '行事曆把 null 當成有給:停在 1970 年 1 月', file: 'components/Calendar/calendar.tsx', red: ['null-month'], apply: nullAsGiven(1, 1) },
    { id: 'null-menu-active-given', group: 'null', what: '側欄的目前頁把 null 當成有給:沒有目前頁', file: 'components/Sidebar/sidebar.tsx', red: ['null-menu-active'], apply: nullAsGiven(1, 2) },
    { id: 'null-menu-open-given', group: 'null', what: '側欄的開合把 null 當成有給:一開始就收著', file: 'components/Sidebar/sidebar.tsx', red: ['null-menu-open'], apply: nullAsGiven(2, 2) },
    { id: 'null-options-given', group: 'null', what: '選項清單把 null 當成有給:預設打開的沒打開(修前)', file: 'components/SelectMenu/select-menu.tsx', red: ['null-options'], apply: nullAsGiven(1, 1) },
    { id: 'null-card-given', group: 'null', what: '導覽卡把 null 當成有給:不出現', file: 'components/Coachmark/coachmark.tsx', red: ['null-card'], apply: nullAsGiven(1, 1) },
  ],
})

// ── 沒有變就不通知(data-table.spec.md 第六節):每一步各通知了什麼都記下來,只有真的變的那一步有 ──
const ONCE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DataTable } from '@/design-system/components/DataTable/data-table'
const w = window as any
w.__sent = []; w.__late = []
const COLS: any = [
  { accessorKey: 'title', header: '期別', meta: { type: 'string', width: 200 } },
  { accessorKey: 'owner', header: '負責人', meta: { type: 'string', width: 160, maxWidth: 260 } },
]
const ROWS = ['一', '二', '三'].map((n) => ({ id: n, title: '第 ' + n + ' 期租金', owner: '林怡君' }))
const rowId = (r: any) => r.id
function Leases({ start, plain, late }: any) {
  const [rows, load] = React.useState(ROWS), [picked, pick] = React.useState<any>(start)
  w.__accept = () => flushSync(() => w.__late.splice(0).forEach(pick))
  w.__load = (ids: string) => flushSync(() => load(ROWS.filter((r) => ids.includes(r.id)).map((r) => ({ ...r }))))
  return <DataTable columns={COLS} data={rows} getRowId={rowId} tableOptions={{ getRowId: rowId }} maxHeight="none" aria-label="租金" enableColumnResize onColumnResize={(id, width) => { w.__sent.push(id + ' ' + (width < 160 ? '變窄' : width)) }}
    selectable={!plain} selection={picked} onSelectionChange={(next) => { w.__sent.push(next.mode === 'all' ? '全部扣掉 ' + next.excluded : next.ids.join('、') || '沒有'); if (late) w.__late.push(next); else pick({ ...next }) }} />
}
const CASES: Record<string, () => React.ReactNode> = {
  picked: () => <Leases start={{ mode: 'include', ids: ['一', '二'] }} />,
  all: () => <Leases start={{ mode: 'all', excluded: [] }} />,
  plain: () => <Leases plain />,
  twice: () => <Leases start={{ mode: 'include', ids: ['一', '一'] }} />,
  twiceOut: () => <Leases start={{ mode: 'all', excluded: ['一', '一'] }} />,
  late: () => <Leases late start={{ mode: 'include', ids: ['一', '二', '三'] }} />,
}
function App() {
  const [id, setId] = React.useState('')
  w.__show = (next: string) => { w.__sent = []; w.__late = []; flushSync(() => setId('')); flushSync(() => setId(next)) }
  return <TooltipProvider><div data-harness-ready data-case={id} style={{ width: 720, padding: 24 }}>{CASES[id]?.()}</div></TooltipProvider>
}
createRoot(document.getElementById('root')!).render(<App />)
`
const load = (ids) => (page) => page.evaluate((x) => window.__load(x), ids)
const press = (role, name, key) => (page) => page.getByRole(role, { name }).press(key)
const selectAll = (page) => page.getByRole('checkbox').first().press('Control+a')
const drag = (dx) => async (page) => {
  const box = await page.getByRole('separator', { name: /負責人/ }).boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y); await page.mouse.move(x + dx, y); await page.mouse.up()
}
const fit = async (page) => { await press('button', /負責人.*選單/, 'Enter')(page); await press('menuitem', '自動調整寬度', 'Enter')(page) }
const onceRow = (id, show, what, steps) => ({
  id, group: 'once', show, what,
  run: async ({ page, d }) => {
    const got = [], take = () => page.evaluate(() => window.__sent.splice(0).join(' / '))
    for (const [name, , act] of steps) { if (act) { await act(page); await d.settle() } got.push(`${name}[${await take()}]`) }
    return [got.join() === steps.map(([name, want]) => `${name}[${want}]`).join(), got.join(' ')]
  },
})
process.exitCode ||= await runSourceRows({
  name: 'control-value-notify-once', harness: ONCE_HARNESS, selftest: SELFTEST, lanes: LANES, launch, viewport: { width: 900, height: 500 },
  rows: [
    onceRow('once-load', 'picked', '選了兩列:畫出來、換資料都不通知;選的那一列沒了才通知一次', [['畫出來', ''], ['重新載入', '', load('一二三')], ['少一列沒選的', '', load('一二')], ['少一列選了的', '二', load('二')], ['放回來', '', load('一二三')]]),
    onceRow('once-all', 'picked', '全選通知一次;已經全選再按不通知', [['畫出來', ''], ['Ctrl+A', '一、二、三', selectAll], ['再一次', '', selectAll]]),
    onceRow('once-all-pages', 'all', '選了全部(含沒載入的):畫出來、再全選都不通知;取消一列通知一次', [['畫出來', ''], ['Ctrl+A', '', selectAll], ['取消一列', '全部扣掉 一', (page) => page.getByRole('checkbox').nth(1).click()]]),
    onceRow('once-twice', 'twice', '產品給的選取有重複的列,勾別列照樣勾上', [['畫出來', ''], ['勾第二列', '一、二', (page) => page.getByRole('checkbox').nth(2).click()]]),
    onceRow('once-twice-out', 'twiceOut', '選了全部、扣掉的有重複,再取消一列照樣取消', [['畫出來', ''], ['取消第二列', '全部扣掉 一,二', (page) => page.getByRole('checkbox').nth(2).click()]]),
    onceRow('once-late', 'late', '產品還沒收下前一下就按下一下:照樣通知,最後一下才算數;收下之後再按一樣的不通知', [['畫出來', ''], ['Esc', '沒有', (page) => page.getByRole('checkbox').first().press('Escape')], ['Ctrl+A', '一、二、三', selectAll], ['收下', '', (page) => page.evaluate(() => window.__accept())], ['Ctrl+A', '', selectAll]]),
    onceRow('once-width', 'plain', '拖寬、鍵盤、自動調整各通知一次;到了上限、已經剛好不再通知', [['畫出來', ''], ['拖寬', 'owner 200', drag(40)], ['→', 'owner 216', press('separator', /負責人/, 'ArrowRight')], ['End', 'owner 260', press('separator', /負責人/, 'End')], ['再按 End', '', press('separator', /負責人/, 'End')], ['再往外拖', '', drag(40)], ['自動調整', 'owner 變窄', fit], ['再自動調整', '', fit]]),
  ],
  mutants: [
    { id: 'once-same', group: 'once', what: '跟現在一樣也通知(修前)', file: 'hooks/use-pick.ts', red: ['once-load', 'once-all', 'once-all-pages', 'once-twice', 'once-twice-out', 'once-late'], apply: (s) => replaceOnce(s, /if \(picked === /, 'if (false && picked === ') },
    { id: 'once-late-lost', group: 'once', what: '只跟畫面上的比,送出還沒收下的不算 → 最後一下被吃掉', file: 'hooks/use-pick.ts', red: ['once-late'], apply: (s) => replaceOnce(s, / && picked === memory\[memory\.length - 1\]\) return/, ') return') },
    { id: 'once-picked-copy', group: 'once', what: '逐列選:沒有變也給一份新的(修前)', file: 'components/DataTable/data-table.tsx', red: ['once-all', 'once-late'], apply: (s) => replaceOnce(s, /set\.size === had\) return/, 'all && set.size === had) return') },
    { id: 'once-all-copy', group: 'once', what: '選了全部:沒有變也給一份新的(修前)', file: 'components/DataTable/data-table.tsx', red: ['once-all-pages'], apply: (s) => replaceOnce(s, /set\.size === had\) return/, '!all && set.size === had) return') },
    { id: 'once-twice-count', group: 'once', what: '跟沒有去掉重複的比數量 → 勾不上', file: 'components/DataTable/data-table.tsx', red: ['once-twice', 'once-twice-out'], apply: (s) => replaceOnce(s, /, had = set\.size\n/, ', had = (all ? sel.excluded : sel.ids).length\n') },
    { id: 'once-fit-twice', group: 'once', what: '自動調整寬度自己又通知一次(修前)', file: 'components/DataTable/data-table.tsx', red: ['once-width'], apply: (s) => replaceOnce(s, /(table\.setColumnSizing\(prev => \(\{ \.\.\.prev, \[header\.column\.id\]: next \}\)\))/, '$1; onColumnResize?.(header.column.id, next)') },
    { id: 'once-width-same', group: 'once', what: '放開、鍵盤每一步都直接通知,不看寬有沒有變(修前)', file: 'components/DataTable/data-table.tsx', red: ['once-width'], apply: (s) => replaceOnce(s, /onValueCommit=\{\(\) => \{ liveColumnResizeRef\.current = false \}\}/, 'onValueCommit={(final) => { liveColumnResizeRef.current = false; prevColumnSizingRef.current = { ...prevColumnSizingRef.current, [colId]: final }; onColumnResize?.(colId, final) }}') },
  ],
})

// ── 單選重選同一項:不通知,浮層照樣收、焦點照樣還(field-controls.spec.md「選值控件的狀態 API 共同理由」);每一步記下通知、開著的浮層、焦點 ──
const SAME_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Button } from '@/design-system/components/Button/button'
import { Select } from '@/design-system/components/Select/select'
import { SelectMenu } from '@/design-system/components/SelectMenu/select-menu'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { Rating } from '@/design-system/components/Rating/rating'
import { Pagination } from '@/design-system/components/Pagination/pagination'
import { Tabs, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { ChipGroup, Chip } from '@/design-system/components/Chip/chip'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Popover, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { DataTableFilterPanel } from '@/design-system/components/DataTable/data-table-filter-panel'
const w = window as any
const OPTS = [{ value: '急件', label: '急件' }, { value: '待付款', label: '待付款' }]
const PEOPLE: any = [{ id: 'u1', name: '林怡君' }, { id: 'u2', name: '陳柏宇' }]
const VIEWS = ['看板', '清單', '時程', '日曆', '檔案', '報表', '設定']
const say = (x: any): string => x == null || x === '' ? '清空' : Array.isArray(x) ? x.map(say).join('~') : x.name ?? (x.children ? x.children.map((c: any) => c.field + ' ' + c.op + ' ' + say(c.value)).join() : String(x))
/** late:產品收到先不換上,等 __accept */
function Hold({ start, late, children }: any) {
  const [value, set] = React.useState(start)
  w.__accept = () => flushSync(() => { if (w.__late.length) set(w.__late.pop()); w.__late = [] })
  w.__put = (next: any) => flushSync(() => set(next))
  return children(value, (next: any) => { w.__sent.push(say(next)); if (late) w.__late.push(next); else set(next) })
}
const COLS: any = [
  { id: 'stage', accessorKey: 'stage', header: '狀態', meta: { type: 'select', width: 180, editable: true, options: OPTS } },
  { id: 'who', accessorKey: 'who', header: '負責人', meta: { type: 'person', width: 180, editable: true, people: PEOPLE } },
  { id: 'due', accessorKey: 'due', header: '到期日', meta: { type: 'date', width: 180, editable: true } },
]
const ROWS = [{ id: 'r1', stage: '急件', who: PEOPLE[0], due: '2026-05-04' }]
const rowId = (r: any) => r.id
const pick = (late = false) => <Hold start="急件" late={late}>{(v: any, on: any) => <Select aria-label="狀態" clearable options={OPTS} value={v} onChange={on} />}</Hold>
const sorts = (late = false) => <Hold start="新到舊" late={late}>{(v: any, on: any) => <DropdownMenu><DropdownMenuTrigger asChild><Button>排序</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuRadioGroup value={v} onValueChange={on}>{['新到舊', '舊到新'].map((k) => <DropdownMenuRadioItem key={k} value={k}>{k}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuContent></DropdownMenu>}</Hold>
const CASES: Record<string, () => React.ReactNode> = {
  select: () => pick(), late: () => pick(true),
  menu: () => <Hold start="急件">{(v: any, on: any) => <SelectMenu options={OPTS} value={v} onValueChange={on} ariaLabel="狀態"><Button>狀態</Button></SelectMenu>}</Hold>,
  person: () => <Hold start={PEOPLE[0]}>{(v: any, on: any) => <PeoplePicker aria-label="負責人" people={PEOPLE} value={v} onChange={(next) => on(next[0] ?? null)} />}</Hold>,
  date: () => <Hold start="2026-05-04T15:30">{(v: any, on: any) => <DatePicker aria-label="到期日" value={v} onChange={on} />}</Hold>,
  confirm: () => <Hold start="2026-05-04">{(v: any, on: any) => <DatePicker aria-label="到期日" needConfirm value={v} onChange={on} />}</Hold>,
  range: () => <Hold start={['2026-05-04T09:30', '2026-05-08T18:00']}>{(v: any, on: any) => <DatePicker.Range aria-label="期間" value={v} onChange={on} />}</Hold>,
  time: () => <Hold start="09:00:30">{(v: any, on: any) => <TimePicker aria-label="時間" value={v} onChange={on} />}</Hold>,
  rating: () => <Hold start={5}>{(v: any, on: any) => <Rating aria-label="評分" value={v} onChange={on} />}</Hold>,
  pages: () => <Hold start={2}>{(v: any, on: any) => <Pagination total={200} page={v} onPageChange={on} pageSize={20} />}</Hold>,
  tabs: () => <Hold start="看板">{(v: any, on: any) => <div style={{ width: 260 }}><Tabs value={v} onValueChange={on}><TabsList overflow="menu" aria-label="檢視">{VIEWS.map((k) => <TabsTrigger key={k} value={k}>{k}</TabsTrigger>)}</TabsList></Tabs></div>}</Hold>,
  chips: () => <Hold start="看板">{(v: any, on: any) => <div style={{ width: 260 }}><ChipGroup type="single" layout="menu" aria-label="檢視" value={v} onValueChange={on}>{VIEWS.map((k) => <Chip key={k} value={k}>{k}</Chip>)}</ChipGroup></div>}</Hold>,
  sorts: () => sorts(), 'late-sorts': () => sorts(true),
  'two-groups': () => <DropdownMenu><DropdownMenuTrigger asChild><Button>檢視</Button></DropdownMenuTrigger><DropdownMenuContent>{[['排序', '狀態', '排'], ['分組', '負責人', '分組']].map(([which, at, how]) => <DropdownMenuRadioGroup key={which} value={at} onValueChange={(next) => w.__sent.push(which + ' ' + next)}>{['狀態', '負責人'].map((k) => <DropdownMenuRadioItem key={k} value={k}>{'按' + k + how}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>)}</DropdownMenuContent></DropdownMenu>,
  cells: () => <DataTable columns={COLS} data={ROWS} inlineEdit getRowId={rowId} tableOptions={{ getRowId: rowId }} maxHeight="none" aria-label="租金" onCellCommit={(row, col, next) => { w.__sent.push(col + ' ' + say(next)) }} />,
  filter: () => <Hold start={{ mode: 'flat', conjunction: 'and', children: [{ id: 'c1', field: 'stage', op: 'is', value: '急件' }] }}>{(v: any, on: any) => <Popover defaultOpen><PopoverTrigger asChild><Button>篩選</Button></PopoverTrigger><PopoverContent width="hug" className="p-0"><DataTableFilterPanel columns={COLS} value={v} onChange={on} /></PopoverContent></Popover>}</Hold>,
}
function App() {
  const [id, setId] = React.useState('')
  w.__show = (next: string) => { w.__sent = []; w.__late = []; flushSync(() => setId('')); flushSync(() => setId(next)) }
  return <TooltipProvider><div data-harness-ready data-case={id} style={{ width: 720, padding: 24 }}>{CASES[id]?.()}</div></TooltipProvider>
}
createRoot(document.getElementById('root')!).render(<App />)
`
const click = (role, name, exact = true) => (page) => page.getByRole(role, { name, exact }).first().click()
/** 打開 `field`,挑 `item`:選單項、選項、日期 */
const choose = (field, item) => async (page) => { await click('combobox', field)(page); await click('option', item, false)(page) }
const fromMenu = (item, role = 'menuitem') => async (page) => { await page.locator('[aria-haspopup=menu]').last().click(); await click(role, item)(page) }
const onDay = (n) => (page) => page.getByRole('gridcell').getByRole('button', { name: new RegExp(`5月${n}日`) }).first().click()
const editCell = (id, choosing) => async (page) => { await page.locator(`[data-cell-id="r1:${id}"]`).click(); await choosing(page) }
/** 每一步 [名稱, 通知了什麼, 之後開著幾層, 動作] */
const sameRow = (id, show, what, steps) => ({
  id, group: 'same', show, what,
  run: async ({ page, d }) => {
    const got = []
    for (const [name, , , act] of steps) { await act(page); await d.settle(); got.push(await page.evaluate((n) => `${n}[${window.__sent.splice(0).join(' / ')}] 開 ${document.querySelectorAll('[role=listbox],[role=menu],[role=dialog]').length}${document.querySelector('[data-cell-id] [role=combobox]') ? ' 還在編輯' : ''}${document.activeElement === document.body ? ' 焦點掉了' : ''}`, name)) }
    return [got.join() === steps.map(([name, sent, open]) => `${name}[${sent}] 開 ${open}`).join(), got.join(',')]
  },
})
process.exitCode ||= await runSourceRows({
  name: 'control-value-same-pick', harness: SAME_HARNESS, selftest: SELFTEST, lanes: LANES, launch, viewport: { width: 900, height: 700 },
  rows: [
    sameRow('same-select', 'select', '下拉重選同一項不通知,清單照收;換別項照送', [['重選', '', 0, choose('狀態', '急件')], ['換', '待付款', 0, choose('狀態', '待付款')], ['再重選', '', 0, choose('狀態', '待付款')]]),
    sameRow('same-late', 'late', '產品還沒換上:換別項再換回來,兩下都送;換上之後重選不送', [['換', '待付款', 0, choose('狀態', '待付款')], ['換回', '急件', 0, choose('狀態', '急件')], ['換上', '', 0, (page) => page.evaluate(() => window.__accept())], ['重選', '', 0, choose('狀態', '急件')]]),
    sameRow('same-cleared', 'late', '產品還沒換上:按 × 清除、馬上重選原來那一項,兩下都送', [['清除', '清空', 0, (page) => page.getByRole('button', { name: /清除/ }).first().click()], ['重選', '急件', 0, choose('狀態', '急件')]]),
    sameRow('same-put-back', 'select', '換上之後從外面改回來(復原),再重選原來那一項不送:已經換上的不算還在路上', [['換', '待付款', 0, choose('狀態', '待付款')], ['從外面改回來', '', 0, (page) => page.evaluate(() => window.__put('急件'))], ['重選', '', 0, choose('狀態', '急件')]]),
    sameRow('same-menu', 'menu', '按鈕直接開的清單每次都通知(跟選單裡的單選同一類)', [['重選', '急件', 0, async (page) => { await click('button', '狀態')(page); await click('option', '急件')(page) }]]),
    sameRow('same-person', 'person', '單選人員重選同一人;換別人照送', [['重選', '', 0, choose('負責人', '林怡君')], ['換', '陳柏宇', 0, choose('負責人', '陳柏宇')]]),
    sameRow('same-date', 'date', '只選日期的欄位重選同一天,產品給的值帶了時間也算同一天、時間不洗掉;換別天照送', [['重選', '', 0, async (page) => { await click('combobox', '到期日')(page); await onDay(4)(page) }], ['換', '2026-05-06', 0, async (page) => { await click('combobox', '到期日')(page); await onDay(6)(page) }]]),
    sameRow('same-confirm', 'confirm', '要按確定的日期,同一天按確定', [['確定', '', 0, async (page) => { await click('combobox', '到期日')(page); await onDay(4)(page); await click('button', '確定')(page) }]]),
    sameRow('same-range', 'range', '期間重選同一天(兩端比畫面上那一天,帶了時間也一樣)', [['同開始日', '', 0, async (page) => { await page.locator('[data-range-end=start]').click(); await onDay(4)(page) }]]),
    sameRow('same-time', 'time', '不顯示秒的時間重選同一刻、按確定(產品給了秒也算同一刻)', [['確定', '', 0, async (page) => { await click('combobox', '時間')(page); await page.getByRole('option', { name: /^09/ }).first().click(); await click('button', '確定')(page) }]]),
    sameRow('same-rating', 'rating', '已經最高分再按 → 、End', [['→', '', 0, async (page) => { await page.getByRole('slider').focus(); await page.keyboard.press('ArrowRight') }], ['End', '', 0, (page) => page.keyboard.press('End')], ['←', '4', 0, (page) => page.keyboard.press('ArrowLeft')]]),
    sameRow('same-page', 'pages', '頁碼點目前這一頁', [['點這一頁', '', 0, (page) => page.locator('[aria-current=page]').click()], ['點第 3 頁', '3', 0, click('button', /3/, false)]]),
    sameRow('same-tabs', 'tabs', '分頁 ⌄ 裡重選目前這一頁', [['重選', '', 0, fromMenu('看板')], ['換', '報表', 0, fromMenu('報表')]]),
    sameRow('same-chips', 'chips', '單選標籤 ⌄ 裡重選目前這一個', [['重選', '', 0, fromMenu('看板')], ['換', '報表', 0, fromMenu('報表')]]),
    sameRow('same-sorts', 'sorts', '選單裡的單選每次都通知(再打開認不出是哪一組,寧可多送)', [['重選', '新到舊', 1, fromMenu('新到舊', 'menuitemradio')], ['換', '舊到新', 1, click('menuitemradio', '舊到新')]]),
    sameRow('same-late-sorts', 'late-sorts', '產品還沒換上:選單單選換一項、收起,再打開換回來,兩下都送', [['換', '舊到新', 0, async (page) => { await fromMenu('舊到新', 'menuitemradio')(page); await page.keyboard.press('Escape') }], ['換回', '新到舊', 0, async (page) => { await fromMenu('新到舊', 'menuitemradio')(page); await page.keyboard.press('Escape') }]]),
    sameRow('same-two-groups', 'two-groups', '產品還沒換上:同一個選單兩組單選、值同名,排序換一項、再打開換回來,兩下都送', [['排序換', '排序 負責人', 0, async (page) => { await fromMenu('按負責人排', 'menuitemradio')(page); await page.keyboard.press('Escape') }], ['排序換回', '排序 狀態', 0, async (page) => { await fromMenu('按狀態排', 'menuitemradio')(page); await page.keyboard.press('Escape') }]]),
    sameRow('same-late-cells', 'cells', '產品還沒換上:表格格子換一項(編輯器拆掉)再換回來,兩下都送', [['狀態', 'stage 待付款', 0, editCell('stage', click('option', '待付款'))], ['負責人', 'who 陳柏宇', 0, editCell('who', click('option', '陳柏宇', false))], ['到期日', 'due 2026-05-06', 0, editCell('due', onDay(6))], ['狀態換回', 'stage 急件', 0, editCell('stage', click('option', '急件'))], ['負責人換回', 'who 林怡君', 0, editCell('who', click('option', '林怡君', false))], ['到期日換回', 'due 2026-05-04', 0, editCell('due', onDay(4))]]),
    sameRow('same-cells', 'cells', '表格格子重選同一項:結束編輯,不送儲存', [['狀態', '', 0, editCell('stage', click('option', '急件'))], ['負責人', '', 0, editCell('who', click('option', '林怡君', false))], ['到期日', '', 0, editCell('due', onDay(4))], ['狀態換一項', 'stage 待付款', 0, editCell('stage', click('option', '待付款'))]]),
    sameRow('same-filter', 'filter', '篩選面板重選同一個欄位、同一個條件:已經填的值還在', [['欄位', '', 1, async (page) => { await click('combobox', '篩選欄位')(page); await click('option', '狀態')(page) }], ['條件', '', 1, async (page) => { const now = page.getByRole('combobox', { name: '篩選運算子' }), name = (await now.innerText()).trim(); await now.click(); await click('option', name)(page) }]]),
  ],
  mutants: [
    { id: 'same-sent', group: 'same', what: '重選同一項也通知(修前)', file: 'hooks/use-pick.ts', red: ['same-select', 'same-late', 'same-put-back', 'same-person', 'same-date', 'same-confirm', 'same-range', 'same-time', 'same-rating', 'same-page', 'same-tabs', 'same-chips', 'same-cells', 'same-filter'], apply: (s) => replaceOnce(s, /if \(picked === /, 'if (false && picked === ') },
    { id: 'same-late-lost', group: 'same', what: '只跟畫面上的比 → 換回來的那一下被吃掉', file: 'hooks/use-pick.ts', red: ['same-late', 'same-cleared', 'same-late-cells'], apply: (s) => replaceOnce(s, / && picked === memory\[memory\.length - 1\]\) return/, ') return') },
    { id: 'same-late-kept', group: 'same', what: '產品換上了還當成在路上', file: 'hooks/use-pick.ts', red: ['same-put-back'], apply: (s) => replaceOnce(s, / {4}memory\.splice\(.*\n/, '') },
    { id: 'same-judged-twice', group: 'same', what: '單選人員判過了、下拉又判一次,不知道剛送出過 → 表格人員格換回來那一下被吃掉', file: 'hooks/use-pick.ts', red: ['same-late-cells'], apply: (s) => replaceOnce(s, /return outer \? send : pick/, 'return pick') },
    { id: 'same-by-reference', group: 'same', what: '不用鍵比(寫法不同、陣列換一份就當成變了)', file: 'hooks/use-pick.ts', red: ['same-date', 'same-range', 'same-time'], apply: (s) => replaceOnce(s, /  const \[pick\] = /, '  keyOf = (v) => v\n  const [pick] = ') },
    { id: 'same-list-judged', group: 'same', what: '清單自己只跟畫面上的比:直接用時不通知;下拉裡則不知道剛送出過、剛清除過,把換回來那一下吃掉', file: 'components/SelectMenu/select-menu.tsx', red: ['same-menu', 'same-late', 'same-cleared', 'same-late-cells'], apply: (s) => replaceOnce(s, /        onValueChange\?\.\(optionValue\)/, '        if (optionValue !== value) onValueChange?.(optionValue)') },
    { id: 'same-menu-judged', group: 'same', what: '選單的單選只跟畫面上的比 → 產品還沒換上時,換回來的那一下被吃掉', file: 'components/DropdownMenu/dropdown-menu.tsx', red: ['same-sorts', 'same-late-sorts', 'same-two-groups'], apply: (s) => replaceOnce(s, /const DropdownMenuRadioGroup = DropdownMenuPrimitive\.RadioGroup\n/, 'const DropdownMenuRadioGroup = React.forwardRef((props: any, ref: any) => <DropdownMenuPrimitive.RadioGroup ref={ref} {...props} onValueChange={(next: string) => next !== props.value && props.onValueChange?.(next)} />)\n') },
    { id: 'same-forgot', group: 'same', what: '剛送出的記在控件自己身上,選完拆掉就忘了', file: 'hooks/use-pick.ts', red: ['same-late-cells'], apply: (s) => replaceOnce(s, /\(!outer && given\) \|\| pick\.memory/, 'pick.memory') },
    { id: 'same-by-moment', group: 'same', what: '只選日期的也比那一刻(產品給的值帶時間就當成變了,時間被洗掉)', file: 'components/DatePicker/date-picker.tsx', red: ['same-date', 'same-range'], apply: (s) => replaceOnce(s, /!showTime \? 10 : /, '') },
    { id: 'same-all', group: 'same', what: '一律不通知', file: 'hooks/use-pick.ts', red: ['same-select', 'same-late', 'same-put-back', 'same-cleared', 'same-person', 'same-date', 'same-rating', 'same-page', 'same-tabs', 'same-chips', 'same-late-cells', 'same-cells'], apply: (s) => replaceOnce(s, / {6}send\?\.\(next\)/, '') },
  ],
})
