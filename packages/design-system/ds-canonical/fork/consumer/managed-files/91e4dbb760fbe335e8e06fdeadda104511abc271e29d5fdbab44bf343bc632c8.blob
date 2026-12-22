'use strict';

/**
 * tailwind-utility.cjs —「寫在 class 裡、看起來是 utility 的字串,Tailwind 用消費者實際建置的同一套 DS 主題產生得出樣式」
 * 這件事的**唯一判定處**(BL-431)。兩個呼叫端讀同一份:
 *   - ESLint 規則 no-undefined-tailwind-utility(packages/design-system/tools/eslint-plugin;編輯器 / DS repo 的 check:react-hooks);
 *   - 消費端 governance:check(scripts/governance-check.mjs,已安裝的那支 = 套件裡的 ds-canonical/fork/consumer/governance-check.mjs)
 *     的 GOV-UNDEFINED-UTILITY-001 —— 每個產品 repo 的 CI 本來就跑它,所以消費端不用另裝 ESLint 就自動吃到。
 * 正本住這裡;build-fork-governance.mjs 逐位元組出貨到 @qijenchen/design-system 的 ds-canonical/fork/consumer/lib/(進 lock),
 * 外掛引用的就是套件裡出貨的那一份(packages/design-system/tools/eslint-plugin/lib/ds-tailwind-utility.js)—— 只有一份(M17)。
 * 前例:同目錄的 product-workspaces.mjs / npm-registry-mirror.mjs(checker 與 corpus 讀同一支)。
 *
 * 內容:
 *   1. class 情境(isInClassContext / classTokens):哪些字串是 class —— 走 ESTree 節點(ESLint 給的,或下面 4. 由 TypeScript 轉出的)。
 *   2. 編譯器判定(getOracle):把字交給 Tailwind 自己的編譯器(@tailwindcss/node __unstable__loadDesignSystem),
 *      worker 執行緒載一次、Atomics.wait 同步取結果、逐 class 快取(tailwind-utility-worker.cjs)。
 *   3. 一個字串裡哪些字要紅(findUndefinedUtilities):只抓「根 + 值」、class 情境外只在明顯是一串 class 時判。
 *   4. 沒有 ESLint 的地方(消費端 governance:check)怎麼拿到 ESTree:scanSourceText 用 TypeScript(@qijenchen/design-system 的
 *      dependency,消費端一定裝得到)解析原始碼,轉成 1. 需要的那幾種 ESTree 節點,再走同一條 1. → 3.;不另寫第二份 class 情境判定。
 * 世界級先例與方法的兩面實測寫在 packages/design-system/tools/eslint-plugin/rules/no-undefined-tailwind-utility.js 檔頭。
 */

// ── class 情境判斷(no-undefined-tailwind-utility 用;前三條規則靠專屬簽名不需要)──────────────
//
// 「看起來像 utility」的字不一定是 class:`boxSizing: 'border-box'`、Toast 位置 `'top-right'`、
// MIME `'text/csv'` 都長得像 Tailwind utility,卻是別種語言的值。世界級先例都只在 class 情境裡判
// (eslint-plugin-tailwindcss 的 callees + classRegex `^class(Name)?$`;eslint-plugin-better-tailwindcss 的 selectors;
// Tailwind IntelliSense 的 classAttributes + classFunctions,出處見 rules/no-undefined-tailwind-utility.js 檔頭)。

/** 名字表示「這裡放 class」:class / className / classNames / labelClassName / ROW_CLASS / itemClasses。 */
const CLASS_NAME_PATTERN = /class(es|names?)?$/i;

/** 參數就是 class 清單的函式(物件語法的「鍵」才是 class,值是條件)。 */
const CLASS_LIST_CALLEES = new Set([
  'cn', 'clsx', 'cx', 'classnames', 'classNames', 'twMerge', 'twJoin',
]);
/** 參數是「class 設定物件」的函式:第一個參數字串是 class;設定物件只有固定位置是 class。 */
const CLASS_CONFIG_CALLEES = new Set(['cva', 'tv']);

