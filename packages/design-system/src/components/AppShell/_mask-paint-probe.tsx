// 遮罩挖洞畫法對照探針(畫面版;BL-215,2026-12-08)—— 「展示」頁 test-only 範例 `MaskHolePaintProbe` 用,不是 story 檔。
// 為什麼有它:下游 owner 在 workspace 預覽站開著 Tasks 詳情時,AI agent 入口鈕「是暗的」、但「打得開」(user 2026-12-08 原話逐字:
// 「第一件事,是暗的 第二件事,打得開」);owner 讀數代碼「F 0,0 Y 1 2 C156M」= Mac Chrome 156、DPR 1,舞台那段的 computed clip-path 洞心對準入口鈕、
// 支援 path()。算出來的形狀是對的,壞在那台把它**畫**出來的那一步 —— DS 這邊的無頭 Chromium 與 Chrome 158 都畫對、量不到(BL-215 evidence)。
// 所以把幾種挖洞寫法並排畫成一頁,每格一個大字母,owner 只要看、回「哪幾格是暗的」,下一步依結果定修法(本探針不改任何元件)。
//
// 每一格 = workspace 讀回那一組的原尺寸(1440×900 的視窗、左側 48 的平台 App Bar、舞台那段 1392×900、入口鈕在舞台座標 (1336, 844) 40×40、
// 圓角 20 = 整圓),結構照 AppShell 的並存定位框(`./app-shell-coexistence.tsx` `AppShellCoexistenceFrame`:`z-40` + `translateZ(0)`,
// 舞台那段 `fixed inset-0 z-30 bg-overlay` 以它為準)與入口鈕層(`z-20`)。只露出右下角一小塊(外層裁切),clip-path 的座標與讀回逐字相同。
// 每格旁邊印:該格遮罩的 computed clip-path(或 mask-image;太長只印開頭,全文在頁尾)、量到的遮罩大小與入口鈕位置、圓鈕中心點下去最上層是誰
// (本探針的遮罩不是 inert,所以這一行量的是 clip-path 的命中區;畫面暗、這行卻說「圓鈕」= 只有畫錯)。最上面印瀏覽器、DPR、視窗、網域與讀數代碼。
// 九格在 1440×900 的視窗裡一次看得完(讀回那一組的視窗大小)。2026-12-09 owner 讀回後加第十格「新」= 本版產生器(`maskShape`)的輸出,定修法用;探針隨修法一起拿掉。
// 只讀不改:不改頁面行為、不送任何東西出去。結果也放在 window.__maskPaintProbe(開得了 DevTools 時 `copy(JSON.stringify(__maskPaintProbe))`)。
// 慣例同 `../AgentPanel/_fab-click-probe.tsx`(BL-219 入口鈕探針)與 `./_demo-helpers.tsx`(`_` 前綴 = demo / private helper,naming-structure-invariant R2)。
//
// ── 消費的 SSOT ──
// - 遮罩色 `bg-overlay`、層級 `z-20` / `z-30` / `z-40`:與 `../../lib/overlay-coexistence.ts` `CoexistenceMask`、AppShell 並存定位框同一組(全 DS 層級表,不另開值)
// - 現行產生器 `../../lib/overlay-mask-geometry.ts` `maskShape`:「新」格用它對同一組幾何算一次(畫法 + 命中層,同 `CoexistenceMask`);其餘格子用逐字常數(不隨版本換意思)
// - 色與字:`bg-surface` / `bg-surface-strong` / `bg-primary` / `text-fg` / `border-border` / `text-h1` / `text-h4` / `text-body` / `text-caption` / `font-mono`(tokens;不寫色碼)
// @handcraft-ok: 每格要逐字換掉遮罩那一層的挖洞寫法(clip-path / mask-image / 疊放),所以照 `CoexistenceMask` 與並存定位框的 DOM 結構手刻一份;
//   套真的 `CoexistenceMask` 只會畫出本版產生器那一種,九格就分不出來。test-only 探針,不給讀者當範例,也不是元件(沒有規格要宣告)。
//   複查 2026-12-08(探針寫成當天;只為 BL-215 的 owner 讀回而存在 —— 定了修法就連同「展示」頁的 MaskHolePaintProbe 一起拿掉,不續期)
import * as React from 'react'
import { maskShape } from '@/design-system/lib/overlay-mask-geometry'

