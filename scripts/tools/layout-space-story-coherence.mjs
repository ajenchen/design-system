#!/usr/bin/env node
// layout-space-story-coherence — 防 layoutSpace overview story 顯示值跟 CSS 真值 drift
//
// 不變式(2026-06-15 user 抓 story 顯示 tight 8/12、bottom 24/32 但 CSS 真值是 12/16、48/48):
//   layoutSpace.css 的 :root 宣告的每一個 --layout-space-*,layoutSpace.stories.tsx 都要有一列 <SpaceRow utility mdValue lgValue>;
//   mdValue = :root 的值,lgValue = [data-layout-space="lg"] 那一段的值(那一段沒寫 = 不隨密度變,同 :root)。
//   story 的數字是手寫的,改 CSS 不會跟著變,所以要比。要比哪幾個由 CSS 決定,不另列名單(2026-12-23 前名單漏了 viewport-inset)。
//
// 用法:node scripts/tools/layout-space-story-coherence.mjs [--root=<另一棵樹>](測試在暫存資料夾弄壞,不動 repo 的檔)

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { maskComments } from '../lib/source-comments.mjs'

const ROOT = path.resolve(process.argv.find((a) => a.startsWith('--root='))?.slice('--root='.length) ?? path.join(import.meta.dirname, '../..'))
const read = (name) => readFileSync(path.join(ROOT, 'packages/design-system/src/tokens/layoutSpace', name), 'utf8')
const CSS = maskComments(read('layoutSpace.css'), { kind: 'css' })
const STORY = maskComments(read('layoutSpace.stories.tsx'), { kind: 'tsx' })

/** 選擇器以 start 開頭的那幾段宣告的 --layout-space-*:名字 → 值 */
const tokensIn = (start) => new Map([...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter(([, selector]) => selector.trim().startsWith(start))
  .flatMap(([, , body]) => [...body.matchAll(/(--layout-space-[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])))
const md = tokensIn(':root')
const lg = tokensIn('[data-layout-space="lg"]')
const rows = [...STORY.matchAll(/<SpaceRow\b[\s\S]*?\/>/g)].map(([row]) => {
  const attr = (name) => new RegExp(`\\s${name}="([^"]*)"`).exec(row)?.[1]
  return { name: attr('utility') ?? '', md: attr('mdValue'), lg: attr('lgValue') }
}).filter((row) => row.name.startsWith('--layout-space-'))
if (!md.size || !rows.length) {
  console.error(`✗ 儀器失效:讀到 ${md.size} 個 token、${rows.length} 列 SpaceRow —— CSS 或 story 的寫法變了,先改這支的讀法`)
  process.exit(2)
}

const violations = [...md.keys()].filter((name) => !rows.some((row) => row.name === name)).map((name) => `${name}:story 沒有這一列 SpaceRow`)
for (const row of rows) {
  if (!md.has(row.name)) { violations.push(`${row.name}:story 有這一列,CSS 的 :root 沒有這個 token`); continue }
  const css = { md: md.get(row.name), lg: lg.get(row.name) ?? md.get(row.name) }
  for (const mode of ['md', 'lg']) if (row[mode] !== css[mode]) violations.push(`${row.name} ${mode}:story 顯示 ${row[mode] ?? '(沒寫)'} ≠ CSS ${css[mode]}`)
}

if (violations.length) {
  console.error('❌ layoutSpace story 顯示值 ≠ CSS 真值(drift):')
  console.error(violations.map((v) => `  - ${v}`).join('\n'))
  console.error('   修:對齊 layoutSpace.stories.tsx 的 SpaceRow mdValue/lgValue 到 layoutSpace.css')
  process.exit(1)
}
console.log(`✓ layout-space-story-coherence:story 顯示值 = CSS 真值(${[...md.keys()].map((name) => name.slice('--layout-space-'.length)).join('/')} × md/lg)`)
