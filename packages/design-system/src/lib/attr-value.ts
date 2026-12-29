/**
 * @internal — 把 id 放進屬性選擇器的引號裡:`[data-cell-id="${attrValue(id)}"]`。只能放在引號裡,不能接在 `#`、`.` 後面。
 * 不用 `CSS.escape`:產品單元測試的環境(jsdom)沒有 `CSS`,呼叫就報錯、整棵畫面被卸載。英數以外一律寫成十六進位,
 * 不能只加反斜線:反斜線接換行是「接續行」,會被整個吃掉,`金額⏎(未稅)` 就對到隔壁的 `金額(未稅)`。
 */
export const attrValue = (value: string) => `${value}`.replace(/\W/gu, (c) => `\\${c.codePointAt(0)!.toString(16)} `)
