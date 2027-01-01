#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status dot 尺寸與比例 「**位置**:圓形頭像的點,中心落在圓周 45°(右下,上方「Overlay」表位置欄)—— 點的外框離頭像右緣、下緣各 `D × (1 − cos45°) / 2 − dotSize / 2`(D = 頭像直徑);點大於約 0.293 × D 時是負數,點稍微凸出外框(24px 頭像 −0.49px)。」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status dot 尺寸與比例 「方形頭像 = 0,貼右下直角。」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status dot 尺寸與比例 「挖空的洞中心跟著點,用同一個值;`size="fill"` 用量到的直徑(上一條)。」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status dot 尺寸與比例 「程式住處:`avatar-presence.tsx` `presenceDotInsetOnAvatar`,Avatar 的點與 `avatarOverlayCutout` 都只讀它。」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status dot 尺寸與比例 「機械:`scripts/gates/browser/avatar-presence-dot-position-invariant.mjs`(算式判定表 24–128 × 圓 / 方,瀏覽器量點中心到圓心 = D / 2 ± 0.5;對照組 = 換回貼角)。」
 * @gate-contract
 *   保證: Avatar 狀態點的位置照 avatar.spec.md「Status dot 尺寸與比例」**位置** 那一條(BL-758):
 *        A 算式判定表:`avatar-presence.tsx` `presenceDotInsetOnAvatar`(點的外框離右 / 下緣幾 px)在 24 / 32 / 48 / 56 / 64 / 80 / 96 / 128 × 圓 / 方
 *          等於本檔手寫的期望值(圓 = D × (1 − cos45°) / 2 − dot / 2、方 = 0;期望值照規格逐格手算到小數 4 位,不是抄輸出);
 *        B 瀏覽器量(真的 DS 原始碼 + 用 tailwindcss 原始碼編出的 DS 樣式,塞進空白頁,不需要 storybook):同樣 16 格 + `size="fill"` 放在 96×96 的格子
 *          + ProfileCard 頭像(64,名片的消費端),每一格量兩件事 ——
 *          ① 點:圓形 = 點中心到圓心的距離 = D / 2 ± 0.5,而且在右下 45° 那條對角線上(往右與往下的位移差 ≤ 0.5);
 *             方形 = 點中心到「貼右下直角時的中心」(右緣、下緣各往內 dot / 2)≤ 0.5;D 與 dot 都是量到的寬。
 *          ② 洞:圓那一層掛的挖空遮罩(`--avatar-own-cutout` 第一層 radial-gradient 的中心,以圓那一層的盒子解開 `calc(100% - Xpx)`)
 *             到點中心 ≤ 0.5 —— 點與洞讀同一個值。
 *        C 整塊藏起來再切回來(BL-1373 同族):真正畫出來的第一格,`size="fill"` 的點與計數徽章的挖空就跟藏之前一樣(量到的大小藏著時是 0,不能當真)。
 *        D 最外層換過一顆之後還跟得上(BL-1365):名片(hoverCard)晚到、或帶名片的頭像在表格捲動開始又停止之後,容器 40 → 90,
 *          `size="fill"` 的點要變成 25;計數徽章變寬,挖空要跟著變。
 *   紅: 任一格不符 → 逐格點名(量到的距離、應得)exit 1。`--selftest`:先跑現行原始碼(必須全綠),再在 DS 原始碼上造 9 個單一根因突變
 *        (MUTANTS),每個突變必須**剛好**紅它負責的那幾格(判定式寫在突變旁,由手寫期望值與規格公式推出),每一格都要被某個突變弄紅過:
 *        corner = 換回貼角(2026-12-20 前的做法):圓形 24 / 48 / 64 / 80 / 96 / 128、fill 96、名片 64 的點紅(貼角時點中心離 45° 那一點
 *        √2 × |inset|,超過 0.5 的那幾格;規定 64 以上一定紅),洞不紅(洞跟著點);A 表圓形 8 格紅。
 *        其餘:方形也套 45° / 點往外多 1px / 洞不跟點(只看點的大小)/ 洞往外多 1px / fill 用基準 32 不用量到的直徑 / 藏著也量(點、徽章各一)/ 最外層換過一顆不重新掛觀察器。
 *        `--root=<修改前的整棵原始碼>` = 天然對照組(該樹沒有 `presenceDotInsetOnAvatar`:A 表量不到、B 的點照 corner 突變那幾格紅)。
 *   綠: 現行原始碼 A 表 16 格、B 表 18 格 × 2 件、C 兩格、D 三格全部符合;selftest 9 個突變各自剛好紅該紅的格、全部格子被覆蓋。
 *        harness 載不起來 / 找不到頭像或點 / 量到的頭像寬 ≠ 該格的 D / 點的寬 ≠ 規格大小 / 遮罩字串解不出中心 / A 表的函式不存在(現行原始碼)
 *        = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *   不涵蓋: 點的大小與五種形狀(scripts/tests/test-presence-dot-shapes.mjs);遮罩畫出來的像素(本檔量的是遮罩宣告的幾何,以頁面上的盒子解開);
 *        深色主題(位置與主題無關)。
 *   註: 2026-12-20 新增(BL-758,下游 workspace 回報名片 64px 頭像的點浮在頭像旁邊)。根因:avatar.tsx 用 `absolute bottom-0 right-0` 貼外框角
 *        當「圓周 45°」的代理,只有 dot ≈ 0.293 × D 時兩者重合;當時點的上限 16 讓 D ≥ 約 58 的頭像分開(M37)。2026-12-22 上限改 28(user 選),分開最多的變成 128。修前沒有任何檢查量點的位置
 *        (test-presence-dot-shapes.mjs 只驗形狀與大小、avatar-anchor-box-invariant.mjs 量的是觸發點外框)。
 *        CI:`npm run test:avatar-presence-dot-position`(--selftest,開頭的基準就是一趟完整判定),在 ci.yml 的 verify-browser-sweeps 第 b 格。
 *
 * 用法:
 *   node scripts/gates/browser/avatar-presence-dot-position-invariant.mjs                判定(現行原始碼)
 *   node scripts/gates/browser/avatar-presence-dot-position-invariant.mjs --selftest     對照組(全部單一根因突變)
 *   node scripts/gates/browser/avatar-presence-dot-position-invariant.mjs --root=<dir>   改量另一棵原始碼(例:修改前的基準樹)
 *   node scripts/gates/browser/avatar-presence-dot-position-invariant.mjs --shot=<dir> [--shot-name=<名>]
 *        另存頭像各尺寸與名片的畫面(淺色、2 倍;前後圖用,不影響判定)
 */
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { PageException, freshPage, pageExceptionControl, productLine, watchPage } from '../../lib/page-exceptions.mjs'
import {
  InstrumentError,
  REPO_ROOT,
  bundleDsHarness,
  compileDsCss,
  makeDriver,
  mountHarness,
  mutantFor,
  replaceOnce,
  resolveSourceRoot,
} from '../../lib/ds-source-harness.mjs'

