'use strict';

/**
 * no-undefined-tailwind-utility
 *
 * 寫在 class 裡、看起來是 Tailwind utility 的字,Tailwind 用消費者實際建置的同一套 DS 主題**產生不出任何樣式** → 紅。
 * 例:`text-fg-placeholder` / `text-fg-success` / `text-fg-link` / `text-fg-danger`(DS 沒有這四個顏色;
 * workspace 0.1.0-beta.161 實測,畫面靜默變成繼承色,lint 與治理檢查全綠 —— BL-431)。
 *
 * Why:跟 no-undefined-layout-token 同一族「幻覺 token 靜默失效」—— Tailwind 對不認得的 class 不報錯、不產生 CSS,
 * 顏色變成繼承色、邊框沒有顏色、字級回到預設,tsc / build / runtime 全綠。
 *
 * 判定直接量要保證的性質,不手抄允許清單(M37 / M17):
 *   每個字交給 Tailwind 自己的編譯器(@tailwindcss/node 的 __unstable__loadDesignSystem,
 *   載入的 CSS = 消費者入口;沒設 cssEntry 時是 DS 寫給消費者的兩行入口 `@import "tailwindcss"` +
 *   `@import "@qijenchen/design-system/styles/tokens"`)—— parseCandidate 認得它的 utility 根(= 看起來是 utility),
 *   candidatesToCss 卻回 null、樣式表裡也沒有這個 class 的規則(= 產生不出樣式)→ 紅。
 *   只判「根 + 值」的字(`text-fg-link` = 根 text + 值 fg-link;`md:` / `!` / `/50` 一樣算):寫錯 token 一定長這樣;
 *   只有根的 `text` / `h` / `row` 多半是英文字或函式參數,不判。
 *   所以吃顏色的根(text / bg / border 各邊 / ring / outline / divide / fill / stroke / placeholder / caret / accent /
 *   decoration / shadow / from / via / to)與其他所有 utility 根一起涵蓋,DS 加 token、Tailwind 升版都不用改本檔。
 *   編譯器載不起來(沒裝 Tailwind v4、cssEntry 路徑錯、DS 套件找不到)= 儀器失效,每個檔紅一次並寫原因,不默默放行。
 *
 * 判定只住一處(BL-431):@qijenchen/design-system 出貨的 ds-canonical/fork/consumer/lib/tailwind-utility.cjs
 * (正本 scripts/lib/tailwind-utility.cjs;本外掛經 lib/ds-tailwind-utility.js 引用)。消費端 governance:check 的
 * GOV-UNDEFINED-UTILITY-001 讀同一份,所以產品 repo 不用另裝 ESLint 也擋得到同一批字。
 *
 * 哪些字串要判(class 情境,tailwind-utility.cjs#isInClassContext):
 *   JSX 的 class / className / xxxClassName / classNames 屬性、cn / clsx / cx / classnames / twMerge / twJoin 的參數
 *   (物件語法只有鍵是 class)、cva / tv 設定裡放 class 的位置(defaultVariants 與 compoundVariants 的條件不是)、
 *   名字表示 class 的變數 / 屬性 / 指派(`const rowClassName = …`、`{ className: … }`)。
 *   class 情境以外的字串只在「每個字都是 utility(或 group / peer 標記)、而且至少一個產生得出樣式」(= 明顯是一串 class)
 *   時才判 —— `boxSizing: 'border-box'`、Toast 位置 `'top-right'`、MIME `'text/csv'` 長得像 utility,但不是 class。
 *
 * 世界級先例(2026-12-11 WebFetch 核對):
 *   - eslint-plugin-tailwindcss `no-custom-classname`:「Detects classnames which do not belong to Tailwind CSS」
 *     (https://raw.githubusercontent.com/francoismassart/eslint-plugin-tailwindcss/v4/docs/rules/no-custom-classname.md);
 *     v4 分支 README 寫「Made for Tailwind CSS v4」、設定 cssConfigPath「must be a `.css` file (v4)」
 *     (https://github.com/francoismassart/eslint-plugin-tailwindcss,v4 分支);4.4.0 以 synckit 為 dependency、
 *     tailwindcss ^4.0.0 為 peerDependency(https://raw.githubusercontent.com/francoismassart/eslint-plugin-tailwindcss/v4/package.json);
 *     判哪些字串:callees 預設 classnames / clsx / ctl / cva / tv、classRegex 預設 `^class(Name)?$`
 *     (https://raw.githubusercontent.com/francoismassart/eslint-plugin-tailwindcss/master/docs/rules/no-custom-classname.md)。
 *   - eslint-plugin-better-tailwindcss `no-unknown-classes`:「Disallow unknown classes in Tailwind CSS class strings」,
 *     v4 以 entryPoint 指 CSS 入口(https://raw.githubusercontent.com/schoero/eslint-plugin-better-tailwindcss/main/docs/rules/no-unknown-classes.md);
 *     實作 = __unstable__loadDesignSystem 載入後 candidatesToCss 回 null 即未知、synckit worker 同步化、逐 class 快取
 *     (https://raw.githubusercontent.com/schoero/eslint-plugin-better-tailwindcss/main/src/tailwindcss/unknown-classes.async.v4.ts、
 *     https://raw.githubusercontent.com/schoero/eslint-plugin-better-tailwindcss/main/src/tailwindcss/unknown-classes.ts、
 *     https://raw.githubusercontent.com/schoero/eslint-plugin-better-tailwindcss/main/src/tailwindcss/context.async.v4.ts)。
 *   - Tailwind 官方 IntelliSense:tailwindCSS.lint.* 十條診斷(cssConflict / invalidApply / invalidScreen / invalidVariant /
 *     invalidConfigPath / invalidTailwindDirective / recommendedVariantOrder / usedBlocklistedClass / suggestCanonicalClasses /
 *     deprecatedAtRule)**沒有**「未知 class」這一條;判哪些字串用 classAttributes(預設 class / className / ngClass / class:list)
 *     與 classFunctions;v4 以 experimental.configFile 指 CSS 入口
 *     (https://raw.githubusercontent.com/tailwindlabs/tailwindcss-intellisense/main/packages/vscode-tailwindcss/README.md)。
 *   本規則跟 better-tailwindcss 同一個判法(編譯器實測),但不引入 synckit:worker + Atomics.wait 用 Node 內建模組做,
 *   本外掛維持零 dependencies;Tailwind 編譯器解析自消費者專案(建置用的同一份)。
 *
 * 選項:`{ cssEntry: 'apps/web/src/globals.css' }`(相對 ESLint cwd)—— 消費者自己在入口加了 @theme / @utility、
 * 或寫了名字長得像 utility 的一般 class(`.my-card`)時指給它,那些 class 才會被認得
 * (同 better-tailwindcss 的 entryPoint;它的 detectComponentClasses 預設關,自訂 class 也是紅)。
 * `{ alwaysClass: '^gap-(?:loose|tight)$' }`(正規式,預設不開;比的是去掉 `md:` / `!` / 負號的名字)—— 對得上的字一定是 class,
 * 寫在哪個字串都判:class 情境以外的單字常數(`const pad = 'gap-loose'`)、緊貼 `${…}` 的那一截,不給這個選項時看不到。
 * 無 escape marker:產生不出樣式的 class 沒有合法用途(同 no-undefined-layout-token)。
 */

