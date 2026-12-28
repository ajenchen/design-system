import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { focusAfterCollectionRemoval, focusableContainer, removalRelayTarget } from '@/design-system/lib/collection-removal-focus'
import { canTakeFocus, hasProductRemovedOpenerReplacement, isFocusLost, noteDetachingFocus, relayRemovedFocus, replaceRemovedOpener, restingFocusOf } from '@/design-system/lib/overlay-focus-return'
import { Upload as UploadIcon, X } from 'lucide-react'
import { formatBytes } from '@/design-system/lib/format-bytes'
import { isImeComposing } from '@/design-system/lib/ime-composition'
import { named, withStatics } from '@/design-system/lib/named-component'
import { cn } from '@/lib/utils'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { Empty } from '@/design-system/components/Empty/empty'
import { CircularProgress } from '@/design-system/components/CircularProgress/circular-progress'
import { FileItem, FILE_ITEM_RING_LAYER_CLASS, fileItemRingCutoutStyle } from '@/design-system/components/FileItem/file-item'
import { Button } from '@/design-system/components/Button/button'
import { fieldEmptyColorClass, useFieldContext, useFieldControlIdentity, useFieldEmptyDisplay, useOwnFieldLabelId, useResolvedFieldDisabled, useResolvedFieldInvalid, useResolvedFieldMode } from '@/design-system/components/Field/field-context'
// 「列上有小按鈕的一串」鍵盤路線的唯一判定與執行(與 Sidebar / TreeView / Command 共用;見下方檔案清單鍵盤段)
import {
  ROVING_CONTROL_SELECTOR,
  applyRovingAction,
  isTextEntryElement,
  listRovingControls,
  pickRovingTabStop,
  releasesArrowRight,
  removeRovingControlsFromTabOrder,
  keyStateOf,
  resolveRovingKey,
} from '@/design-system/lib/roving-list-keyboard'

/**
 * FileUpload — 拖放 / 點擊上傳區塊
 *
 * 與本 DS 既有 FileItem(顯示已上傳檔案)配對 — 這裡 own「上傳觸發 + 拖放偵測」；
 * 上傳後可由 `files` 走內建 FileItem 清單，也可由 consumer 自行組合 FileItem。
 *
 * ── 4 狀態(2026-06-03 修正)──
 * idle     (default) — border-dashed border-border  bg-surface
 * hover = drag-over  — border-primary-hover(統一,純 border-driven,底維持 surface;2026-07-06)
 * loading            — CircularProgress;cursor-progress(無 pointer-events-none)
 * disabled           — bg-disabled + 文字 fg-disabled(語意 token,非 opacity)+ cursor-not-allowed
 *
 * ── variant ──
 * dropzone(預設)大拖放區 + drag;button 緊湊 Button 觸發(form-friendly,click-only)
 *
 * ── dropzone children 插槽 ──
 * 預設渲染 `<Empty icon={Upload} title description />` — 重用 Empty 元件 own
 * 的「icon + title + description 垂直居中」SSOT 避免視覺漂移。Empty 改字體 /
 * gap / icon 尺寸時 FileUpload 自動跟進。若 consumer 傳 children 則整個覆寫。
 * button variant 只顯示以 `buttonLabel` 命名的原生 DS Button，忽略此展示插槽。
 *
 * ── API ──
 * onUpload: 使用者選取或拖放檔案時觸發,回傳 File[](至少 1 個)。
 * multiple: 允許多檔。預設 false(單檔)。
 * accept:   MIME filter(例 "image/*,.pdf"),傳給 <input type=file>。
 * maxSize:  單檔最大 bytes;超過靜默忽略(consumer 若需要錯誤提示,走 onReject)。
 * onReject: 被 maxSize / accept 擋下的檔案(提供錯誤訊息顯示機會)。
 * openRef:  產品自己的按鈕打開同一個選檔視窗(停用 / 載入中不開;accept / multiple / maxSize 走同一條過濾)。
 * fileActions: 內建清單每一列的產品動作(預覽 / 下載 / 複製連結…),排在移除鈕前面,經 FileItem `actions` 插槽渲染。
 */

/**
 * Uploaded / uploading file status item(for `files` prop)。
 * Consumer 持 state(progress / status),FileUpload 只負責渲染。
 */
export interface FileUploadStatus {
  id: string
  name: string
  /** bytes */
  size?: number
  /** Upload 進度(0-100)— uploading 時顯示 progress bar */
  progress?: number
  status?: 'uploading' | 'completed' | 'error'
  /** Error 訊息 / size 等 description */
  description?: React.ReactNode
  /** Thumbnail URL for rich mode */
  thumbnailSrc?: string
}

