/**
 * @implements packages/design-system/ds-canonical/rules/ui-development.md#Public component vs Internal primitive canonical 「internal 元件/pattern **不進** `packages/design-system/src/index.ts`」 sha:db4d493550dd
 * @implements-reviewed 2026-12-18: 段內 public 組合 primitive 例子加了「`<ItemInlineAction>` `<ItemInlineActionButton>`(宿主 slot 內 consumer 放的框內小鈕」、符號級 @internal 例子由「`RowSizeProvider` / `ItemInlineAction(Button)` 等私有」改成只剩 RowSizeProvider(item-anatomy.tsx 拿掉 @internal),本支照 @internal 標記排除的機制沒變(符號名單跟著 JSDoc 走;test-gen-design-system-barrel 與 --check 照跑綠),判定不用改
 * @implements-reviewed 2026-12-15: 段內 Root barrel 那一條只加了重產時機一句(「先重產元件 index 再重產 root barrel」,由 auto_regen_ds_barrel.sh 宣告實作,BL-311),本支判的 internal 不進 root barrel 沒變,判定不用改
 * @implements-reviewed 2026-12-12: 段內「asChild pattern 的責任」是死段名指標改指現行段名 / 搬家後的檔(BL-378 段落層死連結清理),規則沒改,判定不用改
 * @gate-contract
 *   保證: root barrel(packages/design-system/src/index.ts)恆等於本產生器的輸出 —— 公開元件 / pattern 具名出口,internal 單元、
 *         `<camel>Meta`、標 @internal 的符號一律不進 root front-door;tokens / hooks / lib 這些 `export *` 來源同樣遵守 @internal
 *         (符號層排除該符號、檔頭模組層排除整個模組,2026-10-07 起)。
 *   紅: CI verify-static 重跑本產生器後 `git diff --exit-code` index.ts 不同 → 紅;規則本身由 scripts/tests/gates/static/test-gen-design-system-barrel.mjs
 *         的十格判定表守(對照組 `--generator` 跑 2026-10-07 之前的版本,符號層 / 模組層 / 每個出口都標 / 貼身 JSDoc 四格必紅;
 *         跑 2026-10-27 之前的版本,lib 子目錄那一格必紅)。
 *   綠: 來源與 index.ts 同步、十格全過時綠;純語法層解析,沒有時間或環境相依,同一份 worktree 重複跑結果恆等。
 */
import fs from 'fs'
import path from 'path'
import ts from 'typescript'

const ROOT = 'packages/design-system/src'