/** 往上走時可以穿過的「包裝」節點(值原樣流過,不改變它是不是 class)。 */
const TRANSPARENT_PARENTS = new Set([
  'JSXExpressionContainer', 'LogicalExpression', 'ArrayExpression',
  'ObjectExpression', 'TemplateLiteral', 'SpreadElement', 'ChainExpression',
  'TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression', 'ParenthesizedExpression',
]);

/**
 * 值會不會從 child 原樣流到 parent:
 * - 三元只有兩個分支流出去,條件(`align === 'end' ? …`)不是;
 * - 二元只有字串相接 `+` 流出去,比較(`align === 'end'`)的兩邊是條件;
 * - `{ sm: 'h-8', md: 'h-9' }[size]` 查表:物件的值流出去(鍵是查表用的名字)。
 */
function flowsThrough(parent, child) {
  if (TRANSPARENT_PARENTS.has(parent.type)) return true;
  if (parent.type === 'ConditionalExpression') return child !== parent.test;
  if (parent.type === 'BinaryExpression') return parent.operator === '+';
  if (parent.type === 'MemberExpression') return child === parent.object && parent.computed;
  return false;
}

function nameOf(node) {
  if (!node) return null;
  if (node.type === 'Identifier' || node.type === 'JSXIdentifier' || node.type === 'PrivateIdentifier') return node.name;
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node.type === 'MemberExpression') return nameOf(node.property);
  if (node.type === 'JSXNamespacedName') return nameOf(node.name);
  return null;
}

function isClassName(name) {
  return typeof name === 'string' && CLASS_NAME_PATTERN.test(name);
}

/** cva / tv 設定物件裡,只有這些位置放 class(keys = 從設定物件往下的屬性名)。 */
function isClassConfigPath(callee, argIndex, keys) {
  if (callee === 'cva') {
    if (argIndex === 0) return true;
    if (argIndex !== 1) return false;
  } else if (argIndex !== 0) {
    return false; // tv(config)
  }
  const [head] = keys;
  if (callee === 'tv' && (head === 'base' || head === 'slots')) return true;
  if (head === 'variants') return keys.length >= 3; // variants.<變體>.<值>(tv 可再往下一層 slot)
  if (head === 'compoundVariants' || head === 'compoundSlots') return isClassName(keys[keys.length - 1]);
  return false; // defaultVariants 與其他設定都是條件 / 名字
}

/**
 * 這個字串字面值是不是放在「class 情境」裡:
 * JSX 的 class / className / xxxClassName 屬性、cn / clsx / cva / tv 等的 class 位置、
 * 名字表示 class 的變數 / 屬性 / 指派(`const rowClassName = …`、`{ className: … }`)。
 */
function isInClassContext(node) {
  let child = node;
  let parent = node.parent;
  let isObjectKey = false;
  const keys = [];
  while (parent) {
    if (parent.type === 'Property') {
      if (child === parent.key) {
        if (keys.length > 0) return false;
        isObjectKey = true; // 只在 cn / clsx 的物件語法裡,鍵才是 class
      } else {
        const key = parent.computed ? null : nameOf(parent.key);
        if (!isObjectKey && isClassName(key)) return true;
        keys.unshift(key);
      }
    } else if (parent.type === 'JSXAttribute') {
      return !isObjectKey && isClassName(nameOf(parent.name));
    } else if (parent.type === 'VariableDeclarator') {
      return child === parent.init && !isObjectKey && isClassName(nameOf(parent.id));
    } else if (parent.type === 'AssignmentExpression') {
      return child === parent.right && !isObjectKey && isClassName(nameOf(parent.left));
    } else if (parent.type === 'CallExpression') {
      if (child === parent.callee) return false;
      const callee = nameOf(parent.callee);
      if (CLASS_LIST_CALLEES.has(callee)) return isObjectKey || keys.length === 0;
      if (CLASS_CONFIG_CALLEES.has(callee)) {
        return !isObjectKey && isClassConfigPath(callee, parent.arguments.indexOf(child), keys);
      }
      return false;
    } else if (!flowsThrough(parent, child)) {
      return false;
    }
    if (parent.type === 'MemberExpression') {
      if (isObjectKey) return false; // 查表物件的鍵只是名字
      keys.length = 0; // 查出來的是值本身,從這裡起重新算位置
    }
    if (parent.type === 'ArrayExpression' && keys.length > 0) keys.unshift(null);
    child = parent;
    parent = parent.parent;
  }
  return false;
}

