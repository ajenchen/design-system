#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/references/naming-conventions.md#檔案 / 資料夾 「| 元件資料夾 | PascalCase | `Button/`、`DatePicker/`、`NumberInput/` |」 sha:c743653cf739
 * @implements packages/design-system/ds-canonical/references/naming-conventions.md#檔案 / 資料夾 「| 元件檔案 | kebab-case | `button.tsx`、`date-picker.tsx`、`number-input.tsx` |」 sha:c743653cf739
 * @implements packages/design-system/ds-canonical/references/naming-conventions.md#檔案 / 資料夾 「| Demo / non-export helper 檔 | `_` prefix + kebab-case」 sha:c743653cf739
 * @implements packages/design-system/ds-canonical/references/naming-conventions.md#禁止事項 「會發到產品的檔(npm 套件出貨的檔與 `template/ds-product-template`)裡,名字以小寫 t 開頭、緊接大寫字母(含程式變數與正規式字元類別)」 sha:39a768d741e3
 * @gate-contract
 *   保證: 元件資料夾與主檔的命名結構一致(資料夾 PascalCase / 檔名 kebab-case / 主檔名對應資料夾名);
 *        R4:會發到產品的檔(packages/design-system 照 package.json files 判、dist 除外,加上 template/ds-product-template;
 *        git 追蹤的與未追蹤沒被忽略的都算)裡沒有「小寫 t 開頭、緊接大寫字母」的名字。字首才算(前一個字不是英數、_、$、反斜線),
 *        lockfile 的 sha512- 完整性雜湊與連續 40 字以上的 base64 先遮掉,含 NUL 的二進位檔不讀,大寫在前的字元類別不擋。
 *   紅: 非 PascalCase 的資料夾、或缺對應主檔 → 列出並 exit 1(--selftest 以合成的 dataGrid /
 *        缺主檔的 DataGrid 驗過兩者都會紅);R4 每一處命中列「檔:行 名字」並 exit 1(--selftest 以合成的變數、
 *        小寫在前的字元類別、物件成員三種寫法驗過都會紅,並證明雜湊行不遮就會紅 —— 遮罩不是空轉)。
 *   綠: 合規時綠,且合規樣本與點開頭的工具暫存目錄都不得誤報(--selftest 一併驗);R4 的字中間(getBoundingClientRect)、
 *        大寫在前的字元類別、跳脫字元 \t 後接大寫、lockfile 雜湊與 base64 都不報(--selftest 一併驗)。
 *        不是抽籤 —— 純檔案系統 / git 列舉,同一份 worktree 恆等。
 *   註: R4 是 2026-12-17 BL-615 加的:產品 repo 的命名檢查擋這種名字,DS 發過去的鏡像檔產品改不了,
 *        以前每出現一次都要每個產品升級後才發現、登記、等 DS 下一版。
 *   註: 2026-09-21 之前沒有任何 workflow 呼叫它,而它從 2026-08-05 起就因為一個空的編輯器
 *        暫存目錄(`.claude/.cc-writes`)假紅,兩筆假警報躺了一個多月沒人看見。
 */
// naming-structure-invariant.mjs — Dim 14「命名一致性」的結構核心謂詞化
// (2026-07-07 deep-audit C.0b 判準化 harvest 首跑產物:27 個 PURE-JUDGMENT 維度中,
//  dim 14 的機械可判核心 = 資料夾 PascalCase / 檔名 kebab-case / 主檔對應。
//  語義部分(spec 章名中文、identifier 語言、hook 命名)仍留 LLM judgment — 謂詞化不縮減稽核,
//  是讓機械部分變厚,per planning/2026-07-07-governance-evolution-roadmap.md 雙柱模型。)
//
// 規則:
//   R1 components/<Dir> 必 PascalCase
//   R2 目錄內 .tsx/.ts/.md 檔名必 kebab-case(允許 `_` 前綴 = demo/private helper 慣例,
//      anchor: AppShell/_demo-helpers.tsx)
//   R3 主檔 <kebab(Dir)>.tsx 必存在 — 例外列冊(歷史既定結構,新元件不得援引):
//      Menu(主檔 menu-item.tsx:資料夾收 Menu 家族,元件 = MenuItem)
//      SelectionControl(selection-item.tsx:internal 單元,無 selection-control 主檔)
// Exit 1 on violations(deterministic;CI-able)。

