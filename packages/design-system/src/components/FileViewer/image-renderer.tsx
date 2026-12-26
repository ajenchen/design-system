import * as React from 'react'
import {
  TransformWrapper,
  TransformComponent,
  type ReactZoomPanPinchRef,
  type ReactZoomPanPinchContentRef,
} from 'react-zoom-pan-pinch'
import type { FileRendererProps } from './file-viewer-types'

/**
 * ImageRenderer — FileViewer 的圖片 renderer。
 *
 * ── 世界級 zoom semantic canonical(2026-04-21 重寫)──
 * 三個定義:
 *   - `100%` = image natural pixel size(**非** CSS contain-scaled)
 *   - 開圖預設 fit-to-page(image 自動 fit,zoom input 顯示 fit % 如 40%)
 *   - `fit-to-width` = image width 填滿 container width(portrait 會 overflow 垂直)
 *   - `fit-to-page` = image 完整可見(contain semantic)
 *   - `+/-` preset 改 zoom 對應 natural 倍率,精準
 *
 * ── 實作細節 ──
 * image 不走 CSS 「object-contain」(那會 pre-scale,導致 transform.scale 解讀錯誤);
 * 改走 **natural size + transform scale 管實際顯示**。onLoad 時算 fit-page scale
 * 再 `onZoomChange(fitPct)` 將 UI zoom 同步到真實倍率。
 *
 * ── 為什麼消費 react-zoom-pan-pinch ──
 * Zoom + pan 是行為 primitive;自寫 pinch / wheel 踩大量 edge case
 * (trackpad vs mouse / momentum / bounds),library 是 canonical 解法
 */

const MIN_SCALE = 0.1 // 10%
const MAX_SCALE = 4.0 // 400%

// 每 1 捲動量放大多少(套件把 step 乘上這一下的捲動量)。滾輪一格 = 100;觸控板捏合一下只有個位數,張開兩倍合計約 70,
// 兩者差一個數量級,同一個值顧不到兩邊:照滾輪的值捏合幾乎不動,照捏合的值滾一格跳 300%
const WHEEL_STEP = 0.0003
const PINCH_STEP = 0.03

type FitMode = 'fit-width' | 'fit-page'