/**
 * 把字串切成 class token(以空白分隔)。template literal 片段緊貼 `${…}` 的頭尾那一截是半個 class
 * (`h-table-row-${size}` 的 `h-table-row-`),不是完整的字,不交給判定(那是 no-dynamic-tailwind-class 的事)。
 */
function classTokens(rawText, node) {
  const tokens = [];
  // Literal 的原文含頭尾引號(createStringVisitors 傳 source text,index 才對得上原始碼位置)→ 只切引號裡面
  const isLiteral = node && node.type === 'Literal';
  const offset = isLiteral ? 1 : 0;
  // 原始碼裡的跳脫換行 / tab(`'a\nb'`)也是分隔:換成等長空白,index 不變
  const text = (isLiteral ? rawText.slice(1, -1) : rawText).replace(/\\[ntr]/g, '  ');
  const partialStart =
    node && node.type === 'TemplateElement' && node.parent && node.parent.quasis[0] !== node && !/^\s/.test(text);
  const partialEnd = node && node.type === 'TemplateElement' && !node.tail && !/\s$/.test(text);
  const firstStart = text.search(/\S/);
  const lastEnd = text.trimEnd().length;
  const pattern = /\S+/g;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    const isFirst = match.index === firstStart;
    const isLast = match.index + match[0].length === lastEnd;
    if ((isFirst && partialStart) || (isLast && partialEnd)) continue;
    tokens.push({ token: match[0], index: match.index + offset });
  }
  return tokens;
}

/**
 * 由字串 raw text 內的 match index 推回 source 位置(template literal 可跨行)。
 */
function locOfIndex(baseLoc, rawText, index) {
  let line = baseLoc.line;
  let lastNewline = -1;
  for (let i = 0; i < index && i < rawText.length; i++) {
    if (rawText[i] === '\n') {
      line++;
      lastNewline = i;
    }
  }
  const column =
    line === baseLoc.line ? baseLoc.column + index : index - lastNewline - 1;
  return { line, column };
}

// ── 編譯器判定(Tailwind 自己的 parser + candidatesToCss)────────────────────────────────────────
//
// ESLint 規則必須同步,Tailwind v4 的載入是非同步 → 開一個 worker(tailwind-utility-worker.cjs),
// 主執行緒每次送一批沒問過的 class,用 Atomics.wait 等 worker 回覆、receiveMessageOnPort 同步取回。
// 同 synckit(eslint-plugin-tailwindcss v4 / eslint-plugin-better-tailwindcss 用的那個)的做法,只用 Node 內建模組,零 dependencies。
// 快取:每個(專案根, cssEntry)一個 worker、一張「class → 判定」表;一個 class 的判定不受同字串其他 class 影響,所以逐 class 快取。
// 編輯器長駐時 CSS 會改:每 2 秒最多檢查一次入口與它 @import 的檔的修改時間,變了就換新 worker、清快取。

const path = require('node:path');
const { statSync } = require('node:fs');
const {
  Worker,
  MessageChannel,
  receiveMessageOnPort,
} = require('node:worker_threads');