export interface FileUploadProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onDrop'> {
  onUpload?: (files: File[]) => void
  onReject?: (files: File[], reason: 'size' | 'type') => void
  multiple?: boolean
  accept?: string
  maxSize?: number
  disabled?: boolean
  /**
   * 觸發外觀(2026-06-03 加,M21 prop-variant):
   * - `dropzone`(預設):大拖放區 + 點擊,支援 drag-and-drop。
   * - `button`:緊湊 Button 觸發(form-friendly,省空間),click-only(無拖放區)。
   * 兩者共用 onUpload / onReject / files 清單渲染;都可放進 Field control slot。
   */
  variant?: 'dropzone' | 'button'
  /** `variant="button"` 的按鈕文字(預設「選擇檔案」;也可經 I18nProvider `file-upload.buttonLabel` 換字)。 */
  buttonLabel?: string
  /**
   * Loading 狀態(async 上傳 / 伺服器處理中)。
   * - 2026-06-03 **deferred**:其唯一用途(無清單單檔 / 頭像替換)場景尚未定義,故已從 3-state showcase
   *   移除、不作為當前 feature 呈現;prop 保留供未來該場景。有清單的上傳進度走 FileItem 自身 progress bar(status=uploading）。
   * - 顯示 CircularProgress 取代預設 Empty 內容;「cursor-progress」;互動由 handleClick/handlers 的 isBlocked guard 擋
   * - 宣告 `aria-busy="true"` 讓 screen reader 感知處理中
   */
  loading?: boolean
  /** Loading 狀態的文字標題(預設「上傳中…」;也可經 I18nProvider `file-upload.loadingTitle` 換字) */
  loadingTitle?: string
  /** dropzone 標題文字(預設「拖曳檔案到這裡，或點擊選取」;也可經 I18nProvider `file-upload.title` 換字;button variant 忽略) */
  title?: string
  /** dropzone 說明文字(預設依 multiple 切換「可一次上傳多個檔案」/「一次上傳一個檔案」;也可經 I18nProvider `file-upload.descriptionMultiple` / `descriptionSingle` 換字;button variant 忽略) */
  description?: string
  /** dropzone:若傳入 children,覆寫預設 Empty 結構；button variant 忽略 */
  children?: React.ReactNode
  /**
   * Uploaded / uploading 檔案清單。傳入 → FileUpload 在 drop zone 下方渲染列表。
   * 不傳 → 不顯示(consumer 可自行用 FileItem 組成,pre-2026-04-24 行為)。
   * 每項由 FileItem 渲染,status 狀態對應視覺:
   *   - `uploading`:linear ProgressBar(via FileItem;rich mode 另顯示 {progress}%)
   *   - `completed`:已上傳的靜態樣式,跟不傳 `status` 一樣(沒有進度條、沒有 ✓;file-item.spec.md「`surface="form"`」)
   *   - `error`:紅色 ✗(+ description 顯示錯誤訊息)
   */
  files?: FileUploadStatus[]
  /** File list 每項顯示模式。Default: 'compact'(單行);'rich' = 含 thumbnail / size / progress bar */
  fileListMode?: 'compact' | 'rich'
  /** File list 移除 callback。有值 → 每項右側顯示 X dismiss button;無 → 不可移除(view-only) */
  onRemove?: (id: string) => void
  /** File list dismiss button ARIA label template。沒傳 → I18nProvider `file-upload.removeAriaLabel` → 預設 `移除 {name}`。For i18n. */
  removeAriaLabel?: (name: string) => string
  /**
   * 內建清單每一列的產品動作(預覽 / 下載 / 複製連結…;file-upload.spec.md「檔案列的產品動作」)。
   * 回傳的東西原樣放進該列 FileItem 的 `actions` 插槽,排在移除鈕(`onRemove`)前面 —— 位置、尺寸、點了不搶整列都由 FileItem 負責,
   * 每一顆照 FileItem 規格用 `Button iconOnly variant="text" size="xs"` + 帶檔名的 `aria-label`,多顆用 Fragment 直接並列(不要再包一層)。
   * 回傳 `null` = 這一列沒有產品動作。有任何一列有產品動作時,清單和有 `onRemove` 時一樣是一個 Tab 停靠點、`→` 進列上的按鈕。
   * 移除不要放這裡,一律走 `onRemove`(移除後焦點接力只認移除鈕)。
   */
  fileActions?: (file: FileUploadStatus) => React.ReactNode
  /**
   * 產品自己的按鈕打開同一個選檔視窗(file-upload.spec.md「從產品自己的按鈕開檔」):`openRef.current?.()`。
   * 只在 FileUpload 自己的觸發外觀(拖放區 / 按鈕)以外需要開檔入口時用(頁首「新增附件」、選單項)。
   * 停用 / 載入中呼叫不開;選到的檔照樣經 `accept` / `maxSize` / `multiple` 過濾後交給 `onUpload` / `onReject`。
   * 瀏覽器只在使用者剛操作的那一下允許開選檔視窗:要在 click / keydown 的處理函式裡同步呼叫,不能等 await 之後。
   */
  openRef?: React.Ref<() => void>
}

// 移除後的焦點接力:全 DS 一支 lib/collection-removal-focus.ts(2026-10-01 由本檔、Combobox、AgentPanel 輸入盒三份收成;
// 基準是被點到的那顆 ×,焦點在列上(路線乙:列是停靠點、× 不在 Tab 路上)時照樣接到下一顆 ×、沒有則前一顆、再沒有回上傳鈕 / 拖放區)
function focusAfterFileRemoval(current: HTMLButtonElement) {
  // 清單容器兩種元素都可能(唯讀 ul / 可操作 grid div,見下方 fileListNode),用資料屬性找
  const list = current.closest<HTMLElement>('[data-file-upload-list]')
  const owner = list?.parentElement?.querySelector<HTMLElement>('[data-file-upload-owner]') ?? null
  focusAfterCollectionRemoval(list, { removed: current, fallback: owner })
}

/**
 * 一列。不是按 ×、從外面被拿掉(別人刪了它、上傳失敗後產品收走)時,焦點在它裡面、或在從它打開的選單裡 → 同一條「鍵盤移除接力」。
 * 落點是**列本身**,不是下一列的 ×:使用者沒有要刪,停在 × 上再按一下 Enter 會刪錯檔。拆掉的那一刻列還在、記得住位置,拆完才搬(同 TreeView 的列)。
 */
