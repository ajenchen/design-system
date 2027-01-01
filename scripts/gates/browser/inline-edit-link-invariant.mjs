#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#型別化 view + 多行 + 鍵盤 SSOT 「可以改而且值是網址時,跟表格的連結格同一套」
 * @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#型別化 view + 多行 + 鍵盤 SSOT 「鉛筆以外整格(含透明框)都是連結,點了開連結、不進編輯」
 * @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#互動模型 「值是連結時點底色是開連結、鉛筆才進 edit」
 * @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#幾何典範 「值是連結時,同一範圍改由連結鋪滿,點下去是開連結」
 * @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#何時用 「外部連結點了是開連結,按鉛筆才編輯」
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#極長 URL（邊界） 「值不是能開的網址時不套,照原字顯示」
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#就地編輯裡的連結 「滑過或鍵盤停在這一格才出現,圖示位置同欄位的鉛筆),連結鋪滿整格」
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#極長 URL（邊界） 「檢視、唯讀、停用與 DataTable 連結格都一樣」
 * @gate-contract
 *   保證: InlineEdit 的 `renderRead` 放 `<LinkInput mode="view">` 時,跟表格的連結格同一套:
 *     L1 整格(含 1px 透明框)每一點不是連結就是鉛筆,沒有一點落在底下的編輯鈕;L2 鉛筆平常不出現,滑過或鍵盤停在這一格才出現,
 *     24 大、無框、圖示中心離格右緣 = 框寬 + 欄位內距 + 圖示一半(同 LinkInput 欄位的鉛筆);L3 點連結開連結、不進編輯,點鉛筆進編輯、不開連結;
 *     L4 鍵盤兩站:連結、編輯鈕(名字不同),鉛筆不另外停一站、讀屏不唸,停在編輯鈕時也看得到鉛筆、整格外框是焦點藍;Enter 在編輯鈕上進編輯,Esc 取消後焦點回編輯鈕;
 *     L5 值不是網址:沒有連結、沒有鉛筆、不套 `label`,點了直接編輯;L6 空值照舊是提示字;L7 `editable={false}`:沒有鉛筆、沒有編輯鈕,連結照開;
 *     L8 值不是連結的欄位(對照)完全不變:沒有鉛筆、點了進編輯;L9 檢視與編輯同高,三種尺寸字的位置都跟純文字欄一樣;
 *     L10 就地編輯以外的三處(表格連結格、唯讀欄、停用欄)值不是網址時同樣照原字、沒有連結;對照:表格裡是網址的那一列照舊是連結、顯示 `label`
 *   紅: `--selftest` 逐一弄壞 InlineEdit 交出「進編輯」、`group/cell`、鎖定時不交、LinkInput 鋪滿 / 墊高 / 邊框 / 鉛筆不停 Tab / 不唸 / 無框 / 焦點藍框 / 不套 label,各自必須紅它負責的那幾條
 *   綠: 現行原始碼每一條都符合。量不到、弄壞沒套上 = 儀器失效(exit 2)
 * @font-independent: 只比同一頁兩欄文字的左緣是不是同一條線,兩欄同字型,換哪個字型答案都一樣
 *
 * 用法: node scripts/gates/browser/inline-edit-link-invariant.mjs [--selftest](不需要 storybook 建置,只需要 Chromium)
 */
