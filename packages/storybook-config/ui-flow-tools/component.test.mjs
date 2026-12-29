import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

const source = new URL('../addons/ds-devmode/utils/component.ts', import.meta.url)
const { addComponentSource, componentNames, componentOf, componentsFailed, componentsReady, iconNames, identify, loadComponents } = existsSync(source)
  ? await import(
      'data:text/javascript;base64,' +
        Buffer.from(
          // 預設來源是安裝的套件，這裡由 installed 與 drawn 代替。
          stripTypeScriptTypes(readFileSync(source, 'utf8'))
            .replace("import('@qijenchen/design-system')", 'globalThis.installed()')
            .replace("import('lucide-react')", 'globalThis.drawn()'),
        ).toString('base64')
    )
  : await import('../dist/addons/ds-devmode/utils/component.js')

// 正式建置會把函式改成單一字母。名稱只能來自匯出鍵，不能來自函式本身。
const a = () => {}
const forward = { $$typeof: Symbol.for('react.forward_ref'), render: a }
const [Field, Dialog, DialogTrigger, DataTable, Pagination] = Array.from({ length: 5 }, () => () => {})
// 行事曆的格線在裡面一層，由沒有匯出的內部元件畫，行事曆自己列出來。
const MonthGrid = () => {}
const Calendar = { $$typeof: Symbol.for('react.forward_ref'), render: a, [Symbol.for('@qijenchen/design-system/parts')]: [MonthGrid] }
const exports = { Button: forward, Field, Dialog, DialogTrigger, SheetTrigger: DialogTrigger, DataTable, Pagination, Calendar }
const Product = () => {}
// 設計系統的 Storybook 同時有原始碼和安裝的套件兩份元件。
const InstalledButton = () => {}
// 選單列與空狀態用的是少了在線點的另一份頭像，由同一個函式做出來，沒有匯出。
const makeAvatar = (dot) => ({ $$typeof: Symbol.for('react.memo'), type: { $$typeof: Symbol.for('react.forward_ref'), displayName: 'Avatar', render: () => dot } })
const PlainAvatar = makeAvatar(false)
const makePortal = () => Object.assign(() => {}, { displayName: 'OverlayPortal' })
globalThis.installed = async () => ({ Button: InstalledButton, Avatar: makeAvatar(true), DialogPortal: makePortal(), SheetPortal: makePortal() })
// 圖示套件把同一個圖示用好幾個名稱匯出。displayName 是現行的那一個。
const drawing = (displayName) => ({ $$typeof: Symbol.for('react.forward_ref'), render: a, displayName })
const [Svg, Funnel, Plus, Notice] = [undefined, 'Funnel', 'Plus', 'CircleExclamationPoint'].map(drawing)
const drawn = {
  Filter: Funnel, FilterIcon: Funnel, Funnel, FunnelIcon: Funnel, LucideFilter: Funnel, LucideFunnel: Funnel,
  LucidePlus: Plus, Plus, PlusIcon: Plus,
  AlertCircle: Notice, CircleAlert: Notice, CircleExclamationPoint: Notice, LucideAlertCircle: Notice,
  Icon: Svg, createLucideIcon: () => {},
}
globalThis.drawn = async () => drawn
addComponentSource(async () => ({
  ...exports,
  buttonVariants: () => {},
  AGENT_WIDTH: 320,
  FieldContext: { $$typeof: Symbol.for('react.context') },
}))
await loadComponents()

const element = (type, props = {}, key = null) => ({ $$typeof: Symbol.for('react.transitional.element'), type, props, key })
/** 由外到內的一條 React 樹。字串是原生標籤，回傳各標籤的 DOM 替身。 */
function tree(...items) {
  const hosts = {}
  let parent = null
  for (const item of items) {
    const { type, props, key } = item.$$typeof && 'props' in item ? item : element(item)
    const host = typeof type === 'string'
    parent = { tag: host ? 5 : 0, type, elementType: type, memoizedProps: props, key, return: parent, alternate: null }
    if (host) hosts[type] = { __reactFiber$x1: parent, getAttribute: () => null, contains: () => true, closest: (name) => (name === type ? {} : null) }
  }
  return hosts
}

