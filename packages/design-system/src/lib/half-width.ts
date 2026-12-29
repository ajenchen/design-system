/**
 * @internal 讀使用者打的數字、日期之前,先把全形字換成半形(「１２３」「．」「－」「，」「／」「：」),「。」當小數點。只換這一段字:整串 `normalize('NFKC')` 會把「5²」讀成 52。
 * 別家同樣認全形:React Aria `NUMBERING_SYSTEMS` 有 `fullwide`(https://unpkg.com/@internationalized/number@3.6.10/src/NumberParser.ts 第 28 行)、
 * Base UI(https://unpkg.com/@base-ui/react@1.10.0/number-field/utils/parse.js 第 19、30、42 行);「。」照 rc input-number(https://unpkg.com/@rc-component/input-number@1.8.1/es/InputNumber.js 第 329 行)。
 */
export const toHalfWidth = (text: string): string => text.replace(/[\uff01-\uff5e]/g, (char) => char.normalize('NFKC')).replace(/\u3002/g, '.')
