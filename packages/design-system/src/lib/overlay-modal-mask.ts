/**
 * @internal — modal 的遮罩:「畫在遮罩上面的就能操作,遮罩底下的不能」的唯一實作(2026-12-16,BL-481;
 * 規則住 `tokens/elevation/elevation.spec.md`「疊放順序」的「畫在遮罩上面的就能操作」段)。
 *
 * ── 為什麼需要它 ──────────────────────────────────────────────────────
 * Radix modal(Dialog / Sheet / FileViewer 都是 `@radix-ui/react-dialog`)開著時把 `body` 設成 `pointer-events: none`
 *(`DialogContentModal` 在展開 props 之後才寫 `disableOutsidePointerEvents: context.open`,DS 傳參數關不掉;
 * `@radix-ui/react-dismissable-layer` 1.2.4 `dist/index.mjs` 那段 effect 直接寫 `body.style.pointerEvents`)。
 * `pointer-events` 會繼承:畫在遮罩上面的 Toast(「z-[60]」,sonner 就地渲染、不是 Radix 浮層)與使用端疊在遮罩上的元素跟著點不到、
 * 滑過也不暫停倒數 —— 畫在最上層卻不能操作,與層級表「Toast 在所有 modal 之上」的意思不一致(user 2026-12-16 問「我們ds有漂移還是我有誤會你的意思？？？？」,查證是漂移,依 toast.spec.md「層級」;使用端元素同一條,依據 dialog.spec.md「並存」遮罩那一條「洞裡沒有遮罩像素也沒有命中區,常駐區域照常可見可點」與 toast.spec.md「落點」〔UD-H31〕)。
 * 另一個代價:開、關各讓整頁每個元素重算一次樣式(背景 2000 列約 120ms / 次)。
 *
 * ── 做法(兩件,缺一不可)────────────────────────────────────────────
 * 1. 遮罩帶 `data-modal-mask`(`modalMaskProps`);`styles/base.css` 在遮罩直接掛在 `body` 底下時把 `body` 固定成 `pointer-events: auto`
 *   —— 擋外部指標的改由遮罩本身(它蓋滿視窗、自己吃指標),畫在遮罩上面的照常可點、可滑過。
 *   遮罩傳到別的容器(`portalContainer` 舞台)時不套:遮罩只蓋舞台,舞台外既不在遮罩上也不在遮罩下,照舊整頁點不到。
 * 2. 按在畫在遮罩上面的東西不算「點外面」(`withModalMaskOutsidePress` 接 `onPointerDownOutside`):Radix 把元件樹外的每一下按壓都當成
 *   點外面、關掉 modal;點 Toast 不該順手關掉使用者正在填的對話框。判準直接量「這一點遮罩在不在目標底下」(`elementsFromPoint`),
 *   不以「是不是 Toast」代替 —— 使用端疊在遮罩上的元素同一條。按在遮罩本身、或按在遮罩外(舞台外)照舊關閉。
 *
 * 世界級:React Aria 把 Toast 區標成 top layer,三件事一起給 ——「is not aria-hidden when opening an overlay」「allows focus even outside a
 * containing focus scope」「doesn’t dismiss overlays when clicking on it, even though it is outside」
 *(https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/toast/useToastRegion.ts#L208-L214;
 * 點外面的判定跳過它:https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/interactions/useInteractOutside.ts#L131-L134);
 * MUI 只靠遮罩擋、只有點在遮罩本身才關(`event.target !== event.currentTarget` 就不關,
 * https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Modal/useModal.ts#L146-L155),snackbar 層級 1400 在 modal 1300 之上
 *(https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/styles/zIndex.js#L3-L11)。
 * 本檔只管指標(點得到、滑過暫停、點了不關 modal);鍵盤焦點那一件(modal 開著時 Alt+T 進得了 Toast)由 `lib/toast-focus.ts` `letKeyboardReachToastOverModal` 做;
 * 不被 `aria-hidden` 那一件,sonner 的 `<section aria-live>` 本來就被 Radix 用的 `aria-hidden` 套件略過(1.2.6 `dist/es2015/index.js`「we should not hide aria-live elements」)。
 *
 * ── 連點的後半段不算「點外面」(2026-12-28)──────────────────────────
 * 雙擊打開對話框的東西(行事曆的一天、一列、一顆鈕):第一下打開,第二下落在剛蓋上來的遮罩上 —— 修前被當成點外面,對話框閃一下就關,
 * 接著打的字全丟。判準用瀏覽器自己的連點次數(`mousedown` 的 `detail`,含系統設定的時間與位置),不自訂毫秒:這一下是連點的第二下以後、
 * 而那一串的第一下按在別的東西上 → 不關,焦點也不離開對話框。隔久一點或換位置再按 = 新的一串,照舊關;從這張遮罩上開始的連點也照舊關。
 * 只管滑鼠:觸控的連點次數各家瀏覽器給的不一樣,照舊。規則與各家對照住 `components/Dialog/dialog.spec.md`「A11y 預設」Overlay click。
 *
 * 使用者:`components/Dialog/dialog.tsx`(DialogOverlay / DialogContent)、`components/Sheet/sheet.tsx`(SheetOverlay / SheetContent)、
 * `components/FileViewer/file-viewer.tsx`(一般 modal 的遮罩與本體)。並存(`persistentElements`)走非 modal、沒有這個遮罩,不經這裡。
 * 沒有遮罩的非 modal Dialog / Sheet / FileViewer(並存、`modal={false}`)上「點通知不算點外面」由 `lib/toast-focus.ts` `withToastInteraction` 接。
 * 閘:`scripts/gates/browser/layer-order-invariant.mjs` C3(modal 開著時 Toast 吃得到指標、真指標滑過暫停、點了對話框還開著、
 * 遮罩底下的觸發鈕點不到;`--selftest` 拿掉遮罩標記必紅、遮罩不吃指標必紅)。
 */

