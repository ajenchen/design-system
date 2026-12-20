#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/uiSize/uiSize.spec.md#Field Control Vertical Padding 「`1lh` 在使用端解析成那個元素自己的行高,減一個 `--field-border-width` 補 border-box 裡上下各一條框」 sha:a6db1b47fca9
 * @implements packages/design-system/src/tokens/uiSize/uiSize.spec.md#Field Control Vertical Padding 「讀者:Textarea 編輯態、多行 view(`Field/field-wrapper.tsx`;兩者相等 = InlineEdit 多行零跳」 sha:a6db1b47fca9
 * @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#幾何典範 「`min-h-[calc(var(--field-height-{size})_-_2_*_var(--field-border-width))]`(扣掉 InlineEdit 外框上下各一條透明邊框 → 外框 = 欄位高 = edit `<Input>` 高,2026-11-25)」 sha:4fd06ce1c89a
 * @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),inline-edit.spec.md#幾何典範 規範字沒變,判定不用改;改到的字:「- **edit 態完全繼承原 field**(2026-07-17 記為 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269):edit **不套** field-px 統一,tag 保留 tagPadding 等原生樣式 —— 進入編輯就是那個欄位本人,使用者看到的控件跟表單裡一模一樣。」「**尺寸預設 = `sm`**（2026-07-09 原記 user 拍板〔UD-J12〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269）:view 態無邊框、視覺即純文字,尺寸過大會使版面鬆散;consumer 可傳 `size` 覆寫,標題場景另用 `readClassName` 疊大字級。」「**單行 view 恆一行**(2026-07-28 原記 user 拍板〔UD-J13〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269):`multiline=false` 的 view 態溢出**不換行**,一律 ellipsis,且**截斷才顯 tooltip**顯示完整值(規則 owner:`Tooltip/tooltip.spec.md`」「截斷文字 → 用 tooltip 顯示完整內容。」「**多行 edit 高度隨內容**(2026-07-28 記為 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269):view 態高度由內容決定,edit 態必須同源,否則 read↔edit 跳高。」
 * @implements-reviewed 2026-12-10: 「幾何典範」段把多行 view 的舊寫法 py-2 更正成「Textarea edit 同尺寸的上下內距」(BL-381 M-22)—— 本檔 (1)(2) 早已判兩邊都是 py-[var(--field-control-py-<size>)],規格追上程式,判定不用改
 * @implements packages/design-system/src/components/Textarea/textarea.spec.md#Rows / 高度控制 「**區塊層級(2026-11-27)**:Textarea 一律 `display: block`」 sha:dc8e245c5306
 * @implements-reviewed 2026-12-20: textarea.spec.md「Rows / 高度控制」撐滿那一條的登記入口改寫成公開的 useFieldFillHeight、補撐滿欄位在主體最後時底 loose(0.1.0-beta.168 BL-775);新增的是「包在 Field 裡時控件經公開的 `useFieldFillHeight` 宣告撐滿」那一句;本支驗 InlineEdit 檢視幾何,引用句一字未改,判定不用改
 * inline-edit-view-geometry-invariant.mjs — 機械鎖 InlineEdit 多行 view py == Textarea edit py,與 view 高度下限扣掉外框 1px 邊框。
 *
 * 為何存在(2026-07-16 Model A round16 + 對抗稽核 F1):InlineEdit 多行 read↔edit 零跳依賴
 *   `fieldViewGeometry(size, multiline=true)` 的上下內距 **等於** Textarea edit 同尺寸的上下內距(當時兩邊都是字面 `py-2`;
 *   後來兩邊都改讀 `--field-control-py-<size>`,見下方 @gate-contract)。
 *   兩者是兩個檔各寫一次的 Tailwind class → 無型別連動,Textarea py 一改、InlineEdit 多行 read 就跟 edit
 *   垂直不齊、卻沒有任何 gate 抓。本 script = 該 SSOT 契約的機械鎖(field-wrapper.tsx / field-controls.spec.md
 *   宣稱的「invariant 鎖」實體)。
 *
 * 驗:
 *   (1) field-wrapper.tsx `fieldViewGeometry` 多行分支的 py class
 *   (2) textarea.tsx cva base 的 py class
 *   兩者必相等 → 不等 exit 1。
 *   (5) 2026-11-25 加:`fieldViewGeometry` 的高度下限必為 min-h-[calc(var(--field-height-N)_-_2_*_var(--field-border-width))](三個尺寸),而且
 *       inline-edit.tsx 靜止外框仍是一條 --field-border-width 透明邊框(`border-[length:var(--field-border-width)] border-transparent`)
 *       —— 扣的兩個框寬就是那上下兩條邊框(框寬只有一個住處 --field-border-width;寫死 1px / 2px 由 reading-context-invariant 靜態段擋),
 *       少扣 → 靜止外框比編輯中的 <Input> 高 2px(修前 sm 30 / 編輯 28),邊框拿掉卻還在扣 → 矮 2px。像素實量在
 *       popover.anatomy.stories.tsx 的 EditableTitleHeaderProbe(靜止 / 編輯中標題列同為 2×tight + sm 欄位高)。
 *   (6) 2026-11-27 加:textarea.tsx 的 textareaVariants 基底是 `block`(<textarea> 預設 inline-block,在 InlineEdit 的編輯容器裡下方多 5px,
 *       多行就地編輯進編輯跳高;像素實量見 textarea.spec.md「Rows / 高度控制」區塊層級那一條)。
 *
 * 用法:node scripts/gates/static/inline-edit-view-geometry-invariant.mjs [--check]
 *
 * @gate-contract
 *   保證: sm / md / lg 三個尺寸,field-wrapper.tsx 多行 view 的 py class 與 textarea.tsx 同尺寸的 py class 相同,而且都是
 *         py-[var(--field-control-py-<size>)];uiSize.css 的 --field-control-py-<size> 是 calc((var(--field-height-<size>) - 1lh) / 2 - var(--field-border-width));
 *         fieldViewGeometry 的高度下限是 min-h-[calc(var(--field-height-<size>)_-_2_*_var(--field-border-width))],
 *         且 inline-edit.tsx 靜止外框帶 border-[length:var(--field-border-width)] border-transparent
 *   紅: 任一邊找不到 class、兩邊不同、沒用 token、uiSize.css 公式漂移(少了減框寬)、min-h 沒扣邊框、或 InlineEdit 外框不再是透明邊框
 *       → 逐條印出並 exit 1;配對測試把 field-wrapper 的 md 改回字面 py-2、拿掉 uiSize.css 的減框寬、把 sm 的 min-h 改回不扣邊框、拿掉 inline-edit.tsx 外框的邊框,本閘都必須紅
 *   綠: 全部成立時 exit 0 並印出三個尺寸兩邊的 class;只讀四個檔,不讀時間、不開瀏覽器,重複跑結果相同
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')

