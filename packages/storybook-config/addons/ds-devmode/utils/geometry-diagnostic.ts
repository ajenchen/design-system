/**
 * Geometry diagnostic — Storybook addon Top 3 #1(2026-05-12 codex Q1 verdict)。
 *
 * 目的:Windows / cross-DPR 環境下 overlay 視覺漂移時,一次性 dump
 * (a) viewport metrics — DPR / innerWidth / clientWidth / scrollbar width / visualViewport
 * (b) document context — html/body computed transform / zoom / overflow / writing mode
 * (c) overlay vs target — overlay root rect / target rect / 計算 outline 應位置
 *
 * Playwright test assert:overlay outline rect ≈ target rect within 1 CSS px,
 * 跨 deviceScaleFactor: 1, 1.25, 2(對齊 Chrome DevTools cross-platform regression coverage)。
 *
 * 對齊 codex Q1 verdict「fixed viewport overlay + getBoundingClientRect 在 iframe 正常 idiom;
 * 但需加 diagnostic 排除 body/html transform/zoom 異常 OR Windows font fallback metric 問題」。
 *
 * 對齊 MDN getComputedStyle resolved-values canonical(無 Windows-specific calc/var unresolved string bug)。
 */

export interface GeometryDiagnostic {
  ts: string  // ISO timestamp
  // ── (a) viewport metrics ───────────────────────────────────────────────
  devicePixelRatio: number
  innerWidth: number
  innerHeight: number
  clientWidth: number
  clientHeight: number
  /** scrollbar gutter width(計算公式 innerWidth - clientWidth)*/
  scrollbarGutterWidth: number
  visualViewport: {
    width: number
    height: number
    offsetLeft: number
    offsetTop: number
    pageLeft: number
    pageTop: number
    scale: number
  } | null
  // ── (b) document context ────────────────────────────────────────────────
  documentElement: {
    transform: string
    zoom: string
    overflow: string
    overflowX: string
    overflowY: string
    writingMode: string
    direction: string
  }
  body: {
    transform: string
    zoom: string
    overflow: string
    overflowX: string
    overflowY: string
    scrollLeft: number
    scrollTop: number
  }
  // ── (c) overlay + target rects ──────────────────────────────────────────
  overlayRoot: DOMRect | null
  target: DOMRect | null
  /** Pixel delta:|target.{edge} - overlay.{edge}|(理想 < 1)*/
  deltaTopLeft: { top: number; left: number; width: number; height: number } | null
}

const OVERLAY_ID = '__ds_devmode_overlay__'

/** Pure function — capture current diagnostic snapshot. */
export function captureGeometryDiagnostic(targetEl?: Element | null): GeometryDiagnostic {
  const html = document.documentElement
  const body = document.body
  const htmlCs = window.getComputedStyle(html)
  const bodyCs = window.getComputedStyle(body)

  // 直接量選取框的 DOMRect，避免補償寫死的邊框厚度後誤判為對齊。
  const outlineEl = document.getElementById(OVERLAY_ID)?.querySelector(':scope > [data-ds-selection]')
  const overlayRect = outlineEl ? outlineEl.getBoundingClientRect() : null
  const targetRect = targetEl ? targetEl.getBoundingClientRect() : null

  let deltaTopLeft: GeometryDiagnostic['deltaTopLeft'] = null
  if (overlayRect && targetRect) {
    deltaTopLeft = {
      top: Math.abs(targetRect.top - overlayRect.top),
      left: Math.abs(targetRect.left - overlayRect.left),
      width: Math.abs(targetRect.width - overlayRect.width),
      height: Math.abs(targetRect.height - overlayRect.height),
    }
  }

  return {
    ts: new Date().toISOString(),
    devicePixelRatio: window.devicePixelRatio,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    clientWidth: html.clientWidth,
    clientHeight: html.clientHeight,
    scrollbarGutterWidth: window.innerWidth - html.clientWidth,
    visualViewport: window.visualViewport
      ? {
          width: window.visualViewport.width,
          height: window.visualViewport.height,
          offsetLeft: window.visualViewport.offsetLeft,
          offsetTop: window.visualViewport.offsetTop,
          pageLeft: window.visualViewport.pageLeft,
          pageTop: window.visualViewport.pageTop,
          scale: window.visualViewport.scale,
        }
      : null,
    documentElement: {
      transform: htmlCs.transform,
      zoom: htmlCs.zoom,
      overflow: htmlCs.overflow,
      overflowX: htmlCs.overflowX,
      overflowY: htmlCs.overflowY,
      writingMode: htmlCs.writingMode,
      direction: htmlCs.direction,
    },
    body: {
      transform: bodyCs.transform,
      zoom: bodyCs.zoom,
      overflow: bodyCs.overflow,
      overflowX: bodyCs.overflowX,
      overflowY: bodyCs.overflowY,
      scrollLeft: body.scrollLeft,
      scrollTop: body.scrollTop,
    },
    overlayRoot: overlayRect,
    target: targetRect,
    deltaTopLeft,
  }
}

/**
 * Expose diagnostic globally(Playwright test 抓 `window.__ds_devmode_diagnostic(targetSelector)`)。
 * 在 preview.ts import side-effect 後可用。
 */
declare global {
  interface Window {
    __ds_devmode_diagnostic?: (selector?: string) => GeometryDiagnostic
  }
}

export function installGeometryDiagnosticGlobal(): void {
  if (typeof window === 'undefined') return
  window.__ds_devmode_diagnostic = (selector?: string) => {
    const target = selector ? document.querySelector(selector) : null
    return captureGeometryDiagnostic(target)
  }
}
