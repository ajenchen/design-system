#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/filter-operators.spec.md#9. 換字與英文用字 「**整套逐字照 AG Grid advancedFilter**(缺口最少、同樣是「欄位 / 運算子 / 值」小寫片語),AG Grid 沒有的兩個鍵由 DS 照同一種小寫片語自補、逐個標「AG Grid 沒有,DS 自己的字」:`operatorHasAllOf`「is all of」、`operatorIsRelative`「is within」」
 * @gate-contract
 *   保證: DS 提供的英文字表 `EN_US_LABELS`(packages/design-system/src/lib/i18n/en-us.ts,BL-128,0.1.0-beta.158)是一份**真的能用**的英文語系:
 *         (C) 涵蓋 —— 原始碼裡每一個可換的鍵(scripts/lib/i18n-catalog.mjs 由 t() / resolveI18nLabels / useI18nLabels 機械讀出,與 `I18nLabelCatalog` 同一份)
 *             都在英文字表裡;英文字表沒有原始碼不存在的鍵。
 *         (OP) 篩選運算子 —— user 要求運算子英文整套照「一家」世界級系統、不得拼湊多家、不得自己編(BL-128 source);2026-12-01 user「篩選條件用字照你建議」
 *             = 整套逐字照 AG Grid release-36.3.0 advancedFilter,AG Grid 沒有的兩個鍵由 DS 自補。覆蓋表 lib/i18n/en-us-filter-operators.json 記每個 DS 運算子鍵
 *             → AG Grid 鍵 / 行號 / 原文:原始碼每個 `data-table-filter-panel.operator*` 鍵都在表裡、表沒有多的鍵;英文字表的字 = 表的 text;
 *             沒標例外的 text = 表裡記錄的 AG Grid 原文;標例外(exception)的只准 `EXPECTED_OPERATOR_EXCEPTIONS` 那兩個鍵、而且一定要寫理由。
 *         (V) 取值 —— 把 en-us.ts 用 esbuild 打包後**實際取值**:字串不是空字串、不含中日韓文字;函式依它的參數型別(字表型別印出來的簽名)造樣本呼叫
 *             (string → 'Acme Corp'、number → 3 與 1(複數兩面)、boolean → true / false、字面值聯集 → 每個值、可選參數 → 給與不給,
 *             物件參數逐欄同法),每一次回傳都是非空字串、不含中日韓文字;型別錯(該給函式卻給字串,或反過來)也紅。
 *             週數三個鍵另用 1024 呼叫:是編號,不加千分位逗號(V-id)。
 *         (R) 端對端 —— 用 lib/ds-source-harness.mjs 把 DS **原始碼**打包(node CJS,同 i18n-labels-override-invariant 量法)、react-dom/server 渲染一批元件
 *             (Pagination 完整形態、可移除的 Tag、Carousel、Coachmark、AgentDecisionCard、FileUpload、DataTable 英文小表、Calendar 月檢視 + `locale="en-US"`、
 *             BulkActionBar、Steps),測試資料全英文、包在 `<I18nProvider labels={EN_US_LABELS}>` 裡 → 畫面上的字與 aria-* / title / placeholder / alt
 *             都沒有中日韓文字(= DS 預設中文全部被英文字表蓋掉,沒有漏網的寫死字)。對照組:同一批不包 provider → 每個場景都看得到中文
 *            (證明儀器看得到 DS 預設字;某個場景不包也沒中文 = 那個場景沒在量 → 儀器失效)。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 造單一根因突變,每個**新增的紅**(突變後的細節 − 基準的細節)必須剛好落在它負責的列:
 *       英文字表某個值改成中文(V-string)、刪一個鍵(C-cover)、多一個原始碼沒有的鍵(C-extra)、運算子英文改一個字 / 覆蓋表多一個沒列的例外 /
 *       覆蓋表的字跟記錄的 AG Grid 原文不符(OP-AG)、
 *       複數那一面(n === 1)回中文(V-fn)、可選參數不給時回中文(V-fn)、元件原始碼把一個字寫死回中文(R-en,不經 t())
 *       —— 少一列沒紅 = 量具沒在量它宣稱的東西。比「新增的紅」而不比整列,是因為基準可能因別處還沒改完而有紅(判定那一趟負責它,meta-test 兩面都跑)。
 *   綠: 現行原始碼每列都量到且符合。en-us.ts 不存在 / 打包不起來 / 探針執行失敗 / 場景渲染出空字串 / 突變錨點對不到 = 儀器失效(INSTRUMENT-FAIL,exit 2),
 *       不讀成通過。不需要瀏覽器、不需要 storybook 建置。
 *   註: 型別層(少鍵 / 多鍵 / 型別錯)另由 en-us.ts 的 `satisfies I18nLabelCatalog` 在 build:lib 擋;這支量的是型別看不到的東西(值是不是中文、
 *       空字串、複數另一面、元件裡還有沒有不經字表的字)。
 *
 * 用法:
 *   node scripts/gates/browser/i18n-en-us-labels-invariant.mjs              判定(現行原始碼)
 *   node scripts/gates/browser/i18n-en-us-labels-invariant.mjs --root=<dir> 改量另一棵原始碼
 *   node scripts/gates/browser/i18n-en-us-labels-invariant.mjs --selftest   對照組(單一根因突變;基準 = 一趟完整判定)
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { build } from 'esbuild'
import { CJK_RE, catalogTable, collectCatalog, loadProgram } from '../../lib/i18n-catalog.mjs'
import { InstrumentError, REPO_ROOT, bundleDsHarness, dsSourceDir, mutantFor, replaceOnce, resolveSourceRoot } from '../../lib/ds-source-harness.mjs'
import { INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'
import { SELFTEST_STALE_MARKER } from '../../lib/selftest-stale-marker.mjs'

const SOURCE_ROOT = resolveSourceRoot()
const EN_US = 'lib/i18n/en-us.ts'
const OP_TABLE = 'lib/i18n/en-us-filter-operators.json'
const OP_COMPONENT_KEY = 'data-table-filter-panel'
/** AG Grid 沒有、DS 自補的運算子鍵(user 2026-12-01 接受「AG Grid + 這幾處 DS 自補」,BL-128);多一個沒列的例外 = 紅 */
export const EXPECTED_OPERATOR_EXCEPTIONS = ['operatorHasAllOf', 'operatorIsRelative']

// ── (C) / (V):英文字表本身 ───────────────────────────────────────────────────────

/** 把 en-us.ts 打包成 ESM 後 import(可帶突變)→ { labels } */
async function loadEnUs(root, mutate) {
  const file = path.resolve(dsSourceDir(root), EN_US)
  if (!existsSync(file)) throw new InstrumentError(`${EN_US} 不存在`)
  const src = readFileSync(file, 'utf8')
  const contents = mutate ? mutate(file, src) : src
  let result
  try {
    result = await build({ stdin: { contents, loader: 'ts', resolveDir: path.dirname(file), sourcefile: 'en-us.ts' }, bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' })
  } catch (error) { throw new InstrumentError(`${EN_US} 打包不起來:${error?.errors?.[0]?.text ?? String(error).split('\n')[0]}`) }
  const mod = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`)
  if (!mod.EN_US_LABELS || typeof mod.EN_US_LABELS !== 'object') throw new InstrumentError(`${EN_US} 沒有出口 EN_US_LABELS`)
  return { labels: mod.EN_US_LABELS }
}

/** 運算子覆蓋表(可帶突變,同 en-us.ts 的突變簽名) */
function loadOpTable(root, mutate) {
  const file = path.resolve(dsSourceDir(root), OP_TABLE)
  if (!existsSync(file)) throw new InstrumentError(`${OP_TABLE} 不存在`)
  const src = readFileSync(file, 'utf8')
  try { return JSON.parse(mutate ? mutate(file, src) : src) } catch (e) { throw new InstrumentError(`${OP_TABLE} 讀不出 JSON:${e.message}`) }
}

/** filter-operators.ts 的 FILTER_OPERATOR_DEFAULT_LABELS 物件裡的鍵(讀原始碼文字:從物件開頭讀到第一個在行首的 `}`) */
function operatorDefaultKeys(root) {
  const file = path.resolve(dsSourceDir(root), 'components/DataTable/filter-operators.ts')
  if (!existsSync(file)) throw new InstrumentError('components/DataTable/filter-operators.ts 不存在')
  const lines = readFileSync(file, 'utf8').split('\n')
  const start = lines.findIndex((l) => /FILTER_OPERATOR_DEFAULT_LABELS[^=]*=\s*\{/.test(l))
  if (start < 0) throw new InstrumentError('filter-operators.ts 找不到 FILTER_OPERATOR_DEFAULT_LABELS = {')
  const keys = []
  for (let i = start + 1; i < lines.length && !/^\}/.test(lines[i]); i++) { const m = /^\s+(\w+):/.exec(lines[i]); if (m) keys.push(m[1]) }
  if (!keys.length) throw new InstrumentError('FILTER_OPERATOR_DEFAULT_LABELS 讀出 0 個鍵 —— 量具沒在看')
  return keys
}

/** (OP) 運算子字 = 覆蓋表 = 記錄的 AG Grid 原文;例外只准 EXPECTED_OPERATOR_EXCEPTIONS */
function checkOperators(table, labels, opTable, opDefaultKeys) {
  const red = []
  // 運算子鍵 = filter-operators.ts `FILTER_OPERATOR_DEFAULT_LABELS` 的鍵(同一個 componentKey 底下還有 operatorAriaLabel / operatorPlaceholder 這類面板字,不能只看前綴),
  // 且必須是原始碼字表真的讀得到的鍵
  const catalogKeys = new Set((table.find((c) => c.componentKey === OP_COMPONENT_KEY)?.keys ?? []).map((k) => k.key))
  const srcOps = opDefaultKeys.filter((k) => catalogKeys.has(k))
  if (srcOps.length !== opDefaultKeys.length) red.push(`FILTER_OPERATOR_DEFAULT_LABELS 的鍵 ${opDefaultKeys.filter((k) => !catalogKeys.has(k)).join(' / ')} 不在 ${OP_COMPONENT_KEY} 字表`)
  if (!srcOps.length) throw new InstrumentError(`原始碼讀不到 ${OP_COMPONENT_KEY}.operator* —— 量具沒在看`)
  const rows = Array.isArray(opTable?.operators) ? opTable.operators : []
  if (!rows.length) throw new InstrumentError(`${OP_TABLE} 沒有 operators`)
  const byKey = new Map(rows.map((r) => [r.key, r]))
  for (const k of srcOps) if (!byKey.has(k)) red.push(`${k} 不在覆蓋表`)
  for (const r of rows) {
    if (!srcOps.includes(r.key)) red.push(`覆蓋表的 ${r.key} 原始碼沒有這個鍵`)
    const en = labels[OP_COMPONENT_KEY]?.[r.key]
    if (en !== r.text) red.push(`${r.key}:英文字表 ${JSON.stringify(en)} ≠ 覆蓋表 ${JSON.stringify(r.text)}`)
    if (r.exception) {
      if (!EXPECTED_OPERATOR_EXCEPTIONS.includes(r.key)) red.push(`${r.key} 標成例外(AG Grid 沒有、DS 自補),但不在核可的 ${EXPECTED_OPERATOR_EXCEPTIONS.join(' / ')} 裡 —— 新增例外要 user 同意`)
      if (typeof r.exception !== 'string' || !r.exception.includes('AG Grid 沒有')) red.push(`${r.key} 的例外沒寫「AG Grid 沒有,DS 自己的字」的理由`)
    } else {
      if (EXPECTED_OPERATOR_EXCEPTIONS.includes(r.key)) red.push(`${r.key} 應標例外(AG Grid 沒有)卻沒標`)
      if (!r.agGrid || typeof r.agGrid.text !== 'string') red.push(`${r.key} 沒標例外,卻沒有記錄 AG Grid 原文`)
      else if (r.text !== r.agGrid.text) red.push(`${r.key}:覆蓋表的字 ${JSON.stringify(r.text)} ≠ 記錄的 AG Grid 原文 ${r.agGrid.key} ${JSON.stringify(r.agGrid.text)}(第 ${r.agGrid.line} 行)`)
    }
  }
  for (const k of EXPECTED_OPERATOR_EXCEPTIONS) if (!byKey.get(k)?.exception) red.push(`核可的例外 ${k} 不在覆蓋表的例外裡`)
  return { red: red.length ? { 'OP-AG': red } : {}, operators: rows.length }
}

/** 原始碼的全部可換鍵:[{ componentKey, keys: [{ key, type }] }] */
function sourceCatalog(root) {
  const dsRoot = path.resolve(root, 'packages/design-system')
  const cat = collectCatalog(loadProgram({ dsRoot }), { dsRoot })
  if (cat.errors.length) throw new InstrumentError(`字表讀不出來(先修 i18n-label-catalog):${cat.errors[0]}`)
  const table = catalogTable(cat.entries)
  if (!table.length) throw new InstrumentError('原始碼讀出 0 個鍵 —— 量具沒在看')
  return table
}

// 字表型別印出來的簽名(scripts/lib/i18n-catalog.mjs printType)的極小剖析器:
//   型別 := 陣列 (' | ' 陣列)*;陣列 := (原子 | '(' 型別 ')') '[]'*;原子 := string | number | boolean | undefined | null | true | false | '字面值' | 數字 | { 名?: 型別; … } | (參數) => string
function parseSignature(text) {
  let i = 0
  const peek = (s) => text.startsWith(s, i)
  const eat = (s) => { if (!peek(s)) throw new InstrumentError(`簽名剖析失敗(位置 ${i} 應為「${s}」):${text}`); i += s.length }
  const ws = () => { while (text[i] === ' ') i++ }
  const ident = () => { const m = /^[A-Za-z_$][\w$]*/.exec(text.slice(i)); if (!m) throw new InstrumentError(`簽名剖析失敗(位置 ${i} 應為名稱):${text}`); i += m[0].length; return m[0] }
  const params = () => {
    eat('('); ws()
    const out = []
    while (!peek(')')) {
      const name = ident(); const optional = peek('?'); if (optional) i++
      eat(': '); out.push({ name, optional, type: union() }); ws()
      if (peek(', ')) i += 2
    }
    eat(')')
    return out
  }
  const atom = () => {
    if (peek('(')) { const ps = params(); eat(' => '); atom(); return { kind: 'fn', params: ps } }
    if (peek('{ ')) {
      eat('{ '); const props = []
      while (!peek('}')) { const name = ident(); const optional = peek('?'); if (optional) i++; eat(': '); props.push({ name, optional, type: union() }); if (peek('; ')) i += 2; else ws() }
      eat('}'); return { kind: 'object', props }
    }
    if (peek("'")) { let j = i + 1; let s = ''; while (text[j] !== "'") { if (text[j] === '\\') j++; s += text[j]; j++ } i = j + 1; return { kind: 'lit', value: s } }
    const num = /^-?\d+(\.\d+)?/.exec(text.slice(i)); if (num) { i += num[0].length; return { kind: 'lit', value: Number(num[0]) } }
    const word = ident()
    if (['string', 'number', 'boolean', 'undefined', 'null'].includes(word)) return { kind: word }
    if (word === 'true' || word === 'false') return { kind: 'lit', value: word === 'true' }
    throw new InstrumentError(`簽名剖析失敗(不認得「${word}」):${text}`)
  }
  // 括號開頭有兩種:函式 `(a: …) => …`、括起來的聯集 `('a' | 'b')[]`;看括號後面是不是「名稱:」或空參數
  const arrayOf = () => {
    let t
    if (peek('(') && !/^\((?:\)|[A-Za-z_$][\w$]*\??: )/.test(text.slice(i))) { eat('('); t = union(); eat(')') } else t = atom()
    while (peek('[]')) { i += 2; t = { kind: 'array', element: t } }
    return t
  }
  const union = () => { const parts = [arrayOf()]; while (peek(' | ')) { i += 3; parts.push(arrayOf()) } return parts.length === 1 ? parts[0] : { kind: 'union', parts } }
  const t = atom()
  if (t.kind !== 'fn') throw new InstrumentError(`不是函式簽名:${text}`)
  return t.params
}

/** 一個型別的樣本值(第一個 = 基準);number 給 3 與 1,讓複數兩面都被呼叫 */
function samples(type) {
  switch (type.kind) {
    case 'string': return ['Acme Corp']
    case 'number': return [3, 1]
    case 'boolean': return [true, false]
    case 'undefined': return [undefined]
    case 'null': return [null]
    case 'lit': return [type.value]
    case 'union': return [...new Set(type.parts.flatMap(samples))]
    case 'array': { const v = samples(type.element); return [[v[0]], [v[0], v.at(-1)]] }
    case 'object': {
      const base = Object.fromEntries(type.props.map((p) => [p.name, samples(p.type)[0]]))
      const out = [base]
      for (const p of type.props) {
        for (const v of samples(p.type).slice(1)) out.push({ ...base, [p.name]: v })
        if (p.optional) { const { [p.name]: _omit, ...rest } = base; void _omit; out.push(rest) }
      }
      return out
    }
    default: throw new InstrumentError(`參數型別 ${type.kind} 造不出樣本`)
  }
}

/** 呼叫組合:基準一組 + 每個參數逐一換成其他樣本(可選參數另加「不給」) */
function argSets(params) {
  const base = params.map((p) => samples(p.type)[0])
  const sets = [base]
  params.forEach((p, idx) => {
    for (const v of samples(p.type).slice(1)) sets.push(base.map((b, k) => (k === idx ? v : b)))
    if (p.optional) sets.push(idx === params.length - 1 ? base.slice(0, idx) : base.map((b, k) => (k === idx ? undefined : b)))
  })
  return sets
}

/** 週數是編號不是數量,四位數不加千分位(lib/i18n/README.md「帶參數的句子 = 函式」) */
const WEEK_NUMBER_KEYS = [['calendar', 'weekNumber'], ['calendar', 'goToWeek'], ['date-grid', 'weekNumber']]

/** (C) 與 (V):回傳 { red: { 列: [細節] }, counts } */
function checkLabels(table, { labels }) {
  const red = {}
  const add = (row, msg) => (red[row] ??= []).push(msg)
  const srcKeys = new Map(table.map(({ componentKey, keys }) => [componentKey, new Map(keys.map((k) => [k.key, k.type]))]))
  let strings = 0, fns = 0, calls = 0
  for (const [ck, keys] of srcKeys) {
    for (const [key, type] of keys) {
      const group = labels[ck]
      if (!group || !Object.hasOwn(group, key)) { add('C-cover', `${ck}.${key}(${type})沒有英文`); continue }
      const v = group[key]
      if (type === 'string') {
        strings++
        if (typeof v !== 'string') { add('V-string', `${ck}.${key} 要字串,給的是 ${typeof v}`); continue }
        if (!v.trim()) add('V-string', `${ck}.${key} 是空字串`)
        else if (CJK_RE.test(v)) add('V-string', `${ck}.${key} 含中文:${JSON.stringify(v)}`)
        continue
      }
      fns++
      if (typeof v !== 'function') { add('V-fn', `${ck}.${key} 要函式 ${type},給的是 ${typeof v}`); continue }
      for (const args of argSets(parseSignature(type))) {
        calls++
        let out
        try { out = v(...args) } catch (e) { add('V-fn', `${ck}.${key}(${args.map((a) => JSON.stringify(a)).join(', ')}) 丟例外:${e?.message ?? e}`); continue }
        if (typeof out !== 'string' || !out.trim()) add('V-fn', `${ck}.${key}(${args.map((a) => JSON.stringify(a)).join(', ')}) 回 ${JSON.stringify(out)}(要非空字串)`)
        else if (CJK_RE.test(out)) add('V-fn', `${ck}.${key}(${args.map((a) => JSON.stringify(a)).join(', ')}) 含中文:${JSON.stringify(out)}`)
      }
    }
  }
  for (const [ck, key] of WEEK_NUMBER_KEYS) {
    const out = labels[ck]?.[key]?.(1024)
    if (typeof out !== 'string' || !/\b1024\b/u.test(out)) add('V-id', `${ck}.${key}(1024) 回 ${JSON.stringify(out)}(要寫 1024,不加逗號)`)
  }
  for (const [ck, group] of Object.entries(labels)) {
    for (const key of Object.keys(group ?? {})) if (!srcKeys.get(ck)?.has(key)) add('C-extra', `${ck}.${key} 原始碼沒有這個鍵(多寫的或鍵改名了)`)
  }
  return { red, counts: { componentKeys: srcKeys.size, strings, fns, calls } }
}

// ── (R):端對端渲染 ─────────────────────────────────────────────────────────────

const Q_STEPS = [
  { id: 'scope', label: 'Which projects should we sync?', optional: true, options: [
    { value: 'mine', label: 'Only mine', description: 'Sync the 12 items you own' },
    { value: 'team', label: 'The whole team', description: 'Sync all 48 team items' },
  ] },
  { id: 'notify', label: 'Who should we notify afterwards?', multiSelect: true, options: [
    { value: 'owner', label: 'Owners', description: 'The owner of each item' },
    { value: 'watcher', label: 'Watchers', description: 'Teammates watching the item' },
  ] },
]

/** 每個場景:(wrap) => 元素;wrap = 包不包英文字表 */
const PROBE = `
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { EN_US_LABELS } from '@/design-system/lib/i18n/en-us'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Pagination } from '@/design-system/components/Pagination/pagination'
import { Tag } from '@/design-system/components/Tag/tag'
import { Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext, CarouselDots } from '@/design-system/components/Carousel/carousel'
import { Coachmark } from '@/design-system/components/Coachmark/coachmark'
import { AgentDecisionCard } from '@/design-system/components/AgentPanel/agent-panel'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { BulkActionBar } from '@/design-system/components/BulkActionBar/bulk-action-bar'
import { Button } from '@/design-system/components/Button/button'
import { Steps, StepItem, StepLabel } from '@/design-system/components/Steps/steps'

const noop = () => {}
const Q_STEPS = ${JSON.stringify(Q_STEPS)}
const COLS = [{ accessorKey: 'name', header: 'Customer' }, { accessorKey: 'owner', header: 'Owner' }]
const ROWS = Array.from({ length: 30 }, (_, i) => ({ id: 'r' + (i + 1), name: 'Acme Corp ' + (i + 1), owner: i % 2 ? 'Alice Chen' : 'Bob Lin' }))
const FILES = [
  { id: 'f1', name: 'Q3-report.pdf', size: 248000, status: 'completed' },
  { id: 'f2', name: 'roadmap.png', size: 512000, status: 'uploading', progress: 40 },
]
const EVENTS = [
  { id: 'e1', title: 'Design review', start: '2026-07-15T10:00', end: '2026-07-15T11:00' },
  { id: 'e2', title: 'Offsite', start: '2026-07-20', end: '2026-07-23' },
]
const SCENES = {
  pagination: <Pagination total={128} pageSize={20} showTotal pageSizeOptions={[10, 20, 50]} />,
  tag: <Tag onRemove={noop}>Design</Tag>,
  carousel: (
    <Carousel>
      <CarouselContent>
        <CarouselItem>Spring collection</CarouselItem>
        <CarouselItem>Summer collection</CarouselItem>
        <CarouselItem>Fall collection</CarouselItem>
      </CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
      <CarouselDots />
    </Carousel>
  ),
  coachmark: <Coachmark defaultOpen kind="tips" title="Filter by owner" description="Pick an owner to see only their tasks." step={{ current: 1, total: 3 }} onSkip={noop} onNext={noop} />,
  decision: <AgentDecisionCard questions={Q_STEPS} onSubmit={noop} onCancel={noop} />,
  fileUpload: <FileUpload multiple files={FILES} onRemove={noop} onUpload={noop} />,
  dataTable: <DataTable columns={COLS} data={ROWS} pagination={{ pageSize: 10, showTotal: true, pageSizeOptions: [10, 20] }} getRowId={(r) => r.id} />,
  calendar: <Calendar locale="en-US" events={EVENTS} defaultReferenceDate={new Date(2026, 6, 15)} today={new Date(2026, 6, 15)} />,
  bulkActionBar: <BulkActionBar selection={['r1', 'r2', 'r3']} onClearSelection={noop} actions={<Button variant="tertiary" size="md">Archive</Button>} />,
  steps: (
    <Steps aria-label="Checkout progress" value="shipping" completedValues={['cart']}>
      <StepItem value="cart"><StepLabel>Cart</StepLabel></StepItem>
      <StepItem value="shipping"><StepLabel>Shipping</StepLabel></StepItem>
      <StepItem value="payment"><StepLabel>Payment</StepLabel></StepItem>
    </Steps>
  ),
}
const out = {}
for (const [name, el] of Object.entries(SCENES)) {
  for (const [mode, node] of [['en', <I18nProvider labels={EN_US_LABELS}>{el}</I18nProvider>], ['control', el]]) {
    try { out[name + ':' + mode] = renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>) } catch (e) { out[name + ':' + mode] = 'RENDER-THREW ' + String(e?.message ?? e) }
  }
}
process.stdout.write(JSON.stringify(out))
`

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
/** 讀得到 / 看得到的面:畫面上的字 + aria-* / title / placeholder / alt / value 屬性值 */
function surfaces(html) {
  const text = decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
  const attrs = [...html.matchAll(/\s(aria-[\w-]+|title|placeholder|alt|value)="([^"]*)"/g)].map((m) => ({ name: m[1], value: decode(m[2]) }))
  return { text, attrs }
}
/** 一個場景輸出裡的中文(最多列 3 處) */
function cjkHits(html) {
  const { text, attrs } = surfaces(html)
  const hits = []
  for (const m of text.matchAll(/\S*[　-〿㐀-䶿一-鿿＀-￯]\S*/g)) hits.push(`字「${m[0]}」`)
  for (const a of attrs) if (CJK_RE.test(a.value)) hits.push(`${a.name}="${a.value}"`)
  return hits
}

/**
 * 量測墊片(不是突變;判定與每個突變都套):Radix 的 Portal 在伺服器端渲染時不輸出任何東西(掛上之後才建 portal),
 * Coachmark 的卡片(PopoverSurface)因此量不到。打包時把 popover.tsx 的 `PopoverPrimitive.Portal` 換成原地渲染的元件 ——
 * 只改「卡片掛在哪裡」,不改卡片裡的字與屬性。命中 0 處 = popover.tsx 改了寫法,墊片沒套上(儀器失效)。
 * DS 的浮層另外「打開的那一輪先不畫」(lib/overlay-portal.tsx Layer,BL-911),等 layout effect 才畫;伺服器端渲染只跑一輪、不跑 effect,
 * 永遠畫不出來 → 換成第一輪就畫。找不到那一行 = Layer 改了寫法(儀器失效)。
 */
const POPOVER = `${path.sep}components${path.sep}Popover${path.sep}popover.tsx`
const OVERLAY_PORTAL = `${path.sep}lib${path.sep}overlay-portal.tsx`
const NEXT_PASS_WAIT = 'const [ready, setReady] = React.useState(false)'
function portalShim(p, src) {
  if (p.endsWith(OVERLAY_PORTAL)) {
    if (src.split(NEXT_PASS_WAIT).length !== 2) throw new InstrumentError(`${SELFTEST_STALE_MARKER} overlay-portal.tsx 找不到 Layer 的等待狀態 —— 量測墊片沒套上,Coachmark 量不到`)
    return src.replace(NEXT_PASS_WAIT, NEXT_PASS_WAIT.replace('false', 'true'))
  }
  if (!p.endsWith(POPOVER)) return src
  if (!/PopoverPrimitive\.Portal\b/.test(src)) throw new InstrumentError(`${SELFTEST_STALE_MARKER} popover.tsx 找不到 PopoverPrimitive.Portal —— 量測墊片沒套上,Coachmark 量不到`)
  return `${src.replace(/PopoverPrimitive\.Portal\b/g, 'InlinePortalForSsr')}\nfunction InlinePortalForSsr({ children }: { children?: React.ReactNode }) { return <>{children}</> }\n`
}

async function render(root, mutate) {
  const withShim = (p, src) => { const shimmed = portalShim(p, src); return mutate ? mutate(p, shimmed) : shimmed }
  const code = await bundleDsHarness({ root, harness: PROBE, harnessName: 'i18n-en-us-labels-probe.tsx', mutate: withShim, platform: 'node', format: 'cjs' })
  const dir = mkdtempSync(path.join(tmpdir(), 'i18n-en-us-labels-'))
  if (!dir || !existsSync(dir)) throw new InstrumentError('mkdtemp 失敗(回空)')
  let run
  try {
    const file = path.join(dir, 'probe.cjs')
    writeFileSync(file, code)
    run = spawnSync(process.execPath, [file], { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, NODE_PATH: path.join(REPO_ROOT, 'node_modules') } })
  } finally { rmSync(dir, { recursive: true, force: true }) }
  if (run.status !== 0) throw new InstrumentError(`探針執行失敗:${String(run.stderr).split('\n').find((l) => l.trim()) ?? '(沒有輸出)'}`)
  let out
  try { out = JSON.parse(run.stdout.trim()) } catch { throw new InstrumentError('探針沒有輸出 JSON') }
  for (const [name, html] of Object.entries(out)) {
    if (html.startsWith('RENDER-THREW')) throw new InstrumentError(`場景 ${name} 渲染丟例外:${html.slice(13, 200)}`)
    if (!surfaces(html).text) throw new InstrumentError(`場景 ${name} 渲染出空字串 —— 量具沒在看`)
  }
  return out
}

function checkRender(out) {
  const red = {}
  const scenes = [...new Set(Object.keys(out).map((k) => k.split(':')[0]))]
  for (const s of scenes) {
    // 對照組:不包字表時看得到 DS 預設中文 —— 看不到 = 這個場景沒在量(儀器失效,不是通過)
    if (!cjkHits(out[`${s}:control`]).length) throw new InstrumentError(`場景 ${s} 不包英文字表也沒有中文 —— 對照組看不到 DS 預設字,這個場景沒在量`)
    const hits = cjkHits(out[`${s}:en`])
    if (hits.length) (red['R-en'] ??= []).push(`${s}:${hits.slice(0, 4).join('、')}${hits.length > 4 ? ` …共 ${hits.length} 處` : ''}`)
  }
  return { red, scenes: scenes.length }
}

// ── 判定 ─────────────────────────────────────────────────────────────────────

const ROWS = {
  'C-cover': '原始碼每個可換的鍵都在英文字表裡',
  'C-extra': '英文字表沒有原始碼不存在的鍵',
  'OP-AG': `篩選運算子英文 = 覆蓋表(${OP_TABLE})= 記錄的 AG Grid release-36.3.0 原文;AG Grid 沒有、DS 自補的只准 ${EXPECTED_OPERATOR_EXCEPTIONS.join(' / ')}`,
  'V-string': '字串鍵:非空、不含中文、型別對(字串)',
  'V-id': '週數的鍵:四位數照寫 1024,不加千分位逗號(編號不是數量)',
  'V-fn': '函式鍵:依參數型別造樣本呼叫(複數兩面、可選參數給與不給)→ 非空字串、不含中文、型別對(函式)',
  'R-en': '包 <I18nProvider labels={EN_US_LABELS}> 渲染一批元件(英文資料)→ 畫面字與 aria-* / title / placeholder / alt 沒有中文(對照組不包 → 每個場景都有中文)',
}

async function runOnce(root, { table = sourceCatalog(root), mutate } = {}) {
  const en = await loadEnUs(root, mutate)
  const c = checkLabels(table, en)
  const op = checkOperators(table, en.labels, loadOpTable(root, mutate), operatorDefaultKeys(root))
  const r = checkRender(await render(root, mutate))
  return { red: { ...c.red, ...op.red, ...r.red }, counts: { ...c.counts, operators: op.operators, scenes: r.scenes } }
}

function report(red) {
  let ok = true
  for (const [id, label] of Object.entries(ROWS)) {
    const d = red[id]
    console.log(`${d ? '✗' : '✓'} ${id.padEnd(9)} ${label}`)
    if (d) { ok = false; for (const x of d.slice(0, 15)) console.log(`      ${x}`); if (d.length > 15) console.log(`      …另 ${d.length - 15} 筆`) }
  }
  return ok
}

// ── selftest:單一根因突變,每個剛好紅它負責的列 ──────────────────────────────────
const EN_FILE = (root) => path.resolve(dsSourceDir(root), EN_US)
const enMut = (apply) => (root) => { const target = EN_FILE(root); return (p, src) => (p === target ? apply(src) : src) }
const OP_FILE = (root) => path.resolve(dsSourceDir(root), OP_TABLE)
const opMut = (apply) => (root) => { const target = OP_FILE(root); return (p, src) => (p === target ? apply(src) : src) }
const MUTANTS = [
  { name: '英文字表的字串值改成中文', mustRed: ['V-string'], make: enMut((s) => replaceOnce(s, /profile: 'Profile',/, "profile: '個人資料',")) },
  { name: '刪一個鍵', mustRed: ['C-cover'], make: enMut((s) => replaceOnce(s, /\n {4}signOut: 'Sign out',/, '')) },
  { name: '多一個原始碼沒有的鍵', mustRed: ['C-extra'], make: enMut((s) => replaceOnce(s, /triggerAriaLabel: 'Account and settings',/, "triggerAriaLabel: 'Account and settings',\n    accountSwitcher: 'Switch account',")) },
  { name: '運算子英文改一個字(不再是 AG Grid 原文)', mustRed: ['OP-AG'], make: enMut((s) => replaceOnce(s, /operatorStartsWith: 'begins with',/, "operatorStartsWith: 'starts with',")) },
  { name: '覆蓋表多一個沒核可的例外', mustRed: ['OP-AG'], make: opMut((s) => replaceOnce(s, /"text": "contains", "exception": null/, '"text": "contains", "exception": "AG Grid 沒有,DS 自己的字"')) },
  { name: '覆蓋表的字跟記錄的 AG Grid 原文不符', mustRed: ['OP-AG'], make: opMut((s) => replaceOnce(s, /"text": "is between", "exception": null/, '"text": "is in range", "exception": null')) },
  { name: '週數多了千分位逗號', mustRed: ['V-id'], make: enMut((s) => replaceOnce(s, /goToWeek: \(week\) => `Week \$\{String\(week\)\}/, 'goToWeek: (week) => `Week ${n(week)}')) },
  { name: '複數那一面(n === 1)回中文', mustRed: ['V-fn'], make: enMut((s) => replaceOnce(s, /count === 1 \? 'tab' : 'tabs'/, "count === 1 ? '個' : 'tabs'")) },
  { name: '可選參數不給時回中文', mustRed: ['V-fn'], make: enMut((s) => replaceOnce(s, /\(name \? `Remove \$\{name\}` : 'Remove'\)/, "(name ? `Remove ${name}` : '移除')")) },
  {
    name: '元件原始碼把一個字寫死回中文(不經 t())', mustRed: ['R-en'],
    make: (root) => mutantFor(root, 'components/Carousel/carousel.tsx', (s) => replaceOnce(s, /t\('carousel', 'next', '下一張'\)/, "'下一張'")),
  },
]

