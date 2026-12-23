#!/usr/bin/env node
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#負向鐵律 「這是本家族**唯一的單向門** —— 一旦哪天有人把面板包進 `DismissableLayer`(或任何自帶 dismiss 的 Radix primitive:`Popover.Content` / `DropdownMenu.Content` / `Dialog.Content` / `HoverCard.Content`),上表會同時失效,而且**是靜默失效**」
// ═══════════════════════════════════════════════════════════════════════════
// AgentPanel × DismissableLayer 負向鐵律
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`components/AgentPanel/agent-panel.spec.md`「Esc 與關閉語意」的負向鐵律段。
//
// 為什麼值得一支閘:這是本家族唯一的**單向門**,而且是**靜默**失效。
// 一旦面板殼被包進 Radix 的 DismissableLayer(或任何自帶 dismiss 的 Radix primitive),
//   - `dismissable-layer.tsx:59-61` 只把 Esc 送給疊最上層 → **並排**的面板會在剛好是最上層時被 Esc 關掉,
//     與 spec「並排時 Esc 不關面板」直接相反;浮層時的「焦點所在區、先關內層」也被「只看最上層」取代
//     (2026-10-14 起浮層時 Esc 會關面板,但判定仍只住 lib/overlay-escape.ts `useEscapeRegion`,不進 Radix 的疊);
//   - 同時吃到 `disableOutsidePointerEvents`(外點關閉)與焦點 trap,
//     面板從常駐 app UI 變成暫時性浮層。
// 兩者都不會有任何錯誤訊息,只會「有一天它自己關掉了」。
//
// 掃描對象只限**面板殼自己**(讀語法樹):裝著面板內容的每一層,加上元件 return 的最外層(判準見 `dismissingShells`)。
// 2026-12-23 前是逐行找 return 之後的第一個標籤;浮層遮罩加在面板前面之後,它一直只看到遮罩,真的面板殼換成什麼都綠。
// 認不出面板殼(元件改名、不再收 {children})也算紅,不當成沒問題。
// 面板**內部**開浮層是合法的 —— spec 第一列就是「關那個最內層的浮層」,
// 所以 DropdownMenu / Popover / Tooltip 出現在檔案裡不算違規,
// 違規的是把它們套在**面板殼**上;跟面板並列的對話框也不算。

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

// 路徑含中文 → 必須 fileURLToPath,`.pathname` 會留下百分號編碼
const DIR = fileURLToPath(new URL('../../../packages/design-system/src/components/AgentPanel', import.meta.url))

/** 自帶 dismiss 行為的 Radix content primitive(套在根節點上就會改變面板語意) */
const DISMISSING = [
  'DismissableLayer',
  'PopoverPrimitive.Content', 'DropdownMenuPrimitive.Content',
  'DialogPrimitive.Content', 'HoverCardPrimitive.Content',
  'PopoverContent', 'DropdownMenuContent', 'DialogContent', 'SheetContent',
]

/** 面板殼的元件名 */
const SHELL_COMPONENTS = ['AgentPanel', 'AgentPanelRoot']

const isDeclaration = (node) => ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node)
const isComponentBody = (node) => ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)
const walk = (node, fn) => { fn(node); ts.forEachChild(node, (child) => walk(child, fn)) }
const some = (node, test) => test(node) || (ts.forEachChild(node, (child) => some(child, test) || undefined) ?? false)

/**
 * 面板殼用了哪些自帶 dismiss 的元件。算殼的有兩種:
 *   1) 裡面裝著面板自己的內容:`{children}`、`{props.children}`、`{...props}`,或先把這些存進去的變數 / 小函式
 *   2) 元件 return 的最外層就是它(內容改由 context 帶進來時,1 看不到)
 * `known` = 有沒有找到面板的內容;找不到就是認不出殼。
 */
function dismissingShells(sourceFile, root) {
  let component
  walk(root, (node) => { component ??= isComponentBody(node) ? node : undefined })
  const own = new Set((component?.parameters ?? []).flatMap(({ name }) => ts.isIdentifier(name) ? [name.text] : name.elements.filter((e) => e.dotDotDotToken).map((e) => e.name.getText(sourceFile))))
  const stored = new Set()
  const isContent = (node) => {
    if (ts.isIdentifier(node) && stored.has(node.text)) return true
    if (ts.isJsxSpreadAttribute(node)) return own.has(node.expression.getText(sourceFile))
    return ts.isJsxExpression(node) && /^(?:\w+\.)?children$/.test(node.expression?.getText(sourceFile) ?? '')
  }
  for (let before = -1; before !== stored.size;) {
    before = stored.size
    walk(root, (node) => { if (node !== root && isDeclaration(node) && some(node, isContent)) stored.add(node.name.getText(sourceFile)) })
  }
  const returned = (node) => {
    const up = ts.findAncestor(node.parent, (p) => !(ts.isParenthesizedExpression(p) || ts.isConditionalExpression(p) || ts.isBinaryExpression(p)))
    return up === component || (ts.isReturnStatement(up) && ts.findAncestor(up, isComponentBody) === component)
  }
  const shells = []
  walk(root, (node) => {
    const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null
    const tag = opening?.tagName.getText(sourceFile)
    if (!tag || !DISMISSING.some((d) => tag === d || tag.endsWith('.' + d)) || !(some(node, isContent) || returned(node))) return
    shells.push({ tag, line: sourceFile.getLineAndCharacterOfPosition(opening.getStart(sourceFile)).line + 1 })
  })
  return { known: some(root, isContent), shells }
}