import { readdirSync, statSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { filesMatcher } from './public-surface-invariant.mjs'

const ROOT = 'packages/design-system/src/components'
const MAIN_FILE_EXCEPTIONS = {
  Menu: 'menu-item.tsx 為主檔(資料夾收 Menu 家族,元件 = MenuItem)',
  SelectionControl: 'selection-item.tsx(internal 單元,無 selection-control 主檔)',
}
const pascalToKebab = (s) => s.replace(/(?<!^)(?=[A-Z])/g, '-').toLowerCase()

const bad = []
for (const dir of readdirSync(ROOT).sort()) {
  const p = join(ROOT, dir)
  if (!statSync(p).isDirectory()) continue
  // 點開頭的目錄不是元件,是工具的暫存區(例:編輯器在 2026-08-05 留下的 `.claude/.cc-writes`,
  // 空的、未進版控)。把它當成「資料夾非 PascalCase + 主檔缺」的違規,這支閘就永遠是紅的 ——
  // 而它剛好又沒有任何 CI 呼叫,於是那兩筆假警報躺了一個多月沒人看見(2026-09-21)。
  if (dir.startsWith('.')) continue
  if (!/^[A-Z][a-zA-Z0-9]*$/.test(dir)) bad.push(`R1 資料夾非 PascalCase: ${dir}`)
  const kebab = pascalToKebab(dir)
  if (!existsSync(join(p, `${kebab}.tsx`)) && !(dir in MAIN_FILE_EXCEPTIONS)) {
    bad.push(`R3 主檔缺: ${dir}/${kebab}.tsx(歷史例外僅 ${Object.keys(MAIN_FILE_EXCEPTIONS).join('/')},新元件必合規)`)
  }
  for (const f of readdirSync(p)) {
    if (!/\.(tsx|ts|md)$/.test(f)) continue
    if (!/^_?[a-z0-9][a-z0-9.-]*$/.test(f)) bad.push(`R2 檔名非 kebab-case: ${dir}/${f}`)
  }
}

// R4 會發到產品的檔不得有「小寫 t 開頭、緊接大寫字母」的名字(naming-conventions.md「禁止事項」)
const NAME_PREFIX_RE = /(?<![A-Za-z0-9_$\\])t[A-Z][A-Za-z0-9_$]*/g
const maskOpaque = (text) => text.replace(/sha(?:1|256|384|512)-[A-Za-z0-9+/=]+/g, ' ').replace(/[A-Za-z0-9+/]{40,}={0,2}/g, ' ')
const namePrefixHits = (text, { mask = true } = {}) => {
  const hits = []
  ;(mask ? maskOpaque(text) : text).split('\n').forEach((line, i) => { for (const m of line.matchAll(NAME_PREFIX_RE)) hits.push({ line: i + 1, name: m[0] }) })
  return hits
}
const DS_PKG = 'packages/design-system'
const gitFiles = (scope) => execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', scope], { maxBuffer: 1 << 27 })
  .toString().split('\0').filter(Boolean)
function shippedFiles() {
  const shipped = filesMatcher(JSON.parse(readFileSync(join(DS_PKG, 'package.json'), 'utf8')).files ?? [])
  const pkg = gitFiles(DS_PKG).filter((f) => { const rel = f.slice(DS_PKG.length + 1); return !rel.startsWith('dist/') && shipped(rel) })
  return [...new Set([...pkg, ...gitFiles('template/ds-product-template')])].filter((f) => existsSync(f) && statSync(f).isFile()).sort()
}
let shippedCount = 0
if (!process.argv.includes('--selftest')) {
  for (const f of shippedFiles()) {
    const buf = readFileSync(f)
    if (buf.includes(0)) continue
    shippedCount++
    for (const h of namePrefixHits(buf.toString('utf8'))) bad.push(`R4 出貨檔名字以小寫 t 開頭、緊接大寫字母: ${f}:${h.line} ${h.name}(寫完整的字;字元類別大寫在前)`)
  }
}

if (process.argv.includes('--selftest')) {
  // 對照組:合成兩種違規(資料夾非 PascalCase / 主檔缺),必須都被抓到。
  const synthetic = []
  const check = (dir, hasMain) => {
    const out = []
    if (dir.startsWith('.')) return out
    if (!/^[A-Z][a-zA-Z0-9]*$/.test(dir)) out.push(`R1 ${dir}`)
    if (!hasMain && !(dir in MAIN_FILE_EXCEPTIONS)) out.push(`R3 ${dir}`)
    return out
  }
  synthetic.push(...check('dataGrid', true))   // 非 PascalCase → R1
  synthetic.push(...check('DataGrid', false))  // 主檔缺 → R3
  const clean = check('DataGrid', true)        // 合規的不得誤報
  const hiddenIgnored = check('.claude', false) // 點開頭目錄必須被略過
  const ok = synthetic.length === 2 && clean.length === 0 && hiddenIgnored.length === 0
  console.log(ok
    ? '✓ selftest:非 PascalCase 與缺主檔都被抓到,合規的不誤報,點開頭目錄被略過'
    : `✗ selftest 不符:合成違規 ${synthetic.length}/2、合規誤報 ${clean.length}、隱藏目錄誤報 ${hiddenIgnored.length}`)
  // R4 對照組:三種壞寫法都要紅(變數、小寫在前的字元類別、物件成員),六種合規寫法都不報,雜湊行不遮就會紅
  const integrity = '"integrity": "sha512-ejHwrQQYcm9xnTivShn2IDOlIzInN34AXskvq9QicvCtEzq1Vzclu/tKF8Jq1Cg8JG2GL6/EmjgsCT7lXepE3g=="'
  const red = [
    ['const tAt = tl.at ?? 0', ['tAt']],
    ['if (/^(?:-[A-Za-z]*[tT][A-Za-z]*)$/u.test(word)) return null', ['tT']],
    ['const left = box.tRect.left', ['tRect']],
  ]
  const green = [
    'if (/^(?:-[A-Za-z]*[Tt][A-Za-z]*)$/u.test(word)) return null',
    'const tableRect = tableEl.getBoundingClientRect()',
    'const title = t.toString(); type Tt = 1',
    integrity,
    'const blob = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42/tQx8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=="',
    "console.log('\\tTotal')",
  ]
  const r4Bad = red.filter(([line, want]) => JSON.stringify(namePrefixHits(line).map((h) => h.name)) !== JSON.stringify(want))
  const r4False = green.filter((line) => namePrefixHits(line).length)
  const maskLive = namePrefixHits(integrity, { mask: false }).length > 0
  const lineNo = namePrefixHits('ok\nconst x = 1\nconst tAt = 2').map((h) => h.line).join() === '3'
  const ok4 = !r4Bad.length && !r4False.length && maskLive && lineNo
  console.log(ok4
    ? '✓ selftest R4:三種壞寫法都紅、六種合規寫法都不報、雜湊行不遮會紅(遮罩有作用)、行號正確'
    : `✗ selftest R4 不符:該紅沒紅 ${r4Bad.map(([l]) => l).join(' | ') || '無'};誤報 ${r4False.join(' | ') || '無'};雜湊不遮會紅 ${maskLive};行號 ${lineNo}`)
  process.exit(ok && ok4 ? 0 : 1)
}

if (bad.length) {
  console.error(`❌ naming-structure-invariant FAIL(${bad.length}):`)
  for (const b of bad) console.error(`   - ${b}`)
  console.error('   SSOT:CLAUDE.md「# 命名與語言一致性」+ audit dim 14(本 script = 其結構核心謂詞)')
  process.exit(1)
}
console.log(`✅ naming-structure-invariant PASS(${readdirSync(ROOT).length} 目錄;R1 PascalCase / R2 kebab / R3 主檔對應,例外 ${Object.keys(MAIN_FILE_EXCEPTIONS).length} 筆列冊;R4 出貨檔 ${shippedCount} 個沒有小寫 t 開頭緊接大寫的名字)`)