/** `onLoadError` 只給 file-viewer.tsx 用(換成失敗的版面),不進公開契約 FileRendererProps */
export const ImageRenderer: React.FC<FileRendererProps & { onLoadError?: () => void }> = ({
  file,
  zoom,
  onZoomChange,
  fitRequest,
  onCapabilitiesChange,
  onLoadError,
}) => {
  const apiRef = React.useRef<ReactZoomPanPinchContentRef | null>(null)
  const imgRef = React.useRef<HTMLImageElement | null>(null)
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const [loaded, setLoaded] = React.useState(false)
  // 2026-05-16 Round 5 codex audit fix:capture image-load rAF ID + cancel on unmount
  // (原 uncancelled rAF 可能 unmount 後 fire onZoomChange → setState 後 component 已 gone)
  const handleImageLoadRafIdRef = React.useRef<number>(0)
  React.useEffect(() => () => { if (handleImageLoadRafIdRef.current) cancelAnimationFrame(handleImageLoadRafIdRef.current) }, [])
  // Q2 RWD:track「user 最後一次的 zoom 意圖」— fit-page / fit-width 自動 reflow,manual 不動。
  // resize 時若 user 在 fit mode → recompute,manual zoom → 維持。
  const lastFitModeRef = React.useRef<FitMode | 'manual'>('fit-page')
  // 區分「user wheel/pinch」vs「programmatic centerView」— lib onTransform 兩者都觸發,
  // 用 flag 防 programmatic 的 onTransform 誤標 mode = manual。
  const programmaticZoomRef = React.useRef(false)
  // 本元件自己回報的最後一個百分比;zoom 變成別的值 = 使用者在 shell 改的(± / 選單 / 打字 / 快捷鍵)→ 手動。
  const emittedZoomRef = React.useRef<number | null>(null)
  const seenZoomRef = React.useRef(zoom)
  const emitZoom = React.useCallback((pct: number) => {
    emittedZoomRef.current = pct
    onZoomChange(pct)
  }, [onZoomChange])
  // 用 layout effect:連續 resize 時要在下一次回報之前比對完,否則會把符合頁面誤判成手動
  React.useLayoutEffect(() => {
    if (seenZoomRef.current === zoom) return
    seenZoomRef.current = zoom
    if (zoom !== emittedZoomRef.current) lastFitModeRef.current = 'manual'
  }, [zoom])
  // 置中動畫進行中 = 計時器的 id(0 = 沒有)。這時容器變大小不能照動畫半路的倍率搬位置,要對新容器重新置中到目標倍率
  const centeringRef = React.useRef(0)
  // 使用者一動手,套件就停掉置中動畫,圖停在半路的倍率。這裡一起解掉「置中中」,不然接下來的倍率都不會回報,工具列停在按 + 的數字
  const stopCentering = React.useCallback(() => {
    if (!centeringRef.current) return false
    window.clearTimeout(centeringRef.current)
    centeringRef.current = 0
    programmaticZoomRef.current = false
    return true
  }, [])
  const centerOn = React.useCallback((scale: number) => {
    window.clearTimeout(centeringRef.current)
    // 滾輪停下 100ms 後,套件會自己對齊一次邊界;這時正在置中的話,它會蓋掉置中動畫,圖停在半路的倍率
    const lib = apiRef.current?.instance
    if (lib?.wheelAnimationTimer) {
      clearTimeout(lib.wheelAnimationTimer)
      lib.wheelAnimationTimer = null
    }
    // 標記 programmatic — onTransform 期間不要被誤標 manual mode
    programmaticZoomRef.current = true
    apiRef.current?.centerView(scale, 200)
    // 動畫 ~200ms + buffer 後解 flag
    centeringRef.current = window.setTimeout(() => { programmaticZoomRef.current = false; centeringRef.current = 0 }, 280)
  }, [])
  React.useEffect(() => () => window.clearTimeout(centeringRef.current), [])
  // 處理過的 fit 指令:同一個指令只跑一次,換檔後不再套用上一個檔的「符合寬度」
  const handledFitRef = React.useRef(fitRequest)
  // 滾輪 / 捏合的回報,跟 onZoomChange 同一批更新:這次畫面更新帶著新的一筆 = zoom 是圖自己縮放出來的,不是使用者在 shell 改的
  const [gesture, setGesture] = React.useState<{ zoom: number } | null>(null)
  const reportedGestureRef = React.useRef(gesture)
  const handledGestureRef = React.useRef(gesture)

  // 宣告 capability — shell 用此決定 toolbar 內容。
  React.useEffect(() => {
    onCapabilitiesChange({ zoom: true })
  }, [onCapabilitiesChange])

  // file.url 切換 → reset state,等 onLoad 重 fit。
  // 原本 bug:cache 命中時 onLoad 不 fire → handleImageLoad 不跑 → zoom 卡上一張的值
  // (或 shell 設的 100%)→ user 2026-04-30 看到「明明都是切到同一張圖片但每次預設的尺寸都不一樣和起始位置都不一樣,這是bug吧？」。
  React.useEffect(() => {
    setLoaded(false)
    lastFitModeRef.current = 'fit-page'
    handledFitRef.current = fitRequest
    // cache 命中(<img complete>)→ onLoad 可能不 fire,直接觸發 handleImageLoad 邏輯
    const img = imgRef.current
    if (img && img.complete && img.naturalWidth > 0) {
      // 等下一個 microtask,確保 ref / state 都到位
      Promise.resolve().then(() => handleImageLoad())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.url])

  // 算 fit scale(container 寬高 / image natural 寬高)
  const computeFitScale = React.useCallback((fit: FitMode): number | null => {
    const img = imgRef.current
    const container = containerRef.current
    if (!img || !container) return null
    if (!img.naturalWidth || !img.naturalHeight) return null
    const cw = container.clientWidth
    const ch = container.clientHeight
    if (cw <= 0 || ch <= 0) return null
    const widthRatio = cw / img.naturalWidth
    const heightRatio = ch / img.naturalHeight
    // fit-width = 寬填滿;fit-page = 完整可見(取較小 scale)
    return fit === 'fit-width' ? widthRatio : Math.min(widthRatio, heightRatio)
  }, [])

  const clampToPct = React.useCallback((scale: number): number => {
    const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))
    // Floor 而非 round:fit-to-page / fit-to-width 時 scale 是 float(e.g. 0.8356)。
    // round(0.8356 * 100) = 84 → 實際 scale 0.84 → image 比 canvas 大 4px,垂直溢出破壞
    // 對稱置中(user 抓:上下邊距不對稱(轉述))。Floor → 0.83 → image 比 canvas 小,永遠
    // 完整可見 + 視覺 symmetric padding。代價是最多 ~1% 的空間餘量,視覺幾乎看不出。
    return Math.floor(clamped * 100)
  }, [])

  // Image onLoad → 自動 fit-to-page(世界級開圖預設)
  const handleImageLoad = React.useCallback(() => {
    setLoaded(true)
    const scale = computeFitScale('fit-page')
    if (scale == null) return
    const pct = clampToPct(scale)
    lastFitModeRef.current = 'fit-page'
    // 等 transform 就緒再更新(避免 initialScale=1 → fit 過程跳兩段)
    if (handleImageLoadRafIdRef.current) cancelAnimationFrame(handleImageLoadRafIdRef.current)
    handleImageLoadRafIdRef.current = requestAnimationFrame(() => {
      handleImageLoadRafIdRef.current = 0
      emitZoom(pct)
    })
  }, [computeFitScale, clampToPct, emitZoom])

  // Q2 RWD:container resize 時若在 fit mode 重算
  // rAF debounce:drag window edge 期間 ResizeObserver 連續 fire 數十次,
  // 合併到下一 frame 只觸發一次 → 避免 race / 過多 centerView animation 互相打斷。
  React.useEffect(() => {
    if (!loaded) return
    const container = containerRef.current
    if (!container) return
    let rafId = 0
    // manual mode 視覺中心保持需要前次容器尺寸(比對 delta 反推新 position)
    let prevW = container.clientWidth
    let prevH = container.clientHeight
    const obs = new ResizeObserver(() => {
      if (rafId) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        rafId = 0
        const mode = lastFitModeRef.current
        const newW = container.clientWidth
        const newH = container.clientHeight
        if (mode === 'manual') {
          // 2026-07-08 Q2 補洞(user:畫布在各種情況都能完美適應(轉述)):manual zoom 下容器 resize
          //(InfoPanel 開合 / Filmstrip 增減 / 視窗 RWD / 裝置旋轉 — 同一咽喉點全涵蓋)
          // = **scale 不變、視覺中心點保持**(原本 early-return
          // 什麼都不做 → transform 座標絕對值,容器變窄內容偏移)。
          // 幾何:舊容器中心對到的內容點 (cx,cy),resize 後把同一內容點放到新容器中心。
          const api = apiRef.current
          if (centeringRef.current) {
            centerOn(seenZoomRef.current / 100)
          } else if (api && (newW !== prevW || newH !== prevH)) {
            const { positionX, positionY, scale } = api.state
            const cx = (prevW / 2 - positionX) / scale
            const cy = (prevH / 2 - positionY) / scale
            programmaticZoomRef.current = true
            api.setTransform(newW / 2 - cx * scale, newH / 2 - cy * scale, scale, 0)
            // setTransform 同步無動畫;下一 frame 解 flag(防 onTransform 誤標 manual→已是 manual,保守處理)
            requestAnimationFrame(() => { programmaticZoomRef.current = false })
          }
          prevW = newW
          prevH = newH
          return
        }
        prevW = newW
        prevH = newH
        const scale = computeFitScale(mode)
        if (scale == null) return
        emitZoom(clampToPct(scale))
      })
    })
    obs.observe(container)
    return () => {
      obs.disconnect()
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [loaded, computeFitScale, clampToPct, emitZoom, centerOn])

  // 觸控板捏合與滾輪各用各的 step。瀏覽器把捏合送成 ctrlKey 的 wheel;分法跟 Storybook 流程畫布同一套
  //(storybook-config addons/ui-flow/gestures.ts keepPage):鍵盤沒有真的按著 Ctrl、一下的量不到 50(滑鼠一格是 100 以上)。
  // capture:要在套件自己的 wheel 處理之前換好;每一下都設,套件重建 setup 後也不會留著舊值
  React.useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let ctrlHeld = false
    const watch = (e: KeyboardEvent | PointerEvent) => { ctrlHeld = e.ctrlKey }
    const pickStep = (e: WheelEvent) => {
      const setup = apiRef.current?.instance.setup
      if (!setup) return
      // 橫滑(deltaY 0)套件不理、動畫照走:不能解,不然剩下的動畫會被當成使用者縮放,之後改大小就不再符合頁面
      if (e.deltaY) stopCentering()
      const pinch = e.ctrlKey && !ctrlHeld && Math.hypot(e.deltaX, e.deltaY) < 50
      setup.wheel.step = pinch ? PINCH_STEP : WHEEL_STEP
    }
    const scope = new AbortController()
    const opt = { capture: true, passive: true, signal: scope.signal }
    window.addEventListener('keydown', watch, opt)
    window.addEventListener('keyup', watch, opt)
    window.addEventListener('pointermove', watch, opt)
    container.addEventListener('wheel', pickStep, opt)
    return () => scope.abort()
  }, [stopCentering])

  // Q3 雙擊 toggle fit ↔ 100%
  const handleDoubleClick = React.useCallback(() => {
    if (!loaded) return
    const fitScale = computeFitScale('fit-page')
    if (fitScale == null) return
    const fitPct = clampToPct(fitScale)
    // 在 fit-page 附近(±5pt)→ 跳 100% natural;否則 → 回 fit-page
    const atFit = Math.abs(zoom - fitPct) < 5
    const targetPct = atFit ? 100 : fitPct
    lastFitModeRef.current = atFit ? 'manual' : 'fit-page'  // 跳 100% = manual,回 fit = fit mode
    emitZoom(targetPct)
  }, [loaded, zoom, computeFitScale, clampToPct, emitZoom])

  // 外部 zoom 變動(preset / ± / 打字 / fit request)→ centerView 重定位
  // library canonical `centerView` 同時處理 scale + 置中 + animation + bounds。
  React.useEffect(() => {
    const api = apiRef.current
    // 頁面忙時畫面慢半拍:這一筆回報畫出來,圖早就又縮放了好幾下。照它置中,圖會被拉回去,之後 280ms 的回報也全被略過(工具列停在舊數字)
    const fromGesture = gesture !== handledGestureRef.current && gesture?.zoom === zoom
    handledGestureRef.current = gesture
    if (!api || !loaded || fromGesture) return
    const currentScale = api.state.scale
    // 滾輪 / 捏合停在 66.5% 時回報的是四捨五入後的 67:畫面已經是這個百分比,不能再置中到 67 ——
    // 置中動畫會吃掉接著來的捲動,連續滾就卡住
    if (Math.round(currentScale * 100) === zoom) return
    centerOn(zoom / 100)
  }, [zoom, loaded, centerOn, gesture])

  // Fit request(toolbar 菜單點 fit-width / fit-page)→ 算 scale emit 回 shell
  React.useEffect(() => {
    if (!fitRequest || !loaded || handledFitRef.current === fitRequest) return
    const scale = computeFitScale(fitRequest.fit)
    if (scale == null) return
    handledFitRef.current = fitRequest
    // 載入中就選好的指令贏過「載入完預設符合頁面」
    if (handleImageLoadRafIdRef.current) { cancelAnimationFrame(handleImageLoadRafIdRef.current); handleImageLoadRafIdRef.current = 0 }
    lastFitModeRef.current = fitRequest.fit  // 記 fit mode 給 ResizeObserver 用
    emitZoom(clampToPct(scale))
  }, [fitRequest, loaded, computeFitScale, clampToPct, emitZoom])

  // 內部 wheel / pinch zoom → 同步回 shell + 標記為 manual mode(打破 fit auto-reflow)
  // programmatic centerView 期間 lib 也會 fire onTransform → 用 flag 跳過,避免誤標 manual。
  const handleTransformed = React.useCallback(
    (_ref: ReactZoomPanPinchRef, state: { scale: number }) => {
      if (programmaticZoomRef.current) return  // programmatic update,不標 manual
      const nextZoom = Math.round(state.scale * 100)
      // 上一筆回報還沒畫出來時 zoom 是舊的:捏出去又捏回來,只跟 zoom 比會漏報最後一下
      const reported = reportedGestureRef.current
      if (nextZoom !== (reported && reported !== handledGestureRef.current ? reported.zoom : zoom)) {
        lastFitModeRef.current = 'manual'
        reportedGestureRef.current = { zoom: nextZoom }
        setGesture(reportedGestureRef.current)
        emitZoom(nextZoom)
      }
    },
    [zoom, emitZoom],
  )
  // 按下 / 手指放上去(拖曳與兩指捏的開頭):倍率在這一刻就停住,只按一下不拖也是,所以當場回報,不等下一次移動
  const handleGestureStart = (ref: ReactZoomPanPinchRef) => {
    if (stopCentering()) handleTransformed(ref, ref.state)
  }

  return (
    <div ref={containerRef} className="w-full h-full overflow-hidden" onDoubleClick={handleDoubleClick}>
      <TransformWrapper
        // TransformWrapper ref = ReactZoomPanPinchContentRef(dist/index.d.ts:351 + export L399);型別有 export → 用真型別,不需 as any
        ref={apiRef}
        initialScale={1}
        minScale={MIN_SCALE}
        maxScale={MAX_SCALE}
        centerOnInit
        centerZoomedOut
        // image viewer 走 chat-app lightbox 慣例(2026-04-23)—
        // drag 時 image 保持在 canvas bounds 內(zoom-fit 時 drag 無意義,「zoom-in」 時 drag pan 有限制)。
        // `limitToBounds=true`:
        // 避免畫布式「可 drag 到任意位置」的無界體驗混淆 viewer 語境。
        limitToBounds={true}
        // Wheel zoom canonical:滑鼠滾一格(捲動量 100)≈ 3% scale;觸控板兩指捲動的小步照捲動量等比變小;捏合另用 PINCH_STEP(上方 pickStep)。
        // 套件把 step 乘上這一下的捲動量(`smooth` 沒關時 `step * Math.abs(event.deltaY)`,react-zoom-pan-pinch 4.4.0
        // handleCalculateWheelZoom);關掉 smooth 則觸控板每個小步都算一整格
        wheel={{ step: WHEEL_STEP }}
        // Q3 雙擊改自定 handler:lib `mode: 'reset'` 永遠 reset 到 initialScale=1 → 100%,
        // 失去 fit ↔ 100% toggle UX。disabled lib 預設 + 自定 onDoubleClick。
        doubleClick={{ disabled: true }}
        onTransform={handleTransformed}
        onPanningStart={handleGestureStart}
        onPinchStart={handleGestureStart}
      >
        {/* 2026-04-23 debug fix:contentClass 不設 `!w-full !h-full`。
            設 `!w-full !h-full` 會讓 `.react-transform-component` 強制 1280×752 容器尺寸,
            但 image 是 natural 1440×900(自然溢出 container)。Library `centerView(scale)`
            基於 component 尺寸計算 translate → 計算偏 61px(視 image 被 WRAPPER 框住而非
            自然 size)。
            移除 content fixed size 後:component 自然 size = image natural → library 以
            image 實際尺寸計算置中,translate 正確(42.4, 2.5)得到 symmetric padding。
            wrapper 保留 `!w-full !h-full` 作 interaction capture bounds。 */}
        <TransformComponent wrapperClass="!w-full !h-full">
          <img
            ref={imgRef}
            src={file.url}
            alt={file.name}
            onLoad={handleImageLoad}
            onError={onLoadError}
            draggable={false}
            // 內容範圍:點在圖片上不關檢視器、點圖片外的暗色處才關(file-viewer.spec.md「內容範圍」)
            data-file-content=""
            // natural size(**不走 object-contain**)— transform scale 管實際顯示大小
            // 圖後面墊白底:透明背景的圖,深色線條才看得到(file-viewer.spec.md「ImageRenderer 規則」)。載入後才墊,不先閃一塊白
            data-theme={loaded ? 'light' : undefined}
            // 不經 cn():沒有會互相取代的 class。這一檔是延後載入的,在這裡引 cn 會讓整套 class 合併工具跟著多包一層
            className={['max-w-none max-h-none select-none', loaded && 'bg-surface text-foreground'].filter(Boolean).join(' ')}
            style={{ pointerEvents: 'none' }}
          />
        </TransformComponent>
      </TransformWrapper>
    </div>
  )
}
ImageRenderer.displayName = 'ImageRenderer'

// canRenderImage 已拆至 ./can-render-image(2026-07-06 D3 bundle fix)——
// shell 需同步呼叫它,而本檔頂層 import react-zoom-pan-pinch;留在本檔會把整個 lib
// 拉進 shell 的靜態 import graph,React.lazy 切分就失效。
