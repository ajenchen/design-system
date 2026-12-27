#!/usr/bin/env node
// @font-independent: Range 只框標籤裡那兩個英文字(LONG / SHORT),看有沒有超出自己那一格、折成幾行,不依賴中文字寬;其餘各列比的是同一頁兩份排法的框,兩邊同一套字型(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/Field/field-group.spec.md#標籤欄寬 「**有一個自己寫了排法或寬,整組就照一般直欄**:位置與大小照它寫的,標籤各算各的寬;要對齊就寫死 `labelWidth`。」
 * @implements packages/design-system/src/components/Field/field.spec.md#樣式規範（全部 codify 在 field.tsx 與同資料夾的 field.css〔只放閱讀情境的判斷〕，不依賴 consumer） 「沒有空白的長字在字中間斷,不撐開表單、不蓋到控件」
 * @gate-contract
 *   保證: 水平欄位組:組、列、其他東西自己寫了排法或寬時,每個框跟一般直欄同位置同大小;都沒寫時標籤欄同寬;列數變多時,算樣式的時間照列數增加、不照平方(columns-cost)。
 *        標籤裡沒有空白的長字(label-long-word):標籤在上、在左、在組裡都在字中間斷,不超出外層、不蓋到控件;短標籤不斷開(寬照內容的表格格子裡也是)。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上造單一根因突變,每個突變必須**剛好**紅它的 `red` 那幾列,每一條非對照列都要被某個突變弄紅過。
 *   綠: 現行原始碼每一列都符合,對照列在每個突變上都綠。harness 載不起來 / 量不到 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *   註: 2026-12-27 從 field-view-font-size-invariant.mjs 拆出來(那一支在 CI 跑到 180 秒的單支上限);列、突變、判定一字沒改。
 *        columns-cost 量的是算樣式的時間:比同一頁上兩個列數的倍數、各取七次最少的,跟別支同時跑也不變(拆之前就是這樣跑)。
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
process.exitCode = await runSourceRows({
  name: 'field-columns', harness: COLUMNS_HARNESS, selftest: SELFTEST, lanes: LANES, launch, styles: '.storybook/storybook.css', // 弄壞樣式的那一種要接在這支檔尾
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