const SIZES = ['sm', 'md', 'lg']
const errors = []

// (1) fieldViewGeometry 多行分支:每個 size 一條 `multiline && size === 'N' && 'py-[var(--field-control-py-N)]'`
const fw = read('packages/design-system/src/components/Field/field-wrapper.tsx')
// (2) textarea cva size axis:每個 size 一條 `N: 'text-… py-[var(--field-control-py-N)]'`
const ta = read('packages/design-system/src/components/Textarea/textarea.tsx')

const viewPy = {}
const editPy = {}
for (const size of SIZES) {
  const view = fw.match(new RegExp(`multiline && size === '${size}' && '(py-\\[[^']+\\])'`))
  const edit = ta.match(new RegExp(`\\n\\s+${size}: '[^']*?(py-\\[[^\\]]+\\])'`))
  if (!view) errors.push(`找不到 fieldViewGeometry 多行 ${size} py class(field-wrapper.tsx)`)
  if (!edit) errors.push(`找不到 Textarea size axis ${size} py class(textarea.tsx)`)
  if (view) viewPy[size] = view[1]
  if (edit) editPy[size] = edit[1]
}

// (3) 兩者必逐 size 相等,且必消費 --field-control-py-* token(不得回退成字面 py-N,
//     否則單行 Textarea 與同 size Input 又會不等高、density 也不再自動連動)
for (const size of SIZES) {
  if (!viewPy[size] || !editPy[size]) continue
  const expected = `py-[var(--field-control-py-${size})]`
  if (viewPy[size] !== editPy[size]) {
    errors.push(`${size} py 不一致:fieldViewGeometry 多行=${viewPy[size]} vs Textarea edit=${editPy[size]} — InlineEdit 多行 read↔edit 垂直不齊`)
  } else if (viewPy[size] !== expected) {
    errors.push(`${size} py 未消費 SSOT token:得到 ${viewPy[size]},應為 ${expected}(uiSize.css 公式 = (field-height − 1lh)/2 − 框寬)`)
  }
  console.log(`  ${size}: view=${viewPy[size] ?? '?'} | edit=${editPy[size] ?? '?'}`)
}