const { createStringVisitors } = require('../lib/class-string');
const { getOracle, findUndefinedUtilities } = require('../lib/ds-tailwind-utility');

/** 名字對得上 alwaysClass 的字:不看字串放在哪,那個名字產生不出樣式就回報(class 情境已經報過的不重報)。 */
function findAlwaysClass(rawText, alwaysClass, found, judge) {
  const named = [...rawText.matchAll(/[^\s'"`]+/g)]
    .map(({ 0: cls, index }) => ({ cls, index, name: cls.slice(cls.lastIndexOf(':') + 1).replace(/^[!-]+|!$/g, '') }))
    .filter(({ name, index }) => alwaysClass.test(name) && !found.some((f) => index >= f.index && index < f.index + f.length));
  const verdicts = judge(named.map(({ name }) => name));
  if (!verdicts) return [];
  return named
    .filter(({ name }) => !verdicts.get(name).generates)
    .map(({ cls, index }) => ({ index, length: cls.length, data: { cls } }));
}

function cwdOf(context) {
  return context.cwd || (typeof context.getCwd === 'function' ? context.getCwd() : process.cwd());
}

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        '看起來是 Tailwind utility、但用 DS 主題產生不出樣式的 class(text-fg-link / text-fg-placeholder 等幻覺顏色)—— 畫面靜默變成繼承值、build / runtime 全綠。判定 = Tailwind 編譯器實測,不手抄清單。',
      url: 'https://github.com/ajenchen/design-system/tree/main/packages/design-system/tools/eslint-plugin#no-undefined-tailwind-utility',
    },
    schema: [
      {
        type: 'object',
        properties: {
          cssEntry: { type: 'string' },
          alwaysClass: { type: 'string' },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      undefinedUtility:
        '"{{cls}}" 看起來是 Tailwind utility,但用這份 DS 主題產生不出任何樣式 —— 畫面會靜默變成繼承值' +
        '(顏色變繼承色、邊框沒顏色、字級回預設),build / runtime 都不報錯。' +
        '改用 DS 有定義的 token:顏色清單在 @qijenchen/design-system 的 src/tokens/color/color.spec.md' +
        '(semantic.css「Tailwind utility 一覽」),字級在 src/tokens/typography/typography.spec.md。' +
        '若是自己在 CSS 入口加的 @theme / @utility / 一般 class,把規則選項 cssEntry 指到那個入口。',
      oracleUnavailable:
        'no-undefined-tailwind-utility 沒有判定這個檔:{{reason}}。' +
        '這條規則用專案裡的 Tailwind v4 編譯器實測 class 產不產生樣式,載不起來時不默默放行。' +
        '需要:專案裝了 tailwindcss v4 與 @tailwindcss/vite(或 @tailwindcss/postcss / @tailwindcss/node)、' +
        '從專案根跑 ESLint 時解析得到 @qijenchen/design-system;入口不是預設兩行時用選項 cssEntry 指給它。',
    },
  },
  create(context) {
    const options = context.options[0] || {};
    const oracle = getOracle(cwdOf(context), options.cssEntry);
    const alwaysClass = options.alwaysClass ? new RegExp(options.alwaysClass) : null;
    let unavailable = false;

    const stringVisitors = createStringVisitors(context, null, 'undefinedUtility', (rawText, node) => {
      if (unavailable) return [];
      const found = findUndefinedUtilities(rawText, node, oracle.judge);
      return alwaysClass ? [...found, ...findAlwaysClass(rawText, alwaysClass, found, oracle.judge)] : found;
    });

    return {
      Program(node) {
        if (oracle.judge([]) === null) {
          unavailable = true;
          context.report({
            node,
            loc: { line: 1, column: 0 },
            messageId: 'oracleUnavailable',
            data: { reason: oracle.error },
          });
        }
      },
      ...stringVisitors,
    };
  },
};
