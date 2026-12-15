#!/usr/bin/env node
/**
 * 「指到某個檔的某一句」的唯一定位法(BL-NEW cites;holistic P3 / C5):錨點 = 檔 + 逐字那一句,**恰好出現一次**。
 * 行號只是給人看的提示(hint),閘不比、位移也不紅;`@value-source`(gate-reachability-invariant)、goal-coverage.json 的 means.ref、
 * items.json 的 landed(at + anchor)、sources.ref 都吃這一支,不再各寫一套「檔:行只驗範圍」(位移後指到別句也是綠 = 假綠)。
 *
 * 引用字串三種寫法(後兩種的 :行 是提示,可省):
 *   `<檔> 「<逐字句>」`   `<檔>:<行> 「<逐字句>」`   `<檔>:<行>–<行> 「<逐字句>」`
 * 舊的純 `<檔>:<行>`(沒有句子)= 沒有錨點:`verifyAnchoredRef` 回 noAnchor,`anchorFromLine` 依「現在那一行」補出句子(一次性遷移)。
 * 比對:去掉所有空白後逐字(換行不算,同 gate-reachability 的 @value-source)。
 *
 * 純函式(textOf(檔) → 全文 | null)+ CLI:
 *   node scripts/lib/anchored-ref.mjs --check <json…>        列出 landed / means.ref 的錨點問題與位移提示(唯讀)
 *   node scripts/lib/anchored-ref.mjs --fix <json…>          只把行號提示移到句子真的所在行;找不到 / 多處 → 不改、指名
 *   node scripts/lib/anchored-ref.mjs --selftest
 * 共用檔(items.json / goal-coverage.json)只在合回點由協調者 --fix(work-process「共用檔只交草稿」);包內不直接寫。
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const squashSpace = (s) => String(s ?? '').replace(/\s+/g, '')
const REF_RE = /^([^\s:「]+?)(?::(\d+)(?:[–-](\d+))?)?\s*(?:「([\s\S]*)」)?$/

/** 引用字串 → { path, hint: [首, 尾]|null, quote|null };格式不合 → null */
export function parseAnchoredRef(str) {
  const m = REF_RE.exec(String(str ?? '').trim())
  if (!m) return null
  return { path: m[1], hint: m[2] ? [Number(m[2]), Number(m[3] ?? m[2])] : null, quote: m[4] ?? null }
}
export const formatAnchoredRef = ({ path, hint, quote }) =>
  `${path}${hint ? `:${hint[0]}${hint[1] !== hint[0] ? `–${hint[1]}` : ''}` : ''}${quote == null ? '' : ` 「${quote}」`}`

/** 句子在全文的位置:去空白後逐字比;回 { count, lines:[每一處起始行] }(count 以去空白後的全文算,同 gate-reachability) */
export function locateQuote(text, quote) {
  const q = squashSpace(quote)
  if (!q) return { count: 0, lines: [] }
  const L = String(text).split('\n')
  // 逐行累積去空白字串,找每一處匹配的起始行(跨行的句子也算)
  const flat = []
  L.forEach((line, i) => { for (const ch of line.replace(/\s+/g, '')) flat.push(i + 1); })
  const all = L.map((l) => l.replace(/\s+/g, '')).join('')
  const lines = []
  for (let at = all.indexOf(q); at >= 0; at = all.indexOf(q, at + 1)) lines.push(flat[at])
  return { count: lines.length, lines }
}

/**
 * 驗一條引用。回 { ok, problem, line, movedHint }:
 *   ok = 檔在、句子恰好一次;line = 句子現在的起始行;movedHint = 有寫行號提示而它不在句子那一行(只提示、不算紅)。
 * unique:false 時多處不算紅(舊的「錨點在檔裡」語意,過渡用),line 取第一處。
 */
export function verifyAnchoredRef(ref, textOf, { unique = true } = {}) {
  const p = typeof ref === 'string' ? parseAnchoredRef(ref) : ref
  if (!p) return { ok: false, problem: `引用「${ref}」格式要是 檔 「逐字句」(行號可省)` }
  if (p.quote == null) return { ok: false, noAnchor: true, problem: `${p.path}${p.hint ? `:${p.hint[0]}` : ''} 沒有錨點句子 —— 只有行號,位移後會指到別句;寫成 ${p.path} 「<該句逐字>」` }
  const text = textOf(p.path)
  if (text === null || text === undefined) return { ok: false, problem: `${p.path} 不在 repo 追蹤的檔裡` }
  const { count, lines } = locateQuote(text, p.quote)
  if (count === 0) return { ok: false, problem: `句子不在 ${p.path} 裡了:「${p.quote.slice(0, 60)}」—— 原文改了:照現行原文更新引用` }
  if (count > 1 && unique) return { ok: false, count, lines, problem: `句子在 ${p.path} 出現 ${count} 次(第 ${lines.join('、')} 行),定位不到是哪一句 —— 引長一點` }
  const line = lines[0]
  const movedHint = p.hint && !(p.hint[0] <= line && line <= p.hint[1]) ? line : null
  return { ok: true, count, line, movedHint }
}

