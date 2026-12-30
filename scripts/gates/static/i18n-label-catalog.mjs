#!/usr/bin/env node
/**
 * @takes-over packages/design-system/src/lib/i18n/README.md#全部可換的鍵 「**鍵清單與型別由原始碼機械產生**(`scripts/gates/static/i18n-label-catalog.mjs --write`;CI 跑 `--check` 比對):型別 `I18nLabelCatalog`(root 出口,`./i18n-label-catalog.ts`)列出每個 componentKey 的每個鍵與型別(字串或函式簽名)。下游整份字表寫成 `const labels = { … } satisfies I18nLabelCatalog`,少一個鍵、多一個不存在的鍵、型別不對在型別層就報 —— DS 新版多了鍵,沒補的字表編不過(= 缺鍵的訊號)。只換一部分照舊用 `I18nLabels`。」
 * @implements packages/design-system/src/lib/i18n/README.md#全部可換的鍵 「**鍵清單與型別由原始碼機械產生**(`scripts/gates/static/i18n-label-catalog.mjs --write`;CI 跑 `--check` 比對):型別 `I18nLabelCatalog`(root 出口,`./i18n-label-catalog.ts`)列出每個 componentKey 的每個鍵與型別(字串或函式簽名)。下游整份字表寫成 `const labels = { … } satisfies I18nLabelCatalog`,少一個鍵、多一個不存在的鍵、型別不對在型別層就報 —— DS 新版多了鍵,沒補的字表編不過(= 缺鍵的訊號)。只換一部分照舊用 `I18nLabels`。」
 * @gate-contract
 *   保證: I18nProvider「全部可換的鍵」只有一份來源 —— 原始碼裡的 t('<componentKey>', '<鍵>', 預設) / resolveI18nLabels / useI18nLabels 呼叫
 *         (BL-087 (a),0.1.0-beta.158)。由它機械產生兩樣東西,而且都跟原始碼一致:
 *         (1) 型別 `I18nLabelCatalog`(packages/design-system/src/lib/i18n/i18n-label-catalog.ts,root 出口;每個鍵的型別 = 預設字的型別,
 *             函式鍵帶參數簽名)—— 下游字表 `satisfies I18nLabelCatalog` 在型別層就抓得到缺鍵 / 型別錯;
 *         (2) README 鍵清單(packages/design-system/src/lib/i18n/README.md 兩個標記之間)。
 *         讀不出的鍵(componentKey / 鍵不是字面字串、同一個鍵兩種型別、函式參數用了印不出來的有名字型別)一律紅,不默默略過。
 *   紅: 改了任何 t() 鍵 / 預設字物件的鍵或型別卻沒重產 → 指名哪一份漂移並紅;動態鍵 / 型別衝突 → 指名檔:行並紅。
 *       `--selftest` 在暫存合成樹上逐一造:新增一個鍵沒重產、函式簽名改了沒重產、動態鍵、同鍵兩型別、有名字的參數型別、keyPrefix 不是字面值 —— 每一種都必須紅;
 *       另造一棵乾淨樹(字串鍵 + 函式鍵 + 展開的預設字物件 + 包一層的解析函式)必須綠、且產出的型別逐字等於期望值。
 *   綠: 現行原始碼產出的型別檔與 README 區段跟提交的一字不差、沒有讀不出的鍵。
 *
 * 用法:
 *   node scripts/gates/static/i18n-label-catalog.mjs            判定(= --check)
 *   node scripts/gates/static/i18n-label-catalog.mjs --write    重產型別檔與 README 區段
 *   node scripts/gates/static/i18n-label-catalog.mjs --selftest 對照組
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  CATALOG_TS_REL, DS_ROOT, README_REL, README_START, catalogTable, collectCatalog, loadProgram, makeSyntheticDs, renderCatalogTs, renderReadmeSection, spliceReadme,
} from '../../lib/i18n-catalog.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

/** 讀一棵樹 → { errors, ts, readmeSection } */
export function generate(dsRoot = DS_ROOT) {
  const program = loadProgram({ dsRoot })
  const cat = collectCatalog(program, { dsRoot })
  const table = catalogTable(cat.entries)
  return { errors: cat.errors, ts: renderCatalogTs(table), readmeSection: renderReadmeSection(table), table }
}