function FileRow({ as: Tag = 'div', ...props }: React.HTMLAttributes<HTMLElement> & { as?: 'div' | 'li' }) {
  const ref = React.useRef<HTMLElement>(null)
  useLayoutEffect(() => () => {
    const row = ref.current, list = row?.parentElement, root = list?.parentElement
    const held = row && restingFocusOf(row.ownerDocument.activeElement, row)
    if (!held || !list || !root) return
    const { element, layers } = held
    const rows = getFileRows(list), index = rows.indexOf(row)
    const owner = root.querySelector<HTMLElement>('[data-file-upload-owner]')
    const landing = () => removalRelayTarget(rows, index, null) ?? (canTakeFocus(owner) ? owner : focusableContainer(root))
    if (layers.length === 0) noteDetachingFocus(element)
    else replaceRemovedOpener([element, ...layers], () => {
      const now = root.ownerDocument.activeElement
      return isFocusLost(now, root) || layers.some((layer) => layer.contains(now)) ? landing() : null
    }, 'builtin')
    queueMicrotask(() => {
      if (row.isConnected || !root.isConnected || (layers.length > 0 && hasProductRemovedOpenerReplacement(element))) return
      relayRemovedFocus(held, root, landing, { preventScroll: true })
    })
  }, [])
  return <Tag ref={ref as React.Ref<never>} {...props} />
}

// ── 鍵盤:內建檔案清單 = 一個 Tab 停靠點(2026-09-25 待辦總帳 B9「路線乙」)──
// 決策出處 = governance/planning/2026-09-25-interaction-and-hover-remediation.md B9,user 逐字(附條件同意,條件查證成立記在同列):
// 「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」。規則 SSOT = ds-canonical/references/keyboard-model-canonical.md
// 「列上有小按鈕的一串」;本元件的按鍵表只住 file-upload.spec.md「A11y 預設 › 檔案清單鍵盤」;判定與執行 = lib/roving-list-keyboard.ts
// (2026-09-26 與 Sidebar / TreeView / Command 四份合一,同檔〇節「按鍵規則合併」)。2026-09-25 前:每一列的「移除」鈕各佔一站(3 個檔案 = 3 站),沒有方向鍵。
//
// 實作取捨(AI 推導):
//   - 列(role=row)的 0 / -1 由 React 管(列是本元件自己渲染的);列裡的按鈕一律 -1,但用 DOM 收 ——
//     列裡除了本元件的移除鈕,還可能有 consumer 經 `description`(ReactNode)放進來的連結,React 管不到。
//   - 只在列上有按鈕(`onRemove`,或 `fileActions` 至少一列有東西)時才變成一站 + 方向鍵;兩者都沒有的唯讀清單沒有可操作的東西,
//     列不該是焦點站(focus-canonical「問題一」:不可操作 → 不可聚焦),維持原本的純清單。