// ── workspace 讀回那一組(2026-12-08;owner Mac Chrome 156、DPR 1、視窗 1440×900,Tasks 詳情開著、AI agent 收成入口鈕)──
const VIEW_W = 1440
const VIEW_H = 900
const BAR_W = 48 // 平台 App Bar(AppShell 左側,在 AppShell 外)
const STAGE_W = VIEW_W - BAR_W // 1392 = 舞台那段的盒子寬
const FAB_SIZE = 40
const FAB_X = STAGE_W - 16 - FAB_SIZE // 1336(舞台座標;右、下各留 16)
const FAB_Y = VIEW_H - 16 - FAB_SIZE // 844
const R = FAB_SIZE / 2 // 20:rounded-full 夾到邊長一半
const CX = FAB_X + R // 1356
const CY = FAB_Y + R // 864
// 外層裁切只露右下角這一塊(入口鈕在裡面,右、下各留 16)
const CROP_W = 200
const CROP_H = 110
// 格子旁的 computed 字串太長(polygon 近千字)時只印開頭,全文印在頁尾同一個字母後面
const SHORT_CLIP = 170

/** workspace 讀回的舞台那段 clip-path 原文(逐字;0.1.0-beta.160 起 `keyholeClipPath` 對這一組的輸出):一筆畫,圓洞四段弧線之間夾四段零長度線段。 */
const READBACK_CLIP = 'path(evenodd, "M 0 0 H 1392 V 900 H 0 V 844 H 1356 H 1356 A 20 20 0 0 1 1376 864 V 864 A 20 20 0 0 1 1356 884 H 1356 A 20 20 0 0 1 1336 864 V 864 A 20 20 0 0 1 1356 844 H 0 Z")'
/** 同 A、去掉四段零長度線段(`H 1356 H 1356` 的第二段、`V 864` ×2、`H 1356` 那一段);形狀與 A 相同。 */
const NO_ZERO_LENGTH_CLIP = 'path(evenodd, "M 0 0 H 1392 V 900 H 0 V 844 H 1356 A 20 20 0 0 1 1376 864 A 20 20 0 0 1 1356 884 A 20 20 0 0 1 1336 864 A 20 20 0 0 1 1356 844 H 0 Z")'
/** 0.1.0-beta.159 的寫法:外框一段、圓洞另一段(洞的那一圈同樣夾零長度線段)。 */
const LEGACY_159_CLIP = 'path(evenodd, "M 0 0 H 1392 V 900 H 0 Z M 1356 844 H 1356 A 20 20 0 0 1 1376 864 V 864 A 20 20 0 0 1 1356 884 H 1356 A 20 20 0 0 1 1336 864 V 864 A 20 20 0 0 1 1356 844 Z")'
/** 外框一段、圓洞另一段,沒有零長度線段(= workspace 測試頁第 ② 格舞台那段的洞,owner 2026-12-03 在 156 上看是亮的)。 */
const TWO_CONTOUR_CLEAN_CLIP = 'path(evenodd, "M 0 0 H 1392 V 900 H 0 Z M 1356 844 A 20 20 0 0 1 1376 864 A 20 20 0 0 1 1356 884 A 20 20 0 0 1 1336 864 A 20 20 0 0 1 1356 844 Z")'
/** polygon 一筆畫:同 A 的外框與縫(evenodd、沿 y = 844 從左緣進出),圓用 32 邊形近似(最大偏差 0.1px)。 */
const POLYGON_CLIP = (() => {
  const p = (x: number, y: number) => `${Math.round(x * 100) / 100}px ${Math.round(y * 100) / 100}px`
  const ring = Array.from({ length: 33 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 32) * Math.PI * 2 // 從圓頂 (1356, 844) 出發、畫面座標順時針、回到圓頂
    return p(CX + R * Math.cos(a), CY + R * Math.sin(a))
  })
  return `polygon(evenodd, ${[p(0, 0), p(STAGE_W, 0), p(STAGE_W, VIEW_H), p(0, VIEW_H), p(0, FAB_Y), ...ring, p(0, FAB_Y)].join(', ')})`
})()
/** 不用 clip-path:遮罩改用 mask-image 的放射漸層挖圓洞(邊緣 1px 過渡,不留鋸齒)。 */
const RADIAL_MASK = `radial-gradient(circle at ${CX}px ${CY}px, transparent ${R - 0.5}px, black ${R + 0.5}px)`
/** 本版產生器對同一組幾何的輸出(2026-12-09 BL-215 修法:mask-image 挖洞 + 不畫像素的 svg 命中層)。 */
const LIVE_SHAPE = maskShape(STAGE_W, VIEW_H, [{ x1: FAB_X, y1: FAB_Y, x2: FAB_X + FAB_SIZE, y2: FAB_Y + FAB_SIZE, radii: [R, R, R, R] }])

