import * as React from 'react'
import { Paperclip, Download, RotateCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { Button } from '@/design-system/components/Button/button'
import { ProgressBar } from '@/design-system/components/ProgressBar/progress-bar'
import { ItemContent, ItemPrefix, ItemSuffix, ROW_END_BLOCK_WHEN_DESCRIBED } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { STATUS_ICON } from '@/design-system/patterns/element-anatomy/status-icon'
import { STACK_GAP_PX } from '@/design-system/tokens/uiSize/stack-gap'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import { RowActions, canCollapseActions } from '@/design-system/patterns/action-bar/_plain-actions'
import { ROW_OWN_CLICK, pressLandedInDom, pressLandedOnInner } from '@/design-system/lib/pointer-press'
import { fileTypeIcon } from '@/design-system/lib/file-type-icon'

/**
 * FileItem — 檔案顯示 / 上傳進度
 *
 * Typography: 兩 mode 統一 scanning — text-body (14px) + leading-compact (1.3)(詳 spec「Typography」段,2026-04-23)
 *
 * 兩種 mode（精簡 vs 完整內容呈現）:
 *
 * compact（★ default）: Paperclip 16px 在左。右側 content + bar。
 *   padding 詳 spec「Padding」表(form: px-3 py-2;surface=upload-manager: 列自帶左右 loose、上下 tight/2,
 *   面板 body 左右 0 —— 2026-09-25 待辦總帳 B12,可點的列滑過底色鋪到面板邊)。
 *   description 只有 error 才顯示。
 *   bar 跟文字左邊對齊（在 icon 右邊的 column 內）。
 *
 * rich: Avatar 48px square 在左（顯示檔案內容縮圖;沒有縮圖或載入失敗 → 那種檔案的圖示,不寫字）。右側 content + bar。
 *   多行 description（size / status message）。
 *   有 bar → justify-between（bar 底部對齊 avatar;item-anatomy.spec.md「前綴比兩行字高」那一節的例外,file-item.spec.md「Rich Avatar 對齊的明文例外」）
 *   無 bar → justify-center（文字垂直置中對齊 avatar;item-anatomy.spec.md「前綴比兩行字高:字對前綴置中」:48 縮圖比兩行字高）
 *   列尾(百分比 / 狀態 / 動作鈕):有說明 → 對「檔名一行 + 間距 + 說明一行」的中間(2026-12-09 user 定);縮圖照舊靠上。
 *
 * status 可選。不傳 = 已上傳檔案（無 bar，可點擊下載）。
 * onClick → cursor-pointer + 滑過底色(只有點了會有反應的才加,依平常底色配對;詳 spec「滑過」段,待辦總帳 B12)。
 */

// 上傳狀態 → ProgressBar 的 status:uploading=inProgress(藍) / completed=success(綠) / error=error(紅)。
// 結束後的圖示也用這個名字讀 STATUS_ICON(TreeView 步驟結果讀同一份)。
const PROGRESS_STATUS_MAP = {
  uploading: 'inProgress',
  completed: 'success',
  error: 'error',
} as const

const AVATAR_SIZE = 48
const ICON_PX = 16

/** 收得起來的列:文字一欄(最窄 = KeepWide 那一格)、列尾一欄(先拿到全寬,不夠時縮) */
const KEEP_ROOM_COLUMNS = { gridTemplateColumns: 'minmax(min-content, 1fr) minmax(0, max-content)' } // 只有這裡用,寫在行內(省一條全站樣式)
/**
 * 文字那一欄最窄留多寬:一串看不見的字(說明一行的寬、最多 4rem;沒有說明 = 檔名、最多 2em),疊在文字那一格、高 0。
 * 字用 CSS 畫,不進 DOM 文字(讀屏、測試找字只看到真的那一個;同 data-table-filter-group.tsx 的 fit)。
 * 說明不是純文字時讀不到有多寬 → 用一串一定超過上限的字 = 留滿 4rem。
 * `justifySelf`:這一格自己的寬就是要留的寬(不寫會被撐到 4rem)。列尾那一排拿它算放得下幾顆(`_plain-actions.tsx` `roomOf`)。
 */
const KeepWide = ({ text, description }: { text: React.ReactNode; description: boolean }) => (
  <span
    aria-hidden
    className={cn('invisible col-start-1 row-start-1 h-0 overflow-hidden whitespace-nowrap before:content-[attr(data-fit)]', description && 'text-[length:var(--font-caption-size)]')}
    style={{ maxWidth: description ? '4rem' : '2em', justifySelf: 'start' }}
    data-fit={typeof text === 'string' || typeof text === 'number' ? text : 'M'.repeat(16)}
  />
)
/**
 * 卡片最外層:收掉的那幾顆有多寬就補多寬,整張卡要的寬一直是全部攤開那麼寬 —— 不補的話,放在依內容決定寬度的容器裡,收了就跟著變窄,外面再放寬也放不回來。
 * 墊片跟工具列同一條(styles/base.css `data-action-bar-room`),寬由列尾那一排改寫,起點 0;間隔 = 這一層的 gap-2。
 */
const KEEP_FOLDED_ROOM = { 'data-action-bar-room': '' }
const KEEP_FOLDED_STYLE = { '--action-bar-room': '0px', '--action-bar-gap': '0.5rem' } as React.CSSProperties

export interface FileItemProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  name: string
  /**
   * 兩種呈現 mode（精簡 vs 完整）：
   * - `compact`（預設）：paperclip + filename 單行 inline
   * - `rich`：縮圖 + 檔名 + size + status + progress 的完整 card 呈現
   */
  mode?: 'compact' | 'rich'
  /**
   * 清單所在的 surface context（2026-06-03 codify rich-borderless）：
   * - `form`（預設）：rich = border card（自立輪廓）
   * - `upload-manager`：rich = **無邊框**（面板自身已是容器，
   *   card border 多餘 = 雙層容器）；avatar 作每筆 item 視覺邊界。compact 的進度條/灰底不受 surface 影響
   *   （由 status 決定）。
   * surface-driven（非 status-driven）：避免 form 內 rich 上傳中變無邊框、存好變 card 的邊框閃爍。
   * 列間 gap 由 List wrapper canonical 決定(form rich 8px / form compact 4px / upload-manager 0 —— 列自帶上下 tight/2,
   * 列間 ink 距仍 12,2026-09-25 待辦總帳 B12;見 spec)。
   */
  surface?: 'form' | 'upload-manager'
  status?: 'uploading' | 'completed' | 'error'
  progress?: number
  /** rich mode: 檔案大小、狀態訊息。compact: 只有 error 才顯示。 ReactNode 支援 inline clickable link(如「查看紀錄」)。 */
  description?: React.ReactNode
  thumbnailSrc?: string
  /**
   * 列尾的動作鈕:直接給 `<Button variant="text" size="xs" iconOnly>`(可包 Fragment)。放不下時從最後一顆起收進末端「⋯」;
   * 外面包了一層、或不是 `<Button>` 的照原樣畫、不收(file-item.spec.md「Actions」)。
   */
  actions?: React.ReactNode
  onClick?: () => void
  /** 整列 primary action 的 accessible name；沒傳 → I18nProvider `file-item.actionAriaLabel(name)` → 預設 `開啟 {name}`。 */
  actionAriaLabel?: string
  /**
   * Hover 動作(passive 狀態 icon 變互動 button 的 UX):
   * - `onDownload`:有值時,`status="completed"` 的綠 ✓ icon 在 row hover 時
   *   換成 Download ↓ button;click 觸發 onDownload。無值保持 passive 綠 ✓。
   * - `onRetry`:有值時,`status="error"` 的紅 ✗ icon 在 row hover 時換成 RotateCw ⟲
   *   button;click 觸發 onRetry。無值保持 passive 紅 ✗。
   *
   * 靜止是 passive 狀態 → hover 變 action,
   * 使用者知道檔案狀態且能立即行動。
   */
  onDownload?: () => void
  onRetry?: () => void
}