/** 只把行號提示移到句子真的所在行(純函式);沒提示 / 沒移動 → 原字串;找不到或多處 → { error } 不改 */
export function fixAnchoredRef(ref, textOf) {
  const p = parseAnchoredRef(ref)
  const v = verifyAnchoredRef(p, textOf)
  if (!v.ok) return { error: v.problem }
  if (!p.hint || v.movedHint === null) return { ref, changed: false }
  const span = p.hint[1] - p.hint[0]
  return { ref: formatAnchoredRef({ ...p, hint: [v.line, v.line + span] }), changed: true }
}

/** 一次性遷移:舊的 `檔:行`(沒句子)→ `檔:行 「那一行現在的字」`;那一行是空行 / 句子不唯一 → { error }(人挑一句更長的) */
export function anchorFromLine(ref, textOf) {
  const p = parseAnchoredRef(ref)
  if (!p || !p.hint) return { error: `「${ref}」不是 檔:行` }
  const text = textOf(p.path)
  if (text == null) return { error: `${p.path} 不在 repo 追蹤的檔裡` }
  const raw = String(text).split('\n')[p.hint[0] - 1]
  const quote = String(raw ?? '').trim()
  if (squashSpace(quote).length < 4) return { error: `${p.path}:${p.hint[0]} 是空行或太短,挑一句有意義的逐字句` }
  const { count } = locateQuote(text, quote)
  if (count !== 1) return { error: `${p.path}:${p.hint[0]} 那一行在檔裡出現 ${count} 次,不唯一 —— 手挑一句更長的` }
  return { ref: formatAnchoredRef({ ...p, quote }), changed: true }
}