const WORKER_PATH = path.join(__dirname, 'tailwind-utility-worker.cjs');
const LOAD_TIMEOUT_MS = 120000;
const STALE_CHECK_INTERVAL_MS = 2000;

const oracles = new Map();

function mtimeOf(file) {
  try {
    return statSync(file).mtimeMs;
  } catch {
    return -1;
  }
}

function createOracle(cwd, cssEntry) {
  const { port1, port2 } = new MessageChannel();
  const worker = new Worker(WORKER_PATH, {
    workerData: { cwd, cssEntry, port: port2 },
    transferList: [port2],
  });
  worker.unref();
  port1.unref();
  const oracle = {
    worker,
    port: port1,
    cache: new Map(),
    error: null,
    dependencies: null,
    lastStaleCheck: Date.now(),
  };

  oracle.request = (candidates) => {
    if (oracle.error) return null;
    const signal = new SharedArrayBuffer(4);
    const flag = new Int32Array(signal);
    port1.postMessage({ candidates, signal });
    const waited = Atomics.wait(flag, 0, 0, LOAD_TIMEOUT_MS);
    const received = receiveMessageOnPort(port1);
    if (waited === 'timed-out' || !received) {
      oracle.error = `Tailwind 編譯器 ${LOAD_TIMEOUT_MS / 1000} 秒內沒有回應`;
      return null;
    }
    const reply = received.message;
    if (reply.error) {
      oracle.error = reply.error;
      return null;
    }
    if (!oracle.dependencies) {
      oracle.dependencies = reply.dependencies.map((file) => [file, mtimeOf(file)]);
    }
    return reply.verdicts;
  };
  return oracle;
}

function isStale(oracle) {
  const now = Date.now();
  if (!oracle.dependencies || now - oracle.lastStaleCheck < STALE_CHECK_INTERVAL_MS) return false;
  oracle.lastStaleCheck = now;
  return oracle.dependencies.some(([file, mtime]) => mtimeOf(file) !== mtime);
}

/**
 * 取得(專案根, cssEntry)的 oracle。回傳 { judge(candidates) → Map<candidate, {looksLikeUtility, generates, isMarker, hasValue}> | null, error }。
 * judge 回 null = 儀器失效(error 寫原因),呼叫端必須回報,不得當成「沒問題」。
 */
function getOracle(cwd, cssEntry) {
  const key = `${cwd}\0${cssEntry || ''}`;
  let oracle = oracles.get(key);
  if (oracle && isStale(oracle)) {
    oracle.worker.terminate();
    oracle = null;
  }
  if (!oracle) {
    oracle = createOracle(cwd, cssEntry);
    oracles.set(key, oracle);
  }
  return {
    get error() {
      return oracle.error;
    },
    judge(candidates) {
      const missing = [...new Set(candidates)].filter((c) => !oracle.cache.has(c));
      if (missing.length > 0 || !oracle.dependencies) {
        const verdicts = oracle.request(missing.length > 0 ? missing : null);
        if (!verdicts) return null;
        missing.forEach((candidate, i) => {
          const [looksLikeUtility, generates, isMarker, hasValue] = verdicts[i];
          oracle.cache.set(candidate, { looksLikeUtility, generates, isMarker, hasValue });
        });
      }
      const result = new Map();
      for (const candidate of candidates) result.set(candidate, oracle.cache.get(candidate));
      return result;
    },
  };
}

// ── 一個字串裡哪些字是「看起來是 utility、卻產生不出樣式」────────────────────────────────────────

/**
 * rawText = 字串原文(Literal 含頭尾引號、TemplateElement 是 value.raw),node = 該字串的 ESTree 節點(有 parent 鏈)。
 * judge(tokens) → Map<token, {looksLikeUtility, generates, isMarker, hasValue}> | null(null = 儀器失效,呼叫端自己回報)。
 * 回傳 [{ index, length, data: { cls } }](index 是 rawText 裡的位置)。
 */
