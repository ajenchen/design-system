#!/usr/bin/env node
// @implements packages/design-system/src/components/Field/field-controls.spec.md#Field context cascade — SSOT（2026-06-08） 「控件**不可各自手刻解析邏輯**，一律消費 `field-context.ts` 的 resolver hook」
// @implements packages/design-system/src/components/Field/field-controls.spec.md#Field context cascade 「區域排在 fallback 之前,所以 Button 這類傳 `'md'` 的在區域裡也收區域給的那一檔」
// @implements packages/design-system/src/components/Field/field-controls.spec.md#Field context cascade 「Field 收了所在區域的預設尺寸)> 所在區域的預設尺寸(哪幾種區域、各給哪一檔只住 `../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「沒寫 size 時由區域給」;控件在那一區的 Field 裡時,Field 已先收了它)> 控件傳的 fallback」
// @implements packages/design-system/src/components/Field/field-controls.spec.md#原生屬性與 mode 「**`readOnly` 與停用同時成立**:照上面的順序是 `'disabled'`(Checkbox / Switch 也一樣)。**唯一例外是 Rating**:仍畫唯讀的精簡版、整塊淡化,依據住 `../Rating/rating.spec.md` 的邊界案例段。」
// @implements packages/design-system/src/components/Field/field-controls.spec.md#原生屬性與 mode 「Checkbox / Switch 照窄的那個 —— `readOnly` 鎖住、`disabled` 停用」
// @implements packages/design-system/src/components/Field/field-controls.spec.md#原生屬性與 mode 「打字與下拉的欄位(Input / Textarea / NumberInput / LinkInput / Select / Combobox / PeoplePicker / DatePicker / TimePicker)照 `mode`,可以編輯,也不標停用」
// @implements packages/design-system/src/components/Field/field.spec.md#Control 偏好尺寸（`fieldPreferredSize`）SSOT 「收了也算明確指定、控件跟著」
// @implements packages/design-system/src/components/Field/field.spec.md#Control 偏好尺寸（`fieldPreferredSize`）SSOT 「所在區域的預設尺寸 → md」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-chrome-sizing.spec.md#Size canonical 「HoverCard 內容的根本身就是區域(最近一層勝),外面的區域到不了卡片裡」
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#4. Dismiss icon button 「從標頭打開的浮層不繼承」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-chrome-sizing.spec.md#Size canonical 「各浮層內容的根掛 `FieldSurfaceSizeBoundary`,用各自在本表的規格」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#一、Table Size 「自訂 cell 裡沒寫 `size` 的欄位控件與評分也跟表格的 `size`」
// @implements packages/design-system/src/components/Field/field-controls.spec.md#Field context cascade 「內建型別的格與產品自己寫的 cell 都有」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-chrome-sizing.spec.md#Size canonical 「從產品自己寫的 cell 打開的浮層不跟表格」
// @implements packages/design-system/src/components/Slider/slider.spec.md#Readonly 與 View(僅 Field cascade,無獨立 prop) 「給了 `name` 的滑桿照舊隨原生表單送出目前的值」
// @implements packages/design-system/src/components/SegmentedControl/segmented-control.spec.md#唯讀與純顯示(僅 Field cascade) 「選項包在產品自己的元件裡也一樣」
// @implements packages/design-system/src/components/FileUpload/file-upload.spec.md#放進 Field 「放進 `<Field>` 就跟著它,不用另外傳」
// @implements packages/design-system/src/components/Field/field-group.spec.md#方向由組往下帶 「單一 Field 自己寫的優先;內層的 FieldGroup 沒寫就沿用外層;都沒寫 = `vertical`」
// @implements packages/design-system/src/components/Field/field-group.spec.md#方向由組往下帶 「從組裡打開的對話框、面板是另一張表單,不跟著變」
// @implements packages/design-system/src/components/Field/field-group.spec.md#標籤欄寬 「外層寫死的寬(上表第三列)往內傳:內層沒寫就用外層的,內層自己寫的優先」
// check-field-cascade-resolve.mjs — 機械防複發:Field 控件必經 resolver hook 解析 cascade(size / mode / disabled)
//
// 2026-06-08(取代舊 check-field-size-resolve.mjs,擴 size → size+mode+disabled cascade SSOT):
//   size B 組 + mode/disabled cascade bug = **同一根因**:控件各自手刻 fieldCtx 解析、precedence 不一、漏接 channel。
//     - picker `resolvedMode = disabled ? 'disabled' : mode`,不讀 fieldCtx.mode → <Field mode="display"> 失效
//     - PeoplePicker/Switch/Checkbox/RadioGroup/Slider/Avatar 漏讀 fieldCtx.disabled / 漏讀 fieldCtx.mode → <Field disabled>/<Field mode> 失效
//   根治後全控件改用 field-context.ts 的 useResolvedFieldSize / useResolvedFieldMode / useResolvedFieldDisabled SSOT。
//
// 2026-06-08 v2(對抗稽核 Lens 4 補洞):原 v1 三破綻 —
//   (a) Check 1 只驗 hook **名字存在**(string),不驗 **被呼叫** → import 了但沒 call 也綠燈。改驗 `hook(`。
//   (b) Check 2 只掃 fieldWrapperStyles importer → 漏 group 控件(Checkbox/RadioGroup/SegmentedControl)。改掃**全 components**。
//   (c) 漏「有 display/readonly branch 但不走 mode helper」的控件(此類根本不讀 fieldCtx,Check 2 抓不到)。新增 Check 1b。
//
// Run:required CI —— ci.yml verify-static 跑配對測試 scripts/tests/gates/static/test-check-field-cascade-resolve.mjs,
//   它先對現況完整跑一次本檔(必須綠),再注入違規驗紅。Check 1 / 1b / 2 是原始碼 grep;Check 3 用 esbuild 把 DS 原始碼打包、
//   react-dom/server 靜態渲染(scripts/lib/ds-source-harness.mjs,同 i18n-labels-override-invariant.mjs 的 node 模式),都不需要 build:lib / storybook。
//
// 2026-12-10 Check 3(BL-364):規格表 mode 那一列的優先序本身沒有任何機器在量 —— 舊序「fieldCtx.mode > readOnly」讓 Field 沒寫 mode 時的
//   預設 'edit'(field.tsx)排在控件的原生 readOnly 前面,`<Field><Input readOnly /></Field>` 畫成可編輯、可打字、沒有警告,FileViewer 唯讀時的
//   說明框就是這樣(file-viewer.tsx InfoPanel)。判定表連「ctx.mode 是誰算的」一起量(真的 <Field> 包真的 resolver 與真的控件,M37)。
//
// @gate-contract
//   保證: packages/design-system/src/components 底下(Field/ 本身、stories、test 除外)的控件 .tsx,
//         消費 fieldWrapperStyles / bareInputStyles(或包著它的 readonlyFieldFrame / readonlyBooleanField)的都呼叫了 useResolvedFieldSize( 與 useResolvedFieldMode((Check 1);
//         有 'view' / 'readonly' 分支又讀 Field context 的都呼叫了 useResolvedFieldMode((Check 1b;2026-12-10 前正規式還寫舊名 'display');
//         程式碼裡沒有任何一行直接讀 fieldCtx.size / fieldCtx.mode / fieldCtx.disabled(Check 2a / 2b,行註解與單行區塊註解先剝掉);
//         mode 的解析照 field-controls.spec.md 表 mode 列與「原生屬性與 mode」(Check 3 判定表 MODE_TABLE:真的 <Field> 裡掛 useResolvedFieldMode
//         的探針 12 格 + Input / Textarea / NumberInput / LinkInput 各 4 格、DatePicker 三種 / TimePicker / Select / Combobox / PeoplePicker 各 1 格、Checkbox / Switch 各 7 格,控件外框的 data-field-mode,Input / Textarea 唯讀時原生 readonly 也要在);
//         FileUpload 兩種外觀的停用跟著 Field、觸發元件接上 Field 的 id / 名稱 / 錯誤狀態(MODE_TABLE 的 FileUpload 6 格);
//         size 列裡 Check 1 看不到的 Slider 外高跟著 Field 的 size(SIZE_TABLE 5 格,根節點的 h-field-*;BL-381 M-02);
//         size 列的「所在區域的預設尺寸」一層(REGION_SIZE_TABLE 12 格,2026-12-18:真的 PopoverBody / PopoverFooter 與
//         kind="region" 的 FieldSurfaceSizeProvider 裡掛 useResolvedFieldSize 的探針 —— 沒寫 = sm、排在控件 fallback 之前、prop / Field 明寫優先、
//         表格內建格子最近一層勝、FieldSurfaceSizeBoundary 擋得住 region 但放行 cell;
//         2026-12-26 表格的自訂格 customCell: 20 格(BL-1228):真的 DataTable 三種尺寸裡的探針與真的 Rating / Input / Select = 表格的尺寸,明寫 / Field / 有傳 fallback 的照舊,從自訂格打開的浮層不繼承);各浮層內容根真的掛了邊界(BOUNDARY_SITES:
//         Popover 2 / Dialog 1 / Sheet 1 / DropdownMenu 1 / FileViewer 1,註解剝掉後數 <FieldSurfaceSizeBoundary>);
//         2026-12-20 標頭區域(REGION_SIZE_TABLE 的 header: 9 格,真的 ChromeHeader 三種排法與 SurfaceHeader 標題欄 / 動作位 / 分頁列裡的探針:
//         沒寫 = sm、明寫 md 優先、從標頭打開的浮層不繼承)與給區域的地方都在(REGION_SITES:Popover 2 / HoverCard 1 / ChromeHeader 3 / SurfaceHeader 3;
//         HoverCard 內容根 2026-12-20 起是區域,用 Portal 靜態渲染量不到,像素由 overlay-density-follows-trigger-invariant.mjs 的自組人員卡兩種量)
//         2026-12-24 組給的排法(ORIENTATION_TABLE 6 格,真的 FieldGroup / Field:沒寫的跟著組、自己寫的優先、內層組沿用外層、從組裡打開的浮層不跟著變);
//         2026-12-25 組給的標籤欄寬(LABEL_WIDTH_TABLE 5 格:內層的組沿用外層寫死的寬、自己寫的優先、看內容的寬不往內傳、從組裡打開的浮層不收);
//         2026-12-24 只顯示值的滑桿照舊隨原生表單送出(VALUE_TABLE 的 submit: 5 格:唯讀 / 純顯示、一個值 / 區間、自己停用的不送、沒給 name 的不多放 input)、
//         可以改時送得出的六種控件,唯讀照送同一個值(同名的人送編號)、停用不送、明寫唯讀又停用也不送(submit: 15 格);
//         分段選擇與單選顯示選中那一項的字(text: 4 格:直接寫、只有圖示、沒選;包在產品自己的元件裡的要掛載後才有字,在 control-value-invariant.mjs selected-text 量);
//   紅: Check 1 / 1b / 2 任一有命中 → 印出「檔案: 該行 / 缺哪個 hook」並 exit 1;Check 3 任一格不符 → 指名那一格(期望 / 實際)並 exit 1;
//       打包不起來、探針沒輸出、某格沒量到 = 儀器失效,印 INSTRUMENT-FAIL 並 exit 2(不讀成通過)。
//       配對測試兩個突變:Badge 末尾注入一行 `fieldCtx.size` 直讀 → 必須非 0;field-context.ts 第 3 步改回收 Field 的 'edit'(BL-364 前)→
//       必須 exit 1 且指名 fieldDefaultReadOnly 那幾格;Badge 注入 'view' 分支 → Check 1b 指名 Badge;Slider 改回只看 prop → 指名 Slider:fieldSm;
//       DataTable 列區給尺寸的那一層拿掉 → 指名 customCell:smProbe / lgProbe;邊界放行自訂格的那一層 → 指名 customCell:lgBoundaryProbe;
//       邊界的 while 迴圈拿掉 → 指名 region:boundaryProbe;Dialog 的邊界拿掉 → 指名 Dialog/dialog.tsx;
//       Checkbox 改回「readOnly || 解析結果」(BL-413 前)→ 指名 Checkbox:fieldDisabledReadOnly;Checkbox / Switch 只看解析結果 → 指名 fieldReadOnlyExplicitEdit 與 standaloneReadOnlyExplicitEdit;Rating 改成只看解析結果 → 指名 Rating:fieldDisabledReadOnly;
//       HeaderSizeRegion 只回 children → 指名 header:surfaceProbe;HoverCard 內容根不給區域 → 指名 HoverCard/hover-card.tsx
//       浮層邊界不清掉組給的排法 → 指名 orientation:overlayInside;Field 不看組給的排法 → 指名 orientation:group
//       滑桿唯讀分支不放隱形 input → 指名 submit:sliderReadonly;區間的名稱少了 [] → 指名 submit:sliderRangeReadonly;
//       同名的人唯讀送姓名 → 指名 submit:personSameNameReadonly;明寫唯讀又停用照送 → 指名 submit:selectReadonlyDisabled
//   綠: 現行原始碼 0 筆、判定表全符合時 exit 0,印出檢查了幾個 fieldWrapperStyles 控件與幾格;只讀檔、正規表示式與靜態渲染,
//       不讀時間、不開瀏覽器,重複跑結果相同

