#!/usr/bin/env node
// meta-test for check-field-cascade-resolve — 注入已知違規 → gate 必 exit 1 → 還原(PNG P4.3 gate-meta-test 家族)
//
// Gate 掃 packages/design-system/src/components/**.tsx(排除 /Field/、stories、test),偵測 Field cascade
// resolver 漏接。本 meta-test 注入 Check 2a 違規:在乾淨控件裡散落直讀 `fieldCtx.size`(該走 useResolvedFieldSize)。
// 這是 gate 真正設計要抓的「散落直讀 fieldCtx.size/mode/disabled」pattern。
// 2026-11-20 起由 ci.yml verify-static 直呼(knowledge-prune WP-21),原本只在夜間 harness 跑。
//
// 2026-12-10(BL-364):加第二個突變 —— field-context.ts useResolvedFieldMode 第 3 步改回收 Field 的 'edit'(BL-364 前的
// `if (fieldCtx?.mode) return fieldCtx.mode`),閘的 Check 3 必須 exit 1 且指名 Field 預設 + 原生 readOnly 的那幾格(不只看結束碼)。
//
// @gate-contract
//   保證: check-field-cascade-resolve.mjs 在該紅的時候會紅 —— (1) 在 Badge(0 筆 fieldCtx 引用)末尾注入一行直讀 fieldCtx.size,
//         閘必須 exit 1 且「散落直讀」指名 Badge;(2) field-context.ts 的 mode 解析改回 BL-364 前的序,閘必須 exit 1 且輸出指名
//         probe:fieldDefaultReadOnly 與 Input:fieldDefaultReadOnly;注入前與每次還原後同一支閘都必須 exit 0
//         (3) 2026-12-10 BL-381 L-30:Badge 末尾注入一個讀 Field context、有 `=== 'view'` 分支卻不呼叫 useResolvedFieldMode 的函式,
//         閘必須 exit 1 且 Check 1b 指名 Badge(舊正規式只認 'display' / 'readonly',這一格修前是綠的);
//         (4) 2026-12-10 BL-381 M-02:slider.tsx 改回只看自己的 size prop,閘必須 exit 1 且指名 Slider:fieldSm
//         (5) 2026-12-18:field-context.ts 的 FieldSurfaceSizeBoundary 不再跳過區域(從 PopoverBody 打開的浮層會吃到 sm),閘必須 exit 1 且指名
//         region:boundaryProbe;(5b) 2026-12-26 BL-1228:表格的列區不給自訂格尺寸 / 浮層邊界放行它 / 有傳 fallback 的控件看不穿它,閘必須 exit 1 且
//         各自指名 customCell:lgProbe / customCell:lgBoundaryProbe / customCell:regionLgProbeFallbackMd;(6) dialog.tsx 拿掉內容根的 <FieldSurfaceSizeBoundary>,閘必須 exit 1 且指名 Dialog/dialog.tsx;
//         (7) 2026-12-20:chrome-header.tsx 的 HeaderSizeRegion 只回 children,閘必須 exit 1 且指名 header:surfaceProbe;
//         (8) hover-card.tsx 內容根不再給區域,閘必須 exit 1 且指名 HoverCard/hover-card.tsx;
//         (9) BL-413:checkbox.tsx 的唯讀改回「readOnly || 解析結果」,閘必須 exit 1 且指名 Checkbox:fieldDisabledReadOnly;
//         Checkbox / Switch 改成只看解析結果,閘必須 exit 1 且指名明寫 mode="edit" 又寫 readOnly 的那一格;
//         (1b) 同一種違規寫在 'image/*' 與網址字串後面,閘也必須照樣指名 Badge(BL-817 同族);
//         (10) 2026-12-22:FileUpload 改回只看自己的 disabled / 觸發元件不接 Field,閘必須 exit 1 且指名 FileUpload 那幾格
//         (11) 2026-12-24:浮層邊界不清掉組給的排法 / Field 不看組給的排法,閘必須 exit 1 且指名 orientation:overlayInside / orientation:group
//         (12) 2026-12-24:滑桿唯讀時不放隱形 input / 區間的名稱少了 [],閘必須 exit 1 且指名 submit: 那幾格
//         (13) 2026-12-25:唯讀時不補隱形 input,閘必須 exit 1 且指名勾選那一格;明寫唯讀又停用照送、同名的人送姓名,各自指名那一格
//         (14) 2026-12-25:內層的組不沿用外層寫死的標籤欄寬 / 浮層邊界不清掉它,閘必須 exit 1 且指名 labelWidth:nestedGroup / labelWidth:overlayInside
//         (15) 2026-12-27:Switch / Checkbox(唯讀灰框經共用畫法拿到)不呼叫 useResolvedFieldSize,閘必須 exit 1 且 Check 1 指名那一個檔
//   紅: 現況就紅(repo 已有真違規)、任一注入後閘仍 exit 0 或沒指名該指名的格(偵測失效)、突變錨點沒命中剛好一次、或還原後不綠
//       → 印出是哪一步並 exit 1
//   綠: 每一步都照預期時 exit 0;注入的檔在 finally 寫回原文,跑完 git status 不變;只讀寫上面那幾個檔,不讀時間,重複跑結果相同
import { runGateBaseline } from '../../../lib/gate-selftest-meta.mjs'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const GATE_ARGS = ['scripts/gates/static/check-field-cascade-resolve.mjs']
const runFull = () => {
  const r = spawnSync(process.execPath, ['--', ...GATE_ARGS], { stdio: 'pipe', encoding: 'utf8' })
  return { status: r.status ?? 1, output: `${r.stdout}${r.stderr}` }
}
const run = () => runFull().status
let ok = true