function findUndefinedUtilities(rawText, node, judge) {
  const tokens = classTokens(rawText, node);
  if (tokens.length === 0) return [];
  const verdicts = judge(tokens.map(({ token }) => token));
  if (!verdicts) return [];
  const inClassContext = isInClassContext(node);
  if (!inClassContext) {
    // class 情境以外:每個字都是 utility(或 group / peer 標記)、至少一個產生得出樣式,才算「明顯是一串 class」
    if (!tokens.every(({ token }) => verdicts.get(token).looksLikeUtility || verdicts.get(token).isMarker)) return [];
    if (!tokens.some(({ token }) => verdicts.get(token).generates)) return [];
  }
  return tokens
    .filter(({ token }) => {
      const verdict = verdicts.get(token);
      // 只抓「根 + 值」(`text-fg-link` 的根 text、值 fg-link):只有根的 `text` / `h` / `row` 是英文字或函式參數
      // ('hidden text' 測試標題、自訂 ctl('h')、messages 的 dynamicClass 文案),不是寫錯的 token
      return verdict.looksLikeUtility && !verdict.generates && verdict.hasValue;
    })
    .map(({ token, index }) => ({ index, length: token.length, data: { cls: token } }));
}

/**
 * 同一個檔會進好幾份入口的建置時(一個 app 有兩個 Tailwind 入口、共用層被每個 app 建置),任一份產生得出樣式就不算錯。
 * 只有一個 judge 時結果與它逐字相同。任一份儀器失效 → null。
 */
function combineJudges(judges) {
  if (judges.length === 1) return judges[0];
  return (tokens) => {
    const maps = judges.map((judge) => judge(tokens));
    if (maps.some((map) => !map)) return null;
    const merged = new Map();
    for (const token of tokens) {
      const verdicts = maps.map((map) => map.get(token));
      merged.set(token, {
        looksLikeUtility: verdicts.some((v) => v.looksLikeUtility),
        generates: verdicts.some((v) => v.generates),
        isMarker: verdicts.some((v) => v.isMarker),
        hasValue: verdicts.some((v) => v.hasValue),
      });
    }
    return merged;
  };
}

// ── 沒有 ESLint 的地方:TypeScript 解析 → 上面判定要的 ESTree 節點 ─────────────────────────────────
//
// 只轉 isInClassContext / flowsThrough / classTokens 會讀的欄位(type、parent、key / value / computed、name、id / init、
// left / right / operator、test、callee / arguments、object / property、quasis / tail、loc);其他節點一律轉成
// `TS:<種類>`(不透明:值不會流過它,跟 ESLint 看到的未知父節點同樣停下)。
// 位置:Literal 的 loc 是開頭引號(rawText 含引號,與 ESLint 的 sourceCode.getText 相同);TemplateElement 的 loc 是內容第一個字
// (rawText = 反引號 / `}` 與 `${` / 反引號之間的原文)。

function scriptKindOf(ts, fileName) {
  if (/\.tsx$/i.test(fileName)) return ts.ScriptKind.TSX;
  if (/\.jsx$/i.test(fileName)) return ts.ScriptKind.JSX;
  if (/\.[cm]?ts$/i.test(fileName)) return ts.ScriptKind.TS;
  return ts.ScriptKind.JSX; // .js / .mjs / .cjs 也可能寫 JSX(Vite 專案常見),用 JSX 解析是它的超集
}

