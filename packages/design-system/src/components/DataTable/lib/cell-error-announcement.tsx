// @internal — 格子錯誤(`cellErrors`)怎麼唸:一次只有一格出錯 → 那一格的訊息是 `role="alert"`,馬上唸;
// 一次出現好幾格(匯入預覽、整張表一起驗證)→ 那幾格不掛 `alert`,改由一個 polite 區唸一句「N 格有錯」,不一則接一則打斷。
// 走到那一格仍聽得到內容:格的 `aria-describedby` 指向訊息,跟掛不掛 `alert` 無關。畫面不變。
// 規格:`../data-table.spec.md`「Cell errors」;閘:`scripts/gates/browser/data-table-invariants.mjs` I62。
// 依據:AG Grid 把新出現的錯誤合併後送進一個 polite 區、不用 alert
// (https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/edit/utils/validationAnnouncements.ts#L206)。
// ────────────────────────────── 消費的 SSOT ──────────────────────────────
// - 這支不畫畫面:只有一個 `role="status"` 的播報區(藏起來的外框在 data-table.tsx `liveRegions`)與「哪幾格掛 alert」的判斷,沒有自己的顏色、尺寸、間距。
// - 播報字串:`DataTableLabels.cellErrorCount`(../../../lib/i18n),由呼叫端傳入
// - 格錯誤的畫面與 `aria-describedby`:../data-table.spec.md「Cell errors」(表格的格自己畫)
import * as React from 'react'

type CellErrors = Record<string, string | string[]> | undefined

/** 播報晚一點才放進去:已帶文字才掛上的 polite 區讀屏多半不唸(同 SelectMenu/select-menu-removal-status.tsx);200 毫秒 = AG Grid 合併播報的值
 * (https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-stack/src/core/baseAriaAnnouncementService.ts#L12-L55) */
const ANNOUNCE_DELAY_MS = 200

interface Spoken {
  key: string
  /** 有錯的格 → 訊息 */
  texts: ReadonlyMap<string, string>
  /** 跟別格一起出現、不掛 `alert` 的格 */
  quiet: ReadonlySet<string>
  /** 一次出現好幾格的那一次;換成新的物件 = 再唸一次 */
  batch: { count: number } | null
}

const textsOf = (errors: CellErrors): Map<string, string> => new Map(
  Object.entries(errors ?? {})
    .filter(([, error]) => error != null && (!Array.isArray(error) || error.length > 0))
    .map(([cell, error]) => [cell, Array.isArray(error) ? error.join('\n') : error]),
)

/** 新出現、或訊息換了的格:兩格以上 = 一次出現好幾格;一格 = 單格出錯,照舊 `alert` */
function nextSpoken(previous: Spoken | null, key: string, errors: CellErrors): Spoken {
  const texts = textsOf(errors)
  const changed = [...texts].filter(([cell, text]) => previous?.texts.get(cell) !== text).map(([cell]) => cell)
  const quiet = new Set([...(previous?.quiet ?? [])].filter((cell) => texts.has(cell)))
  for (const cell of changed) {
    if (changed.length > 1) quiet.add(cell)
    else quiet.delete(cell)
  }
  // 只多一格時,前一句還沒唸就讓它唸完;只有改好、沒有新的錯 → 那句過期,清掉
  const batch = changed.length > 1 ? { count: texts.size } : changed.length === 1 ? previous?.batch ?? null : null
  return { key, texts, quiet, batch }
}

/**
 * @param errorsKey `cellErrors` 的內容壓成的字串(產品常寫行內物件,每次 render 都是新身分)
 * @param editingCellId 編輯中的格(`${rowId}__${columnId}`):改過的格之後再出錯就是單格出錯,訊息一樣也要唸
 * @returns `quietCells` 不掛 `alert` 的格;`liveRegion` 恆掛著、自己不藏:跟排序播報區收在表格前面同一個 sr-only 外框裡(data-table.tsx `liveRegions`)
 */
export function useCellErrorAnnouncement(errors: CellErrors, errorsKey: string, editingCellId: string | null, sentence: (count: number) => string) {
  const [stored, setStored] = React.useState<Spoken>(() => nextSpoken(null, errorsKey, errors))
  let spoken = stored
  if (spoken.key !== errorsKey) spoken = nextSpoken(spoken, errorsKey, errors)
  const edited = editingCellId == null ? undefined : [...spoken.quiet].find((cell) => {
    const at = cell.lastIndexOf(':')
    return editingCellId === `${cell.slice(0, at)}__${cell.slice(at + 1)}`
  })
  if (edited !== undefined) spoken = { ...spoken, quiet: new Set([...spoken.quiet].filter((cell) => cell !== edited)) }
  // 在這一次繪製就定案(React「依上一次的 props 調整 state」):`alert` 掛上再拿掉,讀屏已經唸了
  if (spoken !== stored) setStored(spoken)

  const { batch, quiet } = spoken
  const [said, setSaid] = React.useState<Spoken['batch']>(null)
  React.useEffect(() => {
    if (!batch) return
    const timer = setTimeout(() => setSaid(batch), ANNOUNCE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [batch])

  return {
    quietCells: quiet,
    liveRegion: (
      <div role="status" aria-live="polite" aria-atomic="true" data-cell-error-live-region="">
        {batch && said === batch ? sentence(batch.count) : ''}
      </div>
    ),
  }
}
