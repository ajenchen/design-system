/**
 * @internal —— 連結三種樣子「擺錯位置」的判斷式(純函式;2026-12-11 BL-432 第 (4) 項)。
 *
 * 規則住 button.spec.md「連結的三種樣子」的「擺錯位置時的開發提醒」;本檔只放判斷與字句,不量畫面、不印字、不改排版
 * (量只為提醒 —— 垂直置中原則同一句話:量的結果不拿來改畫面)。量畫面(掛載後、只在開發模式與瀏覽器端)與印出
 * 在 ./link-placement-measure.ts,經 DS 開發提醒的唯一出口(BL-429 `lib/dev-warnings.ts` 的 dsDevWarn);四種都歸「寫錯」(甲類 misuse,不可認領)。
 *
 * 輸入直接是要保證的那件事(meta-patterns M37:不拿代理值):
 *   - 「在句子裡」= 同一行(跟連結的字垂直重疊的那一行)在它前面或後面有非空白的字;句子裡的連結一律該用句中連結 ②
 *     (button.spec.md 三列表「句子裡、前後有字」那一列不分樣子)—— 所以按鈕型連結放進句子也報(d,2026-12-11 linkcal 包補上,
 *     BL-432【剩餘】(4) 交實作者決定;見 button.spec.md 同一段);
 *   - 「按鈕型連結單獨放在內容裡、字沒對齊」= 同一行沒有別的按鈕、不在句子裡,而且字邊比同容器上一個區塊的字邊多縮的量
 *     = 它自己的留白(盒邊到字邊),容差 1px;靠終點擺的量右緣;置中或整寬的不報(字沒有要對齊的那條邊)。
 * 量不到(沒有上一個區塊)= 沒有可比的那條邊,不報 —— 用錯的定義本身就是「跟上一個區塊比」。
 *
 * 判定表與兩面對照組(弄壞會紅、正確不紅):scripts/gates/browser/button-variant-invariant.mjs R6。
 */

import type { DsDevWarningCode } from '@/design-system/lib/dev-warnings'

/** 連結的三種樣子:按鈕型(`<Button variant="link">`)/ 句中(`inline`)/ 獨立文字(`standalone`) */
export type LinkShape = 'button' | 'inline' | 'standalone'

/** 按鈕型連結在它那一行怎麼擺:靠起點 / 靠終點 / 置中 / 整寬 */
export type LinkAlignment = 'start' | 'end' | 'center' | 'fill'

/** 掛載後量到的位置(px 一律是畫面上的實量) */
export interface LinkPlacement {
  shape: LinkShape
  /** 同一行、在連結前面有沒有非空白的字 */
  textBefore: boolean
  /** 同一行、在連結後面有沒有非空白的字 */
  textAfter: boolean
  /** 同一行還有幾顆別的按鈕(含別的連結);只有按鈕型連結看這一欄 */
  otherButtonsOnLine: number
  /** 只有按鈕型連結看這一欄 */
  alignment: LinkAlignment
  /** 只有按鈕型連結看這一欄:字邊比同容器上一個區塊的字邊多縮進去幾 px(靠起點量左緣、靠終點量右緣,往內為正);沒有上一個區塊 = null */
  textIndent: number | null
  /** 只有按鈕型連結看這一欄:它自己的留白 = 盒邊到字邊的 px(靠起點量左、靠終點量右) */
  ownInset: number
}

/** 「多縮的量 = 自己的留白」的容差(BL-432 第 (4) 項 a:容差 1px) */
export const LINK_PLACEMENT_TOLERANCE_PX = 1

/**
 * 四種擺錯的代號。代號、類別(misuse)與說明只住出口的登記表(`lib/dev-warnings.ts` DS_DEV_WARNINGS);這裡逐一 `satisfies` 登記表的代號
 *(沒登記就編譯不過),型別 LinkPlacementCode 從這四個值推出來,不另寫一份聯集。
 */