test('只收公開匯出的元件，同一實作的兩個名稱並列', () => {
  const names = componentNames({ ...exports, useField: () => {}, MAX: a, FieldContext: { $$typeof: Symbol.for('react.context') } })
  assert.deepEqual([...names.values()], ['Button', 'Field', 'Dialog', 'DialogTrigger / SheetTrigger', 'DataTable', 'Pagination', 'Calendar'])
})

test('根元素顯示元件本身，內部元素顯示所屬元件，元件外的原生標籤不標', () => {
  const { main, button, span } = tree('main', forward, 'button', 'span')
  assert.deepEqual(identify(button), { component: 'Button' })
  assert.deepEqual(identify(span), { within: 'Button' })
  assert.deepEqual(identify(main), {})
})

test('產品包裝過的元件顯示公開名稱，產品自己的元件不標', () => {
  const { button } = tree(Product, forward, 'button')
  assert.deepEqual(identify(button), { component: 'Button' })
  assert.deepEqual(identify(tree(Product, 'section').section), {})
})

test('傳進容器的內容屬於使用的人，不算容器內部', () => {
  const mine = element('p')
  const card = element(Product)
  const nested = tree(element(Dialog, { children: [element('h2'), [mine]] }), 'div', mine)
  assert.deepEqual(identify(nested.p), {})
  assert.deepEqual(identify(nested.div), { component: 'Dialog' })
  assert.deepEqual(identify(tree(element(Dialog, { children: card }), 'div', card, 'section').section), {})
  const Cell = () => {}
  const table = element(DataTable, { columns: [{ id: 'name', cell: Cell }] })
  assert.deepEqual(identify(tree(table, 'td', Cell, 'span').span), {})
  assert.deepEqual(identify(tree(table, 'td', Cell, 'span').td), { component: 'DataTable' })
})

test('複合元件以直接描述這個元素的公開元件為準', () => {
  const inner = element(forward)
  // 分頁自己畫的按鈕是 Button，不是 Pagination。
  const { nav, button } = tree(Pagination, 'nav', forward, 'button')
  assert.deepEqual([identify(nav), identify(button)], [{ component: 'Pagination' }, { component: 'Button' }])
  // 觸發器把屬性併到使用者的 Button，複製後的元素類型不變。
  const trigger = element(DialogTrigger, { asChild: true, children: inner })
  assert.deepEqual(identify(tree(trigger, element(forward, { onClick: a }), 'button').button), { component: 'Button' })
  // Button 換成使用者的連結仍是 Button。
  const link = element('a', { href: '#' })
  assert.deepEqual(identify(tree(element(forward, { asChild: true, children: link }), link).a), { component: 'Button' })
})

test('元件用觸發器包住自己寫的標籤時，標在寫它的元件，不標成觸發器', () => {
  // 輸入框自己替 <input> 加提示。觸發器只加事件和識別碼，不改樣子。
  const field = element('input', { className: 'field', style: { width: 80 }, value: '甲' })
  const inner = element(DialogTrigger, { asChild: true, children: field })
  const copy = (props) => element('input', { ...field.props, style: { width: 80 }, onFocus: a, 'aria-describedby': 'tip', ...props })
  assert.deepEqual(identify(tree(Field, 'div', inner, copy()).input), { within: 'Field' })
  // 外框本身就是被包住的標籤時，標元件本身。
  assert.deepEqual(identify(tree(Field, inner, copy()).input), { component: 'Field' })
  // 產品自己寫的仍標觸發器，放進別的元件裡也一樣。
  assert.deepEqual(identify(tree(Product, 'div', inner, copy()).input), { component: 'DialogTrigger / SheetTrigger' })
  assert.deepEqual(identify(tree(element(Dialog, { children: inner }), 'div', inner, copy()).input), { component: 'DialogTrigger / SheetTrigger' })
  // 改過值、畫面還留著上一次的內容時，答案不變。
  const { input } = tree(Field, 'div', inner, copy())
  const now = element('input', { ...field.props, value: '乙' })
  const fiber = input.__reactFiber$x1.return
  fiber.alternate = { ...fiber, memoizedProps: { asChild: true, children: field } }
  fiber.memoizedProps = { asChild: true, children: now }
  assert.deepEqual(identify(input), { within: 'Field' })
})

