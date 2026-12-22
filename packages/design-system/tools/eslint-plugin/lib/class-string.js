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
  // 只認註解開頭(或區塊註解某一行開頭)的標記;說明文字裡提到的不算(與寫入檢查的共用判法同義,BL-289)
  const atStart = new RegExp(`^[ \\t]*(?:\\*[ \\t]*)?(?:@[a-z][a-z0-9-]*[ \\t]+)*${marker}(?![\\w-])`, 'm');
  for (const comment of sourceCode.getAllComments()) {
    if (atStart.test(comment.value)) {
      // 註解本行 + 註解結束的下一行都視為被豁免(涵蓋同行註解與 disable-next-line 慣例)
      for (let l = comment.loc.start.line; l <= comment.loc.end.line + 1; l++) {
        escapeLines.add(l);
      }
    }
  }
  return (line) => escapeLines.has(line);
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

  // contentOffset:rawText 第一個字離 node.loc.start 幾格(Literal 的 rawText 含開頭引號 = 0;TemplateElement 見下)。
  function check(node, rawText, contentOffset = 0) {
    const base = { line: node.loc.start.line, column: node.loc.start.column + contentOffset };
    for (const { index, data, length, messageId: ownMessageId } of findViolations(rawText, node)) {
      const start = locOfIndex(base, rawText, index);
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
      // ESLint 的 TemplateElement(espree / typescript-estree)位置從分隔符算起(開頭的 ` 或 ${…} 的 }),
      // value.raw 從下一格開始:不補這一格,template 裡的違規欄位會早一格(BL-431 兩條路徑逐格對照時抓到)。
      check(node, node.value.raw, 1);
    },
  };
}

// ── class 情境判斷(no-undefined-tailwind-utility 用;前三條規則靠專屬簽名不需要)──────────────
// 判定(isInClassContext / classTokens)與字串位置換算(locOfIndex)唯一住在 @qijenchen/design-system 出貨的
// tailwind-utility.cjs(消費端 governance:check 讀同一份,BL-431);這裡轉出,舊的 require 路徑照用。
const { isInClassContext, classTokens, locOfIndex } = require('./ds-tailwind-utility');

module.exports = {
  createStringVisitors,
  buildEscapeChecker,
  locOfIndex,
  isInClassContext,
  classTokens,
};