const SELFTEST = process.argv.includes('--selftest')
const SHOT_DIR = process.argv.find((a) => a.startsWith('--shot='))?.slice('--shot='.length)
const SHOT_NAME = process.argv.find((a) => a.startsWith('--shot-name='))?.slice('--shot-name='.length) ?? 'current'
const SOURCE_ROOT = resolveSourceRoot()

// @value-source: packages/design-system/src/components/Avatar/avatar.spec.md 「機械:`scripts/gates/browser/avatar-presence-dot-position-invariant.mjs`(算式判定表 24–128 × 圓 / 方,瀏覽器量點中心到圓心 = D / 2 ± 0.5;對照組 = 換回貼角)。」
const POSITION_TOLERANCE_PX = 0.5

/** 量的直徑(BL-758 的判定表;24–56 修前在 ±0.5 內、64 起修前偏出) */
const SIZES = [24, 32, 48, 56, 64, 80, 96, 128]
const SHAPES = ['circle', 'square']

/**
 * 手寫期望值(規格逐格手算,小數 4 位):dot = clamp(8, round(D × 0.28), 28)(「Status dot 尺寸與比例」第一條),
 * inset = 圓 D × (1 − cos45°) / 2 − dot / 2、方 0(同段「位置」)。
 *   24: dot 8,  3.5147 − 4   = −0.4853      64: dot 18,  9.3726 − 9    = 0.3726
 *   32: dot 9,  4.6863 − 4.5 =  0.1863      80: dot 22, 11.7157 − 11   = 0.7157
 *   48: dot 13, 7.0294 − 6.5 =  0.5294      96: dot 27, 14.0589 − 13.5 = 0.5589
 *   56: dot 16, 8.2010 − 8   =  0.2010     128: dot 28, 18.7452 − 14   = 4.7452
 */