// (4) token 本身必在 uiSize.css 且維持邊框修正項(減一個 --field-border-width)——少了它三個 size 都會比 Input 高 2px
const uiSize = read('packages/design-system/src/tokens/uiSize/uiSize.css')
for (const size of SIZES) {
  const decl = uiSize.includes(`--field-control-py-${size}: calc((var(--field-height-${size}) - 1lh) / 2 - var(--field-border-width));`)
  if (!decl) errors.push(`uiSize.css 缺 --field-control-py-${size} 或公式漂移(必為 calc((var(--field-height-${size}) - 1lh) / 2 - var(--field-border-width)))`)
}

// (5) 高度下限:外框(InlineEdit 靜止外框,上下各一條透明邊框)含邊框 = --field-height-N → 內層 min-h 扣兩個框寬
for (const size of SIZES) {
  const expected = `size === '${size}' && 'min-h-[calc(var(--field-height-${size})_-_2_*_var(--field-border-width))]'`
  if (!fw.includes(expected)) errors.push(`fieldViewGeometry ${size} 高度下限不是 min-h-[calc(var(--field-height-${size})_-_2_*_var(--field-border-width))] —— InlineEdit 靜止外框會比編輯中的 <Input> 高或矮 2px(field-wrapper.tsx)`)
}
const ie = read('packages/design-system/src/components/InlineEdit/inline-edit.tsx')
if (!ie.includes("'relative flex min-w-0 rounded-md border-[length:var(--field-border-width)] border-transparent'")) {
  errors.push('inline-edit.tsx 靜止外框不再是 `border-[length:var(--field-border-width)] border-transparent`(一條框寬的透明邊框)—— fieldViewGeometry min-h 扣的兩個框寬失去依據,兩邊要一起改')
}

// (6) 2026-11-27 加:Textarea 是區塊層級(cva 基底第一個 class 字串以 `block ` 開頭)。<textarea> 預設 inline-block,InlineEdit 多行的編輯容器
//     是一般區塊 → 它坐在行框基線上、下方多一段字元下伸的空間:修前標準 / 寬鬆密度、空值 / 有值都是編輯中比靜止高 5px(Chromium 實測,
//     檢視 28 → 編輯 33;user 2026-11-27 回報空的「說明」點了會變高)。像素實量的出處:textarea.spec.md「Rows / 高度控制」區塊層級那一條
if (!/const textareaVariants = cva\(\n  \[\n(?:\s*\/\/[^\n]*\n)*\s*'block w-full /.test(ta)) {
  errors.push('textarea.tsx 的 textareaVariants 基底不是 `block`(第一個 class 字串應以 `block w-full` 開頭)—— <textarea> 回到 inline-block,放進 InlineEdit 的編輯容器會比靜止外框高 5px(多行就地編輯進編輯跳高)')
}

if (errors.length) {
  console.error('\n❌ InlineEdit view geometry invariant FAIL:')
  for (const e of errors) console.error(`   - ${e}`)
  console.error('\n修:讓 fieldViewGeometry 多行 py 與 textarea.tsx base py 對齊、min-h 扣掉 InlineEdit 外框上下 1px 邊框(Model A read↔edit 零跳契約)。')
  process.exit(1)
}
console.log('✅ InlineEdit view geometry invariant PASS')
process.exit(0)