/** 遮罩的標記(`styles/base.css` 認它;閘也認它) */
export const MODAL_MASK_ATTR = 'data-modal-mask'

/** 掛在 modal 遮罩上的屬性 */
export const modalMaskProps = { [MODAL_MASK_ATTR]: '' } as const

/**
 * 這一下按壓落在畫在 modal 遮罩上面的東西上(不是遮罩本身、也不是遮罩外):按下那一點,遮罩在目標底下。
 * 目標是那一點最上面、吃得到指標的元素;遮罩出現在同一點的命中堆疊裡 = 目標畫在遮罩上面。
 */
export function pressedAboveModalMask(event: Event): boolean {
  const target = event.target
  if (!(target instanceof Element) || !('clientX' in event)) return false
  if (target.closest(`[${MODAL_MASK_ATTR}]`)) return false
  const { clientX, clientY } = event as PointerEvent
  return target.ownerDocument.elementsFromPoint?.(clientX, clientY).some((el) => el.hasAttribute(MODAL_MASK_ATTR))
}

/** 目前這一串連點的第一下按在哪 */
let runStart: EventTarget | null = null
/** 目前這一下是連點的後半段、而且落在跟第一下不同的東西上:它按在哪(不是 → null) */
let strayRepeat: EventTarget | null = null

function onMouseDown(event: MouseEvent) {
  if (event.detail <= 1) runStart = event.target
  strayRepeat = event.detail > 1 && event.target !== runStart ? event.target : null
  // 焦點留在剛打開的那一層原本落點:這一下落在它的遮罩(焦點會掉到 body)或它自己的空白處(會移到外框)都不搬;第一下就在同一層裡的照瀏覽器預設
  const layer = strayRepeat instanceof Element && strayRepeat.closest(`[${MODAL_MASK_ATTR}],[data-coexistence-mask],[role="dialog"]`)
  if (layer && !(runStart instanceof Node && layer.contains(runStart))) event.preventDefault()
}
// 模組載入即掛:第一下按下時對話框還沒掛上,等它掛上才聽就漏掉了(同 hooks/use-input-modality.ts)
if (typeof window !== 'undefined') window.addEventListener('mousedown', onMouseDown, { capture: true })

/**
 * 這個框外事件是連點的後半段(第一下按在別的東西上)→ 不算點外面。只在「點外面」的處理裡問:
 * 左鍵的點外面 Radix 等到 click 才問(`@radix-ui/react-dialog` 1.3 `deferPointerDownOutside`),那時這一下的 mousedown 已經來過。
 */
export const isStrayRepeat = (event: Event): boolean =>
  event.type === 'pointerdown' && (event as PointerEvent).pointerType === 'mouse' && (event as PointerEvent).button === 0 && event.target === strayRepeat

type OutsidePressEvent = CustomEvent<{ originalEvent: PointerEvent }>

/**
 * 接 modal 內容的 `onPointerDownOutside`:連點的後半段 → 不關,也不交給使用端(那不是「點外面」);
 * 其餘使用端的先跑;沒擋、而且按在畫在遮罩上面的東西 → 不關。
 */
export function withModalMaskOutsidePress(handler: ((event: OutsidePressEvent) => void) | undefined) {
  return (event: OutsidePressEvent) => {
    const press = event.detail.originalEvent
    if (isStrayRepeat(press)) return event.preventDefault()
    handler?.(event)
    if (!event.defaultPrevented && pressedAboveModalMask(press)) event.preventDefault()
  }
}
