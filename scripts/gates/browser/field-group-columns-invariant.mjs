#!/usr/bin/env node
// @font-independent: Range 只框標籤裡那兩個英文字(LONG / SHORT),看有沒有超出自己那一格、折成幾行,不依賴中文字寬;其餘各列比的是同一頁兩份排法的框,兩邊同一套字型(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/Field/field-group.spec.md#標籤欄寬 「**有一個自己寫了排法或寬,整組就照一般直欄**:位置與大小照它寫的,標籤各算各的寬;要對齊就寫死 `labelWidth`。」
 * @implements packages/design-system/src/components/Field/field.spec.md#樣式規範（全部 codify 在 field.tsx 與同資料夾的 field.css〔只放閱讀情境的判斷〕，不依賴 consumer） 「沒有空白的長字在字中間斷,不撐開表單、不蓋到控件」
 * @implements packages/design-system/src/patterns/element-anatomy/element-anatomy.spec.md#第一行中線(跨 Family 對齊原則;本節是這條原則的唯一正本) 「字換成多行時它們留在第一行,多出來的高度往下長」
 * @gate-contract
 *   保證: 水平欄位組:組、列、其他東西自己寫了排法或寬時,每個框跟一般直欄同位置同大小;都沒寫時標籤欄同寬;列數變多時,判「合不合併」要掃過的列數照列數增加、不照平方(columns-cost)。
 *        標籤裡沒有空白的長字(label-long-word):標籤在上、在左、在組裡都在字中間斷,不超出外層、不蓋到控件;短標籤不斷開(寬照內容的表格格子裡也是)。
 *        標籤旁的 ⓘ(label-info):標籤換成幾行都對第一行中線、標籤列不因它變高;ⓘ 上下的空白照舊算標籤的空白處(label-info-blank)。
 *        手風琴標題的箭頭(accordion-chevron)同一條:標題換成幾行都對第一行中線;打開照樣轉 180°、停用照樣變灰;標題裡放兩塊時,中間那塊兩側一樣寬。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上造單一根因突變,每個突變必須**剛好**紅它的 `red` 那幾列,每一條非對照列都要被某個突變弄紅過。
 *   綠: 現行原始碼每一列都符合,對照列在每個突變上都綠。harness 載不起來 / 量不到 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *   註: 2026-12-27 從 field-view-font-size-invariant.mjs 拆出來(那一支在 CI 跑到 180 秒的單支上限)。
 *        columns-cost 數的是次數,不量時間:瀏覽器記下每條樣式試了幾次,掛在這一組(或更外層)上的 :has() 每看一次就把整組掃一遍。機器快慢、旁邊有沒有別支都一樣;不是 :has() 造成的變慢不在這裡。
 *
 * 用法:
 *   node scripts/gates/browser/field-group-columns-invariant.mjs                判定(現行原始碼;不需要 storybook 建置,只需要 Chromium)
 *   node scripts/gates/browser/field-group-columns-invariant.mjs --selftest [--lanes=<n>]  對照組(全部單一根因突變;同時開幾個瀏覽器)
 *   node scripts/gates/browser/field-group-columns-invariant.mjs --root=<dir>   改量另一棵原始碼(例:修改前的基準樹)
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { dsSourceDir, InstrumentError, REPO_ROOT, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const SELFTEST = process.argv.includes('--selftest')
/** 每個突變彼此獨立,分給幾個瀏覽器同時做(預設照核心數、最多 4);印的順序與判定跟一件一件跑時相同 */
const LANES = lanesFromArgs()
const launch = () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })

// ── 水平欄位組:都沒有自己排才合成兩欄,其餘照一般直欄(field-group.spec.md「標籤欄寬」)──
// 每一種擺法畫兩份:真的 FieldGroup,與同樣內容放在一般直欄(欄位不在組裡,各算各的標籤)。每個框的位置與大小都要一樣;
// 有自己排的,控件左緣也要一樣;沒有的(aligned),控件要在同一條線,而且不是本來就在同一條。
const COLUMNS_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server.browser'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Field, FieldLabel, FieldLabelAction, FieldGroup } from '@/design-system/components/Field/field'
import { FieldGroupOrientationContext } from '@/design-system/components/Field/field-context'
import { Input } from '@/design-system/components/Input/input'
import { Switch } from '@/design-system/components/Switch/switch'
import { Button } from '@/design-system/components/Button/button'
import { ChartContainer } from '@/design-system/components/Chart/chart'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/design-system/components/Accordion/accordion'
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
    ['按鈕 self-end', (G: any) => <G><F /><Phone /><Button data-m="" className="self-end">新增</Button></G>], ['有原始大小的東西', (G: any) => <G><F /><Phone /><canvas data-m="" width={80} height={40} /></G>], ['內層組', (G: any) => <G><F /><G className="gap-2"><Phone /></G></G>], ['Fragment', (G: any) => <G><F /><><Phone /><Box /></></G>],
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
// 標籤旁的 ⓘ:標籤在左 / 在上 × 必填、選填字、次要動作 × 三種字級,各畫窄(換行)與寬(一行)兩份;沒有 ⓘ 的同一份拿來比高
const INFO_LABEL = '供應商統一編號與稅籍登記地址'
const INFO_CASES = ['vertical', 'horizontal'].flatMap((orientation) => ['text-caption', undefined, 'text-h5'].flatMap((look) => [['一般', {}], ['必填', { required: true }], ['必填加選填字', { required: true, extra: '（選填）' }], ['次要動作', { action: '重設' }]].map(([what, p]: any) => [[orientation, look ?? '預設字級', what].join(' '), orientation, look, p])))
const InfoField = ({ orientation, look, wide, info, p: { extra, action, ...p } }: any) => <div data-info={info ? '' : undefined} data-bare={info ? undefined : ''} style={{ width: wide ? 700 : orientation === 'vertical' ? 150 : 340 }}><Field orientation={orientation} {...(orientation === 'horizontal' ? { labelWidth: wide ? 400 : 150 } : {})} {...p}><FieldLabel className={look} info={info}>{INFO_LABEL}{extra}</FieldLabel>{action && <FieldLabelAction>{action}</FieldLabelAction>}<Input /></Field></div>
const Infos = () => <>{INFO_CASES.flatMap(([name, orientation, look, p]: any) => [false, true].map((wide) => <section key={name + wide} data-name={name + (wide ? ' 一行' : ' 換行')} style={{ marginBottom: 16 }}><InfoField {...{ orientation, look, wide, p }} info="開立公司發票才需要填寫" /><InfoField {...{ orientation, look, wide, p }} /></section>))}</>
// 手風琴標題:三種字級 × 收合、打開、停用,各畫寫死換行的兩行與一行兩份(不靠字寬折行)
const CHEVRONS = ['text-caption', undefined, 'text-h5'].flatMap((look) => [['收合', {}], ['打開', { open: true }], ['停用', { disabled: true }]].flatMap(([state, p]: any) => [2, 1].map((lines) => ({ name: [look ?? '預設字級', state, lines + ' 行'].join(' '), look, lines, ...p }))))
const Chevrons = () => <>{CHEVRONS.map(({ name, look, lines, open, disabled }: any) => <section key={name} data-name={name} data-lines={lines} style={{ width: 400 }}><Accordion type="single" collapsible defaultValue={open ? 'a' : undefined}><AccordionItem value="a" disabled={disabled}><AccordionTrigger className={look}><span>取消訂閱後{lines > 1 && <br />}資料會保留多久？</span></AccordionTrigger><AccordionContent>保留 90 天。</AccordionContent></AccordionItem></Accordion></section>)}<Accordion type="single" style={{ width: 400 }}><AccordionItem value="a"><AccordionTrigger data-two=""><span>付款方式</span><span>12 筆</span></AccordionTrigger></AccordionItem></Accordion></>
const root = createRoot(document.getElementById('root')!)
w.__show = (id: string) => root.render(id === 'accordion-chevron' ? <div key={id} data-case={id}><Chevrons /></div> : id === 'label-info' ? <TooltipProvider key={id}><div data-case={id}><Infos /></div></TooltipProvider> : id === 'label-word' ? <TooltipProvider key={id}><div data-case={id} style={{ width: 240 }}>{Object.entries(LABELS).map(([name, make]) => <section key={name} data-name={name} style={{ marginBottom: 24 }}><div data-word="long">{make(LONG)}</div><div data-word="short">{make(SHORT)}</div></section>)}</div></TooltipProvider> : <TooltipProvider key={id}><style>{'.own-flex{display:flex}.own-two{display:grid;grid-template-columns:1fr 1fr}.own-half{width:50%}'}</style><div data-case={id} style={{ width: 500 }}>
  {CASES[id].map(([name, make]) => <section key={name} data-name={name} style={{ marginBottom: 24 }}><div data-side="real">{make(Real)}</div><div data-side="plain">{make(Plain)}</div></section>)}</div></TooltipProvider>)