test('傳進來的內容用了同一種觸發器時，元件自己包的那一個仍標元件', () => {
  // 輸入框尾端放一顆有提示的按鈕，輸入框自己也用提示包住 <input>。
  const theirs = element(DialogTrigger, { asChild: true, children: element(forward) })
  const field = element('input', { value: '100%' })
  const inner = element(DialogTrigger, { asChild: true, children: field })
  const input = element(Field, { endSlot: theirs })
  assert.deepEqual(identify(tree(input, 'div', inner, element('input', { ...field.props, onFocus: a })).input), { within: 'Field' })
  // 容器複製傳進來的那一個、改了其他屬性時，仍屬於使用的人。
  const card = element(Product, { size: 'sm', children: '說明' })
  const copy = element(Product, { size: 'lg', children: '說明' })
  assert.deepEqual(identify(tree(element(Dialog, { children: card }), 'div', copy, 'section').section), {})
})

test('按鈕接手產品的連結元件、把內容包一層時，連結自己畫的標籤仍不標', () => {
  // Product 是產品的連結，除了傳進去的字，自己還多畫一個 <span>。
  const own = (children, wrapped) => {
    const link = element(Product, { href: '#', children })
    const button = element(forward, { asChild: true, children: link })
    return identify(tree(button, element(Product, { ...link.props, className: 'x', children: wrapped }), 'a', 'span').span)
  }
  const wrap = (children) => [element('svg'), element('span', { children })]
  const parts = ['查看', element('b')]
  assert.deepEqual(own('查看訂單', wrap('查看訂單')), {})
  assert.deepEqual(own(parts, wrap(parts)), {})
  // React 把清單拆開重排過，或連結本來就沒有內容時也一樣。
  assert.deepEqual(own(parts, wrap([...parts])), {})
  assert.deepEqual(own(undefined, wrap(undefined)), {})
})

test('按鈕接手連結時仍標按鈕，寫在別的元件裡或再包一層觸發器也一樣', () => {
  const link = element('a', { href: '#', className: 'mine' })
  const button = element(forward, { asChild: true, children: link })
  const styled = element('a', { ...link.props, className: 'button mine' })
  assert.deepEqual(identify(tree(Field, 'div', button, styled).a), { component: 'Button' })
  const trigger = element(DialogTrigger, { asChild: true, children: link })
  const around = element(forward, { asChild: true, children: trigger })
  assert.deepEqual(identify(tree(Field, 'div', around, element(DialogTrigger, { ...trigger.props, className: 'button' }), styled).a), { component: 'Button' })
  // 只用 style 給樣子的元件也算。
  assert.deepEqual(identify(tree(Field, 'div', button, element('a', { ...link.props, style: { color: 'red' } })).a), { component: 'Button' })
})

test('使用者傳入的圖示依點選到的控制項說明位置', () => {
  const Icon = () => {}
  const { button, svg } = tree(element(forward, { startIcon: Icon }), 'button', Icon, 'svg')
  assert.deepEqual(identify(svg), {})
  assert.deepEqual(componentOf(svg, button), { within: 'Button' })
  assert.deepEqual(componentOf(button, button), { component: 'Button' })
  // 使用者自己寫的文字不標；使用者自己的按鈕被觸發器接手時，裡面的圖示也不標。
  const own = tree(element(forward, { children: element('span') }), 'button', element('span'))
  assert.deepEqual(componentOf(own.span, own.button), {})
  const mine = element('button', { children: element('svg') })
  const adopted = tree(element(DialogTrigger, { asChild: true, children: mine }), mine, mine.props.children)
  assert.deepEqual(componentOf(adopted.button, adopted.button), { component: 'DialogTrigger / SheetTrigger' })
  assert.deepEqual(componentOf(adopted.svg, adopted.button), {})
})

test('圖示再轉交給另一個元件時，說明在實際畫它的那個元件裡；格子裡的圖示仍不標', () => {
  // Empty 收到圖示後交給 Avatar，Avatar 的圓形又在自己的裡面一層，所以點選到的外框是內部元素。
  const icon = { name: 'Funnel', was: ['Filter'], from: 'lucide-react' }
  const { main, svg } = tree(element(Field, { icon: Funnel }), 'section', element(Pagination, { icon: Funnel }), 'div', 'main', Funnel, 'svg')
  assert.deepEqual(identify(main), { within: 'Pagination' })
  assert.deepEqual(componentOf(svg, main), { icon, within: 'Pagination' })
  const table = tree(element(DataTable, { icon: Funnel }), element('div', { role: 'table' }), element('p', { role: 'row' }), element('li', { role: 'cell' }), Funnel, 'svg')
  assert.deepEqual(identify(table.li), { within: 'DataTable' })
  assert.deepEqual(componentOf(table.svg, { ...table.li, getAttribute: () => 'cell' }), { icon })
})