import { InstrumentError, REPO_ROOT, bundleDsHarness, compileDsCss, mountHarness, mutantFor, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { closeBrowsersAtExit, launchBrowserOrSkip, settleAfterInteraction } from '../../lib/launch-browser.mjs'
import { PageException, freshPage, pageExceptionControl, productLine, watchPage } from '../../lib/page-exceptions.mjs'

const URL0 = 'https://meet.example.com/room/checkout-review'
const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { Field, FieldLabel, FieldGroup } from '@/design-system/components/Field/field'
import { DataTable } from '@/design-system/components/DataTable/data-table'
const tableRows = [{ id: 'text', link: 'report.pdf' }, { id: 'link', link: '${URL0}' }]
const tableColumns: any = [{ id: 'link', accessorKey: 'link', header: '會議連結', meta: { type: 'url', linkLabel: '加入會議', width: 240 } }]
function Row({ id, first, label, plain, size = 'sm', ...rest }: any) {
  const link = (v: string) => <LinkInput mode="view" size={size} value={v} label="加入會議" />
  const [value, set] = React.useState(first)
  return <Field orientation="horizontal" data-row={id}><FieldLabel>{label}</FieldLabel>
    <InlineEdit value={value} onCommit={set} label={label} size={size} placeholder="貼上連結" renderRead={plain ? undefined : link} {...rest} /></Field>
}
createRoot(document.getElementById('root')!).render(<div style={{ width: 440, padding: 24 }}><FieldGroup labelWidth={128}>
  <Row id="plain" first="3 樓會議室" label="地點" plain />
  <Row id="link" first="${URL0}" label="會議連結" />
  <Row id="text" first="report.pdf" label="附件網址" />
  <Row id="empty" first="" label="備用連結" />
  <Row id="plain-md" size="md" first="3 樓會議室" label="中尺寸地點" plain />
  <Row id="link-md" size="md" first="${URL0}" label="中尺寸連結" />
  <Row id="plain-lg" size="lg" first="3 樓會議室" label="大尺寸地點" plain />
  <Row id="link-lg" size="lg" first="${URL0}" label="大尺寸連結" />
  <Row id="locked" first="${URL0}" label="上次連結" editable={false} />
</FieldGroup>
  <div data-outside="readonly"><LinkInput mode="readonly" value="report.pdf" label="加入會議" aria-label="唯讀" /></div>
  <div data-outside="disabled"><LinkInput disabled value="report.pdf" label="加入會議" aria-label="停用" /></div>
  <div data-outside="table"><DataTable columns={tableColumns} data={tableRows} getRowId={(row: any) => row.id} aria-label="會議" /></div>
</div>)
`
const CELL = (id) => `[data-row="${id}"] [data-editing]`

/** 每一趟判過的每一條;途中以「沒量到」停下時,已經有的產品紅從這裡印 */
const judged = []
async function measure(browser, code, css, steps = measureCells) {
  const context = await browser.newContext({ viewport: { width: 900, height: 700 } })
  await context.route(/^https:/, (route) => route.fulfill({ contentType: 'text/html', body: 'ok' }))
  const page = await context.newPage()
  const { pageErrors } = await mountHarness(page, code, CELL('locked'))
  await page.addStyleTag({ content: css })
  return watchPage(page, pageErrors).judge(() => steps(page))
}
async function measureCells(page) {
  const out = [], context = page.context()
  judged.push(out)
  const ck = (group, name, ok, detail = '') => out.push({ group, name, ok: Boolean(ok), detail })
  const settle = async () => { if (!(await settleAfterInteraction(page, { capMs: 10_000 })).ok) throw new InstrumentError('版面等不到靜止') }
  const cell = (id) => page.locator(CELL(id))
  const box = (id) => cell(id).boundingBox()
  const pencil = (id) => cell(id).locator('[data-link-edit]')
  /** 鉛筆看得到嗎:沒出現時外層寬 0 + 透明(hover-reveal-collapsed) */
  const shown = (id) => cell(id).evaluate((el) => { const slot = el.querySelector('[data-link-edit-entry]'); return slot ? getComputedStyle(slot).opacity === '1' : null })
  /** 做一件事,有沒有開新分頁(開到哪) */
  const opened = async (act) => {
    const pages = context.pages().length
    await act(); await settle()
    const extra = context.pages()[pages]
    if (!extra) return null
    await extra.waitForLoadState(); const url = extra.url(); await extra.close()
    return url
  }
  const editing = (id) => page.locator(`[data-row="${id}"] [data-editing] input`).count()
  const focusName = () => page.evaluate(() => { const el = document.activeElement; return `${el?.tagName}:${el?.getAttribute('aria-label') ?? ''}` })
  const away = async () => { await page.mouse.move(5, 5); await settle() }

  await away()
  const at = await box('link'), plain = await box('plain')
  const hits = await cell('link').evaluate((el) => {
    const r = el.getBoundingClientRect(), n = { link: 0, pencil: 0, other: 0 }
    for (const y of [0.4, r.height / 4, r.height / 2, (r.height * 3) / 4, r.height - 0.4]) for (let i = 0; i <= 20; i++) {
      const t = document.elementFromPoint(r.left + 0.4 + ((r.width - 0.8) * i) / 20, r.top + y)
      if (t?.closest('a')) n.link++; else if (t?.closest('[data-link-edit]')) n.pencil++; else n.other++
    }
    return n
  })
  ck('L1', '平常整格都是連結', hits.other === 0 && hits.link > 0, JSON.stringify(hits))
  ck('L2', '平常沒有鉛筆', (await shown('link')) === false, String(await shown('link')))
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2); await settle()
  ck('L2', '滑過出現鉛筆', (await shown('link')) === true, String(await shown('link')))
  if (await pencil('link').count()) {
    const icon = await pencil('link').locator('svg').boundingBox(), button = await pencil('link').boundingBox()
    ck('L2', '鉛筆 24、圖示中心離右緣 21、垂直置中', button.width === 24 && Math.abs(at.x + at.width - icon.x - icon.width / 2 - 21) < 0.6 && Math.abs(button.y + button.height / 2 - at.y - at.height / 2) < 0.6, JSON.stringify({ button, icon, at }))
    const edge = await pencil('link').evaluate((el) => { const c = getComputedStyle(el); return { width: c.borderTopWidth, color: c.borderTopColor, shadow: c.boxShadow } })
    ck('L2', '鉛筆沒有框', edge.width === '0px' || edge.color === 'rgba(0, 0, 0, 0)', JSON.stringify(edge))
  } else ck('L2', '有鉛筆可量', false)
  for (const [name, x] of [['字上', 30], ['右側空白', at.width * 0.7]]) {
    const url = await opened(() => page.mouse.click(at.x + x, at.y + at.height / 2))
    ck('L3', `點${name}開連結、不進編輯`, url === URL0 && (await editing('link')) === 0, `${url}`)
    if (await editing('link')) { await page.keyboard.press('Escape'); await settle() }
  }
  for (const suffix of ['', '-md', '-lg']) {
    const [link, text] = await page.evaluate((ids) => ids.map((selector) => {
      const cell = document.querySelector(selector), walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT), range = document.createRange()
      range.selectNodeContents(walker.nextNode())
      const own = cell.getBoundingClientRect(), at = range.getBoundingClientRect()
      return { left: at.left - own.left, top: at.top - own.top, height: own.height }
    }), [CELL(`link${suffix}`), CELL(`plain${suffix}`)])
    ck('L9', `字的位置、格高跟同尺寸的純文字欄一樣(${suffix.slice(1) || 'sm'})`, ['left', 'top', 'height'].every((k) => Math.abs(link[k] - text[k]) < 0.6), JSON.stringify({ link, text }))
  }

  // 鍵盤
  await cell('plain').locator('button').focus(); await page.keyboard.press('Tab'); await settle()
  const first = await focusName()
  ck('L4', '第一站是連結', first.startsWith('A:加入會議'), first)
  ck('L2', '鍵盤停在連結上時出現鉛筆', (await away(), await shown('link')) === true)
  ck('L4', '連結上按 Enter 開連結', (await opened(() => page.keyboard.press('Enter'))) === URL0)
  await page.keyboard.press('Tab'); await settle()
  const second = await focusName()
  ck('L4', '第二站是編輯,名字分得出來', second === 'BUTTON:編輯 會議連結', second)
  ck('L4', '停在編輯鈕時也看得到鉛筆', (await shown('link')) === true, String(await shown('link')))
  const frame = await cell('link').evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {}))) // 框的顏色有轉場,停了再讀
    const probe = Object.assign(document.createElement('i'), { className: 'border border-primary' })
    document.body.append(probe)
    const seen = { now: getComputedStyle(el).borderTopColor, focus: getComputedStyle(probe).borderTopColor }
    probe.remove(); return seen
  })
  ck('L4', '停在編輯鈕時整格外框是焦點藍', frame.now === frame.focus, JSON.stringify(frame))
  const spoken = await cell('link').getByRole('button').count()
  ck('L4', '讀屏只有一顆編輯鈕,鉛筆不唸', spoken === 1, `${spoken} 顆`)
  await page.keyboard.press('Tab'); await settle()
  const third = await page.evaluate((s) => document.querySelector(s).contains(document.activeElement), CELL('link'))
  ck('L4', '沒有第三站', !third, await focusName())
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Enter'); await settle()
  ck('L4', '編輯上按 Enter 進編輯', (await editing('link')) === 1)
  ck('L9', '編輯中同高', (await box('link')).height === at.height)
  await page.keyboard.press('Escape'); await settle()
  ck('L4', 'Esc 取消、焦點回編輯鈕', (await editing('link')) === 0 && (await focusName()) === 'BUTTON:編輯 會議連結', await focusName())

  // 鉛筆
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2); await settle()
  if (await pencil('link').count()) {
    const url = await opened(async () => { const b = await pencil('link').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2) })
    const value = (await editing('link')) ? await page.locator(`${CELL('link')} input`).inputValue() : null
    ck('L3', '點鉛筆進編輯、不開連結', url === null && value === URL0, `${url} ${value}`)
    await page.keyboard.press('Escape'); await settle()
  }

  // 其他欄
  for (const [id, group, seen] of [['text', 'L5', 'report.pdf'], ['empty', 'L6', '貼上連結'], ['plain', 'L8', '3 樓會議室']]) {
    const b = await box(id), text = (await cell(id).innerText()).trim()
    ck(group, `${id}:照原字、沒有連結也沒有鉛筆`, text === seen && (await cell(id).locator('a, [data-link-edit]').count()) === 0, text)
    await page.mouse.click(b.x + 30, b.y + b.height / 2); await settle()
    ck(group, `${id}:點了直接編輯`, (await editing(id)) === 1)
    await page.keyboard.press('Escape'); await settle()
  }
  const lb = await box('locked')
  await page.mouse.move(lb.x + 30, lb.y + lb.height / 2); await settle()
  ck('L7', '鎖定的沒有鉛筆、沒有編輯鈕', (await cell('locked').locator('button').count()) === 0)
  ck('L7', '鎖定的連結照開', (await opened(() => page.mouse.click(lb.x + 30, lb.y + lb.height / 2))) === URL0)
  for (const id of ['readonly', 'disabled']) {
    const at = page.locator(`[data-outside="${id}"]`), text = (await at.innerText()).trim()
    ck('L10', `${id}:照原字、沒有連結`, text === 'report.pdf' && (await at.locator('a').count()) === 0, text)
  }
  const table = page.locator('[data-outside="table"]'), links = await table.locator('a').allInnerTexts(), tableText = await table.innerText()
  ck('L10', '表格連結格:不是網址照原字,是網址照舊顯示 label', tableText.includes('report.pdf') && links.length === 1 && links[0].trim() === '加入會議' && tableText.split('加入會議').length === 2, `${tableText} | ${links}`)
  return out
}

const IE = 'components/InlineEdit/inline-edit.tsx', LI = 'components/LinkInput/link-input.tsx'
const MUTANTS = [
  ['InlineEdit 不交出「進編輯」(修前)', IE, /onEdit=\{editable \? enterEdit : null\}/, 'onEdit={null}', ['L1', 'L2', 'L3']],
  ['InlineEdit 沒標 group/cell', IE, /group\/cell hover:bg-neutral-hover/, 'hover:bg-neutral-hover', ['L2']],
  ['鎖定時也交出「進編輯」', IE, /onEdit=\{editable \? enterEdit : null\}/, 'onEdit={enterEdit}', ['L7']],
  ['連結沒有墊高,被編輯鈕蓋住', LI, /'z-1 flex flex-1 min-w-0/, "'flex flex-1 min-w-0", ['L1', 'L3']],
  ['連結只鋪到這一層', LI, /'z-1 flex flex-1 min-w-0/, "'relative z-1 flex flex-1 min-w-0", ['L1']],
  ['沒蓋到透明框', LI, /renderLinkAnchor\(value, label, true, valueIcon\)\}<\/span>\n            \{\/\* 鍵盤/, 'renderLinkAnchor(value, label, false, valueIcon)}</span>\n            {/* 鍵盤', ['L1']],
  ['鉛筆自己也停一站', LI, /tabIndex=\{-1\}\n                data-link-edit=""/, 'data-link-edit=""', ['L4']],
  ['鉛筆讀屏也唸', LI, /aria-hidden\n                tabIndex=\{-1\}/, 'tabIndex={-1}', ['L4']],
  ['停在編輯鈕時沒有藍框', IE, / \[&:has\(button:focus-visible\)\]:border-primary',/, "',", ['L4']],
  ['鉛筆換成有框的鈕', LI, /variant="text"\n                size="xs"\n                iconOnly\n                startIcon=\{Pencil\}\n                aria-label=\{t\('link-input', 'editLink', '編輯連結'\)\} \/\/ i18n-allow: DS default inline-action label\(同一個鍵\)\n                aria-hidden/, `variant="tertiary"
                size="xs"
                iconOnly
                startIcon={Pencil}
                aria-label="編輯連結"
                aria-hidden`, ['L2']],
  ['鉛筆沒對齊欄位鉛筆', LI, /gap-2 -mr-1'/, "gap-2'", ['L2']],
  ['不是網址也套 label(修前)', LI, /if \(!isLinkable\(value\)\) return value\n/, 'if (!isLinkable(value)) return label || value\n', ['L5', 'L10']],
]

const browsers = []
let failed = 0
try {
  const css = await compileDsCss({ root: REPO_ROOT, extraSources: [HARNESS] })
  /** 每一趟各開一個瀏覽器(launch-browser 用單行程模式開:同一個瀏覽器關掉一頁再開下一頁會整個結束) */
  const run = async (mutate, steps) => {
    const code = await bundleDsHarness({ root: REPO_ROOT, harness: HARNESS, harnessName: 'inline-edit-link', mutate })
    mutate?.assertApplied?.()
    const browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
    browsers.push(browser)
    return measure(browser, code, css, steps)
  }
  if (!process.argv.includes('--selftest')) {
    const rows = await run()
    for (const r of rows) console.log(`${r.ok ? '✓' : '✗'} [${r.group}] ${r.name}${r.ok ? '' : ` | ${r.detail}`}`)
    const red = rows.filter((r) => !r.ok).length
    console.log(red ? `\n✗ ${red} / ${rows.length} 條未通過` : `\n✓ 就地編輯裡的連結:${rows.length} 條全部通過`)
    failed = red ? 1 : 0
  } else {
    const verdicts = (await Promise.all([0, 1, 2].map(async (lane) => {
      const done = []
      for (const [name, file, find, put, groups] of MUTANTS.filter((_, i) => i % 3 === lane)) {
        const rows = await run(mutantFor(REPO_ROOT, file, (src) => replaceOnce(src, find, put)))
        const red = new Set(rows.filter((r) => !r.ok).map((r) => r.group))
        const missing = groups.filter((g) => !red.has(g))
        done.push({ ok: missing.length === 0, line: `${missing.length ? '✗' : '✓'} ${name}:紅 ${[...red].join('、') || '(沒有)'}${missing.length ? `,該紅沒紅 ${missing.join('、')}` : ''}` })
      }
      return done
    }))).flat()
    // 頁面丟例外判產品紅、當掉與等不到判沒量到:走這支自己的那一趟驗
    verdicts.push(...(await pageExceptionControl({ go: (_, steps) => run(undefined, steps) })).map((line) => ({ ok: false, line: `✗ ${line}` })))
    for (const v of verdicts) console.log(v.line)
    const bad = verdicts.filter((v) => !v.ok).length
    console.log(bad ? `\n✗ ${bad} / ${verdicts.length} 種弄壞沒被抓到` : `\n✓ ${verdicts.length} 種弄壞全部被抓到`)
    failed = bad ? 1 : 0
  }
} catch (error) {
  console.error(error instanceof PageException ? productLine(error) : error instanceof InstrumentError ? `✗ INSTRUMENT-FAIL ${error.message}` : error)
  if (!process.argv.includes('--selftest')) for (const r of judged.flat().filter((x) => !x.ok)) console.error(`✗ [${r.group}] ${r.name} | ${r.detail}`)
  failed = error instanceof InstrumentError && !(error instanceof PageException) ? 2 : 1
} finally {
  process.exitCode = failed
  await closeBrowsersAtExit(browsers)
}