/** 跟提交的檔比:回傳問題清單 */
export function check(dsRoot = DS_ROOT) {
  const g = generate(dsRoot)
  const problems = [...g.errors.map((e) => `鍵讀不出來:${e}`)]
  const tsPath = join(dsRoot, CATALOG_TS_REL)
  if (!existsSync(tsPath) || readFileSync(tsPath, 'utf8') !== g.ts) problems.push(`${CATALOG_TS_REL} 跟原始碼的鍵不一致(跑 node scripts/gates/static/i18n-label-catalog.mjs --write 重產)`)
  const readmePath = join(dsRoot, README_REL)
  const readme = existsSync(readmePath) ? readFileSync(readmePath, 'utf8') : ''
  const spliced = spliceReadme(readme, g.readmeSection)
  if (spliced === null) problems.push(`${README_REL} 找不到鍵清單的兩個標記(${README_START} …)`)
  else if (spliced !== readme) problems.push(`${README_REL} 的鍵清單跟原始碼的鍵不一致(跑 --write 重產)`)
  return { problems, g }
}

function write(dsRoot = DS_ROOT) {
  const g = generate(dsRoot)
  if (g.errors.length) { console.error(g.errors.map((e) => `✗ 鍵讀不出來:${e}`).join('\n')); process.exit(1) }
  writeFileSync(join(dsRoot, CATALOG_TS_REL), g.ts)
  const readmePath = join(dsRoot, README_REL)
  const spliced = spliceReadme(readFileSync(readmePath, 'utf8'), g.readmeSection)
  if (spliced === null) { console.error(`✗ ${README_REL} 找不到鍵清單的兩個標記`); process.exit(1) }
  writeFileSync(readmePath, spliced)
  const n = g.table.reduce((s, c) => s + c.keys.length, 0)
  console.log(`✓ 已重產 ${CATALOG_TS_REL} 與 README 鍵清單:${g.table.length} 個 componentKey、${n} 個鍵`)
}