// 1) 現況必 PASS
runGateBaseline(GATE_ARGS.slice())

// 2) 注入違規 → 必 FAIL → 還原
//    target = 乾淨的非-Field 控件(Badge:0 fieldCtx 引用);注入一行 code 直讀 fieldCtx.size 觸發 Check 2a scatteredSize。
const target = 'packages/design-system/src/components/Badge/badge.tsx'
const orig = readFileSync(target, 'utf8')
// 寫在不會被呼叫的函式裡:寫在模組最外層的話,探針一載入就當掉,gate 紅的是「跑不起來」而不是抓到違規
const SCATTERED_PROBE = '\nexport function _cascadeResolveMetaTestProbe(fieldCtx: { size: string }) { return fieldCtx.size }\n'
const caughtScattered = (r) => r.status === 1 && r.output.includes('散落直讀 fieldCtx.size') && r.output.includes('Badge/badge.tsx')
try {
  writeFileSync(target, orig + SCATTERED_PROBE)
  const r = runFull()
  if (!caughtScattered(r)) { console.error(`✗ 注入違規後 gate 應 exit 1 並印「散落直讀」指名 Badge,實際 ${r.status}(detection 失效):\n${r.output}`); ok = false }
  else console.log('✓ 注入違規被抓,指名 Badge')
} finally {
  writeFileSync(target, orig)
}

// 3) 還原後必 PASS
if (run() !== 0) { console.error('✗ 還原後應 PASS'); process.exit(1) }

// 3a) 註解記號在字串裡、違規寫在後面(BL-817 同族;以前從字串裡的 // 切斷、或從 /* 一路剝到下一個註解結尾,兩種都看不到)→ 必 FAIL
try {
  writeFileSync(target, `${orig}\nconst _probeAccept = 'image/*'; const _probeUrl = 'https://x.co//a'; ${SCATTERED_PROBE.trim()}\n/* 說明 */\n`)
  const r = runFull()
  if (!caughtScattered(r)) { console.error(`✗ 字串裡有註解記號、違規在後面時 gate 應 exit 1 並印「散落直讀」指名 Badge,實際 ${r.status}:\n${r.output}`); ok = false }
  else console.log('✓ 字串裡有註解記號、違規在後面也抓得到')
} finally {
  writeFileSync(target, orig)
}

