let format: Intl.NumberFormat | undefined
/**
 * @internal — 句子裡的數字:四位數起加千分位逗號(5370 → 5,370)。DS 中文預設字裡每一個數字都經這一支;英文字表同一條(`i18n/en-us.ts` 的 `n()`)。
 * 固定 zh-TW:預設字是中文,不跟著瀏覽器語系變。頁碼按鈕不加(Microsoft「Don't use commas in page numbers」,
 * https://learn.microsoft.com/en-us/style-guide/numbers )。週數也是編號不是數量,不加,寫 `String(…)`【AI 推導 2026-12-29】(公司週累計到 1024 = 「第 1024 週」,跟畫面上的數字一樣)。user 2026-12-23 看「中文介面的大數字要不要加逗號」的圖回「加，現在做一做」(BL-875)。
 */
export const formatCount = (value: number) => (format ??= new Intl.NumberFormat('zh-TW')).format(value)