function selftest() {
  const README = `# x\n\n${README_START}\n${'<!-- i18n-label-catalog:end -->'}\n`
  const base = {
    'src/index.ts': "export * from './components/Foo/index'\n",
    'src/components/Foo/index.ts': "export * from './foo'\n",
    'src/lib/i18n/README.md': README,
    'src/components/Foo/defaults.ts': "export const BASE = { close: '關閉' }\n",
    'src/components/Foo/foo.tsx': [
      "import { useI18n, useI18nLabels } from '@/design-system/lib/i18n/i18n-context'",
      "import { BASE } from './defaults'",
      "const DEFAULTS = { ...BASE, count: (n: number) => `已選 ${n} 項`, place: (o: { label: string; side: 'before' | 'after' }) => `${o.label}${o.side}`, applied: (names: string[], sides: ('before' | 'after')[]) => `${names.join('、')}${sides.length}` }",
      'function useWrap(ck: string, d: { more: string }, o?: Partial<{ more: string }>) { return useI18nLabels(ck, d, o) }',
      'export function Foo() {',
      '  const { t } = useI18n()',
      "  const l = useI18nLabels('foo', DEFAULTS)",
      "  const w = useWrap('foo', { more: '更多' })",
      "  return [t('foo', 'title', '標題'), t('foo', 'remove', (label?: string) => label ? `移除 ${label}` : '移除'), l, w]",
      '}',
    ].join('\n'),
  }
  const EXPECT_TS_BODY = [
    "  foo: {",
    "    applied: (names: string[], sides: ('before' | 'after')[]) => string",
    "    close: string",
    "    count: (n: number) => string",
    "    more: string",
    "    place: (o: { label: string; side: 'before' | 'after' }) => string",
    "    remove: (label?: string) => string",
    "    title: string",
    "  }",
  ].join('\n')
  const cases = []
  // 綠:乾淨樹,產出 → 寫回 → check 無問題;型別逐字等於期望
  {
    const root = makeSyntheticDs(base)
    const g = generate(root)
    const bodyOk = g.ts.includes(EXPECT_TS_BODY)
    writeFileSync(join(root, CATALOG_TS_REL), g.ts)
    writeFileSync(join(root, README_REL), spliceReadme(README, g.readmeSection))
    const after = check(root).problems
    cases.push({ name: '乾淨樹(字串鍵 + 函式鍵 + 展開的預設字物件 + 包一層的解析函式)→ 綠且型別逐字相符', ok: g.errors.length === 0 && bodyOk && after.length === 0, detail: g.errors.concat(after).join(' / ') || (bodyOk ? '' : g.ts) })
    // 紅:新增一個鍵沒重產
    writeFileSync(join(root, 'src/components/Foo/extra.tsx'), "import { useI18n } from '@/design-system/lib/i18n/i18n-context'\nexport function X() { const { t } = useI18n(); return t('foo', 'added', '新的字') }\n")
    writeFileSync(join(root, 'src/components/Foo/index.ts'), "export * from './foo'\nexport * from './extra'\n")
    cases.push({ name: '新增一個鍵沒重產 → 紅', ok: check(root).problems.some((p) => p.includes(CATALOG_TS_REL)) })
  }
  {
    const root = makeSyntheticDs(base)
    const g = generate(root)
    writeFileSync(join(root, CATALOG_TS_REL), g.ts)
    writeFileSync(join(root, README_REL), spliceReadme(README, g.readmeSection))
    writeFileSync(join(root, 'src/components/Foo/foo.tsx'), base['src/components/Foo/foo.tsx'].replace('count: (n: number)', 'count: (n: number, hidden: number)').replace('已選 ${n} 項', '已選 ${n} 項 ${hidden}'))
    cases.push({ name: '函式簽名改了沒重產 → 紅', ok: check(root).problems.some((p) => p.includes(CATALOG_TS_REL)) })
  }
  const bad = (name, src) => {
    const root = makeSyntheticDs({ ...base, 'src/components/Foo/bad.tsx': src, 'src/components/Foo/index.ts': "export * from './foo'\nexport * from './bad'\n" })
    cases.push({ name, ok: generate(root).errors.length > 0 })
  }
  bad('動態鍵 → 紅', "import { useI18n } from '@/design-system/lib/i18n/i18n-context'\nexport function B(k: string) { const { t } = useI18n(); return t('foo', k, '字') }\n")
  bad('同一個鍵兩種型別 → 紅', "import { useI18n } from '@/design-system/lib/i18n/i18n-context'\nexport function B() { const { t } = useI18n(); return t('foo', 'title', (n: number) => `${n}`) }\n")
  bad('函式參數用有名字的型別 → 紅', "import { useI18n } from '@/design-system/lib/i18n/i18n-context'\nclass Row { id = '' }\nexport function B() { const { t } = useI18n(); return t('foo', 'rowName', (r: Row) => `列 ${r.id}`) }\n")
  bad('陣列的元素是有名字的型別 → 紅', "import { useI18n } from '@/design-system/lib/i18n/i18n-context'\nclass Row { id = '' }\nexport function B() { const { t } = useI18n(); return t('foo', 'rowNames', (rows: Row[]) => `${rows.length} 列`) }\n")
  bad('keyPrefix 不是字面值 → 紅', "import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'\nconst p = 'x' as string\nexport function B() { return useI18nLabels('foo', { a: '甲' }, undefined, { keyPrefix: p }) }\n")
  let ok = true
  for (const c of cases) { console.log(`${c.ok ? '✅' : '❌'} ${c.name}${c.ok || !c.detail ? '' : `:${c.detail}`}`); ok &&= c.ok }
  console.log(ok ? `\n✓ selftest:${cases.length} 格全對(該紅的紅、該綠的綠)` : '\n✗ selftest 失敗')
  process.exit(ok ? 0 : 1)
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  if (process.argv.includes('--selftest')) selftest()
  else if (process.argv.includes('--write')) write()
  else {
    const { problems, g } = check()
    if (problems.length) { console.error(`✗ i18n-label-catalog:\n  ${problems.join('\n  ')}`); process.exit(1) }
    console.log(`✓ i18n-label-catalog:型別檔與 README 鍵清單跟原始碼一致(${g.table.length} 個 componentKey、${g.table.reduce((n, c) => n + c.keys.length, 0)} 個鍵)`)
  }
}