const DOT = { 24: 8, 32: 9, 48: 13, 56: 16, 64: 18, 80: 22, 96: 27, 128: 28 }
const CIRCLE_INSET = { 24: -0.4853, 32: 0.1863, 48: 0.5294, 56: 0.201, 64: 0.3726, 80: 0.7157, 96: 0.5589, 128: 4.7452 }
const insetOf = (shape, D) => (shape === 'square' ? 0 : CIRCLE_INSET[D])

/** A 表的格:{ id, shape, D, want } */
const PURE_ROWS = SHAPES.flatMap((shape) => SIZES.map((D) => ({ id: `A-${shape}-${D}`, shape, D, want: insetOf(shape, D) })))
/** B 表的格(頭像):{ id, shape, D, kind } —— kind:fixed = `size={D}`、fill = `size="fill"` 放在 D×D 的格子、card = ProfileCard 頭像 */
const CASES = [
  ...SHAPES.flatMap((shape) => SIZES.map((D) => ({ id: `${shape}-${D}`, shape, D, kind: 'fixed' }))),
  { id: 'fill-96', shape: 'circle', D: 96, kind: 'fill' },
  { id: 'profile-card-64', shape: 'circle', D: 64, kind: 'card' },
]
/** 每個頭像兩件事:dot(點的位置)、mask(洞中心 = 點中心) */
const RESHOW_IDS = ['C-reshow-fill', 'C-reshow-badge']
const SWAP_IDS = ['D-late-card-fill', 'D-scrolled-fill', 'D-late-card-badge']
const CHECK_IDS = [...RESHOW_IDS, ...SWAP_IDS, ...PURE_ROWS.map((r) => r.id), ...CASES.flatMap((c) => [`B-${c.id}-dot`, `B-${c.id}-mask`])].sort()

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import * as presence from '@/design-system/components/Avatar/avatar-presence'
import { ProfileCard } from '@/design-system/components/ProfileCard/profile-card'
import { TableScrollProvider } from '@/design-system/components/Field/field-context'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'

const SIZES = ${JSON.stringify(SIZES)}
const SHAPES = ${JSON.stringify(SHAPES)}
// A 表:被測的函式在這棵樹裡跑(同一份 bundle,突變對 A / B 一起生效);沒有這支函式 = null(修改前的基準樹)
const fn = presence.presenceDotInsetOnAvatar
window.__presencePure = typeof fn === 'function'
  ? Object.fromEntries(SHAPES.flatMap((shape) => SIZES.map((D) => ['A-' + shape + '-' + D, fn(D, presence.presenceDotSizeOnAvatar(D), shape)])))
  : null

function Swapped() {
  const [step, setStep] = React.useState(0)
  window.__swapStep = setStep
  const card = step > 0 ? '名片' : undefined
  return (
    <div style={{ display: 'flex', gap: 48, padding: 24 }}>
      <div data-row="late-card-fill" data-grow style={{ width: 40, height: 40 }}><Avatar size="fill" alt="Ada Chen" status="busy" hoverCard={card} /></div>
      <div data-row="scrolled-fill" data-grow style={{ width: 40, height: 40 }}>
        <TableScrollProvider isScrolling={step === 1}><Avatar size="fill" alt="Ada Chen" status="busy" hoverCard="名片" /></TableScrollProvider>
      </div>
      <div data-row="late-card-badge"><Avatar size={48} alt="Ada Chen" badgeCount={128} hoverCard={card} /></div>
    </div>
  )
}

