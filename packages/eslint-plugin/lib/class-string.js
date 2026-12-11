'use strict';

/**
 * 共用 helper:走訪所有「可能是 className 的字串」+ per-line escape 註解檢查。
 *
 * 設計取捨(與 DS write-time hooks 同源,但 eslint 版要全量掃):
 * - 掃「所有」string Literal + TemplateElement(不只 JSX className)——
 *   涵蓋 cva() / cn() / clsx() / 先存變數再用等所有寫法。
 *   誤判風險極低:各 rule 的 regex 都要求 Tailwind class 專屬簽名
 *   (utility prefix + `-[...]` bracket / 完整 alias token / `--layout-space-` 前綴)。
 * - escape 註解與 hook 同一 marker(`@layout-space-magic-ok:` / `@token-registry-ok:`),
 *   同行或緊鄰上一行皆生效(對齊 check_layout_space_magic_numbers.sh 2026-06-03 修正
 *   ——JSX className 行無法放同行 `//`,必支援前一行 `{/* ... *\/}`)。
 */

/**
 * 建 escape 檢查器:回傳 `(line) => boolean`,line 上(同行或上一行)有含 marker 的
 * 註解即豁免。marker 為 falsy 時永遠回 false(該 rule 無自訂 escape)。
 */
function buildEscapeChecker(sourceCode, marker) {
  if (!marker) return () => false;
  const escapeLines = new Set();
  for (const comment of sourceCode.getAllComments()) {
    if (comment.value.includes(marker)) {
      // 註解本行 + 註解結束的下一行都視為被豁免(涵蓋同行註解與 disable-next-line 慣例)
      for (let l = comment.loc.start.line; l <= comment.loc.end.line + 1; l++) {
        escapeLines.add(l);
      }
    }
  }
  return (line) => escapeLines.has(line);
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

/**
 * 產生 rule visitor:對每個 string Literal / TemplateElement 呼叫
 * `findViolations(rawText, node)`,回報時自動處理 escape 行豁免 + loc。
 * 第二個參數 node 給需要看字串所在情境的規則用(no-undefined-tailwind-utility);只看字串本身的規則可以不理它。
 *
 * @param {import('eslint').Rule.RuleContext} context
 * @param {string|null} escapeMarker per-line escape 註解 marker(null = 無)
 * @param {string} messageId
 * @param {(rawText: string, node: object) => Array<{index: number, length?: number, data: object, messageId?: string}>} findViolations
 */
function createStringVisitors(context, escapeMarker, messageId, findViolations) {
  const sourceCode = context.sourceCode || context.getSourceCode();
  const isEscapedLine = buildEscapeChecker(sourceCode, escapeMarker);

  function check(node, rawText) {
    for (const { index, data, length, messageId: ownMessageId } of findViolations(rawText, node)) {
      const start = locOfIndex(node.loc.start, rawText, index);
      if (isEscapedLine(start.line)) continue;
      context.report({
        node,
        loc: {
          start,
          end: { line: start.line, column: start.column + (length || 1) },
        },
        messageId: ownMessageId || messageId,
        data,
      });
    }
  }

  return {
    Literal(node) {
      if (typeof node.value !== 'string') return;
      check(node, sourceCode.getText(node));
    },
    TemplateElement(node) {
      check(node, node.value.raw);
    },
  };
}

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

module.exports = {
  createStringVisitors,
  buildEscapeChecker,
  locOfIndex,
  isInClassContext,
  classTokens,
};