// 3b) 注入「讀 Field context + 'view' 分支 + 不走 useResolvedFieldMode」→ Check 1b 必指名 Badge → 還原(L-30;函式不被呼叫,探針打包照常)
try {
  writeFileSync(target, orig + "\nexport function _cascadeViewBranchMetaTestProbe(mode?: string) { useFieldContext(); return mode === 'view' }\n")
  const r = runFull()
  const named = r.output.includes("有 'view'/'readonly' mode branch") && r.output.includes('Badge/badge.tsx')
  if (r.status !== 1) { console.error(`✗ 注入 view 分支後 gate 應 exit 1,實際 ${r.status}(Check 1b 對 'view' 失明)`); ok = false }
  else if (!named) { console.error('✗ 注入 view 分支後 gate 紅了,但 Check 1b 沒指名 Badge:\n' + r.output); ok = false }
  else console.log("✓ 注入 'view' 分支被 Check 1b 抓到,指名 Badge")
} finally {
  writeFileSync(target, orig)
}
if (run() !== 0) { console.error('✗ view 分支注入還原後應 PASS'); process.exit(1) }

// 4) mode 解析改回 BL-364 前的序(Field 預設 'edit' 排在原生 readOnly 前面)→ Check 3 必 exit 1 並指名那幾格 → 還原
const modeTarget = 'packages/design-system/src/components/Field/field-context.ts'
const modeOrig = readFileSync(modeTarget, 'utf8')
const modeAnchor = "if (fieldCtx?.mode && fieldCtx.mode !== 'edit') return fieldCtx.mode"
const anchorHits = modeOrig.split(modeAnchor).length - 1
if (anchorHits !== 1) { console.error(`✗ 突變錨點在 ${modeTarget} 命中 ${anchorHits} 次(應為 1)—— 原始碼改了,這個突變要跟著改`); process.exit(1) }
try {
  writeFileSync(modeTarget, modeOrig.replace(modeAnchor, 'if (fieldCtx?.mode) return fieldCtx.mode'))
  const r = runFull()
  const named = ['probe:fieldDefaultReadOnly', 'Input:fieldDefaultReadOnly'].filter((cell) => r.output.includes(cell))
  if (r.status !== 1) { console.error(`✗ mode 解析改回舊序後 gate 應 exit 1,實際 ${r.status}(detection 失效)`); ok = false }
  else if (named.length !== 2) { console.error('✗ mode 解析改回舊序後 gate 紅了,但沒指名 probe:fieldDefaultReadOnly / Input:fieldDefaultReadOnly:\n' + r.output); ok = false }
  else console.log('✓ mode 解析改回舊序被抓,指名 ' + named.join('、'))
} finally {
  writeFileSync(modeTarget, modeOrig)
}
if (run() !== 0) { console.error('✗ mode 突變還原後應 PASS'); process.exit(1) }

// 5) Slider 改回只看自己的 size prop(BL-381 M-02 前)→ Check 3 size 表必 exit 1 並指名 Slider:fieldSm → 還原
const sliderTarget = 'packages/design-system/src/components/Slider/slider.tsx'
const sliderOrig = readFileSync(sliderTarget, 'utf8')
const sliderAnchor = 'sliderRootVariants({ size: resolvedSize })'
const sliderHits = sliderOrig.split(sliderAnchor).length - 1
if (sliderHits !== 1) { console.error(`✗ 突變錨點在 ${sliderTarget} 命中 ${sliderHits} 次(應為 1)—— 原始碼改了,這個突變要跟著改`); process.exit(1) }
try {
  writeFileSync(sliderTarget, sliderOrig.replace(sliderAnchor, 'sliderRootVariants({ size })'))
  const r = runFull()
  if (r.status !== 1) { console.error(`✗ Slider 改回只看 prop 後 gate 應 exit 1,實際 ${r.status}(detection 失效)`); ok = false }
  else if (!r.output.includes('Slider:fieldSm')) { console.error('✗ Slider 改回只看 prop 後 gate 紅了,但沒指名 Slider:fieldSm:\n' + r.output); ok = false }
  else console.log('✓ Slider 不跟 Field 尺寸被抓,指名 Slider:fieldSm')
} finally {
  writeFileSync(sliderTarget, sliderOrig)
}
if (run() !== 0) { console.error('✗ Slider 突變還原後應 PASS'); process.exit(1) }

