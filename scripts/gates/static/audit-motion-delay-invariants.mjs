#!/usr/bin/env node
// @implements packages/design-system/src/tokens/motion/motion.spec.md#何時用 / 何時不用 「Icon-only Button → 顯示文字提示 | plain(`MOTION_DELAY_PLAIN_MS`)」
// @implements packages/design-system/src/tokens/motion/motion.spec.md#消費者 「- 任何 future overlay hover consumer 必 import `tokens/motion/motion.ts` 的常數(per M17 SSOT 必可傳播;值只住那裡)」
// @implements packages/design-system/src/tokens/motion/motion.spec.md#三層 tier 系統 「> **2026-11-15 起這三個值只住程式常數** `tokens/motion/motion.ts`」
/**
 * Motion hover-delay invariants(2026-06-11,user verbatim「確保有SSOT且未來不會再偏移」)
 *
 * SSOT 鏈:tokens/motion/motion.spec.md(canonical)→ motion.ts(值的唯一住處;2026-11-15 前 motion.css 另有一份 CSS 鏡像)
 * → consumer(tooltip / hover-card / avatar / overflow-indicator)。
 *
 * 歷史 drift(本 script 的存在理由):
 *   - hover-card.tsx 裸 re-export Radix Root(close 300 ≠ canonical 200),spec 宣稱有預設 = 假
 *   - overflow-indicator.tsx 2026-05-18 token 遷移把 hardcode 200/300 誤挑 rich(spec 表明文 plain)
 *
 * R1 production code 禁 numeric literal delay(必走 MOTION_DELAY_*_MS;escape: @motion-delay-allow)
 * R2 tier freeze:已 codify 的 consumer tier 凍結(改 tier = 必先改 motion.spec 對照表 + 本表,diff 可見)
 * R3 單一住處:motion.ts 四個常數都在(PLAIN / RICH / CLOSE / SKIP;SKIP 2026-12-01 BL-148 加);motion.css 不得再宣告 --motion-delay-*(2026-11-15 前是「JS 與 CSS 三值一致」)
 * R4 產品照抄的地方(README / Storybook decorator / ds-canonical 範本 / apps 範本 / repo 根 playground / figma-make 說明)的 <TooltipProvider> 不寫死延遲數字
 *
 * Exit 1 on violation(deterministic audit / protected CI gate)。
 *
 * @gate-contract
 *   保證: R1 packages/design-system/src 的正式 .ts / .tsx(範例、測試、規格檔與 stories-helpers/ 除外)沒有 openDelay / closeDelay / delayDuration 寫數字
 *         (註解行與 @motion-delay-allow 除外);R2 Tooltip / HoverCard / Avatar / OverflowIndicator 四個消費者的檔位字串都還在;
 *         而且程式裡設定檔位的檔(自動找)每一處都登記在 TIER_FREEZE;
 *         R3 motion.ts 有 MOTION_DELAY_PLAIN_MS / RICH_MS / CLOSE_MS / SKIP_MS 四個 export,motion.css 沒有任何 --motion-delay-* 宣告
 *         R4 README / Storybook decorator / ds-canonical 產品範本 / apps 範本(隨範本出貨)/ repo 根 src/main.tsx / docs/figma-make-setup.md
 *         的 <TooltipProvider> 不寫死延遲數字(2026-12-01,BL-148;scripts/test-fixtures 是閘的量測夾具,不在範圍)
 *   紅: 任一條不成立 → 逐條印出(R1 帶檔名:行號)並 exit 1;配對測試在 motion.css 補回 --motion-delay-plain、或把 motion.ts 的常數改名,本閘都必須紅
 *   綠: 四條都成立時 exit 0;只讀檔,不讀時間、不開瀏覽器,重複跑結果相同
 */
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { realMarkers } from '../../lib/real-marker.mjs'
import { maskComments } from '../../lib/source-comments.mjs'
import { sourceFiles } from '../../lib/source-files.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const DS = join(ROOT, 'packages/design-system/src')
const fails = []

