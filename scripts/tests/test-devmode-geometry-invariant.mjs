#!/usr/bin/env node

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { resolveProvisionedPlaywrightRuntime } from '../../infra/governance/lib/playwright-runtime.mjs'
import { closeBrowserBetweenRounds, launchBrowser } from '../lib/launch-browser.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const CANONICAL_UTILS = join(ROOT, 'packages/storybook-config/addons/ds-devmode/utils')
const LEGACY_LOCAL_ADDON = join(ROOT, '.storybook/addons/ds-devmode')
const STORYBOOK_MAIN = join(ROOT, '.storybook/main.ts')
const SHARED_ADDONS_PRESET = join(ROOT, 'packages/storybook-config/addons-preset.ts')
const FLOW = join(CANONICAL_UTILS, '..', '..', 'ui-flow')
const SPACING_SOURCE = join(CANONICAL_UTILS, 'spacing.ts')
const OVERLAY_SOURCE = join(CANONICAL_UTILS, 'overlay.ts')
const DIAGNOSTIC_SOURCE = join(CANONICAL_UTILS, 'geometry-diagnostic.ts')
const DPRS = [1, 1.25, 2]
const TOLERANCE_PX = 1

if (existsSync(LEGACY_LOCAL_ADDON)) {
  throw new Error('[geometry-invariant] legacy repo-local ds-devmode addon must be absent')
}
const storybookMain = readFileSync(STORYBOOK_MAIN, 'utf8')
// 「吃進共用外掛清單恰好一次」認兩種寫法:展開 `...sharedAddons`,或 packages/storybook-config/README.md「第三方授權」
// 給外掛傳 options 的 `sharedAddons.map(...)`(779cd6b1 起 DS 自己就是這種;只認展開時這裡數到 0、整支紅,CI 48689831127)。
// 兩種寫法都不准出現第二次 —— 合計 ≠ 1 就紅(0 = 沒吃進共用清單、ds-devmode 不會載;2 = 重複吃進)。
const sharedAddonConsumptions = storybookMain.match(/\.\.\.sharedAddons\b|\bsharedAddons\.map\(/g) ?? []
if (sharedAddonConsumptions.length !== 1) {
  throw new Error(`[geometry-invariant] DS Storybook must consume the shared addon preset exactly once (\`...sharedAddons\` or \`sharedAddons.map(\`); found ${sharedAddonConsumptions.length}`)
}
if (storybookMain.includes('./addons/ds-devmode/preset')) {
  throw new Error('[geometry-invariant] DS Storybook must not register a repo-local ds-devmode preset')
}
const directCanonicalRegistrations = storybookMain.match(
  /['"]@qijenchen\/storybook-config\/addons\/ds-devmode\/preset['"]/g,
) ?? []
if (directCanonicalRegistrations.length !== 0) {
  throw new Error(`[geometry-invariant] DS Storybook must not duplicate the canonical ds-devmode registration outside sharedAddons; found ${directCanonicalRegistrations.length}`)
}
const sharedAddonsPreset = readFileSync(SHARED_ADDONS_PRESET, 'utf8')
const canonicalPresetRegistrations = sharedAddonsPreset.match(
  /['"]@qijenchen\/storybook-config\/addons\/ds-devmode\/preset['"]/g,
) ?? []
if (canonicalPresetRegistrations.length !== 1) {
  throw new Error(`[geometry-invariant] shared preset must register canonical ds-devmode exactly once; found ${canonicalPresetRegistrations.length}`)
}

const runtime = resolveProvisionedPlaywrightRuntime({ repoRoot: ROOT, environment: process.env })
if (!runtime) throw new Error('[geometry-invariant] exact Playwright Chromium runtime missing; run `npm run setup:playwright`')
process.env.PLAYWRIGHT_BROWSERS_PATH = runtime.environmentValue
const { chromium } = await import('playwright')

const bundle = await build({
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  write: false,
  stdin: {
    contents: `
      import { capture } from ${JSON.stringify(join(FLOW, 'capture.ts'))}
      import { recordedPeer, recordedPick, recordedSpacing } from ${JSON.stringify(join(FLOW, 'recorded.ts'))}
      import { measureSpacing } from ${JSON.stringify(SPACING_SOURCE)}
      import { drawOverlay } from ${JSON.stringify(OVERLAY_SOURCE)}
      import { installGeometryDiagnosticGlobal } from ${JSON.stringify(DIAGNOSTIC_SOURCE)}
      window.__dsGeometryHarness = { capture, recordedPeer, recordedPick, recordedSpacing, drawOverlay, measureSpacing, installGeometryDiagnosticGlobal }
    `,
    resolveDir: ROOT,
    sourcefile: 'devmode-geometry-authority-entry.ts',
    loader: 'ts',
  },
})
if (bundle.outputFiles.length !== 1) throw new Error('[geometry-invariant] authority bundle output is not closed')
const authorityBundle = bundle.outputFiles[0].text

let totalFail = 0
const results = []
// 2026-09-07:**每個 DPR 開一次瀏覽器**,不是在同一個瀏覽器裡開第二個 context。
// 本 repo 的沙箱要 `--single-process` 才起得了 Chromium(實測只給 `--no-sandbox` 起不來),
// 而 single-process 結構上開不了第二個 context —— 第一個 DPR 會過、第二個直接崩,
// 症狀是「跑到一半才爆」而不是乾脆地起不來,很容易被誤讀成別的問題。
for (const dpr of DPRS) {
  const browser = await launchBrowser()
  try {
    const context = await browser.newContext({ deviceScaleFactor: dpr, viewport: { width: 1280, height: 720 } })
    try {
      const page = await context.newPage()
      await page.setContent(`<!doctype html>
        <html><head><style>
          html, body { margin: 0; transform: none; zoom: normal; }
          body { min-height: 720px; }
          #fixture { position: relative; width: 640px; height: 360px; padding: 24px; border: 1px solid #ccd2d8; }
          #peer { position: absolute; left: 334px; top: 83px; width: 90px; height: 47px; }
          #target { box-sizing: border-box; position: absolute; left: 137px; top: 83px; width: 173px; height: 47px; padding: 8px 16px; border: 1px solid #65727f; }
        </style></head><body><main id="fixture"><button id="target">Geometry target</button><button id="peer">Peer</button></main></body></html>`)
      await page.addScriptTag({ content: authorityBundle })
      const diagnostic = await page.evaluate(() => {
        const harness = window.__dsGeometryHarness
        const target = document.querySelector('#target')
        if (!harness || !target) return { error: 'authority harness or target missing' }
        harness.installGeometryDiagnosticGlobal()
        // The same DOM measurements drive the panel, hover and the projected guides.
        const peer = document.querySelector('#peer')
        if (!peer) return { error: 'comparison target missing' }
        for (const [other, side] of [[null, 'right'], [peer, 'horizontal'], [null, 'right']]) {
          const measures = harness.measureSpacing(target, other)
          harness.drawOverlay({ element: target, mode: 'live', label: 'Geometry target', measures })
          const line = document.querySelector(`[data-ds-guide="${side}"]`)
          const gap = measures.guides.find(guide => guide.side === side)
          if (!gap || gap.to - gap.from !== 24 || line?.getBoundingClientRect().width !== 24) {
            return { error: `${side} should measure the 24px gap between the buttons` }
          }
          if ((measures.siblingDistance?.horizontal ?? null) !== (other ? 24 : null)) {
            return { error: 'hover comparison did not follow the pointer' }
          }
          if (!other && document.querySelector('[data-ds-guide="horizontal"]')) {
            return { error: 'stale hover line after returning to the selection' }
          }
        }
        return window.__ds_devmode_diagnostic?.('#target') ?? { error: 'geometry diagnostic not installed' }
      })
      // In a flow the selection can appear before the interactive prototype.
      // An equal-size wrapper is not a zero-distance neighbour.
      await page.setContent(`<!doctype html><body>
        <main id="storybook-root" style="display:flex;gap:12px">
          <span style="display:inline-flex"><button>First</button></span>
          <span style="display:inline-flex"><button>Next</button></span>
        </main>
      </body>`)
      await page.evaluate(async () => {
        const { capture, recordedPeer, recordedPick, recordedSpacing, measureSpacing } = window.__dsGeometryHarness
        const [a, b] = document.querySelectorAll('button')
        const frame = JSON.parse(JSON.stringify({ ...(await capture()), width: innerWidth, height: innerHeight }))
        const point = el => {
          const { x, y, width, height } = el.getBoundingClientRect()
          return { x: (x + width / 2) / innerWidth, y: (y + height / 2) / innerHeight }
        }
        const first = recordedPick(frame, point(a))
        if (!first) throw new Error('missing recorded button')
        for (const other of [null, b, null]) {
          const saved = recordedSpacing(frame, first, other ? recordedPeer(frame, first, point(other)) : undefined)
          const live = measureSpacing(a, other)
          const side = other ? 'horizontal' : 'right'
          const gap = saved.guides.find(g => g.side === side)
          if (!gap || gap.to - gap.from !== 12 || JSON.stringify(saved.guides) !== JSON.stringify(live.guides)) {
            throw new Error(`recorded/live ${side} mismatch: expected 12px, got ${gap && gap.to - gap.from}`)
          }
        }
        // Overlap by 4px. Both endpoints stay visible, without a fictitious
        // distance to an unrelated neighbour, until the pointer moves away.
        b.style.transform = 'translateX(-16px)'
        const overlap = JSON.parse(JSON.stringify({ ...(await capture()), width: innerWidth, height: innerHeight }))
        const selected = recordedPick(overlap, point(a))
        const peer = recordedPeer(overlap, selected, point(b))
        const live = measureSpacing(a, b)
        const saved = recordedSpacing(overlap, selected, peer)
        if (!live.other || !saved.compareRect || !live.siblingDistance?.overlap || !saved.siblingDistance?.overlap ||
            live.guides.length || saved.guides.length) {
          throw new Error('overlapping peers lost an endpoint or displayed a spurious distance')
        }
        const restored = recordedSpacing(overlap, selected)
        if (restored.compareRect || restored.siblingDistance || JSON.stringify(restored.guides) !== JSON.stringify(measureSpacing(a, null).guides)) {
          throw new Error('recorded guides did not return after leaving the overlapping peer')
        }
      })
      results.push({ dpr, diagnostic })

      let fail = 0
      if (diagnostic && !diagnostic.error) {
        if (diagnostic.devicePixelRatio !== dpr) {
          console.warn(`[DPR ${dpr}] observed devicePixelRatio=${diagnostic.devicePixelRatio}`)
          fail++
        }
        for (const [label, transform] of [
          ['html', diagnostic.documentElement?.transform],
          ['body', diagnostic.body?.transform],
        ]) {
          if (transform && transform !== 'none') {
            console.warn(`[DPR ${dpr}] ${label}.transform="${transform}" (expected "none")`)
            fail++
          }
        }
        const delta = diagnostic.deltaTopLeft
        if (!delta || diagnostic.overlayRoot == null || diagnostic.target == null) {
          console.error(`[DPR ${dpr}] overlay geometry was not exercised`)
          fail++
        } else if (Object.values(delta).some((value) => value > TOLERANCE_PX)) {
          console.warn(`[DPR ${dpr}] overlay alignment FAIL: top=${delta.top}px left=${delta.left}px width=${delta.width}px height=${delta.height}px`)
          fail++
        } else {
          console.log(`[DPR ${dpr}] overlay alignment OK: delta(top=${delta.top}, left=${delta.left}, w=${delta.width}, h=${delta.height}) ≤ ${TOLERANCE_PX}px`)
        }
      } else {
        console.error(`[DPR ${dpr}] diagnostic error:${diagnostic?.error ?? String(diagnostic)}`)
        fail++
      }
      totalFail += fail
    } finally {
      await context.close()
    }
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}

console.log('\n=== Geometry Diagnostic Matrix ===')
for (const { dpr, diagnostic } of results) {
  if (diagnostic?.error) console.log(`DPR ${dpr}: ERROR ${diagnostic.error}`)
  else console.log(`DPR ${dpr}: innerW=${diagnostic.innerWidth} clientW=${diagnostic.clientWidth} scrollbarGutter=${diagnostic.scrollbarGutterWidth}`)
}
if (totalFail > 0) throw new Error(`[geometry-invariant] ${totalFail} anomalies across ${DPRS.length} DPRs`)
console.log('\n[geometry-invariant] PASS: canonical overlay geometry is aligned across the DPR matrix')