// ── compact 進度條的左右位置(單一來源)──
// 進度條本身(下方 compact 分支)與焦點框的挖空(fileItemRingCutoutStyle)都從這裡取,內距一改兩者一起動
// (2026-06-03 圖五 bug:bar 的 left / right 寫死、內距一改就對不齊)。
//   left = 內距 + icon + gap-2(0.5rem)→ 對齊 label 首字;right = 內距 → 收在列內緣。
function compactBarInset(surface: FileItemProps['surface']) {
  const padX = fileItemRowPadX(surface)
  return { padX, left: `calc(${padX} + ${ICON_PX}px + 0.5rem)`, right: padX }
}

// ── 列的左右內距(單一來源)──
// rich 與 compact 兩種列的 paddingInline、compact 進度條的左右位置、列尾後綴與內容的最小距離(ItemSuffix rowPaddingEnd)都讀這一份。
//   form:左右 12px(2026-11-29 前 rich 列寫在 class `px-3`,與這裡的 12px 是兩份、剛好相等)。
//   upload-manager(2026-09-25 待辦總帳 B12):左右 loose(= 原本面板給的值,文字 x 不變)。
function fileItemRowPadX(surface: FileItemProps['surface']) {
  return surface === 'upload-manager' ? 'var(--layout-space-loose)' : '12px'
}

/**
 * 焦點框在進度條兩端留的縫(px)= DS 通用的「疊在一起的兩樣東西」之間的縫(`tokens/uiSize/stack-gap.ts`,
 * 全域外描邊的 outline-offset、頭像堆疊的縫、步驟條外圈的縫都是同一個 token)。
 */
const BAR_RING_GAP_PX = STACK_GAP_PX

/**
 * @internal
 * 焦點框的「框圖層」:與列同形同大的 `::before`(file-item.spec.md「焦點框 × 貼著列底的進度條」)。
 * 只在**列底貼著進度條**時用 —— form 的 compact 列有 status 時。upload-manager 的進度條離列底 tight/2、
 * rich 的進度條在內容區,都碰不到框,照舊把框畫在列上。
 * 為什麼要另一層:進度條住在列裡。框若畫在列上,列是進度條的祖先,遮罩會連進度條一起挖掉;
 * 畫在 `::before` 上,遮罩只挖框。層疊不變:`::before` 是第一個定位子層,進度條(absolute)仍畫在它上面;
 * 而且洞裡根本沒有框,進度條與框誰畫在上面都不影響結果(CSS UI 4 把 outline 的疊放順序留給瀏覽器自己決定,
 * 「The stacking of the rendering of these outlines is explicitly left up to implementations」)。
 * 這裡只有位置與遮罩,**不含觸發條件**:FileItem 自己的列由整列隱形鈕觸發、FileUpload 的清單列由列自己的
 * `:focus-visible` 觸發,各自在使用端寫。線寬、顏色、往內 2px、圓角全部照舊來自 `focus-ring-inset`
 * (`ds-canonical/references/focus-canonical.md`「框怎麼畫」),不是第四種幾何。
 */