function App() {
  return (
    <main data-scene style={{ background: '#fff' }}>
      <div data-shot="avatars" style={{ display: 'flex', flexDirection: 'column', gap: 24, padding: 24, width: 'max-content', background: '#fff' }}>
        {SHAPES.map((shape) => (
          <div key={shape} style={{ display: 'flex', alignItems: 'flex-end', gap: 24 }}>
            {SIZES.map((D) => (
              <div key={D} data-row={shape + '-' + D} style={{ display: 'inline-flex' }}>
                <Avatar size={D} shape={shape} alt="Ada Chen" color="blue" solid status="online" />
              </div>
            ))}
            {shape === 'circle' && (
              <div data-row="fill-96" style={{ width: 96, height: 96 }}>
                <Avatar size="fill" alt="Ada Chen" color="blue" solid status="online" />
              </div>
            )}
          </div>
        ))}
      </div>
      <div data-row="badge-48" style={{ display: 'inline-flex', padding: 24 }}><Avatar size={48} alt="Ada Chen" color="blue" solid badgeCount={128} /></div>
      <Swapped />
      <div data-shot="profile-card" style={{ width: 'max-content', padding: 16, background: '#fff' }}>
        <div data-row="profile-card-64" style={{ width: 320 }}>
          <TooltipProvider><ProfileCard name="Ada Chen" status="online" /></TooltipProvider>
        </div>
      </div>
    </main>
  )
}
createRoot(document.getElementById('root')).render(<App />)
`

/** 頁面端:每一格找頭像(第一個 [data-avatar-size])、它最外層裡的點、圓那一層的挖空遮罩字串,量盒子 */
const MEASURE = (ids) => {
  const rows = {}
  for (const id of ids) {
    const box = document.querySelector(`[data-row="${id}"]`)
    if (!box) { rows[id] = { missing: '找不到這一格的容器' }; continue }
    const inner = box.querySelector('[data-avatar-size]')
    const dot = inner?.parentElement?.querySelector(':scope > svg[data-presence-status]')
    if (!inner || !dot) { rows[id] = { missing: inner ? '找不到頭像上的點(最外層底下的 svg[data-presence-status])' : '找不到頭像([data-avatar-size])' }; continue }
    const ir = inner.getBoundingClientRect()
    const dr = dot.getBoundingClientRect()
    const cutout = inner.style.getPropertyValue('--avatar-own-cutout')
    const m = cutout.match(/circle at calc\(100% - (-?[\d.]+)px\) calc\(100% - (-?[\d.]+)px\)/)
    rows[id] = { ix: ir.left, iy: ir.top, iw: ir.width, ih: ir.height, dx: dr.left, dy: dr.top, dw: dr.width, dh: dr.height, maskRight: m ? Number(m[1]) : null, maskBottom: m ? Number(m[2]) : null, cutout: cutout.slice(0, 120) }
  }
  return { rows, pure: window.__presencePure }
}

/** 頁面端:整塊藏起來再切回來,讀真正畫出來的第一格(最後一支尺寸通知,排在元件自己的後面、繪製之前) */
const RESHOW = async () => {
  const scene = document.querySelector('main[data-scene]')
  const wait = () => new Promise((done) => setTimeout(done, 120)) // 固定等待:藏著時的尺寸通知與重畫跑完;在計時器裡切回,不在 rAF 裡(那一格馬上就畫,會讀到第二格)
  const look = () => {
    const box = (e) => { const b = e?.getBoundingClientRect(); return b ? [b.x, b.y, b.width, b.height].map((v) => v.toFixed(1)).join() : null }
    return {
      'C-reshow-fill': box(document.querySelector('[data-row="fill-96"] svg[data-presence-status]')),
      'C-reshow-badge': getComputedStyle(document.querySelector('[data-row="badge-48"] [data-avatar-size]')).maskImage,
    }
  }
  const before = look()
  scene.style.display = 'none'
  await wait()
  const hidden = scene.offsetWidth === 0
  scene.style.display = ''
  const first = await new Promise((done) => requestAnimationFrame(() => {
    const mark = Object.assign(document.createElement('i'), { style: 'position:fixed;width:1px;height:1px' })
    document.body.append(mark)
    const last = new ResizeObserver(() => { last.disconnect(); mark.remove(); done(look()) })
    last.observe(mark)
  }))
  return { hidden, before, first }
}

/** 頁面端:先讓最外層換過一顆(名片晚到;捲動開始再停止),再把容器與徽章變大,量點與挖空有沒有跟上 */
const SWAP = async () => {
  const settled = () => new Promise((done) => setTimeout(done, 120)) // 固定等待:重畫與尺寸通知跑完
  const root = (id) => document.querySelector(`[data-row="${id}"]`)
  const mask = () => root('late-card-badge').querySelector('[data-avatar-size]').style.getPropertyValue('--avatar-own-cutout')
  const nodes = () => ['late-card-fill', 'scrolled-fill', 'late-card-badge'].map((id) => root(id).querySelector('[data-avatar-size]'))
  const before = nodes()
  for (const step of [1, 2]) { window.__swapStep(step); await settled() }
  const swapped = nodes().every((node, i) => node !== before[i])
  const oldMask = mask()
  for (const box of document.querySelectorAll('[data-grow]')) box.style.width = box.style.height = '90px'
  const badge = root('late-card-badge').querySelector('[data-avatar-size]').parentElement.querySelector(':scope > span > *')
  badge.style.paddingInline = '20px'
  await settled()
  const dot = (id) => root(id).querySelector('svg[data-presence-status]').getBoundingClientRect().width
  return { swapped, grown: root('late-card-fill').offsetWidth === 90, 'D-late-card-fill': dot('late-card-fill'), 'D-scrolled-fill': dot('scrolled-fill'), 'D-late-card-badge': oldMask !== mask() }
}

/** 判定(純函式;現行與突變共用)。回 { checks: [{ id, pass, detail }] };量不到丟 InstrumentError。 */
function judge(measured, { pureRequired = true } = {}) {
  const checks = []
  const r4 = (n) => Math.round(n * 1e4) / 1e4
  if (measured.pure == null) {
    if (pureRequired) throw new InstrumentError('A 表:這棵樹的 avatar-presence.tsx 沒有 presenceDotInsetOnAvatar(現行原始碼必須有)')
    for (const row of PURE_ROWS) checks.push({ id: row.id, pass: false, unmeasured: true, detail: '量不到(這棵樹沒有 presenceDotInsetOnAvatar)' })
  } else {
    for (const row of PURE_ROWS) {
      const got = measured.pure[row.id]
      if (typeof got !== 'number' || !Number.isFinite(got)) throw new InstrumentError(`A 表 ${row.id}:函式沒有回數字(${got})`)
      checks.push({ id: row.id, pass: r4(got) === row.want, detail: `presenceDotInsetOnAvatar(${row.D}, ${DOT[row.D]}, '${row.shape}') = ${r4(got)}(應 ${row.want})` })
    }
  }
  for (const c of CASES) {
    const m = measured.rows[c.id]
    if (!m || m.missing) throw new InstrumentError(`B 表 ${c.id}:${m?.missing ?? '沒有量到'}`)
    // 量具前提:頭像寬 = 該格的 D、點的寬 = 規格大小(點的大小由 test-presence-dot-shapes 判;這裡不符 = 位置無從推導)
    if (Math.abs(m.iw - c.D) > POSITION_TOLERANCE_PX || Math.abs(m.ih - c.D) > POSITION_TOLERANCE_PX) throw new InstrumentError(`B 表 ${c.id}:頭像量到 ${m.iw}×${m.ih},不是 ${c.D}(樣式沒編進來或夾具壞了)`)
    if (Math.abs(m.dw - DOT[c.D]) > POSITION_TOLERANCE_PX) throw new InstrumentError(`B 表 ${c.id}:點量到 ${m.dw}px 寬,不是規格的 ${DOT[c.D]}`)
    if (m.maskRight == null || m.maskBottom == null) throw new InstrumentError(`B 表 ${c.id}:圓那一層的 --avatar-own-cutout 解不出洞的中心(「${m.cutout}」)`)
    const D = m.iw
    const cx = m.ix + D / 2, cy = m.iy + m.ih / 2
    const px = m.dx + m.dw / 2, py = m.dy + m.dh / 2
    if (c.shape === 'circle') {
      const dist = Math.hypot(px - cx, py - cy)
      const diag = (px - cx) - (py - cy)
      const pass = Math.abs(dist - D / 2) <= POSITION_TOLERANCE_PX && Math.abs(diag) <= POSITION_TOLERANCE_PX && px > cx && py > cy
      checks.push({ id: `B-${c.id}-dot`, pass, detail: `點中心到圓心 ${dist.toFixed(2)}(應 ${(D / 2).toFixed(2)} ± ${POSITION_TOLERANCE_PX})、往右與往下位移差 ${diag.toFixed(2)}` })
    } else {
      const ex = m.ix + D - m.dw / 2, ey = m.iy + m.ih - m.dh / 2
      const off = Math.hypot(px - ex, py - ey)
      checks.push({ id: `B-${c.id}-dot`, pass: off <= POSITION_TOLERANCE_PX, detail: `點中心離「貼右下直角」的中心 ${off.toFixed(2)}(應 ≤ ${POSITION_TOLERANCE_PX})` })
    }
    const mx = m.ix + D - m.maskRight, my = m.iy + m.ih - m.maskBottom
    const gap = Math.hypot(mx - px, my - py)
    checks.push({ id: `B-${c.id}-mask`, pass: gap <= POSITION_TOLERANCE_PX, detail: `洞中心離點中心 ${gap.toFixed(2)}(應 ≤ ${POSITION_TOLERANCE_PX})` })
  }
  const { hidden, before, first } = measured.reshow
  if (!hidden || !before['C-reshow-fill'] || !before['C-reshow-badge'].includes('gradient')) throw new InstrumentError(`C 表:沒有藏起來,或藏之前就沒有點 / 挖空(${JSON.stringify(before)})`)
  for (const id of RESHOW_IDS) checks.push({ id, pass: first[id] === before[id], detail: first[id] === before[id] ? '切回來第一格跟藏之前一樣' : `切回來第一格 ${first[id].slice(0, 80)}(藏之前 ${before[id].slice(0, 80)})` })
  const swap = measured.swap
  if (!swap.swapped || !swap.grown) throw new InstrumentError(`D 表:最外層沒有換過一顆,或容器沒變大(${JSON.stringify(swap)})`)
  // @value-source: packages/design-system/src/components/Avatar/avatar.spec.md 「`dotSize = clamp(8, round(avatarSize × 0.28), 28)`」
  const grownDot = 25 // 90 × 0.28 四捨五入
  for (const id of ['D-late-card-fill', 'D-scrolled-fill']) checks.push({ id, pass: swap[id] === grownDot, detail: `容器 40 → 90 之後點 ${swap[id]}(應 ${grownDot})` })
  checks.push({ id: 'D-late-card-badge', pass: swap['D-late-card-badge'], detail: swap['D-late-card-badge'] ? '徽章變寬,挖空跟著變' : '徽章變寬,挖空沒有跟' })
  return { checks }
}

// ── 對照組:9 個單一根因突變;redWhen(檢查格 id)= 這個突變下該紅的格(由手寫期望值與規格公式推出,不抄輸出)──
const caseOf = (id) => CASES.find((c) => id === `B-${c.id}-dot` || id === `B-${c.id}-mask`)
const pureOf = (id) => PURE_ROWS.find((r) => r.id === id)
const isDot = (id) => id.endsWith('-dot')
const isMask = (id) => id.endsWith('-mask')
/** 貼角 / 洞不跟點:偏離 = √2 × |inset|(沿對角線),超過容差的格紅 */
const cornerOff = (c) => Math.SQRT2 * Math.abs(CIRCLE_INSET[c.D]) > POSITION_TOLERANCE_PX
const MUTANTS = [
  {
    id: 'corner',
    what: '換回貼角(2026-12-20 前:點一律貼外框右下角,inset 恆 0)',
    file: 'components/Avatar/avatar-presence.tsx',
    apply: (src) => replaceOnce(src, /if \(shape === 'square'\) return 0\n {2}return \(avatarPx \* \(1 - Math\.SQRT1_2\)\) \/ 2 - dotPx \/ 2/, 'return 0'),
    redWhen: (id) => (pureOf(id) ? pureOf(id).shape === 'circle' : isDot(id) && caseOf(id).shape === 'circle' && cornerOff(caseOf(id))),
  },
  {
    id: 'square-45',
    what: '方形也套圓周 45° 的算式',
    file: 'components/Avatar/avatar-presence.tsx',
    apply: (src) => replaceOnce(src, /\n {2}if \(shape === 'square'\) return 0/, ''),
    redWhen: (id) => (pureOf(id) ? pureOf(id).shape === 'square' : isDot(id) && caseOf(id).shape === 'square' && cornerOff(caseOf(id))),
  },
  {
    id: 'dot-out-1px',
    what: '點往外多 1px(兩種形狀;量具解析度)',
    file: 'components/Avatar/avatar-presence.tsx',
    apply: (src) => replaceOnce(replaceOnce(src, /if \(shape === 'square'\) return 0\n/, "if (shape === 'square') return -1\n"), /- dotPx \/ 2\n\}/, '- dotPx / 2 - 1\n}'),
    redWhen: (id) => Boolean(pureOf(id)) || isDot(id),
  },
  {
    id: 'mask-ignores-inset',
    what: '洞不跟點:遮罩中心只看點的大小(貼角)',
    file: 'components/Avatar/avatar.tsx',
    apply: (src) => replaceOnce(src, /\$\{dot\.insetPx \+ dot\.sizePx \/ 2\}px/, '${dot.sizePx / 2}px'),
    redWhen: (id) => !pureOf(id) && isMask(id) && caseOf(id).shape === 'circle' && cornerOff(caseOf(id)),
  },
  {
    id: 'mask-out-1px',
    what: '洞往外多 1px(量具解析度)',
    file: 'components/Avatar/avatar.tsx',
    apply: (src) => replaceOnce(src, /\$\{dot\.insetPx \+ dot\.sizePx \/ 2\}px/, '${dot.insetPx + dot.sizePx / 2 - 1}px'),
    redWhen: (id) => !pureOf(id) && isMask(id),
  },
  {
    id: 'fill-base',
    what: 'size="fill" 的位置用基準 32,不用量到的直徑',
    file: 'components/Avatar/avatar.tsx',
    apply: (src) => replaceOnce(src, /presenceDotInsetOnAvatar\(dotAvatarPx, dotSize, shape\)/, 'presenceDotInsetOnAvatar(numSize, dotSize, shape)'),
    redWhen: (id) => id === 'B-fill-96-dot',
  },
  // 直徑與徽章的大小由同一支 useMeasured 量:各自只弄壞自己那一種量法,才看得出兩格各守各的。
  // 弄壞 = 藏著也量、切回來又晚一格才重量。只拿掉這一邊的 whenLaidOut 在 React 19 轉不了紅:19 把一般更新(DefaultLane)和 flushSync
  // 併成同一批沖掉,另一邊沒動的 flushSync 順手把這邊也改正了(18 不併,會紅)。兩邊一起拿掉,19 照樣紅 —— 產品那一行仍然需要
  {
    id: 'hidden-fill-zero',
    what: '藏著也量 size="fill" 的直徑、重量晚一格',
    file: 'components/Avatar/avatar.tsx',
    apply: (src) => replaceOnce(src, /new ResizeObserver\(whenLaidOut\(el, measure\)\)/, "new ResizeObserver('avatarSize' in el.dataset ? () => requestAnimationFrame(measure) : whenLaidOut(el, measure))"),
    redWhen: (id) => id === 'C-reshow-fill',
  },
  {
    id: 'hidden-badge-zero',
    what: '藏著也量計數徽章的大小、重量晚一格',
    file: 'components/Avatar/avatar.tsx',
    apply: (src) => replaceOnce(src, /new ResizeObserver\(whenLaidOut\(el, measure\)\)/, "new ResizeObserver(!('avatarSize' in el.dataset) ? () => requestAnimationFrame(measure) : whenLaidOut(el, measure))"),
    redWhen: (id) => id === 'C-reshow-badge',
  },
  {
    id: 'stale-observer',
    what: '最外層換過一顆之後不重新掛觀察器(修前)',
    file: 'components/Avatar/avatar.tsx',
    apply: (src) => replaceOnce(src, /\[ref, wrapped, redo\]/, '[ref, redo]'),
    redWhen: (id) => SWAP_IDS.includes(id),
  },
]

const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS] })

async function runVariant(page, label, mutate, steps = null) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: HARNESS, harnessName: 'avatar-presence-dot-position-harness.tsx', mutate })
  mutate?.assertApplied?.()
  const { pageErrors, dispose } = await mountHarness(page, code, 'main[data-scene] [data-row="profile-card-64"] [data-avatar-size]'), watch = watchPage(page, pageErrors)
  return watch.judge(steps ? () => steps(page) : async () => {
    await page.addStyleTag({ content: STYLE })
    await page.evaluate(() => document.fonts.ready)
    // fill 那一格要等 ResizeObserver 量到直徑、重畫完(版面連續靜止);等不到 = 儀器失效
    await makeDriver(page).settle()
    const measured = await page.evaluate(MEASURE, CASES.map((c) => c.id))
    measured.reshow = await page.evaluate(RESHOW)
    measured.swap = await page.evaluate(SWAP)
    const { checks } = judge(measured, { pureRequired: SOURCE_ROOT === REPO_ROOT })
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true })
      const name = mutate ? `${SHOT_NAME}-mutant` : SHOT_NAME
      for (const shot of ['avatars', 'profile-card']) {
        const file = resolve(SHOT_DIR, `${name}-${shot}.png`)
        await page.locator(`[data-shot="${shot}"]`).screenshot({ path: file })
        console.log(`  (畫面:${file})`)
      }
    }
    return { label, checks }
  }).finally(() => { watch.dispose(); dispose() })
}

function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  for (const c of checks) console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(26)} ${c.detail}`)
}
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
const verdictRedLine = (red) => `\n✗ Avatar 狀態點位置:${red.length} 格不符(${red.join(' / ')})—— SSOT avatar.spec.md「Status dot 尺寸與比例」位置那一條`