type Variant =
  | { kind: 'clip'; clipPath: string }
  | { kind: 'mask'; maskImage: string }
  | { kind: 'live' } // 本版產生器(`maskShape`)的輸出,畫法同 CoexistenceMask
  | { kind: 'fab-above' } // 不挖洞:入口鈕那層疊在遮罩上面
  | { kind: 'no-hole' } // 對照:遮罩沒有洞(一定暗)
  | { kind: 'no-mask' } // 對照:沒有遮罩(一定亮)

const CELLS: { letter: string; title: string; variant: Variant }[] = [
  { letter: 'A', title: '現行(160 起):一筆畫,圓洞夾零長度線段(讀回原文)', variant: { kind: 'clip', clipPath: READBACK_CLIP } },
  { letter: 'B', title: '同 A,去掉零長度線段', variant: { kind: 'clip', clipPath: NO_ZERO_LENGTH_CLIP } },
  { letter: 'C', title: '159 寫法:外框 + 圓洞兩段(夾零長度線段)', variant: { kind: 'clip', clipPath: LEGACY_159_CLIP } },
  { letter: 'D', title: '外框 + 圓洞兩段,沒有零長度線段', variant: { kind: 'clip', clipPath: TWO_CONTOUR_CLEAN_CLIP } },
  { letter: 'E', title: 'polygon 一筆畫(圓用 32 邊形)', variant: { kind: 'clip', clipPath: POLYGON_CLIP } },
  { letter: 'F', title: '不用 clip-path:mask-image 漸層挖洞', variant: { kind: 'mask', maskImage: RADIAL_MASK } },
  { letter: 'G', title: '不挖洞:入口鈕疊在遮罩上面', variant: { kind: 'fab-above' } },
  { letter: 'X', title: '對照:沒有洞(一定暗)', variant: { kind: 'no-hole' } },
  { letter: 'Y', title: '對照:沒有遮罩(一定亮)', variant: { kind: 'no-mask' } },
  { letter: '新', title: '新寫法:本版產生器(mask-image 挖洞 + 命中層)', variant: { kind: 'live' } },
]

interface CellReading { letter: string; clip: string; maskBox: string; fabAt: string; topAtFabCenter: string }

