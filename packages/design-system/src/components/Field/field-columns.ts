/**
 * @internal — 水平欄位組要不要合成「標籤欄 + 控件欄」兩欄(規則住 field-group.spec.md「標籤欄寬」;排法住 ./field.css「標籤欄」)。
 *
 * 反過來判:只列「不影響怎麼排」的寫法,組、每一列、組裡其他東西都只用了這些才合併;沒列到的一律當成自己排,整組照一般直欄。
 * 原因:合併是把直欄換成 grid,產品自己寫的寬、靠法、排法在 grid 裡意思不同。漏列一種只是那一組標籤不對齊,不會弄壞產品的版面。
 */
import * as React from 'react'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { flattenChildren } from '@/design-system/lib/flatten-children'

type OwnProps = { className?: string; style?: React.CSSProperties }

/** 外觀、內距、上下間隔、滿版:放在哪種直欄都一樣 */
const LOOK = 'hidden|relative|w-full|max-w-full|min-w-0|(?:bg|text|font|leading|border|rounded|shadow|ring|outline|opacity|transition|duration|ease|cursor|select)(?:-.+)?|p[xytrbse]?-.+|-?m[tby]-(?!auto).+'
const GAP = 'gap(?:-[xy])?-.+'
/** 自己裡面怎麼排(連同 GAP),不影響它在組裡的位置 */
const INSIDE = 'flex|inline-flex|grid|block|flex-(?:row|col|wrap)|grid-cols-.+|items-.+|justify-(?:start|end|center|between)|space-[xy]-.+|h-[\\d.]+|truncate|whitespace-.+'
/** 斷點與狀態前綴可以帶;[&>*]: 這種指到別人的不行 */
const only = (names: string[], bare = '') => new RegExp(`^(?:(?:[\\w-]+(?:/[\\w-]+)?:)*!?(?:${names.join('|')})!?${bare && `|${bare}`})$`)
const ROW = only([LOOK])
// 沒有副作用:只用單一欄位、沒用 FieldGroup 的產品,打包時這三條可以整段拿掉(名單用陣列傳:先組好字串再傳,打包工具就不敢刪)
const GROUP = /* @__PURE__ */ only([LOOK, GAP])
const SIZED_GROUP = /* @__PURE__ */ only([LOOK, GAP, '(?:max-)?w-(?!fit|min|max|auto).+'])
const ITEM = /* @__PURE__ */ only([LOOK, GAP, INSIDE], 'self-(?:start|center|end|stretch|baseline)')
const LOOK_STYLE = /^(?:color|background|border|outline|opacity|boxShadow|padding|cursor|transition|--)/

const plain = (allowed: RegExp, { className, style }: OwnProps) =>
  (typeof className === 'string' ? className.split(/\s+/) : []).every((name) => !name || allowed.test(name)) &&
  Object.entries(style ?? {}).every(([key, value]) => value == null || LOOK_STYLE.test(key) || (key === 'minWidth' && parseFloat(value) === 0))

/** 行內樣式裡會影響怎麼排的寫法 */
const OWN_LAYOUT_STYLE = /contents|(?:align|justify)-self:|grid-/

/** 子層的行內樣式寫了排法 → 補 `data-field-own-layout`(值 `style` = 這裡補的;空的 = React 掛的,不碰);不寫了就拿掉 */
const markInlineLayout = (group: Element) => {
  for (const child of group.children) {
    const own = OWN_LAYOUT_STYLE.test(child.getAttribute('style') ?? ''), marked = child.getAttribute('data-field-own-layout')
    if (own && marked === null) child.setAttribute('data-field-own-layout', 'style')
    else if (!own && marked === 'style') child.removeAttribute('data-field-own-layout')
  }
}

/**
 * 包在產品元件裡、用行內樣式寫排法的子層,React 的 props 看不到:掛上之後看真的 DOM 補記號。
 * 之後才多出來的、自己改了行內樣式的,在畫出來之前就重看。不寫成 css 的 `[style*=…]`,理由見 ./field.css「標籤欄」。
 */
export function useMarkInlineLayout(columns: string | undefined, ref: React.Ref<HTMLDivElement>) {
  const group = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const el = group.current
    if (!el || columns === undefined) return undefined
    const mark = () => {
      observer.observe(el, { childList: true })
      for (const child of el.children) observer.observe(child, { attributes: true, attributeFilter: ['style'] })
      markInlineLayout(el)
    }
    const observer = new MutationObserver(mark)
    mark()
    return () => observer.disconnect()
  }, [columns])
  return useComposedRefs<HTMLDivElement>(group, ref)
}

// 寫成函式:沒用 FieldGroup 的產品,打包時整段拿得掉。記號重複寫是為了蓋過 ./field.css「標籤欄」那條(同一層,優先度不能比它低)
const firstPaintCss = () => {
  const own = '[data-field-columns]'.repeat(5) + ':has(>:is([style*="contents"],[style*="align-self:"],[style*="justify-self:"],[style*="grid-"]))'
  return `@layer base{${own}{display:flex;--group-columns:initial;--group-control:initial}${own}>[data-field-group]{grid-template-columns:var(--group-label-column,auto) minmax(0,1fr)}}`
}
const never = () => () => {}
/**
 * 伺服器先畫好的那一格還沒有記號:這段樣式跟著 HTML 送出去,照行內樣式判,接手前後畫面相同。
 * 接手時用 insertion effect(同一次提交裡最早的一步)先補記號、再關掉自己:欄位接著寫行內樣式時,頁面上已經沒有認它的 `:has()`。只在瀏覽器畫的從頭到尾沒有這段。
 * `hidden`:產品把組裡每個東西都改成 `display: flex` 時,樣式的原始碼不會顯示在頁面上。不寫行內 `display: none` —— 嚴格的 CSP 會擋掉它,也蓋不過產品的 `!important`。
 */
function FirstPaintStyle() {
  const server = React.useSyncExternalStore(never, () => false, () => true), id = React.useId()
  React.useInsertionEffect(() => {
    const own = document.getElementById(id) as HTMLStyleElement | null // 這時 ref 還沒接上
    if (!own) return
    markInlineLayout(own.parentElement!)
    own.media = 'not all'
  }, [id])
  return server ? React.createElement('style', { id, hidden: true, dangerouslySetInnerHTML: { __html: firstPaintCss() } }) : null
}
/** 組裡有 props 看不到樣式的東西(不是原生標籤,也不是 `known` 那幾個元件)時,插進 `FirstPaintStyle`。插在第二個:產品寫的 `first:`、`last:` 照樣認得到頭尾 */
export function withFirstPaint(children: React.ReactNode, columns: string | undefined, known: unknown[]): React.ReactNode {
  const list = React.Children.toArray(children)
  if (columns !== undefined && flattenChildren(children).some((child) => React.isValidElement(child) && typeof child.type !== 'string' && !known.includes(child.type)))
    list.splice(1, 0, React.createElement(FirstPaintStyle, { key: 'first-paint' }))
  return list
}

/** 這一列沒有自己寫排法與寬 */
export const isPlainRow = (own: OwnProps) => plain(ROW, own)

/** 組掛的 data-field-columns:'' = 可以合併,也可以接外層組的欄線;'sized' = 可以合併,但自己有寬,不接外層;undefined = 照一般直欄 */
export function groupColumns(own: OwnProps, children: React.ReactNode): '' | 'sized' | undefined {
  if (!plain(SIZED_GROUP, own) || !flattenChildren(children).every((child) => !React.isValidElement<OwnProps>(child) || plain(ITEM, child.props))) return undefined
  return plain(GROUP, own) ? '' : 'sized'
}