// 會把 <style> 放進自己子層的元件(全庫只有圖表),拿它的 HTML
w.__withStyle = () => renderToString(<TooltipProvider><div data-name="圖表"><ChartContainer config={{ amount: { label: '金額', color: 'var(--chart-1)' } }}><div /></ChartContainer></div></TooltipProvider>)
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
/** ⓘ 的中線對標籤第一行字的中線;標籤列的高跟沒有 ⓘ 的那一份在同樣行數時相同(ⓘ 不撐高那一行) */
const labelInfoRow = { id: 'label-info', group: 'field-columns', show: 'label-info', what: '標籤旁的 ⓘ 對第一行中線:換行、一行、必填、選填字、次要動作、三種字級;不撐高標籤列', run: async ({ page }) => {
  const cases = await page.evaluate(() => [...document.querySelectorAll('[data-case] section')].map((section) => {
    const label = section.querySelector('[data-info] [data-field-slot="label"]'), bare = section.querySelector('[data-bare] [data-field-slot="label"]')
    const read = (root) => {
      const range = document.createRange(), tops = new Set(), nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let middle
      for (let n = nodes.nextNode(); n; n = nodes.nextNode()) {
        if (n.parentElement.closest('button')) continue // 次要動作的字不算標籤的行
        range.selectNodeContents(n); for (const r of range.getClientRects()) tops.add(Math.round(r.top))
        // 第一行中線 = 標籤字那一塊的頂端加半個行高。不量字的外框:中文字由另一套字補上時,字框不在那一行的正中(CI 的字型偏 0.8)
        if (n.data.length > 5) middle = n.parentElement.getBoundingClientRect().top + parseFloat(getComputedStyle(n.parentElement).lineHeight) / 2
      }
      return { lines: tops.size, middle, height: root.getBoundingClientRect().height }
    }
    const icon = label.querySelector('[data-slot="info-tooltip"] svg').getBoundingClientRect(), own = read(label), plain = read(bare)
    return { name: section.dataset.name, wraps: section.dataset.name.endsWith('換行'), lines: own.lines, off: Math.round((icon.top + icon.height / 2 - own.middle) * 10) / 10, taller: own.lines === plain.lines ? Math.round((own.height - plain.height) * 10) / 10 : 0 }
  }))
  const unmeasured = cases.filter((c) => c.wraps !== c.lines > 1)
  if (!cases.length || unmeasured.length) throw new InstrumentError(`label-info:${unmeasured.map((c) => `「${c.name}」排成 ${c.lines} 行`).join('、') || '沒有案例'} —— 量不到`)
  const bad = cases.filter((c) => Math.abs(c.off) > 0.5 || Math.abs(c.taller) > 0.5)
  return [bad.length === 0, bad.length ? bad.slice(0, 3).map((c) => `「${c.name}」ⓘ 比第一行低 ${c.off}、標籤列高 ${c.taller}`).join(';') + (bad.length > 3 ? ` …共 ${bad.length} 種` : '') : `${cases.length} 種都對`]
} }
/** 手風琴標題的箭頭:中線對標題第一行的中線(標題上緣 + 半個行高,不看字的框);打開轉 180°;停用時跟標題同一個灰 */
const accordionChevronRow = { id: 'accordion-chevron', group: 'field-columns', show: 'accordion-chevron', what: '手風琴標題的箭頭對第一行中線:兩行、一行、三種字級;打開轉 180°、停用變灰', run: async ({ page, d }) => {
  await d.settle()
  const cases = await page.evaluate(() => [...document.querySelectorAll('[data-case] section')].map((section) => {
    const trigger = section.querySelector('h3 button'), icon = trigger.querySelector('svg.lucide-chevron-down'), at = icon.getBoundingClientRect(), look = getComputedStyle(icon)
    const title = trigger.firstElementChild.getBoundingClientRect(), line = parseFloat(getComputedStyle(trigger.firstElementChild).lineHeight), name = section.dataset.name
    return { name, wants: Number(section.dataset.lines), lines: Math.round(title.height / line), off: Math.round((at.top + at.height / 2 - title.top - line / 2) * 10) / 10,
      turned: (look.rotate === '180deg') === name.includes('打開'), dim: (look.color === getComputedStyle(trigger).color) === name.includes('停用') }
  }))
  const unmeasured = cases.filter((c) => c.wants !== c.lines)
  if (!cases.length || unmeasured.length) throw new InstrumentError(`accordion-chevron:${unmeasured.map((c) => `「${c.name}」排成 ${c.lines} 行`).join('、') || '沒有案例'} —— 量不到`)
  const [before, after] = await page.evaluate(() => { const [title, count, icon] = [...document.querySelector('[data-two]').children].map((el) => el.getBoundingClientRect()); return [count.left - title.right, icon.left - count.right] })
  if (Math.abs(before - after) > 0.5) return [false, `標題裡放兩塊:中間那塊左邊空 ${Math.round(before)}、右邊空 ${Math.round(after)}`]
  const bad = cases.filter((c) => Math.abs(c.off) > 0.5 || !c.turned || !c.dim)
  return [bad.length === 0, bad.length ? bad.slice(0, 3).map((c) => `「${c.name}」箭頭比第一行低 ${c.off}${c.turned ? '' : '、方向不對'}${c.dim ? '' : '、停用的顏色不對'}`).join(';') + (bad.length > 3 ? ` …共 ${bad.length} 種` : '') : `${cases.length} 種都對`]
} }
/** 小字級的一行比 ⓘ 矮,沒有空白;預設字級一行 21、ⓘ 16,上下各 2.5 */
const labelInfoBlankRow = { id: 'label-info-blank', group: 'field-columns', show: 'label-info', what: '點 ⓘ 上方的空白 = 點標籤(焦點到輸入框);點 ⓘ 是看說明,不轉給輸入框', run: async ({ page, d }) => {
  const at = await page.evaluate(() => { const icon = [...document.querySelectorAll('section')].find((s) => s.dataset.name === 'vertical 預設字級 一般 換行').querySelector('[data-slot="info-tooltip"]'); icon.scrollIntoView({ block: 'center' }); const r = icon.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top, middle: r.top + r.height / 2 } })
  const focused = async (y) => { await page.evaluate(() => document.activeElement?.blur()); await page.mouse.click(at.x, y); await d.settle(); return page.evaluate(() => document.activeElement.tagName) }
  const [blank, icon] = [await focused(at.y - 1.5), await focused(at.middle)]
  return [blank === 'INPUT' && icon !== 'INPUT', `空白 → ${blank},ⓘ → ${icon}`]
} }
/** 產品把子層的 display 全改掉(連 `!important`)時,元件放在子層裡的 `<style>` 不把原始碼顯示在頁面上 */
const styleSourceRow = { id: 'style-source-hidden', group: 'field-columns', show: 'aligned', what: '產品把每個子層都改成 display: flex:元件附帶的樣式不把原始碼顯示在頁面上', run: async ({ page }) => {
  const seen = await page.evaluate(() => {
    const box = document.body.appendChild(document.createElement('div')), product = document.head.appendChild(document.createElement('style'))
    box.dataset.leak = ''; box.innerHTML = window.__withStyle(); product.textContent = '[data-leak] * { display: flex !important }'
    const seen = [...box.querySelectorAll('[data-name]')].map((part) => ({ name: part.dataset.name, styles: part.querySelectorAll('style').length, shown: [...part.querySelectorAll('style')].filter((e) => e.getClientRects().length).length }))
    box.remove(); product.remove(); return seen
  })
  if (!seen.length || seen.some((part) => !part.styles)) throw new InstrumentError('style-source-hidden:頁面上沒有元件附帶的樣式 —— 量不到')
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
/** 「合不合併」只在組上判一次:列數多 6 倍,掃過的列也多 6 倍;寫成「合併的組 > 每一個小孩」會每看一個就把整組掃一遍,變成 34 倍 */
const COST_ROWS = [40, 240], COST_MAX_TIMES = 12
const columnsCostRow = { id: 'columns-cost', group: 'field-columns', show: 'aligned', what: `水平欄位組從 ${COST_ROWS.join(' 列到 ')} 列,判「合不合併」要掃過的列數照列數增加,不照平方`, run: async ({ page }) => {
  const browser = page.context().browser(), looks = []
  /** 掛上 `rows` 列、錄下那一次算樣式。`startTracing` 回來時頁面那邊可能還沒開始錄:先放一個記號,錄到記號才算有錄到整段,沒有就拿掉重錄(看的是有沒有開始錄,不是量到幾次) */
  const record = async (rows) => {
    for (let tries = 0; tries < 20; tries++) {
      await browser.startTracing(page, { categories: ['blink.user_timing', 'disabled-by-default-blink.debug'] })
      const merged = await page.evaluate((rows) => {
        performance.mark('columns-cost')
        const box = document.createElement('div')
        box.innerHTML = `<div data-field-group data-field-columns="">${'<div data-field-label-auto class="grid"><span data-field-slot="label">名稱</span><div data-field-slot="control">值</div></div>'.repeat(rows)}</div>`
        document.body.append(box); box.getBoundingClientRect(); return getComputedStyle(box.firstChild).display === 'grid'
      }, rows)
      const events = JSON.parse(String(await browser.stopTracing())).traceEvents
      if (!merged) throw new InstrumentError('columns-cost:量的那一組沒有合成兩欄,量到的不是這條樣式')
      if (events.some((e) => e.name === 'columns-cost')) return events
      await page.evaluate(() => { document.body.lastElementChild.remove(); document.body.getBoundingClientRect() })
    }
    throw new InstrumentError('columns-cost:瀏覽器 20 次都沒有開始錄')
  }
  for (const rows of COST_ROWS) {
    // 瀏覽器自己記的:每條樣式試了幾次、其中幾次沒看條件就先篩掉
    const tried = (await record(rows)).filter((e) => e.name === 'SelectorStats').flatMap((e) => e.args.selector_stats.selector_timings).filter((one) => one.selector.includes(':has('))
    // 只算 :has() 掛在這一組或更外層的:看一次就要掃過整組。掛在列上的只掃自己那一列;讀不出掛在誰身上的照算 —— 包在 :is() 裡的也是:只切前半段時瀏覽器會自己補上右括號、不丟錯,所以先看括號成不成對
    // 拿掉之後先讓瀏覽器算完,不然那一次重算會記進下一輪
    const wide = await page.evaluate((texts) => { const box = document.body.lastElementChild, on = texts.map((text) => [...text.matchAll(/:has\(/g)].some(({ index }) => { const host = text.slice(0, index); if (host.split('(').length !== host.split(')').length) return true; try { return box.firstChild.closest(host || '*') !== null } catch { return true } })); box.remove(); document.body.getBoundingClientRect(); return on }, tried.map((one) => one.selector))
    looks.push(tried.reduce((sum, one, at) => sum + (wide[at] ? one.match_attempts - one.fast_reject_count : 0), 0))
  }
  if (!looks.every((n) => n > 0)) throw new InstrumentError(`columns-cost:瀏覽器沒有記到這一組的 :has() 被看過(${looks.join('、')} 次)`)
  const scanned = looks.map((n, at) => n * COST_ROWS[at]), times = scanned[1] / scanned[0]
  return [times <= COST_MAX_TIMES, `看了 ${looks.join(' → ')} 次、掃過 ${scanned.join(' → ')} 列,${times.toFixed(1)} 倍(最多 ${COST_MAX_TIMES})`]
} }
/** 「這一組要合成兩欄」的整個條件,弄壞對照照抄 */
const mergedSelector = () => { const hit = /^ {2}(\[data-field-columns\]:has\(.+) \{$/m.exec(readFileSync(resolve(dsSourceDir(REPO_ROOT), 'components/Field/field.css'), 'utf8')); if (!hit) throw new InstrumentError('columns-cost:field.css 裡找不到合成兩欄的條件'); return hit[1] }
const COLUMNS = 'components/Field/field-columns.ts', FIELD = 'components/Field/field.tsx', ACCORDION = 'components/Accordion/accordion.tsx'
process.exitCode = await runSourceRows({
  name: 'field-columns', harness: COLUMNS_HARNESS, selftest: SELFTEST, lanes: LANES, launch, styles: '.storybook/storybook.css', // 弄壞樣式的那一種要接在這支檔尾
  rows: [
    columnsRow('aligned', '都沒有自己排:標籤欄同寬,其他東西跟一般直欄一樣', true),
    columnsRow('group', '組自己寫了排法、寬或靠法:照一般直欄'), columnsRow('row', '有一列自己寫了排法、寬或靠法:照一般直欄'),
    columnsRow('item', '組裡其他東西自己寫了寬、靠法、位置或高:照一般直欄'), columnsRow('hidden', '同上,包在產品元件裡、看不到 class'),
    columnsRow('late', '同上,之後才寫或才有,外面的組沒有重畫'), columnsRow('late-aligned', '之後拿掉了:標籤欄回到同寬', true), styleSourceRow, hasStyleRow, columnsCostRow,
    labelWordRow, labelInfoRow, labelInfoBlankRow, accordionChevronRow,
  ],
  mutants: [
    { id: 'label-no-break', group: 'field-columns', what: '標籤的長字不斷(修正前)', file: FIELD, red: ['label-long-word'], apply: (s) => replaceOnce(s, /isHorizontal && ctx\?\.labelAuto \? 'wrap-anywhere' : 'break-words'/, "''") },
    { id: 'label-always-anywhere', group: 'field-columns', what: '一律連最小寬一起縮(表格格子裡的一般英文標籤被斷開)', file: FIELD, red: ['label-long-word'], apply: (s) => replaceOnce(s, /isHorizontal && ctx\?\.labelAuto \? 'wrap-anywhere' : 'break-words'/, "'wrap-anywhere'") },
    { id: 'label-auto-break-words', group: 'field-columns', what: '欄寬看標籤內容時不縮最小寬', file: FIELD, red: ['label-long-word'], apply: (s) => replaceOnce(s, /isHorizontal && ctx\?\.labelAuto \? 'wrap-anywhere' : 'break-words'/, "'break-words'") },
    { id: 'label-line-rigid', group: 'field-columns', what: '標籤那一層不能縮', file: FIELD, red: ['label-long-word'], apply: (s) => replaceOnce(s, /inline-flex items-start gap-1 min-w-0 max-w-full/, 'inline-flex items-start gap-1') },
    { id: 'info-centred-on-label', group: 'field-columns', what: 'ⓘ 對整塊標籤置中(修前)', file: FIELD, red: ['label-info'], apply: (s) => replaceOnce(s, /inline-flex items-start gap-1 min-w-0 max-w-full/, 'inline-flex items-center gap-1 min-w-0 max-w-full') },
    { id: 'info-no-line-slot', group: 'field-columns', what: 'ⓘ 只靠頂、不放在一行高格子裡(偏高 2.5,上方也就沒有空白可點)', file: FIELD, red: ['label-info', 'label-info-blank'], apply: (s) => replaceOnce(s, /<ItemPrefix (data-field-label-row="">.*?<\/)ItemPrefix>/, '<span className="shrink-0" $1span>') },
    { id: 'info-blank-dead', group: 'field-columns', what: 'ⓘ 上下的空白點了沒反應', file: FIELD, red: ['label-info-blank'], apply: (s) => replaceOnce(s, /<ItemPrefix data-field-label-row="">/, '<ItemPrefix>') },
    { id: 'chevron-centred', group: 'field-columns', what: '手風琴的箭頭對整塊標題置中(修前)', file: ACCORDION, red: ['accordion-chevron'], apply: (s) => replaceOnce(s, /<ItemSuffix className="ml-0 self-start">/, '<ItemSuffix className="ml-0">') },
    { id: 'chevron-no-slot', group: 'field-columns', what: '手風琴的箭頭只靠頂、不放在一行高格子裡', file: ACCORDION, red: ['accordion-chevron'], apply: (s) => replaceOnce(s, /<ItemSuffix className="ml-0 self-start">([^]*?)<\/ItemSuffix>/, '<span className="shrink-0 self-start">$1</span>') },
    { id: 'chevron-pushes', group: 'field-columns', what: '箭頭的格子把標題裡的第二塊擠到左邊', file: ACCORDION, red: ['accordion-chevron'], apply: (s) => replaceOnce(s, /<ItemSuffix className="ml-0 self-start">/, '<ItemSuffix className="self-start">') },
    { id: 'chevron-not-turned', group: 'field-columns', what: '手風琴打開時箭頭沒有轉', file: ACCORDION, red: ['accordion-chevron'], apply: (s) => replaceOnce(s, /'\[\[data-state=open\]>\*>&\]:rotate-180', /, '') },
    { id: 'chevron-not-dimmed', group: 'field-columns', what: '手風琴停用時箭頭沒有變灰', file: ACCORDION, red: ['accordion-chevron'], apply: (s) => replaceOnce(s, /, '\[:is\(:disabled,\[data-disabled-focusable\]\)>\*>&\]:text-fg-disabled'/, '') },
    { id: 'columns-never', group: 'field-columns', what: '一律不合成兩欄', file: COLUMNS, red: ['columns-aligned', 'columns-late-aligned'], apply: (s) => replaceOnce(s, /return plain\(GROUP, own\) \? '' : 'sized'/, 'return undefined') },
    { id: 'columns-any-group', group: 'field-columns', what: '不看組自己寫了什麼', file: COLUMNS, red: ['columns-group'], apply: (s) => replaceOnce(s, /!plain\(SIZED_GROUP, own\) \|\| /, '') },
    { id: 'columns-any-row', group: 'field-columns', what: '不看列自己寫了什麼', file: COLUMNS, red: ['columns-row'], apply: (s) => replaceOnce(s, /(isPlainRow = \(own: OwnProps\) => )plain\(ROW, own\)/, '$1own !== null') },
    { id: 'columns-any-item', group: 'field-columns', what: '不看組裡其他東西寫了什麼', file: COLUMNS, red: ['columns-item'], apply: (s) => replaceOnce(s, /(\.every\(\(child\) => )/, '$1true || ') },
    { id: 'columns-prefix-ignored', group: 'field-columns', what: '帶斷點的寫法不看(w-full md:w-1/2 只看 w-full)', file: COLUMNS, red: ['columns-group', 'columns-row', 'columns-item'], apply: (s) => replaceOnce(s, /!name \|\| allowed/, "!name || name.includes('md:') || allowed") },
    { id: 'columns-natural-size', group: 'field-columns', what: '有原始大小的東西不撐滿', red: ['columns-aligned'], css: '\n[data-field-columns] > canvas { justify-self: normal !important; }\n' },
    { id: 'columns-inline-blind', group: 'field-columns', what: '包在產品元件裡的行內樣式不看 DOM', file: COLUMNS, red: ['columns-hidden', 'columns-late'], apply: (s) => replaceOnce(s, /OWN_LAYOUT_STYLE\.test\(child/, "!'s'.length && OWN_LAYOUT_STYLE.test(child") },
    { id: 'columns-inline-once', group: 'field-columns', what: '行內樣式只在掛上時看一次,之後改了不重看', file: COLUMNS, red: ['columns-late', 'columns-late-aligned'], apply: (s) => replaceOnce(s, /new MutationObserver\(mark\)/, 'new MutationObserver(() => {})') },
    { id: 'chart-source-shown', group: 'field-columns', what: '圖表的樣式沒有藏起來(修前)', file: 'components/Chart/chart.tsx', red: ['style-source-hidden'], apply: (s) => replaceOnce(s, /\n {6}hidden [^\n]*/, '') },
    { id: 'styles-has-inline-back', group: 'field-columns', what: '樣式檔的 :has() 又認行內樣式(修前)', red: ['styles-has-inline'], css: '\n[data-field-columns]:has(> :is(.never, [style*="grid-"])) { column-gap: 1px; }\n' },
    { id: 'columns-asked-per-row', group: 'field-columns', what: '條件寫在每一個小孩身上(修前)', red: ['columns-cost'], css: `\n${mergedSelector()} > * { order: 0; }\n` },
    { id: 'columns-asked-inside-is', group: 'field-columns', what: '同上,條件包在 :is() 裡、寫在列上', red: ['columns-cost'], css: `\n[data-field-label-auto]:is(${mergedSelector()} > *) { order: 0; }\n` },
    { id: 'columns-group-reads-own', group: 'field-columns', what: '內層的組拿自己設的值決定在外層佔幾欄:外層被產品排成兩欄時各佔一整排', red: ['columns-group'], css: '\n[data-field-columns] > [data-field-group] { grid-column: var(--group-span, auto); }\n' },
    { id: 'columns-css-blind', group: 'field-columns', what: '樣式不接住看不到 class 的那一種', red: ['columns-hidden'],
      css: '\n[data-field-columns]:has(> :is(.basis-40, .absolute, .contents)) { display: grid !important; grid-template-columns: auto minmax(0, 1fr) !important; column-gap: 12px !important; --group-span: 1 / -1; }\n' },
  ],
})