test('空狀態與選單列用的精簡版頭像，照樣標成 Avatar', () => {
  const { main, svg } = tree(element(Field, { icon: Funnel }), 'section', element(PlainAvatar, { icon: Funnel }), 'div', 'main', Funnel, 'svg')
  assert.deepEqual(identify(main), { within: 'Avatar' })
  assert.deepEqual(componentOf(svg, main).within, 'Avatar')
  // 名稱與程式都一樣才算同一個。產品自己的 Avatar 同名，另一個元件恰好同一段程式，都不標成 Avatar。
  // 兩個公開元件名稱與程式都一樣時，沒匯出的那一份分不出是誰，也不標。
  const { type } = PlainAvatar
  for (const other of [{ ...type, render: a }, { ...type, displayName: 'Logo' }, { ...type, displayName: undefined }, makePortal()]) {
    assert.deepEqual(identify(tree(element(other), 'main').main), {})
  }
})

test('圖示顯示套件現行的名稱，舊名一起列', () => {
  const { button, svg, path } = tree(element(forward, { startIcon: Funnel }), 'button', Funnel, Svg, 'svg', 'path')
  const icon = { name: 'Funnel', was: ['Filter'], from: 'lucide-react' }
  assert.deepEqual(componentOf(svg, button), { icon, within: 'Button' })
  // 沒有放在元件裡的圖示也有名稱。圖示裡的線條與外面的按鈕不是圖示。
  assert.deepEqual(componentOf(svg, svg), { icon })
  assert.deepEqual(componentOf(path, path), {})
  assert.deepEqual(componentOf(button, button), { component: 'Button' })
  // 每個圖示另有 LucideX 與 XIcon 兩種寫法，不算舊名。沒有舊名就不列。
  const names = iconNames(drawn, 'lucide-react')
  assert.deepEqual([...names.values()].map(({ name, was }) => [name, was]), [
    ['Funnel', ['Filter']],
    ['Plus', undefined],
    ['CircleExclamationPoint', ['AlertCircle', 'CircleAlert']],
  ])
})

test('套件匯出表裡沒有的圖示不標，就算用同一支工具畫', () => {
  // 設計系統和產品自己的圖示一樣有套件的 class 與 displayName，也經過同一個 Svg。
  const mine = drawing('CircleCheckSolid')
  const svg = (...items) => tree(...items, 'svg').svg
  assert.deepEqual(componentOf(svg(mine, Svg), svg(mine, Svg)), {})
  assert.deepEqual(componentOf(svg(Product), svg(Product)), {})
  // 跟現行圖示同名也不算。
  const copy = svg(drawing('Funnel'), Svg)
  assert.deepEqual(componentOf(copy, copy), {})
  // 套件的圖示裡再放一張自己的圖，那一張不是套件的。
  const nested = tree(Funnel, Svg, 'svg', Product, 'image').image
  assert.deepEqual(componentOf(nested, nested), {})
})

test('安裝的圖示套件每個圖示都有現行名稱，而且真的匯出', async () => {
  const lucide = await import('lucide-react')
  const all = new Set(Object.values(lucide).filter((value) => value?.$$typeof === Symbol.for('react.forward_ref')))
  all.delete(lucide.Icon)
  const names = iconNames(lucide, 'lucide-react')
  assert.ok(all.size > 1000)
  assert.equal(names.size, all.size)
  for (const [icon, { name, was = [] }] of names) for (const one of [name, ...was]) assert.equal(lucide[one], icon, one)
})

test('原始碼和安裝的套件都認得出', () => {
  assert.deepEqual(identify(tree(forward, 'button').button), { component: 'Button' })
  assert.deepEqual(identify(tree(InstalledButton, 'button').button), { component: 'Button' })
})

test('容器改過鍵值或拆開清單後，內容仍屬於使用的人', () => {
  const mine = element('p', { children: '內容' })
  const Item = () => {}
  const slides = element(Dialog, { children: [element(Item, { children: mine })] })
  assert.deepEqual(identify(tree(slides, 'div', element(Item, { children: mine, index: 0 }, '.0'), 'section', mine).p), {})
})

