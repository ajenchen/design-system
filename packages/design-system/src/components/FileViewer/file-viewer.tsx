// code-quality-allow: file-size — composite 拼裝(Toolbar / ZoomInput / InfoPanel / Filmstrip + Dialog shell + renderer registry);拆檔會把 useState/useEffect/key handler 跨檔同步過於複雜
import * as React from 'react'
// 排在最前面:名片(HoverCard)也用這一支、比這裡早載入;照原來的位置,壓縮後這個入口多 0.3 kB
import { outsideWhileOpen } from "@/design-system/lib/outside-while-open"
import { leaveBeforeRemoval, useExitStartFocusReturn, useTriggerlessFocusReturn } from "@/design-system/lib/overlay-focus-return"
import { useLayoutEffect } from '@/design-system/hooks/effects'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { useOverlayCoexistence, CoexistenceMask, createPersistentGuard, focusInLaterFloat, useCoexistOpen } from '@/design-system/lib/overlay-coexistence'
import {
  X as XIcon,
  Download,
  Info,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Minus,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { OVERLAY_SIDE_OFFSET } from '@/design-system/tokens/elevation/overlay-geometry'
import { Button } from '@/design-system/components/Button/button'
import { ButtonDivider } from '@/design-system/components/Button/button-group'
import { Input } from '@/design-system/components/Input/input'
import { Empty } from '@/design-system/components/Empty/empty'
import { AspectRatio } from '@/design-system/components/AspectRatio/aspect-ratio'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import { ItemInlineActionButton } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/design-system/components/Tooltip/tooltip'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  PlainDropdownMenuItem as DropdownMenuItem, // 這裡的選單從不放頭像 → 不帶頭像與名片那一套
  DropdownMenuSeparator,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ARROW_BUTTON_WIDTH_CSS,
  useOverlaidScrollEdges,
  useScrollByPage,
  useRevealSelected,
  buildFadeMask,
  OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS,
  OverflowScrollArrow,
} from '@/design-system/patterns/horizontal-overflow/horizontal-overflow'
import { useOncePer } from '@/design-system/hooks/use-once-per'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'
import { canRenderImage } from './can-render-image'
import type {
  FileInfo,
  FileRenderer,
  FileRendererCapabilities,
  FileRendererProps,
} from './file-viewer-types'
import { surfaceMotion } from "@/design-system/tokens/motion/overlay-motion"
import { HIDE_AT_END_UNLESS_KEYBOARD } from "@/design-system/lib/focusable-disabled"
import { fileExtension, fileTypeIcon } from "@/design-system/lib/file-type-icon"
import { formatBytes } from "@/design-system/lib/format-bytes"
import { toHalfWidth } from "@/design-system/lib/half-width"
import { isImeComposing } from "@/design-system/lib/ime-composition"
import { hasModifier } from "@/design-system/lib/modifier-keys"
import { escapeLayerProps, isEscapeForControl, withOverlayEscape } from "@/design-system/lib/overlay-escape"
import { pressLandedInDom } from "@/design-system/lib/pointer-press"
import { modalMaskProps, withModalMaskOutsidePress } from "@/design-system/lib/overlay-modal-mask"
import { withToastInteraction } from "@/design-system/lib/toast-focus"
import { outsidePressGuard } from "@/design-system/lib/press-run"
import { ignoreHeldPress } from "@/design-system/lib/overlay-held-key"
import { createOverlayPortal, useCoveredCopy } from "@/design-system/lib/overlay-portal"
import { FieldSurfaceSizeBoundary } from "@/design-system/components/Field/field-context"

/**
 * FileViewer — 可延伸的網頁檔案 preview shell(modal fullscreen)
 *
 * ── 定位 ──
 * 公開、composite 元件。consumer 傳 `files`,FileViewer 處理 overlay / toolbar /
 * keyboard / filmstrip / info panel 一切 chrome;檔案本體由 renderer registry
 * 按 file MIME 決定誰渲染(MVP 內建 ImageRenderer + FallbackRenderer)。
 *
 * ── 實作基礎 ──
 * 自建 composite,消費 DS primitives:
 *   - Radix DialogPrimitive(焦點 trap / Esc / modal 隔離靠 hideOthers aria-hidden — react-dialog@1.1.x 不輸出 aria-modal)
 *   - `<Empty>` / `<Button>` / `<Input size="sm" width="hug">`(ZoomInput,default variant)/ `<AspectRatio>` / `<Textarea>` / `<DropdownMenu>`
 *   - `patterns/horizontal-overflow`(filmstrip 溢出捲動)
 * 不用 DS 的 `<Dialog>` wrapper:因為 FileViewer 需要 edge-to-edge fullscreen
 * (無 viewport inset / 無 rounded-lg / 無 maxWidth),Dialog 的這些預設都要覆寫。
 * 直接消費 Radix primitive 讓 shell 擁有完整 layout 控制權。
 *
 * ── Layout Family ──
 * 非 Family 1/2/3/4 — composite / multi-region(Toolbar / Viewport / Filmstrip +
 * 可選 InfoPanel)。見 `file-viewer.spec.md`「Layout Family」段。
 *
 * ── Extensibility ──
 * `registerFileRenderer(renderer)` 註冊新 renderer;shell 按註冊順序 iterate,
 * 第一個 `canRender(file)` 回 true 的渲染。FallbackRenderer 永遠兜底(未知檔案
 * 類型顯示 icon + 檔名 + download)。
 */

// ─── Renderer Registry ────────────────────────────────────────────────────────

/** shell 解析好的 labels,給 FallbackRenderer 讀(renderer 由 registry 解析,props 是公開契約,不經 props 傳) */
const FileViewerLabelsContext = React.createContext<Required<FileViewerLabels> | null>(null)
/** 有沒有下載鈕(`allowDownload`);兜底畫面用它決定要不要叫人下載 */
const FileViewerAllowDownloadContext = React.createContext(true)
const clampIndex = (index: number, files: readonly unknown[]) => Math.max(0, Math.min(files.length - 1, index))
/** 第幾個、共幾個、哪一個檔案:縮圖鈕的讀屏名稱與換檔時的播報用同一句 */
const filePositionLabel = (index: number, total: number, name: string): string => `${index + 1} / ${total}:${name}`

/**
 * 換檔的播報區(file-viewer.spec.md「A11y 預設」;不佔位、看不到)。← → 換檔時焦點留在檢視器本體上,對話框的名字換了讀屏也不會再念。
 * 打開那一刻對話框的名字已經念過檔名 → 換過檔才寫位置。看不到內容的說明由那一句自己念(FileNotice)。
 * 三家同一種做法(不打斷的播報區念第幾張、共幾張):lightGallery `announceSlide`「Image X of Y, caption」(https://unpkg.com/lightgallery@3.0.0/lightgallery.es5.js)、
 * Swiper `slideLabelMessage`「{{index}} / {{slidesLength}}」+ 自己的播報區(https://unpkg.com/swiper@14.5.0/modules/a11y.mjs)、
 * yet-another-react-lightbox `Carousel` 的 `aria-live="polite"`(https://unpkg.com/yet-another-react-lightbox@3.33.2/dist/index.js)。
 */
function FileAnnouncer({ position }: { position: string }) {
  const [openedAt] = React.useState(position)
  const [moved, setMoved] = React.useState(false)
  if (!moved && position !== openedAt) setMoved(true)
  return (
    <div role="status" className="sr-only" data-file-announcer="">{moved ? position : ''}</div>
  )
}