function getFileRows(list: HTMLElement): HTMLElement[] {
  return Array.from(list.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el.hasAttribute('data-file-upload-row'))
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
// 傳完的檔案在表單裡是「已存在的附件」:不留 100% 進度條與 ✓,畫成已上傳的靜態樣式(file-item.spec.md「`surface="form"`」:完成後清掉 status)。
// 由這裡收,使用端照實傳 `completed` 就好;要一直看得到上傳結果的地方用 FileItem `surface="upload-manager"`
const listStatus = (status: FileUploadStatus['status']) => (status === 'completed' ? undefined : status)

// `fieldLayout` = 放進 <Field> 時的控件排法(field.spec.md「如何宣告 block primitive」「已宣告 block」):拖放區是區塊控件、Field 切 block;
// button variant 是行內的觸發鈕(field.spec.md「Button 是 control 時通常 inline」),維持 inline —— 宣告依 variant 回傳。
// `design-system/parts` = Dev Mode 用(packages/storybook-config/addons/ds-devmode/utils/component.ts `partsOf`)
const FileUpload = /* @__PURE__ */ withStatics({
  fieldLayout: (props: FileUploadProps) => (props.variant === 'button' ? 'inline' : 'block'),
  [/* @__PURE__ */ Symbol.for('@qijenchen/design-system/parts')]: [FileListGrid],
}, /* @__PURE__ */ named('FileUpload', /* @__PURE__ */ React.forwardRef<HTMLDivElement, FileUploadProps>(
  (
    {
      onUpload,
      onReject,
      multiple = false,
      accept,
      maxSize,
      disabled: disabledProp,
      variant = 'dropzone',
      buttonLabel: buttonLabelProp,
      loading = false,
      loadingTitle: loadingTitleProp,
      title: titleProp,
      description: descriptionProp,
      children,
      files,
      fileListMode = 'compact',
      onRemove: onRemoveProp,
      removeAriaLabel: removeAriaLabelProp,
      fileActions,
      openRef,
      className,
      onClick,
      onKeyDown,
      onDragEnter,
      onDragLeave,
      onDragOver,
      ...props
    },
    ref,
  ) => {
    // 文案:consumer prop → I18nProvider `file-upload.*` → DS 預設中文(F1 甲「預設語言是中文」;lib/i18n/README.md「Fallback chain」)
    const { t } = useI18n()
    // 跟著 <Field>(file-upload.spec.md「放進 Field」):停用、唯讀 / 純顯示、出錯、名稱都由 Field 流下來,不用另外傳
    const fieldCtx = useFieldContext()
    const disabled = useResolvedFieldDisabled(disabledProp)
    const mode = useResolvedFieldMode({ disabled })
    const displayOnly = mode === 'view' || mode === 'readonly'
    const invalid = useResolvedFieldInvalid()
    const emptyDisplay = useFieldEmptyDisplay()
    // 停用 = 整欄不能改,清單也不能移除;fileActions(下載、預覽)照舊
    const onRemove = displayOnly || disabled ? undefined : onRemoveProp
    // 觸發元件帶 Field 的 id(標籤與錯誤摘要指得到)。拖放區是 {...props} 落地的元素:使用端自己的 id / aria-label 優先;
    // button 款的 props 落在外層,不影響按鈕。不掛 aria-required:它不是 button 角色准用的屬性(WAI-ARIA 1.2)。
    const isButton = variant === 'button'
    // 同一格先有別的控件(證號 + 附上照片)時用自己的 id(field.spec.md「一個 Field 放一組控件」)
    const ownFieldLabelId = useOwnFieldLabelId() // 放在 Field 裡的表格、從 Field 裡打開的浮層:不是這個 Field 的控件,不領 id 也不接標籤,念自己的字
    const { id: triggerId } = useFieldControlIdentity({ id: isButton ? undefined : props.id }, !displayOnly && ownFieldLabelId != null)
    // 名稱 = 欄位標籤 + 觸發外觀自己的字;說明 = 欄位說明,出錯時再加錯誤訊息。按鈕的字是本元件畫的,指到包著它的那一層。
    // 拖放區指回自己(WCAG 技術 ARIA7,同 slider.tsx 的把手),內容外面不包一層:多一層,產品寫給直接子元素的樣式(「*:mb-10」)就套不到(spec「children 插槽」)
    const ownTextId = React.useId()
    const fieldA11y = fieldCtx ? {
      id: ownFieldLabelId ? triggerId : isButton ? undefined : props.id,
      'aria-labelledby': !ownFieldLabelId || (!isButton && props['aria-label']) ? undefined : `${ownFieldLabelId} ${isButton ? ownTextId : triggerId}`,
      'aria-describedby': [fieldCtx.descriptionId, invalid && fieldCtx.errorId].filter(Boolean).join(' ') || undefined,
      'aria-invalid': invalid || undefined,
    } : undefined
    const buttonLabel = buttonLabelProp ?? t('file-upload', 'buttonLabel', '選擇檔案') // i18n-allow: DS 預設文案(中文)
    const loadingTitle = loadingTitleProp ?? t('file-upload', 'loadingTitle', '上傳中…') // i18n-allow: DS 預設文案(中文)
    const title = titleProp ?? t('file-upload', 'title', '拖曳檔案到這裡，或點擊選取') // i18n-allow: DS 預設文案(中文)
    const description = descriptionProp ?? (multiple
      ? t('file-upload', 'descriptionMultiple', '可一次上傳多個檔案') // i18n-allow: DS 預設文案(中文)
      : t('file-upload', 'descriptionSingle', '一次上傳一個檔案')) // i18n-allow: DS 預設文案(中文)
    const removeAriaLabel = removeAriaLabelProp ?? t('file-upload', 'removeAriaLabel', (name: string) => `移除 ${name}`)
    const fileListLabel = t('file-upload', 'fileListLabel', '已上傳的檔案')
    const inputRef = React.useRef<HTMLInputElement>(null)
    const [isDragOver, setDragOver] = React.useState(false)
    // drag enter/leave 深度計數:跨進內部子元素時
    // 瀏覽器發「子 dragenter → 外層 dragleave」成對事件,+1/−1 抵銷後計數仍 > 0 = 沒離開。
    // 不依賴 e.relatedTarget —— Safari/WebKit 的 dragleave relatedTarget 恆 null,guard 法必失效。
    const dragDepth = React.useRef(0)

    const filterAndDispatch = (files: FileList | null) => {
      if (!files || files.length === 0) return
      const accepted: File[] = []
      const rejectedBySize: File[] = []
      const rejectedByType: File[] = []

      Array.from(files).forEach((f) => {
        if (maxSize != null && f.size > maxSize) {
          rejectedBySize.push(f)
          return
        }
        if (accept && !matchAccept(f, accept)) {
          rejectedByType.push(f)
          return
        }
        accepted.push(f)
      })

      if (rejectedBySize.length) onReject?.(rejectedBySize, 'size')
      if (rejectedByType.length) onReject?.(rejectedByType, 'type')
      if (accepted.length) onUpload?.(multiple ? accepted : accepted.slice(0, 1))
    }

    // State 優先序:disabled > loading > drag-over > idle(disabled 最硬,loading 次之)
    const state = disabled ? 'disabled' : loading ? 'loading' : isDragOver ? 'drag-over' : 'idle'
    const isBlocked = disabled || loading || displayOnly

    // 開選檔視窗的唯一入口:拖放區點擊 / 鍵盤、button variant、產品的 openRef 都走這一支(file-upload.spec.md「從產品自己的按鈕開檔」)。
    // 2026-06-03 Q4:停用與載入中都不開(loading 時也擋,防 double-submit;原只 guard !disabled,靠 pointer-events-none 擋 loading)。
    // 選到的檔經同一個 <input> 的 onChange → filterAndDispatch,accept / maxSize / multiple 不另寫一份。
    const openFileDialog = React.useCallback(() => {
      if (!isBlocked) inputRef.current?.click()
    }, [isBlocked])
    React.useImperativeHandle(openRef, () => openFileDialog, [openFileDialog])

    const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
      openFileDialog()
      onClick?.(e)
    }

    const hasFiles = Array.isArray(files) && files.length > 0

    // 每一列的產品動作(fileActions)算一次,清單鍵盤的判定與列的渲染讀同一份
    const productActions = new Map<string, React.ReactNode>()
    if (hasFiles && fileActions) {
      for (const f of files!) {
        const node = fileActions(f)
        if (isRenderableNode(node)) productActions.set(f.id, node)
      }
    }

    // ── 檔案清單鍵盤(B9 路線乙;實作取捨見上方「鍵盤:內建檔案清單 = 一個 Tab 停靠點」段)──
    // 一站 + 方向鍵只在列上有按鈕時成立:本元件的移除鈕(onRemove)或產品動作(fileActions 至少一列有東西);
    // 兩者都沒有的唯讀清單維持純 ul / li(列上沒有可操作的東西,focus-canonical「問題一」)。
    // 焦點在清單裡時按鈕被收走(停用):留到焦點離開才變回純清單,不然握著焦點的那一列會變成不可聚焦(spec「停用時焦點還在清單裡」)。
    const [listHeld, setListHeld] = React.useState(false)
    const rowKeyboard = hasFiles && (!!onRemove || productActions.size > 0 || listHeld)
    const listRef = React.useRef<HTMLDivElement>(null)
    // 從外面 Tab 回來落在上次停的那一列;沒停過(或那一列已被移除)→ 第一列
    // (keyboard-model-canonical.md「列上有小按鈕的一串」引 W3C「the element that had focus the last time」)。
    const [rememberedRowId, setRememberedRowId] = React.useState<string | null>(null)
    if (listHeld && !files?.some((f) => f.id === rememberedRowId)) setListHeld(false) // 那一列被產品拿掉了,瀏覽器卻不送失焦;焦點接到別列(FileRow)時 onFocus 會再記回來
    // 停靠點判定與 Sidebar / TreeView 同一份(X1;lib/roving-list-keyboard.ts `pickRovingTabStop`):上次停的 → 第一列
    const tabStopRowId = rowKeyboard
      ? (pickRovingTabStop(files!, { remembered: files!.find((f) => f.id === rememberedRowId) ?? null })?.id ?? null)
      : null

    // 列裡的按鈕一律不在 Tab 路上(-1;→ 才進得去)。每次 render 後同步一次:列增減、consumer 的 description 換內容都會 re-render。
    useLayoutEffect(() => {
      const list = listRef.current
      if (!rowKeyboard || !list) return
      for (const row of getFileRows(list)) removeRovingControlsFromTabOrder(row.querySelectorAll<HTMLElement>(ROVING_CONTROL_SELECTOR))
      // 焦點在列尾的鈕上,那顆鈕被收走 → 接到它那一列。焦點在別處(產品自己接走)不管
      if (listHeld && list.ownerDocument.activeElement === list.ownerDocument.body)
        getFileRows(list).find((row) => row.dataset.fileUploadRow === rememberedRowId)?.focus()
    })

    // 焦點用任何方式進到某一列(Tab / 方向鍵 / 點擊 / 移除後的焦點接力)→ 記住那一列
    const handleFileListFocus = (event: React.FocusEvent<HTMLDivElement>) => {
      const id = (event.target as HTMLElement).closest('[data-file-upload-row]')?.getAttribute('data-file-upload-row')
      if (id && id !== rememberedRowId) setRememberedRowId(id)
      setListHeld(true)
    }
    // 切到別的視窗也會失焦,焦點其實還記在這一列 → 不算離開
    const handleFileListBlur = (event: React.FocusEvent<HTMLDivElement>) => {
      const list = event.currentTarget
      if (!list.contains(event.relatedTarget) && !list.contains(list.ownerDocument.activeElement)) setListHeld(false)
    }

    // 按鍵表 SSOT = file-upload.spec.md「A11y 預設 › 檔案清單鍵盤」(B9);判定與執行 = lib/roving-list-keyboard.ts。
    // 用 capture:方向鍵整串歸清單,搶在列裡的按鈕 / 連結自己的處理之前(同 Sidebar;X6 全宿主一致:
    // consumer 從 description 放進來的選單鈕按 ↓ 也是換列,開選單用 Enter / 空白鍵)。
    const handleFileListKeyDownCapture = (event: React.KeyboardEvent<HTMLDivElement>) => {
      const list = event.currentTarget
      const target = event.target as HTMLElement
      const row = target.closest<HTMLElement>('[data-file-upload-row]')
      if (!row || row.parentElement !== list) return
      const onRow = target === row
      const controls = listRovingControls(row)
      // 焦點在列裡、但不是列上可走到的東西 → 不接管
      if (!onRow && !controls.includes(target)) return
      const action = resolveRovingKey({
        ...keyStateOf(event),
        focus: onRow ? 'item' : 'control',
        controlCount: controls.length,
        controlIndex: onRow ? -1 : controls.indexOf(target),
        controlIsTextEntry: !onRow && isTextEntryElement(target),
        caretAtEnd: !onRow && !isImeComposing(event) && releasesArrowRight(target, event.repeat),
      })
      applyRovingAction(action, { event, item: row, controls, items: getFileRows(list) })
    }

    // 列的內容兩種清單共用(唯讀清單 ul/li、可操作清單 grid/row)—— FileItem 的 props 只寫一份
    const renderFileRow = (f: FileUploadStatus) => {
      const product = productActions.get(f.id)
      const remove = onRemove ? (
        // Collection remove(per-file)— 不是 dismiss surface,故不套 `dismiss` prop。
        // 視覺與 dismiss 一致(text variant + fg-muted dim)— 對齊 inline-action.spec.md
        // 「Dismiss canonical — X close only」+「dismiss prop 觸發條件」段:onRemove callback 不觸發 dismiss prop。
        <Button
          iconOnly
          variant="text"
          size="xs"
          startIcon={X}
          aria-label={removeAriaLabel(f.name)}
          data-collection-remove
          // 不擋冒泡(BL-214):放在 FileItem `actions` 裡,整列自己略過落在鈕上的點擊(ROW_OWN_CLICK);清單也不在拖放區裡,不會開檔
          onClick={(e) => {
            focusAfterFileRemoval(e.currentTarget)
            onRemove(f.id)
          }}
          className="text-fg-muted hover:text-fg-secondary"
        />
      ) : null
      return (
        <FileItem
          // grid 的每一列只放一格,列的直接子元素是 gridcell(對照與出處見 spec)
          role={rowKeyboard ? 'gridcell' : undefined}
          mode={fileListMode}
          name={f.name}
          status={listStatus(f.status)}
          progress={f.progress}
          description={f.description ?? (f.size != null ? formatBytes(f.size) : undefined)}
          thumbnailSrc={f.thumbnailSrc}
          // 產品動作在前、移除鈕在列的最尾端(file-upload.spec.md「檔案列的產品動作」):兩者都是 FileItem `actions` 插槽的直接子元素,
          // 間距 / 24 收進 1lh / 點了不搶整列都由 FileItem 那一層負責,這裡不另寫一份
          actions={product != null || remove ? <>{product}{remove}</> : undefined}
        />
      )
    }

    const fileListClassName = cn(
      'flex flex-col w-full',
      // 2026-06-03 gap SSOT:列間 gap + control→list gap(mt)由「item 有無邊框」單一規則決定,
      // 同值貫穿整個垂直堆疊 — rich(form surface = border card)→ 8px;compact(borderless/bg-pill)→ 4px。
      // 消費 FileItem「List wrapper canonical」(file-item.spec.md),取代原硬寫 gap-2 / mt-3(不分 mode)。
      fileListMode === 'rich' ? 'gap-2 mt-2' : 'gap-1 mt-1',
    )

    const fileListNode = !hasFiles ? null : rowKeyboard ? (
      // 列上有按鈕的清單用 grid / row / gridcell 身分(file-upload.spec.md「A11y 預設 › 檔案清單鍵盤」;W3C:listbox 的選項裡不能互動,
      // 「To present a list of interactive elements, see the Grid Pattern」)。用 div 不用 ul / li:HTML 的 ul / li
      // 不允許改成 grid / row 角色(W3C ARIA in HTML 允許角色表)。
      // 宣告了 composite 角色就得真的有方向鍵 —— 處理程式 = 上方 handleFileListKeyDownCapture
      // (keyboard-model-canonical.md「宣告了 composite 角色,就必須真的實作那套鍵盤」)。
      <FileListGrid
        listRef={listRef}
        aria-label={fileListLabel}
        data-file-upload-list=""
        className={fileListClassName}
        onKeyDownCapture={handleFileListKeyDownCapture}
        onFocus={handleFileListFocus}
        onBlur={handleFileListBlur}
      >
        {files!.map((f) => {
          // 列底貼著 FileItem 的進度條時(compact 且傳送中 / 失敗;傳完的沒有進度條),框改畫在列自己的框圖層 ::before,進度條那一段挖空
          // (file-item.spec.md「焦點框 × 貼著列底的進度條」;挖的位置由 FileItem 給,與進度條同源)。其餘列照舊畫在列上。
          const ringCutout = fileItemRingCutoutStyle({ mode: fileListMode, status: listStatus(f.status) })
          return (
            <FileRow
              key={f.id}
              role="row"
              data-file-upload-row={f.id}
              // 整串只有一列是 0(上次停的那列 / 第一列),其餘 -1
              tabIndex={f.id === tabStopRowId ? 0 : -1}
              // 列拿到焦點時的框:內描邊(focus-canonical「框怎麼畫」:撐滿容器寬度的列往內畫;與 FileItem 自己的整列焦點框
              // 同幾何)。圓角同 FileItem 的 rounded-md,框才貼著列的圓角走。滑鼠點列不畫(:focus-visible 啟發式)。
              className={cn(
                'rounded-md',
                ringCutout
                  ? ['relative', FILE_ITEM_RING_LAYER_CLASS, 'focus-visible:before:focus-ring-inset']
                  : 'focus-visible:focus-ring-inset',
                // @focus-suppress C — 列自己這圈改畫在自己的 ::before 框圖層(上兩行),元素本身不再另畫全域外描邊;承擔者:file-upload.tsx:468
                ringCutout && 'focus-visible:outline-none',
              )}
              style={ringCutout}
            >
              {renderFileRow(f)}
            </FileRow>
          )
        })}
      </FileListGrid>
    ) : (
      <ul className={fileListClassName} aria-label={fileListLabel} data-file-upload-list="">
        {files!.map((f) => (
          <FileRow as="li" key={f.id} className="list-none">
            {renderFileRow(f)}
          </FileRow>
        ))}
      </ul>
    )

    // 唯讀 / 純顯示:只留檔案清單(產品動作照舊、沒有移除鈕),不畫開檔的拖放區或按鈕;沒有檔案 = 家族的空值顯示
    if (displayOnly) {
      return (
        <div ref={ref} className={cn('w-full', className)} onClick={onClick} {...props}>
          {fileListNode ?? <span className={cn('text-body', fieldEmptyColorClass(mode))}>{emptyDisplay}</span>}
        </div>
      )
    }

    // 兩種樣子共用的檔案輸入
    const fileInput = (
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        multiple={multiple}
        accept={accept}
        disabled={disabled}
        onChange={(e) => {
          // 2026-07-05 D4:dispatch 後清空 value — 瀏覽器對同路徑檔案不重發 change,
          // 不清空則「失敗修正後重選同檔 / 刪除後重傳同檔」靜默無反應
          filterAndDispatch(e.target.files)
          e.target.value = ''
        }}
      />
    )

    return (
      <div ref={ref} className={cn('w-full', hasFiles && 'flex flex-col')}>
      {variant === 'button' ? (
        // ── button variant:緊湊觸發(form-friendly,省空間),click-only(無拖放區)──
        // consumer onClick 在此 wrapper div 承載(type = MouseEvent<HTMLDivElement>,對齊 FileUploadProps
        // extends HTMLAttributes<HTMLDivElement>)。Button 觸發開檔會冒泡至此 → 同時觸發 consumer handler。
        // 2026-07-17 修:onClick 於 L128 destructure 後未再 compose,button variant 靜默丟失公開 DOM prop
        // (dropzone variant 經 handleClick 的 onClick?.(e) 正確 compose,button variant 漏接)。
        <div
          className={className}
          onClick={onClick}
          onKeyDown={onKeyDown}
          onDragEnter={onDragEnter}
          onDragLeave={onDragLeave}
          onDragOver={onDragOver}
          {...props}
        >
          {fileInput}
          <Button
            data-file-upload-owner
            variant="tertiary"
            startIcon={UploadIcon}
            loading={loading}
            disabled={disabled}
            aria-busy={loading || undefined}
            {...fieldA11y}
            onClick={openFileDialog}
          >
            {fieldCtx ? <span id={ownTextId}>{buttonLabel}</span> : buttonLabel}
          </Button>
        </div>
      ) : (
      // 產品傳的事件處理先跑、內建的照跑(同 onClick):蓋掉內建就開不了檔、拖入沒有高亮、放下的檔案會被瀏覽器直接打開
      <div
        data-file-upload-owner
        role="button"
        {...fieldA11y}
        tabIndex={isBlocked ? -1 : 0}
        aria-disabled={disabled || undefined}
        aria-busy={loading || undefined}
        data-state={state}
        onClick={handleClick}
        onKeyDown={(e) => {
          onKeyDown?.(e)
          if (isBlocked) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            openFileDialog()
          }
        }}
        onDragEnter={(e) => {
          onDragEnter?.(e)
          if (isBlocked) return
          e.preventDefault()
          // 2026-07-06 深度計數升級(user 實測抓到「拖入約一秒高亮熄滅」):游標從邊緣飄到中央
          // 跨進 Empty icon/標題那刻,瀏覽器發「子 dragenter → 外層 dragleave」→ 舊版無 guard 直接
          // 熄滅;2026-07-05 的 relatedTarget guard 只救 Chrome(Safari/WebKit dragleave 的
          // relatedTarget 恆 null → guard 失效)。深度計數不依賴 relatedTarget,跨瀏覽器穩定。
          dragDepth.current += 1
          setDragOver(true)
        }}
        onDragLeave={(e) => {
          onDragLeave?.(e)
          // 不看停用 / 載入中:拖著時才變成停用的也要算離開,不然恢復之後框一直亮著
          e.preventDefault()
          dragDepth.current = Math.max(0, dragDepth.current - 1)
          if (dragDepth.current === 0) setDragOver(false)
        }}
        onDragOver={(e) => {
          onDragOver?.(e)
          // 2026-07-05 D4:blocked 時仍先 preventDefault — dragover 未取消 = 非合法 drop target,
          // 瀏覽器 default 會在當前 tab 直接開啟被丟檔案(整頁導航,app 狀態全失);吞掉操作而非讓瀏覽器接管
          e.preventDefault()
        }}
        onDrop={(e) => {
          // 2026-07-05 D4:preventDefault 先於 isBlocked guard — 同 dragover,擋瀏覽器開檔導航
          e.preventDefault()
          dragDepth.current = 0 // drop 結束整輪拖曳,計數歸零(下一輪從乾淨狀態起算);停用 / 載入中放開也是結束
          setDragOver(false)
          if (isBlocked) return
          filterAndDispatch(e.dataTransfer.files)
        }}
        className={cn(
          // 寬度 w-full 填滿 consumer 容器(user 明示「寬度填滿」);高度由 padding + 內容物決定(不固定 h)
          'flex flex-col items-center justify-center gap-2 text-center w-full',
          // 對稱 padding p-[var(--layout-space-loose)]:四邊等距,density-aware(md=16px / lg=24px),對齊 DS chrome padding canonical。
          // 不再硬寫 「px-6」 py-10(不對稱+非 token)。內容物(icon + title + description)垂直堆疊由 gap-2 控制
          'rounded-md border-2 border-dashed p-[var(--layout-space-loose)]',
          // 滑過 / 拖進來的邊框變色瞬間切換,不做過渡(2026-09-26 待辦總帳 L9「全部瞬間」延伸到外框,user:「確定這樣才是一致設計語言就做」;
          // 同一次滑過底色瞬間、外框卻 0.15 秒 = 兩套手感;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」)
          'cursor-pointer',
          // idle:--border(元件邊框,非 --divider 分隔線 — 2026-06-03 Q2 token 修正)+ surface 底
          'border-border bg-surface',
          // 出錯(只在 <Field invalid>):邊框換錯誤色,滑過 / 拖進來照錯誤的滑過色 —— 錯誤勝過滑過(同 field-wrapper 的 error 條)
          invalid && !disabled && 'border-error',
          // hover = drag-over 統一(2026-06-03 Q2-A 純 border-driven):
          // 兩者都 → primary-hover 邊框(2026-07-06 修:註解與 spec 一直宣稱 colorPrimaryHover、
          // code 卻寫 base = claim-vs-code 反向 drift;瞬時態歸 hover 階,雙向全掃唯一 B 類違規),
          // 底色維持 surface(不變 bg)。state 信號靠邊框,非底色。
          // 2026-06-11 R2(M5 狀態疊加):hover 變 primary 僅限 idle —— disabled/loading 維持原邊框(spec「disabled 邊框不變色」;出錯不是 `data-state` 的一種:它來自 `<Field invalid>`,由下面 `invalid` 那條處理)
          // 2026-09-03:改消費 DS「可放下的區域」配對 --drop-target-border(= --primary-hover,零視覺差),
          // 與 AgentFabDock 停靠帶同一組 token;各自的組合仍不同(常駐區只換邊框、暫態區才填色 — color.spec.md「Drop target」)
          invalid
            ? 'data-[state=idle]:hover:border-error-hover data-[state=drag-over]:border-error-hover'
            : 'data-[state=idle]:hover:border-drop-target-border data-[state=drag-over]:border-drop-target-border',
          // loading(2026-06-03 Q4:移除 pointer-events-none — 它會讓 「cursor-progress」 失效;
          // 互動已由 handleClick + drag/key handlers 的 isBlocked guard 擋,不需 pointer-events-none)
          'data-[state=loading]:cursor-progress',
          // disabled(2026-06-03 Q3:語意 token 非 opacity — dashed outline surface 走 DS 「outline-disabled」 慣例;
          // bg→disabled,border 不變色,文字/icon 由 Empty disabled 控;cursor-not-allowed 現在生效)
          'data-[state=disabled]:bg-disabled data-[state=disabled]:cursor-not-allowed',
          className,
        )}
        {...props}
      >
        {fileInput}
        {loading ? (
          <div role="status" aria-label={loadingTitle} className="flex flex-col items-center text-center">
            <div className="mb-4"><CircularProgress size={48} /></div>
            <span aria-hidden className="text-body-lg font-medium text-foreground">{loadingTitle}</span>
          </div>
        ) : (
          children ?? (
            <Empty
              icon={UploadIcon}
              title={title}
              description={description}
              disabled={disabled}
            />
          )
        )}
      </div>
      )}
      {fileListNode}
      </div>
    )
  },
)))

