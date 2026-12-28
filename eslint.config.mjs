// ESLint 只開十條規則:React hooks 兩條(2026-09-29,待辦總帳 N40)+ 未定義的 Tailwind utility 一條(2026-12-11,BL-431)
// + 不准手寫 ref 轉交一條(2026-12-22,BL-295:手寫的會丟掉 React 19 callback ref 回傳的清理函式)、點得到卻不是按鈕一條(2026-12-22)
// + 浮層不直接用 Radix 的 Portal 一條(2026-12-22)+ 不直接呼叫 CSS.escape 一條 + 不直接用 React.useLayoutEffect 一條 + 腳本不用沒宣告的名字一條(no-undef,2026-12-26,BL-1394)+ 重畫當下不寫 ref 一條(2026-12-27,BL-1450)。
// 範圍刻意只到 DS 原始碼與 apps,只有 no-undef 是全部的 .mjs / .cjs / .js;其他規則不開(型別由 build:lib / tsc 守,格式由既有閘守)。
// 為什麼要:exhaustive-deps 抓的是 effect / callback / memo 漏掉相依造成的過期閉包 —— 那種 bug 在畫面上是「有時候不更新」,
// 沒有任何像素閘量得到。stale-closure 的修法要逐處判斷(補相依 / 改成 ref / 真的刻意只跑一次要寫理由),不准整批 disable。
// no-undefined-tailwind-utility(packages/design-system/tools/eslint-plugin,同一份外掛 recommended 裡的那條):class 裡看起來是 utility、
// 但 Tailwind 用這份 DS 主題產生不出樣式的字(text-fg-link 這類幻覺顏色)—— 畫面靜默變繼承色,tsc / build / 其他閘全綠。
// 判定 = Tailwind 編譯器實測(入口 .storybook/storybook.css = Storybook 建置的同一份),範圍含 stories;首掃抓到 2 處真錯並已修。
// alwaysClass:沒註冊成 utility 的 layout-space 名字(px-loose / gap-tight)寫在哪個字串都判,單字常數也算;合法寫法是 px-[var(--layout-space-loose)]。
// 外掛用相對路徑載入:node_modules 裡的 workspace 連結可能指到別的工作樹,相對路徑永遠是這份原始碼。
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { includeIgnoreFile } from 'eslint/config'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import designSystem from './packages/design-system/tools/eslint-plugin/index.js'

const ALWAYS_CLASS = '^(?:[pm][xytblrse]?|gap(?:-[xy])?|space-[xy])-(?:loose|tight|cozy|bottom)$'

const languageOptions = { parser: tseslint.parser, parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } } }

// 用 div / span 之類接點擊,裡面又沒有任何元件或原生控制項(2026-12-22;考題 d19)。裡面有元件的不判:整張選項卡放大內層單選鈕的
// 點擊範圍、點預覽外關閉,都是外框把點擊轉給裡面真的控制項。`{children}` 看不出裡面是什麼,也不判。
// (esquery 的 `:has(> A > B)` 比不到東西,所以每一層各寫一個 :has(> …)。)
const CLICK_WITHOUT_BUTTON = "JSXElement:has(> JSXOpeningElement[name.name=/^(div|span|p|li|section|article|img|td|tr)$/]:has(> JSXAttribute[name.name='onClick'])" +
  ":not(:has(> JSXAttribute[name.name=/^(role|tabIndex|onKeyDown|aria-hidden)$/])):not(:has(> JSXSpreadAttribute)))" +
  ':not(:has(JSXOpeningElement[name.name=/^([A-Z]|(button|a|input|select|textarea|label)$)/])):not(:has(JSXMemberExpression))' +
  ":not(:has(> JSXExpressionContainer:has(> Identifier[name='children'])))"

// 直接用 Radix 的 Portal(`X.Portal` / `X.DialogPortal` / 從 Radix 具名匯入 / react-portal 套件),只有當 createOverlayPortal 的引數才准。
// `createPortal` 不算:那是拖曳影像、傳送進指定容器這類沒有開關狀態的用途。
const RAW_OVERLAY_PORTAL = "MemberExpression[property.name=/^(?!create).*Portal$/]:not(CallExpression[callee.name='createOverlayPortal'] > MemberExpression)," +
  'JSXMemberExpression[property.name=/Portal$/],' +
  "ImportDeclaration[source.value=/^@radix-ui./] > ImportSpecifier[imported.name=/Portal$/],ImportDeclaration[source.value='@radix-ui/react-portal']"