/** 說明換上來之後隔多久重放一次字(毫秒):夠讀屏認得播報區,人感覺不到慢 */
const NOTICE_ANNOUNCE_DELAY_MS = 100
/** 看不到內容時的版面:圖示 + 檔名 + 一句說明。兩種情況共用:不支援的檔案類型(FallbackRenderer)、圖片載入失敗(ImageOrFailure) */
const FileNotice: React.FC<Pick<FileRendererProps, 'file' | 'onCapabilitiesChange'> & { description: string }> = ({ file, onCapabilitiesChange, description }) => {
  // 這一塊是換上來的,讀屏的焦點不在這裡,不念就只剩靜悄悄 → 說明那一句自己就是播報區,不另放一份看不到的字(逐段瀏覽會碰到兩次同一句)。
  // 播報區要先在、字後來才進去,讀屏才會念 → 剛換上來、或換了檔還是同一句時,隔一下把字重放一次(元素不換、畫面不變);字真的變了它自己會念
  const [round, replay] = React.useReducer((n: number) => n + 1, 0)
  const last = React.useRef(description)
  React.useEffect(() => {
    if (last.current !== description) { last.current = description; return }
    const timer = setTimeout(replay, NOTICE_ANNOUNCE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [file.id, description])

  // Contract(file-viewer-types.ts `onCapabilitiesChange` doc):「第一個 renderer mount
  // 時必須 emit」。fallback 不支援 zoom → emit { zoom: false };不 emit 的話 shell 會沿用
  // 上一個 renderer 的 capability(image → 未知檔切換時 toolbar 殘留 zoom controls,
  // `+`/`-`/`0`/`F` 快捷鍵也會對不支援 zoom 的檔案生效)。同 image-renderer.tsx mount emit pattern。
  React.useEffect(() => {
    onCapabilitiesChange({ zoom: false })
  }, [onCapabilitiesChange])

  // 放得下置中、放不下整區捲動(empty.spec.md「垂直定位」有框那一列,2026-11-28):同 DialogBody 的最小高度 + 整區捲動 —— 舞台本身是捲動區
  // (ScrollArea fillX fillY,捲軸用 ScrollArea:build-ui-canonicals.md「overflow 使用三規則」),Empty placement="framed" 是撐滿層裡唯一的一個 →
  // 至少撐滿可視高再垂直置中(2026-12-08 BL-357 起由 Empty 自己擺,不再手寫置中的包層),p-8 在 Empty 上;
  // 放得下時 Empty 在舞台正中(與修前同位置),放不下時 Empty 跟著內容長高、整個舞台從頂開始捲,視窗縮放時位置連續、不跳。
  // 捲動區照 ScrollArea 預設:放不下時才是 Tab 停點(鍵盤捲得到),放得下時不多這一站(同 DialogBody;BL-042,scroll-area.spec.md「鍵盤捲動」)。
  return (
    // 看不到內容 → 整塊檢視區是不透明的內容,點哪裡都不關(file-viewer.spec.md「內容範圍」)
    <ScrollArea fillX fillY data-file-content="" data-file-scroll="" className="w-full h-full bg-surface-raised">
      {/* @empty-placement-ok: p-8 是舞台四邊同值的內距(有框置中、上下同值,不改上下位置;empty.spec.md「垂直定位」有框那一列寫明 FileViewer 四邊 p-8) */}
      <Empty
        placement="framed"
        className="p-8"
        icon={fileTypeIcon(file.name)}
        title={file.name}
        description={<span role="status"><React.Fragment key={round}>{description}</React.Fragment></span>}
      />
    </ScrollArea>
  )
}

/** 那個位置上是哪一顆換檔箭頭(淡出、收起來的也算) */
const stepArrowAt = (stage: Element, x: number, y: number): HTMLButtonElement | undefined =>
  Array.from(stage.querySelectorAll<HTMLButtonElement>('[data-step-arrow] > button')).find((el) => {
    const r = el.getBoundingClientRect()
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
  })

/** Fallback renderer — 無 renderer 能處理時兜底。 */
const FallbackRenderer: React.FC<FileRendererProps> = ({ file, onCapabilitiesChange }) => {
  // 說明字 = shell 解析好的 labels(`labels` prop → I18nProvider `file-viewer.previewUnavailable` → 預設),經檔內 context 傳下來;
  // renderer 的公開契約(FileRendererProps)不加欄位
  const labels = React.useContext(FileViewerLabelsContext) ?? DEFAULT_LABELS
  const allowDownload = React.useContext(FileViewerAllowDownloadContext)
  return (
    <FileNotice
      file={file}
      onCapabilitiesChange={onCapabilitiesChange}
      description={(allowDownload ? labels.previewUnavailable : labels.previewUnavailableNoDownload)(file.mimeType || 'unknown')}
    />
  )
}

/**
 * 點的位置是不是落在預覽內容上(file-viewer.spec.md「內容範圍」)。範圍由預覽元件用 `data-file-content` 標,標幾個就取合起來的外框;
 * 一個都沒標 = 不知道哪裡是空白,整塊都當內容(點錯一下就整個關掉,比少一個關閉捷徑嚴重)。
 * 用座標、不用 `closest`:縮放套件在圖片上面蓋了一層收拖曳,事件目標永遠不是 <img>。
 */
function pressedOnFileContent(stage: Element, x: number, y: number): boolean {
  const rects = Array.from(stage.querySelectorAll('[data-file-content]')).map((el) => el.getBoundingClientRect())
  return !rects.length || (rects.some((r) => x >= r.left) && rects.some((r) => x <= r.right) && rects.some((r) => y >= r.top) && rects.some((r) => y <= r.bottom))
}

const fallbackRenderer: FileRenderer = {
  id: 'fallback',
  canRender: () => true,
  component: FallbackRenderer,
}

// 2026-07-06 D3 bundle fix:ImageRenderer 改 React.lazy 動態 import——FileViewer 是
// rare-use modal overlay,react-zoom-pan-pinch(~12KB gz)不該在 viewer 從未打開時就進
// consumer 首屏 bundle。canRenderImage(registry 判斷 + Filmstrip 分流需同步呼叫)已拆至
// ./can-render-image 保持靜態 import。
const LazyImageRenderer = React.lazy(() =>
  import('./image-renderer').then((m) => ({ default: m.ImageRenderer })),
)

/** 失敗的圖,整塊藏起再打開(React `Activity`、重新載入):失敗的樣子留著,背景再抓一次,抓得到才換成圖 —— 直接重新載入會先閃一張破圖。回傳取消 */
const retryBehind = (url: string, loaded: () => void) => {
  const img = new Image()
  img.onload = loaded
  img.src = url
  return () => { img.onload = null }
}

/** 圖片載入失敗 → 換成 FileNotice(file-viewer.spec.md「狀態處理的職責邊界」);縮放控制跟著收掉。切到別的檔再切回來會重新載入 */
const ImageOrFailure: React.FC<FileRendererProps> = (props) => {
  const { file, onCapabilitiesChange } = props
  const labels = React.useContext(FileViewerLabelsContext) ?? DEFAULT_LABELS
  const allowDownload = React.useContext(FileViewerAllowDownloadContext)
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null)
  // 要用 layout effect:內嵌或已失效的本機網址失敗得很快,一般 effect 比它晚跑,會把剛記下的失敗清掉、留一張破圖
  // 沒有失敗就不動:開發模式掛上時多跑一次,那時的失敗是這一張剛記下、還沒畫出來的
  useLayoutEffect(() => {
    if (!failedUrl) return
    const clear = () => setFailedUrl(null)
    if (failedUrl !== file.url) return clear()
    // 檔案沒換又跑一次 = 整塊藏起再打開
    return retryBehind(file.url, clear)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 2026-12-27 只看換檔與再打開;加上 failedUrl 會一失敗就再抓
  }, [file.id, file.url])
  if (failedUrl !== file.url) return <LazyImageRenderer {...props} onLoadError={() => setFailedUrl(file.url)} />
  return (
    <FileNotice
      file={file}
      onCapabilitiesChange={onCapabilitiesChange}
      description={allowDownload ? labels.imageLoadFailed : labels.imageLoadFailedNoDownload}
    />
  )
}

const imageRenderer: FileRenderer = {
  id: 'image',
  canRender: canRenderImage,
  component: ImageOrFailure,
}

// Registry 是 module-singleton:新 renderer 透過 registerFileRenderer 加入。
// Fallback 永遠最後(兜底),因此用陣列第二段存放。
const userRegistered: FileRenderer[] = []

export function registerFileRenderer(renderer: FileRenderer): void {
  // 去重:同 id 則覆寫
  const existingIdx = userRegistered.findIndex((r) => r.id === renderer.id)
  if (existingIdx >= 0) {
    userRegistered[existingIdx] = renderer
  } else {
    userRegistered.push(renderer)
  }
}

function resolveRenderer(file: FileInfo): FileRenderer {
  // 先查 user registered,再 built-in,最後 fallback
  return [...userRegistered, imageRenderer].find((r) => r.canRender(file)) ?? fallbackRenderer
}

// ─── Zoom presets ─────────────────────────────────────────────────────────────

type ZoomFit = 'fit-width' | 'fit-page'

const ZOOM_PRESETS: number[] = [10, 25, 50, 75, 100, 125, 150, 200, 400]
// 文字走 `labels.fitWidth` / `labels.fitPage`(DS 預設中文,consumer 經 `labels` 覆寫);2026-10-20 前寫死英文 Fit to width / Fit to page、
// 不能覆寫(獨立驗證 OV-10 同族:DS 預設文案語言,lib/i18n/README.md「Fallback chain」)
const ZOOM_FIT_OPTIONS: { value: ZoomFit; labelKey: 'fitWidth' | 'fitPage' }[] = [
  { value: 'fit-width', labelKey: 'fitWidth' },
  { value: 'fit-page', labelKey: 'fitPage' },
]

const nextZoomIn = (current: number): number => ZOOM_PRESETS.find((p) => p > current) ?? ZOOM_PRESETS[ZOOM_PRESETS.length - 1]
const nextZoomOut = (current: number): number => ZOOM_PRESETS.filter((p) => p < current).pop() ?? ZOOM_PRESETS[0]

// ─── ZoomInput ────────────────────────────────────────────────────────────────

interface ZoomInputProps {
  value: number
  onChange: (next: number) => void
  onFit: (fit: ZoomFit) => void
  labels: Pick<Required<FileViewerLabels>, 'zoomOut' | 'zoomIn' | 'zoomInput' | 'zoomMenu' | 'fitWidth' | 'fitPage'>
}

/**
 * ZoomInput — [−] [% input(default variant + width="hug")with ⌄ menu trigger] [+]
 *
 * 下拉直接選檔位、也能打字。
 *
 * ── 消費 DS primitive ──
 *   - `<Button>` iconOnly size="sm" 作 ±按鈕
 *   - `<Input size="sm" width="hug">` 作 %輸入(Toolbar inline editing canonical;跟內容寬 = 隨文字寬;2026-11-15 前寫 autoWidth)
 *   - Input `endSlot` escape hatch 包 `<DropdownMenuTrigger asChild>` + chevron 觸發 DropdownMenu
 *   - `<DropdownMenu>` 作 preset + fit 選單(取代原先 Popover + 手刻 button list)
 *
 * ── 為什麼 inline(不抽獨立 primitive)──
 * 目前只 FileViewer 消費;MVP 階段遵循 YAGNI。當 PDF / Video viewer 也需要相同
 * primitive 時,再依「建立前必查既有 pattern」原則從 FileViewer 抽出升級。
 */
const ZoomInput: React.FC<ZoomInputProps> = ({ value, onChange, onFit, labels }) => {
  const shown = `${value}%`
  const [draft, setDraft] = React.useState(shown)
  const [draftOf, setDraftOf] = React.useState(shown)
  // 縮放變了:畫的當下就換,不用 effect 抄(那會先用舊數字畫一次,縮放每一下都多畫一次)
  if (draftOf !== shown) { setDraftOf(shown); setDraft(shown) }
  const [menuOpen, setMenuOpen] = React.useState(false)
  const typing = draft !== shown

  const commitDraft = () => {
    const parsed = Math.round(parseFloat(toHalfWidth(draft).replace(/[^0-9.]/g, ''))) // 小數點留著再取整數:「12.5%」是 13,不是 125
    if (Number.isFinite(parsed) && parsed > 0) {
      // 限 10–400 範圍,對齊 ImageRenderer MIN_SCALE/MAX_SCALE
      const clamped = Math.min(400, Math.max(10, parsed))
      onChange(clamped)
      setDraft(`${clamped}%`)
    } else {
      setDraft(`${value}%`)
    }
  }

  return (
    // zoom group = toolbar 按鈕群組,`gap-2`(8px)對齊本 DS 按鈕 gap canonical。
    <div className="inline-flex items-center gap-2">
      {/* 縮小 */}
      <Button
        variant="text"
        size="sm"
        iconOnly
        startIcon={Minus}
        aria-label={labels.zoomOut}
        disabled={value <= 10}
        onClick={() => onChange(nextZoomOut(value))}
      />

      {/* % Input + chevron 內嵌為 endSlot(ItemInlineActionButton 作 DropdownMenuTrigger):
          — Input body 可自由打字(chevron 是 Input 內部 element,body 區域 click 不觸發 menu)
          — Chevron 是 inline action,同時是 DropdownMenuTrigger → menu 精確 anchor 在 chevron 下方
          — 靠 Radix asChild + ItemInlineActionButton:視覺是 Input + endAction,行為是 chevron-as-trigger
          — 完全對齊 user 2026-04-21「應該只有inline aciton 可以觸發選單才對,然後選單要按原則對齊inline action」
          — 0.1.0-beta.168:寫法 = 公開的 slot 框內小鈕寫法(inline-action.spec.md「Escape hatch」規則):不傳 size(Input 把 endSlot 包在
            RowSizeProvider 裡,跟 Input size="sm" 同一檔);補提示(inline-action.spec.md「實作要求」必須有 Tooltip;旁邊 − / + 是 Button iconOnly,本來就有),
            TooltipTrigger 放最內側(放外側它的 data-state 蓋掉選單開著的 data-state,lib/toggle-under-tooltip.tsx 檔頭;同 TreeView 補的 ⋯) */}
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        {/* maxLength 限縮(2026-07-09 user 要求:找合理最大值避免無限輸入(轉述)):跟內容寬(width="hug")下輸入框寬度隨字數長,
            無上限則可無限打字撐爆 toolbar。max 合法值「400%」= 4 字(對齊 ZOOM_PRESETS / ImageRenderer MAX_SCALE 400;
            commitDraft 另 clamp 10–400),留 1 字編輯緩衝 → maxLength={5}。 */}
        <Input
          size="sm"
          width="hug"
          maxLength={5}
          aria-label={labels.zoomInput}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            // 輸入法選字的 Enter 不提交(判準 lib/ime-composition.ts,全 DS 一支;2026-09-30 補)
            if (e.key === 'Enter' && !isImeComposing(e)) {
              e.preventDefault()
              commitDraft()
              ;(e.target as HTMLInputElement).blur()
            }
            // 打了還沒按 Enter 的比例是輸入框自己的一層:第一下 Esc 回到目前的比例、檢視器不關,第二下才關
            //(keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」)
            if (e.key === 'Escape' && typing && !isImeComposing(e) && isEscapeForControl(e)) setDraft(shown)
          }}
          {...escapeLayerProps(typing)}
          className="text-center tabular-nums"
          endSlot={
            <Tooltip>
              <DropdownMenuTrigger asChild>
                <TooltipTrigger asChild>
                  <ItemInlineActionButton
                    icon={ChevronDown}
                    aria-label={labels.zoomMenu}
                  />
                </TooltipTrigger>
              </DropdownMenuTrigger>
              <TooltipContent>{labels.zoomMenu}</TooltipContent>
            </Tooltip>
          }
        />
        {/* data-theme="dark":DropdownMenuContent 走 Portal 到 document body 外,
            不繼承 FileViewer 外層 data-theme="dark",需顯式打 dark 讓選單跟 chrome 一致。
            **加 bg-surface-raised 強制用 dark token**(純 data-theme attr 在 Portal 不夠,
            Tailwind 條件 class + CSS variable 都要一起帶) */}
        <DropdownMenuContent
          align="end"
          sideOffset={OVERLAY_SIDE_OFFSET}  // elevation.spec「primitive default 必 import 該 const」
          // 最小寬照 DropdownMenuContent 自己的規則(行內 max(180px, 觸發元件寬);dropdown-menu.spec.md「浮層規格」最小寬度列);
          // w-auto 讓選單依內容寬
          className="w-auto bg-surface-raised text-foreground border-divider"
          data-theme="dark"
        >
          {/* 內層 data-theme 再覆蓋一次 — 確保 DropdownMenuItem children 都 resolve dark token */}
          {/* @theme-boundary-ok: 外層 DropdownMenuContent 已是同一個 dark 主題並宣告 text-foreground,這層不換主題 */}
          <div data-theme="dark" className="contents">
            {ZOOM_FIT_OPTIONS.map((opt) => (
              <DropdownMenuItem
                key={opt.value}
                onSelect={() => onFit(opt.value)}
              >
                {labels[opt.labelKey]}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            {ZOOM_PRESETS.map((p) => {
              const selected = p === value
              return (
                <DropdownMenuItem
                  key={p}
                  onSelect={() => onChange(p)}
                  // 2026-08-11 修偏移:原手刻 data-state + bg-neutral-selected(plain class 被 base
                  // highlighted 洗淺 = drift)→ 消費 DropdownMenuItem 既有 selected prop,
                  // 疊加行為(滑鼠釘住/鍵盤 -focus)隨 canonical SSOT 走(M23)。
                  selected={selected}
                  className="tabular-nums"
                >
                  {p}%
                </DropdownMenuItem>
              )
            })}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* 放大 */}
      <Button
        variant="text"
        size="sm"
        iconOnly
        startIcon={Plus}
        aria-label={labels.zoomIn}
        disabled={value >= 400}
        onClick={() => onChange(nextZoomIn(value))}
      />
    </div>
  )
}
ZoomInput.displayName = 'ZoomInput'

// ─── Toolbar ──────────────────────────────────────────────────────────────────

interface ToolbarProps {
  file: FileInfo
  capabilities: FileRendererCapabilities
  zoom: number
  onZoomChange: (z: number) => void
  onFit: (fit: ZoomFit) => void
  infoOpen: boolean
  onInfoToggle: () => void
  onDownload?: () => void
  allowDownload: boolean
  onClose: () => void
  labels: Required<FileViewerLabels>
}

/** 縮放時不會變的那幾顆:連續縮放每一下都換百分比,不讓它們跟著重畫(同 InfoPanel、Filmstrip) */
const ToolbarActions = React.memo(function ToolbarActions({ infoOpen, onInfoToggle, onDownload, allowDownload, onClose, labels }: Pick<ToolbarProps, 'infoOpen' | 'onInfoToggle' | 'onDownload' | 'allowDownload' | 'onClose' | 'labels'>) {
  return (
    <>
      <Button
        variant="text"
        size="sm"
        iconOnly
        startIcon={Info}
        aria-label={infoOpen ? labels.infoToggleCollapse : labels.infoToggleExpand}
        pressed={infoOpen}
        onClick={onInfoToggle}
      />
      {allowDownload && (
        <Button
          variant="text"
          size="sm"
          iconOnly
          startIcon={Download}
          aria-label={labels.download}
          onClick={onDownload}
        />
      )}
      {/* action-bar canonical:dismiss 前加分隔線跟其他動作分群(info/download = action group,
          close = dismiss group)。幾何同上,由 ButtonDivider 自動算。*/}
      <ButtonDivider />
      {/* Close X 走 dismiss canonical(`<Button iconOnly dismiss />`)——對齊 CLAUDE.md
          `button.spec.md`「Dismiss 視覺類」+ `patterns/element-anatomy/item-anatomy.spec.md`
          「Dismiss canonical」:chrome corner close X = Button dismiss,不是 Inline Action。 */}
      <Button
        iconOnly
        dismiss
        size="sm"
        data-dismiss
        startIcon={XIcon}
        aria-label={labels.close}
        onClick={onClose}
      />
    </>
  )
})

const Toolbar: React.FC<ToolbarProps> = ({
  file,
  capabilities,
  zoom,
  onZoomChange,
  onFit,
  infoOpen,
  onInfoToggle,
  onDownload,
  allowDownload,
  onClose,
  labels,
}) => {
  const TypeIcon = fileTypeIcon(file.name)
  return (
    <ChromeHeader
      // Density:繼承 page(2026-06-15 canonical)。原 lockDensity="lg" 只鎖在 header、沒鎖 body →
      // InfoPanel header(px-loose@lg=24)與其 body(px-loose@page=16)左緣不對齊(圖二 bug)。移除 lock
      // → header + body 全繼承 page density,左緣對齊;FileViewer 全 surface 同一密度(non-special)。
      // @header-bg-owner: FileViewer 外層是透明的全螢幕浮層(看得到底下的 backdrop),這一列 chrome 本身就是 raised 那一層,不是坐在別人的面上
      className={cn(
        // Chrome layer — `bg-surface-raised` 對齊 token semantic「遮蓋型浮層必須不透明」。
        // FileViewer 整體是 overlay,chrome 屬其 raised surface(同 DropdownMenuContent line 244)。
        // 不用 bg-surface(dark = white α8 半透明,outer 透明時失去 backdrop 洗白)。
        // 不用 bg-canvas(那是「頁面最底層」semantic,chrome 不是 page)。
        // ChromeHeader 自帶 flex/items-center/gap-2/shrink-0/h-chrome-header-height/border-b/pt-px/px-loose
        'bg-surface-raised',
      )}
    >
      {/* 檔名(左,佔據可用寬度,ellipsis)—— file-type icon 代表檔名的意象(這是什麼檔;跟底部縮圖、看不到內容時同一份對照),
          對齊 item-anatomy.spec.md「Icon 色彩原則」(icon 代表內容 = 與 label 同色):icon 走 text-foreground
          不走 text-fg-muted(後者是裝飾性 / 輔助 icon 的色階) */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <TypeIcon size={16} className="text-foreground shrink-0" aria-hidden />
        {/* 檔名截斷才出 DS Tooltip 補全(同 DialogTitle;truncated-text.spec.md 單一 SSOT)。
            2026-10-28 前用瀏覽器原生 title 屬性:灰色系統小框、樣式不是 DS Tooltip。
            display="block":外層是 flex 項目,inline span 量不到 clientWidth(同 dialog.tsx DialogTitle 的理由) */}
        <span className="text-body-lg text-foreground min-w-0">
          <TruncatedText display="block">{file.name}</TruncatedText>
        </span>
      </div>

      {/* 按鈕順序 canonical:zoom → info → download → close(影響力遞增)
          右半邊三群:zoom(data op)/ info+download(action group)/ close(dismiss);順序住 file-viewer.spec.md「按鈕順序(canonical triangulation)」
          dismiss 前分隔線 = action-bar「dismiss 跟動作分群」canonical

          ── gap-2 canonical(2026-04-21 follow-up)──
          按鈕間距 **8px**(gap-2),對齊 Dialog footer `gap-2` / CLAUDE 按鈕間距 SSOT。
          zoom group(ZoomInput)內部同樣是 gap-2(見 `ZoomInput`),
          與這裡 action-group-to-action-group 的 gap-2 一致。 */}
      <div className="flex items-center gap-2 shrink-0">
        {capabilities.zoom && (
          <>
            {/* Zoom group:-/%/+/▼ 屬同類「縮放」操作,群組並在右側加分隔線跟其他動作分群 */}
            <ZoomInput value={zoom} onChange={onZoomChange} onFit={onFit} labels={labels} />
            {/* zoom group → next action group divider。幾何 SSOT = action-bar.spec.md「分隔線幾何」:
                線長由 ButtonDivider 依「該列最高元件 − inset」自動算,不再手寫高度(舊 h-6 是寫死值,
                與 DS 主要實作的 ButtonDivider 形成兩套機制)。*/}
            <ButtonDivider />
          </>
        )}
        <ToolbarActions infoOpen={infoOpen} onInfoToggle={onInfoToggle} onDownload={onDownload} allowDownload={allowDownload} onClose={onClose} labels={labels} />
      </div>
    </ChromeHeader>
  )
}

// ─── InfoPanel ────────────────────────────────────────────────────────────────

interface InfoPanelProps {
  file: FileInfo
  readOnly: boolean
  onDescriptionChange?: (fileId: string, description: string) => void
  onClose: () => void
  labels: Required<FileViewerLabels>
}

// React.memo(2026-07-06 D3):同 Filmstrip——wheel-zoom 每 tick 全 chrome re-render,InfoPanel
// 開啟時(Field/Textarea/DescriptionList subtree)白付。onClose 走 shell handleInfoClose
// useCallback;file(files[activeIndex] identity 穩定)/readOnly/onDescriptionChange/labels 本已穩定。
const InfoPanel = React.memo(function InfoPanel({
  file,
  readOnly,
  onDescriptionChange,
  onClose,
  labels,
}: InfoPanelProps) {
  const saved = file.description ?? ''
  const [draft, setDraft] = React.useState(saved)
  const [draftOf, setDraftOf] = React.useState(file.id)
  if (draftOf !== file.id) { setDraftOf(file.id); setDraft(saved) } // 換檔:畫的當下就換,不先用上一個檔的說明畫一次
  const inputRef = React.useRef<HTMLTextAreaElement>(null)
  // base = 上次換進框裡、或上次送出的說明;held = 使用者正在改時到的新說明還沒換進框裡(做法同 DatePicker 可打字的那一格)
  const sync = React.useRef({ id: file.id, base: saved, held: false })

  // 存著的說明變了 → 框裡跟著換;同一個檔、使用者正在改時先不換,不然打到一半的字被晚存完的那一份蓋掉。
  // 變成唯讀 → 沒存的字放棄,一樣換成存著的那一份(Field/field-controls.spec.md「Mode — 表單三態」)
  React.useEffect(() => {
    const { id, base } = sync.current
    const typing = !readOnly && id === file.id && inputRef.current?.value !== base && document.activeElement === inputRef.current
    sync.current = { id: file.id, base: typing ? base : saved, held: typing }
    if (!typing) setDraft(saved)
  }, [file.id, saved, readOnly])

  const dirty = !readOnly && draft !== saved

  const commit = () => {
    const { base, held } = sync.current
    sync.current = { id: file.id, base: draft, held: false }
    // 改了又改回來 = 沒有要改:換成等著的那一份,不送
    if (held && draft === base) { sync.current.base = saved; setDraft(saved) }
    else if (dirty) onDescriptionChange?.(file.id, draft)
  }

  // 改過還沒存的說明是輸入框自己的一層:第一下 Esc 回到存著的那一份、檢視器不關,第二下才關
  //(keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」)。組字中的 Esc 是取消選字,不還原。
  const restoreOnEscape = (e: React.KeyboardEvent) => {
    if (e.key !== 'Escape' || !dirty || isImeComposing(e) || !isEscapeForControl(e)) return
    sync.current = { id: file.id, base: saved, held: false }
    setDraft(saved)
  }

  const sizeText = file.size == null ? undefined : formatBytes(file.size)

  return (
    <aside
      className={cn(
        // Chrome — bg-surface-raised 同 Toolbar / Filmstrip(token semantic「遮蓋型浮層」)
        'w-80 shrink-0 flex flex-col bg-surface-raised border-l border-divider',
        'h-full',
      )}
      aria-label={labels.detailPanel}
    >
      {/* Panel header — 與 Toolbar 同 ChromeHeader,繼承 page density(2026-06-15:移除 lockDensity,
          修 header(原 px-loose@lg=24)與 body(px-loose@page=16)左緣不對齊 = 圖二 bug;全 surface 同密度)。 */}
      <ChromeHeader className="justify-between">
        <h3 className="text-body-lg font-medium text-foreground">{labels.detailsHeading}</h3>
        {/* InfoPanel close 走 dismiss canonical `<Button iconOnly dismiss />`,對齊 button.spec.md
            「Dismiss 視覺類」+ inline-action.spec.md「Dismiss canonical — X close only」。 */}
        <Button
          iconOnly
          dismiss
          size="sm"
          data-dismiss
          startIcon={XIcon}
          aria-label={labels.detailPanelClose}
          onClick={onClose}
        />
      </ChromeHeader>

      {/* Panel body — header(shrink-0)上常駐 + body 走 ScrollArea(高度小時內容可捲動)。
          上下內距由容器自己給(data-layout-body="fill",tokens/layoutSpace/layoutSpace.css;2026-11-17 A102 起不在本檔寫值):
          資訊面板最後是一般元素(layoutSpace.spec.md「檔案資訊」DescriptionList = element),
          FileViewer 會擋住頁面而且高度撐滿 → 規則 4 第 1 列 = bottom 48(user 2026-10-28「這個沒問題」)。最後一個 DescriptionList 列
          不自帶下內距(description-list.tsx `last:pb-0`),這段距離只由這一層給。
          說明 ↔ 檔案資訊 = 區塊 ↔ 區塊:一條隱形分隔線的位置,上下各 loose(合計 loose × 2;layoutSpace.spec.md 規則 3「組 ↔ 組」,
          user 2026-11-06 #18「照你建議」= 乙)。區塊感夠(兩塊各有標題)→ 不畫線;只有 loose 時「檔案資訊」標題離上一塊(16)
          比離自己的清單還近,看起來黏在上面那塊。 */}
      <ScrollArea className="flex-1 min-h-0" data-file-scroll="">
        <div data-layout-body="fill" className={cn(
          'flex flex-col gap-[calc(var(--layout-space-loose)*2)]',
          'px-[var(--layout-space-loose)]',
        )}>
        {/* 說明 — 用 DS Field + FieldLabel + Textarea(2026-04-20 B12 決策:
            FileViewer 一律消費 DS Field 家族,不手刻 `<span>label` + raw control) */}
        <Field>
          <FieldLabel>{labels.descriptionLabel}</FieldLabel>
          <Textarea
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={restoreOnEscape}
            {...escapeLayerProps(dirty)}
            readOnly={readOnly}
            placeholder={readOnly ? labels.descriptionPlaceholderReadOnly : labels.descriptionPlaceholderEdit}
            rows={5}
          />
        </Field>

        {/* 檔案資訊 — 用 DS DescriptionList horizontal + divided:
            - section header 用 FieldLabel 同款 typography 保視覺一致
            - DescriptionList orientation="horizontal" divided 提供 row 下底線
              對齊格線,key 長度不一也易讀
            - 不再手刻 dl/dt/dd — canonical 由 DS primitive own */}
        {/* heading → first-item gap = item → item gap(Gestalt proximity,見 description-list.spec.md) */}
        <div className="flex flex-col gap-[var(--layout-space-tight)]">
          <span className="text-body font-normal text-foreground">{labels.fileInfoHeading}</span>
          <DescriptionList orientation="horizontal" divided>
            <DescriptionItem label={labels.fileNameLabel}>{file.name}</DescriptionItem>
            <DescriptionItem label={labels.fileTypeLabel}>{file.mimeType}</DescriptionItem>
            {sizeText && (
              <DescriptionItem label={labels.fileSizeLabel}>
                <span className="tabular-nums">{sizeText}</span>
              </DescriptionItem>
            )}
            {file.metadata &&
              Object.entries(file.metadata).map(([k, v]) => (
                <DescriptionItem key={k} label={k}>{String(v)}</DescriptionItem>
              ))}
          </DescriptionList>
        </div>
        </div>
      </ScrollArea>
    </aside>
  )
})

// ─── Filmstrip ────────────────────────────────────────────────────────────────

interface FilmstripProps {
  files: FileInfo[]
  activeIndex: number
  onSelect: (index: number) => void
  labels: Pick<Required<FileViewerLabels>, 'filmstripLabel' | 'scrollLeft' | 'scrollRight' | 'extensionFallback' | 'imageLoadFailedNoDownload'>
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const THUMB_SIZE = 64 // px, 固定
const THUMB_ICON_SIZE = 20 // px, 固定,不跟著縮圖放大(file-viewer.spec.md「Filmstrip 規則」Thumb 內容)
/** 縮圖列放哪一張圖:有給縮圖就用縮圖,圖片檔沒給就用原圖,其他檔案沒有圖(file-viewer.spec.md「Filmstrip 規則」Thumb 內容) */
const thumbSource = (file: FileInfo | undefined) => file && (file.thumbnailSrc || (canRenderImage(file) ? file.url : undefined))

// React.memo(2026-07-06 D3):wheel-zoom 每 tick(trackpad 60Hz+)setZoom → shell 全 chrome
// re-render,Filmstrip(N thumbs × cn + buildFadeMask)是最貴的無關 subtree。props 已全穩定
// (files=prop / activeIndex=primitive / onSelect=setIndex useCallback / labels=useMemo)→ memo 真命中。
const Filmstrip = React.memo(function Filmstrip({ files, activeIndex, onSelect, labels }: FilmstripProps) {
  // 每張縮圖(網址):現在是不是載入失敗、重新載入過幾次。次數放進 <img> 的 key,跟失敗記在同一份 ——
  // 圖剛好在選到它的同一刻失敗時,React 把「記下失敗」與「重新載入」一起算,只記失敗會前後抵銷、壞掉的那張一直留著;次數多了一次,就一定換成新的一張
  const [loads, setLoads] = React.useState<ReadonlyMap<string, { failed: boolean; retries: number }>>(() => new Map())
  const [loadedUrls, setLoadedUrls] = React.useState<ReadonlySet<string>>(() => new Set())
  // 選到的那張重新載入,跟大圖一致(網路恢復後切回來,大圖與縮圖一起好);用 layout effect 的理由同 ImageOrFailure
  const activeSrc = thumbSource(files[activeIndex]) ?? ''
  const isNewPick = useOncePer()
  useLayoutEffect(() => {
    const reload = () => setLoads((all) => {
      const last = all.get(activeSrc)
      return last?.failed ? new Map(all).set(activeSrc, { failed: false, retries: last.retries + 1 }) : all
    })
    if (isNewPick(activeIndex, activeSrc)) return reload()
    if (loads.get(activeSrc)?.failed) return retryBehind(activeSrc, reload)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 2026-12-27 只看選到哪張與再打開;加上 loads 會一失敗就再抓
  }, [activeIndex, activeSrc])
  const { scrollRef, atStart, atEnd, canScroll } = useOverlaidScrollEdges<HTMLDivElement>()
  const scrollByPage = useScrollByPage(scrollRef)
  const maskImage = buildFadeMask({ canScroll, atStart, atEnd, reserveArrowWidth: ARROW_BUTTON_WIDTH_CSS })  // 箭頭實際寬(跟著密度;horizontal-overflow 單一來源,2026-12-17 起不再寫死 32)

  // 目前那張(aria-current)置中:切換檔案(點縮圖 / ← → / 程式改 index)、Tab 鍵焦點、縮放視窗 —— 同一個 primitive
  //(horizontal-overflow.spec.md「選到就露出來」,對齊 B;2026-11-11 前這裡自己寫一份 scrollIntoView,只看 activeIndex)
  useRevealSelected(scrollRef, {
    itemSelector: '[data-thumb-index]',
    selectedAttribute: { name: 'aria-current', value: 'true' },
    reserveArrowWidth: ARROW_BUTTON_WIDTH_CSS,
  })

  return (
    <div
      className={cn(
        // Chrome — bg-surface-raised 同 Toolbar / InfoPanel(token semantic「遮蓋型浮層」)
        'relative shrink-0 h-24 bg-surface-raised border-t border-divider',
        // 補 pt-px:置中格 = 96 − 上框線 1 − 1 = 94(偶數),64 的縮圖上緣落在整數像素(17)。不補時置中格 95、上緣 16.5 ——
        // 影像縮圖 Chrome 吸到整數看不出差,非影像縮圖(圖示 + 副檔名)的內容比框高 1px(BL-647 實量)。置中格取偶數同 chrome-header.tsx(BL-634);
        // 頁首補在框線對面,這裡補在同一邊、縮圖框留在改前畫出來的位置(file-viewer.spec.md「Filmstrip 規則」:以看得到的區域置中、取偶數)
        'pt-px',
        // 左右 loose 不放這一層:捲動區、箭頭(left-0 / right-0)與淡出遮罩都要貼縮圖列左右邊,loose 放進捲動內容(下面的內層群組),
        // 縮圖捲到一半時一路到邊才被切,捲到最左 / 最右才露出 loose(scroll-area.spec.md「捲動區撐到邊界」,BL-632)
        'flex items-center',
      )}
    >
      {canScroll && !atStart && (
        <OverflowScrollArrow direction="left" aria-label={labels.scrollLeft} onClick={() => scrollByPage('left')} />
      )}
      <div
        ref={scrollRef}
        className={cn(
          'flex items-center',
          // 刻意隱藏 native scrollbar + 用 fade-mask(horizontal-overflow pattern)
          '[scrollbar-width:none] overflow-x-auto overflow-y-hidden h-full py-2',
          'w-full',
        )}
        style={{
          maskImage,
          WebkitMaskImage: maskImage,
        }}
      >
        {/* 內層 wrapper:mx-auto 讓 thumbs 在少量時水平置中,多量溢出時 mx-auto = 0 自然轉 scroll。
            gap-[var(--layout-space-tight)] 走 DS density-aware token(不用 raw gap-1)——
            filmstrip 是
            少量置中 / 多量靠 start scroll。
            ARIA role="group"(非 tablist):filmstrip 是「選圖導航」不是「切換 N 個 tabpanel」——
            lightbox 縮圖膠卷只有單一 viewport,不符 W3C tabs pattern(tab MUST 對應自己的 tabpanel + roving tabindex)。
            語意 = group + button + aria-current。 */}
        <div
          role="group"
          aria-label={labels.filmstripLabel}
          className="flex items-center gap-[var(--layout-space-tight)] mx-auto shrink-0 px-[var(--layout-space-loose)]"
        >
        {files.map((file, i) => {
          const active = i === activeIndex
          const src = thumbSource(file)
          const TypeIcon = fileTypeIcon(file.name)
          const ext = fileExtension(file.name).toUpperCase() || labels.extensionFallback
          const { failed, retries } = loads.get(src ?? '') ?? { failed: false, retries: 0 }
          return (
            <button
              key={file.id}
              type="button"
              aria-current={active ? 'true' : undefined}
              // 檔案本身(原圖)載入失敗才說;給的縮圖載不出來等於沒有縮圖,檔案照樣打得開
              aria-label={`${filePositionLabel(i, files.length, file.name)}${failed && src === file.url ? `, ${labels.imageLoadFailedNoDownload}` : ''}`}
              data-thumb-index={i}
              onClick={(e) => e.defaultPrevented || onSelect(i)} // 連點的後半段已取消(useRevealSelected)
              className={cn(
                // 底色不掛在按鈕上:`bg-muted` 是「靜態非互動 surface」(color.spec.md「能不能當可互動元素的靜止底」:
                // `--muted` 不可以),縮圖鈕是可點的;它只當**佔位層**(沒有預覽圖時的檔案圖示 + 副檔名)的底,
                // 有圖時圖填滿整格、看不到底。
                'shrink-0 rounded-md overflow-hidden',
                // 2026-09-07 C14:選中與鍵盤焦點原本都是 `ring-2` + `--ring: var(--primary)`
                // (`semantic.css#--ring` 是全 repo 唯一定義)→ 已選中的縮圖被聚焦時 **0 像素變化**,
                // 看不出焦點在哪(選中與焦點指示必須在視覺上分得開)。
                // 解法:兩者走不同通道 + 不同位置 —— 選中留在 ring(box-shadow,貼著圖),
                // 焦點改走 outline 並**往內**畫。往內的理由:
                //   縱向**不是**理由 —— 縮圖列 `h-full py-2 items-center`,縮圖上下各有 15.5px,往外的 4px 放得下。
                //   真正的理由是**橫向捲到邊**:視窗窄到膠卷溢出時(420px 寬),
                //   貼在左緣(或右緣)那張的淨空是 **0.00px**,往外的 4px 會被 `overflow-x-auto`(:605)切掉;
                //   (BL-632 起左右 loose 在捲動內容裡:捲到最左 / 最右時邊上那張離邊一份 loose,捲到一半時貼邊那張照樣被切)
                //   邊緣另有 48px 漸層遮罩會再淡掉一截。依 focus-canonical「問題二」規格允許的位置裡有貼邊的 → 整個元件往內。
                // 不可寫 `outline-none`(它把 --tw-outline-style 設成 none,會讓下面三條靜默失效,
                // 見 steps.tsx 同款事故)。
                'focus-visible:focus-ring-inset',
                // 不寫 transition-shadow:滑過外框(ring-border → ring-border-hover)一律瞬間(motion.spec.md「hover 回饋不做過渡」,
                // 2026-09-26 L9 延伸,user:「確定這樣才是一致設計語言就做」)。同一條 ring 也畫選中框,所以選中切換跟著瞬間 ——
                // 同 Chip / SegmentedControl 的選中色(motion.spec.md「同一組屬性若也被選中 / 聚焦 / 按壓改變」那一句)。
                active
                  ? 'ring-2 ring-primary'
                  : 'ring-1 ring-border hover:ring-border-hover',
              )}
              style={{ width: THUMB_SIZE, height: THUMB_SIZE }}
            >
              <AspectRatio ratio={1} className="w-full h-full">
                {/* 沒有圖、或圖載入失敗 → 那種檔案的圖示 + 副檔名(file-viewer.spec.md「Filmstrip 規則」) */}
                {src && !failed ? (
                  <img
                    key={`${src} ${retries}`}
                    src={src}
                    alt=""
                    aria-hidden
                    // 跟大圖同一個白底,也是載入後才墊(image-renderer.tsx)
                    data-theme={loadedUrls.has(src) ? 'light' : undefined}
                    className={cn('w-full h-full object-cover', loadedUrls.has(src) && 'bg-surface text-foreground')}
                    draggable={false}
                    onLoad={() => setLoadedUrls((urls) => new Set(urls).add(src))}
                    onError={() => setLoads((all) => new Map(all).set(src, { failed: true, retries }))}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-0.5 bg-muted">
                    <TypeIcon size={THUMB_ICON_SIZE} className="text-fg-muted" aria-hidden />
                    <span className="text-footnote text-fg-muted font-medium">{ext}</span>
                  </div>
                )}
              </AspectRatio>
            </button>
          )
        })}
        </div>
      </div>
      {canScroll && !atEnd && (
        <OverflowScrollArrow direction="right" aria-label={labels.scrollRight} onClick={() => scrollByPage('right')} />
      )}
    </div>
  )
})

// ─── FileViewer (shell) ───────────────────────────────────────────────────────

/**
 * i18n-able labels for FileViewer chrome / controls.
 * All keys are optional — defaults are CJK (see `DEFAULT_LABELS`).
 * Consumer typically spreads partial override:
 *   `<FileViewer labels={{ close: 'Close', download: 'Download' }} />`
 */
// code-quality-allow: dead-export — public API surface — consumer-exposed for future use
export interface FileViewerLabels {
  /** 工具列「縮小」鈕(−)ARIA label —— 2026-10-20 前寫死在 ZoomInput、不能覆寫(獨立驗證 OV-10 同族) */
  zoomOut?: string
  /** 工具列「放大」鈕(+)ARIA label */
  zoomIn?: string
  /** Zoom input ARIA label */
  zoomInput?: string
  /** Zoom menu trigger ARIA label */
  zoomMenu?: string
  /** 縮放選單「符合寬度」 */
  fitWidth?: string
  /** 縮放選單「符合頁面」(快捷鍵 F 同一件事) */
  fitPage?: string
  /** Info panel toggle button — shown when panel is OPEN */
  infoToggleCollapse?: string
  /** Info panel toggle button — shown when panel is CLOSED */
  infoToggleExpand?: string
  /** Download button ARIA label */
  download?: string
  /** Close viewer button ARIA label */
  close?: string
  /** InfoPanel outer aside ARIA label */
  detailPanel?: string
  /** InfoPanel heading text */
  detailsHeading?: string
  /** InfoPanel close button ARIA label */
  detailPanelClose?: string
  /** Description textarea placeholder (readOnly) */
  descriptionPlaceholderReadOnly?: string
  /** Description textarea placeholder (editable) */
  descriptionPlaceholderEdit?: string
  /** Detail section — file info section heading */
  fileInfoHeading?: string
  /** Filmstrip group ARIA label（role="group" + thumb button + aria-current,非 tablist）*/
  filmstripLabel?: string
  /** Previous-file nav button ARIA label */
  previousFile?: string
  /** Next-file nav button ARIA label */
  nextFile?: string
  /** 縮圖列左捲動箭頭的讀屏名稱(2026-11-29;預設與 Tabs / ChipGroup 同一句「向左捲動」) */
  scrollLeft?: string
  /** 縮圖列右捲動箭頭的讀屏名稱(預設「向右捲動」) */
  scrollRight?: string
  /** 沒有 renderer 能預覽時(兜底畫面)的說明;參數 = 檔案的 MIME 類型(沒有時是 `unknown`) */
  previewUnavailable?: (mimeType: string) => string
  /** 同上,但 `allowDownload={false}`(沒有下載鈕)時用 —— 不叫人下載 */
  previewUnavailableNoDownload?: (mimeType: string) => string
  /** 圖片載入失敗時的說明 */
  imageLoadFailed?: string
  /** 同上,但 `allowDownload={false}`(沒有下載鈕)時用 —— 不叫人下載 */
  imageLoadFailedNoDownload?: string
  /** InfoPanel 說明欄位的標籤 */
  descriptionLabel?: string
  /** InfoPanel 檔案資訊「檔名」列 */
  fileNameLabel?: string
  /** InfoPanel 檔案資訊「類型」列 */
  fileTypeLabel?: string
  /** InfoPanel 檔案資訊「大小」列 */
  fileSizeLabel?: string
  /** 縮圖佔位層讀不到副檔名時顯示的字 */
  extensionFallback?: string
  /** 檢視器對話框的讀屏標題(視覺隱藏);參數 = 目前檔名 */
  dialogTitle?: (fileName: string) => string
}

// DS defaults(中文);逐鍵:`labels` prop → I18nProvider `file-viewer.<鍵>` → 這裡
const DEFAULT_LABELS: Required<FileViewerLabels> = {
  zoomOut: '縮小',
  zoomIn: '放大',
  zoomInput: '縮放比例',
  zoomMenu: '開啟縮放選單',
  fitWidth: '符合寬度',
  fitPage: '符合頁面',
  infoToggleCollapse: '收合詳細資訊面板',
  infoToggleExpand: '展開詳細資訊面板',
  download: '下載檔案',
  close: '關閉檢視器',
  detailPanel: '檔案詳細資訊',
  detailsHeading: '詳細資訊',
  detailPanelClose: '關閉詳細資訊',
  descriptionPlaceholderReadOnly: '尚無說明',
  descriptionPlaceholderEdit: '為這個檔案加上說明…',
  fileInfoHeading: '檔案資訊',
  filmstripLabel: '檔案佇列',
  previousFile: '上一個檔案',
  nextFile: '下一個檔案',
  // 縮圖列左右箭頭:預設字住 horizontal-overflow(三個消費者同一句)
  ...OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS,
  previewUnavailable: (mimeType) => `無法在瀏覽器中預覽此檔案類型（${mimeType}）。請下載後檢視。`,
  previewUnavailableNoDownload: (mimeType) => `無法在瀏覽器中預覽此檔案類型（${mimeType}）。`,
  imageLoadFailed: '圖片載入失敗。請下載後檢視。',
  imageLoadFailedNoDownload: '圖片載入失敗。',
  descriptionLabel: '說明',
  fileNameLabel: '檔名',
  fileTypeLabel: '類型',
  fileSizeLabel: '大小',
  extensionFallback: '檔',
  dialogTitle: (fileName) => `檔案檢視器：${fileName}`,
}

export interface FileViewerProps
  extends Omit<
    React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>,
    'onOpenChange' | 'tabIndex'
  > {
  files: FileInfo[]
  /**
   * **並存區域**(opt-in,中性契約)。傳入之後,這個檢視器開著時**這些節點仍然可用**,
   * 其餘一切被抑制。不傳 = 行為與過去完全相同(標準 modal)。
   *
   * 與 `Dialog` 的同名 prop 是同一份契約、同一個 primitive
   * (`lib/overlay-coexistence.ts`)—— 因為 FileViewer **直接建 Radix Root/Portal**、
   * 不經 DS Dialog,只改 Dialog 會漏掉它(2026-09-08 跨模型審查指出)。
   *
   * ⚠️ 傳了它,Root 會走 `modal={false}`,並擋掉來自常駐區域的 outside dismiss;有一種情況照一般檢視器開,同 `Dialog`(dialog.spec.md「並存」)。
   */
  persistentElements?: () => Element[]
  /** Portal 目的地(同 Dialog):模擬瀏覽器畫布時傳入帶 transform 的容器。 */
  portalContainer?: HTMLElement | null
  /**
   * 並存遮罩要蓋的宿主(同 Dialog `maskContainer`,只在傳 `persistentElements` 時有作用);省略 = 只蓋本體的容器。
   * AppShell 裡傳 `useAppShell().coexistence.maskContainer`:遮罩蓋整個宿主、本體在定位框裡(2026-11-28);
   * 遮罩分兩段,跟本體同一個容器那段在本體之下、宿主其餘部分由傳到這裡的另一段蓋(2026-11-29)。
   */
  maskContainer?: HTMLElement | null
  initialIndex?: number
  /** Controlled open state。與 `defaultOpen` 二擇一。 */
  open?: boolean
  /** Uncontrolled open 預設(2026-04-25 加,對齊 Dialog/Sheet/Popover dual-mode canonical)。 */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** 當前索引(controlled);consumer 想自己控制 active file 時傳。不傳則 shell 管理。 */
  index?: number
  onIndexChange?: (index: number) => void
  /** 當前檔案 description 變化。consumer 負責持久化。readOnly 為 true 時不觸發。 */
  onDescriptionChange?: (fileId: string, description: string) => void
  /** true → InfoPanel 的 description textarea 為 readOnly。預設 false。 */
  readOnly?: boolean
  /** 顯示底部 filmstrip。預設 false;files.length < 2 時自動隱藏。 */
  showFilmstrip?: boolean
  /** 是否提供 download 按鈕。預設 true。 */
  allowDownload?: boolean
  /** 自訂 download 行為;未傳則用 anchor download attribute。 */
  onDownload?: (file: FileInfo) => void
  /** i18n labels override. Partial — 逐鍵:本 prop → I18nProvider `file-viewer.<鍵>` → DS defaults. */
  labels?: FileViewerLabels
}

const ViewerPortal = createOverlayPortal(DialogPrimitive.Portal, ignoreHeldPress, true)
/** 使用者按在檢視器上、瀏覽器卻認成按在遮罩上的那幾下(檢視器替常駐區讓開著);鍵是事件本身,用完就跟著消失 */
const pressedOnViewer = new WeakSet<Event>()

const FileViewer = /* @__PURE__ */ outsideWhileOpen(React.forwardRef<HTMLDivElement, FileViewerProps>(function FileViewer({
  files,
  persistentElements: persistentElementsProp,
  portalContainer,
  maskContainer,
  initialIndex = 0,
  open: openProp,
  defaultOpen,
  onOpenChange,
  index: indexProp,
  onIndexChange,
  onDescriptionChange,
  readOnly = false,
  showFilmstrip = false,
  allowDownload = true,
  onDownload,
  labels: labelsOverride,
  className,
  onOpenAutoFocus,
  onCloseAutoFocus,
  onEscapeKeyDown,
  ...props
}, ref) {
  // 逐鍵:labels prop → I18nProvider `file-viewer.<鍵>` → DEFAULT_LABELS(memo:字表與 labels prop 沒變就同一份,Filmstrip / InfoPanel 的 memo 才命中)
  const labels: Required<FileViewerLabels> = useI18nLabels('file-viewer', DEFAULT_LABELS, labelsOverride)
  // Open:受控/非受控雙模式鏡像(消費 DS useControllable;select-menu.tsx 2026-06-11 同修先例)。
  // 原本 keyboard shortcuts effect 與 index-reset effect 直接讀 `open` prop ——
  // uncontrolled(defaultOpen)場景 open === undefined,兩 effect 永遠不啟動(快捷鍵全失效
  // + 重開不重置 index),Toolbar X / backdrop click 的 onOpenChange?.(false) 也是 no-op。
  // 鏡像後 effect / close 都走 mirror:controlled 時純 passthrough,
  // uncontrolled 時 internal state 為準 + onOpenChange 僅通知。
  const [openState, setOpen] = useControllable<boolean>({
    value: openProp,
    defaultValue: defaultOpen ?? false,
    onChange: onOpenChange,
  })
  // 側欄內容畫兩份時,被 Menu 浮層蓋住的那一份當作沒開(lib/overlay-portal.tsx)。其他浮層只在畫出去那一步擋;這裡連 open 一起收,
  // 因為本元件還有跟著 open 走、不在 Portal 裡的行為:整頁按鍵(下方 keydown)與把檢視器以外設成 inert(useOverlayCoexistence)
  const covered = useCoveredCopy()
  // 打開時底下已經有照一般開著的 → 這一次照一般檢視器開
  const open = openState && !covered, { keep: persistentElements, forced, raised, onLayer, opening } = useCoexistOpen(open, persistentElementsProp)
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  // 開啟當下握著焦點的元素(縮圖 / 「預覽」鈕 / 選單項…):關閉後還給它。FileViewer 由受控 `open` 開、沒有 Radix 觸發點,
  // Radix 沒有東西可還 → 2026-09-30 前關閉後焦點掉到 body(實測)。記 / 還都走 DialogContent / SheetContent 同一支預設
  // (lib/overlay-focus-return.ts useTriggerlessFocusReturn):開啟者住在會跟著關掉的選單裡(附件列「⋯」→ 預覽)時改記那個選單的觸發鈕
  // (persistentOpenerOf)。2026-10-20 前本元件自己記 captureFocusOrigin、少了這一步 → 從選單項開、關閉後焦點掉到 body(獨立驗證 OV-01 實測)。
  // 並存(persistentElements)時 Radix Root 走 modal={false} → 非 modal:按在常駐區收起不搶。
  const focusReturn = useTriggerlessFocusReturn(!persistentElements)
  // FileViewer 是 fullscreen content-consumption dialog:開啟即把焦點放到 shell,讓 Radix FocusScope 立即接管、但不誤觸第一個 toolbar
  // control / Tooltip。先記開啟者(FocusScope 派發這個事件時焦點還沒搬進來;住在選單裡的開啟者改記選單的觸發鈕),
  // 再跑 consumer 的;consumer 沒擋預設才由本元件阻止 Radix default 並聚焦 Content。
  const handleOpenAutoFocus = (event: Event) => {
    focusReturn.onOpenAutoFocus(event)
    onOpenAutoFocus?.(event)
    if (event.defaultPrevented) return
    event.preventDefault()
    if (!focusInLaterFloat(contentRef.current)) contentRef.current?.focus({ preventScroll: true })
  }
  // 關閉 → 焦點還給開啟者(consumer 的 handler 先跑、擋了預設就不接;並存模式非 modal:按在常駐區收起不搶)
  const handleCloseAutoFocus = (event: Event) => {
    onCloseAutoFocus?.(event)
    focusReturn.onCloseAutoFocus(event)
  }
  // 還焦點的時機 = 關閉的那一刻,不等收起動畫(keyboard-model-canonical.md「關了之後焦點去哪」;待辦總帳 R1b-FN1b),跟 DialogContent /
  // SheetContent 接同一支(lib/overlay-focus-return.ts useExitStartFocusReturn):等動畫播完才還的話,
  // 這段期間按的 Tab 會被吃掉;同一支也撤掉這次開啟加上的 aria-hidden、淡出中的內容 inert。
  // 關閉那一刻的還只接 Radix modal(不是 modal 的只在拿掉前一刻離開;減少動態時當場拿掉、還焦點):並存(persistentElements → Root 走 modal={false})的宿主 inert 綁在內容卸載(lib/overlay-coexistence.ts),
  // 提早還會還進 inert 的區域 → 照舊卸載時還(同 DialogContent)。radixDefault 同 DialogContent;FileViewer 由受控 open 開、沒有 Radix 觸發點,
  // 這一步什麼都不做,開啟者由 focusReturn 還。
  const isModal = !persistentElements
  const exitFocus = useExitStartFocusReturn({
    onCloseAutoFocus: handleCloseAutoFocus,
    onOpenAutoFocus: handleOpenAutoFocus,
    modal: isModal,
  })
  // 先取出 ref 再用(同 PopoverContent 的 attachExitFocus;理由見 DialogContent 同一段)
  const attachExitFocus = exitFocus.ref
  const setContentRef = useComposedRefs<HTMLDivElement>(React.useCallback((node: HTMLDivElement | null) => {
      contentRef.current = node
      attachExitFocus(node, !isModal && leaveBeforeRemoval)
    }, [isModal, attachExitFocus]), ref)

  // Index:uncontrolled fallback。連同當時的清單一起記:開著時清單變了 → 跟著正在看的那個檔;它被拿掉 → 留在同一個位置、後面沒有了就往前一個;
  // 舊的一個都不剩(整份換掉、資料晚到)→ initialIndex(file-viewer.spec.md「開著時清單變了」;跟著同一個檔同 lightGallery `updateSlides`)
  const [at, setAt] = React.useState({ files, index: initialIndex })
  const seenId = at.files[at.index]?.id
  const kept = files[at.index]?.id === seenId ? at.index : files.findIndex((f) => f.id === seenId)
  const activeIndex = clampIndex(indexProp ?? (kept >= 0 ? kept : files.some((f) => at.files.some((old) => old.id === f.id)) ? at.index : initialIndex), files)
  const file = files[activeIndex]

  const setIndex = React.useCallback(
    (next: number) => {
      const index = clampIndex(next, files)
      if (indexProp === undefined) setAt({ files, index })
      onIndexChange?.(index)
    },
    [files, indexProp, onIndexChange],
  )

  // 開啟時重置為 initialIndex(controlled 用不到);開著時位置被清單帶著變了 → 通知(controlled 只有超出清單時,同一處只通知一次)
  const isNewOpen = useOncePer(), isNewSpot = useOncePer()
  React.useEffect(() => {
    const from = indexProp ?? at.index
    const opened = isNewOpen(open, initialIndex)
    const moved = isNewSpot(from, activeIndex, files.length) && activeIndex !== from
    if (!open) return
    if (opened) setAt({ files, index: initialIndex })
    else if (file && moved) setIndex(activeIndex)
    else if (file && indexProp === undefined && at.files !== files) setAt({ files, index: activeIndex })
  }, [open, initialIndex, files, file, indexProp, at, activeIndex, seenId, setIndex, isNewOpen, isNewSpot])

  // Info panel open state(shell own)
  const [infoOpen, setInfoOpen] = React.useState(false)
  // 2026-07-06 D3 perf:抽 useCallback 穩定 identity——InfoPanel 上了 React.memo(見上),
  // inline arrow 每 render 新 identity 會打穿 memo shallow-compare。
  const handleInfoToggle = React.useCallback(() => setInfoOpen((o) => !o), [])
  const handleInfoClose = React.useCallback(() => setInfoOpen(false), [])
  const handleClose = React.useCallback(() => setOpen(false), [setOpen])

  // Zoom state(shell own,renderer 消費 + 回報)
  const [zoom, setZoom] = React.useState(100)
  // 切換檔案時不再 setZoom(100)— 把「下一張該怎麼初始化 zoom」的決定權交給 renderer:
  //   image-renderer 自己 watch file.url change → reset loaded → onLoad → 重 fit-page。
  //   原本 setZoom(100) 在 cache 命中(onLoad 沒 fire)時會卡 100% 不 fit(user 抓的 bug)。

  // Fit request(shell → renderer 指令;nonce 遞增讓重複同 fit 也觸發 renderer)
  const [fitRequest, setFitRequest] = React.useState<{ fit: ZoomFit; nonce: number } | null>(null)

  // Renderer capabilities(mount 時 renderer emit)
  const [capabilities, setCapabilities] = React.useState<FileRendererCapabilities>({
    zoom: false,
  })


  const Renderer = file && resolveRenderer(file)

  // Fit-to-* 下指令給 renderer,renderer 算 container/image 比例後透過 onZoomChange 回報
  const handleFit = React.useCallback((fit: ZoomFit) => {
    setFitRequest((prev) => ({ fit, nonce: (prev?.nonce ?? 0) + 1 }))
  }, [])

  // Download handler
  const handleDownload = React.useCallback(() => {
    if (!file) return
    if (onDownload) return onDownload(file)
    // 預設:anchor download(同源檔案有效;跨域由 consumer 提供 onDownload)
    const a = document.createElement('a')
    a.href = file.url
    a.download = file.name
    a.target = '_blank'
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }, [file, onDownload])

  // Keyboard shortcuts —— **作用域限定在檢視器自己那一區**。
  //
  // 舊版只排除 input / textarea / contentEditable,其餘一律接手。在「檢視器是唯一可聚焦的
  // 東西」的年代看不出問題,但那是**被 modal 遮住而剛好沒事**,不是真的有作用域。
  // 一旦有東西與它並存(agent 原則 v14 條 A/B:有 URL 的內容與 agent 並列可操作),
  // 在旁邊那一區的**按鈕**上按方向鍵 / `+` / `f`,就會操作到這個檢視器 ——
  // 使用者的視線根本不在這裡(2026-09-08 跨模型審查指出)。
  //
  // 判準改成「事件來源在不在檢視器內」:不在就完全不接手。
  // 焦點不在任何地方(activeElement 是 body)時仍接手 —— 那是檢視器剛開、還沒 autofocus 的一瞬間。
  React.useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (/^(INPUT|TEXTAREA)$/.test(target?.tagName ?? '') || target?.isContentEditable) return
      if (!contentRef.current?.contains(target) && (document.activeElement ?? document.body) !== document.body) return
      // 帶修飾鍵的組合留給瀏覽器與應用程式(尋找、縮放頁面、上一頁);Shift 不擋,多數鍵盤的 `+` 要按它
      if (hasModifier(e)) return

      const acts: Record<string, () => void> = {
        ...(files.length > 1 && { ArrowLeft: () => setIndex(activeIndex - 1), ArrowRight: () => setIndex(activeIndex + 1) }),
        ...(capabilities.zoom && { '+': () => setZoom(nextZoomIn), '=': () => setZoom(nextZoomIn), '-': () => setZoom(nextZoomOut), 0: () => setZoom(100), f: () => handleFit('fit-page') }),
        i: handleInfoToggle,
      }
      const act = acts[e.key.length > 1 ? e.key : e.key.toLowerCase()]
      if (act) { e.preventDefault(); act() }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, activeIndex, files.length, setIndex, capabilities.zoom, handleFit, handleInfoToggle])

  // 這一下是不是從預覽內容上按下的(下方 backdrop click-to-close 用)
  const pressStartedOnContentRef = React.useRef(false)
  // 這一下是按在哪一顆淡出的箭頭上。按下當時記:觸控送 click 前會先補一個 mousemove,箭頭又顯示了;拖著圖在箭頭上放開也不算
  const pressStartedOnFadedArrowRef = React.useRef<HTMLButtonElement | undefined>(undefined)

  // Arrows idle auto-hide
  // 滑鼠移入 viewport → 顯示箭頭;持續 2.5 秒無 mouse move → 自動淡出(對齊世界級行為)。
  // 淡出後指標一動就會顯示,所以沒動就按 = 還按在剛才那一顆上:照樣換檔(下方 onClick)
  const [arrows, setArrows] = React.useState<'shown' | 'faded' | 'away'>('away')
  const idleTimerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const handleViewportMouseMove = React.useCallback(() => {
    setArrows('shown')
    clearTimeout(idleTimerRef.current)
    idleTimerRef.current = setTimeout(() => setArrows('faded'), 2500)
  }, [])
  const handleViewportMouseLeave = React.useCallback(() => {
    setArrows('away')
    clearTimeout(idleTimerRef.current)
  }, [])
  React.useEffect(() => () => clearTimeout(idleTimerRef.current), [])

  // 並存:保留集合 = 這個檢視器的 Content + 呼叫端指定的常駐區域。
  // 與 Dialog 走同一支 primitive,不各寫一份。
  const keepCoexist = React.useMemo(
    () => (persistentElements
      // 還沒掛上時第一個就是 null,不濾掉:濾掉的話常駐區排到第一個,被當成本體,檢視器自己反而停用
      ? () => [contentRef.current!, ...persistentElements()]
      : undefined),
    [persistentElements],
  )
  // 綁 `open`:controlled 關閉時元件仍掛著,不綁的話抑制不會解除(R3 生命週期反例)
  useOverlayCoexistence(open && !!persistentElements, keepCoexist)
  // 框外事件守衛與 Dialog 共用同一份(`lib/overlay-coexistence.ts` createPersistentGuard):保留區子樹 /
  // 保留區自己開出來的浮層(含關閉中)/ 疊在上面的另一個 dialog 都不算框外。2026-09-10 前這裡少了第 2 條(只在 dialog.tsx 修),
  // 同款缺口一次收掉。傳原始事件本身(不是 target):按下當時的傳遞路徑才判得出觸控時已卸載的入口鈕 / 代理遮罩(2026-11-28,同 dialog.tsx)。
  const insidePersistent = React.useMemo(
    () => (persistentElements ? createPersistentGuard(persistentElements, () => contentRef.current) : () => false),
    [persistentElements],
  )
  const guardOutside = outsidePressGuard(insidePersistent)
  // 按在檢視器自己身上的(`pressedOnViewer`)不是點外面:不關,也不告訴使用端
  const keepInside: typeof guardOutside = (handler) => (event) => pressedOnViewer.has(event.detail.originalEvent) ? event.preventDefault() : guardOutside(handler)(event)

  // 替常駐區(收起的 AI 入口鈕)讓開:遮罩在那裡挖了洞,看得到就要按得到,而檢視器鋪滿整塊、疊在洞上面。指標底下沒有檢視器自己的東西
  // (圖、按鈕、工具列)時,整塊先不接指標。不用 `clip-path` 挖:有的 Chrome 畫不對(lib/overlay-mask-geometry.ts)。觸控的 click 在放開時才找對象,按下時讓開來得及
  React.useEffect(() => {
    if (!open || !persistentElements) return
    const yieldToKept = (event: PointerEvent) => {
      const { type, pointerType, clientX: x, clientY: y } = event
      const body = contentRef.current, stage = body?.querySelector('[data-file-stage]')
      if (!body || !stage) return
      const under = document.elementsFromPoint(x, y).find((el) => !(el.contains(stage) || (stage.contains(el) && !el.closest('button, a[href], [role="button"]') && !pressedOnFileContent(stage, x, y))))
      // 不寫 `style`:那裡是 Radix 的,上面疊著對話框時它寫著停用
      // 觸控這一下結束就收回:手指沒有「移過去」,下一下按在檢視器上時會穿過它、打到遮罩
      const was = body.hasAttribute('data-yields'), over = pointerType === 'touch' && /^(click|pointercancel)$/.test(type)
      const yields = body.toggleAttribute('data-yields', !over && !!under && persistentElements().some((el) => el.contains(under)))
      // 按下才收回的(先用滑鼠按常駐區,再用手指按檢視器):這一下已經打在遮罩上,記下來給 `keepInside` 認。不擋冒泡:頁面上別的浮層要靠它收(item-anatomy.spec.md)
      if (type === 'pointerdown' && was && !yields) pressedOnViewer.add(event)
    }
    const types = ['pointermove', 'pointerdown', 'click', 'pointercancel'] as const
    for (const type of types) window.addEventListener(type, yieldToKept as EventListener, true)
    return () => { for (const type of types) window.removeEventListener(type, yieldToKept as EventListener, true) }
  }, [open, persistentElements])

  if (!file || !Renderer) return null // files 為空:不渲染

  const showFilmstripResolved = showFilmstrip && files.length > 1
  /** 上一個 / 下一個檔案的箭頭,左右只差位置、圖示、字與到底的那一端 */
  const stepArrow = (place: string, startIcon: typeof ChevronLeft, label: string, step: 1 | -1) => files.length > 1 && (
    <div
      data-step-arrow=""
      className={cn(
        place,
        'top-1/2 -translate-y-1/2 z-10',
        'transition-opacity duration-150 motion-reduce:duration-0',
        // arrows state 控制,或鍵盤聚焦時 a11y 強制顯示 —— 用 has-[:focus-visible] 不用 focus-within:
        // 滑鼠點箭頭 focus-within 就成立,2.5 秒沒動滑鼠也不淡出(file-viewer.spec.md「Prev/Next 檔案切換」;理由的住所 = item-anatomy.tsx `SUFFIX_HOVER_REVEAL_BY_GROUP` 的 JSDoc)
        arrows === 'shown' ? 'opacity-100' : 'opacity-0 pointer-events-none',
        'has-[:focus-visible]:opacity-100 has-[:focus-visible]:pointer-events-auto',
        // 到端點那一顆停用而不是拿掉:鍵盤按到底時焦點留在它身上、看得到框;滑鼠按到底立刻收起(同 Carousel)
        HIDE_AT_END_UNLESS_KEYBOARD,
      )}
    >
      <Button
        variant="text"
        size="md"
        iconOnly
        startIcon={startIcon}
        aria-label={label}
        disabled={step < 0 ? activeIndex <= 0 : activeIndex >= files.length - 1}
        onClick={() => setIndex(activeIndex + step)}
      />
    </div>
  )

  // Root 永遠餵 mirror(Radix 視角 controlled);uncontrolled 的 defaultOpen 由
  // useControllable internal state 承載,Radix Esc / dismiss 經 setOpen 同步回 mirror。
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen} modal={!persistentElements}>
      <ViewerPortal container={forced ? undefined : portalContainer} onLayer={onLayer} opening={opening}>
        {/* 遮罩跟本體同一個 Portal(同 dialog.tsx):同一次掛上、在容器裡緊排在本體前面,跟本體同一個疊放脈絡、在本體之下。分成兩個 Portal 時遮罩早一輪掛上,
            同一下打開的別的對話框會夾在中間,先後就記錯(lib/overlay-order.ts)。
            傳了 maskContainer(宿主比舞台大)時,舞台以外的宿主由 CoexistenceMask 自己的另一段蓋(2026-11-29 起分兩段,BL-080) */}
        {/* Overlay — FileViewer 固定深色氛圍,與 Dialog 共用 bg-overlay。
            **data-theme="dark"**(2026-04-30):Overlay 在 Portal 內、是 Content 的 sibling,
            不繼承 Content 內層的 dark 主題 → `--overlay` 默認 resolve 成 light theme α45 黑。
            FileViewer 永遠 dark(line 899 outer),mask 也須 dark token = α65 黑(更深)
            才語意一致。同 DropdownMenuContent Portal 處理(line 245)。 */}
        {persistentElements ? open && (
          // @theme-boundary-ok: 並存遮罩沒有文字,data-theme 只讓遮罩色解析成深色(兩段都帶;待辦 BL-080,components/AppShell/app-shell.spec.md 並存)
          <CoexistenceMask keep={persistentElements} maskContainer={maskContainer} data-theme="dark" />
        ) : (
          // @theme-boundary-ok: 遮罩沒有文字,data-theme 只讓 --overlay 解析成深色(components/FileViewer/file-viewer.spec.md;2026-12-28 複查)
          <DialogPrimitive.Overlay
            // 遮罩擋外部指標,畫在遮罩上面的(Toast、使用端疊在遮罩上的元素)照常可點,同 DialogOverlay(lib/overlay-modal-mask.ts;2026-12-16 BL-481)
            {...modalMaskProps}
            data-theme="dark"
            className={cn(
              'fixed inset-0 z-50 bg-overlay',
              surfaceMotion,
              'data-[state=closed]:fade-out-0 not-data-[state=closed]:fade-in-0',
            )}
          />
        )}
        <DialogPrimitive.Content
          data-file-viewer="" // styles/base.css 浮層裡的捲動區
          ref={setContentRef}
          // 檢視器沒有說明元件(只有 sr-only 標題)→ 不寫 aria-describedby;Radix 預設會指向一個不存在的 id
          // (lib/overlay-description.ts;獨立驗證 OV-15)。consumer 自己傳了就照 consumer 的(下方 {...props} 蓋過)
          aria-describedby={undefined}
          {...props}
          // modal:按在畫在遮罩上面的東西(Toast、使用端疊在遮罩上的元素)不算點外面、不關(同 DialogContent;lib/overlay-modal-mask.ts)。並存:使用端的先跑、常駐區接著由上方 keepInside 判,
          // 通知由 withToastInteraction 接(lib/toast-focus.ts,同 DialogContent):點它、焦點進去都不關
          onFocusOutside={keepInside(props.onFocusOutside)}
          {...(isModal ? { onPointerDownOutside: withModalMaskOutsidePress(props.onPointerDownOutside) }
            : { onPointerDownOutside: keepInside(props.onPointerDownOutside), onInteractOutside: withToastInteraction(keepInside(props.onInteractOutside)) })}
          tabIndex={-1}
          className={cn(
            // Edge-to-edge fullscreen,無 inset / 無 radius(與一般 Dialog 差別的所在)
            // @focus-suppress E — E 浮層程式落點;承擔者:dialog 殼,開啟時程式聚焦;內部工具列/縮圖各自有指示
            // 並存(有 persistentElements)降到並存 modal 的 z-40,與 Dialog 同一格(dialog.spec.md「並存」層級句):AI agent 浮層 z-[45]
            // 要蓋在它上面;一般(modal)維持 z-50。
            // 層級表 tokens/elevation/elevation.spec.md「疊放順序」第 4 / 6 列;閘 scripts/gates/browser/layer-order-invariant.mjs E(真建置量 z)。
            persistentElements ? 'fixed inset-0 z-40 outline-none data-[yields]:pointer-events-none' : 'fixed inset-0 z-50 outline-none',
            raised,
            surfaceMotion,
            'data-[state=closed]:fade-out-0 not-data-[state=closed]:fade-in-0',
            'data-[state=closed]:zoom-out-95 not-data-[state=closed]:zoom-in-95',
            className,
          )}
          // 開啟落點 / 關閉還焦點見上方 handleOpenAutoFocus / handleCloseAutoFocus / exitFocus
          onFocusCapture={focusReturn.recordOnFocusEntry(props.onFocusCapture)}
          onOpenAutoFocus={handleOpenAutoFocus}
          onCloseAutoFocus={exitFocus.onCloseAutoFocus}
          // 這一下 Esc 由誰處理(全 DS 一支,判準與出處住 lib/overlay-escape.ts withOverlayEscape):縮放比例輸入框用輸入法組字中不關;
          // 焦點所在控件宣告了自己還有一層且在這一層裡面 → 留給控件;並存時焦點在常駐區 → 不是這一層的、不關;其餘照舊關閉
          {...withOverlayEscape(onEscapeKeyDown, () => contentRef.current, insidePersistent)}
        >
          {/* 鎖 dark subtree。Density 繼承 page(不另設 data-density)。
              header 高度透過 `--chrome-header-height` 自動 density-aware(md=48 / lg=56)。
              ── Q1 mask 透明度(2026-04-30)──
              透明的地方點了會關、不透明的地方點了不關(file-viewer.spec.md「內容範圍」)。
              outer **不**設 bg → Overlay(`bg-overlay` α45/α65)透出 image 周圍區域,
              跟 Dialog mask 同 token。
              chrome(Toolbar / Filmstrip / InfoPanel)各自 `bg-surface-raised` opaque dark
              (chrome opaque vs mask 半透明,
              清楚區分 backdrop click 區 vs 互動區)。
              **不**用 bg-surface — dark mode `--surface = white α8` 半透明,outer 透明時
              無 dark backdrop 撐 → 視覺洗白。
              外面區域(清單住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」)給的預設尺寸不往檢視器裡傳(field-context.ts FieldSurfaceSizeBoundary)。 */}
          <FieldSurfaceSizeBoundary>
          <div
            data-theme="dark"
            className="w-full h-full flex flex-col text-foreground"
          >
            {/* Accessible title — 視覺隱藏但 screen reader 讀得到 */}
            <DialogPrimitive.Title className="sr-only">
              {labels.dialogTitle(file.name)}
            </DialogPrimitive.Title>
            <FileAnnouncer position={filePositionLabel(activeIndex, files.length, file.name)} />

            <Toolbar
              file={file}
              capabilities={capabilities}
              zoom={zoom}
              onZoomChange={setZoom}
              onFit={handleFit}
              infoOpen={infoOpen}
              onInfoToggle={handleInfoToggle}
              onDownload={handleDownload}
              allowDownload={allowDownload}
              onClose={handleClose}
              labels={labels}
            />

            {/* 主區:Viewport + 可選 InfoPanel(右側)
                Arrows visibility = arrows(state)控制:mouse move 顯示 / 2.5s idle 隱藏 / mouse leave 立即隱藏 */}
            <div className="flex-1 min-h-0 flex">
              <div
                data-file-stage=""
                className="relative flex-1 min-w-0"
                onMouseMove={handleViewportMouseMove}
                onMouseLeave={handleViewportMouseLeave}
                // Backdrop click-to-close:點預覽內容以外的暗色處關閉,跟 modal mask 同 idiom。內容在哪由預覽元件標(pressedOnFileContent)。
                // 按下時在內容上、放開時在外面(拖選文字、拖曳放大的圖)也不關 —— 瀏覽器仍會送 click,所以按下那一刻就記
                onPointerDownCapture={(e) => {
                  pressStartedOnContentRef.current = pressedOnFileContent(e.currentTarget, e.clientX, e.clientY)
                  pressStartedOnFadedArrowRef.current = arrows === 'faded' ? stepArrowAt(e.currentTarget, e.clientX, e.clientY) : undefined
                }}
                onClick={(e) => {
                  // 預覽元件自己的浮層(portal)照元件樹冒上來的點擊不算點這裡
                  if (!pressLandedInDom(e)) return
                  // 互動元素(side arrows / chrome buttons 透過冒泡)→ 不關
                  if ((e.target as HTMLElement).closest('button, a[href], [role="button"]')) return
                  // 箭頭那一塊不是空白:淡出的那一顆代按、再顯示出來(不改成擋點擊,底下的圖照樣能滾輪縮放、拖曳);到底收起的那一顆不動作
                  const arrow = stepArrowAt(e.currentTarget, e.clientX, e.clientY)
                  if (arrow) {
                    if (pressStartedOnFadedArrowRef.current === arrow) { arrow.click(); handleViewportMouseMove() }
                    return
                  }
                  if (pressStartedOnContentRef.current || pressedOnFileContent(e.currentTarget, e.clientX, e.clientY)) return
                  // 否則 = 點到 backdrop(outer 不設 bg,半透明 bg-overlay 透出 — 見 Q1 註解)→ close
                  setOpen(false)
                }}
              >
                {stepArrow('absolute left-[var(--layout-space-loose)]', ChevronLeft, labels.previousFile, -1)}
                <div className="w-full h-full">
                  {/* Suspense 兜 React.lazy renderer(ImageRenderer)chunk 載入。fallback=null
                      = 既有 loading 行為——spec「Loading」段:shell 不提供全頁 loading state,
                      loading 由 renderer 自理;chunk 載入期間的空 viewport 與 <img> 載入期間視覺一致。 */}
                  <React.Suspense fallback={null}>
                    <FileViewerLabelsContext.Provider value={labels}>
                    <FileViewerAllowDownloadContext.Provider value={allowDownload}>
                    <Renderer.component
                      file={file}
                      zoom={zoom}
                      onZoomChange={setZoom}
                      fitRequest={fitRequest}
                      onCapabilitiesChange={setCapabilities}
                    />
                    </FileViewerAllowDownloadContext.Provider>
                    </FileViewerLabelsContext.Provider>
                  </React.Suspense>
                </div>
                {stepArrow('absolute right-[var(--layout-space-loose)]', ChevronRight, labels.nextFile, 1)}
              </div>
              {infoOpen && (
                <InfoPanel
                  file={file}
                  readOnly={readOnly}
                  onDescriptionChange={onDescriptionChange}
                  onClose={handleInfoClose}
                  labels={labels}
                />
              )}
            </div>

            {showFilmstripResolved && (
              <Filmstrip
                files={files}
                activeIndex={activeIndex}
                onSelect={setIndex}
                labels={labels}
              />
            )}
          </div>
          </FieldSurfaceSizeBoundary>
        </DialogPrimitive.Content>
      </ViewerPortal>
    </DialogPrimitive.Root>
  )
}))
FileViewer.displayName = 'FileViewer'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const fileViewerMeta = {
  component: 'FileViewer',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  // 'selected' = 縮圖列當前頁持續選中(bg-neutral-selected);'active' 移除 — 全檔無按壓視覺
  // (工具列按壓屬內嵌 Button meta;2026-07-07 詞彙統一 DS-wide 交叉掃補修)。
  states: ['default', 'hover', 'selected', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-muted', 'bg-neutral-selected', 'bg-overlay', 'bg-surface-raised'],
    fg: ['text-fg-muted', 'text-foreground'],
    ring: ['focus-ring-inset'],
  },
} as const

export { FileViewer }
export type { FileInfo, FileRenderer, FileRendererCapabilities, FileRendererProps } from './file-viewer-types'