// Scan components/ — each subdir has <kebab-name>.tsx as main entry
const componentsDir = path.join(ROOT, 'components')
const componentDirs = fs.readdirSync(componentsDir, { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => d.name)

const patternsDir = path.join(ROOT, 'patterns')
const patternDirs = fs.readdirSync(patternsDir, { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => d.name)

// 2026-07-08 WM root-cause(CAT_SOLID 未 export):tokens JS mirrors(categorical-color /
// icon-size / motion / overlay-geometry)是 token SSOT 的程式面,consumer 需要(WM TypeIcon
// 被迫手刻 text-white 埋 contrast bug 實證)。遞迴收 tokens/**/*.ts 進 barrel。
function collectTokenTs(dir, acc = [], rel = '') {
  for (const e of fs.readdirSync(path.join(ROOT, 'tokens', rel), { withFileTypes: true })) {
    if (e.isDirectory()) collectTokenTs(dir, acc, path.join(rel, e.name))
    else if (e.name.endsWith('.ts') && !e.name.endsWith('.d.ts') && !e.name.endsWith('.spec.ts'))
      acc.push(path.join(rel, e.name).replace(/\\/g, '/'))
  }
  return acc
}
const tokenTs = collectTokenTs()
const hooks = fs.readdirSync(path.join(ROOT, 'hooks'))
  .filter(f => f.endsWith('.ts'))

// lib 同 tokens 遞迴收,且收 .tsx(2026-10-27 GV-barrel-i18n):原本只讀 lib/ 底下一層的 .ts,住在子目錄的
// lib/i18n/i18n-context.tsx(I18nProvider / useI18n,README 與 JSDoc 都寫成 consumer 的 API)因此從沒進 root ——
// 2026-05-01 i18n 已遷到 lib/i18n/,2026-05-22 寫這道過濾時沒算到子目錄。@internal 照下方 emitStarSource 同一套排除。
function collectLibSources(acc = [], rel = '') {
  for (const e of fs.readdirSync(path.join(ROOT, 'lib', rel), { withFileTypes: true })) {
    if (e.isDirectory()) collectLibSources(acc, path.join(rel, e.name))
    else if (/\.tsx?$/.test(e.name) && !/\.(test|spec|d)\.tsx?$/.test(e.name))
      acc.push(path.join(rel, e.name).replace(/\\/g, '/'))
  }
  return acc
}
const lib = collectLibSources()

// Kebab-case component dir → matching .tsx file inside
function pascalToKebab(name) {
  return name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()
}

// ─────────────────────────────────────────────────────────────────────────────
// Export-surface extraction(2026-07-14 API 策展 B,commit 9b7234bd 訊息記為 user 拍板「API 策展全收窄」;user 原話已不可考):
// root barrel 從 `export * from './components/X/index'` 收窄為「named re-exports 排除
// /Meta$/」— 62 個 `<camel>Meta`(componentMeta,建置/稽核 metadata:compile-stories /
// audit-story-quality 用)不屬 consumer front-door API。per-component index.ts 仍
// `export *`(subpath `@qijenchen/design-system/components/<Dir>` 消費不變,內部工具不壞)。
//
// 做法:TypeScript parser 語法層列舉每個 index.ts 的完整 export 名單(遞迴 `export * from`
// 相對鏈),分 value / type 兩桶(isolatedModules 要求 type-only 走 `export type`)。
// **Fail-loud 鐵律**(對齊 feedback_ai_ground_truth_unreliable + rsync 靜默陷阱教訓):
// 任何本 walker 不認得的 export 形式 / 解析不到的 module / 名字碰撞 → throw / exit 1,
// 絕不靜默丟 export(DT-EXPORT「文件教得到、import 拿不到」斷鏈 = 本 repo 已付過的學費)。
// 安全網:tsc -b + build:lib(dts emit)會對 named list 逐名驗存在。
// ─────────────────────────────────────────────────────────────────────────────

/** memo: absPath → Map<name, { kind: 'value'|'type', origin: '<declFile>#<name>' }>
 *  origin = 宣告點 identity — 同一 declaration 多路徑 re-export(如 ICON_SIZE 由
 *  tokens/uiSize/icon-size.ts 宣告、patterns/element-anatomy re-export)不是碰撞;
 *  不同宣告同名才是(fail-loud)。對齊 ES module spec「star-export 同 binding 不 ambiguous」。*/
const moduleExportsCache = new Map()
/** 檔頭標模組層 @internal 的檔(absPath);供輸出註解分辨「模組層」與「每個出口各自標」 */
const moduleInternalFiles = new Set()
const inProgress = new Set()

function resolveModule(fromFile, spec) {
  let base
  if (spec.startsWith('.')) {
    base = path.resolve(path.dirname(fromFile), spec)
  } else if (spec.startsWith('@/design-system/')) {
    // tsconfig paths alias SSOT:@/design-system/* → packages/design-system/src/*
    base = path.resolve(ROOT, spec.slice('@/design-system/'.length))
  } else if (spec.startsWith('@/lib/')) {
    base = path.resolve(ROOT, 'lib', spec.slice('@/lib/'.length))
  } else {
    throw new Error(`[gen-barrel] ${fromFile}: re-export from external module '${spec}' 不支援(需人工決策)`)
  }
  for (const cand of [base + '.tsx', base + '.ts', path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (fs.existsSync(cand)) return cand
  }
  throw new Error(`[gen-barrel] ${fromFile}: 解析不到 '${spec}'(tried .tsx/.ts/index)`)
}

function mergeKind(map, name, kind, origin, ctxPath, internal = false) {
  const prev = map.get(name)
  if (!prev) { map.set(name, { kind, origin, internal }); return }
  if (prev.origin !== origin) {
    // 同 module 內同名不同宣告(ES star-export ambiguity = 靜默雙消失)→ fail-loud 人工解
    throw new Error(`[gen-barrel] ${ctxPath}: '${name}' 在同 module 有兩個不同宣告來源(${prev.origin} vs ${origin})— ambiguous export,請解重名`)
  }
  // declaration merging(const X + type X 同宣告點)→ value 勝(value re-export 同時帶 type meaning)
  if (prev.kind !== 'value' && kind === 'value') prev.kind = 'value'
  // @internal 旗標(同 binding):任一路徑標 internal 即 internal(保守;origin 相同保證是同宣告點)
  if (internal) prev.internal = true
}

function hasExportModifier(node) {
  return (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Export) !== 0
}

// @internal jsDoc marker 偵測(2026-07-18 決策3:root barrel front-door 排除 @internal-標記符號,
// 對齊 TypeScript stripInternal / MUI @ignore / API-Extractor @internal release tag)。
// **精準判定鐵律**(對抗 greedy 誤殺 public):`@internal` 必為 JSDoc 區塊(`/** */`)的 tag
// (行首位置),**排除** `//` line-comment prose —— 否則 `FieldVariant` 這種「自身 doc 用 `//`
// 提及兄弟符號 @internal」的 public 型別會被誤排除(2026-07-18 scan 實證 greedy 誤殺 Input/
// FieldVariant/Select)。ts.getJSDocTags 對 @internal 回空(TS 視為 trivia),故走原始 comment range。
const INTERNAL_TAG = /(^\/\*\*|\n)\s*\*?\s*@internal\b/ // @internal 在 JSDoc tag 位置(行首)
function isInternalJsDoc(txt, r) {
  if (r.kind !== ts.SyntaxKind.MultiLineCommentTrivia) return false // 跳過 // line comment(prose 提及)
  const c = txt.slice(r.pos, r.end)
  return c.startsWith('/**') && INTERNAL_TAG.test(c) // 僅 JSDoc /** */,非普通 /* */
}
function symbolHasInternalTag(txt,node) {
  return (ts.getLeadingCommentRanges(txt, node.pos) || []).some((r) => isInternalJsDoc(txt, r))
}

// 模組層 @internal(2026-10-07):檔頭第一段 JSDoc 在 tag 位置帶 `@internal`,且它**不貼著**第一個 statement
// (後面還有別段註解,或中間隔了空行)= 整個模組是 DS 內部實作(例:lib/roving-list-keyboard.ts、
// lib/focus-after-trigger.ts 的「@internal —」檔頭)。貼著第一個 statement 的那段只算該 statement 自己的文件
// (符號級,上面 symbolHasInternalTag 已處理),不擴大成整個模組 —— 與 TS 對 JSDoc 歸屬的判定一致。
function moduleHasInternalHeader(txt, src) {
  const first = src.statements[0]
  if (!first) return false
  const ranges = ts.getLeadingCommentRanges(txt, first.pos) || []
  if (!ranges.length || !isInternalJsDoc(txt, ranges[0])) return false
  const attached = ranges.length === 1 && !/\n[ \t]*\r?\n/.test(txt.slice(ranges[0].end, first.getStart(src)))
  return !attached
}

/** Collect the full export surface of a module file. Returns Map<name, 'value'|'type'>. */
function collectModuleExports(absPath) {
  if (moduleExportsCache.has(absPath)) return moduleExportsCache.get(absPath)
  if (inProgress.has(absPath)) {
    throw new Error(`[gen-barrel] export-star cycle involving ${absPath} — 不支援,請解環`)
  }
  inProgress.add(absPath)

  const txt = fs.readFileSync(absPath, 'utf8')
  const src = ts.createSourceFile(
    absPath,
    txt,
    ts.ScriptTarget.Latest,
    /* setParentNodes */ false,
    absPath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )

  /** top-level 本地宣告 name → 'value'|'type'|'import'(供 `export { A }` 無 from 子句查 kind)*/
  const localDecls = new Map()
  /** @internal-標記的本地宣告 name(供 `const X`(@internal)後 `export { X }` 轉出口帶旗標)*/
  const localInternal = new Set()
  /** import 進來的名字 → 來源(供「import 後 export { A }」轉出口歸類,如 data-table-filter-panel)*/
  const importedFrom = new Map()
  const localMerge = (name, kind) => {
    const prev = localDecls.get(name)
    if (prev === 'value') return
    if (kind === 'value' || prev === undefined || prev === 'import') localDecls.set(name, kind)
  }
  const exportsMap = new Map()
  // 模組層 @internal → 本模組出口的每個名字都帶 internal 旗標(含轉出口;只寫進本模組的 map,不污染被轉出口模組的快取)
  const moduleInternal = moduleHasInternalHeader(txt, src)
  if (moduleInternal) moduleInternalFiles.add(absPath)
  const mergeExport = (name, kind, origin, internal) => mergeKind(exportsMap, name, kind, origin, absPath, internal || moduleInternal)

  for (const stmt of src.statements) {
    if (ts.isVariableStatement(stmt)) {
      const internal = symbolHasInternalTag(txt,stmt)
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name)) {
          if (hasExportModifier(stmt)) throw new Error(`[gen-barrel] ${absPath}: exported destructuring 宣告不支援`)
          continue
        }
        localMerge(decl.name.text, 'value')
        if (internal) localInternal.add(decl.name.text)
        if (hasExportModifier(stmt)) mergeExport(decl.name.text, 'value', `${absPath}#${decl.name.text}`, internal)
      }
    } else if (ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt) || ts.isEnumDeclaration(stmt)) {
      if (!stmt.name) continue // export default anonymous — root barrel 不收 default
      const internal = symbolHasInternalTag(txt,stmt)
      localMerge(stmt.name.text, 'value')
      if (internal) localInternal.add(stmt.name.text)
      if (hasExportModifier(stmt)) mergeExport(stmt.name.text, 'value', `${absPath}#${stmt.name.text}`, internal)
    } else if (ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt)) {
      const internal = symbolHasInternalTag(txt,stmt)
      localMerge(stmt.name.text, 'type')
      if (internal) localInternal.add(stmt.name.text)
      if (hasExportModifier(stmt)) mergeExport(stmt.name.text, 'type', `${absPath}#${stmt.name.text}`, internal)
    } else if (ts.isModuleDeclaration(stmt)) {
      if (hasExportModifier(stmt)) throw new Error(`[gen-barrel] ${absPath}: exported namespace 不支援(value/type 二義)`)
    } else if (ts.isImportDeclaration(stmt)) {
      const c = stmt.importClause
      if (!c) continue
      const spec = ts.isStringLiteral(stmt.moduleSpecifier) ? stmt.moduleSpecifier.text : null
      if (c.name) localMerge(c.name.text, 'import')
      if (c.namedBindings) {
        if (ts.isNamespaceImport(c.namedBindings)) localMerge(c.namedBindings.name.text, 'import')
        else for (const el of c.namedBindings.elements) {
          localMerge(el.name.text, 'import')
          if (spec) importedFrom.set(el.name.text, {
            spec,
            sourceName: (el.propertyName ?? el.name).text,
            typeOnly: c.isTypeOnly || el.isTypeOnly,
          })
        }
      }
    } else if (ts.isExportDeclaration(stmt)) {
      if (stmt.moduleSpecifier) {
        if (!ts.isStringLiteral(stmt.moduleSpecifier)) throw new Error(`[gen-barrel] ${absPath}: 非字面 module specifier`)
        const target = resolveModule(absPath, stmt.moduleSpecifier.text)
        if (!stmt.exportClause) {
          // export * from './x' — 遞迴合併(origin + @internal 旗標透傳,同 binding 不算 ambiguous)
          for (const [name, entry] of collectModuleExports(target)) mergeExport(name, entry.kind, entry.origin, entry.internal)
        } else if (ts.isNamedExports(stmt.exportClause)) {
          const targetExports = collectModuleExports(target)
          for (const el of stmt.exportClause.elements) {
            const sourceName = (el.propertyName ?? el.name).text
            const exportedName = el.name.text
            const entry = targetExports.get(sourceName)
            if (!entry) throw new Error(`[gen-barrel] ${absPath}: re-export '${sourceName}' 在 ${target} 找不到`)
            const kind = (stmt.isTypeOnly || el.isTypeOnly) ? 'type' : entry.kind
            mergeExport(exportedName, kind, entry.origin, entry.internal)
          }
        } else {
          throw new Error(`[gen-barrel] ${absPath}: export * as ns 不支援`)
        }
      } else if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
        // export { A, type B }(本地 / import 轉出口)
        for (const el of stmt.exportClause.elements) {
          const sourceName = (el.propertyName ?? el.name).text
          const exportedName = el.name.text
          const typeOnly = stmt.isTypeOnly || el.isTypeOnly
          const localKind = localDecls.get(sourceName)
          if (localKind === 'import' || (typeOnly && importedFrom.has(sourceName))) {
            // import 後轉出口(如 data-table-filter-panel 的 createEmptyFilterTree / type Conjunction)
            // → 追進 import 來源取 kind + origin
            const imp = importedFrom.get(sourceName)
            if (!imp) throw new Error(`[gen-barrel] ${absPath}: export { ${sourceName} } 是 default/namespace import 轉出口 — 不支援`)
            const entry = collectModuleExports(resolveModule(absPath, imp.spec)).get(imp.sourceName)
            if (!entry) throw new Error(`[gen-barrel] ${absPath}: export { ${sourceName} } 轉出口在 ${imp.spec} 找不到 '${imp.sourceName}'`)
            mergeExport(exportedName, (typeOnly || imp.typeOnly) ? 'type' : entry.kind, entry.origin, entry.internal)
            continue
          }
          if (typeOnly) { mergeExport(exportedName, 'type', `${absPath}#${sourceName}`, localInternal.has(sourceName)); continue }
          if (!localKind) {
            throw new Error(`[gen-barrel] ${absPath}: export { ${sourceName} } 無法歸類(未知本地宣告)— 補 walker 規則或改寫來源`)
          }
          mergeExport(exportedName, localKind, `${absPath}#${sourceName}`, localInternal.has(sourceName))
        }
      }
    } else if (ts.isExportAssignment(stmt)) {
      // export default expr — root barrel 不收 default
      continue
    }
  }

  exportsMap.delete('default')
  inProgress.delete(absPath)
  moduleExportsCache.set(absPath, exportsMap)
  return exportsMap
}