// ── R1:production tsx/ts 禁 numeric literal delay ──
const prodFiles = sourceFiles('packages/design-system/src', /\.tsx?$/, { inside: ['components', 'patterns'] })
  // 只略過範例、測試、規格檔與範例用的共用夾;用子字串比會連 AspectRatio/(a-spec-t)整夾漏讀,閘照樣綠
  .filter((p) => !/\.(stories|test|spec)\.tsx?$|(^|\/)stories-helpers\//.test(p))
  .map((p) => join(ROOT, p))
const tierUses = new Map() // 檔 → 它設定的檔位(R2 用)
for (const f of prodFiles) {
  const src = readFileSync(f, 'utf-8')
  const lines = src.split('\n')
  if (!/openDelay|closeDelay|[dD]elayDuration/.test(src)) continue
  const code = maskComments(src, { path: f }).split('\n') // 註解不是 code
  const uses = code.join('\n').match(/\b(?:openDelay|closeDelay|skipDelayDuration|delayDuration)\s*=\s*\{?MOTION_DELAY_\w+\}?/g)
  if (uses) tierUses.set(f.slice(DS.length + 1), uses)
  lines.forEach((line, i) => {
    if (/(openDelay|closeDelay|skipDelayDuration|delayDuration)\s*[=:]\s*\{?\s*\d+/.test(code[i])) {
      const prev = lines[i - 1] ?? ''
      if (realMarkers(`${prev}\n${line}`).includes('@motion-delay-allow')) return
      fails.push(`R1 ${f.replace(ROOT + '/', '')}:${i + 1} — numeric literal delay(必走 MOTION_DELAY_*_MS token;escape: @motion-delay-allow: <理由>)`)
    }
  })
}

// ── R2:tier freeze(consumer → 必含的 token 引用;改 tier 必先動 motion.spec 對照表 + 本表)──
const TIER_FREEZE = [
  ['components/Tooltip/tooltip.tsx', ['delayDuration = MOTION_DELAY_PLAIN_MS', 'skipDelayDuration = MOTION_DELAY_SKIP_MS']],
  ['components/HoverCard/hover-card.tsx', ['openDelay = MOTION_DELAY_RICH_MS', 'closeDelay = MOTION_DELAY_CLOSE_MS']],
  ['components/Avatar/avatar.tsx', ['openDelay={MOTION_DELAY_RICH_MS}', 'closeDelay={MOTION_DELAY_CLOSE_MS}']],
  ['components/OverflowIndicator/overflow-indicator.tsx', ['openDelay={MOTION_DELAY_PLAIN_MS}', 'closeDelay={MOTION_DELAY_CLOSE_MS}']],
]
for (const [rel, needles] of TIER_FREEZE) {
  const src = readFileSync(join(DS, rel), 'utf-8')
  for (const n of needles) {
    if (!src.includes(n)) fails.push(`R2 ${rel} — tier freeze 斷言失敗:找不到「${n}」(若是有意改 tier,先改 motion.spec.md 對照表,再同步本 script TIER_FREEZE)`)
  }
}

// ── R3:單一住處(2026-11-15 改;原本是「JS mirror 與 CSS 同值」)──
// 三個值只住 motion.ts。motion.css 那份 --motion-delay-* 鏡像執行期沒有任何 CSS 讀者(Radix 只吃數字)、產品不讀,
// 2026-11-15 退場(稽核 P09;orphan-tokens.spec.md 原 §8 同日撤掉)。這裡守兩件事:常數三個都在、CSS 沒有再長出第二份。
const frozen = new Map(TIER_FREEZE)
for (const [rel, uses] of tierUses) for (const use of new Set(uses)) {
  if (!frozen.get(rel)?.includes(use)) fails.push(`R2 ${rel} — 設定了「${use}」卻沒有檔位登記:先在 motion.spec.md 對照表寫這個元件用哪一檔,再加進 TIER_FREEZE`)
}

const ts = readFileSync(join(DS, 'tokens/motion/motion.ts'), 'utf-8')
const css = maskComments(readFileSync(join(DS, 'tokens/motion/motion.css'), 'utf-8'), { kind: 'css' })
for (const jsName of ['MOTION_DELAY_PLAIN_MS', 'MOTION_DELAY_RICH_MS', 'MOTION_DELAY_CLOSE_MS', 'MOTION_DELAY_SKIP_MS']) {
  if (!new RegExp(`export\\s+const\\s+${jsName}\\s*=\\s*\\d+`).test(ts)) fails.push(`R3 tokens/motion/motion.ts 讀不到 ${jsName}(值的唯一住處被改名或刪了)`)
}
for (const m of css.matchAll(/(--motion-delay-[\w-]*)\s*:/g)) {
  fails.push(`R3 tokens/motion/motion.css 宣告了 ${m[1]} —— 延遲三檔只住 motion.ts,CSS 第二份沒有讀者、只會漂移(稽核 P09)`)
}

// ── R4:產品照抄的地方不寫死 TooltipProvider 的延遲(2026-12-01,BL-148)──
// README 的 App-level Provider 範例、Storybook 全域 decorator、產品範本:數字由 DS 的 TooltipProvider 預設給,這裡寫數字 = 產品照抄後各自一份
// (Tasks App.tsx 的 300 就是從 README 抄來的)。apps 範本隨範本出貨(create-app 從它開新產品),是最直接的抄寫來源。
const R4_FILES = [
  'packages/design-system/README.md', 'packages/storybook-config/preview.tsx', 'src/main.tsx', 'docs/figma-make-setup.md',
  ...sourceFiles(['packages/design-system/ds-canonical/templates/**/*.tsx', 'apps/*/src/**/*.tsx']),
]
for (const rel of R4_FILES) {
  const src = readFileSync(join(ROOT, rel), 'utf-8')
  src.split('\n').forEach((line, i) => {
    if (/<TooltipProvider\b[^>]*\b(skipDelayDuration|delayDuration)=\{\d+\}/.test(line)) fails.push(`R4 ${rel}:${i + 1} — <TooltipProvider> 寫死延遲數字(DS 預設已給 MOTION_DELAY_PLAIN_MS / MOTION_DELAY_SKIP_MS;產品照抄的地方寫 <TooltipProvider> 就好)`)
  })
}

if (fails.length) {
  console.error(`\n❌ Motion hover-delay invariants:${fails.length} violation(s)`)
  for (const f of fails) console.error('  ' + f)
  console.error('\nSSOT:tokens/motion/motion.spec.md「三層 tier 系統」;修法見各行指引。')
  process.exit(1)
}
console.log('✅ Motion hover-delay invariants:R1 無 literal / R2 tier freeze 4 consumer PASS / R3 單一住處(motion.ts,CSS 無鏡像)/ R4 README・Storybook decorator・產品範本不寫死 TooltipProvider 延遲')
