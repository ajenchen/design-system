#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: item-content-leading-coherence 在真檔上兩面成立 —— 現況綠;(A) 在 ProfileCard 真 className 加 leading-compact、
 *         (B) 把 data-table.stories.tsx 匯入預覽角色格提示的間距 token 拿掉(= 0.1.0-beta.162 前的寫法),各自必紅;每次注入後逐字還原
 *   紅: 任一注入後閘仍 exit 0,或 (B) 紅了卻沒在 stderr 指名 data-table.stories.tsx:,或注入錨點不見了(測試需更新)→ 本 meta-test 紅
 *   綠: 現況閘 exit 0、兩次注入各自被抓、還原後閘再 exit 0;注入只動記憶體裡讀進來的原文,finally 一律寫回原文
 */
// meta-test for item-content-leading-coherence — 注入已知違規 → gate 必 exit 1 → 還原(PNG P4.3 gate-meta-test 家族)
//
// Gate 偵測邏輯(scripts/gates/static/item-content-leading-coherence.mjs):消費 <ItemContent> 的元件
// 若在 className 套了 `leading-compact`(scanning 行高)卻沒對 ItemContent 傳 mode="scanning"
// → reading gap token + scanning 行高 off-grid 偏移(同 Notice 2026-06-15 修正前),gate exit 1。
// Gate 掃 packages/design-system/src/**/*.tsx(排除 .stories.tsx),無 --check flag。
// (B)(2026-12-10 BL-409):手寫的名字 + 說明兩行字(沒用 ItemContent、也沒用 --item-gap-label-desc-* 間距 token)→ exit 1;範圍含範例。
// 注入標的 = data-table.stories.tsx「匯入預覽」角色格的產品提示,拿掉間距 token(= 修前的寫法)。
//
// 注入標的 = ProfileCard(乾淨 target:有 <ItemContent>、無 leading-compact、無 mode="scanning"),
// 在一個真 className 加 `leading-compact` → 觸發 gate ACTUAL detection(ItemContent + leading-compact
// + 無 mode="scanning" = violation)。還原後必回 PASS。
import { runGateBaseline } from '../../../lib/gate-selftest-meta.mjs'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const GATE_ARGS = ['scripts/gates/static/item-content-leading-coherence.mjs']
const run = () => spawnSync(process.execPath, ['--', ...GATE_ARGS], { stdio: 'pipe' }).status ?? 1
let ok = true

// 1) 現況必 PASS
runGateBaseline(GATE_ARGS.slice())
console.log('✓ baseline PASS')

// 2) 注入違規 → 必 FAIL → 還原
//    ProfileCard 消費 <ItemContent>(reading 預設),原無 leading-compact/無 mode="scanning"。
//    往真 className 塞 leading-compact,即成 gate 設計要抓的 reading-gap + scanning-行高 off-grid。
const target = 'packages/design-system/src/components/ProfileCard/profile-card.tsx'
const orig = readFileSync(target, 'utf8')
const anchor = 'flex items-start gap-3 px-4 py-3'
if (!orig.includes(anchor)) { console.error('✗ 注入 anchor 不存在,test 需更新 anchor:' + anchor); process.exit(1) }
try {
  writeFileSync(target, orig.replace(anchor, anchor + ' leading-compact'))
  const code = run()
  if (code === 0) { console.error('✗ 注入違規後 gate 未 FAIL(detection 失效)'); ok = false }
  else console.log('✓ 注入違規被抓(exit ' + code + ')')
} finally {
  writeFileSync(target, orig)
}

// 2b) 註解記號在字串裡、違規在後面(BL-817 同族):字串跟違規寫在同一個標籤裡 —— 放在檔頭的話,舊寫法剝到第一個註解結尾就停,吃不到違規
const openTag = `<div className="${anchor}`
if (!orig.includes(openTag)) { console.error('✗ 注入 anchor 不存在,test 需更新 anchor:' + openTag); process.exit(1) }
try {
  writeFileSync(target, orig.replace(openTag, `<div data-accept="image/*" className="${anchor} leading-compact`) + '\n/* 說明 */\n')
  if (run() === 0) { console.error('✗ 字串裡有註解記號、違規在後面時 gate 未 FAIL'); ok = false }
  else console.log('✓ 字串裡有註解記號、違規在後面也抓得到')
} finally {
  writeFileSync(target, orig)
}

// 3) (B) 手寫的名字 + 說明兩行字(BL-409):把範例「匯入預覽」角色格的產品提示拿掉間距 token(= 0.1.0-beta.162 前的寫法)→ 必 FAIL 且指名那一檔
const targetB = 'packages/design-system/src/components/DataTable/data-table.stories.tsx'
const origB = readFileSync(targetB, 'utf8')
const anchorB = '<span className="mt-[var(--item-gap-label-desc-scanning)] text-caption text-fg-secondary">目前是'
if (!origB.includes(anchorB)) { console.error('✗ (B) 注入 anchor 不存在,test 需更新 anchor:' + anchorB); process.exit(1) }
try {
  writeFileSync(targetB, origB.replace(anchorB, '<span className="text-caption text-fg-secondary">目前是'))
  const r = spawnSync(process.execPath, ['--', ...GATE_ARGS], { stdio: 'pipe', encoding: 'utf8' })
  if (r.status === 0) { console.error('✗ (B) 拿掉間距 token 後 gate 未 FAIL(detection 失效)'); ok = false }
  else if (!r.stderr.includes('data-table.stories.tsx:')) { console.error('✗ (B) gate 紅了但沒指名 data-table.stories.tsx:' + r.stderr.slice(0, 400)); ok = false }
  else console.log('✓ (B) 拿掉間距 token 被抓並指名檔:行(exit ' + r.status + ')')
} finally {
  writeFileSync(targetB, origB)
}

// 4) 還原後必 PASS
if (run() !== 0) { console.error('✗ 還原後應 PASS'); process.exit(1) }
console.log('✓ 還原後 PASS')

console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