function convertSource(ts, sourceFile, text) {
  const strings = [];
  const K = ts.SyntaxKind;
  const locAt = (pos) => {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(pos);
    return { line: line + 1, column: character };
  };
  const make = (type, parent, fields = {}) => Object.assign({ type, parent }, fields);

  function templateElement(tsNode, parent, tail) {
    const start = tsNode.getStart(sourceFile) + 1;
    const end = tsNode.kind === K.TemplateHead || tsNode.kind === K.TemplateMiddle ? tsNode.end - 2 : tsNode.end - 1;
    const element = make('TemplateElement', parent, { tail, value: { raw: text.slice(start, end) }, loc: { start: locAt(start) } });
    strings.push(element);
    return element;
  }

  function convert(tsNode, parent) {
    if (!tsNode) return null;
    switch (tsNode.kind) {
      case K.StringLiteral: {
        const start = tsNode.getStart(sourceFile);
        const node = make('Literal', parent, { value: tsNode.text, raw: text.slice(start, tsNode.end), loc: { start: locAt(start) } });
        strings.push(node);
        return node;
      }
      case K.NoSubstitutionTemplateLiteral: {
        const node = make('TemplateLiteral', parent, { expressions: [] });
        node.quasis = [templateElement(tsNode, node, true)];
        return node;
      }
      case K.TemplateExpression: {
        const node = make('TemplateLiteral', parent, { quasis: [], expressions: [] });
        node.quasis.push(templateElement(tsNode.head, node, false));
        for (const span of tsNode.templateSpans) {
          node.expressions.push(convert(span.expression, node));
          node.quasis.push(templateElement(span.literal, node, span.literal.kind === K.TemplateTail));
        }
        return node;
      }
      case K.Identifier:
        return make('Identifier', parent, { name: tsNode.text });
      case K.PrivateIdentifier:
        return make('PrivateIdentifier', parent, { name: tsNode.text.replace(/^#/, '') });
      case K.JsxAttribute: {
        const node = make('JSXAttribute', parent);
        node.name = convert(tsNode.name, node);
        if (node.name && node.name.type === 'Identifier') node.name.type = 'JSXIdentifier';
        node.value = convert(tsNode.initializer, node);
        return node;
      }
      case K.JsxNamespacedName: {
        const node = make('JSXNamespacedName', parent);
        node.namespace = convert(tsNode.namespace, node);
        node.name = convert(tsNode.name, node);
        return node;
      }
      case K.JsxExpression: {
        const node = make('JSXExpressionContainer', parent);
        node.expression = convert(tsNode.expression, node);
        return node;
      }
      case K.PropertyAssignment: {
        const computed = tsNode.name.kind === K.ComputedPropertyName;
        const node = make('Property', parent, { computed });
        node.key = convert(computed ? tsNode.name.expression : tsNode.name, node);
        node.value = convert(tsNode.initializer, node);
        return node;
      }
      case K.ShorthandPropertyAssignment: {
        const node = make('Property', parent, { computed: false });
        node.key = convert(tsNode.name, node);
        node.value = node.key;
        return node;
      }
      case K.SpreadAssignment:
      case K.SpreadElement: {
        const node = make('SpreadElement', parent);
        node.argument = convert(tsNode.expression, node);
        return node;
      }
      case K.VariableDeclaration: {
        const node = make('VariableDeclarator', parent);
        node.id = convert(tsNode.name, node);
        node.init = convert(tsNode.initializer, node);
        return node;
      }
      case K.BinaryExpression: {
        const operator = ts.tokenToString(tsNode.operatorToken.kind);
        const isAssignment = tsNode.operatorToken.kind >= K.FirstAssignment && tsNode.operatorToken.kind <= K.LastAssignment;
        const type = isAssignment ? 'AssignmentExpression' : ['&&', '||', '??'].includes(operator) ? 'LogicalExpression' : 'BinaryExpression';
        const node = make(type, parent, { operator });
        node.left = convert(tsNode.left, node);
        node.right = convert(tsNode.right, node);
        return node;
      }
      case K.ConditionalExpression: {
        const node = make('ConditionalExpression', parent);
        node.test = convert(tsNode.condition, node);
        node.consequent = convert(tsNode.whenTrue, node);
        node.alternate = convert(tsNode.whenFalse, node);
        return node;
      }
      case K.CallExpression: {
        const node = make('CallExpression', parent);
        node.callee = convert(tsNode.expression, node);
        node.arguments = tsNode.arguments.map((argument) => convert(argument, node));
        return node;
      }
      case K.PropertyAccessExpression: {
        const node = make('MemberExpression', parent, { computed: false });
        node.object = convert(tsNode.expression, node);
        node.property = convert(tsNode.name, node);
        return node;
      }
      case K.ElementAccessExpression: {
        const node = make('MemberExpression', parent, { computed: true });
        node.object = convert(tsNode.expression, node);
        node.property = convert(tsNode.argumentExpression, node);
        return node;
      }
      case K.ArrayLiteralExpression: {
        const node = make('ArrayExpression', parent);
        node.elements = tsNode.elements.map((element) => convert(element, node));
        return node;
      }
      case K.ObjectLiteralExpression: {
        const node = make('ObjectExpression', parent);
        node.properties = tsNode.properties.map((property) => convert(property, node));
        return node;
      }
      case K.ParenthesizedExpression:
      case K.AsExpression:
      case K.SatisfiesExpression:
      case K.NonNullExpression: {
        const type = {
          [K.ParenthesizedExpression]: 'ParenthesizedExpression',
          [K.AsExpression]: 'TSAsExpression',
          [K.SatisfiesExpression]: 'TSSatisfiesExpression',
          [K.NonNullExpression]: 'TSNonNullExpression',
        }[tsNode.kind];
        const node = make(type, parent);
        node.expression = convert(tsNode.expression, node);
        return node;
      }
      default: {
        const node = make(`TS:${K[tsNode.kind]}`, parent);
        ts.forEachChild(tsNode, (child) => { convert(child, node); });
        return node;
      }
    }
  }
  convert(sourceFile, null);
  return strings;
}

/**
 * 一個原始碼檔裡所有「看起來是 utility、卻產生不出樣式」的 class:[{ line, column, cls }](line 從 1、column 從 0,同 ESLint)。
 * ts = TypeScript 模組(呼叫端從產品 repo 解析;@qijenchen/design-system 依賴它);judge 同 findUndefinedUtilities。
 * judge 回 null(儀器失效)→ 回 null,呼叫端照實回報,不當成「沒有發現」。
 */
function scanSourceText({ ts, text, fileName, judge }) {
  const sourceFile = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, scriptKindOf(ts, fileName));
  const nodes = convertSource(ts, sourceFile, text);
  const rawOf = node => node.type === 'Literal' ? node.raw : node.value.raw;
  // 同檔先按首次出現順序問編譯器。只留各個字的結果，避免整檔所有出現位置同時佔記憶體。
  const verdicts = new Map();
  const batch = [];
  function flush() {
    const results = judge(batch.slice());
    if (!results) return false;
    for (const token of batch) {
      const verdict = results.get(token);
      if (!verdict) return false;
      verdicts.set(token, verdict);
    }
    batch.length = 0;
    return true;
  }
  for (const node of nodes) {
    for (const { token } of classTokens(rawOf(node), node)) {
      if (verdicts.has(token)) continue;
      verdicts.set(token, null);
      batch.push(token);
      if (batch.length === 256 && !flush()) return null;
    }
  }
  if (batch.length && !flush()) return null;
  // 仍由 ESLint 共用的判定逐字串檢查情境，保留原位置、順序與重複診斷。
  const findings = [];
  const lookup = () => verdicts;
  for (const node of nodes) {
    const rawText = rawOf(node);
    for (const { index, length, data } of findUndefinedUtilities(rawText, node, lookup)) {
      findings.push({ ...locOfIndex(node.loc.start, rawText, index), length, cls: data.cls });
    }
  }
  return findings;
}

module.exports = {
  isInClassContext,
  classTokens,
  locOfIndex,
  getOracle,
  findUndefinedUtilities,
  combineJudges,
  scanSourceText,
};