// 6) 區域的邊界失效(2026-12-18)/ 某個浮層沒掛邊界 → Check 3 必 exit 1 並指名那一格 / 那個檔 → 還原
const sizeMutants = [
  // 唯讀灰框經共用畫法拿到的控件,尺寸只看自己的 prop → Check 1 指名那一個檔(只認 fieldWrapperStyles 這個字時,Switch 會整個不被查)
  { file: 'packages/design-system/src/components/Switch/switch.tsx', find: "useResolvedFieldSize(size ?? undefined, 'md')", replace: "(size ?? 'md')", named: 'Switch/switch.tsx', what: 'Switch 不解析 Field 的尺寸' },
  { file: 'packages/design-system/src/components/Checkbox/checkbox.tsx', find: "useResolvedFieldSize(size ?? undefined, 'md')", replace: "(size ?? 'md')", named: 'Checkbox/checkbox.tsx', what: 'Checkbox 不解析 Field 的尺寸' },
  // BL-413:布林控件的唯讀不看解析結果 → 停用的 Field 裡寫 readOnly 又畫成唯讀
  { file: 'packages/design-system/src/components/Checkbox/checkbox.tsx', find: "const effectiveReadOnly = resolvedMode === 'readonly' || (readOnly && resolvedMode === 'edit' && !effectiveDisabled)", replace: "const effectiveReadOnly = readOnly || resolvedMode === 'readonly'", named: 'Checkbox:fieldDisabledReadOnly', what: 'Checkbox 唯讀不看解析順序' },
  // 只看解析結果 → 明寫 mode="edit" 又寫 readOnly 的開關與勾選框點得動
  { file: 'packages/design-system/src/components/Checkbox/checkbox.tsx', find: "const effectiveReadOnly = resolvedMode === 'readonly' || (readOnly && resolvedMode === 'edit' && !effectiveDisabled)", replace: "const effectiveReadOnly = resolvedMode === 'readonly'", named: 'Checkbox:standaloneReadOnlyExplicitEdit', what: 'Checkbox 明寫 edit 時不認 readOnly' },
  { file: 'packages/design-system/src/components/Switch/switch.tsx', find: "const effectiveReadOnly = resolvedMode === 'readonly' || (readOnly && resolvedMode === 'edit' && !effectiveDisabled)", replace: "const effectiveReadOnly = resolvedMode === 'readonly'", named: 'Switch:fieldReadOnlyExplicitEdit', what: 'Switch 明寫 edit 時不認 readOnly' },
  // 明寫 edit 又寫 disabled:看起來可以編輯、讀屏卻念停用(修前)
  { file: 'packages/design-system/src/components/TimePicker/time-picker.tsx', find: '            tabIndex={0}\n', replace: '            tabIndex={0}\n            aria-disabled={disabledProp || undefined}\n', named: 'TimePicker:fieldDisabledExplicitEdit', what: 'TimePicker 明寫 edit 時還標停用' },
  // FileUpload 只看自己的 disabled / 觸發元件不接 Field 的 id 與名稱
  { file: 'packages/design-system/src/components/FileUpload/file-upload.tsx', find: 'const disabled = useResolvedFieldDisabled(disabledProp)', replace: 'const disabled = disabledProp ?? false', named: 'FileUpload:dropzone:fieldDisabled: 期望 disabled', what: 'FileUpload 不跟 Field 停用' },
  { file: 'packages/design-system/src/components/FileUpload/file-upload.tsx', find: 'const fieldA11y = fieldCtx ? {', replace: 'const fieldA11y = false && fieldCtx ? {', named: 'FileUpload:button:fieldDefault: 觸發元件沒接到 Field 的', what: 'FileUpload 觸發元件不接 Field 的 id / 名稱' },
  { file: 'packages/design-system/src/components/Field/field-context.ts', find: "while (value && value.kind !== 'cell') value = value.outer", replace: '', named: 'region:boundaryProbe', what: 'FieldSurfaceSizeBoundary 不跳過區域' },
  // 2026-12-26(BL-1228):表格的自訂格 —— 列區不給尺寸 = 修前;邊界只跳過區域 → 從自訂格打開的對話框跟著表格變;不看穿 → Popover 裡的表格,格子裡的按鈕變大
  { file: 'packages/design-system/src/components/DataTable/data-table.tsx', find: '<FieldSurfaceSizeProvider size={size} kind="content">\n        {rowgroup}\n        <WhileMounted start={watchRowsContainer} />\n      </FieldSurfaceSizeProvider>', replace: '<>{rowgroup}<WhileMounted start={watchRowsContainer} /></>', named: 'customCell:lgProbe', what: '表格的列區不給自訂格尺寸' },
  { file: 'packages/design-system/src/components/Field/field-context.ts', find: "while (value && value.kind !== 'cell') value = value.outer", replace: "while (value && value.kind === 'region') value = value.outer", named: 'customCell:lgBoundaryProbe', what: '浮層邊界放行自訂格的尺寸' },
  { file: 'packages/design-system/src/components/Field/field-context.ts', find: 'fallback === undefined ? nearest : behindContent(nearest)', replace: 'nearest', named: 'customCell:regionLgProbeFallbackMd', what: '不接表格尺寸的控件看不穿自訂格' },
  // 2026-12-24:組給的排法 —— 浮層內容的根不清掉 → 從橫式的組裡打開的對話框表單也變橫式;Field 不看組給的 → 行事曆詳情裡產品自己的欄位退回標籤在上
  { file: 'packages/design-system/src/components/Field/field-context.ts', find: 'React.createElement(FieldGroupOrientationContext.Provider, { value: undefined }, children)', replace: 'children', named: 'orientation:overlayInside', what: '浮層邊界不清掉組給的排法' },
  { file: 'packages/design-system/src/components/Field/field.tsx', find: "orientationProp ?? groupOrientation ?? 'vertical'", replace: "orientationProp ?? 'vertical'", named: 'orientation:group', what: 'Field 不看組給的排法' },
  // 2026-12-25:組給的標籤欄寬 —— 內層的組不沿用外層 → 同一張表單裡,分區內外的標籤欄對不齊;浮層內容的根不清掉 → 對話框表單吃到外面那一頁的寬
  { file: 'packages/design-system/src/components/Field/field.tsx', find: 'labelWidth ?? (isContentSizedLabel(outerLabelWidth) ? undefined : outerLabelWidth)', replace: 'labelWidth', named: 'labelWidth:nestedGroup: 期望「120px」,實際「」', what: '內層的組不沿用外層寫死的標籤欄寬' },
  { file: 'packages/design-system/src/components/Field/field-context.ts', find: 'React.createElement(FieldGroupLabelWidthContext.Provider, { value: undefined }, ', replace: 'React.createElement(React.Fragment, null, ', named: 'labelWidth:overlayInside', what: '浮層邊界不清掉組給的標籤欄寬' },
  // 2026-12-24:只顯示值的滑桿照舊隨原生表單送出
  { file: 'packages/design-system/src/components/Slider/slider.tsx', find: "text={<>{currentValue.join(' – ')}{formInputs}</>}", replace: "text={currentValue.join(' – ')}", named: 'submit:sliderReadonly: 期望「progress=30」,實際「」', what: '滑桿唯讀時不放隱形 input' },
  { file: 'packages/design-system/src/components/Slider/slider.tsx', find: 'currentValue.length > 1 ? `${name}[]` : name', replace: 'name', named: 'submit:sliderRangeReadonly', what: '滑桿區間的名稱少了 []' },
  // 2026-12-25:可以改時送得出的控件,唯讀照送;同名的人送編號;明寫唯讀又停用不送
  { file: 'packages/design-system/src/components/Field/field-wrapper.tsx', find: "return mode === 'readonly' && !disabled && name ?", replace: 'return false && name ?', named: 'submit:checkboxReadonly: 期望「agree=on」,實際「」', what: '唯讀時不補隱形 input' },
  { file: 'packages/design-system/src/components/Field/field-wrapper.tsx', find: "&& !disabled && name ?", replace: '&& name ?', named: 'submit:selectReadonlyDisabled: 期望「」,實際「country=tw」', what: '明寫唯讀又停用照送' },
  { file: 'packages/design-system/src/components/PeoplePicker/people-picker.tsx', find: "resolvedMode !== 'edit' && !submitsReadonly", replace: "resolvedMode !== 'edit'", named: 'submit:personSameNameReadonly: 期望「owner=u-9」,實際「owner=王小明」', what: '同名的人唯讀送姓名' },
  { file: 'packages/design-system/src/components/Dialog/dialog.tsx', find: '<FieldSurfaceSizeBoundary>{children}</FieldSurfaceSizeBoundary>', replace: '{children}', named: 'Dialog/dialog.tsx', what: 'DialogContent 沒掛邊界' },
  // 沒登記的新浮層、沒登記的新區域 → 不用先列名單就被點名
  { file: 'packages/design-system/src/components/Badge/badge.tsx', find: 'const Badge = ', replace: 'export const probePanel = () => <PopoverPrimitive.Content />\nconst Badge = ', named: 'Badge/badge.tsx: 畫了浮層內容的根', what: '沒登記的新浮層' },
  { file: 'packages/design-system/src/components/Badge/badge.tsx', find: 'const Badge = ', replace: 'export const probeRegion = () => <FieldSurfaceSizeProvider size="sm" kind="region" />\nconst Badge = ', named: 'Badge/badge.tsx: 給了區域預設尺寸', what: '沒登記的新區域' },
  // 2026-12-20(BL-689 / BL-688):標頭不再給區域 → 判定表的標頭格紅;HoverCard 內容根不再是區域 → 區域處數紅
  { file: 'packages/design-system/src/patterns/header-canonical/chrome-header.tsx', find: '<FieldSurfaceSizeProvider size={HEADER_REGION_SIZE} kind="region">{children}</FieldSurfaceSizeProvider>', replace: '<>{children}</>', named: 'header:surfaceProbe', what: 'HeaderSizeRegion 不給預設尺寸' },
  { file: 'packages/design-system/src/components/HoverCard/hover-card.tsx', find: '<FieldSurfaceSizeProvider size={HOVER_CARD_REGION_SIZE} kind="region">{children}</FieldSurfaceSizeProvider>', replace: '{children}', named: 'HoverCard/hover-card.tsx', what: 'HoverCard 內容根不給區域' },
]
for (const m of sizeMutants) {
  const original = readFileSync(m.file, 'utf8')
  const hits = original.split(m.find).length - 1
  if (hits !== 1) { console.error(`✗ 突變錨點在 ${m.file} 命中 ${hits} 次(應為 1)—— 原始碼改了,這個突變要跟著改`); process.exit(1) }
  try {
    writeFileSync(m.file, original.replace(m.find, m.replace))
    const r = runFull()
    if (r.status !== 1) { console.error(`✗ ${m.what}後 gate 應 exit 1,實際 ${r.status}(detection 失效)`); ok = false }
    else if (!r.output.includes(m.named)) { console.error(`✗ ${m.what}後 gate 紅了,但沒指名 ${m.named}:\n` + r.output); ok = false }
    else console.log(`✓ ${m.what}被抓,指名 ${m.named}`)
  } finally {
    writeFileSync(m.file, original)
  }
  if (run() !== 0) { console.error(`✗ ${m.what}突變還原後應 PASS`); process.exit(1) }
}
console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