/** 量一格:computed clip-path / mask-image、遮罩盒子、入口鈕在遮罩座標的位置、圓鈕中心點下去最上層是誰。 */
function readCell(cell: HTMLElement, letter: string): CellReading {
  const mask = cell.querySelector<HTMLElement>('[data-probe-mask]')
  const fab = cell.querySelector<HTMLElement>('[data-probe-fab]')
  const shell = cell.querySelector<HTMLElement>('[data-probe-shell]')
  const base = (mask ?? shell)?.getBoundingClientRect()
  const f = fab?.getBoundingClientRect()
  const cs = mask ? getComputedStyle(mask) : null
  const clip = !cs ? '沒有遮罩' : cs.maskImage && cs.maskImage !== 'none' ? `mask-image: ${cs.maskImage}` : `clip-path: ${cs.clipPath}`
  let topAtFabCenter = '?'
  if (f) {
    const x = f.left + f.width / 2, y = f.top + f.height / 2
    if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) topAtFabCenter = '不在視窗裡(捲到這一格再看)'
    else {
      const top = document.elementFromPoint(x, y)
      topAtFabCenter = !top ? '沒有' : top === fab ? '圓鈕' : top === mask || (!!mask && mask.contains(top)) ? '遮罩' : top.tagName.toLowerCase()
    }
  }
  const round = (v: number) => Math.round(v * 100) / 100
  return {
    letter,
    clip,
    maskBox: base ? `${round(base.width)}×${round(base.height)}${mask ? '' : '(AppShell 那塊)'}` : '?',
    fabAt: f && base ? `(${round(f.left - base.left)}, ${round(f.top - base.top)}) ${round(f.width)}×${round(f.height)}` : '?',
    topAtFabCenter,
  }
}

function ProbeCell({ letter, title, variant, reading }: { letter: string; title: string; variant: Variant; reading?: CellReading }) {
  const fab = (
    <div
      data-probe-fab=""
      className={variant.kind === 'fab-above' ? 'absolute z-40 rounded-full bg-primary' : 'absolute z-20 rounded-full bg-primary'}
      style={{ left: FAB_X, top: FAB_Y, width: FAB_SIZE, height: FAB_SIZE }}
    />
  )
  const maskStyle: React.CSSProperties = variant.kind === 'clip'
    ? { clipPath: variant.clipPath }
    : variant.kind === 'mask'
      ? { maskImage: variant.maskImage, WebkitMaskImage: variant.maskImage }
      : variant.kind === 'live' && LIVE_SHAPE.kind === 'holes'
        ? { ...LIVE_SHAPE.paint, pointerEvents: 'none' }
        : {}
  return (
    <figure className="m-0 flex flex-col gap-2" data-mask-paint-cell={letter}>
      <figcaption className="flex items-baseline gap-2">
        <span className="text-h1 text-fg">{letter}</span>
        <span className="text-body text-fg">{title}</span>
      </figcaption>
      <div className="flex items-start gap-3">
      {/* 裁切窗:只露出整個 1440×900 視窗的右下角 */}
      <div aria-hidden className="relative flex-none overflow-hidden border border-border" style={{ width: CROP_W, height: CROP_H }}>
        <div className="absolute" style={{ right: 0, bottom: 0, width: VIEW_W, height: VIEW_H }}>
          <div className="absolute inset-y-0 left-0 bg-surface-strong" style={{ width: BAR_W }} />
          <div data-probe-shell="" className="absolute inset-y-0 right-0 bg-surface" style={{ left: BAR_W }}>
            {variant.kind !== 'fab-above' && fab}
            {variant.kind !== 'no-mask' && (
              // 並存定位框:z-40 + translateZ(0)、自己不接指標、直接子節點接(同 AppShellCoexistenceFrame);舞台那段 fixed 以它為準
              <div className="pointer-events-none absolute inset-0 z-40" style={{ transform: 'translateZ(0)' }}>
                <div data-probe-mask="" className="pointer-events-auto fixed inset-0 z-30 bg-overlay" style={maskStyle}>
                  {variant.kind === 'live' && LIVE_SHAPE.kind === 'holes' && (
                    <svg className="pointer-events-none absolute inset-0 overflow-visible" style={{ width: '100%', height: '100%' }}>
                      <path d={LIVE_SHAPE.hitPath} fill="none" fillRule="evenodd" pointerEvents="fill" />
                    </svg>
                  )}
                </div>
              </div>
            )}
            {/* G:入口鈕放在定位框之後、同一層(z-40)—— 疊在遮罩上面,遮罩不必挖洞 */}
            {variant.kind === 'fab-above' && fab}
          </div>
        </div>
      </div>
      <pre className="m-0 min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-caption text-fg">
        {reading
          ? [
              reading.clip.length > SHORT_CLIP ? `${reading.clip.slice(0, SHORT_CLIP)}…(全文在頁尾 ${letter})` : reading.clip,
              `遮罩 ${reading.maskBox} · 圓鈕 ${reading.fabAt}`,
              `圓鈕中心點下去最上層:${reading.topAtFabCenter}`,
            ].join('\n')
          : '量測中…'}
      </pre>
      </div>
    </figure>
  )
}

