// @internal — 格子錯誤(`cellErrors`)出錯那一刻怎麼唸:一次只有一格出錯 → 馬上唸那一格的訊息(`aria-live="assertive"` 區);
// 一次出現好幾格(匯入預覽、整張表一起驗證)→ 由 polite 區唸一句「N 格有錯」,不一則接一則打斷。
// 兩個都是表格前面恆掛著的播報區,不靠格裡的訊息:出錯的列還沒畫出來(只畫看得到的列)也唸得到,捲到那一列、捲出去再捲回來都不會再唸。
// 走到那一格仍聽得到內容:格的 `aria-describedby` 指向訊息。畫面不變。
// 規格:`../data-table.spec.md`「Cell errors」;閘:`scripts/gates/browser/data-table-invariants.mjs` I62。
// 依據:AG Grid 把新出現的錯誤送進播報區、不在格上掛 alert
// (https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/edit/utils/validationAnnouncements.ts#L206)。
// ────────────────────────────── 消費的 SSOT ──────────────────────────────
// - 這支不畫畫面:只有兩個播報區(藏起來的外框在 data-table.tsx `liveRegions`)與「這一次唸什麼」的判斷,沒有自己的顏色、尺寸、間距。
// - 播報字串:`DataTableLabels.cellErrorCount`(../../../lib/i18n),由呼叫端傳入;單格唸產品給的那一則訊息
// - 格錯誤的畫面與 `aria-describedby`:../data-table.spec.md「Cell errors」(表格的格自己畫)
import * as React from 'react'

type CellErrors = Record<string, string | string[]> | undefined

/** 播報晚一點才放進去:已帶文字才掛上的播報區讀屏多半不唸(同 SelectMenu/select-menu-removal-status.tsx),同一句話要先清掉才會再唸一次;200 毫秒 = AG Grid 合併播報的值
 * (https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-stack/src/core/baseAriaAnnouncementService.ts#L12-L55) */
const ANNOUNCE_DELAY_MS = 200

interface CellErrorSpeech {
  key: string
  /** 編輯中的格(`${rowId}__${columnId}`):那一格的訊息這時不在畫面上 */
  editing: string | null
  /** 有錯的格 → 訊息 */
  texts: ReadonlyMap<string, string>
  /** 只有一格出錯的那一次;換成新的物件 = 再唸一次 */
  single: { cell: string; text: string } | null
  /** 一次出現好幾格的那一次;換成新的物件 = 再唸一次 */
  batch: { count: number } | null
}

/** 一格的錯誤訊息,一則或多則都收成清單;沒有錯 = 空的。格裡畫的、整列的對齊、播報都照這一份判「有沒有錯」 */
export const errorMessagesOf = (error: string | string[] | null | undefined): string[] => (error == null ? [] : Array.isArray(error) ? error : [error])

const textsOf = (errors: CellErrors): Map<string, string> => new Map(
  Object.entries(errors ?? {})
    .filter(([, error]) => errorMessagesOf(error).length > 0)
    .map(([cell, error]) => [cell, Array.isArray(error) ? error.join('\n') : error]),
)

/** `cellErrors` 的鍵(`rowId:columnId`)→ 編輯中的格的寫法 */
const editingIdOf = (cell: string): string => {
  const at = cell.lastIndexOf(':')
  return `${cell.slice(0, at)}__${cell.slice(at + 1)}`
}

/**
 * 這一次唸什麼(純函式):新出現、或訊息換了的格兩格以上 = 一次出現好幾格;一格 = 單格出錯。
 * 編輯中的格先不唸(訊息不在畫面上);編完錯誤還在 → 訊息一樣也算這一格再出錯。
 */
function nextCellErrorSpeech(previous: CellErrorSpeech | null, key: string, errors: CellErrors, editing: string | null): CellErrorSpeech {
  const texts = previous?.key === key ? previous.texts : textsOf(errors)
  const reopened = previous && previous.editing !== editing ? previous.editing : null
  const changed = [...texts].filter(([cell, text]) => {
    const id = editingIdOf(cell)
    return id !== editing && (previous?.texts.get(cell) !== text || id === reopened)
  })
  if (changed.length > 1) return { key, editing, texts, single: null, batch: { count: texts.size } }
  // 只多一格時,前一句「N 格有錯」還沒唸就讓它唸完
  if (changed.length === 1) return { key, editing, texts, single: { cell: changed[0][0], text: changed[0][1] }, batch: previous?.batch ?? null }
  // 只有改好、沒有新的錯 → 那句過期,清掉;錯誤沒變(只是進出編輯)→ 留著
  const sameErrors = previous?.key === key
  const single = previous?.single ?? null
  return { key, editing, texts, single: single && texts.get(single.cell) === single.text ? single : null, batch: sameErrors ? previous.batch : null }
}

/**
 * @param errorsKey `cellErrors` 的內容壓成的字串(產品常寫行內物件,每次 render 都是新身分)
 * @param editingCellId 編輯中的格(`${rowId}__${columnId}`)
 * @returns 兩個恆掛著、自己不藏的播報區:跟排序播報區收在表格前面同一個 sr-only 外框裡(data-table.tsx `liveRegions`)
 */
export function useCellErrorAnnouncement(errors: CellErrors, errorsKey: string, editingCellId: string | null, sentence: (count: number) => string) {
  const [stored, setStored] = React.useState<CellErrorSpeech>(() => nextCellErrorSpeech(null, errorsKey, errors, editingCellId))
  let speech = stored
  // 沒有任何一格有錯時,進出編輯不必記(每一次編輯都多跑一次 render)
  if (speech.key !== errorsKey || (speech.texts.size > 0 && speech.editing !== editingCellId)) {
    // React「依上一次的 props 調整 state」
    speech = nextCellErrorSpeech(speech, errorsKey, errors, editingCellId)
    setStored(speech)
  }

  const { batch, single } = speech
  const [said, setSaid] = React.useState<Pick<CellErrorSpeech, 'batch' | 'single'>>({ batch: null, single: null })
  React.useEffect(() => {
    if (!batch && !single) return
    const timer = setTimeout(() => setSaid({ batch, single }), ANNOUNCE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [batch, single])

  return (
    <>
      {/* 不掛 role="alert":恆掛著的空 alert 會讓「頁面上有沒有警示」的查法(讀屏的地標清單、產品的測試)一律找到它;assertive 一樣馬上唸 */}
      <div aria-live="assertive" aria-atomic="true" data-cell-error-alert-region="">
        {single && said.single === single ? single.text : ''}
      </div>
      <div role="status" aria-live="polite" aria-atomic="true" data-cell-error-live-region="">
        {batch && said.batch === batch ? sentence(batch.count) : ''}
      </div>
    </>
  )
}
