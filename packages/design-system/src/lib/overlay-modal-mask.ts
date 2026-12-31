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
 * 1. 遮罩帶 `data-modal-mask`(`modalMaskProps`);`styles/base.css` 在遮罩(連同自己的殼)掛在 `body` 底下時把 `body` 固定成 `pointer-events: auto`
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
 * 接著打的字全丟。判斷共用 `lib/press-run.ts`:這一下不關,焦點也不離開對話框;從這張遮罩上開始的連點照舊關。
 * 規則與各家對照住 `components/Dialog/dialog.spec.md`「A11y 預設」Overlay click。
 *
 * 使用者:`lib/modal-parts.tsx`(DialogOverlay / SheetOverlay 共用的遮罩)、`components/Dialog/dialog.tsx`(DialogContent)、`components/Sheet/sheet.tsx`(SheetContent)、
 * `components/FileViewer/file-viewer.tsx`(一般 modal 的遮罩與本體)。並存(`persistentElements`)走非 modal、沒有這個遮罩,不經這裡。
 * 沒有遮罩的非 modal Dialog / Sheet / FileViewer(並存、`modal={false}`)上「點通知不算點外面」由 `lib/toast-focus.ts` `withToastInteraction` 接。
 * 閘:`scripts/gates/browser/layer-order-invariant.mjs` C3(modal 開著時 Toast 吃得到指標、真指標滑過暫停、點了對話框還開著、
 * 遮罩底下的觸發鈕點不到;`--selftest` 拿掉遮罩標記必紅、遮罩不吃指標必紅)。
 */

import { outsidePressGuard } from '@/design-system/lib/press-run'

/** 遮罩的標記(`styles/base.css` 認它;閘也認它) */
export const MODAL_MASK_ATTR = 'data-modal-mask'

/** 掛在 modal 遮罩上的屬性 */
export const modalMaskProps = { [MODAL_MASK_ATTR]: '' } as const

/**
 * 這一下按壓落在畫在 modal 遮罩上面的東西上(不是遮罩本身、也不是遮罩外):按下那一點,遮罩在目標底下。
 * 目標是那一點最上面、吃得到指標的元素;遮罩出現在同一點的命中堆疊裡 = 目標畫在遮罩上面。
 * 沒有座標的按下(程式派的普通事件)= 不在遮罩上面:預設 -1 落在頁面外;直接給 undefined,`elementsFromPoint` 會丟例外。
 */
export function pressedAboveModalMask({ target, clientX = -1, clientY = -1 }: PointerEvent): boolean {
  return target instanceof Element && !target.closest(`[${MODAL_MASK_ATTR}]`)
    && target.ownerDocument.elementsFromPoint?.(clientX, clientY).some((el) => el.hasAttribute(MODAL_MASK_ATTR))
}

/** 接 modal 內容的 `onPointerDownOutside`:按在畫在遮罩上面的東西 → 不關;連點的後半段也不關(`lib/press-run.ts`) */
export const withModalMaskOutsidePress = /* @__PURE__ */ outsidePressGuard(pressedAboveModalMask)

/** 這一下要關、還沒關的那一層。同一刻只會有一個:modal 開著時只有最上面那一層聽得到點外面 */
let closing: ((() => void) | undefined)[] = []
/** 先拿走再關:關的途中又跑到這裡也不會關第二次 */
const finishPress = () => closing.pop()?.()
// 載入時就接上(排在產品自己接在 window 上的前面),不是按下時才接:有人擋住往上傳時,不會留下一支等著下次才跑的
if (typeof window !== 'undefined') window.addEventListener('pointerdown', finishPress)

/**
 * 接 modal 內容的 `onInteractOutside`(Radix 在 `onPointerDownOutside` 之後叫它、它回來才關):按下事件還在派送中就要關的那一下
 *(左鍵以外的鍵;Radix 只把左鍵延到 click),等它走到最後一站 window 才關。當場關的話,React 19 會在同一次派送裡重掛下面那一層的
 * `pointerdown` 聽者,它收不到這一下,「按在自己裡面」的記號清不掉,下一下就被吃掉(三層、一層寫在另一層裡;2026-12-30)。
 * 也不等計時器:等的空檔裡再按一下會叫兩次關閉,產品又打開的會被關掉。計時器只墊底:有人在 document 上擋住往上傳時,window 收不到。
 */
export const closeAfterPress = <E extends CustomEvent<{ originalEvent: Event }>>(handler: ((event: E) => void) | undefined, close: (() => void) | undefined) =>
  (event: E) => {
    handler?.(event)
    const press = event.detail.originalEvent
    if (event.defaultPrevented || press.type !== 'pointerdown' || !press.eventPhase) return
    event.preventDefault()
    closing = [close]
    setTimeout(finishPress)
  }