/** 掛在範例那一頁:九格並排,每秒重量一次(捲動、縮放後格子下面的字跟著更新)。 */
export function MaskPaintProbe() {
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const [readings, setReadings] = React.useState<Record<string, CellReading>>({})
  const [envLine, setEnvLine] = React.useState('')
  // 本版產生器對同一組幾何的輸出 = 「新」格(畫法 mask-image、命中層 svg path)
  const live = LIVE_SHAPE.kind === 'holes' ? `mask-image: ${LIVE_SHAPE.paint.maskImage} · 命中層 path: ${LIVE_SHAPE.hitPath}` : LIVE_SHAPE.kind
  React.useEffect(() => {
    const ua = navigator.userAgent
    const m = ua.match(/(?:Chrome|Edg|Firefox|Version)\/(\d+)/)
    const os = /Mac/.test(navigator.platform) ? 'M' : /Win/.test(navigator.platform) ? 'W' : /Linux/.test(navigator.platform) ? 'L' : '?'
    const code = `C${m?.[1] ?? '?'}${os}-D${window.devicePixelRatio}`
    const tick = () => {
      const root = rootRef.current
      if (!root) return
      const next: Record<string, CellReading> = {}
      for (const cell of root.querySelectorAll<HTMLElement>('[data-mask-paint-cell]')) {
        const letter = cell.dataset.maskPaintCell ?? '?'
        next[letter] = readCell(cell, letter)
      }
      setReadings(next)
      setEnvLine(`${(ua.match(/(Chrome|Edg|Firefox|Safari)\/[\d.]+/) ?? ['?'])[0]} · ${navigator.platform} · DPR ${window.devicePixelRatio} · 視窗 ${window.innerWidth}×${window.innerHeight} · ${location.host} · 讀數代碼 ${code}`)
      Object.assign(window, { __maskPaintProbe: { ua, dpr: window.devicePixelRatio, viewport: [window.innerWidth, window.innerHeight], host: location.host, code, liveGenerator: live, cells: next } })
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [live])
  return (
    <div ref={rootRef} className="flex flex-col gap-4 bg-surface p-4 text-fg" data-mask-paint-probe="">
      <div className="flex flex-col gap-1">
        <p className="m-0 text-h4">遮罩挖洞畫法對照(BL-215 探針)</p>
        <p className="m-0 text-body">
          看每一格右下角的圓鈕:亮的 = 洞有畫出來;暗的(跟 X 一樣)= 被遮罩蓋住。請回報「哪幾格是暗的」,例如「A、C、X」。X 一定暗、Y 一定亮,是對照。
        </p>
        <p className="m-0 font-mono text-caption">{envLine || '量測中…'}</p>
        <p className="m-0 font-mono text-caption">本版產生器對這一組的輸出 = 新 格({live})</p>
      </div>
      <div className="grid grid-cols-3 gap-x-6 gap-y-4">
        {CELLS.map((c) => <ProbeCell key={c.letter} letter={c.letter} title={c.title} variant={c.variant} reading={readings[c.letter]} />)}
      </div>
      {/* 頁尾:每格 computed 全文(格子旁太長時只印開頭) */}
      <pre className="m-0 whitespace-pre-wrap break-all font-mono text-caption text-fg">
        {CELLS.map((c) => `${c.letter} ${readings[c.letter]?.clip ?? '量測中…'}`).join('\n')}
      </pre>
    </div>
  )
}