// 2026-06-05 dim-72 SSOT(user Q2 拍板「internal 不得直接 front-door 使用,包裝後+自行確認即可」):
// internal 元件/pattern 不進 root barrel(front-door),僅留 per-component subpath
// (@qijenchen/design-system/components/<Dir>,gen-component-indexes.mjs 仍生成)供「包裝後使用」。
// SSOT signal = 主 spec.md frontmatter `- isInternal`(component)或 `internal: true`(pattern)。
// 偵測 2 訊號(穩健,避免 main spec 檔名 ≠ dir-kebab 漏判,如 Menu→menu-item.spec.md):
//   (1) storybook title 落在 `Design System/Internal[/| ]`(所有有 stories 的 internal 元件/pattern)
//   (2) 無 stories 的 internal pattern:dir-named spec frontmatter `- isInternal` / `internal: true`
// element-anatomy 維持 public:其 stories title 是 `…/Patterns/Item Anatomy`(無 /Internal),
// 且無 `element-anatomy.spec.md`(主 spec 為 item-anatomy.spec.md,public)→ 不誤排除。
function isInternalDir(dirPath, dirKebab) {
  const files = fs.readdirSync(dirPath)
  for (const f of files.filter(f => f.endsWith('.stories.tsx'))) {
    const t = fs.readFileSync(path.join(dirPath, f), 'utf8')
    if (/title:\s*['"`][^'"`]*\/Internal[/ ]/.test(t)) return true
  }
  const spec = `${dirKebab}.spec.md`
  if (files.includes(spec)) {
    const fm = fs.readFileSync(path.join(dirPath, spec), 'utf8').match(/^---\n([\s\S]*?)\n---/)
    if (fm && (/^\s*-\s*isInternal\s*$/m.test(fm[1]) || /^\s*internal:\s*true\s*$/m.test(fm[1]))) return true
  }
  return false
}
const internalExcluded = []

// dim-44 marker gate(2026-06-11 R2 #28):internal 單元 tsx 必帶 `@internal` jsDoc marker
// (per canonical `packages/design-system/ds-canonical/rules/ui-development.md`
// 「export jsDoc 加 @internal marker(IDE intellisense 警示 end-user)」)。
// 偵測:internal dir 內所有非 stories / 非 `_` 前綴 .tsx 至少一檔含 `@internal` → pass;
// 全缺 → 記入 internalMissingMarker,--check 時 fail(deterministic audit / protected CI 防 regression)。
const internalMissingMarker = []
function hasInternalMarker(dirPath) {
  const tsx = fs.readdirSync(dirPath)
    .filter(f => f.endsWith('.tsx') && !f.includes('.stories.') && !f.startsWith('_'))
  return tsx.some(f => fs.readFileSync(path.join(dirPath, f), 'utf8').includes('@internal'))
}

// 全 barrel 名字碰撞防線(named re-export 下,跨 module 同名不同宣告 = tsc 重複 export 錯;
// 舊 `export *` 語義是「二義名靜默雙雙消失」— 收窄後改 fail-loud,API 消失必須被看見)。
// 同 origin(同一 declaration 多路徑 re-export,如 ICON_SIZE/RowSize 由 tokens/uiSize/icon-size.ts 宣告、
// patterns/element-anatomy re-export)= 合法,不算碰撞(ES spec:same binding 不 ambiguous)。
const nameOwner = new Map() // name → { ownerLabel, origin }
const collisions = []
function registerStarNames(entries, ownerLabel) {
  for (const [name, { origin }] of entries) {
    const prev = nameOwner.get(name)
    if (!prev) { nameOwner.set(name, { ownerLabel, origin }); continue }
    if (prev.origin !== origin) collisions.push(`${name}(${prev.ownerLabel} vs ${ownerLabel})`)
    // same-origin → OK:前面 named section 的 explicit export 依 ES 語義 shadow star,同 binding 無差異
  }
}

const metaExcludedNames = []
const internalMarkerExcluded = [] // 2026-07-18 決策3:@internal jsDoc 標記排除出 front-door 的符號

/** named re-export 區塊(value + type 兩段;名單排序保 deterministic --check)*/
function emitNamedReexports(indexAbsPath, fromSpecifier, ownerLabel, out) {
  if (!fs.existsSync(indexAbsPath)) {
    throw new Error(`[gen-barrel] ${ownerLabel}: index.ts 不存在 — 先跑 node scripts/gates/static/gen-component-indexes.mjs 再跑本 generator`)
  }
  const all = collectModuleExports(indexAbsPath)
  const values = []
  const types = []
  for (const [name, { kind, origin, internal }] of all) {
    // @internal jsDoc 標記(2026-07-18 決策3):subpath-only,不進 root front-door
    // (對齊 TS stripInternal / MUI @ignore / API-Extractor;偵測見 hasInternalMarker 精準判定)。
    if (internal) { internalMarkerExcluded.push(`${ownerLabel}:${name}`); continue }
    // /Internal$/ 慣例:internal-by-convention 型別通道(FieldVariantInternal 等)
    // subpath-only,不進 root front-door(2026-07-14 API 策展 E 配套;value/type 皆擋)
    if (/Internal$/.test(name)) continue
    if (/Meta$/.test(name)) {
      // API 策展 B:componentMeta(建置/稽核 metadata)收窄出 front-door。
      // 防呆:僅預期 value 形式的 `<camel>Meta`;type 名撞上 /Meta$/ → fail-loud 人工決策。
      if (kind !== 'value' || !/^[a-z]/.test(name)) {
        throw new Error(`[gen-barrel] ${ownerLabel}: '${name}'(${kind})符合 /Meta$/ 但非 camelCase componentMeta 慣例 — 需人工決策是否收窄`)
      }
      metaExcludedNames.push(name)
      continue
    }
    const prev = nameOwner.get(name)
    if (prev) {
      if (prev.origin === origin) continue // 同 binding 已由較早 named section 出口 → skip 重複 explicit(tsc duplicate export)
      collisions.push(`${name}(${prev.ownerLabel} vs ${ownerLabel})`)
      continue
    }
    nameOwner.set(name, { ownerLabel, origin })
    ;(kind === 'value' ? values : types).push(name)
  }
  values.sort()
  types.sort()
  if (values.length === 0 && types.length === 0) {
    throw new Error(`[gen-barrel] ${ownerLabel}: index.ts 展開後 0 個 export — 上游 gen-component-indexes.mjs 是否未跑?`)
  }
  if (values.length) {
    out.push('export {')
    for (const n of values) out.push(`  ${n},`)
    out.push(`} from '${fromSpecifier}'`)
  }
  if (types.length) {
    out.push('export type {')
    for (const n of types) out.push(`  ${n},`)
    out.push(`} from '${fromSpecifier}'`)
  }
}

const exports = []
exports.push('// 2026-05-22 Phase 1 team-distribution-roadmap:barrel auto-generated by scripts/gates/static/gen-design-system-barrel.mjs')
exports.push('// Re-export 主元件 / patterns / hooks / lib(consumers can also use subpath imports per package.json exports map)')
exports.push('// 2026-07-14 API 策展(commit 9b7234bd 訊息記為 user 拍板「API 策展全收窄」;user 原話已不可考):components/patterns 改 named re-exports,')
exports.push('//   全部 `<camel>Meta`(componentMeta 建置/稽核 metadata,非 consumer API)收窄出 front-door。')
exports.push('//   *Meta / internal 仍可經 per-component subpath(components/<Dir> 的 index.ts export *)消費。')
exports.push('')
exports.push('// ─── Components(named re-exports;/Meta$/ 收窄出 front-door)──────────────')
for (const dir of componentDirs.sort()) {
  // Find primary .tsx in dir(non-stories / non-anatomy)
  const dirPath = path.join(componentsDir, dir)
  const files = fs.readdirSync(dirPath)
  // Try kebab-case match first
  const kebab = pascalToKebab(dir)
  const candidates = [
    `${kebab}.tsx`,
    files.find(f => f.endsWith('.tsx') && !f.includes('.stories.') && !f.includes('_demo') && !f.startsWith('_')),
  ].filter(Boolean)
  const main = candidates.find(c => files.includes(c))
  if (main) {
    // dim-72:internal 元件不進 root barrel(只留 subpath);main spec frontmatter isInternal 判定。
    if (isInternalDir(dirPath, kebab)) {
      internalExcluded.push(`components/${dir}`)
      if (!hasInternalMarker(dirPath)) internalMissingMarker.push(`components/${dir}`)
      continue
    }
    // Phase 5.1 2026-05-25:route via /index re-export(per-component index.ts gen via scripts/gates/static/gen-component-indexes.mjs)
    // → vite preserveModules emits dist/components/<Dir>/index.js matching package.json exports `./components/*`
    emitNamedReexports(
      path.resolve(dirPath, 'index.ts'),
      `./components/${dir}/index`,
      `components/${dir}`,
      exports,
    )
  }
}

exports.push('')
exports.push('// ─── Patterns(named re-exports;/Meta$/ 收窄出 front-door)────────────────')
for (const dir of patternDirs.sort()) {
  const dirPath = path.join(patternsDir, dir)
  const files = fs.readdirSync(dirPath)
  // 2026-05-31 fix(Release blocker since Phase 1):原以 `<dir-kebab>.tsx` 判定 main file,
  // 但 element-anatomy(主檔 item-anatomy.tsx)/ header-canonical(chrome-header.tsx)/
  // action-bar 的主檔名 ≠ dir 名 → 3 pattern 被漏 export → apps/template `import { ItemAvatar }`
  // 失敗 → storybook FULL build rollup 錯 → Release/npm publish 掛(beta.39/40)。改判 index.ts
  // 存在(barrel 本就 re-export `./patterns/${dir}/index`,index.ts auto-gen 必存在)。
  if (files.includes('index.ts')) {
    // dim-72:internal pattern(overlay-surface / horizontal-overflow)不進 root barrel。
    if (isInternalDir(dirPath, dir)) {
      internalExcluded.push(`patterns/${dir}`)
      if (!hasInternalMarker(dirPath)) internalMissingMarker.push(`patterns/${dir}`)
      continue
    }
    emitNamedReexports(
      path.resolve(dirPath, 'index.ts'),
      `./patterns/${dir}/index`,
      `patterns/${dir}`,
      exports,
    )
  }
}

// ─── export * 來源(tokens / hooks / lib)的 @internal(2026-10-07)──────────────
// 2026-07-18 決策3 的「@internal 不進 root front-door」原本只在 components / patterns 的具名區塊執行;
// tokens / hooks / lib 走 `export *`,標了 @internal 的照樣從 root 對外 —— npm 公開 API 多出標為內部的符號
// (lib/focus-after-trigger.ts、lib/roving-list-keyboard.ts 的模組層 @internal;tokens/motion/closed-end-state.ts
// 的符號層 @internal)。同一條規則改在這裡也執行:
//   - 模組內沒有 @internal → 照舊 `export *`(行不變)
//   - 部分符號 @internal → 改具名出口,排除那幾個(與 components / patterns 同法)
//   - 全部 @internal(模組層檔頭,或唯一的出口就是 @internal)→ 整個模組不進 root
// tokens / hooks 另有 subpath(package.json exports `./tokens/*`、`./hooks/*`);**lib 沒有 subpath**,
// 排除後只剩 DS 內部相對 import —— 這正是 @internal 的意思(consumer 不該直接用)。
const starModuleExcluded = [] // 整個模組 @internal → 不進 root
const SUBPATH_KIND = { tokens: 'subpath 仍有', hooks: 'subpath 仍有', lib: 'lib 沒有 subpath,只供 DS 內部相對 import' }
function emitStarSource(section, file, out) {
  const ownerLabel = `${section}/${file}`
  const spec = `./${section}/${file.replace(/\.tsx?$/, '')}`
  const abs = path.resolve(ROOT, section, file)
  const entries = [...collectModuleExports(abs)]
  const pub = entries.filter(([, e]) => !e.internal)
  const internalNames = entries.filter(([, e]) => e.internal).map(([n]) => n)
  if (entries.length > 0 && pub.length === 0) {
    const why = moduleInternalFiles.has(abs) ? '檔頭標模組層 @internal' : '每個出口都標 @internal'
    starModuleExcluded.push(`${ownerLabel}(${why};${SUBPATH_KIND[section]})`)
    return
  }
  if (internalNames.length === 0) {
    registerStarNames(pub, ownerLabel)
    out.push(`export * from '${spec}'`)
    return
  }
  for (const n of internalNames) internalMarkerExcluded.push(`${ownerLabel}:${n}(${SUBPATH_KIND[section]})`)
  const values = []
  const types = []
  for (const [name, { kind, origin }] of pub) {
    const prev = nameOwner.get(name)
    if (prev) {
      if (prev.origin !== origin) collisions.push(`${name}(${prev.ownerLabel} vs ${ownerLabel})`)
      continue // 同 binding 已由較早區塊出口 → 不重複(具名出口重複 = tsc duplicate export)
    }
    nameOwner.set(name, { ownerLabel, origin })
    ;(kind === 'value' ? values : types).push(name)
  }
  values.sort()
  types.sort()
  if (values.length) out.push(`export { ${values.join(', ')} } from '${spec}'`)
  if (types.length) out.push(`export type { ${types.join(', ')} } from '${spec}'`)
}
const starSections = []
for (const [section, files, heading] of [
  ['tokens', tokenTs, '// ─── Tokens(JS mirrors — token SSOT 程式面)──────────────────────────────'],
  ['hooks', hooks, '// ─── Hooks ────────────────────────────────────────────────────────────────'],
  ['lib', lib, '// ─── Lib utilities ────────────────────────────────────────────────────────'],
]) {
  starSections.push('', heading)
  for (const f of [...files].sort()) emitStarSource(section, f, starSections)
}

exports.push('')
exports.push('// ─── Internal(subpath-only,排除 root front-door per dim-72 SSOT)─────────────')
exports.push('// 下列 internal 元件/pattern 不在 root barrel front-door;只能 subpath import')
exports.push('// (@qijenchen/design-system/{components,patterns}/<Dir>),「包裝後 + 自行確認」才可用。')
exports.push('// SSOT = 各自 spec.md frontmatter isInternal。改公開/內部請改 frontmatter 後重跑本 generator。')
for (const x of internalExcluded.sort()) exports.push(`//   - ${x}`)
if (internalMarkerExcluded.length) {
  exports.push('// 另有個別標 @internal jsDoc 的符號亦排除 front-door(2026-07-18 決策3;components / patterns / tokens / hooks 的 subpath 仍有):')
  for (const x of internalMarkerExcluded.sort()) exports.push(`//   - ${x}`)
}
if (starModuleExcluded.length) {
  exports.push('// 出口全部是 @internal 的 tokens / hooks / lib 模組整個不進 front-door(2026-10-07;檔頭標模組層 @internal,或每個出口都標):')
  for (const x of starModuleExcluded.sort()) exports.push(`//   - ${x}`)
}
exports.push(...starSections)

exports.push('')

// 碰撞 fail-loud(named re-export 下 tsc 也會炸;這裡先給人話 + 定位)
if (collisions.length > 0) {
  console.error(`✗ root barrel 名字碰撞 ${collisions.length} 筆(named re-export 不允許;舊 export * 語義是靜默雙消失):`)
  for (const c of collisions) console.error(`   - ${c}`)
  process.exit(1)
}

const generated = exports.join('\n')
const target = path.join(ROOT, 'index.ts')

// --check mode(deterministic audit / protected CI 用):驗 committed index.ts == 重新生成,catch
// 「元件標 isInternal 但忘了重跑 generator → 仍漏在 root barrel front-door」這類 dim-72 drift
// + 「新增 export / *Meta 後未重生 → named 名單 drift」。
if (process.argv.includes('--check')) {
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : ''
  if (current.trim() !== generated.trim()) {
    console.error('✗ root barrel drift:packages/design-system/src/index.ts != 重新生成(可能 internal 標記 / export 名單改動未重跑 generator)。修:node scripts/gates/static/gen-design-system-barrel.mjs')
    process.exit(1)
  }
  if (internalMissingMarker.length > 0) {
    console.error(`✗ dim-44 @internal marker 缺漏:${internalMissingMarker.join(', ')} — internal 單元 tsx 必帶 @internal jsDoc(ui-development.md Public vs Internal canonical)。修:在主 tsx 加 /** @internal — … */ file-header block(參照 horizontal-overflow.tsx)`)
    process.exit(1)
  }
  console.log(`✓ root barrel 對齊(internal dir subpath-only:${internalExcluded.length} 排除 front-door;@internal marker dir ${internalExcluded.length}/${internalExcluded.length} 齊;@internal 符號收窄:${internalMarkerExcluded.length} 個;@internal 模組收窄:${starModuleExcluded.length} 個;*Meta 收窄:${metaExcludedNames.length} 個)`)
  process.exit(0)
}

fs.writeFileSync(target, generated)
console.log('✓ generated', target, `with ${componentDirs.length} components / ${patternDirs.length} patterns / ${hooks.length} hooks / ${lib.length} lib`)
console.log(`  ↳ internal(subpath-only,排除 root barrel): ${internalExcluded.length} → ${internalExcluded.join(', ')}`)
console.log(`  ↳ @internal 符號收窄出 front-door: ${internalMarkerExcluded.length} → ${internalMarkerExcluded.join(', ')}`)
console.log(`  ↳ 出口全部 @internal 的 tokens / hooks / lib 模組整個不進 front-door: ${starModuleExcluded.length} → ${starModuleExcluded.join(', ')}`)
console.log(`  ↳ *Meta 收窄出 front-door(subpath 仍有): ${metaExcludedNames.length} 個`)