test('觸發器複製使用者的原生標籤後，標籤裡的內容不算觸發器內部', () => {
  const icon = element('svg')
  const link = element('a', { href: '#', children: icon })
  const trigger = element(DialogTrigger, { asChild: true, children: link })
  const copy = element('a', { ...link.props, onClick: a, className: 'x' })
  const { a: host, svg } = tree(trigger, copy, icon)
  assert.deepEqual(identify(host), { component: 'DialogTrigger / SheetTrigger' })
  assert.deepEqual(identify(svg), {})
})

// 分不清是元件還是使用的人畫的，跟不是元件的一樣不標：少一個名稱，好過寫錯。
test('元件收到會產生內容的函式時，最外層照標，裡面不猜', () => {
  const table = element(DataTable, { columns: [{ id: 'name', cell: (row) => row.name }] })
  const { div, span } = tree(table, 'div', () => {}, 'span')
  assert.deepEqual([identify(div), identify(span)], [{ component: 'DataTable' }, {}])
  // 事件處理和設定函式不產生內容。
  const plain = element(DataTable, { columns: [], onSelect: a, setOpen: a })
  assert.deepEqual(identify(tree(plain, 'div', 'span').span), { within: 'DataTable' })
})

test('表格的列、表頭格和儲存格是表格自己的，照標；格子裡的內容不猜', () => {
  const role = (tag, name) => element(tag, name ? { role: name } : {})
  const table = element(DataTable, { columns: [{ id: 'name', cell: () => {} }] })
  const cell = [role('ul', 'row'), role('li', 'cell')]
  const inside = { within: 'DataTable' }
  const real = tree(table, role('section', 'table'), 'div', role('header', 'rowgroup'), role('p', 'none'), ...cell, 'span')
  assert.deepEqual(['section', 'header', 'ul', 'li'].map((tag) => identify(real[tag])), [{ component: 'DataTable' }, inside, inside, inside])
  // 沒有角色的外框和格子裡的內容，看不出是誰畫的。
  assert.deepEqual(['div', 'p', 'span'].map((tag) => identify(real[tag])), [{}, {}, {}])
  // 函式畫出另一張表，或格子直接放在格子裡：都不是這張表的。
  const other = tree(table, role('section', 'table'), ...cell, role('nav', 'table'), role('ol', 'row'), role('dd', 'cell'))
  assert.deepEqual(['nav', 'ol', 'dd'].map((tag) => identify(other[tag])), [{}, {}, {}])
  assert.deepEqual(identify(tree(table, role('section', 'table'), ...cell, role('b', 'cell')).b), {})
  // 最外層不是表格時，裡面的表格可能是函式畫的。
  assert.deepEqual(identify(tree(table, 'section', role('nav', 'table'), ...cell).li), {})
  assert.deepEqual(identify(tree(table, role('section', 'group'), ...cell).li), {})
  // 格子自己借給提示當觸發點時，仍是這張表的格子。
  const own = element(DialogTrigger, { asChild: true, children: cell[1] })
  assert.deepEqual(identify(tree(table, role('section', 'grid'), cell[0], own, element('li', { ...cell[1].props, onFocus: a })).li), inside)
})

test('格線在裡面一層時，由元件列出的內部元件認出，照標；產品畫的表格仍不猜', () => {
  const role = (tag, name) => element(tag, { role: name })
  const calendar = element(Calendar, { renderEventTile: () => {}, shouldOpenDetail: () => true })
  const grid = [MonthGrid, role('section', 'grid')]
  const cell = [role('ul', 'row'), 'div', role('li', 'gridcell')]
  const inside = { within: 'Calendar' }
  const real = tree(calendar, 'main', ...grid, ...cell, 'span')
  assert.deepEqual(['main', 'section', 'ul', 'li'].map((tag) => identify(real[tag])), [{ component: 'Calendar' }, inside, inside, inside])
  // 沒有角色的外框與格子裡的事件，可能是函式畫的。
  assert.deepEqual(['div', 'span'].map((tag) => identify(real[tag])), [{}, {}])
  // 函式畫的表格放在格線外或格子裡，都不是這張格線的。
  const table = [role('nav', 'table'), role('ol', 'row'), role('dd', 'cell')]
  for (const around of [[calendar, 'main'], [calendar, 'main', ...grid, ...cell]])
    assert.deepEqual(['nav', 'ol', 'dd'].map((tag) => identify(tree(...around, Product, ...table)[tag])), [{}, {}, {}])
  // 格子裡用到的公開元件照標自己。
  assert.deepEqual(identify(tree(calendar, 'main', ...grid, ...cell, forward, 'button').button), { component: 'Button' })
})