let browser
try {
  browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: SHOT_DIR ? 2 : 1, colorScheme: 'light', reducedMotion: 'reduce' })
  const page = await context.newPage()
  const rootLabel = SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT
  if (!SELFTEST) {
    const result = await runVariant(page, `原始碼 = ${rootLabel}`, null)
    report(result)
    const red = redIds(result.checks)
    if (red.length) {
      console.log(verdictRedLine(red))
      process.exitCode = 1
    } else {
      console.log(`\n✓ Avatar 狀態點位置:${result.checks.length} 格全部符合(A 算式判定表 ${PURE_ROWS.length} 格、B 瀏覽器 ${CASES.length} 個頭像 × 點 / 洞、C 藏起來再切回來 ${RESHOW_IDS.length} 格、D 最外層換過一顆 ${SWAP_IDS.length} 格)`)
    }
  } else {
    const baseline = await runVariant(page, '現行原始碼(selftest 基準,必須全綠)', null)
    report(baseline)
    // 頁面丟例外判產品紅、當掉與等不到判沒量到:走這支自己的那一趟驗
    const problems = await pageExceptionControl({ open: freshPage(() => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })), go: (p, steps) => runVariant(p, '對照', null, steps) })
    const baseRed = redIds(baseline.checks)
    if (baseRed.length) {
      console.log(verdictRedLine(baseRed))
      problems.push(`現行原始碼本身就紅(${baseRed.join(' / ')}),突變的紅燈無法歸因`)
    }
    if (JSON.stringify(baseline.checks.map((c) => c.id).sort()) !== JSON.stringify(CHECK_IDS)) problems.push('量到的格與 CHECK_IDS 不一致 —— 判定表與夾具脫節')
    const covered = new Set()
    for (const m of MUTANTS) {
      let result
      try {
        result = await runVariant(page, `突變 ${m.id}:${m.what}`, mutantFor(SOURCE_ROOT, m.file, m.apply))
      } catch (error) {
        if (error instanceof InstrumentError) error.message = `突變 ${m.id}:${error.message}`
        throw error
      }
      report(result)
      const red = redIds(result.checks)
      const want = CHECK_IDS.filter((id) => m.redWhen(id)).sort()
      if (JSON.stringify(red) !== JSON.stringify(want)) {
        const extra = red.filter((id) => !want.includes(id)); const lack = want.filter((id) => !red.includes(id))
        problems.push(`${m.id}:紅了 ${red.length} 格、應剛好 ${want.length} 格(多紅:${extra.join(', ') || '無'};該紅沒紅:${lack.join(', ') || '無'})`)
      } else {
        console.log(`  → 突變 ${m.id} 剛好紅了該紅的 ${want.length} 格`)
      }
      // BL-758 規定的對照組:換回貼角時,64 以上的圓形頭像(含 fill 96 與名片 64)一定紅
      if (m.id === 'corner') {
        const mustRed = CASES.filter((c) => c.shape === 'circle' && c.D >= 64).map((c) => `B-${c.id}-dot`)
        const missed = mustRed.filter((id) => !red.includes(id))
        if (missed.length) problems.push(`corner:換回貼角時 64 以上的圓形頭像應全紅,沒紅的:${missed.join(', ')}`)
      }
      for (const id of red) covered.add(id)
    }
    const uncovered = CHECK_IDS.filter((id) => !covered.has(id))
    if (uncovered.length) problems.push(`${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(`\n✓ selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的格(${CHECK_IDS.length} 格全被覆蓋;換回貼角時 64 以上全紅)—— 量具會紅`)
    }
  }
} catch (error) {
  if (error instanceof PageException) {
    console.error(productLine(error))
    process.exitCode = 1
  } else if (error instanceof InstrumentError) {
    console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
    process.exitCode = 1
  } else {
    throw error
  }
} finally {
  await browser?.close()
}
