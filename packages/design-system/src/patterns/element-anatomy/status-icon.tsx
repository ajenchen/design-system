import { createLucideIcon, type LucideIcon } from 'lucide-react'

// ── 消費的 SSOT ──
// - tokens/color/color.spec.md（success / error / warning / info 四組）：淡底上用文字色、白底與灰底上用飽和色
// - spec: patterns/element-anatomy/item-anatomy.spec.md「狀態圖示」

/**
 * 狀態圖示 —— 成功、失敗、警告、資訊四顆實心圖示與它們的顏色,全 DS 只有這一份,產品也直接用。
 * 何時用實心、何時用線框、哪種底用哪個顏色 → `item-anatomy.spec.md`「狀態圖示」。
 *
 * 外緣跟 lucide 同一種圖示的線框版一樣大(線的外緣 = 半徑 10 + 線粗 1.75 的一半),換過去位置與大小不跳。
 * 勾、叉、驚嘆號是挖空的,露出後面的底色:淡底、實心底、亮暗主題都只給一個顏色,不用另外指定記號的顏色。
 */
function solidIcon(name: string, shape: string): LucideIcon {
  return createLucideIcon(name, [['path', { d: shape, fill: 'currentColor', stroke: 'none', fillRule: 'evenodd', key: 'shape' }]])
}

/** 成功、完成 */
export const StatusSuccessIcon = solidIcon('StatusSuccessIcon', 'M1.125 12a10.875 10.875 0 1 0 21.75 0a10.875 10.875 0 1 0 -21.75 0zM16.707 9.707L11.207 15.207A1 1 0 0 1 9.793 15.207L7.293 12.707A1 1 0 0 1 8.707 11.293L10.5 13.086L15.293 8.293A1 1 0 0 1 16.707 9.707z')
/** 失敗、錯誤 */
export const StatusErrorIcon = solidIcon('StatusErrorIcon', 'M1.125 12a10.875 10.875 0 1 0 21.75 0a10.875 10.875 0 1 0 -21.75 0zM12 10.586L14.293 8.293A1 1 0 0 1 15.707 9.707L13.414 12L15.707 14.293A1 1 0 0 1 14.293 15.707L12 13.414L9.707 15.707A1 1 0 0 1 8.293 14.293L10.586 12L8.293 9.707A1 1 0 0 1 9.707 8.293z')
/** 警告、提醒 */
export const StatusWarningIcon = solidIcon('StatusWarningIcon', 'M22.49 17.566L14.49 3.566A2.875 2.875 0 0 0 9.49 3.566L1.49 17.566A2.875 2.875 0 0 0 4 21.875H20A2.875 2.875 0 0 0 22.49 17.566zM13 9L13 13A1 1 0 0 1 11 13L11 9A1 1 0 0 1 13 9zM10.9 17a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z')
/** 資訊 */
export const StatusInfoIcon = solidIcon('StatusInfoIcon', 'M1.125 12a10.875 10.875 0 1 0 21.75 0a10.875 10.875 0 1 0 -21.75 0zM13 12L13 16A1 1 0 0 1 11 16L11 12A1 1 0 0 1 13 12zM10.9 8a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z')

/**
 * 狀態 → 圖示與顏色。
 * - `color`:圖示單獨說結果、站在白底或灰底上(檔案列、步驟清單、進度條)。只有成功與失敗會這樣出現。
 * - `colorOnSubtle`:站在同色淡底上(Alert)。
 * 旁邊有同色的字時跟字同色;站在實心底上跟底上的字同色(Toast)。
 */
export const STATUS_ICON = {
  success: { icon: StatusSuccessIcon, color: 'text-success', colorOnSubtle: 'text-success-text' },
  error: { icon: StatusErrorIcon, color: 'text-error', colorOnSubtle: 'text-error-text' },
  warning: { icon: StatusWarningIcon, colorOnSubtle: 'text-warning-text' },
  info: { icon: StatusInfoIcon, colorOnSubtle: 'text-info-text' },
} as const