import { readFileSync, rmSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { InstrumentError, REPO_ROOT, bundleDsHarness } from '../../lib/ds-source-harness.mjs'
import { maskComments } from '../../lib/source-comments.mjs'
import { sourceFiles } from '../../lib/source-files.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const COMPONENTS = join(__dirname, '../../../packages/design-system/src/components')

const isComponentCode = (path) => path.endsWith('.tsx') && !path.includes('.stories.') && !path.endsWith('.test.tsx')

// 註解換成等長空白後的 code-only 文本(避免 SSOT 註解 prose 的 'fieldCtx.mode' 誤判)
const codeOnly = (src) => maskComments(src, { kind: 'tsx' })

// readonlyFieldFrame / readonlyBooleanField = 唯讀灰框的共用畫法,裡面就是 fieldWrapperStyles;呼叫它們的控件(RadioGroup / Checkbox / Switch)照樣要解析尺寸
const FIELD_STYLE_IMPORT = /(fieldWrapperStyles|bareInputStyles|readonlyFieldFrame|readonlyBooleanField)/
const v1 = []           // Check 1:fieldWrapperStyles 控件缺 size/mode resolver call
const v1b = []          // Check 1b:有 view/readonly branch 但沒 call useResolvedFieldMode
const scatteredSize = []     // Check 2a:散落直讀 fieldCtx.size
const scatteredCascade = []  // Check 2b:散落直讀 fieldCtx.mode/disabled
let checked = 0

for (const path of sourceFiles('packages/design-system/src/components', isComponentCode)) {
  const f = join(REPO_ROOT, path)
  if (f.includes('/Field/')) continue // Field 基建本身豁免
  const raw = readFileSync(f, 'utf8')
  const code = codeOnly(raw)
  const rel = f.replace(/.*packages\/design-system\/src\//, 'src/')

  const importsWrapper =
    /from ['"]@\/design-system\/components\/(?:Field\/field-wrapper|SelectionControl\/boolean-value)['"]/.test(raw) && FIELD_STYLE_IMPORT.test(raw) &&
    !f.endsWith('/boolean-value.tsx') // 只是畫法:尺寸由呼叫它的控件解析好傳進來
  const callsSize = /useResolvedFieldSize\(/.test(code)
  const callsMode = /useResolvedFieldMode\(/.test(code)
  // field-context-aware = 消費 Field context(讀 / resolve),非單純 host(只 provide surface)
  const fieldContextAware = /useFieldContext\b|useResolvedFieldMode\b|useResolvedFieldDisabled\b/.test(code)
  // 2026-12-10 BL-381 L-30:mode 的 'display' 2026-07-16 已改名 'view'(field-controls.spec.md「軸一 mode」),舊正規式只剩 readonly 一半在抓
  // 用共用接線 useTextControl 的(Input / Textarea)由那裡判斷檢視 / 唯讀,自己的檔裡沒有字樣,一樣算有
  const hasModeBranch = /===\s*'(view|readonly)'|= useTextControl\(/.test(code)

  // ── Check 1:fieldWrapperStyles 控件必 **呼叫** useResolvedFieldSize + useResolvedFieldMode ──
  if (importsWrapper) {
    checked++
    const missing = []
    if (!callsSize) missing.push('useResolvedFieldSize()')
    if (!callsMode) missing.push('useResolvedFieldMode()')
    if (missing.length) v1.push(`${rel}: 未呼叫 ${missing.join(' + ')}`)
  }

  // ── Check 1b:有 view/readonly mode branch + 消費 Field context 的控件,必呼叫 useResolvedFieldMode ──
  //   (抓「ignore fieldCtx.mode、用 raw mode prop 判 view」的 bug pattern — Check 2 抓不到因為它沒讀 fieldCtx)
  if (hasModeBranch && fieldContextAware && !callsMode) {
    v1b.push(`${rel}: 有 'view'/'readonly' mode branch + 消費 Field context,但沒呼叫 useResolvedFieldMode()`)
  }

  // ── Check 2(全 components 掃):散落直讀 fieldCtx.size / .mode / .disabled(該走 resolver hook)──
  const codeRows = code.split('\n')
  for (const [row, rawLine] of raw.split('\n').entries()) {
    // 本 gate 只查「code 直讀 fieldCtx.size」,註解裡描述性提及 fieldCtx.size(如 InlineEdit JSDoc 說明 resolver fallback 行為)非違規。
    const c = codeRows[row]
    if (/fieldCtx\??\.size/.test(c)) { scatteredSize.push(`${rel}: ${rawLine.trim().slice(0, 80)}`); }
    if (/fieldCtx\??\.(mode|disabled)\b/.test(c)) { scatteredCascade.push(`${rel}: ${rawLine.trim().slice(0, 80)}`); }
  }
}

// ── Check 3:mode 解析判定表(field-controls.spec.md 表 mode 列 +「原生屬性與 mode」;BL-364)──
//   探針 = 真的 <Field> 裡一個只呼叫 useResolvedFieldMode 的元件(量規則本身);控件列 = 真的控件放進真的 <Field>(量呼叫端真的消費它)。
//   key 的寫法:`probe:<情境>` / `<控件>:<情境>`;值 = 期望的 mode(控件列量 data-field-slot="control" 裡第一個 data-field-mode)。
export const MODE_TABLE = {
  'probe:standalone': 'edit',
  'probe:standaloneReadOnly': 'readonly',
  'probe:standaloneDisabledReadOnly': 'disabled',
  'probe:fieldDefault': 'edit',
  'probe:fieldDefaultReadOnly': 'readonly',      // BL-364:Field 沒寫 mode(context 預設 'edit')+ 原生 readOnly → 唯讀
  'probe:fieldEditReadOnly': 'readonly',         // Field 明寫 edit 也不蓋控件的 readOnly(規格「原生屬性與 mode」【AI 推導】)
  'probe:fieldViewReadOnly': 'view',             // Field 的 view / readonly / disabled 蓋過控件的 readOnly
  'probe:fieldReadonly': 'readonly',
  'probe:fieldDisabledReadOnly': 'disabled',
  'probe:fieldModeDisabledReadOnly': 'disabled',
  'probe:fieldReadOnlyExplicitEdit': 'edit',     // 顯式 mode prop 永遠最優先,原生 readOnly 不蓋它
  'probe:fieldViewExplicitEdit': 'edit',
}
for (const control of ['Input', 'Textarea', 'NumberInput', 'LinkInput']) {
  MODE_TABLE[`${control}:fieldDefault`] = 'edit'
  MODE_TABLE[`${control}:fieldDefaultReadOnly`] = 'readonly'
  MODE_TABLE[`${control}:fieldEditReadOnly`] = 'readonly'
}
// 布林控件(BL-413):沒有 data-field-mode 的時候由按鈕自己的 disabled / aria-readonly 讀出。停用的 Field 裡寫 readOnly = 停用;
// 明寫 mode="edit" 又寫 readOnly / disabled = 照窄的那個(只看解析結果 → 寫了 readOnly 卻點得動)
for (const control of ['Checkbox', 'Switch']) {
  MODE_TABLE[`${control}:fieldDefaultReadOnly`] = 'readonly'
  MODE_TABLE[`${control}:fieldDisabledReadOnly`] = 'disabled'
  MODE_TABLE[`${control}:fieldReadOnlyExplicitEdit`] = 'readonly'
  MODE_TABLE[`${control}:fieldDisabledExplicitEdit`] = 'disabled'
  MODE_TABLE[`${control}:fieldDisabledReadOnlyExplicitEdit`] = 'disabled'
  MODE_TABLE[`${control}:standaloneReadOnlyExplicitEdit`] = 'readonly'
  MODE_TABLE[`${control}:standaloneExplicitEdit`] = 'edit'
}
// 打字與下拉的欄位明寫 mode="edit" 又寫 disabled = 照 mode、可以編輯(2026-12-25):外框是可編輯的樣子,就不能再標停用(讀屏念停用、打不了字)
for (const control of ['Input', 'Textarea', 'NumberInput', 'LinkInput', 'DatePicker', 'DatePickerTypeable', 'DatePickerRange', 'TimePicker', 'Select', 'Combobox', 'PeoplePicker']) {
  MODE_TABLE[`${control}:fieldDisabledExplicitEdit`] = 'edit'
}
// 規格的唯一例外(BL-413):Rating 唯讀 + 停用同時成立仍是唯讀的精簡版、整塊淡化;沒寫 readOnly 的停用照舊畫五顆星
MODE_TABLE['Rating:fieldDisabledReadOnly'] = 'readonly'
MODE_TABLE['Rating:fieldDisabled'] = 'disabled'

// FileUpload(兩種樣子):停用跟著 Field、明寫 disabled={false} 優先;`wired` = 觸發元件有 Field 給的 id / 名稱 / 錯誤狀態(說明的 id 掛載後才登記,靜態渲染量不到;file-upload.spec.md「A11y 預設」)
for (const variant of ['dropzone', 'button']) {
  MODE_TABLE[`FileUpload:${variant}:fieldDefault`] = 'edit'
  MODE_TABLE[`FileUpload:${variant}:fieldDisabled`] = 'disabled'
  MODE_TABLE[`FileUpload:${variant}:fieldDisabledExplicitEnabled`] = 'edit'
}
/** 唯讀時保留原生 readonly(可選取 / 複製;field-controls.spec.md「null / undefined 值」readonly native input 兩派統一)的控件 */
const NATIVE_READONLY_CONTROLS = new Set(['Input', 'Textarea'])

/** size 列(BL-381 M-02):Slider 不是 fieldWrapperStyles 消費者,Check 1 看不到它;這裡量它的外高 class 真的跟著 Field 的 size。 */
export const SIZE_TABLE = {
  'Slider:standalone': 'md',
  'Slider:fieldDefault': 'md',
  'Slider:fieldSm': 'sm',            // <Field size="sm"> 裡沒寫 size → 跟著 Field(修前恆 md)
  'Slider:fieldLg': 'lg',
  'Slider:fieldSmExplicitLg': 'lg',  // 明寫 size 以 prop 為準
}

/**
 * size 列的「所在區域」(2026-12-18;2026-12-20 加標頭):所在區域給沒寫 size 的欄位與控件 sm(有哪幾種區域只住 overlay-chrome-sizing.spec.md「Size canonical」
 * 「沒寫 size 時由區域給」那張表),明寫的優先;表格格子(cell)與浮層邊界(FieldSurfaceSizeBoundary)的邊。探針 = 只呼叫 useResolvedFieldSize(size, fallback)
 * 的元件(Button 傳 fallback 'md' = probeFallbackMd 那幾格),外面包真的 PopoverBody / PopoverFooter / ChromeHeader / SurfaceHeader / Field / FieldSurfaceSizeProvider
 * (量規則本身,M37);HoverCard 內容走傳送門、靜態畫不出來,只在 REGION_SITES 數掛點。真的 Input / Button 量到的像素由瀏覽器閘 overlay-density-follows-trigger-invariant.mjs 量。
 */
export const REGION_SIZE_TABLE = {
  'region:probe': 'sm',                       // <PopoverBody> 裡沒寫 size、不在 Field 裡
  'region:probeFallbackMd': 'sm',             // 控件傳的 fallback 'md'(Button / Switch / Checkbox …)排在區域之後
  'region:probeExplicitMd': 'md',             // 明寫的 size 優先(escape hatch)
  'region:fieldProbe': 'sm',                  // 沒寫 size 的 <Field> 收區域的值(修前 = Field 預設 md,workspace 回報的 32)
  'region:fieldExplicitMdProbe': 'md',        // <Field size="md"> 明寫優先
  'footer:probeFallbackMd': 'sm',             // <PopoverFooter> 裡的按鈕
  'region:cellLgProbe': 'lg',                 // 區域裡的表格格子:最近一層勝,照格子
  'region:cellLgFieldProbe': 'md',            // 格子裡真的 <Field>:照舊勝過格子(rating-field-size-invariant fieldInSurfaceLg 同一條),也看不到外面的區域
  'region:boundaryProbe': 'md',               // 從區域裡打開的另一層浮層(內容根掛 FieldSurfaceSizeBoundary):不繼承
  'region:boundaryProbeFallbackMd': 'md',
  'region:boundaryFieldProbe': 'md',
  'region:cellLgBoundaryProbe': 'lg',         // 邊界不擋內建型別的格子(格子裡打開的浮層原本就接格子的尺寸)
  // 表格的自訂格(2026-12-26 BL-1228;rating.spec.md「Size」「跟所在容器:Field、表格 surface size」):真的 DataTable、格子裡是產品自己寫的 cell
  'customCell:smProbe': 'sm',                 // 沒寫 size 的欄位控件與評分跟表格尺寸(修前三種表格尺寸都是 md)
  'customCell:mdProbe': 'md',
  'customCell:lgProbe': 'lg',
  'customCell:lgProbeExplicitSm': 'sm',       // 明寫的 size 優先
  'customCell:lgProbeFallbackMd': 'md',       // Button / Switch / Checkbox 這群不接表格尺寸
  'customCell:lgFieldProbe': 'md',            // 格子裡真的 <Field>:照舊勝過表格
  'customCell:lgBoundaryProbe': 'md',         // 從自訂格打開的浮層:不繼承(對話框是 md)
  'customCell:regionLgProbe': 'lg',           // 表格放在 Popover 裡:最近一層勝,照表格
  'customCell:regionMdProbe': 'md',           // 中表格在 Popover 裡也是(修前照區域的 sm)
  'customCell:regionLgProbeFallbackMd': 'sm', // 不接表格尺寸的那群照外面的區域
  'customCell:regionLgFieldProbe': 'sm',
  // 真的元件(評分讀 data-size、輸入框與下拉讀外框的 h-field-*)
  'customCell:smRating': 'sm', 'customCell:mdRating': 'md', 'customCell:lgRating': 'lg',
  'customCell:smInput': 'sm', 'customCell:mdInput': 'md', 'customCell:lgInput': 'lg',
  'customCell:smSelect': 'sm', 'customCell:mdSelect': 'md', 'customCell:lgSelect': 'lg',
  // 標頭區域(2026-12-20 BL-689;header-canonical.spec.md「4. Dismiss icon button」header 內 field-height 控件一律 sm):真的 ChromeHeader / SurfaceHeader
  'header:chromeProbeFallbackMd': 'sm',       // ChromeHeader 單列裡沒寫 size 的按鈕(Button 傳 fallback 'md')
  'header:chromeLeadingRailProbe': 'sm',      // 左軌那一格(收合的 Sidebar 標頭)
  'header:chromeTabsSlotProbe': 'sm',         // 分頁那一列(column mode)的尾端控件
  'header:chromeExplicitMdProbe': 'md',       // 明寫的 size 優先
  'header:chromeFieldProbe': 'sm',            // 標頭裡沒寫 size 的 <Field> 收區域的值
  'header:surfaceProbe': 'sm',                // SurfaceHeader 標題欄(Dialog / Sheet / Popover 標題列)
  'header:surfaceActionsProbeFallbackMd': 'sm', // 右側動作位
  'header:surfaceTabsSlotProbe': 'sm',
  'header:surfaceBoundaryProbe': 'md',        // 從標頭打開的浮層(內容根掛邊界):不繼承
}

/**
 * 浮層內容根要掛 FieldSurfaceSizeBoundary 的檔與處數(上表 boundary 那幾格量規則,這裡量每個浮層真的掛了):
 * 少一處 = 從 PopoverBody 打開的那種浮層會吃到 sm(Dialog / Sheet 規格是 md)。Tooltip 不掛:內容只有文字,沒有欄位或按鈕(tooltip.spec.md)。
 */
export const BOUNDARY_SITES = {
  'Popover/popover.tsx': 2,            // PopoverContent + PopoverSurface(Coachmark)
  'Dialog/dialog.tsx': 1,
  'Sheet/sheet.tsx': 1,
  'DropdownMenu/dropdown-menu-rows.tsx': 1, // MenuBody:Content 與 SubContent 共用的內容根
  'FileViewer/file-viewer.tsx': 1,
}

/**
 * 給區域預設尺寸的地方(kind="region" 的 FieldSurfaceSizeProvider,與標頭共用的 HeaderSizeRegion)的檔與處數(2026-12-20 BL-688 / BL-689;
 * 區域清單只住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」):少一處 = 那一區沒寫 size 的控件退回 md。
 * HoverCard 內容根是區域(最近一層勝,本身就擋掉外面的區域),所以不在 BOUNDARY_SITES。路徑相對 components/。
 */
export const REGION_SITES = {
  'Popover/popover.tsx': { tag: '<FieldSurfaceSizeProvider size={POPOVER_REGION_SIZE} kind="region">', want: 2 }, // PopoverBody + PopoverFooter
  'HoverCard/hover-card.tsx': { tag: '<FieldSurfaceSizeProvider size={HOVER_CARD_REGION_SIZE} kind="region">', want: 1 },
  '../patterns/header-canonical/chrome-header.tsx': { tag: '<HeaderSizeRegion>', want: 3 },  // ChromeHeader 三種排法(分頁列 / 左軌 / 單列)
  '../patterns/overlay-surface/overlay-surface.tsx': { tag: '<HeaderSizeRegion>', want: 3 }, // SurfaceHeader 分頁那一列 + 標題列兩種
}

/**
 * 組給的排法(FieldGroup `orientation`;field-group.spec.md「方向由組往下帶」),量 Field 根的 data-field-orientation。
 * 浮層那一格 = 內容根的 FieldSurfaceSizeBoundary;每種浮層真的掛了由上面 BOUNDARY_SITES 數。
 */
export const ORIENTATION_TABLE = {
  'orientation:default': 'vertical',
  'orientation:group': 'horizontal',
  'orientation:fieldOwnFirst': 'vertical',
  'orientation:nestedGroup': 'horizontal',
  'orientation:nestedGroupOwnFirst': 'vertical',
  'orientation:overlayInside': 'vertical',
}

/** 組給的標籤欄寬(FieldGroup `labelWidth`;field-group.spec.md「標籤欄寬」),量 Field 根的欄定義;'' = 沒寫死,跟著共用的標籤欄。浮層那一格同上 */
export const LABEL_WIDTH_TABLE = {
  'labelWidth:group': '120px',
  'labelWidth:nestedGroup': '120px',
  'labelWidth:nestedGroupOwnFirst': '200px',
  'labelWidth:nestedGroupContentSized': '',
  'labelWidth:overlayInside': '',
}

// 唯讀 / 純顯示時只顯示值的控件(slider.spec.md「Readonly 與 View」);情境:專案的「完成度」與「價格區間」
//   submit: = 送出原生表單時會帶的 name=值(隱形 input,停用的不算);text: = 那一格看得到的字(值不在選項裡的要掛載後才補值,靜態渲染量不到)
export const VALUE_TABLE = {
  'submit:sliderReadonly': 'progress=30',
  'submit:sliderRangeReadonly': 'price[]=20&price[]=60',
  'submit:sliderView': 'progress=30',
  'submit:sliderReadonlyDisabled': '',
  'submit:sliderReadonlyNoName': '',
  'submit:checkboxReadonly': 'agree=on',
  'submit:checkboxOffReadonly': '',
  'submit:switchReadonly': 'notify=on',
  'submit:radioReadonly': 'way=mail',
  'submit:numberReadonly': 'count=3',
  'submit:selectReadonly': 'country=tw',
  'submit:selectTagReadonly': 'country=tw',
  'submit:personReadonly': 'owner=陳美玲',
  'submit:checkboxDisabled': '',
  'submit:selectDisabled': '',
  'submit:personSameNameReadonly': 'owner=u-9',
  'submit:selectReadonlyDisabled': '',
  'submit:personReadonlyDisabled': '',
  'submit:numberReadonlyDisabled': '',
  'submit:radioReadonlyDisabled': '',
  'text:segmentedDirect': '看板',
  'text:segmentedIconOnly': '看板',
  'text:segmentedNoValue': '-',
  'text:radioDirect': '電子郵件',
}

/** 純函式:每格量到的值 → 不符的格 */
export function judgeValueTable(results) {
  const failures = []
  for (const [key, want] of Object.entries(VALUE_TABLE)) {
    const got = results?.[key]?.shown
    if (typeof got !== 'string') { failures.push(`${key}: 沒量到值(儀器)`); continue }
    if (got !== want) failures.push(`${key}: 期望「${want}」,實際「${got}」`)
  }
  return failures
}

/** 純函式:每格量到的排法 → 不符的格 */
export function judgeOrientationTable(results) {
  const failures = []
  for (const [key, want] of Object.entries(ORIENTATION_TABLE)) {
    const got = results?.[key]?.orientation
    if (typeof got !== 'string') { failures.push(`${key}: 沒量到排法(儀器)`); continue }
    if (got !== want) failures.push(`${key}: 期望 ${want},實際 ${got}`)
  }
  return failures
}

/** 純函式:每格量到的標籤欄寬 → 不符的格 */
export function judgeLabelWidthTable(results) {
  const failures = []
  for (const [key, want] of Object.entries(LABEL_WIDTH_TABLE)) {
    const got = results?.[key]?.labelWidth
    if (typeof got !== 'string') { failures.push(`${key}: 沒量到標籤欄寬(儀器)`); continue }
    if (got !== want) failures.push(`${key}: 期望「${want}」,實際「${got}」`)
  }
  return failures
}

/** 純函式:各檔(註解已剝)裡區域標籤的處數 → 不符的檔 */
export function judgeRegionSites(counts) {
  const failures = []
  for (const [file, { want }] of Object.entries(REGION_SITES)) {
    const got = counts?.[file]
    if (typeof got !== 'number') { failures.push(`${file}: 沒讀到(儀器)`); continue }
    if (got !== want) failures.push(`${file}: 給區域預設尺寸的標籤應 ${want} 處,實際 ${got} 處(少了 = 那一區沒寫 size 的控件退回 md)`)
  }
  return failures
}

/** 純函式:各檔(註解已剝)裡 `<FieldSurfaceSizeBoundary>` 的處數 → 不符的檔 */
export function judgeBoundarySites(counts) {
  const failures = []
  for (const [file, want] of Object.entries(BOUNDARY_SITES)) {
    const got = counts?.[file]
    if (typeof got !== 'number') { failures.push(`${file}: 沒讀到(儀器)`); continue }
    if (got !== want) failures.push(`${file}: 浮層內容根的 <FieldSurfaceSizeBoundary> 應 ${want} 處,實際 ${got} 處(少了 = 從 PopoverBody 打開的這種浮層會繼承 sm)`)
  }
  return failures
}

/** 純函式:Slider 各格量到的外高檔位 + 區域各格解析出的檔位 → 不符的格 */
export function judgeSizeTable(results) {
  const failures = []
  for (const [key, want] of Object.entries(SIZE_TABLE)) {
    const r = results?.[key]
    if (!r || typeof r.size !== 'string') { failures.push(`${key}: 沒量到外高 class(儀器)`); continue }
    if (r.size !== want) failures.push(`${key}: 外高期望 h-field-${want},實際 h-field-${r.size}`)
  }
  for (const [key, want] of Object.entries(REGION_SIZE_TABLE)) {
    const r = results?.[key]
    if (!r || typeof r.size !== 'string') { failures.push(`${key}: 沒量到解析出的 size(儀器)`); continue }
    if (r.size !== want) failures.push(`${key}: 期望 ${want},實際 ${r.size}`)
  }
  return failures
}

/** 純函式:每格量到的 { mode, nativeReadonly } → 不符的格(呼叫端與配對測試讀同一份輸出,判定只有這一份,M37)。 */
export function judgeModeTable(results) {
  const failures = []
  for (const [key, want] of Object.entries(MODE_TABLE)) {
    const r = results?.[key]
    if (!r || typeof r.mode !== 'string') { failures.push(`${key}: 沒量到 mode(儀器)`); continue }
    if (r.mode !== want) failures.push(`${key}: 期望 ${want},實際 ${r.mode}`)
    const control = key.split(':')[0]
    if (want === 'readonly' && NATIVE_READONLY_CONTROLS.has(control) && r.nativeReadonly !== true) failures.push(`${key}: 唯讀卻沒有原生 readonly 屬性(打得進字)`)
    if (control === 'FileUpload' && r.wired !== '') failures.push(`${key}: 觸發元件沒接到 Field 的 ${r.wired}`)
  }
  return failures
}

const MODE_PROBE = `
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Field, FieldGroup, FieldLabel } from '@/design-system/components/Field/field'
import { useResolvedFieldMode, useResolvedFieldSize, FieldSurfaceSizeProvider, FieldSurfaceSizeBoundary } from '@/design-system/components/Field/field-context'
import { PopoverBody, PopoverFooter } from '@/design-system/components/Popover/popover'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { SurfaceHeader } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Slider } from '@/design-system/components/Slider/slider'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { Select } from '@/design-system/components/Select/select'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { Rating } from '@/design-system/components/Rating/rating'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { Columns3, List } from 'lucide-react'

function ModeProbe(props: { mode?: 'edit' | 'view' | 'readonly' | 'disabled'; disabled?: boolean; readOnly?: boolean }) {
  return <span data-field-slot="control"><span data-field-mode={useResolvedFieldMode(props)} /></span>
}
// 工單詳情的「工單編號」:系統產生、不能改 —— 原生 readOnly 的典型用法
const field = (fieldProps: Record<string, unknown>, child: React.ReactNode) => <Field {...fieldProps}><FieldLabel>工單編號</FieldLabel>{child}</Field>
const controls: Record<string, (p: Record<string, unknown>) => React.ReactNode> = {
  Input: (p) => <Input value="OPS-1024" onChange={() => {}} {...p} />,
  Textarea: (p) => <Textarea value="OPS-1024" onChange={() => {}} {...p} />,
  NumberInput: (p) => <NumberInput value={1024} onChange={() => {}} {...p} />,
  LinkInput: (p) => <LinkInput value="https://ops.example.com/tickets/1024" onChange={() => {}} {...p} />,
}
const cases: Record<string, React.ReactNode> = {
  'probe:standalone': <ModeProbe />,
  'probe:standaloneReadOnly': <ModeProbe readOnly />,
  'probe:standaloneDisabledReadOnly': <ModeProbe disabled readOnly />,
  'probe:fieldDefault': field({}, <ModeProbe />),
  'probe:fieldDefaultReadOnly': field({}, <ModeProbe readOnly />),
  'probe:fieldEditReadOnly': field({ mode: 'edit' }, <ModeProbe readOnly />),
  'probe:fieldViewReadOnly': field({ mode: 'view' }, <ModeProbe readOnly />),
  'probe:fieldReadonly': field({ mode: 'readonly' }, <ModeProbe />),
  'probe:fieldDisabledReadOnly': field({ disabled: true }, <ModeProbe readOnly />),
  'probe:fieldModeDisabledReadOnly': field({ mode: 'disabled' }, <ModeProbe readOnly />),
  'probe:fieldReadOnlyExplicitEdit': field({}, <ModeProbe readOnly mode="edit" />),
  'probe:fieldViewExplicitEdit': field({ mode: 'view' }, <ModeProbe mode="edit" />),
}
// 通知設定的「提示音量」:Slider 的外高跟著 Field 的 size
const volume = (fieldProps: Record<string, unknown>, sliderProps: Record<string, unknown> = {}) => <Field {...fieldProps}><FieldLabel>提示音量</FieldLabel><Slider defaultValue={[60]} {...sliderProps} /></Field>
cases['Slider:standalone'] = <Slider defaultValue={[60]} aria-label="提示音量" />
cases['Slider:fieldDefault'] = volume({})
cases['Slider:fieldSm'] = volume({ size: 'sm' })
cases['Slider:fieldLg'] = volume({ size: 'lg' })
cases['Slider:fieldSmExplicitLg'] = volume({ size: 'sm' }, { size: 'lg' })
// Slider 根節點(唯一帶 touch-none 的 class)上的 h-field-* 檔位
const sliderSize = (html: string) => {
  const i = html.indexOf('touch-none')
  if (i < 0) return null
  const cls = html.slice(html.lastIndexOf('class="', i) + 7, html.indexOf('"', i)).split(' ')
  return ['sm', 'md', 'lg'].find((s) => cls.includes('h-field-' + s)) ?? null
}
// 所在區域(REGION_SIZE_TABLE):探針只呼叫 useResolvedFieldSize;情境 = Popover 裡「插入連結」的網址欄位與「插入」按鈕
function SizeProbe(props: { size?: 'sm' | 'md' | 'lg'; fallback?: 'sm' | 'md' | 'lg' }) {
  return <span data-size-probe={useResolvedFieldSize(props.size, props.fallback)} />
}
const url = (fieldProps: Record<string, unknown>, child: React.ReactNode) => <Field {...fieldProps}><FieldLabel>網址</FieldLabel>{child}</Field>
const body = (child: React.ReactNode) => <PopoverBody>{child}</PopoverBody>
const cell = (child: React.ReactNode) => <FieldSurfaceSizeProvider size="lg">{child}</FieldSurfaceSizeProvider>
const table = (size: 'sm' | 'md' | 'lg', child: React.ReactNode) => <DataTable size={size} columns={[{ id: 'score', header: '平均評分', cell: () => child }]} data={[{ id: 'p1' }]} />
const sizeCases: Record<string, React.ReactNode> = {
  'region:probe': body(<SizeProbe />),
  'region:probeFallbackMd': body(<SizeProbe fallback="md" />),
  'region:probeExplicitMd': body(<SizeProbe size="md" />),
  'region:fieldProbe': body(url({}, <SizeProbe />)),
  'region:fieldExplicitMdProbe': body(url({ size: 'md' }, <SizeProbe />)),
  'footer:probeFallbackMd': <PopoverFooter><SizeProbe fallback="md" /></PopoverFooter>,
  'region:cellLgProbe': body(cell(<SizeProbe />)),
  'region:cellLgFieldProbe': body(cell(url({}, <SizeProbe />))),
  'region:boundaryProbe': body(<FieldSurfaceSizeBoundary><SizeProbe /></FieldSurfaceSizeBoundary>),
  'region:boundaryProbeFallbackMd': body(<FieldSurfaceSizeBoundary><SizeProbe fallback="md" /></FieldSurfaceSizeBoundary>),
  'region:boundaryFieldProbe': body(<FieldSurfaceSizeBoundary>{url({}, <SizeProbe />)}</FieldSurfaceSizeBoundary>),
  'region:cellLgBoundaryProbe': body(cell(<FieldSurfaceSizeBoundary><SizeProbe /></FieldSurfaceSizeBoundary>)),
  // 表格的自訂格(情境:商品清單的「平均評分」那一格)
  'customCell:smProbe': table('sm', <SizeProbe />),
  'customCell:mdProbe': table('md', <SizeProbe />),
  'customCell:lgProbe': table('lg', <SizeProbe />),
  'customCell:lgProbeExplicitSm': table('lg', <SizeProbe size="sm" />),
  'customCell:lgProbeFallbackMd': table('lg', <SizeProbe fallback="md" />),
  'customCell:lgFieldProbe': table('lg', url({}, <SizeProbe />)),
  'customCell:lgBoundaryProbe': table('lg', <FieldSurfaceSizeBoundary><SizeProbe /></FieldSurfaceSizeBoundary>),
  'customCell:regionLgProbe': body(table('lg', <SizeProbe />)),
  'customCell:regionMdProbe': body(table('md', <SizeProbe />)),
  'customCell:regionLgProbeFallbackMd': body(table('lg', <SizeProbe fallback="md" />)),
  'customCell:regionLgFieldProbe': body(table('lg', url({}, <SizeProbe />))),
  ...Object.fromEntries((['sm', 'md', 'lg'] as const).flatMap((size) => [
    ['customCell:' + size + 'Rating', table(size, <span data-control-probe=""><Rating readOnly value={4.7} count={128} aria-label="平均評分 4.7 星" /></span>)],
    ['customCell:' + size + 'Input', table(size, <span data-control-probe=""><Input aria-label="商品名稱" defaultValue="藍牙耳機" /></span>)],
    ['customCell:' + size + 'Select', table(size, <span data-control-probe=""><Select aria-label="國家" options={[{ value: 'tw', label: '台灣' }]} value="tw" onChange={() => {}} /></span>)],
  ])),
  // 標頭區域(情境:專案頁頁首的「分享」、對話框標題列的「複製連結」)
  'header:chromeProbeFallbackMd': <ChromeHeader>專案總覽<SizeProbe fallback="md" /></ChromeHeader>,
  'header:chromeLeadingRailProbe': <ChromeHeader leadingRail={<SizeProbe fallback="md" />}>專案總覽</ChromeHeader>,
  'header:chromeTabsSlotProbe': <ChromeHeader tabsSlot={<SizeProbe fallback="md" />}>專案總覽</ChromeHeader>,
  'header:chromeExplicitMdProbe': <ChromeHeader>專案總覽<SizeProbe size="md" /></ChromeHeader>,
  'header:chromeFieldProbe': <ChromeHeader>{url({}, <SizeProbe />)}</ChromeHeader>,
  'header:surfaceProbe': <SurfaceHeader><SizeProbe /></SurfaceHeader>,
  'header:surfaceActionsProbeFallbackMd': <SurfaceHeader actions={<SizeProbe fallback="md" />}>分享專案</SurfaceHeader>,
  'header:surfaceTabsSlotProbe': <SurfaceHeader tabsSlot={<SizeProbe fallback="md" />}>分享專案</SurfaceHeader>,
  'header:surfaceBoundaryProbe': <SurfaceHeader><FieldSurfaceSizeBoundary><SizeProbe /></FieldSurfaceSizeBoundary></SurfaceHeader>,
}
// 組給的排法(ORIENTATION_TABLE;情境:通知設定的「收件人」,旁邊的對話框裡是「新增收件人」的表單)
const recipient = (fieldProps: Record<string, unknown> = {}) => <Field {...fieldProps}><FieldLabel>收件人</FieldLabel><Input value="陳美玲" onChange={() => {}} /></Field>
const orientationCases: Record<string, React.ReactNode> = {
  'orientation:default': <FieldGroup>{recipient()}</FieldGroup>,
  'orientation:group': <FieldGroup orientation="horizontal">{recipient()}</FieldGroup>,
  'orientation:fieldOwnFirst': <FieldGroup orientation="horizontal">{recipient({ orientation: 'vertical' })}</FieldGroup>,
  'orientation:nestedGroup': <FieldGroup orientation="horizontal"><FieldGroup>{recipient()}</FieldGroup></FieldGroup>,
  'orientation:nestedGroupOwnFirst': <FieldGroup orientation="horizontal"><FieldGroup orientation="vertical">{recipient()}</FieldGroup></FieldGroup>,
  'orientation:overlayInside': <FieldGroup orientation="horizontal"><FieldSurfaceSizeBoundary><FieldGroup>{recipient()}</FieldGroup></FieldSurfaceSizeBoundary></FieldGroup>,
}
const valueField = (fieldProps: Record<string, unknown>, child: React.ReactNode) => <Field {...fieldProps}><FieldLabel>完成度(%)</FieldLabel>{child}</Field>
// 產品把選項包成自己的元件(字由自己的對照表給)
const VIEW_NAMES: Record<string, string> = { list: '清單', board: '看板' }
const ViewOption = ({ value }: { value: string }) => <SegmentedControlItem value={value}>{VIEW_NAMES[value]}</SegmentedControlItem>
const COUNTRIES = [{ value: 'tw', label: '台灣' }, { value: 'jp', label: '日本' }]
const valueCases: Record<string, React.ReactNode> = {
  'submit:sliderReadonly': valueField({ mode: 'readonly' }, <Slider name="progress" defaultValue={[30]} />),
  'submit:sliderRangeReadonly': valueField({ mode: 'readonly' }, <Slider name="price" value={[20, 60]} />),
  'submit:sliderView': valueField({ mode: 'view' }, <Slider name="progress" value={[30]} />),
  'submit:sliderReadonlyDisabled': valueField({ mode: 'readonly' }, <Slider name="progress" value={[30]} disabled />),
  'submit:sliderReadonlyNoName': valueField({ mode: 'readonly' }, <Slider value={[30]} />),
  // 可以改時送得出的,唯讀照送、停用不送
  'submit:checkboxReadonly': valueField({ mode: 'readonly' }, <Checkbox name="agree" defaultChecked />),
  'submit:checkboxOffReadonly': valueField({ mode: 'readonly' }, <Checkbox name="agree" />),
  'submit:switchReadonly': valueField({ mode: 'readonly' }, <Switch name="notify" defaultChecked />),
  'submit:radioReadonly': valueField({ mode: 'readonly' }, <RadioGroup name="way" defaultValue="mail"><RadioGroupItem value="mail" label="電子郵件" /></RadioGroup>),
  'submit:numberReadonly': valueField({ mode: 'readonly' }, <NumberInput name="count" value={3} onChange={() => {}} />),
  'submit:selectReadonly': valueField({ mode: 'readonly' }, <Select name="country" value="tw" options={COUNTRIES} />),
  'submit:selectTagReadonly': valueField({ mode: 'readonly' }, <Select name="country" display="tag" value="tw" options={COUNTRIES} />),
  'submit:personReadonly': valueField({ mode: 'readonly' }, <PeoplePicker name="owner" people={[{ name: '陳美玲' }]} value="陳美玲" />),
  'submit:checkboxDisabled': valueField({ disabled: true }, <Checkbox name="agree" defaultChecked />),
  'submit:selectDisabled': valueField({ disabled: true }, <Select name="country" value="tw" options={COUNTRIES} />),
  // 名單有同名的人:唯讀送的跟可以改時同一個編號,不是姓名
  'submit:personSameNameReadonly': valueField({ mode: 'readonly' }, <PeoplePicker name="owner" people={[{ id: 'u-1', name: '王小明' }, { id: 'u-9', name: '王小明' }]} value={{ id: 'u-9', name: '王小明' }} />),
  // 明寫唯讀又停用:畫面照唯讀,值照停用不送
  'submit:selectReadonlyDisabled': valueField({ mode: 'readonly' }, <Select name="country" mode="readonly" disabled value="tw" options={COUNTRIES} />),
  'submit:personReadonlyDisabled': valueField({ mode: 'readonly' }, <PeoplePicker name="owner" mode="readonly" disabled people={[{ name: '陳美玲' }]} value="陳美玲" />),
  'submit:numberReadonlyDisabled': valueField({ mode: 'readonly' }, <NumberInput name="count" mode="readonly" disabled value={3} onChange={() => {}} />),
  'submit:radioReadonlyDisabled': valueField({ mode: 'readonly' }, <RadioGroup name="way" mode="readonly" disabled defaultValue="mail"><RadioGroupItem value="mail" label="電子郵件" /></RadioGroup>),
  'text:radioDirect': valueField({ mode: 'readonly' }, <RadioGroup value="mail"><RadioGroupItem value="mail" label="電子郵件" /><RadioGroupItem value="sms" label="簡訊" /></RadioGroup>),
  'text:segmentedDirect': valueField({ mode: 'readonly' }, <SegmentedControl value="board"><SegmentedControlItem value="list">清單</SegmentedControlItem><SegmentedControlItem value="board">看板</SegmentedControlItem></SegmentedControl>),
  'text:segmentedIconOnly': valueField({ mode: 'view' }, <SegmentedControl iconOnly value="board"><SegmentedControlItem value="list" startIcon={List} aria-label="清單" /><SegmentedControlItem value="board" startIcon={Columns3} aria-label="看板" /></SegmentedControl>),
  'text:segmentedNoValue': valueField({ mode: 'readonly' }, <SegmentedControl><ViewOption value="list" /></SegmentedControl>),
}
// 送出去的內容:只顯示值或停用的那一格沒畫出來 = 沒量到
const submitted = (html: string) => !/data-field-slot="control".*(?:data-field-mode="(?:readonly|view|disabled)"|role="checkbox")/s.test(html) ? null : [...html.matchAll(/<input[^>]*>/g)].map((m) => m[0]).filter((tag) => !/\\sdisabled=""/.test(tag))
  .map((tag) => (tag.match(/\\sname="([^"]*)"/)?.[1] ?? '(沒有名稱)') + '=' + (tag.match(/\\svalue="([^"]*)"/)?.[1] ?? '')).join('&')
// 看得到的字:只顯示值的那一格到結尾,標籤剝掉(標籤文字在它前面)
const shownText = (html: string) => { const slot = html.indexOf('data-field-slot="control"'); const at = slot < 0 ? -1 : html.indexOf('data-field-mode=', slot); return at < 0 ? null : html.slice(html.indexOf('>', at) + 1).replace(/<[^>]*>/g, '') }
for (const [name, C] of Object.entries(controls)) {
  cases[name + ':fieldDefault'] = field({}, C({}))
  cases[name + ':fieldDefaultReadOnly'] = field({}, C({ readOnly: true }))
  cases[name + ':fieldEditReadOnly'] = field({ mode: 'edit' }, C({ readOnly: true }))
}
const site = [{ value: 'tpe', label: '台北倉' }, { value: 'khh', label: '高雄倉' }], noop = () => {}
const both = { mode: 'edit', disabled: true } as const
for (const [name, el] of Object.entries({
  ...Object.fromEntries(Object.entries(controls).map(([k, C]) => [k, C(both)])), DatePicker: <DatePicker value="2026-07-05" onChange={noop} {...both} />, DatePickerTypeable: <DatePicker typeable value="2026-07-05" onChange={noop} {...both} />,
  DatePickerRange: <DatePicker.Range value={['2026-07-05', '2026-07-09']} onChange={noop} {...both} />, TimePicker: <TimePicker value="09:30" onChange={noop} {...both} />,
  Select: <Select options={site} value="tpe" onChange={noop} {...both} />, Combobox: <Combobox options={site} value={['tpe']} onChange={noop} {...both} />,
  PeoplePicker: <PeoplePicker people={[{ id: 'chen', name: '陳怡君' }]} value={{ id: 'chen', name: '陳怡君' }} onChange={noop} {...both} />,
})) cases[name + ':fieldDisabledExplicitEdit'] = field({}, el)
for (const [name, C] of Object.entries({ Checkbox, Switch })) {
  cases[name + ':fieldDefaultReadOnly'] = field({}, <C checked readOnly />)
  cases[name + ':fieldDisabledReadOnly'] = field({ disabled: true }, <C checked readOnly />)
  cases[name + ':fieldReadOnlyExplicitEdit'] = field({}, <C checked readOnly mode="edit" />)
  cases[name + ':fieldDisabledExplicitEdit'] = field({}, <C checked disabled mode="edit" />)
  cases[name + ':fieldDisabledReadOnlyExplicitEdit'] = field({}, <C checked disabled readOnly mode="edit" />)
  // 設定清單的一列:不在 Field 裡、自己帶標籤
  cases[name + ':standaloneReadOnlyExplicitEdit'] = <C checked readOnly mode="edit" label="到期前提醒" />
  cases[name + ':standaloneExplicitEdit'] = <C checked mode="edit" label="到期前提醒" />
}
cases['Rating:fieldDisabledReadOnly'] = field({ disabled: true }, <Rating value={4} readOnly />)
cases['Rating:fieldDisabled'] = field({ disabled: true }, <Rating value={4} onChange={() => {}} />)
// Rating 沒有 data-field-mode:星列(data-rating-stars)= 可以點的那一種畫法,沒有星列的 = 唯讀的精簡版;停用時兩種都淡化並宣告 aria-disabled
const ratingMode = (html: string) => {
  const tag = html.match(/<div[^>]*role="(?:img|slider)"[^>]*>/)?.[0]
  return !tag || !/aria-disabled="true"/.test(tag) || !tag.includes('opacity-disabled') ? null : tag.includes('data-rating-stars') ? 'disabled' : 'readonly'
}
// 工單的「附件」:標籤與錯誤狀態由 Field 給
const attachment = (fieldProps: Record<string, unknown>, props: Record<string, unknown>) => <Field invalid {...fieldProps}><FieldLabel>附件</FieldLabel><FileUpload {...props} /></Field>
for (const variant of ['dropzone', 'button'] as const) {
  cases['FileUpload:' + variant + ':fieldDefault'] = attachment({}, { variant })
  cases['FileUpload:' + variant + ':fieldDisabled'] = attachment({ disabled: true }, { variant })
  cases['FileUpload:' + variant + ':fieldDisabledExplicitEnabled'] = attachment({ disabled: true }, { variant, disabled: false })
}
// FileUpload 的觸發元件(拖放區 div role=button / 按鈕):停用狀態 + 少接了 Field 的哪幾項(空字串 = 都接了)
const uploadTrigger = (html: string) => {
  const tag = html.match(/<(?:button|div role="button"|div[^>]*role="button")[^>]*>/)?.[0]
  if (!tag) return null
  const attr = (name: string) => tag.match(new RegExp('\\\\s' + name + '="([^"]*)"'))?.[1]
  const id = attr('id')
  const names = (attr('aria-labelledby') ?? '').split(' ')
  const missing = [
    !(id && html.includes(' for="' + id + '"')) && 'id',
    // 名稱 = 欄位標籤 + 觸發外觀自己的字(包著字的那一層;念出來對不對由 field-label-binding-invariant 保證(六)量)
    !(names.length === 2 && names[0] === html.match(/<label[^>]*\\sid="([^"]*)"/)?.[1] && html.includes(' id="' + names[1] + '"')) && 'aria-labelledby',
    attr('aria-invalid') !== 'true' && 'aria-invalid',
  ].filter(Boolean)
  return { mode: /\\sdisabled=""/.test(tag) || attr('aria-disabled') === 'true' ? 'disabled' : 'edit', wired: missing.join(' / ') }
}
// 組給的標籤欄寬(LABEL_WIDTH_TABLE;同一個情境,都是標籤在左)
const labelWidthCases: Record<string, React.ReactNode> = {
  'labelWidth:group': <FieldGroup orientation="horizontal" labelWidth={120}>{recipient()}</FieldGroup>,
  'labelWidth:nestedGroup': <FieldGroup orientation="horizontal" labelWidth={120}><FieldGroup>{recipient()}</FieldGroup></FieldGroup>,
  'labelWidth:nestedGroupOwnFirst': <FieldGroup orientation="horizontal" labelWidth={120}><FieldGroup labelWidth={200}>{recipient()}</FieldGroup></FieldGroup>,
  'labelWidth:nestedGroupContentSized': <FieldGroup orientation="horizontal" labelWidth="fit-content(160px)"><FieldGroup>{recipient()}</FieldGroup></FieldGroup>,
  'labelWidth:overlayInside': <FieldGroup orientation="horizontal" labelWidth={120}><FieldSurfaceSizeBoundary><FieldGroup orientation="horizontal">{recipient()}</FieldGroup></FieldSurfaceSizeBoundary></FieldGroup>,
}
// 布林控件的按鈕自己說的狀態
const toggleMode = (html: string) => {
  const tag = html.match(/<button[^>]*role="(?:checkbox|switch)"[^>]*>/)?.[0]
  return !tag ? null : /\\sdisabled=""/.test(tag) ? 'disabled' : /aria-readonly="true"/.test(tag) ? 'readonly' : 'edit'
}
const out: Record<string, { mode: string | null; wired?: string; nativeReadonly: boolean; size?: string | null; orientation?: string | null; labelWidth?: string | null; shown?: string | null }> = {}
for (const [key, el] of Object.entries(cases)) {
  const html = renderToStaticMarkup(<TooltipProvider>{el}</TooltipProvider>)
  const slot = html.indexOf('data-field-slot="control"')
  const mode = /^(?:Checkbox|Switch):standalone/.test(key) ? toggleMode(html) : slot < 0 ? null : (html.slice(slot).match(/data-field-mode="([^"]*)"/)?.[1] ?? (key.startsWith('Rating:') ? ratingMode(html) : toggleMode(html)))
  const marked = /^(?!Checkbox|Switch).*:fieldDisabledExplicitEdit$/.test(key) && slot >= 0 && /\\saria-disabled="true"|\\sdisabled=""/.test(html.slice(slot))
  const upload = key.startsWith('FileUpload:') ? uploadTrigger(html) : null
  out[key] = { mode: marked ? mode + ' 卻標成停用' : mode, ...upload, nativeReadonly: /<(input|textarea)[^>]*\\sreadonly=""/i.test(html), ...(key.startsWith('Slider:') ? { size: sliderSize(html) } : {}) }
}
for (const [key, el] of Object.entries(sizeCases)) {
  const html = renderToStaticMarkup(<TooltipProvider>{el}</TooltipProvider>)
  const control = html.split('data-control-probe')[1]?.match(/data-size="(sm|md|lg)"|\\bh-field-(sm|md|lg)\\b/)
  const sizes = control ? [control[1] ?? control[2]] : [...html.matchAll(/data-size-probe="([^"]*)"/g)].map((m) => m[1])
  out[key] = { mode: null, nativeReadonly: false, size: sizes.length === 1 ? sizes[0] : null }
}
for (const [key, el] of Object.entries(orientationCases)) {
  const html = renderToStaticMarkup(<TooltipProvider>{el}</TooltipProvider>)
  out[key] = { mode: null, nativeReadonly: false, orientation: html.match(/data-field-orientation="([^"]*)"/)?.[1] ?? null }
}
for (const [key, el] of Object.entries(labelWidthCases)) {
  const html = renderToStaticMarkup(<TooltipProvider>{el}</TooltipProvider>)
  const root = html.match(/<div[^>]*data-field-orientation=[^>]*>/)?.[0]
  out[key] = { mode: null, nativeReadonly: false, labelWidth: root ? (root.match(/grid-template-columns:(\\S+) minmax/)?.[1] ?? '') : null }
}
for (const [key, el] of Object.entries(valueCases)) {
  const html = renderToStaticMarkup(<TooltipProvider>{el}</TooltipProvider>)
  out[key] = { mode: null, nativeReadonly: false, shown: key.startsWith('submit:') ? submitted(html) : shownText(html) }
}
process.stdout.write(JSON.stringify(out))
`

/** 浮層內容的根(Radix 的 Content;不浮起來的三種不算)、不必掛邊界的檔與理由 */
const OVERLAY_ROOT = /<(?!Tabs|Collapsible|Accordion)\w+Primitive\.(?:Sub)?Content\b/
const NO_BOUNDARY = {
  'Tooltip/tooltip.tsx': '只放文字,沒有控件',
  'HoverCard/hover-card.tsx': '內容自己是一塊區域(REGION_SITES)',
  'DropdownMenu/dropdown-menu.tsx': '主選單與子選單的內容都經 dropdown-menu-rows.tsx 的 MenuBody',
}
/** 純函式:[相對 components 的路徑, 去註解的程式] → 沒登記的浮層 / 區域與過期的例外。新浮層不用先列名單就會被點名 */
export function judgeUnlistedSites(files) {
  const failures = []
  const roots = new Set()
  for (const [file, code] of files) {
    if (OVERLAY_ROOT.test(code)) roots.add(file)
    if (OVERLAY_ROOT.test(code) && !(file in BOUNDARY_SITES) && !(file in NO_BOUNDARY)) failures.push(`${file}: 畫了浮層內容的根,卻沒登記 —— 內容包 <FieldSurfaceSizeBoundary> 並列進 BOUNDARY_SITES(不必包的寫進 NO_BOUNDARY)`)
    if (code.includes('<FieldSurfaceSizeBoundary>') && !(file in BOUNDARY_SITES)) failures.push(`${file}: 用了 <FieldSurfaceSizeBoundary>,BOUNDARY_SITES 沒列`)
    if (/<HeaderSizeRegion>|<FieldSurfaceSizeProvider\b[^>]*kind="region"/.test(code) && !(file in REGION_SITES)) failures.push(`${file}: 給了區域預設尺寸,REGION_SITES 沒列`)
  }
  for (const file of Object.keys(NO_BOUNDARY)) if (!roots.has(file)) failures.push(`${file}: NO_BOUNDARY 過期(已經不畫浮層內容的根)`)
  return failures
}

/** 各浮層檔(行註解與 JSX / 區塊註解剝掉)裡 `<FieldSurfaceSizeBoundary>` 開頭標籤的處數;讀不到的檔不放(判定記成儀器) */
function countBoundarySites() {
  const counts = {}
  for (const file of Object.keys(BOUNDARY_SITES)) {
    const fp = join(COMPONENTS, file)
    if (!existsSync(fp)) continue
    const code = codeOnly(readFileSync(fp, 'utf8'))
    counts[file] = code.split('<FieldSurfaceSizeBoundary>').length - 1
  }
  return counts
}

/** 各檔(註解剝掉)裡 REGION_SITES 那個標籤的處數;讀不到的檔不放(判定記成儀器) */
function countRegionSites() {
  const counts = {}
  for (const [file, { tag }] of Object.entries(REGION_SITES)) {
    const fp = join(COMPONENTS, file)
    if (!existsSync(fp)) continue
    const code = codeOnly(readFileSync(fp, 'utf8'))
    counts[file] = code.split(tag).length - 1
  }
  return counts
}

/** 打包 → node 執行 → { 格: { mode, nativeReadonly } };任何一步失敗 = 儀器失效 */
async function measureModeTable() {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: MODE_PROBE, harnessName: 'field-mode-table-probe.tsx', platform: 'node', format: 'cjs' })
  const dir = mkdtempSync(join(tmpdir(), 'field-mode-table-'))
  if (!dir || !existsSync(dir)) throw new InstrumentError('mkdtemp 失敗(回空)')
  let run
  try {
    const file = join(dir, 'probe.cjs')
    writeFileSync(file, code)
    run = spawnSync(process.execPath, [file], { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, env: { ...process.env, NODE_PATH: join(REPO_ROOT, 'node_modules') } })
  } finally { rmSync(dir, { recursive: true, force: true }) }
  if (run.status !== 0) throw new InstrumentError(`探針執行失敗:${String(run.stderr).split('\n').find((l) => l.trim() && !l.includes('trust settings')) ?? '(沒有輸出)'}`)
  try { return JSON.parse(run.stdout.trim()) } catch { throw new InstrumentError('探針沒有輸出 JSON') }
}

// Check 3 量不到(打包 / 執行失敗、某格沒量到)= 儀器失效:印 INSTRUMENT-FAIL;Check 1 / 1b / 2 有命中時仍以它們的裁決 exit 1
// (例:配對測試把 fieldCtx.size 注入 Badge,Badge 也被打包進探針,探針會先在載入時丟錯 —— 不能讓儀器失效蓋掉 grep 的裁決)
let modeFailures = []
let modeInstrument = null
try {
  const measured = await measureModeTable()
  const unitCode = sourceFiles(['packages/design-system/src/components', 'packages/design-system/src/patterns'], isComponentCode)
    .map((path) => [relative(COMPONENTS, join(REPO_ROOT, path)), codeOnly(readFileSync(join(REPO_ROOT, path), 'utf8'))])
  const judged = [...judgeUnlistedSites(unitCode), ...judgeModeTable(measured), ...judgeSizeTable(measured), ...judgeBoundarySites(countBoundarySites()), ...judgeRegionSites(countRegionSites()), ...judgeOrientationTable(measured), ...judgeLabelWidthTable(measured), ...judgeValueTable(measured)]
  const gaps = judged.filter((f) => f.endsWith('(儀器)'))
  if (gaps.length) modeInstrument = `有格沒量到:${gaps.join(';')}`
  else modeFailures = judged
} catch (error) {
  if (!(error instanceof InstrumentError)) throw error
  modeInstrument = error.message
}
const grepFail = v1.length || v1b.length || scatteredSize.length || scatteredCascade.length
if (modeInstrument) console.error(`INSTRUMENT-FAIL Check 3(mode 判定表):${modeInstrument}`)
if (modeInstrument && !grepFail) process.exit(2)

const fail = grepFail || modeFailures.length
if (fail) {
  if (v1.length) { console.error('❌ fieldWrapperStyles 控件未呼叫 size/mode resolver:'); v1.forEach((x) => console.error('   - ' + x)) }
  if (v1b.length) { console.error('❌ 有 view/readonly branch 卻沒走 useResolvedFieldMode(<Field mode> 不會 cascade):'); v1b.forEach((x) => console.error('   - ' + x)) }
  if (scatteredSize.length) { console.error('❌ 散落直讀 fieldCtx.size(應走 useResolvedFieldSize):'); scatteredSize.forEach((x) => console.error('   - ' + x)) }
  if (scatteredCascade.length) { console.error('❌ 散落直讀 fieldCtx.mode/disabled(應走 useResolvedFieldMode / useResolvedFieldDisabled):'); scatteredCascade.forEach((x) => console.error('   - ' + x)) }
  if (modeFailures.length) { console.error('❌ mode / size 解析不照規格(field-controls.spec.md 表 mode 列 +「原生屬性與 mode」、size 列;判定表 MODE_TABLE / SIZE_TABLE):'); modeFailures.forEach((x) => console.error('   - ' + x)) }
  console.error('\n   修:改用 field-context.ts 的 useResolvedFieldSize / useResolvedFieldMode({ mode, disabled, readOnly }) / useResolvedFieldDisabled(prop)。')
  console.error('   SSOT:components/Field/field-context.ts + field-controls.spec.md「Field context cascade — SSOT」。')
  process.exit(1)
}
console.log(`✓ Field cascade-resolve gate:${checked} 個 fieldWrapperStyles 控件全呼叫 size+mode resolver;view/readonly-branch 控件全走 useResolvedFieldMode;0 散落 fieldCtx.size/mode/disabled(cascade SSOT 統一);mode 判定表 ${Object.keys(MODE_TABLE).length} 格 + Slider size ${Object.keys(SIZE_TABLE).length} 格 + 所在區域 size ${Object.keys(REGION_SIZE_TABLE).length} 格 + 浮層邊界 ${Object.keys(BOUNDARY_SITES).length} 檔 + 區域 ${Object.keys(REGION_SITES).length} 檔 + 組給的排法 ${Object.keys(ORIENTATION_TABLE).length} 格 + 組給的標籤欄寬 ${Object.keys(LABEL_WIDTH_TABLE).length} 格 + 只顯示值 ${Object.keys(VALUE_TABLE).length} 格全符合`)