test('分不出觸發器是誰寫的時，跟旁邊的內部元素一樣不標', () => {
  const piece = element('div', { title: '產品會議' })
  const trigger = element(DialogTrigger, { asChild: true, children: piece })
  const copy = element('div', { ...piece.props, onFocus: a })
  // 表格收到會產生內容的函式：觸發器可能是表格自己寫的，也可能是函式回傳的。
  const table = element(DataTable, { actions: () => {} })
  assert.deepEqual(identify(tree(table, 'section', trigger, copy).div), {})
  // 中間隔著明確由別人放進去的容器時也一樣。
  const panel = element(Dialog, { children: trigger })
  assert.deepEqual(identify(tree(table, 'section', panel, 'p', trigger, copy).div), {})
  // 確定是使用的人傳進來的，照舊標觸發器。
  const given = element(DataTable, { actions: () => {}, children: trigger })
  assert.deepEqual(identify(tree(given, 'section', trigger, copy).div), { component: 'DialogTrigger / SheetTrigger' })
  // 認得出真正的元件時照標。
  const own = element(DialogTrigger, { asChild: true, children: element(forward) })
  assert.deepEqual(identify(tree(table, 'section', own, element(forward, { onClick: a }), 'button').button), { component: 'Button' })
  // 沒有觸發器的內部元素照舊不猜。
  assert.deepEqual(identify(tree(table, 'section', 'span').span), {})
})

test('資料再多、層數再深，最外層的元件照標', () => {
  const rows = Array.from({ length: 2500 }, (_, id) => Object.fromEntries(Array.from({ length: 8 }, (_, k) => ['c' + k, id * k + ' 筆'])))
  const table = element(DataTable, { data: rows, columns: [{ id: 'name' }] })
  assert.deepEqual(identify(tree(table, 'div').div), { component: 'DataTable' })
  // 文字和數字放不了元件，不佔讀取上限，內部也照樣分得出來。
  assert.deepEqual(identify(tree(table, 'div', 'span').span), { within: 'DataTable' })
  assert.deepEqual(identify(tree(element(Dialog, { children: table }), 'section', table, 'div').section), { component: 'Dialog' })

  const branch = (depth) => ({ id: 'n' + depth, label: '分類', children: depth ? [branch(depth - 1)] : [] })
  const menu = element(Field, { items: [branch(8)] })
  assert.deepEqual(identify(tree(menu, 'nav', 'span').nav), { component: 'Field' })
  assert.deepEqual(identify(tree(menu, 'nav', 'span').span), { within: 'Field' })
  // 藏在深處的內容仍屬於使用的人。資料互相引用時不會讀不完。
  const mine = element('b')
  const deep = { children: [{ children: [{ children: [{ children: [{ label: mine }] }] }] }] }
  deep.children[0].parent = deep
  assert.deepEqual(identify(tree(element(Field, { items: [deep] }), 'nav', mine).b), {})
})

test('資料多到讀不完時，只有內部不猜，直接包住的內容仍不誤標', () => {
  const rows = Array.from({ length: 30000 }, (_, id) => ({ id }))
  const mine = element('p')
  const table = element(DataTable, { data: rows, children: mine })
  assert.deepEqual(identify(tree(table, 'div', 'span').div), { component: 'DataTable' })
  assert.deepEqual(identify(tree(table, 'div', 'span').span), {})
  assert.deepEqual(identify(tree(table, mine).p), {})
})

test('不是 React 畫的元素不標；名稱讀取失敗時說得出來，之後可重試', async () => {
  assert.deepEqual(identify({}), {})
  assert.deepEqual([componentsReady(), componentsFailed()], [true, false])
  let offline = true
  addComponentSource(async () => {
    if (offline) throw Error('offline')
    return {}
  })
  await loadComponents()
  assert.deepEqual([componentsReady(), componentsFailed()], [false, true])
  assert.deepEqual(identify(tree(forward, 'button').button), { component: 'Button' })
  offline = false
  await loadComponents()
  assert.deepEqual([componentsReady(), componentsFailed()], [true, false])
})