const LANDED_RE = /("at":\s*")([^"\n]+?):(\d+)(?:([–-])(\d+))?(",\s*"anchor":\s*")((?:[^"\\\n]|\\.)*)(")/g
const MEANS_RE = /("ref":\s*")([^"\n]+?)(")/g

/**
 * 在 JSON 文字上就地(保留排版)處理兩種引用,回 { text, fixed, problems }:
 *   landed:`"at": "檔:行[–行]", "anchor": "句"` —— 句子(anchor)是錨點,at 的行號是提示;
 *   means:`"ref": "檔 「句」"`(舊的純 檔:行 不動,列進 problems.noAnchor,要先 anchorFromLine 遷移)。
 * unique:false → landed 的 anchor 多處不算紅(舊語意:backlog.mjs 只驗 includes)。
 */
export function processRefsInJsonText(jsonText, textOf, { fix = false, unique = true } = {}) {
  const problems = []
  let fixed = 0
  let out = jsonText.replace(LANDED_RE, (whole, a, path, first, dash, last, mid, anchor, close) => {
    const anchorText = anchor.replace(/\\(.)/g, '$1')
    const ref = { path, hint: [Number(first), Number(last ?? first)], quote: anchorText }
    const v = verifyAnchoredRef(ref, textOf, { unique })
    if (!v.ok) { problems.push(`landed ${path}:${first}「${anchorText.slice(0, 30)}」:${v.problem}`); return whole }
    if (v.movedHint === null) return whole
    problems.push(`landed ${path}:${first}「${anchorText.slice(0, 30)}」:提示行號已位移,句子現在在第 ${v.line} 行(不紅,--fix 會更新)`)
    if (!fix) return whole
    fixed += 1
    const span = Number(last ?? first) - Number(first)
    return `${a}${path}:${v.line}${last ? `${dash}${v.line + span}` : ''}${mid}${anchor}${close}`
  })
  out = out.replace(MEANS_RE, (whole, a, ref, close) => {
    const p = parseAnchoredRef(ref)
    if (!p || !(p.hint || p.quote != null) || !/[./]/.test(p.path)) return whole // 不是檔引用(例 BL-011 source[3] 之類),不管
    if (p.quote == null) { problems.push(`ref ${ref}:沒有錨點句子(noAnchor)—— 先 anchorFromLine 遷移`); return whole }
    const r = fixAnchoredRef(ref, textOf)
    if (r.error) { problems.push(`ref ${ref.slice(0, 60)}:${r.error}`); return whole }
    if (!r.changed) return whole
    problems.push(`ref ${ref.slice(0, 40)}:提示行號已位移(不紅,--fix 會更新)`)
    if (!fix) return whole
    fixed += 1
    return `${a}${r.ref.replace(/"/g, '\\"')}${close}`
  })
  return { text: out, fixed, problems }
}

export function runSelftest() {
  const fails = []
  const expect = (cond, msg) => { if (!cond) fails.push(msg) }
  const files = { 'a/x.md': '# x\n\n規則一:每一句都要有落地處\n另一行\n重複句\n重複句\n', 'a/y.md': 'only' }
  const textOf = (p) => files[p] ?? null
  expect(JSON.stringify(parseAnchoredRef('a/x.md:3 「規則一」')) === JSON.stringify({ path: 'a/x.md', hint: [3, 3], quote: '規則一' }) && parseAnchoredRef('a/x.md 「q」').hint === null && parseAnchoredRef('a/x.md:3–5 「q」').hint[1] === 5 && parseAnchoredRef('a/x.md:3').quote === null, '解析:檔 / 行 / 行範圍 / 句子')
  expect(verifyAnchoredRef('a/x.md 「每一句都要有 落地處」', textOf).ok && verifyAnchoredRef('a/x.md 「每一句都要有 落地處」', textOf).line === 3, '句子在(去空白比)→ 綠,回現在的行')
  const moved = verifyAnchoredRef('a/x.md:1 「規則一:每一句」', textOf)
  expect(moved.ok && moved.movedHint === 3, '行號提示偏了:仍綠(提示不比),回 movedHint = 3')
  expect(!verifyAnchoredRef('a/x.md 「不存在的字」', textOf).ok && /不在/.test(verifyAnchoredRef('a/x.md 「不存在的字」', textOf).problem), '句子被改掉 → 紅並指名')
  expect(/2 次/.test(verifyAnchoredRef('a/x.md 「重複句」', textOf).problem ?? '') && verifyAnchoredRef('a/x.md 「重複句」', textOf, { unique: false }).ok, '多處 → 紅(引長一點);unique:false 過渡語意放行')
  expect(verifyAnchoredRef('a/x.md:3', textOf).noAnchor === true && !verifyAnchoredRef('no/file.md 「q」', textOf).ok, '只有行號 = 沒有錨點;檔不存在 → 紅')
  expect(fixAnchoredRef('a/x.md:1 「規則一」', textOf).ref === 'a/x.md:3 「規則一」' && fixAnchoredRef('a/x.md:3–4 「規則一」', textOf).changed === false && fixAnchoredRef('a/x.md:1–2 「規則一」', textOf).ref === 'a/x.md:3–4 「規則一」', 'fix:提示移到句子所在行(範圍寬度保留);已對準不改')
  expect(fixAnchoredRef('a/x.md:1 「重複句」', textOf).error && fixAnchoredRef('a/x.md:1 「沒有」', textOf).error, 'fix:多處 / 找不到 → 不猜,回 error')
  expect(anchorFromLine('a/x.md:3', textOf).ref === 'a/x.md:3 「規則一:每一句都要有落地處」' && anchorFromLine('a/x.md:5', textOf).error && anchorFromLine('a/x.md:2', textOf).error, '遷移:純 檔:行 → 補上現在那一行的字;空行 / 不唯一 → error')
  const json = '{\n "landed": [{"at": "a/x.md:1", "anchor": "規則一"}],\n "means": [{"ref": "a/x.md 「另一行」"}, {"ref": "a/x.md:4"}]\n}'
  const chk = processRefsInJsonText(json, textOf)
  expect(chk.text === json && chk.fixed === 0 && chk.problems.length === 2, 'check:唯讀;2 件事(landed 位移提示、ref 沒有錨點)')
  const fx = processRefsInJsonText(json, textOf, { fix: true })
  expect(fx.fixed === 1 + 0 && fx.text.includes('"at": "a/x.md:3"') && JSON.parse(fx.text), 'fix:landed 的 at 改成 3,JSON 仍可解析、排版不動')
  return { fails }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) {
  const args = process.argv.slice(2)
  const root = process.cwd()
  if (args.includes('--selftest')) {
    const { fails } = runSelftest()
    if (fails.length) { for (const f of fails) console.error(`  ✗ ${f}`); process.exit(1) }
    console.log('✓ anchored-ref --selftest 全過(解析 / 驗證 / 位移提示 / fix / 遷移 / JSON 就地處理)')
  } else {
    const fix = args.includes('--fix')
    const files = args.filter((a) => !a.startsWith('--'))
    const textOf = (p) => { const f = join(root, p); return existsSync(f) ? readFileSync(f, 'utf8') : null }
    let bad = 0
    for (const f of files) {
      const r = processRefsInJsonText(readFileSync(join(root, f), 'utf8'), textOf, { fix, unique: !args.includes('--lenient') })
      for (const p of r.problems) console.log(`${f}: ${p}`)
      if (fix && r.fixed) writeFileSync(join(root, f), r.text)
      bad += r.problems.filter((p) => !/提示行號已位移/.test(p)).length
      console.log(`${f}:${fix ? `改了 ${r.fixed} 處提示行號;` : ''}${r.problems.length} 件`)
    }
    if (bad) process.exit(1)
  }
}
