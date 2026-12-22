'use strict';

/**
 * no-dynamic-tailwind-class
 *
 * 禁止「class 名本身含 ${...} 插值」的模板字串 Tailwind class,例如
 * `h-table-row-${size}` / `w-${col}` / `gap-${g}` / `py-${p}`。
 *
 * Why:Tailwind 靜態掃描器看不到插值後的完整 class 名 → **靜默不生成該規則**,
 * tsc / build / runtime 都不報錯,但畫面塌掉。實證:2026-07-09 DataTable
 * row-height regression(`h-table-row-${size}` → utility 消失 → row 塌 + 選取走位)。
 * 正解:用完整 literal class 對照表(`{ sm: 'h-table-row-sm', ... }[size]`)。
 *
 * 與 DS write-time hook `check_dynamic_tailwind_class.sh` 同源(hook 只擋 AI 寫入
 * 當下 diff;本 rule = editor 紅線 + CI 全量掃,補齊三處防線的後兩處)。
 *
 * 只鎖尺寸 / 間距 utility 前綴(h、w、min-h、max-h、min-w、max-w、size、gap、
 * space-x、space-y、p 系、m 系)—— 這些漏字面就直接塌版;`text-${x}` /
 * `bg-${x}` 等色彩不在此列(與 hook 同範圍)。
 *
 * 排除(插值是「值」不是 class 名,CSS var 真存在、fail-loud 另有機制):
 *   - arbitrary value 內:`h-[calc(${x})]` / `w-[var(--col-${i})]`
 *   - `var(...)` 內
 *
 * Escape:同行或緊鄰上一行 `// @dynamic-tailwind-allow: <理由>`(與 hook 同 marker)。
 */

const { buildEscapeChecker } = require('../lib/class-string');

// 尾端 = Tailwind 尺寸/間距 utility 前綴(class 邊界後起頭)→ 其後的 ${} 會完成 class 名。
// 邊界 = 字串頭 / 空白 / 反引號 / 引號 / 括號,確保是「一個 class 的開頭」而非別字中段。
const UTILITY_PREFIX_TAIL =
  /(?:^|[\s`'"([{])(?:min-h|max-h|min-w|max-w|space-[xy]|h|w|size|gap|p[xytblr]?|m[xytblr]?)-[a-z0-9-]*$/;

// 累積靜態文字結尾是否落在未閉合的 arbitrary value `[...]` 或 `var(...)` 內。
function insideArbitraryOrVar(text) {
  if (text.lastIndexOf('[') > text.lastIndexOf(']')) return true; // 未閉合 [ → arbitrary value 內
  if (text.lastIndexOf('var(') > text.lastIndexOf(')')) return true; // var( 未閉合
  return false;
}

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'class 名含 ${...} 插值的動態 Tailwind class(如 h-table-row-${size})— 靜態掃描看不到 → 靜默不生成規則 → 塌版。改用完整 literal class 對照表。與 check_dynamic_tailwind_class.sh 同源。',
      url: 'https://github.com/qijenchen/my-project/tree/main/packages/design-system/tools/eslint-plugin#no-dynamic-tailwind-class',
    },
    schema: [],
    messages: {
      dynamicClass:
        '動態 Tailwind class(class 名含 ${...} 插值)— Tailwind 靜態掃描看不到 → ' +
        '靜默不生成規則,build / runtime 不報錯但畫面塌掉(2026-07-09 DataTable ' +
        'h-table-row-${size} row 塌實證)。改用完整 literal class 對照表 ' +
        "(例:{ sm: 'h-table-row-sm', md: 'h-table-row-md', lg: 'h-table-row-lg' }[size])。" +
        '確非 class(CSS var 值等)→ 行尾加 // @dynamic-tailwind-allow: <理由>。',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode || context.getSourceCode();
    const isEscapedLine = buildEscapeChecker(sourceCode, '@dynamic-tailwind-allow');

    return {
      TemplateLiteral(node) {
        let acc = ''; // 累積到目前 expression 之前的所有靜態文字
        node.quasis.forEach((quasi, i) => {
          acc += quasi.value.raw;
          const expr = node.expressions[i];
          if (!expr) return; // tail quasi,其後無插值
          if (!insideArbitraryOrVar(acc) && UTILITY_PREFIX_TAIL.test(acc)) {
            const line = quasi.loc.end.line;
            if (!isEscapedLine(line)) {
              context.report({ node: expr, messageId: 'dynamicClass' });
            }
          }
          acc += '\0'; // expression 佔位:斷開 class 邊界,防跨插值誤連
        });
      },
    };
  },
};