// 判準 = 突變**新增**的紅(突變後的細節 − 基準的細節)剛好落在它負責的列:基準若因別處還沒改完而有紅(例:別的元件還有寫死的字),
// 突變照樣要在自己的列多出一筆新的紅,量具才算看得到它;基準有沒有紅另由判定(不帶 --selftest)負責,meta-test 兩面都跑。
const newReds = (base, mutant) => {
  const out = {}
  for (const [row, details] of Object.entries(mutant)) {
    const fresh = details.filter((d) => !(base[row] ?? []).includes(d))
    if (fresh.length) out[row] = fresh
  }
  return out
}

async function selftest() {
  // 突變只在打包或讀取英文字表與運算子時套用，原始碼的鍵與型別在這趟自測內相同。
  // 只共用這份唯讀字表。每個案例仍重打包與渲染，下次執行重新讀取原始碼。
  const table = sourceCatalog(SOURCE_ROOT)
  const base = await runOnce(SOURCE_ROOT, { table })
  const baseRed = Object.keys(base.red)
  if (baseRed.length) console.log(`(基準有紅:${baseRed.join(' / ')} —— 判定那一趟會紅;以下只看每個突變新增的紅)\n`)
  let ok = true
  const covered = new Set()
  for (const m of MUTANTS) {
    const mutate = m.make(SOURCE_ROOT)
    const { red } = await runOnce(SOURCE_ROOT, { table, mutate })
    mutate.assertApplied?.()
    const fresh = newReds(base.red, red)
    const got = Object.keys(fresh).sort()
    const exact = got.length === m.mustRed.length && m.mustRed.every((r) => got.includes(r))
    got.forEach((r) => covered.add(r))
    console.log(`${exact ? '✅' : '❌'} 突變 ${m.name}:新增的紅在 ${got.join(' / ') || '(沒有)'}${exact ? '' : `(應剛好在 ${m.mustRed.join(' / ')})`}`)
    if (!exact) for (const [row, d] of Object.entries(fresh)) console.log(`      ${row}:${d[0]}`)
    ok &&= exact
  }
  const uncovered = Object.keys(ROWS).filter((r) => !covered.has(r))
  if (uncovered.length) { console.log(`❌ 沒有被任何突變弄紅過的列:${uncovered.join(' / ')}`); ok = false }
  console.log(ok ? `\n✓ selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的列(${Object.keys(ROWS).length} 列全被覆蓋)—— 量具會紅` : '\n✗ selftest 失敗')
  process.exit(ok ? 0 : 1)
}

async function main() {
  const { red, counts } = await runOnce(SOURCE_ROOT)
  const ok = report(red)
  console.log(`\n量到:${counts.componentKeys} 個 componentKey、字串鍵 ${counts.strings} 個、函式鍵 ${counts.fns} 個(呼叫 ${counts.calls} 次)、運算子覆蓋表 ${counts.operators} 列、渲染場景 ${counts.scenes} 個(各兩份:包英文字表 / 不包)`)
  console.log(ok ? '✓ i18n-en-us-labels:英文字表涵蓋全部鍵、值都是英文、元件包上它之後畫面與讀屏名稱沒有中文' : '✗ i18n-en-us-labels:有列不符')
  process.exit(ok ? 0 : 1)
}

try {
  if (process.argv.includes('--selftest')) await selftest()
  else await main()
} catch (error) {
  if (error instanceof InstrumentError) { console.log(`${INSTRUMENT_FAIL_MARKER} i18n-en-us-labels:${error.message}`); process.exit(2) }
  throw error
}