export const FILE_ITEM_RING_LAYER_CLASS =
  'before:absolute before:inset-0 before:rounded-[inherit] before:pointer-events-none before:[mask:var(--file-item-ring-cutout)]'

/**
 * @internal
 * 框圖層的遮罩(`--file-item-ring-cutout`)。列底沒有貼著進度條時回 `undefined` —— 呼叫端據此照舊把框畫在列上。
 * 遮罩 = 三塊保留區的聯集:上半部整條 + 左段 + 右段。挖掉的是「進度條那一段(兩端各多 BAR_RING_GAP_PX)的下半部」,
 * 框在那個範圍裡只有底邊,所以挖掉的只有底邊那一段。露出來的是**真正在後面的東西**(列自己的滑過色、卡片、面板、頁面),
 * 不需要知道底色是什麼(與 `avatar.tsx` 頭像堆疊「挖空,不是外圈」同一個理由:深色的 `--surface` 本身半透明,
 * 墊任何固定底色都會在某種容器上錯色)。
 */
export function fileItemRingCutoutStyle({
  mode = 'compact',
  surface = 'form',
  status,
}: Pick<FileItemProps, 'mode' | 'surface' | 'status'>): React.CSSProperties | undefined {
  if (mode !== 'compact' || surface === 'upload-manager' || !status) return undefined
  const { left, right } = compactBarInset(surface)
  const keep = 'linear-gradient(#000 0 0)' // 遮罩只看不透明度;顏色無意義
  return {
    ['--file-item-ring-cutout' as string]:
      `${keep} top / 100% 50% no-repeat, ` +
      `${keep} left / calc(${left} - ${BAR_RING_GAP_PX}px) 100% no-repeat, ` +
      `${keep} right / calc(${right} - ${BAR_RING_GAP_PX}px) 100% no-repeat`,
  }
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const FileItem = React.forwardRef<HTMLDivElement, FileItemProps>(
  (
    {
      name,
      mode = 'compact',
      surface = 'form',
      status,
      progress = 0,
      description,
      thumbnailSrc,
      actions,
      onClick,
      actionAriaLabel: actionAriaLabelProp,
      onDownload,
      onRetry,
      className,
      // 外面傳進來的 style(產品自己給的,或 ContextMenuTrigger asChild 經 Slot 合進來的 WebkitTouchCallout)要跟列自己的版面合併,
      // 不得留在 ...props 裡:那樣展開時會整個取代下方列自己的 style,左右內距消失(0.1.0-beta.158 起右鍵選單範例的檔案列就是這樣)
      style,
      ...props
    },
    ref,
  ) => {
    // 讀屏字(都帶檔名):prop → I18nProvider `file-item.<鍵>` → DS 預設
    const { t } = useI18n()
    const actionAriaLabel = actionAriaLabelProp ?? t('file-item', 'actionAriaLabel', (fileName: string) => `開啟 ${fileName}`)(name)
    const isRich = mode === 'rich'
    const hasStatus = !!status
    const statusConfig = status && status !== 'uploading' ? STATUS_ICON[PROGRESS_STATUS_MAP[status]] : null
    const progressWidth = status === 'completed' ? 100 : progress

    // compact 只有 error 才顯示 description
    const showDesc = isRich ? !!description : (status === 'error' && !!description)

    // 滑過底色(2026-09-25 待辦總帳 B12;取代 2026-04-23「FileItem 永不顯示 hover-bg」)。
    // user 原話:「要點了會有反應的才加，並確保加上去之後不會有任何視覺奇怪的地方，且按鈕的互動樣式也是自然疊加上去吧？用再亮一層這樣的措辭是否不夠精準？」
    // → 只有傳了 onClick 的列 / 卡才有滑過底色;沒傳就沒有(✓→下載鈕的換位照舊,那顆鈕有自己的滑過色)。
    // 換上什麼色依「平常底色」配對(tokens/color/color.spec.md「Hover 換色配對總則」),直接寫在下方各 mode 的 cn() 裡、
    // 跟靜止底同一次呼叫 —— scripts/gates/static/hover-own-pair-invariant.mjs 才看得到這一對:
    //   rich + form 卡片 bg-surface(「底」)→ 底不換,疊一層「bg-interaction-hover」
    //   compact 小膠囊 bg-secondary → 換成自己的下一階 「bg-secondary-hover」
    //   透明的列(compact 有進度條、upload-manager 的列)→ 換成 bg-neutral-hover
    // 不加按住(active:)那一階:列按下不深一階(user 2026-09-25「不用吧？通常只有按鈕才這樣做吧？」,待辦總帳 N4;規則在 file-item.spec.md「滑過」)。
    // 列內按鈕(刪除、✓→下載)滑過時換上自己的 neutral-hover(半透明),自然疊在列的滑過色上,不寫特例
    // (color.spec.md「巢狀滑過」段)。
    const isUploadManager = surface === 'upload-manager'

    // 消費 ProgressBar 元件(SSOT);不再自 roll bar。
    // compact mode 用 2px(極密集 row layout),rich mode 用預設 4px。這是 FileItem
    // 私有 composition 細節；ProgressBar 公開 API 維持單一 4px、沒有 height/size 軸。
    // a11y(2026-04-25 axe aria-progressbar-name):aria-label 用 file name 作 context。
    const progressBar = hasStatus ? (
      <ProgressBar
        value={progressWidth}
        status={PROGRESS_STATUS_MAP[status!]}
        className={isRich ? undefined : '!h-0.5'}
        aria-label={t('file-item', 'uploadProgress', (fileName: string) => `${fileName} 上傳進度`)(name)}
      />
    ) : null

    // 列尾對哪裡(row-suffix.spec.md「列後面的東西:三個位置」;file-item.spec.md「Suffix 24px 閾值」):
    //   compact(小圖示的列)→ 一行高、對檔名那一行(ItemSuffix 預設);
    //   rich(48 縮圖 = 大前綴)+ 有說明 → 對「檔名一行 + 間距 + 說明一行」的中間(2026-12-09 user 定;說明換成兩行以上也留在前兩行中間);
    //   rich 沒有說明 → 對檔名那一行。列尾放的東西都 ≤ 24px(百分比字、16 的狀態圖示、Button xs)。

    // Status slot 幾何(2026-04-23 user 統一):rich + compact 都用 `var(--field-height-xs)`(24)
    // 容器,裡面 Button xs iconOnly variant="text"。
    // Compact 不影響 row 高度 = ItemSuffix 是一行高格子(styles/base.css `line-slot`),24 的容器在格子裡
    // 置中溢出、不撐高列(同 compact row 內容高),視覺與命中區仍 24(命中 ≡ 可視,見
    // ds-canonical/references/hit-area-canonical.md;2026-09-24 把原文的「touch target」正名為命中區)。
    const slotHw = 'var(--field-height-xs)'

    // 列尾按鈕(狀態格的換位鈕 + actions)的焦點框往內畫的唯一情形(BL-179;file-item.spec.md「焦點框 × 貼著列底的進度條」→「列尾按鈕」):
    // compact 列有 status(列底有進度條)而且只有檔名一行(沒有說明)—— 列尾對齊的那一行就是緊貼進度條的那一行,
    // 鈕底到進度條頂 3.09px < 4(form / upload-manager 兩種 surface 實測相同),往外 4px 的框會壓到進度條;
    // 進度條在上傳中的列是正當障礙(拿掉畫面就壞)→ 往內(ds-canonical/references/focus-canonical.md「問題二」)。
    // 有說明(compact 只有錯誤說明)時列尾在第一行、離進度條 20.69px;rich 的列尾離進度條 14.11px → 兩者照全域往外。
    const rowEndAboveBar = !isRich && hasStatus && !showDesc

    const hoverAction =
      status === 'completed' && onDownload ? { icon: Download, onClick: onDownload, label: t('file-item', 'download', (fileName: string) => `下載 ${fileName}`)(name) } :
      status === 'error' && onRetry        ? { icon: RotateCw, onClick: onRetry,    label: t('file-item', 'retry', (fileName: string) => `重試 ${fileName}`)(name) } :
      null
    // 用鍵盤按了、狀態跟著換掉(重試 → 傳送中):鈕留在原處當「可聚焦的停用」,焦點離開才收(file-item.spec.md「用鍵盤按重試」)
    const [pressed, setPressed] = React.useState<typeof hoverAction>(null)
    const slotAction = hoverAction ?? pressed

    const statusSlot = statusConfig || slotAction ? (
      <span
        className="relative inline-flex items-center justify-center shrink-0"
        style={{ width: slotHw, height: slotHw }}
      >
        {/* Passive 狀態 icon:預設可見;若有 hover-swap,row-hover 時瞬間隱藏、換上操作鈕(不淡出;
            tokens/motion/motion.spec.md「hover 回饋不做過渡」,2026-09-26 延伸到滑過才出現的按鈕,待辦總帳 L9 / N4(3)) */}
        {statusConfig && <statusConfig.icon
          size={ICON_PX}
          className={cn(
            'shrink-0',
            statusConfig.color,
            // 2026-07-05 D4:鍵盤 focus 同步觸發 swap(:has(:focus-visible),對齊 item-anatomy SUFFIX_HOVER_REVEAL_BY_GROUP SSOT)
            slotAction && 'group-hover/row:opacity-0 group-has-[:focus-visible]/row:opacity-0',
          )}
          aria-hidden
        />}
        {/* Active action:row-hover 時瞬間出現(不淡入,同上;rich + compact 同 Button xs 統一) */}
        {slotAction && (
          <Button
            variant="text"
            size="xs"
            iconOnly
            startIcon={slotAction.icon}
            aria-label={slotAction.label}
            disabled={!hoverAction}
            onClick={(e) => { setPressed(e.currentTarget.matches(':focus-visible') ? slotAction : null); slotAction.onClick() }}
            onBlur={() => setPressed(null)}
            className="absolute inset-0 opacity-0 group-hover/row:opacity-100 group-has-[:focus-visible]/row:opacity-100"
          />
        )}
      </span>
    ) : null

    // 2026-07-16 dim 39/DA3:消費 ItemSuffix primitive(照 Notice 2026-06-15 已遷模式)。
    // ItemSuffix base geometry(一行高格子 line-slot + shrink-0 ml-auto gap-2)= 原手刻
    // div 的 flex items-center gap-2 shrink-0 h-[1lh];多出的 ml-auto 為 no-op(左鄰
    // ItemContent 是 flex-1,已把 suffix 推到右緣)→ 像素相等。hoverReveal 預設 false,
    // 不干擾本檔自有的 statusSlot hover-swap 機制(group-hover/row 系)。
    // 2026-12-09:rich + 有說明時對齊盒改成兩行字的高(下方 ROW_END_BLOCK_WHEN_DESCRIBED);其餘仍是一行高。
    // 列尾的動作鈕放不下時收進末端「⋯」(file-item.spec.md「Actions」的「放不下時收進「⋯」」;哪些收、選單項照什麼 = bulk-action-bar.spec.md「寬度邊界」同一份)。
    // 「放不下」= 檔名底下那行(檔案大小)要折行了:文字欄的下限 = 說明一行的寬、最多 4rem(長句照舊折行),檔名不算在內(照舊先縮)。
    // 沒有那一行時改看檔名:至少留 2em = 一個字加刪節號。
    // 沒有收得起來的鈕(產品外面包了一層、只有一顆圖示鈕)→ 原樣畫,列尾照舊不縮。
    // 動作那一格最窄留一顆「⋯」的寬:寬是 0 時收合量不到,會整排留著。
    const actionNodes = flattenChildren(actions)
    const collapses = canCollapseActions(actionNodes)
    const suffix = (
      <ItemSuffix
        // 列的右端後綴:與檔名 / 說明的最小距離 = 列的右內距(2026-11-29 user;row-suffix.spec.md「列的右端後綴與內容的最小距離」)。
        // 值 = fileItemRowPadX:rich 與 compact 兩種列的 paddingInline 都讀同一份
        rowPaddingEnd={fileItemRowPadX(surface)}
        className={cn(
          // rich:縮圖在內容外一層(不是排在前面的 `<ItemPrefix align="block">`),ItemSuffix 自己看不到這是大前綴的列 → 由這裡告訴它。
          // 公式仍只住 item-anatomy.tsx(PREFIX_BLOCK_FORMULA);列高不變(說明存在時內容本來就 ≥ 這個高)
          isRich && ROW_END_BLOCK_WHEN_DESCRIBED,
          // 24 的鈕(Button xs)不另加負外距:ItemSuffix 已是一行高格子(styles/base.css `line-slot`),鈕置中溢出、不撐高列
          //(element-anatomy.spec.md「第一行中線」;0.1.0-beta.168 前這裡多寫一份 「my-[calc((1lh-…)/2)]」,拿掉前後實量 0 差)。
          // 緊貼進度條的那一行 → 列尾每一顆鈕的焦點框往內(見上方 rowEndAboveBar;外層元件承擔往內的決定,
          // 鈕本身維持預設往外 —— focus-canonical.md「同一個底層元件被另一個元件放進貼邊的位置」,寫法同 tag.tsx 頭像槽)
          rowEndAboveBar && '[&_*:focus-visible]:focus-ring-inset',
          collapses && 'm-0 min-w-0',
        )}
      >
        {status === 'uploading' && isRich && (
          <span className="text-fg-secondary tabular-nums">{progress}%</span>
        )}
        {statusSlot}
        {/* **動作鈕不搶整列 click,由元件自己處理,不要求 consumer 每次記得**(2026-09-24 立;2026-12-04 BL-214 起改成整列略過、不擋冒泡)。
            同一列同時有整列 onClick 和 trailing action 時,「點刪除 → 整列 onClick 也跟著跑 → 檔案被開起來」是**必然**會犯的錯
            (2026-09-24 實測:`已上傳` 這則點刪除鈕,FileViewer 就開),所以邊界由元件劃:整列 onClick(handleRowClick)先過
            pressLandedInDom(portal 冒上來的不算),再略過落在 ROW_OWN_CLICK(按鈕、連結、開關、欄位這些控件本身)上的點擊。
            2026-12-04 前是這一層與 hover-swap 鈕各自 stopPropagation —— 擋了冒泡,頁面上別的非 modal 浮層「點外面關閉」會失效
            (規則 `patterns/element-anatomy/item-anatomy.spec.md`「suffix 可以塞什麼」Inline Action 列)。
            看的是「點到什麼」、不是「點在 `actions` 那一層」:`{progress}%`、被動狀態圖示、`actions` 裡的字都是唯讀 metadata,
            item-anatomy「suffix 可以塞什麼」表明寫「不搶 row click target」= 點它仍該開整列。
            ItemSuffix 是一行高格子(styles/base.css `line-slot`),24 高的鈕在格子裡置中溢出、不撐高 compact 列。 */}
        {collapses ? (
          <RowActions nodes={actionNodes} data-file-item-actions="" className="inline-flex min-w-[var(--field-height-xs)] items-center gap-2" />
        ) : actions && (
          <span
            data-file-item-actions=""
            className="inline-flex items-center gap-2"
          >
            {actions}
          </span>
        )}
      </ItemSuffix>
    )

    // content row — 消費 ItemContent primitive(封裝 label + desc + mt-gap token SSOT)。
    // 兩 mode 共用:primitive 改 → 兩 mode 同步,不需 grep。
    // typography:scanning mode(file-item.spec.md「Typography」)—— label body(14/1.3) + desc caption(12/1.3);
    // row 本身加 `leading-compact` 配合 scanning idiom(同 MenuItem row)。
    const contentRow = (
      // 收得起來的列用格線分開兩件事(只有 max-width 做不到,2026-12-27):
      //   「最窄留多寬」= KeepWide 那一串看不見的字(說明一行的寬、最多 4rem;沒有說明 = 檔名、最多 2em),高 0、不佔位;
      //   「自己要多寬」= 檔名與說明的全寬(ItemContent 裡那一欄 minmax(0,1fr):算最窄時是 0、算自己要多寬時是整串字)加按鈕全寬 —— 放在依內容決定寬度的容器裡時照這個寬。
      <div className={cn('gap-2 items-start', collapses ? 'grid' : 'flex')} style={collapses ? KEEP_ROOM_COLUMNS : undefined}>
        <ItemContent
          className={collapses ? 'col-start-1 row-start-1 grid grid-cols-[minmax(0,1fr)]' : undefined}
          label={name}
          description={showDesc ? description : undefined}
          mode="scanning"
          descriptionTone={status === 'error' ? 'error' : 'secondary'}
        />
        {suffix}
        {collapses && <KeepWide text={showDesc ? description : name} description={showDesc} />}
      </div>
    )

    // a11y nested-interactive contract:row 含 hover-swap / trailing action buttons，故 row
    // 本身不可設 role=button + tabIndex。Primary keyboard path 由下方 sibling native button
    // 承接；mouse 仍由 row onClick 承接，兩者皆呼叫同一 callback。
    // 整列的點擊:portal 冒上來的不算、落在列裡的控件上的不算(那些自己做事;BL-214 起它們不擋冒泡)
    const handleRowClick = onClick
      ? (e: React.MouseEvent<HTMLElement>) => { if (pressLandedInDom(e) && !pressLandedOnInner(e, ROW_OWN_CLICK)) onClick() }
      : undefined

    // Compact 靜態背景(AR20):無 status(= 無進度條)→ `bg-secondary`(= neutral-3)作「檔案已上傳 /
    // 靜態列表」視覺區隔,跟「上傳中(有 progress bar)」對照;寫在下方 compact 的 cn() 裡(`!hasStatus &&`),
    // 跟它的滑過配對同一次呼叫(見上方「滑過底色」段)。
    // **為什麼用 semantic 的 bg-secondary、不直接寫 neutral 第 3 階的 primitive 名**:primitive token
    // `--color-neutral-3` 沒經 `@theme inline` 橋接,拿它當 utility 會 silent 失效;`bg-secondary` 是 semantic
    // token 橋接的 utility(見 `tokens/color/semantic.css`@theme inline),底色同樣指向 `--color-neutral-3`。
    // 對齊 Badge low / ProgressBar track SSOT。
    // Primary row action 與 trailing actions 是 sibling controls，不把整列設成 role=button，
    // 因此不會形成 nested-interactive。透明 full-row button 只接 keyboard/focus；pointer
    // 仍由既有 row onClick 接手，保持 hit area 與 consumer callback contract 不變。
    const keyboardPrimaryAction = onClick ? (
      <button
        type="button"
        aria-label={actionAriaLabel}
        // 整列焦點框的唯一觸發者(見上方兩處 has-[[data-row-focus-target]:focus-visible])。
        // 它自己不畫框(opacity-0),指示器畫在列上 —— focus-canonical 認可的「指示器畫在別的元素上」。
        data-row-focus-target=""
        className="absolute inset-0 opacity-0 pointer-events-none"
        // 冒到整列時整列認得它是按鈕、不再叫一次(ROW_OWN_CLICK),不擋冒泡(BL-214)
        onClick={() => onClick()}
      />
    ) : null

    // ── rich(含縮圖完整呈現)——AR17 canonical:surface=form 加邊框 card / surface=upload-manager 無邊框 ──
    // Rich surface=form 是「檔案 card」風格,外框讓每個 row 視覺上是獨立 card;
    // surface=upload-manager 無邊框,avatar 作 item 邊界(面板自身是容器,
    // 見 file-item.spec.md「邊框 / 背景」表)
    if (isRich) {
      return (
        <div
          ref={ref}
          className={cn(
            // hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板「第三題改成全部瞬間」;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」)
            'group/row relative flex items-start gap-2 w-full text-body leading-compact',
            // 2026-09-07 H1g:限定只接下面那顆隱形整列鈕(keyboardPrimaryAction)。
            // 原本裸寫 `has-[:focus-visible]` 不分對象,trailing action 的 <Button> 被聚焦時整列也跟著畫 →
            // 一次互動兩個焦點框,違反 focus-canonical「一個項目只有一個指示器」。當時 <Button> 自帶
            // ring;2026-09-16 a7b2be94 起它不再自帶焦點 class、改吃全域外描邊,但限定的理由不變。
            // 幾何(2026-09-24 user 拍板「可以照你建議內描邊」):**內描邊**。原本寫的 `ring-2 「ring-ring」`
            // 是 2026-09-07 就退役的第二套機制,只因閘的舊 regex 只認裸寫的 「focus-visible:ring-2」、
            // 不認這裡的 `has-[…:focus-visible]:` 括號變體才活到今天(該洞同日已補,見
            // scripts/gates/static/focus-geometry-invariant.mjs R2)。
            // **理由是結構性的**:拿到焦點的是下面那顆 `opacity-0` 的隱形整列鈕,它自己畫不出框,
            // 指示器改畫在列上 —— 這是 focus-canonical「刻意不畫的唯一合法理由是指示器畫在別的元素上,
            // 而且必須指得出承擔者」認可的形狀,承擔者就是本行所在的這個列 div。全域外描邊只作用在
            // 「被聚焦的那個元素」身上,套不到非焦點的列;能掛在列上的只有 focus-ring-inset 與填色專用的
            // focus-ring-inset-emphasis,列不是主色填色 → focus-ring-inset。
            // **不是**靠四周淨空不足,也**不是**引用 item-anatomy「選中 × 互動疊加」表那句「列撐滿容器寬度,
            // 左右沒有 2px 可以往外長」(那格的消費者清單沒有 FileItem):表單的列有圓角、列間 4–12px;
            // 上傳管理器的列 2026-09-25 起鋪滿面板寬、列間 0(B12)—— 兩種幾何都用內描邊,理由只有上面那條結構性的
            // (2026-09-24 審查抓到舊句把「淨空」當理由,勿寫回)。
            // 也**不是**因為捲動容器會裁切 —— 捲動與否明文不進判準。
            'has-[[data-row-focus-target]:focus-visible]:focus-ring-inset',
            // surface=form → border card(自立輪廓);surface=upload-manager → 無邊框(box 自身是容器,
            // avatar 作 item 邊界)。2026-06-03 codify rich-borderless(原僅 spec 旁註,consumer 自己移除)。form 保留左右 12(fileItemRowPadX)、上下 py-3 的卡片內距。
            surface === 'upload-manager'
              // 上傳管理器的列(2026-09-25 待辦總帳 B12,推翻 2026-06-03「左右拿掉交給容器」):可點的列滑過底色要鋪到
              // 面板左右邊,所以左右 gutter 改由列自己帶、面板 body 給 0(判準 = overlay-surface.spec.md「誰負責左右 gutter」);
              // 值 = 原本面板給的 loose → 縮圖與文字的 x 不變。上下各 tight/2、面板 body 上下也給 tight/2、列間 0 ——
              // 邊緣→縮圖、縮圖→縮圖仍是 tight,滑過底色上下各留 tight/2、不貼縮圖。
              // 不加圓角:列鋪滿面板寬,圓角碰到面板的直邊會缺角(同 MenuItem 滿版列;AI 推導)。
              // 左右內距不寫在 class:讀 fileItemRowPadX(下方 style),與列尾後綴的最小距離同一個來源
              ? 'py-[calc(var(--layout-space-tight)/2)]'
              : 'py-3 border border-border rounded-md bg-surface',
            onClick && 'cursor-pointer',
            // 滑過(B12,見上方「滑過底色」段):上傳列平常透明 → 換成 neutral-hover;表單卡片平常是「底」bg-surface → 疊一層
            onClick && (surface === 'upload-manager' ? 'hover:bg-neutral-hover' : 'hover:bg-interaction-hover'),
            className,
          )}
          // 外面的 style 先放、列自己的內距後放:左右內距與列尾後綴的最小距離同一個來源(fileItemRowPadX),不讓外面蓋掉
          style={{ ...style, ...(collapses && KEEP_FOLDED_STYLE), paddingInline: fileItemRowPadX(surface) }}
          onClick={handleRowClick}
          {...(collapses && KEEP_FOLDED_ROOM)}
          {...props}
        >
          {keyboardPrimaryAction}
          <Avatar src={thumbnailSrc} icon={fileTypeIcon(name)} alt={name} size={AVATAR_SIZE} shape="square" className="shrink-0" />
          {/* Rich layout invariant(2026-04-23 user 校準):
              - content col minHeight = AVATAR_SIZE(48),確保 1-line desc 時內容 ≥ avatar 高
              - `justify-between`(有 bar)/`justify-center`(無 bar):
                * 1-line desc:label 頂 + progress bar 底 **自動對齊 avatar 頂/底**
                * 無 bar:content 垂直 center 對齊 avatar 中
              - `gap-2`:desc ↔ progress bar **至少 8px gap**(multi-line desc 時 bar 溢出仍保 8px)
              - row `items-start`:avatar top-align 作視覺引導(tight-stack box 內 item 邊界) */}
          <div
            className={cn(
              'flex flex-col flex-1 min-w-0 gap-2',
              progressBar ? 'justify-between' : 'justify-center',
            )}
            style={{ minHeight: AVATAR_SIZE }}
          >
            {contentRow}
            {progressBar}
          </div>
        </div>
      )
    }

    // ── compact: bar absolute 底部 ──
    // 內距單一來源(SSOT):progress bar 是 absolute 定位,其 left / right / bottom 必須跟列的內距「同源」——
    // 左右取自 compactBarInset(與焦點框的挖空共用,見檔案上方),上下見下:
    //   form:上下 py-2,bar 貼列底。
    //   upload-manager(2026-09-25 待辦總帳 B12,推翻 2026-06-03 的「左右 0、交給面板」):可點的列滑過底色要鋪到面板
    //     左右邊,所以左右改由列自己帶 loose(= 原本面板給的值,文字 x 不變)、面板 body 給 0。
    //     上 tight/2、下 tight/2 + 0.5rem(0.5rem = 原 py-2 下緣那 8:文字↔bar 6 + bar 2),bar 離列底 tight/2;
    //     面板 body 上下也給 tight/2、列間 0 → 邊緣→文字、bar→下一列文字、bar→邊緣仍全是 tight(與 06-03 同值),
    //     滑過底色則上下各留 tight/2,bar 不貼底色邊。
    const { padX: compactPadX, left: compactBarLeft, right: compactBarRight } = compactBarInset(surface)
    const compactBarBottom = isUploadManager ? 'calc(var(--layout-space-tight) / 2)' : '0px'
    const compactPadBlock = isUploadManager
      ? { paddingTop: 'calc(var(--layout-space-tight) / 2)', paddingBottom: 'calc(var(--layout-space-tight) / 2 + 0.5rem)' }
      : undefined
    // 列底貼著進度條(form + 有 status)→ 框改畫在框圖層、進度條那段挖空;否則 undefined,框照舊畫在列上(見下方 className)
    const ringCutout = fileItemRingCutoutStyle({ mode, surface, status })
    return (
      <div
        ref={ref}
        className={cn(
          // hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板「第三題改成全部瞬間」;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」)
          'group/row relative flex items-start gap-2 w-full text-body leading-compact',
          // form 的列是圓角膠囊 / 圓角列;upload-manager 的列鋪滿面板寬 → 不加圓角(同 rich,AI 推導),上下內距見上方 compactPadBlock
          !isUploadManager && 'py-2 rounded-md',
          !hasStatus && 'bg-secondary',
          // 2026-09-07 H1g:同 rich —— 只接隱形整列鈕,不接同樣會畫框的 trailing <Button>;
          // 幾何同 rich 的內描邊(結構性理由見上方那段)。
          // **列底貼著進度條時,框畫在框圖層 ::before**(2026-09-26,file-item.spec.md「焦點框 × 貼著列底的進度條」)。
          // 進度條是 absolute,本來就畫在框的**上面**,正好落在內描邊底邊那 2px 上 —— 但它沒有「蓋住」框:
          // 軌道 --secondary 是半透明,框的藍從軌道透出來;填色 --info 又與框 --ring 同為 blue-6,與框黏成一條
          // (實測聚焦時填色對軌道 1.10:1,平常 4.55:1;深色 1.17 / 4.04)。框圖層在進度條那一段(兩端各多 2px 縫)
          // 挖空,露出真正的底:聚焦時進度條與平常逐像素相同,進度條的頭尾與框之間各隔一道底色的縫。
          // upload-manager 的 bar 離列底 tight/2、碰不到框 → ringCutout 為 undefined,框照舊畫在列上。
          ringCutout
            ? [FILE_ITEM_RING_LAYER_CLASS, 'has-[[data-row-focus-target]:focus-visible]:before:focus-ring-inset']
            : 'has-[[data-row-focus-target]:focus-visible]:focus-ring-inset',
          onClick && 'cursor-pointer',
          // 滑過(B12,見上方「滑過底色」段):有進度條的列平常透明 → 換成 neutral-hover;
          // 靜態小膠囊平常是 bg-secondary → 換成它自己的下一階 secondary-hover(不借透明底的配對)
          onClick && (hasStatus ? 'hover:bg-neutral-hover' : 'hover:bg-secondary-hover'),
          className,
        )}
        // 外面的 style 先放、列自己的版面後放:內距與進度條的左右 / 底、焦點框的挖空是同一組數字(compactBarInset),外面蓋掉其中一個就對不齊
        style={{ ...style, ...(collapses && KEEP_FOLDED_STYLE), paddingInline: compactPadX, ...compactPadBlock, ...ringCutout }}
        onClick={handleRowClick}
        {...(collapses && KEEP_FOLDED_ROOM)}
        {...props}
      >
        {keyboardPrimaryAction}
        <ItemPrefix>
          <Paperclip size={ICON_PX} className="shrink-0 text-fg-muted" aria-hidden />
        </ItemPrefix>
        {/* Compact 共用 contentRow(via ItemContent primitive SSOT)—— 先前 inline
            hand-craft 導致 compact label↔desc gap 跟 rich 不同步。shared contentRow
            保證兩 mode 修 primitive 一處全同步。 */}
        <div className="flex flex-col flex-1 min-w-0">
          {contentRow}
        </div>

        {/* ProgressBar: absolute 底部。left / right 取自 compactBarInset(與焦點框的挖空同源),bottom 與列內距同源:
            left = padX + icon + gap-2(0.5rem)對齊 label 首字;right = padX 收在 row 內緣;
            bottom = form 0(貼列底,聚焦時框在這一段挖空,見上方 className)/ upload-manager tight/2(B12,見上方內距段)。 */}
        {progressBar && (
          <div
            className="absolute"
            style={{ left: compactBarLeft, right: compactBarRight, bottom: compactBarBottom }}
          >
            {progressBar}
          </div>
        )}
      </div>
    )
  },
)
FileItem.displayName = 'FileItem'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const fileItemMeta = {
  component: 'FileItem',
  family: 2,
  variants: {

  },
  sizes: {

  },
  states: ['default'],
  tokens: {
    bg: ['bg-secondary', 'bg-surface'],
    fg: ['text-fg-muted', 'text-fg-secondary'],
    ring: ['focus-ring-inset'],
  },
} as const

export { FileItem }