// 重畫(render)當下寫 ref:`startTransition`、`Suspense` 時那一遍可能還沒換上畫面、甚至被丟掉,事件讀到的就是還沒上畫面的資料 ——
// 左邊清單點了乙、右邊還是甲,這時改甲,送出去的是改乙(BL-1450)。寫 ref 放進 useInsertionEffect / useLayoutEffect。
// 判法:賦值離它最近的函式是元件或 hook 本體(含 memo / forwardRef / useMemo / useState 的引數)。只在是 null 時建一次的不算(React 文件准的寫法)。
// 只有重畫自己用的(例:記住關閉中的最後內容)逐處寫 eslint-disable-next-line 加理由。
// 外掛 react-hooks 的 `refs` 那條不用:它看不懂的函式整支略過、不報,而且連讀 ref 也報。
const RENDER_SCOPE = /^(?:use)?[A-Z]/
const RENDER_CALLS = /^(?:memo|forwardRef|useMemo|useState|useReducer)$/
const isRenderScope = (fn) => {
  if (!fn) return false
  const { parent } = fn
  if (parent.type === 'CallExpression' && parent.arguments[0] === fn) return RENDER_CALLS.test(parent.callee.property?.name ?? parent.callee.name)
  if (parent.type === 'CallExpression' && parent.callee === fn) return isRenderScope(enclosingFunction(parent))
  return RENDER_SCOPE.test(fn.id?.name ?? (parent.type === 'VariableDeclarator' && parent.id.name) ?? '')
}
const enclosingFunction = (node) => {
  let up = node.parent
  while (up && !/Function/.test(up.type)) up = up.parent
  return up
}
const noRefWriteInRender = {
  meta: { type: 'problem', schema: [], messages: { write: '重畫當下寫了 {{name}}.current:這一遍可能還沒換上畫面,事件會讀到別筆資料。改放 useInsertionEffect(或 useLayoutEffect);只有重畫自己用的,逐處寫 eslint-disable-next-line 加理由。' } },
  create: (context) => {
    const text = (node) => context.sourceCode.getText(node)
    const check = (node, target) => {
      if (target.type !== 'MemberExpression' || target.computed || target.property.name !== 'current' || node.operator === '??=') return
      if (!isRenderScope(enclosingFunction(node))) return
      const ref = text(target)
      const onlyWhenEmpty = [`!${ref}`, `${ref} === null`, `${ref} == null`, `${ref} === undefined`]
      for (let up = node; up.parent && !/Function/.test(up.type); up = up.parent) {
        if (up.parent.type === 'IfStatement' && up.parent.consequent === up && onlyWhenEmpty.includes(text(up.parent.test))) return
      }
      context.report({ node, messageId: 'write', data: { name: text(target.object) } })
    }
    return {
      AssignmentExpression: (node) => check(node, node.left),
      UpdateExpression: (node) => check(node, node.argument),
    }
  },
}

// 腳本用到沒宣告的名字,要真的走到那一行才會停 —— 發布後讀回的函式就這樣在正式流程才第一次被執行(BL-1394)。型別檢查不管 .mjs,由這條守。
// 認得的名字 = 這個 Node 真的有的 + 瀏覽器的(腳本裡有交給頁面執行的函式),瀏覽器那份從 TypeScript 的 lib.dom 讀,不手抄。
// 全小寫的瀏覽器名字(name、status、event、top…)跟一般變數撞名,忘了宣告會被當成瀏覽器的而放過,所以只收列出的幾個。
const BROWSER_WORDS = new Set(['document', 'window', 'location', 'history'])
const DOM_TYPES = readFileSync(createRequire(import.meta.url).resolve('typescript/lib/lib.dom.d.ts'), 'utf8')
const BROWSER_NAMES = [...DOM_TYPES.matchAll(/^declare (?:var|function|const|namespace) (\w+)/gm)].map((match) => match[1])
  .filter((name) => /[A-Z]/.test(name) || BROWSER_WORDS.has(name))
const readonly = (names) => Object.fromEntries(names.map((name) => [name, 'readonly']))
const SCRIPT_GLOBALS = readonly([...Object.getOwnPropertyNames(globalThis), ...BROWSER_NAMES])
const scripts = (files, sourceType, globals) => ({
  files,
  languageOptions: { ecmaVersion: 'latest', sourceType, globals },
  linterOptions: { reportUnusedDisableDirectives: 'off' },
  rules: { 'no-undef': 'error' },
})