const LINK_PLACEMENT_CODES = {
  aloneInContent: 'button/link-button-alone-in-content',
  buttonInSentence: 'button/link-button-in-sentence',
  standaloneInSentence: 'button/standalone-link-in-sentence',
  inlineOnOwnLine: 'button/inline-link-on-own-line',
} as const satisfies Record<string, DsDevWarningCode>

export type LinkPlacementCode = (typeof LINK_PLACEMENT_CODES)[keyof typeof LINK_PLACEMENT_CODES]

export interface LinkPlacementVerdict {
  code: LinkPlacementCode
  /** 建議改成哪一種 */
  use: 'standalone' | 'inline'
  /** 按鈕型連結的字多縮了幾 px(只有 a 有) */
  indent?: number
}

/** 擺錯了 → 回代號與建議;沒擺錯或判不了 → null */
export function judgeLinkPlacement(p: LinkPlacement): LinkPlacementVerdict | null {
  const textOnLine = p.textBefore || p.textAfter
  if (p.shape === 'standalone') {
    // b:獨立文字連結放進句子 —— 同一行前後有字 → 改句中連結(句中連結要有底線)
    return textOnLine ? { code: LINK_PLACEMENT_CODES.standaloneInSentence, use: 'inline' } : null
  }
  if (p.shape === 'inline') {
    // c:句中連結自己一行 —— 同一行前後都沒有字 → 改獨立文字連結
    return textOnLine ? null : { code: LINK_PLACEMENT_CODES.inlineOnOwnLine, use: 'standalone' }
  }
  // d:按鈕型連結放進句子 —— 同一行前後有字 → 改句中連結(句子裡的連結一律句中連結,三列表不分樣子)
  if (textOnLine) return { code: LINK_PLACEMENT_CODES.buttonInSentence, use: 'inline' }
  // a:按鈕型連結單獨放在內容裡(同一行沒有別的按鈕),字比上一個區塊多縮了自己的留白
  if (p.otherButtonsOnLine > 0) return null
  if (p.alignment === 'center' || p.alignment === 'fill') return null
  if (p.textIndent === null) return null
  return Math.abs(p.textIndent - p.ownInset) <= LINK_PLACEMENT_TOLERANCE_PX
    ? { code: LINK_PLACEMENT_CODES.aloneInContent, use: 'standalone', indent: p.textIndent }
    : null
}

/** 提醒的字句(寫出哪裡錯、改成什麼、規則住處) */
export function linkPlacementMessage(v: LinkPlacementVerdict): string {
  const rule = 'SSOT:button.spec.md「連結的三種樣子」。' // i18n-dev-only: 開發時提醒全文,只交給 dsDevWarn → console.warn(link-placement-measure.ts 呼叫端),正式建置整段被刪、不上畫面
  if (v.code === LINK_PLACEMENT_CODES.standaloneInSentence) {
    return `[DS Button] \`standalone\`(獨立文字連結,沒有底線)放在句子裡:同一行前後有字 → 改 \`inline\`(句中連結,有底線;句中連結只靠顏色跟前後文區分不合格)。${rule}` // i18n-dev-only: 同上
  }
  if (v.code === LINK_PLACEMENT_CODES.inlineOnOwnLine) {
    return `[DS Button] \`inline\`(句中連結)自己一行:同一行前後沒有字 → 改 \`standalone\`(獨立文字連結,沒有底線、字跟內文同一條邊)。${rule}` // i18n-dev-only: 同上
  }
  if (v.code === LINK_PLACEMENT_CODES.buttonInSentence) {
    return `[DS Button] 按鈕型連結(variant="link")放在句子裡:同一行前後有字 → 改 \`inline\`(句中連結:沒有高度與內距、有底線,字跟前後文同一條基線)。${rule}` // i18n-dev-only: 同上
  }
  const px = v.indent === undefined ? '' : ` ${Math.round(v.indent * 10) / 10}px`
  return `[DS Button] 按鈕型連結(variant="link")單獨放在內容裡:字比上一個區塊多縮了自己的留白${px},跟內文沒對齊 → 改 \`standalone\`(獨立文字連結);跟其他按鈕排成一組時才用按鈕型連結。${rule}` // i18n-dev-only: 同上
}
