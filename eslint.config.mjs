// ESLint 只開六條規則:React hooks 兩條(2026-09-29,待辦總帳 N40)+ 未定義的 Tailwind utility 一條(2026-12-11,BL-431)
// + 不准手寫 ref 轉交一條(2026-12-22,BL-295:手寫的會丟掉 React 19 callback ref 回傳的清理函式)、點得到卻不是按鈕一條(2026-12-22)
// + 浮層不直接用 Radix 的 Portal 一條(2026-12-22)。
// 範圍刻意只到 DS 原始碼與 apps;其他規則不開(型別由 build:lib / tsc 守,格式由既有閘守)。
// 為什麼要:exhaustive-deps 抓的是 effect / callback / memo 漏掉相依造成的過期閉包 —— 那種 bug 在畫面上是「有時候不更新」,
// 沒有任何像素閘量得到。stale-closure 的修法要逐處判斷(補相依 / 改成 ref / 真的刻意只跑一次要寫理由),不准整批 disable。
// no-undefined-tailwind-utility(packages/design-system/tools/eslint-plugin,同一份外掛 recommended 裡的那條):class 裡看起來是 utility、
// 但 Tailwind 用這份 DS 主題產生不出樣式的字(text-fg-link 這類幻覺顏色)—— 畫面靜默變繼承色,tsc / build / 其他閘全綠。
// 判定 = Tailwind 編譯器實測(入口 .storybook/storybook.css = Storybook 建置的同一份),範圍含 stories;首掃抓到 2 處真錯並已修。
// alwaysClass:沒註冊成 utility 的 layout-space 名字(px-loose / gap-tight)寫在哪個字串都判,單字常數也算;合法寫法是 px-[var(--layout-space-loose)]。
// 外掛用相對路徑載入:node_modules 裡的 workspace 連結可能指到別的工作樹,相對路徑永遠是這份原始碼。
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

export default [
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
    ignores: ['**/*.stories.tsx', '**/lib/compose-refs.ts'],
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
      }],
    },
  },
  // stories 只跑上面那條:stories 裡既有的 `eslint-disable-next-line react-hooks/exhaustive-deps` 註解要認得規則名
  // (登記外掛、不開規則),也不把它們當「沒作用的註解」報 —— hooks 兩條本來就不掃 stories,這裡維持原樣。
  {
    files: ['**/*.stories.tsx'],
    plugins: { 'react-hooks': reactHooks },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
  },
]