export default [
  // git 不收的(建置產物、閘留在工作樹的打包檔)不是這個 repo 的原始碼:直接讀 .gitignore,不另抄一份
  includeIgnoreFile(fileURLToPath(new URL('.gitignore', import.meta.url))),
  scripts(['**/*.mjs'], 'module', SCRIPT_GLOBALS),
  scripts(['**/*.cjs', '**/*.js'], 'commonjs', { ...SCRIPT_GLOBALS, ...readonly(['__dirname', '__filename']) }),
  {
    files: ['packages/design-system/src/**/*.{ts,tsx}', 'apps/**/src/**/*.{ts,tsx}'],
    ignores: ['**/*.stories.tsx', '**/dist/**', '**/storybook-static/**'],
    languageOptions,
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': ['error', { additionalHooks: '^useDevEffect$' }] },
  },
  {
    files: ['packages/design-system/src/**/*.{ts,tsx}', 'apps/**/src/**/*.{ts,tsx}'],
    ignores: ['**/dist/**', '**/storybook-static/**'],
    languageOptions,
    plugins: { 'design-system': designSystem },
    rules: { 'design-system/no-undefined-tailwind-utility': ['error', { cssEntry: '.storybook/storybook.css', alwaysClass: ALWAYS_CLASS }] },
  },
  {
    files: ['packages/design-system/src/**/*.{ts,tsx}'],
    ignores: ['**/*.stories.tsx', '**/lib/compose-refs.ts', '**/hooks/effects.ts'],
    languageOptions,
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "IfStatement[test.left.operator='typeof'][test.left.argument.name=/[rR]ef$/][test.right.value='function']",
        message: '轉交 consumer 的 ref 一律用 lib/compose-refs.ts 的 useComposedRefs —— 手寫的 ref(node) 會丟掉它回傳的清理函式(React 19)。',
      }, {
        selector: CLICK_WITHOUT_BUTTON,
        message: '只有字或圖的元素接 onClick,鍵盤按不到、讀屏念不出它能按。改用 <button> 或 <Button>,或補 role、tabIndex、onKeyDown(audit-checks.md「Check 6.2」)。',
      }, {
        selector: RAW_OVERLAY_PORTAL,
        message: '浮層一律經 lib/overlay-portal.tsx 的 createOverlayPortal 畫出去 —— 直接用 Radix 的 Portal,側欄內容畫兩份時(sidebar.spec.md「同一份內容、畫兩份」)浮層會同時開兩份、互相標成隱藏。',
      }, {
        selector: ":matches(MemberExpression[object.name='CSS'], MemberExpression[object.property.name='CSS'])[property.name='escape']",
        message: '選擇器裡的 id 一律用 lib/attr-value.ts 的 attrValue —— 產品單元測試的環境(jsdom)沒有 `CSS`,直接呼叫會報錯、整棵畫面被卸載。',
      }, {
        selector: ":matches(MemberExpression[object.name='React'], ImportDeclaration[source.value='react'] > ImportSpecifier):matches([property.name='useLayoutEffect'], [imported.name='useLayoutEffect'])",
        message: '`useLayoutEffect` 一律從 hooks/effects.ts 拿 —— 直接用 React 的,產品在伺服器端先畫時,React 18 開發版每處印一次警告。',
      }],
    },
  },
  {
    files: ['packages/design-system/src/**/*.{ts,tsx}', 'apps/**/src/**/*.{ts,tsx}'],
    ignores: ['**/dist/**', '**/storybook-static/**'],
    languageOptions,
    plugins: { repo: { rules: { 'no-ref-write-in-render': noRefWriteInRender } } },
    rules: { 'repo/no-ref-write-in-render': 'error' },
  },
  // stories 只跑 utility 與重畫寫 ref 兩條:stories 裡既有的 `eslint-disable-next-line react-hooks/exhaustive-deps` 註解要認得規則名
  // (登記外掛、不開規則),也不把它們當「沒作用的註解」報 —— hooks 兩條本來就不掃 stories,這裡維持原樣。
  {
    files: ['**/*.stories.tsx'],
    plugins: { 'react-hooks': reactHooks },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
  },
]