export function scanAgentPanelShell(files) {
  const violations = []
  let known = false
  for (const { path, src } of files) {
    const lines = src.split('\n')
    const sourceFile = ts.createSourceFile(path, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    walk(sourceFile, (node) => {
      const shell = isDeclaration(node) ? node.name?.getText(sourceFile) : undefined
      if (!SHELL_COMPONENTS.includes(shell)) return
      const found = dismissingShells(sourceFile, node)
      known ||= found.known
      violations.push(...found.shells.map((layer) => ({ path, shell, ...layer })))
    })
    // 第二層:任何直接 import DismissableLayer 進本目錄都要人看一眼
    lines.forEach((l, i) => {
      if (/from ['"]@radix-ui\/react-dismissable-layer['"]/.test(l)) {
        violations.push({ path, line: i + 1, shell: '(import)', tag: 'react-dismissable-layer' })
      }
    })
  }
  if (!known) violations.push({ path: 'AgentPanel', line: 0, shell: SHELL_COMPONENTS.join(' / '), tag: '認不出面板殼(元件改名、或不再收 {children})—— 先修這支檢查' })
  return violations
}

function load(dir) {
  return readdirSync(dir)
    .filter(n => n.endsWith('.tsx') && !n.includes('.stories.'))
    .map(n => ({ path: `AgentPanel/${n}`, src: readFileSync(join(dir, n), 'utf8') }))
}

if (process.argv.includes('--selftest')) {
  const cases = [
    { name: '乾淨的面板殼,前面有遮罩', src: 'const AgentPanel = React.forwardRef(({ children }, r) => { return (<>{scrim && <CoexistenceMask />}<aside ref={r}>{children}</aside></>) })', bad: false },
    { name: '前面有遮罩,面板殼外面包 Dialog.Content', src: 'const AgentPanel = React.forwardRef(({ children }, r) => { return (<>{scrim && <CoexistenceMask />}<DialogPrimitive.Content asChild><aside ref={r}>{children}</aside></DialogPrimitive.Content></>) })', bad: true },
    { name: '前面有遮罩,面板殼換成 Dialog.Content', src: 'const AgentPanel = React.forwardRef(({ children }, r) => { return (<>{scrim && <CoexistenceMask />}<DialogPrimitive.Content ref={r}>{children}</DialogPrimitive.Content></>) })', bad: true },
    { name: '面板殼被包進 DismissableLayer', src: 'const AgentPanel = React.forwardRef((p, r) => {\n  return (\n    <DismissableLayer>\n      <aside ref={r}>{p.children}</aside>\n    </DismissableLayer>\n  )\n})', bad: true },
    { name: '面板殼是 Popover.Content', src: 'function AgentPanel({ children }) {\n  return <PopoverPrimitive.Content>{children}</PopoverPrimitive.Content>\n}', bad: true },
    { name: '只有浮層那一支包 SheetContent', src: 'const AgentPanel = ({ children }) => overlay ? <SheetContent><div>{children}</div></SheetContent> : <aside>{children}</aside>', bad: true },
    { name: '內容先存進變數,再放進 DialogContent', src: 'const AgentPanel = ({ children }) => { const body = <aside>{children}</aside>; return <>{scrim && <CoexistenceMask />}<DialogContent>{body}</DialogContent></> }', bad: true },
    { name: '內容走 context,那一支的最外層是 SheetContent', src: 'const AgentPanel = ({ children }) => { if (mobile) return <SheetContent><MobilePanel /></SheetContent>; return <aside>{children}</aside> }', bad: true },
    { name: '面板裡的小函式回傳選單(合法)', src: 'const AgentPanel = ({ children }) => { const menu = () => { return <DropdownMenuContent /> }; return <aside>{menu()}{children}</aside> }', bad: false },
    { name: '面板內部用 DropdownMenu(合法)', src: 'const AgentPanel = ({ children }) => {\n  return (\n    <aside>\n      <DropdownMenuContent />\n      {children}\n    </aside>\n  )\n}', bad: false },
    { name: '跟面板並列的對話框(合法)', src: 'const AgentPanel = ({ children }) => <><aside>{children}</aside><DialogContent>要放棄嗎?</DialogContent></>', bad: false },
    { name: '別的元件自己是浮層(合法)', src: 'const AgentPanel = ({ children }) => <aside>{children}</aside>\nconst AgentMenu = ({ children }) => <PopoverContent>{children}</PopoverContent>', bad: false },
    { name: '直接 import dismissable-layer', src: "import { DismissableLayer } from '@radix-ui/react-dismissable-layer'\nconst AgentPanel = ({ children }) => <aside>{children}</aside>", bad: true },
    { name: '面板元件改了名,認不出殼', src: 'const AgentDrawer = ({ children }) => <aside>{children}</aside>', bad: true },
  ]
  let ok = true
  for (const c of cases) {
    const got = scanAgentPanelShell([{ path: 't.tsx', src: c.src }]).length > 0
    if (got !== c.bad) { console.error(`✗ selftest「${c.name}」預期 ${c.bad} 實得 ${got}`); ok = false }
  }
  console.log(ok ? `✓ selftest ${cases.length}/${cases.length} 通過` : '✗ selftest 失敗')
  process.exit(ok ? 0 : 1)
}

const v = scanAgentPanelShell(load(DIR))
if (v.length) {
  console.error('✗ AgentPanel 的面板殼進入了自帶 dismiss 的 Radix 疊 —— 這會靜默推翻 spec 的 Esc 語意:')
  console.error('  面板會在剛好是最上層時被 Esc 關掉,並吃到外點關閉與焦點 trap。')
  console.error('  SSOT:components/AgentPanel/agent-panel.spec.md「Esc 與關閉語意」負向鐵律段')
  v.forEach(x => console.error(`    ${x.path}:${x.line}  ${x.shell} → <${x.tag}>`))
  process.exit(1)
}
console.log('✓ AgentPanel 面板殼不在任何 dismiss 疊內,Esc 語意成立')