// 檔案清單的格線自成一支,沒有匯出:Dev Mode 靠它認出這張格線是 FileUpload 自己畫的(做法同 calendar.tsx 檔尾的 parts;畫面與行為不看它)。
function FileListGrid({ listRef, ...props }: React.ComponentProps<'div'> & { listRef: React.Ref<HTMLDivElement> }) {
  return <div ref={listRef} role="grid" {...props} />
}

// ── helpers ─────────────────────────────────────────────────────────────────

/** fileActions 回傳的東西會不會畫出東西:null / undefined / 布林 / 空字串 = 這一列沒有產品動作(React 對這幾種不渲染任何節點) */
function isRenderableNode(node: React.ReactNode): boolean {
  return node != null && typeof node !== 'boolean' && node !== ''
}

function matchAccept(file: File, accept: string): boolean {
  const patterns = accept.split(',').map((s) => s.trim().toLowerCase())
  const fileName = file.name.toLowerCase()
  const fileType = file.type.toLowerCase()
  return patterns.some((p) => {
    if (p.startsWith('.')) return fileName.endsWith(p) // 副檔名 e.g. ".pdf"
    if (p.endsWith('/*')) return fileType.startsWith(p.slice(0, -1)) // e.g. "image/*"
    return fileType === p // 完整 MIME
  })
}

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const fileUploadMeta = {
  component: 'FileUpload',
  family: null, // non-family composite / overlay / layout
  variants: {
    dropzone: { purpose: '大型 dashed 拖放區(預設)— 拖放有價值 + 主要上傳區(drag + click)' },
    button: { purpose: '緊湊 Button 觸發 — form 內單欄 / 空間省(click-only)' },
  },
  sizes: {

  },
  // 'active' 移除 — dropzone 僅 hover / drag-over 態,無按壓視覺(2026-07-07 詞彙統一 DS-wide 按壓訊號盤點:檔內 0 active: utility / 0 *-active token)。
  states: ['default', 'hover', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-surface', 'bg-disabled'],
    fg: [],
    ring: ['--ring'],
  },
} as const

export { FileUpload }
